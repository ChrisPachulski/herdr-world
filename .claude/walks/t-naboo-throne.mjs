// The Naboo throne room on its own: up the ramp, stood in the throne room, a frame-rate reading
// there (measured once), the white disc pointed at and worked from where the owner stands, and
// views of the room the matched pairs do not take: from the arch looking aft, the transmission
// close, a bench close, and the oval door shut from inside.
//
//   BERTH=naboo PORT=<port> UNCAP=1 node run.mjs "" t-throne.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, board, closePanel, fps } from './common.mjs';
import { docked } from './w-naboo.mjs';

const { THRESHOLD } = await import(path.join(process.env.LANE, 'world/ships/naboo/plan.js'));
const SILL = THRESHOLD.ship[2];

export default async ({ page, wait, shot, press, point, stand, look }) => {
  console.log('berth', await docked(page, wait));
  await board(page, wait, 'naboo');
  await walkTo(page, [0, 0, SILL - 1.0], { label: 'in', where: 'room' });
  await route(page, [[0, 0, 4.4], [0, 0, 2.4], [0, 0, 1.0]], { label: 'up', tol: 0.3 });
  console.log('aboard', JSON.stringify(await rep(page)));
  const view = async (name, at, toward, ms = 1200) => {
    await stand(at, 0);
    await wait(400);
    await look(toward);
    await closePanel(page);
    await wait(ms);
    console.log(name, JSON.stringify((await rep(page)).zone));
    return shot(name);
  };
  await view('t1-from-arch', [0.3, 0, -9.3], [0, 1.2, -16.5]);
  await fps(page, 'Naboo: throne room from the arch, looking aft');
  await stand([1.0, 0, -10.2], 0);
  await wait(400);
  await look([0, 0.05, -12.2]);
  await wait(500);
  const got = await point('naboo-throne-disc');
  console.log('POINT disc', JSON.stringify(got));
  await press('throne-holo');
  await wait(2800);
  await view('t2-holo-close', [1.6, 0, -9.6], [0, 1.2, -12.2], 300);
  await view('t3-holo-from-throne', [0.2, 0.2, -14.9], [0, 1.3, -12.2], 300);
  await fps(page, 'Naboo: throne room, transmission playing');
  await press('throne-holo');
  await wait(2500);
  await view('t4-bench', [-0.4, 0, -10.5], [2.9, 1.0, -12.5]);
  await view('t5-ceiling', [0, 0, -15.2], [0, 3.3, -10.0]);
  await stand([0.2, 0, -10.0], 0);
  await wait(300);
  await press('throne-doors');
  await wait(1800);
  await view('t6-doors-shut', [0.2, 0, -11.0], [0, 1.4, -8.0], 300);
  await press('throne-doors');
  await wait(1500);
};
