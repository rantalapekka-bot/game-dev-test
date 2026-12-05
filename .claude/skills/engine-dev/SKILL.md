---
name: engine-dev
description: Use when designing, building or changing the custom game engine for this project, such as the game loop, rendering, input, assets, audio, collision, scenes, camera or debug tools, or when deciding whether code belongs in the engine or in the game.
---

# Engine development

We build a small custom engine on purpose, because building it is part of the experiment. Keep it **minimal,
readable and tested**. It only has to serve this one game well.

## Before writing engine code
1. Check `CLAUDE.md` → Tech stack for the chosen language, the commands and the layout. If the stack isn't chosen yet,
   propose one with its trade-offs first and get the human's approval.
2. Check `docs/PLAN.md` Phase 2 for the planned feature order. Build in that order unless there's a reason not to.
3. Only build what the game in `docs/design/` needs. Don't add speculative features.

## Architecture rules
- **The engine knows nothing about the game.** `engine/` must never import from `game/`.
- **Fixed timestep:** update at a constant dt (for example 1/60 s) with an accumulator, render with interpolation,
  and cap the catch-up steps to avoid a spiral of death.
- **Input as actions:** map raw keys and buttons to named actions ("jump", "left"). Track pressed, held and released per tick.
- **Pixel-perfect rendering** for pixel art: draw to a low-res buffer, scale up by an integer factor and turn smoothing off.
- **Separate pure logic:** keep math, collision and state machines free of rendering and I/O so they can be unit tested.
- **Asset manifest:** load assets from a single manifest, show a loading state and fail loudly on a missing file.
- **Debug overlay** behind a key toggle: FPS, entity count, hitboxes and the current scene.

## Workflow for each feature
1. Write a short note on what you'll build and how it'll be tested.
2. Implement it, adding unit tests for the logic.
3. Add or update a small demo or test scene that exercises it.
4. Run the tests and the type check or lint, then check it in the running game (see the `playtest` skill).
5. Tick the item off in `docs/PLAN.md`. Add a devlog note if something interesting happened, such as a bug,
   a redesign or a surprise.

## Common pitfalls to avoid
- Movement or physics that depends on the frame rate
- Subpixel camera jitter with pixel art (round the camera position when rendering)
- Collision tunneling at high speeds (sweep or substep)
- Audio that won't start until the user interacts in the browser (unlock it on the first input)
- Loading assets with relative paths that break in the production build
