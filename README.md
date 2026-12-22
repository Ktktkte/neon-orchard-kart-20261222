# Neon Orchard Grand Prix

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounties/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/Ktktkte/neon-orchard-kart-20261222/rank.svg)](https://make.fun/bounties/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/Ktktkte/neon-orchard-kart-20261222/reward.svg)](https://make.fun/bounties/best-kart-racer-game-20261222-1600)

An original kart racer for the [make.fun best kart racer game bounty](https://make.fun/bounties/best-kart-racer-game-20261222-1600).

Race 8 karts around a dusk orchard-and-coast circuit at golden hour: lantern-lit
hairpins, a cliff-edge sweeper over the sea, a grandstand straight, and item
boxes that hand out chili boosts, bubble shields and peel slicks. Three laps,
drift sparks, rubber-banded rivals, a live minimap and a finish you can cross
first.

## Play

Serve `game/` with any static server and open it in a desktop browser, fully
offline:

```sh
npx serve game        # or: python3 -m http.server -d game
```

- **Drive** — Arrow keys or WASD
- **Drift** — Shift (hold through a corner, release for a mini-boost)
- **Use item** — Space, or click the item slot
- **Pause** — P or Esc · **Restart** — R · **Mute** — M
- Mouse: click menu buttons, the item slot, and the pause button.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored
`vendor/makefun-game.ts`.

## Layout

- `game/index.html` — page shell; loads the modules below, no network.
- `game/src/track.js` — circuit spline, checkpoints, item-box spots, scenery.
- `game/src/karts.js` — kart physics, drift, AI drivers, race progress.
- `game/src/items.js` — chili boost, bubble shield, peel slicks.
- `game/src/render.js` — painted orchard/coast circuit, karts, HUD, minimap.
- `game/src/audio.js` — WebAudio engine, pickup, drift and finish sounds.
- `game/src/input.js` — keyboard and mouse.
- `game/src/main.js` — race state machine: menu, countdown, laps, standings.
- `screenshots/` — real renders of the game (grid, item run, final lap, finish).

MIT licensed. All art, names and sounds are original and drawn/generated in code.
