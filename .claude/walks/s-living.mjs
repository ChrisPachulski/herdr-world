// The Bebop's living quarters against their frames (29 to 37, 45): the owner stands where each
// frame's camera stands and looks where it looks, the view is drawn again from the live camera with
// no HUD, and each is paired with its frame, the frame left. Plus a look into the kitchen, which no
// frame shows.
//
//   PORT=<port> UNCAP=1 node run.mjs "" <this file> <outdir>
//
// REFS (default ~/herdr-ships/refs/bebop) says where the frames are; the pairs go to <outdir>/pairs.
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';

const SHIP = 'bebop';
const HERE = path.join(os.homedir(), 'herdr-ships');
const RIG = path.join(HERE, SHIP, 'rig');
const REFS = process.env.REFS || path.join(HERE, 'refs', SHIP);
const OURS = path.resolve(process.argv[4] || path.join(os.tmpdir(), 'bebop-living'));
const PAIRS = path.join(OURS, 'pairs');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

// [NN, feet, look at (a point, or a part by name), label, a control to work first]; room metres.
const SHOTS = [
  ['36', [0, 0, -21.0], [0, 1.2, -30], 'the pathway, aft'],
  ['37', [-0.3, 0, -25.4], [0, 0.8, -36], 'the pathway, aft to the living room'],
  ['k1', [2.4, 0, -27.4], [4.4, 0.8, -29.4], 'the kitchen, the range'],
  ['k2', [2.4, 0, -28.0], [6.4, 1.0, -25.8], 'the kitchen, counter and table'],
  ['32', [0, 0, -29.6], [1.0, 0.4, -41], 'into the living room from the door'],
  ['30', [0, 0, -31.6], [0, -1.2, -36.6], 'the couches and table from the platform'],
  ['33', [-1.0, 0, -32.0], [0, -1.2, -36.0], 'the table from above'],
  ['29', [0.8, -1.2, -32.9], [1.6, 0.6, -41], 'the room wide, to the gallery'],
  ['31', [2.6, -1.2, -34.2], [-1.2, 0, -39.5], 'the couch and armchair'],
  ['34', [0.6, -1.2, -33.6], [1.8, 1.4, -41], 'the gallery and hatch'],
  ['35', [1.4, -1.2, -38.6], [2.0, 1.8, -40.5], 'the landing rail and lamp'],
  ['45', [0.0, -1.2, -35.5], 'bebop-tv-screen', 'the TV, on', 'living-tv'],
];

export default async ({ page, wait, stand, look, press }) => {
  const { until, closePanel, aim } = await import(pathToFileURL(path.join(RIG, 'common.mjs')).href);
  const { berth } = await import(pathToFileURL(path.join(RIG, 'walk-with-berth.mjs')).href);
  mkdirSync(OURS, { recursive: true });
  const grab = async (nn) => {
    const url = await page.evaluate(() => {
      const W = window.herdrWorld;
      W.voyage.prerender(W.renderer);
      W.renderer.render(W.voyage.scene() ?? W.scene, W.camera);
      return W.renderer.domElement.toDataURL('image/png');
    });
    const file = path.join(OURS, `${nn}.png`);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
  };
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await page.click('#enter-go').catch(() => {});
  await wait(3000);
  await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'living'), SHIP);
  await until(page, (r) => r.where === 'room', 30000);
  await closePanel(page);
  const said = {};
  for (const [nn, feet, target, label, first] of SHOTS) {
    if (ONLY && !ONLY.includes(nn)) continue;
    const ok = await stand(feet);
    if (!ok) console.log(`  ${nn}: could not stand at ${JSON.stringify(feet)}`);
    if (first) {
      await press(first);
      await wait(1500);
    }
    if (typeof target === 'string') await aim(page, target);
    else await look(target);
    await wait(1200);
    await grab(nn);
    said[nn] = label;
  }
  // The frame rate standing in the pathway, once.
  await stand([0, 0, -21.0]);
  await look([0, 1.2, -30]);
  await wait(1500);
  const fps = await page.evaluate(() => new Promise((done) => {
    let n = 0;
    const t0 = performance.now();
    const tick = () => {
      n += 1;
      if (performance.now() - t0 < 3000) requestAnimationFrame(tick);
      else done((n * 1000) / (performance.now() - t0));
    };
    requestAnimationFrame(tick);
  }));
  console.log(`FPS pathway ${fps.toFixed(1)}`);
  mkdirSync(PAIRS, { recursive: true });
  const font = ['/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find(existsSync);
  const half = (file, label) => ['(', file, '-resize', 'x600', '-gravity', 'North', '-background', '#151515', '-splice', '0x34',
    ...(font ? ['-font', font] : []), '-fill', 'white', '-pointsize', '20', '-annotate', '+0+7', label, ')'];
  const frames = readdirSync(path.join(REFS, 'frames')).filter((f) => /^\d\d-.*\.jpg$/.test(f));
  for (const nn of Object.keys(said)) {
    const frame = frames.find((f) => f.startsWith(`${nn}-`));
    if (!frame) continue;
    execFileSync('magick', [...half(path.join(REFS, 'frames', frame), `${nn} reference`), ...half(path.join(OURS, `${nn}.png`), `${nn} ours: ${said[nn]}`), '+append', '-quality', '85', path.join(PAIRS, `${nn}.jpg`)]);
    console.log(`PAIR ${path.join(PAIRS, `${nn}.jpg`)}`);
  }
};
