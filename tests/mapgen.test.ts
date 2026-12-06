import { describe, expect, it } from 'vitest';
import { reachable } from '../src/engine/grid';
import { CAIRNS, generateBoard, MAP_SIZE, openWidth, Terrain, TERRAIN_INFO } from '../src/game/world/mapgen';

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

  it('the dark draws back with each win, over the same land, and the village stays put', () => {
    expect(openWidth(0)).toBe(MAP_SIZE.open);
    expect(openWidth(2)).toBe(MAP_SIZE.open + 2 * MAP_SIZE.step);
    expect(openWidth(99)).toBe(MAP_SIZE.width);
    const before = generateBoard('dark', { openWidth: openWidth(0) });
    const after = generateBoard('dark', { openWidth: openWidth(3) });
    expect(after.village).toEqual(before.village);
    expect(before.terrain.get(MAP_SIZE.open + 1, 3)).toBe(Terrain.Darkness);
    expect(after.terrain.get(MAP_SIZE.open + 1, 3)).not.toBe(Terrain.Darkness);
    for (let y = 0; y < before.height; y++)
      for (let x = 0; x < MAP_SIZE.open; x++) expect(after.terrain.get(x, y)).toBe(before.terrain.get(x, y));
  });

  it("places Vipunen's barrow far out when asked, where it can be reached", () => {
    for (const seed of ['v1', 'v2', 'v3', 'v4']) {
      const m = generateBoard(seed, { moon: 4, openWidth: openWidth(4), barrow: 1 });
      const barrows = m.sites.filter((s) => s.kind === 'barrow');
      expect(barrows).toHaveLength(1);
      const b = barrows[0]!.pos;
      expect(Math.abs(b.x - m.village.x) + Math.abs(b.y - m.village.y)).toBeGreaterThanOrEqual(12);
      const walk = reachable(m.width, m.height, m.village, Infinity, (x, y) => TERRAIN_INFO[m.terrain.get(x, y)].moveCost);
      expect(walk.cost.has(b.y * m.width + b.x)).toBe(true);
    }
    expect(generateBoard('v1').sites.some((s) => s.kind === 'barrow')).toBe(false);
  });
});
