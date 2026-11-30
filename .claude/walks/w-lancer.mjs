// The Lancer, walked with held keys. Boarding seats the owner at the helm with the canopy shut over
// them (interior.boardingArea in lancer.js), the eye under the glass, so first out the way in: Esc
// stands them up on the seat pad and the canopy swings up and the ladder runs down, out onto the
// port sill by the sill handle (pointed at), over the doorway onto the step plate, down the ladder
// to its foot, where F folds the ladder away and lowers the canopy, and back to the porch abeam the
// port side. From there to the ladder's foot, the canopy opened, up the ladder onto the step plate
// and the port sill, down into the seat by the grab handle on the windscreen arch (pointed at on the
// sill), the seat taken (pointed at), the canopy coming down as they sit, and from the seat the
// right screen, the radar, the comm and the canopy handle (opened and shut again); the throttle to
// take off (the lift watched from the hangar), the run to the system, orbit, the recall switch home
// (each pointed at from the seat), stand up, out onto the sill by the sill handle (pointed at from
// the seat pad), over the doorway, down the ladder and off onto the deck. The berth is this page's
// own when no bridge berths a Lancer: run.mjs makes it with BERTH=lancer, or this walk does without
// it.
//
//   BERTH=lancer PORT=<port> UNCAP=1 node run.mjs "" w-lancer.mjs <outdir>
//
// p-lancer.mjs (the matched hull shots) imports docked from here. This walk also pairs the seat and
// orbit frames (26, 27, 31, 34, 44) from the walker's own view, and shoots the open cockpit from the
// starboard deck, behind the doorway's plane.
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, fps } from './common.mjs';
import { reacher } from './reach.mjs';
import { pair } from './pairkit.mjs';
import { fileURLToPath } from 'node:url';

const SHIP = 'lancer';
const { SILL, LADDER, THRESHOLD, LANDING, PORCH, CANOPY, glassHalf } = await import(path.join(process.env.LANE, 'world/ships/lancer/plan.js'));
const MID = LADDER.mid;                                             // the ladder's middle line, z
const FOOT = [LADDER.foot + 0.4, 0, MID];                           // on the deck at the ladder's foot
const UP = [[LADDER.foot - 0.1, 0, MID], [(LADDER.foot + LADDER.head) / 2, 0, MID], [LADDER.head + 0.3, 0, MID]];
const PLATE = [THRESHOLD.room[0], SILL, MID];                       // on the step plate at the doorway
const DOWN = [[LADDER.head + 0.1, 0, MID], [(LADDER.foot + LADDER.head) / 2, 0, MID], [LADDER.foot + 0.3, 0, MID], FOOT];
const OFF = [PORCH.stand[0], 0, MID];
const HEAD = 0.12;                                                  // the top of the head over the eye
// The shut canopy's crown at z along it, between its rows (0 outside it).
const crownAt = (z) => {
  for (let i = 0; i < CANOPY.length - 1; i += 1) {
    const [z0, , c0] = CANOPY[i];
    const [z1, , c1] = CANOPY[i + 1];
    if (z >= z0 && z <= z1) return c0 + ((c1 - c0) * (z - z0)) / (z1 - z0);
  }
  return 0;
};
// Whether the session window (#panel) is up over the view.
const windowUp = (page) => page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
// From inside, facing out of the doorway: walking up to the doors facing them opens them by
// itself, so F is pressed only if they have not started to move, since F toggles them; then the
// whole opening is waited for (the way out is there to walk only once it is open).
async function unshut(page) {
  await face(page, [FOOT[0], 1.6, MID], null);
  const s0 = (await rep(page)).ajar;
  const moving = await until(page, (r) => r.ajar >= 1 || r.ajar > s0 + 0.01, 2500);
  if (moving.timedOut) await key(page, 'KeyF');
  return until(page, (r) => r.ajar >= 0.99, 30000);
}

// At the ladder's foot, facing the cockpit: walking up asks for the canopy and the ladder, and F
// would toggle that ask off again, so F is pressed only when nothing has started to move; then the
// whole opening is waited for.
async function find(page) {
  let open = await until(page, (r) => r.ajar > 0.02, 4000);
  if (open.ajar <= 0.02) await key(page, 'KeyF');
  open = await until(page, (r) => r.ajar >= 0.99, 30000);
  return open;
}
// Round the nose, clear of the cart, to the starboard deck abeam the cockpit, where the doorway's
// plane lies between the eye and the port sill.
const ROUND = [[3.6, 0, 2.6], [3.6, 0, 7.4], [1.6, 0, 11.0], [-1.6, 0, 11.0], [-2.2, 0, 8.6], [-2.4, 0, 5.6], [-2.9, 0, 4.0]];
const REFS = process.env.REFS || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pairs');                               // back on the deck where the porch stands
// Every part a cockpit control is worked by (cockpit.js and seat.js controls).
const PARTS = ['lancer-grab', 'lancer-rail-handle', 'lancer-seat', 'lancer-throttle', 'lancer-nav', 'lancer-canopy-handle', 'lancer-status', 'lancer-radar', 'lancer-comm'];

// A Lancer berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the throttle has somewhere to fly. A
// Lancer some bridge berths elsewhere is taken off its berth in this page only, and so is a ship
// that would stand across the aisle side of its berth. Nothing is written to the bridge or its
// keep.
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
      for (const w of bay.workspaces) if (w.ship && w.slot === partner(at)) { w.ship = null; w.slot = null; }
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

// A point of the hull (its own coordinates: +z the nose) in the hangar.
export const hullToWorld = (page, p) => page.evaluate(([id, q]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((e) => e.id === id);
  const c = sorties.craft(s.key).craft;
  c.updateMatrixWorld(true);
  const v = c.localToWorld(c.position.clone().set(...q));
  return [v.x, v.y, v.z];
}, [SHIP, p]);

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  const { reach, glance } = reacher({ page, wait, press, point, leg, parts: PARTS });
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
  const climb = async (label, area) => {
    const r = await until(page, (x) => !x.going, 20000);
    await wait(400);
    return leg(label, { ok: !r.timedOut }, area);
  };
  // Bring the seated head round to look ahead through the HUD, with the cursor at the view's edge as
  // the owner does (face() turns the walking feet, which the seated view does not follow); true once
  // the HUD's glass is in the middle of the picture.
  const hudAt = () => page.evaluate(() => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene()?.getObjectByName('lancer-hud');   // no scene of the ship's while the take-off is watched from the hangar
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    camera.updateMatrixWorld(true);
    const world = o.getWorldPosition(o.position.clone());
    const c = world.clone().applyMatrix4(camera.matrixWorldInverse);
    const v = world.project(camera);
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, ahead: c.z < 0 && v.z < 1, yaw: Math.atan2(c.x, -c.z), pitch: Math.atan2(c.y, Math.hypot(c.x, c.z)) };
  });
  // Where the view watches the ship from outside (voyage.js: hangar, jump, orbit, ...), or null
  // while it is in the room; and a wait of up to ms for it to come back into the room.
  const watching = () => page.evaluate(() => window.herdrWorld.voyage.report().watch ?? null);
  const backIn = async (ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (!(await watching())) return true;
      await wait(200);
    }
    return false;
  };
  const ahead = async () => {
    const box = await page.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(); return [r.width, r.height]; });
    for (let i = 0; i < 80; i++) {
      const s = await hudAt();
      if (!s) return false;
      if (s.ahead && s.x > 0.35 && s.x < 0.65 && s.y > 0.45 && s.y < 0.75) break;
      // Turn toward the HUD by its bearing from the eye: the cursor at the side it lies on, and at
      // the top or the foot only while it is above or well below the middle of the view.
      const across = s.yaw < -0.08 ? 3 : s.yaw > 0.08 ? box[0] - 3 : box[0] * 0.5;
      const tall = s.pitch > 0.0 ? 3 : s.pitch < -0.3 ? box[1] - 3 : box[1] * 0.5;
      await page.mouse.move(across, tall);
      await wait(Math.abs(s.yaw) > 0.6 || Math.abs(s.pitch) > 0.6 ? 400 : 120);
      await page.mouse.move(box[0] * 0.5, box[1] * 0.5);
      await wait(150);
    }
    await page.mouse.move(box[0] * 0.5, box[1] * 0.5);
    await wait(300);
    const s = await hudAt();
    return !!s && s.ahead && s.x > 0.3 && s.x < 0.7 && s.y > 0.4 && s.y < 0.8;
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
      await press('lancer-seat');
      await wait(1800);
      await windowAway();
    }
    return rep(page);
  };

  if (process.env.BERTH !== SHIP) console.log('berthed in this page', JSON.stringify(await docked(page)));
  // A boarding seats the owner at the helm, the canopy shut over them (interior.boardingArea). The
  // walk in starts from the porch, so first out the way in: up out of the seat, the canopy swinging
  // up, out onto the sill, over the doorway and down the ladder, folded away at its foot, and off to
  // the porch. The seat's latest session's window comes up over the view (voyage.js onSit): it is
  // waited for and put away with Esc before anything else.
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  const onSeat = await until(page, (r) => r.sitting === 'lancer-seat', 15000);
  console.log('helm window put away:', JSON.stringify(await windowAway()));
  await wait(800);
  const aboard = await rep(page);
  // The eye in the hull's own coordinates (the room's are the same), against the shut canopy over
  // the tub: under its crown by a head, inside its rails, between its arches.
  const eye = await page.evaluate(() => { const { camera } = window.herdrWorld; camera.updateMatrixWorld(); const v = camera.getWorldPosition(camera.position.clone()); return [v.x, v.y, v.z]; });
  const crown = crownAt(eye[2]);
  const under = eye[1] > SILL && eye[1] < crown - HEAD && Math.abs(eye[0]) < glassHalf(eye[2]);
  console.log('aboard', JSON.stringify({ seated: !onSeat.timedOut, eye, crown, ajar: aboard.ajar }));
  await leg(`aboard in the helm seat, the eye under the shut canopy (sitting ${aboard.sitting}, eye at ${eye[1].toFixed(2)} under the crown at ${crown.toFixed(2)}, ajar ${aboard.ajar})`, { ok: aboard.sitting === 'lancer-seat' && aboard.where === 'room' && aboard.ajar <= 0.01 && under }, 'seat');
  await shot('lancer-0-aboard');
  // Esc stands the owner up on the seat pad; getting up swings the canopy up and runs the ladder down.
  const up0 = await rise();
  const opened = await until(page, (r) => r.ajar >= 0.99, 30000);
  await leg(`stood up from the seat, the canopy swung up and the ladder run down (${opened.ajar})`, { ok: !up0.sitting && opened.ajar >= 0.99 }, 'seat');
  await reach('lancer-climb-out', 'lancer-rail-handle');
  await climb('out onto the sill by the sill handle', 'sill');
  await leg('out over the doorway onto the step plate', await walkTo(page, [LADDER.head + 0.1, SILL, MID], { label: 'first out', where: 'porch', tol: 0.15 }), 'porch');
  await leg('down the ladder to its foot', await route(page, DOWN, { label: 'first down', tol: 0.3 }), 'porch');
  // On the deck at the ladder's foot, facing the cockpit: F folds the ladder away and lowers the canopy.
  await face(page, [0, SILL + 0.3, MID], null);
  await wait(600);
  if ((await rep(page)).ajar > 0) await key(page, 'KeyF');
  const stowed = await until(page, (r) => r.ajar <= 0, 30000);
  await leg(`at the ladder's foot, F folds the ladder away and lowers the canopy (${stowed.ajar})`, { ok: stowed.ajar <= 0 }, 'porch');
  await leg('porch (the way in), abeam the port side', await walkTo(page, OFF, { label: 'porch', tol: 0.3 }), 'porch');
  await face(page, PORCH.look, null);
  await wait(800);
  await shot('lancer-1-porch');

  // To the ladder's foot; the canopy opened (F, if it is not opening already) and the ladder down.
  await leg('to the foot of the ladder', await walkTo(page, FOOT, { label: 'foot', tol: 0.3 }), 'porch');
  await face(page, [0, SILL + 0.3, MID], null);
  let open = await find(page);
  await leg(`the canopy swings up and the ladder runs down (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await wait(900);
  await shot('lancer-2-ladder-canopy-up');
  // Round the nose to the starboard deck: the open cockpit seen from behind the doorway, as the
  // walker sees it (the canopy opened again with F if it shut on the way), then back to the ladder.
  const round = await route(page, ROUND, { label: 'starboard', tol: 0.35 });
  let side = await until(page, (r) => r.ajar >= 0.99, 1500);
  await face(page, [0, 3.1, 2.45], null);
  if (side.ajar < 0.99) {
    await key(page, 'KeyF');
    side = await until(page, (r) => r.ajar >= 0.99, 10000);
  }
  console.log('starboard deck', JSON.stringify({ reached: round.ok ?? round, feet: side.feet, ajar: side.ajar }));
  await wait(900);
  await shot('lancer-2b-starboard-open');
  await face(page, [0.2, 3.4, 0.6], null);
  await wait(600);
  await shot('lancer-2c-starboard-aft');
  await leg('back round the nose to the ladder', await route(page, [...ROUND].reverse().slice(1).concat([FOOT]), { label: 'back', tol: 0.35 }), 'porch');
  await face(page, [0, SILL + 0.3, MID], null);
  open = await find(page);
  await leg(`the canopy up again at the ladder (${open.ajar})`, { ok: open.ajar >= 0.99 });

  // Up the ladder onto the step plate and the sill.
  await leg('up the ladder', await route(page, UP, { label: 'ladder', tol: 0.25 }));
  await leg('onto the step plate at the doorway', await walkTo(page, PLATE, { label: 'plate', tol: 0.15 }));
  await leg('onto the port sill', await walkTo(page, LANDING.sill, { label: 'sill', where: 'sill', tol: 0.12 }), 'sill');
  const top = await rep(page);
  await leg(`on the sill at its height (${top.feet?.[1]})`, { ok: Math.abs((top.feet?.[1] ?? 0) - SILL) < 0.1 });
  await face(page, [0, 2.35, 2.75], null);
  await wait(900);
  await shot('lancer-3-sill-cockpit');
  await fps(page, 'Lancer: on the sill over the open cockpit');

  // Down into the seat by the grab handle, the seat taken.
  await reach('lancer-climb-in', 'lancer-grab');
  await climb('down into the seat by the grab handle', 'seat');
  await reach('lancer-seat', 'lancer-seat');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat in the seat (${seated.sitting})`, { ok: seated.sitting === 'lancer-seat' });
  console.log('helm window put away:', JSON.stringify(await windowAway()));
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await closePanel(page);
  // Sitting in a seat under a canopy shuts it, as getting up opens it.
  const down = await until(page, (r) => r.ajar <= 0.01, 15000);
  await leg(`the canopy comes down as she sits (ajar ${down.ajar})`, { ok: down.ajar <= 0.01 });

  // From the seat: each screen and the comm pointed at where it is drawn.
  await reach('lancer-status', 'lancer-status', { stand: false });
  await wait(900);
  await reseat();
  await reach('lancer-radar', 'lancer-radar', { stand: false });
  await wait(1500);
  console.log('radar view', JSON.stringify(await page.evaluate(() => window.herdrWorld.voyage.report().view)));
  await reseat();
  await reach('lancer-comm', 'lancer-comm', { stand: false });
  await wait(900);
  const back = await reseat();
  await leg(`in the seat after the screens and the comm (${back.sitting}, ${back.vmode})`, { ok: back.sitting === 'lancer-seat' });

  // The canopy handle on the left sill, pointed at from the seat: the canopy swings up and the seat
  // is shot open; worked again, the canopy comes down, the sill step folds into the wall with the
  // ladder, and the seat is shot shut in, looking ahead.
  await reach('lancer-canopy', 'lancer-canopy-handle', { stand: false });
  const raised = await until(page, (r) => r.ajar >= 0.99, 8000);
  await leg(`canopy opened from the seat by its handle (ajar ${raised.ajar})`, { ok: raised.ajar >= 0.99 });
  await reseat();
  await wait(900);
  await shot('lancer-4-seat');
  await fps(page, 'Lancer: seated, canopy open');
  await reach('lancer-canopy', 'lancer-canopy-handle', { stand: false });
  const shut = await until(page, (r) => r.ajar <= 0.01, 8000);
  await leg(`canopy shut from the seat by its handle (ajar ${shut.ajar})`, { ok: shut.ajar <= 0.01 });
  await reseat();
  await leg('looking ahead through the HUD, canopy shut', { ok: await ahead() });
  await shot('lancer-4b-seat-shut');
  const out = path.resolve(process.argv[4] || '.');
  for (const [n, note] of [['26', 'the panel from the seat, canopy shut'], ['27', 'the screens and stick from the seat'], ['31', 'the panel from the seat']]) {
    console.log('pair', pair(n, path.join(out, 'lancer-4b-seat-shut.png'), { refs: REFS, out: PAIRS, right: `ours ${n}: ${note} (the walker's seated view)` }));
  }

  // The throttle through the gate: take off, the run, orbit; the recall switch home. A ship flown
  // through its windows takes the owner out of the room on take-off to watch it lift and fly out
  // through the mouth from the hangar, and back in for the jump (voyage.js watchOut, watchIn): the
  // lift is shot as the owner sees it from the hangar, the burn and orbit from the seat looking
  // ahead through the HUD once the view is back in the room.
  await reach('lancer-throttle', 'lancer-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 30000);
  console.log('take off', lift.phase);
  let watched = null;
  for (let i = 0; i < 40 && !(watched = await watching()); i += 1) await wait(100);
  await wait(1200);
  await shot('lancer-5-lift');
  await leg(`taken out to watch her lift from the hangar (watching ${watched})`, { ok: watched === 'hangar' });
  const burnt = await until(page, (r) => r.phase === 'jump' || r.phase === 'vortex', 120000);
  console.log('burn', burnt.phase, 'back in the room:', await backIn(20000));
  await leg('looking ahead in the burn', { ok: await ahead() });
  await shot('lancer-6-burn-hud');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttle, the run to the planet, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  console.log('orbit: back in the room:', await backIn(20000));
  await leg('looking ahead in orbit', { ok: await ahead() });
  await closePanel(page);
  await wait(600);
  await shot('lancer-7-orbit-hud');
  console.log('pair', pair('34', path.join(path.resolve(process.argv[4] || '.'), 'lancer-7-orbit-hud.png'), { refs: REFS, out: PAIRS, right: 'ours 34: from the seat in orbit (the walker\'s view)' }));
  await key(page, 'KeyV');
  await wait(2500);
  await shot('lancer-7b-orbit-outside');
  console.log('pair', pair('44', path.join(path.resolve(process.argv[4] || '.'), 'lancer-7b-orbit-outside.png'), { refs: REFS, out: PAIRS, right: 'ours 44: in orbit, seen from outside (V)' }));
  await key(page, 'KeyV');
  await wait(1500);
  await fps(page, 'Lancer: seated in orbit');
  await reach('lancer-nav', 'lancer-nav', { stand: false });
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the recall switch, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  const stood = await rise();
  await leg('stood up from the seat', { ok: !stood.sitting });

  // Out onto the sill by the sill handle, over the doorway, down the ladder and off.
  await reach('lancer-climb-out', 'lancer-rail-handle');
  await climb('out onto the sill by the sill handle', 'sill');
  // Getting up swung the canopy up again; facing out of the doorway, F is pressed only if it has not.
  const again = await unshut(page);
  await leg(`the canopy swings up and the ladder runs down again, from the sill (${again.ajar})`, { ok: again.ajar >= 0.99 });
  await leg('over the doorway onto the step plate', await walkTo(page, PLATE, { label: 'out', tol: 0.15 }));
  await leg('down the ladder', await route(page, DOWN, { label: 'down', tol: 0.3 }), 'porch');
  await leg('off the ladder onto the deck', await walkTo(page, OFF, { label: 'off' }), 'porch');
  const last = await rep(page);
  await leg(`on the deck (${last.feet?.[1]})`, { ok: Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['sill', 'seat']);
};
