// Slave I as it is built now, walked with held keys: the berth is made in this page if no bridge
// berths the ship, then up the ramp to the doorway and its door, round the hold (the cages and
// into the middle one, the captive in carbonite, the crates and the weapons rack, the seismic
// charges, the bunk), through the waist into the passage, up the ladder into the cockpit, round it,
// the seat behind the pilot, the pilot's seat, every control at the panel worked from the seat by
// pointing at it, take off with the flight controls (the swing to upright, the jump, orbit), the
// targeting scope's look outside, home with the nav computer, then stand up and walk back out down
// the ladder, through the hold and down the ramp. Four pictures for the contact set.
import { rep, walkTo, route, until, key, legs, fps, board, face, aim } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const HOLD = 2.0;
const DECK = 4.5;
const at = (x, z, y = 0) => [x, y, z];
const LADDER_FOOT = at(1.0, 3.45, HOLD);
const HOLD_Y = HOLD;
const SECOND = { stand: [0.35, 4.5, 3.65] };
const HELM = { seat: [-0.5, 4.5, 4.6], stand: [-0.5, 4.5, 3.75] };

// The window over the view is fixed-position, so offsetParent is null for it open or shut; its own
// hidden flag and display say whether it is up. Esc shuts it (the shared closePanel in common.mjs
// reads offsetParent and so never sees it open).
const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

export default async ({ page, wait, shot }) => {
  // The berth: a page-only one unless a bridge already berths a Slave I (walk-with-berth.mjs).
  await berth(page, 'slave1');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'slave1' && s.state === 'docked'), null, { timeout: 120000 });
  const { leg, sum } = legs(page, 'slave1');
  // Work a control by pointing at it first, as the owner must from a seat or a tight spot: the
  // pointer is tried on the middle of the part and of each mesh in it, as a hand would hunt for it,
  // until the room says it points at that control.
  const spots = (name) => page.evaluate((n) => {
    const { voyage, scene, camera } = window.herdrWorld;
    const o = (voyage.scene() ?? scene).getObjectByName(n);
    if (!o) return { out: [], dir: [0, 0] };
    o.updateWorldMatrix(true, true);
    const box = document.getElementById('view').getBoundingClientRect();
    const out = [];
    const add = (v) => {
      const p = v.clone().project(camera);
      if (p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.95) return;
      out.push([box.left + ((p.x + 1) / 2) * box.width, box.top + ((1 - p.y) / 2) * box.height]);
    };
    const meshes = [];
    o.traverse((c) => { if (c.isMesh) meshes.push(c); });
    for (const m of meshes) {
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
      const c = b.getCenter(o.position.clone());
      add(c);
      for (const f of [0.3, 0.7]) add(b.min.clone().lerp(b.max, f));
      // Near each side, for an open part such as a ladder, whose middle is the gap between its rails.
      for (const fx of [0.06, 0.94]) for (const fy of [0.35, 0.65]) add(c.clone().set(b.min.x + fx * (b.max.x - b.min.x), b.min.y + fy * (b.max.y - b.min.y), c.z));
    }
    const middle = o.getWorldPosition(o.position.clone());
    add(middle);
    // A part behind the head projects mirrored, so the way to turn is read in the camera's own axes.
    const local = middle.clone().applyMatrix4(camera.matrixWorldInverse);
    const p = middle.clone().project(camera);
    const behind = local.z > -0.05;
    return { out, dir: behind ? [Math.sign(local.x || 1) * 3, Math.sign(local.y) * 3] : [p.x, p.y] };
  }, name);
  const hunt = async (where, id) => {
    let got = null;
    for (const [x, y] of where.slice(0, 30)) {
      await page.mouse.move(x, y);
      got = (await until(page, (r) => r.pointing === id, 800, 90)).pointing;
      if (got === id) return { ok: true, got, at: [x, y] };
    }
    return { ok: false, got };
  };
  // aim() looks at a part's origin, which for a part fitted into the room is the room's own origin; look at the middle of its meshes instead.
  const aimAt = (part) => page.evaluate((n) => {
    const o = window.herdrWorld.voyage.scene().getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    let box = null;
    o.traverse((c) => {
      if (!c.isMesh) return;
      c.geometry.computeBoundingBox();
      const b = c.geometry.boundingBox.clone().applyMatrix4(c.matrixWorld);
      box = box ? box.union(b) : b;
    });
    const v = box ? box.getCenter(o.position.clone()) : o.getWorldPosition(o.position.clone());
    const f = window.herdrWorld.voyage.drive().feet;
    f.yaw = Math.atan2(-(v.x - f.x), -(v.z - f.z));
    f.pitch = Math.atan2(v.y - (f.y + 1.7), Math.hypot(v.x - f.x, v.z - f.z));
    return [v.x, v.y, v.z];
  }, part);
  const reach = async (part, id, keep = false) => {
    const seated = !!(await rep(page)).sitting;
    if (!seated && !keep) {
      await aimAt(part);
      await wait(400);
    }
    let found = { ok: false, got: null };
    for (let round = 0; round < 10; round += 1) {
      const { out, dir } = await spots(part);
      found = await hunt(out, id);
      if (found.ok || !seated) break;
      // Seated, the head turns with the cursor held at an edge of the view, toward the part.
      const ex = Math.abs(dir[0]) > 0.55 ? Math.sign(dir[0]) : 0;
      const ey = Math.abs(dir[1]) > 0.55 ? Math.sign(dir[1]) : (out.length ? 0 : -1);
      if (!ex && !ey) break;
      // A push at the edge of the view turns the head fast; a short one for a part nearly in view, so the head does not overshoot.
      await page.mouse.move(640 + ex * 637, 400 - ey * 397);
      await wait(Math.round(250 + 400 * Math.min(1, Math.max(Math.abs(dir[0]), Math.abs(dir[1])) / 1.5)));
      await page.mouse.move(800, 300);
    }
    console.log(`${found.ok ? 'POINTED' : 'NOT POINTED'}  ${part} -> ${found.got ?? 'nothing'} (want ${id})`);
    if (found.ok) await page.mouse.click(...found.at);
    await wait(700);
    return found.ok;
  };
  const parts = await page.evaluate(async () => {
    const { default: ship } = await import('/world/ships/slave1.js');
    return Object.fromEntries(ship.interior.controls.map(({ id, part }) => [id, part]));
  });
  const worked = async (label, id) => leg(label, { ok: await reach(parts[id], id) });

  console.log('board', JSON.stringify(await board(page, wait, 'slave1')));
  // The drop lands on the ramp at the doorway; walk down to the ramp's foot for the way in.
  await leg('boarded on the ramp at the doorway', { ok: true }, 'ramp');
  await leg('down the ramp to the porch', await route(page, [at(0, -3.0), at(0, -5.5), at(0, -7.0)], { label: 'to foot', where: 'porch', tol: 0.3 }), 'porch');
  await leg('the foot of the ramp', await walkTo(page, at(0, -7.4), { label: 'foot' }), 'porch');
  // The door slides up out of the doorway when F is pressed, or on the walk up the ramp.
  // Facing the door from the ramp, walking up opens it (cabin.doorsFollow).
  await face(page, [0, 3.0, -2.1], 0.15);
  await wait(600);
  await shot('slave1-1-ramp-foot');
  await leg('up the ramp to the doorway', await walkTo(page, at(0, -2.4), { label: 'up', where: 'ramp', tol: 0.3 }), 'ramp');
  await leg('in at the doorway', await walkTo(page, at(0, -1.7), { label: 'door', tol: 0.12 }), 'ramp');
  await face(page, [-0.95, 3.1, -1.73], 0);
  await wait(300);
  console.log('ajar before the control', (await rep(page)).ajar);
  const rampUp = await reach('slave1-ramp-control', 'hold-ramp', true);
  const shut = await until(page, (r) => r.ajar <= 0.01, 12000);
  console.log('ajar after the first press', shut.ajar, shut.timedOut ?? '');
  await face(page, [-0.95, 3.1, -1.73], 0);
  await wait(300);
  const rampDown = await reach('slave1-ramp-control', 'hold-ramp', true);
  const lowered = await until(page, (r) => r.ajar >= 0.99, 12000);
  console.log('ajar after the second press', lowered.ajar, lowered.timedOut ?? '');
  await leg(`shut and opened the door from its control (pointed: ${rampUp}, ${rampDown})`, { ok: rampUp && rampDown && shut.ajar <= 0.01 && lowered.ajar >= 0.99 });
  await leg('through the passage', await route(page, [at(0, -0.2), at(0, 1.2), at(0, 2.4)], { label: 'passage', tol: 0.25 }), 'passage');
  await leg('into the hold', await route(page, [at(0, 3.3), at(0, 3.9)], { label: 'hold in', tol: 0.25 }), 'hold');
  await fps(page, 'Slave I: the hold, at the passage');
  await leg('to the cages', await route(page, [at(0.5, 4.6), at(0.9, 5.25)], { label: 'cages', tol: 0.25 }), 'hold');
  await worked('opened the middle cage', 'hold-cage');
  await leg('into the middle cage', await route(page, [at(1.6, 5.25), at(2.05, 5.25)], { label: 'cage', tol: 0.2 }), 'hold');
  await leg('back out of the cage', await route(page, [at(1.6, 5.25), at(0.9, 5.25)], { label: 'cage out', tol: 0.25 }), 'hold');
  await worked('shut the middle cage', 'hold-cage');
  await leg('to the weapons locker', await route(page, [at(-0.4, 4.0), at(-1.4, 3.4)], { label: 'locker', tol: 0.25 }), 'hold');
  await face(page, [-2.2, 4.3, 3.3], 0);
  await worked('opened the weapons locker', 'hold-locker');
  await worked('lifted a rifle from the rack', 'hold-rifles');
  await worked('put the rifle back', 'hold-rifles');
  await worked('shut the weapons locker', 'hold-locker');
  await leg('to the captive in carbonite', await route(page, [at(-1.2, 4.5)], { label: 'carbonite', tol: 0.25 }), 'hold');
  await face(page, [-2.2, HOLD_Y + 1.7, 4.5], 0);
  await wait(500);
  await shot('slave1-2-hold-carbonite');
  await worked('checked the carbonite readout', 'hold-carbonite');
  await wait(1800);
  await leg('forward to the seismic charges', await walkTo(page, at(-1.5, 5.6), { label: 'charges', tol: 0.25 }), 'hold');
  await worked('ran the charges\' arming check', 'hold-charges');
  await wait(2400);
  await leg('across to the bunk', await route(page, [at(-0.6, 5.5), at(0, 5.85)], { label: 'bunk', tol: 0.25 }), 'hold');
  const reachedBunk = await reach(parts['hold-bunk'], 'hold-bunk');
  await wait(1500);
  const bunk = await rep(page);
  await leg(`sat on the bunk (${bunk.sitting})`, { ok: reachedBunk && !!bunk.sitting });
  await key(page, 'Escape');
  await wait(900);
  await leg('stood up from the bunk', { ok: !(await rep(page)).sitting });
  await leg('back to the foot of the ladder', await route(page, [at(0.4, 4.6), at(0.8, 3.9), LADDER_FOOT], { label: 'ladder foot', tol: 0.25 }), 'hold');
  await aim(page, 'slave1-ladder');
  await page.mouse.move(640, 400);
  console.log(`at the foot of the ladder, pointing at its middle finds: ${(await until(page, (r) => !!r.pointing, 1500, 100)).pointing ?? 'nothing'}`);
  await leg('a stride back from the foot of the ladder', await walkTo(page, at(0.4, 4.1), { label: 'ladder back', tol: 0.2 }), 'hold');
  const ladderUp = await reach('slave1-ladder', 'hold-ladder');
  const up = await until(page, (x) => x.zone === 'cockpit' && !x.going, 20000);
  await leg('pointed at the ladder and climbed it into the cockpit', { ok: ladderUp && up.zone === 'cockpit' && !up.timedOut }, 'cockpit');
  await leg('across the cockpit behind the seats', await route(page, [at(-0.4, 3.4, DECK), at(0.5, 3.4, DECK)], { label: 'across', tol: 0.3 }), 'cockpit');
  await face(page, [0, DECK + 1.3, 8.6], 0.05);
  await wait(500);
  await fps(page, 'Slave I: cockpit, standing behind the seats');
  await leg('to the seat to port', await walkTo(page, at(SECOND.stand[0], SECOND.stand[2], DECK), { label: 'second', tol: 0.15 }), 'cockpit');
  const rearSeat = await reach('slave1-rear-seat', 'cockpit-rear');
  await wait(1200);
  const rear = await rep(page);
  await leg(`sat in the second seat (${rear.sitting})`, { ok: rearSeat && !!rear.sitting });
  await closePanel(page);
  await key(page, 'Escape');
  await wait(900);
  await leg('stood up from the second seat', { ok: !(await rep(page)).sitting });
  await leg('round to the pilot\'s seat', await route(page, [at(0, 3.3, DECK), at(HELM.stand[0], HELM.stand[2], DECK)], { label: 'to seat', tol: 0.15 }), 'cockpit');
  await face(page, [HELM.seat[0], DECK + 0.9, HELM.seat[2]], -0.2);
  await wait(400);
  const pilotSeat = await reach('slave1-pilot-seat', 'cockpit-seat');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat in the pilot's seat (${seated.sitting})`, { ok: pilotSeat && !!seated.sitting });
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await closePanel(page);
  await wait(900);
  await shot('slave1-3-helm-seated');
  await fps(page, 'Slave I: seated at the helm');
  // Every control at the panel, from the seat.
  const fromSeat = [];
  for (const [part, id] of [['slave1-sensor-screen', 'cockpit-sessions'], ['slave1-alarm', 'cockpit-alarm'], ['slave1-comms', 'cockpit-reply'], ['slave1-seismic', 'cockpit-seismic'], ['slave1-seismic', 'cockpit-seismic']]) {
    fromSeat.push(await reach(part, id));
    await closePanel(page);
    await page.evaluate(() => document.activeElement?.blur?.());
    await wait(400);
  }
  await leg('worked the sensor screen, warning lamp, comms and seismic switch from the seat', { ok: fromSeat.every(Boolean) });
  const still = await rep(page);
  if (!still.sitting) console.log('  WARNING: no longer seated after the panel controls');
  const sticks = await reach('slave1-flight-sticks', 'cockpit-launch');
  let lift = await until(page, (r) => r.phase === 'lift', 8000);
  const clickLift = sticks && lift.phase === 'lift';
  console.log(`takeoff click ${clickLift ? 'started lift' : 'did not start lift before keyboard fallback'}`);
  await leg('take off starts with a click on the flight controls', { ok: clickLift });
  if (!clickLift) {
    await closePanel(page);
    await key(page, 'KeyT');
    lift = await until(page, (r) => r.phase === 'lift', 20000);
  }
  await leg('the ship lifts from its berth', { ok: lift.phase === 'lift' });
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  const swung = await page.evaluate(async () => (await import('/world/ships/slave1/flight.js')).SWUNG.k);
  console.log('swing at the jump', swung);
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('the swing upright, the jump, orbit', { ok: orbit.phase === 'orbit' && swung > 0.99 });
  await wait(2500);
  await closePanel(page);
  // Face the canopy's arch, a little over level so the console drops out of the foot of the
  // view, before the picture: what the pilot sees through it in orbit.
  await face(page, [-0.5, 9.0, 30], 0);
  await wait(900);
  await shot('slave1-4-orbit-canopy');
  const scope = await reach('slave1-scope', 'cockpit-scanner');
  await wait(1500);
  const out = await rep(page);
  console.log('scope view', out.view);
  await shot('slave1-5-scope-outside');
  if (out.view === 'outside') {
    await key(page, 'KeyV');
    await wait(1200);
  }
  await leg(`targeting scope looked outside and came back in (pointed: ${scope})`, { ok: scope && out.view === 'outside' && (await rep(page)).view === 'inside' });
  await closePanel(page);
  const nav = await reach('slave1-nav', 'cockpit-home');
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jump.phase);
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await wait(4000);
  const lying = await page.evaluate(async () => (await import('/world/ships/slave1/flight.js')).SWUNG.k);
  await leg(`home with the nav computer (pointed: ${nav}), docked, lying again (${lying})`, { ok: nav && docked.phase === 'docked' && lying < 0.01 });
  await closePanel(page);
  await key(page, 'Escape');
  await wait(900);
  const stood = await rep(page);
  await leg('stood up from the pilot\'s seat', { ok: !stood.sitting });
  await leg('to the head of the ladder', await route(page, [at(0, 3.3, DECK), at(0.35, 3.45, DECK)], { label: 'to ladder', tol: 0.3 }), 'cockpit');
  await face(page, [0.95, DECK + 0.4, 3.0], -0.3);
  await wait(400);
  const ladderDown = await reach('slave1-ladder-head', 'cockpit-ladder');
  const down = await until(page, (x) => x.zone === 'hold' && !x.going, 20000);
  await leg('down the ladder to the passage', { ok: ladderDown && down.zone === 'hold' && !down.timedOut }, 'hold');
  await leg('back through the passage and the doorway', await route(page, [at(0.2, 3.9, HOLD), at(0, 2.4, HOLD), at(0, 0.5, HOLD), at(0, -1.7, HOLD)], { label: 'hold back', tol: 0.3 }), 'ramp');
  await leg('down the ramp to the porch', await route(page, [at(0, -3.0), at(0, -5.5), at(0, -8.0)], { label: 'down', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the ramp', await walkTo(page, at(0, -11.5), { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['ramp', 'passage', 'hold', 'cockpit']);
};
