import type { Gfx } from './gfx';

export interface Light {
  /** Screen position in game pixels. */
  x: number;
  y: number;
  radius: number;
  /** 0..1, how much darkness the light removes at its centre. */
  intensity: number;
}

/**
 * Darkness overlay with pools of light cut out of it. Each light fades in a few hard-edged steps
 * rather than a smooth gradient, which suits pixel art.
 */
export class LightLayer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(
    readonly width: number,
    readonly height: number,
    /** Number of brightness steps from the edge of a light to its centre. */
    readonly steps = 4,
  ) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = this.canvas.getContext('2d')!;
  }

  /** Draw the darkness (colour at the given opacity) with the lights cut out, over whatever is already drawn. */
  render(g: Gfx, darkness: string, opacity: number, lights: Light[]): void {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = darkness;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = '#000';
    for (const l of lights) {
      ctx.globalAlpha = Math.max(0, Math.min(1, l.intensity)) / this.steps;
      for (let i = 0; i < this.steps; i++) {
        const r = Math.max(1, Math.round(l.radius * (1 - i / this.steps)));
        const cx = Math.round(l.x);
        const cy = Math.round(l.y);
        for (let y = -r; y <= r; y++) {
          const half = Math.floor(Math.sqrt(r * r - y * y));
          ctx.fillRect(cx - half, cy + y, half * 2 + 1, 1);
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    g.withAlpha(opacity, () => g.ctx.drawImage(this.canvas, 0, 0));
  }
}
