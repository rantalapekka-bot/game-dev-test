# Mechanics (draft v7)

**Status:** draft v7 (2026-12-06): after the fifth playtest, the cold got harsher (campfires to 50, saunas once a day,
bites that last until rest), and all of Act I was built: three moons, Väinämöinen's visit, finds, ember sites with
Hiillos's origin, gear slots and the plans panel (see "v7: all of Act I" under Growth). Draft v6, after the fourth playtest: gathering became scarce (rare resource nodes, a pack of 6),
and the first **village buildings**, **Hiillos's XP, levels and talents**, and a **second moon** were added (see
"v6: the first growth loop" under Growth). Draft v5 came after the second playtest: the journey became **real-time**, with warmth as the
day's limit (see the Journey section). Draft v4 came after the first playtest. The human decided on a **stamina pool** for the day and a
**round-based card duel** for the contest (see the Phase 2b section of PLAN.md). Both are built in the Phase 2b prototype.
v3 added longer, richer days with a bigger map, the old heroes met on the map, and village development.
All numbers are **placeholders** to be tuned in playtests. The values the prototype uses live in
`src/game/systems/journey.ts` (`JOURNEY`, `ACTION_COST`) and `src/game/data/cards.ts`.

## Design rule: body *and* voice
Hiillos's strength has two halves, and the apprentice must feed both each moon:
- **Body**, from **gathering**: materials → gear, food → vitality and breath
- **Voice**, from **exploring**: words → verses, origin fragments → advantages against specific challengers

How the game enforces this:
1. **Both halves become cards in one deck.** Crafted gear blocks and hits reliably; verses and the Song of Origin hit hard
   or change the fight, but a deck of only starting cards plus a verse or two runs out of steam (see the balance table).
2. **Challengers scale.** By moon 3, basic attacks with good gear alone can't win, and a fragile champion dies
   before their verses come up.
3. **Exploring needs supplies.** Wood for camps decides how long the apprentice can stay out without losing stamina
   to cold nights, and the best words and the cairns are far away.
4. **Gathering spots get used up.** Nearby resource tiles run low over the campaign, which pushes you outward.
5. **Three things compete for the same materials:** Hiillos's gear (this moon's contest), the apprentice's tools
   (range and carrying capacity) and **the village's buildings** (long-term income). You're always choosing.
6. **Short-term versus long-term:** a building that produces food passively costs this moon's gear, but it saves
   days of gathering in every moon after, and those days can go into exploring.

## The moon: one turn, about 6 to 10 minutes

### 1. Omen (start of the moon)
- **The challenger is revealed**: its name, portrait, hints about its weaknesses, and how much of its **origin** you already know.
  This gives the moon a goal ("Hiisi's Elk is coming, and its origin lies somewhere in the eastern forest").
- **An omen card** sets a modifier for the moon: a blizzard (movement costs more), a merchant from Saari, a fever in the village…
- **Rumours** give hints of where the old heroes have been seen on the map, if anywhere.

### 2. Journey: the main part of the game
**v5 (2026-12-06): real-time exploring.** The human proposed replacing the turn-based board with real-time exploring after
the second playtest, and made these decisions:
- **cold** limits a day
- **sleeping** ends it
- **collapsing** from cold costs half the pack
- movement by **both** keyboard and mouse
- two kinds of **light threats to avoid**
- village building comes **after** this change
The stamina pool of v4 is gone. All numbers below are first guesses to be tuned from the play logs; the values live in
`src/game/systems/journey.ts` (`JOURNEY`, `DRAIN`, `SPEED`, `ACTION_TIME`) and `src/game/systems/explore.ts` (threats).

The apprentice leaves Väinölä onto the map: a grid of 32×32-pixel cells with fog of war. The camera follows the apprentice.

**Moving.** Walk with **WASD or the arrow keys**, or **click** a spot to walk there along a path. Pressing a key takes over
from a click route. Speed depends on the ground: fastest on snow, fields and the village paths; slower in forest, on hills
and slowest in bogs. Lakes and the Long Night can't be entered. The fog lifts around you as you go.

**Warmth.** Outside the village, **warmth** drains every second. How fast depends on the ground:
- **Forest:** slowest. The trees break the wind.
- **Bogs and hills:** fastest. Wet feet, and the wind.

Warmth is the day's budget, and the day lasts as long as you can stay warm. You get warmer at:
- **Väinölä:** standing in the village, or right at its bonfire, warms you up fast. The fields around it don't (v5.1:
  the bonfire's warmth used to reach them, which made gathering next to home free).
- **Old campfires** on the map: stand next to one to warm up.
- **Saunas** by the lakes: bathe (a short action) for full warmth.
- **Sacred groves:** an offering gives honey and some warmth back, once per grove.

**Actions take time, not stamina.** Stand on a tile and press **E or Space** (or click the button in the side panel). The apprentice
works for a few seconds while warmth keeps draining, and moving cancels the action.

| Action | Time | Effect |
|--------|------|--------|
| **Gather** | 3 s | Take everything the tile holds: forest 3 wood, bog 2 iron, field 2 food. |
| **Fish** | 3 s | Next to a lake: 2 food, once per tile. |
| **Search** | 4 s | At a lore site. **Runestone:** a lost word. **Grove:** honey and warmth. **Cairn:** an origin fragment. |
| **Scout** | 2 s | On a hill: reveal the fog in a wide radius. |
| **Bathe** | 3 s | At a sauna: full warmth. |

**Ending the day: sleep.** Press **R** or use the side panel:
- **Rest at home** in Väinölä. **This is the only way to unload the pack** (v5.1, the human's call after the third playtest).
  Walking through the village no longer stores it. So each trip out costs a day, and camping out is how you stay out
  longer, carrying more at risk.
- **Make camp** anywhere else. It's **free** and **always** warms you through the night.
Either way you wake with full warmth where you slept, and the day count goes up. The moon still has **12 days**.

**Collapse.** If warmth reaches zero, the apprentice collapses and is carried home. You wake in Väinölä the next morning,
and **half the pack is lost** in the snow. It's the same rule as the moon ending away from home, so "one more tree" is a real gamble.

**Threats to avoid** (v5.1: you can drive wolves off, but there's no combat):
- **Wolves** roam the forests. They chase you if you come close, but won't come near fire or the village. A bite costs
  a chunk of warmth and knocks you back, and then the wolf runs off **until morning**. You're faster than a wolf on open
  snow, but not in the forest.
- **Wave your torch (F):** wolves within about 2 tiles flee until morning. It costs a little warmth (4) and has a 3-second
  cooldown. The human chose this after the third playtest, where the same wolf bit three times at one spot.
- **Will-o'-wisps** float over the bogs: glowing lights in the dark. Near one, you feel a pull towards it and the cold bites
  harder. Touching one costs warmth, and the wisp goes out until morning.
- Both reset each morning.

**Story and tutorial texts** (omens, hints, collapse, story beats) appear in a box in the middle of the map. The game
waits until it's clicked away (Enter, E or the button). Routine feedback, such as what you gathered, stays in the log
at the bottom.

**What the screen shows:** a warmth bar in the HUD, which blinks when low; the actions here, with their times; how to end
the day; the pack, home and words; and badges for what can be gathered on nearby tiles. Warmth sources glow in the dark.

**Pack:** up to **6** resources (v6; it was 10), 9 with the sledge.

**Resource nodes (v6):** only about **1 in 3** forest and bog tiles holds anything, **2** each, and **3** of the 8 fields
around the village. About 1 in 3 tiles beside a lake has a fishing hole (2 food). Nodes are marked on every tile you've
seen, so routes are planned around them. They are placed anew each moon. The fourth playtest found gathering everywhere
far too generous (48 wood, 16 food, 17 iron in one moon). **What's in the pack is at risk until you bring it home** (walking into the village stores it).

**Push your luck:** when the moon ends, wherever you are, the apprentice is carried home by the spirits, but
**half the unbanked pack is lost**. Do you head home safely, or risk one more site?

**Map size:** the prototype map is **40×26 cells**, with the open region **26 cells** wide and darkness beyond it.
The full game opens **3 regions** one act at a time (see plot.md).

**Tile types:**
- **Resource:** forest (wood), bog (iron), lake shore (fish), field (food). Later: animal tracks (furs), beehives (honey).
- **Lore:** runestones (words), sacred groves (honey and rest), cairns (origin fragments)
- **People:** huts, hermits, merchants, spirits, with trades, small quests and rumours *(later)*
- **Encounters:** event cards with choices and **dice checks** for a tabletop feel. The apprentice doesn't fight.
  You sneak, bargain, sing (spend a word) or flee. *(later)*
- **Landmarks:** Antero Vipunen's barrow, the river of Tuonela, the copper mountain… *(later)*
- **Darkness:** frozen or dark tiles you can't enter until contests are won

**Wandering heroes.** Väinämöinen, Ilmarinen and Lemminkäinen are **roaming the dark themselves**. Each moon some of them
are somewhere on the map, as a token you can find. Rumours point vaguely towards them. A meeting on the map is
**different from a village visit**. It's usually bigger, and it's tied to where you are:
- **Väinämöinen** guides you: he reveals a hidden lore site, or teaches a word in exchange for a story (an origin fragment you've learned).
- **Ilmarinen** mends or upgrades a tool on the spot, or trades iron for furs.
- **Lemminkäinen** drags you into a short side quest (a chase, a dare or a rescue) with a big reward and some real risk.

**Random each campaign:** the map layout within each region, where lore and resources are placed, the event deck
and where the heroes roam.


### 3. Preparation (back in Väinölä)
- **Bank** the pack.
- **Visitors (random event):** sometimes one of the old heroes is waiting by the hearth. They offer **one** thing
  (wisdom or a boon, sometimes with a catch) and then leave. Story visits are guaranteed (see plot.md).
- **Build and upgrade the village** (see below).
- **The smithy:** materials → Hiillos's gear (weapon, garment, charm) or the apprentice's tools (skis, a sledge, a fur cloak, a lantern).
- **The hearth:** food and honey → Hiillos's cards for healing and breath (in the prototype: Trail Bread and Honey Mead).
- **The singing stone:** compose **verses** from words.
- **Feed the village**, or it loses **hope**.

### 4. Contest: Hiillos's duel
**Decided after the first playtest:** the contest is a **round-based duel played like a card game**. The v1 autobattle
cutscene was built and played; the human found it "absolutely very boring", so it was replaced.
(A rhythm-game contest is parked as a possible later prototype.)

**Building the deck (the workshop, on the last night of the moon).** What the apprentice brought home becomes cards:
- **Hiillos's own moves:** the starting deck, 5× Ember Strike (deal 6) and 4× Guard (block 5).
- **Crafted cards**, one copy per craft: Torch (1 wood: deal 4 fire, free, burns out after one play per duel), Pine Shield (2 wood: block 9),
  Bog-Iron Spear (2 iron: deal 10 iron), Iron Ward (1 iron + 1 wood: block 8 and deal 4), Trail Bread (1 food: heal 5, free),
  Honey Mead (1 honey: +2 breath and draw 1, once per duel).
  *(After the eighth playtest: every element has 3 or more craftable cards, 1-2 to attack with and 1-2 to defend with,
  in a workshop tab of its own. Act III's new elements get the same. The cards and their costs are in `data/cards.ts`
  (AI drafts); `tests/duel.test.ts` checks the rule.)*
- **Verses**, one card each when both words are known: Chain of Embers (Fire+Bind), Frost Spear (Frost+Iron),
  Mending Song (Mend+Water), Stone Skin (Stone+Bind), Wolf's Hush (Wolf+Sleep), Dawn Song (Dawn+Fire).
- **The Song of Origin**, if any fragment was found: deals 9 per fragment, once per duel.

**A round:**
1. Hiillos gets **3 breath** and draws **5 cards**.
2. The challenger's **next move is shown** in advance (attack and how hard, block, a buff, or a wind-up such as
   the elk's Lower Antlers, which is always followed by Wild Charge).
3. The player plays cards, paying breath. Each card resolves at once.
4. The player ends the round: the hand is discarded and the challenger acts. Block lasts until your next round.

The challenger has **weaknesses** (+50% damage from cards with that tag) and **resistances** (-50%). Cards show their
actual numbers against this challenger, as far as its weaknesses are known. *(After the eighth playtest they are revealed
gradually: the first origin fragment tells the first weakness, the second all of them, the third the resistances.
Striking it with a one-element card in the duel shows how it takes that element. A challenger beaten in any run is
known in full, and the lore book keeps what is known.)* If the duel lasts 20 rounds, the night wins.

*Deviation from the decision text in PLAN.md:* the decision said the round "then plays out automatically for a few
seconds". The prototype resolves each card immediately instead (with animation), which is easier to read. To revisit
after the human playtest.

**Results:**
- **Win:** XP, a reward word or item, and **the darkness recedes** (new tiles thaw). *(later)*
- **Lose:** Hiillos is wounded (weaker next moon unless he's healed in the sauna), the darkness spreads,
  **a building is damaged** and the village **loses hope**. *(later)*

**Balance** is checked with `npm run balance`, which plays thousands of duels with a simple auto-player. Current
targets: almost nothing gathered wins rarely (0–20%), a one-sided moon (only gathering or only exploring) wins
around half the time, and a balanced moon wins most of the time.

### 5. Growth
- **Hiillos levels up** from contest XP and gets **skill points** for a talent tree with 3 branches. There's
  **no fixed class**, so the tree has to support really different builds and the hybrids between them:
  - **Voice:** verse power, breath efficiency, extra verse slots. *The singer build.*
  - **Body:** vitality, armour, strength, weapon mastery. *The warrior build.*
  - **Kantele:** buffs, healing, delaying the challenger. *The sustain build.*
  - The build changes what the apprentice should go after (a warrior needs iron, a singer needs words).
- **Starting path:** at the start of each campaign, pick **one of three** paths (one leaning towards each branch). Each gives
  one starting talent and a starting item, and every talent stays open to every path. The names and contents are still to be designed.
- **The apprentice grows through lore rank.** Completed origins raise it, and each rank gives a small perk on the board
  (more warmth, an extra pack slot, better dice).
- **The village grows** through its buildings.

### v6: the first growth loop (built for the fourth playtest)
The human's choices: scarcer materials (a pack of 6 and rare nodes), four buildings, the **feast** (food becomes XP),
and a **3×3 talent tree**. The numbers live in `src/game/data/progress.ts`, and the rules in `src/game/systems/campaign.ts`.
- **At the end of each moon, in the village** (before the workshop): build, feast, and learn talents.
- **XP:** a won duel gives 15, a lost one 6. At the hearth, each food fed to Hiillos gives 1 XP and each honey 3.
  Food fed there can't become Trail Bread, which is the trade-off. Levels come at 10, 25, 45, 70 and 100 XP, with **one talent point per level**.
- **Talents**, three tiers per branch, each needing the one above it:

  | Body | Voice | Kantele |
  |------|-------|---------|
  | Tough Hide: +10 vitality | Deep Breath: +1 breath on round 1 | Soothing Tune: heal 2 each round |
  | Heavy Hands: Ember Strike +1 | Verse Power: verses +50% | Lull: the first attack is halved |
  | Iron Mastery: iron cards +3 | Origin Singer: Song of Origin +3 per fragment | Mending Hands: healing cards +3 |
- **Between moons:** the storehouse (unspent materials), words, buildings and Hiillos's growth carry over. **Crafted cards
  are for one duel only.** Fragments belong to their challenger. The fog, cairns, runestones, groves and nodes are new each moon,
  but the land, campfires and saunas stay.
- **Moon 2** brings another challenger from the Act I pool (the order is drawn per campaign), with **25% more vitality**.
- **A lost duel** gives XP too, but wounds Hiillos (15 less vitality in the next duel) unless the village has a sauna.
  The campaign goes on.
- This build ends after the second duel. The third moon of Act I, hope and villagers come later. *(v7 added the third moon.)*

### v7: all of Act I (built for the fifth playtest)
The human's calls after playing v0.6, and the roadmap's Act I. The numbers live in `JOURNEY` (`systems/journey.ts`),
`THREATS` (`systems/explore.ts`), `GROWTH` (`data/progress.ts`) and `data/story.ts`.
- **The cold:**
  - a campfire warms only up to **50**, and never cools you if you're warmer
  - each sauna warms **once a day**
  - a wolf's bite also lowers **max warmth** by the bite (20) until the next rest, but never below 40, so a fire or sauna
    can't undo it (red stripes on the warmth bar)
  - the torch costs **10** warmth and stops the action under way
- **Moons are 9 days**, and the open land is **29×29** tiles (was 26×26).
- **Scouting** from a hill shows 10 tiles around (was 7), says what it found, and puts an arrow at the edge of the view
  pointing to the nearest unopened cairn, until the day ends.
- **Small finds:** 6 a moon, in the open. Searching one gives a line of the land's story and a little wood, food,
  iron, honey or warmth. *(The texts are the AI's drafts.)*
- **Ember sites: Hiillos's origin.** One a moon glows in the snow. It reveals a verse of Hiillos's own origin with a bonus
  for good, until the act's verses are found. Act I's three verses hint that Hiillos fell as a spark that "the dark that
  took the daylight" let slip, but don't name the sun:
  - verse 1: +5 vitality
  - verse 2: +1 breath in the first round
  - verse 3: +1 damage on every Strike
  - *(The verses are the AI's drafts.)* Cairns stay the challenger's origin. The prologue no longer tells Hiillos's origin.
- **Gear slots:** Hiillos takes at most **8** crafted cards into a duel. Verses and the Song of Origin don't count.
- **The plans panel (P)** shows the next building levels and costs, the hearth's XP, the workshop's recipes, and which
  known words pair into verses. The world waits while it's open. The first verse found opens a box that explains verses.
- **Moon 3** brings the last Act I challenger with **50%** more vitality. After its duel, **Väinämöinen visits** and tells of
  Antero Vipunen (drafted text, varied a little by wins and verses). Act I ends there in this build.
- **Autosave:** the campaign is saved as each moon begins; **Continue** on the title replays that moon from its start.
- **Moved to v0.8:** hope as the lose condition, the darkness receding after a win, and gear for Hiillos.

## The village of Väinölä
A small settlement you build up over the campaign. Every building costs materials, many have 2 or 3 levels, and the
**village scene visibly grows** as you build: lights in windows, smoke from chimneys, people in the yard.
That's a strong visual reward in a game about bringing back the light.

| Building | Effect (example per level) |
|----------|----------------------------|
| **Hearth** (starts built) | Raises the maximum hope and the village's size. It's the heart of the village. |
| **Smithy** (starts at level 1) | Unlocks better gear and tools at each level. |
| **Sauna** | Heals Hiillos's wounds between moons and cures fevers. At higher levels, gives extra breath for the contest. |
| **Aitta (storehouse)** | Keeps more banked goods and protects them from spoiling and raids. |
| **Smokehouse and jetty** | Produces **food** passively every moon. |
| **Woodcutters' hut** | Produces **wood** passively every moon. |
| **Ski-maker** | Makes the apprentice's tools: skis, then a sledge (more pack space), then better skis. |
| **Lookout cairn** | Reveals the fog around the village. At level 2, reveals the challenger's first weakness at the Omen. *(v6 built instead: level 2 marks runestones and groves, because the weaknesses are already shown.)* |
| **Guest hall** | Makes visitors come more often and improves what they offer. |
| **Rune hall** | Lets you compose 3-word verses, and lets you keep more verses. |

- **Villagers:** each production building needs one villager to run it. The village gains a villager at the end of a
  moon when hope is high and food is enough. It loses villagers to fevers and hunger. This keeps the
  economy small but alive. *(This is the first to be cut if it adds too much complexity in playtests.)*
- The number of buildings is kept at about 10, with at most 3 levels each.
- **Built in v6 (the human picked four), two levels each.** Costs are first guesses:
  - **Smithy** (level 1 at the start). Level 2 (4 iron, 3 wood): Forged Axe (3 iron + 1 wood: deal 15 iron) and Iron Shield (2 iron + 1 wood: block 14).
  - **Sauna.** Level 1 (4 wood): heals wounds. Level 2 (5 wood, 2 iron): +1 breath on round 1.
  - **Ski-maker.** Level 1 (3 wood): 30% faster on snow and fields. Level 2 (4 wood, 2 iron): a sledge, +3 pack.
  - **Lookout cairn.** Level 1 (3 wood, 1 iron): see 6 tiles around the village each moon. Level 2 (4 wood, 2 iron): runestones and groves marked.
- *Not built yet:* the village doesn't visibly grow on the map yet, and there are no villagers or hope.

## Resources (at most about 6)
| Resource | Source | Used for |
|----------|--------|----------|
| Wood | forest, woodcutters' hut | warmth, camps, building, smithy |
| Food | lake, field, hunting, smokehouse | Hiillos's vitality and breath, the village, journey rations |
| Iron | bog | gear, tools, building upgrades |
| Furs | animal tracks, trade | warm clothing, trade |
| Honey | beehives (rare) | healing, strong breath recovery |
| Hope | village state | **this is the lose condition.** It drops with lost contests, hunger and damaged buildings. At 0 the hearth goes out. |

## Words, verses and origins
- **Words** are collectible elements: *Fire, Frost, Iron, Water, Wolf, Bear, Bird, Bind, Mend, Rise, Sleep, Storm,
  Stone, Dawn…* (about 20 to 25 in total).
- **Verses** combine 2 words (or 3 with the rune hall). *Fire + Bind* gives "Chain of Embers", which deals burn damage and stuns.
  You find some recipes at lore sites or learn them from Väinämöinen, and the rest you discover by experimenting.
  There are about 20 verses in total.
- **Origins** come in 3 fragments for each challenger, plus special origins (iron, fire, the Long Night, Hiillos).
  They're found by exploring, by trading, by finishing quests and from the wandering heroes.

## Campaign
- **9 moons**, divided into 3 acts (see plot.md). The challengers in each act are drawn in a random order from that act's pool.
- **Length:** at about 6 to 10 minutes a moon, a campaign takes **about 60 to 90 minutes**. The game **autosaves every day**,
  so a campaign can be played across several sittings.
  - **OPEN:** keep 9 moons, or cut to 7 if playtests show the campaign drags? *Recommendation: keep 9 for now and judge in playtests.*
- **Win (v0.9):** after the 9th moon, Ilmarinen's confession, then the Last Night (the village and the workshop, no
  journey), then Louhi at the Sampo shore. Beating her gives the ending of steel. Playing the True Origin in her second
  phase gives the ending of song; it's in the deck only with the whole Origin of the Long Night (the word Deep, the
  confession, the old forge) and all three pieces of the Sampo's lid. See act3.md §5.
- **Lose:** a lost duel ends the campaign (hope was skipped, the human's call while planning v0.8).
- **Between campaigns:** the lore book keeps what was found. **Old Hilja's Tally** (v0.9, design B, with an opt-out in the
  settings) counts everything in it once. At 8, 18, 30, 45 and 65 she remembers one more thing for every new campaign:
  +5 vitality, a starting bundle, a keepsake card, a remembered ember verse, a remembered word (systems/remember.ts).
- **Lands (v0.9):** each act has its own: the forest, Tuonela's black river, the Fells of Pohjola. The dark starts over
  in each, and draws back with the wins in that act. Copper ore (the fifth resource) is found only on the fells; the
  buildings' third levels cost it and open in Act III.
- **Threats (v0.9):** beasts fear fire, spirits want something else. See threats.md.
- **After the Act I playtest of v0.10** (2026-12-07; numbers are AI drafts):
  - **Wounds carry over.** The vitality Hiillos loses in a won duel stays as wounds. Each night after a win heals a
    share by the sauna's level: 70% with no sauna, then 80%, 90% and all at level 3 (the human: the sauna "shouldn't
    fully heal hiillos in between runs, but on lower levels only heal partly"). He never starts a duel below half his
    vitality. Levelling up doesn't heal. `SAUNA_HEAL` and `GROWTH.woundFloor` in data/progress.ts.
  - **A brand from a campfire:** at a campfire on the map, 1 wood and 1 second make the ground's cold 20% weaker for
    the rest of the day, once a day (the human: "Like taking a warming torch with you"). Hits and the torch cost the same.
  - **Camping** is one button (R) that opens a box: sleep here, camp then home, or cancel; or what's missing and the
    way home.
  - **Searched sites leave the map.** Only campfires, saunas and the barrow stay; Ilmarinen's forge and Ukko's stone stay
    until their word is learned.
  - **The wolf element is called Beast.** The word Wolf and the verse Wolf's Hush keep their names.
- **After the Act II playtest of v0.10** (2026-12-07): **moons of Acts II and III have 7 days**, Act I keeps 9 (the
  human's choice; `daysIn` in systems/journey.ts). Moon 6 was done by day 4, with food and iron piling up.
- **After the Act III playtest of v0.10** (2026-12-07; the human: "I reached max level pretty early on? Also maybe add
  4th level of talent trees to make more variance, now I could select basically everything"):
  - **A fourth tier** of talents, one capstone a branch (AI drafts): **Iron Answer** (Body: half of what his block
    stops strikes back), **Singing Down** (Voice: every fourth verse binds the foe, which loses its next move),
    **Weeping Kantele** (Kantele: healing past full vitality becomes block). Each needs the three above it.
  - **9 talent points for 12 talents**, at level 10. `GROWTH.levels` is `[0, 10, 25, 45, 70, 100, 145, 200, 270, 360]`:
    levels 1-6 as before, the top level around the Last Night instead of moon 7.
  - **Iron ore on the fells**, in an eighth of the fell sides that hold no copper. **One eagle** per fells map, drawn
    as a soft shadow seen from below, with chevrons along its coming path.
  - **The words known** show in the village's top bar and the workshop's deck title, with what the word Frost does:
    until it's learned, each frost card costs Hiillos 2 vitality (it was told nowhere).
- **Difficulty after the first full run** (2026-12-07). The human had won all 26 duels: "They should be close fights,
  maybe some even impossible, without the help gained from filling the lore book. As you fill the lore book, things
  should get easier." A lost duel still ends the campaign (their choice).
  - **Harder challengers from moon 1:** every attack ×1.5 (`GROWTH.foeHit`), +10% a moon (`moonHit` was 5%); Louhi
    115 vitality (was 95); the Hiisi elk and the pike-mother trimmed back to fit.
  - **Old Hilja's Tally carries the difficulty**, six steps (AI drafts): 4 the fire remembers (+5 vitality), 12 Hilja's
    bundle (4 wood, 2 food, 2 iron), 24 an old lesson (a tenth talent point), 36 a keepsake and an ember, 50 the old
    words (two), 65 she knows their songs (foes 10% less vitality; Hiillos +10 vitality and +1 breath in round 1). The
    top step needs Act III: Acts I and II alone can't reach 65.
  - Measured with `npm run replay` (the human's own duels, replayed by the auto-player) and `npm run balance`'s lore
    book section (fresh, mid and full books).

## Fun checklist (to check at each playtest)
- [ ] Does every moon have a clear goal and a meaningful risk?
- [ ] Is there a real "one more site?" moment most moons?
- [ ] Does exploring feel rewarding **every day**, with something to find, decide or roll for, and not just walking?
- [ ] Do the 12 days feel generous but not padded? Does the stamina pool make every step a choice without feeling stingy?
- [ ] Does building the village feel worth giving up gear for?
- [ ] Is the duel exciting, and can you *see* in your hand that your preparation made the difference?
- [ ] Do players read the lore because they want to, and not just for the bonuses?
- [ ] After a loss, does the player understand why and want to try again?
