// The Wasp's bays walked and shot, as the owner sees them: boarded off the port bow, up the ladder
// to the sill, down aft onto the wing walk beside the avionics hatch (shot shut, opened with its
// control, shot open), out along the beam to the port engine (the cowl shot shut, lifted with its
// control, shot open, and the engine under it close), the beam looking back at the cockpit, then
// back to the sill and down the ladder to the deck, where the hull's lid and cowl are shot as the
// room left them (both open) and the nose bay's works through the chin window. The berth is this
// page's own when no bridge berths a Wasp.
//
//   PORT=<port> UNCAP=1 node run.mjs "" s-wasp-bays.mjs <outdir>
//
// It reads the plan from the lane (LANE, the worktree) so it walks to where the plan's areas are.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkTo, route, legs, fps, face } from './common.mjs';
import { docked, seat, ashore } from './w-wasp.mjs';

const SHIP = 'wasp';
const plan = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/wasp/plan.js')).href);
const { THRESHOLD, LADDER, SILL, WALK_Y, HATCH, POD, COWL, NOSE_WINDOW } = plan;
const mid = THRESHOLD.ship[2];
const hatchMid = [0, 1.7, (HATCH.z0 + HATCH.z1) / 2];
const cowlMid = [POD.x - 0.15, POD.y + 0.2, (COWL.z0 + COWL.z1) / 2];

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  const work = async (id, label) => {
    await page.mouse.move(640, 400);
    const aimed = await point(id);
    const ok = aimed?.pointing === id;
    console.log(`point ${id}: ${aimed?.pointing ?? 'nothing'}`);
    if (!ok) await press(id);
    else await page.mouse.down().then(() => page.mouse.up());
    await wait(1600);
    const turn = await page.evaluate((n) => window.herdrWorld.voyage.scene()?.getObjectByName(n)?.rotation.z ?? null, id);
    console.log(`${id} (${label}) worked (${ok ? 'pointed and clicked' : 'pressed'}), turned ${turn === null ? 'not found' : turn.toFixed(2)}`);
    await page.mouse.move(640, 400);
    return ok;
  };
  console.log('docked', await docked(page));
  await seat(page);                                 // boarding ends in the seat
  await ashore(page);                               // these shots start from the deck off the port bow
  await leg('porch', { ok: true }, 'porch');
  await leg('to the foot of the ladder', await walkTo(page, [LADDER.foot + 0.3, 0, mid], { label: 'foot' }), 'porch');
  await leg('up the ladder over the sill', await walkTo(page, [0.42, SILL, mid], { label: 'up', where: 'room' }), 'cockpit');
  await leg('down aft onto the wing walk by the hatch', await route(page, [[0.5, SILL, 0.22], [0.88, SILL, 0.22], [0.88, WALK_Y, 0.05], [1.0, WALK_Y, -0.97]], { label: 'walk', tol: 0.12 }), 'wingwalk');
  await face(page, hatchMid);
  await wait(900);
  await shot('bays-1-hatch-shut');
  await leg('the hatch opened with its control', { ok: await work('wasp-hatch', 'hatch') }, 'wingwalk');
  await face(page, hatchMid);
  await wait(900);
  await shot('bays-2-hatch-open');
  await face(page, [0.05, 1.45, -1.15]);
  await wait(600);
  await shot('bays-3-bay-down');
  await fps(page, 'Wasp: on the wing walk, the hatch open');
  await leg('out along the beam to the port engine', await route(page, [[1.6, WALK_Y, -0.48], [2.3, WALK_Y, -0.23], [2.8, WALK_Y, 0.15]], { label: 'beam', tol: 0.2 }), 'nacelle');
  await face(page, cowlMid);
  await wait(900);
  await shot('bays-4-cowl-shut');
  await leg('the cowl lifted with its control', { ok: await work('wasp-cowl', 'cowl') }, 'nacelle');
  await leg('back to the pad\'s inboard corner, under the cowl\'s edge', await walkTo(page, [2.64, WALK_Y, -0.18], { label: 'corner', tol: 0.1 }), 'nacelle');
  await face(page, [POD.x - 0.3, POD.y + 0.05, 0.5]);
  await wait(900);
  await shot('bays-5-cowl-open');
  await face(page, [POD.x - 0.28, POD.y - 0.05, 0.95]);
  await wait(600);
  await shot('bays-6-engine-down');
  await fps(page, 'Wasp: at the port engine, the cowl up');
  await face(page, [0, 1.9, 0.4]);
  await wait(900);
  await shot('bays-7-beam-looking-back');
  await leg('back along the beam and up onto the sill', await route(page, [[2.3, WALK_Y, -0.23], [1.6, WALK_Y, -0.48], [1.05, WALK_Y, -0.45], [0.88, WALK_Y, 0.05], [0.88, SILL, 0.22], [0.5, SILL, 0.22], [0.42, SILL, mid]], { label: 'back', tol: 0.12 }), 'cockpit');
  await leg('down the ladder to the deck', await walkTo(page, [LADDER.foot + 0.4, 0, mid], { label: 'down', where: 'porch' }), 'porch');
  await leg('round to the port bow', await route(page, [[LADDER.foot + 0.6, 0, mid + 1.2], [1.25, 0, 2.45]], { label: 'bow', tol: 0.25 }), 'porch');
  await face(page, [0, (NOSE_WINDOW.y0 + NOSE_WINDOW.y1) / 2, (NOSE_WINDOW.z0 + NOSE_WINDOW.z1) / 2]);
  await wait(1200);
  await shot('bays-8-nose-bay');
  await leg('out to look back at the lids', await walkTo(page, [4.4, 0, 2.6], { label: 'off', tol: 0.3 }), 'porch');
  await face(page, [1.6, 1.6, -0.5]);
  await wait(1200);
  await shot('bays-9-lids-from-deck');
  sum(['wingwalk', 'nacelle']);
};
