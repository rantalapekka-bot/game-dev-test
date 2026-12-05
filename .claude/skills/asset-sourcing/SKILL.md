---
name: asset-sourcing
description: Use when searching for, evaluating, downloading or adding third-party assets such as sprites, tilesets, fonts, music, sound effects or UI art, and whenever an asset file is added to the repository. Covers license checks and the ASSETS.md register.
---

# Asset sourcing

Every third-party asset needs a **verified license** and an **entry in `ASSETS.md`** before it's committed.

## Where to look (free-to-use sources)
- **Kenney** (kenney.nl): huge, consistent packs, all CC0. The safest default.
- **OpenGameArt** (opengameart.org): mixed licenses, so check every item. Filter by CC0 or CC-BY.
- **itch.io game assets** (itch.io/game-assets/free): many free packs with custom licenses. Read each one.
- **Google Fonts** or other fonts under OFL: fonts.
- **Freesound** (freesound.org): SFX, licensed per sound (CC0, CC-BY or CC-BY-NC). Avoid NC.
- **sfxr, jsfxr or ChipTone**: generate retro SFX ourselves. They're ours, but note the tool in ASSETS.md.

## License rules
| License | OK? | Requirement |
|---------|-----|-------------|
| CC0 / public domain | ✅ | none, but credit anyway |
| CC-BY 3.0 / 4.0 | ✅ | attribution in ASSETS.md and the in-game credits |
| CC-BY-SA | ⚠️ ask | the share-alike terms may affect the repo |
| OFL (fonts) | ✅ | keep the license file |
| Custom "free for commercial and non-commercial use" | ✅ after reading it | quote the key terms in Notes |
| NC, ND, "personal use only", no license stated | ❌ | don't use without the human's agreement |

## Workflow
1. Read `docs/design/style.md` first. Match the resolution, tile size and palette.
2. Shortlist 2 or 3 candidate packs. For each one, give the link, the license, its style fit and its coverage
   (does it have everything we need: player, enemies, tiles, UI?).
3. Prefer **one or two coherent packs** over many mismatched ones. Mixed styles look amateurish fast.
4. Show the shortlist to the human for a style decision before downloading lots of material.
5. Download into `assets/<category>/<pack-name>/`, keeping the original LICENSE or readme file.
6. Add a row to `ASSETS.md` and, for CC-BY, add the attribution text.
7. Commit only the files the game uses, plus the license, not entire 200 MB packs.

## Gaps
If nothing fits, the options are: (a) simple placeholder art we make ourselves, (b) generated SFX, or
(c) AI-generated assets, **only if the human has agreed to that**. Record the choice in the devlog.
