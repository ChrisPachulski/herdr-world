// The Naboo royal starship, walked with held keys: up the ventral ramp, round the main hold and its
// controls, aft through the arched doors to the throne room and its controls, forward again to the
// lift by the ramp's slot (the ramp must stay up), up to the cockpit, sit at the helm for 20 s (the
// ramp must stay up), work the helm, fly out and home, the co-pilot's seat, back down, and out down
// the ramp, which opens on the way down to it. If no bridge berths a Naboo starship, one is berthed
// in this page only (walk-with-berth.mjs) before boarding.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-naboo.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, aim } from './common.mjs';
import { berth } from './walk-with-berth.mjs';
const { THRESHOLD, LAYOUT } = await import(path.join(process.env.LANE, 'world/ships/naboo/plan.js'));
const SILL_Z = THRESHOLD.ship[2];                                                   // the doorway on the ramp, in the hull
const DOOR_Z = THRESHOLD.room[2];                                                   // the same in the room
const HEAD_Z = LAYOUT.ramp.head;                                                    // the ramp's head, where it meets the hold's floor
const UP_RAMP = [[0, 0, DOOR_Z - 1.2], [0, 0, 5.0], [0, 0, HEAD_Z + 0.4]];          // up the tread, through the tunnel and the well
const LIFT_CAR = [LAYOUT.lift.at[0], 0, LAYOUT.lift.at[1]];
const HELM_STAND = [0.75, 2.1, 10.3];
const COPILOT_STAND = [-0.75, 2.1, 10.3];
const OFF_LIFT = [2.0, 2.1, 8.4];
const DESKS = [1.6, 0, -1.8];                                                       // beside the aft desk's chair
const TO_BAY = [[-2.3, 0, 2.5], [-3.9, 0, 2.5]];                                    // across the hold, through the bay's opening to the hatch
const TO_CORRIDOR = [[-1.8, 0, -2.4], [-3.3, 0, -2.4], [-4.6, 0, -2.75], [-5.6, 0, -3.6], [-6.1, 0, -4.9], [-6.2, 0, -5.9]];
const TO_STORAGE = [[-6.4, 0, -7.0], [-6.4, 0, -8.6]];
const TO_PASSAGE = [[0, 0, -3.6], [0, 0, -5.6], [0.3, 0, -7.0]];                    // aft through the arch, along the passage to the doors
const TO_THRONE = [[0, 0, -8.8], [1.3, 0, -10.4], [1.3, 0, -11.6]];                 // through the doors, to the white disc

// A Naboo starship docked on some berth: the bridge's, or one berthed in this page only.
export async function docked(page, wait) {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(1500);
  const has = () => page.evaluate(() => window.herdrWorld.sorties.list().some((s) => s.id === 'naboo' && s.state === 'docked'));
  if (await has()) return 'bridge';
  await berth(page, 'naboo');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'naboo' && s.state === 'docked'), null, { timeout: 120000 });
  return 'this page';
}

// The ramp's state, every half second for `seconds`; the most it opened.
async function watch(page, seconds) {
  const seen = [];
  for (let i = 0; i <= seconds * 2; i += 1) {
    seen.push((await rep(page)).ajar);
    if (i < seconds * 2) await page.waitForTimeout(500);
  }
  return { most: Math.max(...seen), seen };
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, 'naboo');
  // Point at a control's part from where the owner is; then work it by its id.
  // Standing, the head is turned a little past the part: the view's crosshair sits over its
  // middle and would take the pointer's events there.
  const reach = async (id, part, { stand = true, must = false, at = part } = {}) => {
    if (stand) {
      await aim(page, part);
      await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw += 0.06; });
    }
    await wait(250);
    const got = await point(at);
    const pointing = got?.pointing ?? null;
    if (must) await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    else console.log(`  pointing at ${part}: ${pointing}`);
    return press(id);
  };
  const rampStays = async (label, seconds) => {
    const { most, seen } = await watch(page, seconds);
    console.log(`  ramp over ${seconds} s: ${seen.join(' ')}`);
    return leg(`${label}: the ramp stays up for ${seconds} s (most open ${most})`, { ok: most === 0 });
  };
  const rise = async () => {
    await closePanel(page);
    await key(page, 'Escape');
    await wait(700);
    if ((await rep(page)).sitting) {
      await key(page, 'Escape');
      await wait(700);
    }
    return rep(page);
  };

  console.log('berth', await docked(page, wait));
  console.log('board', JSON.stringify(await board(page, wait, 'naboo')));
  await leg('porch (the way in)', { ok: true }, 'porch');
  await face(page, [0, 1.6, SILL_Z - 2], 0.1);
  await wait(900);
  await shot('naboo-1-ramp-foot');
  await leg('up the ventral ramp through the doorway', await walkTo(page, [0, 0, SILL_Z - 1.0], { label: 'in', where: 'room' }), 'ramp');
  await leg('up the ramp to the main deck', await route(page, UP_RAMP, { label: 'up', tol: 0.3 }), 'hold');

  // The hold: the ramp control at the ramp's head, the desks and the chair, the droid shaft and its
  // elevator, the hyperdrive bay and its hatch.
  await leg('to the ramp control', await route(page, [[0, 0, 1.0], [1.5, 0, 0.9]], { label: 'ramp control', tol: 0.3 }), 'hold');
  await until(page, (r) => r.ajar === 0 || r.ajar === 1, 8000);                   // the ramp is still swinging shut behind the climb
  // The ramp left part-way (it stops where it was when the owner walked out of its reach on the
  // climb) is first run to an end by the control, so the swing measured is a whole one.
  if ((await rep(page)).ajar % 1 !== 0) {
    await reach('ramp-control', 'naboo-ramp-control');
    await until(page, (r) => r.ajar === 0 || r.ajar === 1, 8000);
  }
  const before = (await rep(page)).ajar;
  await reach('ramp-control', 'naboo-ramp-control');
  const swung = await until(page, (r) => Math.abs(r.ajar - before) === 1, 8000);
  await leg(`ramp control swings the ramp (${before} to ${swung.ajar})`, { ok: Math.abs(swung.ajar - before) === 1 });
  if (swung.ajar === 0) {
    await reach('ramp-control', 'naboo-ramp-control');
    await until(page, (r) => r.ajar === 1, 8000);
  }
  await leg('aft along the port side to the desks', await route(page, [[2.3, 0, 0.6], DESKS], { label: 'desks', tol: 0.3 }), 'hold');
  await face(page, [3.4, 1.0, -1.8], 0);
  await wait(600);
  await shot('naboo-2-hold-desks');
  await leg('the desk chair, sat in', { ok: await reach('hold-bench', 'naboo-hold-bench') });
  await wait(1000);
  const benched = await rep(page);
  await leg(`sat at the desk (${benched.sitting})`, { ok: benched.sitting === 'hold-bench' });
  await leg('stood up from the desk', { ok: !(await rise()).sitting });
  await leg('forward to the droid shaft', await route(page, [[1.2, 0, 0.7], [-1.8, 0, 0.7], [-2.3, 0, 2.2], [-2.3, 0, 4.9]], { label: 'shaft', tol: 0.3 }), 'hold');
  await leg('droid elevator raised', { ok: await reach('hold-droid-lift', 'naboo-hold-droid-control') });
  await wait(2500);
  await shot('naboo-3-droid-shaft');
  await leg('across to the hyperdrive bay and its hatch', await route(page, TO_BAY, { label: 'bay', tol: 0.3 }), 'hyperdrive');
  await leg('hyperdrive generator raised', { ok: await reach('hold-hyperdrive', 'naboo-hold-hyperdrive') });
  await wait(2000);
  await shot('naboo-4-hyperdrive-bay');
  await leg('back out of the bay', await route(page, [[-2.3, 0, 2.5], [-2.0, 0, 0.0]], { label: 'bay out', tol: 0.3 }), 'hold');
  // Aft along the starboard wall and out by the arch into the curved corridor, to the storage bay.
  await leg('through the starboard arch into the corridor', await route(page, TO_CORRIDOR, { label: 'corridor', tol: 0.35 }), 'corridor');
  await shot('naboo-5-corridor');
  await leg('into the storage bay', await route(page, TO_STORAGE, { label: 'storage', tol: 0.35 }), 'storage');
  await face(page, [-6.4, 1.2, -11.0], 0);
  await wait(600);
  await shot('naboo-6-storage');
  await leg('back along the corridor to the hold', await route(page, [...TO_STORAGE.slice().reverse().slice(1), ...TO_CORRIDOR.slice().reverse(), [-1.5, 0, -2.4]], { label: 'corridor back', tol: 0.4 }), 'hold');
  // Aft through the round-headed doorway, along the passage to the throne room's doors.
  await leg('aft through the arch to the passage', await route(page, [[0, 0, -2.4], ...TO_PASSAGE], { label: 'passage', tol: 0.35 }), 'passage');
  await face(page, [0, 1.5, -8.0], 0);
  await leg('throne room doors shut', { ok: await reach('throne-doors', 'naboo-throne-doors') });
  await wait(2000);
  await leg('throne room doors opened again', { ok: await reach('throne-doors', 'naboo-throne-doors') });
  await wait(1500);
  await leg('through the doors to the throne', await route(page, TO_THRONE, { label: 'throne', tol: 0.35 }), 'throne');
  const shutBehind = await until(page, (r) => r.ajar === 0, 8000);
  await leg(`the ramp swung shut behind, well away (${shutBehind.ajar})`, { ok: shutBehind.ajar === 0 });
  await leg('holoprojector played', { ok: await reach('throne-holo', 'naboo-throne-disc') });
  await wait(2500);
  await face(page, [0, 1.6, -16.3], 0.05);
  await wait(800);
  await shot('naboo-7-throne-room');
  await leg('holoprojector ended', { ok: await reach('throne-holo', 'naboo-throne-disc') });
  await leg('to the throne', await walkTo(page, [0.0, 0.2, -14.8], { label: 'dais', tol: 0.35 }), 'throne');
  await leg("the Queen's throne, sat in", { ok: await reach('throne-seat', 'naboo-throne-seat') });
  await wait(1000);
  const throned = await rep(page);
  await leg(`sat on the throne (${throned.sitting})`, { ok: throned.sitting === 'throne-seat' });
  await leg('stood up from the throne', { ok: !(await rise()).sitting });
  await leg('back out of the throne room', await route(page, [[1.3, 0.0, -11.6], [0, 0, -8.8], [0.3, 0, -6.6], [0, 0, -3.6]], { label: 'throne out', tol: 0.4 }), 'hold');

  // Forward up the port side to the lift, beside the ramp's well and over its doorway: the ramp
  // stays up the whole way and while the owner waits there facing forward (the bug).
  await leg('forward up the port side to the lift', await route(page, [[2.3, 0, -1.0], [2.3, 0, 1.0], [2.5, 0, 3.4], [2.5, 0, 5.3]], { label: 'to lift', tol: 0.3 }), 'hold');
  await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw = Math.PI; });
  const r0 = await rep(page);
  console.log(`  by the lift, ${Math.hypot(r0.feet[0] - THRESHOLD.room[0], r0.feet[2] - DOOR_Z).toFixed(2)} m from the doorway in plan, ${(r0.feet[1] - THRESHOLD.room[1]).toFixed(2)} m over its sill`);
  await rampStays('by the lift, facing forward', 5);
  await leg('into the lift car', await walkTo(page, LIFT_CAR, { label: 'car', tol: 0.25 }), 'lift');
  await face(page, [3.1, 1.2, 6.15], 0);
  await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw = 0; });
  await walkTo(page, [3.0, 0, 5.4], { label: 'before the call', tol: 0.25 });
  await reach('hold-lift-up', 'naboo-lift-call');
  const up = await until(page, (r) => !r.going && r.feet[1] > 2, 20000);
  await leg('the lift up to the cockpit', { ok: !up.timedOut && up.zone === 'cockpit' }, 'cockpit');
  await rampStays('arrived in the cockpit', 3);
  await leg('to the pilot\'s seat', await route(page, [OFF_LIFT, [0.75, 2.1, 9.3], HELM_STAND], { label: 'helm', tol: 0.3 }), 'cockpit');
  await face(page, [0.75, 1.0, 11.0], -0.3);
  await reach('cockpit-helm', 'naboo-pilot-seat');
  await wait(1500);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: seated.sitting === 'cockpit-helm' });
  await closePanel(page);
  await rampStays('seated at the helm in the cockpit', 20);
  await shot('naboo-4-helm');

  // The helm, worked from the seat: every control the owner reaches there is pointed at.
  await reach('cockpit-yoke', 'naboo-yoke-pilot', { stand: false, must: true, at: 'naboo-yoke-pilot-reach' });
  await wait(700);
  await reach('cockpit-scope', 'naboo-scope', { stand: false, must: true });
  await wait(1200);
  await closePanel(page);
  await reach('cockpit-hyperdrive', 'naboo-hyperdrive-levers', { stand: false, must: true, at: 'naboo-hyperdrive-reach' });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
  await shot('naboo-5-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the hyperdrive levers, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  // The navigator's rotary is on the pedestal's aft face, behind the seated eye: up, and aft of it.
  await leg('stood up from the helm in orbit', { ok: !(await rise()).sitting });
  await leg('aft of the pedestal', await route(page, [[0.4, 2.1, 9.8], [0, 2.1, 10.2]], { label: 'pedestal', tol: 0.25 }), 'cockpit');
  await reach('cockpit-home', 'naboo-nav-rotary', { must: true });
  const landed = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the navigator\'s rotary, docked', { ok: landed.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await rampStays('docked again, standing in the cockpit', 6);
  await leg('back to the helm stand', await walkTo(page, HELM_STAND, { label: 'helm stand', tol: 0.25 }), 'cockpit');
  await wait(500);
  await leg('across to the co-pilot\'s seat', await walkTo(page, COPILOT_STAND, { label: 'copilot', tol: 0.3 }), 'cockpit');
  await face(page, [-0.75, 1.0, 11.0], -0.3);
  await reach('cockpit-copilot', 'naboo-copilot-seat');
  await wait(1200);
  const co = await rep(page);
  await leg(`sat in the co-pilot's seat (${co.sitting})`, { ok: co.sitting === 'cockpit-copilot' });
  await leg('stood up from the co-pilot\'s seat', { ok: !(await rise()).sitting });

  // Back down and out: the ramp opens as the owner walks down the tread to the doorway.
  await leg('back to the lift', await route(page, [OFF_LIFT, [2.3, 2.1, 7.6]], { label: 'to car', tol: 0.3 }), 'cockpit');
  await face(page, [1.45, 3.3, 7.6], 0);
  await reach('cockpit-lift-down', 'naboo-lift-call-deck');
  const down = await until(page, (r) => !r.going && r.feet[1] < 0.5 && r.zone === 'hold', 20000);
  await leg('the lift down to the main hold', { ok: !down.timedOut }, 'lift');
  await rampStays('off the lift on the main deck', 3);
  await leg('round the slot to the head of the ramp', await route(page, [[2.5, 0, 3.4], [2.3, 0, 0.8], [0, 0, HEAD_Z + 0.4]], { label: 'to head', tol: 0.3 }), 'hold');
  await leg('down the tread toward the doorway', await walkTo(page, [0, 0, DOOR_Z - 1.6], { label: 'down tread', tol: 0.3 }), 'ramp');
  const opened = await until(page, (r) => r.ajar === 1, 8000);
  await leg(`walking down to the doorway opens the ramp (${opened.ajar})`, { ok: opened.ajar === 1 });
  await leg('down the ramp to the porch', await walkTo(page, [0, 0, DOOR_Z + 1.5], { label: 'out', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the ramp', await walkTo(page, [0, 0, SILL_Z + 4.5], { label: 'off', tol: 0.4 }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['ramp', 'hold', 'hyperdrive', 'corridor', 'storage', 'passage', 'throne', 'lift', 'cockpit']);
};
