import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawIcon, drawNightSky, type IconKey } from '../art';
import { RESOURCES, type Resource } from '../data/cards';
import { BUILDINGS, GROWTH, TALENTS, buildingById, type BuildingId } from '../data/progress';
import { Kantele } from '../music';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import { Sfx } from '../sfx';
import {
  affordable,
  build,
  feast,
  learn,
  levelOf,
  nextLevel,
  type Campaign,
  type Cost,
} from '../systems/campaign';
import type { Journey } from '../systems/journey';
import { ForgeScene } from './ForgeScene';
import { HiillosPanel } from './hiillosPanel';

/**
 * Väinölä at the end of the moon, before the workshop: spend the storehouse on buildings, feed Hiillos at the hearth
 * (food becomes XP), and learn talents with the points their levels give. Rules in systems/campaign.ts.
 */
export class VillageScene extends Scene {
  readonly name = 'Village';
  private sfx!: Sfx;
  private music!: Kantele;
  private time = 0;
  private hiillos!: HiillosPanel;

  constructor(
    private readonly c: Campaign,
    private readonly j: Journey,
  ) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.hiillos = new HiillosPanel(this.c, this.sfx);
    this.music = new Kantele(`${this.c.seed}:village:${this.c.moon}`, 0.5, 0.4);
    this.engine.audio.playMusic(null, 2);
    playLog.event('village.start', this.snap());
  }

  private snap(): Record<string, unknown> {
    const h = this.c.hiillos;
    return { moon: this.c.moon, home: { ...this.c.home }, buildings: { ...this.c.buildings }, xp: h.xp, level: levelOf(h.xp), talents: [...h.talents] };
  }

  private costRow(g: Gfx, cost: Cost, x: number, y: number): void {
    const { assets } = this.engine;
    for (const r of RESOURCES) {
      const n = cost[r];
      if (!n) continue;
      drawIcon(g, assets, r as IconKey, x, y + 6, 12);
      g.text(`${n}`, x + 7, y + 1, { color: this.c.home[r] >= n ? PAL.white : PAL.red, shadow: PAL.void });
      x += 24;
    }
  }

  update(dt: number): void {
    const { ui, scenes, assets } = this.engine;
    const c = this.c;
    this.time += dt;
    this.music.update(this.engine.audio);

    // The storehouse.
    ui.panel(rect(12, 26, 300, 44), { title: 'Storehouse' });
    ui.draw((g) =>
      RESOURCES.forEach((r, i) => {
        const cx = 34 + i * 70;
        drawIcon(g, assets, r as IconKey, cx, 54);
        g.text(`${c.home[r]} ${r}`, cx + 11, 49, { color: c.home[r] > 0 ? PAL.white : PAL.dim, shadow: PAL.void });
      }),
    );

    // Buildings.
    ui.panel(rect(12, 76, 300, 178), { title: 'Build up Väinölä' });
    BUILDINGS.forEach((b, i) => this.updateBuilding(b.id, 94 + i * 40));

    // The hearth.
    ui.panel(rect(12, 260, 300, 58), { title: 'The hearth: feast with Hiillos' });
    ui.draw((g) => g.text(`Food gives Hiillos ${GROWTH.feast.food} XP, honey ${GROWTH.feast.honey}.`, 20, 277, { color: PAL.dim, shadow: PAL.void }));
    (['food', 'honey'] as Resource[]).forEach((r, i) => {
      const r2 = rect(20 + i * 100, 294, 92, 18);
      const tip = `+${GROWTH.feast[r]} XP for Hiillos. What is eaten here can't become ${r === 'food' ? 'Trail Bread' : 'Honey Mead'} in the workshop.`;
      if (ui.button(`feast:${r}`, r2, `Feed 1 ${r}`, { disabled: c.home[r] < 1, tooltip: tip })) this.feed(r);
    });

    this.hiillos.update(this.engine, dt, 322, 26);

    if (ui.button('workshop', rect(470, 330, 158, 22), 'To the workshop', { hotkey: 'confirm' })) {
      this.sfx.click();
      playLog.event('village.done', this.snap());
      scenes.replace(new ForgeScene(c, this.j));
    }
  }

  private updateBuilding(id: BuildingId, y: number): void {
    const { ui, input } = this.engine;
    const c = this.c;
    const b = buildingById(id);
    const level = c.buildings[id];
    const next = nextLevel(c, id);
    ui.draw((g) => {
      g.text(b.name, 20, y, { color: level > 0 ? PAL.gold : PAL.white, shadow: PAL.void });
      for (let l = 0; l < b.levels.length; l++) g.fillRect(20 + g.font.measure(b.name) + 6 + l * 7, y + 2, 5, 5, l < level ? PAL.gold : PAL.night3);
      const now = level > 0 ? b.levels[level - 1]!.text : 'Not built.';
      g.text(next ? `Next: ${next.text}` : now, 20, y + 12, { color: PAL.dim, maxWidth: 196, shadow: PAL.void });
      if (next) this.costRow(g, next.cost, 226, y);
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(14, y - 2, 230, 36))) {
      const lines = b.levels.map((l, i) => `Level ${i + 1}${i < level ? ' (built)' : ''}: ${l.text}`).join(' ');
      ui.tooltip(`${b.name}. ${lines}`, `building:${id}`, 0.3);
    }
    if (next && ui.button(`build:${id}`, rect(252, y + 12, 52, 16), level > 0 ? 'Raise' : 'Build', { disabled: !affordable(c.home, next.cost) })) {
      build(c, id);
      playLog.event('build', { building: id, level: c.buildings[id], left: { ...c.home } });
      this.sfx.fragment();
    }
  }

  private feed(r: Resource): void {
    const levels = feast(this.c, r);
    if (levels === null) return;
    playLog.event('feast', { resource: r, xp: this.c.hiillos.xp, level: levelOf(this.c.hiillos.xp) });
    if (levels > 0) {
      this.hiillos.flashLevel = 1.5;
      this.sfx.fragment();
    } else this.sfx.gather();
  }

  /** For the automated playtest: build what can be afforded, feed spare food, learn what can be learned. */
  autoSpend(): void {
    const c = this.c;
    for (const b of BUILDINGS) build(c, b.id);
    while (c.home.food > 2 && feast(c, 'food') !== null);
    for (const t of TALENTS) learn(c, t.id);
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `village:${this.c.seed}`);
    g.text(`Väinölä, the end of moon ${this.c.moon}`, g.width / 2, 8, { color: PAL.gold, align: 'center', shadow: PAL.void });
    g.text("Unspent materials stay in the storehouse for the next moon. Cards are crafted for this moon's duel only.", 12, 334, { color: PAL.dim, maxWidth: 440, shadow: PAL.void });
  }
}
