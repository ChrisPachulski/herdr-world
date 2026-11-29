// The Mule's cargo, walked: sit at the load seat and shoot P1's and P2's forward ends in the aft
// window, work the hoist and shoot P2 going down (mid, down, up), read its height and the frame
// rate. The outside views come from p-mule.mjs (ONLY=01,02,03,04,05,06).
//
//   BERTH=mule PORT=<port> UNCAP=1 node run.mjs "" w-mule-cargo.mjs <outdir>
import { fps } from './common.mjs';
import { docked } from './w-mule.mjs';

const SHIP = 'mule';

export default async ({ page, wait, shot, where, stand, press }) => {
  const legs = [];
  const leg = (label, ok, info = {}) => {
    legs.push({ label, ok });
    console.log(ok ? 'ok  ' : 'FAIL', label, JSON.stringify(info));
  };
  const p2 = () => page.evaluate(() => {
    let low = null;
    window.herdrWorld.scene.traverse((o) => { if (o.userData?.mulePod === 'P2') low = o.position.y; });
    return low;
  });
  console.log('berthed in this page', JSON.stringify(await docked(page, SHIP)));
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'porch'), SHIP);
  await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin?.where === 'porch', null, { timeout: 150000 });
  await wait(1000);
  await stand('lower');
  await wait(1200);
  await press('mule-seat-load');
  await wait(1500);
  leg('sat at the load seat', !!(await where())?.sitting);
  await shot('cargo-seat-view');
  await fps(page, 'Mule: load station seat (cargo)');
  const before = await p2();
  await press('mule-hoist');
  await wait(4500);
  await shot('cargo-hoist-mid');
  await wait(6500);
  const down = await p2();
  await shot('cargo-hoist-down');
  leg('the hoist lowered P2', before !== null && down !== null && before - down > 1.0, { before, down });
  await press('mule-hoist');
  await wait(10500);
  const back = await p2();
  await shot('cargo-hoist-up');
  leg('the hoist raised P2', back !== null && Math.abs(back - before) < 0.05, { back });
  console.log(legs.every((l) => l.ok) ? 'WALK PASSED' : 'AREAS MISSED');
};
