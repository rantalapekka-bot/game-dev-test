import { LightLayer } from '../../engine/light';
import { rect } from '../../engine/math';
import { Rng } from '../../engine/rng';
import { Scene } from '../../engine/scene';
import type { Gfx } from '../../engine/gfx';
import { drawLandscape, drawNightSky } from '../art';
import { CHALLENGERS, HIILLOS_BASE, VERSES } from '../data/contest';
import { PAL } from '../palette';
import { randomSeed } from '../seed';
import { sfx } from '../sfx';
import { autoPickVerses } from '../systems/battle';
import { BoardScene } from './BoardScene';
import { ContestScene } from './ContestScene';

interface Flake {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

/** Title screen of the engine test build. */
export class TitleScene extends Scene {
  readonly name = 'Title';
  private time = 0;
  private flakes: Flake[] = [];
  private light!: LightLayer;

  constructor(private seed: string) {
    super();
  }

  override enter(): void {
    const r = new Rng(`snow:${this.seed}`);
    this.flakes = Array.from({ length: 70 }, () => ({
      x: r.float(0, 320),
      y: r.float(0, 180),
      speed: r.float(6, 16),
      phase: r.float(0, 6.28),
    }));
    this.light = new LightLayer(this.engine.width, this.engine.height);
    this.engine.debug.watch('seed', () => this.seed);
  }

  override exit(): void {
    this.engine.debug.unwatch('seed');
  }

  override resume(): void {
    this.engine.debug.watch('seed', () => this.seed);
  }

  update(dt: number): void {
    this.time += dt;
    for (const f of this.flakes) {
      f.y += f.speed * dt;
      f.x += Math.sin(this.time + f.phase) * 4 * dt;
      if (f.y > 180) {
        f.y = -2;
        f.x = (f.x + 97) % 320;
      }
    }

    const { ui, scenes, audio } = this.engine;
    if (ui.button('begin', rect(105, 100, 110, 15), 'Begin a moon', { hotkey: 'confirm', tooltip: 'Prototype: one moon of 20 days on a random map, ending in a contest.' })) {
      sfx.click(audio);
      scenes.replace(new BoardScene(this.seed));
    }
    if (ui.button('contest', rect(105, 118, 110, 15), 'Contest test', { tooltip: 'Watch Hiillos autobattle a random challenger with every verse known.' })) {
      sfx.click(audio);
      const rng = new Rng(`title-contest:${this.seed}`);
      const challenger = rng.pick(CHALLENGERS);
      scenes.push(
        new ContestScene(
          { loadout: { champion: HIILLOS_BASE, verses: autoPickVerses(VERSES, challenger, 4) }, challenger, originFragments: rng.int(0, 3) },
          this.seed,
          () => scenes.pop(),
        ),
      );
    }
    if (ui.button('reseed', rect(105, 136, 110, 15), 'New seed', { tooltip: 'Every map, event and battle comes from the seed.' })) {
      sfx.click(audio);
      this.seed = randomSeed();
      this.enter();
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, 150, this.time, `sky:${this.seed}`);
    drawLandscape(g, 150);
    // Campfire at the foot of the screen.
    const fx = 160;
    const fy = 166;
    g.fillRect(fx - 7, fy + 2, 14, 2, PAL.bark);
    const flick = Math.floor(this.time * 8) % 3;
    g.fillRect(fx - 4, fy - 4 + flick % 2, 8, 6, PAL.ember);
    g.fillRect(fx - 2, fy - 8 + flick, 4, 6, PAL.amber);
    g.fillRect(fx - 1, fy - 10 + flick, 2, 3, PAL.fire);
    for (const f of this.flakes) g.pixel(f.x, f.y, f.speed > 12 ? PAL.white : PAL.snow);
    this.light.render(g, PAL.void, 0.6, [
      { x: fx, y: fy - 4, radius: 46 + flick, intensity: 0.95 },
      { x: 160, y: 50, radius: 120, intensity: 0.5 },
    ]);
    g.text('Songs of Origin', 160, 34, { color: PAL.gold, align: 'center', scale: 2, shadow: PAL.copper });
    g.text('A tale of the Long Night, from the lands of the Kalevala', 160, 60, { color: PAL.dim, align: 'center', shadow: PAL.void });
    g.text('Engine test build (Phase 2)', 160, 76, { color: PAL.ember, align: 'center', shadow: PAL.void });
    g.text(`Seed: ${this.seed}`, 4, 169, { color: PAL.dim, shadow: PAL.void });
    g.text('F3: debug', 316, 169, { color: PAL.dim, align: 'right', shadow: PAL.void });
  }
}
