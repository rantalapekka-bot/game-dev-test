import { describe, expect, it } from 'vitest';
import { cardById, challengerById, HERO, STARTING_DECK } from '../src/game/data/cards';
import { HIILLOS_VERSES } from '../src/game/data/story';
import { heroMods, newCampaign, vitality } from '../src/game/systems/campaign';
import { cardCost, endRound, FROST_STING, playCard, simulateDuel, startDuel, type DuelInput, type HeroMods } from '../src/game/systems/duel';

/** Act III's ember verses give new kinds of bonus (the human, 2026-12-07), not Acts I-II's repeats. */
const input = (deck: string[], mods: Partial<HeroMods> = {}, over: Partial<DuelInput> = {}): DuelInput => ({
  challenger: challengerById('wolves'),
  deck,
  vitality: HERO.vitality,
  fragments: 0,
  mods,
  ...over,
});

describe("Act III's ember verses", () => {
  it('are found in the campaign and add up in heroMods, with no vitality', () => {
    const c = newCampaign('embers');
    const before = vitality(c);
    expect(heroMods(c)).toMatchObject({ keepBlock: 0, freeVerses: 0, answerHeal: 0 });
    c.origin = ['mountain', 'mother', 'calling'];
    expect(heroMods(c)).toMatchObject({ keepBlock: 5, freeVerses: 1, answerHeal: 6 });
    expect(vitality(c)).toBe(before);
    for (const v of HIILLOS_VERSES.filter((x) => x.act === 3)) expect(Object.keys(v.mods ?? {}), v.id).toHaveLength(1);
  });

  it('the mountain: up to 5 of the block lasts into the next round', () => {
    for (const [mods, kept] of [[{ keepBlock: 5 }, 5], [{}, 0]] as const) {
      const { state } = startDuel(input(Array(9).fill('stone-skin'), mods), 'm');
      state.foe.stunned = true; // the foe does nothing, so all 15 block is left at the round's end
      playCard(state, 0);
      expect(state.hero.block).toBe(15);
      const events = endRound(state);
      expect(state.hero.block).toBe(kept);
      expect(events.some((e) => e.type === 'block' && e.target === 'hero' && e.amount === kept)).toBe(kept > 0);
    }
    // Less than the cap is kept whole.
    const { state } = startDuel(input(Array(9).fill('guard'), { keepBlock: 5 }), 'm');
    state.foe.stunned = true;
    state.hero.block = 3;
    endRound(state);
    expect(state.hero.block).toBe(3);
  });

  it('the dawn: the first verse of each duel costs no breath, and only verses', () => {
    const { state } = startDuel(input(Array(9).fill('dawn-song'), { freeVerses: 1 }), 'd');
    expect(cardCost(state, cardById('dawn-song'))).toBe(0);
    expect(cardCost(state, cardById('strike'))).toBe(1);
    playCard(state, 0);
    expect(state.hero.breath).toBe(HERO.breath);
    expect(cardCost(state, cardById('dawn-song'))).toBe(2);
    playCard(state, 0);
    expect(state.hero.breath).toBe(HERO.breath - 2);
    // A crafted card first doesn't use it up.
    const mixed = startDuel(input([...Array(5).fill('dawn-song'), ...Array(5).fill('strike')], { freeVerses: 1 }), 'd2').state;
    mixed.hand = ['strike', 'dawn-song'];
    playCard(mixed, 0);
    expect(cardCost(mixed, cardById('dawn-song'))).toBe(0);
    // Mocked by Joukahainen, the free verse is still free.
    mixed.hero.muted = true;
    expect(cardCost(mixed, cardById('dawn-song'))).toBe(0);
  });

  it('the calling: once a duel, at half vitality or less, Hiillos heals (here 10)', () => {
    // Frost bites while the word Frost is unknown: a sure, exact hurt to test with.
    const run = (mods: Partial<HeroMods>) => {
      const { state } = startDuel(input(Array(9).fill('snow-wall'), mods), 'c');
      state.hero.hp = 26;
      const events = playCard(state, 0);
      const first = state.hero.hp;
      state.hero.hp = 20;
      playCard(state, 0);
      return { first, second: state.hero.hp, events };
    };
    const off = run({});
    expect(off.first).toBe(26 - FROST_STING);
    const on = run({ answerHeal: 10 });
    expect(on.first).toBe(26 - FROST_STING + 10);
    expect(on.events.some((e) => e.type === 'heal' && e.target === 'hero' && e.amount === 10)).toBe(true);
    expect(on.second).toBe(20 - FROST_STING); // spent: only once a duel
  });

  it('does not heal above half, or a fallen Hiillos', () => {
    const { state } = startDuel(input(Array(9).fill('snow-wall'), { answerHeal: 10 }), 'c');
    state.hero.hp = 28;
    playCard(state, 0);
    expect(state.hero.hp).toBe(26);
    expect(state.answered).toBe(false);
    const dying = startDuel(input(Array(9).fill('snow-wall'), { answerHeal: 10 }), 'c').state;
    dying.hero.hp = FROST_STING;
    playCard(dying, 0);
    expect(dying.outcome).toBe('lost');
    expect(dying.hero.hp).toBe(0);
  });

  it('duels with all three still end, the same way for a seed', () => {
    const mods = { keepBlock: 5, freeVerses: 1, answerHeal: 10 };
    const deck = [...STARTING_DECK, 'stone-skin', 'dawn-song', 'mending-song'];
    for (let i = 0; i < 20; i++) {
      const a = simulateDuel(input(deck, mods, { challenger: challengerById('otso') }), `e${i}`);
      const b = simulateDuel(input(deck, mods, { challenger: challengerById('otso') }), `e${i}`);
      expect(a.outcome).not.toBe('ongoing');
      expect([a.outcome, a.round, a.hero.hp]).toEqual([b.outcome, b.round, b.hero.hp]);
    }
  });
});
