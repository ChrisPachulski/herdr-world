// The console ring from the camera places of its reference frames (21 to 23, 25, 27 to 32, 42, 44),
// one picture each of ours, for putting beside the frame. Camera places are room metres: [x, eye
// height, z]; the console runs along bearings -1.92 to 1.92 at r 4.1 to 4.95, desk 1.02 high.
//   BERTH=dodgers PORT=4788 UNCAP=1 node run.mjs "" <this file> <out>   (ONLY=23,29 to pick frames)
import { board, until } from './common.mjs';

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const at = (bearing, r, y) => [r * Math.sin(bearing), y, r * Math.cos(bearing)];
// [frame, camera place, the point looked at, field of view in degrees]
const SHOTS = [
  ['21', [-1.8, 1.65, -0.8], [0.6, 1.0, 1.2], 70],
  ['23', [1.6, 1.7, 2.2], at(-0.45, 4.3, 1.1), 60],
  ['25', [0, 1.6, 2.6], at(0, 4.5, 1.05), 55],
  ['27', [-1.7, 1.6, 1.8], at(0.5, 4.4, 1.1), 60],
  ['29', [0, 1.6, 2.6], at(0.35, 4.4, 1.1), 50],
  ['30', [-0.9, 1.5, 3.0], at(0.7, 4.4, 1.2), 40],
  ['31', [0, 1.5, 3.2], at(0.9, 4.4, 1.2), 30],
  ['32', [-0.6, 1.6, 2.6], at(-0.3, 4.4, 1.15), 55],
  ['42', [-2.2, 1.6, 2.6], [0.5, 1.0, 4.1], 70],
  ['44', [1.2, 1.6, 2.4], at(-0.6, 4.4, 1.1), 55],
  ['wingL', [0, 1.8, 1.5], at(2.18, 4.4, 1.2), 60],
  ['wingR', [0, 1.8, 1.5], at(-2.18, 4.4, 1.2), 60],
];

export default async ({ page, wait, shot, stand, look, evalIn }) => {
  await board(page, wait, 'dodgers');
  await wait(1200);
  await page.keyboard.press('KeyF');
  await until(page, (r) => r.where === 'room' && !r.beaming, 30000);
  await wait(800);
  await stand('bridge');
  await wait(800);
  for (const [nn, from, to, fov] of SHOTS) {
    if (ONLY && !ONLY.has(nn)) continue;
    await stand([from[0], from[1] - 1.7, from[2]]);
    await evalIn((f) => { window.herdrWorld.camera.fov = f; window.herdrWorld.camera.updateProjectionMatrix(); }, fov).catch(() => {});
    await look(to);
    await wait(900);
    await shot('p' + nn);
  }
  console.log('tris', JSON.stringify(await evalIn(() => window.herdrWorld.renderer.info.render)));
};
