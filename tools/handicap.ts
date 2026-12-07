import type { ChallengerDef } from '../src/game/data/cards';

/**
 * A challenger at a share `k` of its strength: its vitality and every attack (and Joukahainen's echo) times k. The
 * replay tool finds the k at which the auto-player does as well as the human did (tools/replay.ts), and the balance
 * tool uses it to show what a human like that would get (tools/balance.ts).
 */
export function handicapped(def: ChallengerDef, k: number): ChallengerDef {
  if (k === 1) return def;
  return {
    ...def,
    vitality: Math.max(1, Math.round(def.vitality * k)),
    moves: def.moves.map((m) => ({
      ...m,
      effects: m.effects.map((e) => (e.kind === 'attack' ? { ...e, amount: Math.round(e.amount * k) } : e.kind === 'echo' ? { ...e, min: Math.round(e.min * k), pct: e.pct * k } : e)),
    })),
  };
}

/**
 * How much better than the auto-player the human plays, by act (4: Louhi), measured by tools/replay.ts on his 26 duels
 * (2026-12-07): the share of a challenger's strength at which the auto-player does as well as he did. Act I is about
 * even. In Acts II and III he ended most duels near full vitality, which only bounds his handicap, so these are
 * assumptions at the top of what was measured: a better player than this will find the game easier than the targets.
 */
export const HUMAN_HANDICAP: Record<number, number> = { 1: 1, 2: 0.8, 3: 0.75, 4: 0.75 };
