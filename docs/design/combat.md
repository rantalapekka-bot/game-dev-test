# The apprentice's combat (v0.10 draft)

**Status:** AI draft, 2026-12-07, from the human's request: "some sort of combat also to the apprentice that's gathering
materials... Not super complex, but maybe swinging a sword or an axe, ability to block ranged threats, still waving the
fire to scare off some things... some of the mobs... could instead steal the items if they are not defeated without
getting hit." Every name and number is a first guess, to be tuned in the playtest. The human's decisions so far:
- **build it before the full-run playtest**;
- **what a hit costs depends on the foe:** warmth, pack items, and for the toughest, found gear or words;
- **thieves vary by foe:** some can be chased down, some can't.

## 1. What the genre's classics do (a brief analysis)
Top-down action adventures of the 8- and 16-bit era share a small toolkit. We borrow the ideas, not any game's content.

**The Zelda-style toolkit** (the top-down adventures from the first game to the SNES one):
- **One button, one short swing** in the facing direction. The arc is about a tile. It's quick to start, has a short
  recovery and can't be held. Fights are about *position*: being at the right distance, on the right side.
- **Knockback on both sides.** A hit pushes the foe back and briefly stuns it. Being hit pushes the hero back and gives
  ~1 s of **invulnerability frames** (the sprite blinks). This stops one mistake from becoming three, and it makes
  crowds readable.
- **Readable foes:** each has one pattern and a **tell** before it acts: a crouch before a lunge, a bow drawn before a
  shot. Fun comes from reading the tell and answering it.
- **A shield** that blocks *projectiles* from the front, passively in the first game and raised in later ones. It adds a
  second verb without complexity: face the shooter.
- **Items as answers:** fire, the boomerang's stun, bombs. Some foes ignore the sword and need the right tool. This is
  the "each threat has its counter" idea we already have.
- **Small payoffs:** a defeated foe sometimes drops something (a heart, a rupee).

**The Mana-style toolkit** (the SNES action RPG):
- **A swing gauge.** After a swing, attack power refills from 0% to 100% over about a second. Swinging early does little
  damage. This turns button-mashing into **timing**, with no extra button.
- **Charged attacks** (hold the button): left out here, too much for us.
- **Thieves and status:** some foes steal or inflict states, so a fight's stakes vary.
- **Damage numbers** make every hit legible.

**What we take:** a single swing with a *swing gauge* (Mana), knockback and invulnerability frames (Zelda), a raised
shield for what flies (Zelda), tells on every foe, per-foe answers (our rule of beasts and spirits), and stakes that
vary by foe (Mana's thieves, the human's request). We leave out charged attacks, combos, dodge rolls, hearts and
experience from fights.

## 2. The verbs
| Verb | Keys | What it does |
|------|------|--------------|
| **Axe** | Space or J; right click swings towards the cursor | A short arc (1.1 tiles, 120°) in the facing direction, softly aimed at the nearest foe within the arc. Damage scales with the **swing gauge**, which refills in 0.8 s. A full-gauge swing knocks back 1 tile and stuns for 0.5 s; an early swing does half damage, no knockback. A swing roots you for 0.2 s. |
| **Shield** | hold Shift or K | Raised: you walk at half speed and can't swing. It blocks from the front (150°): **projectiles** break on it, and a **lunge** (wolf, bear) is turned: the foe recoils, stunned for 1 s (a parry: free hits). A bear's charge still pushes you back. |
| **Torch** | F (as now) | Drives off **beasts** (wolf, bear) around you, costs warmth, cools down. Spirits ignore it. |
| **Offer** | Q (as now) | Gives the nearest foe that bargains what it wants (näkki: iron, bear: honey). It now ends the encounter peacefully rather than being the only answer. |
| Stand still | — | A wisp loses you (as now). |

The apprentice shows **facing** (the last move, or towards the cursor when swinging with the mouse) and a small
**gauge** under the feet that fills after each swing.

**Being hit:** knockback 0.6 tiles, **1 s of invulnerability** (blinking), a short screen shake, and the foe's
**stake** (§3). Warmth stays the only bar: running out still means the cold takes you.

**The axe grows with the smithy:** at level 1, the hand axe does 1 damage at full gauge; at level 2, the iron axe does 2;
at level 3, the copper-bitted axe does 3.

## 3. The foes, what they do and what they take
Health is in full-gauge hand-axe hits. **Stake** is what a touch costs.

| Land | Foe | Kind | Health | Tell, then attack | Answers | Stake (if it touches you) |
|------|-----|------|----|------------------|---------|-------------------|
| Forest | **Wolf** | beast | 3 | stalks, crouches 0.4 s, lunges | axe; shield parry; torch | 15 warmth |
| Forest | **Wisp** | spirit | — (the axe passes through) | drifts closer while you walk | stand still | luring and chill (as now) |
| Forest, river | **Para** (new: in folk belief, a witch's helper made of yarn and sticks that steals for its owner) | thief spirit | 1 | rustles in the snow, then darts in fast | one hit before it reaches you; shield bumps it away | **steals 1 pack item** and flees to the dark. Hit it before it escapes and it drops the item. |
| River | **Näkki** | spirit | 4 (only while risen) | ripples for 2.5 s, then grabs the shore | step back; Offer iron; axe its arm while risen (it dives, dropping 1 fish) | 15 warmth, 1 food |
| River | **Bone archer** (new: a shade of Tuonela with a bow) | spirit | 2 | stops and draws for 1 s (a line shows the aim), then shoots | shield; step out of the line; close in and strike | 10 warmth |
| Fells | **Louhi's eagle** | spirit | — (too high) | its shadow passes over (as now) | trees and scrub; **a raised shield turns the strike** | snatches the pack's most. **With an empty pack it takes a worn gear piece to its eyrie**, a site shown on the map; search the eyrie to take it back. |
| Fells | **Otso, the bear** | beast | 6 | asleep; rears 1 s, then charges | torch; shield (stops the maul, pushes you back); axe; Offer honey (Otso's blessing) | 30 warmth |
| Fells | **Pohjola's sorcerer** (new) | spirit | 3 | chants 1.2 s, then a slow binding spell flies at you | shield; dodge; strike to break the chant | **binds a word:** your newest word is forgotten (its verse leaves the deck) **until you defeat the sorcerer**, or until the moon ends |

**Rewards:** a beaten wolf sometimes (1 in 3) leaves 1 food. A beaten para drops what it stole. The näkki's arm drops 1
fish. Beaten foes are gone until morning. There is no XP from fights: Hiillos's growth stays with the duels and songs.

**Spawn tables per land** (counts per map): forest has 3 wolves, 3 wisps and 1 para; river has 2 wolves, 3 wisps,
3 näkki, 2 para and 2 bone archers; fells have 2 eagles, 2 bears and 2 sorcerers. Nothing spawns within 3 tiles of
home or fires; fires are safe ground for all foes but the eagle.

## 4. Why this should be fun (the checks for the playtest)
- **Every foe asks a different question:** where to stand (wolf: parry or swing), whether to stop (wisp), how to time a
  catch (para), when to step back (näkki), where to face (archer, sorcerer), where to hide (eagle), and whether to fight
  at all (bear).
- **Timing matters, mashing doesn't:** the gauge.
- **Stakes vary,** so some fights are worth avoiding: an archer costs warmth, a sorcerer can cost a verse for the duel.
- **It never stops the gathering for long:** foes have 1–6 hits of health, and most can be avoided.

## 5. Also in this build (the human's answers, 2026-12-07)
- **Hiillos's name is Päivän poika**, the Sun's son (runo 48). It's said in the endings when all nine embers are found.
- **The Sampo pieces on the fells are pieces of its lid** (*kirjokansi*), which Louhi carried home to Pohjola (runo 43);
  the rest sank in the sea.
- **Finds of the fells,** with their own texts.
- **New ember bonuses for Act III** in place of repeats.
- **Fell skis:** the ski-maker's third level (copper) halves the fell sides' extra cold, the upgrade the human suggested.
  It replaces "carry 3 more again".
- The legendary words stay strong and rare (the human: "Compensate with rarity").
