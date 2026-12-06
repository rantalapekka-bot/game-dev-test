import type { AssetManifest } from './assets';
import type { Gfx } from './gfx';
import { Scene } from './scene';

/**
 * Loads an asset manifest with a progress bar, then replaces itself with the next scene.
 * A failed load stays on screen with the error (and is logged), instead of starting a broken game.
 */
export class LoadingScene extends Scene {
  readonly name = 'Loading';
  private error: string | null = null;
  private done = false;

  constructor(
    private readonly manifest: AssetManifest,
    private readonly next: () => Scene,
  ) {
    super();
  }

  override enter(): void {
    this.engine.assets.load(this.manifest).then(
      () => {
        this.done = true;
      },
      (err: unknown) => {
        this.error = err instanceof Error ? err.message : String(err);
        console.error(err);
      },
    );
  }

  update(): void {
    if (this.done) this.engine.scenes.replace(this.next());
  }

  render(g: Gfx): void {
    const t = this.engine.ui.theme;
    g.clear(t.shadow);
    const w = Math.floor(g.width / 3);
    const x = Math.floor((g.width - w) / 2);
    const y = Math.floor(g.height / 2);
    if (this.error) {
      g.text('Could not load the game', g.width / 2, y - 24, { color: t.tooltipBorder, align: 'center' });
      g.text(this.error, g.width / 2, y - 8, { color: t.text, align: 'center', maxWidth: g.width - 40 });
      return;
    }
    g.text('Loading', g.width / 2, y - 16, { color: t.textDim, align: 'center' });
    g.rect({ x, y, w, h: 8 }, t.tooltipBg, t.panelBorder);
    g.fillRect(x + 1, y + 1, Math.round((w - 2) * this.engine.assets.progress), 6, t.tooltipBorder);
  }
}
