import type { Gfx } from './gfx';

/**
 * Debug overlay toggled with F3 (or the backquote key): FPS, update rate, the scene stack and any
 * values the game registers (the seed, the current day…).
 */
export class DebugOverlay {
  visible = false;
  private fields = new Map<string, () => string>();
  private frames = 0;
  private updates = 0;
  private acc = 0;
  fps = 0;
  ups = 0;

  /** Register a live value shown in the overlay. */
  watch(label: string, get: () => string): void {
    this.fields.set(label, get);
  }

  unwatch(label: string): void {
    this.fields.delete(label);
  }

  countUpdate(): void {
    this.updates++;
  }

  countFrame(frameTime: number): void {
    this.frames++;
    this.acc += frameTime;
    if (this.acc >= 0.5) {
      this.fps = Math.round(this.frames / this.acc);
      this.ups = Math.round(this.updates / this.acc);
      this.frames = 0;
      this.updates = 0;
      this.acc = 0;
    }
  }

  render(g: Gfx, sceneNames: string[]): void {
    if (!this.visible) return;
    const lines = [`FPS ${this.fps}  UPS ${this.ups}`, `Scenes: ${sceneNames.join(' > ')}`];
    for (const [label, get] of this.fields) {
      try {
        lines.push(`${label}: ${get()}`);
      } catch (err) {
        lines.push(`${label}: <${String(err)}>`);
      }
    }
    const w = Math.max(...lines.map((l) => g.font.measure(l))) + 6;
    const h = lines.length * g.font.lineHeight + 4;
    g.withAlpha(0.8, () => g.fillRect(0, 0, w, h, '#000000'));
    lines.forEach((l, i) => g.text(l, 3, 2 + i * g.font.lineHeight, { color: '#9effa0' }));
  }
}
