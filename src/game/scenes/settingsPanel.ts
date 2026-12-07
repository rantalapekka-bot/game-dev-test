import type { Engine } from '../../engine/engine';
import { rect } from '../../engine/math';
import { PAL } from '../palette';
import { playLog } from '../playlog';
import { changeSettings, settings, stepVolume, type Settings } from '../settings';

/** The settings panel's size. */
export const SETTINGS_PANEL = { w: 220, h: 128 };

/** Music and sound volumes, and mute. Shown on the title screen and when the game is paused. */
export function updateSettingsPanel(engine: Engine, x: number, y: number): void {
  const { ui, audio } = engine;
  ui.panel(rect(x, y, SETTINGS_PANEL.w, SETTINGS_PANEL.h), { title: 'Settings' });
  const change = (c: Partial<Settings>) => {
    changeSettings(audio, c);
    playLog.event('settings', { ...settings });
  };
  const row = (key: 'music' | 'sfx', label: string, ry: number) => {
    const v = settings[key];
    ui.draw((g) => {
      g.text(label, x + 12, ry + 4, { color: PAL.white, shadow: PAL.void });
      g.text(v === 0 ? 'Off' : `${Math.round(v * 100)}%`, x + 150, ry + 4, { color: v === 0 ? PAL.dim : PAL.gold, align: 'center', shadow: PAL.void });
    });
    if (ui.button(`${key}:down`, rect(x + 108, ry, 20, 18), '-', { disabled: v <= 0 })) change({ [key]: stepVolume(v, -1) });
    if (ui.button(`${key}:up`, rect(x + 172, ry, 20, 18), '+', { disabled: v >= 1 })) change({ [key]: stepVolume(v, 1) });
  };
  row('music', 'Music', y + 22);
  row('sfx', 'Sounds', y + 44);
  if (ui.button('mute', rect(x + 12, y + 72, SETTINGS_PANEL.w - 24, 20), settings.muted ? 'Sound is off: turn on [M]' : 'Mute everything [M]'))
    change({ muted: !settings.muted });
  // Old Hilja's Tally (data/remember.ts): new campaigns start with what earlier ones found, unless turned off.
  if (
    ui.button('remember', rect(x + 12, y + 98, SETTINGS_PANEL.w - 24, 20), settings.remembrances ? 'Remembrances: on' : 'Remembrances: off', {
      tooltip: "Old Hilja's Tally: what earlier campaigns found makes new ones a little stronger. Turn off to play without it. Applies to new campaigns.",
    })
  )
    change({ remembrances: !settings.remembrances });
}

/** The M key mutes everything from any screen, with a short notice. Install once with `engine.overlay`. */
export function muteOverlay(engine: Engine): (dt: number) => void {
  let notice = 0;
  return (dt) => {
    const { input, ui, audio } = engine;
    if (input.pressed('mute')) {
      changeSettings(audio, { muted: !settings.muted });
      playLog.event('settings', { ...settings, by: 'key' });
      notice = 1.5;
    }
    notice = Math.max(0, notice - dt);
    if (notice > 0) {
      const text = settings.muted ? 'Sound off (M)' : 'Sound on (M)';
      ui.draw((g) => {
        g.withAlpha(Math.min(1, notice * 2), () => {
          g.fillRect(engine.width - 112, engine.height - 22, 104, 16, PAL.night1);
          g.text(text, engine.width - 60, engine.height - 19, { color: PAL.gold, align: 'center', shadow: PAL.void });
        });
      });
    }
  };
}
