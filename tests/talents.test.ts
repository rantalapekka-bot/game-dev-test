import { describe, expect, it } from 'vitest';
import { FontMetrics } from '../src/engine/font';
import { challengerById, HERO, STARTING_DECK, type ChallengerDef } from '../src/game/data/cards';
import { BRANCHES, CAPSTONE, GROWTH, TALENTS } from '../src/game/data/progress';
import { loadCampaign, saveCampaign } from '../src/game/save';
import { TALENT_GRID } from '../src/game/scenes/hiillosPanel';
import { canLearn, heroMods, learn, levelOf, MAX_LEVEL, newCampaign, TALENT_POINTS, talentPoints } from '../src/game/systems/campaign';
import { endRound, playCard, simulateDuel, startDuel, type DuelInput, type HeroMods } from '../src/game/systems/duel';

const input = (deck: string[], mods: Partial<HeroMods> = {}, over: Partial<DuelInput> = {}): DuelInput => ({
  challenger: challengerById('wolves'),
  deck,
  vitality: HERO.vitality,
  fragments: 0,
  mods,
  ...over,
});

/** A challenger that only ever bites twice for `amount`, so a duel's numbers are exact. */
const biter = (amount: number): ChallengerDef => ({
  ...challengerById('wolves'),
  vitality: 200,
  weaknesses: [],
  resists: [],
  moves: [
    { id: 'bite', name: 'Bite', weight: 1, effects: [{ kind: 'attack', amount, hits: 2 }] },
    { id: 'bite2', name: 'Bite', weight: 1, effects: [{ kind: 'attack', amount, hits: 2 }] },
  ],
});

/** In-memory storage for the save tests. */
function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('the talent tree (four tiers since the v0.10 playtest)', () => {
  it('has four tiers in each branch, and fewer points than talents', () => {
    for (const b of BRANCHES) expect(TALENTS.filter((t) => t.branch === b.id).map((t) => t.tier).sort()).toEqual([1, 2, 3, 4]);
    expect(TALENTS).toHaveLength(12);
    expect(TALENT_POINTS).toBe(9);
    expect(MAX_LEVEL).toBe(10);
    expect(levelOf(1e6)).toBe(MAX_LEVEL);
  });

  it("keeps Act I's levels and puts the top level near the finale for the playtest's run", () => {
    expect(GROWTH.levels.slice(0, 6)).toEqual([0, 10, 25, 45, 70, 100]);
    for (let i = 1; i < GROWTH.levels.length - 1; i++) expect(GROWTH.levels[i + 1]! - GROWTH.levels[i]!).toBeGreaterThanOrEqual(GROWTH.levels[i]! - GROWTH.levels[i - 1]!);
    // The human's run: XP at the start of moons 4 to 9, then the Last Night.
    const levels = [105, 156, 183, 228, 273, 318, 370].map(levelOf);
    expect(levels).toEqual([6, 7, 7, 8, 9, 9, 10]);
  });

  it('a capstone needs the whole branch above it', () => {
    const c = newCampaign('capstone');
    c.hiillos.xp = GROWTH.levels[GROWTH.levels.length - 1]!;
    for (const id of ['tough-hide', 'heavy-hands'] as const) expect(learn(c, id)).toBe(true);
    expect(canLearn(c, 'iron-answer')).toBe(false);
    expect(learn(c, 'iron-mastery')).toBe(true);
    expect(learn(c, 'iron-answer')).toBe(true);
    expect(heroMods(c)).toMatchObject({ answer: CAPSTONE.answer, bindEvery: 0, overflow: false });
  });

  it('a run can learn 9 of the 12, and no more', () => {
    const c = newCampaign('all');
    c.hiillos.xp = 1e6;
    for (let pass = 0; pass < 4; pass++) for (const t of TALENTS) learn(c, t.id);
    expect(c.hiillos.talents).toHaveLength(TALENT_POINTS);
    expect(talentPoints(c.hiillos)).toBe(0);
  });

  it('every box fits: names on one line, texts in three', () => {
    const f = new FontMetrics();
    for (const t of TALENTS) {
      expect(f.measure(t.name), t.id).toBeLessThanOrEqual(TALENT_GRID.boxW - 6);
      expect(f.wrap(t.text, TALENT_GRID.textW).length, t.id).toBeLessThanOrEqual(TALENT_GRID.textLines);
    }
    // Four rows in the panel (296 tall), under its header.
    expect(TALENT_GRID.y + 3 * TALENT_GRID.rowH + TALENT_GRID.boxH).toBeLessThanOrEqual(296 - 6);
    expect(16 + f.blockHeight(TALENT_GRID.textLines)).toBeLessThanOrEqual(TALENT_GRID.boxH - 2);
  });
});

describe('saves from before the longer curve', () => {
  it('keep every talent learned, and owe the points back from later levels', () => {
    const s = memory();
    const c = newCampaign('old');
    c.hiillos = { xp: 228, talents: ['tough-hide', 'heavy-hands', 'iron-mastery', 'deep-breath', 'verse-power', 'origin-singer', 'soothing-tune', 'lull', 'mending-hands'] };
    saveCampaign(c, s);
    const back = loadCampaign(s)!;
    expect(back.hiillos.talents).toHaveLength(9);
    expect(levelOf(back.hiillos.xp)).toBe(8);
    expect(talentPoints(back.hiillos)).toBe(0); // owes two, but never below 0
    expect(canLearn(back, 'iron-answer')).toBe(false);
    back.hiillos.xp = 1e6;
    expect(talentPoints(back.hiillos)).toBe(0); // all 9 points were spent
  });

  it('drop talents this build does not know, or knows twice', () => {
    const s = memory();
    const c = newCampaign('odd');
    c.hiillos = { xp: 50, talents: ['tough-hide', 'tough-hide', 'no-such' as never] };
    saveCampaign(c, s);
    expect(loadCampaign(s)!.hiillos.talents).toEqual(['tough-hide']);
  });
});

describe('the capstones in the duel', () => {
  it('Iron Answer: half of what the block stops strikes back', () => {
    expect(CAPSTONE.answer).toBe(0.5); // the talent's text says "half"
    const run = (block: number, mods: Partial<HeroMods>) => {
      const { state } = startDuel(input(Array(9).fill('guard'), mods, { challenger: biter(6) }), 'a');
      state.hand = [];
      state.hero.block = block;
      const hp = state.foe.hp;
      const events = endRound(state);
      return { dealt: hp - state.foe.hp, events };
    };
    expect(run(12, {}).dealt).toBe(0);
    expect(run(12, { answer: 0.5 }).dealt).toBe(6); // both bites stopped: 3 and 3
    expect(run(8, { answer: 0.5 }).dealt).toBe(4); // 6 stopped, then 2 of the second
    expect(run(0, { answer: 0.5 }).dealt).toBe(0);
    expect(run(12, { answer: 0.5 }).events.some((e) => e.type === 'status' && e.text.startsWith('Answered'))).toBe(true);
  });

  it('Singing Down: every third verse binds the challenger, crafted cards do not count', () => {
    const { state } = startDuel(input(Array(12).fill('stone-skin'), { bindEvery: 3 }), 's');
    state.hero.breath = 10;
    state.hand = ['stone-skin', 'strike', 'stone-skin', 'stone-skin'];
    playCard(state, 0);
    playCard(state, 0); // the strike
    playCard(state, 0);
    expect(state.foe.stunned).toBe(false);
    const events = playCard(state, 0);
    expect(state.foe.stunned).toBe(true);
    expect(events.some((e) => e.type === 'status' && e.text.startsWith('Sung down'))).toBe(true);
    const off = startDuel(input(Array(12).fill('stone-skin')), 's').state;
    off.hero.breath = 10;
    off.hand = ['stone-skin', 'stone-skin', 'stone-skin'];
    for (let i = 0; i < 3; i++) playCard(off, 0);
    expect(off.foe.stunned).toBe(false);
  });

  it('Weeping Kantele: healing past full becomes block, from cards and the Soothing Tune', () => {
    const { state } = startDuel(input(Array(9).fill('mending-song'), { overflow: true }), 'k');
    state.hero.hp = state.hero.maxHp - 5;
    state.hand = ['mending-song'];
    playCard(state, 0);
    expect(state.hero.hp).toBe(state.hero.maxHp);
    expect(state.hero.block).toBe(7);
    const without = startDuel(input(Array(9).fill('mending-song')), 'k').state;
    without.hero.hp = without.hero.maxHp - 5;
    without.hand = ['mending-song'];
    playCard(without, 0);
    expect(without.hero.block).toBe(0);
    // The tune at the start of a round, Hiillos whole and the foe bound: all 2 is block.
    const tune = startDuel(input(Array(9).fill('guard'), { overflow: true, regen: 2 }), 't').state;
    tune.hand = [];
    tune.foe.stunned = true;
    endRound(tune);
    expect(tune.hero.hp).toBe(tune.hero.maxHp);
    expect(tune.hero.block).toBe(2);
  });

  it('duels with all three still end, the same way for a seed', () => {
    const mods = { answer: CAPSTONE.answer, bindEvery: CAPSTONE.bindEvery, overflow: true, regen: 2 };
    const deck = [...STARTING_DECK, 'stone-skin', 'dawn-song', 'mending-song', 'trail-bread'];
    for (let i = 0; i < 20; i++) {
      const a = simulateDuel(input(deck, mods, { challenger: challengerById('otso') }), `c${i}`);
      const b = simulateDuel(input(deck, mods, { challenger: challengerById('otso') }), `c${i}`);
      expect(a.outcome).not.toBe('ongoing');
      expect([a.outcome, a.round, a.hero.hp]).toEqual([b.outcome, b.round, b.hero.hp]);
    }
  });
});
