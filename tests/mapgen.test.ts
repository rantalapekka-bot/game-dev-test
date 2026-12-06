import { describe, expect, it } from 'vitest';
import { reachable } from '../src/engine/grid';
import { CAIRNS, generateBoard, Terrain, TERRAIN_INFO } from '../src/game/world/mapgen';

describe('generateBoard', () => {
  it('is deterministic per seed and differs between seeds', () => {
    const a = generateBoard('one');
    expect(generateBoard('one').terrain.cells).toEqual(a.terrain.cells);
    expect(generateBoard('two').terrain.cells).not.toEqual(a.terrain.cells);
  });

  it('places the village, darkness beyond the open region, and reachable sites of every kind', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const m = generateBoard(seed);
      expect(m.terrain.get(m.village.x, m.village.y)).toBe(Terrain.Village);
      expect(m.terrain.get(m.width - 1, 0)).toBe(Terrain.Darkness);
      expect(m.sites.filter((s) => s.kind === 'cairn')).toHaveLength(CAIRNS);
      expect(m.sites.filter((s) => s.kind === 'runestone').length).toBeGreaterThanOrEqual(4);
      expect(m.sites.some((s) => s.kind === 'grove')).toBe(true);
      const walk = reachable(m.width, m.height, m.village, Infinity, (x, y) => TERRAIN_INFO[m.terrain.get(x, y)].moveCost);
      for (const s of m.sites) expect(walk.cost.has(s.pos.y * m.width + s.pos.x)).toBe(true);
    }
  });
});
