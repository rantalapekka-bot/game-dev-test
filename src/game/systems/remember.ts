import { WORDS, type ChallengerDef } from '../data/cards';
import { HIILLOS_VERSES } from '../data/story';
import type { Lore } from '../lore';
import { tally } from '../lore';
import type { Campaign } from './campaign';

/**
 * Old Hilja's Tally (docs/design/act3.md §7, design B; the human: "Sounds good"): what earlier campaigns found makes a
 * new one stronger. Everything in the lore book counts once (lore.ts `tally`), and at each milestone Old Hilja
 * remembers one more thing for every campaign after.
 *
 * The rebalance of 2026-12-07 (the human: the duels "should be close fights, maybe some even impossible, without the
 * help gained from filling the lore book. As you fill the lore book, things should get easier"): the remembrances now
 * carry the difficulty. With a fresh book an average run that fills its workshop wins about 75% of Act I's duels, 60%
 * of Act III's and a third of Louhi's (two thirds with the True Origin); with a full one 100%, 85% and 65% (85%)
 * (npm run balance, "THE LORE BOOK"). The rungs, their gifts and their names are AI drafts, to be tuned with play.
 *
 * How fast a book fills (each moon shows up to 3 origin lines and an ember, and a win adds the beaten): a first run
 * that falls in Act I finds about 4 to 14 entries, one that reaches Act II about 15 to 30, a whole campaign about 45.
 * Later runs add less: the ember verses come in the same order each time, and each act shows 3 of its 6 challengers.
 * Starting over at the first moon again and again finds at most 19 (Act I's 18 lines and the first ember), Act I alone
 * at most 27 (and its 6 beaten and 3 embers), Acts I and II at most 54: the third rung needs a win, the fourth Act II,
 * the top one Act III. A book is filled by going on, not by farming the first moon (tests/remember.test.ts).
 */
export interface Remembrance {
  /** Entries in the book needed. */
  at: number;
  name: string;
  text: string;
}

/** What each rung gives, by its place on the ladder (1 is the first). */
export const RUNG = { vitality: 1, bundle: 2, lesson: 3, keepsake: 4, word: 5, songs: 6 } as const;

export const REMEMBRANCES: readonly Remembrance[] = [
  { at: 4, name: 'The fire remembers', text: 'Hiillos has 5 more vitality in every duel.' },
  { at: 12, name: "Hilja's bundle", text: 'Each campaign starts with 4 wood, 2 food and 2 iron in the storehouse.' },
  { at: 24, name: 'An old lesson', text: 'Hiillos starts with a talent point: ten in a campaign, not nine.' },
  { at: 36, name: 'A keepsake and an ember', text: "A Strike becomes the last foe's keepsake, and an old ember verse is known." },
  { at: 50, name: 'The old words', text: 'Each campaign starts knowing two words found before.' },
  { at: 65, name: 'She knows their songs', text: 'Every foe has 10% less vitality; Hiillos 10 more, and +1 breath in round 1.' },
];

/** The vitality the remembrances add in every duel, by the rungs reached. */
export const rememberedVitality = (rungs: number): number => (rungs >= RUNG.vitality ? 5 : 0) + (rungs >= RUNG.songs ? 10 : 0);

/** The breath the remembrances add on the first round of every duel. */
export const rememberedBreath = (rungs: number): number => (rungs >= RUNG.songs ? 1 : 0);

/** The share of its vitality every challenger loses at the top rung: Old Hilja knows their songs. */
export const REMEMBERED_FOE = 0.1;

/** A challenger (already scaled for its moon) as the remembrances meet it: less vitality at the top rung. */
export function rememberedFoe(def: ChallengerDef, rungs: number): ChallengerDef {
  return rungs >= RUNG.songs ? { ...def, vitality: Math.round(def.vitality * (1 - REMEMBERED_FOE)) } : def;
}

/** What Hilja's bundle puts in the storehouse. */
export const BUNDLE = { wood: 4, food: 2, iron: 2 } as const;

/** Words the old words remember. */
export const REMEMBERED_WORDS = 2;

/** How many remembrances a tally reaches. */
export const rungsReached = (count: number): number => REMEMBRANCES.filter((r) => count >= r.at).length;

/** The next remembrance to reach, or null at the top. */
export const nextRemembrance = (count: number): Remembrance | null => REMEMBRANCES.find((r) => count < r.at) ?? null;

/**
 * The keepsake each beaten challenger leaves: a workshop card of an element it is weak to ("what beat it"), so the
 * keepsake also teaches its weakness. AI drafts.
 */
export const KEEPSAKES: Record<string, string> = {
  wolves: 'fang-knife',
  pakkanen: 'candle',
  'hiisi-elk': 'sling-stone',
  'pike-mother': 'fish-spear',
  serpent: 'hearthstone',
  hounds: 'wolfskin',
  joukahainen: 'seine-net',
  fevers: 'birch-whisk',
  'iku-turso': 'tar-brand',
  kalma: 'lantern',
  swan: 'iron-ward',
  tytti: 'smoke',
  // Act III and Louhi (2026-12-07; frost cards are left out, as they bite until the word Frost is known).
  kullervo: 'thunder-wedge',
  otso: 'copper-hatchet',
  hornet: 'copper-bell',
  markahattu: 'ukko-arrows',
  'pohjola-master': 'candle',
  kivutar: 'fish-spear',
  louhi: 'bright-shield',
};

/**
 * Give a new campaign what Old Hilja remembers from the lore book. With `enabled` false (the settings' opt-out) it
 * remembers nothing. Sets `remembered` to the rungs reached, so the rest of the campaign knows (vitality and the first
 * round's breath: campaign.ts `vitality` and `heroMods`).
 */
export function remember(c: Campaign, l: Lore, enabled = true): void {
  const rungs = enabled ? rungsReached(tally(l)) : 0;
  c.remembered = rungs;
  if (rungs >= RUNG.bundle) for (const [r, n] of Object.entries(BUNDLE) as [keyof typeof BUNDLE, number][]) c.home[r] += n;
  if (rungs >= RUNG.lesson) c.hiillos.gift = 1;
  if (rungs >= RUNG.keepsake) {
    c.keepsake = [...l.beaten].reverse().map((id) => KEEPSAKES[id]).find((k) => k !== undefined) ?? null;
    const ember = HIILLOS_VERSES.find((v) => l.embers.includes(v.id));
    if (ember && !c.origin.includes(ember.id)) c.origin.push(ember.id);
  }
  if (rungs >= RUNG.word) for (const word of WORDS.filter((w) => l.words.includes(w) && !c.words.includes(w)).slice(0, REMEMBERED_WORDS)) c.words.push(word);
}
