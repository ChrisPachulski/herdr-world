// The Spindle's flight from the pilot's seat: take off, the jump through the canopy, and arrival.
//
//   BERTH=spindle PORT=<port> UNCAP=1 node run.mjs "" s-flight.mjs <outdir>
import { board, closePanel, until } from './common.mjs';

const CF = 7.067;                                   // the flight deck (plan.js CF)

export default async ({ page, wait, shot, press, stand }) => {
  console.log('board', JSON.stringify(await board(page, wait, 'spindle')));
  await page.evaluate(() => window.herdrWorld.voyage.drop('spindle', 'cockpit'));
  await wait(6000);
  await stand([0.3, CF, 10.8], Math.PI);
  await wait(1500);
  console.log('helm', await press('helm'));
  await wait(3000);
  await closePanel(page);
  console.log('depart', await press('depart'));
  const t0 = Date.now();
  for (const at of [1500, 4000, 6500, 8000, 9000, 10000, 11500, 14000, 20000]) {
    const left = at - (Date.now() - t0);
    if (left > 0) await wait(left);
    const r = await page.evaluate(() => ({ phase: window.herdrWorld.voyage.drive().phase, flight: window.herdrWorld.voyage.drive().flight }));
    console.log('t', at, JSON.stringify(r));
    await shot(`f-${String(at).padStart(5, '0')}`);
  }
};
