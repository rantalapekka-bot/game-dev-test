/**
 * Summarise a play log written by the dev server (see src/engine/playlog.ts and tools/playlog-server.ts).
 *
 *   npm run playlog                 the newest human session in playtests/
 *   npm run playlog -- --list       every session, newest first, one line each
 *   npm run playlog -- <name>       a session whose file name contains <name> (or a path to a .jsonl file)
 *   npm run playlog -- --auto ...   look in playtests/auto/ (automated playtests) instead
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { CARDS } from '../src/game/data/cards';

// Log entries are free-form JSON; this tool reads the fields it knows about.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type E = { t: number; type: string } & Record<string, any>;
type Stock = Record<string, number>;

const args = process.argv.slice(2);
const auto = args.includes('--auto');
const list = args.includes('--list');
const query = args.find((a) => !a.startsWith('--'));
const dir = join(process.cwd(), 'playtests', ...(auto ? ['auto'] : []));

function sessions(): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => join(dir, f))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
}

function read(file: string): E[] {
  const out: E[] = [];
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line) as E);
    } catch {
      // A torn line from a tab closing mid-write: skip it.
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

const dur = (ms: number): string => {
  const s = Math.round(ms / 1000);
  return s >= 60 ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s` : `${s}s`;
};
const stock = (s: Stock | undefined): string => {
  if (!s) return '-';
  const parts = Object.entries(s).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`);
  return parts.length ? parts.join(', ') : 'nothing';
};
const name = (id: string): string => CARDS[id]?.name ?? id;
const at = (p: number[] | undefined): string => (p ? `(${p[0]},${p[1]})` : '?');

/** Time the window was blurred or hidden, so idle time can be told apart from play. */
function awayTime(es: E[]): number {
  let away = 0;
  let since: number | null = null;
  for (const e of es) {
    if ((e.type === 'blur' || e.type === 'hidden') && since === null) since = e.t;
    else if (e.type === 'focus' && since !== null) {
      away += e.t - since;
      since = null;
    }
  }
  return away;
}

function oneLine(file: string): string {
  const es = read(file);
  const s = es.find((e) => e.type === 'session');
  const end = es.filter((e) => e.type === 'duel.end').at(-1);
  const moon = es.filter((e) => e.type === 'moon.end').at(-1);
  const last = es.at(-1)?.t ?? 0;
  const result = end ? `${end.outcome} vs ${end.challenger} (round ${end.round}, ${end.heroHp} hp left)` : moon ? 'moon ended, no duel' : 'unfinished';
  return `${basename(file, '.jsonl')}  ${dur(last).padStart(7)}  build ${s?.build ?? '?'}  seed ${s?.seed ?? '?'}  ${result}`;
}

function report(file: string): void {
  const es = read(file);
  const out: string[] = [];
  const p = (line = '') => out.push(line);
  const s = es.find((e) => e.type === 'session');
  const last = es.at(-1)?.t ?? 0;
  p(`Session ${basename(file, '.jsonl')}`);
  p(`  build ${s?.build ?? '?'}, seed ${s?.seed ?? '?'}, length ${dur(last)} (${dur(awayTime(es))} with the window in the background)`);
  if (s?.params && Object.keys(s.params).length) p(`  URL params: ${JSON.stringify(s.params)}`);

  const phase = { board: 0, forge: 0, duel: 0 };
  let phaseName: keyof typeof phase | null = null;
  let phaseStart = 0;
  const enterPhase = (n: keyof typeof phase | null, t: number) => {
    if (phaseName) phase[phaseName] += t - phaseStart;
    phaseName = n;
    phaseStart = t;
  };

  // Journey state.
  let dayStart = 0;
  let dayLines: string[] = [];
  let walked = 0;
  let acted = 0;
  let leftOver = 0;
  const actionCount: Record<string, number> = {};
  const nights: Record<string, number> = {};

  // Duel state.
  type CardTotals = { plays: number; dealt: number; blockedByFoe: number; block: number; heal: number };
  let cards = new Map<string, CardTotals>();
  let round = 0;
  let roundLines: string[] = [];

  const flushRound = () => {
    if (roundLines.length) p(`  Round ${round}: ${roundLines.join('; ')}`);
    roundLines = [];
  };

  for (const e of es) {
    switch (e.type) {
      case 'journey.start':
        enterPhase('board', e.t);
        p();
        p(`JOURNEY vs ${e.challenger}: village at ${at(e.village)}, cairns at ${(e.cairns as number[][]).map(at).join(' ')}`);
        dayStart = e.t;
        dayLines = [];
        walked = acted = leftOver = 0;
        break;
      case 'move':
        walked += e.cost;
        dayLines.push(`walk ${at(e.from)} -> ${at(e.pos)} ${e.terrain}, ${e.cost} stamina${e.msgs?.length ? ` (${e.msgs.join(' ')})` : ''}`);
        break;
      case 'action':
        acted += e.cost;
        actionCount[e.id] = (actionCount[e.id] ?? 0) + 1;
        dayLines.push(`${e.id} at ${at(e.pos)} ${e.terrain}, ${e.cost} stamina: ${e.msgs.join(' ')}`);
        break;
      case 'night':
        leftOver += e.staminaLeft;
        nights[e.kind] = (nights[e.kind] ?? 0) + 1;
        p(`Day ${e.day} [${dur(e.t - dayStart)}]`);
        for (const l of dayLines) p(`  ${l}`);
        p(`  night: ${e.kind} at ${at(e.pos)} ${e.terrain}, ${e.staminaLeft} stamina unused, wakes with ${e.nextStamina}`);
        dayStart = e.t;
        dayLines = [];
        break;
      case 'moon.end':
        p(`Moon ends. Home: ${stock(e.home)}. Pack: ${stock(e.pack)}. Words: ${e.words.join(', ') || 'none'}. Fragments: ${e.fragments}. Camps: ${e.camps}.`);
        p(`  Stamina: ${walked} walking, ${acted} on actions, ${leftOver} unused at nightfall.`);
        p(`  Actions: ${Object.entries(actionCount).map(([k, n]) => `${k} x${n}`).join(', ') || 'none'}. Nights: ${Object.entries(nights).map(([k, n]) => `${k} x${n}`).join(', ')}.`);
        break;
      case 'journey.abandon':
        if (dayLines.length) {
          p(`Day ${e.day} (unfinished) [${dur(e.t - dayStart)}]`);
          for (const l of dayLines) p(`  ${l}`);
        }
        p('Journey abandoned (Escape to the title).');
        enterPhase(null, e.t);
        break;
      case 'forge.start':
        enterPhase('forge', e.t);
        p();
        p(`WORKSHOP with ${stock(e.home)}, ${e.words.length} words, ${e.fragments} fragments`);
        break;
      case 'craft':
        p(`  + ${name(e.card)} (left: ${stock(e.left)})`);
        break;
      case 'uncraft':
        p(`  - ${name(e.card)} taken apart`);
        break;
      case 'forge.done': {
        const counts = new Map<string, number>();
        for (const id of e.deck as string[]) counts.set(id, (counts.get(id) ?? 0) + 1);
        p(`  Unused: ${stock(e.unused)}. Deck of ${e.deck.length}: ${[...counts].map(([id, n]) => `${name(id)} x${n}`).join(', ')}`);
        break;
      }
      case 'duel.start':
        enterPhase('duel', e.t);
        p();
        p(`DUEL vs ${e.challenger}: ${e.vitality} vitality, ${e.fragments} fragments, deck of ${e.deck.length}`);
        cards = new Map();
        round = 0;
        roundLines = [];
        break;
      case 'duel.step': {
        let actor = '';
        for (const ev of e.events as E[]) {
          if (ev.type === 'round') {
            // A new round starts after the foe has acted: close the old one with where things stand.
            if (round > 0) roundLines.push(`-> Hiillos ${e.hero.hp}, foe ${e.foe.hp}`);
            flushRound();
            round = ev.round;
          } else if (ev.type === 'play') {
            actor = ev.card;
            const c = cards.get(actor) ?? { plays: 0, dealt: 0, blockedByFoe: 0, block: 0, heal: 0 };
            c.plays++;
            cards.set(actor, c);
            roundLines.push(name(actor));
          } else if (ev.type === 'foeMove') {
            actor = `foe:${ev.move.name}`;
            roundLines.push(`FOE ${ev.move.name}`);
          } else if (ev.type === 'stunned') {
            roundLines.push('FOE stunned');
          } else if (ev.type === 'damage') {
            const tag = ev.weak ? ' weak!' : ev.resisted ? ' resisted' : '';
            roundLines[roundLines.length - 1] += ` ${ev.amount}${ev.blocked ? `+${ev.blocked}blk` : ''}${tag}`;
            const c = cards.get(actor);
            if (c && ev.target === 'foe') {
              c.dealt += ev.amount;
              c.blockedByFoe += ev.blocked;
            }
          } else if (ev.type === 'block' && ev.target === 'hero') {
            const c = cards.get(actor);
            if (c) c.block += ev.amount;
          } else if (ev.type === 'heal' && ev.target === 'hero') {
            const c = cards.get(actor);
            if (c) c.heal += ev.amount;
          }
        }
        break;
      }
      case 'duel.end':
        flushRound();
        p(`  ${String(e.outcome).toUpperCase()} in round ${e.round}: Hiillos ${e.heroHp}, foe ${e.foeHp}`);
        p('  Card            plays  dealt  (blocked)  block  heal');
        for (const [id, c] of [...cards].sort((a, b) => b[1].dealt - a[1].dealt || b[1].plays - a[1].plays))
          p(
            `  ${name(id).padEnd(15)} ${String(c.plays).padStart(5)} ${String(c.dealt).padStart(6)} ${String(c.blockedByFoe ? `(${c.blockedByFoe})` : '').padStart(10)} ${String(c.block || '').padStart(6)} ${String(c.heal || '').padStart(5)}`,
          );
        enterPhase(null, e.t);
        break;
    }
  }
  if (phaseName) enterPhase(null, last);
  p();
  p(`Time: board ${dur(phase.board)}, workshop ${dur(phase.forge)}, duel ${dur(phase.duel)}.`);
  console.log(out.join('\n'));
}

const all = sessions();
if (list) {
  if (!all.length) console.log(`No play logs in ${dir}. Play with \`npm run dev\` to make some.`);
  for (const f of all) console.log(oneLine(f));
} else {
  const file = query && existsSync(query) ? query : query ? all.find((f) => basename(f).includes(query)) : all[0];
  if (!file) {
    console.error(query ? `No play log matching "${query}" in ${dir}.` : `No play logs in ${dir}. Play with \`npm run dev\` to make some.`);
    process.exit(1);
  }
  report(file);
}
