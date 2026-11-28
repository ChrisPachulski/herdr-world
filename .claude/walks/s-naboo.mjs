// One wide view per area of the Naboo royal starship and cockpit frame timings.
// fps-naboo-corridor.mjs compares the Naboo and Falcon corridors.
//
//   PORT=<port> UNCAP=1 node run.mjs "" s-naboo.mjs <shots dir>
import { until, fps, face, rep } from './common.mjs';
import { closePanel, docked } from './w-naboo.mjs';

// [area, where the feet go, the point looked at]
const VIEWS = [
  ['ramp', 'ramp', [0, 1.4, 0]],
  ['hold', [-2.9, 0, 5.6], [1.2, 1.22, 4.12]],
  ['hyperdrive', [-4.12, 0, 4.6], [-5.0, 1.2, 4.10]],
  ['lift', [-3.15, 0, 2.9], [-2.33, 1.48, 2.65]],
  ['corridor', 'corridor', [-6.27, 1.3, 5.73]],
  ['storage', [-6.55, 0, 5.0], [-6.55, 1.2, 1.5]],
  ['passage', [0, 0, -4.75], [0, 1.5, -8]],
  ['throne', [0, 0, -6.0], [0, 1.4, -12]],
  ['cockpit', [-2.2, 0, 0.3], [0.4, 1.2, -3.0]],
  ['astromech', [-6.61, 0, -10.63], [-8.13, 1.06, -9.57]],
  ['droid-lift', [-7.36, 0, -9.67], [-6.23, 1.08, -8.85]],
];

export default async ({ page, wait, shot, evalIn, press }) => {
  console.log('berth', await docked(page, wait));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('drop', await evalIn(([s, a]) => window.herdrWorld.voyage.drop(s, a), ['naboo', 'hold']));
  await until(page, (r) => r.where === 'room', 150000);
  await wait(3000);
  for (const [area, at, look] of VIEWS) {
    const placed = await evalIn((at) => window.herdrWorld.voyage.goTo(at), at);
    if (!placed) throw new Error(`No walkable camera anchor for ${area}`);
    await wait(500);
    await face(page, look);
    await closePanel(page);
    await wait(1800);
    await shot('wide-' + area);
    if (area === 'cockpit') await fps(page, 'Naboo: cockpit, the largest area');
  }
  await evalIn(([p, y]) => window.herdrWorld.voyage.goTo(p, y), [[-1.9, 0, 2.5], Math.PI / 2]);
  await wait(600);
  await press('hold-lift-up');
  await until(page, (r) => !r.going && r.feet[1] < -2, 20000);
  await face(page, [-2.33, -1.46, 2.83]);
  await wait(1500);
  await shot('wide-lower-lift');
  console.log('end', JSON.stringify((await rep(page)).zone));
};
