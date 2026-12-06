import type { Assets } from '../engine/assets';
import type { Gfx } from '../engine/gfx';
import { LightLayer, type Light } from '../engine/light';
import { pointInRect, rect, type Rect } from '../engine/math';
import { Rng } from '../engine/rng';
import { bakeVillageGround, Dir, drawBonfire, drawCharacter } from './art';
import type { ImageKey } from './assets';
import type { BuildingId } from './data/progress';
import { SPEAKERS } from './data/story';
import { VILLAGER_IDS, type VillagerId } from './data/talk';
import { PAL } from './palette';
import { WalkMap, type Facing, type Point, type VillageWalker } from './villageWalk';

/**
 * Väinölä drawn from above, and walked about in (v0.8). The human asked first to see the village grow (the v0.7 village
 * rating was 2), then for the village to be the place itself: buildings you go into, and people to talk to. Each
 * building level adds a piece you can see, built pieces rise out of the snow, villagers come out as the village grows,
 * and the apprentice walks between the places. Presentation only: the levels come from the campaign, the walking rules
 * from villageWalk.ts.
 */
export const VIEW = { w: 616, h: 296 };

type Src = { x: number; y: number; w: number; h: number; sheet?: ImageKey };
// Pieces of the pack's house and camp tilesets, and of our generated art.
const LONGHOUSE: Src = { x: 400, y: 224, w: 64, h: 80 };
const ELDER_HUT: Src = { x: 0, y: 0, w: 64, h: 80, sheet: 'elderHut' };
const SINGING_STONE: Src = { x: 0, y: 0, w: 48, h: 40, sheet: 'singingStone' };
const OVEN: Src = { x: 464, y: 64, w: 48, h: 64 };
const KILN: Src = { x: 496, y: 200, w: 32, h: 40 };
const TOOL_RACK: Src = { x: 224, y: 200, w: 32, h: 24 };
const SKI_RACK: Src = { x: 224, y: 168, w: 32, h: 24 };
const CABIN: Src = { x: 304, y: 304, w: 48, h: 48 };
/** The camp sheet's dark plank hut, low like a smoke sauna. */
const SAUNA: Src = { x: 112, y: 0, w: 48, h: 48, sheet: 'camp' };
const BENCH: Src = { x: 496, y: 240, w: 32, h: 16 };
const LOGS: Src = { x: 496, y: 256, w: 32, h: 16 };
const BIG_LOG: Src = { x: 496, y: 304, w: 32, h: 16 };
const TOWER: Src = { x: 256, y: 96, w: 48, h: 80 };
const CAIRN: Src = { x: 8 * 32, y: 0, w: 32, h: 32, sheet: 'boardGen' };

/** A piece placed in the view: drawn from its top-left, sorted by its base. */
interface Piece {
  src: Src | 'sledge';
  x: number;
  y: number;
  w: number;
  h: number;
}
const place = (src: Src, x: number, y: number): Piece => ({ src, x, y, w: src.w, h: src.h });

/** What each building shows at each level (index 0 = level 1), where its door is, and its glow. */
interface Slot {
  levels: Piece[][];
  /** Where you stand to go in: just in front of the door. */
  door: Point;
  plot: Rect;
  lights: { level: number; x: number; y: number; radius: number }[];
  smoke: { level: number; x: number; y: number }[];
}

const SLOTS: Record<BuildingId, Slot> = {
  smithy: {
    levels: [[place(OVEN, 30, 104)], [place(KILN, 84, 128), place(TOOL_RACK, 30, 176)]],
    door: { x: 54, y: 172 },
    plot: rect(30, 144, 48, 24),
    lights: [
      { level: 1, x: 54, y: 158, radius: 34 },
      { level: 2, x: 100, y: 160, radius: 22 },
    ],
    smoke: [
      { level: 1, x: 52, y: 102 },
      { level: 2, x: 98, y: 126 },
    ],
  },
  skis: {
    levels: [[place(CABIN, 468, 52), place(SKI_RACK, 520, 74)], [{ src: 'sledge', x: 430, y: 90, w: 30, h: 14 }, place(LOGS, 524, 100)]],
    door: { x: 492, y: 106 },
    plot: rect(468, 76, 48, 24),
    lights: [{ level: 1, x: 490, y: 74, radius: 16 }],
    smoke: [],
  },
  sauna: {
    levels: [[place(SAUNA, 442, 198)], [place(BENCH, 402, 252), place(BIG_LOG, 398, 226)]],
    door: { x: 466, y: 250 },
    plot: rect(442, 222, 48, 24),
    lights: [{ level: 1, x: 466, y: 236, radius: 22 }],
    smoke: [{ level: 1, x: 465, y: 198 }],
  },
  lookout: {
    levels: [[place(CAIRN, 176, 222)], [place(TOWER, 208, 176)]],
    door: { x: 192, y: 260 },
    plot: rect(176, 230, 32, 24),
    lights: [{ level: 2, x: 232, y: 188, radius: 28 }],
    smoke: [],
  },
};

const BONFIRE = { x: 308, y: 184 };
const HALL = place(LONGHOUSE, 276, 34);
const ELDER = place(ELDER_HUT, 124, 28);
/** The singing stone, at the village's edge by the way out: where each moon's challenger comes. */
const STONE = place(SINGING_STONE, 62, 222);
/** Old Hilja and Hiillos stand at the fire (their sprites' top-left corners). */
const HILJA = { x: 270, y: 168 };
const HIILLOS = { x: 330, y: 168 };
const POND = { x: 508, y: 196, cols: 4, rows: 4 };
/** Where the path comes in through the trees, at the bottom. */
const GAP: [number, number] = [284, 336];
/** Where the apprentice comes in, and first stops. */
export const ENTRANCE: Point = { x: 310, y: 290 };
export const ARRIVE: Point = { x: 310, y: 246 };
/** Seconds a new piece takes to rise out of the snow. */
const RISE = 0.7;
/** Villagers who only walk about, more as the village grows (the ones to talk to stand still, below). */
const WALKERS: ImageKey[] = ['villager', 'woman', 'villager3'];
/**
 * The villagers to talk to (data/talk.ts): where each stands (feet), which way they face, and where the apprentice
 * stands to talk to them. The child by the fire, the hunter by the way out, the old fisher at the pond.
 */
export const VILLAGERS: Record<VillagerId, { sheet: ImageKey; at: Point; dir: Dir; stand: Point }> = {
  child: { sheet: 'child', at: { x: 266, y: 222 }, dir: Dir.Down, stand: { x: 266, y: 240 } },
  hunter: { sheet: 'caveman', at: { x: 378, y: 256 }, dir: Dir.Left, stand: { x: 362, y: 262 } },
  fisher: { sheet: 'oldMan', at: { x: 540, y: 192 }, dir: Dir.Down, stand: { x: 522, y: 186 } },
};

/** A place in Väinölä the apprentice can go to: a building, or someone to talk to. */
export type PlaceId = BuildingId | 'hall' | 'elder' | 'hiillos' | 'hilja' | 'stone' | VillagerId;

export interface Place {
  id: PlaceId;
  name: string;
  /** What can be clicked. */
  hit: Rect;
  /** Where the apprentice stands to go in or to talk. */
  stand: Point;
}

const BUILDING_NAMES: Record<BuildingId, string> = { smithy: 'The smithy', skis: 'The ski-maker', sauna: 'The sauna', lookout: 'The lookout' };

/** The bounds of what a building shows up to a level (all of it by default), and its plot. */
function slotBounds(s: Slot, level = s.levels.length): Rect {
  const pieces = s.levels.slice(0, level).flat();
  const x0 = Math.min(s.plot.x, ...pieces.map((p) => p.x));
  const y0 = Math.min(s.plot.y, ...pieces.map((p) => p.y));
  const x1 = Math.max(s.plot.x + s.plot.w, ...pieces.map((p) => p.x + p.w));
  const y1 = Math.max(s.plot.y + s.plot.h, ...pieces.map((p) => p.y + p.h));
  return rect(x0, y0, x1 - x0, y1 - y0);
}

export const PLACES: readonly Place[] = [
  { id: 'hall', name: 'The longhouse', hit: rect(HALL.x, HALL.y, HALL.w, HALL.h), stand: { x: 300, y: 122 } },
  { id: 'elder', name: "Old Hilja's hut", hit: rect(ELDER.x, ELDER.y, ELDER.w, ELDER.h), stand: { x: 150, y: 116 } },
  { id: 'hiillos', name: 'Hiillos', hit: rect(HIILLOS.x - 2, HIILLOS.y - 4, 20, 24), stand: { x: 340, y: 200 } },
  { id: 'hilja', name: 'Old Hilja', hit: rect(HILJA.x - 2, HILJA.y - 4, 20, 24), stand: { x: 276, y: 200 } },
  { id: 'stone', name: 'The singing stone', hit: rect(STONE.x, STONE.y, STONE.w, STONE.h), stand: { x: 112, y: 254 } },
  ...VILLAGER_IDS.map((id) => ({ id, name: SPEAKERS[id].name, hit: rect(VILLAGERS[id].at.x - 10, VILLAGERS[id].at.y - 18, 20, 24), stand: VILLAGERS[id].stand })),
  ...(Object.entries(SLOTS) as [BuildingId, Slot][]).map(([id, s]) => ({ id, name: BUILDING_NAMES[id], hit: slotBounds(s), stand: s.door })),
];

export const placeById = (id: PlaceId): Place => PLACES.find((p) => p.id === id)!;

/** Someone to talk to, not a building. */
export const isPerson = (id: PlaceId): boolean => id === 'hiillos' || id === 'hilja' || (VILLAGER_IDS as readonly string[]).includes(id);

export const isVillager = (id: PlaceId): id is VillagerId => (VILLAGER_IDS as readonly string[]).includes(id);

/** The feet-level part of a piece that can't be walked through. */
const footprint = (p: { x: number; y: number; w: number; h: number }): Rect => {
  const foot = Math.min(28, Math.round(p.h * 0.5));
  return rect(p.x + 3, p.y + p.h - foot, p.w - 6, foot - 3);
};

/** What can't be walked through, with the village built up to these levels. */
export function blocks(levels: Levels): Rect[] {
  const out: Rect[] = [
    // The trees around the village, with the opening where the path comes in.
    rect(0, 0, VIEW.w, 22),
    rect(0, 0, 14, VIEW.h),
    rect(VIEW.w - 16, 0, 16, VIEW.h),
    rect(0, VIEW.h - 18, GAP[0], 18),
    rect(GAP[1], VIEW.h - 18, VIEW.w - GAP[1], 18),
    rect(POND.x, POND.y, POND.cols * 16, POND.rows * 16),
    rect(BONFIRE.x - 10, BONFIRE.y - 8, 20, 12),
    rect(HILJA.x + 3, HILJA.y + 10, 10, 6),
    rect(HIILLOS.x + 3, HIILLOS.y + 10, 10, 6),
    footprint(HALL),
    footprint(ELDER),
    rect(STONE.x + 6, STONE.y + 12, STONE.w - 12, 22),
    ...VILLAGER_IDS.map((id) => rect(VILLAGERS[id].at.x - 5, VILLAGERS[id].at.y - 4, 10, 6)),
  ];
  for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][])
    s.levels.forEach((pieces, i) => {
      if (i < levels[id]) for (const p of pieces) out.push(footprint(p));
    });
  return out;
}

interface Walker {
  sheet: ImageKey;
  x: number;
  y: number;
  target: Point;
  wait: number;
  dir: Dir;
  moving: boolean;
}

export type Levels = Record<BuildingId, number>;

const FACING_DIR: Record<Facing, Dir> = { down: Dir.Down, up: Dir.Up, left: Dir.Left, right: Dir.Right };

export class VillageView {
  private ground: HTMLCanvasElement | null = null;
  private light: LightLayer | null = null;
  private time = 0;
  private shown: Levels;
  /** Pieces rising right now: building, level and seconds since it began. */
  private rising: { id: BuildingId; level: number; t: number }[] = [];
  private puffs: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  private walkers: Walker[] = [];
  private readonly rng: Rng;
  /** Where can be walked, rebuilt when a building rises. */
  map: WalkMap;

  constructor(
    private readonly seed: string,
    levels: Levels,
  ) {
    this.shown = { ...levels };
    this.rng = new Rng(`village-view:${seed}`);
    this.map = new WalkMap(VIEW.w, VIEW.h, blocks(levels));
    this.syncWalkers(levels, false);
  }

  /** How many villagers walk about: more as the village grows. */
  static walkers(levels: Levels): number {
    const total = Object.values(levels).reduce((a, b) => a + b, 0);
    return Math.min(WALKERS.length, Math.floor(Math.max(0, total - 1) / 2));
  }

  /** What can be clicked for a place: a building's plot and what stands on it so far. */
  static hit(p: Place, levels: Levels): Rect {
    return p.id in SLOTS ? slotBounds(SLOTS[p.id as BuildingId], levels[p.id as BuildingId]) : p.hit;
  }

  /** The place under a point (screen coordinates, with the view drawn at ox, oy). People first, as they're small. */
  placeAt(mx: number, my: number, ox: number, oy: number, levels: Levels): Place | null {
    const at = (p: Place) => pointInRect(mx - ox, my - oy, VillageView.hit(p, levels));
    return PLACES.find((p) => isPerson(p.id) && at(p)) ?? PLACES.find(at) ?? null;
  }

  update(dt: number, levels: Levels): void {
    this.time += dt;
    let rose = false;
    for (const id of Object.keys(levels) as BuildingId[])
      while (this.shown[id] < levels[id]) {
        this.shown[id]++;
        rose = true;
        this.rising.push({ id, level: this.shown[id], t: 0 });
        for (const p of SLOTS[id].levels[this.shown[id] - 1] ?? []) this.puff(p.x + p.w / 2, p.y + p.h, p.w);
      }
    if (rose) this.map = new WalkMap(VIEW.w, VIEW.h, blocks(levels));
    for (const r of this.rising) r.t += dt;
    this.rising = this.rising.filter((r) => r.t < RISE);
    for (const p of this.puffs) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 30 * dt;
      p.life -= dt;
    }
    this.puffs = this.puffs.filter((p) => p.life > 0);
    this.syncWalkers(levels, true);
    for (const w of this.walkers) this.walk(w, dt, levels);
  }

  private puff(cx: number, base: number, width: number): void {
    for (let i = 0; i < 14; i++)
      this.puffs.push({ x: cx + this.rng.float(-width / 2, width / 2), y: base - this.rng.float(0, 6), vx: this.rng.float(-20, 20), vy: this.rng.float(-40, -10), life: this.rng.float(0.4, 0.9) });
  }

  private syncWalkers(levels: Levels, fromDoor: boolean): void {
    const want = VillageView.walkers(levels);
    while (this.walkers.length < want) {
      const start = fromDoor ? placeById('hall').stand : this.spot(levels);
      this.walkers.push({ sheet: WALKERS[this.walkers.length]!, x: start.x, y: start.y, target: this.spot(levels), wait: this.rng.float(0, 2), dir: Dir.Down, moving: false });
    }
  }

  /** Somewhere a villager might go: near the fire, the longhouse, Hilja's hut, or a building that stands. */
  private spot(levels: Levels): Point {
    const spots: Point[] = [placeById('hall').stand, placeById('elder').stand, { x: 248, y: 200 }, { x: 356, y: 214 }, { x: 310, y: 224 }, { x: 390, y: 160 }];
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) if (levels[id] > 0) spots.push(s.door);
    const p = this.rng.pick(spots);
    return { x: p.x + this.rng.int(-6, 6), y: p.y + this.rng.int(-4, 4) };
  }

  /** Villagers stroll in straight lines between open spots. */
  private walk(w: Walker, dt: number, levels: Levels): void {
    if (w.wait > 0) {
      w.wait -= dt;
      w.moving = false;
      return;
    }
    const dx = w.target.x - w.x;
    const dy = w.target.y - w.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) {
      w.wait = this.rng.float(1, 4);
      w.target = this.spot(levels);
      return;
    }
    const step = Math.min(d, 16 * dt);
    w.x += (dx / d) * step;
    w.y += (dy / d) * step;
    w.moving = true;
    w.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? Dir.Right : Dir.Left) : dy > 0 ? Dir.Down : Dir.Up;
  }

  /**
   * Draw the village at (ox, oy): the ground, what stands, the people (the apprentice among them), the night, then
   * a mark over each place with something to do, and the name of the place under the mouse.
   */
  render(g: Gfx, assets: Assets, ox: number, oy: number, levels: Levels, you: VillageWalker, hover: PlaceId | null, marks: ReadonlySet<PlaceId>): void {
    if (!this.ground) this.ground = bakeVillageGround(assets, VIEW.w, VIEW.h, this.seed, POND, GAP);
    if (!this.light) this.light = new LightLayer(g.width, g.height);
    g.pushOffset(-ox, -oy);
    g.image(this.ground, 0, 0, VIEW.w, VIEW.h, 0, 0);
    this.drawPaths(g, levels);

    // Plots waiting to be built, then everything standing, back to front.
    const draws: { base: number; draw: () => void }[] = [];
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) {
      if (levels[id] === 0) this.drawPlot(g, s.plot, hover === id);
      s.levels.forEach((pieces, i) => {
        if (i >= this.shown[id]) return;
        const rise = this.rising.find((r) => r.id === id && r.level === i + 1);
        const reveal = rise ? 1 - (1 - rise.t / RISE) ** 2 : 1;
        for (const p of pieces) draws.push({ base: p.y + p.h, draw: () => this.drawPiece(g, assets, p, reveal) });
      });
    }
    draws.push({ base: HALL.y + HALL.h, draw: () => this.drawPiece(g, assets, HALL, 1) });
    draws.push({ base: ELDER.y + ELDER.h, draw: () => this.drawPiece(g, assets, ELDER, 1) });
    draws.push({ base: STONE.y + 34, draw: () => this.drawPiece(g, assets, STONE, 1) });
    draws.push({ base: BONFIRE.y, draw: () => drawBonfire(g, BONFIRE.x, BONFIRE.y, this.time, true) });
    draws.push({ base: HILJA.y + 16, draw: () => drawCharacter(g, assets.image('elder'), HILJA.x, HILJA.y, Dir.Right) });
    draws.push({ base: HIILLOS.y + 16, draw: () => drawCharacter(g, assets.image('hiillos'), HIILLOS.x, HIILLOS.y, Dir.Left) });
    for (const id of VILLAGER_IDS) {
      const v = VILLAGERS[id];
      draws.push({ base: v.at.y, draw: () => drawCharacter(g, assets.image(v.sheet), v.at.x - 8, v.at.y - 14, v.dir) });
    }
    for (const w of this.walkers)
      draws.push({ base: w.y, draw: () => drawCharacter(g, assets.image(w.sheet), Math.round(w.x) - 8, Math.round(w.y) - 14, w.dir, { walkFrame: w.moving ? Math.floor(this.time * 6) : 0 }) });
    draws.push({
      base: you.y,
      draw: () => drawCharacter(g, assets.image('apprentice'), Math.round(you.x) - 8, Math.round(you.y) - 14, FACING_DIR[you.facing], { walkFrame: you.moving ? Math.floor(this.time * 8) : 0 }),
    });
    draws.sort((a, b) => a.base - b.base);
    for (const d of draws) d.draw();

    // Smoke from what stands, and snow thrown up by what was just built.
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) for (const sm of s.smoke) if (this.shown[id] >= sm.level) this.smoke(g, sm.x, sm.y, sm.x * 0.01);
    this.smoke(g, HALL.x + 46, HALL.y + 4, 0.5);
    this.smoke(g, ELDER.x + 32, ELDER.y + 2, 0.2);
    for (const p of this.puffs) g.withAlpha(Math.min(1, p.life * 2), () => g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2, PAL.snowLight));
    g.popOffset();

    // The night, with the fire, the windows and the forge cut out of it, and a little light around the apprentice.
    const flick = Math.floor(this.time * 8) % 3;
    const lights: Light[] = [
      { x: ox + BONFIRE.x, y: oy + BONFIRE.y - 12, radius: 130 + flick, intensity: 0.95 },
      { x: ox + HALL.x + 32, y: oy + HALL.y + 62, radius: 22, intensity: 0.7 },
      { x: ox + ELDER.x + 26, y: oy + ELDER.y + 62, radius: 20, intensity: 0.7 },
      // The stone's carvings glow a little.
      { x: ox + STONE.x + 22, y: oy + STONE.y + 20, radius: 18 + (Math.floor(this.time * 2) % 2), intensity: 0.45 },
      { x: ox + you.x, y: oy + you.y - 8, radius: 26, intensity: 0.6 },
    ];
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][])
      for (const l of s.lights) if (this.shown[id] >= l.level) lights.push({ x: ox + l.x, y: oy + l.y, radius: l.radius + (id === 'smithy' ? flick : 0), intensity: 0.75 });
    g.ctx.save();
    g.ctx.beginPath();
    g.ctx.rect(ox, oy, VIEW.w, VIEW.h);
    g.ctx.clip();
    this.light.render(g, PAL.night, 0.7, lights);
    g.ctx.restore();
    g.strokeRect(ox - 1, oy - 1, VIEW.w + 2, VIEW.h + 2, PAL.night3);

    // On top of the night: marks over places with something to do, and the name of the place under the mouse.
    const bob = Math.round(Math.sin(this.time * 4) * 2);
    for (const p of PLACES) {
      if (!marks.has(p.id)) continue;
      const hit = VillageView.hit(p, levels);
      const mx = ox + hit.x + hit.w / 2;
      const my = oy + hit.y - 8 + bob;
      g.fillRect(mx - 4, my - 5, 9, 12, PAL.night0);
      g.strokeRect(mx - 4, my - 5, 9, 12, PAL.amber);
      g.text('!', mx + 1, my - 3, { color: PAL.amber, align: 'center' });
    }
    if (hover) {
      const p = placeById(hover);
      const hit = VillageView.hit(p, levels);
      const built = !(p.id in SLOTS) || levels[p.id as BuildingId] > 0;
      const label = built ? p.name : `${p.name} (not built)`;
      const tx = ox + hit.x + hit.w / 2;
      const ty = oy + Math.max(4, hit.y - (marks.has(p.id) ? 26 : 12));
      const w = g.font.measure(label) + 8;
      g.fillRect(Math.round(tx - w / 2), ty - 2, w, 13, PAL.night0);
      g.strokeRect(Math.round(tx - w / 2), ty - 2, w, 13, PAL.gold);
      g.text(label, tx, ty + 1, { color: PAL.gold, align: 'center' });
    }
  }

  private drawPiece(g: Gfx, assets: Assets, p: Piece, reveal: number): void {
    if (p.src === 'sledge') return this.drawSledge(g, p.x, p.y, reveal);
    const s = p.src;
    const img = assets.image(s.sheet ?? 'house');
    // Rising out of the snow: the top of the piece shows first, at ground level.
    const vis = Math.max(1, Math.round(s.h * reveal));
    g.image(img, s.x, s.y, s.w, vis, p.x, p.y + s.h - vis);
  }

  private drawSledge(g: Gfx, x: number, y: number, reveal: number): void {
    g.withAlpha(reveal, () => {
      g.fillRect(x + 2, y + 4, 24, 6, PAL.bark);
      g.fillRect(x + 2, y + 4, 24, 1, '#7b473c');
      g.fillRect(x, y + 11, 30, 2, PAL.stoneDark); // the runners
      g.fillRect(x + 28, y + 8, 2, 4, PAL.stoneDark);
      g.fillRect(x + 6, y, 16, 4, PAL.snowLight); // a load under snow
    });
  }

  /** An empty plot: stakes at the corners and a line trodden in the snow. Brighter when pointed at. */
  private drawPlot(g: Gfx, r: Rect, lit: boolean): void {
    const c = lit ? PAL.gold : PAL.snowDark;
    for (let x = r.x; x < r.x + r.w; x += 4) {
      g.pixel(x, r.y, c);
      g.pixel(x, r.y + r.h - 1, c);
    }
    for (let y = r.y; y < r.y + r.h; y += 4) {
      g.pixel(r.x, y, c);
      g.pixel(r.x + r.w - 1, y, c);
    }
    for (const [sx, sy] of [[r.x, r.y], [r.x + r.w - 2, r.y], [r.x, r.y + r.h - 6], [r.x + r.w - 2, r.y + r.h - 6]] as const) g.fillRect(sx, sy - 2, 2, 6, PAL.bark);
  }

  /** Paths trodden from the fire to the longhouse, Hilja's hut, the way out, and each building that stands. */
  private drawPaths(g: Gfx, levels: Levels): void {
    const path = (to: Point) => {
      const steps = Math.ceil(Math.hypot(to.x - BONFIRE.x, to.y - BONFIRE.y) / 3);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(BONFIRE.x + (to.x - BONFIRE.x) * t);
        const y = Math.round(BONFIRE.y + (to.y - BONFIRE.y) * t);
        g.withAlpha(0.35, () => g.fillRect(x - 3, y - 1, 6, 3, PAL.snowDark));
      }
    };
    path(placeById('hall').stand);
    path(placeById('elder').stand);
    path(placeById('stone').stand);
    path({ x: ENTRANCE.x, y: VIEW.h });
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) if (levels[id] > 0) path(s.door);
  }

  private smoke(g: Gfx, x: number, y: number, phase: number): void {
    for (let i = 0; i < 3; i++) {
      const t = (this.time * 0.5 + i / 3 + phase) % 1;
      g.withAlpha(0.5 * (1 - t), () => g.fillRect(x + Math.round(Math.sin((this.time + i) * 2) * 2), y - Math.round(t * 14), 3, 3, PAL.dim));
    }
  }
}
