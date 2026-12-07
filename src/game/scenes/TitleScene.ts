import type { Gfx } from '../../engine/gfx';
import { LightLayer } from '../../engine/light';
import { rect } from '../../engine/math';
import { Rng } from '../../engine/rng';
import { Scene } from '../../engine/scene';
import { Dir, drawCampfire, drawCharacter, drawNightSky, drawWinterGround } from '../art';
import { CHALLENGERS, HERO, STARTING_DECK } from '../data/cards';
import { Kantele } from '../music';
import { PAL } from '../palette';
import { randomSeed } from '../seed';
import { Sfx } from '../sfx';
import { BoardScene } from './BoardScene';
import { finale, newCampaign, type Campaign } from '../systems/campaign';
import { lastNightScene } from './VisitScene';
import { JOURNEY } from '../systems/journey';
import { loadCampaign } from '../save';
import { playLog } from '../playlog';
import { DuelScene } from './DuelScene';
import { SETTINGS_PANEL, updateSettingsPanel } from './settingsPanel';
import { CREDITS } from '../data/credits';
import { lore, loreProgress } from '../lore';
import { settings } from '../settings';
import { remember } from '../systems/remember';
import { LoreScene } from './LoreScene';

interface Flake {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const HORIZON = 280;

export class TitleScene extends Scene {
  readonly name = 'Title';
  private time = 0;
  private flakes: Flake[] = [];
  private light!: LightLayer;
  private sfx!: Sfx;
  private music!: Kantele;
  /** The autosaved campaign, if there is one. */
  private saved: Campaign | null = null;
  /** The settings panel is open. */
  private settingsOpen = false;
  /** The credits are open. */
  private creditsOpen = false;

  constructor(private seed: string) {
    super();
  }

  override enter(): void {
    const { width, height } = this.engine;
    const r = new Rng(`snow:${this.seed}`);
    this.flakes = Array.from({ length: 140 }, () => ({ x: r.float(0, width), y: r.float(0, height), speed: r.float(8, 24), phase: r.float(0, 6.28) }));
    this.light = new LightLayer(width, height);
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.music = new Kantele(this.seed);
    this.engine.music.play(null);
    this.engine.debug.watch('seed', () => this.seed);
    this.saved = loadCampaign();
  }

  override exit(): void {
    this.engine.debug.unwatch('seed');
  }

  override resume(): void {
    this.engine.music.play(null);
    this.engine.debug.watch('seed', () => this.seed);
  }

  /** A new campaign, with what Old Hilja remembers from the lore book (unless turned off in the settings). */
  private freshCampaign(): Campaign {
    const c = newCampaign(this.seed);
    remember(c, lore, settings.remembrances);
    if (c.remembered) playLog.event('remembered', { rungs: c.remembered, keepsake: c.keepsake });
    return c;
  }

  update(dt: number): void {
    const { width, height } = this.engine;
    this.time += dt;
    this.music.update(this.engine.audio);
    for (const f of this.flakes) {
      f.y += f.speed * dt;
      f.x += Math.sin(this.time + f.phase) * 6 * dt;
      if (f.y > height) {
        f.y = -2;
        f.x = (f.x + 197) % width;
      }
    }

    const { ui, scenes } = this.engine;
    if (this.creditsOpen) return this.updateCredits();
    const bx = width / 2 - 80;
    const saved = this.saved;
    const top = saved ? 176 : 150;
    if (saved && ui.button('continue', rect(bx, 150, 160, 20), finale(saved) ? 'Continue (the Last Night)' : `Continue (moon ${saved.moon})`, { hotkey: 'confirm', tooltip: `Back to the start of moon ${saved.moon} of your campaign (seed ${saved.seed}). The game saves as each moon begins.` })) {
      this.sfx.click();
      playLog.event('continue', { seed: saved.seed, moon: saved.moon });
      // Saved on the Last Night: back to the village, as there is no journey left.
      scenes.replace(finale(saved) ? lastNightScene(saved) : new BoardScene(saved, false, [`You return to Väinölä as the ${ORDINALS[saved.moon - 1] ?? `${saved.moon}th`} moon rises.`]));
    }
    if (ui.button('begin', rect(bx, top, 160, 20), saved ? 'New campaign' : 'Begin', { hotkey: saved ? undefined : 'confirm', tooltip: `The prologue: the night falls, and the village needs wood for its bonfire. Then the first moon.${saved ? ' This replaces the saved campaign.' : ''}` })) {
      this.sfx.click();
      scenes.replace(new BoardScene(this.freshCampaign(), true));
    }
    if (ui.button('skip', rect(bx, top + 26, 160, 20), 'Skip the prologue', { tooltip: `Straight to the first moon: ${JOURNEY.days} days on a random map, then the village and the contest.` })) {
      this.sfx.click();
      scenes.replace(new BoardScene(this.freshCampaign()));
    }
    if (ui.button('duel', rect(bx, top + 52, 160, 20), 'Duel test', { tooltip: 'Jump straight to a card duel against a random challenger, with a few crafted cards.' })) {
      this.sfx.click();
      const rng = new Rng(`title-duel:${this.seed}`);
      const challenger = rng.pick(CHALLENGERS);
      const deck = [...STARTING_DECK, 'iron-spear', 'pine-shield', 'torch', 'trail-bread', 'frost-spear', 'origin'];
      scenes.push(new DuelScene({ challenger, deck, vitality: HERO.vitality, fragments: 2, frostMastered: true }, this.seed, () => scenes.pop()));
    }
    if (ui.button('reseed', rect(bx, top + 78, 160, 20), 'New seed', { tooltip: 'Every map, event and duel comes from the seed.' })) {
      this.sfx.click();
      this.seed = randomSeed();
      this.enter();
    }
    if (ui.button('credits', rect(width - 188, 8, 88, 18), 'Credits', { tooltip: 'Who made the game, and whose art and sound it uses.' })) {
      this.sfx.click();
      this.settingsOpen = false;
      this.creditsOpen = true;
    }
    if (ui.button('settings', rect(width - 96, 8, 88, 18), this.settingsOpen ? 'Close' : 'Settings')) {
      this.sfx.click();
      this.settingsOpen = !this.settingsOpen;
    }
    if (this.settingsOpen) updateSettingsPanel(this.engine, width - 8 - SETTINGS_PANEL.w, 32);
    const book = loreProgress(lore);
    if (ui.button('lore', rect(8, 8, 120, 18), `Lore book ${book.found}/${book.total}`, { tooltip: 'Every origin verse you have found, across all your campaigns.' })) {
      this.sfx.click();
      scenes.push(new LoreScene(() => scenes.pop()));
    }
  }

  /** The credits (data/credits.ts), over the title. */
  private updateCredits(): void {
    const { ui, gfx, width } = this.engine;
    const font = gfx.font;
    // Two columns (the credits outgrew one screen with the v0.8 audio): sections fill the left one until it holds
    // about half.
    const w = 620;
    const textW = (w - 48) / 2;
    const height = (s: string) => font.metrics.blockHeight(font.wrap(s, textW).length);
    const sectionH = CREDITS.map((s) => 14 + s.lines.reduce((a, l) => a + height(l) + 3, 0) + 6);
    const total = sectionH.reduce((a, b) => a + b, 0);
    let split = 0;
    for (let acc = 0; split < CREDITS.length && acc + sectionH[split]! / 2 < total / 2; split++) acc += sectionH[split]!;
    const colH = (from: number, to: number) => sectionH.slice(from, to).reduce((a, b) => a + b, 0);
    const h = Math.max(colH(0, split), colH(split, CREDITS.length)) + 64;
    const r = rect(Math.round((width - w) / 2), Math.max(8, Math.round((360 - h) / 2)), w, h);
    ui.panel(r, { title: 'Credits' });
    ui.draw((g) => {
      let y = r.y + 26;
      CREDITS.forEach((s, i) => {
        if (i === 0 || i === split) y = r.y + 26;
        const x = r.x + 16 + (i < split ? 0 : textW + 16);
        g.text(s.heading, x, y, { color: PAL.gold, shadow: PAL.void });
        y += 14;
        for (const l of s.lines) {
          g.text(l, x, y, { color: PAL.white, maxWidth: textW, shadow: PAL.void });
          y += height(l) + 3;
        }
        y += 6;
      });
    });
    if (ui.button('credits:close', rect(r.x + w / 2 - 60, r.y + h - 28, 120, 20), 'Close', { hotkey: 'cancel' })) {
      this.sfx.back();
      this.creditsOpen = false;
    }
  }

  /** For the automated playtest. */
  showCredits(): void {
    this.creditsOpen = true;
  }

  render(g: Gfx): void {
    const { assets } = this.engine;
    drawNightSky(g, HORIZON, this.time, `sky:${this.seed}`);
    drawWinterGround(g, assets, HORIZON, `ground:${this.seed}`);
    const fx = g.width / 2 - 16;
    const fy = 300;
    drawCampfire(g, fx, fy, this.time);
    drawCharacter(g, assets.image('apprentice'), fx - 30, fy + 10, Dir.Right);
    drawCharacter(g, assets.image('hiillos'), fx + 46, fy + 10, Dir.Left);
    for (const f of this.flakes) g.pixel(f.x, f.y, f.speed > 18 ? PAL.white : PAL.snow);
    const flick = Math.floor(this.time * 8) % 3;
    this.light.render(g, PAL.night, 0.78, [
      { x: fx + 16, y: fy + 16, radius: 90 + flick, intensity: 0.95 },
      { x: g.width / 2, y: 70, radius: 220, intensity: 0.45 },
    ]);
    g.text('Songs of Origin', g.width / 2, 52, { color: PAL.gold, align: 'center', scale: 4, shadow: PAL.copper });
    g.text('A tale of the Long Night, from the lands of the Kalevala', g.width / 2, 104, { color: PAL.dim, align: 'center', shadow: PAL.void });
    g.text('Prototype v0.9: the whole tale, Acts I to III', g.width / 2, 120, { color: PAL.ember, align: 'center', shadow: PAL.void });
    g.text(`Seed: ${this.seed}`, 6, g.height - 14, { color: PAL.dim, shadow: PAL.void });
    g.text('F3: debug', g.width - 6, g.height - 14, { color: PAL.dim, align: 'right', shadow: PAL.void });
  }
}
