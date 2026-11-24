// Slave I's core after the plan was rebuilt (geometry still the old parts): board, stand on the
// ramp, open the door, walk in through the doorway, the passage and the hold, climb the ladder,
// sit at the helm, take off far enough to see the swing, and report.
import { rep, walkTo, until, key, legs, board, closePanel } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

export default async ({ page, wait, shot, press }) => {
  await berth(page, 'slave1');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'slave1' && s.state === 'docked'), null, { timeout: 120000 });
  const { leg, sum } = legs(page, 'slave1');
  const boarded = await board(page, wait, 'slave1');
  await wait(1500);
  const porch = await rep(page);
  console.log('PORCH', JSON.stringify({ where: porch.where, feet: porch.feet }));
  await shot('01-porch');
  await walkTo(page, [0, 2.0, -1.4], { label: 'into the doorway', timeout: 40000 });
  await leg('inside the doorway', boarded, 'ramp');
  await walkTo(page, [0, 2.0, 1.0], { label: 'the passage', timeout: 40000 });
  await leg('the passage', {}, 'passage');
  await walkTo(page, [0.2, 2.0, 3.8], { label: 'the hold', timeout: 40000 });
  await leg('the hold', {}, 'hold');
  await shot('02-hold');
  await press('hold-ladder');
  await until(page, (r) => r.zone === 'cockpit', 15000);
  await wait(3500);
  await leg('up the ladder', {}, 'cockpit');
  await press('cockpit-seat');
  await wait(2500);
  const seated = await rep(page);
  console.log('SEATED', JSON.stringify({ sitting: seated.sitting, feet: seated.feet }));
  await shot('03-helm');
  await closePanel(page);
  await press('cockpit-launch');
  let lift = await until(page, (r) => r.phase === 'lift', 8000);
  if (lift.phase !== 'lift') {
    await closePanel(page);
    await key(page, 'KeyT');
    lift = await until(page, (r) => r.phase === 'lift', 20000);
  }
  console.log('LIFT', lift.phase);
  await wait(4000);
  await shot('04a-lifting');
  await wait(3000);
  const swung = await page.evaluate(async () => (await import('/world/ships/slave1/flight.js')).SWUNG.k);
  const flying = await rep(page);
  console.log('SWING', JSON.stringify({ k: swung, phase: flying.phase, outside: flying.outside }));
  await shot('04-lift');
  sum(['ramp', 'passage', 'hold', 'cockpit']);
};
