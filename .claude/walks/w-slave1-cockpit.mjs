// Slave I's cockpit, walked: boarded, the cockpit entered from the hatch, the pilot's seat sat in, every
// control at the panel worked from the seat by pointing at it, take off with the flight controls (the
// swing to upright, the jump, orbit), the scope's look outside, home with the nav computer, then stood up
// and down the ladder. Cockpit areas and the helm seat are plan.js's.
import { rep, walkTo, route, until, key, legs, fps, board, face } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const HOLD = 1.5;
const DECK = 4.5;
const at = (x, z, y = 0) => [x, y, z];
const LADDER_FOOT = at(-0.8, 2.2, HOLD);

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

export default async ({ page, wait, shot, press, point }) => {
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
  const worked = async (label, id) => {
    const ok = await press(id);
    await wait(900);
    return leg(label, { ok: !!ok });
  };

  console.log('board', JSON.stringify(await board(page, wait, 'slave1')));
  await page.evaluate(() => window.herdrWorld.voyage.goTo('cockpit'));
  await leg('into the cockpit', await until(page, (r) => r.zone === 'cockpit', 20000).then((r) => ({ ok: r.zone === 'cockpit' })), 'cockpit');
  await wait(1200);
  await shot('slave1-c1-cockpit-hatch');
  await leg('to behind the pilot seat', await route(page, [at(-0.2, 3.7, DECK), at(-0.5, 3.75, DECK)], { label: 'to seat', tol: 0.3 }), 'cockpit');
  await face(page, [-0.5, DECK + 0.9, 4.6], -0.1);
  await wait(400);
  const pilotSeat = await reach('slave1-pilot-seat', 'cockpit-seat');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat in the pilot's seat (${seated.sitting})`, { ok: pilotSeat && !!seated.sitting });
  await closePanel(page);
  await wait(900);
  await shot('slave1-c2-helm-seated');
  await fps(page, 'Slave I: seated at the helm');
  const fromSeat = [];
  for (const [part, id] of [['slave1-sensor-screen', 'cockpit-sessions'], ['slave1-alarm', 'cockpit-alarm'], ['slave1-comms', 'cockpit-reply'], ['slave1-seismic', 'cockpit-seismic'], ['slave1-seismic', 'cockpit-seismic']]) {
    fromSeat.push(await reach(part, id));
    await closePanel(page);
    await page.evaluate(() => document.activeElement?.blur?.());
    await wait(400);
  }
  await leg('worked the sensor screen, warning lamp, comms and seismic switch from the seat', { ok: fromSeat.every(Boolean) });
  const sticks = await reach('slave1-flight-sticks', 'cockpit-launch');
  let lift = await until(page, (r) => r.phase === 'lift', 8000);
  if (lift.phase !== 'lift') {
    await closePanel(page);
    await key(page, 'KeyT');
    lift = await until(page, (r) => r.phase === 'lift', 20000);
  }
  await leg(`take off with the flight controls (pointed: ${sticks})`, { ok: sticks && lift.phase === 'lift' });
  await wait(6000);
  await closePanel(page);
  await shot('slave1-c3-lifting');
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  const swung = await page.evaluate(async () => (await import('/world/ships/slave1/flight.js')).SWUNG.k);
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('the swing upright, the jump, orbit', { ok: orbit.phase === 'orbit' && swung > 0.99 });
  await wait(2500);
  await closePanel(page);
  await shot('slave1-c4-orbit-canopy');
  const nav = await reach('slave1-nav', 'cockpit-home');
  await until(page, (r) => r.phase === 'jump', 60000);
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await wait(4000);
  await leg(`home with the nav computer (pointed: ${nav}), docked`, { ok: nav && docked.phase === 'docked' });
  await closePanel(page);
  await key(page, 'Escape');
  await wait(900);
  await leg('stood up from the pilot\'s seat', { ok: !(await rep(page)).sitting });
  await face(page, [1.0, DECK + 0.3, 3.25], -0.6);
  await wait(400);
  const ladderDown = await reach('slave1-ladder-head', 'cockpit-ladder');
  const down = await until(page, (x) => x.zone === 'hold' && !x.going, 20000);
  await leg('down the ladder to the hold', { ok: ladderDown && down.zone === 'hold' && !down.timedOut });
  sum(['cockpit']);
};
