import { describe, expect, it } from 'vitest';
import { CHALLENGERS } from '../src/game/data/cards';
import { CHALLENGER_TALK, TALK, VILLAGER_IDS, hasNews, talk } from '../src/game/data/talk';
import { finishMoon, heard, newCampaign, talkState } from '../src/game/systems/campaign';

describe('the villagers', () => {
  it('say their news once, then their everyday lines in turn', () => {
    const c = newCampaign('talk-seed');
    // Nothing has happened yet: no news, only everyday lines, which take turns.
    expect(hasNews('child', talkState(c))).toBe(false);
    const a = talk('child', talkState(c), 0);
    const b = talk('child', talkState(c), 1);
    expect(a.id).not.toBe(b.id);
    expect(TALK.find((l) => l.id === a.id)!.once).toBeFalsy();

    // A win is news: the child saw it, says so once, and it isn't news after that.
    finishMoon(c, 'won');
    expect(hasNews('child', talkState(c))).toBe(true);
    const news = talk('child', talkState(c), 0);
    expect(news.id).toBe('child-first-win');
    expect(news.text).toContain(CHALLENGERS.find((ch) => ch.id === c.challengers[0])!.name);
    heard(c, news.id);
    expect(talkState(c).heard).toContain('child-first-win');
    expect(talk('child', talkState(c), 0).id).not.toBe('child-first-win');
  });

  it('each always has something to say, and every line reads cleanly', () => {
    const c = newCampaign('talk-seed-2');
    for (const id of VILLAGER_IDS) expect(talk(id, talkState(c), 0).text.length).toBeGreaterThan(10);
    const ids = TALK.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of TALK) expect(l.text(talkState(c))).not.toMatch(/undefined|\$\{/);
  });

  it('every challenger has words before the duel and after it, either way', () => {
    for (const ch of CHALLENGERS) {
      const t = CHALLENGER_TALK[ch.id];
      expect(t, ch.id).toBeDefined();
      for (const s of [t!.before, t!.beaten, t!.victorious]) expect(s.length).toBeGreaterThan(10);
    }
  });
});
