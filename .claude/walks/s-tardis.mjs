// One wide view of each area of the TARDIS's inside, the owner standing in it and looking down
// its length, written to <outdir>/<area>.png. Also records the frame rate of the console room
// (the platform looking past the rotor), the largest area, with its draw calls and triangles.
//
//   PORT=<port> UNCAP=1 BERTH=tardis node run.mjs "" s-tardis.mjs <outdir>
import { walkTo, polar, board, fps, face } from './common.mjs';

const P = (x, y, z) => [x, y, z];
const VIEWS = [
  ['console', P(0, 0, 2.6), P(0, 2.3, -4)],
  ['gallery', polar(-1.4, 5.5, 2.0), P(0, 0.5, 0)],
  ['under', polar(5.1, 3.6, -4), P(0, -3, 0)],
  ['hall', P(0, -1.2, -7.5), P(0, 0.8, -20)],
  ['west', P(-5, -1.2, -20), P(-18, 0.8, -20)],
  ['east', P(5, -1.2, -20), P(18, 0.8, -20)],
  ['loopWest', P(-14, -1.2, -23), P(-14, 0.8, -33)],
  ['loopEast', P(14, -1.2, -23), P(14, 0.8, -33)],
  ['south', P(0, -1.2, -35), P(0, 0.8, -44)],
  ['wardrobe', P(-20.5, -1.2, -20), P(-27, 2, -20)],
  ['library', P(21.5, -1.2, -20), P(28, 2, -27)],
  ['pool', P(27.5, -1.2, -33), P(27.5, -1.5, -42)],
  ['zero', P(0, -1.2, -42.3), P(0, 0, -48)],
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
