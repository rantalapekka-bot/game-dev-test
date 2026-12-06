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
- `ASSETS.md`: the register of every third-party asset. **Nothing goes into the repo without an entry.**
- `.claude/skills/`: project skills. Use them when their topic comes up.

## Tech stack
**Approved: TypeScript + Vite + Canvas 2D, with a small custom engine.** See [docs/TECH.md](docs/TECH.md) for the reasons
and the architecture (a pure battle simulation, seeded RNG, game state kept separate from rendering). Once the scaffold exists, update this section with:
- the commands to install, run, test and build
- the code layout (engine code vs. game code)
- the coding conventions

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
- Don't commit build output, `node_modules`, secrets, or large raw source art files (like .psd or .aseprite)
  unless they've been agreed on.
