import type { Gfx } from '../engine/gfx';
import { Rng } from '../engine/rng';
import { PAL } from './palette';
import { Terrain } from './world/mapgen';

/**
 * PLACEHOLDER ART drawn in code, used until free assets are sourced in Phase 3.
 * Everything here is ours (no third-party assets).
 */

export const TILE = 16;
const VARIANTS = 3;

type Px = (x: number, y: number, c: string, w?: number, h?: number) => void;

function pine(px: Px, x: number, y: number, h: number): void {
  for (let i = 0; i < h; i++) {
    const half = Math.floor(i / 2);
    px(x - half, y + i, i % 3 === 0 ? PAL.pine : PAL.pineDark, half * 2 + 1, 1);
  }
  px(x, y, PAL.snowLight); // snowy tip
  px(x - 1, y + 3, PAL.snowLight);
  px(x, y + h, PAL.bark, 1, 2);
}

const painters: Record<Terrain, (px: Px, r: Rng) => void> = {
  [Terrain.Snow]: (px, r) => {
    px(0, 0, PAL.snow, TILE, TILE);
    for (let i = 0; i < 6; i++) px(r.int(0, 15), r.int(0, 15), r.chance(0.6) ? PAL.snowLight : PAL.snowDark);
  },
  [Terrain.Forest]: (px, r) => {
    painters[Terrain.Snow](px, r);
    pine(px, r.int(3, 5), r.int(1, 3), 9);
    pine(px, r.int(10, 12), r.int(3, 5), 8);
  },
  [Terrain.Bog]: (px, r) => {
    px(0, 0, PAL.bog, TILE, TILE);
    for (let i = 0; i < 3; i++) px(r.int(1, 10), r.int(1, 12), PAL.bogDark, r.int(3, 5), 2);
    for (let i = 0; i < 4; i++) px(r.int(1, 14), r.int(2, 12), PAL.stubble, 1, 3);
    px(r.int(2, 10), r.int(10, 13), PAL.tealDark, 4, 1);
  },
  [Terrain.Lake]: (px, r) => {
    px(0, 0, PAL.teal, TILE, TILE);
    for (let i = 0; i < 3; i++) px(r.int(0, 11), r.int(1, 14), PAL.ice, r.int(2, 5), 1);
    px(r.int(0, 12), r.int(0, 15), PAL.tealDark, 3, 1);
  },
  [Terrain.Field]: (px, r) => {
    painters[Terrain.Snow](px, r);
    for (let y = 2; y < 16; y += 4) for (let x = r.int(0, 2); x < 16; x += 3) px(x, y, PAL.stubble, 1, 2);
  },
  [Terrain.Hill]: (px, r) => {
    painters[Terrain.Snow](px, r);
    for (let y = 0; y < 7; y++) px(8 - y - 1, 5 + y, y < 2 ? PAL.snowLight : PAL.snowDark, (y + 1) * 2, 1);
    px(5, 6, PAL.white, 2, 1);
  },
  [Terrain.Village]: (px, r) => {
    painters[Terrain.Snow](px, r);
    // A small log house with a lit window and a smoking chimney.
    px(3, 8, PAL.bark, 10, 6);
    for (let i = 0; i < 5; i++) px(2 + i, 7 - i, PAL.snowLight, 12 - i * 2, 1);
    px(7, 10, PAL.amber, 2, 2);
    px(11, 2, PAL.stoneDark, 1, 3);
    px(4, 14, PAL.bark, 2, 1);
  },
  [Terrain.Darkness]: (px, r) => {
    px(0, 0, PAL.void, TILE, TILE);
    if (r.chance(0.5)) px(r.int(0, 15), r.int(0, 15), PAL.night3);
  },
};

/** Build a tile atlas: one row per terrain, VARIANTS columns. */
export function buildTileAtlas(): HTMLCanvasElement {
  const types = Object.values(Terrain) as Terrain[];
  const c = document.createElement('canvas');
  c.width = TILE * VARIANTS;
  c.height = TILE * types.length;
  const ctx = c.getContext('2d')!;
  const rng = new Rng('tiles');
  for (const t of types)
    for (let v = 0; v < VARIANTS; v++) {
      const ox = v * TILE;
      const oy = t * TILE;
      const px: Px = (x, y, col, w = 1, h = 1) => {
        ctx.fillStyle = col;
        // Clip to the tile so painters can't bleed into neighbours.
        const x0 = Math.max(0, x);
        const y0 = Math.max(0, y);
        const x1 = Math.min(TILE, x + w);
        const y1 = Math.min(TILE, y + h);
        if (x1 > x0 && y1 > y0) ctx.fillRect(ox + x0, oy + y0, x1 - x0, y1 - y0);
      };
      painters[t](px, rng);
    }
  return c;
}

export function drawTile(g: Gfx, atlas: HTMLCanvasElement, t: Terrain, x: number, y: number, wx: number, wy: number): void {
  const v = (((wx * 73856093) ^ (wy * 19349663)) >>> 0) % VARIANTS;
  g.image(atlas, v * TILE, t * TILE, TILE, TILE, x, y);
}

/** Lore site markers drawn over the tile. */
export function drawSite(g: Gfx, kind: 'runestone' | 'grove' | 'mound', x: number, y: number, searched: boolean, time: number): void {
  if (kind === 'runestone') {
    g.fillRect(x + 5, y + 3, 6, 11, PAL.stoneDark);
    g.fillRect(x + 6, y + 2, 4, 1, PAL.stone);
    g.fillRect(x + 6, y + 3, 4, 10, PAL.stone);
    const glow = searched ? PAL.stoneDark : Math.sin(time * 3) > 0 ? PAL.gold : PAL.amber;
    g.fillRect(x + 7, y + 5, 2, 1, glow);
    g.fillRect(x + 8, y + 6, 1, 3, glow);
    g.fillRect(x + 7, y + 9, 1, 1, glow);
  } else if (kind === 'grove') {
    g.fillCircle(x + 8, y + 6, 5, PAL.pineDark);
    g.fillCircle(x + 8, y + 5, 3, PAL.pine);
    g.fillRect(x + 7, y + 10, 2, 4, PAL.bark);
    if (!searched) g.pixel(x + 8 + Math.round(Math.sin(time * 2) * 3), y + 3, PAL.gold);
  } else {
    for (let i = 0; i < 5; i++) g.fillRect(x + 4 - i + 2, y + 9 + i - 2, 4 + i * 2, 1, i < 2 ? PAL.snowLight : PAL.stoneDark);
    g.fillRect(x + 7, y + 9, 2, 3, searched ? PAL.void : PAL.night1);
    if (!searched) g.pixel(x + 8, y + 10, PAL.gold);
  }
}

/** The apprentice's token: a hooded figure with a torch. */
export function drawApprentice(g: Gfx, x: number, y: number, time: number): void {
  const bob = Math.floor(time * 4) % 2;
  g.fillRect(x + 5, y + 14, 6, 1, 'rgba(0,0,0,0.35)');
  g.fillRect(x + 6, y + 5 + bob, 4, 9 - bob, PAL.night3); // cloak
  g.fillRect(x + 6, y + 3 + bob, 4, 3, PAL.dusk); // hood
  g.fillRect(x + 7, y + 4 + bob, 2, 1, PAL.snowLight); // face
  g.fillRect(x + 11, y + 5 + bob, 1, 6, PAL.bark); // torch handle
  g.fillRect(x + 10, y + 3 + bob, 3, 2, time % 0.4 < 0.2 ? PAL.fire : PAL.ember); // flame
}

export type IconKind = 'wood' | 'food' | 'iron' | 'word' | 'warmth' | 'origin' | 'day';

/** 8x8 resource icons. */
export function drawIcon(g: Gfx, kind: IconKind, x: number, y: number): void {
  switch (kind) {
    case 'wood':
      g.fillRect(x, y + 2, 8, 4, PAL.bark);
      g.fillRect(x + 6, y + 2, 2, 4, PAL.stubble);
      g.fillRect(x + 1, y + 3, 4, 1, '#3e2a1e');
      break;
    case 'food':
      g.fillRect(x + 1, y + 3, 5, 3, PAL.teal);
      g.fillRect(x + 6, y + 2, 2, 5, PAL.tealDark);
      g.pixel(x + 2, y + 3, PAL.white);
      break;
    case 'iron':
      g.fillRect(x + 1, y + 3, 6, 3, PAL.stone);
      g.fillRect(x + 2, y + 2, 4, 1, PAL.snowLight);
      g.fillRect(x + 1, y + 6, 6, 1, PAL.stoneDark);
      break;
    case 'word':
      g.fillRect(x + 1, y, 6, 8, PAL.night3);
      g.fillRect(x + 3, y + 1, 2, 1, PAL.gold);
      g.fillRect(x + 4, y + 2, 1, 4, PAL.gold);
      g.fillRect(x + 2, y + 5, 2, 1, PAL.gold);
      break;
    case 'warmth':
      g.fillRect(x + 3, y + 1, 2, 2, PAL.fire);
      g.fillRect(x + 2, y + 3, 4, 3, PAL.amber);
      g.fillRect(x + 1, y + 6, 6, 2, PAL.ember);
      break;
    case 'origin':
      g.fillCircle(x + 4, y + 4, 3, PAL.copper);
      g.fillCircle(x + 4, y + 4, 1, PAL.gold);
      break;
    case 'day':
      g.fillCircle(x + 4, y + 4, 3, PAL.snowLight);
      g.fillCircle(x + 5, y + 3, 2, PAL.night2);
      break;
  }
}

/** Night sky with stepped bands and stars, for title and contest backgrounds. */
export function drawNightSky(g: Gfx, height: number, time: number, seed = 'sky'): void {
  const bands = [PAL.night0, PAL.night1, '#141834', PAL.night2];
  const bh = Math.ceil(height / bands.length);
  bands.forEach((c, i) => g.fillRect(0, i * bh, g.width, bh, c));
  const r = new Rng(seed);
  for (let i = 0; i < 60; i++) {
    const x = r.int(0, g.width - 1);
    const y = r.int(0, height - 1);
    const tw = Math.sin(time * r.float(1, 3) + i) > 0.6;
    g.pixel(x, y, tw ? PAL.white : PAL.dusk);
  }
}

/** Distant hills and snowy ground. */
export function drawLandscape(g: Gfx, horizon: number): void {
  const r = new Rng('hills');
  let h = 0;
  for (let x = 0; x < g.width; x += 2) {
    h = Math.max(4, Math.min(22, h + r.int(-2, 2)));
    g.fillRect(x, horizon - h, 2, h, '#12162e');
  }
  g.fillRect(0, horizon, g.width, g.height - horizon, PAL.snowDark);
  g.fillRect(0, horizon, g.width, 2, PAL.snow);
  for (let i = 0; i < 40; i++) g.pixel(r.int(0, g.width), r.int(horizon + 3, g.height), PAL.snow);
}

/** Hiillos, the champion: an ember-cloaked fighter. Facing right. */
export function drawHiillos(g: Gfx, x: number, y: number, time: number, flash: boolean): void {
  const glow = Math.sin(time * 5) > 0 ? PAL.fire : PAL.amber;
  const c = (col: string) => (flash ? PAL.white : col);
  g.fillRect(x + 4, y + 30, 14, 2, 'rgba(0,0,0,0.35)');
  g.fillRect(x + 6, y + 22, 3, 8, c(PAL.night3)); // legs
  g.fillRect(x + 12, y + 22, 3, 8, c(PAL.night3));
  g.fillRect(x + 5, y + 10, 11, 13, c(PAL.ember)); // cloak
  g.fillRect(x + 5, y + 20, 11, 2, c(PAL.copper));
  g.fillRect(x + 7, y + 3, 7, 7, c(PAL.snowLight)); // head
  g.fillRect(x + 6, y + 2, 9, 3, c(PAL.bark)); // hair
  g.fillRect(x + 12, y + 5, 1, 2, PAL.night0); // eye
  g.fillRect(x + 16, y + 12, 2, 2, c(PAL.snowLight)); // hand
  g.fillRect(x + 18, y + 4, 2, 14, c(PAL.stone)); // sword
  g.fillRect(x + 17, y + 16, 4, 1, c(PAL.bark));
  g.pixel(x + 9, y + 14, glow); // ember brooch
}

/** Challengers. Facing left. */
export function drawChallenger(g: Gfx, id: string, x: number, y: number, time: number, flash: boolean): void {
  const c = (col: string) => (flash ? PAL.white : col);
  const breathe = Math.floor(time * 2) % 2;
  g.fillRect(x, y + 30, 40, 2, 'rgba(0,0,0,0.35)');
  if (id === 'wolves') {
    for (const [ox, oy] of [
      [0, 8],
      [14, 0],
    ] as const) {
      const bx = x + ox;
      const by = y + oy + 10;
      g.fillRect(bx + 4, by + 4, 18, 8, c(PAL.stoneDark)); // body
      g.fillRect(bx, by + 1 + breathe, 7, 6, c(PAL.stone)); // head
      g.fillRect(bx - 3, by + 4 + breathe, 4, 2, c(PAL.stone)); // snout
      g.fillRect(bx + 1, by - 1 + breathe, 2, 2, c(PAL.stoneDark)); // ear
      g.pixel(bx + 1, by + 3 + breathe, PAL.red); // eye
      g.fillRect(bx + 5, by + 12, 2, 4, c(PAL.stoneDark));
      g.fillRect(bx + 18, by + 12, 2, 4, c(PAL.stoneDark));
      g.fillRect(bx + 22, by + 4, 5, 2, c(PAL.stone)); // tail
    }
  } else if (id === 'pakkanen') {
    g.fillRect(x + 10, y - 6, 18, 36, c(PAL.ice));
    g.fillRect(x + 12, y - 4, 14, 30, c(PAL.snowLight));
    for (let i = 0; i < 5; i++) g.fillRect(x + 8 + i * 5, y - 12 + (i % 2) * 3, 2, 7, c(PAL.white)); // icicle crown
    g.fillRect(x + 14, y + 2 + breathe, 3, 2, PAL.tealDark);
    g.fillRect(x + 21, y + 2 + breathe, 3, 2, PAL.tealDark);
    g.fillRect(x + 4, y + 8, 6, 3, c(PAL.ice)); // reaching arm
  } else {
    // Hiisi's Elk
    g.fillRect(x + 8, y + 10, 26, 12, c(PAL.bark));
    g.fillRect(x, y + 4 + breathe, 10, 8, c('#6b4a35'));
    g.fillRect(x - 2, y + 8 + breathe, 4, 4, c('#6b4a35'));
    g.pixel(x + 3, y + 6 + breathe, PAL.red);
    g.fillRect(x + 2, y - 4 + breathe, 2, 8, c(PAL.stubble)); // antlers
    g.fillRect(x - 2, y - 4 + breathe, 10, 2, c(PAL.stubble));
    g.fillRect(x + 10, y + 22, 3, 8, c(PAL.bark));
    g.fillRect(x + 28, y + 22, 3, 8, c(PAL.bark));
  }
}
