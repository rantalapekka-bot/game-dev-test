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
