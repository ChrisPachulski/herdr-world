// Frame rate of the Falcon's corridor against the Naboo's passage, corridor and storage bay, measured
// once each (SHIP=falcon or SHIP=naboo for one ship a run; a second drop from inside a ship fails): dropped into each area, stood at a spot, looking along it.
import { until, fps, closePanel } from './common.mjs';
import { docked } from './w-naboo.mjs';

const SPOTS = [
  ['falcon', 'corridor', null, null],
  ['naboo', 'passage', [0, 0, -5.0], Math.PI],
  ['naboo', 'corridor', [-3.9, 0, -2.45], Math.PI / 2],
  ['naboo', 'storage', [-6.2, 0, -6.6], 0],
];

export default async ({ page, wait, evalIn }) => {
  console.log('berth', await docked(page, wait));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  let inside = null;
  for (const [ship, area, at, yaw] of SPOTS.filter(([s]) => !process.env.SHIP || s === process.env.SHIP)) {
    if (inside === ship) {
      if (at) console.log('stood', await evalIn(([p, y]) => window.herdrWorld.voyage.goTo(p, y), [at, yaw]));
      await closePanel(page);
      await wait(3000);
      await fps(page, `${ship} ${area}`);
      continue;
    }
    inside = ship;
    console.log('drop', ship, area, await evalIn(([s, a]) => window.herdrWorld.voyage.drop(s, a), [ship, area]));
    await until(page, (r) => r.where === 'room', 150000);
    await wait(3000);
    if (at) console.log('stood', await evalIn(([p, y]) => window.herdrWorld.voyage.goTo(p, y), [at, yaw]));
    await closePanel(page);
    await wait(2000);
    await fps(page, `${ship} ${area}`);
  }
};
