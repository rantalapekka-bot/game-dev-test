import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sources(p) : /\.(ts|md)$/.test(f) ? [p] : [];
  });
}

describe('source text', () => {
  // v0.8: an edit script read as the wrong encoding turned "Väinölä" into "VÃ¤inÃ¶lÃ¤" in a player-facing line.
  it('has no UTF-8 read as Latin-1 (mojibake)', () => {
    const bad = sources('src').filter((p) => /Ã[\u0080-¿]|Â[\u0080-¿]|�/.test(readFileSync(p, 'utf8')));
    expect(bad).toEqual([]);
  });
});
