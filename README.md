# game-dev-test

An experiment in **how well AI handles basic game development today**.

A human and an AI coding agent (Claude Code) build a small, complete 2D game together. The human leads
the creative direction: premise, plot and style. The AI proposes and builds the technology: the tech stack, a small
custom engine and the game code. Both of them find and integrate free-to-use assets. We document how
it goes along the way, including what worked, what didn't and where the AI needed help.

> Status: **Phase 2: engine.** A playable engine test build exists: one prototype moon on a random map
> and an autobattle contest, with placeholder art drawn in code. See [docs/PLAN.md](docs/PLAN.md).

**The game:** *Songs of Origin*. Louhi has stolen the sun and moon. As a nameless apprentice you explore a dark,
randomly generated land in the world of the Kalevala, gathering materials and lost words. When each moon ends, your
champion Hiillos fights Pohjola's challenger in an autobattle. See [docs/design/](docs/design/).

## How the project works

| Who | Owns |
|-----|------|
| Human (creative lead) | Premise, plot, tone, art direction, final say on design |
| AI (technical lead) | Tech stack proposal, engine, gameplay code, tooling, tests |
| Together | Iterating on the game's premise, choosing assets, playtesting |

The phases are in [docs/PLAN.md](docs/PLAN.md):

0. Setup: repo, plan, conventions
1. Premise: the AI proposes concepts and we iterate together
2. Tech and engine: choose the stack, then build a minimal engine
3. Assets: source free assets and track their licenses
4. Vertical slice: one playable level, start to finish
5. Content and polish: the full (small) game
6. Retrospective: what AI did well and badly

## Repository layout

```
docs/
  PLAN.md            project plan and phase checklist
  TECH.md            tech stack and architecture
  design/            premise, plot, style and mechanics (written together)
  devlog/            dated notes on the experiment, kept honestly
.claude/skills/      project-specific skills for the AI agent
CLAUDE.md            instructions and conventions for the AI agent
ASSETS.md            every third-party asset, with its source and license
src/engine/          the custom engine (TypeScript, Canvas 2D)
src/game/            the game: scenes, rules, data
tests/               unit tests (Vitest)
tools/               headless playtest, balance simulator
```

## Running the game

You need Node.js 22 or newer.

```bash
npm install
npm run dev          # open http://localhost:5173
```

Controls in the engine test build: **mouse** to move and choose actions, **E** to end the day, **WASD or the arrow keys** to pan,
**C** to re-centre the camera, **F3** for the debug overlay, and **Esc** to go back to the title.

| Command | Purpose |
|---------|---------|
| `npm run check` | Typecheck, lint and unit tests |
| `npm run playtest` | Drives the game in headless Chromium and saves screenshots to `screenshots/tmp/` |
| `npm run balance` | Simulates thousands of contests and prints win rates |
| `npm run build` | Static production build in `dist/` |

## Assets and licenses

All third-party assets are listed in [ASSETS.md](ASSETS.md) with their source URL, author and license.
Only assets whose license allows use in this repository are included.
