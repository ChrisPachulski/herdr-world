// One wide view per area of the Invisible Jet: the porch (the whole jet from the owner's stand on
// the deck, the canopy up and the ladder out), and the cockpit (from the sill over both seats and
// the panel, and seated in the pilot's seat). The berth is this page's own (docked()).
//
//   PORT=<port> UNCAP=1 node run.mjs "" s-invisiblejet.mjs <outdir>              the porch
//   PORT=<port> UNCAP=1 PART=cockpit node run.mjs "" s-invisiblejet.mjs <outdir>   the cockpit
import path from 'node:path';
import { until, closePanel, board, face, fps, rep } from './common.mjs';
import { docked, find } from './w-invisiblejet.mjs';

const SHIP = 'invisiblejet';
const { PORCH, SILL } = await import(path.join(process.env.LANE, 'world/ships/invisiblejet/plan.js'));

export default async ({ page, wait, shot, press }) => {
  const { key } = await docked(page);
  if (process.env.PART !== 'cockpit') {
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await face(page, PORCH.look, null);
  await wait(900);
  await shot('area-porch-wide-shut');
  await find(page);
  await wait(800);
  await shot('area-porch-wide-open');
  await fps(page, 'Invisible Jet: porch, canopy up');
  return;
  }
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  console.log('drop', await page.evaluate((k) => window.herdrWorld.voyage.drop(k, 'cockpit'), key));
  console.log('aboard', JSON.stringify(await until(page, (r) => r.where && r.where !== 'porch', 60000)));
  await closePanel(page);
  await wait(1500);
  await face(page, [-0.5, SILL - 0.45, 3.1], null);
  await wait(900);
  await shot('area-cockpit-wide-sill');
  await fps(page, 'Invisible Jet: cockpit, from the sill');
  console.log('sit', await press('ij-seat'));
  await until(page, (r) => !!r.sitting, 20000);
  await wait(2000);
  await closePanel(page);
  await wait(500);
  await shot('area-cockpit-wide-seat');
  console.log(JSON.stringify(await rep(page)));
};
