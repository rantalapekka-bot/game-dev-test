import { describe, expect, it } from 'vitest';
import { OLD_WORDS, STARTING_DECK } from '../src/game/data/cards';
import { canForgeStaff, forgeStaff, moonSetup, newCampaign } from '../src/game/systems/campaign';
import {
  actions,
  atHome,
  buildDeck,
  collapse,
  craft,
  doAction,
  endDay,
  JOURNEY,
  landmarks,
  lightBonfire,
  nearestGoal,
  originPerFragment,
  newJourney,
  nightOptions,
  prologueForest,
  recipeFor,
  routeTo,
  startAction,
  startPrologue,
  stockTotal,
} from '../src/game/systems/journey';
import { CAIRNS, NODES, Terrain } from '../src/game/world/mapgen';
import { standOn, standOnNode } from './helpers';
import { CHALLENGER_ORIGINS } from '../src/game/data/story';

describe('journey', () => {
  it('starts at home, warm, with the cairns marked and threats out on the land', () => {
    const { journey: j } = newJourney('start');
    expect(atHome(j)).toBe(true);
    expect(j.warmth).toBe(JOURNEY.warmth);
    expect(landmarks(j)).toHaveLength(1 + CAIRNS);
    expect(j.threats.some((t) => t.kind === 'wolf')).toBe(true);
    expect(j.map.sites.some((s) => s.kind === 'fire')).toBe(true);
    expect(j.map.sites.some((s) => s.kind === 'sauna')).toBe(true);
  });

  it('gathering takes the whole tile, once the action has run', () => {
    const { journey: j } = newJourney('gather');
    expect(standOnNode(j, Terrain.Forest)).toBe(true);
    expect(startAction(j, 'gather')).toBe(true);
    expect(j.busy?.left).toBe(3);
    expect(startAction(j, 'gather')).toBe(false); // already busy
    doAction(j, 'gather');
    expect(j.pack.wood).toBe(NODES.amount);
    expect(actions(j).some((a) => a.id === 'gather')).toBe(false);
  });

  it('a full pack stops gathering', () => {
    const { journey: j } = newJourney('full');
    standOnNode(j, Terrain.Forest);
    j.pack.food = JOURNEY.packSize;
    expect(actions(j).find((a) => a.id === 'gather')?.enabled).toBe(false);
  });

  it('a sauna gives full warmth, a grove some', () => {
    const { journey: j } = newJourney('sauna');
    const sauna = j.map.sites.find((s) => s.kind === 'sauna')!;
    j.pos = { ...sauna.pos };
    j.warmth = 10;
    doAction(j, 'bathe');
    expect(j.warmth).toBe(JOURNEY.warmth);
    // Once a day each (the v0.6 playtest): the stones have cooled until tomorrow.
    j.warmth = 10;
    expect(actions(j).find((a) => a.id === 'bathe')?.enabled).toBe(false);
    j.pack.wood++; // camping costs fuel and a meal
    j.pack.food++;
    endDay(j, 'camp');
    j.warmth = 10;
    expect(actions(j).find((a) => a.id === 'bathe')?.enabled).toBe(true);
    const grove = j.map.sites.find((s) => s.kind === 'grove')!;
    j.pos = { ...grove.pos };
    j.warmth = 10;
    doAction(j, 'search');
    expect(j.warmth).toBe(10 + JOURNEY.groveWarmth);
    expect(j.pack.honey).toBe(1);
  });

  it('scouting from a hill shows far, says what it found, and points to the nearest cairn for the day', () => {
    // The v0.6 playtest: "scouting doesn't seem super useful".
    const { journey: j } = newJourney('scout');
    expect(standOn(j, Terrain.Hill)).toBe(true);
    const far = { x: j.pos.x, y: j.pos.y + JOURNEY.scoutSight };
    const inMap = j.map.terrain.inBounds(far.x, far.y);
    const msgs = doAction(j, 'scout');
    if (inMap) expect(j.fog.isKnown(far.x, far.y)).toBe(true);
    expect(msgs[0]!.text).toMatch(/^From the hilltop (you spot|you see nothing new)/);
    expect(j.guide).toBe(true);
    expect(nearestGoal(j)).not.toBeNull();
    j.pack.wood++; // camping costs fuel and a meal
    j.pack.food++;
    endDay(j, 'camp');
    expect(j.guide).toBe(false);
  });

  it('searching a cairn gives an origin fragment, a runestone a word', () => {
    const { journey: j } = newJourney('search');
    const cairn = j.map.sites.find((s) => s.kind === 'cairn')!;
    j.pos = { ...cairn.pos };
    const [told] = doAction(j, 'search');
    expect(j.fragments).toBe(1);
    expect(actions(j).some((a) => a.id === 'search')).toBe(false);
    // The v0.7 playtest: say what a cairn is for. It tells a line of the origin, and what the Song of Origin now deals.
    expect(told!.tone).toBe('story');
    expect(told!.quote).toContain(CHALLENGER_ORIGINS[j.challenger.id]![0]);
    expect(told!.note).toContain(`${originPerFragment()} damage now`);
    const stone = j.map.sites.find((s) => s.kind === 'runestone')!;
    j.pos = { ...stone.pos };
    const [word] = doAction(j, 'search');
    expect(j.words).toHaveLength(1);
    expect(word!.text).toContain('make a verse');
  });

  it('after the first word, a runestone mostly holds an old song, and a new word about one time in five', () => {
    // The human's call after the v0.7 playtest: each campaign unlocks different words, and seldom all of them.
    let words = 0;
    let songs = 0;
    for (let i = 0; i < 40; i++) {
      const { journey: j } = newJourney(`runes-${i}`);
      j.words.push('Fire');
      for (const stone of j.map.sites.filter((s) => s.kind === 'runestone')) {
        j.pos = { ...stone.pos };
        const before = j.words.length;
        doAction(j, 'search');
        if (j.words.length > before) words++;
      }
      songs += j.songs;
    }
    expect(words + songs).toBeGreaterThan(100);
    expect(words / (words + songs)).toBeGreaterThan(0.1);
    expect(words / (words + songs)).toBeLessThan(0.32);
  });

  it('camping costs fuel and a meal from the pack, and you wake warm where you slept', () => {
    const { journey: j } = newJourney('camp');
    standOn(j, Terrain.Snow);
    const where = { ...j.pos };
    j.warmth = 5;
    expect(nightOptions(j).map((o) => o.kind)).toEqual(['camp', 'return']);
    // An empty pack can't pay: no camping.
    expect(nightOptions(j).some((o) => o.enabled)).toBe(false);
    expect(endDay(j, 'camp')).toEqual([]);
    expect(j.day).toBe(1);
    j.pack = { wood: 0, food: 0, iron: 2, honey: 1, copper: 0 };
    endDay(j, 'camp');
    expect(j.pack).toEqual({ wood: 0, food: 0, iron: 1, honey: 0, copper: 0 });
    expect(j.day).toBe(2);
    expect(j.warmth).toBe(JOURNEY.warmth);
    expect(j.pos).toEqual(where);
  });

  it('camping can bring you home by morning, the pack unloaded', () => {
    const { journey: j } = newJourney('camp-home');
    standOn(j, Terrain.Forest);
    j.pack = { wood: 3, food: 2, iron: 0, honey: 0, copper: 0 };
    endDay(j, 'return');
    expect(atHome(j)).toBe(true);
    expect(j.home).toEqual({ wood: 2, food: 1, iron: 0, honey: 0, copper: 0 });
    expect(stockTotal(j.pack)).toBe(0);
  });

  it('only resting at home unloads the pack, and that ends the day', () => {
    const { journey: j } = newJourney('unload');
    j.pack.iron = 2;
    expect(nightOptions(j)[0]!.label).toBe('Unload and rest');
    endDay(j, 'home');
    expect(j.home.iron).toBe(2);
    expect(j.pack.iron).toBe(0);
    expect(j.day).toBe(2);
  });

  it('collapsing from cold carries you home, banks half the pack and ends the day', () => {
    const { journey: j } = newJourney('collapse');
    standOn(j, Terrain.Forest);
    j.pack.wood = 5;
    j.pack.iron = 2;
    collapse(j);
    expect(atHome(j)).toBe(true);
    expect(j.day).toBe(2);
    expect(j.home).toEqual({ wood: 2, food: 0, iron: 1, honey: 0, copper: 0 });
    expect(stockTotal(j.pack)).toBe(0);
  });

  it('the moon ends after the last day; far from home, half the pack is lost', () => {
    const { journey: j } = newJourney('moon');
    for (let d = 1; d < JOURNEY.days; d++) endDay(j, nightOptions(j)[0]!.kind);
    standOn(j, Terrain.Snow);
    j.pack.wood = 5;
    j.pack.food = 1;
    endDay(j, 'camp'); // burns 1 wood and eats the food: 4 wood left, half of it lost
    expect(j.moonOver).toBe(true);
    expect(j.home.wood).toBe(2);
    expect(atHome(j)).toBe(true);
  });

  it('click routes go around lakes and never into the dark', () => {
    const { journey: j } = newJourney('route');
    let lake: { x: number; y: number } | null = null;
    for (let y = 0; y < j.map.height && !lake; y++)
      for (let x = 0; x < j.map.width && !lake; x++) if (j.map.terrain.get(x, y) === Terrain.Lake) lake = { x, y };
    if (lake) expect(routeTo(j, lake)).toBeNull();
    expect(routeTo(j, { x: j.map.width - 1, y: 0 })).toBeNull();
    const target = j.map.sites.find((s) => s.kind === 'cairn')!.pos;
    const route = routeTo(j, target)!;
    expect(route.at(-1)).toEqual(target);
    for (const p of route) expect([Terrain.Lake, Terrain.Darkness]).not.toContain(j.map.terrain.get(p.x, p.y));
  });

  it('prologue: no threats, a forest with enough wood, and the bonfire lights with 3 wood home', () => {
    const { journey: j } = newJourney('prologue');
    startPrologue(j);
    expect(j.bonfireLit).toBe(false);
    expect(j.threats).toEqual([]);
    const f = prologueForest(j)!;
    expect(j.map.terrain.get(f.x, f.y)).toBe(Terrain.Forest);
    expect(j.map.stock.get(f.x, f.y)).toBeGreaterThanOrEqual(JOURNEY.bonfireWood);
    j.pack.wood = 2;
    expect(lightBonfire(j)).toEqual([]);
    j.pack.wood = 4;
    standOn(j, Terrain.Forest);
    expect(lightBonfire(j)).toEqual([]); // the wood has to be brought to the village
    j.at = { x: j.map.village.x + 0.5, y: j.map.village.y + 0.5 };
    j.pos = { ...j.map.village };
    expect(lightBonfire(j)).toHaveLength(1);
    expect(j.bonfireLit).toBe(true);
    expect(j.pack.wood).toBe(1);
  });

  it('crafting spends home resources; the deck has crafts, verses and the origin song', () => {
    const home = { wood: 3, food: 0, iron: 2, honey: 0, copper: 0 };
    expect(craft(home, recipeFor('iron-spear'))).toBe(true);
    expect(craft(home, recipeFor('iron-spear'))).toBe(false);
    expect(home.iron).toBe(0);
    const deck = buildDeck(['iron-spear'], ['Frost', 'Iron'], 2);
    expect(deck).toEqual([...STARTING_DECK, 'iron-spear', 'frost-spear', 'origin']);
    expect(buildDeck([], [], 0)).toEqual(STARTING_DECK);
  });

  it("Vipunen sleeps until the smithy's iron staff wakes him; then he gives the oldest words and a chapter of the tale", () => {
    const c = newCampaign('vipunen');
    c.moon = 4;
    const search = () => {
      const { journey: j } = newJourney(c.seed, undefined, moonSetup(c));
      const barrow = j.map.sites.find((s) => s.kind === 'barrow')!;
      expect(barrow).toBeTruthy();
      j.pos = { ...barrow.pos };
      return doAction(j, 'search');
    };
    // Found asleep: no words, but the campaign knows where he is, and the staff can be forged.
    expect(search()[0]!.title).toBe("Vipunen's Barrow");
    expect(c.words).not.toContain(OLD_WORDS[0]);
    expect(c.quests).toContain('vipunen-found');
    expect(canForgeStaff(c)).toBe(false); // nothing in the storehouse yet
    c.home = { wood: 2, food: 0, iron: 3, honey: 0, copper: 0 };
    expect(forgeStaff(c)).toBe(true);
    expect(c.home).toEqual({ wood: 0, food: 0, iron: 0, honey: 0, copper: 0 });
    expect(canForgeStaff(c)).toBe(false); // one is enough
    // The next moon, the staff wakes him.
    c.moon = 5;
    const msgs = search();
    expect(c.words).toEqual(expect.arrayContaining(OLD_WORDS)); // shared with the campaign
    expect(msgs.some((m) => m.tale === 'belly')).toBe(true);
    expect(msgs.every((m) => m.tone === 'story')).toBe(true);
    c.moon = 6;
    // Once woken, he sleeps on: no barrow in later moons, and none in Act I.
    expect(newJourney(c.seed, undefined, moonSetup(c)).journey.map.sites.some((s) => s.kind === 'barrow')).toBe(false);
    expect(newJourney('act1', undefined, moonSetup(newCampaign('act1'))).journey.map.sites.some((s) => s.kind === 'barrow')).toBe(false);
  });
});
