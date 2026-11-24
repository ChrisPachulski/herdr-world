// The Mule's hull outside, checked in the browser: berthed in this page, boarded onto the porch
// under the nose and looked up at the belly, the nose and the spine's underside (the floods and the
// glow from the glass), then up the stair to the pilot's seat and a look down through the chin
// windows (the nose foot, the landing-lamp housings, the deck). The frame rate is counted at the
// porch and at the seat, for comparing with the Falcon's corridor (f-falcon-mule.mjs).
//
//   BERTH=mule PORT=<port> UNCAP=1 node run.mjs "" w-mule-hull.mjs <outdir>
// (run from the rig folder, where common.mjs and walk.mjs are). The outside pairs are p-mule.mjs
// with ONLY=01,03,05.
import { fps } from './common.mjs';
import { docked } from './w-mule.mjs';
import { route } from './walk.mjs';

const SHIP = 'mule';

export default async ({ page, wait, shot, where, look, pitchTo, press }) => {
  console.log('berthed in this page', JSON.stringify(await docked(page, SHIP)));
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  await page.evaluate((id) => window.herdrWorld.voyage.drop(id), SHIP);
  await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin?.where === 'porch', null, { timeout: 150000 });
  await wait(1500);
  await shot('hull-1-porch');
  await look([0, 3.2, 11.5]);
  await wait(300);
  await shot('hull-2-belly-from-porch');
  await look([0, 4.4, 2.0]);
  await wait(300);
  await shot('hull-3-spine-underside');
  await look([1.0, 3.7, 13.2]);
  await wait(300);
  await shot('hull-4-nose-foot');
  await fps(page, 'Mule hull: porch');
  if (((await where())?.ajar ?? 0) < 0.05) await page.keyboard.press('KeyF');
  await page.waitForFunction(() => (window.herdrWorld.voyage.report().cabin?.ajar ?? 0) > 0.99, null, { timeout: 30000 }).catch(() => {});
  await wait(1000);
  await route(page, [[0, 0, 11.7], [0, 0, 10.3]], { tol: 0.3, label: 'stair' });
  await route(page, [[0, 0, 9.2], [0, 0, 8.75]], { tol: 0.3, label: 'hatch' });
  await route(page, [[1.0, 0, 8.8], [1.0, 0, 9.8], [1.25, 0, 10.55]], { tol: 0.3, label: 'aisle' });
  await press('mule-seat');
  await wait(1500);
  await page.keyboard.press('Escape');
  await wait(800);
  await shot('hull-5-helm');
  await pitchTo(-0.55);
  await wait(400);
  await shot('hull-6-helm-down-chin');
  await fps(page, 'Mule hull: seated at the helm');
};
