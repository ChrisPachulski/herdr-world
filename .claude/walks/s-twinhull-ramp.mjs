// The Twinhull's ramp bay and airstair shot from the places their reference frames are taken from:
// the well from the porch as the stair comes down, the stair from its foot, the bay from its aft end
// looking forward at the ladder on the forward bulkhead (frame 20), the hatch over the ladder from
// below (frame 22), the stair's lever, the light switch worked off and on, a door and its placard, and
// the stair from its head. Boarding sets the owner just inside, at the stair head (contract.md,
// Walking in), so out down the stair onto the porch first, F there to send it up and again to
// bring it down, and back in up it as the owner walks in; the frame rate read once in the bay.
// Every measure is twinhull/plan.js's, read from the lane the bridge serves.
//
//   BERTH=twinhull PORT=<port> UNCAP=1 node run.mjs "" s-twinhull-ramp.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, fps, board, face } from './common.mjs';

const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/twinhull/plan.js')).href);
const { STAIR, SILL, LAYOUT, MAIN, CEIL, EYE, PORCH } = P;
const [LX, LZ] = LAYOUT.ladder.at;
const D = LAYOUT.doors.z;

export default async ({ page, wait, shot, press, point }) => {
  const at = async (spot, look, name, pitch = null) => {
    await page.evaluate(([s]) => window.herdrWorld.voyage.goTo(s), [spot]);
    await wait(400);
    await face(page, look, pitch);
    await wait(900);
    return shot(name);
  };
  console.log('board', JSON.stringify(await board(page, wait, 'twinhull')));
  // Out the owner's way: down the stair until the feet cross onto the porch, on to where the porch
  // is stood on, and back past the reach at which walking up lowers the stair by itself (4.2 m from
  // the sill), so it stays as F leaves it while it is watched.
  console.log('out', JSON.stringify(await walkTo(page, [0, 0, PORCH.stand[2]], { label: 'out', where: 'porch' })));
  console.log('back', JSON.stringify(await walkTo(page, [0, 0, SILL[2] + 5.6], { label: 'back', tol: 0.3 })));
  // The stair stays down behind the owner (threshold.far), so F on the porch sends it up.
  await face(page, [0, MAIN, STAIR.hinge[2]]);
  await key(page, 'KeyF');
  const shut = await until(page, (r) => r.ajar <= 0.001, 20000);
  console.log('shut', JSON.stringify({ ajar: shut.ajar, where: shut.where, timedOut: !!shut.timedOut }));
  await wait(1000);
  await shot('ramp-1-porch-shut');
  // F again from the same spot brings it down, watched from the porch as it comes.
  await face(page, [0, MAIN + 0.4, STAIR.hinge[2]]);
  await key(page, 'KeyF');
  await until(page, (r) => r.ajar >= 0.45, 20000);
  await shot('ramp-2-porch-lowering');
  await until(page, (r) => r.ajar >= 0.999, 20000);
  await wait(600);
  await shot('ramp-3-porch-down');
  console.log('ajar', (await rep(page)).ajar);
  console.log('foot', JSON.stringify(await walkTo(page, [0, 0, STAIR.foot + 0.6], { label: 'foot' })));
  await face(page, [0, MAIN + 1.0, STAIR.hinge[2]], 0.3);
  await wait(1500);
  await shot('ramp-4-stair-foot');
  console.log('up', JSON.stringify(await walkTo(page, [0, 0, SILL[2] - 0.3], { label: 'up', where: 'room' })));
  console.log('head', JSON.stringify(await route(page, [[0, 0, STAIR.hinge[2] + 0.2], [0, 0, -1.8]], { label: 'head', tol: 0.3 })));
  console.log('in', JSON.stringify(await rep(page)));
  await at([0, MAIN, -3.15], [0.6, MAIN + 1.0, 4.6], 'ramp-5-bay-forward-20', -0.12);
  await fps(page, 'Twinhull: ramp bay, looking forward over the well');
  await at([-1.9, MAIN, -3.1], [1.0, MAIN + 0.6, 3.6], 'ramp-6-bay-quarter');
  await at([-1.3, MAIN, 4.1], [0.4, MAIN + 0.7, -3.5], 'ramp-7-bay-aft');
  await at([LX, MAIN, LZ - 0.62], [LX, CEIL + 0.4, LZ], 'ramp-8-hatch-22', 1.05);
  await at([LX - 0.3, MAIN, LZ - 1.4], [LX, MAIN + 1.4, LZ], 'ramp-9-ladder');
  await at([1.15, MAIN, -2.45], [LAYOUT.rampLever[0], LAYOUT.rampLever[1], LAYOUT.rampLever[2]], 'ramp-10-lever');
  await at([0.6, MAIN, D + 0.2], [2.23, MAIN + 1.6, D], 'ramp-11-port-door');
  await at([-0.6, MAIN, D + 0.2], [-2.23, MAIN + 1.6, D], 'ramp-12-stbd-door');
  await at([1.45, MAIN, -1.05], [2.23, MAIN + 1.25, -1.48], 'ramp-13-switch');
  console.log('point lights', JSON.stringify(await point('twinhull-bay-lights')));
  await press('bay-lights');
  await wait(1200);
  await at([0, MAIN, -3.15], [0.6, MAIN + 1.0, 4.6], 'ramp-14-bay-dark', -0.12);
  console.log('dark', JSON.stringify(await page.evaluate(() => window.herdrWorld.voyage.report().cabin.pointing)));
  await press('bay-lights');
  await wait(1500);
  await at([0, MAIN, -2.1], [0, 1.2, 2.6], 'ramp-15-stair-head');
  await at([0, MAIN, -2.6], [1.0, MAIN + 0.9, -1.65], 'ramp-16-stair-head-lever');
  console.log('point lever', JSON.stringify(await point('twinhull-ramp-lever')));
  console.log('final', JSON.stringify(await rep(page)), EYE);
};
