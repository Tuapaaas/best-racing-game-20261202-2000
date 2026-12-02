# Cinder Coast Grand Prix

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Tuapaaas/best-racing-game-20261202-2000/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Tuapaaas/best-racing-game-20261202-2000/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

An original top-down 2D racing game: six cars, three laps around a coastal
loop — a long beach straight, a tight hairpin at the east end, a chicane
across the north side and a sweeping curve home. Brake early for the
hairpin, drift the chicane with the handbrake, and stay out of the sand:
it eats your speed.

## How to play

- **WASD / arrow keys** — throttle, brake/reverse, steer
- **Space** — handbrake drift (lays skid marks, kicks up smoke)
- **R** — restart from the grid
- **P / Esc** — pause
- **M** — mute
- **Mouse** — pick a livery and press START on the title screen; RACE AGAIN
  on the results screen

The race is 3 laps against five AI rivals, each with its own colour,
silhouette, skill and line through the corners. The HUD shows the lap,
speed in km/h, race position, race time, best lap and a minimap. The
start lights run 3-2-1-GO, and the results screen shows the full field
order with total times.

## How to run it

Serve `game/` with any static server and open `index.html` in a desktop
browser — no build step, no network requests, no libraries. For example:

```sh
cd game
python3 -m http.server 8080
```

then open http://localhost:8080. All sounds are synthesized with WebAudio;
there are no audio files.

## Screenshot mode

`index.html?shot=start|race|drift|finish&seed=1` stages the game into a
fixed, deterministic scene (the grid just after GO, a mid-race corner, a
drift through the hairpin, or the results screen) for screenshots.

## Handing in

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
