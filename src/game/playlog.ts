import { PlayLog } from '../engine/playlog';
import { terrainAt, type Journey, type JourneyMsg } from './systems/journey';
import { TERRAIN_INFO } from './world/mapgen';

/**
 * The game's play log. main.ts replaces it with one that writes to disk under `npm run dev`; until then (and in
 * tests) it records to memory only. Read a session back with `npm run playlog`.
 */
export let playLog = new PlayLog({ session: 'memory' });

export function setPlayLog(log: PlayLog): void {
  playLog = log;
}

/** The parts of a journey worth recording with every board event. */
export function journeySnap(j: Journey): Record<string, unknown> {
  return {
    day: j.day,
    warmth: Math.round(j.warmth),
    pos: [j.pos.x, j.pos.y],
    terrain: TERRAIN_INFO[terrainAt(j, j.pos)].name,
    pack: { ...j.pack },
    home: { ...j.home },
  };
}

/** Message texts, which carry the outcome of an action (what was gathered, found or lost). */
export const texts = (msgs: JourneyMsg[]): string[] => msgs.map((m) => m.text);
