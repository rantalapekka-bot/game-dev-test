import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../src/engine/save';
import { FontMetrics } from '../src/engine/font';
import { actPool, CARDS, cardById, CHALLENGERS, STARTING_DECK } from '../src/game/data/cards';
import { CHALLENGER_ORIGINS, HIILLOS_VERSES } from '../src/game/data/story';
import { emptyLore } from '../src/game/lore';
import { loadCampaign, saveCampaign } from '../src/game/save';
import { challengerOf, duelInput, heroMods, learn, newCampaign, scaledChallenger, talentPoints, vitality } from '../src/game/systems/campaign';
import { BUNDLE, KEEPSAKES, nextRemembrance, REMEMBERED_FOE, REMEMBERED_WORDS, REMEMBRANCES, remember, rememberedFoe, RUNG, rungsReached } from '../src/game/systems/remember';

/** A lore book with `n` entries, beaten challengers among them. */
function loreOf(n: number) {
  const l = emptyLore();
  l.beaten = ['wolves', 'swan'];
  l.embers = ['fall'];
  l.words = ['Fire', 'Water', 'Bind'];
  l.origins = { kalma: Array.from({ length: Math.max(0, n - 3) }, (_, i) => i) };
  return l;
}

/** A new campaign with what a book of `n` entries remembers. */
function rememberedAt(n: number) {
  const c = newCampaign('t', 'wolves');
  remember(c, loreOf(n));
  return c;
}

function memory(): KeyValueStorage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe("Old Hilja's Tally", () => {
  it('climbs one remembrance per milestone', () => {
    expect(rungsReached(0)).toBe(0);
    REMEMBRANCES.forEach((r, i) => {
      expect(rungsReached(r.at - 1)).toBe(i);
      expect(rungsReached(r.at)).toBe(i + 1);
      expect(nextRemembrance(r.at - 1)).toBe(r);
    });
    expect(nextRemembrance(REMEMBRANCES.at(-1)!.at)).toBeNull();
    expect(Object.values(RUNG)).toEqual(REMEMBRANCES.map((_, i) => i + 1));
  });

  it('gives nothing with an empty book or when turned off', () => {
    const c = newCampaign('t');
    remember(c, emptyLore());
    expect(c.remembered).toBe(0);
    const d = newCampaign('t');
    remember(d, loreOf(100), false);
    expect(d.remembered).toBe(0);
    expect(d).toEqual(newCampaign('t'));
    expect(talentPoints(d.hiillos)).toBe(0);
    expect(duelInput(d, [...STARTING_DECK], 0).challenger.vitality).toBe(scaledChallenger(challengerOf(d), 1).vitality);
  });

  it('remembers more at each rung, and all of it at the top', () => {
    const base = newCampaign('t', 'wolves');
    const top = rememberedAt(100);
    expect(top.remembered).toBe(REMEMBRANCES.length);
    // Vitality: 5 at the first rung, 10 more at the top (the remembered ember adds its own, so it is left out here).
    expect(vitality({ ...rememberedAt(REMEMBRANCES[0]!.at), origin: [] })).toBe(vitality(base) + 5);
    expect(vitality({ ...top, origin: [] })).toBe(vitality(base) + 15);
    expect(heroMods(top).firstBreath).toBe(heroMods(base).firstBreath! + 1);
    // The bundle, the talent point, the keepsake and the ember, the words.
    expect(top.home).toMatchObject(BUNDLE);
    expect(talentPoints(top.hiillos)).toBe(1);
    expect(learn(top, 'tough-hide')).toBe(true);
    expect(talentPoints(top.hiillos)).toBe(0);
    expect(top.keepsake).toBe(KEEPSAKES.swan);
    expect(top.origin).toEqual(['fall']);
    expect(top.words).toEqual(['Fire', 'Bind'].slice(0, REMEMBERED_WORDS));
    // Every challenger comes with less vitality, its attacks as they were.
    const foe = duelInput(top, [...STARTING_DECK], 0).challenger;
    const scaled = scaledChallenger(challengerOf(top), 1);
    expect(foe.vitality).toBe(Math.round(scaled.vitality * (1 - REMEMBERED_FOE)));
    expect(foe.moves).toEqual(scaled.moves);
    expect(rememberedFoe(scaled, REMEMBRANCES.length - 1)).toBe(scaled);
  });

  it('gives each rung only from its milestone on', () => {
    const below = rememberedAt(REMEMBRANCES[RUNG.lesson - 1]!.at - 1);
    expect(below.hiillos.gift).toBeUndefined();
    expect(below.home).toMatchObject(BUNDLE);
    expect(below.keepsake).toBeNull();
    expect(rememberedAt(REMEMBRANCES[RUNG.keepsake - 1]!.at - 1).keepsake).toBeNull();
    expect(rememberedAt(REMEMBRANCES[RUNG.keepsake - 1]!.at).keepsake).toBe(KEEPSAKES.swan);
    expect(rememberedAt(REMEMBRANCES[RUNG.word - 1]!.at - 1).words).toEqual([]);
  });

  it('keeps the remembered talent point in the autosave', () => {
    const store = memory();
    const c = rememberedAt(100);
    saveCampaign(c, store);
    const back = loadCampaign(store)!;
    expect(back.hiillos.gift).toBe(1);
    expect(talentPoints(back.hiillos)).toBe(1);
  });

  it('is filled by going on, not by farming the first moon', () => {
    const lines = (act: number) => actPool(act).reduce((n, c) => n + (CHALLENGER_ORIGINS[c.id]?.length ?? 0), 0);
    const embers = (act: number) => HIILLOS_VERSES.filter((v) => v.act <= act).length;
    const at = (rung: number) => REMEMBRANCES[rung - 1]!.at;
    // Starting over at the first moon: every Act I challenger's lines, and the first ember (always the same one).
    expect(lines(1) + 1).toBeLessThan(at(RUNG.lesson));
    // All of Act I: its lines, its 6 beaten, its 3 embers. All of Acts I and II likewise.
    expect(lines(1) + actPool(1).length + embers(1)).toBeLessThan(at(RUNG.keepsake));
    expect(lines(1) + lines(2) + actPool(1).length + actPool(2).length + embers(2)).toBeLessThan(at(RUNG.songs));
  });

  it('only names cards that exist, and has a keepsake for every challenger', () => {
    for (const id of Object.values(KEEPSAKES)) expect(CARDS[id], id).toBeDefined();
    for (const c of CHALLENGERS) expect(KEEPSAKES[c.id], c.id).toBeDefined();
    // A frost keepsake would bite from the first moon, before the word Frost can be known.
    for (const id of Object.values(KEEPSAKES)) expect(cardById(id).tags, id).not.toContain('frost');
  });

  it("fits the lore book's Tally page (LoreScene drawTally, a 328-pixel panel)", () => {
    // The page's layout: it starts 26 below the panel's top (16), 394 wide; the close button is at 318.
    const font = new FontMetrics();
    const w = 600 - 206;
    const height = (text: string) => font.blockHeight(font.wrap(text, w).length);
    let y = 16 + 26 + 48;
    y += height('"Every verse you find, every foe you sing down, I cut a notch for it. When there are enough notches, I remember something for the next one who goes out."') + 10;
    for (const r of REMEMBRANCES) y += 11 + height(r.text) + 6;
    y += 4 + height('Turned off in the settings: new campaigns start with nothing remembered.');
    expect(y).toBeLessThanOrEqual(318);
  });
});
