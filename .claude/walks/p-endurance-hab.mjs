// The cryo-lab and the crew quarters shot from the camera places of frames 23 to 27, written to
// <outdir>/<NN>.png. Run with a page-local berth from the rig folder:
//
//   BERTH=endurance PORT=<port> UNCAP=1 node run.mjs "" p-endurance-hab.mjs <outdir>
import { board, route } from './common.mjs';

const RY = -9.93;   // the ring level's floor, in the room's metres

// [name, feet [x, z], look at [x, y over the floor, z]]
const SHOTS = [
  ['23', [2.7, 2.3], [4.8, 1.3, 4.0]],
  ['23b', [3.0, 5.2], [5.4, 1.1, 4.4]],
  ['24', [-12.0, 2.15], [-12.0, 1.2, 0.4]],
  ['24b', [-8.7, 1.6], [-13.0, 1.4, 0.4]],
  ['26', [-11.8, 2.05], [-11.8, 0.6, 3.2]],
  ['27', [-11.8, 4.9], [-11.8, 1.5, 6.0]],
];

export default async ({ page, wait, shot, press, stand, look }) => {
  await board(page, wait, 'endurance');
  await wait(1500);
  await route(page, [[0, 0, 1.4], [0, 0, 2.6]], { label: 'in', where: 'room' });
  await wait(800);
  const take = async ([name, [x, z], at]) => {
    await stand([x, RY, z]);
    await look([at[0], RY + at[1], at[2]]);
    await wait(700);
    await shot(`h${name}`);
  };
  for (const s of SHOTS) await take(s);
  console.log('pod2', await press('pod2'));
  await wait(2200);
  await take(['25', [-10.6, 1.9], [-11.8, 1.0, 3.2]]);
  await take(['25b', [-11.8, 1.9], [-10.5, 1.3, 0.4]]);
};
