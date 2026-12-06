/** Minimal key/value storage interface (localStorage matches it; tests use a Map-backed fake). */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

interface Envelope<T> {
  version: number;
  savedAt: string;
  data: T;
}

/**
 * Versioned JSON save slot. When the save format changes, bump `version` and give a `migrate`
 * function that upgrades older data; unreadable saves are reported and never crash the game.
 */
export class SaveSlot<T> {
  constructor(
    readonly key: string,
    readonly version: number,
    private readonly storage: KeyValueStorage | null = typeof localStorage !== 'undefined' ? localStorage : null,
    private readonly migrate?: (data: unknown, fromVersion: number) => T,
  ) {}

  save(data: T): boolean {
    if (!this.storage) return false;
    const env: Envelope<T> = { version: this.version, savedAt: new Date().toISOString(), data };
    try {
      this.storage.setItem(this.key, JSON.stringify(env));
      return true;
    } catch (err) {
      console.warn(`SaveSlot ${this.key}: could not save`, err);
      return false;
    }
  }

  load(): T | null {
    if (!this.storage) return null;
    const raw = this.storage.getItem(this.key);
    if (raw === null) return null;
    try {
      const env = JSON.parse(raw) as Envelope<unknown>;
      if (env.version === this.version) return env.data as T;
      if (this.migrate && env.version < this.version) return this.migrate(env.data, env.version);
      console.warn(`SaveSlot ${this.key}: unsupported save version ${env.version}`);
      return null;
    } catch (err) {
      console.warn(`SaveSlot ${this.key}: corrupt save ignored`, err);
      return null;
    }
  }

  exists(): boolean {
    return this.storage?.getItem(this.key) != null;
  }

  clear(): void {
    this.storage?.removeItem(this.key);
  }
}
