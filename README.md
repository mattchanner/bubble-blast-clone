# Bubble Blast

A chain-reaction puzzle game drawn with plain SVG.

Play it at https://mattchanner.github.io/bubble-blast-clone/

Tap a bubble to grow it: blue → yellow → green → red. Tap a red bubble to pop it, firing
bullets up, down, left and right. Each bullet hits the first bubble in its path, growing it
or popping it if it is red, so one tap can set off a long chain. Clear the board before
your taps run out.

## Playing

- Three difficulties, each with an endless run of levels. Clearing a level unlocks the next.
- Every level is generated from a fixed seed and checked by a solver, so it can always be
  cleared within its tap budget. "Par" is the solver's tap count; Easy gives 2 spare taps,
  Medium 1, Hard none.
- Easy opens with ten hand-made teaching levels. Later boards add stones (block bullets),
  tough bubbles (a shell takes a hit per stage), diagonal bubbles (fire diagonally) and wrap
  bubbles (bullets wrap round the edges). Each is explained the first time it appears.
- Clearing a level at par earns 3 stars, one tap over 2, otherwise 1. Hints (all
  difficulties) and undo (Easy only) are there when you're stuck, but cap the level at 2 stars.
- Hover over a bubble, or hold it on a touch screen, to preview where its bullets will go.
- Progress, best tap counts, stars and the sound setting are saved in `localStorage`.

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
| `src/model/` | Game rules with no DOM: `Board`, `Simulation` (taps, bullets, chain reactions in grid steps), `Solver`, `LevelGenerator`, `GameSession` (tap budget, win/lose, stars, hints, undo), `Preview` (bullet paths for a tap), `Progress` (saved data). Tests sit next to each file. |
| `src/game/` | SVG rendering: `GameRenderer` plays a `GameSession` on `requestAnimationFrame`, animating each simulation step; sprites, pop effects and synthesised sound. |
| `src/components/` | React screens: menu, and the game screen with HUD and result panel. |

The renderer never decides game outcomes: it asks the `Simulation` for each step and animates
what it returns. The solver and the level generator use the same rules, so a level that the
generator calls solvable plays out the same way on screen.
