// The Falcon's ring corridor frame rate alone (the reference for s-tie.mjs, which cannot berth both
// ships at once: each takes the same lent space's berth).
//
//   PORT=<port> UNCAP=1 node run.mjs "" f-fps.mjs <outdir>
import { walkTo, route, legs, fps, board, face, polar } from './common.mjs';
import { docked } from './w-tie.mjs';

const HINGE = [-4.924, 2.07, -3.467];
const OUT = [-0.98476, 0.17391];
const onRamp = (h) => [HINGE[0] + h * OUT[0], 0, HINGE[2] + h * OUT[1]];
export default async ({ page, wait }) => {
  const { leg } = legs(page, 'falcon');
  await docked(page, 'falcon');                     // this bridge may not berth the Falcon: a berth in this page only
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  await leg('to the foot of the ramp', await walkTo(page, onRamp(3.6), { label: 'foot' }));
  await leg('up the ramp', await walkTo(page, onRamp(1.2), { label: 'up', where: 'room' }), 'ramp');
  await leg('to its head', await route(page, [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]], { label: 'head', tol: 0.3 }), 'ramp');
  await leg('into the corridor', await route(page, [polar(-1.5, 6.8), polar(-1.3, 7.45)], { label: 'fore', tol: 0.3 }), 'corridor');
  await face(page, polar(-1.6, 7.45, 1.4), 0);
  await wait(700);
  for (const n of [1, 2]) console.log('FPS-FALCON', n, JSON.stringify(await fps(page, 'Falcon: ring corridor')));
  // And its cockpit, whose windows draw the hangar again as the TIE's window does.
  console.log('to the cockpit', JSON.stringify(await page.evaluate(() => window.herdrWorld.voyage.goTo('cockpit'))));
  await wait(1500);
  console.log('FPS-FALCON-COCKPIT', JSON.stringify(await fps(page, 'Falcon: cockpit')));
};
