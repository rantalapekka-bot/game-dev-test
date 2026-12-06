import { Rng } from '../../engine/rng';
import { cardById, HERO, type CardDef, type CardEffect, type ChallengerDef, type FoeEffect, type FoeMove, type Tag } from '../data/cards';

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
  vitality: number;
  /** Origin fragments found (0-3): powers the Song of Origin. */
  fragments: number;
  /** Bonuses from Hiillos's talents and the village (systems/campaign.ts). */
  mods?: Partial<HeroMods>;
}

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
}

export const NO_MODS: HeroMods = { firstBreath: 0, strikeBonus: 0, ironBonus: 0, fireBonus: 0, verseMult: 1, originBonus: 0, regen: 0, lull: false, healBonus: 0, verseBonus: 0, breathRounds: 0, ward: 0 };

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
  | { type: 'end'; outcome: Outcome };

export function startDuel(input: DuelInput, seed: string): { state: DuelState; events: DuelEvent[] } {
  const rng = new Rng(`duel:${seed}`);
  const deck = [...input.deck];
  rng.shuffle(deck);
  const state: DuelState = {
    challenger: input.challenger,
    fragments: input.fragments,
    round: 0,
    hero: { hp: input.vitality, maxHp: input.vitality, block: 0, breath: 0, chill: 0, venom: 0, muteNext: false, muted: false, drowse: 0 },
    foe: {
      hp: input.challenger.vitality,
      maxHp: input.challenger.vitality,
      block: 0,
      strength: 0,
      weakenPct: 0,
      weakenLeft: 0,
      stunned: false,
      intent: input.challenger.moves[0]!,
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
  };
  state.foe.intent = pickMove(state, null);
  const events: DuelEvent[] = [{ type: 'intent', move: state.foe.intent }];
  events.push(...startRound(state));
  return { state, events };
}

function pickMove(state: DuelState, last: FoeMove | null): FoeMove {
  const moves = state.challenger.moves;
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
  h.block = 0;
  h.breath = Math.max(0, HERO.breath - h.chill + (state.round === 1 ? state.mods.firstBreath : 0) + (state.round <= state.mods.breathRounds ? 1 : 0));
  const events: DuelEvent[] = [{ type: 'round', round: state.round }];
  if (state.round > 1 && state.mods.regen > 0 && h.hp < h.maxHp) {
    const healed = Math.min(state.mods.regen, h.maxHp - h.hp);
    h.hp += healed;
    events.push({ type: 'heal', target: 'hero', amount: healed });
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
  else return;
  events.push({ type: 'end', outcome: state.outcome });
}

/** What a card costs to play right now (verses cost more while Hiillos is mocked). */
export function cardCost(state: DuelState, card: CardDef): number {
  return card.cost + (state.hero.muted && card.source === 'verse' ? 1 : 0);
}

export function canPlay(state: DuelState, handIndex: number): boolean {
  const id = state.hand[handIndex];
  return state.outcome === 'ongoing' && id !== undefined && cardCost(state, cardById(id)) <= state.hero.breath;
}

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

/** Damage a card would deal right now (for previews and the balance policy), against what is known of the foe. */
export function cardDamage(state: DuelState, card: CardDef, foe: ChallengerDef = state.challenger): number {
  const { mult } = tagMultiplier(card.tags, foe);
  let total = 0;
  for (const e of card.effects) {
    if (e.kind === 'damage') total += Math.round(effectAmount(state, card, e) * mult) * (e.hits ?? 1);
    if (e.kind === 'origin') total += Math.round(effectAmount(state, card, e) * mult);
  }
  return total;
}

export function playCard(state: DuelState, handIndex: number): DuelEvent[] {
  if (!canPlay(state, handIndex)) return [];
  const id = state.hand[handIndex]!;
  const card = cardById(id);
  const { hero, foe } = state;
  state.hand.splice(handIndex, 1);
  hero.breath -= cardCost(state, card);
  const events: DuelEvent[] = [{ type: 'play', card: id }];
  const { mult, weak, resisted } = tagMultiplier(card.tags, state.challenger);
  /** The verse's size, for Joukahainen's echo: its damage, block or healing, whichever is biggest. */
  let size = 0;
  for (const e of card.effects) {
    switch (e.kind) {
      case 'damage':
      case 'origin': {
        const base = effectAmount(state, card, e);
        const hits = e.kind === 'damage' ? (e.hits ?? 1) : 1;
        size = Math.max(size, Math.round(base * mult) * hits);
        for (let i = 0; i < hits; i++) {
          const { dealt, blocked } = hit(foe, Math.round(base * mult));
          events.push({ type: 'damage', target: 'foe', amount: dealt, blocked, weak, resisted });
        }
        break;
      }
      case 'block': {
        const amount = effectAmount(state, card, e);
        size = Math.max(size, amount);
        hero.block += amount;
        events.push({ type: 'block', target: 'hero', amount });
        break;
      }
      case 'heal': {
        size = Math.max(size, effectAmount(state, card, e));
        const healed = Math.min(effectAmount(state, card, e), hero.maxHp - hero.hp);
        hero.hp += healed;
        events.push({ type: 'heal', target: 'hero', amount: healed });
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
  if (card.source === 'verse') state.lastVerse = size;
  if (card.source === 'curse') events.push({ type: 'status', target: 'hero', text: 'Shook it off' });
  (card.exhaust ? state.exhausted : state.discard).push(id);
  checkEnd(state, events);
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
          for (let i = 0; i < (e.kind === 'attack' ? (e.hits ?? 1) : 1); i++) {
            const { dealt, blocked } = hit(hero, foeAttackAmount(state, baseAttack(state, e)));
            events.push({ type: 'damage', target: 'hero', amount: dealt, blocked });
          }
          break;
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
  if (state.challenger.rising) {
    foe.strength += state.challenger.rising;
    events.push({ type: 'status', target: 'foe', text: `Rising: +${state.challenger.rising} attack` });
  }
  checkEnd(state, events);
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
  const playable = state.hand.map((id, i) => ({ i, c: cardById(id) })).filter(({ i }) => canPlay(state, i));
  if (playable.length === 0) return -1;
  const { hero, foe } = state;
  const score = ({ c }: { c: CardDef }): number => {
    const dmg = cardDamage(state, c);
    if (dmg >= foe.hp + foe.block) return 1000; // finishing blow
    let s = Math.max(0, dmg - foe.block * 0.5);
    const threat = Math.max(0, incomingDamage(state) - hero.block);
    for (const e of c.effects) {
      if (e.kind === 'block') s += Math.min(effectAmount(state, c, e), threat) * 1.1;
      if (e.kind === 'heal') s += Math.min(effectAmount(state, c, e), hero.maxHp - hero.hp) * (hero.hp < hero.maxHp * 0.5 ? 1.2 : 0.4);
      if (e.kind === 'breath') s += 8;
      if (e.kind === 'draw') s += 3;
      if (e.kind === 'stun') s += incomingDamage(state) * 0.9;
      if (e.kind === 'weaken') s += incomingDamage(state) * e.pct * 1.5;
      if (e.kind === 'cleanse') s += state.hand.filter((x) => cardById(x).source === 'curse').length * 4 + hero.venom * 3;
      if (e.kind === 'sap') s += Math.min(e.amount, foe.strength) * 2;
    }
    if (c.burn) s += c.burn + 2;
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
