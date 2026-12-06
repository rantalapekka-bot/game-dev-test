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
    heading: 'Made for this game',
    lines: [
      "Hiisi's elk (from the pack's horse), Old Hilja's hut (from the pack's house), the Swan of Tuonela, the Pike's Mother, the singing stone and the map pieces: drawn in code",
      'The kantele music, wind, footsteps and chimes: synthesised in the browser',
      'The pixel font: made by hand',
    ],
  },
  {
    heading: 'Built with',
    lines: ['TypeScript, Vite, Vitest and Playwright'],
  },
];
