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

export class AudioSystem {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private music: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private noise: AudioBuffer | null = null;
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

  /** Loop a music track, crossfading from the current one. */
  playMusic(buffer: AudioBuffer | null, fade = 1): void {
    if (!this.ctx || !this.musicBus) return;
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
