import type { Assets } from './assets';
import type { AudioSystem } from './audio';

/**
 * Plays streamed music tracks (see `Assets.stream`) by key: asks for one, and it starts, crossfaded, once it has
 * loaded. If another is asked for in the meantime, the late one never starts. Silence is `play(null)`.
 */
export class Jukebox {
  /** The track asked for last (null for silence). */
  current: string | null = null;

  constructor(
    private readonly audio: AudioSystem,
    private readonly assets: Assets,
  ) {}

  play(key: string | null, fade = 1): void {
    if (key === this.current) return;
    this.current = key;
    if (key === null) {
      this.audio.playMusic(null, fade);
      return;
    }
    this.assets.stream(key).then(
      (buffer) => {
        if (this.current === key) this.audio.playMusic(buffer, fade);
      },
      (err: unknown) => console.error(err),
    );
  }
}
