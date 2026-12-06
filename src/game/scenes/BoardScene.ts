import { Camera } from '../../engine/camera';
import { FogGrid, FogState } from '../../engine/fog';
import type { Gfx } from '../../engine/gfx';
import { pathTo, reachable, type GridPos, type Reachable } from '../../engine/grid';
import { LightLayer, type Light } from '../../engine/light';
import { pointInRect, rect, type Rect } from '../../engine/math';
import { Rng } from '../../engine/rng';
import { Scene } from '../../engine/scene';
import { buildTileAtlas, drawApprentice, drawIcon, drawSite, drawTile, TILE, type IconKind } from '../art';
import { CHALLENGERS, HIILLOS_BASE, WORDS, versesFromWords } from '../data/contest';
import { PAL } from '../palette';
import { sfx } from '../sfx';
import { autoPickVerses, type ChallengerDef, type ContestInput } from '../systems/battle';
import { besideLake, generateBoard, Terrain, TERRAIN_INFO, type BoardMap } from '../world/mapgen';
import { ContestScene } from './ContestScene';
import { TitleScene } from './TitleScene';

/**
 * PROTOTYPE of one moon's journey, built to exercise the engine (tilemap, fog of war, camera, pathfinding,
 * UI, lighting, audio). The real rules come in Phase 4; see docs/design/mechanics.md.
 */
const DAYS = 20;
const MOVE_POINTS = 2;
const MAX_WARMTH = 6;
const PACK_SIZE = 8;
const SIGHT = 3;

type Resource = 'wood' | 'food' | 'iron';
type Pack = Record<Resource, number>;

interface Message {
  text: string;
  color: string;
  age: number;
}

export class BoardScene extends Scene {
  readonly name = 'Board';
  private map!: BoardMap;
  private fog!: FogGrid;
  private cam!: Camera;
  private atlas!: HTMLCanvasElement;
  private light!: LightLayer;
  private rng!: Rng;
  private challenger!: ChallengerDef;

  private pos: GridPos = { x: 0, y: 0 };
  private tokenX = 0;
  private tokenY = 0;
  private day = 1;
  private moveLeft = MOVE_POINTS;
  private warmth = MAX_WARMTH;
  private pack: Pack = { wood: 0, food: 0, iron: 0 };
  private bank: Pack = { wood: 1, food: 2, iron: 0 };
  private words = new Set<string>();
  private fragments = 0;
  private camps = new Set<number>();
  private reach: Reachable = { cost: new Map(), prev: new Map() };
  private walking: GridPos[] = [];
  private walkTimer = 0;
  private messages: Message[] = [];
  private time = 0;
  private freeCam = false;
  private moonOver = false;
  private contestInput: ContestInput | null = null;
  private hover: GridPos | null = null;

  constructor(private readonly seed: string) {
    super();
  }

  override enter(): void {
    this.map = generateBoard(this.seed);
    this.fog = new FogGrid(this.map.width, this.map.height);
    this.cam = new Camera(this.engine.width, this.engine.height, this.map.width * TILE, this.map.height * TILE);
    this.atlas = buildTileAtlas();
    this.light = new LightLayer(this.engine.width, this.engine.height);
    this.rng = new Rng(`journey:${this.seed}`);
    this.challenger = this.rng.pick(CHALLENGERS);
    this.pos = { ...this.map.village };
    this.tokenX = this.pos.x * TILE;
    this.tokenY = this.pos.y * TILE;
    this.fog.reveal(this.pos.x, this.pos.y, SIGHT + 1);
    this.cam.centerOn(this.tokenX + 8, this.tokenY + 8);
    this.computeReach();
    this.say(`Omen: ${this.challenger.name} will come when the moon ends.`, PAL.copper);
    this.say('Click a lit tile to move, then choose an action to end the day.', PAL.dim);
    const d = this.engine.debug;
    d.watch('seed', () => this.seed);
    d.watch('day', () => `${this.day}/${DAYS} pos ${this.pos.x},${this.pos.y}`);
    d.watch('challenger', () => `${this.challenger.id} (origin ${this.fragments}/3)`);
  }

  override exit(): void {
    for (const k of ['seed', 'day', 'challenger']) this.engine.debug.unwatch(k);
  }

  // ---------------------------------------------------------------- rules (prototype)

  private say(text: string, color: string = PAL.white): void {
    this.messages.push({ text, color, age: 0 });
    if (this.messages.length > 3) this.messages.shift();
  }

  private terrainAt(p: GridPos): Terrain {
    return this.map.terrain.get(p.x, p.y);
  }

  private get packCount(): number {
    return this.pack.wood + this.pack.food + this.pack.iron;
  }

  private computeReach(): void {
    this.reach = reachable(this.map.width, this.map.height, this.pos, this.moveLeft, (x, y) =>
      this.fog.isKnown(x, y) ? TERRAIN_INFO[this.map.terrain.get(x, y)].moveCost : Infinity,
    );
  }

  private siteHere() {
    return this.map.sites.find((s) => s.pos.x === this.pos.x && s.pos.y === this.pos.y);
  }

  private addToPack(r: Resource, n: number): number {
    const room = PACK_SIZE - this.packCount;
    const got = Math.min(room, n);
    this.pack[r] += got;
    if (got < n) this.say('Your pack is full.', PAL.amber);
    return got;
  }

  private bankPack(): void {
    if (this.packCount === 0) return;
    for (const r of ['wood', 'food', 'iron'] as Resource[]) {
      this.bank[r] += this.pack[r];
      this.pack[r] = 0;
    }
    this.say('You bring your pack home to Väinölä.', PAL.amber);
  }

  private arriveAt(p: GridPos): void {
    this.pos = p;
    this.fog.fadeVisible();
    this.fog.reveal(p.x, p.y, SIGHT);
    if (this.terrainAt(p) === Terrain.Village) {
      this.bankPack();
      this.warmth = MAX_WARMTH;
      this.fog.reveal(p.x, p.y, SIGHT + 1);
    }
  }

  private availableActions(): { id: string; label: string; tip: string; enabled: boolean; run: () => void }[] {
    const t = this.terrainAt(this.pos);
    const i = this.pos.y * this.map.width + this.pos.x;
    const stock = this.map.stock.get(this.pos.x, this.pos.y);
    const site = this.siteHere();
    const acts = [];
    if (t === Terrain.Forest || t === Terrain.Bog || t === Terrain.Field) {
      const res: Resource = t === Terrain.Forest ? 'wood' : t === Terrain.Bog ? 'iron' : 'food';
      acts.push({
        id: 'gather',
        label: 'Gather',
        tip: stock > 0 ? `Gather ${res} here (${stock} left on this tile).` : 'Nothing left to gather here.',
        enabled: stock > 0,
        run: () => {
          const got = this.addToPack(res, res === 'wood' ? 2 : 1);
          if (got > 0) {
            this.map.stock.set(this.pos.x, this.pos.y, stock - 1);
            this.say(`You gather ${got} ${res}.`, PAL.green);
            sfx.gather(this.engine.audio);
          }
        },
      });
    }
    if (besideLake(this.map, this.pos.x, this.pos.y)) {
      acts.push({
        id: 'fish',
        label: 'Fish',
        tip: 'Cut a hole in the ice and fish. Roll a die: 3 or more catches two fish.',
        enabled: true,
        run: () => {
          const roll = this.rng.int(1, 6);
          const got = this.addToPack('food', roll >= 3 ? 2 : 1);
          this.say(`Rolled ${roll}: you catch ${got} fish.`, PAL.green);
          sfx.gather(this.engine.audio);
        },
      });
    }
    if (site && !site.searched) {
      acts.push({
        id: 'search',
        label: 'Search',
        tip: 'Listen for lost words. Roll 2 dice: 8+ may reveal an origin fragment, 5+ finds a word.',
        enabled: true,
        run: () => this.search(),
      });
    }
    if (t === Terrain.Hill) {
      acts.push({ id: 'scout', label: 'Scout', tip: 'Look out over the land from the hilltop.', enabled: true, run: () => {
        this.fog.reveal(this.pos.x, this.pos.y, SIGHT + 4);
        this.say('From the hilltop you see far across the snow.', PAL.ice);
      } });
    }
    if (t !== Terrain.Village) {
      acts.push({
        id: 'camp',
        label: 'Camp',
        tip: 'Burn 1 wood from your pack: +3 warmth. The camp stays as a warm place.',
        enabled: this.pack.wood > 0 && !this.camps.has(i),
        run: () => {
          this.pack.wood--;
          this.camps.add(i);
          this.warmth = Math.min(MAX_WARMTH, this.warmth + 3);
          this.say('You make camp. The fire pushes the cold back.', PAL.amber);
        },
      });
    }
    acts.push({ id: 'rest', label: 'End day', tip: 'End the day without acting.', enabled: true, run: () => {} });
    return acts;
  }

  private search(): void {
    const site = this.siteHere()!;
    site.searched = true;
    const [a, b] = this.rng.dice(2, 6) as [number, number];
    const roll = a + b;
    const unknown = WORDS.filter((w) => !this.words.has(w));
    if (roll >= 8 && this.fragments < 3) {
      this.fragments++;
      this.say(`Rolled ${roll}: a fragment of the origin of ${this.challenger.name}! (${this.fragments}/3)`, PAL.gold);
      sfx.word(this.engine.audio);
    } else if (roll >= 5 && unknown.length > 0) {
      const w = this.rng.pick(unknown);
      this.words.add(w);
      const verses = versesFromWords(this.words).filter((v) => v.words.includes(w));
      this.say(`Rolled ${roll}: you learn the word "${w}".${verses.length ? ` New verse: ${verses.map((v) => v.name).join(', ')}` : ''}`, PAL.gold);
      sfx.word(this.engine.audio);
    } else {
      this.say(`Rolled ${roll}: the ${site.kind} is silent.`, PAL.dim);
    }
  }

  private endDay(): void {
    const onCamp = this.camps.has(this.pos.y * this.map.width + this.pos.x);
    if (this.terrainAt(this.pos) !== Terrain.Village && !onCamp) {
      this.warmth--;
      if (this.warmth <= 0) {
        this.warmth = 1;
        const held = (['wood', 'food', 'iron'] as Resource[]).filter((r) => this.pack[r] > 0);
        if (held.length > 0) {
          const lost = this.rng.pick(held);
          this.pack[lost]--;
          this.say(`Frostbite! Numb hands drop 1 ${lost}.`, PAL.red);
        } else this.say('Frostbite! You stagger on.', PAL.red);
      }
    }
    this.day++;
    this.moveLeft = MOVE_POINTS;
    if (this.day > DAYS) this.endMoon();
    else this.computeReach();
  }

  private endMoon(): void {
    this.moonOver = true;
    this.day = DAYS;
    if (this.terrainAt(this.pos) !== Terrain.Village && this.packCount > 0) {
      for (const r of ['wood', 'food', 'iron'] as Resource[]) this.pack[r] = Math.ceil(this.pack[r] / 2);
      this.say('The moon ends far from home. The spirits carry you back, but half your pack is lost.', PAL.red);
    }
    this.bankPack();
    const champion = {
      ...HIILLOS_BASE,
      vitality: HIILLOS_BASE.vitality + this.bank.food * 6,
      attack: HIILLOS_BASE.attack + this.bank.iron * 2,
      armor: HIILLOS_BASE.armor + Math.floor(this.bank.iron / 2),
      breathRegen: HIILLOS_BASE.breathRegen + Math.min(1, this.bank.wood * 0.1),
    };
    this.contestInput = {
      loadout: { champion, verses: autoPickVerses(versesFromWords(this.words), this.challenger, 4) },
      challenger: this.challenger,
      originFragments: this.fragments,
    };
  }

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    const { input, ui, scenes, audio } = this.engine;
    this.time += dt;
    for (const m of this.messages) m.age += dt;

    // Walking along the chosen path, one tile at a time.
    if (this.walking.length > 0) {
      this.walkTimer += dt;
      if (this.walkTimer >= 0.14) {
        this.walkTimer = 0;
        this.arriveAt(this.walking.shift()!);
        sfx.step(audio);
        if (this.walking.length === 0) this.computeReach();
      }
    }
    // Smooth token movement towards its tile (frame-rate independent).
    const k = 1 - Math.exp(-20 * dt);
    this.tokenX += (this.pos.x * TILE - this.tokenX) * k;
    this.tokenY += (this.pos.y * TILE - this.tokenY) * k;

    // Camera: arrow keys or WASD pan; C or the token moving re-centres.
    const pan = 160 * dt;
    const px = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    const py = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0);
    if (px !== 0 || py !== 0) {
      this.cam.x += px * pan;
      this.cam.y += py * pan;
      this.freeCam = true;
      this.cam.clampToWorld();
    }
    if (input.pressed('center') || this.walking.length > 0) this.freeCam = false;
    if (!this.freeCam) this.cam.follow(this.tokenX + 8, this.tokenY + 8, dt, 6);

    this.updateHud();
    if (this.moonOver) {
      this.updateMoonSummary();
      return;
    }

    // Hover and click on the map.
    const busy = this.walking.length > 0;
    this.hover = null;
    if (input.mouseInside && !ui.mouseOverUi) {
      const w = this.cam.screenToWorld(input.mouseX, input.mouseY);
      const p = { x: Math.floor(w.x / TILE), y: Math.floor(w.y / TILE) };
      if (this.map.terrain.inBounds(p.x, p.y)) {
        this.hover = p;
        ui.tooltip(this.describeTile(p), `tile:${p.x},${p.y}`, 0.5);
        const i = p.y * this.map.width + p.x;
        const cost = this.reach.cost.get(i);
        if (!busy && input.mousePressed(0) && cost !== undefined && cost > 0) {
          const path = pathTo(this.reach, this.map.width, p);
          if (path) {
            this.moveLeft -= cost;
            this.walking = path;
            this.walkTimer = 0.14;
          }
        }
      }
    }

    // Actions (the day's one action ends the day).
    const acts = this.availableActions();
    acts.forEach((a, n) => {
      const r = rect(3 + n * 53, 166, 50, 12);
      if (ui.button(`act:${a.id}`, r, a.label, { disabled: !a.enabled || busy, tooltip: a.tip, hotkey: a.id === 'rest' ? 'endDay' : undefined })) {
        sfx.click(audio);
        a.run();
        this.endDay();
      }
    });
    if (input.pressed('cancel')) scenes.reset(new TitleScene(this.seed));
  }

  private describeTile(p: GridPos): string {
    if (!this.fog.isKnown(p.x, p.y)) return 'Unknown. The dark hides it.';
    const t = this.map.terrain.get(p.x, p.y);
    const info = TERRAIN_INFO[t];
    const parts = [`${info.name}.`];
    if (Number.isFinite(info.moveCost)) parts.push(`Move cost ${info.moveCost}.`);
    else parts.push('Impassable.');
    const stock = this.map.stock.get(p.x, p.y);
    if (stock > 0) parts.push(`${stock} to gather.`);
    const site = this.map.sites.find((s) => s.pos.x === p.x && s.pos.y === p.y);
    if (site) parts.push(site.searched ? `A ${site.kind}, already searched.` : `A ${site.kind}: something whispers here.`);
    if (this.camps.has(p.y * this.map.width + p.x)) parts.push('Your camp.');
    return parts.join(' ');
  }

  private updateHud(): void {
    const { ui, input } = this.engine;
    ui.panel(rect(0, 0, 320, 14));
    const stat = (icon: IconKind, x: number, text: string, tip: string, w = 34) => {
      ui.draw((g) => {
        drawIcon(g, icon, x, 3);
        g.text(text, x + 10, 2, { color: PAL.white, shadow: PAL.void });
      });
      const area: Rect = rect(x, 0, w, 14);
      if (pointInRect(input.mouseX, input.mouseY, area)) ui.tooltip(tip, `hud:${icon}`, 0.2);
    };
    stat('day', 3, `Day ${this.day}/${DAYS}`, 'One move and one action each day. When the moon ends, the challenger comes.', 64);
    ui.draw((g) => drawIcon(g, 'warmth', 70, 3));
    ui.bar(rect(80, 3, 30, 8), this.warmth, MAX_WARMTH, this.warmth <= 2 ? PAL.red : PAL.amber);
    if (pointInRect(input.mouseX, input.mouseY, rect(70, 0, 42, 14))) ui.tooltip(`Warmth ${this.warmth}/${MAX_WARMTH}. Drops each day away from fire.`, 'hud:warmth', 0.2);
    stat('wood', 114, `${this.pack.wood}`, `Wood in pack (${this.bank.wood} at home). Burn it to make camp.`, 20);
    stat('food', 136, `${this.pack.food}`, `Food in pack (${this.bank.food} at home). Feeds Hiillos's vitality.`, 20);
    stat('iron', 158, `${this.pack.iron}`, `Bog iron in pack (${this.bank.iron} at home). Forged into Hiillos's weapon.`, 20);
    ui.draw((g) => g.text(`${this.packCount}/${PACK_SIZE}`, 180, 2, { color: PAL.dim, shadow: PAL.void }));
    stat('word', 204, `${this.words.size}`, this.words.size ? `Words: ${[...this.words].join(', ')}` : 'No words yet. Search lore sites.', 20);
    stat('origin', 226, `${this.fragments}/3`, `Origin of ${this.challenger.name}: ${this.fragments}/3 fragments. Weak to: ${this.challenger.weaknesses.join(', ')}.`, 30);
    ui.draw((g) => g.text(`Moves ${this.moveLeft}`, 317, 2, { color: this.moveLeft > 0 ? PAL.white : PAL.dim, align: 'right', shadow: PAL.void }));
    ui.panel(rect(0, 164, 320, 16));
    // Recent messages, fading out.
    ui.draw((g) => {
      const shown = this.messages.filter((m) => m.age < 7);
      shown.forEach((m, i) => {
        const y = 163 - (shown.length - i) * 11;
        g.withAlpha(Math.min(1, (7 - m.age) / 1.5), () => g.text(m.text, 4, y, { color: m.color, shadow: PAL.void }));
      });
    });
  }

  private updateMoonSummary(): void {
    const { ui, scenes, audio } = this.engine;
    const input = this.contestInput!;
    const c = input.loadout.champion;
    const r = rect(50, 34, 220, 112);
    ui.panel(r, { title: 'The moon ends' });
    const verses = input.loadout.verses.map((v) => v.name).join(', ') || 'none (no verses known)';
    const lines = [
      `${input.challenger.name} comes to the singing stone.`,
      `Hiillos: vitality ${c.vitality}, attack ${c.attack}, armour ${c.armor}`,
      `Verses: ${verses}`,
      `Origin fragments: ${input.originFragments}/3`,
    ];
    ui.draw((g) => {
      let y = r.y + 18;
      for (const l of lines) y += g.text(l, r.x + 8, y, { color: PAL.white, maxWidth: r.w - 16 }) + 3;
    });
    if (ui.button('face', rect(r.x + 55, r.y + r.h - 20, 110, 14), 'Face the challenger', { hotkey: 'confirm' })) {
      sfx.click(audio);
      scenes.push(new ContestScene(input, `${this.seed}:moon1`, () => scenes.reset(new TitleScene(this.seed))));
    }
  }

  // ---------------------------------------------------------------- render

  render(g: Gfx): void {
    g.clear(PAL.void);
    const cam = this.cam;
    const vis = cam.visibleTiles(TILE, this.map.width, this.map.height);
    g.pushOffset(cam.renderX, cam.renderY);
    for (let y = vis.y0; y <= vis.y1; y++)
      for (let x = vis.x0; x <= vis.x1; x++) {
        const fog = this.fog.get(x, y);
        if (fog === FogState.Unknown) continue;
        drawTile(g, this.atlas, this.map.terrain.get(x, y), x * TILE, y * TILE, x, y);
      }
    for (const s of this.map.sites) if (this.fog.isKnown(s.pos.x, s.pos.y)) drawSite(g, s.kind, s.pos.x * TILE, s.pos.y * TILE, s.searched, this.time);
    for (const i of this.camps) {
      const x = (i % this.map.width) * TILE;
      const y = Math.floor(i / this.map.width) * TILE;
      g.fillRect(x + 5, y + 12, 6, 2, PAL.bark);
      g.fillRect(x + 6, y + 9 + (Math.floor(this.time * 6) % 2), 4, 3, PAL.ember);
      g.fillRect(x + 7, y + 8, 2, 2, PAL.fire);
    }
    // Remembered-but-not-visible tiles are dimmed.
    for (let y = vis.y0; y <= vis.y1; y++)
      for (let x = vis.x0; x <= vis.x1; x++)
        if (this.fog.get(x, y) === FogState.Seen) g.withAlpha(0.5, () => g.fillRect(x * TILE, y * TILE, TILE, TILE, PAL.void));
    // Reachable tiles this day.
    if (!this.moonOver && this.walking.length === 0)
      for (const [i, cost] of this.reach.cost) {
        if (cost === 0) continue;
        const x = (i % this.map.width) * TILE;
        const y = Math.floor(i / this.map.width) * TILE;
        g.withAlpha(0.5 + 0.2 * Math.sin(this.time * 4), () => g.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2, PAL.amber));
      }
    if (this.hover && this.fog.isKnown(this.hover.x, this.hover.y)) g.strokeRect(this.hover.x * TILE, this.hover.y * TILE, TILE, TILE, PAL.white);
    drawApprentice(g, this.tokenX, this.tokenY - 2, this.time);
    g.popOffset();

    // Night: everything is dark except around fire and the apprentice's torch.
    const toScreen = (wx: number, wy: number) => cam.worldToScreen(wx, wy);
    const lights: Light[] = [];
    const tok = toScreen(this.tokenX + 11, this.tokenY + 4);
    lights.push({ x: tok.x, y: tok.y, radius: 38 + (Math.floor(this.time * 7) % 2), intensity: 0.9 });
    const v = toScreen(this.map.village.x * TILE + 8, this.map.village.y * TILE + 8);
    lights.push({ x: v.x, y: v.y, radius: 44, intensity: 0.85 });
    for (const i of this.camps) {
      const c = toScreen((i % this.map.width) * TILE + 8, Math.floor(i / this.map.width) * TILE + 10);
      lights.push({ x: c.x, y: c.y, radius: 26, intensity: 0.75 });
    }
    this.light.render(g, PAL.void, 0.62, lights);
  }
}
