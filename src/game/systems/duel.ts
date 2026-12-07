import { Rng } from '../../engine/rng';
import { cardById, HERO, isTainted, TAINT_MARK, type CardDef, type CardEffect, type ChallengerDef, type FoeEffect, type FoeMove, type Tag } from '../data/cards';

/**
 * The contest as a round-based card duel. Pure and deterministic: the same input and seed always give the same
 * duel, so it can be tested, balanced headlessly (tools/balance.ts) and presented by DuelScene.
 *
 * A round: Hiillos gets breath and draws a hand. The challenger's next move is shown (telegraphed). The player
 * plays cards, each resolving at once, then ends the round. The hand is discarded and the challenger acts.
 * Block lasts until the start of the blocker's next round.
 */

export interface DuelInput {
  challenger: ChallengerDef;
  /** Card ids, including crafted cards, verses and the origin song. */
  deck: string[];
  /** Hiillos's full vitality. */
  vitality: number;
  /** The vitality he starts the duel with, if less than full: the wounds of earlier duels (systems/campaign.ts). */
  startHp?: number;
  /** Origin fragments found (0-3): powers the Song of Origin. */
  fragments: number;
  /** Bonuses from Hiillos's talents and the village (systems/campaign.ts). */
  mods?: Partial<HeroMods>;
  /**
   * The word Frost is known. Unless this is true, each frost card played costs Hiillos FROST_STING vitality
   * (act3.md §3a, "the frost bites the sun-born").
   */
  frostMastered?: boolean;
}

/** What a frost card costs Hiillos to play while the word Frost is unknown (AI draft). */
export const FROST_STING = 2;
/** What a card tainted by the Hornet costs Hiillos to play (it also deals half). AI draft. */
export const TAINT_HURT = 3;
/** Cards Hiillos can play each round before Kivutar's pain-stone starts to hurt. */
export const PAIN_FREE = 2;

/** What talents and buildings change in a duel. */
export interface HeroMods {
  /** Extra breath on the first round. */
  firstBreath: number;
  /** Extra damage for Ember Strike. */
  strikeBonus: number;
  /** Extra damage and block for iron cards. */
  ironBonus: number;
  /** Extra damage for fire cards (the bigger forge). */
  fireBonus: number;
  /** Multiplier for verses' damage, block and healing. */
  verseMult: number;
  /** Extra Song of Origin damage per fragment. */
  originBonus: number;
  /** Healing at the start of every round after the first. */
  regen: number;
  /** The challenger's first attack is halved. */
  lull: boolean;
  /** Extra healing from healing cards. */
  healBonus: number;
  /** Extra damage, block and healing for verses, before verseMult (the Rune Staff). */
  verseBonus: number;
  /** +1 breath on each of this many opening rounds (the Woven Belt). */
  breathRounds: number;
  /** Less damage from each of the challenger's hits (the Felted Cloak). */
  ward: number;
  /** Up to this much of Hiillos's block lasts into his next round (the ember verse of the copper mountain). */
  keepBlock: number;
  /** The first this-many verses sung in each duel cost no breath (the ember verse of his mother's dawn). */
  freeVerses: number;
  /** Once a duel, when Hiillos falls to half vitality or less, he heals this much (the ember verse of the calling). */
  answerHeal: number;
  /** This share of the damage Hiillos's block stops is dealt back to the challenger, past its block (Iron Answer). */
  answer: number;
  /** Every this-many-th verse sung in a duel binds the challenger: it loses its next move (Singing Down). 0: never. */
  bindEvery: number;
  /** Healing past Hiillos's full vitality becomes block (Weeping Kantele). */
  overflow: boolean;
}

export const NO_MODS: HeroMods = {
  firstBreath: 0,
  strikeBonus: 0,
  ironBonus: 0,
  fireBonus: 0,
  verseMult: 1,
  originBonus: 0,
  regen: 0,
  lull: false,
  healBonus: 0,
  verseBonus: 0,
  breathRounds: 0,
  ward: 0,
  keepBlock: 0,
  freeVerses: 0,
  answerHeal: 0,
  answer: 0,
  bindEvery: 0,
  overflow: false,
};

export interface HeroState {
  hp: number;
  maxHp: number;
  block: number;
  breath: number;
  /** Breath lost at the start of the next round (Pakkanen's chill). */
  chill: number;
  /** Vitality lost at the start of every round, block or not (the Serpent's venom). */
  venom: number;
  /** Verses cost 1 more breath: `next` for the coming round, `now` for this one (Joukahainen's Rival Song). */
  muteNext: boolean;
  muted: boolean;
  /** Cards fewer to draw next round (the Swan's song). */
  drowse: number;
  /** Until his next round, each hit he takes deals this much copper back (copper cards). */
  thorns: number;
  /** Cards played this round (Kivutar's pain-stone). */
  played: number;
}

export interface FoeState {
  hp: number;
  maxHp: number;
  block: number;
  strength: number;
  weakenPct: number;
  weakenLeft: number;
  stunned: boolean;
  /** The move it will make at the end of this round. */
  intent: FoeMove;
  /** 2 once its second phase has begun (Louhi's eagle). */
  phase: 1 | 2;
  /** It will parry the next damage card this round (the Master of Pohjola). */
  parryReady: boolean;
  /** It has laid down its sword: no more wrath (Kullervo, sung his whole origin). */
  calmed: boolean;
}

export type Outcome = 'ongoing' | 'won' | 'lost';

export interface DuelState {
  challenger: ChallengerDef;
  fragments: number;
  round: number;
  hero: HeroState;
  foe: FoeState;
  drawPile: string[];
  hand: string[];
  discard: string[];
  exhausted: string[];
  outcome: Outcome;
  rng: Rng;
  mods: HeroMods;
  /** Has the challenger attacked yet (for Lull)? */
  foeHasAttacked: boolean;
  /** How big the last verse Hiillos sang was (its damage, block or healing): what Joukahainen echoes. */
  lastVerse: number;
  /** Cards the ferrywoman has taken as toll. */
  tolled: string[];
  /** The duel was ended by the True Origin: the ending of song (act3.md §5). */
  sung: boolean;
  frostMastered: boolean;
  /** Verses sung so far this duel (for `freeVerses`). */
  versesSung: number;
  /** Hiillos has answered the call this duel (`answerHeal` is spent). */
  answered: boolean;
}

export type Target = 'hero' | 'foe';

export type DuelEvent =
  | { type: 'round'; round: number }
  | { type: 'draw'; cards: string[] }
  | { type: 'play'; card: string }
  | { type: 'damage'; target: Target; amount: number; blocked: number; weak?: boolean; resisted?: boolean }
  | { type: 'block'; target: Target; amount: number }
  | { type: 'heal'; target: Target; amount: number }
  | { type: 'breath'; amount: number }
  | { type: 'status'; target: Target; text: string }
  | { type: 'foeMove'; move: FoeMove }
  | { type: 'stunned' }
  | { type: 'intent'; move: FoeMove }
  /** The challenger's second phase begins (Louhi becomes the eagle). */
  | { type: 'phase'; phase: 2; name: string; text: string }
  | { type: 'end'; outcome: Outcome };

export function startDuel(input: DuelInput, seed: string): { state: DuelState; events: DuelEvent[] } {
  const rng = new Rng(`duel:${seed}`);
  const deck = [...input.deck];
  rng.shuffle(deck);
  const state: DuelState = {
    challenger: input.challenger,
    fragments: input.fragments,
    round: 0,
    hero: { hp: Math.min(input.startHp ?? input.vitality, input.vitality), maxHp: input.vitality, block: 0, breath: 0, chill: 0, venom: 0, muteNext: false, muted: false, drowse: 0, thorns: 0, played: 0 },
    foe: {
      hp: input.challenger.vitality,
      maxHp: input.challenger.vitality,
      block: 0,
      strength: 0,
      weakenPct: 0,
      weakenLeft: 0,
      stunned: false,
      intent: input.challenger.moves[0]!,
      phase: 1,
      parryReady: !!input.challenger.parry,
      calmed: false,
    },
    drawPile: deck,
    hand: [],
    discard: [],
    exhausted: [],
    outcome: 'ongoing',
    rng,
    mods: { ...NO_MODS, ...input.mods },
    foeHasAttacked: false,
    lastVerse: 0,
    tolled: [],
    sung: false,
    frostMastered: input.frostMastered ?? false,
    versesSung: 0,
    answered: false,
  };
  state.foe.intent = pickMove(state, null);
  const events: DuelEvent[] = [{ type: 'intent', move: state.foe.intent }];
  events.push(...startRound(state));
  return { state, events };
}

function pickMove(state: DuelState, last: FoeMove | null): FoeMove {
  const moves = state.challenger.moves.filter((m) => (m.phase ?? 1) === state.foe.phase);
  if (last?.next) {
    const forced = moves.find((m) => m.id === last.next);
    if (forced) return forced;
  }
  // Never the same move twice in a row, so its rhythm is readable.
  const options = moves.filter((m) => m.weight > 0 && m.id !== last?.id);
  return state.rng.weighted(options.map((m) => ({ item: m, weight: m.weight })));
}

function draw(state: DuelState, n: number): string[] {
  const got: string[] = [];
  for (let i = 0; i < n; i++) {
    if (state.drawPile.length === 0) {
      if (state.discard.length === 0) break;
      state.drawPile = state.rng.shuffle(state.discard);
      state.discard = [];
    }
    const c = state.drawPile.pop()!;
    state.hand.push(c);
    got.push(c);
  }
  return got;
}

function startRound(state: DuelState): DuelEvent[] {
  state.round++;
  const h = state.hero;
  // The copper mountain's ember: some of the block left over from the last round stays.
  const kept = Math.min(h.block, state.mods.keepBlock);
  h.block = kept;
  h.thorns = 0;
  h.played = 0;
  state.foe.parryReady = !!state.challenger.parry;
  h.breath = Math.max(0, HERO.breath - h.chill + (state.round === 1 ? state.mods.firstBreath : 0) + (state.round <= state.mods.breathRounds ? 1 : 0));
  const events: DuelEvent[] = [{ type: 'round', round: state.round }];
  if (kept > 0) events.push({ type: 'block', target: 'hero', amount: kept }, { type: 'status', target: 'hero', text: `Held: ${kept} block` });
  if (state.round > 1 && state.mods.regen > 0) {
    const healed = Math.min(state.mods.regen, h.maxHp - h.hp);
    h.hp += healed;
    if (healed > 0) events.push({ type: 'heal', target: 'hero', amount: healed });
    overflow(state, state.mods.regen - healed, events);
  }
  if (h.chill > 0) events.push({ type: 'status', target: 'hero', text: `Chilled: -${h.chill} breath` });
  h.chill = 0;
  if (state.round > 1 && h.venom > 0) {
    const lost = Math.min(h.hp, h.venom);
    h.hp -= lost;
    events.push({ type: 'damage', target: 'hero', amount: lost, blocked: 0 }, { type: 'status', target: 'hero', text: `Venom: -${lost}` });
  }
  h.muted = h.muteNext;
  h.muteNext = false;
  if (h.muted) events.push({ type: 'status', target: 'hero', text: 'Mocked: verses cost +1' });
  const hand = Math.max(1, HERO.handSize - h.drowse);
  if (h.drowse > 0) events.push({ type: 'status', target: 'hero', text: `Drowsy: draws ${hand}` });
  h.drowse = 0;
  events.push({ type: 'draw', cards: draw(state, hand) });
  checkEnd(state, events);
  return events;
}

/** Damage multiplier from the challenger's weaknesses and resistances. */
export function tagMultiplier(tags: readonly Tag[], c: ChallengerDef): { mult: number; weak: boolean; resisted: boolean } {
  const weak = tags.some((t) => c.weaknesses.includes(t));
  const resisted = !weak && tags.some((t) => c.resists.includes(t));
  return { mult: weak ? 1.5 : resisted ? 0.5 : 1, weak, resisted };
}

function hit(target: { hp: number; block: number }, amount: number): { dealt: number; blocked: number } {
  const blocked = Math.min(target.block, amount);
  target.block -= blocked;
  const dealt = Math.min(target.hp, amount - blocked);
  target.hp -= dealt;
  return { dealt, blocked };
}

function checkEnd(state: DuelState, events: DuelEvent[]): void {
  if (state.outcome !== 'ongoing') return;
  if (state.foe.hp <= 0) state.outcome = 'won';
  else if (state.hero.hp <= 0) state.outcome = 'lost';
  else {
    answerCall(state, events);
    return;
  }
  events.push({ type: 'end', outcome: state.outcome });
}

/**
 * The ember verse of the calling: the first time in a duel that Hiillos is still standing at half vitality or less,
 * he hears his name and answers, and heals `answerHeal`. Checked whenever the duel checks for its end.
 */
function answerCall(state: DuelState, events: DuelEvent[]): void {
  const h = state.hero;
  if (state.answered || state.mods.answerHeal <= 0 || h.hp <= 0 || h.hp * 2 > h.maxHp) return;
  state.answered = true;
  const healed = Math.min(state.mods.answerHeal, h.maxHp - h.hp);
  h.hp += healed;
  events.push({ type: 'status', target: 'hero', text: 'He answers the call' }, { type: 'heal', target: 'hero', amount: healed });
}

/** Weeping Kantele: healing that found Hiillos already whole becomes block. */
function overflow(state: DuelState, spill: number, events: DuelEvent[]): void {
  if (!state.mods.overflow || spill <= 0) return;
  state.hero.block += spill;
  events.push({ type: 'block', target: 'hero', amount: spill });
}

/**
 * What a card costs to play right now: verses cost more while Hiillos is mocked, and nothing while the ember verse of
 * the dawn still has a free verse to give.
 */
export function cardCost(state: DuelState, card: CardDef): number {
  if (card.source === 'verse' && state.versesSung < state.mods.freeVerses) return 0;
  return card.cost + (state.hero.muted && card.source === 'verse' ? 1 : 0);
}

/** Whether a card can be sung at all now, breath aside: the True Origin only once the foe is in its second phase. */
export const cardReady = (state: DuelState, card: CardDef): boolean => !card.effects.some((e) => e.kind === 'trueOrigin') || state.foe.phase === 2;

export function canPlay(state: DuelState, handIndex: number): boolean {
  const id = state.hand[handIndex];
  if (state.outcome !== 'ongoing' || id === undefined) return false;
  const card = cardById(id);
  return cardReady(state, card) && cardCost(state, card) <= state.hero.breath;
}

/**
 * The vitality a card in hand costs Hiillos to play right now, on top of its breath: frost while the word Frost is
 * unknown, the Hornet's taint, and Kivutar's pain-stone after the second card of the round.
 */
export function cardToll(state: DuelState, id: string): number {
  return tollParts(state, id).reduce((sum, p) => sum + p.amount, 0);
}

function tollParts(state: DuelState, id: string): { amount: number; why: string }[] {
  const card = cardById(id);
  const parts = [
    { amount: card.tags.includes('frost') && !state.frostMastered ? FROST_STING : 0, why: 'The frost bites' },
    { amount: isTainted(id) ? TAINT_HURT : 0, why: 'Tainted' },
    { amount: state.challenger.painStone && state.hero.played >= PAIN_FREE ? state.challenger.painStone : 0, why: 'Pain-stone' },
  ];
  return parts.filter((p) => p.amount > 0);
}

/** Does a card deal damage (and so meet the Master of Pohjola's parry)? */
const dealsDamage = (card: CardDef): boolean => card.effects.some((e) => e.kind === 'damage' || e.kind === 'origin');

/**
 * An effect's amount after Hiillos's talents and the village, before the challenger's weaknesses: damage per hit,
 * block or healing. Zero for effects without an amount.
 */
export function effectAmount(state: DuelState, card: CardDef, e: CardEffect): number {
  const m = state.mods;
  const verse = card.source === 'verse' ? m.verseMult : 1;
  const vb = card.source === 'verse' ? m.verseBonus : 0;
  const iron = card.tags.includes('iron') ? m.ironBonus : 0;
  const fire = card.tags.includes('fire') ? m.fireBonus : 0;
  switch (e.kind) {
    case 'damage':
      return Math.round((e.amount + vb + iron + fire + (card.id === 'strike' ? m.strikeBonus : 0)) * verse);
    case 'origin':
      return (e.perFragment + m.originBonus) * state.fragments;
    case 'block':
      return Math.round((e.amount + vb + iron) * verse);
    case 'heal':
      return Math.round((e.amount + vb + m.healBonus) * verse);
    default:
      return 0;
  }
}

/** What Hiillos knows of a challenger's weaknesses and resistances. */
export interface FoeKnowledge {
  weaknesses: Tag[];
  resists: Tag[];
  /** Every weakness is known. */
  allWeak: boolean;
  /** Every resistance is known (which may be none). */
  allResists: boolean;
}

/**
 * What is known of a challenger's weaknesses and resistances (the human, after the eighth playtest: they should be
 * revealed gradually by finding its origin). The first fragment tells its first weakness, the second all of them,
 * the third its resistances. A challenger beaten in any run is known in full, and an element tried on it in the duel
 * shows how it took it (`tried`).
 */
export function foeKnowledge(c: ChallengerDef, fragments: number, beaten: boolean, tried: readonly Tag[] = []): FoeKnowledge {
  const allWeak = beaten || fragments >= 2;
  const allResists = beaten || fragments >= 3;
  return {
    weaknesses: allWeak ? [...c.weaknesses] : c.weaknesses.filter((t, i) => (fragments >= 1 && i === 0) || tried.includes(t)),
    resists: allResists ? [...c.resists] : c.resists.filter((t) => tried.includes(t)),
    allWeak,
    allResists,
  };
}

/** "Weak to fire, ?. Resists ?." in words, with a ? for what is not yet known. */
export function knowledgeText(k: FoeKnowledge): string {
  const list = (tags: Tag[], all: boolean) => [...tags, ...(all ? [] : ['?'])].join(all ? ' and ' : ', ');
  const weak = `Weak to ${list(k.weaknesses, k.allWeak)}.`;
  const res = k.allResists && !k.resists.length ? 'Resists nothing.' : `Resists ${list(k.resists, k.allResists)}.`;
  return `${weak} ${res}`;
}

/** The challenger as far as it is known: its unknown weaknesses and resistances left out (for previews). */
export const knownChallenger = (c: ChallengerDef, k: FoeKnowledge): ChallengerDef => ({ ...c, weaknesses: k.weaknesses, resists: k.resists });

/** The damage of one hit after weakness, resistance and the Hornet's taint (half). */
function hitAmount(base: number, mult: number, tainted: boolean): number {
  const amount = Math.round(base * mult);
  return tainted ? Math.floor(amount / 2) : amount;
}

/**
 * Damage a card would deal right now (for previews and the balance policy), against what is known of the foe. Pass
 * the card's id from the hand to count the Hornet's taint. A parry waiting for it makes it 0.
 */
export function cardDamage(state: DuelState, card: CardDef, foe: ChallengerDef = state.challenger, id: string = card.id): number {
  if (state.foe.parryReady && dealsDamage(card)) return 0;
  const { mult } = tagMultiplier(card.tags, foe);
  const tainted = isTainted(id);
  let total = 0;
  for (const e of card.effects) {
    if (e.kind === 'damage') total += hitAmount(effectAmount(state, card, e), mult, tainted) * (e.hits ?? 1);
    if (e.kind === 'origin') total += hitAmount(effectAmount(state, card, e), mult, tainted);
  }
  return total;
}

/** Louhi becomes the eagle when her vitality falls to the share in `phase2`. */
function checkPhase(state: DuelState, events: DuelEvent[]): void {
  const p = state.challenger.phase2;
  const foe = state.foe;
  if (!p || foe.phase !== 1 || foe.hp <= 0 || foe.hp > foe.maxHp * p.at) return;
  foe.phase = 2;
  events.push({ type: 'phase', phase: 2, name: p.name, text: p.text });
  foe.intent = pickMove(state, null);
  events.push({ type: 'intent', move: foe.intent });
}

/** Hiillos loses vitality outside a hit (no block): frost's bite, a tainted card, the pain-stone. */
function hurtHero(state: DuelState, amount: number, text: string, events: DuelEvent[]): void {
  const lost = Math.min(state.hero.hp, amount);
  if (lost <= 0) return;
  state.hero.hp -= lost;
  events.push({ type: 'damage', target: 'hero', amount: lost, blocked: 0 }, { type: 'status', target: 'hero', text });
}

export function playCard(state: DuelState, handIndex: number): DuelEvent[] {
  if (!canPlay(state, handIndex)) return [];
  const id = state.hand[handIndex]!;
  const card = cardById(id);
  const { hero, foe } = state;
  const ch = state.challenger;
  const toll = tollParts(state, id);
  state.hand.splice(handIndex, 1);
  hero.breath -= cardCost(state, card);
  hero.played++;
  if (card.source === 'verse') state.versesSung++;
  const events: DuelEvent[] = [{ type: 'play', card: id }];
  if (toll.length) {
    for (const p of toll) hurtHero(state, p.amount, `${p.why}: -${p.amount}`, events);
    checkEnd(state, events);
    if (state.outcome !== 'ongoing') {
      (card.exhaust ? state.exhausted : state.discard).push(id);
      return events;
    }
  }
  const { mult, weak, resisted } = tagMultiplier(card.tags, ch);
  const tainted = isTainted(id);
  // The Master of Pohjola turns aside the first damage card of each round.
  const parried = foe.parryReady && dealsDamage(card);
  if (parried) {
    foe.parryReady = false;
    events.push({ type: 'status', target: 'foe', text: 'Parried!' });
  }
  /** The verse's size, for Joukahainen's echo: its damage, block or healing, whichever is biggest. */
  let size = 0;
  /** Did this card's damage reach the foe (for Kullervo's wrath)? */
  let wounded = false;
  for (const e of card.effects) {
    switch (e.kind) {
      case 'damage':
      case 'origin': {
        if (parried) break;
        const each = hitAmount(effectAmount(state, card, e), mult, tainted);
        const hits = e.kind === 'damage' ? (e.hits ?? 1) : 1;
        size = Math.max(size, each * hits);
        const pierce = e.kind === 'damage' && !!e.pierce;
        for (let i = 0; i < hits && foe.hp > 0; i++) {
          // Storm's pierce strikes past the block, which is left as it was.
          const { dealt, blocked } = pierce ? hit({ hp: foe.hp, block: 0 }, each) : hit(foe, each);
          if (pierce) foe.hp -= dealt;
          if (dealt + blocked > 0) wounded = true;
          events.push({ type: 'damage', target: 'foe', amount: dealt, blocked, weak, resisted });
        }
        // Kullervo's whole origin, sung, makes him lay down his sword.
        if (e.kind === 'origin' && ch.yieldsToSong && state.fragments >= 3 && !foe.calmed) {
          foe.calmed = true;
          foe.strength = 0;
          events.push({ type: 'status', target: 'foe', text: 'Lays down the sword' });
        }
        break;
      }
      case 'thorns':
        hero.thorns += e.amount;
        events.push({ type: 'status', target: 'hero', text: `Thorns ${hero.thorns}` });
        break;
      case 'trueOrigin':
        state.sung = true;
        state.outcome = 'won';
        events.push({ type: 'status', target: 'foe', text: 'The True Origin is sung' }, { type: 'end', outcome: 'won' });
        break;
      case 'block': {
        const amount = effectAmount(state, card, e);
        size = Math.max(size, amount);
        hero.block += amount;
        events.push({ type: 'block', target: 'hero', amount });
        break;
      }
      case 'heal': {
        const amount = effectAmount(state, card, e);
        size = Math.max(size, amount);
        const healed = Math.min(amount, hero.maxHp - hero.hp);
        hero.hp += healed;
        events.push({ type: 'heal', target: 'hero', amount: healed });
        overflow(state, amount - healed, events);
        break;
      }
      case 'cleanse': {
        const fevers = state.hand.filter((c) => cardById(c).source === 'curse');
        state.hand = state.hand.filter((c) => cardById(c).source !== 'curse');
        state.exhausted.push(...fevers);
        if (fevers.length || hero.venom) events.push({ type: 'status', target: 'hero', text: fevers.length ? `Burned away ${fevers.length} fever${fevers.length > 1 ? 's' : ''}` : 'Venom cleansed' });
        hero.venom = 0;
        break;
      }
      case 'sap': {
        const lost = Math.min(foe.strength, e.amount);
        foe.strength -= lost;
        if (lost) events.push({ type: 'status', target: 'foe', text: `-${lost} attack` });
        break;
      }
      case 'breath':
        hero.breath += e.amount;
        events.push({ type: 'breath', amount: e.amount });
        break;
      case 'draw':
        events.push({ type: 'draw', cards: draw(state, e.amount) });
        break;
      case 'weaken':
        foe.weakenPct = e.pct;
        foe.weakenLeft = e.rounds;
        events.push({ type: 'status', target: 'foe', text: `Weakened ${Math.round(e.pct * 100)}%` });
        break;
      case 'stun':
        foe.stunned = true;
        events.push({ type: 'status', target: 'foe', text: 'Bound!' });
        break;
    }
  }
  // Kullervo's wrath: a crafted thing that wounds him angers him (verses and Hiillos's own strikes don't).
  if (wounded && card.source === 'craft' && ch.wrath && !foe.calmed && foe.hp > 0) {
    foe.strength += ch.wrath;
    events.push({ type: 'status', target: 'foe', text: `Wrath: +${ch.wrath} attack` });
  }
  if (card.source === 'verse') state.lastVerse = size;
  // Singing Down: every so many verses, the challenger is sung into the swamp and loses its next move.
  if (card.source === 'verse' && state.mods.bindEvery > 0 && state.versesSung % state.mods.bindEvery === 0 && foe.hp > 0 && !foe.stunned && state.outcome === 'ongoing') {
    foe.stunned = true;
    events.push({ type: 'status', target: 'foe', text: 'Sung down: bound!' });
  }
  if (card.source === 'curse') events.push({ type: 'status', target: 'hero', text: 'Shook it off' });
  (card.exhaust ? state.exhausted : state.discard).push(id);
  checkEnd(state, events);
  if (state.outcome === 'ongoing') checkPhase(state, events);
  return events;
}

/** How hard Joukahainen's echo hits, before strength: a share of the last verse sung, and at least its minimum. */
export function echoAmount(state: DuelState, e: { pct: number; min: number }): number {
  return Math.max(e.min, Math.round(state.lastVerse * e.pct));
}

/** A foe effect's attack per hit before strength (0 if it doesn't attack). */
function baseAttack(state: DuelState, e: FoeEffect): number {
  if (e.kind === 'attack') return e.amount;
  if (e.kind === 'echo') return echoAmount(state, e);
  return 0;
}

/** How much the challenger's attack will hurt after strength and weakening (per hit). */
export function foeAttackAmount(state: DuelState, base: number): number {
  const f = state.foe;
  const weaken = f.weakenLeft > 0 ? f.weakenPct : 0;
  const lull = state.mods.lull && !state.foeHasAttacked ? 0.5 : 1;
  return Math.max(0, Math.round((base + f.strength) * (1 - weaken) * lull) - state.mods.ward);
}

/** Total damage the telegraphed move would do before block. */
export function incomingDamage(state: DuelState): number {
  if (state.foe.stunned) return 0;
  return state.foe.intent.effects.reduce((s, e) => (e.kind === 'attack' || e.kind === 'echo' ? s + foeAttackAmount(state, baseAttack(state, e)) * (e.kind === 'attack' ? (e.hits ?? 1) : 1) : s), 0);
}

/** Is the challenger's next move hidden from Hiillos (Märkähattu)? */
export const intentHidden = (state: DuelState): boolean => !!state.challenger.hidden && !state.foe.stunned;

/**
 * What Hiillos can expect the next move to do before block: the telegraphed damage, or for a hidden move the average
 * of what it might be (for the auto-player, which shouldn't see more than the player).
 */
export function expectedIncoming(state: DuelState): number {
  if (!intentHidden(state)) return incomingDamage(state);
  const real = state.foe.intent;
  const options = state.challenger.moves.filter((m) => m.weight > 0 && (m.phase ?? 1) === state.foe.phase);
  const total = options.reduce((s, m) => s + m.weight, 0);
  const avg = options.reduce((s, m) => {
    state.foe.intent = m;
    return s + incomingDamage(state) * m.weight;
  }, 0);
  state.foe.intent = real;
  return Math.round(avg / Math.max(1, total));
}

/** The hits the next move will land (for thorns), or the average for a hidden move. */
function expectedHits(state: DuelState): number {
  if (state.foe.stunned) return 0;
  const count = (m: FoeMove) => m.effects.reduce((s, e) => s + (e.kind === 'attack' ? (e.hits ?? 1) : e.kind === 'echo' ? 1 : 0), 0);
  if (!intentHidden(state)) return count(state.foe.intent);
  const options = state.challenger.moves.filter((m) => m.weight > 0 && (m.phase ?? 1) === state.foe.phase);
  return options.reduce((s, m) => s + count(m) * m.weight, 0) / Math.max(1, options.reduce((s, m) => s + m.weight, 0));
}

/** Fevers in hand burn when the round ends. */
export function feverBurn(state: DuelState): number {
  return state.hand.reduce((s, c) => s + (cardById(c).burn ?? 0), 0);
}

/** End Hiillos's round: discard the hand, let the challenger act, then start the next round. */
export function endRound(state: DuelState): DuelEvent[] {
  if (state.outcome !== 'ongoing') return [];
  const { hero, foe } = state;
  const events: DuelEvent[] = [];
  const burn = Math.min(hero.hp, feverBurn(state));
  if (burn > 0) {
    hero.hp -= burn;
    events.push({ type: 'damage', target: 'hero', amount: burn, blocked: 0 }, { type: 'status', target: 'hero', text: `Fever burns: -${burn}` });
    checkEnd(state, events);
    if (state.outcome !== 'ongoing') return events;
  }
  state.discard.push(...state.hand);
  state.hand = [];

  const move = foe.intent;
  foe.block = 0;
  if (foe.stunned) {
    foe.stunned = false;
    events.push({ type: 'stunned' });
  } else {
    events.push({ type: 'foeMove', move });
    let attacked = false;
    for (const e of move.effects) {
      switch (e.kind) {
        case 'attack':
        case 'echo':
          attacked = true;
          for (let i = 0; i < (e.kind === 'attack' ? (e.hits ?? 1) : 1) && hero.hp > 0 && foe.hp > 0; i++) {
            const { dealt, blocked } = hit(hero, foeAttackAmount(state, baseAttack(state, e)));
            events.push({ type: 'damage', target: 'hero', amount: dealt, blocked });
            // Iron Answer: a share of what the block stopped is struck back, past the foe's block.
            if (state.mods.answer > 0 && blocked > 0 && foe.hp > 0) {
              const back = Math.min(foe.hp, Math.round(blocked * state.mods.answer));
              foe.hp -= back;
              events.push({ type: 'damage', target: 'foe', amount: back, blocked: 0 }, { type: 'status', target: 'foe', text: `Answered: -${back}` });
            }
            // Copper rings back for every hit, blocked or not, past the foe's block.
            if (hero.thorns > 0) {
              const back = Math.min(foe.hp, Math.round(hero.thorns * tagMultiplier(['copper'], state.challenger).mult));
              foe.hp -= back;
              events.push({ type: 'damage', target: 'foe', amount: back, blocked: 0 });
            }
          }
          break;
        case 'shatter':
          if (hero.block > 0) events.push({ type: 'status', target: 'hero', text: `Block broken (${hero.block})` });
          hero.block = 0;
          break;
        case 'heal': {
          const healed = Math.min(e.amount, foe.maxHp - foe.hp);
          foe.hp += healed;
          if (healed) events.push({ type: 'heal', target: 'foe', amount: healed });
          break;
        }
        case 'taint': {
          const n = taint(state, e.count);
          events.push({ type: 'status', target: 'hero', text: n ? `${n} iron card${n > 1 ? 's' : ''} tainted` : 'No iron to taint' });
          break;
        }
        case 'fever':
          for (let i = 0; i < e.count; i++) state.drawPile.splice(state.rng.int(0, state.drawPile.length), 0, 'fever');
          events.push({ type: 'status', target: 'hero', text: `+${e.count} fever${e.count > 1 ? 's' : ''} in your deck` });
          break;
        case 'mute':
          hero.muteNext = true;
          events.push({ type: 'status', target: 'hero', text: 'Mocked' });
          break;
        case 'rot': {
          const lost = Math.min(e.amount, hero.maxHp - 1);
          hero.maxHp -= lost;
          hero.hp = Math.min(hero.hp, hero.maxHp);
          events.push({ type: 'status', target: 'hero', text: `Rot: -${lost} max vitality` });
          break;
        }
        case 'drowse':
          hero.drowse += e.amount;
          events.push({ type: 'status', target: 'hero', text: 'Drowsy' });
          break;
        case 'toll': {
          const taken = takeToll(state);
          if (taken) events.push({ type: 'status', target: 'hero', text: `Takes ${cardById(taken).name}` });
          break;
        }
        case 'venom':
          hero.venom += e.amount;
          events.push({ type: 'status', target: 'hero', text: `Venom ${hero.venom}` });
          break;
        case 'block':
          foe.block += e.amount;
          events.push({ type: 'block', target: 'foe', amount: e.amount });
          break;
        case 'strength':
          foe.strength += e.amount;
          events.push({ type: 'status', target: 'foe', text: `+${e.amount} attack` });
          break;
        case 'chill':
          hero.chill += e.amount;
          events.push({ type: 'status', target: 'hero', text: `Chilled` });
          break;
      }
    }
    if (attacked && foe.weakenLeft > 0) foe.weakenLeft--;
    if (attacked) state.foeHasAttacked = true;
  }
  checkEnd(state, events);
  if (state.outcome === 'ongoing') checkPhase(state, events);
  const rising = foe.phase === 2 ? (state.challenger.phase2?.rising ?? 0) : (state.challenger.rising ?? 0);
  if (rising && state.outcome === 'ongoing') {
    foe.strength += rising;
    events.push({ type: 'status', target: 'foe', text: `Rising: +${rising} attack` });
  }
  if (state.outcome !== 'ongoing') return events;
  if (state.round >= HERO.maxRounds) {
    state.outcome = 'lost';
    events.push({ type: 'status', target: 'hero', text: 'The night grows too long' }, { type: 'end', outcome: 'lost' });
    return events;
  }
  foe.intent = pickMove(state, move);
  events.push({ type: 'intent', move: foe.intent });
  events.push(...startRound(state));
  return events;
}

/**
 * The Hornet's taint: up to `count` untainted iron cards in the draw and discard piles are poisoned for the rest of the
 * duel (marked with TAINT_MARK). Returns how many.
 */
function taint(state: DuelState, count: number): number {
  const spots: { pile: string[]; i: number }[] = [];
  for (const pile of [state.drawPile, state.discard])
    pile.forEach((id, i) => {
      if (!isTainted(id) && cardById(id).tags.includes('iron')) spots.push({ pile, i });
    });
  state.rng.shuffle(spots);
  const chosen = spots.slice(0, count);
  for (const s of chosen) s.pile[s.i] = `${s.pile[s.i]!}${TAINT_MARK}`;
  return chosen.length;
}

/** The ferrywoman's toll: the dearest card in the discard pile (not a fever), gone for the rest of the duel. */
function takeToll(state: DuelState): string | null {
  const worth = (id: string) => {
    const c = cardById(id);
    return c.source === 'curse' ? -1 : c.cost * 10 + (c.source === 'base' ? 0 : 5);
  };
  const best = Math.max(-1, ...state.discard.map(worth));
  if (best < 0) return null;
  const options = state.discard.filter((id) => worth(id) === best);
  const taken = state.rng.pick(options);
  state.discard.splice(state.discard.indexOf(taken), 1);
  state.exhausted.push(taken);
  state.tolled.push(taken);
  return taken;
}

// ---------------------------------------------------------------- a simple player, for balance and tests

/**
 * A reasonable but not clever player: block what is coming when it would hurt, otherwise hit as hard as possible,
 * heal when low. Used by tools/balance.ts to tune the numbers.
 */
export function autoPlayRound(state: DuelState): DuelEvent[] {
  const events: DuelEvent[] = [];
  for (let guard = 0; guard < 20 && state.outcome === 'ongoing'; guard++) {
    const choice = chooseCard(state);
    if (choice < 0) break;
    events.push(...playCard(state, choice));
  }
  return events;
}

function chooseCard(state: DuelState): number {
  const playable = state.hand.map((id, i) => ({ i, id, c: cardById(id) })).filter(({ i }) => canPlay(state, i));
  if (playable.length === 0) return -1;
  const { hero, foe } = state;
  const ch = state.challenger;
  const incoming = expectedIncoming(state);
  const shatters = !intentHidden(state) && !foe.stunned && foe.intent.effects.some((e) => e.kind === 'shatter');
  const score = ({ id, c }: { id: string; c: CardDef }): number => {
    if (c.effects.some((e) => e.kind === 'trueOrigin')) return 2000; // the ending of song
    const toll = cardToll(state, id);
    if (toll >= hero.hp) return 0;
    const dmg = cardDamage(state, c, ch, id);
    const pierce = c.effects.some((e) => e.kind === 'damage' && e.pierce);
    if (dmg > 0 && dmg >= foe.hp + (pierce ? 0 : foe.block)) return 1000; // finishing blow
    let s = Math.max(0, dmg - (pierce ? 0 : foe.block * 0.5));
    // A parry waiting: spend the cheapest, weakest damage card on it.
    if (foe.parryReady && dealsDamage(c)) s = Math.max(2, 14 - cardDamage({ ...state, foe: { ...foe, parryReady: false } }, c, ch, id) * 0.4);
    const threat = shatters ? 0 : Math.max(0, incoming - hero.block);
    for (const e of c.effects) {
      // Iron Answer: block that meets a hit also strikes back.
      if (e.kind === 'block') s += Math.min(effectAmount(state, c, e), threat) * (1.1 + state.mods.answer);
      if (e.kind === 'heal') {
        const amount = effectAmount(state, c, e);
        s += Math.min(amount, hero.maxHp - hero.hp) * (hero.hp < hero.maxHp * 0.5 ? 1.2 : 0.4);
        // Weeping Kantele: what spills past full is block.
        if (state.mods.overflow) s += Math.min(Math.max(0, amount - (hero.maxHp - hero.hp)), threat) * 1.1;
      }
      if (e.kind === 'breath') s += 8;
      if (e.kind === 'draw') s += 3;
      if (e.kind === 'stun') s += incoming * 0.9;
      if (e.kind === 'weaken') s += incoming * e.pct * 1.5;
      if (e.kind === 'cleanse') s += state.hand.filter((x) => cardById(x).source === 'curse').length * 4 + hero.venom * 3;
      if (e.kind === 'sap') s += Math.min(e.amount, foe.strength) * 2;
      if (e.kind === 'thorns') s += e.amount * expectedHits(state) * tagMultiplier(['copper'], ch).mult;
      if (e.kind === 'origin' && ch.yieldsToSong && state.fragments >= 3 && !foe.calmed) s += foe.strength * 3 + 10;
    }
    if (c.burn) s += c.burn + 2;
    // Kullervo's wrath: a crafted blow makes every one of his later attacks harder.
    if (ch.wrath && !foe.calmed && c.source === 'craft' && dmg > 0) s -= ch.wrath * 1.5;
    s -= toll * 1.2;
    return s / Math.max(0.6, cardCost(state, c));
  };
  const best = playable.reduce((a, b) => (score(b) > score(a) ? b : a));
  return score(best) > 0 ? best.i : -1;
}

/** Play a whole duel with autoPlayRound. */
export function simulateDuel(input: DuelInput, seed: string): DuelState {
  const { state } = startDuel(input, seed);
  while (state.outcome === 'ongoing') {
    autoPlayRound(state);
    endRound(state);
  }
  return state;
}
