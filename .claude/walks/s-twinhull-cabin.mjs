// The Twinhull's passenger cabin, shot: dropped into the cabin, the owner stands where frame 34's
// camera stands (the aft end of the aisle, looking forward over the seat backs) and where frame 35's
// stands (the forward end, looking aft down the tube), then at the door from the bay, the seats, a
// window and its shade, both bulkheads, the switch; the lights put out and on again, a shade pulled,
// the screens in flight words, and the frame rate looking aft down the aisle.
//
//   BERTH=twinhull PORT=<port> UNCAP=1 node run.mjs "" s-twinhull-cabin.mjs <outdir>
//
// ONLY=<name,name,...> takes only those shots. Every measure is twinhull/plan.js's, read from the
// lane the bridge serves.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { until, fps, closePanel } from './common.mjs';

const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/twinhull/plan.js')).href);
const { LAYOUT, MAIN } = P;
const X = LAYOUT.cabin.x;
const D = LAYOUT.doors.z;
const PI = Math.PI;
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const REFS = process.env.REFS || path.join(process.cwd(), '..', '..', 'refs', 'twinhull', 'frames');   // the reference frames
const PAIRS = process.env.PAIRS || path.join(process.cwd(), '..', 'pairs');                       // where the matched pairs go

// The font for the pairs' labels: FONT, or the first of a few common ones found on this machine.
function font() {
  if (process.env.FONT) return process.env.FONT;
  const roots = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts', path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = readdirSync(root, { recursive: true }).map(String).find((f) => /^(Arial Bold|DejaVuSans-Bold|arialbd)\.ttf$/i.test(path.basename(f)));
    if (found) return path.join(root, found);
  }
  return null;
}

// The frame (left) and our shot (right), each 600 px high under its label, side by side.
function pair(n, ours, note) {
  const face = font();
  const ref = path.join(REFS, ({ 34: '34-cabin-airline-seats.jpg', 35: '35-cabin-tube-empty.jpg' })[n]);
  if (!existsSync(ref) || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const half = (file, words) => ['(', '-size', '900x72', '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', '19', '-gravity', 'center', `caption:${words}`, '(', file, '-resize', 'x600', ')', '-gravity', 'center', '-append', ')'];
  execFileSync('magick', [...half(ref, `reference ${path.basename(ref, '.jpg')}`), ...half(ours, `ours ${n} (${note})`), '-background', '#111111', '+append', '-quality', '88', out]);
  return out;
}

export default async ({ page, wait, shot, press, stand, look, face, evalIn, where, point }) => {
  // Only the world's canvas in the pictures: the overlays hidden.
  const bare = () => page.addStyleTag({ content: 'body > *:not(#view):not(:has(#view)) { visibility: hidden !important; }' });
  const take = async (name, at, toward, settle = 900) => {
    if (ONLY && !ONLY.has(name)) return;
    await stand(at);
    await wait(200);
    if (Array.isArray(toward)) await look(toward);
    else await face(toward, 0);
    await wait(settle);
    await closePanel(page);
    await shot(`cabin-${name}`);
  };
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'twinhull' && s.state === 'docked'), null, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('drop', await evalIn(() => window.herdrWorld.voyage.drop('twinhull', 'cabin')));
  const inside = await until(page, (r) => r.zone === 'cabin', 120000);
  console.log('in', JSON.stringify(inside));
  await wait(2500);
  await bare();

  await take('34-aft-looking-forward', [X, MAIN, -6.0], [X, MAIN + 1.3, 4.0]);
  await take('35-fore-looking-aft', [X, MAIN, 5.25], [X, MAIN + 1.45, -6.0]);
  await take('door-from-bay', [1.2, MAIN, D], [X + 0.4, MAIN + 1.3, D + 0.4]);
  await take('door-from-cabin', [X + 0.2, MAIN, D + 0.6], [2.4, MAIN + 1.2, D - 0.1]);
  await take('seats', [X, MAIN, -1.9], [X + 0.75, MAIN + 0.7, 0.1]);
  await take('seat-backs', [X - 0.05, MAIN, 2.6], [X - 0.75, MAIN + 0.9, 3.6]);
  await take('window', [X + 0.2, MAIN, 1.2], [X + 1.25, MAIN + 1.15, 1.95]);
  await take('aft-bulkhead', [X, MAIN, -4.95], [X, MAIN + 1.2, -6.4]);
  await take('fore-bulkhead', [X, MAIN, 3.8], [X, MAIN + 1.25, 5.6]);
  await take('switch', [3.1, MAIN, -2.3], [2.55, MAIN + 1.2, -1.95]);
  await take('screen', [X + 0.1, MAIN, -1.9], [X - 0.55, MAIN + 1.95, -3.6]);

  if (!ONLY || ONLY.has('controls')) {
    await stand([3.1, MAIN, -2.3]);
    await look([2.55, MAIN + 1.25, -1.95]);
    await wait(400);
    console.log('point switch', JSON.stringify(await point('twinhull-cabin-light-switch')));
    await press('cabin-lights');
    await wait(700);
    const lamps = () => evalIn(() => {
      const zone = window.herdrWorld.voyage.scene().getObjectByName('zone:cabin');
      const found = [];
      zone?.traverse((o) => {
        if (o.isPointLight) found.push(o.intensity);
      });
      return found;
    });
    console.log('cabin lamps after one click', JSON.stringify(await lamps()));
    await stand([X, MAIN, -6.0]);
    await look([X, MAIN + 1.3, 4.0]);
    await wait(900);
    await shot('cabin-lights-off');
    await press('cabin-lights');
    await wait(500);
    await stand([X + 0.2, MAIN, 1.2]);
    await look([X + 1.25, MAIN + 1.15, 1.95]);
    await wait(300);
    for (const n of [9, 10]) await press(`cabin-shade-${n}`);
    await wait(1200);
    await shot('cabin-shades-pulled');
    for (const n of [9, 10]) await press(`cabin-shade-${n}`);
    await wait(1200);
  }

  if (!ONLY || ONLY.has('fps')) {
    await stand([X, MAIN, 0.5]);
    await look([X, MAIN + 1.4, -6.0]);
    await wait(1500);
    await fps(page, 'Twinhull: cabin, looking aft down the aisle');
    await look([X, MAIN + 1.4, 5.6]);
    await wait(1000);
    await fps(page, 'Twinhull: cabin, looking forward down the aisle');
  }
  const dir = path.resolve(process.argv[4] || '.');
  for (const [n, name, note] of [[34, 'cabin-34-aft-looking-forward', 'from the aft end of the aisle'], [35, 'cabin-35-fore-looking-aft', 'from the forward end, looking aft']]) {
    if (!ONLY || ONLY.has(name.slice(6))) console.log('pair', pair(n, path.join(dir, `${name}.png`), note));
  }
  console.log('final', JSON.stringify(await where()));
};
