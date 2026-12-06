import type { Assets } from '../engine/assets';
import type { AudioSystem } from '../engine/audio';
import type { SoundKey } from './assets';
import { kanteleFlourish } from './music';

/**
 * Sound effects: recorded sounds from the Ninja Adventure pack (CC0) where they fit, and generated ones
 * (synth and plucked kantele) where they don't.
 */
export class Sfx {
  constructor(
    private readonly audio: AudioSystem,
    private readonly assets: Assets,
  ) {}

  private play(key: SoundKey, volume = 1, rate = 1): void {
    this.audio.play(this.assets.sound(key), { volume, rate });
  }

  click(): void {
    this.play('accept', 0.6);
  }
  back(): void {
    this.play('cancel', 0.6);
  }
  /** Footstep in snow (generated). */
  step(): void {
    this.audio.synth({ wave: 'noise', freq: 1400, freqEnd: 700, duration: 0.08, volume: 0.2 });
  }
  gather(): void {
    this.play('coin', 0.5);
  }
  word(): void {
    kanteleFlourish(this.audio, [0, 2, 4, 7]);
  }
  fragment(): void {
    this.play('secret', 0.7);
    kanteleFlourish(this.audio, [4, 2, 0], 0.15);
  }
  camp(): void {
    this.play('fire', 0.25);
  }
  hit(heavy = false): void {
    this.play(heavy ? 'impact' : 'hit', 0.7);
  }
  block(): void {
    this.play('block', 0.6);
  }
  heal(): void {
    this.play('heal', 0.6);
  }
  verse(): void {
    this.play('magic', 0.6);
  }
  origin(): void {
    this.play('spirit', 0.8);
  }
  foeAttack(): void {
    this.play('slash', 0.6);
  }
  win(): void {
    this.play('success', 0.8);
  }
  lose(): void {
    this.play('gameOver', 0.8);
  }
}
