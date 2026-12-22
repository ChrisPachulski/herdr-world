// One ship walked through every room of its plan in a browser of its own, with the page's clock
// held (tests/rig/clock.mjs), and what was found on the way. aboard.mjs is the walk; this file
// brings the page up, asks for one room after another and says what each answer means:
//
//   ship   the ship is at fault: a room no way leads to, a control that carries nobody, a door that
//          does not open, a stride with no floor drawn under it, a wall the eye goes through, a
//          shader that does not compile
//   walk   the walk is in doubt: the plan has a way and the feet stood still on it. The leg is
//          tried again first, from where they stopped, and a second time from the room before.
//   run    nothing was proven: the page did not open or the ship did not come aboard
import { loadavg } from 'node:os';
import { open, errors, logged, refused, brokenPrograms } from '../rig/lib.mjs';
import { stand } from '../rig/stand.mjs';
import { settled, board, closePanel } from '../rig/common.mjs';
import { aboard } from './aboard.mjs';
import { legFault } from './still.mjs';

export const RATE = 20;                             // frames timed in each room

const place = (at) => `(${at.map((v) => (+v).toFixed(2)).join(', ')})`;

// What the strides say: places with no floor drawn within 5 cm, and what was walked through.
export function strideFaults(strides) {
  const faults = [];
  if (strides.off.length) {
    const none = strides.off.filter((entry) => entry[3] === null).length;
    faults.push({ kind: 'floor', whose: 'ship', what: `${strides.off.length} of ${strides.looked} strides had no floor drawn within 5 cm of the plan's (${none} had none at all), first at ${place(strides.off[0].slice(0, 3))}${strides.off[0][3] === null ? '' : `, ${(strides.off[0][3] * 100).toFixed(0)} cm off`}` });
  }
  for (const [what, at] of strides.through) faults.push({ kind: 'wall', whose: 'ship', what: `the ${what.replace(' ', ' went through ')} at ${place(at)}` });
  return faults;
}

// What the way in and out says.
export function doorFaults(doors, beamed) {
  const fault = (what) => [{ kind: 'door', whose: 'ship', what }];
  if (beamed) {
    if (!doors.pad) return fault('the pad in the room could not be walked to');
    if (!doors.out) return fault('the beam did not set the owner down outside');
    return doors.in ? [] : fault('the beam did not bring the owner back aboard');
  }
  if (!doors.opened) return fault(`the doors do not open from inside (they stand ${Math.round(100 * (doors.ajar ?? 0))} % open after 25 s)`);
  if (!doors.out) return fault(`the owner cannot walk out through the open doors (they stand at ${place(doors.porch)})`);
  return doors.in ? [] : fault(`the owner cannot walk back in through the open doors (they stand at ${place(doors.back)})`);
}

// What a frame costs this machine in the Falcon's corridor, the room every other is held against:
// { ms, load, triangles }.
export async function pace() {
  const bridge = await stand(['falcon']);
  let browser = null;
  try {
    let page = null;
    ({ browser, page } = await open('', { port: bridge.port, pin: true, clock: true }));
    await settled(page, 'falcon');
    await board(page, (ms) => page.waitForTimeout(ms), 'falcon');
    await page.waitForTimeout(1200);
    await page.evaluate(() => window.herdrWorld.voyage.goTo('corridor'));
    await page.waitForTimeout(1000);
    const took = await page.steady.cost(60);
    return { ms: +took[30].toFixed(1), load: +loadavg()[0].toFixed(1), triangles: await page.evaluate(() => window.herdrWorld.renderer.info.render.triangles) };
  } finally {
    await browser?.close();
    await bridge.close();
  }
}

export async function walk(ship, { port = null, fps = true, say = () => {} } = {}) {
  const began = Date.now();
  const got = { ship, rooms: [], faults: [], retried: [], doors: null, strides: null, rates: [], seconds: 0 };
  const fault = (kind, whose, what) => got.faults.push({ kind, whose, what });
  for (const list of [errors, logged, refused]) list.length = 0;
  let bridge = null;
  let browser = null;
  try {
    let page = null;
    try {
      bridge = await stand([ship], { port });
      ({ browser, page } = await open('', { port: bridge.port, pin: true, clock: true }));
      await settled(page, ship);
      const landed = await board(page, (ms) => page.waitForTimeout(ms), ship);
      if (!landed.boarded || landed.timedOut) throw new Error(`the ship was not boarded: ${JSON.stringify(landed)}`);
    } catch (error) {
      fault('run', 'run', String(error.message).split('\n')[0]);
      return got;
    }
    await page.waitForTimeout(1200);
    await closePanel(page);
    await page.mouse.move(640, 400);                // the cursor in the middle of the view, where the eye looks: what it rests on is what F works
    const spec = (await import(new URL(`../../world/ships/${ship}.js`, import.meta.url).href)).default;
    const beamed = spec.interior.entry === 'beam';
    const areas = await page.evaluate(aboard, { ship });
    const up = await page.evaluate(() => __tour.rise());
    if (up.sitting) fault('seat', 'ship', `the owner cannot get up from ${up.sitting}, where the ship is boarded`);
    if (up.where === 'porch') fault('seat', 'ship', 'getting up from the seat put the owner outside');
    got.doors = await page.evaluate(beamed ? () => __tour.beam() : () => __tour.doors());
    got.faults.push(...doorFaults(got.doors, beamed));
    say(`${beamed ? 'beam' : 'doors'} ${JSON.stringify(got.doors)}`);
    if ((await page.evaluate(() => __tour.here())).where !== 'room') await page.evaluate((id) => __tour.place(id), areas[0]);
    let left = [...areas];
    const again = new Map();
    while (left.length) {
      const leg = await page.evaluate((wanted) => __tour.next(wanted), left);
      say(`${leg.ok ? 'reached' : 'not reached'} ${JSON.stringify(leg)}`);
      if (leg.id === null) {                        // no way over the plan from here to any room left
        for (const id of left) {
          fault('cut off', 'ship', `room ${id} cannot be got to: ${leg.why}`);
          got.rooms.push({ id, ok: false, why: leg.why });
        }
        break;
      }
      if (!leg.ok && (again.get(leg.id) ?? 0) < 2) {
        again.set(leg.id, (again.get(leg.id) ?? 0) + 1);
        got.retried.push({ id: leg.id, why: leg.why });
        if (again.get(leg.id) === 2) await page.evaluate((id) => __tour.place(id), got.rooms.findLast((room) => room.ok)?.id ?? areas[0]);
        continue;
      }
      left = left.filter((id) => id !== leg.id);
      const room = { id: leg.id, ok: leg.ok, at: leg.at, links: leg.links, tries: 1 + (again.get(leg.id) ?? 0) };
      got.rooms.push(room);
      if (!leg.ok) {
        room.why = leg.why;
        const { kind, whose } = legFault(leg.why);
        fault(kind, whose, `room ${leg.id}: ${leg.why}`);
        await page.evaluate((id) => __tour.place(id), leg.id);
        room.placed = await page.evaluate((id) => __tour.stood(id), leg.id);
      } else {
        if (!leg.inside) fault('room', 'ship', `room ${leg.id}: the feet are not inside it at its own spawn`);
        if (!leg.shown) fault('room', 'ship', `room ${leg.id} is not drawn with the owner standing in it`);
      }
      if (fps) {
        const took = await page.steady.cost(RATE);
        const drawn = await page.evaluate(() => ({ calls: window.herdrWorld.renderer.info.render.calls, triangles: window.herdrWorld.renderer.info.render.triangles }));
        got.rates.push({ id: leg.id, ms: +took[RATE / 2].toFixed(1), ...drawn });
      }
    }
    got.strides = await page.evaluate(() => __tour.strides());
    got.unpointed = await page.evaluate(() => [...window.__tour.unpointed]);
    got.faults.push(...strideFaults(got.strides));
    for (const id of got.unpointed) fault('control', 'ship', `${id} could not be pointed at from where the plan reaches it; it was worked by its name`);
    const shaders = await brokenPrograms(page);
    if (!shaders || shaders.lost) fault('shader', 'run', 'the page lost its GL context, so its shaders could not be asked for');
    else for (const program of shaders.broken) fault('shader', 'ship', `shader ${program.name} did not compile: ${program.why}`);
    got.programs = shaders?.made ?? 0;
  } catch (error) {
    fault('run', 'run', String(error.message).split('\n').slice(0, 2).join(' / '));
  } finally {
    await browser?.close().catch(() => {});
    await bridge?.close();
    for (const text of new Set(errors)) fault('page', 'ship', `the page threw: ${String(text).split('\n')[0]}`);
    for (const text of new Set(logged)) fault('page', 'ship', `the page wrote an error: ${String(text).split('\n')[0].slice(0, 200)}`);
    got.refused = refused.length;
    got.seconds = +((Date.now() - began) / 1000).toFixed(1);
  }
  return got;
}
