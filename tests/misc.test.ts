import { describe, expect, it } from 'vitest';
import { Assets, type AssetFetchers } from '../src/engine/assets';
import { SaveSlot, type KeyValueStorage } from '../src/engine/save';
import { animationFrame } from '../src/engine/sprite';

class MemoryStorage implements KeyValueStorage {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}

describe('SaveSlot', () => {
  it('round-trips data and survives corruption', () => {
    const store = new MemoryStorage();
    const slot = new SaveSlot<{ day: number }>('test', 1, store);
    expect(slot.load()).toBeNull();
    slot.save({ day: 7 });
    expect(slot.load()).toEqual({ day: 7 });
    store.setItem('test', '{not json');
    expect(slot.load()).toBeNull();
  });

  it('migrates older versions', () => {
    const store = new MemoryStorage();
    new SaveSlot<{ d: number }>('s', 1, store).save({ d: 3 });
    const v2 = new SaveSlot<{ day: number }>('s', 2, store, (data) => ({ day: (data as { d: number }).d }));
    expect(v2.load()).toEqual({ day: 3 });
  });
});

describe('Assets', () => {
  const fetchers = (fail: string | null): AssetFetchers => ({
    image: async (url) => {
      if (url.includes(fail ?? '\u0000')) throw new Error('404');
      return { src: url } as unknown as HTMLImageElement;
    },
    audio: async () => null,
    json: async (url) => ({ url }),
  });

  it('loads a manifest and reports progress', async () => {
    const a = new Assets(fetchers(null), 'base/');
    await a.load({ images: { hero: 'hero.png' }, json: { data: 'd.json' } });
    expect(a.progress).toBe(1);
    expect(a.json<{ url: string }>('data').url).toBe('base/d.json');
    expect(() => a.image('missing')).toThrow(/not loaded/);
  });

  it('fails loudly, naming the asset', async () => {
    const a = new Assets(fetchers('bad'));
    await expect(a.load({ images: { broken: 'bad.png' } })).rejects.toThrow(/"broken"/);
  });
});

describe('animationFrame', () => {
  it('loops or holds the last frame', () => {
    expect(animationFrame({ frames: [3, 4, 5], fps: 10 }, 0.25)).toBe(5);
    expect(animationFrame({ frames: [3, 4, 5], fps: 10 }, 0.35)).toBe(3);
    expect(animationFrame({ frames: [3, 4, 5], fps: 10, loop: false }, 5)).toBe(5);
  });
});
