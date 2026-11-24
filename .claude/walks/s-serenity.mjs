// One wide view of every area of Serenity, aboard, into the folder given as run.mjs's <outdir>
// (herdr-ships/serenity/shots), and the frame rate of her largest area (the galley) with its draw
// calls and triangles, read in the same run.
//
//   PORT=<port> UNCAP=1 BERTH=serenity node run.mjs "" s-serenity.mjs <shots dir>
import path from 'node:path';
import { rep, walkTo, route, until, board, closePanel, fps } from './common.mjs';
import { docked } from './w-serenity.mjs';
import { pin, bare, snap } from './shots.mjs';

const SHIP = 'serenity';
const W = 1280;                                     // the shots' size
const H = 800;
const UP = 4.2;                                     // the upper deck, in the room
const GALLEY = 7.0;                                 // the galley's floor
const HALL = 8.0;                                   // the foredeck hall's floor
const BR = 8.45;                                    // the bridge's floor
const BUNK = 5.5;                                   // the captain's bunk

// Each area: where the feet are put, and the camera, in the room's metres.
const AREAS = [
  { n: 'area-bay', stand: [0, 0, -2.2], eye: [-1.5, 1.7, -1.6], look: [0.8, 2.2, -8.0], fov: 62 },
  { n: 'area-catwalk', stand: [0, UP, -8.0], eye: [0.0, UP + 1.7, -7.7], look: [0, UP + 0.2, -1.2], fov: 66 },
  { n: 'area-lower', stand: [0.3, 0, -10.0], eye: [-0.1, 1.7, -9.5], look: [1.6, 1.1, -12.2], fov: 66 },
  { n: 'area-infirmary', stand: [-1.7, 0, -10.6], eye: [-1.4, 1.7, -9.7], look: [-3.0, 0.9, -11.9], fov: 66 },
  { n: 'area-dorms', stand: [0.3, 0, -13.6], eye: [0.3, 1.7, -12.8], look: [-0.9, 1.1, -14.2], fov: 66 },
  { n: 'area-afthall', stand: [0.5, UP, -9.8], eye: [0.5, UP + 1.7, -9.7], look: [0.2, UP + 1.2, -13.8], fov: 66 },
  { n: 'area-engine', stand: [0, UP, -15.4], eye: [0, UP + 1.7, -15.3], look: [0, UP + 1.4, -20.0], fov: 70 },
  { n: 'area-galley', stand: [0, GALLEY, -1.5], eye: [0.3, GALLEY + 1.7, -1.4], look: [0, GALLEY + 1.0, -8.0], fov: 62 },
  { n: 'area-hall', stand: [0, HALL, 0.9], eye: [0, HALL + 1.6, 0.8], look: [0, HALL + 1.4, 9.6], fov: 60 },
  { n: 'area-bunk', stand: [-1.0, BUNK, 2.0], eye: [-0.7, BUNK + 1.6, 3.1], look: [-2.2, BUNK + 0.7, 1.8], fov: 66 },
  { n: 'area-bridge', stand: [0, BR, 11.2], eye: [0, BR + 1.7, 10.8], look: [0, BR + 1.0, 14.5], fov: 66 },
];

export default async ({ page, wait, evalIn }) => {
  const dir = path.resolve(process.argv[4]);
  console.log('berth', await docked(page));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await walkTo(page, [0, 0, 7.4], { label: 'foot' });
  await until(page, (r) => r.ajar >= 0.99, 15000);
  await route(page, [[0, 0, 5.2], [0, 0, 3.6]], { label: 'up', where: 'room' });
  await route(page, [[0, 0, -0.6], [0, 0, -2.2]], { label: 'bay' });
  for (const view of AREAS) {
    await pin(page, null);
    const went = await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [view.stand]);
    await wait(700);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1200);
    const at = await rep(page);
    console.log(view.n, 'stood', went, JSON.stringify({ zone: at.zone }), await snap(page, dir, view.n));
    if (view.n === 'area-galley') await fps(page, 'Serenity: galley, her largest area');
  }
  await pin(page, null);
};
