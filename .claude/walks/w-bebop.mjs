// The Bebop walked with held keys, as the series boards her: from the hangar deck off the port bow
// up the dock stair to the flight deck, to the hangar gate, F to roll it up, and in. The gate control,
// Jet's Hammerhead (fire the harpoon), Ein on the workbench, Spike's cockpit in the Swordfish II and
// out; aft past Faye's Redtail to the airlock and back; through the pathway to the kitchen (the stove)
// and the living room (the TV, the couch, the gallery stair to the landing, the bonsai); back up the
// catwalk stair over the Hammerhead and through the port door to the bridge (the overhead screens, the
// grid display, the handset, the chart, the low screens, the overhead breakers), Jet's seat at the
// helm and, from the seat, the yoke, the gauges, the throttle, the gate jump, orbit (the radar
// repeater looks outside), the home lever; stand and walk back out through the gate and down the dock
// stair to the hangar deck. Every control is worked at least once. On foot the head turns to a
// control's part and the hover must name it; from the seat the head stays where the seat puts it, the
// rig's point() puts the pointer on the part where it is drawn, the hover must name the control, and a
// click (not press) works it. The berth is made in this page before it loads (as walk-with-berth.mjs
// does), so the walk runs as:
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-bebop.mjs <out>
import { rep, route, until, key, legs, board, face } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'bebop';

// The window over the view closes with Esc, and only while it is open: the panel is a fixed grid
// (offsetParent is null for it), so the page says so on the body (data-panel), and an Esc with none
// open would stand the owner up and out of the ship.
const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => document.body.dataset.panel === 'open');
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

// Outside, in the hull's metres: the dock stair's foot on the hangar deck at z 10.0 and its head at
// z 5.6, the top platform, the planking before the gate (the sill at z 3.0); walked down at the end.
const DOWN_DOCK = [[2.2, 0, 4.3], [3.9, 0, 4.9], [4.6, 0, 6.0], [4.6, 0, 10.1], [4.6, 0, 11.6]];

// Inside, in the room's metres: the gate's sill at the origin, +z out of the gate, port toward +x.
// The aisle runs between the Swordfish II (starboard) and the Hammerhead (port).
const AISLE = 0.0;
const TO_STAIR = [[AISLE, 0, -12.0], [AISLE, 0, -18.9], [4.5, 0, -18.9]];
const UP_STAIR = [[4.5, 0, -17.5], [4.5, 0, -14.0], [4.45, 0, -11.0], [4.45, 0, -5.0]];
const DOWN_STAIR = [[4.45, 0, -9.0], [4.45, 0, -13.0], [4.5, 0, -17.0], [4.5, 0, -18.9], [AISLE, 0, -18.9], [AISLE, 0, -12.0]];

export default async ({ page, wait, shot, press, point }) => {
  // A berth in this page only, unless a bridge berths her already.
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  console.log('berthed', JSON.stringify(await page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id);
    return { ship: s.id, key: s.key };
  }, SHIP)));

  const { leg, sum } = legs(page, SHIP);
  const go = async (label, points, want = null, opts = {}) => leg(label, await route(page, points, { label, ...opts }), want);

  // Turn the head to the middle of what is drawn of a part and put the pointer on it, a few pixels
  // off the middle of the view (the crosshair dot there is an element of its own, over the
  // canvas). Gives the control the hover names. The pointer is first brought in off the edges of
  // the view, where it would go on turning the head away from the part while the turn settles.
  const pointAt = async (part) => {
    await page.mouse.move(640, 300);
    const spot = await page.evaluate((n) => {
      const { voyage, camera } = window.herdrWorld;
      const o = voyage.scene().getObjectByName(n);
      if (!o) return null;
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
      const seated = window.herdrWorld.voyage.report().cabin.sitting;
      if (!seated) {
        // The eye's height from the camera, not the feet: by the gate the eye is still carried at
        // the hull's scale across the doorway (cabin.js stature()), well over 1.7 m.
        const f = voyage.drive().feet;
        f.yaw = Math.atan2(-(v.x - f.x), -(v.z - f.z));
        f.pitch = Math.atan2(v.y - camera.position.y, Math.hypot(v.x - f.x, v.z - f.z));
      }
      return [v.x, v.y, v.z];
    }, part);
    if (!spot) return null;
    await wait(250);
    const screen = await page.evaluate((at) => {
      const { camera } = window.herdrWorld;
      const v = camera.position.clone().set(...at).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
      const box = document.getElementById('view').getBoundingClientRect();
      return [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height];
    }, spot);
    if (!screen) return 'off screen';
    await page.mouse.move(5, 5);
    await page.mouse.move(screen[0] + 9, screen[1] + 9, { steps: 3 });
    await wait(250);
    return (await rep(page)).pointing;
  };
  // Work a control once from where the owner stands in `want`: point at its part (the hover must
  // name it, unless `reach` says it is worked without pointing, as from a seat), then work it.
  const work = async (id, part, want, settle = 1200, reach = true) => {
    const pointing = await pointAt(part);
    const done = await press(id);
    await wait(settle);
    console.log(`  work ${id}: ${done ? 'worked' : 'NOT WORKED'}, pointing ${JSON.stringify(pointing)}`);
    return leg(`work ${id}${reach ? ' (pointed at)' : ''}`, { ok: !!done && (!reach || pointing === id) }, want);
  };
  const sit = async (id, part, want) => {
    const pointing = await pointAt(part);
    await press(id);
    const r = await until(page, (x) => x.sitting === id, 15000);
    await closePanel(page);
    console.log(`  sit ${id}: pointing ${JSON.stringify(pointing)}`);
    return leg(`sit: ${id} (pointed at)`, { ok: r.sitting === id && pointing === id }, want);
  };
  // Work a control from the seat as the owner does: the pointer off the edges of the view (where it
  // turns the head) and then onto the part where point() finds it drawn; the hover must name the
  // control, and a click works it. The cabin's drive.kick, the seconds since a control was last
  // worked, shows that the click took.
  const fromSeat = async (id, part, want = 'bridge', settle = 1200) => {
    await page.mouse.move(640, 300);
    await wait(250);
    const spot = await point(part);
    const pointing = spot?.pointing ?? null;
    let took = false;
    if (pointing === id) {
      await page.mouse.down();
      await page.mouse.up();
      await wait(120);
      took = await page.evaluate(() => window.herdrWorld.voyage.drive().kick < 0.5);
    }
    // The pointer back off the edges, as the owner's hand leaves a control: left on one near the
    // edge of the view (the yoke, the throttle) it goes on turning the head through the jump.
    await page.mouse.move(640, 300);
    await wait(settle);
    console.log(`  seated ${id}: pointing ${JSON.stringify(pointing)} at ${JSON.stringify(spot?.screen?.map((v) => Math.round(v)) ?? null)}, ${took ? 'clicked and worked' : 'NOT WORKED'}`);
    return leg(`from the seat: ${id} (pointed at, clicked)`, { ok: pointing === id && took }, want);
  };
  const rise = async (label) => {
    await key(page, 'Escape');
    const r = await until(page, (x) => !x.sitting, 6000);
    return leg(label, { ok: !r.sitting });
  };

  // Board: the glide to the porch, on the hangar deck off the port bow.
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await closePanel(page);
  // She boards the owner straight into the hangar, a stride inside the gate (the dock stair and the
  // flight deck are walked at the end, out through the gate).
  const landed = await rep(page);
  await leg(`boarded in the hangar behind the gate (gate ${(+landed.ajar).toFixed(2)})`, { ok: landed.where === 'room' }, 'hangar');
  await go('onto the hangar floor', [[0, 0, -1.2]], 'hangar');

  // The gate control on the face wall: shut the gate and roll it up again.
  // Worked from 3.45 m off the sill's middle, so that with a stride's overshoot or a tol short the
  // feet stand past the 2.8 m within which facing the doors asks them open again (cabin.js NEAR_DOORS).
  await go('to the gate control', [[-1.2, 0, -1.0], [-3.3, 0, -1.0]], 'hangar');
  // The gate rolls up at the owner's first step toward it, and its control shuts a gate that is
  // over half up and opens one that is under: it is let finish rolling up before it is worked.
  await until(page, (r) => r.ajar > 0.95, 10000);
  await work('hangar-gate', 'bebop-gate-box', 'hangar', 2200);
  // The control opens a gate under half up and shuts one over: it is let roll down past half first.
  const shut = await until(page, (r) => r.ajar < 0.5, 10000);
  await press('hangar-gate');
  const reopened = await until(page, (r) => r.ajar > 0.95, 10000);
  await leg(`the gate shut (${(+shut.ajar).toFixed(2)}) and up again (${(+reopened.ajar).toFixed(2)})`, { ok: shut.ajar < 0.5 && reopened.ajar > 0.95 });

  // Ein on the workbench, between the Swordfish II's wing and the starboard wall.
  await go('to the workbench', [[-4.0, 0, -1.1], [-5.0, 0, -1.1], [-5.65, 0, -2.5], [-5.65, 0, -3.6]], 'hangar');
  await work('hangar-dog', 'bebop-hangar-dog', 'hangar', 1600);
  await go('back to the aisle', [[-5.65, 0, -2.5], [-5.0, 0, -1.1], [-0.5, 0, -1.1], [AISLE, 0, -3.4]], 'hangar');

  // The Hammerhead's harpoon, from the aisle beside its arm.
  await go('down the aisle beside the Hammerhead', [[AISLE, 0, -6.6]], 'hangar');
  await work('hangar-harpoon', 'bebop-hammerhead-claw', 'hangar', 3000);

  // Spike's cockpit in the Swordfish II, and out again beside it.
  await go('to the Swordfish II\'s boarding step', [[-0.75, 0, -5.65]], 'hangar');
  await sit('hangar-swordfish', 'bebop-swordfish-canopy', 'hangar');
  await wait(1200);
  await rise('out of the Swordfish II');

  // Aft past the Redtail to the airlock and back.
  await go('down the aisle past the Redtail', [[AISLE, 0, -12.0], [AISLE, 0, -18.9]], 'hangar');
  await go('along the end wall to the airlock door', [[-1.5, 0, -19.43], [-5.9, 0, -19.43]], 'hangar');
  await go('into the airlock', [[-5.9, 0, -20.7], [-5.9, 0, -22.0]], 'airlock');
  // Square out of the round door before turning along the end wall: a turn begun while still in the
  // doorway walks into its side.
  await go('back out of the airlock', [[-5.9, 0, -20.7], [-5.9, 0, -19.43]], 'hangar', { tol: 0.15 });
  await go('along the end wall to the aisle', [[-1.5, 0, -19.43], [AISLE, 0, -18.9]], 'hangar');

  // Through the pathway to the kitchen and the living room.
  await go('into the pathway', [[AISLE, 0, -20.8], [AISLE, 0, -24.0]], 'pathway');
  await go('to the kitchen door', [[AISLE, 0, -27.4], [-0.4, 0, -27.4]], 'pathway');
  await go('into the kitchen', [[-1.0, 0, -27.4], [-3.0, 0, -27.9]], 'kitchen');
  await go('to the stove', [[-4.4, 0, -28.3]], 'kitchen');
  await work('kitchen-stove', 'bebop-stove', 'kitchen', 1400);
  await go('back out of the kitchen', [[-3.0, 0, -27.9], [-1.0, 0, -27.4], [AISLE, 0, -27.4]], 'pathway');
  await go('through to the living room\'s platform', [[AISLE, 0, -29.0], [AISLE, 0, -31.0]], 'living');
  await go('down the living-room stair', [[-2.45, 0, -31.3], [-2.45, 0, -32.9], [-2.45, 0, -34.2]], 'living');
  const down = await rep(page);
  await leg(`on the main floor (feet y ${down.feet?.[1]})`, { ok: Math.abs((down.feet?.[1] ?? 0) + 0.9) < 0.05 });

  // The TV, the couch, the gallery landing, the bonsai.
  await go('to the TV', [[-1.35, 0, -34.45]], 'living');
  await work('living-tv', 'bebop-tv', 'living', 1400);
  // Round the TV and down between the couch and the table (the cabinets stand tight behind the
  // couch), to the couch's aft end.
  await go('to the couch', [[-2.0, 0, -34.6], [-2.0, 0, -37.0], [-0.4, 0, -37.02]], 'living');
  await sit('living-couch', 'bebop-couch', 'living');
  await wait(1200);
  await rise('up off the couch');
  await go('to the foot of the gallery stair', [[-2.0, 0, -37.0], [-2.6, 0, -37.0], [-2.6, 0, -38.05]], 'living');
  await go('up the gallery stair', [[-1.0, 0, -38.05], [0.6, 0, -38.05]], 'gallery');
  await go('onto the landing', [[2.7, 0, -37.95]], 'gallery');
  const landing = await rep(page);
  await leg(`on the gallery landing (feet y ${landing.feet?.[1]})`, { ok: Math.abs((landing.feet?.[1] ?? 0) - 1.3) < 0.05 });
  await go('down the gallery stair', [[0.6, 0, -38.05], [-1.0, 0, -38.05], [-2.6, 0, -38.05]], 'living');
  await go('round to the bonsai', [[-2.6, 0, -37.0], [-1.9, 0, -37.0], [-1.9, 0, -33.6], [-1.5, 0, -33.15], [2.4, 0, -33.15], [2.4, 0, -34.4], [2.3, 0, -35.18]], 'living');
  await work('living-bonsai', 'bebop-bonsai', 'living', 1600);
  await go('back to the living-room stair', [[2.4, 0, -34.4], [2.4, 0, -33.15], [-1.5, 0, -33.15], [-2.0, 0, -33.6], [-2.0, 0, -34.2], [-2.45, 0, -34.2]], 'living');
  await go('up the living-room stair', [[-2.45, 0, -32.9], [-2.45, 0, -31.3], [AISLE, 0, -30.9]], 'living');
  const up = await rep(page);
  await leg(`on the platform (feet y ${up.feet?.[1]})`, { ok: Math.abs(up.feet?.[1] ?? 1) < 0.05 });
  await go('back through the pathway', [[AISLE, 0, -29.0], [AISLE, 0, -24.0], [AISLE, 0, -20.8]], 'pathway');
  await go('into the hangar', [[AISLE, 0, -19.0]], 'hangar');

  // Up the catwalk stair over the Hammerhead, across the landing, through the port door to the bridge.
  await go('to the foot of the catwalk stair', TO_STAIR, 'hangar');
  await go('up the catwalk stair', UP_STAIR.slice(0, 3), 'catwalk');
  await go('along the catwalk to the landing', UP_STAIR.slice(3), 'catwalk');
  const cat = await rep(page);
  await leg(`on the catwalk (feet y ${cat.feet?.[1]})`, { ok: Math.abs((cat.feet?.[1] ?? 0) - 4.75) < 0.05 });
  await go('through the bridge door', [[3.3, 0, -5.0], [2.2, 0, -4.9]], 'bridge');

  // Round the bridge: the grid display and the overhead screens, the handset, the chart, the low screens.
  await go('to the grid console', [[1.0, 0, -4.5], [0.3, 0, -3.6], [-1.1, 0, -3.2]], 'bridge');
  await work('bridge-radar', 'bebop-radar', 'bridge', 900);
  await work('bridge-comms', 'bebop-comm-screen', 'bridge', 1500);
  await closePanel(page);
  await wait(400);
  await go('to the helm console', [[0.3, 0, -3.5], [1.2, 0, -3.2], [1.3, 0, -1.8]], 'bridge');
  await work('bridge-handset', 'bebop-handset', 'bridge', 1500);
  const box = await page.evaluate(() => {
    const open = [...document.querySelectorAll('textarea, input[type=text]')].filter((el) => el.offsetParent);
    return open.length;
  });
  console.log(`  reply box open: ${box > 0}; nothing typed, nothing sent`);
  await closePanel(page);
  await page.evaluate(() => document.activeElement?.blur?.());
  await wait(500);
  await go('along the console to the chart', [[1.3, 0, -0.6], [-0.8, 0, -0.6]], 'bridge');
  await work('bridge-chart', 'bebop-chart', 'bridge', 900);
  await work('bridge-drive', 'bebop-main-drive', 'bridge', 1200);
  await work('bridge-home', 'bebop-nav', 'bridge', 900);
  await work('bridge-keypad', 'bebop-keypad', 'bridge', 1600);
  await go('behind the helm seat', [[1.3, 0, -0.6], [1.3, 0, -3.2], [0.2, 0, -3.7]], 'bridge');
  await work('bridge-overhead', 'bebop-overhead', 'bridge', 900);

  // Jet's seat at the helm, beside it to port.
  await go('to the helm seat', [[1.3, 0, -3.2], [1.3, 0, -2.75], [0.95, 0, -2.75]], 'bridge');
  await sit('bridge-helm', 'bebop-helm-seat', 'bridge');
  await shot('helm-seated');
  await fromSeat('bridge-yoke', 'bebop-yoke', 'bridge', 2000);
  await fromSeat('bridge-gauges', 'bebop-gauges', 'bridge', 1000);
  await closePanel(page);

  // From the seat the throttle takes her out: the gate jump, orbit; the radar repeater looks
  // outside; the home lever brings her home.
  await fromSeat('bridge-throttle', 'bebop-throttle', 'bridge', 0);
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  if (lift.phase !== 'lift') {
    console.log('  no lift:', JSON.stringify(lift), JSON.stringify(await page.evaluate(() => ({ report: window.herdrWorld.voyage.report(), panel: [...document.querySelectorAll('#panel, #cockpit, #sessions')].map((el) => [el.id, !el.hidden && !!el.offsetParent]) }))));
    await shot('no-lift');
  }
  await leg('the throttle takes her out', { ok: lift.phase === 'lift' });
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await leg('into the gate', { ok: true });
  await wait(4000);
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('out of the gate into orbit', { ok: orbit.phase === 'orbit' });
  await wait(1500);
  await closePanel(page);
  await fromSeat('bridge-repeater', 'bebop-radar-repeater', 'bridge', 2500);
  const looked = await rep(page);
  await leg(`the radar repeater looks outside (view ${looked.view})`, { ok: looked.view === 'outside' });
  // Outside, nothing in the room is pointed at; V brings the view back in.
  await key(page, 'KeyV');
  await wait(800);
  const back = await rep(page);
  await leg(`back inside at the helm (view ${back.view})`, { ok: back.view === 'inside' && back.sitting === 'bridge-helm' });
  await shot('helm-orbit');
  await fromSeat('bridge-helm-home', 'bebop-home-lever', 'bridge', 600);
  const jumpHome = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jumpHome.phase);
  const docked = await until(page, (r) => r.phase === 'docked', 180000);
  await leg('home through the gate, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);

  // Stand and walk back out: the bridge door, the catwalk stair, the gate, the dock stair.
  await rise('stood up from the helm');
  await go('across the bridge to the door', [[1.3, 0, -3.6], [2.2, 0, -4.9]], 'bridge');
  await go('out onto the landing', [[3.3, 0, -5.0], [4.45, 0, -5.0]], 'catwalk');
  await go('down the catwalk stair', DOWN_STAIR.slice(0, 4), 'hangar');
  await go('along the aisle to the gate', DOWN_STAIR.slice(4).concat([[0, 0, -1.2]]), 'hangar');
  // The gate came down for the jump. Walking up to it rolls it up again; F only if it has not
  // started, and the owner waits under it until it is up.
  await face(page, [0, 2.0, 2.0], 0.05);
  const b0 = (await rep(page)).ajar;
  await wait(400);
  const b1 = (await rep(page)).ajar;
  if (!(b1 > b0 || b1 > 0.5)) await key(page, 'KeyF');
  const raised = await until(page, (r) => r.ajar > 0.95, 20000);
  await leg(`the gate rolls up to go out (${(+raised.ajar).toFixed(2)})`, { ok: raised.ajar > 0.95 });
  // A mark out past the sill in both measures (the room's, the gate at z 0; the hull's, the sill at
  // z 3.0), so the stride that crosses does not turn back in toward it in the other.
  await go('out under the gate', [[0, 0, 5.0]], 'porch', { where: 'porch' });
  await go('across the flight deck and down the dock stair', DOWN_DOCK, 'porch');
  const last = await rep(page);
  await leg(`on the hangar deck again (feet y ${last.feet?.[1]})`, { ok: last.where === 'porch' && Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['hangar', 'catwalk', 'airlock', 'bridge', 'pathway', 'living', 'kitchen', 'gallery']);
};
