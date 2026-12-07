/**
 * Replays the human's duels with the auto-player, to calibrate tools/balance.ts against a real player.
 *
 *   npm run replay              (200 auto-player duels for each human duel)
 *   npm run replay -- 500
 *
 * The duels come from the play logs (tools/humanDuels.ts), rebuilt with **today's rules**: the challenger scaled for its
 * moon, Hiillos's vitality and mods from his talents, buildings, gear worn and ember verses, and his wounds. The deck
 * and the fragments are the human's.
 *
 * For each duel it prints the human's result, the auto-player's, and the **handicap**: the share k of the challenger's
 * vitality and attack at which the auto-player does as well as the human did against all of it (tools/handicap.ts),
 * measured against the challenger **as he met it** (tools/humanDuels.ts playedChallenger), so that retuning the
 * challengers doesn't change it. The auto columns are today's challenger: what the same deck meets now.
 * k = 0.7 means the human plays like the auto-player against a challenger 30% weaker. A human result near full vitality
 * only bounds k (shown as <=). A duel ended by the True Origin tells nothing of it.
 *
 * Then, with the acts' handicaps (HUMAN_HANDICAP), what a player like the human would get in the same duels today with
 * a fresh lore book, a half-filled one and a full one.
 */
import { simulateDuel, type DuelInput } from '../src/game/systems/duel';
import { BOOKS, rungsAt } from './book';
import { handicapped, HUMAN_HANDICAP } from './handicap';
import { humanInput, loadHumanDuels, playedChallenger } from './humanDuels';

const runs = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 200);
const duels = loadHumanDuels();

/** The auto-player's average over `n` duels: win rate, vitality left as a share of full (0 for a loss), rounds. */
function auto(input: DuelInput, n = runs): { win: number; left: number; rounds: number } {
  let wins = 0;
  let left = 0;
  let rounds = 0;
  for (let i = 0; i < n; i++) {
    const s = simulateDuel(input, `replay${i}`);
    if (s.outcome === 'won') {
      wins++;
      left += s.hero.hp;
    }
    rounds += s.round;
  }
  return { win: wins / n, left: left / n / input.vitality, rounds: rounds / n };
}

/** The handicap k at which the auto-player's vitality left matches `target` (a share), by bisection. */
function handicap(input: DuelInput, target: number): number {
  let lo = 0.2;
  let hi = 1.8;
  for (let step = 0; step < 10; step++) {
    const mid = (lo + hi) / 2;
    if (auto({ ...input, challenger: handicapped(input.challenger, mid) }, Math.max(60, runs / 2)).left > target) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? (s[Math.floor((s.length - 1) / 2)]! + s[Math.ceil((s.length - 1) / 2)]!) / 2 : NaN;
};
const ACTS = ['', 'Act I', 'Act II', 'Act III', 'Louhi'];

console.log(`Replaying ${duels.length} human duels, ${runs} auto-player duels each, by today's rules.`);
console.log("vit: Hiillos at the start / full, with the logged full in brackets where today's rules differ. foe: the challenger's");
console.log('vitality today (logged in brackets if different). book: the rungs the human had. human: vitality left / full (rounds).');
console.log("auto: win rate, vitality left as a share of full (a loss counts 0), rounds, against today's challenger.");
console.log('k: the handicap, against the challenger as he met it.\n');
console.log(['moon'.padEnd(5), 'challenger'.padEnd(13), 'vit'.padEnd(12), 'foe'.padEnd(11), 'book'.padEnd(5), 'human'.padEnd(17), 'auto'.padStart(5), 'left'.padStart(6), 'rnds'.padStart(6), 'k'.padStart(7), '  campaign'].join(''));

const byAct = new Map<number, { human: number[]; win: number[]; left: number[]; k: number[]; bound: number }>();
for (const d of duels) {
  const input = humanInput(d);
  const a = auto(input);
  const share = d.human.outcome === 'won' ? d.human.hp / input.vitality : 0;
  const bound = share >= 0.95;
  const k = d.human.sung ? NaN : handicap({ ...input, challenger: playedChallenger(d) }, Math.min(share, 0.95));
  const row = byAct.get(d.act) ?? { human: [], win: [], left: [], k: [], bound: 0 };
  row.human.push(share);
  row.win.push(a.win);
  row.left.push(a.left);
  if (!Number.isNaN(k)) row.k.push(k);
  if (bound && !d.human.sung) row.bound++;
  byAct.set(d.act, row);
  const vit = `${input.startHp ?? input.vitality}/${input.vitality}${d.logged.vitality !== input.vitality ? ` [${d.logged.vitality}]` : ''}`;
  const foe = `${input.challenger.vitality}${d.logged.foeHp !== null && d.logged.foeHp !== input.challenger.vitality ? ` [${d.logged.foeHp}]` : ''}`;
  const human = `${d.human.outcome === 'won' ? d.human.hp : 'lost'}/${input.vitality} (${d.human.round})${d.human.sung ? ' sung' : ''}`;
  const kText = d.human.sung ? '-' : `${bound ? '<=' : ''}${k.toFixed(2)}`;
  console.log(
    [String(d.moon).padEnd(5), d.challenger.padEnd(13), vit.padEnd(12), foe.padEnd(11), String(d.remembered).padEnd(5), human.padEnd(17), pct(a.win).padStart(5), pct(a.left).padStart(6), a.rounds.toFixed(1).padStart(6), kText.padStart(7), `  ${d.campaign}`].join(''),
  );
  if (d.dropped.length) console.log(`      (cards no longer in the game, left out: ${d.dropped.join(', ')})`);
}

console.log('\nBy act: the human against the auto-player on the same duels.');
console.log([''.padEnd(8), 'duels'.padStart(6), 'human left'.padStart(12), 'auto win'.padStart(10), 'auto left'.padStart(11), 'k median'.padStart(10), 'k range'.padStart(12), 'bounds'.padStart(8)].join(''));
for (const [act, r] of [...byAct.entries()].sort((a, b) => a[0] - b[0])) {
  const range = r.k.length ? `${Math.min(...r.k).toFixed(2)}-${Math.max(...r.k).toFixed(2)}` : '-';
  console.log(
    [ACTS[act]!.padEnd(8), String(r.human.length).padStart(6), pct(avg(r.human)).padStart(12), pct(avg(r.win)).padStart(10), pct(avg(r.left)).padStart(11), (r.k.length ? median(r.k).toFixed(2) : '-').padStart(10), range.padStart(12), String(r.bound).padStart(8)].join(''),
  );
}
console.log('k below 1: the human beat the auto-player. bounds: duels the human ended at 95% or more, where k is only an upper bound.');

// What a player like the human would get today: the auto-player against each challenger at the act's handicap.
console.log(`\nA player like the human, today (the auto-player at the act's handicap: ${Object.entries(HUMAN_HANDICAP).map(([a, k]) => `${ACTS[Number(a)]} ${k}`).join(', ')}):`);
console.log([''.padEnd(8), ...BOOKS.map((b) => `${b.name} book (${b.tally}: ${rungsAt(b.tally)} rungs)`.padStart(28))].join(''));
for (const act of [1, 2, 3, 4]) {
  const mine = duels.filter((d) => d.act === act);
  if (!mine.length) continue;
  const k = HUMAN_HANDICAP[act]!;
  const cells = BOOKS.map((b) => {
    const results = mine.map((d) => auto(humanInput(d, rungsAt(b.tally), (c) => handicapped(c, k))));
    const close = results.filter((r) => r.left < 0.25).length;
    return `${pct(avg(results.map((r) => r.win)))} win, ${pct(avg(results.map((r) => r.left)))} left, ${close} close`.padStart(28);
  });
  console.log([ACTS[act]!.padEnd(8), ...cells].join(''));
}
console.log('Each cell: the average over the act\'s duels of the win rate and the vitality left (a loss counts 0); "close": duels whose');
console.log('vitality left averages under 25%. Targets with a fresh book: Act I 30-50% left; Acts II and III some duels close;');
console.log('Louhi mostly out of reach. A full book should turn those into close fights.');
