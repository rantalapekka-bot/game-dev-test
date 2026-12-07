# Act III: The Fells of Pohjola, and the finale (draft v1)

**Status:** draft v1 (2026-12-07). This doc builds on the AI's options proposal for Act III, and Pekka's answers to it.
- **DECIDED** marks Pekka's calls. His own words are quoted.
- **AI DRAFT** marks proposals: names, texts and numbers are all first guesses, to be tuned with `npm run balance`.
- **OPEN** marks questions for Pekka.

Runo numbers refer to the Kalevala, so each idea can be checked. Sources for the meta-progression research are in the appendix.

**Docs to update once Pekka agrees** (not done here):
- `plot.md`: the beats of Act III become a pool, Louhi moves to the Sampo shore, and Hiillos is "he".
- `mechanics.md`: frost moves to Act III, and the new card effects.
- `PLAN.md`: the v0.9 items.

---

## 1. Decisions so far (Pekka, 2026-12-07)

| # | Topic | DECIDED |
|---|---|---|
| 1+2 | Setting and Louhi | "Shore where the Sampo was wrecked would be a good place for the final duel with Louhi. But the 3 act bosses should stay separate of that, Fjells of Pohjola seems like a good choice." Act III takes place on **the Fells of Pohjola**, and draws **3 challengers from a pool of 6**, like the other acts. **Louhi's duel is separate**, at the shore where the Sampo was wrecked. |
| 3 | Elements | "I like copper and storm, but also frost could be moved to Act 3 if it isn't a weakness already. It would make sense also thematically, for a being born from warmth and sunlight mastering frost element would be a challenge." Act III gets **copper** and **storm**, and **frost moves** to Act III. No challenger today is weak to frost. |
| 4 | Challengers | "Challengers seem reasonable. With Kullervo his chosen path of evil should be the source of him being an enemy rather than a hero." The six drafted challengers stand. Kullervo is reframed (§4). |
| 5 | Hiillos | Hiillos is **"he"**. His fate is open (§6). |
| 6 | Difficulty | It's fine that most runs end before Louhi. Pekka asked for something that makes later runs stronger, and wants the grinding through deaths to be interesting (§7). |

**Second round of answers (Pekka, 2026-12-07)**, settling section 8:

| # | Topic | DECIDED |
|---|---|---|
| 7 | Frost | "I think that sounds reasonable": frost resistances leave Acts I–II (Pakkanen resists water instead), and frost cards cost Hiillos 2 vitality until the Frost word is known (§3a). |
| 8 | Copper ore | A fifth resource. "If you can think of more ways to use it? Like tier 3 buildings in act 3 maybe?" So copper also pays for **level 3 buildings** in Act III (§3d). |
| 9 | Hiillos's fate | "I like D actually." **D, the Sun Shared**, for **both endings**. Only the text differs: under song the price is agreed; under steel Hiillos chooses to pay it, to end the feud (§6). |
| 10 | Meta-progression | "Sounds good": **Design B, Old Hilja's Tally**, with an opt-out in the settings (§7). |
| 11 | Home on the fells | A **camp on the fells** (a kota with a fire) is home on the map in Act III; the end-of-moon village scene stays Väinölä's (§2). |
| 12 | The finale | **Ilmarinen's confession** closes Act III, then **the Last Night** (village and workshop, no journey), then Louhi's two-phase duel at the shore (§5). |
| 13 | Kullervo | The sister episode is **left out** (§4). |
| 14 | Hiillos | "Hiillos is he." The texts now say he and his. |
| 15 | Travel | **Every act has its own land.** Act II travels too, to a camp by Tuonela's black river (bogs, lakes, mist). Moving between acts is a **short journey story** after the act-end visit; a world map may come later. |

Still AI leans, not asked: where the words come from (§3d table) and cutting storm first if v0.9 runs long.

---

## 2. The Fells of Pohjola (setting and map twist)

**The place.** These are the bare fells (tunturi) on Pohjola's border:
- birch scrub grows only in the valleys
- the heights are white and wind-scoured
- copper ore shows green in the fell sides
- the copper mountain stands on the north horizon, where the sun and moon are locked (runo 47)
- the aurora is overhead (from folk belief, not the Kalevala)

After the forest (Act I) and the bog and river (Act II), Act III is **open and bright, and has almost nothing to burn.**

**AI DRAFT: what changes on the map** (small, and reusing existing code):
- **The tree line.** Wood grows only in the valleys, so camping (1 wood or iron and 1 food or honey) bites harder.
  There are no bogs, so **there is no bog iron**. Copper ore veins take the place of iron nodes (see §3, resources). *(After the human's Act III playtest of v0.10, "Is there no iron available in the act 3 map?": iron ore
  shows in another eighth of the fell sides, never on a copper tile.)*
- **The eagle's shadow** (the act's threat, in place of wolves and wisps). A large shadow sweeps across the open fell
  on a slow, visible path. If it catches the apprentice on open ground, it snatches the top item of the pack (or 20
  warmth if the pack is empty). Scrub and valleys hide you. This foreshadows Louhi's eagle (runo 43), and it uses the
  threat code in `explore.ts`.
- **Story sites:**
  - one site a moon with **a piece of the Sampo's lid** (it reuses the ember-site code, 3 in all). **DECIDED**
    (Pekka, 2026-12-07): the pieces on the fells are of the lid of many colours (*kirjokansi*) that Louhi carried home
    to Pohjola from the sea battle (runo 43). The rest of the mill sank, and Väinämöinen sowed what washed ashore.
    *AI DRAFT:* the lid would not grind without the mill, so Louhi broke it in her grief over the fells, and kept the
    last piece in her own nest. In the game it is "a piece of the Sampo's lid" ("lid piece" where space is short);
    the code still says `shard`.
  - **Ilmarinen's forge** (the Copper quest, §3)
  - **Ukko's offering stone** (the Storm word, §3)
  - the **old forge where the Sampo was made** (runo 10: the third fragment of the Long Night, §5)
- **OPEN:** does the fells camp replace Väinölä as home in Act III, so that you rest and unload there? Or does the
  end-of-moon village scene stay in Väinölä? This overlaps the planned "travel to a new camp each act" item in
  PLAN.md. *AI lean:* the camp is home on the map (a turf hut, kota, with a fire), and the village scene stays
  Väinölä's, so nothing built is lost.

---

## 3. Elements: copper, storm, and frost moved

### 3a. Moving frost to Act III

Frost today:
- the word **Frost** (runestones in any act, and the first unknown word Joukahainen trades)
- the verse **Frost Spear** (Frost + Iron)
- three workshop cards: **Ice Shard**, **Snow Wall** and **Hoarfrost**
- a **resistance** of five challengers
- **no weakness** anywhere (Pekka's condition holds)

**What moves or is gated** (AI DRAFT):

| Content | Today | After the move |
|---|---|---|
| Word **Frost** | In `WORDS`, found at runestones from moon 1. Joukahainen's trade picks the first unknown word, and Frost is third in the list. | Out of `WORDS` for Acts I–II. It becomes an **Act III word** (where it comes from: §3d). Joukahainen's trade skips it. |
| Verse **Frost Spear** | Frost + Iron, deal 13 for 1 breath | Gated by the word, so Act III only. Raised to **deal 16** to match the moon 7–9 power level. |
| Frost workshop tab | Open from moon 1 | **Hidden until moon 7.** The cards are retuned for Act III (table below), and the recipes use copper instead of iron. |
| Frost **resistances** in Acts I–II | Pakkanen (iron, frost), Pike's Mother (water, frost), Joukahainen (frost), Iku-Turso (water, frost), Kalma (frost, iron) | **Removed.** A resistance to an element the player can't have is noise. Worse, the third fragment's reveal would hint that frost is usable in Act I. Pakkanen gains **water** instead ("iron and water only freeze on it"), so he keeps two resistances. Joukahainen is left with none, as are the Wolves, the Elk and the Serpent. |
| Act III | — | 2 challengers are **weak** to frost and 2 **resist** it (§4). Louhi resists it. |

**AI DRAFT: "the frost bites the sun-born".** This is one rule that puts Pekka's "a challenge to master" into the game:
- Frost cards can be crafted from moon 7, but **each one played costs Hiillos 2 vitality** until the **Frost word is
  known**. The card text says so.
- Knowing the word is mastery: the sting ends, and Frost Spear opens.
- Cost to build: one flag in `duel.ts`, and a line of card text.

**Knock-on work for the implementer:**
- `tools/balance.ts` uses `frost-spear` in its Act I and II loadouts.
- `tests/challengers.test.ts` (Joukahainen resisting frost) and the debug deck in `TitleScene.ts` use it too.
- Act I and II balance loses its cheapest verse, so re-run `npm run balance` for moons 1–6.

**Retuned frost cards** (AI DRAFT):

| Card | Cost | Effect | Recipe |
|---|---|---|---|
| Ice Shard | 1 | Deal 9 frost. Draw 1. | 1 copper + 1 food |
| Snow Wall | 1 | Block 13 | 1 wood + 1 food |
| Hoarfrost *(smithy 2)* | 1 | Deal 11 frost. The foe loses 4 of the attack it has gained. | 2 copper + 1 honey |

### 3b. Copper (vaski): "the metal that rings back" (AI DRAFT)

**From the Kalevala:**
- the copper mountain (runo 47)
- the Sampo's lid of many colours (runo 10)
- the copper man who felled the great oak (runo 2)
- Ilmarinen's chain for Louhi (runo 49)

**New effect `thorns N`:** until Hiillos's next round, every hit Hiillos takes deals N back. It is good against foes that hit many times.

| Card | Cost | Effect | Recipe |
|---|---|---|---|
| Copper Hatchet | 1 | Deal 11 copper | 2 copper |
| Copper Bell | 1 | Block 7, thorns 3 | 1 copper + 1 wood |
| Copper Scale Coat *(smithy 2)* | 1 | Block 13, thorns 3 | 2 copper + 1 iron |

Verses with the word **Copper**:
- **Ilmarinen's Chain** (Copper + Bind), cost 2, once per duel: the foe loses its next action, and its next 2 attacks are 30% weaker.
- **Copper Mountain** (Copper + Stone), cost 1: block 16, thorns 3.

### 3c. Storm (Ukko's thunder) (AI DRAFT)

**From the Kalevala and folk belief:**
- Ukko strikes fire with his sword to make a new sun (runo 47).
- Stone axes found in fields were believed to be thunderbolts (ukonvaaja).
- The rowan is sacred to Rauni, Ukko's wife.

**New effect `pierce`:** the damage ignores the foe's block. It counters foes that hide behind block.

| Card | Cost | Effect | Recipe |
|---|---|---|---|
| Thunder-Wedge | 1 | Deal 9 storm, ignores block | 1 copper + 1 wood |
| Ukko's Arrows | 1 | Deal 4 storm, three times | 2 wood + 1 copper |
| Rowan Charm | 1 | Block 8. The foe's next attack is 25% weaker. | 1 wood + 1 honey |

Verses with the word **Storm**:
- **Ukko's Spark** (Storm + Fire), cost 1: deal 12 storm and fire, ignores block.
- **Sea Storm** (Storm + Deep), cost 2: deal 7 storm, three times. It reuses Vipunen's word Deep, which rewards finishing Act II's quest.

### 3d. Resources and where the words come from (AI DRAFT)

**Copper ore** becomes the fifth resource. It is found only on the fells, and it replaces bog iron there. Iron brought
from the storehouse still works. This makes Act III feel new, and it stays under the cap of "about 6" resources.

*Cheaper alternative:* no new resource. Copper recipes would use iron plus honey or wood instead.

Words stay scarce, and each has **one sure source** you can go after:

| Word | Source |
|---|---|
| **Copper** | Ilmarinen's quest. He is at a forge on the fells, making Louhi's chain. Bring him 4 copper ore, and he gives the word. *(This is Act III's Vipunen.)* |
| **Storm** | Ukko's offering stone, a landmark on the map. Offer 1 honey there. |
| **Frost** | Act III's runestones, at the usual low chance. **Also: if Pakkanen's origin is complete in the lore book** (all 3 lines, from any run), the apprentice knows the Frost word as Act III begins. This is how Lemminkäinen tamed the frost in runo 30: by singing its origin. It also ties a meta reward to the lore book (§7). |

**OPEN:** three new elements is a lot to build. If v0.9 runs long, AI lean: cut storm's verses first, then storm. Frost is mostly moved content, not new.

---

## 4. The challenger pool (6), with Kullervo reframed

The six challengers are **DECIDED** ("seem reasonable"). Their weaknesses are **AI DRAFT**, revised so frost has a
role and fire is not the answer again: fire is already a weakness of 8 of the 12 challengers in Acts I and II.

Each challenger in the pool appears twice among the weaknesses and once or twice among the resistances. Vitality is
the base before moon scaling, Act II-sized. It needs retuning for moons 7–9.

| Challenger (runo) | New mechanic | Weak | Resists | Vit |
|---|---|---|---|---|
| **Kullervo** (31–36) | **Wrath:** +2 attack whenever a *crafted* card damages him. Verses don't anger him. His Song of Origin at 3 fragments makes him **lay down his sword** (wrath ends, strength 0). | storm, stone | fire, water | 115 |
| **Otso, the Bear** (46) | **Crushing Paw** breaks all of Hiillos's block, then hits. **Winter Sleep** (block 20, heal 10) is followed by **Waking Wrath** (30). | copper, fire | frost, storm | 120 |
| **Hiisi's Hornet** (9, the Origin of Iron) | **Taint:** its sting poisons 1–2 iron cards in the deck. A tainted card deals half and hurts Hiillos for 3. | frost, copper | iron, stone | 90 |
| **Märkähattu, the Wet-Hat** (14) | **Blind:** his next move is hidden ("?"). | storm, beast | light, water | 105 |
| **The Master of Pohjola** (27) | **Parry:** the first damage card each round deals nothing. | iron, light | copper, frost | 115 |
| **Kivutar of Kipuvuori** (45) | **Pain-stone:** every card after your second each round costs 2 vitality. | frost, water | copper, fire | 100 |

Changes from the options draft:
- The Hornet: copper and **frost** (a summer creature).
- Kivutar: **frost** and water. Her copper cauldron boils pains, and cold stills them.
- Where weaknesses fall: storm 2, copper 2, frost 2, and stone, fire, beast (called wolf before the v0.9 Act I playtest), iron, light and water 1 each.

### Kullervo, reframed (runos 31–36)

**Why the reframe:** in the Kalevala, Kullervo is wronged from the cradle. At every fork, though, he takes the road of
revenge, and the poem is clear that he answers for it. Our Kullervo is an enemy **because of what he chose**, not
because of a curse.

**The source, briefly.** These are the beats the origin lines can draw on:
- **The cradle (runo 31).** Untamo slaughters Kalervo's clan, and Kullervo is born a slave in Untamola. At three moons
  old he kicks his swaddling apart and vows revenge.
- **Untamo's attempts (runo 31).** Untamo tries to be rid of the boy three times:
  - a barrel in the lake: Kullervo is found sitting on the water, fishing
  - a fire: he is found sitting in the ashes, playing with the coals
  - an oak to hang from: he is found carving pictures on its bark
- **The smith's house (runos 32–33).** Kullervo is sold to Ilmarinen. The smith's wife bakes a stone into his bread, and
  his knife breaks on it. The knife was his only keepsake of his father. He sings the cattle into wolves and bears,
  and they kill her.
- **The road to war (runos 34–36).** He wrongs a girl who turns out to be his sister, and she drowns herself (OPEN
  below). He goes to war and wipes out Untamola. He comes home to find his family dead. At the place of his crime he
  asks his sword whether it will drink his blood. It answers that it drank the innocent's, so why not the guilty's.

**AI DRAFT: why he comes to the singing stone.**
- **Nobody sends him.** He killed the smith's wife, who was Louhi's own daughter, so Louhi would not send him. She only
  lets him pass.
- He walks south across the fells because Väinölä is the smith's land, and he chose long ago to answer every wrong with
  a worse one.
- He is not tragic in the duel. He is a man who keeps choosing.
- **The timing.** In the Kalevala, Kullervo dies (runo 36) before the Sampo raid (runos 39–43). The Kullervo cycle is a
  separate song cycle that Lönnrot set into the epic, so the AI suggests ignoring the order, and keeping his death as
  the shadow over his origin.

**Origin lines** (AI DRAFT, for the cairns):
1. "Kullervo was born a slave in Untamo's house. At three moons old he kicked his swaddling apart and chose revenge, and never chose again."
2. "The smith's wife baked a stone into his bread, and his father's knife broke on it. He could have wept. He sang the cattle into wolves."
3. "At every fork he took the road with blood on it. Sing him the forks: the sword is still his to put down."

**Lines when he comes and goes** (AI DRAFT):
- Arriving: *"Nobody sent me. I came."*
- Beaten without the full song: *"Then it ends the way it was always going to."*
- Sung his origin (the sword laid down): *"…It was mine to put down. Nobody ever told me that."*

**OPEN:** should the sister episode (runo 35) be left out of the game, or only hinted at ("the girl in the forest")?
AI lean: leave it out. Its tone is far darker than the rest of the game.

---

## 5. The finale: Louhi at the Sampo shore

**DECIDED:** Louhi's duel is separate from Act III's three, at the shore where the Sampo was wrecked.

**How the shore is reached** (AI DRAFT):
1. Moons 7–9 play like any act: three challengers from the pool of six.
2. **The act-end visit after moon 9 is Ilmarinen's confession.** It is guaranteed, and it is the second fragment of the
   Origin of the Long Night (plot.md). He forged the Sampo (runo 10) and rowed it south (runo 42).
3. **The Last Night.** There is no journey. The village scene (build, feast, talents) and the workshop are open once
   more, using only what is in the storehouse. This gives hoarding a late payoff: you can save materials for the last
   duel.
4. **The shore.** A story box shows the apprentice and Hiillos on the ice, among the wreckage of the bright mill, where
   the sea battle ended (runo 43). Then comes the duel, the 10th.

**Louhi** (AI DRAFT):

| Phase | What happens |
|---|---|
| **1. "She sends them all"** | Her moves are **one signature move from each challenger Hiillos beat this run**. In runos 45–47 Louhi sends the frost, the bear and the plagues. The last duel tests the whole journey, and it reuses existing code. |
| **2. The eagle** (from half vitality) | She becomes the giant eagle of runo 43: +2 attack every round, and a telegraphed **Talons** wind-up. |

- She is weak to copper and light: copper is Ilmarinen's chain, and Hiillos is the sun's ember.
- She resists frost (she is the mistress of the cold, who sent Pakkanen in runo 30) and iron.

**The endings** follow plot.md:
- **Ending of steel:** win the duel. As in runo 49, Ilmarinen's chain frightens Louhi into letting the sun and moon go,
  but Pohjola remembers.
- **Ending of song:** needs the Long Night origin at 3/3 and all 3 pieces of the Sampo's lid (§2). The apprentice lays
  them before Louhi, whose share of the mill they were. The card **The True Origin** can be sung
  once she is the eagle, and it ends the duel. The apprentice sings Väinölä's theft, and the price is agreed, not taken.

**Recommendation for plot.md's OPEN question:** Hiillos's completed origin (9 ember verses) should **not** be required
for the song ending. It should add his final verse and a closing line to whichever ending is reached (§6). Most runs
die before Louhi, and a third gate would make the song ending very rare.

---

## 6. Hiillos's fate (AI DRAFTS for Pekka to choose from)

Four endings follow, each with a sample closing text. They draw on runos 43, 47, 48 and 49:
- Ukko's spark falls from the sky (runo 47).
- A pike swallows the fire, and the Sun-child cuts it free (runo 48).
- Fire is carried to every hearth (runo 48).
- Väinämöinen sows the Sampo's shards and prays for crops, while Louhi threatens to send frost and hide the sun (end of runo 43).

### A. Back to the Sky *(fits the ending of steel)*
The sun comes home, and so does he. This is the bittersweet one: Väinölä loses its stranger.
> When the sun climbs out of the copper mountain, Hiillos walks to the top of the fell and does not stop. He goes up the
> light like a stair, and the apprentice watches until there is nothing to watch. Since then, the first ray of every
> morning touches the singing stone before anything else in Väinölä. Pohjola remembers. So does the sun.

### B. The Hearth That Never Goes Out *(Pekka's "village guardian")*
He stays, and becomes the bonfire of Väinölä. As in runo 48, where the escaped fire is carried home to the hearths,
every house in Kaleva is lit from him.
> Hiillos sits down in the ashes of the bonfire, and nobody sees him rise again. The fire there has not gone out since.
> When a new house is raised anywhere in Kaleva, someone walks to Väinölä with a birch-bark box, and carries home a
> coal of him.

### C. Warmth in the Furrows *(fits the ending of song, and Pekka's harvest idea)*
The agreed price divides the shards: Pohjola keeps the lid, and Väinölä sows the rest, as Väinämöinen does in runo 43.
Hiillos becomes the warmth in the soil. He has mastered frost himself, so he is the one who keeps Louhi's frost off
the fields. This answers the threat at the end of runo 43.
> In spring Väinämöinen sows the shards of the bright mill along the furrows, and Hiillos walks behind him. Where he has
> walked, the night frost does not come, however hard the north wind blows. The rye stands tall in Väinölä, and in
> Pohjola too, for the mill grinds for both now. "Ask the field who keeps it," the old folk say, "and it answers: warm."

### D. The Sun Shared *(the ending of song, told as an origin)*
The agreed price is Hiillos himself. He spends half of each year in the north. This is the origin of the midnight sun
on the fells, and of the kaamos (the polar night), which is all that is left of the Long Night.
> That was the price, and he agreed to it: half the year in Pohjola, where the sun now never sets in summer, and half in
> Väinölä. When the winter dark comes to the north, it is only Hiillos walking home. It is not the Long Night. That one
> was sung to its end.

**AI recommendation:** tie the fate to the ending.
- **The ending of steel → A.** Force brings the sun back, but costs the village its champion.
- **The ending of song → C.** It is Pekka's guardian and harvest idea, it uses the sown shards, and it pays off Hiillos
  mastering frost.
- **Hiillos's complete origin** (9 embers) adds one line to either ending: he remembers his mother, the Sun, and his
  name. **DECIDED** (Pekka, 2026-12-07): the name is **Päivän poika**, the Sun's son (the phrase is in runo 48). He
  tells it to the apprentice once, in that line, and the game says it nowhere else.
- **Act III's ember bonuses** (Pekka, 2026-12-07: new kinds rather than repeats; AI DRAFT numbers, `HeroMods` in
  `duel.ts`): *the mountain*, up to 5 of Hiillos's block lasts into his next round; *the mother*, the first verse he
  sings in each duel costs no breath; *the calling*, once a duel, when he falls to half vitality, he heals 6.
- Keep D as the alternative for song if Pekka prefers a bittersweet tone there too.
- *Variant:* in the song ending, Hiillos asks the apprentice whether to stay (C) or go (A). It costs two buttons, and
  the player's stand-in makes the last choice.

**OPEN:** which fate or fates? Fixed by the ending, or the player's choice?

---

## 7. Meta-progression: getting stronger across runs

**The ask:** "makes you stronger after every run… stats from unlocking the lore… make the death based grinding interesting."

**What carries over today:**
- **The lore book:** origin lines, ember verses, tale chapters and beaten challengers.
- **Knowledge:** a challenger beaten in any run is fully known (all its weaknesses and resistances).

That second point is already the knowledge kind of meta-progression. What's missing is a channel of power and options.

**Lessons from other roguelites** (details and sources in the appendix):
1. **Permanent stat upgrades** (Rogue Legacy, Hades' Mirror, Dead Cells) let everyone progress. The risks are grind,
   trivialising the early acts, and blurring the player's sense of whether they got better.
2. **Unlocks that add variety, not power** (Slay the Spire, Balatro, Monster Train) keep runs tense. They need
   content, and the first runs feel thin.
3. **Story that moves on through death** (Hades, Inscryption) makes a loss feel like progress. It costs writing.
4. **Difficulty tiers after a win** (Ascension, Heat, Boss Cells, Stakes) only reach players who win, and here that is
   about 1 run in 9.
5. **Tie the reward to a goal you were pursuing anyway** (Balatro's discovery count, Dead Cells' blueprints), not to a
   separate currency to farm.

### Three designs (AI DRAFTS, each small)

**Design A: The Relit Fire** (Hades God Mode style, the smallest)
- Each fallen run gives +1 vitality in every later campaign, up to **+10**.
- Old Hilja's fire-goes-out text gains one line per fall ("the fire is relit, and remembers a little more").
- *For:* one number and one line of text, and it guarantees that every run helps.
- *Against:* it rewards losing rather than exploring, it is invisible in play, and it does nothing for variety.

**Design B: Old Hilja's Tally** *(recommended)*
- A count of **lore entries ever found** gives **Remembrances** at milestones. Each is told by Hilja, and each applies
  from the next campaign on.
- An entry is any of these, each counted once ever:
  - an origin line
  - an ember verse
  - a beaten challenger
- Tale chapters don't count, because they come on their own.
- **The total:** 54 entries in Acts I–II (36 lines, 6 embers, 12 beaten), and 82 with Act III (adding 18 lines, 3 embers, 6 beaten, and Louhi).

**Design C: Keepsakes of the Beaten** (variety, almost no power)
- Every challenger beaten in any run leaves a **keepsake**: an existing element card, of an element it is weak to.
  It is "what beat it", which ties the keepsake to the weakness reveal.
- At the start of a campaign, choose one keepsake. It **replaces one Ember Strike** in the starting deck: 6 damage
  becomes about 8–9, or a block card.
- It uses no new cards, only a table. Drafts:
  - Wolves → Wolf-Fang Knife
  - Pakkanen → Beeswax Candle
  - Hiisi's Elk → Sling Stone
  - The Pike's Mother → Fish Spear
  - Syöjätär's Serpent → Hearthstone
  - Hiisi's Hounds → Wolfskin Cloak
  - Joukahainen → Seine Net
  - Loviatar's Fevers → Birch Whisk
  - Iku-Turso → Tar Brand
  - Kalma → Birch-Bark Lantern
  - The Swan of Tuonela → Iron Ward
  - Tuonen tytti → Sauna Smoke
- *For:* variety, and a reason to beat each one. *Against:* little sense of growing stronger.

### Recommendation: B, with C as one of its rungs

B answers Pekka's request directly ("stats from unlocking the lore"). It rewards **exploring**, which is how this game
tells its story, so even a failed run that read three cairns moves forward.

**The rungs:**

| Rung | Entries | Remembrance | Power, compared with |
|---|---|---|---|
| 1 | 8 | **The fire remembers:** +5 vitality | Sauna level 1, or one Act I ember verse. Half of Tough Hide. |
| 2 | 18 | **Hilja's bundle:** each campaign starts with 2 wood, 2 food and 1 iron in the storehouse | About one gathering trip |
| 3 | 30 | **Keepsake** (Design C): one keepsake card replaces an Ember Strike | Roughly +2–3 damage per draw of it |
| 4 | 45 | **Remembered ember:** start the campaign with one ember verse found in an earlier run, and its bonus. Ember sites then give the next unfound verse. | At most +5 vitality, +1 first-round breath or +1 Strike: one Act I verse |
| 5 | 65 | **The old word:** start knowing one Act I word found in an earlier run | Half a verse. Its power depends on finding the partner word. |

- **At the top:** about +10 vitality, a small head start, a better card, and a word. That is about **two talents' worth**,
  like a Hiillos at level 3 (talents give +10 vitality or +1 breath each).
  - Act I's strong decks already win about 100% in the simulator, so Act I gets no easier in any way that matters.
  - Moons 7–9 still scale with `moonScale`, so the late game stays hard.
- **Pace:**
  - A first run that dies at moon 4 finds about 12–15 entries, which reaches rung 1.
  - Rung 3 comes in about the fourth run.
  - Rungs 4–5 need Act II's pool and Act III, so you get there by reaching further, not by farming Act I. Each entry
    counts once, and each act shows only 3 of its 6 challengers, so new runs keep finding new lines.
- **Making death interesting:**
  - Old Hilja already says, as the fire goes out: "It will be lit again, by someone. Remember what you learned out there."
    Each Remembrance is that promise kept: the same ember, relit, remembering more.
  - The fire-goes-out screen shows the tally and the next rung ("3 more to remember").
  - The lore book shows the ladder.
- **An opt-out toggle** in the settings ("Play without remembrances") costs almost nothing, and lets Pekka or a purist
  test the raw balance.
- **Balance tool:** add a "all remembrances" loadout next to the talent builds.

**How it works with the gradual weakness reveal:**
- **It doesn't make knowledge stronger.** Beaten challengers are already fully known. B counts a beaten challenger
  once, as one entry among 82, and doesn't add a separate reward for knowing one.
- **The Song of Origin still counts only this run's cairns.** A line in the book is not a fragment sung, so the
  Song's damage and Kullervo's "lay down the sword" still need exploring each run.
- **Act III stays fresh.** Act III's challengers are rarely beaten, so they mostly stay unknown. The reveal remains a
  discovery where it matters most.
- **Keepsakes reinforce the reveal.** A keepsake is of an element the beaten foe was weak to, so it teaches the
  weakness table without adding any hidden rule.
- **A lore-book link with frost:** a complete Pakkanen origin in the book teaches the Frost word in Act III (§3d). It
  is a lore reward that changes the build, with no numbers involved.

**Left for v1.0:** difficulty tiers after a win ("darker nights", like Ascension). Only winners see them, so they come
after the balance pass.

---

## 8. Questions for Pekka

1. **Frost:** is it all right to remove frost resistances from Acts I–II (Pakkanen gains water instead)? And do you
   want "the frost bites the sun-born" (frost cards cost 2 vitality until the Frost word is known)?
2. **Copper ore** as a fifth resource that replaces bog iron on the fells, or no new resource?
3. **Words:** Copper from Ilmarinen's quest, Storm from Ukko's stone, Frost from Act III runestones or a complete
   Pakkanen origin in the lore book?
4. **Map twist:** the eagle's shadow and the tree line? And is the fells camp home in Act III, or Väinölä?
5. **Kullervo:** nobody sends him and Louhi only lets him pass, ignoring the Kalevala's order. Leave out the sister
   episode?
6. **The finale:** Ilmarinen's confession as the act-end visit, a Last Night without a journey, Louhi's two phases.
   And confirm that Hiillos's own origin is *not* required for the ending of song.
7. **Hiillos's fate:** A, B, C or D? Tied to the ending (AI: steel → A, song → C), or the player's choice?
8. **Meta-progression:** Design B (Old Hilja's Tally) with these rungs, A, C, or a mix? And an opt-out toggle?
9. **Scope:** if v0.9 runs long, cut storm first?

---

## Appendix: meta-progression research (2026-12-07)

| Game | What carries over | Pattern | Noted risks |
|---|---|---|---|
| **Hades** | The Mirror of Night (Darkness buys permanent talents, keys unlock more). The story moves on at each death. God Mode (20% damage resistance, +2% per death, up to 80%). The Pact of Punishment (Heat) after the first escape. | Power, story through death, an assist that scales, difficulty tiers | Mirror power trivialises with time. Heat's Routine Inspection switches Mirror talents off to keep the challenge. |
| **Rogue Legacy 1–2** | Gold upgrades the manor, and heirs inherit it. Heirs have random traits; in RL2 negative traits pay a gold bonus. | Permanent stats, a family as the story frame | The most common complaint is grind: every upgrade raises the price of the others, and players farm easy zones. |
| **Slay the Spire 1–2** | Cards and relics unlock per character. After a win, Ascension (20 levels; 10 in StS 2) stacks harder modifiers. A loss never lowers your Ascension. | Variety without power, and difficulty tiers | Thin first runs. Ascension matters only to winners. |
| **Dead Cells** | Cells (lost at death unless spent between biomes) buy blueprints found in runs (weapons, skills) and a few permanent buffs (potion flasks). Boss Cells: 5 difficulty tiers, each unlocked by beating the last, and the true ending at 5. | Variety bought with a currency, and tiers | "The hunt for cells can feel like a grind." An easier mode was added later. |
| **Inscryption** (Act I) | A death makes a "death card" from your run, which can turn up in later runs. | Death as content | Random whether they appear. Hard to balance. |
| **Monster Train 1–2** | Clans level up (10 levels each) and unlock new cards. Covenant rank (25 levels in MT1, 10 in MT2) is the difficulty ladder. | Variety by use, and tiers | Players ask whether covenant rank gives anything beyond cosmetics. |
| **Darkest Dungeon** | Heirlooms from expeditions upgrade the Hamlet (recruits, gear, stress relief). Framed by the Ancestor's letter. | A town to build, story frame | "You might fail in the moment, but you were always making progress." DD2 rebooted its meta to cut the grind. |
| **Balatro** | Decks unlock at discovery milestones (Blue at 20 found, Yellow at 50, Green at 75, Black at 100). Jokers have their own conditions. 8 Stakes per deck. | Discovery count → unlocks, and tiers | Pick an unlock goal per run. Rewards come from playing, not a separate currency. |
| **Loop Hero** | Resources build the camp (+4% strength and the like). Retreating keeps 60%, death keeps 30%. | A camp to build, a push-your-luck exit | "Doesn't respect my time": steep building costs. |
| **Vampire Survivors** | Gold buys power-ups that can be refunded in full, with prices rising per purchase. | Permanent stats you can undo | Grind for gold. Refunds let players turn off power they don't want. |

**What the sources agree on:**
- **Variety tends to land better than power.** A designer's glossary puts the risk as "too weak and it feels
  meaningless; too strong and it trivialises the run-level challenge".
- **A forum view:** "coming back stronger after every run completely blurs self-evaluation", while "sideways unlocks"
  ease players in.
- **One developer** found permanent stat upgrades "didn't feel fun or useful", and moved to unlocks and toggles.
- **Hades' writer** on giving every run meaning: "we put special focus on the moment of death… knowing it would be
  something players would see frequently". Supergiant's rule was that "every run should count".

**Sources:**
- [Game Developer: How Supergiant weaves narrative rewards into Hades' cycle of death](https://gamedeveloper.com/design/how-supergiant-weaves-narrative-rewards-into-i-hades-i-cycle-of-perpetual-death)
- [Inlander: Greg Kasavin on making deaths drive a feel-good story](https://inlander.com/culture/hades-writer-greg-kasavin-on-how-he-made-video-game-deaths-drive-a-feel-good-story-22725237)
- [Tom's Guide: Supergiant on roguelikes](https://www.tomsguide.com/features/hades-exclusive-interview-supergiant)
- [GDC Podcast ep. 16: roguelikes and narrative design](https://gdconf.com/news/roguelikes-and-narrative-design-hades-creative-director-greg-kasavin-gdc-podcast-ep-16)
- [Hades Wiki: Mirror of Night](https://hades.wiki.fextralife.com/Mirror+of+the+Night)
- [RPG Site: Pact of Punishment and Heat](https://rpgsite.net/feature/10287-hades-pact-of-punishment-heat-modifiers-and-how-to-maximize-your-rewards)
- [Hades Wiki: Heat](https://hades.fandom.com/wiki/Heat)
- [GamesRadar: Hades God Mode explained](https://www.gamesradar.com/hades-god-mode-achievements)
- [Inverse: Hades God Mode interview](https://inverse.com/gaming/hades-god-mode-interview)
- [GameSpot: Rogue Legacy 2 review](https://Gamespot.com/reviews/rogue-legacy-2-review-grand-lineage/1900-6417870/)
- [Steam discussion: Rogue Legacy 2 upgrade costs](https://steamcommunity.com/app/1253920/discussions/0/2987537248800464833)
- [Engadget: Rogue Legacy review](https://www.engadget.com/2014/08/04/rogue-legacy-review-an-addictive-family-business/)
- [PCGamesN: Slay the Spire 2 Ascension levels](https://www.pcgamesn.com/slay-the-spire-2/ascension-levels)
- [Slay the Spire Ascension mechanics](https://saschb2b.github.io/game-mechanics/games/slay-the-spire/ascension)
- [How progression works in Dead Cells](https://scienceinsights.org/how-progression-works-in-dead-cells/)
- [PC Gamer: Dead Cells review](https://pcgamer.com/dead-cells-review)
- [Ludo Guide: Inscryption death cards](https://www.ludo.guide/guide/inscryption/tips-secrets/meta-progression-deathcards)
- [Monster Train 2: covenant levels explained](https://bloxodes.com/articles/monster-train-2-covenant-levels-explained)
- [Monster Train Wiki: Expert Challenges](https://monster-train.fandom.com/wiki/Expert_Challenges?oldid=9905)
- [Darkest Dungeon Wiki](https://darkestdungeon.wiki.gg/wiki/Darkest_Dungeon)
- [Epic Games: Darkest Dungeon 2's metagame reboot](https://store.epicgames.com/news/darkest-dungeon-2s-metagame-reboot-was-expected-and-necessary)
- [Dot Esports: Balatro stakes](https://dotesports.com/indies/news/all-balatro-stakes-in-unlock-order)
- [Casual Game Guides: Balatro unlocks](https://casualgameguides.com/walkthroughs/balatro/unlock-guide-decks-jokers-stakes)
- [Balatro decks and stakes](https://saschb2b.github.io/game-mechanics/games/balatro/decks-and-stakes)
- [TechRadar: Loop Hero doesn't respect my time](https://www.techradar.com/news/i-love-loop-hero-but-it-doesnt-respect-my-time-at-all)
- [Twinfinite: Loop Hero resources](https://twinfinite.net/guides/loop-hero-tips-tricks/3/)
- [Gamer Journalist: Vampire Survivors power-ups](https://gamerjournalist.com/vampire-survivors-powerups/)
- [Game Brief glossary: meta progression](https://www.gamebrief.net/glossary/meta-progression)
- [Sleeper Build devlog: meta upgrades](https://www.patreon.com/SleeperBuildDev/posts/meta-upgrades-116522196)
- [Forum: meta progression starting to feel unrewarding](https://scribe.disroot.org/comment/9255518)
- [Moonlighter 2 progression analysis](https://saschb2b.github.io/game-mechanics/games/moonlighter-2/progression)

**Kalevala check** (Crawford's 1888 translation): in runo 48 the Sun-child cuts open the pike that swallowed the fire.
- [Sacred Texts: Rune 48](https://sacred-texts.com/neu/kveng/kvrune48.htm)
- [Standard Ebooks: Rune 48](https://standardebooks.org/ebooks/elias-lonnrot/the-kalevala/john-martin-crawford/text/chapter-48)
