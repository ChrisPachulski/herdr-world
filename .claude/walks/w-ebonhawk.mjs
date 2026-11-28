// The Ebon Hawk, walked with held keys on a berth of its own: up the ramp under the starboard
// mandible, into the starboard arm, every area of the plan and back, each of its controls worked
// once (the ramp panel, both footlockers, the holo table, the treatment couch, the nav
// display, both front seats, the hyperdrive levers and the galaxy map console), take off and the
// jump from the levers, orbit, home from the galaxy map, and back out down the ramp.
//
// The berth is made in this page before it loads, as walk-with-berth.mjs makes it, so the walk
// runs as it stands: PORT=<port> UNCAP=1 node run.mjs "" w-ebonhawk.mjs <out>. If a bridge already
// berths the Ebon Hawk, that one is boarded instead.
import { rep, walkTo, route, until, key, legs, board } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'ebonhawk';

// The window over the view closes with Esc. rig/common.mjs's closePanel asks the panel for an
// offsetParent, which a fixed panel never has, so it never presses; this one asks only if it shows.
const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};
const WANT = ['ramp', 'hold', 'arms', 'storage', 'corridor', 'comms', 'cockpit', 'portdorm', 'stbddorm', 'medbay', 'aft', 'turret', 'cargo', 'garage', 'engine', 'garage-service', 'port-service'];

// The places on the plan, in the room's coordinates (plan.js LAYOUT).
const WELL = -5;                                    // the ramp's line
const ARM = -0.4;                                   // the passage's line across the ship
const FOOT = [WELL, 0, 4.3];                        // on the deck just short of the ramp's foot
const OUTSIDE = [WELL, 0, 5.0];                     // the porch past the foot


// A picture of everything in the zone that holds a named part: each thing's place, turn, scale,
// whether it shows, its colour and opacity, and each lamp's strength. Two pictures differ when a
// control has moved anything there.
async function snap(page, name) {
  return page.evaluate((n) => {
    const scene = window.herdrWorld.voyage.scene();
    let o = scene?.getObjectByName(n);
    if (!o) return null;
    while (o.parent && !o.userData.zone) o = o.parent;
    const out = [];
    const r = (v) => Math.round(v * 1000);
    o.traverse((c) => {
      out.push(c.visible ? 1 : 0, r(c.position.x), r(c.position.y), r(c.position.z), r(c.rotation.x), r(c.rotation.y), r(c.rotation.z), r(c.scale.x), r(c.scale.y), r(c.scale.z));
      if (c.isLight) out.push(r(c.intensity));
      const m = c.material;
      if (m && !Array.isArray(m)) out.push(m.color ? m.color.getHex() : 0, r(m.opacity ?? 1), m.map?.version ?? 0);
    });
    return out.join(',');
  }, name);
}

// Point at a named part as the owner does: face the middle of what is drawn of it, the head a little
// above it, and move the mouse onto it (clear of the crosshair, which takes the pointer's moves in a
// page that cannot lock it). Gives { at, screen, pointing }.
async function pointAt(page, name) {
  const spot = await page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene()?.getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    const v = o.getWorldPosition(o.position.clone());
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    o.traverse((c) => {
      if (!c.isMesh || !c.geometry) return;
      for (let s = c; s; s = s.parent) if (!s.visible) return;
      c.geometry.computeBoundingBox();
      const b = c.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const w = v.clone().set(x, y, z).applyMatrix4(c.matrixWorld);
        lo[0] = Math.min(lo[0], w.x); lo[1] = Math.min(lo[1], w.y); lo[2] = Math.min(lo[2], w.z);
        hi[0] = Math.max(hi[0], w.x); hi[1] = Math.max(hi[1], w.y); hi[2] = Math.max(hi[2], w.z);
      }
    });
    if (lo[0] < Infinity) v.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2);
    const f = voyage.drive().feet;
    f.yaw = Math.atan2(-(v.x - f.x), -(v.z - f.z));
    f.pitch = Math.atan2(v.y - (f.y + 1.7), Math.hypot(v.x - f.x, v.z - f.z)) + 0.06;
    return [v.x, v.y, v.z];
  }, name);
  if (!spot) return null;
  await page.waitForTimeout(250);
  const screen = await page.evaluate((at) => {
    const { camera } = window.herdrWorld;
    const v = camera.position.clone().set(...at).project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    const box = document.getElementById('view').getBoundingClientRect();
    return [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height];
  }, spot);
  if (screen) {
    await page.mouse.move(screen[0] - 30, screen[1] - 20);
    await page.mouse.move(screen[0], screen[1], { steps: 3 });
    await page.waitForTimeout(250);
  }
  const pointing = await page.evaluate(() => window.herdrWorld.voyage.report().cabin.pointing);
  return { at: spot.map((x) => +x.toFixed(2)), screen, pointing };
}

export default async (ctx) => {
  const { page, wait, shot } = ctx;
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  const told = await page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id);
    return { ship: s.id, key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, SHIP);
  console.log('berthed', JSON.stringify(told));

  const { leg, sum } = legs(page, SHIP);
  const worked = [];
  // Work a control as the owner does: point at its part from where the feet stand and click. It
  // counts when the part was pointed at and the zone round it changed (and `check` holds).
  const work = async (id, part, label, settle = 2600, check = null, still = false) => {
    const pointed = await pointAt(page, part);
    const before = await snap(page, part);
    const pointing = pointed?.pointing ?? null;
    if (pointing === id) await page.mouse.click(pointed.screen[0], pointed.screen[1]);
    await wait(settle);
    const after = await snap(page, part);
    const extra = check ? await check() : true;
    const ok = pointing === id && before !== null && (still ? !!check : before !== after) && !!extra;
    worked.push([id, ok]);
    console.log(`${ok ? 'WORKED' : 'NOT WORKED'}  ${id}  ${label}  ${JSON.stringify({ pointing, moved: before !== after, check: extra })}`);
    return ok;
  };
  const sit = async (id, part, label) => {
    const pointed = await pointAt(page, part);
    const pointing = pointed?.pointing ?? null;
    if (pointing === id) await page.mouse.click(pointed.screen[0], pointed.screen[1]);
    const sat = await until(page, (r) => r.sitting === id, 8000);
    const ok = pointing === id && sat.sitting === id;
    worked.push([id, ok]);
    console.log(`${ok ? 'WORKED' : 'NOT WORKED'}  ${id}  ${label}  ${JSON.stringify({ pointing, sitting: sat.sitting, feet: sat.feet })}`);
    return ok;
  };
  const stand = async () => {
    await closePanel(page);
    await key(page, 'Escape');
    const up = await until(page, (r) => !r.sitting, 5000);
    return { ok: !up.sitting };
  };
  const screen = () => page.evaluate(() => window.herdrWorld.voyage.drive().screen);


  // Aboard from the porch under the starboard mandible, up the ramp into the starboard arm.
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('boarded: the owner stands on the ramp, looking up it', { ok: true }, 'ramp');
  await leg('to the foot of the ramp', await walkTo(page, FOOT, { label: 'foot' }));
  const lowered = await until(page, (r) => r.ajar >= 1, 8000);
  await leg(`the ramp comes down as the owner walks up (ajar ${lowered.ajar})`, { ok: lowered.ajar >= 1 });
  await leg('up the ramp and through the doorway', await walkTo(page, [WELL, 0, 2.0], { label: 'up', where: 'room' }), 'ramp');
  await leg('up to the ramp\'s head', await walkTo(page, [WELL, 0, 0.8], { label: 'head', tol: 0.3 }), 'ramp');
  await leg('into the starboard arm', await walkTo(page, [WELL, 0, ARM], { label: 'arm', tol: 0.3 }), 'arms');

  // The ramp panel: up, then down again.
  await work('hold-ramp', 'ebonhawk-ramp-panel', 'raise the ramp', 600, async () => (await until(page, (r) => r.ajar <= 0, 12000)).ajar <= 0);
  await work('hold-ramp', 'ebonhawk-ramp-panel', 'lower it again', 600, async () => (await until(page, (r) => r.ajar >= 1, 12000)).ajar >= 1);

  const garageShortcut = [[WELL, 0, ARM], [WELL, 0, -1.44], [-5.08, 0, -1.87], [-5.26, 0, -2.50], [-5.23, 0, -3.01], [-4.91, 0, -3.58]];
  await leg('from the ramp junction into the service passage', await route(page, garageShortcut.slice(0, 3), { label: 'ramp shortcut', tol: 0.21 }), 'garage-service');
  await leg('from the service passage into the garage', await route(page, garageShortcut.slice(3), { label: 'garage shortcut', tol: 0.21 }), 'garage');
  await leg('back through the ramp shortcut', await route(page, garageShortcut.slice(1, -1).reverse(), { label: 'garage shortcut out', tol: 0.21 }), 'garage-service');
  await leg('back to the starboard arm', await walkTo(page, garageShortcut[0], { label: 'ramp shortcut out', tol: 0.22 }), 'arms');

  // The starboard dorm, its footlocker.
  await leg('along the starboard arm', await walkTo(page, [-7.2, 0, ARM], { label: 'sbd arm', tol: 0.35 }), 'arms');
  await leg('into the starboard dorm', await route(page, [[-7.2, 0, 0.9], [-7.0, 0, 2.2]], { label: 'stbddorm', tol: 0.35 }), 'stbddorm');
  await leg('to the footlocker', await walkTo(page, [-6.85, 0, 3.5], { label: 'sbd locker', tol: 0.3 }), 'stbddorm');
  await work('quarters-footlocker-stbd', 'ebonhawk-footlocker-stbd', 'open the starboard footlocker', 1800);
  await leg('out of the starboard dorm', await route(page, [[-7.0, 0, 2.2], [-7.2, 0, 0.9], [-6.0, 0, ARM]], { label: 'sbd out', tol: 0.35 }), 'arms');

  // The storage compartment, off the hold.
  await leg('into the hold', await route(page, [[-3.3, 0, ARM], [-2.2, 0, 0.2]], { label: 'hold in', tol: 0.35 }), 'hold');
  await leg('into the storage compartment', await route(page, [[-1.9, 0, 1.08], [-2.36, 0, 1.45], [-3.3, 0, 2.0]], { label: 'storage', tol: 0.3 }), 'storage');
  await leg('out of the storage compartment', await route(page, [[-2.36, 0, 1.45], [-1.9, 0, 1.08], [-2.0, 0, 0.5]], { label: 'storage out', tol: 0.35 }), 'hold');

  // The holo table.
  await leg('to the holo table', await walkTo(page, [0, 0, 1.5], { label: 'holo', tol: 0.35 }), 'hold');
  await work('hold-holo', 'ebonhawk-holo', 'the holo table blooms into the space\'s system', 3000, async () => (await screen()) === 'sessions');
  await closePanel(page);

  // The port dorm, its footlocker.
  await leg('across the hold to the port arm', await route(page, [[1.8, 0, 0.0], [3.3, 0, ARM], [6.0, 0, ARM]], { label: 'port arm', tol: 0.35 }), 'arms');
  await leg('to the port dorm door', await walkTo(page, [7.2, 0, ARM], { label: 'port arm 2', tol: 0.35 }), 'arms');
  await leg('into the port dorm', await route(page, [[7.2, 0, 0.9], [7.0, 0, 2.2]], { label: 'portdorm', tol: 0.35 }), 'portdorm');
  await leg('to the footlocker', await walkTo(page, [6.85, 0, 3.5], { label: 'port locker', tol: 0.3 }), 'portdorm');
  await work('quarters-footlocker-port', 'ebonhawk-footlocker-port', 'open the port footlocker', 1800);
  await leg('out of the port dorm', await route(page, [[7.0, 0, 2.2], [7.2, 0, 0.9], [6.0, 0, ARM]], { label: 'port out', tol: 0.35 }), 'arms');

  const portShortcut = [[5.8, 0, ARM], [5.8, 0, -1.4], [5.7, 0, -2.7], [4.9, 0, -4.2], [3.7, 0, -5.75], [2.65, 0, -6.21], [2, 0, -6.5], [1.34, 0, -6.5], [0.55, 0, -6.5]];
  await leg('under the port arm and past the cargo branch', await route(page, portShortcut.slice(0, 6), { label: 'port shortcut', tol: 0.23 }), 'port-service');
  await leg('from the port bypass to the aft spine', await route(page, portShortcut.slice(6), { label: 'port shortcut aft', tol: 0.23 }), 'aft');
  await leg('back through the port bypass', await route(page, portShortcut.slice(1, -1).reverse(), { label: 'port shortcut back', tol: 0.23 }), 'port-service');
  await leg('back to the port arm', await walkTo(page, portShortcut[0], { label: 'port shortcut out', tol: 0.23 }), 'arms');

  // Aft: the corridor, the turret ladder, the engine room, the med bay, cargo and garage.
  await leg('back into the hold', await route(page, [[3.3, 0, ARM], [2.58, 0, -1.34], [1.94, 0, -2.34], [0.94, 0, -2.98], [0, 0, -3.2]], { label: 'hold aft', tol: 0.35 }), 'hold');
  await leg('into the aft corridor', await route(page, [[0, 0, -4.2], [0, 0, -5.0]], { label: 'aft', tol: 0.3 }), 'aft');
  await leg('to the foot of the turret ladder', await walkTo(page, [-0.2, 0, -5.45], { label: 'ladder foot', tol: 0.3 }), 'aft');
  const climb = async (label, id, part, zone) => {
    const pointed = await pointAt(page, part);
    const pointing = pointed?.pointing ?? null;
    if (pointing === id) await page.mouse.click(pointed.screen[0], pointed.screen[1]);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    worked.push([id, pointing === id && r.zone === zone]);
    console.log(`${pointing === id && r.zone === zone ? 'WORKED' : 'NOT WORKED'}  ${id}  ${label}  ${JSON.stringify({ pointing, zone: r.zone })}`);
    return leg(label, { ok: pointing === id && r.zone === zone }, zone);
  };
  await climb('climb to the gun turret', 'aft-ladder-up', 'aft-ladder-up', 'turret');
  await wait(600);
  await shot('ebonhawk-turret');
  await sit('aft-gunner', 'aft-gunner-seat', 'sit in the gunner\'s seat');
  await wait(500);
  await leg('up from the gunner\'s seat', await stand(), 'turret');
  await climb('climb down to the aft corridor', 'aft-ladder-down', 'aft-ladder-down', 'aft');
  await leg('to the med bay door', await walkTo(page, [0, 0, -4.6], { label: 'medbay door', tol: 0.3 }), 'aft');
  await leg('into the med bay', await route(page, [[1.0, 0, -4.6], [1.7, 0, -4.2]], { label: 'medbay', tol: 0.3 }), 'medbay');
  await leg('to the kolto tank', await walkTo(page, [2.1, 0, -4.3], { label: 'kolto', tol: 0.3 }), 'medbay');
  await work('medbay-kolto', 'ebonhawk-kolto', 'bring the kolto tank up', 3200);
  await leg('out of the med bay', await route(page, [[1.0, 0, -4.6], [0, 0, -4.6]], { label: 'medbay out', tol: 0.35 }), 'aft');
  await leg('into the cargo hold', await route(page, [[0, 0, -6.5], [2.0, 0, -6.5], [3.8, 0, -6.6], [4.7, 0, -6.7], [5.5, 0, -6.13]], { label: 'cargo', tol: 0.35 }), 'cargo');
  await leg('out of the cargo hold', await route(page, [[4.7, 0, -6.7], [3.8, 0, -6.6], [2.0, 0, -6.5], [0, 0, -6.5]], { label: 'cargo out', tol: 0.35 }), 'aft');
  await leg('into the garage', await route(page, [[0, 0, -4.5], [-2.0, 0, -4.2], [-4.2, 0, -4.4], [-5.2, 0, -5.0]], { label: 'garage', tol: 0.35 }), 'garage');
  await leg('out of the garage', await route(page, [[-4.2, 0, -4.4], [-2.0, 0, -4.2], [0, 0, -4.2]], { label: 'garage out', tol: 0.35 }), 'aft');
  await leg('into the engine room', await route(page, [[0, 0, -6.5], [0, 0, -8.2], [0, 0, -9.0]], { label: 'engine', tol: 0.3 }), 'engine');
  await work('engine-hyperdrive', 'aft-hyperdrive', 'spool up the hyperdrive', 3000);
  await leg('back up the aft corridor', await route(page, [[0, 0, -8.2], [0, 0, -6.5], [0, 0, -4.2], [0, 0, -3.2], [0.94, 0, -2.98], [1.94, 0, -2.34], [2.58, 0, -1.34], [2.6, 0, -0.1]], { label: 'engine out', tol: 0.35 }), 'hold');

  // Forward: the corridor, the communications room, the cockpit.
  await leg('to the forward corridor door', await route(page, [[2.0, 0, 0.1], [1.4, 0, 1.4], [1.0, 0, 2.2]], { label: 'hold fwd', tol: 0.35 }), 'hold');
  await leg('up the forward corridor', await route(page, [[1.0, 0, 3.4], [0.9, 0, 4.4]], { label: 'corridor', tol: 0.3 }), 'corridor');
  await leg('into the communications room', await route(page, [[-0.2, 0, 4.4], [-1.2, 0, 4.6]], { label: 'comms', tol: 0.3 }), 'comms');
  await leg('out of the communications room', await route(page, [[-0.2, 0, 4.4], [0.9, 0, 4.4]], { label: 'comms out', tol: 0.3 }), 'corridor');
  await leg('on up the corridor', await route(page, [[1.0, 0, 5.2], [0.2, 0, 6.2], [0, 0, 6.8]], { label: 'corridor 2', tol: 0.3 }), 'corridor');
  await leg('into the cockpit', await route(page, [[0, 0, 7.6], [0.6, 0, 8.2]], { label: 'cockpit', tol: 0.3 }), 'cockpit');
  await leg('to the galaxy map', await walkTo(page, [1.2, 0, 8.0], { label: 'navmap look', tol: 0.25 }), 'cockpit');
  await leg('between the seats', await walkTo(page, [0, 0, 9.0], { label: 'seats', tol: 0.25 }), 'cockpit');
  await work('cockpit-display', 'ebonhawk-display', 'the nav display lists every session', 1500, async () => (await screen()) === 'sessions', true);
  await closePanel(page);
  for (const d of ['taris', 'dantooine', 'tatooine', 'kashyyyk', 'manaan', 'korriban']) {
    await work(`cockpit-destination-${d}`, `ebonhawk-destination-${d}`, `view ${d} on the galaxy map`, 500, async () => true, true);
  }
  await closePanel(page);
  await leg('to the co-pilot\'s seat', await walkTo(page, [-1.05, 0, 9.15], { label: 'copilot', tol: 0.25 }), 'cockpit');
  await sit('cockpit-copilot', 'ebonhawk-seat-copilot', 'sit in the co-pilot\'s seat');
  await wait(800);
  await leg('up from the co-pilot\'s seat', await stand());
  await leg('to the pilot\'s seat', await walkTo(page, [1.05, 0, 9.15], { label: 'pilot', tol: 0.25 }), 'cockpit');
  await sit('cockpit-pilot', 'ebonhawk-seat-pilot', 'sit at the helm');
  await wait(1500);
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await closePanel(page);
  await wait(600);
  await shot('ebonhawk-1-helm');

  // Take off and the jump from the hyperdrive levers, worked from the pilot's seat (the pedestal
  // stands between the standing owner and them); the flight; orbit.
  await work('cockpit-hyperdrive', 'ebonhawk-levers', 'the hyperdrive levers from the seat: take off', 800, async () => ['lift', 'jump', 'drop', 'orbit'].includes((await rep(page)).phase));
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await closePanel(page);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
  await shot('ebonhawk-2-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off from the levers, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('ebonhawk-3-orbit');

  // Home from the galaxy map console.
  await leg('up from the helm in orbit', await stand());
  await leg('to the galaxy map console', await walkTo(page, [1.2, 0, 8.0], { label: 'navmap', tol: 0.25 }), 'cockpit');
  await work('cockpit-navmap', 'ebonhawk-navmap', 'the galaxy map plots the course home', 1200, async () => ['lift', 'jump', 'drop', 'land', 'docked'].includes((await rep(page)).phase));
  const homeJump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', homeJump.phase);
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home, docked on the berth', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);

  // Back out: down the corridor, through the hold, down the ramp and off it.
  await leg('out of the cockpit and down the corridor', await route(page, [[0, 0, 7.6], [0, 0, 6.6], [1.0, 0, 5.2], [1.0, 0, 3.4]], { label: 'out', tol: 0.3 }), 'corridor');
  await leg('through the hold to the starboard arm', await route(page, [[1.0, 0, 2.2], [-0.8, 0, 1.6], [-2.2, 0, 0.6], [-3.3, 0, ARM], [WELL, 0, ARM]], { label: 'to arm', tol: 0.35 }), 'arms');
  await leg('down the ramp', await route(page, [[WELL, 0, 0.8], [WELL, 0, 1.8]], { label: 'down', tol: 0.4 }), 'ramp');
  await leg('out onto the porch', await walkTo(page, OUTSIDE, { label: 'out', where: 'porch' }), 'porch');
  await leg('off the ramp', await walkTo(page, [WELL, 0, 6.4], { label: 'off', tol: 0.35 }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  const bad = worked.filter(([, ok]) => !ok).map(([id]) => id);
  const kinds = new Set(worked.filter(([, ok]) => ok).map(([id]) => id));
  console.log(`CONTROLS WORKED: ${kinds.size} of 20${bad.length ? `; NOT WORKED: ${bad.join(', ')}` : ''}`);
  if (bad.length) await leg(`controls not worked: ${bad.join(', ')}`, { ok: false });
  sum(WANT);
};
