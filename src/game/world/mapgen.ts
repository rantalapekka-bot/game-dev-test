import { Grid, reachable, type GridPos } from '../../engine/grid';
import { Rng } from '../../engine/rng';

/**
 * Board generation: a seeded map of terrain, lore sites and resources around the village.
 * Later regions (and their placement rules) come in Phase 4; see docs/design/mechanics.md.
 */
export const Terrain = {
  Snow: 0,
  Forest: 1,
  Bog: 2,
  Lake: 3,
  Field: 4,
  Hill: 5,
  Village: 6,
  Darkness: 7,
} as const;
export type Terrain = (typeof Terrain)[keyof typeof Terrain];

/** moveCost is the stamina it takes to step onto the tile. */
export const TERRAIN_INFO: Record<Terrain, { name: string; moveCost: number }> = {
  [Terrain.Snow]: { name: 'Open snow', moveCost: 1 },
  [Terrain.Forest]: { name: 'Forest', moveCost: 2 },
  [Terrain.Bog]: { name: 'Bog', moveCost: 2 },
  [Terrain.Lake]: { name: 'Frozen lake', moveCost: Infinity },
  [Terrain.Field]: { name: 'Field', moveCost: 1 },
  [Terrain.Hill]: { name: 'Hill', moveCost: 2 },
  [Terrain.Village]: { name: 'Väinölä', moveCost: 1 },
  [Terrain.Darkness]: { name: 'The Long Night', moveCost: Infinity },
};

/** Runestones hold lost words, groves give honey and rest, cairns hide fragments of the challenger's origin. */
export type SiteKind = 'runestone' | 'grove' | 'cairn';

export interface Site {
  kind: SiteKind;
  pos: GridPos;
  searched: boolean;
}

export interface BoardMap {
  seed: string;
  width: number;
  height: number;
  terrain: Grid<Terrain>;
  village: GridPos;
  sites: Site[];
  /** Resources left on each tile (gathering spots run low). */
  stock: Grid<number>;
}

export interface MapGenOptions {
  width?: number;
  height?: number;
  /** Columns beyond this are covered by darkness (later regions open as contests are won). */
  openWidth?: number;
  runestones?: number;
  groves?: number;
}

/** The origin of each challenger is split into this many fragments, one per cairn. */
export const CAIRNS = 3;

/** Smooth value noise: random values on a coarse lattice, bilinearly interpolated. */
function valueNoise(rng: Rng, w: number, h: number, cell: number): (x: number, y: number) => number {
  const gw = Math.ceil(w / cell) + 2;
  const gh = Math.ceil(h / cell) + 2;
  const lattice = Array.from({ length: gw * gh }, () => rng.next());
  const at = (gx: number, gy: number) => lattice[gy * gw + gx]!;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = x / cell;
    const fy = y / cell;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = smooth(fx - x0);
    const ty = smooth(fy - y0);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
    return a + (b - a) * ty;
  };
}

/** Resources each kind of tile holds at the start (gathering takes them all at once). */
const STOCK: Partial<Record<Terrain, number>> = { [Terrain.Forest]: 3, [Terrain.Bog]: 2, [Terrain.Field]: 2 };

const manhattan = (a: GridPos, b: GridPos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function generateBoard(seed: string, opts: MapGenOptions = {}): BoardMap {
  const width = opts.width ?? 40;
  const height = opts.height ?? 26;
  const openWidth = opts.openWidth ?? 26;
  const rng = new Rng(`map:${seed}`);
  const moist = valueNoise(rng.fork('moisture'), width, height, 6);
  const elev = valueNoise(rng.fork('elevation'), width, height, 7);
  const veg = valueNoise(rng.fork('vegetation'), width, height, 4);
  const village: GridPos = { x: Math.floor(openWidth / 2), y: Math.floor(height / 2) };

  const terrain = new Grid<Terrain>(width, height, (x, y) => {
    if (x >= openWidth) return Terrain.Darkness;
    const d = Math.max(Math.abs(x - village.x), Math.abs(y - village.y));
    if (d === 0) return Terrain.Village;
    if (d === 1) return Terrain.Field;
    const m = moist(x, y);
    const e = elev(x, y);
    if (m > 0.68 && e < 0.5) return Terrain.Lake;
    if (m > 0.58) return Terrain.Bog;
    if (e > 0.72) return Terrain.Hill;
    if (veg(x, y) > 0.5) return Terrain.Forest;
    return Terrain.Snow;
  });

  // Only place sites where the apprentice can actually walk to, spread out, never next to the village.
  const walk = reachable(width, height, village, Infinity, (x, y) => TERRAIN_INFO[terrain.get(x, y)].moveCost);
  const candidates: GridPos[] = [];
  for (const i of walk.cost.keys()) {
    const p = { x: i % width, y: Math.floor(i / width) };
    const t = terrain.get(p.x, p.y);
    if (manhattan(p, village) >= 4 && (t === Terrain.Snow || t === Terrain.Forest || t === Terrain.Hill)) candidates.push(p);
  }
  const siteRng = rng.fork('sites');
  siteRng.shuffle(candidates);
  const sites: Site[] = [];
  const place = (kind: SiteKind, count: number, minFromVillage: number, spacing: number) => {
    for (const p of candidates) {
      if (sites.filter((s) => s.kind === kind).length >= count) break;
      if (manhattan(p, village) < minFromVillage) continue;
      if (sites.some((s) => manhattan(s.pos, p) < (s.kind === kind ? spacing : 3))) continue;
      sites.push({ kind, pos: p, searched: false });
    }
  };
  // Cairns first: far out and far apart, so finding the origin means a real journey.
  place('cairn', CAIRNS, 7, 8);
  place('runestone', opts.runestones ?? 6, 4, 4);
  place('grove', opts.groves ?? 3, 4, 5);

  const stock = new Grid<number>(width, height, (x, y) => STOCK[terrain.get(x, y)] ?? 0);

  return { seed, width, height, terrain, village, sites, stock };
}

/** Is any of the 4 neighbours a lake (for fishing)? */
export function besideLake(map: BoardMap, x: number, y: number): boolean {
  return [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ].some(([dx, dy]) => map.terrain.inBounds(x + dx!, y + dy!) && map.terrain.get(x + dx!, y + dy!) === Terrain.Lake);
}
