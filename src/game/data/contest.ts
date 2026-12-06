import type { ChallengerDef, ChampionStats, VerseDef } from '../systems/battle';

/**
 * PROTOTYPE DATA for the engine test scenes. The numbers are placeholders, to be redesigned and tuned
 * in Phase 4 (see docs/design/mechanics.md).
 */

export const HIILLOS_BASE: ChampionStats = {
  name: 'Hiillos',
  vitality: 140,
  breath: 30,
  breathRegen: 1.5,
  attack: 8,
  armor: 2,
  attackInterval: 1.4,
  critChance: 0.1,
};

export const VERSES: VerseDef[] = [
  {
    id: 'chain-of-embers',
    name: 'Chain of Embers',
    words: ['Fire', 'Bind'],
    breathCost: 8,
    cooldown: 7,
    tags: ['fire'],
    effect: { kind: 'damageStun', amount: 12, seconds: 1.5 },
    description: 'Burning links wrap the foe. Deals damage and stuns it briefly.',
  },
  {
    id: 'frost-spear',
    name: 'Frost Spear',
    words: ['Frost', 'Iron'],
    breathCost: 6,
    cooldown: 4,
    tags: ['frost', 'iron'],
    effect: { kind: 'damage', amount: 16 },
    description: 'A lance of ice and iron.',
  },
  {
    id: 'mending-song',
    name: 'Mending Song',
    words: ['Mend', 'Water'],
    breathCost: 7,
    cooldown: 9,
    tags: ['water'],
    effect: { kind: 'heal', amount: 22 },
    description: 'Water remembers the shape of a whole body.',
  },
  {
    id: 'stone-skin',
    name: 'Stone Skin',
    words: ['Stone', 'Bind'],
    breathCost: 6,
    cooldown: 10,
    tags: ['stone'],
    effect: { kind: 'ward', amount: 20 },
    description: 'A ward that absorbs damage.',
  },
  {
    id: 'wolf-hush',
    name: "Wolf's Hush",
    words: ['Wolf', 'Sleep'],
    breathCost: 5,
    cooldown: 10,
    tags: ['wolf'],
    effect: { kind: 'weaken', pct: 0.35, seconds: 5 },
    description: 'Sing the wolf drowsy. Its attacks are weaker for a while.',
  },
  {
    id: 'dawn-song',
    name: 'Dawn Song',
    words: ['Dawn', 'Fire'],
    breathCost: 12,
    cooldown: 12,
    tags: ['fire', 'light'],
    effect: { kind: 'damage', amount: 30 },
    description: 'A memory of the sun, sung as a weapon.',
  },
];

export const CHALLENGERS: ChallengerDef[] = [
  {
    id: 'wolves',
    name: 'Wolves of Pohjola',
    vitality: 260,
    attack: 11,
    armor: 2,
    attackInterval: 1.5,
    weaknesses: ['fire', 'wolf'],
    abilities: [{ name: 'Pack Lunge', every: 8, effect: { kind: 'damage', amount: 18 } }],
    description: 'Grey shapes that run ahead of the dark.',
  },
  {
    id: 'pakkanen',
    name: 'Pakkanen, the Frost',
    vitality: 300,
    attack: 9,
    armor: 4,
    attackInterval: 1.8,
    weaknesses: ['fire', 'light'],
    abilities: [
      { name: 'Biting Cold', every: 6, effect: { kind: 'damage', amount: 14 } },
      { name: 'Deepening Winter', every: 15, effect: { kind: 'enrage', pct: 0.25 } },
    ],
    description: "The cold given a name and a grudge. Iron and frost don't trouble it.",
  },
  {
    id: 'hiisi-elk',
    name: "Hiisi's Elk",
    vitality: 280,
    attack: 15,
    armor: 3,
    attackInterval: 2.2,
    weaknesses: ['iron', 'stone'],
    abilities: [{ name: 'Wild Charge', every: 9, effect: { kind: 'damage', amount: 24 } }],
    description: 'Carved by the demon Hiisi from a rotten log, and fast as rumour.',
  },
];

/** Words the apprentice can find in the prototype; each unlocks the verses whose words are all known. */
export const WORDS = ['Fire', 'Bind', 'Frost', 'Iron', 'Mend', 'Water', 'Stone', 'Wolf', 'Sleep', 'Dawn'];

export function versesFromWords(known: Iterable<string>): VerseDef[] {
  const set = new Set(known);
  return VERSES.filter((v) => v.words.every((w) => set.has(w)));
}

export function challengerById(id: string): ChallengerDef {
  const c = CHALLENGERS.find((x) => x.id === id);
  if (!c) throw new Error(`unknown challenger: ${id}`);
  return c;
}
