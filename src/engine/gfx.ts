import type { BitmapFont, TextAlign } from './font';
import type { Rect } from './math';

export interface TextOptions {
  color?: string;
  align?: TextAlign;
  /** Wrap to this width (pixels). */
  maxWidth?: number;
  /** Draw a 1px shadow in this colour (down-right). */
  shadow?: string;
  /** Whole-number scale for big text (titles). */
  scale?: number;
}

/**
 * Pixel-art drawing API over a low-resolution canvas. Every coordinate is rounded to whole pixels,
 * and lines and rectangles are built from fillRect so nothing is anti-aliased.
 */
export class Gfx {
  private offsets: { x: number; y: number }[] = [];
  private ox = 0;
  private oy = 0;

  constructor(
    readonly ctx: CanvasRenderingContext2D,
    readonly width: number,
    readonly height: number,
    public font: BitmapFont,
  ) {
    ctx.imageSmoothingEnabled = false;
  }

  /** Shift everything drawn afterwards by (-x, -y), for example by a camera's render offset. */
  pushOffset(x: number, y: number): void {
    this.offsets.push({ x: this.ox, y: this.oy });
    this.ox -= Math.round(x);
    this.oy -= Math.round(y);
  }

  popOffset(): void {
    const o = this.offsets.pop();
    if (o) {
      this.ox = o.x;
      this.oy = o.y;
    }
  }

  clear(color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  fillRect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x) + this.ox, Math.round(y) + this.oy, Math.round(w), Math.round(h));
  }

  /** 1px outline drawn inside the rectangle. */
  strokeRect(x: number, y: number, w: number, h: number, color: string): void {
    this.fillRect(x, y, w, 1, color);
    this.fillRect(x, y + h - 1, w, 1, color);
    this.fillRect(x, y + 1, 1, h - 2, color);
    this.fillRect(x + w - 1, y + 1, 1, h - 2, color);
  }

  rect(r: Rect, fill?: string, stroke?: string): void {
    if (fill) this.fillRect(r.x, r.y, r.w, r.h, fill);
    if (stroke) this.strokeRect(r.x, r.y, r.w, r.h, stroke);
  }

  pixel(x: number, y: number, color: string): void {
    this.fillRect(x, y, 1, 1, color);
  }

  /** Bresenham line made of single pixels. */
  line(x0: number, y0: number, x1: number, y1: number, color: string): void {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    this.ctx.fillStyle = color;
    for (;;) {
      this.ctx.fillRect(x0 + this.ox, y0 + this.oy, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** Filled pixel circle (scanline). */
  fillCircle(cx: number, cy: number, r: number, color: string): void {
    cx = Math.round(cx);
    cy = Math.round(cy);
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r + r - y * y));
      this.fillRect(cx - half, cy + y, half * 2 + 1, 1, color);
    }
  }

  image(
    img: CanvasImageSource,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    dx: number,
    dy: number,
    opts: { flipX?: boolean; alpha?: number; scale?: number; w?: number; h?: number } = {},
  ): void {
    const { flipX = false, alpha = 1, scale = 1 } = opts;
    const ctx = this.ctx;
    const x = Math.round(dx) + this.ox;
    const y = Math.round(dy) + this.oy;
    const w = opts.w ?? sw * scale;
    const h = opts.h ?? sh * scale;
    if (alpha !== 1) ctx.globalAlpha = alpha;
    if (flipX) {
      ctx.save();
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
      ctx.restore();
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    }
    if (alpha !== 1) ctx.globalAlpha = 1;
  }

  /** Run drawing code at a reduced opacity. */
  withAlpha(alpha: number, draw: () => void): void {
    const prev = this.ctx.globalAlpha;
    this.ctx.globalAlpha = prev * alpha;
    draw();
    this.ctx.globalAlpha = prev;
  }

  /** Draw text; returns the height used. Supports wrapping, alignment and a drop shadow. */
  text(str: string, x: number, y: number, opts: TextOptions = {}): number {
    const { color = '#ffffff', align = 'left', maxWidth, shadow } = opts;
    const scale = Math.max(1, Math.round(opts.scale ?? 1));
    const lines = maxWidth ? this.font.wrap(str, maxWidth / scale) : str.split('\n');
    const lh = this.font.lineHeight * scale;
    lines.forEach((line, i) => {
      const ly = Math.round(y) + i * lh + this.oy;
      const lx = Math.round(x) + this.ox;
      if (shadow) this.font.drawLine(this.ctx, line, lx + scale, ly + scale, shadow, align, scale);
      this.font.drawLine(this.ctx, line, lx, ly, color, align, scale);
    });
    return this.font.metrics.blockHeight(lines.length) * scale;
  }
}
