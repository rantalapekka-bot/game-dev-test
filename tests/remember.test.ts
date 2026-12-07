import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/game/data/cards';
import { emptyLore } from '../src/game/lore';
import { newCampaign, vitality } from '../src/game/systems/campaign';
import { KEEPSAKES, nextRemembrance, REMEMBRANCES, remember, rungsReached } from '../src/game/systems/remember';

/** A lore book with `n` entries, beaten challengers among them. */
function loreOf(n: number) {
  const l = emptyLore();
  l.beaten = ['wolves', 'swan'];
  l.embers = ['fall'];
  l.words = ['Fire', 'Water'];
  l.origins = { kalma: Array.from({ length: Math.max(0, n - 3) }, (_, i) => i) };
  return l;
}

describe("Old Hilja's Tally", () => {
  it('climbs one remembrance per milestone', () => {
    expect(rungsReached(0)).toBe(0);
    expect(rungsReached(7)).toBe(0);
    expect(rungsReached(8)).toBe(1);
    expect(rungsReached(65)).toBe(REMEMBRANCES.length);
    expect(nextRemembrance(8)?.at).toBe(18);
    expect(nextRemembrance(100)).toBeNull();
  });

  it('gives nothing with an empty book or when turned off', () => {
    const c = newCampaign('t');
    remember(c, emptyLore());
    expect(c.remembered).toBe(0);
    const d = newCampaign('t');
    remember(d, loreOf(100), false);
    expect(d.remembered).toBe(0);
    expect(d).toEqual(newCampaign('t'));
  });

  it('remembers vitality, a bundle, a keepsake, an ember and a word at the top', () => {
    const base = vitality(newCampaign('t'));
    const c = newCampaign('t');
    remember(c, loreOf(100));
    expect(c.remembered).toBe(5);
    expect(vitality({ ...c, origin: [] })).toBe(base + 5);
    expect(c.home).toMatchObject({ wood: 2, food: 2, iron: 1 });
    expect(c.keepsake).toBe(KEEPSAKES.swan);
    expect(c.origin.length).toBe(1);
    expect(c.words.length).toBe(1);
  });

  it('only names cards that exist', () => {
    for (const id of Object.values(KEEPSAKES)) expect(CARDS[id], id).toBeDefined();
  });
});
