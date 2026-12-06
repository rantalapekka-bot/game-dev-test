"""Generate the art that Ninja Adventure doesn't have, in the pack's style and palette.

Usage:  python tools/art/generate.py

Writes public/assets/generated/:
  board-gen.png   32x32 board pieces drawn here from scratch (bog, field, hill, runestone, grove, cairn)
  elk.png         Hiisi's elk: the pack's brown horse (side view), recoloured and given antlers
  elk-face.png    portrait made the same way from the pack's horse faceset
  elder-hut.png   Old Hilja's hut: the pack's thatched house, its roof joined straight to its door gable (a smaller hut)
  singing-stone.png  the village's singing stone, where the challengers come: drawn from scratch
  swan.png        the Swan of Tuonela, a black swan on the river of the dead, 2 frames side view: drawn from scratch
  swan-face.png   its portrait, framed like the pack's facesets: drawn from scratch
  pike.png        the Pike's Mother, an old pike, 2 frames side view: drawn from scratch
  pike-face.png   its portrait: drawn from scratch
and PROVENANCE.md, which says what each file is made from. Everything is deterministic (fixed seeds), so running
the script again gives identical files. Inputs are read from public/assets/ninja-adventure/ (see import-ninja.py).
"""
import random
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
PACK = REPO / 'public' / 'assets' / 'ninja-adventure'
OUT = REPO / 'public' / 'assets' / 'generated'
CELL = 32

# Colours from the pack's own Palette.png, so new art sits next to the originals.
P = {
    'outline': '#141b1b', 'white': '#ffffff', 'snow': '#f2eaf1', 'snowShade': '#d2c9c9', 'iceBlue': '#b8dce5',
    'water': '#2d697b', 'waterDeep': '#4a5270', 'waterLight': '#548789',
    'moss0': '#2b3631', 'moss1': '#3a4735', 'moss2': '#506548', 'reed0': '#816855', 'reed1': '#a8a129', 'reed2': '#d2b37d',
    'rock0': '#56634d', 'rock1': '#5f7160', 'rock2': '#8d977f', 'rock3': '#abc2bc', 'stoneDark': '#4e484a',
    'stone1': '#695953', 'stone2': '#8e7c73', 'stone3': '#b3957f',
    'wood0': '#7b473c', 'wood1': '#965746', 'wood2': '#a3754e', 'straw': '#d2b37d', 'strawDark': '#90775e',
    'gold': '#ffe18d', 'amber': '#f1c471', 'red': '#d14b34', 'redDark': '#965340',
    'elk0': '#3b3643', 'elk1': '#4e484a', 'elk2': '#695953', 'elk3': '#816855', 'antler': '#d2b37d', 'antlerDark': '#90775e',
    'eye': '#71ddee',
    'swan0': '#1d1c27', 'swan1': '#2c2a3b', 'swan2': '#45425a', 'swan3': '#625e7c',
}


def rgba(name: str, a: int = 255) -> tuple[int, int, int, int]:
    h = P[name].lstrip('#')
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
        """1px outline around every opaque area (the pack outlines its props this way)."""
        edge = [(x, y) for y in range(self.h) for x in range(self.w)
                if not self.filled(x, y) and any(self.filled(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for x, y in edge:
            self.put(x, y, c)

    def paste(self, other: 'Canvas', x: int, y: int) -> None:
        self.im.alpha_composite(other.im, (x, y))


# ---------------------------------------------------------------- board pieces (transparent, drawn over snow)

def bog(seed: int) -> Canvas:
    """Open bog: dark pools in the snow with sedge tufts poking through."""
    r = random.Random(seed)
    c = Canvas(CELL, CELL)
    pools = [(r.randint(7, 12), r.randint(8, 12), r.randint(5, 7), r.randint(3, 4)),
             (r.randint(19, 24), r.randint(18, 23), r.randint(5, 7), r.randint(3, 4))]
    for (x, y, rx, ry) in pools:
        c.ellipse(x, y, rx + 1, ry + 1, 'moss1')       # muddy rim
    for (x, y, rx, ry) in pools:
        c.ellipse(x, y, rx, ry, 'water')
        c.ellipse(x + 1, y + 1, rx - 2, ry - 1.5, 'waterDeep')
        c.rect(x - rx + 2, y - ry + 1, 3, 1, 'waterLight')
    tufts = 0
    while tufts < 7:
        x, y = r.randint(2, 29), r.randint(3, 29)
        if c.filled(x, y) or c.filled(x, y - 3):
            continue
        tufts += 1
        c.put(x, y, 'reed0'); c.put(x, y - 1, 'reed1'); c.put(x - 1, y - 2, 'reed2'); c.put(x + 1, y - 2, 'reed1')
        c.put(x, y - 3, 'reed2')
    return c


def field(seed: int, fence: bool) -> Canvas:
    """Snowed-over field: rows of stubble, sometimes a stretch of fence."""
    r = random.Random(seed)
    c = Canvas(CELL, CELL)
    for row in range(5, 31, 5):
        off = r.randint(0, 2)
        for x in range(1 + off, 31, 3):
            if r.random() < 0.85:
                c.put(x, row, 'strawDark'); c.put(x, row - 1, 'straw')
    if fence:
        f = Canvas(CELL, CELL)
        for x in (2, 15, 28):
            f.rect(x, 2, 2, 7, 'wood1'); f.rect(x, 2, 2, 1, 'snow')
        f.rect(2, 4, 28, 1, 'wood2'); f.rect(2, 7, 28, 1, 'wood0')
        f.outline()
        c.paste(f, 0, 0)
    return c


def hill(seed: int) -> Canvas:
    """A rocky knoll with a snow cap: a place to look out from."""
    r = random.Random(seed)
    c = Canvas(CELL, CELL)
    c.ellipse(16, 25, 15, 7, 'rock1')                 # broad base
    c.ellipse(r.randint(9, 11), 21, 7, 6, 'rock1')     # two humps
    c.ellipse(r.randint(20, 23), 22, 6, 5, 'rock1')
    c.ellipse(11, 21, 5, 4, 'rock2')                   # lit faces
    c.ellipse(21, 22, 4, 3, 'rock2')
    c.ellipse(19, 28, 10, 2, 'rock0')                  # shade at the foot
    for _ in range(4):                                  # cracks
        x, y = r.randint(6, 25), r.randint(22, 28)
        c.put(x, y, 'rock0'); c.put(x + 1, y + 1, 'rock0')
    c.ellipse(10, 17, 6, 2.5, 'white')                 # snow on the tops
    c.ellipse(21, 19, 5, 2, 'white')
    c.ellipse(11, 18, 4, 1.5, 'snow')
    c.outline()
    return c


def runestone() -> Canvas:
    """A standing stone with carved, faintly glowing runes."""
    c = Canvas(CELL, CELL)
    c.ellipse(16, 29, 9, 2.5, 'snowShade')             # snow drift at the foot
    for y in range(5, 29):
        half = 5 if y > 8 else 5 - (8 - y)
        c.rect(16 - half, y, half * 2, 1, 'stone2')
    c.rect(17, 7, 4, 21, 'stone1')                     # shaded side
    c.rect(11, 6, 3, 18, 'stone3')                     # lit edge
    c.rect(12, 4, 7, 2, 'white')                       # snow on top
    for (x, y) in ((14, 10), (15, 11), (16, 10), (15, 12), (15, 13),      # carved runes
                   (13, 16), (14, 16), (15, 16), (15, 17), (15, 18), (14, 19),
                   (17, 21), (16, 22), (15, 23), (17, 23)):
        c.put(x, y, 'gold')
    c.outline()
    return c


def grove() -> Canvas:
    """A sacred birch with an offering ribbon and a flat offering stone."""
    c = Canvas(CELL, CELL)
    for (x0, y0, dx) in ((15, 9, -1), (17, 7, 1), (15, 5, -1), (17, 12, 1)):  # bare branches
        for i in range(6):
            c.put(x0 + dx * i, y0 - i // 2, 'stoneDark')
    c.rect(14, 4, 4, 25, 'white')                      # trunk
    c.rect(17, 4, 1, 25, 'snowShade')
    for (x, y) in ((14, 8), (15, 8), (16, 13), (17, 13), (14, 18), (15, 18), (16, 23), (14, 26)):  # birch marks
        c.put(x, y, 'outline')
    c.rect(13, 15, 6, 2, 'red'); c.put(19, 17, 'red'); c.put(19, 18, 'redDark'); c.put(20, 19, 'red')  # ribbon
    c.ellipse(24, 27, 5, 2.5, 'stone2')                # offering stone
    c.rect(22, 25, 4, 1, 'white')
    c.put(24, 26, 'amber')
    c.outline()
    return c


def cairn() -> Canvas:
    """A burial cairn: piled stones, capped with snow."""
    c = Canvas(CELL, CELL)
    stones = [(9, 25, 6, 4), (22, 25, 6, 4), (16, 26, 6, 4), (12, 19, 5, 4), (20, 19, 5, 4), (16, 13, 5, 4)]
    for (x, y, rx, ry) in stones:
        c.ellipse(x, y, rx, ry, 'stone1')
        c.ellipse(x - 1, y - 1, rx - 2, ry - 1.5, 'stone2')
        c.put(int(x - rx / 2), int(y - ry / 2), 'stone3')
    c.ellipse(16, 11, 4, 2, 'white')
    c.ellipse(11, 17, 3, 1.5, 'white')
    c.outline()
    return c


def barrow() -> Canvas:
    """Antero Vipunen's barrow: a snowy mound with young trees growing on the sleeping giant, and a dark mouth."""
    c = Canvas(CELL, CELL)
    c.ellipse(16, 22, 15, 9, 'rock1')                  # the mound
    c.ellipse(13, 19, 10, 6, 'rock2')
    c.ellipse(15, 15, 9, 3, 'white')                   # snow on top
    c.ellipse(15, 16, 7, 2, 'snow')
    c.ellipse(16, 25, 5, 5, 'outline')                 # the mouth
    c.rect(11, 25, 11, 6, 'outline')
    for x, y in ((10, 24), (10, 27), (21, 24), (21, 27), (13, 21), (16, 20), (19, 21)):  # stones framing it
        c.rect(x, y, 2, 2, 'stone2')
        c.put(x, y, 'stone3')
    for x, top in ((8, 7), (22, 9), (26, 12)):          # birches growing on the giant
        c.rect(x, top, 1, 16 - top, 'snow')
        c.put(x, top + 3, 'outline')
        c.ellipse(x + 0.5, top + 1.5, 2.5, 2.5, 'moss2')
    c.outline()
    return c


# ---------------------------------------------------------------- derived: the elk

ELK_RECOLOUR = {  # the horse's colours -> a dark, smoky elk
    (0xd1, 0x4b, 0x34): 'elk2',    # coat
    (0x8f, 0x3e, 0x56): 'elk1',    # coat shade
    (0xcf, 0x73, 0x6d): 'elk3',    # coat highlight
    (0xf2, 0xad, 0x7d): 'stone2',  # muzzle
    (0xd7, 0x8b, 0x4a): 'stone3',  # muzzle highlight
    (0x5f, 0x71, 0x60): 'elk0',    # mane
}


def recolour(im: Image.Image) -> Image.Image:
    out = im.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            name = ELK_RECOLOUR.get((r, g, b))
            if a and name:
                px[x, y] = rgba(name)
    return out


ANTLER = [  # one palmate antler, base at the bottom left ('#' bone, '+' shade)
    '#.#.#',
    '#####',
    '.+##.',
    '..+..',
]


def antlers(c: Canvas, x: int, y: int, scale: int = 1, flip: bool = False) -> None:
    """Draw an antler whose base pixel sits at (x, y)."""
    h = len(ANTLER)
    for j, row in enumerate(ANTLER):
        for i, ch in enumerate(row):
            if ch == '.':
                continue
            dx = (len(row) - 1 - i) if flip else i
            c.rect(x + (dx - 2) * scale, y + (j - h + 1) * scale, scale, scale, 'antler' if ch == '#' else 'antlerDark')


def elk_sheet() -> Image.Image:
    src = Image.open(PACK / 'Actor/Animal/Horse/SpriteSheetBrownSide.png').convert('RGBA')
    fw, fh = src.width // 2, src.height
    out = Canvas(src.width, fh + 6)                   # taller, to fit the antlers
    for f in range(2):
        frame = Canvas(fw, fh + 6)
        frame.im.alpha_composite(recolour(src.crop((f * fw, 0, (f + 1) * fw, fh))), (0, 6))
        antlers(frame, fw - 7, 8)
        frame.outline()
        out.paste(frame, f * fw, 0)
    return out.im


def elk_face() -> Image.Image:
    src = Image.open(PACK / 'Actor/Animal/Horse/FacesetBrown.png').convert('RGBA')
    c = Canvas(src.width, src.height)
    c.im.alpha_composite(recolour(src), (0, 0))
    antlers(c, 9, 12, 2, flip=True)
    antlers(c, 27, 12, 2)
    return c.im


def elder_hut() -> Image.Image:
    """The pack's thatched house is built of stacked parts: the rope-tied roof (rows 112-160), a gable with a window
    (160-192) and a gable with the door (192-224). Leaving out the window gable gives a smaller hut."""
    house = Image.open(PACK / 'Backgrounds' / 'Tilesets' / 'TilesetHouse.png').convert('RGBA')
    x0, x1 = 400, 464
    roof = house.crop((x0, 112, x1, 160))
    door = house.crop((x0, 192, x1, 224))
    out = Image.new('RGBA', (x1 - x0, roof.height + door.height), (0, 0, 0, 0))
    out.alpha_composite(roof, (0, 0))
    out.alpha_composite(door, (0, roof.height))
    return out


def singing_stone() -> Canvas:
    """The singing stone at the edge of Väinölä, where each moon's challenger comes: a broad boulder, worn smooth,
    with old rings carved into it, glowing faintly, on a circle trodden in the snow."""
    c = Canvas(48, 40)
    c.ellipse(24, 34, 22, 5, 'snowShade')              # the trodden circle
    c.ellipse(24, 22, 17, 13, 'stone2')                # the boulder
    c.ellipse(29, 25, 12, 10, 'stone1')                # its shaded side
    c.ellipse(19, 18, 9, 8, 'stone2')
    c.ellipse(16, 15, 5, 4, 'stone3')                  # the lit edge
    c.ellipse(22, 11, 11, 3, 'white')                  # snow on top
    c.ellipse(23, 12, 8, 2, 'snow')
    for (x, y) in ((20, 19), (21, 18), (22, 18), (23, 18), (24, 19), (25, 20), (25, 21), (24, 22),   # a carved spiral
                   (23, 23), (22, 23), (21, 22), (20, 21), (22, 20), (23, 21),
                   (29, 25), (30, 24), (31, 25), (30, 26),                                           # and a small ring
                   (15, 25), (16, 26), (15, 27)):
        c.put(x, y, 'gold')
    for x, y in ((4, 33), (43, 32), (9, 37), (39, 37)):  # small stones around the circle
        c.rect(x, y, 3, 2, 'stone1')
        c.put(x, y, 'stone3')
    c.outline()
    return c


def swan_frame(wings_up: bool) -> Canvas:
    """The Swan of Tuonela (runo 14): black, gliding on the river of the dead, facing left. 26x22."""
    c = Canvas(26, 22)
    c.ellipse(15.5, 15.5, 8.5, 4, 'swan1')             # the body on the water
    c.ellipse(13, 16.5, 6, 2.5, 'swan0')               # its shaded underside
    for x, y in ((22, 12), (23, 11), (23, 12), (24, 10)):  # the raised tail
        c.put(x, y, 'swan1')
    if wings_up:                                        # wings half raised, as it sings
        c.ellipse(17, 10.5, 6, 4, 'swan2')
        for x, y in ((13, 7), (14, 6), (15, 6), (19, 7), (20, 6), (21, 6), (22, 7)):
            c.put(x, y, 'swan2')
        c.ellipse(16, 10, 3, 1.5, 'swan3')
    else:
        c.ellipse(17, 13, 6, 2.5, 'swan2')
        c.ellipse(16, 12.5, 3, 1, 'swan3')
    for y, x in ((14, 8), (13, 7), (12, 7), (11, 6), (10, 6), (9, 6), (8, 6), (7, 6), (6, 7), (5, 7)):  # the long neck
        c.rect(x, y, 2, 1, 'swan1')
    c.ellipse(7, 3.5, 2.5, 2, 'swan1')                 # the head
    c.put(6, 2, 'swan3')
    c.put(7, 3, 'red')                                 # a red eye
    for x, y in ((4, 3), (3, 4), (4, 4), (2, 5)):      # the red beak
        c.put(x, y, 'red')
    c.put(5, 3, 'redDark')
    c.outline()
    for x in (3, 4, 9, 10, 11, 19, 20, 21, 24):        # ripples on the black water
        c.put(x, 21, 'waterLight')
    return c


def swan_sheet() -> Image.Image:
    out = Canvas(52, 22)
    out.paste(swan_frame(False), 0, 0)
    out.paste(swan_frame(True), 26, 0)
    return out.im


def swan_face() -> Image.Image:
    """The head and neck at twice the size, on the dark ground the pack's facesets use."""
    head = swan_frame(False).im.crop((0, 0, 13, 19)).resize((26, 38), Image.NEAREST)
    c = Canvas(38, 38)
    c.rect(0, 0, 38, 38, 'outline')
    c.im.alpha_composite(head, (8, 2))
    return c.im


def pike_frame(flex: int) -> Canvas:
    """The Pike's Mother: a huge old pike, long and olive with pale spots, a flat toothy snout, the fins far back by
    the forked tail, facing left (the human, after the eighth playtest: the pack's fish "looks nothing like a pike").
    `flex` bends the tail up (-1) or down (1) and opens the jaw. 36x16."""
    c = Canvas(36, 16)
    c.ellipse(19, 8, 12.5, 3.6, 'moss2')               # the long body
    c.ellipse(19, 6.6, 11.5, 1.8, 'moss1')             # the dark back
    c.ellipse(17, 10, 10, 1.4, 'reed2')                # the pale belly
    c.rect(2, 6, 7, 3, 'moss2')                        # the long flat snout
    c.rect(2, 6, 6, 1, 'moss1')
    jaw = 10 if flex else 9
    c.rect(3, jaw, 6, 1, 'reed2')                      # the lower jaw, dropped when it lunges
    for x in (3, 5, 7):                                # teeth
        c.put(x, jaw - 1, 'white')
    c.put(9, 7, 'gold')                                # a cold yellow eye
    c.put(9, 6, 'outline')
    for i, x in enumerate(range(12, 30, 3)):           # pale spots along the flank
        c.put(x, 7 + i % 2, 'reed1')
        c.put(x + 1, 8 - i % 2, 'straw')
    for x, y in ((25, 4), (26, 3), (27, 3), (27, 4), (28, 4), (26, 4)):   # the dorsal fin, far back
        c.put(x, y, 'moss1')
    for x, y in ((25, 11), (26, 12), (27, 12), (26, 11), (27, 11)):      # the fin beneath it
        c.put(x, y, 'moss1')
    c.rect(12, 10, 2, 2, 'moss1')                      # a pectoral fin
    t = flex
    for x, y in ((31, 6), (32, 5), (33, 4), (34, 3), (33, 5), (34, 4), (35, 3)):   # the forked tail, upper lobe
        c.put(x, y + t, 'moss2')
    for x, y in ((31, 9), (32, 10), (33, 11), (34, 12), (33, 10), (34, 11), (35, 12)):  # lower lobe
        c.put(x, y + t, 'moss2')
    c.rect(30, 7 + t, 2, 2, 'moss2')
    c.outline()
    for x in (1, 2, 11, 12, 13, 22, 23, 33):           # ripples under the ice-hole water
        c.put(x, 15, 'waterLight')
    return c


def pike_sheet() -> Image.Image:
    out = Canvas(72, 16)
    out.paste(pike_frame(0), 0, 0)
    out.paste(pike_frame(1), 36, 0)
    return out.im


def pike_face() -> Image.Image:
    """The head at twice the size, on the dark ground the pack's facesets use."""
    head = pike_frame(1).im.crop((0, 2, 17, 14)).resize((34, 24), Image.NEAREST)
    c = Canvas(38, 38)
    c.rect(0, 0, 38, 38, 'outline')
    c.im.alpha_composite(head, (2, 7))
    return c.im


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    pieces = [('bog-a', bog(1)), ('bog-b', bog(2)), ('field-a', field(3, False)), ('field-b', field(4, True)),
              ('hill-a', hill(5)), ('hill-b', hill(6)), ('runestone', runestone()), ('grove', grove()), ('cairn', cairn()),
              ('barrow', barrow())]
    sheet = Canvas(CELL * len(pieces), CELL)
    for i, (_, p) in enumerate(pieces):
        sheet.paste(p, i * CELL, 0)
    sheet.im.save(OUT / 'board-gen.png')
    elk_sheet().save(OUT / 'elk.png')
    elk_face().save(OUT / 'elk-face.png')
    elder_hut().save(OUT / 'elder-hut.png')
    singing_stone().im.save(OUT / 'singing-stone.png')
    swan_sheet().save(OUT / 'swan.png')
    swan_face().save(OUT / 'swan-face.png')
    pike_sheet().save(OUT / 'pike.png')
    pike_face().save(OUT / 'pike-face.png')
    order = ', '.join(f'{i}: {n}' for i, (n, _) in enumerate(pieces))
    (OUT / 'PROVENANCE.md').write_text(f"""# Generated art

Made by `tools/art/generate.py` in this repository, in the style and palette of the Ninja Adventure pack (CC0).
Re-run the script to rebuild these files; it is deterministic.

| File | What it is | Made from |
|------|------------|-----------|
| board-gen.png | 32x32 board pieces, left to right ({order}) | Drawn from scratch by the script, using colours from the pack's Palette.png |
| elk.png | Hiisi's elk, 2 frames side view | Derived from `ninja-adventure/Actor/Animal/Horse/SpriteSheetBrownSide.png` (CC0): recoloured, antlers added |
| elk-face.png | Elk portrait | Derived from `ninja-adventure/Actor/Animal/Horse/FacesetBrown.png` (CC0): recoloured, antlers added |
| singing-stone.png | The village's singing stone | Drawn from scratch by the script, using colours from the pack's Palette.png |
| swan.png | The Swan of Tuonela, 2 frames side view | Drawn from scratch by the script, using colours from the pack's Palette.png |
| swan-face.png | Swan portrait | Drawn from scratch by the script, framed like the pack's facesets |
| pike.png | The Pike's Mother, 2 frames side view | Drawn from scratch by the script, using colours from the pack's Palette.png |
| pike-face.png | Pike portrait | Drawn from scratch by the script, framed like the pack's facesets |
| elder-hut.png | Old Hilja's hut in the village | Derived from `ninja-adventure/Backgrounds/Tilesets/TilesetHouse.png` (CC0): the thatched house's roof joined to its door gable, without the window gable between |
""", encoding='utf-8')
    print('Wrote', ', '.join(p.name for p in sorted(OUT.iterdir())))


if __name__ == '__main__':
    main()
