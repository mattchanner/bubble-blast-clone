# Bubble Blast

A chain-reaction puzzle game drawn with plain SVG.

Play it at https://mattchanner.github.io/bubble-blast-clone/

Tap a bubble to grow it: blue → yellow → green → red. Tap a red bubble to pop it, firing
bullets up, down, left and right. Each bullet hits the first bubble in its path, growing it
or popping it if it is red, so one tap can set off a long chain. Clear the board before
your taps run out.

## Playing

- Three difficulties, each with 120 levels in six scenes, then more for as long as you like.
  A scene's 20 levels open together, and clearing any ten of them opens the next scene.
  The home screen carries on where you left off, and each difficulty opens a map of its levels with
  your stars, so you can go back for the ones you missed.
- A daily puzzle, the same for everyone on that date, with a streak and a result you can share.
- Every level is generated from a fixed seed and checked by a solver, so it can always be
  cleared within its tap budget. "Par" is the solver's tap count; Easy gives 2 spare taps,
  Medium 1, Hard none.
- Easy opens with ten hand-made teaching levels. From level 21 boards change size and shape. Later boards add stones (block bullets),
  tough bubbles (a shell takes a hit per stage), diagonal bubbles (fire diagonally) and wrap
  bubbles (bullets wrap round the edges). Each is explained the first time it appears.
- Clearing a level at par earns 3 stars, one tap over 2, otherwise 1. Hints (all
  difficulties) and undo (Easy only) are there when you're stuck, but cap the level at 2 stars.
- Hover over a bubble, or hold it on a touch screen, to preview where its bullets will go.
- Every 20 levels the scene changes, rising from the deep sea to the stars. The daily puzzle's
  scene changes each day.
- The bubbles watch your pointer, worry when bullets are heading for them, and fall asleep if you
  leave them for 25 seconds. Drawing stops while they sleep, to save battery.
- Tap the board during a chain to speed it up.
- Keyboard: arrow keys move, Enter or Space taps. Cells are read out to screen readers.
- After the first visit the game also works offline.
- Progress, best tap counts, stars and settings are saved in `localStorage`.

## Development

```sh
npm install
npm run dev        # dev server at http://localhost:5173
npm test           # unit tests (Vitest)
npm run typecheck
npm run build      # production build into build/
```

Every push to `master` runs the tests, builds the site and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`). The build uses relative paths, so it works from any folder.

## Code layout

| Path | What it holds |
| --- | --- |
| `src/model/` | Game rules with no DOM: `Board`, `Simulation` (taps, bullets, chain reactions in grid steps), `Solver`, `LevelGenerator`, `Layouts` (board shapes), `Scenes`, `LineOfFire`, `Daily`, `Hint`, `GameSession` (tap budget, win/lose, stars, hints, undo), `Preview` (bullet paths for a tap), `Progress` (saved data). Tests sit next to each file. |
| `src/game/` | SVG rendering: `GameRenderer` plays a `GameSession` on `requestAnimationFrame`, animating each simulation step; sprites, pop effects, synthesised sound and music, and vibration. `LevelService` builds levels and finds hints in a web worker (`levelWorker`). |
| `src/components/` | React screens: menu, level grid, and the game screen with HUD and result panel. |

The renderer never decides game outcomes: it asks the `Simulation` for each step and animates
what it returns. The solver and the level generator use the same rules, so a level that the
generator calls solvable plays out the same way on screen.

## Changing levels

Saved scores belong to particular boards, so a test fingerprints the published ones. If you change
the generator, its settings or `Layouts` on purpose, update the fingerprint, bump `BOARDS_VERSION`
in `src/model/Progress.ts` and set `CHANGED_FROM` so that scores on changed boards are dropped.

`offline-plugin.js` writes the service worker (`sw.js`) at build time. A new build is picked up on
the next visit; its files are then cached in place of the old ones.
