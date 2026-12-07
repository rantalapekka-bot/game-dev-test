/**
 * The human's duels, read back from the play logs in playtests/ (not playtests/auto) and rebuilt with today's rules.
 * Used by tools/replay.ts (the calibration) and tools/balance.ts (what a run like the human's would meet).
 *
 * Every log is read in order, and each campaign is followed through them (a continued campaign spans several logs):
 * its talents, buildings, gear found and worn, ember verses, words, wounds, what Old Hilja remembered and the
 * challengers beaten. At each `duel.start` the campaign is rebuilt as it stood. The deck and the fragments are the ones
 * the human took in; older builds had no gear slots, so some decks are bigger than today allows.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cardById, CARDS, challengerById, louhiChallenger, type ChallengerDef, type FoeMove } from '../src/game/data/cards';
import { BUILDINGS, GROWTH, TALENTS, type BuildingId, type TalentId } from '../src/game/data/progress';
import { GEAR, gearById, type GearId } from '../src/game/data/gear';
import { HIILLOS_VERSES } from '../src/game/data/story';
import { actOf, gearSlots, heroMods, newCampaign, scaledChallenger, startVitality, vitality, type Campaign } from '../src/game/systems/campaign';
import type { DuelInput } from '../src/game/systems/duel';
import { withBook } from './book';
import { rememberedFoe } from '../src/game/systems/remember';

// Log entries are free-form JSON; this tool reads the fields it knows about.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type E = { t: number; type: string } & Record<string, any>;

function read(file: string): E[] {
  const out: E[] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line) as E);
    } catch {
      // A torn line: skip it.
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** What the logs tell of a campaign so far. */
interface Tracked {
  talents: TalentId[];
  buildings: Record<BuildingId, number>;
  /** Gear found, in the order found (the first of a kind is worn at once: systems/gear.ts takeGear). */
  gear: Partial<Record<GearId, number>>;
  worn: Campaign['worn'] | null;
  origin: string[];
  /** An ember was lifted this moon: its verse counts from this moon's duel. */
  ember: boolean;
  words: string[];
  remembered: number;
  wounds: number;
  beaten: string[];
}

const blank = (): Tracked => ({
  talents: [],
  buildings: Object.fromEntries(BUILDINGS.map((b) => [b.id, b.startLevel])) as Record<BuildingId, number>,
  gear: {},
  worn: null,
  origin: [],
  ember: false,
  words: [],
  remembered: 0,
  wounds: 0,
  beaten: [],
});

/** One human duel, as the logs tell it. */
export interface HumanDuel {
  file: string;
  /** The campaign's seed. */
  campaign: string;
  moon: number;
  /** The act whose challenger it was, by the moon; Louhi's finale is 4. */
  act: number;
  challenger: string;
  /** The challenger before moon scaling (Louhi with what this run beat). */
  def: ChallengerDef;
  deck: string[];
  fragments: number;
  /** Cards in the logged deck this build no longer has (left out). */
  dropped: string[];
  /** The rungs Old Hilja remembered in this campaign. */
  remembered: number;
  /** What was logged, to tell where today's rules differ. */
  logged: { vitality: number; foeHp: number | null };
  /** The challenger's moves as the human saw them telegraphed, scaled as they were then (by id). */
  seen: Record<string, FoeMove>;
  human: { outcome: string; hp: number; round: number; sung: boolean };
  tracked: Tracked;
}

/** The campaign as it stood at a duel, by today's rules, with `rungs` remembered. */
export function campaignAt(d: HumanDuel, rungs: number): Campaign {
  const t = d.tracked;
  const c = newCampaign(d.campaign);
  c.moon = d.moon;
  c.hiillos.talents = t.talents.filter((id) => TALENTS.some((x) => x.id === id));
  c.hiillos.xp = 0;
  c.buildings = { ...t.buildings };
  c.gear = { ...t.gear };
  if (t.worn) c.worn = { ...t.worn };
  for (const id of Object.keys(t.gear) as GearId[]) {
    const slot = gearById(id).slot;
    if (!c.worn[slot]) c.worn[slot] = id;
  }
  c.origin = [...t.origin];
  if (t.ember) {
    const next = HIILLOS_VERSES.find((v) => !c.origin.includes(v.id));
    if (next) c.origin.push(next.id);
  }
  c.words = [...t.words];
  c.remembered = rungs;
  c.wounds = t.wounds;
  return c;
}

/**
 * A human duel's input by today's rules. `rungs`: the remembrances to give ('logged': what the human had). A book the
 * human didn't have is added as tools/book.ts `withBook` does (its talent point goes to the first talent that can be
 * learned). `foe` changes the scaled challenger (the handicap).
 */
export function humanInput(d: HumanDuel, rungs: number | 'logged' = 'logged', foe: (c: ChallengerDef) => ChallengerDef = (c) => c): DuelInput {
  const have = rungs === 'logged' ? d.remembered : rungs;
  const c = campaignAt(d, Math.min(have, d.remembered));
  let deck = withinSlots(d.deck, gearSlots(c));
  if (have > d.remembered) {
    // XP for exactly the talents he had, so the gift point is the one to spend: on the first talent that can be learned.
    c.hiillos.xp = GROWTH.levels[Math.min(c.hiillos.talents.length, GROWTH.levels.length - 1)]!;
    deck = withBook(c, deck, have, TALENTS.map((t) => t.id), d.tracked.beaten.at(-1) ?? 'pakkanen');
  }
  return {
    challenger: foe(rememberedFoe(scaledChallenger(d.def, d.moon), c.remembered)),
    deck,
    vitality: vitality(c),
    startHp: startVitality(c),
    fragments: d.fragments,
    mods: heroMods(c),
    frostMastered: c.words.includes('Frost'),
  };
}

/**
 * The deck with no more crafted cards than today's gear slots: the first three logs (v0.6, before the slots) took in up
 * to 26. What a player would keep is a guess: one of each kind in turn, in the order the log lists them, so the mix stays.
 */
export function withinSlots(deck: readonly string[], slots: number): string[] {
  const crafted = deck.filter((id) => cardById(id).source === 'craft');
  if (crafted.length <= slots) return [...deck];
  const kinds = [...new Set(crafted)];
  const left = new Map(kinds.map((k) => [k, crafted.filter((x) => x === k).length]));
  const keep: string[] = [];
  while (keep.length < slots)
    for (const k of kinds) {
      if (keep.length >= slots || !left.get(k)) continue;
      keep.push(k);
      left.set(k, left.get(k)! - 1);
    }
  return [...deck.filter((id) => cardById(id).source !== 'craft'), ...keep];
}

/** The challengers' growth in the builds the human played (v0.6 to v0.10), before the rebalance of 2026-12-07. */
const PLAYED_GROWTH = { vitality: 1, hit: 1, moonScale: 0.3, moonHit: 0.05 };

/**
 * The challenger as the human met it: its vitality and every move he saw telegraphed as the log has them, and the moves
 * he never saw scaled by the growth of his builds (PLAYED_GROWTH). The handicap is measured against this
 * (tools/replay.ts), so retuning the challengers doesn't change how good the human was.
 */
export function playedChallenger(d: HumanDuel): ChallengerDef {
  const g = PLAYED_GROWTH;
  const hit = g.hit * (1 + g.moonHit * (d.moon - 1));
  return {
    ...d.def,
    vitality: d.logged.foeHp ?? Math.round(d.def.vitality * g.vitality * (1 + g.moonScale * (d.moon - 1))),
    moves: d.def.moves.map((m) => d.seen[m.id] ?? { ...m, effects: m.effects.map((e) => (e.kind === 'attack' ? { ...e, amount: Math.round(e.amount * hit) } : e)) }),
  };
}

/** Every human duel in the play logs, in the order played. */
export function loadHumanDuels(dir = join(process.cwd(), 'playtests')): HumanDuel[] {
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')).sort() : [];
  const campaigns = new Map<string, Tracked>();
  const duels: HumanDuel[] = [];
  for (const file of files) {
    const es = read(join(dir, file));
    let current = '';
    const track = (seed: string): Tracked => {
      current = seed;
      if (!campaigns.has(seed)) campaigns.set(seed, blank());
      return campaigns.get(seed)!;
    };
    const now = (): Tracked => track(current);
    for (let i = 0; i < es.length; i++) {
      const e = es[i]!;
      switch (e.type) {
        case 'session':
        case 'continue':
          track(e.seed);
          break;
        case 'remembered':
          now().remembered = e.rungs;
          break;
        case 'journey.start': {
          const c = track(e.seed);
          if (e.buildings) c.buildings = { ...c.buildings, ...e.buildings };
          if (e.hiillos?.talents) c.talents = [...e.hiillos.talents];
          if (Array.isArray(e.origin)) c.origin = [...e.origin];
          c.ember = false;
          break;
        }
        case 'action':
          if (e.id === 'search' && Array.isArray(e.msgs) && String(e.msgs[0]).startsWith('You lift the ember')) now().ember = true;
          break;
        case 'talent':
          now().talents = [...e.talents];
          break;
        case 'village.start':
        case 'village.done': {
          const c = now();
          if (e.buildings) c.buildings = { ...c.buildings, ...e.buildings };
          if (e.talents) c.talents = [...e.talents];
          if (e.gear) for (const [id, level] of Object.entries(e.gear as Record<string, number>)) if (GEAR.some((g) => g.id === id)) c.gear[id as GearId] = level;
          break;
        }
        case 'gear.wear':
          now().worn = { ...e.worn };
          break;
        case 'gear.upgrade':
          now().gear[e.gear as GearId] = e.level;
          break;
        case 'moon.end':
          if (Array.isArray(e.words)) now().words = [...e.words];
          break;
        case 'moon.result':
          if (typeof e.wounds === 'number') now().wounds = e.wounds;
          break;
        case 'duel.end':
          if (e.outcome === 'won') now().beaten.push(e.challenger);
          break;
        case 'duel.start': {
          const [seed, moonPart] = String(e.seed).split(':moon');
          const moon = Number(moonPart ?? 1);
          const t = track(seed!);
          const end = es.slice(i + 1).find((x) => x.type === 'duel.end');
          const result = es.slice(i + 1).find((x) => x.type === 'moon.result');
          const first = es.slice(i + 1).find((x) => x.type === 'duel.step' && x.cause === 'start');
          if (!end) break;
          const seen: Record<string, FoeMove> = {};
          for (const x of es.slice(i + 1, es.indexOf(end)))
            if (x.type === 'duel.step') for (const ev of x.events ?? []) if (ev.type === 'intent' && ev.move?.id) seen[ev.move.id] = ev.move;
          duels.push({
            file,
            campaign: seed!,
            moon,
            act: e.challenger === 'louhi' ? 4 : actOf(Math.min(moon, 9)),
            challenger: e.challenger,
            def: e.challenger === 'louhi' ? louhiChallenger(t.beaten) : challengerById(e.challenger),
            deck: (e.deck as string[]).filter((id) => CARDS[id]),
            fragments: e.fragments,
            dropped: (e.deck as string[]).filter((id) => !CARDS[id]),
            remembered: t.remembered,
            logged: { vitality: e.vitality, foeHp: first?.foe?.hp ?? null },
            seen,
            human: { outcome: end.outcome, hp: end.heroHp, round: end.round, sung: !!result?.sung || (end.outcome === 'won' && end.foeHp > 0) },
            tracked: structuredClone(t),
          });
          break;
        }
      }
    }
  }
  return duels;
}
