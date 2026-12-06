import { describe, expect, it } from 'vitest';
import { Rng } from '../src/engine/rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng('seed-1');
    const b = new Rng('seed-1');
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(Array.from({ length: 20 }, () => b.next()));
  });

  it('differs for different seeds', () => {
    expect(new Rng('a').next()).not.toEqual(new Rng('b').next());
  });

  it('keeps int() within inclusive bounds and hits both ends', () => {
    const r = new Rng('ints');
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = r.int(1, 6);
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('produces roughly uniform floats', () => {
    const r = new Rng('uniform');
    let sum = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) sum += r.next();
    expect(sum / n).toBeGreaterThan(0.48);
    expect(sum / n).toBeLessThan(0.52);
  });

  it('restores an exact state', () => {
    const r = new Rng('state');
    r.next();
    const saved = r.getState();
    const expected = [r.next(), r.next(), r.next()];
    const restored = Rng.fromState(saved);
    expect([restored.next(), restored.next(), restored.next()]).toEqual(expected);
  });

  it('forks are independent of how much the child draws', () => {
    const a = new Rng('fork');
    const b = new Rng('fork');
    const childA = a.fork('map');
    const childB = b.fork('map');
    childA.next();
    childA.next(); // drawing more from one child doesn't affect the parent
    expect(a.next()).toEqual(b.next());
    expect(childB.next()).not.toBeNaN();
  });

  it('shuffle keeps all elements and weighted respects zero weights', () => {
    const r = new Rng('shuffle');
    const arr = [1, 2, 3, 4, 5, 6, 7, 8];
    expect([...r.shuffle([...arr])].sort()).toEqual(arr);
    for (let i = 0; i < 100; i++)
      expect(r.weighted([{ item: 'a', weight: 0 }, { item: 'b', weight: 1 }])).toBe('b');
  });
});
