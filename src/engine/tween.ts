/** Easing functions: t in [0,1] -> [0,1]. */
export const Ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  outCubic: (t: number) => 1 - (1 - t) ** 3,
  outBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
  },
  outBounce: (t: number) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
} as const;

export type EaseFn = (t: number) => number;

type NumericKeys<T> = { [K in keyof T]: T[K] extends number ? K : never }[keyof T];

/** Tweens numeric properties of an object over time. */
export class Tween<T extends object> {
  private elapsed = 0;
  private from: Record<string, number> = {};
  private started = false;
  done = false;

  constructor(
    readonly target: T,
    readonly to: Partial<Record<NumericKeys<T>, number>>,
    readonly duration: number,
    readonly ease: EaseFn = Ease.linear,
    readonly onDone?: () => void,
  ) {}

  /** The target viewed as a plain record of numbers (only the keys in `to` are touched). */
  private get obj(): Record<string, number> {
    return this.target as unknown as Record<string, number>;
  }

  private goals(): [string, number][] {
    return Object.entries(this.to as Record<string, number>);
  }

  update(dt: number): void {
    if (this.done) return;
    if (!this.started) {
      // Capture start values lazily so a delayed tween starts from the value at that moment.
      for (const k of Object.keys(this.to)) this.from[k] = this.obj[k] as number;
      this.started = true;
    }
    this.elapsed += dt;
    const t = this.duration <= 0 ? 1 : Math.min(this.elapsed / this.duration, 1);
    const e = this.ease(t);
    for (const [k, b] of this.goals()) {
      const a = this.from[k] as number;
      this.obj[k] = a + (b - a) * e;
    }
    if (t >= 1) {
      this.done = true;
      this.onDone?.();
    }
  }

  /** Jump straight to the end values. */
  finish(): void {
    if (this.done) return;
    for (const [k, b] of this.goals()) this.obj[k] = b;
    this.done = true;
    this.onDone?.();
  }
}

interface TimelineEvent {
  at: number;
  fn: () => void;
  fired: boolean;
}

/**
 * A timeline of time-stamped callbacks and tweens, used for cutscenes (the contest replay), card flips and dice.
 * Time can be scaled (speed-up) and skipped to the end.
 */
export class Timeline {
  time = 0;
  speed = 1;
  private events: TimelineEvent[] = [];
  private tweens: { at: number; tween: Tween<object> }[] = [];

  /** Schedule a callback at an absolute time (seconds). */
  at(time: number, fn: () => void): this {
    this.events.push({ at: time, fn, fired: false });
    this.events.sort((a, b) => a.at - b.at);
    return this;
  }

  /** Schedule a tween to start at an absolute time. */
  tween<T extends object>(
    time: number,
    target: T,
    to: Partial<Record<NumericKeys<T>, number>>,
    duration: number,
    ease: EaseFn = Ease.linear,
  ): this {
    this.tweens.push({ at: time, tween: new Tween(target, to, duration, ease) as unknown as Tween<object> });
    return this;
  }

  /** Time at which the last event or tween finishes. */
  get duration(): number {
    let d = 0;
    for (const e of this.events) d = Math.max(d, e.at);
    for (const t of this.tweens) d = Math.max(d, t.at + t.tween.duration);
    return d;
  }

  get finished(): boolean {
    return this.time >= this.duration;
  }

  update(dt: number): void {
    const prev = this.time;
    this.time += dt * this.speed;
    for (const e of this.events) {
      if (e.at > this.time) break;
      if (!e.fired) {
        e.fired = true;
        e.fn();
      }
    }
    for (const t of this.tweens) {
      if (t.tween.done || t.at > this.time) continue;
      // Only advance by the part of this step that's after the tween's start.
      t.tween.update(this.time - Math.max(prev, t.at));
    }
  }

  /** Fire every remaining event and finish every tween, in time order. */
  skipToEnd(): void {
    for (const e of this.events) {
      if (!e.fired) {
        e.fired = true;
        e.fn();
      }
    }
    for (const t of this.tweens) t.tween.finish();
    this.time = Math.max(this.time, this.duration);
  }
}
