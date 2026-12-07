import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import type { ImageKey } from '../assets';
import { drawCardArt, drawIcon, drawNightSky, FOE_SPRITES, type IconKey } from '../art';
import { cardById, ELEMENTS, recipeElement, RECIPES, RESOURCES, resourcesShown, type Tag } from '../data/cards';
import { gearById } from '../data/gear';
import { drawStockRow } from './stockRow';
import { frostNote, wordsTooltip } from './wordsNote';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import { playLog } from '../playlog';
import { lore, recordBeaten, recordWords } from '../lore';
import { foeKnowledge, knowledgeText } from '../systems/duel';
import { actEnds, actOf, campaignDeck, campaignWon, challengerOf, duelInput, fallen, finale, finishMoon, gearSlots, talentPoints, type Campaign } from '../systems/campaign';
import { THE_SHORE } from '../data/saga';
import { Kantele } from '../music';
import { canCraft, craft, recipeFor, restoreAfterDuel, smithyAllows, type Journey } from '../systems/journey';
import { CAIRNS } from '../world/mapgen';
import { BoardScene } from './BoardScene';
import { DuelScene } from './DuelScene';
import { GrowScene } from './GrowScene';
import { TaleScene } from './TaleScene';
import { VisitScene, type Ending } from './VisitScene';
import { VillageScene } from './VillageScene';

/**
 * The village workshop on the last night of the moon: turn the storehouse into Hiillos's cards for this duel,
 * look over the deck, then face the challenger. What isn't crafted stays in the storehouse.
 */
export class ForgeScene extends Scene {
  readonly name = 'Forge';
  private sfx!: Sfx;
  private music!: Kantele;
  private time = 0;
  /** The workshop tab shown: an element, or null for the cards of no element. */
  private tab: Tag | null = ELEMENTS[0]!;

  constructor(
    private readonly c: Campaign,
    private readonly j: Journey,
  ) {
    super();
  }

  override enter(): void {
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.music = new Kantele(`${this.c.seed}:forge`, 0.5, 0.4);
    this.engine.music.play(null, 2);
    playLog.event('forge.start', { home: { ...this.c.home }, words: [...this.c.words], fragments: this.j.fragments, smithy: this.c.buildings.smithy });
  }

  /** The recipes known so far: each act's cards are learned in that act (`Recipe.act`). */
  private get recipes() {
    const act = actOf(Math.min(this.c.moon, 9));
    return RECIPES.filter((r) => (r.act ?? 1) <= act);
  }

  /** For the automated playtest: craft everything affordable, cheapest first. */
  autoCraft(): void {
    for (let again = true; again; ) {
      again = false;
      for (const r of this.recipes)
        if (this.c.crafted.length < gearSlots(this.c) && smithyAllows(r, this.c.buildings.smithy) && craft(this.c.home, r)) {
          this.c.crafted.push(r.card);
          again = true;
        }
    }
  }

  private uncraft(card: string): void {
    this.c.crafted.splice(this.c.crafted.lastIndexOf(card), 1);
    for (const r of RESOURCES) this.c.home[r] += recipeFor(card).needs[r] ?? 0;
  }

  update(dt: number): void {
    const { ui, scenes, assets, input } = this.engine;
    this.time += dt;
    this.music.update(this.engine.audio);
    const { c, j } = this;
    const home = c.home;

    // The storehouse.
    ui.panel(rect(12, 26, 300, 40), { title: 'Storehouse' });
    const shown = resourcesShown(actOf(c.moon), home);
    ui.draw((g) => drawStockRow(g, assets, shown, home, 22, 47, 284));

    // Recipes. The bigger smithy's are shown, locked, until it's built.
    const full = c.crafted.length >= gearSlots(c);
    ui.panel(rect(12, 70, 300, 236), { title: `Workshop: gear ${c.crafted.length}/${gearSlots(c)} (smithy ${c.buildings.smithy})` });
    // A tab per element (the human, after the eighth playtest: three or more cards for each), eight to a row, so the
    // elements Act III brings get theirs too.
    const recipes = this.recipes;
    const tabs = [...ELEMENTS, null].filter((el) => recipes.some((r) => recipeElement(r) === el));
    tabs.forEach((el, i) => {
      const label = el ? el[0]!.toUpperCase() + el.slice(1) : 'Other';
      const made = c.crafted.filter((id) => recipeElement(recipeFor(id)) === el).length;
      const tip = `${el ? `The ${el} cards.` : 'The cards of no element.'}${made ? ` ${made} crafted.` : ''}`;
      if (ui.button(`tab:${label}`, rect(16 + (i % 8) * 36, 86 + Math.floor(i / 8) * 18, 35, 16), label, { selected: this.tab === el, tooltip: tip })) {
        this.tab = el;
        this.sfx.click();
      }
    });
    const top = 86 + Math.ceil(tabs.length / 8) * 18 + 6;
    if (!tabs.includes(this.tab)) this.tab = tabs[0] ?? null;
    // Each row is as tall as its card text wraps (the human's Act II playtest: three-line texts ran into the next row).
    const font = this.engine.gfx.font;
    let y = top;
    recipes.filter((r) => recipeElement(r) === this.tab).forEach((recipe) => {
      const card = cardById(recipe.card);
      const count = this.c.crafted.filter((x) => x === recipe.card).length;
      const allowed = smithyAllows(recipe, c.buildings.smithy);
      const text = allowed ? card.text : `Needs smithy level ${recipe.smithy}.`;
      const rowY = y;
      y += Math.max(30, 11 + font.metrics.blockHeight(font.wrap(text, 204).length) + 8);
      ui.draw((g) =>
        g.withAlpha(allowed ? 1 : 0.5, () => {
          drawCardArt(g, assets, card.icon as ImageKey, 20, rowY);
          g.text(`${card.name} (${card.cost} breath)${count ? ` x${count}` : ''}`, 50, rowY, { color: count ? PAL.gold : PAL.white, shadow: PAL.void });
          g.text(text, 50, rowY + 11, { color: PAL.dim, shadow: PAL.void, maxWidth: 204 });
          let nx = 214;
          for (const r of RESOURCES) {
            const n = recipe.needs[r];
            if (!n) continue;
            drawIcon(g, assets, r as IconKey, nx, rowY + 6, 12);
            g.text(`${n}`, nx + 7, rowY + 1, { color: home[r] >= n ? PAL.white : PAL.red, shadow: PAL.void });
            nx += 22;
          }
        }),
      );
      const tip = full ? `Hiillos can carry ${gearSlots(c)} crafted cards. Take one apart to make room.` : `Craft ${card.name}.`;
      if (ui.button(`craft:${recipe.card}`, rect(258, rowY - 1, 24, 16), '+', { disabled: !allowed || full || !canCraft(home, recipe), tooltip: tip })) {
        craft(home, recipe);
        this.c.crafted.push(recipe.card);
        playLog.event('craft', { card: recipe.card, left: { ...home } });
        this.sfx.gather();
      }
      if (ui.button(`undo:${recipe.card}`, rect(284, rowY - 1, 22, 16), '-', { disabled: count === 0, tooltip: 'Take it apart again.' })) {
        this.uncraft(recipe.card);
        playLog.event('uncraft', { card: recipe.card, left: { ...home } });
        this.sfx.back();
      }
    });

    // Under the frost cards: whether they bite (the Act III playtest of v0.10 couldn't tell).
    if (this.tab === 'frost') {
      const frostY = y + 2;
      const known = j.words.includes('Frost');
      ui.draw((g) => g.text(frostNote(j.words), 20, frostY, { color: known ? PAL.green : PAL.amber, shadow: PAL.void, maxWidth: 284 }));
    }

    // The deck.
    const deck = campaignDeck(this.c, j.words, j.fragments);
    ui.panel(rect(322, 26, 306, 280), { title: `Hiillos's deck: ${deck.length} cards, ${j.words.length} words` });
    if (pointInRect(input.mouseX, input.mouseY, rect(322, 26, 306, 16))) ui.tooltip(wordsTooltip(j.words), 'forge:words', 0.2);
    const counts = new Map<string, number>();
    for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
    // Two columns of cards with their art while they fit; past that (a late run's deck held 22 kinds of card and ran
    // off the panel in the Act III playtest), one line each with a colour chip.
    const rows = Math.ceil(counts.size / 2);
    const space = 306 - 44 - 4;
    const rowH = Math.min(30, Math.floor(space / Math.max(1, rows)));
    const compact = rowH < 26;
    const lineH = compact ? Math.min(14, rowH) : rowH;
    const fit = (text: string, w: number) => {
      if (font.measure(text) <= w) return text;
      let t = text;
      while (t.length > 1 && font.measure(`${t}..`) > w) t = t.slice(0, -1);
      return `${t.trimEnd()}..`;
    };
    let row = 0;
    for (const [id, n] of counts) {
      const card = cardById(id);
      const x = 330 + (row % 2) * 148;
      const y = 44 + Math.floor(row / 2) * lineH;
      row++;
      const color = card.source === 'verse' ? PAL.gold : card.source === 'origin' ? PAL.copper : card.source === 'craft' ? PAL.green : PAL.white;
      ui.draw((g) => {
        if (compact) {
          g.fillRect(x, y + 2, 6, 6, color);
          const tail = ` x${n} (${card.cost})`;
          g.text(fit(card.name, 140 - 10 - font.measure(tail)), x + 10, y, { color, shadow: PAL.void });
          g.text(tail, x + 140 - font.measure(tail), y, { color: PAL.dim, shadow: PAL.void });
          return;
        }
        drawCardArt(g, assets, card.icon as ImageKey, x, y);
        g.text(`${card.name}`, x + 28, y + 2, { color, shadow: PAL.void, maxWidth: 116 });
        g.text(`x${n}  (${card.cost})`, x + 28, y + 13, { color: PAL.dim, shadow: PAL.void });
      });
      if (pointInRect(input.mouseX, input.mouseY, rect(x, y, 144, compact ? lineH : 26))) ui.tooltip(`${card.name} (${card.cost} breath): ${card.text}${card.tags.includes('frost') ? ` ${frostNote(j.words)}` : ''}`, `deck:${id}`, 0.2);
    }

    // The challenger, and going to meet it.
    const duel = duelInput(c, deck, j.fragments);
    const foe = duel.challenger;
    ui.draw((g) => {
      g.image(assets.image(FOE_SPRITES[foe.id]!.face), 0, 0, 38, 38, 12, 314);
      g.text(`${foe.name}: ${foe.vitality} vitality`, 56, 314, { color: PAL.copper, shadow: PAL.void });
      const weak = `${knowledgeText(foeKnowledge(foe, j.fragments, lore.beaten.includes(foe.id)))} Origin ${j.fragments}/${CAIRNS}. Hiillos: ${duel.startHp ?? duel.vitality}/${duel.vitality} vitality.`;
      g.text(weak, 56, 326, { color: PAL.dim, shadow: PAL.void, maxWidth: 300 });
    });
    if (ui.button('back', rect(364, 330, 100, 22), 'Back', { tooltip: 'Back to the village. The cards you crafted stay made.' })) {
      this.sfx.back();
      scenes.replace(new VillageScene(c, j, 'stone'));
    }
    const last = finale(c);
    if (ui.button('face', rect(470, 330, 158, 22), last ? 'To the Sampo shore' : 'Face the challenger', { hotkey: 'confirm' })) {
      this.sfx.click();
      playLog.event('forge.done', { crafted: [...this.c.crafted], unused: { ...home }, deck });
      const actEnd = actEnds(c);
      const act = actOf(c.moon);
      let lines: string[] = [];
      let sung = false;
      const reward = (outcome: 'won' | 'lost', sungIt: boolean, heroHp: number): string[] => {
        const foe = challengerOf(c).id;
        sung = sungIt;
        // What the moon's foes took for this duel comes back now: words a sorcerer bound, gear in the eagle's eyrie.
        const back = restoreAfterDuel(j);
        if (back.words.length || back.gear.length) playLog.event('restored', back);
        const returned = [
          ...back.words.map((w) => `The bound word "${w}" comes back to you.`),
          ...back.gear.map((g) => `The eagle's eyrie gives back ${gearById(g).name}.`),
        ];
        lines = [...finishMoon(c, outcome, heroHp), ...returned];
        recordWords(c.words); // for Old Hilja's Tally: words learned in any campaign can be remembered
        playLog.event('moon.result', { outcome, xp: c.hiillos.xp, home: { ...c.home }, sung, heroHp, wounds: c.wounds });
        if (fallen(c)) return ['The campaign is lost. What you learned stays in the lore book.'];
        recordBeaten(foe);
        if (last) return [];
        const grow = talentPoints(c.hiillos) > 0 ? ['Next, choose a talent for Hiillos.'] : [];
        // No act numbers here: the v0.8 playtest found "the last challenge of Act I" broke the spell.
        return [...lines, ...grow, ...(actEnd ? ['That night, someone comes in from the snow to Väinölä...'] : [])];
      };
      const ending: Ending = act === 1 ? 'act1' : act === 2 ? 'act2' : 'act3';
      const onward = () =>
        campaignWon(c)
          ? scenes.reset(new VisitScene(c, sung ? 'song' : 'steel'))
          : actEnd
          ? scenes.reset(new VisitScene(c, ending, lines))
          : scenes.replace(new BoardScene(c, false, lines));
      // A new level: pick the talent now (the v0.7 playtest), then go on. A fall ends the campaign at the fire.
      const next = () =>
        fallen(c) ? scenes.reset(new VisitScene(c, 'fall')) : !last && talentPoints(c.hiillos) > 0 ? scenes.replace(new GrowScene(c, onward)) : onward();
      const meet = new DuelScene(duel, `${c.seed}:moon${c.moon}`, next, reward);
      // The finale: the shore first (act3.md §5), then Louhi.
      if (last) scenes.replace(new TaleScene(THE_SHORE, () => scenes.replace(meet), { tale: 'shore', music: 'ruins', seed: c.seed }));
      else scenes.replace(meet);
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `forge:${this.c.seed}`);
    g.text(finale(this.c) ? 'Väinölä, the Last Night' : 'Väinölä, the last night of the moon', g.width / 2, 8, { color: PAL.gold, align: 'center', shadow: PAL.void });
  }
}
