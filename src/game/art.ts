import type { Assets } from '../engine/assets';
import type { Gfx } from '../engine/gfx';
import { Rng } from '../engine/rng';
import type { ImageKey } from './assets';
import type { Resource } from './data/cards';
import type { GearId } from './data/gear';
import { PAL } from './palette';
import { Terrain, type BoardMap, type SiteKind } from './world/mapgen';

/**
 * Drawing helpers built on the Ninja Adventure pack (16px tiles) and our generated pieces. A board cell is 32px:
 * 2x2 pack tiles, so the pack's art stays at its native pixel size.
 */
export const CELL = 32;
const T = 16;

// Where things are in the pack's sheets (pixels).
const SNOW = { x: 1 * T, y: 15 * T };
const SNOW_DETAIL = [1, 2, 3, 4].map((c) => ({ x: c * T, y: 19 * T }));
const ICE_COL = 0; // the 3x3 ice blob starts at column 0, row 21
const ICE_ROW = 21;
const TREES = [
  { x: 160, y: 0 }, // snowy pine
  { x: 160, y: 0 },
  { x: 128, y: 0 }, // green pine with snow
  { x: 64, y: 0 }, // bare tree
];
const HOUSE = { x: 416, y: 0, w: 48, h: 48 };
/** A small log hut from the pack's house tileset, standing in for a lakeside sauna. */
const SAUNA = { x: 3, y: 120, w: 42, h: 40 };
/** Columns of our generated board-gen.png (see tools/art/generate.py). */
const GEN = { bogA: 0, bogB: 1, fieldA: 2, fieldB: 3, hillA: 4, hillB: 5, runestone: 6, grove: 7, cairn: 8, barrow: 9 } as const;
const SITE_GEN: Partial<Record<SiteKind, number>> = { runestone: GEN.runestone, grove: GEN.grove, cairn: GEN.cairn, barrow: GEN.barrow };

type Img = HTMLImageElement;

/**
 * Bake the whole board (ground, ice, terrain props, the village) into one canvas. Sites, camps, resources, fog
 * and lighting change during play, so they're drawn on top every frame instead.
 */
export function bakeBoard(map: BoardMap, assets: Assets): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = map.width * CELL;
  canvas.height = map.height * CELL;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const floor = assets.image('floor');
  const nature = assets.image('nature');
  const gen = assets.image('boardGen');
  const rng = new Rng(`art:${map.seed}`);
  const t = (x: number, y: number) => map.terrain.get(x, y);
  const isLake = (x: number, y: number) => !map.terrain.inBounds(x, y) || t(x, y) === Terrain.Lake;
  const siteAt = new Set(map.sites.map((s) => s.pos.y * map.width + s.pos.x));

  // Ground: snow everywhere, with ice on lakes and night beyond the open region.
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const px = x * CELL;
      const py = y * CELL;
      if (t(x, y) === Terrain.Darkness) {
        ctx.fillStyle = PAL.void;
        ctx.fillRect(px, py, CELL, CELL);
        continue;
      }
      for (let q = 0; q < 4; q++) {
        const src = rng.chance(0.14) ? rng.pick(SNOW_DETAIL) : SNOW;
        ctx.drawImage(floor, src.x, src.y, T, T, px + (q % 2) * T, py + Math.floor(q / 2) * T, T, T);
      }
      if (t(x, y) === Terrain.Lake) {
        // Each 16px quarter picks an edge, corner or centre piece from its two neighbours on that side.
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
          const h = isLake(x + sx, y);
          const v = isLake(x, y + sy);
          const col = ICE_COL + (h ? 1 : sx < 0 ? 0 : 2);
          const row = ICE_ROW + (v ? 1 : sy < 0 ? 0 : 2);
          ctx.drawImage(floor, col * T, row * T, T, T, px + (sx > 0 ? T : 0), py + (sy > 0 ? T : 0), T, T);
        }
      }
    }

  // Props, drawn row by row so lower things overlap upper ones.
  const genPiece = (i: number, x: number, y: number) => ctx.drawImage(gen, i * CELL, 0, CELL, CELL, x, y, CELL, CELL);
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const px = x * CELL;
      const py = y * CELL;
      const site = siteAt.has(y * map.width + x);
      switch (t(x, y)) {
        case Terrain.Bog:
          genPiece(rng.chance(0.5) ? GEN.bogA : GEN.bogB, px, py);
          break;
        case Terrain.Field:
          genPiece(rng.chance(0.5) ? GEN.fieldA : GEN.fieldB, px, py);
          break;
        case Terrain.Hill:
          if (!site) genPiece(rng.chance(0.5) ? GEN.hillA : GEN.hillB, px, py);
          break;
        case Terrain.Forest:
          if (!site) {
            const tree = rng.pick(TREES);
            ctx.drawImage(nature, tree.x, tree.y, 32, 32, px + rng.int(-3, 3), py + rng.int(-6, 0), 32, 32);
          }
          break;
      }
    }
  const v = map.village;
  ctx.drawImage(assets.image('house'), HOUSE.x, HOUSE.y, HOUSE.w, HOUSE.h, v.x * CELL - 8, v.y * CELL - 18, HOUSE.w, HOUSE.h);
  return canvas;
}

export function drawSite(g: Gfx, assets: Assets, kind: SiteKind, x: number, y: number, searched: boolean, time = 0): void {
  if (kind === 'fire') return drawCampfire(g, x, y, time);
  if (kind === 'find') return drawFind(g, x, y, searched, time);
  if (kind === 'ember') return drawEmber(g, x, y, searched, time);
  if (kind === 'sauna') {
    g.image(assets.image('house'), SAUNA.x, SAUNA.y, SAUNA.w, SAUNA.h, x - 5, y - 10);
    // Smoke from the stove: a few puffs rising and fading.
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.6 + i / 3) % 1;
      g.withAlpha(0.5 * (1 - t), () => g.fillRect(x + 22 + Math.round(Math.sin((time + i) * 2) * 2), y - 10 - Math.round(t * 14), 3, 3, PAL.dim));
    }
    return;
  }
  g.image(assets.image('boardGen'), SITE_GEN[kind]! * CELL, 0, CELL, CELL, x, y, { alpha: searched ? 0.45 : 1 });
}

/** Something half buried in the snow: a dark bundle under a drift, with a glint while it's unsearched. */
function drawFind(g: Gfx, x: number, y: number, searched: boolean, time: number): void {
  g.withAlpha(searched ? 0.45 : 1, () => {
    g.fillRect(x + 8, y + 20, 16, 5, PAL.snowDark);
    g.fillRect(x + 10, y + 17, 12, 4, PAL.snow);
    g.fillRect(x + 12, y + 15, 7, 3, PAL.snowLight);
    g.fillRect(x + 18, y + 18, 5, 4, PAL.bark);
    g.fillRect(x + 19, y + 17, 3, 1, '#7b473c');
  });
  if (searched) return;
  // A glint that comes and goes, so finds catch the eye in the dark.
  const t = (time * 0.8 + x * 0.013) % 1;
  if (t < 0.25) {
    const a = 1 - Math.abs(t - 0.125) * 8;
    g.withAlpha(a, () => {
      g.fillRect(x + 20, y + 11, 1, 5, PAL.white);
      g.fillRect(x + 18, y + 13, 5, 1, PAL.white);
    });
  }
}

/** An ember in a hollow of melted snow, pulsing; dark once taken. */
function drawEmber(g: Gfx, x: number, y: number, searched: boolean, time: number): void {
  g.fillRect(x + 7, y + 17, 18, 8, PAL.stoneDark);
  g.fillRect(x + 9, y + 16, 14, 10, PAL.stoneDark);
  g.fillRect(x + 10, y + 18, 12, 6, '#2c2f48');
  if (searched) return;
  const p = (Math.sin(time * 3 + x) + 1) / 2;
  g.withAlpha(0.35 + 0.3 * p, () => g.fillRect(x + 11, y + 18, 10, 6, PAL.ember));
  g.fillRect(x + 14, y + 19, 4, 4, PAL.amber);
  g.fillRect(x + 15, y + 20, 2, 2, p > 0.5 ? PAL.white : PAL.fire);
}

/** A small campfire, animated. */
export function drawCampfire(g: Gfx, x: number, y: number, time: number): void {
  const f = Math.floor(time * 8) % 2;
  g.fillRect(x + 9, y + 24, 14, 3, PAL.bark);
  g.fillRect(x + 11, y + 22, 10, 2, '#7b473c');
  g.fillRect(x + 12, y + 15 + f, 8, 8 - f, PAL.ember);
  g.fillRect(x + 14, y + 12 + f, 4, 6, PAL.amber);
  g.fillRect(x + 15, y + 16, 2, 4, PAL.fire);
}

/** The village bonfire, centred on (cx, base): a ring of stones and a pile of logs, burning tall when lit. */
export function drawBonfire(g: Gfx, cx: number, base: number, time: number, lit: boolean): void {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    g.fillRect(cx + Math.round(Math.cos(a) * 11) - 2, base + Math.round(Math.sin(a) * 4) - 2, 4, 3, PAL.dim);
  }
  g.fillRect(cx - 9, base - 3, 18, 3, PAL.bark);
  g.fillRect(cx - 6, base - 6, 12, 3, '#7b473c');
  g.fillRect(cx - 3, base - 9, 6, 3, PAL.bark);
  if (!lit) return;
  const f = Math.floor(time * 9) % 3;
  g.fillRect(cx - 7, base - 16 + f, 14, 12 - f, PAL.ember);
  g.fillRect(cx - 5, base - 22 + (2 - f), 10, 14, PAL.amber);
  g.fillRect(cx - 2 + (f - 1), base - 28 + f, 4, 10, PAL.fire);
  g.fillRect(cx - 1, base - 14, 3, 6, PAL.white);
  // Sparks drifting up.
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.8 + i / 3) % 1;
    g.withAlpha(1 - t, () => g.pixel(cx + Math.round(Math.sin((time + i) * 3) * 5), base - 26 - Math.round(t * 20), PAL.amber));
  }
}

// ---------------------------------------------------------------- characters

export const Dir = { Down: 0, Up: 1, Left: 2, Right: 3 } as const;
export type Dir = (typeof Dir)[keyof typeof Dir];

/** Ninja Adventure character sheets: 16x16 frames, one column per direction; rows 0-3 walk, row 4 attack. */
export function drawCharacter(
  g: Gfx,
  img: Img,
  x: number,
  y: number,
  dir: Dir,
  pose: { walkFrame?: number; attack?: boolean } = {},
  opts: { scale?: number; alpha?: number } = {},
): void {
  const row = pose.attack ? 4 : (pose.walkFrame ?? 0) % 4;
  g.image(img, dir * 16, row * 16, 16, 16, x, y, opts);
}

/** How each challenger's sprite is laid out, and how big to draw it in the duel. */
/**
 * How each challenger is drawn in the duel. Frames run along the first row, or, with `col`, down that column (the
 * pack's character and monster sheets have a column per facing: 2 faces left, towards Hiillos). `pack` draws three.
 */
export const FOE_SPRITES: Record<string, { image: ImageKey; face: ImageKey; frameW: number; frameH: number; frames: number; fps: number; scale: number; flip: boolean; col?: number; pack?: boolean }> = {
  wolves: { image: 'wolves', face: 'wolvesFace', frameW: 14, frameH: 13, frames: 2, fps: 3, scale: 4, flip: true, pack: true },
  pakkanen: { image: 'pakkanen', face: 'pakkanenFace', frameW: 50, frameH: 50, frames: 5, fps: 8, scale: 2, flip: false },
  'hiisi-elk': { image: 'elk', face: 'elkFace', frameW: 23, frameH: 22, frames: 2, fps: 3, scale: 3, flip: true },
  'pike-mother': { image: 'pike', face: 'pikeFace', frameW: 36, frameH: 16, frames: 2, fps: 2, scale: 4, flip: false },
  serpent: { image: 'serpent', face: 'serpentFace', frameW: 16, frameH: 16, frames: 4, fps: 4, scale: 5, flip: false, col: 2 },
  hounds: { image: 'hounds', face: 'houndsFace', frameW: 18, frameH: 17, frames: 2, fps: 3, scale: 3, flip: true, pack: true },
  joukahainen: { image: 'joukahainen', face: 'joukahainenFace', frameW: 16, frameH: 16, frames: 4, fps: 3, scale: 4, flip: false, col: 2 },
  fevers: { image: 'fevers', face: 'feversFace', frameW: 16, frameH: 16, frames: 4, fps: 6, scale: 3, flip: false, col: 2, pack: true },
  'iku-turso': { image: 'turso', face: 'tursoFace', frameW: 76, frameH: 79, frames: 4, fps: 5, scale: 2, flip: false },
  kalma: { image: 'kalma', face: 'kalmaFace', frameW: 16, frameH: 16, frames: 4, fps: 3, scale: 4, flip: false, col: 2 },
  swan: { image: 'swan', face: 'swanFace', frameW: 26, frameH: 22, frames: 2, fps: 2, scale: 4, flip: false },
  tytti: { image: 'tytti', face: 'tyttiFace', frameW: 16, frameH: 16, frames: 4, fps: 3, scale: 4, flip: false, col: 2 },
  // Act III and the finale (v0.9): all made by tools/art/generate.py, facing left, frames along the row.
  kullervo: { image: 'kullervo', face: 'kullervoFace', frameW: 22, frameH: 24, frames: 4, fps: 3, scale: 4, flip: false },
  otso: { image: 'otso', face: 'otsoFace', frameW: 44, frameH: 28, frames: 2, fps: 2, scale: 4, flip: false },
  hornet: { image: 'hornet', face: 'hornetFace', frameW: 34, frameH: 26, frames: 2, fps: 8, scale: 4, flip: false },
  markahattu: { image: 'markahattu', face: 'markahattuFace', frameW: 20, frameH: 20, frames: 4, fps: 3, scale: 4, flip: false },
  'pohjola-master': { image: 'pohjolaMaster', face: 'pohjolaMasterFace', frameW: 22, frameH: 24, frames: 4, fps: 3, scale: 4, flip: false },
  kivutar: { image: 'kivutar', face: 'kivutarFace', frameW: 28, frameH: 22, frames: 4, fps: 3, scale: 4, flip: false },
  louhi: { image: 'louhi', face: 'louhiFace', frameW: 18, frameH: 30, frames: 2, fps: 2, scale: 4, flip: false },
  'louhi-eagle': { image: 'louhiEagle', face: 'louhiEagleFace', frameW: 64, frameH: 46, frames: 2, fps: 3, scale: 3, flip: false },
};

// ---------------------------------------------------------------- v0.10 (the combat-art block): the apprentice's fights

/**
 * A sprite in the apprentice's fights (docs/design/combat.md), drawn at 1x on the board like the apprentice (16x16)
 * and the bear. Frames of `w` x `h` run along the sheet's first row; the first `frames` loop at `fps`. (ax, ay) is the
 * pixel of a frame that goes on the thing's position: the feet for those that walk, the middle for missiles. Foes face
 * left: flip them (`flipX`) to face right, as the board does with the bear. `tell` is the pose before the foe acts,
 * `tell.frames` more frames from `tell.from`, played at the same fps.
 */
export interface CombatSprite {
  image: ImageKey;
  w: number;
  h: number;
  frames: number;
  fps: number;
  ax: number;
  ay: number;
  tell?: { from: number; frames: number };
}

/**
 * - `para`: the yarn-ball thief, 14x12, a 4-frame scurry. Smaller than the apprentice.
 * - `boneArcher`: 22x20, frames 0-3 walk; frame 4 (the tell) draws the bow, an arrow nocked and aimed left.
 * - `sorcerer`: 20x24, frames 0-3 walk; frames 4-5 (the tell) chant, the staff raised and its violet light swelling.
 * - `slash`: the axe's arc, 6 frames of 38x38 (0.25 s); **one row per facing, row = Dir** (down, up, left, right).
 *   Put the frame's centre SLASH_AHEAD pixels ahead of the apprentice's centre, towards the facing.
 * - `arrow`: 13x13, not animated; **its 8 columns are directions** (arrowColumn picks one), centred on the arrow.
 * - `bindingOrb`: the sorcerer's slow spell, 14x14, 4 frames.
 * The arrow, the orb and the sorcerer's chant glow: draw them over the night, as the board does the wisps.
 */
export const COMBAT_SPRITES: Record<string, CombatSprite> = {
  para: { image: 'para', w: 14, h: 12, frames: 4, fps: 10, ax: 7, ay: 11 },
  boneArcher: { image: 'boneArcher', w: 22, h: 20, frames: 4, fps: 6, ax: 14, ay: 19, tell: { from: 4, frames: 1 } },
  sorcerer: { image: 'sorcerer', w: 20, h: 24, frames: 4, fps: 6, ax: 12, ay: 23, tell: { from: 4, frames: 2 } },
  slash: { image: 'slash', w: 38, h: 38, frames: 6, fps: 24, ax: 19, ay: 19 },
  arrow: { image: 'arrowShot', w: 13, h: 13, frames: 1, fps: 0, ax: 6, ay: 6 },
  bindingOrb: { image: 'bindingOrb', w: 14, h: 14, frames: 4, fps: 8, ax: 7, ay: 7 },
};

/** How far ahead of the apprentice's centre, towards the facing, the slash frame's centre goes (pixels). */
export const SLASH_AHEAD = 11;

/** The column of the arrow sheet for a flight along (dx, dy) on screen: 0 east, then clockwise in eighths (2 south, 4 west, 6 north). */
export function arrowColumn(dx: number, dy: number): number {
  return (((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8);
}

/**
 * The apprentice's swing: the pack's Eskimo Attack.png, one 16x16 pose per facing, **column = Dir** (0 down, 1 up,
 * 2 left, 3 right), in a single row. It's the same pose as row 4 of the walk sheet, drawn where drawCharacter draws.
 */
export const APPRENTICE_ATTACK: { image: ImageKey; w: number; h: number; frames: number } = { image: 'apprenticeAttack', w: 16, h: 16, frames: 4 };

/**
 * The wood axe in the apprentice's hand during a swing: the pack's AxeTool in-hand sprite turned to each facing,
 * 9x9, **column = Dir**. `at[dir]` is where its top-left goes, from the apprentice frame's top-left. Facing up, it's
 * drawn behind the apprentice (raised over the hood); otherwise in front.
 */
export const AXE_IN_HAND: { image: ImageKey; w: number; h: number; at: readonly { x: number; y: number }[] } = {
  image: 'axeInHand',
  w: 9,
  h: 9,
  at: [
    { x: -1, y: 12 },
    { x: 2, y: -6 },
    { x: -8, y: 4 },
    { x: 15, y: 8 },
  ],
};

/** Louhi's eagle's eyrie, a 32x32 board site (generated/eyrie.png) with its top-left at (x, y); faded once searched. */
export function drawEyrie(g: Gfx, assets: Assets, x: number, y: number, searched: boolean): void {
  g.image(assets.image('eyrie'), 0, 0, CELL, CELL, x, y, { alpha: searched ? 0.45 : 1 });
}

/** The apprentice mid-swing, axe in hand, with the frame's top-left at (x, y) (as drawCharacter takes it). */
export function drawApprenticeAttack(g: Gfx, assets: Assets, x: number, y: number, dir: Dir, alpha = 1): void {
  const axe = AXE_IN_HAND;
  const at = axe.at[dir]!;
  const drawAxe = () => g.image(assets.image(axe.image), dir * axe.w, 0, axe.w, axe.h, x + at.x, y + at.y, { alpha });
  if (dir === Dir.Up) drawAxe();
  g.image(assets.image(APPRENTICE_ATTACK.image), dir * 16, 0, 16, 16, x, y, { alpha });
  if (dir !== Dir.Up) drawAxe();
}

// ---------------------------------------------------------------- icons

export type IconKey = Resource | 'moon';
const ICON_IMAGE: Record<IconKey, ImageKey> = { wood: 'wood', food: 'food', iron: 'iron', honey: 'honey', copper: 'copper', moon: 'moon' };
const trimmed = new Map<string, { img: HTMLCanvasElement; w: number; h: number }>();

/** Pack icons come in different sizes with transparent borders; trim them once so they can be centred. */
function trimmedIcon(assets: Assets, key: ImageKey): { img: HTMLCanvasElement; w: number; h: number } {
  const hit = trimmed.get(key);
  if (hit) return hit;
  const src = assets.image(key);
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const cx = c.getContext('2d')!;
  cx.drawImage(src, 0, 0);
  const data = cx.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width;
  let y0 = c.height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (data[(y * c.width + x) * 4 + 3]! > 0) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  const out = document.createElement('canvas');
  out.width = Math.max(1, x1 - x0 + 1);
  out.height = Math.max(1, y1 - y0 + 1);
  out.getContext('2d')!.drawImage(src, -x0, -y0);
  const result = { img: out, w: out.width, h: out.height };
  trimmed.set(key, result);
  return result;
}

/** Draw an icon centred on (cx, cy). Icons bigger than maxSize are drawn at half size. */
export function drawIcon(g: Gfx, assets: Assets, key: IconKey, cx: number, cy: number, maxSize = 16): void {
  const t = trimmedIcon(assets, ICON_IMAGE[key]);
  const half = t.w > maxSize || t.h > maxSize;
  const w = half ? Math.ceil(t.w / 2) : t.w;
  const h = half ? Math.ceil(t.h / 2) : t.h;
  g.image(t.img, 0, 0, t.w, t.h, cx - w / 2, cy - h / 2, { w, h });
}

/** Each piece of Hiillos's gear's icon (data/gear.ts). */
const GEAR_ICON: Record<GearId, ImageKey> = {
  'bog-iron-axe': 'gearAxe',
  'elk-hide-coat': 'gearCoat',
  'bears-tooth': 'gearTooth',
  'rune-staff': 'gearRuneStaff',
  'woven-belt': 'gearBelt',
  'egg-shard': 'gearShard',
  'rowan-staff': 'gearRowan',
  'felted-cloak': 'gearCloak',
  'bee-charm': 'gearBee',
};

/** A piece of gear's icon, centred on (cx, cy), at its own size (the pack's are 16 to 24 pixels). */
export function drawGearIcon(g: Gfx, assets: Assets, id: GearId, cx: number, cy: number, alpha = 1): void {
  const t = trimmedIcon(assets, GEAR_ICON[id]);
  g.image(t.img, 0, 0, t.w, t.h, Math.round(cx - t.w / 2), Math.round(cy - t.h / 2), { alpha });
}

/** Card art (24x24 skill icons), optionally scaled. */
export function drawCardArt(g: Gfx, assets: Assets, key: ImageKey, x: number, y: number, scale = 1, alpha = 1): void {
  g.image(assets.image(key), 0, 0, 24, 24, x, y, { scale, alpha });
}

// ---------------------------------------------------------------- sky and landscape (title and duel)

export function drawNightSky(g: Gfx, height: number, time: number, seed = 'sky'): void {
  const bands = [PAL.night0, '#0a0b18', PAL.night1, '#141733', PAL.night2];
  const bh = Math.ceil(height / bands.length);
  bands.forEach((c, i) => g.fillRect(0, i * bh, g.width, bh, c));
  const r = new Rng(seed);
  for (let i = 0; i < 140; i++) {
    const x = r.int(0, g.width - 1);
    const y = r.int(0, height - 1);
    const tw = Math.sin(time * r.float(0.5, 2) + r.float(0, 6)) > 0.6;
    g.pixel(x, y, tw ? PAL.white : r.chance(0.5) ? PAL.dim : PAL.dusk);
  }
}

/** A snowy ground strip with a row of pack trees along the horizon. */
export function drawWinterGround(g: Gfx, assets: Assets, horizon: number, seed = 'ground'): void {
  const floor = assets.image('floor');
  const nature = assets.image('nature');
  for (let y = horizon; y < g.height; y += T) for (let x = 0; x < g.width; x += T) g.image(floor, SNOW.x, SNOW.y, T, T, x, y);
  const r = new Rng(seed);
  for (let x = -16; x < g.width; x += r.int(18, 30)) {
    const tree = r.pick(TREES.slice(0, 3));
    g.image(nature, tree.x, tree.y, 32, 32, x, horizon - 26 + r.int(-3, 2));
  }
}

/**
 * Väinölä's buildings around the house on the board (x, y: the village tile's top-left, in pixels). Each built level
 * adds something you can see, so spending shows (the v0.6 playtest: "not much visible change").
 */
export function drawVillageBuildings(g: Gfx, levels: { smithy: number; sauna: number; skis: number; lookout: number }, x: number, y: number, time: number): void {
  const C = CELL;
  const smoke = (sx: number, sy: number, phase: number) => {
    for (let i = 0; i < 3; i++) {
      const t = (time * 0.5 + i / 3 + phase) % 1;
      g.withAlpha(0.5 * (1 - t), () => g.fillRect(sx + Math.round(Math.sin((time + i) * 2) * 2), sy - Math.round(t * 12), 3, 3, PAL.dim));
    }
  };
  // The smithy, left of the house: a stone forge with an anvil; the bigger forge has a chimney.
  if (levels.smithy >= 1) {
    const sx = x - C - 2;
    const sy = y + 1;
    g.fillRect(sx, sy + 6, 16, 12, PAL.stoneDark);
    g.fillRect(sx + 1, sy + 7, 14, 4, PAL.stone);
    const glow = (Math.floor(time * 6) % 2) * 1;
    g.fillRect(sx + 4, sy + 12, 8, 4, PAL.ember);
    g.fillRect(sx + 6, sy + 13 - glow, 4, 2, PAL.fire);
    g.fillRect(sx + 18, sy + 13, 7, 2, PAL.stoneDark); // the anvil
    g.fillRect(sx + 20, sy + 15, 3, 3, PAL.stoneDark);
    if (levels.smithy >= 2) {
      g.fillRect(sx + 11, sy - 4, 4, 10, PAL.stoneDark);
      g.fillRect(sx + 11, sy - 4, 4, 1, PAL.stone);
      smoke(sx + 11, sy - 6, 0.3);
    }
  }
  // The sauna, down by the bonfire's right: a low log hut; the bigger one has a porch and steam.
  if (levels.sauna >= 1) {
    const sx = x + C + 6;
    const sy = y + C + 8;
    g.fillRect(sx, sy + 4, 18, 11, PAL.bark);
    for (let i = 0; i < 3; i++) g.fillRect(sx, sy + 6 + i * 3, 18, 1, '#7b473c');
    g.fillRect(sx - 2, sy + 1, 22, 4, PAL.snowLight); // snow on the roof
    g.fillRect(sx + 7, sy + 9, 4, 6, PAL.void);
    smoke(sx + 14, sy - 1, 0.6);
    if (levels.sauna >= 2) {
      g.fillRect(sx + 18, sy + 11, 6, 4, '#7b473c');
      g.fillRect(sx + 23, sy + 7, 1, 8, PAL.bark);
    }
  }
  // The ski-maker, above right: skis leaning on a rack; the sledge waits beside it.
  if (levels.skis >= 1) {
    const sx = x + C + 6;
    const sy = y - C + 10;
    g.fillRect(sx, sy + 14, 16, 2, PAL.bark);
    for (let i = 0; i < 3; i++) g.fillRect(sx + 2 + i * 5, sy + 1, 2, 15, i % 2 ? PAL.amber : '#c98a4a');
    if (levels.skis >= 2) {
      g.fillRect(sx + 18, sy + 13, 9, 3, '#c98a4a');
      g.fillRect(sx + 18, sy + 16, 10, 1, PAL.bark);
    }
  }
  // The lookout cairn, above left: piled stones with a watch-fire; taller once raised.
  if (levels.lookout >= 1) {
    const sx = x - C;
    const sy = y - C - 2;
    const tall = levels.lookout >= 2 ? 5 : 0;
    g.fillRect(sx, sy + 14, 16, 6, PAL.stoneDark);
    g.fillRect(sx + 2, sy + 9 - tall, 12, 6 + tall, PAL.stone);
    g.fillRect(sx + 4, sy + 5 - tall, 8, 5, PAL.stoneDark);
    const f = Math.floor(time * 7) % 2;
    g.fillRect(sx + 5, sy + 1 - tall + f, 6, 4 - f, PAL.ember);
    g.fillRect(sx + 7, sy - 1 - tall + f, 2, 3, PAL.fire);
  }
}

/**
 * The ground of the drawn village (v0.8): snow, a frozen pond (in 16px tiles) and a ring of forest around the edge.
 * Baked once; the buildings, people and light are drawn on top each frame.
 */
/** The village's snow, its frozen pond, and a ring of trees with an opening at the bottom (`gap`, x from and to) where the path comes in. */
export function bakeVillageGround(assets: Assets, w: number, h: number, seed: string, pond: { x: number; y: number; cols: number; rows: number }, gap: [number, number]): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const floor = assets.image('floor');
  const nature = assets.image('nature');
  const rng = new Rng(`village-ground:${seed}`);
  for (let y = 0; y < h; y += T)
    for (let x = 0; x < w; x += T) {
      const src = rng.chance(0.12) ? rng.pick(SNOW_DETAIL) : SNOW;
      ctx.drawImage(floor, src.x, src.y, T, T, x, y, T, T);
    }
  for (let r = 0; r < pond.rows; r++)
    for (let c = 0; c < pond.cols; c++) {
      const col = ICE_COL + (c === 0 ? 0 : c === pond.cols - 1 ? 2 : 1);
      const row = ICE_ROW + (r === 0 ? 0 : r === pond.rows - 1 ? 2 : 1);
      ctx.drawImage(floor, col * T, row * T, T, T, pond.x + c * T, pond.y + r * T, T, T);
    }
  const tree = (x: number, y: number) => {
    const t = rng.pick(TREES.slice(0, 3));
    ctx.drawImage(nature, t.x, t.y, 32, 32, x, y, 32, 32);
  };
  for (let x = -12; x < w; x += rng.int(18, 26)) tree(x, -14 + rng.int(-3, 3));
  for (let y = 14; y < h - 20; y += rng.int(22, 30)) {
    tree(-16 + rng.int(-2, 2), y);
    tree(w - 18 + rng.int(-2, 2), y);
  }
  for (let x = -12; x < w; x += rng.int(20, 28)) {
    const overPond = x + 32 > pond.x && x < pond.x + pond.cols * T;
    const inGap = x + 32 > gap[0] && x < gap[1];
    if (!overPond && !inGap) tree(x, h - 22 + rng.int(-2, 2));
  }
  return canvas;
}
