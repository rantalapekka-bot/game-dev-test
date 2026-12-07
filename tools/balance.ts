/**
 * Headless duel simulator: plays thousands of duels with the simple auto-player in systems/duel.ts and prints
 * win rates per challenger and loadout, so the numbers can be tuned without clicking through.
 *
 *   npm run balance                 (500 duels per cell, every act, then THE LORE BOOK summary)
 *   npm run balance -- 2000
 *   npm run balance -- 300 2        (only Act II; 3 is Act III, 4 is Louhi, 5 only the summary)
 *   npm run balance -- 300 3 full   (with a full lore book: fresh, mid, full or a tally; fresh by default)
 *
 * THE LORE BOOK (the rebalance of 2026-12-07): each act's typical and weak preparations, and the human's own duels from
 * the play logs, with a fresh book (tally 0), a half-filled one and a full one. "Human" rows play the human's decks at
 * his measured handicap (tools/handicap.ts HUMAN_HANDICAP, from npm run replay): what a player like him would get.
 */
import { actPool, ELEMENTS, HERO, louhiChallenger, recipeElement, RECIPES, STARTING_DECK, type ChallengerDef } from '../src/game/data/cards';
import { GEAR } from '../src/game/data/gear';
import { GROWTH, talentById, type TalentId } from '../src/game/data/progress';
import { HIILLOS_VERSES } from '../src/game/data/story';
import { heroMods, learn, newCampaign, scaledChallenger, vitality, type Campaign } from '../src/game/systems/campaign';
import { simulateDuel, type DuelInput } from '../src/game/systems/duel';
import { rememberedFoe, REMEMBRANCES } from '../src/game/systems/remember';
import { BOOKS, rungsAt, withBook } from './book';
import { handicapped, HUMAN_HANDICAP } from './handicap';
import { humanInput, loadHumanDuels } from './humanDuels';

const runs = Number(process.argv[2] ?? 500);
const onlyAct = process.argv[3] ? Number(process.argv[3]) : 0;
const bookArg = process.argv[4] ?? 'fresh';
const bookTally = BOOKS.find((b) => b.name === bookArg)?.tally ?? Number(bookArg);
if (!Number.isFinite(bookTally)) throw new Error(`unknown book: ${bookArg} (fresh, mid, full or a tally)`);
/** The remembrances every detailed table is played with. */
const RUNGS = rungsAt(bookTally);

/** Typical outcomes of a moon, from doing very little to doing well. */
const LOADOUTS: { name: string; extra: string[]; fragments: number }[] = [
  { name: 'nothing gathered', extra: [], fragments: 0 },
  { name: 'gatherer (6 crafts)', extra: ['iron-spear', 'iron-spear', 'pine-shield', 'torch', 'torch', 'trail-bread'], fragments: 0 },
  { name: 'explorer (2 verses, 2 frag)', extra: ['dawn-song', 'stone-skin', 'origin'], fragments: 2 },
  { name: 'balanced (4 crafts, 1 verse, 2 frag)', extra: ['iron-spear', 'pine-shield', 'torch', 'trail-bread', 'chain-of-embers', 'origin'], fragments: 2 },
  // Everything into one card: the cheapest strategy a player will find. Should not beat a mixed haul.
  { name: 'all-in: 6 wood -> 6 torches', extra: Array(6).fill('torch'), fragments: 0 },
  { name: 'all-in: 6 wood -> 3 pine shields', extra: Array(3).fill('pine-shield'), fragments: 0 },
  { name: 'all-in: 4 iron -> 2 spears', extra: ['iron-spear', 'iron-spear'], fragments: 0 },
  // What every human duel in the play logs took in: all 8 slots crafted (the rebalance of 2026-12-07).
  { name: 'full haul (8 crafts, 1 verse, 2 frag)', extra: ['iron-spear', 'iron-spear', 'iron-ward', 'pine-shield', 'torch', 'torch', 'trail-bread', 'trail-bread', 'chain-of-embers', 'origin'], fragments: 2 },
  { name: 'strong (7 crafts, 3 verses, 3 frag)', extra: ['iron-spear', 'iron-spear', 'iron-ward', 'pine-shield', 'torch', 'trail-bread', 'honey-mead', 'dawn-song', 'stone-skin', 'wolf-hush', 'origin'], fragments: 3 },
];
const balanced = LOADOUTS.find((l) => l.name.startsWith('balanced'))!;
const fullHaul = LOADOUTS.find((l) => l.name.startsWith('full haul'))!;
/** The full haul through Act I: the verses a run like the human's has found by each moon (2 to 6 in the logs). */
const FULL_HAUL_I: Record<number, { extra: string[]; fragments: number }> = {
  1: fullHaul,
  2: { extra: [...fullHaul.extra, 'wolf-hush'], fragments: 2 },
  3: { extra: [...fullHaul.extra, 'wolf-hush', 'stone-skin', 'mending-song'], fragments: 3 },
};

/** The second moon: the challenger is stronger, and Hiillos has a level or two of talents (data/progress.ts). */
const BUILDS: { name: string; talents: TalentId[]; sauna?: number }[] = [
  { name: 'no talents', talents: [] },
  { name: 'body: hide + hands', talents: ['tough-hide', 'heavy-hands'] },
  { name: 'voice: breath + verses', talents: ['deep-breath', 'verse-power'] },
  { name: 'kantele: tune + lull', talents: ['soothing-tune', 'lull'] },
  { name: 'body 3 + sauna 2', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'], sauna: 2 },
];

/** The third moon's builds: three talents, and maybe the ember verses of moons 1 and 2. */
const MOON3 = [
  { name: 'balanced, body, no verses', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'] as TalentId[], origin: [] as string[], extra: balanced.extra, fragments: 2 },
  { name: 'balanced, body, 2 ember verses', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'] as TalentId[], origin: ['fall', 'stranger'], extra: balanced.extra, fragments: 2 },
  { name: 'balanced, voice, 2 ember verses', talents: ['deep-breath', 'verse-power', 'origin-singer'] as TalentId[], origin: ['fall', 'stranger'], extra: balanced.extra, fragments: 2 },
  { name: 'balanced, kantele, 2 ember verses', talents: ['soothing-tune', 'lull', 'mending-hands'] as TalentId[], origin: ['fall', 'stranger'], extra: balanced.extra, fragments: 2 },
  { name: 'gatherer, mixed, no verses', talents: ['tough-hide', 'deep-breath', 'soothing-tune'] as TalentId[], origin: [] as string[], extra: LOADOUTS[1]!.extra, fragments: 0 },
  { name: 'strong (8 crafts), body, 2 verses', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'] as TalentId[], origin: ['fall', 'stranger'], extra: LOADOUTS.find((l) => l.name.startsWith('strong'))!.extra, fragments: 3 },
];

/** A campaign at a moon with these talents (learned the game's way, so a build that breaks the tiers fails loudly). */
function campaignAt(moon: number, talents: readonly TalentId[]): Campaign {
  const c = newCampaign('balance');
  c.moon = moon;
  c.hiillos.xp = GROWTH.levels[Math.min(talents.length, GROWTH.levels.length - 1)]!;
  for (const t of talents) if (!learn(c, t)) throw new Error(`can't learn ${t} after ${c.hiillos.talents.join(', ')}`);
  return c;
}

/**
 * A duel's input for every challenger of a row: the campaign with the book's remembrances (tools/book.ts withBook;
 * its talent point goes to the next talent in `order`), scaled for its moon.
 */
function prepared(c: Campaign, extra: readonly string[], fragments: number, opts: { rungs?: number; order?: readonly TalentId[]; frost?: boolean } = {}): (ch: ChallengerDef) => DuelInput {
  const deck = withBook(c, [...STARTING_DECK, ...extra], opts.rungs ?? RUNGS, opts.order);
  const v = vitality(c);
  const mods = heroMods(c);
  return (challenger) => ({ challenger: rememberedFoe(scaledChallenger(challenger, c.moon), c.remembered), deck, vitality: v, fragments, mods, frostMastered: opts.frost ?? false });
}

/** The act whose challengers the rows are played against. */
let pool = actPool(1);
const header = () => ['loadout'.padEnd(38), ...pool.map((c) => c.id.padStart(18))].join('');
const growth = (moon: number) => Math.round((scaledChallenger(pool[0]!, moon).vitality / scaledChallenger(pool[0]!, 1).vitality - 1) * 100);

/** Win rate, rounds and HP left (when winning) of `n` duels. */
function play(input: DuelInput, n = runs): { win: number; rounds: number; hpWin: number; left: number } {
  let wins = 0;
  let rounds = 0;
  let hp = 0;
  for (let i = 0; i < n; i++) {
    const s = simulateDuel(input, `bal${i}`);
    if (s.outcome === 'won') {
      wins++;
      hp += s.hero.hp;
    }
    rounds += s.round;
  }
  return { win: wins / n, rounds: rounds / n, hpWin: wins ? hp / wins : 0, left: hp / n / input.vitality };
}

/** One row: win rate, rounds and HP left against each challenger. */
function row(name: string, input: (challenger: ChallengerDef) => DuelInput): void {
  const cells = pool.map((challenger) => {
    const r = play(input(challenger));
    return `${Math.round(r.win * 100)}% r${r.rounds.toFixed(1)} hp${Math.round(r.hpWin)}`.padStart(18);
  });
  console.log([name.padEnd(38), ...cells].join(''));
}

console.log(`Duel balance: ${runs} duels per cell, Hiillos vitality ${HERO.vitality}, lore book: ${bookArg} (${RUNGS} of ${REMEMBRANCES.length} remembrances)`);
console.log(`Challengers: attack x${GROWTH.foeHit}, +${GROWTH.moonHit * 100}% attack and +${GROWTH.moonScale * 100}% vitality a moon.`);

if (onlyAct === 0 || onlyAct === 1) {
  console.log('\nMOON 1, no talents');
  console.log(header());
  for (const l of LOADOUTS) row(l.name, prepared(campaignAt(1, []), l.extra, l.fragments));
  // The balanced haul with its 4 crafts all of one element (the smithy-1 ones, each once, the first again to fill):
  // an element's cards should be about as good as the mixed haul, better against foes weak to it.
  console.log('\nMOON 1, the balanced loadout with its 4 crafts of one element');
  console.log(header());
  for (const el of ELEMENTS) {
    const own = RECIPES.filter((r) => recipeElement(r) === el && !r.smithy && (r.act ?? 1) <= 1).map((r) => r.card);
    if (!own.length) continue; // Act III's elements (frost, copper, storm)
    const crafts = [...own, ...Array(4).fill(own[0])].slice(0, 4);
    row(`${el}: ${crafts.join(', ')}`.slice(0, 37), prepared(campaignAt(1, []), [...crafts, 'chain-of-embers', 'origin'], 2));
  }

  console.log(`\nMOON 2 (challengers +${growth(2)}% vitality), the balanced loadout`);
  console.log(header());
  for (const b of BUILDS) {
    const c = campaignAt(2, b.talents);
    c.buildings.sauna = b.sauna ?? 0;
    row(b.name, prepared(c, balanced.extra, balanced.fragments, { order: b.talents }));
  }
  row('smithy 2 cards, no talents', prepared(campaignAt(2, []), ['forged-axe', 'iron-shield', 'pine-shield', 'torch', 'trail-bread', 'chain-of-embers', 'origin'], 2));

  // The third moon: the end of Act I. By now Hiillos has three talents, and maybe the ember verses of moons 1 and 2.
  console.log(`\nMOON 3 (challengers +${growth(3)}% vitality), 3 talents`);
  console.log(header());
  for (const m of MOON3) {
    const c = campaignAt(3, m.talents);
    c.origin = [...m.origin];
    row(m.name, prepared(c, m.extra, m.fragments, { order: m.talents }));
  }

  // Gear (v0.8): the moon-3 builds above, wearing the three pieces of their own branch. Act I finds about two or three
  // pieces, so "all three at level 2" is more than a lucky Act I can reach.
  console.log(`\nMOON 3 with gear: 2 ember verses, the balanced loadout`);
  console.log(header());
  for (const m of MOON3.slice(1, 4))
    for (const level of [1, 2]) {
      const c = campaignAt(3, m.talents);
      c.origin = [...m.origin];
      const branch = talentById(m.talents[0]!).branch;
      for (const g of GEAR.filter((x) => x.branch === branch)) {
        c.gear[g.id] = level;
        c.worn[g.slot] = g.id;
      }
      row(`${branch} talents + ${branch} gear L${level}`, prepared(c, m.extra, m.fragments, { order: m.talents }));
    }
}

// Act II (moons 4 to 6). By now: the bigger forge, five talents, Act I's three ember verses, two pieces of gear, and
// more verses. Each Act II challenger tests a strong deck in its own way.
const ACT2_DECKS: Record<string, { extra: string[]; fragments: number }> = {
  'act I deck': { extra: balanced.extra, fragments: 2 },
  'balanced II': { extra: ['forged-axe', 'iron-shield', 'iron-spear', 'pine-shield', 'torch', 'trail-bread', 'honey-mead', 'chain-of-embers', 'undertow', 'mending-song', 'origin'], fragments: 2 },
  // Like the human's Act II decks: all 8 slots, six verses, all three cairns read.
  'full haul II': { extra: ['forged-axe', 'forged-axe', 'iron-shield', 'iron-shield', 'iron-spear', 'torch', 'torch', 'trail-bread', 'chain-of-embers', 'wolf-hush', 'stone-skin', 'mending-song', 'dawn-song', 'undertow', 'origin'], fragments: 3 },
  'strong II': {
    extra: ['forged-axe', 'forged-axe', 'iron-shield', 'iron-shield', 'iron-ward', 'torch', 'honey-mead', 'trail-bread', 'dawn-song', 'stone-skin', 'wolf-hush', 'chain-of-embers', 'mending-song', 'loyly', 'bears-wrath', 'undertow', 'origin'],
    fragments: 3,
  },
};
const ACT2_BUILDS: { name: string; talents: TalentId[] }[] = [
  { name: 'body', talents: ['tough-hide', 'heavy-hands', 'iron-mastery', 'deep-breath', 'soothing-tune'] },
  { name: 'voice', talents: ['deep-breath', 'verse-power', 'origin-singer', 'tough-hide', 'soothing-tune'] },
  { name: 'kantele', talents: ['soothing-tune', 'lull', 'mending-hands', 'tough-hide', 'deep-breath'] },
];

/** A campaign in Act II: the bigger forge, Act I's three ember verses, and the build's weapon and garment. */
function act2Campaign(moon: number, talents: TalentId[]): Campaign {
  const level = moon === 4 ? 1 : 2;
  const c = campaignAt(moon, talents);
  c.buildings.smithy = 2;
  c.origin = ['fall', 'stranger', 'dropped'];
  const branch = talentById(talents[0]!).branch;
  for (const g of GEAR.filter((x) => x.branch === branch && x.slot !== 'charm')) {
    c.gear[g.id] = level;
    c.worn[g.slot] = g.id;
  }
  return c;
}

if (onlyAct === 0 || onlyAct === 2) {
  pool = actPool(2);
  for (const moon of [4, 6]) {
    console.log(`\nMOON ${moon} (Act II; challengers +${growth(moon)}% vitality), 5 talents, 3 ember verses, own weapon and garment at L${moon === 4 ? 1 : 2}`);
    console.log(header());
    for (const [deckName, deck] of Object.entries(ACT2_DECKS))
      for (const b of ACT2_BUILDS) {
        if (deckName !== 'balanced II' && b.name !== 'body') continue;
        row(`${deckName}, ${b.name}`, prepared(act2Campaign(moon, b.talents), deck.extra, deck.fragments, { order: b.talents }));
      }
  }
}

// Act III (moons 7 to 9, the Fells of Pohjola) and Louhi (moon 10). By now: seven to nine talents, all six ember verses of
// Acts I and II, the three pieces of the build's own gear, and the smithy at 2 (8 crafted cards) or 3 (10).
// The decks are AI drafts of what a run brings: the "Act II deck" has nothing from the fells.
const ACT3_DECKS: Record<string, { extra: string[]; fragments: number; frost: boolean; smithy: number }> = {
  'act II deck': { extra: ACT2_DECKS['balanced II']!.extra, fragments: 2, frost: false, smithy: 2 },
  'balanced III': {
    extra: ['forged-axe', 'iron-shield', 'copper-hatchet', 'copper-bell', 'thunder-wedge', 'snow-wall', 'honey-mead', 'trail-bread', 'chain-of-embers', 'undertow', 'mending-song', 'ukko-spark', 'origin'],
    fragments: 2,
    frost: false,
    smithy: 2,
  },
  // The balanced deck with one legendary word: Luonnotar upgrades Mending Song.
  'balanced III, legendary': {
    extra: ['forged-axe', 'iron-shield', 'copper-hatchet', 'copper-bell', 'thunder-wedge', 'snow-wall', 'honey-mead', 'trail-bread', 'chain-of-embers', 'undertow', 'luonnotar-song', 'ukko-spark', 'origin'],
    fragments: 2,
    frost: false,
    smithy: 2,
  },
  // Like the human's Act III decks (11 to 13 verses there): all 8 slots, ten verses, all three cairns read.
  'full haul III': {
    extra: [
      'forged-axe', 'iron-shield', 'copper-hatchet', 'copper-hatchet', 'copper-bell', 'thunder-wedge', 'honey-mead', 'trail-bread',
      'chain-of-embers', 'wolf-hush', 'stone-skin', 'mending-song', 'dawn-song', 'undertow', 'loyly', 'bears-wrath', 'ukko-spark', 'copper-mountain', 'origin',
    ],
    fragments: 3,
    frost: false,
    smithy: 2,
  },
  'strong III': {
    extra: [
      'forged-axe', 'forged-axe', 'copper-coat', 'iron-shield', 'copper-hatchet', 'thunder-wedge', 'hoarfrost', 'ukko-arrows', 'honey-mead', 'trail-bread',
      'dawn-song', 'stone-skin', 'wolf-hush', 'mending-song', 'bears-wrath', 'undertow', 'ukko-spark', 'ilmarinen-chain', 'copper-mountain', 'frost-spear', 'origin',
    ],
    fragments: 3,
    frost: true,
    smithy: 3,
  },
};
/**
 * Each build's talents in the order a run learns them, 9 of the 12 (one point a level: data/progress.ts GROWTH.levels).
 * Each build's own capstone comes after its branch; 'spread' takes three of each and no capstone. A remembered talent
 * point (the book's "An old lesson") takes the next in the list.
 */
const ACT3_BUILDS: { name: string; talents: TalentId[] }[] = [
  { name: 'body', talents: ['tough-hide', 'heavy-hands', 'iron-mastery', 'iron-answer', 'deep-breath', 'verse-power', 'soothing-tune', 'lull', 'origin-singer', 'mending-hands'] },
  { name: 'voice', talents: ['deep-breath', 'verse-power', 'origin-singer', 'singing-down', 'tough-hide', 'heavy-hands', 'soothing-tune', 'lull', 'iron-mastery', 'mending-hands'] },
  { name: 'kantele', talents: ['soothing-tune', 'lull', 'mending-hands', 'weeping-kantele', 'tough-hide', 'deep-breath', 'verse-power', 'heavy-hands', 'origin-singer', 'iron-mastery'] },
  { name: 'spread', talents: ['tough-hide', 'heavy-hands', 'iron-mastery', 'deep-breath', 'verse-power', 'origin-singer', 'soothing-tune', 'lull', 'mending-hands', 'iron-answer'] },
];

/**
 * Talents learned by a moon's duel, for a run like the full-run playtest of v0.10 (which fed Hiillos little): 228 XP at
 * moon 7 is level 8, 273 at moon 8 level 9, and the Last Night's 370 the top, level 10.
 */
const talentsAt = (moon: number): number => (moon >= 10 ? 9 : moon >= 8 ? 8 : 7);

/**
 * A late campaign: the build's first talents, an ember verse a moon so far (Acts I-II's six, then Act III's new bonuses:
 * by moon 9 all nine), and its own three pieces of gear.
 */
function lateCampaign(moon: number, build: TalentId[], smithy: number, gearLevel: number): Campaign {
  const c = campaignAt(moon, build.slice(0, talentsAt(moon)));
  c.buildings.smithy = smithy;
  c.origin = HIILLOS_VERSES.slice(0, Math.min(HIILLOS_VERSES.length, moon)).map((v) => v.id);
  const branch = talentById(build[0]!).branch;
  for (const g of GEAR.filter((x) => x.branch === branch)) {
    c.gear[g.id] = gearLevel;
    c.worn[g.slot] = g.id;
  }
  return c;
}

const gearAt = (moon: number) => (moon >= 9 ? 3 : 2);

function lateInput(moon: number, deckName: string, build: { talents: TalentId[] }, rungs = RUNGS, deckExtra: string[] = []): (ch: ChallengerDef) => DuelInput {
  const deck = ACT3_DECKS[deckName]!;
  const c = lateCampaign(moon, build.talents, deck.smithy, gearAt(moon));
  return prepared(c, [...deck.extra, ...deckExtra], deck.fragments, { rungs, order: build.talents, frost: deck.frost });
}

function lateRows(moon: number, decks: string[], deckExtra: string[] = []): void {
  for (const deckName of decks)
    for (const b of ACT3_BUILDS) {
      if (deckName !== 'balanced III' && deckName !== 'full haul III' && b.name !== 'body') continue;
      if (b.name === 'spread' && moon < 10) continue;
      row(`${deckName}, ${b.name}`, lateInput(moon, deckName, b, RUNGS, deckExtra));
    }
}

if (onlyAct === 0 || onlyAct === 3) {
  pool = actPool(3);
  for (const moon of [7, 8, 9]) {
    console.log(`\nMOON ${moon} (Act III; challengers +${growth(moon)}% vitality), ${talentsAt(moon)} talents (its capstone among them), an ember verse a moon, own gear at L${gearAt(moon)}`);
    console.log(header());
    lateRows(moon, Object.keys(ACT3_DECKS));
  }
}

// Louhi at the shore (moon 10): her first phase sends one move of each challenger beaten. Each column is one run's
// beaten set (3 from Act I, 3 from Act II, 2 from Act III, as asked; a real run reaching her brings all 9).
const LOUHI_RUNS = [
  ['wolves', 'pakkanen', 'hiisi-elk', 'joukahainen', 'fevers', 'iku-turso', 'kullervo', 'otso'],
  ['pike-mother', 'serpent', 'hounds', 'kalma', 'swan', 'tytti', 'hornet', 'markahattu'],
  ['wolves', 'serpent', 'hiisi-elk', 'swan', 'kalma', 'joukahainen', 'pohjola-master', 'kivutar'],
];
const louhis = () => LOUHI_RUNS.map((beaten, i) => ({ ...louhiChallenger(beaten), id: `louhi-${'ABC'[i]}` }));
if (onlyAct === 0 || onlyAct === 4) {
  pool = louhis();
  console.log(`\nLOUHI (moon 10; +${growth(10)}% vitality), ${talentsAt(10)} talents ('spread': 3 a branch, no capstone), an ember verse a moon, own gear at L3. Columns: three runs' beaten sets`);
  console.log(header());
  lateRows(10, ['balanced III', 'strong III']);
  console.log('With the True Origin in the deck (the ending of song; wins include songs):');
  lateRows(10, ['strong III'], ['true-origin']);
}

if (onlyAct !== 5) {
  console.log('\nEach cell: win rate, average rounds, average HP left when winning.');
  console.log('Targets for the auto-player, fresh book (2026-12-07): moon 1 balanced ~85-95%, ending around half vitality; moon 3');
  console.log('balanced ~75-90%; Act II balanced ~60-80% and the Act I deck below half; Act III balanced ~45-65%, strong ~80-90%;');
  console.log('Louhi balanced ~10-30% (out of reach for an average run), strong ~40-60%, more with the True Origin.');
}

// ---------------------------------------------------------------- THE LORE BOOK


/** Each act's typical and weak preparation for the summary: the rows above, averaged over the act's moons and pool. */
type Prep = { pool: ChallengerDef[]; input: (ch: ChallengerDef) => DuelInput };
const SUMMARY: { act: string; rows: { name: string; preps: (rungs: number) => Prep[] }[] }[] = [
  {
    act: 'Act I',
    rows: [
      {
        name: 'full haul, moons 1-3',
        preps: (rungs) => [1, 2, 3].map((m) => {
          const talents = (['deep-breath', 'verse-power', 'origin-singer'] as TalentId[]).slice(0, m === 1 ? 0 : m);
          const c = campaignAt(m, talents);
          c.origin = ['fall', 'stranger'].slice(0, m - 1);
          return { pool: actPool(1), input: prepared(c, FULL_HAUL_I[m]!.extra, FULL_HAUL_I[m]!.fragments, { rungs, order: ['deep-breath', 'verse-power', 'origin-singer'] }) };
        }),
      },
      {
        name: 'modest: balanced, moons 1-3',
        preps: (rungs) => [
          { pool: actPool(1), input: prepared(campaignAt(1, []), balanced.extra, 2, { rungs }) },
          { pool: actPool(1), input: prepared(campaignAt(2, ['deep-breath', 'verse-power']), balanced.extra, 2, { rungs, order: ['deep-breath', 'verse-power', 'origin-singer'] }) },
          { pool: actPool(1), input: (() => { const c = campaignAt(3, MOON3[1]!.talents); c.origin = ['fall', 'stranger']; return prepared(c, balanced.extra, 2, { rungs, order: MOON3[1]!.talents }); })() },
        ],
      },
      {
        name: 'weak: gatherer, no verses',
        preps: (rungs) => [
          { pool: actPool(1), input: prepared(campaignAt(1, []), LOADOUTS[1]!.extra, 0, { rungs }) },
          { pool: actPool(1), input: prepared(campaignAt(3, MOON3[4]!.talents), LOADOUTS[1]!.extra, 0, { rungs, order: MOON3[4]!.talents }) },
        ],
      },
    ],
  },
  {
    act: 'Act II',
    rows: (['full haul II', 'balanced II', 'act I deck'] as const).map((deck, i) => ({
      name: `${['', 'modest: ', 'weak: '][i]}${deck}, moons 4 and 6${i < 2 ? ', 3 builds' : ''}`,
      preps: (rungs: number) =>
        (i < 2 ? ACT2_BUILDS : ACT2_BUILDS.slice(0, 1)).flatMap((b) => [4, 6].map((m) => ({ pool: actPool(2), input: prepared(act2Campaign(m, b.talents), ACT2_DECKS[deck]!.extra, ACT2_DECKS[deck]!.fragments, { rungs, order: b.talents }) }))),
    })),
  },
  {
    act: 'Act III',
    rows: (['full haul III', 'balanced III', 'strong III', 'act II deck'] as const).map((deck, i) => ({
      name: `${['', 'modest: ', '', 'weak: '][i]}${deck}, moons 7-9${i < 2 ? ', 3 builds' : ''}`,
      preps: (rungs: number) => (i < 2 ? ACT3_BUILDS.slice(0, 3) : ACT3_BUILDS.slice(0, 1)).flatMap((b) => [7, 8, 9].map((m) => ({ pool: actPool(3), input: lateInput(m, deck, b, rungs) }))),
    })),
  },
  {
    act: 'Louhi',
    rows: [
      { name: 'full haul III, 3 builds', preps: (rungs) => ACT3_BUILDS.slice(0, 3).map((b) => ({ pool: louhis(), input: lateInput(10, 'full haul III', b, rungs) })) },
      { name: 'full haul III + True Origin', preps: (rungs) => ACT3_BUILDS.slice(0, 3).map((b) => ({ pool: louhis(), input: lateInput(10, 'full haul III', b, rungs, ['true-origin']) })) },
      { name: 'modest: balanced III, 3 builds', preps: (rungs) => ACT3_BUILDS.slice(0, 3).map((b) => ({ pool: louhis(), input: lateInput(10, 'balanced III', b, rungs) })) },
      { name: 'strong III', preps: (rungs) => [{ pool: louhis(), input: lateInput(10, 'strong III', ACT3_BUILDS[0]!, rungs) }] },
      { name: 'strong III + True Origin', preps: (rungs) => [{ pool: louhis(), input: lateInput(10, 'strong III', ACT3_BUILDS[0]!, rungs, ['true-origin']) }] },
    ],
  },
];

const pct = (x: number) => `${Math.round(x * 100)}%`;
const cell = (rs: { win: number; hpWin: number; left: number }[], vit: number[]) => {
  const avg = (f: (r: { win: number; hpWin: number; left: number }, i: number) => number) => rs.reduce((s, r, i) => s + f(r, i), 0) / Math.max(1, rs.length);
  const won = rs.reduce((s, r) => s + r.win, 0);
  // Vitality left when winning, as a share of full: weighted by the wins.
  const share = won ? rs.reduce((s, r, i) => s + r.win * (r.hpWin / vit[i]!), 0) / won : 0;
  return `${pct(avg((r) => r.win))} win, ${pct(share)} left`.padStart(26);
};

if (onlyAct === 0 || onlyAct === 5) {
  const n = Math.max(40, Math.round(runs / 5));
  console.log(`\nTHE LORE BOOK: each act with a fresh, a half-filled and a full book (${n} duels per challenger and moon)`);
  console.log([''.padEnd(50), ...BOOKS.map((b) => `${b.name} (${b.tally}: ${rungsAt(b.tally)} rungs)`.padStart(26))].join(''));
  for (const act of SUMMARY) {
    console.log(act.act);
    for (const r of act.rows) {
      const cells = BOOKS.map((b) => {
        const results: { win: number; hpWin: number; left: number }[] = [];
        const vit: number[] = [];
        for (const p of r.preps(rungsAt(b.tally)))
          for (const ch of p.pool) {
            const input = p.input(ch);
            results.push(play(input, n));
            vit.push(input.vitality);
          }
        return cell(results, vit);
      });
      console.log([`  ${r.name}`.padEnd(50), ...cells].join(''));
    }
  }
  // The human's own duels (tools/humanDuels.ts), at his handicap: what a player like him would get today.
  const duels = loadHumanDuels();
  if (duels.length) {
    console.log(`The human's ${duels.length} duels from the play logs (his decks; "like him": at his handicap, ${Object.values(HUMAN_HANDICAP).join(' / ')}; "average": no handicap)`);
    for (const [act, name] of [[1, 'Act I'], [2, 'Act II'], [3, 'Act III'], [4, 'Louhi']] as const) {
      const mine = duels.filter((d) => d.act === act);
      if (!mine.length) continue;
      for (const [who, k] of [['like him', HUMAN_HANDICAP[act]!], ['average', 1]] as const) {
        const cells = BOOKS.map((b) => {
          const inputs = mine.map((d) => humanInput(d, rungsAt(b.tally), (c) => handicapped(c, k)));
          return cell(inputs.map((i) => play(i, n)), inputs.map((i) => i.vitality));
        });
        console.log([`  ${name}, ${mine.length} duels, ${who}`.padEnd(50), ...cells].join(''));
      }
    }
  }
  console.log('Each cell: the win rate, and the vitality left when winning as a share of full.');
  console.log('Targets, fresh book (the human, 2026-12-07): a player like him ends Act I at 30-50%, comes near the edge in some');
  console.log('Act II and III duels, and an average run cannot reach Louhi\'s end. A full book turns those into close fights.');
}
