// The Endurance walked with held keys, as the film boards her: from the hangar deck up the gantry to
// the hatch in the aft Ranger's top, swung out, and in. The Ranger's airlock (the hatch's switch, shut
// and open again), the pressure door and the cockpit (the co-pilot's seat), through the hub's hatch the
// docking tube, and down the ladder in the spoke to the supply module (the iris door). Then round the
// ring on the level: the crew quarters one way; the other the tunnel (TARS), the cryo-lab (its three
// beds), the corridor, the command module's flight deck, and its comms room (the screen, the RECORD
// key, the seat). Back along the ring and up the ladder; the pilot's seat, and from it the RING SPIN
// lever, the throttles (take off, the wormhole, orbit), EXT CAM (outside, V back in), RING SPIN again,
// RETURN (home, docked). Stand and walk out through the hatch and down the gantry. Every control is
// worked once (the hatch twice, to leave it open). On foot the head turns to a control's part and the
// hover must name it; from a seat the rig's point() puts the pointer on the part where it is drawn,
// the hover must name the control, and a click works it. The berth is made in this page before it
// loads (as walk-with-berth.mjs does), so the walk runs as:
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-endurance.mjs <out>
import path from 'node:path';
import { rep, route, until, key, legs, board, face, fps } from './common.mjs';
import { berthHere } from './berth-here.mjs';

// The window over the view closes with Esc. The rig's closePanel reads a fixed-position window as
// shut (offsetParent is null for it), so the check here is the window's hidden flag.
const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

const SHIP = 'endurance';
const { RING_Y, GANTRY, SILL, RANGER, LAYOUT, TUBE, HATCH_Z } = await import(path.join(process.env.LANE, 'world/ships/endurance/plan.js'));

// Outside, in the hull's metres: the gantry's flight runs from the platform's head down toward +x and
// aft; the walk takes its own line. The climb stops a metre short of the hatch, since walking up to
// it opens it and a stride taken at a low frame rate would carry on in through it.
const onFlight = (t) => [GANTRY.head[0] + GANTRY.dir[0] * t, 0, GANTRY.head[1] + GANTRY.dir[1] * t];
const UP_FLIGHT = [onFlight(GANTRY.long + 0.5), onFlight(GANTRY.long * 0.5), onFlight(1.0), [0.1, 0, -1.2], [0, 0, 0.3]];
const DOWN_FLIGHT = [[0.1, 0, -1.2], onFlight(1.0), onFlight(GANTRY.long * 0.5), onFlight(GANTRY.long + 0.5)];
const HATCH_AT = [0, SILL[1] + 1.0, RANGER.top];

// Inside, in the room's metres: the hatch's sill at the origin, +z into the ship, +x toward the nose.
// Every ring hatchway is at z HATCH_Z; the beds stand in the cryo-lab's way at that line, so the
// walk takes the aft side of them (z 1.5).
const Z = HATCH_Z;
const BED_Z = 1.5;
const TO_COCKPIT = [[1.5, 0, 1.2], [2.3, 0, 1.2]];
const TO_PILOT = [[2.35, 0, 1.2], [2.35, 0, 0.5]];
const TO_TUBE = [[0, 0, 2.0], [0, 0, 2.7], [0, 0, 3.8], [0, 0, TUBE.end - 0.45]];
const FROM_TUBE = [[0, 0, 3.8], [0, 0, 2.7], [0, 0, 1.2]];
const TO_BUNKS = [[1.5, 0, Z], [2.6, 0, Z], [3.6, 0, Z], [4.6, 0, 1.9], [3.2, 0, Z]];
const TO_TUNNEL = [[1.5, 0, Z], [0, 0, Z], [-1.5, 0, Z], [-2.6, 0, Z], [-5.0, 0, Z]];
const TO_TARS = [[-6.7, 0, 2.4]];                         // beside TARS: his sweep is solid floor, so the walk stops at its edge
const TO_CRYO = [[-8.8, 0, Z], [-9.0, 0, BED_Z], [-11.8, 0, BED_Z]];
const THROUGH_CRYO = [[-14.9, 0, BED_Z], [-14.9, 0, Z], [-16.6, 0, Z]];
const TO_LAB = [[-18.0, 0, Z], [-20.5, 0, Z], [-22.6, 0, Z], [-26.0, 0, Z], [-27.7, 0, 2.4]];
const TO_COMMS = [[-29.4, 0, Z], [-30.6, 0, Z], [-32.0, 0, 3.3]];
const BACK = [[-30.6, 0, Z], [-29.4, 0, Z], [-27.0, 0, Z], [-22.6, 0, Z], [-20.5, 0, Z], [-18.0, 0, Z], [-16.6, 0, Z], [-14.9, 0, Z], [-14.9, 0, BED_Z], [-9.0, 0, BED_Z], [-8.8, 0, Z], [-5.0, 0, Z], [-2.6, 0, Z], [-1.5, 0, Z], [0, 0, Z]];

export default async ({ page, wait, shot, press, point }) => {
  // A berth in this page only, unless a bridge berths her already.
  await berthHere(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  console.log('berthed', JSON.stringify(await page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id);
    return { ship: s.id, key: s.key };
  }, SHIP)));

  const { leg, sum } = legs(page, SHIP);
  const go = async (label, points, want = null, opts = {}) => leg(label, await route(page, points, { label, ...opts }), want);

  // Where a part is on screen, in pixels: the middle of what is drawn of it (`mid`), or its origin;
  // null when it is off the view.
  const screenOf = (part, mid = true) => page.evaluate(([n, m]) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene().getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    const v = o.getWorldPosition(o.position.clone());
    let lo = null, hi = null;
    if (m) o.traverse((c) => {
      if (!c.isMesh) return;
      c.geometry.computeBoundingBox();
      const b = c.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const p = v.clone().set(x, y, z).applyMatrix4(c.matrixWorld);
        lo = lo ? lo.min(p) : p.clone();
        hi = hi ? hi.max(p) : p.clone();
      }
    });
    if (lo) v.copy(lo).add(hi).multiplyScalar(0.5);
    v.project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    const box = document.getElementById('view').getBoundingClientRect();
    return [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height];
  }, [part, mid]);
  // Hold the pointer on a part until the hover names the control `id`. The hover is found once a
  // picture, so at a low frame rate it is waited for; the part's place on screen is found again for
  // each try, in case the head was still settling; where an edge of something nearer covers the
  // middle, the pointer tries a few pixels round it. `first` is a spot to try before the rest.
  const settle = async (part, id, first = null) => {
    let pointing = null;
    const offsets = [[0, 0], [0, -10], [10, 0], [-10, 0], [0, 10], [12, -12], [-12, -12]];
    for (const [k, [dx, dy]] of offsets.entries()) {
      for (const mid of [true, false]) {
        const at = k === 0 && mid && first ? first : await screenOf(part, mid);
        if (!at) continue;
        await page.mouse.move(at[0] + dx, at[1] + dy, { steps: 2 });
        const by = Date.now() + 1200;
        do {
          await wait(120);
          pointing = (await rep(page)).pointing;
        } while (pointing !== id && Date.now() < by);
        if (pointing === id) return pointing;
      }
    }
    return pointing ?? 'off screen';
  };
  // On foot: turn the head to the middle of what is drawn of a part, then put the pointer on it, a
  // few pixels off the middle of the view (the crosshair dot there is an element of its own, over
  // the canvas). Gives the control the hover names.
  const pointAt = async (part, id) => {
    const turned = await page.evaluate((n) => {
      const { voyage } = window.herdrWorld;
      const o = voyage.scene().getObjectByName(n);
      if (!o) return false;
      o.updateWorldMatrix(true, true);
      const v = o.getWorldPosition(o.position.clone());
      let lo = null, hi = null;
      o.traverse((c) => {
        if (!c.isMesh) return;
        c.geometry.computeBoundingBox();
        const b = c.geometry.boundingBox;
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          const p = v.clone().set(x, y, z).applyMatrix4(c.matrixWorld);
          lo = lo ? lo.min(p) : p.clone();
          hi = hi ? hi.max(p) : p.clone();
        }
      });
      if (lo) v.copy(lo).add(hi).multiplyScalar(0.5);
      const f = voyage.drive().feet;
      f.yaw = Math.atan2(-(v.x - f.x), -(v.z - f.z));
      f.pitch = Math.atan2(v.y - (f.y + 1.7), Math.hypot(v.x - f.x, v.z - f.z));
      return true;
    }, part);
    if (!turned) return null;
    await wait(400);
    await page.mouse.move(5, 5);
    const at = await screenOf(part);
    return settle(part, id, at ? [at[0] + 9, at[1] + 9] : null);
  };
  // Work a control on foot: point at its part (the hover must name it), then work it.
  const work = async (id, part, want, after = 1200) => {
    const pointing = await pointAt(part, id);
    const done = await press(id);
    await wait(after);
    console.log(`  work ${id}: ${done ? 'worked' : 'NOT WORKED'}, pointing ${JSON.stringify(pointing)}`);
    return leg(`work ${id} (pointed at)`, { ok: !!done && pointing === id }, want);
  };
  const sit = async (id, part, want) => {
    const pointing = await pointAt(part, id);
    await press(id);
    const r = await until(page, (x) => x.sitting === id, 15000);
    await closePanel(page);
    console.log(`  sit ${id}: pointing ${JSON.stringify(pointing)}`);
    return leg(`sit: ${id} (pointed at)`, { ok: r.sitting === id && pointing === id }, want);
  };
  // Where a part is in the view: -1..1 across and up, and whether it is in front of the eye.
  const inView = (part) => page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene().getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    const v = o.getWorldPosition(o.position.clone());
    const local = camera.worldToLocal(v.clone());
    v.project(camera);
    return { x: v.x, y: v.y, front: local.z < 0, right: local.x > 0, up: local.y > 0 };
  }, part);
  // Turn the head in the seat as the owner does, with the cursor held in the band at the edge of
  // the view, until the part stands well inside the view and clear of the seat's card over the
  // lower left; then the cursor goes back to the middle. One way at a time: the cursor at the upper
  // half of a side edge, or right of the middle of the top or bottom edge, never over the card,
  // where the view does not turn. `sx`, `sy` are across and down the view, -1 to 1.
  const turnTo = async (part) => {
    const box = await page.evaluate(() => {
      const b = document.getElementById('view').getBoundingClientRect();
      return { x: b.left, y: b.top, w: b.width, h: b.height };
    });
    const by = Date.now() + 20000;
    for (;;) {
      const v = await inView(part);
      if (!v) return false;
      const sideways = !v.front || Math.abs(v.x) > 0.6;
      const upDown = v.front && Math.abs(v.y) > 0.7;
      if (!sideways && !upDown) break;
      if (Date.now() > by) return false;
      const [sx, sy] = sideways ? [v.right ? 0.98 : -0.98, -0.35] : [0.3, v.up ? -0.98 : 0.98];
      await page.mouse.move(box.x + ((sx + 1) / 2) * box.w, box.y + ((sy + 1) / 2) * box.h, { steps: 2 });
      await wait(100);
    }
    await page.mouse.move(box.x + box.w / 2, box.y + box.h * 0.4, { steps: 2 });
    await wait(200);
    return true;
  };
  // Work a control from the seat as the owner does: the head turned to the part, then the pointer
  // onto it where point() finds it drawn; the hover must name the control, and a click works it.
  // drive.kick, the seconds since a control was last worked, shows that the click took.
  const fromSeat = async (id, part, want = 'command', after = 1200) => {
    await page.mouse.move(640, 300);
    await wait(250);
    // Twice if need be: a turn that ends at the head's reach, or drifts a frame past it at a low
    // frame rate, is taken again from where it stopped.
    let pointing = null;
    for (let tries = 0; tries < 2 && pointing !== id; tries += 1) {
      await turnTo(part);
      await wait(600);
      const spot = await point(part);
      pointing = spot?.pointing === id ? id : await settle(part, id, spot?.screen ?? null);
    }
    let took = false;
    if (pointing === id) {
      await page.mouse.down();
      await page.mouse.up();
      await wait(120);
      took = await page.evaluate(() => window.herdrWorld.voyage.drive().kick < 0.5);
    }
    await wait(after);
    console.log(`  seated ${id}: pointing ${JSON.stringify(pointing)}, ${took ? 'clicked and worked' : 'NOT WORKED'}`);
    return leg(`from the seat: ${id} (pointed at, clicked)`, { ok: pointing === id && took }, want);
  };
  const rise = async (label) => {
    await key(page, 'Escape');
    const r = await until(page, (x) => !x.sitting, 6000);
    return leg(label, { ok: !r.sitting });
  };
  // Open the port by walking up to it facing it; F only if the hatch has not started out by itself.
  const openPort = async (label, at) => {
    await face(page, at, 0.05);
    const a0 = (await rep(page)).ajar;
    await wait(500);
    const a1 = (await rep(page)).ajar;
    const walked = a1 > a0 || a1 > 0.5;
    if (!walked) await key(page, 'KeyF');
    const open = await until(page, (r) => r.ajar > 0.95, 20000);
    return leg(`${label} (${walked ? 'walked up to' : 'F'}, ajar ${(+open.ajar).toFixed(2)})`, { ok: open.ajar > 0.95 });
  };

  // Work a ladder's control on foot: the part pointed at, the climb waited out, and where it lands.
  const climb = async (id, part, want) => {
    const pointing = await pointAt(part, id);
    await press(id);
    await wait(900);
    const r = await until(page, (x) => !x.going, 25000);
    await wait(500);
    console.log(`  climb ${id}: pointing ${JSON.stringify(pointing)}`);
    return leg(`climb ${id} (pointed at)`, { ok: pointing === id && !r.timedOut && !r.going }, want);
  };

  // Board.
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await closePanel(page);
  // The drop lands the owner in the airlock, just inside the hatch (the walk goes out to the platform next).
  await leg('boarded: the drop lands in the airlock', { ok: true }, 'airlock');
  await shot('endurance-1-airlock-landing');

  // Down the gantry to the deck and up again, then to the hatch.
  await go('down the gantry to the deck', DOWN_FLIGHT, 'porch', { tol: 0.35 });
  const deckFeet = await rep(page);
  await leg(`on the hangar deck (feet y ${(+deckFeet.feet?.[1]).toFixed(2)})`, { ok: Math.abs(deckFeet.feet?.[1] ?? 1) < 0.06 });
  await go('up the gantry to the platform', UP_FLIGHT, 'porch', { tol: 0.35 });
  const plat = await rep(page);
  await leg(`on the platform (feet y ${(+plat.feet?.[1]).toFixed(2)})`, { ok: Math.abs((plat.feet?.[1] ?? 0) - GANTRY.deck) < 0.06 });
  await shot('endurance-1-porch');
  await openPort('the hatch swings out', HATCH_AT);
  await go('in through the hatch', [[0, 0, RANGER.top + 0.5]], 'airlock', { where: 'room' });
  await go('into the airlock', [[0, 0, 1.2]], 'airlock');
  await fps(page, 'Endurance: the airlock, just inside the hatch');

  // The airlock: the hatch's switch, shut and open again.
  await go('to the hatch switch', [[-0.45, 0, 0.8]], 'airlock');
  await work('hatch', 'hatchPanel', 'airlock', 600);
  const shut = await until(page, (r) => r.ajar < 0.05, 10000);
  await work('hatch', 'hatchPanel', 'airlock', 600);
  const reopened = await until(page, (r) => r.ajar > 0.95, 10000);
  await leg(`the hatch shut (${(+shut.ajar).toFixed(2)}) and open again (${(+reopened.ajar).toFixed(2)})`, { ok: shut.ajar < 0.5 && reopened.ajar > 0.95 });
  await shot('endurance-2-airlock');

  // Through the pressure door into the cockpit; the co-pilot's seat.
  await go('through the pressure door into the cockpit', TO_COCKPIT, 'cockpit');
  await go('to the co-pilot\'s seat', [[2.35, 0, 1.9]], 'cockpit');
  await sit('copilot', 'copilotSeat', 'cockpit');
  await wait(1000);
  await rise('up from the co-pilot\'s seat');
  await shot('endurance-3-cockpit');
  await go('back through the pressure door', [[1.5, 0, 1.2], [0, 0, 1.2]], 'airlock');

  // Through the hub's hatch, the docking tube, and down the ladder.
  await go('through the hub\'s hatch into the docking tube', TO_TUBE.slice(0, 3), 'tube');
  await fps(page, 'Endurance: the docking tube');
  await go('along the tube to the ladder', TO_TUBE.slice(3), 'tube');
  await climb('down', 'ladderTop', 'junction');
  await shot('endurance-4-supply-module');

  // The supply module: the iris door; the crew quarters.
  await go('to the iris door', [[-0.6, 0, 1.9]], 'junction');
  await work('iris', 'iris', 'junction', 2500);
  await go('through the hatchway into the crew quarters', TO_BUNKS.slice(0, 4), 'bunks');
  await shot('endurance-5-crew-quarters');
  await go('back across the crew quarters', TO_BUNKS.slice(4), 'bunks');

  // The tunnel past the engine and the pod, with TARS; the cryo-lab and its beds.
  await go('into the tunnel', TO_TUNNEL, 'tunnel');
  await go('to TARS', TO_TARS, 'tunnel');
  await work('tars', 'tars', 'tunnel', 3000);
  await go('into the cryo-lab', TO_CRYO.slice(0, 2), 'cryo');
  await go('along the beds', TO_CRYO.slice(2), 'cryo');
  await work('pod1', 'pod1Lid', 'cryo', 2000);
  await work('pod2', 'pod2Lid', 'cryo', 2000);
  await work('pod3', 'pod3Lid', 'cryo', 2000);
  await shot('endurance-6-cryo-lab');
  await fps(page, 'Endurance: the cryo-lab (the largest room)');
  await go('out of the cryo-lab', THROUGH_CRYO, 'corridor');

  // The corridor, the command module's flight deck, its comms room.
  await go('along the corridor', TO_LAB.slice(0, 2), 'corridor');
  await go('into the flight deck', TO_LAB.slice(2), 'lab');
  await shot('endurance-7-flight-deck');
  await go('into the comms room', TO_COMMS, 'comms');
  await work('comms', 'commsScreen', 'comms', 1500);
  await closePanel(page);
  await wait(400);
  await work('record', 'recordKey', 'comms', 1500);
  const box = await page.evaluate(() => [...document.querySelectorAll('textarea, input[type=text]')].filter((el) => el.offsetParent).length);
  console.log(`  reply box open: ${box > 0}; nothing typed, nothing sent`);
  // The session's window is slow to come up over the view; it is closed again once it has.
  await wait(1500);
  await closePanel(page);
  await page.evaluate(() => document.activeElement?.blur?.());
  await wait(500);
  await closePanel(page);
  await sit('commsSeat', 'commsSeat', 'comms');
  await shot('endurance-8-comms-seat');
  await wait(1000);
  await rise('up from the comms seat');

  // All the way back along the ring, and up the ladder.
  await go('back along the ring to the supply module', BACK, 'junction');
  await go('to the ladder', [[0, 0, TUBE.well.at[1] - 0.55]], 'junction');
  await climb('up', 'ladderFoot', 'tube');
  await go('back through the tube to the airlock', FROM_TUBE, 'airlock');
  await go('through the pressure door to the pilot\'s seat', [...TO_COCKPIT, ...TO_PILOT], 'cockpit');
  await sit('pilot', 'pilotSeat', 'cockpit');
  await closePanel(page);
  await wait(1200);
  await shot('endurance-9-pilot-seat');
  await fps(page, 'Endurance: in the pilot\'s seat');

  // From the seat: the spin lever on the berth, then the throttles out.
  await fromSeat('spin', 'spinLever', 'cockpit', 1500);
  await closePanel(page);
  await fromSeat('launch', 'throttles', 'cockpit', 0);
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  if (lift.phase !== 'lift') {
    console.log('  no lift:', JSON.stringify(lift));
    await shot('no-lift');
  }
  await leg('the throttles take her out', { ok: lift.phase === 'lift' });
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await leg('through the wormhole', { ok: true });
  await wait(3000);
  await shot('endurance-10-wormhole');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('out into orbit', { ok: orbit.phase === 'orbit' });
  await wait(1500);
  await closePanel(page);
  await fromSeat('extcam', 'extcamKey', 'cockpit', 2500);
  const looked = await rep(page);
  await leg(`EXT CAM looks outside (view ${looked.view})`, { ok: looked.view === 'outside' });
  await shot('endurance-11-orbit-outside');
  if (looked.view === 'outside') await key(page, 'KeyV');
  await until(page, (r) => r.view === 'inside', 6000);
  await wait(800);
  const back = await rep(page);
  await leg(`back inside in the pilot's seat (view ${back.view})`, { ok: back.view === 'inside' && back.sitting === 'pilot' });
  await fromSeat('spin', 'spinLever', 'cockpit', 2500);
  await closePanel(page);
  await shot('endurance-12-orbit-seat');
  await fromSeat('home', 'returnSwitch', 'cockpit', 600);
  const jumpHome = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jumpHome.phase);
  const docked = await until(page, (r) => r.phase === 'docked', 180000);
  await leg('home through the wormhole, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);

  // Stand and walk back out: through the airlock, out of the hatch, down the gantry.
  await rise('stood up from the pilot\'s seat');
  await go('out of the cockpit to the airlock', [[2.35, 0, 1.2], [1.5, 0, 1.2], [0, 0, 1.2], [0, 0, 0.6]], 'airlock');
  await openPort('the hatch open to go out', [0, 1.2, -1.5]);
  // A mark out past the sill in both measures (the room's, the sill at z 0; the hull's, the sill at
  // z RANGER.top), so the stride that crosses does not turn back in toward it in the other.
  await go('out through the hatch', [[0, 0, -1.0]], 'porch', { where: 'porch' });
  await go('down the gantry to the deck', DOWN_FLIGHT, 'porch', { tol: 0.35 });
  const last = await rep(page);
  await leg(`on the hangar deck again (feet y ${last.feet?.[1]})`, { ok: last.where === 'porch' && Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['airlock', 'cockpit', 'tube', 'junction', 'bunks', 'tunnel', 'cryo', 'corridor', 'lab', 'comms']);
};
