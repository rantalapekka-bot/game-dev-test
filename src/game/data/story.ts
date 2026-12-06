import type { HeroMods } from '../systems/duel';
import type { Stock } from '../systems/journey';

/**
 * Who speaks a story box: a portrait and a name. The v0.7 playtest asked who knows the challengers are coming. The
 * human chose: Väinämöinen foretells them in the prologue (he knows because Väinölä stole the Sampo, which Act II
 * reveals), and a village elder reads each moon's omen in the bonfire and reacts to how the last moon went.
 */
export type Speaker = 'vainamoinen' | 'elder';

export const SPEAKERS: Record<Speaker, { name: string; face: 'vainamoinenFace' | 'elderFace' }> = {
  vainamoinen: { name: 'Väinämöinen', face: 'vainamoinenFace' },
  // The elder's name is the AI's draft.
  elder: { name: 'Old Hilja', face: 'elderFace' },
};

/** A page of told story: narration, then a quote set apart (speech, a verse, an origin), then a quieter note. */
export interface StoryPage {
  speaker?: Speaker;
  title?: string;
  text: string;
  quote?: string;
  note?: string;
}

/**
 * The prologue's end, after the bonfire is lit (the AI's draft). It answers the v0.7 playtest's questions: who knows
 * the challengers are coming (Väinämöinen, who knows more than he says), and who Hiillos is and why they fight (the
 * stranger the cold can't touch, repaying the village that took them in). It is midwinter, so the frost was already
 * deep when the sun failed to rise; the night just never lifts.
 */
export const PROLOGUE_END: readonly StoryPage[] = [
  {
    title: 'The Long Night',
    text: 'Väinölä huddles around its fire. It is midwinter, when the sun barely clears the forest at noon. Today it did not rise at all, and no moon has come up either.',
  },
  {
    speaker: 'vainamoinen',
    text: 'An old man comes in from the dark on skis, a kantele on his back. The village knows him before he speaks: Väinämöinen, the eternal singer.',
    quote: '"The sun and the moon have been taken, and the dark is full of things that have waited for this. When the moon should next be full, Pohjola will send a challenger to your singing stone, and another every moon after. Sing them down, or lose your fire."',
  },
  {
    speaker: 'vainamoinen',
    text: "He looks around the fire. Väinölä's heroes are gone, scattered into the dark, and no one steps forward. Then the stranger does: the one who walked in across the frozen lake tonight, with no coat, and did not shiver. They do not know their own name. The village has started calling them Hiillos, the embers, for the warmth that is always about them.",
    quote: '"The cold does not touch you," Väinämöinen says, and looks at them for a long time. "Then you will stand at the stone."',
    note: 'Hiillos nods. Väinölä took them in when they had nothing, and they will not leave it to the dark.',
  },
  {
    speaker: 'vainamoinen',
    text: 'Then he turns to you.',
    quote: '"And you will walk for them. A singer fights with what is brought home: wood and iron for the smith, and the old words, scattered over the land."',
    note: 'Before anyone can ask how he knows what Pohjola will do, his ski tracks are filling with snow.',
  },
  {
    speaker: 'elder',
    text: 'Old Hilja, who keeps the bonfire, puts a hand on your shoulder.',
    quote: '"I will read the fire each moon and tell you what is coming. Go out by day and come home by night. And look for the cairns out in the snow: their stones remember where each challenger came from, and to know where a thing comes from is power over it."',
  },
];

/** What the elder sees in the bonfire for each challenger (the AI's drafts). */
export const CHALLENGER_OMENS: Record<string, string> = {
  wolves: 'I hear howling in the fire. The Wolves of Pohjola are running south on the north wind.',
  pakkanen: 'The flames burn small and blue. Pakkanen, the Frost, is walking towards us over the lake.',
  'hiisi-elk': "The fire smells of rot and bog water. Hiisi's Elk is coming out of the forest.",
};

/** How the elder greets a new moon, after the last duel. */
export function elderGreeting(last: 'won' | 'lost' | undefined): string {
  if (last === 'won') return 'Hiillos came home from the singing stone on their own feet, and Väinölä sang half the night. Now Old Hilja reads the bonfire again.';
  if (last === 'lost') return 'Hiillos was carried home from the singing stone, and nobody sang. But the fire still burns, and Old Hilja reads it again.';
  return 'Old Hilja reads the bonfire.';
}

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

/**
 * Rewards were 1 to 2 items until the v0.7 playtest ("usually one item, meaning gathering anywhere else is usually
 * worth more"). A find is now worth a detour: about two gathers, often of two kinds.
 */
export const FINDS: readonly FindDef[] = [
  { id: 'sledge', text: 'A sledge, broken and half buried. Its load of dry logs is still good, and a strip of iron binds the runners.', gives: { wood: 4, iron: 1 } },
  { id: 'trap', text: 'A fish trap frozen into the bank, still full. Whoever set it never came back.', gives: { food: 4 } },
  { id: 'cache', text: "A smith's cache under a flat stone: lumps of bog iron wrapped in birch bark.", gives: { iron: 3 } },
  { id: 'hive', text: 'A hollow pine, humming in its sleep. You take some of the wild honey and thank the bees.', gives: { honey: 2 } },
  { id: 'stone', text: "A hearthstone, still warm from someone's fire. You hold it close, and the cold lets go of you.", warmth: 100 },
  { id: 'tracks', text: 'Old ski tracks lead off into the dark and end. You find a dropped bundle: kindling, and smoked fish.', gives: { wood: 2, food: 2 } },
  { id: 'offering', text: 'A birch-bark box left as an offering, with dried fish and a honeycomb inside. The spirits will not mind sharing.', gives: { food: 2, honey: 1 } },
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

/** What Väinämöinen tells at the end of Act I, in the visit and in the lore book's tale. */
const VIPUNEN_WORD =
  '"Pohjola will send stronger ones. The oldest words were never carved on any stone. Antero Vipunen swallowed them long ago, and sleeps with them under the earth. Wake him, and make him sing."';

/**
 * The tale so far, as the lore book keeps it (the human, planning the village hub: "the story as it unfolds related to
 * where sun and moon have gone"). Each chapter is written into the book the first time it is told in a campaign, and
 * stays there. Act II and III add chapters.
 */
export interface TaleChapter {
  id: string;
  title: string;
  pages: readonly StoryPage[];
}

export const TALE: readonly TaleChapter[] = [
  { id: 'long-night', title: 'The Long Night', pages: PROLOGUE_END },
  {
    id: 'vipunen',
    title: 'Word of Vipunen',
    pages: [
      {
        speaker: 'vainamoinen',
        text: 'When three moons had passed in the dark, Väinämöinen came back to Väinölä on his skis, sat down by the fire, and listened to the tale of the three challengers.',
        quote: VIPUNEN_WORD,
        note: 'Before anyone could ask why he would not go himself, his tracks were already filling with snow.',
      },
    ],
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
    'Väinämöinen comes in from the dark on skis, as he did on the first night. This time he sits down by the fire.',
    `${tally} He listens to the tale of the three moons without a word. ${look}`,
    `"The near lands have given what they have," he says at last. ${VIPUNEN_WORD}`,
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
