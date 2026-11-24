// One wide view per area of Anvil into the shot folder, and the frame rate of the largest area (the
// troop bay) with its draw calls and triangles: walked in as w-anvil.mjs does.
//   PORT=<port> UNCAP=1 BERTH=anvil node run.mjs "" s-anvil.mjs <outdir>
import { rep, walkTo, route, key, fps, board, face } from './common.mjs';

const ajar = async (page) => (await rep(page)).ajar ?? 0;

export default async ({ page, wait, shot }) => {
  await board(page, wait, 'anvil');
  for (let k = 0; k < 3 && (await ajar(page)) < 0.01; k += 1) {
    await wait(1500);
    await key(page, 'KeyF');
  }
  for (let i = 0; i < 160 && (await ajar(page)) < 0.99; i += 1) await wait(250);
  await route(page, [[0, 0, -7.6], [0, 0, -4.9]], { label: 'up', tol: 0.15 });
  await face(page, [0, 1.6, -3.0], -0.05);
  await wait(800);
  await shot('area-ramp-wide');
  await walkTo(page, [0, 0, -3.0], { label: 'bay' });
  await face(page, [0, 1.4, 3.0], -0.02);
  await wait(900);
  await shot('area-bay-wide');
  await fps(page, 'Anvil: troop bay (largest area)');
  await route(page, [[0.9, 0, -4.15], [1.38, 0, -4.15]], { label: 'jump', tol: 0.1 });
  await face(page, [-2, 1.4, -4.15], -0.05);
  await wait(700);
  await shot('area-jumpdoor-wide');
  await route(page, [[0.6, 0, -3.6], [0, 0, 0.95], [-1.38, 0, 0.95]], { label: 'crew', tol: 0.1 });
  await face(page, [2, 1.4, 0.95], -0.05);
  await wait(700);
  await shot('area-crewdoor-wide');
  await route(page, [[-0.6, 0, 1.2], [0, 0, 1.6]], { label: 'foot', tol: 0.25 });
  await face(page, [0, 2.4, 4.5], 0.1);
  await wait(700);
  await shot('area-stair-wide');
  await walkTo(page, [0, 0, 3.0], { label: 'stair', tol: 0.25 });
  await walkTo(page, [0, 0, 3.95], { label: 'hatch', tol: 0.25 });
  await face(page, [0, 2.0, 8.0], -0.1);
  await wait(900);
  await shot('area-deck-wide');
  await fps(page, 'Anvil: flight deck');
};
