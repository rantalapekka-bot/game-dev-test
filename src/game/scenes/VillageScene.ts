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
  talentPoints,
  type Campaign,
  type Cost,
} from '../systems/campaign';
import type { Journey } from '../systems/journey';
import { VillageView } from '../villageView';
import { ForgeScene } from './ForgeScene';
import { HiillosPanel } from './hiillosPanel';

/** Where the drawn village sits on the screen. */
const VX = 12;
const VY = 26;
/** The right-hand column. */
const COL = { x: 400, w: 228 };

/**
 * Väinölä at the end of the moon, before the workshop. Two tabs: **Väinölä**, the village drawn from above beside its
 * buildings (v0.8: the human asked to see the village grow), and **Hiillos**, the talent tree. The hearth, where food
 * becomes XP, is on both. Rules in systems/campaign.ts.
 */
export class VillageScene extends Scene {
  readonly name = 'Village';
  private sfx!: Sfx;
  private music!: Kantele;
  private time = 0;
  private hiillos!: HiillosPanel;
  private view!: VillageView;
  private tab: 'village' | 'hiillos' = 'village';
  /** The building under the mouse in the picture, to light up its row. */
  private hover: BuildingId | null = null;

  constructor(
    private readonly c: Campaign,
    private readonly j: Journey,
  ) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.hiillos = new HiillosPanel(this.c, this.sfx);
    this.view = new VillageView(this.c.seed, this.c.buildings);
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
    const { ui, scenes, assets, input } = this.engine;
    const c = this.c;
    this.time += dt;
    this.music.update(this.engine.audio);
    this.view.update(dt, c.buildings);

    // The storehouse, along the top.
    ui.draw((g) =>
      RESOURCES.forEach((r, i) => {
        const cx = 372 + i * 66;
        drawIcon(g, assets, r as IconKey, cx, 13);
        g.text(`${c.home[r]} ${r}`, cx + 11, 8, { color: c.home[r] > 0 ? PAL.white : PAL.dim, shadow: PAL.void });
      }),
    );
    if (pointInRect(input.mouseX, input.mouseY, rect(362, 2, 270, 20)))
      ui.tooltip("The storehouse. What isn't spent stays here for the next moon. Cards are crafted for this moon's duel only.", 'storehouse', 0.2);

    if (this.tab === 'village') {
      this.hover = this.view.slotAt(input.mouseX, input.mouseY, VX, VY);
      if (this.hover) ui.tooltip(this.buildingTip(this.hover), `view:${this.hover}`, 0.2);
      ui.panel(rect(COL.x, 26, COL.w, 212), { title: 'Build up Väinölä' });
      BUILDINGS.forEach((b, i) => this.updateBuilding(b.id, 44 + i * 48));
      this.updateHearth(COL.x, 242, COL.w);
    } else {
      this.hiillos.update(this.engine, dt, VX, VY);
      this.updateHearth(330, 26, 298);
      ui.draw((g) =>
        g.text('Every level gives a talent point. Duels give XP, and so does food shared at the hearth, and the old songs from the runestones.', 338, 124, { color: PAL.dim, maxWidth: 282, shadow: PAL.void }),
      );
    }

    // Tabs, and on to the workshop.
    const points = talentPoints(c.hiillos);
    if (ui.button('tab:village', rect(12, 330, 110, 22), 'Väinölä', { disabled: this.tab === 'village' })) this.switchTab('village');
    const hl = points > 0 ? `Hiillos: ${points} point${points > 1 ? 's' : ''}!` : 'Hiillos';
    if (ui.button('tab:hiillos', rect(128, 330, 150, 22), hl, { disabled: this.tab === 'hiillos', tooltip: 'Level, vitality, embers and talents.' })) this.switchTab('hiillos');
    if (points > 0 && this.tab !== 'hiillos' && Math.floor(this.time * 2) % 2)
      ui.draw((g) => g.strokeRect(127, 329, 152, 24, PAL.amber));
    if (ui.button('workshop', rect(470, 330, 158, 22), 'To the workshop', { hotkey: 'confirm' })) {
      this.sfx.click();
      playLog.event('village.done', this.snap());
      scenes.replace(new ForgeScene(c, this.j));
    }
  }

  private switchTab(tab: 'village' | 'hiillos'): void {
    this.tab = tab;
    this.sfx.click();
    playLog.event('village.tab', { tab });
  }

  private buildingTip(id: BuildingId): string {
    const b = buildingById(id);
    const level = this.c.buildings[id];
    return `${b.name}. ${b.levels.map((l, i) => `Level ${i + 1}${i < level ? ' (built)' : ''}: ${l.text}`).join(' ')}`;
  }

  private updateBuilding(id: BuildingId, y: number): void {
    const { ui, input } = this.engine;
    const c = this.c;
    const b = buildingById(id);
    const level = c.buildings[id];
    const next = nextLevel(c, id);
    const x = COL.x + 8;
    const lit = this.hover === id;
    ui.draw((g) => {
      if (lit) g.strokeRect(x - 4, y - 4, COL.w - 8, 47, PAL.gold);
      g.text(b.name, x, y, { color: level > 0 ? PAL.gold : PAL.white, shadow: PAL.void });
      for (let l = 0; l < b.levels.length; l++) g.fillRect(x + g.font.measure(b.name) + 6 + l * 7, y + 2, 5, 5, l < level ? PAL.gold : PAL.night3);
      const now = level > 0 ? b.levels[level - 1]!.text : 'Not built.';
      g.text(next ? `Next: ${next.text}` : now, x, y + 12, { color: PAL.dim, maxWidth: 150, shadow: PAL.void });
      if (next) this.costRow(g, next.cost, x + 160, y);
    });
    if (!lit && pointInRect(input.mouseX, input.mouseY, rect(x - 4, y - 4, COL.w - 8, 44))) ui.tooltip(this.buildingTip(id), `building:${id}`, 0.3);
    if (next && ui.button(`build:${id}`, rect(x + 160, y + 16, 52, 16), level > 0 ? 'Raise' : 'Build', { disabled: !affordable(c.home, next.cost) })) {
      build(c, id);
      playLog.event('build', { building: id, level: c.buildings[id], left: { ...c.home } });
      this.sfx.fragment();
    }
  }

  private updateHearth(x: number, y: number, w: number): void {
    const { ui } = this.engine;
    const c = this.c;
    ui.panel(rect(x, y, w, 84), { title: 'The hearth: feast with Hiillos' });
    ui.draw((g) => g.text(`Food gives Hiillos ${GROWTH.feast.food} XP, honey ${GROWTH.feast.honey}.`, x + 8, y + 20, { color: PAL.dim, shadow: PAL.void }));
    const bw = Math.floor((w - 24) / 2);
    (['food', 'honey'] as Resource[]).forEach((r, i) => {
      const tip = `+${GROWTH.feast[r]} XP for Hiillos. What is eaten here can't become ${r === 'food' ? 'Trail Bread' : 'Honey Mead'} in the workshop.`;
      if (ui.button(`feast:${r}`, rect(x + 8 + i * (bw + 8), y + 36, bw, 18), `Feed 1 ${r}`, { disabled: c.home[r] < 1, tooltip: tip })) this.feed(r);
    });
    // The v0.7 playtest log: 11 food fed one click at a time.
    if (ui.button('feast:all', rect(x + 8, y + 58, w - 16, 18), `Feed all the food (${c.home.food})`, { disabled: c.home.food < 1, tooltip: 'Everything in the storehouse that is food, for XP. None is left for Trail Bread.' })) {
      let n = 0;
      while (c.home.food > 0 && n < 99) {
        this.feed('food');
        n++;
      }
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

  /** For the automated playtest. */
  showTab(tab: 'village' | 'hiillos'): void {
    this.tab = tab;
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `village:${this.c.seed}`);
    g.text(`Väinölä, the end of moon ${this.c.moon}`, 12, 8, { color: PAL.gold, shadow: PAL.void });
    if (this.tab === 'village') this.view.render(g, this.engine.assets, VX, VY, this.c.buildings);
  }
}
