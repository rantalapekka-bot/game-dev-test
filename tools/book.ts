import { HIILLOS_VERSES } from '../src/game/data/story';
import { verseCard, VERSES, versesFromWords, WORDS } from '../src/game/data/cards';
import { TALENTS, type TalentId } from '../src/game/data/progress';
import { canLearn, learn, type Campaign } from '../src/game/systems/campaign';
import { KEEPSAKES, REMEMBERED_WORDS, REMEMBRANCES, RUNG } from '../src/game/systems/remember';

/** The lore books the balance tools compare: a fresh one, one about half full (a tally of 30), and a full one. */
export const BOOKS: { name: string; tally: number }[] = [
  { name: 'fresh', tally: 0 },
  { name: 'mid', tally: 30 },
  { name: 'full', tally: REMEMBRANCES.at(-1)!.at },
];

export const rungsAt = (tally: number): number => REMEMBRANCES.filter((r) => tally >= r.at).length;

/**
 * What a lore book gives a campaign seen in the middle (the balance and replay tools build campaigns at a moon, not
 * from the start): `remember` (systems/remember.ts) as it would have played out by then. The remembered ember puts the
 * campaign one verse ahead, the remembered words bring their verses if they complete a pair, the gift point learns the
 * next talent in `order` that can be learned, and the keepsake (of `lastBeaten`) takes a Strike's place in the deck.
 * Returns the deck. The bundle is left out: it is a head start in the storehouse, not a duel.
 */
export function withBook(c: Campaign, deck: string[], rungs: number, order: readonly TalentId[] = TALENTS.map((t) => t.id), lastBeaten = 'pakkanen'): string[] {
  c.remembered = rungs;
  const out = [...deck];
  if (rungs >= RUNG.lesson) {
    c.hiillos.gift = 1;
    const next = [...order, ...TALENTS.map((t) => t.id)].find((t) => canLearn(c, t));
    if (next) learn(c, next);
  }
  if (rungs >= RUNG.keepsake) {
    const verse = HIILLOS_VERSES.find((v) => !c.origin.includes(v.id));
    if (verse) c.origin.push(verse.id);
    const strike = out.indexOf('strike');
    const keepsake = KEEPSAKES[lastBeaten];
    if (strike >= 0 && keepsake) out[strike] = keepsake;
  }
  if (rungs >= RUNG.word) {
    // A tool's campaign may list its verses in the deck without their words: take the words from the verses.
    if (!c.words.length) c.words = [...new Set(VERSES.filter((v) => deck.includes(v.card)).flatMap((v) => v.words))];
    const before = new Set(versesFromWords(c.words).map((v) => v.card));
    for (const w of WORDS.filter((x) => !c.words.includes(x)).slice(0, REMEMBERED_WORDS)) c.words.push(w);
    for (const v of versesFromWords(c.words)) if (!before.has(v.card)) out.push(verseCard(v.card, c.words));
  }
  return out;
}
