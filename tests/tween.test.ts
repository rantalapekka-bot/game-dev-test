import { describe, expect, it } from 'vitest';
import { Ease, Timeline, Tween } from '../src/engine/tween';

describe('Tween', () => {
  it('interpolates and finishes exactly on the target', () => {
    const o = { x: 0, y: 10 };
    let done = 0;
    const tw = new Tween(o, { x: 100 }, 1, Ease.linear, () => done++);
    tw.update(0.5);
    expect(o.x).toBeCloseTo(50);
    expect(o.y).toBe(10);
    tw.update(0.75);
    expect(o.x).toBe(100);
    expect(tw.done).toBe(true);
    tw.update(1);
    expect(done).toBe(1);
  });

  it('easings start at 0 and end at 1', () => {
    for (const f of Object.values(Ease)) {
      expect(f(0)).toBeCloseTo(0);
      expect(f(1)).toBeCloseTo(1);
    }
  });
});

describe('Timeline', () => {
  it('fires events in time order, honouring speed', () => {
    const fired: string[] = [];
    const tl = new Timeline().at(1, () => fired.push('b')).at(0.5, () => fired.push('a')).at(3, () => fired.push('c'));
    tl.speed = 2;
    tl.update(0.5); // time 1.0
    expect(fired).toEqual(['a', 'b']);
    expect(tl.finished).toBe(false);
    tl.update(1); // time 3.0
    expect(fired).toEqual(['a', 'b', 'c']);
    expect(tl.finished).toBe(true);
  });

  it('starts tweens at their scheduled time', () => {
    const o = { v: 0 };
    const tl = new Timeline().tween(1, o, { v: 10 }, 1);
    tl.update(0.9);
    expect(o.v).toBe(0);
    tl.update(0.6); // 0.5 s into the tween
    expect(o.v).toBeCloseTo(5);
  });

  it('skipToEnd fires everything once and completes tweens', () => {
    const o = { v: 0 };
    let n = 0;
    const tl = new Timeline().at(2, () => n++).tween(0, o, { v: 4 }, 5);
    tl.update(0.1);
    tl.skipToEnd();
    tl.update(10);
    expect(n).toBe(1);
    expect(o.v).toBe(4);
    expect(tl.finished).toBe(true);
  });
});
