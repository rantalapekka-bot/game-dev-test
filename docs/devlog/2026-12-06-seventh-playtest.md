# 2026-12-06: Seventh human playtest (v0.7 with follow-ups) and the Act I fixes

The human played v0.7 again with the follow-ups (build 100cf1e, 25 min 58 s, seed rune-7060) and won all three duels:
Pakkanen in round 10, Hiisi's Elk in round 6 and the Wolves in round 5, ending each with 43 to 52 of 55 vitality. Then
came the interview. **v0.7 was pushed** up to 100cf1e, the build they played.

## What the human wrote first
- "At the next full moon the first of them will come": who knows this? Could an elder prophesy it, or Väinämöinen
  visit? Research world building and storytelling tips, and apply them throughout v0.8.
- "Hiillos must face it": nothing says who or what Hiillos is, or why they fight.
- "Marked on your map" suggests a separate map that can be opened.
- Upgrading the smithy doesn't seem to help fire verses.
- Dawn Song seems expensive, at least early on.
- The origin story text could stand out from the generic advice around it.
- The last word was found on day 3 of a moon. More words, or something that gives the stones value after that?
- Wisps can't really be dodged.
- Finds are underwhelming: usually one item, so gathering anywhere else is worth more.

Later, while the AI was working: settings (at least muting sound and music), more sound effects and more variety in the music.

## The interview
Ratings (the fixed four, out of 4): **exploring 3, village 2, duel 3, overall 3**. v0.6 scored 2, 2, 3 and 2, so
exploring and overall went up.
- **Village (2):** "It's still not very apparent to me how the village gets built up. Maybe if there was a more vivid
  visual representation somehow... not sure how tho considering the tileset we're using."
- **Duel (3):** "Quite a lot, but they do seem somewhat easy still."
- **Overall (3):** "Interested to learn more about the world and lore especially."
- *Cued: in moon 2, you went between the village and the workshop three times before crafting. What were you weighing?*
  "Comparing costs."
- *Cued: you left the last workshop with 15 wood and 14 iron. What were you weighing?* "I at least thought I had
  already bought everything." The 8 gear slots were full (the workshop's title said "gear 8/8"), so that was right. The
  leftovers stay in the storehouse, but nothing in Act I needed them: Act II needs something to spend them on.

Design round (the human's calls):
- **Who foretells:** Väinämöinen foretells the challengers in the prologue and leaves, and a village elder reads each
  moon's omen in the bonfire. The AI's reason for recommending this: in the plot Väinämöinen knows because Väinölä
  stole the Sampo, so his prophecy becomes a clue that the Act II twist pays off.
- **Why Hiillos fights:** "The cold can't touch them" (the stranger walked in through the frost without shivering, and
  repays the village that took them in). The human: "very good and mythic", and asked whether that means the sun had
  been gone a while, for the cold to have settled in. The AI's answer, in the text: it's midwinter, so the frost was
  already deep; the night simply never lifts.
- **The village's look:** a drawn village screen for v0.8.

## What the log showed
- **Exploring is the game:** board 20 min 15 s, village 51 s, workshop 1 min 3 s, duels 3 min 8 s. Plans were opened 10
  times (1 min 1 s), so teaching in the place of use worked: v0.7 itself had 0.
- **The cold bites:** 4 collapses and 8 camps. Two collapses followed a wisp touch, and one a wisp touch right after
  waving the torch at a wolf.
- **Cairn texts were read:** 20.7 s and 16.1 s on moon 1, and up to 30.6 s on moon 3. The ember verses were read for 6.7 s.
- **All 10 words were known by moon 3.** After that, a runestone said "The runes say nothing you do not already know."
- **Duels were easy for this deck:** a full 8 crafts, all three origin fragments and four to six verses. The
  simulator agrees: "strong" decks win 100% in every moon.
- At the last hearth, 11 food went into feasting, one click at a time.

## What was built
- **Story voices.** The prologue ends with five pages. Väinämöinen comes in on skis, foretells that Pohjola will send a
  challenger every moon, sees that the cold doesn't touch the stranger, and leaves "before anyone can ask how he knows".
  Then the elder, **Old Hilja** (a name the AI drafted), promises to read the fire each moon. Each moon opens with
  Hilja's omen: what the fire shows of the challenger, and how the last duel went (won or lost). Both characters use
  the pack's facesets (OldMan3 and OldWoman), the AI's picks for the human to review.
- **Story boxes** now have a portrait, the narration, the story itself in a gold inset (speech, an origin line, an ember
  verse), and the advice below it in a quieter colour.
- "Marked on your map" became "their stones show through the dark".
- **Fire:** the bigger forge (smithy 2) gives fire cards +2, and its text says so. **Dawn Song** costs 2 breath and
  deals 18 (it was 3 breath for 22, about 7 per breath, barely more than Ember Strike's 6).
- **Runestones** hold a new word or an old song (+4 XP for Hiillos at the moon's end). The AI first gave songs only once
  every word was known. The human changed it to about half and half, so that each campaign unlocks different words and
  seldom all of them. The first stone always holds a word, so the verse teaching still comes early.
- **Finds** give about two gathers' worth, often of two kinds, or full warmth, and say what they gave.
- **Wisps:** the torch puts them out until morning, and the first wisp touch teaches it. The AI first also slowed the
  wisps and weakened their pull (in a bog, the walk minus the pull was slower than a wisp). The human said the torch was
  enough, so the speeds went back.
- **Difficulty:** challengers grow +30% in vitality and +5% in attack per moon (it was +25% and 0).

## Research: storytelling for v0.8
The human asked for research on world building and storytelling tips. The sources are mostly developer blogs and
articles (opinion more than established practice):
- **Show, don't tell:** objects and places that suggest what happened. Players enjoy working out the story themselves.
  [Game Design Skills](https://gamedesignskills.com/game-design/environmental-storytelling/),
  [Game Developer](https://gamedeveloper.com/design/environmental-storytelling)
- **Tie the story to the mechanics.** Weave the systems into the world, so teaching doesn't feel like a kludge.
  Take stock of the game's verbs to see what stories it can tell.
  [Game Developer: narrative design tips](https://gamedeveloper.com/design/narrative-design-tips-i-wish-i-d-known)
- **A hub whose characters react to how each run went** (Hades): unique lines for milestones, filler lines in between,
  and a reason to come back. Withholding the protagonist's motive can pull players along, but here it confused the
  player, so Hiillos's motive is now given and only the origin stays a mystery.
  [Game Developer on Hades](https://gamedeveloper.com/design/how-supergiant-weaves-narrative-rewards-into-i-hades-i-cycle-of-perpetual-death),
  [itch.io: loops and arcs in Hades](https://itch.io/blog/774695/to-hell-and-back-again-a-look-at-loops-and-arcs-in-hades)
- **Lore inside the run** (Slay the Spire): encounters, events and enemy design carry the world, not long cutscenes.
  [ComicBook](https://comicbook.com/gaming/list/5-addicting-roguelikes-that-actually-have-great-stories/)

Applied so far: a character with a reason says each omen (Hilja, Väinämöinen), Hilja reacts to the last duel, and the
story is set apart from the advice. **For v0.8:** the drawn village shows what was built, and villagers can react there.
Act II's challengers and Vipunen should be told through places and finds on the map, not long texts.

## Process notes
- **Balance: the AI tried two bigger difficulty steps and backed out of both.** At +40% vitality per moon, and at +20%
  attack per moon, ordinary decks dropped to 0 to 26% in moon 3, while strong decks still won 99% with 36 or more
  vitality left. Scaling every challenger can't close the gap between a strong deck and the rest. That needs
  challengers designed to test strong decks (Act II) and the v0.9 balance pass. The voice talent branch is also weak
  against Hiisi's Elk (3% in moon 3).
- **The AI suggested a fix the human didn't want** (slower wisps). Their call was simpler: one counter, the torch.
- **The escaping problem struck again:** a backslash in a shell heredoc was eaten twice. Edits with backslashes now go
  through a script file written with the Write tool.
- "Old Hilja" (the name), the facesets, the prologue pages and the omens are **the AI's drafts** for the human to
  review, in `src/game/data/story.ts`.

## v0.8 steps 2 and 3: the drawn village, gear, Hiillos's origin
- **The drawn village** (step 2) was built from the pack's house tileset alone. Where it fell short (no sauna-like hut,
  no small lookout), the human offered to bring in another free tileset. A research agent checked about 20 packs.
  None both fits the style and has a licence we can use. Most good winter packs forbid redistributing their files,
  and the CC0 and CC-BY ones that are allowed don't match Ninja Adventure's look. Its recommendation was to derive the
  missing buildings from the pack itself (it has a stilted hut and a platform with a ladder that aren't imported
  yet). The best outside source is ArMM1998's CC0 "Zelda-like" shed, recoloured. Not done yet: waiting for the human.
- **Gear** (step 3) went in as the human refined it: found in the finds (which the v0.7 playtest found dull), three
  of each kind to match the three builds, and upgrades for all of them.
  - Balance: in the simulator, one piece at level 1 adds about 5 to 20 points of win rate in moon 3.
  - The voice pieces were too weak at first, adding 0 to 3 points, and were doubled.
  - A full set of three of one branch at level 2 wins over 95% for the body and kantele builds. That is more than a
    lucky Act I can give.
  - The voice build stays weak against Hiisi's Elk (under 10%) with or without gear. Gear can't fix that; Act II's
    balance work must.
  - The human suggested status points (strength and the like) for gear to raise, if gear couldn't be made to
    matter. It wasn't needed: gear works through the same duel modifiers as talents.
- **A flaky playtest, found and fixed** (the human asked for the cause rather than reruns).
  - Both timeouts on record were at "Continue" after the lore book.
  - The playtest's `waitScene` waited for a scene to be *on the stack*, not on top. The Title stays under the pushed
    Lore book, so the wait returned before Escape had closed the book.
  - When the Enter that followed landed in the same game tick as the Escape, the closing book took it, and Continue
    never happened.
  - Now `waitScene` waits for the top scene. Stack changes apply between ticks, so the next key reaches it.
  - (Earlier the AI had shrugged this off as "flaky; the rerun passed". That cost two more runs.)
- **Another tooling slip:** the AI ran its edit scripts without naming the encoding, so Windows read them as
  cp1252. "Väinölä" in a new player-facing line became "VÃ¤inÃ¶lÃ¤", and only the playtest screenshot showed it. A
  unit test now fails on mojibake in `src/`.
- **Also by the AI:** a playtest failed because the AI edited a source file while it ran (Vite reloaded the page).
  Don't edit during a playtest.

## The village becomes a place (step 3b)
- **The human redirected the design twice in one message thread.**
  - First: the tabs (Väinölä, Hiillos, Gear, workshop) felt busy. Make the village a menu of clickable buildings,
    each holding its own screen.
  - Then, while the AI was working: "almost as if you're visiting the various buildings with your character ... so
    the player can also interact with npcs".
  - The AI chose a middle that serves both: the apprentice walks the village, and a click walks there and goes in.
    Visiting stays one click, and villagers to talk to are just more places.
  - The human didn't choose this; the AI said so, so it can be changed.
- **The tileset question had a better answer than outside packs.** The human chose the pack's own unused pieces.
  - The camp sheet's dark A-frame hut makes a sauna that reads as Finnish (like a kota).
  - Hilja's hut is the pack's thatched house with its middle section cut out.
  - The research agent's "unused" tower and plank hut were in fact already in use; the AI checked before relying on it.
- **Walking needed real pathfinding** (the engine's grid search, on 8-pixel cells), then straightening into runs.
  - A test walks from the way in to every place at three stages of building.
  - It would have caught a door placed inside a ski rack: the old layout had exactly that, harmless while the door
    was only decoration.

## Act II (step 4)
The human: "lets move on to act 2: moons 4-6". Built in one pass, then tuned with the simulator.
- **Each new challenger tests a strong deck in its own way**, rather than just having bigger numbers.
  - The v0.7 lesson was that scaling every challenger can't separate a strong deck from the rest, so each one
    attacks a different strength:
    - Joukahainen answers big verses with an echo of them.
    - Loviatar's fevers clog any deck and burn if hoarded.
    - Kalma's rot punishes healing builds.
    - Iku-Turso's rising attack punishes slow ones.
    - The ferrywoman takes the dearest card.
    - The Swan makes the hand smaller.
  - Löyly and Undertow are the counters. They are built from words the player knows (Water + Fire) or gets from
    Vipunen.
- **Balance, first pass.**
  - Act II's challengers at Act I's sizes were far too easy for an Act II deck: 100% almost everywhere.
  - Hitting 45% harder with 15% less vitality made duels shorter and riskier. Then each challenger was tuned on its own.
  - At moon 6, balanced Act II decks win 55 to 90%, and strong ones 97 to 100%.
  - Moon 4 is still easy for a well-built Hiillos. The build the simulator assumes for moon 4 (five talents, the
    bigger forge) is generous, though.
  - The kantele build loses on time against Kalma and the Fevers (15% and 52% at moon 6). Rot and fevers are the
    counters to a slow healing build, but that may be too strong: left for the v1.0 balance pass.
- **The dark draws back** 3 columns after each win, over the same land, so the map stays familiar. The village stays
  put. The new land is wetter (more bog and lakes), for "Words of the Deep".
- **The AI's drafts for the human to review:**
  - all nine omens and origin trios
  - Vipunen's two pages
  - the Act II ending ("The fire speaks")
  - Hiillos's three Act II verses
  - the swan's art
  - the sprite choices: Joukahainen is the pack's Hunter, the Fevers are Spirit2, Iku-Turso is SquidGreen, Kalma is
    the Skeleton, Tuonen tytti is the Princess, the Pike's Mother is the Fish, the Serpent is Snake4 and the Hounds
    are DogBlack.
- **Process.**
  - The shell ate backslashes in an edit script twice more. The balance tool was rewritten whole with the Write tool
    instead.
  - The wider map (47 columns) changed every seed's terrain, and a warmth test failed because its "first forest tile"
    now stood by a campfire. The test helper now picks tiles away from warmth. That is the right fix: the test was
    relying on luck.
  - The playtest's searches failed on the new map for the same reason: an ember on a forest node, so E gathered
    instead of searching. Also, two story boxes were open at moon 4 and the script closed one.

## Hope skipped, a loss ends the run, and the story told by people (step 5)
- **The human cut a planned feature, and the game is simpler for it.** Hope was the planned lose condition. The human:
  "Hope seems kinda redundant. This is a roguelike game with multiple playthroughs to unlock everything... lost if
  Hiillos loses straight up? That would be simple to follow and understand."
  - The AI had specified Hope and planned it as step 5 without asking whether the game needed a second resource. The
    human questioned it, and that was the better call. Worth recording: the AI kept building what the plan said,
    and the human checked whether the plan still made sense.
  - Now a lost duel ends the campaign ("The fire goes out"), and wounds are gone. The sauna's first level, which used
    to heal wounds, now gives +5 vitality.
  - At the simulated win rates (about 80% a duel), roughly 1 run in 4 reaches the end of Act II. The human accepted
    this for a roguelike. The automated playtest now makes its duels sure wins and tests the fall on its own.
- **The storytelling.** The human chose all four ideas from the research notes.
  - **Villagers.** Three villagers stand in Väinölä: a child, the hunter and the old fisher. Each has news, said once
    and marked with "!", that reacts to the campaign: the first win, Vipunen, the forge, and the challenger at hand.
    Between news they have everyday lines. The child carries the wonder, the hunter the land, and the fisher the old
    songs and the heroes' guilt (hints toward Act II's Sampo reveal).
  - **Challengers.** Each challenger speaks or is described as it comes to the stone, and again when it is beaten or
    wins. Joukahainen bargains with a word, as in the Kalevala.
  - **Finds.** Finds in the land beyond where the dark first stood tell of the way to Tuonela.
  - **Milestones.** These go through the villagers rather than a separate system.
  - All of these texts are the AI's drafts.
- **A sprite clash fixed.** Joukahainen (the pack's Hunter) was also walking around the village as a villager. The
  village hunter is now the pack's Caveman, and the walkers who only stroll are new pack characters.
- **Credits.** The human asked for credits for the art and music. There is now a Credits screen on the title and a
  section in the README. A test fails if a pack in ASSETS.md is missing from the credits. This was a gap: the
  asset-sourcing skill says CC-BY credits go "in the in-game credits", but the game had no credits screen. All our
  assets are CC0 so far, so no license was broken.
- **The README** now has an install guide for people who don't program, ahead of the friends' playtest.
- **Sound research.** A background agent shortlisted audio sources while the story work went on. The human picks
  before anything is downloaded (the asset-sourcing workflow).
