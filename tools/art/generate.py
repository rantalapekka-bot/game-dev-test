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
  kullervo, otso, hornet, markahattu, pohjola-master, kivutar, louhi, louhi-eagle (.png and -face.png)
                  Act III's challengers and Louhi's two forms, derived from pack characters or drawn from scratch
  ilmarinen-face.png  Ilmarinen's portrait, derived from the pack's Monk
  axe-in-hand, slash, arrow, para, bone-archer, sorcerer, binding-orb, eyrie (.png)
                  v0.10's combat: the apprentice's axe and swing, the new foes, their missiles and the eagle's eyrie
and PROVENANCE.md, which says what each file is made from. Everything is deterministic (fixed seeds), so running
the script again gives identical files. Inputs are read from public/assets/ninja-adventure/ (see import-ninja.py).
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw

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
    """A colour by its name in P, or a '#rrggbb' straight from the pack's palette."""
    h = (P[name] if name in P else name).lstrip('#')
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

    def paste_image(self, im: Image.Image, x: int, y: int) -> None:
        """Paste an image, clipped to the canvas (alpha_composite refuses negative offsets)."""
        layer = Image.new('RGBA', (self.w, self.h), (0, 0, 0, 0))
        layer.paste(im, (x, y))
        self.im.alpha_composite(layer)

    def line(self, pts: list[tuple[int, int]], c: str) -> None:
        """A 1px line through the points, stepping one pixel at a time."""
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(abs(x1 - x0), abs(y1 - y0), 1)
            for i in range(n + 1):
                self.put(round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n), c)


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


# ---------------------------------------------------------------- v0.9: Act III's challengers, Louhi and Ilmarinen
# Duel sprites face left (towards Hiillos), with their frames side by side. Portraits are 38x38 like the pack's facesets.

CHAR = 'Actor/Character/'


def pack(rel: str) -> Image.Image:
    return Image.open(PACK / rel).convert('RGBA')


def remap(im: Image.Image, mapping: dict[str, str], rows: tuple[int, int] | None = None) -> Image.Image:
    """Swap the pack's colours ('#rrggbb' keys) for others (palette names or '#rrggbb'), optionally only in
    rows y0..y1-1 (some sheets use one colour for two things, like a straw hat and the face under it)."""
    table = {tuple(int(k.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)): rgba(v) for k, v in mapping.items()}
    out = im.copy()
    px = out.load()
    y0, y1 = rows if rows else (0, out.height)
    for y in range(max(0, y0), min(out.height, y1)):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in table:
                px[x, y] = table[(r, g, b)]
    return out


def cell(sheet: Image.Image, col: int, row: int, w: int = 16, h: int = 16) -> Image.Image:
    return sheet.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))


def strip(frames: list[Canvas]) -> Image.Image:
    """Frames side by side: the layout FOE_SPRITES reads when it has no `col`."""
    out = Canvas(frames[0].w * len(frames), frames[0].h)
    for i, f in enumerate(frames):
        out.paste(f, i * f.w, 0)
    return out.im


def portrait(src: Canvas, box: tuple[int, int, int, int], x: int, y: int, scale: int = 2) -> Image.Image:
    """Part of a drawn sprite, scaled up on the dark ground the pack's facesets use (like the swan's and the pike's)."""
    part = src.im.crop(box)
    part = part.resize((part.width * scale, part.height * scale), Image.NEAREST)
    c = Canvas(38, 38)
    c.rect(0, 0, 38, 38, 'outline')
    c.paste_image(part, x, y)
    return c.im


# Kullervo (runos 31-36): the pack's grim, dark-haired Villager2, his skin lightened to the pack's usual tones, with
# the pack's plain sword held upright in front of him.
KULLERVO = {'#d14b34': '#ef914f', '#8f3e56': '#d14b34'}


def armed(src: Image.Image, weapon: Image.Image, wy: int, rows: int = 4) -> Image.Image:
    """A character sheet's left-facing walk (column 2) with a weapon held upright at the waist, 22x24 frames."""
    frames = []
    for row in range(rows):
        c = Canvas(22, 24)
        c.paste_image(cell(src, 2, row), 5, 8)
        c.paste_image(weapon, 1, wy)
        frames.append(c)
    return strip(frames)


def kullervo_sheet() -> Image.Image:
    return armed(remap(pack(CHAR + 'Villager2/SpriteSheet.png'), KULLERVO), pack('Items/WeaponCharacter/Sword2/Sprite.png'), 10)


def kullervo_face() -> Image.Image:
    return remap(pack(CHAR + 'Villager2/Faceset.png'), KULLERVO)


# Märkähattu, the wet-hat (runo 14): the pack's Samurai, whose broad hat hides his eyes. The straw hat becomes soaked
# grey felt with a wet sheen, the red coat a herdsman's rags, water drips from the brim, and he leans on a herding stick.
MARKA_HAT = {'#ffcba9': '#8e7c73', '#f2ad7d': '#695953', '#ef914f': '#4e484a', '#d14b34': '#3b3643'}
MARKA_COAT = {'#e0394c': '#816855', '#8f3e56': '#543c52', '#d14b34': '#695953'}
WET = '#79b8ce'
DROP = '#b8dce5'


def wet_sheen(c: Canvas, pts: list[tuple[int, int]]) -> None:
    for x, y in pts:
        if c.filled(x, y) and c.px[x, y][:3] != rgba('outline')[:3]:
            c.put(x, y, WET)


def markahattu_sheet() -> Image.Image:
    src = pack(CHAR + 'Samurai/SpriteSheet.png')
    stick = pack('Items/WeaponCharacter/Stick/Sprite.png')
    frames = []
    for row in range(4):
        f = remap(remap(cell(src, 2, row), MARKA_HAT, (0, 10)), MARKA_COAT, (10, 16))
        c = Canvas(20, 20)
        c.paste_image(stick, 2, 4)
        c.paste_image(f, 4, 1)
        wet_sheen(c, [(9, 3), (10, 3), (12, 4), (7, 5), (16, 6)])
        for k, x in enumerate((4, 19, 5, 18)):            # drops falling from the brim
            y = 11 + (row * 2 + k * 3) % 8
            c.put(x, y, DROP)
            c.put(x, y + 1, WET)
        frames.append(c)
    return strip(frames)


def markahattu_face() -> Image.Image:
    c = Canvas(38, 38)
    c.paste_image(remap(remap(pack(CHAR + 'Samurai/Faceset.png'), MARKA_HAT, (0, 16)), MARKA_COAT, (26, 38)), 0, 0)
    wet_sheen(c, [(15, 7), (16, 7), (17, 8), (20, 6), (12, 11), (24, 12), (8, 14)])
    for x, y in ((3, 18), (3, 21), (34, 17), (33, 22), (34, 27)):   # drops off the brim
        c.put(x, y, DROP)
        c.put(x, y + 1, WET)
    return c.im


# The Master of Pohjola (runo 27): the pack's Sultan, a dark-bearded lord. His tall hat becomes grey fur, his gem
# copper and his green robe the verdigris of Pohjola, and he holds the pack's broad sword, longer than other men's.
MASTER_HAT = {'#4e484a': '#8e7c73', '#3b3643': '#695953'}
MASTER = {'#56864c': '#548789', '#a8a129': '#d78b4a', '#548789': '#2d697b', '#d14b34': '#ef914f', '#8f3e56': '#d14b34'}


def fur(im: Image.Image, base: str, flecks: list[tuple[int, int, str]]) -> Image.Image:
    """Fleck a plain colour with fur: each (x, y, colour) is painted only where the image is `base`."""
    out = im.copy()
    px = out.load()
    for x, y, col in flecks:
        if px[x, y][:3] == rgba(base)[:3]:
            px[x, y] = rgba(col)
    return out


def master_sheet() -> Image.Image:
    src = remap(pack(CHAR + 'Sultan/SpriteSheet.png'), MASTER)
    src = remap(src, MASTER_HAT, (0, 7))
    return armed(src, pack('Items/WeaponCharacter/BigSword/Sprite.png'), 8)


def master_face() -> Image.Image:
    face = remap(remap(pack(CHAR + 'Sultan/Faceset.png'), MASTER), MASTER_HAT, (0, 17))
    r = random.Random(27)
    return fur(face, '#8e7c73', [(r.randint(4, 34), r.randint(2, 16), r.choice(('#695953', '#b3957f'))) for _ in range(70)])


# Kivutar of Kipuvuori (runo 45): the pack's SorcererBlack made pale and ashen, in a dark plum robe, behind a copper
# cauldron drawn here, its pains steaming up violet.
KIVUTAR = {'#e0394c': '#abc2bc', '#8f3e56': '#5f7160', '#5f7160': '#543c52', '#4e484a': '#3b3643',
           '#f2ad7d': '#f2eaf1', '#cf736d': '#d3a2c0'}


def cauldron(c: Canvas, x: int, y: int, t: int) -> None:
    """A copper cauldron on three short legs, its pains steaming up violet (frame t). 14x22, top-left at (x, y)."""
    pot = Canvas(14, 22)
    pot.ellipse(7, 15, 6, 4.5, '#a3754e')                # the round copper body
    pot.ellipse(6, 14, 4, 3, '#f38c4c')
    pot.rect(4, 13, 2, 1, '#ffad5d')                      # a gleam
    pot.rect(0, 10, 14, 2, '#965340')                     # the rim
    pot.rect(1, 10, 12, 1, '#a5608b')                     # the brew
    for lx in (2, 7, 11):                                 # legs
        pot.rect(lx, 19, 1, 2, '#965340')
    pot.outline()
    for k in range(3):                                    # the steam, rising and drifting
        sy = 8 - ((t * 2 + k * 3) % 8)
        sx = 3 + k * 4 + (1 if (t + k) % 2 else 0)
        pot.rect(sx, sy, 2, 1, '#a5608b')
        pot.put(sx, sy - 1, '#d3a2c0')
    c.paste(pot, x, y)


def kivutar_sheet() -> Image.Image:
    src = remap(pack(CHAR + 'SorcererBlack/SpriteSheet.png'), KIVUTAR)
    frames = []
    for row in range(4):
        c = Canvas(28, 22)
        c.paste_image(cell(src, 2, row), 12, 5)
        cauldron(c, 0, 0, row)
        frames.append(c)
    return strip(frames)


def kivutar_face() -> Image.Image:
    return remap(pack(CHAR + 'SorcererBlack/Faceset.png'), KIVUTAR)


# Otso, the bear (runo 46): drawn here, a big brown bear walking on all fours with the shoulder hump that tells a bear
# at a glance. The pack's own bear is a small round cartoon, so only its portrait is used, browned to match. 44x28.
BEAR = {'base': '#9c6546', 'shade': '#965340', 'dark': '#543c52', 'light': '#a3754e', 'lighter': '#bd7959', 'muzzle': '#c8966b'}


def bear_frame(step: int) -> Canvas:
    b = BEAR
    c = Canvas(44, 28)
    bob = step
    far = '#7b473c'
    # The far legs, darker, behind the body.
    for lx in ((17, 30) if step == 0 else (13, 34)):
        c.rect(lx, 18, 5, 8, far)
        c.rect(lx - 1, 25, 6, 2, far)
    c.ellipse(26, 15, 14, 8, b['base'])                  # the body
    c.ellipse(35, 14, 6.5, 7.5, b['base'])               # the rump
    c.ellipse(19, 9.5 + bob * 0.5, 7.5, 5, b['base'])    # the shoulder hump
    c.ellipse(26, 20, 12, 3, b['shade'])                 # the belly in shadow
    c.ellipse(22, 8 + bob * 0.5, 7, 2, b['light'])       # light along the back
    c.ellipse(34, 9, 4, 1.5, b['light'])
    for x, y in ((14, 12), (17, 14), (22, 13), (28, 11), (31, 15), (36, 12), (25, 17)):   # tufts in the fur
        c.put(x, y, b['lighter'] if y < 14 else b['shade'])
        c.put(x + 1, y + 1, b['shade'])
    # The near legs, thick, with pale claws.
    for lx in ((13, 33) if step == 0 else (17, 29)):
        c.rect(lx, 19, 5, 7, b['base'])
        c.rect(lx + 3, 20, 2, 6, b['shade'])
        c.rect(lx - 1, 25, 6, 2, b['shade'])
        for k in range(3):
            c.put(lx - 1 + k * 2, 27, '#f2eaf1')
    c.put(42, 11, b['shade'])                            # a stub of a tail
    hy = 13 + bob                                        # the head, low and forward
    c.ellipse(9, hy, 6.5, 5, b['base'])
    c.ellipse(4, hy + 2, 4, 2.6, b['muzzle'])             # the long muzzle
    c.rect(0, hy + 1, 2, 2, 'outline')                    # the nose
    c.ellipse(11.5, hy - 5, 2.2, 2.2, b['base'])         # the round ear
    c.put(11, hy - 5, b['dark'])
    c.put(7, hy - 1, 'outline')                           # a small dark eye
    c.put(6, hy - 2, b['dark'])                           # the brow
    c.put(8, hy - 2, b['dark'])
    c.rect(3, hy + 4, 4, 1, b['shade'])                   # the jaw line
    c.outline()
    return c


def bear_sheet() -> Image.Image:
    return strip([bear_frame(0), bear_frame(1)])


def bear_face() -> Image.Image:
    return remap(pack('Actor/Monster/Bear/Faceset.png'), {'#d14b34': BEAR['base'], '#8f3e56': BEAR['shade'], '#f2ad7d': BEAR['muzzle']})


# Hiisi's hornet (runo 9, the Origin of Iron): drawn here, side view facing left. A big wasp: dark red-brown head and
# thorax, a huge dark eye, a yellow abdomen banded black with the sting at its tip, glassy wings. 34x26.
def hornet_frame(up: bool) -> Canvas:
    c = Canvas(34, 26)
    dy = 0 if up else 1
    wing = Canvas(34, 26)                                # the wings first, so the body sits over their roots
    if up:
        wing.ellipse(19, 5, 8, 3.2, '#b8dce5')
        wing.ellipse(23, 7, 7, 2.5, '#e3f1f5')
        wing.line([(14, 9), (20, 4), (26, 4)], WET)
    else:
        wing.ellipse(23, 9 + dy, 9, 2.6, '#b8dce5')
        wing.ellipse(26, 11 + dy, 7, 2, '#e3f1f5')
        wing.line([(15, 10 + dy), (24, 8 + dy), (31, 9 + dy)], WET)
    wing.outline()
    c.paste(wing, 0, 0)
    for pts in (((12, 17 + dy), (10, 20 + dy), (11, 23 + dy)), ((14, 18 + dy), (14, 21 + dy), (15, 24 + dy)),
                ((16, 17 + dy), (18, 20 + dy), (20, 22 + dy))):   # three dangling legs
        c.line(list(pts), '#965340')
    # The abdomen: long, tapering and tilted down, banded black on yellow, with the sting at its tip.
    for x in range(16, 34):
        t = (x + 0.5 - 25) / 9
        if abs(t) > 1:
            continue
        hh = 4.8 * (1 - t * t) ** 0.5 * (1 - 0.35 * max(0.0, t))
        cy = 15.5 + dy + t * 2
        for y in range(c.h):
            if abs(y + 0.5 - cy) <= hh:
                band = x > 18 and (x - 18) % 5 in (0, 1)
                c.put(x, y, '#3b3643' if band else ('#ffe18d' if y + 0.5 < cy - 1 else '#f1c471'))
    c.line([(33, 18 + dy), (34, 19 + dy)], 'outline')
    c.rect(17, 13 + dy, 2, 2, '#543c52')                 # the narrow waist
    c.ellipse(13, 13 + dy, 4.5, 4.5, '#965340')          # the thorax
    c.ellipse(12, 11.5 + dy, 2.5, 2, '#bd7959')
    c.put(15, 14 + dy, '#f1c471')
    c.ellipse(6, 13 + dy, 4, 4.5, '#965340')             # the head
    c.ellipse(6.5, 11.5 + dy, 2.5, 3, '#3b3643')         # the great compound eye
    c.put(6, 10 + dy, '#e0394c')
    c.rect(2, 14 + dy, 3, 3, '#f1c471')                  # the yellow face
    c.put(1, 17 + dy, '#965340')                         # mandibles
    c.put(2, 18 + dy, '#965340')
    c.line([(5, 9 + dy), (3, 6 + dy), (1, 5 + dy)], '#3b3643')    # antennae
    c.line([(7, 9 + dy), (6, 5 + dy), (4, 3 + dy)], '#3b3643')
    c.outline()
    return c


def hornet_sheet() -> Image.Image:
    return strip([hornet_frame(True), hornet_frame(False)])


def hornet_face() -> Image.Image:
    """The whole hornet at its own size: a close-up of the head alone doesn't say wasp."""
    return portrait(hornet_frame(True), (0, 0, 34, 26), 2, 6, 1)


# Louhi, the Mistress of Pohjola: the head of the pack's OldWoman (her hair made iron grey) on a tall body drawn here,
# a long robe of dark furs with a pale fur collar and a copper clasp, leaning on the pack's stick. 18x30.
LOUHI = {'#d3a2c0': '#abc2bc', '#a5608b': '#5f7160', '#f2eaf1': '#f2eaf1', '#548789': '#4e484a', '#2d697b': '#3b3643'}


def louhi_frame(row: int) -> Canvas:
    head = remap(cell(pack(CHAR + 'OldWoman/SpriteSheet.png'), 2, row), LOUHI).crop((0, 0, 16, 13))
    c = Canvas(18, 30)
    sway = row % 2
    for y in range(12, 29):                              # the long robe, widening to the ground
        half = 5 + (y - 12) * 3 // 16
        c.rect(10 - half + (sway if y > 24 else 0), y, half * 2, 1, '#3b3643')
    for y in range(14, 29):                              # its lit front and a fold
        c.put(10 - (5 + (y - 12) * 3 // 16) + 1, y, '#4e484a')
        c.put(11, y, '#543c52')
    c.rect(3 + sway, 27, 15, 2, '#8e7c73')                # fur at the hem
    for y in range(20, 27):
        c.put(7, y, '#543c52')
    c.ellipse(10, 15, 6.5, 2.5, '#8e7c73')               # a pale fur mantle over the shoulders
    c.rect(5, 13, 10, 1, '#b3957f')
    c.rect(2, 16, 5, 2, '#4e484a')                       # the arm reaching to the stick
    c.paste_image(head, 2, 1)
    c.put(5, 15, '#ffad5d')                               # the copper clasp
    c.paste_image(pack('Items/WeaponCharacter/Stick/Sprite.png'), 0, 11)
    c.rect(1, 17, 2, 2, '#ef914f')                        # her bony hand on the stick
    c.outline()
    return c


def louhi_sheet() -> Image.Image:
    return strip([louhi_frame(0), louhi_frame(1)])


def louhi_face() -> Image.Image:
    c = Canvas(38, 38)
    c.paste_image(remap(pack(CHAR + 'OldWoman/Faceset.png'), LOUHI), 0, 0)
    for x in (9, 10, 11, 17, 18, 19, 20, 21):            # eyes open: a cold glint in each
        c.put(x, 18, 'outline')
    c.put(10, 18, '#f2eaf1')
    c.put(19, 18, '#f2eaf1')
    for x, y in ((8, 16), (9, 16), (10, 17), (11, 17), (17, 17), (18, 17), (19, 16), (20, 16), (21, 16)):   # hard brows
        c.put(x, y, '#5f7160')
    c.rect(12, 24, 7, 2, 'outline')                       # a grin with gaps in it
    for x, y in ((13, 24), (16, 24), (18, 25)):
        c.put(x, y, '#f2eaf1')
    return c.im


# Louhi as the giant eagle (runo 43): drawn here, a sea eagle like those over the Gulf, dark brown with a pale head,
# a great hooked yellow beak and a white tail, scythe blades for talons. Wings up and down. 64x46.
def poly(c: Canvas, pts: list[tuple[int, int]], col: str) -> None:
    ImageDraw.Draw(c.im).polygon(pts, fill=rgba(col))


def eagle_frame(up: bool) -> Canvas:
    c = Canvas(64, 46)
    if up:                                                # the far wing, behind the body
        poly(c, [(26, 22), (24, 12), (27, 4), (33, 1), (36, 6), (33, 16)], '#3b3643')
    else:
        poly(c, [(28, 30), (24, 38), (22, 45), (28, 44), (34, 36)], '#3b3643')
    poly(c, [(44, 25), (58, 22), (63, 27), (58, 32), (44, 31)], '#f2eaf1')    # the white tail
    c.line([(48, 27), (60, 27)], '#abc2bc')
    c.ellipse(36, 26, 12, 7.5, '#695953')                # the body
    c.ellipse(34, 30, 9, 3.5, '#4e484a')
    c.ellipse(24, 21, 6, 5.5, '#816855')                 # the neck
    for x, y in ((30, 24), (34, 22), (38, 25), (42, 23), (33, 27), (40, 28)):   # feather marks
        c.put(x, y, '#4e484a')
        c.put(x + 1, y, '#8e7c73')
    # The legs, feathered, and the talons: scythe blades, as the song has it.
    c.rect(26, 31, 5, 5, '#695953')
    c.rect(33, 31, 4, 5, '#4e484a')
    c.rect(24, 35, 8, 2, '#f1c471')
    c.rect(32, 35, 5, 2, '#d78b4a')
    for bx in (22, 27, 32):
        c.line([(bx + 2, 37), (bx, 40), (bx - 3, 42), (bx - 6, 42)], '#abc2bc')
        c.line([(bx + 3, 37), (bx + 1, 40), (bx - 2, 43)], '#f2eaf1')
    if up:                                               # the near wing, raised
        poly(c, [(30, 22), (32, 14), (38, 7), (46, 2), (55, 0), (62, 1), (59, 4), (61, 6), (56, 8), (57, 11), (51, 13),
                 (50, 17), (44, 20), (40, 24)], '#4e484a')
        poly(c, [(31, 21), (34, 14), (40, 9), (47, 6), (44, 12), (38, 18)], '#695953')
        c.line([(32, 15), (38, 8), (46, 3), (55, 1)], '#8e7c73')
    else:                                                # the near wing, swept down
        poly(c, [(30, 24), (40, 24), (48, 30), (54, 37), (57, 44), (52, 42), (50, 45), (45, 41), (43, 44), (39, 38),
                 (34, 33)], '#4e484a')
        poly(c, [(32, 25), (40, 25), (45, 30), (40, 31), (35, 29)], '#695953')
        c.line([(40, 24), (48, 30), (54, 37), (57, 43)], '#8e7c73')
    c.ellipse(18, 17, 6, 5, '#eecf9b')                   # the pale head
    c.ellipse(20, 19, 4, 3, '#c8966b')
    poly(c, [(13, 15), (8, 15), (5, 17), (5, 21), (7, 20), (9, 19), (13, 19)], '#f1c471')   # the hooked beak
    c.put(5, 21, '#d78b4a')
    c.put(5, 20, '#d78b4a')
    c.line([(8, 18), (12, 18)], '#965340')
    c.put(15, 15, 'outline')                             # the fierce eye under a dark brow
    c.put(16, 15, '#ffe18d')
    c.line([(13, 13), (17, 14)], '#816855')
    c.outline()
    return c


def eagle_sheet() -> Image.Image:
    return strip([eagle_frame(True), eagle_frame(False)])


def eagle_face() -> Image.Image:
    return portrait(eagle_frame(True), (3, 9, 22, 27), 0, 1)


# Ilmarinen, the eternal smith (a portrait for the story boxes): the pack's bearded Monk, his hood made a leather cap,
# his robe a leather apron, his hair and beard gone grey, and soot on his face.
ILMARINEN = {'#56864c': '#a3754e', '#345a52': '#965340', '#3b3643': '#8e7c73', '#4e484a': '#abc2bc'}


def ilmarinen_face() -> Image.Image:
    c = Canvas(38, 38)
    c.paste_image(remap(pack(CHAR + 'Monk/Faceset.png'), ILMARINEN), 0, 0)
    for x, y in ((9, 20), (10, 21), (11, 22), (10, 22), (9, 21), (26, 20), (25, 21), (26, 21), (16, 14), (17, 14),
                 (18, 13), (19, 13), (21, 22), (22, 22), (14, 20)):   # soot
        c.put(x, y, '#3b3643')
    return c.im


ACT3 = [  # (file stem, sheet, portrait): Act III's challengers and Louhi, for FOE_SPRITES in art.ts
    ('kullervo', kullervo_sheet, kullervo_face),
    ('otso', bear_sheet, bear_face),
    ('hornet', hornet_sheet, hornet_face),
    ('markahattu', markahattu_sheet, markahattu_face),
    ('pohjola-master', master_sheet, master_face),
    ('kivutar', kivutar_sheet, kivutar_face),
    ('louhi', louhi_sheet, louhi_face),
    ('louhi-eagle', eagle_sheet, eagle_face),
]


# ---------------------------------------------------------------- v0.10 (the combat-art block): the apprentice's fights
# docs/design/combat.md. Board sprites are drawn at 1x on the board (the apprentice is the pack's 16x16), face left and
# run their frames along one row. COMBAT_SPRITES and APPRENTICE_ATTACK in src/game/art.ts describe these sheets.
# The four facings in the order of art.ts's Dir (and the pack's sheets): down, up, left, right.

def axe_in_hand() -> Image.Image:
    """The pack's wood axe as held (AxeTool/SpriteInHand, which points down), turned to the four facings: 4 frames of
    9x9, down, up, left, right. Turned by whole quarter turns, so no pixel changes."""
    src = pack('Items/WeaponCharacter/AxeTool/SpriteInHand.png')
    turns = [src, src.transpose(Image.ROTATE_180), src.transpose(Image.ROTATE_270), src.transpose(Image.ROTATE_90)]
    out = Image.new('RGBA', (9 * 4, 9), (0, 0, 0, 0))
    for i, t in enumerate(turns):
        out.paste(t, (i * 9, 0))
    return out


def slash_sheet() -> Image.Image:
    """The pack's arc slash (FX/Slash/SpriteSheetArc, 6 frames of 38x34, swung downwards) padded to 38x38 and turned to
    the four facings: a row per facing (down, up, left, right), 6 frames each."""
    src = pack('FX/Slash/SpriteSheetArc.png')
    out = Image.new('RGBA', (38 * 6, 38 * 4), (0, 0, 0, 0))
    for f in range(6):
        sq = Image.new('RGBA', (38, 38), (0, 0, 0, 0))
        sq.paste(src.crop((f * 38, 0, f * 38 + 38, 34)), (0, 4))   # the arc's open side up, towards the swinger
        for row, t in enumerate([sq, sq.transpose(Image.FLIP_TOP_BOTTOM), sq.transpose(Image.ROTATE_270), sq.transpose(Image.ROTATE_90)]):
            out.paste(t, (f * 38, row * 38))
    return out


def arrow_sheet() -> Image.Image:
    """The bone archer's arrow in eight directions, 13x13 each: east, south-east, south, south-west, west, north-west,
    north, north-east (clockwise on screen). The four straight ones are the pack's FX/Projectile/Arrow (pointing east)
    turned by quarter turns; the diagonals are drawn here in its colours."""
    src = pack('FX/Projectile/Arrow.png')                    # 13x5, the head to the east
    east = Image.new('RGBA', (13, 13), (0, 0, 0, 0))
    east.paste(src, (0, 4))
    se = Canvas(13, 13)                                       # the diagonal, drawn: fletching, shaft, head
    for i in range(3, 9):
        se.put(i, i, '#a3754e')
    se.put(2, 2, '#e0394c'); se.put(3, 2, '#e0394c'); se.put(2, 3, '#e0394c'); se.put(1, 2, '#8f3e56'); se.put(2, 1, '#8f3e56')
    se.put(9, 9, '#f2eaf1'); se.put(10, 10, '#f2eaf1'); se.put(10, 9, '#abc2bc'); se.put(9, 10, '#abc2bc')
    se.outline()
    se = se.im
    dirs = [east, se, east.transpose(Image.ROTATE_270), se.transpose(Image.FLIP_LEFT_RIGHT),
            east.transpose(Image.FLIP_LEFT_RIGHT), se.transpose(Image.ROTATE_180), east.transpose(Image.ROTATE_90),
            se.transpose(Image.FLIP_TOP_BOTTOM)]
    out = Image.new('RGBA', (13 * 8, 13), (0, 0, 0, 0))
    for i, d in enumerate(dirs):
        out.paste(d, (i * 13, 0))
    return out


# The para (combat.md §3): in folk belief a witch's helper made of stolen wool wound into a ball, with sticks for legs,
# that carries off milk and butter for its owner. Drawn here: a ball of red-brown yarn, its strands wound round, two
# glinting eyes, twig legs and arms, and a loose end of thread trailing behind. 14x12, 4 frames of a quick scurry.
YARN = ('#7b473c', '#965340', '#cf736d')   # shade, wool, strands


def para_frame(t: int) -> Canvas:
    c = Canvas(14, 12)
    bob = t % 2
    legs = [((5, 8), (3, 11)), ((8, 8), (9, 11))] if t % 2 == 0 else [((5, 8), (5, 11)), ((8, 8), (7, 11))]
    for a, b in legs:                                         # twig legs, behind the ball
        c.line([a, b], '#a3754e')
    c.line([(4, 5 - bob), (1, 3 - bob + (t // 2))], '#a3754e')   # a twig arm reaching forward
    c.line([(11, 5 - bob), (13, 6 - bob)], '#a3754e')          # and one behind
    ball = Canvas(14, 12)
    ball.ellipse(7, 5.5 - bob, 4.6, 4.4, YARN[1])
    for x, y in ((9, 8), (10, 7), (10, 8), (11, 6), (11, 5), (8, 9), (9, 9)):   # shade underneath, behind
        if ball.filled(x, y - bob):
            ball.put(x, y - bob, YARN[0])
    for k in (-1, 2, 5):                                      # three strands wound across the ball
        for i in range(10):
            x, y = 3 + i, k - bob + (i * 2) // 3
            if ball.filled(x, y) and ball.filled(x + 1, y) and ball.filled(x, y + 1):
                ball.put(x, y, YARN[2])
    c.paste(ball, 0, 0)
    c.rect(3, 4 - bob, 4, 2, '#141b1b')                      # a dark face in the wool, with two eyes glinting
    c.put(3, 4 - bob, '#ffe18d'); c.put(5, 4 - bob, '#ffe18d')
    tail = [(11, 7 - bob), (12, 8), (13, 8 - (t % 2))]       # the loose end of thread, flicking
    for x, y in tail:
        c.put(x, y, YARN[2])
    c.outline()
    return c


def para_sheet() -> Image.Image:
    return strip([para_frame(t) for t in range(4)])


# The bone archer (combat.md §3): a shade of Tuonela with a bow. The pack's Skeleton (Kalma's sprite) turned from white
# bone to a cold, dusky blue, a ragged dark hood over the skull, and the pack's bow held upright. 22x20: frames 0-3
# walk, frame 4 draws the bow with an arrow nocked (the tell before the shot).
SHADE = {'#f2eaf1': '#b8dce5', '#abc2bc': '#79b8ce', '#8d977f': '#4a5270'}
HOOD = ('#2c2a3b', '#3b3643')


def hood(c: Canvas, x: int, y: int) -> None:
    """A ragged hood over the left-facing skull whose 16x16 cell is at (x, y): over the crown and down the back."""
    for row, (x0, x1) in enumerate([(4, 12), (3, 13), (3, 14), (5, 14), (8, 14), (10, 14), (11, 14), (12, 14)]):
        for i in range(x0, x1 + 1):
            if c.filled(x + i, y + 2 + row):
                c.put(x + i, y + 2 + row, HOOD[0] if (i + row) % 5 else HOOD[1])
    for i in range(4, 13):                                    # the hood's lit edge
        if c.filled(x + i, y + 3):
            c.put(x + i, y + 3, HOOD[1])
    for i, j in ((13, 10), (14, 11), (13, 12)):                # rags hanging down the back
        c.put(x + i, y + j, HOOD[0])


def archer_frame(row: int, drawn: bool) -> Canvas:
    src = remap(pack(CHAR + 'Skeleton/SpriteSheet.png'), SHADE)
    c = Canvas(22, 20)
    c.paste_image(cell(src, 2, row), 6, 3)
    hood(c, 6, 3)
    c.put(8, 11, '#71ddee')                                   # a cold glint in the eye socket
    bow = pack('Items/WeaponCharacter/Bow/Sprite.png').transpose(Image.ROTATE_270)   # upright, its belly forward
    if drawn:
        # The string pulled back to the chest and an arrow laid on it, pointing at the target.
        bow = bow.crop((0, 0, 6, 15))
        c.paste_image(bow, 1, 4)
        c.line([(6, 5), (10, 11), (6, 17)], '#ffe18d')
        arrow = pack('FX/Projectile/Arrow.png').transpose(Image.FLIP_LEFT_RIGHT)
        c.paste_image(arrow, 0, 9)
    else:
        c.paste_image(bow, 1, 4)
    c.outline()
    return c


def archer_sheet() -> Image.Image:
    return strip([archer_frame(r, False) for r in range(4)] + [archer_frame(4, True)])


# Pohjola's sorcerer (combat.md §3): the pack's NinjaMageBlack, a hooded mage with a pointed hat, his grey robe turned
# a dark violet, the brim the verdigris of Pohjola and his eyes copper fire, with the pack's stick as a copper-shod staff
# crowned by the binding spell's violet light. 20x24: frames 0-3 walk, frames 4-5 chant (the tell: the staff raised,
# its light swelling, sparks round it).
SORCERER = {'#4e484a': '#3b3643', '#5f7160': '#2d697b', '#e0394c': '#ffad5d', '#e3f1f5': '#d3a2c0', '#f2ad7d': '#d3a2c0',
            '#cf736d': '#a5608b'}
STAFF = {'#a3754e': '#d78b4a', '#abc2bc': '#7b473c', '#f2eaf1': '#965746'}   # dark wood, shod in copper
SPELL = ('#3d4d8e', '#7466c8', '#a9a6ee', '#ffffff')         # rim, body, glow, core: the binding light


def spell_light(c: Canvas, cx: int, cy: int, r: int) -> None:
    c.ellipse(cx + 0.5, cy + 0.5, r + 0.6, r + 0.6, SPELL[0])
    c.ellipse(cx + 0.5, cy + 0.5, r, r, SPELL[1])
    c.ellipse(cx, cy, max(1.0, r - 1.2), max(1.0, r - 1.2), SPELL[2])
    c.put(cx, cy, SPELL[3])


def sorcerer_frame(row: int, chant: int) -> Canvas:
    src = remap(pack(CHAR + 'NinjaMageBlack/SpriteSheet.png'), SORCERER)
    staff = remap(pack('Items/WeaponCharacter/Stick/Sprite.png'), STAFF)
    c = Canvas(20, 24)
    c.paste_image(cell(src, 2, row), 4, 8)
    lift = 2 if chant else 0
    c.paste_image(staff, 1, 7 - lift)
    c.put(8, 19 - lift, '#d3a2c0')                            # his pale hand on the staff
    c.put(3, 19 - lift, '#d3a2c0')
    c.outline()
    if chant:
        spell_light(c, 2, 5 - lift, 2 if chant == 1 else 3)
        for x, y in (((0, 1), (6, 3), (5, 9)) if chant == 1 else ((5, 0), (0, 8), (7, 6))):   # sparks of the spell
            c.put(x, y, SPELL[2])
    else:
        spell_light(c, 2, 6, 1)
    return c


def sorcerer_sheet() -> Image.Image:
    return strip([sorcerer_frame(r, 0) for r in range(4)] + [sorcerer_frame(4, 1), sorcerer_frame(4, 2)])


def binding_orb() -> Image.Image:
    """The sorcerer's binding spell in flight: a slow violet-blue orb with two motes circling it. 14x14, 4 frames."""
    import math
    frames = []
    for t in range(4):
        c = Canvas(14, 14)
        r = 4 + (t % 2) * 0.6                                  # it swells and settles as it flies
        c.ellipse(7, 7, r + 1.4, r + 1.4, SPELL[0])
        c.ellipse(7, 7, r + 0.4, r + 0.4, SPELL[1])
        c.ellipse(6.4, 6.4, r - 1.6, r - 1.6, SPELL[2])
        c.rect(5, 5, 2, 2, SPELL[3])
        for k in range(3):                                     # a swirl through the light
            a = (t / 4 + k / 3) * 6.283
            c.put(round(7 + math.cos(a) * 3), round(7 + math.sin(a) * 3), '#a5608b')
        for k in range(2):                                     # two motes circling outside
            a = (t / 4 + k / 2) * 6.283 + 0.6
            c.put(round(6.5 + math.cos(a) * 6), round(6.5 + math.sin(a) * 6), SPELL[2])
        frames.append(c)
    return strip(frames)


def eyrie() -> Canvas:
    """Louhi's eagle's eyrie (combat.md §3), a board site: a crag of fell stone with a great nest of sticks on top,
    where the eagle takes a worn gear piece. 32x32, like the other sites."""
    c = Canvas(CELL, CELL)
    c.ellipse(16, 25, 14, 6, 'stone1')                       # the crag: a heap of fell stone, steep on top
    c.ellipse(14, 18, 8, 8, 'stone1')
    c.ellipse(21, 21, 7, 6, 'stone2')
    c.ellipse(11, 18, 4, 6, 'stone2')                         # lit faces
    c.ellipse(7, 25, 4, 3, 'stone2')
    c.ellipse(19, 29, 11, 2, 'stoneDark')                     # shade at the foot
    for x, y in ((16, 16), (17, 17), (17, 18), (16, 22), (17, 23), (12, 26), (13, 27), (24, 25), (25, 26)):   # cracks
        c.put(x, y, 'stoneDark')
    c.ellipse(7, 21, 3, 1.3, 'snow')                          # snow on the ledges
    c.ellipse(23, 16.5, 3.5, 1.4, 'white')
    nest = Canvas(CELL, CELL)
    nest.ellipse(16, 10, 11, 4.2, 'wood0')                    # the nest: a broad bowl of sticks
    nest.ellipse(16, 8.6, 7.5, 2, '#2c2a3b')                  # its hollow
    r = random.Random(43)
    for _ in range(18):                                       # sticks laid round the rim, some poking out
        x = r.randint(5, 26)
        y = r.choice((7, 9, 10, 11, 12)) if not 11 < x < 21 else r.choice((10, 11, 12))
        dx = r.choice((-4, -3, 3, 4))
        nest.line([(x, y), (x + dx, y + r.choice((-1, 0, 1)))], r.choice(('wood2', 'straw', 'wood1')))
    nest.put(22, 7, 'white'); nest.put(23, 6, 'white'); nest.put(24, 5, 'snowShade')   # a feather caught in the sticks
    nest.ellipse(9, 7.6, 2.5, 1, 'snow')                      # snow on the rim
    c.paste(nest, 0, 0)
    c.outline()
    return c


COMBAT = [  # (file name, what makes it): for COMBAT_SPRITES and APPRENTICE_ATTACK in src/game/art.ts
    ('axe-in-hand.png', axe_in_hand),
    ('slash.png', slash_sheet),
    ('arrow.png', arrow_sheet),
    ('para.png', para_sheet),
    ('bone-archer.png', archer_sheet),
    ('sorcerer.png', sorcerer_sheet),
    ('binding-orb.png', binding_orb),
    ('eyrie.png', lambda: eyrie().im),
]

COMBAT_PROVENANCE = """\
| axe-in-hand.png | The apprentice's axe as held in a swing, 4 frames of 9x9 (down, up, left, right) | `ninja-adventure/Items/WeaponCharacter/AxeTool/SpriteInHand.png` (CC0), turned by quarter turns (no pixel changed) |
| slash.png | The axe's arc, a row per facing (down, up, left, right), 6 frames of 38x38 | `ninja-adventure/FX/Slash/SpriteSheetArc.png` (CC0), padded and turned by quarter turns (no pixel changed) |
| arrow.png | The bone archer's arrow in 8 directions, 13x13 each | The straight four from `ninja-adventure/FX/Projectile/Arrow.png` (CC0), turned; the diagonals drawn by the script in its colours |
| para.png | The para (a yarn-ball thief spirit), 4 frames facing left | Drawn from scratch by the script, using colours from the pack's Palette.png |
| bone-archer.png | The bone archer, a shade of Tuonela: 4 walk frames and 1 drawing the bow, facing left | Derived from `ninja-adventure/Actor/Character/Skeleton/SpriteSheet.png` (CC0): recoloured, a hood drawn on; `ninja-adventure/Items/WeaponCharacter/Bow/Sprite.png` and `FX/Projectile/Arrow.png` (CC0) added |
| sorcerer.png | Pohjola's sorcerer: 4 walk frames and 2 chanting, facing left | Derived from `ninja-adventure/Actor/Character/NinjaMageBlack/SpriteSheet.png` (CC0): recoloured; `ninja-adventure/Items/WeaponCharacter/Stick/Sprite.png` (CC0) recoloured as his staff; the spell's light drawn by the script |
| binding-orb.png | The sorcerer's binding spell in flight, 4 frames | Drawn from scratch by the script |
| eyrie.png | Louhi's eagle's eyrie, a 32x32 board site | Drawn from scratch by the script, using colours from the pack's Palette.png |
"""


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
    for stem, sheet_fn, face_fn in ACT3:
        sheet_fn().save(OUT / f'{stem}.png')
        face_fn().save(OUT / f'{stem}-face.png')
    ilmarinen_face().save(OUT / 'ilmarinen-face.png')
    for name, make in COMBAT:
        make().save(OUT / name)
    order =', '.join(f'{i}: {n}' for i, (n, _) in enumerate(pieces))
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
| kullervo.png, kullervo-face.png | Kullervo, 4 frames facing left, and his portrait | Derived from `ninja-adventure/Actor/Character/Villager2/` (CC0): skin recoloured; `ninja-adventure/Items/WeaponCharacter/Sword2/Sprite.png` (CC0) added in his hand |
| otso.png | Otso the bear, 2 frames side view | Drawn from scratch by the script, using colours from the pack's Palette.png |
| otso-face.png | Bear portrait | Derived from `ninja-adventure/Actor/Monster/Bear/Faceset.png` (CC0): recoloured brown |
| hornet.png, hornet-face.png | Hiisi's hornet, 2 frames side view, and its portrait (the whole hornet) | Drawn from scratch by the script, using colours from the pack's Palette.png |
| markahattu.png, markahattu-face.png | Märkähattu, 4 frames facing left, and his portrait | Derived from `ninja-adventure/Actor/Character/Samurai/` (CC0): hat and coat recoloured, wet sheen and drips added; `ninja-adventure/Items/WeaponCharacter/Stick/Sprite.png` (CC0) added as his herding stick |
| pohjola-master.png, pohjola-master-face.png | The Master of Pohjola, 4 frames facing left, and his portrait | Derived from `ninja-adventure/Actor/Character/Sultan/` (CC0): hat recoloured as fur, robe and gem recoloured; `ninja-adventure/Items/WeaponCharacter/BigSword/Sprite.png` (CC0) added in his hand |
| kivutar.png, kivutar-face.png | Kivutar, 4 frames facing left with her cauldron, and her portrait | Derived from `ninja-adventure/Actor/Character/SorcererBlack/` (CC0): recoloured pale; the copper cauldron and its steam drawn from scratch |
| louhi.png | Louhi, 2 frames facing left | The head of `ninja-adventure/Actor/Character/OldWoman/SpriteSheet.png` (CC0), recoloured, on a long fur robe drawn from scratch, with `ninja-adventure/Items/WeaponCharacter/Stick/Sprite.png` (CC0) |
| louhi-face.png | Louhi's portrait | Derived from `ninja-adventure/Actor/Character/OldWoman/Faceset.png` (CC0): recoloured, eyes opened, a gap-toothed grin drawn in |
| louhi-eagle.png, louhi-eagle-face.png | Louhi as the giant eagle, 2 frames side view, and its portrait | Drawn from scratch by the script, using colours from the pack's Palette.png |
| ilmarinen-face.png | Ilmarinen's portrait | Derived from `ninja-adventure/Actor/Character/Monk/Faceset.png` (CC0): hood and robe recoloured as leather, hair and beard greyed, soot added |
{COMBAT_PROVENANCE}""", encoding='utf-8')
    print('Wrote', ', '.join(p.name for p in sorted(OUT.iterdir())))


if __name__ == '__main__':
    main()
