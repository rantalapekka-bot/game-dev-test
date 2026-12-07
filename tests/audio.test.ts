import { describe, expect, it } from 'vitest';
import { Assets } from '../src/engine/assets';
import { pluckSamples } from '../src/engine/audio';
import type { AudioSystem } from '../src/engine/audio';
import { boardTrack, duelTrack, howlSamples, Kantele, windSamples } from '../src/game/music';
import { MUSIC, SOUNDS } from '../src/game/assets';
import { existsSync } from 'fs';

/** Rough pitch estimate: the lag with the strongest self-similarity. */
function period(s: Float32Array, min: number, max: number): number {
  let best = min;
  let bestScore = -Infinity;
  for (let lag = min; lag <= max; lag++) {
    let score = 0;
    for (let i = 0; i < 4000; i++) score += s[i]! * s[i + lag]!;
    if (score > bestScore) [best, bestScore] = [lag, score];
  }
  return best;
}

describe('generated audio', () => {
  it('a plucked string rings at its pitch and dies away', () => {
    const rate = 44100;
    const s = pluckSamples(440, rate, 1.5);
    expect(s.length).toBe(Math.floor(rate * 1.5));
    expect(Math.abs(period(s, 60, 200) - rate / 440)).toBeLessThanOrEqual(1);
    const energy = (a: number, b: number) => s.slice(a, b).reduce((n, v) => n + v * v, 0);
    expect(energy(rate, rate + 4000)).toBeLessThan(energy(0, 4000) * 0.5);
    expect(Math.abs(s[s.length - 1]!)).toBe(0); // faded out, no click
  });

  it('wind is deterministic, bounded and loops without a jump', () => {
    const a = windSamples(8000, 4, 3);
    expect(windSamples(8000, 4, 3)).toEqual(a);
    expect(Math.max(...a.map(Math.abs))).toBeLessThan(1);
    expect(Math.abs(a[a.length - 1]! - a[0]!)).toBeLessThan(0.05);
  });
});

describe('kantele scheduler', () => {
  it("doesn't play every missed note at once after the tab was hidden", () => {
    let plucks = 0;
    const audio = { unlocked: true, now: 0, pluck: () => plucks++ };
    const k = new Kantele('test');
    const fake = audio as unknown as AudioSystem;
    for (let t = 0; t < 2; t += 1 / 60) {
      audio.now = t;
      k.update(fake);
    }
    plucks = 0;
    audio.now = 62; // a minute in the background: no updates, but the audio clock ran on
    k.update(fake);
    expect(plucks).toBeLessThanOrEqual(3);
  });
});

describe('asset urls', () => {
  it('encodes spaces in pack paths', async () => {
    const urls: string[] = [];
    const a = new Assets({ image: async (u) => (urls.push(u), {} as HTMLImageElement), audio: async () => null, json: async () => ({}) }, './');
    await a.load({ images: { x: 'a b/Hit & Impact.png' } });
    expect(urls).toEqual(['./a%20b/Hit%20&%20Impact.png']);
  });
});

describe('the recorded music and sounds', () => {
  it('every file in the manifest is on disk', () => {
    for (const path of [...Object.values(MUSIC), ...Object.values(SOUNDS)]) expect(existsSync(`public/${path}`), path).toBe(true);
  });
  it('the board changes tune with the moon, and the duel with the act', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(boardTrack)).toEqual(['mystical', 'darkForest', 'mystical', 'boat', 'darkForest', 'boat', 'ascension', 'ruins', 'finalArea']);
    expect(boardTrack(0)).toBe('mystical');
    expect([duelTrack(1), duelTrack(2), duelTrack(3), duelTrack(4)]).toEqual(['fight', 'fight2', 'fight2', 'darkCastle']);
  });
  it('the howl rises and falls, stays in range, and is the same every time', () => {
    const h = howlSamples(8000);
    expect(h.length).toBe(Math.floor(8000 * 2.4));
    expect(Math.max(...h.map(Math.abs))).toBeLessThanOrEqual(1);
    expect(howlSamples(8000)).toEqual(h);
    // Quiet at both ends, loud in the middle.
    const rms = (a: Float32Array) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
    expect(rms(h.slice(0, 400))).toBeLessThan(rms(h.slice(8000, 8400)));
    expect(rms(h.slice(-400))).toBeLessThan(rms(h.slice(8000, 8400)));
  });
});
