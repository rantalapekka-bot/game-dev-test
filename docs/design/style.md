# Style direction (draft v1)

**Status:** the human accepted the assumptions on 2026-12-06: low-res pixel art and a mythic tone with warmth.

## Visual
- **Base resolution:** 320×180, scaled up by whole-number factors (×4 = 1280×720, ×6 = 1920×1080). No smoothing.
- **Tile size:** 16×16 on the board map. Character sprites are about 16×16 to 32×32, with larger battle sprites
  for bosses (Louhi's eagle, Otso, Iku-Turso).
- **Palette mood:** a winter night. Deep blues and indigos, snow whites and cold teal for the land.
  **Firelight orange and amber** for the hearth, the village and anything warm or safe.
  **Copper and verdigris** for Pohjola and Louhi. Words and origin magic glow pale gold.
- **Light as a theme:** frozen or dark regions are dimmed or covered in fog. The village and the apprentice's torch
  cast warm light. Winning contests visibly brings back colour.
- **Board-game feel:** map tiles look like pieces laid on a table, with events shown as cards and dice for chance rolls.

## Screens
| Screen | Look |
|--------|------|
| Board (exploration) | Top-down tile map (about 48×32 tiles, the camera pans) with fog of war. The apprentice token, wandering hero tokens. A day counter, warmth, pack. |
| Village (preparation) | A small hand-composed scene that **grows visibly** as buildings are built and upgraded (lights, smoke, people). Panels for building, forging and composing. |
| Contest (autobattle) | A side-view stage. The champion on the left, the challenger on the right. Verse effects, damage numbers, a battle log. Speed-up and skip buttons. |
| Cards (events and omens) | Card art in a frame, with choice buttons and dice rolls. |

## UI and text
- A pixel bitmap font licensed under OFL or CC0. It must be easy to read at 320×180.
- Words of power are shown in a distinct glowing script style, but always with the English meaning.
- English throughout. Kalevala names stay in their original form (Väinämöinen, Pohjola…), so the font
  **must support ä and ö.**

## Audio
- **Music:** sparse and folk-like, with plucked strings (kantele-like), drones and wind. Calm on the board,
  tense in contests.
- **SFX:** snow footsteps, crackling fire, chimes for words, retro-style hits in battle.
- The free asset search is in Phase 3. Generated SFX with jsfxr or a similar tool are fine.

## Asset reality check (to do in Phase 3)
Needed: a winter or night tileset, village buildings (ideally with variants for their levels), a fantasy character set (side view for battles, plus small map tokens for the heroes), beasts (wolf, elk, bear, eagle,
sea monster), UI frames, icons (resources and words) and a pixel font with ä and ö.
Recolouring a coherent pack into our palette is better than mixing many packs.
