import { describe, expect, it } from 'vitest';
import { THREATS, tick, waveTorch, type ExploreEvent } from '../src/game/systems/explore';
import { DRAIN, endDay, JOURNEY, newJourney, routeTo, SPEED, startAction, type Journey } from '../src/game/systems/journey';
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
    run(j, 0.1);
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
    expect(waveTorch(j)).toEqual([{ type: 'wave', scared: 1, doused: 0 }]);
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

  it('a wolf in sight gives chase and bites, then runs off for the day', () => {
    const j = quiet('wolf');
    standOn(j, Terrain.Snow);
    j.fog.reveal(j.pos.x, j.pos.y, 3);
    if (j.map.sites.some((s) => (s.kind === 'fire' || s.kind === 'sauna') && Math.hypot(s.pos.x - j.pos.x, s.pos.y - j.pos.y) < 4)) return;
    const home = { x: j.at.x + 2, y: j.at.y };
    j.threats.push({ kind: 'wolf', x: home.x, y: home.y, home, state: 'roam', timer: 9, tx: home.x, ty: home.y });
    const before = j.warmth;
    const events = run(j, 3);
    expect(events.some((e) => e.type === 'chased')).toBe(true);
    expect(events.some((e) => e.type === 'bite')).toBe(true);
    expect(j.warmth).toBeLessThan(before - THREATS.wolf.bite + 1);
    expect(['flee', 'out']).toContain(j.threats[0]!.state);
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

  it('a wisp pulls you in and goes out on touch', () => {
    const j = quiet('wisp');
    standOn(j, Terrain.Snow);
    const home = { x: j.at.x + 1.5, y: j.at.y };
    j.threats.push({ kind: 'wisp', x: home.x, y: home.y, home, state: 'roam', timer: 0, tx: home.x, ty: home.y });
    const x0 = j.at.x;
    const events = run(j, 4);
    expect(events.some((e) => e.type === 'wispTouch')).toBe(true);
    expect(j.at.x).toBeGreaterThan(x0);
    expect(j.threats[0]!.state).toBe('out');
  });

  it('the torch puts a wisp out until morning', () => {
    // The v0.7 playtest: "wisps can't really be dodged". The human chose the torch as the counter.
    const j = quiet('douse');
    standOn(j, Terrain.Snow);
    const home = { x: j.at.x + 1.5, y: j.at.y };
    j.threats.push({ kind: 'wisp', x: home.x, y: home.y, home, state: 'roam', timer: 0, tx: home.x, ty: home.y });
    expect(waveTorch(j)).toEqual([{ type: 'wave', scared: 0, doused: 1 }]);
    expect(j.threats[0]!.state).toBe('out');
    expect(run(j, 4).some((e) => e.type === 'wispTouch')).toBe(false);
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
