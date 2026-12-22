// Records every picture and film in the README, from the made-up fleet and nothing else.
//
//   node docs/record/record.mjs [--out <folder>] [--only hero,hangar] [--port <port>]
//
// It starts the demo standing still, so each run shows the same sessions at the same moment, opens
// it in one headless browser, takes one shot after another (docs/record/shots.mjs) and encodes
// them once the browser is shut. Without --out the files go to a new folder, which it names;
// --out docs/media replaces the README's own. It needs Playwright with Chromium (PLAYWRIGHT_MODULE
// and CHROMIUM as in tests/browser.mjs) and an ffmpeg with libsvtav1, libwebp and libx264 (FFMPEG).
//
// A film is not taken as it plays: the page's clock is stopped, moved on by one frame's time, and
// the frame is taken, so its motion is even however slow the machine is.
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { loadavg, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { startDemo } from '../../demo/start.mjs';
import { SHOTS } from './shots.mjs';

const FPS = 30;
const LIMIT = { timeout: 180000 };
// The sky outside is set by the clock (world/space.js): the sun comes round about every eleven
// minutes, and low over the hall it whites out the floor. Each shot is taken from the same moment
// of that round, the first at least one round after the sessions stopped, so they have waited a while.
const ROUND = 1 / (1 / (300 * (Math.hypot(780, 520, 1520) / (400 * 2.7)) ** 1.5) - 1 / 43200);   // seconds: the hangar's orbit, less the giant's year
const GOOD = 1797920620;                            // a moment with the hall well lit, seconds since the epoch
const skyTime = (since) => (GOOD + Math.ceil((since / 1000 + ROUND - GOOD) / ROUND) * ROUND) * 1000;
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const args = process.argv.slice(2);
const option = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : null);
const only = option('--only')?.split(',');
const port = Number(option('--port') ?? 0);
const given = option('--out');
const makes = (shot) => [shot.name, ...(shot.stills ?? [])];
const wanted = SHOTS.filter((shot) => !only || makes(shot).some((name) => only.includes(name)));
const unknown = [...args, ...(only ?? []).filter((name) => !SHOTS.some((shot) => makes(shot).includes(name)))];
if (unknown.length) {
  console.error('FAILED: not known: ' + unknown.join(' ') + '\nThe shots: ' + SHOTS.flatMap(makes).join(' '));
  process.exit(1);
}
const encoders = execFileSync(FFMPEG, ['-hide_banner', '-v', 'error', '-encoders'], { encoding: 'utf8' });
const lacking = ['libsvtav1', 'libwebp', 'libx264'].filter((name) => !encoders.includes(name));
if (lacking.length) {
  console.error('FAILED: ' + FFMPEG + ' has no ' + lacking.join(' or ') + '; set FFMPEG to one that has');
  process.exit(1);
}
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

const out = given ? resolve(given) : mkdtempSync(join(tmpdir(), 'herdr-world-media-'));
mkdirSync(out, { recursive: true });
const scratch = mkdtempSync(join(tmpdir(), 'herdr-world-record-'));
const began = Date.now();
const say = (text) => console.log(((Date.now() - began) / 1000).toFixed(0).padStart(4) + ' s  ' + text);
const stills = [];                                  // { name, file }
const films = [];                                   // { name, file }
const failed = [];

// One page on the demo, with what a shot needs of it.
async function visit(browser, base, view) {
  const context = await browser.newContext({ viewport: view, deviceScaleFactor: view.scale ?? 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && /THREE|shader|WebGL/i.test(message.text()) && errors.push(message.text().slice(0, 300)));
  await page.clock.install();
  await page.addInitScript(() => performance.setResourceTimingBufferSize(10000));
  await page.goto(base + '/?graphics=ultra', { waitUntil: 'load', ...LIMIT });
  await page.locator('#enter-go:enabled').click(LIMIT);
  const wait = (ms) => page.waitForTimeout(ms);
  const report = () => page.evaluate(() => {
    const { voyage } = window.herdrWorld;
    return { ...voyage.report().cabin, phase: voyage.drive().phase };
  });
  // `test` runs in the page, on what the cabin reports.
  const until = (what, test) => page.waitForFunction('((now) => (' + test + ')(now))({ ...window.herdrWorld.voyage.report().cabin, phase: window.herdrWorld.voyage.drive().phase })', null, LIMIT)
    .catch(async () => { throw new Error(what + ' did not come: ' + JSON.stringify(await report()).slice(0, 300)); });
  // Every ship on its berth, and no file more from the bridge for four seconds.
  const settled = () => page.waitForFunction(() => {
    const ships = window.herdrWorld?.sorties?.list() ?? [];
    const files = performance.getEntriesByType('resource').length;
    const last = window.recorded;
    if (!last || last.files !== files) window.recorded = { files, at: Date.now() };
    return ships.length > 0 && ships.every((ship) => ship.state === 'docked') && Date.now() - window.recorded.at > 4000
      && document.getElementById('link').checkVisibility();   // no picture without the words that say it is a demo
  }, null, LIMIT);
  const hide = (selectors) => page.addStyleTag({ content: selectors + ' { visibility: hidden !important; }' });
  const cdp = await context.newCDPSession(page);
  const picture = async () => Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data, 'base64');
  const still = async (name) => {
    const file = join(scratch, name + '.png');
    await page.screenshot({ path: file });
    stills.push({ name, file });
    say('  still ' + name);
  };
  let stopped = false;
  // The page's clock runs on while it is asked the time, so the moment to stop at may have gone.
  const stop = async (tries = 5) => {
    if (stopped) return;
    try {
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 400));
      stopped = true;
    } catch (error) {
      if (!tries) throw error;
      await stop(tries - 1);
    }
  };
  const go = async () => {
    if (stopped) await page.clock.resume();
    stopped = false;
  };
  const step = (i) => page.clock.runFor(Math.round(((i + 1) * 1000) / FPS) - Math.round((i * 1000) / FPS));
  // Move the page on by `seconds`, unfilmed, and leave its clock stopped.
  const pass = async (seconds) => {
    await stop();
    for (let i = 0; i < seconds * FPS; i += 1) await step(i);
  };
  // A film in one or more takes: take(seconds, each) films until `each(i)` gives 'cut'.
  const film = (name) => {
    const file = join(scratch, name + '.mkv');
    const encoder = spawn(FFMPEG, ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-crf', '6', '-pix_fmt', 'yuv444p', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const closed = once(encoder, 'close');
    return {
      async take(seconds, each = () => {}) {
        await stop();
        const from = Date.now();
        let i = 0;
        for (; i < seconds * FPS && (await each(i)) !== 'cut'; i += 1) {
          await step(i);
          if (!encoder.stdin.write(await picture())) await once(encoder.stdin, 'drain');
        }
        await go();
        say('  film ' + name + ': ' + i + ' frames, ' + Math.round((Date.now() - from) / Math.max(1, i)) + ' ms each');
      },
      async wrap() {
        encoder.stdin.end();
        const [code] = await closed;
        if (code) throw new Error('ffmpeg stopped with ' + code);
        films.push({ name, file });
      },
      // Killed outright: asked politely, ffmpeg goes on waiting for the next frame.
      drop: () => encoder.kill('SIGKILL'),
    };
  };
  return { page, context, errors, wait, settled, report, until, hide, still, film, pass, go };
}

const demo = await startDemo({ port, still: true });
let browser = null;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  });
  for (const shot of wanted) {
    say(shot.name + '   (load ' + loadavg()[0].toFixed(1) + ')');
    const at = await visit(browser, demo.base, shot.view);
    try {
      await at.settled();
      await at.page.clock.setSystemTime(skyTime(Date.now()));
      await shot.take(at);
      if (at.errors.length) throw new Error('the page reported: ' + at.errors.join(' | '));
    } catch (error) {
      failed.push(shot.name);
      console.error('FAILED: ' + shot.name + ': ' + error.message);
      await at.page.screenshot({ path: join(out, 'failed-' + shot.name + '.png') }).catch(() => {});
    }
    await at.context.close();
  }
} finally {
  await browser?.close();
  await demo.stop();
}

try {
  const encode = ({ name, file }, end, ...how) => {
    const made = join(out, name + end);
    execFileSync(FFMPEG, ['-y', '-v', 'error', '-i', file, ...how, made], { stdio: ['ignore', 'inherit', 'inherit'] });
    say(name + end + '  ' + (statSync(made).size / 1e6).toFixed(2) + ' MB');
  };
  const kept = (made) => made.filter(({ name }) => !only || only.includes(name));
  for (const still of kept(stills)) encode(still, '.webp', '-c:v', 'libwebp', '-quality', '92', '-compression_level', '6');
  for (const film of kept(films)) encode(film, '.avif', '-c:v', 'libsvtav1', '-crf', '30', '-preset', '5', '-pix_fmt', 'yuv420p10le', '-svtav1-params', 'tune=0');
  const made = kept(stills).length + ' pictures and ' + kept(films).length + ' films in ' + out;
  if (failed.length) throw new Error(failed.join(', ') + ' failed; ' + made);
  say('PASS: ' + made);
} catch (error) {
  console.error('FAILED: ' + error.message);
  process.exitCode = 1;
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
