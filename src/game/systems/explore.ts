import { FogState } from '../../engine/fog';
import { pathTo, reachable, type GridPos } from '../../engine/grid';
import { Terrain } from '../world/mapgen';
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
 */
export const THREATS = {
  wolves: 3,
  wisps: 3,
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
    /** Faster than the apprentice can escape in a bog: the counter is the torch, which puts a wisp out (the v0.7
     * playtest: "wisps can't really be dodged"; the human chose the torch over a slower wisp). */
    approach: 0.7,
    /** Starts luring within this many tiles. */
    sense: 3,
    /** How hard it pulls the apprentice towards it, in tiles per second. */
    pull: 0.45,
    /** Extra warmth lost per second while near one. */
    chill: 3,
    touch: 15,
  },
  /** How close counts as touching, in tiles. */
  reach: 0.45,
};

export type ThreatKind = 'wolf' | 'wisp';

export interface Threat {
  kind: ThreatKind;
  x: number;
  y: number;
  home: { x: number; y: number };
  /** roam: wandering near home; chase: after the apprentice; flee: a wolf running off; out: gone until morning. */
  state: 'roam' | 'chase' | 'flee' | 'out';
  timer: number;
  /** Where it's wandering to. */
  tx: number;
  ty: number;
}

export type ExploreEvent =
  | { type: 'msgs'; msgs: JourneyMsg[] }
  | { type: 'tile'; pos: GridPos }
  | { type: 'actionDone'; id: ActionId; msgs: JourneyMsg[] }
  | { type: 'actionCancelled'; id: ActionId }
  | { type: 'bite' }
  | { type: 'wispTouch' }
  | { type: 'chased' }
  /** scared: wolves that fled; doused: wisps put out. */
  | { type: 'wave'; scared: number; doused: number }
  | { type: 'warming'; source: 'home' | 'fire' }
  | { type: 'collapse'; msgs: JourneyMsg[] };

/** Movement wanted this step: a direction from the keys (each -1..1), or none. */
export interface MoveInput {
  x: number;
  y: number;
}

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

/** Put the wolves in forests and the wisps over bogs, away from the village. Called once per journey. */
export function spawnThreats(j: Journey): void {
  const rng = j.rng.fork('threats');
  const v = j.map.village;
  const spots = (t: Terrain) => {
    const list: GridPos[] = [];
    for (let y = 0; y < j.map.height; y++)
      for (let x = 0; x < j.map.width; x++) if (j.map.terrain.get(x, y) === t && Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) >= 5) list.push({ x, y });
    return rng.shuffle(list);
  };
  const place = (kind: ThreatKind, count: number, from: GridPos[]) => {
    const chosen: GridPos[] = [];
    for (const p of from) {
      if (chosen.length >= count) break;
      if (chosen.some((c) => Math.abs(c.x - p.x) + Math.abs(c.y - p.y) < 6)) continue;
      chosen.push(p);
    }
    for (const p of chosen) {
      const home = { x: p.x + 0.5, y: p.y + 0.5 };
      j.threats.push({ kind, x: home.x, y: home.y, home, state: 'roam', timer: 0, tx: home.x, ty: home.y });
    }
  };
  place('wolf', THREATS.wolves, spots(Terrain.Forest));
  place('wisp', THREATS.wisps, spots(Terrain.Bog));
}

/** Is a point near fire (a campfire, a sauna or the village)? Wolves keep away from it. */
/** How far from where the apprentice slept a threat must wake (tiles). */
const CAMP_CLEAR = 5;

/**
 * A threat whose home is too close to where the apprentice slept moves its home to the nearest suitable tile further
 * away, so camping next to a bog doesn't mean a wisp in your face at dawn (the v0.6 playtest).
 */
export function awayFromCamp(j: Journey, t: Threat): void {
  if (dist(t.home.x, t.home.y, j.at.x, j.at.y) >= CAMP_CLEAR) return;
  const want = t.kind === 'wolf' ? Terrain.Forest : Terrain.Bog;
  const v = j.map.village;
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let y = 0; y < j.map.height; y++)
    for (let x = 0; x < j.map.width; x++) {
      if (j.map.terrain.get(x, y) !== want || Math.max(Math.abs(x - v.x), Math.abs(y - v.y)) < 5) continue;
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

/** Wave the torch: wolves within reach flee and stay away until morning. Costs a little warmth; has a cooldown. */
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
  let doused = 0;
  for (const t of j.threats) {
    if (dist(t.x, t.y, j.at.x, j.at.y) >= JOURNEY.torchReach) continue;
    if (t.kind === 'wolf' && (t.state === 'roam' || t.state === 'chase')) {
      flee(t);
      scared++;
    } else if (t.kind === 'wisp' && t.state !== 'out') {
      // The flame outshines a wisp, and it goes out until morning (the v0.7 playtest: the torch was tried on one).
      t.state = 'out';
      doused++;
    }
  }
  events.push({ type: 'wave', scared, doused });
  return events;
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

  // Walk, plus any wisp's pull.
  const speed = walkSpeed(j, terrainAt(j, j.pos)) || SPEED[Terrain.Snow];
  let vx = mx * speed;
  let vy = my * speed;
  let lured = 0;
  for (const t of j.threats) {
    if (t.kind !== 'wisp' || t.state === 'out') continue;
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

  updateThreats(j, dt, events);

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
 * Where a chasing wolf heads next: the apprentice, if they share a tile or stand next to it, else the centre of
 * the next tile on the shortest path that avoids firelight. Null if there's no such path within reach.
 */
function chaseStep(j: Journey, t: Threat): { x: number; y: number } | null {
  const from = { x: Math.floor(t.x), y: Math.floor(t.y) };
  if (Math.abs(from.x - j.pos.x) + Math.abs(from.y - j.pos.y) <= 1) return j.at;
  const lit = (x: number, y: number) => nearFire(j, x + 0.5, y + 0.5, THREATS.wolf.fearFire);
  const r = reachable(j.map.width, j.map.height, from, THREATS.wolf.giveUp * 2, (x, y) =>
    passable(j, x, y) && (!lit(x, y) || (x === j.pos.x && y === j.pos.y)) ? 1 : Infinity,
  );
  const path = pathTo(r, j.map.width, j.pos);
  const next = path?.[0];
  return next ? { x: next.x + 0.5, y: next.y + 0.5 } : null;
}

function updateThreats(j: Journey, dt: number, events: ExploreEvent[]): void {
  const W = THREATS.wolf;
  const P = THREATS.wisp;
  const safe = terrainAt(j, j.pos) === Terrain.Village;
  for (const t of j.threats) {
    const d = dist(t.x, t.y, j.at.x, j.at.y);
    if (t.kind === 'wolf') {
      const playerByFire = nearFire(j, j.at.x, j.at.y, W.fearFire);
      if (t.state === 'out') continue;
      if (t.state === 'flee') {
        // Run straight away from the apprentice, then vanish until morning.
        t.timer -= dt;
        const k = Math.max(0.01, d);
        moveToward(j, t, t.x + ((t.x - j.at.x) / k) * 3, t.y + ((t.y - j.at.y) / k) * 3, W.fleeSpeed, dt);
        if (t.timer <= 0) t.state = 'out';
      } else if (t.state === 'chase') {
        if (safe || playerByFire || d > W.giveUp) t.state = 'roam';
        else {
          // Run along a path around lakes and the firelight, then straight at the apprentice once close.
          // (A straight line used to leave wolves stuck behind a lake, in sight but never biting.)
          const step = chaseStep(j, t);
          if (!step) t.state = 'roam';
          else {
            const before = { x: t.x, y: t.y };
            moveToward(j, t, step.x, step.y, W.chaseSpeed, dt);
            if (nearFire(j, t.x, t.y, W.fearFire)) {
              t.x = before.x;
              t.y = before.y;
            }
          }
          if (t.state === 'chase' && dist(t.x, t.y, j.at.x, j.at.y) < THREATS.reach) {
            j.warmth -= W.bite;
            j.maxWarmth = Math.max(W.minMax, j.maxWarmth - W.bite);
            const kd = Math.max(0.01, dist(t.x, t.y, j.at.x, j.at.y));
            slide(j, j.at, ((j.at.x - t.x) / kd) * W.knockback, ((j.at.y - t.y) / kd) * W.knockback);
            enterTile(j, events);
            if (j.busy) {
              events.push({ type: 'actionCancelled', id: j.busy.id });
              j.busy = null;
            }
            j.route = null;
            flee(t);
            events.push({ type: 'bite' });
          }
        }
      } else {
        wander(j, t, W.roamSpeed, dt);
        if (!safe && !playerByFire && d < W.sense && j.fog.get(Math.floor(t.x), Math.floor(t.y)) === FogState.Visible) {
          t.state = 'chase';
          events.push({ type: 'chased' });
        }
      }
    } else {
      if (t.state === 'out') continue;
      if (d < P.sense && !safe) moveToward(j, t, j.at.x, j.at.y, P.approach, dt);
      else {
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
  }
}
