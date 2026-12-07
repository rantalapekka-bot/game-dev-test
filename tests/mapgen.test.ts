import { describe, expect, it } from 'vitest';
import { reachable } from '../src/engine/grid';
import { CAIRNS, generateBoard, landOf, MAP_SIZE, openWidth, Terrain, TERRAIN_INFO } from '../src/game/world/mapgen';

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

describe('the lands of the acts', () => {
  const walkable = (m: ReturnType<typeof generateBoard>) => reachable(m.width, m.height, m.village, Infinity, (x, y) => TERRAIN_INFO[m.terrain.get(x, y)].moveCost);
  const all = { shard: 1, forge: 1, ukko: 1, oldForge: 1, carving: 1 };

  it('each act has its own land: forest, then the river, then the fells', () => {
    expect([1, 3, 4, 6, 7, 9].map(landOf)).toEqual(['forest', 'forest', 'river', 'river', 'fells', 'fells']);
    expect(generateBoard('l', { moon: 5 }).land).toBe('river');
    // Act I's forest is generated as it always was.
    expect(generateBoard('l', { moon: 1 }).terrain.cells).toEqual(generateBoard('l').terrain.cells);
    expect(generateBoard('l', { moon: 4 }).terrain.cells).not.toEqual(generateBoard('l').terrain.cells);
  });

  it('every land can be crossed: home reaches most of the open land, and every site', () => {
    for (const land of ['forest', 'river', 'fells'] as const)
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const m = generateBoard(seed, { land, ...all });
        const walk = walkable(m);
        let open = 0;
        for (let i = 0; i < m.terrain.cells.length; i++) if (TERRAIN_INFO[m.terrain.cells[i]!].moveCost < Infinity) open++;
        expect(walk.cost.size / open).toBeGreaterThan(0.8);
        for (const s of m.sites) expect(walk.cost.has(s.pos.y * m.width + s.pos.x)).toBe(true);
      }
  });

  it('a black river winds across the river land, and its fords lead to both edges of the map', () => {
    for (const seed of ['r1', 'r2', 'r3', 'r4', 'r5', 'r6']) {
      const m = generateBoard(seed, { land: 'river' });
      const v = m.village;
      // Every open column has water on one side of the camp, a few rows out: the river.
      const side = [1, -1].find((s) => [...Array(MAP_SIZE.open).keys()].filter((x) => [...Array(9).keys()].some((k) => m.terrain.get(x, v.y + s * (3 + k)) === Terrain.Lake)).length > MAP_SIZE.open * 0.7);
      expect(side).toBeDefined();
      // Home reaches both the top and the bottom rows, so the river can be crossed.
      const walk = walkable(m);
      const reachesRow = (y: number) => [...Array(MAP_SIZE.open).keys()].some((x) => walk.cost.has(y * m.width + x));
      expect(reachesRow(0) || reachesRow(1)).toBe(true);
      expect(reachesRow(m.height - 1) || reachesRow(m.height - 2)).toBe(true);
    }
  });

  it('the fells have no bog, wood only in the valleys, and copper ore in the fell sides', () => {
    for (const seed of ['f1', 'f2', 'f3', 'f4']) {
      const m = generateBoard(seed, { land: 'fells' });
      expect(m.terrain.cells).not.toContain(Terrain.Bog);
      const nodes = m.terrain.cells.map((t, i) => [t, m.stock.cells[i]!] as const).filter(([, n]) => n > 0);
      expect(nodes.filter(([t]) => t === Terrain.Hill).length).toBeGreaterThan(5);
      for (const [t] of nodes) expect([Terrain.Hill, Terrain.Forest, Terrain.Field]).toContain(t);
      // Fewer trees than in Act I's forest.
      const trees = (b: ReturnType<typeof generateBoard>) => b.terrain.cells.filter((t) => t === Terrain.Forest).length;
      expect(trees(m)).toBeLessThan(trees(generateBoard(seed)));
    }
  });

  it('the fells have iron ore in some fell sides, apart from the copper, and only the fells', () => {
    // The Act III playtest: "Is there no iron available in the act 3 map?"
    for (const seed of ['i1', 'i2', 'i3', 'i4', 'i5', 'i6']) {
      const m = generateBoard(seed, { land: 'fells' });
      const hillNodes = m.terrain.cells.map((_, i) => i).filter((i) => m.terrain.cells[i] === Terrain.Hill && m.stock.cells[i]! > 0);
      const iron = hillNodes.filter((i) => m.ironOre.has(i));
      expect(iron.length).toBeGreaterThan(5);
      expect(hillNodes.length - iron.length).toBeGreaterThan(5); // and copper still
      // Every iron tile is a fell side holding ore.
      for (const i of m.ironOre) {
        expect(m.terrain.cells[i]).toBe(Terrain.Hill);
        expect(m.stock.cells[i]).toBeGreaterThan(0);
      }
      for (const land of ['forest', 'river'] as const) expect(generateBoard(seed, { land }).ironOre.size).toBe(0);
    }
  });

  it("Act III's sites are placed when asked, far from home, where they can be reached", () => {
    for (const seed of ['s1', 's2', 's3']) {
      const m = generateBoard(seed, { land: 'fells', ...all });
      for (const kind of ['shard', 'forge', 'ukko', 'oldforge', 'carving'] as const) {
        const s = m.sites.filter((x) => x.kind === kind);
        expect(s).toHaveLength(1);
        expect(Math.abs(s[0]!.pos.x - m.village.x) + Math.abs(s[0]!.pos.y - m.village.y)).toBeGreaterThanOrEqual(8);
      }
      expect(generateBoard(seed, { land: 'fells' }).sites.some((x) => ['shard', 'forge', 'ukko', 'oldforge', 'carving'].includes(x.kind))).toBe(false);
    }
  });
});
