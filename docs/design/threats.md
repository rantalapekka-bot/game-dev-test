# Threats with their own counterplay: a proposal (AI DRAFT, for Pekka)

> **Decided by the human, 2026-12-07:** stand still to lose a wisp; Offer on the Q key; iron sinks the näkki; the bear is Act III's second threat. Aarnivalkea, the wolf pack, dusk and the mist wait until later.

**Status:** AI draft, 2026-12-07. Nothing here is decided. Every name, text and number is a first guess.
**The problem, in Pekka's words:** "in Act 1 wolves and wisps both use the F key to just swing your torch and the
enemy is handled. The threats should have more varied responses and strategies to counter."

**Heads-up: this reverses a past decision.** In the v0.7 playtest you chose the torch as the wisp's counter, over
slower wisps (`explore.ts` line 47, devlog `2026-12-06-seventh-playtest.md`). The problem then was "wisps can't
really be dodged". This proposal keeps that fixed, because the new counter (stand still) is always available, but it
takes the torch away from wisps. Please confirm that's OK.

---

## 1. How it works today (from the code)

- `explore.ts` `THREATS`: 3 wolves (spawn on forest tiles) and 3 wisps (spawn on bog tiles), at least 5 tiles from the village.
- **Wolf:** roams near home. It chases within 4 tiles if you're seen, pathing around lakes and firelight. A bite
  costs 20 warmth and 20 max warmth, knocks you back, and the wolf leaves until morning. It won't come within 2.2 tiles of
  fire or the village.
- **Wisp:** drifts in loops over its bog. Within 3 tiles it approaches at 0.7 t/s and pulls you towards it at 0.45 t/s,
  with +3/s chill. A touch costs 15, and then it's out until morning.
- **`waveTorch` (F):** costs 10 warmth, with a 3 s cooldown, a 2.2-tile reach, and it cancels your action. It scares
  wolves **and** puts wisps out. So F is the answer to everything. That is the problem.
- **Verbs we have:** move (keys or click), act (E: gather, fish, search, scout, bathe, which are all timed and
  **standing still**), torch (F), sleep or camp (R). Sites are fire, sauna, grove, runestone, cairn, find, ember and
  barrow. The pack holds wood, food, iron, honey and copper.
- **There is no time of day.** The day lasts as long as your warmth does. So "time of day" can't be a counter
  without new systems. I left it out, and it's an open question below.
- `mapgen.ts` already has `Land = 'forest' | 'river' | 'fells'` and `landOf(moon)` (from the other agent's work).

## 2. What the research says (short)

| Source | What it teaches us |
|---|---|
| **Don't Starve** | Each mob has its *own* answer. Hounds come in waves you prepare for (armour, traps, a fire at night), and **meat on the ground distracts them**. Charlie (the dark) is answered only by light. A Tallbird is answered by baiting its attack, then striking. Hounds give up and go home if they can't catch you. |
| **The Long Dark** | Wolves: running on open ground fails, but **breaking line of sight** works. Fire placed **between you and the wolf** works. Flares and torches help only *for a while*. **Brandishing a weapon near a fire makes a stalking wolf flee**, but away from fire it makes the wolf charge. Losing the struggle leaves you with **items dropped nearby**. |
| **Darkwood** | Light **attracts** enemies, so hiding means staying dark. A light set up somewhere else is a decoy. The same tool (light) helps against one danger and hurts against another. |
| **Pikmin** | A sleeping Bulborb can be **snuck up on**. Day and night change behaviour (in Pikmin 4 the night Bulborbs never sleep). A threat's **state is visible** (asleep or awake), and that is the telegraph. |
| **Into the Breach** | **Telegraph the attack before it lands**, so every hit feels like your own fault. The answer is to *move off the marked tiles*. |
| **Slay the Spire** | The map shows the risks (elites, "?") ahead of time, so **routing** is the counterplay. Risk is optional and pays. |
| **Frostpunk** | The cold is a field with zones. Exposed, high ground is colder. Heat *zones* are what you plan around. |

**Folklore** (sources at the end; reliability noted):
- **Virvatuli** (will-o'-the-wisp) lights the bogs and leads walkers astray. **Aarnivalkea** (treasure fire) burns
  where treasure lies buried. In Finland the light was said to lead you to treasure.
- **The bear** was sacred. Its real name wasn't spoken. It was **mesikämmen** ("honey-paw"), **otso** and **kontio**,
  and it was greeted and feasted with respect (peijaiset).
- **Hiisi** meant a sacred grove first, a forbidding place of raw nature, and only later a goblin.
- **Näkki** lurks in lakes, under bridges and at shores, and drowns the careless. The confirmed Finnish protection is a
  spoken charm ("näkki to land, me into the water") with a stone thrown from the water. **Steel against the water
  spirit** is a Swedish custom ("Näck, näck, nålatjuv"). In Finnish belief iron has its own power (*raudan väki*), but I
  couldn't confirm a Finnish iron-against-näkki custom. So the iron offering below is a *game* choice with a
  Scandinavian root, which is worth a note.
- **Tuonela's river:** in runo 14–15, Lemminkäinen is killed at the black river. His mother rakes him out and heals him
  with **honey** that a bee fetches. In runo 16, Tuoni's son stretches **iron nets** across the river. I found no mist
  in the sources, so the mist is our own image.
- "Wolves fear fire" is common lore, but my searches didn't turn up a Finnish source for it.

## 3. The design: one rule and one new verb

**The rule players learn: _beasts fear fire; spirits each want something else._**
- **Beasts** (wolf, bear) are driven off by the torch (F).
- **Spirits** (wisp, näkki, the mist, Louhi's eagle) ignore the torch. Each has its own answer: stand still, step back,
  give something, get above it, or hide.

Waving the torch at a spirit costs the warmth and does nothing. The first time, a hint teaches the rule. This rule is
the thing "more interesting to learn": a new threat's first question becomes *beast or spirit?*

**The one new verb: Offer (Q).** "Leave a gift for whatever is near." It gives the nearest threat in reach (2.2 tiles)
the item that *it* wants, taken from the pack:

| Threat | It takes | Why |
|---|---|---|
| Wolf pack | 1 food | Don't Starve's meat. Wolves fight over it. |
| Näkki | 1 iron | Steel in the water (see the note above). |
| Bear | 1 honey | Mesikämmen, the honey-paw. |

The button and tooltip say what the nearby thing wants ("The bear wants honey"), and it's disabled if the pack lacks
it. This makes the pack part of the danger: carrying a ward costs a slot and a camp fuel. **Everything else uses
verbs we already have:** move, stand still, terrain, fire sites and hills.

**The learning arc:**

| When | New threat | New answer |
|---|---|---|
| Act I, moon 1 | Wolf, wisp | Torch for beasts. **Stand still** for wisps. |
| Act I, moon 2 | Aarnivalkea (gold wisp) | **Follow** it to treasure (optional). |
| Act I, moon 3 | Wolves hunt as a pack | Torch isn't enough: **reach a fire** or **Offer food** (Q is taught here). |
| Act II | Näkki, Tuonela's mist | **Read the ripples and step back**, or Offer iron. **Get above the mist** or into firelight. |
| Act III | Eagle's shadow, bear | **Cover** off the marked line. The bear is a beast (torch) **or** Offer honey for a blessing. |

---

## 4. The threats

Each threat is listed with its behaviour, tell, counter, punishment, reward, code and first-time hint. All of it is an
AI DRAFT, and the numbers will be tuned in playtests.

### Act I: the forest around Väinölä

#### 4.1 Wolf (susi), a beast. It stays mostly as it is.
- **Behaviour:** as today: roam, chase within 4 tiles, path around lakes and firelight.
- **Tell:** it adds a short **stalk**. On noticing you, the wolf stops and lowers its head for 0.6 s (a growl sound)
  before it runs. This is the Long Dark's stalk and Into the Breach's warning, and it gives a moment to decide: torch,
  run for open snow, or head for a fire.
- **Counter:** the torch (F), unchanged. Outrunning it on open snow, or staying near fire, still works.
- **Punishment:** as today (−20 warmth, −20 max warmth until rest, knockback).
- **Reward:** none. It's the first lesson, and it should stay simple.
- **Code:** a `'stalk'` state in `updateThreats` (timer 0.6 s, then `'chase'`). `waveTorch` stays the same for
  `kind === 'wolf'`.
- **Hint** (exists, small edit): "A wolf has your scent! Wolves are beasts, and beasts fear fire: wave your torch (F)…"

#### 4.2 Will-o'-wisp (virvatuli), a spirit. **Stand still.**
- **Behaviour:** it drifts over its bog. A wisp lures **walkers**: while you move within 3 tiles, it pulls you
  towards it and closes in, chilling you as today. **If you stand still for 1.5 s, it loses you.** It hovers, dims,
  and drifts home, and it ignores you for 8 s, which is time to walk out of its reach. Moving again near it while
  it's still interested restarts the lure.
- **Tell:** it brightens and its hum rises while it is luring. While you stand still, it shows a dimming ring (a
  countdown).
- **Counter:** stop. Gathering, fishing and searching (E) are standing still, so working a bog tile also counts:
  work steadily, and the wisp gives up. Standing still in a bog still drains 5/s, so the real choice is "wait it out
  here, or push through and risk the touch".
- **The torch does nothing** ("The flame only makes it brighter"). It costs the 10 warmth and teaches the rule.
- **Punishment:** a touch is −15 warmth as today. And because the pull only works on walkers, a wisp can still drag
  you off a click-route into a deeper bog.
- **Reward:** the aarnivalkea (4.3) appears once you've "stilled" 2 wisps in the campaign.
- **Code:** add `j.still` (seconds since the last move; reset in `tick` when `moving`). In the pull loop, apply the
  pull and chill only `if (moving)`. A wisp gets `t.timer` as a "lost you" countdown: `if (!moving) t.timer += dt`,
  and at 1.5 s → state `'roam'` with an 8 s ignore (reuse `'flee'` with a timer, minus the running). Remove the
  wisp branch from `waveTorch` and add an `ignored` count to the `'wave'` event. Add an event `{type:'wispLost'}`.
  Tests: "standing still for 2 s next to a wisp: no touch", "the torch leaves a wisp lit".
- **Hint** (first time one lures you, `firstTime('wisp')`): "A wisp is luring you. It pulls those who walk: stand
  still and it loses you. The torch means nothing to a spirit."

#### 4.3 Aarnivalkea, the treasure fire. **Follow it** (the reward for wisps).
- **Behaviour:** one a moon, from moon 2 (or after 2 wisps stilled). It's a **gold** light that never lures. Come
  within 3 tiles and it **moves ahead of you** along a fixed path of 6–10 tiles (through bog and forest, away from
  fires) to a hidden spot. It waits if you stop, and goes out if you fall more than 4 tiles behind for 10 s. At the end
  it sinks into the ground, and a treasure site appears there.
- **Tell:** it's gold, not blue, and its sound is a soft bell, not a hum. You can see where it's going only one step
  at a time.
- **Counter / risk:** following it means a long walk through high-drain ground, away from warmth, and possibly past a
  wolf or a wisp (it doesn't care). Do you have the warmth for it?
- **Reward:** a treasure find, for example 2 copper or iron plus 1 honey, or the moon's gear find if it isn't found
  yet. *Open:* what treasure suits it?
- **Code:** add `kind: 'treasure'` with `path?: GridPos[]` (`pathTo` from `engine/grid`, cost weighted to prefer bog
  and forest). In `updateThreats` it steps to the next node when you're within 3 tiles. At the end, push
  `{kind:'find', …}` (or a new `'hoard'` SiteKind with a text in `story.ts`). Spawn it in `spawnThreats` when
  `moon % 3 !== 1` (or behind the campaign counter).
- **Hint:** "A gold light, not a wisp's blue. Old folk say an aarnivalkea burns where treasure lies. Follow it, if
  you have the warmth."

#### 4.4 The pack (Act I, moon 3: the wolves' escalation). **Fire or food.** *(Cut first if time runs short.)*
- **Behaviour:** 2–3 wolves hunt together. The torch scatters the ones within reach, but the rest **circle at about
  3 tiles** and close in while the torch is cooling down (3 s). Waving the torch over and over drains warmth fast,
  which is the trap.
- **Tell:** howls from several directions. The wolves are seen circling, not charging.
- **Counter:** reach a **fire's ring** (a campfire, a sauna or the village), where they won't follow (that code
  exists). Or **Offer food (Q)**: they fight over it, and the whole pack is out until morning.
- **Punishment:** several bites in a row.
- **Reward:** none, except that a food in the pack is now a tool.
- **Code:** add `pack?: number` (a shared id) to `Threat`, and a `'circle'` state: aim for the player plus
  `(cos a, sin a) * 3`, close to `THREATS.reach` while `j.torchCooldown > 0`. Add `offer(j)` (§5).
- **Hint:** "A pack. One torch won't hold them all. Make for a fire, or throw them food (Q)."

### Act II: a camp by Tuonela's black river (bogs, lakes, mist)

*Proposal: the wolves and wisps leave (or 1–2 wolves stay, see the open questions). The torch's main use here is the
mist (4.6, optional).*

#### 4.5 Näkki, the one under the ice. A spirit. **Step back, or give iron.**
- **Behaviour:** 2–3 per map, each tied to a lake and hidden under the ice. When you stand on a tile **beside its
  lake** (fishing, or walking the shore), it moves under the ice towards you. When it reaches the lake tile next to
  you, it **rises**: 1.5 s of ripples, then a grab that hits the shore tiles beside that lake tile.
- **Tell (Into the Breach):** a dark shape glides under the ice, and then **ripples mark the exact lake tile**, with a
  highlight on the shore tiles it will grab. The ice creaks.
- **Counter:** **step off the shore** (one tile inland) during the ripples. Or **Offer iron (Q)**: it takes the iron,
  sinks, and leaves its lake alone for the day.
- **Punishment:** a grab costs −15 warmth, cancels the action, **takes 1 food from the pack** ("it takes back its
  fish"), and holds you for 1 s.
- **Reward:** an iron gift makes the lake generous. Its fishing holes give +1 fish today, or a fresh hole opens. This
  turns iron into food, which matters in a land where camps need food.
- **Push your luck:** fishing takes 3 s. Start, watch for the shape, step away, come back.
- **Code:** add `kind: 'nakki'` and `lake` (the index of a lake tile). It moves only over lake tiles (its own step: no
  `slide`, but `terrainAt === Lake` checks). States: `'roam'`, `'rise'` (timer 1.5), `'grab'` and `'out'`. Hidden
  unless within sight. Events: `'ripple'` and `'grab'`. Reward via a per-day `j.lakeBlessed: Set<number>` read by
  `doAction('fish')`. Spawn in `spawnThreats` on lake tiles that have a lakeside tile.
- **Hint:** "Something moves under the ice. Ripples mark where the näkki will rise: step back from the shore. Old
  folk gave the water iron."

#### 4.6 Tuonela's mist (Manalan usva). A spirit, and a moving field. **Get above it, or into firelight.**
- **Behaviour:** once or twice a day, a bank of grey mist rolls up from the black river. It's a few round blobs, 3–5
  tiles across, drifting slowly (0.8 t/s, slower than walking on snow and faster than wading a bog). Inside it,
  **sight drops to 1 tile**, **click-routes don't work** (keys only, so you're "lost"), and the cold bites +3/s.
- **Tell:** its edge shows **through the fog of war**, the way cairns do, so you see it coming from far off. The river
  "breathes" (a sound) 10 s before it rises.
- **Counter:** terrain and sites. **Hills stand above the mist** (it never covers them), **firelight holds it back**
  (fire and sauna rings stay clear), and you can outwalk it on snow. It's a routing problem, like Slay the Spire's
  map, not a reflex.
- **Optional torch use:** waving the torch inside the mist lights a radius of 3 for 3 s, so you can find your way.
  That keeps F useful in Act II without making it the answer.
- **Punishment:** lost and cold, with a likely collapse if you were already far out.
- **Reward:** none, it's a pure hazard. (Optional: the mist hides you from wolves, if wolves stay in Act II.)
- **Code:** this is not a `Threat` but a field: `j.mist: {x, y, r, vx, vy}[]`. Add a pure `misted(j, x, y)` that is
  false on Hill and within the fire radius. `tick`: extra drain when misted, and `j.route = null`. Reveal radius 1 in
  `enterTile` when misted (the scene dims the fog). Spawn it on a timer from `j.rng.fork('mist')`.
- **Hint:** "Mist is rising from the river of Tuonela. In it you'll lose your way. Climb a hill, or keep to a fire,
  until it passes."

### Act III: the Fells of Pohjola (open hills, valley scrub)

#### 4.7 The eagle's shadow (Louhi's). A spirit. **Cover, off the marked line.** *(The other agent is building it; these are only suggestions.)*
- **Behaviour** (act3.md §2): a big shadow sweeps the open fell on a slow path. If it catches you on open ground, it
  snatches an item from the pack (or 20 warmth if the pack is empty). Scrub and forest hide you.
- **Tell (suggested):** mark the **path of the next pass on the ground** 2–3 s before it comes (a dark band and an
  eagle's cry), Into-the-Breach style. Then it's never a surprise, only a race to cover or off the band.
- **Counter:** cover, or simply **not being on the band**. The torch does nothing. It's the plainest use of the
  terrain verb.
- **Reward:** copper shows green on the *open* fell sides, so the eagle guards the best ore.
- **Coordinate:** which item is snatched? (Copper first is harsh but tense. Random is fairer.)
- **Hint:** "A shadow crosses the snow. Louhi's eagle takes from the open fell: get under the trees, or out of its
  path."

#### 4.8 The bear (otso, kontio), asleep in the scrub. A beast. **Torch, or honey for a blessing.**
- **Behaviour:** 1–2 dens in the valley scrub, which is **exactly the cover the eagle drives you to**. The bear
  sleeps. It wakes if you come within 1.5 tiles, or **within 3 tiles if you carry honey** (it smells it). Awake, it
  **rears for 1 s**, then charges slowly (1.2 t/s, slower than a wolf). It hits hard (−30 warmth) and knocks you
  **out of cover into the open**.
- **Tell (Pikmin):** the den is visible as a mound with breath-steam, and a snore when near. Rearing up is the
  telegraph.
- **Counter:** keep clear of dens (sneak past wide). It's a **beast, so the torch works**: a waved torch sends it back
  to its den. Or greet it with respect: **Offer honey (Q)**.
- **Reward (honey):** **Otso's blessing**: the eagle won't take from you for the rest of the day. One honey (a grove's
  gift) buys a safe day on the open fells, and that's a real trade.
- **Code:** add `kind: 'bear'` with states `'sleep'`, `'rear'` (timer 1) and `'chase'`, sharing the wolf's chase
  code (`chaseStep`) at its own speed. The torch branch treats it like a wolf (back to `'sleep'`). Wake distance
  reads `j.pack.honey`. Add `j.blessed` (cleared each morning), which the eagle code checks.
- **Hint:** "You woke a bear. It's a beast, and fears fire, but the old folk greeted otso with honey, not flame."

---

## 5. Code summary (explore.ts terms)

- **`ThreatKind`:** `'wolf' | 'wisp' | 'treasure' | 'nakki' | 'bear'` (plus the other agent's `'eagle'`). Mist is a
  field, `j.mist`.
- **`spawnThreats(j)`:** per land, from a table `THREATS_BY_LAND: Record<Land, {kind, count, terrain}[]>`.
  `awayFromCamp`'s `want` terrain comes from the same table.
- **`Threat`** gains optional `path`, `pack`, `lake`. New states: `'stalk' | 'circle' | 'rise' | 'grab' | 'sleep' |
  'rear'`. They're branches in `updateThreats`, which is best split into one function per kind
  (`updateWolf`, `updateWisp`…) as it grows.
- **`BEASTS = ['wolf', 'bear']`:** `waveTorch` only scares these. The `'wave'` event gains `ignored` (spirits in reach)
  for the hint.
- **New `offer(j)` and `canOffer(j)`** next to `waveTorch`: `OFFER: Partial<Record<ThreatKind, Resource>>`. It finds
  the nearest threat in `torchReach` that has a wish and the pack holds it, takes 1, applies the effect, and returns
  `{type:'offer', kind, item}`.
- **Input:** an `'offer'` binding (Q) and a side-panel button in `BoardScene`, like the torch button.
- **Journey** gains `still`, `mist`, `lakeBlessed`, `blessed` (all reset in the morning) and the campaign counter
  for stilled wisps.
- **New events:** `stalk`, `wispLost`, `ripple`, `grab`, `mistRising`, `bearWake`, `maul`, `offer`, `treasureFound`.
  Each first-time hint goes through `firstTime(campaign, key)` in `BoardScene`, as now. Each gets a `playLog.event`, so
  `npm run playlog` shows which counters players use.
- **Unit tests** (pure, no browser): standing still loses a wisp; the torch leaves wisps and the näkki alone and
  scares bears; offering iron puts the näkki out and blesses the lake; a hill tile is never misted; the treasure
  light waits when you stop; the pack can't enter firelight.

**Build order** (smallest fix first, each step playable):
1. The beasts and spirits rule, and the wisp's stillness. This alone fixes Pekka's Act I complaint.
2. Q Offer, with the näkki (Act II), and the bear (Act III, with the eagle).
3. Tuonela's mist.
4. The aarnivalkea.
5. The pack (cut first).

---

## 6. Open questions for Pekka

1. **The wisp's counter:** stand still instead of the torch (this reverses the v0.7 call). OK?
2. **The new verb:** Offer (Q) with an item. Or should a carried item be a passive ward instead (no key, but less to
   learn and less to do)?
3. **Beasts and spirits:** say the rule in a hint (my lean), or let players find it out?
4. **Act II's threats:** the näkki and the mist replace the wolves and wisps? Or keep 1–2 wolves so the torch has a
   job there? (Many games carry earlier enemies into later areas, in smaller numbers.)
5. **Act III's second threat:** the bear (it ties honey, cover and the eagle together)? Or something else, such as a
   storm front (Ukko)?
6. **The aarnivalkea's treasure:** what should it give? Copper and honey, gear, or a word?
7. **The wolf pack** in Act I's third moon: in, or skip it?
8. **Time of day:** there's no clock (the day is the warmth). Do you want a dusk (for example, wolves bolder at low
   warmth), or should it stay out of scope?
9. **The näkki and iron:** steel against the water spirit is a Swedish custom. The Finnish charm is spoken, with a
   stone thrown from the water. Is iron fine for the game, or should it be a different gift?
10. **The eagle:** what does it take: copper first, or random? This is for coordinating with the agent building it.

## Sources
- Don't Starve: [Hound Wave Survival Guide](https://dontstarve.wiki.gg/wiki/Guides/Hound_Wave_Survival_Guide), [Hound](https://dontstarve.wiki.gg/wiki/Hound), [Hound Repelling](https://dontstarve.wiki.gg/wiki/Guides/Hound_Repelling)
- The Long Dark: [Wolves (wiki)](https://thelongdark.gamepedia.com/Wolves), [Wolf behaviour (Magic Game World)](https://www.magicgameworld.com/?p=8412), [Dealing with animals](https://www.magicgameworld.com/the-long-dark-dealing-with-animals/)
- Darkwood: [Steam discussion on night and light](https://steamcommunity.com/app/274520/discussions/0/2252308752481023127), [Darkwood (Wikipedia)](https://en.wikipedia.com/wiki/Darkwood)
- Pikmin: [Bulborb](https://www.pikminwiki.com/User:Twins1105/Bulborb_test), [Night expedition](https://www.pikminwiki.com/Night)
- Into the Breach: [Road to the IGF](https://gamedeveloper.com/game-platforms/road-to-the-igf-subset-games-i-into-the-breach-i-), [Enemy attacks and telegraphing](https://gamedeveloper.com/design/enemy-attacks-and-telegraphing)
- Slay the Spire: [Road to the IGF: Mega Crit](https://www.gamedeveloper.com/disciplines/road-to-the-igf-mega-crit-games-i-slay-the-spire-i-), [Pathing and risk](https://www.ludo.guide/guide/slay-the-spire/pathing-risk-assessment/map-generation-and-branching)
- Frostpunk: [Frostpunk (Wikipedia)](https://Www.wikipedia.org/wiki/Frostpunk), [PC Gamer scenario guide](https://pcgamer.com/frostpunk-scenarios)
- Folklore: [Finnish folklore (Wikipedia)](https://www.Wikipedia.org/wiki/Finnish_folklore), [Finnish mythology](https://wikiwand.com/en/Finnish_mythology) (bear names, Hiisi), [Hiisi](https://en.wikipedia.org/wiki/Hiisi), [Aarnihauta (fi)](https://wikiwand.com/fi/articles/Aarnihauta), [Will-o'-the-wisp](https://wikiwand.com/en/Will-o'-the-Wisp), [Finnish mythical creatures (finland.fi)](https://finland.fi/life-society/finnish-mythical-creatures-still-lurk/), [Näkki (pantheon.org)](https://pantheon.org/articles/n/nakki.html), [Tuonela](https://en.wikipedia.org/wiki/Tuonela), [Kalevala runo 15](https://sacred-texts.com/neu/kveng/kvrune15.htm), [Wolf euphemisms in incantations (Mäetagused)](https://doaj.org/article/455531d3c5c145f8bddc4a8aedecb43e)
- Reliability: the game sources are mostly community wikis and guides. The Finnish folklore comes partly from
  general and popular sites. The iron-against-näkki link is not confirmed for Finland.
