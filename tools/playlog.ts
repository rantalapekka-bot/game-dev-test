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
  return `${basename(file, '.jsonl')}  ${dur(last).padStart(7)}  build ${(es.find((e) => e.type === 'session.build') ?? es.find((e) => e.type === 'build' && !e.building))?.build ?? s?.build ?? '?'}  seed ${s?.seed ?? '?'}  ${result}`;
}

function report(file: string): void {
  const es = read(file);
  const out: string[] = [];
  const p = (line = '') => out.push(line);
  const s = es.find((e) => e.type === 'session');
  const last = es.at(-1)?.t ?? 0;
  p(`Session ${basename(file, '.jsonl')}`);
  p(`  build ${(es.find((e) => e.type === 'session.build') ?? es.find((e) => e.type === 'build' && !e.building))?.build ?? s?.build ?? '?'}, seed ${s?.seed ?? '?'}, length ${dur(last)} (${dur(awayTime(es))} with the window in the background)`);
  if (s?.params && Object.keys(s.params).length) p(`  URL params: ${JSON.stringify(s.params)}`);

  const phase = { board: 0, village: 0, forge: 0, duel: 0 };
  let phaseName: keyof typeof phase | null = null;
  let phaseStart = 0;
  const enterPhase = (n: keyof typeof phase | null, t: number) => {
    if (phaseName) phase[phaseName] += t - phaseStart;
    phaseName = n;
    phaseStart = t;
  };

  // Journey state. Tiles walked are folded into one "walk" line until something else happens.
  let dayStart = 0;
  let dayLines: string[] = [];
  let walk: { tiles: number; keys: number; click: number; to: number[]; terrain: string; warmth: number } | null = null;
  let minWarmth = 100;
  const totals = { tiles: 0, keys: 0, click: 0, routes: 0, bites: 0, wisps: 0, chases: 0, collapses: 0, cancelled: 0, waves: 0, scared: 0, doused: 0, plans: 0, plansMs: 0 };
  let plansAt = 0;
  const actionCount: Record<string, number> = {};
  const nights: Record<string, number> = {};
  const flushWalk = () => {
    if (walk) dayLines.push(`walk ${walk.tiles} tiles (${walk.keys ? `keys ${walk.keys}` : ''}${walk.keys && walk.click ? ', ' : ''}${walk.click ? `click ${walk.click}` : ''}) to ${at(walk.to)} ${walk.terrain}, warmth ${walk.warmth}`);
    walk = null;
  };
  const line = (text: string) => {
    flushWalk();
    dayLines.push(text);
  };
  const endOfDay = (title: string, t: number, close: string) => {
    flushWalk();
    p(`${title} [${dur(t - dayStart)}], lowest warmth ${Math.round(minWarmth)}`);
    for (const l of dayLines) p(`  ${l}`);
    p(`  ${close}`);
    dayStart = t;
    dayLines = [];
    minWarmth = 100;
  };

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
    if (typeof e.warmth === 'number') minWarmth = Math.min(minWarmth, e.warmth);
    switch (e.type) {
      case 'journey.start':
        enterPhase('board', e.t);
        p();
        p(`JOURNEY${e.moon ? ` (moon ${e.moon})` : ''} vs ${e.challenger}: village at ${at(e.village)}, cairns at ${(e.cairns as number[][]).map(at).join(' ')}`);
        if (e.hiillos) p(`  Hiillos: ${e.hiillos.xp} XP, talents ${e.hiillos.talents.join(', ') || 'none'}${e.hiillos.wounded ? ', wounded' : ''}; buildings ${Object.entries(e.buildings).map(([k, v]) => `${k} ${v}`).join(', ')}`);
        if (e.fires) p(`  campfires at ${(e.fires as number[][]).map(at).join(' ')}; saunas at ${(e.saunas as number[][]).map(at).join(' ')}`);
        if (e.embers) p(`  ember site at ${(e.embers as number[][]).map(at).join(' ') || 'none'} (origin verses found before: ${(e.origin as string[]).length}); finds at ${(e.finds as number[][]).map(at).join(' ')}`);
        dayStart = e.t;
        dayLines = [];
        break;
      case 'tile':
        walk ??= { tiles: 0, keys: 0, click: 0, to: e.pos, terrain: e.terrain, warmth: e.warmth };
        walk.tiles++;
        if (e.how === 'click') walk.click++;
        else walk.keys++;
        Object.assign(walk, { to: e.pos, terrain: e.terrain, warmth: e.warmth });
        totals.tiles++;
        if (e.how === 'click') totals.click++;
        else totals.keys++;
        break;
      case 'route':
        totals.routes++;
        break;
      case 'prologue.start':
        p();
        p(`PROLOGUE: the bonfire's forest at ${at(e.forest)}`);
        break;
      case 'prologue.done':
        endOfDay('Prologue', e.t, `bonfire lit after ${dur(e.seconds * 1000)}`);
        break;
      case 'wave':
        totals.waves++;
        totals.scared += e.scared;
        totals.doused += e.doused ?? 0;
        line(`waved the torch at ${at(e.pos)}: ${e.scared} wolves fled${e.doused ? `, ${e.doused} wisps went out` : ''}, warmth ${e.warmth}`);
        break;
      case 'story':
        line(`read "${String(e.text).slice(0, 50)}..." for ${e.seconds}s`);
        break;
      case 'action':
        actionCount[e.id] = (actionCount[e.id] ?? 0) + 1;
        line(`${e.id} at ${at(e.pos)} ${e.terrain}, warmth ${e.warmth}: ${e.msgs.join(' ')}`);
        break;
      case 'action.cancel':
        totals.cancelled++;
        line(`${e.id} cancelled by ${e.by === 'torch' ? 'waving the torch' : 'moving or a bite'}`);
        break;
      case 'plans.open':
        totals.plans++;
        plansAt = e.t;
        break;
      case 'plans.close':
        totals.plansMs += e.t - plansAt;
        line(`read the plans for ${dur(e.t - plansAt)}`);
        break;
      case 'continue':
        p();
        p(`CONTINUED a saved campaign at moon ${e.moon}`);
        break;
      case 'visit':
        p();
        p(`VISIT: ${e.who}, the ${e.ending} ending (moon ${e.moon ?? '?'}; results ${e.results.join(', ')}; origin verses ${e.origin.length})`);
        break;
      case 'act.end':
        p(`  ${e.ending} over at moon ${e.moon}`);
        break;
      case 'chased':
        totals.chases++;
        line(`chased by a wolf at ${at(e.pos)}, warmth ${e.warmth}`);
        break;
      case 'bite':
        totals.bites++;
        line(`BITTEN at ${at(e.pos)}, warmth ${e.warmth}`);
        break;
      case 'wisp':
        totals.wisps++;
        line(`touched a wisp at ${at(e.pos)}, warmth ${e.warmth}`);
        break;
      case 'warm':
        line(`warming up (${e.source}) at ${at(e.pos)}, warmth ${e.warmth}`);
        break;
      case 'pause':
        line('paused');
        break;
      case 'night':
        nights[e.kind] = (nights[e.kind] ?? 0) + 1;
        minWarmth = Math.min(minWarmth, e.warmthLeft);
        endOfDay(`Day ${e.day}`, e.t, `night: ${e.kind} at ${at(e.pos)} ${e.terrain}, ${e.warmthLeft} warmth left`);
        break;
      case 'collapse':
        totals.collapses++;
        nights.collapse = (nights.collapse ?? 0) + 1;
        endOfDay(`Day ${e.day}`, e.t, `COLLAPSED from cold: ${e.msgs.join(' ')}`);
        break;
      case 'moon.end':
        p(`Moon ends. Home: ${stock(e.home)}. Pack: ${stock(e.pack)}. Words: ${e.words.join(', ') || 'none'}. Fragments: ${e.fragments}.`);
        p(`  Walked ${totals.tiles} tiles (keys ${totals.keys}, click ${totals.click} over ${totals.routes} routes). Wolves: chased ${totals.chases}, bitten ${totals.bites}. Torch waved ${totals.waves} times (${totals.scared} wolves fled, ${totals.doused} wisps went out). Wisps touched ${totals.wisps}. Actions cancelled ${totals.cancelled}. Plans opened ${totals.plans} times (${dur(totals.plansMs)}).`);
        p(`  Actions: ${Object.entries(actionCount).map(([k, n]) => `${k} x${n}`).join(', ') || 'none'}. Nights: ${Object.entries(nights).map(([k, n]) => `${k} x${n}`).join(', ')}.`);
        break;
      case 'journey.abandon':
        endOfDay(`Day ${e.day} (unfinished)`, e.t, 'Journey abandoned (left from the pause menu).');
        enterPhase(null, e.t);
        break;
      case 'village.start':
        enterPhase('village', e.t);
        p();
        p(`VILLAGE (moon ${e.moon}) with ${stock(e.home)}; Hiillos level ${e.level}, ${e.xp} XP`);
        break;
      case 'build':
        if (e.building) p(`  built ${e.building} level ${e.level} (left: ${stock(e.left)})`); // (logs from f655b7d-ef5a45c also used 'build' for the server's stamp)
        break;
      case 'feast':
        p(`  fed Hiillos 1 ${e.resource}: ${e.xp} XP, level ${e.level}`);
        break;
      case 'talent':
        p(`  learned ${e.talent}`);
        break;
      case 'village.done':
        p(`  left the village with ${stock(e.home)}; talents ${e.talents.join(', ') || 'none'}`);
        break;
      case 'moon.result':
        p(`MOON RESULT: ${e.outcome}, Hiillos ${e.xp} XP${e.wounded ? ', wounded' : ''}; storehouse ${stock(e.home)}`);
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
  p(`Time: board ${dur(phase.board)}, village ${dur(phase.village)}, workshop ${dur(phase.forge)}, duel ${dur(phase.duel)}.`);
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
