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
  /** How much of the book had been read when it was last opened (see `unread`). */
  seen: number;
}

export const emptyLore = (): Lore => ({ origins: {}, embers: [], tale: [], seen: 0 });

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
  if (typeof l?.seen === 'number') lore.seen = l.seen;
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

/** Is there something in the book not read yet (since it was last opened)? */
export const unread = (l: Lore): boolean => filled(l) > l.seen;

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

/** Mark the shared book as read (it was opened). */
export function markLoreRead(slot = loreSlot()): void {
  if (!unread(lore)) return;
  lore.seen = filled(lore);
  slot.save(lore);
}

/** Note what was seen, and save the book if anything was new. */
export function recordLore(seen: Parameters<typeof noteLore>[1], slot = loreSlot()): boolean {
  const changed = noteLore(lore, seen);
  if (changed) slot.save(lore);
  return changed;
}
