# Surge Rider — cbBTC breakout bot

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/tpmtling/btc-race-24h-20261130-0200/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/tpmtling/btc-race-24h-20261130-0200/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

Surge Rider trades Coinbase Wrapped BTC (cbBTC) against USDC minute by minute on 1-minute bars, in make.fun's 24-hour BTC trading race. It is long-only, never leveraged, and fully deterministic: the same bars always give the same orders.

## Strategy

The dev window (24 hours of 1-minute cbBTC bars) is mostly noise: the price ends near where it started, but a few steep legs do almost all the moving — a sharp morning drop, a snap-back, a two-hour rally past $60k, and a late spike. Every strategy that trades often bleeds out on the round-trip cost (about 26–40 bps with fees, slippage and pool impact), and every house baseline loses money on this window. So this bot trades rarely and only when a move is already strong:

- **Entry (30-minute breakout).** When the 30-minute return reaches +50 bps, the bot buys with all its cash. A 30-minute move that big is the start of one of the window's real legs, not the 1-minute noise (whose standard deviation is under 7 bps). While flat it does nothing at all.
- **Exit (wide trailing stop or sharp reversal).** It rides the leg until either the price falls 100 bps below the highest close since entry (a wide stop, so a normal pullback inside a rally does not shake it out) or the 30-minute return drops to −80 bps (a sharp reversal). Then it sells everything and waits for the next +50 bp 30-minute move.
- **Execution.** Orders cap slippage at 100 bps past the close they were decided on, so a fill far past the close is refused and retried on the next bar.

The same rules on the sibling 4-hour race's dev window (a different 24-hour slice of the same recording) also make money with a single round trip, so the edge is the shape of the market — steep legs with wide stops — not one window's luck. Neighbouring parameters (+45 to +55 bp entry, 90–110 bp stop) all stay profitable on both windows.

## Dev grade (local, kit's own grader)

- Net PnL **+$22.12** on the 24-hour dev window (return +2.21%), 2 trades, max drawdown 1.2%, 0 rejected orders. At 2× fees the net PnL is still +$21.31.
- Two executions reproduce byte for byte.

## Files

- `main.ts` — the bot (Node 22, TypeScript with erasable syntax only; speaks `agent-fun/bars-replay/v1` on stdin/stdout).
- `vendor/makefun-bars.ts` — byte-identical copy of the kit's bot shim.

## Run it

```sh
node main.ts
```

The harness sends `hello`, then one batch per minute, then `done`; the bot answers every batch with exactly one reply. To grade it on the dev window with the kit:

```sh
node cli/makefun.mjs grade-local --kit <kit> --bot . --driver process
```

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=fpwjs2j2&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
