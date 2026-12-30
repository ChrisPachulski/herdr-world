// One wide view per area of the Planet Express ship, then frame counts of its bridge and the Falcon's corridor.
//   PORT=<port> UNCAP=1 node run.mjs "" s-planetexpress.mjs <outdir>
import path from 'node:path';
import { rep, board, face, fps } from './common.mjs';
import { SHIP, docked, closePanel } from './w-planetexpress.mjs';

const { inRoom } = await import(path.join(process.env.LANE, 'world/ships/planetexpress/plan.js'));

// [area, its model, where the feet stand in it, what the head is turned to]
const VIEWS = [
  ['hold', 'hold', [0, 0, 1.4], [0, 1.2, 10]],
  ['hatch', 'hatch', [-2.4, 0, 3.8], [2.4, 0.9, 0]],
  ['passage', 'passage', [0, 0, 1.0], [0, 1.5, 7]],
  ['closet', 'closet', [6, 0, 0.4], [6, 1.3, 2]],
  ['quarters', 'quarters', [2.3, 0, 1.8], [-0.9, 1.3, 1.6]],
  ['engine', 'engine', [0, 0, 1.2], [0, 1.7, 7]],
  ['corridor', 'hall', [-0.9, 0, 13.4], [-0.9, 1.3, 1]],
  ['lounge', 'blueroom', [1.9, 0, 7.4], [-0.6, 1.0, 1]],
  ['galley', 'galley', [-1.9, 0, 0.9], [0.8, 1.0, 6]],
  ['bridge', 'bridge', [0, 0, 0.8], [0, 1.2, 7]],
].map(([area, room, at, look]) => [area, inRoom(room, at), inRoom(room, look)]);

export default async (ctx) => {
  const { page, wait, shot } = ctx;
  // Give each ship its own live berth and load its model before timing.
  // The viewport, render settings and five-second interval are common to both.
  const compare = async (ship, area, label) => {
    await docked(page, ship);
    const aboard = await board(page, wait, ship);
    if (aboard.timedOut) throw new Error(`Could not board ${ship}`);
    await page.evaluate((id) => window.herdrWorld.voyage.goTo(id), area);
    await wait(2000);
    await closePanel(page);
    const here = await rep(page);
    if (here.ship !== ship || here.zone !== area) throw new Error(`Wrong berth or area for ${label}`);
    return fps(page, label);
  };
  const falcon = await compare('falcon', 'ring', 'Falcon corridor');
  const bridge = await compare(SHIP, 'bridge', 'Planet Express bridge');
  console.log('bridge / Falcon', JSON.stringify({
    fps: bridge.fps / falcon.fps,
    calls: bridge.calls / falcon.calls,
    tris: bridge.tris / falcon.tris,
  }));
  for (const [area, at, look] of VIEWS) {
    await page.evaluate((p) => window.herdrWorld.voyage.goTo(p), at);
    await wait(700);
    await closePanel(page);
    await face(page, look);
    await wait(900);
    console.log('view', area, JSON.stringify((await rep(page)).feet));
    await shot('wide-' + area);
  }
  await face(page, inRoom('bridge', [0, 1.1, 8]));
  await wait(1500);
  await shot('wide-bridge-window');
};
