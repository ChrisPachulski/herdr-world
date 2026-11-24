// One wide view per area of the Endurance, from the area's own spot looking down its length, to <outdir>:
//   BERTH=endurance PORT=<port> UNCAP=1 node run.mjs "" s-endurance-wide.mjs <ship dir>/shots
import { board, closePanel } from './common.mjs';

const RY = -9.93;
// [name, feet, look at]
const VIEWS = [
  ['airlock', [0.3, 0, 1.7], [-0.5, 1.2, 0.2]],
  ['cockpit', [1.6, 0, 1.0], [4.5, 1.0, 1.2]],
  ['tube', [0, 0, 2.7], [0, 0.9, 4.9]],
  ['junction', [1.4, RY, 3.2], [-1.5, RY + 1.0, 1.2]],
  ['bunks', [2.5, RY, 5.0], [5.0, RY + 0.9, 2.9]],
  ['tunnel', [-2.4, RY, 3.2], [-7.5, RY + 1.0, 2.0]],
  ['cryo', [-8.6, RY, 1.2], [-13.0, RY + 1.2, 4.0]],
  ['corridor', [-16.6, RY, 3.2], [-21.5, RY + 1.0, 3.0]],
  ['lab', [-22.6, RY, 3.2], [-27.7, RY + 1.2, 1.0]],
  ['comms', [-30.5, RY, 3.6], [-33.0, RY + 1.2, 1.0]],
];

export default async ({ page, wait, shot, stand, look }) => {
  await board(page, wait, 'endurance');
  await closePanel(page);
  await wait(2000);
  for (const [name, feet, target] of VIEWS) {
    const ok = await stand(feet);
    await look(target);
    await wait(1200);
    console.log(name, ok);
    await shot(`wide-${name}`);
  }
};
