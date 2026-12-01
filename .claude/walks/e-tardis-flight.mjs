// The TARDIS's flight: walk in to the helm, work the dematerialisation lever, look at the vortex
// three times through the flight, look at the box from outside in orbit with the scanner, and
// fly home with the handbrake. Boarding sets the owner down just inside the doors (contract.md,
// "Walking in"), so the walk first steps out to the porch and back in through the right-hand door.
// The lever and the handbrake are pointed at from the helm and worked with F, as the owner works
// them.
//
//   PORT=<port> UNCAP=1 BERTH=tardis node run.mjs "" e-tardis-flight.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkTo, route, until, key, legs, board, closePanel, face, aim } from './common.mjs';

// The measures read from the plan of the worktree the bridge serves (run.mjs sets LANE).
const PLAN = await import(pathToFileURL(path.join(process.env.LANE, 'world', 'ships', 'tardis', 'plan.js')).href);
const P = (x, z, y = 0) => [x, y, z];
const DOOR_X = PLAN.THRESHOLD.ship[0] + PLAN.THRESHOLD.half / 2;   // the middle of the right-hand door's opening, half of the doorway (both doors) to the right, in the box's metres

// Point at a part from where the feet stand and work it with F; false when the pointer names
// something else.
const pointAndWork = async (page, wait, point, part, id) => {
  await aim(page, part);
  await wait(300);
  const got = await point(part);
  console.log(`  point ${part}: ${JSON.stringify(got)}`);
  if (got?.pointing !== id) return false;
  await key(page, 'KeyF');
  return true;
};

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, 'tardis');
  const boarded = await board(page, wait, 'tardis');
  console.log('board', JSON.stringify(boarded));
  await leg('boarded: set down just inside the doors', { ok: boarded.boarded !== false && boarded.where === 'room' }, 'console');
  await leg('out through the doors to the porch', await walkTo(page, P(PLAN.THRESHOLD.room[0], 12), { label: 'first out', where: 'porch' }), 'porch');
  await leg('a few steps off the box', await walkTo(page, P(DOOR_X, 5.6), { label: 'porch' }), 'porch');
  await face(page, [0, 2.6, 0], 0.05);
  await wait(600);
  await leg('through the right-hand door', await walkTo(page, P(DOOR_X, 0.3), { label: 'in', where: 'room' }), 'console');
  await wait(800);
  await leg('down the ramp to the helm', await route(page, [P(0, PLAN.HEAD + 0.45, PLAN.LANDING), P(0, PLAN.FOOT - 0.1), P(0, PLAN.SEAT.eye[2])], { label: 'ramp', tol: 0.2 }), 'console');
  await leg('pointed at the dematerialisation lever and worked it', { ok: await pointAndWork(page, wait, point, 'tardis-flight', 'flight') });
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
  await wait(600);
  await leg('pointed at the handbrake and worked it', { ok: await pointAndWork(page, wait, point, 'tardis-handbrake', 'handbrake') });
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the handbrake', { ok: docked.phase === 'docked' });
  sum(['console']);
};
