import { describe, expect, it } from 'vitest';
import { cardById, CARDS, challengerById, ELEMENTS, HERO, isDefensive, recipeElement, RECIPES, STARTING_DECK, VERSES, versesFromWords } from '../src/game/data/cards';
import { canPlay, endRound, foeKnowledge, incomingDamage, knowledgeText, playCard, simulateDuel, startDuel, tagMultiplier, type DuelInput } from '../src/game/systems/duel';

const input = (over: Partial<DuelInput> = {}): DuelInput => ({
  challenger: challengerById('wolves'),
  deck: [...STARTING_DECK],
  vitality: HERO.vitality,
  fragments: 0,
  ...over,
});

describe('card data', () => {
  it('every recipe and verse names a real card', () => {
    for (const r of RECIPES) expect(CARDS[r.card]).toBeDefined();
    for (const v of VERSES) expect(CARDS[v.card]).toBeDefined();
  });
  it('a verse needs both of its words', () => {
    expect(versesFromWords(['Fire'])).toEqual([]);
    expect(versesFromWords(['Fire', 'Bind', 'Dawn']).map((v) => v.card)).toEqual(['chain-of-embers', 'dawn-song']);
  });
});

describe('duel', () => {
  it('starts with a full hand, full breath and a telegraphed move', () => {
    const { state, events } = startDuel(input(), 's');
    expect(state.hand).toHaveLength(HERO.handSize);
    expect(state.hero.breath).toBe(HERO.breath);
    expect(events.some((e) => e.type === 'intent')).toBe(true);
    expect(state.drawPile.length + state.hand.length).toBe(STARTING_DECK.length);
  });

  it('is deterministic for a seed', () => {
    const a = simulateDuel(input(), 'same');
    const b = simulateDuel(input(), 'same');
    expect([a.outcome, a.round, a.hero.hp, a.foe.hp]).toEqual([b.outcome, b.round, b.hero.hp, b.foe.hp]);
  });

  it('playing a card spends breath and resolves its effect', () => {
    const { state } = startDuel(input({ deck: Array(9).fill('strike') }), 's');
    const before = state.foe.hp;
    playCard(state, 0);
    expect(state.hero.breath).toBe(HERO.breath - 1);
    expect(state.foe.hp).toBe(before - 6);
    expect(state.hand).toHaveLength(HERO.handSize - 1);
    expect(state.discard).toEqual(['strike']);
  });

  it("can't play a card without enough breath", () => {
    const { state } = startDuel(input({ deck: Array(9).fill('dawn-song') }), 's');
    expect(canPlay(state, 0)).toBe(true);
    playCard(state, 0);
    expect(canPlay(state, 0)).toBe(false);
    expect(playCard(state, 0)).toEqual([]);
  });

  it('weakness adds 50% and resistance halves', () => {
    const wolves = challengerById('wolves');
    const frost = challengerById('pakkanen');
    expect(tagMultiplier(['fire'], wolves).mult).toBe(1.5);
    expect(tagMultiplier(['iron'], frost).mult).toBe(0.5);
    expect(tagMultiplier(['fire', 'iron'], frost).mult).toBe(1.5); // a weakness wins over a resistance
    const { state } = startDuel(input({ deck: Array(9).fill('torch') }), 's');
    const before = state.foe.hp;
    playCard(state, 0);
    expect(before - state.foe.hp).toBe(6); // 4 fire x 1.5
  });

  it('a Torch burns out after one play', () => {
    const { state } = startDuel(input({ deck: Array(9).fill('torch') }), 's');
    playCard(state, 0);
    expect(state.exhausted).toEqual(['torch']);
    expect(state.discard).not.toContain('torch');
  });

  it('block absorbs the challenger’s attack, and block resets each round', () => {
    const { state } = startDuel(input({ deck: Array(9).fill('guard') }), 's');
    state.foe.intent = challengerById('wolves').moves.find((m) => m.id === 'bite')!;
    playCard(state, 0);
    playCard(state, 0);
    const hp = state.hero.hp;
    endRound(state);
    expect(state.hero.hp).toBe(hp - Math.max(0, incomingAmount('bite') - 10));
    expect(state.hero.block).toBe(0);
  });

  it('a stun skips the challenger’s next action', () => {
    const { state } = startDuel(input({ deck: Array(9).fill('chain-of-embers') }), 's');
    playCard(state, 0);
    expect(incomingDamage(state)).toBe(0);
    const hp = state.hero.hp;
    const events = endRound(state);
    expect(events.some((e) => e.type === 'stunned')).toBe(true);
    expect(state.hero.hp).toBe(hp);
    expect(state.exhausted).toContain('chain-of-embers');
  });

  it('a telegraphed charge always follows lowered antlers', () => {
    const { state } = startDuel(input({ challenger: challengerById('hiisi-elk') }), 's');
    state.foe.intent = state.challenger.moves.find((m) => m.id === 'lower-antlers')!;
    endRound(state);
    expect(state.foe.intent.id).toBe('wild-charge');
  });

  it('the song of origin scales with fragments', () => {
    for (const fragments of [1, 3]) {
      const { state } = startDuel(input({ deck: Array(9).fill('origin'), fragments }), 's');
      const before = state.foe.hp;
      playCard(state, 0);
      expect(before - state.foe.hp).toBe(cardById('origin').effects[0]!.kind === 'origin' ? 9 * fragments : 0);
    }
  });

  it('a duel always ends', () => {
    for (const id of ['wolves', 'pakkanen', 'hiisi-elk']) {
      for (let i = 0; i < 20; i++) {
        const s = simulateDuel(input({ challenger: challengerById(id) }), `end${i}`);
        expect(s.outcome).not.toBe('ongoing');
        expect(s.round).toBeLessThanOrEqual(HERO.maxRounds);
      }
    }
  });

  it('a better deck wins more often', () => {
    const wins = (deck: string[]) =>
      Array.from({ length: 60 }, (_, i) => simulateDuel(input({ deck }), `cmp${i}`)).filter((s) => s.outcome === 'won').length;
    expect(wins([...STARTING_DECK, 'iron-spear', 'iron-spear', 'pine-shield', 'torch', 'torch'])).toBeGreaterThan(wins(STARTING_DECK));
  });
});

function incomingAmount(moveId: string): number {
  const m = challengerById('wolves').moves.find((x) => x.id === moveId)!;
  const e = m.effects[0]!;
  return e.kind === 'attack' ? e.amount : 0;
}

describe("what is known of a challenger's weaknesses", () => {
  const frost = challengerById('pakkanen'); // weak to fire and light, resists iron and water
  const wolves = challengerById('wolves'); // weak to fire and beast, resists nothing
  it('its origin tells them one step at a time', () => {
    expect(knowledgeText(foeKnowledge(frost, 0, false))).toBe('Weak to ?. Resists ?.');
    expect(knowledgeText(foeKnowledge(frost, 1, false))).toBe('Weak to fire, ?. Resists ?.');
    expect(knowledgeText(foeKnowledge(frost, 2, false))).toBe('Weak to fire and light. Resists ?.');
    expect(knowledgeText(foeKnowledge(frost, 3, false))).toBe('Weak to fire and light. Resists iron and water.');
    expect(knowledgeText(foeKnowledge(wolves, 3, false))).toBe('Weak to fire and beast. Resists nothing.');
  });
  it('calls the beast element beast, not wolf (the Act I playtest of v0.9)', () => {
    expect(ELEMENTS).toContain('beast');
    for (const c of Object.values(CARDS)) expect(c.text).not.toMatch(/\d+ wolf/i);
    expect(cardById('fang-knife').tags).toEqual(['beast']);
  });
  it('a challenger beaten before is known in full', () => {
    expect(foeKnowledge(frost, 0, true)).toEqual({ weaknesses: ['fire', 'light'], resists: ['iron', 'water'], allWeak: true, allResists: true });
  });
  it('an element tried on it shows how it took it, and nothing more', () => {
    const k = foeKnowledge(frost, 0, false, ['iron', 'light', 'stone']);
    expect(k.weaknesses).toEqual(['light']);
    expect(k.resists).toEqual(['iron']);
    expect(knowledgeText(k)).toBe('Weak to light, ?. Resists iron, ?.');
    // An empty "resists" is never given away before the third fragment.
    expect(knowledgeText(foeKnowledge(wolves, 2, false, ['stone']))).toBe('Weak to fire and beast. Resists ?.');
  });
});

describe('the workshop', () => {
  it('has three or more cards for every element: one or two to attack with, one or two to defend with', () => {
    for (const el of ELEMENTS) {
      const cards = RECIPES.filter((r) => recipeElement(r) === el).map((r) => cardById(r.card));
      const defend = cards.filter(isDefensive).length;
      expect(cards.length, el).toBeGreaterThanOrEqual(3);
      expect(cards.length - defend, `${el} attacks`).toBeGreaterThanOrEqual(1);
      expect(cards.length - defend, `${el} attacks`).toBeLessThanOrEqual(2);
      expect(defend, `${el} defends`).toBeGreaterThanOrEqual(1);
      expect(defend, `${el} defends`).toBeLessThanOrEqual(2);
    }
  });
  it('every card tag is a workshop element, so a new element gets its tab', () => {
    for (const c of Object.values(CARDS)) for (const t of c.tags) expect(ELEMENTS).toContain(t);
  });
});
