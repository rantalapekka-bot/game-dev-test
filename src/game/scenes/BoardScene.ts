import type { LoopHandle } from '../../engine/audio';
import { Camera } from '../../engine/camera';
import { FogState } from '../../engine/fog';
import type { Gfx } from '../../engine/gfx';
import type { GridPos } from '../../engine/grid';
import { LightLayer, type Light } from '../../engine/light';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import { arrowColumn, CELL, COMBAT_SPRITES, Dir, drawApprenticeAttack, drawBonfire, drawCharacter, drawIcon, drawVillageBuildings, SLASH_AHEAD, type IconKey } from '../art';
import { bakeLand, drawBear, drawEaglePath, drawEagleShadow, drawLandSite, drawNakki, drawRipples } from '../landArt';
import { CARDS, LEGENDARY_WORDS, resourcesShown, VERSES, versesFromWords } from '../data/cards';
import { gearById } from '../data/gear';
import { PROLOGUE_END, SPEAKERS } from '../data/story';
import { boardTrack, startWind } from '../music';
import { journeySnap, playLog, texts } from '../playlog';
import { PAL } from '../palette';
import { Sfx, type WorkSound } from '../sfx';
import {
  canOffer,
  canSwing,
  canWave,
  COMBAT,
  hittable,
  offer,
  offerTarget,
  setShield,
  swing,
  swingDamage,
  THREATS,
  tick,
  waveTorch,
  type ExploreEvent,
  type Threat,
  type ThreatKind,
} from '../systems/explore';
import {
  actions,
  atHome,
  bonfireSpot,
  BRAND,
  campCost,
  campShortfall,
  canFish,
  DRAIN,
  endDay,
  JOURNEY,
  daysIn,
  landmarks,
  lightBonfire,
  newJourney,
  nightOptions,
  nearestGoal,
  passable,
  prologueForest,
  routeTo,
  siteAt,
  startAction,
  startPrologue,
  stockTotal,
  terrainAt,
  tileResource,
  type Journey,
  type JourneyMsg,
  type NightKind,
  type Tone,
} from '../systems/journey';
import { actOf, challengerOf, firstTime, learnSongs, moonSetup, type Campaign } from '../systems/campaign';
import { CAIRNS, homeName, MARKED_SITES, siteGone, Terrain, terrainName } from '../world/mapgen';
import { TitleScene } from './TitleScene';
import { saveCampaign } from '../save';
import { RESOURCE_TIPS, updatePlans } from './plans';
import { drawStory, storyLayout } from './storyBox';
import { SETTINGS_PANEL, updateSettingsPanel } from './settingsPanel';
import { lore, recordLegend, recordLore, recordTale } from '../lore';
import { foeKnowledge, knowledgeText } from '../systems/duel';
import { LoreScene } from './LoreScene';
import { VillageScene } from './VillageScene';

/** Screen layout (640x360): top bar, map on the left, the "here and now" panel on the right. */
const TOP = 24;
const SIDE_W = 180;
const SIDE_X = 640 - SIDE_W;
const MAP_W = SIDE_X;
const MAP_H = 360 - TOP;
/** Opacity of the night overlay. The second playtest asked for a real night. */
const NIGHT = 0.92;
const STEP_SOUND = 0.32;
/** Seconds between the sounds of work while a timed action runs (Sfx.work). */
const WORK_SOUND = 0.75;

const TONE_COLOR: Record<Tone, string> = { info: PAL.dim, good: PAL.green, gold: PAL.gold, bad: PAL.red, omen: PAL.copper, story: PAL.white };

interface Message extends JourneyMsg {
  age: number;
}

/** What each foe is called in messages and tooltips. */
const FOE_NAMES: Record<ThreatKind, string> = {
  wolf: 'The wolf',
  wisp: 'The wisp',
  nakki: 'The näkki',
  eagle: 'The eagle',
  bear: 'The bear',
  para: 'The para',
  archer: 'The bone archer',
  sorcerer: 'The sorcerer',
};

/** The sprite (art.ts COMBAT_SPRITES) of each new foe. */
const FOE_SPRITE: Partial<Record<ThreatKind, string>> = { para: 'para', archer: 'boneArcher', sorcerer: 'sorcerer' };

/** The four-way facing (for the sprites) of a direction. */
const dirOf = (x: number, y: number): Dir => (Math.abs(x) > Math.abs(y) ? (x > 0 ? Dir.Right : Dir.Left) : y > 0 ? Dir.Down : Dir.Up);

/** How long the swing's pose and slash show (seconds). */
const SLASH_TIME = 0.25;
/** The violet of a sorcerer's chant (not in the palette, which has no violet). */
const CHANT = '#a77bd8';

/**
 * One moon's journey, explored in real time. The rules are in systems/journey.ts and systems/explore.ts; this scene
 * reads the keys and the mouse, steps the rules, and shows the result.
 */
export class BoardScene extends Scene {
  readonly name = 'Board';
  private j!: Journey;
  private cam!: Camera;
  /** Verses known, to spot the first new one. */
  private versesKnown = 0;
  /** Origin fragments found, to play the fragment sound. */
  private fragmentsSeen = 0;
  /** The scouting arrow as last drawn (screen pixels), for the automated playtest. */
  arrow: { x: number; y: number; ux: number; uy: number; target: { x: number; y: number } } | null = null;
  private board!: HTMLCanvasElement;
  private light!: LightLayer;
  private sfx!: Sfx;
  private wind: LoopHandle | null = null;

  private facing: Dir = Dir.Down;
  private moving = false;
  private stepTimer = 0;
  private workTimer = 0;
  /** The camp box (R away from home): what camping costs and the ways to sleep, or what the pack lacks. */
  private campOpen = false;
  private messages: Message[] = [];
  private time = 0;
  private hover: GridPos | null = null;
  private banner = { text: '', age: 99 };
  private paused = false;
  /** The plans panel (P): building costs, recipes and verses, over the map. The world waits while it's open. */
  plansOpen = false;
  private hurt = 0;
  /** How the apprentice is being moved, for the play log: keys, a click route, or standing. */
  private how: 'keys' | 'click' | 'still' = 'still';
  private warmingFrom: 'home' | 'fire' | null = null;
  /** Prologue: the forest the elders point to, the next hint to give, and whether the bonfire has been lit. */
  private target: GridPos | null = null;
  private hint: 'walk' | 'gather' | 'home' | 'done' = 'walk';
  private tilesWalked = 0;
  private litAt = -1;
  /** The prologue's closing pages (Väinämöinen and the elder) have been queued. */
  private endTold = false;
  /** Story and tutorial texts waiting to be read; the world waits while one is open. */
  private stories: JourneyMsg[] = [];
  private storyOpened = 0;
  /** For the automated playtest: close story boxes at once. */
  autoStory = false;
  /** Keys held when an action began don't cancel it; only a fresh press does. */
  private holdKeys = false;
  private waveFx = 0;
  /** The last swing: its direction and how long ago (for the pose and the slash). */
  private slash = { dx: 0, dy: 1, age: 99 };
  /** Damage numbers rising from struck foes (world pixels). */
  private numbers: { x: number; y: number; text: string; color: string; age: number }[] = [];
  /** Foes just struck flash for a moment. */
  private flashes = new Map<Threat, number>();
  /** A short screen shake after being hit. */
  private shake = 0;
  /** The Shield button raises the shield until clicked again (the keys raise it while held). */
  private shieldLatch = false;

  constructor(
    private readonly campaign: Campaign,
    /** Play the prologue: the night falls, and the village needs wood for its bonfire. */
    private readonly prologue = false,
    /** Story to tell before the moon's omen (how the last duel went). */
    private readonly intro: string[] = [],
  ) {
    super();
  }

  private get seed(): string {
    return this.campaign.seed;
  }

  override enter(): void {
    const c = this.campaign;
    // Autosave as the moon begins: Continue on the title replays this moon from its start.
    if (!this.prologue) saveCampaign(c);
    // The prologue stands apart from the campaign: its wood goes to the bonfire, not the storehouse.
    const { journey, messages } = this.prologue ? newJourney(this.seed, challengerOf(c).id) : newJourney(this.seed, challengerOf(c).id, moonSetup(c, lore.legends));
    this.j = journey;
    if (!this.prologue) {
      recordLore({ challenger: journey.challenger.id, fragments: 0, embers: journey.origin });
      recordTale('long-night'); // told in the prologue, which every campaign begins with
    }
    this.versesKnown = versesFromWords(journey.words).length;
    const m = journey.map;
    this.cam = new Camera(MAP_W, MAP_H, m.width * CELL, m.height * CELL);
    this.board = bakeLand(m, this.engine.assets);
    this.light = new LightLayer(this.engine.width, this.engine.height);
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.cam.centerOn(journey.at.x * CELL, journey.at.y * CELL);
    if (this.prologue) {
      this.say(startPrologue(journey));
      this.target = prologueForest(journey);
      playLog.event('prologue.start', { seed: this.seed, forest: this.target && [this.target.x, this.target.y] });
    } else this.say([...this.intro.map((text) => ({ text, tone: 'story' as const })), ...messages]);
    const sites = (k: string) => m.sites.filter((s) => s.kind === k).map((s) => [s.pos.x, s.pos.y]);
    playLog.event('journey.start', {
      seed: this.seed,
      moon: journey.moon,
      land: m.land,
      challenger: journey.challenger.id,
      buildings: { ...c.buildings },
      hiillos: { xp: c.hiillos.xp, talents: [...c.hiillos.talents] },
      village: [m.village.x, m.village.y],
      cairns: sites('cairn'),
      fires: sites('fire'),
      saunas: sites('sauna'),
      embers: sites('ember'),
      // Act III's sites (the fells only).
      shard: sites('shard'),
      forge: sites('forge'),
      ukko: sites('ukko'),
      oldforge: sites('oldforge'),
      carving: sites('carving'),
      finds: sites('find'),
      origin: [...c.origin],
      threats: journey.threats.map((t) => ({ kind: t.kind, home: [Math.floor(t.home.x), Math.floor(t.home.y)] })),
      ...journeySnap(journey),
    });
    if (this.prologue) {
      this.say([{ text: 'Walk with WASD or the arrow keys, or click where you want to go.', tone: 'story' }]);
      this.showBanner('The Long Night');
    } else {
      if (journey.moon === 1)
        this.say([
          {
            text: 'Walk with WASD or the arrows, or click where to go. E acts where you stand, R sleeps. Space (or a right click) swings your axe, Shift raises your shield, and F waves your torch. The cold drains your warmth outside the village. Your pack is only safe once you rest at home, and resting ends the day.',
            tone: 'story',
          },
          {
            text: `Only some forests, bogs and fields hold anything worth taking; a mark shows how much each holds. Your pack holds ${journey.packSize}. At the moon's end, what you bring home builds up Väinölä, feeds Hiillos and becomes his cards.`,
            tone: 'story',
          },
        ]);
      this.showBanner(journey.moon === 1 ? `Day 1 of ${daysIn(journey.moon)}` : journey.moon === 4 ? 'Act II: Words of the Deep' : journey.moon === 7 ? 'Act III: The Fells of Pohjola' : `Moon ${journey.moon}`);
    }
    this.engine.music.play(this.prologue ? 'mystical' : boardTrack(this.j.moon), 2);
    this.wind = startWind(this.engine.audio);
    const d = this.engine.debug;
    d.watch('seed', () => this.seed);
    d.watch('day', () => `${this.j.day}/${daysIn(this.j.moon)} warmth ${this.j.warmth.toFixed(1)} at ${this.j.at.x.toFixed(2)},${this.j.at.y.toFixed(2)}`);
    d.watch('challenger', () => `${this.j.challenger.id} (origin ${this.j.fragments}/${CAIRNS})`);
    d.watch('threats', () => this.j.threats.map((t) => `${t.kind[1]}:${t.state[0]}`).join(' '));
  }

  override exit(): void {
    this.wind?.stop(1);
    for (const k of ['seed', 'day', 'challenger', 'threats']) this.engine.debug.unwatch(k);
  }

  /** For the automated playtest. */
  get journey(): Journey {
    return this.j;
  }

  /** For the automated playtest: sleep where you stand. */
  skipDay(): void {
    // Camping costs a little from the pack: the playtest brings it, rather than walking home.
    if (!nightOptions(this.j).some((o) => o.enabled)) {
      this.j.pack.wood++;
      this.j.pack.food++;
    }
    this.sleep(this.firstNight());
  }

  /** For the automated playtest: walk to a tile as if it had been clicked. The prologue's forest is `prologueTarget`. */
  walkTo(x: number, y: number): boolean {
    this.j.route = routeTo(this.j, { x, y });
    this.how = 'click';
    return this.j.route !== null;
  }

  get prologueTarget(): GridPos | null {
    return this.target;
  }

  /** For the automated playtest: where a tile is on screen. */
  tileOnScreen(x: number, y: number): { x: number; y: number } {
    const s = this.cam.worldToScreen(x * CELL + CELL / 2, y * CELL + CELL / 2);
    return { x: Math.round(s.x), y: Math.round(s.y) + TOP };
  }

  /** Show messages: story and omen texts in a box to click away, the rest in the log at the bottom of the map. */
  private say(msgs: JourneyMsg[]): void {
    let joined: JourneyMsg | null = null;
    for (const m of msgs) {
      if (m.tale && !this.prologue) recordTale(m.tale);
      if (m.tone === 'story' || m.tone === 'omen') {
        // Texts that arrive together in the same voice share one box.
        const plain = (x: JourneyMsg) => !x.title && !x.speaker && !x.quote && !x.note;
        if (joined && joined.tone === m.tone && plain(joined) && plain(m)) joined.text += ` ${m.text}`;
        else {
          if (this.stories.length === 0) this.storyOpened = this.time;
          joined = { ...m };
          this.stories.push(joined);
        }
        continue;
      }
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

  // ---------------------------------------------------------------- update

  update(dt: number): void {
    const { input } = this.engine;
    const j = this.j;
    this.time += dt;
    this.banner.age += dt;
    this.hurt = Math.max(0, this.hurt - dt);
    for (const m of this.messages) m.age += dt;

    if (input.pressed('cancel') && this.plansOpen) this.togglePlans();
    else if (input.pressed('cancel') && this.campOpen) this.campOpen = false;
    else if (input.pressed('cancel') && !j.moonOver) {
      this.paused = !this.paused;
      playLog.event(this.paused ? 'pause' : 'resume');
    }
    if (input.pressed('plans') && !this.paused && !this.prologue && !j.moonOver && !this.stories.length) this.togglePlans();
    this.updateTopBar();
    if (this.paused) return this.updatePause();
    if (this.plansOpen) {
      this.updateSidePanel();
      return updatePlans(this.engine, this.campaign, j, rect(0, TOP, MAP_W, MAP_H));
    }
    if (this.stories.length) {
      this.updateSidePanel();
      return this.updateStory();
    }
    if (this.litAt >= 0) {
      this.updateSidePanel();
      return this.updatePrologueEnd();
    }
    if (j.moonOver) return this.updateMoonEnd();
    if (this.campOpen) {
      this.updateSidePanel();
      return this.updateCampBox();
    }

    this.updateSidePanel();
    this.updateMap();
    // Space is both act and axe: when the axe is pressed too, it swings rather than starting work.
    if (input.pressed('interact') && !input.pressed('attack')) {
      const a = actions(j).find((x) => x.enabled);
      if (a) this.begin(a.id);
    }
    this.handle(setShield(j, input.down('shield') || this.shieldLatch));
    if (input.pressed('attack')) this.attack();
    if (input.pressed('rest')) this.rest();
    if (input.pressed('wave')) this.wave();
    if (input.pressed('offer')) this.offerGift();
    this.waveFx = Math.max(0, this.waveFx - dt);
    this.slash.age += dt;
    this.shake = Math.max(0, this.shake - dt);
    for (const n of this.numbers) n.age += dt;
    this.numbers = this.numbers.filter((n) => n.age < 0.9);
    for (const [t, f] of this.flashes) {
      if (f - dt <= 0) this.flashes.delete(t);
      else this.flashes.set(t, f - dt);
    }

    // Move and step the world.
    let kx = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
    let ky = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0);
    if (this.holdKeys) {
      if (kx || ky) kx = ky = 0;
      else this.holdKeys = false;
    }
    const before = { ...j.at };
    if (kx || ky) this.how = 'keys';
    else if (!j.route) this.how = 'still';
    this.handle(tick(j, { x: kx, y: ky }, dt), true);
    const dx = j.at.x - before.x;
    const dy = j.at.y - before.y;
    this.moving = Math.hypot(dx, dy) > 0.2 * dt && !j.moonOver && j.fight.pt <= 0;
    // The rules keep the facing: the last move, a swing's aim, or the foe a raised shield turns to.
    this.facing = dirOf(j.fight.fx, j.fight.fy);
    if (this.moving) {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.sfx.step();
        this.stepTimer = STEP_SOUND;
      }
    }
    // The sound of the work while an action runs, from its first moment.
    if (j.busy) {
      this.workTimer -= dt;
      if (this.workTimer <= 0) {
        const kind = this.workSound();
        if (kind) this.sfx.work(kind);
        this.workTimer = kind === 'pour' ? WORK_SOUND * 1.6 : WORK_SOUND;
      }
    }
    this.cam.follow(j.at.x * CELL, j.at.y * CELL, dt, 6);
    if (this.prologue) this.updatePrologue();
  }

  /** The prologue's hints, one at a time as the player does each thing, and the bonfire. */
  private updatePrologue(): void {
    const j = this.j;
    if (this.hint === 'walk' && this.tilesWalked >= 2) {
      this.hint = 'gather';
      this.say([{ text: 'Old Hilja points to a forest nearby (the marker). Stand in it and press E, or click "Gather wood".', tone: 'story' }]);
    } else if (this.hint === 'gather' && j.pack.wood >= JOURNEY.bonfireWood) {
      this.hint = 'home';
      this.say([{ text: 'Now carry it to the bonfire in front of the house. Outside, the cold drains your warmth (the bar at the top). Forests shelter you a little.', tone: 'story' }]);
    }
    const msgs = lightBonfire(j);
    if (msgs.length) {
      this.hint = 'done';
      this.litAt = this.time;
      this.say(msgs.map((m) => ({ ...m, tone: 'story' as const })));
      this.sfx.win();
      this.showBanner('The bonfire burns');
      playLog.event('prologue.done', { seconds: Math.round(this.time), ...journeySnap(j) });
    }
  }

  private updatePrologueEnd(): void {
    const { ui, scenes } = this.engine;
    if (this.time - this.litAt < 2.5 || this.stories.length) return;
    // The v0.7 playtest asked who foretells the challengers and who Hiillos is: Väinämöinen and the elder tell it.
    if (!this.endTold) {
      this.endTold = true;
      recordTale('long-night');
      this.say(PROLOGUE_END.map((p) => ({ ...p, tone: 'story' as const, logLine: '' })));
      return;
    }
    const r = rect(130, 120, 380, 96);
    ui.panel(r, { title: 'The first moon' });
    ui.draw((g) =>
      g.text('The first moon of the Long Night begins. Hiillos waits by the fire, and the land waits for you.', r.x + 12, r.y + 24, {
        color: PAL.white,
        maxWidth: r.w - 24,
        shadow: PAL.void,
      }),
    );
    if (ui.button('moon1', rect(r.x + 100, r.y + r.h - 28, 180, 20), 'Begin the first moon', { hotkey: 'confirm' })) {
      this.sfx.click();
      scenes.replace(new BoardScene(this.campaign));
    }
  }

  private begin(id: Parameters<typeof startAction>[1]): void {
    if (startAction(this.j, id)) {
      this.holdKeys = true;
      // The work's own sound plays from the next step (update), in place of the menu's chime.
      this.workTimer = 0;
      playLog.event('action.start', { id, ...journeySnap(this.j) });
    }
  }

  private wave(): void {
    for (const e of waveTorch(this.j)) {
      if (e.type === 'actionCancelled') playLog.event('action.cancel', { id: e.id, by: 'torch', ...journeySnap(this.j) });
      if (e.type !== 'wave') continue;
      this.waveFx = 0.4;
      this.sfx.camp();
      if (e.scared) this.say([{ text: e.scared > 1 ? 'The beasts flee from the flame.' : 'The beast flees from the flame.', tone: 'good' }]);
      // Beasts fear fire; spirits each want something else (the human's rule, 2026-12-07): say it the first time.
      if (e.ignored && !e.scared) {
        if (firstTime(this.campaign, 'torch-spirit'))
          this.say([{ text: 'The flame means nothing to a spirit. Beasts fear fire; spirits each want something else. A wisp loses you if you stand still, the näkki wants iron, and the eagle cannot see you under the trees.', tone: 'story', title: 'Beasts and spirits' }]);
        else this.say([{ text: 'The flame means nothing to a spirit.', tone: 'bad' }]);
      }
      playLog.event('wave', { scared: e.scared, ignored: e.ignored, ...journeySnap(this.j) });
    }
  }

  /** Offer (Q): give the nearest threat what it wants from the pack. */
  private offerGift(): void {
    for (const e of offer(this.j)) {
      if (e.type !== 'offer') continue;
      this.sfx.gather();
      const said: Record<string, string> = {
        wolf: 'You throw the wolf your food. It snatches it up and slinks off, and does not come back today.',
        nakki: 'You drop the iron through a crack in the ice. The water goes still, and the näkki sinks. Its lake will be generous today.',
        bear: "You leave honey for the honey-paw, and greet him by his good names. Otso sniffs, eats, and lies down again. Otso's blessing: the eagle will not take from you today.",
      };
      this.say([{ text: said[e.kind] ?? `You give the ${e.item}.`, tone: 'good' }]);
      playLog.event('offer', { kind: e.kind, item: e.item, ...journeySnap(this.j) });
    }
  }

  /** Swing the axe: along the facing, or towards a point (tiles) for a right click. */
  private attack(aim?: { x: number; y: number }): void {
    this.handle(swing(this.j, aim));
  }

  /** A foe begins its tell: the first time each new foe does, a box says what it is and how to answer it. */
  private foeTell(kind: ThreatKind): void {
    const HINTS: Partial<Record<ThreatKind, { title: string; text: string }>> = {
      para: {
        title: 'A para',
        text: "Something rustles in the snow: a para, a witch's helper of yarn and sticks, sent to steal from your pack. One blow of your axe undoes it, and it drops what it took. A raised shield bumps it away.",
      },
      archer: {
        title: 'A bone archer',
        text: 'A shade of Tuonela draws its bow: the line shows its aim. Step out of the line, or face it with your shield raised (Shift) and the arrow breaks. Close in, and two blows of the axe put it down.',
      },
      sorcerer: {
        title: "Pohjola's sorcerer",
        text: "A sorcerer of Pohjola is chanting. His slow spell binds the newest word you know: its verse leaves Hiillos's deck until you beat him, or until this moon's duel is over. Strike him while he chants to break the spell, or raise your shield (Shift).",
      },
    };
    const hint = HINTS[kind];
    if (hint && firstTime(this.campaign, kind)) this.say([{ ...hint, tone: 'story' }]);
    if (kind === 'sorcerer') this.sfx.verse();
    playLog.event('tell', { kind, ...journeySnap(this.j) });
  }

  private updateStory(): void {
    const { ui, input } = this.engine;
    const m = this.stories[0]!;
    const layout = storyLayout(this.engine.gfx.font, m, MAP_H);
    const r = rect(Math.round((MAP_W - layout.w) / 2), Math.round(TOP + (MAP_H - layout.h) / 2), layout.w, layout.h);
    ui.panel(r, { title: m.title ?? (m.speaker ? SPEAKERS[m.speaker].name : m.tone === 'omen' ? 'Omen' : 'Väinölä') });
    ui.draw((g) => drawStory(g, this.engine.assets, m, layout, r.x, r.y));
    const more = this.stories.length > 1 ? ` (${this.stories.length - 1} more)` : '';
    const done = ui.button('story', rect(r.x + r.w / 2 - 70, r.y + r.h - 26, 140, 18), `Continue${more}`, { hotkey: 'confirm' }) || input.pressed('interact') || this.autoStory;
    // A short grace so a key held from the game doesn't skip the text unread.
    if (done && (this.autoStory || this.time - this.storyOpened > 0.4)) {
      playLog.event('story', { text: [m.text, m.quote, m.note].filter(Boolean).join('\n\n'), seconds: Math.round((this.time - this.storyOpened) * 10) / 10 });
      this.stories.shift();
      // An empty logLine leaves nothing in the log (the prologue's pages).
      if (m.logLine !== '') this.messages.push({ text: m.logLine ?? m.text, tone: m.logLine ? 'gold' : m.tone === 'omen' ? 'omen' : 'info', age: 0 });
      while (this.messages.length > 4) this.messages.shift();
      this.storyOpened = this.time;
      this.sfx.click();
    }
  }

  /** For the automated playtest. */
  get storyOpen(): boolean {
    return this.stories.length > 0;
  }

  /** What the action under way sounds like: the axe on wood, rustling snow, water on the stones... */
  private workSound(): WorkSound | null {
    const j = this.j;
    if (!j.busy) return null;
    switch (j.busy.id) {
      case 'gather': {
        const r = tileResource(j, j.busy.tile)?.resource;
        // Iron is dug from the bog, but picked from the rock like copper on the fells.
        if (r === 'iron') return terrainAt(j, j.busy.tile) === Terrain.Hill ? 'pick' : 'squelch';
        return r === 'wood' ? 'chop' : r === 'copper' ? 'pick' : 'rustle';
      }
      case 'fish':
        return 'ice';
      case 'bathe':
        return 'pour';
      case 'kindle':
        // Once: the brand catches.
        return j.busy.left > j.busy.total - 0.1 ? 'fire' : null;
      case 'search':
      case 'scout':
        return 'rustle';
    }
  }

  /**
   * React to what the rules say happened. `step` marks the world's own step (tick), the only one that reports warming:
   * the other calls (the shield, a swing) say nothing of it, and logging on every change between them flooded the play
   * log with 'warm' events, one a frame (the v0.9 Act I playtest).
   */
  private handle(events: ExploreEvent[], step = false): void {
    const j = this.j;
    let warming: 'home' | 'fire' | null = null;
    for (const e of events) {
      switch (e.type) {
        case 'msgs':
          this.say(e.msgs);
          this.sfx.gather();
          break;
        case 'tile':
          this.tilesWalked++;
          playLog.event('tile', { pos: [e.pos.x, e.pos.y], terrain: terrainName(j.map.land, terrainAt(j, e.pos)), warmth: Math.round(j.warmth), how: this.how });
          break;
        case 'actionDone':
          // The lore book keeps what was found across campaigns (the human's idea while planning v0.8).
          if (!this.prologue && recordLore({ challenger: j.challenger.id, fragments: j.fragments, embers: j.origin }))
            this.messages.push({ text: 'Written in the lore book (on the title screen, or Esc).', tone: 'info', age: 0 });
          // A legendary word from a rock carving: its legend goes into the lore book.
          if (!this.prologue) for (const w of LEGENDARY_WORDS) if (j.words.includes(w) && recordLegend(w)) playLog.event('legend', { word: w });
          this.say(e.msgs);
          if (versesFromWords(j.words).length > this.versesKnown && firstTime(this.campaign, 'verse'))
            this.say([
              {
                text: "Two lost words that belong together make a verse. Hiillos will sing it as a card in every duel from now on: you don't craft verses, you find their words. Press P to see your plans: which words pair up, what the village can build and what the workshop can make.",
                tone: 'story',
                title: 'A verse',
              },
            ]);
          this.versesKnown = versesFromWords(j.words).length;
          if (j.fragments > this.fragmentsSeen) this.sfx.fragment();
          this.fragmentsSeen = j.fragments;
          if (e.id === 'fish') this.sfx.splash();
          if (e.id === 'gather' || e.id === 'fish') this.sfx.gather();
          else if (e.id === 'bathe') this.sfx.camp();
          playLog.event('action', { id: e.id, msgs: texts(e.msgs), ...journeySnap(j) });
          break;
        case 'actionCancelled':
          playLog.event('action.cancel', { id: e.id, ...journeySnap(j) });
          break;
        case 'chased':
          this.sfx.howl();
          // The full advice once per campaign (the fourth playtest saw it every day); after that, a line in the log.
          if (firstTime(this.campaign, 'wolf'))
            this.say([
              {
                text: 'A wolf has your scent! It crouches before it lunges: strike with your axe (Space, or a right click), or raise your shield (Shift) and the lunge is turned aside. Wolves are beasts: your torch (F) drives them off for the night, for a little warmth.',
                tone: 'story',
              },
            ]);
          else this.say([{ text: 'A wolf has your scent!', tone: 'bad' }]);
          playLog.event('chased', journeySnap(j));
          break;
        case 'bite':
          this.say([{ text: `A wolf bites! The cold rushes in (-${THREATS.wolf.bite} warmth, and the wound keeps you from getting fully warm until you rest).`, tone: 'bad' }]);
          playLog.event('bite', journeySnap(j));
          break;
        case 'swing':
          this.slash = { dx: e.dx, dy: e.dy, age: 0 };
          this.sfx.swing();
          // The gauge, told in the log the first time (a box would stop the fight).
          if (firstTime(this.campaign, 'axe'))
            this.messages.push({ text: 'Your axe: the gauge under your feet refills after each swing. A full swing hits hard and knocks the foe back; swinging early does half.', tone: 'info', age: 0 });
          if (e.through && !e.hits) this.say([{ text: 'The axe passes through the wisp as through smoke.', tone: 'info' }]);
          playLog.event('swing', { full: e.full, hits: e.hits, through: e.through, ...journeySnap(j) });
          break;
        case 'hitFoe': {
          this.sfx.hitFoe(e.full);
          const n = Number.isInteger(e.damage) ? `${e.damage}` : e.damage.toFixed(1);
          this.numbers.push({ x: Math.round(e.x * CELL), y: Math.round(e.y * CELL) - 20, text: n, color: e.full ? PAL.white : PAL.dim, age: 0 });
          const t = j.threats.find((x) => Math.abs(x.x - e.x) < 1.2 && Math.abs(x.y - e.y) < 1.2 && x.kind === e.kind);
          if (t) this.flashes.set(t, 0.2);
          playLog.event('hitFoe', { kind: e.kind, damage: e.damage, full: e.full, ...journeySnap(j) });
          break;
        }
        case 'beaten': {
          const said: Partial<Record<ThreatKind, string>> = {
            wolf: 'The wolf yelps and limps off into the dark. It will not come back today.',
            bear: 'Otso turns from your axe and lumbers home to his lair. He will sleep the day away.',
            nakki: 'The näkki sinks for good today, nursing its arm.',
            para: 'Your axe catches the para: it falls apart into yarn and sticks.',
            archer: 'The bone archer falls apart, its bones scattered in the snow until morning.',
            sorcerer: "The sorcerer's chant breaks, and he flees north into the dark.",
          };
          this.say([{ text: `${said[e.kind] ?? `${FOE_NAMES[e.kind]} is beaten.`}${e.drop ? ` It leaves 1 ${e.drop}.` : ''}`, tone: 'good' }]);
          playLog.event('beaten', { kind: e.kind, drop: e.drop, ...journeySnap(j) });
          break;
        }
        case 'dive':
          this.say([{ text: `The axe bites the näkki's arm. It lets go and dives${e.fish ? ', dropping a fish on the ice' : ''}.`, tone: 'good' }]);
          playLog.event('dive', { fish: e.fish, ...journeySnap(j) });
          break;
        case 'hurt':
          this.hurt = 0.4;
          this.shake = 0.25;
          this.sfx.hurt();
          if (e.kind !== 'nakki' && e.kind !== 'bear' && firstTime(this.campaign, 'shield'))
            this.messages.push({ text: 'Hold Shift (or K) to raise your shield: arrows and spells break on it, and a lunge is turned aside.', tone: 'info', age: 0 });
          if (e.kind === 'archer') this.say([{ text: `An arrow of bone strikes you (-${e.warmth} warmth).`, tone: 'bad' }]);
          playLog.event('hurt', { kind: e.kind, warmth: e.warmth, ...journeySnap(j) });
          break;
        case 'parry':
          this.sfx.block();
          this.say([{ text: e.kind === 'bear' ? 'Your shield stops the maul! Otso reels back, though his weight still throws you.' : 'Your shield turns the lunge! The wolf reels back.', tone: 'good' }]);
          playLog.event('parry', { kind: e.kind, ...journeySnap(j) });
          break;
        case 'block':
          this.sfx.block();
          if (e.kind === 'eagle') this.say([{ text: "You raise your shield, and the eagle's talons glance off it.", tone: 'good' }]);
          playLog.event('block', { kind: e.kind, ...journeySnap(j) });
          break;
        case 'tell':
          this.foeTell(e.kind);
          break;
        case 'shot':
          if (e.kind === 'orb') this.sfx.verse();
          break;
        case 'steal':
          this.sfx.steal();
          this.say([{ text: `The para snatches 1 ${e.item} from your pack and runs for the dark! Catch it with your axe before it gets away.`, tone: 'bad' }]);
          playLog.event('steal', { item: e.item, ...journeySnap(j) });
          break;
        case 'escape':
          this.say([{ text: `The para is gone into the dark, with your ${e.item}.`, tone: 'bad' }]);
          playLog.event('escape', { item: e.item, ...journeySnap(j) });
          break;
        case 'recover':
          this.sfx.gather();
          this.say([{ text: e.kept ? `The para drops your ${e.item}, and you take it back.` : `The para drops your ${e.item}, but your pack is full: it is lost in the snow.`, tone: e.kept ? 'good' : 'bad' }]);
          playLog.event('recover', { item: e.item, kept: e.kept, ...journeySnap(j) });
          break;
        case 'bind':
          this.sfx.verse();
          this.say([{ text: `The binding spell takes the word "${e.word}" from your mind! It is gone until you beat the sorcerer, or until this moon's duel is over.`, tone: 'bad' }]);
          playLog.event('bind', { word: e.word, ...journeySnap(j) });
          break;
        case 'unbind':
          this.sfx.word();
          this.say([{ text: `The spell breaks: you remember ${e.words.map((w) => `"${w}"`).join(' and ')} again.`, tone: 'gold' }]);
          playLog.event('unbind', { words: e.words, ...journeySnap(j) });
          break;
        case 'eyrie': {
          this.sfx.hit();
          const name = gearById(e.gear).name;
          if (firstTime(this.campaign, 'eyrie'))
            this.say([
              {
                text: `Your pack is empty, so the eagle takes Hiillos's ${name} instead, and carries it off to its eyrie. The eyrie shows through the dark: search it to take the piece back before the moon's duel.`,
                tone: 'story',
                title: "Louhi's eagle",
              },
            ]);
          else this.say([{ text: `The eagle carries Hiillos's ${name} off to its eyrie.`, tone: 'bad' }]);
          playLog.event('eyrie', { gear: e.gear, at: [e.pos.x, e.pos.y], ...journeySnap(j) });
          break;
        }
        case 'wispTouch':
          this.hurt = 0.5;
          this.sfx.verse();
          this.say([{ text: `The wisp's light goes out in your hands, and its cold goes into you (-${THREATS.wisp.touch} warmth).`, tone: 'bad' }]);
          // Teach the counter at the moment it's needed (the v0.7 playtest: "wisps can't really be dodged").
          if (firstTime(this.campaign, 'wisp')) this.say([{ text: 'A wisp lures those who walk. Stand still (working counts) and it loses you. The torch means nothing to a spirit.', tone: 'story' }]);
          playLog.event('wisp', journeySnap(j));
          break;
        case 'wispLost':
          this.say([{ text: 'You stand still, and the wisp loses you. It drifts back over the bog.', tone: 'good' }]);
          playLog.event('wispLost', journeySnap(j));
          break;
        case 'ripple':
          this.sfx.verse();
          if (firstTime(this.campaign, 'nakki'))
            this.say([{ text: 'Something moves under the ice. Ripples mark where the näkki will rise: step back from the shore before it grabs. The old folk gave the water iron (Q).', tone: 'story', title: 'The näkki' }]);
          else this.say([{ text: 'The ice ripples by the shore. Step back!', tone: 'bad' }]);
          playLog.event('ripple', { at: [e.pos.x, e.pos.y], ...journeySnap(j) });
          break;
        case 'grab':
          this.say([{ text: `The näkki's cold hand grabs you from the water (-${THREATS.nakki.grab} warmth${e.food ? ', and it takes back a fish' : ''}).`, tone: 'bad' }]);
          playLog.event('grab', { food: e.food, ...journeySnap(j) });
          break;
        case 'eagle':
          this.sfx.howl(0.25);
          if (firstTime(this.campaign, 'eagle'))
            this.say([{ text: "A shadow crosses the snow. Louhi's eagle takes from those out on the open fell: get under the trees, or out of its path (the marks ahead of it).", tone: 'story', title: "The eagle's shadow" }]);
          else this.say([{ text: "The eagle's shadow sweeps over the fell.", tone: 'bad' }]);
          playLog.event('eagle', journeySnap(j));
          break;
        case 'snatch':
          this.hurt = 0.5;
          this.sfx.hit();
          this.say([{ text: e.item ? `The shadow falls on you, and talons tear at your pack: 1 ${e.item} is gone.` : `The shadow falls on you, and its wind cuts to the bone (-${e.warmth} warmth).`, tone: 'bad' }]);
          playLog.event('snatch', { item: e.item, warmth: e.warmth, ...journeySnap(j) });
          break;
        case 'bearWake':
          this.sfx.howl(0.4);
          if (firstTime(this.campaign, 'bear'))
            this.say([{ text: 'You woke the bear. Otso is a beast, and fears fire (F). But the old folk greeted the honey-paw with honey, not flame (Q), and he smells it in your pack from further away.', tone: 'story', title: 'Otso' }]);
          else this.say([{ text: 'The bear wakes and rears up!', tone: 'bad' }]);
          playLog.event('bearWake', journeySnap(j));
          break;
        case 'maul':
          this.sfx.hit(true);
          this.say([{ text: `The bear's paw throws you out of the scrub (-${THREATS.bear.maul} warmth).`, tone: 'bad' }]);
          playLog.event('maul', journeySnap(j));
          break;
        case 'warming':
          warming = e.source;
          break;
        case 'collapse':
          this.sfx.lose();
          this.say(e.msgs.map((m) => ({ ...m, tone: 'story' as const })));
          playLog.event('collapse', { day: j.day - 1, msgs: texts(e.msgs), pack: { ...j.pack }, home: { ...j.home } });
          this.newDay();
          break;
      }
    }
    if (!step) return;
    if (warming && warming !== this.warmingFrom) playLog.event('warm', { source: warming, ...journeySnap(j) });
    this.warmingFrom = warming;
  }

  /** R: rest at home, or away from it open the camp box. */
  private rest(): void {
    if (atHome(this.j)) this.sleep('home');
    else this.openCamp();
  }

  private openCamp(): void {
    this.campOpen = true;
    this.sfx.click();
    playLog.event('camp.box', { paid: campCost(this.j) !== null, ...journeySnap(this.j) });
  }

  /**
   * The camp box (the human, after the v0.9 Act I playtest: two camp buttons both on R): with what to pay, sleep here or
   * camp and be home by morning; without it, what the pack lacks, and the way home.
   */
  private updateCampBox(): void {
    const { ui } = this.engine;
    const j = this.j;
    const cost = campCost(j);
    const r = rect(Math.round((MAP_W - 300) / 2), TOP + 90, 300, cost ? 132 : 120);
    ui.panel(r, { title: 'Make camp' });
    const text = cost
      ? `Camping here costs 1 ${cost[0]} for the fire and 1 ${cost[1]} to eat, from your pack. You wake warm.`
      : `You can't make camp here: you need ${campShortfall(j).join(' and ')}, in your pack. Gather them, or walk home to rest.`;
    ui.draw((g) => g.text(text, r.x + 12, r.y + 22, { color: PAL.white, maxWidth: r.w - 24, shadow: PAL.void }));
    const bw = r.w - 80;
    const bx = r.x + 40;
    if (cost) {
      const opts = nightOptions(j);
      const tip = (k: NightKind) => opts.find((o) => o.kind === k)?.tip;
      if (ui.button('camp:here', rect(bx, r.y + 56, bw, 18), 'Sleep here', { hotkey: 'confirm', tooltip: tip('camp') })) this.sleepCamp('camp');
      else if (ui.button('camp:home', rect(bx, r.y + 78, bw, 18), 'Camp, then home', { tooltip: tip('return') })) this.sleepCamp('return');
      else if (ui.button('camp:cancel', rect(bx, r.y + 104, bw, 18), 'Cancel [Esc]')) this.closeCamp();
      return;
    }
    if (ui.button('camp:walk', rect(bx, r.y + 64, bw, 18), 'Walk home', { hotkey: 'confirm', tooltip: `Set off for ${homeName(j.map.land)} the fastest way. Rest there to end the day.` })) {
      j.route = routeTo(j, j.map.village);
      this.how = 'click';
      this.closeCamp();
    } else if (ui.button('camp:close', rect(bx, r.y + 90, bw, 18), 'Close [Esc]')) this.closeCamp();
  }

  private sleepCamp(kind: NightKind): void {
    this.campOpen = false;
    this.sleep(kind);
  }

  private closeCamp(): void {
    this.campOpen = false;
    this.sfx.back();
  }

  /** The first way to end the day that can be taken (the playtest), or camping, paid for by the playtest. */
  private firstNight(): NightKind {
    const opts = nightOptions(this.j);
    return (opts.find((o) => o.enabled) ?? opts[0]!).kind;
  }

  private sleep(kind: NightKind): void {
    const j = this.j;
    if (j.moonOver) return;
    const day = j.day;
    const where = journeySnap(j);
    const msgs = endDay(j, kind);
    if (kind !== 'home') this.sfx.camp();
    else this.sfx.click();
    playLog.event('night', { kind, day, pos: where.pos, terrain: where.terrain, warmthLeft: where.warmth, msgs: texts(msgs) });
    this.say(msgs);
    this.newDay();
  }

  private newDay(): void {
    const j = this.j;
    this.cam.centerOn(j.at.x * CELL, j.at.y * CELL);
    if (j.moonOver) {
      playLog.event('moon.end', { home: { ...j.home }, pack: { ...j.pack }, words: [...j.words], fragments: j.fragments });
      this.showBanner('The moon ends');
    } else this.showBanner(this.prologue ? 'Another dark morning' : `Day ${j.day} of ${daysIn(j.moon)}`);
  }

  private updateMap(): void {
    const { input, ui } = this.engine;
    const j = this.j;
    this.hover = null;
    if (!input.mouseInside || ui.mouseOverUi || input.mouseX >= MAP_W || input.mouseY < TOP) return;
    const w = this.cam.screenToWorld(input.mouseX, input.mouseY - TOP);
    const p = { x: Math.floor(w.x / CELL), y: Math.floor(w.y / CELL) };
    if (!j.map.terrain.inBounds(p.x, p.y)) return;
    this.hover = p;
    ui.tooltip(this.describeTile(p), `tile:${p.x},${p.y}`, 0.35);
    if (input.mousePressed(0)) {
      const route = routeTo(j, p);
      if (route && route.length > 0) {
        j.route = route;
        this.how = 'click';
        playLog.event('route', { from: [j.pos.x, j.pos.y], to: [p.x, p.y], tiles: route.length });
      } else if (route) j.route = null;
    }
    // A right click swings the axe towards the cursor.
    if (input.mousePressed(2)) this.attack({ x: w.x / CELL, y: w.y / CELL });
  }

  private describeTile(p: GridPos): string {
    const j = this.j;
    if (!j.fog.isKnown(p.x, p.y)) {
      const marked = j.map.sites.find((s) => s.pos.x === p.x && s.pos.y === p.y && landmarks(j).some((l) => l.x === p.x && l.y === p.y));
      const told: Partial<Record<string, string>> = {
        cairn: 'A cairn the omen showed you. The origin lies here.',
        barrow: "Vipunen's barrow lies here, under the dark.",
        shard: 'A Sampo piece glints here, under the dark.',
        eyrie: "Louhi's eagle's eyrie, where it carried what it took.",
        forge: "Ilmarinen's forge smokes here, under the dark.",
        ukko: "Ukko's offering stone stands here, under the dark.",
        oldforge: 'The old forge where the Sampo was made lies here.',
      };
      return (marked && told[marked.kind]) || 'Unknown. The dark hides it.';
    }
    const t = terrainAt(j, p);
    const parts = [`${terrainName(j.map.land, t)}.`];
    if (!passable(j, p.x, p.y)) parts.push("Can't be crossed.");
    else if (t === Terrain.Forest) parts.push('Slow going, but the trees break the wind.');
    else if (t === Terrain.Bog) parts.push('Slow and wet: the cold bites harder.');
    else if (t === Terrain.Hill) parts.push('Slow, and windy: the cold bites harder.');
    if (j.map.land === 'fells' && (t === Terrain.Snow || t === Terrain.Hill)) parts.push("Open ground: the eagle's shadow can find you here.");
    const res = tileResource(j, p);
    if (res) parts.push(`Gather ${res.amount} ${res.resource}.`);
    if (canFish(j, p)) parts.push('Beside a lake: you can fish.');
    const site = siteAt(j, p);
    if (site) {
      const what = {
        runestone: 'A runestone: a lost word. Two words that belong together make a verse, a card for Hiillos.',
        grove: 'A sacred grove: honey and warmth.',
        cairn: `A cairn: a fragment of the origin of ${j.challenger.name}. Each makes the Song of Origin stronger.`,
        fire: `An old campfire, still burning. Stand by it to warm up to ${JOURNEY.fireWarmth}.`,
        sauna: j.bathed.has(p.y * j.map.width + p.x) ? 'A sauna by the lake. Its stones have cooled until tomorrow.' : 'A sauna by the lake. Bathe once a day for full warmth.',
        find: 'Something lies in the snow here.',
        ember: 'An ember glowing in the snow, where no fire ever burned.',
        barrow: "Antero Vipunen's barrow: a hill with trees on it, and a mouth. He knows the oldest words.",
        shard: "A piece of the Sampo's bright-covered lid, frozen into the snow.",
        forge: "Ilmarinen's forge: the smith is making a chain for Louhi, and needs copper ore.",
        ukko: "Ukko's offering stone: the thunder god takes honey.",
        oldforge: 'The old forge where the Sampo was made, cold for a lifetime.',
        carving: 'An ancient rock carving, older than the runestones.',
        eyrie: "Louhi's eagle's eyrie: bones, feathers, and what it carried off.",
      }[site.kind];
      parts.push(site.searched ? `${what} (searched)` : what);
    }
    if (t === Terrain.Village) parts.push(`Home${j.map.land === 'forest' ? '' : `, ${homeName(j.map.land)}`}: warm. Rest here to unload your pack safely (that ends the day).`);
    return parts.join(' ');
  }

  private updateTopBar(): void {
    const { ui, input, assets } = this.engine;
    const j = this.j;
    ui.block(rect(0, 0, 640, TOP));
    ui.draw((g) => {
      g.fillRect(0, 0, 640, TOP, PAL.night1);
      g.fillRect(0, TOP - 1, 640, 1, '#4a5590');
      drawIcon(g, assets, 'moon', 12, 12);
      if (this.prologue) g.text(`Bonfire: ${j.bonfireLit ? JOURNEY.bonfireWood : Math.min(JOURNEY.bonfireWood, j.pack.wood)}/${JOURNEY.bonfireWood} wood`, 24, 7, { color: j.bonfireLit ? PAL.gold : PAL.white, shadow: PAL.void });
      else {
        g.text(`Moon ${j.moon}  Day ${j.day}`, 24, 7, { color: PAL.white, shadow: PAL.void });
        for (let d = 1; d <= daysIn(j.moon); d++) {
          const c = d < j.day ? PAL.night3 : d === j.day ? PAL.amber : '#3a4270';
          g.fillRect(110 + (d - 1) * 7, 9, 5, 7, c);
        }
      }
      // Warmth: amber when warm, ember, then red and blinking when the cold is close.
      const frac = Math.max(0, j.warmth / JOURNEY.warmth);
      const low = frac < 0.25;
      const blink = low && Math.floor(this.time * 4) % 2 === 0;
      g.text('Warmth', 200, 7, { color: low ? PAL.red : PAL.dim, shadow: PAL.void });
      g.rect({ x: 246, y: 6, w: 122, h: 11 }, PAL.night0, low ? PAL.red : PAL.fire);
      const fill = frac > 0.5 ? PAL.amber : frac > 0.25 ? PAL.ember : blink ? PAL.white : PAL.red;
      g.fillRect(247, 7, Math.round(120 * frac), 9, fill);
      // A bite's wound: the part of the bar that can't be refilled until rest.
      const lost = Math.round(120 * (1 - j.maxWarmth / JOURNEY.warmth));
      if (lost > 0) for (let x = 367 - lost; x < 367; x += 3) g.fillRect(x, 7, 1, 9, PAL.red);
      if (this.warmingFrom) g.text('+', 372, 7, { color: PAL.amber, shadow: PAL.void });
      if (j.brand) g.text(`Brand -${Math.round(BRAND.cut * 100)}% cold`, 382, 7, { color: PAL.amber, shadow: PAL.void });
      if (this.prologue) return;
      g.text(j.challenger.name, 634, 2, { color: PAL.copper, align: 'right', shadow: PAL.void });
      g.text(`Song of Origin ${j.fragments}/${CAIRNS}`, 634, 12, { color: j.fragments ? PAL.gold : PAL.dim, align: 'right', shadow: PAL.void });
    });
    const at = (r: ReturnType<typeof rect>) => pointInRect(input.mouseX, input.mouseY, r);
    if (at(rect(0, 0, 190, TOP))) ui.tooltip(`The moon has ${daysIn(j.moon)} days. When it ends, ${j.challenger.name} comes, and Hiillos duels it with what you bring home.`, 'hud:day', 0.2);
    const brand = j.brand ? ` Your brand is lit: the cold bites ${Math.round(BRAND.cut * 100)}% less until you sleep.` : '';
    if (at(rect(196, 0, j.brand ? 280 : 190, TOP)))
      ui.tooltip(
        `Warmth drains outside the village (${DRAIN[Terrain.Forest]}/s in forest, ${DRAIN[Terrain.Snow]}/s on snow, ${DRAIN[Terrain.Bog]}/s on bogs and hills). Warm up at home, by campfires (up to ${JOURNEY.fireWarmth}), in saunas (once a day each) and at groves. A brand kindled at a campfire (${BRAND.wood} wood) cuts the cold by ${Math.round(BRAND.cut * 100)}% for the day. A wolf's bite lowers the most you can warm up until you rest (red stripes). If it runs out you collapse: carried home, half your pack lost.${brand}`,
        'hud:warmth',
        0.2,
      );
    if (at(rect(440, 0, 200, TOP)) && !this.prologue)
      ui.tooltip(
        `${j.challenger.description} ${knowledgeText(foeKnowledge(j.challenger, j.fragments, lore.beaten.includes(j.challenger.id)))} Origin fragments from the marked cairns tell its weaknesses and resistances, and power the Song of Origin.`,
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
    const here = terrainName(j.map.land, terrainAt(j, j.pos));
    const site = siteAt(j, j.pos);
    const siteName =
      site &&
      ({ find: 'something in the snow', ember: 'an ember', shard: 'a Sampo piece', eyrie: "the eagle's eyrie", forge: "Ilmarinen's forge", ukko: "Ukko's stone", oldforge: 'the old forge', carving: 'a carving' } as Partial<Record<string, string>>)[site.kind];
    label(site ? `${here}, ${siteName ?? site.kind}${site.searched ? ' (searched)' : ''}` : here, PAL.white);
    y += 2;
    const acts = actions(j);
    if (acts.length === 0) label('Nothing to do here.', PAL.dim);
    let first = true;
    for (const a of acts) {
      const key = first && a.enabled ? ' [E]' : '';
      if (a.enabled) first = false;
      const r = rect(x + 8, y, SIDE_W - 16, 18);
      if (ui.button(`act:${a.id}`, r, `${a.label} (${a.time}s)${key}`, { disabled: !a.enabled || j.busy !== null, tooltip: `${a.tip} Takes ${a.time} ${a.time === 1 ? 'second' : 'seconds'}; moving stops it.` })) this.begin(a.id);
      if (j.busy?.id === a.id) {
        const b = j.busy;
        ui.draw((g) => g.fillRect(r.x + 1, r.y + r.h - 3, Math.round((r.w - 2) * (1 - b.left / b.total)), 2, PAL.amber));
      }
      y += 21;
    }

    // The torch.
    const cd = j.torchCooldown;
    const half = Math.floor((SIDE_W - 20) / 2);
    if (ui.button('wave', rect(x + 8, y + 2, half, 18), cd > 0 ? `Torch (${cd.toFixed(1)}s)` : 'Torch [F]', { disabled: !canWave(this.j), tooltip: `Wave the torch: beasts (wolves, the bear) within ${JOURNEY.torchReach} tiles flee until morning. Spirits ignore the flame. Costs ${JOURNEY.torchCost} warmth (not your last), and stops what you're doing.` }))
      this.wave();
    // Offer (Q): what the nearest threat wants (the human's rule: spirits each want something else).
    const o = offerTarget(j);
    const offerTip = o
      ? `${FOE_NAMES[o.threat.kind]} wants ${o.item}.${o.has ? ` Give it 1 ${o.item} from your pack.` : ` You carry no ${o.item}.`}`
      : 'Give the nearest threat what it wants, from your pack: iron to the näkki, honey to the bear. Nothing near wants anything.';
    if (ui.button('offer', rect(x + 12 + half, y + 2, half, 18), 'Offer [Q]', { disabled: !canOffer(j), tooltip: offerTip })) this.offerGift();
    y += 21;
    // The axe and the shield (combat.md).
    const axeTip = `Swing your axe (Space or J, or right click towards the cursor): ${j.axe === 1 ? 'the hand axe' : j.axe === 2 ? 'the iron axe' : 'the copper-bitted axe'} does ${j.axe} at a full gauge (the bar under your feet), half if you swing early. A full swing knocks the foe back. The smithy makes a better axe.`;
    if (ui.button('axe', rect(x + 8, y + 2, half, 18), 'Axe [Space]', { disabled: !canSwing(j), tooltip: axeTip })) this.attack();
    const shieldTip = 'Hold Shift or K (or click here) to raise your shield: you walk at half speed and cannot swing, but arrows and spells break on it, a lunge is turned aside, and the eagle cannot strike you.';
    if (ui.button('shield', rect(x + 12 + half, y + 2, half, 18), j.fight.shield ? 'Shield up' : 'Shield [Shift]', { tooltip: shieldTip })) this.shieldLatch = !this.shieldLatch;
    y += 23;

    // Ending the day.
    y += 4;
    label('End the day', PAL.dim);
    if (atHome(j)) {
      const o = nightOptions(j)[0]!;
      if (ui.button('night:home', rect(x + 8, y, SIDE_W - 16, 18), `${o.label} [R]`, { tooltip: o.tip })) this.sleep('home');
    } else {
      // One button away from home: the box it opens offers the ways to camp, or says what the pack lacks.
      const campTip = campCost(j)
        ? 'Sleep here by a small fire, or camp and be home by morning. Costs 1 wood or iron and 1 food or honey from your pack.'
        : `Camping costs 1 wood or iron and 1 food or honey from your pack. You lack ${campShortfall(j).join(' and ')}.`;
      if (ui.button('night:camp', rect(x + 8, y, SIDE_W - 16, 18), 'Make camp [R]', { tooltip: campTip }) && !this.campOpen) this.openCamp();
    }
    y += 21;

    // Pack and home.
    y += 6;
    const shown = resourcesShown(actOf(j.moon), j.pack, j.home);
    const step = shown.length > 4 ? 34 : 42;
    const resRow = (stock: Record<string, number>, yy: number) => {
      ui.draw((g) => {
        shown.forEach((r, i) => {
          const cx = x + 18 + i * step;
          g.withAlpha(stock[r]! > 0 ? 1 : 0.4, () => drawIcon(g, assets, r as IconKey, cx, yy + 6));
          g.text(`${stock[r]}`, cx + 11, yy + 1, { color: stock[r]! > 0 ? PAL.white : PAL.dim, shadow: PAL.void });
        });
      });
      shown.forEach((r, i) => {
        if (pointInRect(input.mouseX, input.mouseY, rect(x + 10 + i * step, yy - 2, step - 6, 16))) ui.tooltip(RESOURCE_TIPS[r], `side:${r}`, 0.2);
      });
    };
    const packTop = y;
    label(`Pack ${stockTotal(j.pack)}/${j.packSize}`);
    resRow(j.pack, y);
    y += 18;
    label('Home (safe)');
    resRow(j.home, y);
    y += 22;
    if (pointInRect(input.mouseX, input.mouseY, rect(x, packTop, SIDE_W, y - packTop)))
      ui.tooltip("At the end of the moon, what is home builds up the village, feeds Hiillos and becomes his cards. What you don't use stays in the storehouse. Rest at home to unload your pack (that ends the day). If you collapse from the cold, or the moon ends while you're away, half the pack is lost.", 'side:pack', 0.3);

    // Words and verses.
    // Words as the verses they belong to, so it's plain that two words make one (the v0.7 playtest: "what I don't
    // understand are the words").
    const wordsTop = y;
    label(j.bound.length ? `Words ${j.words.length} (${j.bound.length} bound)` : `Words ${j.words.length}: two make a verse`);
    const known = new Set(j.words);
    const pairs = VERSES.filter((v) => v.words.some((w) => known.has(w))).sort((a, b) => Number(b.words.every((w) => known.has(w))) - Number(a.words.every((w) => known.has(w))));
    if (pairs.length === 0) {
      const yy = y;
      ui.draw((g) => g.text('Read runestones (the carved standing stones) to learn lost words.', x + 8, yy, { color: PAL.dim, maxWidth: SIDE_W - 16, shadow: PAL.void }));
    }
    const room = Math.floor((330 - y) / 11);
    pairs.slice(0, pairs.length > room ? room - 1 : room).forEach((v, i) => {
      const done = v.words.every((w) => known.has(w));
      const text = done ? `${v.words.join(' + ')}: ${CARDS[v.card]!.name}` : v.words.map((w) => (known.has(w) ? w : '?')).join(' + ');
      const yy = y + i * 11;
      ui.draw((g) => g.text(text, x + 8, yy, { color: done ? PAL.gold : PAL.white, shadow: PAL.void }));
    });
    if (pairs.length > room) {
      const yy = y + (room - 1) * 11;
      ui.draw((g) => g.text(`+${pairs.length - room + 1} more (Plans)`, x + 8, yy, { color: PAL.dim, shadow: PAL.void }));
    }
    if (pointInRect(input.mouseX, input.mouseY, rect(x, wordsTop - 2, SIDE_W, 330 - wordsTop)))
      ui.tooltip("Words come from runestones. Two words that belong together make a verse (gold): a card Hiillos sings in every duel from now on. You don't craft verses; you find their words.", 'side:words', 0.3);

    if (!this.prologue && ui.button('plans', rect(x + 8, 334, SIDE_W - 16, 18), this.plansOpen ? 'Close plans [P]' : 'Plans [P]', { tooltip: 'What the village can build, what the workshop can make, and which words pair into verses. The world waits while you read.' }))
      this.togglePlans();
  }

  private togglePlans(): void {
    this.plansOpen = !this.plansOpen;
    playLog.event(this.plansOpen ? 'plans.open' : 'plans.close');
  }

  private updatePause(): void {
    const { ui, scenes } = this.engine;
    const r = rect(220, 60, 200, 106);
    ui.panel(r, { title: 'Paused' });
    updateSettingsPanel(this.engine, 320 - SETTINGS_PANEL.w / 2, r.y + r.h + 8);
    if (ui.button('resume', rect(r.x + 30, r.y + 28, 140, 20), 'Resume (Esc)', { hotkey: 'confirm' })) {
      this.paused = false;
      playLog.event('resume');
    }
    if (ui.button('lore', rect(r.x + 30, r.y + 52, 140, 20), 'Lore book')) {
      this.sfx.click();
      scenes.push(new LoreScene(() => scenes.pop()));
    }
    if (ui.button('quit', rect(r.x + 30, r.y + 76, 140, 20), 'Leave this moon')) {
      playLog.event('journey.abandon', journeySnap(this.j));
      scenes.reset(new TitleScene(this.seed));
    }
  }

  private updateMoonEnd(): void {
    const { ui, scenes } = this.engine;
    const j = this.j;
    const r = rect(150, 90, 340, 170);
    ui.panel(r, { title: j.moon === 1 ? 'The first moon ends' : `Moon ${j.moon} ends` });
    const lines = [
      `${j.challenger.name} comes to the singing stone at Väinölä.`,
      `Home: ${resourcesShown(actOf(j.moon), j.home).map((res) => `${j.home[res]} ${res}`).join(', ')}.`,
      `Words: ${j.words.length ? j.words.join(', ') : 'none'}.`,
      `Origin fragments: ${j.fragments}/${CAIRNS}.`,
      ...(j.songs ? [`Old songs from the runestones: ${j.songs}, for ${j.songs * JOURNEY.runeXp} XP to Hiillos.`] : []),
      "Tonight: build, feast with Hiillos, and craft his cards.",
    ];
    ui.draw((g) => {
      let y = r.y + 22;
      for (const l of lines) y += g.text(l, r.x + 12, y, { color: PAL.white, maxWidth: r.w - 24, shadow: PAL.void }) + 4;
    });
    if (ui.button('forge', rect(r.x + 90, r.y + r.h - 28, 160, 20), 'To the village', { hotkey: 'confirm' })) {
      this.sfx.click();
      const levels = learnSongs(this.campaign, j.songs);
      if (j.songs) playLog.event('songs', { songs: j.songs, xp: j.songs * JOURNEY.runeXp, levels });
      scenes.replace(new VillageScene(this.campaign, j));
    }
  }

  // ---------------------------------------------------------------- render

  /** A struck foe blinks for a moment. */
  private foeAlpha(t: Threat): number {
    return this.flashes.has(t) && Math.floor(this.time * 30) % 2 === 0 ? 0.35 : 1;
  }

  /** Stars circling a stunned foe's head. */
  private drawStun(g: Gfx, t: Threat): void {
    if (!t.stun || t.stun <= 0) return;
    const cx = Math.round(t.x * CELL);
    const cy = Math.round(t.y * CELL) - 22;
    for (let i = 0; i < 3; i++) {
      const a = this.time * 6 + (i * Math.PI * 2) / 3;
      g.fillRect(cx + Math.round(Math.cos(a) * 7) - 1, cy + Math.round(Math.sin(a) * 2), 2, 2, PAL.gold);
    }
  }

  /** The apprentice: walking or mid-swing, blinking while untouchable, the shield if raised, and the swing gauge. */
  private drawApprentice(g: Gfx, ax: number, ay: number): void {
    const { assets } = this.engine;
    const F = this.j.fight;
    const alpha = F.invulnerable > 0 && Math.floor(this.time * 16) % 2 === 0 ? 0.35 : 1;
    const dir = this.facing;
    const swinging = this.slash.age < SLASH_TIME;
    // The raised shield: a round wooden shield on the facing side (drawn here: there is no shield art yet). Facing north
    // it is held up over the head, drawn over the sprite (behind the back it couldn't be seen: the v0.9 Act I playtest).
    const shield = () => {
      const at = [
        { x: 3, y: 8 },
        { x: 3, y: -4 },
        { x: -2, y: 6 },
        { x: 11, y: 6 },
      ][dir]!;
      const wide = dir === Dir.Down || dir === Dir.Up;
      g.withAlpha(alpha, () => {
        g.fillRect(ax + at.x, ay + at.y, wide ? 10 : 7, 8, PAL.copper);
        g.fillRect(ax + at.x + 1, ay + at.y + 1, wide ? 8 : 5, 6, PAL.bark);
        g.fillRect(ax + at.x + (wide ? 4 : 3), ay + at.y + 3, 2, 2, PAL.copper);
      });
    };
    if (swinging) drawApprenticeAttack(g, assets, ax, ay, dirOf(this.slash.dx, this.slash.dy), alpha);
    else drawCharacter(g, assets.image('apprentice'), ax, ay, dir, { walkFrame: this.moving ? Math.floor(this.time * 8) : 0 }, { alpha });
    if (F.shield) shield();
    // The slash, ahead of the apprentice towards the swing.
    const sp = COMBAT_SPRITES.slash;
    if (swinging && sp) {
      const frame = Math.min(sp.frames - 1, Math.floor(this.slash.age * sp.fps));
      const cx = ax + 8 + Math.round(this.slash.dx * SLASH_AHEAD);
      const cy = ay + 8 + Math.round(this.slash.dy * SLASH_AHEAD);
      g.image(assets.image(sp.image), frame * sp.w, dirOf(this.slash.dx, this.slash.dy) * sp.h, sp.w, sp.h, cx - sp.ax, cy - sp.ay);
    }
    // The swing gauge under the feet, from a swing until a moment after it's full again (white when full).
    if (this.slash.age < COMBAT.gaugeTime + 0.4) {
      g.fillRect(ax - 1, ay + 17, 18, 3, PAL.void);
      g.fillRect(ax, ay + 18, Math.round(16 * F.gauge), 1, F.gauge >= 1 ? PAL.white : PAL.amber);
    }
  }

  /** Over the night: what flies, the archers' aim lines, the sorcerers' chant, and the damage numbers. */
  private drawCombatOverNight(g: Gfx): void {
    const { assets } = this.engine;
    const j = this.j;
    for (const t of j.threats) {
      if (t.state === 'out' || j.fog.get(Math.floor(t.x), Math.floor(t.y)) !== FogState.Visible) continue;
      const x = Math.round(t.x * CELL);
      const y = Math.round(t.y * CELL);
      if (t.state === 'aim') {
        // The aim line, dashed; red and blinking once the aim holds.
        const locked = t.timer <= THREATS.archer.lock;
        if (!locked || Math.floor(this.time * 12) % 2 === 0)
          for (let k = 1; k <= 12; k++) g.fillRect(x + Math.round((t.ax ?? 0) * k * 14) - 1, y - 12 + Math.round((t.ay ?? 0) * k * 14), 3, 1, locked ? PAL.red : PAL.ember);
      } else if (t.state === 'chant') {
        // A violet light swelling over the staff.
        const p = 1 - Math.max(0, t.timer) / THREATS.sorcerer.chant;
        const r = 2 + Math.round(p * 5);
        g.withAlpha(0.4 + 0.3 * p, () => g.fillCircle(x - 6, y - 36, r + 2, CHANT));
        g.fillCircle(x - 6, y - 36, r, Math.floor(this.time * 10) % 2 ? CHANT : PAL.white);
      }
    }
    for (const s of j.shots) {
      if (!j.fog.isKnown(Math.floor(s.x), Math.floor(s.y))) continue;
      const sp = COMBAT_SPRITES[s.kind === 'arrow' ? 'arrow' : 'bindingOrb'];
      const x = Math.round(s.x * CELL);
      const y = Math.round(s.y * CELL) - 12;
      if (!sp) continue;
      const col = s.kind === 'arrow' ? arrowColumn(s.vx, s.vy) : Math.floor(this.time * sp.fps) % sp.frames;
      g.image(assets.image(sp.image), col * sp.w, 0, sp.w, sp.h, x - sp.ax, y - sp.ay);
    }
    for (const n of this.numbers)
      g.withAlpha(Math.min(1, (0.9 - n.age) * 4), () => g.text(n.text, n.x, n.y - Math.round(n.age * 16), { color: n.color, align: 'center', shadow: PAL.void }));
  }

  /** The debug overlay (F3): the axe's reach and arc, the shield's cover, foes' hitboxes, and what flies. */
  private drawCombatDebug(g: Gfx): void {
    const j = this.j;
    const F = j.fight;
    const cx = j.at.x * CELL;
    const cy = j.at.y * CELL;
    const ray = (a: number, r: number, color: string) => g.line(Math.round(cx), Math.round(cy), Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), color);
    const face = Math.atan2(F.fy, F.fx);
    const reach = (COMBAT.reach + COMBAT.foeRadius) * CELL;
    for (let k = -6; k <= 6; k++) {
      const a = face + (k / 6) * (COMBAT.arc / 2);
      g.pixel(Math.round(cx + Math.cos(a) * reach), Math.round(cy + Math.sin(a) * reach), canSwing(j) ? PAL.green : PAL.dim);
    }
    ray(face - COMBAT.arc / 2, reach, PAL.green);
    ray(face + COMBAT.arc / 2, reach, PAL.green);
    if (F.shield) {
      ray(face - COMBAT.shieldArc / 2, CELL, PAL.ice);
      ray(face + COMBAT.shieldArc / 2, CELL, PAL.ice);
    }
    const body = THREATS.body * CELL;
    g.strokeRect(Math.round(cx - body), Math.round(cy - body), Math.round(body * 2), Math.round(body * 2), PAL.white);
    const r = COMBAT.foeRadius * CELL;
    for (const t of j.threats) {
      if (t.state === 'out') continue;
      const color = hittable(t) ? PAL.red : PAL.dim;
      g.strokeRect(Math.round(t.x * CELL - r), Math.round(t.y * CELL - r), Math.round(r * 2), Math.round(r * 2), color);
      if (hittable(t)) g.text(`${t.hp ?? COMBAT.hp[t.kind]} ${t.state}`, Math.round(t.x * CELL), Math.round(t.y * CELL + r + 1), { color, align: 'center' });
    }
    const sr = COMBAT.shotRadius * CELL;
    for (const s of j.shots) g.strokeRect(Math.round(s.x * CELL - sr), Math.round(s.y * CELL - sr), Math.round(sr * 2), Math.round(sr * 2), PAL.gold);
    g.text(`axe ${swingDamage(j)} gauge ${F.gauge.toFixed(2)} inv ${F.invulnerable.toFixed(1)}`, Math.round(cx), Math.round(cy - 34), { color: PAL.green, align: 'center' });
  }

  render(g: Gfx): void {
    const { assets } = this.engine;
    const j = this.j;
    const m = j.map;
    const cam = this.cam;
    g.clear(PAL.void);
    const vis = cam.visibleTiles(CELL, m.width, m.height);
    // Being hit shakes the view for a moment.
    const shake = this.shake > 0 ? (Math.floor(this.time * 40) % 2) * 4 - 2 : 0;
    g.pushOffset(cam.renderX + shake, cam.renderY - TOP);

    // Terrain (baked once), then the things that change.
    const sx = Math.max(0, Math.floor(cam.renderX));
    const sy = Math.max(0, Math.floor(cam.renderY));
    const sw = Math.min(MAP_W + CELL, this.board.width - sx);
    const sh = Math.min(MAP_H + CELL, this.board.height - sy);
    if (sw > 0 && sh > 0) g.image(this.board, sx, sy, sw, sh, sx, sy);
    // Väinölä's buildings stand only in Act I; later acts' home is a camp (its kota is baked with the land).
    if (m.land === 'forest') drawVillageBuildings(g, this.campaign.buildings, m.village.x * CELL, m.village.y * CELL, this.time);
    // A one-time site, once searched, is gone from the map (mapgen.ts siteGone).
    for (const s of m.sites) if (!siteGone(s) && j.fog.isKnown(s.pos.x, s.pos.y)) drawLandSite(g, assets, s.kind, s.pos.x * CELL, s.pos.y * CELL, s.searched, this.time);
    const fire = bonfireSpot(j);
    drawBonfire(g, Math.round(fire.x * CELL), Math.round(fire.y * CELL + 6), this.time, j.bonfireLit);

    // Resource nodes and fishing holes, on every tile seen (they're rare, so routes are planned around them).
    for (let y = vis.y0; y <= vis.y1; y++)
      for (let x = vis.x0; x <= vis.x1; x++) {
        if (!j.fog.isKnown(x, y)) continue;
        const res = tileResource(j, { x, y }) ?? (canFish(j, { x, y }) ? { resource: 'food' as const, amount: 2 } : null);
        if (!res) continue;
        const bx = x * CELL + 14;
        const by = y * CELL + 20;
        g.withAlpha(j.fog.get(x, y) === FogState.Visible ? 1 : 0.6, () => {
          g.withAlpha(0.8, () => g.fillRect(bx, by, 17, 11, PAL.void));
          drawIcon(g, assets, res.resource, bx + 5, by + 5, 10);
          g.text(`${res.amount}`, bx + 11, by + 1, { color: PAL.white });
        });
      }

    // The click route.
    if (j.route) for (const p of j.route) {
      g.fillRect(p.x * CELL + 14, p.y * CELL + 14, 4, 4, PAL.void);
      g.fillRect(p.x * CELL + 15, p.y * CELL + 15, 2, 2, PAL.fire);
    }
    if (this.hover && j.fog.isKnown(this.hover.x, this.hover.y)) g.strokeRect(this.hover.x * CELL, this.hover.y * CELL, CELL, CELL, passable(j, this.hover.x, this.hover.y) ? PAL.white : PAL.dim);

    // The näkki under the ice, its ripples before a grab, and Otso (only when in sight).
    const seen = (x: number, y: number) => j.fog.get(Math.floor(x), Math.floor(y)) === FogState.Visible;
    for (const t of j.threats) {
      if (t.kind === 'nakki' && t.state === 'rise') {
        const rx = Math.floor(t.tx);
        const ry = Math.floor(t.ty);
        const shores = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: rx + dx!, y: ry + dy! })).filter((p) => passable(j, p.x, p.y));
        drawRipples(g, rx, ry, shores, t.timer, THREATS.nakki.rise, this.time);
      } else if (t.kind === 'nakki' && t.state === 'roam' && seen(t.x, t.y)) drawNakki(g, Math.round(t.x * CELL), Math.round(t.y * CELL), this.time);
      else if (t.kind === 'bear' && seen(t.x, t.y))
        g.withAlpha(this.foeAlpha(t), () => drawBear(g, assets, t, Math.round(t.x * CELL), Math.round(t.y * CELL + 8), t.state === 'chase' ? j.at.x < t.x : t.home.x <= t.x, this.time));
      if (t.kind === 'bear' && t.state !== 'sleep' && seen(t.x, t.y)) this.drawStun(g, t);
    }

    // Wolves (only when in sight).
    const wolfImg = assets.image('wolves');
    for (const t of j.threats) {
      if (t.kind !== 'wolf' || t.state === 'out' || j.fog.get(Math.floor(t.x), Math.floor(t.y)) !== FogState.Visible) continue;
      const frame = t.state === 'roam' ? Math.floor(this.time * 3) % 2 : t.state === 'crouch' ? 0 : Math.floor(this.time * 8) % 2;
      const left = t.state === 'lunge' ? (t.ax ?? 0) < 0 : t.state === 'roam' ? t.tx < t.x : j.at.x < t.x;
      // The tell: crouched low (drawn squat) before the lunge, stretched long in the lunge itself.
      const [w, h] = t.state === 'crouch' ? [28, 18] : t.state === 'lunge' ? [34, 22] : [28, 26];
      g.image(wolfImg, frame * 14, 0, 14, 13, Math.round(t.x * CELL - w / 2), Math.round(t.y * CELL + 8 - h), { flipX: left, w, h, alpha: this.foeAlpha(t) });
      this.drawStun(g, t);
    }

    // The para, the bone archer and the sorcerer (only when in sight), at the wolf's size.
    for (const t of j.threats) {
      const key = FOE_SPRITE[t.kind];
      const sp = key ? COMBAT_SPRITES[key] : undefined;
      if (!sp || t.state === 'out' || !seen(t.x, t.y)) continue;
      const tell = (t.state === 'aim' || t.state === 'chant') && sp.tell;
      const fps = t.state === 'dart' || t.state === 'flee' ? sp.fps * 2 : sp.fps;
      const frame = tell ? sp.tell!.from + (Math.floor(this.time * sp.fps) % sp.tell!.frames) : t.state === 'crouch' ? 0 : Math.floor(this.time * fps) % sp.frames;
      // Sprites face left: turn them to face the apprentice, or the way they're going.
      const right = t.state === 'roam' ? t.tx > t.x : t.state === 'flee' ? t.x > j.at.x : j.at.x > t.x;
      // The para's tell: it rustles in the snow.
      const jig = t.state === 'crouch' ? (Math.floor(this.time * 20) % 2) * 2 - 1 : 0;
      const x = Math.round(t.x * CELL) - sp.ax * 2 + jig;
      const y = Math.round(t.y * CELL) + 6 - sp.ay * 2;
      g.image(assets.image(sp.image), frame * sp.w, 0, sp.w, sp.h, x, y, { scale: 2, flipX: right, alpha: this.foeAlpha(t) });
      if (t.state === 'crouch')
        for (let i = 0; i < 3; i++) g.fillRect(Math.round(t.x * CELL) - 8 + i * 7 + jig, Math.round(t.y * CELL) + 4 - ((i + Math.floor(this.time * 10)) % 3), 2, 2, PAL.snowLight);
      // What the para carries off.
      if (t.carry) drawIcon(g, assets, t.carry, Math.round(t.x * CELL), Math.round(t.y * CELL) - 22, 10);
      this.drawStun(g, t);
    }

    // The apprentice, flashing when hurt, with a progress bar over the head while working.
    const ax = Math.round(j.at.x * CELL - 8);
    const ay = Math.round(j.at.y * CELL - 13);
    this.drawApprentice(g, ax, ay);
    if (this.waveFx > 0) {
      // The torch swept in a ring of sparks.
      const rr = Math.round((1 - this.waveFx / 0.4) * JOURNEY.torchReach * CELL);
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + this.time * 3;
        g.fillRect(Math.round(j.at.x * CELL + Math.cos(a) * rr) - 1, Math.round(j.at.y * CELL - 6 + Math.sin(a) * rr) - 1, 3, 3, i % 2 ? PAL.amber : PAL.fire);
      }
    }
    if (j.busy) {
      const done = 1 - j.busy.left / j.busy.total;
      g.fillRect(ax - 2, ay - 6, 20, 4, PAL.void);
      g.fillRect(ax - 1, ay - 5, Math.round(18 * done), 2, PAL.amber);
    }

    // Fog: unknown is black, remembered-but-not-seen is dimmed.
    for (let y = vis.y0; y <= vis.y1; y++)
      for (let x = vis.x0; x <= vis.x1; x++) {
        const f = j.fog.get(x, y);
        if (f === FogState.Unknown) g.fillRect(x * CELL, y * CELL, CELL, CELL, PAL.void);
        else if (f === FogState.Seen) g.withAlpha(0.45, () => g.fillRect(x * CELL, y * CELL, CELL, CELL, PAL.void));
      }
    g.popOffset();

    // Night: dark except near fire, the wisps and the apprentice's torch.
    const scr = (wx: number, wy: number) => {
      const s = cam.worldToScreen(wx, wy);
      return { x: s.x, y: s.y + TOP };
    };
    const lights: Light[] = [];
    const tok = scr(j.at.x * CELL, j.at.y * CELL - 4);
    lights.push({ x: tok.x, y: tok.y, radius: 62 + (Math.floor(this.time * 7) % 2) * 2 + Math.round(this.waveFx * 60), intensity: 0.95 });
    const v = scr(m.village.x * CELL + 16, m.village.y * CELL + 12);
    const lit = j.bonfireLit ? Math.min(1, this.litAt >= 0 ? (this.time - this.litAt) / 1.5 : 1) : 0;
    lights.push({ x: v.x, y: v.y, radius: 36 + Math.round(36 * lit), intensity: 0.6 + 0.3 * lit });
    if (lit > 0) {
      const b = scr(fire.x * CELL, fire.y * CELL);
      lights.push({ x: b.x, y: b.y, radius: Math.round(60 + 40 * lit) + (Math.floor(this.time * 8) % 2) * 3, intensity: 0.95 });
    }
    for (const s of m.sites) {
      if ((s.kind !== 'fire' && s.kind !== 'sauna') || !j.fog.isKnown(s.pos.x, s.pos.y)) continue;
      const c = scr(s.pos.x * CELL + 16, s.pos.y * CELL + 18);
      const flicker = (Math.floor(this.time * 6 + s.pos.x) % 2) * 2;
      lights.push({ x: c.x, y: c.y, radius: (s.kind === 'fire' ? JOURNEY.fireRadius * CELL : 40) + flicker, intensity: 0.85 });
    }
    // An unopened ember site glows faintly in the dark.
    for (const s of m.sites) {
      if (s.kind !== 'ember' || s.searched || !j.fog.isKnown(s.pos.x, s.pos.y)) continue;
      const c = scr(s.pos.x * CELL + 16, s.pos.y * CELL + 21);
      lights.push({ x: c.x, y: c.y, radius: 22 + Math.round(Math.sin(this.time * 3 + s.pos.x) * 4), intensity: 0.7 });
    }
    for (const t of j.threats) {
      if (t.kind !== 'wisp' || t.state === 'out' || !j.fog.isKnown(Math.floor(t.x), Math.floor(t.y))) continue;
      const c = scr(t.x * CELL, t.y * CELL);
      lights.push({ x: c.x, y: c.y, radius: 26 + Math.round(Math.sin(this.time * 5 + t.home.x) * 3), intensity: 0.6 });
    }
    // A sorcerer's chant and a binding spell in flight give off a violet light.
    for (const t of j.threats) {
      if (t.state !== 'chant' || !j.fog.isKnown(Math.floor(t.x), Math.floor(t.y))) continue;
      const c = scr(t.x * CELL, t.y * CELL - 20);
      lights.push({ x: c.x, y: c.y, radius: 18 + Math.round((1 - t.timer / THREATS.sorcerer.chant) * 14), intensity: 0.6 });
    }
    // A faint light on the para, the archer and the sorcerer when in sight: dark figures, lost under the night otherwise.
    for (const t of j.threats) {
      if (!FOE_SPRITE[t.kind] || t.state === 'out' || j.fog.get(Math.floor(t.x), Math.floor(t.y)) !== FogState.Visible) continue;
      const c = scr(t.x * CELL, t.y * CELL - 10);
      lights.push({ x: c.x, y: c.y, radius: 20, intensity: 0.4 });
    }
    for (const sh of j.shots) {
      if (sh.kind !== 'orb') continue;
      const c = scr(sh.x * CELL, sh.y * CELL);
      lights.push({ x: c.x, y: c.y, radius: 16, intensity: 0.5 });
    }
    this.light.render(g, PAL.night, NIGHT, lights);

    // Over the dark: the cairns the omen showed, and the wisps' own glow.
    g.pushOffset(cam.renderX + shake, cam.renderY - TOP);
    if (this.target && this.hint !== 'home' && this.hint !== 'done') {
      // The prologue's forest: a bobbing amber arrow, visible through the dark.
      const tx = this.target.x * CELL + 15;
      const ty = this.target.y * CELL + 2 + Math.round(Math.sin(this.time * 4) * 3);
      g.fillRect(tx - 4, ty - 6, 9, 3, PAL.amber);
      g.fillRect(tx - 3, ty - 3, 7, 2, PAL.amber);
      g.fillRect(tx - 2, ty - 1, 5, 2, PAL.amber);
      g.fillRect(tx - 1, ty + 1, 3, 2, PAL.amber);
    }
    const MARK: Partial<Record<string, string>> = { barrow: PAL.copper, forge: PAL.copper, ukko: PAL.ice, shard: PAL.white, oldforge: PAL.copper, eyrie: PAL.red };
    for (const s of m.sites) {
      if (this.prologue || !MARKED_SITES.includes(s.kind) || s.searched) continue;
      const cx = s.pos.x * CELL + 15;
      const cy = s.pos.y * CELL + 8 + Math.round(Math.sin(this.time * 3) * 2);
      const c = MARK[s.kind] ?? PAL.gold;
      g.fillRect(cx - 1, cy - 5, 3, 11, c);
      g.fillRect(cx - 5, cy - 1, 11, 3, c);
      g.fillRect(cx - 2, cy - 2, 5, 5, c);
      g.pixel(cx, cy, PAL.white);
    }
    for (const t of j.threats) {
      if (t.kind !== 'wisp' || t.state === 'out' || !j.fog.isKnown(Math.floor(t.x), Math.floor(t.y))) continue;
      const wx = Math.round(t.x * CELL);
      const wy = Math.round(t.y * CELL + Math.sin(this.time * 4 + t.home.y) * 3);
      // A wisp that has lost you (you stood still) dims as it drifts home.
      g.withAlpha(t.state === 'flee' ? 0.45 : 1, () => {
        g.withAlpha(0.35, () => g.fillRect(wx - 4, wy - 4, 9, 9, PAL.ice));
        g.fillRect(wx - 2, wy - 2, 5, 5, PAL.ice);
        g.fillRect(wx - 1, wy - 1, 3, 3, PAL.white);
      });
    }
    for (const t of j.threats) {
      // A sleeping bear's breath shows over the dark where the land is known (the tell of its den).
      if (t.kind === 'bear' && t.state === 'sleep' && j.fog.isKnown(Math.floor(t.x), Math.floor(t.y))) {
        const p = (this.time * 0.5 + t.home.x * 0.1) % 1;
        g.withAlpha(0.5 * (1 - p), () => g.fillRect(Math.round(t.x * CELL) + 12 + Math.round(p * 4), Math.round(t.y * CELL) - Math.round(p * 10), 3, 2, PAL.snowLight));
      }
      // The eagle's shadow and its coming path, seen over the dark when it is near or over known land.
      if (t.kind !== 'eagle' || t.state === 'out') continue;
      const near = Math.hypot(t.x - j.at.x, t.y - j.at.y) < 10;
      if (!near && !j.fog.isKnown(Math.floor(t.x), Math.floor(t.y))) continue;
      if (t.state === 'roam') drawEaglePath(g, t, this.time);
      drawEagleShadow(g, Math.round(t.x * CELL), Math.round(t.y * CELL), t.tx - t.x, t.ty - t.y, this.time, t.state === 'flee' ? 0.5 : 1);
    }
    this.drawCombatOverNight(g);
    if (this.engine.debug.visible) this.drawCombatDebug(g);
    g.popOffset();

    // Scouted today: an arrow at the edge of the view points to the nearest unopened cairn when it's off screen.
    const goal = j.guide && !j.moonOver ? nearestGoal(j) : null;
    this.arrow = null;
    if (goal) {
      const t = scr(goal.x * CELL + 16, goal.y * CELL + 16);
      const M = 14;
      if (t.x < M || t.x > MAP_W - M || t.y < TOP + M || t.y > 360 - M) {
        const cx = MAP_W / 2;
        const cy = TOP + MAP_H / 2;
        const dx = t.x - cx;
        const dy = t.y - cy;
        const k = Math.min((MAP_W / 2 - M) / Math.max(0.001, Math.abs(dx)), (MAP_H / 2 - M) / Math.max(0.001, Math.abs(dy)));
        const bob = Math.sin(this.time * 5) * 2;
        const len = Math.hypot(dx, dy);
        const ux = dx / len;
        const uy = dy / len;
        const tipX = cx + dx * k + ux * bob;
        const tipY = cy + dy * k + uy * bob;
        this.arrow = { x: Math.round(tipX), y: Math.round(tipY), ux, uy, target: t };
        const baseX = tipX - ux * 18;
        const baseY = tipY - uy * 18;
        // An outline first, then the gold head over it.
        for (const [half, color, back] of [[7, PAL.void, 2], [5, PAL.gold, 0]] as const)
          for (let w = -half; w <= half; w++)
            g.line(Math.round(baseX - ux * back - uy * w), Math.round(baseY - uy * back + ux * w), Math.round(tipX + ux * back), Math.round(tipY + uy * back), color);
      }
    }

    // Low warmth: frost creeps in from the edges.
    const cold = 1 - j.warmth / (JOURNEY.warmth * 0.3);
    if (cold > 0 && !j.moonOver)
      g.withAlpha(Math.min(0.5, cold * 0.5), () => {
        for (let i = 0; i < 4; i++) {
          const k = 10 - i * 2;
          g.fillRect(0, TOP + i * k, MAP_W, k, PAL.ice);
          g.fillRect(0, 360 - (i + 1) * k, MAP_W, k, PAL.ice);
          g.fillRect(i * k, TOP, k, MAP_H, PAL.ice);
          g.fillRect(MAP_W - (i + 1) * k, TOP, k, MAP_H, PAL.ice);
        }
      });
    if (this.hurt > 0) g.withAlpha(this.hurt * 0.5, () => g.fillRect(0, TOP, MAP_W, MAP_H, PAL.ice));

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
