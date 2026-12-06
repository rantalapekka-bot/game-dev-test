/**
 * Loads every asset listed in one manifest, with progress reporting, and fails loudly:
 * a missing file is an error with its key and URL, never a silent blank sprite.
 */
export interface AssetManifest {
  images?: Record<string, string>;
  audio?: Record<string, string>;
  json?: Record<string, string>;
}

/** How each kind of file is fetched. Injectable so the loader can be tested without a browser. */
export interface AssetFetchers {
  image(url: string): Promise<HTMLImageElement>;
  audio(url: string): Promise<AudioBuffer | null>;
  json(url: string): Promise<unknown>;
}

export class AssetError extends Error {
  constructor(
    readonly key: string,
    readonly url: string,
    cause: unknown,
  ) {
    super(`Failed to load asset "${key}" from ${url}: ${cause instanceof Error ? cause.message : String(cause)}`);
    this.name = 'AssetError';
  }
}

export class Assets {
  private images = new Map<string, HTMLImageElement>();
  private sounds = new Map<string, AudioBuffer | null>();
  private data = new Map<string, unknown>();
  loaded = 0;
  total = 0;

  constructor(
    private readonly fetchers: AssetFetchers,
    /** Prefix for relative URLs, so the build works from any sub-path. */
    private readonly baseUrl = '',
  ) {}

  get progress(): number {
    return this.total === 0 ? 1 : this.loaded / this.total;
  }

  async load(manifest: AssetManifest): Promise<void> {
    const jobs: Promise<void>[] = [];
    const add = <T>(kind: Record<string, string> | undefined, fetch: (url: string) => Promise<T>, store: Map<string, T>) => {
      for (const [key, path] of Object.entries(kind ?? {})) {
        // Pack files have spaces in their names, so encode the path (not the base, which may be absolute).
        const url = this.baseUrl + encodeURI(path);
        this.total++;
        jobs.push(
          fetch(url).then(
            (v) => {
              store.set(key, v);
              this.loaded++;
            },
            (err) => {
              throw new AssetError(key, url, err);
            },
          ),
        );
      }
    };
    add(manifest.images, (u) => this.fetchers.image(u), this.images);
    add(manifest.audio, (u) => this.fetchers.audio(u), this.sounds);
    add(manifest.json, (u) => this.fetchers.json(u), this.data);
    await Promise.all(jobs);
  }

  image(key: string): HTMLImageElement {
    const v = this.images.get(key);
    if (!v) throw new Error(`Image asset not loaded: ${key}`);
    return v;
  }

  sound(key: string): AudioBuffer | null {
    if (!this.sounds.has(key)) throw new Error(`Audio asset not loaded: ${key}`);
    return this.sounds.get(key) ?? null;
  }

  json<T>(key: string): T {
    if (!this.data.has(key)) throw new Error(`JSON asset not loaded: ${key}`);
    return this.data.get(key) as T;
  }
}

/** Default browser fetchers. Audio decoding needs an AudioContext; without one, sounds load as null. */
export function browserFetchers(audioCtx: () => AudioContext | null): AssetFetchers {
  return {
    image: (url) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('image failed to load'));
        img.src = url;
      }),
    audio: async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = await res.arrayBuffer();
      const ctx = audioCtx();
      return ctx ? await ctx.decodeAudioData(buf) : null;
    },
    json: async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
  };
}
