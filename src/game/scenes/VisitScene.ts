import type { Gfx } from '../../engine/gfx';
import { rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawCampfire, drawNightSky, drawWinterGround } from '../art';
import { endingOfSong, endingOfSteel, ilmarinenConfession, LAST_NIGHT, TRAVEL_TO_FELLS, TRAVEL_TO_RIVER } from '../data/saga';
import { fireGoesOut, fireSpeaks, vainamoinenVisit } from '../data/story';
import { lore, recordTale, tally } from '../lore';
import { settings } from '../settings';
import { nextRemembrance, REMEMBRANCES, rungsReached } from '../systems/remember';
import { playLog } from '../playlog';
import { clearSave } from '../save';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import { challengerOf, lastNight, QUESTS, shardsFound, type Campaign } from '../systems/campaign';
import { saveCampaign } from '../save';
import { BoardScene } from './BoardScene';
import { TaleScene } from './TaleScene';
import { VillageScene } from './VillageScene';
import { TitleScene } from './TitleScene';

/** How a stretch of the campaign ends. */
export type Ending = 'act1' | 'act2' | 'act3' | 'steel' | 'song' | 'fall';

const TITLES: Record<Ending, string> = {
  act1: 'Väinämöinen visits',
  act2: 'The fire speaks',
  act3: 'Ilmarinen comes to the fire',
  steel: 'The ending of steel',
  song: 'The ending of song',
  fall: 'The fire goes out',
};
const NOTES: Record<Ending, string> = {
  act1: 'Act I ends. Act II: Words of the Deep.',
  act2: 'Act II ends. Act III: the Fells of Pohjola.',
  act3: 'Act III ends. One night is left before the shore.',
  steel: 'The campaign is won. What you learned stays in the lore book.',
  song: 'The campaign is won, in song. What you learned stays in the lore book.',
  fall: 'The campaign is lost. The origins and verses you found stay in the lore book.',
};
const LABELS: Partial<Record<Ending, string>> = { act1: 'Onward', act2: 'Onward', act3: 'To the Last Night' };
/** The lore book's chapter each ending tells. */
const TALES: Partial<Record<Ending, string>> = { act1: 'vipunen', act2: 'sampo', act3: 'confession', steel: 'ending-steel', song: 'ending-song' };

/**
 * An ending, told a paragraph at a time by the village fire. Act I: Väinämöinen's visit, then the travel to the black
 * river. Act II: the fire shows Old Hilja the Sampo breaking, then the travel north. Act III: Ilmarinen's confession,
 * then the Last Night. Steel and song: the campaign won at the shore. A fall: Hiillos lost, and the campaign is over.
 */
export class VisitScene extends Scene {
  readonly name = 'Visit';
  private time = 0;
  private shown = 1;
  /** The first paragraph on the page: a telling longer than the panel turns the page (the ending of song ran off it). */
  private pageStart = 0;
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
    const from = ending === 'act2' ? 3 : ending === 'act3' ? 6 : 0;
    const wins = c.results.slice(from, from + 3).filter((r) => r === 'won').length;
    const embers = c.origin.length;
    this.paragraphs = {
      act1: () => vainamoinenVisit(wins, embers),
      act2: () => fireSpeaks(wins, c.words.includes('Deep')),
      act3: () => ilmarinenConfession(wins, shardsFound(c.quests)),
      steel: () => endingOfSteel(embers),
      song: () => endingOfSong(embers),
      fall: () => fireGoesOut(challengerOf(c).name, c.moon),
    }[ending]();
    // Ilmarinen's confession is the second fragment of the Origin of the Long Night.
    if (ending === 'act3' && !c.quests.includes(QUESTS.confession)) c.quests.push(QUESTS.confession);
  }

  /** Does the campaign end here? */
  private get final(): boolean {
    return this.ending === 'fall' || this.ending === 'steel' || this.ending === 'song';
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.engine.music.play(this.ending === 'fall' ? 'lament' : this.final ? 'endTheme' : 'candles', 2);
    const tale = TALES[this.ending];
    if (tale) recordTale(tale);
    const who = { act1: 'vainamoinen', act3: 'ilmarinen' }[this.ending as string] ?? 'fire';
    playLog.event('visit', { who, ending: this.ending, moon: this.c.moon, results: [...this.c.results], origin: [...this.c.origin] });
  }

  update(dt: number): void {
    const { ui, scenes, input } = this.engine;
    this.time += dt;
    const r = rect(70, 14, 500, 318);
    ui.panel(r, { title: TITLES[this.ending] });
    const font = this.engine.gfx.font;
    const textW = r.w - 32;
    const height = (p: string) => font.metrics.blockHeight(font.wrap(p, textW).length) + 10;
    // The note (and when a campaign ends, Old Hilja's Tally) along the bottom, left of the button: the long tellings
    // of v0.9 ran the note under the button.
    const note = NOTES[this.ending];
    const tallied = this.final && settings.remembrances ? tallyLine() : null;
    const noteW = r.w - 200;
    const noteH = font.metrics.blockHeight(font.wrap(note, noteW).length);
    const tallyH = tallied ? font.metrics.blockHeight(font.wrap(tallied, noteW).length) + 4 : 0;
    const noteY = r.y + r.h - 8 - noteH - tallyH;
    /** Where the paragraphs must end: above the button, and on the last page above the note too. */
    const limit = (last: boolean) => (last ? Math.min(r.y + r.h - 32, noteY - 4) : r.y + r.h - 32);
    let y = r.y + 26;
    for (const p of this.paragraphs.slice(this.pageStart, this.shown)) {
      const yy = y;
      ui.draw((g) => g.text(p, r.x + 16, yy, { color: p.startsWith('"') ? PAL.gold : PAL.white, maxWidth: textW, shadow: PAL.void }));
      y += height(p);
    }
    const all = this.shown >= this.paragraphs.length;
    if (all) {
      ui.draw((g) => {
        g.text(note, r.x + 16, noteY, { color: PAL.dim, shadow: PAL.void, maxWidth: noteW });
        if (tallied) g.text(tallied, r.x + 16, noteY + noteH + 4, { color: PAL.amber, shadow: PAL.void, maxWidth: noteW });
      });
    }
    /** Show the next paragraph, on a new page if it wouldn't fit under the ones shown. */
    const more = () => {
      const next = this.paragraphs[this.shown]!;
      const last = this.shown + 1 >= this.paragraphs.length;
      if (this.shown > this.pageStart && y + height(next) - 10 > limit(last)) this.pageStart = this.shown;
      this.shown++;
    };
    const label = !all ? 'Continue' : this.final ? 'To the title' : (LABELS[this.ending] ?? 'Onward');
    if (ui.button('next', rect(r.x + r.w - 176, r.y + r.h - 28, 160, 20), label, { hotkey: 'confirm' }) || input.pressed('interact') || this.autoStory) {
      this.sfx.click();
      if (!all) more();
      else {
        const event = this.ending === 'fall' ? 'campaign.lost' : this.final ? 'campaign.won' : 'act.end';
        playLog.event(event, { ending: this.ending, moon: this.c.moon });
        if (this.final) {
          clearSave(); // the campaign is over; nothing to continue
          scenes.reset(new TitleScene(this.c.seed));
        } else scenes.reset(afterVisit(this.c, this.ending, this.lines));
      }
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `visit:${this.c.seed}:${this.ending}`);
    drawWinterGround(g, this.engine.assets, 300, `visit:${this.c.seed}`);
    drawCampfire(g, g.width / 2 - 16, 310, this.time);
  }
}

/**
 * Between the acts: the travel to the next act's land, then its first moon; after Act III, the Last Night in the
 * village (no journey), then the workshop and the shore.
 */
export function afterVisit(c: Campaign, ending: Ending, lines: string[] = []): Scene {
  if (ending === 'act3') return lastNightScene(c);
  const pages = ending === 'act1' ? TRAVEL_TO_RIVER : TRAVEL_TO_FELLS;
  const tale = ending === 'act1' ? 'travel-river' : 'travel-fells';
  const tell: TaleScene = new TaleScene(pages, () => tell.engine.scenes.reset(new BoardScene(c, false, lines)), { tale, music: 'road', seed: c.seed });
  return tell;
}

/** The Last Night: its page, then the village once more with only what is in the storehouse. Saved, to continue. */
export function lastNightScene(c: Campaign): Scene {
  saveCampaign(c);
  const tell: TaleScene = new TaleScene([LAST_NIGHT], () => tell.engine.scenes.reset(new VillageScene(c, lastNight(c))), { music: 'candles', seed: c.seed, fire: true });
  return tell;
}

/** Old Hilja's Tally, as a campaign ends: what the lore book holds, and what she will remember next. */
function tallyLine(): string {
  const n = tally(lore);
  const next = nextRemembrance(n);
  const have = rungsReached(n);
  const now = have ? ` She remembers ${have} of ${REMEMBRANCES.length} things.` : '';
  return `Old Hilja's Tally: ${n}.${now}${next ? ` Next at ${next.at}: ${next.name}.` : ''}`;
}
