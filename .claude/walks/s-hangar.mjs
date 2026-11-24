// The Bebop's hangar, catwalk and airlock against their frames (16, 19 to 22, 39, 40): the owner
// stands where each frame's camera stands and looks where it looks, the view is drawn again from the
// live camera with no HUD, and each is paired with its frame, the frame left. Then a few views the
// frames do not cover (the stair and lockers, the end wall, the Redtail, the bench and the dog), and
// the frame rate in the hangar and, with FALCON=1, in the Falcon's ring corridor in the same run.
//
//   PORT=<port> UNCAP=1 node run.mjs "" <this file> <outdir>
//
// REFS (default ~/herdr-ships/refs/bebop) says where the frames are; the pairs go to <outdir>/pairs.
// ONLY=19,22 shoots only those. Room metres: the gate's sill at the origin, +z out of the gate, port
// toward +x, the hangar floor at y 0, the catwalk at 4.75.
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';

const SHIP = 'bebop';
const HERE = path.join(os.homedir(), 'herdr-ships');
const RIG = path.join(HERE, SHIP, 'rig');
const REFS = process.env.REFS || path.join(HERE, 'refs', SHIP);
const OURS = path.resolve(process.argv[4] || path.join(os.tmpdir(), 'bebop-hangar'));
const PAIRS = path.join(OURS, 'pairs');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const CATWALK = 4.75;

// [NN, feet, look at (a point, or a part by name), label, a control to work first].
const SHOTS = [
  ['19', [1.2, 0, -11.4], [-4.6, 2.9, -6.2], 'the hangar wide, the Swordfish II, the bench'],
  ['20', [1.2, 0, -4.4], [-3.3, 1.5, -4.6], 'the Swordfish II from the side (port; the frame is starboard)'],
  ['21', [4.05, CATWALK, -10.6], [2.2, 0.4, -5.6], 'from the catwalk over the Hammerhead'],
  ['22', [-4.9, 0, -9.5], [-6.9, 2.4, -12.4], 'the ladder corner, the crate, the cage'],
  ['16', [1.4, 0, -0.5], [-3.4, 2.6, -10.0], 'just inside the gate, looking in'],
  ['39', [-5.9, 0, -17.6], [-5.9, 1.1, -20.0], 'the airlock porthole from the hangar'],
  ['40', [-5.9, 0, -20.7], [-5.9, 1.2, -22.8], 'the outer hatch in its red bulkhead'],
  ['h1', [1.6, 0, -10.6], [5.2, 1.8, -16.6], 'the stair and the lockers'],
  ['h2', [0.0, 0, -8.0], [0.0, 2.8, -20.0], 'the end wall'],
  ['h3', [-0.6, 0, -13.0], [-3.3, 1.2, -16.7], 'the Redtail'],
  ['h4', [-5.2, 0, -5.4], [-6.4, 1.0, -3.8], 'the bench and the dog'],
  ['h5', [3.6, CATWALK, -5.0], [6.0, 5.6, -10.0], 'the landing and the catwalk from the bridge door'],
  ['h6', [0.2, 0, -12.6], [3.4, 1.3, -5.6], 'the Hammerhead from the aisle'],
];

export default async ({ page, wait, stand, look, press, evalIn }) => {
  const { until, closePanel, aim, fps, polar, rates } = await import(pathToFileURL(path.join(RIG, 'common.mjs')).href);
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
  await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'hangar'), SHIP);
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
  // The frame rate in the hangar, from inside the gate looking aft down its length, once.
  if (!ONLY || process.env.FPS) {
    await stand([0.6, 0, -1.6]);
    await look([-1.6, 2.4, -14.0]);
    await wait(1500);
    await fps(page, 'Bebop: the hangar from the gate');
  }
  // Spike's seat in the Swordfish II, from the aisle by its cockpit, pointed at as the owner would.
  if (!ONLY || ONLY.includes('seat')) {
    await stand([-0.9, 0, -5.2]);
    const pointing = await aim(page, 'bebop-swordfish-canopy');
    console.log('  seat: pointing at', pointing);
    await press('hangar-swordfish');
    await until(page, (r) => r.sitting === 'hangar-swordfish', 8000);
    await closePanel(page);
    await wait(2000);
    await grab('seat');
  }
  // The Falcon's ring corridor, by the well passage, for comparison in the same run.
  if (process.env.FALCON) {
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon' && s.state === 'docked'), null, { timeout: 120000 });
    await wait(2000);
    await page.click('#enter-go').catch(() => {});
    await evalIn(() => window.herdrWorld.voyage.drop('falcon', 'corridor'));
    await until(page, (r) => r.where === 'room', 30000);
    await closePanel(page);
    await stand(polar(-0.35, 6.4));
    await look(polar(-1.6, 7.45, 1.4), 0);
    await wait(2500);
    await fps(page, 'Falcon: ring corridor by the well passage');
  }
  console.log('RATES', JSON.stringify(rates));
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
