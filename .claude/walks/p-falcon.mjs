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
import { pair, frame } from './pairkit.mjs';

const lane = process.env.LANE || path.resolve(import.meta.dirname, '../..');
const { AREAS, HINGE, HOLD, HOLD_JOINS, OUT: OUTW, PLATES, RAMP, RING, TURRETS, plateSpot, rampSpot } =
  await import(path.join(lane, 'world/ships/falcon/plan.js'));

const OUT = process.env.OUT || path.join(process.env.HOME, 'herdr-ships', 'falcon', 'ours');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280, H = 545;                                // the frames' 2.35:1 to start; each shot is then set to its own frame's shape
const REFS = path.join(process.env.HOME, 'herdr-ships', 'refs', 'falcon');
const PAIRS = process.env.PAIRS || path.join(process.env.HOME, 'herdr-ships', 'falcon', 'pairs');
const MISSING = {};                                     // frames with nothing of ours to match: the words under our half
const onRamp = (h) => [HINGE[0] + h * OUTW[0], 0, HINGE[2] + h * OUTW[1]];
const inRamp = (h) => { const [x, z] = rampSpot(h, 0); return [x, 0, z]; };
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];
const DOWN_RAMP = [[-6.6, 0, -1.15], [-7.88, 0, -0.92], inRamp(RAMP.door - 1.45), inRamp(RAMP.door - 0.55), inRamp(RAMP.door + 0.42)];

// The shots outside, in the hull's metres: +z the nose, port +x, the saucer's middle at
// [0, 2.9, -2.6], its rim 9.6 out; the pod on the starboard edge at x -8.06. `up` turns the
// camera's head; `lift` raises the hull for the shot from under it.
const HULL = [
  ['01', { at: [-25, 12.5, 9.5], look: [0, 2.0, -2.5], fov: 32 }],         // high, ahead and to starboard, the mandibles off to the right
  ['02', { at: [-13.5, 2.0, 22], look: [-3.5, 3.2, 1], fov: 27 }],         // landed, front three-quarter of the starboard side, pod nose-on
  ['03', { at: [-17.5, 3.9, 6.5], look: [-5.0, 3.8, 5.5], fov: 28 }],      // the pod and tube close, starboard, nose right
  ['04', { at: [-15.5, 1.8, -9], look: [-4, 3.0, 3.5], fov: 34 }],         // landed, starboard rear three-quarter
  ['05', { at: [-23, 1.7, 0.5], look: [0, 3.0, 0.5], fov: 30 }],           // near-true starboard side, nose right
  ['06', { at: [-23, 2.6, 45], look: [0, 3.1, 0.5], fov: 30 }],            // far, landed, the whole silhouette
  ['07', { at: [-4, 9.5, -13], look: [1, 3.5, 1], fov: 46 }],        // the top from astern, dish on the far side
  ['08', { at: [-4.2, 2.0, 34], look: [-0.6, 3.4, 1], fov: 25 }],        // nearly edge-on from the bow, cockpit to the left
  ['09', { at: [2.6, -19, 4.5], look: [0, 2.1, 0.5], up: [-0.56, 0, -0.83], fov: 57, lift: 26, stowed: true }],  // below the ship, inside its footprint
  ['10', { at: [-21, 0.7, 11], look: [-4, 2.5, -1], fov: 30 }],            // low along the starboard side, the tube's lamps
  ['11', { at: [-0.35, 0.66, 6.2], look: [-0.82, 2.7, 10.1], fov: 63 }],  // between the jaws, looking up along the inner service wells
  ['12', { at: [-5.2, 0.74, -1.65], look: [-3.9, 1.91, -5.9], fov: 64 }],  // under the belly, service grille and aft gear in frame
  ['13', { at: [-15.5, 1.1, -13], look: [-7, 2.0, -2.5], fov: 40 }],       // landed stance, the ramp down
  ['14', { at: [-8.5, 1.1, 13.5], look: [-2.5, 1.2, 7.5], fov: 40 }],      // the landing legs close
  ['15', { at: [-9.2, 1.25, -7.2], look: [-5.6, 1.6, -2.6], fov: 60 }],    // the ramp down from under the belly, the rams beside it
  ['16', { at: [-12.5, 1.4, -11], look: [-6.4, 1.0, -2.6], fov: 40 }],     // the ramp from the side
  ['39', { at: [-10.6, 4.5, 12.3], look: [-8.06, 3.6, 9.3], fov: 40 }],    // the canopy from outside, close
];

export default async ({ page, wait, shot, press, stand, evalIn }) => {
  await mkdir(OUT, { recursive: true });
  const taken = [];
  const snap = async (nn, settle = 900) => {
    const ref = frame(REFS, nn);                         // the page set to the frame's own width over height
    if (ref) await page.setViewportSize({ width: W, height: Math.round(W / ref.aspect) });
    await wait(settle);
    const file = await shot(`p${nn}`);
    await copyFile(file, path.join(OUT, `${nn}.png`));
    taken.push(nn);
  };

  // A Falcon to board: the bridge's, or one berthed in this page only.
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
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
  // Boarding drops the owner in the room at the foot of the ramp: up to its head (it opens as the
  // owner nears it), then back down to the porch outside, the hull in view and the ramp down.
  await route(page, UP_RAMP, { label: 'head', tol: 0.3 });
  const open = await until(page, (r) => r.ajar >= 1, 15000);
  console.log('ramp', open.ajar);
  await route(page, DOWN_RAMP, { label: 'down', where: 'porch', tol: 0.3 });
  await walkTo(page, onRamp(RAMP.foot + 0.8), { label: 'off' });
  console.log('outside', JSON.stringify(await rep(page)));
  const foldGear = (up) => evalIn(async (fold) => {
    const { setGear } = await import('/world/ships/index.js');
    setGear(window.__craft, fold);
  }, up);
  for (const [nn, s] of HULL) {
    if (!want(nn)) continue;
    if (s.lift) await evalIn((h) => { window.__craft.position.y += h; window.__craft.updateMatrixWorld(true); }, s.lift);
    if (s.stowed) await foldGear(1);
    try {
      await aim({ ...s, space: 'ship' });
      await snap(nn);
    } finally {
      if (s.stowed) await foldGear(0);
      if (s.lift) await evalIn((h) => { window.__craft.position.y -= h; window.__craft.updateMatrixWorld(true); }, s.lift);
    }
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

  // Ring corridor: the ramp approach, the curve past the hatches, the well arch, and its ceiling.
  await inRoom('17', { feet: polar(-1.32, RING.mid), at: polar(-1.27, RING.mid + 0.05, 1.63), look: polar(-1.67, RING.mid + 0.27, 1.18), fov: 48 });
  await inRoom('18', { feet: polar(-1.18, RING.mid), at: polar(-1.15, RING.mid + 0.15, 1.65), look: polar(-0.76, RING.mid, 1.32), fov: 48 });
  await inRoom('19', { feet: polar(-0.35, 8.02), at: polar(-0.35, 8.15, 1.55), look: polar(-0.35, 4.0, 1.16), fov: 42 });
  await inRoom('20', { feet: polar(-0.84, 7.65), at: polar(-0.84, 7.74, 1.32), look: polar(-0.64, 6.98, 2.26), fov: 44 });

  // Both hatches are raised by the same mechanism. Show the flush deck beside the openings,
  // the edge of each lid, the cargo inside and the low light from under the rim.
  const atPlate = (plate, u, v, y) => {
    const [x, z] = plateSpot(plate, u, v);
    return [x, y, z];
  };
  const [aft, fore] = PLATES;
  if (['21', '22', '23', '24'].some(want)) {
    await stand(AREAS.smuggling[0].anchors.aft.at, 0);
    await wait(400);
    console.log('plate', await press('smuggling-aft'));
    await wait(1800);
  }
  await inRoom('21', { feet: polar(-0.53, RING.mid), at: polar(-0.54, RING.mid, 0.69), look: atPlate(fore, 0.08, 0.04, 0.31), fov: 42 });
  await inRoom('22', { feet: polar(-1.10, RING.mid), at: polar(-1.08, RING.mid + 0.03, 1.70), look: atPlate(fore, -0.35, -0.1, 0.18), fov: 55 });
  await inRoom('23', { feet: AREAS.smuggling[0].anchors.aft.at, at: atPlate(aft, -0.5, 0.88, 1.65), look: atPlate(aft, 0.12, 0.08, -0.58), fov: 48 });
  await inRoom('24', { feet: AREAS.smuggling[0].anchors.fore.at, at: atPlate(fore, 0.6, 0.81, 1.52), look: atPlate(fore, -0.09, 0.02, -0.36), fov: 48 });

  // Main cargo hold. Build the table and doorway shots from the plan's positions.
  const [tx, tz] = HOLD.table.at;
  const [west, east] = HOLD_JOINS;
  const fromTable = (bearing, d, y) => [tx + d * Math.sin(bearing), y, tz + d * Math.cos(bearing)];
  const front = HOLD.table.face + Math.PI;
  const tableFeet = fromTable(front, 1.75, 0);
  const tableLook = [tx, 0.86, tz];
  const holdFeet = AREAS.hold[0].spawn.at;
  await inRoom('25', { feet: holdFeet, at: [2.64, 1.66, 2.89], look: [2.44, 1.21, 5.62], fov: 57 });
  await inRoom('26', { feet: tableFeet, at: fromTable(front + 0.26, 2.03, 1.41), look: tableLook, fov: 42 });
  await inRoom('27', { feet: tableFeet, at: fromTable(front + 0.45, 0.82, 0.98), look: [tx + 0.1, 0.86, tz + 0.06], fov: 42 });
  await inRoom('28', { feet: holdFeet, at: [3.14, 1.46, 4.66], look: [(west.at[0] + tx) / 2, 1.04, (west.at[2] + tz) / 2], fov: 56 });
  await inRoom('29', { feet: holdFeet, at: [2.53, 1.49, 4.6], look: [HOLD.shelves.at[0], 1.19, HOLD.shelves.at[1]], fov: 46 });
  await inRoom('30', { feet: holdFeet, at: [2.75, 1.05, 5.51], look: [east.at[0] + 0.25, 0.79, east.at[2]], fov: 55 });
  await inRoom('31', { feet: [2.37, 0, 3.48], at: [1.98, 1.47, 3.65], look: 'falcon-hold-station', fov: 43 });

  // Engine room and bunks (quarters.js): each room in a frame of its own, its origin on the
  // corridor's outer wall at its bearing, +z out from the middle, +x toward a higher bearing.
  const R1 = 8.4667;
  const frameAt = (b, x, z, y = 0) => [x * Math.cos(b) + (R1 + z) * Math.sin(b), y, -x * Math.sin(b) + (R1 + z) * Math.cos(b)];
  await inRoom('32', { feet: 'hyperdrive', at: [2.45, 1.55, -10.17], look: [4.1, 1.12, -10.27], fov: 54, before: async () => { await press('quarters-hatch'); await wait(1300); } });
  await inRoom('33', { feet: 'bunks', at: frameAt(2.35, 0.24, 0.96, 1.06), look: frameAt(2.35, -0.68, 2.32, 0.53), fov: 49 });

  // The turrets, up and down the ladder well; the well looking up.
  if (['40', '41', '42'].some(want)) {
    await stand('well', null);
    await wait(500);
    await inRoom('42', { feet: null, at: [0.1, 1.3, 0.15], look: [0.25, 6, -0.1], fov: 60 });
    const F = TURRETS.face;
    const D = [Math.sin(F), Math.cos(F)];
    const seatShot = async (nn, id, zone, seatPart) => {
      if (!want(nn)) return;
      await press(id);
      const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
      console.log(`  ${nn} climbed to`, r.zone);
      const seat = await partAt(seatPart);
      if (!seat) return console.log(`  ${nn}: no ${seatPart}`);
      const upper = nn === '40';
      const s = upper ? -0.64 : 0.64;
      const station = (out, across, up) => [seat[0] + out * D[0] + across * D[1], seat[1] + up, seat[2] + out * D[1] - across * D[0]];
      await aim({ space: 'room', at: station(0.54, s, 1.22), look: station(-0.13, 0, 0.37), fov: 73 });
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
  await inRoom('38', { feet: [CX, 0, 13.3], at: [CX + 0.20, 1.20, 14.75], look: [CX - 0.05, 0.87, 12.3], fov: 51 });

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
      if (t && (t.state === 'outbound' || t.y > 12)) {
        // The hull shrinks as it leaves for the system, so both pictures are taken at once.
        if (!shot43) {
          console.log('  43 at', JSON.stringify(t));
          await aim({ space: 'ship', hangar: true, at: [-26, 1.5, -30], look: [0, 2.9, -2.6], fov: 22 });
          await snap('43', 250);
          shot43 = true;
        }
        if (!shot44) {
          console.log('  44 at', JSON.stringify(await at()));
          await aim({ space: 'ship', hangar: true, at: [-5, -4.5, -24], look: [0, 2.9, -2.6], fov: 34 });
          await snap('44', 250);
          shot44 = true;
        }
        await free();
      }
      await wait(150);
    }
    if (want('45')) {
      await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
      await wait(1400);                                     // the tunnel needs a moment to open
      await aim({ space: 'room', at: [CX, 1.75, 11.35], look: [CX, 1.25, 17], fov: 50 });
      await snap('45');
      await free();
    }
  }
  console.log('taken', taken.join(','));
  // The pairs: the board's frame left, ours right, both 600 px high, each half labelled.
  for (const nn of taken.sort()) {
    const file = pair(nn, path.join(OUT, `${nn}.png`), { refs: REFS, out: PAIRS, right: `ours ${nn}${MISSING[nn] ? ` -- missing: ${MISSING[nn]}` : ''}` });
    console.log('pair', file);
  }
};
