// The TARDIS's way in through its one door, and the wall ladder and the stair up to the gallery
// over the doors' end: boarding sets the owner down just inside the doors (contract.md, "Walking
// in"), so first out through the right-hand door onto the porch and off far enough that the doors
// swing shut, then back up to the box, the doors opened with F, a look in through the right-hand
// door, and in. Across the landing to look back at the doors, down the ramp, round the console and
// down the back steps into the pit, round the pit to the ladder's foot and up the ladder onto the
// landing at the stair's low end, up the stair round the wall to the gallery to look down on the
// room, back down the stair and the ladder, back round the pit and up the back steps, up the ramp
// and out through the door again. Each end of the ladder is pointed at and worked with F, and the
// pointer must name its control.
//
//   PORT=<port> UNCAP=1 BERTH=tardis node run.mjs "" e-tardis-door.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, polar, legs, board, face, aim } from './common.mjs';

// The measures read from the plan of the worktree the bridge serves (run.mjs sets LANE).
const PLAN = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', 'tardis', 'plan.js')).href);
const P = (x, z, y = 0) => [x, y, z];
const { CLIMB, LANDING, HEAD, FOOT, DOORS_Z, WALL, PIT, STAIR, WELL, STRUTS, STEPS, SEAT } = PLAN;
const DOOR_X = PLAN.THRESHOLD.ship[0] + PLAN.THRESHOLD.half / 2;   // the middle of the right-hand door's opening, half of the doorway (both doors) to the right, in the box's metres
const INSIDE_X = PLAN.THRESHOLD.room[0];            // the same in the room's metres
const R = (CLIMB.r0 + CLIMB.r1) / 2;                // the middle of the ladder's landing, the stair and the gallery
const LADDER = PLAN.LADDER.a;                       // the ladder's bearing
const PERCH = PLAN.PERCH.y;                         // the landing at the ladder's head and the stair's foot
const GALLERY = PLAN.GALLERY;                       // the gallery's floor and its end over the doors
const HELM = SEAT.eye[2];
// Round the pit outside the struts, halfway between their girth and the well's head.
const ROUND = (STRUTS[0].r + STRUTS[0].girth + WELL.head + 0.35) / 2;
const arc = (a0, a1, r, step = 0.3) => {
  const out = [];
  const n = Math.ceil(Math.abs(a1 - a0) / step);
  for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r));
  return out;
};
const stair = [CLIMB.foot + 0.06, (2 * CLIMB.foot + CLIMB.head) / 3, (CLIMB.foot + 2 * CLIMB.head) / 3, CLIMB.head - 0.05].map((a) => polar(a, R));
const below = [P(0, STEPS.bottom - 0.3), P(-(STEPS.half + 0.55), STEPS.bottom - 0.58)];   // off the back steps' foot, clear of the cut beside them, between it and the wall
// Round the pit's outer edge past the well's head (its cut reaches WELL.head + 0.12) to the ladder.
const toLadder = [...arc(3.5, 3.85, ROUND), polar(3.85, WELL.head + 0.25), polar(4.06, WELL.head + 0.25), polar(STAIR, WELL.head + 0.25), polar(STAIR + 0.18, WELL.head + 0.3), polar(LADDER - 0.12, 5.3), polar(LADDER, PLAN.LADDER.foot)];
const ajar = (page) => page.evaluate(() => window.herdrWorld.voyage.drive().ajar);

export default async ({ page, wait, shot, point }) => {
  const { leg, sum } = legs(page, 'tardis');
  const boarded = await board(page, wait, 'tardis');
  console.log('board', JSON.stringify(boarded));
  await leg('boarded: set down just inside the doors', { ok: boarded.boarded !== false && boarded.where === 'room' }, 'console');
  await leg('out through the right-hand door to the porch', await walkTo(page, P(INSIDE_X, 12), { label: 'first out', where: 'porch' }), 'porch');
  // Off past where the doors swing shut behind the owner (cabin.js FAR_DOORS, 7 m from the doorway).
  await leg('off the box till the doors swing shut', await walkTo(page, P(DOOR_X, 9), { label: 'off' }), 'porch');
  for (let i = 0; i < 60 && (await ajar(page)) > 0; i += 1) await wait(250);
  await face(page, [0, 2.6, 0], 0.05);
  await wait(800);
  await leg(`the doors shut (ajar ${(await ajar(page)).toFixed(2)})`, { ok: (await ajar(page)) <= 0 }, 'porch');
  await shot('door-1-porch-shut');
  // Back up to the box, and F opens the doors; F is pressed only if they are not already on their
  // way (walking up facing them opens them by itself, and F toggles them).
  await leg('back up to the box', await walkTo(page, P(DOOR_X, 5.6), { label: 'up' }), 'porch');
  await face(page, [0, 2.6, 0], 0.05);
  const a0 = await ajar(page);
  await wait(400);
  const a1 = await ajar(page);
  if (!(a1 > a0) && a1 < 1) await key(page, 'KeyF');
  for (let i = 0; i < 40 && (await ajar(page)) < 1; i += 1) await wait(150);
  await wait(400);
  await leg(`the doors opened from the porch (ajar ${(await ajar(page)).toFixed(2)})`, { ok: (await ajar(page)) >= 1 }, 'porch');
  await shot('door-2-porch-open');
  await leg('in through the right-hand door onto the landing', await walkTo(page, P(DOOR_X, 0.3), { label: 'in', where: 'room' }), 'console');
  await wait(800);
  await leg('across the landing', await walkTo(page, P(0, HEAD + 0.45, LANDING), { label: 'landing' }), 'console');
  await face(page, [0.3, 1.6, DOORS_Z + 0.1], 0);
  await wait(800);
  await shot('door-3-doors-from-inside');

  // Down to the pit: the ramp, round the console by its left side, the back steps.
  await leg('down the ramp onto the platform', await route(page, [P(0, HEAD - 0.2), P(0, FOOT - 0.1), P(0, HELM + 0.6)], { label: 'ramp' }), 'console');
  await leg('round the console by its left side', await route(page, arc(0, -Math.PI, 2.0), { label: 'round' }), 'console');
  await leg('down the back steps into the pit', await route(page, [P(0, STEPS.top + 0.6), ...below], { label: 'steps' }), 'console');
  await leg('round the pit to the ladder foot', await route(page, toLadder, { label: 'to ladder', tol: 0.25 }), 'console');
  await face(page, [0, 1.2, 0], -0.05);
  await wait(800);
  await shot('door-6-ladder-foot');
  await face(page, polar(LADDER, WALL - 0.1, 1.4));
  await wait(600);
  await shot('door-7-ladder-from-pit');

  // The ladder: up it from the pit to the landing at the stair's foot, and down again.
  const climb = async (part, id, test) => {
    await aim(page, part);
    await wait(400);
    const got = await point(part);
    const pointing = got?.pointing ?? null;
    console.log(`${pointing === id ? 'POINTED' : 'NOT POINTED'}  ${part}: ${pointing}`);
    if (pointing === id) await key(page, 'KeyF');
    const r = await until(page, test, 15000);
    return { ok: pointing === id && !r.timedOut, at: r.feet };
  };
  await leg('up the ladder to the stair\'s landing', await climb('tardis-ladder-foot', 'ladder-up', (r) => Math.abs(r.feet[1] - PERCH) < 0.05), 'console');
  await wait(600);
  await face(page, [0, 0.5, 0], -0.2);
  await wait(600);
  await shot('door-8-ladder-head');
  await leg('up the stair to the gallery', await route(page, [polar(LADDER + 0.15, R), ...stair, polar(CLIMB.head + 0.12, R), polar(GALLERY.end - 0.1, R)], { label: 'stair', tol: 0.3 }), 'console');
  await leg('on the gallery', { ok: Math.abs((await rep(page)).feet[1] - GALLERY.y) < 0.05 }, 'console');
  await face(page, [0, 0.5, 0], -0.25);
  await wait(800);
  await shot('door-4-from-gallery');
  await leg('back down the stair to the ladder head', await route(page, [polar(CLIMB.head + 0.12, R), ...stair.slice().reverse(), polar(LADDER + 0.12, R)], { label: 'down', tol: 0.3 }), 'console');
  await leg('down the ladder to the pit', await climb('tardis-ladder-head', 'ladder-down', (r) => Math.abs(r.feet[1] - PIT) < 0.05), 'console');
  await wait(600);

  // Back the way in: round the pit, up the back steps, round the console, up the ramp, out.
  await leg('back round the pit to the back steps', await route(page, [...toLadder.slice(0, -1).reverse(), ...below.slice().reverse()], { label: 'pit back', tol: 0.25 }), 'console');
  await leg('up the back steps onto the platform', await route(page, [P(0, STEPS.bottom + 0.2), P(0, STEPS.top + 0.6)], { label: 'steps up' }), 'console');
  await leg('round the console to the ramp foot', await route(page, [...arc(-Math.PI, -0.3, 2.0), P(0, HELM + 0.6), P(0, FOOT - 0.1)], { label: 'to ramp' }), 'console');
  await leg('up the ramp to the landing', await route(page, [P(0, HEAD - 0.2), P(INSIDE_X, HEAD + 0.45), P(INSIDE_X, DOORS_Z - 0.4)], { label: 'ramp up' }), 'console');
  await wait(1800);  // the doors swing open as the owner stands facing them (cabin.js doorsFollow)
  await leg('out through the door to the porch', await walkTo(page, P(INSIDE_X, 12), { label: 'out', where: 'porch' }), 'porch');
  await leg('away from the box', await walkTo(page, P(DOOR_X, 5.6), { label: 'away' }), 'porch');
  await face(page, [0, 2.6, 0], 0.05);
  await wait(800);
  await shot('door-5-out');
  sum(['console']);
};
