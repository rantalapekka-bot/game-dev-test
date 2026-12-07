import type { HeroMods } from '../systems/duel';
import type { Stock } from '../systems/journey';
import { CONFESSION_PAGES, endingOfSong, endingOfSteel, OLD_FORGE, THE_SHORE, TRAVEL_TO_FELLS, TRAVEL_TO_RIVER } from './saga';

/**
 * Who speaks a story box: a portrait and a name. The v0.7 playtest asked who knows the challengers are coming. The
 * human chose: Väinämöinen foretells them in the prologue (he knows because Väinölä stole the Sampo, which Act II
 * reveals), and a village elder reads each moon's omen in the bonfire and reacts to how the last moon went.
 */
export type Speaker = 'vainamoinen' | 'ilmarinen' | 'elder' | 'child' | 'hunter' | 'fisher';

/** The face is a key in assets.ts IMAGES (`ilmarinenFace` is v0.9's, added with Act III's art). */
type Face = 'vainamoinenFace' | 'ilmarinenFace' | 'elderFace' | 'childFace' | 'cavemanFace' | 'oldManFace';

export const SPEAKERS: Record<Speaker, { name: string; face: Face; label?: string }> = {
  vainamoinen: { name: 'Väinämöinen', face: 'vainamoinenFace' },
  // Act III: the smith at his forge on the fells, and his confession at the act's end (data/saga.ts).
  ilmarinen: { name: 'Ilmarinen', face: 'ilmarinenFace' },
  // The elder's name is the AI's draft.
  elder: { name: 'Old Hilja', face: 'elderFace' },
  // Väinölä's villagers (data/talk.ts), named by what they do: the AI's draft.
  child: { name: 'A child', face: 'childFace', label: 'Child' },
  hunter: { name: 'The hunter', face: 'cavemanFace', label: 'Hunter' },
  fisher: { name: 'The old fisher', face: 'oldManFace', label: 'Fisher' },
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
 * the challengers are coming (Väinämöinen, who knows more than he says), and who Hiillos is and why he fights (the
 * stranger the cold can't touch, repaying the village that took him in). It is midwinter, so the frost was already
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
    text: "He looks around the fire. Väinölä's heroes are gone, scattered into the dark, and no one steps forward. Then the stranger does: the one who walked in across the frozen lake tonight, with no coat, and did not shiver. He does not know his own name. The village has started calling him Hiillos, the embers, for the warmth that is always about him.",
    quote: '"The cold does not touch you," Väinämöinen says, and looks at him for a long time. "Then you will stand at the stone."',
    note: 'Hiillos nods. Väinölä took him in when he had nothing, and he will not leave it to the dark.',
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
  'pike-mother': 'The fire hisses as if water were thrown on it. Something old is coming up through the lake ice: the mother of the great pike.',
  serpent: "A green flame coils around the logs. Syöjätär's Serpent is crawling out of the bog towards us.",
  hounds: "I hear baying in the fire, far off and coming closer. Hiisi has let his hounds off the leash.",
  joukahainen: 'The fire crackles like a voice that will not stop talking. Joukahainen is coming, the young singer who once dared Väinämöinen.',
  fevers: 'The flames burn hot and sick, and I count nine sparks. Loviatar has sent her fevers.',
  'iku-turso': 'The fire smells of salt, and it rises higher every time I look. Iku-Turso has broken its oath and come up from the sea.',
  kalma: 'The smoke smells of the grave. Kalma is walking out of the burial ground.',
  swan: 'There is a song in the fire, slow and black. The Swan of Tuonela has come up the river of the dead.',
  tytti: "I see a boat in the embers, and a small woman at the oar. Tuoni's daughter has come to ferry someone across.",
  // Act III, the Fells of Pohjola (docs/design/act3.md §4), and Louhi at the shore. The AI's drafts.
  kullervo: 'The fire spits and will not burn straight, and I see a sword in it, with a broken knife beside it. Kullervo is walking south over the fells. Nobody sent him.',
  // Hunters did not say the bear's name aloud (runo 46): he is the honey-paw, the forest's apple.
  otso: 'The fire smells of honey and wet fur, and something huge turns over in its sleep among the coals. The honey-paw is awake, the one we do not name aloud: Otso is coming down from the fells.',
  hornet: "A spark flies out of the fire and buzzes like a living thing, and it stings my hand. Hiisi's hornet is coming, the one that poisoned the first iron.",
  markahattu: 'The fire hisses and steams as if a wet hat were thrown on it, and I cannot see what comes after. Märkähattu, the blind herdsman, is coming. He keeps his grudges a long time.',
  'pohjola-master': 'The flames stand up straight like a row of spears, and every one turns my stick aside. The Master of Pohjola himself is coming to the stone.',
  kivutar: 'The coals glow like a copper cauldron, and the smoke makes my old bones ache. Kivutar, the maiden of pains, is coming down from Kipuvuori.',
  louhi: 'The fire burns low and grey, and a shadow with wings spreads over it from edge to edge. There is no one left for her to send. Louhi is coming herself.',
};

/** How the elder greets a new moon, after the last duel. */
export function elderGreeting(last: 'won' | 'lost' | undefined): string {
  if (last === 'won') return 'Hiillos came home from the singing stone on his own feet, and Väinölä sang half the night. Now Old Hilja reads the bonfire again.';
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
 * Finds in the land east of the old dark, which opens as challengers are beaten: the way to Tuonela, the land of the
 * dead (the human's v0.8 storytelling: story in the land, about Tuoni's river and the dead). Worth what FINDS are.
 */
export const EAST_FINDS: readonly FindDef[] = [
  { id: 'grave-boat', text: 'A little boat of birch bark, frozen into the reeds: the kind the old folk sent the dead off in. It still holds smoked fish for the journey.', gives: { food: 3 } },
  { id: 'stepping-stones', text: 'Black stones laid across the bog, a path for feet that weigh nothing. Under the last one lies an axe-head and a lump of bog iron.', gives: { iron: 2, wood: 1 } },
  { id: 'karsikko', text: 'A pine with marks cut into its bark, one under the other, one for each of the dead of a house that is gone. The newest is not finished. Dry branches lie at its foot.', gives: { wood: 3, food: 1 } },
  { id: 'mourners', text: "The ashes of a mourners' fire, and a dish of honey left for someone who is not coming back. You take a little, and say their name for them, whoever they were.", gives: { honey: 2 } },
  { id: 'feather', text: 'A black feather as long as your arm lies across the snow, warm as a hand. The swan of Tuonela passed this way, singing.', warmth: 100 },
  { id: 'river-sound', text: "Under the ice you hear a river that isn't on any map, running east. Someone left a net here and ran. It is full.", gives: { food: 2, iron: 1 } },
];

/**
 * Finds on the Fells of Pohjola (Act III, act3.md §2): Louhi's land, the copper mountain, the bright mill's years,
 * Lapland's sorcerers, the bear's lands and the northern lights. Worth what FINDS are, but in what the fells lack:
 * wood is scarce up here, there is no bog iron, and copper ore is new.
 */
export const FELL_FINDS: readonly FindDef[] = [
  // Runo 47: the copper mountain where Louhi hides the sun and the moon; Ilmarinen's lid of many colours was copper too
  // (runo 10). The miners are the AI's invention.
  { id: 'old-mine', text: 'A hollow cut into the fell side and left in a hurry: a hammer worn to a stub, and green copper ore broken out and stacked. Far to the north the copper mountain rings once in the wind, and you leave quickly too.', gives: { copper: 3 } },
  // Pohjola's border (runos 7, 18 and 26: the long road north to Louhi's yard). The boundary stone is the AI's draft.
  { id: 'boundary-stone', text: "A boundary stone of Pohjola, carved with an old woman's gap-toothed face. Travellers left dry birch and a copper ring at its foot, so the Mistress would let them pass. You leave the ring and take the wood, and ask her pardon.", gives: { wood: 3 } },
  // Runo 10: the Sampo ground a binful for eating, a binful for selling and a binful for keeping, and Pohjola grew rich.
  // Runo 43: Louhi carried home its lid of many colours. An aitta is a storehouse on one post, out of the mice's reach.
  { id: 'aitta', text: "A storehouse on one post stands in a valley: Pohjola's, from the years when the bright mill ground for the north. On its door someone has drawn the mill's lid in charcoal, again and again. The bins are nearly empty, but not quite.", gives: { food: 3, honey: 1 } },
  // Runo 12: Lemminkäinen sings Pohjola's sorcerers and singers out of the house; Lapland's were the strongest in the
  // old songs (Joukahainen is "the lean lad of Lapland", runo 3). The blue fire is the AI's draft.
  { id: 'sorcerers-ring', text: "A ring of stones on a bare top, and in it the ashes of a fire that burned blue. Lapland's sorcerers sang the wind still here, and the snow inside the ring has not blown away since. They left smoked reindeer and a bundle of dry kindling.", gives: { food: 2, wood: 2 } },
  // Runo 46: the bear feast. The bear's skull is hung high in a pine, so that he can find his way back to the sky.
  { id: 'bear-pine', text: "A bear's skull hangs high in an old pine, the way the hunters hang them, so the honey-paw can find his way home to the sky. Someone smeared honey on the bark for him. He has left you a little.", gives: { honey: 2 } },
  // Folk belief, not the Kalevala: the northern lights (revontulet, "fox fires") are a fox's tail brushing the snow.
  { id: 'fox-fires', text: 'A fox runs over the fell ahead of you, and where its tail brushes the snow, sparks fly up into the sky and hang there, green and red: the northern lights. Where it ran, the snow is warm.', warmth: 100 },
];

/**
 * One verse of Hiillos's origin, found at an ember site (one each moon). Act I hints that Hiillos fell as a spark that
 * something in the dark let slip; later acts will say more. plot.md has the answer (the sun's last ember), which the
 * game now leaves to be found.
 */
export interface OriginVerse {
  id: string;
  /** The act whose embers hold it (found in order, one a moon). */
  act: number;
  lines: string[];
  /** What it gives Hiillos for good, in words for the player. */
  bonus: string;
  vitality?: number;
  mods?: Partial<HeroMods>;
}

export const HIILLOS_VERSES: readonly OriginVerse[] = [
  {
    id: 'fall',
    act: 1,
    lines: ['Before the night, a spark was falling,', 'fell from high and fell in silence;', 'where it struck, the snow was melting', 'as if spring had touched one hollow.'],
    bonus: 'Hiillos remembers the warmth: +5 vitality for good.',
    vitality: 5,
  },
  {
    id: 'stranger',
    act: 1,
    lines: ['From the hollow rose a stranger,', 'with no name and with no mother,', 'walked the shore towards Väinölä,', 'leaving thawed prints on the ice-crust.'],
    bonus: 'Hiillos remembers the walk: +1 breath in the first round of every duel.',
    mods: { firstBreath: 1 },
  },
  {
    id: 'dropped',
    act: 1,
    lines: ['Something stolen, something carried', 'north across the sky in talons;', 'and the dark that took the daylight', 'let one ember slip its grasp.'],
    bonus: 'Hiillos remembers the fall: +1 damage on every Strike.',
    mods: { strikeBonus: 1 },
  },
  // Act II's (the AI's drafts): the ember drifted over Tuoni's river, was carried in an eagle's talons (Louhi flies as an
  // eagle in the Kalevala), and once had a mother and a name, and climbed the sky every noon.
  {
    id: 'river',
    act: 2,
    lines: ["Over Tuoni's river drifting", 'went the ember, never sinking;', 'the black swan turned its head to watch it,', 'and the dead along the shore grew warmer.'],
    bonus: 'Hiillos remembers the river: +5 vitality for good.',
    vitality: 5,
  },
  {
    id: 'talons',
    act: 2,
    lines: ['In the talons of an eagle,', 'iron-feathered, from the northland,', 'rode the light of all the summers,', "and the eagle's mistress laughing."],
    bonus: 'Hiillos remembers the talons, and holds on: healing cards heal 2 more.',
    mods: { healBonus: 2 },
  },
  {
    id: 'name',
    act: 2,
    lines: ['Once the ember had a mother,', 'once the ember had a name;', 'every noon it climbed the sky-arch,', 'every evening it came home.'],
    bonus: 'Hiillos almost remembers his name: the Song of Origin deals 2 more per fragment.',
    mods: { originBonus: 2 },
  },
  // Act III's (the AI's drafts): the sun locked in the copper mountain (runo 47), Hiillos's mother the Sun (plot.md:
  // born of her last ember), and her still calling him home. The ninth leads into the endings, where he remembers his
  // name (saga.ts `remembers`). The human asked for new kinds of bonus here rather than Acts I-II's repeated
  // +vitality, +Strike and +Song of Origin (2026-12-07). Each follows its verse: the mountain holds what it locks in,
  // the child runs ahead of the dawn, and the ember answers when it is called. Numbers are AI drafts (duel.ts HeroMods).
  {
    id: 'mountain',
    act: 3,
    lines: ['Far north stands a copper mountain,', 'nine locks on it, nine bolts on it;', 'in the stone the sun lies sleeping,', 'and the moon lies there beside her.'],
    bonus: 'Hiillos remembers the mountain that holds what it keeps: up to 4 of his block lasts into his next round.',
    mods: { keepBlock: 4 },
  },
  {
    id: 'mother',
    act: 3,
    lines: ['Every dawn beyond the forest', 'rose a mother, gold and quiet,', 'and her child ran on before her', 'down the fells to wake the birches.'],
    bonus: 'Hiillos remembers running ahead of the dawn: the first verse he sings in each duel costs no breath.',
    mods: { freeVerses: 1 },
  },
  {
    id: 'calling',
    act: 3,
    lines: ['Still the mother calls the ember', 'through the rock and through the winter,', 'calls him by the name she gave him;', 'and the ember, hearing, answers.'],
    bonus: 'Hiillos hears his name called, and answers: once a duel, when he falls to half vitality, he heals 4.',
    mods: { answerHeal: 4 },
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

/**
 * Act II: inside Antero Vipunen (plot.md, beat 6). He gives the oldest words, and the first fragment of the Origin of
 * the Long Night, which is not what Väinölä has been telling everyone. The AI's draft.
 */
/**
 * Vipunen found asleep: he can't be woken by calling. The human's quest after the eighth playtest: forge an iron staff
 * at the smithy and bring it within the act. In the Kalevala (runo 17), Väinämöinen wakes him by thrusting an iron
 * staff into his mouth. The AI's draft.
 */
export const VIPUNEN_ASLEEP: StoryPage = {
  title: "Vipunen's Barrow",
  text: 'The barrow is a hill with a mouth, and the mouth is shut. Trees grow on Antero Vipunen, and their roots go down into him. You call his name until your voice gives out. He sleeps on, too deep to hear a living voice.',
  quote: "In the old songs, Väinämöinen woke him with iron: a staff driven in between the giant's teeth.",
  note: 'The smithy in Väinölä can forge an iron staff (3 iron, 2 wood). Bring it here before the sixth moon ends. The barrow will be somewhere in the dark each moon.',
};

export const VIPUNEN_BELLY: readonly StoryPage[] = [
  {
    title: "In Vipunen's Belly",
    text: "You find the barrow again, and drive the smith's iron staff in between the giant's teeth. Antero Vipunen wakes with a roar, and swallows you whole.",
    quote: '"Who is singing in my belly?" the giant rumbles all around you. "The oldest words? Take them, and let me sleep: the word of the Deep, which was before the sea, and the word of the Bear, which was before the forest."',
    note: 'You learned the words Deep and Bear. The verses they make are on the plans (P).',
  },
  {
    title: 'The Origin of the Long Night',
    text: 'You stay, and keep asking, until he sings one more song, slowly, half asleep.',
    quote: '"Every thing has an origin, little singer, even the dark. The sun and the moon did not set. They were taken, as payment, by the Mistress of Pohjola, for something stolen from her. Ask the ones who rowed south..."',
    note: 'He is asleep before the song ends, and spits you out into the snow. This is the first fragment of the Origin of the Long Night.',
  },
];

/** Act II ends: the bonfire shows Old Hilja the Sampo breaking (the AI's draft). Kept in the lore book as told. */
const SAMPO_VISION =
  '"I see a boat," Old Hilja says slowly. "Three men rowing south, fast, with something bright in the stern: a mill with a lid of many colours. A storm, and a great bird over the sea, and the bright thing breaking."';
const SAMPO_TURN = '"Those were our men in that boat," she says at last. "Väinämöinen was at the oar." Nobody at the fire says anything for a long time.';
/** Act II's visit leads north (v0.9): the bright mill was made in Pohjola (runo 10), so the rest of the answer is there. */
const SAMPO_NORTH =
  'In the morning Old Hilja is still sitting by the fire. "The bright mill was made in the north," she says, "and broken by the south. If you want the rest of it, go and ask the north." Hiillos is already looking that way, towards the fells, as if something there had called him.';

/** Hiillos falls, and the campaign ends (the human's call: a lost duel ends the run). The AI's draft. */
export function fireGoesOut(challenger: string, moon: number): string[] {
  const held = moon <= 1 ? 'Väinölä held for one moon.' : `Väinölä held for ${moon} moons.`;
  return [
    `${challenger} stands at the singing stone, and Hiillos does not get up. ${held}`,
    'They carry Hiillos home through the snow. The cold, which never touched him before, has found him at last.',
    '"The fire is going out," Old Hilja says, and does not try to save it. "It will be lit again, by someone. Remember what you learned out there. The land remembers too."',
  ];
}

export function fireSpeaks(wins: number, heardVipunen: boolean): string[] {
  const tally = [
    'Three challengers came up the river of the dead, and none was beaten.',
    'Three challengers came up the river of the dead, and one went home beaten.',
    'Three challengers came up the river of the dead, and two went home beaten.',
    'Three challengers came up the river of the dead, and all three went home beaten.',
  ][Math.max(0, Math.min(3, wins))]!;
  const vipunen = heardVipunen
    ? 'You think of what Vipunen sang in the dark: the sun and the moon were taken as payment, for something stolen. Ask the ones who rowed south.'
    : 'Nobody has asked Vipunen yet what the dark is made of. Maybe nobody wants to.';
  return [
    `Six moons have passed in the dark. ${tally} That night the bonfire burns strangely: green at the roots, and loud, as if it had something to say.`,
    SAMPO_VISION,
    vipunen,
    SAMPO_TURN,
    SAMPO_NORTH,
  ];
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
  { id: 'travel-river', title: 'To the Black River', pages: TRAVEL_TO_RIVER },
  { id: 'belly', title: "Vipunen's Belly", pages: VIPUNEN_BELLY },
  {
    id: 'sampo',
    title: 'The Bright Mill',
    pages: [
      {
        speaker: 'elder',
        text: 'When six moons had passed in the dark, the bonfire burned green at the roots, and Old Hilja read in it what nobody had asked her to.',
        quote: SAMPO_VISION,
        note: SAMPO_TURN,
      },
    ],
  },
  // v0.9: Act III and the finale (data/saga.ts). The endings are kept without the ninth ember's line, which belongs to
  // the campaign that found it.
  { id: 'travel-fells', title: 'North to the Fells', pages: TRAVEL_TO_FELLS },
  { id: 'old-forge', title: "Louhi's Vow", pages: [OLD_FORGE] },
  { id: 'confession', title: "Ilmarinen's Confession", pages: CONFESSION_PAGES },
  { id: 'shore', title: 'The Sampo Shore', pages: THE_SHORE },
  { id: 'ending-steel', title: 'The Ending of Steel', pages: endingOfSteel(0).map((text) => ({ text })) },
  { id: 'ending-song', title: 'The Ending of Song', pages: endingOfSong(0).map((text) => ({ text })) },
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
      ? 'He looks at Hiillos for a long time, longer still at the glow in his hands, and says nothing about it.'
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
  // The great pike's jawbone became Väinämöinen's first kantele (runo 40); its mother is our own (planned with the human).
  'pike-mother': [
    'The great pike of the rapids had a mother, older than the lake, who lay in the mud and dreamed.',
    "She woke when the water tasted of her child's blood, and swam the dark lakes looking for its bones.",
    'She is grief with teeth. Sing her that her child became a song, and she sinks back to dream.',
  ],
  // Runo 26: the serpent grown from Syöjätär's spittle, given life by Hiisi.
  serpent: [
    'Syöjätär the ogress spat into the waves, and the foam carried the spittle to the shore.',
    'The sun stretched it long, the wind rocked it, and it lay in the reeds like a dead thing.',
    'Hiisi gave it a life, and Lempo gave it eyes of fire. Sing it the spittle, and it remembers it is only spit.',
  ],
  hounds: [
    "Hiisi's hounds were whelped on his hill, in a den lined with the bones of lost travellers.",
    'He named each one for a sound in the night forest: the creak, the crack, the cry with no throat.',
    'They are only sounds that learned to bite. Name the sounds, and the hounds go quiet.',
  ],
  // Runo 3: Joukahainen challenged Väinämöinen and was sung into a bog up to his mouth.
  joukahainen: [
    'Joukahainen of Pohjola thought he knew the beginning of everything, and drove south to prove it.',
    'He sang against Väinämöinen, and was sung into the bog: to his belt, to his chest, to his mouth.',
    'He bought his way out by promising his sister, and has never forgiven it. Sing him the bog.',
  ],
  // Runo 45: Loviatar, Tuoni's blind daughter, bore nine sicknesses, and Louhi sent them against Kalevala.
  fevers: [
    "Loviatar, Tuoni's blind daughter, the worst of the daughters of Death, lay down on a bare hill.",
    'The east wind blew her full, and she bore nine sons in the sauna of Pohjola, one each night.',
    'She named them for nine sicknesses and sent them south. Name each one, and it has nowhere to hide.',
  ],
  // Runo 42: Väinämöinen lifted Iku-Turso out of the sea by the ears, and it swore never to rise again.
  'iku-turso': [
    'Iku-Turso, son of the Old One, lies at the bottom of the sea where no light has ever reached.',
    'When the heroes rowed home with the Sampo, it rose to stop them, and Väinämöinen caught it by the ears.',
    '"I will never rise again," it swore, and sank. It has broken its oath: sing it back to it.',
  ],
  kalma: [
    'Kalma was born in the first grave ever dug, out of the smell of the earth closing.',
    'It lives where the dead are, in the cold under the stones, and grows on what is forgotten.',
    'It hates to be remembered: sing it the names of the dead, and it has nothing left to eat.',
  ],
  // Runo 14: Louhi sent Lemminkäinen to shoot the swan of Tuonela, and he died on the river.
  swan: [
    'The swan of Tuonela was never hatched: it is the song the black river sings to itself.',
    'Lemminkäinen was sent to shoot it, for the price of a bride, and died on the river before he could draw.',
    'It has sung over every dead man since. Sing it its own song first, and it has no song left.',
  ],
  // Runo 16: Tuoni's daughter, washing clothes at the river, ferried Väinämöinen to Tuonela.
  tytti: [
    "Tuoni's daughter is small and low, and she washes the clothes of the dead at the river.",
    'Väinämöinen once came for words, and she rowed him across, and her father would not let him go.',
    'Väinämöinen swam out as a snake through her own iron net. Sing her that, and she lets you pass.',
  ],
  // Act III (docs/design/act3.md §4), the AI's drafts. Runos 31-33: Kullervo, born a slave in Untamola, survives the
  // lake, the fire and the oak; the smith's wife bakes a stone into his bread, and he sings her cattle into wolves and
  // bears. The human's reframe: his own choices make him the enemy. The sister episode (runo 35) is left out.
  kullervo: [
    "Kullervo was born a slave in Untamo's house. The lake would not drown him, nor the fire burn him, and he swore revenge on all of it.",
    "The smith's wife baked a stone into his bread, and his father's knife broke on it. He could have wept. He chose to sing her cattle into wolves.",
    'At every fork since, he has taken the road with blood on it. Sing him the forks: the sword is still his to put down.',
  ],
  // Runo 46: the bear was born in the sky, by the moon, on the shoulders of Otava (the Great Bear), let down to the
  // forest on silver straps in a golden cradle, and given his teeth on his oath never to do wrong. Louhi sent him
  // against Kalevala's herds.
  otso: [
    'Otso was born in the sky, near the moon, on the shoulders of Otava, the Great Bear of the stars.',
    'He was let down to the forest on silver straps, in a golden cradle, and given teeth only if he swore never to do wrong.',
    'Louhi woke him from his winter sleep and sent him to the herds. Sing the honey-paw his oath, and he remembers it.',
  ],
  // Runo 9, the Origin of Iron: iron was born of the milk of three maidens and hid in the bogs; when Ilmarinen tempered
  // the first steel, Hiisi's hornet dropped the serpent's venom and the ant's poison into the water, and iron grew evil.
  hornet: [
    'Iron was born of the milk of three maidens, and hid in the bogs from its brother, the fire.',
    "When Ilmarinen tempered the first steel, Hiisi's hornet flew in with the serpent's venom and the black ant's poison, and dropped them in the water.",
    'So iron learned to bite its own kin. The hornet is that poison, flying still. Sing it the milk, and it forgets the venom.',
  ],
  // Runo 14: Lemminkäinen sang away all of Pohjola's men but the blind herdsman, whom he scorned; Märkähattu waited at
  // Tuonela's river and shot him through with a water-snake.
  markahattu: [
    'Märkähattu was a cowherd of Pohjola, old and blind, with a hat that never dried.',
    'When Lemminkäinen sang all Pohjola\'s men away, he left the blind herdsman unsung, and called him worthless.',
    "So the wet-hat waited at Tuoni's river with a water-snake for an arrow. He is a slight remembered: sing him, and he has nothing left to hate.",
  ],
  // Runo 27: Lemminkäinen came uninvited to the wedding feast at Pohjola; the Master sang up a lake and a wolf, then
  // they measured swords, the Master's longer by a nail, and Lemminkäinen struck first.
  'pohjola-master': [
    "The Master of Pohjola is Louhi's husband, lord of a hall where no guest sits unasked.",
    'When Lemminkäinen came uninvited to the wedding feast, the Master sang up a lake and a wolf, and then they measured swords.',
    "His was longer by a nail, and still he fell in his own hall. He has kept the north's door ever since. Sing him the feast, and his guard drops.",
  ],
  // Runo 45: the healing charm against Louhi's plagues asks Kivutar, the maiden of pains, to boil them in her copper
  // cauldron on Kipuvuori, the hill of pain.
  kivutar: [
    'Kivutar is the maiden of pains. She lives on Kipuvuori, the hill of pain, and boils the pains of the world in a copper cauldron.',
    "When Louhi's plagues came south, Väinämöinen begged her to gather them up and carry them home, and she did.",
    'She only carries pain where she is told to. Sing her the way back to her hill, and she takes it home.',
  ],
  // Louhi, "the gap-toothed hag of the North" (runos 7, 10, 42-43, 47, 49). The Origin of the Long Night is told in its
  // own three fragments (Vipunen, Ilmarinen, the old forge); these lines are her own origin, for the lore book.
  louhi: [
    'Louhi, the gap-toothed Mistress of Pohjola, had a daughter the whole south wanted, and asked a price nobody could pay: the Sampo.',
    'Ilmarinen paid it. She locked the bright mill in the copper mountain, and for a while Pohjola never went hungry.',
    'Väinölä took it back by night, and it broke in the sea. She is a mother paid fairly and then robbed. Sing her the debt.',
  ],
};
