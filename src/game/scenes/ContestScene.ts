import type { Gfx } from '../../engine/gfx';
import { rect } from '../../engine/math';
import { Rng } from '../../engine/rng';
import { Scene } from '../../engine/scene';
import { Ease, Timeline } from '../../engine/tween';
import { drawChallenger, drawHiillos, drawLandscape, drawNightSky } from '../art';
import { PAL } from '../palette';
import { sfx } from '../sfx';
import { simulateContest, type BattleEvent, type BattleLog, type ContestInput, type Side } from '../systems/battle';

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

const LEAD_IN = 1.2;
const CHAMP_X = 72;
const FOE_X = 206;
const GROUND_Y = 98;

/**
 * Contest v1: the battle is simulated up front (a pure function) and replayed here as a cutscene.
 * The player has no input except speed (×1, ×2, ×4) and skip.
 */
export class ContestScene extends Scene {
  readonly name = 'Contest';
  private log!: BattleLog;
  private tl = new Timeline();
  private time = 0;
  private shown = { champHp: 0, champMaxHp: 1, breath: 0, maxBreath: 1, ward: 0, foeHp: 0, foeMaxHp: 1 };
  private target = { ...this.shown };
  private champOffset = { x: 0 };
  private foeOffset = { x: 0 };
  private champFlash = 0;
  private foeFlash = 0;
  private shake = 0;
  private floaters: Floater[] = [];
  private particles: Particle[] = [];
  private banner: { text: string; color: string; life: number; side: Side } | null = null;
  private lastVerse = '';
  private bound = 0;
  private finished = false;
  private fx = new Rng('contest-fx');

  constructor(
    private readonly input: ContestInput,
    private readonly seed: string,
    private readonly onDone: (log: BattleLog) => void,
  ) {
    super();
  }

  override enter(): void {
    this.log = simulateContest(this.input, this.seed);
    const first = this.log.events[0]!.state;
    this.shown = { ...first };
    this.target = { ...first };
    for (const e of this.log.events) this.tl.at(LEAD_IN + e.t, () => this.apply(e));
    this.tl.at(LEAD_IN + this.log.duration + 1.2, () => this.finish());
    this.engine.debug.watch('contest', () => `${this.log.events.length} events, t=${this.tl.time.toFixed(1)}/${this.tl.duration.toFixed(1)} winner=${this.log.winner}`);
  }

  override exit(): void {
    this.engine.debug.unwatch('contest');
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    const s = this.log.events[this.log.events.length - 1]!.state;
    this.target = { ...s };
    if (this.log.winner === 'champion') sfx.win(this.engine.audio);
    else sfx.lose(this.engine.audio);
  }

  private posOf(side: Side): { x: number; y: number } {
    return side === 'champion' ? { x: CHAMP_X + 10, y: GROUND_Y + 4 } : { x: FOE_X + 18, y: GROUND_Y + 6 };
  }

  private float(side: Side, text: string, color: string): void {
    const p = this.posOf(side);
    // Stack above any fresh text at the same spot so simultaneous numbers don't overlap.
    const fresh = this.floaters.filter((f) => Math.abs(f.x - p.x) < 12 && f.life > 0.75).length;
    this.floaters.push({ x: p.x + this.fx.int(-3, 3), y: p.y - fresh * 10, text, color, life: 1.1 });
  }

  private burst(side: Side, color: string, n: number): void {
    const p = this.posOf(side);
    for (let i = 0; i < n; i++)
      this.particles.push({ x: p.x, y: p.y + 8, vx: this.fx.float(-40, 40), vy: this.fx.float(-60, -10), life: this.fx.float(0.4, 0.9), color });
  }

  /** Turn one log event into visuals and sound. The log's state snapshot drives the bars. */
  private apply(e: BattleEvent): void {
    this.target = { ...e.state };
    const audio = this.engine.audio;
    const now = this.tl.time;
    switch (e.kind) {
      case 'binding':
        this.bound = e.seconds;
        this.banner = { text: `You sing its origin. ${this.input.challenger.name} is bound!`, color: PAL.gold, life: 2.2, side: 'challenger' };
        sfx.word(audio);
        break;
      case 'attack': {
        const off = e.by === 'champion' ? this.champOffset : this.foeOffset;
        const dir = e.by === 'champion' ? 10 : -10;
        this.tl.tween(now, off, { x: dir }, 0.08, Ease.outQuad);
        this.tl.tween(now + 0.08, off, { x: 0 }, 0.18, Ease.inOutQuad);
        if (e.crit) {
          this.shake = 0.25;
          this.float('challenger', 'CRIT!', PAL.fire);
          sfx.crit(audio);
        } else sfx.hit(audio);
        break;
      }
      case 'damage':
        if (e.target === 'champion') this.champFlash = 0.12;
        else this.foeFlash = 0.12;
        if (e.amount > 0) this.float(e.target, `-${e.amount}`, e.target === 'champion' ? PAL.red : e.weakness ? PAL.fire : PAL.white);
        if (e.absorbed > 0) this.float('champion', `(${e.absorbed} warded)`, PAL.ice);
        if (e.weakness) this.float('challenger', 'Weakness!', PAL.amber);
        this.burst(e.target, e.target === 'champion' ? PAL.red : PAL.snowLight, e.weakness ? 10 : 5);
        break;
      case 'verse':
        this.lastVerse = e.verseId;
        this.banner = { text: e.name, color: PAL.gold, life: 1.4, side: 'champion' };
        this.burst('champion', PAL.gold, 12);
        sfx.verse(audio);
        break;
      case 'ability':
        this.banner = { text: e.name, color: PAL.copper, life: 1.4, side: 'challenger' };
        this.shake = 0.2;
        sfx.roar(audio);
        break;
      case 'heal':
        this.float(e.target, `+${e.amount}`, PAL.green);
        sfx.heal(audio);
        break;
      case 'ward':
        this.float('champion', `Ward ${e.amount}`, PAL.ice);
        break;
      case 'stun':
        this.float(e.target, 'Stunned', PAL.amber);
        this.bound = Math.max(this.bound, e.seconds);
        break;
      case 'weaken':
        this.float(e.target, `Weakened ${Math.round(e.pct * 100)}%`, PAL.verdigris);
        break;
      case 'enrage':
        this.float('challenger', 'Grows stronger!', PAL.red);
        break;
      case 'start':
      case 'end':
        break;
    }
  }

  update(dt: number): void {
    const { ui, input } = this.engine;
    this.time += dt;
    this.tl.update(dt);
    const sdt = dt * this.tl.speed;
    // Bars glide towards the latest snapshot.
    const k = 1 - Math.exp(-12 * sdt);
    for (const key of Object.keys(this.target) as (keyof typeof this.target)[]) this.shown[key] += (this.target[key] - this.shown[key]) * k;
    this.champFlash = Math.max(0, this.champFlash - sdt);
    this.foeFlash = Math.max(0, this.foeFlash - sdt);
    this.shake = Math.max(0, this.shake - sdt);
    this.bound = Math.max(0, this.bound - sdt);
    for (const f of this.floaters) {
      f.life -= sdt;
      f.y -= 18 * sdt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const p of this.particles) {
      p.life -= sdt;
      p.x += p.vx * sdt;
      p.y += p.vy * sdt;
      p.vy += 120 * sdt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    if (this.banner) {
      this.banner.life -= sdt;
      if (this.banner.life <= 0) this.banner = null;
    }

    this.updateHud();
    if (this.finished) {
      const won = this.log.winner === 'champion';
      const r = rect(80, 52, 160, 70);
      ui.panel(r, { title: won ? 'Victory' : 'Defeat' });
      const last = this.log.events[this.log.events.length - 1]!;
      const reason = last.kind === 'end' && last.reason === 'timeout' ? 'The night grew long; the stronger one stood.' : won ? `Driven back into the dark: ${this.input.challenger.name}.` : 'Hiillos falls. The darkness creeps closer.';
      ui.draw((g) => g.text(reason, r.x + r.w / 2, r.y + 18, { color: won ? PAL.gold : PAL.red, align: 'center', maxWidth: r.w - 12 }));
      ui.draw((g) => g.text(`Contest lasted ${this.log.duration.toFixed(1)} s`, r.x + r.w / 2, r.y + 40, { color: PAL.dim, align: 'center' }));
      if (ui.button('continue', rect(r.x + 45, r.y + r.h - 18, 70, 13), 'Continue', { hotkey: 'confirm' })) this.onDone(this.log);
      return;
    }
    const speeds = [1, 2, 4];
    speeds.forEach((s, i) => {
      if (ui.button(`speed${s}`, rect(214 + i * 22, 165, 20, 12), `×${s}`, { selected: this.tl.speed === s, tooltip: `Play at ${s}× speed` })) this.tl.speed = s;
    });
    if (ui.button('skip', rect(282, 165, 34, 12), 'Skip', { hotkey: 'cancel' }) || input.pressed('confirm')) {
      this.tl.skipToEnd();
      this.floaters = [];
      this.particles = [];
      this.banner = null;
      this.finish();
    }
  }

  private updateHud(): void {
    const { ui } = this.engine;
    const s = this.shown;
    const c = this.input.challenger;
    ui.panel(rect(4, 4, 124, 44));
    ui.label(this.input.loadout.champion.name, 9, 7, { color: PAL.amber });
    if (s.ward > 0.5) ui.label(`Ward ${Math.round(s.ward)}`, 123, 7, { color: PAL.ice, align: 'right' });
    ui.bar(rect(9, 18, 114, 11), s.champHp, s.champMaxHp, PAL.red, `${Math.round(s.champHp)}/${s.champMaxHp}`);
    ui.bar(rect(9, 32, 114, 11), s.breath, s.maxBreath, '#4a63b8', `Breath ${Math.floor(s.breath)}`);
    ui.panel(rect(192, 4, 124, 44));
    ui.label(c.name, 197, 7, { color: PAL.copper });
    ui.bar(rect(197, 18, 114, 11), s.foeHp, s.foeMaxHp, PAL.verdigris, `${Math.round(s.foeHp)}/${s.foeMaxHp}`);
    ui.label(`Weak: ${c.weaknesses.join(', ')}`, 197, 32, { color: PAL.dim });
    ui.label(`${this.input.originFragments}/3`, 311, 32, { color: this.input.originFragments >= 3 ? PAL.gold : PAL.copper, align: 'right' });
    // The song lineup, with the most recent verse highlighted.
    ui.panel(rect(4, 160, 200, 18));
    const verses = this.input.loadout.verses;
    ui.draw((g) => {
      if (verses.length === 0) {
        g.text('No verses: Hiillos fights with steel alone.', 8, 164, { color: PAL.dim });
        return;
      }
      let x = 8;
      for (let i = 0; i < verses.length; i++) {
        const v = verses[i]!;
        const label = `${i + 1}.${v.name}`;
        const w = g.font.measure(label);
        if (x + w > 192) {
          g.text('…', x, 164, { color: PAL.dim });
          break;
        }
        g.text(label, x, 164, { color: v.id === this.lastVerse ? PAL.gold : PAL.dim });
        x += w + 6;
      }
    });
  }

  render(g: Gfx): void {
    const sx = this.shake > 0 ? this.fx.int(-2, 2) : 0;
    const sy = this.shake > 0 ? this.fx.int(-1, 1) : 0;
    g.pushOffset(sx, sy);
    drawNightSky(g, 130, this.time, `contest-sky:${this.seed}`);
    drawLandscape(g, 130);
    // The singing stone between the two.
    g.fillRect(152, 104, 16, 26, PAL.stoneDark);
    g.fillRect(154, 102, 12, 26, PAL.stone);
    g.fillRect(158, 108, 4, 1, PAL.gold);
    g.fillRect(159, 109, 1, 6, PAL.gold);
    const champAlpha = this.finished && this.log.winner !== 'champion' ? 0.3 : 1;
    const foeAlpha = this.finished && this.log.winner === 'champion' ? 0.3 : 1;
    g.withAlpha(champAlpha, () => drawHiillos(g, CHAMP_X + this.champOffset.x, GROUND_Y, this.time, this.champFlash > 0));
    g.withAlpha(foeAlpha, () => drawChallenger(g, this.input.challenger.id, FOE_X + this.foeOffset.x, GROUND_Y, this.time, this.foeFlash > 0));
    if (this.bound > 0) {
      // Golden chains of song around a bound or stunned challenger.
      for (let i = 0; i < 6; i++) {
        const a = this.time * 3 + (i * Math.PI) / 3;
        g.fillRect(FOE_X + 18 + Math.cos(a) * 22, GROUND_Y + 14 + Math.sin(a) * 8, 2, 2, PAL.gold);
      }
    }
    for (const p of this.particles) g.withAlpha(Math.min(1, p.life * 2), () => g.pixel(p.x, p.y, p.color));
    for (const f of this.floaters) g.withAlpha(Math.min(1, f.life * 2), () => g.text(f.text, f.x, f.y, { color: f.color, align: 'center', shadow: PAL.void }));
    if (this.banner) {
      const bx = this.banner.side === 'champion' ? 90 : 230;
      g.withAlpha(Math.min(1, this.banner.life * 2), () =>
        g.text(this.banner!.text, bx, 66, { color: this.banner!.color, align: 'center', shadow: PAL.void, maxWidth: 150 }),
      );
    }
    if (this.tl.time < LEAD_IN) g.text('The contest begins at the singing stone…', 160, 52, { color: PAL.white, align: 'center', shadow: PAL.void });
    g.popOffset();
  }
}
