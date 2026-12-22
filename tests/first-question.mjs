// Seconds from the one command to a waiting question drawn in the hangar, on the made-up fleet.
//
//   node tests/first-question.mjs [picture.png]
//
// Needs Playwright with Chromium: PLAYWRIGHT_MODULE and CHROMIUM as in tests/browser.mjs. PORT is
// the port to serve on. It runs bin/herdr-world.mjs demo as a visitor would, opens the page in a
// new browser, goes into the hangar as soon as it lets one in, and prints when each came. Say the
// load on the machine beside any figure: it prints that too.
import { spawn } from 'node:child_process';
import { loadavg } from 'node:os';
import { fileURLToPath } from 'node:url';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const picture = process.argv[2];
const load = loadavg()[0].toFixed(1);
const began = performance.now();
const at = () => ((performance.now() - began) / 1000).toFixed(1) + ' s';
const child = spawn(process.execPath, [fileURLToPath(new URL('../bin/herdr-world.mjs', import.meta.url)), 'demo', '--no-open', ...(process.env.PORT ? ['--port', process.env.PORT] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
let browser = null;
try {
  const base = await new Promise((resolve, reject) => {
    let said = '';
    child.stdout.on('data', (chunk) => {
      said += chunk;
      const found = said.match(/open +(http:\S+)/);
      if (found) resolve(found[1]);
    });
    child.on('close', () => reject(new Error('the demo stopped at start-up')));
  });
  console.log('served            ' + at());
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: process.platform === 'darwin' ? ['--use-gl=angle', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.locator('#session-list [role="option"]').first().waitFor({ timeout: 180000 });
  await page.waitForFunction(() => /need/.test(document.getElementById('enter-line').textContent), null, { timeout: 180000 });
  console.log('question listed   ' + at());
  await page.locator('#enter-go:enabled').click({ timeout: 180000 });
  console.log('in the hangar     ' + at());
  await page.waitForFunction(() => {
    const world = window.herdrWorld;
    if (!world?.fleet.holograms().length) return false;
    window.drawnFrom ??= world.renderer.info.render.frame;
    return world.renderer.info.render.frame > window.drawnFrom + 1;
  }, null, { timeout: 180000 });
  console.log('question drawn    ' + at() + '   (load ' + load + ' at the start, ' + loadavg()[0].toFixed(1) + ' now)');
  if (picture) await page.screenshot({ path: picture });
  if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
} catch (error) {
  console.error('FAILED: ' + error.message);
  process.exitCode = 1;
} finally {
  await browser?.close();
  child.kill();
}
