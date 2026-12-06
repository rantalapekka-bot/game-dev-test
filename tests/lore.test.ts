import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../src/engine/save';
import { CHALLENGERS } from '../src/game/data/cards';
import { CHALLENGER_ORIGINS, HIILLOS_VERSES, TALE } from '../src/game/data/story';
import { emptyLore, entries, loadLore, loreProgress, loreSlot, noteLore, noteTale, unread } from '../src/game/lore';

function memory(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('lore book', () => {
  it('notes the challengers met and the origin lines read, without repeats', () => {
    const lore = emptyLore();
    expect(noteLore(lore, { challenger: 'wolves', fragments: 0, embers: [] })).toBe(true); // met
    expect(noteLore(lore, { challenger: 'wolves', fragments: 0, embers: [] })).toBe(false);
    expect(noteLore(lore, { challenger: 'wolves', fragments: 2, embers: ['fall'] })).toBe(true);
    expect(lore.origins['wolves']).toEqual([0, 1]);
    expect(lore.embers).toEqual(['fall']);
    // A later campaign that reads fewer cairns takes nothing away.
    expect(noteLore(lore, { challenger: 'wolves', fragments: 1, embers: [] })).toBe(false);
    expect(lore.origins['wolves']).toEqual([0, 1]);
  });

  it('counts every verse there is to find', () => {
    const lore = emptyLore();
    const total = CHALLENGERS.reduce((n, c) => n + CHALLENGER_ORIGINS[c.id]!.length, 0) + HIILLOS_VERSES.length;
    expect(loreProgress(lore)).toEqual({ found: 0, total });
    noteLore(lore, { challenger: 'pakkanen', fragments: 3, embers: ['fall', 'stranger'] });
    expect(loreProgress(lore).found).toBe(5);
  });

  it('keeps the tale as it is told, and knows what has not been read', () => {
    const lore = emptyLore();
    expect(unread(lore)).toBe(false);
    expect(noteTale(lore, 'long-night')).toBe(true);
    expect(noteTale(lore, 'long-night')).toBe(false);
    expect(unread(lore)).toBe(true);
    for (const id of lore.tale) expect(TALE.some((t) => t.id === id)).toBe(true);
    lore.read = entries(lore); // opened and read
    expect(unread(lore)).toBe(false);
    noteLore(lore, { challenger: 'wolves', fragments: 1, embers: [] });
    expect(unread(lore)).toBe(true);
  });

  it('reads a book saved before the tale existed', () => {
    const store = memory();
    store.setItem('songs-of-origin:lore', JSON.stringify({ version: 1, savedAt: '', data: { origins: { wolves: [0] }, embers: ['fall'] } }));
    const l = loadLore(loreSlot(store));
    expect(l.tale).toEqual([]);
    expect(l.read).toEqual([]);
    expect(unread(l)).toBe(true);
  });

  it('reads a book that kept only how much was read: all of it read means every entry read', () => {
    const store = memory();
    store.setItem('songs-of-origin:lore', JSON.stringify({ version: 1, savedAt: '', data: { origins: { wolves: [0] }, embers: [], tale: ['long-night'], seen: 2 } }));
    const l = loadLore(loreSlot(store));
    expect(unread(l)).toBe(false);
    noteLore(l, { challenger: 'wolves', fragments: 2, embers: [] });
    expect(entries(l).filter((e) => !l.read.includes(e))).toEqual(['origin:wolves:1']);
  });

  it('is kept between sessions, and a broken save gives an empty book', () => {
    const store = memory();
    const slot = loreSlot(store);
    const lore = emptyLore();
    noteLore(lore, { challenger: 'hiisi-elk', fragments: 1, embers: [] });
    slot.save(lore);
    expect(loadLore(slot)).toEqual(lore);
    store.setItem('songs-of-origin:lore', 'not json');
    expect(loadLore(slot)).toEqual(emptyLore());
  });
});
