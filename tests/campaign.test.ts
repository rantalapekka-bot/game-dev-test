import { describe, expect, it } from 'vitest';
import { cardById, CHALLENGERS, challengerById, HERO, STARTING_DECK, WORDS } from '../src/game/data/cards';
import { GROWTH, SMITHY_FIRE } from '../src/game/data/progress';
import {
  build,
  canLearn,
  challengerOf,
  duelInput,
  fallen,
  feast,
  finishMoon,
  firstTime,
  heroMods,
  learn,
  learnSongs,
  levelOf,
  moonSetup,
  newCampaign,
  talentPoints,
  vitality,
} from '../src/game/systems/campaign';
import { effectAmount, endRound, foeAttackAmount, playCard, startDuel } from '../src/game/systems/duel';
import { EAST_FINDS, FINDS, HIILLOS_VERSES } from '../src/game/data/story';
import { MAP_SIZE } from '../src/game/world/mapgen';
import { doAction, JOURNEY, newJourney, type Journey } from '../src/game/systems/journey';

/** Stand on the moon's ember site and take its verse. */
function takeEmber(j: Journey): ReturnType<typeof doAction> {
  const ember = j.map.sites.find((s) => s.kind === 'ember')!;
  j.pos = { ...ember.pos };
  j.at = { x: ember.pos.x + 0.5, y: ember.pos.y + 0.5 };
  return doAction(j, 'search');
}

describe('campaign', () => {
  it('the bigger forge makes fire cards hit harder', () => {
    // The v0.7 playtest: "upgrading the workshop doesn't seem to help fire spells".
    const c = newCampaign('fire');
    expect(heroMods(c).fireBonus).toBe(0);
    c.buildings.smithy = 2;
    expect(heroMods(c).fireBonus).toBe(SMITHY_FIRE);
    const { state: st } = startDuel(duelInput(c, [...STARTING_DECK], 0), 'fire');
    const torch = cardById('torch');
    expect(effectAmount(st, torch, torch.effects[0]!)).toBe(4 + SMITHY_FIRE);
    const spear = cardById('iron-spear');
    expect(effectAmount(st, spear, spear.effects[0]!)).toBe(10);
  });

  it('runestones teach old songs when they hold no new word, for XP at the moon end', () => {
    // The v0.7 playtest: the last word came on day 3, and the stones were worthless after that.
    const c = newCampaign('songs');
    c.words.push(...WORDS);
    const { journey: j } = newJourney(c.seed, undefined, moonSetup(c));
    const stone = j.map.sites.find((s) => s.kind === 'runestone')!;
    j.pos = { ...stone.pos };
    const [msg] = doAction(j, 'search');
    expect(msg!.text).toContain('old song');
    expect(j.songs).toBe(1);
    const xp = c.hiillos.xp;
    learnSongs(c, j.songs);
    expect(c.hiillos.xp).toBe(xp + JOURNEY.runeXp);
  });

  it('the elder reads each moon in the bonfire and remembers the last duel', () => {
    const c = newCampaign('elder');
    const first = newJourney(c.seed, undefined, moonSetup(c)).messages[0]!;
    expect(first.speaker).toBe('elder');
    expect(first.quote).toContain(`${JOURNEY.days} days`);
    expect(first.note).not.toContain('map');
    finishMoon(c, 'won');
    expect(newJourney(c.seed, undefined, moonSetup(c)).messages[0]!.text).toContain('sang half the night');
  });

  it("an ember site each moon gives a verse of Hiillos's origin, with a bonus for good", () => {
    const c = newCampaign('ember');
    const base = vitality(c);
    const { journey: j } = newJourney(c.seed, undefined, moonSetup(c));
    const msgs = takeEmber(j);
    expect(msgs[0]!.tone).toBe('story');
    expect(msgs[0]!.quote).toContain(HIILLOS_VERSES[0]!.lines[0]!);
    expect(c.origin).toEqual([HIILLOS_VERSES[0]!.id]); // shared with the campaign
    expect(vitality(c)).toBe(base + HIILLOS_VERSES[0]!.vitality!);
    c.moon = 2;
    takeEmber(newJourney(c.seed, undefined, moonSetup(c)).journey);
    expect(heroMods(c).firstBreath).toBe(1);
    // One a moon, in order: Act I's three, then Act II's.
    for (let moon = 3; moon <= 6; moon++) {
      c.moon = moon;
      takeEmber(newJourney(c.seed, undefined, moonSetup(c)).journey);
    }
    expect(c.origin).toEqual(HIILLOS_VERSES.map((v) => v.id));
    expect(HIILLOS_VERSES.slice(3).every((v) => v.act === 2)).toBe(true);
    c.moon = 7;
    const after = newJourney(c.seed, undefined, moonSetup(c)).journey;
    expect(after.map.sites.some((s) => s.kind === 'ember')).toBe(false); // none left to find for now
  });

  it('small finds tell a little and are worth a detour', () => {
    const { journey: j } = newJourney('finds');
    const finds = j.map.sites.filter((s) => s.kind === 'find');
    expect(finds.length).toBeGreaterThanOrEqual(4);
    for (const f of finds) {
      j.pos = { ...f.pos };
      j.pack = { wood: 0, food: 0, iron: 0, honey: 0, copper: 0 };
      j.warmth = 50;
      const [msg] = doAction(j, 'search');
      expect(msg!.tone).toBe('good');
      const items = j.pack.wood + j.pack.food + j.pack.iron + j.pack.honey;
      // The v0.7 playtest: "usually one item". Now at least two, or full warmth.
      expect(items >= 2 || j.warmth === j.maxWarmth).toBe(true);
      if (items) expect(msg!.text).toMatch(/\(\+\d/);
      expect(f.searched).toBe(true);
    }
  });

  it('out east, where the dark stood at first, the finds tell of the way to Tuonela', () => {
    const c = newCampaign('east-finds');
    for (let i = 0; i < 3; i++) finishMoon(c, 'won');
    const { journey: j } = newJourney(c.seed, undefined, moonSetup(c));
    const east = j.map.sites.filter((s) => s.kind === 'find' && s.pos.x >= MAP_SIZE.open);
    const west = j.map.sites.filter((s) => s.kind === 'find' && s.pos.x < MAP_SIZE.open);
    expect(east.length).toBeGreaterThan(0);
    const said = (sites: typeof east) =>
      sites.flatMap((f) => {
        j.pos = { ...f.pos };
        j.pack = { wood: 0, food: 0, iron: 0, honey: 0, copper: 0 };
        return doAction(j, 'search').map((m) => m.text);
      });
    const from = (texts: string[], pool: readonly { text: string }[]) => texts.filter((t) => pool.some((f) => t.startsWith(f.text))).length;
    const e = said(east);
    const w = said(west);
    expect(from(e, EAST_FINDS)).toBeGreaterThan(0);
    expect(from(e, FINDS)).toBe(0);
    expect(from(w, EAST_FINDS)).toBe(0);
  });

  it('draws three challengers from each act\'s pool of six, in a seeded order, and honours a chosen first one', () => {
    const a = newCampaign('order');
    expect(a.challengers).toHaveLength(6);
    expect(new Set(a.challengers).size).toBe(6);
    a.challengers.forEach((id, i) => expect(challengerById(id).act).toBe(i < 3 ? 1 : 2));
    expect(newCampaign('order').challengers).toEqual(a.challengers);
    // Different campaigns meet different challengers.
    const seen = new Set(Array.from({ length: 20 }, (_, i) => newCampaign(`pool${i}`).challengers).flat());
    expect(seen.size).toBe(CHALLENGERS.length);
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

  it('a lost duel ends the campaign; a won one moves on, and the sauna steams Hiillos for every duel', () => {
    const lost = newCampaign('fall');
    expect(finishMoon(lost, 'lost')).toEqual([]);
    expect(fallen(lost)).toBe(true);
    expect(lost.moon).toBe(1);
    const c = newCampaign('win');
    expect(finishMoon(c, 'won').join(' ')).toContain(`${GROWTH.winXp} XP`);
    expect(fallen(c)).toBe(false);
    expect(c.moon).toBe(2);
    c.home.wood = 4;
    build(c, 'sauna');
    expect(vitality(c)).toBe(HERO.vitality + GROWTH.saunaVitality);
  });

  it('Joukahainen, beaten, trades a word', () => {
    const c = newCampaign('jouka', 'joukahainen');
    c.moon = 4;
    expect(challengerOf(c).id).toBe('joukahainen');
    const lines = finishMoon(c, 'won');
    expect(c.words).toHaveLength(1);
    expect(lines.join(' ')).toContain(c.words[0]!);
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
