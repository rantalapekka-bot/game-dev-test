import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawNightSky, FOE_SPRITES } from '../art';
import { CHALLENGERS } from '../data/cards';
import { CHALLENGER_ORIGINS, HIILLOS_VERSES } from '../data/story';
import { lore, loreProgress } from '../lore';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import { Sfx } from '../sfx';

/** A chapter of the book: Hiillos's own origin, or one challenger's. */
type Chapter = { kind: 'hiillos' } | { kind: 'challenger'; id: string };

/**
 * The lore book: the origin verses found across every campaign (the human's idea while planning v0.8). Opened from the
 * title screen and from the pause panel; closing it returns to where it was opened.
 */
export class LoreScene extends Scene {
  readonly name = 'Lore';
  private sfx!: Sfx;
  private chapter = 0;
  private time = 0;
  private readonly chapters: Chapter[] = [{ kind: 'hiillos' }, ...CHALLENGERS.map((c) => ({ kind: 'challenger' as const, id: c.id }))];

  constructor(private readonly close: () => void) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    playLog.event('lore.open', { ...loreProgress(lore) });
  }

  update(dt: number): void {
    const { ui, input } = this.engine;
    this.time += dt;
    const { found, total } = loreProgress(lore);
    const r = rect(20, 16, 600, 328);
    ui.panel(r, { title: `The lore book: ${found} of ${total} verses` });

    // Chapters.
    this.chapters.forEach((ch, i) => {
      const label = ch.kind === 'hiillos' ? 'Hiillos' : ch.id in lore.origins ? CHALLENGERS.find((c) => c.id === ch.id)!.name : 'Not yet met';
      const count = ch.kind === 'hiillos' ? `${lore.embers.length}/${HIILLOS_VERSES.length}` : `${lore.origins[ch.id]?.length ?? 0}/${CHALLENGER_ORIGINS[ch.id]?.length ?? 0}`;
      const br = rect(r.x + 10, r.y + 26 + i * 24, 170, 20);
      if (ui.button(`chapter:${i}`, br, '', {})) {
        this.chapter = i;
        this.sfx.click();
      }
      const on = i === this.chapter;
      ui.draw((g) => {
        if (on) g.strokeRect(br.x, br.y, br.w, br.h, PAL.gold);
        g.text(label, br.x + 6, br.y + 6, { color: on ? PAL.gold : label === 'Not yet met' ? PAL.dim : PAL.white, shadow: PAL.void });
        g.text(count, br.x + br.w - 6, br.y + 6, { color: PAL.dim, align: 'right', shadow: PAL.void });
      });
    });
    if (input.pressed('down')) this.chapter = (this.chapter + 1) % this.chapters.length;
    if (input.pressed('up')) this.chapter = (this.chapter + this.chapters.length - 1) % this.chapters.length;

    // The page.
    const px = r.x + 196;
    const pw = r.w - 206;
    const ch = this.chapters[this.chapter]!;
    ui.draw((g) => this.drawPage(g, ch, px, r.y + 26, pw));

    if (ui.button('close', rect(r.x + r.w / 2 - 60, r.y + r.h - 26, 120, 18), 'Close (Esc)', { hotkey: 'cancel' }) || (input.pressed('confirm') && !pointInRect(input.mouseX, input.mouseY, r))) {
      this.sfx.click();
      playLog.event('lore.close');
      this.close();
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, 'lore');
  }

  private drawPage(g: Gfx, ch: Chapter, x: number, y: number, w: number): void {
    const { assets } = this.engine;
    const font = this.engine.gfx.font;
    const line = (text: string, color: string, yy: number) => {
      g.text(text, x, yy, { color, maxWidth: w, shadow: PAL.void });
      return font.metrics.blockHeight(font.wrap(text, w).length);
    };
    if (ch.kind === 'hiillos') {
      g.image(assets.image('hiillosFace'), 0, 0, 38, 38, x, y);
      g.text("Hiillos's origin", x + 48, y + 4, { color: PAL.gold, shadow: PAL.void });
      g.text('Found in embers in the snow.', x + 48, y + 18, { color: PAL.dim, shadow: PAL.void });
      let yy = y + 48;
      for (const v of HIILLOS_VERSES) {
        if (lore.embers.includes(v.id)) yy += line(v.lines.join('\n'), PAL.gold, yy) + 10;
        else yy += line('. . .  (a verse not yet found)', PAL.dim, yy) + 10;
      }
      return;
    }
    const def = CHALLENGERS.find((c) => c.id === ch.id)!;
    const met = ch.id in lore.origins;
    if (!met) {
      line('A challenger you have not yet met. Pohjola has more than one way to send the dark.', PAL.dim, y);
      return;
    }
    const face = FOE_SPRITES[ch.id]?.face;
    if (face) g.image(assets.image(face), 0, 0, 38, 38, x, y);
    g.text(def.name, x + 48, y + 4, { color: PAL.gold, shadow: PAL.void });
    g.text(def.description, x + 48, y + 18, { color: PAL.dim, maxWidth: w - 48, shadow: PAL.void });
    let yy = y + 52;
    const found = lore.origins[ch.id] ?? [];
    (CHALLENGER_ORIGINS[ch.id] ?? []).forEach((text, i) => {
      yy += line(found.includes(i) ? text : '. . .  (a cairn not yet read)', found.includes(i) ? PAL.white : PAL.dim, yy) + 10;
    });
  }
}
