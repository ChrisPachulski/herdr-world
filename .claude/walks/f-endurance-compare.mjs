// One frame-rate reading in the Endurance's largest rooms (the cockpit, the cryo-lab) in a page with a
// berth of its own; run right after f-falcon-corridor.mjs for the same rig:
//   BERTH=endurance PORT=<port> UNCAP=1 node run.mjs "" f-endurance-compare.mjs <out>
import { fps, board, closePanel } from './common.mjs';

export default async ({ page, wait, stand, look }) => {
  await board(page, wait, 'endurance');
  await closePanel(page);
  await wait(2500);
  for (const [name, at, target] of [['cockpit, behind the seats', [2.0, 0, 1.2], [4.5, 1.0, 1.2]], ['cockpit, facing aft away from the window', [2.0, 0, 1.2], [-1.0, 1.0, 1.2]], ['cryo-lab, the beds', [-8.7, -9.93, 1.6], [-13.0, -8.5, 0.4]]]) {
    await stand(at);
    await look(target);
    await wait(2500);
    await fps(page, `Endurance: ${name}`);
  }
};
