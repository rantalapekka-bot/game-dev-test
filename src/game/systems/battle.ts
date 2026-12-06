import { Rng } from '../../engine/rng';

/**
 * The contest simulation: a pure, deterministic function from (loadout, challenger, origin knowledge, seed)
 * to a BattleLog. The contest scene only replays the log, so battles can be unit tested and simulated
 * thousands of times for balancing without rendering anything.
 */

export type Side = 'champion' | 'challenger';

export type VerseEffect =
  | { kind: 'damage'; amount: number }
  | { kind: 'damageStun'; amount: number; seconds: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'ward'; amount: number }
  | { kind: 'weaken'; pct: number; seconds: number };

export interface VerseDef {
  id: string;
  name: string;
  /** The words it's composed from. */
  words: string[];
  breathCost: number;
  cooldown: number;
  /** Elements and themes ("fire", "frost"…) matched against challenger weaknesses. */
  tags: string[];
  effect: VerseEffect;
  description: string;
}

export interface ChampionStats {
  name: string;
  vitality: number;
  breath: number;
  /** Breath regained per second. */
  breathRegen: number;
  attack: number;
  armor: number;
  /** Seconds between basic attacks. */
  attackInterval: number;
  critChance: number;
}

export interface Loadout {
  champion: ChampionStats;
  /** Verses in the order they'll be sung. */
  verses: VerseDef[];
}

export type ChallengerAbilityEffect = { kind: 'damage'; amount: number } | { kind: 'heal'; amount: number } | { kind: 'enrage'; pct: number };

export interface ChallengerAbility {
  name: string;
  /** Used every N seconds (first use after N seconds). */
  every: number;
  effect: ChallengerAbilityEffect;
}

export interface ChallengerDef {
  id: string;
  name: string;
  vitality: number;
  attack: number;
  armor: number;
  attackInterval: number;
  weaknesses: string[];
  abilities: ChallengerAbility[];
  description: string;
}

export interface ContestInput {
  loadout: Loadout;
  challenger: ChallengerDef;
  /** Origin fragments known about this challenger, 0 to 3. Three means the origin is complete. */
  originFragments: number;
}

export interface Snapshot {
  champHp: number;
  champMaxHp: number;
  breath: number;
  maxBreath: number;
  ward: number;
  foeHp: number;
  foeMaxHp: number;
}

type EventBody =
  | { kind: 'start' }
  | { kind: 'binding'; seconds: number }
  | { kind: 'attack'; by: Side; amount: number; crit: boolean }
  | { kind: 'verse'; verseId: string; name: string }
  | { kind: 'ability'; name: string }
  | { kind: 'damage'; target: Side; amount: number; weakness: boolean; absorbed: number }
  | { kind: 'heal'; target: Side; amount: number }
  | { kind: 'ward'; amount: number }
  | { kind: 'stun'; target: Side; seconds: number }
  | { kind: 'weaken'; target: Side; pct: number; seconds: number }
  | { kind: 'enrage'; pct: number }
  | { kind: 'end'; winner: Side; reason: 'defeat' | 'timeout' };

/** Every event carries the time and the state right after it, so a replay never has to recompute anything. */
export type BattleEvent = EventBody & { t: number; state: Snapshot };

export interface BattleLog {
  seed: string;
  events: BattleEvent[];
  winner: Side;
  duration: number;
}

export const BATTLE_RULES = {
  step: 0.05,
  maxTime: 60,
  /** Minimum gap between the champion's actions, so the cutscene stays readable. */
  actionLock: 0.5,
  critMultiplier: 1.6,
  weaknessMultiplier: 1.5,
  variance: 0.1,
  /** Each known origin fragment (1-2) weakens the challenger's vitality and attack by this much. */
  fragmentWeaken: 0.1,
  /** A complete origin binds (stuns) the challenger at the start for this many seconds. */
  bindingSeconds: 3,
};

export function simulateContest(input: ContestInput, seed: string): BattleLog {
  const R = BATTLE_RULES;
  const rng = new Rng(`contest:${seed}`);
  const { champion, verses } = input.loadout;
  const ch = input.challenger;
  const frags = Math.max(0, Math.min(3, Math.floor(input.originFragments)));
  const foeScale = 1 - R.fragmentWeaken * Math.min(frags, 2);

  // Mutable battle state.
  const s = {
    champHp: champion.vitality,
    champMaxHp: champion.vitality,
    breath: champion.breath,
    maxBreath: champion.breath,
    ward: 0,
    foeHp: Math.round(ch.vitality * foeScale),
    foeMaxHp: Math.round(ch.vitality * foeScale),
  };
  let foeAttack = ch.attack * foeScale;
  let t = 0;
  let champAttackTimer = champion.attackInterval;
  let foeAttackTimer = ch.attackInterval;
  let champLock = 0;
  let foeStun = 0;
  let foeWeakPct = 0;
  let foeWeakLeft = 0;
  let verseIndex = 0;
  const cooldowns = verses.map(() => 0);
  const abilityTimers = ch.abilities.map((a) => a.every);
  const events: BattleEvent[] = [];

  const snap = (): Snapshot => ({
    champHp: Math.max(0, Math.round(s.champHp)),
    champMaxHp: s.champMaxHp,
    breath: Math.round(s.breath * 10) / 10,
    maxBreath: s.maxBreath,
    ward: Math.round(s.ward),
    foeHp: Math.max(0, Math.round(s.foeHp)),
    foeMaxHp: s.foeMaxHp,
  });
  const emit = (e: EventBody) => events.push({ ...e, t: Math.round(t * 1000) / 1000, state: snap() } as BattleEvent);
  const vary = (n: number) => n * (1 + rng.float(-R.variance, R.variance));

  const hitFoe = (raw: number, weakness: boolean) => {
    const amount = Math.max(1, Math.round(raw));
    s.foeHp -= amount;
    emit({ kind: 'damage', target: 'challenger', amount, weakness, absorbed: 0 });
  };
  const hitChampion = (raw: number) => {
    let amount = Math.max(1, Math.round(raw));
    const absorbed = Math.min(s.ward, amount);
    s.ward -= absorbed;
    amount -= absorbed;
    s.champHp -= amount;
    emit({ kind: 'damage', target: 'champion', amount, weakness: false, absorbed });
  };

  emit({ kind: 'start' });
  if (frags >= 3) {
    foeStun = R.bindingSeconds;
    emit({ kind: 'binding', seconds: R.bindingSeconds });
  }

  let winner: Side | null = null;
  let reason: 'defeat' | 'timeout' = 'defeat';

  while (winner === null) {
    t += R.step;
    s.breath = Math.min(s.maxBreath, s.breath + champion.breathRegen * R.step);
    champLock = Math.max(0, champLock - R.step);
    champAttackTimer -= R.step;
    for (let i = 0; i < cooldowns.length; i++) cooldowns[i] = Math.max(0, cooldowns[i]! - R.step);
    if (foeWeakLeft > 0) {
      foeWeakLeft -= R.step;
      if (foeWeakLeft <= 0) foeWeakPct = 0;
    }

    // --- Champion: sing the next verse in order if possible, otherwise a basic attack. ---
    if (champLock <= 0 && verses.length > 0) {
      const v = verses[verseIndex]!;
      if (cooldowns[verseIndex]! <= 0 && s.breath >= v.breathCost) {
        s.breath -= v.breathCost;
        cooldowns[verseIndex] = v.cooldown;
        verseIndex = (verseIndex + 1) % verses.length;
        champLock = R.actionLock;
        emit({ kind: 'verse', verseId: v.id, name: v.name });
        const weak = v.tags.some((tag) => ch.weaknesses.includes(tag));
        const mult = weak ? R.weaknessMultiplier : 1;
        const e = v.effect;
        switch (e.kind) {
          case 'damage':
            hitFoe(vary(e.amount) * mult, weak);
            break;
          case 'damageStun':
            hitFoe(vary(e.amount) * mult, weak);
            foeStun = Math.max(foeStun, e.seconds);
            emit({ kind: 'stun', target: 'challenger', seconds: e.seconds });
            break;
          case 'heal': {
            const amount = Math.min(Math.round(e.amount), s.champMaxHp - Math.round(s.champHp));
            s.champHp += amount;
            emit({ kind: 'heal', target: 'champion', amount });
            break;
          }
          case 'ward':
            s.ward += e.amount;
            emit({ kind: 'ward', amount: e.amount });
            break;
          case 'weaken':
            foeWeakPct = e.pct;
            foeWeakLeft = e.seconds;
            emit({ kind: 'weaken', target: 'challenger', pct: e.pct, seconds: e.seconds });
            break;
        }
      }
    }
    if (s.foeHp <= 0) {
      winner = 'champion';
      break;
    }
    if (champLock <= 0 && champAttackTimer <= 0) {
      champAttackTimer = champion.attackInterval;
      champLock = R.actionLock;
      const crit = rng.chance(champion.critChance);
      const raw = Math.max(1, vary(champion.attack) - ch.armor) * (crit ? R.critMultiplier : 1);
      const amount = Math.max(1, Math.round(raw));
      emit({ kind: 'attack', by: 'champion', amount, crit });
      hitFoe(amount, false);
    }
    if (s.foeHp <= 0) {
      winner = 'champion';
      break;
    }

    // --- Challenger ---
    if (foeStun > 0) {
      foeStun -= R.step;
    } else {
      foeAttackTimer -= R.step;
      for (let i = 0; i < ch.abilities.length; i++) {
        abilityTimers[i]! -= R.step;
        if (abilityTimers[i]! <= 0) {
          const a = ch.abilities[i]!;
          abilityTimers[i] = a.every;
          emit({ kind: 'ability', name: a.name });
          if (a.effect.kind === 'damage') hitChampion(vary(a.effect.amount) * (1 - foeWeakPct));
          else if (a.effect.kind === 'heal') {
            const amount = Math.min(Math.round(a.effect.amount), s.foeMaxHp - Math.round(s.foeHp));
            s.foeHp += amount;
            emit({ kind: 'heal', target: 'challenger', amount });
          } else {
            foeAttack *= 1 + a.effect.pct;
            emit({ kind: 'enrage', pct: a.effect.pct });
          }
        }
      }
      if (foeAttackTimer <= 0) {
        foeAttackTimer = ch.attackInterval;
        const raw = Math.max(1, vary(foeAttack) * (1 - foeWeakPct) - champion.armor);
        emit({ kind: 'attack', by: 'challenger', amount: Math.round(raw), crit: false });
        hitChampion(raw);
      }
    }
    if (s.champHp <= 0) {
      winner = 'challenger';
      break;
    }
    if (t >= R.maxTime) {
      reason = 'timeout';
      // On timeout the side with the larger share of its health left wins; ties go to the challenger.
      winner = s.champHp / s.champMaxHp > s.foeHp / s.foeMaxHp ? 'champion' : 'challenger';
    }
  }

  emit({ kind: 'end', winner, reason });
  return { seed, events, winner, duration: t };
}

/**
 * Contest v1: the loadout is picked automatically. Verses that hit a weakness come first, then
 * by expected value per breath. Only `slots` verses are taken.
 */
export function autoPickVerses(available: VerseDef[], challenger: ChallengerDef, slots: number): VerseDef[] {
  const score = (v: VerseDef): number => {
    const weak = v.tags.some((t) => challenger.weaknesses.includes(t));
    const e = v.effect;
    const value =
      e.kind === 'damage' || e.kind === 'damageStun'
        ? e.amount * (weak ? BATTLE_RULES.weaknessMultiplier : 1) + (e.kind === 'damageStun' ? e.seconds * 6 : 0)
        : e.kind === 'heal'
          ? e.amount * 0.8
          : e.kind === 'ward'
            ? e.amount * 0.9
            : e.pct * 60;
    return value / Math.max(1, v.breathCost) + (weak ? 10 : 0);
  };
  return [...available].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id)).slice(0, Math.max(0, slots));
}
