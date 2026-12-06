import type { HeroMods } from '../systems/duel';
import type { Stock } from '../systems/journey';

/**
 * Story content found on the map: small finds, and the verses of Hiillos's own origin.
 * **All texts here are the AI's drafts** for the human (the creative lead) to rewrite or reject.
 */

/** A small find: a few lines of the land's story, and a little something. */
export interface FindDef {
  id: string;
  text: string;
  /** Goes into the pack (as much as fits). */
  gives?: Partial<Stock>;
  /** Warmth back (up to the current max). */
  warmth?: number;
}

export const FINDS: readonly FindDef[] = [
  { id: 'sledge', text: 'A sledge, broken and half buried. Its load of dry logs is still good.', gives: { wood: 2 } },
  { id: 'trap', text: 'A fish trap frozen into the bank, two fish still in it. Whoever set it never came back.', gives: { food: 2 } },
  { id: 'cache', text: "A smith's cache under a flat stone: a lump of bog iron wrapped in birch bark.", gives: { iron: 1 } },
  { id: 'hive', text: 'A hollow pine, humming in its sleep. You take a little of the wild honey and thank the bees.', gives: { honey: 1 } },
  { id: 'stone', text: "A hearthstone, still warm from someone's fire. You hold it close until it cools.", warmth: 25 },
  { id: 'tracks', text: "Old ski tracks lead off into the dark and end. You find a dropped mitten, and a bundle of kindling.", gives: { wood: 1 } },
  { id: 'offering', text: 'A birch-bark box left as an offering, with dried fish inside. The spirits will not mind sharing.', gives: { food: 1 } },
];

/**
 * One verse of Hiillos's origin, found at an ember site (one each moon). Act I hints that Hiillos fell as a spark that
 * something in the dark let slip; later acts will say more. plot.md has the answer (the sun's last ember), which the
 * game now leaves to be found.
 */
export interface OriginVerse {
  id: string;
  lines: string[];
  /** What it gives Hiillos for good, in words for the player. */
  bonus: string;
  vitality?: number;
  mods?: Partial<HeroMods>;
}

export const HIILLOS_VERSES: readonly OriginVerse[] = [
  {
    id: 'fall',
    lines: ['Before the night, a spark was falling,', 'fell from high and fell in silence;', 'where it struck, the snow was melting', 'as if spring had touched one hollow.'],
    bonus: 'Hiillos remembers the warmth: +5 vitality for good.',
    vitality: 5,
  },
  {
    id: 'stranger',
    lines: ['From the hollow rose a stranger,', 'with no name and with no mother,', 'walked the shore towards Väinölä,', 'leaving thawed prints on the ice-crust.'],
    bonus: 'Hiillos remembers the walk: +1 breath in the first round of every duel.',
    mods: { firstBreath: 1 },
  },
  {
    id: 'dropped',
    lines: ['Something stolen, something carried', 'north across the sky in talons;', 'and the dark that took the daylight', 'let one ember slip its grasp.'],
    bonus: 'Hiillos remembers the fall: +1 damage on every Strike.',
    mods: { strikeBonus: 1 },
  },
];

/**
 * Act I ends: Väinämöinen visits the village (plot.md: a guaranteed story visit). He sees that the nearby lands won't
 * be enough and tells of Antero Vipunen. Returns the paragraphs, varied a little by how the act went.
 */
export function vainamoinenVisit(wins: number, verses: number): string[] {
  const tally = [
    'Three challengers came, and none was beaten. Väinölä is still standing, but only just.',
    'Three challengers came, and one went home beaten.',
    'Three challengers came, and two went home beaten.',
    'Three challengers came, and all three went home beaten.',
  ][Math.max(0, Math.min(3, wins))]!;
  const look =
    verses > 0
      ? 'He looks at Hiillos for a long time, longer still at the glow in their hands, and says nothing about it.'
      : 'He looks at Hiillos for a long time, as if trying to remember where he has seen that face before.';
  return [
    'An old man comes in from the dark on skis, a kantele on his back. The village knows him before he speaks: Väinämöinen, the eternal singer.',
    `${tally} He listens to the tale of the three moons without a word. ${look}`,
    '"The near lands have given what they have," he says at last. "Pohjola will send stronger ones. The oldest words were never carved on any stone. Antero Vipunen swallowed them long ago, and sleeps with them under the earth. Wake him, and make him sing."',
    'Before anyone can ask why he will not go himself, his tracks are already filling with snow.',
  ];
}

/**
 * The challengers' origins, a line per cairn (the AI's drafts). Knowing an origin is power over it: each fragment found
 * makes the Song of Origin stronger against that challenger. Pakkanen's and the elk's follow the Kalevala's own tellings
 * (the Frost as Puhuri's son, born in a willow thicket; Hiisi building the elk from rotten wood, runo 13).
 */
export const CHALLENGER_ORIGINS: Record<string, [string, string, string]> = {
  wolves: [
    'The first wolf was shaped from the north wind\'s howl, out on the bare fells where nothing grows.',
    'Louhi fed the pack on frozen moonlight, and taught them the way south by the cold stars.',
    'Every wolf of Pohjola remembers it was once only wind. Sing them that, and the pack falters.',
  ],
  pakkanen: [
    'The Frost was born in a willow thicket, on a bed of hoarfrost: Puhuri\'s son, the north wind\'s child.',
    'A wicked crone rocked him in an icy cradle, and he grew without a name, biting at the reeds.',
    'Each winter he forgets his birth and grows proud. Name it, and he remembers how small he was.',
  ],
  'hiisi-elk': [
    'Hiisi built the elk from rotten wood: its head a stump, its antlers a willow\'s crooked branches.',
    'Its legs were fence stakes from the bog, its veins dry reeds, its eyes two seeds of the water lily.',
    'Its hide was pine bark, its flesh soft rot. Say what it is made of, and it remembers it is only wood.',
  ],
};
