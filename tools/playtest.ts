/**
 * Automated smoke playtest: starts the Vite dev server, drives the game in headless Chromium,
 * fails on any console error, page error or failed request, and saves screenshots to screenshots/tmp/.
 *
 *   npm run playtest            (uses seed "playtest")
 *   npm run playtest -- myseed
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

const seed = process.argv[2] ?? 'playtest';
const outDir = join(process.cwd(), 'screenshots', 'tmp');
mkdirSync(outDir, { recursive: true });

const problems: string[] = [];
const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls?.local[0] ?? 'http://localhost:5199/';
const browser = await chromium.launch();

async function open(query: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`[console] ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`[request] ${r.url()} ${r.failure()?.errorText}`));
  await page.goto(`${base}?seed=${seed}&${query}`);
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 15000 });
  return page;
}

/** Click at game coordinates (320x180), converting to page pixels. */
async function clickGame(page: Page, gx: number, gy: number): Promise<void> {
  const box = (await page.locator('canvas').boundingBox())!;
  await page.mouse.click(box.x + ((gx + 0.5) / 320) * box.width, box.y + ((gy + 0.5) / 180) * box.height);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: join(outDir, `${name}.png`) });
  console.log(`  screenshot: screenshots/tmp/${name}.png`);
}

const scenesOf = (page: Page) => page.evaluate(() => window.__game!.scenes());

try {
  console.log('Title screen');
  let page = await open('');
  await page.waitForTimeout(600);
  await shot(page, '01-title');

  console.log('Title -> Begin a moon');
  await clickGame(page, 160, 107);
  await page.waitForTimeout(400);
  if (!(await scenesOf(page)).includes('Board')) problems.push(`[flow] expected Board scene, got ${await scenesOf(page)}`);
  await shot(page, '02-board-start');

  console.log('Board: walk and act for a few days');
  // Move right then down from the village, ending each day with "End day" (E).
  const moves: [number, number][] = [[16, 0], [0, 16], [-16, 0], [0, -16], [16, 16]];
  for (const [dx, dy] of moves) {
    await clickGame(page, 160 + 8 + dx, 90 + dy);
    await page.waitForTimeout(500);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(150);
  }
  await page.keyboard.press('F3'); // debug overlay on
  await page.waitForTimeout(300);
  await shot(page, '03-board-after-days');
  await page.close();

  console.log('Contest replay (wolves, x4 speed)');
  page = await open('scene=contest&challenger=wolves&origin=1');
  await page.waitForTimeout(2200);
  await shot(page, '04-contest-mid');
  await clickGame(page, 258, 170); // x4
  await page.waitForFunction(() => true);
  await page.waitForTimeout(8000);
  await shot(page, '05-contest-later');
  await clickGame(page, 298, 170); // skip (no-op if finished)
  await page.waitForTimeout(500);
  await shot(page, '06-contest-result');
  await page.close();

  console.log('Full moon: end 20 days, then face the challenger');
  page = await open('scene=board');
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(300);
  await shot(page, '07-moon-summary');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  if (!(await scenesOf(page)).includes('Contest')) problems.push(`[flow] expected Contest after moon end, got ${await scenesOf(page)}`);
  await page.close();
} catch (err) {
  problems.push(`[playtest] ${err instanceof Error ? err.stack : String(err)}`);
} finally {
  await browser.close();
  await server.close();
}

if (problems.length > 0) {
  console.error(`\nPLAYTEST FAILED (${problems.length} problem(s)):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log('\nPlaytest passed: no console errors, page errors or failed requests.');
