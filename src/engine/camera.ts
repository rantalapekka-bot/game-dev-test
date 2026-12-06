import { clamp } from './math';

/** 2D camera over a world of known size. Positions are the top-left of the view in world pixels. */
export class Camera {
  x = 0;
  y = 0;

  constructor(
    public viewW: number,
    public viewH: number,
    public worldW: number,
    public worldH: number,
  ) {}

  /** Keep the view inside the world (centres the world if it's smaller than the view). */
  clampToWorld(): void {
    this.x = this.worldW <= this.viewW ? (this.worldW - this.viewW) / 2 : clamp(this.x, 0, this.worldW - this.viewW);
    this.y = this.worldH <= this.viewH ? (this.worldH - this.viewH) / 2 : clamp(this.y, 0, this.worldH - this.viewH);
  }

  centerOn(wx: number, wy: number): void {
    this.x = wx - this.viewW / 2;
    this.y = wy - this.viewH / 2;
    this.clampToWorld();
  }

  /** Smoothly move towards centring a point. `rate` is the fraction of the gap closed per second (frame-rate independent). */
  follow(wx: number, wy: number, dt: number, rate = 8): void {
    const k = 1 - Math.exp(-rate * dt);
    this.x += (wx - this.viewW / 2 - this.x) * k;
    this.y += (wy - this.viewH / 2 - this.y) * k;
    this.clampToWorld();
  }

  /** Integer offset to use when rendering, which avoids sub-pixel jitter in pixel art. */
  get renderX(): number {
    return Math.round(this.x);
  }

  get renderY(): number {
    return Math.round(this.y);
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: sx + this.renderX, y: sy + this.renderY };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return { x: wx - this.renderX, y: wy - this.renderY };
  }

  /** Range of tiles overlapping the view (inclusive), for culling tilemap drawing. */
  visibleTiles(tileSize: number, mapW: number, mapH: number): { x0: number; y0: number; x1: number; y1: number } {
    return {
      x0: Math.max(0, Math.floor(this.renderX / tileSize)),
      y0: Math.max(0, Math.floor(this.renderY / tileSize)),
      x1: Math.min(mapW - 1, Math.floor((this.renderX + this.viewW - 1) / tileSize)),
      y1: Math.min(mapH - 1, Math.floor((this.renderY + this.viewH - 1) / tileSize)),
    };
  }
}
