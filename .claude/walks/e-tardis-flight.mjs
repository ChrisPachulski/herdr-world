// The TARDIS's flight: walk in to the helm, work the dematerialisation lever, look at the vortex
// three times through the flight, look at the box from outside in orbit with the scanner, and
// fly home with the handbrake.
//
//   PORT=<port> UNCAP=1 BERTH=tardis node run.mjs "" e-tardis-flight.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkTo, route, until, key, legs, board, closePanel, aim } from './common.mjs';

// The measures read from the plan of the worktree the bridge serves (run.mjs sets LANE).
const PLAN = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', 'tardis', 'plan.js')).href);
const P = (x, z, y = 0) => [x, y, z];

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, 'tardis');
  console.log('board', JSON.stringify(await board(page, wait, 'tardis')));
  await leg('through the right-hand door', await walkTo(page, P(0.52, 0.3), { label: 'in', where: 'room' }), 'console');
  await leg('down the ramp to the helm', await route(page, [P(0, PLAN.HEAD + 0.45, PLAN.LANDING), P(0, PLAN.FOOT - 0.1), P(0, PLAN.SEAT.eye[2])], { label: 'ramp', tol: 0.2 }), 'console');
  await aim(page, 'tardis-flight');
  await wait(300);
  const got = await point('tardis-flight');
  if (got?.pointing === 'flight') await key(page, 'KeyF');
  else await press('flight');
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'vortex', 30000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'vortex', null, { timeout: 120000, polling: 50 });
  await wait(900);
  await shot('flight-1-vortex');
  await wait(2000);
  await shot('flight-2-vortex');
  await wait(2000);
  await shot('flight-3-vortex');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('the vortex, then orbit', { ok: orbit.phase === 'orbit' });
  await wait(2000);
  await closePanel(page);
  await press('scanner');
  await wait(2500);
  await shot('flight-4-orbit-outside');
  await key(page, 'KeyV');
  await wait(800);
  await closePanel(page);
  await press('handbrake');
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the handbrake', { ok: docked.phase === 'docked' });
  sum(['console']);
};
