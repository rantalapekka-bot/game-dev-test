import { describe, expect, it } from 'vitest';
import { actPool, cardById, CHALLENGERS, challengerById, HERO, STARTING_DECK, type FoeMove } from '../src/game/data/cards';
import { CHALLENGER_OMENS, CHALLENGER_ORIGINS } from '../src/game/data/story';
import { canPlay, cardCost, endRound, incomingDamage, playCard, simulateDuel, startDuel, type DuelInput, type DuelState } from '../src/game/systems/duel';

const input = (id: string, deck: string[] = [...STARTING_DECK]): DuelInput => ({ challenger: challengerById(id), deck, vitality: HERO.vitality, fragments: 0 });

/** Make the challenger's next move the named one. */
function intend(state: DuelState, id: string): FoeMove {
  const m = state.challenger.moves.find((x) => x.id === id)!;
  state.foe.intent = m;
  return m;
}

describe('the challenger pools', () => {
  it('each act has six, and every challenger has its omen, three origin lines and moves that can be chosen', () => {
    expect(actPool(1)).toHaveLength(6);
    expect(actPool(2)).toHaveLength(6);
    expect(actPool(3)).toHaveLength(6);
    // Louhi is the finale, never drawn; her origin is the Long Night's, told elsewhere.
    for (const c of CHALLENGERS.filter((x) => !x.finale)) {
      expect(CHALLENGER_OMENS[c.id], c.id).toBeTruthy();
      expect(CHALLENGER_ORIGINS[c.id], c.id).toHaveLength(3);
      expect(c.moves.some((m) => m.weight > 0)).toBe(true);
      for (const m of c.moves) if (m.next) expect(c.moves.some((x) => x.id === m.next), `${c.id}:${m.next}`).toBe(true);
    }
  });

  it('every duel ends', () => {
    for (const c of CHALLENGERS)
      for (let i = 0; i < 10; i++) {
        const s = simulateDuel(input(c.id), `end${i}`);
        expect(s.outcome, c.id).not.toBe('ongoing');
      }
  });
});

describe("Act II's challengers", () => {
  it("Joukahainen echoes the last verse sung, and his Rival Song makes verses dearer next round", () => {
    const { state } = startDuel(input('joukahainen', Array(9).fill('mending-song')), 's');
    const echo = intend(state, 'mocking-verse');
    const quiet = incomingDamage(state);
    expect(quiet).toBe(12); // nothing sung yet: his minimum
    playCard(state, 0); // Mending Song, heal 12
    expect(state.lastVerse).toBe(12);
    playCard(state, 0);
    expect(incomingDamage(state)).toBe(Math.max(12, Math.round(12 * 0.8)));
    expect(echo.effects[0]!.kind).toBe('echo');
    // A big verse is answered in kind.
    state.lastVerse = 30;
    expect(incomingDamage(state)).toBe(24);

    intend(state, 'rival-song');
    endRound(state);
    expect(state.hero.muted).toBe(true);
    expect(cardCost(state, cardById('mending-song'))).toBe(2);
    expect(cardCost(state, cardById('strike'))).toBe(1);
  });

  it("Loviatar's fevers go into the deck, burn if kept in hand, and can be shaken off or steamed away", () => {
    const { state } = startDuel(input('fevers', Array(9).fill('strike')), 's');
    intend(state, 'nine-sisters');
    const pile = state.drawPile.length + state.discard.length + 5; // the hand is discarded before it acts
    endRound(state);
    expect(state.drawPile.length + state.discard.length + state.hand.length).toBe(pile + 2);
    // A fever in hand at the round's end burns.
    state.hand = ['fever', 'strike'];
    intend(state, 'nine-sisters'); // no attack, so only the burn hurts
    const hp = state.hero.hp;
    endRound(state);
    expect(state.hero.hp).toBe(hp - 3);
    // Paying a breath shakes one off for good.
    state.hand = ['fever'];
    state.hero.breath = 1;
    expect(canPlay(state, 0)).toBe(true);
    playCard(state, 0);
    expect(state.exhausted).toContain('fever');
    // Löyly burns every fever in hand.
    state.hand = ['loyly', 'fever', 'fever'];
    state.hero.breath = 1;
    playCard(state, 0);
    expect(state.hand).toEqual([]);
    expect(state.exhausted.filter((c) => c === 'fever')).toHaveLength(3);
  });

  it('Iku-Turso grows stronger every round, and Undertow takes it back', () => {
    const { state } = startDuel(input('iku-turso', Array(9).fill('undertow')), 's');
    intend(state, 'sink');
    endRound(state);
    intend(state, 'sink');
    endRound(state);
    expect(state.foe.strength).toBe(4);
    playCard(state, 0);
    expect(state.foe.strength).toBe(0);
  });

  it('Kalma rots away vitality that healing cannot bring back', () => {
    const { state } = startDuel(input('kalma', Array(9).fill('mending-song')), 's');
    intend(state, 'mould');
    endRound(state);
    expect(state.hero.maxHp).toBe(HERO.vitality - 5);
    playCard(state, 0);
    expect(state.hero.hp).toBe(HERO.vitality - 5);
  });

  it("the Swan's song makes Hiillos draw fewer cards, and Black Wing follows it", () => {
    const { state } = startDuel(input('swan'), 's');
    intend(state, 'swan-song');
    endRound(state);
    expect(state.hand).toHaveLength(HERO.handSize - 2);
    expect(state.foe.intent.id).toBe('black-wing');
  });

  it('Tuonen tytti takes the dearest card from the discard pile for the rest of the duel', () => {
    const { state } = startDuel(input('tytti', [...STARTING_DECK, 'dawn-song']), 's');
    state.hand = ['dawn-song', 'strike'];
    state.drawPile = state.drawPile.filter((c) => c !== 'dawn-song');
    intend(state, 'ferry-toll');
    endRound(state);
    expect(state.tolled).toEqual(['dawn-song']);
    expect([...state.drawPile, ...state.discard, ...state.hand]).not.toContain('dawn-song');
  });
});

describe("Act I's new challengers", () => {
  it("the Serpent's venom bites every round, through block, until steamed away", () => {
    const { state } = startDuel(input('serpent', Array(9).fill('guard')), 's');
    intend(state, 'spit');
    endRound(state);
    expect(state.hero.venom).toBe(3);
    expect(state.hero.hp).toBe(HERO.vitality - 3);
    state.hand = ['loyly'];
    state.hero.breath = 1;
    playCard(state, 0);
    expect(state.hero.venom).toBe(0);
  });

  it("the Pike's Mother dives, then comes up biting", () => {
    const { state } = startDuel(input('pike-mother'), 's');
    intend(state, 'dive');
    endRound(state);
    expect(state.foe.intent.id).toBe('rising-jaws');
  });
});
