import type { Gfx } from '../../engine/gfx';
import { rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawNightSky } from '../art';
import { playLog } from '../playlog';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import { levelOf, talentPoints, type Campaign } from '../systems/campaign';
import { HIILLOS_PANEL, HiillosPanel } from './hiillosPanel';

/**
 * Right after a duel that gave Hiillos a level: pick the talent now, not a moon later (the v0.7 playtest).
 * Points not spent here wait for the village.
 */
export class GrowScene extends Scene {
  readonly name = 'Grow';
  private time = 0;
  private sfx!: Sfx;
  private panel!: HiillosPanel;

  constructor(
    private readonly c: Campaign,
    private readonly next: () => void,
  ) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.panel = new HiillosPanel(this.c, this.sfx);
    this.panel.flashLevel = 2;
    this.sfx.levelUp();
    playLog.event('grow.start', { level: levelOf(this.c.hiillos.xp), points: talentPoints(this.c.hiillos), talents: [...this.c.hiillos.talents] });
  }

  update(dt: number): void {
    const { ui, width } = this.engine;
    this.time += dt;
    const ox = Math.round((width - HIILLOS_PANEL.w) / 2);
    this.panel.update(this.engine, dt, ox, 26);
    const left = talentPoints(this.c.hiillos);
    const label = left > 0 ? 'Later (in the village)' : 'Continue';
    const tip = left > 0 ? 'Keep the point: you can learn talents in the village at the end of every moon.' : undefined;
    if (ui.button('grow:next', rect(width / 2 - 80, 330, 160, 22), label, { hotkey: left > 0 ? undefined : 'confirm', tooltip: tip })) {
      this.sfx.click();
      playLog.event('grow.done', { points: left, talents: [...this.c.hiillos.talents] });
      this.next();
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `grow:${this.c.seed}`);
    g.text(`Hiillos reaches level ${levelOf(this.c.hiillos.xp)}: choose a talent`, g.width / 2, 8, { color: PAL.gold, align: 'center', shadow: PAL.void });
  }
}
