---
name: playtest
description: Use after implementing or changing gameplay, engine, rendering or asset code, to actually run the game and verify the change works, including smoke tests, screenshots, console error checks and preparing things for the human to playtest.
---

# Playtest and verification

Passing tests aren't the same as a working game. Verify changes in the **running game**.

## Automated checks (the AI does these)
1. Run the unit tests and the type check or lint (see the commands in `CLAUDE.md` → Tech stack).
2. Start the dev server or game.
3. If it's browser-based, use a headless browser (for example a Playwright script in `tools/`) to:
   - load the game and wait for the loading screen to finish
   - fail on **any console error** or failed network request (missing assets)
   - send key inputs for a few seconds (move, jump, act)
   - save screenshots to `screenshots/tmp/` and look at them
4. Check the frame time in the debug overlay. Aim for a steady 60 FPS.

## Human playtest requests
When something needs a human's judgement (feel, difficulty, fun, visuals), ask for it specifically.
- Tell them what changed and how to run it (one command).
- Ask 2 or 3 concrete questions ("Does the jump feel floaty?", "Is level 2 too long?").
- Log their feedback in `docs/devlog/` along with what you changed in response.

## Reporting
State plainly what you verified and how. If something couldn't be verified, such as audio in a headless
browser, say so rather than implying it works.
