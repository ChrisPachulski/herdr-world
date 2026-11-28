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
const { AREAS, HINGE, HOLD, HOLD_JOINS, OUT: OUTW, PLATES, RAMP, RING, TURRETS, plateSpot, rampSpot, wellAt } =
  await import(path.join(lane, 'world/ships/falcon/plan.js'));

const OUT = process.env.OUT || path.join(process.env.HOME, 'herdr-ships', 'falcon', 'ours');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const RETIRED = new Set(['06', '21', '33']);            // numbers the board no longer has
const want = (nn) => !RETIRED.has(nn) && (!ONLY || ONLY.has(nn));
const W = 1280, H = 545;                                // the frames' 2.35:1 to start; each shot is then set to its own frame's shape
const REFS = path.join(process.env.HOME, 'herdr-ships', 'refs', 'falcon');
const PAIRS = process.env.PAIRS || path.join(process.env.HOME, 'herdr-ships', 'falcon', 'pairs');
const onRamp = (h) => [HINGE[0] + h * OUTW[0], 0, HINGE[2] + h * OUTW[1]];
const inRamp = (h) => { const [x, z] = rampSpot(h, 0); return [x, 0, z]; };
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];
const DOWN_RAMP = [[-6.6, 0, -1.15], [-7.88, 0, -0.92], inRamp(RAMP.door - 1.45), inRamp(RAMP.door - 0.55), inRamp(RAMP.door + 0.42)];

// The shots outside, in the hull's metres: +z the nose, port +x, the saucer's middle at
// [0, 2.9, -2.6], its rim 9.6 out; the pod on the starboard edge at x -8.06. `up` turns the
// camera's head; `lift` raises the hull for the shot from under it.
const HULL = [
  ['01', { at: [-14, 14, 26], look: [0, 1.5, -2], fov: 36 }],             // high, ahead and to starboard: the pod at the left, the mandibles toward the right
  ['02', { at: [-13.5, 2.0, 22], look: [-3.5, 3.2, 1], fov: 27 }],         // landed, front three-quarter of the starboard side, pod nose-on
  ['03', { at: [-18, 4.5, 14], look: [-9, 3.4, 8], fov: 30 }],             // the pod and tube close, starboard, nose right
  ['04', { at: [-12, 12, -14], look: [-4, 2, 4], fov: 46 }],               // high, astern and to starboard, the top face tilted toward the camera
  ['05', { at: [-23, 1.7, 0.5], look: [0, 3.0, 0.5], fov: 30 }],           // near-true starboard side, nose right
  ['06', { at: [-23, 2.6, 45], look: [0, 3.1, 0.5], fov: 30 }],            // far, landed, the whole silhouette
  ['07', { at: [-4, 9.5, -13], look: [1, 3.5, 1], fov: 46 }],        // the top from astern, dish on the far side
  ['09', { at: [2.6, -25, 2.8], look: [0, 2.1, 0.8], up: [-0.56, 0, -0.83], fov: 55, lift: 31, stowed: true }],
  ['10', { at: [-9, 1.0, 17], look: [-6, 3.0, 7], fov: 42 }],              // landed, front three-quarter, low: the pod's nose cone and the tube
  ['11', { at: [0.3, 0.5, 5.5], look: [-2.2, 2.6, 8.5], fov: 60 }],             // under the belly close, the lamps set in the underside
  ['12', { at: [-5.2, 0.74, -1.65], look: [-3.9, 1.91, -5.9], fov: 64 }],  // under the belly, service grille and aft gear in frame
  ['13', { at: [-16.2, 1.7, 2.3], look: [-7.0, 1.88, -2.7], fov: 39 }],
  ['14', { at: [0.35, 0.62, 3.72], look: [0, 1.09, -2.55], fov: 48 }],
  ['15', { at: [-9.2, 1.25, -7.2], look: [-5.6, 1.6, -2.6], fov: 60 }],    // the ramp down from under the belly, the rams beside it
  ['16', { at: [-12.5, 1.4, -11], look: [-6.4, 1.0, -2.6], fov: 40 }],     // the ramp from the side
  ['48', { at: [-13, 27, 30], look: [-1, 2.0, -1.5], fov: 33 }],             // the whole top face from high up, wide, nose toward the camera
  ['39', { at: [-17.5, 3.83, 13.4], look: [-8.0, 3.42, 8.2], fov: 32 }],
];

export default async ({ page, wait, shot, press, stand, look, evalIn }) => {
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
  const aim = (s) => evalIn((x) => {
    window.__shot = x;
    for (const m of window.herdrWorld.crew?.where?.() ?? []) if (m.root) m.root.visible = false;     // the hangar's own roaming crew stays out of the picture
  }, s);
  const free = async () => {
    await evalIn(() => {
      window.__shot = null;
      const cam = window.herdrWorld.camera;
      cam.up.set(0, 1, 0);
    });
  };
  // Everything but the hull and the lights hidden against black, for the shots taken in flight.
  const sky = (on) => evalIn((go) => {
    const { scene } = window.herdrWorld;
    for (const o of window.__hidden ?? []) o.visible = true;
    window.__hidden = [];
    if (window.__bg === undefined) window.__bg = { background: scene.background, fog: scene.fog };
    scene.background = go ? new scene.background.constructor(0x02030a) : window.__bg.background;
    scene.fog = go ? null : window.__bg.fog;
    if (!go) return 0;
    const craft = window.__craft;
    const keep = new Set();
    for (let o = craft; o; o = o.parent) keep.add(o);
    const walk = (o) => {
      for (const child of [...o.children]) {
        if (keep.has(child)) walk(child);
        else if (!child.isLight && child.visible) {
          child.visible = false;
          window.__hidden.push(child);
        }
      }
    };
    walk(scene);
    return window.__hidden.length;
  }, on);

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
  const flightPose = (up) => evalIn(async (fold) => {
    const { setGear } = await import('/world/ships/index.js');
    const { spec, parts } = window.__craft.userData;
    setGear(window.__craft, fold);
    spec.interior.doors(fold ? 0 : window.herdrWorld.voyage.drive().ajar, parts);
  }, up);
  if (want('16')) {
    const [, side] = HULL.find(([nn]) => nn === '16');
    await aim({ ...side, space: 'ship' });
    await evalIn(() => {                                // the ramp part way down, set on the room's own doors
      const { spec, parts } = window.__craft.userData;
      spec.interior.doors(0.74, parts);
    });
    await wait(180);
    await shot('falcon-ramp-moving-toe');
    await evalIn(() => {
      const { spec, parts } = window.__craft.userData;
      spec.interior.doors(1, parts);
    });
  }
  for (const [nn, s] of HULL) {
    if (!want(nn)) continue;
    if (s.lift) await evalIn((h) => { window.__craft.position.y += h; window.__craft.updateMatrixWorld(true); }, s.lift);
    if (s.stowed) await flightPose(1);
    try {
      await aim({ ...s, space: 'ship' });
      await snap(nn);
    } finally {
      if (s.stowed) await flightPose(0);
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
  const inRoom = async (nn, { feet, at, look: to, fov = null, up }) => {
    if (!want(nn)) return;
    // The owner faces where the camera looks, so the zones drawn are the ones the owner would see.
    const ahead = Array.isArray(to) && Array.isArray(feet) ? Math.atan2(feet[0] - to[0], feet[2] - to[2]) : 0;
    if (feet) await stand(feet, ahead);
    const target = typeof to === 'string' ? await partAt(to) : to;
    if (!target) {
      console.log(`  ${nn}: no part ${to}`);
      return;
    }
    await look(target);
    await aim({ space: 'room', at, look: target, fov, up });
    await snap(nn);
    await free();
  };

  // Ring corridor: the ramp approach, the curve past the hatches, the well arch, and its ceiling.
  const [west, east] = HOLD_JOINS;
  await inRoom('17', { feet: polar(-1.32, RING.mid), at: polar(-1.23, RING.mid + 0.12, 0.69), look: polar(-1.66, RING.mid + 0.16, 1.00), fov: 47 });
  await inRoom('18', { feet: west.landing[0], at: [west.at[0] - 0.21, 1.58, west.at[2] + 0.36], look: [east.at[0], 1.33, east.at[2]], fov: 55 });
  await inRoom('19', { feet: polar(-0.45, 7.93), at: polar(-0.46, 7.96, 1.41), look: polar(-0.33, 5.5, 1.28), fov: 52 });

  // Show the ordinary deck and the raised aft lid, then look through that opening.
  const atPlate = (plate, u, v, y) => {
    const [x, z] = plateSpot(plate, u, v);
    return [x, y, z];
  };
  const [aft, fore] = PLATES;
  if (['22', '23', '24'].some(want)) {
    await stand(AREAS.smuggling[0].anchors.aft.at, 0);
    await wait(400);
    console.log('plate', await press('smuggling-aft'));
    await wait(1800);
  }
  await inRoom('21', { feet: polar(-0.53, RING.mid), at: polar(-0.54, RING.mid, 0.69), look: atPlate(fore, 0.08, 0.04, 0.31), fov: 42 });
  await inRoom('22', { feet: AREAS.smuggling[0].anchors.aft.at, at: atPlate(aft, -1.44, 0.88, 0.62), look: atPlate(aft, 0.15, 0.15, 0.42), fov: 54 });
  const below = AREAS.smuggling[1].spawn.at;
  await inRoom('23', { feet: below, at: atPlate(aft, 0.14, 0.34, -0.06), look: atPlate(aft, -0.43, -0.34, -0.65), fov: 63 });
  await inRoom('24', { feet: below, at: atPlate(aft, -0.96, 0.58, -0.52), look: atPlate(aft, -0.04, -0.51, -0.74), fov: 65 });

  // Main cargo hold. Build the table and doorway shots from the plan's positions.
  const [tx, tz] = HOLD.table.at;
  const fromTable = (bearing, d, y) => [tx + d * Math.sin(bearing), y, tz + d * Math.cos(bearing)];
  const front = HOLD.table.face + Math.PI;
  const tableFeet = fromTable(front, 1.75, 0);
  const tableLook = [tx, 0.86, tz];
  const holdFeet = AREAS.hold[0].spawn.at;
  await inRoom('20', { feet: holdFeet, at: [0.76, 1.18, 6.56], look: [-1.14, 1.24, 6.38], fov: 60 });
  await inRoom('25', { feet: holdFeet, at: [3.11, 1.69, 2.46], look: [0.67, 0.99, 5.76], fov: 67 });
  await inRoom('26', { feet: tableFeet, at: [0.75, 1.5, 3.85], look: tableLook, fov: 52 });
  await inRoom('27', { feet: tableFeet, at: fromTable(front + 0.42, 0.94, 0.97), look: [tx + 0.05, 0.88, tz + 0.06], fov: 48 });
  await inRoom('47', { feet: tableFeet, at: fromTable(front + 0.84, 0.89, 0.99), look: [tx, 0.87, tz], fov: 55 });
  await inRoom('28', { feet: holdFeet, at: [3.14, 1.46, 4.66], look: [(west.at[0] + tx) / 2, 1.04, (west.at[2] + tz) / 2], fov: 56 });
  await inRoom('29', { feet: holdFeet, at: [3.43, 1.68, 2.61], look: [0.54, 1.13, 5.77], fov: 64 });
  await inRoom('30', { feet: holdFeet, at: [2.87, 0.95, 3.57], look: [4.12, 1.1, 5.69], fov: 58 });
  await inRoom('31', { feet: [2.37, 0, 3.48], at: [1.98, 1.47, 3.65], look: 'falcon-hold-station', fov: 43 });

  // Engine room and bunks (quarters.js): each room in a frame of its own, its origin on the
  // corridor's outer wall at its bearing, +z out from the middle, +x toward a higher bearing.
  const R1 = 8.4667;
  const frameAt = (b, x, z, y = 0) => [x * Math.cos(b) + (R1 + z) * Math.sin(b), y, -x * Math.sin(b) + (R1 + z) * Math.cos(b)];
  const repair = { at: [1.82, 1.55, -10.51], look: [3.82, 1.16, -10.24], fov: 64 };
  await inRoom('32', { feet: 'hyperdrive', ...repair });
  if (want('32')) {
    await press('quarters-hatch');
    await wait(1300);
    await aim({ space: 'room', ...repair });
    await wait(200);
    await shot('falcon-hyperdrive-open');
    await free();
  }
  if (!ONLY) {
    await stand('bunks', null);
    const berth = frameAt(2.35, -0.68, 2.26, 0.81);
    await look(berth);
    await aim({ space: 'room', at: frameAt(2.35, 0.24, 0.39, 1.55), look: berth, fov: 56 });
    await wait(230);
    await shot('falcon-bunks-aisle');
    await free();
  }

  // The turrets, up and down the ladder well; the well looking up.
  if (['40', '41', '42', '46'].some(want)) {
    const F = TURRETS.face;
    const D = [Math.sin(F), Math.cos(F)];
    const shaft = (out, across, y) => {
      const [x, z] = wellAt(out, across);
      return [x, y, z];
    };
    const roof = TURRETS.top + 2.25;
    await inRoom('42', { feet: 'turret-top', at: shaft(-0.26, 0, roof + 0.51), look: shaft(0.62, 0.1, roof + 0.83), fov: 77 });
    await inRoom('46', { feet: 'well', at: shaft(0.01, 0.14, TURRETS.top - 0.27), look: shaft(0.58, 0.03, TURRETS.bottom + 0.67), fov: 53, up: [-D[0], 0, -D[1]] });
    await stand('well', null);
    await wait(500);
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
      await aim({ space: 'room', at: station(0.54, s, 1.1), look: station(-0.16, -s * 0.28, 0.69), fov: 74 });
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
  await inRoom('36', { feet: [CX, 0, 11.6], at: [CX - 0.11, 1.61, 11.65], look: [CX, 1.5, 17], fov: 48 });
  await inRoom('37', { feet: [CX, 0, 12.2], at: [CX + 0.35, 1.5, 12.45], look: [CX - 1.0, 1.35, 11.25], fov: 46 });
  await inRoom('38', { feet: [CX, 0, 11.6], at: [CX + 0.28, 1.54, 12.03], look: [CX - 0.14, 1.32, 16.7], fov: 52 });

  // Flight: sit at the helm, T to take off, and shoot the hull from outside in the hangar as it
  // lifts and flies out (the hangar drawn in place of the room), then the jump through the canopy
  // from behind the seats.
  if (['08', '43', '44', '45'].some(want)) {
    await stand('cockpit', Math.PI);
    await wait(500);
    await press('cockpit-helm');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    await key(page, 'KeyT');
    const at = () => evalIn(() => {
      const t = window.herdrWorld.sorties.track(window.__key);
      const { ramp, burn } = window.__craft.userData.parts;
      return t ? { state: t.state, t: t.t, y: +t.at.y.toFixed(2), ramp: ramp.rotation.z,
        gear: burn.gear.group.visible ? burn.gear.group.scale.x / burn.gear.scale : 0 } : null;
    });
    const profile = { space: 'ship', hangar: true, at: [-29, 5.3, 3], look: [0, 3, 0.8], fov: 32 };
    if (want('08')) {
      await aim(profile);
      await page.waitForFunction(() => window.herdrWorld.sorties.track(window.__key)?.state === 'lifting', null,
        { timeout: 35000, polling: 'raf' });
      console.log('  08 lift', JSON.stringify(await at()));
      await shot('falcon-08-lift');
      await page.waitForFunction(() => {
        const { burn } = window.__craft.userData.parts;
        return !burn.gear.group.visible && burn.shown === 0;
      }, null, { timeout: 12000, polling: 'raf' });
      console.log('  08 gear up', JSON.stringify(await at()));
      await snap('08', 0);
      await free();
    }
    let shot43 = !want('43');
    let shot44 = !want('44');
    const t0 = Date.now();
    while ((!shot43 || !shot44) && Date.now() - t0 < 90000) {
      const t = await at();
      const phase = (await rep(page)).phase;
      if (phase === 'jump') break;
      if (t && (t.state === 'outbound' || t.y > 12)) {
        // The hull shrinks as it leaves for the system, so both pictures are taken at once.
        console.log('  sky hid', await sky(true));
        if (!shot43) {
          console.log('  43 at', JSON.stringify(t));
          await aim({ space: 'ship', hangar: true, at: [75, 5, -6], look: [0, 2.9, -2.6], fov: 20 });
          await snap('43', 250);
          shot43 = true;
        }
        if (!shot44) {
          console.log('  44 at', JSON.stringify(await at()));
          await aim({ space: 'ship', hangar: true, at: [-6, -5, -26], look: [0, 2.9, -2.6], fov: 34 });
          await snap('44', 250);
          shot44 = true;
        }
        await free();
        await sky(false);
      }
      await wait(150);
    }
    if (want('45')) {
      await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
      await wait(1750);
      await shot('falcon-jump-at-helm');
      await aim({ space: 'room', at: [CX, 1.75, 11.35], look: [CX, 1.25, 17], fov: 50 });
      await snap('45', 250);
      await free();
    }
  }
  console.log('taken', taken.join(','));
  // The pairs: the board's frame left, ours right, both 600 px high, each half labelled.
  for (const nn of taken.sort()) {
    const file = pair(nn, path.join(OUT, `${nn}.png`), { refs: REFS, out: PAIRS, right: `ours ${nn}` });
    console.log('pair', file);
  }
};
