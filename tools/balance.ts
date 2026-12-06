/**
 * Headless duel simulator: plays thousands of duels with the simple auto-player in systems/duel.ts and prints
 * win rates per challenger and loadout, so the numbers can be tuned without clicking through.
 *
 *   npm run balance            (500 duels per cell)
 *   npm run balance -- 2000
 */
import { CHALLENGERS, HERO, STARTING_DECK } from '../src/game/data/cards';
import { simulateDuel } from '../src/game/systems/duel';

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

console.log(`Duel balance: ${runs} duels per cell, Hiillos vitality ${HERO.vitality}\n`);
const header = ['loadout'.padEnd(38), ...CHALLENGERS.map((c) => c.id.padStart(18))].join('');
console.log(header);
for (const l of LOADOUTS) {
  const cells = CHALLENGERS.map((challenger) => {
    let wins = 0;
    let rounds = 0;
    let hpLeft = 0;
    for (let i = 0; i < runs; i++) {
      const s = simulateDuel({ challenger, deck: [...STARTING_DECK, ...l.extra], vitality: HERO.vitality, fragments: l.fragments }, `bal${i}`);
      if (s.outcome === 'won') {
        wins++;
        hpLeft += s.hero.hp;
      }
      rounds += s.round;
    }
    const pct = Math.round((wins / runs) * 100);
    return `${pct}% r${(rounds / runs).toFixed(1)} hp${wins ? Math.round(hpLeft / wins) : 0}`.padStart(18);
  });
  console.log([l.name.padEnd(38), ...cells].join(''));
}
console.log('\nEach cell: win rate, average rounds, average HP left when winning.');
console.log('Target: nothing ~10-25%, one-sided play ~40-60%, balanced ~65-80%, strong ~90%+.');
