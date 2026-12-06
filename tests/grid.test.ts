import { describe, expect, it } from 'vitest';
import { Grid, pathTo, reachable } from '../src/engine/grid';
import { FogGrid, FogState } from '../src/engine/fog';
import { Camera } from '../src/engine/camera';

describe('reachable / pathTo', () => {
  // . . # .
  // . F . .     F = cost 2, # = wall
  // . . . .
  const layout = ['..#.', '.F..', '....'];
  const cost = (x: number, y: number) => {
    const c = layout[y]![x]!;
    return c === '#' ? Infinity : c === 'F' ? 2 : 1;
  };

  it('respects the movement budget and terrain costs', () => {
    const r = reachable(4, 3, { x: 0, y: 0 }, 2, cost);
    const at = (x: number, y: number) => r.cost.get(y * 4 + x);
    expect(at(0, 0)).toBe(0);
    expect(at(1, 0)).toBe(1);
    expect(at(0, 1)).toBe(1);
    expect(at(1, 1)).toBeUndefined(); // one step + forest (2) = 3, over budget
    expect(reachable(4, 3, { x: 0, y: 0 }, 3, cost).cost.get(1 * 4 + 1)).toBe(3);
    expect(at(2, 0)).toBeUndefined(); // wall
    expect(at(2, 1)).toBeUndefined(); // 3 steps away
  });

  it('finds the cheapest path around expensive tiles', () => {
    const r = reachable(4, 3, { x: 0, y: 1 }, 10, cost);
    const p = pathTo(r, 4, { x: 2, y: 1 })!;
    expect(r.cost.get(1 * 4 + 2)).toBe(3); // around the forest: (0,1)->(0,2)->(1,2)->(2,2)->(2,1) is 4, through forest 2+1=3
    expect(p[p.length - 1]).toEqual({ x: 2, y: 1 });
    expect(pathTo(r, 4, { x: 2, y: 0 })).toBeNull();
  });

  it('Grid guards bounds', () => {
    const g = new Grid(2, 2, 0);
    expect(() => g.get(2, 0)).toThrow();
    g.set(1, 1, 5);
    expect(g.get(1, 1)).toBe(5);
  });
});

describe('FogGrid', () => {
  it('reveals a radius and remembers seen tiles', () => {
    const f = new FogGrid(10, 10);
    f.reveal(5, 5, 2);
    expect(f.get(5, 5)).toBe(FogState.Visible);
    expect(f.get(7, 5)).toBe(FogState.Visible);
    expect(f.get(8, 5)).toBe(FogState.Unknown);
    f.fadeVisible();
    expect(f.get(5, 5)).toBe(FogState.Seen);
    expect(f.get(-1, 0)).toBe(FogState.Unknown);
    const copy = FogGrid.fromJSON(10, 10, f.toJSON());
    expect(copy.get(6, 6)).toBe(f.get(6, 6));
  });
});

describe('Camera', () => {
  it('clamps to the world and centres small worlds', () => {
    const c = new Camera(320, 180, 768, 512);
    c.centerOn(0, 0);
    expect([c.x, c.y]).toEqual([0, 0]);
    c.centerOn(10000, 10000);
    expect([c.x, c.y]).toEqual([768 - 320, 512 - 180]);
    const small = new Camera(320, 180, 100, 100);
    small.centerOn(50, 50);
    expect(small.x).toBe(-110);
  });

  it('lists only visible tiles', () => {
    const c = new Camera(320, 180, 768, 512);
    c.x = 16;
    c.y = 0;
    expect(c.visibleTiles(16, 48, 32)).toEqual({ x0: 1, y0: 0, x1: 20, y1: 11 });
  });
});
