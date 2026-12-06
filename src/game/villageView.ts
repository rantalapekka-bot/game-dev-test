import type { Assets } from '../engine/assets';
import type { Gfx } from '../engine/gfx';
import { LightLayer, type Light } from '../engine/light';
import { pointInRect, rect, type Rect } from '../engine/math';
import { Rng } from '../engine/rng';
import { bakeVillageGround, Dir, drawBonfire, drawCharacter } from './art';
import type { ImageKey } from './assets';
import type { BuildingId } from './data/progress';
import { PAL } from './palette';

/**
 * Väinölä drawn from above (v0.8, the human's pick after the v0.7 village rating of 2: "not very apparent how the
 * village gets built up"). Each building level adds a piece you can see, built pieces rise out of the snow, and
 * villagers come out as the village grows. Presentation only: the levels come from the campaign.
 */
export const VIEW = { w: 380, h: 296 };

type Src = { x: number; y: number; w: number; h: number; sheet?: ImageKey };
// Pieces of the pack's house tileset (and one from our generated board pieces).
const LONGHOUSE: Src = { x: 400, y: 224, w: 64, h: 80 };
const OVEN: Src = { x: 464, y: 64, w: 48, h: 64 };
const KILN: Src = { x: 496, y: 200, w: 32, h: 40 };
const TOOL_RACK: Src = { x: 224, y: 200, w: 32, h: 24 };
const SKI_RACK: Src = { x: 224, y: 168, w: 32, h: 24 };
const CABIN: Src = { x: 304, y: 304, w: 48, h: 48 };
const SAUNA: Src = { x: 3, y: 120, w: 42, h: 40 };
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
  door: { x: number; y: number };
  plot: Rect;
  lights: { level: number; x: number; y: number; radius: number }[];
  smoke: { level: number; x: number; y: number }[];
}

const SLOTS: Record<BuildingId, Slot> = {
  smithy: {
    levels: [[place(OVEN, 34, 52)], [place(KILN, 88, 76), place(TOOL_RACK, 40, 122)]],
    door: { x: 58, y: 120 },
    plot: rect(34, 92, 48, 24),
    lights: [
      { level: 1, x: 58, y: 106, radius: 34 },
      { level: 2, x: 104, y: 108, radius: 22 },
    ],
    smoke: [
      { level: 1, x: 56, y: 50 },
      { level: 2, x: 102, y: 74 },
    ],
  },
  skis: {
    levels: [[place(CABIN, 296, 58), place(SKI_RACK, 300, 110)], [{ src: 'sledge', x: 256, y: 116, w: 30, h: 14 }, place(LOGS, 338, 114)]],
    door: { x: 320, y: 110 },
    plot: rect(296, 82, 48, 24),
    lights: [{ level: 1, x: 318, y: 80, radius: 16 }],
    smoke: [],
  },
  sauna: {
    levels: [[place(SAUNA, 238, 206)], [place(BENCH, 246, 250), place(BIG_LOG, 198, 234)]],
    door: { x: 258, y: 248 },
    plot: rect(238, 222, 42, 24),
    lights: [{ level: 1, x: 258, y: 236, radius: 22 }],
    smoke: [{ level: 1, x: 266, y: 204 }],
  },
  lookout: {
    levels: [[place(CAIRN, 66, 206)], [place(TOWER, 96, 164)]],
    door: { x: 86, y: 240 },
    plot: rect(66, 214, 32, 24),
    lights: [{ level: 2, x: 120, y: 176, radius: 28 }],
    smoke: [],
  },
};

const BONFIRE = { x: 190, y: 178 };
const HOUSE = place(LONGHOUSE, 158, 40);
const HOUSE_DOOR = { x: 182, y: 122 };
const POND = { x: 296, y: 214, cols: 5, rows: 4 };
/** Seconds a new piece takes to rise out of the snow. */
const RISE = 0.7;
const WALKERS: ImageKey[] = ['hunter', 'child', 'oldMan', 'hunter'];

interface Walker {
  sheet: ImageKey;
  x: number;
  y: number;
  target: { x: number; y: number };
  wait: number;
  dir: Dir;
  moving: boolean;
}

export type Levels = Record<BuildingId, number>;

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

  constructor(
    private readonly seed: string,
    levels: Levels,
  ) {
    this.shown = { ...levels };
    this.rng = new Rng(`village-view:${seed}`);
    this.syncWalkers(levels, false);
  }

  /** How many villagers walk about: more as the village grows. */
  static walkers(levels: Levels): number {
    const total = Object.values(levels).reduce((a, b) => a + b, 0);
    return Math.min(WALKERS.length, 1 + Math.floor(Math.max(0, total - 1) / 2));
  }

  /** The building under a point (screen coordinates, with the view drawn at ox, oy), for tooltips. */
  slotAt(mx: number, my: number, ox: number, oy: number): BuildingId | null {
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) {
      const pieces = s.levels.flat();
      const x0 = Math.min(s.plot.x, ...pieces.map((p) => p.x));
      const y0 = Math.min(s.plot.y, ...pieces.map((p) => p.y));
      const x1 = Math.max(s.plot.x + s.plot.w, ...pieces.map((p) => p.x + p.w));
      const y1 = Math.max(s.plot.y + s.plot.h, ...pieces.map((p) => p.y + p.h));
      if (pointInRect(mx - ox, my - oy, rect(x0, y0, x1 - x0, y1 - y0))) return id;
    }
    return null;
  }

  update(dt: number, levels: Levels): void {
    this.time += dt;
    for (const id of Object.keys(levels) as BuildingId[])
      while (this.shown[id] < levels[id]) {
        this.shown[id]++;
        this.rising.push({ id, level: this.shown[id], t: 0 });
        for (const p of SLOTS[id].levels[this.shown[id] - 1] ?? []) this.puff(p.x + p.w / 2, p.y + p.h, p.w);
      }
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
      const start = fromDoor ? HOUSE_DOOR : this.spot(levels);
      this.walkers.push({ sheet: WALKERS[this.walkers.length]!, x: start.x, y: start.y, target: this.spot(levels), wait: this.rng.float(0, 2), dir: Dir.Down, moving: false });
    }
  }

  /** Somewhere a villager might go: the fire, the longhouse, or a building that stands. */
  private spot(levels: Levels): { x: number; y: number } {
    const spots = [HOUSE_DOOR, { x: 150, y: 190 }, { x: 222, y: 192 }, { x: 186, y: 206 }];
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) if (levels[id] > 0) spots.push(s.door);
    const p = this.rng.pick(spots);
    return { x: p.x + this.rng.int(-6, 6), y: p.y + this.rng.int(-4, 4) };
  }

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

  render(g: Gfx, assets: Assets, ox: number, oy: number, levels: Levels): void {
    if (!this.ground) this.ground = bakeVillageGround(assets, VIEW.w, VIEW.h, this.seed, POND);
    if (!this.light) this.light = new LightLayer(g.width, g.height);
    g.pushOffset(-ox, -oy);
    g.image(this.ground, 0, 0, VIEW.w, VIEW.h, 0, 0);
    this.drawPaths(g, levels);

    // Plots waiting to be built, then everything standing, back to front.
    const draws: { base: number; draw: () => void }[] = [];
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) {
      if (levels[id] === 0) this.drawPlot(g, s.plot);
      s.levels.forEach((pieces, i) => {
        if (i >= this.shown[id]) return;
        const rise = this.rising.find((r) => r.id === id && r.level === i + 1);
        const reveal = rise ? 1 - (1 - rise.t / RISE) ** 2 : 1;
        for (const p of pieces) draws.push({ base: p.y + p.h, draw: () => this.drawPiece(g, assets, p, reveal) });
      });
    }
    draws.push({ base: HOUSE.y + HOUSE.h, draw: () => this.drawPiece(g, assets, HOUSE, 1) });
    draws.push({ base: BONFIRE.y, draw: () => drawBonfire(g, BONFIRE.x, BONFIRE.y, this.time, true) });
    draws.push({ base: 184, draw: () => drawCharacter(g, assets.image('elder'), 156, 168, Dir.Right) });
    draws.push({ base: 184, draw: () => drawCharacter(g, assets.image('hiillos'), 208, 168, Dir.Left) });
    for (const w of this.walkers)
      draws.push({ base: w.y, draw: () => drawCharacter(g, assets.image(w.sheet), Math.round(w.x) - 8, Math.round(w.y) - 14, w.dir, { walkFrame: w.moving ? Math.floor(this.time * 6) : 0 }) });
    draws.sort((a, b) => a.base - b.base);
    for (const d of draws) d.draw();

    // Smoke from what stands, and snow thrown up by what was just built.
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) for (const sm of s.smoke) if (this.shown[id] >= sm.level) this.smoke(g, sm.x, sm.y, sm.x * 0.01);
    this.smoke(g, 204, 44, 0.5);
    for (const p of this.puffs) g.withAlpha(Math.min(1, p.life * 2), () => g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2, PAL.snowLight));
    g.popOffset();

    // The night, with the fire, the windows and the forge cut out of it.
    const flick = Math.floor(this.time * 8) % 3;
    const lights: Light[] = [
      { x: ox + BONFIRE.x, y: oy + BONFIRE.y - 12, radius: 112 + flick, intensity: 0.95 },
      { x: ox + 190, y: oy + 96, radius: 22, intensity: 0.7 },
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

  /** An empty plot: stakes at the corners and a line trodden in the snow. */
  private drawPlot(g: Gfx, r: Rect): void {
    for (let x = r.x; x < r.x + r.w; x += 4) {
      g.pixel(x, r.y, PAL.snowDark);
      g.pixel(x, r.y + r.h - 1, PAL.snowDark);
    }
    for (let y = r.y; y < r.y + r.h; y += 4) {
      g.pixel(r.x, y, PAL.snowDark);
      g.pixel(r.x + r.w - 1, y, PAL.snowDark);
    }
    for (const [sx, sy] of [[r.x, r.y], [r.x + r.w - 2, r.y], [r.x, r.y + r.h - 6], [r.x + r.w - 2, r.y + r.h - 6]] as const) g.fillRect(sx, sy - 2, 2, 6, PAL.bark);
  }

  /** Paths trodden from the fire to the longhouse and to each building that stands. */
  private drawPaths(g: Gfx, levels: Levels): void {
    const path = (to: { x: number; y: number }) => {
      const steps = Math.ceil(Math.hypot(to.x - BONFIRE.x, to.y - BONFIRE.y) / 3);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = Math.round(BONFIRE.x + (to.x - BONFIRE.x) * t);
        const y = Math.round(BONFIRE.y + (to.y - BONFIRE.y) * t);
        g.withAlpha(0.35, () => g.fillRect(x - 3, y - 1, 6, 3, PAL.snowDark));
      }
    };
    path(HOUSE_DOOR);
    for (const [id, s] of Object.entries(SLOTS) as [BuildingId, Slot][]) if (levels[id] > 0) path(s.door);
  }

  private smoke(g: Gfx, x: number, y: number, phase: number): void {
    for (let i = 0; i < 3; i++) {
      const t = (this.time * 0.5 + i / 3 + phase) % 1;
      g.withAlpha(0.5 * (1 - t), () => g.fillRect(x + Math.round(Math.sin((this.time + i) * 2) * 2), y - Math.round(t * 14), 3, 3, PAL.dim));
    }
  }
}
