import { describe, expect, it } from 'vitest';
import { COMBAT, hittable, setShield, swing, THREATS, tick, type ExploreEvent, type Threat } from '../src/game/systems/explore';
import { doAction, drainAt, DRAIN, emptyStock, endDay, findsOf, newJourney, restoreAfterDuel, type Journey, type MoonSetup } from '../src/game/systems/journey';
import { moonSetup, newCampaign } from '../src/game/systems/campaign';
import { BUILDINGS } from '../src/game/data/progress';
import { FELL_FINDS } from '../src/game/data/story';
import { Terrain } from '../src/game/world/mapgen';

const STEP = 1 / 60;
const still = { x: 0, y: 0 };

function run(j: Journey, seconds: number, input = still): ExploreEvent[] {
  const events: ExploreEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP); i++) events.push(...tick(j, input, STEP));
  return events;
}

/** Run until an event of a type happens (or the time runs out); returns every event. */
function until(j: Journey, type: ExploreEvent['type'], seconds = 6): ExploreEvent[] {
  const events: ExploreEvent[] = [];
  for (let i = 0; i < Math.round(seconds / STEP) && !events.some((e) => e.type === type); i++) events.push(...tick(j, still, STEP));
  return events;
}

/** A moon standing alone (no campaign), its threats taken away. */
function journeyAt(seed: string, moon: number, more: Partial<MoonSetup> = {}): Journey {
  const setup: MoonSetup = { moon, home: emptyStock(), words: [], packBonus: 0, skis: false, lookout: 0, origin: [], quests: [], ...more };
  const { journey: j } = newJourney(seed, undefined, setup);
  j.threats = [];
  return j;
}

/** Clear a 9x9 patch of one ground (no sites) around (6, 6), far from home, and stand in its middle, seeing it. */
function clearing(j: Journey, t: Terrain = Terrain.Snow): void {
  const c = { x: 6, y: 6 };
  for (let y = c.y - 4; y <= c.y + 4; y++) for (let x = c.x - 4; x <= c.x + 4; x++) j.map.terrain.set(x, y, t);
  j.map.sites = j.map.sites.filter((s) => Math.abs(s.pos.x - c.x) > 6 || Math.abs(s.pos.y - c.y) > 6);
  j.pos = { ...c };
  j.at = { x: c.x + 0.5, y: c.y + 0.5 };
  j.fog.reveal(c.x, c.y, 4);
}

function foe(j: Journey, kind: Threat['kind'], dx: number, dy = 0, state: Threat['state'] = 'roam'): Threat {
  const x = j.at.x + dx;
  const y = j.at.y + dy;
  const t: Threat = { kind, x, y, home: { x, y }, state, timer: 0, tx: x, ty: y };
  j.threats.push(t);
  return t;
}

const has = (events: ExploreEvent[], type: ExploreEvent['type']) => events.some((e) => e.type === type);

describe('the axe', () => {
  it('a full swing does the axe’s damage, knocks back and stuns; the gauge then refills over its time', () => {
    const j = journeyAt('axe', 1);
    clearing(j);
    const wolf = foe(j, 'wolf', 0.8);
    j.fight.fx = 1;
    j.fight.fy = 0;
    const events = swing(j);
    expect(events).toContainEqual({ type: 'hitFoe', kind: 'wolf', damage: 1, full: true, x: wolf.x, y: wolf.y });
    expect(wolf.hp).toBe(COMBAT.hp.wolf! - 1);
    expect(wolf.stun).toBe(COMBAT.stun);
    expect(j.fight.gauge).toBe(0);
    const x0 = wolf.x;
    run(j, 0.2);
    expect(wolf.x - x0).toBeCloseTo(COMBAT.knockback, 1);
    run(j, COMBAT.gaugeTime / 2 - 0.2);
    expect(j.fight.gauge).toBeCloseTo(0.5, 1);
    run(j, COMBAT.gaugeTime / 2 + 0.05);
    expect(j.fight.gauge).toBe(1);
  });

  it('an early swing does half, with no knockback or stun', () => {
    const j = journeyAt('early', 1);
    clearing(j);
    const wolf = foe(j, 'wolf', 0.8);
    j.fight.fx = 1;
    j.fight.fy = 0;
    j.fight.gauge = 0.5;
    expect(swing(j)).toContainEqual(expect.objectContaining({ type: 'hitFoe', damage: COMBAT.early, full: false }));
    expect(wolf.hp).toBe(COMBAT.hp.wolf! - COMBAT.early);
    expect(wolf.stun ?? 0).toBe(0);
    expect(wolf.pt ?? 0).toBe(0);
  });

  it('a swing roots the apprentice for a moment, and the shield stops swinging', () => {
    const j = journeyAt('root', 1);
    clearing(j);
    swing(j);
    expect(swing(j)).toEqual([]); // still rooted
    const x0 = j.at.x;
    run(j, COMBAT.rooted / 2, { x: 1, y: 0 });
    expect(j.at.x).toBe(x0);
    run(j, COMBAT.rooted, { x: 1, y: 0 });
    expect(j.at.x).toBeGreaterThan(x0);
    setShield(j, true);
    expect(swing(j)).toEqual([]);
  });

  it('the smithy makes the axe: 1, 2, then 3 damage', () => {
    expect(journeyAt('smith1', 1).axe).toBe(1);
    expect(journeyAt('smith2', 1, { smithy: 2 }).axe).toBe(2);
    const j = journeyAt('smith3', 1, { smithy: 3 });
    expect(j.axe).toBe(3);
    clearing(j);
    const wolf = foe(j, 'wolf', 0, 0.8);
    expect(has(swing(j), 'beaten')).toBe(true); // a wolf's 3 in one blow
    expect(wolf.state).toBe('out');
    const c = newCampaign('smithy-setup');
    c.buildings.smithy = 2;
    expect(moonSetup(c).smithy).toBe(2);
  });

  it('the swing turns softly onto the nearest foe in its arc, but not behind', () => {
    const j = journeyAt('aim', 1);
    clearing(j);
    j.fight.fx = 1;
    j.fight.fy = 0;
    const side = foe(j, 'wolf', 0.6, 0.6); // 45 degrees off the facing
    const behind = foe(j, 'wolf', -0.8, 0, 'chase');
    behind.cool = 99; // it holds its ground, close by
    const events = swing(j);
    expect(events.filter((e) => e.type === 'hitFoe')).toHaveLength(1);
    expect(side.hp).toBe(COMBAT.hp.wolf! - 1);
    expect(behind.hp).toBeUndefined();
    expect(j.fight.fy).toBeGreaterThan(0.5); // turned towards the one it struck
    // Aimed with the mouse, it swings that way.
    j.threats = [behind];
    run(j, COMBAT.gaugeTime);
    swing(j, { x: j.at.x - 3, y: j.at.y });
    expect(behind.hp).toBe(COMBAT.hp.wolf! - 1);
  });

  it('the axe passes through a wisp, and the eagle flies too high', () => {
    const j = journeyAt('wisp-axe', 1);
    clearing(j);
    j.fight.fx = 1;
    j.fight.fy = 0;
    const wisp = foe(j, 'wisp', 0.7);
    const eagle = foe(j, 'eagle', 0.5);
    expect(swing(j)).toContainEqual(expect.objectContaining({ type: 'swing', hits: 0, through: 1 }));
    expect(wisp.state).toBe('roam');
    expect(hittable(eagle)).toBe(false);
  });

  it('a beaten foe is out until morning, then back whole; a beaten wolf sometimes leaves food', () => {
    const j = journeyAt('beaten', 1);
    clearing(j);
    const wolf = foe(j, 'wolf', 0.8);
    wolf.hp = 1;
    j.fight.fx = 1;
    j.fight.fy = 0;
    const beaten = swing(j).find((e) => e.type === 'beaten');
    expect(beaten).toBeDefined();
    if (beaten?.type === 'beaten') expect(j.pack.food).toBe(beaten.drop === 'food' ? 1 : 0);
    expect(run(j, 3).some((e) => e.type === 'bite' || e.type === 'chased')).toBe(false);
    j.pack.wood = j.pack.food = 1;
    endDay(j, 'camp');
    expect(wolf.state).toBe('roam');
    expect(wolf.hp).toBeUndefined();
  });
});

describe('being hit, and the shield', () => {
  it('a hit knocks back and leaves the apprentice untouchable for a moment', () => {
    const j = journeyAt('inv', 4);
    clearing(j);
    const arrow = (dx: number) => j.shots.push({ kind: 'arrow', x: j.at.x + dx, y: j.at.y, vx: -5, vy: 0, life: 2, by: 0 });
    arrow(0.5);
    arrow(0.6);
    const w = j.warmth;
    const events = run(j, 0.3);
    expect(events.filter((e) => e.type === 'hurt')).toEqual([{ type: 'hurt', kind: 'archer', warmth: THREATS.archer.hit }]);
    expect(j.warmth).toBeGreaterThan(w - 2 * THREATS.archer.hit);
    expect(j.at.x).toBeLessThan(6.5 - COMBAT.hurtKnock + 0.1); // pushed back, away from the arrow
    run(j, COMBAT.invulnerable);
    arrow(0.5);
    expect(has(run(j, 0.3), 'hurt')).toBe(true);
  });

  it('a raised shield breaks an arrow from the front, but not one from behind it', () => {
    const j = journeyAt('shield', 4);
    clearing(j);
    j.shots.push({ kind: 'arrow', x: j.at.x + 2, y: j.at.y, vx: -5, vy: 0, life: 2, by: 0 });
    setShield(j, true); // it turns to face what flies
    expect(j.fight.fx).toBeCloseTo(1);
    const w = j.warmth;
    const events = run(j, 0.6);
    expect(events).toContainEqual({ type: 'block', kind: 'archer' });
    expect(has(events, 'hurt')).toBe(false);
    expect(j.warmth).toBeGreaterThan(w - 3);
    // A wolf closing in from the left holds the shield's face; an arrow from the right gets through.
    setShield(j, false);
    foe(j, 'wolf', -1.5, 0, 'chase').cool = 99;
    setShield(j, true);
    expect(j.fight.fx).toBeCloseTo(-1);
    j.shots.push({ kind: 'arrow', x: j.at.x + 1.2, y: j.at.y, vx: -5, vy: 0, life: 2, by: 0 });
    expect(has(run(j, 0.3), 'hurt')).toBe(true);
  });

  it('the shield slows walking to half', () => {
    const j = journeyAt('slow', 1);
    clearing(j);
    const x0 = j.at.x;
    run(j, 0.5, { x: 1, y: 0 });
    const free = j.at.x - x0;
    setShield(j, true);
    const x1 = j.at.x;
    run(j, 0.5, { x: 1, y: 0 });
    expect(j.at.x - x1).toBeCloseTo(free * COMBAT.shieldSpeed, 1);
  });

  it("a wolf's lunge on a raised shield is parried: the wolf recoils, stunned, and nothing is lost", () => {
    const j = journeyAt('parry', 1);
    clearing(j);
    const wolf = foe(j, 'wolf', 1.2, 0, 'chase');
    setShield(j, true);
    const events = until(j, 'parry', 2);
    expect(events).toContainEqual({ type: 'parry', kind: 'wolf' });
    expect(has(events, 'hurt')).toBe(false);
    expect(wolf.stun).toBeGreaterThan(0.5);
    expect(j.maxWarmth).toBe(100);
  });

  it('without the shield the lunge bites: 15 warmth, and the wound', () => {
    const j = journeyAt('lunge', 1);
    clearing(j);
    foe(j, 'wolf', 1.2, 0, 'chase');
    const events = until(j, 'bite', 2);
    expect(events).toContainEqual({ type: 'tell', kind: 'wolf', x: expect.any(Number), y: expect.any(Number) });
    expect(events).toContainEqual({ type: 'hurt', kind: 'wolf', warmth: THREATS.wolf.bite });
    expect(j.maxWarmth).toBe(100 - THREATS.wolf.bite);
  });

  it("the bear's charge on a raised shield: Otso is stunned, but still pushes you back", () => {
    const j = journeyAt('bear-parry', 7);
    clearing(j);
    const bear = foe(j, 'bear', 1, 0, 'chase');
    setShield(j, true);
    const x0 = j.at.x;
    const events = until(j, 'parry', 3);
    expect(events).toContainEqual({ type: 'parry', kind: 'bear' });
    expect(has(events, 'maul')).toBe(false);
    expect(bear.stun).toBeGreaterThan(0.5);
    run(j, 0.2);
    expect(j.at.x).toBeLessThan(x0 - 0.5);
  });

  it("a bear's maul costs 30 warmth; the bear takes 6 blows", () => {
    const j = journeyAt('maul', 7);
    clearing(j);
    const bear = foe(j, 'bear', 1, 0, 'chase');
    expect(until(j, 'maul', 3)).toContainEqual({ type: 'hurt', kind: 'bear', warmth: THREATS.bear.maul });
    expect(hpLeft(bear)).toBe(6);
  });
});

const hpLeft = (t: Threat) => t.hp ?? COMBAT.hp[t.kind]!;

describe('each foe and its stake', () => {
  it("the näkki can be struck only while risen: it dives and drops a fish, and its grab doesn't come", () => {
    const j = journeyAt('nakki-axe', 4);
    clearing(j);
    const lake = { x: j.pos.x + 1, y: j.pos.y };
    j.map.terrain.set(lake.x, lake.y, Terrain.Lake);
    const n = foe(j, 'nakki', 1);
    expect(hittable(n)).toBe(false);
    run(j, 0.1);
    expect(n.state).toBe('rise');
    const events = swing(j, { x: lake.x + 0.5, y: lake.y + 0.5 });
    expect(events).toContainEqual({ type: 'dive', fish: true });
    expect(j.pack.food).toBe(1);
    expect(n.state).toBe('out');
    expect(n.hp).toBe(COMBAT.hp.nakki! - 1);
    expect(has(run(j, THREATS.nakki.rise), 'grab')).toBe(false);
  });

  it('the para rustles, darts, steals one thing and runs; struck before it escapes, it drops it', () => {
    const j = journeyAt('para', 1);
    clearing(j);
    j.pack.wood = 2;
    const para = foe(j, 'para', 2);
    const events = until(j, 'steal', 4);
    expect(events).toContainEqual({ type: 'tell', kind: 'para', x: expect.any(Number), y: expect.any(Number) });
    expect(events).toContainEqual({ type: 'steal', item: 'wood' });
    expect(j.pack.wood).toBe(1);
    expect(para.carry).toBe('wood');
    expect(para.state).toBe('flee');
    run(j, 0.1);
    const hit = swing(j, para);
    expect(hit).toContainEqual({ type: 'beaten', kind: 'para', drop: null });
    expect(hit).toContainEqual({ type: 'recover', item: 'wood', kept: true });
    expect(j.pack.wood).toBe(2);
  });

  it('a para that gets away keeps what it stole', () => {
    const j = journeyAt('para-gone', 1);
    clearing(j);
    j.pack.food = 1;
    const para = foe(j, 'para', 2);
    until(j, 'steal', 4);
    expect(until(j, 'escape', THREATS.para.escape + 1)).toContainEqual({ type: 'escape', item: 'food' });
    expect(para.state).toBe('out');
    expect(j.pack.food).toBe(0);
  });

  it('a para ignores an empty pack, and a raised shield bumps it away', () => {
    const j = journeyAt('para-shield', 1);
    clearing(j);
    foe(j, 'para', 2);
    expect(has(run(j, 2), 'tell')).toBe(false);
    j.pack.honey = 1;
    setShield(j, true);
    const events = until(j, 'block', 4);
    expect(events).toContainEqual({ type: 'block', kind: 'para' });
    expect(has(events, 'steal')).toBe(false);
    expect(j.pack.honey).toBe(1);
  });

  it('the bone archer draws (the tell), then shoots: 10 warmth; a blow while it draws breaks the shot', () => {
    const j = journeyAt('archer', 4);
    clearing(j);
    const archer = foe(j, 'archer', 3.5);
    const first = run(j, 0.1);
    expect(first).toContainEqual({ type: 'tell', kind: 'archer', x: expect.any(Number), y: expect.any(Number) });
    expect(archer.state).toBe('aim');
    const events = until(j, 'hurt', 3);
    expect(events).toContainEqual({ type: 'shot', kind: 'arrow' });
    expect(events).toContainEqual({ type: 'hurt', kind: 'archer', warmth: THREATS.archer.hit });

    const k = journeyAt('archer-break', 4);
    clearing(k);
    const near = foe(k, 'archer', 0.9);
    run(k, 0.1);
    expect(near.state).toBe('aim');
    swing(k, near);
    expect(near.state).toBe('roam');
    expect(near.hp).toBe(1);
    expect(has(run(k, 1.2), 'shot')).toBe(false);
  });

  it("the sorcerer's spell binds the newest word; beating him frees it", () => {
    const j = journeyAt('sorcerer', 7, { words: ['Frost', 'Storm'] });
    clearing(j);
    const s = foe(j, 'sorcerer', 3);
    const events = until(j, 'bind', 5);
    expect(events).toContainEqual({ type: 'tell', kind: 'sorcerer', x: expect.any(Number), y: expect.any(Number) });
    expect(events).toContainEqual({ type: 'bind', word: 'Storm' });
    expect(j.words).toEqual(['Frost']);
    expect(j.bound).toEqual([{ word: 'Storm', by: 0 }]);
    s.x = j.at.x + 0.8;
    s.y = j.at.y;
    s.hp = 1;
    j.fight.gauge = 1;
    j.fight.rooted = 0;
    const hit = swing(j, s);
    expect(hit).toContainEqual({ type: 'unbind', words: ['Storm'] });
    expect(j.words).toEqual(['Frost', 'Storm']);
    expect(j.bound).toEqual([]);
  });

  it("a word still bound comes back once the moon's duel is over", () => {
    const j = journeyAt('bound', 7, { words: ['Frost'] });
    clearing(j);
    foe(j, 'sorcerer', 3);
    until(j, 'bind', 5);
    expect(j.words).toEqual([]);
    expect(restoreAfterDuel(j).words).toEqual(['Frost']);
    expect(j.words).toEqual(['Frost']);
  });

  it('a hit during the chant breaks it', () => {
    const j = journeyAt('chant', 7, { words: ['Frost'] });
    clearing(j);
    const s = foe(j, 'sorcerer', 0.9);
    run(j, 0.1);
    expect(s.state).toBe('chant');
    swing(j, s);
    expect(s.state).toBe('roam');
    expect(has(run(j, 2), 'shot')).toBe(false);
  });
});

describe("the eagle's eyrie", () => {
  const gearSetup = (): Partial<MoonSetup> => ({ gear: { 'bog-iron-axe': 2 }, worn: { weapon: 'bog-iron-axe', garment: null, charm: null } });

  it('with an empty pack, the eagle takes a worn piece to its eyrie; searching the eyrie takes it back', () => {
    const j = journeyAt('eyrie', 7, gearSetup());
    clearing(j);
    foe(j, 'eagle', -0.5).tx = j.at.x + 10;
    const events = run(j, 0.2);
    const e = events.find((x) => x.type === 'eyrie');
    expect(e).toMatchObject({ type: 'eyrie', gear: 'bog-iron-axe' });
    expect(j.worn!.weapon).toBeNull();
    expect(j.gear!['bog-iron-axe']).toBeUndefined();
    const site = j.map.sites.find((s) => s.kind === 'eyrie')!;
    expect(site).toBeDefined();
    expect(Math.hypot(site.pos.x - j.pos.x, site.pos.y - j.pos.y)).toBeGreaterThanOrEqual(THREATS.eagle.eyrieNear);
    j.pos = { ...site.pos };
    j.at = { x: site.pos.x + 0.5, y: site.pos.y + 0.5 };
    doAction(j, 'search');
    expect(j.gear!['bog-iron-axe']).toBe(2);
    expect(j.worn!.weapon).toBe('bog-iron-axe');
    expect(j.eyrie).toEqual([]);
  });

  it("a piece left in the eyrie comes back after the moon's duel", () => {
    const j = journeyAt('eyrie-left', 7, gearSetup());
    clearing(j);
    foe(j, 'eagle', -0.5).tx = j.at.x + 10;
    run(j, 0.2);
    expect(restoreAfterDuel(j).gear).toEqual(['bog-iron-axe']);
    expect(j.gear!['bog-iron-axe']).toBe(2);
    expect(j.worn!.weapon).toBe('bog-iron-axe');
  });

  it("a raised shield turns the eagle's strike", () => {
    const j = journeyAt('eagle-shield', 7, gearSetup());
    clearing(j);
    j.pack.copper = 1;
    foe(j, 'eagle', -0.5).tx = j.at.x + 10;
    setShield(j, true);
    const events = run(j, 0.2);
    expect(events).toContainEqual({ type: 'block', kind: 'eagle' });
    expect(has(events, 'snatch') || has(events, 'eyrie')).toBe(false);
    expect(j.pack.copper).toBe(1);
  });
});

describe('the lands and the village', () => {
  it('nothing spawns within 3 tiles of a fire or a sauna', () => {
    for (const moon of [1, 4, 7])
      for (const seed of ['s1', 's2', 's3']) {
        const { journey: j } = newJourney(seed, undefined, { moon, home: emptyStock(), words: [], packBonus: 0, skis: false, lookout: 0, origin: [], quests: [] });
        const fires = j.map.sites.filter((s) => s.kind === 'fire' || s.kind === 'sauna');
        for (const t of j.threats.filter((x) => x.kind !== 'eagle'))
          for (const f of fires) expect(Math.hypot(t.home.x - 0.5 - f.pos.x, t.home.y - 0.5 - f.pos.y)).toBeGreaterThanOrEqual(THREATS.spawnClear);
      }
  });

  it("fell skis (the ski-maker's third level) halve the fell sides' extra cold", () => {
    expect(BUILDINGS.find((b) => b.id === 'skis')!.levels[2]!.text).toMatch(/Fell skis/);
    const c = newCampaign('fell-skis');
    c.buildings.skis = 3;
    const setup = moonSetup(c);
    expect(setup.fellSkis).toBe(true);
    expect(setup.packBonus).toBe(3); // the sledge only: no more "carry 3 more again"
    const plain = journeyAt('hill', 7);
    const skied = journeyAt('hill', 7, { fellSkis: true });
    expect(drainAt(plain, Terrain.Hill)).toBe(DRAIN[Terrain.Hill]);
    expect(drainAt(skied, Terrain.Hill)).toBeCloseTo((DRAIN[Terrain.Hill] + DRAIN[Terrain.Snow]) / 2);
    expect(drainAt(skied, Terrain.Snow)).toBe(DRAIN[Terrain.Snow]);
    clearing(skied, Terrain.Hill);
    run(skied, 2);
    expect(skied.warmth).toBeCloseTo(100 - 2 * drainAt(skied, Terrain.Hill), 0);
  });

  it("the fells' finds are their own", () => {
    expect(findsOf('fells', { x: 3, y: 3 })).toBe(FELL_FINDS);
  });
});
