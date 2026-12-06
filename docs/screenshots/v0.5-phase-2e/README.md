# v0.5: Phase 2e, third playtest fixes

- **Commit:** 8c1009d ("Third playtest fixes: unload by resting, torch vs wolves, story boxes"), 2026-12-06
- **Phase:** 2e. See [the devlog](../../devlog/2026-12-06-third-playtest.md).
- **Seed:** `playtest`, with the same staging and test haul as v0.4. The playtest closes story boxes automatically after
  the first one in the prologue (02) and the first in the moon (05).

| Image | What it shows |
|-------|---------------|
| ![title](01-title.png) | **01: title.** |
| ![prologue](02-prologue-start.png) | **02: prologue.** The opening text is now in a **story box** that pauses the game until it's clicked away. |
| ![lit](03-prologue-lit.png) | **03: the bonfire is lit.** The wood now goes straight to the bonfire. |
| ![prologue end](04-prologue-end.png) | **04: the end of the prologue.** |
| ![moon start](05-board-start.png) | **05: moon 1.** The omen in a story box. The side panel has **Wave torch [F]**. |
| ![click route](06-board-click-route.png) | **06: click-to-move.** |
| ![gathering](07-board-gathering.png) | **07: gathering.** Read texts stay in the log at the bottom. |
| ![wisp](08-board-wisp.png) | **08: a will-o'-wisp.** |
| ![sauna](09-board-sauna.png) | **09: a sauna.** |
| ![cold](10-board-cold-debug.png) | **10: low warmth**, with the debug overlay. |
| ![moon end](11-moon-end.png) | **11: the moon ends.** |
| ![workshop](12-workshop.png) | **12: the workshop.** |
| ![duel](13-duel-start.png) | **13: duel.** |
| ![foe](14-duel-foe-acts.png) | **14: the challenger acts.** |
| ![result](15-duel-result.png) | **15: victory.** |
| ![pakkanen](16-duel-pakkanen.png) | **16: Pakkanen.** |
| ![elk](16-duel-hiisi-elk.png) | **16: Hiisi's Elk.** |

## Compared with v0.4
- Story and tutorial texts are in click-away boxes instead of fading lines.
- The pack is only unloaded by resting at home ("Unload and rest"), which ends the day.
- F waves the torch to drive off wolves until morning. A wolf that bites also leaves for the day.
- The cold is harder: 25% more drain, 3 campfires instead of 4, and the bonfire warms only its own tile.
- Not visible: the kantele music no longer bursts after the tab was hidden, and actions ignore keys already held when they start.
