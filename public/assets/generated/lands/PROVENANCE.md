# Provenance of generated/lands/

Made by `tools/art/lands.py` (deterministic: re-run it to rebuild these files). All inputs are CC0 files from the
Ninja Adventure pack (Pixel-boy and AAA) in `public/assets/ninja-adventure/`, which are never changed.

| File | What it is | Made from |
|------|------------|-----------|
| lands.png | 32x32 board pieces, left to right (birchA, birchB, deadTree, darkPine, fellA, fellB, copperOre, shard, forge, ukko, oldforge, carving, ironOre) | birch, fell, shard, forge, ukko, oldforge and carving drawn from scratch with the pack's palette; deadTree, darkPine, copperOre and ironOre derived from `Backgrounds/Tilesets/TilesetNature.png` (recoloured) |
| water.png | The black river's water, a 3x3 blob of 16px tiles | `Backgrounds/Tilesets/TilesetFloor.png` (the ice blob at column 0, row 21), recoloured dark |
| kota.png | The camp's kota (turf hut) | `Backgrounds/Tilesets/tileset_camp.png` (the tent at 64,0), recoloured as turf, snow added |
