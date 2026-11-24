// The bridge from the camera places of its reference frames (14 to 28, 33, 41 to 43), one picture
// each of ours, for putting beside the frame. Camera places are room metres: [x, eye height, z].
//   BERTH=dodgers PORT=4788 UNCAP=1 node run.mjs "" <this file> <out>   (ONLY=14,17 to pick frames)
import { board, until } from './common.mjs';

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
// [frame, camera place, the point looked at, field of view in degrees, door left shut]
const SHOTS = [
  ['14', [0, 3.9, -3.6], [0, 0.5, 1.0], 80],
  ['15', [0, 4.3, -1.2], [0, 0, 0], 95],
  ['17', [0.3, 1.9, 3.2], [0, 1.4, -2], 70],
  ['18', [0, 1.9, 2.0], [0, 1.5, -4.8], 75],
  ['19', [0.5, 1.6, -2.4], [0, 1.6, -4.8], 50],
  ['20', [0.9, 0.5, -2.3], [0, 1.9, -4.8], 75],
  ['21', [-1.8, 1.65, -0.8], [0.6, 1.0, 1.2], 70],
  ['22', [0.75, 1.7, -0.85], [0.25, 1.15, 1.6], 65],
  ['26', [0, 1.5, 1.6], [0, 2.42, 3.72], 45],
  ['28', [1.9, 1.7, -0.8], [1.95, 1.0, 1.05], 60],
  ['33', [1.6, 1.4, -0.2], [0.3, 1.2, -0.2], 60],
  ['41', [0, 1.5, 2.8], [0, 1.3, -3], 60],
  ['42', [-2.2, 1.6, 2.6], [0.5, 2.2, 3.0], 70],
  ['43', [-1.2, 1.6, 0.3], [0.3, 2.8, 3.0], 70],
];

export default async ({ page, wait, shot, stand, look, evalIn }) => {
  await board(page, wait, 'dodgers');
  await wait(1200);
  await page.keyboard.press('KeyF');
  await until(page, (r) => r.where === 'room' && !r.beaming, 30000);
  await wait(800);
  await stand('bridge');
  await wait(800);
  for (const [nn, at, to, fov] of SHOTS) {
    if (ONLY && !ONLY.has(nn)) continue;
    await stand([at[0], at[1] - 1.7, at[2]]);
    await evalIn((f) => { window.herdrWorld.camera.fov = f; window.herdrWorld.camera.updateProjectionMatrix(); }, fov).catch(() => {});
    await look(to);
    await wait(900);
    await shot('b' + nn);
  }
  console.log('tris', JSON.stringify(await evalIn(() => window.herdrWorld.renderer.info.render)));
};
