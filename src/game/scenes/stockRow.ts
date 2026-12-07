import type { Assets } from '../../engine/assets';
import type { Gfx } from '../../engine/gfx';
import { drawIcon, type IconKey } from '../art';
import type { Resource } from '../data/cards';
import { PAL } from '../palette';

/**
 * A row of resources, an icon and "3 wood" each, laid out by the text's real width (v0.9: with copper, the fixed
 * spacing ran the labels into each other). If the names don't fit in `maxW`, only the numbers are shown.
 */
export function drawStockRow(g: Gfx, assets: Assets, shown: readonly Resource[], stock: Record<Resource, number>, x: number, y: number, maxW: number): void {
  const font = g.font;
  const gap = 10;
  const label = (r: Resource, named: boolean) => (named ? `${stock[r]} ${r}` : `${stock[r]}`);
  // Each item: the icon (centred 8 pixels in), then its text 11 pixels further on.
  const width = (named: boolean) => shown.reduce((w, r) => w + 19 + font.metrics.measure(label(r, named)) + gap, -gap);
  const named = width(true) <= maxW;
  let cx = x + 8;
  for (const r of shown) {
    drawIcon(g, assets, r as IconKey, cx, y + 5);
    const text = label(r, named);
    g.text(text, cx + 11, y, { color: stock[r] > 0 ? PAL.white : PAL.dim, shadow: PAL.void });
    cx += 19 + font.metrics.measure(text) + gap;
  }
}
