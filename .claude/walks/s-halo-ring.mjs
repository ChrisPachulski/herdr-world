// Shots of the Halo's ring (world/ships/halo/ring.js) from the camera places of its reference
// frames (refs/halo/board.md: 02, 05, 06, 09, 11, 13, 16, 17, 19), and close shots of each of its
// areas: the skid shoe, the bottom pod's lift nozzles, the vanes at the exit, the hub collar and
// spokes, the port nav lamp. Then the pairs: the reference left, ours right, the same height.
// Copy it into the walk rig beside common.mjs and run it there:
//
//   BERTH=halo PORT=<port> UNCAP=1 node run.mjs "" s-halo-ring.mjs <ours dir>
//
// The hull is posed in this page only, at rest or with the ladder down and the canopy up
// (interior.doors), and every camera is given in the ship's own metres: nose toward +z, port +x.
// ONLY=09,shoe picks shots; PAIRS names the folder the pairs go to.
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
  { n: '02', file: '02-side-profile-landed-skids.jpg', open: 0, at: [-26, 3.6, 1.5], look: [0, 5.0, 1.5], fov: 45, ours: 'side profile, starboard, nose right' },
  { n: '05', file: '05-rear-nozzle-tail-skids.jpg', open: 0, at: [3.5, 4.0, -12.5], look: [0, 5.3, -6.4], fov: 55, ours: 'the stern close, port quarter' },
  { n: '06', file: '06-rear34-tail-skid.jpg', open: 0, at: [12, 3.0, -16], look: [0, 5.0, -2.5], fov: 55, ours: 'rear three-quarter, port' },
  { n: '09', file: '09-annular-wing-ring-legs.jpg', open: 0, at: [-10, 1.0, -14], look: [0, 5.6, -3.4], fov: 55, ours: 'the ring from low behind, starboard' },
  { n: '11', file: '11-ring-wing-front34.jpg', open: 0, at: [-14, 3.4, 9], look: [0, 5.3, -2.0], fov: 55, ours: 'front three-quarter, starboard' },
  { n: '13', file: '13-duct-ring-vanes-close.jpg', open: 0, at: [-9.5, 2.3, 3.5], look: [-1.0, 6.2, -3.4], fov: 58, ours: 'the ring close, starboard front' },
  { n: '16', file: '16-ring-thrusters-concentric.jpg', open: 0, at: [0.4, 6.0, -12.3], look: [0, 6.1, -4], fov: 74, ours: 'straight from behind: ring, vanes, pods' },
  { n: '17', file: '17-landed-legs-engine-run.jpg', open: 1, at: [-13, 2.3, 9], look: [0, 4.2, -1], fov: 55, ours: 'landed, ladder down, front three-quarter starboard' },
  { n: '19', file: '19-landed-legs-footpads.jpg', open: 0, at: [9, 1.4, 13], look: [0, 4.3, -1], fov: 55, ours: 'landed, front three-quarter low, port' },
  { n: 'shoe', file: '02-side-profile-landed-skids.jpg', open: 0, at: [8.2, 1.1, 0.2], look: [5.0, 0.7, -3.3], fov: 42, ours: 'the port ring leg and its skid shoe' },
  { n: 'lift', file: '13-duct-ring-vanes-close.jpg', open: 0, at: [2.6, 0.35, 0.8], look: [0, 1.3, -3.4], fov: 55, ours: 'under the ring: the bottom pod and its lift nozzles' },
  { n: 'vanes', file: '12-four-ducted-rings-flight.jpg', open: 0, at: [3.2, 7.4, -11.5], look: [0, 6.2, -4.4], fov: 46, ours: 'the exit from behind and above: vanes, posts, collar' },
  { n: 'hub', file: '09-annular-wing-ring-legs.jpg', open: 0, at: [3.6, 10.6, 1.2], look: [0, 6.6, -3.4], fov: 50, ours: 'over the spine: the spokes and the hub collar' },
  { n: 'nav', file: '12-four-ducted-rings-flight.jpg', open: 0, at: [8.6, 6.9, 0.2], look: [5.2, 6.2, -3.45], fov: 38, ours: 'the port pod: red nav lamp, pylon, lift nozzles' },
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
    const out = path.join(PAIRS, `ring-${s.n}.jpg`);
    execFileSync('magick', [...half(ref, `reference: ${s.file.replace(/^\d+-|\.jpg$/g, '')}`), ...half(mine, `ours ${s.n}: ${s.ours}`), '+append', '-quality', '88', out]);
    console.log(`pair ${out}`);
  }
}
