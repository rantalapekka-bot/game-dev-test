import { describe, expect, it } from 'vitest';
import { LEGENDARY_WORDS } from '../src/game/data/cards';
import { endingOfSong, endingOfSteel, ilmarinenConfession, LEGENDS, SAMPO_SHARDS, THE_SHORE, TRAVEL_TO_FELLS, TRAVEL_TO_RIVER } from '../src/game/data/saga';
import { CHALLENGER_OMENS, CHALLENGER_ORIGINS, EAST_FINDS, FELL_FINDS, FINDS, fireSpeaks, HIILLOS_VERSES, TALE } from '../src/game/data/story';
import { CHALLENGER_TALK } from '../src/game/data/talk';

/** v0.9's texts (data/saga.ts): Act III, the finale and the legendary words. */
describe('the saga of Act III', () => {
  const act3 = ['kullervo', 'otso', 'hornet', 'markahattu', 'pohjola-master', 'kivutar', 'louhi'];

  it('gives every Act III challenger and Louhi an omen, three origin lines and words', () => {
    for (const id of act3) {
      expect(CHALLENGER_OMENS[id], id).toBeTruthy();
      expect(CHALLENGER_ORIGINS[id], id).toHaveLength(3);
      expect(CHALLENGER_TALK[id]?.before, id).toBeTruthy();
    }
    // Kullervo lays down his sword, and Louhi is bound by the song.
    expect(CHALLENGER_TALK.kullervo!.sung).toContain('put down');
    expect(CHALLENGER_TALK.louhi!.sung).toBeTruthy();
  });

  it("adds one verse of Hiillos's origin for each moon of Act III, with modest bonuses", () => {
    const three = HIILLOS_VERSES.filter((v) => v.act === 3);
    expect(three).toHaveLength(3);
    expect(HIILLOS_VERSES).toHaveLength(9);
    expect(new Set(HIILLOS_VERSES.map((v) => v.id)).size).toBe(9);
    for (const v of three) expect((v.vitality ? 1 : 0) + Object.keys(v.mods ?? {}).length).toBe(1);
  });

  it('varies the confession by the pieces of the lid found', () => {
    expect(ilmarinenConfession(3, 3).join(' ')).toContain('sing it true');
    expect(ilmarinenConfession(1, 2).join(' ')).toContain('Two of three');
    expect(ilmarinenConfession(0, 1).join(' ')).toContain('piece of the lid in');
    expect(ilmarinenConfession(0, 0).join(' ')).toContain('old way');
  });

  it("calls the Sampo's pieces on the fells pieces of the kirjokansi (its lid), never shards", () => {
    // The human's call (2026-12-07): Louhi carried the lid home to Pohjola (runo 43).
    const texts = [...SAMPO_SHARDS.flatMap((p) => [p.title ?? '', p.text, p.quote ?? '', p.note ?? '']), ...[0, 1, 2, 3].flatMap((n) => ilmarinenConfession(1, n)), ...endingOfSong(9), ...THE_SHORE.map((p) => p.text)];
    for (const s of texts) expect(s, s).not.toMatch(/shard/i);
    for (const p of SAMPO_SHARDS) expect(p.title).toMatch(/kirjokansi/); // the human: "piece of kirjokansi"
  });

  it('ends both ways in the Sun Shared, and only the whole origin remembers his name', () => {
    for (const end of [endingOfSteel, endingOfSong]) {
      expect(end(0).join(' ')).toContain('midnight sun');
      expect(end(0).join(' ')).toContain('kaamos');
      expect(end(8).join(' ')).not.toContain('his mother, the Sun');
      expect(end(9).join(' ')).toContain('his mother, the Sun');
      // The human named him: Päivän poika, the Sun's son (runo 48), said once and only with all nine embers.
      expect(end(8).join(' ')).not.toContain('Päivän poika');
      expect(end(9).join(' ').split('Päivän poika')).toHaveLength(2);
    }
    expect(endingOfSong(0).join(' ')).toContain('agreed');
    // The lore book keeps the endings without the ninth ember's line, so the name stays out of it.
    expect(TALE.flatMap((t) => t.pages).some((p) => `${p.text} ${p.quote ?? ''} ${p.note ?? ''}`.includes('Päivän poika'))).toBe(false);
  });

  it('has finds of the fells, worth about what the other lands give', () => {
    expect(FELL_FINDS.length).toBeGreaterThanOrEqual(EAST_FINDS.length);
    expect(new Set([...FINDS, ...EAST_FINDS, ...FELL_FINDS].map((f) => f.id)).size).toBe(FINDS.length + EAST_FINDS.length + FELL_FINDS.length);
    for (const f of FELL_FINDS) {
      const items = Object.values(f.gives ?? {}).reduce((a, b) => a + b, 0);
      expect(items > 0 || (f.warmth ?? 0) > 0, f.id).toBe(true);
      expect(items, f.id).toBeLessThanOrEqual(5);
      // No bog on the fells, so no iron.
      expect(f.gives?.iron ?? 0, f.id).toBe(0);
    }
    expect(FELL_FINDS.some((f) => (f.gives?.copper ?? 0) > 0)).toBe(true);
  });

  it('leads north at the end of Act II', () => {
    expect(fireSpeaks(2, true).at(-1)).toContain('north');
  });

  it('keeps every chapter of the tale once, with pages', () => {
    const ids = TALE.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['travel-river', 'travel-fells', 'old-forge', 'confession', 'shore', 'ending-steel', 'ending-song']) expect(ids).toContain(id);
    for (const t of TALE) expect(t.pages.length, t.id).toBeGreaterThan(0);
  });

  it('has a legend for each legendary word, naming the verse it upgrades', () => {
    for (const w of LEGENDARY_WORDS) {
      expect(LEGENDS[w]?.quote, w).toBeTruthy();
      expect(LEGENDS[w]?.upgrades, w).toMatch(/becomes legendary/);
    }
  });

  it('reads cleanly: no leftover stubs, and only characters the font has', () => {
    const pages = [...TRAVEL_TO_RIVER, ...TRAVEL_TO_FELLS, ...SAMPO_SHARDS, ...THE_SHORE, ...TALE.flatMap((t) => t.pages)];
    const texts = [
      ...pages.flatMap((p) => [p.text, p.quote ?? '', p.note ?? '']),
      ...ilmarinenConfession(2, 1),
      ...endingOfSteel(9),
      ...endingOfSong(9),
      ...Object.values(LEGENDS).flatMap((l) => [l.title, l.text, l.quote ?? '']),
      ...act3.flatMap((id) => [CHALLENGER_OMENS[id]!, ...CHALLENGER_ORIGINS[id]!, ...Object.values(CHALLENGER_TALK[id]!)]),
      ...HIILLOS_VERSES.flatMap((v) => [...v.lines, v.bonus]),
      ...FELL_FINDS.map((f) => f.text),
    ];
    for (const s of texts) {
      expect(s).not.toMatch(/undefined|\$\{|\(\d+ (won|embers)/);
      expect(s, s).toMatch(/^[A-Za-z0-9 .,;:!?'"()+\-\näöÄÖ]*$/);
    }
  });
});
