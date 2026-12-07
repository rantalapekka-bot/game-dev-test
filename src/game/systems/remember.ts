import { WORDS } from '../data/cards';
import { HIILLOS_VERSES } from '../data/story';
import type { Lore } from '../lore';
import { tally } from '../lore';
import type { Campaign } from './campaign';

/**
 * Old Hilja's Tally (docs/design/act3.md §7, design B; the human: "Sounds good"): what earlier campaigns found makes a
 * new one a little stronger. Everything in the lore book counts once (lore.ts `tally`), and at each milestone Old Hilja
 * remembers one more thing for every campaign after. At the top it is worth about two talents. The milestones and what
 * each gives are AI drafts, to be tuned with play.
 */
export interface Remembrance {
  /** Entries in the book needed. */
  at: number;
  name: string;
  text: string;
}

export const REMEMBRANCES: readonly Remembrance[] = [
  { at: 8, name: 'The fire remembers', text: 'Hiillos has 5 more vitality in every duel.' },
  { at: 18, name: "Hilja's bundle", text: 'Each campaign starts with 2 wood, 2 food and 1 iron in the storehouse.' },
  { at: 30, name: 'A keepsake', text: 'One Strike in the starting deck becomes a keepsake of the last challenger beaten in any campaign.' },
  { at: 45, name: 'A remembered ember', text: "Each campaign starts with a verse of Hiillos's origin found before." },
  { at: 65, name: 'The old word', text: 'Each campaign starts knowing a word found before.' },
];

/** Vitality the first remembrance adds. */
export const REMEMBERED_VITALITY = 5;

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
};

/**
 * Give a new campaign what Old Hilja remembers from the lore book. With `enabled` false (the settings' opt-out) it
 * remembers nothing. Sets `remembered` to the rungs reached, so the rest of the campaign knows.
 */
export function remember(c: Campaign, l: Lore, enabled = true): void {
  const rungs = enabled ? rungsReached(tally(l)) : 0;
  c.remembered = rungs;
  if (rungs >= 2) {
    c.home.wood += 2;
    c.home.food += 2;
    c.home.iron += 1;
  }
  if (rungs >= 3) c.keepsake = [...l.beaten].reverse().map((id) => KEEPSAKES[id]).find((k) => k !== undefined) ?? null;
  if (rungs >= 4) {
    const ember = HIILLOS_VERSES.find((v) => l.embers.includes(v.id));
    if (ember && !c.origin.includes(ember.id)) c.origin.push(ember.id);
  }
  if (rungs >= 5) {
    const word = WORDS.find((w) => l.words.includes(w));
    if (word && !c.words.includes(word)) c.words.push(word);
  }
}
