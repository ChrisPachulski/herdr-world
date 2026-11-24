// The Hail Mary, walked with held keys on the rebuilt floor plan (design.md): berthed in this page,
// boarded to the porch at the gantry's foot, in through the lift car's gate, up the gantry in the car,
// over the sill into the airlock tube, through the round inner hatch into the control room's drum and
// round it, down the one ladder to the lab and down its length to the xenonite, down to the Medical
// Bay and along its berths, lying on Grace's bed, down to the observation room and its octagonal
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
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, fps } from './common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { berth } = await import(pathToFileURL(path.join(here, 'walk-with-berth.mjs')).href);
const SHIP = 'hailmary';

// Floors of the room (plan.js DECKS), and where a climb steps out on each deck (LAYOUT.ladder.head).
const CAR = 0, TOP = 19.7, CONTROL = 19.7, LAB = 16.5, DORM = 13.3, OBS = 10.1;
const HEAD = [-0.6, 0.62];

export default async ({ page, wait, shot, press }) => {
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await wait(500);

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
  const head = (y) => [HEAD[0], y, HEAD[1]];

  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('porch (the gantry\'s foot)', { ok: true }, 'porch');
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
  for (const id of ['beetles', 'petrovascope', 'centrifuge']) await work(id, 1200);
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
  await work('xenonite', 2600);
  await work('xenonite-wall', 2600);
  await face(page, [0.4, 17.2, -4.0], 0);
  await wait(700);
  await shot('hm-4-lab-xenonite');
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
  await leg('to the ladder head', await walkTo(page, head(DORM), { label: 'dorm head', tol: 0.2 }), 'dorm');
  await climb('down the ladder to the observation room', 'ladder-down-observation', 'observation');
  await leg('to the octagonal window', await walkTo(page, [0.45, OBS, 1.2], { label: 'window' }), 'observation');
  await face(page, [0.45, 11.4, 2.3], 0);
  await wait(900);
  await shot('hm-7-observation-window');
  await fps(page, 'Hail Mary: observation room, at the window');
  await leg('round the room', await route(page, [[-1.0, OBS, -0.9], [-1.0, OBS, 0.4]], { label: 'obs round' }), 'observation');
  await leg('to the ladder head', await walkTo(page, head(OBS), { label: 'obs head', tol: 0.2 }), 'observation');
  await climb('up the ladder to the Medical Bay', 'ladder-up-dorm', 'dorm');
  await climb('up the ladder to the lab', 'ladder-up-lab', 'lab');
  await climb('up the ladder to the control room', 'ladder-up-control', 'control');
  await leg('to the helm', await route(page, [[-0.3, CONTROL, 0.9], [0.45, CONTROL, 0.55]], { label: 'to helm' }), 'control');
  await press('pilot');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${!!seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(600);
  await shot('hm-8-helm');
  await fps(page, 'Hail Mary: seated at the helm');
  await press('drives');
  await until(page, (r) => r.phase === 'jump', 40000);
  await wait(5000);
  await shot('hm-9-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('took off, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2000);
  await closePanel(page);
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
