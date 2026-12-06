import type { StoryPage } from './story';

/**
 * The texts of v0.9 (docs/design/act3.md): the travels between the acts' lands, Act III's quests and sites, and the
 * finale at the Sampo shore. All AI drafts for the human to review. The names here are what the code uses; the texts
 * can change freely.
 */

/** After Act I's visit: the apprentice and Hiillos travel to Act II's camp by Tuonela's black river. */
export const TRAVEL_TO_RIVER: readonly StoryPage[] = [{ title: 'To the black river', text: 'You set out for the river.' }];

/** After Act II's visit: north to the Fells of Pohjola, where the copper mountain stands on the horizon. */
export const TRAVEL_TO_FELLS: readonly StoryPage[] = [{ title: 'To the Fells of Pohjola', text: 'You set out for the fells.' }];

/**
 * Ilmarinen's forge on the fells, Act III's quest: he is forging Louhi's chain and needs copper ore. `first` when found,
 * `waiting` on later visits without enough ore, `done` when 4 copper ore are given: he teaches the word Copper.
 */
export const ILMARINEN_FORGE: { first: StoryPage; waiting: StoryPage; done: StoryPage } = {
  first: { title: "Ilmarinen's forge", text: 'The smith needs copper ore: bring him 4.' },
  waiting: { title: "Ilmarinen's forge", text: 'The smith still needs copper ore.' },
  done: { title: "Ilmarinen's forge", text: 'The smith teaches you the word Copper.' },
};

/** Ukko's offering stone: 1 honey offered gives the word Storm (`done`); without honey, `noHoney`. */
export const UKKO_STONE: { noHoney: StoryPage; done: StoryPage } = {
  noHoney: { title: "Ukko's stone", text: 'Ukko takes honey.' },
  done: { title: "Ukko's stone", text: 'Thunder answers: you learn the word Storm.' },
};

/** The three shards of the Sampo, one found each moon of Act III (in order). */
export const SAMPO_SHARDS: readonly [StoryPage, StoryPage, StoryPage] = [
  { title: 'A shard of the Sampo', text: 'The first shard.' },
  { title: 'A shard of the Sampo', text: 'The second shard.' },
  { title: 'A shard of the Sampo', text: 'The third shard.' },
];

/** The old forge where the Sampo was made: the third fragment of the Origin of the Long Night. */
export const OLD_FORGE: StoryPage = { title: 'The old forge', text: 'The third fragment of the Origin of the Long Night.' };

/** Act III ends: Ilmarinen's confession, the second fragment of the Origin of the Long Night (paragraphs, as visits are). */
export function ilmarinenConfession(wins: number, shards: number): string[] {
  return [`Ilmarinen comes to the fire (${wins} won, ${shards} shards).`];
}

/** The Last Night, shown as the village opens for the last time: no journey, only what is in the storehouse. */
export const LAST_NIGHT: StoryPage = { title: 'The Last Night', text: 'One night left before the shore.' };

/** Before Louhi's duel: the apprentice and Hiillos on the ice among the wreck of the Sampo. */
export const THE_SHORE: readonly StoryPage[] = [{ title: 'The Sampo shore', text: 'Louhi waits on the ice.' }];

/** The endings (paragraphs). Both end in Hiillos's fate D, the Sun Shared (the human's choice); `embers` is how many
 * verses of his own origin were found (all 9 adds his name). */
export function endingOfSteel(embers: number): string[] {
  return [`The ending of steel (${embers} embers).`];
}
export function endingOfSong(embers: number): string[] {
  return [`The ending of song (${embers} embers).`];
}
