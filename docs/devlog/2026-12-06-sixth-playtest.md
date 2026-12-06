# 2026-12-06: Sixth human playtest (v0.7, all of Act I)

The human played v0.7 (build 796eb3e, 22 min 34 s, seed frost-7916) and won all three duels. They gave four first
notes, and pushing v0.6 (up to 7a69c3e) was approved and done.

## What the human wrote
- A level-up should be usable at once, right after the duel, not when the next moon ends.
- Hiillos looks like a flame. They should look human, so the origin isn't obvious to everyone in the village.
- "The difficulty is now better, I feel like I actually need to select where I go and what I try to find in the maps."
- They still don't understand what the cairns, and the words found at them, do.

## What the log showed
- **The teaching from v0.7 wasn't seen.** The plans panel was never opened (0 times in 22 minutes). The box that explains
  verses was closed after 0.8 seconds.
- **Talents came late.** Hiillos reached level 2 after duel 1, but the point was spent only at the end of moon 2. Act I ended
  at level 4 with a point unspent.
- **The cold now bites:** 5 collapses and 10 camps over three moons, 10 chases and 9 torch waves, 1 bite. Many nights
  ended with under 10 warmth left. That fits "I need to select where I go".
- **Exploring is the game now:** board 15 min 15 s, village 1 min, workshop 1 min, duels 3 min 48 s. They searched 31 sites,
  found both reachable ember verses, and completed every challenger's origin.
- In moon 3, 12 food went into the feast after crafting (the hearth works as a sink for spare food).

## Decisions (the human's)
- **Hiillos's look:** the pack's **Boy** sprite (#13 of the 14 candidates in `docs/design/hiillos-options.png`). The AI had
  recommended Hunter (#4). The first time it asked, the preview sat in a deep temp folder; the human asked for it in the
  project instead.
- **Cairns: story + panel.** The human added: "What I don't understand are the words. So I guess not cairns but runestones."

## What was built
- **A talent screen right after a duel** that gives a level. It shares the Hiillos panel with the village. Points not
  spent there wait for the village.
- **Hiillos's sprite** is now Boy. NinjaFire was removed from the repo, and the importer lists Boy instead.
- **Cairns tell a line of the challenger's origin** (drafted, 3 per challenger; Pakkanen's and the elk's follow the
  Kalevala) and say what the Song of Origin now deals.
- **Words explain themselves:** the runestone message says a word needs its pair to make a verse, and names the pair when
  one completes. The side panel lists words as verse pairs ("Fire + Bind: Chain of Embers", "Frost + ?"). The top bar
  says "Song of Origin 1/3".
- **Two "origins" are now told apart:** Hiillos's ember count reads "Embers 1/3", and the challenger's reads "Song of Origin".

## Process notes
- **The AI's v0.7 teaching was in the wrong place.** A panel behind a key and a box that's clicked away both went unseen. The
  fix moves the information to where the player already looks: the side panel, and the message at the moment of the find.
  **Lesson:** teach in the place of use, not in a separate screen.
- The confusion about words probably started with **two kinds of stone site** (cairns and runestones) and **two meanings of
  "origin"** (Hiillos's and the challenger's). Both came from the AI's own naming.
- A playtest step failed because posing the apprentice around the map drained the warmth until they collapsed. It was a
  test-setup problem, found from the screenshot.
