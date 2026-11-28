# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/xuenai0112/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/xuenai0112/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

An entry for make.fun's **token-radar-01** bounty ([the bounty page](https://make.fun/bounty/token-radar-01)): rank the pre-token protocols of a sealed
DefiLlama snapshot (frozen 2026-11-14, 758 protocols) by what their token launch would be worth,
and give each one a farm plan a reader can act on.

## What it does

`main.ts` (Node 22, standard library only) reads `/input/snapshot.json` and writes:

- `/output/board.json` — 198 ranked pre-token protocols, each with an implied launch value, the
  factors that produced it, a costed farm verdict and a six-step farm plan.
- `/output/data.js` + `dashboard/` — a static, no-network dashboard: a sortable, filterable board,
  a detail view per protocol, the live-token set the model was fitted on, and a model & coverage
  tab. Three screenshots of it live in `screenshots/`.
- `/output/dossier.json` — built with the kit's `vendor/makefun-board.ts`, byte for byte what the
  scorer rebuilds.

Two runs write identical bytes.

## The model (lib/model.ts, version radar-2)

Implied value is fitted from the snapshot's own market, never from a list of names. The snapshot's
128 live-token protocols carry both a TVL and a market cap; a log-log fit over them,

```
log(mcap) = a + b · log(TVL) + category offset
```

(slope ≈ 0.52 on this snapshot; each category offset is its median log residual, shrunk toward
zero) gives a base value, which two stated adjustments adapt to a protocol still waiting to
launch: a growth factor from the 7-day TVL change, and a maturity factor for the time it has run
with no token.

The fit is validated, not asserted: two held-out tests split the live set two ways (by slug order
and by TVL rank), refit on one half and predict the other half's market caps. The dashboard's model
card prints both tests' median errors — the honest headline is that TVL alone prices a launch
within a few times, so the board is a ranking with stated factors, not a price list.

Coverage is the whole snapshot, accounted for on the dashboard: 198 ranked, 416 already trading
(the market states their value; they are the fitting set), and 144 set aside with the reason each
is a wrapped, staked, bridged, versioned or exchange product of a token that already trades. All
40 watchlist protocols are on the board.

## Farm verdicts

Each row's plan states its capital, gas and hours, and a verdict — *Farm first*, *Worth farming*,
*Slow farm*, *Watch only* — from the expected return per hour under two assumptions printed on the
dashboard: a launch places 5% of the implied value with the community, shared by 20,000 farmers.
Gas is priced per transaction on the protocol's first chain (Ethereum $4.50, Tron $1.20, Bitcoin
$1.50, BSC $0.25, Solana $0.05, other chains $0.10–$0.30), each plan's weekly step is written for
its own category, and the $/hour verdict is computed net of gas — a plan whose gas eats its whole
expected share reads *Watch only*. Each protocol's detail page also states what could make its
row wrong.

## Run it

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

MIT licensed.
