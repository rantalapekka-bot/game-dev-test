/**
 * Hiillos's gear (v0.8, the human's design): a weapon, a garment and a charm, worn one of each. There are three of
 * each kind, one for each of the talent branches (body, voice, kantele), so gear can deepen a build or patch its weak
 * side. Gear is found at random in the "something in the snow" finds on the map (the v0.7 playtest found the finds
 * dull), then kept across moons and upgraded at the smithy in Väinölä. Rules in systems/campaign.ts.
 * **Names and texts are the AI's drafts** for the human (the creative lead) to rewrite or reject.
 */
import type { HeroMods } from '../systems/duel';
import type { Resource } from './cards';
import type { Branch } from './progress';

export type GearSlot = 'weapon' | 'garment' | 'charm';

export type GearId =
  | 'bog-iron-axe' | 'elk-hide-coat' | 'bears-tooth'
  | 'rune-staff' | 'woven-belt' | 'egg-shard'
  | 'rowan-staff' | 'felted-cloak' | 'bee-charm';

export interface GearLevel {
  /** The cost of upgrading to this level (level 1 is found, so it has none). */
  cost: Partial<Record<Resource, number>>;
  /** What the piece does at this level, in words for the player. */
  text: string;
  mods?: Partial<HeroMods>;
  vitality?: number;
}

export interface GearDef {
  id: GearId;
  name: string;
  slot: GearSlot;
  branch: Branch;
  /** What the apprentice finds in the snow. */
  find: string;
  levels: [GearLevel, GearLevel, GearLevel];
}

export const GEAR_SLOTS: { id: GearSlot; name: string }[] = [
  { id: 'weapon', name: 'Weapon' },
  { id: 'garment', name: 'Garment' },
  { id: 'charm', name: 'Charm' },
];

/** Upgrade costs by kind: weapons want iron, garments wood, charms honey. */
const WEAPON_COST: Partial<Record<Resource, number>>[] = [{}, { iron: 3, wood: 2 }, { iron: 5, wood: 3 }];
const GARMENT_COST: Partial<Record<Resource, number>>[] = [{}, { wood: 3, iron: 1 }, { wood: 4, iron: 2, honey: 1 }];
const CHARM_COST: Partial<Record<Resource, number>>[] = [{}, { iron: 1, honey: 1 }, { iron: 2, honey: 2 }];

/** The top level needs the bigger forge (the smithy's level 2). */
export const GEAR_TOP_SMITHY = 2;

function levels(costs: Partial<Record<Resource, number>>[], make: (n: 1 | 2 | 3) => Omit<GearLevel, 'cost'>): GearDef['levels'] {
  return [
    { cost: costs[0]!, ...make(1) },
    { cost: costs[1]!, ...make(2) },
    { cost: costs[2]!, ...make(3) },
  ];
}

export const GEAR: GearDef[] = [
  // Body: the warrior.
  {
    id: 'bog-iron-axe',
    name: 'Bog-iron Axe',
    slot: 'weapon',
    branch: 'body',
    find: 'An axe of bog iron, frozen into a stump, its haft wrapped in birch bark. Someone meant to come back for it.',
    levels: levels(WEAPON_COST, (n) => ({ text: `Ember Strike deals ${n} more.`, mods: { strikeBonus: n } })),
  },
  {
    id: 'elk-hide-coat',
    name: 'Elk-hide Coat',
    slot: 'garment',
    branch: 'body',
    find: 'A coat of elk hide hangs from a spruce branch, stiff with frost: left there for a traveller, by the old custom.',
    levels: levels(GARMENT_COST, (n) => {
      const v = [0, 6, 10, 15][n]!;
      return { text: `+${v} vitality.`, vitality: v };
    }),
  },
  {
    id: 'bears-tooth',
    name: "Bear's Tooth",
    slot: 'charm',
    branch: 'body',
    find: "A bear's tooth on a leather cord, tucked into a hollow stump. The old hunters wore them for the bear's strength.",
    levels: levels(CHARM_COST, (n) => ({ text: `Iron cards deal and block ${n} more.`, mods: { ironBonus: n } })),
  },
  // Voice: the singer.
  {
    id: 'rune-staff',
    name: 'Rune Staff',
    slot: 'weapon',
    branch: 'voice',
    find: 'A walking staff of birch, carved end to end with runes. In Hiillos\'s hands the carvings will hum.',
    levels: levels(WEAPON_COST, (n) => ({ text: `Verses deal, block and heal ${n + 1} more.`, mods: { verseBonus: n + 1 } })),
  },
  {
    id: 'woven-belt',
    name: 'Woven Belt',
    slot: 'garment',
    branch: 'voice',
    find: 'A woven belt in red and white, patterned like an old song: every row a line, every line a breath.',
    levels: levels(GARMENT_COST, (n) => ({ text: `+1 breath on each of the first ${n + 1} rounds.`, mods: { breathRounds: n + 1 } })),
  },
  {
    id: 'egg-shard',
    name: 'Shard of the World-egg',
    slot: 'charm',
    branch: 'voice',
    find: 'A curved shard, thin as eggshell and blue as a dawn sky. The oldest song says the sky was made from the shell of an egg.',
    levels: levels(CHARM_COST, (n) => ({ text: `The Song of Origin deals ${n + 1} more per fragment.`, mods: { originBonus: n + 1 } })),
  },
  // Kantele: the sustain.
  {
    id: 'rowan-staff',
    name: 'Rowan Staff',
    slot: 'weapon',
    branch: 'kantele',
    find: 'A staff of rowan, the tree that keeps evil from the door. Its red berries have not frozen.',
    levels: levels(WEAPON_COST, (n) => ({ text: `Heal ${n} at the start of each round.`, mods: { regen: n } })),
  },
  {
    id: 'felted-cloak',
    name: 'Felted Cloak',
    slot: 'garment',
    branch: 'kantele',
    find: 'A cloak of thick felted wool, rolled up on a flat stone. The wind cannot find a way through it.',
    levels: levels(GARMENT_COST, (n) => ({ text: `The challenger's attacks deal ${n} less.`, mods: { ward: n } })),
  },
  {
    id: 'bee-charm',
    name: 'Amber Bee',
    slot: 'charm',
    branch: 'kantele',
    find: 'A bee carved from amber, on a thread. The old songs tell of a bee that flew past the moon to fetch the honey that heals.',
    levels: levels(CHARM_COST, (n) => ({ text: `Healing cards heal ${n + 1} more.`, mods: { healBonus: n + 1 } })),
  },
];

export function gearById(id: string): GearDef {
  const g = GEAR.find((x) => x.id === id);
  if (!g) throw new Error(`unknown gear: ${id}`);
  return g;
}
