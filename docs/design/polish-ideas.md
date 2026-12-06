# Polish ideas: making Songs of Origin shine by v0.9

**Status:** the AI's research notes and proposals (2026-12-06), for the human to accept, change or reject. Nothing here is
decided. The human asked for "a dive online" into common game development ideas and patterns that could make this game
shine. Sources are at the end. Most are practitioner talks and blogs, not research, so treat them as experience, not proof.

Each idea names the pattern, what it means here, and the build it fits in the [roadmap](../PLAN.md#roadmap-to-v09-decided-2026-12-06).

## 1. Decisions worth making (the core loop)
**Pattern:** Sid Meier's "a game is a series of interesting decisions". A choice is interesting when it has trade-offs and
depends on the situation, and something interesting once isn't necessarily interesting ten times. [1]

What it suggests here:
- **Show the information a decision needs.** Today the hardest choice ("one more node, or head home?") is a guess,
  because you can't see what the walk home costs. *Proposal:* a mark on the warmth bar for "warmth needed to walk home
  from here". The risk stays; only the blind guess goes. **v0.7.**
- **Make crafting a choice, not a shopping list.** The v0.5 log has 42 crafts and 15 take-aparts: crafting everything
  you can is the dominant strategy. Deckbuilders keep decks lean because every weak card dilutes the strong ones, and
  "skip" is a real option on Slay the Spire's reward screen. [2][3] *Proposal:* Hiillos takes at most a fixed number of
  crafted cards into a duel (gear slots, say 6). The workshop becomes picking the best 6 for *this* challenger, and
  leftovers go to the storehouse. **v0.7** (small rule, big effect).
- **Keep repeated decisions fresh:** each moon should change what's valuable, through the challenger's weaknesses,
  the moon's lore sites and new nodes. Already true; v0.8's new challengers should push it further.

## 2. Push your luck in the cold
**Pattern:** in The Long Dark, the wilderness and your own bad decisions are the obstacle, and a short trip is as
dangerous as a long one if you're careless. [4]

What it suggests here:
- The cold already works this way. The missing piece is **readable danger**:
  - wolves could howl when they first sense you (a telegraph, like the duel's intents)
  - frost on the screen edge as warmth falls (exists)
  - a dimming torch light as you get colder
  - **v0.7–v0.8** (small)
- **Every day something to find** (our own fun checklist): rumour markers from searched sites and old heroes met on the
  map are already planned. The next playtests will show whether 9-day moons feel full or sparse.

## 3. The village as the heart between moons
**Pattern:** in Hades the hub is where the story moves on, whatever happened in the run. Characters talk between runs,
so even a failed run moves the narrative forward. Meta-progression should earn something even from a failed run, and
be slow enough not to trivialise the challenge. [5]

What it suggests here:
- **The village scene is our hub.** *Proposal:* a short visitor or villager line in the village each moon. It's a guaranteed
  story beat (plot.md already plans visits), and it reacts to how the duel went. **v0.7** (Väinämöinen's act-end visit
  is the first).
- **A loss still moves things forward:** it already gives XP, and hope (v0.7) will make losses matter without ending the run.
- **The village should visibly grow** (planned for v0.7): it's the strongest feedback that spending was worth it.

## 4. Exploring is how you read the story
**Pattern:** environmental storytelling. The world and found objects tell the story, so players piece the lore
together through exploration. [6]

What it suggests here:
- **Today an origin fragment is only a number (1/3).** *Proposal:* each fragment reveals a few lines of the challenger's
  origin as verse, shown in a story box when found. Completing three shows the whole short poem, and the Song of Origin
  in the duel *is* that poem. This turns the cairns into story, and it's what plot.md promises ("exploring is how you read
  the story"). **v0.7**: a small amount of text per challenger; the human decides the voice, and the AI drafts.
- The **codex** (v0.9) collects the poems, words and lore found, so the story can be reread.

## 5. Teaching
**Pattern:** onboarding guides agree on this:
- teach one thing at a time, by doing, in a safe situation
- trigger hints when the player first meets something
- avoid long text tutorials, which players skip or forget [7]

What it suggests here:
- The prologue already does this (walk, gather, cold, home).
- But moon 1 opens with **two long text boxes** of controls and rules. *Proposal:* replace them with **one-line hints the
  first time something happens**: the first node in sight, the first full pack, the first night away, the first wolf (exists),
  the first village visit. **v0.7.**

## 6. Escalation across the campaign
**Pattern:** bosses peak an escalating stretch, followed by a drop in intensity, and escalation should be learnable and
transparent to feel fair. [8]

What it suggests here:
- **Each act's last challenger should feel like a peak** (new moves, a bigger telegraphed attack), and the first moon of
  the next act a breather in a new region. **v0.8.**
- **Louhi** is the final peak, with the endings' story payoff right after. **v0.9.**

## 7. Game feel ("juice")
**Pattern:** small effects with no effect on the rules make actions feel good:
- short screen shake
- hit-stop on impact
- particles
- sound and visuals on the **same frame**
- a setting to reduce shake

Guides advise adding juice once the mechanics work. [9]

What it suggests here:
- **Duel:**
  - hit-stop on big hits
  - card-play particles
  - a stronger "weak!" moment
  - the Song of Origin as a set piece
- **Board:**
  - a gather burst
  - the warmth bar pulsing
  - a sauna steam puff
  - footstep variety
- **Settings:** volume and screen shake.
- **v0.8–v0.9**, after the rules settle.

## 8. Balance with data
**Pattern:** Slay the Spire's team balanced with metrics from the start, aiming for every card to have a place rather than
all being equal. [10]

What we have:
- the play logs and `npm run balance`

What it suggests:
- add per-card stats across all logged duels (how often played, damage per play)
- a full-campaign simulation for v0.9's balance pass

## Summary: proposals by build
| Build | Proposals (all small unless noted) |
|-------|------------------------------------|
| v0.7 | warmth-to-home mark; crafted-card limit (gear slots); fragments reveal origin verses; first-time hints instead of the long moon-1 boxes; a village visitor line each moon |
| v0.8 | wolves howl when they sense you; act-end peak challengers; first juice pass (duel) |
| v0.9 | codex; juice pass (board); settings; per-card stats and a campaign simulation for the balance pass |

## Sources
1. [GDC 2012: Sid Meier on how to see games as sets of interesting decisions](https://gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions); [Designing interesting decisions (and when not to)](https://www.gamedeveloper.com/design/designing-interesting-decisions-in-games-and-when-not-to-)
2. [Subtractive deckbuilding](https://saschb2b.github.io/game-mechanics/concepts/subtractive-deckbuilding); [Slay the Spire deckbuilding notes](https://saschb2b.github.io/game-mechanics/games/slay-the-spire/deckbuilding)
3. [Deck thinning and deck size](https://metabot.gg/en/slay-the-spire-2/guides/deck-thinning-and-deck-size)
4. [Creating a killer wilderness in The Long Dark (PC Gamer)](https://www.pcgamer.com/creating-a-killer-wilderness-in-the-long-dark); [The Long Dark is boring and that's why it's great (Kotaku)](https://kotaku.com/the-long-dark-is-boring-and-thats-why-its-great-1775860048)
5. [Metasystems matter in roguelite games](https://jwittsf.design.blog/2020/04/06/metasystems-matter-in-roguelite-games); [Meta progression (glossary)](https://www.gamebrief.net/glossary/meta-progression)
6. [Environmental storytelling (Game Design Skills)](https://gamedesignskills.com/game-design/environmental-storytelling/); [What you give is what you get: environmental storytelling](https://gamedeveloper.com/design/what-you-give-is-what-you-get-environmental-storytelling-in-games)
7. [Roblox: onboarding](https://create.roblox.com/docs/production/game-design/onboarding); [Text-based game tutorials don't work (GDevelop)](https://gdevelop.io/blog/improve-game-tutorials); [Game UX: tutorial design (Inworld)](https://inworld.ai/blog/game-ux-best-practices-for-video-game-tutorial-design)
8. [Boss battle design and structure](https://www.gamedeveloper.com/design/boss-battle-design-and-structure); [Balancing inverse difficulty curves](https://www.gamedeveloper.com/design/balancing-inverse-difficulty-curves-in-game-design)
9. [Game feel (Wikipedia, incl. "Juice it or lose it")](https://www.wikipedia.org/wiki/Game_feel); [Mega Cat juice guide](https://megacatstudios.com/blogs/game-development/mega-cat-developer-juice-guide-v1-0-08-23-17); [6 mistakes that drain the juice](https://gamedeveloper.com/design/6-mistakes-that-ll-drain-the-juice-out-of-your-game)
10. [Slay the Spire's metrics-driven approach to balancing (GDC 2019)](https://gamedeveloper.com/design/learn-i-slay-the-spire-i-s-metrics-driven-approach-to-game-balancing-at-gdc-2019)
