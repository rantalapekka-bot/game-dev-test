import type { Assets } from '../engine/assets';
import type { Gfx } from '../engine/gfx';
import { Rng } from '../engine/rng';
import { bakeBoard, CELL, drawEyrie, drawSite } from './art';
import { PAL } from './palette';
import type { Threat } from './systems/explore';
import { Terrain, type BoardMap, type SiteKind } from './world/mapgen';

/**
 * How the acts' own lands look on the board (v0.9): Act I's forest is drawn by art.ts as before; Tuonela's black river
 * and the Fells of Pohjola are baked here, from the pack's sheets and tools/art/lands.py's pieces. Also the camp's kota,
 * Act III's sites and the new threats (the eagle's shadow, the näkki, the bear).
 */
const T = 16;
const SNOW = { x: 1 * T, y: 15 * T };
const SNOW_DETAIL = [1, 2, 3, 4].map((c) => ({ x: c * T, y: 19 * T }));
/** board-gen.png's columns (tools/art/generate.py). */
const GEN = { bogA: 0, bogB: 1, fieldA: 2, fieldB: 3, hillA: 4, hillB: 5 } as const;
/** lands.png's columns (tools/art/lands.py PIECES). */
const LAND = { birchA: 0, birchB: 1, deadTree: 2, darkPine: 3, fellA: 4, fellB: 5, copperOre: 6, shard: 7, forge: 8, ukko: 9, oldforge: 10, carving: 11, ironOre: 12 } as const;
const LAND_SITES: Partial<Record<SiteKind, number>> = { shard: LAND.shard, forge: LAND.forge, ukko: LAND.ukko, oldforge: LAND.oldforge, carving: LAND.carving };

/** Bake the board for its land: Act I as art.ts always has, the river and the fells here. */
export function bakeLand(map: BoardMap, assets: Assets): HTMLCanvasElement {
  if (map.land === 'forest') return bakeBoard(map, assets);
  const canvas = document.createElement('canvas');
  canvas.width = map.width * CELL;
  canvas.height = map.height * CELL;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const floor = assets.image('floor');
  const gen = assets.image('boardGen');
  const lands = assets.image('lands');
  const rng = new Rng(`art:${map.land}:${map.seed}`);
  const river = map.land === 'river';
  const t = (x: number, y: number) => map.terrain.get(x, y);
  const isLake = (x: number, y: number) => !map.terrain.inBounds(x, y) || t(x, y) === Terrain.Lake;
  const sites = new Set(map.sites.map((s) => s.pos.y * map.width + s.pos.x));
  const piece = (img: HTMLImageElement, i: number, x: number, y: number) => ctx.drawImage(img, i * CELL, 0, CELL, CELL, x, y, CELL, CELL);

  // Ground: snow, then the lakes (the river's black water, or the fells' frozen tarns, which use the pack's ice).
  const water = river ? assets.image('landWater') : floor;
  const waterAt = river ? { x: 0, y: 0 } : { x: 0, y: 21 * T };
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
        const src = rng.chance(river ? 0.22 : 0.08) ? rng.pick(SNOW_DETAIL) : SNOW;
        ctx.drawImage(floor, src.x, src.y, T, T, px + (q % 2) * T, py + Math.floor(q / 2) * T, T, T);
      }
      if (t(x, y) !== Terrain.Lake) continue;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const col = isLake(x + sx, y) ? 1 : sx < 0 ? 0 : 2;
        const row = isLake(x, y + sy) ? 1 : sy < 0 ? 0 : 2;
        ctx.drawImage(water, waterAt.x + col * T, waterAt.y + row * T, T, T, px + (sx > 0 ? T : 0), py + (sy > 0 ? T : 0), T, T);
      }
      if (river && rng.chance(0.5)) {
        // A slow current on the black water.
        ctx.fillStyle = '#2a3646';
        ctx.fillRect(px + rng.int(4, 18), py + rng.int(6, 24), rng.int(5, 10), 1);
      }
    }

  // Props, row by row so lower things overlap upper ones.
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const px = x * CELL;
      const py = y * CELL;
      const site = sites.has(y * map.width + x);
      switch (t(x, y)) {
        case Terrain.Bog:
          piece(gen, rng.chance(0.5) ? GEN.bogA : GEN.bogB, px, py);
          break;
        case Terrain.Field:
          piece(gen, rng.chance(0.5) ? GEN.fieldA : GEN.fieldB, px, py);
          break;
        case Terrain.Hill:
          if (site) break;
          if (river) piece(gen, rng.chance(0.5) ? GEN.hillA : GEN.hillB, px, py);
          // On the fells, copper ore shows green in the fell sides where there is any to gather, iron ore red with rust.
          else if (map.stock.get(x, y) > 0) piece(lands, map.ironOre.has(y * map.width + x) ? LAND.ironOre : LAND.copperOre, px, py);
          // The bare fell sides, nudged about so the slopes don't read as a grid.
          else piece(lands, rng.chance(0.5) ? LAND.fellA : LAND.fellB, px + rng.int(-3, 3), py + rng.int(-3, 1));
          break;
        case Terrain.Forest:
          if (site) break;
          if (river) piece(lands, rng.chance(0.35) ? LAND.deadTree : LAND.darkPine, px + rng.int(-3, 3), py + rng.int(-6, 0));
          else piece(lands, rng.chance(0.5) ? LAND.birchA : LAND.birchB, px + rng.int(-3, 3), py + rng.int(-4, 0));
          break;
      }
    }

  // The camp's kota at home (Väinölä's house only stands in Act I).
  const v = map.village;
  ctx.drawImage(assets.image('kota'), v.x * CELL - 8, v.y * CELL - 18);

  // The mood: the river land darker and bluer, with mist lying over the water; the fells a little brighter.
  ctx.globalCompositeOperation = river ? 'multiply' : 'screen';
  ctx.fillStyle = river ? '#8e98ae' : '#1c2030';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  if (river)
    for (let y = 0; y < map.height; y++)
      for (let x = 0; x < map.width; x++) {
        if (t(x, y) !== Terrain.Lake || !rng.chance(0.3)) continue;
        ctx.fillStyle = 'rgba(200, 210, 230, 0.14)';
        ctx.fillRect(x * CELL - 10 + rng.int(0, 10), y * CELL + rng.int(4, 24), rng.int(30, 54), rng.int(3, 6));
      }
  // Darkness stays dark after the tint.
  ctx.fillStyle = PAL.void;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (t(x, y) === Terrain.Darkness) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
  return canvas;
}

/** A site, with Act III's own pieces (and the eagle's eyrie); the rest as art.ts draws them. */
export function drawLandSite(g: Gfx, assets: Assets, kind: SiteKind, x: number, y: number, searched: boolean, time = 0): void {
  if (kind === 'eyrie') return drawEyrie(g, assets, x, y, searched);
  const i = LAND_SITES[kind];
  if (i === undefined) return drawSite(g, assets, kind, x, y, searched, time);
  g.image(assets.image('lands'), i * CELL, 0, CELL, CELL, x, y, { alpha: searched ? 0.45 : 1 });
  if (searched) return;
  if (kind === 'forge') {
    // Smoke from the chimney.
    for (let k = 0; k < 3; k++) {
      const p = (time * 0.6 + k / 3) % 1;
      g.withAlpha(0.5 * (1 - p), () => g.fillRect(x + 13 + Math.round(Math.sin((time + k) * 2) * 2), y + 4 - Math.round(p * 14), 3, 3, PAL.dim));
    }
  } else if (kind === 'shard' || kind === 'carving') {
    // A glint, so the bright mill's shard and the old carving catch the eye.
    const p = (time * (kind === 'shard' ? 1.1 : 0.5) + x * 0.011) % 1;
    if (p < 0.3) g.withAlpha(1 - Math.abs(p - 0.15) * 6, () => {
      g.fillRect(x + 16, y + (kind === 'shard' ? 8 : 9), 1, 5, PAL.white);
      g.fillRect(x + 14, y + (kind === 'shard' ? 10 : 11), 5, 1, PAL.white);
    });
  }
}

/**
 * The eagle's silhouette seen from below, in its own pixels: u along the flight (the head at +u), v across it (the
 * wings), `span` the half wingspan. A sea eagle soaring: a short body and hooked head, a wedge of tail, long broad wings
 * held straight out, and the splayed primaries ("fingers") at each tip.
 */
function eagleShape(u: number, v: number, span: number): boolean {
  const av = Math.abs(v);
  if (av > span) return false;
  // The body (a short spindle), the head and the beak.
  if ((u / 10) ** 2 + (v / 3.4) ** 2 < 1) return true;
  if ((u - 10) ** 2 + v ** 2 < 2.6 ** 2) return true;
  if (u >= 11 && u < 14 && av < 1.2) return true;
  // The tail: a wedge, widening behind the body, its end rounded.
  if (u < -6 && u > -17 + av * 0.6 && av < 2.5 + (-6 - u) * 0.3) return true;
  const inner = span * 0.75;
  // The broad wing: a straight leading edge, swept a little back, and a trailing edge that bulges near the body.
  const lead = (d: number) => 6 - d * 0.05;
  const trail = (d: number) => -8 - 2.5 * Math.max(0, 1 - d / (inner * 0.5)) + d * 0.1;
  if (av <= inner) return u < lead(av) && u > trail(av);
  // Five fingers at the tip, splayed like a hand, with sky between them.
  const k = (av - inner) / (span - inner); // 0 at the wrist, 1 at the tip
  const mid = (lead(inner) + trail(inner)) / 2;
  const half = ((lead(inner) - trail(inner)) / 2) * (1 + 0.7 * k);
  const along = (mid + half - u) / (2 * half); // 0 at the leading edge, 1 at the trailing edge
  if (along < 0 || along >= 1) return false;
  const finger = Math.floor(along * 5);
  const reach = [0.8, 1, 0.95, 0.8, 0.55][finger]!; // the middle fingers are the longest
  const inGap = (along * 5) % 1 > 0.68;
  return k <= reach && (k < 0.15 || !inGap);
}

/**
 * Louhi's eagle's shadow (act3.md §2), flat on the snow: an eagle's silhouette with spread wings, flying along (dx, dy),
 * centred on (cx, cy) in pixels. Only darkness, no colour and no outline, soft at the edges (each pixel's share of the
 * shape, sampled 3x3, sets how dark it is). Its wings span the reach of its strike (THREATS.eagle.reach).
 */
export function drawEagleShadow(g: Gfx, cx: number, cy: number, dx: number, dy: number, time: number, alpha = 1): void {
  const len = Math.hypot(dx, dy) || 1;
  const fx = dx / len;
  const fy = dy / len;
  // It soars: the wings only flex now and then, never flap.
  const span = 30 * (1 - 0.05 * (0.5 + 0.5 * Math.sin(time * 1.7)));
  const R = 32;
  const DARK = [0, 0.13, 0.26, 0.4];
  const level = (px: number, py: number): number => {
    let n = 0;
    for (const sy of [0.17, 0.5, 0.83])
      for (const sx of [0.17, 0.5, 0.83]) {
        const x = px + sx;
        const y = py + sy;
        if (eagleShape(x * fx + y * fy, -x * fy + y * fx, span)) n++;
      }
    return n === 0 ? 0 : n <= 3 ? 1 : n <= 6 ? 2 : 3;
  };
  const x0 = Math.round(cx);
  const y0 = Math.round(cy);
  // Runs of one darkness along each row, drawn per level so each pixel is darkened once.
  const runs: [number, number, number, number][] = [];
  for (let py = -R; py < R; py++) {
    let start = -R;
    let cur = 0;
    for (let px = -R; px <= R; px++) {
      const l = px < R ? level(px, py) : 0;
      if (l === cur) continue;
      if (cur) runs.push([cur, start, py, px - start]);
      cur = l;
      start = px;
    }
  }
  for (let l = 1; l <= 3; l++)
    g.withAlpha(DARK[l]! * alpha, () => {
      for (const [rl, px, py, w] of runs) if (rl === l) g.fillRect(x0 + px, y0 + py, w, 1, PAL.void);
    });
}

/** A pixel as one number (for a set): rows of KEY_ROW, shifted by KEY_OFF so a path running off the map's edge works. */
const KEY_ROW = 1 << 14;
const KEY_OFF = 4096;

/**
 * The eagle's coming path (the tell): a line of chevrons on the ground ahead of the shadow, pointing the way it flies
 * and drifting forward, palest far ahead. Pale enough to show over the dark as well as on the snow.
 */
export function drawEaglePath(g: Gfx, t: Threat, time: number): void {
  const dx = t.tx - t.x;
  const dy = t.ty - t.y;
  const len = Math.hypot(dx, dy);
  if (len < 1.5) return;
  const fx = dx / len;
  const fy = dy / len;
  const steps = Math.min(10, Math.floor(len));
  for (let i = 2; i <= steps; i++) {
    const k = i - ((time * 1.3) % 1);
    const x = (t.x + fx * k) * CELL;
    const y = (t.y + fy * k) * CELL;
    // A chevron: two arms swept back from its point.
    // Its pixels, each once (the arms' 2x2 dots overlap), so the alpha stays even.
    const px = new Set<number>();
    for (let a = 0; a <= 4; a++)
      for (const side of [-1, 1]) {
        const ax = Math.round(x - a * 1.5 * fx - side * a * 2 * fy) - 1;
        const ay = Math.round(y - a * 1.5 * fy + side * a * 2 * fx) - 1;
        for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) px.add((ay + oy + KEY_OFF) * KEY_ROW + ax + ox + KEY_OFF);
      }
    g.withAlpha(0.75 * (1 - (i - 2) / (steps - 1)), () => {
      for (const p of px) g.fillRect((p % KEY_ROW) - KEY_OFF, Math.floor(p / KEY_ROW) - KEY_OFF, 1, 1, PAL.dusk);
    });
  }
}

/** The näkki under the ice: a long dark shape gliding, with two pale eyes (x, y: its centre in pixels). */
export function drawNakki(g: Gfx, x: number, y: number, time: number): void {
  const w = Math.round(Math.sin(time * 4) * 2);
  g.withAlpha(0.55, () => {
    g.fillRect(x - 9 + w, y - 3, 18, 6, PAL.void);
    g.fillRect(x - 6, y - 4, 12, 8, PAL.void);
    g.fillRect(x + 8 + w, y - 1, 5, 2, PAL.void);
  });
  g.pixel(x - 4, y - 1, PAL.verdigris);
  g.pixel(x - 1, y - 1, PAL.verdigris);
}

/**
 * The näkki rising (the tell): rings on the lake tile at (tx, ty), and a red line on each shore tile its grab will hit.
 * `left` is the seconds until the grab, `total` the warning time.
 */
export function drawRipples(g: Gfx, tx: number, ty: number, shores: { x: number; y: number }[], left: number, total: number, time: number): void {
  const cx = tx * CELL + CELL / 2;
  const cy = ty * CELL + CELL / 2;
  for (let i = 0; i < 3; i++) {
    const p = (time * 1.5 + i / 3) % 1;
    const r = Math.round(3 + p * 12);
    g.withAlpha(0.8 * (1 - p), () => {
      g.fillRect(cx - r, cy - 1, r * 2, 1, PAL.ice);
      g.fillRect(cx - r + 2, cy + Math.round(r / 2), r * 2 - 4, 1, PAL.ice);
      g.fillRect(cx - r + 2, cy - Math.round(r / 2) - 1, r * 2 - 4, 1, PAL.ice);
    });
  }
  const urgency = 1 - Math.max(0, left) / total;
  const blink = Math.floor(time * (4 + urgency * 8)) % 2 === 0;
  for (const s of shores)
    g.withAlpha(0.25 + 0.4 * urgency * (blink ? 1 : 0.5), () => {
      g.fillRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, 2, PAL.red);
      g.fillRect(s.x * CELL + 2, s.y * CELL + CELL - 4, CELL - 4, 2, PAL.red);
      g.fillRect(s.x * CELL + 2, s.y * CELL + 4, 2, CELL - 8, PAL.red);
      g.fillRect(s.x * CELL + CELL - 4, s.y * CELL + 4, 2, CELL - 8, PAL.red);
    });
}

/**
 * Otso on the map (x, y: his feet, in pixels). Asleep: a dark mound with snow on his back and breath-steam. Awake: the
 * duel's bear sprite (generated/otso.png, 2 frames of 44x28, facing left), up on his hind legs while he rears.
 */
export function drawBear(g: Gfx, assets: Assets, t: Threat, x: number, y: number, faceLeft: boolean, time: number): void {
  if (t.state === 'sleep' || t.state === 'out') {
    const brown = '#4a3326';
    g.fillRect(x - 10, y - 8, 20, 8, '#2e1f17');
    g.fillRect(x - 8, y - 10, 16, 4, brown);
    g.fillRect(x + 6, y - 7, 5, 4, brown);
    g.fillRect(x - 9, y - 11, 7, 2, PAL.snowLight);
    const p = (time * 0.5) % 1;
    g.withAlpha(0.6 * (1 - p), () => g.fillRect(x + 12 + Math.round(p * 4), y - 6 - Math.round(p * 8), 3, 2, PAL.snowLight));
    return;
  }
  const rear = t.state === 'rear';
  const frame = t.state === 'chase' ? Math.floor(time * 6) % 2 : 0;
  // Rearing: drawn taller (stretched up), the tell before the charge.
  const h = rear ? 36 : 28;
  g.image(assets.image('otso'), frame * 44, 0, 44, 28, x - 22, y - h, { flipX: !faceLeft, w: 44, h });
}
