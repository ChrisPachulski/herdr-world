// Serenity on her branch, walked with held keys: out of the porch and up the cargo ramp into the
// bay, the ramp's panel worked (up and down again), the hoop shot from its spot, aft through the
// small oval door to the common area, into the infirmary (bed, cabinets, monitor), the dorms hall
// and the open dorm, up the steep port stair to the aft hall and through the oval door into the
// engine room (the lever, the core, the hammock), back and up the galley stair into the galley
// (supper), up the five steps into the foredeck hall, the crew's hatches, down the captain's
// ladder to his bunk and up again, up the three steps onto the bridge, the co-pilot's seat tried,
// the pilot's seat taken, the throttle to take her up and the full burn, orbit, the nav to plot
// home, docked; stood up and walked back out: the hall, the galley, the galley stair, the aft hall,
// the aft catwalk, round both catwalks, down the starboard stair, across the bay and down the ramp.
// Ladders are worked by their controls (act 'go', a climb), as the owner works them; the controls
// on the console are pointed at from the pilot's seat, as the owner must.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-serenity.mjs <out>
//
// If no bridge berths a Serenity, one is berthed in this page only (walk-with-berth.mjs) first.
// Outside, the feet are in the hull's metres (+z the nose, port +x); aboard, in the room's
// (serenity/plan.js: the bay's floor y = 0, the middle of the cargo door's sill the origin).
import { rep, walkTo, route, until, key, legs, fps, board, closePanel, face } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

// Put away a session's window a seat or a control opened. Esc backs out of it without leaving the
// ship, and is pressed only while one is open, since Esc with nothing open stands the owner up.
// Nothing typed is ever sent.
export async function shut(page) {
  await closePanel(page);
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
    if (!open) return;
    await page.evaluate(() => document.activeElement?.blur?.());
    await key(page, 'Escape');
    await page.waitForTimeout(300);
  }
}

const SHIP = 'serenity';
const UP = 4.2;                                      // the upper deck: catwalks, aft hall, engine room
const GALLEY = 7.0;                                  // the galley, over the cargo bay
const HALL = 8.0;                                    // the foredeck hall, five steps up from the galley
const BRIDGE = 8.45;                                 // the bridge, three steps up from the hall
const BUNK = 5.5;                                    // the captain's bunk
const RAMP_FOOT = [0, 0, 7.4];                      // hull: just off the ramp's lip
const RAMP_UP = [[0, 0, 5.2], [0, 0, 3.6]];         // hull: up the tread to the sill
const INTO_BAY = [[0, 0, -0.6], [0, 0, -2.2]];      // room: through the inner doors
// The way out is aimed 0.6 m past the sill, so the 0.3 m about the mark lies wholly past the doorway
// and the walk ends where the feet cross onto the ramp. At 0.2 m the last 0.1 m inside the bay was
// already within reach of the mark, and feet read there ended the leg still in the bay.
const OUT_BAY = [[0, 0, -1.0], [0, 0, 0.6]];        // room: to the sill, the porch past it
const DOWN_RAMP = [[0, 0, 3.4], [0, 0, 5.2], [0, 0, 7.4], [0, 0, 8.6]];

// Serenity docked on this page: the bridge's, or one berthed in this page only.
export async function docked(page) {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const has = () => page.evaluate((id) => window.herdrWorld.sorties.list().some((s) => s.id === id && s.state === 'docked'), SHIP);
  if (await has()) return 'bridge';
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  return 'page';
}

export default async ({ page, wait, shot, press }) => {
  const { leg, sum } = legs(page, SHIP);
  const climb = async (label, id, zone) => {
    await press(id);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    return leg(label, { ok: r.zone === zone && !r.timedOut });
  };
  const sit = async (label, id) => {
    await press(id);
    await wait(1800);
    const r = await rep(page);
    await shut(page);
    return leg(`${label} (${r.sitting})`, { ok: !!r.sitting });
  };
  const rise = async (label) => {
    await key(page, 'Escape');
    await wait(900);
    const r = await rep(page);
    return leg(label, { ok: !r.sitting });
  };
  const work = async (label, id, settle = 1200) => {
    const done = await press(id);
    await wait(settle);
    await shut(page);
    return leg(label, { ok: done });
  };
  // A control the owner works from the seat: the head turned toward its part as the owner turns
  // it, the cursor held at the edge of the view it lies past, then the pointer put on the part,
  // which must find it.
  const view = () => page.evaluate(() => { const b = document.getElementById('view').getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
  // Where the middle of a part's box lies across the view, -1..1 each way (beyond 1 off it), and
  // the screen points of a grid through the box, nearest its middle first.
  const spots = (part) => page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene()?.getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    camera.updateMatrixWorld();
    const V = camera.position.constructor;
    const lo = new V(Infinity, Infinity, Infinity);
    const hi = new V(-Infinity, -Infinity, -Infinity);
    const p = new V();
    o.traverse((m) => {
      const pos = m.geometry?.attributes?.position;
      if (!pos || !m.visible) return;
      for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 400))) {
        p.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        lo.min(p);
        hi.max(p);
      }
    });
    if (!Number.isFinite(lo.x)) o.getWorldPosition(lo), hi.copy(lo);
    const mid = lo.clone().add(hi).multiplyScalar(0.5);
    const c = mid.clone().applyMatrix4(camera.matrixWorldInverse);
    const half = (camera.fov * Math.PI) / 360;
    const at = { x: Math.atan2(c.x, -c.z) / Math.atan(Math.tan(half) * camera.aspect), y: Math.atan2(c.y, -c.z) / half };
    const grid = [];
    for (const fx of [0.5, 0.3, 0.7, 0.15, 0.85]) for (const fy of [0.5, 0.3, 0.7, 0.15, 0.85]) for (const fz of [0.5, 0.2, 0.8]) {
      const q = new V(lo.x + (hi.x - lo.x) * fx, lo.y + (hi.y - lo.y) * fy, lo.z + (hi.z - lo.z) * fz).project(camera);
      if (q.z < 1 && Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.98) grid.push([q.x, q.y]);
    }
    return { at, grid };
  }, part);
  const seek = async (part, ms = 15000) => {
    const box = await view();
    const t0 = Date.now();
    let last = null;
    let still = 0;
    for (;;) {
      const s = await spots(part);
      if (!s) return false;
      const v = s.at;
      // Near the middle of the view, clear of the helm's card in its lower left corner.
      if (Math.abs(v.x) < 0.2 && Math.abs(v.y) < 0.25) break;
      // At the end of the head's turn: good enough while the part is on the view.
      if (last && Math.hypot(v.x - last.x, v.y - last.y) < 0.002) still += 1; else still = 0;
      last = v;
      if (still > 12) {
        if (Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95) break;
        return false;
      }
      if (Date.now() - t0 > ms) return false;
      // The cursor held in the edge's band, nearer the edge the farther the part is off the middle;
      // one way at a time, as the owner turns, the way it is farther off first: sideways high on
      // the view, up or down in the middle of it, so it is never in the corner under the helm's
      // card, where the head does not turn (edgelook.js: over a panel the head is still).
      const push = (d, far) => (Math.abs(d) < far ? 0 : Math.sign(d) * (Math.abs(d) > 0.5 ? 0.98 : 0.9));
      const up = -push(v.y, 0.25);
      const ex = up && Math.abs(v.y) > Math.abs(v.x) ? 0 : push(v.x, 0.2);
      const ey = ex ? -0.3 : up || -0.3;
      await page.mouse.move(box[0] + ((ex + 1) / 2) * box[2], box[1] + ((ey + 1) / 2) * box[3]);
      await wait(120);
    }
    await page.mouse.move(box[0] + box[2] / 2, box[1] + box[3] / 2);
    await wait(150);
    return true;
  };
  // The pointer moved over the part, as the owner sweeps it, until the room's hover finds it.
  const sweep = async (part, id) => {
    const box = await view();
    const s = await spots(part);
    if (!s) return { pointing: null, screen: null };
    let pointing = null;
    for (const [x, y] of s.grid) {
      const screen = [box[0] + ((x + 1) / 2) * box[2], box[1] + ((1 - y) / 2) * box[3]];
      await page.mouse.move(...screen);
      await wait(120);
      pointing = (await rep(page)).pointing;
      if (pointing === id) return { pointing, screen };
    }
    return { pointing, screen: null, tried: s.grid.length };
  };
  const reach = async (label, part, id) => {
    const turned = await seek(part);
    if (!turned) console.log(`  ${part}: the head would not turn to it`);
    const got = await sweep(part, id);
    console.log(`  point ${part}: ${JSON.stringify(got)}`);
    const ok = got.pointing === id;
    await leg(`${label}: pointed at from the seat`, { ok });
    return ok;
  };

  console.log('berth', await docked(page));
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  // Boarding brings the owner inside, just past the cargo door, as it does now (no porch stop).
  await leg('boarded: inside the bay', { ok: true }, 'bay');
  console.log('porch feet', JSON.stringify((await rep(page)).feet));
  await leg('to the foot of the ramp', await walkTo(page, RAMP_FOOT, { label: 'foot' }));
  let open = await until(page, (r) => r.ajar >= 0.99, 9000);
  if (open.ajar < 0.99) {
    await key(page, 'KeyF');
    open = await until(page, (r) => r.ajar >= 0.99, 15000);
  }
  await leg(`the ramp down (ajar ${open.ajar})`, { ok: open.ajar >= 0.99 });
  await face(page, [0, 3.0, 2.0], 0.1);
  await wait(900);
  await shot('serenity-1-ramp-foot');
  await leg('up the ramp', await route(page, RAMP_UP, { label: 'up', where: 'room' }));
  await leg('into the cargo bay', await route(page, INTO_BAY, { label: 'bay' }), 'bay');
  await fps(page, 'Serenity: cargo bay, inside the door');

  // The bay: the ramp's panel, round the floor, the hoop.
  await walkTo(page, [2.0, 0, -1.3], { label: 'panel' });
  await work('ramp panel: raise the ramp', 'cargo-ramp', 300);
  const closed = await until(page, (r) => r.ajar <= 0.01, 20000);
  await leg(`ramp up (ajar ${closed.ajar})`, { ok: closed.ajar <= 0.01 });
  await work('ramp panel: lower it again', 'cargo-ramp', 300);
  const down = await until(page, (r) => r.ajar >= 0.99, 20000);
  await leg(`ramp down (ajar ${down.ajar})`, { ok: down.ajar >= 0.99 });
  await leg('round the bay floor', await route(page, [[0.4, 0, -5.5], [-0.3, 0, -8.8], [0, 0, -4.6]], { label: 'floor' }), 'bay');
  await leg('into the 7G airlock', await route(page, [[2.2, 0, -2.62], [3.6, 0, -2.62], [4.85, 0.09, -2.62]], { label: '7g', tol: 0.2 }), 'airlock-7g');
  await leg('back out of the 7G airlock', await route(page, [[3.6, 0, -2.62], [1.5, 0, -2.62]], { label: '7g out', tol: 0.3 }), 'bay');
  await leg('round the bay floor again', await route(page, [[0.4, 0, -5.5], [-0.3, 0, -8.0]], { label: 'floor2' }), 'bay');
  await face(page, [0, 3.05, -8.7]);
  await work('the hoop: a shot from the spot', 'cargo-hoop', 2500);
  await face(page, [0, 2.5, -10.4], 0);
  await wait(700);
  await shot('serenity-2-cargo-bay');

  // The lower deck: the common area, the infirmary behind its glass.
  await leg('through the small door to the common area', await route(page, [[0, 0, -9.8], [0, 0, -10.6], [0.4, 0, -11.0]], { label: 'lower' }), 'lower');
  await face(page, [1.0, 0.5, -12.0], -0.05);
  await wait(500);
  await shot('serenity-2b-common-area');
  await leg('through the glass door into the infirmary', await route(page, [[-0.4, 0, -10.7], [-1.7, 0, -10.6]], { label: 'infirmary', tol: 0.3 }), 'infirmary');
  await sit('sat on the med bed', 'lower-medbed');
  await rise('stood off the med bed');
  for (const i of [1, 2, 3]) await work(`infirmary cabinet ${i}`, `lower-cabinet-${i}`);
  await work('infirmary monitor', 'lower-monitor');
  await face(page, [-3.4, 1.4, -12.0], -0.1);
  await wait(700);
  await shot('serenity-3-infirmary');
  await fps(page, 'Serenity: infirmary');
  await leg('out of the infirmary into the dorms hall', await route(page, [[-0.4, 0, -10.7], [0.3, 0, -12.0], [0.3, 0, -13.6]], { label: 'dorms', tol: 0.3 }), 'dorms');
  await leg('into the first dorm, port', await route(page, [[0.3, 0, -13.8], [1.85, 0, -13.8]], { label: 'dorm 1', tol: 0.2 }), 'passenger-1-port');
  await leg('out of the first dorm', await route(page, [[0.3, 0, -13.8]], { label: 'dorm 1 out', tol: 0.3 }), 'dorms');
  await leg('on to the dorm extension', await route(page, [[0.3, 0, -14.8], [0.3, 0, -15.5]], { label: 'extension', tol: 0.3 }), 'dorm-extension');
  for (const row of [-15.5, -17.2, -18.9, -20.6]) {
    const n = Math.round((row + 13.8) / -1.7) + 1;
    await leg(`dorm ${n}, port`, await route(page, [[0.3, 0, row], [1.85, 0, row]], { label: `dorm ${n} port`, tol: 0.2 }), `passenger-${n}-port`);
    await leg(`out of dorm ${n}, port`, await route(page, [[0.3, 0, row]], { label: `dorm ${n} port out`, tol: 0.3 }), 'dorm-extension');
    if (n < 5) {
      await leg(`dorm ${n}, starboard`, await route(page, [[0.3, 0, row], [-1.15, 0, row]], { label: `dorm ${n} stbd`, tol: 0.2 }), `passenger-${n}-starboard`);
      await leg(`out of dorm ${n}, starboard`, await route(page, [[-0.3, 0, row], [0.3, 0, row]], { label: `dorm ${n} stbd out`, tol: 0.3 }), 'dorm-extension');
    }
  }
  await leg('back up the dorm hall', await route(page, [[0.3, 0, -18.0], [0.3, 0, -14.0], [0.3, 0, -12.6]], { label: 'dorms back', tol: 0.3 }), 'lower');
  await leg('out of the dorm and back to the stair foot', await route(page, [[-0.3, 0, -12.0], [0, 0, -10.6], [0, 0, -9.8], [1.2, 0, -9.3], [2.7, 0, -9.3], [2.7, 0, -9.45]], { label: 'stair foot', tol: 0.3 }), 'lower');

  // Up the steep port stair to the aft hall, and into the engine room.
  await leg('up the port stair to the aft hall', await route(page, [[2.7, 0, -9.4], [2.7, 2.1, -11.6], [2.7, UP, -13.7], [1.8, UP, -13.4]], { label: 'stair', tol: 0.3 }), 'afthall');
  await leg('through the oval door into the engine room', await route(page, [[1.4, UP, -13.9], [0.3, UP, -13.9], [0, UP, -14.4], [0, UP, -15.4]], { label: 'engine', tol: 0.3 }), 'engine');
  await walkTo(page, [0.8, UP, -15.4], { label: 'lever', tol: 0.25 });
  await work('engine lever: spin up the core', 'engine-spin', 1500);
  await leg('down the engine room toward the core', await route(page, [[0, UP, -17.0], [0, UP, -18.3]], { label: 'core', tol: 0.3 }), 'engine');
  await face(page, [0, 5.8, -20.4], -0.05);
  await wait(700);
  await shot('serenity-4-engine-room');
  await fps(page, 'Serenity: engine room');
  await leg('to Kaylee\'s hammock', await route(page, [[-1.0, UP, -17.0], [-1.95, UP, -17.2]], { label: 'hammock', tol: 0.3 }), 'engine');
  await sit('lay back in the hammock', 'engine-hammock');
  await rise('got out of the hammock');

  // Back out to the aft hall and up the galley stair.
  await leg('back out to the aft hall', await route(page, [[0, UP, -15.4], [0, UP, -14.4], [0.14, UP, -13.54], [1.18, UP, -13.54]], { label: 'engine out', tol: 0.22 }), 'aft-upper');
  await leg('up the galley stair', await route(page, [[1.18, UP, -13.54], [1.18, 5.6, -12.3], [1.18, GALLEY, -10.62], [1.18, GALLEY, -9.4]], { label: 'galley stair', tol: 0.23 }), 'aft-upper');
  await leg('into the side recess', await route(page, [[1.18, GALLEY, -10.02], [0.02, GALLEY, -10.02]], { label: 'recess', tol: 0.2 }), 'aft-service');
  await leg('out of the side recess', await route(page, [[1.18, GALLEY, -10.02], [1.18, GALLEY, -9.4]], { label: 'recess out', tol: 0.23 }), 'aft-upper');
  await leg('through the aft oval into the galley', await route(page, [[1.18, GALLEY, -8.6], [1.18, GALLEY, -7.6]], { label: 'galley in', tol: 0.23 }), 'galley');
  await leg('along the galley by the kitchen', await route(page, [[1.18, GALLEY, -6.43], [-1.8, GALLEY, -6.43], [-1.8, GALLEY, -4.6], [-1.8, GALLEY, -1.8]], { label: 'kitchen', tol: 0.22 }), 'galley');
  await leg('round to the head of the table', await route(page, [[0, GALLEY, -1.5], [1.0, GALLEY, -1.9], [1.2, GALLEY, -2.55]], { label: 'table', tol: 0.25 }), 'galley');
  await sit('sat down to supper at the head chair', 'galley-table');
  await rise('stood up from the table');
  await leg('down the port aisle to the sitting corner', await route(page, [[2.0, GALLEY, -3.0], [2.0, GALLEY, -6.4]], { label: 'corner', tol: 0.3 }), 'galley');
  await face(page, [0, 8.3, -0.5], -0.05);
  await wait(700);
  await shot('serenity-5-galley');
  await fps(page, 'Serenity: galley');

  // Forward through the fore door, up the five steps, up the foredeck hall.
  await leg('back up the galley to the fore door', await route(page, [[2.0, GALLEY, -3.0], [0.8, GALLEY, -1.6], [0, GALLEY, -1.2]], { label: 'fore door', tol: 0.3 }), 'galley');
  await leg('up the five steps into the foredeck hall', await route(page, [[0, 8.0, 0.8], [0, HALL, 1.5]], { label: 'steps', tol: 0.3 }), 'hall');
  await face(page, [0, 9.2, 9.6], -0.02);
  await wait(700);
  await shot('serenity-6-hall');
  // The crew's wells: each hatch opened, climbed down by its ladder, the cabin walked, up again.
  for (const [who, hatch, at, below, round, zone] of [
    ['washzoe', 'hall-hatch-washzoe', [0.7, HALL, 2.0], 5.5, [[1.0, 5.5, 2.04], [1.25, 5.5, 2.9], [1.25, 5.5, 1.2], [1.0, 5.5, 2.04]], 'crew-washzoe'],
    ['kaylee', 'hall-hatch-kaylee', [0.7, HALL, 6.0], 6.35, [[1.0, 6.35, 6.375], [1.2, 6.35, 6.9], [1.2, 6.35, 5.9], [1.0, 6.35, 6.375]], 'crew-kaylee'],
    ['jayne', 'hall-hatch-jayne', [-0.7, HALL, 6.0], 6.35, [[-1.0, 6.35, 6.375], [-1.2, 6.35, 6.9], [-1.2, 6.35, 5.9]], 'crew-jayne'],
  ]) {
    await walkTo(page, at, { label: hatch, tol: 0.3 });
    await work(`${hatch}: open`, hatch, 1100);
    await climb(`down the ladder to ${who}'s cabin`, `crew-${who}-down`, zone);
    await leg(`round ${who}'s cabin`, await route(page, round, { label: `${who} cabin`, tol: 0.3 }), zone);
    if (who === 'jayne') {
      await leg("through the shared well to the spare cabin", await route(page, [[-1.0, 6.35, 5.6], [-1.0, 6.12, 5.2], [-1.35, 6.12, 4.7]], { label: 'spare', tol: 0.3 }), 'crew-spare');
      await leg('back out of the spare cabin', await route(page, [[-1.0, 6.12, 5.2], [-1.0, 6.35, 5.6], [-1.0, 6.35, 6.2]], { label: 'spare out', tol: 0.3 }), 'crew-jayne');
    }
    await climb(`up the ladder from ${who}'s cabin`, `crew-${who}-up`, 'hall');
    await work(`${hatch}: shut`, hatch, 1100);
  }
  await walkTo(page, [-0.4, HALL, 2.0], { label: 'captain', tol: 0.3 });
  await work("captain's hatch: open", 'hall-hatch', 1200);
  await climb("down the ladder to the captain's bunk", 'hall-bunk-down', 'bunk');
  await leg('round the bunk', await route(page, [[-0.9, BUNK, 2.0], [-1.2, BUNK, 2.6], [-1.2, BUNK, 1.9]], { label: 'bunk', tol: 0.3 }), 'bunk');
  await sit('sat on the bunk', 'bunk-bed');
  await rise('stood up from the bunk');
  await climb('up the ladder to the hall', 'bunk-up', 'hall');
  await work("captain's hatch: shut", 'hall-hatch', 1200);
  await leg('into the forward service space', await route(page, [[0, HALL, 9.15], [1.55, HALL, 9.15]], { label: 'service', tol: 0.2 }), 'bridge-service');
  await leg('out of the forward service space', await route(page, [[0, HALL, 9.15]], { label: 'service out', tol: 0.3 }), 'hall');
  await leg('up the hall and the three steps onto the bridge', await route(page, [[0, HALL, 7.8], [0, HALL, 9.7], [0, BRIDGE, 11.0]], { label: 'bridge', tol: 0.3 }), 'bridge');
  await leg('round the bridge', await route(page, [[0, BRIDGE, 11.15], [1.2, BRIDGE, 11.1], [-1.2, BRIDGE, 11.1], [-1.0, BRIDGE, 11.8]], { label: 'bridge round', tol: 0.3 }), 'bridge');
  await shot('serenity-7-bridge');
  await fps(page, 'Serenity: bridge');
  await walkTo(page, [0.95, BRIDGE, 12.1], { label: 'copilot', tol: 0.3 });
  await sit("sat in the co-pilot's seat", 'bridge-copilot');
  await rise("stood up from the co-pilot's seat");
  await walkTo(page, [-0.95, BRIDGE, 12.1], { label: 'pilot', tol: 0.3 });
  await sit("sat in the pilot's seat", 'bridge-pilot');
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await wait(600);
  await shot('serenity-8-helm-seated');
  await fps(page, "Serenity: seated at the helm");

  // The console from the seat: each control pointed at, then worked.
  for (const [label, part, id, settle] of [
    ['the console screen', 'serenity-console-screen', 'bridge-screen', 900],
    ["the pilot's yoke", 'serenity-yoke', 'bridge-yoke', 1800],
    ["the co-pilot's yoke", 'serenity-copilot-yoke', 'bridge-copilot-yoke', 1800],
    ['the overhead switches', 'serenity-overhead', 'bridge-overhead', 900],
    ['the dinosaurs', 'serenity-dinos', 'bridge-dinos', 1200],
  ]) {
    await reach(label, part, id);
    await work(label, id, settle);
  }
  await reach('the throttle', 'serenity-throttle', 'bridge-burn');
  await press('bridge-burn');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1800);
  await shot('serenity-9-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttle, the full burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await shut(page);
  await shot('serenity-10-orbit');
  await reach('the nav', 'serenity-nav', 'bridge-home');
  await press('bridge-home');
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home burn', jump.phase);
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg("home with the nav's home control, docked", { ok: home.phase === 'docked' });
  await wait(2000);
  await shut(page);
  await rise("stood up from the pilot's seat");

  // And back out: down the hall and steps, the galley, the galley stair, the aft hall, the aft
  // catwalk, round the catwalks to the starboard stair, the bay, the ramp.
  await leg('off the bridge down the hall', await route(page, [[-0.6, BRIDGE, 11.0], [0, BRIDGE, 10.3], [0, HALL, 9.7], [0, HALL, 1.5]], { label: 'hall out', tol: 0.3 }), 'hall');
  await leg('down the five steps into the galley', await route(page, [[0, HALL, 0.6], [0, GALLEY, -1.3], [-1.0, GALLEY, -1.9]], { label: 'steps out', tol: 0.3 }), 'galley');
  await leg('aft along the port aisle and down the galley stair', await route(page, [[1.2, GALLEY, -2.0], [1.75, GALLEY, -2.6], [1.75, GALLEY, -4.0], [1.75, GALLEY, -6.55], [1.18, GALLEY, -7.6], [1.18, GALLEY, -8.8], [1.18, GALLEY, -10.0], [1.18, 5.6, -12.3], [1.18, UP, -13.54], [0.16, UP, -13.54], [-0.4, UP, -13.4]], { label: 'stair out', tol: 0.22 }), 'afthall');
  await leg('through the aft hall to the oval door', await route(page, [[0, UP, -12.8], [0, UP, -9.6]], { label: 'aft hall', tol: 0.3 }), 'afthall');
  await leg('through the oval door onto the aft catwalk', await route(page, [[0, UP, -8.6], [0, UP, -7.9]], { label: 'door', tol: 0.3 }), 'catwalk');
  await face(page, [0, 1.0, -1.0], -0.35);
  await wait(500);
  await shot('serenity-6b-catwalk');
  await leg('along the port catwalk', await route(page, [[3.8, UP, -7.95], [4.2, UP, -7.0], [4.2, UP, -3.5]], { label: 'port catwalk', tol: 0.3 }), 'catwalk');
  await leg('into the port shuttle', await route(page, [[5.6, UP, -3.5]], { label: 'shuttle 1', tol: 0.2 }), 'shuttle-1');
  await leg('out of the port shuttle', await route(page, [[4.2, UP, -3.5], [4.2, UP, -2.4]], { label: 'shuttle 1 out', tol: 0.3 }), 'catwalk');
  await leg('across the forward catwalk to the starboard side', await route(page, [[3.0, UP, -1.0], [-3.0, UP, -1.0], [-4.2, UP, -2.4]], { label: 'fore catwalk', tol: 0.3 }), 'catwalk');
  await leg('along the starboard catwalk to the aft catwalk', await route(page, [[-4.2, UP, -3.5]], { label: 'stbd catwalk', tol: 0.3 }), 'catwalk');
  await leg('into the starboard shuttle', await route(page, [[-5.6, UP, -3.5]], { label: 'shuttle 2', tol: 0.2 }), 'shuttle-2');
  await leg('out of the starboard shuttle', await route(page, [[-4.2, UP, -3.5], [-4.2, UP, -7.0], [-3.4, UP, -7.95]], { label: 'shuttle 2 out', tol: 0.3 }), 'catwalk');
  await leg('down the starboard stair', await route(page, [[-3.4, UP, -7.3], [-3.4, 2.1, -5.2], [-3.4, 0, -2.8]], { label: 'stbd stair', tol: 0.3 }), 'bay');
  await leg('across the bay to the door', await route(page, [[-2.6, 0, -1.8], [-1.2, 0, -1.8], [0, 0, -2.2]], { label: 'bay out', tol: 0.3 }), 'bay');
  await leg('down the ramp to the porch', await route(page, OUT_BAY, { label: 'sill', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the ramp', await route(page, DOWN_RAMP, { label: 'down', tol: 0.35 }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['bay', 'airlock-7g', 'catwalk', 'shuttle-1', 'shuttle-2', 'lower', 'infirmary', 'dorms', 'dorm-extension', 'passenger-1-port', 'passenger-2-port', 'passenger-2-starboard', 'passenger-3-port', 'passenger-3-starboard', 'passenger-4-port', 'passenger-4-starboard', 'passenger-5-port', 'afthall', 'engine', 'aft-upper', 'aft-service', 'galley', 'hall', 'bunk', 'crew-washzoe', 'crew-kaylee', 'crew-jayne', 'crew-spare', 'bridge-service', 'bridge']);
};
