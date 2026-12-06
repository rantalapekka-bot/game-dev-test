# v0.1: engine test build

- **Commit:** bdd66fc ("Build the custom engine and a playable engine test build"), 2026-12-06
- **Phase:** 2 (engine). This is the build the human played for the first playtest; see
  [the playtest devlog](../../devlog/2026-12-06-first-playtest.md) for the feedback.
- **Resolution:** 320×180, shown here at 4× (1280×720). All art is placeholder art drawn in code (`src/game/art.ts`),
  and there are no third-party assets. Sound is synth beeps only, with no music.
- **Seed:** `playtest`. The challenger for this seed is Hiisi's Elk; the contest shots force the wolves instead.

| Image | What it shows |
|-------|---------------|
| ![title](01-title.png) | **01: title.** A starry sky, a campfire, and three buttons: Begin a moon, Contest test and New seed. |
| ![board start](02-board-start.png) | **02: board, day 1.** The apprentice at Väinölä (the village) under a pool of torchlight. Amber squares are the tiles reachable with today's 2 move points. The tooltip shows terrain, move cost and stock. HUD, left to right: day, warmth, wood, food, iron, pack, words, origin fragments, moves. |
| ![board after days](03-board-after-days.png) | **03: board, day 6, with the F3 debug overlay.** The overlay shows FPS/UPS, the scene stack, the seed, the day and position, and the challenger. Explored-but-not-visible tiles are dimmed (fog of war). |
| ![contest mid](04-contest-mid.png) | **04: contest, 2 s in.** Hiillos autobattles the Wolves of Pohjola, with verses fired automatically in the order shown at the bottom. Known bug: floating combat text overlaps when several effects land at once. |
| ![contest later](05-contest-later.png) | **05: contest at ×4 speed.** |
| ![contest result](06-contest-result.png) | **06: contest result.** Victory after about 22 seconds of play the player only watches. The playtest called this "absolutely very boring". |
| ![moon summary](07-moon-summary.png) | **07: end of the moon** after skipping 20 days. It shows Hiillos's stats built from what was gathered, the verses known and the origin fragments. |

## What changed next
The playtest feedback led to Phase 2b: 640×360 with the Ninja Adventure pack, a stamina-based day, a card duel
instead of the autobattle, and music. See [PLAN.md](../../PLAN.md).
