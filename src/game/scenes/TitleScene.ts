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
import { newCampaign } from '../systems/campaign';
import { DuelScene } from './DuelScene';

interface Flake {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

const HORIZON = 280;

export class TitleScene extends Scene {
  readonly name = 'Title';
  private time = 0;
  private flakes: Flake[] = [];
  private light!: LightLayer;
  private sfx!: Sfx;
  private music!: Kantele;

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
    this.engine.audio.playMusic(null);
    this.engine.debug.watch('seed', () => this.seed);
  }

  override exit(): void {
    this.engine.debug.unwatch('seed');
  }

  override resume(): void {
    this.engine.audio.playMusic(null);
    this.engine.debug.watch('seed', () => this.seed);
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
    const bx = width / 2 - 80;
    if (ui.button('begin', rect(bx, 150, 160, 20), 'Begin', { hotkey: 'confirm', tooltip: 'The prologue: the night falls, and the village needs wood for its bonfire. Then the first moon.' })) {
      this.sfx.click();
      scenes.replace(new BoardScene(newCampaign(this.seed), true));
    }
    if (ui.button('skip', rect(bx, 176, 160, 20), 'Skip the prologue', { tooltip: 'Straight to the first moon: 12 days on a random map, then the village and the contest.' })) {
      this.sfx.click();
      scenes.replace(new BoardScene(newCampaign(this.seed)));
    }
    if (ui.button('duel', rect(bx, 202, 160, 20), 'Duel test', { tooltip: 'Jump straight to a card duel against a random challenger, with a few crafted cards.' })) {
      this.sfx.click();
      const rng = new Rng(`title-duel:${this.seed}`);
      const challenger = rng.pick(CHALLENGERS);
      const deck = [...STARTING_DECK, 'iron-spear', 'pine-shield', 'torch', 'trail-bread', 'frost-spear', 'origin'];
      scenes.push(new DuelScene({ challenger, deck, vitality: HERO.vitality, fragments: 2 }, this.seed, () => scenes.pop()));
    }
    if (ui.button('reseed', rect(bx, 228, 160, 20), 'New seed', { tooltip: 'Every map, event and duel comes from the seed.' })) {
      this.sfx.click();
      this.seed = randomSeed();
      this.enter();
    }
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
    g.text('Prototype (Phase 2b)', g.width / 2, 120, { color: PAL.ember, align: 'center', shadow: PAL.void });
    g.text(`Seed: ${this.seed}`, 6, g.height - 14, { color: PAL.dim, shadow: PAL.void });
    g.text('F3: debug', g.width - 6, g.height - 14, { color: PAL.dim, align: 'right', shadow: PAL.void });
  }
}
