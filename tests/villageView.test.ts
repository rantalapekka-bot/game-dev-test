import { describe, expect, it } from 'vitest';
import { VillageView } from '../src/game/villageView';

describe('the drawn village', () => {
  it('has more villagers walking about as Väinölä grows', () => {
    const start = VillageView.walkers({ smithy: 1, sauna: 0, skis: 0, lookout: 0 });
    const grown = VillageView.walkers({ smithy: 2, sauna: 2, skis: 2, lookout: 2 });
    expect(start).toBe(1);
    expect(grown).toBeGreaterThan(start);
    expect(grown).toBeLessThanOrEqual(4);
  });
});
