// The Manta, walked with held keys as the owner takes it. Boarding sets the owner down in the
// cockpit well with the canopy shut (as it does on every walk-in ship), so first out the way in to
// the deck off the starboard bow; there F stows the ladder and shuts the canopy, and F again runs
// the ladder out of the leading edge and tips the canopy up; then up the ladder onto the wing,
// up the walkway along the root to the boarding step, over the sill onto the console's step
// plate, down onto the foot step and into the well; back through the hatch and down the companion
// to the quarters, aft through both airlock hatches into the hold and back; up to the well, sit at
// the helm, T to lift nose first off the berth with the engines spooling up, the burn, orbit,
// home with the helm's control, stand, and out the way in, down the ladder to the deck.
// Pictures in the well on boarding, on the deck with the ladder stowed, at the ladder's foot, on
// the walkway, in the well, in the quarters, in the hold, in the seat, lifting off and in orbit;
// frame counts on the walkway, in the hold and in the seat.
//
//   BERTH=manta PORT=<port> UNCAP=1 node run.mjs "" w-manta.mjs <outdir>
//
// Every point is in the Manta's own coordinates (+z the nose, +x the port side), read from
// world/ships/manta/plan.js in the lane, so the walk follows the plan as it changes.
import path from 'node:path';
import { rep, route, until, key, legs, fps, board, closePanel, face, aim } from './common.mjs';

export const SHIP = 'manta';
const P = await import(path.join(process.env.LANE, 'world/ships/manta/plan.js'));
const { LADDER, WALKWAY, DOOR, STEP, COMPANION, AIRLOCK, HOLD, QUARTERS, DECK } = P;

const out = (h, y = 0) => [LADDER.head[0] + LADDER.dir[0] * h, y, LADDER.head[1] + LADDER.dir[1] * h];
const UP_LADDER = [out(LADDER.run * 0.5), out(0.05), out(-0.2)];
const UP_WALKWAY = [[WALKWAY.to[0] - 0.1, 0, WALKWAY.to[1]], [STEP.x[0] + 0.1, 0, DOOR[2]]];
const OVER_SILL = [[DOOR[0], 0, DOOR[2]], [-0.75, 0, DOOR[2]], [-0.41, 0, 4.4], [-0.41, 0, 3.85], [-0.42, 0, 3.38], [0.28, 0, 3.4]];
const DOWN_COMPANION = [[0, 0, 3.2], [0, 0, COMPANION.z[1] - 0.1], [0, 0, (COMPANION.z[0] + COMPANION.z[1]) / 2]];
const OFF_COMPANION = [[0, 0, COMPANION.z[0] + 0.1], [0, 0, 1.2]];
const INTO_QUARTERS = [[0.4, 0, 0.6], [-0.3, 0, 0.0]];
const INTO_AIRLOCK = [[0, 0, -0.5], [0, 0, (AIRLOCK.z[0] + AIRLOCK.z[1]) / 2]];
const AFT = [[0, 0, AIRLOCK.z[0] - 0.4], [0, 0, -3.5], [0, 0, (HOLD.z[0] + HOLD.z[1]) / 2]];
const FORE = [[0, 0, -3.0], [0, 0, AIRLOCK.z[0] - 0.4], [0, 0, (AIRLOCK.z[0] + AIRLOCK.z[1]) / 2], [0, 0, AIRLOCK.z[1] + 0.4], [0, 0, 1.2]];
const UP_COMPANION = [[0, 0, COMPANION.z[0] + 0.1], [0, 0, COMPANION.z[1] - 0.1], [0, 0, 3.15], [0.28, 0, 3.4]];
const OUT_OVER_SILL = [[-0.42, 0, 3.38], [-0.41, 0, 3.85], [-0.41, 0, 4.6], [-0.75, 0, DOOR[2]], [STEP.x[0] - 0.1, 0, DOOR[2]]];
const DOWN_WALKWAY = [[STEP.x[0] - 0.05, 0, DOOR[2]], [WALKWAY.to[0], 0, WALKWAY.to[1]], [WALKWAY.from[0], 0, WALKWAY.from[1]]];
const DOWN_LADDER = [out(0.05), out(LADDER.run * 0.5), out(LADDER.run + 0.45)];

// The hull's moving parts as they stand: where the ladder has slid to (its z, 0 at the lip), its
// swing down, the canopy's tip and the hull's pitch (radians).
// Docked, the berth's craft; off the berth (sorties only hands out a docked one), the Manta in the
// scene whose hull is pitched furthest.
export const parts = (page) => page.evaluate((id) => {
  const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id);
  let c = s && window.herdrWorld.sorties.craft(s.key)?.craft;
  if (!c) {
    window.herdrWorld.scene.traverse((o) => {
      if (o.userData?.spec?.id === id && o.userData.parts?.pivot && (!c || o.userData.parts.pivot.rotation.x < c.userData.parts.pivot.rotation.x)) c = o;
    });
  }
  if (!c) return null;
  const { ladder, canopy, pivot } = c.userData.parts;
  return { ladder: +ladder.position.z.toFixed(3), swing: +ladder.rotation.x.toFixed(3), canopy: +canopy.rotation.x.toFixed(3), pitch: +pivot.rotation.x.toFixed(4) };
}, SHIP);

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  // A control the owner works on foot: the mouse is put on its part and the pointing must name the
  // control, then the control is worked (and worked back when it toggles).
  const control = async (id, part, { back = true, pause = 1200, pitch = null } = {}) => {
    // The part's groups sit at the room's origin, so aim at the middle of what they draw.
    const mid = await page.evaluate((n) => {
      const { voyage } = window.herdrWorld;
      const o = voyage.scene().getObjectByName(n);
      if (!o) return null;
      o.updateWorldMatrix(true, true);
      let box = null;
      o.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        m.updateWorldMatrix(true, false);
        m.geometry.computeBoundingBox();
        const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
        if (box) box.union(b); else box = b;
      });
      if (!box) return null;
      const c = [(box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2];
      const f = voyage.drive().feet;
      f.yaw = Math.atan2(-(c[0] - f.x), -(c[2] - f.z));
      f.pitch = Math.atan2(c[1] - (f.y + 1.7), Math.hypot(c[0] - f.x, c[2] - f.z));
      return c;
    }, part);
    await page.mouse.move(640, 400);
    await wait(300);
    const spot = mid ? { at: mid, pointing: (await page.evaluate(() => window.herdrWorld.voyage.report().cabin)).pointing } : null;
    const ok = !!spot && spot.pointing === id;
    const done = ok ? await press(id) : false;
    await wait(pause);
    if (done && back) { await press(id); await wait(pause); }
    return leg(`control ${id} pointed at (${spot?.pointing ?? 'nothing'}) and worked`, { ok: ok && !!done });
  };
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  // Boarding lands in the well, the doors shut behind (boardingSpot in floorplan.js); the deck is
  // reached the owner's way, out over the sill, down the walkway and the ladder.
  const aboard = await parts(page);
  await leg(`aboard in the well, the ladder stowed and the canopy down ${JSON.stringify(aboard)}`, { ok: !!aboard && Math.abs(aboard.swing) < 0.01 && Math.abs(aboard.canopy) < 0.01 }, 'cockpit');
  await face(page, [-1.2, 3.4, 4.9], -0.2);
  await wait(800);
  await shot('manta-0-aboard');
  // Walking up to the doors facing them opens them by itself; F is pressed only if they are not
  // already on their way, since F toggles them.
  const s0 = (await rep(page)).ajar;
  await wait(400);
  const s1 = (await rep(page)).ajar;
  if (!(s1 > s0) && s1 < 1) await key(page, 'KeyF');
  await until(page, (r) => r.ajar >= 1, 20000);
  await leg('out over the sill onto the step', await route(page, OUT_OVER_SILL, { label: 'first out', where: 'porch', tol: 0.2 }), 'porch');
  await leg('down the walkway', await route(page, DOWN_WALKWAY, { label: 'first walkway down', tol: 0.2 }), 'porch');
  await leg('down the ladder to the deck, at its foot', await route(page, DOWN_LADDER, { label: 'first ladder down', tol: 0.25 }), 'porch');
  // On the deck facing the doors: F stows the ladder and shuts the canopy.
  await face(page, [DOOR[0], DOOR[1], DOOR[2]], null);
  await wait(600);
  if ((await rep(page)).ajar > 0) await key(page, 'KeyF');
  await until(page, (r) => r.ajar <= 0, 20000);
  await wait(300);
  const rest = await parts(page);
  await leg(`on the deck, F stows the ladder and shuts the canopy ${JSON.stringify(rest)}`, { ok: !!rest && (await rep(page)).ajar <= 0 && Math.abs(rest.swing) < 0.01 && Math.abs(rest.canopy) < 0.01 }, 'porch');
  await shot('manta-0b-stowed');
  // F runs them out again; F is pressed only if they are not already on their way, since F
  // toggles them.
  const a0 = (await rep(page)).ajar;
  await wait(400);
  const a1 = (await rep(page)).ajar;
  if (!(a1 > a0) && a1 < 1) await key(page, 'KeyF');
  const open = await until(page, (r) => r.ajar >= 1, 20000);
  const run = await parts(page);
  await leg(`the ladder runs out and down and the canopy tips up ${JSON.stringify(run)}`, { ok: open.ajar >= 1 && run.swing > 1 && run.canopy < -0.5 }, 'porch');
  await face(page, [DOOR[0], DOOR[1], DOOR[2]], null);
  await wait(800);
  await shot('manta-1-ladder-foot');
  await leg('up the ladder onto the wing', await route(page, UP_LADDER, { label: 'ladder', tol: 0.2 }), 'porch');
  const onWing = await rep(page);
  await leg(`standing on the wing at ${JSON.stringify(onWing.feet)}`, { ok: Array.isArray(onWing.feet) && onWing.feet[1] > LADDER.top - 0.1 });
  await leg('up the walkway to the boarding step', await route(page, UP_WALKWAY, { label: 'walkway', tol: 0.2 }), 'cockpit');   // the step is the cockpit's floor as well as the porch's
  await face(page, [WALKWAY.from[0], 2.0, WALKWAY.from[1]], -0.65);
  await wait(700);
  await shot('manta-2-walkway');
  await fps(page, 'Manta: on the walkway, the hull and hangar in view');
  await leg('over the sill and down into the well', await route(page, OVER_SILL, { label: 'sill', tol: 0.2 }), 'cockpit');
  await face(page, [0, 3.9, 7.0], -0.15);
  await wait(700);
  await shot('manta-3-well');
  await leg('through the hatch onto the companion', await route(page, DOWN_COMPANION, { label: 'companion', tol: 0.25 }), 'companion');
  await leg('down the companion to the quarters', await route(page, OFF_COMPANION, { label: 'companion foot', tol: 0.25 }), 'quarters');
  await leg('round the quarters', await route(page, INTO_QUARTERS, { label: 'quarters', tol: 0.25 }), 'quarters');
  await face(page, [QUARTERS.x[0] + 0.3, DECK + 0.6, 0.6], -0.1);
  await wait(700);
  await shot('manta-4-quarters');
  await face(page, [QUARTERS.x[0] + 0.3, DECK + 0.9, 0.2], -0.1);
  await control('quarters-curtain', 'quarters-curtain', { pause: 1100 });
  await control('quarters-lamp', 'quarters-lamp', { pause: 400 });
  await control('quarters-locker', 'quarters-locker', { pause: 1000 });
  await control('quarters-table', 'quarters-table', { pause: 1200 });
  await control('quarters-water', 'quarters-water', { back: false, pause: 2600 });
  await control('quarters-oven', 'quarters-oven', { pause: 1400 });
  await face(page, [QUARTERS.bunk.x[1], DECK + 0.4, 0.25], -0.3);
  await control('quarters-bunk', 'quarters-bunk', { back: false, pause: 1800 });
  await leg('sat on the bunk', { ok: !!(await rep(page)).sitting });
  if ((await rep(page)).sitting) await key(page, 'Escape');
  await wait(900);
  await leg('stood up from the bunk', { ok: !(await rep(page)).sitting });
  await leg('aft through the inner hatch into the airlock', await route(page, INTO_AIRLOCK, { label: 'airlock', tol: 0.25 }), 'airlock');
  await face(page, [0.7, DECK + 1.2, AIRLOCK.z[0] + 0.3], -0.1);
  await control('airlock-wheel', 'airlock-wheel', { back: false, pause: 1800 });
  await control('airlock-gauge', 'airlock-gauge', { back: false, pause: 300 });
  await leg('aft through the outer hatch into the hold', await route(page, AFT, { label: 'aft', tol: 0.25 }), 'hold');
  await face(page, [0, DECK + 0.8, HOLD.z[0]], -0.05);
  await wait(700);
  await shot('manta-5-hold');
  await fps(page, 'Manta: in the hold, looking aft');
  await face(page, [0, DECK + 0.8, HOLD.z[0] + 0.3], -0.05);
  await control('hold-ramp', 'hold-ramp-lever', { pause: 4500 });
  await leg('forward through the airlock to the quarters', await route(page, FORE, { label: 'fore', tol: 0.25 }), 'quarters');
  await leg('up the companion into the well', await route(page, UP_COMPANION, { label: 'up', tol: 0.25 }), 'cockpit');
  await face(page, [-1.2, 3.4, 4.9], -0.2);
  await control('canopy', 'boarding-canopy', { pause: 5000 });
  await press('cockpit-helm');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(900);
  await shot('manta-6-seat');
  await fps(page, 'Manta: seated at the helm');
  await key(page, 'KeyQ', 700);
  await wait(300);
  await shot('manta-6b-seat-left');
  await key(page, 'KeyE', 700);
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  // The deepest pitch seen over the lift's first seconds.
  let up = null;
  for (let i = 0; i < 40; i += 1) {
    const now = await parts(page);
    if (now && (!up || now.pitch < up.pitch)) up = now;
    await wait(100);
  }
  await leg(`T lifts the nose first ${JSON.stringify(up)}`, { ok: lift.phase === 'lift' && !!up && up.pitch < -0.01 });
  await shot('manta-7-lift');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('manta-8-orbit');
  await press('cockpit-home');
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the helm\'s home control, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(800);
  await leg('stood up', { ok: !(await rep(page)).sitting });
  const b0 = (await rep(page)).ajar;
  await wait(400);
  const b1 = (await rep(page)).ajar;
  if (!(b1 > b0) && b1 < 1) await key(page, 'KeyF');
  await until(page, (r) => r.ajar >= 1, 20000);
  await leg('out over the sill onto the step', await route(page, OUT_OVER_SILL, { label: 'out', where: 'porch', tol: 0.2 }), 'porch');
  await leg('down the walkway', await route(page, DOWN_WALKWAY, { label: 'walkway down', tol: 0.2 }), 'porch');
  await leg('down the ladder to the deck', await route(page, DOWN_LADDER, { label: 'ladder down', tol: 0.25 }), 'porch');
  const last = await rep(page);
  await leg(`on the deck at ${JSON.stringify(last.feet)}`, { ok: Array.isArray(last.feet) && Math.abs(last.feet[1]) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['cockpit', 'companion', 'quarters', 'airlock', 'hold']);
};
