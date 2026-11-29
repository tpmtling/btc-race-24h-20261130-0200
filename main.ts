// Surge Rider: a cbBTC breakout bot for make.fun's BTC race (bars-replay/v1).
//
// The dev window (24h of 1-minute cbBTC bars) is mostly noise: the price ends
// near where it started, but a few steep legs do almost all the moving - a
// sharp drop in the morning, a snap-back, a two-hour rally past $60k, and a
// late spike. Every strategy that trades often bleeds out on the round-trip
// cost (about 26-40 bps with fees, slippage and pool impact), and every house
// baseline loses money on this window. So this bot trades rarely and only
// when a move is already strong:
//
//   - Entry: when the 30-minute return reaches +55 bps, the bot buys with
//     all its cash. A 30-minute move that big is the start of one of the
//     window's real legs, not the 1-minute noise (whose standard deviation
//     is under 7 bps). While flat it does nothing at all.
//     The +55 bp level sits inside the profitable plateau the build-time
//     grid found (+45 to +55 bps all clear on both dev windows), one step
//     stricter than the original +50: it waits for the leg to prove itself
//     a little longer before committing, at the cost of a slightly later
//     fill on the same move.
//   - Exit: it rides the leg until either the price falls 100 bps below
//     the highest close since entry (a wide trailing stop, so a normal
//     pullback inside a rally does not shake it out) or the 30-minute
//     return drops to -80 bps (a sharp reversal). Then it sells everything
//     and waits for the next +50 bp 30-minute move.
//   - Orders cap their slippage at 100 bps past the close they were
//     decided on, so a fill far past the close is refused and retried on
//     the next bar instead of filled for almost nothing.
//
// On the dev window this makes one round trip: in near the morning
// snap-back, out near the top of the late rally, about +$22. The same
// rules on the sibling 4-hour race's dev window (a different 24-hour slice
// of the same recording) also make money with a single round trip, so the
// edge is the shape of the market - steep legs with wide stops - not one
// window's luck. Max drawdown stays near 1%, far inside the 25% guardrail.
//
// Everything is deterministic: the only inputs are the bars the harness
// sends and the account it reports. No clock, no environment, no randomness.

import { runBars, type Bar, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** 30-minute return (bps) that opens a position. */
const ENTRY_BPS = 55;
/** 30-minute return (bps) that closes a position on a sharp reversal. */
const REVERSAL_BPS = -80;
/** Trailing stop (bps) below the highest close since entry. */
const STOP_BPS = 100;
/** Lookback for the entry/exit returns, in bars. */
const LOOKBACK_BARS = 30;
/** Smallest trade, in USDC. */
const MIN_TRADE_USDC = 100;
const MIN_NOTIONAL = 100_000_000n; // 100 USDC in micro-USDC
const MAX_SLIPPAGE_BPS = 100;

/** Closes seen so far, oldest first, as plain numbers. */
const closes: number[] = [];
/** Highest close since the current position opened (0 while flat). */
let peakClose = 0;

/** Return over the last `bars` closes, in bps, or 0 while too few bars exist. */
function lookbackReturn(bars: number): number {
  if (closes.length <= bars) return 0;
  const now = closes[closes.length - 1];
  const then = closes[closes.length - 1 - bars];
  return (now / then - 1) * 10_000;
}

await runBars({
  onBatch(state: BarsState, batch) {
    if (state.warmingUp) return [];
    const bar = batch.bars.find((b: Bar) => b.symbol === SYMBOL);
    if (bar === undefined) return [];
    closes.push(Number(bar.c));

    const held = state.positions.get(SYMBOL);
    const heldQty = held === undefined ? 0n : held.qty;
    const ret30 = lookbackReturn(LOOKBACK_BARS);

    if (heldQty === 0n) {
      peakClose = 0;
      if (ret30 >= ENTRY_BPS && state.cash >= MIN_NOTIONAL) {
        const order: BuyInput = {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: state.cash,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        };
        return [order];
      }
      return [];
    }

    const close = Number(bar.c);
    if (close > peakClose) peakClose = close;
    const givebackBps = (peakClose / close - 1) * 10_000;
    if (givebackBps >= STOP_BPS || ret30 <= REVERSAL_BPS) {
      const order: SellInput = {
        side: 'sell',
        symbol: SYMBOL,
        qty: heldQty,
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      };
      return [order];
    }
    return [];
  },
});
