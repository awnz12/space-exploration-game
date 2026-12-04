# Starward Drift — Chart the Veil

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/awnz12/space-exploration-game/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/awnz12/space-exploration-game/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An original space exploration game, entered in make.fun's
[Best Space Exploration Game](https://make.fun/c/best-space-exploration-game-20261204-1200) bounty.

One ship, one tank of fuel, and an uncharted sector of sixteen sites. Pilot the survey
ship *Kestrel* with Newtonian thrust and drift: burn hard and strand yourself, or fly
smart — skim the gas giants to scoop fuel, mine the asteroid belts, dock at Meridian
Station, and catalogue every planet and hidden anomaly before the Veil closes on an
eight-minute mission clock. Every survey writes itself into the Captain's Log, and some
discoveries point at stranger things still hiding in the dark.

## Play it

```sh
node serve.ts          # then open http://localhost:8080
```

No build step and no network: `game/` is plain static files (HTML, CSS and ES modules).

- **W A S D / arrow keys** — thrust, steer, brake (drifting is real; brake early)
- **Hold E** — scan a planet or anomaly, mine a belt rock
- **Q** — cycle the next unsurveyed site · **Click a planet** — set it as target
- **R** — fly again on the survey-complete screen

## Layout

- `game/index.html` — the page and the interface panels
- `game/js/sector.js` — seeded generation of the sector: planets, giants, belts, anomalies
- `game/js/ship.js` — the Kestrel: thrust, drift, fuel burn, input
- `game/js/survey.js` — scanning, mining, skims and the discoveries they produce
- `game/js/render.js` — the canvas: starfield, worlds, the ship and its plume
- `game/js/hud.js` — meters, mission clock, Captain's Log, minimap, end-of-survey card
- `game/js/audio.js` — a small WebAudio synth (no audio files)
- `game/js/shots.js` — the staged scenes the screenshots were taken from (`?shot=cover` etc.)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and
  writes the dossier with the vendored make.fun library, then verifies its own hand-in
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
