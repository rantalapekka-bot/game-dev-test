import { describe, expect, it } from 'vitest';
import { FontMetrics, parseGlyph } from '../src/engine/font';
import { DEFAULT_GLYPHS } from '../src/engine/font-default';

describe('default font', () => {
  const m = new FontMetrics();

  it('has every character the game needs, including ä and ö', () => {
    const needed = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÄÖäö.,!?:;\'"-+/()%';
    for (const ch of needed) expect(DEFAULT_GLYPHS[ch], `missing glyph ${ch}`).toBeDefined();
  });

  it('every glyph fits in the 10-row cell and rows are rectangular', () => {
    for (const [ch, spec] of Object.entries(DEFAULT_GLYPHS)) {
      const g = parseGlyph(spec);
      expect(g.width, ch).toBeGreaterThan(0);
      for (const [, y] of g.pixels) expect(y, ch).toBeLessThan(10);
      const rows = spec.replace('^', '').split(' ');
      expect(new Set(rows.map((r) => r.length)).size, `ragged rows in ${ch}`).toBe(1);
    }
  });

  it('trims glyphs so the font is proportional', () => {
    expect(m.glyph('i').width).toBe(1);
    expect(m.glyph('M').width).toBe(5);
    expect(m.measure('ii')).toBe(3); // 1 + spacing 1 + 1
  });

  it('wraps on word boundaries without overflowing', () => {
    const text = 'Louhi has stolen the sun and moon from the sky over Väinölä';
    const lines = m.wrap(text, 80);
    expect(lines.length).toBeGreaterThan(1);
    for (const l of lines) expect(m.measure(l)).toBeLessThanOrEqual(80);
    expect(lines.join(' ')).toBe(text);
  });

  it('breaks words longer than the line and keeps explicit newlines', () => {
    const lines = m.wrap('Väinämöinen\nsings', 20);
    for (const l of lines) expect(m.measure(l)).toBeLessThanOrEqual(20);
    expect(lines.join('')).toBe('Väinämöinensings');
    expect(m.wrap('a\nb', 100)).toEqual(['a', 'b']);
  });
});
