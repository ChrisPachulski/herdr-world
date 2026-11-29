// The Mule's flight deck, walked: dropped into the cab, shots from the landing, between the seats,
// and from the helm seat looking ahead, at the panel, the overhead and the posts; fps at the helm
// (compare with f-falcon-mule.mjs's corridor); T and a shot through the windscreen in the lift.
//
//   BERTH=mule PORT=<port> UNCAP=1 node run.mjs "" w-mule-cab.mjs <outdir>
import { docked } from './w-mule.mjs';
import { until, key } from './walk.mjs';
import { fps, closePanel } from './common.mjs';

const SHIP = 'mule';

export default async ({ page, wait, shot, where, press, look, stand }) => {
  console.log('berthed in this page', JSON.stringify(await docked(page, SHIP)));
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  console.log('drop', await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'cab'), SHIP));
  await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin?.zone === 'cab', null, { timeout: 150000 });
  await wait(1500);
  // On foot, from the port aisle behind the pilot's seat (nothing is walked behind the seats, and
  // [0, 3.5, 9.6] is over the shaft), looking forward and at each side.
  await stand([1.05, 3.5, 10.5], Math.PI);
  await wait(600);
  await look([0, 4.4, 12.5], 0);
  await wait(500);
  await shot('cab-from-aisle');
  await look([0.9, 4.2, 12.0], -0.35);
  await wait(400);
  await shot('cab-pilot-side');
  await look([-0.9, 4.2, 12.0], -0.35);
  await wait(400);
  await shot('cab-copilot-side');
  await look([0, 5.5, 11.0], 0.9);
  await wait(400);
  await shot('cab-overhead');
  await look([1.45, 4.3, 10.8], 0);
  await wait(400);
  await shot('cab-port-wall');
  await look([-1.45, 4.3, 10.8], 0);
  await wait(400);
  await shot('cab-starboard-wall');
  await press('mule-seat');
  await wait(1500);
  await page.keyboard.press('Escape');
  await wait(800);
  await closePanel(page);
  console.log('seated', JSON.stringify((await where())?.sitting));
  await shot('helm-ahead');
  await fps(page, 'Mule: helm');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('phase', lift.phase);
  await wait(2500);
  await shot('helm-lift');
  await until(page, (r) => r.phase === 'orbit', 120000);
  await shot('helm-orbit');
  await press('mule-dock');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  console.log('home', home.phase);
};
