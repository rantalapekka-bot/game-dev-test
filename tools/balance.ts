/**
 * Headless balance simulator: runs many contests per challenger and loadout and prints win rates.
 * Possible because the battle simulation is a pure function (see docs/TECH.md).
 *
 *   npm run balance            (500 runs per row)
 *   npm run balance -- 2000
 */
import { CHALLENGERS, HIILLOS_BASE, VERSES } from '../src/game/data/contest';
import { autoPickVerses, simulateContest, type ContestInput } from '../src/game/systems/battle';

const runs = Number(process.argv[2] ?? 500);

interface Row {
  label: string;
  make: (c: (typeof CHALLENGERS)[number]) => ContestInput;
}

const rows: Row[] = [
  { label: 'no verses, base stats', make: (c) => ({ loadout: { champion: HIILLOS_BASE, verses: [] }, challenger: c, originFragments: 0 }) },
  { label: 'best 4 verses', make: (c) => ({ loadout: { champion: HIILLOS_BASE, verses: autoPickVerses(VERSES, c, 4) }, challenger: c, originFragments: 0 }) },
  { label: 'best 4 + origin 2/3', make: (c) => ({ loadout: { champion: HIILLOS_BASE, verses: autoPickVerses(VERSES, c, 4) }, challenger: c, originFragments: 2 }) },
  { label: 'best 4 + origin 3/3', make: (c) => ({ loadout: { champion: HIILLOS_BASE, verses: autoPickVerses(VERSES, c, 4) }, challenger: c, originFragments: 3 }) },
  {
    label: 'geared (+4 iron, +4 food), no verses',
    make: (c) => ({ loadout: { champion: { ...HIILLOS_BASE, attack: HIILLOS_BASE.attack + 8, armor: HIILLOS_BASE.armor + 2, vitality: HIILLOS_BASE.vitality + 24 }, verses: [] }, challenger: c, originFragments: 0 }),
  },
];

console.log(`Contest balance, ${runs} runs per cell (win rate % / average duration s)\n`);
const header = ['loadout'.padEnd(38), ...CHALLENGERS.map((c) => c.name.padEnd(22))].join('');
console.log(header);
console.log('-'.repeat(header.length));
for (const row of rows) {
  const cells = CHALLENGERS.map((c) => {
    let wins = 0;
    let dur = 0;
    for (let i = 0; i < runs; i++) {
      const log = simulateContest(row.make(c), `balance-${i}`);
      if (log.winner === 'champion') wins++;
      dur += log.duration;
    }
    return `${((wins / runs) * 100).toFixed(0).padStart(3)}% / ${(dur / runs).toFixed(1)}s`.padEnd(22);
  });
  console.log([row.label.padEnd(38), ...cells].join(''));
}
