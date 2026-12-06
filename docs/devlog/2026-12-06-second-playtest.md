# 2026-12-06: Second human playtest (v0.2, Phase 2b)

The human played the v0.2 build overnight and reported back in the morning. The commits from the night before
(v0.1 screenshots, Phase 2b and the v0.2 screenshots) were pushed after this playtest, as agreed.

**The human's feedback, in substance:**
1. **Costs were understood this time.** The path preview, stamina pips and the "not enough left to act there" warning
   fixed the main complaint from the first playtest.
2. **Preparation mattered.** The haul visibly shaped the duel. But the human wasn't sure they could have won without the
   0-cost damage cards "that I think came from 1 wood" (the Torch).
3. **The environmental sounds were too loud** compared with the rest of the audio.
4. **The night didn't feel like night.** It should be darker outside.
5. **Proposal: real-time exploring** outside the village instead of the turn-based board, while knowing it moves
   away from the original board-game idea.
6. **Nothing about improving the village came up.**
7. The human found **3 origin fragments** (all three cairns), which helped.
8. **Request: tools that log playthroughs** so the AI can see what the human did and how it went.

**AI notes:**
- Point 1 is the first sign that a fix from playtest feedback actually worked as intended. The fix was a direct answer
  to the first playtest's "it wasn't clear what uses turns".
- Point 2 was right. The balance simulator confirms it:

  | Deck (on top of the starting deck) | Wolves | Pakkanen | Elk |
  |---|---|---|---|
  | Starting deck only | 2% | 15% | 0% |
  | 3 wood → 3 Torches | 76% | 88% | 0% |
  | 6 wood → 6 Torches | 91% | 98% | 3% |
  | 6 wood → 3 Pine Shields | 38% | 58% | 18% |

  A 0-breath card is free damage every time it is drawn, and two of the three challengers are weak to fire. The AI's balance
  pass only tested five fixed loadouts, each with at most two Torches, so it **never tested the cheapest strategy a player would
  find.** A lesson for the balance tool: also test "spend everything on the single most efficient card".
- Points 3 and 4: the AI tuned the night darkness and the ambience by looking at screenshots and reading numbers. It can't
  hear the audio, and a screenshot doesn't show how a whole session feels. Both were left too mild. Fixed in Phase 2c:
  - night overlay 0.8 → 0.92 with smaller light pools
  - wind 0.35 → 0.12
  - campfire 0.6 → 0.25
- Point 5 is a big design change and belongs to the human, so the AI asks before building it (see `docs/PLAN.md`, Phase 2c).
- Point 6 is expected: village building is in Phase 4. It shows, though, that the "village development" pillar is absent
  from the current loop.
- Point 8 is a good idea for the experiment. So far the AI has only had the human's summary to work from. Now there's
  a record of what actually happened.

## Play logs (built in response to point 8)
- `src/engine/playlog.ts`: a generic event log. Each event carries a timestamp in milliseconds since the session started. Events go out in batches to the dev server every 5 seconds,
  and through `sendBeacon` when the tab closes or is hidden. Focus and blur are logged, so idle time can be told apart from
  thinking time.
- `tools/playlog-server.ts`: a Vite dev-server plugin that appends batches to `playtests/<session>.jsonl`. Sessions from
  automated browsers go to `playtests/auto/`. It only runs under `npm run dev`, not in the production build. `?nolog` turns it off.
- The game logs:
  - journey start, every move, action and night, and the moon's end
  - each craft and uncraft in the workshop, plus the final deck
  - every duel step, with the rule events and the state left behind, and the result
  - the build (commit hash, "+dirty" if uncommitted), so a log says which version was played
- `npm run playlog` summarises the newest session:
  - day by day, with stamina spent walking, on actions and left unused
  - the workshop
  - the duel round by round
  - a per-card table (plays, damage, block, heal)
  - time per phase
- `npm run playlog -- --list` lists all sessions.
- The automated playtest now checks that the full moon's log reached disk.
  - **The first run caught a real bug:** Playwright closes pages without firing `pagehide`, so the last batch of each page was lost.
  - A human closing a tab does fire it, but the AI also added an explicit flush.
  - The same run showed two summary mistakes, both fixed:
    - the round's HP line was attached to the wrong round
    - the village was listed as a cairn
- `playtests/` is gitignored: logs are personal play data. Notable findings get copied into the devlog instead.

## The human's decisions on the follow-up questions
- **Real-time exploring: cold is what limits a day.**
  - Camping always warms you up and no longer costs wood.
  - The world has natural sources of warmth (campfires, saunas and so on) that extend how far you can go each day.
  - *The AI had recommended a daylight clock. The human's idea fits the setting better.*
- **Movement:** both WASD/arrows and click-to-move.
- **Threats:** start with light threats to avoid. Real-time combat may follow after a playtest.
- **The Torch:** the human found "burns out" too big a change to take on trust. They asked for a test at 6, 5 and 4 damage, keeping the most balanced.
  - The yardstick is what the same 6 wood buys elsewhere: 3 Pine Shields win 38% / 58% / 18% against wolves / Pakkanen / elk.
  - All-in Torches came out as follows:
    - burning out at 6 damage: 82 / 93 / 1
    - at 5: 75 / 86 / 0
    - at 4: 46 / 62 / 0
  - **Chosen: 4 damage, burns out.** It is the only variant where Torches are a fair specialist pick rather than the best use of wood.
  - The balance tool now includes "all-in" loadouts.
- **Side finding:** mixed loadouts win 84–99%, above the 65–80% target. A broad retune waits until real-time exploring
  changes how much a moon yields.
- **AI slip:** a stray `cat >> /dev/null` in a shell command waited on input for 5 minutes. The AI then suspected an
  infinite loop in the duel code before finding its own typo. It cost time but no harm.

## Real-time exploring (Phase 2d)
The human's second round of answers:
- **sleeping** ends the day
- **collapsing** sends you home with half the pack lost
- **two kinds** of threat: wolves and wisps
- village building comes **after** this change

**What was built:**
- `systems/journey.ts` lost the stamina pool. It now has:
  - warmth
  - timed actions
  - free camping
  - collapse
  - positions in fractional tiles, so the rules stay free of pixels
- A new pure module, `systems/explore.ts`, steps the world at a fixed 1/60 s:
  - movement with axis-separated collision
  - click routes
  - the warmth drain and its sources
  - the wolves and wisps
  - finishing actions and collapsing from cold
- 10 new unit tests play parts of a day without a browser, for example "stand 2 s in a forest", "hold right into the dark", or "a wolf 2 tiles away".
- The map gained campfires (4) and saunas (2, by lakes when there are lakes). The sauna is a small log hut from the pack's house tileset.
- The board scene was rebuilt. Key changes:
  - a warmth bar that blinks red when low
  - frost creeping in from the edges when cold
  - a pause menu on Esc, which used to quit the moon in one key press
  - warmth sources and wisps glowing in the dark
- The playtest now holds D to walk, clicks a forest, gathers with E and sleeps with R. It also checks that **every event logged in the
  page reached disk**.

**Things that went wrong:**
- The new route event didn't appear in the log. The AI first suspected lost network batches, and added the in-memory versus
  disk comparison to tell the two apart. That showed nothing was lost: the playtest had clicked the forest the apprentice was
  already standing on, so no route was ever made. The check stays, because it's useful.
- Two of the first unit tests were wrong, not the code. One ran the world for 30 s after a 9 s walk, so the apprentice
  froze and was carried home, which is correct behaviour. The other imported a helper from another test file, which ran that
  file's tests twice.
- The first screenshots showed a sauna on the map's edge row and a wisp that had already been touched, so it was invisible.
  Sites are now kept off the border, and the screenshot was moved.

**Not yet known:** whether it's fun, and every number (drain, speed, action times, threat strength) is a first guess.
A day lasts roughly 30–50 seconds of walking. That's what the human's play logs are for.

**The human's next idea, received during this work:** a prologue before the first moon. The night falls for good,
and the village must light a central bonfire, so the apprentice fetches 3 wood from the nearby forest. It teaches the
controls, gathering and the cold.

## The prologue (the human's idea)
It was built the same session, on top of real-time exploring. The pieces:
- `startPrologue` puts the bonfire out and removes the threats.
- `prologueForest` finds the nearest forest by walking time that holds 3 wood.
- `lightBonfire` lights the bonfire once 3 wood are home.
- Until the bonfire burns, the village gives no warmth.

The scene gives one hint at a time:
- how to walk
- then the marked forest and E
- then "carry it home, watch your warmth"

When the bonfire lights, its glow grows over 1.5 s, and a closing panel leads into moon 1 on the same map.
The title now offers **Begin** (with the prologue) and **Skip the prologue**.

The playtest plays the prologue end to end before the moon, and checks that the bonfire starts out and gets lit.
The first screenshots caught one bug: the side panel vanished once the bonfire was lit. It's fixed.

The prologue's texts (the sun not rising, the closing panel) are the AI's draft wording for the human to edit.
