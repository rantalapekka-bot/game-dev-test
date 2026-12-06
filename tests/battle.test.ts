import { describe, expect, it } from 'vitest';
import { autoPickVerses, simulateContest, type ContestInput } from '../src/game/systems/battle';
import { CHALLENGERS, HIILLOS_BASE, VERSES, challengerById, versesFromWords } from '../src/game/data/contest';

const input = (over: Partial<ContestInput> = {}): ContestInput => ({
  loadout: { champion: HIILLOS_BASE, verses: VERSES.slice(0, 3) },
  challenger: challengerById('wolves'),
  originFragments: 0,
  ...over,
});

describe('simulateContest', () => {
  it('is deterministic for the same seed', () => {
    expect(simulateContest(input(), 'x')).toEqual(simulateContest(input(), 'x'));
  });

  it('always ends with exactly one end event, with consistent final state', () => {
    for (const c of CHALLENGERS)
      for (let i = 0; i < 20; i++) {
        const log = simulateContest(input({ challenger: c }), `s${i}`);
        const ends = log.events.filter((e) => e.kind === 'end');
        expect(ends).toHaveLength(1);
        const last = log.events[log.events.length - 1]!;
        expect(last.kind).toBe('end');
        if (last.kind === 'end' && last.reason === 'defeat') {
          if (log.winner === 'champion') expect(last.state.foeHp).toBe(0);
          else expect(last.state.champHp).toBe(0);
        }
        expect(log.duration).toBeLessThanOrEqual(60.05);
      }
  });

  it('event times never go backwards', () => {
    const log = simulateContest(input(), 'order');
    for (let i = 1; i < log.events.length; i++) expect(log.events[i]!.t).toBeGreaterThanOrEqual(log.events[i - 1]!.t);
  });

  it('sings verses in lineup order and never overspends breath', () => {
    const verses = [VERSES[1]!, VERSES[3]!];
    const log = simulateContest(input({ loadout: { champion: HIILLOS_BASE, verses } }), 'order2');
    const sung = log.events.filter((e) => e.kind === 'verse').map((e) => (e.kind === 'verse' ? e.verseId : ''));
    sung.forEach((id, i) => expect(id).toBe(verses[i % 2]!.id));
    for (const e of log.events) expect(e.state.breath).toBeGreaterThanOrEqual(0);
  });

  it('a complete origin binds the challenger at the start', () => {
    const log = simulateContest(input({ originFragments: 3 }), 'bind');
    expect(log.events[1]!.kind).toBe('binding');
    const firstFoeAttack = log.events.find((e) => e.kind === 'attack' && e.by === 'challenger')!;
    expect(firstFoeAttack.t).toBeGreaterThanOrEqual(3);
  });

  it('origin knowledge and verses make winning more likely', () => {
    const winRate = (inp: ContestInput) => {
      let w = 0;
      for (let i = 0; i < 200; i++) if (simulateContest(inp, `wr${i}`).winner === 'champion') w++;
      return w / 200;
    };
    const bare = winRate(input({ loadout: { champion: HIILLOS_BASE, verses: [] } }));
    const prepared = winRate(input({ originFragments: 2 }));
    expect(prepared).toBeGreaterThan(bare);
  });
});

describe('autoPickVerses (contest v1)', () => {
  it('puts verses that hit a weakness first and respects the slot count', () => {
    const picked = autoPickVerses(VERSES, challengerById('wolves'), 3);
    expect(picked).toHaveLength(3);
    expect(picked[0]!.tags.some((t) => ['fire', 'wolf'].includes(t))).toBe(true);
  });
});

describe('versesFromWords', () => {
  it('unlocks only verses whose words are all known', () => {
    expect(versesFromWords(['Fire'])).toEqual([]);
    expect(versesFromWords(['Fire', 'Bind']).map((v) => v.id)).toEqual(['chain-of-embers']);
  });
});
