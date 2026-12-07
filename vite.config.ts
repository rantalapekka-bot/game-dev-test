import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
import { playlogServer } from './tools/playlog-server.ts';

/** The commit being played, with "+dirty" for uncommitted changes, so a play log says which version it came from. */
function buildId(): string {
  try {
    const commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
    const dirty = execSync('git status --porcelain', { encoding: 'utf8' }).trim() !== '';
    return dirty ? `${commit}+dirty` : commit;
  } catch {
    return 'unknown';
  }
}

export default defineConfig({
  // Relative base so the static build works from a GitHub Pages sub-path.
  base: './',
  build: { target: 'es2022', sourcemap: true },
  define: { __BUILD__: JSON.stringify(buildId()) },
  plugins: [playlogServer(process.cwd(), buildId)],
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
