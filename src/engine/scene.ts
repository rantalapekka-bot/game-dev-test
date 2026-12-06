import type { Engine } from './engine';
import type { Gfx } from './gfx';

/**
 * A screen or state (title, board, village, contest, a card pop-up…). Scenes live on a stack:
 * only the top scene updates, and scenes are drawn bottom-up starting from the highest opaque one,
 * so overlays (cards, pause) can be drawn over the board.
 */
export abstract class Scene {
  /** Set by the SceneStack when the scene is pushed. */
  engine!: Engine;
  /** If true, the scene below is drawn underneath this one. */
  transparent = false;
  /** Human-readable name for the debug overlay. */
  abstract readonly name: string;

  enter(): void {}
  exit(): void {}
  /** Another scene was pushed on top of this one. */
  pause(): void {}
  /** The scene above this one was popped. */
  resume(): void {}
  abstract update(dt: number): void;
  abstract render(g: Gfx, alpha: number): void;
}

export class SceneStack {
  private stack: Scene[] = [];
  private pending: (() => void)[] = [];

  constructor(private readonly engine: Engine) {}

  get top(): Scene | undefined {
    return this.stack[this.stack.length - 1];
  }

  get names(): string[] {
    return this.stack.map((s) => s.name);
  }

  /** Changes are applied between updates, so a scene can safely push or pop itself while updating. */
  push(scene: Scene): void {
    this.pending.push(() => {
      this.top?.pause();
      scene.engine = this.engine;
      this.stack.push(scene);
      scene.enter();
    });
  }

  pop(): void {
    this.pending.push(() => {
      const s = this.stack.pop();
      s?.exit();
      this.top?.resume();
    });
  }

  /** Replace the top scene. */
  replace(scene: Scene): void {
    this.pending.push(() => {
      this.stack.pop()?.exit();
      scene.engine = this.engine;
      this.stack.push(scene);
      scene.enter();
    });
  }

  /** Clear the whole stack and start fresh with one scene. */
  reset(scene: Scene): void {
    this.pending.push(() => {
      while (this.stack.length > 0) this.stack.pop()!.exit();
      scene.engine = this.engine;
      this.stack.push(scene);
      scene.enter();
    });
  }

  applyPending(): void {
    while (this.pending.length > 0) this.pending.shift()!();
  }

  update(dt: number): void {
    this.applyPending();
    this.top?.update(dt);
    this.applyPending();
  }

  render(g: Gfx, alpha: number): void {
    let start = this.stack.length - 1;
    while (start > 0 && this.stack[start]!.transparent) start--;
    for (let i = Math.max(0, start); i < this.stack.length; i++) this.stack[i]!.render(g, alpha);
  }
}
