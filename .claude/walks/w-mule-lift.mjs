// The Mule's take-off from the helm: dropped into the cab, seated, T, and a shot through the
// windscreen at each stage of the lift and into the jump; then home with the dock control. V is
// pressed but shows nothing of the outside while the owner is in a windowed room (seen 2026-11-22),
// so the lift from the deck is not shot here.
//
//   BERTH=mule PORT=<port> UNCAP=1 node run.mjs "" w-mule-lift.mjs <outdir>
import { docked } from './w-mule.mjs';
import { until, key } from './walk.mjs';

const SHIP = 'mule';

export default async ({ page, wait, shot, where, press }) => {
  console.log('berthed in this page', JSON.stringify(await docked(page, SHIP)));
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  console.log('drop', await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'cab'), SHIP));
  await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin?.zone === 'cab', null, { timeout: 150000 });
  await wait(1500);
  await press('mule-seat');
  await wait(1500);
  await page.keyboard.press('Escape');
  await wait(800);
  console.log('seated', JSON.stringify((await where())?.sitting));
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('phase', lift.phase);
  await key(page, 'KeyV');
  for (const [ms, name] of [[1200, 'lift-1'], [1500, 'lift-2'], [1800, 'lift-3'], [2000, 'lift-4']]) {
    await wait(ms);
    const d = await page.evaluate(() => { const v = window.herdrWorld.voyage.drive(); return { phase: v.phase, flight: +(v.flight ?? 0).toFixed(2) }; });
    console.log(name, JSON.stringify(d));
    await shot(`mule-${name}`);
  }
  await key(page, 'KeyV');
  await until(page, (r) => r.phase === 'orbit', 120000);
  await press('mule-dock');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  console.log('home', home.phase);
};
