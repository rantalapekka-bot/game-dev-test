/**
 * A readable random seed for a new campaign. This is the one place allowed to use Math.random:
 * everything after it is derived from the seed.
 */
const WORDS = ['kantele', 'sampo', 'aurora', 'hearth', 'ember', 'frost', 'birch', 'rune', 'swan', 'pike', 'elk', 'bear'];

export function randomSeed(): string {
  const w = WORDS[Math.floor(Math.random() * WORDS.length)];
  return `${w}-${Math.floor(Math.random() * 9000 + 1000)}`;
}
