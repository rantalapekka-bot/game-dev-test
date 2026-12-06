import { describe, expect, it } from 'vitest';
import { CHALLENGERS, STARTING_DECK } from '../src/game/data/cards';
import { GEAR, GEAR_SLOTS, gearById } from '../src/game/data/gear';
import { BRANCHES } from '../src/game/data/progress';
import { canUpgrade, duelInput, heroMods, moonSetup, newCampaign, nextGearLevel, upgradeGear, vitality, wear } from '../src/game/systems/campaign';
import { effectAmount, foeAttackAmount, startDuel, NO_MODS } from '../src/game/systems/duel';
import { takeGear } from '../src/game/systems/gear';
import { doAction, newJourney, type Journey } from '../src/game/systems/journey';
import { loadCampaign, saveCampaign } from '../src/game/save';
import type { KeyValueStorage } from '../src/engine/save';
import { cardById } from '../src/game/data/cards';

/** Search every find on the map, in order. Returns the messages. */
function searchFinds(j: Journey): string[] {
  const out: string[] = [];
  for (const f of j.map.sites.filter((s) => s.kind === 'find')) {
    j.pos = { ...f.pos };
    j.at = { x: f.pos.x + 0.5, y: f.pos.y + 0.5 };
    j.pack = { wood: 0, food: 0, iron: 0, honey: 0, copper: 0 };
    out.push(...doAction(j, 'search').map((m) => m.logLine ?? m.text));
  }
  return out;
}

describe('gear', () => {
  it('has three of each kind, one for each branch', () => {
    for (const s of GEAR_SLOTS) for (const b of BRANCHES) expect(GEAR.filter((g) => g.slot === s.id && g.branch === b.id)).toHaveLength(1);
    for (const g of GEAR) expect(g.levels).toHaveLength(3);
  });

  it('is worn when found if nothing of its kind is, and can be swapped', () => {
    const c = newCampaign('wear');
    expect(takeGear(c.gear, c.worn, 'bog-iron-axe')).toBe(true);
    expect(c.worn.weapon).toBe('bog-iron-axe');
    expect(takeGear(c.gear, c.worn, 'rune-staff')).toBe(true);
    expect(c.worn.weapon).toBe('bog-iron-axe'); // not replaced
    expect(takeGear(c.gear, c.worn, 'rune-staff')).toBe(false); // already found
    expect(wear(c, 'rune-staff')).toBe(true);
    expect(c.worn.weapon).toBe('rune-staff');
    expect(wear(c, 'rowan-staff')).toBe(false); // not found
  });

  it("the campaign's first find holds gear, at most one piece a moon, and none in the prologue", () => {
    const c = newCampaign('finds');
    const { journey: j } = newJourney(c.seed, undefined, moonSetup(c));
    const lines = searchFinds(j);
    expect(lines.filter((l) => l.startsWith('Found gear'))).toHaveLength(1);
    expect(lines[0]).toMatch(/^Found gear/);
    expect(Object.keys(c.gear)).toHaveLength(1); // shared with the campaign
    // Over many moons, gear keeps turning up, but never two in one moon.
    let pieces = 1;
    for (let moon = 2; moon <= 9; moon++) {
      c.moon = moon;
      const got = searchFinds(newJourney(c.seed, undefined, moonSetup(c)).journey).filter((l) => l.startsWith('Found gear')).length;
      expect(got).toBeLessThanOrEqual(1);
      pieces += got;
    }
    expect(Object.keys(c.gear)).toHaveLength(pieces);
    expect(pieces).toBeGreaterThan(2);
    // The prologue (no campaign) has no gear to find.
    expect(searchFinds(newJourney('prologue').journey).some((l) => l.startsWith('Found gear'))).toBe(false);
  });

  it('is upgraded at the smithy, and the top level needs the bigger forge', () => {
    const c = newCampaign('upgrade');
    takeGear(c.gear, c.worn, 'elk-hide-coat');
    const base = vitality(c);
    c.home = { wood: 20, food: 0, iron: 20, honey: 5, copper: 0 };
    expect(upgradeGear(c, 'elk-hide-coat')).toBe(true);
    expect(c.gear['elk-hide-coat']).toBe(2);
    expect(vitality(c) - base).toBe(gearById('elk-hide-coat').levels[1].vitality! - gearById('elk-hide-coat').levels[0].vitality!);
    expect(nextGearLevel(c, 'elk-hide-coat')!.locked).toBe(true);
    expect(canUpgrade(c, 'elk-hide-coat')).toBe(false);
    c.buildings.smithy = 2;
    expect(upgradeGear(c, 'elk-hide-coat')).toBe(true);
    expect(nextGearLevel(c, 'elk-hide-coat')).toBeNull();
    expect(upgradeGear(c, 'rune-staff')).toBe(false); // not found
  });

  it('only worn gear counts in the duel', () => {
    const c = newCampaign('mods');
    takeGear(c.gear, c.worn, 'rowan-staff');
    takeGear(c.gear, c.worn, 'bog-iron-axe'); // found, not worn
    expect(heroMods(c).regen).toBe(1);
    expect(heroMods(c).strikeBonus).toBe(0);
    wear(c, 'bog-iron-axe');
    expect(heroMods(c).regen).toBe(0);
    expect(heroMods(c).strikeBonus).toBe(1);
  });

  it('the new duel numbers: verse bonus, early breath and ward', () => {
    const challenger = CHALLENGERS[0]!;
    const base = { challenger, deck: [...STARTING_DECK], vitality: 50, fragments: 0 };
    const { state } = startDuel({ ...base, mods: { ...NO_MODS, verseBonus: 2, breathRounds: 2, ward: 3 } }, 'g');
    const plain = startDuel(base, 'g').state;
    expect(state.hero.breath).toBe(plain.hero.breath + 1);
    const verse = cardById('frost-spear');
    expect(effectAmount(state, verse, verse.effects[0]!)).toBe(effectAmount(plain, verse, verse.effects[0]!) + 2);
    const strike = cardById('strike');
    expect(effectAmount(state, strike, strike.effects[0]!)).toBe(effectAmount(plain, strike, strike.effects[0]!)); // not a verse
    expect(foeAttackAmount(state, 10)).toBe(foeAttackAmount(plain, 10) - 3);
    expect(foeAttackAmount(state, 2)).toBe(0);
  });

  it('is kept in the save, and an older save gets empty gear', () => {
    const m = new Map<string, string>();
    const store: KeyValueStorage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
    const c = newCampaign('save');
    takeGear(c.gear, c.worn, 'bee-charm');
    saveCampaign(c, store);
    const back = loadCampaign(store)!;
    expect(back.gear).toEqual({ 'bee-charm': 1 });
    expect(back.worn.charm).toBe('bee-charm');
    expect(duelInput(back, [...STARTING_DECK], 0).mods!.healBonus).toBe(2);
    m.set('songs-of-origin:campaign', JSON.stringify({ version: 1, savedAt: '', data: { seed: 'old', moon: 2 } }));
    const old = loadCampaign(store)!;
    expect(old.gear).toEqual({});
    expect(old.worn).toEqual({ weapon: null, garment: null, charm: null });
  });
});
