import { SaveSlot, type KeyValueStorage } from '../engine/save';
import { CHALLENGERS } from './data/cards';
import { CHALLENGER_ORIGINS, HIILLOS_VERSES } from './data/story';

/**
 * The lore book: every origin verse found, across all campaigns, kept in the browser (the human's idea while planning
 * v0.8: "something for the player to gather as they run the roguelike approach through"). Unlike the campaign save,
 * it is never cleared when a campaign ends.
 */
export interface Lore {
  /** For each challenger met: which of its origin lines have been found (indices into CHALLENGER_ORIGINS). */
  origins: Record<string, number[]>;
  /** Verses of Hiillos's origin found (ids). */
  embers: string[];
  /** Chapters of the tale told so far (ids in data/story.ts TALE). */
  tale: string[];
  /** Challengers beaten (ids): their chapter then tells how they went (data/talk.ts, the v0.8 playtest). */
  beaten: string[];
  /**
   * Entries read (see `entries`), so the book can mark what is new since it was last opened (the v0.8 playtest). Books
   * saved before this had only a count, `seen`.
   */
  read: string[];
  /** Legendary words found (data/cards.ts LEGENDARY_WORDS): their legends are in the book. */
  legends: string[];
  /** Ordinary words ever learned, for Old Hilja's Tally (one may be remembered at the start of a campaign). */
  words: string[];
}

export const emptyLore = (): Lore => ({ origins: {}, embers: [], tale: [], beaten: [], read: [], legends: [], words: [] });

/** Every entry in the book, as keys: a told chapter of the tale, a verse of Hiillos's, a line of a challenger's origin. */
export function entries(l: Pick<Lore, 'origins' | 'embers' | 'tale' | 'beaten'> & Partial<Pick<Lore, 'legends'>>): string[] {
  return [...l.tale.map((t) => `tale:${t}`), ...(l.legends ?? []).map((w) => `legend:${w}`), ...l.beaten.map((b) => `beaten:${b}`), ...l.embers.map((e) => `ember:${e}`), ...Object.entries(l.origins).flatMap(([id, lines]) => lines.map((i) => `origin:${id}:${i}`))];
}

export function loreSlot(storage?: KeyValueStorage | null): SaveSlot<Lore> {
  return storage === undefined ? new SaveSlot('songs-of-origin:lore', 1) : new SaveSlot('songs-of-origin:lore', 1, storage);
}

export function loadLore(slot = loreSlot()): Lore {
  const l = slot.load() as Partial<Lore> | null;
  const lore = emptyLore();
  if (l?.origins && typeof l.origins === 'object')
    for (const [id, lines] of Object.entries(l.origins)) if (Array.isArray(lines)) lore.origins[id] = lines.filter((n) => typeof n === 'number');
  if (Array.isArray(l?.embers)) lore.embers = l.embers.filter((e) => typeof e === 'string');
  if (Array.isArray(l?.tale)) lore.tale = l.tale.filter((e) => typeof e === 'string');
  if (Array.isArray(l?.beaten)) lore.beaten = l.beaten.filter((e) => typeof e === 'string');
  if (Array.isArray(l?.legends)) lore.legends = l.legends.filter((e) => typeof e === 'string');
  if (Array.isArray(l?.words)) lore.words = l.words.filter((e) => typeof e === 'string');
  if (Array.isArray(l?.read)) lore.read = l.read.filter((e) => typeof e === 'string');
  // An older book kept only how much had been read: if that was all of it, all of it is read.
  else if (typeof (l as { seen?: unknown } | null)?.seen === 'number' && (l as { seen: number }).seen >= filled(lore)) lore.read = entries(lore);
  return lore;
}

/**
 * Note what a moon has shown: the challenger met, the first `fragments` lines of its origin (cairns are read in order),
 * and Hiillos's verses found. Returns true if anything was new.
 */
export function noteLore(lore: Lore, seen: { challenger: string; fragments: number; embers: readonly string[] }): boolean {
  let changed = !(seen.challenger in lore.origins);
  const lines = (lore.origins[seen.challenger] ??= []);
  for (let i = 0; i < seen.fragments; i++)
    if (!lines.includes(i)) {
      lines.push(i);
      changed = true;
    }
  lines.sort((a, b) => a - b);
  for (const e of seen.embers)
    if (!lore.embers.includes(e)) {
      lore.embers.push(e);
      changed = true;
    }
  return changed;
}

/** How much of the book is filled: verses found out of all there are. */
export function loreProgress(lore: Lore): { found: number; total: number } {
  const origins = CHALLENGERS.reduce((n, c) => n + (CHALLENGER_ORIGINS[c.id]?.length ?? 0), 0);
  const found = CHALLENGERS.reduce((n, c) => n + (lore.origins[c.id]?.length ?? 0), 0) + lore.embers.filter((e) => HIILLOS_VERSES.some((v) => v.id === e)).length;
  return { found, total: origins + HIILLOS_VERSES.length };
}

/** Everything in the book: verses found and chapters of the tale told. */
const filled = (l: Lore): number => loreProgress(l).found + l.tale.length;

/** Is there something in the book not read yet? */
export const unread = (l: Lore): boolean => entries(l).some((e) => !l.read.includes(e));

/** Write a chapter of the tale into the book. Returns true if it was new. */
export function noteTale(l: Lore, id: string): boolean {
  if (l.tale.includes(id)) return false;
  l.tale.push(id);
  return true;
}

/** The book in use, shared by every screen. */
export const lore: Lore = loadLore();

/** Write a chapter of the tale into the shared book, and save it if it was new. */
export function recordTale(id: string, slot = loreSlot()): boolean {
  const changed = noteTale(lore, id);
  if (changed) slot.save(lore);
  return changed;
}

/** Write into the shared book that a challenger was beaten, and save it if that is new. */
export function recordBeaten(id: string, slot = loreSlot()): boolean {
  if (lore.beaten.includes(id)) return false;
  lore.beaten.push(id);
  slot.save(lore);
  return true;
}

/** Mark entries of the shared book as read (their chapter was opened), and save it if any were new. */
export function markRead(keys: readonly string[], slot = loreSlot()): void {
  const fresh = keys.filter((k) => !lore.read.includes(k));
  if (!fresh.length) return;
  lore.read.push(...fresh);
  slot.save(lore);
}

/** Write a legendary word into the shared book (its legend is then kept there), and save it if that is new. */
export function recordLegend(word: string, slot = loreSlot()): boolean {
  if (lore.legends.includes(word)) return false;
  lore.legends.push(word);
  slot.save(lore);
  return true;
}

/** Remember the ordinary words a campaign has learned, for Old Hilja's Tally. */
export function recordWords(words: readonly string[], slot = loreSlot()): void {
  const fresh = words.filter((w) => !lore.words.includes(w));
  if (!fresh.length) return;
  lore.words.push(...fresh);
  slot.save(lore);
}

/**
 * Old Hilja's Tally (docs/design/act3.md §7, design B, the human's choice): everything ever found counts once, an
 * origin line, a verse of Hiillos's, a challenger beaten or a legendary word. The tale's chapters don't count: they come
 * on their own.
 */
export const tally = (l: Lore): number => Object.values(l.origins).reduce((n, lines) => n + lines.length, 0) + l.embers.length + l.beaten.length + l.legends.length;

/** Note what was seen, and save the book if anything was new. */
export function recordLore(seen: Parameters<typeof noteLore>[1], slot = loreSlot()): boolean {
  const changed = noteLore(lore, seen);
  if (changed) slot.save(lore);
  return changed;
}
