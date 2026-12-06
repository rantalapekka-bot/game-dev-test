import type { Gfx } from '../../engine/gfx';
import { pointInRect, rect } from '../../engine/math';
import { Scene } from '../../engine/scene';
import type { ImageKey } from '../assets';
import { drawCardArt, drawIcon, drawNightSky, FOE_SPRITES, type IconKey } from '../art';
import { cardById, HERO, RECIPES, RESOURCES } from '../data/cards';
import { Kantele } from '../music';
import { PAL } from '../palette';
import { Sfx } from '../sfx';
import { playLog } from '../playlog';
import { buildDeck, canCraft, craft, recipeFor, type Journey, type Stock } from '../systems/journey';
import { CAIRNS } from '../world/mapgen';
import { DuelScene } from './DuelScene';
import { TitleScene } from './TitleScene';

/**
 * The village workshop on the last night of the moon: turn what was brought home into Hiillos's cards,
 * look over the deck, then face the challenger.
 */
export class ForgeScene extends Scene {
  readonly name = 'Forge';
  private crafted: string[] = [];
  private home!: Stock;
  private sfx!: Sfx;
  private music!: Kantele;
  private time = 0;

  constructor(private readonly j: Journey) {
    super();
  }

  override enter(): void {
    this.home = { ...this.j.home };
    this.sfx = new Sfx(this.engine.audio, this.engine.assets);
    this.music = new Kantele(`${this.j.seed}:forge`, 0.5, 0.4);
    this.engine.audio.playMusic(null, 2);
    playLog.event('forge.start', { home: { ...this.j.home }, words: [...this.j.words], fragments: this.j.fragments });
  }

  /** For the automated playtest: craft everything affordable, cheapest first. */
  autoCraft(): void {
    for (let again = true; again; ) {
      again = false;
      for (const r of RECIPES)
        if (craft(this.home, r)) {
          this.crafted.push(r.card);
          again = true;
        }
    }
  }

  update(dt: number): void {
    const { ui, scenes, assets, input } = this.engine;
    this.time += dt;
    this.music.update(this.engine.audio);
    const j = this.j;

    // Home resources.
    ui.panel(rect(12, 34, 190, 58), { title: 'Brought home' });
    ui.draw((g) =>
      RESOURCES.forEach((r, i) => {
        const cx = 34 + i * 44;
        drawIcon(g, assets, r as IconKey, cx, 70);
        g.text(`${this.home[r]}`, cx + 11, 65, { color: this.home[r] > 0 ? PAL.white : PAL.dim, shadow: PAL.void });
      }),
    );

    // Recipes.
    ui.panel(rect(12, 100, 300, 210), { title: 'The workshop' });
    RECIPES.forEach((recipe, i) => {
      const c = cardById(recipe.card);
      const y = 118 + i * 31;
      const count = this.crafted.filter((x) => x === recipe.card).length;
      ui.draw((g) => {
        drawCardArt(g, assets, c.icon as ImageKey, 20, y);
        g.text(`${c.name}${count ? ` x${count}` : ''}`, 50, y, { color: count ? PAL.gold : PAL.white, shadow: PAL.void });
        g.text(`${c.cost} breath: ${c.text}`, 50, y + 12, { color: PAL.dim, shadow: PAL.void, maxWidth: 160 });
        let nx = 214;
        for (const r of RESOURCES) {
          const n = recipe.needs[r];
          if (!n) continue;
          drawIcon(g, assets, r as IconKey, nx, y + 6, 12);
          g.text(`${n}`, nx + 7, y + 1, { color: this.home[r] >= n ? PAL.white : PAL.red, shadow: PAL.void });
          nx += 22;
        }
      });
      if (ui.button(`craft:${recipe.card}`, rect(258, y - 1, 24, 16), '+', { disabled: !canCraft(this.home, recipe), tooltip: `Craft ${c.name}.` })) {
        craft(this.home, recipe);
        this.crafted.push(recipe.card);
        playLog.event('craft', { card: recipe.card, left: { ...this.home } });
        this.sfx.gather();
      }
      if (ui.button(`undo:${recipe.card}`, rect(284, y - 1, 22, 16), '-', { disabled: count === 0, tooltip: 'Take it apart again.' })) {
        this.crafted.splice(this.crafted.lastIndexOf(recipe.card), 1);
        for (const r of RESOURCES) this.home[r] += recipeFor(recipe.card).needs[r] ?? 0;
        playLog.event('uncraft', { card: recipe.card, left: { ...this.home } });
        this.sfx.back();
      }
    });

    // The deck.
    const deck = buildDeck(this.crafted, j.words, j.fragments);
    ui.panel(rect(322, 34, 306, 276), { title: `Hiillos's deck: ${deck.length} cards` });
    const counts = new Map<string, number>();
    for (const id of deck) counts.set(id, (counts.get(id) ?? 0) + 1);
    let row = 0;
    for (const [id, n] of counts) {
      const c = cardById(id);
      const x = 330 + (row % 2) * 148;
      const y = 52 + Math.floor(row / 2) * 30;
      row++;
      ui.draw((g) => {
        drawCardArt(g, assets, c.icon as ImageKey, x, y);
        const color = c.source === 'verse' ? PAL.gold : c.source === 'origin' ? PAL.copper : c.source === 'craft' ? PAL.green : PAL.white;
        g.text(`${c.name}`, x + 28, y + 2, { color, shadow: PAL.void, maxWidth: 116 });
        g.text(`x${n}  (${c.cost})`, x + 28, y + 13, { color: PAL.dim, shadow: PAL.void });
      });
      if (pointInRect(input.mouseX, input.mouseY, rect(x, y, 144, 26))) ui.tooltip(`${c.name} (${c.cost} breath): ${c.text}`, `deck:${id}`, 0.2);
    }

    // The challenger, and going to meet it.
    const foe = j.challenger;
    ui.draw((g) => {
      g.image(assets.image(FOE_SPRITES[foe.id]!.face), 0, 0, 38, 38, 12, 318);
      g.text(foe.name, 56, 320, { color: PAL.copper, shadow: PAL.void });
      const weak = `Weak to ${foe.weaknesses.join(', ')}${foe.resists.length ? `; resists ${foe.resists.join(', ')}` : ''}. Origin ${j.fragments}/${CAIRNS}. Hiillos: ${HERO.vitality} vitality.`;
      g.text(weak, 56, 333, { color: PAL.dim, shadow: PAL.void, maxWidth: 380 });
    });
    if (ui.button('face', rect(470, 324, 158, 22), 'Face the challenger', { hotkey: 'confirm' })) {
      this.sfx.click();
      playLog.event('forge.done', { crafted: [...this.crafted], unused: { ...this.home }, deck });
      scenes.replace(
        new DuelScene({ challenger: foe, deck, vitality: HERO.vitality, fragments: j.fragments }, `${j.seed}:moon1`, () => scenes.reset(new TitleScene(j.seed))),
      );
    }
  }

  render(g: Gfx): void {
    drawNightSky(g, g.height, this.time, `forge:${this.j.seed}`);
    g.text('Väinölä, the last night of the moon', g.width / 2, 10, { color: PAL.gold, align: 'center', shadow: PAL.void });
  }
}
