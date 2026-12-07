/**
 * What people say: Väinölä's villagers, who react to how the campaign is going, and the challengers, who speak before
 * and after each duel. **All texts here are the AI's drafts** for the human (the creative lead) to rewrite or reject.
 *
 * The human, planning v0.8's storytelling: villagers to talk to, challengers that speak, and lines for milestones.
 * The research notes (devlog 2026-12-06-seventh-playtest.md) say: characters with a reason say things, they react to
 * how each moon went, unique lines mark milestones, and filler lines fill in between.
 */

/** The three villagers who can be talked to (their names and portraits are SPEAKERS in story.ts). */
export type VillagerId = 'child' | 'hunter' | 'fisher';

export const VILLAGER_IDS: readonly VillagerId[] = ['child', 'hunter', 'fisher'];

/** What a villager knows about the campaign when you talk to them. */
export interface TalkState {
  moon: number;
  /** Duels won so far. */
  wins: number;
  /** This moon's challenger (id and name). */
  challenger: string;
  challengerName: string;
  /** The last challenger beaten (name), if any. */
  lastBeaten?: string;
  buildings: Record<'smithy' | 'sauna' | 'skis' | 'lookout', number>;
  /** Verses Hiillos knows, pieces of gear found, verses of Hiillos's own origin found. */
  verses: number;
  gear: number;
  embers: number;
  /** Antero Vipunen has been woken. */
  vipunen: boolean;
  /** Line ids already heard in this campaign (once-only lines are said once). */
  heard: readonly string[];
}

export interface TalkLine {
  id: string;
  who: VillagerId;
  /** When it can be said. */
  when: (t: TalkState) => boolean;
  text: (t: TalkState) => string;
  /** A milestone: said once, before anything else this villager might say. */
  once?: boolean;
}

const always = () => true;
const line = (id: string, who: VillagerId, when: TalkLine['when'], text: string | TalkLine['text'], once = false): TalkLine => ({
  id,
  who,
  when,
  text: typeof text === 'string' ? () => text : text,
  once,
});

export const TALK: readonly TalkLine[] = [
  // ------------------------------------------------ the child: Hiillos, the duels, wonder
  line('child-first-win', 'child', (t) => t.wins >= 1, (t) => `"I saw it all from the woodpile! ${t.lastBeaten ?? 'It'}, beaten! And Hiillos didn't even shiver!"`, true),
  line('child-three-wins', 'child', (t) => t.wins >= 3, '"Three! Hilja says nobody has sung down three of them since the old days. Is Hiillos a hero now? Are you?"', true),
  line('child-verse', 'child', (t) => t.verses >= 1, '"Hilja says you found a whole song out there. Will you teach me one word of it? Just one?"', true),
  line('child-act2', 'child', (t) => t.moon >= 4, '"Is it true the dead have a river? Is it cold? Do they have to swim?"', true),
  line('child-ember', 'child', (t) => t.embers >= 1, '"Hiillos sat by me and hummed something, and my hands got warm. Where did he learn it?"', true),
  line('child-sun', 'child', always, '"Where did the sun go? Did somebody take it? Who takes a sun?"'),
  line('child-warm', 'child', always, '"If I stand next to Hiillos I don\'t need my mittens. Don\'t tell my mother."'),
  line('child-dark', 'child', always, '"I\'m not scared of the dark. I\'m scared of what\'s in it. That\'s different."'),
  line('child-challenger', 'child', always, (t) => `"Hilja read the fire. She says it's ${t.challengerName} next. Is it big? Bigger than the longhouse?"`),
  // v0.9: Acts II and III, and the Last Night (the AI's drafts).
  line('child-camp', 'child', (t) => t.moon >= 4 && t.moon <= 6, '"You sleep by the river of the dead now? Hilja says the mist there is so thick you can lean on it. Did you lean on it?"', true),
  // Runo 3: Joukahainen sung into the bog.
  line('child-joukahainen', 'child', (t) => t.challenger === 'joukahainen', '"Hilja says Joukahainen got sung into a bog once, right up to his mouth! Could you do it to him again? Could I watch?"', true),
  line('child-act3', 'child', (t) => t.moon >= 7, '"Is it true the sun is locked in a mountain? Can\'t Hiillos just knock?"', true),
  // Runo 45: Kivutar is asked in the healing charms to carry pains away.
  line('child-kivutar', 'child', (t) => t.challenger === 'kivutar', '"Mother says Kivutar is the one who takes the pains away. So why would she bring them?"', true),
  line('child-hornet', 'child', (t) => t.challenger === 'hornet', '"A hornet? Just one? Hilja says it is as big as my fist. I\'m keeping my fist in my mitten."', true),
  line('child-embers-all', 'child', (t) => t.embers >= 9, '"Hiillos was singing to himself by the fire, and the snow on the roof melted. Hilja cried. She says it was the smoke."', true),
  line('child-moon9', 'child', (t) => t.moon >= 9, '"Hilja says this is the last moon of the dark. Then what? Does the sun just come back, or does somebody have to go and get it?"', true),
  line('child-last', 'child', (t) => t.moon >= 10, '"I\'m staying up all night. Somebody has to keep the fire company while Hiillos sleeps."', true),
  // Folk belief: the northern lights (revontulet, "fox fires") are a fox's tail brushing the snow.
  line('child-aurora', 'child', (t) => t.moon >= 7, '"The lights in the north sky are moving. Hilja says it is a fox brushing the snow with its tail. Can I have a fox?"'),

  // ------------------------------------------------ the hunter: the land, the dark, what is out there
  line('hunter-dark-recedes', 'hunter', (t) => t.wins >= 1, '"The dark drew back in the night, out east. I walked a mile on land nobody has seen since autumn. Wet land. Bog all the way."', true),
  line('hunter-vipunen', 'hunter', (t) => t.moon >= 4 && !t.vipunen, '"Out east there is a hill with trees on it, and the hill breathes. That is Vipunen\'s barrow. I did not go closer. You will, I suppose."', true),
  line('hunter-vipunen-woken', 'hunter', (t) => t.vipunen, '"You went in. Into him. And he spat you out. I have hunted bears for thirty winters, and I would not do that."', true),
  line('hunter-forge', 'hunter', (t) => t.buildings.smithy >= 2, '"Hear that forge? That is the sound of a village that means to stay."', true),
  line('hunter-gear', 'hunter', (t) => t.gear >= 2, '"Hiillos wears what you dig out of the snow, and it fits. Every time. Doesn\'t that strike you as strange?"', true),
  line('hunter-tracks', 'hunter', (t) => t.moon < 7, (t) => `"I found tracks by the bog this morning. ${t.challengerName}, Hilja says. I didn't follow them."`),
  // v0.9: Acts II and III, and the Last Night (the AI's drafts).
  line('hunter-kalma', 'hunter', (t) => t.challenger === 'kalma', '"I smelled it on the wind this morning: the grave. The old hunters said never stand downwind of a burial ground. I never knew why until now."', true),
  line('hunter-act3', 'hunter', (t) => t.moon >= 7, '"Up on the fells there is nothing to hide behind. If a shadow crosses the snow, don\'t look up. Run for the scrub."', true),
  // Runo 46: the bear is not named aloud, and after the hunt he is feasted and sung home to the sky.
  line('hunter-otso', 'hunter', (t) => t.challenger === 'otso', '"Don\'t call him by his name out there. Call him honey-paw, or the forest\'s apple, or grandfather. He is proud. If he is beaten, we feast him the old way, and sing him home to the sky."', true),
  line('hunter-master', 'hunter', (t) => t.challenger === 'pohjola-master', '"The Master of Pohjola himself. If he comes this far south, the north has run out of things to send."', true),
  line('hunter-last', 'hunter', (t) => t.moon >= 10, '"I counted the wood in the store. It is enough. It is always enough for one more night."', true),
  line('hunter-river', 'hunter', (t) => t.moon >= 4 && t.moon <= 6, '"The mist by the black river lies. It says the bog is solid, and it says the path goes on. Trust your pole, not your eyes."'),
  line('hunter-tracks-fells', 'hunter', (t) => t.moon >= 7 && t.moon <= 9, (t) => `"There were tracks on the fell this morning, each one as wide as a sledge. ${t.challengerName}, Hilja says. I came home."`),
  line('hunter-shore', 'hunter', (t) => t.moon >= 10, '"The shore is no place to hunt. Nothing lives on that ice but what the sea gave up."'),
  line('hunter-wolves', 'hunter', always, '"If a wolf comes, wave your torch. They remember fire longer than they remember hunger."'),
  line('hunter-wisps', 'hunter', always, '"Don\'t follow the little lights. They are warm to look at and cold to touch."'),
  line('hunter-fires', 'hunter', always, '"The old campfires still burn out there. Nobody lights them. Nobody asks."'),

  // ------------------------------------------------ the old fisher: water, old songs, what the heroes won't say
  line('fisher-pike', 'fisher', (t) => t.challenger === 'pike-mother', '"I knew that pike. The great one of the rapids. Väinämöinen made a kantele of its jaw. Now its mother wants the jaw back, I think."', true),
  line('fisher-turso', 'fisher', (t) => t.challenger === 'iku-turso', '"Iku-Turso swore to Väinämöinen never to rise again. When monsters break their oaths, it is because someone broke one first."', true),
  line('fisher-sauna', 'fisher', (t) => t.buildings.sauna >= 1, '"Now that is a sauna. Löyly on the stones and the dark can wait outside. Steam is the oldest song there is."', true),
  line('fisher-act2', 'fisher', (t) => t.moon >= 4, '"The water under the ice runs east now. Towards Tuoni\'s river, if you believe the old songs. I believe them."', true),
  line('fisher-sea', 'fisher', (t) => t.moon >= 5, '"Ask Väinämöinen what he was doing out at sea last summer, with Ilmarinen and that Lemminkäinen. Go on. Watch him look at the fire."', true),
  // v0.9: Acts II and III, and the Last Night (the AI's drafts).
  // Runos 14-15: Lemminkäinen died shooting at the swan, and his mother raked him out of Tuoni's river and sang him whole.
  line('fisher-swan', 'fisher', (t) => t.challenger === 'swan', '"The swan of Tuonela. Lemminkäinen went to shoot it once, for a bride. His mother raked him out of the black river in pieces and sang him whole again. Nobody will rake us out."', true),
  line('fisher-act3', 'fisher', (t) => t.moon >= 7, '"Ilmarinen is up there, they say, at a forge in the snow. He was always the honest one of those three. Honest men take longest to say things."', true),
  // Runos 31-33: Kullervo was sold to Ilmarinen's house.
  line('fisher-kullervo', 'fisher', (t) => t.challenger === 'kullervo', '"Kullervo was a slave in Ilmarinen\'s house once. The smith\'s wife wronged him, and he paid her back tenfold. He has been paying everybody back ever since."', true),
  // Runo 14: Lemminkäinen left the blind herdsman unsung.
  line('fisher-markahattu', 'fisher', (t) => t.challenger === 'markahattu', '"Märkähattu. Lemminkäinen forgot him once, and he never forgot it. Be careful whom you leave out of a song."', true),
  // Runos 18-25: the smith's wife was Louhi's daughter.
  line('fisher-louhi', 'fisher', (t) => t.challenger === 'louhi', '"Louhi had daughters too, you know. One of them married our smith. People in the south forget that."', true),
  line('fisher-last', 'fisher', (t) => t.moon >= 10, '"When it is done, come and tell me how it went. I will be at my ice hole. I will want to hear it twice."', true),
  line('fisher-copper', 'fisher', (t) => t.moon >= 7, '"Copper rings when you strike it. My grandmother said the whole north rings like that, if you listen. I never went to listen."'),
  line('fisher-songs', 'fisher', always, '"Every thing has an origin. Knowing it is a kind of net. My father said that, and he caught nothing all his life."'),
  line('fisher-ice', 'fisher', always, '"Cut a hole by the shore, not the middle. The middle is where the lake keeps its thoughts."'),
  line('fisher-heroes', 'fisher', always, '"Our heroes went out into the dark before the sun even set. Strange, that. As if they knew."'),
];

/** Is there a milestone this villager hasn't said yet? (A mark shows over them in the village.) */
export function hasNews(who: VillagerId, t: TalkState): boolean {
  return TALK.some((l) => l.who === who && l.once && !t.heard.includes(l.id) && l.when(t));
}

/**
 * What a villager says now: their first unheard milestone, or else one of their everyday lines, in turn (`times` is
 * how often they've been talked to). Returns the line's id and text.
 */
export function talk(who: VillagerId, t: TalkState, times: number): { id: string; text: string } {
  const mine = TALK.filter((l) => l.who === who && l.when(t));
  const news = mine.find((l) => l.once && !t.heard.includes(l.id));
  const l = news ?? mine.filter((x) => !x.once)[times % Math.max(1, mine.filter((x) => !x.once).length)]!;
  return { id: l.id, text: l.text(t) };
}

/**
 * The challengers speak (or, the beasts, are described): before the duel, when beaten, and when they win. Joukahainen
 * gloats or bargains, as in the Kalevala. `sung` (optional, v0.9) is said instead of `beaten` when the whole origin was
 * sung: Kullervo laying down his sword, and Louhi bound by the True Origin (the ending of song).
 */
export const CHALLENGER_TALK: Record<string, { before: string; beaten: string; victorious: string; sung?: string }> = {
  wolves: {
    before: 'The pack spreads out around the singing stone. Not one of them looks at Hiillos. They look at the village behind.',
    beaten: 'The wolves break and run north, and their howling sounds, for once, like the wind it came from.',
    victorious: 'The pack goes past the stone and into Väinölä, and nobody can stop them.',
  },
  pakkanen: {
    before: '"Little ember," says the Frost, and the stone cracks with cold. "I have put out bigger fires than you."',
    beaten: '"I remember the willow thicket," the Frost whispers, smaller now. "I was so small there..." and it is gone.',
    victorious: '"There," says the Frost, kindly almost. "Now you are like everything else. Cold."',
  },
  'hiisi-elk': {
    before: 'The elk paws the snow. It smells of rot and bog water, and its eyes are two lily seeds.',
    beaten: 'The elk stumbles, and falls apart into sticks and bark, and there is nothing at the stone but a heap of rotten wood.',
    victorious: 'The elk tramples Hiillos into the snow and goes crashing on towards the village.',
  },
  'pike-mother': {
    before: 'She comes up through the lake ice beside the stone, old and huge. "Where are my child\'s bones, singer?"',
    beaten: '"A song," she says. "My child became a song." And she sinks back into the dark water to dream of it.',
    victorious: '"Now you know," she says, "what it is to lose what you made." She sinks, and the ice closes.',
  },
  serpent: {
    before: 'The serpent rises out of the reeds, swaying, its eyes the fire Lempo gave it. It hisses without breathing.',
    beaten: 'Named, the serpent goes slack, and is only spittle drying on the snow.',
    victorious: 'The venom finishes what the serpent started. It slides away, back into the reeds, in no hurry at all.',
  },
  hounds: {
    before: 'The hounds come out of the trees one by one, and none of them makes a sound until they are all there.',
    beaten: 'The hounds yelp and scatter, and what is left of them is creaks and cracks in the night forest.',
    victorious: 'The hounds bay over Hiillos until the whole forest is baying with them.',
  },
  joukahainen: {
    before: '"So you are Väinölä\'s singer now?" Joukahainen laughs. "The old man hides, and sends a spark to sing for him. I know the beginning of everything. Do you?"',
    beaten: '"Enough!" Joukahainen is up to his knees in the snow, as if it were a bog. "Enough. I will trade you a word. Just let me go."',
    victorious: '"Tell the old man," Joukahainen says over Hiillos, "that I know what he did at sea. Everyone in the north knows."',
  },
  fevers: {
    before: 'Nine sparks circle the stone, hot and sick. Where they pass, the snow turns to sweat.',
    beaten: 'Named one by one, the fevers go out like coals in water, hissing their names.',
    victorious: 'The fevers settle on Hiillos, and then they go looking for the village.',
  },
  'iku-turso': {
    before: 'The sea is a long way off, but Iku-Turso comes anyway, dripping, and it is bigger every time you look.',
    beaten: '"I swore," it says, in a voice like the deep. "I swore, and they broke theirs first." It sinks into the snow as if into the sea.',
    victorious: 'Iku-Turso rises and rises until it blots out the stars, and it does not stop.',
  },
  kalma: {
    before: 'The smell reaches the stone before Kalma does. Then something with bones under its skin walks out of the dark.',
    beaten: 'Remembered, Kalma has nothing to eat. It folds up into the earth like a grave closing.',
    victorious: '"Everything comes to me in the end," says Kalma. "You only came early."',
  },
  swan: {
    before: 'The black swan glides up the snow as if it were water, singing. Your hands grow heavy listening.',
    beaten: 'The swan\'s song breaks off. It looks at Hiillos for a long time, then turns and swims back down to Tuonela.',
    victorious: 'The swan sings over Hiillos the song it has sung over every dead man. It is beautiful.',
  },
  tytti: {
    before: '"Someone always has to cross," says Tuoni\'s daughter, leaning on her oar. "Today it is you, little spark."',
    beaten: '"Not today, then." She pushes off into the dark. "But I keep a place in the boat. I always do."',
    victorious: '"Come," she says, and holds out her hand. "The river is calm tonight."',
  },
  // ------------------------------------------------ Act III, the Fells of Pohjola (docs/design/act3.md §4), and Louhi
  // Kullervo (runos 31-36), reframed by the human: nobody sends him, his own choices make him the enemy. `sung` is his
  // when his whole origin is sung and he lays down his sword.
  kullervo: {
    before: '"Nobody sent me," says Kullervo, and sets his sword point on the singing stone. "I came. This is the smith\'s land, and I settle my debts myself."',
    beaten: '"Then it ends the way it was always going to," he says, and walks back north alone, his sword dragging a line in the snow.',
    victorious: '"You should have stayed by your fire," Kullervo says over Hiillos. "I tell them all that. Nobody listens." He walks on south.',
    sung: 'Kullervo looks at the sword in the snow for a long time. "...It was mine to put down," he says. "Nobody ever told me that."',
  },
  // Runo 46: Otso, sent by Louhi against the herds.
  otso: {
    before: 'The bear comes down off the fell slowly, chest-deep in snow, and at the stone he stands up on his hind legs. He is taller than the longhouse door.',
    beaten: 'Otso drops to all fours and looks at Hiillos, almost puzzled. Then he turns and climbs back up into the dark, to finish his winter sleep.',
    victorious: 'The bear sniffs at Hiillos for a long time, then goes on towards the cattle sheds, as Louhi asked him to.',
  },
  // Runo 9: the hornet that poisoned the first steel.
  hornet: {
    before: 'The hornet is as big as a fist, and it hums a note you feel in your teeth. Where it flies, the iron in your pack grows warm.',
    beaten: 'The hornet drops into the snow, and the hum goes out of the air, and the iron in your pack is only iron again.',
    victorious: 'The hornet circles Väinölä once, slowly, choosing whose iron to poison first.',
  },
  // Runo 14: the blind herdsman Lemminkäinen left unsung.
  markahattu: {
    before: 'An old blind man in a dripping hat stands at the stone, a herding staff in one hand and something long and wet coiled in the other. "Sing about me," he says. "Go on. Nobody ever does."',
    beaten: '"You remembered I was there," says Märkähattu, and lowers the water-snake. "That is more than Lemminkäinen did." He feels his way home with his staff.',
    victorious: '"There," he says, wringing out his hat over Hiillos. "Now somebody in the south will remember me."',
  },
  // Runo 27: the Master of Pohjola, who fell in his own hall to an uninvited guest.
  'pohjola-master': {
    before: '"The last guest who came uninvited left me lying in my own hall," says the Master of Pohjola, and draws a long sword. "I have kept the door better since. Turn back, ember."',
    beaten: 'The Master lowers his sword and steps aside, like a host letting in a guest he did not ask for. "Go on, then," he says. "She is waiting for you."',
    victorious: '"Nobody comes into Pohjola uninvited," he says, and wipes his blade. "Nobody goes out again, either."',
  },
  // Runo 45: the maiden of pains, with her copper cauldron.
  kivutar: {
    before: 'A pale girl comes up the path with a copper cauldron, and everything she passes aches: the trees, the stones, your teeth. "Where does it hurt?" she asks kindly.',
    beaten: '"Oh," says Kivutar, as if you had reminded her of something. "Home." She tips her cauldron out on the snow and walks back to Kipuvuori with it empty.',
    victorious: '"There," she says, and stirs her cauldron. "Now I know where it hurts."',
  },
  // The finale at the Sampo shore (act3.md §5). `beaten` leads into the ending of steel; `sung` is the ending of song,
  // when the True Origin is sung to the eagle.
  louhi: {
    before: '"So Väinölä sends its ember," says Louhi, Mistress of Pohjola. "I have brought everyone you beat. Let us see what you learned from them."',
    beaten: 'Louhi falls onto the ice, an old woman again, and looks at Ilmarinen\'s chain for a long time.',
    victorious: '"Dark, then," says Louhi, and folds her wings over Hiillos. "Dark for as long as I remember. And I remember everything."',
    sung: 'The eagle\'s wings fold. Louhi listens to the end of the song, and says, "So. Somebody in the south can count."',
  },
};
