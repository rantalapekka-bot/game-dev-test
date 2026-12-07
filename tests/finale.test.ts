import { describe, expect, it } from 'vitest';
import { cardById } from '../src/game/data/cards';
import {
  beatenThisRun,
  campaignDeck,
  campaignWon,
  challengerOf,
  duelInput,
  finale,
  FINALE_MOON,
  finishMoon,
  lastNight,
  longNightFragments,
  newCampaign,
  nextLevel,
  QUESTS,
  songOpen,
} from '../src/game/systems/campaign';

/** A campaign that has won every moon up to the finale. */
function atTheShore(seed = 'shore') {
  const c = newCampaign(seed);
  while (!finale(c)) finishMoon(c, 'won');
  return c;
}

describe('the finale', () => {
  it('comes after the three acts, against Louhi with what was beaten', () => {
    const c = atTheShore();
    expect(c.moon).toBe(FINALE_MOON);
    expect(beatenThisRun(c)).toEqual(c.challengers);
    const louhi = challengerOf(c);
    expect(louhi.id).toBe('louhi');
    // She sends the beaten: her first moves are theirs.
    expect(louhi.moves.some((m) => m.id.startsWith(`${c.challengers[0]}:`))).toBe(true);
    expect(campaignWon(c)).toBe(false);
    finishMoon(c, 'won');
    expect(campaignWon(c)).toBe(true);
  });

  it('the Last Night is a journey never walked, its Song of Origin the Long Night', () => {
    const c = atTheShore();
    expect(lastNight(c).fragments).toBe(0);
    c.words.push('Deep');
    c.quests.push(QUESTS.confession);
    expect(longNightFragments(c)).toBe(2);
    expect(lastNight(c).fragments).toBe(2);
  });

  it('the True Origin is in the deck only at the shore, and only when the song is open', () => {
    const c = atTheShore();
    expect(campaignDeck(c, c.words, 3)).not.toContain('true-origin');
    c.words.push('Deep');
    c.quests.push(QUESTS.confession, QUESTS.oldForge, QUESTS.shard(1), QUESTS.shard(2), QUESTS.shard(3));
    expect(songOpen(c)).toBe(true);
    expect(campaignDeck(c, c.words, 3)).toContain('true-origin');
    expect(cardById('true-origin').name).toBe('The True Origin');
    c.moon = 9;
    expect(campaignDeck(c, c.words, 3)).not.toContain('true-origin');
  });

  it('a keepsake takes one Strike’s place', () => {
    const c = newCampaign('keep');
    c.keepsake = 'fang-knife';
    const deck = campaignDeck(c, [], 0);
    expect(deck).toContain('fang-knife');
    expect(deck.filter((id) => id === 'strike').length).toBe(4);
  });

  it('frost is mastered once the word Frost is known', () => {
    const c = newCampaign('frost');
    expect(duelInput(c, [], 0).frostMastered).toBe(false);
    c.words.push('Frost');
    expect(duelInput(c, [], 0).frostMastered).toBe(true);
  });
});

describe('legendary words', () => {
  it('make a known verse stronger in the deck', () => {
    const c = newCampaign('legend');
    const plain = campaignDeck(c, ['Dawn', 'Fire'], 0);
    expect(plain).toContain('dawn-song');
    const up = campaignDeck(c, ['Dawn', 'Fire', 'Päivä'], 0);
    expect(up).toContain('paiva-dawn');
    expect(up).not.toContain('dawn-song');
  });
});

describe('the copper buildings', () => {
  it('wait for Act III', () => {
    const c = newCampaign('copper');
    c.buildings.smithy = 2;
    c.moon = 6;
    expect(nextLevel(c, 'smithy')).toBeNull();
    c.moon = 7;
    expect(nextLevel(c, 'smithy')?.cost.copper).toBeGreaterThan(0);
  });
});
