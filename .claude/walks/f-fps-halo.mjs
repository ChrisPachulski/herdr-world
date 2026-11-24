// The Falcon's ring corridor, measured once in this rig, as the frame-rate reference for a ship.
//   PORT=<port> UNCAP=1 node run.mjs "" f-fps.mjs <outdir>
import { until, fps } from './common.mjs';
export default async ({ page, wait }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon' && s.state === 'docked'), null, { timeout: 120000 });
  await wait(1500);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('drop', await page.evaluate(() => window.herdrWorld.voyage.drop('falcon', 'corridor')));
  await until(page, (r) => r.where === 'room', 60000);
  await wait(2500);
  await fps(page, 'Falcon: ring corridor');
};
