/**
 * Automated smoke playtest: starts the Vite dev server, drives the game in headless Chromium through a whole moon
 * (title, board, workshop, duel), fails on any console error, page error or failed request, and saves screenshots
 * to screenshots/tmp/. It also checks that the play log of the full moon reached playtests/auto/.
 *
 *   npm run playtest            (uses seed "playtest")
 *   npm run playtest -- myseed
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { createServer } from 'vite';

const seed = process.argv[2] ?? 'playtest';
const outDir = join(process.cwd(), 'screenshots', 'tmp');
mkdirSync(outDir, { recursive: true });
const GAME_W = 640;
const GAME_H = 360;

const problems: string[] = [];
const server = await createServer({ server: { port: 5199, strictPort: false }, logLevel: 'error' });
await server.listen();
const base = server.resolvedUrls?.local[0] ?? 'http://localhost:5199/';
const browser = await chromium.launch();

// The page's scene objects, seen loosely (the playtest only pokes at a few test hooks).
/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyScene = any;

async function open(query: string, scene: string): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`[console] ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`[request] ${r.url()} ${r.failure()?.errorText}`));
  await page.goto(`${base}?seed=${seed}&${query}`);
  await waitScene(page, scene);
  return page;
}

/** Send the page's waiting play log events, then close it (Playwright's close doesn't fire pagehide). */
async function closePage(page: Page): Promise<string> {
  const session = await page.evaluate(() => {
    window.__game!.log.flush();
    return window.__game!.log.session;
  });
  await page.waitForTimeout(300);
  await page.close();
  return session;
}

async function waitScene(page: Page, scene: string): Promise<void> {
  await page.waitForFunction((s) => window.__game?.scenes().includes(s), scene, { timeout: 20000 });
}

/** Game coordinates (640x360) to page pixels. */
async function toPage(page: Page, gx: number, gy: number): Promise<{ x: number; y: number }> {
  const box = (await page.locator('canvas').boundingBox())!;
  return { x: box.x + ((gx + 0.5) / GAME_W) * box.width, y: box.y + ((gy + 0.5) / GAME_H) * box.height };
}
async function clickGame(page: Page, gx: number, gy: number): Promise<void> {
  const p = await toPage(page, gx, gy);
  await page.mouse.click(p.x, p.y);
}
async function hoverGame(page: Page, gx: number, gy: number): Promise<void> {
  const p = await toPage(page, gx, gy);
  await page.mouse.move(p.x, p.y);
}

async function shot(page: Page, name: string): Promise<void> {
  await page.locator('canvas').screenshot({ path: join(outDir, `${name}.png`) });
  console.log(`  screenshot: screenshots/tmp/${name}.png`);
}

const top = (page: Page) => page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).name as string);

try {
  console.log('Title screen');
  let page = await open('', 'Title');
  await page.waitForTimeout(800);
  await shot(page, '01-title');

  console.log('Title -> Begin a moon');
  await clickGame(page, 320, 160);
  await waitScene(page, 'Board');
  await page.waitForTimeout(2000);
  await shot(page, '02-board-start');

  console.log('Board: walk to the furthest reachable forest (or any tile), with the path preview');
  const pick = () =>
    page.evaluate(() => {
      const s = window.__game!.engine.scenes.top as AnyScene;
      const j = s.journey;
      let best: { x: number; y: number; cost: number; forest: boolean } | null = null;
      for (const [i, cost] of s.reach.cost as Map<number, number>) {
        if (cost === 0) continue;
        const x = i % j.map.width;
        const y = Math.floor(i / j.map.width);
        const forest = j.map.terrain.get(x, y) === 1 && j.map.stock.get(x, y) > 0;
        const score = (forest ? 100 : 0) + cost;
        if (!best || score > (best.forest ? 100 : 0) + best.cost) best = { x, y, cost, forest };
      }
      return best ? { ...best, screen: s.tileOnScreen(best.x, best.y), stamina: j.stamina } : null;
    });
  const target = await pick();
  if (!target) throw new Error('no reachable tile on day 1');
  await hoverGame(page, target.screen.x, target.screen.y);
  await page.waitForTimeout(700);
  await shot(page, '03-board-path-preview');
  await clickGame(page, target.screen.x, target.screen.y);
  await page.waitForTimeout(1500);
  const after = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).journey.stamina as number);
  if (after !== target.stamina - target.cost) problems.push(`[rules] stamina ${after}, expected ${target.stamina - target.cost}`);

  console.log('Board: first action (gather), then end the day');
  await clickGame(page, 550, 52);
  await page.waitForTimeout(400);
  await hoverGame(page, 300, 200);
  await page.waitForTimeout(300);
  await shot(page, '04-board-after-gather');
  await page.keyboard.press('KeyE'); // camp if there is wood
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const s = window.__game!.engine.scenes.top as AnyScene;
    if (s.journey.day === 1) s.skipDay();
  });
  await page.waitForTimeout(1900);
  await page.keyboard.press('F3');
  await page.waitForTimeout(200);
  await shot(page, '05-board-day2-debug');
  await page.keyboard.press('F3');

  console.log('Board: skip to the end of the moon (with a test haul at home)');
  await page.evaluate(() => {
    const s = window.__game!.engine.scenes.top as AnyScene;
    const j = s.journey;
    Object.assign(j.home, { wood: 4, food: 2, iron: 3, honey: 1 });
    j.words.push('Fire', 'Bind', 'Frost', 'Iron');
    j.fragments = 2;
    while (!j.moonOver) s.skipDay();
  });
  await page.waitForTimeout(500);
  await shot(page, '06-moon-end');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Forge');
  await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).autoCraft());
  await page.waitForTimeout(300);
  await shot(page, '07-workshop');

  console.log('Duel');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Duel');
  const idle = () => page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).idle === true, null, { timeout: 20000 });
  await idle();
  await page.waitForTimeout(300);
  await hoverGame(page, 150, 300);
  await page.waitForTimeout(200);
  await shot(page, '08-duel-start');
  // Play the leftmost card with the mouse, then end the round with E.
  const hand0 = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).duel.hand.length as number);
  await clickGame(page, 60, 300);
  await page.waitForTimeout(150);
  const hand1 = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).duel.hand.length as number);
  if (hand1 !== hand0 - 1) problems.push(`[duel] clicking a card should play it (hand ${hand0} -> ${hand1})`);
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(450);
  await shot(page, '09-duel-foe-acts');
  for (let i = 0; i < 30; i++) {
    await idle();
    const done = await page.evaluate(() => {
      const s = window.__game!.engine.scenes.top as AnyScene;
      if (s.duel.outcome !== 'ongoing') return true;
      s.autoplayRound();
      return false;
    });
    if (done) break;
  }
  await idle();
  await page.waitForTimeout(300);
  await shot(page, '10-duel-result');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Title');
  if ((await top(page)) !== 'Title') problems.push('[flow] expected the title after the duel');
  const session = await closePage(page);

  // The play log of that moon should be on disk, from the start of the journey to the end of the duel.
  const logFile = join(process.cwd(), 'playtests', 'auto', `${session}.jsonl`);
  const types = existsSync(logFile) ? readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).type as string) : [];
  for (const t of ['session', 'journey.start', 'move', 'night', 'moon.end', 'forge.done', 'duel.start', 'duel.step', 'duel.end'])
    if (!types.includes(t)) problems.push(`[playlog] ${logFile} has no "${t}" event`);
  console.log(`Play log: ${logFile} (${types.length} events)`);

  for (const id of ['pakkanen', 'hiisi-elk']) {
    console.log(`Duel against ${id}`);
    page = await open(`scene=duel&challenger=${id}&origin=1`, 'Duel');
    await page.waitForTimeout(1500);
    await hoverGame(page, 300, 300);
    await page.waitForTimeout(200);
    await shot(page, `11-duel-${id}`);
    await closePage(page);
  }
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
