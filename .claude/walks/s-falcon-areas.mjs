// One wide view per area of the Falcon, from where the area's own spawn stands and looks.
//   PORT=<port> UNCAP=1 BERTH=falcon node run.mjs "" s-falcon-areas.mjs <dir>
import { board } from './common.mjs';
import { berth } from './walk-with-berth.mjs';
import path from 'node:path';
const { AREAS } = await import(path.join(process.env.LANE, 'world/ships/falcon/plan.js'));
export default async ({ page, wait, shot, stand, evalIn }) => {
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  await page.waitForFunction(() => window.herdrWorld.sorties.list().some((s) => s.id === 'falcon'), null, { timeout: 120000 });
  await wait(1500);
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  for (const id of Object.values(AREAS).flat().map((a) => a.id)) {
    await stand(id, null);
    await wait(900);
    await shot('area-' + id);
  }
};
