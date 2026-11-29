// The Mule's hold, walked in the browser: the spine passage (looking aft down the length, up at the
// overhead runs, forward to the neck stair, at the open drop trunk, at the shut trunks), down the
// trunk into pod P1 (the roller floor and pallets, the racks and seats, the forward door and the
// deck seen through it) and aft through the pressure door into the engine bay. The frame rate,
// draw calls and triangles are counted in the spine (compare f-falcon-mule.mjs).
//
//   BERTH=mule PORT=<port> UNCAP=1 node run.mjs "" w-mule-hold.mjs <outdir>
import { fps } from './common.mjs';
import { docked } from './w-mule.mjs';

const SHIP = 'mule';

export default async ({ page, wait, shot, where, stand, press }) => {
  console.log('berthed in this page', JSON.stringify(await docked(page, SHIP)));
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(800);
  // Aboard first: stand() puts the feet in a room only once the owner is in the ship.
  console.log('drop', await page.evaluate((id) => window.herdrWorld.voyage.drop(id, 'spine'), SHIP));
  await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin?.zone === 'spine', null, { timeout: 150000 });
  await wait(1500);
  const legs = [];
  const leg = (label, ok, info = {}) => {
    legs.push({ label, ok });
    console.log(ok ? 'ok  ' : 'FAIL', label, JSON.stringify(info));
  };
  // Put the feet at a place of the current room and turn them; the room's floor holds them.
  const at = (x, z, yaw, pitch = 0) => page.evaluate(([px, pz, ya, pi]) => {
    const f = window.herdrWorld.voyage.drive().feet;
    f.x = px;
    f.z = pz;
    f.yaw = ya;
    f.pitch = pi;
  }, [x, z, yaw, pitch]);
  const view = async (name, x, z, yaw, pitch = 0) => {
    await at(x, z, yaw, pitch);
    await wait(700);
    await shot(`mule-hold-${name}`);
  };

  const inSpine = await stand('spine');
  await wait(2500);
  leg('stood in the spine', !!inSpine && (await where())?.zone === 'spine', { zone: (await where())?.zone });
  await view('spine-aft', 0, 4.0, 0, 0);
  await view('spine-aft-up', 0, 3.0, 0, 0.45);
  await view('spine-mid-aft', 0, -1.0, 0, 0.05);
  await view('spine-fore', 0, -4.0, Math.PI, 0.05);
  await view('spine-trunk', -0.6, 2.35, -Math.PI / 2, -0.3);
  await view('spine-lids', 0.2, -1.2, -Math.PI / 2, 0);
  await view('spine-door', 0, -5.4, 0, 0);
  await at(0, 0, 0, 0);
  await wait(1500);
  await fps(page, 'Mule: spine');

  await at(0.2, 2.35, -Math.PI / 2, -0.2);
  await wait(500);
  const down = await press('mule-trunk-down');
  await wait(4500);
  const z = (await where())?.zone;
  leg('down the trunk into pod P1', !!down && z === 'pod', { zone: z });
  await view('pod-aft', 1.65, 3.7, 0, 0);
  // The pod's floor is the aisle between the troop seats and the pallets now: the views that stood
  // off it (aft of the aisle, among the pallets, at the ladder's foot) stand at the nearest point of
  // it, facing as they did.
  await view('pod-fore', 1.45, 1.35, Math.PI, 0);
  await view('pod-door', 1.45, 1.8, Math.PI, 0.0);
  await view('pod-seats', 1.45, 2.4, Math.PI / 2, 0.05);
  await view('pod-racks', 1.2, 2.4, -Math.PI / 2, 0.1);
  await view('pod-ladder', 1.45, 2.35, -Math.PI / 2, 0.5);
  await view('pod-up', 1.45, 2.5, 0, 0.9);

  const inEng = await stand('engine');
  await wait(2500);
  leg('stood in the engine bay', !!inEng && (await where())?.zone === 'engine', { zone: (await where())?.zone });
  await view('engine-in', 0, -8.2, 0, 0);
  await view('engine-pump', 0.7, -8.4, 0.6, -0.1);
  await view('engine-left', -0.7, -9.2, Math.PI / 2, 0);
  await view('engine-right', 0.7, -9.2, -Math.PI / 2, 0);
  await view('engine-back', 0, -9.15, Math.PI, 0);                  // the bay's floor ends at z -9.2 now
  await view('engine-up', 0, -8.8, 0, 0.7);
  const bad = legs.filter((one) => !one.ok);
  console.log(bad.length ? `WALK FAILED: ${bad.map((one) => one.label).join('; ')}` : `WALK PASSED (${legs.length} legs)`);
};
