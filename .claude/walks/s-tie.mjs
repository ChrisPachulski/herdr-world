// One wide view of each area of the TIE (the porch on the gantry, the boarding tube, the cockpit)
// and the frame rate of the TIE's largest area (the cockpit, seated), with draw calls and triangles.
//
//   PORT=<port> UNCAP=1 BERTH=tie node run.mjs "" s-tie.mjs <shots dir>
import path from 'node:path';
import { walkTo, route, until, legs, fps, board, face, closePanel } from './common.mjs';
import { docked } from './w-tie.mjs';

const { DECK, FLOOR, CY, STAIR } = await import(path.join(process.env.LANE, 'world/ships/tie/plan.js'));
const MID = (STAIR.z0 + STAIR.z1) / 2;
const UP = [[STAIR.foot - 0.6, 0, -6.6], [STAIR.foot - 0.6, 0, MID], [STAIR.foot + 0.4, 0, MID], [-4.8, 0, MID], [STAIR.head - 0.15, 0, MID], [-0.4, 0, -4.8]];

export default async ({ page, wait, shot, press, point }) => {
  const { leg } = legs(page, 'tie');
  await docked(page);
  await board(page, wait, 'tie');
  await face(page, [0, CY, 0], null);
  await wait(800);
  await shot('area-porch-wide');
  await leg('up the stair', await route(page, UP, { label: 'stair', tol: 0.3 }), 'porch');
  await until(page, (r) => r.ajar >= 0.99, 8000);
  await leg('into the housing', await walkTo(page, [0, DECK, -3.3], { label: 'in', where: 'room' }));
  await leg('to the arm', await walkTo(page, [0, DECK, -2.0], { label: 'housing', tol: 0.3 }), 'tube');
  await face(page, [0, DECK + 1.1, 1.5], -0.05);
  await wait(800);
  await shot('area-tube-wide');
  await leg('to the hatch', await walkTo(page, [0, DECK, -0.75], { label: 'arm', tol: 0.25 }), 'tube');
  await face(page, [0, DECK - 0.4, 0.4], -0.5);
  await wait(500);
  await press('tie-ladder-down');
  await until(page, (x) => x.zone === 'cockpit' && !x.going, 20000);
  await closePanel(page);
  await wait(1500);
  await shot('area-cockpit-wide');
  console.log('FPS-LARGEST', JSON.stringify(await fps(page, 'TIE: cockpit, the largest area (seated where the climb ends, looking forward)')));
  await closePanel(page);
  // The Falcon's corridor and cockpit, the reference, are measured by f-fps.mjs straight after: a
  // TIE seated in its ball cannot be dropped into another ship.
};
