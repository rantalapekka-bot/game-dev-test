# 2026-12-06: Fifth human playtest (v0.6) and v0.7, all of Act I

The human played v0.6 (build 7a69c3e, 19 min 15 s, 2 min 15 s of it with the window in the background). This was the first
playtest with the interview method from the playtest skill: read the log first, then the human's notes, fixed ratings,
three cued questions, and design decisions in a separate round.

## What the human wrote
Eight notes and a screenshot:
- sauna and campfire are too efficient ("maybe have campfire only return up to 50% warmth?")
- resting where a threat spawned makes it wake right next to you
- a bite should lower max warmth until rest, so a fire or sauna can't undo it
- waving the torch doesn't stop gathering, and costs too little
- going back from the workshop clears the crafted cards
- scouting isn't very useful
- "by day 7 I already feel like I have everything I need"
- where the songs (verses) come from isn't clear
- the screenshot: the story box text ran behind the Continue button

## Ratings (out of 4)
Exploring 2, village 2, duel 3, overall 2 (in `docs/playtest-ratings.md`). The comments:
- Exploring: the land has few unique things to discover, and not seeing what upgrades, spells or cards need makes
  gathering feel blind.
- Village: not much visible change, though the upgrades were good.

## The interview (questions built from the log)
1. **The west bog** (the log showed several days of camping there): they went for iron, the resource most likely to be spent.
   They call honey **"sap"**, and it was very rare. They wanted to upgrade every building. Much of the camping happened because
   a wisp spawned next to the iron.
2. **One good and one bad moment:**
   - Good: something happens after the first duel (levelling, talents).
   - Bad: they picked cards, went back to the village and **overspent by accident**, because going back had cleared the
     cards (the same bug as note 5, with its cost).
3. **The songs:** they thought the verses come from the **cairns** (for example the wolf one, −40%). They didn't understand what
   makes a verse appear as a playable card, or whether they can manage it.

**Two misreadings the AI would not have found without asking:** honey read as "sap", and verses thought to come from
cairns. Both are presentation problems, not rule problems. The icons had no names, and the runestone message ("A verse
awakens") was the only teaching.

## What the log showed
- Both duels were easy: decks of 30 cards, and Pakkanen was beaten with 9 Torches (54 damage).
- All origin fragments were found by day 5, which matches "by day 7 I have everything".
- 12 chases and 12 torch waves, but only 1 bite: the torch answered every wolf.
- 8 wisp touches, 4 of them at dawn right after camping on their bog (the respawn bug).
- Scouting was used twice. They went back and forth between workshop and village 3 times per moon.

## Decisions (the human's)
- Campfires up to 50% (their own idea); each sauna **once per day** (the AI's recommendation).
- Scouting marks what it finds, and points to the nearest cairn when it's off screen. And "the map could still be a little
  bit bigger".
- Gear slots, at most 8 crafted cards per duel (recommended).
- Discoveries: small finds (recommended), plus their own idea: **origin verses that tell Hiillos's origin**, slowly found,
  with passive bonuses, and maybe gear for Hiillos. In a follow-up they chose **a separate ember site** per moon for it, and
  moved **gear for Hiillos**, **hope** and **the darkness receding** to v0.8.

## What was built (v0.7)
See [PLAN.md](../PLAN.md) for the checklist and [the screenshots](../screenshots/v0.7-act-1/).
- **Fixes:**
  - the story box sizes to its text
  - threats wake at least 5 tiles from the camp, on their own kind of ground
  - the workshop keeps crafted cards for the moon
- **The cold:**
  - campfires warm to 50
  - each sauna once a day
  - a bite lowers max warmth by 20 until rest
  - the torch costs 10 and stops the action
- **Exploring:** a 29×29 map, 9-day moons, 6 small finds a moon, one ember site a moon, and scouting that reports and points.
- **Teaching:** a plans panel (P), a box for the first verse, and resource names.
- **Act I:** moon 3 at +50%, Väinämöinen's visit, gear slots, autosave and Continue, and buildings on the map.

## What the AI decided on its own (flag these if they're wrong)
- **A bite lowers max warmth by the bite (20)**, never below 40, and all warmth sources respect it, including groves and finds.
- **The torch cost 10.** The human said "too little"; 10 is 2.5 times the old 4.
- **The ember verses' wording and bonuses** (+5 vitality, +1 first-round breath, +1 Strike damage). They're drafts. The
  third verse mentions talons carrying something north, a hint at Louhi's eagle. That may say too much for Act I.
- **The find texts and Väinämöinen's visit** are drafts too. He reacts to the number of wins and to whether Hiillos found
  any verses.
- **Finds lie only in the open**, because under trees they were hidden by the tree art.
- **The scouting arrow** points only to cairns. The human said "cairn or origin", which could include the ember site.
  Easy to change.
- **The plans panel pauses the world.** It's a reading screen, and a cold timer would punish reading the help.
- **Autosave replays the moon from its start.** It doesn't save mid-moon, which would mean saving the whole journey.

## Balance (moon 3, challengers +50%, 3 talents)
| Build | Wins (wolves / Pakkanen / elk) |
|-------|------|
| Balanced haul, Body, no verses | 81% / 79% / 73% |
| Balanced haul, Body, 2 ember verses | 89% / 89% / 88% |
| Balanced haul, Voice, 2 ember verses | 62% / 66% / 39% |
| Balanced haul, Kantele, 2 ember verses | 77% / 70% / 92% |
| Gatherer haul, mixed talents | 64% / 30% / 70% |
| Strong haul (8 crafts), Body, 2 verses | 100% / 100% / 100% |

The gear slots cap the deck. v0.6's deck of 30 with 9 Torches is no longer possible: the most it can be is 9 base + 8 crafted +
the verses + the origin song. Voice is still the weakest with a one-verse haul, as in v0.6.

## Process notes
- **The AI repeated the escaping mistake four more times.** Python edits sent through the shell turned `\n` into real
  newlines (in a template string, a `join`, a balance header and an apostrophe). The typecheck caught them each time, and
  nothing broken was committed. The lesson from the fourth playtest ("never `sed` for text with `\`") wasn't enough, because
  the shell tool itself unescapes `\\`. **New lesson:** text with backslashes goes through the Edit or Write tool, never a
  heredoc.
- **The AI's own tuning broke its own playtest.** The torch went from 4 to 10, and the playtest set warmth to 14 before
  waving, so the apprentice collapsed. That turned into three confusing failures (F, warmth, R). Reading the screenshots
  found the cause in one look.
- **The AI misread its own arrow** in a zoomed screenshot (a wide triangle looked like it pointed up). It added the arrow's
  geometry to the playtest and checked that it points at the cairn, instead of trusting its eyes. Then it made the arrow
  narrower so people won't misread it either.
- **Stale screenshots:** `screenshots/tmp/` kept six files from older runs, under names the playtest no longer uses. They
  were caught by their timestamps before they went into the v0.7 set.
- The play log made the interview concrete. The camping, the 9 Torches and "all fragments by day 5" became questions, and
  the answers found two misreadings that no log could show.
