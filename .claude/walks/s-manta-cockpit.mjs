// The Manta's cockpit, shot from the places its reference frames were taken from (refs/manta/
// board.md: 27 to 30, and 22 to 24 for the seat under the raised canopy): in the seat looking
// ahead, down at the panel and at each console; standing in the bay looking forward over the seat;
// from the sill looking down into the well; and back into the bay. From the seat the HOME button
// and the throttles are pointed at (the pointing must name the control), the master caution is read
// while it blinks, and the frame rate is counted once in the seat.
//
//   BERTH=manta PORT=<port> UNCAP=1 node run.mjs "" s-manta-cockpit.mjs <outdir>
//
// Every point is in the Manta's own coordinates (+z the nose, +x the port side), read from
// world/ships/manta/plan.js in the lane.
import path from 'node:path';
import { until, fps, closePanel } from './common.mjs';

const P = await import(path.join(process.env.LANE, 'world/ships/manta/plan.js'));
const { WELL, STEP_Y, FOOT_STEP, DOOR, HELM } = P;

// What the room shows of the cockpit now: where the owner is, what is pointed at, the levers'
// lean and the caution lamp's colour.
const read = (page) => page.evaluate(() => {
  const voyage = window.herdrWorld.voyage;
  const scene = voyage.scene() ?? window.herdrWorld.scene;
  const lamp = scene.getObjectByName('cockpit-caution');
  const levers = scene.getObjectByName('cockpit-levers');
  const r = voyage.report().cabin;
  return { where: r.where, zone: r.zone, feet: r.feet, sitting: r.sitting, pointing: r.pointing, ajar: r.ajar, lean: levers ? +levers.parent.rotation.x.toFixed(3) : null, caution: lamp ? `#${lamp.material.color.getHexString()}` : null };
});

// Seated, the head turns while the cursor rests at an edge of the view: [x, y] from -1 to 1.
async function glance(page, wait, [x, y], ms) {
  const box = await page.evaluate(() => { const r = document.getElementById('view').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  await page.mouse.move(box[0] + ((x + 1) / 2) * box[2], box[1] + ((y + 1) / 2) * box[3]);
  await wait(ms);
  await page.mouse.move(box[0] + box[2] / 2, box[1] + box[3] / 2);
  await wait(400);
}

export default async ({ page, wait, shot, press, stand, look, point }) => {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'manta'), null, { timeout: 60000 });
  await wait(1500);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('dropped', await page.evaluate((w) => window.herdrWorld.voyage.drop('manta', 'cockpit', [0, w, 3.5], Math.PI), WELL));
  await until(page, (r) => r.zone === 'cockpit', 60000);
  await wait(2500);
  await page.addStyleTag({ content: '#cockpit { visibility: hidden !important; }' });

  // Frame 29: from behind the seat, over it to the panel and the windscreen.
  await stand([0, WELL, 3.3], Math.PI);
  await look([0, 3.75, 6.2]);
  await wait(900);
  await shot('c29-behind-the-seat');
  // The bay: the bulkhead, the coaming and rail round the hatch, the nets.
  await stand([0, WELL, 3.75], 0);
  await look([0, 3.4, 3.05]);
  await wait(700);
  await shot('c-bay-aft');
  // The canopy up: frame 30, from the sill looking down into the well.
  await press('canopy');
  await until(page, (r) => r.ajar >= 1, 20000);
  await stand([-0.95, STEP_Y, DOOR[2] - 0.15], Math.PI / 2);
  await look([0.05, 3.0, 5.2]);
  await wait(900);
  console.log('sill', JSON.stringify(await read(page)));
  await shot('c30-from-the-sill');
  // From the foot step, back down into the bay and the starboard net.
  await stand([-0.42, FOOT_STEP, 4.3], 0);
  await look([0.3, 3.2, 3.05]);
  await wait(700);
  await shot('c-bay-from-the-step');
  console.log('standing', JSON.stringify(await read(page)));
  // The walls over the consoles, from the bay: the starboard radio heads, light panel and breakers,
  // and the port wall's map case, heat plate and placards.
  await stand([0.1, WELL, 3.95], 0);
  await look([-0.82, 3.85, 4.2]);
  await wait(700);
  await shot('c-wall-starboard');
  await look([0.82, 3.85, 4.4]);
  await wait(700);
  await shot('c-wall-port');

  // Into the seat. Frame 28: the view ahead.
  await stand([0, WELL, 3.5], Math.PI);
  console.log('sit', await press('cockpit-helm'));
  await until(page, (r) => !!r.sitting, 20000);
  await wait(1800);
  await closePanel(page);
  await wait(600);
  await shot('c28-from-the-seat');
  await fps(page, 'Manta: seated at the helm');
  // Pointed at from the seat, each must name its control.
  console.log('point home', JSON.stringify(await point('cockpit-home-face')));
  console.log('point throttle', JSON.stringify(await point('cockpit-grips')));
  console.log('point status', JSON.stringify(await point('cockpit-status')));
  console.log('seated', JSON.stringify(await read(page)));
  // Frame 27: down at the panel.
  await glance(page, wait, [0, 0.99], 700);
  await shot('c27-the-panel');
  // The port console and its throttles; the starboard console, the step plate and the map light.
  await glance(page, wait, [-0.99, 0], 900);
  await glance(page, wait, [0, 0.99], 700);
  await shot('c-port-console');
  await glance(page, wait, [0.99, 0], 1800);
  await shot('c-starboard-console');
  console.log('eye', JSON.stringify(HELM.eye));
};
