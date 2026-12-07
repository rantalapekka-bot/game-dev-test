import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

/**
 * Dev-server plugin that receives play log batches (see src/engine/playlog.ts) and appends them to
 * playtests/<session>.jsonl. Sessions from automated browsers (Playwright) go to playtests/auto/.
 * Only active under `npm run dev`; the production build has no endpoint and logs nothing to disk.
 */
export const PLAYLOG_ENDPOINT = '/__playlog';
const SESSION = /^[A-Za-z0-9_-]{1,80}$/;
const MAX_BODY = 1 << 20;

/**
 * `buildId` is asked again for each new session: the page's own `__BUILD__` is fixed when the dev server starts, so a
 * server left running across commits stamped old ids (the human's Act II session said a3da0a1 while playing 6ad2e39).
 */
export function playlogServer(root: string, buildId?: () => string): Plugin {
  return {
    name: 'playlog-server',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(PLAYLOG_ENDPOINT, (req, res) => {
        const url = new URL(req.url ?? '', 'http://localhost');
        const session = url.searchParams.get('session') ?? '';
        if (req.method !== 'POST' || !SESSION.test(session)) {
          res.statusCode = 400;
          res.end();
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        req.on('data', (c: Buffer) => {
          size += c.length;
          if (size <= MAX_BODY) chunks.push(c);
        });
        req.on('end', () => {
          if (size > MAX_BODY) {
            res.statusCode = 413;
            res.end();
            return;
          }
          const dir = session.startsWith('auto') ? join(root, 'playtests', 'auto') : join(root, 'playtests');
          mkdirSync(dir, { recursive: true });
          const file = join(dir, `${session}.jsonl`);
          if (buildId && !existsSync(file)) appendFileSync(file, `${JSON.stringify({ t: 0, type: 'session.build', build: buildId() })}
`);
          appendFileSync(file, Buffer.concat(chunks));
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}
