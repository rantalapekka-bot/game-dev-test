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
 * What each kind of ground is called in each land (AI draft names). The rules are the same everywhere; only the names
 * change: in Acts II and III home is a camp (a kota with a fire), not Väinölä.
 */
const LAND_NAMES: Record<Land, Partial<Record<Terrain, string>>> = {
  forest: {},
  river: { [Terrain.Lake]: 'Black water', [Terrain.Field]: 'Meadow', [Terrain.Village]: 'The camp', [Terrain.Forest]: 'Dark forest' },
  fells: { [Terrain.Snow]: 'Open fell', [Terrain.Hill]: 'Fell side', [Terrain.Forest]: 'Birch valley', [Terrain.Lake]: 'Frozen tarn', [Terrain.Field]: 'Pasture', [Terrain.Village]: 'The camp' },
};
export const terrainName = (land: Land, t: Terrain): string => LAND_NAMES[land][t] ?? TERRAIN_INFO[t].name;

/** What home is called in each land: Väinölä in Act I, the act's camp after that. */
export const homeName = (land: Land): string => (land === 'forest' ? 'Väinölä' : 'the camp');

/**
 * Runestones hold lost words, groves give honey and warmth, cairns hide fragments of the challenger's origin.
 * Campfires and saunas are sources of warmth. Finds are small stories with a little something, and an ember site
 * holds a verse of Hiillos's own origin (one each moon, until the act's verses are found). Antero Vipunen's barrow
 * lies far out in Act II, until he has been woken.
 *
 * Act III's sites, on the fells only (docs/design/act3.md §2): a shard of the Sampo each moon, Ilmarinen's forge
 * (the word Copper, for 4 copper ore), Ukko's offering stone (the word Storm, for 1 honey), the old forge where the
 * Sampo was made (the third fragment of the Long Night, moons 8 and 9), and now and then an ancient rock carving that
 * holds a legendary word. Louhi's eagle's eyrie appears during a moon, where it carried a piece of Hiillos's gear
 * (systems/explore.ts); it shows through the dark.
 */
export type SiteKind =
  | 'runestone'
  | 'grove'
  | 'cairn'
  | 'fire'
  | 'sauna'
  | 'find'
  | 'ember'
  | 'barrow'
  | 'shard'
  | 'forge'
  | 'ukko'
  | 'oldforge'
  | 'carving'
  | 'eyrie';
export const WARMTH_SITES: readonly SiteKind[] = ['fire', 'sauna'];

/** Sites that show through the dark once the omen has told of them (BoardScene marks them, journey.ts landmarks). */
export const MARKED_SITES: readonly SiteKind[] = ['cairn', 'barrow', 'shard', 'forge', 'ukko', 'oldforge', 'eyrie'];

/**
 * Sites used again once searched: warmth, and Vipunen's barrow (his quest comes back to it). Every other site is
 * one-time: once searched it is gone from the map (the human, after the v0.9 Act I playtest: "instead of graying out
 * the visited places, just simply remove them"). Ilmarinen's forge and Ukko's stone stay unsearched until their word is
 * given, and the eyrie comes back if the eagle carries something there again (systems/explore.ts).
 */
export const LASTING_SITES: readonly SiteKind[] = ['fire', 'sauna', 'barrow'];

/** A one-time site already searched: no longer drawn, named or acted on. */
export const siteGone = (s: Site): boolean => s.searched && !LASTING_SITES.includes(s.kind);

/** A rock carving with a legendary word lies on a fells map this often (AI draft: about one a run for a player who
 * explores all three fells maps, the human's "in average 1 per run if you scout the entire maps"). */
export const CARVING_CHANCE = 1 / 3;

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
  /** Fell-side nodes (index) whose ore is iron, not copper (the fells have no bog, so no bog iron). */
  ironOre: Set<number>;
  /** Which act's land this is: it decides the ground, the resources, the threats and the look. */
  land: Land;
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
  /** The land (default: the moon's, landOf). */
  land?: Land;
  /** Act III's sites (0 or 1 each; journey.ts decides from the quests and words). */
  shard?: number;
  forge?: number;
  ukko?: number;
  oldForge?: number;
  carving?: number;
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
export const NODES = {
  chance: 1 / 3,
  amount: 2,
  fields: 3,
  fishing: 1 / 3,
  /** On the fells, this share of the fell sides (hills) show copper ore (AI draft). */
  copper: 1 / 8,
  /** And this share, on other tiles, iron ore (the Act III playtest: "Is there no iron available in the act 3 map?"). */
  iron: 1 / 8,
};
const NODE_TERRAIN: readonly Terrain[] = [Terrain.Forest, Terrain.Bog];

/**
 * The river land's black river (AI drafts): it winds across the land `offset` rows north or south of the camp, two
 * tiles wide, and can be crossed at `fords` places, where it runs shallow over a bog (one of them near the camp).
 */
export const RIVER = { offset: [5, 7] as const, width: 2, fords: 3, fordWidth: 2 };

/** Columns where the black river can be waded: one near the camp, the others spread west and east of it. */
function fordColumns(rng: Rng, village: GridPos, open = MAP_SIZE.open): number[] {
  const near = village.x + rng.int(-4, 4);
  const west = rng.int(2, Math.max(2, village.x - 7));
  const east = rng.int(Math.min(open - 4, village.x + 7), open - 4);
  return [near, west, east].slice(0, RIVER.fords);
}

/** The row at the river's centre in each column (whole tiles), or null without a river. */
function riverRows(rng: Rng, width: number, height: number, village: GridPos): number[] {
  const side = rng.chance(0.5) ? -1 : 1;
  const base = village.y + side * rng.int(RIVER.offset[0], RIVER.offset[1]);
  const amp = rng.float(1.2, 2.6);
  const freq = rng.float(0.16, 0.28);
  const phase = rng.float(0, Math.PI * 2);
  const wobble = valueNoise(rng.fork('wobble'), width, 1, 5);
  // Keep it off the camp's ground (and the map's edge).
  const lo = side < 0 ? 1 : village.y + 3;
  const hi = side < 0 ? village.y - 3 - RIVER.width : height - 1 - RIVER.width;
  return Array.from({ length: width }, (_, x) => {
    const c = base + amp * Math.sin(x * freq + phase) + (wobble(x, 0) - 0.5) * 2.5;
    return Math.max(lo, Math.min(hi, Math.round(c)));
  });
}

const manhattan = (a: GridPos, b: GridPos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * The land's size in tiles. The open part grew from 26 to 29 square after the v0.6 playtest ("a little bit bigger").
 * East of it lies the dark, which draws back `step` columns after each duel won (PLAN v0.8: "the darkness recedes after
 * each win, opening new land"). Since each act has its own land (v0.9), the dark starts over in each: it draws back
 * with the wins of this act only (journey.ts). In Act I's forest the east is wetter, as it was.
 */
export const MAP_SIZE = { width: 47, height: 29, open: 29, step: 3 };

/** How far east the land is open after this many duels won (in this act's land). */
export const openWidth = (wins: number): number => Math.min(MAP_SIZE.width, MAP_SIZE.open + MAP_SIZE.step * wins);

/** The ground of one tile, before the river, from the noise: moisture m, elevation e and vegetation v (each 0..1). */
function ground(land: Land, x: number, m: number, e: number, v: number): Terrain {
  switch (land) {
    case 'forest': {
      const wet = m + Math.max(0, x - MAP_SIZE.open + 1) * 0.012;
      if (wet > 0.68 && e < 0.5) return Terrain.Lake;
      if (wet > 0.58) return Terrain.Bog;
      if (e > 0.72) return Terrain.Hill;
      if (v > 0.5) return Terrain.Forest;
      return Terrain.Snow;
    }
    case 'river':
      // Tuonela's black river (AI draft): wetter everywhere, more bog and lakes, a darker forest.
      if (m > 0.68 && e < 0.45) return Terrain.Lake;
      if (m > 0.58) return Terrain.Bog;
      if (e > 0.76) return Terrain.Hill;
      if (v > 0.52) return Terrain.Forest;
      return Terrain.Snow;
    case 'fells':
      // The Fells of Pohjola (act3.md §2, AI draft numbers): bare fell sides and open snow, birch only down in the
      // valleys, a frozen tarn here and there, and no bog at all (so no bog iron: its iron is ore in the fell sides).
      if (e < 0.32 && m > 0.62) return Terrain.Lake;
      if (e < 0.36 && v > 0.45) return Terrain.Forest;
      if (e > 0.6) return Terrain.Hill;
      return Terrain.Snow;
  }
}

export function generateBoard(seed: string, opts: MapGenOptions = {}): BoardMap {
  const width = opts.width ?? MAP_SIZE.width;
  const height = opts.height ?? MAP_SIZE.height;
  const open = opts.openWidth ?? MAP_SIZE.open;
  const moon = opts.moon ?? 1;
  const land = opts.land ?? landOf(moon);
  // Each land has its own lie of the ground (Act I's forest keeps the seed it always had).
  const rng = new Rng(land === 'forest' ? `map:${seed}` : `map:${seed}:${land}`);
  const moist = valueNoise(rng.fork('moisture'), width, height, 6);
  const elev = valueNoise(rng.fork('elevation'), width, height, 7);
  const veg = valueNoise(rng.fork('vegetation'), width, height, 4);
  // The village stays put as the dark draws back.
  const village: GridPos = { x: Math.floor(Math.min(open, MAP_SIZE.open) / 2), y: Math.floor(height / 2) };
  const river = land === 'river' ? riverRows(new Rng(`river:${seed}`), width, height, village) : null;
  const fords = land === 'river' ? fordColumns(new Rng(`fords:${seed}`), village) : [];

  const terrain = new Grid<Terrain>(width, height, (x, y) => {
    if (x >= open) return Terrain.Darkness;
    const d = Math.max(Math.abs(x - village.x), Math.abs(y - village.y));
    if (d === 0) return Terrain.Village;
    if (d === 1) return Terrain.Field;
    if (river && d > 2) {
      // The river's band in this column joins the last column's, so it never leaks through a corner.
      const c = river[x]!;
      const prev = river[Math.max(0, x - 1)]!;
      const top = Math.min(c, prev);
      const bottom = Math.max(c, prev) + RIVER.width - 1;
      if (y >= top && y <= bottom) {
        const ford = fords.some((f) => x >= f && x < f + RIVER.fordWidth);
        return ford ? Terrain.Bog : Terrain.Lake;
      }
    }
    return ground(land, x, moist(x, y), elev(x, y), veg(x, y));
  });
  // A ford must lead somewhere: wade on through any lake that lies against it on either bank.
  if (river)
    for (const f of fords)
      for (let x = f; x < Math.min(open, f + RIVER.fordWidth); x++)
        for (const dir of [-1, 1]) {
          let y = dir < 0 ? Math.min(river[x]!, river[Math.max(0, x - 1)]!) - 1 : Math.max(river[x]!, river[Math.max(0, x - 1)]!) + RIVER.width;
          while (terrain.inBounds(x, y) && terrain.get(x, y) === Terrain.Lake) {
            terrain.set(x, y, Terrain.Bog);
            y += dir;
          }
        }

  // Only place sites where the apprentice can actually walk to, spread out, never next to the village.
  const walk = reachable(width, height, village, Infinity, (x, y) => TERRAIN_INFO[terrain.get(x, y)].moveCost);
  const candidates: GridPos[] = [];
  for (const i of walk.cost.keys()) {
    const p = { x: i % width, y: Math.floor(i / width) };
    const t = terrain.get(p.x, p.y);
    const inside = p.x > 0 && p.y > 0 && p.y < height - 1;
    if (inside && manhattan(p, village) >= 4 && (t === Terrain.Snow || t === Terrain.Forest || t === Terrain.Hill)) candidates.push(p);
  }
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
  // Act III's sites on the fells: the forge and the offering stone stand up on the fell sides where there are any.
  const onHill = (p: GridPos) => terrain.get(p.x, p.y) === Terrain.Hill;
  place('oldforge', opts.oldForge ?? 0, 12, 0);
  place('shard', opts.shard ?? 0, 8, 0);
  for (const where of [onHill, () => true]) {
    place('forge', opts.forge ?? 0, 10, 0, where);
    place('ukko', opts.ukko ?? 0, 8, 0, where);
    place('carving', opts.carving ?? 0, 10, 0, where);
  }
  place('runestone', opts.runestones ?? 6, 4, 4);
  place('grove', opts.groves ?? 3, 4, 5);
  place('ember', opts.embers ?? 1, 8, 0);
  // Finds lie in the open, where they can be seen (under trees they'd be hidden).
  place('find', opts.finds ?? 6, 3, 5, (p) => terrain.get(p.x, p.y) !== Terrain.Forest);

  const nodeRng = rng.fork(`nodes:${moon}`);
  // Its own stream, so the copper, the other nodes and the fishing holes stay where they were before the fells had iron.
  const ironRng = rng.fork(`iron:${moon}`);
  const ironOre = new Set<number>();
  const stock = new Grid<number>(width, height, (x, y) => {
    const t = terrain.get(x, y);
    if (land === 'fells' && t === Terrain.Hill) {
      // On the fells, copper ore shows in the fell sides (act3.md §3d), and iron ore in others: there is no bog iron.
      if (nodeRng.chance(NODES.copper)) return NODES.amount;
      if (!ironRng.chance(NODES.iron / (1 - NODES.copper))) return 0;
      ironOre.add(y * width + x);
      return NODES.amount;
    }
    return NODE_TERRAIN.includes(t) && nodeRng.chance(NODES.chance) ? NODES.amount : 0;
  });
  const ring: GridPos[] = [];
  for (let y = village.y - 1; y <= village.y + 1; y++) for (let x = village.x - 1; x <= village.x + 1; x++) if (terrain.get(x, y) === Terrain.Field) ring.push({ x, y });
  for (const p of nodeRng.shuffle(ring).slice(0, NODES.fields)) stock.set(p.x, p.y, NODES.amount);
  const fishing = new Set<number>();
  for (const i of walk.cost.keys()) {
    const p = { x: i % width, y: Math.floor(i / width) };
    if (lakeside(p) && nodeRng.chance(NODES.fishing)) fishing.add(i);
  }
  // A sauna's tile holds nothing to gather or fish, so E there always bathes (the human, after the v0.9 Act I playtest:
  // gathering by accident instead of bathing). Cleared after the draws, so the rest of the land stays as it was.
  for (const s of sites)
    if (s.kind === 'sauna') {
      stock.set(s.pos.x, s.pos.y, 0);
      fishing.delete(s.pos.y * width + s.pos.x);
      ironOre.delete(s.pos.y * width + s.pos.x);
    }

  return { seed, width, height, terrain, village, sites, stock, fishing, ironOre, land };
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
