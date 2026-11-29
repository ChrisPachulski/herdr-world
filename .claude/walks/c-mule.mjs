// The Mule's core, checked in the browser: berthed in this page, boarded onto the landing just
// inside the hatch, out down the crew stair F lowers to the deck under the nose and climbed on foot
// again through the hatch to the landing, the pilot's seat taken, T to take off (the lift
// thrusters, the mains, the burn, orbit) and home with the dock control pointed at from the seat,
// the hoist pointed at and worked from the load station with P2 seen through the aft window,
// then each area of the plan in turn with a shot and, in the spine, the frame rate, triangles and
// draw calls (compare the Falcon's corridor, f-falcon-mule.mjs).
//
//   BERTH=mule PORT=<port> UNCAP=1 node run.mjs "" c-mule.mjs <outdir>
import { fps, closePanel, face } from './common.mjs';
import { docked, aboard, outToDeck, pointFrom, helmWindow } from './w-mule.mjs';
import { route, until, key } from './walk.mjs';

const SHIP = 'mule';
const AREAS = ['crew', 'spine', 'pod', 'engine', 'well'];

export default async ({ page, wait, shot, where, look, stand, press }) => {
  // Esc closes an open window first, then stands the owner up; never once more than that.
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
  console.log('berthed in this page', JSON.stringify(await docked(page, SHIP)));
  const on = await aboard(page, SHIP);
  await wait(1500);
  leg('aboard on the landing just inside the hatch, the stair stowed', !on.timedOut && on.where === 'room' && on.ajar < 0.05, on);
  await shot('mule-0-aboard');
  const out = await outToDeck(page);
  leg('out down the stair F lowers to the deck under the nose', !!out.ok, { step: out.step, at: out.at, where: out.where });
  await face(page, [0, 1.6, 10.0], null);
  await wait(800);
  await shot('mule-1-porch');

  // The way aboard on foot: F lowers the stair, the owner climbs it facing aft and steps off onto
  // the landing, the screen never dark.
  if (((await where())?.ajar ?? 0) < 0.05) await page.keyboard.press('KeyF');
  await page.waitForFunction(() => (window.herdrWorld.voyage.report().cabin?.ajar ?? 0) > 0.99, null, { timeout: 30000 }).catch(() => {});
  await wait(1000);
  await look([0, 3.0, 9.6]);
  await wait(300);
  await shot('mule-2-stair-down');
  const climbed = await route(page, [[0, 0, 11.7], [0, 0, 10.3]], { tol: 0.3, label: 'stair' });
  await wait(200);
  await shot('mule-2-stair-climbing');
  const up = await route(page, [[0, 0, 9.2], [0, 0, 8.75]], { tol: 0.3, label: 'hatch' });
  const top = await where();
  leg('climbed the stair through the hatch onto the landing', climbed.ok && up.ok && top?.zone === 'cab', { feet: top?.feet, zone: top?.zone, where: top?.where });
  await look([0.8, 4.4, 12]);
  await wait(400);
  await shot('mule-2-landing-forward');
  await look([0, 2.0, 9.8], -0.9);
  await wait(300);
  await shot('mule-2-hatch-down');

  // The helm: the pilot's seat, the view out, the take-off and home.
  const aisle = await route(page, [[1.0, 0, 8.8], [1.0, 0, 9.8], [1.25, 0, 10.55]], { tol: 0.3, label: 'aisle' });
  leg('walked up the port aisle beside the shaft to the pilot\'s seat', aisle.ok, { at: aisle.at });
  await press('mule-seat');
  await wait(1500);
  const seated = await where();
  leg('sat at the helm', !!seated?.sitting, { sitting: seated?.sitting });
  const shut = await helmWindow(page);
  leg('the session window put away, still seated', shut.down && !!(await where())?.sitting, shut);
  await wait(800);
  await shot('mule-4-helm');
  await fps(page, 'Mule: seated at the helm');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  leg('T takes off', lift.phase === 'lift', { phase: lift.phase });
  await wait(2200);
  await shot('mule-5-lift-early');
  await wait(2600);
  await shot('mule-5-lift-late');
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 50 }).catch(() => {});
  await wait(5000);
  await shot('mule-5-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  leg('the burn, then orbit', orbit.phase === 'orbit', { phase: orbit.phase });
  await wait(1500);
  await closePanel(page);
  await shot('mule-5-orbit');
  const dock = await pointFrom(page, wait, where, 'mule-dock');
  leg('the dock control pointed at from the seat', dock.pointing === 'mule-dock', { pointing: dock.pointing, screen: dock.screen });
  await press('mule-dock');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  leg('home with the dock control, docked', home.phase === 'docked', { phase: home.phase });
  await wait(1500);
  await getUp();

  // The load station: sit, work the hoist, watch P2 go down through the aft window.
  const bay = await stand('lower');
  await wait(1000);
  await press('mule-seat-load');
  await wait(1500);
  await shot('mule-6-load-seat');
  await fps(page, 'Mule: load station seat');
  const p2 = () => page.evaluate(() => {
    let low = null;
    window.herdrWorld.scene.traverse((o) => {
      if (o.userData?.mulePod === 'P2') low = o.position.y;
    });
    return low;
  });
  const hung = await p2();
  const lever = await pointFrom(page, wait, where, 'mule-hoist');
  leg('the hoist lever pointed at from the load seat', lever.pointing === 'mule-hoist', { pointing: lever.pointing, screen: lever.screen });
  await press('mule-hoist');
  await wait(10000);
  const drop = await p2();
  await shot('mule-6-hoist-down');
  leg('the hoist lever worked at the load station, P2 lowered', !!bay && hung !== null && drop !== null && hung - drop > 1.0, { hung, p2: drop });
  await press('mule-hoist');
  await wait(800);
  await getUp();
  await shot('mule-6-lower-standing');

  for (const zone of AREAS) {
    const ok = await stand(zone);
    await wait(1500);
    const at = await where();
    leg(`stood in ${zone}`, !!ok && !!at?.zone, { zone: at?.zone, feet: at?.feet, drawn: at?.drawn });
    await shot(`mule-7-${zone}`);
    if (zone === 'spine') await fps(page, 'Mule: spine');
  }
  const bad = legs.filter((one) => !one.ok);
  console.log(bad.length ? `WALK FAILED: ${bad.map((one) => one.label).join('; ')}` : `WALK PASSED (${legs.length} legs)`);
};
