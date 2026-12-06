/**
 * Generic grid helpers: indexing, movement-cost reachability (Dijkstra) and paths.
 * Pure logic, with no rendering, so it's fully unit testable.
 */
export interface GridPos {
  x: number;
  y: number;
}

export const idx = (x: number, y: number, width: number): number => y * width + x;

export const DIRS4: readonly GridPos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export class Grid<T> {
  readonly cells: T[];

  constructor(
    readonly width: number,
    readonly height: number,
    fill: T | ((x: number, y: number) => T),
  ) {
    this.cells = new Array<T>(width * height);
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        this.cells[idx(x, y, width)] = typeof fill === 'function' ? (fill as (x: number, y: number) => T)(x, y) : fill;
  }

  inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.width && y < this.height;
  }

  get(x: number, y: number): T {
    if (!this.inBounds(x, y)) throw new RangeError(`Grid.get out of bounds: ${x},${y}`);
    return this.cells[idx(x, y, this.width)] as T;
  }

  set(x: number, y: number, v: T): void {
    if (!this.inBounds(x, y)) throw new RangeError(`Grid.set out of bounds: ${x},${y}`);
    this.cells[idx(x, y, this.width)] = v;
  }
}

/** Cost to enter a tile; return Infinity for impassable. */
export type StepCost = (x: number, y: number) => number;

export interface Reachable {
  /** Total cost to reach each tile index (only reachable tiles are present). */
  cost: Map<number, number>;
  /** Previous tile index on the cheapest path. */
  prev: Map<number, number>;
}

/** All tiles reachable from `start` with total entry cost <= budget (4-directional). */
export function reachable(width: number, height: number, start: GridPos, budget: number, stepCost: StepCost): Reachable {
  const cost = new Map<number, number>();
  const prev = new Map<number, number>();
  const startI = idx(start.x, start.y, width);
  cost.set(startI, 0);
  // Budgets are small (a few tiles), so a simple sorted frontier is plenty fast.
  const frontier: { i: number; c: number }[] = [{ i: startI, c: 0 }];
  while (frontier.length > 0) {
    frontier.sort((a, b) => a.c - b.c);
    const cur = frontier.shift()!;
    if (cur.c > (cost.get(cur.i) ?? Infinity)) continue;
    const cx = cur.i % width;
    const cy = Math.floor(cur.i / width);
    for (const d of DIRS4) {
      const nx = cx + d.x;
      const ny = cy + d.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const step = stepCost(nx, ny);
      if (!Number.isFinite(step)) continue;
      const nc = cur.c + step;
      if (nc > budget) continue;
      const ni = idx(nx, ny, width);
      if (nc < (cost.get(ni) ?? Infinity)) {
        cost.set(ni, nc);
        prev.set(ni, cur.i);
        frontier.push({ i: ni, c: nc });
      }
    }
  }
  return { cost, prev };
}

/** Path (excluding the start) to `target` using a Reachable result, or null if it isn't reachable. */
export function pathTo(r: Reachable, width: number, target: GridPos): GridPos[] | null {
  let i = idx(target.x, target.y, width);
  if (!r.cost.has(i)) return null;
  const path: GridPos[] = [];
  while (r.prev.has(i)) {
    path.push({ x: i % width, y: Math.floor(i / width) });
    i = r.prev.get(i)!;
  }
  return path.reverse();
}
