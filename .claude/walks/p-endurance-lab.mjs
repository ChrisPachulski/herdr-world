// The command module's flight deck (lab) and comms room (comms) shot from the places of their
// reference frames (30 to 35). Run from the rig folder with a page-local berth:
//
//   BERTH=endurance PORT=<port> UNCAP=1 node run.mjs "" p-endurance-lab.mjs <out>
import { board, route } from './common.mjs';

const SHIP = 'endurance';
const RY = -9.93;                          // the ring's floor in the room's metres

// [name, feet, look at]: the flight deck x -30..-22, the comms room x -34..-30, z 0.4..6.0.
const VIEWS = [
  ['p32-monitor-wall', [-23.8, RY, 4.2], [-27.7, RY + 1.4, 0.4]],
  ['p32b-wall-wide', [-24.2, RY, 3.2], [-28.2, RY + 1.3, 0.4]],
  ['p33-drawers-screen', [-27.6, RY, 3.6], [-24.4, RY + 1.3, 0.4]],
  ['p34-teal-wall', [-25.2, RY, 1.4], [-27.2, RY + 1.3, 6.0]],
  ['p34b-gauges', [-23.8, RY, 2.6], [-23.1, RY + 1.4, 6.0]],
  ['p35-seat-windows', [-27.6, RY, 2.2], [-29.4, RY + 1.3, 6.0]],
  ['p35b-ceiling', [-26.0, RY, 3.2], [-26.0, RY + 2.3, 1.0]],
  ['p30-comms-wide', [-30.6, RY, 3.6], [-32.0, RY + 1.4, 0.4]],
  ['p31-comms-screen', [-31.6, RY, 1.9], [-32.0, RY + 1.4, 0.4]],
  ['p30b-comms-windows', [-31.0, RY, 2.0], [-34.0, RY + 1.5, 3.4]],
];

export default async ({ page, wait, shot, stand, look, press, point, where }) => {
  await board(page, wait, SHIP);
  await wait(2500);
  for (const [name, feet, target] of VIEWS) {
    const ok = await stand(feet);
    await look(target);
    await wait(1000);
    console.log(name, ok);
    await shot(name);
  }
  await stand('comms');
  for (const id of ['commsScreen', 'recordKey', 'commsSeat']) console.log('point', id, JSON.stringify(await point(id)));
};
