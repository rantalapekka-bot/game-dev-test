import { FELL_WORDS } from '../data/cards';
import { FROST_STING } from '../systems/duel';

/**
 * What the words Hiillos knows mean for the duel, for the village and the workshop. The human, after the Act III
 * playtest of v0.10: in the village there was "no way to check which words I've unlocked", nor whether frost cards
 * would still hurt.
 */
export function frostNote(words: readonly string[]): string {
  const frost = FELL_WORDS[0]!;
  return words.includes(frost)
    ? `You know the word ${frost}: frost cards no longer bite Hiillos.`
    : `The frost bites the sun-born: each frost card Hiillos plays costs him ${FROST_STING} vitality, until you learn the word ${frost} on the fells.`;
}

/** The words known, two make a verse, and what Frost does. */
export function wordsTooltip(words: readonly string[]): string {
  const list = words.length ? `Words Hiillos knows (${words.length}): ${words.join(', ')}.` : 'Hiillos knows no words yet. Read runestones to learn them.';
  return `${list} Two words make a verse for his deck: the plans (P on the map) show which. ${frostNote(words)}`;
}
