// The Falcon's ring corridor by the well passage, its frame rate taken once: the yardstick every
// ship's rooms are held to (within 10%), walked as w-falcon.mjs walks it.
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 node run.mjs "" f-falcon.mjs <outdir>
import { walkTo, route, polar, legs, fps, board, face } from './common.mjs';

const HINGE = [-4.924, 2.07, -3.467];
const OUT = [-0.98476, 0.17391];
const onRamp = (h) => [HINGE[0] + h * OUT[0], 0, HINGE[2] + h * OUT[1]];
const arc = (a0, a1, r, step = 0.25) => {
  const out = [];
  const n = Math.ceil(Math.abs(a1 - a0) / step);
  for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r));
  return out;
};
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];

export default async ({ page, wait, shot }) => {
  const { leg } = legs(page, 'falcon');
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  await leg('to the foot of the ramp', await walkTo(page, onRamp(3.6), { label: 'foot' }));
  await leg('up the ramp', await walkTo(page, onRamp(1.2), { label: 'up', where: 'room' }), 'ramp');
  await leg('up the ramp to its head', await route(page, UP_RAMP, { label: 'head', tol: 0.3 }), 'ramp');
  await leg('into the corridor', await route(page, [polar(-1.5, 6.8), polar(-1.3, 7.45)], { label: 'fore', tol: 0.3 }), 'corridor');
  await leg('round to the well passage', await route(page, [...arc(-1.3, -0.35, 7.45), polar(-0.35, 6.4)], { label: 'to well' }));
  await face(page, polar(-1.6, 7.45, 1.4), 0);
  await wait(700);
  await shot('falcon-ring-corridor');
  await fps(page, 'Falcon: ring corridor by the well passage');
};
