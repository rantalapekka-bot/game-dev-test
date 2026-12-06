import { describe, expect, it } from 'vitest';
import { PlayLog, sessionId } from '../src/engine/playlog';

describe('PlayLog', () => {
  it('timestamps events from the session start', () => {
    let now = 1000;
    const log = new PlayLog({ session: 's', now: () => now });
    now = 1250;
    log.event('move', { cost: 3 });
    expect(log.entries).toEqual([{ t: 250, type: 'move', cost: 3 }]);
  });

  it('keeps events in memory only when there is no endpoint', () => {
    const log = new PlayLog({ session: 's', now: () => 0 });
    log.event('a');
    expect(log.drain()).toBe('');
    expect(log.entries).toHaveLength(1);
  });

  it('drains waiting events as JSON lines, once', () => {
    const log = new PlayLog({ session: 's', endpoint: '/x', now: () => 0, batchSize: 100 });
    log.event('a', { n: 1 });
    log.event('b');
    const lines = log.drain().split('\n').map((l) => JSON.parse(l));
    expect(lines).toEqual([
      { t: 0, type: 'a', n: 1 },
      { t: 0, type: 'b' },
    ]);
    expect(log.drain()).toBe('');
  });
});

describe('sessionId', () => {
  it('starts with a sortable local time stamp and keeps the tag file-name safe', () => {
    const id = sessionId(new Date(2026, 11, 6, 9, 5, 7), 'My Seed/../x');
    expect(id).toBe('2026-12-06_090507_my-seed-x');
    expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it('leaves out an empty tag', () => {
    expect(sessionId(new Date(2026, 0, 2, 3, 4, 5))).toBe('2026-01-02_030405');
  });
});
