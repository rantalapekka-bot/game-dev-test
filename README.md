# game-dev-test

An experiment in **how well AI handles basic game development today**.

A human and an AI coding agent (Claude Code) build a small, complete 2D game together. The human leads
the creative direction: premise, plot and style. The AI proposes and builds the technology: the tech stack, a small
custom engine and the game code. Both of them find and integrate free-to-use assets. We document how
it goes along the way, including what worked, what didn't and where the AI needed help.

> Status: **Phase 0: project setup.** No game yet. See [docs/PLAN.md](docs/PLAN.md).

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
  design/            premise, plot, style and mechanics (written together)
  devlog/            dated notes on the experiment, kept honestly
.claude/skills/      project-specific skills for the AI agent
CLAUDE.md            instructions and conventions for the AI agent
ASSETS.md            every third-party asset, with its source and license
```

Source code, the engine and the build setup will be added in Phase 2.

## Running the game

Not available yet. Instructions will be added once the tech stack is chosen in Phase 2.

## Assets and licenses

All third-party assets are listed in [ASSETS.md](ASSETS.md) with their source URL, author and license.
Only assets whose license allows use in this repository are included.
