import { describe, expect, it } from 'vitest';
import { FixedStepper } from '../src/engine/loop';

describe('FixedStepper', () => {
  it('runs one update per dt and carries the remainder', () => {
    const s = new FixedStepper(0.01);
    expect(s.advance(0.025).steps).toBe(2);
    const r = s.advance(0.006); // 0.005 left over + 0.006 = 0.011
    expect(r.steps).toBe(1);
    expect(r.alpha).toBeGreaterThan(0);
    expect(r.alpha).toBeLessThan(1);
  });

  it('gives the same number of updates regardless of frame rate', () => {
    const fast = new FixedStepper(1 / 60);
    const slow = new FixedStepper(1 / 60);
    let a = 0;
    let b = 0;
    for (let i = 0; i < 144; i++) a += fast.advance(1 / 144).steps; // 1 second at 144 Hz
    for (let i = 0; i < 30; i++) b += slow.advance(1 / 30).steps; // 1 second at 30 Hz
    expect(Math.abs(a - 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(b - 60)).toBeLessThanOrEqual(1);
  });

  it('clamps long frames and caps steps (no spiral of death)', () => {
    const s = new FixedStepper(1 / 60, 0.25, 8);
    expect(s.advance(5).steps).toBe(8);
    // The backlog is dropped, so the next normal frame runs normally.
    expect(s.advance(1 / 60).steps).toBeLessThanOrEqual(1);
  });

  it('ignores negative time', () => {
    expect(new FixedStepper().advance(-1).steps).toBe(0);
  });
});
