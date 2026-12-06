import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { CREDITS } from '../src/game/data/credits';

describe('the credits', () => {
  it('credit every third-party pack in ASSETS.md, with its authors and license', () => {
    const register = readFileSync('ASSETS.md', 'utf8');
    const section = (heading: string) => register.split(heading)[1]!.split('\n## ')[0]!;
    const table = section('## Original third-party files') + section('## Third-party files we changed');
    const rows = table
      .split('\n')
      .filter((l) => l.startsWith('|') && !l.startsWith('| Asset') && !l.startsWith('|---'))
      .map((l) => l.split('|').map((c) => c.trim()));
    expect(rows.length).toBeGreaterThan(0);
    const text = CREDITS.flatMap((s) => s.lines).join('\n');
    for (const [, pack, author, , license] of rows) {
      expect(text, `${pack} is not in the credits`).toContain(pack!);
      expect(text, `${pack}'s authors are not in the credits`).toContain(author!);
      expect(text, `${pack}'s license is not in the credits`).toContain(license!.split(' ')[0]!);
    }
  });
});
