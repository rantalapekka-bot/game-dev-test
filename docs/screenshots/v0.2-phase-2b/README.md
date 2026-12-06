# v0.2: Phase 2b playtest fixes

- **Commit:** 90fe4bd ("Phase 2b: 640x360 with Ninja Adventure art, stamina day, card duel, audio"), 2026-12-06
- **Phase:** 2b. These are the fixes for the first human playtest; see [the devlog](../../devlog/2026-12-06-phase-2b.md).
- **Resolution:** 640×360, shown here at 2× (1280×720). The art is from the Ninja Adventure pack (CC0), plus our own
  generated pieces (bog, fields, hills, runestones, groves, cairns, the elk).
- **Seed:** `playtest`. The challenger for this seed is the Wolves of Pohjola. Shots 06–10 use a test haul injected
  by the playtest script (4 wood, 2 food, 3 iron, 1 honey, 4 words, 2 origin fragments).

| Image | What it shows |
|-------|---------------|
| ![title](01-title.png) | **01: title.** The apprentice and Hiillos at a campfire, with generated kantele music playing. |
| ![board start](02-board-start.png) | **02: board, day 1.** Väinölä (the pack's log house) among fields. HUD, left to right: day pips, stamina pips, the challenger and origin fragments. The side panel shows what you can do here, the ways to end the day, the pack, home and words. Badges show what can be gathered on tiles reachable today. |
| ![path preview](03-board-path-preview.png) | **03: path preview.** Hovering a forest 8 stamina away: the route dots, the stamina pips that would be spent blinking, and a tooltip warning that nothing would be left to gather there. |
| ![after walking](04-board-after-gather.png) | **04: after walking there anyway.** Stamina is 0, so "Gather wood (2)" is disabled and the only way to end the day is "Sleep in the cold". This is the trap the warning in 03 is for. (The playtest bot walks there on purpose.) |
| ![day 2](05-board-day2-debug.png) | **05: day 2 after a cold night** (5 stamina, not 8), with the F3 debug overlay. |
| ![moon end](06-moon-end.png) | **06: the moon ends.** A summary of what's home, the words and the fragments. |
| ![workshop](07-workshop.png) | **07: the workshop.** Recipes turn the haul into cards. The right side shows the resulting deck: base cards in white, crafted in green, verses in gold, the Song of Origin in copper. |
| ![duel start](08-duel-start.png) | **08: duel, round 1.** The challenger's next move is shown at the top right. The hand shows live numbers against this foe (the Torch's "Deal 6!" is boosted by the wolves' weakness to fire). |
| ![foe acts](09-duel-foe-acts.png) | **09: the challenger acts** after the round ends: a caption, floating damage, and a hit flash. |
| ![result](10-duel-result.png) | **10: victory.** |
| ![pakkanen](11-duel-pakkanen.png) | **11: Pakkanen**, using the pack's giant ice spirit. |
| ![elk](11-duel-hiisi-elk.png) | **11: Hiisi's Elk** (generated from the pack's horse), telegraphing Lower Antlers followed by Wild Charge. |

## Compared with v0.1
- The resolution doubled to 640×360, and placeholder art drawn in code was replaced by the pack and generated art.
- The board was 20 days of "one move and one action". It is now 12 days with a stamina pool, and costs are visible
  before you commit.
- The contest was an autobattle you watched. It is now a card duel you play, with a deck built from the journey.
- There was no music, only synth beeps. Now there's pack music and SFX, plus generated kantele music and wind.
