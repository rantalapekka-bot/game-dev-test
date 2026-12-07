import { describe, expect, it } from 'vitest';
import { canOffer, offer, offerTarget, THREATS, tick, waveTorch, type ExploreEvent, type Threat } from '../src/game/systems/explore';
import { DRAIN, emptyStock, endDay, JOURNEY, newJourney, routeTo, SPEED, startAction, type Journey, type MoonSetup } from '../src/game/systems/journey';
import { MAP_SIZE, NODES, Terrain } from '../src/game/world/mapgen';
import { standOn, standOnNode } from './helpers';

const STEP = 1 / 60;
const still = { x: 0, y: 0 };

/** Run the world for some seconds with a fixed input; returns every event. */
function run(j: Journey, seconds: number, input = still): ExploreEvent[] {
  const events: ExploreEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) events.push(...tick(j, input, STEP));
  return events;
}

/** A journey with the threats taken away, for testing the rest on its own. */
function quiet(seed: string): Journey {
  const { journey: j } = newJourney(seed);
  j.threats = [];
  return j;
}

describe('explore', () => {
  it('warmth drains at the ground rate outside, and comes back at home', () => {
    const j = quiet('drain');
    standOn(j, Terrain.Forest);
    run(j, 2);
    expect(j.warmth).toBeCloseTo(JOURNEY.warmth - 2 * DRAIN[Terrain.Forest], 0);
    j.at = { x: j.map.village.x + 0.5, y: j.map.village.y + 0.5 };
    run(j, 0.1); // step onto the village
    run(j, 3);
    expect(j.warmth).toBe(JOURNEY.warmth);
  });

  it('the village gives no warmth while the bonfire is out', () => {
    const j = quiet('cold-village');
    j.bonfireLit = false;
    j.warmth = 50;
    run(j, 2);
    expect(j.warmth).toBe(50);
    j.bonfireLit = true;
    run(j, 2);
    expect(j.warmth).toBe(JOURNEY.warmth);
  });

  it('a campfire warms you', () => {
    const j = quiet('fire');
    const fire = j.map.sites.find((s) => s.kind === 'fire')!;
    j.at = { x: fire.pos.x + 0.5, y: fire.pos.y + 0.5 };
    j.pos = { ...fire.pos };
    j.warmth = 20;
    run(j, 1);
    expect(j.warmth).toBeCloseTo(20 + JOURNEY.fireWarmRate, 0);
  });

  it('a campfire warms only up to its cap, and never cools you', () => {
    // The v0.6 playtest: "campfire only return up to 50% warmth".
    const j = quiet('fire-cap');
    const fire = j.map.sites.find((s) => s.kind === 'fire')!;
    j.at = { x: fire.pos.x + 0.5, y: fire.pos.y + 0.5 };
    j.pos = { ...fire.pos };
    j.warmth = 30;
    run(j, 5);
    expect(j.warmth).toBe(JOURNEY.fireWarmth);
    j.warmth = 80;
    run(j, 1);
    expect(j.warmth).toBe(80);
  });

  it("a wolf's bite lowers max warmth until the apprentice rests", () => {
    const j = quiet('scar');
    standOn(j, Terrain.Snow);
    const den = { x: j.at.x + 0.2, y: j.at.y };
    j.threats.push({ kind: 'wolf', x: den.x, y: den.y, home: den, state: 'chase', timer: 0, tx: den.x, ty: den.y });
    run(j, 1); // it crouches, then lunges
    expect(j.maxWarmth).toBe(JOURNEY.warmth - THREATS.wolf.bite);
    j.threats = [];
    j.at = { x: j.map.village.x + 0.5, y: j.map.village.y + 0.5 };
    run(j, 3); // home warms, but only up to the lowered max
    expect(j.warmth).toBe(j.maxWarmth);
    endDay(j, 'home');
    expect(j.maxWarmth).toBe(JOURNEY.warmth);
    expect(j.warmth).toBe(JOURNEY.warmth);
  });

  it('walking moves at the ground speed and lifts the fog', () => {
    const j = quiet('walk');
    const x0 = j.at.x;
    const events = run(j, 1, { x: 1, y: 0 });
    expect(j.at.x - x0).toBeGreaterThan(1);
    expect(j.at.x - x0).toBeLessThanOrEqual(SPEED[Terrain.Village] + 0.01);
    expect(events.some((e) => e.type === 'tile')).toBe(true);
    expect(j.fog.isKnown(j.pos.x + JOURNEY.sight, j.pos.y)).toBe(true);
  });

  it('lakes and the dark stop the apprentice', () => {
    const j = quiet('wall');
    const edge = MAP_SIZE.open - 1; // the last open column; darkness starts after it
    j.at = { x: edge + 0.5, y: 5.5 };
    j.pos = { x: edge, y: 5 };
    if (j.map.terrain.get(edge, 5) === Terrain.Lake) return;
    run(j, 2, { x: 1, y: 0 });
    expect(j.at.x).toBeLessThan(MAP_SIZE.open - THREATS.body + 0.001);
  });

  it('an action finishes after its time, and moving cancels it', () => {
    const j = quiet('act');
    standOnNode(j, Terrain.Forest);
    startAction(j, 'gather');
    const done = run(j, 3.1);
    expect(done.some((e) => e.type === 'actionDone' && e.id === 'gather')).toBe(true);
    expect(j.pack.wood).toBe(NODES.amount);
    standOnNode(j, Terrain.Bog);
    startAction(j, 'gather');
    run(j, 1);
    const moved = run(j, 0.1, { x: 0, y: 1 });
    expect(moved.some((e) => e.type === 'actionCancelled')).toBe(true);
    expect(j.busy).toBeNull();
    expect(j.pack.iron).toBe(0);
  });

  it('an action is lost if something drags the apprentice off its tile', () => {
    // Found by the playtest: a wisp pulled the apprentice off a forest mid-gather, and the gather "finished" on snow.
    const j = quiet('dragged');
    standOnNode(j, Terrain.Forest);
    startAction(j, 'gather');
    run(j, 1);
    j.at.y += 1; // pulled into the next tile
    const events = run(j, 3);
    expect(events.some((e) => e.type === 'actionCancelled')).toBe(true);
    expect(events.some((e) => e.type === 'actionDone')).toBe(false);
    expect(j.busy).toBeNull();
  });

  it('a click route walks the apprentice there', () => {
    const j = quiet('click');
    const target = j.map.sites.find((s) => s.kind === 'cairn')!.pos;
    j.route = routeTo(j, target);
    run(j, 12); // about 16 tiles; standing much longer out there would freeze
    expect(j.pos).toEqual(target);
    expect(j.route).toBeNull();
  });

  it('running out of warmth means collapse: home, a new day, half the pack', () => {
    const j = quiet('freeze');
    standOn(j, Terrain.Snow);
    j.pack.wood = 4;
    j.warmth = 1;
    const events = run(j, 1);
    expect(events.some((e) => e.type === 'collapse')).toBe(true);
    expect(j.day).toBe(2);
    expect(j.home.wood).toBe(2);
    expect(j.warmth).toBe(JOURNEY.warmth);
  });

  it('walking into the village keeps the pack (only resting unloads it)', () => {
    const j = quiet('walk-home');
    j.at = { x: j.map.village.x + 1.5, y: j.map.village.y + 0.5 };
    j.pos = { x: j.map.village.x + 1, y: j.map.village.y };
    j.pack.wood = 3;
    run(j, 0.4, { x: -1, y: 0 });
    expect(j.pos).toEqual(j.map.village);
    expect(j.pack.wood).toBe(3);
    expect(j.home.wood).toBe(0);
  });

  it('waving the torch drives off nearby wolves until morning, for a little warmth', () => {
    const j = quiet('torch');
    standOn(j, Terrain.Snow);
    const home = { x: j.at.x + 1.5, y: j.at.y };
    const far = { x: j.at.x + 6, y: j.at.y };
    j.threats.push({ kind: 'wolf', x: home.x, y: home.y, home, state: 'chase', timer: 0, tx: home.x, ty: home.y });
    j.threats.push({ kind: 'wolf', x: far.x, y: far.y, home: far, state: 'roam', timer: 0, tx: far.x, ty: far.y });
    const w = j.warmth;
    expect(waveTorch(j)).toEqual([{ type: 'wave', scared: 1, ignored: 0 }]);
    expect(j.warmth).toBe(w - JOURNEY.torchCost);

    expect(waveTorch(j)).toEqual([]); // cooling down
    run(j, THREATS.wolf.fleeTime + 0.1);
    expect(j.threats[0]!.state).toBe('out');
    expect(j.threats[1]!.state).not.toBe('out');
    run(j, 5);
    expect(j.threats[0]!.state).toBe('out'); // stays away for the rest of the day
  });

  it('waving the torch stops an action under way', () => {
    // The v0.6 playtest: "waving torch doesn't break gathering".
    const j = quiet('torch-hands');
    standOnNode(j, Terrain.Forest);
    startAction(j, 'gather');
    expect(waveTorch(j).some((e) => e.type === 'actionCancelled')).toBe(true);
    expect(j.busy).toBeNull();
  });

  it('a wolf in sight gives chase, crouches, lunges and bites, then backs off', () => {
    const j = quiet('wolf');
    standOn(j, Terrain.Snow);
    j.fog.reveal(j.pos.x, j.pos.y, 3);
    if (j.map.sites.some((s) => (s.kind === 'fire' || s.kind === 'sauna') && Math.hypot(s.pos.x - j.pos.x, s.pos.y - j.pos.y) < 4)) return;
    const home = { x: j.at.x + 2, y: j.at.y };
    j.threats.push({ kind: 'wolf', x: home.x, y: home.y, home, state: 'roam', timer: 9, tx: home.x, ty: home.y });
    const before = j.warmth;
    const events: ExploreEvent[] = [];
    for (let i = 0; i < 180 && !events.some((e) => e.type === 'bite'); i++) events.push(...tick(j, still, STEP));
    expect(events.some((e) => e.type === 'chased')).toBe(true);
    expect(events.some((e) => e.type === 'tell' && e.kind === 'wolf')).toBe(true);
    expect(events.some((e) => e.type === 'bite')).toBe(true);
    expect(j.warmth).toBeLessThan(before - THREATS.wolf.bite + 1);
    expect(j.threats[0]!.state).toBe('flee'); // backing off, to come again (since combat.md: no longer gone for the day)
  });

  it('a chasing wolf finds its way around a lake', () => {
    // The human's v0.5 playtest: a wolf saw them but never bit. Straight-line chasing left it stuck behind water.
    const j = quiet('wolf-lake');
    const c = { x: Math.floor(j.map.width / 2), y: 2 };
    j.map.sites = j.map.sites.filter((s) => Math.hypot(s.pos.x - c.x, s.pos.y - c.y) > 8);
    for (let y = 0; y <= 6; y++) for (let x = c.x - 4; x <= c.x + 4; x++) j.map.terrain.set(x, y, Terrain.Snow);
    for (let y = 0; y <= 4; y++) j.map.terrain.set(c.x + 1, y, Terrain.Lake); // a wall, open at the bottom
    j.pos = { ...c };
    j.at = { x: c.x + 0.5, y: c.y + 0.5 };
    j.fog.reveal(c.x, c.y, 4);
    const home = { x: c.x + 2.5, y: c.y + 0.5 };
    j.threats.push({ kind: 'wolf', x: home.x, y: home.y, home, state: 'chase', timer: 0, tx: home.x, ty: home.y });
    const events = run(j, 6);
    expect(events.some((e) => e.type === 'bite')).toBe(true);
  });

  it('threats wake away from where the apprentice camped', () => {
    // The v0.6 playtest: camping on a wisp's bog meant being touched the moment the day began.
    const { journey: j } = newJourney('camp-wisp');
    const w = j.threats.find((t) => t.kind === 'wisp')!;
    j.at = { x: w.home.x + 1, y: w.home.y };
    j.pos = { x: Math.floor(j.at.x), y: Math.floor(j.at.y) };
    j.pack.wood++; // camping costs fuel and a meal
    j.pack.food++;
    endDay(j, 'camp');
    expect(Math.hypot(w.x - j.at.x, w.y - j.at.y)).toBeGreaterThanOrEqual(5);
    expect(run(j, 1).some((e) => e.type === 'wispTouch')).toBe(false);
  });

  it('a wisp pulls a walker in, and goes out on touch', () => {
    const j = quiet('wisp');
    standOn(j, Terrain.Snow);
    const home = { x: j.at.x + 1.5, y: j.at.y };
    j.threats.push({ kind: 'wisp', x: home.x, y: home.y, home, state: 'roam', timer: 0, tx: home.x, ty: home.y });
    // Walking across (not towards it), the apprentice drifts towards the wisp.
    const x0 = j.at.x;
    run(j, 0.3, { x: 0, y: 1 });
    expect(j.at.x).toBeGreaterThan(x0);
    const events = run(j, 4, { x: 1, y: 0 });
    expect(events.some((e) => e.type === 'wispTouch')).toBe(true);
    expect(j.threats[0]!.state).toBe('out');
  });

  it('standing still (or working) makes a wisp lose you; it ignores you for a while (the human, 2026-12-07)', () => {
    const j = quiet('still');
    standOn(j, Terrain.Snow);
    const home = { x: j.at.x + 2, y: j.at.y };
    j.threats.push({ kind: 'wisp', x: home.x, y: home.y, home, state: 'roam', timer: 0, tx: home.x, ty: home.y });
    const x0 = j.at.x;
    const events = run(j, 2);
    expect(events.some((e) => e.type === 'wispLost')).toBe(true);
    expect(events.some((e) => e.type === 'wispTouch')).toBe(false);
    expect(j.at.x).toBe(x0); // no pull on someone standing still
    expect(j.threats[0]!.state).toBe('flee');
    expect(run(j, THREATS.wisp.ignore - 3).some((e) => e.type === 'wispTouch')).toBe(false);
  });

  it('the torch means nothing to a spirit: a wisp stays lit', () => {
    const j = quiet('douse');
    standOn(j, Terrain.Snow);
    const home = { x: j.at.x + 1.5, y: j.at.y };
    j.threats.push({ kind: 'wisp', x: home.x, y: home.y, home, state: 'roam', timer: 0, tx: home.x, ty: home.y });
    const w = j.warmth;
    expect(waveTorch(j)).toEqual([{ type: 'wave', scared: 0, ignored: 1 }]);
    expect(j.threats[0]!.state).toBe('roam');
    expect(j.warmth).toBe(w - JOURNEY.torchCost);
  });

  it('threats are back home the next morning', () => {
    const { journey: j } = newJourney('reset');
    const t = j.threats[0]!;
    t.x += 3;
    t.state = 'chase';
    j.warmth = 0.01;
    standOn(j, Terrain.Snow);
    tick(j, still, STEP);
    expect(j.day).toBe(2);
    expect(t.x).toBe(t.home.x);
    expect(t.state).toBe('roam');
  });
});

/** A moon of a later act, standing alone (no campaign). */
function journeyAt(seed: string, moon: number, threats = false): Journey {
  const setup: MoonSetup = { moon, home: emptyStock(), words: [], packBonus: 0, skis: false, lookout: 0, origin: [], quests: [] };
  const { journey: j } = newJourney(seed, undefined, setup);
  if (!threats) j.threats = [];
  return j;
}

/** Clear a 9x9 patch of one ground (no sites) around (6, 6), far from home, and stand in its middle. */
function clearing(j: Journey, t: Terrain): void {
  const c = { x: 6, y: 6 };
  for (let y = c.y - 4; y <= c.y + 4; y++) for (let x = c.x - 4; x <= c.x + 4; x++) j.map.terrain.set(x, y, t);
  j.map.sites = j.map.sites.filter((s) => Math.abs(s.pos.x - c.x) > 6 || Math.abs(s.pos.y - c.y) > 6);
  j.pos = { ...c };
  j.at = { x: c.x + 0.5, y: c.y + 0.5 };
  j.fog.reveal(c.x, c.y, 4);
}

const threat = (kind: Threat['kind'], x: number, y: number, state: Threat['state'] = 'roam', tx = x, ty = y): Threat => ({ kind, x, y, home: { x, y }, state, timer: 0, tx, ty });

describe('threats of each land', () => {
  it('each land has its own threats: wolves and wisps, then the näkki by the river, then the eagle and the bear', () => {
    const kinds = (j: Journey) => new Set(j.threats.map((t) => t.kind));
    expect([...kinds(journeyAt('lands', 1, true))].sort()).toEqual(['para', 'wisp', 'wolf']);
    expect(kinds(journeyAt('lands', 4, true)).has('nakki')).toBe(true);
    expect([...kinds(journeyAt('lands', 7, true))].sort()).toEqual(['bear', 'eagle', 'sorcerer']);
    expect([...kinds(journeyAt('lands', 4, true))].sort()).toEqual(['archer', 'nakki', 'para', 'wisp', 'wolf']);
    // The näkki lives under a lake, by a shore.
    const r = journeyAt('lands', 4, true);
    for (const t of r.threats.filter((x) => x.kind === 'nakki')) expect(r.map.terrain.get(Math.floor(t.x), Math.floor(t.y))).toBe(Terrain.Lake);
  });

  it("the eagle's shadow snatches what the pack holds most of, on open ground", () => {
    const j = journeyAt('eagle', 7);
    clearing(j, Terrain.Snow);
    j.pack.copper = 2;
    j.pack.wood = 1;
    j.threats.push(threat('eagle', j.at.x - 0.5, j.at.y, 'roam', j.at.x + 10, j.at.y));
    const events = run(j, 0.2);
    expect(events).toContainEqual({ type: 'snatch', item: 'copper', warmth: 0 });
    expect(j.pack.copper).toBe(1);
    expect(j.threats[0]!.state).toBe('flee'); // it climbs, and can't strike again at once
    expect(run(j, 1).some((e) => e.type === 'snatch')).toBe(false);
  });

  it('with an empty pack, the shadow takes warmth instead', () => {
    const j = journeyAt('eagle-empty', 7);
    clearing(j, Terrain.Hill);
    j.threats.push(threat('eagle', j.at.x - 0.5, j.at.y, 'roam', j.at.x + 10, j.at.y));
    const w = j.warmth;
    const events = run(j, 0.1);
    expect(events).toContainEqual({ type: 'snatch', item: null, warmth: THREATS.eagle.warmth });
    expect(j.warmth).toBeLessThan(w - THREATS.eagle.warmth + 1);
  });

  it('under the trees, or with Otso\'s blessing, the eagle passes over', () => {
    const j = journeyAt('eagle-cover', 7);
    clearing(j, Terrain.Forest);
    j.pack.wood = 3;
    j.threats.push(threat('eagle', j.at.x - 1, j.at.y, 'roam', j.at.x + 10, j.at.y));
    expect(run(j, 2).some((e) => e.type === 'snatch')).toBe(false);
    const k = journeyAt('eagle-blessed', 7);
    clearing(k, Terrain.Snow);
    k.pack.wood = 3;
    k.blessed = true;
    k.threats.push(threat('eagle', k.at.x - 1, k.at.y, 'roam', k.at.x + 10, k.at.y));
    expect(run(k, 2).some((e) => e.type === 'snatch')).toBe(false);
    expect(k.pack.wood).toBe(3);
  });

  it('one eagle pass at a time: the fells have one eagle, and a second would wait out the first and its rest', () => {
    // The Act III playtest: "Sometimes there's multiple eagle shadows making it very tough to dodge them."
    for (const seed of ['one-eagle', 'e2', 'e3']) expect(journeyAt(seed, 7, true).threats.filter((t) => t.kind === 'eagle')).toHaveLength(1);
    const j = journeyAt('two-eagles', 7);
    clearing(j, Terrain.Forest); // under the trees: they pass over without striking
    const a = threat('eagle', 0, 0, 'out');
    const b = threat('eagle', 0, 0, 'out');
    j.threats.push(a, b);
    let ended = -1;
    let gap = Infinity;
    let was = false;
    for (let i = 0; i < 120 / STEP; i++) {
      j.warmth = JOURNEY.warmth;
      tick(j, still, STEP);
      const on = j.threats.filter((t) => t.state !== 'out').length;
      expect(on).toBeLessThanOrEqual(1);
      if (was && !on) ended = i;
      if (!was && on && ended >= 0) gap = Math.min(gap, (i - ended) * STEP);
      was = on > 0;
    }
    expect(ended).toBeGreaterThan(0); // passes did come and go
    expect(gap).toBeGreaterThanOrEqual(THREATS.eagle.rest[0] - 0.1);
  });

  it("a pass is told in time to get out of the shadow's way or raise the shield", () => {
    const E = THREATS.eagle;
    const j = journeyAt('eagle-warning', 7);
    clearing(j, Terrain.Snow);
    j.pack.wood = 1;
    const e = threat('eagle', 0, 0, 'out');
    j.threats.push(e);
    let told = -1;
    let struck = -1;
    for (let i = 0; i < 30 / STEP && struck < 0; i++) {
      j.warmth = JOURNEY.warmth;
      // The worst case: a pass aimed straight at the apprentice.
      if (e.state === 'roam' && i === 1) {
        e.tx = j.at.x + (j.at.x - e.x);
        e.ty = j.at.y + (j.at.y - e.y);
      }
      const events = tick(j, still, STEP);
      if (told < 0 && events.some((x) => x.type === 'eagle')) told = i * STEP;
      if (events.some((x) => x.type === 'snatch')) struck = i * STEP;
    }
    expect(told).toBeGreaterThanOrEqual(0);
    expect(struck).toBeGreaterThan(told);
    // Seconds between the warning and the strike, against walking out of its reach on a fell side.
    expect(struck - told).toBeGreaterThan(3);
    expect(struck - told).toBeGreaterThan((E.reach / SPEED[Terrain.Hill]) * 3);
  });

  it('each pass of the eagle is announced, and runs close by the apprentice', () => {
    const j = journeyAt('eagle-pass', 7);
    clearing(j, Terrain.Snow);
    const e = threat('eagle', 0, 0, 'out');
    j.threats.push(e);
    run(j, STEP);
    expect(e.state).toBe('roam');
    // The distance from the apprentice to the pass's line is small.
    const dx = e.tx - e.x;
    const dy = e.ty - e.y;
    const off = Math.abs(dx * (j.at.y - e.y) - dy * (j.at.x - e.x)) / Math.hypot(dx, dy);
    expect(off).toBeLessThan(3);
    expect(run(j, 10).some((x) => x.type === 'eagle')).toBe(true);
  });

  it('the näkki rises with ripples, then grabs the shore: warmth, and a fish taken back', () => {
    const j = journeyAt('nakki', 4);
    clearing(j, Terrain.Snow);
    const lake = { x: j.pos.x + 1, y: j.pos.y };
    j.map.terrain.set(lake.x, lake.y, Terrain.Lake);
    j.pack.food = 2;
    j.threats.push(threat('nakki', lake.x + 0.5, lake.y + 0.5));
    const first = run(j, 0.1);
    expect(first).toContainEqual({ type: 'ripple', pos: lake });
    const w = j.warmth;
    const events = run(j, THREATS.nakki.rise);
    expect(events).toContainEqual({ type: 'grab', food: true });
    expect(j.pack.food).toBe(1);
    expect(j.warmth).toBeLessThan(w - THREATS.nakki.grab + 1);
  });

  it('stepping back from the shore before the grab dodges it', () => {
    const j = journeyAt('nakki-dodge', 4);
    clearing(j, Terrain.Snow);
    const lake = { x: j.pos.x + 1, y: j.pos.y };
    j.map.terrain.set(lake.x, lake.y, Terrain.Lake);
    j.threats.push(threat('nakki', lake.x + 0.5, lake.y + 0.5));
    run(j, 0.1);
    expect(j.threats[0]!.state).toBe('rise');
    run(j, 1, { x: -1, y: 0 }); // two tiles inland
    expect(run(j, THREATS.nakki.rise).some((e) => e.type === 'grab')).toBe(false);
  });

  it('the torch means nothing to the näkki; iron sinks it for the day, and its lake gives a fish more', () => {
    const j = journeyAt('nakki-iron', 4);
    clearing(j, Terrain.Snow);
    const lake = { x: j.pos.x + 1, y: j.pos.y };
    j.map.terrain.set(lake.x, lake.y, Terrain.Lake);
    const n = threat('nakki', lake.x + 0.5, lake.y + 0.5);
    j.threats.push(n);
    expect(waveTorch(j)).toContainEqual({ type: 'wave', scared: 0, ignored: 1 });
    expect(canOffer(j)).toBe(false); // no iron
    expect(offerTarget(j)).toMatchObject({ item: 'iron', has: false });
    j.pack.iron = 1;
    expect(offer(j)).toEqual([{ type: 'offer', kind: 'nakki', item: 'iron' }]);
    expect(j.pack.iron).toBe(0);
    expect(n.state).toBe('out');
    expect(run(j, 20).some((e) => e.type === 'ripple')).toBe(false);
    j.map.fishing.add(j.pos.y * j.map.width + j.pos.x);
    j.busy = null;
    startAction(j, 'fish');
    run(j, 3.1);
    expect(j.pack.food).toBe(3);
  });

  it('Otso wakes when you come close, rears, then charges and mauls', () => {
    const j = journeyAt('bear', 7);
    clearing(j, Terrain.Snow);
    j.threats.push(threat('bear', j.at.x + 1.2, j.at.y, 'sleep'));
    const w = j.warmth;
    const events = run(j, 4);
    expect(events.some((e) => e.type === 'bearWake')).toBe(true);
    expect(events.some((e) => e.type === 'maul')).toBe(true);
    expect(j.warmth).toBeLessThan(w - THREATS.bear.maul + 1);
  });

  it('Otso smells honey in the pack from further away', () => {
    const j = journeyAt('bear-honey', 7);
    clearing(j, Terrain.Snow);
    j.threats.push(threat('bear', j.at.x + 2.5, j.at.y, 'sleep'));
    expect(run(j, 0.1).some((e) => e.type === 'bearWake')).toBe(false);
    j.pack.honey = 1;
    expect(run(j, 0.1).some((e) => e.type === 'bearWake')).toBe(true);
  });

  it('the bear is a beast: the torch sends it back to its lair', () => {
    const j = journeyAt('bear-torch', 7);
    clearing(j, Terrain.Snow);
    const b = threat('bear', j.at.x + 1.5, j.at.y, 'chase');
    j.threats.push(b);
    expect(waveTorch(j)).toContainEqual({ type: 'wave', scared: 1, ignored: 0 });
    expect(b.state).toBe('roam');
  });

  it("honey for the bear brings Otso's blessing; wolves take no offering (combat.md)", () => {
    const j = journeyAt('bear-gift', 7);
    clearing(j, Terrain.Snow);
    const b = threat('bear', j.at.x + 2, j.at.y, 'sleep');
    j.threats.push(b);
    j.pack.honey = 1;
    expect(offer(j)).toEqual([{ type: 'offer', kind: 'bear', item: 'honey' }]);
    expect(j.blessed).toBe(true);
    expect(b.state).toBe('out');
    expect(run(j, 3).some((e) => e.type === 'bearWake' || e.type === 'maul')).toBe(false);
    const k = quiet('wolf-food');
    standOn(k, Terrain.Snow);
    const wolf = threat('wolf', k.at.x + 1, k.at.y, 'chase');
    k.threats.push(wolf);
    k.pack.food = 1;
    expect(offerTarget(k)).toBeNull();
    expect(offer(k)).toEqual([]);
    expect(k.pack.food).toBe(1);
  });

  it('a new morning ends the blessings, and puts the eagle back up high and the bear to sleep', () => {
    const j = journeyAt('morning', 7, true);
    j.blessed = true;
    j.lakeBlessed.add(5);
    for (const t of j.threats) t.state = 'chase';
    endDay(j, 'home');
    expect(j.blessed).toBe(false);
    expect(j.lakeBlessed.size).toBe(0);
    for (const t of j.threats) expect(t.state).toBe(t.kind === 'bear' ? 'sleep' : t.kind === 'eagle' ? 'out' : 'roam');
  });
});
