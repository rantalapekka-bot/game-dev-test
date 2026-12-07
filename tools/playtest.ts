/**
 * Automated smoke playtest: starts the Vite dev server, drives the game in headless Chromium through a whole moon
 * (title, board, workshop, duel), fails on any console error, page error or failed request, and saves screenshots
 * to screenshots/tmp/. It also checks that the play log of the full moon reached playtests/auto/.
 *
 *   npm run playtest            (uses seed "playtest")
 *   npm run playtest -- myseed
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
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
async function closePage(page: Page): Promise<{ session: string; types: string[] }> {
  const out = await page.evaluate(() => {
    window.__game!.log.flush();
    return { session: window.__game!.log.session, types: window.__game!.log.entries.map((e) => e.type) };
  });
  await page.waitForTimeout(300);
  await page.close();
  return out;
}

/**
 * Wait until a scene is the top one, the one taking input. Not merely on the stack: the Title stays under the pushed
 * Lore book, so "on the stack" returned before Escape had closed the book, and the Enter pressed next could land in
 * the same tick as the Escape, be taken by the closing book, and be lost (the flaky "Continue" timeout). Stack changes
 * are applied between ticks, so once the scene is on top, the next key pressed is seen by it.
 */
async function waitScene(page: Page, scene: string): Promise<void> {
  await page.waitForFunction((s) => window.__game?.scenes().at(-1) === s, scene, { timeout: 20000 });
}

/** Game coordinates (640x360) to page pixels. */
async function toPage(page: Page, gx: number, gy: number): Promise<{ x: number; y: number }> {
  const box = (await page.locator('canvas').boundingBox())!;
  return { x: box.x + ((gx + 0.5) / GAME_W) * box.width, y: box.y + ((gy + 0.5) / GAME_H) * box.height };
}
/**
 * After a duel: if Hiillos levelled up, the talent screen comes first. Learn a talent by clicking its box, then go on.
 * Returns whether the screen was shown.
 */
async function passGrow(page: Page, name: string, next: string): Promise<boolean> {
  await page.waitForFunction((n) => window.__game!.scenes().includes('Grow') || window.__game!.scenes().includes(n), next, { timeout: 20000 });
  if (!(await page.evaluate(() => window.__game!.scenes().includes('Grow')))) return false;
  await page.waitForTimeout(300);
  const before = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).c.hiillos.talents.length as number);
  const ox = Math.round((640 - 306) / 2);
  // The talent grid (hiillosPanel.ts TALENT_GRID): 3 branches by 4 tiers, and the whole box is the button.
  for (let i = 0; i < 12; i++) {
    await clickGame(page, ox + 8 + (i % 3) * 98 + 46, 26 + 64 + Math.floor(i / 3) * 56 + 26);
    await page.waitForTimeout(60);
    if ((await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).c.hiillos.talents.length as number)) > before) break;
  }
  await shot(page, name);
  const after = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).c.hiillos.talents.length as number);
  if (after <= before) problems.push('[grow] could not learn a talent on the talent screen after the duel');
  await clickGame(page, 320, 341);
  return true;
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
  // The credits: opened with the mouse, closed with Escape.
  await clickGame(page, 640 - 144, 17);
  await page.waitForTimeout(200);
  await shot(page, '01e-credits');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  console.log('Settings: the panel, and M mutes from anywhere');
  const master = () => page.evaluate(() => window.__game!.engine.audio.volumes.master);
  await clickGame(page, 640 - 52, 17);
  await page.waitForTimeout(200);
  await clickGame(page, 640 - 8 - 220 + 172 + 10, 32 + 22 + 9); // music +
  await page.waitForTimeout(200);
  await shot(page, '01c-title-settings');
  if ((await page.evaluate(() => window.__game!.engine.audio.volumes.music)) !== 0.8) problems.push('[settings] music + did not raise the volume');
  await page.keyboard.press('KeyM');
  await page.waitForTimeout(300);
  await shot(page, '01d-muted');
  if ((await master()) !== 0) problems.push('[settings] M did not mute');
  await page.keyboard.press('KeyM');
  await clickGame(page, 640 - 8 - 220 + 108 + 10, 32 + 22 + 9); // music back down
  await clickGame(page, 640 - 52, 17);
  await page.waitForTimeout(200);
  if ((await master()) === 0) problems.push('[settings] M did not unmute');

  console.log('Title -> Begin: the prologue');
  await clickGame(page, 320, 160);
  await waitScene(page, 'Board');
  await page.waitForTimeout(2000);
  await shot(page, '02-prologue-start');
  const scene = <T,>(src: string) => page.evaluate((code) => new Function('s', 'j', code)(window.__game!.engine.scenes.top, (window.__game!.engine.scenes.top as AnyScene).journey), src) as Promise<T>;
  if (await scene<boolean>('return j.bonfireLit')) problems.push('[prologue] the bonfire starts lit');
  if (!(await scene<boolean>('return s.storyOpen'))) problems.push('[prologue] the opening text is not in a story box');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await scene('s.autoStory = true');
  if (!(await scene<boolean>('const t = s.prologueTarget; return !!t && s.walkTo(t.x, t.y)'))) throw new Error('prologue: no forest to walk to');
  await page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).journey.route === null, null, { timeout: 20000 });
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(3400);
  if ((await scene<number>('return j.pack.wood')) < 3) problems.push('[prologue] gathering in the marked forest gave less than 3 wood');
  await scene('s.walkTo(j.map.village.x, j.map.village.y)');
  await page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).journey.bonfireLit === true, null, { timeout: 20000 });
  await scene('s.autoStory = false');
  await page.waitForTimeout(1600);
  await shot(page, '03-prologue-lit');
  // The closing pages (the v0.7 playtest asked who foretells the challengers and who Hiillos is): click on until
  // Väinämöinen speaks, then photograph his pages.
  for (let i = 0; i < 12 && (await scene<string | undefined>('return s.stories[0]?.speaker')) !== 'vainamoinen'; i++) {
    if (await scene<boolean>('return s.storyOpen')) await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
  }
  if ((await scene<string | undefined>('return s.stories[0]?.speaker')) !== 'vainamoinen') problems.push('[prologue] Väinämöinen never speaks');
  await shot(page, '03b-prologue-vainamoinen');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(600);
  await shot(page, '03c-prologue-hiillos');
  await scene('s.autoStory = true');
  await page.waitForTimeout(1500);
  await shot(page, '04-prologue-end');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).journey?.bonfireLit === true && (window.__game!.engine.scenes.top as AnyScene).journey.home.wood === 0, null, { timeout: 5000 });
  console.log('Prologue -> the first moon');
  await page.waitForTimeout(2000);
  await shot(page, '05-board-start');
  if (!(await scene<boolean>('return s.storyOpen'))) problems.push('[board] the omen is not in a story box');
  await scene('s.autoStory = true');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  await shot(page, '05b-board-paused-settings');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  const journey = <T,>(fn: string) => page.evaluate((src) => new Function('s', 'j', src)(window.__game!.engine.scenes.top, (window.__game!.engine.scenes.top as AnyScene).journey), fn) as Promise<T>;

  console.log('Board: walk with the keyboard');
  const x0 = await journey<number>('return j.at.x');
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(900);
  await page.keyboard.up('KeyD');
  const x1 = await journey<number>('return j.at.x');
  if (!(x1 > x0 + 0.5)) problems.push(`[input] holding D moved the apprentice from x ${x0} to ${x1}`);

  console.log('Board: click a forest to walk there');
  const forest = await journey<{ x: number; y: number; screen: { x: number; y: number } } | null>(`
    let best = null;
    for (let y = 0; y < j.map.height; y++) for (let x = 0; x < j.map.width; x++) {
      if (j.map.terrain.get(x, y) !== 1 || j.map.stock.get(x, y) <= 0 || !j.fog.isKnown(x, y)) continue;
      const d = Math.abs(x - j.pos.x) + Math.abs(y - j.pos.y);
      if (d >= 2 && (!best || d < best.d)) best = { x, y, d };
    }
    return best && { x: best.x, y: best.y, screen: s.tileOnScreen(best.x, best.y) };`);
  if (!forest) throw new Error('no forest in sight on day 1');
  await hoverGame(page, forest.screen.x, forest.screen.y);
  await page.waitForTimeout(500);
  await clickGame(page, forest.screen.x, forest.screen.y);
  await page.waitForTimeout(400);
  await shot(page, '06-board-click-route');
  await page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).journey.route === null, null, { timeout: 15000 });
  const reached = await journey<{ x: number; y: number }>('return j.pos');
  if (reached.x !== forest.x || reached.y !== forest.y) problems.push(`[rules] click route ended at ${reached.x},${reached.y}, not ${forest.x},${forest.y}`);

  console.log('Board: gather with E');
  // Keep the threats away for this step (they're checked on their own below): a bite would cancel the gather.
  await journey('for (const t of j.threats) t.state = "out"');
  await hoverGame(page, 300, 330);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(1500);
  await shot(page, '07-board-gathering');
  await page.waitForTimeout(2000);
  if ((await journey<number>('return j.pack.wood')) <= 0) problems.push('[rules] gathering with E put no wood in the pack');

  console.log('Board: a will-o-wisp, a sauna, and the cold');
  const posed = async (where: string, name: string) => {
    await journey(`
      const p = ${where};
      if (!p) return;
      j.at = { x: p.x + 0.5, y: p.y + 0.5 }; j.pos = { x: p.x, y: p.y }; j.route = null; j.busy = null;
      j.warmth = 100; // posing jumps around the map; don't let the cold end the day in the middle of it
      j.fog.reveal(p.x, p.y, 3);`);
    await page.waitForTimeout(700);
    await shot(page, name);
  };
  await posed("(() => { const w = j.threats.find((t) => t.kind === 'wisp'); return w && { x: Math.floor(w.home.x) + 4, y: Math.floor(w.home.y) }; })()", '08-board-wisp');
  await posed("j.map.sites.find((s) => s.kind === 'sauna')?.pos", '09-board-sauna');

  console.log('Board: a small find, the ember site and scouting');
  await journey('for (const t of j.threats) t.state = "out"');
  const act = async (name: string, seconds: number) => {
    await hoverGame(page, 300, 330);
    // E does the first action here: gathering comes before searching, so empty the tile (sites can lie on nodes).
    await journey('j.map.stock.set(j.pos.x, j.pos.y, 0)');
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(seconds * 1000 + 400);
    await shot(page, name);
  };
  await posed("j.map.sites.find((s) => s.kind === 'find')?.pos", '09b-board-find');
  await scene('s.autoStory = false');
  await act('09c-board-find-gear', 4);
  if (!(await journey<boolean>("return j.map.sites.filter((s) => s.kind === 'find').some((s) => s.searched)"))) problems.push('[rules] searching a find did nothing');
  // The campaign's first find always holds a piece of gear, worn at once.
  if ((await journey<number>('return Object.keys(j.gear ?? {}).length')) !== 1) problems.push('[gear] the first find held no gear');
  if (!(await journey<boolean>('return Object.values(j.worn ?? {}).some((w) => w)'))) problems.push('[gear] the found gear is not worn');
  if (!(await scene<boolean>('return s.storyOpen'))) problems.push('[board] the gear find is not in a story box');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await posed("j.map.sites.find((s) => s.kind === 'ember')?.pos", '09d-board-ember');
  await act('09e-board-ember-verse', 4);
  if ((await journey<number>('return j.origin.length')) !== 1) problems.push("[rules] the ember site gave no verse of Hiillos's origin");
  if (!(await scene<boolean>('return s.storyOpen'))) problems.push('[board] the ember verse is not in a story box');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await posed("j.map.sites.find((s) => s.kind === 'cairn')?.pos", '09e2-board-cairn');
  await act('09e3-board-cairn-origin', 4);
  if (!(await scene<boolean>('return s.storyOpen'))) problems.push('[board] the cairn did not tell its origin in a story box');
  const book = await page.evaluate(() => JSON.parse(localStorage.getItem('songs-of-origin:lore') ?? 'null') as { data: { origins: Record<string, number[]> } } | null);
  if (!book || Object.values(book.data.origins).every((l) => l.length === 0)) problems.push('[lore] the cairn was not written in the lore book');
  await page.keyboard.press('Enter');
  await journey('j.fragments = 0');
  await scene('s.autoStory = true');
  await posed(
    `(() => { for (let y = 1; y < j.map.height - 1; y++) for (let x = 1; x < j.map.width - 1; x++) if (j.map.terrain.get(x, y) === 5 && !j.map.sites.some((s) => s.pos.x === x && s.pos.y === y) && j.map.sites.every((s) => s.kind !== 'cairn' || Math.hypot(s.pos.x - x, s.pos.y - y) > 12)) return { x, y }; })()`,
    '09f-board-hill',
  );
  await act('09g-board-scouted', 2);
  if (!(await journey<boolean>('return j.guide'))) problems.push('[rules] scouting set no guide arrow');
  const arrow = await scene<{ x: number; y: number; ux: number; uy: number; target: { x: number; y: number } } | null>('return s.arrow');
  console.log('  arrow:', JSON.stringify(arrow));
  if (arrow) {
    // It must point from the arrow towards the cairn.
    const tx = arrow.target.x - arrow.x;
    const ty = arrow.target.y - arrow.y;
    if (tx * arrow.ux + ty * arrow.uy <= 0) problems.push('[board] the scouting arrow points away from the cairn');
  }
  await journey('j.warmth = 24'); // low enough for the frost, with room for a torch wave (10)
  await page.waitForTimeout(300);
  await page.keyboard.press('F3');
  await page.waitForTimeout(200);
  await shot(page, '10-board-cold-debug');
  await page.keyboard.press('F3');

  console.log('Board: combat (v0.10): the axe, the shield and a thief');
  // A wolf right beside the apprentice, to the east: a full-gauge swing must hurt it.
  await journey(
    "const w = j.threats.find((t) => t.kind === 'wolf'); w.x = j.at.x + 0.8; w.y = j.at.y; w.state = 'chase'; w.timer = 5; j.fight.fx = 1; j.fight.fy = 0; j.fight.gauge = 1; j.warmth = j.maxWarmth",
  );
  await page.keyboard.press('Space');
  await page.waitForTimeout(80);
  await shot(page, '10b-board-axe-swing');
  const wolfHp = await journey<number | undefined>("return j.threats.find((t) => t.kind === 'wolf').hp");
  if (wolfHp === undefined || wolfHp >= 3) problems.push(`[combat] a full swing at a wolf beside the apprentice did not hurt it (hp ${wolfHp})`);
  // The shield, raised against a lunge.
  await journey("const w = j.threats.find((t) => t.kind === 'wolf'); w.x = j.at.x + 1.2; w.y = j.at.y; w.state = 'crouch'; w.timer = 0.3; w.stun = 0");
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(700);
  await shot(page, '10c-board-shield-parry');
  await page.keyboard.up('ShiftLeft');
  // The shield facing north (the v0.9 Act I playtest: "when facing north, can't see shield at all").
  await journey("const w = j.threats.find((t) => t.kind === 'wolf'); w.x = j.at.x; w.y = j.at.y - 1.4; w.state = 'crouch'; w.timer = 0.3; w.stun = 0; j.fight.fx = 0; j.fight.fy = -1");
  await page.keyboard.down('ShiftLeft');
  await page.waitForTimeout(400);
  await shot(page, '10f-board-shield-north');
  await page.keyboard.up('ShiftLeft');
  // A para with an item from the pack, fleeing: strike it and the item comes back.
  await journey(
    "j.pack.wood = 2; const p = j.threats.find((t) => t.kind === 'para'); if (p) { p.x = j.at.x + 0.7; p.y = j.at.y; p.state = 'dart'; p.timer = 0.2; }",
  );
  await page.waitForTimeout(600);
  await shot(page, '10d-board-para');
  await journey("j.threats.forEach((t) => { t.state = 'out'; t.timer = 999; })"); // calm, for the shots that follow
  await page.waitForTimeout(200);

  console.log('Board: the plans panel (P)');
  await journey('j.words.push("Fire", "Bind", "Frost")');
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(200);
  if (!(await scene<boolean>('return s.plansOpen'))) problems.push('[input] P did not open the plans');
  await hoverGame(page, 18 + 3 * 70 + 10, 24 + 6 + 20 + 4); // the honey legend
  await page.waitForTimeout(500);
  await shot(page, '09h-board-plans');
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(100);
  if (await scene<boolean>('return s.plansOpen')) problems.push('[input] P did not close the plans');
  await journey('j.words.length = 0');

  console.log('Board: wave the torch with F');
  const w0 = await scene<number>('return j.warmth');
  await page.keyboard.press('KeyF');
  await page.waitForTimeout(100);
  if ((await scene<number>('return j.torchCooldown')) <= 0) problems.push('[input] F did not wave the torch');
  if ((await scene<number>('return j.warmth')) >= w0) problems.push('[rules] waving the torch cost no warmth');

  console.log('Board: sleep with R');
  // Camping costs 1 wood or iron and 1 food or honey from the pack (after the eighth playtest).
  await journey('j.pack.wood++; j.pack.food++');
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(300);
  // Away from home R opens the camp box (after the v0.9 Act I playtest): Enter is "Sleep here".
  await shot(page, '10e-board-camp-box');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  if ((await journey<number>('return j.day')) !== 2) problems.push('[rules] R did not end the day');
  if ((await journey<number>('return j.warmth')) < 95) problems.push('[rules] did not wake warm');

  console.log('Board: skip to the end of the moon (with a test haul at home)');
  await page.evaluate(() => {
    const s = window.__game!.engine.scenes.top as AnyScene;
    const j = s.journey;
    Object.assign(j.home, { wood: 12, food: 12, iron: 6, honey: 1 });
    j.words.push('Fire', 'Bind', 'Frost', 'Iron');
    j.fragments = 2;
    while (!j.moonOver) s.skipDay();
  });
  await page.waitForTimeout(500);
  await shot(page, '11-moon-end');
  await page.keyboard.press('Enter');

  console.log('Village: build, feast and learn');
  await waitScene(page, 'Village');
  const camp = <T,>(fn: string) => page.evaluate((src) => new Function('s', 'c', src)(window.__game!.engine.scenes.top, (window.__game!.engine.scenes.top as AnyScene).c), fn) as Promise<T>;
  // The village is walked about (v0.8): the apprentice comes in through the trees, and each place opens its own panel.
  await page.waitForFunction(() => !(window.__game!.engine.scenes.top as AnyScene).state.walking, null, { timeout: 5000 });
  await hoverGame(page, 12 + 276 + 32, 26 + 34 + 40); // the longhouse: its name, and a mark if something can be built
  await page.waitForTimeout(200);
  await shot(page, '12-village');
  // The keys walk.
  const before = await camp<{ x: number }>('return s.state');
  await page.keyboard.down('KeyA');
  await page.waitForTimeout(300);
  await page.keyboard.up('KeyA');
  if ((await camp<{ x: number }>('return s.state')).x >= before.x - 5) problems.push('[village] A did not walk the apprentice left');
  // Click Hiillos at the fire: the apprentice walks over, and their panel opens.
  await clickGame(page, 12 + 330 + 8, 26 + 168 + 8);
  await page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).state.open === 'hiillos', null, { timeout: 6000 }).catch(() => problems.push('[village] clicking Hiillos did not walk there and open their panel'));
  // Feed with the mouse once, then let the hook spend the rest.
  const xp0 = await camp<number>('return c.hiillos.xp');
  await clickGame(page, 406, 71); // the hearth's "Feed 1 food"
  await page.waitForTimeout(150);
  if ((await camp<number>('return c.hiillos.xp')) !== xp0 + 1) problems.push('[village] clicking "Feed 1 food" gave no XP');
  await shot(page, '13b-village-hiillos');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  if ((await camp<string | null>('return s.state.open')) !== null) problems.push('[village] Escape did not close the panel');
  await camp('s.autoSpend()');
  await page.waitForTimeout(60);
  await shot(page, '13-village-rising'); // new buildings rise out of the snow
  await page.waitForTimeout(900);
  await shot(page, '13-village-spent');
  await camp("s.visit('hall')");
  await page.waitForTimeout(200);
  await shot(page, '13a-village-longhouse');
  await camp('s.leave()');
  // Gear at the smithy: plant two more pieces, and wear the Felted Cloak with the mouse.
  await camp("for (const id of ['rune-staff', 'felted-cloak']) c.gear[id] ??= 1; c.gear['rune-staff'] = 2");
  await camp("s.visit('smithy')");
  await page.waitForTimeout(200);
  if ((await camp<string | null>('return c.worn.garment')) !== 'felted-cloak') {
    await clickGame(page, 84 + 2 * 182 + 26, 72 + 82 + 78 - 13); // the Felted Cloak's "Wear"
    await page.waitForTimeout(150);
    if ((await camp<string | null>('return c.worn.garment')) !== 'felted-cloak') problems.push('[gear] clicking "Wear" did not wear the Felted Cloak');
  }
  await shot(page, '13c-village-smithy');
  await camp('s.leave()');
  // Old Hilja's hut: the lore book, with the tale so far.
  await camp("s.visit('elder')");
  await waitScene(page, 'Lore');
  await page.waitForTimeout(200);
  await shot(page, '13d-village-hilja-lore');
  await page.keyboard.press('Escape');
  await waitScene(page, 'Village');
  const spent = await camp<{ talents: number; built: number }>('return { talents: c.hiillos.talents.length, built: Object.values(c.buildings).reduce((a, b) => a + b, 0) }');
  if (spent.talents < 1) problems.push('[village] no talent learned after the feast');
  if (spent.built < 2) problems.push('[village] nothing built');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Forge');
  await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).autoCraft());
  await page.waitForTimeout(300);
  await shot(page, '14-workshop');
  // The Water tab: its long card texts ran into each other before the Act II playtest of v0.10.
  await scene("s.tab = 'water'");
  await page.waitForTimeout(150);
  await shot(page, '14b-workshop-water');
  await scene("s.tab = 'fire'");
  // A late run's deck of 20+ kinds of card ran off the panel in the Act III playtest: show one that big.
  await scene(`
    s.savedWords = [...s.j.words]; s.savedCrafted = [...s.c.crafted];
    s.j.words.push('Fire', 'Bind', 'Iron', 'Mend', 'Water', 'Stone', 'Wolf', 'Sleep', 'Dawn', 'Deep', 'Bear', 'Frost', 'Copper', 'Storm');
    s.c.crafted.push('torch', 'tar-brand', 'pine-shield', 'iron-spear', 'trail-bread', 'sling-stone', 'fish-spear', 'birch-whisk', 'seine-net', 'iron-ward');`);
  await page.waitForTimeout(150);
  await shot(page, '14c-workshop-big-deck');
  await scene('s.j.words.length = 0; s.j.words.push(...s.savedWords); s.c.crafted.length = 0; s.c.crafted.push(...s.savedCrafted)');

  console.log('Duel');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Duel');
  const idle = () => page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).idle === true, null, { timeout: 20000 });
  await idle();
  await page.waitForTimeout(300);
  await shot(page, '15a-duel-opening'); // the challenger comes to the stone and speaks
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await hoverGame(page, 150, 300);
  await page.waitForTimeout(200);
  await shot(page, '15-duel-start');
  // Play the leftmost card with the mouse, then end the round with E.
  const hand0 = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).duel.hand.length as number);
  await clickGame(page, 60, 300);
  await page.waitForTimeout(150);
  const hand1 = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).duel.hand.length as number);
  if (hand1 !== hand0 - 1) problems.push(`[duel] clicking a card should play it (hand ${hand0} -> ${hand1})`);
  await page.waitForTimeout(400);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(450);
  await shot(page, '16-duel-foe-acts');
  // A lost duel ends the campaign (v0.8), so these duels are made sure wins: the challenger is left with 1 vitality.
  // The fall is tested on its own at the end.
  const finishDuel = async () => {
    for (let i = 0; i < 30; i++) {
      await idle();
      const done = await page.evaluate(() => {
        const s = window.__game!.engine.scenes.top as AnyScene;
        if (s.duel.outcome !== 'ongoing') return true;
        s.duel.foe.hp = Math.min(s.duel.foe.hp, 1);
        s.autoplayRound();
        return false;
      });
      if (done) break;
    }
    await idle();
    await page.waitForTimeout(300);
  };
  await finishDuel();
  await shot(page, '17-duel-result');
  await page.keyboard.press('Enter');
  if (!(await passGrow(page, '17b-grow', 'Board'))) problems.push('[grow] no talent screen after the first duel, though Hiillos levelled up');

  console.log('Moon 2');
  await waitScene(page, 'Board');
  await page.waitForTimeout(400);
  await shot(page, '18-moon2-start');
  const moon2 = await journey<{ moon: number; story: boolean; wood: number }>('return { moon: j.moon, story: s.storyOpen, wood: j.home.wood }');
  if (moon2.moon !== 2) problems.push(`[campaign] expected moon 2 after the first duel, got ${moon2.moon}`);
  if (!moon2.story) problems.push('[campaign] moon 2 did not open with the duel result and the omen');
  const saved = await page.evaluate(() => localStorage.getItem('songs-of-origin:campaign'));
  if (!saved || JSON.parse(saved).data.moon !== 2) problems.push('[save] no autosave of the campaign at the start of moon 2');
  await scene('s.autoStory = true');
  await page.waitForTimeout(400);
  await shot(page, '18b-moon2-village-built');
  await page.evaluate(() => {
    const s = window.__game!.engine.scenes.top as AnyScene;
    while (!s.journey.moonOver) s.skipDay();
  });
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await waitScene(page, 'Village');
  await page.waitForTimeout(300);
  await shot(page, '19-moon2-village');
  // Talk to the child by the fire: a win is news, said once.
  await clickGame(page, 12 + 266, 26 + 222 - 6);
  await page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).speaking === true, null, { timeout: 6000 }).catch(() => problems.push('[village] clicking the child did not walk there and talk'));
  await page.waitForTimeout(400);
  await shot(page, '19b-village-talk');
  const said = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).c.hintsSeen as string[]);
  if (!said.includes('talk:child-first-win')) problems.push(`[village] the child did not tell of the first win (heard: ${said.join(', ')})`);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  if (await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).speaking)) problems.push('[village] Enter did not end the talk');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Forge');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Duel');
  await finishDuel();
  await shot(page, '20-duel2-result');
  await page.keyboard.press('Enter');
  await passGrow(page, '20-grow', 'Board');

  console.log('Moon 3, the last of Act I, and Väinämöinen');
  await waitScene(page, 'Board');
  await page.waitForTimeout(300);
  if ((await journey<number>('return j.moon')) !== 3) problems.push('[campaign] expected moon 3 after the second duel');
  await scene('s.autoStory = true');
  await page.evaluate(() => {
    const s = window.__game!.engine.scenes.top as AnyScene;
    while (!s.journey.moonOver) s.skipDay();
  });
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await waitScene(page, 'Village');
  // Moon 3 leaves by the singing stone, walked to with a click, rather than by Enter.
  await clickGame(page, 12 + 62 + 24, 26 + 222 + 20);
  await waitScene(page, 'Forge');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Duel');
  await finishDuel();
  await shot(page, '20b-duel3-result');
  await page.keyboard.press('Enter');
  await passGrow(page, '20b-grow', 'Visit');
  await waitScene(page, 'Visit');
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(250);
    await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(300);
  await shot(page, '20c-act-end-visit');
  await page.keyboard.press('Enter');
  // v0.9: each act has its own land, and a short tale of the travel between them.
  const passTale = async (name: string) => {
    await waitScene(page, 'Tale');
    await page.waitForTimeout(300);
    await shot(page, name);
    await page.evaluate(() => {
      (window.__game!.engine.scenes.top as AnyScene).autoStory = true;
    });
  };
  const readVisit = async () => {
    await waitScene(page, 'Visit');
    for (let i = 0; i < 12; i++) {
      const more = await page.evaluate(() => {
        const s = window.__game!.engine.scenes.top as AnyScene;
        return s.shown < s.paragraphs.length;
      });
      if (!more) break;
      await page.keyboard.press('Enter');
      await page.waitForTimeout(300); // let the game take the key before looking again
    }
    await page.waitForTimeout(300);
  };
  await passTale('20e-travel-river');

  console.log('Act II: moon 4, the receding dark, and Vipunen');
  await waitScene(page, 'Board');
  await page.waitForTimeout(400);
  await shot(page, '23-moon4-start');
  const m4 = await journey<{ moon: number; act: number; open: number; barrow: boolean }>(
    "return { moon: j.moon, act: j.challenger.act, open: j.map.terrain.cells.findIndex((t, i) => i < j.map.width && t === 7), barrow: j.map.sites.some((s) => s.kind === 'barrow') }",
  );
  if (m4.moon !== 4) problems.push(`[campaign] expected moon 4 after Act I's visit, got ${m4.moon}`);
  if (m4.act !== 2) problems.push("[campaign] moon 4's challenger is not from Act II's pool");
  // v0.9: each act's land opens small again; the dark draws back with the wins in that act.
  if (m4.open > 29) problems.push(`[map] the dark should start over in a new act's land (it starts at column ${m4.open})`);
  if (!m4.barrow) problems.push("[map] no Vipunen's barrow in moon 4");
  // The last duel's result, then the omen: close every box.
  for (let i = 0; i < 4 && (await scene<boolean>('return s.storyOpen')); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(500);
  }
  await shot(page, '23a-moon4-new-land');
  await posed("j.map.sites.find((s) => s.kind === 'barrow')?.pos", '23b-board-barrow');
  // Vipunen sleeps until the smithy's iron staff wakes him (the quest after the eighth playtest).
  await act('23c-vipunen-asleep', 4);
  if (!(await journey<boolean>("return j.quests.includes('vipunen-found') && !j.words.includes('Deep')"))) problems.push('[rules] the first visit to the barrow should find Vipunen asleep');
  for (let i = 0; i < 3 && (await scene<boolean>('return s.storyOpen')); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
  }
  // As if the staff had been forged: search the barrow again.
  await journey("j.quests.push('vipunen-staff'); j.map.sites.find((s) => s.kind === 'barrow').searched = false");
  await act('23c-vipunen-belly', 4);
  if (!(await journey<boolean>("return j.words.includes('Deep') && j.words.includes('Bear')"))) problems.push("[rules] Vipunen's barrow gave no oldest words");
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await shot(page, '23d-long-night-origin');
  await page.keyboard.press('Enter');
  // The plans with every word known: all nine verses must fit.
  for (let i = 0; i < 3 && (await scene<boolean>('return s.storyOpen')); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
  }
  await journey("for (const w of ['Fire', 'Bind', 'Frost', 'Iron', 'Mend', 'Water', 'Stone', 'Wolf', 'Sleep', 'Dawn']) if (!j.words.includes(w)) j.words.push(w)");
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(300);
  await shot(page, '23e-plans-all-verses');
  await page.keyboard.press('KeyP');
  await page.waitForTimeout(200);
  const lore4 = await page.evaluate(() => JSON.parse(localStorage.getItem('songs-of-origin:lore') ?? 'null') as { data: { tale: string[] } } | null);
  if (!lore4?.data.tale.includes('belly')) problems.push("[lore] Vipunen's belly was not written into the tale");

  // Moons 4 to 6 (and 7 to 9), quickly: the end of each moon, the village, the workshop and the duel.
  const quickMoon = async (moon: number) => {
    await waitScene(page, 'Board');
    await page.waitForTimeout(300);
    if ((await journey<number>('return j.moon')) !== moon) problems.push(`[campaign] expected moon ${moon}`);
    await scene('s.autoStory = true');
    await page.evaluate(() => {
      const s = window.__game!.engine.scenes.top as AnyScene;
      while (!s.journey.moonOver) s.skipDay();
    });
    await page.waitForTimeout(400);
    await page.keyboard.press('Enter');
    await waitScene(page, 'Village');
    await page.keyboard.press('Enter');
    await waitScene(page, 'Forge');
    await page.keyboard.press('Enter');
    await waitScene(page, 'Duel');
    await page.waitForTimeout(500);
    if (moon === 5) await shot(page, '24-duel-act2');
    if (moon === 8) await shot(page, '24c-duel-act3');
    await finishDuel();
    if (moon === 6) await shot(page, '24b-duel6-result');
    await page.keyboard.press('Enter');
    await passGrow(page, `24-grow-${moon}`, moon % 3 === 0 ? 'Visit' : 'Board');
  };
  for (const moon of [4, 5, 6]) await quickMoon(moon);
  await readVisit();
  await shot(page, '25-act2-end');
  await page.keyboard.press('Enter');
  await passTale('25b-travel-fells');

  console.log('Act III: the Fells of Pohjola');
  await waitScene(page, 'Board');
  await page.waitForTimeout(400);
  for (let i = 0; i < 4 && (await scene<boolean>('return s.storyOpen')); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
  }
  await shot(page, '26-moon7-fells');
  const m7 = await journey<{ moon: number; act: number; land: string }>('return { moon: j.moon, act: j.challenger.act, land: j.map.land }');
  if (m7.moon !== 7) problems.push(`[campaign] expected moon 7 after Act II's travel, got ${m7.moon}`);
  if (m7.act !== 3) problems.push("[campaign] moon 7's challenger is not from Act III's pool");
  if (m7.land !== 'fells') problems.push(`[map] moon 7 is not on the fells (${m7.land})`);
  for (const moon of [7, 8, 9]) await quickMoon(moon);

  console.log("The finale: Ilmarinen's confession, the Last Night, the shore and Louhi");
  await readVisit();
  await shot(page, '27-act3-confession');
  await page.keyboard.press('Enter');
  await passTale('27b-last-night');
  await waitScene(page, 'Village');
  await page.waitForTimeout(400);
  await shot(page, '28-last-night-village');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Forge');
  await page.waitForTimeout(300);
  await shot(page, '28b-last-night-workshop');
  await page.keyboard.press('Enter');
  await passTale('28c-sampo-shore');
  await waitScene(page, 'Duel');
  await page.waitForTimeout(800);
  if ((await scene<string>('return s.duel.challenger.id')) !== 'louhi') problems.push('[finale] the duel at the shore is not against Louhi');
  await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).begin?.());
  await page.waitForTimeout(300);
  await shot(page, '29-duel-louhi');
  await finishDuel();
  await shot(page, '29b-louhi-result');
  await page.keyboard.press('Enter');
  await readVisit();
  await shot(page, '30-ending-steel');
  // The ending of song, the longest telling (it ran off its panel in the Act III playtest): every page of it.
  await page.evaluate(() => {
    const s = window.__game!.engine.scenes.top as AnyScene;
    const Visit = s.constructor as new (c: unknown, ending: string) => AnyScene;
    window.__game!.engine.scenes.push(new Visit(s.c, 'song'));
  });
  await page.waitForTimeout(300);
  // Each full page is kept: the canvas is captured before every press, and saved when the press turns the page.
  for (let i = 0, pageNo = 1; i < 20; i++) {
    const { more, start } = await scene<{ more: boolean; start: number }>('return { more: s.shown < s.paragraphs.length, start: s.pageStart }');
    if (!more) break;
    const before = await page.locator('canvas').screenshot();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    if ((await scene<number>('return s.pageStart')) !== start) {
      writeFileSync(join(outDir, `30b-ending-song-page${pageNo}.png`), before);
      console.log(`  screenshot: screenshots/tmp/30b-ending-song-page${pageNo++}.png`);
    }
  }
  await shot(page, '30c-ending-song-end');
  await page.evaluate(() => window.__game!.engine.scenes.pop());
  await page.waitForTimeout(200);
  await page.keyboard.press('Enter');
  await waitScene(page, 'Title');
  if ((await top(page)) !== 'Title') problems.push('[flow] expected the title after the campaign is won');
  if (await page.evaluate(() => localStorage.getItem('songs-of-origin:campaign'))) problems.push('[save] the save was not cleared when the campaign was won');
  await shot(page, '20d-title-after-act');
  const { session, types: logged } = await closePage(page);

  // The play log of that moon should be on disk, from the start of the journey to the end of the duel.
  const logFile = join(process.cwd(), 'playtests', 'auto', `${session}.jsonl`);
  const onDisk = existsSync(logFile) ? readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).type as string) : [];
  // The dev server stamps each new log with a 'session.build' line of its own (tools/playlog-server.ts).
  if (onDisk[0] !== 'session.build') problems.push('[playlog] the server did not stamp the build');
  const types = onDisk.filter((t) => t !== 'session.build');
  for (const t of ['session', 'journey.start', 'tile', 'route', 'action', 'night', 'moon.end', 'village.start', 'feast', 'village.done', 'forge.done', 'duel.start', 'duel.step', 'duel.end', 'moon.result', 'visit', 'act.end', 'tale', 'campaign.won'])
    if (!types.includes(t)) problems.push(`[playlog] ${logFile} has no "${t}" event`);
  console.log(`Play log: ${logFile} (${types.length} events)`);
  if (types.length !== logged.length) problems.push(`[playlog] the page logged ${logged.length} events but ${types.length} reached disk`);
  const missing = [...new Set(logged)].filter((t) => !types.includes(t));
  if (missing.length) problems.push(`[playlog] never reached disk: ${missing.join(', ')}`);

  for (const id of ['pakkanen', 'hiisi-elk', 'pike-mother', 'serpent', 'hounds', 'joukahainen', 'fevers', 'iku-turso', 'kalma', 'swan', 'tytti', 'kullervo', 'otso', 'hornet', 'markahattu', 'pohjola-master', 'kivutar', 'louhi']) {
    console.log(`Duel against ${id}`);
    page = await open(`scene=duel&challenger=${id}&origin=1`, 'Duel');
    await page.waitForTimeout(1500);
    if (id === 'joukahainen') await shot(page, '21-duel-joukahainen-opening');
    await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).begin());
    await hoverGame(page, 300, 300);
    await page.waitForTimeout(200);
    await shot(page, `21-duel-${id}`);
    await closePage(page);
  }

  console.log('A lost duel ends the campaign');
  page = await open('scene=board', 'Board');
  await page.waitForTimeout(300);
  await scene('s.autoStory = true');
  await page.evaluate(() => {
    const s = window.__game!.engine.scenes.top as AnyScene;
    while (!s.journey.moonOver) s.skipDay();
  });
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await waitScene(page, 'Village');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Forge');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Duel');
  for (let i = 0; i < 30; i++) {
    await page.waitForFunction(() => (window.__game!.engine.scenes.top as AnyScene).idle === true, null, { timeout: 20000 });
    const over = await page.evaluate(() => {
      const s = window.__game!.engine.scenes.top as AnyScene;
      if (s.duel.outcome !== 'ongoing') return true;
      s.duel.hero.hp = 1;
      s.duel.foe.hp = 999;
      s.autoplayRound();
      return false;
    });
    if (over) break;
  }
  await page.waitForTimeout(500);
  await shot(page, '26a-duel-lost');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Visit').catch(() => problems.push('[fall] a lost duel did not lead to the fall'));
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(250);
    await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(300);
  // The music streams: the fall's lament is asked for, and loads (a failed fetch fails the playtest anyway).
  const music = await page.evaluate(async () => {
    const e = window.__game!.engine;
    const buffer = e.music.current ? await e.assets.stream(e.music.current) : null;
    return { current: e.music.current, kept: e.assets.streams, decoded: buffer !== null };
  });
  if (music.current !== 'lament') problems.push(`[music] the fall plays ${music.current}, not the lament`);
  if (!music.decoded) problems.push('[music] the lament did not decode');
  if (music.kept.length > 3) problems.push(`[music] ${music.kept.length} tracks kept decoded: ${music.kept.join(', ')}`);
  console.log(`  music: ${music.current}; decoded: ${music.kept.join(', ')}`);
  await shot(page, '26b-fall');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Title').catch(() => problems.push('[fall] the fall did not end at the title'));
  if (await page.evaluate(() => localStorage.getItem('songs-of-origin:campaign'))) problems.push('[fall] the save was not cleared after the fall');
  await closePage(page);

  console.log('Title with a saved campaign: Continue');
  page = await open('', 'Title');
  await page.evaluate((sd) => {
    localStorage.setItem('songs-of-origin:campaign', JSON.stringify({ version: 1, savedAt: '', data: { seed: sd, moon: 2 } }));
    // A lore book from earlier campaigns, to show.
    localStorage.setItem('songs-of-origin:lore', JSON.stringify({ version: 1, savedAt: '', data: { origins: { wolves: [0, 1], pakkanen: [0, 1, 2] }, embers: ['fall'], tale: ['long-night'] } }));
  }, seed);
  await page.reload();
  await waitScene(page, 'Title');
  await page.waitForTimeout(300);
  await shot(page, '01b-title-continue');
  // The lore book keeps what earlier pages of this browser found (cairns and embers), across campaigns.
  await clickGame(page, 68, 17);
  await waitScene(page, 'Lore');
  // The book's tabs (Tale, I, II, III, Hilja): the first tab button is at (30, 40), 34 pixels apart.
  const chapter = (kind: string, id?: string, pg = 0) =>
    page.evaluate(([k, i, p]) => {
      const lore = window.__game!.engine.scenes.top as AnyScene;
      lore.showChapter(lore.indexOf(k, i), p);
    }, [kind, id, pg] as const);
  await clickGame(page, 20 + 10 + 34 + 16, 16 + 24 + 8); // the Act I tab
  await page.waitForTimeout(300);
  await shot(page, '22-lore-book');
  await chapter('hiillos');
  await page.waitForTimeout(200);
  await shot(page, '22b-lore-book-hiillos');
  await chapter('tale', undefined, 1); // The Long Night, its second page
  await page.waitForTimeout(200);
  await shot(page, '22c-lore-book-tale');
  await chapter('tally');
  await page.waitForTimeout(200);
  await shot(page, '22d-lore-book-tally');
  await page.keyboard.press('Escape');
  await waitScene(page, 'Title');
  await page.keyboard.press('Enter');
  await waitScene(page, 'Board');
  const continued = await page.evaluate(() => (window.__game!.engine.scenes.top as AnyScene).journey.moon as number);
  if (continued !== 2) problems.push(`[save] Continue started moon ${continued}, not the saved moon 2`);
  await closePage(page);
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
