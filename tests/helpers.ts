import type { Journey } from '../src/game/systems/journey';
import type { Terrain } from '../src/game/world/mapgen';

/** Is a fire or sauna near enough to warm this tile? Tests of the cold stand away from them. */
const nearWarmth = (j: Journey, x: number, y: number) =>
  j.map.sites.some((s) => (s.kind === 'fire' || s.kind === 'sauna') && Math.abs(s.pos.x - x) + Math.abs(s.pos.y - y) <= 3);

/** Put the apprentice in the middle of the first tile of a terrain, away from fires (tests skip the walking). */
export function standOn(j: Journey, t: Terrain): boolean {
  for (let y = 0; y < j.map.height; y++)
    for (let x = 0; x < j.map.width; x++)
      if (j.map.terrain.get(x, y) === t && !nearWarmth(j, x, y)) {
        j.pos = { x, y };
        j.at = { x: x + 0.5, y: y + 0.5 };
        j.fog.reveal(x, y, 1);
        return true;
      }
  return false;
}

/** Like standOn, but on a resource node of that terrain (only some tiles hold anything). */
export function standOnNode(j: Journey, t: Terrain): boolean {
  for (let y = 0; y < j.map.height; y++)
    for (let x = 0; x < j.map.width; x++)
      if (j.map.terrain.get(x, y) === t && j.map.stock.get(x, y) > 0) {
        j.pos = { x, y };
        j.at = { x: x + 0.5, y: y + 0.5 };
        j.fog.reveal(x, y, 1);
        return true;
      }
  return false;
}
