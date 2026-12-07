import { describe, expect, it } from 'vitest';
import {
  actPool,
  cardById,
  CHALLENGERS,
  challengerById,
  HERO,
  isTainted,
  LEGENDARY_UPGRADES,
  LEGENDARY_WORDS,
  louhiChallenger,
  RECIPES,
  STARTING_DECK,
  TAINT_MARK,
  verseCardsFromWords,
  type FoeMove,
} from '../src/game/data/cards';
import {
  canPlay,
  cardDamage,
  endRound,
  expectedIncoming,
  FROST_STING,
  incomingDamage,
  intentHidden,
  playCard,
  simulateDuel,
  startDuel,
  TAINT_HURT,
  type DuelInput,
  type DuelState,
} from '../src/game/systems/duel';

const input = (id: string, deck: string[] = [...STARTING_DECK], over: Partial<DuelInput> = {}): DuelInput => ({
  challenger: challengerById(id),
  deck,
  vitality: HERO.vitality,
  fragments: 0,
  ...over,
});

function intend(state: DuelState, id: string): FoeMove {
  const m = state.challenger.moves.find((x) => x.id === id)!;
  state.foe.intent = m;
  return m;
}

/** Put exactly these cards in hand, with breath to spare. */
function hand(state: DuelState, cards: string[], breath = 9): void {
  state.hand = [...cards];
  state.hero.breath = breath;
}

describe('frost moved to Act III', () => {
  it('no challenger of Acts I and II resists frost, and its recipes are shown from Act III', () => {
    for (const c of CHALLENGERS.filter((x) => x.act < 3)) expect(c.resists, c.id).not.toContain('frost');
    for (const id of ['ice-shard', 'snow-wall', 'hoarfrost']) expect(RECIPES.find((r) => r.card === id)!.act).toBe(3);
    expect(challengerById('pakkanen').resists).toEqual(['iron', 'water']);
  });

  it('a frost card bites the sun-born until the word Frost is known', () => {
    const { state } = startDuel(input('wolves', Array(9).fill('snow-wall')), 's');
    playCard(state, 0);
    expect(state.hero.hp).toBe(HERO.vitality - FROST_STING);
    const mastered = startDuel(input('wolves', Array(9).fill('snow-wall'), { frostMastered: true }), 's').state;
    playCard(mastered, 0);
    expect(mastered.hero.hp).toBe(HERO.vitality);
    expect(mastered.hero.block).toBe(13);
  });

  it('Frost Spear deals 16', () => {
    const { state } = startDuel(input('wolves', Array(9).fill('frost-spear'), { frostMastered: true }), 's');
    const before = state.foe.hp;
    playCard(state, 0);
    expect(before - state.foe.hp).toBe(16);
  });
});

describe('copper and storm', () => {
  it('thorns ring back for every hit until the next round', () => {
    const { state } = startDuel(input('wolves'), 's');
    hand(state, ['copper-bell']);
    playCard(state, 0);
    expect(state.hero.thorns).toBe(3);
    intend(state, 'pack-lunge'); // 4 x3
    const hp = state.foe.hp;
    endRound(state);
    expect(state.foe.hp).toBe(hp - 9);
    expect(state.hero.thorns).toBe(0);
  });

  it('pierce ignores block and leaves it standing', () => {
    const { state } = startDuel(input('wolves'), 's');
    state.foe.block = 20;
    hand(state, ['thunder-wedge', 'strike']);
    const hp = state.foe.hp;
    playCard(state, 0);
    expect(state.foe.hp).toBe(hp - 9);
    expect(state.foe.block).toBe(20);
    playCard(state, 0);
    expect(state.foe.hp).toBe(hp - 9);
    expect(state.foe.block).toBe(14);
  });

  it("Ilmarinen's Chain binds the foe and weakens its next two attacks", () => {
    const { state } = startDuel(input('wolves'), 's');
    hand(state, ['ilmarinen-chain']);
    playCard(state, 0);
    expect(state.foe.stunned).toBe(true);
    expect(state.foe.weakenLeft).toBe(2);
    expect(incomingDamage(state)).toBe(0);
  });
});

describe("Act III's challengers", () => {
  it("Kullervo's wrath grows with crafted wounds, not verses, until his whole origin is sung", () => {
    const { state } = startDuel(input('kullervo', STARTING_DECK, { fragments: 3 }), 's');
    hand(state, ['copper-hatchet', 'ukko-arrows', 'strike', 'ukko-spark']);
    playCard(state, 0);
    expect(state.foe.strength).toBe(2);
    playCard(state, 0); // three hits, but one card: one more wrath
    expect(state.foe.strength).toBe(4);
    playCard(state, 0); // Ember Strike is his own
    playCard(state, 0); // a verse
    expect(state.foe.strength).toBe(4);
    hand(state, ['origin', 'copper-hatchet']);
    playCard(state, 0);
    expect(state.foe.calmed).toBe(true);
    expect(state.foe.strength).toBe(0);
    playCard(state, 0);
    expect(state.foe.strength).toBe(0);
  });

  it('with fewer fragments, the song does not calm Kullervo', () => {
    const { state } = startDuel(input('kullervo', STARTING_DECK, { fragments: 2 }), 's');
    state.foe.strength = 4;
    hand(state, ['origin']);
    playCard(state, 0);
    expect(state.foe.calmed).toBe(false);
    expect(state.foe.strength).toBe(4);
  });

  it("Otso's paw breaks block, and Waking Wrath follows Winter Sleep", () => {
    const { state } = startDuel(input('otso'), 's');
    hand(state, ['guard', 'guard']);
    playCard(state, 0);
    playCard(state, 0);
    const paw = intend(state, 'crushing-paw');
    const hp = state.hero.hp;
    endRound(state);
    const amount = paw.effects.find((e) => e.kind === 'attack')!;
    expect(state.hero.hp).toBe(hp - (amount.kind === 'attack' ? amount.amount : 0));
    state.foe.hp -= 30;
    intend(state, 'winter-sleep');
    const foeHp = state.foe.hp;
    endRound(state);
    expect(state.foe.hp).toBe(foeHp + 10);
    expect(state.foe.intent.id).toBe('waking-wrath');
  });

  it("the Hornet's sting taints iron cards: half damage, and they hurt Hiillos", () => {
    const { state } = startDuel(input('hornet', [...STARTING_DECK, 'forged-axe', 'forged-axe']), 's');
    state.hand = [];
    state.drawPile = ['strike', 'forged-axe', 'guard', 'guard', 'guard', 'guard'];
    state.discard = ['forged-axe'];
    intend(state, 'hardening-water');
    endRound(state);
    const all = [...state.drawPile, ...state.discard, ...state.hand];
    expect(all.filter(isTainted)).toEqual([`forged-axe${TAINT_MARK}`, `forged-axe${TAINT_MARK}`]);
    // A tainted axe: 15 iron, resisted (7.5 -> 8), halved -> 4.
    hand(state, [`forged-axe${TAINT_MARK}`]);
    expect(cardDamage(state, cardById(state.hand[0]!), state.challenger, state.hand[0])).toBe(4);
    const hp = state.hero.hp;
    const foeHp = state.foe.hp;
    state.foe.block = 0; // Hardening-Water's block
    playCard(state, 0);
    expect(state.hero.hp).toBe(hp - TAINT_HURT);
    expect(foeHp - state.foe.hp).toBe(4);
  });

  it("Märkähattu's next move is hidden, and the auto-player only guesses it", () => {
    const { state } = startDuel(input('markahattu'), 's');
    expect(intentHidden(state)).toBe(true);
    intend(state, 'water-snake');
    expect(expectedIncoming(state)).toBeLessThan(incomingDamage(state));
    expect(intentHidden(startDuel(input('wolves'), 's').state)).toBe(false);
  });

  it('the Master of Pohjola parries the first damage card each round', () => {
    const { state } = startDuel(input('pohjola-master'), 's');
    hand(state, ['strike', 'strike', 'guard']);
    const hp = state.foe.hp;
    playCard(state, 2); // a block is not parried
    playCard(state, 0);
    expect(state.foe.hp).toBe(hp);
    playCard(state, 0);
    expect(state.foe.hp).toBe(hp - 6);
    intend(state, 'guard-stance');
    endRound(state);
    expect(state.foe.parryReady).toBe(true);
  });

  it("Kivutar's pain-stone: every card after the second each round costs 2 vitality", () => {
    const { state } = startDuel(input('kivutar'), 's');
    hand(state, ['guard', 'guard', 'guard', 'guard']);
    playCard(state, 0);
    playCard(state, 0);
    expect(state.hero.hp).toBe(HERO.vitality);
    playCard(state, 0);
    expect(state.hero.hp).toBe(HERO.vitality - 2);
    playCard(state, 0);
    expect(state.hero.hp).toBe(HERO.vitality - 4);
  });

  it('every Act III duel ends, with a balanced Act III deck too', () => {
    const deck = [...STARTING_DECK, 'copper-hatchet', 'copper-bell', 'thunder-wedge', 'snow-wall', 'forged-axe', 'origin'];
    for (const c of actPool(3))
      for (let i = 0; i < 10; i++) expect(simulateDuel(input(c.id, deck, { fragments: 2 }), `a3-${i}`).outcome, c.id).not.toBe('ongoing');
  });
});

describe('Louhi', () => {
  it('is never drawn into a pool, and sends one signature move of each challenger beaten', () => {
    expect(actPool(3).some((c) => c.id === 'louhi')).toBe(false);
    const louhi = louhiChallenger(['wolves', 'hiisi-elk', 'kullervo', 'otso']);
    const first = louhi.moves.filter((m) => (m.phase ?? 1) === 1);
    expect(first.map((m) => m.id)).toEqual(['wolves:pack-lunge', 'hiisi-elk:lower-antlers', 'hiisi-elk:wild-charge', 'kullervo:black-sword', 'otso:crushing-paw']);
    expect(first.find((m) => m.id === 'hiisi-elk:lower-antlers')!.next).toBe('hiisi-elk:wild-charge');
    expect(louhi.weaknesses).toEqual(['copper', 'light']);
    expect(louhi.resists).toEqual(['frost', 'iron']);
    // Every challenger in the pools has a signature for her to send.
    for (const c of CHALLENGERS.filter((x) => !x.finale)) expect(c.moves.some((m) => m.id === c.signature), c.id).toBe(true);
  });

  it('falls back on her own sendings when few were beaten', () => {
    const louhi = louhiChallenger(['wolves']);
    expect(louhi.moves.filter((m) => (m.phase ?? 1) === 1 && m.weight > 0).length).toBeGreaterThanOrEqual(3);
    expect(challengerById('louhi').moves.length).toBeGreaterThan(0);
  });

  it('becomes the eagle at half vitality: a phase event, eagle moves, and rising attack', () => {
    const { state } = startDuel(input('louhi', Array(9).fill('strike'), { challenger: louhiChallenger(['wolves', 'pakkanen', 'otso']) }), 's');
    state.foe.hp = Math.floor(state.foe.maxHp / 2) + 3;
    hand(state, ['strike']);
    const events = playCard(state, 0);
    expect(events.some((e) => e.type === 'phase')).toBe(true);
    expect(state.foe.phase).toBe(2);
    expect(state.foe.intent.phase).toBe(2);
    intend(state, 'eagle-rises');
    endRound(state);
    expect(state.foe.intent.id).toBe('talons');
    expect(state.foe.strength).toBe(2);
  });

  it('the True Origin can be sung only to the eagle, and ends the duel in song', () => {
    const { state } = startDuel(input('louhi', Array(9).fill('strike')), 's');
    hand(state, ['true-origin']);
    expect(canPlay(state, 0)).toBe(false);
    state.foe.hp = Math.floor(state.foe.maxHp / 2);
    hand(state, ['strike', 'true-origin']);
    playCard(state, 0);
    expect(state.foe.phase).toBe(2);
    expect(canPlay(state, 0)).toBe(true);
    playCard(state, 0);
    expect(state.outcome).toBe('won');
    expect(state.sung).toBe(true);
  });

  it('a Louhi duel always ends', () => {
    const louhi = louhiChallenger(['wolves', 'serpent', 'hounds', 'joukahainen', 'swan', 'tytti', 'hornet', 'markahattu']);
    for (let i = 0; i < 10; i++) expect(simulateDuel(input('louhi', [...STARTING_DECK, 'true-origin'], { challenger: louhi }), `l${i}`).outcome).not.toBe('ongoing');
  });
});

describe('the legendary words', () => {
  it('each upgrades a verse that exists, into a stronger verse card', () => {
    expect(Object.keys(LEGENDARY_UPGRADES).sort()).toEqual([...LEGENDARY_WORDS].sort());
    for (const u of Object.values(LEGENDARY_UPGRADES)) {
      expect(cardById(u.verse).source).toBe('verse');
      expect(cardById(u.card).source).toBe('verse');
    }
  });

  it('upgrade a verse once both its words are known, whenever the legendary word was found', () => {
    expect(verseCardsFromWords(['Dawn', 'Fire'])).toEqual(['dawn-song']);
    expect(verseCardsFromWords(['Päivä', 'Dawn'])).toEqual([]);
    expect(verseCardsFromWords(['Päivä', 'Dawn', 'Fire', 'Bind'])).toEqual(['chain-of-embers', 'paiva-dawn']);
    expect(verseCardsFromWords(['Kantele', 'Wolf', 'Sleep', 'Tapio', 'Stone', 'Bind'])).toEqual(['tapio-mantle', 'kantele-hush']);
  });
});
