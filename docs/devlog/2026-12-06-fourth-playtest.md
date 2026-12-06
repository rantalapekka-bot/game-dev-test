# 2026-12-06: Fourth human playtest (v0.5) and the first growth loop (Phase 2f)

The human played v0.5 (build d7a2f69) for 10 min 31 s and beat Pakkanen in round 14 with 50 of 50 vitality left.

**The human's feedback:**
1. It's still too easy to gather a ton of materials. Cut gathering in half or to about 6 at a time, and make resource
   nodes rarer: "not everywhere needs to be a resource node".
2. A wolf spotted them once but never tried to bite.
3. Next, add village development, so there are more ways to spend materials.
4. Add the first skill tree and the second fight of Act I, to try the XP, level-up and talent ideas.
5. Maybe excess materials could level up the champion.

**What the log showed:**
- **The haul:** 48 wood, 16 food, 17 iron and 2 honey from 35 gathers, against v0.4's 22 / 16 / 13 by day 6. Closing the
  bonfire loophole and the harsher cold slowed gathering down but didn't cap it. Most gathers were still on fields and
  bogs within 3 tiles of home.
- **Spending:** 42 crafts and 15 take-aparts in the workshop. The human crafted 14 Trail Breads and took 10 apart again,
  and made and unmade Pine Shields too. They had far more than they could use, and 29 wood and 12 food were left unspent.
- **3 chases, 0 bites, and 3 torch waves.** All three chases ended in a wave, so the torch works. One chase lasted
  about 10 seconds while the human crossed a bog (speed 1.1 against the wolf's 1.8) and never ended in a bite.

**The wolf (point 2) was a real bug, caused by the AI's design:**
- A chasing wolf stepped in a straight line at the apprentice, and any step into firelight was undone.
- Behind a lake, or with a sauna or campfire between them, it pushed against the obstacle forever. It stayed in sight
  and in "chase" but never arrived.
- A regression test (a lake wall between wolf and apprentice) fails on the old code. Wolves now follow the shortest path
  that avoids firelight, and give up when there is none. Committed separately (436b551).
- The v0.4 design was written and tested only on open snow, which is why the tests never caught it.

**A second bug, found by the automated playtest:**
- With the wolf fix, a wolf caught the playtest's apprentice on day 1. The same run exposed an older problem: a wisp's
  pull dragged the apprentice off a forest tile mid-gather. The gather then "finished" on open snow, took nothing, and
  logged an empty action.
- Now an action is lost when its tile changes. This was a test that should have existed when wisps were added.

## Decisions (the human's, via the question round)
All four were the AI's recommendations:
- **Scarcity:** a pack of 6, and resource nodes on about 1 in 3 forest and bog tiles (2 each), marked on the map.
- **Buildings:** smithy, sauna, ski-maker and lookout cairn, two levels each.
- **Materials to XP:** the **feast**: food and honey fed to Hiillos at the hearth become XP. Wood and iron go to buildings and cards.
- **Talents:** 3 branches × 3 tiers (Body, Voice, Kantele), with a preview of all nine.

## What the AI decided on its own (flag these if they're wrong)
- **Two talent numbers changed after the human approved the preview.** The balance tool showed Body far ahead (95–100% wins
  on moon 2) and Voice behind, so Heavy Hands went from +2 to **+1** and Verse Power from +30% to **+50%**.
  Moon 2 challengers have **+25%** vitality (first tried at +15%, which was too easy with any talents).
- **Lookout cairn level 2** marks runestones and groves instead of "revealing a weakness": the duel already shows
  the weaknesses, so that level would have done nothing.
- **Between moons:** crafted cards last one duel only, unspent materials stay in the storehouse, and words carry over.
  Cairns, runestones, groves and nodes are placed anew each moon ("the words are scattering", plot beat 2), but the
  land, campfires and saunas stay. The fog resets, which gives the lookout cairn its purpose.
- **Food is now the scarcest resource:** 3 of the 8 village fields, plus fishing holes (1 in 3 lakeside tiles). It feeds
  both the feast and Trail Bread. That's a deliberate tension, but it's the first thing to check in the log.
- **A lost duel** gives 6 XP and wounds Hiillos (−15 vitality next duel) unless the sauna is built. The campaign continues.
  Hope and villagers are not built.
- The build stops after the second duel. Act I's third moon is the next step if this loop works.

## Balance (moon 2, the balanced loadout, against wolves / Pakkanen / elk)
| Build | Wins |
|-------|------|
| No talents | 68% / 72% / 44% |
| Body: Tough Hide + Heavy Hands | 95% / 96% / 86% |
| Voice: Deep Breath + Verse Power | 84% / 84% / 57% |
| Kantele: Soothing Tune + Lull | 88% / 91% / 89% |
| Smithy 2 cards, no talents | 95% / 95% / 90% |

Body is still the strongest, but it's close. Voice depends on finding verses, so the balanced loadout (one verse)
undersells it. That fits the design ("a singer needs words"), but the next play log should show whether it feels weak.

## Process notes
- **The AI repeated a known mistake.** It used `sed` with `&` in the replacement on CLAUDE.md and mangled the line,
  exactly like the CLAUDE.md mishap earlier today. It caught it in the diff, restored the file and redid the edit with an exact
  Python replacement. A scripted edit of `tools/balance.ts` also half-applied, and the file was rewritten whole.
  **Lesson (again):** use exact-match replacement (the Edit tool or Python with asserts), never `sed`, for text with `&`, `|` or `\`.
- The play log answered the wolf question in one grep. The "chased" event followed by 10 seconds without a bite pointed
  straight at the chase code.
- Scope: five asks became one phase. Village visuals (buildings drawn on the map), hope, villagers and the third moon
  were left out on purpose.

## After the build: the roadmap and some research
- The human approved pushing v0.5 (d7a2f69), and set a goal: **a full playable session with most core features by v0.9**,
  with new features in every build. They chose an act-by-act roadmap and 9 moons of 9 days (PLAN.md), and to wait for
  v0.6 feedback before building v0.7.
- They asked the AI to research common game development patterns, and interview techniques for asking better questions
  after their playtests. The results:
  - `docs/design/polish-ideas.md`: proposals by build, each with its source.
  - A semi-structured interview method in the playtest skill: cued recall from the play log, one good and one bad
    moment, neutral wording, at most about 6 questions.
  - `docs/playtest-ratings.md`: the same 4 ratings asked every build.
- **A finding about the AI's own process:** the old playtest skill suggested yes/no questions that name the worry
  ("Does the jump feel floaty?"). The research calls that leading, and the AI's question rounds so far often mixed
  "how did it feel" with "what should we build". They're now separate.
