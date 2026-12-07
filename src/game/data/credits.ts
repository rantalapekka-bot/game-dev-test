/**
 * The credits, shown from the title screen and copied into the README. Every third-party pack in ASSETS.md must be
 * credited here (tests/credits.test.ts checks), and a CC-BY asset's attribution text goes here word for word.
 */
export interface CreditSection {
  heading: string;
  lines: string[];
}

export const CREDITS: readonly CreditSection[] = [
  {
    heading: 'Made by',
    lines: ['Pekka Rantala: the idea, story, art direction and playtesting', 'Claude (Anthropic), working in Claude Code: the engine, code, tools and first drafts of the texts'],
  },
  {
    heading: 'The story',
    lines: ['Drawn from the Kalevala, the Finnish national epic that Elias Lönnrot compiled from folk poetry (1835, 1849)'],
  },
  {
    heading: 'Art, music and sound effects',
    lines: ['Ninja Adventure Asset Pack by Pixel-boy and AAA (CC0), pixel-boy.itch.io/ninja-adventure-asset-pack'],
  },
  {
    heading: 'Music',
    lines: [
      '"Iced Village" by TAD (CC-BY 4.0), opengameart.org/content/iced-village, re-encoded',
      '"And the Candles Burned Low Deep into the Night" by Elyvilon, from Full Moon Over Yuletide Eve (CC-BY 4.0), on opengameart.org, re-encoded',
    ],
  },
  {
    heading: 'Sound effects',
    lines: ['Casino Audio and RPG Audio by Kenney (CC0), kenney.nl', '"4 dry snow steps" by Iwan "qubodup" Gabovitch (CC0), opengameart.org/content/4-dry-snow-steps, made louder'],
  },
  {
    heading: 'Made for this game',
    lines: [
      "Hiisi's elk (from the pack's horse), Old Hilja's hut (from the pack's house), the Swan of Tuonela, the Pike's Mother, the singing stone and the map pieces: drawn in code",
      "Kullervo, Märkähattu, the Master of Pohjola, Kivutar, Louhi and Ilmarinen (from the pack's characters), Otso's portrait (from the pack's bear), Otso, Hiisi's hornet, Kivutar's cauldron and Louhi's eagle: drawn in code",
      "The para, the bone archer (from the pack's skeleton), Pohjola's sorcerer (from the pack's mage), the binding spell and the eagle's eyrie: drawn in code",
      "The kantele music, wind, chimes and the wolf's howl: synthesised in the browser",
      'The pixel font: made by hand',
    ],
  },
  {
    heading: 'Built with',
    lines: ['TypeScript, Vite, Vitest and Playwright'],
  },
];
