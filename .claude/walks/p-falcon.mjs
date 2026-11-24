// Matched shots of the Millennium Falcon: one picture of our ship for each frame of the reference
// board (refs/falcon/board.md), the camera put where it best matches that frame's view. Outside,
// the berthed hull is shot from the frame's angle and framing; inside, the owner boards, stands
// where the frame's camera stands and looks where it looks; the seat views are taken from the
// seat. The take-off and the stern glow are shot from outside in the hangar as the ship lifts,
// and the jump through the canopy from behind the seats.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-falcon.mjs <shots dir>      (OUT=<dir> for ours/<NN>.png)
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
const HINGE = [-4.924, 1.57, -3.467];                   // hull.js: the ramp's hinge
const OUTW = [-0.98476, 0.17391];                       // and the way down it, seen from above
const onRamp = (h) => [HINGE[0] + h * OUTW[0], 0, HINGE[2] + h * OUTW[1]];
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];

// The shots outside, in the hull's metres: +z the nose, port +x, the saucer's middle at
// [0, 2.9, -2.6], its rim 9.6 out; the pod on the starboard edge at x -8.06. `up` turns the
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
  ['09', { at: [0, 0.4, -7.5], look: [0, 8.0, -2.2], fov: 78, lift: 6 }],  // the belly from straight under the middle, the hull raised over the deck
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

  // Outside: board to the porch, lower the ramp, and orbit the hull.
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  await walkTo(page, onRamp(3.6), { label: 'foot' });
  const open = await until(page, (r) => r.ajar >= 1, 15000);
  console.log('ramp', open.ajar);
  for (const [nn, s] of HULL) {
    if (!want(nn)) continue;
    if (s.lift) await evalIn((h) => { window.__craft.position.y += h; window.__craft.updateMatrixWorld(true); }, s.lift);
    await aim({ ...s, space: 'ship' });
    await snap(nn);
    if (s.lift) await evalIn((h) => { window.__craft.position.y -= h; window.__craft.updateMatrixWorld(true); }, s.lift);
  }
  await free();

  // Inside: up the ramp as the owner walks it.
  await walkTo(page, onRamp(1.2), { label: 'up', where: 'room' });
  await route(page, UP_RAMP, { label: 'head', tol: 0.3 });
  console.log('aboard', JSON.stringify(await rep(page)));

  // A shot in the room: the feet at `feet` (an area id or a point on the floor), the camera at
  // `at` looking at `look` (a point, or the name of a part), both in the room's metres.
  const inRoom = async (nn, { feet, at, look: to, fov = null, before = null }) => {
    if (!want(nn)) return;
    // The owner faces where the camera looks, so the zones drawn are the ones the owner would see.
    const ahead = Array.isArray(to) && Array.isArray(feet) ? Math.atan2(feet[0] - to[0], feet[2] - to[2]) : 0;
    if (feet) await stand(feet, ahead);
    if (before) await before();
    const target = typeof to === 'string' ? await partAt(to) : to;
    if (!target) {
      console.log(`  ${nn}: no part ${to}`);
      return;
    }
    await aim({ space: 'room', at, look: target, fov });
    await snap(nn);
    await free();
  };

  // Ring corridor.
  await inRoom('17', { feet: polar(-0.95, 7.45), at: polar(-0.95, 7.4, 1.75), look: polar(-1.4, 8.6, 1.35), fov: 36 });
  await inRoom('18', { feet: polar(-0.15, 7.45), at: polar(-0.15, 7.6, 1.7), look: polar(0.45, 7.2, 1.45), fov: 36 });
  await inRoom('19', { feet: polar(-0.35, 8.1), at: polar(-0.35, 8.2, 1.65), look: polar(-0.35, 1.5, 1.5), fov: 36 });
  await inRoom('20', { feet: polar(0.3, 7.5), at: polar(0.3, 7.7, 1.4), look: polar(0.55, 6.6, 2.4), fov: 40 });

  // Smuggling holds: the aft plate lifted, seen low from the corridor and from over it.
  if (['21', '22', '23', '24'].some(want)) {
    await stand(polar(-0.55, 7.45), 0);
    await wait(400);
    console.log('plate', await press('smuggling-aft'));
    await wait(1800);
  }
  await inRoom('21', { feet: polar(-0.45, 7.3), at: polar(-0.45, 7.3, 0.75), look: [-5.86, 0.35, 4.29], fov: 40 });
  await inRoom('22', { feet: polar(-0.45, 7.3), at: polar(-0.45, 7.3, 1.25), look: [-5.86, 0.0, 4.29], fov: 40 });
  await inRoom('23', { feet: polar(-1.2, 7.45), at: polar(-1.2, 7.45, 1.2), look: [-5.86, 0.2, 4.29], fov: 42 });
  await inRoom('24', { feet: polar(-0.8, 7.45), at: polar(-0.8, 7.35, 1.75), look: [-5.86, -1.8, 4.29], fov: 46 });

  // Main hold (hold.js): the table at bearing 1.62, 4.75 out, its couch wrapped round it on the
  // side away from the middle; the doorway at bearing 0.55; the station on the aft wall; the cargo
  // in the forward corner by the inner wall; the remote over the middle of the floor.
  const TABLE = [4.75 * Math.sin(1.62), 0.8, 4.75 * Math.cos(1.62)];
  const DOOR = polar(0.55, 6.5, 1.3);
  const off = (p, b, d, y) => [p[0] + d * Math.sin(b), y, p[2] + d * Math.cos(b)];  // d metres from p toward bearing b
  await inRoom('25', { feet: polar(2.05, 3.6), at: polar(2.05, 3.6, 1.8), look: [3.6, 0.9, 2.5], fov: 55 });
  await inRoom('26', { feet: off(TABLE, 1.62 + Math.PI, 2.0, 0), at: off(TABLE, 1.62 + Math.PI, 2.0, 1.5), look: [TABLE[0] + 0.6, 0.85, TABLE[2]], fov: 40 });
  await inRoom('27', { feet: off(TABLE, 1.62 + Math.PI, 1.3, 0), at: off(TABLE, 1.62 + Math.PI, 1.0, 1.05), look: [TABLE[0] + 0.2, 0.8, TABLE[2]], fov: 40 });
  await inRoom('28', { feet: off(TABLE, 2.6, 1.6, 0), at: off(TABLE, 2.6, 1.6, 1.55), look: DOOR, fov: 44 });
  await inRoom('29', { feet: [4.0, 0, 0.6], at: [4.0, 1.6, 0.6], look: polar(0.4, 3.0, 1.0), fov: 44 });
  await inRoom('30', { feet: polar(0.95, 2.9), at: polar(0.95, 2.9, 1.5), look: DOOR, fov: 44 });
  await inRoom('31', { feet: [3.2, 0, -0.9], at: [3.2, 1.6, -0.9], look: 'falcon-hold-station', fov: 38 });

  // Engine room and bunks (quarters.js): each room in a frame of its own, its origin on the
  // corridor's outer wall at its bearing, +z out from the middle, +x toward a higher bearing.
  const R1 = 8.4667;
  const frameAt = (b, x, z, y = 0) => [x * Math.cos(b) + (R1 + z) * Math.sin(b), y, -x * Math.sin(b) + (R1 + z) * Math.cos(b)];
  await inRoom('32', { feet: 'hyperdrive', at: [2.45, 1.55, -10.17], look: [4.1, 1.05, -10.3], fov: 50 });
  await inRoom('33', { feet: 'bunks', at: frameAt(2.35, 0.3, 0.9, 1.15), look: frameAt(2.35, -0.6, 2.0, 0.65), fov: 50 });

  // The turrets, up and down the ladder well; the well looking up.
  if (['40', '41', '42'].some(want)) {
    await stand('well', null);
    await wait(500);
    await inRoom('42', { feet: null, at: [0.1, 1.3, 0.15], look: [0.25, 6, -0.1], fov: 60 });
    const F = -0.35 + Math.PI;
    const D = [Math.sin(F), Math.cos(F)];
    const seatShot = async (nn, id, zone, seatPart) => {
      if (!want(nn)) return;
      await press(id);
      const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
      console.log(`  ${nn} climbed to`, r.zone);
      const seat = await partAt(seatPart);
      if (!seat) return console.log(`  ${nn}: no ${seatPart}`);
      const s = nn === '40' ? -0.45 : 0.45;                // the frame's camera stands low ahead of the gunner, to the side away from the breech
      await aim({ space: 'room', at: [seat[0] + 0.7 * D[0] + s * D[1], seat[1] + 0.5, seat[2] + 0.7 * D[1] - s * D[0]], look: [seat[0] - 0.1 * D[0] - 0.4 * s * D[1], seat[1] + 0.8, seat[2] - 0.1 * D[1] + 0.4 * s * D[0]], fov: 72 });
      await snap(nn);
      await free();
    };
    await seatShot('40', 'turret-up', 'turretTop', 'falcon-turret-top-seat');
    if (want('40')) {
      await press('turret-top-ladder');
      await until(page, (x) => x.zone === 'well' && !x.going, 20000);
    }
    await seatShot('41', 'turret-down', 'turretBottom', 'falcon-turret-bottom-seat');
    if (want('41')) {
      await press('turret-bottom-ladder');
      await until(page, (x) => x.zone === 'well' && !x.going, 20000);
    }
  }

  // Cockpit (cockpit.js): the pod's axis at x -10.75, the doorway from the tube at z 11.2, the
  // front console under the canopy at about z 14.3; the pilot's seat to port (+x).
  const CX = -10.746666666666666;
  await stand('cockpit', Math.PI);
  await wait(600);
  await inRoom('34', { feet: [CX, 0, 13.3], at: [CX + 0.1, 1.55, 14.25], look: [CX, 1.35, 9.5], fov: 50 });
  await inRoom('35', { feet: [CX, 0, 11.6], at: [CX, 1.75, 11.35], look: [CX, 1.25, 17], fov: 50 });
  await inRoom('36', { feet: [CX, 0, 13.3], at: [CX - 0.25, 1.2, 14.35], look: [CX + 0.1, 1.05, 11.5], fov: 50 });
  await inRoom('37', { feet: [CX, 0, 12.2], at: [CX + 0.35, 1.5, 12.45], look: [CX - 1.0, 1.35, 11.25], fov: 46 });
  await inRoom('38', { feet: [CX, 0, 13.3], at: [CX + 0.05, 1.3, 14.45], look: [CX, 1.0, 12.3], fov: 44 });

  // Flight: sit at the helm, T to take off, and shoot the hull from outside in the hangar as it
  // lifts and flies out (the hangar drawn in place of the room), then the jump through the canopy
  // from behind the seats.
  if (['43', '44', '45'].some(want)) {
    await stand('cockpit', Math.PI);
    await wait(500);
    await press('cockpit-helm');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    await key(page, 'KeyT');
    const at = () => evalIn(() => { const t = window.herdrWorld.sorties.track(window.__key); return t ? { state: t.state, y: +t.at.y.toFixed(2) } : null; });
    let shot43 = !want('43');
    let shot44 = !want('44');
    const t0 = Date.now();
    while ((!shot43 || !shot44) && Date.now() - t0 < 90000) {
      const t = await at();
      const phase = (await rep(page)).phase;
      if (phase === 'jump') break;
      if (!shot43 && t && (t.state === 'outbound' || t.y > 12)) {
        console.log('  43 at', JSON.stringify(t));
        await aim({ space: 'ship', hangar: true, at: [-26, 1.5, -30], look: [0, 2.9, -2.6], fov: 22 });
        await snap('43');
        await free();
        shot43 = true;
      } else if (shot43 && !shot44 && t && (t.y > 7 || t.state === 'outbound')) {
        console.log('  44 at', JSON.stringify(t));
        await aim({ space: 'ship', hangar: true, at: [-5, -4.5, -24], look: [0, 2.9, -2.6], fov: 34 });
        await snap('44');
        await free();
        shot44 = true;
      }
      await wait(150);
    }
    if (want('45')) {
      await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
      await aim({ space: 'room', at: [CX, 1.75, 11.35], look: [CX, 1.25, 17], fov: 50 });
      await snap('45');
      await free();
    }
  }
  console.log('taken', taken.join(','));
};
