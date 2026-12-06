import type { Gfx } from './gfx';

/** A grid of equally sized frames in one image. */
export class SpriteSheet {
  readonly columns: number;

  constructor(
    readonly image: CanvasImageSource & { width: number; height: number },
    readonly frameW: number,
    readonly frameH: number,
  ) {
    this.columns = Math.max(1, Math.floor(image.width / frameW));
  }

  frameRect(frame: number): { sx: number; sy: number } {
    return { sx: (frame % this.columns) * this.frameW, sy: Math.floor(frame / this.columns) * this.frameH };
  }

  draw(g: Gfx, frame: number, x: number, y: number, opts: { flipX?: boolean; alpha?: number } = {}): void {
    const { sx, sy } = this.frameRect(frame);
    g.image(this.image, sx, sy, this.frameW, this.frameH, x, y, opts);
  }
}

export interface AnimationDef {
  frames: number[];
  fps: number;
  loop?: boolean;
}

/** Time-based frame selection; pure, so it can be tested. */
export function animationFrame(def: AnimationDef, time: number): number {
  const n = def.frames.length;
  if (n === 0) throw new Error('animation has no frames');
  const i = Math.floor(time * def.fps);
  const at = def.loop === false ? Math.min(i, n - 1) : ((i % n) + n) % n;
  return def.frames[at]!;
}

/** Plays one animation at a time. */
export class Animator {
  time = 0;
  private current: string;

  constructor(
    readonly anims: Record<string, AnimationDef>,
    initial: string,
  ) {
    if (!anims[initial]) throw new Error(`unknown animation: ${initial}`);
    this.current = initial;
  }

  play(name: string, restart = false): void {
    if (!this.anims[name]) throw new Error(`unknown animation: ${name}`);
    if (name !== this.current || restart) this.time = 0;
    this.current = name;
  }

  get name(): string {
    return this.current;
  }

  get finished(): boolean {
    const def = this.anims[this.current]!;
    return def.loop === false && this.time * def.fps >= def.frames.length;
  }

  update(dt: number): void {
    this.time += dt;
  }

  get frame(): number {
    return animationFrame(this.anims[this.current]!, this.time);
  }
}
