# 2026-12-07: The Act III playtest of v0.10, and the first full run

The human finished the campaign: Act III, the Last Night, and Louhi, won with the ending of song. This is the first
full run of the game by a person. They reported six problems and asked to "make fixes to those, then push again":
- several eagle shadows at once, which looked wrong;
- no way to see the known words in the village;
- the top level reached early, so every talent could be taken;
- no iron on the fells;
- a deck list that ran off its panel;
- the ending of song running off its panel.

**What the play log showed:**
- **The top level came at moon 7** (228 XP; it was at 220). The run ended at 384 XP.
- **Every duel from moon 7 on, Louhi's included, ended with Hiillos at 72–85 of 85 vitality.**
- **Unused food:** 24–31 at every moon.
- **A bug in the lead's own change one commit earlier:** the play log's new build stamp used the event name `build`,
  which the village already uses for building. The summary printed "built undefined level undefined". It's renamed,
  and the summary reads old logs either way.

**How it was done:** two agents and the lead, in parallel.
- **The board agent: the eagle and iron.**
  - It cut the fells to one eagle, and added a guard so that two can never pass at once.
  - It redrew the shadow, which had read as "a smear with coloured specks", as a soft silhouette seen from below. It
    checked the result by running the game's drawing code under node and composing PNGs to look at.
  - It added iron ore to the fell sides, with its own random stream, so the maps are otherwise unchanged. It checked
    that over 24 maps.
- **The growth agent: a fourth tier.**
  - It added one capstone per branch, 9 points for 12 talents, and a curve whose top level comes around the Last Night.
  - It tried weaker capstones first, and changed them when the balance tool showed one barely beat Lull and another
    added 25 points of win rate.
- **The lead: the deck list, the ending's pages and the words.**
  - **The deck list** switches to one-line rows when it would overflow.
  - **The ending** turns its page when the next paragraph won't fit.
  - **The words** show in the village's top bar.
  - **New playtest shots:** each page of the ending of song, and a deliberately big deck. Neither had been in the
    playtest, which is how both overflows got through.

**Found along the way:** the frost sting, where each frost card costs Hiillos 2 vitality until the word Frost is known,
was explained nowhere in the game. The human only noticed it as a question. It's now told in the workshop's Frost tab,
in the deck's tooltips and with the word list.

**A problem left for the human:** the late game is easy. The balance tool, updated to take 9 of the 12 talents, puts a
balanced deck at 75–99% at moon 9 and 82–100% against Louhi, against targets of about 60% and 40–55%. The human's own
run agrees (85 of 85 vitality left after Louhi). The new talents make this a little worse, but it was already so with
8–9 talents by moon 7. Fixing it means making the challengers of Acts II and III stronger, which changes the whole
run's feel, so it's left for the human to decide.
