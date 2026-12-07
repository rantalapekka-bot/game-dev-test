import type { AudioSystem, LoopHandle } from '../engine/audio';
import { Rng } from '../engine/rng';
import type { MusicKey } from './assets';

/**
 * Which recorded track plays where (the v0.8 audio round). The board changes with the moon, the duel with the act;
 * the village has its own tune, an act ends to candlelight and a fall to a lament. The title and the workshop keep
 * the kantele generated below.
 */
export const BOARD_MUSIC: readonly MusicKey[] = ['mystical', 'darkForest', 'mystical', 'boat', 'darkForest', 'boat', 'ascension', 'ruins', 'finalArea'];
export const boardTrack = (moon: number): MusicKey => BOARD_MUSIC[(Math.max(1, moon) - 1) % BOARD_MUSIC.length]!;
export const duelTrack = (act: number): MusicKey => (act >= 4 ? 'darkCastle' : act >= 2 ? 'fight2' : 'fight');

/**
 * Music and ambience generated in code (ours, no third-party files).
 *
 * Kantele: a five-string kantele is tuned to the first five notes of a minor scale (D E F G A). Old runo songs
 * set each eight-syllable line of verse to a short melody in 5/4 time, and the singer's line is answered by a
 * second singer repeating it. So this plays a generated line on the plucked-string synth, then repeats it an
 * octave lower, with a low drone on the downbeat, making a new line every couple of repeats.
 */
const STRINGS = [293.66, 329.63, 349.23, 392.0, 440.0]; // D4 E4 F4 G4 A4
const DRONE = 146.83; // D3
/** Eight syllables in five beats: two long, six short. */
const RHYTHM = [1, 1, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];

export class Kantele {
  private rng: Rng;
  private line: number[] = [];
  private repeat = 0;
  private note = 0;
  private next = -1;

  constructor(
    seed: string,
    /** Seconds per beat. */
    private readonly beat = 0.42,
    private readonly volume = 0.55,
  ) {
    this.rng = new Rng(`kantele:${seed}`);
    this.newLine();
  }

  private newLine(): void {
    // A gentle walk over the strings that comes home to the lowest one.
    let s = this.rng.pick([0, 2, 4]);
    this.line = RHYTHM.map((_, i) => {
      if (i === RHYTHM.length - 1) return this.rng.chance(0.7) ? 0 : 1;
      const step = this.rng.weighted([
        { item: -1, weight: 3 },
        { item: 1, weight: 3 },
        { item: 0, weight: 1 },
        { item: 2, weight: 1 },
        { item: -2, weight: 1 },
      ]);
      s = Math.max(0, Math.min(4, s + step));
      return s;
    });
  }

  /** Schedule notes a little ahead of the audio clock. Call every update. */
  update(audio: AudioSystem): void {
    if (!audio.unlocked) {
      this.next = -1;
      return;
    }
    // Start fresh, or skip ahead after falling behind (a hidden tab stops updates while the audio clock runs on).
    // Catching up would play every missed note at once.
    if (this.next < 0 || this.next < audio.now - 0.05) this.next = audio.now + 0.3;
    while (this.next < audio.now + 0.4) {
      const delay = Math.max(0, this.next - audio.now);
      const answer = this.repeat % 2 === 1;
      const freq = STRINGS[this.line[this.note]!]! / (answer ? 2 : 1);
      audio.pluck({ freq, delay, volume: this.volume * (this.note < 2 ? 1 : 0.8), ring: 1.8, brightness: answer ? 0.35 : 0.55, bus: 'music' });
      if (this.note === 0) audio.pluck({ freq: DRONE / (answer ? 2 : 1), delay, volume: this.volume * 0.5, ring: 2.5, brightness: 0.2, bus: 'music' });
      this.next += RHYTHM[this.note]! * this.beat;
      this.note++;
      if (this.note >= this.line.length) {
        this.note = 0;
        this.next += this.beat; // a breath between lines
        this.repeat++;
        if (this.repeat % 4 === 0) this.newLine();
      }
    }
  }
}

/** A rising run of plucks: learning a word, finding a fragment. */
export function kanteleFlourish(audio: AudioSystem, strings: number[] = [0, 2, 4], gap = 0.09): void {
  strings.forEach((s, i) => audio.pluck({ freq: STRINGS[s % 5]! * (s >= 5 ? 2 : 1), delay: i * gap, volume: 0.6, ring: 1.5, brightness: 0.7 }));
}

/**
 * Wind: brown noise (a random walk, which sounds like rushing air) whose loudness swells and fades, made to loop
 * seamlessly by crossfading its end into its start. Pure, so it can be tested.
 */
export function windSamples(sampleRate: number, seconds = 8, seed = 7): Float32Array {
  const n = Math.floor(sampleRate * seconds);
  const fade = Math.floor(sampleRate * 0.5);
  const raw = new Float32Array(n + fade);
  let x = seed >>> 0 || 1;
  let v = 0;
  for (let i = 0; i < raw.length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    v = (v + ((x / 0xffffffff) * 2 - 1) * 0.02) * 0.995;
    const t = i / sampleRate;
    const swell = 0.55 + 0.3 * Math.sin((2 * Math.PI * t * 2) / seconds) + 0.15 * Math.sin((2 * Math.PI * t * 5) / seconds + 1);
    raw[i] = v * swell * 3;
  }
  const out = raw.slice(0, n);
  for (let i = 0; i < fade; i++) {
    const k = i / fade;
    out[i] = raw[n + i]! * (1 - k) + raw[i]! * k;
  }
  return out;
}

let windBuffer: AudioBuffer | null = null;

export function startWind(audio: AudioSystem, volume = 0.12): LoopHandle {
  const ctx = audio.context();
  if (!ctx) return { stop: () => {} };
  windBuffer ??= audio.makeBuffer(windSamples(ctx.sampleRate));
  return audio.loop(windBuffer, { volume, fade: 2 });
}

/**
 * A distant wolf's howl, generated (no recorded howl long enough was found under a free license): a voice that rises,
 * holds with a slow waver, and falls away, with two overtones and a little breath. Pure, so it can be tested.
 */
export function howlSamples(sampleRate: number, seconds = 2.4, seed = 3): Float32Array {
  const out = new Float32Array(Math.floor(sampleRate * seconds));
  let x = seed >>> 0 || 1;
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sampleRate;
    // Pitch: up from 280 Hz to 560 in half a second, waver, then down to 380 Hz.
    const rise = Math.min(1, t / 0.5);
    const fall = Math.max(0, (t - 1.5) / (seconds - 1.5));
    const freq = 280 + 280 * (1 - (1 - rise) ** 2) - 180 * fall ** 1.5 + 8 * Math.sin(2 * Math.PI * 5.5 * t) * rise;
    phase += (2 * Math.PI * freq) / sampleRate;
    const amp = Math.min(1, t / 0.25) * Math.min(1, (seconds - t) / 0.7);
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const breath = ((x / 0xffffffff) * 2 - 1) * 0.04;
    out[i] = amp * (0.6 * Math.sin(phase) + 0.18 * Math.sin(2 * phase) + 0.07 * Math.sin(3 * phase) + breath);
  }
  return out;
}
