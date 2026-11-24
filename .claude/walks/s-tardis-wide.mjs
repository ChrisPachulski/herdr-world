// One wide view of every area of the TARDIS, then the frame rate, draw calls and triangles in the
// console room and the library (the two largest areas). The Falcon's corridor is measured with
// fps-falcon-corridor.mjs in the same rig.
//   PORT=<port> UNCAP=1 node run.mjs "" s-tardis-wide.mjs <out dir>
import { fps } from './common.mjs';
import { ready, boardIn } from './w-tardis.mjs';

const AREAS = ['console', 'under', 'hall', 'west', 'east', 'loopWest', 'loopEast', 'south', 'wardrobe', 'library', 'pool', 'zero'];

export default async ({ page, wait, shot, stand, face, pitchTo }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await ready(page, wait);
  const boarded = await boardIn(page, wait);
  console.log('board', JSON.stringify(boarded));
  await wait(1500);
  for (const id of AREAS) {
    await stand(id, null);
    await wait(1500);
    await shot(`wide-${id}`);
    console.log('shot', id);
  }
  for (const id of ['console', 'library']) {
    await stand(id, null);
    await wait(2500);
    await fps(page, `TARDIS: ${id}`);
  }
};
