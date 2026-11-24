// Frame rate of the Falcon's corridor and cockpit against the Naboo's cockpit, measured once each (SHIP=falcon or
// SHIP=naboo for one ship a run; AREA narrows it to one area, as a second drop from inside a ship fails): dropped into the area, stood
// behind the seats looking forward through the panes, then looking aft at the arch and the alcove.
import { until, fps, closePanel } from './common.mjs';
import { docked } from './w-naboo.mjs';

const C = 2.1;                                      // the cockpit's deck over the main deck (plan.js CAB_FLOOR)
const SPOTS = [
  ['falcon', 'corridor', [], null],
  ['falcon', 'cockpit', [['here', Math.PI]]],
  ['naboo', 'cockpit', [[[0, C, 9.6], Math.PI], [[0.5, C, 10.4], 0]]],
];

export default async ({ page, wait, evalIn }) => {
  console.log('berth', await docked(page, wait));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  for (const [ship, area, stands] of SPOTS.filter(([s, a]) => (!process.env.SHIP || s === process.env.SHIP) && (!process.env.AREA || a === process.env.AREA))) {
    console.log('drop', ship, area, await evalIn(([s, a]) => window.herdrWorld.voyage.drop(s, a), [ship, area]));
    await until(page, (r) => r.where === 'room', 150000);
    await wait(3000);
    if (!stands?.length) {
      await closePanel(page);
      await wait(2000);
      await fps(page, `${ship} ${area}`);
      continue;
    }
    for (const [at, yaw] of stands) {
      console.log('stood', await evalIn(([p, y]) => {
        const f = window.herdrWorld.voyage.drive().feet;
        return window.herdrWorld.voyage.goTo(p === 'here' ? [f.x, f.y, f.z] : p, y);
      }, [at, yaw]));
      await closePanel(page);
      await wait(2500);
      await fps(page, `${ship} ${area} facing ${yaw.toFixed(2)}`);
    }
  }
};
