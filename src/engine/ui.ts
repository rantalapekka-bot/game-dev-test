import type { Gfx } from './gfx';
import type { Input } from './input';
import { pointInRect, type Rect } from './math';

/** Colours for the built-in UI widgets. The game overrides these to match its palette. */
export interface UiTheme {
  panel: string;
  panelBorder: string;
  panelHighlight: string;
  button: string;
  buttonHover: string;
  buttonDown: string;
  buttonDisabled: string;
  buttonBorder: string;
  text: string;
  textDim: string;
  textDisabled: string;
  tooltipBg: string;
  tooltipBorder: string;
  shadow: string;
}

export const DEFAULT_THEME: UiTheme = {
  panel: '#1b1f3a',
  panelBorder: '#5a6aa8',
  panelHighlight: '#2a3160',
  button: '#2d3a6e',
  buttonHover: '#3d4d8e',
  buttonDown: '#1f2850',
  buttonDisabled: '#23263a',
  buttonBorder: '#8fa3e8',
  text: '#f2efe6',
  textDim: '#a9b1d6',
  textDisabled: '#5d6380',
  tooltipBg: '#0d0f1e',
  tooltipBorder: '#e8b45a',
  shadow: '#05060c',
};

type DrawCmd = (g: Gfx) => void;

export interface ButtonOptions {
  disabled?: boolean;
  tooltip?: string;
  /** Keyboard action that also triggers the button. */
  hotkey?: string;
  /** Highlighted (selected / toggled on) look. */
  selected?: boolean;
}

/**
 * Immediate-mode UI. Widgets are declared during update() (where input is valid) and return their result
 * right away (`if (ui.button(...))`). They queue draw commands, which render() plays back, so UI logic always
 * runs at the fixed update rate while drawing happens once per frame.
 */
export class Ui {
  theme: UiTheme = { ...DEFAULT_THEME };
  /** Id of the widget under the mouse this tick. */
  hot: string | null = null;
  /** Id of the widget the mouse button was pressed on. */
  active: string | null = null;
  private commands: DrawCmd[] = [];
  private overlay: DrawCmd[] = [];
  private building: DrawCmd[] = [];
  private buildingOverlay: DrawCmd[] = [];
  private hoverStart = 0;
  private hoverId: string | null = null;
  private time = 0;
  /** True if any widget is under the mouse, so the scene can ignore clicks that the UI handled. */
  mouseOverUi = false;
  private blockers: Rect[] = [];

  constructor(private readonly input: Input) {}

  /** Start building this tick's UI. Call at the start of each update. */
  begin(dt: number): void {
    this.time += dt;
    this.building = [];
    this.buildingOverlay = [];
    this.hot = null;
    this.mouseOverUi = this.blockers.some((r) => pointInRect(this.input.mouseX, this.input.mouseY, r));
    this.blockers = [];
  }

  /** Finish this tick's UI. Call at the end of each update. */
  end(): void {
    if (this.input.mouseReleased(0)) this.active = null;
    if (this.hot !== this.hoverId) {
      this.hoverId = this.hot;
      this.hoverStart = this.time;
    }
    this.commands = this.building;
    this.overlay = this.buildingOverlay;
  }

  /** Draw the UI from the last completed update. */
  render(g: Gfx): void {
    for (const c of this.commands) c(g);
    for (const c of this.overlay) c(g);
  }

  /** Queue arbitrary drawing in UI order (for custom widgets). */
  draw(cmd: DrawCmd): void {
    this.building.push(cmd);
  }

  /** Mark an area as UI, so clicks there don't fall through to the world (applies from the next tick). */
  block(r: Rect): void {
    this.blockers.push(r);
  }

  private mouseIn(r: Rect): boolean {
    return this.input.mouseInside && pointInRect(this.input.mouseX, this.input.mouseY, r);
  }

  panel(r: Rect, opts: { title?: string } = {}): void {
    const t = this.theme;
    this.block(r);
    if (this.mouseIn(r)) this.mouseOverUi = true;
    this.draw((g) => {
      g.fillRect(r.x + 1, r.y + 1, r.w, r.h, t.shadow);
      g.rect(r, t.panel, t.panelBorder);
      g.fillRect(r.x + 1, r.y + 1, r.w - 2, 1, t.panelHighlight);
      if (opts.title) {
        g.fillRect(r.x + 1, r.y + 1, r.w - 2, 12, t.panelHighlight);
        g.text(opts.title, r.x + r.w / 2, r.y + 2, { color: t.text, align: 'center' });
      }
    });
  }

  label(text: string, x: number, y: number, opts: { color?: string; align?: 'left' | 'center' | 'right'; maxWidth?: number } = {}): void {
    const color = opts.color ?? this.theme.text;
    this.draw((g) => g.text(text, x, y, { ...opts, color, shadow: this.theme.shadow }));
  }

  /** A clickable button. Returns true on the tick it was clicked (mouse released over it, or hotkey pressed). */
  button(id: string, r: Rect, label: string, opts: ButtonOptions = {}): boolean {
    const t = this.theme;
    const over = this.mouseIn(r);
    if (over) {
      this.hot = id;
      this.mouseOverUi = true;
    }
    this.block(r);
    let clicked = false;
    if (!opts.disabled) {
      if (over && this.input.mousePressed(0)) this.active = id;
      if (this.active === id && over && this.input.mouseReleased(0)) clicked = true;
      if (opts.hotkey && this.input.pressed(opts.hotkey)) clicked = true;
    }
    const down = this.active === id && over && this.input.mouseDown(0);
    const bg = opts.disabled ? t.buttonDisabled : down ? t.buttonDown : over || opts.selected ? t.buttonHover : t.button;
    const border = opts.selected ? t.tooltipBorder : t.buttonBorder;
    const fg = opts.disabled ? t.textDisabled : t.text;
    this.draw((g) => {
      g.rect(r, bg, opts.disabled ? t.panelBorder : border);
      const ty = r.y + Math.floor((r.h - g.font.metrics.opts.cellHeight) / 2) + (down ? 1 : 0);
      g.text(label, r.x + r.w / 2, ty, { color: fg, align: 'center', shadow: t.shadow });
    });
    if (opts.tooltip && over) this.tooltip(opts.tooltip, id);
    return clicked;
  }

  /** A horizontal bar (HP, warmth…). value and max are numbers; the label is drawn centred. */
  bar(r: Rect, value: number, max: number, color: string, label?: string): void {
    const t = this.theme;
    const frac = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
    this.draw((g) => {
      g.rect(r, t.tooltipBg, t.panelBorder);
      g.fillRect(r.x + 1, r.y + 1, Math.round((r.w - 2) * frac), r.h - 2, color);
      if (label) g.text(label, r.x + r.w / 2, r.y + Math.floor((r.h - 8) / 2), { color: t.text, align: 'center', shadow: t.shadow });
    });
  }

  /** Show a tooltip near the mouse after a short hover delay. */
  tooltip(text: string, id = '__tooltip', delay = 0.35): void {
    // A tooltip not attached to a button (for example a map tile) claims the hover itself.
    if (this.hot === null) this.hot = id;
    if (this.hoverId !== id || this.time - this.hoverStart < delay) return;
    const t = this.theme;
    const mx = this.input.mouseX;
    const my = this.input.mouseY;
    this.buildingOverlay.push((g) => {
      const maxW = 140;
      const lines = g.font.wrap(text, maxW);
      const w = Math.max(...lines.map((l) => g.font.measure(l))) + 8;
      const h = g.font.metrics.blockHeight(lines.length) + 6;
      let x = mx + 8;
      let y = my + 10;
      if (x + w > g.width) x = mx - w - 4;
      if (y + h > g.height) y = my - h - 4;
      x = Math.max(0, x);
      y = Math.max(0, y);
      g.rect({ x, y, w, h }, t.tooltipBg, t.tooltipBorder);
      lines.forEach((l, i) => g.text(l, x + 4, y + 3 + i * g.font.lineHeight, { color: t.text }));
    });
  }
}
