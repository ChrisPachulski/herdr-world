// The Invisible Jet, walked with held keys. Boarding seats the owner in the pilot's seat with the
// canopy shut over them (interior.boardingArea in invisiblejet.js), the eye under the glass, so
// first out the way in: Esc stands them up on the seat pan and the canopy swings up and the ladder
// unfolds, up onto the sill strip, out onto the landing, down the ladder to its foot, where F stows
// the ladder and lowers the canopy, and on to the porch off the port bow. From there round to the
// foot of the boarding ladder, the ladder found (F, or walking up to it) as the canopy swings up,
// up its treads onto the landing over the sill, through the open side of the canopy onto the sill
// strip, down onto the seat pan, the seat taken (pointed at), the canopy coming down as they sit
// (and in each seat after it); from the seat the panel screen, the
// mental radio, the radar scope, the visibility switch and the canopy handle (opened and shut
// again); the throttle to take off, the burn, orbit, the autopilot home (each pointed at from the
// seat), stand up, out over the sill and down the ladder onto the deck. The berth is this page's
// own (docked()).
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-invisiblejet.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, aim, fps } from './common.mjs';

const SHIP = 'invisiblejet';
const { LADDER, LANDING, SILL, SEAT_PAN, COCKPIT, canopyAt } = await import(path.join(process.env.LANE, 'world/ships/invisiblejet/plan.js'));
const MID = (LADDER.z0 + LADDER.z1) / 2;                                   // the ladder's middle line, z
const FOOT = [LADDER.foot + 0.7, 0, MID];                                  // on the deck at the ladder's foot
const ROUND = [[4.0, 0, 4.4], FOOT];                                       // from the porch round to it, clear of the main leg
const UP = [[LADDER.foot - 0.1, 0, MID], [(LADDER.foot + LADDER.head) / 2, 0, MID], [LADDER.head + 0.05, 0, MID]];
const LAND = [(LANDING.x0 + LANDING.x1) / 2 + 0.05, SILL, MID];            // on the landing at the ladder's head
const SILLSTRIP = [0.4, SILL, COCKPIT.anchors.seat.at[2]];                 // on the sill strip, inside the doorway
const PAN = COCKPIT.anchors.seat.at;                                       // on the seat pan
const DOWN = [[LADDER.head + 0.05, 0, MID], [(LADDER.foot + LADDER.head) / 2, 0, MID], [LADDER.foot - 0.05, 0, MID], FOOT];
const OFF = [4.4, 0, 4.8];                                                 // off the ladder's foot onto the deck
const HEAD = 0.12;                                                         // the top of the head over the eye

// Whether the session window (#panel) is up over the view.
const windowUp = (page) => page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });

// An Invisible Jet berthed in this page, on this machine's bay, lending the sessions of a live
// space (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the throttle has somewhere to
// fly. One that some bridge berths elsewhere is taken off its berth in this page only: the space
// the bridges pair it with may have no session, and nothing could take off from it. Nothing is
// written to the bridge or its keep.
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

// At the ladder's foot, facing it: walking up asks for the ladder and the canopy, and F would
// toggle that ask off again, so F is pressed only when nothing has started to move. A busy page
// can take seconds to start, so the wait is long.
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
  const { reach } = pointers(page, { wait, point, press, leg });
  const reseat = async () => {
    await closePanel(page);
    await wait(300);
    if (!(await rep(page)).sitting) {
      await press('ij-seat');
      await until(page, (r) => !!r.sitting, 15000);
      await windowAway();
    }
    return rep(page);
  };
  // Sitting at the helm opens the latest session's window over the whole view (voyage.js onSit),
  // once the seat's session is fetched; the owner puts it away with Esc, which leaves them seated.
  const windowAway = async () => {
    let up = false;
    for (let i = 0; i < 12 && !(up = await windowUp(page)); i += 1) await wait(250);
    await closePanel(page);
    return { was: up, down: !(await windowUp(page)) };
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

  console.log('berthed in this page', JSON.stringify(await docked(page)));
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  // Boarded into the pilot's seat, whose latest session's window comes up over the view (voyage.js
  // onSit): it is waited for and put away with Esc before anything else.
  const onSeat = await until(page, (r) => r.sitting === 'ij-seat', 15000);
  console.log('helm window put away:', JSON.stringify(await windowAway()));
  await wait(800);
  const aboard = await rep(page);
  // The eye in the hull's own coordinates (the room's are the same), against the shut canopy: a
  // head under its glass straight over the eye, inside it at the rail.
  const eye = await page.evaluate(() => { const { camera } = window.herdrWorld; camera.updateMatrixWorld(); const v = camera.getWorldPosition(camera.position.clone()); return [v.x, v.y, v.z]; });
  const { half, top: crown } = canopyAt(eye[2]);
  const over = Math.abs(eye[0]) < half ? SILL + (crown - SILL) * Math.sqrt(1 - (eye[0] / half) ** 2) : SILL;
  const under = eye[1] > SILL && eye[1] < over - HEAD;
  console.log('aboard', JSON.stringify({ seated: !onSeat.timedOut, eye, over, ajar: aboard.ajar }));
  await leg(`aboard in the pilot's seat, the eye under the shut canopy (sitting ${aboard.sitting}, eye at ${eye[1].toFixed(2)} under the glass at ${over.toFixed(2)}, ajar ${aboard.ajar})`, { ok: aboard.sitting === 'ij-seat' && aboard.where === 'room' && aboard.ajar <= 0.01 && under }, 'cockpit');
  await shot('invisiblejet-0-aboard');
  // Esc stands the owner up on the seat pan; getting up swings the canopy up and unfolds the ladder.
  const up0 = await rise();
  const opened = await until(page, (r) => r.ajar >= 0.99, 30000);
  await leg(`stood up from the seat, the canopy swung up and the ladder unfolded (${opened.ajar})`, { ok: !up0.sitting && opened.ajar >= 0.99 }, 'cockpit');
  await leg('up onto the sill strip', await walkTo(page, SILLSTRIP, { label: 'first sill', tol: 0.12 }), 'cockpit');
  await leg('out onto the landing', await walkTo(page, LAND, { label: 'first out', where: 'porch', tol: 0.15 }), 'porch');
  await leg('down the ladder to its foot', await route(page, DOWN, { label: 'first down', tol: 0.3 }), 'porch');
  // On the deck at the ladder's foot, facing the jet: F stows the ladder and lowers the canopy.
  await face(page, [LANDING.x1, SILL, MID], null);
  await wait(600);
  if ((await rep(page)).ajar > 0) await key(page, 'KeyF');
  const stowed = await until(page, (r) => r.ajar <= 0, 30000);
  await leg(`at the ladder's foot, F stows the ladder and lowers the canopy (${stowed.ajar})`, { ok: stowed.ajar <= 0 }, 'porch');
  await leg('porch (the way in), off the port bow', await walkTo(page, OFF, { label: 'porch', tol: 0.3 }), 'porch');
  await face(page, [0.3, 2.9, 2.6], null);
  await wait(800);
  await shot('invisiblejet-1-porch');

  // Round to the ladder's foot; the ladder is found, the canopy swings up, and up the treads.
  await leg('round to the foot of the boarding ladder', await route(page, ROUND, { label: 'foot', tol: 0.35 }), 'porch');
  await face(page, [LANDING.x1, SILL, MID], null);
  const open = await find(page);
  await leg(`the ladder glints into view and the canopy swings up (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await wait(600);
  await shot('invisiblejet-2-ladder-canopy-up');
  await fps(page, 'Invisible Jet: at the foot of the ladder, canopy up');
  await leg('up the ladder', await route(page, UP, { label: 'ladder', tol: 0.3 }), 'porch');
  // A slow page's strides can stop a tread short of the landing: step on until the feet are on it.
  for (let i = 0; i < 4 && Math.abs(((await rep(page)).feet?.[1] ?? 0) - SILL) > 0.05; i++) await walkTo(page, LAND, { label: 'landing', tol: 0.1 });
  const top = await rep(page);
  await leg(`on the landing at the sill's height (${top.feet?.[1]})`, { ok: Math.abs((top.feet?.[1] ?? 0) - SILL) < 0.1 });

  // Through the open side of the canopy onto the sill strip, and down onto the seat pan.
  await leg('through the canopy\'s open side onto the sill strip', await walkTo(page, SILLSTRIP, { label: 'in', tol: 0.12 }), 'cockpit');
  await face(page, [0, 2.9, 5.0], null);
  await wait(800);
  await shot('invisiblejet-3-sill-cockpit');
  await fps(page, 'Invisible Jet: on the sill over the cockpit');
  await leg('down onto the seat pan', await walkTo(page, PAN, { label: 'pan', tol: 0.1 }), 'cockpit');
  const pan = await rep(page);
  await leg(`on the seat pan (${pan.feet?.[1]})`, { ok: Math.abs((pan.feet?.[1] ?? 0) - SEAT_PAN) < 0.05 });

  await reach('ij-seat', 'ij-seat');
  await until(page, (r) => !!r.sitting, 15000);
  const seated = await rep(page);
  await leg(`sat in her seat (${seated.sitting})`, { ok: seated.sitting === 'ij-seat' });
  console.log('helm window put away:', JSON.stringify(await windowAway()));
  // The left seat (Diana's): the seat pan runs across both cushions, so the owner steps to it and sits there too.
  await rise();
  await leg('stood up from the right seat to try the left', { ok: !(await rep(page)).sitting }, 'cockpit');
  await leg('across the seat pan to the left cushion', await walkTo(page, [COCKPIT.anchors.seat.at[0] + 0.7, SEAT_PAN, COCKPIT.anchors.seat.at[2]], { label: 'left', tol: 0.15 }), 'cockpit');
  await reach('ij-seat-left', 'ij-seat-left');
  await until(page, (r) => !!r.sitting, 15000);
  const leftSeat = await rep(page);
  await leg(`sat in the left seat (${leftSeat.sitting})`, { ok: leftSeat.sitting === 'ij-seat-left' });
  console.log('left seat window put away:', JSON.stringify(await windowAway()));
  await rise();
  await leg('across to the right cushion again', await walkTo(page, PAN, { label: 'pan2', tol: 0.15 }), 'cockpit');
  await reach('ij-seat', 'ij-seat');
  await until(page, (r) => !!r.sitting, 15000);
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  console.log('helm window put away:', JSON.stringify(await windowAway()));
  await wait(900);
  await shot('invisiblejet-4-seat');
  await fps(page, 'Invisible Jet: seated');

  // From the seat: each control pointed at where it is drawn.
  await reach('ij-screen', 'ij-screen', { stand: false });
  await wait(900);
  await reseat();
  await reach('ij-radio', 'ij-radio', { stand: false });
  await wait(900);
  await reseat();
  await reach('ij-scope', 'ij-scope', { stand: false });
  await wait(1500);
  const scan = await page.evaluate(() => window.herdrWorld.voyage.report().view);
  console.log('scope view', JSON.stringify(scan));
  const back = await reseat();
  await leg(`in the seat after the screens (${back.sitting}, ${back.vmode})`, { ok: back.sitting === 'ij-seat' });
  // The visibility switch and the canopy handle, low by the seat's right hand.
  await reach('ij-visibility', 'ij-visibility', { stand: false });
  await wait(700);
  await shot('invisiblejet-5-visibility-flare');
  const was = (await rep(page)).ajar;
  // Open, the overhead grip has swung up behind the head and the lock handle on the pilot's sill is the one pointed at; shut, the grip.
  await reach('ij-canopy', was > 0.5 ? 'ij-canopy-lock' : 'ij-canopy-grip', { stand: false });
  const moved = (await until(page, (r) => Math.abs(r.ajar - was) > 0.99, 30000)).ajar;
  await wait(500);
  await reach('ij-canopy', moved > 0.5 ? 'ij-canopy-lock' : 'ij-canopy-grip', { stand: false });
  const again = (await until(page, (r) => Math.abs(r.ajar - was) < 0.01, 30000)).ajar;
  await leg(`the canopy handle opens and shuts the canopy from the seat (${was}, ${moved}, ${again})`, { ok: Math.abs(was - moved) > 0.9 && Math.abs(again - was) < 0.05 });
  const still = await reseat();
  await leg(`still seated after the switches (${still.sitting})`, { ok: still.sitting === 'ij-seat' });

  // The throttle: take off, the burn, orbit; the autopilot home.
  await reach('ij-throttle', 'ij-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(2500);
  await closePanel(page);
  await shot('invisiblejet-6-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttle, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('invisiblejet-7-orbit');
  await reach('ij-autopilot', 'ij-autopilot', { stand: false });
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the autopilot, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  const stood = await rise();
  await leg('stood up from the seat', { ok: !stood.sitting }, 'cockpit');
  await until(page, (r) => r.ajar >= 0.99, 8000);

  // Up onto the sill, out through the canopy's open side, down the ladder.
  await leg('up onto the sill strip', await walkTo(page, SILLSTRIP, { label: 'sill', tol: 0.12 }), 'cockpit');
  await leg('out onto the landing', await walkTo(page, LAND, { label: 'out', where: 'porch', tol: 0.15 }), 'porch');
  await leg('down the ladder', await route(page, DOWN, { label: 'down', tol: 0.3 }), 'porch');
  await leg('off the ladder onto the deck', await walkTo(page, OFF, { label: 'off' }), 'porch');
  const last = await rep(page);
  await leg(`on the deck (${last.feet?.[1]})`, { ok: Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['cockpit']);
};
