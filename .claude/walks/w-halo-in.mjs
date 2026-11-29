// The Halo walked into, with held keys, as the owner takes it: it is berthed in this page when the
// bridge berths none (BERTH=halo). Boarding seats the owner at the helm with the canopy shut over
// them (interior.boardingArea in halo.js), the eye under the glass, so first out the way in: Esc
// stands them up on the seat cushion and the canopy lifts and the ladder runs out, out over the
// sill onto the step, down the ladder and out to the porch off the port bow; there F stows the
// ladder and shuts the canopy, and F again runs it out and lifts it. Then to the ladder's foot, up
// it to the sill step, a look back over the spine through the ring, in over the sill, the seat
// pointed at from the ledge and sat in, T to take off,
// the burn to orbit, the return switch on the left console found from the seat by turning the head
// and pointing, home, stand up and climb back down. Pictures at each stage for the contact set.
//
//   BERTH=halo PORT=<port> UNCAP=1 node run.mjs "" w-halo-in.mjs <outdir>
import { rep, walkTo, until, key, legs, fps, board, face, closePanel } from './common.mjs';
import path from 'node:path';

const { LADDER, SILL, THRESHOLD, PORCH, CANOPY } = await import(path.join(process.env.LANE, 'world/ships/halo/plan.js'));
const Z = THRESHOLD.ship[2];

// The middle of what a named part draws, and where that is on screen (null off it): a part's
// group can sit at the room's origin, so its own position is not where it is seen.
const middle = (page, part) => page.evaluate((n) => {
  const { voyage, camera } = window.herdrWorld;
  const o = voyage.scene()?.getObjectByName(n);
  if (!o) return null;
  o.updateWorldMatrix(true, true);
  let box = null;
  o.traverse((m) => {
    if (!m.isMesh || !m.geometry) return;
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
    if (box) box.union(b); else box = b;
  });
  if (!box) return null;
  const c = box.getCenter(box.min.clone());
  const at = [c.x, c.y, c.z];
  c.project(camera);
  const view = document.getElementById('view').getBoundingClientRect();
  const screen = c.z > 1 || Math.abs(c.x) > 0.95 || Math.abs(c.y) > 0.95 ? null : [view.left + ((c.x + 1) / 2) * view.width, view.top + ((1 - c.y) / 2) * view.height];
  return { at, ndc: [c.x, c.y, c.z], screen };
}, part);
// The mouse put on a part where it is seen, as the owner would, and the control the cabin finds
// under it (no click is made).
async function pointAt(page, wait, part) {
  const spot = await middle(page, part);
  if (!spot?.screen) return { ...spot, pointing: null };
  await page.mouse.move(spot.screen[0] - 4, spot.screen[1]);
  await page.mouse.move(spot.screen[0], spot.screen[1]);
  await wait(300);
  return { ...spot, pointing: (await rep(page)).pointing };
}
// Seated, the head turns only by dragging the mouse (cabin.js): it is dragged a little at a time
// until the part is well inside the picture.
const drag = (page, [mx, my]) => page.evaluate(([x, y]) => {
  const canvas = window.herdrWorld.renderer.domElement;
  canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  for (let k = 0; k < 4; k += 1) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: x / 4, movementY: y / 4 }));
  window.dispatchEvent(new MouseEvent('mouseup'));
}, [mx, my]);
async function headTo(page, wait, part) {
  const moved = [0, 0];
  for (let i = 0; i < 16; i += 1) {
    const spot = await middle(page, part);
    if (!spot) return { ndc: null, moved };
    const [x, y, z] = spot.ndc;
    const behind = z > 1;
    if (!behind && Math.abs(x) < 0.3 && Math.abs(y) < 0.3) return { ndc: spot.ndc, moved };
    const [dx, dy] = behind ? [-120, 0] : [Math.max(-160, Math.min(160, x * 260)), Math.max(-160, Math.min(160, -y * 200))];
    await drag(page, [dx, dy]);
    moved[0] += dx;
    moved[1] += dy;
    await wait(250);
  }
  return { ndc: null, moved };
}
// Whether the session window (#panel) is up over the view.
const windowUp = (page) => page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
// F toggles the doors: it is pressed only when they are not already moving toward `want`.
async function doors(page, wait, want) {
  const a0 = (await rep(page)).ajar;
  await wait(400);
  const a1 = (await rep(page)).ajar;
  const going = want ? a1 > a0 : a1 < a0;
  if (!going && (want ? a1 < 1 : a1 > 0)) await key(page, 'KeyF');
  return until(page, (r) => (want ? r.ajar >= 0.99 : r.ajar <= 0.01), 20000);
}

// A held key at 5.5 m/s carries the feet about a quarter metre on after W is let go, past the
// ledge and tongue (0.56 m across) and down onto the seat cushion. Each step holds W for most of
// the way left, timed in the page by frames, toward the spot, until the feet are within `tol` of it.
async function nudge(page, target, { tol = 0.08, label = '' } = {}) {
  for (let i = 0; i < 40; i += 1) {
    const left = await page.evaluate(([tx, tz]) => { const f = window.herdrWorld.voyage.drive().feet; return Math.hypot(tx - f.x, tz - f.z); }, [target[0], target[2]]);
    if (left < tol) {
      const r = await rep(page);
      return { ok: true, at: r.feet, where: r.where };
    }
    await page.evaluate(async ([tx, tz, ms]) => {
      const f = window.herdrWorld.voyage.drive().feet;
      f.yaw = Math.atan2(-(tx - f.x), -(tz - f.z));
      const press = (type) => document.body.dispatchEvent(new KeyboardEvent(type, { code: 'KeyW', key: 'w', bubbles: true }));
      press('keydown');
      const t0 = performance.now();
      do await new Promise((done) => requestAnimationFrame(done)); while (performance.now() - t0 < ms);
      press('keyup');
    }, [target[0], target[2], Math.min(250, (0.7 * left * 1000) / 5.5)]);
    await page.waitForTimeout(60);
  }
  const r = await rep(page);
  console.log(`  nudge ${label} STOPPED at ${JSON.stringify(r.feet)} (target ${JSON.stringify(target)})`);
  return { ok: false, at: r.feet, where: r.where };
}

export default async ({ page, wait, shot, press }) => {
  const { leg, sum } = legs(page, 'halo');
  console.log('board', JSON.stringify(await board(page, wait, 'halo')));
  // Boarded into the helm seat, whose latest session's window comes up over the view (voyage.js
  // onSit): it is waited for and put away with Esc before anything else.
  const seated = await until(page, (r) => r.sitting === 'halo-seat', 15000);
  let up0 = false;
  for (let i = 0; i < 12 && !(up0 = await windowUp(page)); i += 1) await wait(250);
  await closePanel(page);
  await wait(800);
  const aboard = await rep(page);
  // The eye in the hull's own coordinates (the room's are the same), against the shut canopy over
  // the tub: its crown, and its rails either side.
  const eye = await page.evaluate(() => { const { camera } = window.herdrWorld; camera.updateMatrixWorld(); const v = camera.getWorldPosition(camera.position.clone()); return [v.x, v.y, v.z]; });
  console.log('aboard', JSON.stringify({ seated: !seated.timedOut, window: up0, eye, crown: CANOPY.crown, ajar: aboard.ajar }));
  const under = eye[1] > SILL && eye[1] < CANOPY.crown && Math.abs(eye[0]) < CANOPY.rail && eye[2] > CANOPY.hinge[2] && eye[2] < CANOPY.front;
  await leg(`aboard in the helm seat, the eye under the shut canopy (sitting ${aboard.sitting}, eye at ${eye[1].toFixed(2)} under the crown at ${CANOPY.crown}, ajar ${aboard.ajar})`, { ok: aboard.sitting === 'halo-seat' && aboard.where === 'room' && aboard.ajar <= 0.01 && under }, 'cockpit');
  await shot('halo-0-aboard');
  // Esc stands the owner up on the seat cushion; getting up lifts the canopy and runs out the ladder.
  await key(page, 'Escape');
  const rose = await until(page, (r) => !r.sitting, 15000);
  const lifted = await until(page, (r) => r.ajar >= 0.99, 20000);
  await leg('stood up from the seat, the canopy lifted and the ladder run out', { ok: !rose.timedOut && !lifted.timedOut }, 'cockpit');
  await leg('out over the sill onto the step', await walkTo(page, [LADDER.head - 0.1, 0, Z], { label: 'first out', where: 'porch', tol: 0.2 }), 'porch');
  await leg('down the ladder to the deck', await walkTo(page, [LADDER.foot + 0.8, 0, Z], { label: 'first down' }));
  await leg('out to the porch off the port bow', await walkTo(page, [PORCH.stand[0], 0, PORCH.stand[2]], { label: 'porch' }), 'porch');
  await face(page, PORCH.look);
  const shut = await doors(page, wait, false);
  await leg('F on the porch stows the ladder and shuts the canopy', { ok: !shut.timedOut });
  await wait(1200);
  await shot('halo-1-porch');
  await fps(page, 'Halo: porch, looking at the ship');
  const opened = await doors(page, wait, true);
  await leg('F runs out the ladder and lifts the canopy', { ok: !opened.timedOut });
  await face(page, [LADDER.foot - 1.2, 3.6, Z]);
  await wait(800);
  await shot('halo-2-ladder-out');
  await leg('to the foot of the ladder', await walkTo(page, [LADDER.foot + 0.5, 0, Z], { label: 'foot' }));
  await face(page, [1.2, SILL + 0.5, Z]);
  await wait(600);
  await shot('halo-3-ladder-foot');
  const up = await walkTo(page, [LADDER.foot - 1.0, 0, Z], { label: 'onto the ladder', tol: 0.2 });
  const climb = await walkTo(page, [LADDER.head - 0.2, 0, Z], { label: 'climb', tol: 0.1 });
  // The last tread to the sill step is one stride: inch on in short presses until the feet are on
  // the step (a held key at an uncapped frame rate strides over it into the tub).
  for (let i = 0; i < 12; i += 1) {
    const r = await rep(page);
    if (Math.abs(r.feet[1] - SILL) < 0.05 || r.where === 'room') break;
    await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw = Math.PI / 2; });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(40);
    await page.keyboard.up('KeyW');
    await wait(150);
  }
  const top = await rep(page);
  console.log('top of the climb', JSON.stringify({ up: up.ok, climb: climb.ok, feet: top.feet }));
  await leg('up the ladder to the sill step', { ok: climb.ok && Math.abs(top.feet[1] - SILL) < 0.05 });
  await face(page, [0, 7.4, -6.5]);
  await wait(800);
  await shot('halo-4-look-back-through-ring');
  await face(page, [0, SILL - 0.4, 1.6]);
  await wait(600);
  await shot('halo-5-into-the-tub');
  // In over the sill onto the ledge and tongue, still at sill height: a step further is the cushion.
  const inside = await nudge(page, [0.4, SILL, Z], { tol: 0.1, label: 'in' });
  const ledge = await rep(page);
  await leg(`in over the sill onto the ledge (feet ${JSON.stringify(ledge.feet)})`, { ok: inside.ok && ledge.where === 'room' && Math.abs(ledge.feet[1] - SILL) < 0.05 }, 'cockpit');
  // From the ledge the seat is a step down beside the feet: the head tipped down onto it and the
  // mouse put on it must point at the seat before it is sat in.
  await face(page, [0, SILL - 0.3, 1.15], -0.9);
  await wait(500);
  const seatAt = await pointAt(page, wait, 'halo-seat');
  console.log('pointing at the seat from the ledge:', JSON.stringify(seatAt));
  const sitDone = seatAt.pointing === 'halo-seat' ? await press('halo-seat') : false;
  const sat = await until(page, (r) => r.sitting === 'halo-seat', 15000);
  await leg(`the seat pointed at from the ledge (pointing ${seatAt.pointing}) and sat in`, { ok: !!sitDone && !sat.timedOut });
  // Sitting at the helm opens the latest session's window over the whole view (voyage.js onSit);
  // it opens once the seat's session is fetched, so it is waited for, then put away with Esc.
  let was = false;
  for (let i = 0; i < 12 && !(was = await windowUp(page)); i += 1) await wait(250);
  await closePanel(page);
  console.log('helm window put away:', JSON.stringify({ was, down: !(await windowUp(page)), sitting: (await rep(page)).sitting }));
  await wait(900);
  await shot('halo-6-seat');
  await fps(page, 'Halo: the seat, looking ahead');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000, 100);
  await leg('T takes off', { ok: !lift.timedOut });
  await wait(1500);
  await shot('halo-7-lift');
  const jump = await until(page, (r) => r.phase === 'jump', 30000, 100);
  await wait(3000);
  await shot('halo-8-burn');
  await leg('the burn', { ok: !jump.timedOut });
  const orbit = await until(page, (r) => r.phase === 'orbit', 60000);
  await wait(1500);
  await closePanel(page);
  await shot('halo-9-orbit');
  await leg('in orbit', { ok: !orbit.timedOut });
  // The return switch is on the left console by the pilot's left hand: the head is turned down and
  // to port onto it and the mouse put on it, and it must point at the switch before it is worked.
  const turned = await headTo(page, wait, 'halo-home');
  console.log('head turned to the return switch:', JSON.stringify(turned));
  await shot('halo-9b-return-switch');
  const sw = await pointAt(page, wait, 'halo-home');
  console.log('pointing at the return switch from the seat:', JSON.stringify(sw));
  const homed = sw.pointing === 'halo-home' ? await press('halo-home') : false;
  await leg(`the return switch pointed at from the seat (pointing ${sw.pointing}) and worked`, { ok: !!homed });
  await drag(page, [-turned.moved[0], -turned.moved[1]]);
  const home = await until(page, (r) => r.phase === 'docked', 90000);
  await leg('home to the berth', { ok: !home.timedOut });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  const stood = await until(page, (r) => !r.sitting, 15000);
  await leg('stand up', { ok: !stood.timedOut });
  await wait(1500);
  await leg('out over the sill onto the step', await walkTo(page, [LADDER.head - 0.1, 0, Z], { label: 'out', where: 'porch', tol: 0.2 }), 'porch');
  await leg('down the ladder to the deck', await walkTo(page, [LADDER.foot + 0.8, 0, Z], { label: 'down' }));
  await wait(600);
  await shot('halo-10-down');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['cockpit']);
};
