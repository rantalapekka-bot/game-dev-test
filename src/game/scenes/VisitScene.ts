import type { Gfx } from '../../engine/gfx';
import { rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawCampfire, drawNightSky, drawWinterGround } from '../art';
import { fireSpeaks, vainamoinenVisit } from '../data/story';
import { recordTale } from '../lore';
import { playLog } from '../playlog';
import { clearSave } from '../save';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import type { Campaign } from '../systems/campaign';
import { BoardScene } from './BoardScene';
import { TitleScene } from './TitleScene';

/**
 * An act ends, told a paragraph at a time by the village fire. Act I: Väinämöinen's visit, then on to moon 4. Act II:
 * the fire shows Old Hilja the Sampo breaking, and this build's campaign ends.
 */
export class VisitScene extends Scene {
  readonly name = 'Visit';
  private time = 0;
  private shown = 1;
  private paragraphs: string[];
  private sfx!: Sfx;
  /** For the automated playtest: skip the wait between paragraphs. */
  autoStory = false;

  constructor(
    private c: Campaign,
    private act = 1,
    /** What the last duel gave (XP, wounds), passed on to the next moon's opening. */
    private lines: string[] = [],
  ) {
    super();
    const actResults = c.results.slice((act - 1) * 3, act * 3);
    const wins = actResults.filter((r) => r === 'won').length;
    this.paragraphs = act === 1 ? vainamoinenVisit(wins, c.origin.length) : fireSpeaks(wins, c.words.includes('Deep'));
  }

  private get final(): boolean {
    return this.act >= 2;
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    recordTale(this.act === 1 ? 'vipunen' : 'sampo');
    playLog.event('visit', { who: this.act === 1 ? 'vainamoinen' : 'fire', act: this.act, results: [...this.c.results], origin: [...this.c.origin] });
  }

  update(dt: number): void {
    const { ui, scenes, input } = this.engine;
    this.time += dt;
    const r = rect(70, 20, 500, 270);
    ui.panel(r, { title: this.act === 1 ? 'Väinämöinen visits' : 'The fire speaks' });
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
      const note = this.final ? 'Act II ends here. Act III comes in the next build.' : 'Act I ends. Act II: Words of the Deep.';
      ui.draw((g) => g.text(note, r.x + r.w / 2, yy, { color: PAL.dim, align: 'center', shadow: PAL.void }));
    }
    const label = !all ? 'Continue' : this.final ? 'To the title' : 'On to the fourth moon';
    if (ui.button('next', rect(r.x + r.w / 2 - 80, r.y + r.h - 28, 160, 20), label, { hotkey: 'confirm' }) || input.pressed('interact') || this.autoStory) {
      this.sfx.click();
      if (!all) this.shown++;
      else {
        playLog.event('act.end', { act: this.act });
        if (this.final) {
          clearSave(); // the campaign is over for this build; nothing to continue
          scenes.reset(new TitleScene(this.c.seed));
        } else scenes.reset(new BoardScene(this.c, false, this.lines));
      }
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `visit:${this.c.seed}:${this.act}`);
    drawWinterGround(g, this.engine.assets, 300, `visit:${this.c.seed}`);
    drawCampfire(g, g.width / 2 - 16, 310, this.time);
  }
}
