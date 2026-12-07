import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { drawGearIcon, drawIcon, drawNightSky, type IconKey } from '../art';
import { RESOURCES, resourcesShown, type Resource } from '../data/cards';
import { wordsTooltip } from './wordsNote';
import { GEAR, GEAR_SLOTS, GEAR_TOP_SMITHY, type GearDef } from '../data/gear';
import { BRANCHES, BUILDINGS, GROWTH, TALENTS, buildingById, type BuildingId } from '../data/progress';
import { SPEAKERS } from '../data/story';
import { VILLAGER_IDS, hasNews, talk, type VillagerId } from '../data/talk';
import { lore, unread } from '../lore';
import { drawStockRow } from './stockRow';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import { Sfx } from '../sfx';
import {
  affordable,
  build,
  canBuild,
  canForgeStaff,
  forgeStaff,
  canUpgrade,
  feast,
  heard,
  learn,
  levelOf,
  nextGearLevel,
  nextLevel,
  startVitality,
  talentPoints,
  vitality,
  woundsText,
  talkState,
  upgradeGear,
  wear,
  type Campaign,
  type Cost,
  VIPUNEN_STAFF,
  actOf,
  finale,
} from '../systems/campaign';
import type { Journey } from '../systems/journey';
import { ARRIVE, ENTRANCE, isPerson, isVillager, PLACES, placeById, VIEW, VillageView, type PlaceId } from '../villageView';
import { VillageWalker } from '../villageWalk';
import { ForgeScene } from './ForgeScene';
import { HiillosPanel } from './hiillosPanel';
import { LoreScene } from './LoreScene';
import { drawStory, storyLayout, type StoryText } from './storyBox';

/** Where the drawn village sits on the screen. */
const VX = 12;
const VY = 26;
/** The gear grid: a column per branch, a row per kind. */
const HALL_PANEL = rect(150, 34, 340, 244);
const CARD_PANEL = rect(170, 120, 300, 76);
const GEAR_GRID = { x: 84, y: 72, w: 176, h: 78, dx: 182, dy: 82 };
/** How near (in pixels, from the person's feet) the apprentice must be to talk to someone without walking. */
const TALK_REACH = 26;

/** Places that open a panel in this scene (Hilja and her hut open the lore book instead). */
type Panel = Exclude<PlaceId, 'elder' | 'hilja' | 'stone' | VillagerId>;

/**
 * Väinölä at the end of the moon, before the workshop. The village is the menu (the human, after the tabbed screen of
 * v0.8 step 2 felt busy): the apprentice walks about, and each place opens what belongs there.
 * - the longhouse: raise Väinölä's buildings
 * - the smithy: Hiillos's gear, worn and upgraded
 * - Hiillos at the fire: talents, and the hearth where food becomes XP
 * - Old Hilja and her hut: the lore book, with the tale so far
 * - the sauna, the ski-maker and the lookout: that building, built or raised there
 * Rules in systems/campaign.ts; walking in villageWalk.ts.
 */
export class VillageScene extends Scene {
  readonly name = 'Village';
  private sfx!: Sfx;
  private stepTimer = 0;
  private time = 0;
  private hiillos!: HiillosPanel;
  private view!: VillageView;
  private you = new VillageWalker(ENTRANCE.x, ENTRANCE.y);
  /** The panel open, if any. */
  private open: Panel | null = null;
  /** Where the apprentice is walking to, to go in when there. */
  private target: PlaceId | null = null;
  private hover: PlaceId | null = null;
  /** What a villager is saying, if anyone is. */
  private speech: StoryText | null = null;
  private spoke = 0;
  /** How often each villager has been talked to this visit, so their everyday lines take turns. */
  private talks: Partial<Record<VillagerId, number>> = {};

  constructor(
    private readonly c: Campaign,
    private readonly j: Journey,
    /** Where the apprentice comes back from (the stone, from the workshop), rather than in from the path. */
    private readonly from?: PlaceId,
  ) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.hiillos = new HiillosPanel(this.c, this.sfx);
    this.view = new VillageView(this.c.seed, this.c.buildings);
    if (this.from) {
      // Back from the workshop: at the singing stone, where the apprentice left (the v0.8 playtest).
      const p = placeById(this.from).stand;
      this.you.x = p.x;
      this.you.y = p.y;
    } else this.you.walkTo(this.view.map, ARRIVE);
    this.engine.music.play('icedVillage', 2);
    playLog.event('village.start', this.snap());
  }

  private snap(): Record<string, unknown> {
    const h = this.c.hiillos;
    return { moon: this.c.moon, home: { ...this.c.home }, buildings: { ...this.c.buildings }, xp: h.xp, level: levelOf(h.xp), talents: [...h.talents], gear: { ...this.c.gear } };
  }

  /** Places with something to do: shown with a mark over them. */
  private marks(): Set<PlaceId> {
    const c = this.c;
    const m = new Set<PlaceId>();
    if (BUILDINGS.some((b) => canBuild(c, b.id))) m.add('hall');
    for (const id of ['sauna', 'skis', 'lookout'] as const) if (canBuild(c, id)) m.add(id);
    if (GEAR.some((g) => canUpgrade(c, g.id)) || canForgeStaff(c)) m.add('smithy');
    if (talentPoints(c.hiillos) > 0) m.add('hiillos');
    if (unread(lore)) m.add('elder');
    const t = talkState(c);
    for (const id of VILLAGER_IDS) if (hasNews(id, t)) m.add(id);
    return m;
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
    const { ui, assets, input } = this.engine;
    const c = this.c;
    this.time += dt;
    this.view.update(dt, c.buildings);

    // Whether someone was speaking as the frame began: the key that ends a talk must not also leave the village.
    const talking = this.speech !== null;
    if (talking) this.updateSpeech();
    else if (this.open) this.updatePanel(this.open, dt);
    else this.updateWalk(dt);

    // The storehouse, along the top.
    const shown = resourcesShown(actOf(c.moon), c.home);
    ui.draw((g) => drawStockRow(g, assets, shown, c.home, 362, 8, 272));
    if (pointInRect(input.mouseX, input.mouseY, rect(362, 2, 270, 20)))
      ui.tooltip("The storehouse. What isn't spent stays here for the next moon. Cards are crafted for this moon's duel only.", 'storehouse', 0.2);
    // Hiillos's vitality, wounds and all (the Act I playtest of v0.9: wounds carry over from duel to duel).
    const now = startVitality(c);
    const max = vitality(c);
    ui.draw((g) => g.text(`Hiillos: ${now}/${max}`, 350, 8, { color: now < max ? PAL.amber : PAL.dim, align: 'right', shadow: PAL.void }));
    if (pointInRect(input.mouseX, input.mouseY, rect(260, 2, 92, 20))) ui.tooltip(woundsText(c), 'village:vitality', 0.2);
    // The words known (the Act III playtest of v0.10: no way to see them in the village), with their list on hover.
    const wordsLabel = `${c.words.length} ${c.words.length === 1 ? 'word' : 'words'}`;
    ui.draw((g) => g.text(wordsLabel, 250, 8, { color: PAL.gold, align: 'right', shadow: PAL.void }));
    if (pointInRect(input.mouseX, input.mouseY, rect(196, 2, 58, 20))) ui.tooltip(wordsTooltip(c.words), 'village:words', 0.2);

    if (talking || this.speech) return;
    if (this.open) {
      if (ui.button('back', rect(12, 330, 200, 22), 'Back to the village (Esc)', { hotkey: 'cancel' })) this.close();
      return;
    }
    // Enter only (not Space, which goes into buildings): on to the workshop.
    if (ui.button('workshop', rect(470, 330, 158, 22), 'To the workshop', { hotkey: 'next', tooltip: "Craft this moon's cards, then go to the singing stone to face the challenger." })) {
      this.sfx.click();
      this.toWorkshop();
    }
  }

  /** On to the workshop, then the duel at the singing stone. */
  private toWorkshop(): void {
    playLog.event('village.done', this.snap());
    this.engine.scenes.replace(new ForgeScene(this.c, this.j));
  }

  /** Walking about: the mouse picks a place or a spot, the keys walk, E or Space goes in. */
  private updateWalk(dt: number): void {
    const { ui, input } = this.engine;
    const map = this.view.map;
    const over = this.view.placeAt(input.mouseX, input.mouseY, VX, VY, this.c.buildings);
    this.hover = over?.id ?? null;
    const inView = pointInRect(input.mouseX, input.mouseY, rect(VX, VY, VIEW.w, VIEW.h));
    if (input.mousePressed(0) && inView) {
      if (over) this.goTo(over.id);
      else if (this.you.walkTo(map, { x: input.mouseX - VX, y: input.mouseY - VY })) this.target = null;
    }
    const dx = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    const dy = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0);
    if (dx || dy) this.target = null;
    this.you.update(map, dt, dx, dy);
    // Footsteps in the snow, as out on the map.
    this.stepTimer = this.you.moving ? this.stepTimer - dt : 0;
    if (this.you.moving && this.stepTimer <= 0) {
      this.sfx.step();
      this.stepTimer = 0.34;
    }

    const near = PLACES.find((p) => this.you.near(p.stand)) ?? PLACES.find((p) => this.beside(p.id)) ?? null;
    if (this.target && (this.you.arrived || this.beside(this.target))) {
      // Walking to someone stops as soon as they are within reach.
      const t = this.target;
      this.target = null;
      if (this.you.near(placeById(t).stand) || this.beside(t)) this.visit(t);
    } else if (near && input.pressed('interact')) this.visit(near.id);

    const verb = near && isPerson(near.id) ? 'talk' : near?.id === 'stone' ? "craft this moon's cards and face the challenger" : 'go in';
    const hint = near ? `${near.name}: press E to ${verb}.` : 'Walk with WASD, or click a building or a person to go there.';
    ui.draw((g) => g.text(hint, 16, 336, { color: near ? PAL.gold : PAL.dim, shadow: PAL.void }));
  }

  /**
   * Whether a person is within talking reach. People can be talked to from anywhere beside them, not only from their
   * spot (the v0.8 playtest: E didn't talk).
   */
  private beside(id: PlaceId): boolean {
    if (!isPerson(id)) return false;
    const h = VillageView.hit(placeById(id), this.c.buildings);
    return Math.hypot(h.x + h.w / 2 - this.you.x, h.y + h.h - this.you.y) <= TALK_REACH;
  }

  /** Walk to a place, and go in on arrival (at once if already there, or if it is someone within reach). */
  goTo(id: PlaceId): void {
    const p = placeById(id);
    if (this.you.near(p.stand) || this.beside(id)) return this.visit(id);
    if (this.you.walkTo(this.view.map, p.stand)) this.target = id;
  }

  /** Go into a place (or talk to someone). Public for the automated playtest, which skips the walking. */
  visit(id: PlaceId): void {
    const p = placeById(id);
    this.you.route = null;
    this.you.moving = false;
    if (isPerson(id)) {
      // Talk where the apprentice stands, turned to them (the Act I playtest of v0.9: E near someone "strangely
      // teleports my character to below them"). Only a building's door still puts the apprentice on its step.
      const h = VillageView.hit(p, this.c.buildings);
      this.you.face(h.x + h.w / 2 - this.you.x, h.y + h.h / 2 - this.you.y);
    } else {
      this.you.x = p.stand.x;
      this.you.y = p.stand.y;
      this.you.facing = 'up';
    }
    this.target = null;
    this.hover = null;
    this.sfx.click();
    playLog.event('village.visit', { place: id });
    if (id === 'stone') return this.toWorkshop();
    if (isVillager(id)) return this.talkTo(id);
    if (id === 'elder' || id === 'hilja') {
      const { scenes } = this.engine;
      scenes.push(new LoreScene(() => scenes.pop()));
      return;
    }
    this.sfx.door();
    this.open = id;
  }

  /** A villager says something: their news first (said once in the campaign), then their everyday lines in turn. */
  private talkTo(id: VillagerId): void {
    const n = this.talks[id] ?? 0;
    const said = talk(id, talkState(this.c), n);
    this.talks[id] = n + 1;
    heard(this.c, said.id);
    this.speech = { speaker: id, text: said.text };
    this.spoke = this.time;
    playLog.event('village.talk', { who: id, line: said.id });
  }

  private updateSpeech(): void {
    const { ui, input, gfx, assets } = this.engine;
    const m = this.speech!;
    const layout = storyLayout(gfx.font, m, VIEW.h);
    const r = rect(Math.round(VX + (VIEW.w - layout.w) / 2), Math.round(VY + (VIEW.h - layout.h) / 2), layout.w, layout.h);
    ui.panel(r, { title: SPEAKERS[m.speaker!].name });
    ui.draw((g) => drawStory(g, assets, m, layout, r.x, r.y));
    const done = ui.button('talk:done', rect(r.x + r.w / 2 - 60, r.y + r.h - 26, 120, 18), 'Continue', { hotkey: 'confirm' }) || input.pressed('interact') || input.pressed('cancel');
    // A short grace, so the key that started the talk doesn't end it unread.
    if (done && this.time - this.spoke > 0.3) {
      this.sfx.click();
      this.speech = null;
    }
  }

  /** For the automated playtest: someone is speaking. */
  get speaking(): boolean {
    return this.speech !== null;
  }

  private close(): void {
    this.sfx.back();
    playLog.event('village.leave', { place: this.open });
    this.open = null;
  }

  /** The open place's panel, over the darkened village. */
  private updatePanel(open: Panel, dt: number): void {
    const { ui, input } = this.engine;
    // A click outside a building's card closes it (the v0.8 playtest). The smithy and Hiillos fill the screen.
    const bounds = open === 'hall' ? HALL_PANEL : open === 'smithy' || open === 'hiillos' ? null : CARD_PANEL;
    if (bounds && input.mousePressed(0) && !pointInRect(input.mouseX, input.mouseY, bounds)) return this.close();
    ui.draw((g) => g.withAlpha(0.65, () => g.fillRect(0, 22, g.width, 304, PAL.void)));
    switch (open) {
      case 'hall':
        return this.updateHall();
      case 'smithy':
        return this.updateGear();
      case 'hiillos':
        this.hiillos.update(this.engine, dt, VX, VY);
        this.updateHearth(330, 26, 298);
        ui.panel(rect(330, 116, 298, 70), { title: 'Growing' });
        ui.draw((g) =>
          g.text(
            'Every level gives Hiillos a talent point. Duels give XP, and so does food shared here at the hearth, and the old songs from the runestones. The verses of his origin are in the lore book, at Old Hilja\'s hut.',
            338,
            134,
            { color: PAL.dim, maxWidth: 282, shadow: PAL.void },
          ),
        );
        return;
      default:
        return this.updateBuildingCard(open);
    }
  }

  /** The longhouse: every building, raised from here. */
  private updateHall(): void {
    const { ui } = this.engine;
    const r = HALL_PANEL;
    ui.panel(r, { title: 'The longhouse: build up Väinölä' });
    BUILDINGS.forEach((b, i) => this.updateBuilding(b.id, r.x + 12, r.y + 26 + i * 54, r.w - 24));
  }

  /** One building, visited: built or raised right there. */
  private updateBuildingCard(id: BuildingId): void {
    const { ui } = this.engine;
    const r = CARD_PANEL;
    ui.panel(r, { title: buildingById(id).name });
    this.updateBuilding(id, r.x + 12, r.y + 26, r.w - 24);
  }

  private buildingTip(id: BuildingId): string {
    const b = buildingById(id);
    const level = this.c.buildings[id];
    return `${b.name}. ${b.levels.map((l, i) => `Level ${i + 1}${i < level ? ' (built)' : ''}: ${l.text}`).join(' ')}`;
  }

  private updateBuilding(id: BuildingId, x: number, y: number, w: number): void {
    const { ui, input } = this.engine;
    const c = this.c;
    const b = buildingById(id);
    const level = c.buildings[id];
    const next = nextLevel(c, id);
    ui.draw((g) => {
      g.text(b.name, x, y, { color: level > 0 ? PAL.gold : PAL.white, shadow: PAL.void });
      for (let l = 0; l < b.levels.length; l++) g.fillRect(x + g.font.measure(b.name) + 6 + l * 7, y + 2, 5, 5, l < level ? PAL.gold : PAL.night3);
      const now = level > 0 ? b.levels[level - 1]!.text : 'Not built.';
      g.text(next ? `Next: ${next.text}` : now, x, y + 12, { color: PAL.dim, maxWidth: w - 84, shadow: PAL.void });
      if (next) this.costRow(g, next.cost, x + w - 72, y);
      else g.text('Top level', x + w, y, { color: PAL.dim, align: 'right', shadow: PAL.void });
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(x - 4, y - 4, w - 76, 44))) ui.tooltip(this.buildingTip(id), `building:${id}`, 0.3);
    if (next && ui.button(`build:${id}`, rect(x + w - 72, y + 16, 64, 16), level > 0 ? 'Raise' : 'Build', { disabled: !affordable(c.home, next.cost) })) {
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

  /** The smithy: Hiillos's gear, a column per branch, a row per kind (the human's design). */
  private updateGear(): void {
    const { ui } = this.engine;
    ui.panel(rect(12, 26, 616, 296), { title: "The smithy: Hiillos's gear" });
    ui.draw((g) => {
      g.text('Found in the snow on the map, made stronger here. Hiillos wears one of each kind.', 22, 42, { color: PAL.dim, maxWidth: 596, shadow: PAL.void });
      BRANCHES.forEach((b, i) => g.text(b.name, GEAR_GRID.x + i * GEAR_GRID.dx + GEAR_GRID.w / 2, GEAR_GRID.y - 12, { color: PAL.copper, align: 'center', shadow: PAL.void }));
      GEAR_SLOTS.forEach((s, i) => g.text(s.name, 22, GEAR_GRID.y + i * GEAR_GRID.dy + 32, { color: PAL.copper, shadow: PAL.void }));
    });
    // Vipunen's staff, once he has been found asleep (the human's quest, after the eighth playtest).
    if (this.c.quests.includes('vipunen-found') && !this.c.quests.includes('vipunen-staff') && !this.c.words.includes('Deep')) {
      const br = rect(300, 330, 170, 22);
      ui.draw((g) => this.costRow(g, VIPUNEN_STAFF, br.x + br.w + 10, br.y + 6));
      if (ui.button('forge:staff', br, "Forge Vipunen's staff", { disabled: !canForgeStaff(this.c), tooltip: 'An iron staff to wake Antero Vipunen in his barrow. Take it there before the sixth moon ends.' })) {
        forgeStaff(this.c);
        playLog.event('quest', { step: 'vipunen-staff', left: { ...this.c.home } });
        this.sfx.fragment();
      }
    } else if (this.c.quests.includes('vipunen-staff') && !this.c.words.includes('Deep'))
      ui.draw((g) => g.text("Vipunen's staff is ready. Take it to his barrow.", 300, 336, { color: PAL.gold, shadow: PAL.void }));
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
      const tip = next.locked ? `Level ${next.level}: ${next.text} Needs the bigger forge (Smithy level ${GEAR_TOP_SMITHY}, raised in the longhouse).` : `Level ${next.level}: ${next.text}`;
      if (ui.button(`upgrade:${gear.id}`, rect(x + w - 58, y + h - 20, 52, 15), 'Upgrade', { disabled: !canUpgrade(c, gear.id), tooltip: tip })) {
        upgradeGear(c, gear.id);
        playLog.event('gear.upgrade', { gear: gear.id, level: c.gear[gear.id], left: { ...c.home } });
        this.sfx.fragment();
      }
    }
  }

  /** For the automated playtest: build what can be afforded, upgrade gear, feed spare food, learn what can be learned. */
  autoSpend(): void {
    const c = this.c;
    for (const b of BUILDINGS) build(c, b.id);
    for (const g of GEAR) upgradeGear(c, g.id);
    while (c.home.food > 2 && feast(c, 'food') !== null);
    for (const t of TALENTS) learn(c, t.id);
  }

  /** For the automated playtest: what is open, and where the apprentice is. */
  get state(): { open: Panel | null; x: number; y: number; walking: boolean } {
    return { open: this.open, x: this.you.x, y: this.you.y, walking: !this.you.arrived };
  }

  /** For the automated playtest: close whatever is open. */
  leave(): void {
    if (this.open) this.close();
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `village:${this.c.seed}`);
    g.text(finale(this.c) ? 'Väinölä, the Last Night' : `Väinölä, the end of moon ${this.c.moon}`, 12, 8, { color: PAL.gold, shadow: PAL.void });
    const busy = this.open || this.speech;
    this.view.render(g, this.engine.assets, VX, VY, this.c.buildings, this.you, busy ? null : this.hover, busy ? new Set() : this.marks());
  }
}
