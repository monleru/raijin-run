# RAIJIN RUN

Drift an open sports car through a neon Japanese town at night, in the browser.

**[Play it](https://claude.ai/artifact/QkHknuBhEr6DG6GBiKhBsK)**. Nothing to install.

[![RAIJIN RUN: a red car slides through a wet street full of neon signs](docs/media/preview.webp)](https://claude.ai/artifact/QkHknuBhEr6DG6GBiKhBsK)

Trailer with sound: [on X](https://x.com/Monleru/status/2135876983376720282) or [as a file](https://github.com/monleru/raijin-run/raw/main/docs/media/trailer.mp4) (9 MB). 20 seconds, filmed from the real game.

Every mesh, texture and sound is made in code, and the whole game is one HTML file.

## What is in it

- **Lantern Town.** Four streets and 199 houses, from old wooden shop houses under paper lanterns to a neon street with signs and vending machines. At night the wet road mirrors the neon. Two routes start there, and so does the game.
- **Nitro.** Slides, jumps and gates fill the tank. It has its own thrust, blue flames, sound, camera kick and speed blur.
- **Arrows on the lane.** White means go, amber and red mean brake, blue means open road for nitro. A sign shows the next bend and its distance. In free drive the arrows lead to the next lantern.
- **Crashes and damage.** Hits throw sparks, splinters and dust, dent the body where it was struck and scrape the paint. A damaged car loses power and smokes. Gates mend it a little, lanterns and a reset mend it fully. Settings: full, looks only, off.
- **Three cars** with their own bodywork, stripes and handling: Raijin GT (wing and power, the one you start with), Hayate V12 (all-rounder), Tanuki RS (rally gear and a loose tail).
- **Forgiving handling.** Plenty of grip, quick steering, and a gentle pull back to the lane when the steering is released (follows the driving help setting).
- **Back to the road.** Leave the lane or get stuck and a button brings the car back.
- **Seven routes** through the town and the forest around it. The longest is Grand Tour, every lane of the forest in one 5.5 km lap.
- **One button to drive.** The menu keeps your progress on cards, the first drive shows the keys, and results have a share button.

## Controls

| Key | Action |
|---|---|
| <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrows | Drive |
| <kbd>Shift</kbd> or <kbd>N</kbd> | Nitro |
| <kbd>Space</kbd> | Handbrake |
| <kbd>R</kbd> | Back to the lane |
| <kbd>C</kbd> | Camera |
| <kbd>G</kbd> | Arrows on or off |
| <kbd>T</kbd> | Another lantern (free drive) |
| <kbd>L</kbd> | Lights |
| <kbd>F</kbd> | Photo mode |
| <kbd>H</kbd> | Hide the display |
| <kbd>Esc</kbd> | Pause |

A gamepad and touch work too. The game needs WebGL 2, so a current Chrome, Edge or Firefox. A real graphics card helps a lot, and the picture adapts to slower ones by itself. The speed on phones has not been measured yet. The interface is in English, German is in the settings.

## Build

```
npm install
npm run dev      # http://localhost:5175
npm run build    # writes RAIJIN-RUN.html, one file that runs by double click
```

Node 20 or newer. [docs/CONTRACT.md](docs/CONTRACT.md) describes the units, the render core and the interfaces between the parts.

| | |
|---|---|
| `src/world/layout/town.js`, `src/assets/props/town.js` | plan and houses of the town |
| `src/world/namesign.js` | the neon sign over Neon Street |
| `src/world/layout/design.js` | the routes |
| `src/game/nitro.js`, `src/audio/dsp/jet.js` | nitro and its sound |
| `src/game/guide.js`, `src/world/arrows.js` | arrows and signs that show the way |
| `src/game/damage.js` | crashes, dents, repairs |
| `src/ui/data.js`, `src/assets/car/kit.js` | the three cars and their parts |
| `trailer/` | the rig that filmed the trailer: the game draws every frame, music and engine sound are laid under it afterwards |

## How it was made

Lantern Town, the nitro, the arrows, the damage, the car kits, the menu and the trailer were made by Claude Opus 5.6 in Claude Code on 23 December 2026, from chat messages, in about four hours. The words of the share button are by GPT-6.3 Astra.

Libraries: [three.js](https://threejs.org) and [esbuild](https://esbuild.github.io), both MIT.

## License

[MIT](LICENSE)
