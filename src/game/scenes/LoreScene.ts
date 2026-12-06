import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawNightSky, FOE_SPRITES } from '../art';
import { CHALLENGERS } from '../data/cards';
import { CHALLENGER_ORIGINS, HIILLOS_VERSES, TALE, type TaleChapter } from '../data/story';
import { CHALLENGER_TALK } from '../data/talk';
import { lore, loreProgress, markRead } from '../lore';
import { foeKnowledge, knowledgeText } from '../systems/duel';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import { Sfx } from '../sfx';
import { drawStory, storyLayout } from './storyBox';

/** A chapter of the book: a part of the tale so far, Hiillos's own origin, or one challenger's. */
type Chapter = { kind: 'tale'; tale: TaleChapter } | { kind: 'hiillos' } | { kind: 'challenger'; id: string };

/**
 * The lore book: the tale so far, and the origin verses found, across every campaign (the human's idea while planning
 * v0.8). Opened from the title screen, from the pause panel, and in Väinölä from Old Hilja's hut. Closing it returns to
 * where it was opened.
 */
export class LoreScene extends Scene {
  readonly name = 'Lore';
  private sfx!: Sfx;
  private chapter = 0;
  /** The page shown in a chapter of the tale. */
  private page = 0;
  private time = 0;
  private readonly chapters: Chapter[] = [
    ...TALE.map((tale) => ({ kind: 'tale' as const, tale })),
    { kind: 'hiillos' },
    ...CHALLENGERS.map((c) => ({ kind: 'challenger' as const, id: c.id })),
  ];

  constructor(private readonly close: () => void) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.sfx.bookOpen();
    playLog.event('lore.open', { ...loreProgress(lore), tale: [...lore.tale] });
    // Open at the first chapter with something new in it (the v0.8 playtest asked to see what is new).
    this.chapter = Math.max(0, this.chapters.findIndex((ch) => this.isNew(ch)));
    markRead(this.keys(this.chapters[this.chapter]!));
  }

  /** Where a chapter's row is: 15 pixels a row, with a small gap before Hiillos and before each act's challengers. */
  static rowY(chapters: readonly Chapter[], i: number): number {
    const ch = chapters[i]!;
    const gap = ch.kind === 'tale' ? 0 : ch.kind === 'hiillos' ? 6 : CHALLENGERS.find((c) => c.id === ch.id)!.act === 1 ? 12 : 18;
    return 16 + 26 + i * 15 + gap;
  }

  /** For the automated playtest: the index of a chapter. */
  indexOf(kind: Chapter['kind'], id?: string): number {
    return this.chapters.findIndex((c) => c.kind === kind && (kind !== 'challenger' || (c.kind === 'challenger' && c.id === id)));
  }

  /** For the automated playtest. */
  showChapter(i: number, page = 0): void {
    this.chapter = i;
    this.page = page;
  }

  /** A chapter's entries in the book (see lore.ts `entries`). */
  private keys(ch: Chapter): string[] {
    if (ch.kind === 'tale') return lore.tale.includes(ch.tale.id) ? [`tale:${ch.tale.id}`] : [];
    if (ch.kind === 'hiillos') return lore.embers.map((e) => `ember:${e}`);
    return [...(lore.origins[ch.id] ?? []).map((i) => `origin:${ch.id}:${i}`), ...(lore.beaten.includes(ch.id) ? [`beaten:${ch.id}`] : [])];
  }

  /** Something in the chapter not read yet. */
  private isNew(ch: Chapter): boolean {
    return this.keys(ch).some((k) => !lore.read.includes(k));
  }

  private label(ch: Chapter): { text: string; known: boolean; count: string } {
    if (ch.kind === 'tale') {
      const told = lore.tale.includes(ch.tale.id);
      return { text: told ? ch.tale.title : 'Not yet told', known: told, count: '' };
    }
    if (ch.kind === 'hiillos') return { text: 'Hiillos', known: true, count: `${lore.embers.length}/${HIILLOS_VERSES.length}` };
    const met = ch.id in lore.origins;
    return { text: met ? CHALLENGERS.find((c) => c.id === ch.id)!.name : 'Not yet met', known: met, count: `${lore.origins[ch.id]?.length ?? 0}/${CHALLENGER_ORIGINS[ch.id]?.length ?? 0}` };
  }

  update(dt: number): void {
    const { ui, input } = this.engine;
    this.time += dt;
    const { found, total } = loreProgress(lore);
    const r = rect(20, 16, 600, 328);
    ui.panel(r, { title: `The lore book: the tale so far, and ${found} of ${total} verses` });

    // Chapters: the tale, then the origins.
    // Rows are tight: four chapters of the tale, Hiillos, and twelve challengers (Act I's six, then Act II's).
    this.chapters.forEach((ch, i) => {
      const { text, known, count } = this.label(ch);
      const br = rect(r.x + 10, LoreScene.rowY(this.chapters, i), 170, 14);
      if (ui.button(`chapter:${i}`, br, '', {})) this.select(i);
      const on = i === this.chapter;
      const fresh = this.isNew(ch);
      ui.draw((g) => {
        if (on) g.strokeRect(br.x, br.y, br.w, br.h, PAL.gold);
        if (fresh) g.fillRect(br.x + 1, br.y + 5, 3, 3, PAL.amber); // new since the book was last read
        g.text(text, br.x + 6, br.y + 3, { color: on ? PAL.gold : known ? PAL.white : PAL.dim, shadow: PAL.void });
        if (count) g.text(count, br.x + br.w - 6, br.y + 3, { color: PAL.dim, align: 'right', shadow: PAL.void });
      });
    });
    if (input.pressed('down')) this.select((this.chapter + 1) % this.chapters.length);
    if (input.pressed('up')) this.select((this.chapter + this.chapters.length - 1) % this.chapters.length);

    // The page.
    const px = r.x + 196;
    const pw = r.w - 206;
    const ch = this.chapters[this.chapter]!;
    ui.draw((g) => this.drawPage(g, ch, px, r.y + 26, pw));
    const n = this.pages(ch);
    if (n > 1) {
      const by = r.y + r.h - 52;
      if (ui.button('page:back', rect(px, by, 70, 18), 'Back', { disabled: this.page === 0 }) || (input.pressed('left') && this.page > 0)) this.turn(-1);
      if (ui.button('page:next', rect(px + pw - 70, by, 70, 18), 'Next', { disabled: this.page >= n - 1 }) || (input.pressed('right') && this.page < n - 1)) this.turn(1);
      ui.draw((g) => g.text(`Page ${this.page + 1} of ${n}`, px + pw / 2, by + 5, { color: PAL.dim, align: 'center', shadow: PAL.void }));
    }

    if (ui.button('close', rect(r.x + r.w / 2 - 60, r.y + r.h - 26, 120, 18), 'Close (Esc)', { hotkey: 'cancel' }) || (input.pressed('confirm') && !pointInRect(input.mouseX, input.mouseY, r))) {
      this.sfx.bookClose();
      playLog.event('lore.close');
      this.close();
    }
  }

  /** Pages in a chapter: a told tale's pages, or Hiillos's verses an act a page. */
  private pages(ch: Chapter): number {
    if (ch.kind === 'tale') return lore.tale.includes(ch.tale.id) ? ch.tale.pages.length : 1;
    if (ch.kind === 'hiillos') return Math.max(...HIILLOS_VERSES.map((v) => v.act));
    return 1;
  }

  private select(i: number): void {
    if (i === this.chapter) return;
    this.chapter = i;
    markRead(this.keys(this.chapters[i]!));
    this.page = 0;
    this.sfx.page();
  }

  private turn(by: number): void {
    this.page += by;
    this.sfx.page();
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
    if (ch.kind === 'tale') {
      if (!lore.tale.includes(ch.tale.id)) {
        line('A part of the tale not yet told. Play on, and it will be.', PAL.dim, y);
        return;
      }
      g.text(ch.tale.title, x, y, { color: PAL.gold, shadow: PAL.void });
      const p = ch.tale.pages[this.page]!;
      // The story box's layout, without its frame: drawStory starts 24 pixels below the given top.
      drawStory(g, assets, p, storyLayout(font, p, 260), x - 6, y - 4);
      return;
    }
    if (ch.kind === 'hiillos') {
      g.image(assets.image('hiillosFace'), 0, 0, 38, 38, x, y);
      g.text("Hiillos's origin", x + 48, y + 4, { color: PAL.gold, shadow: PAL.void });
      g.text(`Found in embers in the snow. Act ${['I', 'II', 'III'][this.page]}:`, x + 48, y + 18, { color: PAL.dim, shadow: PAL.void });
      let yy = y + 48;
      for (const v of HIILLOS_VERSES.filter((x) => x.act === this.page + 1)) {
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
    // Its origin tells its weaknesses and resistances (foeKnowledge); beating it tells them all.
    yy += line(knowledgeText(foeKnowledge(def, found.length, lore.beaten.includes(ch.id))), PAL.ice, yy) + 10;
    (CHALLENGER_ORIGINS[ch.id] ?? []).forEach((text, i) => {
      yy += line(found.includes(i) ? text : '. . .  (a cairn not yet read)', found.includes(i) ? PAL.white : PAL.dim, yy) + 10;
    });
    // How it went when beaten, once it has been (the v0.8 playtest).
    const beaten = CHALLENGER_TALK[ch.id]?.beaten;
    if (beaten) {
      yy += 4;
      g.text('When it was sung down', x, yy, { color: PAL.copper, shadow: PAL.void });
      yy += 14;
      line(lore.beaten.includes(ch.id) ? beaten : '. . .  (not yet beaten)', lore.beaten.includes(ch.id) ? PAL.gold : PAL.dim, yy);
    }
  }
}
