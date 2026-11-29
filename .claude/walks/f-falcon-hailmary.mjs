// The Falcon's ring corridor by the well passage, its frame rate taken once: the yardstick every
// ship's rooms are held to (within 10%), walked as w-falcon.mjs walks it.
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 node run.mjs "" f-falcon-hailmary.mjs <outdir>
import { route, polar, legs, fps, board, face } from './common.mjs';
import path from 'node:path';

const { RING } = await import(path.join(process.env.LANE, 'world/ships/falcon/plan.js'));

const arc = (a0, a1, r, step = 0.25) => {
  const out = [];
  const n = Math.ceil(Math.abs(a1 - a0) / step);
  for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r));
  return out;
};
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];

export default async ({ page, wait, shot }) => {
  const { leg, sum } = legs(page, 'falcon');
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  // Boarding sets the owner down inside at the foot of the ramp (boardingSpot in floorplan.js).
  await leg('boarded, at the foot of the ramp', { ok: true }, 'ramp');
  await leg('up the ramp to its head', await route(page, UP_RAMP, { label: 'head', tol: 0.3 }), 'ramp');
  await leg('into the corridor', await route(page, [polar(-1.5, 6.8), polar(-1.3, 7.45)], { label: 'fore', tol: 0.3 }), 'corridor');
  // Round the ring to where the well passage leaves it, then looking back along the corridor.
  await leg('round to the well passage', await route(page, arc(-1.3, -0.35, RING.mid), { label: 'to well' }), 'corridor');
  await face(page, polar(-0.79, RING.mid, 1.42), 0);
  await wait(700);
  await shot('falcon-ring-corridor');
  await fps(page, 'Falcon: ring corridor by the well passage');
  sum(['ramp', 'corridor']);
};
