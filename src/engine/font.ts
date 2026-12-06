import { DEFAULT_GLYPHS, FALLBACK_GLYPH } from './font-default';

export interface Glyph {
  /** Pixel coordinates within the glyph, relative to its trimmed left edge and the top of the cell. */
  pixels: [number, number][];
  width: number;
}

export interface FontMetricsOptions {
  cellHeight: number;
  lineHeight: number;
  spaceWidth: number;
  letterSpacing: number;
}

/** Parse the compact glyph spec format used in font-default.ts. */
export function parseGlyph(spec: string): Glyph {
  let startRow = 1;
  let s = spec;
  if (s.startsWith('^')) {
    startRow = 0;
    s = s.slice(1);
  }
  const rows = s.split(' ');
  const raw: [number, number][] = [];
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) if (row[c] === '#') raw.push([c, r + startRow]);
  });
  if (raw.length === 0) return { pixels: [], width: 0 };
  const minC = Math.min(...raw.map((p) => p[0]));
  const maxC = Math.max(...raw.map((p) => p[0]));
  return { pixels: raw.map(([c, r]) => [c - minC, r]), width: maxC - minC + 1 };
}

/**
 * Text layout without any rendering: glyph widths, measuring and word wrapping.
 * Kept separate from the canvas code so layout can be unit tested in Node.
 */
export class FontMetrics {
  readonly glyphs = new Map<string, Glyph>();
  readonly fallback: Glyph;

  constructor(
    specs: Record<string, string> = DEFAULT_GLYPHS,
    readonly opts: FontMetricsOptions = { cellHeight: 10, lineHeight: 11, spaceWidth: 3, letterSpacing: 1 },
  ) {
    for (const [ch, spec] of Object.entries(specs)) this.glyphs.set(ch, parseGlyph(spec));
    this.fallback = parseGlyph(FALLBACK_GLYPH);
  }

  glyph(ch: string): Glyph {
    return this.glyphs.get(ch) ?? this.fallback;
  }

  charAdvance(ch: string): number {
    if (ch === ' ') return this.opts.spaceWidth + this.opts.letterSpacing;
    return this.glyph(ch).width + this.opts.letterSpacing;
  }

  /** Width in pixels of a single line (no trailing letter spacing). */
  measure(text: string): number {
    let w = 0;
    for (const ch of text) w += this.charAdvance(ch);
    return Math.max(0, w - (text.length > 0 ? this.opts.letterSpacing : 0));
  }

  /**
   * Word-wrap text to a maximum width. Respects explicit '\n'. Words longer than the width
   * are broken by character so nothing ever overflows.
   */
  wrap(text: string, maxWidth: number): string[] {
    const out: string[] = [];
    for (const para of text.split('\n')) {
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const candidate = line.length === 0 ? word : `${line} ${word}`;
        if (this.measure(candidate) <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line.length > 0) out.push(line);
        // Break an over-long word by characters.
        let rest = word;
        while (this.measure(rest) > maxWidth && rest.length > 1) {
          let n = rest.length - 1;
          while (n > 1 && this.measure(rest.slice(0, n)) > maxWidth) n--;
          out.push(rest.slice(0, n));
          rest = rest.slice(n);
        }
        line = rest;
      }
      out.push(line);
    }
    return out;
  }

  /** Height in pixels of a block of `lines` lines. */
  blockHeight(lines: number): number {
    return lines <= 0 ? 0 : (lines - 1) * this.opts.lineHeight + this.opts.cellHeight;
  }
}

export type TextAlign = 'left' | 'center' | 'right';

/**
 * Canvas-backed bitmap font. Glyphs are drawn once into a white atlas, and tinted copies
 * are cached per colour, so drawing text is just a series of drawImage calls.
 */
export class BitmapFont {
  readonly metrics: FontMetrics;
  private atlas: HTMLCanvasElement;
  private offsets = new Map<string, number>();
  private tinted = new Map<string, HTMLCanvasElement>();

  constructor(metrics = new FontMetrics()) {
    this.metrics = metrics;
    const chars = [...metrics.glyphs.keys()];
    let x = 0;
    for (const ch of chars) {
      this.offsets.set(ch, x);
      x += metrics.glyph(ch).width + 1;
    }
    this.offsets.set('\u0000', x); // fallback glyph slot
    x += metrics.fallback.width + 1;
    this.atlas = document.createElement('canvas');
    this.atlas.width = Math.max(1, x);
    this.atlas.height = metrics.opts.cellHeight;
    const ctx = this.atlas.getContext('2d')!;
    ctx.fillStyle = '#fff';
    const paint = (g: Glyph, ox: number) => {
      for (const [px, py] of g.pixels) ctx.fillRect(ox + px, py, 1, 1);
    };
    for (const ch of chars) paint(metrics.glyph(ch), this.offsets.get(ch)!);
    paint(metrics.fallback, this.offsets.get('\u0000')!);
  }

  get lineHeight(): number {
    return this.metrics.opts.lineHeight;
  }

  measure(text: string): number {
    return this.metrics.measure(text);
  }

  wrap(text: string, maxWidth: number): string[] {
    return this.metrics.wrap(text, maxWidth);
  }

  private atlasFor(color: string): HTMLCanvasElement {
    let c = this.tinted.get(color);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = this.atlas.width;
    c.height = this.atlas.height;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(this.atlas, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, c.width, c.height);
    this.tinted.set(color, c);
    return c;
  }

  /** Draw one line of text with its top-left (or top-centre/right) at x, y, optionally scaled by a whole number. */
  drawLine(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, align: TextAlign = 'left', scale = 1): void {
    const atlas = this.atlasFor(color);
    const w = this.measure(text) * scale;
    let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
    const cy = Math.round(y);
    const h = this.metrics.opts.cellHeight;
    for (const ch of text) {
      if (ch !== ' ') {
        const known = this.metrics.glyphs.has(ch);
        const g = known ? this.metrics.glyph(ch) : this.metrics.fallback;
        const ox = this.offsets.get(known ? ch : '\u0000')!;
        if (g.width > 0) ctx.drawImage(atlas, ox, 0, g.width, h, cx, cy, g.width * scale, h * scale);
      }
      cx += this.metrics.charAdvance(ch) * scale;
    }
  }
}
