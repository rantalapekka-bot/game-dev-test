import { Assets, browserFetchers } from './assets';
import { AudioSystem } from './audio';
import { Jukebox } from './jukebox';
import { DebugOverlay } from './debug';
import { BitmapFont } from './font';
import { Gfx } from './gfx';
import { Input } from './input';
import { GameLoop } from './loop';
import { SceneStack, type Scene } from './scene';
import { Ui } from './ui';

export interface EngineConfig {
  /** Element to put the canvas in. */
  parent: HTMLElement;
  /** Game resolution in pixels (the low-res buffer). */
  width?: number;
  height?: number;
  /** Fixed updates per second. */
  updateHz?: number;
  /** Colour behind everything. */
  background?: string;
  /** Base URL for assets (defaults to Vite's BASE_URL). */
  assetBase?: string;
}

/**
 * Ties the engine systems together: a low-res canvas scaled by whole numbers, the fixed-timestep loop,
 * input, UI, scenes, assets, audio and the debug overlay.
 */
export class Engine {
  readonly width: number;
  readonly height: number;
  readonly canvas: HTMLCanvasElement;
  readonly gfx: Gfx;
  readonly input: Input;
  readonly ui: Ui;
  readonly audio = new AudioSystem();
  readonly assets: Assets;
  /** Streamed music by key (see Assets.stream). */
  readonly music: Jukebox;
  readonly scenes: SceneStack;
  readonly debug = new DebugOverlay();
  readonly loop: GameLoop;
  /** Seconds of game time (fixed updates only). */
  time = 0;
  /** Number of fixed updates run so far. */
  tick = 0;
  /** Current integer scale factor of the canvas. */
  scale = 1;
  /** Runs every tick after the scenes, for UI that belongs to no one scene (such as a mute key and its notice). */
  overlay: ((dt: number) => void) | null = null;
  private readonly background: string;

  constructor(cfg: EngineConfig) {
    this.width = cfg.width ?? 640;
    this.height = cfg.height ?? 360;
    this.background = cfg.background ?? '#000000';
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvas.tabIndex = 0;
    cfg.parent.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D is not supported');
    this.gfx = new Gfx(ctx, this.width, this.height, new BitmapFont());
    this.input = new Input(this.canvas, this.width, this.height);
    this.input.onFirstGesture = () => this.audio.unlock();
    this.input.bind('debug', 'F3', 'Backquote');
    this.ui = new Ui(this.input);
    this.assets = new Assets(
      browserFetchers(() => this.audio.context()),
      cfg.assetBase ?? (import.meta.env?.BASE_URL || './'),
    );
    this.music = new Jukebox(this.audio, this.assets);
    this.scenes = new SceneStack(this);
    this.loop = new GameLoop(
      {
        update: (dt) => this.update(dt),
        render: (alpha, frameTime) => this.render(alpha, frameTime),
      },
      1 / (cfg.updateHz ?? 60),
    );

    this.fitToWindow();
    window.addEventListener('resize', () => this.fitToWindow());
  }

  /** Scale the canvas by the largest whole number that fits the window (pixel-perfect). */
  fitToWindow(): void {
    const s = Math.max(1, Math.floor(Math.min(window.innerWidth / this.width, window.innerHeight / this.height)));
    this.scale = s;
    this.canvas.style.width = `${this.width * s}px`;
    this.canvas.style.height = `${this.height * s}px`;
  }

  start(first: Scene): void {
    this.scenes.reset(first);
    this.scenes.applyPending();
    this.loop.start();
    this.canvas.focus();
  }

  private update(dt: number): void {
    this.input.beginTick();
    if (this.input.pressed('debug')) this.debug.visible = !this.debug.visible;
    this.ui.begin(dt);
    this.scenes.update(dt);
    this.overlay?.(dt);
    this.ui.end();
    this.time += dt;
    this.tick++;
    this.debug.countUpdate();
  }

  private render(alpha: number, frameTime: number): void {
    this.debug.countFrame(frameTime);
    this.gfx.clear(this.background);
    this.scenes.render(this.gfx, alpha);
    this.ui.render(this.gfx);
    this.debug.render(this.gfx, this.scenes.names);
  }
}
