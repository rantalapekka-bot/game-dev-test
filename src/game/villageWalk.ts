import { Grid, pathTo, reachable } from '../engine/grid';
import { pointInRect, type Rect } from '../engine/math';

/**
 * Walking about Väinölä (v0.8: the human asked for the village to be a place you visit, "almost as if you're visiting
 * the various buildings with your character", with villagers to talk to later). Pure rules, in the view's pixels: a
 * coarse grid of blocked cells, routes found on it (then straightened where nothing is in the way), and movement that
 * slides along walls.
 */
export const WALK = {
  /** Grid cell size in pixels. */
  cell: 8,
  /** Walking speed, pixels per second. */
  speed: 70,
  /** How close counts as "at" a place, in pixels. */
  near: 14,
};

export type Facing = 'down' | 'up' | 'left' | 'right';
export interface Point {
  x: number;
  y: number;
}

/** Where can be walked: everything inside the area but outside the blocked rectangles. */
export class WalkMap {
  readonly grid: Grid<boolean>;

  constructor(
    readonly w: number,
    readonly h: number,
    readonly blocks: readonly Rect[],
  ) {
    const c = WALK.cell;
    this.grid = new Grid(Math.ceil(w / c), Math.ceil(h / c), (x, y) => {
      const px = x * c + c / 2;
      const py = y * c + c / 2;
      return blocks.some((b) => pointInRect(px, py, b));
    });
  }

  /** Is this pixel free to stand on? */
  free(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return !this.blocks.some((b) => pointInRect(x, y, b));
  }

  /** Nothing in the way on a straight line between two points (sampled every few pixels). */
  clear(a: Point, b: Point): boolean {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 3);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      if (!this.free(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
    }
    return true;
  }

  private cellOf(p: Point): Point {
    return { x: Math.floor(p.x / WALK.cell), y: Math.floor(p.y / WALK.cell) };
  }

  /** A route of points to walk through, ending at `to`, or null if it can't be reached. */
  route(from: Point, to: Point): Point[] | null {
    if (!this.free(to.x, to.y)) return null;
    if (this.clear(from, to)) return [{ ...to }];
    const { grid } = this;
    const start = this.cellOf(from);
    const r = reachable(grid.width, grid.height, start, Infinity, (x, y) => (grid.get(x, y) ? Infinity : 1));
    const cells = pathTo(r, grid.width, this.cellOf(to));
    if (!cells) return null;
    const pts = [...cells.map((p) => ({ x: p.x * WALK.cell + WALK.cell / 2, y: p.y * WALK.cell + WALK.cell / 2 })), { ...to }];
    // Straighten it: from each point, go to the furthest one in plain sight.
    const out: Point[] = [];
    let at = from;
    let i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !this.clear(at, pts[j]!)) j--;
      out.push(pts[j]!);
      at = pts[j]!;
      i = j + 1;
    }
    return out;
  }
}

/** Someone walking in the village: the apprentice. Position is the feet, in the view's pixels. */
export class VillageWalker {
  route: Point[] | null = null;
  facing: Facing = 'up';
  moving = false;

  constructor(
    public x: number,
    public y: number,
  ) {}

  walkTo(map: WalkMap, to: Point): boolean {
    const r = map.route(this, to);
    this.route = r;
    return r !== null;
  }

  /** Has it reached the end of its route (or was it given none)? */
  get arrived(): boolean {
    return this.route === null || this.route.length === 0;
  }

  /** One tick: keys (dx, dy in -1..1) take over from a route; otherwise follow the route. */
  update(map: WalkMap, dt: number, dx = 0, dy = 0): void {
    const step = WALK.speed * dt;
    if (dx || dy) {
      this.route = null;
      const len = Math.hypot(dx, dy);
      const mx = (dx / len) * step;
      const my = (dy / len) * step;
      // One axis at a time, so it slides along walls.
      if (map.free(this.x + mx, this.y)) this.x += mx;
      if (map.free(this.x, this.y + my)) this.y += my;
      this.face(dx, dy);
      this.moving = true;
      return;
    }
    const next = this.route?.[0];
    if (!next) {
      this.moving = false;
      return;
    }
    const ex = next.x - this.x;
    const ey = next.y - this.y;
    const d = Math.hypot(ex, ey);
    if (d <= step) {
      this.x = next.x;
      this.y = next.y;
      this.route!.shift();
    } else {
      this.x += (ex / d) * step;
      this.y += (ey / d) * step;
    }
    this.face(ex, ey);
    this.moving = true;
  }

  /** Turn towards a direction. */
  face(dx: number, dy: number): void {
    this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
  }

  near(p: Point): boolean {
    return Math.hypot(p.x - this.x, p.y - this.y) <= WALK.near;
  }
}
