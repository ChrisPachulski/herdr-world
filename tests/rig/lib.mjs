// The rig's browser: one headless Chromium on a test bridge's page, with every request to the
// bridge that is not a GET refused before it leaves the page, so no reply, key or new space
// can reach /api/*. Playwright and Chromium are found as tests/browser.mjs finds them:
// PLAYWRIGHT_MODULE (its entry file) or the playwright package, and CHROMIUM or the browser
// Playwright installed; failing those, the playwright package under npm's global root.
// HEADED=1 opens a window of the installed Google Chrome in its place, to compare the two.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pinHall } from './pin.mjs';
import { steady } from './clock.mjs';

export const here = path.dirname(fileURLToPath(import.meta.url));
export const refused = [];                          // 'METHOD /path' of each non-GET request stopped
export const errors = [];                           // uncaught errors thrown in the page
export const logged = [];                           // what the page wrote with console.error

export async function playwright() {
  if (process.env.PLAYWRIGHT_MODULE) return import(process.env.PLAYWRIGHT_MODULE);
  try {
    return await import('playwright');
  } catch {
    const root = execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['root', '-g'], { encoding: 'utf8' }).trim();
    const entry = path.join(root, 'playwright', 'index.mjs');
    if (!existsSync(entry)) throw new Error('no playwright package here or under npm root -g; set PLAYWRIGHT_MODULE to its entry file');
    return import(pathToFileURL(entry).href);
  }
}

// Open the bridge on PORT at `query` ('?drop=falcon', 'drop=falcon' or ''). `uncap` lifts the
// browser's vsync, the only frame cap the world has (main.js draws on requestAnimationFrame).
// `before(page)` runs once the page exists and before it loads, for init scripts. `pin` holds the
// hall's layout still (pin.mjs). `clock` puts the clock in it that the runner can hold (clock.mjs).
// `headed` opens a window of the installed Google Chrome.
export async function open(query = '', { width = 1280, height = 800, port, uncap = process.env.UNCAP === '1', clock = process.env.CLOCK !== 'live', args = [], before = null, pin = process.env.PIN !== '0', headed = process.env.HEADED === '1' } = {}) {
  const timing = process.env.TIMING === '1';
  const { chromium } = await playwright();
  if (timing) console.log('TIMING playwright loaded');
  const launch = {
    headless: !headed,
    ...(headed ? { channel: 'chrome' } : { executablePath: process.env.CHROMIUM }),
    args: [
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']),
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      ...(uncap ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
      ...args,
    ],
  };
  const browser = await chromium.launch(launch);
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  if (timing) console.log('TIMING browser up');
  const origin = `http://127.0.0.1:${port}`;
  const bridge = (url) => url.origin === origin || url.origin === `http://localhost:${port}`;
  await context.route(bridge, (route) => {
    const request = route.request();
    if (request.method() === 'GET') return route.continue();
    refused.push(`${request.method()} ${new URL(request.url()).pathname}`);
    return route.abort('blockedbyclient');
  });
  // The way in ('#enter-go') is clicked by nearly every walk, and often once it has gone: by a walk
  // and then by board(), at a second boarding, on a page opened with ?at or ?drop. Playwright
  // waits its whole 30 s for a button that does not come back, so a click on it while it is
  // hidden is skipped (found 2026-11-30: 30 s of every such boarding).
  const click = page.click.bind(page);
  page.click = async (selector, options) => {
    if (selector === '#enter-go' && !(await page.isVisible(selector).catch(() => true))) return undefined;
    return click(selector, options);
  };
  // Quiet: nothing asked of the bridge is still on its way (the event stream aside), for a stretch of `ms`.
  const asked = new Set();
  let since = Date.now();
  page.on('request', (request) => { if (!request.url().includes('/events')) { asked.add(request); since = Date.now(); } });
  for (const over of ['requestfinished', 'requestfailed']) page.on(over, (request) => { if (asked.delete(request)) since = Date.now(); });
  page.quiet = async (ms = 400, most = 60000) => {
    for (const from = Date.now(); Date.now() - from < most; await new Promise((done) => setTimeout(done, 50))) if (!asked.size && Date.now() - since >= ms) return true;
    return false;
  };
  page.on('pageerror', (error) => errors.push(error.message));
  // console.error from the page's own code, which is how three reports a shader that does not
  // compile. The browser's own lines (a resource that did not load) carry no arguments and are
  // left out: a refused request is listed already.
  page.on('console', (message) => {
    if (message.type() === 'error' && message.args().length) logged.push(message.text());
    if (timing && message.text().startsWith('RIGT ')) console.log(message.text());
  });
  if (timing) await page.addInitScript(`(${timeline})()`);
  if (process.env.PROFILE === '1') {
    page._cdp = await context.newCDPSession(page);
    await page._cdp.send('Profiler.enable');
    await page._cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
    await page._cdp.send('Profiler.start');
  }
  if (clock) await steady(page);                    // before the page's own scripts and the walk's, so all of them read it
  if (pin) await pinHall(page);
  if (before) await before(page);
  const q = query ? (query.startsWith('?') ? query : `?${query}`) : '';
  if (timing) console.log('TIMING goto');
  await page.goto(`${origin}/${q}`, { waitUntil: 'load', timeout: 120000 });
  if (timing) console.log('TIMING load event');
  await page.waitForFunction(() => window.herdrWorld?.voyage, null, { timeout: 120000 });
  if (timing) console.log('TIMING world published');
  return { browser, context, page, origin };
}

// Every program three made for the page's renderer that did not compile or link, as
// { name, why }: three's own diagnostics where it wrote them (it does on first use, and only when
// there is something to say), and GL's link status for every other program. null: the page has
// no renderer to ask; { lost: true }: its GL context is gone, so nothing can be asked.
export const brokenPrograms = (page) => page.evaluate(() => {
  const renderer = window.herdrWorld?.renderer;
  if (!renderer) return null;
  const gl = renderer.getContext();
  if (gl.isContextLost()) return { lost: true, made: renderer.info.programs?.length ?? 0, broken: [] };
  const line = (text) => String(text ?? '').split('\n').map((l) => l.trim()).find(Boolean) ?? '';
  const broken = [];
  for (const program of renderer.info.programs ?? []) {
    const told = program.diagnostics;
    let why = null;
    if (told) {
      if (told.runnable === false) why = line(told.vertexShader?.log) || line(told.fragmentShader?.log) || line(told.programLog) || 'three marks it not runnable';
    } else if (program.program && gl.getProgramParameter(program.program, gl.LINK_STATUS) === false) {
      why = line(gl.getShaderInfoLog(program.vertexShader)) || line(gl.getShaderInfoLog(program.fragmentShader)) || line(gl.getProgramInfoLog(program.program)) || 'it did not link';
    }
    if (why) broken.push({ name: `${program.name || program.type || 'unnamed'} (program ${program.id})`, why });
  }
  return { lost: false, made: renderer.info.programs?.length ?? 0, broken };
});

// Helpers bound to a page: stand somewhere in the rooms, shoot, point at a part.
//   wait(ms)                 let the page run
//   face(yaw, pitch)         turn the head to a yaw (0 looks toward -z), and a pitch if given
//   pitchTo(pitch)           tilt the head only
//   stand(where, facing)     put the feet at an area id or [x, y, z] of the room (voyage.goTo)
//   look(at, pitch)          face a point [x, y, z]; the pitch is worked out from the eye if not given
//   shot(name)               write <dir>/<name>.png
//   press(id)                work a room control by its id, as a click would
//   evalIn(fn, arg)          page.evaluate
//   point(name)              move the pointer onto a named part where it is on screen, so the
//                            room's hover finds it; gives { at, screen, pointing } or null
//   where()                  the cabin's report: mode, where, zone, feet, sitting, pointing
export function helpers(page, dir) {
  const wait = (ms) => page.waitForTimeout(ms);
  const face = (yaw, pitch = null) => page.evaluate(([y, p]) => {
    const f = window.herdrWorld.voyage.drive().feet;
    f.yaw = y;
    if (p !== null) f.pitch = p;
  }, [yaw, pitch]);
  const pitchTo = (pitch) => page.evaluate((p) => {
    window.herdrWorld.voyage.drive().feet.pitch = p;
  }, pitch);
  const stand = (where, facing = null) => page.evaluate(([w, y]) => window.herdrWorld.voyage.goTo(w, y), [where, facing]);
  const look = (at, pitch = null) => page.evaluate(([a, p]) => {
    const f = window.herdrWorld.voyage.drive().feet;
    f.yaw = Math.atan2(-(a[0] - f.x), -(a[2] - f.z));
    f.pitch = p ?? Math.atan2(a[1] - (f.y + 1.7), Math.hypot(a[0] - f.x, a[2] - f.z));
  }, [at, pitch]);
  const shot = async (name) => {
    await mkdir(dir, { recursive: true });
    if (page.steady?.held()) await page.steady.step(17, true);                        // a frame painted as the page stands now
    const file = path.join(dir, `${name}.png`);
    const bare = process.env.SHOT_HUD !== '1';                                         // the facing prompt names whatever ship the camera points past
    if (bare) await page.addStyleTag({ content: '#target, #toast { visibility: hidden !important; }' }).then((h) => (page._bare = h));
    await page.screenshot({ path: file });
    if (bare && page._bare) await page._bare.evaluate((n) => n.remove()).catch(() => {});
    console.log(`shot ${file}`);
    return file;
  };
  const press = async (id) => {
    const done = await page.evaluate((c) => window.herdrWorld.voyage.press(c), id);
    if (!done) console.log(`  press ${id}: no such control here, or not on foot in the room`);
    return done;
  };
  const evalIn = (fn, arg) => page.evaluate(fn, arg);
  const where = () => page.evaluate(() => window.herdrWorld.voyage.report().cabin);
  const point = async (name) => {
    const spot = await page.evaluate((n) => {
      const { voyage, scene, camera } = window.herdrWorld;
      const o = (voyage.scene() ?? scene).getObjectByName(n);
      if (!o) return null;
      o.updateWorldMatrix(true, true);
      const v = o.getWorldPosition(o.position.clone());
      const at = [v.x, v.y, v.z];
      v.project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return { at, screen: null };
      const box = document.getElementById('view').getBoundingClientRect();
      return { at, screen: [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height] };
    }, name);
    if (!spot) return null;
    if (spot.screen) {
      await page.mouse.move(spot.screen[0], spot.screen[1]);
      await wait(150);
    }
    return { ...spot, pointing: (await where()).pointing };
  };
  return { wait, face, pitchTo, stand, look, shot, press, evalIn, point, where };
}

// TIMING=1: the page's own account of its start, written as 'RIGT <ms into the page> <what>' lines.
function timeline() {
  const say = (what, more) => console.log('RIGT ' + Math.round(performance.now()) + ' ' + what + (more ? ' ' + JSON.stringify(more) : ''));
  say('page begins');
  document.addEventListener('DOMContentLoaded', () => say('dom ready'));
  window.addEventListener('load', () => {
    const r = performance.getEntriesByType('resource');
    say('load', { resources: r.length, scripts: r.filter((e) => /\.m?js(\?|$)/.test(e.name)).length, lastEnd: Math.round(Math.max(0, ...r.map((e) => e.responseEnd))), bytes: r.reduce((sum, e) => sum + (e.decodedBodySize || 0), 0) });
  });
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) if (e.duration >= 150) say('long task', { from: Math.round(e.startTime), ms: Math.round(e.duration) });
    }).observe({ entryTypes: ['longtask'] });
  } catch {}
  const Source = window.EventSource;
  let n = 0;
  // A plain function handing back the browser's own EventSource, so its prototype stays the one pin.mjs wraps.
  window.EventSource = function (...args) {
    const source = new Source(...args);
    say('events asked for');
    source.addEventListener('open', () => say('events open'));
    source.addEventListener('message', (event) => {
      n += 1;
      if (n > 15) return;
      let told = null;
      try {
        const state = JSON.parse(event.data);
        told = { n, bytes: event.data.length, machines: state.machines?.length, waiting: state.machines?.filter((m) => !m.online && m.error === 'not polled yet').map((m) => m.id), online: state.machines?.filter((m) => m.online).length, ships: state.machines?.reduce((sum, m) => sum + (m.workspaces ?? []).filter((w) => w.ship).length, 0) };
      } catch {}
      say('message', told);
    });
    return source;
  };
  window.EventSource.prototype = Source.prototype;
  for (const k of ['CONNECTING', 'OPEN', 'CLOSED']) window.EventSource[k] = Source[k];
  const seen = {};
  setInterval(() => {
    const world = window.herdrWorld;
    if (world && !seen.world) { seen.world = true; say('world published'); }
    const list = world?.sorties?.list?.() ?? [];
    const docked = list.filter((s) => s.state === 'docked').length;
    if (list.length !== seen.ships || docked !== seen.docked) { seen.ships = list.length; seen.docked = docked; say('ships', { ships: list.length, docked }); }
  }, 50);
}

// PROFILE=1: where the page's thread went, by function and by file, from the CPU profile started before the page loaded.
export async function profileReport(page) {
  if (!page._cdp) return;
  const { profile } = await page._cdp.send('Profiler.stop');
  const byId = new Map(profile.nodes.map((node) => [node.id, node]));
  const self = new Map();
  profile.samples.forEach((id, i) => self.set(id, (self.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0)));
  const name = (node) => `${node.callFrame.functionName || '(anonymous)'} ${(node.callFrame.url || '').split('/').slice(-2).join('/')}:${node.callFrame.lineNumber + 1}`;
  const own = new Map();
  const whole = new Map();
  const files = new Map();
  const walk = (node, stack) => {
    const key = name(node);
    const mine = self.get(node.id) ?? 0;
    let total = mine;
    const inside = stack.has(key);
    if (!inside) stack.add(key);
    for (const id of node.children ?? []) total += walk(byId.get(id), stack);
    if (!inside) { stack.delete(key); whole.set(key, (whole.get(key) ?? 0) + total); }
    own.set(key, (own.get(key) ?? 0) + mine);
    const file = (node.callFrame.url || node.callFrame.functionName).split('/').slice(-2).join('/');
    files.set(file, (files.get(file) ?? 0) + mine);
    return total;
  };
  walk(profile.nodes[0], new Set());
  const top = (map, n) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([key, us]) => `  ${(us / 1000).toFixed(0).padStart(7)} ms  ${key}`).join('\n');
  console.log(`PROFILE ${((profile.endTime - profile.startTime) / 1e6).toFixed(1)} s\nby file (own time):\n${top(files, 30)}\nby function (own time):\n${top(own, 40)}\nby function (with what it calls):\n${top(whole, 70)}`);
}
