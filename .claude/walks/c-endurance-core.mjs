// The Endurance's core checked in a page: boarding glides the owner up the gantry to the platform
// before the Ranger's hatch, the hatch opens, the owner walks in to the airlock, and every room is
// looked at from its spawn, the ring's in the plans' order; the ladder is worked down and up. Run with a page-local berth:
//
//   BERTH=endurance PORT=<port> UNCAP=1 node run.mjs "" c-endurance-core.mjs <out>
import { board, route, rep, fps } from './common.mjs';

const SHIP = 'endurance';

export default async ({ page, wait, shot, press, stand }) => {
  const boarded = await board(page, wait, SHIP);
  console.log('boarded', JSON.stringify(boarded));
  await wait(1500);
  console.log('porch', JSON.stringify(await rep(page)));
  await shot('01-platform');
  // Boarding leaves the hatch opening as the owner comes up to it; walk in.
  await wait(1500);
  await shot('02-hatch-open');
  const walked = await route(page, [[0, 0, 1.4], [0, 0, 2.6]], { label: 'in', where: 'room' });
  console.log('walked in', JSON.stringify(walked), JSON.stringify(await rep(page)));
  await wait(800);
  await shot('03-airlock');
  // The ring's rooms in the plans' order, from the crew quarters toward the command module.
  const ring = [['bunks', -Math.PI / 2], ['junction', Math.PI / 2], ['tunnel', Math.PI / 2], ['cryo', Math.PI / 2], ['corridor', Math.PI / 2], ['lab', Math.PI / 2], ['comms', 0]];
  for (const [id, facing] of [['cockpit', -Math.PI / 2], ['tube', Math.PI], ...ring]) {
    console.log('stand', id, await stand(id, facing));
    await wait(700);
    await shot(`04-${id}`);
  }
  await stand('junction', Math.PI / 2);
  await wait(300);
  await fps(page, 'junction');
  await stand([0, 0, 4.2], Math.PI);
  await wait(300);
  console.log('down', await press('down'));
  await wait(8500);
  console.log('after down', JSON.stringify(await rep(page)));
  await shot('05-ladder-foot');
  console.log('up', await press('up'));
  await wait(8500);
  console.log('after up', JSON.stringify(await rep(page)));
  console.log('pilot', await press('pilot'));
  await wait(1500);
  await shot('06-helm');
};
