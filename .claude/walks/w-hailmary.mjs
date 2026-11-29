// The Hail Mary, walked with held keys on the rebuilt floor plan (design.md): berthed in this page,
// boarded into the lift car at the gantry's foot (boardingSpot in floorplan.js), out of its gate to
// the porch the way in and back in through the gate, up the gantry in the car, over the sill into
// the airlock tube, through the round inner hatch into the control room's drum and round it, down
// the one ladder to the lab and down its length to the xenonite, down to the Medical Bay and along
// its berths, lying on Grace's bed, down to the observation room and its octagonal
// window, back up all three ladders, sat at the helm, the burn, orbit, home, stood up, and back out
// the airlock, down the gantry and out through the gate. Every control is worked once; ladders and the
// lift are worked by their controls (act 'go', a climb), as the owner works them. The frame rate is
// taken once in each room.
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 node run.mjs "" w-hailmary.mjs <outdir>
//
// The berth is made here, in the page only (walk-with-berth.mjs), so the walk needs no BERTH; if a
// bridge already berths the Hail Mary, the real one is boarded.
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const rig = process.env.HERDR_WORLD_RIG || (existsSync(path.join(here, 'common.mjs')) ? here : process.cwd());
const { berth } = await import(pathToFileURL(path.join(rig, 'walk-with-berth.mjs')).href);
const { rep, walkTo, route, until, key, legs, board, closePanel: closeOnce, face, aim, fps } = await import(pathToFileURL(path.join(rig, 'common.mjs')).href);
const SHIP = 'hailmary';

// Floors of the room (plan.js DECKS), and where a climb steps out on each deck (LAYOUT.ladder.head).
const CAR = 0, TOP = 19.7, CONTROL = 19.7, LAB = 16.5, DORM = 13.3, OBS = 10.1;
const HEAD = [-0.6, 0.62];

// The reply box keeps focus and its window is positioned fixed (no offsetParent), so common.mjs's
// closePanel counts it closed while it is open and every later stride is swallowed by the window;
// Esc is pressed until the window itself is hidden.
const closePanel = async (page) => {
  await closeOnce(page);
  for (let k = 0; k < 4; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

// Short steps onto a spot a walk overshoots: at 5.5 m/s the feet cover a quarter metre in the time a
// held W takes to come up, and at a low frame rate a walk turns back past its waypoint and stops
// beyond it. Each step holds W for most of the way left, timed in the page by frames, toward the
// spot, until the feet are within `tol` of it (as w-anvil.mjs does).
const nudge = async (page, target, { tol = 0.1, label = '' } = {}) => {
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
};

// From a seat the head turns only by a mouse drag on the canvas (cabin.js: mousedown sets dragging,
// each move turns the head by movement * 0.0022). Drag toward a named part until it is on screen,
// then point at it and say what the hover names.
const reachFromSeat = async (page, point, name) => {
  for (let i = 0; i < 8; i += 1) {
    const err = await page.evaluate((n) => {
      const { voyage, scene, camera } = window.herdrWorld;
      const o = (voyage.scene() ?? scene).getObjectByName(n);
      if (!o) return null;
      o.updateWorldMatrix(true, true);
      const v = o.getWorldPosition(o.position.clone());
      camera.updateMatrixWorld();
      const c = v.applyMatrix4(camera.matrixWorldInverse);
      return { yaw: Math.atan2(c.x, -c.z), pitch: Math.atan2(c.y, Math.hypot(c.x, c.z)) };
    }, name);
    if (!err) return null;
    if (Math.abs(err.yaw) < 0.35 && Math.abs(err.pitch) < 0.25) break;
    await page.mouse.move(640, 400);
    await page.mouse.down();
    await page.mouse.move(640 + err.yaw / 0.0022, 400 - err.pitch / 0.0022, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(200);
  }
  return point(name);
};

export default async ({ page, wait, shot: capture, press, point }) => {
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await wait(500);

  const shot = async (name) => {
    const hide = await page.addStyleTag({ content: '#cockpit, #orbit, #tags, #panel { visibility: hidden !important; }' });
    try {
      await capture(name);
    } finally {
      await hide.evaluate((style) => style.remove());
    }
  };

  const { leg: logLeg, sum } = legs(page, SHIP);
  // A leg inside counts only once the feet are in the room, not on the porch outside it.
  const leg = async (label, got, want = null) => {
    if (want && want !== 'porch' && got.ok !== false) {
      const r = await rep(page);
      if (r.where !== 'room') got = { ...got, ok: false };
    }
    return logLeg(label, got, want);
  };
  const climb = async (label, id, zone, timeout = 25000) => {
    await press(id);
    await wait(400);
    const r = await until(page, (x) => x.zone === zone && !x.going, timeout);
    return leg(label, { ok: r.zone === zone && !r.timedOut }, zone);
  };
  const work = async (id, settle = 1200) => {
    const done = await press(id);
    await wait(settle);
    console.log(`worked ${id}: ${done ? 'yes' : 'NO'}`);
    return done;
  };
  const usePointed = async (part, id, seated = false) => {
    if (!seated) await aim(page, part);
    const spot = await (seated ? reachFromSeat(page, point, part) : point(part));
    if (spot?.pointing !== id || !spot.screen) throw new Error(`Could not reach ${id} by pointing`);
    await page.mouse.click(...spot.screen);
    await wait(360);
  };
  const sampleFeed = async (part, label) => {
    await aim(page, part);
    await fps(page, label + ', first view');
    await fps(page, label + ', warm view');
  };
  const orbitalState = async (state, picture = null) => {
    await key(page, 'KeyV');
    const result = await page.waitForFunction((wanted) => {
      const scene = window.herdrWorld.voyage.scene();
      const craft = scene?.children.find((o) => o.userData.spec?.id === 'hailmary');
      const hull = craft?.userData.parts.exterior;
      if (!hull) return false;
      if (wanted === 'three Beetles clear') return hull.probes.slice(0, 3)
        .every(({ age, craft: probe, dock }) => age !== null && probe.visible && probe.position.distanceTo(dock) > 1);
      return hull.separation === wanted && hull.tethers.every(({ mesh }) => mesh.visible === (wanted === 1));
    }, state, { timeout: 20000 }).catch(() => null);
    if (result) await result.dispose();
    if (result && picture) await shot(picture);
    await key(page, 'KeyV');
    await leg(`orbit confirms ${state === 1 ? 'two taut tethers' : state === 0 ? 'joined hull' : state}`, { ok: !!result });
  };
  const head = (y) => [HEAD[0], y, HEAD[1]];

  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('boarded at the gantry\'s foot, in the lift car', { ok: (await rep(page)).where === 'room' }, 'lift');
  await face(page, [0, 1.7, 9.0], 0);
  await wait(900);
  await shot('hm-0-aboard');
  // Boarding leaves the feet in the car, the gate shut behind; walking up to it opens it, and the
  // owner walks out past the step plate to where the porch's view up the gantry is (PORCH.stand).
  const out = await walkTo(page, [0, CAR, 7.6], { label: 'first out', where: 'porch' });
  await leg('out of the gate onto the porch, the way in', out.ok ? await walkTo(page, [0.8, 0, 8.0], { label: 'porch', tol: 0.3 }) : out, 'porch');
  await face(page, [0, 9, 0], 0.3);
  await wait(900);
  await shot('hm-1-porch');
  await fps(page, 'Hail Mary: porch, looking up the gantry');
  await leg('to the step plate before the gate', await walkTo(page, [0, 0, 5.8], { label: 'step' }));
  await leg('through the gate into the car', await walkTo(page, [0, 0, 3.6], { label: 'gate', where: 'room', tol: 0.2 }), 'lift');
  await leg('to the middle of the car', await walkTo(page, [0, CAR, 5.6], { label: 'car' }), 'lift');
  await leg('up to the call box', await walkTo(page, [0.4, CAR, 4.75], { label: 'call box', tol: 0.3 }), 'lift');
  await climb('up the gantry in the car', 'lift-up', 'lift', 30000);
  await leg('over the sill into the airlock', await route(page, [[0, TOP, 4.4], [0, TOP, 3.4]], { label: 'airlock' }), 'airlock');
  await work('cycle', 1400);
  await face(page, [1.33, 20.6, 3.55], 0);
  await wait(700);
  await shot('hm-2a-airlock-panel');
  await face(page, [0, 20.7, 2.0], 0);
  await wait(700);
  await shot('hm-2-airlock-inner-hatch');
  await leg('through the inner hatch into the control room', await route(page, [[0, TOP, 2.6], [0, CONTROL, 1.9], [0.45, CONTROL, 1.2]], { label: 'inner' }), 'control');
  await leg('to the chair\'s right', await walkTo(page, [0.6, CONTROL, 0.4], { label: 'chair right' }), 'control');
  await face(page, [0, 21.0, -1.75], 0);
  await wait(700);
  await shot('hm-3-control-bank');
  await fps(page, 'Hail Mary: control room, facing the bank');
  for (const id of ['petrovascope', 'centrifuge']) await work(id, 1200);
  await work('mission', 1200);
  await closePanel(page);
  await work('reply', 1200);
  await closePanel(page);
  await wait(400);
  await leg('round to the MISSION screen', await route(page, [[0.3, CONTROL, 0.5], [-0.85, CONTROL, 0.4], [-0.88, CONTROL, -0.45]], { label: 'mission' }), 'control');
  await leg('to the ladder head', await route(page, [[-0.85, CONTROL, 0.3], head(CONTROL)], { label: 'head', tol: 0.2 }), 'control');
  await climb('down the ladder to the lab', 'ladder-down-lab', 'lab');
  await leg('into the lab to the microscope', await route(page, [[0.3, LAB, 0.1], [0.3, LAB, -0.5]], { label: 'microscope' }), 'lab');
  for (let i = 0; i < 3; i += 1) await work('microscope', 1300);
  await leg('down the lab to the xenonite', await route(page, [[-0.6, LAB, -0.5], [-0.6, LAB, -1.6], [-0.4, LAB, -2.1]], { label: 'xenonite' }), 'lab');
  await leg('through the service bay and into the ribbed bore', await route(page, [
    [-0.37, LAB, -3.0], [-0.25, LAB, -3.8], [-0.17, LAB, -4.39], [-0.18, 16.575, -5.4],
  ], { label: 'ribbed bore', tol: 0.16 }), 'lab');
  await face(page, [0.15, 17.45, -2.6]);
  await shot('hm-lab-bore');
  // The selector sets the pod down only where it would not stand on the owner (lab.js: the pod's
  // block, r 0.68 round [0.22, -2.50]), so the owner stands in the aisle forward of its footprint.
  const back = await route(page, [
    [-0.17, 16.575, -4.61], [-0.18, LAB, -4.35], [-0.36, LAB, -3.34], [-0.4, LAB, -2.0],
  ], { label: 'bore return', tol: 0.16 });
  const clear = back.ok ? await nudge(page, [-0.4, LAB, -1.7], { label: 'clear of the pod' }) : back;
  const at = (await rep(page)).feet;
  const off = Math.hypot(at[0] - 0.22, at[2] + 2.5);
  await leg(`back out of the bore to the layout selector, clear of the pod's place (${off.toFixed(2)} m off its middle)`, { ok: !!clear.ok && off > 0.75 }, 'lab');
  await usePointed('hm-lab-layout', 'lab-layout');
  await page.waitForFunction(() => window.herdrWorld.voyage.scene().getObjectByName('hm-lab-pod')?.visible);
  await leg('layout selector exposes the pod', { ok: true }, 'lab');
  await usePointed('hm-lab-layout', 'lab-layout');
  await page.waitForFunction(() => window.herdrWorld.voyage.scene().getObjectByName('hm-lab-partition')?.visible);
  await leg('layout selector exposes the partition', { ok: true }, 'lab');
  await work('xenonite', 2600);
  await work('xenonite-wall', 2600);
  await face(page, [0.4, 17.2, -4.0], 0);
  await wait(700);
  await shot('hm-4-lab-xenonite');
  await usePointed('hm-lab-layout', 'lab-layout');
  await page.waitForFunction(() => !window.herdrWorld.voyage.scene().getObjectByName('hm-lab-partition')?.visible);
  await leg('layout selector reopens the aisle', { ok: true }, 'lab');
  await leg('back up the lab', await route(page, [[-0.6, LAB, -1.6], [-0.6, LAB, -0.5], [0.3, LAB, 0.2]], { label: 'lab back' }), 'lab');
  await face(page, [0, 17.4, -3.0], 0);
  await wait(700);
  await shot('hm-5-lab-length');
  await fps(page, 'Hail Mary: lab, down its length');
  await leg('to the ladder head', await walkTo(page, head(LAB), { label: 'lab head', tol: 0.2 }), 'lab');
  await climb('down the ladder to the Medical Bay', 'ladder-down-dorm', 'dorm');
  await leg('to Grace\'s berth', await route(page, [[0.4, DORM, -1.0], [0.4, DORM, -2.2]], { label: 'grace' }), 'dorm');
  await work('coma', 2400);
  await work('coma', 2400);
  await face(page, [-1.5, 14.2, -2.2], 0);
  await wait(700);
  await shot('hm-6-medbay-berths');
  await fps(page, 'Hail Mary: Medical Bay, facing the berths');
  await press('bed');
  await wait(1800);
  const lying = await rep(page);
  await leg(`lay on Grace's bed (${!!lying.sitting})`, { ok: !!lying.sitting });
  await key(page, 'Escape');
  await wait(900);
  await leg('along the bay to the far wall and back', await route(page, [[0.4, DORM, -3.8], [0.4, DORM, 0.2]], { label: 'bay' }), 'dorm');
  await sampleFeed('hm-medical-feed', 'Hail Mary: physical WC.4 monitor');
  await leg('to the ladder head', await walkTo(page, head(DORM), { label: 'dorm head', tol: 0.2 }), 'dorm');
  await climb('down the ladder to the observation room', 'ladder-down-observation', 'observation');
  await leg('to the octagonal window', await walkTo(page, [0.45, OBS, 1.2], { label: 'window' }), 'observation');
  await face(page, [0.45, 11.4, 2.3], 0);
  await wait(900);
  await shot('hm-7-observation-window');
  await fps(page, 'Hail Mary: observation window, first view');
  await fps(page, 'Hail Mary: observation window, warm view');
  await leg('to the observation monitor', await walkTo(page, [0.25, OBS, 0.82], { label: 'CAM. 1', tol: 0.2 }), 'observation');
  await sampleFeed('hm-observation-monitor', 'Hail Mary: physical observation monitor');
  // The threshold's jambs close the room across z -0.15 to 0.36 but for the gap between x -0.68 and 0.48: the red hatch lies through it.
  await leg('through the threshold to the red hatch and back', await route(page, [[-0.1, OBS, 0.9], [-0.1, OBS, -0.3], [-1.0, OBS, -0.9], [-0.1, OBS, -0.3], [-0.1, OBS, 0.5]], { label: 'obs round' }), 'observation');
  await leg('to the ladder head', await walkTo(page, head(OBS), { label: 'obs head', tol: 0.2 }), 'observation');
  await climb('up the ladder to the Medical Bay', 'ladder-up-dorm', 'dorm');
  await climb('up the ladder to the lab', 'ladder-up-lab', 'lab');
  await climb('up the ladder to the control room', 'ladder-up-control', 'control');
  await leg('to the helm', await route(page, [[-0.3, CONTROL, 0.9], [0.45, CONTROL, 0.55]], { label: 'to helm' }), 'control');
  await face(page, [-0.3, 20.35, -0.3]);
  await wait(300);
  const chair = await point('hm-chair');
  await leg(`chair reachable from where it is sat (pointing ${chair?.pointing})`, { ok: chair?.pointing === 'pilot' });
  await press('pilot');
  await fps(page, 'Hail Mary: helm as the first seated frames draw');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${!!seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(600);
  await shot('hm-8-helm');
  await fps(page, 'Hail Mary: warm seated view with exterior feeds');
  const throttle = await reachFromSeat(page, point, 'hm-throttle');
  await leg(`throttle reachable from the seat (pointing ${throttle?.pointing})`, { ok: throttle?.pointing === 'drives' });
  await press('drives');
  await until(page, (r) => r.phase === 'jump', 40000);
  await wait(5000);
  await shot('hm-9-burn');
  const arrival = await until(page, (r) => r.phase === 'drop', 50000);
  await leg('watched the live arrival burn', { ok: arrival.phase === 'drop' });
  if (arrival.phase === 'drop') await shot('hm-orbital-arrival-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('took off, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2000);
  await closePanel(page);
  await usePointed('hm-centrifuge', 'centrifuge', true);
  await orbitalState(1, 'hm-spin-gravity');
  await usePointed('hm-centrifuge', 'centrifuge', true);
  await orbitalState(0);
  for (let i = 0; i < 3; i += 1) await usePointed('hm-beetles', 'beetles', true);
  await orbitalState('three Beetles clear', 'hm-beetles-launched');
  const navkey = await reachFromSeat(page, point, 'hm-nav-key');
  await leg(`NAV key reachable from the seat (pointing ${navkey?.pointing})`, { ok: navkey?.pointing === 'home' });
  await press('home');
  const docked = await until(page, (r) => r.phase === 'docked', 200000);
  await leg('home on the NAV key, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(900);
  const stood = await rep(page);
  await leg('stood up from the helm', { ok: !stood.sitting }, 'control');
  await leg('to the inner hatch', await route(page, [[0.3, CONTROL, 1.6], [0, CONTROL, 2.2]], { label: 'to inner' }), 'control');
  await leg('through the airlock onto the car', await route(page, [[0, TOP, 3.4], [0, TOP, 4.4], [0, TOP, 5.0]], { label: 'out lock' }), 'lift');
  await climb('down the gantry in the car', 'lift-down', 'lift', 30000);
  await leg('out through the gate', await walkTo(page, [0, CAR, 7.6], { label: 'out', where: 'porch' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['lift', 'airlock', 'control', 'lab', 'dorm', 'observation']);
};
