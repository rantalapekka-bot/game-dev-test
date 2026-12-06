import { describe, expect, it } from 'vitest';
import { recipeFor } from '../src/game/systems/journey';
import {
  ACTION_COST,
  actions,
  atHome,
  buildDeck,
  craft,
  doAction,
  endDay,
  JOURNEY,
  landmarks,
  moveTo,
  newJourney,
  nightOptions,
  reach,
  stockTotal,
  type Journey,
} from '../src/game/systems/journey';
import { CAIRNS, Terrain, TERRAIN_INFO } from '../src/game/world/mapgen';
import { STARTING_DECK } from '../src/game/data/cards';

/** Put the apprentice on the first known tile of a terrain (tests skip the walking). */
function standOn(j: Journey, t: Terrain): boolean {
  for (let y = 0; y < j.map.height; y++)
    for (let x = 0; x < j.map.width; x++)
      if (j.map.terrain.get(x, y) === t) {
        j.pos = { x, y };
        j.fog.reveal(x, y, 1);
        return true;
      }
  return false;
}

describe('journey', () => {
  it('starts at home with a full day of stamina and the cairns marked', () => {
    const { journey: j, messages } = newJourney('a');
    expect(atHome(j)).toBe(true);
    expect(j.stamina).toBe(JOURNEY.stamina);
    expect(landmarks(j)).toHaveLength(1 + CAIRNS);
    expect(messages[0]!.tone).toBe('omen');
  });

  it('walking costs the terrain cost of each step and reveals the land', () => {
    const { journey: j } = newJourney('walk');
    const r = reach(j);
    const [i, cost] = [...r.cost].find(([, c]) => c >= 2)!;
    const target = { x: i % j.map.width, y: Math.floor(i / j.map.width) };
    const moved = moveTo(j, target, r)!;
    expect(moved.path.at(-1)).toEqual(target);
    const sum = moved.path.reduce((s, p) => s + TERRAIN_INFO[j.map.terrain.get(p.x, p.y)].moveCost, 0);
    expect(sum).toBe(cost);
    expect(j.stamina).toBe(JOURNEY.stamina - cost);
    expect(j.fog.isKnown(target.x + JOURNEY.sight, target.y) || target.x + JOURNEY.sight >= j.map.width).toBe(true);
  });

  it("can't walk further than today's stamina or into the unknown", () => {
    const { journey: j } = newJourney('far');
    for (const c of reach(j).cost.values()) expect(c).toBeLessThanOrEqual(JOURNEY.stamina);
    expect(moveTo(j, { x: j.map.width - 1, y: 0 })).toBeNull();
  });

  it('gathering takes the whole tile in one action', () => {
    const { journey: j } = newJourney('gather');
    expect(standOn(j, Terrain.Forest)).toBe(true);
    const before = j.map.stock.get(j.pos.x, j.pos.y);
    doAction(j, 'gather');
    expect(j.pack.wood).toBe(before);
    expect(j.map.stock.get(j.pos.x, j.pos.y)).toBe(0);
    expect(j.stamina).toBe(JOURNEY.stamina - ACTION_COST.gather);
    expect(actions(j).some((a) => a.id === 'gather')).toBe(false);
  });

  it('actions need stamina', () => {
    const { journey: j } = newJourney('tired');
    standOn(j, Terrain.Forest);
    j.stamina = 1;
    const g = actions(j).find((a) => a.id === 'gather')!;
    expect(g.enabled).toBe(false);
    expect(doAction(j, 'gather')).toEqual([]);
  });

  it('searching sites gives words, honey and origin fragments', () => {
    const { journey: j } = newJourney('sites');
    for (const kind of ['runestone', 'grove', 'cairn'] as const) {
      const site = j.map.sites.find((s) => s.kind === kind)!;
      j.pos = { ...site.pos };
      j.stamina = JOURNEY.stamina;
      expect(doAction(j, 'search').length).toBeGreaterThan(0);
      expect(site.searched).toBe(true);
    }
    expect(j.words).toHaveLength(1);
    expect(j.pack.honey).toBe(1);
    expect(j.fragments).toBe(1);
  });

  it('a camp needs wood and keeps you warm; the cold costs stamina', () => {
    const { journey: j } = newJourney('night');
    standOn(j, Terrain.Snow);
    expect(nightOptions(j).find((o) => o.kind === 'camp')!.enabled).toBe(false);
    endDay(j, 'cold');
    expect(j.day).toBe(2);
    expect(j.stamina).toBe(JOURNEY.coldStamina);
    j.pack.wood = 1;
    endDay(j, 'camp');
    expect(j.pack.wood).toBe(0);
    expect(j.stamina).toBe(JOURNEY.stamina);
    expect(nightOptions(j).find((o) => o.kind === 'camp')!.enabled).toBe(true); // the old camp is free
  });

  it('the moon ends after the last day; far from home, half the pack is lost', () => {
    const { journey: j } = newJourney('moon');
    standOn(j, Terrain.Snow);
    j.pack.iron = 5;
    j.pack.wood = 0;
    for (let d = 0; d < JOURNEY.days; d++) endDay(j, 'cold');
    expect(j.moonOver).toBe(true);
    expect(j.home.iron).toBe(2);
    expect(stockTotal(j.pack)).toBe(0);
    expect(atHome(j)).toBe(true);
  });

  it('walking home banks the pack', () => {
    const { journey: j } = newJourney('bank');
    const home = { ...j.pos };
    j.pos = { x: home.x + 1, y: home.y };
    j.pack.food = 3;
    moveTo(j, home);
    expect(j.home.food).toBe(3);
    expect(j.pack.food).toBe(0);
  });

  it('crafting spends home resources; the deck has crafts, verses and the origin song', () => {
    const home = { wood: 3, food: 0, iron: 2, honey: 0 };
    expect(craft(home, recipeFor('iron-spear'))).toBe(true);
    expect(craft(home, recipeFor('iron-spear'))).toBe(false);
    expect(home.iron).toBe(0);
    const deck = buildDeck(['iron-spear'], ['Frost', 'Iron'], 2);
    expect(deck).toEqual([...STARTING_DECK, 'iron-spear', 'frost-spear', 'origin']);
    expect(buildDeck([], [], 0)).toEqual(STARTING_DECK);
  });
});
