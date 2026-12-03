# Token Radar — Build the best token launch radar

[![make.fun](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/837026972-rgb/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/837026972-rgb/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

A program plus the dashboard it writes. It reads a sealed snapshot of every protocol
DefiLlama tracks (758 protocols, snapshot 2026-11-14), ranks the ones with no token on
record by what their launch would be worth, and hands in a static web dashboard that
shows the board, a detail view for every protocol and the steps to farm it.

## How it runs

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

`main.ts` (Node 22, standard library only) reads the snapshot, writes the ranked board
to `out/board.json`, writes the dashboard's data beside the page (`out/data.js`), copies
`dashboard/` and `screenshots/` to `out/`, and writes `out/dossier.json` with
`buildDossier` from `vendor/makefun-board.ts` (the kit's library, byte for byte).

## The board

- **175 rows**: the whole 40-protocol watchlist, plus 135 early rows below the $50M
  floor. Every row is a standalone pre-token protocol.
- **The model (radar-2)**: `implied = round(tvl_usd x 0.25 x (1 + clamp(change_7d, -60, 120) / 100 x 0.5) x (0.6 + min(age_days, 1095) / 1095 x 0.4))`. One function scores every row; no name is special-cased. The dashboard states the formula and recomputes each row in the page.
- **The early radar's rule**: the watchlist's own definition, tightened. A row is never a
  wrapped, staked or bridged product of a token that already trades, never a versioned pool,
  never an exchange, and never above the watchlist floor — above it, the snapshot cannot show
  a protocol's parent, and a rankable name the watchlist leaves out is a parent's product
  line (a curator arm, an international arm, a yield layer), not a standalone launch. That
  is why the board carries 135 early rows instead of every pre-token protocol below the
  floor: the 51 it leaves out are bridges, liquid-staking products and exchange staking
  vaults.
- **Farm plans**: six steps per row, derived from the protocol's own record (category,
  chains, TVL, age) — a category-specific main action and weekly habit, a hold sized to the
  protocol's age, a claim step that warns never to pay to claim, and an exit step.
- **Live tokens set aside**: the 24 largest protocols that already trade, shown with their
  market caps, never mixed into the ranking.

## The dashboard

A static page, no framework and no network: `dashboard/index.html`, `app.css` and
`app.js` read `data.js` beside the page. It has the ranked board with sortable columns,
search and a category filter, a top-5 spotlight, a detail drawer with the model's own
inputs and the farm plan, a category breakdown, and a model lab — three sliders that
re-rank the board live with the reader's constants, so a rank can be checked against the
model that made it.

## Screenshots

Real renders of the dashboard in headless Chrome at 1440x900, from the files this
program writes: `1-board.png` the board, `2-detail.png` the detail view of rank 1
(Steakhouse Financial), `3-filtered.png` the board filtered to Risk Curators.

## License

MIT. See `LICENSE`. The snapshot is DefiLlama data, frozen 2026-11-14; implied values
are this radar's model, not a price, and no token is promised.
