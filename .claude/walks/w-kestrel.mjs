// The Kestrel, walked with held keys. Boarding sets the owner down just inside, on the coaming with
// the canopy shut (as it does on every walk-in ship), so first out the way in: the canopy swung
// over and the ladder lowered from inside, out onto the sill landing, down the kick steps, the
// walkway and the ladder to its foot, where F stows the ladder and lowers the canopy, and on to the
// porch off the +x bow. From there round to the foot of the ladder ahead of the wing, the ladder
// lowered (F, or walking up to it) as the canopy swings over, up its rungs onto the wing, inboard
// along the walkway, up the two kick steps onto the sill, through the open side of the canopy onto
// the coaming and down onto the seat cushion; over the rail into the seat by the grab handle
// (pointed at), the seat taken; from the seat the map, the radio, the scanner, the ladder switch
// and the canopy lever (opened and shut again); the throttles to take off, the climb out to space,
// orbit, the nav switch home; stand up, the climb out onto the sill, back down the kick steps, the
// walkway and the ladder onto the deck. The berth is this page's own (BERTH=kestrel).
//
//   BERTH=kestrel PORT=<port> UNCAP=1 node run.mjs "" w-kestrel.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, aim, fps } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'kestrel';
const { LADDER, KICK, RAIL, PAD, SEATS, LANDING, HOLD, PORCH, COCKPIT_AREA } = await import(path.join(process.env.LANE, 'world/ships/kestrel/plan.js'));
const KX = (KICK[0].x[0] + KICK[0].x[1]) / 2;                                  // the kick steps' middle line, x
const FOOT = [LADDER.x, 0, LADDER.foot + 0.6];                                 // on the deck before the ladder's feet
const ROUND = [[4.2, 0, 4.0], FOOT];                                           // from the porch round to it, ahead of the wing
const UP = [[LADDER.x, 0, LADDER.foot - 0.05], [LADDER.x, 0, (LADDER.foot + LADDER.head) / 2], [LADDER.x, 0, LADDER.head - 0.15]];
const WALK = [[2.2, 0, LADDER.head - 0.2], [KX, 0, LADDER.head - 0.2]];       // inboard along the walkway
const KICKS = [[KX, 0, (KICK[0].z[0] + KICK[0].z[1]) / 2], [KX, 0, (KICK[1].z[0] + KICK[1].z[1]) / 2]];
const LEDGE = [1.0, RAIL, 2.15];                                              // on the sill landing outside the doorway
// Going out, the walk is aimed past the landing at the upper kick step on the same line, and ends
// where the feet cross onto the porch. The landing is 0.24 m deep and the walk reads the feet every
// 0.3 m or so (0.275 m a frame on a slow one), so a target on the landing itself is passed between
// two readings and the turn back to it walks in through the doorway again; and within 0.15 m of it
// is also 3 cm inside the doorway, still in the room.
const OUTTO = [KX, 0, LEDGE[2]];
const SILLSTRIP = LANDING.sill;                                                // on the coaming, inside the doorway
const CUSHION = [SEATS.x, SEATS.pan + 0.05, (SEATS.z[0] + SEATS.z[1]) / 2];  // standing on the left seat
const HOLDAT = [0, HOLD.floor, -1.0];                                          // in the hold
// The forward end of the aisle between the seats (the cockpit's third shape). Coming forward from
// the hold the walk goes to this end before it turns to the seat: the strip before the seats is
// 0.11 m deep and the aisle 0.18 m wide, so a turn made short of the strip walks into its corner
// and stops. The end is a wall, so the feet cannot pass it and turn back down the aisle, and
// within 0.1 m of it they stand on the strip.
const AISLE = COCKPIT_AREA.shapes[2];
const AISLE_END = [0, PAD, AISLE.at[1] + AISLE.half[1]];
// Going aft from the seat, the walk comes to the aisle's line along the strip and then aims at a
// place in the aisle a quarter metre aft of the strip, not at the hatch: the walk is read every
// 0.3 m or so and may stop anywhere along the strip, and from 3 cm beside the aisle a heading at
// the hatch meets the strip's edge within 10 degrees of square on, which the engine takes for a
// wall and stops at. Aimed this near, the heading is 15 degrees off square or more from anywhere
// on the strip, and the feet slide along the edge into the aisle.
const AISLE_IN = [0, PAD, AISLE.at[1] + AISLE.half[1] - 0.35];
const PORCH_AT = [PORCH.stand[0], 0, PORCH.stand[2]];                          // where the porch stands, off the +x bow
// Whether the session window (#panel) is up over the view.
const windowUp = (page) => page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
// From inside, facing out of the doorway: walking up to the doors facing them opens them by
// itself, so F is pressed only if they have not started to move, since F toggles them; then the
// whole opening is waited for (the way out is there to walk only once it is open).
async function unshut(page) {
  await face(page, [LADDER.x, 1.2, LADDER.head], null);
  const s0 = (await rep(page)).ajar;
  const moving = await until(page, (r) => r.ajar >= 1 || r.ajar > s0 + 0.01, 2500);
  if (moving.timedOut) await key(page, 'KeyF');
  return until(page, (r) => r.ajar >= 0.99, 30000);
}
// The way down. The landing is two steps over the lower kick step and the upper kick step two over
// the walkway, so each must be left by the next one down, and a walk that has passed a waypoint
// turns back at it for a frame (0.275 m on a slow one, most of a kick step). So the upper step is
// walked onto at its outboard edge, where the feet cannot pass (no floor beyond it) and 0.15 m
// about it is all on that step; and from there the walk goes straight aft over the lower step to
// a place on the walkway more than a frame's stride clear of the steps.
const ONKICK = [KICK[1].x[1], 0, (KICK[1].z[0] + KICK[1].z[1]) / 2];
const OFFKICK = [KICK[1].x[1] - 0.07, 0, KICK[0].z[0] - 0.44];
const RUNGS = [[LADDER.x, 0, LADDER.head - 0.15], [LADDER.x, 0, (LADDER.foot + LADDER.head) / 2], [LADDER.x, 0, LADDER.foot + 0.05], FOOT];
async function descend(page, label) {
  const kick = await walkTo(page, ONKICK, { label: `${label} kick`, tol: 0.15 });
  return kick.ok ? route(page, [OFFKICK, ...RUNGS], { label, tol: 0.3 }) : kick;
}

// A Kestrel berthed in this page, unless some bridge berths one already (walk-with-berth.mjs):
// the page is loaded again with the berth in place. Gives the berthed ship's key. p-kestrel.mjs
// berths by it; this walk is run with BERTH=kestrel instead.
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

// At the ladder's foot, facing it: walking up asks for the ladder and the canopy, and F would
// toggle that ask off again, so F is pressed only when nothing has started to move.
export async function find(page) {
  let open = await until(page, (r) => r.ajar > 0.02, 15000);
  if (open.ajar <= 0.02) await key(page, 'KeyF');
  open = await until(page, (r) => r.ajar >= 0.99, 30000);
  return open;
}

// Point at a part from where the owner is, check the room says it is that control, and work it.
// The pointer is tried over the middles of the part's meshes on screen, nearest the part's own
// middle first, until the room's hover names the control. In the seat the head is turned as the
// owner turns it there: the cursor held at an edge of the view (world/edgelook.js) until the part
// lies on the open view, clear of the seat's card on the left and of the edges.
export function pointers(page, { wait, point, press, leg }) {
  // Two pictures drawn: the room aims at what the cursor is over once a frame, and a busy page can
  // take most of a second to draw one, so the pointing is read only after that.
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  // Where the part lies from the eye, in the camera's own frame: the angle right of the view's
  // middle and the angle above it, where it falls on screen, and whether the view is over it there.
  const bearing = (part) => page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene().getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    camera.updateMatrixWorld(true);
    const V = o.position.constructor;
    const sum = new V();
    let k = 0;
    o.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.geometry.computeBoundingBox();
      sum.add(mesh.geometry.boundingBox.getCenter(new V()).applyMatrix4(mesh.matrixWorld));
      k += 1;
    });
    const at = k ? sum.multiplyScalar(1 / k) : o.getWorldPosition(new V());
    const local = at.clone().applyMatrix4(camera.matrixWorldInverse);
    const right = Math.atan2(local.x, -local.z);
    const up = Math.atan2(local.y, Math.hypot(local.x, local.z));
    // Bearings about the seat's forward (+z), toward port (+x) positive: the part's and the view's.
    const eye = camera.getWorldPosition(new V());
    const ahead = camera.getWorldDirection(new V());
    const toward = Math.atan2(at.x - eye.x, at.z - eye.z);
    const facing = Math.atan2(ahead.x, ahead.z);
    const v = at.clone().project(camera);
    const box = document.getElementById('view').getBoundingClientRect();
    const x = box.left + ((v.x + 1) / 2) * box.width;
    const y = box.top + ((1 - v.y) / 2) * box.height;
    const over = local.z < 0 ? document.elementFromPoint(x, y) : null;
    return { right, up, toward, facing, x, y, front: local.z < 0, free: over === document.getElementById('view'), w: box.width, h: box.height };
  }, part);
  // Turn the seated head with the cursor held at an edge until the part lies on the open view.
  // Yaw first (the left and right edges, high, clear of the cards), then pitch (the top and bottom
  // edges, in the middle, between the seat's card at the lower left and the orbit's at the lower
  // right); a part under a card is turned off it toward the middle. A head that stops turning has
  // reached as far as a seat lets it.
  const glance = async (part) => {
    let last = null;
    let still = 0;
    for (let i = 0; i < 60; i++) {
      const s = await bearing(part);
      if (!s) return false;
      const inside = s.front && s.x > 60 && s.x < s.w - 60 && s.y > 60 && s.y < s.h - 60;
      if (inside && s.free) return true;
      const across = s.front && s.x > 60 && s.x < s.w - 60;
      let to;
      if (!across) to = [s.toward > s.facing ? 2 : s.w - 2, s.h * 0.3];   // the way round the front: a seated head never turns through behind
      else if (!inside) to = [s.w * 0.5, s.up < 0 ? s.h - 2 : 2];
      else to = [s.x > s.w / 2 ? s.w - 2 : 2, s.h * 0.3];           // under a card: turn toward its side, so it moves inward
      await page.mouse.move(to[0], to[1]);
      await wait(220);
      await page.mouse.move(s.w * 0.6, s.h * 0.45);
      await wait(60);
      if (last && Math.abs(last.right - s.right) < 0.03 && Math.abs(last.up - s.up) < 0.03) still += 1;  // the seat's bob alone moves it less
      else still = 0;
      if (still > 3) {
        console.log(`  glance ${part}: the head turns no further (${s.right.toFixed(2)} right, ${s.up.toFixed(2)} up of the view)`);
        return false;
      }
      last = s;
    }
    console.log(`  glance ${part}: not on the open view after 60 turns (${JSON.stringify(last)})`);
    return false;
  };
  const spots = (part) => page.evaluate((n) => {
    const { voyage, scene, camera } = window.herdrWorld;
    const o = (voyage.scene() ?? scene).getObjectByName(n);
    if (!o) return [];
    o.updateWorldMatrix(true, true);
    const out = [];
    const box = document.getElementById('view').getBoundingClientRect();
    o.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.geometry.computeBoundingBox();
      const b = mesh.geometry.boundingBox;
      for (const [u, v, w] of [[0.5, 0.5, 0.5], [0.5, 0.85, 0.5], [0.5, 0.15, 0.5], [0.25, 0.5, 0.5], [0.75, 0.5, 0.5]]) {
        const p = b.min.clone().set(b.min.x + u * (b.max.x - b.min.x), b.min.y + v * (b.max.y - b.min.y), b.min.z + w * (b.max.z - b.min.z));
        p.applyMatrix4(mesh.matrixWorld).project(camera);
        if (p.z > 1 || Math.abs(p.x) > 0.98 || Math.abs(p.y) > 0.98) continue;
        out.push([box.left + ((p.x + 1) / 2) * box.width, box.top + ((1 - p.y) / 2) * box.height]);
      }
    });
    return out.slice(0, 60);
  }, part);
  const reach = async (id, part, { stand = true, must = true } = {}) => {
    if (stand) {
      await aim(page, part);
      await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw += 0.04; });
    } else {
      await glance(part);
    }
    await wait(300);
    await point(part);
    await drawn();
    let pointing = (await rep(page)).pointing;
    if (pointing !== id) {
      const tries = await spots(part);
      console.log(`  ${part}: pointing ${pointing} at its middle, ${tries.length} spots on screen to try (${JSON.stringify(await bearing(part))})`);
      for (const [x, y] of tries) {
        await page.mouse.move(x, y);
        await drawn();
        pointing = (await rep(page)).pointing;
        if (pointing === id) break;
      }
    }
    if (must) await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    else console.log(`  pointing at ${part}: ${pointing}`);
    return press(id);
  };
  return { reach, glance };
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  const { reach, glance } = pointers(page, { wait, point, press, leg });
  const climb = async (label, area) => {
    const r = await until(page, (x) => !x.going, 20000);
    await wait(400);
    return leg(label, { ok: !r.timedOut }, area);
  };
  // Sitting at the helm opens the latest session's window over the whole view (voyage.js onSit),
  // once the seat's session is fetched; the owner puts it away with Esc, which leaves them seated.
  const windowAway = async () => {
    let up = false;
    for (let i = 0; i < 12 && !(up = await windowUp(page)); i += 1) await wait(250);
    await closePanel(page);
    return { was: up, down: !(await windowUp(page)) };
  };
  const reseat = async () => {
    await closePanel(page);
    await wait(300);
    if (!(await rep(page)).sitting) {
      await press('kestrel-seat-left');
      await until(page, (r) => !!r.sitting, 15000);
      await windowAway();
    }
    return rep(page);
  };
  const rise = async () => {
    await closePanel(page);
    await key(page, 'Escape');
    await wait(800);
    if ((await rep(page)).sitting) {
      await key(page, 'Escape');
      await wait(800);
    }
    return rep(page);
  };

  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  // Out the way in first.
  const aboard = await rep(page);
  await leg(`aboard on the coaming inside the doorway (ajar ${aboard.ajar})`, { ok: aboard.where === 'room' }, 'sill');
  await face(page, [LADDER.x, 1.2, LADDER.head], null);
  await wait(800);
  await shot('kestrel-0-aboard');
  const opened = await unshut(page);
  await leg(`the canopy swings over and the ladder comes down, from inside (${opened.ajar})`, { ok: opened.ajar >= 0.99 });
  await leg('out onto the sill landing', await walkTo(page, OUTTO, { label: 'first out', where: 'porch', tol: 0.15 }), 'porch');
  await leg('down the kick steps, the walkway and the ladder to its foot', await descend(page, 'first down'), 'porch');
  // On the deck at the ladder's foot, facing it: F stows the ladder and lowers the canopy.
  await face(page, [LADDER.x, 1.2, LADDER.head], null);
  await wait(600);
  if ((await rep(page)).ajar > 0) await key(page, 'KeyF');
  const stowed = await until(page, (r) => r.ajar <= 0, 30000);
  await leg(`at the ladder's foot, F stows the ladder and lowers the canopy (${stowed.ajar})`, { ok: stowed.ajar <= 0 }, 'porch');
  await leg('porch (the way in), off the +x bow', await walkTo(page, PORCH_AT, { label: 'porch', tol: 0.3 }), 'porch');
  await face(page, [1.2, 2.5, 2.2], null);
  await wait(800);
  await shot('kestrel-1-porch');

  // Round to the ladder's foot; the ladder comes down, the canopy swings over; up the rungs.
  await leg('round to the foot of the ladder', await route(page, ROUND, { label: 'foot', tol: 0.35 }), 'porch');
  await face(page, [LADDER.x, 1.2, LADDER.head], null);
  const open = await find(page);
  await leg(`the ladder comes down and the canopy swings over (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await wait(600);
  await shot('kestrel-2-ladder-down');
  await fps(page, 'Kestrel: at the foot of the ladder, canopy open');
  await leg('up the ladder onto the wing', await route(page, UP, { label: 'ladder', tol: 0.3 }), 'porch');
  await leg('inboard along the walkway', await route(page, WALK, { label: 'walkway', tol: 0.25 }), 'porch');
  await leg('up the kick steps', await route(page, KICKS, { label: 'kick', tol: 0.2 }), 'porch');
  for (let i = 0; i < 4 && Math.abs(((await rep(page)).feet?.[1] ?? 0) - RAIL) > 0.05; i++) await walkTo(page, LEDGE, { label: 'ledge', tol: 0.1 });
  const top = await rep(page);
  await leg(`on the sill landing at the rail's height (${top.feet?.[1]})`, { ok: Math.abs((top.feet?.[1] ?? 0) - RAIL) < 0.1 });
  await face(page, [0, 2.9, 3.4], null);
  await wait(600);
  await shot('kestrel-3-sill');

  // Through the canopy's open side onto the coaming, down onto the seat, over the rail into it.
  await leg("through the canopy's open side onto the coaming", await walkTo(page, SILLSTRIP, { label: 'in', tol: 0.12 }), 'sill');
  await leg('down onto the seat cushion', await walkTo(page, CUSHION, { label: 'cushion', tol: 0.1 }), 'sill');
  await face(page, [0, 2.9, 4.5], null);
  await wait(600);
  await shot('kestrel-4-cockpit-from-cushion');
  await fps(page, 'Kestrel: standing in the open cockpit');
  await reach('kestrel-climb-in', 'kestrel-climb-in');
  await climb('over the rail into the seat by the grab handle', 'cockpit');
  await reach('kestrel-seat-left', 'kestrel-seat-left');
  await until(page, (r) => !!r.sitting, 15000);
  const seated = await rep(page);
  await leg(`sat in the left seat (${seated.sitting})`, { ok: seated.sitting === 'kestrel-seat-left' });
  console.log('helm window put away:', JSON.stringify(await windowAway()));
  await wait(2600);
  await shot('kestrel-5-seat');
  await fps(page, 'Kestrel: seated, canopy down');

  // From the seat: each control pointed at where it is drawn.
  await reach('kestrel-map', 'kestrel-map', { stand: false });
  await wait(900);
  await reseat();
  await reach('kestrel-radio', 'kestrel-radio', { stand: false });
  await wait(900);
  await reseat();
  await reach('kestrel-scanner', 'kestrel-scanner', { stand: false });
  await wait(1500);
  const back = await reseat();
  await leg(`in the seat after the screens (${back.sitting}, ${back.vmode})`, { ok: back.sitting === 'kestrel-seat-left' });
  await reach('kestrel-ladder-switch', 'kestrel-ladder-switch', { stand: false });
  await wait(500);
  await reach('kestrel-ladder-switch', 'kestrel-ladder-switch', { stand: false });
  const was = (await rep(page)).ajar;
  await reach('kestrel-canopy-lever', 'kestrel-canopy-lever', { stand: false });
  const moved = (await until(page, (r) => Math.abs(r.ajar - was) > 0.99, 30000)).ajar;
  await wait(500);
  await reach('kestrel-canopy-lever', 'kestrel-canopy-lever', { stand: false });
  const again = (await until(page, (r) => Math.abs(r.ajar - was) < 0.01, 30000)).ajar;
  await leg(`the canopy lever works the doors from the seat (${was}, ${moved}, ${again})`, { ok: Math.abs(was - moved) > 0.9 && Math.abs(again - was) < 0.05 });
  const still = await reseat();
  await leg(`still seated after the switches (${still.sitting})`, { ok: still.sitting === 'kestrel-seat-left' });

  // The throttles: take off, the climb out to space, orbit; the nav switch home.
  await reach('kestrel-throttle', 'kestrel-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await closePanel(page);
  await wait(3000);
  await shot('kestrel-6-climb');
  await wait(4000);
  await shot('kestrel-7-space');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttles, the climb, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('kestrel-8-orbit');
  await reach('kestrel-home', 'kestrel-home', { stand: false });
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 }).catch(() => {});
  await wait(3000);
  await shot('kestrel-9-reentry');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the nav switch, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  const stood = await rise();
  await leg('stood up from the seat', { ok: !stood.sitting }, 'cockpit');

  // Back through the hatch into the hold and out again.
  await leg('aft along the aisle through the hatch into the hold', await route(page, [[0, PAD, 2.25], AISLE_IN, [0, PAD, 1.5], [0, HOLD.floor, 0.9], HOLDAT], { label: 'hold', tol: 0.04 }), 'hold');
  await face(page, [0, 2.4, -4.0], null);
  await wait(600);
  await shot('kestrel-10-hold');
  await fps(page, 'Kestrel: in the hold');
  let fore = await route(page, [[0, HOLD.floor, 0.9], [0, PAD, 1.6]], { label: 'fore', tol: 0.15 });
  if (fore.ok) fore = await walkTo(page, AISLE_END, { label: 'fore end', tol: 0.1 });
  if (fore.ok) fore = await walkTo(page, LANDING.left, { label: 'fore seat', tol: 0.15 });
  await leg('forward again to the seats', fore, 'cockpit');

  // Out over the rail onto the coaming, out through the canopy's side, down the way up.
  await reach('kestrel-climb-out', 'kestrel-climb-out');
  await climb('out over the rail onto the coaming', 'sill');
  // The canopy stays shut in flight and is shut on landing: facing out of the doorway opens it.
  const reopened = await unshut(page);
  await leg(`the canopy swings over and the ladder comes down again, from the coaming (${reopened.ajar})`, { ok: reopened.ajar >= 0.99 });
  await leg('out onto the sill landing', await walkTo(page, OUTTO, { label: 'out', where: 'porch', tol: 0.15 }), 'porch');
  await leg('down the kick steps, the walkway and the ladder', await descend(page, 'down'), 'porch');
  const last = await rep(page);
  await leg(`on the deck (${last.feet?.[1]})`, { ok: Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['sill', 'cockpit', 'hold']);
};
