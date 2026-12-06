/**
 * Play log: a timestamped record of what a player did, for reviewing playtests afterwards.
 *
 * Events are kept in memory and, when an endpoint is set, sent in batches as JSON lines (one event per line).
 * In development the Vite dev server writes them to disk (see tools/playlog-server.ts). Without an endpoint the
 * log only lives in memory, which is what tests and production builds use.
 */
export interface PlayLogEntry {
  /** Milliseconds since the session started. */
  t: number;
  type: string;
  [key: string]: unknown;
}

export interface PlayLogOptions {
  session: string;
  /** Where to POST batches. Null or omitted: keep in memory only. */
  endpoint?: string | null;
  /** Clock in milliseconds. Defaults to performance.now(). */
  now?: () => number;
  /** Send a batch once this many events are waiting. */
  batchSize?: number;
}

export class PlayLog {
  readonly session: string;
  readonly entries: PlayLogEntry[] = [];
  private pending: PlayLogEntry[] = [];
  private readonly start: number;
  private readonly now: () => number;
  private readonly endpoint: string | null;
  private readonly batchSize: number;

  constructor(opts: PlayLogOptions) {
    this.session = opts.session;
    this.endpoint = opts.endpoint ?? null;
    this.now = opts.now ?? (() => performance.now());
    this.batchSize = opts.batchSize ?? 20;
    this.start = this.now();
  }

  /** Record an event. Data must be plain JSON (no class instances, maps or cycles). */
  event(type: string, data: Record<string, unknown> = {}): void {
    const entry: PlayLogEntry = { t: Math.round(this.now() - this.start), type, ...data };
    this.entries.push(entry);
    if (!this.endpoint) return;
    this.pending.push(entry);
    if (this.pending.length >= this.batchSize) this.flush();
  }

  /** The waiting events as JSON lines, and clear them. */
  drain(): string {
    const body = this.pending.map((e) => JSON.stringify(e)).join('\n');
    this.pending = [];
    return body;
  }

  /** Send waiting events. `leaving` uses a request that survives the page closing. */
  flush(leaving = false): void {
    if (!this.endpoint || this.pending.length === 0) return;
    const url = `${this.endpoint}?session=${encodeURIComponent(this.session)}`;
    const body = this.drain() + '\n';
    if (leaving && typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon(url, body);
      return;
    }
    fetch(url, { method: 'POST', body, keepalive: true }).catch(() => {
      // Logging must never break the game. A lost batch is acceptable.
    });
  }

  /**
   * Flush every few seconds, when the tab is hidden and when it closes, and log focus changes, so that idle
   * time can be told apart from thinking time.
   */
  attach(win: Window, intervalMs = 5000): void {
    win.setInterval(() => this.flush(), intervalMs);
    win.addEventListener('blur', () => this.event('blur'));
    win.addEventListener('focus', () => this.event('focus'));
    win.document.addEventListener('visibilitychange', () => {
      if (win.document.visibilityState === 'hidden') {
        this.event('hidden');
        this.flush(true);
      }
    });
    win.addEventListener('pagehide', () => {
      this.event('quit');
      this.flush(true);
    });
  }
}

/** A file-name-safe session id: the start time, plus an optional tag. */
export function sessionId(date: Date, tag = ''): string {
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}_${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}`;
  const safe = tag.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
  return safe ? `${stamp}_${safe}` : stamp;
}
