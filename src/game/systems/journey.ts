import { FogGrid } from '../../engine/fog';
import { pathTo, reachable, type GridPos, type Reachable } from '../../engine/grid';
import { Rng } from '../../engine/rng';
import {
  CARDS,
  CHALLENGERS,
  RECIPES,
  RESOURCES,
  STARTING_DECK,
  VERSES,
  versesFromWords,
  WORDS,
  type ChallengerDef,
  type Recipe,
  type Resource,
} from '../data/cards';
import { besideLake, CAIRNS, generateBoard, Terrain, TERRAIN_INFO, type BoardMap, type Site } from '../world/mapgen';

/**
 * One moon's journey with a daily stamina pool. Pure rules over plain data: BoardScene shows them and collects
 * clicks, and tests drive them directly.
 *
 * Each day starts with a pool of stamina. Walking costs the terrain's move cost per tile, and actions cost a fixed
 * amount. The day ends when the player makes camp (1 wood: a warm night), sleeps in the cold (the next day starts
 * with less stamina) or rests at home. Gathering takes everything a tile has in one action.
 */
export const JOURNEY = {
  days: 12,
  stamina: 8,
  /** Stamina after a night in the cold. */
  coldStamina: 5,
  packSize: 10,
  sight: 3,
  scoutSight: 7,
  /** Stamina a grove gives back. */
  groveRest: 3,
};

export const ACTION_COST = { gather: 2, fish: 2, search: 3, scout: 1 } as const;

export type Stock = Record<Resource, number>;
export const emptyStock = (): Stock => ({ wood: 0, food: 0, iron: 0, honey: 0 });
export const stockTotal = (s: Stock): number => RESOURCES.reduce((n, r) => n + s[r], 0);

export type Tone = 'info' | 'good' | 'gold' | 'bad' | 'omen';
export interface JourneyMsg {
  text: string;
  tone: Tone;
}

export interface Journey {
  seed: string;
  map: BoardMap;
  fog: FogGrid;
  rng: Rng;
  challenger: ChallengerDef;
  day: number;
  stamina: number;
  pos: GridPos;
  /** What the apprentice carries; lost by half if the moon ends away from home. */
  pack: Stock;
  /** What is safe in the village. */
  home: Stock;
  words: string[];
  fragments: number;
  /** Tiles (index) with a camp: a warm place to sleep from then on. */
  camps: Set<number>;
  /** Tiles (index) already fished from. */
  fished: Set<number>;
  moonOver: boolean;
}

export function newJourney(seed: string, challengerId?: string): { journey: Journey; messages: JourneyMsg[] } {
  const map = generateBoard(seed);
  const rng = new Rng(`journey:${seed}`);
  const pickRng = rng.fork('challenger');
  const challenger = (challengerId && CHALLENGERS.find((c) => c.id === challengerId)) || pickRng.pick(CHALLENGERS);
  const j: Journey = {
    seed,
    map,
    fog: new FogGrid(map.width, map.height),
    rng: rng.fork('events'),
    challenger,
    day: 1,
    stamina: JOURNEY.stamina,
    pos: { ...map.village },
    pack: emptyStock(),
    home: emptyStock(),
    words: [],
    fragments: 0,
    camps: new Set(),
    fished: new Set(),
    moonOver: false,
  };
  j.fog.reveal(j.pos.x, j.pos.y, JOURNEY.sight + 1);
  return {
    journey: j,
    messages: [
      { text: `Omen: ${challenger.name} will come when the moon ends, in ${JOURNEY.days} days.`, tone: 'omen' },
      { text: `Its origin lies in ${CAIRNS} cairns, marked on your map. Bring home wood, iron and words.`, tone: 'omen' },
    ],
  };
}

const index = (j: Journey, p: GridPos) => p.y * j.map.width + p.x;
export const terrainAt = (j: Journey, p: GridPos): Terrain => j.map.terrain.get(p.x, p.y);
export const siteAt = (j: Journey, p: GridPos): Site | undefined => j.map.sites.find((s) => s.pos.x === p.x && s.pos.y === p.y);
export const atHome = (j: Journey): boolean => terrainAt(j, j.pos) === Terrain.Village;

/** Places shown through the fog: home, and the cairns the omen points to. */
export function landmarks(j: Journey): GridPos[] {
  return [j.map.village, ...j.map.sites.filter((s) => s.kind === 'cairn').map((s) => s.pos)];
}

/** Stamina to step onto a tile; unknown tiles can't be walked into (you can't plan through the dark). */
export function stepCost(j: Journey, x: number, y: number): number {
  return j.fog.isKnown(x, y) ? TERRAIN_INFO[j.map.terrain.get(x, y)].moveCost : Infinity;
}

/** Every tile reachable today, with its stamina cost. */
export function reach(j: Journey): Reachable {
  return reachable(j.map.width, j.map.height, j.pos, j.moonOver ? 0 : j.stamina, (x, y) => stepCost(j, x, y));
}

/** Walk to a reachable tile: spends stamina and reveals the land along the way. Returns the path, or null. */
export function moveTo(j: Journey, target: GridPos, r: Reachable = reach(j)): { path: GridPos[]; messages: JourneyMsg[] } | null {
  const cost = r.cost.get(index(j, target));
  if (j.moonOver || cost === undefined || cost === 0) return null;
  const path = pathTo(r, j.map.width, target);
  if (!path) return null;
  j.stamina -= cost;
  const messages: JourneyMsg[] = [];
  for (const p of path) {
    j.fog.fadeVisible();
    j.fog.reveal(p.x, p.y, JOURNEY.sight);
    if (terrainAt(j, p) === Terrain.Village) messages.push(...bankPack(j));
  }
  j.pos = { ...target };
  return { path, messages };
}

function bankPack(j: Journey): JourneyMsg[] {
  if (stockTotal(j.pack) === 0) return [];
  for (const r of RESOURCES) {
    j.home[r] += j.pack[r];
    j.pack[r] = 0;
  }
  return [{ text: 'You bring your pack home to Väinölä. It is safe there.', tone: 'good' }];
}

function addToPack(j: Journey, r: Resource, n: number): number {
  const got = Math.max(0, Math.min(n, JOURNEY.packSize - stockTotal(j.pack)));
  j.pack[r] += got;
  return got;
}

export type ActionId = 'gather' | 'fish' | 'search' | 'scout';

export interface ActionInfo {
  id: ActionId;
  label: string;
  cost: number;
  enabled: boolean;
  /** Why it can't be done, or what it will do. */
  tip: string;
}

const GATHER: Partial<Record<Terrain, Resource>> = { [Terrain.Forest]: 'wood', [Terrain.Bog]: 'iron', [Terrain.Field]: 'food' };

/** What the tile would give if gathered (for tooltips and icons). */
export function tileResource(j: Journey, p: GridPos): { resource: Resource; amount: number } | null {
  const resource = GATHER[terrainAt(j, p)];
  const amount = j.map.stock.get(p.x, p.y);
  return resource && amount > 0 ? { resource, amount } : null;
}

export function canFish(j: Journey, p: GridPos): boolean {
  return besideLake(j.map, p.x, p.y) && !j.fished.has(index(j, p));
}

/** The actions possible on the current tile (only the ones that make sense here are listed). */
export function actions(j: Journey): ActionInfo[] {
  const list: ActionInfo[] = [];
  const room = JOURNEY.packSize - stockTotal(j.pack);
  const afford = (c: number) => j.stamina >= c;
  const why = (c: number, extra?: string) => (!afford(c) ? `Needs ${c} stamina.` : extra);
  const res = tileResource(j, j.pos);
  if (res) {
    const c = ACTION_COST.gather;
    list.push({
      id: 'gather',
      label: `Gather ${res.resource}`,
      cost: c,
      enabled: afford(c) && room > 0,
      tip: why(c, room === 0 ? 'Your pack is full. Take it home.' : undefined) ?? `Take all ${res.amount} ${res.resource} here.`,
    });
  }
  if (canFish(j, j.pos)) {
    const c = ACTION_COST.fish;
    list.push({ id: 'fish', label: 'Fish', cost: c, enabled: afford(c) && room > 0, tip: why(c) ?? 'Cut a hole in the ice: 2 food.' });
  }
  const site = siteAt(j, j.pos);
  if (site && !site.searched) {
    const c = ACTION_COST.search;
    const what = { runestone: 'Read the runestone: learn a lost word.', grove: 'Make an offering: honey, and rest.', cairn: 'Open the cairn: a fragment of the origin.' }[site.kind];
    list.push({ id: 'search', label: 'Search', cost: c, enabled: afford(c), tip: why(c) ?? what });
  }
  if (terrainAt(j, j.pos) === Terrain.Hill) {
    const c = ACTION_COST.scout;
    list.push({ id: 'scout', label: 'Scout', cost: c, enabled: afford(c), tip: why(c) ?? 'Look out far over the land.' });
  }
  return list;
}

export function doAction(j: Journey, id: ActionId): JourneyMsg[] {
  const a = actions(j).find((x) => x.id === id);
  if (!a || !a.enabled || j.moonOver) return [];
  j.stamina -= a.cost;
  switch (id) {
    case 'gather': {
      const res = tileResource(j, j.pos)!;
      const got = addToPack(j, res.resource, res.amount);
      j.map.stock.set(j.pos.x, j.pos.y, res.amount - got);
      const full = got < res.amount ? ' Your pack is full.' : '';
      return [{ text: `You gather ${got} ${res.resource}.${full}`, tone: 'good' }];
    }
    case 'fish': {
      j.fished.add(index(j, j.pos));
      const got = addToPack(j, 'food', 2);
      return [{ text: `You catch ${got} fish.`, tone: 'good' }];
    }
    case 'scout':
      j.fog.reveal(j.pos.x, j.pos.y, JOURNEY.scoutSight);
      return [{ text: 'From the hilltop you see far across the snow.', tone: 'info' }];
    case 'search':
      return search(j, siteAt(j, j.pos)!);
  }
}

function search(j: Journey, site: Site): JourneyMsg[] {
  site.searched = true;
  switch (site.kind) {
    case 'cairn':
      j.fragments = Math.min(CAIRNS, j.fragments + 1);
      return [{ text: `Under the stones, a fragment of the origin of ${j.challenger.name} (${j.fragments}/${CAIRNS}).`, tone: 'gold' }];
    case 'grove': {
      const got = addToPack(j, 'honey', 1);
      j.stamina = Math.min(JOURNEY.stamina, j.stamina + JOURNEY.groveRest);
      return [{ text: `The grove's spirits accept your offering. You rest${got ? ' and find wild honey' : ''}.`, tone: 'good' }];
    }
    case 'runestone': {
      const word = pickWord(j);
      if (!word) return [{ text: 'The runes say nothing you do not already know.', tone: 'info' }];
      j.words.push(word);
      const verses = versesFromWords(j.words).filter((v) => v.words.includes(word));
      const verse = verses.length ? ` A verse awakens: ${verses.map((v) => CARDS[v.card]!.name).join(', ')}!` : '';
      return [{ text: `You learn the lost word "${word}".${verse}`, tone: 'gold' }];
    }
  }
}

/** A new word, preferring one that completes a verse with a word already known. */
function pickWord(j: Journey): string | undefined {
  const unknown = WORDS.filter((w) => !j.words.includes(w));
  if (unknown.length === 0) return undefined;
  const partners = unknown.filter((w) => VERSES.some((v) => v.words.includes(w) && v.words.some((o) => o !== w && j.words.includes(o))));
  return partners.length > 0 && j.rng.chance(0.6) ? j.rng.pick(partners) : j.rng.pick(unknown);
}

export type NightKind = 'home' | 'camp' | 'cold';

/** How the day can end here: rest at home, make (or reuse) a camp, or sleep in the cold. */
export function nightOptions(j: Journey): { kind: NightKind; label: string; enabled: boolean; tip: string }[] {
  if (atHome(j)) return [{ kind: 'home', label: 'Rest at home', enabled: true, tip: 'Sleep by the hearth. Full stamina tomorrow.' }];
  const hasCamp = j.camps.has(index(j, j.pos));
  return [
    {
      kind: 'camp',
      label: hasCamp ? 'Sleep at camp' : 'Make camp',
      enabled: hasCamp || j.pack.wood > 0,
      tip: hasCamp ? 'Your old camp. A warm night: full stamina tomorrow.' : j.pack.wood > 0 ? 'Burn 1 wood for a warm night: full stamina tomorrow. The camp stays.' : 'Needs 1 wood in your pack.',
    },
    { kind: 'cold', label: 'Sleep in the cold', enabled: true, tip: `No fire. Tomorrow you start with only ${JOURNEY.coldStamina} stamina.` },
  ];
}

export function endDay(j: Journey, kind: NightKind): JourneyMsg[] {
  const opt = nightOptions(j).find((o) => o.kind === kind);
  if (!opt || !opt.enabled || j.moonOver) return [];
  const msgs: JourneyMsg[] = [];
  let next: number = JOURNEY.stamina;
  if (kind === 'camp' && !j.camps.has(index(j, j.pos))) {
    j.pack.wood--;
    j.camps.add(index(j, j.pos));
    msgs.push({ text: 'You make camp. The fire pushes the cold back.', tone: 'good' });
  } else if (kind === 'cold') {
    next = JOURNEY.coldStamina;
    msgs.push({ text: 'A long, cold night. You wake stiff and tired.', tone: 'bad' });
  }
  j.day++;
  j.stamina = next;
  if (j.day > JOURNEY.days) msgs.push(...endMoon(j));
  else if (j.day === JOURNEY.days) msgs.push({ text: `The last day of the moon. ${j.challenger.name} is near.`, tone: 'omen' });
  return msgs;
}

function endMoon(j: Journey): JourneyMsg[] {
  j.moonOver = true;
  j.day = JOURNEY.days;
  j.stamina = 0;
  const msgs: JourneyMsg[] = [];
  if (!atHome(j) && stockTotal(j.pack) > 0) {
    for (const r of RESOURCES) j.pack[r] = Math.floor(j.pack[r] / 2);
    msgs.push({ text: 'The moon ends far from home. The spirits carry you back, but half your pack is lost.', tone: 'bad' });
  }
  msgs.push(...bankPack(j));
  j.pos = { ...j.map.village };
  return msgs;
}

// ---------------------------------------------------------------- the village workshop

export function canCraft(home: Stock, recipe: Recipe): boolean {
  return RESOURCES.every((r) => home[r] >= (recipe.needs[r] ?? 0));
}

export function craft(home: Stock, recipe: Recipe): boolean {
  if (!canCraft(home, recipe)) return false;
  for (const r of RESOURCES) home[r] -= recipe.needs[r] ?? 0;
  return true;
}

export function recipeFor(cardId: string): Recipe {
  const r = RECIPES.find((x) => x.card === cardId);
  if (!r) throw new Error(`no recipe for ${cardId}`);
  return r;
}

/** Hiillos's deck for the duel: the starting cards, what was crafted, the verses known and the origin song. */
export function buildDeck(crafted: string[], words: string[], fragments: number): string[] {
  const deck = [...STARTING_DECK, ...crafted, ...versesFromWords(words).map((v) => v.card)];
  if (fragments > 0) deck.push('origin');
  return deck;
}
