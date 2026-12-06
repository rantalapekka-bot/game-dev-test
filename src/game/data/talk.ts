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
  line('child-ember', 'child', (t) => t.embers >= 1, '"Hiillos sat by me and hummed something, and my hands got warm. Where did they learn it?"', true),
  line('child-sun', 'child', always, '"Where did the sun go? Did somebody take it? Who takes a sun?"'),
  line('child-warm', 'child', always, '"If I stand next to Hiillos I don\'t need my mittens. Don\'t tell my mother."'),
  line('child-dark', 'child', always, '"I\'m not scared of the dark. I\'m scared of what\'s in it. That\'s different."'),
  line('child-challenger', 'child', always, (t) => `"Hilja read the fire. She says it's ${t.challengerName} next. Is it big? Bigger than the longhouse?"`),

  // ------------------------------------------------ the hunter: the land, the dark, what is out there
  line('hunter-dark-recedes', 'hunter', (t) => t.wins >= 1, '"The dark drew back in the night, out east. I walked a mile on land nobody has seen since autumn. Wet land. Bog all the way."', true),
  line('hunter-vipunen', 'hunter', (t) => t.moon >= 4 && !t.vipunen, '"Out east there is a hill with trees on it, and the hill breathes. That is Vipunen\'s barrow. I did not go closer. You will, I suppose."', true),
  line('hunter-vipunen-woken', 'hunter', (t) => t.vipunen, '"You went in. Into him. And he spat you out. I have hunted bears for thirty winters, and I would not do that."', true),
  line('hunter-forge', 'hunter', (t) => t.buildings.smithy >= 2, '"Hear that forge? That is the sound of a village that means to stay."', true),
  line('hunter-gear', 'hunter', (t) => t.gear >= 2, '"Hiillos wears what you dig out of the snow, and it fits. Every time. Doesn\'t that strike you as strange?"', true),
  line('hunter-tracks', 'hunter', always, (t) => `"I found tracks by the bog this morning. ${t.challengerName}, Hilja says. I didn't follow them."`),
  line('hunter-wolves', 'hunter', always, '"If a wolf comes, wave your torch. They remember fire longer than they remember hunger."'),
  line('hunter-wisps', 'hunter', always, '"Don\'t follow the little lights. They are warm to look at and cold to touch."'),
  line('hunter-fires', 'hunter', always, '"The old campfires still burn out there. Nobody lights them. Nobody asks."'),

  // ------------------------------------------------ the old fisher: water, old songs, what the heroes won't say
  line('fisher-pike', 'fisher', (t) => t.challenger === 'pike-mother', '"I knew that pike. The great one of the rapids. Väinämöinen made a kantele of its jaw. Now its mother wants the jaw back, I think."', true),
  line('fisher-turso', 'fisher', (t) => t.challenger === 'iku-turso', '"Iku-Turso swore to Väinämöinen never to rise again. When monsters break their oaths, it is because someone broke one first."', true),
  line('fisher-sauna', 'fisher', (t) => t.buildings.sauna >= 1, '"Now that is a sauna. Löyly on the stones and the dark can wait outside. Steam is the oldest song there is."', true),
  line('fisher-act2', 'fisher', (t) => t.moon >= 4, '"The water under the ice runs east now. Towards Tuoni\'s river, if you believe the old songs. I believe them."', true),
  line('fisher-sea', 'fisher', (t) => t.moon >= 5, '"Ask Väinämöinen what he was doing out at sea last summer, with Ilmarinen and that Lemminkäinen. Go on. Watch him look at the fire."', true),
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
 * gloats or bargains, as in the Kalevala.
 */
export const CHALLENGER_TALK: Record<string, { before: string; beaten: string; victorious: string }> = {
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
};
