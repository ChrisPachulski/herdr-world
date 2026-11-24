// Shots of Slave I's hold zone (doorway, passage, hold) from inside the room, for comparing with
// frame 07 and the board's notes. Run from the rig dir:
//   PORT=4774 UNCAP=1 BERTH=slave1 node run.mjs "" s-slave1-hold.mjs <outdir>
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { berthed, install, alone, bare } from './shoot-slave1.mjs';
import { board, until, walkTo } from './common.mjs';

export default async ({ page, wait }) => {
  const out = process.env.OUT || path.resolve(process.cwd(), '..', 'hold-shots');
  await mkdir(out, { recursive: true });
  await page.setViewportSize({ width: 1600, height: 680 });
  await berthed(page);
  await wait(2500);
  await install(page);
  await alone(page);
  await board(page, wait, 'slave1');
  await alone(page);
  await walkTo(page, [0, 2.0, -1.4], { label: 'doorway', timeout: 40000 });
  await wait(1000);
  const room = (eye, look, fov) => ({ frame: 'room', eye, look, fov });
  const shoot = (nn, view) => bare(page, path.join(out, `${nn}.png`), view, 900);
  await shoot('a-vestibule-in', room([0, 3.7, -1.9], [0, 3.2, -0.6], 62));
  await shoot('b-vestibule-out', room([0, 3.7, -0.7], [0, 3.1, -2.1], 62));
  await shoot('c-vestibule-wall', room([0.2, 3.5, -1.2], [-0.95, 3.3, -1.4], 60));
  await shoot('d-passage', room([0, 3.6, -0.5], [0, 3.1, 2.6], 64));
  await shoot('e-hold-port', room([-0.4, 3.7, 3.0], [2.1, 3.0, 5.2], 70));
  await shoot('f-hold-starboard', room([0.5, 3.7, 3.0], [-2.2, 3.1, 4.8], 70));
  await shoot('g-hold-forward', room([0, 3.7, 3.0], [0, 3.0, 6.5], 70));
  await shoot('h-ladder', room([0.2, 3.7, 4.5], [1.0, 3.8, 2.9], 64));
  await shoot('i-hold-aft', room([0, 3.6, 6.4], [0, 3.2, 2.7], 74));
};
