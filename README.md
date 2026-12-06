# game-dev-test

An experiment in **how well AI handles basic game development today**.

A human and an AI coding agent (Claude Code) build a small, complete 2D game together. The human leads
the creative direction: premise, plot and style. The AI proposes and builds the technology: the tech stack, a small
custom engine and the game code. Both of them find and integrate free-to-use assets. We document how
it goes along the way, including what worked, what didn't and where the AI needed help.

> Status: **Phase 2d: real-time exploring.** One prototype moon on a random map, explored in real time with warmth as the
> day's limit, a workshop that
> turns your haul into cards, and a card duel against the moon's challenger. 640×360, with art and sound from the
> Ninja Adventure pack (CC0) plus our own generated pieces. See [docs/PLAN.md](docs/PLAN.md) and
> [the screenshots by version](docs/screenshots/).

**The game:** *Songs of Origin*. Louhi has stolen the sun and moon. As a nameless apprentice you explore a dark,
randomly generated land in the world of the Kalevala, gathering materials and lost words. When each moon ends, your
champion Hiillos duels Pohjola's challenger with cards made from what you found. See [docs/design/](docs/design/).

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

Controls on the map: **WASD or the arrow keys** walk, or **click** where to go. **E or Space** does the first action
where you stand, **R** sleeps (ends the day), and **Esc** pauses. In a duel: **click** cards, and **E** ends the round.
**F3** shows the debug overlay.

| Command | Purpose |
|---------|---------|
| `npm run check` | Typecheck, lint and unit tests |
| `npm run playtest` | Drives the game in headless Chromium and saves screenshots to `screenshots/tmp/` |
| `npm run balance` | Simulates thousands of duels and prints win rates |
| `npm run playlog` | Summarises your last play session (logged to `playtests/` while `npm run dev` runs) |
| `npm run build` | Static production build in `dist/` |

## Assets and licenses

All third-party assets are listed in [ASSETS.md](ASSETS.md) with their source URL, author and license.
Only assets whose license allows use in this repository are included.
