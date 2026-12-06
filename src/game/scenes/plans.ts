import type { Engine } from '../../engine/engine';
import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect, type Rect } from '../../engine/math';
import { drawIcon, type IconKey } from '../art';
import { CARDS, RECIPES, RESOURCES, resourcesShown, VERSES, type Resource } from '../data/cards';
import { BUILDINGS, GROWTH } from '../data/progress';
import { PAL } from '../palette';
import { nextLevel, type Campaign, type Cost } from '../systems/campaign';
import type { Journey } from '../systems/journey';

/** What each resource is, for tooltips and the legend (the v0.6 playtest read the honey icon as "sap"). */
export const RESOURCE_TIPS: Record<Resource, string> = {
  wood: 'Wood: from forests. Buildings, torches and shields.',
  food: 'Food: from bogs, fields and fishing. Feeds Hiillos (XP) and makes Trail Bread.',
  iron: 'Iron: bog iron, from bogs. The smithy, spears and wards.',
  honey: 'Honey: wild honey from groves and bee trees. The best food for Hiillos (3 XP) and makes Honey Mead.',
  copper: "Copper: ore from the fell sides of Pohjola. Copper cards and the village's greatest buildings.",
};

/**
 * The plans: what the village can build next, what the workshop can make and which words pair into verses. Opened on
 * the board with P, so gathering isn't blind (the v0.6 playtest: "I'm just blindly gathering").
 */
export function updatePlans(engine: Engine, c: Campaign, j: Journey, area: Rect): void {
  const { ui, assets, input, gfx } = engine;
  const r = rect(area.x + 8, area.y + 6, area.w - 16, area.h - 12);
  ui.panel(r, { title: 'Plans (P to close)' });
  const font = gfx.font;
  const colW = Math.floor((r.w - 30) / 2);
  const left = r.x + 10;
  const right = left + colW + 10;
  const have = (res: Resource) => j.home[res];

  const costRow = (g: Gfx, cost: Cost, x: number, y: number): void => {
    for (const res of RESOURCES) {
      const n = cost[res];
      if (!n) continue;
      drawIcon(g, assets, res as IconKey, x, y + 6, 12);
      g.text(`${n}`, x + 7, y + 1, { color: have(res) >= n ? PAL.white : PAL.red, shadow: PAL.void });
      x -= 24;
    }
  };

  // The legend: what the icons are.
  const legendY = r.y + 20;
  const shown = resourcesShown(Math.ceil(j.moon / 3), j.home);
  const step = shown.length > 4 ? 58 : 70;
  ui.draw((g) => {
    shown.forEach((res, i) => {
      const x = left + 6 + i * step;
      drawIcon(g, assets, res as IconKey, x, legendY + 6, 12);
      g.text(res, x + 9, legendY + 1, { color: PAL.dim, shadow: PAL.void });
    });
    g.text('Red: not enough at home yet.', right + colW, legendY + 1, { color: PAL.dim, align: 'right', shadow: PAL.void });
  });
  shown.forEach((res, i) => {
    if (pointInRect(input.mouseX, input.mouseY, rect(left + i * step, legendY - 2, step - 6, 14))) ui.tooltip(RESOURCE_TIPS[res], `plans:${res}`, 0.2);
  });

  // Left: the village and the hearth.
  let y = legendY + 20;
  const heading = (x: number, yy: number, text: string) => ui.draw((g) => g.text(text, x, yy, { color: PAL.gold, shadow: PAL.void }));
  heading(left, y, 'Village (at the end of the moon)');
  y += 15;
  for (const b of BUILDINGS) {
    const level = c.buildings[b.id];
    const next = nextLevel(c, b.id);
    const name = `${b.name}${level > 0 ? ` ${level}` : ''}${next ? ` > ${next.level}` : ': done'}`;
    const lines = next ? font.wrap(next.text, colW - 4) : [];
    const yy = y;
    ui.draw((g) => {
      g.text(name, left, yy, { color: next ? PAL.white : PAL.dim, shadow: PAL.void });
      if (next) costRow(g, next.cost, left + colW - 18, yy);
      lines.forEach((l, i) => g.text(l, left + 4, yy + 12 + i * 11, { color: PAL.dim, shadow: PAL.void }));
    });
    y += 14 + lines.length * 11 + 3;
  }
  y += 4;
  heading(left, y, 'Hearth');
  const hearth = font.wrap(`Feed Hiillos for XP: 1 food = ${GROWTH.feast.food} XP, 1 honey = ${GROWTH.feast.honey} XP.`, colW - 4);
  const hy = y + 13;
  ui.draw((g) => hearth.forEach((l, i) => g.text(l, left + 4, hy + i * 11, { color: PAL.dim, shadow: PAL.void })));

  // Right: the workshop and the verses.
  y = legendY + 20;
  heading(right, y, `Workshop (up to ${GROWTH.gearSlots} cards a duel)`);
  y += 15;
  for (const rec of RECIPES) {
    const card = CARDS[rec.card]!;
    const locked = (rec.smithy ?? 1) > c.buildings.smithy;
    const yy = y;
    ui.draw((g) => {
      g.text(`${card.name}${locked ? ` (smithy ${rec.smithy})` : ''}`, right, yy, { color: locked ? PAL.dim : PAL.white, shadow: PAL.void });
      costRow(g, rec.needs, right + colW - 18, yy);
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(right, yy - 2, colW, 13))) ui.tooltip(card.text, `plans:${rec.card}`, 0.2);
    y += 13;
  }
  y += 6;
  heading(right, y, 'Verses: two words make one');
  y += 15;
  const known = new Set(j.words);
  const seen = VERSES.filter((v) => v.words.some((w) => known.has(w)));
  for (const v of seen) {
    const done = v.words.every((w) => known.has(w));
    const words = v.words.map((w) => (known.has(w) ? w : '?')).join(' + ');
    const text = done ? `${words}: ${CARDS[v.card]!.name}` : words;
    const yy = y;
    ui.draw((g) => g.text(text, right, yy, { color: done ? PAL.gold : PAL.dim, shadow: PAL.void }));
    if (done && pointInRect(input.mouseX, input.mouseY, rect(right, yy - 2, colW, 13))) ui.tooltip(`${CARDS[v.card]!.text} Hiillos sings it in every duel from now on.`, `plans:${v.card}`, 0.2);
    y += 12;
  }
  const hidden = VERSES.length - seen.length;
  const note = font.wrap(
    `${seen.length ? '' : 'Read runestones to learn lost words. '}${hidden ? `${hidden} more verse${hidden > 1 ? 's' : ''} hide in words you don't know yet. ` : ''}A verse joins Hiillos's deck by itself; it isn't crafted.`,
    colW - 4,
  );
  const ny = y + 2;
  ui.draw((g) => note.forEach((l, i) => g.text(l, right, ny + i * 11, { color: PAL.dim, shadow: PAL.void })));
}
