// Matched shots of the Millennium Falcon's main hold (hold.js), one for each of the reference
// board's hold frames 25 to 31, and a few more of the hold's props close, the camera put where it
// best matches that frame's view. Built on p-falcon.mjs's way of boarding and aiming. Outside,
// the berthed hull is shot from the frame's angle and framing; inside, the owner boards, stands
// where the frame's camera stands and looks where it looks; the seat views are taken from the
// seat. The take-off and the stern glow are shot from outside in the hangar as the ship lifts,
// and the jump through the canopy from behind the seats.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-falcon-hold.mjs <shots dir>  (OUT=<dir> for ours/<NN>.png)
//   ONLY=01,02,25 ...                                                    only those frames
//
// The page is set to the frames' 2.35:1 shape. Every overlay is hidden while shooting, so only
// the world is in the picture. A camera given here takes over from the walker's or the cabin's
// for the moment of the shot only: in the hull's metres ('ship', moved with the hull wherever it
// is) or the room's ('room'), the hangar drawn in place of the room when asked ('hangar'). If no
// bridge berths a Falcon, one is berthed in this page only (walk-with-berth.mjs) first.
import path from 'node:path';
import { mkdir, copyFile } from 'node:fs/promises';
import { rep, walkTo, route, until, key, polar, board, closePanel } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const OUT = process.env.OUT || path.join(process.env.HOME, 'herdr-ships', 'falcon', 'ours');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280, H = 545;                                // the frames' 2.35:1
const HINGE = [-4.924, 2.07, -3.467];                   // hull.js: the ramp's hinge
const OUTW = [-0.98476, 0.17391];                       // and the way down it, seen from above
const onRamp = (h) => [HINGE[0] + h * OUTW[0], 0, HINGE[2] + h * OUTW[1]];
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];

// The shots outside, in the hull's metres: +z the nose, port +x, the saucer's middle at
// [0, 3.4, -2.6], its rim 9.6 out; the pod on the starboard edge at x -8.06. `up` turns the
// camera's head; `lift` raises the hull for the shot from under it.
const HULL = [
  ['01', { at: [-25, 12.5, 9.5], look: [0, 2.0, -2.5], fov: 32 }],         // high, ahead and to starboard, the mandibles off to the right
  ['02', { at: [-13.5, 2.0, 22], look: [-3.5, 3.2, 1], fov: 27 }],         // landed, front three-quarter of the starboard side, pod nose-on
  ['03', { at: [-17.5, 3.9, 6.5], look: [-5.0, 3.8, 5.5], fov: 28 }],      // the pod and tube close, starboard, nose right
  ['04', { at: [-15.5, 1.8, -9], look: [-4, 3.0, 3.5], fov: 34 }],         // landed, starboard rear three-quarter
  ['05', { at: [-23, 1.7, 0.5], look: [0, 3.0, 0.5], fov: 30 }],           // near-true starboard side, nose right
  ['06', { at: [-15, 1.6, 27], look: [-1, 2.6, -1], fov: 24 }],            // far, landed, pod left of centre
  ['07', { at: [-11, 12.5, -17], look: [2.5, 3.5, 1.5], fov: 42 }],        // the top from astern, dish on the far side
  ['08', { at: [27, 8, -1.5], look: [0, 3.2, -1.5], fov: 28 }],            // near profile from slightly above, nose left
  ['09', { at: [-11, 0.8, -13], look: [-1, 8.0, -1], fov: 48, lift: 6 }],  // the belly from below and astern, the hull raised over the deck
  ['10', { at: [-15, 0.8, 10], look: [-4, 2.4, -1], fov: 30 }],            // low along the starboard side, the tube's lamps
  ['11', { at: [-6.0, 0.7, 6.5], look: [-2.6, 2.8, 10.5], fov: 62 }],      // under a mandible looking up and forward
  ['12', { at: [-5.5, 0.8, 1.0], look: [0, 1.9, -3.5], fov: 62 }],         // under the belly
  ['13', { at: [-15.5, 1.1, -13], look: [-7, 2.0, -2.5], fov: 40 }],       // landed stance, the ramp down
  ['14', { at: [-8.5, 1.1, 13.5], look: [-2.5, 1.2, 7.5], fov: 40 }],      // the landing legs close
  ['15', { at: [-9.2, 1.25, -7.2], look: [-5.6, 1.6, -2.6], fov: 60 }],    // the ramp down from under the belly, the rams beside it
  ['16', { at: [-12.5, 1.4, -11], look: [-6.4, 1.0, -2.6], fov: 40 }],     // the ramp from the side
  ['39', { at: [-10.6, 4.5, 12.3], look: [-8.06, 3.6, 9.3], fov: 40 }],    // the canopy from outside, close
];

export default async ({ page, wait, shot, press, stand, evalIn }) => {
  await mkdir(OUT, { recursive: true });
  const taken = [];
  const snap = async (nn) => {
    await wait(900);
    const file = await shot(`p${nn}`);
    await copyFile(file, path.join(OUT, `${nn}.png`));
    taken.push(nn);
  };

  // A Falcon to board: the bridge's, or one berthed in this page only.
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

  // The camera for a shot, applied just before the windows and the frame are drawn.
  await evalIn(() => {
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'falcon' && e.state === 'docked');
    window.__craft = world.sorties.craft(s.key).craft;
    window.__key = s.key;
    window.__shot = null;
    const cam = world.camera;
    const apply = () => {
      const want = window.__shot;
      if (!want) return;
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      if (want.space === 'ship') {
        window.__craft.updateWorldMatrix(true, false);
        window.__craft.localToWorld(at);
        window.__craft.localToWorld(look);
      }
      cam.position.copy(at);
      cam.up.set(...(want.up ?? [0, 1, 0])).normalize();
      if (want.space === 'ship' && want.up) cam.up.transformDirection(window.__craft.matrixWorld);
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
      if (!window.__shot || camera !== cam) return render(scene, camera);
      apply();
      if (!window.__shot.hangar) return render(scene, camera);
      // The hangar in place of the room, with the hull on show: the cabin hides it while the
      // owner is in the room.
      const hull = window.__craft.userData.hull;
      const shown = hull?.visible;
      if (hull) hull.visible = true;
      const out = render(world.scene, camera);
      if (hull) hull.visible = shown;
      return out;
    };
  });
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  const free = async () => {
    await evalIn(() => {
      window.__shot = null;
      const cam = window.herdrWorld.camera;
      cam.up.set(0, 1, 0);
    });
  };
  // Where a named part of the room is.
  const partAt = (name) => evalIn((n) => {
    const o = window.herdrWorld.voyage.scene()?.getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, false);
    const v = o.getWorldPosition(o.position.clone());
    return [v.x, v.y, v.z];
  }, name);

  // Into the hold through its doorway: the corridor, then the hold's spawn.
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  await walkTo(page, onRamp(3.6), { label: 'foot' });
  await until(page, (r) => r.ajar >= 1, 15000);
  await walkTo(page, onRamp(1.2), { label: 'up', where: 'room' });
  await route(page, UP_RAMP, { label: 'head', tol: 0.3 });
  await stand('hold', null);
  await wait(600);

  // A shot in the hold: the feet at `feet`, turned toward `look`, the camera at `at` looking at
  // `look` (a point, or the name of a part), all in the room's metres.
  const inRoom = async (nn, { feet, at, look: to, fov = null }) => {
    if (!want(nn)) return;
    const target = typeof to === 'string' ? await partAt(to) : to;
    if (!target) return console.log(`  ${nn}: no part ${to}`);
    await stand(feet, Math.atan2(-(target[0] - feet[0]), -(target[2] - feet[2])));
    await wait(300);
    await aim({ space: 'room', at, look: target, fov });
    await snap(nn);
    await free();
  };
  const TABLE = [4.75 * Math.sin(1.62), 0.8, 4.75 * Math.cos(1.62)];
  const DOOR = polar(0.55, 6.4, 1.2);
  const off = (p, b, d, y) => [p[0] + d * Math.sin(b), y, p[2] + d * Math.cos(b)];
  await inRoom('25', { feet: [3.2, 0, -1.05], at: [3.2, 1.65, -1.05], look: polar(0.62, 5.0, 1.1), fov: 58 });
  await inRoom('26', { feet: off(TABLE, 1.62 + Math.PI, 2.0, 0), at: off(TABLE, 1.62 + Math.PI, 2.0, 1.5), look: [TABLE[0] + 0.6, 0.85, TABLE[2]], fov: 40 });
  await inRoom('27', { feet: off(TABLE, 1.62 + Math.PI, 1.3, 0), at: off(TABLE, 1.62 + Math.PI, 1.0, 1.05), look: [TABLE[0] + 0.2, 0.8, TABLE[2]], fov: 40 });
  await inRoom('28', { feet: [3.6, 0, -1.0], at: [3.75, 1.2, -1.2], look: [3.5, 1.3, 5.3], fov: 50 });
  await inRoom('29', { feet: polar(1.75, 3.6), at: polar(1.7, 4.0, 1.5), look: polar(1.8, 2.3, 1.2), fov: 55 });
  await inRoom('30', { feet: polar(1.98, 3.2), at: polar(1.98, 3.2, 0.95), look: DOOR, fov: 46 });
  await inRoom('31', { feet: [3.2, 0, -0.9], at: [3.2, 1.6, -0.9], look: 'falcon-hold-station', fov: 38 });
  // The props close: the console, the cargo corner and the silver crate, the bench, and the
  // whole room from over the doorway.
  await inRoom('c1', { feet: polar(0.95, 4.6), at: polar(0.95, 4.5, 1.55), look: polar(0.92, 5.95, 0.8), fov: 50 });
  await inRoom('c2', { feet: polar(0.75, 4.2), at: polar(0.8, 4.4, 1.6), look: polar(0.33, 4.0, 0.5), fov: 60 });
  await inRoom('c3', { feet: polar(1.1, 4.0), at: polar(1.1, 4.1, 1.5), look: polar(1.05, 2.4, 0.7), fov: 55 });
  await inRoom('c4', { feet: polar(0.6, 5.6), at: polar(0.55, 6.0, 2.35), look: polar(1.7, 3.6, 0.3), fov: 75 });
  await inRoom('c5', { feet: polar(1.55, 3.4), at: polar(1.55, 3.3, 1.6), look: polar(2.25, 3.75, 0.9), fov: 55 });
  console.log('taken', taken.join(','));
};
