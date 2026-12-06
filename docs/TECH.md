# Tech stack proposal (Phase 2)

**Status:** APPROVED by the human on 2026-12-06. This covers the stack, the pure battle simulation that the cutscene
replays, seeded randomness, and leaving physics and collision out of the engine.

## Summary
| Area | Choice |
|------|--------|
| Language | **TypeScript** (strict mode) |
| Build / dev server | **Vite** |
| Rendering | **HTML5 Canvas 2D**, our own renderer, no game framework |
| Unit tests | **Vitest** |
| Headless playtests | **Playwright** (screenshots, console error checks, scripted inputs) |
| Content | Data-driven: words, verses, challengers, tiles and events as typed data files |
| Save | `localStorage` |
| Deployment | GitHub Pages (static build) |

## Why
- **Browser:** zero install for playtesters, and a link is all it takes to share it.
- **TypeScript:** an AI writes it reliably, and strict types catch mistakes in data-heavy game code.
- **Canvas 2D over WebGL:** a mostly turn-based game at 640×360 (320×180 until Phase 2b) is trivially fast in Canvas 2D, and it's much simpler.
  The renderer will sit behind a small interface so we could switch to WebGL later if we need to.
- **No framework (Phaser and the like):** building the engine is part of the experiment. We only build what this game needs.
- **UI drawn in canvas** with a bitmap font, not as a DOM overlay. This keeps the pixel-art look consistent.

## Architecture decisions that matter for this game
1. **The contest rules are pure functions.** Since Phase 2b the contest is a card duel: `startDuel`, `playCard` and
   `endRound` in `systems/duel.ts` change plain state and return events, and the duel scene only *presents* those events.
   This keeps duels deterministic and testable, and we can run **thousands of simulated duels for balancing** without
   rendering anything. (Phase 2 used a pure autobattle simulation replayed as a cutscene; it was replaced after the playtest.)
   The journey's stamina rules (`systems/journey.ts`) work the same way.
2. **Seeded RNG everywhere** (map generation, events, dice, battles). A campaign seed reproduces a bug exactly.
3. **Game state separate from rendering.** The whole campaign state is plain serializable data, which makes save
   and load trivial and lets game rules be unit tested.
4. **Engine and game kept apart:** `src/engine/` (generic) and `src/game/` (Songs of Origin). The engine never imports from the game.

## Engine scope for this game (replaces the generic list in PLAN.md)
The game is turn-based and board-driven, so we **don't** need physics or platformer collision. We need:
- Game loop (a fixed-timestep update with rendering decoupled from it), scene stack (title, board, village, contest, cards, pause)
- Input: **mouse-first** (hover, click, drag for lineup ordering) plus keyboard shortcuts
- Asset loader: images, spritesheets, a bitmap font, audio and a manifest
- Renderer: sprites, animation, a tilemap with fog of war, a camera with pan and pixel-perfect integer scaling, simple lighting/tint
- **UI kit:** panels, buttons, tooltips, lists, cards, text wrapping with ä and ö
- **Tweens and timelines:** for the battle cutscene, card flips and dice rolls
- Audio: music and SFX buses, with audio unlocked on the first input
- Seeded RNG, save/load and a debug overlay (FPS, the seed, a state inspector, a skip-to-moon cheat)
- A play log: every dev session is written to `playtests/` as JSON lines (`src/engine/playlog.ts`, `tools/playlog-server.ts`) and summarised by `npm run playlog`, so the AI can review what a human actually did in a playtest

## Planned layout
```
src/
  engine/   loop, scenes, input, assets, render, ui, tween, audio, rng, save, playlog, debug
  game/     data/ (words, verses, challengers, tiles, events), systems/ (journey, economy, battle sim, progression), scenes/
  main.ts
public/assets/
tests/      vitest unit tests (engine + game rules + battle sim)
tools/      playtest scripts (Playwright), balance simulators
```

## Alternatives considered
- **Phaser / Excalibur:** faster to start, but they skip the "AI builds an engine" part of the experiment.
- **Godot:** a great engine, but a GUI editor workflow is harder for an AI agent to drive and verify.
- **Python + pygame:** fine, but distribution and headless testing are clunkier than a static web build.
- **Rust + macroquad:** fast and robust, but slower to iterate on for a data- and UI-heavy game.
