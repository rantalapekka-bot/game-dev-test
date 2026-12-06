# Project plan (rough)

This plan is a working draft and will change. Each phase ends with a short devlog entry in `docs/devlog/`.

## Goal

Ship a **small, complete, playable 2D game**: *Songs of Origin*, a Kalevala-themed mix of gathering, exploring and autobattling,
with one campaign of about 60 to 90 minutes (9 moons, with autosave) and a random map and events,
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
- [x] Concept pitches → `docs/design/concepts.md` (the human picked C, "Songs of Origin", with changes)
- [x] Chosen premise, setting and tone → `docs/design/premise.md` (draft v1)
- [x] Rough plot framework, beginning to end → `docs/design/plot.md` (draft v1, the human is reviewing it)
- [x] Art and audio style direction → `docs/design/style.md` (draft v1)
- [x] Core mechanics → `docs/design/mechanics.md` (draft v1)
- [x] First round of OPEN items answered (champion, twist, apprentice, visitors, meta-progression)
- [x] Second round answered: the champion is Hiillos, born of the sun's last ember, and picks a starting path (1 of 3)
- [x] The human reviewed premise, plot and mechanics v2. Changes applied in v3 (heroes on the map, longer days, a village to build, contest v1/v2)
- [ ] Commit and push the design docs

**Exit criteria:** the human signs off on the premise and style, and the scope fits the guardrails.

## Phase 2: Tech stack and engine (AI-led, in parallel with the human's review of the plot)
The AI proposes the stack with its reasoning. The human approves it. Then the AI builds a **minimal custom engine**.
We write our own engine instead of using Godot or Unity because building it is part of the experiment.
Small, focused libraries are fine where it makes sense (for example audio or bundling).

**TypeScript + Vite + Canvas 2D**, with a custom engine. See [TECH.md](TECH.md) (approved 2026-12-06).

- [x] Tech stack signed off
- [x] Project scaffold (Vite, TS strict, Vitest, Playwright, ESLint with an engine→game import ban)
- [x] Game loop (fixed timestep) and scene stack
- [x] Input (mouse-first, plus keyboard shortcuts mapped to actions)
- [x] Asset loader and manifest (fails loudly). *A loading screen waits until we have real assets (Phase 3).*
- [x] Renderer: sprites, animation, tilemap culling, fog of war, camera, integer scaling, stepped light layer
- [x] Bitmap font (our own, with ä and ö) and an immediate-mode UI kit (panels, buttons, bars, tooltips). *Cards come with the event system.*
- [x] Tweens and timelines (used by the contest replay)
- [x] Audio (master, music and SFX buses, unlocked on first input, a placeholder synth)
- [x] Seeded RNG, save/load slot (versioned), debug overlay (F3)
- [x] Battle simulation as a pure, tested function that takes a **loadout**, with a headless balance simulator (`npm run balance`)
- [x] Automated headless playtest with screenshots (`npm run playtest`)

**Exit criteria:** a test scene where a token moves on a fog-of-war board and a placeholder autobattle
replays from a simulated log, using a bitmap font UI and sound. ✅ *Met on 2026-12-06; the human hasn't playtested it yet.*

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
