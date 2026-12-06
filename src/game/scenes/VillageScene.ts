import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawGearIcon, drawIcon, drawNightSky, type IconKey } from '../art';
import { RESOURCES, type Resource } from '../data/cards';
import { GEAR, GEAR_SLOTS, GEAR_TOP_SMITHY, type GearDef } from '../data/gear';
import { BRANCHES, BUILDINGS, GROWTH, TALENTS, buildingById, type BuildingId } from '../data/progress';
import { HIILLOS_VERSES } from '../data/story';
import { lore } from '../lore';
import { Kantele } from '../music';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import { Sfx } from '../sfx';
import {
  affordable,
  build,
  canUpgrade,
  feast,
  learn,
  levelOf,
  nextGearLevel,
  nextLevel,
  talentPoints,
  upgradeGear,
  wear,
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
/** The gear grid: a column per branch, a row per kind. */
const GEAR_GRID = { x: 84, y: 72, w: 176, h: 78, dx: 182, dy: 82 };

type Tab = 'village' | 'hiillos' | 'gear';

/**
 * Väinölä at the end of the moon, before the workshop. Two tabs: **Väinölä**, the village drawn from above beside its
 * buildings (v0.8: the human asked to see the village grow), **Hiillos**, the talent tree and the verses of Hiillos's
 * origin, and **Gear**, what Hiillos has found to wear, made stronger at the smithy. The hearth, where food becomes XP,
 * is on the first two. Rules in systems/campaign.ts.
 */
export class VillageScene extends Scene {
  readonly name = 'Village';
  private sfx!: Sfx;
  private music!: Kantele;
  private time = 0;
  private hiillos!: HiillosPanel;
  private view!: VillageView;
  private tab: Tab = 'village';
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
    } else if (this.tab === 'hiillos') {
      this.hiillos.update(this.engine, dt, VX, VY);
      this.updateHearth(330, 26, 298);
      this.updateOrigin(330, 116, 298, 206);
    } else this.updateGear();

    // Tabs, and on to the workshop.
    const points = talentPoints(c.hiillos);
    if (ui.button('tab:village', rect(12, 330, 110, 22), 'Väinölä', { disabled: this.tab === 'village' })) this.switchTab('village');
    const hl = points > 0 ? `Hiillos: ${points} point${points > 1 ? 's' : ''}!` : 'Hiillos';
    if (ui.button('tab:hiillos', rect(128, 330, 150, 22), hl, { disabled: this.tab === 'hiillos', tooltip: "Level, vitality, talents, and the verses of Hiillos's origin." })) this.switchTab('hiillos');
    if (points > 0 && this.tab !== 'hiillos' && Math.floor(this.time * 2) % 2)
      ui.draw((g) => g.strokeRect(127, 329, 152, 24, PAL.amber));
    const found = GEAR.filter((x) => c.gear[x.id]).length;
    const upgradable = GEAR.some((x) => canUpgrade(c, x.id));
    if (ui.button('tab:gear', rect(284, 330, 110, 22), `Gear ${found}/${GEAR.length}`, { disabled: this.tab === 'gear', tooltip: 'What Hiillos has found to wear, made stronger at the smithy.' })) this.switchTab('gear');
    if (upgradable && this.tab !== 'gear' && Math.floor(this.time * 2) % 2) ui.draw((g) => g.strokeRect(283, 329, 112, 24, PAL.amber));
    if (ui.button('workshop', rect(470, 330, 158, 22), 'To the workshop', { hotkey: 'confirm' })) {
      this.sfx.click();
      playLog.event('village.done', this.snap());
      scenes.replace(new ForgeScene(c, this.j));
    }
  }

  private switchTab(tab: Tab): void {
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
    for (const g of GEAR) upgradeGear(c, g.id);
    while (c.home.food > 2 && feast(c, 'food') !== null);
    for (const t of TALENTS) learn(c, t.id);
  }

  /** The verses of Hiillos's origin, found at embers (the human, after the drawn village: "Hiillos page should show his
   * origin story"). Verses read in an earlier campaign show faintly, from the lore book, until found again. */
  private updateOrigin(x: number, y: number, w: number, h: number): void {
    const { ui, input } = this.engine;
    const c = this.c;
    ui.panel(rect(x, y, w, h), { title: 'The origin of Hiillos' });
    HIILLOS_VERSES.forEach((v, i) => {
      const vy = y + 22 + i * 60;
      const found = c.origin.includes(v.id);
      const remembered = !found && lore.embers.includes(v.id);
      ui.draw((g) => {
        if (found || remembered)
          g.withAlpha(found ? 1 : 0.45, () => {
            g.fillRect(x + 10, vy, 2, 42, PAL.copper);
            v.lines.forEach((line, l) => g.text(line, x + 18, vy + l * 11, { color: found ? PAL.gold : PAL.dim, shadow: PAL.void }));
          });
        else {
          g.text('.  .  .', x + 18, vy + 6, { color: PAL.dim, shadow: PAL.void });
          g.text('An ember not yet found. One glows in the snow each moon.', x + 18, vy + 20, { color: PAL.dim, maxWidth: w - 30, shadow: PAL.void });
        }
      });
      if (pointInRect(input.mouseX, input.mouseY, rect(x + 4, vy - 2, w - 8, 48)))
        ui.tooltip(
          found ? v.bonus : remembered ? `Remembered from the lore book, from an earlier telling. Find its ember again in this one to gain its gift: ${v.bonus}` : 'Not even Hiillos knows where they came from.',
          `origin:${v.id}`,
          0.2,
        );
    });
  }

  /** Gear: a column per branch, a row per kind (the human's design: three of each kind, one for each build). */
  private updateGear(): void {
    const { ui } = this.engine;
    ui.panel(rect(12, 26, 616, 296), { title: "Hiillos's gear" });
    ui.draw((g) => {
      g.text('Found in the snow on the map, made stronger here at the smithy. Hiillos wears one of each kind.', 22, 42, { color: PAL.dim, maxWidth: 596, shadow: PAL.void });
      BRANCHES.forEach((b, i) => g.text(b.name, GEAR_GRID.x + i * GEAR_GRID.dx + GEAR_GRID.w / 2, GEAR_GRID.y - 12, { color: PAL.copper, align: 'center', shadow: PAL.void }));
      GEAR_SLOTS.forEach((s, i) => g.text(s.name, 22, GEAR_GRID.y + i * GEAR_GRID.dy + 32, { color: PAL.copper, shadow: PAL.void }));
    });
    for (const gear of GEAR) {
      const col = BRANCHES.findIndex((b) => b.id === gear.branch);
      const row = GEAR_SLOTS.findIndex((s) => s.id === gear.slot);
      this.updateGearCell(gear, GEAR_GRID.x + col * GEAR_GRID.dx, GEAR_GRID.y + row * GEAR_GRID.dy);
    }
  }

  private updateGearCell(gear: GearDef, x: number, y: number): void {
    const { ui, input, assets } = this.engine;
    const c = this.c;
    const { w, h } = GEAR_GRID;
    const level = c.gear[gear.id] ?? 0;
    const worn = c.worn[gear.slot] === gear.id;
    if (!level) {
      ui.draw((g) => {
        g.rect(rect(x, y, w, h), PAL.night1, PAL.night3);
        g.text('?', x + w / 2, y + 22, { color: PAL.night3, align: 'center', shadow: PAL.void });
        g.text('Not found yet', x + w / 2, y + 40, { color: PAL.dim, align: 'center', shadow: PAL.void });
      });
      if (pointInRect(input.mouseX, input.mouseY, rect(x, y, w, h)))
        ui.tooltip(`A ${gear.slot} for the ${gear.branch} path, still out in the snow somewhere. Search what lies in the snow on the map.`, `gear:${gear.id}`, 0.3);
      return;
    }
    const next = nextGearLevel(c, gear.id);
    ui.draw((g) => {
      g.rect(rect(x, y, w, h), worn ? PAL.night3 : PAL.night2, worn ? PAL.gold : PAL.night3);
      drawGearIcon(g, assets, gear.id, x + 16, y + 17, worn ? 1 : 0.7);
      g.text(gear.name, x + 32, y + 5, { color: worn ? PAL.gold : PAL.white, shadow: PAL.void });
      for (let l = 0; l < 3; l++) g.fillRect(x + 32 + l * 7, y + 19, 5, 5, l < level ? PAL.gold : PAL.night1);
      if (worn) g.text('Worn', x + w - 6, y + 17, { color: PAL.gold, align: 'right', shadow: PAL.void });
      g.text(gear.levels[level - 1]!.text, x + 6, y + 32, { color: worn ? PAL.white : PAL.dim, maxWidth: w - 12, shadow: PAL.void });
      if (next) this.costRow(g, next.cost, x + 50, y + h - 19);
      else g.text('Top level', x + w - 6, y + h - 18, { color: PAL.dim, align: 'right', shadow: PAL.void });
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(x, y, w, h - 22)))
      ui.tooltip(`${gear.name}. ${gear.levels.map((l, i) => `Level ${i + 1}${i < level ? ' (made)' : ''}: ${l.text}`).join(' ')}`, `gear:${gear.id}`, 0.3);
    if (!worn && ui.button(`wear:${gear.id}`, rect(x + 6, y + h - 20, 40, 15), 'Wear', { tooltip: `Wear it instead of ${c.worn[gear.slot] ? GEAR.find((o) => o.id === c.worn[gear.slot])!.name : 'nothing'}.` })) {
      wear(c, gear.id);
      playLog.event('gear.wear', { gear: gear.id, worn: { ...c.worn } });
      this.sfx.click();
    }
    if (next) {
      const tip = next.locked ? `Level ${next.level}: ${next.text} Needs the bigger forge (Smithy level ${GEAR_TOP_SMITHY}).` : `Level ${next.level}: ${next.text}`;
      if (ui.button(`upgrade:${gear.id}`, rect(x + w - 58, y + h - 20, 52, 15), 'Upgrade', { disabled: !canUpgrade(c, gear.id), tooltip: tip })) {
        upgradeGear(c, gear.id);
        playLog.event('gear.upgrade', { gear: gear.id, level: c.gear[gear.id], left: { ...c.home } });
        this.sfx.fragment();
      }
    }
  }

  /** For the automated playtest. */
  showTab(tab: Tab): void {
    this.tab = tab;
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `village:${this.c.seed}`);
    g.text(`Väinölä, the end of moon ${this.c.moon}`, 12, 8, { color: PAL.gold, shadow: PAL.void });
    if (this.tab === 'village') this.view.render(g, this.engine.assets, VX, VY, this.c.buildings);
  }
}
