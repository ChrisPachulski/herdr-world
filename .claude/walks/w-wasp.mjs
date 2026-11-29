// The Wasp boarded and walked with held keys, as the owner does: berthed in this page when no
// bridge berths one, boarded straight into the seat with no stop (interior.boardingArea), stood up
// and climbed down to the deck, then back up the hook-on ladder on the port side, onto the sill
// (the seat pointed at from there), down aft onto the wing walk by the avionics hatch, out along
// the beam to the port engine and back, onto the seat pan and into the seat with H; T to take off,
// the burn, orbit, home with the home switch, stand up and climb back down the ladder to the deck.
// Pictures for the contact set at each place.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-wasp.mjs <outdir>
//
// It reads the plan from the lane (LANE, the worktree) so it walks to where the plan's areas are.
// docked() is also what the matched-shot script (p-wasp.mjs) berths the Wasp with.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, legs, fps, closePanel, face, aim } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'wasp';
const plan = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/wasp/plan.js')).href);
const { THRESHOLD, LADDER, SILL, WALK_Y, SEAT_PAN, HELM } = plan;
const mid = THRESHOLD.ship[2];                                     // the ladder's middle, fore and aft

// A Wasp berthed in this page, unless some bridge berths one already (walk-with-berth.mjs). Gives
// the berthed ship's key.
export async function docked(page) {
  const there = () => page.evaluate((id) => window.herdrWorld?.sorties?.list().find((s) => s.id === id && s.state === 'docked')?.key ?? null, SHIP);
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  if (!(await there())) {
    await berth(page, SHIP);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  }
  return there();
}

// On foot the head tilts no further than the cabin's reach (REACH.pitch in cabin.js), so a part
// below that is looked at from the limit, as the mouse would leave it.
export async function lookAt(page, part) {
  return page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene()?.getObjectByName(n);
    if (!o) return false;
    o.updateWorldMatrix(true, true);
    const v = o.getWorldPosition(o.position.clone());
    const c = camera.getWorldPosition(camera.position.clone());
    const f = voyage.drive().feet;
    f.yaw = Math.atan2(-(v.x - c.x), -(v.z - c.z));
    f.pitch = Math.max(-0.95, Math.min(0.95, Math.atan2(v.y - c.y, Math.hypot(v.x - c.x, v.z - c.z))));
    return true;
  }, part);
}

// Seated, the head turns as the owner turns it: the cursor rested near an edge of the view
// (world/edgelook.js), one way at a time so it never rests on the seat's card in a corner, until
// the part is well inside the view. Gives the part's bearing from the view's middle, in radians.
export async function headTo(page, part) {
  const off = () => page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene()?.getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    camera.updateMatrixWorld();
    const v = o.getWorldPosition(o.position.clone()).applyMatrix4(camera.matrixWorldInverse);
    return { yaw: Math.atan2(v.x, -v.z), pitch: Math.atan2(v.y, Math.hypot(v.x, v.z)) };
  }, part);
  // Near the middle, clear of the seat's card over the lower left. At the cursor's place the head
  // turns about 1.1 radians a second across and 0.67 up or down, so it is held there for as long
  // as the turn still wanted takes.
  let at = await off();
  for (let i = 0; i < 80 && at && (Math.abs(at.yaw) > 0.12 || Math.abs(at.pitch) > 0.1); i += 1) {
    const across = Math.abs(at.yaw) > 0.12;
    const hold = across ? Math.abs(at.yaw) / 1.1 : Math.abs(at.pitch) / 0.67;
    await page.mouse.move(across ? 640 + Math.sign(at.yaw) * 625 : 640, across ? 400 : 400 - Math.sign(at.pitch) * 390);
    await page.waitForTimeout(Math.min(400, Math.max(30, hold * 900)));
    await page.mouse.move(640, 400);
    await page.waitForTimeout(60);
    at = await off();
  }
  return at;
}

// Aft along the sill until its aft edge stops the feet, W held facing straight aft, as the owner
// walks it. The doorway spans the sill but for its last strip (THRESHOLD.half about its middle),
// so a step outboard from anywhere forward of that strip is a step out onto the ladder's head,
// where there is nothing aft to stand on. Gives { ok } when the feet are aft of the doorway.
export async function aftEdge(page) {
  let was = null;
  await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw = 0; });
  await page.keyboard.down('KeyW');
  try {
    for (let i = 0; i < 40; i += 1) {
      await page.waitForTimeout(100);
      const z = await page.evaluate(() => {
        const f = window.herdrWorld.voyage.drive().feet;
        f.yaw = 0;                                                  // straight aft, so the edge is met head on and not slid along
        return f.z;
      });
      if (was !== null && Math.abs(z - was) < 0.002) break;
      was = z;
    }
  } finally {
    await page.keyboard.up('KeyW');
  }
  await page.waitForTimeout(200);
  const r = await rep(page);
  const ok = r.where === 'room' && r.feet[2] < THRESHOLD.room[2] - THRESHOLD.half;
  if (!ok) console.log(`  aft edge STOPPED at ${JSON.stringify(r.feet)} where ${r.where}`);
  return { ok, at: r.feet, where: r.where };
}

// Board, which ends in the seat and never on the porch. Gives { seated, porch }.
export async function seat(page) {
  await page.click('#enter-go').catch(() => {});
  await page.evaluate((id) => window.herdrWorld.voyage.drop(id), SHIP);
  let porch = false;
  const end = await until(page, (r) => {
    porch ||= r.where === 'porch';
    return !!r.sitting;
  }, 150000);
  // Sitting at the helm opens the latest session's window over the view (voyage.js onSit): let it
  // come up, so the Esc that closes it is not taken for standing up.
  await page.waitForFunction(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; }, null, { timeout: 5000 }).catch(() => {});
  return { seated: !!end.sitting, porch };
}

// From the seat on the berth down to the deck off the port bow, for a shot or a walk from there.
export async function ashore(page) {
  await closePanel(page);
  await key(page, 'Escape');
  await until(page, (r) => !r.sitting && r.ajar === 1, 20000);
  await walkTo(page, [0.56, SILL, mid], { label: 'sill 0', tol: 0.12 });   // the sill plate's middle; past its edge the stride carries on into the tub
  await walkTo(page, [LADDER.foot + 0.4, 0, mid], { label: 'down 0', where: 'porch' });
  return walkTo(page, [plan.PORCH.stand[0], 0, plan.PORCH.stand[2]], { label: 'porch' });
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  console.log('docked', await docked(page));
  const on = await seat(page);
  await leg('boarded straight into the seat, no stop', { ok: on.seated && !on.porch }, 'cockpit');
  await closePanel(page);
  await leg('the canopy shuts over the seat', { ok: (await until(page, (r) => r.ajar === 0, 20000)).ajar === 0 });
  await press('wasp-canopy-lever');
  await leg('the canopy lever opens the canopy', { ok: (await until(page, (r) => r.ajar === 1, 20000)).ajar === 1 });
  await wait(700);
  await press('wasp-canopy-lever');
  await leg('the canopy lever shuts the canopy', { ok: (await until(page, (r) => r.ajar === 0, 20000)).ajar === 0 });
  // Every cockpit control from the seat: pointed at where the owner's eye can reach it, then worked.
  const seatCtl = ['wasp-seat', 'wasp-throttles', 'wasp-home', 'wasp-canopy-lever', 'wasp-master', 'wasp-screen', 'wasp-gear', 'wasp-canopy-lock', 'wasp-trim', 'wasp-panel-lights', 'wasp-radio', 'wasp-emergency'];
  const lost = [];
  for (const id of seatCtl) {
    await headTo(page, id);                                        // the head turned to it, as the owner turns it from the seat
    const p = await point(id);
    if (!p || p.pointing !== id) lost.push(`${id}:${p ? p.pointing : 'no part'}`);
  }
  await leg(`every cockpit control pointed at from the seat (${lost.join(' ') || 'all'})`, { ok: lost.length === 0 });
  const worked = [];
  for (const id of seatCtl.filter((c) => !['wasp-seat', 'wasp-throttles', 'wasp-home', 'wasp-canopy-lever'].includes(c))) {
    if (await press(id)) worked.push(id);
    await wait(250);
    await closePanel(page);
  }
  await leg(`every other cockpit control worked (${worked.length})`, { ok: worked.length === 8 });
  await leg('out of the seat and down to the porch', await ashore(page), 'porch');
  await face(page, [0.2, 2.0, mid]);
  await wait(900);
  await shot('wasp-1-porch');
  await leg('to the foot of the ladder', await walkTo(page, [LADDER.foot + 0.3, 0, mid], { label: 'foot' }), 'porch');
  await face(page, [0.3, SILL + 1.2, mid]);
  await wait(600);
  await shot('wasp-2-ladder-foot');
  await leg('up the ladder over the sill', await walkTo(page, [0.42, SILL, mid], { label: 'up', where: 'room' }), 'cockpit');
  await leg('onto the sill', await walkTo(page, [0.42, SILL, mid], { label: 'sill' }), 'cockpit');
  await face(page, [0, SEAT_PAN, 0.9]);
  await wait(900);
  await shot('wasp-3-sill-into-tub');
  await fps(page, 'Wasp: on the sill, looking into the tub');
  await lookAt(page, 'wasp-seat');
  await wait(300);
  const sp = await point('wasp-seat');
  await leg(`the seat pointed at from the sill (${sp?.pointing ?? 'nothing'})`, { ok: sp?.pointing === 'wasp-seat' }, 'cockpit');
  await page.mouse.move(640, 400);
  // Aft to the sill's aft edge, outboard along it onto the ladder's head, then down aft onto the
  // strake: a waypoint short of the edge left the feet in the doorway's span, and the step
  // outboard from there went out onto the ladder (2026-11-29).
  const edge = await aftEdge(page);
  const onWalk = edge.ok ? await route(page, [[0.90, SILL, 0.20], [0.88, WALK_Y, 0.05], [1.05, WALK_Y, -0.45]], { label: 'walk', tol: 0.12 }) : edge;
  await leg('down aft onto the wing walk', onWalk, 'wingwalk');
  await aim(page, 'wasp-hatch');
  await wait(200);
  const hp = await point('wasp-hatch');
  await aim(page, 'wasp-cowl');
  await wait(200);
  const cp = await point('wasp-cowl');
  await leg(`hatch and cowl pointed at from the wing walk (${hp?.pointing} ${cp?.pointing})`, { ok: hp?.pointing === 'wasp-hatch' && cp?.pointing === 'wasp-cowl' });
  await leg('out along the beam to the port engine', await route(page, [[1.6, WALK_Y, -0.48], [2.3, WALK_Y, -0.23], [2.78, WALK_Y, 0.0]], { label: 'beam', tol: 0.2 }), 'nacelle');
  await face(page, [0, 1.9, 0.4]);
  await wait(900);
  await shot('wasp-4-beam-looking-back');
  await leg('back along the beam and up onto the sill', await route(page, [[2.3, WALK_Y, -0.23], [1.6, WALK_Y, -0.48], [1.05, WALK_Y, -0.45], [0.88, WALK_Y, 0.05], [0.88, SILL, 0.22], [0.5, SILL, 0.22], [0.42, SILL, mid]], { label: 'back', tol: 0.12 }), 'cockpit');
  await leg('onto the seat pan', await walkTo(page, [0, SEAT_PAN, 0.48], { label: 'pan', tol: 0.15 }), 'cockpit');
  await key(page, 'KeyH');                          // H aboard: to the helm and into its seat
  await until(page, (r) => !!r.sitting, 8000);
  await wait(600);
  const seated = await rep(page);
  await leg(`sat in the seat (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(900);
  await shot('wasp-5-seat');
  await fps(page, 'Wasp: seated');
  // Seated, the head turns with Q and E (cabin.js), not with the body's facing: hold Q.
  await key(page, 'KeyQ', 1500);
  await wait(300);
  await shot('wasp-6-seat-look-left');
  await key(page, 'KeyE', 1500);
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await wait(2500);
  await shot('wasp-7-take-off');
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(3000);
  await shot('wasp-8-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with T, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('wasp-9-orbit');
  await press('wasp-home');
  const docks = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the home switch, docked', { ok: docks.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(1000);
  const stood = await rep(page);
  await leg('stood up', { ok: !stood.sitting });
  await until(page, (r) => r.ajar === 1, 20000);    // getting up opens the canopy itself
  await leg('back onto the sill', await walkTo(page, [0.56, SILL, mid], { label: 'sill 2', tol: 0.12 }), 'cockpit');
  await leg('down the ladder to the deck', await walkTo(page, [LADDER.foot + 0.4, 0, mid], { label: 'down', where: 'porch' }), 'porch');
  await leg('off the ladder', await walkTo(page, [LADDER.foot + 0.6, 0, mid + 0.6], { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['cockpit', 'wingwalk', 'nacelle']);
};
