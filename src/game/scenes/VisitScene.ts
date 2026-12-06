import type { Gfx } from '../../engine/gfx';
import { rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawCampfire, drawNightSky, drawWinterGround } from '../art';
import { fireGoesOut, fireSpeaks, vainamoinenVisit } from '../data/story';
import { recordTale } from '../lore';
import { playLog } from '../playlog';
import { clearSave } from '../save';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import { challengerOf, type Campaign } from '../systems/campaign';
import { BoardScene } from './BoardScene';
import { TitleScene } from './TitleScene';

/** How a stretch of the campaign ends. */
export type Ending = 'act1' | 'act2' | 'fall';

const TITLES: Record<Ending, string> = { act1: 'Väinämöinen visits', act2: 'The fire speaks', fall: 'The fire goes out' };
const NOTES: Record<Ending, string> = {
  act1: 'Act I ends. Act II: Words of the Deep.',
  act2: 'Act II ends here. Act III comes in the next build.',
  fall: 'The campaign is lost. The origins and verses you found stay in the lore book.',
};

/**
 * An ending, told a paragraph at a time by the village fire. Act I: Väinämöinen's visit, then on to moon 4. Act II:
 * the fire shows Old Hilja the Sampo breaking, and this build's campaign ends. A fall: Hiillos lost, and the campaign
 * is over.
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
    private ending: Ending = 'act1',
    /** What the last duel gave (XP, wounds), passed on to the next moon's opening. */
    private lines: string[] = [],
  ) {
    super();
    const wins = c.results.slice(ending === 'act2' ? 3 : 0, ending === 'act2' ? 6 : 3).filter((r) => r === 'won').length;
    this.paragraphs =
      ending === 'act1' ? vainamoinenVisit(wins, c.origin.length) : ending === 'act2' ? fireSpeaks(wins, c.words.includes('Deep')) : fireGoesOut(challengerOf(c).name, c.moon);
  }

  /** Does the campaign end here? */
  private get final(): boolean {
    return this.ending !== 'act1';
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.engine.music.play(this.ending === 'fall' ? 'lament' : 'candles', 2);
    if (this.ending !== 'fall') recordTale(this.ending === 'act1' ? 'vipunen' : 'sampo');
    playLog.event('visit', { who: this.ending === 'act1' ? 'vainamoinen' : 'fire', ending: this.ending, results: [...this.c.results], origin: [...this.c.origin] });
  }

  update(dt: number): void {
    const { ui, scenes, input } = this.engine;
    this.time += dt;
    const r = rect(70, 20, 500, 270);
    ui.panel(r, { title: TITLES[this.ending] });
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
      const note = NOTES[this.ending];
      ui.draw((g) => g.text(note, r.x + r.w / 2, yy, { color: PAL.dim, align: 'center', shadow: PAL.void }));
    }
    const label = !all ? 'Continue' : this.final ? 'To the title' : 'On to the fourth moon';
    if (ui.button('next', rect(r.x + r.w / 2 - 80, r.y + r.h - 28, 160, 20), label, { hotkey: 'confirm' }) || input.pressed('interact') || this.autoStory) {
      this.sfx.click();
      if (!all) this.shown++;
      else {
        playLog.event(this.ending === 'fall' ? 'campaign.lost' : 'act.end', { ending: this.ending, moon: this.c.moon });
        if (this.final) {
          clearSave(); // the campaign is over for this build; nothing to continue
          scenes.reset(new TitleScene(this.c.seed));
        } else scenes.reset(new BoardScene(this.c, false, this.lines));
      }
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `visit:${this.c.seed}:${this.ending}`);
    drawWinterGround(g, this.engine.assets, 300, `visit:${this.c.seed}`);
    drawCampfire(g, g.width / 2 - 16, 310, this.time);
  }
}
