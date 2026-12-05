# Project plan (rough)

This plan is a working draft and will change. Each phase ends with a short devlog entry in `docs/devlog/`.

## Goal

Ship a **small, complete, playable 2D game** that takes about 10 to 20 minutes from start to finish,
built mostly by an AI agent under human creative direction. Along the way, record honest observations
about where the AI is strong, where it struggles and how much human steering it needed.

**Scope guardrails**
- 2D only. A single player. No networking.
- One core mechanic done well beats many done badly.
- It has to run with one command on a normal machine, ideally in a browser.
- Assets are free to use and their licenses are tracked from day one.

---

## Phase 0: Setup ✅ (this commit)
- [x] Repository, README, CLAUDE.md, plan
- [x] Project skills for the AI agent
- [x] Asset tracking file and devlog structure

## Phase 1: Premise (human ⇄ AI)
The AI proposes 3 or 4 short game concepts, each with a genre, a core loop, a one-paragraph hook and a scope estimate.
The human picks one or mixes them, and then we iterate.
- [ ] Concept pitches → `docs/design/concepts.md`
- [ ] Chosen premise, setting and tone → `docs/design/premise.md`
- [ ] Rough plot framework, beginning to end → `docs/design/plot.md`
- [ ] Art and audio style direction (pixel art? resolution? palette?) → `docs/design/style.md`
- [ ] Core mechanics and controls → `docs/design/mechanics.md`

**Exit criteria:** the human signs off on the premise and style, and the scope fits the guardrails.

## Phase 2: Tech stack and engine (AI-led, in parallel with the human's review of the plot)
The AI proposes the stack with its reasoning. The human approves it. Then the AI builds a **minimal custom engine**.
We write our own engine instead of using Godot or Unity because building it is part of the experiment.
Small, focused libraries are fine where it makes sense (for example audio or bundling).

Current leaning, to be confirmed: **TypeScript + Vite + HTML5 Canvas 2D (or WebGL)**, running in the browser.
The reasons are zero install for players, fast iteration, an easy headless check with a browser automation tool,
and a language the AI writes well. Alternatives to weigh: Python + pygame, Rust + macroquad, Lua + LÖVE.

Engine features, in rough order:
- [ ] Game loop: a fixed timestep for updates and interpolated rendering
- [ ] Input: keyboard and gamepad, mapped to actions
- [ ] Asset loader: images, spritesheets, audio and JSON, with a loading screen
- [ ] Rendering: sprites, animation, tilemaps, camera and a pixel-perfect scale
- [ ] Scenes or states: title, game, pause and game over
- [ ] Collision: AABB and tilemap collision
- [ ] Audio: SFX and music with volume control
- [ ] Debug overlay: FPS, hitboxes and an entity count
- [ ] Unit tests for the pure logic (math, collision, state)

**Exit criteria:** a test scene where a sprite walks around a tilemap with collision, a camera and sound.

## Phase 3: Assets
- [ ] Choose the asset sources that match the style guide (see the `asset-sourcing` skill)
- [ ] Verify every license and record each asset in `ASSETS.md`
- [ ] Settle on one coherent look: avoid mixing packs with clashing styles or resolutions
- [ ] Fill the gaps (placeholder art, generated SFX) and track them too

## Phase 4: Vertical slice
- [ ] One complete level with the core mechanic, art, sound and a win/lose condition
- [ ] Title screen → level → end screen
- [ ] Human playtest, with feedback logged in the devlog

## Phase 5: Content and polish
- [ ] The remaining levels and story beats from `plot.md`
- [ ] Juice: screen shake, particles and transitions
- [ ] Settings (volume, controls) and save progress
- [ ] Bug bash and a performance check
- [ ] Build and deploy (for example GitHub Pages)

## Phase 6: Retrospective
- [ ] `docs/RETROSPECTIVE.md` covering what the AI did well and badly, how many human interventions it needed and what we'd do differently

---

## Open questions
- Genre and premise (Phase 1)
- Browser or desktop target (leaning towards browser)
- Pixel art versus vector or hand-drawn style (this affects asset availability a lot)
- Whether to allow AI-generated art or audio for gaps, or only human-made free assets
