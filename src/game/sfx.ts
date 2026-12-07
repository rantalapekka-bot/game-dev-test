import type { Assets } from '../engine/assets';
import type { AudioSystem } from '../engine/audio';
import type { FoeMove } from './data/cards';
import type { SoundKey } from './assets';
import { howlSamples, kanteleFlourish } from './music';

const SNOW: SoundKey[] = ['snow1', 'snow2', 'snow3', 'snow4'];
const CARDS: SoundKey[] = ['cardPlace1', 'cardPlace2', 'cardPlace3'];
const PAGES: SoundKey[] = ['bookFlip1', 'bookFlip2', 'bookFlip3'];
const RUSTLE: SoundKey[] = ['rustle1', 'rustle2'];

/** The sounds of work on the board (Sfx.work): one for each kind of timed action. */
export type WorkSound = 'chop' | 'rustle' | 'squelch' | 'pick' | 'ice' | 'pour' | 'fire';

let howlBuffer: AudioBuffer | null = null;

/**
 * Sound effects: recorded sounds from the Ninja Adventure pack, Kenney's packs and qubodup's snow steps (all CC0)
 * where they fit, and generated ones (synth, plucked kantele, the wolf's howl) where they don't.
 */
export class Sfx {
  /** Turns through the variants of a sound, so a step or a card never repeats the same sample twice running. */
  private turn = 0;

  constructor(
    private readonly audio: AudioSystem,
    private readonly assets: Assets,
  ) {}

  private play(key: SoundKey, volume = 1, rate = 1): void {
    this.audio.play(this.assets.sound(key), { volume, rate });
  }

  /** One of a set of variants, a little detuned each time. */
  private vary(keys: SoundKey[], volume: number): void {
    this.turn++;
    this.play(keys[this.turn % keys.length]!, volume, 0.94 + 0.04 * (this.turn % 4));
  }

  click(): void {
    this.play('accept', 0.6);
  }
  back(): void {
    this.play('cancel', 0.6);
  }
  /** A footstep in dry snow. */
  step(): void {
    this.vary(SNOW, 0.35);
  }
  gather(): void {
    this.play('coin', 0.5);
  }
  /**
   * Work under way on the board, repeated while a timed action runs (the v0.9 Act I playtest: "the generic action
   * sound is not good", the menu's long chime at every action's start): an axe on wood, rustling snow, a squelch in the
   * bog, a pick on ore, chipping the ice, water on the sauna's stones, a brand catching.
   */
  work(kind: WorkSound): void {
    switch (kind) {
      case 'chop':
        this.turn++;
        return this.play('woodChop', 0.55, 0.92 + 0.05 * (this.turn % 3));
      case 'rustle':
        return this.vary(RUSTLE, 0.45);
      case 'squelch':
        this.turn++;
        return this.play('squelch', 0.45, 0.85 + 0.05 * (this.turn % 3));
      case 'pick':
        this.turn++;
        return this.play('pick', 0.5, 1 + 0.05 * (this.turn % 3));
      case 'ice':
        this.turn++;
        return this.play('impact', 0.35, 1.15 + 0.05 * (this.turn % 3));
      case 'pour':
        return this.play('pour', 0.5);
      case 'fire':
        return this.camp();
    }
  }
  /** A fish pulled out through the ice. */
  splash(): void {
    this.play('splash', 0.5);
  }
  word(): void {
    kanteleFlourish(this.audio, [0, 2, 4, 7]);
  }
  fragment(): void {
    this.play('secret', 0.7);
    kanteleFlourish(this.audio, [4, 2, 0], 0.15);
  }
  camp(): void {
    this.play('fire', 0.25);
  }
  /** Stepping into a building. */
  door(): void {
    this.play('door', 0.5);
  }
  levelUp(): void {
    this.play('levelUp', 0.7);
  }
  bookOpen(): void {
    this.play('bookOpen', 0.6);
  }
  bookClose(): void {
    this.play('bookClose', 0.6);
  }
  page(): void {
    this.vary(PAGES, 0.55);
  }
  shuffle(): void {
    this.play('cardShuffle', 0.6);
  }
  cardPlay(): void {
    this.vary(CARDS, 0.6);
  }
  cardDraw(): void {
    this.play('cardSlide', 0.45);
  }
  hit(heavy = false): void {
    this.play(heavy ? 'impact' : 'hit', 0.7);
  }
  block(): void {
    this.play('block', 0.6);
  }
  heal(): void {
    this.play('heal', 0.6);
  }
  verse(): void {
    this.play('magic', 0.6);
  }
  origin(): void {
    this.play('spirit', 0.8);
  }
  /** A wolf's howl, far off. */
  howl(volume = 0.35): void {
    const ctx = this.audio.context();
    if (!ctx) return;
    howlBuffer ??= this.audio.makeBuffer(howlSamples(ctx.sampleRate));
    this.audio.play(howlBuffer, { volume, rate: 0.96 + 0.04 * (this.turn++ % 3) });
  }
  /** The challenger's move, in its own voice where it has one. */
  foeMove(foe: string, move: FoeMove): void {
    const attacks = move.effects.some((x) => x.kind === 'attack' || x.kind === 'echo');
    if (move.effects.some((x) => x.kind === 'fever')) this.play('strange', 0.6);
    else if ((foe === 'wolves' || foe === 'hounds') && move.effects.some((x) => x.kind === 'strength')) this.howl(0.5);
    else if (foe === 'swan' && attacks) this.play('wings', 0.6);
    else if ((foe === 'pike-mother' || foe === 'iku-turso') && attacks) this.play('water', 0.6);
    else if (attacks) this.play('slash', 0.6);
  }
  // v0.10 (the combat-art block): the apprentice's fights (docs/design/combat.md). The shield's block is block() above.
  /** The axe swung: a heavy whoosh, pitched a little differently each time. */
  swing(): void {
    this.turn++;
    this.play('axeSwing', 1, 0.9 + 0.06 * (this.turn % 3));
  }
  /** The axe striking a foe: a chop, fuller for a full-gauge swing. */
  hitFoe(full = true): void {
    this.play('chop', full ? 0.8 : 0.5, full ? 0.9 : 1.1);
  }
  /** The apprentice hit: a dull thud. */
  hurt(): void {
    this.play('thud', 0.8);
  }
  /** A para snatching something from the pack: a quick dart, and a falling run on the kantele. */
  steal(): void {
    this.play('dart', 0.55, 1.3);
    kanteleFlourish(this.audio, [7, 4, 2], 0.06);
  }
  win(): void {
    this.play('success', 0.8);
  }
  lose(): void {
    this.play('gameOver', 0.8);
  }
}
