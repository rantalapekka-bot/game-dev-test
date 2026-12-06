# 2026-12-06: Third human playtest (v0.4, real-time exploring)

The first human session with a play log. **The log was worth building.** It answered "not sure how long my play
session was" (8 min 37 s: 7 min on the map, 19 s in the workshop, 66 s in the duel), and it showed the causes behind
the human's impressions.

**The human's feedback:**
1. The cold is too relaxed: it allows gathering the whole map. Maybe emptying the bag at the village should spend a day?
2. Wolves are annoying: they don't go away after biting, and there's no way to fight back, which makes some tiles hard to reach.
3. Tutorial and story texts should be more prominent: a box you click away, not a line at the bottom that fades out.
4. (Mid-session) Leaving the tab and coming back plays tons of kantele sounds at once.

**What the log showed:**
- **The prologue** took 21 seconds. The marked forest was 2 tiles away.
- **The moon** was done by day 6: 22 wood, 16 food and 13 iron at home, against v0.2's typical 4 / 2 / 3. Days 7–12
  were spent resting at home. The duel was won with 10 Torches (54 damage, the most of any card).
- **The AI's loophole:**
  - The bonfire's warmth radius (1.6 tiles, centred in front of the house) covered the fields and bogs around the village.
  - On day 6 the human gathered about 10 tiles next to home with warmth at 100 the whole time.
  - The AI's own playtest never gathered next to the village, so it never saw this.
- **Wolves:** 8 chases and 7 bites, three of them at one spot, (5,14). The same wolf came back after its 6-second retreat.
- **12 actions were cancelled by moving.** Most likely E was pressed while a direction key was still held. The human didn't
  mention it; the log did.

**The kantele bug (point 4):**
- The scheduler queued notes against the audio clock, which keeps running while a hidden tab stops calling `update`.
- On return it caught up note by note. A regression test showed **214 notes queued at once** after a minute away.
- It now skips ahead. This one was the AI's oversight: the engine-dev skill even lists "audio that won't start until the
  user interacts" as a pitfall, but not this one.

**The human's decisions:**
- **Unload only by sleeping at home**, so each trip costs a day.
- **Wave your torch (F)** to drive wolves off until morning, rather than real combat.

**Built:**
- the two decisions above
- the bonfire's warmth limited to its own tile
- 25% more drain
- 3 campfires instead of 4
- a wolf that bites leaves for the day
- story boxes that pause the game
- held keys that don't cancel an action

The playtest dismisses story boxes, presses F and checks the cooldown and the warmth cost.

**For the experiment:** this is the first round where the AI could check the human's impressions against data. Two of the
four points (the cold, the wolves) had causes the human couldn't have seen. One problem (cancelled actions) came only
from the log.
