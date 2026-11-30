// The Trident, walked with held keys. Boarding sets the owner down inside, in the airlock behind the
// crew hatch with the hatch shut (as it does on every walk-in ship), so first out the way in: the
// hatch opened from inside, out over the porch and down the ladder into the slot between the port
// and middle prongs. From there off the port bow and back, up the ladder as the hatch opens, across
// the porch into the airlock,
// through the inner hatch into the survey bay, into the galley, aft through the bay's hatch to the
// crew quarters and into each booth, back to the bay's forward end, up the ladder into the dome,
// sit at the helm, then back down and out the way it came. Pictures at the way in, in each room and
// from the helm. The berth is this page's own when no bridge berths a Trident (BERTH=trident).
//
//   PORT=<port> UNCAP=1 BERTH=trident node run.mjs "" w-trident.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, fps, board, face } from './common.mjs';

const SHIP = 'trident';
const P = await import(path.join(process.env.LANE, 'world/ships/trident/plan.js'));
const { HATCH, LADDER, BLOCK, LAYOUT } = P;
const X = HATCH.x;
const OUT = [[X, 0, BLOCK.front + 0.3], [X, 0, LADDER.foot + 0.4], [X, 0, 1.5]];  // over the porch, down the ladder and into the slot
// From inside, facing out of the hatch: walking up to the doors facing them opens them by itself,
// so F is pressed only if they have not started to move, since F toggles them; then the whole
// opening is waited for (the porch and the ladder bear weight only once they are out and down).
async function unshut(page) {
  await face(page, [X, HATCH.sill + 1.2, 0], null);
  const s0 = (await rep(page)).ajar;
  const moving = await until(page, (r) => r.ajar >= 1 || r.ajar > s0 + 0.01, 2500);
  if (moving.timedOut) await key(page, 'KeyF');
  return until(page, (r) => r.ajar >= 0.99, 30000);
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  const climb = async (label, id, zone) => {
    await press(id);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    return leg(label, { ok: r.zone === zone && !r.timedOut });
  };
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('aboard in the airlock, behind the crew hatch', { ok: true }, 'airlock');
  const opened = await unshut(page);
  await leg(`the hatch opens, the porch slides out and the ladder comes down, from inside (${opened.ajar})`, { ok: opened.ajar >= 0.99 });
  await leg('out over the porch and down the ladder into the slot (the way in)', await route(page, OUT, { label: 'first out' }), 'porch');
  await leg('off the port bow', await walkTo(page, [5.5, 0, 9.5], { label: 'bow' }));
  await face(page, [0, 3.2, -4], 0);
  await wait(800);
  await shot('trident-0-port-bow');
  await leg('back into the slot', await route(page, [[X, 0, 6.0], [X, 0, 1.7]], { label: 'slot' }));
  await face(page, [X, 2.6, BLOCK.front], 0.05);
  await wait(800);
  await shot('trident-1-slot');
  await leg('to the ladder foot', await walkTo(page, [X, 0, LADDER.foot + 0.35], { label: 'foot' }));
  await face(page, [X, 3.0, BLOCK.front], 0.25);
  await wait(3500);
  await shot('trident-2-ladder-open');
  await fps(page, 'Trident: the way in, the ladder foot looking up');
  await leg('up the ladder and across the porch into the airlock', await route(page, [[X, 0, LADDER.head + 0.2], [X, 0, BLOCK.front - 0.6]], { label: 'in', tol: 0.3 }), 'airlock');
  await leg('aft to the inner hatch', await route(page, [[LAYOUT.inner.x, 0, -4.2], [LAYOUT.inner.x, 0, -5.2]], { label: 'inner' }), 'bay');
  await face(page, [0, 3.0, -9.0], 0);
  await wait(700);
  await shot('trident-3-bay');
  await fps(page, 'Trident: the bay looking aft');
  await leg('into the galley', await route(page, [[-1.2, 0, -5.03], [LAYOUT.galleyDoor.x, 0, -4.9], [LAYOUT.galleyDoor.x, 0, -4.3], [-1.6, 0, -4.1]], { label: 'galley' }), 'galley');
  await leg('back into the bay and aft', await route(page, [[LAYOUT.galleyDoor.x, 0, -4.9], [-1.2, 0, -5.03], [-0.9, 0, -7.0], [0, 0, -8.6]], { label: 'aft' }), 'bay');
  await leg('through the aft hatch to the lobby', await route(page, [[0, 0, -9.7]], { label: 'lobby', tol: 0.2 }), 'bunks');  // the lobby's floor starts 0.3 m past the hatch: stop on it, not in the hatch
  for (const b of LAYOUT.booths) await leg(`into the ${b.name} booth`, await route(page, [[b.s * 0.4, 0, -9.6], [b.s * 1.5, 0, -9.55]], { label: b.name }), 'bunks');
  await face(page, [2.6, 2.4, -10.2], 0);
  await wait(500);
  await shot('trident-4-booth');
  // Round the ladder's rungs on the starboard side, between them and the station chairs, then in to its foot.
  await leg('back to the bay and the ladder', await route(page, [[0.4, 0, -9.6], [0, 0, -8.6], [1.1, 0, -6.6], [1.1, 0, -5.5], [0.6, 0, -5.5], [0, 0, LAYOUT.ladder.foot]], { label: 'ladder' }), 'bay');
  await climb('climb to the dome', 'trident-ladder-up', 'dome');
  await face(page, [0, 5.2, 4], 0.0);
  await wait(700);
  await shot('trident-5-dome');
  await fps(page, 'Trident: the dome deck looking forward');
  await press('trident-helm');
  await wait(2500);
  await page.keyboard.press('Escape');                              // the session window first, then the card stays: the view from the helm
  await wait(1200);
  await shot('trident-6-helm');
  await fps(page, 'Trident: seated at the helm');
  // From the seat, turned to port: the throttles and the home key answer pointing, clear of the card.
  await page.keyboard.down('KeyQ'); await wait(700); await page.keyboard.up('KeyQ'); await wait(600);
  await shot('trident-6b-helm-port');
  for (const part of ['trident-throttle', 'trident-home-key']) { console.log('SEATED point', part, JSON.stringify(await point(part))); await page.mouse.move(640, 300); await wait(300); }
  await page.keyboard.down('KeyE'); await wait(700); await page.keyboard.up('KeyE'); await wait(400);
  await page.keyboard.press('Escape');                              // and stand up
  await wait(1200);
  await climb('climb back down to the bay', 'trident-ladder-down', 'bay');
  await leg('forward through the inner hatch to the airlock', await route(page, [[0.9, 0, -5.4], [LAYOUT.inner.x, 0, -5.0], [LAYOUT.inner.x, 0, -4.2], [X, 0, -3.2]], { label: 'airlock' }), 'airlock');
  await leg('out over the porch and down the ladder', await route(page, OUT, { label: 'out' }));
  sum(['airlock', 'bay', 'galley', 'bunks', 'dome']);
};
