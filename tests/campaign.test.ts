import { describe, expect, it } from 'vitest';
import { cardById, CHALLENGERS, HERO, STARTING_DECK } from '../src/game/data/cards';
import { GROWTH } from '../src/game/data/progress';
import {
  build,
  canLearn,
  challengerOf,
  duelInput,
  feast,
  finishMoon,
  firstTime,
  heroMods,
  learn,
  levelOf,
  moonSetup,
  newCampaign,
  talentPoints,
  vitality,
} from '../src/game/systems/campaign';
import { effectAmount, endRound, foeAttackAmount, playCard, startDuel } from '../src/game/systems/duel';
import { HIILLOS_VERSES } from '../src/game/data/story';
import { doAction, newJourney, type Journey } from '../src/game/systems/journey';

/** Stand on the moon's ember site and take its verse. */
function takeEmber(j: Journey): ReturnType<typeof doAction> {
  const ember = j.map.sites.find((s) => s.kind === 'ember')!;
  j.pos = { ...ember.pos };
  j.at = { x: ember.pos.x + 0.5, y: ember.pos.y + 0.5 };
  return doAction(j, 'search');
}

describe('campaign', () => {
  it("an ember site each moon gives a verse of Hiillos's origin, with a bonus for good", () => {
    const c = newCampaign('ember');
    const base = vitality(c);
    const { journey: j } = newJourney(c.seed, undefined, moonSetup(c));
    const msgs = takeEmber(j);
    expect(msgs[0]!.tone).toBe('story');
    expect(msgs[0]!.text).toContain(HIILLOS_VERSES[0]!.lines[0]!);
    expect(c.origin).toEqual([HIILLOS_VERSES[0]!.id]); // shared with the campaign
    expect(vitality(c)).toBe(base + HIILLOS_VERSES[0]!.vitality!);
    c.moon = 2;
    takeEmber(newJourney(c.seed, undefined, moonSetup(c)).journey);
    expect(heroMods(c).firstBreath).toBe(1);
    c.moon = 3;
    takeEmber(newJourney(c.seed, undefined, moonSetup(c)).journey);
    expect(c.origin).toHaveLength(HIILLOS_VERSES.length);
    c.moon = 4;
    const after = newJourney(c.seed, undefined, moonSetup(c)).journey;
    expect(after.map.sites.some((s) => s.kind === 'ember')).toBe(false); // none left to find for now
  });

  it('small finds tell a little and give a little', () => {
    const { journey: j } = newJourney('finds');
    const finds = j.map.sites.filter((s) => s.kind === 'find');
    expect(finds.length).toBeGreaterThanOrEqual(4);
    let gained = 0;
    for (const f of finds) {
      j.pos = { ...f.pos };
      j.pack = { wood: 0, food: 0, iron: 0, honey: 0 };
      j.warmth = 50;
      const [msg] = doAction(j, 'search');
      expect(msg!.tone).toBe('good');
      gained += j.pack.wood + j.pack.food + j.pack.iron + j.pack.honey + (j.warmth > 50 ? 1 : 0);
      expect(f.searched).toBe(true);
    }
    expect(gained).toBeGreaterThan(0);
  });

  it('draws Act I challengers in a seeded order, and honours a chosen first one', () => {
    const a = newCampaign('order');
    expect([...a.challengers].sort()).toEqual(CHALLENGERS.map((c) => c.id).sort());
    expect(newCampaign('order').challengers).toEqual(a.challengers);
    const b = newCampaign('order', 'hiisi-elk');
    expect(challengerOf(b).id).toBe('hiisi-elk');
    b.moon = 2;
    expect(challengerOf(b).id).not.toBe('hiisi-elk');
  });

  it('builds with materials from the storehouse, one level at a time', () => {
    const c = newCampaign('build');
    expect(c.buildings.smithy).toBe(1);
    expect(build(c, 'skis')).toBe(false); // nothing in the storehouse
    c.home.wood = 7;
    c.home.iron = 2;
    expect(build(c, 'skis')).toBe(true);
    expect(c.home.wood).toBe(4);
    expect(build(c, 'skis')).toBe(true);
    expect(c.buildings.skis).toBe(2);
    expect(build(c, 'skis')).toBe(false); // top level
    const setup = moonSetup(c);
    expect(setup.skis).toBe(true);
    expect(setup.packBonus).toBe(3);
  });

  it('the storehouse and words carry into the next moon, which places new lore', () => {
    const c = newCampaign('carry');
    const one = newJourney(c.seed, undefined, moonSetup(c)).journey;
    one.home.wood = 5;
    one.words.push('Fire');
    finishMoon(c, 'won');
    const two = newJourney(c.seed, challengerOf(c).id, moonSetup(c)).journey;
    expect(two.moon).toBe(2);
    expect(two.home.wood).toBe(5);
    expect(two.words).toEqual(['Fire']);
    expect(two.map.terrain.get(5, 5)).toBe(one.map.terrain.get(5, 5)); // the same land
    const cairns = (j: typeof one) => j.map.sites.filter((s) => s.kind === 'cairn').map((s) => `${s.pos.x},${s.pos.y}`);
    expect(cairns(two)).not.toEqual(cairns(one));
  });

  it('feasting turns food into XP, and levels give talent points', () => {
    const c = newCampaign('feast');
    c.home.food = 12;
    let levels = 0;
    for (let i = 0; i < 10; i++) levels += feast(c, 'food') ?? 0;
    expect(levels).toBe(1);
    expect(levelOf(c.hiillos.xp)).toBe(2);
    expect(talentPoints(c.hiillos)).toBe(1);
    expect(feast(c, 'honey')).toBeNull(); // no honey
  });

  it('talents need a point and the tier above them', () => {
    const c = newCampaign('talents');
    expect(canLearn(c, 'tough-hide')).toBe(false); // no points
    c.hiillos.xp = GROWTH.levels[2]!; // level 3: two points
    expect(canLearn(c, 'heavy-hands')).toBe(false); // needs Tough Hide first
    expect(learn(c, 'tough-hide')).toBe(true);
    expect(learn(c, 'heavy-hands')).toBe(true);
    expect(talentPoints(c.hiillos)).toBe(0);
    expect(vitality(c)).toBe(HERO.vitality + 10);
    expect(heroMods(c).strikeBonus).toBe(1);
  });

  it('a lost duel wounds Hiillos unless the village has a sauna, and the moon moves on', () => {
    const c = newCampaign('wound');
    const lines = finishMoon(c, 'lost');
    expect(c.moon).toBe(2);
    expect(c.hiillos.wounded).toBe(true);
    expect(vitality(c)).toBe(HERO.vitality - GROWTH.wound);
    expect(lines.join(' ')).toContain('wounded');
    c.home.wood = 4;
    build(c, 'sauna');
    expect(c.hiillos.wounded).toBe(false);
    expect(c.hiillos.xp).toBe(GROWTH.lossXp);
  });

  it('challengers grow stronger with the moons', () => {
    const c = newCampaign('scale');
    expect(duelInput(c, STARTING_DECK, 0).challenger.vitality).toBe(challengerOf(c).vitality);
    c.moon = 2;
    expect(duelInput(c, STARTING_DECK, 0).challenger.vitality).toBe(Math.round(challengerOf(c).vitality * (1 + GROWTH.moonScale)));
  });
});

describe('duel with talents', () => {
  const wolves = CHALLENGERS.find((c) => c.id === 'wolves')!;

  it('modifiers change what cards do', () => {
    const { state } = startDuel(
      { challenger: wolves, deck: STARTING_DECK, vitality: 50, fragments: 2, mods: { strikeBonus: 2, ironBonus: 3, verseMult: 1.3, originBonus: 3, healBonus: 3 } },
      'mods',
    );
    const amount = (id: string) => effectAmount(state, cardById(id), cardById(id).effects[0]!);
    expect(amount('strike')).toBe(8);
    expect(amount('iron-spear')).toBe(13);
    expect(amount('iron-shield')).toBe(17);
    expect(amount('frost-spear')).toBe(Math.round((13 + 3) * 1.3));
    expect(amount('origin')).toBe((9 + 3) * 2);
    expect(amount('trail-bread')).toBe(8);
  });

  it('Deep Breath adds breath on the first round only, and Soothing Tune heals each round', () => {
    const { state } = startDuel({ challenger: wolves, deck: STARTING_DECK, vitality: 50, fragments: 0, mods: { firstBreath: 1, regen: 2 } }, 'breath');
    expect(state.hero.breath).toBe(HERO.breath + 1);
    state.hero.hp = 30;
    state.foe.intent = { id: 'wait', name: 'Wait', weight: 0, effects: [] };
    endRound(state);
    expect(state.hero.breath).toBe(HERO.breath);
    expect(state.hero.hp).toBe(32);
  });

  it('Lull halves the first attack only', () => {
    const { state } = startDuel({ challenger: wolves, deck: STARTING_DECK, vitality: 50, fragments: 0, mods: { lull: true } }, 'lull');
    expect(foeAttackAmount(state, 10)).toBe(5);
    state.foe.intent = wolves.moves[0]!; // Bite
    while (state.hand.length && playCard(state, 0).length) {
      /* play what we can */
    }
    endRound(state);
    expect(state.foeHasAttacked).toBe(true);
    expect(foeAttackAmount(state, 10)).toBe(10);
  });
});

describe('hints', () => {
  it('each hint is shown once per campaign, across moons', () => {
    const c = newCampaign('hints');
    expect(firstTime(c, 'wolf')).toBe(true);
    expect(firstTime(c, 'wolf')).toBe(false);
    finishMoon(c, 'won');
    expect(firstTime(c, 'wolf')).toBe(false);
  });
});
