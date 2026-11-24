// The Tug, walked with held keys from where boarding leaves the owner: in the cab, carried up the
// bow stair and through the cab door in one move, nothing asked and no key pressed. Esc from there
// sets them down on the hangar deck inside the berth, facing the Tug; boarded again, they walk out
// through the door, down the bow stair to the hangar deck and back up it, so both ways are proved,
// aft along the catwalk to the cab door, which opens of itself on being faced (no F), through it
// into the cab; aft through the deckhouse to the mess, the bunk room and the companionway landing, down
// the companionway to the engine room and aft into the thrust bay, and back up to the cab; the
// helm seat taken, the throttles to take off, the burn, orbit, the recall home; up from the seat,
// out through the door, along the catwalk, down the stair and off onto the hangar deck. Last, the
// Falcon's corridor is measured in the same browser, for comparing frame rates. The berth is this
// page's own when no bridge berths a Tug. The naive way on and off is e-tug.mjs's.
//
//   cd <dir>/rig && BERTH=tug PORT=<port> UNCAP=1 node run.mjs "" <worktree>/.claude/walks/w-tug.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, closePanel, face, fps } from './common.mjs';

const SHIP = 'tug';
const { PORCH, STAIR, CATWALK, THRESHOLD, LEVEL, LADDER } = await import(path.join(process.env.LANE, 'world/ships/tug/plan.js'));
const MID = (STAIR.x0 + STAIR.x1) / 2;                            // the bow stair's middle line, x
const WALK = (CATWALK.x0 + CATWALK.x1) / 2 + 0.3;                 // along the catwalk, a little off the deckhouse wall
const [DX, , DZ] = THRESHOLD.ship;
const FOOT = [MID, 0, STAIR.foot + 0.5];                          // on the hangar deck at the stair's foot
export const UP = [FOOT, [MID, 0, STAIR.foot - 0.3], [MID, 0, (STAIR.foot + STAIR.head) / 2], [MID, 0, STAIR.head - 0.4], [WALK, 0, STAIR.head - 0.6], [WALK, 0, DZ]];
const DOOR = [DX + 0.45, 0, DZ];                                  // on the catwalk at the door
const IN = [DX - 0.7, 0, DZ];                                     // in the cab, inside the door
const AFT = [[-2.85, 0, 7.5], [-2.85, 0, 5.4], [-2.85, 0, 1.6], [-2.85, 0, -0.9], [(LADDER.x0 + LADDER.x1) / 2, 0, LADDER.top - 0.1]];
const DOWN = [[(LADDER.x0 + LADDER.x1) / 2, 0, LADDER.foot + 0.3], [(LADDER.x0 + LADDER.x1) / 2, 0, LADDER.foot - 0.3], [-1.0, 0, -6.0], [0, 0, -7.6], [0, 0, -8.8]];
const BACK = [[0, 0, -7.6], [-1.0, 0, -6.0], [(LADDER.x0 + LADDER.x1) / 2, 0, LADDER.foot - 0.3], [(LADDER.x0 + LADDER.x1) / 2, 0, LADDER.top - 0.1], [-2.85, 0, -0.9], [-2.85, 0, 1.6], [-2.85, 0, 5.4], [-2.85, 0, 7.5], [-3.0, 0, 8.5]];
const OUT = [DOOR, [WALK, 0, STAIR.head - 0.6], [MID, 0, STAIR.head - 0.4], [MID, 0, (STAIR.foot + STAIR.head) / 2], [MID, 0, STAIR.foot - 0.3], FOOT, [PORCH.exit[0], 0, PORCH.exit[2]]];

export default async ({ page, wait, shot, press }) => {
  const { leg, sum } = legs(page, SHIP);
  // Boarding: one move from the hangar deck into the cab, no key pressed on the way.
  const aboard = async (label) => {
    const started = Date.now();
    const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id), SHIP);
    const r = await until(page, (x) => x.where === 'room', 60000);
    console.log(`BOARD ${label}: ${Date.now() - started} ms`, JSON.stringify({ boarded, where: r.where, zone: r.zone }));
    return r;
  };
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  const inCab = await aboard('first');
  await leg(`boarding carries the owner into the cab (${inCab.feet?.[1]})`, { ok: inCab.zone === 'cab' && Math.abs((inCab.feet?.[1] ?? 0) - LEVEL.upper) < 0.1 }, 'cab');
  await wait(900);
  await shot('tug-1-aboard');

  // Esc from the cab: set down on the hangar deck inside the berth, facing the Tug.
  await key(page, 'Escape');
  await wait(2500);
  const off = await page.evaluate(() => {
    const v = window.herdrWorld.voyage.report();
    const target = document.querySelector('#target');
    return { cabin: v.cabin, vmode: v.vmode ?? v.mode, prompt: target && !target.hidden ? target.textContent : '' };
  });
  console.log('OFF', JSON.stringify(off));
  await leg(`Esc sets the owner down facing the Tug (prompt "${off.prompt}")`, { ok: !/falcon/i.test(off.prompt) });
  await shot('tug-1-off');
  await aboard('again');

  // Out through the door, down the bow stair to the hangar deck.
  await walkTo(page, IN, { label: 'to the door', tol: 0.25 });
  await until(page, (r) => r.ajar >= 0.99, 6000);
  await leg('out through the door onto the landing', await route(page, [DOOR], { label: 'out the door', tol: 0.25 }), 'porch');
  await shot('tug-1-landing');
  await leg('down the bow stair to the hangar deck', await route(page, OUT.slice(1), { label: 'first down', tol: 0.3 }), 'porch');
  await face(page, PORCH.look, null);
  await wait(1200);
  await shot('tug-1-porch');
  await fps(page, 'Tug: on the porch off the bow');

  // Up the bow stair and aft along the catwalk to the door.
  await leg('to the foot of the bow stair, up it and aft along the catwalk', await route(page, UP, { label: 'up', tol: 0.3 }), 'porch');
  const top = await rep(page);
  await leg(`on the catwalk at its height (${top.feet?.[1]})`, { ok: Math.abs((top.feet?.[1] ?? 0) - LEVEL.upper) < 0.1 });
  await face(page, [DX - 0.5, 6.6, DZ], 0);
  await wait(800);
  await shot('tug-2-catwalk-door');
  const open = await until(page, (r) => r.ajar >= 0.99, 6000);
  await leg(`the cab door swings open (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await face(page, [DX - 1.5, 6.6, DZ], 0);
  await wait(900);
  await shot('tug-3-door-open');

  // In through the door, and through the deckhouse and down to the engines and back.
  await leg('through the door into the cab', await route(page, [DOOR, IN], { label: 'in', tol: 0.25 }), 'cab');
  await face(page, [-3.5, 6.6, 12], 0);
  await wait(900);
  await shot('tug-4-cab');
  await fps(page, 'Tug: in the cab');
  await leg('aft through the cab door to the mess', await route(page, AFT.slice(0, 2), { label: 'mess', tol: 0.3 }), 'mess');
  await leg('aft to the bunk room', await route(page, AFT.slice(2, 3), { label: 'bunks', tol: 0.3 }), 'bunks');
  await leg('aft to the companionway landing', await route(page, AFT.slice(3), { label: 'aft', tol: 0.3 }), 'stair');
  await leg('down the companionway into the engine room', await route(page, DOWN.slice(0, 3), { label: 'down', tol: 0.3 }), 'engines');
  await leg('aft to the thrust bay', await route(page, DOWN.slice(3), { label: 'thrust', tol: 0.3 }), 'thrust');
  await fps(page, 'Tug: in the thrust bay');
  await leg('back up through the deckhouse to the cab', await route(page, BACK, { label: 'back', tol: 0.3 }), 'cab');

  // The helm seat, the throttles, the burn, orbit, the recall home.
  await press('tug-helm');
  await wait(2200);
  const seated = await rep(page);
  await leg(`sat in the helm seat (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(900);
  await shot('tug-5-helm');
  await fps(page, 'Tug: in the helm seat');
  await press('tug-throttle');
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 }).catch(() => {});
  await wait(3000);
  await shot('tug-6-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttles, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('tug-7-orbit');
  await press('tug-home');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the recall, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(900);
  if ((await rep(page)).sitting) {
    await key(page, 'Escape');
    await wait(900);
  }
  const stood = await rep(page);
  await leg('stood up from the seat', { ok: !stood.sitting });

  // Out through the door, along the catwalk, down the stair and off.
  await walkTo(page, IN, { label: 'to the door', tol: 0.25 });
  await until(page, (r) => r.ajar >= 0.99, 6000);
  await leg('out through the door, along the catwalk, down the bow stair and off', await route(page, OUT, { label: 'out', tol: 0.3 }), 'porch');
  const last = await rep(page);
  await leg(`on the hangar deck (${last.feet?.[1]})`, { ok: Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  sum(['cab', 'mess', 'bunks', 'stair', 'engines', 'thrust']);

  // The Falcon's corridor in this same browser, the frame-rate yardstick: off the Tug first.
  await key(page, 'Escape');
  await until(page, (r) => r.vmode === 'base', 8000);
  const falcon = await page.evaluate(() => window.herdrWorld.voyage.drop('falcon', 'corridor'));
  if (falcon) {
    await until(page, (r) => r.mode === 'room' || r.where === 'room' || !!r.zone, 60000);
    await wait(2500);
    await fps(page, 'Falcon: corridor (yardstick)');
  } else {
    console.log('FPS Falcon: corridor (yardstick) not measured: no Falcon docked');
  }
};
