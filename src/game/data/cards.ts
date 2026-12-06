/**
 * Card duel content: Hiillos's cards, the recipes that turn gathered resources into cards, the verses made
 * from lost words, and the three challengers. Numbers are tuned with `npm run balance`.
 * Rules live in systems/duel.ts; see docs/design/mechanics.md for the design.
 */

export type Resource = 'wood' | 'food' | 'iron' | 'honey';
export const RESOURCES: Resource[] = ['wood', 'food', 'iron', 'honey'];

/** Elements and kinds. A challenger is weak to some tags (+50% damage) and resists others (-50%). */
export type Tag = 'fire' | 'iron' | 'frost' | 'stone' | 'wolf' | 'light' | 'water';

/** Card art keys (see game/assets.ts). */
export type CardIcon =
  | 'cut' | 'guard' | 'armor' | 'weapon' | 'fireball' | 'heal' | 'dish' | 'vision'
  | 'bookFire' | 'bookIce' | 'bookRock' | 'bookPlant' | 'bookWind' | 'sun';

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
  | { kind: 'origin'; perFragment: number };

export type CardSource = 'base' | 'craft' | 'verse' | 'origin';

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
    // Verses: two lost words each.
    card({ id: 'chain-of-embers', name: 'Chain of Embers', cost: 2, effects: [{ kind: 'damage', amount: 7 }, { kind: 'stun' }], tags: ['fire'], icon: 'bookFire', source: 'verse', exhaust: true, text: 'Deal 7 fire. The foe loses its next action. Once per duel.' }),
    card({ id: 'frost-spear', name: 'Frost Spear', cost: 1, effects: [{ kind: 'damage', amount: 13 }], tags: ['frost', 'iron'], icon: 'bookIce', source: 'verse', text: 'Deal 13 frost.' }),
    card({ id: 'mending-song', name: 'Mending Song', cost: 1, effects: [{ kind: 'heal', amount: 12 }], tags: ['water'], icon: 'bookPlant', source: 'verse', text: 'Heal 12.' }),
    card({ id: 'stone-skin', name: 'Stone Skin', cost: 1, effects: [{ kind: 'block', amount: 15 }], tags: ['stone'], icon: 'bookRock', source: 'verse', text: 'Block 15.' }),
    card({ id: 'wolf-hush', name: "Wolf's Hush", cost: 1, effects: [{ kind: 'weaken', pct: 0.4, rounds: 2 }], tags: ['wolf'], icon: 'bookWind', source: 'verse', text: "The foe's next 2 attacks are 40% weaker." }),
    // Cost 2, not 3 (the v0.7 playtest: "Dawn Song seems pretty expensive"; at 3 it dealt 7 per breath, barely more than Ember Strike).
    card({ id: 'dawn-song', name: 'Dawn Song', cost: 2, effects: [{ kind: 'damage', amount: 18 }], tags: ['fire', 'light'], icon: 'sun', source: 'verse', text: 'Deal 18 light and fire.' }),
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
];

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
];

/** Words the apprentice can find at runestones; each verse needs two of them. */
export const WORDS = ['Fire', 'Bind', 'Frost', 'Iron', 'Mend', 'Water', 'Stone', 'Wolf', 'Sleep', 'Dawn'];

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
  | { kind: 'chill'; amount: number };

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
  vitality: number;
  weaknesses: Tag[];
  resists: Tag[];
  moves: FoeMove[];
  description: string;
}

export const CHALLENGERS: ChallengerDef[] = [
  {
    id: 'wolves',
    name: 'Wolves of Pohjola',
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
];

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
