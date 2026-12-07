import type { AudioSystem } from '../engine/audio';
import { SaveSlot, type KeyValueStorage } from '../engine/save';

/**
 * The player's settings, kept in the browser between sessions (the human's idea after the v0.7 playtest: "at least
 * muting sounds and music"). Volumes are 0 to 1, in steps of VOLUME_STEP.
 */
export interface Settings {
  music: number;
  sfx: number;
  /** Everything silent, whatever the volumes (the M key). */
  muted: boolean;
  /** Old Hilja's Tally gives its remembrances to new campaigns (the human asked for a way to play without them). */
  remembrances: boolean;
}

export const DEFAULT_SETTINGS: Settings = { music: 0.6, sfx: 0.8, muted: false, remembrances: true };
export const VOLUME_STEP = 0.2;
/** The master volume when not muted. */
const MASTER = 0.8;

export function settingsSlot(storage?: KeyValueStorage | null): SaveSlot<Settings> {
  return storage === undefined ? new SaveSlot('songs-of-origin:settings', 1) : new SaveSlot('songs-of-origin:settings', 1, storage);
}

/** Load the settings, filling in anything missing or broken with the defaults. */
export function loadSettings(slot = settingsSlot()): Settings {
  const s = slot.load() as Partial<Settings> | null;
  const vol = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);
  return {
    music: vol(s?.music, DEFAULT_SETTINGS.music),
    sfx: vol(s?.sfx, DEFAULT_SETTINGS.sfx),
    muted: typeof s?.muted === 'boolean' ? s.muted : DEFAULT_SETTINGS.muted,
    remembrances: typeof s?.remembrances === 'boolean' ? s.remembrances : DEFAULT_SETTINGS.remembrances,
  };
}

/** One step up or down, kept within 0 and 1 and on the steps. */
export function stepVolume(v: number, dir: 1 | -1): number {
  const steps = Math.round(v / VOLUME_STEP) + dir;
  return Math.max(0, Math.min(1, Math.round(steps * VOLUME_STEP * 100) / 100));
}

export function applySettings(audio: AudioSystem, s: Settings): void {
  audio.setVolume('master', s.muted ? 0 : MASTER);
  audio.setVolume('music', s.music);
  audio.setVolume('sfx', s.sfx);
}

/** The settings in use, shared by every screen. */
export const settings: Settings = loadSettings();

/** Change the settings: apply to the audio at once and remember them. */
export function changeSettings(audio: AudioSystem, change: Partial<Settings>, slot = settingsSlot()): void {
  Object.assign(settings, change);
  applySettings(audio, settings);
  slot.save({ ...settings });
}
