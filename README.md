# Lantern Loop Grand Prix

![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/rohanajesika/lantern-loop-kart-grand-prix/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/rohanajesika/lantern-loop-kart-grand-prix/reward.svg)

An original kart racer built for the [make.fun](https://make.fun/c/best-kart-racer-game-20261222-1600)
"best kart racer game" bounty. Eight karts on a grid, three tracks
(Lantern Harbor, Cactus Canyon, Aurora Frostway), item boxes, drift
mini-turbo, glowing shortcut lanes, moonberry racing lines and a finish
gantry to cross first — all in static files under `game/`, no library,
no network request, playable offline in desktop Chrome.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

Steer with ←→ or A/D (or hold the mouse), accelerate with ↑/W, brake
with ↓/S, hold SHIFT while steering to drift and charge a mini-turbo,
press E or SPACE to use your item, P to pause, M to mute.

Items: Pepper Comet and Triple Pepper boosts, Bubble Dome shield,
Soap Star (spins the kart ahead exactly once), Honey Slick, and the
Moon Magnet comeback for tail-enders. Item draws are weighted by race
position, so leaders draw defence and last place draws the comeback.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's vendored `vendor/makefun-game.ts`.

MIT licensed. All art, names, tracks and sounds are original and
procedural — canvas vector drawing and WebAudio, no assets.
