import type { AudioSystem } from '../engine/audio';

/** PLACEHOLDER sound effects from the built-in synth, replaced by real sounds in Phase 3. */
export const sfx = {
  click: (a: AudioSystem) => a.synth({ wave: 'square', freq: 520, freqEnd: 380, duration: 0.06, volume: 0.25 }),
  step: (a: AudioSystem) => a.synth({ wave: 'noise', freq: 1800, freqEnd: 900, duration: 0.07, volume: 0.25 }),
  gather: (a: AudioSystem) => a.synth({ wave: 'triangle', freq: 300, freqEnd: 500, duration: 0.15, volume: 0.4 }),
  word: (a: AudioSystem) => {
    a.synth({ wave: 'sine', freq: 880, freqEnd: 1320, duration: 0.4, volume: 0.35 });
    a.synth({ wave: 'triangle', freq: 660, freqEnd: 990, duration: 0.5, volume: 0.25 });
  },
  hit: (a: AudioSystem) => a.synth({ wave: 'noise', freq: 900, freqEnd: 200, duration: 0.14, volume: 0.6 }),
  crit: (a: AudioSystem) => {
    a.synth({ wave: 'noise', freq: 1500, freqEnd: 150, duration: 0.22, volume: 0.7 });
    a.synth({ wave: 'square', freq: 180, freqEnd: 60, duration: 0.2, volume: 0.4 });
  },
  verse: (a: AudioSystem) => {
    a.synth({ wave: 'triangle', freq: 440, freqEnd: 880, duration: 0.35, volume: 0.4 });
    a.synth({ wave: 'sine', freq: 660, freqEnd: 1320, duration: 0.45, volume: 0.25, attack: 0.05 });
  },
  heal: (a: AudioSystem) => a.synth({ wave: 'sine', freq: 520, freqEnd: 780, duration: 0.4, volume: 0.35, attack: 0.05 }),
  roar: (a: AudioSystem) => a.synth({ wave: 'sawtooth', freq: 140, freqEnd: 70, duration: 0.45, volume: 0.35 }),
  win: (a: AudioSystem) => a.synth({ wave: 'triangle', freq: 523, freqEnd: 1046, duration: 0.8, volume: 0.45 }),
  lose: (a: AudioSystem) => a.synth({ wave: 'sawtooth', freq: 220, freqEnd: 55, duration: 1.2, volume: 0.35 }),
};
