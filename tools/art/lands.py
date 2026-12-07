"""Generate the board art of the acts' own lands (v0.9): Tuonela's black river (Act II) and the Fells of Pohjola (Act III).

Usage:  python tools/art/lands.py

Writes public/assets/generated/lands/:
  lands.png   32x32 board pieces, left to right (see PIECES below)
  water.png   the black river: the pack's 3x3 ice blob (16px tiles) recoloured to dark, open water
  kota.png    the camp's kota (a turf hut), home on the map in Acts II and III: the pack's camp tent, recoloured as
              turf and birch bark, with snow on it
and PROVENANCE.md, which says what each file is made from. Deterministic (fixed seeds): running it again gives identical
files. Inputs are read from public/assets/ninja-adventure/ and are never changed (see import-ninja.py).
"""
import math
import random
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
PACK = REPO / 'public' / 'assets' / 'ninja-adventure'
OUT = REPO / 'public' / 'assets' / 'generated' / 'lands'
CELL = 32

# Colours from the pack's own Palette.png (as generate.py), plus a few darker ones for the river of the dead.
P = {
    'outline': '#141b1b', 'white': '#ffffff', 'snow': '#f2eaf1', 'snowShade': '#d2c9c9', 'iceBlue': '#b8dce5',
    'rock0': '#56634d', 'rock1': '#5f7160', 'rock2': '#8d977f', 'rock3': '#abc2bc', 'stoneDark': '#4e484a',
    'stone1': '#695953', 'stone2': '#8e7c73', 'stone3': '#b3957f',
    'wood0': '#7b473c', 'wood1': '#965746', 'wood2': '#a3754e', 'straw': '#d2b37d', 'strawDark': '#90775e',
    'gold': '#ffe18d', 'amber': '#f1c471', 'red': '#d14b34', 'ember': '#e8763a',
    'birch': '#e8e2d6', 'birchDark': '#3b3643', 'leaf0': '#a07a3c', 'leaf1': '#c9a256',
    'verd0': '#2f6b5e', 'verd1': '#4fa38f', 'verd2': '#8fd4bd', 'copper': '#b8733e',
    'sky0': '#6c7aa8', 'sky1': '#b9c6ea', 'glow': '#f3e3a0',
}

# The pieces of lands.png, in order (the game reads the same order in src/game/landArt.ts).
PIECES = ['birchA', 'birchB', 'deadTree', 'darkPine', 'fellA', 'fellB', 'copperOre', 'shard', 'forge', 'ukko', 'oldforge', 'carving',
          'ironOre']


def rgba(name: str, a: int = 255) -> tuple[int, int, int, int]:
    """A palette colour by name, or a '#rrggbb' given directly."""
    h = (name if name.startswith('#') else P[name]).lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


class Canvas:
    def __init__(self, w: int, h: int):
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        self.px = self.im.load()
        self.w, self.h = w, h

    def put(self, x: int, y: int, c: str) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = rgba(c)

    def rect(self, x: int, y: int, w: int, h: int, c: str) -> None:
        for j in range(h):
            for i in range(w):
                self.put(x + i, y + j, c)

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, c: str) -> None:
        for y in range(self.h):
            for x in range(self.w):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1:
                    self.put(x, y, c)

    def filled(self, x: int, y: int) -> bool:
        return 0 <= x < self.w and 0 <= y < self.h and self.px[x, y][3] > 0

    def outline(self, c: str = 'outline') -> None:
        edge = [(x, y) for y in range(self.h) for x in range(self.w)
                if not self.filled(x, y) and any(self.filled(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for x, y in edge:
            self.put(x, y, c)


def recolour(im: Image.Image, fn) -> Image.Image:
    """Apply fn(r, g, b) -> (r, g, b) to every opaque pixel."""
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a:
                px[x, y] = (*fn(r, g, b), a)
    return out


def lum(r: int, g: int, b: int) -> float:
    return (0.3 * r + 0.59 * g + 0.11 * b) / 255


def ramp(t: float, stops: list[str]) -> tuple[int, int, int]:
    """Map 0..1 onto a list of palette colours (a posterised gradient, keeping the pixel art's flat shading)."""
    i = min(len(stops) - 1, int(t * len(stops)))
    return rgba(stops[i])[:3]


# ---------------------------------------------------------------- the fells

def birch(seed: int) -> Canvas:
    """Birch scrub of the fell valleys: a few thin white stems with black marks, autumn-yellow leaves and snow."""
    r = random.Random(seed)
    c = Canvas(CELL, CELL)
    for i in range(3):
        x = 7 + i * 8 + r.randint(-2, 2)
        top = r.randint(6, 12)
        for y in range(top, 29):
            c.put(x, y, 'birch')
            if r.random() < 0.2:
                c.put(x, y, 'birchDark')
        for _ in range(4):  # crowns: a few leaf clumps
            cx, cy = x + r.randint(-4, 4), top + r.randint(-2, 5)
            c.ellipse(cx, cy, 3, 2.2, r.choice(['leaf0', 'leaf1']))
        c.rect(x - 2, top - 1, 4, 1, 'snow')
    c.outline()
    c.ellipse(16, 29, 12, 2, 'snowShade')
    return c


def fell(seed: int) -> Canvas:
    """A bare fell side: a broad grey stone hump, wind-scoured, under a heavy cap of snow."""
    r = random.Random(seed)
    c = Canvas(CELL, CELL)
    c.ellipse(16, 24, 15, 8, 'stone1')
    c.ellipse(r.randint(11, 14), 19, 9, 7, 'stone1')
    c.ellipse(r.randint(19, 22), 21, 7, 6, 'stone2')
    c.ellipse(19, 29, 11, 2, 'stoneDark')
    for _ in range(5):
        x, y = r.randint(6, 25), r.randint(21, 28)
        c.put(x, y, 'stoneDark'); c.put(x + 1, y + 1, 'stoneDark')
    c.ellipse(13, 15, 8, 3.5, 'white')
    c.ellipse(21, 18, 5, 2.5, 'snow')
    c.ellipse(7, 22, 3, 1.5, 'snow')
    c.outline()
    return c


def copper_ore() -> Image.Image:
    """Copper ore in a fell side: the pack's spotted ore rock, its spots turned verdigris green (act3.md: "copper ore
    shows green in the fell sides"), with snow on top."""

    def green(r: int, g: int, b: int) -> tuple[int, int, int]:
        if r > g + 30 and r > b + 30:  # the warm spots
            return ramp(lum(r, g, b), ['verd0', 'verd1', 'verd2'])
        return (r, g, b)

    return ore_rock(green)


# The pack ore rock's greenish stone, as the fells' own grey-brown stone (for the iron ore, so it reads apart from copper).
FELL_STONE = {(95, 113, 96): 'stone1', (141, 151, 127): 'stone2'}


def iron_ore() -> Image.Image:
    """Iron ore in a fell side (Act III's iron, as there is no bog on the fells): the same ore rock, as the fells' grey
    stone with rust-red stains, so it reads apart from the green copper ore, with snow on top."""

    def rust(r: int, g: int, b: int) -> tuple[int, int, int]:
        if r > g + 30 and r > b + 30:  # the warm spots
            return ramp(lum(r, g, b), ['wood0', 'red', 'ember'])
        if (r, g, b) in FELL_STONE:
            return rgba(FELL_STONE[(r, g, b)])[:3]
        return (r, g, b)

    return ore_rock(rust)


def ore_rock(fn) -> Image.Image:
    """The pack's spotted ore rock, recoloured by fn(r, g, b), with a cap of snow."""
    src = Image.open(PACK / 'Backgrounds' / 'Tilesets' / 'TilesetNature.png').convert('RGBA').crop((112, 224, 144, 256))
    im = recolour(src, fn)
    snow = Canvas(CELL, CELL)
    snow.ellipse(15, 8, 7, 2.2, 'snow')
    out = Image.new('RGBA', (CELL, CELL))
    out.alpha_composite(im)
    px = out.load()
    for y in range(CELL):
        for x in range(CELL):
            if snow.px[x, y][3] and px[x, y][3]:
                px[x, y] = snow.px[x, y]
    return out


# ---------------------------------------------------------------- the black river

def dead_tree() -> Image.Image:
    """A dead tree by the river of the dead: the pack's bare tree, drained to cold grey."""
    src = Image.open(PACK / 'Backgrounds' / 'Tilesets' / 'TilesetNature.png').convert('RGBA').crop((64, 0, 96, 32))
    return recolour(src, lambda r, g, b: ramp(lum(r, g, b), ['outline', 'stoneDark', 'stone1', 'stone2']))


def dark_pine() -> Image.Image:
    """A dark spruce of Tuonela's shore: the pack's snowy pine, its green taken down to near black."""
    src = Image.open(PACK / 'Backgrounds' / 'Tilesets' / 'TilesetNature.png').convert('RGBA').crop((128, 0, 160, 32))

    def dark(r: int, g: int, b: int) -> tuple[int, int, int]:
        if g > r and g > b:  # needles
            return ramp(lum(r, g, b), ['outline', '#1f3330', '#2b4540', '#3b5a52'])
        if lum(r, g, b) > 0.7:  # the snow on it, greyed in the gloom
            return ramp(lum(r, g, b) - 0.7, ['#6f7890', '#8a93a8', '#a3abbd'])
        return ramp(lum(r, g, b), ['outline', '#2b2226', '#3b3036'])  # the trunk

    return recolour(src, dark)


def water() -> Image.Image:
    """The black river: the pack's ice blob (3x3 tiles of 16px at column 0, row 21), recoloured to dark water."""
    src = Image.open(PACK / 'Backgrounds' / 'Tilesets' / 'TilesetFloor.png').convert('RGBA').crop((0, 21 * 16, 48, 24 * 16))
    return recolour(src, lambda r, g, b: ramp(lum(r, g, b), ['#05070c', '#0c1119', '#151c28', '#24303f', '#3a4a5c']))


# ---------------------------------------------------------------- home: the kota

def kota() -> Image.Image:
    """A kota, the turf hut of the camps: the pack's camp tent (tileset_camp.png, 48x48 at 64,0) recoloured as
    turf and birch bark, with snow along the ridge."""
    src = Image.open(PACK / 'Backgrounds' / 'Tilesets' / 'tileset_camp.png').convert('RGBA').crop((64, 0, 112, 48))

    def turf(r: int, g: int, b: int) -> tuple[int, int, int]:
        t = lum(r, g, b)
        if t < 0.22:  # the door and outlines stay dark
            return (r, g, b)
        return ramp(t, ['#3b3643', '#4e4a3a', '#5f5a40', '#7a6a48', '#8f7b55'])

    im = recolour(src, turf)
    px = im.load()
    # Snow on the upper slopes: the first opaque pixels from the top of each column.
    for x in range(im.width):
        depth = 0
        for y in range(im.height):
            if px[x, y][3] and lum(*px[x, y][:3]) > 0.15:
                px[x, y] = rgba('snow') if depth < 2 else px[x, y]
                depth += 1
                if depth >= 2:
                    break
    return im


# ---------------------------------------------------------------- Act III's sites

def shard() -> Canvas:
    """A shard of the Sampo, the bright mill of many colours (runo 10), frozen into the snow and glowing."""
    c = Canvas(CELL, CELL)
    c.ellipse(16, 24, 9, 3, 'iceBlue')
    pts = [(16, 9), (21, 17), (18, 25), (13, 24), (11, 16)]
    for y in range(CELL):
        for x in range(CELL):
            inside = True
            for i in range(len(pts)):
                (x1, y1), (x2, y2) = pts[i], pts[(i + 1) % len(pts)]
                if (x2 - x1) * (y + 0.5 - y1) - (y2 - y1) * (x + 0.5 - x1) < 0:
                    inside = False
                    break
            if inside:
                c.put(x, y, 'gold' if (x + y) % 5 else 'amber')
    for x, y, col in [(15, 13, 'white'), (16, 14, 'white'), (17, 19, 'verd2'), (14, 20, 'red'), (18, 15, 'sky1')]:
        c.put(x, y, col)
    c.outline()
    return c


def forge() -> Canvas:
    """Ilmarinen's forge on the fell: a stone hearth with a bellows and an anvil, the fire up."""
    c = Canvas(CELL, CELL)
    c.rect(4, 14, 14, 12, 'stone1')
    c.rect(5, 15, 12, 3, 'stone2')
    c.rect(7, 19, 8, 5, 'outline')
    c.rect(8, 20, 6, 4, 'ember')
    c.rect(10, 20, 2, 3, 'gold')
    c.rect(12, 6, 4, 9, 'stoneDark')  # chimney
    c.rect(19, 19, 9, 3, 'stoneDark')  # anvil
    c.rect(22, 22, 3, 4, 'stoneDark')
    c.rect(20, 26, 7, 1, 'stoneDark')
    c.rect(1, 20, 4, 5, 'wood1')  # bellows
    c.rect(4, 13, 14, 1, 'snow')
    c.outline()
    return c


def ukko() -> Canvas:
    """Ukko's offering stone: a tall dark stone split by lightning, with a hollow for offerings."""
    c = Canvas(CELL, CELL)
    c.ellipse(16, 18, 8, 11, 'stoneDark')
    c.ellipse(14, 16, 5, 8, 'stone1')
    for i, (x, y) in enumerate([(17, 7), (16, 9), (17, 11), (15, 13), (16, 15), (14, 17)]):
        c.put(x, y, 'gold'); c.put(x + 1, y, 'amber' if i % 2 else 'gold')
    c.ellipse(16, 27, 5, 2, 'stone2')  # the hollow
    c.rect(14, 26, 4, 1, 'outline')
    c.ellipse(15, 8, 5, 2, 'snow')
    c.outline()
    return c


def oldforge() -> Canvas:
    """The old forge where the Sampo was made: a cold, tumbled ring of stones, half under snow, a rusted hammer."""
    c = Canvas(CELL, CELL)
    r = random.Random(10)
    for i in range(9):
        a = i / 9 * 6.283
        x, y = 16 + math.cos(a) * 10, 19 + math.sin(a) * 6
        c.ellipse(x, y, r.uniform(2.5, 3.5), r.uniform(2, 2.8), r.choice(['stone1', 'stone2', 'stoneDark']))
    c.ellipse(16, 19, 6, 3.5, 'outline')
    c.ellipse(16, 19, 5, 2.5, '#2c2a3b')
    c.rect(12, 18, 7, 2, 'copper')  # the hammer
    c.rect(18, 16, 3, 5, 'stoneDark')
    c.ellipse(9, 14, 4, 1.5, 'snow')
    c.ellipse(23, 15, 3, 1.5, 'snow')
    c.outline()
    return c


def carving() -> Canvas:
    """An ancient rock carving (a legendary word): a flat grey rock with red-ochre figures, like Finland's
    rock paintings: an elk, a figure with raised arms, a boat."""
    c = Canvas(CELL, CELL)
    c.ellipse(16, 18, 14, 10, 'rock1')
    c.ellipse(14, 16, 11, 7, 'rock2')
    ochre = 'red'
    for x, y in [(8, 13), (9, 13), (10, 13), (11, 13), (8, 14), (11, 14), (7, 12), (12, 12), (12, 11)]:  # elk
        c.put(x, y, ochre)
    for x, y in [(17, 11), (17, 12), (17, 13), (16, 14), (18, 14), (15, 10), (19, 10), (17, 10)]:  # arms raised
        c.put(x, y, ochre)
    for x in range(9, 20):  # boat
        c.put(x, 20, ochre)
    for x, y in [(8, 19), (20, 19), (12, 19), (15, 19), (18, 19)]:
        c.put(x, y, ochre)
    c.ellipse(20, 10, 4, 1.5, 'snow')
    c.outline()
    return c


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    made = {
        'birchA': birch(1).im, 'birchB': birch(2).im, 'deadTree': dead_tree(), 'darkPine': dark_pine(),
        'fellA': fell(3).im, 'fellB': fell(4).im, 'copperOre': copper_ore(), 'shard': shard().im, 'forge': forge().im,
        'ukko': ukko().im, 'oldforge': oldforge().im, 'carving': carving().im, 'ironOre': iron_ore(),
    }
    sheet = Image.new('RGBA', (CELL * len(PIECES), CELL))
    for i, name in enumerate(PIECES):
        sheet.alpha_composite(made[name], (i * CELL, 0))
    sheet.save(OUT / 'lands.png')
    water().save(OUT / 'water.png')
    kota().save(OUT / 'kota.png')
    (OUT / 'PROVENANCE.md').write_text(f"""# Provenance of generated/lands/

Made by `tools/art/lands.py` (deterministic: re-run it to rebuild these files). All inputs are CC0 files from the
Ninja Adventure pack (Pixel-boy and AAA) in `public/assets/ninja-adventure/`, which are never changed.

| File | What it is | Made from |
|------|------------|-----------|
| lands.png | 32x32 board pieces, left to right ({', '.join(PIECES)}) | birch, fell, shard, forge, ukko, oldforge and carving drawn from scratch with the pack's palette; deadTree, darkPine, copperOre and ironOre derived from `Backgrounds/Tilesets/TilesetNature.png` (recoloured) |
| water.png | The black river's water, a 3x3 blob of 16px tiles | `Backgrounds/Tilesets/TilesetFloor.png` (the ice blob at column 0, row 21), recoloured dark |
| kota.png | The camp's kota (turf hut) | `Backgrounds/Tilesets/tileset_camp.png` (the tent at 64,0), recoloured as turf, snow added |
""", encoding='utf-8')
    print('Wrote', ', '.join(p.name for p in sorted(OUT.iterdir())))


if __name__ == '__main__':
    main()
