/**
 * Card duel content: Hiillos's cards, the recipes that turn gathered resources into cards, the verses made
 * from lost words, and the three challengers. Numbers are tuned with `npm run balance`.
 * Rules live in systems/duel.ts; see docs/design/mechanics.md for the design.
 */

export type Resource = 'wood' | 'food' | 'iron' | 'honey' | 'copper';
export const RESOURCES: Resource[] = ['wood', 'food', 'iron', 'honey', 'copper'];

/**
 * The resources shown in an act. Copper ore is found only on the Fells of Pohjola (Act III, the human's call after the
 * eighth playtest), so it is hidden before then unless some is held.
 */
export const resourcesShown = (act: number, ...stocks: Partial<Record<Resource, number>>[]): Resource[] =>
  RESOURCES.filter((r) => r !== 'copper' || act >= 3 || stocks.some((s) => (s[r] ?? 0) > 0));

/** Elements and kinds. A challenger is weak to some tags (+50% damage) and resists others (-50%). */
export type Tag = 'fire' | 'iron' | 'frost' | 'stone' | 'beast' | 'light' | 'water' | 'copper' | 'storm';

/** Card art keys (see game/assets.ts). */
export type CardIcon =
  | 'cut' | 'guard' | 'armor' | 'weapon' | 'fireball' | 'heal' | 'dish' | 'vision'
  | 'bookFire' | 'bookIce' | 'bookRock' | 'bookPlant' | 'bookWind' | 'sun'
  | 'orbFire' | 'mist' | 'snow' | 'defenseUp' | 'shuriken' | 'rockSpike' | 'explosion' | 'cook' | 'kunai' | 'camouflage' | 'sing' | 'orbLight' | 'amulet' | 'counter' | 'hook' | 'harvest' | 'orbWater'
  // Act III (copper, storm, the legendary verses and the True Origin).
  | 'mine' | 'ring' | 'helmet' | 'attackUpgrade' | 'arrow' | 'orbPlant' | 'bookDarkness' | 'bookThunder' | 'rain' | 'bookLight' | 'luckUpgrade' | 'plant' | 'waterCanon' | 'nightMoon';

export type CardEffect =
  /** `pierce`: ignores the foe's block (storm). */
  | { kind: 'damage'; amount: number; hits?: number; pierce?: boolean }
  /** Until Hiillos's next round, every hit he takes deals this much copper damage back (ignoring block). */
  | { kind: 'thorns'; amount: number }
  /** Ends the duel in song (the True Origin): playable only once Louhi is the eagle. */
  | { kind: 'trueOrigin' }
  | { kind: 'block'; amount: number }
  | { kind: 'heal'; amount: number }
  | { kind: 'breath'; amount: number }
  | { kind: 'draw'; amount: number }
  /** The foe's attacks are weaker by pct for a number of its actions. */
  | { kind: 'weaken'; pct: number; rounds: number }
  /** The foe loses its next action. */
  | { kind: 'stun' }
  /** Damage equal to perFragment x origin fragments found. */
  | { kind: 'origin'; perFragment: number }
  /** Burns away every fever in hand and clears venom (Löyly). */
  | { kind: 'cleanse' }
  /** The foe loses this much of the attack it has gained. */
  | { kind: 'sap'; amount: number };

/** 'curse': put into Hiillos's deck by a challenger (Loviatar's fevers). */
export type CardSource = 'base' | 'craft' | 'verse' | 'origin' | 'curse';

export interface CardDef {
  id: string;
  name: string;
  /** Breath to play it. */
  cost: number;
  effects: CardEffect[];
  tags: Tag[];
  icon: CardIcon;
  source: CardSource;
  /** Removed for the rest of the duel once played. */
  exhaust?: boolean;
  /** Hurts Hiillos by this much if still in hand when the round ends (a fever). */
  burn?: number;
  text: string;
}

const card = (c: CardDef) => c;

export const CARDS: Record<string, CardDef> = Object.fromEntries(
  [
    // Hiillos's own moves: the starting deck.
    card({ id: 'strike', name: 'Ember Strike', cost: 1, effects: [{ kind: 'damage', amount: 6 }], tags: [], icon: 'cut', source: 'base', text: 'Deal 6.' }),
    card({ id: 'guard', name: 'Guard', cost: 1, effects: [{ kind: 'block', amount: 5 }], tags: [], icon: 'guard', source: 'base', text: 'Block 5.' }),
    // Crafted from what the apprentice brings home.
    card({ id: 'torch', name: 'Torch', cost: 0, effects: [{ kind: 'damage', amount: 4 }], tags: ['fire'], icon: 'fireball', source: 'craft', exhaust: true, text: 'Deal 4 fire. Burns out: once per duel.' }),
    card({ id: 'pine-shield', name: 'Pine Shield', cost: 1, effects: [{ kind: 'block', amount: 9 }], tags: [], icon: 'armor', source: 'craft', text: 'Block 9.' }),
    card({ id: 'iron-spear', name: 'Bog-Iron Spear', cost: 1, effects: [{ kind: 'damage', amount: 10 }], tags: ['iron'], icon: 'weapon', source: 'craft', text: 'Deal 10 iron.' }),
    card({ id: 'iron-ward', name: 'Iron Ward', cost: 1, effects: [{ kind: 'block', amount: 8 }, { kind: 'damage', amount: 4 }], tags: ['iron'], icon: 'guard', source: 'craft', text: 'Block 8. Deal 4 iron.' }),
    // The smithy at level 2.
    card({ id: 'forged-axe', name: 'Forged Axe', cost: 1, effects: [{ kind: 'damage', amount: 15 }], tags: ['iron'], icon: 'weapon', source: 'craft', text: 'Deal 15 iron.' }),
    card({ id: 'iron-shield', name: 'Iron Shield', cost: 1, effects: [{ kind: 'block', amount: 14 }], tags: ['iron'], icon: 'armor', source: 'craft', text: 'Block 14.' }),
    card({ id: 'trail-bread', name: 'Trail Bread', cost: 0, effects: [{ kind: 'heal', amount: 5 }], tags: [], icon: 'dish', source: 'craft', text: 'Heal 5.' }),
    card({ id: 'honey-mead', name: 'Honey Mead', cost: 0, effects: [{ kind: 'breath', amount: 2 }, { kind: 'draw', amount: 1 }], tags: [], icon: 'heal', source: 'craft', exhaust: true, text: '+2 breath, draw 1. Once per duel.' }),
    // The element cards (the human, after the eighth playtest: "at least 3 craftable cards for each element, 1-2
    // offensive and 1-2 defensive"). AI drafts, names and numbers both; tests/duel.test.ts checks the rule holds.
    // Fire.
    card({ id: 'tar-brand', name: 'Tar Brand', cost: 1, effects: [{ kind: 'damage', amount: 8 }], tags: ['fire'], icon: 'orbFire', source: 'craft', text: 'Deal 8 fire. Pine tar burns long.' }),
    card({ id: 'smoke', name: 'Sauna Smoke', cost: 1, effects: [{ kind: 'weaken', pct: 0.3, rounds: 2 }, { kind: 'block', amount: 3 }], tags: ['fire'], icon: 'mist', source: 'craft', text: "Block 3. Smoke in its eyes: the foe's next 2 attacks are 30% weaker." }),
    // Frost: Act III's since v0.9, retuned for moons 7-9 (act3.md §3a, AI drafts). "The frost bites the sun-born":
    // until the word Frost is known, each frost card played costs Hiillos vitality (FROST_STING, systems/duel.ts).
    card({ id: 'ice-shard', name: 'Ice Shard', cost: 1, effects: [{ kind: 'damage', amount: 9 }, { kind: 'draw', amount: 1 }], tags: ['frost'], icon: 'snow', source: 'craft', text: 'Deal 9 frost. Draw 1. Until you know the word Frost, it bites you for 2.' }),
    card({ id: 'snow-wall', name: 'Snow Wall', cost: 1, effects: [{ kind: 'block', amount: 13 }], tags: ['frost'], icon: 'defenseUp', source: 'craft', text: 'Block 13. Until you know the word Frost, it bites you for 2.' }),
    card({ id: 'hoarfrost', name: 'Hoarfrost', cost: 1, effects: [{ kind: 'damage', amount: 11 }, { kind: 'sap', amount: 4 }], tags: ['frost'], icon: 'shuriken', source: 'craft', text: 'Deal 11 frost. The foe loses 4 of the attack it has gained. Until you know the word Frost, it bites you for 2.' }),
    // Copper, "the metal that rings back" (Act III; act3.md §3b, AI drafts).
    card({ id: 'copper-hatchet', name: 'Copper Hatchet', cost: 1, effects: [{ kind: 'damage', amount: 11 }], tags: ['copper'], icon: 'mine', source: 'craft', text: 'Deal 11 copper.' }),
    card({ id: 'copper-bell', name: 'Copper Bell', cost: 1, effects: [{ kind: 'block', amount: 7 }, { kind: 'thorns', amount: 3 }], tags: ['copper'], icon: 'ring', source: 'craft', text: 'Block 7. Thorns 3: until your next round, every hit you take rings back for 3 copper.' }),
    card({ id: 'copper-coat', name: 'Copper Scale Coat', cost: 1, effects: [{ kind: 'block', amount: 13 }, { kind: 'thorns', amount: 3 }], tags: ['copper'], icon: 'helmet', source: 'craft', text: 'Block 13. Thorns 3: until your next round, every hit you take rings back for 3 copper.' }),
    // Storm, Ukko's thunder (Act III; act3.md §3c, AI drafts).
    card({ id: 'thunder-wedge', name: 'Thunder-Wedge', cost: 1, effects: [{ kind: 'damage', amount: 9, pierce: true }], tags: ['storm'], icon: 'attackUpgrade', source: 'craft', text: "Deal 9 storm. Ignores the foe's block." }),
    card({ id: 'ukko-arrows', name: "Ukko's Arrows", cost: 1, effects: [{ kind: 'damage', amount: 4, hits: 3 }], tags: ['storm'], icon: 'arrow', source: 'craft', text: 'Deal 4 storm, three times.' }),
    card({ id: 'rowan-charm', name: 'Rowan Charm', cost: 1, effects: [{ kind: 'block', amount: 8 }, { kind: 'weaken', pct: 0.25, rounds: 1 }], tags: ['storm'], icon: 'orbPlant', source: 'craft', text: "Block 8. Rauni's rowan: the foe's next attack is 25% weaker." }),
    // Stone.
    card({ id: 'sling-stone', name: 'Sling Stone', cost: 1, effects: [{ kind: 'damage', amount: 9 }], tags: ['stone'], icon: 'rockSpike', source: 'craft', text: 'Deal 9 stone.' }),
    card({ id: 'hearthstone', name: 'Hearthstone', cost: 1, effects: [{ kind: 'block', amount: 7 }, { kind: 'heal', amount: 3 }], tags: ['stone'], icon: 'cook', source: 'craft', text: 'Block 7. Heal 3: a warm stone to hold.' }),
    card({ id: 'millstone', name: 'Millstone', cost: 2, effects: [{ kind: 'damage', amount: 22 }], tags: ['stone'], icon: 'explosion', source: 'craft', text: 'Deal 22 stone.' }),
    // Beast (the tag was 'wolf' until the Act I playtest of v0.9: "Wolves of Pohjola being weak to wolf seems weird").
    card({ id: 'fang-knife', name: 'Wolf-Fang Knife', cost: 1, effects: [{ kind: 'damage', amount: 4, hits: 2 }], tags: ['beast'], icon: 'kunai', source: 'craft', text: 'Deal 4 beast, twice.' }),
    card({ id: 'wolfskin', name: 'Wolfskin Cloak', cost: 1, effects: [{ kind: 'block', amount: 7 }, { kind: 'heal', amount: 2 }], tags: ['beast'], icon: 'camouflage', source: 'craft', text: 'Block 7. Heal 2.' }),
    card({ id: 'hunting-horn', name: 'Hunting Horn', cost: 2, effects: [{ kind: 'damage', amount: 3 }, { kind: 'stun' }], tags: ['beast'], icon: 'sing', source: 'craft', exhaust: true, text: 'Deal 3 beast. The foe loses its next action. Once per duel.' }),
    // Light.
    card({ id: 'candle', name: 'Beeswax Candle', cost: 1, effects: [{ kind: 'damage', amount: 9 }], tags: ['light'], icon: 'orbLight', source: 'craft', text: 'Deal 9 light.' }),
    card({ id: 'lantern', name: 'Birch-Bark Lantern', cost: 1, effects: [{ kind: 'block', amount: 6 }, { kind: 'draw', amount: 1 }], tags: ['light'], icon: 'amulet', source: 'craft', text: 'Block 6. Draw 1.' }),
    card({ id: 'bright-shield', name: 'Bright Shield', cost: 1, effects: [{ kind: 'block', amount: 10 }, { kind: 'damage', amount: 5 }], tags: ['light'], icon: 'counter', source: 'craft', text: 'Block 10. Its glare deals 5 light.' }),
    // Water.
    card({ id: 'fish-spear', name: 'Fish Spear', cost: 1, effects: [{ kind: 'damage', amount: 8 }], tags: ['water', 'iron'], icon: 'hook', source: 'craft', text: 'Deal 8 water and iron.' }),
    card({ id: 'birch-whisk', name: 'Birch Whisk', cost: 1, effects: [{ kind: 'heal', amount: 4 }, { kind: 'cleanse' }], tags: ['water'], icon: 'harvest', source: 'craft', text: 'Heal 4. The sauna whisk drives out every fever in your hand, and the venom in you.' }),
    card({ id: 'seine-net', name: 'Seine Net', cost: 1, effects: [{ kind: 'block', amount: 8 }, { kind: 'sap', amount: 3 }], tags: ['water'], icon: 'orbWater', source: 'craft', text: 'Block 8. Tangled, the foe loses 3 of the attack it has gained.' }),
    // Verses: two lost words each.
    card({ id: 'chain-of-embers', name: 'Chain of Embers', cost: 2, effects: [{ kind: 'damage', amount: 7 }, { kind: 'stun' }], tags: ['fire'], icon: 'bookFire', source: 'verse', exhaust: true, text: 'Deal 7 fire. The foe loses its next action. Once per duel.' }),
    // Raised from 13 to 16 when frost moved to Act III (act3.md §3a).
    card({ id: 'frost-spear', name: 'Frost Spear', cost: 1, effects: [{ kind: 'damage', amount: 16 }], tags: ['frost', 'iron'], icon: 'bookIce', source: 'verse', text: 'Deal 16 frost and iron.' }),
    card({ id: 'mending-song', name: 'Mending Song', cost: 1, effects: [{ kind: 'heal', amount: 12 }], tags: ['water'], icon: 'bookPlant', source: 'verse', text: 'Heal 12.' }),
    card({ id: 'stone-skin', name: 'Stone Skin', cost: 1, effects: [{ kind: 'block', amount: 15 }], tags: ['stone'], icon: 'bookRock', source: 'verse', text: 'Block 15.' }),
    card({ id: 'wolf-hush', name: "Wolf's Hush", cost: 1, effects: [{ kind: 'weaken', pct: 0.4, rounds: 2 }], tags: ['beast'], icon: 'bookWind', source: 'verse', text: "The foe's next 2 attacks are 40% weaker." }),
    // Cost 2, not 3 (the v0.7 playtest: "Dawn Song seems pretty expensive"; at 3 it dealt 7 per breath, barely more than Ember Strike).
    card({ id: 'dawn-song', name: 'Dawn Song', cost: 2, effects: [{ kind: 'damage', amount: 18 }], tags: ['fire', 'light'], icon: 'sun', source: 'verse', text: 'Deal 18 light and fire.' }),
    // Act II's verses. Löyly is made of words known since Act I; the other two need the oldest words, which only
    // Antero Vipunen knows.
    card({ id: 'loyly', name: 'Löyly', cost: 1, effects: [{ kind: 'heal', amount: 6 }, { kind: 'cleanse' }], tags: ['fire', 'water'], icon: 'bookPlant', source: 'verse', text: 'Heal 6. The sauna steam burns away every fever in your hand, and the venom in you.' }),
    card({ id: 'undertow', name: 'Undertow', cost: 1, effects: [{ kind: 'damage', amount: 9 }, { kind: 'sap', amount: 4 }], tags: ['water'], icon: 'bookIce', source: 'verse', text: 'Deal 9 water. The foe loses 4 of the attack it has gained.' }),
    card({ id: 'bears-wrath', name: "Bear's Wrath", cost: 2, effects: [{ kind: 'damage', amount: 10, hits: 2 }], tags: ['iron'], icon: 'bookRock', source: 'verse', text: 'Deal 10 iron, twice.' }),
    // Act III's verses (act3.md §3b-c, AI drafts).
    card({ id: 'ilmarinen-chain', name: "Ilmarinen's Chain", cost: 2, effects: [{ kind: 'stun' }, { kind: 'weaken', pct: 0.3, rounds: 2 }], tags: ['copper'], icon: 'bookDarkness', source: 'verse', exhaust: true, text: "The chain the smith forged for Louhi: the foe loses its next action, and its next 2 attacks are 30% weaker. Once per duel." }),
    card({ id: 'copper-mountain', name: 'Copper Mountain', cost: 1, effects: [{ kind: 'block', amount: 16 }, { kind: 'thorns', amount: 3 }], tags: ['copper'], icon: 'bookRock', source: 'verse', text: 'Block 16. Thorns 3: until your next round, every hit you take rings back for 3 copper.' }),
    card({ id: 'ukko-spark', name: "Ukko's Spark", cost: 1, effects: [{ kind: 'damage', amount: 12, pierce: true }], tags: ['storm', 'fire'], icon: 'bookThunder', source: 'verse', text: "Deal 12 storm and fire. Ignores the foe's block: the spark Ukko struck for a new sun." }),
    card({ id: 'sea-storm', name: 'Sea Storm', cost: 2, effects: [{ kind: 'damage', amount: 7, hits: 3 }], tags: ['storm', 'water'], icon: 'rain', source: 'verse', text: 'Deal 7 storm and water, three times.' }),
    // The legendary forms of five verses: a legendary word upgrades its verse (LEGENDARY_UPGRADES; the human's choice
    // during v0.9). AI drafts: each about a third stronger than the plain verse, with a touch of something more.
    card({ id: 'paiva-dawn', name: "Päivä's Dawn", cost: 2, effects: [{ kind: 'damage', amount: 24 }, { kind: 'heal', amount: 6 }], tags: ['fire', 'light'], icon: 'bookLight', source: 'verse', text: "Deal 24 light and fire, and heal 6: the Sun's own morning, sung by her son." }),
    card({ id: 'kantele-hush', name: "The Kantele's Hush", cost: 1, effects: [{ kind: 'weaken', pct: 0.5, rounds: 3 }], tags: ['beast'], icon: 'sing', source: 'verse', text: "The pike-bone kantele charms every creature: the foe's next 3 attacks are 50% weaker." }),
    card({ id: 'tapio-mantle', name: "Tapio's Mantle", cost: 1, effects: [{ kind: 'block', amount: 20 }, { kind: 'heal', amount: 4 }], tags: ['stone'], icon: 'plant', source: 'verse', text: "Block 20. Heal 4: the forest king's moss-grey cloak." }),
    card({ id: 'ahti-undertow', name: "Ahti's Undertow", cost: 1, effects: [{ kind: 'damage', amount: 12, pierce: true }, { kind: 'sap', amount: 5 }], tags: ['water'], icon: 'waterCanon', source: 'verse', text: "Deal 12 water, ignoring block. The foe loses 5 of the attack it has gained: the sea king's pull." }),
    card({ id: 'luonnotar-song', name: "Luonnotar's Song", cost: 1, effects: [{ kind: 'heal', amount: 15 }, { kind: 'draw', amount: 1 }], tags: ['water'], icon: 'luckUpgrade', source: 'verse', text: 'Heal 15. Draw 1: the air-maiden who rocked on the first sea.' }),
    // Put into the deck by Loviatar's Fevers.
    card({ id: 'fever', name: 'Fever', cost: 1, effects: [], tags: [], icon: 'heal', source: 'curse', exhaust: true, burn: 3, text: 'Spend 1 breath to shake it off for good. Left in hand at the end of the round, it burns you for 3.' }),
    // The origin of the challenger, sung from fragments found at cairns.
    card({ id: 'origin', name: 'Song of Origin', cost: 1, effects: [{ kind: 'origin', perFragment: 9 }], tags: [], icon: 'vision', source: 'origin', exhaust: true, text: 'Sing its origin: deal 9 per fragment found. Once per duel.' }),
    // The ending of song (act3.md §5): in the deck at the shore when the Long Night's origin is whole and the three
    // shards are found (campaign.ts songOpen). AI draft: cost 2.
    card({ id: 'true-origin', name: 'The True Origin', cost: 2, effects: [{ kind: 'trueOrigin' }], tags: [], icon: 'nightMoon', source: 'origin', exhaust: true, text: "Sing how the Long Night began, and Väinölä's part in it. Only once Louhi is the eagle: the duel ends in song." }),
  ].map((c) => [c.id, c]),
);

/**
 * A card in a duel's piles marked by Hiisi's Hornet: the same card, poisoned for the rest of the duel (systems/duel.ts).
 * cardById reads through the mark.
 */
export const TAINT_MARK = '~tainted';
export const isTainted = (id: string): boolean => id.endsWith(TAINT_MARK);
export const untainted = (id: string): string => (isTainted(id) ? id.slice(0, -TAINT_MARK.length) : id);

export function cardById(id: string): CardDef {
  const c = CARDS[untainted(id)];
  if (!c) throw new Error(`unknown card: ${id}`);
  return c;
}

export const STARTING_DECK = ['strike', 'strike', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'guard'];

export interface Recipe {
  card: string;
  needs: Partial<Record<Resource, number>>;
  /** Smithy level needed (1 if not given; see data/progress.ts). */
  smithy?: number;
  /** The act from which the workshop shows it (1 if not given): Act III's elements (frost, copper, storm). */
  act?: number;
}

/** What the village can make from the apprentice's haul. Each craft adds one copy of the card. */
export const RECIPES: Recipe[] = [
  { card: 'torch', needs: { wood: 1 } },
  { card: 'pine-shield', needs: { wood: 2 } },
  { card: 'iron-spear', needs: { iron: 2 } },
  { card: 'iron-ward', needs: { iron: 1, wood: 1 } },
  { card: 'trail-bread', needs: { food: 1 } },
  { card: 'honey-mead', needs: { honey: 1 } },
  { card: 'forged-axe', needs: { iron: 3, wood: 1 }, smithy: 2 },
  { card: 'iron-shield', needs: { iron: 2, wood: 1 }, smithy: 2 },
  { card: 'tar-brand', needs: { wood: 2 } },
  { card: 'smoke', needs: { wood: 1, food: 1 } },
  // Act III's elements: frost (moved there), copper and storm (act3.md §3; AI drafts).
  { card: 'ice-shard', needs: { copper: 1, food: 1 }, act: 3 },
  { card: 'snow-wall', needs: { wood: 1, food: 1 }, act: 3 },
  { card: 'hoarfrost', needs: { copper: 2, honey: 1 }, smithy: 2, act: 3 },
  { card: 'copper-hatchet', needs: { copper: 2 }, act: 3 },
  { card: 'copper-bell', needs: { copper: 1, wood: 1 }, act: 3 },
  { card: 'copper-coat', needs: { copper: 2, iron: 1 }, smithy: 2, act: 3 },
  { card: 'thunder-wedge', needs: { copper: 1, wood: 1 }, act: 3 },
  { card: 'ukko-arrows', needs: { wood: 2, copper: 1 }, act: 3 },
  { card: 'rowan-charm', needs: { wood: 1, honey: 1 }, act: 3 },
  { card: 'sling-stone', needs: { wood: 1, food: 1 } },
  { card: 'hearthstone', needs: { wood: 1, iron: 1 } },
  { card: 'millstone', needs: { iron: 2, wood: 2 }, smithy: 2 },
  { card: 'fang-knife', needs: { iron: 1, food: 1 } },
  { card: 'wolfskin', needs: { food: 2 } },
  { card: 'hunting-horn', needs: { wood: 1, honey: 1 } },
  { card: 'candle', needs: { honey: 1, wood: 1 } },
  { card: 'lantern', needs: { wood: 2, honey: 1 } },
  { card: 'bright-shield', needs: { iron: 2, honey: 1 }, smithy: 2 },
  { card: 'fish-spear', needs: { iron: 1, wood: 1 } },
  { card: 'birch-whisk', needs: { wood: 1, honey: 1 } },
  { card: 'seine-net', needs: { food: 1, wood: 2 } },
];

/** The workshop's tabs: one per element, then the cards of no element. An element added later gets its own tab. */
export const ELEMENTS: Tag[] = ['fire', 'iron', 'stone', 'beast', 'light', 'water', 'frost', 'copper', 'storm'];

/** Which workshop tab a recipe's card goes under: its first element, or null for none. */
export const recipeElement = (r: Recipe): Tag | null => cardById(r.card).tags[0] ?? null;

/** Whether a card is for defending: it blocks, heals, weakens or cleanses (if it also hurts, it still counts here). */
export const isDefensive = (c: CardDef): boolean => c.effects.some((e) => e.kind === 'block' || e.kind === 'heal' || e.kind === 'weaken' || e.kind === 'cleanse');

export interface VerseDef {
  card: string;
  words: [string, string];
}

export const VERSES: VerseDef[] = [
  { card: 'chain-of-embers', words: ['Fire', 'Bind'] },
  { card: 'frost-spear', words: ['Frost', 'Iron'] },
  { card: 'mending-song', words: ['Mend', 'Water'] },
  { card: 'stone-skin', words: ['Stone', 'Bind'] },
  { card: 'wolf-hush', words: ['Wolf', 'Sleep'] },
  { card: 'dawn-song', words: ['Dawn', 'Fire'] },
  { card: 'loyly', words: ['Water', 'Fire'] },
  { card: 'undertow', words: ['Deep', 'Water'] },
  { card: 'bears-wrath', words: ['Bear', 'Iron'] },
  { card: 'ilmarinen-chain', words: ['Copper', 'Bind'] },
  { card: 'copper-mountain', words: ['Copper', 'Stone'] },
  { card: 'ukko-spark', words: ['Storm', 'Fire'] },
  { card: 'sea-storm', words: ['Storm', 'Deep'] },
];

/** Words the apprentice can find at runestones; each verse needs two of them. */
export const WORDS = ['Fire', 'Bind', 'Iron', 'Mend', 'Water', 'Stone', 'Wolf', 'Sleep', 'Dawn'];

/**
 * Act III's words, found only on the Fells of Pohjola (docs/design/act3.md): Frost at the fells' runestones (the human
 * moved frost to Act III: "for a being born from warmth and sunlight mastering frost element would be a challenge"),
 * Copper from Ilmarinen's quest, and Storm at Ukko's offering stone.
 */
export const FELL_WORDS = ['Frost', 'Copper', 'Storm'];

/**
 * The legendary words (the human, during v0.9: "much rarer than others and attainable in Act 3. They could maybe unlock
 * something by themselves, and you'd find in average 1 per run if you scout the entire maps"). Each upgrades one 2-word
 * verse into a legendary form (the human's choice), and each has a legend in the lore book (data/saga.ts LEGENDS). The
 * five words are AI drafts.
 */
export const LEGENDARY_WORDS = ['Luonnotar', 'Tapio', 'Ahti', 'Kantele', 'Päivä'];

/** The words a runestone can hold in an act: Acts I and II share theirs, the fells add Frost. */
export const runeWords = (act: number): string[] => (act >= 3 ? [...WORDS, 'Frost'] : WORDS);

/** The oldest words, never carved on a stone: only Antero Vipunen can give them (Act II). */
export const OLD_WORDS = ['Deep', 'Bear'];

export function versesFromWords(known: Iterable<string>): VerseDef[] {
  const set = new Set(known);
  return VERSES.filter((v) => v.words.every((w) => set.has(w)));
}

/**
 * What each legendary word does (the human chose "upgrade a verse"): it turns one verse into its legendary form. The
 * word counts even before the verse is known: once both of the verse's words are, the deck gets the upgraded card in
 * place of the plain one. The pairings and the cards are AI drafts.
 */
export const LEGENDARY_UPGRADES: Record<string, { verse: string; card: string }> = {
  Päivä: { verse: 'dawn-song', card: 'paiva-dawn' },
  Kantele: { verse: 'wolf-hush', card: 'kantele-hush' },
  Tapio: { verse: 'stone-skin', card: 'tapio-mantle' },
  Ahti: { verse: 'undertow', card: 'ahti-undertow' },
  Luonnotar: { verse: 'mending-song', card: 'luonnotar-song' },
};

/** The card a known verse puts in the deck: its legendary form if its legendary word is known too. */
export function verseCard(verse: string, known: Iterable<string>): string {
  const set = new Set(known);
  const up = Object.entries(LEGENDARY_UPGRADES).find(([word, u]) => u.verse === verse && set.has(word));
  return up ? up[1].card : verse;
}

/** The verse cards for the deck from the words known, legendary upgrades applied (one card per verse). */
export function verseCardsFromWords(known: Iterable<string>): string[] {
  const words = [...known];
  return versesFromWords(words).map((v) => verseCard(v.card, words));
}

// ---------------------------------------------------------------- challengers

export type FoeEffect =
  | { kind: 'attack'; amount: number; hits?: number }
  | { kind: 'block'; amount: number }
  /** Permanently adds to its attacks. */
  | { kind: 'strength'; amount: number }
  /** Hiillos has this much less breath next round. */
  | { kind: 'chill'; amount: number }
  /** Shuffles this many Fever cards into Hiillos's draw pile (Loviatar). */
  | { kind: 'fever'; count: number }
  /** An attack as strong as pct of the last verse Hiillos sang, and at least min (Joukahainen answers your songs). */
  | { kind: 'echo'; pct: number; min: number }
  /** Hiillos's verses cost 1 more breath next round. */
  | { kind: 'mute' }
  /** Hiillos's vitality drops this much for the rest of the duel; healing can't bring it back (Kalma). */
  | { kind: 'rot'; amount: number }
  /** Hiillos draws this many fewer cards next round (the Swan's song). */
  | { kind: 'drowse'; amount: number }
  /** Takes the dearest card from Hiillos's discard pile for the rest of the duel (the ferrywoman's toll). */
  | { kind: 'toll' }
  /** Hiillos loses this much more vitality at the start of every round, block or not (the Serpent). */
  | { kind: 'venom'; amount: number }
  /** Breaks all of Hiillos's block (Otso's Crushing Paw): put it before the attack. */
  | { kind: 'shatter' }
  /** The challenger heals this much (Otso's Winter Sleep). */
  | { kind: 'heal'; amount: number }
  /** Poisons this many of the iron cards in Hiillos's deck: they deal half, and hurt him when played (the Hornet). */
  | { kind: 'taint'; count: number };

export interface FoeMove {
  id: string;
  name: string;
  effects: FoeEffect[];
  /** Chance weight when picking the next move (0 = only as a follow-up). */
  weight: number;
  /** This move is always followed by that one (a telegraphed big attack). */
  next?: string;
  /** A move of the second phase only (Louhi's eagle, `ChallengerDef.phase2`). */
  phase?: 2;
}

export interface ChallengerDef {
  id: string;
  name: string;
  /** Which act's pool it comes from (each act draws 3 of its 6). */
  act: 1 | 2 | 3;
  /** The finale's challenger (Louhi): never drawn into an act's pool. */
  finale?: boolean;
  vitality: number;
  /** Gains this much attack at the end of every round, whatever it did (Iku-Turso). */
  rising?: number;
  weaknesses: Tag[];
  resists: Tag[];
  moves: FoeMove[];
  description: string;
  /** Its most telling move (with any follow-up), which Louhi sends in her first phase if Hiillos beat it this run. */
  signature?: string;
  /** Gains this much attack whenever a crafted card damages it (Kullervo's wrath; verses don't anger him). */
  wrath?: number;
  /** Its Song of Origin with all 3 fragments makes it lay down its sword: wrath and gained attack end (Kullervo). */
  yieldsToSong?: boolean;
  /** Its next move is hidden (Märkähattu, the blind). */
  hidden?: boolean;
  /** The first damage card Hiillos plays each round deals nothing (the Master of Pohjola). */
  parry?: boolean;
  /** Every card Hiillos plays after his second each round costs him this much vitality (Kivutar's pain-stone). */
  painStone?: number;
  /** A second phase from a share of its vitality (Louhi's eagle): only its `phase: 2` moves, and rising attack. */
  phase2?: { at: number; rising: number; name: string; text: string };
}

/**
 * Louhi's first phase when nothing was beaten (a debug duel): her own sendings, as in runos 45-47 (AI drafts).
 */
const LOUHI_SENDINGS: FoeMove[] = [
  { id: 'north-wind', name: 'The North Wind', weight: 2, effects: [{ kind: 'attack', amount: 14 }, { kind: 'chill', amount: 1 }] },
  { id: 'sent-plagues', name: 'The Sent Plagues', weight: 2, effects: [{ kind: 'attack', amount: 9 }, { kind: 'venom', amount: 2 }] },
  { id: 'sent-bear', name: 'The Sent Bear', weight: 2, effects: [{ kind: 'shatter' }, { kind: 'attack', amount: 15 }] },
  { id: 'iron-gate', name: 'The Copper Mountain', weight: 1, effects: [{ kind: 'block', amount: 16 }, { kind: 'strength', amount: 2 }] },
];

/** The eagle of runo 43 (Louhi's second phase): +2 attack every round, and a telegraphed Talons (AI drafts). */
const EAGLE_MOVES: FoeMove[] = [
  { id: 'talon-rake', name: 'Talon Rake', weight: 3, phase: 2, effects: [{ kind: 'attack', amount: 7, hits: 2 }] },
  { id: 'wing-gale', name: 'Wing Gale', weight: 2, phase: 2, effects: [{ kind: 'attack', amount: 11 }, { kind: 'chill', amount: 1 }] },
  { id: 'eagle-rises', name: 'The Eagle Rises', weight: 2, phase: 2, effects: [{ kind: 'block', amount: 14 }], next: 'talons' },
  { id: 'talons', name: 'Talons', weight: 0, phase: 2, effects: [{ kind: 'attack', amount: 26 }] },
];

export const CHALLENGERS: ChallengerDef[] = [
  {
    id: 'wolves',
    signature: 'pack-lunge',
    name: 'Wolves of Pohjola',
    act: 1,
    vitality: 125,
    weaknesses: ['fire', 'beast'],
    resists: [],
    description: 'Grey shapes that run ahead of the dark. They hunt as one.',
    moves: [
      { id: 'bite', name: 'Bite', weight: 3, effects: [{ kind: 'attack', amount: 11 }] },
      { id: 'pack-lunge', name: 'Pack Lunge', weight: 2, effects: [{ kind: 'attack', amount: 4, hits: 3 }] },
      { id: 'howl', name: 'Howl', weight: 1, effects: [{ kind: 'strength', amount: 3 }] },
      { id: 'circle', name: 'Circle', weight: 1, effects: [{ kind: 'block', amount: 8 }, { kind: 'attack', amount: 6 }] },
    ],
  },
  {
    id: 'pakkanen',
    signature: 'frost-grip',
    name: 'Pakkanen, the Frost',
    act: 1,
    vitality: 118,
    weaknesses: ['fire', 'light'],
    resists: ['iron', 'water'],
    description: 'The cold given a name and a grudge. Iron and water only freeze on it.',
    moves: [
      { id: 'biting-cold', name: 'Biting Cold', weight: 3, effects: [{ kind: 'attack', amount: 13 }] },
      { id: 'frost-grip', name: 'Frost Grip', weight: 2, effects: [{ kind: 'attack', amount: 8 }, { kind: 'chill', amount: 1 }] },
      { id: 'deepening-winter', name: 'Deepening Winter', weight: 1, effects: [{ kind: 'strength', amount: 3 }, { kind: 'block', amount: 8 }] },
      { id: 'ice-shell', name: 'Ice Shell', weight: 1, effects: [{ kind: 'block', amount: 16 }] },
    ],
  },
  {
    id: 'hiisi-elk',
    signature: 'lower-antlers',
    name: "Hiisi's Elk",
    act: 1,
    vitality: 112,
    weaknesses: ['iron', 'stone'],
    resists: [],
    description: 'Carved by the demon Hiisi from a rotten log, and fast as rumour.',
    moves: [
      // Its charge and gore were 28 and 15 until the rebalance of 2026-12-07: with every attack 40% harder (GROWTH.foeHit),
      // they were the one-shots of Act I.
      { id: 'gore', name: 'Gore', weight: 3, effects: [{ kind: 'attack', amount: 13 }] },
      { id: 'trample', name: 'Trample', weight: 2, effects: [{ kind: 'attack', amount: 7, hits: 2 }] },
      { id: 'lower-antlers', name: 'Lower Antlers', weight: 2, effects: [{ kind: 'block', amount: 10 }], next: 'wild-charge' },
      { id: 'wild-charge', name: 'Wild Charge', weight: 0, effects: [{ kind: 'attack', amount: 22 }] },
    ],
  },
  // Act I's other three (planned with the human for v0.8). Their numbers are drafts, tuned with npm run balance.
  {
    id: 'pike-mother',
    signature: 'dive',
    name: "The Pike's Mother",
    act: 1,
    vitality: 120,
    weaknesses: ['iron', 'fire'],
    resists: ['water'],
    description: 'Risen from the deep to avenge the great pike, whose jawbone became a kantele. She dives, and comes up biting.',
    moves: [
      { id: 'thrash', name: 'Thrash', weight: 3, effects: [{ kind: 'attack', amount: 7, hits: 2 }] },
      { id: 'cold-current', name: 'Cold Current', weight: 2, effects: [{ kind: 'attack', amount: 9 }, { kind: 'chill', amount: 1 }] },
      // Teeth and Rising Jaws were 12 and 26 until the rebalance of 2026-12-07, like the elk's charge.
      { id: 'teeth', name: 'Teeth', weight: 2, effects: [{ kind: 'attack', amount: 11 }] },
      { id: 'dive', name: 'Dive', weight: 2, effects: [{ kind: 'block', amount: 14 }], next: 'rising-jaws' },
      { id: 'rising-jaws', name: 'Rising Jaws', weight: 0, effects: [{ kind: 'attack', amount: 21 }] },
    ],
  },
  {
    id: 'serpent',
    signature: 'venom-bite',
    name: "Syöjätär's Serpent",
    act: 1,
    vitality: 110,
    weaknesses: ['fire', 'stone'],
    resists: [],
    description: "Grown from the ogress Syöjätär's spittle, given life by Hiisi. Its venom stays in you, round after round.",
    moves: [
      { id: 'venom-bite', name: 'Venom Bite', weight: 3, effects: [{ kind: 'attack', amount: 6 }, { kind: 'venom', amount: 2 }] },
      { id: 'serpent-strike', name: 'Strike', weight: 2, effects: [{ kind: 'attack', amount: 13 }] },
      { id: 'coil', name: 'Coil', weight: 1, effects: [{ kind: 'block', amount: 12 }, { kind: 'strength', amount: 2 }] },
      { id: 'spit', name: 'Spit', weight: 1, effects: [{ kind: 'venom', amount: 3 }] },
    ],
  },
  {
    id: 'hounds',
    signature: 'hamstring',
    name: "Hiisi's Hounds",
    act: 1,
    vitality: 120,
    weaknesses: ['fire', 'beast'],
    resists: ['stone'],
    description: "Black dogs from the demon's hill. Many small bites, and they bay until you cannot think.",
    moves: [
      { id: 'snapping-pack', name: 'Snapping Pack', weight: 3, effects: [{ kind: 'attack', amount: 3, hits: 4 }] },
      { id: 'run-down', name: 'Run Down', weight: 2, effects: [{ kind: 'attack', amount: 12 }] },
      { id: 'bay', name: 'Bay', weight: 1, effects: [{ kind: 'strength', amount: 2 }, { kind: 'block', amount: 8 }] },
      { id: 'hamstring', name: 'Hamstring', weight: 1, effects: [{ kind: 'attack', amount: 7 }, { kind: 'drowse', amount: 1 }] },
    ],
  },
  // Act II (moons 4 to 6). Each is built to test a strong deck in its own way (plot.md, PLAN v0.8 step 4).
  {
    id: 'joukahainen',
    signature: 'mocking-verse',
    name: 'Joukahainen',
    act: 2,
    vitality: 110,
    weaknesses: ['water', 'stone'],
    resists: [],
    description: 'The young singer of the north, who once dared Väinämöinen. He answers every verse you sing with your own words, turned.',
    moves: [
      { id: 'mocking-verse', name: 'Mocking Verse', weight: 3, effects: [{ kind: 'echo', pct: 0.8, min: 12 }] },
      { id: 'crossbow', name: 'Crossbow', weight: 2, effects: [{ kind: 'attack', amount: 20 }] },
      { id: 'rival-song', name: 'Rival Song', weight: 2, effects: [{ kind: 'attack', amount: 14 }, { kind: 'mute' }] },
      { id: 'boast', name: 'Boast', weight: 1, effects: [{ kind: 'strength', amount: 3 }, { kind: 'block', amount: 10 }] },
    ],
  },
  {
    id: 'fevers',
    signature: 'fever-touch',
    name: "Loviatar's Fevers",
    act: 2,
    vitality: 95,
    weaknesses: ['fire', 'water'],
    resists: ['iron'],
    description: "Nine sickness-children of Loviatar, Tuoni's blind daughter. They slip into your deck: the bigger the deck, the longer they linger.",
    moves: [
      { id: 'fever-touch', name: 'Fever Touch', weight: 3, effects: [{ kind: 'attack', amount: 13 }, { kind: 'fever', count: 1 }] },
      { id: 'ague', name: 'Ague', weight: 2, effects: [{ kind: 'attack', amount: 6, hits: 3 }] },
      { id: 'nine-sisters', name: 'Nine Sisters', weight: 1, effects: [{ kind: 'fever', count: 2 }, { kind: 'block', amount: 8 }] },
      { id: 'shivering', name: 'Shivering', weight: 1, effects: [{ kind: 'attack', amount: 9 }, { kind: 'chill', amount: 1 }] },
    ],
  },
  {
    id: 'iku-turso',
    signature: 'surge',
    name: 'Iku-Turso',
    act: 2,
    vitality: 105,
    rising: 2,
    weaknesses: ['iron', 'fire'],
    resists: ['water'],
    description: 'The monster of the sea depths. It grows stronger every round, whatever you do: end it quickly.',
    moves: [
      { id: 'tentacles', name: 'Tentacles', weight: 3, effects: [{ kind: 'attack', amount: 5, hits: 2 }] },
      { id: 'crush', name: 'Crush', weight: 2, effects: [{ kind: 'attack', amount: 13 }] },
      { id: 'sink', name: 'Sink', weight: 1, effects: [{ kind: 'block', amount: 14 }] },
      { id: 'surge', name: 'Surge', weight: 1, effects: [{ kind: 'block', amount: 8 }], next: 'tidal-wrath' },
      { id: 'tidal-wrath', name: 'Tidal Wrath', weight: 0, effects: [{ kind: 'attack', amount: 26 }] },
    ],
  },
  {
    id: 'kalma',
    signature: 'grave-stench',
    name: 'Kalma',
    act: 2,
    vitality: 110,
    weaknesses: ['fire', 'light'],
    resists: ['iron'],
    description: 'The stench of the grave. What it takes from you does not heal: a long duel rots you away.',
    moves: [
      { id: 'cold-hand', name: 'Cold Hand', weight: 3, effects: [{ kind: 'attack', amount: 20 }] },
      { id: 'grave-stench', name: 'Grave Stench', weight: 2, effects: [{ kind: 'attack', amount: 7 }, { kind: 'rot', amount: 3 }] },
      { id: 'mould', name: 'Mould', weight: 1, effects: [{ kind: 'rot', amount: 5 }, { kind: 'block', amount: 8 }] },
      { id: 'gather-the-dead', name: 'Gather the Dead', weight: 1, effects: [{ kind: 'strength', amount: 2 }, { kind: 'block', amount: 12 }] },
    ],
  },
  {
    id: 'swan',
    signature: 'swan-song',
    name: 'The Swan of Tuonela',
    act: 2,
    vitality: 100,
    weaknesses: ['iron', 'stone'],
    resists: ['water'],
    description: "It swims the black river of the dead, singing. Its song makes your hands heavy: you draw fewer cards.",
    moves: [
      { id: 'wing-beat', name: 'Wing Beat', weight: 3, effects: [{ kind: 'attack', amount: 10, hits: 2 }] },
      { id: 'black-water', name: 'Black Water', weight: 2, effects: [{ kind: 'attack', amount: 18 }, { kind: 'chill', amount: 1 }] },
      { id: 'glide', name: 'Glide', weight: 2, effects: [{ kind: 'block', amount: 12 }, { kind: 'attack', amount: 9 }] },
      { id: 'swan-song', name: 'Swan Song', weight: 1, effects: [{ kind: 'drowse', amount: 2 }], next: 'black-wing' },
      { id: 'black-wing', name: 'Black Wing', weight: 0, effects: [{ kind: 'attack', amount: 32 }] },
    ],
  },
  {
    id: 'tytti',
    signature: 'ferry-toll',
    name: 'Tuonen tytti',
    act: 2,
    vitality: 105,
    weaknesses: ['light', 'fire'],
    resists: ['water'],
    description: "Tuoni's daughter, who ferries the dead across the river. Every crossing has a toll: she takes your best cards.",
    moves: [
      { id: 'oar', name: 'Oar', weight: 3, effects: [{ kind: 'attack', amount: 19 }] },
      { id: 'ferry-toll', name: 'Ferry Toll', weight: 2, effects: [{ kind: 'attack', amount: 9 }, { kind: 'toll' }] },
      { id: 'river-mist', name: 'River Mist', weight: 1, effects: [{ kind: 'block', amount: 12 }, { kind: 'drowse', amount: 1 }] },
      { id: 'dead-river', name: 'Song of the Dead River', weight: 1, effects: [{ kind: 'strength', amount: 2 }, { kind: 'attack', amount: 7, hits: 2 }] },
    ],
  },
  // Act III, the Fells of Pohjola (moons 7 to 9; act3.md §4). The six are the human's; their mechanics, weaknesses
  // and resistances are AI drafts, and every number is tuned with npm run balance.
  {
    id: 'kullervo',
    signature: 'black-sword',
    name: 'Kullervo',
    act: 3,
    vitality: 95,
    wrath: 2,
    yieldsToSong: true,
    weaknesses: ['storm', 'stone'],
    resists: ['fire', 'water'],
    description: 'Born a slave in Untamo\'s house, he chose revenge at every fork. Each crafted thing that wounds him feeds his wrath; only his whole origin, sung, lets him put the sword down.',
    moves: [
      { id: 'black-sword', name: 'The Black Sword', weight: 3, effects: [{ kind: 'attack', amount: 16 }] },
      { id: 'cattle-to-wolves', name: 'Cattle into Wolves', weight: 2, effects: [{ kind: 'attack', amount: 6, hits: 3 }] },
      { id: 'vow', name: 'The Cradle Vow', weight: 1, effects: [{ kind: 'strength', amount: 2 }, { kind: 'block', amount: 12 }] },
      { id: 'broken-knife', name: "His Father's Knife", weight: 2, effects: [{ kind: 'attack', amount: 12 }, { kind: 'chill', amount: 1 }] },
    ],
  },
  {
    id: 'otso',
    signature: 'crushing-paw',
    name: 'Otso, the Bear',
    act: 3,
    vitality: 105,
    weaknesses: ['copper', 'fire'],
    resists: ['frost', 'storm'],
    description: 'The honey-paw, born above the moon and rocked in a golden cradle. His paw breaks any guard, and he wakes from his winter sleep in a rage.',
    moves: [
      { id: 'crushing-paw', name: 'Crushing Paw', weight: 3, effects: [{ kind: 'shatter' }, { kind: 'attack', amount: 13 }] },
      { id: 'maul', name: 'Maul', weight: 2, effects: [{ kind: 'attack', amount: 9, hits: 2 }] },
      { id: 'winter-sleep', name: 'Winter Sleep', weight: 1, effects: [{ kind: 'block', amount: 20 }, { kind: 'heal', amount: 10 }], next: 'waking-wrath' },
      { id: 'waking-wrath', name: 'Waking Wrath', weight: 0, effects: [{ kind: 'attack', amount: 30 }] },
    ],
  },
  {
    id: 'hornet',
    signature: 'iron-sting',
    name: "Hiisi's Hornet",
    act: 3,
    vitality: 115,
    weaknesses: ['frost', 'copper'],
    resists: ['iron', 'stone'],
    description: 'Hiisi\'s hornet carried the snake\'s venom to the smith\'s hardening-water, and iron learned to bite its own kin. Its sting poisons your iron.',
    moves: [
      { id: 'iron-sting', name: 'Iron Sting', weight: 3, effects: [{ kind: 'attack', amount: 14 }, { kind: 'taint', count: 1 }] },
      { id: 'hornet-swarm', name: 'Swarm', weight: 2, effects: [{ kind: 'attack', amount: 5, hits: 4 }] },
      { id: 'hardening-water', name: 'Hardening-Water', weight: 1, effects: [{ kind: 'taint', count: 2 }, { kind: 'block', amount: 10 }] },
      { id: 'drone', name: 'Drone', weight: 1, effects: [{ kind: 'attack', amount: 22 }] },
    ],
  },
  {
    id: 'markahattu',
    signature: 'water-snake',
    name: 'Märkähattu, the Wet-Hat',
    act: 3,
    vitality: 115,
    hidden: true,
    weaknesses: ['storm', 'beast'],
    resists: ['light', 'water'],
    description: "The blind cowherd of Pohjola, who waited by Tuonela's river with a water-snake for an arrow. You never see what he will do next.",
    moves: [
      { id: 'water-snake', name: 'The Water-Snake', weight: 1, effects: [{ kind: 'attack', amount: 26 }] },
      { id: 'herders-staff', name: "Herder's Staff", weight: 3, effects: [{ kind: 'attack', amount: 9, hits: 2 }] },
      { id: 'cold-river', name: 'Cold River', weight: 2, effects: [{ kind: 'attack', amount: 12 }, { kind: 'chill', amount: 1 }] },
      { id: 'lurk', name: 'Lurk', weight: 2, effects: [{ kind: 'block', amount: 14 }, { kind: 'strength', amount: 2 }] },
    ],
  },
  {
    id: 'pohjola-master',
    signature: 'spell-duel',
    name: 'The Master of Pohjola',
    act: 3,
    vitality: 105,
    parry: true,
    weaknesses: ['iron', 'light'],
    resists: ['copper', 'frost'],
    description: "Louhi's husband, who measured swords with Lemminkäinen in his own hall. His blade is the longer: the first blow you aim each round, he turns aside.",
    moves: [
      { id: 'longer-blade', name: 'The Longer Blade', weight: 3, effects: [{ kind: 'attack', amount: 16 }] },
      { id: 'hall-feint', name: 'Feint and Cut', weight: 2, effects: [{ kind: 'attack', amount: 8, hits: 2 }] },
      { id: 'spell-duel', name: 'Duel of Spells', weight: 2, effects: [{ kind: 'attack', amount: 11 }, { kind: 'mute' }] },
      { id: 'guard-stance', name: "Master's Guard", weight: 1, effects: [{ kind: 'block', amount: 14 }, { kind: 'strength', amount: 2 }] },
    ],
  },
  {
    id: 'kivutar',
    signature: 'pain-cauldron',
    name: 'Kivutar of Kipuvuori',
    act: 3,
    vitality: 85,
    painStone: 2,
    weaknesses: ['frost', 'water'],
    resists: ['copper', 'fire'],
    description: 'The maiden of pains, who boils aches in a copper cauldron on the Hill of Pain. Her stone makes every move cost: after your second card each round, each card hurts.',
    moves: [
      { id: 'pain-cauldron', name: 'Pain Cauldron', weight: 3, effects: [{ kind: 'attack', amount: 10 }, { kind: 'venom', amount: 2 }] },
      { id: 'aching', name: 'Aching', weight: 2, effects: [{ kind: 'attack', amount: 6, hits: 3 }] },
      { id: 'pain-stone', name: 'The Pain-Stone', weight: 1, effects: [{ kind: 'block', amount: 12 }, { kind: 'strength', amount: 2 }] },
      { id: 'boil', name: 'Boil', weight: 1, effects: [{ kind: 'attack', amount: 19 }] },
    ],
  },
  // The finale: Louhi at the shore where the Sampo was wrecked (act3.md §5). This entry is her with the fallback first
  // phase; a run's Louhi comes from louhiChallenger(beaten).
  {
    id: 'louhi',
    name: 'Louhi, Mistress of Pohjola',
    act: 3,
    finale: true,
    // 95 until the rebalance of 2026-12-07: the finale should be out of reach for an average run with a fresh lore book.
    vitality: 115,
    weaknesses: ['copper', 'light'],
    resists: ['frost', 'iron'],
    description: 'The gap-toothed hag of the north, who locked the sun and moon in the copper mountain. First she sends all you have beaten; then she becomes the eagle.',
    phase2: { at: 0.5, rising: 2, name: 'Louhi, the Eagle', text: 'Louhi becomes the eagle!' },
    moves: [...LOUHI_SENDINGS, ...EAGLE_MOVES],
  },
];

const LOUHI_BASE = CHALLENGERS.find((c) => c.id === 'louhi')!;

/**
 * Louhi for a run (act3.md §5): "she sends them all". Her first phase is one signature move (with its follow-up) of
 * each challenger beaten this run, renamed as hers; her own sendings fill in when fewer than three were beaten.
 * Her second phase, from half vitality, is the eagle. Scale it like any challenger (campaign.ts scaledChallenger).
 */
export function louhiChallenger(beaten: readonly string[]): ChallengerDef {
  const sent: FoeMove[] = [];
  for (const id of beaten) {
    const c = CHALLENGERS.find((x) => x.id === id);
    const sig = c?.signature ? c.moves.find((m) => m.id === c.signature) : undefined;
    if (!c || !sig || c.finale) continue;
    const own = (m: FoeMove): FoeMove => ({ ...m, id: `${c.id}:${m.id}`, weight: m.weight > 0 ? 1 : 0, ...(m.next ? { next: `${c.id}:${m.next}` } : {}) });
    sent.push(own(sig));
    const follow = sig.next ? c.moves.find((m) => m.id === sig.next) : undefined;
    if (follow) sent.push(own(follow));
  }
  const firstPhase = sent.filter((m) => m.weight > 0).length >= 3 ? sent : [...sent, ...LOUHI_SENDINGS];
  return { ...LOUHI_BASE, moves: [...firstPhase, ...EAGLE_MOVES] };
}

/** The challengers an act draws from (never Louhi). */
export const actPool = (act: number): ChallengerDef[] => CHALLENGERS.filter((c) => c.act === act && !c.finale);

export function challengerById(id: string): ChallengerDef {
  const c = CHALLENGERS.find((x) => x.id === id);
  if (!c) throw new Error(`unknown challenger: ${id}`);
  return c;
}

/** Hiillos's base numbers. */
export const HERO = {
  vitality: 50,
  breath: 3,
  handSize: 5,
  /** The night wins if the duel lasts longer than this. */
  maxRounds: 20,
};
