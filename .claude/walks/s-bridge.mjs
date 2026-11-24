// The Bebop's bridge against its frames (23, 25 to 28, 38, 44): the owner stands where each frame's
// camera stands and looks where it looks, the view is drawn again from the live camera with no HUD,
// and each is paired with its frame, the frame left. Then Jet's seat, a look from the door, the frame
// rate on the bridge and in the Falcon's ring corridor in the same run.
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
const OURS = path.resolve(process.argv[4] || path.join(os.tmpdir(), 'bebop-bridge'));
const PAIRS = path.join(OURS, 'pairs');
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const FLOOR = 4.75;

// [NN, feet, look at (a point, or a part by name), label, a control to work first]; room metres.
const SHOTS = [
  ['23', [0.9, FLOOR, -3.6], [0, 6.1, 0.6], 'the bridge from behind the helm'],
  ['27', [-0.2, FLOOR, -0.45], [0, 6.4, 0.6], 'at the windows, the middle pane'],
  ['26', [-0.6, FLOOR, -2.2], [-2.0, 5.9, -3.6], 'the grid console, the screens, the stool'],
  ['25', [0.5, FLOOR, -0.55], [0, 5.7, -2.6], 'the helm from in front'],
  ['44', [-0.35, FLOOR, -0.55], [-0.26, 5.12, 0.1], 'the registry screen'],
  ['38', [0.6, FLOOR, -4.4], [2.6, 5.8, -4.6], 'the octagonal hatch, its door open'],
  ['b1', [2.1, FLOOR, -5.0], [-0.6, 5.8, -0.6], 'from the door, forward'],
  ['b2', [-1.0, FLOOR, -4.9], [-2.0, 6.4, -3.2], 'the overhead screens and the pillar'],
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
  await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'bridge'), SHIP);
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
  // The frame rate on the bridge, from the door looking forward, once.
  await stand([2.1, FLOOR, -5.0]);
  await look([-0.6, 5.8, -0.6]);
  await wait(1500);
  await fps(page, 'Bebop: the bridge from the door');
  // The same with the bridge's own zone hidden, so its share of the draw calls shows.
  const show = (on) => evalIn((visible) => {
    const W = window.herdrWorld;
    let found = 0;
    for (const scene of [W.scene, W.voyage.scene()]) {
      scene?.traverse((o) => {
        if (o.name === 'zone:bridge') {
          for (const child of o.children) child.visible = visible;
          found += 1;
        }
      });
    }
    return found;
  }, on);
  console.log('bridge zones hidden:', await show(false));
  await wait(800);
  await fps(page, 'Bebop: the same view, the bridge zone hidden');
  await show(true);
  // Jet's seat.
  if (!ONLY || ONLY.includes('28')) {
    await stand([0.95, FLOOR, -2.75]);
    await aim(page, 'bebop-helm-seat');
    await press('bridge-helm');
    await until(page, (r) => r.sitting === 'bridge-helm', 8000);
    await closePanel(page);
    await wait(1800);
    await grab('28');
    said['28'] = "from Jet's seat at the helm";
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
