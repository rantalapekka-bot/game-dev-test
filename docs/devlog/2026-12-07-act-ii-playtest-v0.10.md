# 2026-12-07: The Act II playtest of v0.10

The human continued the campaign through Act II (moons 4–6) on 6ad2e39 and reported two things: the Water tab's
card texts overlapped (with a screenshot), and "Moon 6 Day 5 I think I have a ton of resources, I'm just gonna skip a
bunch of days. Maybe 6 days per month in act 2? Or already in Act 1".

**What the play log showed:**
- Act I (the earlier session) used all 9 days of every moon, with warmth often near 0.
- Act II's moons 4 and 5 used all 9 days, with 4 collapses. Moon 6 was done by day 4: days 5–9 lasted 0–2 seconds
  each.
- Food and iron piled up: 33 food and 10 iron unused after moon 6. Wood was the only thing that ran out.
- The duels were easy. Hiillos won Act II's duels at or near full vitality, so the new wounds hardly came into play.

**The decision (the human's):** the lead offered four options with the data. The human picked the recommended one:
7 days from Act II on, 9 in Act I.

**Fixed:**
- **Workshop rows** now grow with their wrapped text. The lead added a screenshot of the Water tab to the playtest,
  since no screenshot had shown that tab, which is how the overlap got through.
- **The play log's build field was wrong:** "a3da0a1" for a session that used the brand, which came later. Vite fixes
  `__BUILD__` when the dev server starts, and the human's server had been running across commits, with hot reloads
  serving the new code. The dev server now stamps each new log with the commit at that moment.
- **The log printed "end of act undefined",** a field name mismatch in the summary tool.

**Not done, worth watching:**
- **The food surplus.** Feeding Hiillos at the hearth gives XP, but none was fed. Is the hearth missed, or not worth it?
- **Act II's duels look easy for a player who gathers well.** The shorter moons should tighten that; the balance tool
  still assumes full moons.
