// Matched shots of Serenity's foredeck hall, captain's bunk and galley (galley.js), each from the
// camera place of its reference frame (refs/serenity/board.md, frames 22 to 27, 30, 31), in the
// room's coordinates of the rebuilt plan (serenity/plan.js: galley floor 7.0, hall 8.0, bunk 5.5);
// and a few views of the way between them: up the galley's steps into the hall, the hall looking aft
// down them, the captain's hatch open on its ladder, and the bunk from its bed.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-galley.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those views. Pairs (frame left, ours right) go to PAIRS (default
// ../pairs beside this rig) for the numbered views.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rep, walkTo, route, until, board, closePanel } from './common.mjs';
import { docked } from './w-serenity.mjs';
import { bare, pin, snap, pair } from './shots.mjs';

const SHIP = 'serenity';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const W = 1410;
const H = 600;
const GALLEY = 7.0;
const HALL = 8.0;
const BUNK = 5.5;

// `stand` puts the feet (so the zones are drawn as from there), `eye` and `look` hold the camera;
// `press` works controls first, by id.
const VIEWS = [
  { n: '22', stand: [-0.3, GALLEY, -7.2], eye: [0.3, GALLEY + 1.85, -7.9], look: [-0.2, GALLEY + 0.95, -1.0], fov: 56 },
  { n: '23', stand: [-1.7, GALLEY, -2.4], eye: [-1.7, GALLEY + 1.95, -2.2], look: [0.8, GALLEY + 0.8, -8.6], fov: 60 },
  { n: '24', stand: [2.2, GALLEY, -7.0], eye: [2.3, GALLEY + 1.6, -7.3], look: [-1.0, GALLEY + 1.2, -1.0], fov: 64 },
  { n: '25', stand: [1.6, GALLEY, -4.6], eye: [1.55, GALLEY + 1.55, -4.6], look: [3.6, GALLEY + 1.35, -4.6], fov: 52 },
  { n: '26', stand: [0.9, GALLEY, -2.2], eye: [0.95, GALLEY + 1.6, -3.0], look: [0.5, GALLEY + 1.3, -1.0], fov: 54 },
  { n: '27', stand: [0, HALL, 0.8], eye: [0.1, HALL + 1.25, 0.7], look: [0, HALL + 1.05, 10.6], fov: 60 },
  { n: '30', stand: [-0.9, BUNK, 2.4], eye: [-0.75, BUNK + 1.5, 3.2], look: [-1.3, BUNK + 1.35, 0.6], fov: 62 },
  { n: '31', stand: [-1.0, BUNK, 2.2], eye: [-1.95, BUNK + 1.45, 2.1], look: [-0.25, BUNK + 1.15, 2.1], fov: 58 },
  { n: 'steps', stand: [0, GALLEY + 0.6, -0.3], eye: [0, GALLEY + 2.2, -0.45], look: [0, HALL + 1.5, 6.0], fov: 62 },
  { n: 'aft', stand: [0, HALL, 3.0], eye: [0, HALL + 1.7, 3.0], look: [0, GALLEY + 1.2, -2.5], fov: 62 },
  { n: 'hatch', stand: [0.2, HALL, 2.6], eye: [0.3, HALL + 1.6, 3.4], look: [-1.4, HALL + 0.4, 1.9], fov: 60, press: ['hall-hatch'] },
  { n: 'bed', stand: [-1.15, BUNK, 2.2], eye: [-1.6, BUNK + 1.2, 2.2], look: [0.6, BUNK + 0.95, 2.7], fov: 62 },
  { n: 'galley-fore', stand: [0, GALLEY, -4.0], eye: [1.2, GALLEY + 1.7, -6.8], look: [0, GALLEY + 1.0, -1.0], fov: 66 },
  { n: 'galley-aft', stand: [0, GALLEY, -2.0], eye: [-0.6, GALLEY + 1.7, -1.5], look: [0.6, GALLEY + 1.0, -8.8], fov: 66 },
];

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'galley-work', 'ours'));
  console.log('berth', await docked(page));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await walkTo(page, [0, 0, 7.4], { label: 'foot' });
  const open = await until(page, (r) => r.ajar >= 0.99, 15000);
  console.log('ramp', open.ajar);
  await route(page, [[0, 0, 5.2], [0, 0, 3.6]], { label: 'up', where: 'room' });
  await route(page, [[0, 0, -0.6], [0, 0, -2.2]], { label: 'bay' });
  console.log('aboard', JSON.stringify(await rep(page)));
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    await pin(page, null);
    // Face the way the view looks, so the zones beyond the doors it looks through are drawn: the
    // world picks them from the owner's own eye before the pin moves the camera (forward is
    // -sin, -cos of the facing).
    const facing = Math.atan2(-(view.look[0] - view.eye[0]), -(view.look[2] - view.eye[2]));
    const went = await evalIn(([at, yaw]) => window.herdrWorld.voyage.goTo(at, yaw), [view.stand, facing]);
    await wait(700);
    for (const id of view.press ?? []) {
      await press(id);
      await wait(1300);
    }
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1200);
    const at = await rep(page);
    console.log(view.n, 'stood', went, JSON.stringify({ zone: at.zone, drawn: at.drawn }));
    const file = await snap(page, dir, view.n);
    if (/^\d+$/.test(view.n)) made.push([view.n, file]);
    for (const id of view.press ?? []) {
      await pin(page, null);
      await press(id);
      await wait(1300);
    }
  }
  await pin(page, null);
  for (const [n, file] of made) console.log('pair', pair(REFS, PAIRS, n, file, { missing: null, note: null }));
};
