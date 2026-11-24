// The TARDIS's way in through its one door, the stair at the doors' end and the wall ladder:
// board, open the doors from the porch and look in through the right-hand door, walk in, look
// back at the doors, climb the stair round the wall to the gallery and look down on the room,
// walk along the gallery to the ladder's head and climb down it to the pit, climb back up, come
// back down the stair and walk out through the door again. Each end of the ladder is pointed at
// and worked with F, and the pointer must name its control.
//
//   PORT=<port> UNCAP=1 BERTH=tardis node run.mjs "" e-tardis-door.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkTo, route, until, key, polar, legs, board, face, aim } from './common.mjs';

// The measures read from the plan of the worktree the bridge serves (run.mjs sets LANE).
const PLAN = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', 'tardis', 'plan.js')).href);
const P = (x, z, y = 0) => [x, y, z];
const DOOR_X = PLAN.DOOR_X;                         // the middle of the right-hand door's opening, in the box's metres
const R = (PLAN.CLIMB.r0 + PLAN.CLIMB.r1) / 2;      // the middle of the stair and gallery's band
const LADDER = PLAN.LADDER.a;                       // the ladder's bearing
const PIT = PLAN.PIT;                               // the pit's floor
const GALLERY = PLAN.GALLERY.y;                     // the gallery's floor
const { CLIMB, LANDING, LANDING_STEP, HEAD, DOORS_Z, WALL } = PLAN;
const step = P(LANDING_STEP.at[0] - 0.12, LANDING_STEP.at[1], LANDING);
const stair = [CLIMB.foot - 0.06, (2 * CLIMB.foot + CLIMB.head) / 3, (CLIMB.foot + 2 * CLIMB.head) / 3, CLIMB.head + 0.05].map((a) => polar(a, R));

export default async ({ page, wait, shot, point }) => {
  const { leg, sum } = legs(page, 'tardis');
  console.log('board', JSON.stringify(await board(page, wait, 'tardis')));
  await face(page, [0, 2.6, 0], 0.05);
  await wait(800);
  await shot('door-1-porch-shut');
  await key(page, 'KeyF');
  await wait(2000);
  await shot('door-2-porch-open');
  await leg('through the right-hand door onto the landing', await walkTo(page, P(DOOR_X, 0.3), { label: 'in', where: 'room' }), 'console');
  await wait(800);
  await leg('across the landing', await walkTo(page, P(0, HEAD + 0.45, LANDING), { label: 'landing' }), 'console');
  await face(page, [0.3, 1.6, DOORS_Z + 0.1], 0);
  await wait(800);
  await shot('door-3-doors-from-inside');
  await leg('to the stair foot', await route(page, [P(-0.9, LANDING_STEP.at[1], LANDING), step], { label: 'step' }), 'console');
  await leg('up the stair to the gallery', await route(page, [...stair, polar(CLIMB.head - 0.25, R), polar(-1.45, R)], { label: 'stair', tol: 0.3 }), 'console');
  await face(page, [0, 0.5, 0], -0.25);
  await wait(800);
  await shot('door-4-from-gallery');
  // The ladder: along the gallery to its head, down it to the pit, and up again.
  const climb = async (part, id, label, test) => {
    await aim(page, part);
    await wait(400);
    const got = await point(part);
    const pointing = got?.pointing ?? null;
    console.log(`${pointing === id ? 'POINTED' : 'NOT POINTED'}  ${part}: ${pointing}`);
    if (pointing === id) await key(page, 'KeyF');
    const r = await until(page, test, 15000);
    return { ok: pointing === id && !r.timedOut, at: r.feet };
  };
  await leg('along the gallery to the ladder head', await route(page, [polar(-1.45, R), polar(LADDER + 0.1, R)], { label: 'gallery', tol: 0.3 }), 'console');
  await leg('down the ladder to the pit', await climb('tardis-ladder-head', 'ladder-down', 'down', (r) => Math.abs(r.feet[1] - PIT) < 0.05), 'console');
  await wait(600);
  await face(page, [0, 1.2, 0], -0.05);
  await wait(800);
  await shot('door-6-ladder-foot');
  await face(page, polar(LADDER, WALL - 0.1, 1.4));
  await wait(600);
  await shot('door-7-ladder-from-pit');
  await leg('up the ladder to the gallery', await climb('tardis-ladder-foot', 'ladder-up', 'up', (r) => Math.abs(r.feet[1] - GALLERY) < 0.05), 'console');
  await wait(600);
  await shot('door-8-ladder-head');
  await leg('back along the gallery to the stair head', await route(page, [polar(-1.45, R), polar(CLIMB.head - 0.25, R)], { label: 'back', tol: 0.3 }), 'console');
  await leg('back down the stair', await route(page, [...stair.slice().reverse(), step, P(-0.8, HEAD + 0.55, LANDING)], { label: 'down', tol: 0.3 }), 'console');
  await leg('out through the door to the porch', await walkTo(page, P(DOOR_X, 12), { label: 'out', where: 'porch' }), 'porch');
  await leg('away from the box', await walkTo(page, P(DOOR_X, 5.6), { label: 'off' }), 'porch');
  await face(page, [0, 2.6, 0], 0.05);
  await wait(800);
  await shot('door-5-out');
  sum(['console']);
};
