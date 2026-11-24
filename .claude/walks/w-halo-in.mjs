// The Halo walked into, with held keys: it is berthed in this page when the bridge berths none
// (BERTH=halo), the owner is brought to its porch off the port bow, F runs out the ladder and lifts
// the canopy, they walk to the ladder's foot, climb it to the sill step, look back over the spine
// through the ring, step in over the sill onto the seat, sit at the helm, take off with T, ride the
// burn to orbit, fly home with the return switch, stand up and climb back down. Pictures at each
// stage for the contact set.
//
//   BERTH=halo PORT=<port> UNCAP=1 node run.mjs "" w-halo-in.mjs <outdir>
import { rep, walkTo, until, key, legs, fps, board, face, closePanel } from './common.mjs';
import path from 'node:path';

const { LADDER, SILL, THRESHOLD, HELM } = await import(path.join(process.env.LANE, 'world/ships/halo/plan.js'));
const Z = THRESHOLD.ship[2];

export default async ({ page, wait, shot, press }) => {
  const { leg, sum } = legs(page, 'halo');
  console.log('board', JSON.stringify(await board(page, wait, 'halo')));
  await leg('porch (the way in)', { ok: true }, 'porch');
  await wait(1200);
  await shot('halo-1-porch');
  await fps(page, 'Halo: porch, looking at the ship');
  await key(page, 'KeyF');
  const opened = await until(page, (r) => r.ajar >= 0.99, 20000);
  await leg('F runs out the ladder and lifts the canopy', { ok: !opened.timedOut });
  await face(page, [LADDER.foot - 1.2, 3.6, Z]);
  await wait(800);
  await shot('halo-2-ladder-out');
  await leg('to the foot of the ladder', await walkTo(page, [LADDER.foot + 0.5, 0, Z], { label: 'foot' }));
  await face(page, [1.2, SILL + 0.5, Z]);
  await wait(600);
  await shot('halo-3-ladder-foot');
  const up = await walkTo(page, [LADDER.foot - 1.0, 0, Z], { label: 'onto the ladder', tol: 0.2 });
  const climb = await walkTo(page, [LADDER.head - 0.2, 0, Z], { label: 'climb', tol: 0.1 });
  // The last tread to the sill step is one stride: inch on in short presses until the feet are on
  // the step (a held key at an uncapped frame rate strides over it into the tub).
  for (let i = 0; i < 12; i += 1) {
    const r = await rep(page);
    if (Math.abs(r.feet[1] - SILL) < 0.05 || r.where === 'room') break;
    await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw = Math.PI / 2; });
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(40);
    await page.keyboard.up('KeyW');
    await wait(150);
  }
  const top = await rep(page);
  console.log('top of the climb', JSON.stringify({ up: up.ok, climb: climb.ok, feet: top.feet }));
  await leg('up the ladder to the sill step', { ok: climb.ok && Math.abs(top.feet[1] - SILL) < 0.05 });
  await face(page, [0, 7.4, -6.5]);
  await wait(800);
  await shot('halo-4-look-back-through-ring');
  await face(page, [0, SILL - 0.4, 1.6]);
  await wait(600);
  await shot('halo-5-into-the-tub');
  await leg('in over the sill', await walkTo(page, [0.3, 0, Z], { label: 'in', where: 'room', tol: 0.2 }), 'cockpit');
  await press('halo-seat');
  const sat = await until(page, (r) => r.sitting === 'halo-seat', 15000);
  await leg('sit at the helm', { ok: !sat.timedOut });
  await wait(1500);
  await closePanel(page);
  await wait(900);
  await shot('halo-6-seat');
  await fps(page, 'Halo: the seat, looking ahead');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000, 100);
  await leg('T takes off', { ok: !lift.timedOut });
  await wait(1500);
  await shot('halo-7-lift');
  const jump = await until(page, (r) => r.phase === 'jump', 30000, 100);
  await wait(3000);
  await shot('halo-8-burn');
  await leg('the burn', { ok: !jump.timedOut });
  const orbit = await until(page, (r) => r.phase === 'orbit', 60000);
  await wait(1500);
  await closePanel(page);
  await shot('halo-9-orbit');
  await leg('in orbit', { ok: !orbit.timedOut });
  await press('halo-home');
  const home = await until(page, (r) => r.phase === 'docked', 90000);
  await leg('home to the berth', { ok: !home.timedOut });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  const stood = await until(page, (r) => !r.sitting, 15000);
  await leg('stand up', { ok: !stood.timedOut });
  await wait(1500);
  await leg('out over the sill onto the step', await walkTo(page, [LADDER.head - 0.1, 0, Z], { label: 'out', where: 'porch', tol: 0.2 }), 'porch');
  await leg('down the ladder to the deck', await walkTo(page, [LADDER.foot + 0.8, 0, Z], { label: 'down' }));
  await wait(600);
  await shot('halo-10-down');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['cockpit']);
};
