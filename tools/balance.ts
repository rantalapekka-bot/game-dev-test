/**
 * Headless duel simulator: plays thousands of duels with the simple auto-player in systems/duel.ts and prints
 * win rates per challenger and loadout, so the numbers can be tuned without clicking through.
 *
 *   npm run balance            (500 duels per cell)
 *   npm run balance -- 2000
 *   npm run balance -- 300 2   (only Act II; 3 is Act III, 4 is Louhi)
 */
import { actPool, ELEMENTS, HERO, louhiChallenger, recipeElement, RECIPES, STARTING_DECK, type ChallengerDef } from '../src/game/data/cards';
import { GEAR } from '../src/game/data/gear';
import { GROWTH, talentById, type TalentId } from '../src/game/data/progress';
import { HIILLOS_VERSES } from '../src/game/data/story';
import { heroMods, learn, newCampaign, scaledChallenger, vitality } from '../src/game/systems/campaign';
import { simulateDuel, type DuelInput } from '../src/game/systems/duel';

const runs = Number(process.argv[2] ?? 500);
const onlyAct = process.argv[3] ? Number(process.argv[3]) : 0;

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
  { name: 'strong (7 crafts, 3 verses, 3 frag)', extra: ['iron-spear', 'iron-spear', 'iron-ward', 'pine-shield', 'torch', 'trail-bread', 'honey-mead', 'dawn-song', 'stone-skin', 'wolf-hush', 'origin'], fragments: 3 },
];

/** The second moon: the challenger is stronger, and Hiillos has a level or two of talents (data/progress.ts). */
const BUILDS: { name: string; talents: TalentId[]; sauna?: number }[] = [
  { name: 'no talents', talents: [] },
  { name: 'body: hide + hands', talents: ['tough-hide', 'heavy-hands'] },
  { name: 'voice: breath + verses', talents: ['deep-breath', 'verse-power'] },
  { name: 'kantele: tune + lull', talents: ['soothing-tune', 'lull'] },
  { name: 'body 3 + sauna 2', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'], sauna: 2 },
];

/** The act whose challengers the rows are played against. */
let pool = actPool(1);
const header = () => ['loadout'.padEnd(38), ...pool.map((c) => c.id.padStart(18))].join('');
const growth = (moon: number) => Math.round((scaledChallenger(pool[0]!, moon).vitality / pool[0]!.vitality - 1) * 100);

/** One row: win rate, rounds and HP left against each challenger. */
function row(name: string, input: (challenger: ChallengerDef) => DuelInput): void {
  const cells = pool.map((challenger) => {
    let wins = 0;
    let rounds = 0;
    let hpLeft = 0;
    for (let i = 0; i < runs; i++) {
      const s = simulateDuel(input(challenger), `bal${i}`);
      if (s.outcome === 'won') {
        wins++;
        hpLeft += s.hero.hp;
      }
      rounds += s.round;
    }
    const pct = Math.round((wins / runs) * 100);
    return `${pct}% r${(rounds / runs).toFixed(1)} hp${wins ? Math.round(hpLeft / wins) : 0}`.padStart(18);
  });
  console.log([name.padEnd(38), ...cells].join(''));
}

console.log(`Duel balance: ${runs} duels per cell, Hiillos vitality ${HERO.vitality}`);
const balanced = LOADOUTS.find((l) => l.name.startsWith('balanced'))!;

if (onlyAct === 0 || onlyAct === 1) {
  console.log('\nMOON 1, no talents');
  console.log(header());
  for (const l of LOADOUTS) row(l.name, (challenger) => ({ challenger, deck: [...STARTING_DECK, ...l.extra], vitality: HERO.vitality, fragments: l.fragments }));
  // The balanced haul with its 4 crafts all of one element (the smithy-1 ones, each once, the first again to fill):
  // an element's cards should be about as good as the mixed haul, better against foes weak to it.
  console.log('\nMOON 1, the balanced loadout with its 4 crafts of one element');
  console.log(header());
  for (const el of ELEMENTS) {
    const own = RECIPES.filter((r) => recipeElement(r) === el && !r.smithy && (r.act ?? 1) <= 1).map((r) => r.card);
    if (!own.length) continue; // Act III's elements (frost, copper, storm)
    const crafts = [...own, ...Array(4).fill(own[0])].slice(0, 4);
    const extra = [...crafts, 'chain-of-embers', 'origin'];
    row(`${el}: ${crafts.join(', ')}`.slice(0, 37), (challenger) => ({ challenger, deck: [...STARTING_DECK, ...extra], vitality: HERO.vitality, fragments: 2 }));
  }

  console.log(`\nMOON 2 (challengers +${growth(2)}% vitality), the balanced loadout`);
  console.log(header());
  for (const b of BUILDS) {
    const c = newCampaign('balance');
    c.moon = 2;
    c.hiillos.talents = b.talents;
    c.buildings.sauna = b.sauna ?? 0;
    row(b.name, (challenger) => ({ challenger: scaledChallenger(challenger, 2), deck: [...STARTING_DECK, ...balanced.extra], vitality: vitality(c), fragments: balanced.fragments, mods: heroMods(c) }));
  }
  const smithy = ['forged-axe', 'iron-shield', 'pine-shield', 'torch', 'trail-bread', 'chain-of-embers', 'origin'];
  row('smithy 2 cards, no talents', (challenger) => ({ challenger: scaledChallenger(challenger, 2), deck: [...STARTING_DECK, ...smithy], vitality: HERO.vitality, fragments: 2 }));

  // The third moon: the end of Act I. By now Hiillos has three talents, and maybe the ember verses of moons 1 and 2.
  console.log(`\nMOON 3 (challengers +${growth(3)}% vitality), 3 talents`);
  console.log(header());
  const MOON3: { name: string; talents: TalentId[]; origin: string[]; extra: string[]; fragments: number }[] = [
    { name: 'balanced, body, no verses', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'], origin: [], extra: balanced.extra, fragments: 2 },
    { name: 'balanced, body, 2 ember verses', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'], origin: ['fall', 'stranger'], extra: balanced.extra, fragments: 2 },
    { name: 'balanced, voice, 2 ember verses', talents: ['deep-breath', 'verse-power', 'origin-singer'], origin: ['fall', 'stranger'], extra: balanced.extra, fragments: 2 },
    { name: 'balanced, kantele, 2 ember verses', talents: ['soothing-tune', 'lull', 'mending-hands'], origin: ['fall', 'stranger'], extra: balanced.extra, fragments: 2 },
    { name: 'gatherer, mixed, no verses', talents: ['tough-hide', 'deep-breath', 'soothing-tune'], origin: [], extra: LOADOUTS[1]!.extra, fragments: 0 },
    { name: 'strong (8 crafts), body, 2 verses', talents: ['tough-hide', 'heavy-hands', 'iron-mastery'], origin: ['fall', 'stranger'], extra: LOADOUTS[7]!.extra, fragments: 3 },
  ];
  for (const m of MOON3) {
    const c = newCampaign('balance');
    c.moon = 3;
    c.hiillos.talents = m.talents;
    c.origin = m.origin;
    row(m.name, (challenger) => ({ challenger: scaledChallenger(challenger, 3), deck: [...STARTING_DECK, ...m.extra], vitality: vitality(c), fragments: m.fragments, mods: heroMods(c) }));
  }

  // Gear (v0.8): the moon-3 builds above, wearing the three pieces of their own branch. Act I finds about two or three
  // pieces, so "all three at level 2" is more than a lucky Act I can reach.
  console.log(`\nMOON 3 with gear: 2 ember verses, the balanced loadout`);
  console.log(header());
  for (const m of MOON3.slice(1, 4))
    for (const level of [1, 2]) {
      const c = newCampaign('balance');
      c.moon = 3;
      c.hiillos.talents = m.talents;
      c.origin = m.origin;
      const branch = talentById(m.talents[0]!).branch;
      for (const g of GEAR.filter((x) => x.branch === branch)) {
        c.gear[g.id] = level;
        c.worn[g.slot] = g.id;
      }
      row(`${branch} talents + ${branch} gear L${level}`, (challenger) => ({ challenger: scaledChallenger(challenger, 3), deck: [...STARTING_DECK, ...m.extra], vitality: vitality(c), fragments: m.fragments, mods: heroMods(c) }));
    }
}

// Act II (moons 4 to 6). By now: the bigger forge, five talents, Act I's three ember verses, two pieces of gear, and
// more verses. Each Act II challenger tests a strong deck in its own way.
if (onlyAct === 0 || onlyAct === 2) {
  pool = actPool(2);
  const ACT2_DECKS = {
    'act I deck': { extra: balanced.extra, fragments: 2 },
    'balanced II': { extra: ['forged-axe', 'iron-shield', 'iron-spear', 'pine-shield', 'torch', 'trail-bread', 'honey-mead', 'chain-of-embers', 'undertow', 'mending-song', 'origin'], fragments: 2 },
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
  for (const moon of [4, 6]) {
    const level = moon === 4 ? 1 : 2;
    console.log(`\nMOON ${moon} (Act II; challengers +${growth(moon)}% vitality), 5 talents, 3 ember verses, own weapon and garment at L${level}`);
    console.log(header());
    for (const [deckName, deck] of Object.entries(ACT2_DECKS))
      for (const b of ACT2_BUILDS) {
        if (deckName !== 'balanced II' && b.name !== 'body') continue;
        const c = newCampaign('balance');
        c.moon = moon;
        c.buildings.smithy = 2;
        c.hiillos.talents = b.talents;
        c.origin = ['fall', 'stranger', 'dropped'];
        const branch = talentById(b.talents[0]!).branch;
        for (const g of GEAR.filter((x) => x.branch === branch && x.slot !== 'charm')) {
          c.gear[g.id] = level;
          c.worn[g.slot] = g.id;
        }
        row(`${deckName}, ${b.name}`, (challenger) => ({ challenger: scaledChallenger(challenger, moon), deck: [...STARTING_DECK, ...deck.extra], vitality: vitality(c), fragments: deck.fragments, mods: heroMods(c) }));
      }
  }
}

// Act III (moons 7 to 9, the Fells of Pohjola) and Louhi (moon 10). By now: seven to nine talents, all six ember verses of
// Acts I and II, the three pieces of the build's own gear, and the smithy at 2 (8 crafted cards) or 3 (10).
// The decks are AI drafts of what a run brings: the "Act II deck" has nothing from the fells.
const ACT3_DECKS: Record<string, { extra: string[]; fragments: number; frost: boolean; smithy: number }> = {
  'act II deck': { extra: ['forged-axe', 'iron-shield', 'iron-spear', 'pine-shield', 'torch', 'trail-bread', 'honey-mead', 'chain-of-embers', 'undertow', 'mending-song', 'origin'], fragments: 2, frost: false, smithy: 2 },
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
 * Each build's own capstone comes after its branch; 'spread' takes three of each and no capstone.
 */
const ACT3_BUILDS: { name: string; talents: TalentId[] }[] = [
  { name: 'body', talents: ['tough-hide', 'heavy-hands', 'iron-mastery', 'iron-answer', 'deep-breath', 'verse-power', 'soothing-tune', 'lull', 'origin-singer'] },
  { name: 'voice', talents: ['deep-breath', 'verse-power', 'origin-singer', 'singing-down', 'tough-hide', 'heavy-hands', 'soothing-tune', 'lull', 'iron-mastery'] },
  { name: 'kantele', talents: ['soothing-tune', 'lull', 'mending-hands', 'weeping-kantele', 'tough-hide', 'deep-breath', 'verse-power', 'heavy-hands', 'origin-singer'] },
  { name: 'spread', talents: ['tough-hide', 'heavy-hands', 'iron-mastery', 'deep-breath', 'verse-power', 'origin-singer', 'soothing-tune', 'lull', 'mending-hands'] },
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
function lateCampaign(moon: number, build: TalentId[], smithy: number, gearLevel: number) {
  const c = newCampaign('balance');
  c.moon = moon;
  c.buildings.smithy = smithy;
  // Learned the game's way, so a build that breaks the tiers fails loudly.
  c.hiillos.xp = GROWTH.levels[GROWTH.levels.length - 1]!;
  for (const t of build.slice(0, talentsAt(moon))) if (!learn(c, t)) throw new Error(`can't learn ${t} after ${c.hiillos.talents.join(', ')}`);
  c.origin = HIILLOS_VERSES.slice(0, Math.min(HIILLOS_VERSES.length, moon)).map((v) => v.id);
  const branch = talentById(build[0]!).branch;
  for (const g of GEAR.filter((x) => x.branch === branch)) {
    c.gear[g.id] = gearLevel;
    c.worn[g.slot] = g.id;
  }
  return c;
}

function lateRows(moon: number, decks: string[], gearLevel: number, deckExtra: string[] = []): void {
  for (const deckName of decks) {
    const deck = ACT3_DECKS[deckName]!;
    for (const b of ACT3_BUILDS) {
      if (deckName !== 'balanced III' && b.name !== 'body') continue;
      if (b.name === 'spread' && moon < 10) continue;
      const c = lateCampaign(moon, b.talents, deck.smithy, gearLevel);
      row(`${deckName}, ${b.name}`, (challenger) => ({
        challenger: scaledChallenger(challenger, moon),
        deck: [...STARTING_DECK, ...deck.extra, ...deckExtra],
        vitality: vitality(c),
        fragments: deck.fragments,
        mods: heroMods(c),
        frostMastered: deck.frost,
      }));
    }
  }
}

if (onlyAct === 0 || onlyAct === 3) {
  pool = actPool(3);
  for (const moon of [7, 8, 9]) {
    const level = moon === 9 ? 3 : 2;
    console.log(`\nMOON ${moon} (Act III; challengers +${growth(moon)}% vitality), ${talentsAt(moon)} talents (its capstone among them), an ember verse a moon, own gear at L${level}`);
    console.log(header());
    lateRows(moon, Object.keys(ACT3_DECKS), level);
  }
}

// Louhi at the shore (moon 10): her first phase sends one move of each challenger beaten. Each column is one run's
// beaten set (3 from Act I, 3 from Act II, 2 from Act III, as asked; a real run reaching her brings all 9).
if (onlyAct === 0 || onlyAct === 4) {
  const runs3 = [
    ['wolves', 'pakkanen', 'hiisi-elk', 'joukahainen', 'fevers', 'iku-turso', 'kullervo', 'otso'],
    ['pike-mother', 'serpent', 'hounds', 'kalma', 'swan', 'tytti', 'hornet', 'markahattu'],
    ['wolves', 'serpent', 'hiisi-elk', 'swan', 'kalma', 'joukahainen', 'pohjola-master', 'kivutar'],
  ];
  pool = runs3.map((beaten, i) => ({ ...louhiChallenger(beaten), id: `louhi-${'ABC'[i]}` }));
  console.log(`\nLOUHI (moon 10; +${growth(10)}% vitality), ${talentsAt(10)} talents ('spread': 3 a branch, no capstone), an ember verse a moon, own gear at L3. Columns: three runs' beaten sets`);
  console.log(header());
  lateRows(10, ['balanced III', 'strong III'], 3);
  console.log('With the True Origin in the deck (the ending of song; wins include songs):');
  lateRows(10, ['strong III'], 3, ['true-origin']);
}

console.log('\nEach cell: win rate, average rounds, average HP left when winning.');
console.log('Target: nothing ~10-25%, one-sided play ~40-60%, balanced ~65-80%, strong ~90%+.');
console.log('Moon 2: no talents should be harder than moon 1; each 2-talent build should bring it back to about moon 1.');
console.log('Act II: the act I deck should struggle; balanced II ~60-80%; strong II should not be a sure win against every one.');
console.log('Act III: balanced III ~60-80% (about 85% at moon 7, 60% at moon 9); strong III ~85-95%. Louhi, the finale, is harder: balanced ~40-55%, strong ~85-95%.');
