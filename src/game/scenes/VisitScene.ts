import type { Gfx } from '../../engine/gfx';
import { rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawCampfire, drawNightSky, drawWinterGround } from '../art';
import { vainamoinenVisit } from '../data/story';
import { recordTale } from '../lore';
import { playLog } from '../playlog';
import { clearSave } from '../save';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import type { Campaign } from '../systems/campaign';
import { TitleScene } from './TitleScene';

/** Act I ends: Väinämöinen's visit, told a paragraph at a time by the village fire. */
export class VisitScene extends Scene {
  readonly name = 'Visit';
  private time = 0;
  private shown = 1;
  private paragraphs: string[];
  private sfx!: Sfx;
  /** For the automated playtest: skip the wait between paragraphs. */
  autoStory = false;

  constructor(private c: Campaign) {
    super();
    this.paragraphs = vainamoinenVisit(c.results.filter((r) => r === 'won').length, c.origin.length);
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    recordTale('vipunen');
    playLog.event('visit', { who: 'vainamoinen', act: 1, results: [...this.c.results], origin: [...this.c.origin] });
  }

  update(dt: number): void {
    const { ui, scenes, input } = this.engine;
    this.time += dt;
    const r = rect(70, 20, 500, 250);
    ui.panel(r, { title: 'Väinämöinen visits' });
    const font = this.engine.gfx.font;
    let y = r.y + 26;
    for (const p of this.paragraphs.slice(0, this.shown)) {
      const yy = y;
      ui.draw((g) => g.text(p, r.x + 16, yy, { color: p.startsWith('"') ? PAL.gold : PAL.white, maxWidth: r.w - 32, shadow: PAL.void }));
      y += font.metrics.blockHeight(font.wrap(p, r.w - 32).length) + 10;
    }
    const all = this.shown >= this.paragraphs.length;
    if (all) {
      const yy = y + 4;
      ui.draw((g) => g.text('Act I ends here. Acts II and III come in the next builds.', r.x + r.w / 2, yy, { color: PAL.dim, align: 'center', shadow: PAL.void }));
    }
    const label = all ? 'To the title' : 'Continue';
    if (ui.button('next', rect(r.x + r.w / 2 - 70, r.y + r.h - 28, 140, 20), label, { hotkey: 'confirm' }) || input.pressed('interact') || this.autoStory) {
      this.sfx.click();
      if (!all) this.shown++;
      else {
        playLog.event('act.end', { act: 1 });
        clearSave(); // the campaign is over for this build; nothing to continue
        scenes.reset(new TitleScene(this.c.seed));
      }
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `visit:${this.c.seed}`);
    drawWinterGround(g, this.engine.assets, 290, `visit:${this.c.seed}`);
    drawCampfire(g, g.width / 2 - 16, 300, this.time);
  }
}
