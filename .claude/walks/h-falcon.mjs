// Matched shots of the Millennium Falcon's hull outside: one picture for each hull frame of the
// reference board (refs/falcon/board.md, frames 01 to 14, 39, 43 and 44), the camera where that
// frame's camera stands, plus the stern landed (the drive's dark grille) and a few close views.
// The owner boards to the porch and walks to the ramp's foot so the ramp is down, as in 13 to 16;
// 09 lifts the hull for the view from under it, and 43 and 44 lift it to the height of a take-off
// with the gear folded, the drive lit by flight.js as the gear goes up.
//
//   cp h-falcon.mjs <rig> && cd <rig> && PORT=<port> UNCAP=1 node run.mjs "" h-falcon.mjs <shots dir>
//   OUT=<dir>   where the NN.png copies go (default <shots dir>/ours)
//   ONLY=01,05  only those shots
//
// The page is set to the frames' 2.35:1 shape and every overlay is hidden. A camera given here
// takes over from the walker's for the moment of the shot, in the hull's metres (moved with the
// hull). If no bridge berths a Falcon, one is berthed in this page only (walk-with-berth.mjs).
import path from 'node:path';
import { mkdir, copyFile } from 'node:fs/promises';
import { walkTo, until, board } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280, H = 545;                                // the frames' 2.35:1
const HINGE = [-4.924, 2.07, -3.467];                   // plan.js: the ramp's hinge
const OUTW = [-0.98476, 0.17391];                       // and the way down it, seen from above
const onRamp = (h) => [HINGE[0] + h * OUTW[0], 0, HINGE[2] + h * OUTW[1]];

// The shots, in the hull's metres: +z the nose, port +x, the saucer's middle at [0, 2.9, -2.6],
// its rim 9.6 out; the pod on the starboard edge at x -8.06. `lift` raises the hull for the shot,
// `gear` folds the legs (0 down, 1 away).
const SHOTS = [
  ['01', { at: [-25, 13.5, 9.5], look: [0, 2.4, -2.5], fov: 32 }],         // high, ahead and to starboard, the mandibles off to the right
  ['02', { at: [-13.5, 1.7, 22], look: [-3.5, 2.7, 1], fov: 27 }],         // landed, front three-quarter of the starboard side, pod nose-on
  ['03', { at: [-17.5, 3.6, 6.5], look: [-5.0, 3.4, 5.5], fov: 28 }],      // the pod and tube close, starboard, nose right
  ['04', { at: [-15.5, 1.8, -9], look: [-4, 2.6, 3.5], fov: 34 }],         // landed, starboard rear three-quarter
  ['05', { at: [-23, 1.7, 0.5], look: [0, 2.6, 0.5], fov: 30 }],           // near-true starboard side, nose right
  ['06', { at: [-15, 1.6, 27], look: [-1, 2.2, -1], fov: 24 }],            // far, landed, pod left of centre
  ['07', { at: [-11, 12.5, -17], look: [2.5, 3.0, 1.5], fov: 42 }],        // the top from astern, dish on the far side
  ['08', { at: [27, 8, -1.5], look: [0, 2.8, -1.5], fov: 28 }],            // near profile from slightly above, nose left
  ['09', { at: [-11, 0.8, -13], look: [-1, 8.0, -1], fov: 48, lift: 6 }],  // the belly from below and astern, the hull raised over the deck
  ['10', { at: [-15, 0.8, 10], look: [-4, 2.0, -1], fov: 30 }],            // low along the starboard side, the tube's lamps
  ['11', { at: [-6.0, 0.7, 6.5], look: [-2.6, 2.4, 10.5], fov: 62 }],      // under a mandible looking up and forward
  ['12', { at: [-5.5, 0.8, 1.0], look: [0, 1.6, -3.5], fov: 62 }],         // under the belly
  ['13', { at: [-15.5, 1.1, -13], look: [-7, 1.6, -2.5], fov: 40 }],       // landed stance, the ramp down
  ['14', { at: [-8.5, 1.1, 13.5], look: [-2.5, 1.0, 7.5], fov: 40 }],      // the landing legs close
  ['39', { at: [-10.6, 4.0, 12.3], look: [-8.06, 3.1, 9.3], fov: 40 }],    // the canopy from outside, close
  ['43', { at: [-26, 3.5, -30], look: [0, 6.0, -2.6], fov: 22, lift: 3, gear: 1 }],    // leaving low and flat, the burn at the stern
  ['44', { at: [-5, -2.0, -24], look: [0, 6.5, -2.6], fov: 34, lift: 4, gear: 1 }],    // from below and astern, the stern band lit
  ['s1', { at: [3, 3.0, -24], look: [0, 2.9, -2.6], fov: 40 }],            // the stern landed: the drive's dark grille
  ['s2', { at: [-14, 3.2, -3], look: [-9.4, 2.9, -2.6], fov: 34 }],        // the starboard docking ring and the trench, close
  ['s3', { at: [9, 9.5, 4], look: [2.5, 4.8, -2], fov: 46 }],              // the dish and the upper turret, close
  ['s4', { at: [-3, 9, -15], look: [0, 4.2, -8], fov: 46 }],               // the rear deck's vents
  ['s5', { at: [-12.5, 3.2, 3.0], look: [-8.06, 3.1, 4.5], fov: 34 }],     // the collar and the tube's red lamps
];

export default async ({ page, wait, shot, evalIn }, ...rest) => {
  const OUT = process.env.OUT || path.join(process.cwd(), 'ours');
  await mkdir(OUT, { recursive: true });
  const taken = [];
  const snap = async (nn) => {
    await wait(900);
    const file = await shot(`h${nn}`);
    await copyFile(file, path.join(OUT, `${nn}.png`));
    taken.push(nn);
  };
  void rest;

  // A Falcon: the bridge's, or one berthed in this page only.
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(1500);
  const berthed = await evalIn(() => window.herdrWorld.sorties.list().some((s) => s.id === 'falcon' && s.state === 'docked'));
  if (!berthed) {
    await berth(page, 'falcon');
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon' && s.state === 'docked'), null, { timeout: 120000 });
    console.log('berthed a Falcon in this page');
  }
  await page.setViewportSize({ width: W, height: H });
  await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #view { visibility: visible !important; }' });

  // The camera for a shot, applied just before the frame is drawn, in the hull's metres.
  await evalIn(() => {
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'falcon' && e.state === 'docked');
    window.__craft = world.sorties.craft(s.key).craft;
    window.__shot = null;
    const cam = world.camera;
    const apply = () => {
      const want = window.__shot;
      if (!want) return;
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      window.__craft.updateWorldMatrix(true, false);
      window.__craft.localToWorld(at);
      window.__craft.localToWorld(look);
      cam.position.copy(at);
      cam.up.set(0, 1, 0);
      cam.lookAt(look);
      if (want.fov && cam.fov !== want.fov) {
        cam.fov = want.fov;
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld();
    };
    const pre = world.voyage.prerender;
    world.voyage.prerender = (r) => {
      apply();
      return pre.call(world.voyage, r);
    };
    const render = world.renderer.render.bind(world.renderer);
    world.renderer.render = (scene, camera) => {
      if (window.__shot && camera === cam) apply();
      return render(scene, camera);
    };
  });
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  // Fold the gear as the hangar's flight does (each leg shrinks up into the top of its group).
  const gear = (fold) => evalIn((f) => {
    window.__craft.traverse((c) => {
      if (!c.userData.gear) return;
      c.userData.base ??= c.scale.x || 1;
      const left = Math.max(0.001, 1 - f);
      c.scale.setScalar(c.userData.base * left);
      c.visible = f < 1;
    });
  }, fold);

  // To the porch, and to the ramp's foot so it comes down.
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  await walkTo(page, onRamp(3.6), { label: 'foot' });
  const open = await until(page, (r) => r.ajar >= 1, 15000);
  console.log('ramp', open.ajar);
  for (const [nn, s] of SHOTS) {
    if (!want(nn)) continue;
    if (s.lift) await evalIn((h) => { window.__craft.position.y += h; window.__craft.updateMatrixWorld(true); }, s.lift);
    if (s.gear) await gear(s.gear);
    await aim(s);
    await snap(nn);
    if (s.gear) await gear(0);
    if (s.lift) await evalIn((h) => { window.__craft.position.y -= h; window.__craft.updateMatrixWorld(true); }, s.lift);
  }
  await aim(null);
  console.log('taken', taken.join(','));
};
