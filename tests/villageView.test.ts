import { describe, expect, it } from 'vitest';
import { rect } from '../src/engine/math';
import { ARRIVE, blocks, ENTRANCE, PLACES, VIEW, VillageView, type Levels } from '../src/game/villageView';
import { VillageWalker, WalkMap } from '../src/game/villageWalk';

const BARE: Levels = { smithy: 1, sauna: 0, skis: 0, lookout: 0 };
const FULL: Levels = { smithy: 2, sauna: 2, skis: 2, lookout: 2 };

describe('the drawn village', () => {
  it('has more villagers walking about as Väinölä grows (besides the three who stand and talk)', () => {
    const start = VillageView.walkers(BARE);
    const grown = VillageView.walkers(FULL);
    expect(start).toBe(0);
    expect(grown).toBeGreaterThan(start);
    expect(grown).toBeLessThanOrEqual(3);
  });

  it('every place can be walked to from the way in, however far the village is built', () => {
    for (const levels of [BARE, { smithy: 1, sauna: 1, skis: 1, lookout: 1 }, FULL]) {
      const map = new WalkMap(VIEW.w, VIEW.h, blocks(levels));
      expect(map.free(ENTRANCE.x, ENTRANCE.y)).toBe(true);
      for (const p of PLACES) {
        expect(map.free(p.stand.x, p.stand.y), `${p.id} stand is blocked`).toBe(true);
        const you = new VillageWalker(ENTRANCE.x, ENTRANCE.y);
        expect(you.walkTo(map, p.stand), `no way to ${p.id}`).toBe(true);
        for (let t = 0; t < 600 && !you.arrived; t++) you.update(map, 1 / 60);
        expect(you.near(p.stand), `did not reach ${p.id}`).toBe(true);
      }
    }
  });

  it('a built piece blocks the way, and the walker never stands inside a wall', () => {
    const bare = new WalkMap(VIEW.w, VIEW.h, blocks(BARE));
    const full = new WalkMap(VIEW.w, VIEW.h, blocks(FULL));
    // The sauna's hut stands on its plot once built.
    expect(bare.free(466, 236)).toBe(true);
    expect(full.free(466, 236)).toBe(false);
    // Walking into the bonfire with the keys: it slides, and stays out.
    const you = new VillageWalker(ARRIVE.x, ARRIVE.y);
    for (let t = 0; t < 120; t++) {
      you.update(full, 1 / 60, 0, -1);
      expect(full.free(you.x, you.y)).toBe(true);
    }
    expect(you.y).toBeGreaterThan(184); // stopped below the fire
  });

  it('straightens routes, and gives none to a blocked spot', () => {
    const map = new WalkMap(200, 100, [rect(90, 0, 20, 70)]);
    const r = map.route({ x: 20, y: 20 }, { x: 180, y: 20 })!;
    expect(r.length).toBeLessThan(6); // around the wall's end, not cell by cell
    expect(r.at(-1)).toEqual({ x: 180, y: 20 });
    expect(map.route({ x: 20, y: 20 }, { x: 100, y: 10 })).toBeNull();
  });
});
