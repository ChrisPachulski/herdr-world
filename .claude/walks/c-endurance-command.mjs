// The Endurance's airlock and cockpit shot from the places of their reference frames (19, 29, 33, 36,
// 37): in by the hatch, then the airlock from three sides and the cockpit from behind the seats, the
// slot, and each corner. Run with a page-local berth:
//
//   BERTH=endurance PORT=<port> UNCAP=1 node run.mjs "" c-endurance-command.mjs <out>
import { board, route, rep } from './common.mjs';

const SHIP = 'endurance';

// [name, feet, look at, pitch override]: in the Ranger's room metres, the airlock x -1.1..1.1 and
// z 0..2.4 (hatch in the z 0 wall), the cockpit forward of it at x 1.1..4.5.
const VIEWS = [
  ['a19-panel', [0.9, 0, 1.3], [0, 1.2, 0]],
  ['a-door', [-0.7, 0, 1.0], [1.1, 1.2, 1.2]],
  ['a-bags', [0.7, 0, 1.2], [-1.1, 1.1, 1.2]],
  ['a-hub', [0, 0, 0.7], [0, 1.2, 2.4]],
  ['c36-behind', [1.7, 0, 1.2], [4.4, 1.2, 1.2]],
  ['c37-slot', [3.0, 0, 1.2], [4.4, 1.3, 1.2]],
  ['c-left', [2.2, 0, 1.6], [4.2, 1.4, -0.3]],
  ['c-right', [2.2, 0, 0.8], [4.2, 1.4, 2.7]],
  ['c-up', [2.4, 0, 1.2], [4.0, 2.1, 1.2]],
  ['c-seat', [2.6, 0, 0.3], [3.4, 0.7, 0.3]],
];

export default async ({ page, wait, shot, stand, look }) => {
  await board(page, wait, SHIP);
  await wait(3000);
  await route(page, [[0, 0, 1.4], [0, 0, 2.6]], { label: 'in', where: 'room' });
  console.log('in', JSON.stringify(await rep(page)));
  for (const [name, feet, target] of VIEWS) {
    const ok = await stand(feet);
    await look(target);
    await wait(900);
    console.log(name, ok);
    await shot(name);
  }
};
