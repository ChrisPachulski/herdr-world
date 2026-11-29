// The Mule's crew room and load station, walked: stand in the lower bay and shoot it, sit at the
// load seat (shoot the view, the hook screen, the frame rate), work the hoist and shoot P2 going
// down through the aft window, raise it again, then stand in the crew room and shoot it.
//
//   BERTH=mule PORT=<port> UNCAP=1 node run.mjs "" w-mule-crew.mjs <outdir>
import { fps } from './common.mjs';
import { docked } from './w-mule.mjs';

const SHIP = 'mule';

export default async ({ page, wait, shot, where, look, stand, press }) => {
  const getUp = async () => {
    for (let i = 0; i < 3 && (await where())?.sitting; i += 1) {
      await page.keyboard.press('Escape');
      await wait(900);
    }
  };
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

  const bay = await stand('lower');
  await wait(1200);
  leg('stood in the lower bay', !!bay, { at: (await where())?.zone });
  await look([0, 2.0, 5.0]);
  await shot('crew-lower-aft');
  await look([1.3, 1.9, 7.55]);
  await shot('crew-lower-systems');
  await look([-0.85, 1.8, 7.85]);
  await shot('crew-lower-ladder');
  await look([0.4, 1.9, 8.25]);
  await shot('crew-lower-forward');

  await press('mule-seat-load');
  await wait(1500);
  const seated = await where();
  leg('sat at the load seat', !!seated?.sitting, { sitting: seated?.sitting });
  await shot('crew-seat-view');
  await fps(page, 'Mule: load station seat');
  const before = await p2();
  await press('mule-hoist');
  await wait(4500);
  await shot('crew-seat-hoist-mid');
  await wait(6500);
  const down = await p2();
  await shot('crew-seat-hoist-down');
  leg('the hoist lowered P2', before !== null && down !== null && before - down > 1.0, { before, down });
  await press('mule-hoist');
  await wait(10500);
  const back = await p2();
  await shot('crew-seat-hoist-up');
  leg('the hoist raised P2', back !== null && Math.abs(back - before) < 0.05, { back });
  await getUp();

  const crew = await stand('crew');
  await wait(1200);
  leg('stood in the crew room', !!crew, { at: (await where())?.zone });
  await look([1.0, 4.3, 7.1]);
  await shot('crew-room-bunks');
  await look([-1.0, 4.3, 6.7]);
  await shot('crew-room-galley');
  await look([0, 4.4, 5.65]);
  await shot('crew-room-aft');
  await look([-0.85, 3.5, 7.85], -0.8);
  await shot('crew-room-hole');
  await look([0, 4.4, 8.45]);
  await shot('crew-room-door');
  const bad = legs.filter((one) => !one.ok);
  console.log(bad.length ? `WALK FAILED: ${bad.map((one) => one.label).join('; ')}` : `WALK PASSED (${legs.length} legs)`);
};
