import type { Assets } from '../../engine/assets';
import type { BitmapFont } from '../../engine/font';
import type { Gfx } from '../../engine/gfx';
import { SPEAKERS } from '../data/story';
import { PAL } from '../palette';
import type { JourneyMsg } from '../systems/journey';

/**
 * The story box's layout: who speaks (a portrait), the narration, the story itself set apart in an inset (speech, an
 * origin, a verse), and a quieter note. The v0.7 playtest asked for the story to stand out from the advice around it.
 */
export interface StoryLayout {
  w: number;
  h: number;
  /** The text column's left edge and width, relative to the box. */
  col: number;
  colW: number;
  textH: number;
  quoteH: number;
  noteH: number;
}

const PAD = 12;
const FACE = 38;
/** The portrait column's width: room for the longest name ("Väinämöinen") under the face. */
const FACE_COL = 64;
const GAP = 8;
/** The quote's inset padding. */
const INSET = 6;

/** What a story box shows: a journey message, or a page of the tale in the lore book. */
export type StoryText = Pick<JourneyMsg, 'text' | 'speaker' | 'quote' | 'note'> & { tone?: JourneyMsg['tone'] };

export function storyLayout(font: BitmapFont, m: StoryText, maxH: number): StoryLayout {
  const rich = !!(m.speaker || m.quote || m.note);
  const w = rich ? 400 : 340;
  const col = m.speaker ? 6 + FACE_COL + 8 : PAD;
  const colW = w - col - PAD;
  const height = (s: string | undefined, width: number) => (s ? font.metrics.blockHeight(font.wrap(s, width).length) : 0);
  const textH = height(m.text, colW);
  const quoteH = m.quote ? height(m.quote, colW - INSET * 2) + INSET * 2 : 0;
  const noteH = height(m.note, colW);
  let content = textH + (quoteH ? GAP + quoteH : 0) + (noteH ? GAP + noteH : 0);
  if (m.speaker) content = Math.max(content, FACE + 14);
  // Size the box to the text, so a long text never runs under the button (the v0.6 playtest's screenshot).
  const h = Math.min(maxH - 4, Math.max(110, content + 64));
  return { w, h, col, colW, textH, quoteH, noteH };
}

export function drawStory(g: Gfx, assets: Assets, m: StoryText, l: StoryLayout, x: number, y: number): void {
  const top = y + 24;
  if (m.speaker) {
    const who = SPEAKERS[m.speaker];
    const cx = x + 6 + FACE_COL / 2;
    g.fillRect(cx - FACE / 2 - 1, top - 1, FACE + 2, FACE + 2, PAL.copper);
    g.image(assets.image(who.face), 0, 0, FACE, FACE, cx - FACE / 2, top);
    g.text(who.label ?? who.name.split(' ').at(-1)!, cx, top + FACE + 4, { color: PAL.amber, align: 'center', shadow: PAL.void });
  }
  let cy = top;
  const cx = x + l.col;
  g.text(m.text, cx, cy, { color: m.tone === 'omen' && !m.speaker ? PAL.copper : PAL.white, maxWidth: l.colW, shadow: PAL.void });
  cy += l.textH;
  if (m.quote) {
    cy += GAP;
    g.fillRect(cx, cy, l.colW, l.quoteH, PAL.night0);
    g.fillRect(cx, cy, 2, l.quoteH, PAL.copper);
    g.text(m.quote, cx + INSET + 2, cy + INSET, { color: PAL.gold, maxWidth: l.colW - INSET * 2, shadow: PAL.void });
    cy += l.quoteH;
  }
  if (m.note) {
    cy += GAP;
    g.text(m.note, cx, cy, { color: PAL.dim, maxWidth: l.colW, shadow: PAL.void });
  }
}
