// Run one steps module (a walk, a shot script) in a headless browser on a bridge of its own.
//
//   node tests/rig/run.mjs "<query>" <steps.mjs> <outdir>
//   BERTH=kestrel node tests/rig/run.mjs "" .claude/walks/w-kestrel.mjs /tmp/kestrel
//
// With no PORT the run starts a bridge from this checkout over a made-up fleet (stand.mjs) with the
// ship BERTH at its berth, or the ship a walk is named for (w-<ship>.mjs), and stops it at the end:
// no running Herdr and no fleet.json are needed. README.md beside this file has the rest.
//
// BERTH    the ship to berth: on the made-up fleet, or with PORT in this page only (walk-with-berth.mjs)
// PORT     a bridge already running, in place of the made-up one (never 4180, the owner's own); it
//          must serve this checkout, or LANE, unless LANE_ANY=1
// LANE     the checkout the walk reads plans from; this one unless said
// CLOCK    held (the default): the page's time moves only as the walk waits, so a walk is the same on
//          a busy machine (clock.mjs); live: the machine's own time
// PIN=0    leave the hall's layout live; by default it is held as first seen (pin.mjs), and a
//          steps module turns that off for itself with `export const pin = false`
// UNCAP=1  lift the browser's vsync, the only frame cap the world has
// HEADED=1 a window of the installed Google Chrome in place of the headless browser
//
// The steps module's default export is called with { page, wait, shot, press, point } and
// the rest of lib.mjs's helpers. shot(name) writes <outdir>/<name>.png. Every request to the
// bridge that is not a GET is refused; the end of the run lists them and the page's errors.
//
// A run fails (exit 1, a FAILED: line each) when the steps throw, when the walk ends WALK FAILED,
// when an area is missed, when any program three made did not compile or link, on an uncaught error
// in the page, and when the page wrote with console.error: three reports a shader that fails that
// way, not with an uncaught error, and what it draws is simply missing. The closing lines are
// `refused non-GET:`, `shaders not compiled:`, `console errors:`, `hall pinned:` and, last,
// `page errors:`.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readlinkSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { open, helpers, refused, errors, logged, brokenPrograms, profileReport } from './lib.mjs';
import { pinReport } from './pin.mjs';
import { ROOT, OWNERS, stand } from './stand.mjs';
import { settled } from './common.mjs';

const [query = '', stepsArg, outArg] = process.argv.slice(2);
if (!stepsArg || !outArg) {
  console.error('usage: [BERTH=<ship>] [PORT=<port>] [CLOCK=live] [PIN=0] [UNCAP=1] [HEADED=1] node tests/rig/run.mjs "<query>" <steps.mjs> <outdir>');
  process.exit(2);
}
let PORT = Number(process.env.PORT || 0);
if (PORT === OWNERS) {
  console.error(`FAILED: ${OWNERS} is the owner's own bridge; leave PORT out, or start a test bridge on another port`);
  process.exit(2);
}

// The working directory of the process listening on a port: the bridge's checkout.
function bridgeRoot(port) {
  try {
    const pid = execFileSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'], { encoding: 'utf8' }).trim().split('\n')[0];
    if (!pid) return null;
    if (existsSync(`/proc/${pid}/cwd`)) return readlinkSync(`/proc/${pid}/cwd`);
    const out = execFileSync('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn'], { encoding: 'utf8' });
    return out.split('\n').find((line) => line.startsWith('n'))?.slice(1) ?? null;
  } catch {
    return null;
  }
}

const real = (p) => { try { return realpathSync(p); } catch { return p; } };
process.env.LANE ??= ROOT;
// A bridge that serves another checkout would run that one's code in the page and still report a
// pass, so the run is refused. LANE_ANY=1 lets it through.
if (PORT && process.env.LANE_ANY !== '1') {
  const root = bridgeRoot(PORT);
  if (!root || real(root) !== real(process.env.LANE)) {
    console.error(`FAILED: ${root ? `the bridge on port ${PORT} serves another checkout than LANE` : `no bridge found on port ${PORT}`}; start one from the checkout to be walked, or leave PORT out`);
    process.exit(2);
  }
}
// TIMING=1: every line carries the seconds since this process began, but for the lines a run's
// verdict is read from, which stay as they are.
const BEGAN = Date.now() - Math.round(process.uptime() * 1000);
const VERDICT = /^(?:FAILED:|WALK (?:FAILED|PASSED)|AREAS MISSED:|refused non-GET:|page errors:)/;
const told = { failed: false, passed: false, missed: null };
{
  const plain = { log: console.log.bind(console), error: console.error.bind(console) };
  for (const name of ['log', 'error']) {
    console[name] = (...said) => {
      const line = String(said[0]);
      if (line.startsWith('WALK FAILED')) told.failed = line;
      if (line.startsWith('AREAS MISSED:')) told.missed = said.join(' ').slice('AREAS MISSED:'.length).trim();
      if (process.env.TIMING === '1' && !VERDICT.test(line)) plain[name](`[${((Date.now() - BEGAN) / 1000).toFixed(1)}s]`, ...said);
      else plain[name](...said);
    };
  }
}

const outdir = path.resolve(outArg);
const walk = await import(pathToFileURL(path.resolve(stepsArg)).href);
const steps = walk.default;
const pin = process.env.PIN !== '0' && walk.pin !== false;
const clock = process.env.CLOCK !== 'live' && walk.clock !== 'live';
const named = path.basename(stepsArg).match(/^[a-z]-([a-z0-9]+)/)?.[1];
const ship = process.env.BERTH || (existsSync(path.join(ROOT, 'world', 'ships', `${named}.js`)) ? named : null);
let bridge = null;
if (!PORT) {
  if (!ship) {
    console.error('FAILED: no ship to berth: set BERTH=<ship>, or PORT for a bridge that has its own');
    process.exit(2);
  }
  bridge = await stand([ship], { root: process.env.LANE });
  PORT = bridge.port;
  process.env.PORT = String(PORT);
}
console.log(`port ${PORT}${bridge ? `, a made-up fleet with ${ship} at its berth` : ''}, clock ${clock ? 'held' : 'live'}${process.env.UNCAP === '1' ? ', uncapped' : ''}${process.env.HEADED === '1' ? ', headed' : ''}`);

// One line for a FAILED: line or a closing line: the first lines of a long text, and how often it came.
const brief = (text) => String(text).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3).join(' / ').slice(0, 300);
// A question to the page gets 30 s: a page that hangs must not hang the end of the run.
const within = (asked, what) => Promise.race([asked, new Promise((_, no) => setTimeout(() => no(new Error(`${what}: no answer from the page in 30 s`)), 30000))]);
const counted = (list) => [...list.reduce((seen, text) => seen.set(brief(text), (seen.get(brief(text)) ?? 0) + 1), new Map())].map(([text, n]) => (n > 1 ? `${text} (x${n})` : text));
let berth = null;
if (!bridge && process.env.BERTH) ({ berth } = await import('./walk-with-berth.mjs'));
let failed = false;
const fail = (line) => {
  failed = true;
  console.error(`FAILED: ${line}`);
};
let browser = null;
let page = null;
try {
  ({ browser, page } = await open(query, { port: PORT, pin, clock, before: berth ? (p) => berth(p, process.env.BERTH) : null }));
  if (clock) await settled(page, ship);
  const help = helpers(page, outdir);
  console.log('TIMING steps begin');
  if (process.env.STARTUP_ONLY === '1') {
    // Timing runs: the walk is left once its first leg is reported.
    const firstLeg = new Promise((done) => {
      const plain = console.log;
      console.log = (...said) => {
        plain(...said);
        if (said.some((part) => /\bREACHED\b/.test(String(part)))) done();
      };
    });
    await Promise.race([steps({ page, ...help }), firstLeg]);
    console.log('TIMING left after the first leg');
  } else await steps({ page, ...help });
  console.log(`TIMING steps end${page.steady ? `, ${(page.steady.now() / 1000).toFixed(0)} s of the page's own time` : ''}`);
  if (told.failed) fail(told.failed);
  if (told.missed && told.missed !== 'none') fail(`areas missed: ${told.missed}`);
} catch (error) {
  fail(error.stack || error.message);
} finally {
  if (page && process.env.PROFILE === '1') await profileReport(page).catch((error) => console.log('profile failed', error.message));
  // The shaders, asked of the page as the run leaves it; a page that cannot be asked fails the run.
  let shaders = 'not checked';
  if (page) {
    try {
      const told = await within(brokenPrograms(page), 'the shader check');
      if (!told) fail('the shaders could not be checked: the page has no renderer');
      else if (told.lost) fail('the shaders could not be checked: the page lost its GL context');
      else {
        for (const program of told.broken) fail(`shader program ${program.name} did not compile or link: ${program.why}`);
        shaders = told.broken.length ? told.broken.map((program) => program.name).join(', ') : `none (${told.made} programs)`;
      }
    } catch (error) {
      fail(`the shaders could not be checked: ${brief(error.message)}`);
    }
  }
  const said = counted(logged);
  for (const text of said) fail(`the page wrote with console.error: ${text}`);
  for (const text of counted(errors)) fail(`the page threw: ${text}`);
  const held = !pin ? 'no (off)' : page ? await within(pinReport(page), 'the pin').catch((error) => `no (${error.message})`) : 'no (the page never opened)';
  if (held.startsWith('no (the pin threw')) fail(`the hall's pin: ${held}`);
  console.log(`refused non-GET: ${refused.length ? refused.join(', ') : 'none'}`);
  console.log(`shaders not compiled: ${shaders}`);
  console.log(`console errors: ${said.length ? said.join(' | ') : 'none'}`);
  console.log(`hall pinned: ${held}`);
  console.log(`page errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  if (browser) await browser.close();
  await bridge?.close();
}
process.exit(failed ? 1 : 0);
