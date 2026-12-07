import type { Engine } from '../../engine/engine';
import { pointInRect, rect } from '../../engine/math';
import { BRANCHES, TALENTS, type TalentDef } from '../data/progress';
import { HIILLOS_VERSES } from '../data/story';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import type { Sfx } from '../sfx';
import { canLearn, learn, levelOf, levelProgress, originVerses, startVitality, talentPoints, vitality, woundsText, type Campaign } from '../systems/campaign';

/** The panel's size. */
export const HIILLOS_PANEL = { w: 306, h: 296 };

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
      const hint = points > 0 ? `${points} talent point${points > 1 ? 's' : ''} to spend` : 'Feast or win duels to level up.';
      g.text(hint, ox + 10, oy + 38, { color: points > 0 ? PAL.amber : PAL.dim, shadow: PAL.void });
      g.text(`Embers ${c.origin.length}/${HIILLOS_VERSES.length}`, ox + 296, oy + 38, { color: c.origin.length ? PAL.gold : PAL.dim, align: 'right', shadow: PAL.void });
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(ox + 206, oy + 14, 96, 14))) ui.tooltip(woundsText(c), 'hiillos:vitality', 0.2);
    if (pointInRect(input.mouseX, input.mouseY, rect(ox + 218, oy + 34, 84, 14))) {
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
      const x = ox + 8 + col * 98;
      ui.draw((g) => g.text(br.name, x + 46, oy + 60, { color: PAL.copper, align: 'center', shadow: PAL.void }));
      for (const t of TALENTS.filter((t) => t.branch === br.id)) this.updateTalent(engine, t, x, oy + 72 + (t.tier - 1) * 74);
    });
  }

  private updateTalent(engine: Engine, t: TalentDef, x: number, y: number): void {
    const { ui } = engine;
    const c = this.c;
    const known = c.hiillos.talents.includes(t.id);
    const open = canLearn(c, t.id);
    const r = rect(x, y, 92, 68);
    ui.draw((g) => {
      g.rect(r, known ? PAL.night3 : PAL.night2, known ? PAL.gold : open ? PAL.amber : PAL.night3);
      g.withAlpha(known || open ? 1 : 0.5, () => {
        g.text(t.name, x + 46, y + 4, { color: known ? PAL.gold : PAL.white, align: 'center', shadow: PAL.void });
        g.text(t.text, x + 46, y + 16, { color: PAL.dim, align: 'center', maxWidth: 84, shadow: PAL.void });
      });
    });
    if (open && ui.button(`learn:${t.id}`, rect(x + 20, y + 49, 52, 15), 'Learn')) {
      learn(c, t.id);
      playLog.event('talent', { talent: t.id, talents: [...c.hiillos.talents] });
      this.sfx.fragment();
    }
  }
}
