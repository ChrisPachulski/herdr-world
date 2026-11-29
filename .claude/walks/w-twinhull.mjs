// The Twinhull walked in as the owner takes it, with held keys: boarded in one press at the stair
// head, down onto the porch between the bows and back up
// the airstair into the ramp bay, through the port door into the cabin and back, through the
// starboard door into the middeck and back, round the well to the ladder and up it through the
// floor hatch into the pod, back to the aft station, into the pilot's seat, T to take off, the burn,
// orbit, home, up out of the seat, down the ladder and down the stair onto the deck. Ladders are
// worked by their controls (act 'go', a climb), as the owner works them. Every measure is
// twinhull/plan.js's, read from the lane the bridge serves.
//
//   BERTH=twinhull PORT=<port> UNCAP=1 node run.mjs "" w-twinhull.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, legs, fps, closePanel, face, aim } from './common.mjs';

const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/twinhull/plan.js')).href);
const { STAIR, SILL, LAYOUT, PORCH } = P;
const D = LAYOUT.doors.z;                                                // the bay's side doors
const [LX, LZ] = LAYOUT.ladder.at;

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, 'twinhull');
  // A control is found the way the owner finds it: the session window put away, the head turned to
  // its part and the pointer on it, the room's hover naming that control. Then it is worked. A part
  // whose geometry is built in place (the nav display) has its origin at the room's, so the head and
  // the pointer go to the middle of what is drawn of it.
  const middle = (part) => page.evaluate((n) => {
    const o = window.herdrWorld.voyage.scene().getObjectByName(n);
    if (!o) return null;
    const V = window.herdrWorld.camera.position.constructor;
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    o.updateWorldMatrix(true, true);
    o.traverse((m) => {
      if (!m.geometry) return;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const v = new V(x, y, z).applyMatrix4(m.matrixWorld);
        [v.x, v.y, v.z].forEach((c, i) => { lo[i] = Math.min(lo[i], c); hi[i] = Math.max(hi[i], c); });
      }
    });
    return lo[0] === Infinity ? null : lo.map((v, i) => (v + hi[i]) / 2);
  }, part);
  const reach = async (id, part) => {
    await closePanel(page);
    const c = await middle(part);
    if (c) await face(page, c); else await aim(page, part);
    await wait(300);
    const at = c ? await page.evaluate((w) => {
      const { camera } = window.herdrWorld;
      const v = new camera.position.constructor(...w).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return { at: w, screen: null };
      const box = document.getElementById('view').getBoundingClientRect();
      return { at: w, screen: [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height] };
    }, c) : await point(part);
    if (c && at.screen) {
      await page.mouse.move(at.screen[0], at.screen[1]);
      await wait(200);
      at.pointing = (await rep(page)).pointing;
    }
    const got = at?.pointing?.id ?? at?.pointing ?? null;
    console.log(`  pointing ${id}:`, JSON.stringify(got), JSON.stringify(at?.at?.map((v) => +v.toFixed(2))), at?.screen ? '' : 'part off screen');
    return leg(`point ${id}`, { ok: got === id });
  };
  const climb = async (label, id, part, zone) => {
    await reach(id, part);
    await press(id);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    return leg(label, { ok: r.zone === zone && !r.timedOut });
  };
  // Boarding is one press (main 2c948e4): the owner is set down just inside the doors, at the stair
  // head, not on the porch. Out down the stair onto the porch between the bows, to walk in from it.
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  await page.evaluate(() => window.herdrWorld.voyage.drop('twinhull'));
  const inside = await until(page, (r) => r.where === 'room' && r.mode === 'seated', 20000);
  await leg('boarded in one press, just inside the doors', { ok: inside.where === 'room' && !inside.timedOut });
  await leg('down the stair onto the porch between the bows', await walkTo(page, [0, 0, PORCH.stand[2]], { label: 'porch', where: 'porch' }), 'porch');
  await face(page, [0, P.MAIN, STAIR.hinge[2]]);
  await wait(1200);
  await shot('twinhull-1-porch');
  await leg('to the stair foot', await walkTo(page, [0, 0, STAIR.foot + 0.6], { label: 'foot' }));
  await face(page, [0, P.MAIN + 1.0, STAIR.hinge[2]], 0.25);
  await wait(2500);
  console.log('at the foot', JSON.stringify(await rep(page)));
  await shot('twinhull-2-stair-foot');
  // Through the doorway only by crossing it: a waypoint short enough that standing outside the sill
  // never counts as being through.
  await leg('up the stair through the doorway', await walkTo(page, [0, 0, SILL[2] - 0.3], { label: 'up', where: 'room', tol: 0.1 }), 'room');
  await leg('up the stair onto the bay floor', await route(page, [[0, 0, STAIR.hinge[2] + 0.2], [0, 0, -1.8]], { label: 'head', tol: 0.3 }), 'bay');
  await face(page, [0, P.MAIN + 1.2, 3.5], 0);
  await wait(900);
  await shot('twinhull-3-bay');
  await fps(page, 'Twinhull: ramp bay, looking forward over the well');
  await leg('through the port door into the cabin', await route(page, [[1.4, 0, D], [2.9, 0, D], [3.8, 0, D], [3.8, 0, 0.5]], { label: 'cabin', tol: 0.3 }), 'cabin');
  await face(page, [3.8, P.MAIN + 1.4, -6.0], 0);
  await wait(900);
  await shot('twinhull-4-cabin');
  await fps(page, 'Twinhull: cabin, looking aft down the aisle');
  await leg('back out into the bay', await route(page, [[3.8, 0, D], [2.9, 0, D], [1.4, 0, D]], { label: 'cabin out', tol: 0.3 }), 'bay');
  await leg('through the starboard door into the middeck', await route(page, [[-1.4, 0, D], [-2.9, 0, D], [-3.8, 0, D], [-3.8, 0, 1.0]], { label: 'middeck', tol: 0.3 }), 'middeck');
  await face(page, [-3.8, P.MAIN + 1.4, 4.4], 0);
  await wait(900);
  await shot('twinhull-5-middeck');
  await leg('back out into the bay', await route(page, [[-3.8, 0, D], [-2.9, 0, D], [-1.4, 0, D]], { label: 'middeck out', tol: 0.3 }), 'bay');
  await leg('round the well to the ladder', await route(page, [[1.35, 0, -1.0], [1.35, 0, 2.4], [LX, 0, LZ - 0.6]], { label: 'ladder', tol: 0.3 }), 'bay');
  await climb('up the ladder through the floor hatch', 'bay-ladder', 'twinhull-ladder', 'pod');
  await face(page, [0, P.POD + 1.2, 6.5], 0);
  await wait(900);
  await shot('twinhull-6-flightdeck');
  await fps(page, 'Twinhull: flight deck under the canopy');
  await leg('back to the aft station', await route(page, [[-0.3, 0, 1.6], [0, 0, 0.3]], { label: 'aft', tol: 0.3 }), 'aftstation');
  await leg('forward to the flight deck', await route(page, [[-0.3, 0, 1.8], [-0.6, 0, 2.7]], { label: 'fore', tol: 0.3 }), 'flightdeck');
  await reach('pod-pilot', 'twinhull-pilot-seat');
  await press('pod-pilot');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(900);
  await shot('twinhull-7-helm');
  await fps(page, 'Twinhull: seated at the helm');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(2400);
  await shot('twinhull-8-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with T, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('twinhull-9-orbit');
  await reach('pod-home', 'twinhull-nav');
  await press('pod-home');
  const docked = await until(page, (r) => r.phase === 'docked', 180000);
  await leg('home with the nav control, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(800);
  await leg('stood up', { ok: !(await rep(page)).sitting });
  await leg('to the hatch', await walkTo(page, [LX - 0.2, 0, LZ - 0.75], { label: 'hatch', tol: 0.3 }), 'flightdeck');
  await climb('down the ladder to the bay', 'pod-hatch', 'twinhull-hatch', 'bay');
  await leg('round the well to the stair lever', await route(page, [[1.35, 0, 2.4], [1.35, 0, -1.6]], { label: 'lever', tol: 0.3 }), 'bay');
  await reach('bay-ramp', 'twinhull-ramp-lever');
  await press('bay-ramp');
  const lowered = await until(page, (r) => r.ajar >= 0.999, 20000);
  await leg(`the stair lowered with its lever (${lowered.ajar})`, { ok: lowered.ajar >= 0.999 });
  await leg('to the stair head', await route(page, [[1.35, 0, -2.55], [0, 0, -2.55], [0, 0, -1.9]], { label: 'head 2', tol: 0.3 }), 'bay');  // round aft of the lever's post
  await leg('down the stair to the porch', await route(page, [[0, 0, -0.6], [0, 0, SILL[2] + 0.4], [0, 0, STAIR.foot + 0.3]], { label: 'down', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the stair onto the deck', await walkTo(page, [0, 0, PORCH.stand[2]], { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['stair', 'bay', 'cabin', 'middeck', 'flightdeck', 'aftstation']);
};
