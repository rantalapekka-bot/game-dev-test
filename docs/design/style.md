# Style direction (draft v2)

**Status:** the human accepted the assumptions on 2026-12-06: low-res pixel art and a mythic tone with warmth.
v2 (2026-12-06, after the first playtest): **640×360**, the **Ninja Adventure** pack (CC0) as the art base, the night made
a little darker, and real music and sound.

## Visual
- **Base resolution:** 640×360, scaled up by whole-number factors (×2 = 1280×720, ×3 = 1920×1080). No smoothing.
  (v0.1 used 320×180; the human found it too coarse.)
- **Art base:** the **Ninja Adventure** pack (CC0, Pixel-boy and AAA), chosen by the human from a side-by-side mock-up
  against the Wintery pack. Its art stays at its native 16px scale. Pieces the pack lacks (bog, fields, hills, runestones,
  groves, cairns, the elk) are drawn in the pack's style and palette by `tools/art/generate.py` and kept separately in
  `public/assets/generated/`, so original and generated art can always be told apart.
- **Board cells** are 32×32 pixels (2×2 pack tiles). Characters are 16×16 on the board and drawn at 3× in the duel.
- **Palette mood:** a winter night. Deep blues and indigos, snow whites and cold teal for the land.
  **Firelight orange and amber** for the hearth, the village and anything warm or safe.
  **Copper and verdigris** for Pohjola and Louhi. Words and origin magic glow pale gold.
- **Light as a theme:** frozen or dark regions are dimmed or covered in fog. The village and the apprentice's torch
  cast warm light. Winning contests visibly brings back colour.
- **Night overlay:** a blue-tinted darkness (#0a1030) over everything, with stepped pools of light cut out of it.
  The human liked v0.1's lighting for atmosphere and asked for "a smidge darker": the board uses opacity **0.8**
  (v0.1: 0.62 in near-black), with smaller light radii, because the pack's white snow reads much brighter under the same overlay.
- **Board-game feel:** map tiles look like pieces laid on a table, with events shown as cards and dice for chance rolls.

## Screens
| Screen | Look |
|--------|------|
| Board (exploration) | Top-down tile map (about 48×32 tiles, the camera pans) with fog of war. The apprentice token, wandering hero tokens. A day counter, warmth, pack. |
| Village (preparation) | A small hand-composed scene that **grows visibly** as buildings are built and upgraded (lights, smoke, people). Panels for building, forging and composing. |
| Workshop | The last night of the moon: what was brought home, the recipes, and the deck it makes. |
| Contest (card duel) | A side-view stage. The champion on the left, the challenger on the right, its next move shown above it. The hand of cards along the bottom. Damage numbers and a caption for each move. |
| Cards (events and omens) | Card art in a frame, with choice buttons and dice rolls. |

## UI and text
- Our own pixel bitmap font (made in this repo, with ä and ö). It must be easy to read at 640×360.
- Words of power are shown in a distinct glowing script style, but always with the English meaning.
- English throughout. Kalevala names stay in their original form (Väinämöinen, Pohjola…), so the font
  **must support ä and ö.**

## Audio
- **Music:** sparse and folk-like, with plucked strings (kantele-like), drones and wind. Calm on the board,
  tense in contests.
- **SFX:** snow footsteps, crackling fire, chimes for words, retro-style hits in battle.
- **In the prototype:** the title and workshop play **generated kantele music** (a plucked-string synth playing
  runo-song lines in 5/4 on a five-string D–A tuning, each line answered an octave lower). The board plays the pack's
  "Mystical" over **generated wind**, and the duel plays the pack's "Fight". Menu, hit, block, heal, magic and
  jingle sounds come from the pack; footsteps and the word and fragment chimes are generated.
  The AI picked the pack tracks by their titles and could not listen to them, so the human should judge them.

## Asset reality check (to do in Phase 3)
Needed: a winter or night tileset, village buildings (ideally with variants for their levels), a fantasy character set (side view for battles, plus small map tokens for the heroes), beasts (wolf, elk, bear, eagle,
sea monster), UI frames, icons (resources and words) and a pixel font with ä and ö.
Recolouring a coherent pack into our palette is better than mixing many packs.
