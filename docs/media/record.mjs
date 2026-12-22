// Takes the README's pictures and films again, from the demo fleet.
//
//   node docs/media/record.mjs                   every picture and film, into docs/media
//   node docs/media/record.mjs --stills          the three session-window pictures only, flat
//   node docs/media/record.mjs hangar needs-you  only the ones named
//   node docs/media/record.mjs --list            what it can take, and what each needs
//
// Options: --out <folder> (default docs/media), --graphics low|medium|high|ultra (default high),
// --after <minutes> (wait that long before the first picture, so a waiting session has waited:
// past ten minutes its ship says WAITING TOO LONG).
//
// It starts the bridge on its made-up demo fleet (bridge/demo.mjs) on a free port, with the
// fleet's clock held still and its ships set, opens the page in Chromium through Playwright,
// and does what a person would do to get each view. Nothing but the demo is ever on screen, so
// every picture carries the demo's own words that the fleet is made up. No Herdr is needed.
//
// It needs Playwright and Chromium, as tests/browser.mjs does (PLAYWRIGHT_MODULE and CHROMIUM
// name them where they are not found by themselves). Everything but --stills draws the
// hangar: the deck pictures and the films, and the session windows too, which the README shows
// with the hangar dim behind them. On a machine with no graphics card Chromium draws the hangar
// in software at a frame every several seconds, which is enough for a still at --graphics low
// and useless for a film; the films also need ffmpeg with an AV1 encoder, and are recorded as
// the page plays them. So take the full set on a machine with a GPU. --stills takes the three
// session windows flat, with WebGL off and nothing behind them: the same on any machine, in a
// few seconds, and what CI takes.
//
// What was proven where this was written (software rendering, no GPU): the three
// session-window pictures taken flat, and the deck picture `hangar` at --graphics low. The
// session windows over the hangar, the other deck pictures and the four films are written from
// the page's own keys and have not been run.
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Which ship each made-up space stands at, so the Falcon, the TARDIS and the Endurance are
// where the pictures look for them whatever order the bridge would have picked by itself.
const SHIPS = {
  tower: { w1: 'falcon', w2: 'ranger', w3: 'bebop' },
  studio: { w1: 'tardis', w2: 'rocinante', w3: 'razorcrest', w4: 'serenity' },
  laptop: { w1: 'ebonhawk', w2: 'milano' },
  homelab: { w1: 'endurance', w2: 'hailmary', w3: 'enterprise' },
  buildbox: { w1: 'planetexpress', w2: 'naboo' },
};
// The session that shows a question with several described answers starts at it.
const ASKING = 'Reindex Plan';

// The camera held at a view for a still, however the page would move it (after .claude/walks/shots.mjs).
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const render = w.renderer.render.bind(w.renderer);
  w.renderer.render = (scene, camera) => {
    if (camera === w.camera && w.pinned) {
      camera.position.set(...w.pinned.eye);
      camera.lookAt(...w.pinned.look);
      camera.updateMatrixWorld(true);
    }
    return render(scene, camera);
  };
}, view);
// Wait until the page has drawn `more` frames of the world from now.
const frames = async (page, more, timeout) => {
  const from = await page.evaluate(() => window.herdrWorld.renderer.info.render.frame);
  await page.waitForFunction((target) => window.herdrWorld.renderer.info.render.frame >= target, from + more, { timeout });
};
const docked = (page, key, timeout) => page.waitForFunction((want) => window.herdrWorld.sorties.list().some((ship) => ship.key === want && ship.state === 'docked'), key, { timeout });

// Each picture and film: the README's file, what it needs, and how to get the view. `window`
// pictures open a session's window straight from the page's address and draw no 3D; `deck`
// ones are taken once the owner is on the deck; a `film` is the page recorded while it plays.
export const SHOTS = [
  { name: 'session-permission', kind: 'window', open: 'tower/w1:p1', ready: (page) => page.locator('#panel-keys button').nth(2).waitFor() },
  { name: 'session-choices', kind: 'window', open: 'tower/w3:p1', ready: (page) => page.locator('#panel-keys button').nth(3).waitFor() },
  { name: 'session-working', kind: 'window', open: 'tower/w1:p2', ready: (page) => page.locator('#panel-talk').getByText('refund').first().waitFor() },
  { name: 'hangar', kind: 'deck', take: async (page, slow) => {
    await pin(page, { eye: [0, 95, 70], look: [0, 0, 0] });
    await frames(page, 3, slow);
  } },
  { name: 'needs-you', kind: 'deck', take: async (page, slow) => {
    await pin(page, null);
    await page.keyboard.press('1');                   // glide to the lookout over the hub's ships
    await wait(4000);
    await frames(page, 3, slow);
  } },
  { name: 'falcon-cockpit', kind: 'deck', take: async (page, slow) => {
    await pin(page, null);
    await page.evaluate(() => window.herdrWorld.voyage.helm('tower:falcon'));
    await wait(3000);
    await frames(page, 3, slow);
  } },
  { name: 'tardis-console', kind: 'deck', take: async (page, slow) => {
    await pin(page, null);
    await page.keyboard.press('Escape');
    await page.evaluate(() => window.herdrWorld.voyage.board('studio:tardis'));
    await wait(3000);
    await frames(page, 3, slow);
  } },
  { name: 'falcon-orbit', kind: 'deck', take: (page, slow) => orbit(page, 'tower:falcon', slow) },
  { name: 'endurance-orbit', kind: 'deck', take: (page, slow) => orbit(page, 'homelab:endurance', slow) },
  { name: 'hero', kind: 'film', seconds: 22, play: async (page) => {
    for (const key of ['2', '3', '1']) {
      await page.keyboard.press(key);                 // a glide from lookout to lookout over the hangar
      await wait(5000);
    }
    await page.keyboard.press('Tab');                 // the session that has waited longest
    await wait(6000);
  } },
  { name: 'falcon-lightspeed', kind: 'film', seconds: 40, play: (page) => flight(page, 'tower:falcon') },
  { name: 'endurance-wormhole', kind: 'film', seconds: 40, play: (page) => flight(page, 'homelab:endurance') },
  { name: 'tardis', kind: 'film', seconds: 40, play: (page) => flight(page, 'studio:tardis') },
];

// Sit at a ship's helm, take off, skip the film of the flight, and look at the system from orbit.
async function orbit(page, key, slow) {
  await pin(page, null);
  await page.keyboard.press('Escape');
  await page.evaluate((ship) => window.herdrWorld.voyage.helm(ship), key);
  await wait(3000);
  await page.keyboard.press('t');
  await wait(2000);
  await page.keyboard.press('Space');
  await wait(4000);
  await frames(page, 3, slow);
}

// Sit at a ship's helm and take off: the flight out, the jump, and the system it comes out in.
async function flight(page, key) {
  await page.evaluate((ship) => window.herdrWorld.voyage.helm(ship), key);
  await wait(4000);
  await page.keyboard.press('t');
  await wait(34000);
}

// Which of the shots a command line asks for.
export function wanted(args) {
  const names = args.filter((arg) => !arg.startsWith('--') && SHOTS.some((shot) => shot.name === arg));
  const unknown = args.filter((arg, i) => !arg.startsWith('--') && !SHOTS.some((shot) => shot.name === arg) && !['--out', '--graphics', '--after'].includes(args[i - 1]));
  if (unknown.length) return { error: `no picture or film is called ${unknown.join(', ')}. --list names them.` };
  if (names.length) return { shots: SHOTS.filter((shot) => names.includes(shot.name)) };
  return { shots: args.includes('--stills') ? SHOTS.filter((shot) => shot.kind === 'window') : SHOTS };
}

async function freePort() {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

// The bridge on its demo fleet, held still, with its ships set. Gives its address and how to stop it.
async function demoBridge(level) {
  const keep = mkdtempSync(path.join(os.tmpdir(), 'herdr-world-media-'));
  const berths = Object.fromEntries(Object.entries(SHIPS).map(([machine, spaces]) => [machine, Object.fromEntries(Object.entries(spaces).map(([id, ship]) => [id, { ship, chosen: true }]))]));
  writeFileSync(path.join(keep, 'berths.json'), JSON.stringify(berths));
  writeFileSync(path.join(keep, 'graphics.json'), JSON.stringify({ level }));
  const port = Number(process.env.PORT) || (await freePort());
  const child = spawn(process.execPath, [path.join(root, 'bridge', 'server.mjs'), '--demo'], {
    env: { PATH: process.env.PATH, HOME: keep, PORT: String(port), HERDR_WORLD_KEEP: keep, HERDR_WORLD_DEMO_HOLD: '1', HERDR_WORLD_DEMO_ASK: ASKING },
  });
  let said = '';
  child.stderr.on('data', (chunk) => (said += chunk));
  await new Promise((resolve, reject) => {
    child.stdout.on('data', (chunk) => {
      said += chunk;
      if (said.includes('DEMO TOWER')) resolve();
    });
    child.once('close', () => reject(new Error(said || 'the demo bridge stopped at start-up')));
  });
  const stop = async () => {
    child.kill();
    await once(child, 'close').catch(() => {});
    rmSync(keep, { recursive: true, force: true });
  };
  process.once('exit', () => child.kill());
  return { base: `http://127.0.0.1:${port}`, stop };
}

// A PNG as WebP, encoded by the browser itself, so no other program is needed for a still.
async function toWebp(context, png, file) {
  const page = await context.newPage();
  const data = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext('2d').drawImage(image, 0, 0);
    return canvas.toDataURL('image/webp', 0.9);
  }, `data:image/png;base64,${png.toString('base64')}`);
  await page.close();
  if (!data.startsWith('data:image/webp')) throw new Error('this browser cannot write WebP');
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
}

async function main(args) {
  if (args.includes('--list')) {
    for (const shot of SHOTS) console.log(`${shot.name.padEnd(20)} ${shot.kind === 'window' ? 'a session window: over the hangar (3D), or flat with --stills on any machine' : shot.kind === 'deck' ? 'a still of the hangar: 3D' : `a film, ${shot.seconds} s: 3D, a GPU and ffmpeg`}`);
    return;
  }
  const picked = wanted(args);
  if (picked.error) {
    console.error(picked.error);
    process.exit(2);
  }
  const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
  const out = path.resolve(option('--out', path.join(root, 'docs', 'media')));
  const level = option('--graphics', 'high');
  if (!['low', 'medium', 'high', 'ultra'].includes(level)) {
    console.error('--graphics is low, medium, high or ultra');
    process.exit(2);
  }
  // Playwright by its name, or by the file PLAYWRIGHT_MODULE gives, whichever way that file exports it.
  const loaded = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const chromium = loaded.chromium ?? loaded.default.chromium;
  mkdirSync(out, { recursive: true });
  const bridge = await demoBridge(level);
  const launch = (gl) => chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: !gl ? ['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis'] : process.platform === 'darwin' ? ['--use-gl=angle', '--use-angle=metal'] : ['--use-gl=angle', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
  const taken = [];
  const say = (shot, file, began) => {
    taken.push(shot.name);
    console.log(`took ${path.relative(process.cwd(), file)} in ${((Date.now() - began) / 1000).toFixed(1)} s`);
  };
  try {
    const slow = 600000;                              // ms a software-drawn frame may take before it is given up on
    const flat = args.includes('--stills');
    const after = Number(option('--after', 0)) * 60000;
    if (after) {
      console.log(`waiting ${after / 60000} minutes, so the made-up questions have waited`);
      // The bridge only counts a wait while it is looking: a page's stream keeps it looking.
      const watching = await fetch(bridge.base).then((page) => page.text()).then((page) => fetch(`${bridge.base}/events?t=${page.match(/herdr-world-token" content="([0-9a-f]+)"/)[1]}`));
      await wait(after);
      await watching.body.cancel().catch(() => {});
    }
    // The session windows, as the README shows them: 1120 by 630 at twice the density, with the
    // hangar dim behind them unless they are taken flat.
    const windows = picked.shots.filter((shot) => shot.kind === 'window');
    if (windows.length) {
      const browser = await launch(!flat);
      const context = await browser.newContext({ viewport: { width: 1120, height: 630 }, deviceScaleFactor: 2 });
      if (!flat) context.setDefaultTimeout(slow);
      for (const shot of windows) {
        const began = Date.now();
        const page = await context.newPage();
        await page.goto(`${bridge.base}/?graphics=${level}&open=${shot.open}`, { waitUntil: 'domcontentloaded' });
        await page.locator('#panel:not([hidden])').waitFor({ timeout: slow });
        await shot.ready(page);
        await page.locator('#demo-note:not([hidden])').waitFor();
        if (!flat) {
          // Onto the deck behind the window, and a few frames for the hangar to be drawn there.
          await page.waitForFunction(() => !document.querySelector('#enter-go').disabled, null, { timeout: slow });
          await page.evaluate(() => document.querySelector('#enter-go').click());
          await frames(page, 3, slow);
        }
        await wait(600);                              // the window's own fade-in
        const file = path.join(out, `${shot.name}.webp`);
        await toWebp(context, await page.screenshot({ timeout: slow }), file);
        await page.close();
        say(shot, file, began);
      }
      await browser.close();
    }
    // The hangar: 1600 by 900 at twice the density, every still from one visit to the deck.
    const decks = picked.shots.filter((shot) => shot.kind === 'deck');
    const films = picked.shots.filter((shot) => shot.kind === 'film');
    const onDeck = async (context) => {
      const page = await context.newPage();
      await page.goto(`${bridge.base}/?graphics=${level}`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !document.querySelector('#enter-go').disabled, null, { timeout: slow });
      await page.locator('#enter-go').click();
      await docked(page, 'tower:falcon', slow);
      return page;
    };
    if (decks.length) {
      const browser = await launch(true);
      const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
      // Drawn in software the page answers a click between frames, seconds apart: every step waits as long as a frame may take.
      context.setDefaultTimeout(slow);
      const page = await onDeck(context);
      for (const shot of decks) {
        const began = Date.now();
        await shot.take(page, slow);
        const file = path.join(out, `${shot.name}.webp`);
        await toWebp(context, await page.screenshot({ timeout: slow }), file);
        say(shot, file, began);
      }
      await browser.close();
    }
    for (const shot of films) {
      const began = Date.now();
      const frames = mkdtempSync(path.join(os.tmpdir(), 'herdr-world-film-'));
      const browser = await launch(true);
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: frames, size: { width: 1280, height: 720 } } });
      const page = await onDeck(context);
      await shot.play(page);
      await context.close();                          // the recording is written when its page closes
      await browser.close();
      const video = readdirSync(frames).find((name) => name.endsWith('.webm'));
      const file = path.join(out, `${shot.name}.avif`);
      // An AVIF image sequence, as the README's films are. The start screen is cut off the front.
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-sseof', `-${shot.seconds}`, '-i', path.join(frames, video), '-an', '-c:v', 'libsvtav1', '-crf', '34', '-pix_fmt', 'yuv420p', '-r', '24', file]);
      rmSync(frames, { recursive: true, force: true });
      say(shot, file, began);
    }
  } finally {
    await bridge.stop();
  }
  console.log(`${taken.length} of ${picked.shots.length} taken, from the made-up demo fleet at graphics ${level}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
