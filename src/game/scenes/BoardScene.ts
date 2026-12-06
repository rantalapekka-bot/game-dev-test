import type { LoopHandle } from '../../engine/audio';
import { Camera } from '../../engine/camera';
import { FogState } from '../../engine/fog';
import type { Gfx } from '../../engine/gfx';
import { pathTo, reachable, type GridPos, type Reachable } from '../../engine/grid';
import { LightLayer, type Light } from '../../engine/light';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { bakeBoard, CELL, Dir, drawCampfire, drawCharacter, drawIcon, drawSite, type IconKey } from '../art';
import { CARDS, RESOURCES, versesFromWords } from '../data/cards';
import { startWind } from '../music';
import { journeySnap, playLog, texts } from '../playlog';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import {
  ACTION_COST,
  actions,
  canFish,
  doAction,
  endDay,
  JOURNEY,
  landmarks,
  moveTo,
  newJourney,
  nightOptions,
  reach,
  siteAt,
  stepCost,
  stockTotal,
  terrainAt,
  tileResource,
  type Journey,
  type JourneyMsg,
  type NightKind,
  type Tone,
} from '../systems/journey';
import { CAIRNS, Terrain, TERRAIN_INFO } from '../world/mapgen';
import { ForgeScene } from './ForgeScene';
import { TitleScene } from './TitleScene';

/** Screen layout (640x360): top bar, map on the left, the "today" panel on the right. */
const TOP = 24;
const SIDE_W = 180;
const SIDE_X = 640 - SIDE_W;
const MAP_W = SIDE_X;
const MAP_H = 360 - TOP;
const STEP_TIME = 0.13;
/** Opacity of the night overlay (docs/design/style.md: white snow needs more than v0.1's 0.62). */
const NIGHT = 0.92;

const TONE_COLOR: Record<Tone, string> = { info: PAL.dim, good: PAL.green, gold: PAL.gold, bad: PAL.red, omen: PAL.copper };

interface Message extends JourneyMsg {
  age: number;
}

/** The cheapest useful action on a tile, if any (for the "not enough stamina left" warning). */
function actionCostAt(j: Journey, p: GridPos): number | null {
  const costs: number[] = [];
  if (tileResource(j, p)) costs.push(ACTION_COST.gather);
  if (canFish(j, p)) costs.push(ACTION_COST.fish);
  const site = siteAt(j, p);
  if (site && !site.searched) costs.push(ACTION_COST.search);
  return costs.length ? Math.min(...costs) : null;
}

/** One moon's journey on the board. The rules are in systems/journey.ts; this scene shows them and takes clicks. */
export class BoardScene extends Scene {
  readonly name = 'Board';
  private j!: Journey;
  private cam!: Camera;
  private board!: HTMLCanvasElement;
  private light!: LightLayer;
  private sfx!: Sfx;
  private wind: LoopHandle | null = null;

  private reach: Reachable = { cost: new Map(), prev: new Map() };
  private tokenX = 0;
  private tokenY = 0;
  private facing: Dir = Dir.Down;
  private walking: GridPos[] = [];
  private walkTimer = 0;
  private messages: Message[] = [];
  private time = 0;
  private freeCam = false;
  private hover: GridPos | null = null;
  private hoverPath: GridPos[] | null = null;
  private hoverCost: number | null = null;
  private hoverReachable = false;
  private hoverKey = '';
  private banner = { text: '', age: 99 };

  constructor(
    private readonly seed: string,
    private readonly challengerId?: string,
  ) {
    super();
  }

  override enter(): void {
    const { journey, messages } = newJourney(this.seed, this.challengerId);
    this.j = journey;
    const m = journey.map;
    this.cam = new Camera(MAP_W, MAP_H, m.width * CELL, m.height * CELL);
    this.board = bakeBoard(m, this.engine.assets);
    this.light = new LightLayer(this.engine.width, this.engine.height);
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.tokenX = journey.pos.x * CELL;
    this.tokenY = journey.pos.y * CELL;
    this.cam.centerOn(this.tokenX + CELL / 2, this.tokenY + CELL / 2);
    this.say(messages);
    playLog.event('journey.start', {
      seed: this.seed,
      challenger: journey.challenger.id,
      village: [m.village.x, m.village.y],
      cairns: m.sites.filter((s) => s.kind === 'cairn').map((s) => [s.pos.x, s.pos.y]),
      ...journeySnap(journey),
    });
    this.say([{ text: 'Click a tile to walk there. Steps and actions cost stamina; end the day when you are done.', tone: 'info' }]);
    this.refresh();
    this.showBanner(`Day 1 of ${JOURNEY.days}`);
    this.engine.audio.playMusic(this.engine.assets.sound('musicBoard'), 2);
    this.wind = startWind(this.engine.audio);
    const d = this.engine.debug;
    d.watch('seed', () => this.seed);
    d.watch('day', () => `${this.j.day}/${JOURNEY.days} stamina ${this.j.stamina} pos ${this.j.pos.x},${this.j.pos.y}`);
    d.watch('challenger', () => `${this.j.challenger.id} (origin ${this.j.fragments}/${CAIRNS})`);
  }

  override exit(): void {
    this.wind?.stop(1);
    for (const k of ['seed', 'day', 'challenger']) this.engine.debug.unwatch(k);
  }

  /** For the automated playtest. */
  get journey(): Journey {
    return this.j;
  }

  /** For the automated playtest: end the day the best available way. */
  skipDay(): void {
    const opt = nightOptions(this.j).find((o) => o.enabled)!;
    this.endDayAs(opt.kind);
  }

  /** For the automated playtest: where a tile is on screen. */
  tileOnScreen(x: number, y: number): { x: number; y: number } {
    const s = this.cam.worldToScreen(x * CELL + CELL / 2, y * CELL + CELL / 2);
    return { x: Math.round(s.x), y: Math.round(s.y) + TOP };
  }

  private say(msgs: JourneyMsg[]): void {
    for (const m of msgs) {
      this.messages.push({ ...m, age: 0 });
      if (m.tone === 'gold') {
        if (m.text.includes('fragment')) this.sfx.fragment();
        else this.sfx.word();
      }
    }
    while (this.messages.length > 4) this.messages.shift();
  }

  private showBanner(text: string): void {
    this.banner = { text, age: 0 };
  }

  private refresh(): void {
    this.reach = reach(this.j);
    this.hoverKey = '';
  }

  private get busy(): boolean {
    return this.walking.length > 0;
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    const { input, scenes } = this.engine;
    const j = this.j;
    this.time += dt;
    this.banner.age += dt;
    for (const m of this.messages) m.age += dt;

    // Walk the chosen path one tile at a time.
    if (this.walking.length > 0) {
      this.walkTimer += dt;
      if (this.walkTimer >= STEP_TIME) {
        this.walkTimer -= STEP_TIME;
        this.walking.shift();
        this.sfx.step();
      }
    }
    const target = this.walking[0] ?? j.pos;
    const tx = target.x * CELL;
    const ty = target.y * CELL;
    const dx = tx - this.tokenX;
    const dy = ty - this.tokenY;
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? Dir.Right : Dir.Left) : dy > 0 ? Dir.Down : Dir.Up;
    const k = 1 - Math.exp(-22 * dt);
    this.tokenX = Math.abs(dx) < 0.5 ? tx : this.tokenX + dx * k;
    this.tokenY = Math.abs(dy) < 0.5 ? ty : this.tokenY + dy * k;

    // Camera: WASD or arrows look around; C or walking re-centres.
    const px = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    const py = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0);
    if (px !== 0 || py !== 0) {
      this.cam.x += px * 260 * dt;
      this.cam.y += py * 260 * dt;
      this.cam.clampToWorld();
      this.freeCam = true;
    }
    if (input.pressed('center') || this.walking.length > 0) this.freeCam = false;
    if (!this.freeCam) this.cam.follow(this.tokenX + CELL / 2, this.tokenY + CELL / 2, dt, 6);

    this.updateTopBar();
    if (j.moonOver) {
      this.updateMoonEnd();
      return;
    }
    this.updateSidePanel();
    this.updateMap();
    if (input.pressed('cancel')) {
      playLog.event('journey.abandon', journeySnap(this.j));
      scenes.reset(new TitleScene(this.seed));
    }
  }

  private updateMap(): void {
    const { input, ui } = this.engine;
    const j = this.j;
    this.hover = null;
    this.hoverPath = null;
    this.hoverReachable = false;
    if (!input.mouseInside || ui.mouseOverUi || input.mouseX >= MAP_W || input.mouseY < TOP) return;
    const w = this.cam.screenToWorld(input.mouseX, input.mouseY - TOP);
    const p = { x: Math.floor(w.x / CELL), y: Math.floor(w.y / CELL) };
    if (!j.map.terrain.inBounds(p.x, p.y)) return;
    this.hover = p;
    const i = p.y * j.map.width + p.x;
    const key = `${p.x},${p.y}:${j.stamina}:${j.pos.x},${j.pos.y}`;
    if (key !== this.hoverKey) {
      this.hoverKey = key;
      const cost = this.reach.cost.get(i);
      // Out of reach today: how much would it take?
      this.hoverCost =
        cost ?? reachable(j.map.width, j.map.height, j.pos, Infinity, (x, y) => stepCost(j, x, y)).cost.get(i) ?? null;
    }
    this.hoverReachable = this.reach.cost.has(i) && (this.hoverCost ?? 0) > 0;
    if (this.hoverReachable && !this.busy) this.hoverPath = pathTo(this.reach, j.map.width, p);
    ui.tooltip(this.describeTile(p), `tile:${p.x},${p.y}`, 0.35);
    if (!this.busy && input.mousePressed(0) && this.hoverReachable) {
      const from = [j.pos.x, j.pos.y];
      const before = j.stamina;
      const moved = moveTo(j, p, this.reach);
      if (moved) {
        playLog.event('move', { from, cost: before - j.stamina, steps: moved.path.length, msgs: texts(moved.messages), ...journeySnap(j) });
        this.walking = moved.path;
        this.walkTimer = STEP_TIME * 0.6;
        this.say(moved.messages);
        if (moved.messages.length) this.sfx.gather();
        this.refresh();
      }
    }
  }

  private endDayAs(kind: NightKind): void {
    const j = this.j;
    const day = j.day;
    const where = journeySnap(j);
    const msgs = endDay(j, kind);
    playLog.event('night', { kind, day, pos: where.pos, terrain: where.terrain, staminaLeft: where.stamina, msgs: texts(msgs), nextStamina: j.stamina });
    if (j.moonOver)
      playLog.event('moon.end', { home: { ...j.home }, pack: { ...j.pack }, words: [...j.words], fragments: j.fragments, camps: j.camps.size });
    this.say(msgs);
    this.showBanner(j.moonOver ? 'The moon ends' : `Day ${j.day} of ${JOURNEY.days}`);
    this.refresh();
  }

  private describeTile(p: GridPos): string {
    const j = this.j;
    if (!j.fog.isKnown(p.x, p.y)) {
      const mark = landmarks(j).some((l) => l.x === p.x && l.y === p.y);
      return mark ? 'A cairn the omen showed you. The origin lies here.' : 'Unknown. The dark hides it.';
    }
    const t = terrainAt(j, p);
    const info = TERRAIN_INFO[t];
    const parts = [`${info.name}.`];
    if (!Number.isFinite(info.moveCost)) parts.push("Can't be crossed.");
    else if (this.hoverCost !== null && (p.x !== j.pos.x || p.y !== j.pos.y)) {
      const left = j.stamina - this.hoverCost;
      parts.push(this.hoverReachable ? `Walk here: ${this.hoverCost} stamina, ${left} left.` : `Too far today: ${this.hoverCost} stamina (you have ${j.stamina}).`);
      const need = actionCostAt(j, p);
      if (this.hoverReachable && need !== null && left < need) parts.push(`Not enough left to act there today (needs ${need}).`);
    }
    const res = tileResource(j, p);
    if (res) parts.push(`Gather ${res.amount} ${res.resource}.`);
    if (canFish(j, p)) parts.push('Beside a lake: you can fish.');
    const site = siteAt(j, p);
    if (site) {
      const what = { runestone: 'A runestone: lost words.', grove: 'A sacred grove: honey and rest.', cairn: 'A cairn: a fragment of the origin.' }[site.kind];
      parts.push(site.searched ? `${what} (searched)` : what);
    }
    if (j.camps.has(p.y * j.map.width + p.x)) parts.push('Your camp.');
    if (t === Terrain.Village) parts.push('Home: your pack is safe here.');
    return parts.join(' ');
  }

  private updateTopBar(): void {
    const { ui, input, assets } = this.engine;
    const j = this.j;
    ui.block(rect(0, 0, 640, TOP));
    const preview = this.hoverReachable ? (this.hoverCost ?? 0) : 0;
    ui.draw((g) => {
      g.fillRect(0, 0, 640, TOP, PAL.night1);
      g.fillRect(0, TOP - 1, 640, 1, '#4a5590');
      drawIcon(g, assets, 'moon', 12, 12);
      g.text(`Day ${j.day} of ${JOURNEY.days}`, 24, 7, { color: PAL.white, shadow: PAL.void });
      for (let d = 1; d <= JOURNEY.days; d++) {
        const c = d < j.day ? PAL.night3 : d === j.day ? PAL.amber : '#3a4270';
        g.fillRect(104 + (d - 1) * 7, 9, 5, 7, c);
      }
      g.text('Stamina', 200, 7, { color: PAL.dim, shadow: PAL.void });
      for (let s = 0; s < JOURNEY.stamina; s++) {
        const filled = s < j.stamina;
        const spending = filled && s >= j.stamina - preview;
        const blink = Math.floor(this.time * 4) % 2 === 0;
        const fill = !filled ? PAL.night0 : spending ? (blink ? PAL.red : PAL.ember) : PAL.amber;
        g.rect({ x: 246 + s * 13, y: 6, w: 11, h: 11 }, fill, filled ? PAL.fire : '#3a4270');
      }
      g.text(`${j.stamina}`, 352, 7, { color: j.stamina > 0 ? PAL.white : PAL.red, shadow: PAL.void });
      g.text(j.challenger.name, 634, 2, { color: PAL.copper, align: 'right', shadow: PAL.void });
      g.text(`origin ${j.fragments}/${CAIRNS}`, 634, 12, { color: j.fragments ? PAL.gold : PAL.dim, align: 'right', shadow: PAL.void });
    });
    const at = (r: ReturnType<typeof rect>) => pointInRect(input.mouseX, input.mouseY, r);
    if (at(rect(0, 0, 190, TOP))) ui.tooltip(`The moon has ${JOURNEY.days} days. When it ends, ${j.challenger.name} comes, and Hiillos duels it with what you bring home.`, 'hud:day', 0.2);
    if (at(rect(196, 0, 170, TOP)))
      ui.tooltip(`Stamina for today. Walking costs 1 (snow, field) or 2 (forest, bog, hill) per tile; actions cost 1-3. A night in the cold leaves only ${JOURNEY.coldStamina} for tomorrow.`, 'hud:stamina', 0.2);
    if (at(rect(440, 0, 200, TOP)))
      ui.tooltip(
        `${j.challenger.description} Weak to ${j.challenger.weaknesses.join(' and ')}.${j.challenger.resists.length ? ` Resists ${j.challenger.resists.join(' and ')}.` : ''} Origin fragments from the marked cairns power the Song of Origin.`,
        'hud:foe',
        0.2,
      );
  }

  private updateSidePanel(): void {
    const { ui, assets, input } = this.engine;
    const j = this.j;
    const x = SIDE_X;
    ui.panel(rect(x, TOP, SIDE_W, 360 - TOP));
    let y = TOP + 6;
    const label = (text: string, color: string = PAL.gold) => {
      const yy = y;
      ui.draw((g) => g.text(text, x + 8, yy, { color, shadow: PAL.void }));
      y += 13;
    };

    // Where you stand and what you can do here.
    const here = TERRAIN_INFO[terrainAt(j, j.pos)].name;
    const site = siteAt(j, j.pos);
    label(site ? `${here}, ${site.kind}${site.searched ? ' (searched)' : ''}` : here, PAL.white);
    y += 2;
    const acts = actions(j);
    if (acts.length === 0) label('Nothing to do here.', PAL.dim);
    for (const a of acts) {
      if (ui.button(`act:${a.id}`, rect(x + 8, y, SIDE_W - 16, 18), `${a.label} (${a.cost})`, { disabled: !a.enabled || this.busy, tooltip: a.tip })) {
        const msgs = doAction(j, a.id);
        playLog.event('action', { id: a.id, cost: a.cost, msgs: texts(msgs), ...journeySnap(j) });
        this.say(msgs);
        if (a.id === 'gather' || a.id === 'fish') this.sfx.gather();
        else if (a.id !== 'search') this.sfx.click();
        this.refresh();
      }
      y += 21;
    }

    // Ending the day.
    y += 4;
    label('End the day', PAL.dim);
    for (const o of nightOptions(j)) {
      const hotkey = o.kind === 'home' || o.kind === 'camp' ? 'endDay' : undefined;
      if (ui.button(`night:${o.kind}`, rect(x + 8, y, SIDE_W - 16, 18), o.label, { disabled: !o.enabled || this.busy, tooltip: o.tip, hotkey })) {
        if (o.kind === 'camp') this.sfx.camp();
        else this.sfx.click();
        this.endDayAs(o.kind);
      }
      y += 21;
    }

    // Pack and home.
    y += 6;
    const resRow = (stock: Record<string, number>, yy: number) => {
      ui.draw((g) => {
        RESOURCES.forEach((r, i) => {
          const cx = x + 18 + i * 42;
          g.withAlpha(stock[r]! > 0 ? 1 : 0.4, () => drawIcon(g, assets, r as IconKey, cx, yy + 6));
          g.text(`${stock[r]}`, cx + 11, yy + 1, { color: stock[r]! > 0 ? PAL.white : PAL.dim, shadow: PAL.void });
        });
      });
    };
    const packTop = y;
    label(`Pack ${stockTotal(j.pack)}/${JOURNEY.packSize}`);
    resRow(j.pack, y);
    y += 18;
    label('Home (safe)');
    resRow(j.home, y);
    y += 22;
    if (pointInRect(input.mouseX, input.mouseY, rect(x, packTop, SIDE_W, y - packTop)))
      ui.tooltip("At the end of the moon the village crafts Hiillos's cards from what is home. Walk home to store your pack; if the moon ends while you're away, half the pack is lost.", 'side:pack', 0.3);

    // Words and verses.
    label(`Words ${j.words.length}`);
    const verses = versesFromWords(j.words).map((v) => CARDS[v.card]!.name);
    const text = j.words.length ? j.words.join(', ') + (verses.length ? `. Verses: ${verses.join(', ')}.` : '.') : 'Read runestones to learn lost words. Two words make a verse.';
    const yy = y;
    ui.draw((g) => g.text(text, x + 8, yy, { color: j.words.length ? PAL.white : PAL.dim, maxWidth: SIDE_W - 16, shadow: PAL.void }));
  }

  private updateMoonEnd(): void {
    const { ui, scenes } = this.engine;
    const j = this.j;
    const r = rect(150, 90, 340, 170);
    ui.panel(r, { title: 'The moon ends' });
    const lines = [
      `${j.challenger.name} comes to the singing stone at Väinölä.`,
      `Home: ${RESOURCES.map((res) => `${j.home[res]} ${res}`).join(', ')}.`,
      `Words: ${j.words.length ? j.words.join(', ') : 'none'}.`,
      `Origin fragments: ${j.fragments}/${CAIRNS}.`,
      "Tonight the village works your haul into Hiillos's cards.",
    ];
    ui.draw((g) => {
      let y = r.y + 22;
      for (const l of lines) y += g.text(l, r.x + 12, y, { color: PAL.white, maxWidth: r.w - 24, shadow: PAL.void }) + 4;
    });
    if (ui.button('forge', rect(r.x + 90, r.y + r.h - 28, 160, 20), 'To the workshop', { hotkey: 'confirm' })) {
      this.sfx.click();
      scenes.replace(new ForgeScene(j));
    }
  }

  // ---------------------------------------------------------------- render

  render(g: Gfx): void {
    const { assets } = this.engine;
    const j = this.j;
    const m = j.map;
    const cam = this.cam;
    g.clear(PAL.void);
    const vis = cam.visibleTiles(CELL, m.width, m.height);
    g.pushOffset(cam.renderX, cam.renderY - TOP);

    // Terrain (baked once), then the things that change.
    const sx = Math.max(0, Math.floor(cam.renderX));
    const sy = Math.max(0, Math.floor(cam.renderY));
    const sw = Math.min(MAP_W + CELL, this.board.width - sx);
    const sh = Math.min(MAP_H + CELL, this.board.height - sy);
    if (sw > 0 && sh > 0) g.image(this.board, sx, sy, sw, sh, sx, sy);
    for (const s of m.sites) if (j.fog.isKnown(s.pos.x, s.pos.y)) drawSite(g, assets, s.kind, s.pos.x * CELL, s.pos.y * CELL, s.searched);
    for (const i of j.camps) drawCampfire(g, (i % m.width) * CELL, Math.floor(i / m.width) * CELL, this.time);

    // What can be gathered where (today's reach and the hovered tile; the tooltip covers the rest).
    for (let y = vis.y0; y <= vis.y1; y++)
      for (let x = vis.x0; x <= vis.x1; x++) {
        if (!j.fog.isKnown(x, y)) continue;
        const hovered = this.hover?.x === x && this.hover.y === y;
        if (!hovered && !this.reach.cost.has(y * m.width + x)) continue;
        const res = tileResource(j, { x, y });
        if (!res) continue;
        const bx = x * CELL + 14;
        const by = y * CELL + 20;
        g.withAlpha(0.8, () => g.fillRect(bx, by, 17, 11, PAL.void));
        drawIcon(g, assets, res.resource, bx + 5, by + 5, 10);
        g.text(`${res.amount}`, bx + 11, by + 1, { color: PAL.white });
      }

    // Today's reach and the hovered path.
    if (!this.busy && !j.moonOver) {
      for (const [i, cost] of this.reach.cost) {
        if (cost === 0) continue;
        g.withAlpha(0.3 + 0.12 * Math.sin(this.time * 3), () => g.strokeRect((i % m.width) * CELL + 1, Math.floor(i / m.width) * CELL + 1, CELL - 2, CELL - 2, PAL.amber));
      }
      if (this.hoverPath) for (const p of this.hoverPath) {
        g.fillRect(p.x * CELL + 13, p.y * CELL + 13, 6, 6, PAL.void);
        g.fillRect(p.x * CELL + 14, p.y * CELL + 14, 4, 4, PAL.fire);
      }
    }
    if (this.hover && j.fog.isKnown(this.hover.x, this.hover.y)) g.strokeRect(this.hover.x * CELL, this.hover.y * CELL, CELL, CELL, this.hoverReachable ? PAL.white : PAL.dim);

    // The apprentice.
    const moving = this.busy || this.tokenX !== j.pos.x * CELL || this.tokenY !== j.pos.y * CELL;
    drawCharacter(g, assets.image('apprentice'), this.tokenX + 8, this.tokenY + 8, this.facing, { walkFrame: moving ? Math.floor(this.time * 8) : 0 });

    // Fog: unknown is black, remembered-but-not-seen is dimmed.
    for (let y = vis.y0; y <= vis.y1; y++)
      for (let x = vis.x0; x <= vis.x1; x++) {
        const f = j.fog.get(x, y);
        if (f === FogState.Unknown) g.fillRect(x * CELL, y * CELL, CELL, CELL, PAL.void);
        else if (f === FogState.Seen) g.withAlpha(0.45, () => g.fillRect(x * CELL, y * CELL, CELL, CELL, PAL.void));
      }
    g.popOffset();

    // Night: dark except near fire and the apprentice's torch.
    const scr = (wx: number, wy: number) => {
      const s = cam.worldToScreen(wx, wy);
      return { x: s.x, y: s.y + TOP };
    };
    const lights: Light[] = [];
    const tok = scr(this.tokenX + 16, this.tokenY + 14);
    lights.push({ x: tok.x, y: tok.y, radius: 62 + (Math.floor(this.time * 7) % 2) * 2, intensity: 0.95 });
    const v = scr(m.village.x * CELL + 16, m.village.y * CELL + 12);
    lights.push({ x: v.x, y: v.y, radius: 72, intensity: 0.9 });
    for (const i of j.camps) {
      const c = scr((i % m.width) * CELL + 16, Math.floor(i / m.width) * CELL + 20);
      lights.push({ x: c.x, y: c.y, radius: 50, intensity: 0.85 });
    }
    this.light.render(g, PAL.night, NIGHT, lights);

    // Landmarks shine through the dark: the cairns the omen showed.
    g.pushOffset(cam.renderX, cam.renderY - TOP);
    for (const s of m.sites) {
      if (s.kind !== 'cairn' || s.searched) continue;
      const cx = s.pos.x * CELL + 15;
      const cy = s.pos.y * CELL + 8 + Math.round(Math.sin(this.time * 3) * 2);
      g.fillRect(cx - 1, cy - 5, 3, 11, PAL.gold);
      g.fillRect(cx - 5, cy - 1, 11, 3, PAL.gold);
      g.fillRect(cx - 2, cy - 2, 5, 5, PAL.gold);
      g.pixel(cx, cy, PAL.white);
    }
    g.popOffset();

    // Messages over the bottom of the map.
    const shown = this.messages.filter((msg) => msg.age < 10);
    let y = 356;
    for (let i = shown.length - 1; i >= 0; i--) {
      const msg = shown[i]!;
      y -= g.font.metrics.blockHeight(g.font.wrap(msg.text, MAP_W - 16).length) + 3;
      g.withAlpha(Math.min(1, (10 - msg.age) / 1.5), () => g.text(msg.text, 8, y, { color: TONE_COLOR[msg.tone], maxWidth: MAP_W - 16, shadow: PAL.void }));
    }

    // Day banner.
    if (this.banner.age < 1.8) {
      const a = Math.max(0, Math.min(1, this.banner.age * 4, (1.8 - this.banner.age) * 2));
      g.withAlpha(a, () => g.text(this.banner.text, MAP_W / 2, TOP + 36, { color: PAL.gold, align: 'center', scale: 2, shadow: PAL.void }));
    }
  }
}
