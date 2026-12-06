/**
 * Headless duel simulator: plays thousands of duels with the simple auto-player in systems/duel.ts and prints
 * win rates per challenger and loadout, so the numbers can be tuned without clicking through.
 *
 *   npm run balance            (500 duels per cell)
 *   npm run balance -- 2000
 */
import { CHALLENGERS, HERO, STARTING_DECK, type ChallengerDef } from '../src/game/data/cards';
import { GEAR } from '../src/game/data/gear';
import { talentById, type TalentId } from '../src/game/data/progress';
import { heroMods, newCampaign, scaledChallenger, vitality } from '../src/game/systems/campaign';
import { simulateDuel, type DuelInput } from '../src/game/systems/duel';

const runs = Number(process.argv[2] ?? 500);

/** Typical outcomes of a moon, from doing very little to doing well. */
const LOADOUTS: { name: string; extra: string[]; fragments: number }[] = [
  { name: 'nothing gathered', extra: [], fragments: 0 },
  { name: 'gatherer (6 crafts)', extra: ['iron-spear', 'iron-spear', 'pine-shield', 'torch', 'torch', 'trail-bread'], fragments: 0 },
  { name: 'explorer (2 verses, 2 frag)', extra: ['frost-spear', 'stone-skin', 'origin'], fragments: 2 },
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

const header = ['loadout'.padEnd(38), ...CHALLENGERS.map((c) => c.id.padStart(18))].join('');

/** One row: win rate, rounds and HP left against each challenger. */
function row(name: string, input: (challenger: ChallengerDef) => DuelInput): void {
  const cells = CHALLENGERS.map((challenger) => {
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
console.log('\nMOON 1, no talents');
console.log(header);
for (const l of LOADOUTS) row(l.name, (challenger) => ({ challenger, deck: [...STARTING_DECK, ...l.extra], vitality: HERO.vitality, fragments: l.fragments }));

const balanced = LOADOUTS.find((l) => l.name.startsWith('balanced'))!;
const grow = Math.round((scaledChallenger(CHALLENGERS[0]!, 2).vitality / CHALLENGERS[0]!.vitality - 1) * 100);
console.log(`\nMOON 2 (challengers +${grow}% vitality), the balanced loadout`);
console.log(header);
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
const grow3 = Math.round((scaledChallenger(CHALLENGERS[0]!, 3).vitality / CHALLENGERS[0]!.vitality - 1) * 100);
console.log(`\nMOON 3 (challengers +${grow3}% vitality), 3 talents`);
console.log(header);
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
console.log(header);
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

console.log('\nEach cell: win rate, average rounds, average HP left when winning.');
console.log('Target: nothing ~10-25%, one-sided play ~40-60%, balanced ~65-80%, strong ~90%+.');
console.log('Moon 2: no talents should be harder than moon 1; each 2-talent build should bring it back to about moon 1.');
