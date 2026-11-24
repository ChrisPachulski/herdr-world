// Shots of the Halo's spine (world/ships/halo/hull.js) from the camera places of its reference
// frames (refs/halo/board.md: 01, 02, 03, 04, 05, 08, 22, 41), and close shots of each of its
// areas: the ball nose and probes, the landing lamps, the nose leg in its well and where its strut meets the belly, the mounting ring,
// the starboard flank and its chine lamp, the tail's stencils, the equipment bay on top, the belly.
// Then the pairs: the reference left, ours right, the same height. Copy it into the walk rig beside
// common.mjs and run it there:
//
//   BERTH=halo PORT=<port> UNCAP=1 node run.mjs "" s-halo-hull.mjs <ours dir>
//
// The hull is posed in this page only, at rest or with the ladder down and the canopy up
// (interior.doors), and every camera is given in the ship's own metres: nose toward +z, port +x.
// ONLY=03,nose picks shots; PAIRS names the folder the pairs go to.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'halo';
const HOME = os.homedir();
const REFS = process.env.REFS || path.join(HOME, 'herdr-ships', 'refs', SHIP, 'frames');
const PAIRS = process.env.PAIRS || path.join(HOME, 'herdr-ships', SHIP, 'pairs');

const SHOTS = [
  { n: '01', file: '01-front34-above-spine-canopy.jpg', open: 0, at: [13.4, 17, 15.9], look: [0, 4.8, 0], fov: 50, ours: 'front three-quarter from above, port' },
  { n: '02', file: '02-side-profile-landed-skids.jpg', open: 0, at: [-26, 3.6, 1.5], look: [0, 5.0, 1.5], fov: 45, ours: 'side profile, starboard, nose right' },
  { n: '03', file: '03-front34-low-nose-gear.jpg', open: 0, at: [7.5, 1.3, 11], look: [0, 5.0, 1.0], fov: 62, ours: 'front three-quarter low, port, nose leg' },
  { n: '04', file: '04-side-below-hanging.jpg', open: 0, at: [-14, 0.5, 3], look: [0, 6.5, 0.5], fov: 60, ours: 'starboard from below' },
  { n: '05', file: '05-rear-nozzle-tail-skids.jpg', open: 0, at: [3.5, 4.0, -12.5], look: [0, 5.3, -6.4], fov: 55, ours: 'the stern close, port quarter' },
  { n: '08', file: '08-underside-nose.jpg', open: 0, at: [1.6, 2.3, 4.5], look: [0, 5.2, 8.6], fov: 62, ours: 'under the nose, looking up' },
  { n: '22', file: '22-canopy-open-colour.jpg', open: 1, at: [2.6, 3.8, 8.4], look: [0, 6.3, 1.6], fov: 60, ours: 'canopy up, close by the nose, port' },
  { n: '41', file: '41-sill-rescue-seat.jpg', open: 0, at: [6.5, 6.4, 1.6], look: [0, 6.0, 1.9], fov: 45, ours: 'the canopy and sill close, port' },
  { n: 'nose', file: '01-front34-above-spine-canopy.jpg', open: 0, at: [2.4, 6.9, 11.8], look: [0, 6.1, 9.0], fov: 40, ours: 'the ball nose, the pitot and the side probes' },
  { n: 'lamps', file: '07-head-on-ladder-canopy-open.jpg', open: 0, at: [1.3, 4.4, 10.0], look: [0, 5.7, 7.0], fov: 42, ours: 'the landing lamps under the nose' },
  { n: 'well', file: '03-front34-low-nose-gear.jpg', open: 0, at: [2.0, 3.6, 7.6], look: [0, 4.6, 5.2], fov: 50, ours: 'the nose leg, its doors and well' },
  { n: 'gear', file: '03-front34-low-nose-gear.jpg', open: 0, at: [3.4, 5.2, 5.4], look: [0, 5.2, 5.2], fov: 45, ours: 'the strut meeting the belly, level, port' },
  { n: 'stern', file: '05-rear-nozzle-tail-skids.jpg', open: 0, at: [2.0, 7.2, -8.8], look: [0, 6.2, -6.3], fov: 45, ours: 'the boat-tail and the mounting ring' },
  { n: 'sbd', file: '02-side-profile-landed-skids.jpg', open: 0, at: [-7.5, 6.6, -0.4], look: [0, 6.2, -0.8], fov: 50, ours: 'the starboard flank: name, registry, chine lamp' },
  { n: 'tail', file: '05-rear-nozzle-tail-skids.jpg', open: 0, at: [2.2, 6.3, -5.0], look: [0, 6.1, -5.6], fov: 62, ours: 'the tail from inside the ring: blast plate, jettison' },
  { n: 'top', file: '01-front34-above-spine-canopy.jpg', open: 0, at: [2.6, 9.8, 0.6], look: [0, 6.8, -1.2], fov: 50, ours: 'over the spine: the equipment bay, fill and vent' },
  { n: 'belly', file: '44-underside-flight.jpg', open: 0, at: [1.6, 1.2, 2.2], look: [0, 5.6, -0.8], fov: 70, ours: 'under the belly: keel, beacon, drains, antenna' },
];

export default async ({ page, wait, shot }) => {
  const only = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
  const list = SHOTS.filter((s) => !only || only.has(s.n));
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(1500);
  const docked = () => page.evaluate((id) => window.herdrWorld.sorties.list().some((s) => s.id === id && s.state === 'docked'), SHIP);
  if (!(await docked())) {
    await berth(page, SHIP);
    await page.reload({ waitUntil: 'load' });
  }
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  const shipKey = await page.evaluate((id) => window.herdrWorld.sorties.list().find((s) => s.id === id && s.state === 'docked').key, SHIP);
  await page.click('#enter-go').catch(() => {});
  await wait(1000);
  await page.addStyleTag({ content: '#cockpit, #orbit, #tags, #skip, #link, #compass, #crosshair, #new-space, #control-tip, #panel, #keys { visibility: hidden !important; }' });
  // A camera put in the ship's metres just before each frame is drawn.
  await page.evaluate((k) => {
    const w = window.herdrWorld;
    w.__halo = w.sorties.craft(k).craft;
    const r = w.renderer;
    const draw = r.render.bind(r);
    const V = w.camera.position.constructor;
    r.render = (scene, cam) => {
      const s = window.__cam;
      if (s && cam === w.camera) {
        const craft = w.__halo;
        craft.updateWorldMatrix(true, false);
        cam.position.copy(craft.localToWorld(new V(...s.at)));
        cam.up.set(0, 1, 0);
        cam.lookAt(craft.localToWorld(new V(...s.look)));
        if (cam.fov !== s.fov) {
          cam.fov = s.fov;
          cam.updateProjectionMatrix();
        }
        cam.updateMatrixWorld();
      }
      return draw(scene, cam);
    };
  }, shipKey);
  const pose = (ajar) => page.evaluate(async (open) => {
    const spec = (await import('/world/ships/halo.js')).default;
    spec.interior.doors(open, window.herdrWorld.__halo.userData.parts);
  }, ajar);
  let ours = null;
  for (const s of list) {
    await pose(s.open);
    await page.evaluate((c) => { window.__cam = c; }, s);
    await wait(700);
    ours = path.dirname(await shot(s.n));
  }
  await pose(0);
  await page.evaluate(() => { window.__cam = null; });
  if (ours) pairs(ours, list);
};

// The pairs: the reference frame left, ours right, both 600 px high, each half labelled.
export function pairs(ours, shots = SHOTS) {
  mkdirSync(PAIRS, { recursive: true });
  const fonts = [process.env.FONT, '/System/Library/Fonts/Supplemental/Arial.ttf', '/System/Library/Fonts/Helvetica.ttc', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 'C:\\Windows\\Fonts\\arial.ttf'];
  const font = fonts.find((f) => f && existsSync(f));
  for (const s of shots) {
    const ref = path.join(REFS, s.file);
    const mine = path.join(ours, `${s.n}.png`);
    if (!existsSync(ref) || !existsSync(mine)) {
      console.log(`pair ${s.n}: FAILED, missing ${existsSync(ref) ? mine : ref}`);
      continue;
    }
    const half = (file, label) => ['(', file, '-resize', 'x600', '-background', '#15181C', '-gravity', 'North', '-splice', '0x34', ...(font ? ['-font', font] : []), '-fill', '#F2F4F6', '-pointsize', '19', '-annotate', '+0+7', label, ')'];
    const out = path.join(PAIRS, `hull-${s.n}.jpg`);
    execFileSync('magick', [...half(ref, `reference: ${s.file.replace(/^\d+-|\.jpg$/g, '')}`), ...half(mine, `ours ${s.n}: ${s.ours}`), '+append', '-quality', '88', out]);
    console.log(`pair ${out}`);
  }
}
