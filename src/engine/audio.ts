/**
 * Web Audio wrapper with master, music and SFX volume buses.
 * Browsers block audio until the user interacts, so `unlock()` is called on the first click or key press.
 * Until then, and on machines without Web Audio, every call is a silent no-op.
 */
export interface SynthParams {
  /** Oscillator wave shape. */
  wave?: OscillatorType | 'noise';
  /** Start frequency in Hz. */
  freq: number;
  /** End frequency in Hz (slide). Defaults to freq. */
  freqEnd?: number;
  /** Seconds. */
  duration: number;
  /** 0..1 */
  volume?: number;
  /** Attack time in seconds. */
  attack?: number;
}

export interface PluckParams {
  /** Frequency in Hz. */
  freq: number;
  /** Seconds from now (for sequencing music). */
  delay?: number;
  /** 0..1 */
  volume?: number;
  /** How long the string rings, in seconds. */
  ring?: number;
  /** 0..1, higher is brighter (less damping of the string). */
  brightness?: number;
  bus?: 'sfx' | 'music';
}

/** A looping sound that can be faded out and stopped. */
export interface LoopHandle {
  stop(fade?: number): void;
}

/**
 * Karplus–Strong plucked string: a burst of noise fed through a short delay line whose length sets the pitch,
 * averaged each pass so the high frequencies die first, like a real string. Pure, so it can be tested.
 */
export function pluckSamples(freq: number, sampleRate: number, seconds: number, brightness = 0.5, seed = 1): Float32Array {
  const out = new Float32Array(Math.max(1, Math.floor(sampleRate * seconds)));
  const period = Math.max(2, Math.round(sampleRate / freq));
  const line = new Float32Array(period);
  let x = seed >>> 0 || 1;
  for (let i = 0; i < period; i++) {
    x = (Math.imul(x, 1103515245) + 12345) >>> 0;
    line[i] = (x / 0xffffffff) * 2 - 1;
  }
  // Blend between a plain average (dull) and almost no filtering (bright).
  const keep = 0.5 + 0.49 * brightness;
  const decay = 0.996;
  let prev = 0;
  for (let i = 0; i < out.length; i++) {
    const j = i % period;
    const cur = line[j]!;
    const next = keep * cur + (1 - keep) * prev;
    prev = cur;
    line[j] = next * decay;
    out[i] = cur;
  }
  // Short fade at the end so the buffer doesn't click.
  const fade = Math.min(out.length, Math.floor(sampleRate * 0.05));
  for (let i = 0; i < fade; i++) out[out.length - 1 - i]! *= i / fade;
  return out;
}

export class AudioSystem {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private music: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private noise: AudioBuffer | null = null;
  private plucks = new Map<string, AudioBuffer>();
  volumes = { master: 0.8, music: 0.6, sfx: 0.8 };

  /** Create the AudioContext lazily (needed for decoding) without starting playback. */
  context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const Ctor = typeof window !== 'undefined' ? window.AudioContext : undefined;
    if (!Ctor) return null;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.musicBus = this.ctx.createGain();
    this.sfxBus = this.ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.applyVolumes();
    return this.ctx;
  }

  get unlocked(): boolean {
    return this.ctx?.state === 'running';
  }

  unlock(): void {
    const ctx = this.context();
    if (ctx && ctx.state !== 'running') void ctx.resume();
  }

  setVolume(bus: 'master' | 'music' | 'sfx', v: number): void {
    this.volumes[bus] = Math.max(0, Math.min(1, v));
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.master || !this.musicBus || !this.sfxBus) return;
    this.master.gain.value = this.volumes.master;
    this.musicBus.gain.value = this.volumes.music;
    this.sfxBus.gain.value = this.volumes.sfx;
  }

  /** Play a decoded sound effect. */
  play(buffer: AudioBuffer | null, opts: { volume?: number; rate?: number } = {}): void {
    if (!buffer || !this.unlocked || !this.ctx || !this.sfxBus) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = opts.rate ?? 1;
    const g = this.ctx.createGain();
    g.gain.value = opts.volume ?? 1;
    src.connect(g).connect(this.sfxBus);
    src.start();
  }

  /** Audio clock in seconds (0 before audio exists). */
  get now(): number {
    return this.ctx?.currentTime ?? 0;
  }

  /** Make an AudioBuffer from samples (for sounds generated in code). Null without Web Audio. */
  makeBuffer(samples: Float32Array, sampleRate?: number): AudioBuffer | null {
    const ctx = this.context();
    if (!ctx) return null;
    const b = ctx.createBuffer(1, samples.length, sampleRate ?? ctx.sampleRate);
    b.getChannelData(0).set(samples);
    return b;
  }

  /** Play a plucked-string note (see pluckSamples). Buffers are cached per pitch and tone. */
  pluck(p: PluckParams): void {
    if (!this.unlocked || !this.ctx) return;
    const bus = p.bus === 'music' ? this.musicBus : this.sfxBus;
    if (!bus) return;
    const ring = p.ring ?? 1.6;
    const bright = p.brightness ?? 0.5;
    const key = `${Math.round(p.freq * 10)}:${ring}:${bright}`;
    let buf = this.plucks.get(key);
    if (!buf) {
      buf = this.makeBuffer(pluckSamples(p.freq, this.ctx.sampleRate, ring, bright, Math.round(p.freq)))!;
      this.plucks.set(key, buf);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.value = (p.volume ?? 0.5) * 0.6;
    src.connect(g).connect(bus);
    src.start(this.ctx.currentTime + (p.delay ?? 0));
  }

  /** Loop a buffer on the SFX bus (ambience such as wind), fading in. */
  loop(buffer: AudioBuffer | null, opts: { volume?: number; fade?: number } = {}): LoopHandle {
    if (!buffer || !this.ctx || !this.sfxBus) return { stop: () => {} };
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(opts.volume ?? 1, now + (opts.fade ?? 1));
    src.connect(g).connect(this.sfxBus);
    src.start();
    let stopped = false;
    return {
      stop: (fade = 0.5) => {
        if (stopped) return;
        stopped = true;
        const t = ctx.currentTime;
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0, t + fade);
        src.stop(t + fade + 0.05);
      },
    };
  }

  /** Loop a music track, crossfading from the current one. */
  playMusic(buffer: AudioBuffer | null, fade = 1): void {
    if (!this.ctx || !this.musicBus) return;
    if (buffer && this.music?.src.buffer === buffer) return; // already playing
    const now = this.ctx.currentTime;
    if (this.music) {
      const old = this.music;
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0, now + fade);
      old.src.stop(now + fade);
      this.music = null;
    }
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + fade);
    src.connect(gain).connect(this.musicBus);
    src.start();
    this.music = { src, gain };
  }

  /**
   * Tiny built-in synthesiser for placeholder sound effects (clicks, hits, chimes) until real
   * sounds are sourced in Phase 3.
   */
  synth(p: SynthParams): void {
    if (!this.unlocked || !this.ctx || !this.sfxBus) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const attack = p.attack ?? 0.005;
    const vol = (p.volume ?? 0.5) * 0.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + p.duration);
    gain.connect(this.sfxBus);
    let src: AudioScheduledSourceNode;
    if (p.wave === 'noise') {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(p.freq, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, p.freqEnd ?? p.freq), now + p.duration);
      s.connect(filter).connect(gain);
      src = s;
    } else {
      const o = ctx.createOscillator();
      o.type = p.wave ?? 'square';
      o.frequency.setValueAtTime(p.freq, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, p.freqEnd ?? p.freq), now + p.duration);
      o.connect(gain);
      src = o;
    }
    src.start(now);
    src.stop(now + p.duration + 0.05);
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noise) return this.noise;
    const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    // Fixed pseudo-random noise, so the sound doesn't depend on Math.random.
    let x = 12345;
    for (let i = 0; i < d.length; i++) {
      x = (x * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (x / 0x7fffffff) * 2 - 1;
    }
    this.noise = b;
    return b;
  }
}
