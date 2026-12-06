# v0.4: real-time exploring and the prologue

- **Commit:** ebdce9d ("Add the prologue: the night falls and the village needs a bonfire"), 2026-12-06, on top of e55dbca
  (real-time exploring)
- **Phase:** 2d. These are the human's decisions after the second playtest: real-time exploring with cold as the limit,
  plus the human's prologue idea. See [the devlog](../../devlog/2026-12-06-second-playtest.md).
- **Seed:** `playtest`. The playtest bot sets the scene for some shots: it moves the apprentice next to a wisp and a sauna,
  and it sets warmth low. Shots 11–15 use the same test haul as v0.2 and v0.3.

| Image | What it shows |
|-------|---------------|
| ![title](01-title.png) | **01: title.** Now **Begin** (with the prologue) or **Skip the prologue**. |
| ![prologue](02-prologue-start.png) | **02: prologue.** The sun doesn't rise and the bonfire below the house is cold (unlit logs). The amber marker points to the nearest forest. The HUD counts bonfire wood. |
| ![lit](03-prologue-lit.png) | **03: the bonfire is lit** after 3 wood come home, and the village's light grows. |
| ![prologue end](04-prologue-end.png) | **04: the end of the prologue**, leading into the first moon. |
| ![moon start](05-board-start.png) | **05: moon 1, day 1.** The warmth bar has replaced the stamina pips. Campfires and the sauna glow in the dark. |
| ![click route](06-board-click-route.png) | **06: click-to-move.** The route is dotted. (The bot had just walked a little with D.) |
| ![gathering](07-board-gathering.png) | **07: gathering takes 3 seconds.** A progress bar shows over the head and on the button. |
| ![wisp](08-board-wisp.png) | **08: a will-o'-wisp**, a cold light over the bog. |
| ![sauna](09-board-sauna.png) | **09: at a sauna**: "Bathe in the sauna (3s) [E]". |
| ![cold](10-board-cold-debug.png) | **10: low warmth.** The bar blinks red, frost creeps in from the edges, and the debug overlay is on. |
| ![moon end](11-moon-end.png) | **11: the moon ends.** |
| ![workshop](12-workshop.png) | **12: the workshop.** |
| ![duel](13-duel-start.png) | **13: duel, round 1.** |
| ![foe](14-duel-foe-acts.png) | **14: the challenger acts.** |
| ![result](15-duel-result.png) | **15: victory.** |
| ![pakkanen](16-duel-pakkanen.png) | **16: Pakkanen.** |
| ![elk](16-duel-hiisi-elk.png) | **16: Hiisi's Elk.** |

## Compared with v0.3
- The board is no longer turn-based. You walk in real time with WASD, the arrows or the mouse, and actions take a few seconds.
- **Warmth** replaces stamina. It drains by the ground and comes back at home, by campfires, in saunas and at groves.
  Running out means collapsing: carried home, half the pack lost.
- Camping is free and always warm. The "sleep in the cold" option is gone.
- There are wolves (they chase you and bite for warmth) and will-o'-wisps (they lure you and chill you) to avoid. Wolves are rare in these shots.
- A prologue: the night falls, and the village bonfire needs 3 wood.
- Esc now pauses instead of quitting the moon.
