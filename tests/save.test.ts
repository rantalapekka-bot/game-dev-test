import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../src/engine/save';
import { clearSave, loadCampaign, saveCampaign } from '../src/game/save';
import { build, learn, newCampaign } from '../src/game/systems/campaign';

function memory(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('autosave', () => {
  it('keeps the whole campaign between moons', () => {
    const store = memory();
    const c = newCampaign('save');
    c.moon = 2;
    c.home.wood = 9;
    build(c, 'skis');
    c.hiillos.xp = 30;
    learn(c, 'tough-hide');
    c.words.push('Fire', 'Bind');
    c.origin.push('fall');
    expect(saveCampaign(c, store)).toBe(true);
    expect(loadCampaign(store)).toEqual(c);
    clearSave(store);
    expect(loadCampaign(store)).toBeNull();
  });

  it('fills in fields that older saves lack, and ignores junk', () => {
    const store = memory();
    const old: Record<string, unknown> = { ...newCampaign('old') };
    delete old.origin;
    delete old.crafted;
    store.setItem('songs-of-origin:campaign', JSON.stringify({ version: 1, savedAt: '', data: old }));
    const c = loadCampaign(store)!;
    expect(c.origin).toEqual([]);
    expect(c.crafted).toEqual([]);
    expect(c.wounds).toBe(0);
    // Wounds are kept, and junk in their place is mended to none.
    store.setItem('songs-of-origin:campaign', JSON.stringify({ version: 1, savedAt: '', data: { ...newCampaign('old'), wounds: 14 } }));
    expect(loadCampaign(store)!.wounds).toBe(14);
    store.setItem('songs-of-origin:campaign', JSON.stringify({ version: 1, savedAt: '', data: { ...newCampaign('old'), wounds: 'deep' } }));
    expect(loadCampaign(store)!.wounds).toBe(0);
    store.setItem('songs-of-origin:campaign', '{not json');
    expect(loadCampaign(store)).toBeNull();
  });

  it('gives a v0.7 campaign (Act I only) its Act II challengers, keeping the Act I ones', () => {
    const store = memory();
    const c = newCampaign('v07');
    const old = { ...c, challengers: ['pakkanen', 'wolves', 'hiisi-elk'] };
    store.setItem('songs-of-origin:campaign', JSON.stringify({ version: 1, savedAt: '', data: old }));
    const loaded = loadCampaign(store)!;
    expect(loaded.challengers.slice(0, 3)).toEqual(['pakkanen', 'wolves', 'hiisi-elk']);
    expect(loaded.challengers.slice(3)).toEqual(c.challengers.slice(3));
  });
});
