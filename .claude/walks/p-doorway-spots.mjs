// Doorway views: stand the owner at named spots of a ship's rooms, shoot the walker's own view with
// the doors shut and open, and say what each doorway box (world/portal.js) is doing in that frame.
// Each box in view is then put out of sight alone and the view shot again, so a slab that goes
// with a box is that box.
//
//   SHIP=<ship> BERTH=<ship> PORT=<port> UNCAP=1 node run.mjs "" p-doorway-spots.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { board } from './common.mjs';
import { boxes, hide, standUp, doors as setDoors } from './doorway.mjs';

const SHIP = process.env.SHIP;
const plan = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', SHIP, 'plan.js')).href);

function poses() {
  if (SHIP === 'mule') {
    const T = plan.THRESHOLD.room;
    return [
      { name: 'landing-forward', at: [0, 3.5, 8.75], look: [0, 4.6, T[2] + 0.3] },
      { name: 'landing-down', at: [0, 3.5, 8.75], look: [0, 3.0, T[2] + 0.5] },
      { name: 'crew', at: 'crew', look: [0, 4.4, T[2]] },
      { name: 'port-aisle', at: [1.05, 3.5, 9.8], look: [0, 4.4, T[2] + 0.3] },
      { name: 'tread-past-out', at: [0, T[1], T[2] + 0.1], look: [0, 1.5, T[2] + 2], open: true },
      { name: 'tread-past-back', at: [0, T[1], T[2] + 0.1], look: [0, 4.8, 8.4], open: true },
    ];
  }
  if (SHIP === 'wasp') {
    const { SILL, WALK_Y, SEAT_PAN } = plan;
    const head = [0.84, SILL + 0.9, 0.68];
    return [
      { name: 'wingwalk-to-ladder', at: [1.05, WALK_Y, -0.45], look: head },
      { name: 'wingwalk-front', at: [0.9, WALK_Y, 0.05], look: head },
      { name: 'engine-back', at: [2.78, WALK_Y, 0.0], look: [0.6, SILL + 0.8, 0.5] },
      { name: 'head-out', at: [0.9, SILL, 0.615], look: [3.0, 1.5, 0.615] },
      { name: 'head-inboard', at: [0.9, SILL, 0.615], look: [0, SILL + 0.6, 0.615] },
      { name: 'head-aft', at: [0.9, SILL, 0.615], look: [0.9, SILL + 1.2, -1.5] },
      { name: 'sill-out', at: [0.56, SILL, 0.615], look: [3.0, 1.5, 0.615] },
      { name: 'sill-inboard', at: [0.56, SILL, 0.615], look: [0, SILL + 0.6, 0.615] },
      { name: 'seat-port', at: [0, SEAT_PAN, 0.48], look: [2.0, SILL + 1.4, 0.68] },
    ];
  }
  if (SHIP === 'halo') {
    const { SILL, SEAT_PAN } = plan;
    return [
      { name: 'ledge-in-port', at: [0.5, SILL, 1.40], look: [3.0, SILL, 1.40] },
      { name: 'ledge-in-forward', at: [0.5, SILL, 1.40], look: [0.5, SILL + 1.5, 4.0] },
      { name: 'ledge-in-aft', at: [0.5, SILL, 1.40], look: [0.5, SILL + 1.5, -1.5] },
      { name: 'ledge-out-port', at: [0.72, SILL, 1.40], look: [3.0, SILL, 1.40] },
      { name: 'ledge-out-forward', at: [0.72, SILL, 1.40], look: [0.72, SILL + 1.5, 4.0] },
      { name: 'ledge-out-aft', at: [0.72, SILL, 1.40], look: [0.72, SILL + 1.5, -1.5] },
      { name: 'ledge-out-inboard', at: [0.72, SILL, 1.40], look: [0, SILL + 1.2, 1.40] },
      { name: 'tongue-port', at: [0.33, SILL, 1.40], look: [3.0, SILL + 0.6, 1.40] },
      { name: 'seat-port', at: [0, SEAT_PAN, 1.22], look: [2.0, SILL + 1.6, 1.40] },
    ];
  }
  throw new Error('p-doorway-spots: no poses for ' + SHIP);
}

export default async ({ page, wait, shot, stand, look, press, where }) => {
  const got = await board(page, wait, SHIP);
  console.log('BOARD', JSON.stringify(got));
  await standUp(page, where);
  console.log('STOOD', JSON.stringify(await where()));
  const ajar = async () => (await where()).ajar;
  const doors = (open) => setDoors(page, where, open);
  for (const open of [false, true]) {
    await stand(poses()[0].at);
    await wait(400);
    const set = await doors(open);
    console.log('DOORS', open ? 'open' : 'shut', set ? 'set' : 'NOT SET', 'ajar', await ajar());
    for (const pose of poses()) {
      if (pose.open && !open) continue;
      const stood = await stand(pose.at);
      if (!stood) { console.log('POSE', pose.name, 'no floor there'); continue; }
      await look(pose.look);
      await wait(700);
      const tag = SHIP + '-' + pose.name + (open ? '-open' : '-shut');
      const state = await boxes(page);
      const cabin = await where();
      console.log('POSE', tag, JSON.stringify({ feet: cabin.feet, where: cabin.where, zone: cabin.zone, ajar: cabin.ajar, eye: state.eye }));
      for (const b of state.found) console.log('  BOX', JSON.stringify(b));
      await shot(tag);
      for (const b of state.found.filter((entry) => entry.shown)) {
        await hide(page, b.uuid, true);
        await wait(300);
        await shot(tag + '-without-' + b.scene + '-box');
        await hide(page, b.uuid, false);
      }
    }
  }
};
