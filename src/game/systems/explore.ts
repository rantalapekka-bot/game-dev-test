import { FogState } from '../../engine/fog';
import { pathTo, reachable, type GridPos } from '../../engine/grid';
import { RESOURCES, type Resource } from '../data/cards';
import { GEAR_SLOTS, gearById, type GearId } from '../data/gear';
import { Terrain, type Land } from '../world/mapgen';
import {
  addToPack,
  bonfireSpot,
  byCampfire,
  collapse,
  doAction,
  drainAt,
  JOURNEY,
  passable,
  SPEED,
  stockTotal,
  terrainAt,
  walkSpeed,
  type ActionId,
  type Journey,
  type JourneyMsg,
} from './journey';

/**
 * Real-time exploring, one fixed step at a time: walking with collision, click routes, warmth, threats, the apprentice's
 * combat and timed actions. Pure: everything lives in the Journey, and randomness comes from its Rng, so a test can play
 * a day.
 *
 * The threats follow one rule (the human, 2026-12-07): **beasts fear fire; spirits each want something else.** The
 * torch drives off beasts (wolves, the bear). Spirits ignore it: a wisp loses you if you stand still, the näkki's grab
 * is dodged by stepping back from the shore, and the eagle's shadow by keeping under the trees. Offer (Q) gives the
 * näkki iron and the bear honey. Since combat.md (v0.10), the apprentice also carries an axe and a shield: most foes
 * can be fought, each one shows a tell before it acts, and what a touch costs depends on the foe. All numbers are AI
 * drafts.
 */
export const THREATS = {
  /** What prowls each land (AI draft counts, combat.md §3). */
  byLand: {
    forest: { wolf: 3, wisp: 3, para: 1 },
    river: { wolf: 2, wisp: 3, nakki: 3, para: 2, archer: 2 },
    // One eagle: the Act III playtest found two shadows at once "very tough to dodge" (and updateEagle keeps any
    // more to one pass at a time).
    fells: { eagle: 1, bear: 2, sorcerer: 2 },
  } as Record<Land, Partial<Record<ThreatKind, number>>>,
  /** The apprentice's body, as a radius in tiles (for collision with lakes and the dark). */
  body: 0.28,
  /** Nothing spawns this close (tiles) to a fire or a sauna (combat.md §3). */
  spawnClear: 3,
  wolf: {
    roamSpeed: 0.7,
    chaseSpeed: 1.8,
    /** Starts chasing within this many tiles. */
    sense: 4,
    /** Gives up beyond this. */
    giveUp: 7,
    /** Won't come this close to fire or the village. Fires are safe ground for every foe but the eagle. */
    fearFire: 2.2,
    /** A bite's cost (combat.md: 15). It also lowers max warmth by as much until the next rest, but never below minMax. */
    bite: 15,
    minMax: 40,
    /** Tiles per second when fleeing (from the torch, or backing off after a bite). */
    fleeSpeed: 3,
    /** Driven off by the torch: gone until morning after this long. */
    fleeTime: 2.5,
    /** After a bite it backs off this long, then comes again. */
    backOff: 1.5,
    /** Within this many tiles it crouches (the tell) for `crouch` seconds, then lunges at `lungeSpeed` for `lungeTime`. */
    lungeRange: 1.6,
    crouch: 0.4,
    lungeSpeed: 6,
    lungeTime: 0.35,
    /** Seconds after a lunge before it can crouch again. */
    rest: 1,
  },
  wisp: {
    drift: 0.5,
    /** How fast it closes in on someone walking (the v0.7 playtest: "wisps can't really be dodged"; since the human's
     * 2026-12-07 call, standing still is the counter, not the torch). */
    approach: 0.7,
    /** Starts luring within this many tiles. */
    sense: 3,
    /** How hard it pulls a walker towards it, in tiles per second. */
    pull: 0.45,
    /** Extra warmth lost per second while it lures you. */
    chill: 3,
    touch: 15,
    /** Standing still this long (an action counts) makes it lose you, and it ignores you for `ignore` seconds. */
    loseAfter: 1.5,
    ignore: 8,
  },
  /** The näkki under the ice (Act II): it swims to the lake tile beside you, rises with ripples, then grabs the shore. */
  nakki: {
    /** Comes for someone on its shore within this many tiles. */
    sense: 6,
    swim: 1.2,
    /** Seconds of ripples before the grab (the human: "2–3 s ahead"). */
    rise: 2.5,
    grab: 15,
    /** Seconds it stays down after a grab, hit or miss, or after the axe bites its arm. */
    dive: 6,
  },
  /** Louhi's eagle's shadow (Act III): slow passes over the fells, each aimed near the apprentice. */
  eagle: {
    speed: 1.3,
    /** Half a pass's length, in tiles. */
    half: 12,
    /** Seconds between passes. */
    rest: [4, 9] as const,
    /** How close the shadow must be to strike, in tiles (it's large). */
    reach: 0.9,
    /** Warmth it takes if the pack is empty and Hiillos wears no gear. */
    warmth: 20,
    /** Seconds it climbs after a strike before it can strike again. */
    climb: 10,
    /** The message comes when a pass is this close. */
    warn: 7,
    /** Its eyrie lies this many tiles from where it struck (on a fell side if it can). */
    eyrieNear: 6,
    eyrieFar: 14,
  },
  /** Otso, the bear (Act III): asleep in the valley scrub, the cover the eagle drives you to. */
  bear: {
    /** Wakes within this many tiles, or within `smell` if the pack holds honey. */
    wake: 1.5,
    smell: 3,
    /** Rears up this long before charging (the tell). */
    rear: 1,
    chaseSpeed: 1.2,
    homeSpeed: 0.8,
    giveUp: 7,
    maul: 30,
    knockback: 1.5,
  },
  /** The para (combat.md §3): a witch's helper of yarn and sticks that steals from the pack for its owner. */
  para: {
    roamSpeed: 0.8,
    /** Comes for a pack with something in it, within this many tiles. */
    sense: 4,
    /** Rustles in the snow this long (the tell), then darts at `dart` tiles a second, for at most `dartTime`. */
    rustle: 0.6,
    dart: 4,
    dartTime: 2,
    /** Runs off with the loot at this speed (slower than you on snow, faster in a forest); gone with it after `escape` s. */
    flee: 1.9,
    escape: 5,
    /** A raised shield bumps it back this far. */
    bump: 1.2,
    /** Seconds before it tries again. */
    cool: 2,
  },
  /** The bone archer (Act II): a shade of Tuonela with a bow. It stops, draws (a line shows the aim), and shoots. */
  archer: {
    roamSpeed: 0.5,
    sense: 6,
    /** Seconds it draws; the aim follows you until `lock` seconds are left, then holds. */
    draw: 1,
    lock: 0.4,
    /** The arrow: speed (tiles/s), seconds in flight, warmth it costs. */
    speed: 5,
    life: 2,
    hit: 10,
    cool: 2.5,
  },
  /** Pohjola's sorcerer (Act III): chants, then sends a slow binding spell that binds your newest word. */
  sorcerer: {
    roamSpeed: 0.4,
    sense: 6,
    /** Seconds it chants (the aim follows you all the while). */
    chant: 1.2,
    speed: 2.2,
    life: 5,
    /** Warmth the spell takes if there is no word to bind. */
    chill: 10,
    cool: 4,
  },
  /** How close counts as touching, in tiles. */
  reach: 0.45,
};

/**
 * The apprentice's combat (combat.md §2): an axe with a swing gauge, a raised shield, knockback and invulnerability.
 * AI DRAFT numbers, all to be tuned in the playtest.
 */
export const COMBAT = {
  /** Seconds for the swing gauge to refill from empty. */
  gaugeTime: 0.8,
  /** The axe's reach from the apprentice's centre (tiles), and the arc it sweeps (radians, the whole arc). */
  reach: 1.1,
  arc: (120 / 180) * Math.PI,
  /** A swing roots the apprentice this long (seconds). */
  rooted: 0.2,
  /** A foe's size (radius in tiles) for the axe. */
  foeRadius: 0.3,
  /** An early swing (gauge not full) does this share of the damage, with no knockback or stun. */
  early: 0.5,
  /** A full-gauge swing knocks a foe back this far (tiles) and stuns it this long (seconds). */
  knockback: 1,
  stun: 0.5,
  /** Being hit: pushed back this far, then untouchable (blinking) this long. */
  hurtKnock: 0.6,
  invulnerable: 1,
  /** A knockback plays out over this long (seconds), as a shove rather than a jump. */
  shove: 0.15,
  /** The raised shield covers this much of the front (radians, the whole arc), and slows walking to this share. */
  shieldArc: (150 / 180) * Math.PI,
  shieldSpeed: 0.5,
  /** A raised shield turns to face a foe about to strike (or something in flight) within this many tiles: at once when
   * raised, then at most `guardTurn` radians a second. */
  guard: 5,
  guardTurn: 5,
  /** A parried lunge: the foe recoils this far and is stunned this long. The bear's weight still pushes you back. */
  parryRecoil: 1,
  parryStun: 1,
  bearPush: 1,
  /** Health, in full-gauge hand-axe hits (combat.md §3). The para falls to any hit. Wisps and the eagle have none. */
  hp: { wolf: 3, nakki: 4, bear: 6, para: 1, archer: 2, sorcerer: 3 } as Partial<Record<ThreatKind, number>>,
  /** A beaten wolf leaves 1 food this often. */
  wolfFood: 1 / 3,
  /** How close a projectile must come to hit (tiles). */
  shotRadius: 0.35,
};

export type ThreatKind = 'wolf' | 'wisp' | 'nakki' | 'eagle' | 'bear' | 'para' | 'archer' | 'sorcerer';

/** Beasts fear fire: the torch drives these off. Everything else is a spirit, with its own answer. */
export const BEASTS: readonly ThreatKind[] = ['wolf', 'bear'];

/** What Offer (Q) gives each threat that wants something (since combat.md, wolves take the axe, not food). */
export const OFFER: Partial<Record<ThreatKind, Resource>> = { nakki: 'iron', bear: 'honey' };

export interface Threat {
  kind: ThreatKind;
  x: number;
  y: number;
  /** Where it lives: a wolf's den, a wisp's bog, the näkki's lake tile, the bear's lair. An eagle's pass starts here. */
  home: { x: number; y: number };
  /**
   * roam: wandering near home (the eagle: on a pass; the bear: walking back to its lair); chase: after the apprentice;
   * flee: a wolf running off, a wisp that has lost you, an eagle climbing after a strike, a para with its loot; out: gone
   * until morning (the eagle: high up between passes; the näkki: under the ice; the bear: calm, asleep for the day);
   * sleep and rear: the bear; rise: the näkki's ripples before a grab. The tells: crouch (a wolf before its lunge, a para
   * rustling before it darts), aim (the archer drawing), chant (the sorcerer); then lunge and dart.
   */
  state: 'roam' | 'chase' | 'flee' | 'out' | 'sleep' | 'rear' | 'rise' | 'crouch' | 'lunge' | 'dart' | 'aim' | 'chant';
  timer: number;
  /** Where it's going: a wolf's wander, the eagle's pass end, the tile the näkki rises at. */
  tx: number;
  ty: number;
  /** The eagle: this pass has been announced. */
  warned?: boolean;
  /** Health left (COMBAT.hp until first hit). */
  hp?: number;
  /** Seconds it is stunned and does nothing. */
  stun?: number;
  /** A knockback under way: a velocity (tiles/s) for `pt` seconds. */
  px?: number;
  py?: number;
  pt?: number;
  /** Seconds before it can attack again. */
  cool?: number;
  /** Where its attack is aimed: a lunge's or a shot's direction (a unit vector). */
  ax?: number;
  ay?: number;
  /** The para's loot. */
  carry?: Resource;
  /** A wolf backing off after a bite comes again, rather than leaving for the day. */
  returns?: boolean;
}

/** The apprentice's fighting state (Journey.fight). */
export interface Fight {
  /** Facing, a unit vector: the last move, a swing's aim, or the foe the raised shield turns to. */
  fx: number;
  fy: number;
  /** The swing gauge, 0..1: refills over COMBAT.gaugeTime after each swing. */
  gauge: number;
  /** Seconds the apprentice can't walk (a swing roots). */
  rooted: number;
  shield: boolean;
  /** Seconds left untouchable after being hit. */
  invulnerable: number;
  /** A knockback under way: a velocity (tiles/s) for `pt` seconds. */
  px: number;
  py: number;
  pt: number;
}

export const newFight = (): Fight => ({ fx: 0, fy: 1, gauge: 1, rooted: 0, shield: false, invulnerable: 0, px: 0, py: 0, pt: 0 });

/** Something in flight: a bone archer's arrow, or a sorcerer's binding spell. */
export interface Shot {
  kind: 'arrow' | 'orb';
  x: number;
  y: number;
  /** Velocity in tiles per second. */
  vx: number;
  vy: number;
  /** Seconds left in flight. */
  life: number;
  /** Who sent it (its index in Journey.threats). */
  by: number;
}

export type ExploreEvent =
  | { type: 'msgs'; msgs: JourneyMsg[] }
  | { type: 'tile'; pos: GridPos }
  | { type: 'actionDone'; id: ActionId; msgs: JourneyMsg[] }
  | { type: 'actionCancelled'; id: ActionId }
  | { type: 'bite' }
  | { type: 'wispTouch' }
  /** A wisp lost you because you stood still. */
  | { type: 'wispLost' }
  | { type: 'chased' }
  /** scared: beasts driven off; ignored: spirits in reach, which the flame means nothing to. */
  | { type: 'wave'; scared: number; ignored: number }
  /** The näkki rises: ripples at `pos` (a lake tile), and the grab comes in THREATS.nakki.rise seconds. */
  | { type: 'ripple'; pos: GridPos }
  /** The näkki grabbed the apprentice from the shore (and took back a fish, if there was one). */
  | { type: 'grab'; food: boolean }
  /** An eagle's pass comes near. */
  | { type: 'eagle' }
  /** The eagle's shadow struck: it took `item` from the pack, or `warmth` if the pack was empty. */
  | { type: 'snatch'; item: Resource | null; warmth: number }
  /** With an empty pack, the eagle took a piece of Hiillos's worn gear to its eyrie, a site at `pos`. */
  | { type: 'eyrie'; gear: GearId; pos: GridPos }
  | { type: 'bearWake' }
  | { type: 'maul' }
  /** Offer (Q): `item` given to a threat of `kind`. */
  | { type: 'offer'; kind: ThreatKind; item: Resource }
  | { type: 'warming'; source: 'home' | 'fire' }
  | { type: 'collapse'; msgs: JourneyMsg[] }
  /** The axe swung along (dx, dy): `hits` foes struck, and `through` wisps it passed through. */
  | { type: 'swing'; dx: number; dy: number; full: boolean; hits: number; through: number }
  /** The axe struck a foe at (x, y) for `damage`. */
  | { type: 'hitFoe'; kind: ThreatKind; damage: number; full: boolean; x: number; y: number }
  /** A foe beaten: out until morning. A wolf may leave `drop` (into the pack). */
  | { type: 'beaten'; kind: ThreatKind; drop: Resource | null }
  /** The axe bit the näkki's arm: it dives, and drops a fish into the pack (if there is room). */
  | { type: 'dive'; fish: boolean }
  /** The apprentice was hit: knocked back, untouchable for a moment, and `warmth` lost. */
  | { type: 'hurt'; kind: ThreatKind; warmth: number }
  /** The raised shield turned a lunge: the foe recoils, stunned. */
  | { type: 'parry'; kind: ThreatKind }
  /** The raised shield broke an arrow or a spell, bumped a para away, or turned the eagle's strike. */
  | { type: 'block'; kind: ThreatKind }
  /** A foe began its tell at (x, y): a wolf crouching, a para rustling, an archer drawing, a sorcerer chanting. */
  | { type: 'tell'; kind: ThreatKind; x: number; y: number }
  | { type: 'shot'; kind: Shot['kind'] }
  /** A para took `item` from the pack and runs for the dark. */
  | { type: 'steal'; item: Resource }
  /** The para got away with `item`. */
  | { type: 'escape'; item: Resource }
  /** A beaten para dropped `item`: back into the pack if `kept` (else the pack was full, and it's lost in the snow). */
  | { type: 'recover'; item: Resource; kept: boolean }
  /** A sorcerer's spell bound `word`: it's gone from the words until the sorcerer is beaten or the moon's duel is over. */
  | { type: 'bind'; word: string }
  /** A beaten sorcerer's bound words came back. */
  | { type: 'unbind'; words: string[] };

/** Movement wanted this step: a direction from the keys (each -1..1), or none. */
export interface MoveInput {
  x: number;
  y: number;
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const DIRS4 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** The ground each threat lives on (none for the eagle, which flies). */
const LAIR: Record<ThreatKind, Terrain | null> = {
  wolf: Terrain.Forest,
  wisp: Terrain.Bog,
  bear: Terrain.Forest,
  nakki: Terrain.Lake,
  eagle: null,
  para: Terrain.Snow,
  archer: Terrain.Snow,
  sorcerer: Terrain.Hill,
};

/** Is this tile a lake beside walkable ground (where a näkki can reach the shore)? */
function shoreLake(j: Journey, x: number, y: number): boolean {
  return j.map.terrain.get(x, y) === Terrain.Lake && DIRS4.some(([dx, dy]) => passable(j, x + dx, y + dy));
}

/** Put each land's threats in their places, away from home and fires: wolves and bears in forests, wisps over bogs,
 * the näkki under a lake by a shore, paras and archers on open snow, sorcerers on the fell sides. Eagles start high up,
 * unseen. Called once per journey. */
export function spawnThreats(j: Journey): void {
  const rng = j.rng.fork('threats');
  const v = j.map.village;
  const counts = THREATS.byLand[j.map.land];
  const spots = (kind: ThreatKind) => {
    const t = LAIR[kind];
    const list: GridPos[] = [];
    for (let y = 0; y < j.map.height; y++)
      for (let x = 0; x < j.map.width; x++)
        if (j.map.terrain.get(x, y) === t && Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) >= 5 && (kind !== 'nakki' || shoreLake(j, x, y))) list.push({ x, y });
    return rng.shuffle(list);
  };
  const fireNear = (p: GridPos) =>
    j.map.sites.some((s) => (s.kind === 'fire' || s.kind === 'sauna') && dist(s.pos.x, s.pos.y, p.x, p.y) < THREATS.spawnClear);
  const place = (kind: ThreatKind) => {
    const count = counts[kind] ?? 0;
    if (!count) return;
    const chosen: GridPos[] = [];
    for (const p of spots(kind)) {
      if (chosen.length >= count) break;
      if (fireNear(p) || chosen.some((c) => Math.abs(c.x - p.x) + Math.abs(c.y - p.y) < 6)) continue;
      chosen.push(p);
    }
    for (const p of chosen) {
      const home = { x: p.x + 0.5, y: p.y + 0.5 };
      j.threats.push({ kind, x: home.x, y: home.y, home, state: kind === 'bear' ? 'sleep' : 'roam', timer: 0, tx: home.x, ty: home.y });
    }
  };
  // Act I's order first, so its seeded places stay as they were.
  for (const kind of ['wolf', 'wisp', 'nakki', 'bear', 'para', 'archer', 'sorcerer'] as const) place(kind);
  for (let i = 0; i < (counts.eagle ?? 0); i++) {
    const home = { x: v.x + 0.5, y: v.y + 0.5 };
    j.threats.push({ kind: 'eagle', x: home.x, y: home.y, home, state: 'out', timer: eagleRest(j) + i * 8, tx: home.x, ty: home.y });
  }
}

const eagleRest = (j: Journey): number => THREATS.eagle.rest[0] + j.rng.next() * (THREATS.eagle.rest[1] - THREATS.eagle.rest[0]);

/** A new morning: each threat back where it lives, whole again (the eagle high up again, the bear asleep). */
export function resetThreat(j: Journey, t: Threat): void {
  t.x = t.home.x;
  t.y = t.home.y;
  t.tx = t.home.x;
  t.ty = t.home.y;
  t.timer = 0;
  t.warned = false;
  t.state = t.kind === 'bear' ? 'sleep' : t.kind === 'eagle' ? 'out' : 'roam';
  if (t.kind === 'eagle') t.timer = eagleRest(j);
  delete t.hp;
  delete t.carry;
  t.stun = 0;
  t.pt = 0;
  t.cool = 0;
  t.returns = false;
}

/** How far from where the apprentice slept a threat must wake (tiles). */
const CAMP_CLEAR = 5;

/**
 * A threat whose home is too close to where the apprentice slept moves its home to the nearest suitable tile further
 * away, so camping next to a bog doesn't mean a wisp in your face at dawn (the v0.6 playtest).
 */
export function awayFromCamp(j: Journey, t: Threat): void {
  const want = LAIR[t.kind];
  if (want === null || dist(t.home.x, t.home.y, j.at.x, j.at.y) >= CAMP_CLEAR) return;
  const v = j.map.village;
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let y = 0; y < j.map.height; y++)
    for (let x = 0; x < j.map.width; x++) {
      if (j.map.terrain.get(x, y) !== want || Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) < 5) continue;
      if (t.kind === 'nakki' && !shoreLake(j, x, y)) continue;
      if (dist(x + 0.5, y + 0.5, j.at.x, j.at.y) < CAMP_CLEAR) continue;
      const d = dist(x + 0.5, y + 0.5, t.home.x, t.home.y);
      if (d < bestD) {
        bestD = d;
        best = { x: x + 0.5, y: y + 0.5 };
      }
    }
  if (!best) return;
  t.home = best;
  t.x = t.tx = best.x;
  t.y = t.ty = best.y;
}

/** Is a point near fire (a campfire, a sauna or the village)? Beasts keep away from it. */
export function nearFire(j: Journey, x: number, y: number, radius: number): boolean {
  const v = j.map.village;
  if (dist(x, y, v.x + 0.5, v.y + 0.5) < radius + 1) return true;
  return j.map.sites.some((s) => (s.kind === 'fire' || s.kind === 'sauna') && dist(x, y, s.pos.x + 0.5, s.pos.y + 0.5) < radius);
}

/** Move a body by (dx, dy) tiles, sliding along walls: each axis is tried on its own. */
function slide(j: Journey, p: { x: number; y: number }, dx: number, dy: number, r = THREATS.body): void {
  const free = (x: number, y: number) =>
    passable(j, Math.floor(x - r), Math.floor(y - r)) &&
    passable(j, Math.floor(x + r), Math.floor(y - r)) &&
    passable(j, Math.floor(x - r), Math.floor(y + r)) &&
    passable(j, Math.floor(x + r), Math.floor(y + r));
  if (free(p.x + dx, p.y)) p.x += dx;
  if (free(p.x, p.y + dy)) p.y += dy;
}

/** The torch can be waved: not cooling down, and not with the last of your warmth (the v0.8 playtest: it knocked you out). */
export const canWave = (j: Journey): boolean => !j.moonOver && j.torchCooldown <= 0 && j.warmth > JOURNEY.torchCost;

/** Is a threat awake and about, where the torch or an offering could reach it? */
const about = (t: Threat): boolean => t.state !== 'out' && !(t.kind === 'eagle' && t.state !== 'roam');

/**
 * Wave the torch: beasts within reach are driven off until morning (a bear goes back to its lair). Spirits ignore the
 * flame (the human's rule, 2026-12-07). Costs a little warmth; has a cooldown.
 */
export function waveTorch(j: Journey): ExploreEvent[] {
  if (!canWave(j)) return [];
  j.warmth = Math.max(0, j.warmth - JOURNEY.torchCost);
  j.torchCooldown = JOURNEY.torchCooldown;
  const events: ExploreEvent[] = [];
  // Waving a torch takes both hands (the v0.6 playtest: it didn't break gathering).
  stopWork(j, events);
  let scared = 0;
  let ignored = 0;
  for (const t of j.threats) {
    if (!about(t) || dist(t.x, t.y, j.at.x, j.at.y) >= JOURNEY.torchReach) continue;
    if (t.kind === 'wolf' && t.state !== 'flee') {
      flee(t);
      scared++;
    } else if (t.kind === 'bear' && (t.state === 'rear' || t.state === 'chase')) {
      t.state = 'roam';
      scared++;
    } else if (!BEASTS.includes(t.kind)) ignored++;
  }
  events.push({ type: 'wave', scared, ignored });
  return events;
}

/** The threat Offer (Q) would give to: the nearest within the torch's reach that wants something, and what it wants. */
export function offerTarget(j: Journey): { threat: Threat; item: Resource; has: boolean } | null {
  let best: Threat | null = null;
  let bestD = JOURNEY.torchReach;
  for (const t of j.threats) {
    const d = dist(t.x, t.y, j.at.x, j.at.y);
    if (!OFFER[t.kind] || !about(t) || d >= bestD) continue;
    best = t;
    bestD = d;
  }
  if (!best) return null;
  const item = OFFER[best.kind]!;
  return { threat: best, item, has: j.pack[item] > 0 };
}

export const canOffer = (j: Journey): boolean => !j.moonOver && !!offerTarget(j)?.has;

/**
 * Offer (Q): give the nearest threat what it wants, from the pack. The näkki takes the iron and sinks for the day, and
 * its lake gives an extra fish today. The bear takes the honey and sleeps calm for the day, and gives Otso's blessing:
 * the eagle leaves you alone until morning.
 */
export function offer(j: Journey): ExploreEvent[] {
  const o = offerTarget(j);
  if (!o || !o.has || j.moonOver) return [];
  const { threat: t, item } = o;
  j.pack[item]--;
  if (t.kind === 'nakki') {
    t.state = 'out';
    t.timer = Infinity;
    for (const i of lakeOf(j, Math.floor(t.x), Math.floor(t.y))) j.lakeBlessed.add(i);
  } else if (t.kind === 'bear') {
    t.state = 'out';
    t.x = t.home.x;
    t.y = t.home.y;
    j.blessed = true;
  }
  return [{ type: 'offer', kind: t.kind, item }];
}

/** The tiles (index) of the lake that holds this tile. */
function lakeOf(j: Journey, x: number, y: number): number[] {
  const w = j.map.width;
  if (!j.map.terrain.inBounds(x, y) || j.map.terrain.get(x, y) !== Terrain.Lake) return [];
  const seen = new Set([y * w + x]);
  const queue = [[x, y] as const];
  while (queue.length) {
    const [cx, cy] = queue.pop()!;
    for (const [dx, dy] of DIRS4) {
      const nx = cx + dx;
      const ny = cy + dy;
      const i = ny * w + nx;
      if (!j.map.terrain.inBounds(nx, ny) || seen.has(i) || j.map.terrain.get(nx, ny) !== Terrain.Lake) continue;
      seen.add(i);
      queue.push([nx, ny]);
    }
  }
  return [...seen];
}

/** Is this tile beside a lake the näkki has been given iron for today (its fishing gives a fish more)? */
export function blessedShore(j: Journey, p: GridPos): boolean {
  return DIRS4.some(([dx, dy]) => j.lakeBlessed.has((p.y + dy) * j.map.width + p.x + dx));
}

/** A wolf runs off: from the torch, gone until morning; after a bite (`returns`), only for a moment. */
function flee(t: Threat, returns = false): void {
  t.state = 'flee';
  t.timer = returns ? THREATS.wolf.backOff : THREATS.wolf.fleeTime;
  t.returns = returns;
}

// ---------------------------------------------------------------- the apprentice's combat

/** The cosine of the angle between a facing (fx, fy) and the way from (x0, y0) to (x1, y1); 1 when they're very close. */
function cosTo(fx: number, fy: number, x0: number, y0: number, x1: number, y1: number): number {
  const d = dist(x0, y0, x1, y1);
  return d < 0.01 ? 1 : ((x1 - x0) * fx + (y1 - y0) * fy) / d;
}

/** A velocity that shoves a body at (x, y) away from (fromX, fromY) by k tiles over COMBAT.shove seconds. */
function shoveFrom(fromX: number, fromY: number, x: number, y: number, k: number): { px: number; py: number; pt: number } {
  const d = dist(fromX, fromY, x, y);
  const [ux, uy] = d < 0.01 ? [0, 1] : [(x - fromX) / d, (y - fromY) / d];
  return { px: (ux * k) / COMBAT.shove, py: (uy * k) / COMBAT.shove, pt: COMBAT.shove };
}

const hpOf = (t: Threat): number => t.hp ?? COMBAT.hp[t.kind] ?? 0;

/** Can the axe strike this foe now? Wisps (the axe passes through) and the eagle (too high) never; the näkki only risen. */
export function hittable(t: Threat): boolean {
  if (t.state === 'out') return false;
  if (t.kind === 'nakki') return t.state === 'rise';
  return (COMBAT.hp[t.kind] ?? 0) > 0;
}

/** Is a foe within the axe's arc along (fx, fy)? */
function inArc(j: Journey, fx: number, fy: number, t: Threat): boolean {
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  if (d > COMBAT.reach + COMBAT.foeRadius) return false;
  return d < COMBAT.foeRadius + THREATS.body || cosTo(fx, fy, j.at.x, j.at.y, t.x, t.y) >= Math.cos(COMBAT.arc / 2);
}

/** The axe can be swung: not with the shield up, nor still rooted by the last swing. */
export const canSwing = (j: Journey): boolean => !j.moonOver && !j.fight.shield && j.fight.rooted <= 0;

/** The axe's damage now: the smithy's axe, halved if the gauge isn't full. */
export const swingDamage = (j: Journey): number => j.axe * (j.fight.gauge >= 1 ? 1 : COMBAT.early);

/**
 * Swing the axe (combat.md §2): a short arc in the facing direction, or towards `aim` (a point in tiles, the mouse),
 * turned softly onto the nearest foe within the arc. A full gauge does the axe's full damage, knocks back and stuns; an
 * early swing does half, and neither. The swing roots the apprentice for a moment and stops any work.
 */
export function swing(j: Journey, aim?: { x: number; y: number }): ExploreEvent[] {
  const F = j.fight;
  if (!canSwing(j)) return [];
  let fx = F.fx;
  let fy = F.fy;
  if (aim) {
    const d = dist(aim.x, aim.y, j.at.x, j.at.y);
    if (d > 0.01) {
      fx = (aim.x - j.at.x) / d;
      fy = (aim.y - j.at.y) / d;
    }
  }
  // Soft aim: onto the nearest foe within the arc.
  let best: Threat | null = null;
  let bestD = Infinity;
  for (const t of j.threats) {
    const d = dist(t.x, t.y, j.at.x, j.at.y);
    if (hittable(t) && inArc(j, fx, fy, t) && d < bestD) {
      best = t;
      bestD = d;
    }
  }
  if (best && bestD > 0.01) {
    fx = (best.x - j.at.x) / bestD;
    fy = (best.y - j.at.y) / bestD;
  }
  F.fx = fx;
  F.fy = fy;
  const full = F.gauge >= 1;
  const damage = swingDamage(j);
  F.gauge = 0;
  F.rooted = COMBAT.rooted;
  const events: ExploreEvent[] = [];
  stopWork(j, events);
  const hits: Threat[] = [];
  let through = 0;
  for (const t of j.threats) {
    if (!inArc(j, fx, fy, t)) continue;
    if (t.kind === 'wisp' && t.state !== 'out') through++;
    else if (hittable(t)) hits.push(t);
  }
  events.push({ type: 'swing', dx: fx, dy: fy, full, hits: hits.length, through });
  for (const t of hits) strike(j, t, damage, full, events);
  return events;
}

/** The axe strikes a foe. */
function strike(j: Journey, t: Threat, damage: number, full: boolean, events: ExploreEvent[]): void {
  // The para is yarn and sticks: any hit undoes it.
  t.hp = Math.max(0, hpOf(t) - (t.kind === 'para' ? hpOf(t) : damage));
  events.push({ type: 'hitFoe', kind: t.kind, damage, full, x: t.x, y: t.y });
  if (t.kind === 'nakki') {
    // The axe bites its arm: it lets go and dives, dropping a fish.
    events.push({ type: 'dive', fish: addToPack(j, 'food', 1) > 0 });
    t.state = 'out';
    t.timer = THREATS.nakki.dive;
    if (t.hp <= 0) beat(j, t, events);
    return;
  }
  if (t.hp <= 0) return beat(j, t, events);
  // Any hit breaks a chant or a drawn bow, wakes a sleeping bear, and sets a wandering wolf on you.
  if (t.state === 'aim' || t.state === 'chant') {
    t.state = 'roam';
    t.cool = (t.kind === 'archer' ? THREATS.archer.cool : THREATS.sorcerer.cool) / 2;
  } else if (t.kind === 'bear' && t.state === 'sleep') {
    t.state = 'rear';
    t.timer = THREATS.bear.rear;
    events.push({ type: 'bearWake' });
  } else if (t.kind === 'wolf' && t.state === 'roam') t.state = 'chase';
  if (!full) return;
  Object.assign(t, shoveFrom(j.at.x, j.at.y, t.x, t.y, COMBAT.knockback));
  t.stun = COMBAT.stun;
  // A stunned wolf loses its lunge, and has to gather itself again.
  if (t.state === 'crouch' || t.state === 'lunge') {
    t.state = 'chase';
    t.cool = THREATS.wolf.rest;
  }
}

/** A foe beaten: out until morning, leaving what it leaves (combat.md §3: no XP from fights). */
function beat(j: Journey, t: Threat, events: ExploreEvent[]): void {
  t.state = 'out';
  t.stun = 0;
  t.pt = 0;
  let drop: Resource | null = null;
  if (t.kind === 'wolf' && j.rng.chance(COMBAT.wolfFood) && addToPack(j, 'food', 1) > 0) drop = 'food';
  if (t.kind === 'bear') {
    // Otso goes home to his lair, beaten, and sleeps the day away.
    t.x = t.home.x;
    t.y = t.home.y;
  }
  if (t.kind === 'nakki') t.timer = Infinity;
  events.push({ type: 'beaten', kind: t.kind, drop });
  if (t.kind === 'para' && t.carry) {
    events.push({ type: 'recover', item: t.carry, kept: addToPack(j, t.carry, 1) > 0 });
    delete t.carry;
  }
  if (t.kind === 'sorcerer') unbind(j, j.threats.indexOf(t), events);
}

/** A beaten sorcerer's bound words come back. */
function unbind(j: Journey, by: number, events: ExploreEvent[]): void {
  const freed = j.bound.filter((b) => b.by === by);
  if (!freed.length) return;
  j.bound = j.bound.filter((b) => b.by !== by);
  const words = freed.map((b) => b.word).filter((w) => !j.words.includes(w));
  j.words.push(...words);
  events.push({ type: 'unbind', words });
}

/**
 * Raise or lower the shield (combat.md §2). Raised, the apprentice walks at half speed and can't swing, and faces the
 * nearest foe about to strike; it blocks what comes from the front. Raising it stops any work.
 */
export function setShield(j: Journey, up: boolean): ExploreEvent[] {
  const raise = up && !j.moonOver;
  if (raise === j.fight.shield) return [];
  j.fight.shield = raise;
  const events: ExploreEvent[] = [];
  if (!raise) return events;
  stopWork(j, events);
  const at = guardFrom(j);
  if (at) turnTo(j, at, Infinity, 0);
  return events;
}

/** Does the raised shield cover a blow coming from (x, y)? */
export function shielded(j: Journey, x: number, y: number): boolean {
  const F = j.fight;
  return F.shield && cosTo(F.fx, F.fy, j.at.x, j.at.y, x, y) >= Math.cos(COMBAT.shieldArc / 2);
}

/** Foes in the middle of an attack (or its tell), whom a raised shield turns to face. */
const STRIKING: readonly Threat['state'][] = ['chase', 'crouch', 'lunge', 'dart', 'aim', 'chant', 'rear'];

/** What a raised shield turns to: the nearest foe about to strike, or the nearest thing in flight; null if none is near. */
function guardFrom(j: Journey): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD: number = COMBAT.guard;
  const consider = (x: number, y: number) => {
    const d = dist(x, y, j.at.x, j.at.y);
    if (d < bestD && d > 0.01) {
      best = { x, y };
      bestD = d;
    }
  };
  for (const t of j.threats) if (hittable(t) && t.kind !== 'nakki' && STRIKING.includes(t.state)) consider(t.x, t.y);
  for (const s of j.shots) consider(s.x, s.y);
  return best;
}

/** Turn the apprentice's facing towards a point, by at most `rate` radians a second. */
function turnTo(j: Journey, p: { x: number; y: number }, rate: number, dt: number): void {
  const F = j.fight;
  const want = Math.atan2(p.y - j.at.y, p.x - j.at.x);
  const now = Math.atan2(F.fy, F.fx);
  let d = want - now;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const a = now + Math.max(-rate * dt, Math.min(rate * dt, d));
  if (rate === Infinity) {
    F.fx = Math.cos(want);
    F.fy = Math.sin(want);
  } else {
    F.fx = Math.cos(a);
    F.fy = Math.sin(a);
  }
}

/**
 * The apprentice is hit from (from.x, from.y): pushed back, untouchable for a moment, and `warmth` lost. False (and
 * nothing happens) while still untouchable from the last hit.
 */
function hurt(j: Journey, from: { x: number; y: number }, kind: ThreatKind, warmth: number, events: ExploreEvent[], knockback: number = COMBAT.hurtKnock): boolean {
  if (j.fight.invulnerable > 0) return false;
  j.warmth -= warmth;
  j.fight.invulnerable = COMBAT.invulnerable;
  knock(j, from.x, from.y, knockback, events);
  events.push({ type: 'hurt', kind, warmth });
  return true;
}

// ---------------------------------------------------------------- the world's step

/** Advance the journey by dt seconds. Returns what happened, for the scene to show and play. */
export function tick(j: Journey, input: MoveInput, dt: number): ExploreEvent[] {
  if (j.moonOver) return [];
  const events: ExploreEvent[] = [];
  const F = j.fight;
  j.torchCooldown = Math.max(0, j.torchCooldown - dt);
  F.gauge = Math.min(1, F.gauge + dt / COMBAT.gaugeTime);
  F.invulnerable = Math.max(0, F.invulnerable - dt);
  F.rooted = Math.max(0, F.rooted - dt);

  // Where the apprentice wants to go: keys first, then a click route. A swing roots, and a knockback carries.
  const held = F.rooted > 0 || F.pt > 0;
  let mx = input.x;
  let my = input.y;
  if (mx !== 0 || my !== 0) j.route = null;
  else if (j.route && j.route.length > 0 && !held) {
    const next = j.route[0]!;
    const tx = next.x + 0.5;
    const ty = next.y + 0.5;
    const d = dist(j.at.x, j.at.y, tx, ty);
    if (d < 0.12) {
      j.route.shift();
      if (j.route.length === 0) j.route = null;
    } else {
      mx = (tx - j.at.x) / d;
      my = (ty - j.at.y) / d;
    }
  }
  if (held) mx = my = 0;
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  const moving = len > 0;
  // A raised shield keeps turning to whatever is about to strike (walking backs away behind it); otherwise the
  // apprentice faces the way they walk.
  const guarding = F.shield ? guardFrom(j) : null;
  if (guarding) turnTo(j, guarding, COMBAT.guardTurn, dt);
  else if (moving) {
    F.fx = mx / Math.hypot(mx, my);
    F.fy = my / Math.hypot(mx, my);
  }
  if (moving && j.busy) {
    events.push({ type: 'actionCancelled', id: j.busy.id });
    j.busy = null;
  }
  // Standing still (working counts) is how a wisp loses you.
  j.still = moving ? 0 : j.still + dt;

  // Walk, plus any wisp's pull: a wisp only lures those who walk (the human's call, 2026-12-07).
  const speed = (walkSpeed(j, terrainAt(j, j.pos)) || SPEED[Terrain.Snow]) * (F.shield ? COMBAT.shieldSpeed : 1);
  let vx = mx * speed;
  let vy = my * speed;
  let lured = 0;
  for (const t of j.threats) {
    if (!moving || t.kind !== 'wisp' || t.state !== 'roam') continue;
    const d = dist(j.at.x, j.at.y, t.x, t.y);
    if (d < THREATS.wisp.sense && d > 0.01) {
      lured++;
      vx += ((t.x - j.at.x) / d) * THREATS.wisp.pull;
      vy += ((t.y - j.at.y) / d) * THREATS.wisp.pull;
    }
  }
  if (F.pt > 0) {
    const share = Math.min(dt, F.pt) / dt;
    vx += F.px * share;
    vy += F.py * share;
    F.pt = Math.max(0, F.pt - dt);
  }
  if (vx !== 0 || vy !== 0) slide(j, j.at, vx * dt, vy * dt);
  enterTile(j, events);

  // A timed action ticks on while standing still. Dragged off its tile (a wisp's pull), it's lost.
  if (j.busy && (j.busy.tile.x !== j.pos.x || j.busy.tile.y !== j.pos.y)) {
    events.push({ type: 'actionCancelled', id: j.busy.id });
    j.busy = null;
  }
  if (j.busy) {
    j.busy.left -= dt;
    if (j.busy.left <= 0) {
      const id = j.busy.id;
      j.busy = null;
      events.push({ type: 'actionDone', id, msgs: doAction(j, id) });
    }
  }

  // Warmth: the ground drains it (less with a brand from a campfire: drainAt), wisps make it worse, the village and
  // campfires give it back.
  const spot = bonfireSpot(j);
  // The bonfire warms all of Väinölä's ground, the village and its fields (the v0.8 playtest), not only its own tile.
  const v = j.map.village;
  const inVillage = Math.abs(j.pos.x - v.x) <= 1 && Math.abs(j.pos.y - v.y) <= 1;
  const home = j.bonfireLit && (inVillage || dist(j.at.x, j.at.y, spot.x, spot.y) < JOURNEY.bonfireRadius);
  const byFire = byCampfire(j);
  // Each source warms only up to its cap, and never takes warmth away; a bite lowers every cap until the next rest.
  const warmUp = (rate: number, cap: number, source: 'home' | 'fire'): void => {
    if (j.warmth >= cap) return;
    j.warmth = Math.min(cap, j.warmth + rate * dt);
    if (j.warmth < cap) events.push({ type: 'warming', source });
  };
  if (home) warmUp(JOURNEY.homeWarmRate, j.maxWarmth, 'home');
  else if (byFire) warmUp(JOURNEY.fireWarmRate, Math.min(j.maxWarmth, JOURNEY.fireWarmth), 'fire');
  else j.warmth -= (drainAt(j, terrainAt(j, j.pos)) + lured * THREATS.wisp.chill) * dt;
  j.warmth = Math.min(j.maxWarmth, j.warmth);

  updateThreats(j, dt, moving, events);
  updateShots(j, dt, events);

  if (j.warmth <= 0) {
    j.warmth = 0;
    events.push({ type: 'collapse', msgs: collapse(j) });
  }
  return events;
}

/** Keep the tile position in step and lift the fog. (The pack is only unloaded by resting at home.) */
function enterTile(j: Journey, events: ExploreEvent[]): void {
  const x = Math.floor(j.at.x);
  const y = Math.floor(j.at.y);
  if (x === j.pos.x && y === j.pos.y) return;
  j.pos = { x, y };
  j.fog.fadeVisible();
  j.fog.reveal(x, y, JOURNEY.sight);
  events.push({ type: 'tile', pos: { x, y } });
}

function moveToward(j: Journey, t: Threat, x: number, y: number, speed: number, dt: number): number {
  const d = dist(t.x, t.y, x, y);
  if (d > 0.01) slide(j, t, ((x - t.x) / d) * Math.min(speed * dt, d), ((y - t.y) / d) * Math.min(speed * dt, d), 0.2);
  return d;
}

/** Like moveToward, but never into firelight: fires are safe ground for every foe but the eagle. */
function stalk(j: Journey, t: Threat, x: number, y: number, speed: number, dt: number): void {
  const bx = t.x;
  const by = t.y;
  moveToward(j, t, x, y, speed, dt);
  if (nearFire(j, t.x, t.y, THREATS.wolf.fearFire)) {
    t.x = bx;
    t.y = by;
  }
}

/** Move straight, through anything (the eagle flies; the näkki swims under the ice). Returns the distance left. */
function glide(t: Threat, x: number, y: number, speed: number, dt: number): number {
  const d = dist(t.x, t.y, x, y);
  const step = Math.min(speed * dt, d);
  if (d > 0.001) {
    t.x += ((x - t.x) / d) * step;
    t.y += ((y - t.y) / d) * step;
  }
  return d - step;
}

function wander(j: Journey, t: Threat, speed: number, dt: number): void {
  t.timer -= dt;
  if (t.timer <= 0 || dist(t.x, t.y, t.tx, t.ty) < 0.1) {
    t.tx = t.home.x + (j.rng.next() * 2 - 1) * 2.5;
    t.ty = t.home.y + (j.rng.next() * 2 - 1) * 2.5;
    t.timer = 2 + j.rng.next() * 3;
  }
  moveToward(j, t, t.tx, t.ty, speed, dt);
}

/** Point a foe's attack at the apprentice. */
function aimAt(j: Journey, t: Threat): void {
  const d = Math.max(0.01, dist(t.x, t.y, j.at.x, j.at.y));
  t.ax = (j.at.x - t.x) / d;
  t.ay = (j.at.y - t.y) / d;
}

/** Is a foe where the apprentice can see it? */
const inSight = (j: Journey, t: Threat): boolean => j.fog.get(Math.floor(t.x), Math.floor(t.y)) === FogState.Visible;

/**
 * Where a chasing beast heads next: the apprentice, if they share a tile or stand next to it, else the centre of
 * the next tile on the shortest path that avoids firelight. Null if there's no such path within reach.
 */
function chaseStep(j: Journey, t: Threat, giveUp: number): { x: number; y: number } | null {
  const from = { x: Math.floor(t.x), y: Math.floor(t.y) };
  if (Math.abs(from.x - j.pos.x) + Math.abs(from.y - j.pos.y) <= 1) return j.at;
  const lit = (x: number, y: number) => nearFire(j, x + 0.5, y + 0.5, THREATS.wolf.fearFire);
  const r = reachable(j.map.width, j.map.height, from, giveUp * 2, (x, y) =>
    passable(j, x, y) && (!lit(x, y) || (x === j.pos.x && y === j.pos.y)) ? 1 : Infinity,
  );
  const path = pathTo(r, j.map.width, j.pos);
  const next = path?.[0];
  return next ? { x: next.x + 0.5, y: next.y + 0.5 } : null;
}

/** Run a chasing beast one step along its path; false if it lost the way. */
function chase(j: Journey, t: Threat, speed: number, giveUp: number, dt: number): boolean {
  const step = chaseStep(j, t, giveUp);
  if (!step) return false;
  stalk(j, t, step.x, step.y, speed, dt);
  return true;
}

/** Struck: shoved back from (fx, fy), and whatever the apprentice was doing or walking to is stopped. */
function knock(j: Journey, fx: number, fy: number, k: number, events: ExploreEvent[]): void {
  Object.assign(j.fight, shoveFrom(fx, fy, j.at.x, j.at.y, k));
  stopWork(j, events);
  j.route = null;
}

function stopWork(j: Journey, events: ExploreEvent[]): void {
  if (!j.busy) return;
  events.push({ type: 'actionCancelled', id: j.busy.id });
  j.busy = null;
}

interface Ctx {
  /** The apprentice is home (no threat comes there). */
  safe: boolean;
  /** Home or by a fire: the new foes keep away (fires are safe ground for every foe but the eagle). */
  warded: boolean;
  moving: boolean;
  events: ExploreEvent[];
}

function updateThreats(j: Journey, dt: number, moving: boolean, events: ExploreEvent[]): void {
  const safe = terrainAt(j, j.pos) === Terrain.Village;
  const ctx: Ctx = { safe, warded: safe || nearFire(j, j.at.x, j.at.y, THREATS.wolf.fearFire), moving, events };
  for (const t of j.threats) {
    if (t.cool) t.cool = Math.max(0, t.cool - dt);
    // A knockback carries it; a stun holds it still.
    if (t.pt && t.pt > 0) {
      const s = Math.min(dt, t.pt);
      slide(j, t, (t.px ?? 0) * s, (t.py ?? 0) * s, 0.2);
      t.pt = Math.max(0, t.pt - dt);
    }
    if (t.stun && t.stun > 0) {
      t.stun = Math.max(0, t.stun - dt);
      continue;
    }
    switch (t.kind) {
      case 'wolf':
        updateWolf(j, t, dt, ctx);
        break;
      case 'wisp':
        updateWisp(j, t, dt, ctx);
        break;
      case 'nakki':
        updateNakki(j, t, dt, ctx);
        break;
      case 'eagle':
        updateEagle(j, t, dt, ctx);
        break;
      case 'bear':
        updateBear(j, t, dt, ctx);
        break;
      case 'para':
        updatePara(j, t, dt, ctx);
        break;
      case 'archer':
      case 'sorcerer':
        updateShooter(j, t, dt, ctx);
        break;
    }
  }
}

/**
 * A wolf roams near its den, and chases what it sees (around lakes and firelight). Close enough, it crouches (the
 * tell) and lunges: a raised shield turns the lunge (a parry), a step aside dodges it, and the axe answers it.
 */
function updateWolf(j: Journey, t: Threat, dt: number, { safe, warded, events }: Ctx): void {
  const W = THREATS.wolf;
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  switch (t.state) {
    case 'out':
      return;
    case 'flee': {
      // Run straight away from the apprentice; driven off by fire, it's gone until morning.
      t.timer -= dt;
      const k = Math.max(0.01, d);
      moveToward(j, t, t.x + ((t.x - j.at.x) / k) * 3, t.y + ((t.y - j.at.y) / k) * 3, W.fleeSpeed, dt);
      if (t.timer <= 0) {
        t.state = t.returns ? 'chase' : 'out';
        t.returns = false;
      }
      return;
    }
    case 'crouch':
      // The tell: it stops and gathers itself, then lunges at where the apprentice is then.
      t.timer -= dt;
      if (warded) t.state = 'roam';
      else if (t.timer <= 0) {
        aimAt(j, t);
        t.state = 'lunge';
        t.timer = W.lungeTime;
      }
      return;
    case 'lunge': {
      t.timer -= dt;
      stalk(j, t, t.x + (t.ax ?? 0), t.y + (t.ay ?? 0), W.lungeSpeed, dt);
      if (dist(t.x, t.y, j.at.x, j.at.y) < THREATS.reach + 0.1) wolfContact(j, t, events);
      else if (t.timer <= 0) {
        t.state = 'chase';
        t.cool = W.rest;
      }
      return;
    }
    case 'chase':
      // Run along a path around lakes and the firelight, then straight at the apprentice once close.
      // (A straight line used to leave wolves stuck behind a lake, in sight but never biting.)
      if (warded || d > W.giveUp) t.state = 'roam';
      else if (d < W.lungeRange && !t.cool) {
        t.state = 'crouch';
        t.timer = W.crouch;
        events.push({ type: 'tell', kind: 'wolf', x: t.x, y: t.y });
      } else if (d > 0.9 && !chase(j, t, W.chaseSpeed, W.giveUp, dt)) t.state = 'roam';
      return;
    default:
      wander(j, t, W.roamSpeed, dt);
      if (!safe && !warded && d < W.sense && inSight(j, t)) {
        t.state = 'chase';
        events.push({ type: 'chased' });
      }
  }
}

/** A wolf's lunge reaches the apprentice: parried by a raised shield, or a bite. */
function wolfContact(j: Journey, t: Threat, events: ExploreEvent[]): void {
  const W = THREATS.wolf;
  if (shielded(j, t.x, t.y)) {
    Object.assign(t, shoveFrom(j.at.x, j.at.y, t.x, t.y, COMBAT.parryRecoil));
    t.stun = COMBAT.parryStun;
    t.state = 'chase';
    t.cool = W.rest;
    events.push({ type: 'parry', kind: 'wolf' });
  } else if (hurt(j, t, 'wolf', W.bite, events)) {
    j.maxWarmth = Math.max(W.minMax, j.maxWarmth - W.bite);
    flee(t, true);
    events.push({ type: 'bite' });
  } else {
    t.state = 'chase';
    t.cool = W.rest;
  }
}

/** A wisp lures walkers. Stand still (or work) long enough and it loses you, and leaves you be for a while. */
function updateWisp(j: Journey, t: Threat, dt: number, { safe, moving, events }: Ctx): void {
  const P = THREATS.wisp;
  if (t.state === 'out') return;
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  if (t.state === 'flee') {
    t.timer -= dt;
    moveToward(j, t, t.home.x, t.home.y, P.drift, dt);
    if (t.timer <= 0) t.state = 'roam';
    return;
  }
  if (d < P.sense && !safe) {
    if (moving) moveToward(j, t, j.at.x, j.at.y, P.approach, dt);
    else if (j.still >= P.loseAfter) {
      t.state = 'flee';
      t.timer = P.ignore;
      events.push({ type: 'wispLost' });
      return;
    }
  } else {
    // Drift in slow loops over the bog.
    t.timer += dt;
    const a = t.timer * 0.6 + t.home.x;
    moveToward(j, t, t.home.x + Math.cos(a) * 1.5, t.home.y + Math.sin(a * 1.3) * 1.2, P.drift, dt);
  }
  if (dist(t.x, t.y, j.at.x, j.at.y) < THREATS.reach) {
    j.warmth -= P.touch;
    t.state = 'out';
    events.push({ type: 'wispTouch' });
  }
}

/** The lake tile beside the apprentice that the näkki can swim to soonest, and the way there; null if none. */
function nakkiTarget(j: Journey, t: Threat): { pos: GridPos; next: GridPos } | null {
  const from = { x: Math.floor(t.x), y: Math.floor(t.y) };
  const r = reachable(j.map.width, j.map.height, from, THREATS.nakki.sense * 2, (x, y) => (j.map.terrain.get(x, y) === Terrain.Lake ? 1 : Infinity));
  let best: { pos: GridPos; next: GridPos } | null = null;
  let bestCost = Infinity;
  for (const [dx, dy] of DIRS4) {
    const p = { x: j.pos.x + dx, y: j.pos.y + dy };
    if (!j.map.terrain.inBounds(p.x, p.y)) continue;
    const cost = r.cost.get(p.y * j.map.width + p.x);
    if (cost === undefined || cost >= bestCost) continue;
    const path = pathTo(r, j.map.width, p);
    bestCost = cost;
    best = { pos: p, next: path?.[0] ?? p };
  }
  return best;
}

/**
 * The näkki swims under the ice to the lake tile beside someone on its shore, rises (ripples mark the tile), and
 * grabs at the shore tiles beside it. Step back from the shore before it grabs, give it iron, or axe its arm.
 */
function updateNakki(j: Journey, t: Threat, dt: number, { safe, events }: Ctx): void {
  const N = THREATS.nakki;
  if (t.state === 'out') {
    t.timer -= dt;
    if (t.timer <= 0) t.state = 'roam';
    return;
  }
  if (t.state === 'rise') {
    t.timer -= dt;
    if (t.timer > 0) return;
    const rx = Math.floor(t.tx);
    const ry = Math.floor(t.ty);
    if (Math.abs(rx - j.pos.x) + Math.abs(ry - j.pos.y) === 1 && !safe && hurt(j, t, 'nakki', N.grab, events)) {
      const food = j.pack.food > 0;
      if (food) j.pack.food--;
      events.push({ type: 'grab', food });
    }
    t.state = 'out';
    t.timer = N.dive;
    return;
  }
  const target = !safe && dist(t.x, t.y, j.at.x, j.at.y) < N.sense ? nakkiTarget(j, t) : null;
  if (!target) {
    glide(t, t.home.x, t.home.y, N.swim * 0.5, dt);
    return;
  }
  const at = { x: Math.floor(t.x), y: Math.floor(t.y) };
  const goal = at.x === target.pos.x && at.y === target.pos.y ? target.pos : target.next;
  const left = glide(t, goal.x + 0.5, goal.y + 0.5, N.swim, dt);
  if (goal === target.pos && left < 0.05) {
    t.state = 'rise';
    t.timer = N.rise;
    t.tx = goal.x + 0.5;
    t.ty = goal.y + 0.5;
    events.push({ type: 'ripple', pos: { ...goal } });
  }
}

/** Out on open ground, where the eagle's shadow can strike: open snow and the fell sides. */
export function exposed(j: Journey): boolean {
  const t = terrainAt(j, j.pos);
  return t === Terrain.Snow || t === Terrain.Hill;
}

/** Begin a pass of the eagle's shadow: a straight, slow line across the land that runs near the apprentice. */
function startPass(j: Journey, t: Threat): void {
  const E = THREATS.eagle;
  const aim = { x: j.at.x + (j.rng.next() * 2 - 1) * 2, y: j.at.y + (j.rng.next() * 2 - 1) * 2 };
  const a = j.rng.next() * Math.PI * 2;
  t.home = { x: aim.x - Math.cos(a) * E.half, y: aim.y - Math.sin(a) * E.half };
  t.x = t.home.x;
  t.y = t.home.y;
  t.tx = aim.x + Math.cos(a) * E.half;
  t.ty = aim.y + Math.sin(a) * E.half;
  t.state = 'roam';
  t.warned = false;
}

/**
 * Louhi's eagle (act3.md §2): its shadow sweeps the fells on slow, visible passes. Caught on open snow or a fell side,
 * the apprentice loses an item from the pack (the most plentiful); with an empty pack, a piece of Hiillos's worn gear,
 * carried to its eyrie; with neither, warmth. Under the trees it can't see you, a raised shield turns its strike, and
 * after Otso's blessing it leaves you alone.
 */
function updateEagle(j: Journey, t: Threat, dt: number, { safe, events }: Ctx): void {
  const E = THREATS.eagle;
  if (t.state === 'out') {
    t.timer -= dt;
    // Only one pass is ever on: another eagle waits until that one has passed and rested.
    if (t.timer <= 0 && !safe && !j.threats.some((o) => o.kind === 'eagle' && o.state !== 'out')) startPass(j, t);
    return;
  }
  const left = glide(t, t.tx, t.ty, E.speed, dt);
  if (t.state === 'flee') {
    t.timer -= dt;
    if (t.timer <= 0) t.state = 'roam';
  }
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  if (t.state === 'roam' && !t.warned && d < E.warn && !safe) {
    t.warned = true;
    events.push({ type: 'eagle' });
  }
  if (t.state === 'roam' && d < E.reach && !safe && !j.blessed && exposed(j)) {
    t.state = 'flee';
    t.timer = E.climb;
    // It strikes from above: a raised shield turns it, whichever way it faces.
    if (j.fight.shield) events.push({ type: 'block', kind: 'eagle' });
    else {
      stopWork(j, events);
      const item = snatch(j);
      const carried = item ? null : toEyrie(j);
      if (carried) events.push({ type: 'eyrie', gear: carried.id, pos: carried.pos });
      else {
        if (!item) j.warmth -= E.warmth;
        events.push({ type: 'snatch', item, warmth: item ? 0 : E.warmth });
      }
    }
  }
  if (left <= 0.01) {
    t.state = 'out';
    t.timer = eagleRest(j);
    // Any other eagle waits out this one's rest too, so passes never come back to back.
    for (const o of j.threats) if (o !== t && o.kind === 'eagle' && o.state === 'out') o.timer = Math.max(o.timer, t.timer);
  }
}

/** The eagle takes one of what the pack holds most of (the first in RESOURCES order on a tie), or null if empty. */
function snatch(j: Journey): Resource | null {
  let best: Resource | null = null;
  for (const r of RESOURCES) if (j.pack[r] > 0 && (!best || j.pack[r] > j.pack[best])) best = r;
  if (best) j.pack[best]--;
  return best;
}

/**
 * The eagle takes a piece of the gear Hiillos wears to its eyrie: an 'eyrie' site, shown through the dark, where a
 * search takes it back (journey.ts). Null if nothing is worn (or outside a campaign).
 */
function toEyrie(j: Journey): { id: GearId; pos: GridPos } | null {
  if (!j.gear || !j.worn) return null;
  const worn = GEAR_SLOTS.map((s) => j.worn![s.id]).filter((id): id is GearId => !!id);
  if (!worn.length) return null;
  const id = j.rng.pick(worn);
  const level = j.gear[id] ?? 1;
  j.worn[gearById(id).slot] = null;
  delete j.gear[id];
  // One eyrie a moon: a second theft goes to the same nest.
  let site = j.map.sites.find((s) => s.kind === 'eyrie');
  if (site) site.searched = false;
  else {
    site = { kind: 'eyrie', pos: eyrieSpot(j), searched: false };
    j.map.sites.push(site);
  }
  j.eyrie.push({ pos: { ...site.pos }, id, level });
  return { id, pos: { ...site.pos } };
}

/** Where the eagle nests: a walkable tile some way off (a fell side if it can), with no site on it. */
function eyrieSpot(j: Journey): GridPos {
  const E = THREATS.eagle;
  const w = j.map.width;
  const r = reachable(w, j.map.height, j.pos, Infinity, (x, y) => (passable(j, x, y) ? 1 : Infinity));
  const free: GridPos[] = [];
  for (const i of r.cost.keys()) {
    const p = { x: i % w, y: Math.floor(i / w) };
    const d = dist(p.x, p.y, j.pos.x, j.pos.y);
    const t = j.map.terrain.get(p.x, p.y);
    if (d < E.eyrieNear || d > E.eyrieFar || t === Terrain.Village || t === Terrain.Field) continue;
    if (j.map.sites.some((s) => s.pos.x === p.x && s.pos.y === p.y)) continue;
    free.push(p);
  }
  const hills = free.filter((p) => j.map.terrain.get(p.x, p.y) === Terrain.Hill);
  const pool = hills.length ? hills : free;
  return pool.length ? j.rng.pick(pool) : { ...j.pos };
}

/** Otso sleeps in the scrub. Too close (closer still if you carry honey, which he smells), he rears and charges. */
function updateBear(j: Journey, t: Threat, dt: number, { safe, events }: Ctx): void {
  const B = THREATS.bear;
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  switch (t.state) {
    case 'out':
      return;
    case 'sleep':
      if (!safe && d < (j.pack.honey > 0 ? B.smell : B.wake)) {
        t.state = 'rear';
        t.timer = B.rear;
        events.push({ type: 'bearWake' });
      }
      return;
    case 'rear':
      t.timer -= dt;
      if (t.timer <= 0) t.state = 'chase';
      return;
    case 'chase':
      if (safe || nearFire(j, j.at.x, j.at.y, THREATS.wolf.fearFire) || d > B.giveUp || !chase(j, t, B.chaseSpeed, B.giveUp, dt)) t.state = 'roam';
      else if (dist(t.x, t.y, j.at.x, j.at.y) < THREATS.reach) {
        if (shielded(j, t.x, t.y)) {
          // The shield stops the maul: Otso recoils, stunned, but his weight still pushes the apprentice back.
          Object.assign(t, shoveFrom(j.at.x, j.at.y, t.x, t.y, COMBAT.parryRecoil));
          t.stun = COMBAT.parryStun;
          knock(j, t.x, t.y, COMBAT.bearPush, events);
          events.push({ type: 'parry', kind: 'bear' });
        } else if (hurt(j, t, 'bear', B.maul, events, B.knockback)) {
          t.state = 'roam';
          events.push({ type: 'maul' });
        }
      }
      return;
    default:
      // Back to the lair, and to sleep.
      if (moveToward(j, t, t.home.x, t.home.y, B.homeSpeed, dt) < 0.1) t.state = 'sleep';
  }
}

/**
 * The para: it rustles in the snow (the tell), darts at a pack with something in it, steals one thing and runs for
 * the dark. One hit undoes it, and a beaten para drops what it stole. A raised shield bumps it away.
 */
function updatePara(j: Journey, t: Threat, dt: number, { warded, events }: Ctx): void {
  const P = THREATS.para;
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  const loot = stockTotal(j.pack) > 0;
  switch (t.state) {
    case 'out':
      return;
    case 'flee': {
      // Away into the dark with the loot; gone with it if not caught in time.
      t.timer -= dt;
      const k = Math.max(0.01, d);
      stalk(j, t, t.x + ((t.x - j.at.x) / k) * 3, t.y + ((t.y - j.at.y) / k) * 3, P.flee, dt);
      if (t.timer <= 0) {
        if (t.carry) events.push({ type: 'escape', item: t.carry });
        delete t.carry;
        t.state = 'out';
      }
      return;
    }
    case 'crouch':
      t.timer -= dt;
      if (warded || !loot || d > P.sense * 1.5) t.state = 'roam';
      else if (t.timer <= 0) {
        t.state = 'dart';
        t.timer = P.dartTime;
      }
      return;
    case 'dart':
      t.timer -= dt;
      if (warded || t.timer <= 0) {
        t.state = 'roam';
        t.cool = P.cool;
        return;
      }
      stalk(j, t, j.at.x, j.at.y, P.dart, dt);
      if (dist(t.x, t.y, j.at.x, j.at.y) < THREATS.reach) paraTouch(j, t, events);
      return;
    default:
      wander(j, t, P.roamSpeed, dt);
      if (!warded && !t.cool && loot && d < P.sense && inSight(j, t)) {
        t.state = 'crouch';
        t.timer = P.rustle;
        events.push({ type: 'tell', kind: 'para', x: t.x, y: t.y });
      }
  }
}

/** The para reaches the apprentice: bumped away by a raised shield, or it steals one thing from the pack. */
function paraTouch(j: Journey, t: Threat, events: ExploreEvent[]): void {
  const P = THREATS.para;
  const items = RESOURCES.filter((r) => j.pack[r] > 0);
  t.state = 'roam';
  t.cool = P.cool;
  if (shielded(j, t.x, t.y)) {
    Object.assign(t, shoveFrom(j.at.x, j.at.y, t.x, t.y, P.bump));
    t.stun = COMBAT.stun;
    events.push({ type: 'block', kind: 'para' });
    return;
  }
  if (j.fight.invulnerable > 0 || !items.length) return;
  const item = j.rng.pick(items);
  j.pack[item]--;
  t.carry = item;
  t.state = 'flee';
  t.timer = P.escape;
  stopWork(j, events);
  events.push({ type: 'steal', item });
}

/**
 * The bone archer and Pohjola's sorcerer stand off and shoot. The archer draws for a second (its aim line shows, and
 * holds still at the last), then looses an arrow; the sorcerer chants, then sends a slow binding spell. A hit breaks
 * either; a raised shield breaks what they send.
 */
function updateShooter(j: Journey, t: Threat, dt: number, { warded, events }: Ctx): void {
  const archer = t.kind === 'archer';
  const S = archer
    ? { ...THREATS.archer, windup: THREATS.archer.draw, state: 'aim' as const, shot: 'arrow' as const }
    : { ...THREATS.sorcerer, windup: THREATS.sorcerer.chant, lock: 0, state: 'chant' as const, shot: 'orb' as const };
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  if (t.state === 'out') return;
  if (t.state === S.state) {
    t.timer -= dt;
    if (warded || d > S.sense * 1.5) {
      t.state = 'roam';
      t.cool = S.cool / 2;
      return;
    }
    if (t.timer > S.lock) aimAt(j, t);
    if (t.timer <= 0) {
      j.shots.push({ kind: S.shot, x: t.x, y: t.y, vx: (t.ax ?? 0) * S.speed, vy: (t.ay ?? 0) * S.speed, life: S.life, by: j.threats.indexOf(t) });
      events.push({ type: 'shot', kind: S.shot });
      t.state = 'roam';
      t.cool = S.cool;
    }
    return;
  }
  wander(j, t, S.roamSpeed, dt);
  if (!warded && !t.cool && d < S.sense && inSight(j, t)) {
    t.state = S.state;
    t.timer = S.windup;
    aimAt(j, t);
    events.push({ type: 'tell', kind: t.kind, x: t.x, y: t.y });
  }
}

/** Arrows and binding spells fly straight until they hit, break on the shield, or fall. */
function updateShots(j: Journey, dt: number, events: ExploreEvent[]): void {
  const left: Shot[] = [];
  for (const s of j.shots) {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    const tx = Math.floor(s.x);
    const ty = Math.floor(s.y);
    if (s.life <= 0 || !j.map.terrain.inBounds(tx, ty) || j.map.terrain.get(tx, ty) === Terrain.Darkness) continue;
    if (dist(s.x, s.y, j.at.x, j.at.y) >= COMBAT.shotRadius) {
      left.push(s);
      continue;
    }
    const by = s.kind === 'arrow' ? 'archer' : 'sorcerer';
    // The way it came from: the shield must face that way.
    if (shielded(j, j.at.x - s.vx, j.at.y - s.vy)) events.push({ type: 'block', kind: by });
    else if (s.kind === 'arrow') hurt(j, s, 'archer', THREATS.archer.hit, events);
    else bindWord(j, s, events);
  }
  j.shots = left;
}

/** A sorcerer's spell hits: it binds the newest word (out of the words, until the sorcerer is beaten), or chills. */
function bindWord(j: Journey, s: Shot, events: ExploreEvent[]): void {
  if (j.fight.invulnerable > 0) return;
  const word = j.words.at(-1);
  if (word === undefined) {
    hurt(j, s, 'sorcerer', THREATS.sorcerer.chill, events);
    return;
  }
  hurt(j, s, 'sorcerer', 0, events);
  j.words.pop();
  j.bound.push({ word, by: s.by });
  events.push({ type: 'bind', word });
}
