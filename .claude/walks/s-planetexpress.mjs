// One wide view per area of the Planet Express ship, shot standing in it: the hold, the hatch room,
// the passage, the closet, the quarters, the engine room, the hall, the game room, the galley and
// the bridge. The owner boards and walks the plan's own routes; the shots go to SHOTS (default
// ../shots beside this rig).
//
//   PORT=<port> UNCAP=1 node run.mjs "" s-planetexpress.mjs <outdir>
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkTo, route, board, face, fps } from './common.mjs';
import { SHIP, docked, STAIR_FOOT, IN_HOLD, UP_COMPANION } from './w-planetexpress.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOTS || path.join(HERE, '..', 'shots');
const { HOLD_Y: H, DOOR } = await import(path.join(process.env.LANE, 'world/ships/planetexpress/plan.js'));

export default async ({ page, wait, shot, press }) => {
  const take = async (name, at, look, reach) => {
    if (reach) await reach();
    await face(page, look, 0);
    await wait(900);
    await shot(name);
  };
  await docked(page);
  await board(page, wait, SHIP);
  await walkTo(page, STAIR_FOOT, { label: 'foot' });
  await walkTo(page, [0, 0, DOOR.z - 0.6], { label: 'up', where: 'room' });
  await walkTo(page, IN_HOLD, { label: 'hold' });
  await take('area-hold', null, [0, H + 1.3, 1.0]);
  await fps(page, 'Planet Express: the hold, the largest area');
  await route(page, UP_COMPANION, { label: 'companion', tol: 0.3 });
  await take('area-hatch', null, [-1.8, 1.2, -0.3]);
  await route(page, [[-0.8, 0, -2.65], [0, 0, -2.65], [0, 0, -3.9]], { label: 'passage', tol: 0.3 });
  await take('area-passage', null, [0, 1.5, -7.0]);
  await face(page, [1.0, 1.2, -4.1], 0);
  await press('closet-door');
  await wait(1400);
  await route(page, [[0.5, 0, -4.1], [1.6, 0, -4.1]], { label: 'closet', tol: 0.25 });
  await take('area-closet', null, [3.0, 1.0, -4.1]);
  await route(page, [[0, 0, -4.1], [-1.6, 0, -4.1]], { label: 'quarters', tol: 0.25 });
  await take('area-quarters', null, [-2.8, 1.2, -4.4]);
  await route(page, [[0, 0, -4.1], [0, 0, -5.9], [0.6, 0, -6.1]], { label: 'engine', tol: 0.3 });
  await take('area-engine', null, [-0.6, 1.0, -7.6]);
  await route(page, [[0, 0, -5.0], [0, 0, -2.65], [-0.8, 0, -2.65], [-0.8, 0, 0.3], [-1.5, 0, 0.3], [-1.5, 0, 1.75]], { label: 'hall', tol: 0.3 });
  await take('area-hall', null, [-0.6, 1.6, 6.0]);
  await route(page, [[0.1, 0, 2.5], [1.4, 0, 2.5]], { label: 'game room', tol: 0.3 });
  await take('area-game-room', null, [3.0, 0.9, 2.2]);
  await route(page, [[1.4, 0, 2.5], [0.1, 0, 2.5], [-0.5, 0, 3.0], [-0.5, 0, 5.3], [0.95, 0, 5.3]], { label: 'galley', tol: 0.3 });
  await take('area-galley', null, [2.6, 0.9, 4.9]);
  await route(page, [[0.95, 0, 5.3], [-0.5, 0, 5.3], [0, 0, 6.0], [0.4, 0, 6.75], [1.15, 0, 7.0], [1.15, 0, 7.9], [0, 0, 8.0]], { label: 'bridge', tol: 0.3 });
  await take('area-bridge', null, [0, 1.2, 14]);
  console.log('shots in', OUT);
};
