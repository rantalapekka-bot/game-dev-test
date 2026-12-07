# Project plan (rough)

This plan is a working draft and will change. Each phase ends with a short devlog entry in `docs/devlog/`.

## Goal

Ship a **small, complete, playable 2D game**: *Songs of Origin*, a Kalevala-themed mix of gathering, exploring and autobattling,
with one campaign of about 60 to 90 minutes (9 moons, with autosave) and a random map and events,
built mostly by an AI agent under human creative direction. Along the way, record honest observations
about where the AI is strong, where it struggles and how much human steering it needed.

**Scope guardrails**
- 2D only. A single player. No networking.
- One core mechanic done well beats many done badly.
- It has to run with one command on a normal machine, ideally in a browser.
- Assets are free to use and their licenses are tracked from day one.

---

## Phase 0: Setup ✅ (this commit)
- [x] Repository, README, CLAUDE.md, plan
- [x] Project skills for the AI agent
- [x] Asset tracking file and devlog structure

## Phase 1: Premise (human ⇄ AI)
The AI proposes 3 or 4 short game concepts, each with a genre, a core loop, a one-paragraph hook and a scope estimate.
The human picks one or mixes them, and then we iterate.
- [x] Concept pitches → `docs/design/concepts.md` (the human picked C, "Songs of Origin", with changes)
- [x] Chosen premise, setting and tone → `docs/design/premise.md` (draft v1)
- [x] Rough plot framework, beginning to end → `docs/design/plot.md` (draft v1, the human is reviewing it)
- [x] Art and audio style direction → `docs/design/style.md` (draft v1)
- [x] Core mechanics → `docs/design/mechanics.md` (draft v1)
- [x] First round of OPEN items answered (champion, twist, apprentice, visitors, meta-progression)
- [x] Second round answered: the champion is Hiillos, born of the sun's last ember, and picks a starting path (1 of 3)
- [x] The human reviewed premise, plot and mechanics v2. Changes applied in v3 (heroes on the map, longer days, a village to build, contest v1/v2)
- [ ] Commit and push the design docs

**Exit criteria:** the human signs off on the premise and style, and the scope fits the guardrails.

## Phase 2: Tech stack and engine (AI-led, in parallel with the human's review of the plot)
The AI proposes the stack with its reasoning. The human approves it. Then the AI builds a **minimal custom engine**.
We write our own engine instead of using Godot or Unity because building it is part of the experiment.
Small, focused libraries are fine where it makes sense (for example audio or bundling).

**TypeScript + Vite + Canvas 2D**, with a custom engine. See [TECH.md](TECH.md) (approved 2026-12-06).

- [x] Tech stack signed off
- [x] Project scaffold (Vite, TS strict, Vitest, Playwright, ESLint with an engine→game import ban)
- [x] Game loop (fixed timestep) and scene stack
- [x] Input (mouse-first, plus keyboard shortcuts mapped to actions)
- [x] Asset loader and manifest (fails loudly). *A loading screen waits until we have real assets (Phase 3).*
- [x] Renderer: sprites, animation, tilemap culling, fog of war, camera, integer scaling, stepped light layer
- [x] Bitmap font (our own, with ä and ö) and an immediate-mode UI kit (panels, buttons, bars, tooltips). *Cards come with the event system.*
- [x] Tweens and timelines (used by the contest replay)
- [x] Audio (master, music and SFX buses, unlocked on first input, a placeholder synth)
- [x] Seeded RNG, save/load slot (versioned), debug overlay (F3)
- [x] Battle simulation as a pure, tested function that takes a **loadout**, with a headless balance simulator (`npm run balance`)
- [x] Automated headless playtest with screenshots (`npm run playtest`)

**Exit criteria:** a test scene where a token moves on a fog-of-war board and a placeholder autobattle
replays from a simulated log, using a bitmap font UI and sound. ✅ *Met on 2026-12-06; the human hasn't playtested it yet.*

## Phase 2b: Playtest fixes (from the first human playtest, 2026-12-06)
See `docs/devlog/2026-12-06-first-playtest.md` and `docs/devlog/2026-12-06-phase-2b.md`. All four decisions are made and built; the build waits on a human playtest.

**Graphics**
- [x] Decided 2026-12-06: the base resolution becomes **640×360**. Build a side-by-side mock-up of the two CC0 candidate packs
- [x] Decided 2026-12-06: the human picked **A, Ninja Adventure**, with gaps filled by new art in its style, kept separate from the pack
- [x] Switch the engine to the new resolution and re-lay out the scenes (and a loading scene for the asset manifest)
- [x] Bring in the chosen tileset, character and UI art (with a license check and ASSETS.md entries): `tools/art/import-ninja.py` copies the originals, `tools/art/generate.py` makes the rest
- [x] Make the night a smidge darker (the human's request): blue-tinted overlay at 0.8

**Audio**
- [x] Decided: **both** generated kantele music and sourced tracks. All sourced audio must be **DRM-free and free to use** (verify each license first)
- [x] Real SFX from the CC0 pack (UI, hits, magic, jingles) and two of its music tracks, plus generated kantele music, wind, footsteps and word chimes

**Exploration clarity**
- [x] Decided: the day model is a **stamina pool**. Each day has a pool (for example 6). Walking costs 1 per tile (2 in forest or bog),
      gathering costs 1, searching costs 2, and making camp ends the day.
- [x] Path preview on hover: the route, its stamina cost, and the stamina left on arrival (and a warning if too little is left to act there)
- [x] Always-visible "today" panel: stamina left, what each action costs, and what happens at the end of the day
- [x] Resource and site icons drawn on tiles, with the yield shown, plus landmarks visible through the fog
- [x] Gathering takes a tile's yield in one action, so you never repeat the same tile to make progress
- [x] Goals on the map: the omen marks the three cairns where the challenger's origin lies
- [ ] Searched sites reveal rumour markers (moved to Phase 4 with the event cards)

**Contest interaction**
- [x] Decided: a **round-based song duel**, played like a card game. **The cards come from what the apprentice crafts and gathers on the journey.**
      (A rhythm-game contest is parked as a possible future prototype if the card game doesn't feel right.) The challenger shows its next move in advance, you play 1–2 cards
      (verses and gear) from a hand each round, and the round then plays out automatically for a few seconds.
- [x] Keep the simulation pure (`systems/duel.ts`) so it stays testable, and teach the balance tool a simple card-playing policy
- [x] Replace the autobattle with the duel scene, and the moon-end summary with a workshop where the haul becomes cards
- [x] Human playtest of the Phase 2b build (screenshots in `docs/screenshots/v0.2-phase-2b/`). Feedback in
      [the devlog](devlog/2026-12-06-second-playtest.md).

## Phase 2c: second playtest fixes
- [x] Darker night on the board (overlay 0.8 → 0.92, smaller light pools)
- [x] Quieter ambience (wind 0.35 → 0.12, campfire 0.6 → 0.25)
- [x] Play logs: every `npm run dev` session is written to `playtests/` (gitignored); `npm run playlog` summarises it
- [x] Torch balance: 3 Torches (3 wood) lifted the win rate against the Wolves from 2% to 76%. The human chose "burns out" and asked
      for 6, 5 and 4 damage to be simulated; 4 was the only one where all-in Torches don't beat all-in shields. The balance
      tool now includes all-in loadouts.
- [x] **Real-time exploring outside the village** (the human's proposal). Decided: cold limits the day, sleeping ends it,
      collapsing costs half the pack, WASD and click-to-move, wolves and will-o'-wisps to avoid. Built in Phase 2d.
- [x] Village improvement didn't come up in play. Decided: it comes **after** real-time exploring (Phase 4 as planned).

## Phase 2d: real-time exploring
- [x] Design written into `docs/design/mechanics.md` v5 (journey section)
- [x] Warmth instead of stamina: drain by ground, warm at home, campfires, saunas and groves; collapse loses half the pack
- [x] Pure real-time rules in `systems/explore.ts` (movement with collision, click routes, timed actions, threats), unit tested
- [x] Wolves (chase, bite for warmth, fear fire) and will-o'-wisps (lure, chill, go out on touch)
- [x] Board scene rebuilt for real time: warmth bar, frost when cold, pause menu, glowing warmth sources and wisps
- [x] Play log and `npm run playlog` record tiles walked (keys or click), actions, threats, warm-ups and collapses
- [x] **Prologue** (the human's idea): the night falls for good, and the apprentice gathers 3 wood for the village's
      bonfire. Teaches walking, gathering and the cold before the first moon.
- [x] Human playtest of real-time exploring (8 min 37 s). See [the devlog](devlog/2026-12-06-third-playtest.md).

## Phase 2e: third playtest fixes
- [x] Fix: kantele music played every missed note at once after the tab had been hidden
- [x] Unload the pack only by resting at home (the human's call); the prologue's wood goes straight to the bonfire
- [x] Close the bonfire loophole (its warmth reached the fields around home); 25% more drain; 3 campfires instead of 4
- [x] Wave your torch (F) to drive wolves off until morning; a wolf that bites also leaves for the day
- [x] Story and tutorial texts in click-away boxes that pause the game
- [x] An action ignores movement keys already held when it starts (12 actions were cancelled in the playtest)
- [x] Human playtest of Phase 2e (10 min 31 s). Feedback: gathering still far too easy, a wolf saw them but never bit,
      and the human asked for village development, a skill tree and the second Act I fight. See
      [the devlog](devlog/2026-12-06-fourth-playtest.md).

## Phase 2f: the first growth loop (fourth playtest)
- [x] Fix: chasing wolves follow a path around lakes and firelight (a straight-line chase got stuck behind water)
- [x] Fix: an action is lost if a wisp drags the apprentice off its tile (it used to "finish" on the wrong tile)
- [x] Scarcity (the human's choice): pack 6, resource nodes on about 1 in 3 forest and bog tiles, 3 of the village's 8 fields,
      and fishing holes. All are marked on tiles you've seen, and placed anew each moon.
- [x] Campaign state that lasts between moons: the storehouse, words, buildings, and Hiillos's XP, talents and wounds (`systems/campaign.ts`)
- [x] The village scene at the moon's end: four buildings (smithy, sauna, ski-maker, lookout cairn), the feast, and the talent tree
- [x] XP, levels and a 3×3 talent tree (Body, Voice, Kantele) that changes the duel (`HeroMods` in `systems/duel.ts`)
- [x] Moon 2: the next Act I challenger, 25% stronger; a loss wounds Hiillos unless the sauna heals them; the build ends after duel 2
- [x] Balance tool: a moon 2 table with each talent build
- [x] Human playtest of Phase 2f (19 min 15 s; ratings exploring 2, village 2, duel 3, overall 2). See
      [the devlog](devlog/2026-12-06-fifth-playtest-build.md).

## v0.7: all of Act I (fifth playtest build)
Fixes the human hit in v0.6, the tuning they asked for, and the roadmap's Act I. Decided with the human on 2026-12-06.
- [x] Fixes: the story box sizes to its text; threats wake away from the camp; the workshop's Back keeps crafted cards
- [x] The cold (the human's calls): campfires warm only to 50; each sauna once a day; a bite lowers max warmth until rest;
      the torch costs 10 and stops the action under way
- [x] Gear slots: at most 8 crafted cards per duel
- [x] Scouting shows 10 tiles, says what it found, and points an arrow to the nearest unopened cairn for the day
- [x] A bigger map (29×29 open tiles, was 26×26) and 9-day moons
- [x] Small finds (6 a moon) with a line of story and a little something
- [x] Ember sites: one a moon reveals a verse of **Hiillos's own origin** with a bonus for good (3 drafted verses for Act I);
      the prologue no longer tells the origin
- [x] Teaching: the plans panel (P), a box for the first verse, and resource names (honey was read as "sap")
- [x] Moon 3 (+50% challenger) and Väinämöinen's act-end visit (drafted text)
- [x] Autosave as each moon begins, and Continue on the title
- [x] Väinölä's buildings drawn on the map
- [x] Balance tool: a moon-3 table; the playtest plays through to the visit
- [x] Human playtest of v0.7 (22 min 34 s, all three duels won). The human's first notes: talents should come right after
      the duel, Hiillos shouldn't look like a flame, the difficulty is better, and words and cairns are still unclear. See
      [the devlog](devlog/2026-12-06-sixth-playtest.md).
- [x] Follow-ups: the talent screen right after a duel that gives a level; Hiillos uses the pack's Boy sprite (the human's
      pick); cairns tell a line of the challenger's origin and what the Song of Origin deals; words show as verse pairs
      in the side panel
- [x] Second human playtest of v0.7 (build 100cf1e, 25 min 58 s, all three duels won) and the interview: exploring 3,
      village 2, duel 3, overall 3. v0.7 pushed up to 100cf1e. See [the devlog](devlog/2026-12-06-seventh-playtest.md).
- [x] Act I follow-ups (the human's notes and the interview):
  - **Who tells the story:** Väinämöinen foretells the challengers at the end of the prologue, and Old Hilja (the
    elder, a drafted name) reads each moon's omen in the bonfire and reacts to the last duel. Both have portraits.
  - **Why Hiillos fights:** the cold can't touch the stranger, and they repay the village that took them in.
  - Story boxes set the story itself (speech, origins, verses) apart from the advice, in a gold inset.
  - No more "marked on your map": the cairns' stones show through the dark.
  - The bigger forge (smithy 2) makes fire cards deal 2 more. Dawn Song costs 2 breath (was 3) and deals 18.
  - Runestones hold a new word or an old song (+4 XP for Hiillos), about half and half (the human's call: each campaign
    unlocks different words). The first stone always holds a word.
  - Finds are worth a detour: about two gathers, often of two kinds, and they say what they gave.
  - Wisps: the torch puts them out until morning (the human chose this over slowing them down).
  - Challengers grow a little more each moon (+30% vitality and +5% attack per moon, were +25% and 0).

## v0.8: Act II (sixth playtest build)
Planned with the human on 2026-12-06: **v0.8 is Act II only** (Act III moves to v0.9), built in this order.
1. [x] **Settings** (the human's idea): music and sound volumes and mute, on the title screen and when paused; M mutes
       from any screen. Kept in the browser between sessions.
1b. [x] **A lore book** (the human's idea, pulled forward from the v1.0 codex): the origin verses of every challenger
       seen, and Hiillos's ember verses, gathered across campaigns and kept between them. Something to collect over
       runs.
2. [x] **A drawn village screen** (the human's pick): Väinölä seen from above, built from the pack's house tiles. Each
       building appears and grows, with smoke, villagers and the bonfire (the v0.7 village rating was 2: "not very
       apparent how the village gets built up"). Done: the village screen has two tabs, Väinölä (the picture beside
       the build list, where hovering a building lights its row) and Hiillos (the talents). Empty plots are staked
       out, a new building rises from the ground, and more villagers come out as the village grows.
3. [x] **Gear for Hiillos** (the human's pick: kept items, upgraded): a weapon, a garment and a charm, kept across
       moons and upgraded with resources. Passive bonuses, separate from the 8 card slots. A use for spare resources
       (Act I ended with 15 wood and 14 iron unused). Done, as the human refined it: **found at random in the finds**
       on the map (the campaign's first find always holds one, then about one in three, at most one a moon), **three
       of each kind, one per talent branch** (9 pieces in `data/gear.ts`), each with 3 levels, upgraded on a new Gear
       tab in the village. The top level needs the bigger forge. Also: the Hiillos tab now shows **the verses of
       Hiillos's origin** found (and, faintly, those remembered from the lore book).
3b. [x] **Väinölä as a place to visit** (the human, after steps 2 and 3: the tabbed village "looks very busy"; "almost
       as if you're visiting the various buildings with your character"). The village fills the screen, and the
       apprentice walks it (WASD, or click a place to walk there; E or Space goes in). Each place opens what belongs
       there: the longhouse raises buildings, the smithy holds the gear, Hiillos at the fire has the talents and the
       hearth, Old Hilja and her new hut open the lore book, and the sauna, ski-maker and lookout are built or raised
       where they stand. A mark shows where there is something to do. The lore book gains **the tale so far** (the Long
       Night, Väinämöinen's word of Vipunen; Act II adds more). The sauna is now the pack's camp hut, and Hilja's hut is
       derived from its thatched house. Villagers to talk to can be added later as more places.
4. [x] **Act II** (moons 4 to 6): the darkness recedes after each win, opening new land; Antero Vipunen; new words and
       verses. **Bigger challenger pools** (the human's idea): each act draws 3 challengers from 6, so campaigns differ.
       Each new challenger is built to test strong decks (Act I's strong decks win 100% in the simulator).
       Done:
       - The campaign runs 6 moons. Väinämöinen's visit after moon 3 leads on to moon 4 ("Act II: Words of the Deep").
         After moon 6 the bonfire shows Old Hilja the Sampo breaking, with Väinämöinen at the oar. The campaign then
         ends for this build.
       - Nine new challengers, each with its own mechanic, omen, three origin lines and pack art. The Swan is our own
         art. The challengers and their mechanics are:
         - Joukahainen echoes your last verse and mocks (verses cost +1).
         - Loviatar's Fevers put Fever cards in the deck, which burn if kept in hand.
         - Iku-Turso gains attack every round.
         - Kalma rots max vitality.
         - The Swan's song makes you draw fewer cards.
         - Tuonen tytti takes your dearest card as toll.
         - The Pike's Mother dives, then bites.
         - Syöjätär's Serpent's venom bites every round.
         - Hiisi's Hounds bite many times and hamstring.
       - The dark draws back 3 columns after each win (the map is now 47 wide). The new land in the east is boggier.
       - Antero Vipunen's barrow lies far out in Act II. Inside it he gives the oldest words, Deep and Bear, and the
         first fragment of the Origin of the Long Night.
       - Three new verses: Löyly cleanses fevers and venom, Undertow takes back gained attack, and Bear's Wrath hits
         twice.
       - Three more of Hiillos's origin verses (Act II's embers).
       - The tale has two new chapters: Vipunen's Belly and The Bright Mill.
       - Levels go up to 9.
       - Balanced Act II decks win about 55 to 90% at moon 6.
   - Act II: **Joukahainen** (answers your verses: copies or blunts the last one sung), **Loviatar's Fevers** (slip
     fever cards into your deck: big decks suffer), **Iku-Turso** (grows stronger every round), **Kalma** (the stench
     of the grave), **the Swan of Tuonela** (our own art, derived like the elk) and **Tuonen tytti** (the ferrywoman).
   - Act I gains three: **the Pike's Mother** (risen to avenge the great pike, see plot.md), **Syöjätär's Serpent**
     and **Hiisi's Hounds**.
5. [x] ~~**Hope**, the lose condition~~ **Skipped** (the human, 2026-12-06: "Hope seems kinda redundant. This is a
   roguelike game with multiple playthroughs"). Instead, **a lost duel ends the run**, and the run is won when every
   act is done. A loss shows "The fire goes out" and returns to the title; the lore book keeps what was found. Wounds
   are gone, and the sauna's first level now gives +5 vitality. Hope may come back with Act III if it is needed.
6. [ ] More sound effects, and more variety in the music (the human's idea), added along the way. A background agent
   shortlisted sources (the unused Ninja Adventure audio first, then Kenney's CC0 packs and a few CC-BY music packs),
   waiting for the human's choice.
- [x] Storytelling throughout (the human chose all four of the research notes' ideas,
      [devlog](devlog/2026-12-06-seventh-playtest.md)):
   - **Villagers to talk to:** a child by the fire, the hunter by the way out and the old fisher at the pond. Each
     has news to tell once (a milestone, marked with "!") and everyday lines in turn ([data/talk.ts](../src/game/data/talk.ts)).
   - **Milestone lines** through the villagers: the first win, three wins, the first verse, the first ember, Act II,
     Vipunen's barrow found and woken, the bigger forge, gear, the sauna, and the Pike's Mother and Iku-Turso.
   - **Challengers speak:** a line as each comes to the stone, and another when beaten or victorious. Beaten
     Joukahainen trades a word to be let go.
   - **Story in the land:** finds in the land east of where the dark stood at first tell of the way to Tuonela
     (a grave boat, stepping stones, a karsikko pine, a mourners' fire, the swan's feather, the river under the ice).
- [x] A credits screen on the title (and in the README), tested against ASSETS.md
- [x] An install guide for new players in the README

### After the eighth playtest (2026-12-06, the human's decisions)
- [x] Small fixes: E talks from beside a villager, back to the stone from the workshop, click outside closes a
      building's card, no torch with the last warmth, the lore book marks what's new and tells how beaten challengers
      went, the bonfire warms all of Väinölä's ground, texts (no act numbers, Tytti names Väinämöinen, the sun and moon
      were taken)
- [x] **Camping costs:** 1 wood or iron AND 1 food or honey. Paid, you choose: sleep where you are, or be back in
      Väinölä at once (pack unloaded). Unpaid: walk home, or the cold takes you.
- [x] **Runestones mostly hold old songs (XP)**, words less often, so a run doesn't find every word: "If player finds
      more words, they'll likely get more of the powerful spells and if they find more experience they'll get higher
      level."
- [x] **Vipunen's quest:** his barrow is found on Act II's first map, he can't be woken by hand; the smithy makes an
      iron staff (resources), and there are 2 maps left to bring it to him ("Maps being random doesn't matter, it's
      mythical").
- [x] **Travel to a new camp each act** (the human: "Lets do travel to a new camp to begin with, but I wouldn't close
      out a world map either"): different lands per act, with their own threats, so the maps stop repeating. In v0.9.
- [x] The Pike's Mother needs art that looks like a pike (drawn in tools/art/generate.py, an AI draft).
- [x] Workshop cards for every element, three or more each, with tabs (a1a58a0).
- [x] Finish the audio: streamed music, all the new sounds (f63f123).

## v0.9: Act III and the finale (the full-run playtest build)
Designed in docs/design/act3.md from the human's answers (2026-12-07); the threats in docs/design/threats.md. Built by
the lead with four agents (lands and threats, duel content, art, texts), each owning its files.
- [x] Lands: the forest (Act I), Tuonela's black river (Act II), the Fells of Pohjola (Act III), with travel tales between
- [x] Frost moved to Act III (frost cards bite Hiillos until the word Frost is known); copper ore, the fifth resource
- [x] Act III's six challengers, each with its own rule; Louhi's two-phase duel (she sends the beaten, then the eagle)
- [x] Act III's sites: Ilmarinen's forge (Copper), Ukko's stone (Storm), three pieces of the Sampo's lid, the old forge
- [x] Legendary words at rare rock carvings, each upgrading one verse, kept in the lore book
- [x] Tier 3 buildings (copper); Act III music; eight new challenger sprites and Ilmarinen's face
- [x] The finale: Ilmarinen's confession, the Last Night (village and workshop, no journey), the shore, Louhi, the
      endings of steel and of song (Hiillos's fate D, the Sun Shared)
- [x] Old Hilja's Tally: what the lore book holds makes new campaigns a little stronger (with an opt-out)
- [x] The lore book in tabs; the plans panel in tabs (it overflowed in v0.8)
- [ ] Threats with their own counters: wisps lost by standing still, Offer (Q), the näkki, the bear
- [ ] The human's full-run playtest

## v0.10: the apprentice's combat (built before the full-run playtest, the human's call)
Designed in docs/design/combat.md from a brief look at classic top-down action games (the human: "Do a brief analysis
run on how to implement the combat in something like classic zelda and secret of mana type games").
- [x] The axe with a swing gauge, the shield (blocks what flies, parries lunges), the torch and Offer kept
- [x] Foes with tells and their own stakes: wolves, wisps, the para (thief), the näkki, bone archers, the eagle (gear to
      its eyrie), the bear, Pohjola's sorcerer (binds a word)
- [x] Hiillos's name, Päivän poika, in the endings; the Sampo pieces are pieces of its lid; fell finds; new Act III
      ember bonuses (a kept block, a free verse, a heal at half vitality)
- [x] Fell skis: the ski-maker's copper level halves the fell sides' extra cold
- [x] The human's Act I playtest of v0.10 (2026-12-07): "I like the combat approach. It's simple enough." Fixed after it:
      Hilja's forest a real walk from the village; searched sites leave the map; one camp button with a box; the shield
      seen facing north; work sounds per action; no resources on sauna tiles; talking to villagers where they stand; the
      wolf element is now **Beast**; wounds carry over between moons and the sauna heals a share by level; a **brand**
      from a campfire (1 wood: 20% less cold for the day)
- [x] The human's Act II playtest (2026-12-07): moons of Acts II and III have **7 days** (Act I keeps 9), the human's
      choice after moon 6 was done by day 4; the workshop's long card texts no longer overlap
- [x] The human's Act III playtest and the ending of song (2026-12-07): a fourth talent tier and 9 points for 12
      talents; one eagle, drawn as a shadow; iron ore on the fells; the words known shown in the village; the deck
      list and the ending's pages fit
- [ ] The human's full-run playtest

## Roadmap to v0.9 (decided 2026-12-06)
**Goal (the human's):** v0.9 is a **full playable session with most of the core features**. Every build adds new
features, not only fixes. Decided: build **act by act**, and a campaign is **9 moons of 9 days** (about 7 minutes a moon,
about an hour in total; it was 12 days). Wait for each playtest's feedback before building the next version.
- **v0.6** (built, Phase 2f): scarce nodes, the village (4 buildings, the feast, talents), moon 2.
- **v0.7, all of Act I** (built): moon 3 and Väinämöinen's act-end visit; autosave between moons and Continue on the
  title; buildings drawn on the map; 9-day moons. Added after the v0.6 playtest: the cold tuning, gear slots, finds,
  ember sites with Hiillos's origin, scouting that points, a bigger map and the plans panel. **Moved to v0.8** (the
  human's call): hope as the lose condition, the darkness receding, and gear for Hiillos.
- **v0.8, Act II** (re-scoped with the human on 2026-12-06; it was Acts II and III): see the v0.8 section above.
- **v0.9, Act III and the ending:** Act III's challengers (a pool of 6), Louhi, and the endings of steel and song (the
  Origin of the Long Night and the pieces of the Sampo's lid).
- **v1.0:** a codex and a balance pass over all 9 moons (moved from v0.9).

## Phase 3: Assets
- [ ] Choose the asset sources that match the style guide (see the `asset-sourcing` skill)
- [ ] Verify every license and record each asset in `ASSETS.md`
- [ ] Settle on one coherent look: avoid mixing packs with clashing styles or resolutions
- [ ] Fill the gaps (placeholder art, generated SFX) and track them too

## Phase 4: Vertical slice
- [ ] One complete level with the core mechanic, art, sound and a win/lose condition
- [ ] Title screen → level → end screen
- [ ] Human playtest, with feedback logged in the devlog

## Phase 5: Content and polish
- [ ] The remaining levels and story beats from `plot.md`
- [ ] Juice: screen shake, particles and transitions
- [ ] Settings (volume, controls) and save progress
- [ ] Bug bash and a performance check
- [ ] Build and deploy (for example GitHub Pages)

## Phase 6: Retrospective
- [ ] `docs/RETROSPECTIVE.md` covering what the AI did well and badly, how many human interventions it needed and what we'd do differently

---

## Open questions
- Genre and premise (Phase 1)
- Browser or desktop target (leaning towards browser)
- Pixel art versus vector or hand-drawn style (this affects asset availability a lot)
- Whether to allow AI-generated art or audio for gaps, or only human-made free assets
