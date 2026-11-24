// The Falcon at its berth, the same rig and view kind as hull-dodgers.mjs FPS=1: the reference reading.
//   PORT=<port> UNCAP=1 node run.mjs "" fps-falcon.mjs <outdir>
import { board, fps } from './common.mjs';
export default async ({ page, wait }) => {
  await board(page, wait, 'falcon');
  await wait(1500);
  await fps(page, 'Falcon: at its berth, porch');
  await fps(page, 'Falcon: at its berth, porch (again)');
};
