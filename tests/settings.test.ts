import { describe, expect, it } from 'vitest';
import { AudioSystem } from '../src/engine/audio';
import type { KeyValueStorage } from '../src/engine/save';
import { changeSettings, DEFAULT_SETTINGS, loadSettings, settings, settingsSlot, stepVolume } from '../src/game/settings';

function memory(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('settings', () => {
  it('start from the defaults, and fill in what is missing or broken', () => {
    const slot = settingsSlot(memory());
    expect(loadSettings(slot)).toEqual(DEFAULT_SETTINGS);
    slot.save({ music: 7, sfx: 0.4 } as never);
    expect(loadSettings(slot)).toEqual({ music: DEFAULT_SETTINGS.music, sfx: 0.4, muted: false, remembrances: true });
  });

  it('step volumes within 0 and 1', () => {
    expect(stepVolume(0.6, 1)).toBe(0.8);
    expect(stepVolume(1, 1)).toBe(1);
    expect(stepVolume(0.2, -1)).toBe(0);
    expect(stepVolume(0, -1)).toBe(0);
  });

  it('a change mutes the audio at once and is remembered', () => {
    const slot = settingsSlot(memory());
    const audio = new AudioSystem();
    changeSettings(audio, { muted: true, music: 0.4 }, slot);
    expect(audio.volumes.master).toBe(0);
    expect(audio.volumes.music).toBe(0.4);
    expect(loadSettings(slot)).toEqual({ ...settings, muted: true, music: 0.4 });
    changeSettings(audio, { muted: false }, slot);
    expect(audio.volumes.master).toBeGreaterThan(0);
  });
});
