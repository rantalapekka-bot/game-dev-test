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
export type Tag = 'fire' | 'iron' | 'frost' | 'stone' | 'wolf' | 'light' | 'water';

/** Card art keys (see game/assets.ts). */
export type CardIcon =
  | 'cut' | 'guard' | 'armor' | 'weapon' | 'fireball' | 'heal' | 'dish' | 'vision'
  | 'bookFire' | 'bookIce' | 'bookRock' | 'bookPlant' | 'bookWind' | 'sun'
  | 'orbFire' | 'mist' | 'snow' | 'defenseUp' | 'shuriken' | 'rockSpike' | 'explosion' | 'cook' | 'kunai' | 'camouflage' | 'sing' | 'orbLight' | 'amulet' | 'counter' | 'hook' | 'harvest' | 'orbWater';

export type CardEffect =
  | { kind: 'damage'; amount: number; hits?: number }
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
    // Frost.
    card({ id: 'ice-shard', name: 'Ice Shard', cost: 1, effects: [{ kind: 'damage', amount: 7 }, { kind: 'draw', amount: 1 }], tags: ['frost'], icon: 'snow', source: 'craft', text: 'Deal 7 frost. Draw 1.' }),
    card({ id: 'snow-wall', name: 'Snow Wall', cost: 1, effects: [{ kind: 'block', amount: 10 }], tags: ['frost'], icon: 'defenseUp', source: 'craft', text: 'Block 10.' }),
    card({ id: 'hoarfrost', name: 'Hoarfrost', cost: 1, effects: [{ kind: 'damage', amount: 8 }, { kind: 'sap', amount: 3 }], tags: ['frost'], icon: 'shuriken', source: 'craft', text: 'Deal 8 frost. The foe loses 3 of the attack it has gained.' }),
    // Stone.
    card({ id: 'sling-stone', name: 'Sling Stone', cost: 1, effects: [{ kind: 'damage', amount: 9 }], tags: ['stone'], icon: 'rockSpike', source: 'craft', text: 'Deal 9 stone.' }),
    card({ id: 'hearthstone', name: 'Hearthstone', cost: 1, effects: [{ kind: 'block', amount: 7 }, { kind: 'heal', amount: 3 }], tags: ['stone'], icon: 'cook', source: 'craft', text: 'Block 7. Heal 3: a warm stone to hold.' }),
    card({ id: 'millstone', name: 'Millstone', cost: 2, effects: [{ kind: 'damage', amount: 22 }], tags: ['stone'], icon: 'explosion', source: 'craft', text: 'Deal 22 stone.' }),
    // Wolf.
    card({ id: 'fang-knife', name: 'Wolf-Fang Knife', cost: 1, effects: [{ kind: 'damage', amount: 4, hits: 2 }], tags: ['wolf'], icon: 'kunai', source: 'craft', text: 'Deal 4 wolf, twice.' }),
    card({ id: 'wolfskin', name: 'Wolfskin Cloak', cost: 1, effects: [{ kind: 'block', amount: 7 }, { kind: 'heal', amount: 2 }], tags: ['wolf'], icon: 'camouflage', source: 'craft', text: 'Block 7. Heal 2.' }),
    card({ id: 'hunting-horn', name: 'Hunting Horn', cost: 2, effects: [{ kind: 'damage', amount: 3 }, { kind: 'stun' }], tags: ['wolf'], icon: 'sing', source: 'craft', exhaust: true, text: 'Deal 3 wolf. The foe loses its next action. Once per duel.' }),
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
    card({ id: 'frost-spear', name: 'Frost Spear', cost: 1, effects: [{ kind: 'damage', amount: 13 }], tags: ['frost', 'iron'], icon: 'bookIce', source: 'verse', text: 'Deal 13 frost.' }),
    card({ id: 'mending-song', name: 'Mending Song', cost: 1, effects: [{ kind: 'heal', amount: 12 }], tags: ['water'], icon: 'bookPlant', source: 'verse', text: 'Heal 12.' }),
    card({ id: 'stone-skin', name: 'Stone Skin', cost: 1, effects: [{ kind: 'block', amount: 15 }], tags: ['stone'], icon: 'bookRock', source: 'verse', text: 'Block 15.' }),
    card({ id: 'wolf-hush', name: "Wolf's Hush", cost: 1, effects: [{ kind: 'weaken', pct: 0.4, rounds: 2 }], tags: ['wolf'], icon: 'bookWind', source: 'verse', text: "The foe's next 2 attacks are 40% weaker." }),
    // Cost 2, not 3 (the v0.7 playtest: "Dawn Song seems pretty expensive"; at 3 it dealt 7 per breath, barely more than Ember Strike).
    card({ id: 'dawn-song', name: 'Dawn Song', cost: 2, effects: [{ kind: 'damage', amount: 18 }], tags: ['fire', 'light'], icon: 'sun', source: 'verse', text: 'Deal 18 light and fire.' }),
    // Act II's verses. Löyly is made of words known since Act I; the other two need the oldest words, which only
    // Antero Vipunen knows.
    card({ id: 'loyly', name: 'Löyly', cost: 1, effects: [{ kind: 'heal', amount: 6 }, { kind: 'cleanse' }], tags: ['fire', 'water'], icon: 'bookPlant', source: 'verse', text: 'Heal 6. The sauna steam burns away every fever in your hand, and the venom in you.' }),
    card({ id: 'undertow', name: 'Undertow', cost: 1, effects: [{ kind: 'damage', amount: 9 }, { kind: 'sap', amount: 4 }], tags: ['water'], icon: 'bookIce', source: 'verse', text: 'Deal 9 water. The foe loses 4 of the attack it has gained.' }),
    card({ id: 'bears-wrath', name: "Bear's Wrath", cost: 2, effects: [{ kind: 'damage', amount: 10, hits: 2 }], tags: ['iron'], icon: 'bookRock', source: 'verse', text: 'Deal 10 iron, twice.' }),
    // Put into the deck by Loviatar's Fevers.
    card({ id: 'fever', name: 'Fever', cost: 1, effects: [], tags: [], icon: 'heal', source: 'curse', exhaust: true, burn: 3, text: 'Spend 1 breath to shake it off for good. Left in hand at the end of the round, it burns you for 3.' }),
    // The origin of the challenger, sung from fragments found at cairns.
    card({ id: 'origin', name: 'Song of Origin', cost: 1, effects: [{ kind: 'origin', perFragment: 9 }], tags: [], icon: 'vision', source: 'origin', exhaust: true, text: 'Sing its origin: deal 9 per fragment found. Once per duel.' }),
  ].map((c) => [c.id, c]),
);

export function cardById(id: string): CardDef {
  const c = CARDS[id];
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
  { card: 'ice-shard', needs: { iron: 1, food: 1 } },
  { card: 'snow-wall', needs: { wood: 1, food: 1 } },
  { card: 'hoarfrost', needs: { iron: 2, honey: 1 }, smithy: 2 },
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
export const ELEMENTS: Tag[] = ['fire', 'iron', 'frost', 'stone', 'wolf', 'light', 'water'];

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
];

/** Words the apprentice can find at runestones; each verse needs two of them. */
export const WORDS = ['Fire', 'Bind', 'Iron', 'Mend', 'Water', 'Stone', 'Wolf', 'Sleep', 'Dawn'];

/**
 * Act III's words, found only on the Fells of Pohjola (docs/design/act3.md): Frost at the fells' runestones (the human
 * moved frost to Act III: "for a being born from warmth and sunlight mastering frost element would be a challenge"),
 * Copper from Ilmarinen's quest, and Storm at Ukko's offering stone.
 */
export const FELL_WORDS = ['Frost', 'Copper', 'Storm'];

/** The words a runestone can hold in an act: Acts I and II share theirs, the fells add Frost. */
export const runeWords = (act: number): string[] => (act >= 3 ? [...WORDS, 'Frost'] : WORDS);

/** The oldest words, never carved on a stone: only Antero Vipunen can give them (Act II). */
export const OLD_WORDS = ['Deep', 'Bear'];

export function versesFromWords(known: Iterable<string>): VerseDef[] {
  const set = new Set(known);
  return VERSES.filter((v) => v.words.every((w) => set.has(w)));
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
  | { kind: 'venom'; amount: number };

export interface FoeMove {
  id: string;
  name: string;
  effects: FoeEffect[];
  /** Chance weight when picking the next move (0 = only as a follow-up). */
  weight: number;
  /** This move is always followed by that one (a telegraphed big attack). */
  next?: string;
}

export interface ChallengerDef {
  id: string;
  name: string;
  /** Which act's pool it comes from (each act draws 3 of its 6). */
  act: 1 | 2;
  vitality: number;
  /** Gains this much attack at the end of every round, whatever it did (Iku-Turso). */
  rising?: number;
  weaknesses: Tag[];
  resists: Tag[];
  moves: FoeMove[];
  description: string;
}

export const CHALLENGERS: ChallengerDef[] = [
  {
    id: 'wolves',
    name: 'Wolves of Pohjola',
    act: 1,
    vitality: 125,
    weaknesses: ['fire', 'wolf'],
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
    name: 'Pakkanen, the Frost',
    act: 1,
    vitality: 118,
    weaknesses: ['fire', 'light'],
    resists: ['iron', 'frost'],
    description: "The cold given a name and a grudge. Iron and frost don't trouble it.",
    moves: [
      { id: 'biting-cold', name: 'Biting Cold', weight: 3, effects: [{ kind: 'attack', amount: 13 }] },
      { id: 'frost-grip', name: 'Frost Grip', weight: 2, effects: [{ kind: 'attack', amount: 8 }, { kind: 'chill', amount: 1 }] },
      { id: 'deepening-winter', name: 'Deepening Winter', weight: 1, effects: [{ kind: 'strength', amount: 3 }, { kind: 'block', amount: 8 }] },
      { id: 'ice-shell', name: 'Ice Shell', weight: 1, effects: [{ kind: 'block', amount: 16 }] },
    ],
  },
  {
    id: 'hiisi-elk',
    name: "Hiisi's Elk",
    act: 1,
    vitality: 112,
    weaknesses: ['iron', 'stone'],
    resists: [],
    description: 'Carved by the demon Hiisi from a rotten log, and fast as rumour.',
    moves: [
      { id: 'gore', name: 'Gore', weight: 3, effects: [{ kind: 'attack', amount: 15 }] },
      { id: 'trample', name: 'Trample', weight: 2, effects: [{ kind: 'attack', amount: 7, hits: 2 }] },
      { id: 'lower-antlers', name: 'Lower Antlers', weight: 2, effects: [{ kind: 'block', amount: 10 }], next: 'wild-charge' },
      { id: 'wild-charge', name: 'Wild Charge', weight: 0, effects: [{ kind: 'attack', amount: 28 }] },
    ],
  },
  // Act I's other three (planned with the human for v0.8). Their numbers are drafts, tuned with npm run balance.
  {
    id: 'pike-mother',
    name: "The Pike's Mother",
    act: 1,
    vitality: 120,
    weaknesses: ['iron', 'fire'],
    resists: ['water', 'frost'],
    description: 'Risen from the deep to avenge the great pike, whose jawbone became a kantele. She dives, and comes up biting.',
    moves: [
      { id: 'thrash', name: 'Thrash', weight: 3, effects: [{ kind: 'attack', amount: 7, hits: 2 }] },
      { id: 'cold-current', name: 'Cold Current', weight: 2, effects: [{ kind: 'attack', amount: 9 }, { kind: 'chill', amount: 1 }] },
      { id: 'teeth', name: 'Teeth', weight: 2, effects: [{ kind: 'attack', amount: 12 }] },
      { id: 'dive', name: 'Dive', weight: 2, effects: [{ kind: 'block', amount: 14 }], next: 'rising-jaws' },
      { id: 'rising-jaws', name: 'Rising Jaws', weight: 0, effects: [{ kind: 'attack', amount: 26 }] },
    ],
  },
  {
    id: 'serpent',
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
    name: "Hiisi's Hounds",
    act: 1,
    vitality: 120,
    weaknesses: ['fire', 'wolf'],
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
    name: 'Joukahainen',
    act: 2,
    vitality: 110,
    weaknesses: ['water', 'stone'],
    resists: ['frost'],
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
    name: 'Iku-Turso',
    act: 2,
    vitality: 105,
    rising: 2,
    weaknesses: ['iron', 'fire'],
    resists: ['water', 'frost'],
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
    name: 'Kalma',
    act: 2,
    vitality: 110,
    weaknesses: ['fire', 'light'],
    resists: ['frost', 'iron'],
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
];

/** The challengers an act draws from. */
export const actPool = (act: number): ChallengerDef[] => CHALLENGERS.filter((c) => c.act === act);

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
