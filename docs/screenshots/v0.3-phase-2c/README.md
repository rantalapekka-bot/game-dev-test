# v0.3: Phase 2c, second playtest fixes

- **Commit:** baeceb9 ("Make the Torch burn out after one play per duel"), 2026-12-06, on top of 2f6d9e7 (play logs, darker
  night, quieter ambience)
- **Phase:** 2c. These are the fixes for the second human playtest; see [the devlog](../../devlog/2026-12-06-second-playtest.md).
- **Why this set:** it's the last record of the **turn-based board** before real-time exploring replaces it.
- **Seed:** `playtest`, the same as v0.2, so the images compare directly. The test haul is the same as in v0.2.

| Image | What it shows |
|-------|---------------|
| ![title](01-title.png) | **01: title.** Unchanged. |
| ![board start](02-board-start.png) | **02: board, day 1.** The night is darker than in v0.2 (overlay 0.92, not 0.8) and the light pools are smaller. |
| ![path preview](03-board-path-preview.png) | **03: path preview.** Outside the torch and village light, the board is now deep blue. |
| ![after walking](04-board-after-gather.png) | **04: after walking to the forest** with no stamina left. |
| ![day 2](05-board-day2-debug.png) | **05: day 2 after a cold night**, with the debug overlay. |
| ![moon end](06-moon-end.png) | **06: the moon ends.** |
| ![workshop](07-workshop.png) | **07: the workshop.** |
| ![duel start](08-duel-start.png) | **08: duel, round 1.** The Torch now says "Once": it burns out after one play per duel. |
| ![foe acts](09-duel-foe-acts.png) | **09: the challenger acts.** |
| ![result](10-duel-result.png) | **10: victory.** |
| ![pakkanen](11-duel-pakkanen.png) | **11: Pakkanen.** |
| ![elk](11-duel-hiisi-elk.png) | **11: Hiisi's Elk.** |

## Compared with v0.2
- The board's night is darker, and the wind and campfire are quieter (you can't see that here).
- The Torch burns out after one play (4 fire damage, still free).
- Not visible: every `npm run dev` session is now logged to `playtests/` (see `npm run playlog`).
