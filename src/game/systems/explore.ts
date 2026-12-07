import { FogState } from '../../engine/fog';
import { pathTo, reachable, type GridPos } from '../../engine/grid';
import { RESOURCES, type Resource } from '../data/cards';
import { Terrain, type Land } from '../world/mapgen';
import {
  bonfireSpot,
  collapse,
  doAction,
  DRAIN,
  JOURNEY,
  passable,
  SPEED,
  terrainAt,
  walkSpeed,
  type ActionId,
  type Journey,
  type JourneyMsg,
} from './journey';

/**
 * Real-time exploring, one fixed step at a time: walking with collision, click routes, warmth, threats and
 * timed actions. Pure: everything lives in the Journey, and randomness comes from its Rng, so a test can play a day.
 *
 * The threats follow one rule (the human, 2026-12-07): **beasts fear fire; spirits each want something else.** The
 * torch drives off beasts (wolves, the bear). Spirits ignore it: a wisp loses you if you stand still, the näkki's grab
 * is dodged by stepping back from the shore, and the eagle's shadow by keeping under the trees. Offer (Q) gives the
 * nearest threat what it wants: food to a wolf, iron to the näkki, honey to the bear. All numbers are AI drafts.
 */
export const THREATS = {
  /** What prowls each land (AI draft counts). */
  byLand: {
    forest: { wolf: 3, wisp: 3 },
    river: { wolf: 2, wisp: 4, nakki: 3 },
    fells: { eagle: 2, bear: 2 },
  } as Record<Land, Partial<Record<ThreatKind, number>>>,
  /** The apprentice's body, as a radius in tiles (for collision with lakes and the dark). */
  body: 0.28,
  wolf: {
    roamSpeed: 0.7,
    chaseSpeed: 1.8,
    /** Starts chasing within this many tiles. */
    sense: 4,
    /** Gives up beyond this. */
    giveUp: 7,
    /** Won't come this close to fire or the village. */
    fearFire: 2.2,
    bite: 20,
    /** A bite also lowers max warmth by the bite until the next rest, but never below this. */
    minMax: 40,
    knockback: 1,
    /** Tiles per second when fleeing (after a bite or from the torch); it's gone until morning once out of sight. */
    fleeSpeed: 3,
    fleeTime: 2.5,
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
    /** Seconds it stays down after a grab, hit or miss. */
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
    /** Warmth it takes if the pack is empty. */
    warmth: 20,
    /** Seconds it climbs after a strike before it can strike again. */
    climb: 10,
    /** The message comes when a pass is this close. */
    warn: 7,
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
  /** How close counts as touching, in tiles. */
  reach: 0.45,
};

export type ThreatKind = 'wolf' | 'wisp' | 'nakki' | 'eagle' | 'bear';

/** Beasts fear fire: the torch drives these off. Everything else is a spirit, with its own answer. */
export const BEASTS: readonly ThreatKind[] = ['wolf', 'bear'];

/** What Offer (Q) gives each threat that wants something. */
export const OFFER: Partial<Record<ThreatKind, Resource>> = { wolf: 'food', nakki: 'iron', bear: 'honey' };

export interface Threat {
  kind: ThreatKind;
  x: number;
  y: number;
  /** Where it lives: a wolf's den, a wisp's bog, the näkki's lake tile, the bear's lair. An eagle's pass starts here. */
  home: { x: number; y: number };
  /**
   * roam: wandering near home (the eagle: on a pass; the bear: walking back to its lair); chase: after the apprentice;
   * flee: a wolf running off, a wisp that has lost you, an eagle climbing after a strike; out: gone until morning (the
   * eagle: high up between passes; the näkki: under the ice; the bear: calm, asleep for the day); sleep and rear: the
   * bear; rise: the näkki's ripples before a grab.
   */
  state: 'roam' | 'chase' | 'flee' | 'out' | 'sleep' | 'rear' | 'rise';
  timer: number;
  /** Where it's going: a wolf's wander, the eagle's pass end, the tile the näkki rises at. */
  tx: number;
  ty: number;
  /** The eagle: this pass has been announced. */
  warned?: boolean;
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
  | { type: 'bearWake' }
  | { type: 'maul' }
  /** Offer (Q): `item` given to a threat of `kind`. */
  | { type: 'offer'; kind: ThreatKind; item: Resource }
  | { type: 'warming'; source: 'home' | 'fire' }
  | { type: 'collapse'; msgs: JourneyMsg[] };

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
const LAIR: Record<ThreatKind, Terrain | null> = { wolf: Terrain.Forest, wisp: Terrain.Bog, bear: Terrain.Forest, nakki: Terrain.Lake, eagle: null };

/** Is this tile a lake beside walkable ground (where a näkki can reach the shore)? */
function shoreLake(j: Journey, x: number, y: number): boolean {
  return j.map.terrain.get(x, y) === Terrain.Lake && DIRS4.some(([dx, dy]) => passable(j, x + dx, y + dy));
}

/** Put each land's threats in their places, away from home: wolves and bears in forests, wisps over bogs, the näkki
 * under a lake by a shore. Eagles start high up, unseen. Called once per journey. */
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
  const place = (kind: ThreatKind) => {
    const count = counts[kind] ?? 0;
    if (!count) return;
    const chosen: GridPos[] = [];
    for (const p of spots(kind)) {
      if (chosen.length >= count) break;
      if (chosen.some((c) => Math.abs(c.x - p.x) + Math.abs(c.y - p.y) < 6)) continue;
      chosen.push(p);
    }
    for (const p of chosen) {
      const home = { x: p.x + 0.5, y: p.y + 0.5 };
      j.threats.push({ kind, x: home.x, y: home.y, home, state: kind === 'bear' ? 'sleep' : 'roam', timer: 0, tx: home.x, ty: home.y });
    }
  };
  // Act I's order first, so its seeded places stay as they were.
  for (const kind of ['wolf', 'wisp', 'nakki', 'bear'] as const) place(kind);
  for (let i = 0; i < (counts.eagle ?? 0); i++) {
    const home = { x: v.x + 0.5, y: v.y + 0.5 };
    j.threats.push({ kind: 'eagle', x: home.x, y: home.y, home, state: 'out', timer: eagleRest(j) + i * 8, tx: home.x, ty: home.y });
  }
}

const eagleRest = (j: Journey): number => THREATS.eagle.rest[0] + j.rng.next() * (THREATS.eagle.rest[1] - THREATS.eagle.rest[0]);

/** A new morning: each threat back where it lives (the eagle high up again, the bear asleep). */
export function resetThreat(j: Journey, t: Threat): void {
  t.x = t.home.x;
  t.y = t.home.y;
  t.tx = t.home.x;
  t.ty = t.home.y;
  t.timer = 0;
  t.warned = false;
  t.state = t.kind === 'bear' ? 'sleep' : t.kind === 'eagle' ? 'out' : 'roam';
  if (t.kind === 'eagle') t.timer = eagleRest(j);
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
  if (j.busy) {
    events.push({ type: 'actionCancelled', id: j.busy.id });
    j.busy = null;
  }
  let scared = 0;
  let ignored = 0;
  for (const t of j.threats) {
    if (!about(t) || dist(t.x, t.y, j.at.x, j.at.y) >= JOURNEY.torchReach) continue;
    if (t.kind === 'wolf' && (t.state === 'roam' || t.state === 'chase')) {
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
    if (!OFFER[t.kind] || !about(t) || (t.kind === 'wolf' && t.state === 'flee') || d >= bestD) continue;
    best = t;
    bestD = d;
  }
  if (!best) return null;
  const item = OFFER[best.kind]!;
  return { threat: best, item, has: j.pack[item] > 0 };
}

export const canOffer = (j: Journey): boolean => !j.moonOver && !!offerTarget(j)?.has;

/**
 * Offer (Q): give the nearest threat what it wants, from the pack. A wolf takes the food and is gone until morning. The
 * näkki takes the iron and sinks for the day, and its lake gives an extra fish today. The bear takes the honey and
 * sleeps calm for the day, and gives Otso's blessing: the eagle leaves you alone until morning.
 */
export function offer(j: Journey): ExploreEvent[] {
  const o = offerTarget(j);
  if (!o || !o.has || j.moonOver) return [];
  const { threat: t, item } = o;
  j.pack[item]--;
  if (t.kind === 'wolf') {
    flee(t);
  } else if (t.kind === 'nakki') {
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

function flee(t: Threat): void {
  t.state = 'flee';
  t.timer = THREATS.wolf.fleeTime;
}

/** Advance the journey by dt seconds. Returns what happened, for the scene to show and play. */
export function tick(j: Journey, input: MoveInput, dt: number): ExploreEvent[] {
  if (j.moonOver) return [];
  const events: ExploreEvent[] = [];
  j.torchCooldown = Math.max(0, j.torchCooldown - dt);

  // Where the apprentice wants to go: keys first, then a click route.
  let mx = input.x;
  let my = input.y;
  if (mx !== 0 || my !== 0) j.route = null;
  else if (j.route && j.route.length > 0) {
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
  const len = Math.hypot(mx, my);
  if (len > 1) {
    mx /= len;
    my /= len;
  }
  const moving = len > 0;
  if (moving && j.busy) {
    events.push({ type: 'actionCancelled', id: j.busy.id });
    j.busy = null;
  }
  // Standing still (working counts) is how a wisp loses you.
  j.still = moving ? 0 : j.still + dt;

  // Walk, plus any wisp's pull: a wisp only lures those who walk (the human's call, 2026-12-07).
  const speed = walkSpeed(j, terrainAt(j, j.pos)) || SPEED[Terrain.Snow];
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

  // Warmth: the ground drains it, wisps make it worse, the village and campfires give it back.
  const spot = bonfireSpot(j);
  // The bonfire warms all of Väinölä's ground, the village and its fields (the v0.8 playtest), not only its own tile.
  const v = j.map.village;
  const inVillage = Math.abs(j.pos.x - v.x) <= 1 && Math.abs(j.pos.y - v.y) <= 1;
  const home = j.bonfireLit && (inVillage || dist(j.at.x, j.at.y, spot.x, spot.y) < JOURNEY.bonfireRadius);
  const byFire = j.map.sites.some((s) => s.kind === 'fire' && dist(j.at.x, j.at.y, s.pos.x + 0.5, s.pos.y + 0.5) < JOURNEY.fireRadius);
  // Each source warms only up to its cap, and never takes warmth away; a bite lowers every cap until the next rest.
  const warmUp = (rate: number, cap: number, source: 'home' | 'fire'): void => {
    if (j.warmth >= cap) return;
    j.warmth = Math.min(cap, j.warmth + rate * dt);
    if (j.warmth < cap) events.push({ type: 'warming', source });
  };
  if (home) warmUp(JOURNEY.homeWarmRate, j.maxWarmth, 'home');
  else if (byFire) warmUp(JOURNEY.fireWarmRate, Math.min(j.maxWarmth, JOURNEY.fireWarmth), 'fire');
  else j.warmth -= (DRAIN[terrainAt(j, j.pos)] + lured * THREATS.wisp.chill) * dt;
  j.warmth = Math.min(j.maxWarmth, j.warmth);

  updateThreats(j, dt, moving, events);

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
  const before = { x: t.x, y: t.y };
  moveToward(j, t, step.x, step.y, speed, dt);
  if (nearFire(j, t.x, t.y, THREATS.wolf.fearFire)) {
    t.x = before.x;
    t.y = before.y;
  }
  return true;
}

/** Struck: knocked back from (fx, fy), and whatever the apprentice was doing or walking to is stopped. */
function knock(j: Journey, fx: number, fy: number, k: number, events: ExploreEvent[]): void {
  const kd = Math.max(0.01, dist(fx, fy, j.at.x, j.at.y));
  slide(j, j.at, ((j.at.x - fx) / kd) * k, ((j.at.y - fy) / kd) * k);
  enterTile(j, events);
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
  moving: boolean;
  events: ExploreEvent[];
}

function updateThreats(j: Journey, dt: number, moving: boolean, events: ExploreEvent[]): void {
  const ctx: Ctx = { safe: terrainAt(j, j.pos) === Terrain.Village, moving, events };
  for (const t of j.threats) {
    if (t.kind === 'wolf') updateWolf(j, t, dt, ctx);
    else if (t.kind === 'wisp') updateWisp(j, t, dt, ctx);
    else if (t.kind === 'nakki') updateNakki(j, t, dt, ctx);
    else if (t.kind === 'eagle') updateEagle(j, t, dt, ctx);
    else updateBear(j, t, dt, ctx);
  }
}

function updateWolf(j: Journey, t: Threat, dt: number, { safe, events }: Ctx): void {
  const W = THREATS.wolf;
  const d = dist(t.x, t.y, j.at.x, j.at.y);
  const playerByFire = nearFire(j, j.at.x, j.at.y, W.fearFire);
  if (t.state === 'out') return;
  if (t.state === 'flee') {
    // Run straight away from the apprentice, then vanish until morning.
    t.timer -= dt;
    const k = Math.max(0.01, d);
    moveToward(j, t, t.x + ((t.x - j.at.x) / k) * 3, t.y + ((t.y - j.at.y) / k) * 3, W.fleeSpeed, dt);
    if (t.timer <= 0) t.state = 'out';
  } else if (t.state === 'chase') {
    // Run along a path around lakes and the firelight, then straight at the apprentice once close.
    // (A straight line used to leave wolves stuck behind a lake, in sight but never biting.)
    if (safe || playerByFire || d > W.giveUp || !chase(j, t, W.chaseSpeed, W.giveUp, dt)) t.state = 'roam';
    if (t.state === 'chase' && dist(t.x, t.y, j.at.x, j.at.y) < THREATS.reach) {
      j.warmth -= W.bite;
      j.maxWarmth = Math.max(W.minMax, j.maxWarmth - W.bite);
      knock(j, t.x, t.y, W.knockback, events);
      flee(t);
      events.push({ type: 'bite' });
    }
  } else {
    wander(j, t, W.roamSpeed, dt);
    if (!safe && !playerByFire && d < W.sense && j.fog.get(Math.floor(t.x), Math.floor(t.y)) === FogState.Visible) {
      t.state = 'chase';
      events.push({ type: 'chased' });
    }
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
 * grabs at the shore tiles beside it. Step back from the shore before it grabs, or give it iron.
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
    if (Math.abs(rx - j.pos.x) + Math.abs(ry - j.pos.y) === 1 && !safe) {
      j.warmth -= N.grab;
      const food = j.pack.food > 0;
      if (food) j.pack.food--;
      stopWork(j, events);
      j.route = null;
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
 * the apprentice loses an item from the pack (the most plentiful), or warmth if the pack is empty. Under the trees it
 * can't see you, and after Otso's blessing it leaves you alone.
 */
function updateEagle(j: Journey, t: Threat, dt: number, { safe, events }: Ctx): void {
  const E = THREATS.eagle;
  if (t.state === 'out') {
    t.timer -= dt;
    if (t.timer <= 0 && !safe) startPass(j, t);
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
    const item = snatch(j);
    if (!item) j.warmth -= E.warmth;
    stopWork(j, events);
    t.state = 'flee';
    t.timer = E.climb;
    events.push({ type: 'snatch', item, warmth: item ? 0 : E.warmth });
  }
  if (left <= 0.01) {
    t.state = 'out';
    t.timer = eagleRest(j);
  }
}

/** The eagle takes one of what the pack holds most of (the first in RESOURCES order on a tie), or null if empty. */
function snatch(j: Journey): Resource | null {
  let best: Resource | null = null;
  for (const r of RESOURCES) if (j.pack[r] > 0 && (!best || j.pack[r] > j.pack[best])) best = r;
  if (best) j.pack[best]--;
  return best;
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
        j.warmth -= B.maul;
        knock(j, t.x, t.y, B.knockback, events);
        t.state = 'roam';
        events.push({ type: 'maul' });
      }
      return;
    default:
      // Back to the lair, and to sleep.
      if (moveToward(j, t, t.home.x, t.home.y, B.homeSpeed, dt) < 0.1) t.state = 'sleep';
  }
}
