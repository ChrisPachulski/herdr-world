// Anvil, the dropship, walked in as it boards now: boarding sets the owner down just inside the
// sill (cabin.js), the ramp shut; F lowers it (the upper door lifting, the ramp coming down onto
// the deck), down its treads onto the porch aft of the tail and back up them over the sill into the
// troop bay, to the crew door forward on the starboard flank and the jump door aft on the
// port flank, forward between the jump seats, up the open stair through the hatch onto the flight
// deck, into the pilot's seat (the left-hand one, to port). From the seat: T takes off, the lift,
// the boost, orbit, the home key, docked; stand up, back down the stair, the length of the bay and
// down the ramp to the porch. Each leg is REACHED when the feet stand in its area of the plan.
//
//   cd <dir>/rig && BERTH=anvil PORT=<port> UNCAP=1 node run.mjs "" w-anvil.mjs <outdir>
//
// BERTH=anvil berths an Anvil in this page only when no bridge berths one (walk-with-berth.mjs).
// docked() below is kept for p-anvil.mjs, which berths the ship itself.
import { rep, walkTo, route, until, key, legs, fps, board, closePanel, face, aim } from './common.mjs';

const SHIP = 'anvil';
const SILL = -5.2;                                                 // plan.js SILL_Z: the ramp's hinge, the room's doorway
const STAIR = [2.0, 3.6];                                          // plan.js LAYOUT.stair: its foot, and the hatch at its head

const ajar = async (page) => (await rep(page)).ajar ?? 0;

// Every control is aimed at, pointed at from where the feet stand (the pointing must be the control)
// and worked; a seat is stood up from again.
async function touch(page, wait, leg, press, point, id, part, { seat = false, from = null, tol = 0.2 } = {}) {
  if (from) await (Array.isArray(from[0]) ? route(page, from, { label: `to ${id}`, tol }) : walkTo(page, from, { label: `to ${id}`, tol }));
  await aim(page, part);
  await wait(250);
  const got = await point(part);
  const pointing = got?.pointing ?? null;
  const done = await press(id);
  await wait(seat ? 1500 : 700);
  const sat = (await rep(page)).sitting;
  if (seat && sat) {
    await closePanel(page);
    await key(page, 'Escape');
    await wait(700);
  }
  await leg(`control ${id} (pointing ${JSON.stringify(pointing)})`, { ok: !!done && pointing === id && (!seat || !!sat) });
}

// Seated, the head turns only by dragging the mouse (cabin.js), so it is dragged a little at a time
// until the named part sits near the middle of the picture; no click is made. Gives the part's
// place on screen (null when it never came into view) and the whole drag, to turn back by.
const drag = (page, [mx, my]) => page.evaluate(([x, y]) => {
  const canvas = window.herdrWorld.renderer.domElement;
  canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
  for (let k = 0; k < 4; k += 1) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: x / 4, movementY: y / 4 }));
  window.dispatchEvent(new MouseEvent('mouseup'));
}, [mx, my]);
async function headTo(page, wait, part) {
  const moved = [0, 0];
  for (let i = 0; i < 16; i += 1) {
    const ndc = await page.evaluate((n) => {
      const { voyage, scene, camera } = window.herdrWorld;
      const o = (voyage.scene() ?? scene).getObjectByName(n);
      if (!o) return null;
      o.updateWorldMatrix(true, true);
      const v = o.getWorldPosition(o.position.clone()).project(camera);
      return [v.x, v.y, v.z];
    }, part);
    if (!ndc) return { ndc: null, moved };
    const behind = ndc[2] > 1;
    if (!behind && Math.abs(ndc[0]) < 0.15 && Math.abs(ndc[1]) < 0.15) return { ndc, moved };
    const [dx, dy] = behind ? [-120, 0] : [Math.max(-160, Math.min(160, ndc[0] * 260)), Math.max(-160, Math.min(160, -ndc[1] * 200))];
    await drag(page, [dx, dy]);
    moved[0] += dx;
    moved[1] += dy;
    await wait(250);
  }
  return { ndc: null, moved };
}

// Whether the session window (#panel) is up over the view.
const windowUp = (page) => page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });

// Short steps onto a spot too small to stop on from a walk: at 5.5 m/s the feet cover a quarter
// metre in the time a held W takes to come up, so a walk stops past a small area, or turns back
// toward its waypoint and walks out of it. Each step holds W for most of the way left, timed in the
// page by frames, toward the spot, until the feet are within `tol` of it.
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

// What page element is at a point of the screen: the canvas when nothing covers the view there.
const under = (page, at) => (at ? page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e ? `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ''}` : null; }, at) : null);

// An Anvil berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the seat's Take off has somewhere to
// fly. An Anvil some bridge berths elsewhere is taken off its berth in this page only: the one the
// bridges pair may hold a space with no session. Nothing is written to the bridge or its keep.
export async function docked(page) {
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local');
      if (!bay) return;
      for (const m of state.machines) for (const w of m.workspaces) if (w.ship === cfg.ship && w.id !== `local${cfg.ship}`) { w.ship = null; w.slot = null; }
      if (bay.workspaces.some((w) => w.id === `local${cfg.ship}`)) return;
      const live = bay.workspaces.filter((w) => w.agents.length);
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from) ?? live[0] ?? null;
      const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
      const partner = (s) => (bay.slot === 'hub' ? -1 : s < 4 ? s + 4 : s - 4);
      const free = [...Array(bay.berths).keys()].filter((s) => !used.has(s));
      const at = free.find((s) => !used.has(partner(s))) ?? free[0];
      if (at === undefined) return;
      bay.workspaces.push({
        id: `local${cfg.ship}`, label: `${cfg.ship} (this page)`, shells: 0, latest: lender?.latest ?? null,
        agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship: cfg.ship, slot: at,
        system: lender?.system ?? `${cfg.ship} trial`, custom: lender?.custom ?? null,
      });
    };
    let world;
    Object.defineProperty(window, 'herdrWorld', {
      configurable: true,
      get: () => world,
      set(value) {
        world = value;
        const update = value.fleet.update;
        value.fleet.update = (state) => {
          add(state);
          return update.call(value.fleet, state);
        };
      },
    });
  }, { ship: SHIP, from: process.env.BERTH_FROM || '' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
    return { key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, SHIP);
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await face(page, [0, 1.6, -9.0], 0.02);
  await wait(900);
  await shot('anvil-1-sill-shut');
  // F lowers the ramp once the porch has settled; pressed again if the first press came too soon.
  for (let k = 0; k < 3 && (await ajar(page)) < 0.01; k += 1) {
    await wait(1500);
    await key(page, 'KeyF');
    for (let i = 0; i < 160 && (await ajar(page)) < 0.99; i += 1) await wait(250);
  }
  for (let i = 0; i < 160 && (await ajar(page)) < 0.99; i += 1) await wait(250);
  await leg(`the ramp lowered with F (ajar ${(await ajar(page)).toFixed(2)})`, { ok: (await ajar(page)) >= 0.99 });
  // Boarding leaves the feet just inside the sill, so out down the lowered tread to the deck at its
  // foot first: the porch begins at the sill, so the feet are walked on to the deck itself.
  const out = await walkTo(page, [0, 0, -8.6], { label: 'out', tol: 0.3 });
  const porch = await rep(page);
  await leg(`porch (the way in), down the ramp to the deck at its foot (feet ${JSON.stringify(porch.feet)})`, { ...out, ok: !!out.ok && porch.where === 'porch' && porch.feet[2] < -8.0 && porch.feet[1] < 0.1 }, 'porch');
  await face(page, [0, 1.6, -2.0], 0.02);
  await wait(600);
  await shot('anvil-2-porch-open');
  await fps(page, 'Anvil: the porch, ramp down');
  // Up the tread to just short of the sill, then in short steps over it to stop inside the ramp's
  // area, which runs only 0.6 m in from the hinge.
  const tread = await walkTo(page, [0, 0, SILL - 0.6], { label: 'up', tol: 0.3 });
  const over = tread.ok ? await nudge(page, [0, 0, SILL + 0.3], { tol: 0.12, label: 'over the sill' }) : tread;
  await leg('up the ramp over the sill', over, 'ramp');
  await touch(page, wait, leg, press, point, 'ramp-jumplamps', 'anvil-ramp-jumplamps');
  await touch(page, wait, leg, press, point, 'ramp-jumplamps', 'anvil-ramp-jumplamps');
  await touch(page, wait, leg, press, point, 'ramp-chief-seat', 'anvil-ramp-chief-seat', { seat: true });
  // The chief's lever raises the ramp and lowers it again; the walk goes on over the lowered ramp.
  await touch(page, wait, leg, press, point, 'ramp-lever', 'anvil-ramp-lever', { from: [-0.6, 0, -3.5] });
  for (let i = 0; i < 160 && (await ajar(page)) > 0.01; i += 1) await wait(250);
  await leg(`the ramp raised by the chief's lever (ajar ${(await ajar(page)).toFixed(2)})`, { ok: (await ajar(page)) < 0.01 });
  await press('ramp-lever');
  for (let i = 0; i < 160 && (await ajar(page)) < 0.99; i += 1) await wait(250);
  await leg(`the ramp lowered by the chief's lever (ajar ${(await ajar(page)).toFixed(2)})`, { ok: (await ajar(page)) >= 0.99 });
  await leg('into the troop bay', await walkTo(page, [0, 0, -3.0], { label: 'bay' }), 'bay');
  await face(page, [0, 1.4, 3.0], -0.02);
  await wait(700);
  await shot('anvil-3-bay-forward');
  await fps(page, 'Anvil: troop bay, looking forward (largest room)');
  for (const [id, part, seat, from] of [
    ['bay-seat', 'anvil-bay-seat-port', true, [0.4, 0, 0.6]],
    ['bay-seat-starboard', 'anvil-bay-seat-starboard', true, [-0.5, 0, -1.75]],
    ['bay-fold', 'anvil-bay-fold', false, [0.4, 0, 1.6]],
    ['bay-hoist', 'anvil-bay-hoist', false, [0.2, 0, -3.0]],
    ['bay-lockers', 'anvil-bay-lockers', false, [0.9, 0, 2.2]],
    ['bay-lamps', 'anvil-bay-lamps', false, [[0.3, 0, 1.6], [-0.9, 0, 1.6], [-0.9, 0, 2.2]]],  // round the foot of the stair, not over it
    ['bay-bulkhead-seat', 'anvil-bay-bulkhead-seat', true, [-0.8, 0, 1.4]],
  ]) {
    await touch(page, wait, leg, press, point, id, part, { seat, from });
  }
  await leg('to the jump door', await route(page, [[0, 0, -3.6], [0.9, 0, -4.15], [1.38, 0, -4.15]], { label: 'jump', tol: 0.1 }), 'jumpdoor');
  await touch(page, wait, leg, press, point, 'bay-jumpdoor', 'anvil-bay-jumpdoor');
  // The crew door's area is 0.2 m deep against the wall, so the last steps into it are short ones.
  const aisle = await route(page, [[0.6, 0, -3.6], [0, 0, 0.95]], { label: 'crew', tol: 0.3 });
  await leg('forward between the seats to the crew door', aisle.ok ? await nudge(page, [-1.38, 0, 0.95], { label: 'crew door' }) : aisle, 'crewdoor');
  await touch(page, wait, leg, press, point, 'bay-crewdoor', 'anvil-bay-crewdoor');
  await face(page, [0, 1.2, SILL], -0.05);
  await wait(700);
  await shot('anvil-4-bay-aft');
  await leg('to the foot of the stair', await route(page, [[-0.6, 0, 1.2], [0, 0, STAIR[0] - 0.4]], { label: 'stair foot', tol: 0.25 }), 'bay');
  await leg('up the stair', await walkTo(page, [0, 0, STAIR[0] + 1.0], { label: 'stair', tol: 0.25 }), 'stair');
  await leg('through the hatch onto the flight deck', await walkTo(page, [0, 0, STAIR[1] + 0.35], { label: 'hatch', tol: 0.25 }), 'deck');
  await face(page, [0, 2.0, 8.0], -0.1);
  await wait(700);
  await shot('anvil-5-flight-deck');
  await fps(page, 'Anvil: flight deck');
  for (const [id, part] of [['deck-sessions', 'anvil-centre-display'], ['deck-overhead', 'anvil-overhead-reach'], ['deck-pedestal', 'anvil-pedestal']]) {
    await touch(page, wait, leg, press, point, id, part);
  }
  await touch(page, wait, leg, press, point, 'deck-rampswitch', 'anvil-ramp-switch-reach');
  await touch(page, wait, leg, press, point, 'deck-copilot', 'anvil-copilot-seat', { seat: true });
  await closePanel(page);
  await aim(page, 'anvil-pilot-seat');
  await wait(250);
  const pointing = await point('anvil-pilot-seat');
  console.log('pointing at the pilot seat:', JSON.stringify(pointing));
  await press('deck-pilot');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting}; pointing at the seat was ${pointing?.pointing})`, { ok: !!seated.sitting && pointing?.pointing === 'deck-pilot' });
  // Sitting at the helm opens the latest session's window over the whole view (voyage.js onSit);
  // the owner puts it away with Esc (hud.js), which leaves them seated, before looking down.
  // It opens once the seat's session is fetched, so it is waited for a moment first.
  let was = false;
  for (let i = 0; i < 12 && !(was = await windowUp(page)); i += 1) await wait(250);
  await closePanel(page);
  console.log('helm window put away:', JSON.stringify({ was, down: !(await windowUp(page)), sitting: (await rep(page)).sitting }));
  await wait(900);
  // Seated, the head is turned by dragging the mouse (cabin.js): tipped down onto the stick and the
  // thrust lever beside the seat, with no click, so nothing under the cursor is worked.
  await page.evaluate((dy) => {
    const canvas = window.herdrWorld.renderer.domElement;
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    for (let i = 0; i < 10; i += 1) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementY: dy / 10 }));
    window.dispatchEvent(new MouseEvent('mouseup'));
  }, 300);
  await wait(400);
  await shot('anvil-6a-helm-looking-down');
  const gripped = await point('anvil-stick-reach');
  console.log('pointing at the stick from the seat:', JSON.stringify(gripped), 'under the pointer:', await under(page, gripped?.screen));
  await leg(`the stick pointed at and worked from the seat (pointing ${gripped?.pointing})`, { ok: gripped?.pointing === 'deck-stick' && !!(await press('deck-stick')) });
  // The thrust lever stands outboard of the pilot's left hand: the head turns down and to port to it.
  const turned = await headTo(page, wait, 'anvil-thrust-reach');
  console.log('head turned to the thrust lever:', JSON.stringify(turned));
  await shot('anvil-6b-helm-thrust-lever');
  const lever = await point('anvil-thrust-reach');
  console.log('pointing at the thrust lever from the seat:', JSON.stringify(lever), 'under the pointer:', await under(page, lever?.screen));
  await leg(`the thrust lever pointed at from the seat (pointing ${lever?.pointing})`, { ok: lever?.pointing === 'deck-takeoff' });
  await drag(page, [-turned.moved[0], -turned.moved[1]]);
  await page.evaluate(() => {
    const canvas = window.herdrWorld.renderer.domElement;
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    for (let i = 0; i < 10; i += 1) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementY: -30 }));
    window.dispatchEvent(new MouseEvent('mouseup'));
  });
  await face(page, [0, 2.0, 8.0], -0.1);
  await wait(500);
  await shot('anvil-6-helm-seated');
  await fps(page, 'Anvil: seated at the helm');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(2000);
  await shot('anvil-7-boost');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with T, the boost, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('anvil-8-orbit');
  await press('deck-home');
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg("home with the flight deck's home key, docked", { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(800);
  const stood = await rep(page);
  await leg('stood up', { ok: !stood.sitting });
  await leg('back down the stair', await route(page, [[0, 0, STAIR[1] + 0.2], [0, 0, STAIR[0] - 0.4]], { label: 'down', tol: 0.3 }), 'bay');
  await leg('aft the length of the bay', await walkTo(page, [0, 0, SILL + 0.6], { label: 'aft', tol: 0.3 }), 'bay');
  const down = await walkTo(page, [0, 0, -8.6], { label: 'down ramp', tol: 0.3 });
  const foot = await rep(page);
  await leg(`down the ramp to the deck at its foot (feet ${JSON.stringify(foot.feet)})`, { ...down, ok: !!down?.ok && foot.where === 'porch' && foot.feet[2] < -8.0 && foot.feet[1] < 0.1 }, 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['ramp', 'bay', 'jumpdoor', 'crewdoor', 'stair', 'deck']);
};
