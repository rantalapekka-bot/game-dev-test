# Plot framework (draft v1)

**Status:** draft v3. Proposal for the human's review. The plot is the human's call: edit freely, and mark changes or rejections.

The story is told mostly through **what you discover**: origin fragments, rune stones, the people you meet and the
challengers' words. There's very little cutscene text. The main mystery the player uncovers is
**the origin of the Long Night itself.**

## Structure: 3 acts, 9 moons

The map is one board that **opens up as you win**. Each contest won pushes the darkness back
and unfreezes more of the board. Each act draws its challengers from a pool, so their order changes between campaigns.

### Act I: The Dark Shore (moons 1 to 3)
*Region: Väinölä, Tapio's forests, the lake shores.*
- **Prologue (the human's idea, built 2026-12-06):** the sun sinks and doesn't rise. The village bonfire is cold, and
  the apprentice fetches 3 wood from the nearby forest to light it. It teaches walking, gathering and the cold, with no
  threats yet. Then the closing text points to the first challenger. *The wording of the prologue's texts is the AI's draft.*
- **Beat 1:** The sun is gone and the old heroes are scattered. The village elders send you out for firewood and
  the first lost word while the champion gets ready for Pohjola's first challenger. This is the tutorial moon.
- **Beat 2:** You meet the land's spirits and keepers: Tapio's forest folk and a fisher hermit. You learn that
  the words are *scattering* and not just forgotten.
- **Beat 3:** The first origin you complete shows that knowing is power. The challenger is weakened by what you learned.
- *Challenger pool:* the **Wolves of Pohjola**, **Pakkanen (the Frost)** and **Hiisi's Elk**.
- *Act end:* **Väinämöinen visits the village** (a guaranteed story visit). He sees that the champion won't win
  the later contests with what the nearby lands can offer, and tells of **Antero Vipunen**, the sleeping giant who
  swallowed the oldest words. He leaves again before anyone can ask why he won't go himself.

### Act II: Words of the Deep (moons 4 to 6)
*Region: the river of Tuonela, Vipunen's barrow, the island of Saari, the bogs.*
- **Beat 4:** **Joukahainen**, the rival singer, challenges Väinölä in a pure song duel where both sides use verses.
  If you lose, he gloats. If you win, he grudgingly trades words with you afterwards.
- **Beat 5:** **Loviatar's nine fevers** reach the village. This is a threat to the economy as well as a challenger.
- **Beat 6:** In Vipunen's belly you find the first fragment of **the Origin of the Long Night**, and it isn't
  what Väinölä has been telling everyone.
- *Challenger pool:* **Joukahainen**, **Loviatar's Fevers** and **Iku-Turso** (from the lake depths).
- *Act end:* the truth starts to show. The Long Night is **Louhi's revenge**. Väinämöinen, Ilmarinen and Lemminkäinen
  **stole the Sampo** from Pohjola, and it shattered in the sea battle. Väinölä started this.
  Looking back, the old heroes' visits take on a new meaning: they've been avoiding the subject.

### Act III: The Copper Mountain (moons 7 to 9)
*Region: the northern fells, the borderlands of Pohjola, the copper mountain.*
- **Beat 7:** **Kullervo**, cursed and terribly strong, is sent against you. If you've learned *his* origin,
  you can sing it to him and he lays down his sword. In that case the contest becomes a test of words instead of steel.
- **Beat 8:** Louhi sends **Otso, the bear**. Pieces of the Sampo's lid (the *kirjokansi* Louhi carried home in runo 43) can be found on the Fells of Pohjola.
- **Beat 9:** The final contest at the copper mountain against **Louhi in her giant eagle form**.

### Endings, depending on what you learned
- **The ending of steel:** defeat Louhi and break the mountain open. The sun and moon return, but Pohjola will
  remember, and the cycle of revenge goes on.
- **The ending of song:** if you've completed *the Origin of the Long Night* and gathered the three pieces of the Sampo's lid, the
  apprentice sings the true origin, including Väinölä's theft. Louhi is bound by the truth and not by force.
  The sun returns with a price that is agreed rather than taken.
- **Defeat:** the hearth of Väinölä goes out. *(When this happens is defined in mechanics.md: running out of hope.)*

## Running thread: Hiillos's origin
The champion **Hiillos** is new to the lore, and not even he knows where he comes from. Fragments of **the champion's own
origin** are hidden across the campaign like any other origin. Completing it gives the champion a unique final verse.
- **Decided: born of the last ember of the sun**, which fell as Louhi carried it north. This ties Hiillos to the sun's
  return, and it explains why Louhi's eagle fears them. In the ending of song, Hiillos's completed origin could be the key
  to rekindling the sun. **OPEN:** whether the ending of song requires it (to be worked out with the mechanics).
- **Built in v0.7 (the human's idea):** an **ember site** each moon reveals one verse of Hiillos's origin, with a small
  bonus for good. The game no longer tells the origin outright. Act I's three verses (the AI's drafts, in
  `src/game/data/story.ts`) only hint at a falling spark that the dark let slip.

## Old heroes: wanderers and visitors
Väinämöinen, Ilmarinen and Lemminkäinen are **wandering the dark** for reasons of their own, and the player slowly works
out that those reasons have to do with the Sampo. They can be **met on the map** while exploring, or they turn up as
**random village visits** (later joined by Joukahainen, if he was defeated) offering wisdom, boons or bargains (see mechanics.md).
Where each hero is found also tells a story: Väinämöinen near the old lore sites, Ilmarinen near the bogs and iron,
and Lemminkäinen wherever there's trouble. Story-critical visits are **guaranteed**: Väinämöinen at the end of
Act I, and one of the heroes **confessing the Sampo theft** in Act III if the player has found enough fragments of the
Origin of the Long Night.

## Why this plot supports the loop
- Every challenger has an origin to learn, which gives each moon a concrete exploration goal.
- The central mystery is told through origin fragments, so **exploring is how you read the story.**
- The twist, that the heroes caused the night, rewards curious players with a different and better ending.

## Decided (2026-12-06)
- **The Sampo twist stays:** Väinölä stole the Sampo first, and the Long Night is Louhi's revenge.
- **The apprentice is a nameless stand-in for the player.**
- **The champion is a new character**, not Väinämöinen.
- **The traditional heroes appear as visitors and random events** in the village, not as permanent fixtures.

- **The champion is Hiillos** (working name), **born of the sun's last ember.**

## Decided (2026-12-06, after the v0.7 playtest)
- **Väinämöinen foretells the challengers** at the end of the prologue, then leaves before anyone can ask how he knows
  (he knows because Väinölä stole the Sampo: a clue for Act II). **A village elder** (drafted as Old Hilja) reads each
  moon's omen in the bonfire and reacts to how the last duel went.
- **Why Hiillos fights:** the cold can't touch the stranger, so Väinämöinen asks him to stand at the singing stone, and
  he agrees to repay the village that took him in. The origin itself stays a mystery.
- **It is midwinter** when the sun fails to rise, so the frost is deep from the first night; the night just never lifts.

## Decided (2026-12-06, planning v0.8)
- **Bigger challenger pools** (the human's idea): each act draws its 3 challengers from 6, so the acts differ between
  campaigns.
  - **Act I:** the Wolves of Pohjola, Pakkanen, Hiisi's Elk, **the Pike's Mother**, **Syöjätär's Serpent** (runo 26:
    grown from the ogress's spittle, given life by Hiisi) and **Hiisi's Hounds**.
  - **Act II:** **Joukahainen**, **Loviatar's Fevers**, **Iku-Turso**, **Kalma** (the stench of the grave), **the Swan of
    Tuonela** (runo 14) and **Tuonen tytti** (Tuoni's daughter, the ferrywoman of the river of death).
- **The kantele follows the Kalevala** (the human caught it). Väinämöinen made the first kantele from the great pike's
  jawbone on the voyage to steal the Sampo (runo 40). It sank in the sea battle (runo 43), and he made a second one from
  birch (runo 44). Our story starts after the theft, so he carries the **birch kantele**, and the great pike is dead.
  The challenger is **the Pike's Mother**, risen from the deep to avenge her child. That revenge mirrors Louhi's, and it is
  a clue for the ending of song.
