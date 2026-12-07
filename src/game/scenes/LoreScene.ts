import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawNightSky, FOE_SPRITES } from '../art';
import { CHALLENGERS, LEGENDARY_WORDS } from '../data/cards';
import { LEGENDS } from '../data/saga';
import { CHALLENGER_ORIGINS, HIILLOS_VERSES, TALE, type TaleChapter } from '../data/story';
import { CHALLENGER_TALK } from '../data/talk';
import { lore, loreProgress, markRead, tally } from '../lore';
import { settings } from '../settings';
import { REMEMBRANCES } from '../systems/remember';
import { foeKnowledge, knowledgeText } from '../systems/duel';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import { Sfx } from '../sfx';
import { drawStory, storyLayout } from './storyBox';

/**
 * A chapter of the book: a part of the tale so far, Hiillos's own origin, one challenger's, Old Hilja's Tally, or the
 * legendary words.
 */
type Chapter = { kind: 'tale'; tale: TaleChapter } | { kind: 'hiillos' } | { kind: 'challenger'; id: string } | { kind: 'tally' } | { kind: 'legends' };

/** The book's tabs (v0.9: with Act III and the finale the chapters no longer fit one list). */
const SECTIONS = ['Tale', 'I', 'II', 'III', 'Hilja'] as const;
const SECTION_TIPS = ['The tale so far, and Hiillos.', "Act I's challengers.", "Act II's challengers.", "Act III's challengers, and Louhi.", "Old Hilja's Tally, and the legendary words."];

const sectionOf = (ch: Chapter): number =>
  ch.kind === 'tale' || ch.kind === 'hiillos' ? 0 : ch.kind === 'challenger' ? CHALLENGERS.find((c) => c.id === ch.id)!.act : 4;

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
    { kind: 'tally' },
    { kind: 'legends' },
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

  /** The chapters in the open chapter's tab, with their indices. */
  private shown(): [Chapter, number][] {
    const s = sectionOf(this.chapters[this.chapter]!);
    return this.chapters.map((ch, i) => [ch, i] as [Chapter, number]).filter(([ch]) => sectionOf(ch) === s);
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
    if (ch.kind === 'legends') return lore.legends.map((w) => `legend:${w}`);
    if (ch.kind === 'tally') return [];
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
    if (ch.kind === 'tally') return { text: "Old Hilja's Tally", known: true, count: `${tally(lore)}` };
    if (ch.kind === 'legends') return { text: 'Legendary words', known: lore.legends.length > 0, count: `${lore.legends.length}/${LEGENDARY_WORDS.length}` };
    const met = ch.id in lore.origins;
    return { text: met ? CHALLENGERS.find((c) => c.id === ch.id)!.name : 'Not yet met', known: met, count: `${lore.origins[ch.id]?.length ?? 0}/${CHALLENGER_ORIGINS[ch.id]?.length ?? 0}` };
  }

  update(dt: number): void {
    const { ui, input } = this.engine;
    this.time += dt;
    const { found, total } = loreProgress(lore);
    const r = rect(20, 16, 600, 328);
    ui.panel(r, { title: `The lore book: the tale so far, and ${found} of ${total} verses` });

    // The tabs, then the open tab's chapters.
    const open = sectionOf(this.chapters[this.chapter]!);
    SECTIONS.forEach((label, s) => {
      const fresh = this.chapters.some((ch) => sectionOf(ch) === s && this.isNew(ch));
      const br = rect(r.x + 10 + s * 34, r.y + 24, 33, 16);
      if (ui.button(`section:${label}`, br, label, { selected: s === open, tooltip: SECTION_TIPS[s] })) this.openSection(s);
      if (fresh && s !== open) ui.draw((g) => g.fillRect(br.x + br.w - 5, br.y + 2, 3, 3, PAL.amber));
    });
    this.shown().forEach(([ch, i], row) => {
      const { text, known, count } = this.label(ch);
      const gap = ch.kind === 'hiillos' ? 6 : 0;
      const br = rect(r.x + 10, r.y + 46 + row * 15 + gap, 170, 14);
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
    if (input.pressed('right') && this.pages(this.chapters[this.chapter]!) <= 1) this.openSection((open + 1) % SECTIONS.length);
    if (input.pressed('left') && this.pages(this.chapters[this.chapter]!) <= 1) this.openSection((open + SECTIONS.length - 1) % SECTIONS.length);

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
    if (ch.kind === 'legends') return Math.max(1, lore.legends.length);
    return 1;
  }

  /** Open a tab at its first chapter with something new, or its first. */
  openSection(s: number): void {
    const inTab = this.chapters.map((ch, i) => [ch, i] as const).filter(([ch]) => sectionOf(ch) === s);
    this.select((inTab.find(([ch]) => this.isNew(ch)) ?? inTab[0]!)[1]);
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
    if (ch.kind === 'tally') return this.drawTally(g, x, y, w, line);
    if (ch.kind === 'legends') return this.drawLegend(g, x, y, w, line);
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

  /** Old Hilja's Tally: everything found counts once, and what she remembers at each milestone (systems/remember.ts). */
  private drawTally(g: Gfx, x: number, y: number, w: number, line: (text: string, color: string, yy: number) => number): void {
    const n = tally(lore);
    g.image(this.engine.assets.image('elderFace'), 0, 0, 38, 38, x, y);
    g.text("Old Hilja's Tally", x + 48, y + 4, { color: PAL.gold, shadow: PAL.void });
    g.text(`${n} things found, in every campaign.`, x + 48, y + 18, { color: PAL.dim, shadow: PAL.void });
    let yy = y + 48;
    yy += line('"Every verse you find, every foe you sing down, I cut a notch for it. When there are enough notches, I remember something for the next one who goes out."', PAL.white, yy) + 10;
    for (const r of REMEMBRANCES) {
      const have = n >= r.at;
      g.text(`${r.at}`, x + 14, yy, { color: have ? PAL.gold : PAL.dim, align: 'right', shadow: PAL.void });
      g.text(r.name, x + 24, yy, { color: have ? PAL.gold : PAL.dim, shadow: PAL.void });
      yy += 11;
      yy += line(r.text, have ? PAL.white : PAL.dim, yy) + 6;
    }
    if (!settings.remembrances) line('Turned off in the settings: new campaigns start with nothing remembered.', PAL.copper, yy + 4);
    void w;
  }

  /** The legendary words found at the rock carvings, a page each. */
  private drawLegend(g: Gfx, x: number, y: number, w: number, line: (text: string, color: string, yy: number) => number): void {
    const word = lore.legends[this.page];
    const legend = word ? LEGENDS[word] : undefined;
    if (!word || !legend) {
      line(`Ancient rock carvings stand on the fells. They are rare: ${LEGENDARY_WORDS.length} words are cut in them, and each makes an old verse stronger.`, PAL.dim, y);
      return;
    }
    g.text(legend.title, x, y, { color: PAL.gold, shadow: PAL.void });
    let yy = y + 16;
    yy += line(legend.text, PAL.white, yy) + 8;
    if (legend.quote) {
      const font = this.engine.gfx.font;
      const h = font.metrics.blockHeight(font.wrap(legend.quote, w - 16).length) + 12;
      g.fillRect(x, yy, w, h, PAL.night0);
      g.fillRect(x, yy, 2, h, PAL.copper);
      g.text(legend.quote, x + 8, yy + 6, { color: PAL.gold, maxWidth: w - 16, shadow: PAL.void });
      yy += h + 8;
    }
    if (legend.upgrades) line(legend.upgrades, PAL.ice, yy);
  }
}
