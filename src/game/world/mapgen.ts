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

/** moveCost weighs routes for click-to-move (and the old turn-based board); Infinity can't be entered. */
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

/**
 * Runestones hold lost words, groves give honey and warmth, cairns hide fragments of the challenger's origin.
 * Campfires and saunas are sources of warmth. Finds are small stories with a little something, and an ember site
 * holds a verse of Hiillos's own origin (one each moon, until the act's verses are found). Antero Vipunen's barrow
 * lies far out in Act II, until he has been woken.
 */
export type SiteKind = 'runestone' | 'grove' | 'cairn' | 'fire' | 'sauna' | 'find' | 'ember' | 'barrow';
export const WARMTH_SITES: readonly SiteKind[] = ['fire', 'sauna'];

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
  /** Resources left on each tile: only resource nodes hold any, and gathering takes them all. */
  stock: Grid<number>;
  /** Tiles (index) beside a lake where the ice can be fished. */
  fishing: Set<number>;
}

export interface MapGenOptions {
  width?: number;
  height?: number;
  /** Columns beyond this are covered by darkness (later regions open as contests are won). */
  openWidth?: number;
  runestones?: number;
  groves?: number;
  fires?: number;
  saunas?: number;
  finds?: number;
  /** Ember sites (0 or 1): none once Hiillos's verses for now are all found. */
  embers?: number;
  /** Antero Vipunen's barrow (0 or 1): in Act II, until he has given his words. */
  barrow?: number;
  /** Which moon of the campaign (1 = the first): lore sites and resource nodes are placed anew each moon. */
  moon?: number;
}

/** The origin of each challenger is split into this many fragments, one per cairn. */
export const CAIRNS = 3;

/**
 * Each act has its own land (the human, after the eighth playtest: "travel to a new camp"): Act I the forests around
 * Väinölä, Act II a camp by Tuonela's black river, Act III a camp on the Fells of Pohjola.
 */
export type Land = 'forest' | 'river' | 'fells';
export const landOf = (moon: number): Land => (moon <= 3 ? 'forest' : moon <= 6 ? 'river' : 'fells');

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

/**
 * Resource nodes: only some forest, bog and field tiles hold anything (the fourth playtest found gathering everywhere
 * far too generous). Each node holds `amount`; a share `chance` of forest and bog tiles are nodes, and `fields` of the
 * eight fields around the village. Fishing holes are a share of the tiles beside a lake.
 */
export const NODES = { chance: 1 / 3, amount: 2, fields: 3, fishing: 1 / 3 };
const NODE_TERRAIN: readonly Terrain[] = [Terrain.Forest, Terrain.Bog];

const manhattan = (a: GridPos, b: GridPos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * The land's size in tiles. The open part grew from 26 to 29 square after the v0.6 playtest ("a little bit bigger").
 * East of it lies the dark, which draws back `step` columns after each duel won (PLAN v0.8: "the darkness recedes after
 * each win, opening new land"). The land there is wetter: the bogs and lakes of Act II, "Words of the Deep".
 */
export const MAP_SIZE = { width: 47, height: 29, open: 29, step: 3 };

/** How far east the land is open after this many duels won. */
export const openWidth = (wins: number): number => Math.min(MAP_SIZE.width, MAP_SIZE.open + MAP_SIZE.step * wins);

export function generateBoard(seed: string, opts: MapGenOptions = {}): BoardMap {
  const width = opts.width ?? MAP_SIZE.width;
  const height = opts.height ?? MAP_SIZE.height;
  const open = opts.openWidth ?? MAP_SIZE.open;
  const rng = new Rng(`map:${seed}`);
  const moist = valueNoise(rng.fork('moisture'), width, height, 6);
  const elev = valueNoise(rng.fork('elevation'), width, height, 7);
  const veg = valueNoise(rng.fork('vegetation'), width, height, 4);
  // The village stays put as the dark draws back.
  const village: GridPos = { x: Math.floor(Math.min(open, MAP_SIZE.open) / 2), y: Math.floor(height / 2) };

  const terrain = new Grid<Terrain>(width, height, (x, y) => {
    if (x >= open) return Terrain.Darkness;
    const d = Math.max(Math.abs(x - village.x), Math.abs(y - village.y));
    if (d === 0) return Terrain.Village;
    if (d === 1) return Terrain.Field;
    const m = moist(x, y) + Math.max(0, x - MAP_SIZE.open + 1) * 0.012;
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
    const inside = p.x > 0 && p.y > 0 && p.y < height - 1;
    if (inside && manhattan(p, village) >= 4 && (t === Terrain.Snow || t === Terrain.Forest || t === Terrain.Hill)) candidates.push(p);
  }
  const moon = opts.moon ?? 1;
  const siteRng = rng.fork('sites');
  siteRng.shuffle(candidates);
  const lakeside = (p: GridPos) =>
    [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => terrain.inBounds(p.x + dx!, p.y + dy!) && terrain.get(p.x + dx!, p.y + dy!) === Terrain.Lake);
  const sites: Site[] = [];
  const place = (kind: SiteKind, count: number, minFromVillage: number, spacing: number, where: (p: GridPos) => boolean = () => true) => {
    for (const p of candidates) {
      if (!where(p)) continue;
      if (sites.filter((s) => s.kind === kind).length >= count) break;
      if (manhattan(p, village) < minFromVillage) continue;
      if (sites.some((s) => manhattan(s.pos, p) < (s.kind === kind ? spacing : 3))) continue;
      sites.push({ kind, pos: p, searched: false });
    }
  };
  // Warmth stays where it is from moon to moon. Saunas stand by the lakes, as they should; if there are too few
  // lakes, anywhere will do.
  place('sauna', opts.saunas ?? 2, 5, 8, lakeside);
  place('sauna', opts.saunas ?? 2, 5, 8);
  place('fire', opts.fires ?? 3, 5, 6);
  // The lore scatters anew each moon. Cairns first: far out and far apart, so finding the origin is a real journey.
  rng.fork(`sites:${moon}`).shuffle(candidates);
  place('cairn', CAIRNS, 7, 8);
  // Vipunen sleeps far out, in the newest land if there is any.
  place('barrow', opts.barrow ?? 0, 12, 0, (p) => p.x >= MAP_SIZE.open - 3);
  place('barrow', opts.barrow ?? 0, 12, 0);
  place('runestone', opts.runestones ?? 6, 4, 4);
  place('grove', opts.groves ?? 3, 4, 5);
  place('ember', opts.embers ?? 1, 8, 0);
  // Finds lie in the open, where they can be seen (under trees they'd be hidden).
  place('find', opts.finds ?? 6, 3, 5, (p) => terrain.get(p.x, p.y) !== Terrain.Forest);

  const nodeRng = rng.fork(`nodes:${moon}`);
  const stock = new Grid<number>(width, height, (x, y) => (NODE_TERRAIN.includes(terrain.get(x, y)) && nodeRng.chance(NODES.chance) ? NODES.amount : 0));
  const ring: GridPos[] = [];
  for (let y = village.y - 1; y <= village.y + 1; y++) for (let x = village.x - 1; x <= village.x + 1; x++) if (terrain.get(x, y) === Terrain.Field) ring.push({ x, y });
  for (const p of nodeRng.shuffle(ring).slice(0, NODES.fields)) stock.set(p.x, p.y, NODES.amount);
  const fishing = new Set<number>();
  for (const i of walk.cost.keys()) {
    const p = { x: i % width, y: Math.floor(i / width) };
    if (lakeside(p) && nodeRng.chance(NODES.fishing)) fishing.add(i);
  }

  return { seed, width, height, terrain, village, sites, stock, fishing };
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
