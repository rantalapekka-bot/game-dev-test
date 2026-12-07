import { describe, expect, it } from 'vitest';
import { LEGENDARY_WORDS, OLD_WORDS, STARTING_DECK } from '../src/game/data/cards';
import { canForgeStaff, forgeStaff, moonSetup, newCampaign, QUESTS, shardsFound } from '../src/game/systems/campaign';
import { reachable } from '../src/engine/grid';
import {
  daysIn,
  ACTION_TIME,
  actions,
  atHome,
  BRAND,
  buildDeck,
  campShortfall,
  collapse,
  craft,
  doAction,
  DRAIN,
  drainAt,
  endDay,
  JOURNEY,
  landmarks,
  lightBonfire,
  nearestGoal,
  originPerFragment,
  newJourney,
  passable,
  nightOptions,
  prologueForest,
  recipeFor,
  routeTo,
  siteAt,
  SPEED,
  startAction,
  startPrologue,
  stockTotal,
  emptyStock,
  QUEST_COSTS,
  type Journey,
  type MoonSetup,
} from '../src/game/systems/journey';
import { CAIRNS, CARVING_CHANCE, MAP_SIZE, NODES, siteGone, Terrain, type Site } from '../src/game/world/mapgen';
import { standOn, standOnNode } from './helpers';
import { CHALLENGER_ORIGINS, EAST_FINDS, FINDS } from '../src/game/data/story';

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

  it('Act I moons have 9 days, later moons 7 (the Act II playtest of v0.10)', () => {
    expect([1, 2, 3].map(daysIn)).toEqual([9, 9, 9]);
    expect([4, 6, 7, 9].map(daysIn)).toEqual([7, 7, 7, 7]);
    const c = newCampaign('days');
    c.moon = 4;
    const { journey: j, messages } = newJourney('days4', undefined, moonSetup(c));
    expect(messages[0]!.quote).toContain('in 7 days');
    for (let d = 1; d < 7; d++) endDay(j, 'home');
    expect(j.moonOver).toBe(false);
    endDay(j, 'home');
    expect(j.moonOver).toBe(true);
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

/** A moon's setup, standing alone (no campaign). */
const setupAt = (moon: number, more: Partial<MoonSetup> = {}): MoonSetup => ({ moon, home: emptyStock(), words: [], packBonus: 0, skis: false, lookout: 0, origin: [], quests: [], ...more });

/** Stand on the first site of a kind and search it. */
function searchSite(j: Journey, kind: Site['kind']): { site: Site; msgs: ReturnType<typeof doAction> } {
  const site = j.map.sites.find((s) => s.kind === kind)!;
  j.pos = { ...site.pos };
  j.at = { x: site.pos.x + 0.5, y: site.pos.y + 0.5 };
  return { site, msgs: doAction(j, 'search') };
}

describe('the lands and Act III', () => {
  it('iron ore in the fell sides: gathered as iron, and counted when scouting', () => {
    const fells = () => newJourney('fell-iron', undefined, setupAt(7)).journey;
    const j = fells();
    const w = j.map.width;
    const at = (i: number) => {
      j.pos = { x: i % w, y: Math.floor(i / w) };
      j.at = { x: j.pos.x + 0.5, y: j.pos.y + 0.5 };
    };
    const iron = [...j.map.ironOre][0]!;
    const copper = j.map.stock.cells.findIndex((n, i) => n > 0 && j.map.terrain.cells[i] === Terrain.Hill && !j.map.ironOre.has(i));
    at(iron);
    expect(actions(j).find((a) => a.id === 'gather')?.label).toBe('Gather iron');
    expect(doAction(j, 'gather')[0]!.text).toBe('You gather 2 iron.');
    expect(j.pack.iron).toBe(2);
    at(copper);
    doAction(j, 'gather');
    expect(j.pack.copper).toBe(2);

    // Scouting counts an iron node among the places to gather: the same land with and without one in sight.
    const scouted = (withIron: boolean) => {
      const k = fells();
      const p = { x: 3, y: 3 };
      const q = { x: 5, y: 3 };
      k.pos = p;
      k.at = { x: p.x + 0.5, y: p.y + 0.5 };
      k.map.terrain.set(p.x, p.y, Terrain.Hill);
      k.map.terrain.set(q.x, q.y, Terrain.Hill);
      k.map.sites = k.map.sites.filter((s) => s.pos.x !== q.x || s.pos.y !== q.y);
      k.map.stock.set(q.x, q.y, withIron ? 2 : 0);
      k.map.ironOre.add(q.y * k.map.width + q.x);
      expect(k.fog.isKnown(q.x, q.y)).toBe(false);
      const text = doAction(k, 'scout')[0]!.text;
      return Number(/(\d+) places? to gather/.exec(text)?.[1] ?? 0);
    };
    expect(scouted(true)).toBe(scouted(false) + 1);
  });

  it('the fells hold a shard, the forge and the stone; the old forge only on moons 8 and 9', () => {
    const kinds = (moon: number, more: Partial<MoonSetup> = {}) => newJourney('fells', undefined, setupAt(moon, more)).journey.map.sites.map((s) => s.kind);
    expect(kinds(7)).toEqual(expect.arrayContaining(['shard', 'forge', 'ukko']));
    expect(kinds(7)).not.toContain('oldforge');
    expect(kinds(8)).toContain('oldforge');
    expect(kinds(9, { quests: [QUESTS.oldForge] })).not.toContain('oldforge');
    expect(kinds(8, { words: ['Copper', 'Storm'] })).not.toContain('forge');
    expect(kinds(8, { words: ['Copper', 'Storm'] })).not.toContain('ukko');
    expect(kinds(9, { quests: [QUESTS.shard(1), QUESTS.shard(2), QUESTS.shard(3)] })).not.toContain('shard');
    for (const k of ['shard', 'forge', 'ukko', 'oldforge', 'carving']) expect(kinds(4)).not.toContain(k);
  });

  it('a shard of the Sampo is found each moon of Act III, in order', () => {
    const quests: string[] = [];
    const { journey: a } = newJourney('shard', undefined, setupAt(7, { quests }));
    const { msgs } = searchSite(a, 'shard');
    expect(quests).toEqual([QUESTS.shard(1)]);
    expect(msgs[0]!.tone).toBe('story');
    const { journey: b } = newJourney('shard', undefined, setupAt(8, { quests }));
    searchSite(b, 'shard');
    expect(shardsFound(quests)).toBe(2);
  });

  it("Ilmarinen's forge: found first, then 4 copper ore in the pack teach the word Copper", () => {
    const quests: string[] = [];
    const words: string[] = [];
    const { journey: j } = newJourney('forge', undefined, setupAt(7, { quests, words }));
    j.pack.copper = 2;
    const first = searchSite(j, 'forge');
    expect(quests).toContain(QUESTS.ilmarinenFound);
    expect(first.site.searched).toBe(false); // come back with the ore
    expect(words).not.toContain('Copper');
    j.pack.copper = 5;
    expect(actions(j).find((a) => a.id === 'search')!.tip).toContain('Give Ilmarinen');
    searchSite(j, 'forge');
    expect(words).toContain('Copper');
    expect(j.pack.copper).toBe(5 - QUEST_COSTS.forgeCopper);
  });

  it("Ukko's offering stone takes 1 honey for the word Storm", () => {
    const { journey: j } = newJourney('ukko', undefined, setupAt(7));
    expect(searchSite(j, 'ukko').site.searched).toBe(false);
    expect(j.words).not.toContain('Storm');
    j.pack.honey = 2;
    searchSite(j, 'ukko');
    expect(j.words).toContain('Storm');
    expect(j.pack.honey).toBe(1);
  });

  it('the old forge gives the third fragment of the Long Night', () => {
    const quests: string[] = [];
    const { journey: j } = newJourney('oldforge', undefined, setupAt(8, { quests }));
    searchSite(j, 'oldforge');
    expect(quests).toContain(QUESTS.oldForge);
  });

  it('a rock carving now and then, on the fells: a legendary word, never found before if there is one', () => {
    const found = Array.from({ length: 30 }, (_, i) => newJourney(`carve${i}`, undefined, setupAt(7)).journey.map.sites.some((s) => s.kind === 'carving')).filter(Boolean).length;
    expect(found).toBeGreaterThan(30 * CARVING_CHANCE * 0.4);
    expect(found).toBeLessThan(30 * CARVING_CHANCE * 1.8);
    const seed = Array.from({ length: 30 }, (_, i) => `carve${i}`).find((s) => newJourney(s, undefined, setupAt(7)).journey.map.sites.some((x) => x.kind === 'carving'))!;
    // Every legendary word but one was found in earlier runs: that one comes first.
    const fresh = LEGENDARY_WORDS[2]!;
    const { journey: j } = newJourney(seed, undefined, setupAt(7, { legendsFound: LEGENDARY_WORDS.filter((w) => w !== fresh) }));
    const { msgs } = searchSite(j, 'carving');
    expect(j.words).toContain(fresh);
    expect(msgs[0]!.tone).toBe('story');
    // With every legendary word known, it holds old songs for Hiillos.
    const { journey: k } = newJourney(seed, undefined, setupAt(7, { words: [...LEGENDARY_WORDS.slice(0, 4)] }));
    k.words.push(LEGENDARY_WORDS[4]!);
    searchSite(k, 'carving');
    expect(k.songs).toBeGreaterThan(0);
  });

  it('copper ore is gathered on the fells, and there is no bog iron there', () => {
    const { journey: j } = newJourney('copper', undefined, setupAt(7));
    expect(standOnNode(j, Terrain.Hill)).toBe(true);
    expect(actions(j).find((a) => a.id === 'gather')!.label).toBe('Gather copper');
    expect(j.map.terrain.cells).not.toContain(Terrain.Bog);
  });

  it("the elder's note fits the land; the dark starts over in each act's land", () => {
    const note = (moon: number, more: Partial<MoonSetup> = {}) => newJourney('note', undefined, setupAt(moon, more)).messages[0]!.note!;
    expect(note(7)).toContain('Ilmarinen');
    expect(note(7)).toContain('Ukko');
    expect(note(7)).not.toContain('dark has drawn back');
    expect(note(4)).toContain('fords');
    expect(note(2, { wins: 1, last: 'won' })).toContain('dark has drawn back');
    // The first moon of an act opens as narrow as Act I's first.
    const open = (moon: number, wins: number) => newJourney('dark', undefined, setupAt(moon, { wins })).journey.map.terrain.get(MAP_SIZE.open + 1, 3);
    expect(open(4, 3)).toBe(Terrain.Darkness);
    expect(open(5, 4)).not.toBe(Terrain.Darkness);
    expect(newJourney('dark', undefined, setupAt(5, { wins: 4, actWins: 0 })).journey.map.terrain.get(MAP_SIZE.open + 1, 3)).toBe(Terrain.Darkness);
  });

  it("home is a camp after Act I, and the river's finds tell of Tuonela", () => {
    const { journey: j } = newJourney('camp', undefined, setupAt(4));
    j.pack.wood = 1;
    expect(collapse(j).map((m) => m.text).join(' ')).toContain('the camp');
    const sites = j.map.sites.filter((s) => s.kind === 'find');
    const texts = sites.flatMap((f) => {
      j.pos = { ...f.pos };
      j.pack = emptyStock();
      return doAction(j, 'search').map((m) => m.text);
    });
    expect(texts.some((t) => EAST_FINDS.some((f) => t.startsWith(f.text)))).toBe(true);
    expect(texts.some((t) => FINDS.some((f) => t.startsWith(f.text)))).toBe(false);
  });
});

describe('the v0.9 Act I playtest', () => {
  it("the prologue's forest is a real walk from Väinölä, but near enough that the cold can't win", () => {
    for (const seed of ['aurora-5689', 'prologue', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const { journey: j } = newJourney(seed);
      startPrologue(j);
      const f = prologueForest(j)!;
      expect(j.map.terrain.get(f.x, f.y)).toBe(Terrain.Forest);
      expect(j.map.stock.get(f.x, f.y)).toBeGreaterThanOrEqual(JOURNEY.bonfireWood);
      // At least prologueSteps steps by the shortest way (the log's forest was two steps off, beside the bonfire).
      const steps = reachable(j.map.width, j.map.height, j.map.village, Infinity, (x, y) => (passable(j, x, y) ? 1 : Infinity));
      expect(steps.cost.get(f.y * j.map.width + f.x)).toBeGreaterThanOrEqual(JOURNEY.prologueSteps);
      // There and back, and the gathering, on the fastest route: well within a full bar of warmth.
      const route = routeTo(j, f)!;
      const cold = route.reduce((n, p) => n + DRAIN[j.map.terrain.get(p.x, p.y)] / SPEED[j.map.terrain.get(p.x, p.y)], 0);
      expect(2 * cold + ACTION_TIME.gather * DRAIN[Terrain.Forest]).toBeLessThan(JOURNEY.warmth / 2);
    }
  });

  it('a one-time site is gone once searched; campfires, saunas and the barrow stay', () => {
    const { journey: j } = newJourney('gone', undefined, setupAt(4));
    const { site } = searchSite(j, 'find');
    expect(site.searched).toBe(true);
    expect(siteGone(site)).toBe(true);
    expect(siteAt(j, site.pos)).toBeUndefined();
    expect(actions(j).some((a) => a.id === 'search')).toBe(false);
    const cairn = searchSite(j, 'cairn').site;
    expect(landmarks(j)).not.toContainEqual(cairn.pos);
    expect(nearestGoal(j)).not.toEqual(cairn.pos);
    // Vipunen sleeps on: his barrow is still there to come back to.
    const barrow = searchSite(j, 'barrow').site;
    expect(siteAt(j, barrow.pos)).toBe(barrow);
    for (const s of j.map.sites.filter((x) => x.kind === 'fire' || x.kind === 'sauna')) expect(siteAt(j, s.pos)).toBe(s);
  });

  it("Ilmarinen's forge stays until he gets his ore", () => {
    const { journey: j } = newJourney('gone-forge', undefined, setupAt(7));
    const { site } = searchSite(j, 'forge');
    expect(siteAt(j, site.pos)).toBe(site);
    j.pack.copper = QUEST_COSTS.forgeCopper;
    doAction(j, 'search');
    expect(siteAt(j, site.pos)).toBeUndefined();
  });

  it("away from home, camping says what the pack lacks, or offers its two ways", () => {
    const { journey: j } = newJourney('camp-box');
    standOn(j, Terrain.Snow);
    expect(campShortfall(j)).toEqual(['1 wood or iron for the fire', '1 food or honey to eat']);
    j.pack.iron = 1;
    expect(campShortfall(j)).toEqual(['1 food or honey to eat']);
    j.pack = { ...emptyStock(), honey: 1 };
    expect(campShortfall(j)).toEqual(['1 wood or iron for the fire']);
    j.pack.wood = 1;
    expect(campShortfall(j)).toEqual([]);
    expect(nightOptions(j).filter((o) => o.enabled).map((o) => o.kind)).toEqual(['camp', 'return']);
  });

  it('a sauna holds nothing to gather or fish: E there always bathes', () => {
    for (const seed of ['sauna', 'aurora-5689', 'x', 'y', 'z']) {
      for (const moon of [1, 4, 7]) {
        const { journey: j } = newJourney(seed, undefined, setupAt(moon));
        for (const s of j.map.sites.filter((x) => x.kind === 'sauna')) {
          expect(j.map.stock.get(s.pos.x, s.pos.y)).toBe(0);
          expect(j.map.fishing.has(s.pos.y * j.map.width + s.pos.x)).toBe(false);
        }
      }
    }
    // Even with something left on the tile, the bath is the only thing to do there.
    const { journey: j } = newJourney('sauna');
    const sauna = j.map.sites.find((s) => s.kind === 'sauna')!;
    j.pos = { ...sauna.pos };
    j.at = { x: sauna.pos.x + 0.5, y: sauna.pos.y + 0.5 };
    j.map.stock.set(sauna.pos.x, sauna.pos.y, 2);
    j.map.fishing.add(sauna.pos.y * j.map.width + sauna.pos.x);
    j.warmth = 40;
    expect(actions(j).map((a) => a.id)).toEqual(['bathe']);
  });

  it('a brand from a campfire costs a wood, cuts the cold by a fifth until the day ends, and burns once a day', () => {
    const { journey: j } = newJourney('brand');
    const fire = j.map.sites.find((s) => s.kind === 'fire')!;
    j.at = { x: fire.pos.x + 0.5, y: fire.pos.y + 1.4 };
    j.pos = { x: fire.pos.x, y: Math.floor(j.at.y) };
    expect(actions(j).find((a) => a.id === 'kindle')?.enabled).toBe(false); // no wood
    j.pack.wood = 2;
    j.pack.food = 1;
    expect(startAction(j, 'kindle')).toBe(true);
    j.busy = null;
    expect(doAction(j, 'kindle')).toHaveLength(1);
    expect(j.pack.wood).toBe(2 - BRAND.wood);
    expect(j.brand).toBe(true);
    expect(drainAt(j, Terrain.Snow)).toBeCloseTo(DRAIN[Terrain.Snow] * (1 - BRAND.cut));
    const again = actions(j).find((a) => a.id === 'kindle')!;
    expect(again.enabled).toBe(false);
    expect(again.tip).toBe('Your brand still burns.');
    expect(doAction(j, 'kindle')).toEqual([]);
    expect(j.pack.wood).toBe(2 - BRAND.wood);
    endDay(j, 'camp');
    expect(j.brand).toBe(false);
    expect(drainAt(j, Terrain.Snow)).toBe(DRAIN[Terrain.Snow]);
    // Away from a fire there is nothing to kindle.
    standOn(j, Terrain.Snow);
    expect(actions(j).some((a) => a.id === 'kindle')).toBe(false);
  });
});
