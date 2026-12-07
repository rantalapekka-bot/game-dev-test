import type { StoryPage } from './story';

/**
 * The texts of v0.9 (docs/design/act3.md): the travels between the acts' lands, Act III's quests and sites, and the
 * finale at the Sampo shore. **All texts here are the AI's drafts** for the human (the creative lead) to rewrite or
 * reject. The names here are what the code uses; the texts can change freely.
 *
 * The Kalevala behind them (runo numbers, as in Lönnrot's 1849 edition):
 * - runo 10: Ilmarinen forges the Sampo in Pohjola, as the price of Louhi's daughter. Louhi locks it in the copper
 *   mountain, behind nine locks.
 * - runo 33: Ilmarinen's wife, Louhi's daughter, is killed by the beasts Kullervo sang out of her cattle.
 * - runos 38-39: Ilmarinen tells Väinämöinen the Sampo grinds on in Pohjola, and they set out to take it.
 * - runo 42: they sing Pohjola to sleep, dig the Sampo out of the mountain and row it south.
 * - runo 43: Louhi follows as a giant eagle. The Sampo breaks in the sea. Louhi carries home to Pohjola its lid of many
 *   colours (kirjokansi), and that is why Pohjola is poor; the rest sinks, and Väinämöinen sows the pieces that wash
 *   ashore. She vows frost, the bear, plagues and the hiding of the sun and moon.
 * - runo 48: the Sun's son (Päivän poika) cuts open the fish that swallowed the fire. The human named Hiillos for him
 *   (2026-12-07): it is the name he remembers with all nine ember verses.
 * - runo 47: Louhi catches the sun and the moon and hides them in the mountain. Ukko strikes fire with his sword.
 * - runo 49: Ilmarinen forges a collar and chains for Louhi, and she, frightened, lets the sun and moon go.
 * The human's call (act3.md, decision 9): both endings end in Hiillos's fate D, the Sun Shared.
 */

/** After Act I's visit: the apprentice and Hiillos travel to Act II's camp by Tuonela's black river. */
export const TRAVEL_TO_RIVER: readonly StoryPage[] = [
  {
    title: 'To the black river',
    text: "Väinämöinen's tracks lead east, and in the morning you follow them, with Hiillos beside you and a sledge of Väinölä's spare wood behind. The forest thins into bog. The ice goes grey, then black, and the mist stands up out of it like people who have forgotten why they came.",
  },
  {
    title: 'To the black river',
    text: 'On the third day you hear it before you see it: a river under the ice, running east, where no river should be. Tuoni\'s river, the old fisher would say. On its bank stands an old hunters\' kota with a fire ring, and dry birch in its rafters.',
    quote: '"Here," Hiillos says, and lays his hand on the cold hearthstone until it smokes. "This will do."',
    note: "The kota is your camp in this land. Antero Vipunen's barrow is somewhere out in the mist.",
  },
];

/** After Act II's visit: north to the Fells of Pohjola, where the copper mountain stands on the horizon. */
export const TRAVEL_TO_FELLS: readonly StoryPage[] = [
  {
    title: 'To the Fells of Pohjola',
    text: 'Nobody says it aloud, but everyone knows where the answer is: in the north, where the bright mill was made. You break camp by the black river and go north with Hiillos, past the last bog and the last birch, up onto the bare fells.',
  },
  {
    title: 'To the Fells of Pohjola',
    text: 'The fells are white and wind-scoured, and everything that grows hides in the valleys. Where the snow has blown off the cliffs, the stone shows green: copper. Over it all the northern lights hang and move, like a fire seen through ice. Once a shadow as wide as a field slides across the snow, and when you look up there is nothing there.',
  },
  {
    title: 'To the Fells of Pohjola',
    // Runo 47: the sun and moon hidden in Pohjola's mountain.
    text: 'And on the north horizon stands a mountain that rings when the wind strikes it: the copper mountain, where the sun and the moon are locked away.',
    quote: '"She is in there," Hiillos says quietly. He does not say who, and he does not seem to know he said it.',
    note: 'In a valley out of the wind you find a turf kota with a fire ring, and make it your camp. Wood grows only in the valleys here: camp with care.',
  },
];

/**
 * Ilmarinen's forge on the fells, Act III's quest: he is forging Louhi's chain and needs copper ore. `first` when found,
 * `waiting` on later visits without enough ore, `done` when 4 copper ore are given: he teaches the word Copper.
 * He is the eternal hammerer who forged the sky's vault (runo 7) and the Sampo's lid of many colours (runo 10); the
 * chain is the one he forges for Louhi in runo 49.
 */
export const ILMARINEN_FORGE: { first: StoryPage; waiting: StoryPage; done: StoryPage } = {
  first: {
    speaker: 'ilmarinen',
    title: "Ilmarinen's forge",
    text: 'In a cleft of the fell, out of the wind, a forge is burning: the only fire for a day\'s walk. The man at the anvil is black with soot to the elbows, and does not look up. It is Ilmarinen, the eternal hammerer, who forged the vault of the sky.',
    quote: '"I am forging a chain," he says, "fit to hold the Mistress of Pohjola. The iron up here is no good, and I am out of copper. Bring me copper ore from the fell sides, four lumps, and I will teach you its word."',
    note: "Bring 4 copper ore to Ilmarinen's forge.",
  },
  waiting: {
    speaker: 'ilmarinen',
    title: "Ilmarinen's forge",
    text: 'Ilmarinen is still at his anvil. The chain is longer than it was, and still not long enough.',
    quote: '"Copper," he says, without turning round. "Four lumps. The green in the fell sides."',
    note: "Bring 4 copper ore to Ilmarinen's forge.",
  },
  done: {
    speaker: 'ilmarinen',
    title: "Ilmarinen's forge",
    text: 'You set the ore down by the anvil. Ilmarinen weighs each lump in his hand and nods, and for a while there is only the hammer.',
    quote: '"Copper is the metal that rings back," he says. "Strike it, and it answers. That is its word: Copper. I made a lid of many colours from it once..." He stops, and works the bellows instead.',
    note: 'You learned the word Copper. The verses it makes are on the plans (P).',
  },
};

/**
 * Ukko's offering stone: 1 honey offered gives the word Storm (`done`); without honey, `noHoney`. Ukko is the sky god
 * who strikes fire with his sword (runo 47); the stone axes found in fields were his thunderbolts (folk belief), and
 * offering stones (uhrikivi) held gifts for the old gods.
 */
export const UKKO_STONE: { noHoney: StoryPage; done: StoryPage } = {
  noHoney: {
    title: "Ukko's stone",
    text: 'A grey boulder stands alone on the fell top, split down the middle as if something struck it from above. A hollow is worn into its crown, and old offerings have dried in it, golden and hard.',
    quote: 'The old folk left honey here for Ukko, the old man of the sky, and he answered them with thunder. You have nothing sweet to give.',
    note: "Ukko's stone takes 1 honey.",
  },
  done: {
    title: "Ukko's stone",
    text: 'You pour honey into the hollow. The sky over the fell is clear, and still the thunder answers, once, from very high up. The split stone hums under your hand.',
    quote: 'The thunder says one word, and it is older than any carved on a stone: Storm.',
    note: 'You learned the word Storm. The verses it makes are on the plans (P).',
  },
};

/**
 * The three pieces of the Sampo's lid, one found each moon of Act III (in order). The human's call (2026-12-07): the
 * pieces on the fells are of the lid of many colours (kirjokansi) that Louhi carried home to Pohjola from the sea battle
 * (runo 43); the rest of the mill sank, and Väinämöinen sowed what washed ashore. How the lid came to lie in pieces on
 * the fells is the AI's draft: it would not grind without the mill, and Louhi broke it in her grief and kept the last
 * piece in her own nest. The mill ground a binful for eating, a binful for selling and a binful for keeping (runo 10),
 * and its pieces make things grow (runo 43). In-game noun (the human, 2026-12-07): "a piece of the kirjokansi" in the story, "Sampo piece" where short.
 * Code names (`SAMPO_SHARDS`, quests `shard-1..3`) are unchanged.
 */
export const SAMPO_SHARDS: readonly [StoryPage, StoryPage, StoryPage] = [
  {
    title: 'A piece of the kirjokansi',
    text: 'Something glints in the snow at the foot of a crag, where nothing should glint: a curved piece of copper worked in many colours, warm as new milk. It was a lid once, and someone threw this piece down hard.',
    quote: 'It hums under your hand like a mill turning far away: a binful for eating, a binful for selling, a binful for keeping.',
    note: "A piece of the kirjokansi, the Sampo's lid of many colours. When the bright mill broke in the sea, Louhi carried its lid home to Pohjola. Without the mill, it would not grind.",
  },
  {
    title: 'A piece of the kirjokansi',
    text: 'A piece of the lid is frozen into a waterfall, its colours caught in the ice like a fish. You chip it free with a stone. Around the hole it leaves, the ice melts into a little pool, and green shoots stand up in it, in midwinter.',
    note: 'A second piece of the lid. Someone broke it apart and left it all over the fells.',
  },
  {
    title: 'A piece of the kirjokansi',
    text: "On a ledge of the fell is an eagle's nest as wide as a sauna roof, built of whole birches. It is empty. In the middle of it, where the eggs should be, lies the last piece of the lid, and it is still warm.",
    quote: 'Under it the nest is lined with grain.',
    note: "The third piece: you hold the whole lid, all of the bright mill that Pohjola kept. With the whole Origin of the Long Night, it could be sung true.",
  },
];

/**
 * The old forge where the Sampo was made (runo 10): the third fragment of the Origin of the Long Night. The fragment is
 * Louhi's vow at the end of runo 43, after the Sampo broke: frost, the bear and plagues on Kalevala, and the sun and
 * moon hidden in the rock. Act III's challengers, and the Long Night itself, are that vow kept.
 */
export const OLD_FORGE: StoryPage = {
  title: 'The old forge',
  text: 'On a fell top stands a forge of piled grey stones, open to the sky and cold for years. This is where Ilmarinen made the Sampo. The bellows rotted long ago, but the anvil is still here, and someone has scratched words into its face with a claw.',
  quote: '"I got nothing of the bright mill but sorrow. Hear me, Väinölä: I will send the frost to your fields, the bear to your cattle and sickness into your houses. I will lock the sun and the moon in the copper mountain, and you will sit in the dark until the debt is paid."',
  note: "This is Louhi's vow, and the third fragment of the Origin of the Long Night. A vow is not a curse from nowhere: it can be answered.",
};

/** What Ilmarinen confesses: told in the visit and kept in the lore book (the second fragment of the Long Night). */
const CONFESSION_FORGED =
  '"Vipunen told you half of it," he says at last. "The other half is mine. I forged the Sampo. I forged it in Pohjola, as the price of the Mistress\'s daughter, and she paid me fair: I took my bride home. Then my wife died, and the mill was still grinding in the copper mountain, and I told myself that a bride-price comes back when the bride is gone."';
const CONFESSION_ROWED =
  '"So we went north, the three of us. Väinämöinen sang Pohjola to sleep, we dug the mill out of the mountain, and I rowed it south with my own arms. It broke in the sea. She flew home with the lid in her claws, the rest went to the bottom, and she took the sun for it. We stole first. Väinämöinen knew it from the first night. So did I."';

/**
 * Act III ends: Ilmarinen's confession, the second fragment of the Origin of the Long Night (paragraphs, as visits are).
 * Varied by the act's wins and by the pieces of the Sampo's lid found (`shards`): with fewer than three, the song can
 * no longer be sung at the shore (the Last Night has no journey), and he says so gently. He made the lid (runo 10).
 */
export function ilmarinenConfession(wins: number, shards: number): string[] {
  const tally = [
    'Three challengers came down from the fells, and none was beaten.',
    'Three challengers came down from the fells, and one went home beaten.',
    'Three challengers came down from the fells, and two went home beaten.',
    'Three challengers came down from the fells, and all three went home beaten.',
  ][Math.max(0, Math.min(3, wins))]!;
  const n = Math.max(0, Math.min(3, shards));
  const found =
    n === 3
      ? 'He sees the three pieces of the lid in your bundle and goes still. "I made that lid," he says. "Her share of the mill, whole again. Then you can sing it true, if you have the whole song. Not the way we tell it in the long nights. The way it was."'
      : n > 0
        ? `He sees the ${n === 1 ? 'piece' : 'pieces'} of the lid in your bundle. "${n === 1 ? 'One' : 'Two'} of three," he says. "The rest are under the snow, and the shore is tomorrow. Then she will be answered the old way." He touches the chain on his shoulder. "I made this for that."`
        : '"The lid I made her is still up there in pieces, under the snow," he says, "and the shore is tomorrow. Then she will be answered the old way." He touches the chain on his shoulder. "I made this for that. I hoped it would not be needed."';
  return [
    `Nine moons have passed in the dark. ${tally} That night Ilmarinen comes down from the fells to Väinölä's fire, with soot on his hands and a copper chain over his shoulder. He sits where Väinämöinen sat, and for a long time he only looks at Hiillos.`,
    CONFESSION_FORGED,
    CONFESSION_ROWED,
    found,
    'He leaves the chain by the fire when he goes. "Tomorrow, at the shore where it broke," he says. "She will be there. She always comes to count what is hers."',
  ];
}

/** The confession as the lore book keeps it (TALE 'confession' in story.ts). */
export const CONFESSION_PAGES: readonly StoryPage[] = [
  {
    speaker: 'ilmarinen',
    text: 'When nine moons had passed in the dark, Ilmarinen came down from the fells to Väinölä\'s fire, with soot on his hands and a copper chain over his shoulder, and sat where Väinämöinen had sat.',
    quote: CONFESSION_FORGED,
  },
  {
    speaker: 'ilmarinen',
    text: 'For a long time he only looked at Hiillos. Then he told the rest.',
    quote: CONFESSION_ROWED,
    note: 'This is the second fragment of the Origin of the Long Night.',
  },
];

/** The Last Night, shown as the village opens for the last time: no journey, only what is in the storehouse. */
export const LAST_NIGHT: StoryPage = {
  speaker: 'elder',
  title: 'The Last Night',
  text: 'There is no going out tonight. At first light Hiillos leaves for the shore where the Sampo broke, and Väinölä has one night, and what is in its storehouse.',
  quote: '"Build what you can, cook what you have, and let the smith work till morning," Old Hilja says. "Then sleep a little. Even the sun sleeps."',
  note: 'The village and the workshop are open one last time. There is no journey: spend what the storehouse holds.',
};

/**
 * Before Louhi's duel: the apprentice and Hiillos on the ice among the wreck of the Sampo, where the sea battle ended
 * (runo 43: the rudder, the broken boat, the mill falling into the sea). Louhi is "the gap-toothed hag of the North"
 * (Pohjolan akka harvahammas), who comes as an eagle with warriors under her wings.
 */
export const THE_SHORE: readonly StoryPage[] = [
  {
    title: 'The Sampo shore',
    text: 'The sea is frozen as far as you can see, and the ice is full of wreckage: oars, a split rudder, the ribs of a boat standing up out of the white. Here and there the ice glows faintly, where a splinter of the bright mill is frozen in: what the sea did not keep, and Väinämöinen did not sow.',
  },
  {
    title: 'The Sampo shore',
    text: 'Hiillos walks out onto the ice ahead of you. Where he walks, it does not melt. He stops among the wreck and looks north, towards the copper mountain.',
    quote: '"She is near," he says. "The light, I mean. I can feel it the way you feel a fire through a wall." Then he turns to you. "Whatever happens, sing what you know. All of it. Even the parts about us."',
  },
  {
    title: 'The Sampo shore',
    text: 'The wind drops. A shadow crosses the ice, and an old grey woman comes down out of the sky onto the wreck of the mill, gap-toothed, with a voice like a winter gate. Louhi, the Mistress of Pohjola.',
    quote: '"So Väinölä sends its ember to pay its debts," she says. "Come, then. I have brought everyone you beat."',
    note: 'The last duel. Louhi sends the ones Hiillos has beaten, and then she becomes the eagle.',
  },
];

/**
 * Fate D, the Sun Shared (the human's choice for both endings): Hiillos spends half of each year in the north. It is the
 * origin of the midnight sun on the fells, and the kaamos (the polar night) is all that is left of the Long Night.
 */
const SUN_SHARED =
  'So it has been ever since. Each summer Hiillos walks north, and over the fells of Pohjola the sun does not set: that is the midnight sun. Each winter he walks home to Väinölä, and the north goes dark for a while: that is the kaamos. It is not the Long Night. That one ended at the shore.';

/**
 * With all 9 of his origin's verses found, Hiillos remembers his mother, the Sun, and his name (act3.md §6). The human
 * named it (2026-12-07): Päivän poika, the Sun's son, from runo 48. It is said here once, and nowhere else in the game:
 * before this the verses only say he had a name.
 */
function remembers(embers: number): string[] {
  return embers >= 9
    ? [
        'On his first night under the northern summer, Hiillos remembers it all: his mother, the Sun, who took him back into her light every evening, and the name she called him home by. He tells it to you once, quietly, by the fire, and to nobody else: Päivän poika, the Sun\'s son. In Väinölä they still call him Hiillos.',
      ]
    : [];
}

/**
 * The ending of steel (paragraphs): Louhi beaten. As in runo 49, Ilmarinen's chain frightens her into letting the sun
 * and moon go, but Pohjola remembers. Hiillos chooses to pay the price himself, to end the feud.
 */
export function endingOfSteel(embers: number): string[] {
  return [
    'Louhi falls onto the ice, an old woman again, her wings only a grey shawl. You hold out Ilmarinen\'s chain, and she looks at it for a long time. "The sun and the moon are in the copper mountain," she says. "Go and take them. You are good at taking."',
    'The mountain opens. The sun comes out of the rock as slow and red as anyone coming out of a sauna, and the moon after her. The light runs over the fells and down the rivers, all the way home to Väinölä, and in every house someone is weeping.',
    'But nothing is mended. Louhi watches them go with her mouth shut tight, and Pohjola will remember. Hiillos sees it. He walks over to the old woman on the ice, and sits down beside her, as he once sat by Väinölä\'s fire with nothing.',
    '"Let it end here," he says. "I will pay for what was taken. Half of every year I will be yours: your summers, all day and all night." Louhi says nothing for so long that the ice creaks. Then she nods.',
    SUN_SHARED,
    ...remembers(embers),
    'Väinölä won its sun back with steel, and kept it with a gift. That is the ending of steel.',
  ];
}

/**
 * The ending of song (paragraphs): the True Origin sung to the eagle, Väinölä's theft and all, and the price agreed,
 * not taken (plot.md). The pieces of the lid go back to Pohjola, which carried the lid home (runo 43).
 */
export function endingOfSong(embers: number): string[] {
  return [
    "When Louhi rises as the eagle, you stop fighting and start to sing: not a war-song, but an origin, the true one. Ilmarinen's bride-price. The mill dug out of the mountain by night. Väinämöinen at the oar. The mill breaking. The vow on the cold anvil. You leave nothing out, least of all the parts about Väinölä.",
    'The eagle\'s wings fold. Louhi stands on the ice, an old woman, and listens to the end. "So," she says. "Somebody in the south can count."',
    'You lay the three pieces of the lid on the ice before her: her share of the bright mill, the share she carried home and broke. Then Hiillos steps forward and says what he will give for the rest.',
    '"Half of every year," he says. "Your summers, all day and all night, for as long as there is a north." Louhi looks at him for a long time, the sun\'s own ember standing on her ice, and nods. The price is in the song now, and a sung price holds.',
    'She lets the sun and the moon out of the copper mountain herself, one at a time, the way you let out a breath you have held too long. The light runs over the fells and down the rivers, all the way home to Väinölä.',
    SUN_SHARED,
    ...remembers(embers),
    'Ask anyone on the fells why the sun never sets in summer, and they will tell you: it was agreed. That is the ending of song.',
  ];
}

/**
 * The legendary words (the human, mid-build: "words that are much rarer than others and attainable in Act 3... with
 * some lore attached to them"), found at ancient rock carvings on the fells. Each upgrades one existing verse (the
 * human's pairing), and its legend hints at that verse. Kept in the lore book. Keyed by the word in LEGENDARY_WORDS.
 */
export const LEGENDS: Record<string, { title: string; text: string; quote?: string; upgrades?: string }> = {
  // Runo 1: Luonnotar, the daughter of the air, floats on the sea; a teal nests on her knee, and the broken eggs become
  // the earth, the sky, the sun, the moon and the stars. She then shapes the shores. Mending Song: the world made whole.
  Luonnotar: {
    title: 'Luonnotar, the Daughter of the Air',
    text: 'On the rock a woman floats on waves cut as rings, with a bird nesting on her knee. Your hands remember a lullaby you never learned.',
    quote: 'The daughter of the air came down to the sea, and floated seven hundred years. A teal laid its eggs on her knee, and they fell and broke: the lower half became the earth, the upper half the sky, the yolk the sun, the white the moon. Then she shaped the shores with her hands, and what was broken was the world.',
    upgrades: 'Mending Song becomes legendary.',
  },
  // Runos 14 and 32: Tapio, king of the forest, with his beard of lichen and his cloak of moss; Lemminkäinen and
  // Ilmarinen's wife pray to him and to Mielikki, his wife, for the game and the herds. Stone Skin: moss over stone.
  Tapio: {
    title: 'Tapio, the King of the Forest',
    text: 'The carving is a tall figure with a beard of lichen, and it is half covered in real moss. It is warmer behind the stone than in front of it.',
    quote: 'Tapio has a hat of fir needles and a cloak of moss, and his forest is called Tapiola. Hunters asked him for game, and herders asked him to keep the cattle safe. The stones in his forest wear moss like a coat, and nothing that shelters there is hurt.',
    upgrades: 'Stone Skin becomes legendary.',
  },
  // Runos 41-42: Ahti, king of the sea, comes up with Vellamo to hear the kantele (41); and the sea keeps what falls
  // into it: the kantele is lost overboard in Louhi's storm (42), and never found again (44). Undertow: what the sea
  // takes, it keeps.
  Ahti: {
    title: 'Ahti, the King of the Sea',
    text: 'A man with a beard of sea grass rises out of carved waves. Your ears fill with the sound of water, though the fell is dry.',
    quote: "Ahti rules the sea from his hall under the waves, and Vellamo is his queen. When the singer played, Ahti came up out of the waves to listen. But what falls into his sea, he keeps: oars, nets, boats, even a singer's kantele. Nothing has ever pulled anything back out of Ahti's hands.",
    upgrades: 'Undertow becomes legendary.',
  },
  // Runos 40-41: Väinämöinen makes the first kantele from the great pike's jawbone, and when he plays it, every
  // creature comes to listen: the wolf, the bear, the birds, Ahti; the sun and the moon came down too (runo 41), and
  // Louhi caught them (runo 47). Wolf's Hush: the beasts fall silent.
  Kantele: {
    title: 'The First Kantele',
    text: 'The carving is a fish skull made into a harp, with beasts lying all around it. The wind in the rock\'s cracks plays one note, and stops.',
    quote: "Väinämöinen made the first kantele from the great pike's jawbone. When he played it, the wolves lay down in the snow, the bear climbed the fence to listen, and the birds forgot to fly. Even the sun and the moon came down to hear it. That was how Louhi caught them.",
    upgrades: "Wolf's Hush becomes legendary.",
  },
  // The Sun (Päivä): born of the egg's yolk (runo 1), comes down to hear the kantele and is caught (runos 41 and 47).
  // In this game she is Hiillos's mother (plot.md: he is born of her last ember). Dawn Song.
  Päivä: {
    title: 'Päivä, the Sun',
    text: 'The oldest carving on the fell is a ring with rays, and a small ring running ahead of it. Hiillos touches it, and the stone is warm.',
    quote: "The Sun was the yolk of the first egg. Every morning she rose over the forest, and her child ran ahead of her, down the fells, to wake the birches. When the eagle took her, one ember slipped the talons. Sing the dawn, and somewhere in the copper mountain she hears it.",
    upgrades: 'Dawn Song becomes legendary.',
  },
};
