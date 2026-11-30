// One wide view of each area of the TARDIS's inside, the owner standing in it and looking down
// its length, written to <outdir>/<area>.png. Also records the frame rate of the console room
// (the platform looking past the rotor), the largest area, with its draw calls and triangles.
//
//   PORT=<port> UNCAP=1 BERTH=tardis node run.mjs "" s-tardis.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkTo, polar, board, fps, face } from './common.mjs';

// The measures read from the plan of the worktree the bridge serves (run.mjs sets LANE), so each
// view stands where its area is now.
const { LEVEL, HALL, HUB, CLIMB, WARDROBE, LIBRARY, POOL, ZERO, laid } = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', 'tardis', 'plan.js')).href);
const P = (x, y, z) => [x, y, z];
const L = (x, z, y = LEVEL) => [laid(x, z)[0], y, laid(x, z)[1]];   // a point of the corridors' first layout, where it stands now
const VIEWS = [
  ['console', P(0, 0, 2.6), P(0, 2.3, -4)],
  ['gallery', polar(-1.4, (CLIMB.r0 + CLIMB.r1) / 2, 2.0), P(0, 0.5, 0)],
  ['under', polar(5.1, 3.6, -4), P(0, -3, 0)],
  ['hall', P(0, LEVEL, HALL.from - 1.2), P(0, 0.8, HUB[1])],
  ['west', L(-7.5, -18.8), L(-18, -20, 0.8)],
  ['east', L(7.5, -18.8), L(18, -20, 0.8)],
  ['loopWest', L(-14, -23), L(-14, -33, 0.8)],
  ['loopEast', L(14, -23), L(14, -33, 0.8)],
  ['south', L(0, -35.5), L(0, -44, 0.8)],
  ['wardrobe', P(WARDROBE.at[0] + 3.5, LEVEL, WARDROBE.at[1]), P(WARDROBE.at[0] - 3, 2, WARDROBE.at[1])],
  ['library', P(LIBRARY.at[0] - 6, LEVEL, LIBRARY.at[1] + 4), P(LIBRARY.at[0] + 0.5, 2, LIBRARY.at[1] - 3)],
  ['pool', P(POOL.at[0], LEVEL, POOL.at[1] + POOL.half[1] - 1.5), P(POOL.at[0], -1.5, POOL.at[1] - 3)],
  ['zero', P(0, LEVEL, ZERO.at[1] + 3.2), P(0, 0, ZERO.at[1] - 2.5)],
];

export default async ({ page, wait, shot, stand }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'tardis')));
  await walkTo(page, P(0.52, 0, 3.0), { label: 'to the doors' });
  await walkTo(page, P(0.52, 0.35, 0.3), { label: 'in', where: 'room' });
  await wait(1200);
  for (const [name, at, look] of VIEWS) {
    await stand(at, 0);
    await wait(1200);
    await face(page, look);
    await wait(1500);
    if (name === 'console') await fps(page, 'TARDIS: console room (largest area)');
    await shot(name);
  }
};
