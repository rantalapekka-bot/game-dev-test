import type { Gfx } from '../../engine/gfx';
import { LightLayer } from '../../engine/light';
import { pointInRect, rect, type Rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import type { ImageKey } from '../assets';
import { Dir, drawCardArt, drawCharacter, drawNightSky, drawSite, drawWinterGround, FOE_SPRITES } from '../art';
import { cardById, HERO, type CardDef, type FoeMove, type Tag } from '../data/cards';
import { lore } from '../lore';
import { CHALLENGER_TALK } from '../data/talk';
import { PAL } from '../palette';
import { duelTrack } from '../music';
import { Sfx } from '../sfx';
import { playLog } from '../playlog';
import {
  autoPlayRound,
  canPlay,
  cardCost,
  cardDamage,
  echoAmount,
  effectAmount,
  endRound,
  feverBurn,
  foeAttackAmount,
  foeKnowledge,
  knowledgeText,
  knownChallenger,
  playCard,
  startDuel,
  tagMultiplier,
  type DuelEvent,
  type DuelInput,
  type DuelState,
  type Target,
} from '../systems/duel';

const GROUND = 236;
const HERO_X = 140;
const FOE_X = 470;
const CARD_W = 84;
const CARD_H = 112;
const HAND_Y = 360 - CARD_H - 6;
const HAND_RIGHT = 536;

/** How long each kind of event holds the stage, in seconds. */
const BEAT: Record<DuelEvent['type'], number> = {
  round: 0.25,
  draw: 0.05,
  play: 0.12,
  damage: 0.3,
  block: 0.2,
  heal: 0.25,
  breath: 0.15,
  status: 0.35,
  foeMove: 0.35,
  stunned: 0.5,
  intent: 0.15,
  end: 0.6,
};

interface Floater {
  text: string;
  target: Target;
  color: string;
  age: number;
  slot: number;
}

/** Redraw a sprite additively, so only its own pixels light up (a hit flash). */
function flash(g: Gfx, amount: number, draw: () => void): void {
  const prev = g.ctx.globalCompositeOperation;
  g.ctx.globalCompositeOperation = 'lighter';
  g.withAlpha(Math.min(1, amount * 0.8), draw);
  g.ctx.globalCompositeOperation = prev;
}

const SOURCE_COLOR: Record<CardDef['source'], string> = { base: '#7d8fd0', craft: PAL.green, verse: PAL.gold, origin: PAL.copper, curse: PAL.red };

/**
 * The contest as a card duel (rules in systems/duel.ts). The rules resolve instantly; this scene replays their
 * events one beat at a time, keeping its own displayed numbers in step with the animation.
 */
export class DuelScene extends Scene {
  readonly name = 'Duel';
  private state!: DuelState;
  private queue: DuelEvent[] = [];
  private beat = 0;
  private shown = { heroHp: 0, heroBlock: 0, foeHp: 0, foeBlock: 0 };
  private intent!: FoeMove;
  private floaters: Floater[] = [];
  private time = 0;
  private shake = 0;
  private heroLunge = 0;
  private foeLunge = 0;
  private heroFlash = 0;
  private foeFlash = 0;
  private caption = '';
  private captionAge = 99;
  private light!: LightLayer;
  private sfx!: Sfx;
  /** Elements Hiillos has struck it with this duel: how it took them is now known (see foeKnowledge). */
  private tried: Tag[] = [];

  constructor(
    private readonly input: DuelInput,
    private readonly seed: string,
    private readonly onDone: () => void,
    /** Called once when the duel ends (the campaign's XP and wounds); its lines are shown with the result. */
    private readonly reward?: (outcome: 'won' | 'lost') => string[],
  ) {
    super();
  }

  private rewardLines: string[] | null = null;
  /** The challenger's arrival, said before the first card (data/talk.ts). */
  private opening = true;

  override enter(): void {
    const { state, events } = startDuel(this.input, this.seed);
    this.state = state;
    this.shown = { heroHp: state.hero.hp, heroBlock: 0, foeHp: state.foe.hp, foeBlock: 0 };
    this.intent = state.foe.intent;
    playLog.event('duel.start', {
      challenger: this.input.challenger.id,
      deck: [...this.input.deck],
      vitality: this.input.vitality,
      fragments: this.input.fragments,
      seed: this.seed,
    });
    this.enqueue('start', events);
    this.light = new LightLayer(this.engine.width, this.engine.height);
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.engine.music.play(duelTrack(this.input.challenger.act), 1.5);
    this.sfx.shuffle();
    this.engine.debug.watch('duel', () => `round ${this.state.round} hero ${this.state.hero.hp} foe ${this.state.foe.hp} ${this.state.outcome}`);
  }

  override exit(): void {
    this.engine.debug.unwatch('duel');
  }

  /** For the automated playtest. */
  get duel(): DuelState {
    return this.state;
  }

  get idle(): boolean {
    return this.queue.length === 0;
  }

  /** For the automated playtest: play a round with the simple auto-player. */
  autoplayRound(): void {
    this.opening = false;
    this.enqueue('auto', [...autoPlayRound(this.state), ...endRound(this.state)]);
  }

  /** Queue rule events for presenting, and log them with the state they left behind. */
  private enqueue(cause: string, events: DuelEvent[], card?: string): void {
    this.queue.push(...events);
    const st = this.state;
    playLog.event('duel.step', {
      cause,
      card,
      round: st.round,
      hero: { hp: st.hero.hp, block: st.hero.block, breath: st.hero.breath },
      foe: { hp: st.foe.hp, block: st.foe.block, strength: st.foe.strength, intent: st.foe.intent.id },
      hand: [...st.hand],
      events,
    });
    if (events.some((e) => e.type === 'end'))
      playLog.event('duel.end', { outcome: st.outcome, round: st.round, heroHp: st.hero.hp, foeHp: st.foe.hp, challenger: st.challenger.id });
  }

  private present(e: DuelEvent): void {
    const s = this.shown;
    switch (e.type) {
      case 'round':
        s.heroBlock = 0;
        break;
      case 'play': {
        const c = cardById(e.card);
        this.say(c.name);
        if (c.source === 'verse') this.sfx.verse();
        else if (c.source === 'origin') this.sfx.origin();
        else this.sfx.cardPlay();
        if (c.effects.some((x) => x.kind === 'damage' || x.kind === 'origin')) this.heroLunge = 1;
        break;
      }
      case 'damage':
        if (e.target === 'foe') {
          s.foeHp -= e.amount;
          s.foeBlock -= e.blocked;
          this.foeFlash = 1;
        } else {
          s.heroHp -= e.amount;
          s.heroBlock -= e.blocked;
          this.heroFlash = 1;
        }
        if (e.amount > 0) {
          this.float(e.target, `-${e.amount}${e.weak ? ' weak!' : e.resisted ? ' resisted' : ''}`, e.target === 'foe' ? (e.weak ? PAL.gold : PAL.white) : PAL.red);
          this.sfx.hit(e.amount >= 12);
          this.shake = Math.min(1, e.amount / 15);
        }
        if (e.blocked > 0) {
          this.float(e.target, `${e.blocked} blocked`, PAL.ice);
          if (e.amount === 0) this.sfx.block();
        }
        break;
      case 'block':
        if (e.target === 'hero') s.heroBlock += e.amount;
        else s.foeBlock += e.amount;
        this.float(e.target, `+${e.amount} block`, PAL.ice);
        this.sfx.block();
        break;
      case 'heal':
        if (e.target === 'hero') s.heroHp += e.amount;
        else s.foeHp += e.amount;
        this.float(e.target, `+${e.amount}`, PAL.green);
        this.sfx.heal();
        break;
      case 'breath':
        this.float('hero', `+${e.amount} breath`, PAL.ice);
        break;
      case 'status':
        this.float(e.target, e.text, PAL.amber);
        break;
      case 'foeMove':
        s.foeBlock = 0;
        this.say(`${this.state.challenger.name}: ${e.move.name}`);
        if (e.move.effects.some((x) => x.kind === 'attack' || x.kind === 'echo')) this.foeLunge = 1;
        this.sfx.foeMove(this.state.challenger.id, e.move);
        break;
      case 'stunned':
        s.foeBlock = 0;
        this.say(`${this.state.challenger.name} is bound and can't act!`);
        break;
      case 'intent':
        this.intent = e.move;
        break;
      case 'draw':
        if (e.cards.length) this.sfx.cardDraw();
        break;
      case 'end':
        if (e.outcome === 'won') this.sfx.win();
        else this.sfx.lose();
        break;
    }
  }

  private say(text: string): void {
    this.caption = text;
    this.captionAge = 0;
  }

  private float(target: Target, text: string, color: string): void {
    const live = this.floaters.filter((f) => f.target === target && f.age < 1.2);
    const slot = live.length ? Math.max(...live.map((f) => f.slot)) + 1 : 0;
    this.floaters.push({ text, target, color, age: 0, slot });
  }

  update(dt: number): void {
    const { ui, input } = this.engine;
    this.time += dt;
    this.captionAge += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    this.heroLunge = Math.max(0, this.heroLunge - dt * 4);
    this.foeLunge = Math.max(0, this.foeLunge - dt * 3);
    this.heroFlash = Math.max(0, this.heroFlash - dt * 5);
    this.foeFlash = Math.max(0, this.foeFlash - dt * 5);
    for (const f of this.floaters) f.age += dt;
    this.floaters = this.floaters.filter((f) => f.age < 1.4);

    // Play out queued events, one beat each.
    this.beat -= dt;
    while (this.beat <= 0 && this.queue.length > 0) {
      const e = this.queue.shift()!;
      this.present(e);
      this.beat += BEAT[e.type];
    }
    if (this.queue.length === 0) {
      const st = this.state;
      this.shown = { heroHp: st.hero.hp, heroBlock: st.hero.block, foeHp: st.foe.hp, foeBlock: st.foe.block };
    }

    this.updatePanels();
    if (this.opening) return this.updateOpening();
    if (this.state.outcome !== 'ongoing') {
      if (this.idle) this.updateResult();
      return;
    }

    // The hand: only while nothing is playing out.
    const st = this.state;
    if (this.idle) {
      const n = st.hand.length;
      const step = n > 1 ? Math.min(CARD_W + 6, (HAND_RIGHT - 8 - CARD_W) / (n - 1)) : 0;
      const x0 = Math.round((HAND_RIGHT + 8 - (step * (n - 1) + CARD_W)) / 2);
      let hovered = -1;
      for (let i = n - 1; i >= 0; i--) {
        const r = rect(Math.round(x0 + i * step), HAND_Y, CARD_W, CARD_H);
        if (hovered < 0 && pointInRect(input.mouseX, input.mouseY, r)) hovered = i;
      }
      const hand = [...st.hand];
      let play = -1;
      for (let i = 0; i < n; i++) {
        const id = hand[i]!;
        const playable = canPlay(st, i);
        const r = rect(Math.round(x0 + i * step), HAND_Y - (i === hovered ? 10 : 0), CARD_W, CARD_H);
        ui.block(r);
        ui.draw((g) => this.drawCard(g, cardById(id), r, playable, i === hovered));
        if (i === hovered) {
          ui.tooltip(`${cardById(id).name}: ${cardById(id).text}${playable ? '' : ' (not enough breath)'}`, `card:${i}:${id}`, 0.6);
          if (input.mousePressed(0) && playable) play = i;
        }
      }
      // Play after drawing the hand, so the loop above never sees the hand change under it.
      if (play >= 0) {
        const played = cardById(hand[play]!);
        // A one-element attack shows how the foe takes that element (a two-element one could be either).
        if (played.tags.length === 1 && played.effects.some((e) => e.kind === 'damage') && !this.tried.includes(played.tags[0]!)) this.tried.push(played.tags[0]!);
        this.enqueue('play', playCard(st, play), hand[play]);
        this.beat = 0;
      }
      const burn = feverBurn(st);
      const endTip = `Discard your hand. ${st.challenger.name} acts, then you draw ${HERO.handSize} new cards. (E)${burn ? ` The fevers left in your hand burn you for ${burn}.` : ''}`;
      if (ui.button('end-round', rect(548, 320, 84, 24), 'End round', { hotkey: 'endDay', tooltip: endTip })) {
        this.sfx.click();
        this.enqueue('endRound', endRound(st));
        this.beat = 0;
      }
    }
    ui.draw((g) => {
      g.text(`Deck ${st.drawPile.length}`, 548, HAND_Y + 6, { color: PAL.dim, shadow: PAL.void });
      g.text(`Discard ${st.discard.length}`, 548, HAND_Y + 18, { color: PAL.dim, shadow: PAL.void });
      if (st.exhausted.length) g.text(`Used up ${st.exhausted.length}`, 548, HAND_Y + 30, { color: PAL.dim, shadow: PAL.void });
    });
  }

  /** What Hiillos knows of the challenger's weaknesses and resistances. */
  private knowledge() {
    return foeKnowledge(this.state.challenger, this.state.fragments, lore.beaten.includes(this.state.challenger.id), this.tried);
  }

  /** What a card will do right now, in a few short lines. */
  private cardLines(c: CardDef): { text: string; color: string }[] {
    const st = this.state;
    const known = knownChallenger(st.challenger, this.knowledge());
    const { weak, resisted } = tagMultiplier(c.tags, known);
    const out: { text: string; color: string }[] = [];
    const dmg = cardDamage(st, c, known);
    const dmgColor = weak ? PAL.gold : resisted ? PAL.red : PAL.white;
    for (const e of c.effects) {
      if (e.kind === 'damage') out.push({ text: `Deal ${Math.round(dmg / (e.hits ?? 1))}${e.hits ? ` x${e.hits}` : ''}${weak ? '!' : ''}`, color: dmgColor });
      if (e.kind === 'origin') out.push({ text: st.fragments ? `Deal ${dmg}` : 'No fragments', color: st.fragments ? dmgColor : PAL.dim });
      if (e.kind === 'block') out.push({ text: `Block ${effectAmount(st, c, e)}`, color: PAL.ice });
      if (e.kind === 'heal') out.push({ text: `Heal ${effectAmount(st, c, e)}`, color: PAL.green });
      if (e.kind === 'breath') out.push({ text: `+${e.amount} breath`, color: PAL.ice });
      if (e.kind === 'draw') out.push({ text: `Draw ${e.amount}`, color: PAL.white });
      if (e.kind === 'weaken') out.push({ text: `Foe -${Math.round(e.pct * 100)}% x${e.rounds}`, color: PAL.amber });
      if (e.kind === 'stun') out.push({ text: 'Foe loses turn', color: PAL.amber });
      if (e.kind === 'cleanse') out.push({ text: 'Cleanse', color: PAL.green });
      if (e.kind === 'sap') out.push({ text: `Foe -${e.amount} atk`, color: PAL.amber });
    }
    if (c.burn) out.push({ text: `Burns ${c.burn}`, color: PAL.red });
    else if (c.exhaust) out.push({ text: 'Once', color: PAL.dim });
    return out;
  }

  private drawCard(g: Gfx, c: CardDef, r: Rect, playable: boolean, hovered: boolean): void {
    const { assets } = this.engine;
    const a = playable ? 1 : 0.55;
    g.withAlpha(a, () => {
      g.fillRect(r.x + 2, r.y + 2, r.w, r.h, PAL.void);
      g.rect(r, hovered ? PAL.night3 : PAL.night2, SOURCE_COLOR[c.source]);
      g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2, hovered ? PAL.fire : PAL.night3);
      drawCardArt(g, assets, c.icon as ImageKey, r.x + (r.w - 48) / 2, r.y + 8, 2);
      // Breath cost.
      g.fillCircle(r.x + 10, r.y + 10, 7, PAL.void);
      g.fillCircle(r.x + 10, r.y + 10, 6, playable ? PAL.dusk : PAL.night3);
      const cost = cardCost(this.state, c);
      g.text(`${cost}`, r.x + 10, r.y + 5, { color: cost > c.cost ? PAL.red : PAL.white, align: 'center' });
      const nameH = g.text(c.name, r.x + r.w / 2, r.y + 59, { color: SOURCE_COLOR[c.source], align: 'center', maxWidth: r.w - 8, shadow: PAL.void });
      let y = r.y + 61 + nameH;
      for (const l of this.cardLines(c)) {
        g.text(l.text, r.x + r.w / 2, y, { color: l.color, align: 'center', shadow: PAL.void });
        y += 11;
      }
    });
  }

  private updatePanels(): void {
    const { ui, assets, input } = this.engine;
    const st = this.state;
    const s = this.shown;
    // Hiillos.
    ui.panel(rect(8, 8, 226, 62));
    ui.bar(rect(56, 26, 170, 12), s.heroHp, st.hero.maxHp, PAL.red, `${Math.max(0, s.heroHp)}/${st.hero.maxHp}`);
    ui.draw((g) => {
      g.image(assets.image('hiillosFace'), 0, 0, 38, 38, 14, 14);
      g.text('Hiillos', 56, 13, { color: PAL.amber, shadow: PAL.void });
      if (s.heroBlock > 0) g.text(`Block ${s.heroBlock}`, 226, 13, { color: PAL.ice, align: 'right', shadow: PAL.void });
      const ails = [st.hero.venom ? `Venom ${st.hero.venom}` : '', st.hero.muted ? 'Mocked' : ''].filter(Boolean).join(' ');
      if (ails) g.text(ails, 226, 45, { color: PAL.red, align: 'right', shadow: PAL.void });
      g.text('Breath', 56, 45, { color: PAL.dim, shadow: PAL.void });
      const max = Math.max(HERO.breath, st.hero.breath);
      for (let i = 0; i < max; i++) {
        g.fillCircle(100 + i * 14, 50, 5, PAL.void);
        g.fillCircle(100 + i * 14, 50, 4, i < st.hero.breath ? PAL.ice : PAL.night3);
      }
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(8, 40, 226, 30)))
      ui.tooltip(`Breath pays for cards. Hiillos has ${HERO.breath} each round.`, 'duel:breath', 0.3);

    // The challenger.
    const foe = st.challenger;
    const sprite = FOE_SPRITES[foe.id]!;
    const know = this.knowledge();
    ui.panel(rect(406, 8, 226, 62));
    ui.bar(rect(414, 26, 170, 12), s.foeHp, st.foe.maxHp, PAL.verdigris, `${Math.max(0, s.foeHp)}/${st.foe.maxHp}`);
    ui.draw((g) => {
      g.image(assets.image(sprite.face), 0, 0, 38, 38, 588, 14);
      g.text(foe.name, 414, 13, { color: PAL.copper, shadow: PAL.void });
      if (s.foeBlock > 0) g.text(`Block ${s.foeBlock}`, 584, 45, { color: PAL.ice, align: 'right', shadow: PAL.void });
      if (st.foe.strength > 0) g.text(`+${st.foe.strength} atk`, 414, 56, { color: PAL.red, shadow: PAL.void });
      g.text(`Weak: ${[...know.weaknesses, ...(know.allWeak ? [] : ['?'])].join(', ')}`, 414, 44, { color: PAL.gold, shadow: PAL.void });
    });
    if (pointInRect(input.mouseX, input.mouseY, rect(406, 8, 226, 62)))
      ui.tooltip(
        `${foe.description} ${knowledgeText(know)} Weakness: +50% damage, resistance: -50%.${know.allWeak && know.allResists ? '' : ' Its origin tells more, and so does striking it with an element.'}`,
        'duel:foe',
        0.3,
      );

    // What it will do next (telegraphed).
    if (st.outcome === 'ongoing') {
      const parts: string[] = [];
      for (const e of this.intent.effects) {
        if (e.kind === 'attack') parts.push(`attack ${foeAttackAmount(st, e.amount)}${e.hits ? ` x${e.hits}` : ''}`);
        if (e.kind === 'block') parts.push(`block ${e.amount}`);
        if (e.kind === 'strength') parts.push(`+${e.amount} attack`);
        if (e.kind === 'chill') parts.push(`chill (-${e.amount} breath)`);
        if (e.kind === 'echo') parts.push(`echo your last verse ${foeAttackAmount(st, echoAmount(st, e))}`);
        if (e.kind === 'fever') parts.push(`${e.count} fever${e.count > 1 ? 's' : ''} into your deck`);
        if (e.kind === 'mute') parts.push('verses cost +1');
        if (e.kind === 'rot') parts.push(`rot (-${e.amount} max vitality)`);
        if (e.kind === 'drowse') parts.push(`draw ${e.amount} fewer`);
        if (e.kind === 'toll') parts.push('takes your dearest card');
        if (e.kind === 'venom') parts.push(`venom +${e.amount}`);
      }
      const next = this.intent.next ? ` Then: ${foe.moves.find((m) => m.id === this.intent.next)?.name}!` : '';
      const text = st.foe.stunned ? 'Bound: loses its next action' : `Next: ${this.intent.name}: ${parts.join(', ')}.${next}`;
      const danger = this.intent.effects.some((e) => e.kind === 'attack' || e.kind === 'echo') && !st.foe.stunned;
      ui.panel(rect(406, 74, 226, 30));
      ui.draw((g) => g.text(text, 414, 79, { color: danger ? PAL.red : PAL.amber, maxWidth: 212, shadow: PAL.void }));
    }
  }

  /** For the automated playtest: past the challenger's arrival, to the cards. */
  begin(): void {
    this.opening = false;
  }

  /** The challenger arrives at the singing stone and speaks (or, the beasts, is seen), before the first card. */
  private updateOpening(): void {
    const { ui, gfx, input } = this.engine;
    const foe = this.state.challenger;
    const text = CHALLENGER_TALK[foe.id]?.before ?? foe.description;
    const w = 340;
    const h = gfx.font.metrics.blockHeight(gfx.font.wrap(text, w - 24).length) + 64;
    const r = rect(320 - w / 2, 118, w, h);
    ui.panel(r, { title: `${foe.name} comes to the stone` });
    ui.draw((g) => g.text(text, r.x + 12, r.y + 24, { color: text.startsWith('"') ? PAL.gold : PAL.white, maxWidth: w - 24, shadow: PAL.void }));
    if (ui.button('duel:begin', rect(r.x + w / 2 - 60, r.y + h - 26, 120, 18), 'Sing!', { hotkey: 'confirm' }) || input.pressed('interact')) {
      this.sfx.click();
      this.opening = false;
      playLog.event('duel.begin', { challenger: foe.id });
    }
  }

  private updateResult(): void {
    const { ui } = this.engine;
    const won = this.state.outcome === 'won';
    this.rewardLines ??= this.reward?.(won ? 'won' : 'lost') ?? [];
    const name = this.state.challenger.name;
    const said = CHALLENGER_TALK[this.state.challenger.id];
    // What the challenger says (or does) as the duel ends, then the plain facts, then the campaign's lines.
    const lines: { text: string; color: string }[] = [
      ...(said ? [{ text: won ? said.beaten : said.victorious, color: PAL.white }] : []),
      won
        ? { text: `${name} is driven back into the dark. Hiillos stands with ${this.state.hero.hp} vitality left after ${this.state.round} rounds.`, color: PAL.gold }
        : { text: `Hiillos falls. ${name} goes on into the land, and the village pays for it.`, color: PAL.dim },
      ...this.rewardLines.map((text) => ({ text, color: PAL.white })),
    ];
    const font = this.engine.gfx.font;
    const w = 340;
    const height = (s: string) => font.metrics.blockHeight(font.wrap(s, w - 24).length);
    const r = rect(320 - w / 2, 60, w, lines.reduce((sum, l) => sum + height(l.text) + 8, 0) + 62);
    ui.panel(r, { title: won ? 'Victory' : 'Defeat' });
    ui.draw((g) => {
      let y = r.y + 24;
      for (const l of lines) {
        g.text(l.text, r.x + r.w / 2, y, { color: l.color, align: 'center', maxWidth: r.w - 24, shadow: PAL.void });
        y += height(l.text) + 8;
      }
    });
    if (ui.button('continue', rect(r.x + r.w / 2 - 60, r.y + r.h - 28, 120, 20), 'Continue', { hotkey: 'confirm' })) {
      this.sfx.click();
      playLog.event('duel.leave', { outcome: this.state.outcome });
      this.onDone();
    }
  }

  // ---------------------------------------------------------------- render

  render(g: Gfx): void {
    const { assets } = this.engine;
    const st = this.state;
    const sx = this.shake > 0 ? Math.round(Math.sin(this.time * 60) * this.shake * 3) : 0;
    g.pushOffset(sx, 0);
    drawNightSky(g, GROUND, this.time, `duel:${this.seed}`);
    drawWinterGround(g, assets, GROUND, `duel:${this.seed}`);
    // The singing stone between them.
    drawSite(g, assets, 'runestone', 304, GROUND - 26, false);

    // Hiillos.
    const heroDead = st.outcome === 'lost' && this.idle;
    const hx = HERO_X + Math.round(Math.sin(this.heroLunge * Math.PI) * 24);
    g.withAlpha(heroDead ? 0.3 : 1, () =>
      drawCharacter(g, assets.image('hiillos'), hx - 24, GROUND - 44, Dir.Right, { attack: this.heroLunge > 0.2, walkFrame: Math.floor(this.time * 2) % 2 }, { scale: 3 }),
    );
    if (this.heroFlash > 0)
      flash(g, this.heroFlash, () => drawCharacter(g, assets.image('hiillos'), hx - 24, GROUND - 44, Dir.Right, { attack: this.heroLunge > 0.2 }, { scale: 3 }));

    // The challenger (the wolves come as a pack of three).
    const foeDead = st.outcome === 'won' && this.idle;
    const sp = FOE_SPRITES[st.challenger.id]!;
    const img = assets.image(sp.image);
    const frame = Math.floor(this.time * sp.fps) % sp.frames;
    const fw = sp.frameW * sp.scale;
    const fh = sp.frameH * sp.scale;
    const fx = FOE_X - Math.round(Math.sin(this.foeLunge * Math.PI) * 40);
    const copies = sp.pack ? [[-30, -8], [26, -4], [0, 4]] : [[0, 0]];
    // Pack sheets run their frames along a row; character and monster sheets down a column (one per facing).
    const [srcX, srcY] = sp.col === undefined ? [frame * sp.frameW, 0] : [sp.col * sp.frameW, frame * sp.frameH];
    const drawFoe = () => {
      for (const [ox, oy] of copies) g.image(img, srcX, srcY, sp.frameW, sp.frameH, fx - fw / 2 + ox!, GROUND - fh + 4 + oy!, { scale: sp.scale, flipX: sp.flip });
    };
    g.withAlpha(foeDead ? 0.25 : 1, drawFoe);
    if (this.foeFlash > 0) flash(g, this.foeFlash, drawFoe);
    g.popOffset();

    // Night, with Hiillos's own ember-light.
    this.light.render(g, PAL.night, 0.5, [
      { x: hx, y: GROUND - 24, radius: 110 + (Math.floor(this.time * 6) % 2) * 3, intensity: 0.9 },
      { x: 320, y: GROUND - 20, radius: 70, intensity: 0.5 },
      { x: FOE_X, y: GROUND - 30, radius: 90, intensity: 0.6 },
    ]);

    // Floating numbers, stacked so they don't overlap.
    for (const f of this.floaters) {
      const x = f.target === 'hero' ? HERO_X : FOE_X;
      const y = GROUND - 70 - f.slot * 12 - Math.round(f.age * 18);
      g.withAlpha(Math.min(1, (1.4 - f.age) * 3), () => g.text(f.text, x, y, { color: f.color, align: 'center', shadow: PAL.void }));
    }
    if (this.captionAge < 1.6)
      g.withAlpha(Math.min(1, (1.6 - this.captionAge) * 2), () => g.text(this.caption, 320, 118, { color: PAL.white, align: 'center', scale: 2, shadow: PAL.void }));
    if (st.outcome === 'ongoing') g.text(`Round ${st.round}`, 320, 12, { color: PAL.dim, align: 'center', shadow: PAL.void });
  }
}
