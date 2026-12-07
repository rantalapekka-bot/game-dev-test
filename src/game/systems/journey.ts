import { FogGrid } from '../../engine/fog';
import { pathTo, reachable, type GridPos } from '../../engine/grid';
import { Rng } from '../../engine/rng';
import {
  actPool,
  CARDS,
  CHALLENGERS,
  RECIPES,
  RESOURCES,
  STARTING_DECK,
  VERSES,
  versesFromWords,
  OLD_WORDS,
  LEGENDARY_WORDS,
  runeWords,
  type ChallengerDef,
  type Recipe,
  type Resource,
} from '../data/cards';
import { CAIRNS, CARVING_CHANCE, generateBoard, homeName, landOf, MAP_SIZE, MARKED_SITES, openWidth, siteGone, Terrain, type BoardMap, type Land, type Site } from '../world/mapgen';
import { ILMARINEN_FORGE, LEGENDS, OLD_FORGE, SAMPO_SHARDS, UKKO_STONE } from '../data/saga';
import { QUESTS, shardsFound } from './campaign';
import { CHALLENGER_OMENS, CHALLENGER_ORIGINS, EAST_FINDS, elderGreeting, FELL_FINDS, FINDS, HIILLOS_VERSES, VIPUNEN_ASLEEP, VIPUNEN_BELLY, type FindDef, type Speaker } from '../data/story';
import { GEAR_SLOTS, gearById, type GearId } from '../data/gear';
import { awayFromCamp, blessedShore, newFight, resetThreat, spawnThreats, type Fight, type Shot, type Threat } from './explore';
import { takeGear, unfoundGear, type OwnedGear, type WornGear } from './gear';

/**
 * One moon's journey, explored in real time. Pure rules over plain data: systems/explore.ts moves the apprentice and
 * the threats each tick, BoardScene shows it all and collects input, and tests drive both directly.
 *
 * Warmth is the day's budget: it drains outside the village (faster on bogs and hills, slower in forest) and comes back
 * at home, by campfires, in saunas and at groves. Actions take a few seconds. Sleeping ends the day: at home, or in a
 * camp anywhere (free, and always warm). The pack is only unloaded by sleeping at home, so each trip out costs a day.
 * If warmth runs out, the apprentice collapses, is carried home, and loses half the pack. Positions are in tiles (fractions allowed): tile (3, 4) spans x 3..4 and y 4..5.
 */
export const JOURNEY = {
  /** Days in an Act I moon: 9 since v0.7. Later acts have `laterDays`: see daysIn. */
  days: 9,
  /**
   * Days in a moon of Acts II and III. The human's Act II playtest of v0.10 finished moon 6 by day 4 with food and iron
   * piling up; they chose 7 from Act II on, keeping 9 in Act I while the land is learned.
   */
  laterDays: 7,
  warmth: 100,
  /** What the pack holds (the sledge adds to it). Was 10 until the fourth playtest found gathering too easy. */
  packSize: 6,
  /** How much faster skis are on open snow and fields. */
  skiSpeed: 1.3,
  /** How far around the village the lookout cairn shows the land each moon. */
  lookoutSight: 6,
  sight: 3,
  /** How far a hilltop shows the land. Was 7 until the v0.6 playtest found scouting not useful enough. */
  scoutSight: 10,
  /** Warmth a grove's offering gives back. */
  groveWarmth: 40,
  /** Warmth per second gained in the village and beside a campfire. */
  homeWarmRate: 40,
  fireWarmRate: 20,
  /** A campfire only warms you up to this much (the human's v0.6 playtest: fires and saunas made the cold too easy). */
  fireWarmth: 50,
  /** How close (in tiles, from the fire's centre) a campfire warms you. */
  fireRadius: 1.6,
  /** How close the village bonfire warms you: only its own tile, so the fields around home aren't free to work. */
  bonfireRadius: 0.8,
  /** Waving the torch: warmth it costs, seconds before it can be waved again, and how far it scares wolves (tiles). */
  torchCost: 10,
  torchCooldown: 3,
  torchReach: 2.2,
  /** Wood the prologue's bonfire needs. */
  bonfireWood: 3,
  /**
   * The fewest steps from Väinölä to the forest the prologue sends you to, so it teaches walking and the cold (the
   * human, after the v0.9 Act I playtest: the forest lay beside the bonfire, two steps away).
   */
  prologueSteps: 5,
  /** XP for Hiillos from an old song read at a runestone (the v0.7 playtest: the last word came on day 3 of a moon, and
   * the stones were worthless after that). */
  runeXp: 6,
  /** A runestone holds a new word this often, and an old song otherwise (the human's call after the v0.7 playtest, so
   * that each campaign unlocks different words, and seldom all of them). The first stone always holds a word. Lowered
   * from a half after the eighth playtest, where every word was known by moon 5: a run now finds about 7 of the 10. */
  runeWordChance: 0.2,
  /** A find holds a piece of Hiillos's gear this often (at most one a moon; the campaign's first find always does). The
   * v0.7 playtest found the finds dull, and the human asked for gear to be found in them. */
  gearChance: 0.35,
};

/** Warmth lost per second on each kind of ground. */
export const DRAIN: Record<Terrain, number> = {
  [Terrain.Snow]: 3.8,
  [Terrain.Field]: 3.2,
  [Terrain.Forest]: 2.3,
  [Terrain.Bog]: 5,
  [Terrain.Hill]: 5,
  [Terrain.Lake]: 3.8,
  [Terrain.Village]: 0,
  [Terrain.Darkness]: 3,
};

/**
 * Warmth lost per second on this ground. With fell skis (the ski-maker's third level, the human's idea), the fell sides
 * cost only half their extra cold over open snow.
 */
export function drainAt(j: Journey, t: Terrain): number {
  const ground = t === Terrain.Hill && j.fellSkis ? DRAIN[Terrain.Hill] - (DRAIN[Terrain.Hill] - DRAIN[Terrain.Snow]) / 2 : DRAIN[t];
  return j.brand ? ground * (1 - BRAND.cut) : ground;
}

/**
 * A brand kindled at a campfire and carried (the human, after the v0.9 Act I playtest: "offering one wood at the
 * campfire outside village gives you -20% cold for the day. Like taking a warming torch with you"): for `wood` from
 * the pack, the cold of the ground costs `cut` less until the day ends. Not the torch (F), which drives off beasts.
 */
export const BRAND = { cut: 0.2, wood: 1 };

/** Walking speed in tiles per second. Zero can't be entered. */
export const SPEED: Record<Terrain, number> = {
  [Terrain.Snow]: 2.2,
  [Terrain.Field]: 2.2,
  [Terrain.Village]: 2.4,
  [Terrain.Forest]: 1.4,
  [Terrain.Hill]: 1.4,
  [Terrain.Bog]: 1.1,
  [Terrain.Lake]: 0,
  [Terrain.Darkness]: 0,
};

/** Seconds each action takes. */
export const ACTION_TIME = { gather: 3, fish: 3, search: 4, scout: 2, bathe: 3, kindle: 1 } as const;

export type Stock = Record<Resource, number>;
export const emptyStock = (): Stock => ({ wood: 0, food: 0, iron: 0, honey: 0, copper: 0 });
export const stockTotal = (s: Stock): number => RESOURCES.reduce((n, r) => n + s[r], 0);

/** 'story' and 'omen' are shown in a box that waits to be clicked away; the rest go to the message log. */
export type Tone = 'info' | 'good' | 'gold' | 'bad' | 'omen' | 'story';
export interface JourneyMsg {
  text: string;
  tone: Tone;
  /** For a box: its title (the default is the place's name). */
  title?: string;
  /** For a box: the short line left in the message log once it's closed (the default is the whole text). */
  logLine?: string;
  /** For a box: who speaks it (a portrait and a name). */
  speaker?: Speaker;
  /** For a box: the story itself (speech, an origin, a verse), set apart from the advice around it (the v0.7 playtest). */
  quote?: string;
  /** For a box: advice after the quote, in a quieter colour. */
  note?: string;
  /** Writes this chapter of the tale into the lore book when shown (data/story.ts TALE). */
  tale?: string;
}

export type ActionId = keyof typeof ACTION_TIME;

/** What the campaign brings into a moon (systems/campaign.ts). Without it, a journey stands alone. */
export interface MoonSetup {
  moon: number;
  /** The storehouse, shared with the campaign: what is banked stays banked between moons. */
  home: Stock;
  /** Words known, shared with the campaign. */
  words: string[];
  packBonus: number;
  skis: boolean;
  /** The lookout cairn's level. */
  lookout: number;
  /** Verses of Hiillos's origin found (ids), shared with the campaign. */
  origin: string[];
  /** Steps of quests taken, shared with the campaign (Vipunen's: found, then the staff forged). */
  quests?: string[];
  /** How the last moon's duel went, for the elder's greeting. */
  last?: 'won' | 'lost';
  /** Gear found and worn, shared with the campaign. */
  gear?: OwnedGear;
  worn?: WornGear;
  /** Duels won so far. */
  wins?: number;
  /**
   * Duels won in this act so far: each pushes the dark back in this act's land (world/mapgen.ts openWidth). Each act
   * has its own land, so the dark starts over in each. Without it, it is worked out from `wins` and the moon.
   */
  actWins?: number;
  /** Legendary words found in any campaign (the lore book): a rock carving prefers one never found before. */
  legendsFound?: string[];
  /** The smithy's level: the apprentice's axe (combat.md: hand axe 1, iron axe 2, copper-bitted axe 3). */
  smithy?: number;
  /** Fell skis (the ski-maker's third level): the fell sides cost half their extra cold. */
  fellSkis?: boolean;
}

export interface Journey {
  seed: string;
  /** Which moon of the campaign (1 = the first). */
  moon: number;
  map: BoardMap;
  fog: FogGrid;
  rng: Rng;
  challenger: ChallengerDef;
  day: number;
  warmth: number;
  /** The most warmth can reach until the next rest. A wolf's bite lowers it, so a fire or sauna can't undo the bite. */
  maxWarmth: number;
  /** Saunas (tile index) bathed in today: each warms once per day. */
  bathed: Set<number>;
  /** Where the apprentice stands, in tiles. */
  at: { x: number; y: number };
  /** The tile the apprentice stands on (kept in step with `at`). */
  pos: GridPos;
  /** An action under way, finishing when `left` reaches zero. */
  busy: { id: ActionId; left: number; total: number; tile: GridPos } | null;
  /** Tiles still to walk through after a click, nearest first. */
  route: GridPos[] | null;
  threats: Threat[];
  /** What the apprentice carries; lost by half on collapsing, or if the moon ends away from home. */
  pack: Stock;
  /** What is safe in the village. */
  home: Stock;
  words: string[];
  fragments: number;
  /** Tiles (index) already fished from. */
  fished: Set<number>;
  moonOver: boolean;
  /** The village bonfire. Unlit only in the prologue, when the village gives no warmth until it burns. */
  bonfireLit: boolean;
  /** Seconds until the torch can be waved again. */
  torchCooldown: number;
  packSize: number;
  skis: boolean;
  /** The lookout cairn marks runestones and groves on the map. */
  markLore: boolean;
  /** Verses of Hiillos's origin found so far (ids); shared with the campaign. */
  origin: string[];
  /** Steps of quests taken; shared with the campaign. */
  quests: string[];
  /** Scouted today: an arrow at the screen's edge points to the nearest unopened cairn until the day ends. */
  guide: boolean;
  /** Old songs read at runestones once every word is known: runeXp each for Hiillos at the moon's end. */
  songs: number;
  /** Gear found and worn, shared with the campaign (null outside a campaign, as in the prologue: no gear there). */
  gear: OwnedGear | null;
  worn: WornGear | null;
  /** A piece of gear was found this moon (one a moon at most). */
  gearFound: boolean;
  /** Legendary words found in any campaign (from the lore book), so a carving can prefer a new one. */
  legendsFound: string[];
  /** Seconds since the apprentice last moved (working counts as standing still): a wisp loses you at 1.5. */
  still: number;
  /** Otso's blessing, for honey given to the bear: the eagle leaves you alone until morning. */
  blessed: boolean;
  /** Lake tiles (index) whose näkki took iron today: fishing beside them gives a fish more. */
  lakeBlessed: Set<number>;
  /** The apprentice's fighting state: facing, the swing gauge, the shield, being hit (systems/explore.ts). */
  fight: Fight;
  /** Arrows and binding spells in flight. */
  shots: Shot[];
  /** The axe's damage at a full gauge: the smithy's level (1 to 3). */
  axe: number;
  /** Fell skis: the fell sides cost half their extra cold. */
  fellSkis: boolean;
  /**
   * Words a sorcerer of Pohjola has bound (taken out of `words`), and which sorcerer (its index in `threats`). Beating
   * that sorcerer frees them; the rest come back once the moon's duel is over (restoreAfterDuel).
   */
  bound: { word: string; by: number }[];
  /** Gear Louhi's eagle carried to its eyrie (an 'eyrie' site): searching there takes it back. */
  eyrie: { pos: GridPos; id: GearId; level: number }[];
  /** A brand kindled at a campfire burns: the ground's cold is cut by BRAND.cut until the day ends. */
  brand: boolean;
}

/** How many days the moon has: 9 in Act I (moons 1-3), 7 after. */
export function daysIn(moon: number): number {
  return moon >= 4 ? JOURNEY.laterDays : JOURNEY.days;
}

export function newJourney(seed: string, challengerId?: string, setup?: MoonSetup): { journey: Journey; messages: JourneyMsg[] } {
  const moon = setup?.moon ?? 1;
  const land = landOf(moon);
  const actWins = setup?.actWins ?? Math.min(setup?.wins ?? 0, (moon - 1) % 3);
  const words = setup?.words ?? [];
  const quests = setup?.quests ?? [];
  const legendsFound = setup?.legendsFound ?? [];
  const fells = land === 'fells';
  const map = generateBoard(seed, {
    moon,
    land,
    openWidth: openWidth(actWins),
    embers: (setup?.origin.length ?? 0) < HIILLOS_VERSES.length ? 1 : 0,
    // Act II's moons, until he is woken: the barrow is where it is, each moon ("it's mythical").
    barrow: moon > 3 && moon <= 6 && !words.includes(OLD_WORDS[0]!) ? 1 : 0,
    // Act III's sites (act3.md §2): a shard each moon until all three are found, the forge and the stone until their
    // words are known, and the old forge on the last two moons until it has been found.
    shard: fells && shardsFound(quests) < 3 ? 1 : 0,
    forge: fells && !words.includes(COPPER) ? 1 : 0,
    ukko: fells && !words.includes(STORM) ? 1 : 0,
    oldForge: fells && moon >= 8 && !quests.includes(QUESTS.oldForge) ? 1 : 0,
    carving: fells && LEGENDARY_WORDS.some((w) => !words.includes(w)) && new Rng(`carving:${seed}:${moon}`).chance(CARVING_CHANCE) ? 1 : 0,
  });
  const rng = new Rng(moon === 1 ? `journey:${seed}` : `journey:${seed}:${moon}`);
  const pickRng = rng.fork('challenger');
  const challenger = (challengerId && CHALLENGERS.find((c) => c.id === challengerId)) || pickRng.pick(actPool(1));
  const j: Journey = {
    seed,
    moon,
    map,
    fog: new FogGrid(map.width, map.height),
    rng: rng.fork('events'),
    challenger,
    day: 1,
    warmth: JOURNEY.warmth,
    maxWarmth: JOURNEY.warmth,
    bathed: new Set(),
    at: { x: map.village.x + 0.5, y: map.village.y + 0.5 },
    pos: { ...map.village },
    busy: null,
    route: null,
    threats: [],
    pack: emptyStock(),
    home: setup?.home ?? emptyStock(),
    words,
    fragments: 0,
    fished: new Set(),
    moonOver: false,
    bonfireLit: true,
    torchCooldown: 0,
    packSize: JOURNEY.packSize + (setup?.packBonus ?? 0),
    skis: setup?.skis ?? false,
    markLore: (setup?.lookout ?? 0) >= 2,
    guide: false,
    origin: setup?.origin ?? [],
    quests,
    songs: 0,
    gear: setup?.gear ?? null,
    worn: setup?.worn ?? null,
    gearFound: false,
    legendsFound,
    still: 0,
    blessed: false,
    lakeBlessed: new Set(),
    fight: newFight(),
    shots: [],
    axe: Math.max(1, Math.min(3, setup?.smithy ?? 1)),
    fellSkis: setup?.fellSkis ?? false,
    bound: [],
    eyrie: [],
    brand: false,
  };
  // The lookout cairn: level 1 shows the land around home, level 3 (copper) twice as far.
  const lookout = setup?.lookout ?? 0;
  j.fog.reveal(j.pos.x, j.pos.y, lookout >= 3 ? JOURNEY.lookoutSight * 2 : lookout >= 1 ? JOURNEY.lookoutSight : JOURNEY.sight + 1);
  spawnThreats(j);
  // The elder reads the omen (the v0.7 playtest: who knows they are coming?). The cairns show through the dark on the
  // board itself: there is no separate map, so the text no longer says "marked on your map".
  const omen = CHALLENGER_OMENS[challenger.id] ?? `${challenger.name} is coming.`;
  return {
    journey: j,
    messages: [
      {
        speaker: 'elder',
        title: `The ${ORDINAL[moon] ?? `${moon}th`} moon`,
        text: elderGreeting(setup?.last),
        quote: `"${omen} It will be at the singing stone when the moon ends, in ${daysIn(moon)} days."`,
        note: omenNote(map, setup?.last === 'won' && actWins > 0 && openWidth(actWins) > openWidth(actWins - 1)),
        tone: 'omen',
        logLine: `${challenger.name} comes in ${daysIn(moon)} days. Its origin is in ${CAIRNS} cairns.`,
      },
    ],
  };
}

/** Act III's quest words (data/cards.ts FELL_WORDS): Copper from Ilmarinen, Storm from Ukko's stone. */
const COPPER = 'Copper';
const STORM = 'Storm';
/** Copper ore Ilmarinen needs for Louhi's chain (act3.md §3d), and honey Ukko's stone takes (AI drafts). */
export const QUEST_COSTS = { forgeCopper: 4, ukkoHoney: 1 };

/** The elder's advice under the omen: what this land holds, and the sites that show through the dark. */
function omenNote(map: BoardMap, opened: boolean): string {
  const has = (k: Site['kind']) => map.sites.some((s) => s.kind === k);
  const where = { forest: 'out in the snow', river: 'along the black river', fells: 'up on the fells' }[map.land];
  const bring = { forest: 'wood, iron and words', river: 'wood, iron and words', fells: 'wood, copper and iron ore, and words' }[map.land];
  // The dark draws back with each win in this act's land; on the bright fells, it is the aurora that lights more.
  const more = {
    forest: 'Since the last win, the dark has drawn back in the east: there is new land to walk.',
    river: 'Since the last win, the mist has lifted further down the river: there is new land to walk.',
    fells: 'Since the last win, the aurora lights more of the fells to the east: there is new land to walk.',
  }[map.land];
  return [
    `Its origin is told in ${CAIRNS} cairns ${where}: their stones show through the dark. Bring home ${bring}.`,
    map.land === 'river' ? 'The black river can only be waded at its fords.' : '',
    map.land === 'fells' ? "Wood grows only down in the valleys. Copper ore shows green in the fell sides, and iron ore red with rust. Out on the open fell, beware the eagle's shadow: keep under the trees." : '',
    opened ? more : '',
    has('barrow') ? "Vipunen's barrow shows through the dark, far out." : '',
    has('forge') ? "Ilmarinen's forge smokes on a fell: he needs copper ore." : '',
    has('ukko') ? "Ukko's offering stone stands on a height: the thunder god takes honey." : '',
    has('shard') ? "A Sampo piece glints somewhere on the fells." : '',
    has('oldforge') ? 'The old forge where the Sampo was made shows through the dark.' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

const ORDINAL: Record<number, string> ={ 1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth' };

/** Walking speed on a kind of ground, with skis if the village has made them. */
export function walkSpeed(j: Journey, t: Terrain): number {
  return SPEED[t] * (j.skis && (t === Terrain.Snow || t === Terrain.Field) ? JOURNEY.skiSpeed : 1);
}

export const tileIndex = (j: Journey, p: GridPos): number => p.y * j.map.width + p.x;
export const terrainAt = (j: Journey, p: GridPos): Terrain => j.map.terrain.get(p.x, p.y);
/** The site on a tile, if any: a one-time site once searched is gone from the map (mapgen.ts siteGone). */
export const siteAt = (j: Journey, p: GridPos): Site | undefined => j.map.sites.find((s) => s.pos.x === p.x && s.pos.y === p.y && !siteGone(s));
export const atHome = (j: Journey): boolean => terrainAt(j, j.pos) === Terrain.Village;

/** Can this tile be walked on? */
export function passable(j: Journey, x: number, y: number): boolean {
  return j.map.terrain.inBounds(x, y) && SPEED[j.map.terrain.get(x, y)] > 0;
}

/** Places shown through the fog: home, the cairns the omen points to (and the act's story sites), and with the lookout,
 * runestones and groves. */
export function landmarks(j: Journey): GridPos[] {
  const shown = (s: Site) => MARKED_SITES.includes(s.kind) || (j.markLore && (s.kind === 'runestone' || s.kind === 'grove'));
  return [j.map.village, ...j.map.sites.filter((s) => shown(s) && !siteGone(s)).map((s) => s.pos)];
}

/** A walking route to a tile (for click-to-move), fastest first, or null if it can't be reached. */
export function routeTo(j: Journey, target: GridPos): GridPos[] | null {
  if (!passable(j, target.x, target.y)) return null;
  const r = reachable(j.map.width, j.map.height, j.pos, Infinity, (x, y) => (passable(j, x, y) ? 1 / walkSpeed(j, j.map.terrain.get(x, y)) : Infinity));
  return pathTo(r, j.map.width, target);
}

export function bankPack(j: Journey): JourneyMsg[] {
  if (stockTotal(j.pack) === 0) return [];
  for (const r of RESOURCES) {
    j.home[r] += j.pack[r];
    j.pack[r] = 0;
  }
  return [{ text: `You bring your pack home to ${homeName(j.map.land)}. It is safe there.`, tone: 'good' }];
}

/** Put up to n of a resource into the pack, as much as fits; returns how many went in. */
export function addToPack(j: Journey, r: Resource, n: number): number {
  const got = Math.max(0, Math.min(n, j.packSize - stockTotal(j.pack)));
  j.pack[r] += got;
  return got;
}

function loseHalfPack(j: Journey): void {
  for (const r of RESOURCES) j.pack[r] = Math.floor(j.pack[r] / 2);
}

export interface ActionInfo {
  id: ActionId;
  label: string;
  /** Seconds it takes. */
  time: number;
  enabled: boolean;
  /** Why it can't be done, or what it will do. */
  tip: string;
}

/**
 * What each kind of ground gives in each land: on the fells copper ore comes from the fell sides, and there is no bog.
 * The fells' iron is ore in some of their sides (`BoardMap.ironOre`, see tileResource).
 */
const GATHER: Record<Land, Partial<Record<Terrain, Resource>>> = {
  forest: { [Terrain.Forest]: 'wood', [Terrain.Bog]: 'iron', [Terrain.Field]: 'food' },
  river: { [Terrain.Forest]: 'wood', [Terrain.Bog]: 'iron', [Terrain.Field]: 'food' },
  fells: { [Terrain.Forest]: 'wood', [Terrain.Hill]: 'copper', [Terrain.Field]: 'food' },
};

/** What the tile would give if gathered (for tooltips and badges). */
export function tileResource(j: Journey, p: GridPos): { resource: Resource; amount: number } | null {
  const ground = terrainAt(j, p);
  const resource = ground === Terrain.Hill && j.map.ironOre.has(tileIndex(j, p)) ? 'iron' : GATHER[j.map.land][ground];
  const amount = j.map.stock.get(p.x, p.y);
  return resource && amount > 0 ? { resource, amount } : null;
}

export function canFish(j: Journey, p: GridPos): boolean {
  return j.map.fishing.has(tileIndex(j, p)) && !j.fished.has(tileIndex(j, p));
}

/** Close enough to a campfire on the land to be warmed by it (from its centre, JOURNEY.fireRadius). */
export function byCampfire(j: Journey): boolean {
  return j.map.sites.some((s) => s.kind === 'fire' && Math.hypot(j.at.x - (s.pos.x + 0.5), j.at.y - (s.pos.y + 0.5)) < JOURNEY.fireRadius);
}

/** The actions possible on the current tile (only the ones that make sense here are listed). */
export function actions(j: Journey): ActionInfo[] {
  const list: ActionInfo[] = [];
  const site = siteAt(j, j.pos);
  // In a sauna there is only the bath, so E there always bathes (the v0.9 Act I playtest).
  if (site?.kind === 'sauna') {
    const used = j.bathed.has(tileIndex(j, j.pos));
    const tip = used ? 'The stones have cooled. The sauna is heated again tomorrow.' : j.warmth >= j.maxWarmth ? 'You are as warm as you can be.' : 'Steam on hot stones: full warmth. Once a day.';
    list.push({ id: 'bathe', label: 'Bathe in the sauna', time: ACTION_TIME.bathe, enabled: !used && j.warmth < j.maxWarmth, tip });
    return list;
  }
  const room = j.packSize - stockTotal(j.pack);
  const full = 'Your pack is full. Take it home.';
  const res = tileResource(j, j.pos);
  if (res)
    list.push({ id: 'gather', label: `Gather ${res.resource}`, time: ACTION_TIME.gather, enabled: room > 0, tip: room > 0 ? `Take all ${res.amount} ${res.resource} here.` : full });
  if (canFish(j, j.pos)) list.push({ id: 'fish', label: 'Fish', time: ACTION_TIME.fish, enabled: room > 0, tip: room > 0 ? 'Cut a hole in the ice: 2 food.' : full });
  if (site && site.kind !== 'fire' && !site.searched) {
    const what = {
      runestone: 'Read the runestone: learn a lost word. Two words make a verse.',
      grove: 'Make an offering: honey, and warmth.',
      cairn: `Open the cairn: a fragment of the origin of ${j.challenger.name}, for the Song of Origin.`,
      find: 'Something lies here in the snow.',
      ember: 'An ember glows in the snow, though no fire ever burned here.',
      barrow: 'Antero Vipunen sleeps under this hill. Climb into his mouth and make him sing the oldest words.',
      shard: 'Something bright is frozen into the ice here, bright as a sun.',
      forge:
        j.pack.copper >= QUEST_COSTS.forgeCopper
          ? `Give Ilmarinen ${QUEST_COSTS.forgeCopper} copper ore for Louhi's chain.`
          : `Ilmarinen the smith works here. He needs ${QUEST_COSTS.forgeCopper} copper ore (you carry ${j.pack.copper}).`,
      ukko: j.pack.honey >= QUEST_COSTS.ukkoHoney ? `Offer ${QUEST_COSTS.ukkoHoney} honey to Ukko, the god of thunder.` : 'Ukko, the god of thunder, takes honey. You carry none.',
      oldforge: 'A forge older than any song, cold for a lifetime. Search the ashes.',
      carving: 'An ancient carving in the rock, older than the runestones. Read it.',
      eyrie: "Louhi's eagle nests here. Search the eyrie for what it took.",
    }[site.kind];
    const label = { forge: 'Visit the forge', ukko: 'Make an offering', carving: 'Read the carving', eyrie: 'Search the eyrie' } as Partial<Record<Site['kind'], string>>;
    list.push({ id: 'search', label: label[site.kind] ?? 'Search', time: ACTION_TIME.search, enabled: true, tip: what });
  }
  if (terrainAt(j, j.pos) === Terrain.Hill) list.push({ id: 'scout', label: 'Scout', time: ACTION_TIME.scout, enabled: true, tip: 'Look out far over the land.' });
  // A brand from a campfire on the land (not in the prologue, whose wood is the bonfire's).
  if (j.bonfireLit && byCampfire(j)) {
    const tip = j.brand
      ? 'Your brand still burns.'
      : j.pack.wood >= BRAND.wood
        ? `Light a brand from the fire to carry with you: ${Math.round(BRAND.cut * 100)}% less cold for the rest of the day.`
        : `Light a brand from the fire to carry with you: ${Math.round(BRAND.cut * 100)}% less cold for the rest of the day. It takes ${BRAND.wood} wood from your pack, and you carry none.`;
    list.push({ id: 'kindle', label: `Kindle a brand (${BRAND.wood} wood)`, time: ACTION_TIME.kindle, enabled: !j.brand && j.pack.wood >= BRAND.wood, tip });
  }
  return list;
}

/** Begin an action; it finishes in systems/explore.ts after its time, unless the apprentice moves. */
export function startAction(j: Journey, id: ActionId): boolean {
  const a = actions(j).find((x) => x.id === id);
  if (!a || !a.enabled || j.moonOver || j.busy) return false;
  j.busy = { id, left: a.time, total: a.time, tile: { ...j.pos } };
  j.route = null;
  return true;
}

/** The effect of an action (when it finishes). */
export function doAction(j: Journey, id: ActionId): JourneyMsg[] {
  const a = actions(j).find((x) => x.id === id);
  if (!a || !a.enabled || j.moonOver) return [];
  switch (id) {
    case 'gather': {
      const res = tileResource(j, j.pos)!;
      const got = addToPack(j, res.resource, res.amount);
      j.map.stock.set(j.pos.x, j.pos.y, res.amount - got);
      const full = got < res.amount ? ' Your pack is full.' : '';
      return [{ text: `You gather ${got} ${res.resource}.${full}`, tone: 'good' }];
    }
    case 'fish': {
      j.fished.add(tileIndex(j, j.pos));
      // A lake whose näkki was given iron today is generous (AI draft: a fish more).
      const blessed = blessedShore(j, j.pos);
      const got = addToPack(j, 'food', blessed ? 3 : 2);
      return [{ text: `You catch ${got} fish.${blessed ? ' The näkki keeps its side of the bargain.' : ''}`, tone: 'good' }];
    }
    case 'scout':
      return scout(j);
    case 'bathe':
      j.bathed.add(tileIndex(j, j.pos));
      j.warmth = Math.max(j.warmth, j.maxWarmth);
      return [{ text: 'Löyly hisses on the stones. You come out steaming, warm to the bone.', tone: 'good' }];
    case 'search':
      return search(j, siteAt(j, j.pos)!);
    case 'kindle':
      j.pack.wood -= BRAND.wood;
      j.brand = true;
      return [{ text: `You light a brand from the fire and carry it with you. Until you sleep, the cold bites ${Math.round(BRAND.cut * 100)}% less.`, tone: 'good' }];
  }
}

const SITE_NAME: Record<Site['kind'], [string, string]> = {
  runestone: ['a runestone', 'runestones'],
  grove: ['a grove', 'groves'],
  cairn: ['a cairn', 'cairns'],
  fire: ['a campfire', 'campfires'],
  sauna: ['a sauna', 'saunas'],
  find: ['something in the snow', 'things in the snow'],
  ember: ['a strange glow', 'strange glows'],
  barrow: ["Vipunen's barrow", "Vipunen's barrow"],
  shard: ['a bright glint', 'bright glints'],
  forge: ["Ilmarinen's forge", 'forges'],
  ukko: ["Ukko's offering stone", 'offering stones'],
  oldforge: ['the old forge', 'old forges'],
  carving: ['a carved rock', 'carved rocks'],
  eyrie: ["the eagle's eyrie", 'eyries'],
};

/** Look out from a hilltop: the land around shows, the message says what's new, and the nearest cairn is pointed out. */
function scout(j: Journey): JourneyMsg[] {
  const r = JOURNEY.scoutSight;
  const hidden: GridPos[] = [];
  for (let y = j.pos.y - r; y <= j.pos.y + r; y++)
    for (let x = j.pos.x - r; x <= j.pos.x + r; x++) if (j.map.terrain.inBounds(x, y) && !j.fog.isKnown(x, y)) hidden.push({ x, y });
  j.fog.reveal(j.pos.x, j.pos.y, r);
  const found = hidden.filter((p) => j.fog.isKnown(p.x, p.y));
  const counts = new Map<Site['kind'], number>();
  for (const p of found) {
    const site = siteAt(j, p);
    if (site && !site.searched) counts.set(site.kind, (counts.get(site.kind) ?? 0) + 1);
  }
  const nodes = found.filter((p) => tileResource(j, p) || canFish(j, p)).length;
  const parts = [...counts].map(([kind, n]) => (n === 1 ? SITE_NAME[kind][0] : `${n} ${SITE_NAME[kind][1]}`));
  if (nodes) parts.push(`${nodes} ${nodes === 1 ? 'place' : 'places'} to gather`);
  const seen = parts.length ? `you spot ${listing(parts)}` : 'you see nothing new';
  j.guide = nearestGoal(j) !== null;
  const guide = j.guide ? ' You mark the way to the nearest cairn.' : '';
  return [{ text: `From the hilltop ${seen}.${guide}`, tone: 'info' }];
}

function listing(parts: string[]): string {
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** The nearest unopened cairn (what the scouting arrow points to), or null. */
export function nearestGoal(j: Journey): GridPos | null {
  let best: GridPos | null = null;
  let bestD = Infinity;
  for (const s of j.map.sites) {
    if (s.kind !== 'cairn' || s.searched) continue;
    const d = Math.hypot(s.pos.x - j.pos.x, s.pos.y - j.pos.y);
    if (d < bestD) {
      bestD = d;
      best = s.pos;
    }
  }
  return best;
}

function search(j: Journey, site: Site): JourneyMsg[] {
  site.searched = true;
  switch (site.kind) {
    case 'cairn': {
      // The v0.7 playtest: what a cairn does wasn't clear. Show the origin itself, and say what it's worth in the duel.
      j.fragments = Math.min(CAIRNS, j.fragments + 1);
      const name = j.challenger.name;
      const line = CHALLENGER_ORIGINS[j.challenger.id]?.[j.fragments - 1];
      const song = originPerFragment() * j.fragments;
      const c = j.challenger;
      const told =
        j.fragments === 1
          ? ` It tells its first weakness: ${c.weaknesses[0]}.`
          : j.fragments === 2
            ? ` It tells all its weaknesses: ${c.weaknesses.join(' and ')}.`
            : c.resists.length
              ? ` It tells what it resists: ${c.resists.join(' and ')}.`
              : ' It tells that it resists nothing.';
      return [
        {
          text: `Under the stones lies a fragment of the origin of ${name} (${j.fragments}/${CAIRNS}):`,
          ...(line ? { quote: line } : {}),
          note: `Knowing where a thing comes from is power over it.${told} In the duel, Hiillos sings this as the Song of Origin: ${song} damage now, ${originPerFragment()} more for each fragment you find.`,
          tone: 'story',
          title: `The origin of ${name}`,
          logLine: `Origin of ${name}: ${j.fragments}/${CAIRNS}.${told} The Song of Origin now deals ${song}.`,
        },
      ];
    }
    case 'grove': {
      const got = addToPack(j, 'honey', 1);
      j.warmth = Math.max(j.warmth, Math.min(j.maxWarmth, j.warmth + JOURNEY.groveWarmth));
      return [{ text: `The grove's spirits accept your offering. Warmth returns${got ? ', and you find wild honey' : ''}.`, tone: 'good' }];
    }
    case 'runestone': {
      const word = j.words.length === 0 || j.rng.chance(JOURNEY.runeWordChance) ? pickWord(j) : undefined;
      if (!word) {
        j.songs++;
        return [{ text: `These runes hold no lost word, but read aloud they keep an old song, and you learn it to sing to Hiillos: +${JOURNEY.runeXp} XP when the moon ends.`, tone: 'gold' }];
      }
      j.words.push(word);
      // Say what a word is for every time (the v0.7 playtest: "what I don't understand are the words").
      const verses = versesFromWords(j.words).filter((v) => v.words.includes(word));
      if (verses.length) {
        const made = verses.map((v) => `"${v.words.join('" + "')}" make ${CARDS[v.card]!.name}`).join('; ');
        return [{ text: `You learn the lost word "${word}". ${made}: a verse, and a new card Hiillos will sing in every duel!`, tone: 'gold' }];
      }
      return [{ text: `You learn the lost word "${word}". On its own it does nothing: find the word it pairs with, and the two make a verse, a card for Hiillos.`, tone: 'gold' }];
    }
    case 'find': {
      const gear = findGear(j);
      if (gear) return gear;
      const f = j.rng.pick(findsOf(j.map.land, site.pos));
      const got = Object.entries(f.gives ?? {}).map(([r, n]) => `${addToPack(j, r as Resource, n)} ${r}`);
      if (f.warmth) j.warmth = Math.max(j.warmth, Math.min(j.maxWarmth, j.warmth + f.warmth));
      const full = f.gives && got.every((g) => g.startsWith('0 ')) ? ' Your pack is full, so you leave it.' : '';
      const taken = got.filter((g) => !g.startsWith('0 '));
      const gain = taken.length ? ` (+${taken.join(', +')})` : f.warmth ? ' (warm again)' : '';
      return [{ text: `${f.text}${gain}${full}`, tone: 'good' }];
    }
    case 'barrow': {
      // Asleep, until the apprentice brings the iron staff from the smithy (the human's quest, after the eighth playtest).
      if (!j.quests.includes('vipunen-staff')) {
        if (!j.quests.includes('vipunen-found')) j.quests.push('vipunen-found');
        return [{ ...VIPUNEN_ASLEEP, tone: 'story' as const, logLine: 'Vipunen sleeps too deep to wake. The smithy can forge an iron staff to wake him.' }];
      }
      for (const w of OLD_WORDS) if (!j.words.includes(w)) j.words.push(w);
      return VIPUNEN_BELLY.map((p, i) => ({
        ...p,
        tone: 'story' as const,
        tale: i === 0 ? 'belly' : undefined,
        logLine: i === 0 ? 'Vipunen gave you the oldest words: Deep and Bear.' : 'The first fragment of the Origin of the Long Night.',
      }));
    }
    case 'ember': {
      const verse = HIILLOS_VERSES.find((v) => !j.origin.includes(v.id));
      if (!verse) return [{ text: 'The ember has gone out.', tone: 'info' }];
      j.origin.push(verse.id);
      return [
        {
          text: "You lift the ember from the snow. It does not burn you. In its glow you hear a song, in a voice like Hiillos's own:",
          quote: verse.lines.join('\n'),
          note: verse.bonus,
          tone: 'story',
          title: 'An ember in the snow',
          logLine: "You found a verse of Hiillos's origin.",
        },
      ];
    }
    case 'shard': {
      // One shard of the Sampo each moon on the fells, found in order (campaign.ts QUESTS).
      const n = Math.min(3, shardsFound(j.quests) + 1);
      if (!j.quests.includes(QUESTS.shard(n))) j.quests.push(QUESTS.shard(n));
      return [{ ...SAMPO_SHARDS[n - 1]!, tone: 'story', logLine: `You found a Sampo piece (${n}/3).` }];
    }
    case 'forge': {
      // Ilmarinen's quest (act3.md §3d): bring him copper ore for Louhi's chain, and he gives the word Copper. The forge
      // stays until then, so the apprentice can come back with the ore the same moon.
      const first = !j.quests.includes(QUESTS.ilmarinenFound);
      if (first) j.quests.push(QUESTS.ilmarinenFound);
      if (j.pack.copper < QUEST_COSTS.forgeCopper) {
        site.searched = false;
        const page = first ? ILMARINEN_FORGE.first : ILMARINEN_FORGE.waiting;
        return [{ ...page, tone: 'story', logLine: `Ilmarinen needs ${QUEST_COSTS.forgeCopper} copper ore. You carry ${j.pack.copper}.` }];
      }
      j.pack.copper -= QUEST_COSTS.forgeCopper;
      if (!j.words.includes(COPPER)) j.words.push(COPPER);
      return [{ ...ILMARINEN_FORGE.done, tone: 'story', logLine: `Ilmarinen took the ore and taught you the word "${COPPER}".` }];
    }
    case 'ukko': {
      if (j.pack.honey < QUEST_COSTS.ukkoHoney) {
        site.searched = false;
        return [{ ...UKKO_STONE.noHoney, tone: 'story', logLine: "Ukko's stone takes honey." }];
      }
      j.pack.honey -= QUEST_COSTS.ukkoHoney;
      if (!j.words.includes(STORM)) j.words.push(STORM);
      return [{ ...UKKO_STONE.done, tone: 'story', logLine: `Thunder answered your offering: you learned the word "${STORM}".` }];
    }
    case 'oldforge': {
      if (!j.quests.includes(QUESTS.oldForge)) j.quests.push(QUESTS.oldForge);
      return [{ ...OLD_FORGE, tone: 'story', logLine: 'The third fragment of the Origin of the Long Night.' }];
    }
    case 'carving':
      return readCarving(j);
    case 'eyrie':
      return searchEyrie(j, site);
    default:
      return [];
  }
}

/**
 * What lies in the snow in each land: Act I's forest finds, the land of the dead's by Tuonela's black river and east of
 * where Act I's dark stood at first (story.ts), and the fells' own.
 */
export function findsOf(land: Land, pos: GridPos): readonly FindDef[] {
  if (land === 'fells') return FELL_FINDS;
  if (land === 'river' || pos.x >= MAP_SIZE.open) return EAST_FINDS;
  return FINDS;
}

/** The eyrie: what Louhi's eagle carried here goes back to Hiillos (worn again if nothing of its kind is). */
function searchEyrie(j: Journey, site: Site): JourneyMsg[] {
  const here = j.eyrie.filter((e) => e.pos.x === site.pos.x && e.pos.y === site.pos.y);
  j.eyrie = j.eyrie.filter((e) => !here.includes(e));
  if (!here.length || !j.gear || !j.worn) return [{ text: 'The eyrie is empty: bones, feathers and frost.', tone: 'info' }];
  const names: string[] = [];
  for (const e of here) {
    j.gear[e.id] = e.level;
    const slot = gearById(e.id).slot;
    if (!j.worn[slot]) j.worn[slot] = e.id;
    names.push(gearById(e.id).name);
  }
  const list = listing(names);
  return [{ text: `Among the bones and feathers of the eyrie lies ${list}. You take it back for Hiillos.`, tone: 'good', logLine: `Taken back from the eyrie: ${list}.` }];
}

/**
 * After the moon's duel: the words a sorcerer bound come back, and gear left in the eagle's eyrie returns to Hiillos.
 * (combat.md: a bound word is lost "until you defeat the sorcerer, or until the moon ends", so it costs the verse for
 * this moon's duel.) The scene that finishes the moon calls this once the duel is over. Returns what came back.
 */
export function restoreAfterDuel(j: Journey): { words: string[]; gear: GearId[] } {
  const words = j.bound.map((b) => b.word).filter((w) => !j.words.includes(w));
  j.words.push(...words);
  j.bound = [];
  const gear: GearId[] = [];
  if (j.gear && j.worn)
    for (const e of j.eyrie) {
      j.gear[e.id] = e.level;
      const slot = gearById(e.id).slot;
      if (!j.worn[slot]) j.worn[slot] = e.id;
      gear.push(e.id);
    }
  j.eyrie = [];
  return { words, gear };
}

/** XP-giving old songs a carving holds once every legendary word is known (AI draft: two songs' worth). */
const CARVING_SONGS = 2;

/**
 * An ancient rock carving: a legendary word (data/cards.ts LEGENDARY_WORDS), preferring one never found in any run,
 * then any this campaign doesn't know. With none left, old songs for Hiillos instead. BoardScene keeps the legend in the
 * lore book.
 */
function readCarving(j: Journey): JourneyMsg[] {
  const unknown = LEGENDARY_WORDS.filter((w) => !j.words.includes(w));
  const fresh = unknown.filter((w) => !j.legendsFound.includes(w));
  if (!unknown.length) {
    j.songs += CARVING_SONGS;
    return [{ text: `The carving's figures are ones you already know, but their song is older still: +${CARVING_SONGS * JOURNEY.runeXp} XP for Hiillos when the moon ends.`, tone: 'gold' }];
  }
  const word = j.rng.pick(fresh.length ? fresh : unknown);
  j.words.push(word);
  const legend = LEGENDS[word] ?? { title: `The legend of ${word}`, text: `The carving holds a legendary word: "${word}".` };
  return [
    {
      title: legend.title,
      text: legend.text,
      ...(legend.quote ? { quote: legend.quote } : {}),
      note: [`You learn the legendary word "${word}".`, legend.upgrades ?? '', 'It is written in the lore book.'].filter(Boolean).join(' '),
      tone: 'story',
      logLine: `You learned the legendary word "${word}".`,
    },
  ];
}

/** Maybe a piece of gear in a find: taken at once, and worn if nothing of its kind is. */
function findGear(j: Journey): JourneyMsg[] | null {
  if (!j.gear || !j.worn || j.gearFound) return null;
  const first = Object.keys(j.gear).length === 0;
  // A piece in the eagle's eyrie isn't lost, only carried off: it can't be found again in the snow.
  const left = unfoundGear(j.gear).filter((g) => !j.eyrie.some((e) => e.id === g.id));
  if (!left.length || !(first || j.rng.chance(JOURNEY.gearChance))) return null;
  const g = j.rng.pick(left);
  takeGear(j.gear, j.worn, g.id);
  j.gearFound = true;
  const kind = GEAR_SLOTS.find((s) => s.id === g.slot)!.name.toLowerCase();
  const worn = j.worn[g.slot] === g.id;
  const other = worn ? '' : gearById(j.worn[g.slot]!).name;
  return [
    {
      text: g.find,
      quote: `${g.name}, a ${kind} for Hiillos: ${g.levels[0].text}`,
      note: worn
        ? `Hiillos will wear it in the duel. In Väinölä, the smithy can make it stronger.`
        : `Hiillos already wears the ${other}. Choose which to wear in Väinölä, where the smithy can also make them stronger.`,
      tone: 'story',
      title: 'Something in the snow',
      logLine: `Found gear: ${g.name} (${kind}).`,
    },
  ];
}

/** Damage the Song of Origin deals per fragment (before talents). */
export function originPerFragment(): number {
  const e = CARDS.origin!.effects.find((x) => x.kind === 'origin');
  return e && e.kind === 'origin' ? e.perFragment : 0;
}

/** A new word, preferring one that completes a verse with a word already known. */
function pickWord(j: Journey): string | undefined {
  const unknown = runeWords(Math.ceil(j.moon / 3)).filter((w) => !j.words.includes(w));
  if (unknown.length === 0) return undefined;
  const partners = unknown.filter((w) => VERSES.some((v) => v.words.includes(w) && v.words.some((o) => o !== w && j.words.includes(o))));
  return partners.length > 0 && j.rng.chance(0.6) ? j.rng.pick(partners) : j.rng.pick(unknown);
}

export type NightKind = 'home' | 'camp' | 'return';

/** How the day can end here: rest at home, or make camp anywhere else (free, and always warm). */
export function nightOptions(j: Journey): { kind: NightKind; label: string; enabled: boolean; tip: string }[] {
  if (atHome(j))
    return [{ kind: 'home', label: stockTotal(j.pack) ? 'Unload and rest' : 'Rest at home', enabled: true, tip: 'Unload your pack where it is safe, and sleep by the hearth. You wake warm.' }];
  const cost = campCost(j);
  const need = cost ? '' : ' You need 1 wood or iron for the fire and 1 food or honey to eat, in your pack.';
  const paid = cost ? ` Costs 1 ${cost[0]} and 1 ${cost[1]} from your pack.` : '';
  return [
    { kind: 'camp', label: 'Make camp', enabled: !!cost, tip: `Sleep here by a small fire. You wake warm, and start tomorrow from here.${paid}${need}` },
    { kind: 'return', label: 'Camp, then home', enabled: !!cost, tip: `Make camp, and be back in ${homeName(j.map.land)} by morning with your pack unloaded.${paid}${need}` },
  ];
}

/**
 * What camping lacks, in words, if the pack can't pay for it (empty if it can): the board's camp box says so.
 */
export function campShortfall(j: Journey): string[] {
  const lack: string[] = [];
  if (!(['wood', 'iron'] as const).some((r) => j.pack[r] > 0)) lack.push('1 wood or iron for the fire');
  if (!(['food', 'honey'] as const).some((r) => j.pack[r] > 0)) lack.push('1 food or honey to eat');
  return lack;
}

/**
 * What a night away from home costs (the human, after the eighth playtest: exploring was too easy): 1 wood or iron for
 * the fire and 1 food or honey to eat, from the pack (the commoner of each first). Null if the pack can't pay.
 */
export function campCost(j: Journey): [Resource, Resource] | null {
  const fuel = (['wood', 'iron'] as const).find((r) => j.pack[r] > 0);
  const meal = (['food', 'honey'] as const).find((r) => j.pack[r] > 0);
  return fuel && meal ? [fuel, meal] : null;
}

/** Sleep: the next day starts here with full warmth. */
export function endDay(j: Journey, kind: NightKind): JourneyMsg[] {
  const opt = nightOptions(j).find((o) => o.kind === kind);
  if (!opt || !opt.enabled || j.moonOver) return [];
  const msgs: JourneyMsg[] = [];
  if (kind !== 'home') {
    const [fuel, meal] = campCost(j)!;
    j.pack[fuel]--;
    j.pack[meal]--;
    msgs.push({ text: `You make camp, burning 1 ${fuel} and eating 1 ${meal}. The fire keeps the cold away all night.`, tone: 'good' });
  }
  if (kind === 'return') {
    j.at = { x: j.map.village.x + 0.5, y: j.map.village.y + 0.5 };
    j.pos = { ...j.map.village };
    msgs.push({ text: `Before dawn you are home in ${homeName(j.map.land)}.`, tone: 'good' });
  }
  if (kind !== 'camp') msgs.push(...bankPack(j));
  return [...msgs, ...nextDay(j)];
}

/** Warmth ran out: carried home, half the pack lost, and the day is over. */
export function collapse(j: Journey): JourneyMsg[] {
  if (j.moonOver) return [];
  const msgs: JourneyMsg[] = [];
  if (stockTotal(j.pack) > 0) {
    loseHalfPack(j);
    msgs.push({ text: `The cold takes you. You wake in ${homeName(j.map.land)}, carried home by the spirits. Half your pack lies lost in the snow.`, tone: 'bad' });
  } else msgs.push({ text: `The cold takes you. You wake in ${homeName(j.map.land)}, carried home by the spirits.`, tone: 'bad' });
  j.at = { x: j.map.village.x + 0.5, y: j.map.village.y + 0.5 };
  j.pos = { ...j.map.village };
  msgs.push(...bankPack(j));
  return [...msgs, ...nextDay(j)];
}

function nextDay(j: Journey): JourneyMsg[] {
  j.day++;
  j.warmth = JOURNEY.warmth;
  j.maxWarmth = JOURNEY.warmth;
  j.bathed.clear();
  j.brand = false;
  j.guide = false;
  j.busy = null;
  j.route = null;
  j.torchCooldown = 0;
  j.still = 0;
  j.blessed = false;
  j.lakeBlessed.clear();
  j.fight = newFight();
  j.shots = [];
  for (const t of j.threats) {
    resetThreat(j, t);
    awayFromCamp(j, t);
  }
  if (j.day > daysIn(j.moon)) return endMoon(j);
  if (j.day === daysIn(j.moon)) return [{ text: `The last day of the moon. ${j.challenger.name} is near.`, tone: 'omen' }];
  return [];
}


function endMoon(j: Journey): JourneyMsg[] {
  j.moonOver = true;
  j.day = daysIn(j.moon);
  const msgs: JourneyMsg[] = [];
  if (!atHome(j) && stockTotal(j.pack) > 0) {
    loseHalfPack(j);
    msgs.push({ text: 'The moon ends far from home. The spirits carry you back, but half your pack is lost.', tone: 'bad' });
  }
  msgs.push(...bankPack(j));
  j.pos = { ...j.map.village };
  j.at = { x: j.map.village.x + 0.5, y: j.map.village.y + 0.5 };
  return msgs;
}

// ---------------------------------------------------------------- the prologue

/** Where the village bonfire burns: in front of the house, on the field below it. */
export const bonfireSpot = (j: Journey): { x: number; y: number } => ({ x: j.map.village.x + 0.5, y: j.map.village.y + 1.5 });

/** In the village, or standing at the bonfire. */
export function nearHome(j: Journey): boolean {
  const s = bonfireSpot(j);
  return atHome(j) || Math.hypot(j.at.x - s.x, j.at.y - s.y) < JOURNEY.bonfireRadius;
}

/** The night falls for good: the bonfire is out and the land is quiet, with only the cold to face. */
export function startPrologue(j: Journey): JourneyMsg[] {
  j.bonfireLit = false;
  j.threats = [];
  // The elders send the apprentice to the nearest forest a real walk away, which holds just enough for the bonfire.
  const forest = nearestForest(j, () => true, JOURNEY.prologueSteps) ?? nearestForest(j, () => true);
  if (forest) j.map.stock.set(forest.x, forest.y, Math.max(JOURNEY.bonfireWood, j.map.stock.get(forest.x, forest.y)));
  return [
    { text: 'It is midwinter. The sun sinks behind the forest, and it does not rise again.', tone: 'omen' },
    {
      speaker: 'elder',
      title: 'The bonfire',
      text: 'Old Hilja, who keeps the village bonfire, holds her hands over cold ashes.',
      quote: `"The fire has gone out, and the frost is coming in. Bring ${JOURNEY.bonfireWood} wood, before it takes Väinölä."`,
      tone: 'omen',
    },
  ];
}

/**
 * The forest the elders point to: the nearest one by walking time, at least JOURNEY.prologueSteps steps from
 * Väinölä, that holds enough wood (any that does, if none lies that far).
 */
export function prologueForest(j: Journey): GridPos | null {
  const enough = (p: GridPos) => j.map.stock.get(p.x, p.y) >= JOURNEY.bonfireWood;
  return nearestForest(j, enough, JOURNEY.prologueSteps) ?? nearestForest(j, enough);
}

/** The nearest forest from Väinölä by walking time that passes `ok`, and lies at least `minSteps` steps away. */
function nearestForest(j: Journey, ok: (p: GridPos) => boolean, minSteps = 0): GridPos | null {
  const { width, height, village } = j.map;
  const r = reachable(width, height, village, Infinity, (x, y) => (passable(j, x, y) ? 1 / walkSpeed(j, j.map.terrain.get(x, y)) : Infinity));
  const steps = reachable(width, height, village, Infinity, (x, y) => (passable(j, x, y) ? 1 : Infinity));
  let best: GridPos | null = null;
  let bestCost = Infinity;
  for (const [i, cost] of r.cost) {
    const p = { x: i % width, y: Math.floor(i / width) };
    if ((steps.cost.get(i) ?? Infinity) < minSteps) continue;
    if (terrainAt(j, p) === Terrain.Forest && ok(p) && cost < bestCost) {
      best = p;
      bestCost = cost;
    }
  }
  return best;
}

/** Light the bonfire when the apprentice brings enough wood to the village. */
export function lightBonfire(j: Journey): JourneyMsg[] {
  if (j.bonfireLit || j.pack.wood < JOURNEY.bonfireWood || !nearHome(j)) return [];
  j.pack.wood -= JOURNEY.bonfireWood;
  j.bonfireLit = true;
  return [{ text: 'The bonfire catches and roars up into the dark. Väinölä is warm again, for now.', tone: 'gold' }];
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

/** Can this recipe be made with the smithy at this level? */
export const smithyAllows = (recipe: Recipe, smithy: number): boolean => (recipe.smithy ?? 1) <= smithy;

/** Hiillos's deck for the duel: the starting cards, what was crafted, the verses known and the origin song. */
export function buildDeck(crafted: string[], words: string[], fragments: number): string[] {
  const deck = [...STARTING_DECK, ...crafted, ...versesFromWords(words).map((v) => v.card)];
  if (fragments > 0) deck.push('origin');
  return deck;
}

