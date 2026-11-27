// One wide view per area of the Razor Crest, from where the area's own spawn stands and looks, and
// the frame rate in the largest area (the hold).
//   PORT=<port> UNCAP=1 BERTH=razorcrest node run.mjs "" s-razorcrest-areas.mjs <dir>
import { board, fps } from './common.mjs';
import path from 'node:path';
const { AREAS } = await import(path.join(process.env.LANE, 'world/ships/razorcrest/plan.js'));
export default async ({ page, wait, shot, stand }) => {
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  await page.waitForFunction(() => window.herdrWorld.sorties.list().some((s) => s.id === 'razorcrest'), null, { timeout: 120000 });
  await wait(1500);
  console.log('board', JSON.stringify(await board(page, wait, 'razorcrest')));
  for (const id of Object.values(AREAS).flat().map((a) => a.id)) {
    await stand(id, null);
    await wait(900);
    await shot('area-' + id);
    if (id === 'hold') {
      for (const n of [1, 2]) console.log('FPS-RAZORCREST', n, JSON.stringify(await fps(page, 'Razor Crest: hold')));
    }
  }
};
