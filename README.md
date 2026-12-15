# When the Mountain Calls — The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/DLiiMaGaming/mountain-calls-20261212/rank.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/DLiiMaGaming/mountain-calls-20261212/reward.svg)](https://make.fun/c/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop-browser ASCII roguelike, entered in the
[make.fun bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
"When the Mountain Calls: The ASCII Roguelike".

One `@` adventurer crosses a seeded mountain pass of **nine connected
regions**, one keyboard turn at a time. Each seed sets exactly one quest —
recover the Sun Relic, break the Curse Ward, or drive out the Pass Beast —
and a cairn clue in region 2 always tells the truth about it. Gear found in
the pass (rope & anchor, storm lantern, crampons, herd bell, ice pick, pine
cloak) gates the danger ahead: crampons walk the ice wall, the lantern sees
through mist, the pick breaks boulders, the bell turns beasts and crows.

Ordinary encounters are the heart of the game: every enemy telegraphs its
next move (a goat's CHARGE lane in red, a wisp's BOLT line in purple, a
crow's STEAL, a wolf's flanking BITE), and the **TACTICAL READ** panel prices
the counters — sidestep off the lane, take pine cover, anchor the rope, ring
the bell, strike first — before you spend the turn. Scree and ice slide you
and your foes; wind gusts every four turns.

Settle the quest in region 9 and **the pass changes behind you**: avalanche
rock, meltwater, turned wind, and return wardens. Walk back to the shrine
(`S`) in region 1 to win. Death ends the run and reports its outcome.

## Play

```sh
node serve.ts          # serves game/ on http://localhost:8080
```

Open the page, optionally with `?seed=<anything>` for a chosen mountain.
Move with arrows / WASD / vi-keys or click; bump an enemy to strike;
`1`–`5` use gear; `Space` braces; `F` eats a ration; `H` help; `R` restart;
`N` new seed. The game runs offline with no network requests and no assets.

## Layout

- `game/` — the game as static files (`index.html` + ES modules in `game/src/`,
  one clear job each: `config`, `random`, `world`, `combat`, `state`,
  `render`, `input`, `shots`, `art`, `main`).
- `screenshots/` — four real browser renders of the game (encounter, quest,
  changed return, outcome), each with a `.jpg.b64` text twin so a text-only
  push preserves the exact bytes; `main.ts` decodes the twin when the `.jpg`
  is absent.
- `main.ts` — the hand-in program: copies `game/` and the screenshots to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — make.fun's game library, unchanged.
- `shots.json` — the screenshot scenes (`?shot=encounter|quest|return|end`).

ASCII art and code are original, drawn for this game by DLiiMaGaming
(including the hand-drawn ASCII mountain in `game/src/art.js`, shown on the
win/death outcome screen); no external art packs are used. MIT licensed —
see `LICENSE`.
