# Third-party assets

Every asset not created in this repository must be listed here **before** it is committed.
Keep the original license or readme file next to the asset (for example `assets/<pack>/LICENSE.txt`).

Accepted licenses: CC0, CC-BY (with attribution below), OFL (fonts), or a permissive custom license that has been quoted.
Not accepted without explicit agreement: NC, ND, "personal use only", or an unknown license.

## Original third-party files (untouched)

| Asset / pack | Author | Source URL | License | Path in repo | Notes |
|--------------|--------|------------|---------|--------------|-------|
| Ninja Adventure Asset Pack | Pixel-boy and AAA | https://pixel-boy.itch.io/ninja-adventure-asset-pack | CC0 1.0 | `public/assets/ninja-adventure/` | Tilesets, characters, facesets, item and skill icons, 2 music tracks and 13 sound effects. Byte-for-byte copies of only the files the game uses, in the pack's own folder layout, copied by `tools/art/import-ninja.py` (which lists every file). `LICENSE.txt` and `README.md` from the pack are kept alongside. The license was checked before download: CC0 1.0 on the itch.io page and in the pack's LICENSE.txt. The pack's README says "Attribution is not required but appreciated". The pack is a free download with no DRM. |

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
| Pixel font with ä and ö | `src/engine/font-default.ts` | Hand-authored in code |
| Kantele music, wind, footsteps, word chimes | `src/game/music.ts`, `src/game/sfx.ts`, `src/engine/audio.ts` | Generated at runtime (Karplus–Strong plucked string, filtered noise, synth) |

## Attribution text
Credits shown in-game and required by the CC-BY licenses go here, then get copied into the game's credits screen
(`src/game/data/credits.ts`, under Credits on the title screen) and the README. `tests/credits.test.ts` fails if a pack in
the table above is missing from the in-game credits.

- Art, music and sound effects: **Ninja Adventure Asset Pack** by Pixel-boy and AAA (CC0). Not required, but credited because the authors ask nicely.
