// The Naboo royal starship, walked with held keys: up the ventral ramp, round the main hold and its
// controls, aft through the arched doors to the throne room and its controls, forward again to the
// lift by the ramp's slot (the ramp must stay up), up to the cockpit, sit at the helm for 20 s (the
// ramp must stay up), work the helm, fly out and home, the co-pilot's seat, back down, and out down
// the ramp, which opens on the way down to it. If no bridge berths a Naboo starship, one is berthed
// in this page only (walk-with-berth.mjs) before boarding.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-naboo.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, face, aim } from './common.mjs';
import { berth } from './walk-with-berth.mjs';
const { THRESHOLD, RAMP_ROOM } = await import(path.join(process.env.LANE, 'world/ships/naboo/plan.js'));
const SILL_Z = THRESHOLD.ship[2];                                                   // the doorway on the ramp, in the hull
const DOOR_Z = THRESHOLD.room[2];                                                   // the same in the room
const HEAD_Z = RAMP_ROOM.head;                                                    // the ramp's head, where it meets the hold's floor
const { AREAS } = await import(path.join(process.env.LANE, 'world/ships/naboo/corridor.js'));
const CORRIDOR = AREAS.find(({ id }) => id === 'corridor');
const UP_RAMP = [[0, 0, DOOR_Z - 1.2], [0, 0, 5.0], [0, 0, HEAD_Z + 0.4]];          // up the tread, through the tunnel and the well
// Every route below is a straight run the plan's own walkStep takes without catching on a wall or a block.
const AT_CONTROL = [[0, 0, 2.3], [2.0, 0, 2.3]];                                    // aft of the well, along the port side to the ramp control's post
const TO_DESK = [[2.4, 0, 3.4], [1.79, 0, 5.54]];                                   // forward along the port strip to the desk chair
const TO_BAY = [[2.0, 0, 2.3], [-1.9, 0, 2.3], [-1.9, 0, 3.4], [-1.9, 0, 4.6], [-4.1, 0, 4.6]];   // back round the well's aft end, to the hyperdrive bay and its panel
const BAY_OUT = [[-1.9, 0, 4.6], [-1.9, 0, 3.4], [-1.9, 0, 2.5]];                   // out of the bay to the lift's call
const LIFT_CAR = [-3.15, 0, 2.9];                                                   // the car's middle, over the main deck
const TO_CORRIDOR = [[-2.4, 0, 2.9], [-1.9, 0, 2.5], [-1.9, 0, 3.4], [-1.9, 0, 4.6], [-2.8, 0, 5.6], [-3.0, 0, 6.3], [-3.6, 0, 6.9], CORRIDOR.spawn.at];

const TO_STORAGE = [CORRIDOR.anchors.storage.at, [-6.6, 0, 5.2], [-6.5, 0, 3.4]];
const FROM_STORAGE = [[-6.6, 0, 5.2], [-5.75, 0, 6.55], [-4.6, 0, 6.92], [-3.6, 0, 6.9], [-3.0, 0, 6.3], [-2.8, 0, 5.6], [-1.9, 0, 4.6], [-1.9, 0, 3.4], [-1.9, 0, 2.3]];
// The hold's floor stops at the ramp's well: the ramp's head (x 0, z 1.3 to 1.7) is the ramp's and
// the cockpit's, so a walk back to the hold ends on the hold's own deck, by the well's aft end.
// The cockpit's door from the hold is a strip 0.5 m wide for the feet (x -2.5 to -2.0, z 0.2 to 1.1),
// reached from the ramp's head along a strip 0.38 m deep (z 1.17 to 1.55); both are taken down their
// middles, each turn stood on exactly (snug below), so no stride carries the feet into a jamb.
const DOOR_STRIP = [[-2.25, 0, 1.36], [-2.25, 0, -0.5], [-2.0, 0, -1.2]];
const TO_HELM = [[0, 0, 2.3], [0, 0, 1.36], ...DOOR_STRIP, [0.75, 0, -1.23]];       // round the well's aft end, onto the ramp's head, the cockpit's forward door, along its starboard strip beside the dash, to the helm
const HELM_STAND = [0.75, 0, -1.23];
const COPILOT_STAND = [-0.75, 0, -1.23];
const NAV_STAND = [0, 0, -0.9];                                                     // aft of the pedestal, at the navigator's rotary
const TO_PASSAGE = [[0, 0, -2.4], [0, 0, -4.75]];
const TO_THRONE = [[0, 0, -6.4], [0, 0, -8.0], [1.4, 0, -8.6], [1.4, 0, -9.0]];
const TO_SEAT = [[1.4, 0, -10.4], [0, 0, -10.4], [0, 0.18, -11.0]];
const TO_DROID = [[-5.3, 0, -10.6], [-7.0, 0, -10.6], [-7.0, 0, -9.6], [-7.0, 0, -9.0]];   // aft room of the throne room's port door, the astromech bay
const BACK_TO_HOLD = [[-7.0, 0, -9.6], [-7.0, 0, -10.6], [-5.3, 0, -10.6], [0, 0, -8.0], [0, 0, -4.75], [0, 0, -2.4]];
const BACK_THROUGH = [...DOOR_STRIP].reverse().concat([[0, 0, 1.36], [0, 0, 1.9]]);   // out of the cockpit's door onto the ramp's head, clear of the cockpit's floor

// The panel over the view, shut with Escape while it is shown, as the rig's own closePanel does; kept
// here for the probe walks that import it with docked.
export const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

// Walking runs at 5.5 m/s and the page is read only every few strides, so a tight waypoint can be
// passed by a quarter metre before W is let go. Each step here holds W for most of the way left,
// timed in the page by frames, toward the spot, until the feet are within `tol` of it.
async function nudge(page, target, { tol = 0.08, label = '' } = {}) {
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
}

// A route walked to each waypoint, then stood on it exactly before turning for the next.
async function snug(page, points, { tol = 0.12, label = '' } = {}) {
  for (const [i, p] of points.entries()) {
    const got = await walkTo(page, p, { tol, label: `${label}#${i}` });
    const on = got.ok ? await nudge(page, p, { label: `${label}#${i}` }) : got;
    if (!on.ok) return on;
  }
  const r = await rep(page);
  return { ok: true, at: r.feet, where: r.where };
}

// A Naboo starship docked on some berth: the bridge's, or one berthed in this page only.
export async function docked(page, wait) {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 20000 }).catch(() => {});   // a bridge with no live space lists none: the berth below makes one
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

export default async ({ page, wait, shot, press, point, where }) => {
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
  const boarded = await board(page, wait, 'naboo');
  console.log('board', JSON.stringify(boarded));
  await leg('boarded (the ramp takes the owner in from the berth)', { ok: boarded.boarded === true });
  await face(page, [0, 1.6, SILL_Z - 2], 0.1);
  await wait(900);
  await shot('naboo-1-ramp-foot');
  await leg('up the ventral ramp through the doorway', await walkTo(page, [0, 0, SILL_Z - 1.0], { label: 'in', where: 'room' }), 'ramp');
  await leg('up the ramp to the main deck', await route(page, UP_RAMP, { label: 'up', tol: 0.3 }), 'hold');

  // The hold: the ramp control by the head of the ramp, the desks and the chair, the lift and the
  // astromech call, the hyperdrive bay and its panel.
  await leg('to the ramp control', await route(page, AT_CONTROL, { label: 'ramp control', tol: 0.3 }), 'hold');
  await until(page, (r) => r.ajar === 0 || r.ajar === 1, 8000);                   // the ramp is still swinging shut behind the climb
  if ((await rep(page)).ajar % 1 !== 0) {
    await reach('ramp-control', 'naboo-ramp-control');
    await until(page, (r) => r.ajar === 0 || r.ajar === 1, 8000);
  }
  const before = (await rep(page)).ajar;
  await reach('ramp-control', 'naboo-ramp-control');
  const swung = await until(page, (r) => Math.abs(r.ajar - before) === 1, 8000);
  await leg(`ramp control swings the ramp (${before} to ${swung.ajar})`, { ok: Math.abs(swung.ajar - before) === 1 });
  await leg('forward along the port side to the desks', await route(page, TO_DESK, { label: 'desks', tol: 0.3 }), 'hold');
  await face(page, [3.4, 1.0, 5.54], 0);
  await wait(600);
  await shot('naboo-2-hold-desks');
  await leg('the desk chair, sat in', { ok: await reach('hold-bench', 'naboo-hold-bench') });
  await wait(1000);
  const benched = await rep(page);
  await leg(`sat at the desk (${benched.sitting})`, { ok: benched.sitting === 'hold-bench' });
  await leg('stood up from the desk', { ok: !(await rise()).sitting });
  await leg('across to the hyperdrive bay and its panel', await route(page, TO_BAY, { label: 'bay', tol: 0.3 }), 'hyperdrive');
  await leg('hyperdrive generator raised', { ok: await reach('hold-hyperdrive', 'naboo-hold-hyperdrive') });
  await wait(2000);
  await shot('naboo-3-hyperdrive-bay');
  await leg('back out of the bay to the lift', await route(page, BAY_OUT, { label: 'bay out', tol: 0.3 }), 'hold');
  // The lift: into the car, out again, then its call; down to the lower landing and up again.
  await leg('into the lift car', await walkTo(page, LIFT_CAR, { label: 'car', tol: 0.25 }), 'lift');
  await wait(400);
  await leg('out of the lift car', await walkTo(page, [-1.9, 0, 2.5], { label: 'car out', tol: 0.3 }), 'hold');
  await face(page, [-2.37, 1.2, 2.3], 0);
  await reach('hold-lift-up', 'naboo-lift-call');
  const down = await until(page, (r) => !r.going && r.feet[1] < -2, 20000);
  await leg('the lift down to the lower landing', { ok: !down.timedOut }, 'lower-lift');
  await wait(1200);
  await shot('naboo-4-lower-lift');
  await reach('cockpit-lift-down', 'naboo-lift-call-deck');
  const upAgain = await until(page, (r) => !r.going && r.feet[1] > -0.5 && r.zone === 'hold', 20000);
  await leg('the lift up to the main hold', { ok: !upAgain.timedOut }, 'hold');
  await rampStays('off the lift on the main deck', 3);
  // Out by the starboard arch into the curved corridor, to the storage bay.
  const corridor = await route(page, TO_CORRIDOR, { label: 'corridor', tol: 0.22 });
  await leg('through the starboard arch into the corridor', { ok: corridor.ok && (await rep(page)).zone === 'corridor' }, 'corridor');
  await shot('naboo-5-corridor');
  await leg('into the storage bay', await route(page, TO_STORAGE, { label: 'storage', tol: 0.4 }), 'storage');
  await face(page, [-6.5, 1.2, 1.0], 0);
  await wait(600);
  await shot('naboo-6-storage');
  // Down the hold's starboard strip to its deck by the well's aft end, each turn stood on: a corner
  // cut toward the ramp's head catches the post at the well's starboard edge (x -1.5 to -1.2, aft of z 2.55).
  const back = await route(page, FROM_STORAGE.slice(0, -3), { label: 'corridor back', tol: 0.4 });
  await leg('back along the corridor to the hold', back.ok ? await snug(page, FROM_STORAGE.slice(-3), { label: 'well end', tol: 0.15 }) : back, 'hold');

  // The cockpit, on the main deck aft of the ramp's head: the helm worked from the seat, the flight,
  // the co-pilot's seat and the navigator's rotary.
  await leg('into the cockpit to the pilot\'s seat', await snug(page, TO_HELM, { label: 'helm' }), 'cockpit');
  await face(page, [0.75, 1.0, 5.0], -0.3);
  await reach('cockpit-helm', 'naboo-pilot-seat');
  await wait(1500);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: seated.sitting === 'cockpit-helm' });
  await closePanel(page);
  await rampStays('seated at the helm in the cockpit', 20);
  await shot('naboo-7-helm');

  // The helm, worked from the seat: every control the owner reaches there is pointed at.
  await closePanel(page);
  const yoke = await point('naboo-yoke-reach');
  await leg('pointed at the yoke while seated at the helm', { ok: yoke?.pointing === 'cockpit-yoke' });
  if (yoke?.pointing === 'cockpit-yoke') await page.keyboard.press('f');
  await wait(700);
  let disc = await point('naboo-scope');
  if (disc?.screen && disc.pointing !== 'cockpit-scope') {                          // the yoke's hub hangs over the scope's lower middle: the owner aims a little higher
    await page.mouse.move(disc.screen[0], disc.screen[1] - 60);
    await wait(150);
    disc = { ...disc, pointing: (await where()).pointing };
  }
  await leg('pointed at the centre of the scope while seated', { ok: disc?.pointing === 'cockpit-scope' });
  if (disc?.pointing === 'cockpit-scope') await page.keyboard.press('f');
  await wait(1200);
  await closePanel(page);
  await reach('cockpit-hyperdrive', 'naboo-hyperdrive-levers', { stand: false, must: true });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  // Out of the hangar to the jump; the sortie's own state is logged while it lifts, so a ship that
  // never leaves its berth says where it stuck.
  for (let s = 0; s < 120; s += 10) {
    const gone = await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 10000, polling: 20 }).then(() => true, () => false);
    if (gone) break;
    console.log('  lifting', s + 10, 's:', JSON.stringify(await page.evaluate(() => {
      const s = window.herdrWorld.sorties.list().find((e) => e.id === 'naboo');
      return { phase: window.herdrWorld.voyage.drive().phase, sortie: s ? { state: s.state, key: s.key } : null };
    })));
  }
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 1000, polling: 20 });
  await wait(1400);
  await shot('naboo-8-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the hyperdrive levers, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await leg('stood up from the helm in orbit', { ok: !(await rise()).sitting });
  await leg('aft of the pedestal', await route(page, [[0, 0, -1.26], NAV_STAND], { label: 'pedestal', tol: 0.25 }), 'cockpit');
  await reach('cockpit-home', 'naboo-nav-rotary', { must: true });
  const landed = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the navigator\'s rotary, docked', { ok: landed.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await rampStays('docked again, standing in the cockpit', 6);
  await leg('back to the helm stand', await walkTo(page, HELM_STAND, { label: 'helm stand', tol: 0.25 }), 'cockpit');
  await wait(500);
  await leg('across to the co-pilot\'s seat', await walkTo(page, COPILOT_STAND, { label: 'copilot', tol: 0.3 }), 'cockpit');
  await face(page, [-0.75, 1.0, 5.0], -0.3);
  await reach('cockpit-copilot', 'naboo-copilot-seat');
  await wait(1200);
  const co = await rep(page);
  await leg(`sat in the co-pilot's seat (${co.sitting})`, { ok: co.sitting === 'cockpit-copilot' });
  await leg('stood up from the co-pilot\'s seat', { ok: !(await rise()).sitting });

  // Aft along the centre line: the lobby, the throne room's doors and the throne room.
  await leg('aft through the cockpit to the lobby', await route(page, [NAV_STAND, ...TO_PASSAGE], { label: 'passage', tol: 0.35 }), 'passage');
  await face(page, [0, 1.5, -8.0], 0);
  await leg('throne room doors shut', { ok: await reach('throne-doors', 'naboo-throne-doors') });
  await wait(2000);
  await leg('throne room doors opened again', { ok: await reach('throne-doors', 'naboo-throne-doors') });
  await wait(1500);
  await leg('through the doors to the throne room', await route(page, TO_THRONE, { label: 'throne', tol: 0.35 }), 'throne');
  const shutBehind = await until(page, (r) => r.ajar === 0, 8000);
  await leg(`the ramp swung shut behind, well away (${shutBehind.ajar})`, { ok: shutBehind.ajar === 0 });
  await leg('holoprojector played', { ok: await reach('throne-holo', 'naboo-throne-disc') });
  await wait(2500);
  await face(page, [0, 1.6, -12.0], 0.05);
  await wait(800);
  await shot('naboo-9-throne-room');
  await leg('holoprojector ended', { ok: await reach('throne-holo', 'naboo-throne-disc') });
  await leg('to the throne', await route(page, TO_SEAT, { label: 'dais', tol: 0.35 }), 'throne');
  await leg("the Queen's throne, sat in", { ok: await reach('throne-seat', 'naboo-throne-seat') });
  await wait(1000);
  const throned = await rep(page);
  await leg(`sat on the throne (${throned.sitting})`, { ok: throned.sitting === 'throne-seat' });
  await leg('stood up from the throne', { ok: !(await rise()).sitting });

  // The astromech bay off the throne room's port side, and its lift.
  await leg('through the throne room to the astromech bay', await route(page, [[0, 0, -10.4], ...TO_DROID], { label: 'astromech', tol: 0.4 }), 'astromech');
  await shot('naboo-10-astromech-bay');
  await leg('astromech lift called', { ok: await reach('hold-droid-lift', 'naboo-astromech-lift-call') });
  await wait(3000);
  await leg('astromech lift returned to the bay', { ok: await reach('hold-droid-lift', 'naboo-astromech-lift-call') });
  await wait(3000);
  // The platform's floor is a strip 0.32 m across (x -6.79 to -6.47) past the bay's own: stood on in its middle.
  const deckEnd = await route(page, [[-7.0, 0, -8.9]], { label: 'droid lift', tol: 0.2 });
  await leg('onto the astromech lift platform', deckEnd.ok ? await snug(page, [[-6.63, 0, -8.83]], { label: 'droid lift', tol: 0.2 }) : deckEnd, 'droid-lift');
  const aft = await route(page, BACK_TO_HOLD, { label: 'back to head', tol: 0.3 });
  await leg('back through the throne room and the cockpit to the ramp head', aft.ok ? await snug(page, BACK_THROUGH, { label: 'cockpit door' }) : aft, 'ramp');

  // Down the tread and out: the ramp opens as the owner walks down to the doorway.
  await leg('down the tread toward the doorway', await walkTo(page, [0, 0, DOOR_Z - 1.6], { label: 'down tread', tol: 0.3 }), 'ramp');
  const opened = await until(page, (r) => r.ajar === 1, 8000);
  await leg(`walking down to the doorway opens the ramp (${opened.ajar})`, { ok: opened.ajar === 1 });
  await leg('down the ramp to the porch', await walkTo(page, [0, 0, DOOR_Z + 1.5], { label: 'out', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the ramp', await walkTo(page, [0, 0, SILL_Z + 4.5], { label: 'off', tol: 0.4 }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['ramp', 'hold', 'hyperdrive', 'corridor', 'storage', 'passage', 'throne', 'astromech', 'droid-lift', 'lift', 'lower-lift', 'cockpit']);
};
