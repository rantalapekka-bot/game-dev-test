# Mechanics (draft v3)

**Status:** draft v3 (2026-12-06), updated with the human's review: longer and richer days with a bigger map,
the old heroes also met on the map, village development, and the contest staged as v1 (no input) followed by v2 (a card-like loadout).
All numbers are **placeholders** to be tuned in playtests.

## Design rule: body *and* voice
Hiillos's strength has two halves, and the apprentice must feed both each moon:
- **Body**, from **gathering**: materials → gear, food → vitality and breath
- **Voice**, from **exploring**: words → verses, origin fragments → advantages against specific challengers

How the game enforces this:
1. **Verses cost breath, and breath comes from food.** A champion with many verses but nothing to eat can't sing them.
2. **Challengers scale.** By moon 3, basic attacks with good gear alone can't win, and a fragile champion dies
   before their verses come up.
3. **Exploring needs supplies.** Warmth (wood, furs) and food limit how far from the hearth the apprentice can go,
   and the best words are far away.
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
The apprentice leaves Väinölä onto a **board map**: a square grid of 16×16 tiles with fog of war and a camera you can pan.

**Days.** A moon has **20 days**. Each day has two parts:
- **Move:** up to **2 tiles** on foot, or **3 tiles on skis** across open snow. Forest and bog tiles cost 2 movement.
  You may also stay where you are.
- **Act:** **one action** on the tile where you stop:

| Action | Effect |
|--------|--------|
| **Gather** | Take resources from a resource tile. The amount depends on the tile and your tools, and the tile slowly runs out. |
| **Search / Listen** | At a lore site, look for **words** and **origin fragments**. Some searches need a dice check. |
| **Interact** | Talk, trade, take a quest or resolve an encounter card. This is also how you meet a wandering hero. |
| **Make camp** | Burn wood to restore warmth and recover a little. Camps you build stay on the map as warm waypoints. |
| **Scout** | From a hill or lookout tile, reveal the fog in a wide radius. |

Free actions (no action cost): eat, check the pack, drop items, read the codex.

**Warmth** drops every day you spend away from a fire. At 0 you get frostbite, which costs movement and items.
Camps, saunas and friendly huts restore warmth.

**Pack:** you can only carry a limited number of items (more with a sledge). **What's in the pack is at risk until you bring it home.**

**Push your luck:** when the moon ends, wherever you are, the apprentice is carried home by the spirits, but
**unbanked loot is partly lost**. Do you head home safely, or risk one more site?

**Map size:** about **48×32 tiles** in total, in **3 regions** that open one act at a time (see plot.md).
Act I's region alone is about **24×16 tiles**, so one moon isn't enough to see all of it.

**Tile types:**
- **Resource:** forest (wood), bog (iron), lake (fish), field (barley), animal tracks (furs), beehive (honey)
- **Lore:** rune stones, sacred groves, burial mounds and the like, where you find words and origin fragments
- **People:** huts, hermits, merchants, spirits, with trades, small quests and rumours
- **Encounters:** event cards with choices and **dice checks** for a tabletop feel. The apprentice doesn't fight.
  You sneak, bargain, sing (spend a word) or flee.
- **Landmarks:** Antero Vipunen's barrow, the river of Tuonela, the copper mountain…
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
- **The hearth:** food and honey → Hiillos's **vitality** (HP) and **breath** (resource for verses) for the coming contest.
- **The singing stone:** compose **verses** from words.
- **Feed the village**, or it loses **hope**.

### 4. Contest: Hiillos's fight
Played on a side-view stage, about 30 to 60 seconds, with buttons to speed it up (×2, ×4) and to skip.
The **battle simulation** is the same in both versions. Only the way the **loadout** gets chosen differs.

**v1, built first: a pure autobattle cutscene.** There's no player input at all. Hiillos takes everything the apprentice
prepared, and a simple rule-based picker chooses the gear and orders the verses. Hiillos attacks automatically and
**sings verses in order** whenever there's enough breath. Each verse has a cooldown.

**v2, to try after v1 has been played: the song hand.** It plays like a simple card game.
The gear and verses the apprentice brought home become **cards**. Before the contest, the player picks which ones
Hiillos takes (a limited number of slots) and **puts them in order**. Then the fight plays out on its own.
A possible extension is to split the contest into 3 rounds, with one card played or swapped between rounds.
*We decide after playtesting whether v2 replaces v1, or whether one of the starting paths unlocks it.*

**In both versions:**
- The challenger follows its own pattern and has **weaknesses** that matching verses or gear can exploit.
- **Origin known:** each fragment you've learned weakens the challenger. A **complete origin** gives a special
  **binding verse**. For some challengers (Kullervo, Joukahainen) it gives a peaceful way to win.
- **Win:** XP, a reward word or item, and **the darkness recedes** (new tiles thaw).
- **Lose:** Hiillos is wounded (weaker next moon unless they're healed in the sauna), the darkness spreads,
  **a building is damaged** and the village **loses hope**.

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
| **Lookout cairn** | Reveals the fog around the village. At level 2, reveals the challenger's first weakness at the Omen. |
| **Guest hall** | Makes visitors come more often and improves what they offer. |
| **Rune hall** | Lets you compose 3-word verses, and lets you keep more verses. |

- **Villagers:** each production building needs one villager to run it. The village gains a villager at the end of a
  moon when hope is high and food is enough. It loses villagers to fevers and hunger. This keeps the
  economy small but alive. *(This is the first to be cut if it adds too much complexity in playtests.)*
- The number of buildings is kept at about 10, with at most 3 levels each.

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
- **Win:** win the 9th contest, which unlocks the ending of steel or the ending of song.
- **Lose:** hope reaches 0.
- **Between campaigns, only lore carries over.** Origins and lore you've learned stay in a **codex** as text you can read.
  There are no mechanical bonuses, at least for now.

## Fun checklist (to check at each playtest)
- [ ] Does every moon have a clear goal and a meaningful risk?
- [ ] Is there a real "one more site?" moment most moons?
- [ ] Does exploring feel rewarding **every day**, with something to find, decide or roll for, and not just walking?
- [ ] Do the 20 days feel generous but not padded?
- [ ] Does building the village feel worth giving up gear for?
- [ ] Is the contest exciting to watch, so you can *see* that your preparation made the difference?
- [ ] Do players read the lore because they want to, and not just for the bonuses?
- [ ] After a loss, does the player understand why and want to try again?
