/**
 * Keyboard and mouse input, sampled once per fixed update.
 *
 * Raw browser events are queued. `beginTick()` turns the queue into "pressed" and "released" edges for
 * exactly one update, so a quick click is never lost or counted twice, however many updates run per frame.
 * Keys are mapped to named actions so game code never checks raw key codes.
 */
export type MouseButton = 0 | 1 | 2;

type RawEvent =
  | { kind: 'keydown' | 'keyup'; code: string }
  | { kind: 'mousedown' | 'mouseup'; button: number }
  | { kind: 'wheel'; dy: number };

export class Input {
  /** Mouse position in game (low-res) pixels. */
  mouseX = -1;
  mouseY = -1;
  mouseInside = false;
  /** Wheel movement this tick (positive = down). */
  wheel = 0;

  private queue: RawEvent[] = [];
  private keysDown = new Set<string>();
  private keysPressed = new Set<string>();
  private keysReleased = new Set<string>();
  private buttonsDown = new Set<number>();
  private buttonsPressed = new Set<number>();
  private buttonsReleased = new Set<number>();
  private actions = new Map<string, string[]>();
  private listeners: [EventTarget, string, EventListener][] = [];
  /** Called on the first user gesture (used to unlock audio). */
  onFirstGesture: (() => void) | null = null;

  constructor(
    private readonly canvas?: HTMLCanvasElement,
    private readonly gameW = 320,
    private readonly gameH = 180,
  ) {
    if (canvas) this.attach(canvas);
  }

  /** Map an action name to one or more KeyboardEvent.code values, e.g. bind('confirm', 'Enter', 'Space'). */
  bind(action: string, ...codes: string[]): void {
    this.actions.set(action, codes);
  }

  // ---- queries (valid during an update) ----
  keyDown(code: string): boolean {
    return this.keysDown.has(code);
  }
  keyPressed(code: string): boolean {
    return this.keysPressed.has(code);
  }
  keyReleased(code: string): boolean {
    return this.keysReleased.has(code);
  }
  down(action: string): boolean {
    return (this.actions.get(action) ?? []).some((c) => this.keysDown.has(c));
  }
  pressed(action: string): boolean {
    return (this.actions.get(action) ?? []).some((c) => this.keysPressed.has(c));
  }
  released(action: string): boolean {
    return (this.actions.get(action) ?? []).some((c) => this.keysReleased.has(c));
  }
  mouseDown(button: MouseButton = 0): boolean {
    return this.buttonsDown.has(button);
  }
  mousePressed(button: MouseButton = 0): boolean {
    return this.buttonsPressed.has(button);
  }
  mouseReleased(button: MouseButton = 0): boolean {
    return this.buttonsReleased.has(button);
  }

  /** Feed a raw event (used by the DOM listeners and by tests). */
  push(e: RawEvent): void {
    this.queue.push(e);
  }

  /** Process queued events into edges for this update. Call once at the start of each fixed update. */
  beginTick(): void {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.buttonsPressed.clear();
    this.buttonsReleased.clear();
    this.wheel = 0;
    // At most one edge per key per tick: a press and release in the same frame are spread over two ticks,
    // so the press is always seen. Once one event for a key is deferred, later ones for it are too (keeps order).
    const deferred: RawEvent[] = [];
    const deferredKeys = new Set<string>();
    const handle = (
      key: string,
      isDown: boolean,
      down: Set<string | number>,
      pressed: Set<string | number>,
      released: Set<string | number>,
      id: string | number,
      e: RawEvent,
    ) => {
      const conflict = isDown ? released.has(id) : pressed.has(id);
      if (deferredKeys.has(key) || conflict) {
        deferred.push(e);
        deferredKeys.add(key);
      } else if (isDown && !down.has(id)) {
        down.add(id);
        pressed.add(id);
      } else if (!isDown && down.has(id)) {
        down.delete(id);
        released.add(id);
      }
    };
    for (const e of this.queue) {
      if (e.kind === 'wheel') this.wheel += e.dy;
      else if ('code' in e)
        handle(`k:${e.code}`, e.kind === 'keydown', this.keysDown as Set<string | number>, this.keysPressed as Set<string | number>, this.keysReleased as Set<string | number>, e.code, e);
      else if ('button' in e)
        handle(`m:${e.button}`, e.kind === 'mousedown', this.buttonsDown as Set<string | number>, this.buttonsPressed as Set<string | number>, this.buttonsReleased as Set<string | number>, e.button, e);
    }
    this.queue = deferred;
  }

  /** Forget everything held (e.g. when the window loses focus). */
  reset(): void {
    this.queue = [];
    this.keysDown.clear();
    this.buttonsDown.clear();
  }

  private toGame(clientX: number, clientY: number): void {
    const r = this.canvas!.getBoundingClientRect();
    this.mouseX = Math.floor(((clientX - r.left) / r.width) * this.gameW);
    this.mouseY = Math.floor(((clientY - r.top) / r.height) * this.gameH);
    this.mouseInside = this.mouseX >= 0 && this.mouseY >= 0 && this.mouseX < this.gameW && this.mouseY < this.gameH;
  }

  private attach(canvas: HTMLCanvasElement): void {
    const gesture = () => {
      if (this.onFirstGesture) {
        const f = this.onFirstGesture;
        this.onFirstGesture = null;
        f();
      }
    };
    const on = (t: EventTarget, type: string, fn: EventListener, opts?: AddEventListenerOptions) => {
      t.addEventListener(type, fn, opts);
      this.listeners.push([t, type, fn]);
    };
    on(window, 'keydown', (ev) => {
      const e = ev as KeyboardEvent;
      // Stop the browser scrolling or zooming on game keys.
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F3'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.push({ kind: 'keydown', code: e.code });
      gesture();
    });
    on(window, 'keyup', (ev) => this.push({ kind: 'keyup', code: (ev as KeyboardEvent).code }));
    on(canvas, 'mousedown', (ev) => {
      const e = ev as MouseEvent;
      this.toGame(e.clientX, e.clientY);
      this.push({ kind: 'mousedown', button: e.button });
      gesture();
    });
    on(window, 'mouseup', (ev) => {
      const e = ev as MouseEvent;
      this.toGame(e.clientX, e.clientY);
      this.push({ kind: 'mouseup', button: e.button });
    });
    on(window, 'mousemove', (ev) => {
      const e = ev as MouseEvent;
      this.toGame(e.clientX, e.clientY);
    });
    on(canvas, 'mouseleave', () => {
      this.mouseInside = false;
    });
    on(canvas, 'wheel', (ev) => {
      ev.preventDefault();
      this.push({ kind: 'wheel', dy: Math.sign((ev as WheelEvent).deltaY) });
    }, { passive: false });
    on(canvas, 'contextmenu', (ev) => ev.preventDefault());
    on(window, 'blur', () => this.reset());
  }

  detach(): void {
    for (const [t, type, fn] of this.listeners) t.removeEventListener(type, fn);
    this.listeners = [];
  }
}
