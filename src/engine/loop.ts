/**
 * Fixed-timestep stepping logic, kept free of requestAnimationFrame so it can be unit tested.
 * The game updates at a constant dt; rendering gets an interpolation alpha in [0, 1).
 */
export class FixedStepper {
  private accumulator = 0;

  constructor(
    readonly dt: number = 1 / 60,
    /** Largest frame time accepted, so a long pause (tab switch) doesn't fast-forward the game. */
    readonly maxFrameTime: number = 0.25,
    /** Cap on updates per frame to avoid a spiral of death on slow machines. */
    readonly maxSteps: number = 8,
  ) {}

  /** Feed the real elapsed time; returns how many fixed updates to run and the render alpha. */
  advance(frameTime: number): { steps: number; alpha: number } {
    this.accumulator += Math.min(Math.max(frameTime, 0), this.maxFrameTime);
    let steps = 0;
    while (this.accumulator >= this.dt && steps < this.maxSteps) {
      this.accumulator -= this.dt;
      steps++;
    }
    // If we hit the cap, drop the backlog instead of carrying it forward forever.
    if (steps === this.maxSteps && this.accumulator >= this.dt) this.accumulator = 0;
    return { steps, alpha: this.accumulator / this.dt };
  }

  reset(): void {
    this.accumulator = 0;
  }
}

export interface LoopCallbacks {
  update(dt: number): void;
  render(alpha: number, frameTime: number): void;
}

/** Browser driver for FixedStepper using requestAnimationFrame. */
export class GameLoop {
  readonly stepper: FixedStepper;
  private last = 0;
  private handle = 0;
  private running = false;

  constructor(
    private readonly callbacks: LoopCallbacks,
    dt = 1 / 60,
  ) {
    this.stepper = new FixedStepper(dt);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.stepper.reset();
    const frame = (now: number) => {
      if (!this.running) return;
      const frameTime = (now - this.last) / 1000;
      this.last = now;
      const { steps, alpha } = this.stepper.advance(frameTime);
      for (let i = 0; i < steps; i++) this.callbacks.update(this.stepper.dt);
      this.callbacks.render(alpha, frameTime);
      this.handle = requestAnimationFrame(frame);
    };
    this.handle = requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.handle);
  }
}
