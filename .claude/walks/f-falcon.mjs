// The Falcon's ring corridor in the same rig as s-serenity.mjs, for the frame rate to set beside
// Serenity's largest area: up the ramp to the corridor by the well passage, frames counted, with
// draw calls and triangles.
//
//   PORT=<port> UNCAP=1 node run.mjs "" f-falcon.mjs <outdir>
import { rep, walkTo, route, polar, board, fps } from './common.mjs';

const HINGE = [-4.924, 2.07, -3.467];
const OUT = [-0.98476, 0.17391];
const onRamp = (h) => [HINGE[0] + h * OUT[0], 0, HINGE[2] + h * OUT[1]];
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];
const arc = (a0, a1, r, step = 0.25) => { const out = []; const n = Math.ceil(Math.abs(a1 - a0) / step); for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r)); return out; };

export default async ({ page, wait }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  await walkTo(page, onRamp(3.6), { label: 'foot' });
  await wait(900);
  await walkTo(page, onRamp(1.2), { label: 'up', where: 'room' });
  await route(page, UP_RAMP, { label: 'head', tol: 0.3 });
  await route(page, [polar(-1.5, 6.8), polar(-1.3, 7.45)], { label: 'fore', tol: 0.3 });
  await route(page, [...arc(-1.4, -0.35, 7.45), polar(-0.35, 6.4)], { label: 'to well' });
  console.log('where', JSON.stringify((await rep(page)).zone));
  await fps(page, 'Falcon: ring corridor by the well passage');
};
