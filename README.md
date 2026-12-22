# BOTARENA — sealed-bid duels, seed replay + log hash, round-robin league, version diff

[![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)
[![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/mlzl1426/makefun-botarena/rank.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/leaderboard)
[![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/mlzl1426/makefun-botarena/reward.svg)](https://make.fun/bounty/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b)

A replayable duel arena for autonomous bots. Two bots fight over 30 delivery
orders (size 1–5, price ceiling 8–28 pts), each starting with 24 capacity.
Every order both bots hand in one hidden integer bid or pass; a bid is valid
only above cost (3 pts/unit), at or below the ceiling, with capacity to spare.
Lowest valid bid wins (equal bids: fixed Seat A priority, shown in the UI),
spends the capacity and earns bid − cost. The same orders are played twice
with seats swapped; higher total wins, equal totals draw. No valid bid means
the order goes to nobody.

## Open it

Static files, no build step, no network. Serve the folder and open the app:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

(ES modules need http, not file://, in Chrome.) Screens: **Arena** (live duel,
play/pause/step), **Replay** (reopen a finished duel from its seed, step order
by order with the reason each order was won or lost), **Leaderboard**
(round-robin of all built-in bots, both seat orders, W/D/L, league points
3/1/0, average score), **Version comparison** (version X vs Y against the same
three opponents on the same seeds, with the orders where the result changed),
**Developer** (bot interface + duel-log JSON export/import). The seed and a
short duel-log hash are shown on Arena and Replay; same seed + same bots always
produce the identical log.

Built-in deterministic bots: **Sprint** (cost+2, wins volume), **Marge**
(margin-priced), **Taktik** (adapts to remaining capacity and orders left),
**Zufall-fix** (seeded pseudo-random margin), plus v1/v2 variants of Marge and
Taktik for version comparison.

## Bot interface

A bot is a JavaScript function that receives the visible state and returns an
integer bid or `PASS` (`null`):

```js
import { defineBot, clampBid, PASS } from './src/bot-interface.js';

export const myBot = defineBot('mine', 'Mine', 'margin 4', (state) => {
  // state = { size, ceiling, cost, capacityLeft, orderIndex, ordersLeft,
  //           ordersTotal, seat }
  if (state.capacityLeft < state.size) return PASS;
  return clampBid(state.cost + 4, state); // keeps cost < bid <= ceiling
});
```

## Add a bot

1. Write it with `defineBot(...)` in `game/src/builtin-bots.js` (deterministic
   only: no `Math.random`, no `Date` — derive any pseudo-randomness from the
   visible state, like Zufall-fix does).
2. Append it to `VERSIONED_BOTS` (and `BUILTIN_BOTS` to enter the league).
3. Reload — it appears in every bot picker. Or prototype instantly on the
   Developer screen, which registers a margin bot without editing files.

## Duel logs

`game/src/duel-log.js`: `exportDuelLog(log)` writes `botarena-duel-log/1`
JSON (seed, bots, both legs of 30 orders, totals, hash), `importDuelLog(json)`
validates format, 2×30 orders and the hash, `hashDuelLog(log)` is the short
hash shown in the UI.

## Layout

- `game/index.html` + `game/src/` — the app (`duel-engine.js` rules,
  `bot-interface.js`, `builtin-bots.js`, `league.js`, `duel-log.js`, `app.js`)
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
- `screenshots/` — real captures of the running app

MIT licensed; see `LICENSE`. No libraries, no network requests, no wallets,
payments or sign-in anywhere.
