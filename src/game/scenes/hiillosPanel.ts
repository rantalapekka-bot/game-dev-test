import type { Engine } from '../../engine/engine';
import { pointInRect, rect, type Rect } from '../../engine/math';
import { BRANCHES, TALENTS, type TalentDef } from '../data/progress';
import { HIILLOS_VERSES } from '../data/story';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import type { Sfx } from '../sfx';
import { canLearn, learn, levelOf, levelProgress, MAX_LEVEL, originVerses, startVitality, TALENT_POINTS, talentPoints, vitality, woundsText, type Campaign } from '../systems/campaign';

/** The panel's size. */
export const HIILLOS_PANEL = { w: 306, h: 296 };

/**
 * The talent grid: a column per branch, a row per tier (four since v0.10). The whole box is the button. Each box's text
 * fits three lines (checked in tests/progress.test.ts).
 */
export const TALENT_GRID = { x: 8, y: 64, colW: 98, rowH: 56, boxW: 92, boxH: 52, textW: 84, textLines: 3 };

/** Where a talent's box is, from the panel's top-left. */
export const talentBox = (col: number, tier: number) =>
  rect(TALENT_GRID.x + col * TALENT_GRID.colW, TALENT_GRID.y + (tier - 1) * TALENT_GRID.rowH, TALENT_GRID.boxW, TALENT_GRID.boxH);

/**
 * Hiillos's panel: level, XP, vitality, the origin verses found, and the talent tree with Learn buttons. Shown in the
 * village and right after a duel that gave a level (the v0.7 playtest: a level-up should be usable at once).
 */
export class HiillosPanel {
  /** Seconds left of the level number's flash (after a level-up). */
  flashLevel = 0;
  private time = 0;

  constructor(
    private readonly c: Campaign,
    private readonly sfx: Sfx,
  ) {}

  update(engine: Engine, dt: number, ox: number, oy: number): void {
    const { ui, input } = engine;
    const c = this.c;
    const h = c.hiillos;
    this.time += dt;
    this.flashLevel = Math.max(0, this.flashLevel - dt);
    const level = levelOf(h.xp);
    const points = talentPoints(h);
    ui.panel(rect(ox, oy, HIILLOS_PANEL.w, HIILLOS_PANEL.h), { title: 'Hiillos' });
    const prog = levelProgress(h.xp);
    ui.draw((g) => {
      g.text(`Level ${level}`, ox + 10, oy + 18, { color: this.flashLevel > 0 && Math.floor(this.time * 8) % 2 ? PAL.white : PAL.gold, shadow: PAL.void });
      const now = startVitality(c);
      const max = vitality(c);
      g.text(`${now}/${max} vitality`, ox + 296, oy + 18, { color: now < max ? PAL.amber : PAL.dim, align: 'right', shadow: PAL.void });
      const hint =
        points > 0
          ? `${points} talent point${points > 1 ? 's' : ''} to spend: click a talent`
          : level < MAX_LEVEL
            ? `Next point at level ${level + 1}: feast or win duels.`
            : `All ${TALENT_POINTS + (h.gift ?? 0)} points earned: the top level.`;
      g.text(hint, ox + 10, oy + 36, { color: points > 0 ? PAL.amber : PAL.dim, shadow: PAL.void });
      g.text(`Embers ${c.origin.length}/${HIILLOS_VERSES.length}`, ox + 296, oy + 36, { color: c.origin.length ? PAL.gold : PAL.dim, align: 'right', shadow: PAL.void });
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(ox + 206, oy + 14, 96, 14))) ui.tooltip(woundsText(c), 'hiillos:vitality', 0.2);
    if (pointInRect(input.mouseX, input.mouseY, rect(ox + 6, oy + 32, 206, 14)))
      ui.tooltip(
        `A talent point for every level, ${TALENT_POINTS + (h.gift ?? 0)} in all, and ${TALENTS.length} talents: not every one can be learned. Each needs the one above it in its branch. Learned: ${h.talents.length}.`,
        'hiillos:points',
        0.2,
      );
    if (pointInRect(input.mouseX, input.mouseY, rect(ox + 218, oy + 32, 84, 14))) {
      const found = originVerses(c);
      ui.tooltip(
        found.length
          ? ["Verses of Hiillos's own origin, from embers in the snow:", ...found.map((v) => `${v.lines.join(' ')} (${v.bonus})`)].join('\n')
          : 'Not even Hiillos knows where he came from. Look for embers glowing in the snow: one each moon.',
        'hiillos:origin',
        0.2,
      );
    }
    if (prog) ui.bar(rect(ox + 58, oy + 18, 140, 10), prog[0], prog[1], PAL.amber, `${h.xp} XP`);
    else ui.draw((g) => g.text(`${h.xp} XP`, ox + 58, oy + 18, { color: PAL.dim, shadow: PAL.void }));

    BRANCHES.forEach((br, col) => {
      const head = talentBox(col, 1);
      ui.draw((g) => g.text(br.name, ox + head.x + head.w / 2, oy + 52, { color: PAL.copper, align: 'center', shadow: PAL.void }));
      for (const t of TALENTS.filter((t) => t.branch === br.id)) {
        const r = talentBox(col, t.tier);
        this.updateTalent(engine, t, rect(ox + r.x, oy + r.y, r.w, r.h));
      }
    });
  }

  private updateTalent(engine: Engine, t: TalentDef, r: Rect): void {
    const { ui, input } = engine;
    const c = this.c;
    const known = c.hiillos.talents.includes(t.id);
    const open = canLearn(c, t.id);
    const before = TALENTS.find((o) => o.branch === t.branch && o.tier === t.tier - 1);
    const why = known
      ? 'Learned.'
      : open
        ? 'Click to learn it.'
        : before && !c.hiillos.talents.includes(before.id)
          ? `Needs ${before.name} first.`
          : 'Needs a talent point: feast or win duels.';
    const tip = `${t.name}: ${t.detail ?? t.text} ${why}`;
    // The whole box is the button, so the text has room for four tiers.
    if (open && ui.button(`learn:${t.id}`, r, '', { tooltip: tip })) {
      learn(c, t.id);
      playLog.event('talent', { talent: t.id, talents: [...c.hiillos.talents] });
      this.sfx.fragment();
    }
    if (!open && pointInRect(input.mouseX, input.mouseY, r)) ui.tooltip(tip, `talent:${t.id}`, 0.3);
    const cx = r.x + Math.floor(r.w / 2);
    ui.draw((g) => {
      if (open) g.rect(r, undefined, PAL.amber);
      else g.rect(r, known ? PAL.night3 : PAL.night2, known ? PAL.gold : PAL.night3);
      g.withAlpha(known || open ? 1 : 0.5, () => {
        g.text(t.name, cx, r.y + 4, { color: known ? PAL.gold : open ? PAL.amber : PAL.white, align: 'center', shadow: PAL.void });
        g.text(t.text, cx, r.y + 16, { color: known || open ? PAL.white : PAL.dim, align: 'center', maxWidth: TALENT_GRID.textW, shadow: PAL.void });
      });
    });
  }
}
