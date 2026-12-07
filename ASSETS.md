# Third-party assets

Every asset not created in this repository must be listed here **before** it is committed.
Keep the original license or readme file next to the asset (for example `assets/<pack>/LICENSE.txt`).

Accepted licenses: CC0, CC-BY (with attribution below), OFL (fonts), or a permissive custom license that has been quoted.
Not accepted without explicit agreement: NC, ND, "personal use only", or an unknown license.

## Original third-party files (untouched)

| Asset / pack | Author | Source URL | License | Path in repo | Notes |
|--------------|--------|------------|---------|--------------|-------|
| Ninja Adventure Asset Pack | Pixel-boy and AAA | https://pixel-boy.itch.io/ninja-adventure-asset-pack | CC0 1.0 | `public/assets/ninja-adventure/` | Tilesets, characters, facesets, item and skill icons, 6 music tracks, sound effects and jingles. Byte-for-byte copies of only the files the game uses, in the pack's own folder layout, copied by `tools/art/import-ninja.py` (which lists every file). `LICENSE.txt` and `README.md` from the pack are kept alongside. The license was checked before download: CC0 1.0 on the itch.io page and in the pack's LICENSE.txt. The pack's README says "Attribution is not required but appreciated". The pack is a free download with no DRM. |
| Casino Audio | Kenney | https://kenney.nl/assets/casino-audio | CC0 1.0 | `public/assets/kenney-casino/` | Card sounds for the duel: 5 files, byte-for-byte, copied by `tools/audio/import-audio.py`. `License.txt` from the pack is kept alongside; it says "Credit (Kenney or www.kenney.nl) would be nice but is not mandatory." |
| RPG Audio | Kenney | https://kenney.nl/assets/rpg-audio | CC0 1.0 | `public/assets/kenney-rpg/` | The lore book's page and cover sounds and the village's door: 6 files, byte-for-byte, copied by `tools/audio/import-audio.py`. `license.txt` from the pack is kept alongside (CC0). |

## Third-party files we changed

Each folder has a README saying what was changed, and `tools/audio/import-audio.py` makes them from the downloads.

| Asset / pack | Author | Source URL | License | Path in repo | Notes |
|--------------|--------|------------|---------|--------------|-------|
| Iced Village | TAD | https://opengameart.org/content/iced-village | CC-BY 4.0 | `public/assets/music/iced-village.ogg` | The village music. Re-encoded from MP3 to Ogg Vorbis (quality 3); nothing else changed. The license was read on the OpenGameArt page before download. |
| And the Candles Burned Low Deep into the Night | Elyvilon | https://opengameart.org/content/frosty-winter-holiday-comfy-storybook-theme-music-full-moon-over-yuletide-eve | CC-BY 4.0 | `public/assets/music/candles-burned-low.ogg` | Track 10 of the album *Full Moon Over Yuletide Eve*, played when an act ends. Re-encoded from MP3 to Ogg Vorbis (quality 3); nothing else changed. The license was read on the OpenGameArt page before download. |
| 4 dry snow steps | Iwan "qubodup" Gabovitch | https://opengameart.org/content/4-dry-snow-steps | CC0 1.0 | `public/assets/snow-steps/` | Footsteps on the map and in the village. Raised to a peak of -3 dB (the author's notes say they are very quiet), made 44.1 kHz mono and Ogg Vorbis. His `info.txt` is kept alongside: "Do what you want with them or see the license as 'Public Domain Dedication' or 'CC0'." |

## Made in this repository

These need no license entry, but are listed so it's always clear what is original and what is ours.

| What | Path | Made by |
|------|------|---------|
| Board pieces the pack lacks: bog, fields, hills, runestone, sacred grove, cairn, Vipunen's barrow | `public/assets/generated/board-gen.png` | `tools/art/generate.py`, drawn from scratch with colours from the pack's palette |
| Hiisi's elk (sprite and portrait) | `public/assets/generated/elk.png`, `elk-face.png` | `tools/art/generate.py`: **derived** from the pack's horse (CC0) by recolouring and adding antlers. See `public/assets/generated/PROVENANCE.md`. |
| Old Hilja's hut in the village | `public/assets/generated/elder-hut.png` | `tools/art/generate.py`: **derived** from the pack's thatched house (CC0): its roof joined to its door gable, without the window gable between. |
| The singing stone in the village | `public/assets/generated/singing-stone.png` | `tools/art/generate.py`, drawn from scratch with colours from the pack's palette |
| The Swan of Tuonela (sprite and portrait) | `public/assets/generated/swan.png`, `swan-face.png` | `tools/art/generate.py`, drawn from scratch with colours from the pack's palette; the portrait is framed like the pack's facesets |
| The Pike's Mother (sprite and portrait) | `public/assets/generated/pike.png`, `pike-face.png` | `tools/art/generate.py`, drawn from scratch with colours from the pack's palette; replaced the pack's fish after the eighth playtest |
| Act III's challengers (sprites and portraits): Kullervo, Märkähattu, the Master of Pohjola, Kivutar | `public/assets/generated/kullervo.png`, `markahattu.png`, `pohjola-master.png`, `kivutar.png` and their `-face.png` | `tools/art/generate.py`: **derived** from the pack's Villager2, Samurai, Sultan and SorcererBlack (CC0) by recolouring, with the pack's swords and stick added; Kivutar's copper cauldron is drawn from scratch. See `public/assets/generated/PROVENANCE.md`. |
| Otso the bear and Hiisi's hornet (sprites and portraits) | `public/assets/generated/otso.png`, `otso-face.png`, `hornet.png`, `hornet-face.png` | `tools/art/generate.py`: the bear's sprite and the hornet are drawn from scratch with colours from the pack's palette; the bear's portrait is **derived** from the pack's Bear faceset (CC0), recoloured |
| Louhi and her eagle form (sprites and portraits) | `public/assets/generated/louhi.png`, `louhi-face.png`, `louhi-eagle.png`, `louhi-eagle-face.png` | `tools/art/generate.py`: Louhi is the pack's OldWoman head (CC0), recoloured, on a fur robe drawn from scratch; her portrait is **derived** from the OldWoman faceset (eyes and a gap-toothed grin drawn in). The eagle is drawn from scratch. |
| The acts' own lands (v0.9, the map agent's rows): birch scrub, fell sides, copper ore and iron ore (the Act III playtest), the river's dead trees and dark spruces, Act III's sites (Sampo shard, Ilmarinen's forge, Ukko's stone, the old forge, the rock carving) | `public/assets/generated/lands/lands.png` | `tools/art/lands.py`: birch, fells and the sites drawn from scratch with the pack's palette; the dead tree, dark spruce, copper ore and iron ore **derived** from the pack's TilesetNature (CC0) by recolouring. See `public/assets/generated/lands/PROVENANCE.md`. |
| The black river's water, and the camp's kota (turf hut) | `public/assets/generated/lands/water.png`, `kota.png` | `tools/art/lands.py`: **derived** from the pack's ice tiles (TilesetFloor) and camp tent (tileset_camp) (CC0) by recolouring, with snow added to the kota |
| The apprentice's fights (v0.10, the combat-art block): the axe in hand, the axe's slash, the bone archer's arrow, the para, the bone archer, Pohjola's sorcerer, the binding spell, and the eagle's eyrie (a board site) | `public/assets/generated/axe-in-hand.png`, `slash.png`, `arrow.png`, `para.png`, `bone-archer.png`, `sorcerer.png`, `binding-orb.png`, `eyrie.png` | `tools/art/generate.py`: the axe, the slash and the arrow's straight four are the pack's AxeTool, Slash Arc and Arrow (CC0) **turned by quarter turns** (no pixel changed; the arrow's diagonals are drawn in its colours); the bone archer is **derived** from the pack's Skeleton, recoloured, with a hood drawn on and the pack's bow; the sorcerer is **derived** from the pack's NinjaMageBlack, recoloured, with the pack's stick as a copper-shod staff; the para, the binding spell and the eyrie are drawn from scratch with the pack's palette. See `public/assets/generated/PROVENANCE.md`. The swing pose itself is the pack's untouched Eskimo `Attack.png`. |
| Ilmarinen's portrait | `public/assets/generated/ilmarinen-face.png` | `tools/art/generate.py`: **derived** from the pack's Monk faceset (CC0): recoloured as a grey, sooty smith in leather |
| Pixel font with ä and ö | `src/engine/font-default.ts` | Hand-authored in code |
| Kantele music, wind, word chimes, the wolf's howl | `src/game/music.ts`, `src/game/sfx.ts`, `src/engine/audio.ts` | Generated at runtime (Karplus–Strong plucked string, filtered noise, synth) |

## Attribution text
Credits shown in-game and required by the CC-BY licenses go here, then get copied into the game's credits screen
(`src/game/data/credits.ts`, under Credits on the title screen) and the README. `tests/credits.test.ts` fails if a pack in
the table above is missing from the in-game credits.

- Art, music and sound effects: **Ninja Adventure Asset Pack** by Pixel-boy and AAA (CC0). Not required, but credited because the authors ask nicely.
- Music: **"Iced Village"** by TAD, https://opengameart.org/content/iced-village, licensed CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Re-encoded to Ogg Vorbis.
- Music: **"And the Candles Burned Low Deep into the Night"** by Elyvilon, from *Full Moon Over Yuletide Eve*, https://opengameart.org/content/frosty-winter-holiday-comfy-storybook-theme-music-full-moon-over-yuletide-eve, licensed CC-BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Re-encoded to Ogg Vorbis.
- Sound effects: **Casino Audio** and **RPG Audio** by Kenney (CC0), and **"4 dry snow steps"** by Iwan "qubodup" Gabovitch (CC0). Not required, but credited.
