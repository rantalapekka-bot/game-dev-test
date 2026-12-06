/** Fog of war: every tile is unknown, seen before (remembered) or currently visible. */
export const FogState = {
  Unknown: 0,
  Seen: 1,
  Visible: 2,
} as const;
export type FogState = (typeof FogState)[keyof typeof FogState];

export class FogGrid {
  readonly states: Uint8Array;

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.states = new Uint8Array(width * height);
  }

  get(x: number, y: number): FogState {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return FogState.Unknown;
    return this.states[y * this.width + x] as FogState;
  }

  /** Turn everything currently visible into remembered (call before revealing the new view). */
  fadeVisible(): void {
    for (let i = 0; i < this.states.length; i++) if (this.states[i] === FogState.Visible) this.states[i] = FogState.Seen;
  }

  /** Make tiles within a circular radius visible. */
  reveal(cx: number, cy: number, radius: number): void {
    const r2 = radius * radius + radius; // +radius gives rounder small circles
    for (let y = Math.max(0, cy - radius); y <= Math.min(this.height - 1, cy + radius); y++)
      for (let x = Math.max(0, cx - radius); x <= Math.min(this.width - 1, cx + radius); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) this.states[y * this.width + x] = FogState.Visible;
  }

  isKnown(x: number, y: number): boolean {
    return this.get(x, y) !== FogState.Unknown;
  }

  /** Serializable form for save games. */
  toJSON(): number[] {
    return Array.from(this.states);
  }

  static fromJSON(width: number, height: number, data: number[]): FogGrid {
    const f = new FogGrid(width, height);
    f.states.set(data);
    return f;
  }
}
