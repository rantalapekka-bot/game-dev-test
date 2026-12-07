import { Rng } from '../../engine/rng';
import { actPool, FELL_WORDS, HERO, OLD_WORDS, RESOURCES, WORDS, challengerById, louhiChallenger, verseCard, versesFromWords, type ChallengerDef, type Resource } from '../data/cards';
import { BUILDINGS, CAPSTONE, GROWTH, SAUNA_HEAL, SMITHY_FIRE, TALENTS, buildingById, talentById, type BuildingId, type TalentId } from '../data/progress';
import { GEAR_SLOTS, GEAR_TOP_SMITHY, gearById, type GearId, type GearLevel } from '../data/gear';
import { HIILLOS_VERSES, type OriginVerse } from '../data/story';
import type { TalkState } from '../data/talk';
import type { DuelInput, HeroMods, Outcome } from './duel';
import type { OwnedGear, WornGear } from './gear';
import { buildDeck, emptyStock, JOURNEY, newJourney, type Journey, type MoonSetup, type Stock } from './journey';
import { rememberedBreath, rememberedFoe, rememberedVitality } from './remember';

/**
 * The campaign: what lasts from moon to moon. The storehouse, the words known, Väinölä's buildings and Hiillos's
 * growth (XP, level, talents). A lost duel ends the campaign. Pure rules over plain data, like the journey and the duel.
 *
 * At the end of each moon, in the village: build, feast (food becomes XP) and learn talents. Then the workshop
 * turns materials into cards for this moon's duel only, and what's left stays in the storehouse.
 */

export interface Hiillos {
  xp: number;
  talents: TalentId[];
  /** Talent points given beyond his levels' (Old Hilja's remembrance "An old lesson": systems/remember.ts). */
  gift?: number;
}

export interface Campaign {
  seed: string;
  /** The moon being played, from 1. */
  moon: number;
  /** The challengers in the order they come, a moon each: 3 drawn from each act's pool of 6. */
  challengers: string[];
  results: Outcome[];
  home: Stock;
  words: string[];
  buildings: Record<BuildingId, number>;
  hiillos: Hiillos;
  /** Tutorial hints already shown, so each appears once per campaign. */
  hintsSeen: string[];
  /** Cards crafted in this moon's workshop (kept when going back to the village; cleared when the moon ends). */
  crafted: string[];
  /** Verses of Hiillos's own origin found at ember sites (ids, in data/story.ts). Each gives a bonus for good. */
  origin: string[];
  /** Gear found (data/gear.ts), with its level (1 when found, upgraded at the smithy). Kept for the whole campaign. */
  gear: OwnedGear;
  /** What Hiillos wears: one piece of each kind, or none. */
  worn: WornGear;
  /** Steps of quests taken (`vipunen-found`, `vipunen-staff`), shared with each moon's journey. */
  quests: string[];
  /** Old Hilja's remembrances given to this campaign at its start (systems/remember.ts). */
  remembered: number;
  /** The keepsake card that takes an Ember Strike's place in the starting deck, if remembered. */
  keepsake: string | null;
  /**
   * The vitality Hiillos is down from his full, carried from duel to duel: what a duel took, less what the night after
   * healed (nightRest). Counted from the top, so a higher vitality keeps the same wounds.
   */
  wounds: number;
}

/** Moons in an act. */
export const ACT_MOONS = 3;

/** The act a moon belongs to. */
export const actOf = (moon: number): number => Math.ceil(moon / ACT_MOONS);

/**
 * Each act draws 3 challengers from its pool of 6 (the human's idea, so campaigns differ), in a random order.
 * `first` (for testing) comes first in its act.
 */
export function drawChallengers(seed: string, act: number, first?: string): string[] {
  const ids = new Rng(`campaign:${seed}:act${act}`).shuffle(actPool(act).map((c) => c.id));
  if (first && ids.includes(first)) {
    ids.splice(ids.indexOf(first), 1);
    ids.unshift(first);
  }
  return ids.slice(0, ACT_MOONS);
}

export function newCampaign(seed: string, firstChallenger?: string): Campaign {
  return {
    seed,
    moon: 1,
    challengers: [1, 2, 3].flatMap((act) => drawChallengers(seed, act, firstChallenger)),
    results: [],
    home: emptyStock(),
    words: [],
    buildings: Object.fromEntries(BUILDINGS.map((b) => [b.id, b.startLevel])) as Record<BuildingId, number>,
    hiillos: { xp: 0, talents: [] },
    hintsSeen: [],
    quests: [],
    crafted: [],
    origin: [],
    gear: {},
    worn: { weapon: null, garment: null, charm: null },
    remembered: 0,
    keepsake: null,
    wounds: 0,
  };
}

/** The moon of the finale, after the three acts: the Last Night, then Louhi at the Sampo shore (act3.md §5). */
export const FINALE_MOON = ACT_MOONS * 3 + 1;

/** Is this the finale (no journey, Louhi's duel)? */
export const finale = (c: Pick<Campaign, 'moon'>): boolean => c.moon >= FINALE_MOON;

/** Has the campaign been won: Louhi faced and beaten? */
export const campaignWon = (c: Pick<Campaign, 'moon'>): boolean => c.moon > FINALE_MOON;

/** The challengers beaten in this campaign, in order: Louhi sends them all at the shore. */
export const beatenThisRun = (c: Pick<Campaign, 'challengers' | 'results'>): string[] => c.challengers.filter((_, i) => c.results[i] === 'won');

/** This moon's challenger; at the finale, Louhi with what was beaten. */
export const challengerOf = (c: Campaign): ChallengerDef =>
  finale(c) ? louhiChallenger(beatenThisRun(c)) : challengerById(c.challengers[(c.moon - 1) % c.challengers.length]!);

/** Does this moon's duel end an act (and bring a visit)? */
export const actEnds = (c: Campaign): boolean => c.moon % ACT_MOONS === 0;

/**
 * What this moon's journey starts with. `legendsFound`: the legendary words found in any campaign (the lore book), so a
 * carving prefers one never found.
 */
export function moonSetup(c: Campaign, legendsFound: readonly string[] = []): MoonSetup {
  const act = actOf(Math.min(c.moon, ACT_MOONS * 3));
  return {
    moon: c.moon,
    home: c.home,
    words: c.words,
    packBonus: c.buildings.skis >= 2 ? 3 : 0, fellSkis: c.buildings.skis >= 3, smithy: c.buildings.smithy,
    skis: c.buildings.skis >= 1,
    lookout: c.buildings.lookout,
    origin: c.origin,
    quests: c.quests,
    gear: c.gear,
    worn: c.worn,
    wins: c.results.filter((r) => r === 'won').length,
    actWins: c.results.slice((act - 1) * ACT_MOONS).filter((r) => r === 'won').length,
    legendsFound: [...legendsFound],
    last: c.results.at(-1) === 'ongoing' ? undefined : (c.results.at(-1) as 'won' | 'lost' | undefined),
  };
}

/** True the first time a hint is asked for in this campaign (and marks it seen). */
export function firstTime(c: Campaign, hint: string): boolean {
  if (c.hintsSeen.includes(hint)) return false;
  c.hintsSeen.push(hint);
  return true;
}

/** Crafted cards Hiillos can carry into a duel. */
export const gearSlots = (c: Pick<Campaign, 'buildings'>): number => GROWTH.gearSlots + (c.buildings.smithy >= 3 ? 2 : 0);

/** Is this the last moon in this build? */
export const lastMoon = (c: Campaign): boolean => c.moon >= GROWTH.moonsInBuild;

// ---------------------------------------------------------------- buildings

export type Cost = Partial<Record<Resource, number>>;

export const affordable = (home: Stock, cost: Cost): boolean => RESOURCES.every((r) => home[r] >= (cost[r] ?? 0));

/** The cost of the next level, or null if the building is at its top level. */
export function nextLevel(c: Campaign, id: BuildingId): { level: number; cost: Cost; text: string } | null {
  const b = buildingById(id);
  const level = c.buildings[id];
  const next = b.levels[level];
  // The copper levels wait for Act III, where the ore is (the human: "tier 3 buildings in act 3 maybe?").
  if (next?.cost.copper && actOf(Math.min(c.moon, ACT_MOONS * 3)) < 3) return null;
  return next ? { level: level + 1, cost: next.cost, text: next.text } : null;
}

export function canBuild(c: Campaign, id: BuildingId): boolean {
  const n = nextLevel(c, id);
  return !!n && affordable(c.home, n.cost);
}

export function build(c: Campaign, id: BuildingId): boolean {
  const n = nextLevel(c, id);
  if (!n || !affordable(c.home, n.cost)) return false;
  for (const r of RESOURCES) c.home[r] -= n.cost[r] ?? 0;
  c.buildings[id] = n.level;
  return true;
}

// ---------------------------------------------------------------- Hiillos's growth

/** Level from XP: 1 at the start, one more at each threshold. */
export function levelOf(xp: number): number {
  let level = 1;
  for (let i = 1; i < GROWTH.levels.length; i++) if (xp >= GROWTH.levels[i]!) level = i + 1;
  return level;
}

/** XP progress within the current level, for a bar: [into the level, the level's span], or null at the top. */
export function levelProgress(xp: number): [number, number] | null {
  const level = levelOf(xp);
  const from = GROWTH.levels[level - 1]!;
  const to = GROWTH.levels[level];
  return to === undefined ? null : [xp - from, to - from];
}

/** Hiillos's top level. */
export const MAX_LEVEL = GROWTH.levels.length;

/** Talent points in a whole campaign: one a level after the first (fewer than there are talents). */
export const TALENT_POINTS = MAX_LEVEL - 1;

/**
 * Talent points to spend. Never below 0: a save from before the curve was stretched (v0.10) may know more talents than
 * its level now gives. It keeps them, and its next levels go to paying them back.
 */
export const talentPoints = (h: Hiillos): number => Math.max(0, levelOf(h.xp) - 1 + (h.gift ?? 0) - h.talents.length);

/** Add XP. Returns the levels gained. */
export function gainXp(c: Campaign, xp: number): number {
  const before = levelOf(c.hiillos.xp);
  c.hiillos.xp += xp;
  return levelOf(c.hiillos.xp) - before;
}

/** Teach Hiillos the old songs read at runestones this moon. Returns the levels gained. */
export function learnSongs(c: Campaign, songs: number): number {
  return songs > 0 ? gainXp(c, songs * JOURNEY.runeXp) : 0;
}

/** Feed Hiillos one food or honey at the hearth. Returns the levels gained, or null if there's none to give. */
export function feast(c: Campaign, r: Resource): number | null {
  const xp = GROWTH.feast[r];
  if (!xp || c.home[r] < 1) return null;
  c.home[r]--;
  return gainXp(c, xp);
}

export function canLearn(c: Campaign, id: TalentId): boolean {
  const t = talentById(id);
  if (c.hiillos.talents.includes(id) || talentPoints(c.hiillos) < 1) return false;
  return t.tier === 1 || TALENTS.some((o) => o.branch === t.branch && o.tier === t.tier - 1 && c.hiillos.talents.includes(o.id));
}

export function learn(c: Campaign, id: TalentId): boolean {
  if (!canLearn(c, id)) return false;
  c.hiillos.talents.push(id);
  return true;
}

/** Hiillos's full vitality for the next duel (before his wounds: see startVitality). */
export function vitality(c: Campaign): number {
  const h = c.hiillos;
  const verses = originVerses(c).reduce((sum, v) => sum + (v.vitality ?? 0), 0);
  const gear = wornLevels(c).reduce((sum, l) => sum + (l.vitality ?? 0), 0);
  return HERO.vitality + verses + gear + (h.talents.includes('tough-hide') ? 10 : 0) + (c.buildings.sauna >= 1 ? GROWTH.saunaVitality : 0) + (c.buildings.sauna >= 3 ? GROWTH.saunaVitality : 0) + rememberedVitality(c.remembered);
}

/**
 * The vitality Hiillos goes into the next duel with: full, less his wounds, but never below GROWTH.woundFloor of full.
 * Wounds are counted from the top, so vitality gained between duels (a talent, gear, an ember verse) is gained whole.
 */
export function startVitality(c: Campaign): number {
  const max = vitality(c);
  return Math.min(max, Math.max(max - c.wounds, Math.ceil(max * GROWTH.woundFloor)));
}

/**
 * The night after a won duel (the human, after the Act I playtest of v0.9): what Hiillos lost in the duel stays as
 * wounds, and the night heals a share of them by the sauna's level (SAUNA_HEAL). `heroHp`: his vitality as the duel
 * ended. Returns what to tell the player.
 */
export function nightRest(c: Campaign, heroHp: number): string[] {
  const max = vitality(c);
  const wounds = Math.max(0, max - Math.max(0, Math.round(heroHp)));
  const healed = Math.round(wounds * SAUNA_HEAL[Math.min(c.buildings.sauna, SAUNA_HEAL.length - 1)]!);
  c.wounds = wounds - healed;
  if (!wounds) return [`Hiillos comes through unhurt: ${max}/${max} vitality.`];
  const eases = c.buildings.sauna > 0 ? 'The sauna eases his wounds' : 'A night by the fire eases his wounds';
  return [`${eases}: +${healed}. Hiillos goes on with ${startVitality(c)}/${max} vitality.`];
}

/** Hiillos's vitality and wounds, told (the village's tooltip). */
export function woundsText(c: Campaign): string {
  const max = vitality(c);
  const now = startVitality(c);
  const level = Math.min(c.buildings.sauna, SAUNA_HEAL.length - 1);
  const share = SAUNA_HEAL[level]!;
  const heals = `The night after a won duel heals ${share >= 1 ? 'all' : `${Math.round(share * 100)}%`} of his wounds${level < SAUNA_HEAL.length - 1 ? ` (${c.buildings.sauna ? 'raise' : 'build'} the sauna to heal more)` : ''}.`;
  return now < max ? `Hiillos goes into the next duel with ${now} of his ${max} vitality: his wounds are ${max - now}. ${heals}` : `Hiillos is whole: ${max} vitality. ${heals}`;
}

/** What forging the staff that wakes Antero Vipunen costs at the smithy (the human's quest, after the eighth playtest). */
export const VIPUNEN_STAFF: Cost = { iron: 3, wood: 2 };

/** The staff can be forged: Vipunen has been found asleep, and has no staff waiting for him yet. */
export const canForgeStaff = (c: Campaign): boolean =>
  c.quests.includes('vipunen-found') && !c.quests.includes('vipunen-staff') && !c.words.includes(OLD_WORDS[0]!) && affordable(c.home, VIPUNEN_STAFF);

export function forgeStaff(c: Campaign): boolean {
  if (!canForgeStaff(c)) return false;
  for (const [r, n] of Object.entries(VIPUNEN_STAFF) as [Resource, number][]) c.home[r] -= n;
  c.quests.push('vipunen-staff');
  return true;
}

// ---------------------------------------------------------------- Act III and the finale (docs/design/act3.md)

/**
 * Act III's quest steps, kept in `quests` with Vipunen's: Ilmarinen's forge found, each Sampo shard found (one a moon),
 * the old forge read (the third fragment of the Origin of the Long Night) and Ilmarinen's confession heard (the second).
 * The first fragment is Vipunen's: knowing the word Deep.
 */
export const QUESTS = {
  ilmarinenFound: 'ilmarinen-found',
  shard: (n: number) => `shard-${n}`,
  oldForge: 'long-night-3',
  confession: 'long-night-2',
} as const;

export const shardsFound = (quests: readonly string[]): number => quests.filter((q) => q.startsWith('shard-')).length;

/** Fragments of the Origin of the Long Night known: Vipunen's (the word Deep), Ilmarinen's confession, the old forge. */
export const longNightFragments = (c: Pick<Campaign, 'words' | 'quests'>): number =>
  (c.words.includes(OLD_WORDS[0]!) ? 1 : 0) + (c.quests.includes(QUESTS.confession) ? 1 : 0) + (c.quests.includes(QUESTS.oldForge) ? 1 : 0);

/** The ending of song can be sung at the shore: the whole Origin of the Long Night and all three shards (act3.md §5). */
export const songOpen = (c: Pick<Campaign, 'words' | 'quests'>): boolean => longNightFragments(c) === 3 && shardsFound(c.quests) === 3;

/**
 * The Last Night (the human's choice): the village and the workshop once more, with only what is in the storehouse, and no
 * journey. The village and workshop scenes take a journey, so this is one that is never walked: the Song of Origin
 * against Louhi is the Origin of the Long Night.
 */
export function lastNight(c: Campaign): Journey {
  const { journey } = newJourney(c.seed, 'louhi', moonSetup(c));
  journey.fragments = longNightFragments(c);
  return journey;
}

/** What the villagers know when talked to (data/talk.ts). Lines already heard are kept in `hintsSeen` as `talk:<id>`. */
export function talkState(c: Campaign): TalkState {
  const won = c.results.flatMap((r, i) => (r === 'won' ? [i] : []));
  const last = won.at(-1);
  const ch = challengerOf(c);
  return {
    moon: c.moon,
    wins: won.length,
    challenger: ch.id,
    challengerName: ch.name,
    ...(last !== undefined ? { lastBeaten: challengerById(c.challengers[last]!).name } : {}),
    buildings: { ...c.buildings },
    verses: versesFromWords(c.words).length,
    gear: Object.keys(c.gear).length,
    embers: c.origin.length,
    vipunen: c.words.includes('Deep'),
    heard: c.hintsSeen.filter((h) => h.startsWith('talk:')).map((h) => h.slice(5)),
  };
}

/** Remember that a villager's line was heard (so a milestone is said once). */
export function heard(c: Campaign, lineId: string): void {
  if (!c.hintsSeen.includes(`talk:${lineId}`)) c.hintsSeen.push(`talk:${lineId}`);
}

/** The verses of Hiillos's origin found so far. */
export const originVerses = (c: Campaign): OriginVerse[] => HIILLOS_VERSES.filter((v) => c.origin.includes(v.id));

/** What the found verses add to one of the duel's numbers. */
function verseMod(c: Campaign, key: 'firstBreath' | 'strikeBonus' | 'healBonus' | 'originBonus' | 'keepBlock' | 'freeVerses' | 'answerHeal'): number {
  return originVerses(c).reduce((sum, v) => sum + (v.mods?.[key] ?? 0), 0);
}

// ---------------------------------------------------------------- gear

/** The level each worn piece is at. */
function wornLevels(c: Campaign): GearLevel[] {
  return GEAR_SLOTS.flatMap((s) => {
    const id = c.worn[s.id];
    const level = id ? (c.gear[id] ?? 0) : 0;
    return id && level > 0 ? [gearById(id).levels[level - 1]!] : [];
  });
}

/** What the worn gear adds to one of the duel's numbers. */
function gearMod(c: Campaign, key: 'strikeBonus' | 'ironBonus' | 'verseBonus' | 'breathRounds' | 'originBonus' | 'regen' | 'ward' | 'healBonus'): number {
  return wornLevels(c).reduce((sum, l) => sum + (l.mods?.[key] ?? 0), 0);
}

/** Wear a found piece in place of whatever of its kind was worn. */
export function wear(c: Campaign, id: GearId): boolean {
  if (!c.gear[id]) return false;
  c.worn[gearById(id).slot] = id;
  return true;
}

/** The next level of a found piece and its cost, or null at the top (or if not found). `locked` if the forge is too small. */
export function nextGearLevel(c: Campaign, id: GearId): { level: number; cost: Cost; text: string; locked: boolean } | null {
  const now = c.gear[id] ?? 0;
  const next = now > 0 ? gearById(id).levels[now] : undefined;
  if (!next) return null;
  return { level: now + 1, cost: next.cost, text: next.text, locked: now + 1 >= 3 && c.buildings.smithy < GEAR_TOP_SMITHY };
}

export function canUpgrade(c: Campaign, id: GearId): boolean {
  const n = nextGearLevel(c, id);
  return !!n && !n.locked && affordable(c.home, n.cost);
}

/** Upgrade a found piece at the smithy. */
export function upgradeGear(c: Campaign, id: GearId): boolean {
  const n = nextGearLevel(c, id);
  if (!n || !canUpgrade(c, id)) return false;
  for (const r of RESOURCES) c.home[r] -= n.cost[r] ?? 0;
  c.gear[id] = n.level;
  return true;
}

/** What talents and buildings change in the duel. */
export function heroMods(c: Campaign): Partial<HeroMods> {
  const has = (t: TalentId) => c.hiillos.talents.includes(t);
  return {
    firstBreath: (has('deep-breath') ? 1 : 0) + (c.buildings.sauna >= 2 ? 1 : 0) + verseMod(c, 'firstBreath') + rememberedBreath(c.remembered),
    strikeBonus: (has('heavy-hands') ? 1 : 0) + verseMod(c, 'strikeBonus') + gearMod(c, 'strikeBonus'),
    ironBonus: (has('iron-mastery') ? 3 : 0) + gearMod(c, 'ironBonus'),
    fireBonus: c.buildings.smithy >= 2 ? SMITHY_FIRE : 0,
    verseMult: has('verse-power') ? 1.5 : 1,
    originBonus: (has('origin-singer') ? 3 : 0) + gearMod(c, 'originBonus') + verseMod(c, 'originBonus'),
    regen: (has('soothing-tune') ? 2 : 0) + gearMod(c, 'regen'),
    lull: has('lull'),
    healBonus: (has('mending-hands') ? 3 : 0) + gearMod(c, 'healBonus') + verseMod(c, 'healBonus'),
    verseBonus: gearMod(c, 'verseBonus'),
    breathRounds: gearMod(c, 'breathRounds'),
    ward: gearMod(c, 'ward'),
    // Act III's ember verses (story.ts HIILLOS_VERSES): new kinds of bonus, not repeats of Acts I and II.
    keepBlock: verseMod(c, 'keepBlock'),
    freeVerses: verseMod(c, 'freeVerses'),
    answerHeal: verseMod(c, 'answerHeal'),
    // The fourth tier's capstones (data/progress.ts CAPSTONE).
    answer: has('iron-answer') ? CAPSTONE.answer : 0,
    bindEvery: has('singing-down') ? CAPSTONE.bindEvery : 0,
    overflow: has('weeping-kantele'),
  };
}

/** The challengers grow stronger as the moons pass. */
export function scaledChallenger(def: ChallengerDef, moon: number): ChallengerDef {
  const hit = GROWTH.foeHit * (1 + GROWTH.moonHit * (moon - 1));
  return {
    ...def,
    vitality: Math.round(def.vitality * (1 + GROWTH.moonScale * (moon - 1))),
    moves: def.moves.map((m) => ({
      ...m,
      effects: m.effects.map((e) => (e.kind === 'attack' ? { ...e, amount: Math.round(e.amount * hit) } : e)),
    })),
  };
}

/**
 * Hiillos's deck for this moon's duel: the journey's deck (journey.ts `buildDeck`) with the verses a legendary word
 * makes stronger, a remembered keepsake in place of one Strike, and at the shore the True Origin if it can be sung.
 */
export function campaignDeck(c: Campaign, words: string[], fragments: number): string[] {
  const deck = buildDeck(c.crafted, words, fragments).map((id) => verseCard(id, words));
  const strike = deck.indexOf('strike');
  if (c.keepsake && strike >= 0) deck[strike] = c.keepsake;
  if (finale(c) && songOpen(c)) deck.push('true-origin');
  return deck;
}

export function duelInput(c: Campaign, deck: string[], fragments: number): DuelInput {
  return {
    challenger: rememberedFoe(scaledChallenger(challengerOf(c), c.moon), c.remembered),
    deck,
    vitality: vitality(c),
    startHp: startVitality(c),
    fragments,
    mods: heroMods(c),
    frostMastered: c.words.includes(FELL_WORDS[0]!),
  };
}

/**
 * After the duel. A win gives XP and the next moon. A loss ends the campaign (the human's call while planning v0.8:
 * a roguelike is won by finishing the acts and lost when Hiillos falls; what was learned stays in the lore book).
 * `heroHp`: Hiillos's vitality as the duel ended, for his wounds (nightRest); left out, his wounds stay as they were.
 * Returns what to tell the player.
 */
export function finishMoon(c: Campaign, outcome: Outcome, heroHp?: number): string[] {
  c.results.push(outcome);
  c.crafted = [];
  if (outcome !== 'won') return [];
  // The wounds first, against the full vitality he fought with. Levelling up heals nothing.
  const rest = heroHp === undefined ? [] : nightRest(c, heroHp);
  const levels = gainXp(c, GROWTH.winXp);
  const lines = [`Hiillos gains ${GROWTH.winXp} XP${levels ? ` and reaches level ${levelOf(c.hiillos.xp)}` : ''}.`, ...rest];
  lines.push(...spoils(c));
  c.moon++;
  return lines;
}

/** Has Hiillos fallen? Then the campaign is over. */
export const fallen = (c: Campaign): boolean => c.results.includes('lost');

/**
 * What a beaten challenger leaves behind. Joukahainen, beaten, grudgingly trades a word, as in the Kalevala he
 * bargained for his life (plot.md, beat 4).
 */
function spoils(c: Campaign): string[] {
  if (challengerOf(c).id !== 'joukahainen') return [];
  const word = WORDS.find((w) => !c.words.includes(w));
  if (!word) return [];
  c.words.push(word);
  return [`The word Joukahainen gives up: "${word}".`];
}
