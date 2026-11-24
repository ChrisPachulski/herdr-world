// Matched shots of Duck Dodgers' rocket as it is built now: one picture of our ship for each frame
// of the reference board (refs/dodgers/board.md), the camera put where it best matches that frame's
// view. No ship code is changed; only the camera moves, for the moment of each shot.
//
// Outside, the berthed hull is orbited at the frame's angle and framing. The series' ship and
// ours both fly level, nose forward: the frame's forward is our nose (+z), its dorsal our +y, its
// flank our +x (port) or -x. The other ships are hidden while the camera is outside, so nothing
// stands between it and the hull.
//
// Inside, the owner boards as the walk does (porch, crate, ladder, hatch) and the camera stands
// where the frame's camera stands in the bridge, in our cockpit; the seat view is the seat's own.
// The flame frames are shot from outside, the hangar drawn, as the rocket lifts. Frames with no
// room of ours to match are shot at the nearest place and listed in MISSING (pairs.sh labels them).
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-dodgers.mjs <shots dir>      (OUT=<dir> for <NN>.png)
//   ONLY=01,02,25 ...                                                     only those frames
import path from 'node:path';
import { mkdir, copyFile } from 'node:fs/promises';
import { rep, until, board, closePanel } from './common.mjs';
import { berthHere } from './w-dodgers.mjs';

const OUT = process.env.OUT || path.join(process.env.HOME, 'herdr-ships', 'dodgers', 'ours');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280, H = 720;                                // the frames' 16:9

// Every frame has a place of ours now: the rooms the series shows are all built (decks.js, chambers.js).
export const MISSING = {};

///////////////
// The hull's axes
///////////////

// The series' ship axes laid on ours: forward f along +z from the body's middle, dorsal u along
// +y from its axis, flank s along +x. A point and a direction in those terms, in the hull's metres.
const MID = [3.6, 2.6];                                 // the body's axis over the deck, and its middle along it
const point = ([f, u = 0, s = 0]) => [s, MID[0] + u, MID[1] + f];
const along = ([f, u, s]) => [s, u, f];
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// A camera `dist` from `look` (ship terms), off the flank `side` (+1 or -1), `az` radians toward
// the nose and `el` toward the dorsal; its head toward the dorsal, then turned `roll` radians
// about the line of sight (positive turns the picture clockwise).
function orbit({ look, side = 1, az = 0, el = 0, dist, roll = 0, fov, lift = 0 }) {
  const d = norm(along([Math.cos(el) * Math.sin(az), Math.sin(el), side * Math.cos(el) * Math.cos(az)]));
  const target = point(look);
  const at = target.map((v, i) => v + dist * d[i]);
  const view = d.map((v) => -v);
  let up = along([0, 1, 0]);
  up = norm(cross(cross(view, up), view));
  const right = cross(view, up);
  const c = Math.cos(roll), s = Math.sin(roll);
  up = up.map((v, i) => c * v - s * right[i]);
  return { at, look: target, up, fov, lift };
}

// Each hull frame: where the camera stands against the series' ship, read off the frame.
const HULL = [
  ['01', orbit({ look: [4.5, 0], side: -1, az: 0.05, el: -0.02, dist: 8, fov: 50 })],                 // the flank close, nose running off right
  ['02', orbit({ look: [-1.5, 0.6], side: 1, az: 0, el: -0.04, dist: 36, fov: 40 })],                // the whole ship in profile, low, nose left
  ['04', orbit({ look: [-2, 0.5], side: 1, az: -0.6, el: 0.6, dist: 24, fov: 50 })],                 // from above and behind, nose upper left
  ['05', orbit({ look: [-2, 0.5], side: 1, az: -0.5, el: -0.2, dist: 32, fov: 40 })],                // three-quarter from below the flank and behind, small, nose left
  ['06', orbit({ look: [-7.4, 0.55, 4.3], side: 1, az: -0.3, el: 0.12, dist: 7, fov: 55 })],         // the nacelle close from the flank
  ['07', orbit({ look: [-9.5, 0.55, 4.3], side: 1, az: -1.25, el: 0.05, dist: 6.5, fov: 55 })],      // the nacelle's rear, from astern
  ['08', orbit({ look: [0, 0], side: -1, az: 0.1, el: -1.05, dist: 30, fov: 45 })],                  // from below, the nose to the right
  ['09', orbit({ look: [2.7, -1.85], side: 1, az: 0.1, el: -0.9, dist: 4.2, fov: 55 })],             // the belly close at the turret
  ['10', orbit({ look: [2.7, -1.6], side: -1, az: 0.4, el: -0.55, dist: 6, fov: 55 })],              // under the curve of the belly, the turret's hatch
  ['11', orbit({ look: [-8.6, 0.6, 1.4], side: 1, az: -0.3, el: 0.25, dist: 4.5, fov: 55 })],        // a winglet close against the hull
  ['13', orbit({ look: [9.5, 0], side: -1, az: 0.6, el: -0.2, dist: 10, fov: 55 })],                 // the bow close, from ahead and below
  ['40', orbit({ look: [-3, 0.8], side: 1, az: -0.7, el: 0.2, dist: 20, fov: 50 })],                 // rear three-quarter: the fin, the nacelles, the body running off forward
];

// The rooms, in the rooms' metres (plan.js): the camera's place, what it looks at, the field of view,
// and the area the owner stands in so its zone is drawn. The bridge's window faces +z, the console
// ring r 4.1 to 4.95 in front; the rooms behind run on one deck (the passage at z -7.95, the port
// bay at x 8.5, the briefing room at (3, -16.5), the core and the cargo hold at z -27).
const ROOM = [
  ['14', 'bridge', { at: [0, 3.9, -3.6], look: [0, 0.5, 1.0], fov: 80 }],
  ['15', 'bridge', { at: [0, 4.3, -1.2], look: [0, 0, 0], fov: 95 }],
  ['16', 'bridge', { at: [0.5, 3.0, -2.0], look: [0, 0, 1.0], fov: 90 }],
  ['17', 'bridge', { at: [0.3, 1.9, 3.2], look: [0, 1.4, -2], fov: 70 }],
  ['18', 'bridge', { at: [0, 1.9, 2.0], look: [0, 1.5, -4.8], fov: 75 }],
  ['19', 'bridge', { at: [0.5, 1.6, -2.4], look: [0, 1.6, -4.8], fov: 50 }],
  ['20', 'bridge', { at: [0.9, 0.5, -2.3], look: [0, 1.9, -4.8], fov: 75 }],
  ['21', 'bridge', { at: [-1.8, 1.65, -0.8], look: [0.6, 1.0, 1.2], fov: 70 }],
  ['22', 'bridge', { at: [0.75, 1.7, -0.85], look: [0.25, 1.15, 1.6], fov: 65 }],
  ['23', 'bridge', { at: [-0.5, 1.6, 0.8], look: [1.4, 1.1, 4.3], fov: 65 }],
  ['24', 'seat', {}],
  ['25', 'bridge', { at: [0, 1.5, 2.0], look: [0, 1.2, 4.3], fov: 45 }],
  ['26', 'bridge', { at: [0, 1.5, 1.6], look: [0, 2.42, 3.72], fov: 45 }],
  ['27', 'bridge', { at: [0.5, 1.6, 1.4], look: [-0.8, 1.1, 4.3], fov: 60 }],
  ['28', 'bridge', { at: [1.9, 1.7, -0.8], look: [1.95, 1.0, 1.05], fov: 60 }],
  ['29', 'bridge', { at: [0, 1.6, 0.9], look: [0.4, 1.1, 4.3], fov: 65 }],
  ['30', 'bridge', { at: [-1.0, 1.5, 2.4], look: [-1.0, 1.1, 4.3], fov: 45 }],
  ['31', 'bridge', { at: [-0.6, 1.5, 2.8], look: [-0.8, 1.1, 4.3], fov: 35 }],
  ['32', 'bridge', { at: [0.6, 1.5, 2.4], look: [1.4, 1.1, 4.3], fov: 55 }],
  ['33', 'bridge', { at: [1.6, 1.4, -0.2], look: [0.3, 1.2, -0.2], fov: 60 }],
  ['34', 'briefing', { at: [-0.5, 1.7, -17.2], look: [7.2, 1.4, -16.5], fov: 70 }],
  ['35', 'briefing', { at: [1.2, 1.7, -19.4], look: [3.0, 1.0, -16.5], fov: 65 }],
  ['36', 'transporter', { at: [-7.9, 1.7, -7.95], look: [-13.2, 1.6, -7.95], fov: 70 }],
  ['37', 'core', { at: [8.5, 1.7, -24.8], look: [8.5, 1.3, -27], fov: 65 }],
  ['38', 'portbay', { at: [7.55, 1.7, -11.2], look: [10, 1.9, -13], fov: 70 }],
  ['39', 'cargo', { at: [4.3, 1.7, -26.1], look: [0.5, 1.4, -27.4], fov: 65 }],
  ['41', 'bridge', { at: [0, 1.5, 2.8], look: [0, 1.3, -3], fov: 60 }],
  ['42', 'bridge', { at: [-2.2, 1.6, 2.6], look: [0.5, 2.2, 3.0], fov: 70 }],
  ['43', 'bridge', { at: [-1.2, 1.6, 0.3], look: [0.3, 2.8, 3.0], fov: 70 }],
  ['44', 'bridge', { at: [1.2, 1.6, 0.2], look: [1.95, 1.1, 1.05], fov: 55 }],
];

export default async ({ page, wait, shot, press, evalIn, stand }) => {
  await mkdir(OUT, { recursive: true });
  const taken = [];
  const snap = async (nn) => {
    await wait(900);
    const file = await shot(`p${nn}`);
    await copyFile(file, path.join(OUT, `${nn}.png`));
    taken.push(nn);
  };

  console.log('berth', JSON.stringify(await berthHere(page)));
  await page.setViewportSize({ width: W, height: H });
  await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #view { visibility: visible !important; }' });

  // The camera for a shot, applied just before the windows and the frame are drawn: in the hull's
  // metres ('ship', moved with the hull wherever it is) or the room's ('room'), the hangar drawn in
  // place of the room when asked ('hangar'), the other ships hidden when asked ('alone').
  await evalIn(() => {
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'dodgers' && e.state === 'docked');
    window.__craft = world.sorties.craft(s.key).craft;
    window.__key = s.key;
    window.__others = world.sorties.list().filter((e) => e.key !== s.key).map((e) => world.sorties.craft(e.key)?.craft).filter(Boolean);
    window.__shot = null;
    const cam = world.camera;
    const apply = () => {
      const want = window.__shot;
      if (!want) return;
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      const up = cam.up.clone().set(...(want.up ?? [0, 1, 0]));
      if (want.space === 'ship') {
        window.__craft.updateWorldMatrix(true, false);
        window.__craft.localToWorld(at);
        window.__craft.localToWorld(look);
        up.transformDirection(window.__craft.matrixWorld);
      }
      cam.position.copy(at);
      cam.up.copy(up).normalize();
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
      const hidden = window.__shot.alone ? window.__others.filter((o) => o.visible) : [];
      hidden.forEach((o) => { o.visible = false; });
      let out;
      if (!window.__shot.hangar) out = render(scene, camera);
      else {
        // The hangar in place of the room, with the hull on show: the cabin hides it while the
        // owner is in the room.
        const hull = window.__craft.userData.hull;
        const shown = hull?.visible;
        if (hull) hull.visible = true;
        out = render(world.scene, camera);
        if (hull) hull.visible = shown;
      }
      hidden.forEach((o) => { o.visible = true; });
      return out;
    };
  });
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  const free = () => evalIn(() => {
    window.__shot = null;
    window.herdrWorld.camera.up.set(0, 1, 0);
  });
  const lift = (h) => evalIn((y) => { window.__craft.position.y += y; window.__craft.updateMatrixWorld(true); }, h);

  // Outside: board to the porch and orbit the hull, the other ships hidden.
  console.log('board', JSON.stringify(await board(page, wait, 'dodgers')));
  await wait(1200);
  for (const [nn, s] of HULL) {
    if (!want(nn)) continue;
    if (s.lift) await lift(s.lift);
    await aim({ ...s, space: 'ship', alone: true });
    await snap(nn);
    if (s.lift) await lift(-s.lift);
  }
  await free();

  // The way in: F on the deck pad beams the owner into the transporter room.
  await page.keyboard.press('KeyF');
  await until(page, (r) => r.where === 'room' && !r.beaming, 30000);
  await wait(800);
  console.log('aboard', JSON.stringify(await rep(page)));
  for (const [nn, where, s] of ROOM) {
    if (!want(nn) || where === 'seat') continue;
    await stand([s.at[0], 0, s.at[2]], null);
    await wait(400);
    await aim({ ...s, space: 'room' });
    await snap(nn);
    await free();
  }

  // The seat: 24 is the captain's own view. Then take-off, and the flame frames shot from outside
  // in the hangar as the ship lifts.
  await stand([0, 0, -0.2], null);
  await wait(500);
  await press('helm');
  await wait(1800);
  await closePanel(page);
  await page.mouse.move(W / 2, H / 2);
  await wait(1200);
  if (want('24')) await snap('24');
  if (['03', '12'].some(want)) {
    await press('take-off');
    let lifted = await until(page, (r) => r.phase === 'lift', 5000);
    if (lifted.phase !== 'lift') {
      await evalIn(() => document.querySelector('#cockpit-spaces button.go:not(:disabled)')?.click());
      lifted = await until(page, (r) => r.phase === 'lift', 20000);
    }
    console.log('lift', lifted.phase);
    const flame = { hangar: true, alone: true, space: 'ship' };
    const height = () => evalIn(() => { const t = window.herdrWorld.sorties.track(window.__key); return t ? +t.at.y.toFixed(2) : null; });
    let shot03 = !want('03');
    let shot12 = !want('12');
    const t0 = Date.now();
    while ((!shot03 || !shot12) && Date.now() - t0 < 60000) {
      const y = await height();
      if ((await rep(page)).phase === 'jump') break;
      if (y !== null && y > 1.5) {
        if (!shot03) {
          await aim({ ...flame, ...orbit({ look: [-4, 0.5], side: 1, az: -0.45, el: 0.08, dist: 22, fov: 50 }) });  // rear three-quarter, the flame lit
          await snap('03');
          shot03 = true;
        } else if (!shot12) {
          await aim({ ...flame, ...orbit({ look: [-1, 0.5], side: -1, az: 0, el: 0.02, dist: 32, fov: 45 }) });      // the other flank, nose right, the flame lit
          await snap('12');
          shot12 = true;
        }
        await free();
      }
      await wait(100);
    }
  }
  console.log('taken', taken.join(','));
};
