import type { Gfx } from '../../engine/gfx';
import { rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawCampfire, drawNightSky, drawWinterGround } from '../art';
import type { MusicKey } from '../assets';
import type { StoryPage } from '../data/story';
import { recordTale } from '../lore';
import { playLog } from '../playlog';
import { Sfx } from '../sfx';
import { drawStory, storyLayout } from './storyBox';

/**
 * A short tale told a page at a time between the moons: the travels between the acts' lands, the Last Night, the shore
 * before Louhi (data/saga.ts). `tale`, if given, is the lore book's chapter it tells.
 */
export class TaleScene extends Scene {
  readonly name = 'Tale';
  private time = 0;
  private page = 0;
  private sfx!: Sfx;
  /** For the automated playtest: turn the pages without waiting. */
  autoStory = false;

  constructor(
    private readonly pages: readonly StoryPage[],
    private readonly onDone: () => void,
    private readonly opts: { tale?: string; music?: MusicKey; seed?: string; fire?: boolean } = {},
  ) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    if (this.opts.music) this.engine.music.play(this.opts.music, 2);
    if (this.opts.tale) recordTale(this.opts.tale);
    playLog.event('tale', { tale: this.opts.tale ?? this.pages[0]?.title ?? '', pages: this.pages.length });
  }

  update(dt: number): void {
    const { ui, input, gfx, assets } = this.engine;
    this.time += dt;
    const p = this.pages[this.page];
    if (!p) return this.finish();
    const l = storyLayout(gfx.font, p, 300);
    const r = rect(Math.round((gfx.width - l.w) / 2), Math.round((280 - l.h) / 2) + 20, l.w, l.h);
    ui.panel(r, { title: p.title ?? '' });
    ui.draw((g) => drawStory(g, assets, p, l, r.x, r.y));
    const last = this.page >= this.pages.length - 1;
    if (ui.button('tale:next', rect(r.x + r.w / 2 - 60, r.y + r.h - 28, 120, 20), last ? 'Onward' : 'Continue', { hotkey: 'confirm' }) || input.pressed('interact') || this.autoStory) {
      this.sfx.page();
      this.page++;
      if (this.page >= this.pages.length) this.finish();
    }
  }

  private done = false;
  private finish(): void {
    if (this.done) return;
    this.done = true;
    this.onDone();
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `tale:${this.opts.seed ?? ''}:${this.opts.tale ?? ''}`);
    drawWinterGround(g, this.engine.assets, 300, `tale:${this.opts.seed ?? ''}`);
    if (this.opts.fire) drawCampfire(g, g.width / 2 - 16, 310, this.time);
  }
}
