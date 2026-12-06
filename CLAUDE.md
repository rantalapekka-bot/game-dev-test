# CLAUDE.md

Guidance for Claude Code (or any AI agent) working in this repository.

## What this project is
`game-dev-test` is an experiment in how well AI handles basic game development. The human (Pekka) is the
**creative lead** and owns the premise, plot, tone and art direction. The AI is the **technical lead** and
owns the tech stack, engine, gameplay code, tooling and tests. Read [docs/PLAN.md](docs/PLAN.md) for the
phases and the current status.

Because the project is an experiment, **the process matters as much as the game.** Record notable
successes, failures, dead ends and human interventions in `docs/devlog/` (see the `devlog` skill).
Be honest: a logged failure is useful data, while a hidden one ruins the experiment.

## Working agreements
- **Creative decisions belong to the human.** Propose options with trade-offs, but don't settle the premise,
  plot, characters or art style on your own. Put open questions in the design docs or ask.
- **Technical decisions belong to the AI, with sign-off.** Make a recommendation, explain why and get approval
  for big choices (language, rendering approach, major libraries). Small choices you can just make.
- **Stay in scope.** It's a small 2D single-player game. Push back on scope creep, including your own.
- **Keep the game playable.** After Phase 4, every commit to `main` should leave the game runnable.
- **Make original work.** Games inspired by a genre are fine. Don't recreate a specific existing game's
  characters, levels, art or name.

## Repository layout
- `docs/PLAN.md`: plan and phase checklist. Tick items off as they're done.
- `docs/design/`: premise, plot, style and mechanics. These are the source of truth for game content.
- `docs/devlog/`: dated experiment notes named `YYYY-MM-DD-topic.md`.
- `docs/screenshots/`: one folder per version (`vX.Y-name/`) with playtest screenshots and a README, so we can see how
  the game changes over time. Add a new set before each big visual or mechanical change and before each human playtest.
  Never edit old sets.
- `ASSETS.md`: the register of every third-party asset. **Nothing goes into the repo without an entry.**
- `.claude/skills/`: project skills. Use them when their topic comes up.

## Tech stack
**TypeScript (strict) + Vite + Canvas 2D, with a small custom engine.** See [docs/TECH.md](docs/TECH.md) for the reasons
and the architecture (pure rules for the journey and the card duel, seeded RNG, game state kept separate from rendering).

### Commands
| Command | What it does |
|---------|--------------|
| `npm install` | Install dependencies (then `npx playwright install chromium` once, for playtests) |
| `npm run dev` | Dev server at http://localhost:5173. URL params: `?seed=abc&scene=board\|prologue\|duel\|title&challenger=<id>&moon=2&origin=2&debug&nolog` (`challenger` is any id in `data/cards.ts`, e.g. `wolves` or `kalma`; `moon` starts a later moon with `scene=board`, up to 6). Every session is logged to `playtests/` |
| `npm run check` | Typecheck + lint + unit tests. **Run it before every commit.** |
| `npm test` | Unit tests (Vitest, through `tools/vitest.mjs`, which works around a Windows drive-letter bug) |
| `npm run playtest` | Headless browser smoke test with screenshots to `screenshots/tmp/`. Fails on any console error. **Look at the screenshots.** |
| `npm run balance` | Headless duel simulator: win rates per challenger and loadout |
| `npm run playlog` | Summarise the newest human play log in `playtests/` (`-- --list`, `-- <name>`, `-- --auto`). **Read it after a human playtest.** |
| `npm run build` | Production build to `dist/` (relative base, works on GitHub Pages) |

### Code layout
- `src/engine/`: generic engine. It **must not import from `src/game/`** (ESLint enforces this).
  The modules are loop, scene, input, ui, gfx, font (a built-in pixel font with ä and ö), light, camera, grid (pathfinding),
  fog, tween/timeline, rng, assets, audio, save, playlog and debug.
- `src/game/`: Songs of Origin. `systems/` holds pure rules (`journey.ts` for the warmth day and the prologue, `explore.ts` for real-time movement and threats, `duel.ts` for the card duel, `campaign.ts` for what lasts between moons: buildings, XP and talents),
  `world/` holds map generation, `data/` holds content (cards, recipes, verses, challengers, buildings and talents in `progress.ts`;
  finds, Hiillos's origin verses and visits in `story.ts`), and `scenes/` holds screens (Title, Board with its plans panel, Village, Forge, Duel, Visit).
  `save.ts` is the autosave (the campaign, saved as each moon begins). `assets.ts` is the asset manifest, `art.ts` draws with the pack's sheets, and `music.ts` and
  `sfx.ts` hold generated and pack audio.
- `public/assets/`: `ninja-adventure/` holds **untouched** pack files (copied by `tools/art/import-ninja.py`), and
  `generated/` holds our own art (made by `tools/art/generate.py`). Never edit pack files in place: derive into `generated/`.
- `tests/`: Vitest unit tests for pure logic. `tools/`: playtest, balance and the Vitest launcher.

### Conventions
- **All randomness goes through `Rng`**, seeded from the campaign seed with named `fork()`s. Never use `Math.random`
  (the only exception is `game/seed.ts`, which makes the seed).
- Game rules are pure functions or plain data, which can be tested without a browser. Scenes only present and collect input.
- UI is immediate mode: declare widgets in `update()`. They queue draw commands, which the engine renders after the scenes.
- Use whole pixels everywhere. Text uses the bitmap font through `Gfx.text`, never `ctx.fillText`.

## Engine principles (draft)
- Keep the engine (`engine/`) separate from the game (`game/`). Engine code knows nothing about this game.
- Use a fixed-timestep update with rendering decoupled from it. Game logic must not depend on the frame rate.
- Keep pure logic (math, collision, state machines) free of rendering and DOM calls so it can be unit tested.
- Prefer simple, readable code over clever abstractions. Add an ECS or similar only if the game needs it.
- Include a debug overlay early: hitboxes, FPS and state. It pays off quickly.

## Assets
- Use only assets whose license allows redistribution in a public repo: CC0, CC-BY or OFL, or a permissive
  custom license that has been read and quoted. Avoid "free for personal use only", NC/ND unless agreed, and unclear licenses.
- Record the name, author, source URL, license and path of every asset in `ASSETS.md`, and keep the original license file next to it.
- See the `asset-sourcing` skill for the full workflow.

## Git
- Repo: https://github.com/rantalapekka-bot/game-dev-test, default branch `main`.
- Write commit messages in the imperative mood with a short summary line.
- **Push only after the human has played the build.** Commit locally until then. The human's playtest report is the
  go-ahead to push the commits they played (the play log's `build` field shows which ones). If they hit a bug, fix it
  first and ask before pushing. This way nothing reaches GitHub that a person hasn't played.
- Don't commit build output, `node_modules`, secrets, or large raw source art files (like .psd or .aseprite)
  unless they've been agreed on.
