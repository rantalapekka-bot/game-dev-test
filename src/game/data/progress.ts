/**
 * Growth content: Väinölä's buildings, Hiillos's talents and the XP that buys them. Rules live in
 * systems/campaign.ts; see docs/design/mechanics.md ("Growth" and "The village of Väinölä").
 * Numbers are first guesses for the fourth playtest, checked with `npm run balance`.
 */
import type { Resource } from './cards';

export type BuildingId = 'smithy' | 'sauna' | 'skis' | 'lookout';

export interface BuildingLevel {
  cost: Partial<Record<Resource, number>>;
  /** What this level does, shown in the village. */
  text: string;
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  /** Level 1 is free and already standing (the smithy), or the first thing to build. */
  startLevel: number;
  levels: BuildingLevel[];
}

/**
 * The share of Hiillos's wounds a night heals, by the sauna's level (index 0: no sauna yet). The human, after the Act I
 * playtest of v0.9: the sauna "should not fully heal Hiillos in between runs, but on lower levels only heal partly".
 * AI drafts.
 */
export const SAUNA_HEAL = [0.7, 0.8, 0.9, 1];
const healText = (level: number) => (SAUNA_HEAL[level]! >= 1 ? 'Each night heals all his wounds.' : `Each night heals ${Math.round(SAUNA_HEAL[level]! * 100)}% of his wounds.`);

export const BUILDINGS: BuildingDef[] = [
  {
    id: 'smithy',
    name: 'Smithy',
    startLevel: 1,
    levels: [
      { cost: {}, text: 'Makes torches, shields, spears and wards.' },
      { cost: { iron: 4, wood: 3 }, text: 'A bigger forge: Forged Axe and Iron Shield, and fire cards deal 2 more.' },
      // Level 3 of every building needs copper ore, found only on the fells (the human, after the eighth playtest: "Like
      // tier 3 buildings in act 3 maybe?"). The four are AI drafts.
      { cost: { copper: 4, iron: 2, wood: 2 }, text: "Ilmarinen's way with copper: Hiillos carries 2 more crafted cards into a duel." },
    ],
  },
  {
    id: 'sauna',
    name: 'Sauna',
    startLevel: 0,
    levels: [
      { cost: { wood: 4 }, text: `Hiillos steams before every duel: +5 vitality. ${healText(1)}` },
      { cost: { wood: 5, iron: 2 }, text: `+1 breath on the first round of each duel. ${healText(2)}` },
      { cost: { copper: 2, wood: 5 }, text: `Copper-bound stones hold the heat: +5 more vitality. ${healText(3)}` },
    ],
  },
  {
    id: 'skis',
    name: 'Ski-maker',
    startLevel: 0,
    levels: [
      { cost: { wood: 3 }, text: 'Skis: walk 30% faster on open snow and fields.' },
      { cost: { wood: 4, iron: 2 }, text: 'A sledge: carry 3 more.' },
      // The human's idea (combat.md §5): fell skis in place of "carry 3 more again".
      { cost: { copper: 2, wood: 3, food: 2 }, text: 'Fell skis: the fell sides cost half their extra cold.' },
    ],
  },
  {
    id: 'lookout',
    name: 'Lookout cairn',
    startLevel: 0,
    levels: [
      { cost: { wood: 3, iron: 1 }, text: 'Each moon, see the land around the village.' },
      { cost: { wood: 4, iron: 2 }, text: 'Each moon, runestones and groves show through the dark.' },
      { cost: { copper: 3, wood: 3 }, text: 'A copper mirror on the cairn: each moon, see twice as far around home.' },
    ],
  },
];

export function buildingById(id: BuildingId): BuildingDef {
  const b = BUILDINGS.find((x) => x.id === id);
  if (!b) throw new Error(`unknown building: ${id}`);
  return b;
}

/** Cards a smithy level unlocks (level 1 makes the basic recipes in data/cards.ts). */
export const SMITHY_CARDS: Record<number, string[]> = { 2: ['forged-axe', 'iron-shield'] };

/** Extra damage for every fire card (torches and fire verses) once the bigger forge stands (the v0.7 playtest: "upgrading
 * the workshop doesn't seem to help fire spells"). */
export const SMITHY_FIRE = 2;

// ---------------------------------------------------------------- Hiillos

export type Branch = 'body' | 'voice' | 'kantele';

export type TalentId =
  | 'tough-hide' | 'heavy-hands' | 'iron-mastery' | 'iron-answer'
  | 'deep-breath' | 'verse-power' | 'origin-singer' | 'singing-down'
  | 'soothing-tune' | 'lull' | 'mending-hands' | 'weeping-kantele';

export interface TalentDef {
  id: TalentId;
  name: string;
  branch: Branch;
  /** 1 to 4: each tier needs the one above it in the same branch. */
  tier: number;
  /** Short, for the talent grid's box (three lines at most). */
  text: string;
  /** The longer telling, for the tooltip, when the box's text leaves something out. */
  detail?: string;
}

export const BRANCHES: { id: Branch; name: string; text: string }[] = [
  { id: 'body', name: 'Body', text: 'The warrior: vitality, strength, weapons.' },
  { id: 'voice', name: 'Voice', text: 'The singer: breath, verses, origins.' },
  { id: 'kantele', name: 'Kantele', text: 'The sustain: healing, slowing the foe.' },
];

/**
 * The fourth tier's numbers (the human, after the full-run playtest of v0.10: "add 4th level of talent trees to make
 * more variance, now I could select basically everything"). AI drafts, checked with `npm run balance`.
 */
export const CAPSTONE = {
  /** Iron Answer: the share of the damage Hiillos's block stops that it deals back to the challenger. */
  answer: 0.5,
  /** Singing Down: every this-many-th verse sung in a duel binds the challenger. */
  bindEvery: 4,
};

const NTH = ['', '', 'second', 'third', 'fourth', 'fifth'];

export const TALENTS: TalentDef[] = [
  { id: 'tough-hide', name: 'Tough Hide', branch: 'body', tier: 1, text: '+10 vitality.' },
  { id: 'heavy-hands', name: 'Heavy Hands', branch: 'body', tier: 2, text: 'Ember Strike deals 1 more.' },
  { id: 'iron-mastery', name: 'Iron Mastery', branch: 'body', tier: 3, text: 'Iron cards deal and block 3 more.' },
  // The fourth tier: one capstone a branch, a new way to play rather than a bigger number (AI drafts).
  {
    id: 'iron-answer',
    name: 'Iron Answer',
    branch: 'body',
    tier: 4,
    text: 'Half of what his block stops strikes back.',
    detail: 'Every blow his block stops, in part or whole, is answered: the challenger takes half of what was stopped, past its own block.',
  },
  { id: 'deep-breath', name: 'Deep Breath', branch: 'voice', tier: 1, text: '+1 breath on the first round.' },
  { id: 'verse-power', name: 'Verse Power', branch: 'voice', tier: 2, text: 'Verses are 50% stronger.' },
  { id: 'origin-singer', name: 'Origin Singer', branch: 'voice', tier: 3, text: 'The Song of Origin: +3 per fragment.', detail: 'The Song of Origin deals 3 more per fragment.' },
  {
    id: 'singing-down',
    name: 'Singing Down',
    branch: 'voice',
    tier: 4,
    text: `Every ${NTH[CAPSTONE.bindEvery]} verse binds the foe.`,
    detail: `As Väinämöinen sang the boaster into the swamp: every ${NTH[CAPSTONE.bindEvery]} verse Hiillos sings in a duel binds the challenger, and it loses its next move.`,
  },
  { id: 'soothing-tune', name: 'Soothing Tune', branch: 'kantele', tier: 1, text: 'Heal 2 at the start of each round.' },
  { id: 'lull', name: 'Lull', branch: 'kantele', tier: 2, text: "The challenger's first attack is halved." },
  { id: 'mending-hands', name: 'Mending Hands', branch: 'kantele', tier: 3, text: 'Healing cards heal 3 more.' },
  {
    id: 'weeping-kantele',
    name: 'Weeping Kantele',
    branch: 'kantele',
    tier: 4,
    text: 'Healing past his full vitality becomes block.',
    detail: 'The kantele that made all who heard it weep: healing past his full vitality, from cards or the Soothing Tune, becomes block instead.',
  },
];

export function talentById(id: TalentId): TalentDef {
  const t = TALENTS.find((x) => x.id === id);
  if (!t) throw new Error(`unknown talent: ${id}`);
  return t;
}

export const GROWTH = {
  /**
   * Total XP needed to reach each level (index 0 is level 1). One talent point per level after the first: 9 points for
   * 12 talents, so a run can't take everything. The human, after the full-run playtest of v0.10: "I think I reached max
   * level pretty early on?" (level 9 at moon 7, with 228 XP). Act I's levels are as they were; from level 7 on the steps
   * grow, so a player like that one (105 XP at moon 4, 228 at moon 7, about 370 on the Last Night) reaches the top
   * around the finale.
   */
  levels: [0, 10, 25, 45, 70, 100, 145, 200, 270, 360],
  /** XP for a duel. */
  winXp: 15,
  /** XP from feeding Hiillos at the hearth, per unit. */
  feast: { food: 1, honey: 3 } as Partial<Record<Resource, number>>,
  /** Vitality the sauna gives Hiillos in every duel. How much of his wounds it heals each night: SAUNA_HEAL. */
  saunaVitality: 5,
  /**
   * However wounded, Hiillos starts a duel with at least this share of his vitality, so a run can't walk into a duel
   * nearly dead (AI draft).
   */
  woundFloor: 1 / 2,
  /**
   * How hard the challengers hit and how much stronger they grow each moon: `foeHit` times every attack from the first
   * moon, then each moon adds `moonHit` to it and `moonScale` to their vitality (campaign.ts scaledChallenger).
   *
   * The rebalance of 2026-12-07 (the human: "I've never lost a duel in this game so far tbh"; all 26 of his duels won,
   * the late ones near full vitality). `npm run replay` plays his duels again: in Act I he plays about as well as the
   * auto-player, later better. These numbers make his Act I decks win about 9 in 10, at about half vitality, and leave
   * the rest to the lore book (systems/remember.ts): with a fresh book a run like his still wins most duels, an average
   * full haul about half of Acts II and III, and Louhi is out of reach for most. Before: moonHit 0.05, no foeHit.
   */
  foeHit: 1.5,
  moonHit: 0.1,
  moonScale: 0.3,
  /** Crafted cards Hiillos can take into a duel (verses and the origin song don't count); the smithy's level 3 adds 2. */
  gearSlots: 8,
  /** Moons with a journey: three acts of three. Louhi's duel comes after them, on the Last Night (act3.md §5). */
  moonsInBuild: 9,
};
