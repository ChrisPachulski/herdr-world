// The Rocinante, walked with held keys: aboard on the airlock deck, the four suit lockers and the gun
// locker each opened (pointed at), the airlock cycled from its panel, out through the chamber and the
// outer doors onto the dock gantry and down its ramp to the porch, back up and in; then the ladder
// from deck to deck (the galley, the crew deck, the medical bay, ops, the cockpit) with every room
// walked and every control worked once (the coffee machine, the table, the cabin doors and bunk, the
// autodoc and its bed, the couches, the PDC panel, the plot, the nav, comms); the crew lift down and
// up; at the helm, the throttle to take off, the burn, orbit, the nav home, stand up and walk back
// out the way in. Controls the owner must reach from a seat or a tight spot are pointed at
// (reach.mjs), the rest worked by their id. The Rocinante is berthed in this page when no bridge
// berths one: run.mjs makes it with BERTH=rocinante, or this walk does it.
//
//   BERTH=rocinante PORT=<port> UNCAP=1 node run.mjs "" w-rocinante.mjs <outdir>
//
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const SHIP = 'rocinante';
const LANE = process.env.LANE || path.resolve(import.meta.dirname, '../..');
const rig = process.env.ROCI_RIG || path.resolve(LANE, '..', 'rig');
const rigModule = (file) => import(pathToFileURL(path.join(rig, file)).href);
const { reacher } = await rigModule('reach.mjs');
const { rep, walkTo, route, until, key, legs, fps, board, face } = await rigModule('common.mjs');
const { PORCH, DECKS, STOPS, COCKPIT, inShop, inEngineering, inOps, inLockers, inGalley, inCabins, inMedbay } = await import(path.join(LANE, 'world/ships/rocinante/plan.js'));
const { GANTRY, SILL } = await import(path.join(LANE, 'world/ships/rocinante/hull.js'));

const PARTS = ['roci-shop-stair', 'roci-shop-stair-down', 'roci-ladder-up-airlock', 'roci-lift-airlock', 'roci-shop-down', 'roci-shop-up', 'roci-engineering-down', 'roci-engineering-up', 'roci-ladder-up-ops', 'roci-ladder-down-cockpit', 'roci-locker-holden', 'roci-locker-nagata', 'roci-locker-kamal', 'roci-locker-burton', 'roci-gun-locker', 'roci-cycle', 'roci-airlock-inner-open', 'roci-airlock-inner-close', 'roci-airlock-outer-open', 'roci-airlock-outer-close', 'roci-shop-diagnostics', 'roci-reactor-status', 'roci-cargo-hatch', 'roci-cargo-out', 'roci-galley-cargo', 'roci-ladder-up-galley', 'roci-ladder-down-galley', 'roci-lift-galley', 'roci-coffee', 'roci-galley-comms', 'roci-table', 'roci-door-kamal', 'roci-door-burton', 'roci-door-head', 'roci-door-holden', 'roci-bunk', 'roci-autodoc-display', 'roci-autodoc-bed', 'roci-couch-command', 'roci-couch-station', 'roci-couch-tactical', 'roci-couch-nav', 'roci-ladder-up-gantry', 'roci-ladder-down-gantry', 'roci-ladder-down-ops', 'roci-lift-ops', 'roci-pdc-panel', 'roci-plot', 'roci-nav', 'roci-couch-copilot', 'roci-touch-toggle', 'roci-comms', 'roci-pilot', 'roci-throttle', 'roci-nav-cockpit', 'roci-lift-cabins', 'roci-lift-medbay', ...STOPS.flatMap((deck) => STOPS.filter((to) => to !== deck).map((to) => `roci-lift-${deck}-${to}`))];
const STAIR = (GANTRY.x[0] + GANTRY.x[1]) / 2;
// The stair is walked square on, off its foot and onto it a step out on the deck: a newel post
// stands at each corner of the foot (plan.js PORCH.blocks), and the straight line between the
// foot's middle and where getting out sets the owner down (PORCH.exit) runs into the port one.
const OFF = PORCH.exit ?? PORCH.stand;
export const GANTRY_DOWN = [[STAIR, 0, 0.8], [STAIR, 0, 2.0], [STAIR, 0, 5.5], [STAIR, 0, 6.6], [STAIR, 0, 8.9], [STAIR, 0, 9.9], [OFF[0], 0, OFF[2]]];
export const GANTRY_UP = [[STAIR, 0, 9.9], [STAIR, 0, 8.9], [STAIR, 0, 6.6], [STAIR, 0, 2.0], [STAIR, 0, 0.5], [-3.6, 0, 0.1]];

// A Rocinante berthed in this page only, when no bridge berths one. Every message of the bridge is
// changed before the page reads it, so the hall loads the ship's module with it: the ship joins
// this machine's bay on a free berth, or, the bay being full, takes the last ship's.
export async function docked(page) {
  await page.addInitScript((id) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host);
      if (!bay || state.machines.some((m) => m.workspaces.some((w) => w.ship === id))) return false;
      const stood = bay.workspaces.filter((w) => w.ship);
      let slot = [...Array(bay.berths).keys()].find((s) => !stood.some((w) => w.slot === s));
      if (slot === undefined) {
        const gone = stood.reduce((a, b) => (a.slot > b.slot ? a : b));
        slot = gone.slot;
        for (const w of stood.filter((s) => s.ship === gone.ship)) w.ship = null;
      }
      const lender = bay.workspaces.find((w) => w.agents.length);
      bay.workspaces.push({
        id: 'local' + id, label: id + ' (this page)', shells: 0, latest: lender?.latest ?? null,
        agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship: id, slot, system: lender?.system ?? id + ' trial', custom: null,
      });
      return true;
    };
    const prior = Object.getOwnPropertyDescriptor(EventSource.prototype, 'onmessage');
    Object.defineProperty(EventSource.prototype, 'onmessage', {
      ...prior,
      set(handler) {
        if (typeof handler !== 'function' || !this.url.includes('/events')) return prior.set.call(this, handler);
        return prior.set.call(this, (event) => {
          const state = JSON.parse(event.data);
          const sent = add(state) ? new MessageEvent('message', { data: JSON.stringify(state), origin: event.origin }) : event;
          return handler.call(this, sent);
        });
      },
    });
  }, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
}

// The session window a seat opens covers the view; Escape puts it away (the first press, with the
// window up, only closes it), and one more stands the owner up.
const windowUp = (page) => page.evaluate(() => { const p = document.getElementById('panel'); return !!(p && !p.hidden && p.getBoundingClientRect().width > 0 && getComputedStyle(p).display !== 'none'); });
async function closePanel(page, patient = 0) {
  for (let t = 0; t < patient && !(await windowUp(page)); t += 250) await page.waitForTimeout(250);
  if (await windowUp(page)) {
    await key(page, 'Escape');
    await page.waitForTimeout(700);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
}

// The feet's way to a point, found on the plan itself (floorplan.js, run in the page): a breadth-first
// search over the cells the feet reach by walking, then the shortest string of straight strides.
// A point nobody can stand on is taken as the reachable cell nearest it.
async function way(page, goal, y = null) {
  return page.evaluate(async ([id, gx, gz, gy]) => {
    const { standAt, walkStep } = await import('/world/floorplan.js');
    const plan = (await import(`/world/ships/${id}.js`)).default.interior.plan;
    const f = window.herdrWorld.voyage.drive().feet;
    const S = 0.15;
    const key = (i, j, yy) => `${i},${j},${Math.round(yy * 100)}`;
    const at = (i, j, yy) => ({ x: i * S, y: yy, z: j * S });
    const next = (i, j, yy, di, dj) => walkStep(at(i, j, yy), di * S, dj * S, (x, z) => standAt(plan, x, z, yy, true), plan);
    // The cell the feet are on: the nearest standable one of the grid round them (an aisle can be narrower than a cell).
    let [i0, j0] = [Math.round(f.x / S), Math.round(f.z / S)];
    let first = null;
    for (const [di, dj] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const at0 = standAt(plan, (i0 + di) * S, (j0 + dj) * S, f.y, true);
      if (at0) { first = at0; i0 += di; j0 += dj; break; }
    }
    if (!first) return null;
    const seen = new Map([[key(i0, j0, first.y), null]]);
    const cells = [[i0, j0, first.y]];
    for (let k = 0; k < cells.length; k++) {
      const [i, j, yy] = cells[k];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const n = next(i, j, yy, di, dj);
        if (!n || Math.abs(n.x - (i + di) * S) > 1e-6 || Math.abs(n.z - (j + dj) * S) > 1e-6 || seen.has(key(i + di, j + dj, n.y))) continue;
        seen.set(key(i + di, j + dj, n.y), key(i, j, yy));
        cells.push([i + di, j + dj, n.y]);
      }
    }
    const want = gy ?? f.y;
    let best = null;
    for (const c of cells) {
      const d = Math.hypot(c[0] * S - gx, c[1] * S - gz) + Math.abs(c[2] - want) * 4;
      if (!best || d < best.d) best = { d, c };
    }
    const chain = [];
    for (let k = key(...best.c); k; k = seen.get(k)) chain.unshift(k.split(',').map(Number));
    const pts = chain.map(([i, j]) => [i * S, j * S]);
    const out = [];
    let a = 0;
    while (a < pts.length - 1) {
      let b = pts.length - 1;
      for (; b > a + 1; b--) {
        let p = { x: pts[a][0], y: chain[a][2] / 100, z: pts[a][1] };
        const len = Math.hypot(pts[b][0] - p.x, pts[b][1] - p.z);
        let ok = true;
        for (let s = 0; s < Math.ceil(len / 0.1) && ok; s++) {
          const q = walkStep(p, (pts[b][0] - pts[a][0]) / len * 0.1, (pts[b][1] - pts[a][1]) / len * 0.1, (x, z) => standAt(plan, x, z, p.y, true), plan);
          ok = !!q && Math.abs((q.x - pts[a][0]) * (pts[b][1] - pts[a][1]) - (q.z - pts[a][1]) * (pts[b][0] - pts[a][0])) / len < 0.02;
          p = q ?? p;
        }
        if (ok && Math.hypot(p.x - pts[b][0], p.z - pts[b][1]) < 0.12) break;
      }
      out.push([pts[b][0], chain[b][2] / 100, pts[b][1]]);
      a = b;
    }
    return { points: out, gap: best.d, start: [i0 * S, first.y, j0 * S] };
  }, [SHIP, goal[0], goal[1], y]);
}

// The nearest cell the feet can stand on, found on rings round them: for when a stride has ended on
// a block's edge, where the plan gives the feet no floor and no route can be planned from there.
async function nearestFloor(page) {
  return page.evaluate(async (id) => {
    const { standAt } = await import('/world/floorplan.js');
    const plan = (await import(`/world/ships/${id}.js`)).default.interior.plan;
    const f = window.herdrWorld.voyage.drive().feet;
    for (let r = 0.05; r <= 0.8; r += 0.05) {
      for (let a = 0; a < 24; a++) {
        const x = f.x + r * Math.cos(a / 24 * Math.PI * 2);
        const z = f.z + r * Math.sin(a / 24 * Math.PI * 2);
        const at = standAt(plan, x, z, f.y, true);
        if (at && Math.abs(at.x - x) < 1e-6 && Math.abs(at.z - z) < 1e-6) return [x + 0.5 * (x - f.x) / r * 0.1, f.y, z + 0.5 * (z - f.z) / r * 0.1];
      }
    }
    return null;
  }, SHIP);
}

export default async ({ page, wait, shot: picture, press, point }) => {
  // A picture a loaded machine is too slow to take is said to be missing, and the walk goes on.
  const shot = (name) => picture(name).catch((error) => console.log('NO PICTURE', name, error.message.split('\n')[0]));
  const { leg, sum } = legs(page, SHIP);
  const { reach } = reacher({ page, wait, press, point, leg, parts: PARTS });
  // Walk to (x, z) on the plan by the shortest way; the leg passes when the feet are in `area`.
  // A stride that stops, or ends on an edge with no floor, is planned again from where it ended (stepping off the edge first), up to four
  // tries, and taken closer to each corner: 0.3 m short of one beside a doorway, the next stride meets the jamb.
  const to = async (label, goal, area, y = null) => {
    let got = { ok: false };
    for (let tries = 0; tries < 4 && got.ok === false; tries++) {
      let w = await way(page, goal, y);
      if (!w) {
        const near = await page.evaluate((g) => { const f = window.herdrWorld.voyage.drive().feet; return Math.hypot(f.x - g[0], f.z - g[1]); }, goal);
        if (near < 0.6) { got = { ok: true }; break; }   // an aisle narrower than the plan's cells: already at the spot asked
        const off = await nearestFloor(page);
        if (!off) break;
        console.log('  ' + label + ': off an edge, to ' + off.map((v) => +v.toFixed(2)));
        await route(page, [off], { label: label + ' (off the edge)', tol: 0.08 });
        w = await way(page, goal, y);
        if (!w) continue;
      }
      if (w.gap > 0.6) console.log('  ' + label + ': nearest floor is ' + w.gap.toFixed(2) + ' m from the point asked');
      // The way is planned from the cell nearest the feet; feet stopped at a block's corner step onto that cell first.
      if (tries) await route(page, [w.start], { label: label + ' (off the corner)', tol: 0.05 });
      got = await route(page, w.points, { label: tries ? label + ' (try ' + (tries + 1) + ')' : label, tol: tries ? 0.08 : 0.3 });
      // Held up on the way by a slow frame, the feet can stop in the right area and short of the place asked.
      const last = w.points.at(-1);
      if (last && got.ok !== false && await page.evaluate((g) => { const f = window.herdrWorld.voyage.drive().feet; return Math.hypot(f.x - g[0], f.z - g[2]); }, last) > 0.9) got = { ok: false };
    }
    return leg(got.ok === false ? label + ' (no floor under the feet)' : label, got, area);
  };
  const climb = async (label, id, zone) => {
    const part = {
      'shop-down': 'roci-shop-down',
      'shop-up': 'roci-shop-up',
      'shop-stair': 'roci-shop-stair',
      'shop-stair-down': 'roci-shop-stair-down',
      'engineering-down': 'roci-engineering-down',
      'engineering-up': 'roci-engineering-up',
      'ops-up': 'roci-ladder-up-ops',
      'cockpit-down': 'roci-ladder-down-cockpit',
      'gantry-up': 'roci-ladder-up-gantry',
      'gantry-down': 'roci-ladder-down-gantry',
      'galley-cargo': 'roci-galley-cargo',
      'cargo-out': 'roci-cargo-out',
    }[id];
    const ladder = /^(.+)-(up|down)$/.exec(id);
    const lift = /^(.+)-lift(-.+)?$/.exec(id);              // the lift's door, or a button on the board beside it
    if (lift) await reach(id, `roci-lift-${lift[1]}${lift[2] ?? ''}`);
    else if (part) await reach(id, part);
    else if (ladder) await reach(id, `roci-ladder-${ladder[2]}-${ladder[1]}`);
    else await press(id);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    await wait(500);
    return leg(label, { ok: r.zone === zone && !r.timedOut }, zone);
  };
  const rise = async () => {
    await closePanel(page);
    for (let i = 0; i < 2; i++) {
      if (!(await rep(page)).sitting) break;
      await key(page, 'Escape');
      await wait(1000);
    }
    return rep(page);
  };
  const sit = async (label, id, part, patient = 0) => {
    await reach(id, part);
    await wait(1800);
    const r = await rep(page);
    await leg(label + ' (' + r.sitting + ')', { ok: !!r.sitting });
    await closePanel(page, patient);
    await wait(600);
    return r;
  };
  const stand = async (label) => {
    const r = await rise();
    return leg(label, { ok: !r.sitting });
  };
  // A door button in the chamber, pointed at with the head turned from where the eye really is.
  // The room is grown from the hull and comes back to the hull's measure near the outer doorway,
  // the eye with it (cabin.js stature: about 2.2 m beside the buttons), so reach.mjs's aim, which
  // takes the eye as 1.7 m over the feet, tilts the head up past the top row and off the view.
  const button = async (id, part) => {
    await page.evaluate((n) => {
      const { voyage, camera } = window.herdrWorld;
      const o = voyage.scene().getObjectByName(n);
      o.updateWorldMatrix(true, true);
      camera.updateMatrixWorld();
      const v = o.getWorldPosition(o.position.clone());
      const e = camera.getWorldPosition(camera.position.clone());
      const f = voyage.drive().feet;
      f.yaw = Math.atan2(-(v.x - e.x), -(v.z - e.z));
      f.pitch = Math.atan2(v.y - e.y, Math.hypot(v.x - e.x, v.z - e.z));
    }, part);
    await wait(400);
    let pointing = (await point(part))?.pointing ?? null;
    for (let k = 0; k < 4 && pointing !== id; k += 1) {
      await wait(250);
      pointing = (await rep(page)).pointing;
    }
    await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    return press(id);
  };
  const work = async (id, part, pause = 1000) => {
    await reach(id, part);
    await wait(pause);
    await closePanel(page);
  };

  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length, null, { timeout: 60000 }).catch(() => {});
  if (!(await page.evaluate((id) => !!window.herdrWorld.sorties?.list().some((s) => s.id === id), SHIP))) await docked(page);
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('aboard on the airlock deck', { ok: true }, 'airlock');
  await fps(page, 'Rocinante: the airlock deck, the way in');

  const lock = (x, z) => { const at = inLockers([x, 0, z]); return [at[0], at[2]]; };   // the airlock deck's own metres
  // How far each pair of leaves is from shut, 0 to 0.92 m, waited for to be open or shut as asked.
  const apart = () => page.evaluate(() => ['inner', 'outer'].map((side) => 0.919 - Math.abs(window.herdrWorld.voyage.scene()?.getObjectByName('door_' + side)?.position.x ?? 0)));
  const leaves = async (inner, outer) => {
    await page.waitForFunction(([inside, outside]) => {
      const scene = window.herdrWorld.voyage.scene();
      const clear = (side) => 0.919 - Math.abs(scene?.getObjectByName('door_' + side)?.position.x ?? 0);
      return [['inner', inside], ['outer', outside]].every(([side, open]) => (open ? clear(side) > 0.88 : clear(side) < 0.02));
    }, [inner, outer], { timeout: 20000 }).catch(async (e) => { console.log('LEAVES FAIL want', inner, outer, JSON.stringify(await apart()), JSON.stringify(await page.evaluate(() => ({ where: window.herdrWorld.walker?.where, feet: window.herdrWorld.walker?.feet })))); throw e; });
  };

  // In by the tube from the hull's doorway: the inner doors open once whoever came by it is in the
  // lock and the outer have shut behind them.
  await to('up the tube into the lock', lock(0, 1.6), 'airlock');
  await face(page, [6, 1.7, 0], null);
  await leaves(true, false);

  // The suit bays: four of the five, then the gun locker by the recess.
  for (const [id, part, z] of [['airlock-suit', 'roci-locker-holden', 4.5], ['airlock-suit-nagata', 'roci-locker-nagata', 5.1], ['airlock-suit-kamal', 'roci-locker-kamal', 5.9], ['airlock-suit-burton', 'roci-locker-burton', 6.7]]) {
    await to('to ' + part, lock(1.3, z), 'airlock');
    await work(id, part, 1200);
  }
  await shot('rocinante-0-lockers');
  await to('to the gun locker', lock(-1.6, 4.6), 'airlock');
  await work('airlock-guns', 'roci-gun-locker', 1200);

  await to('to the keypad by the inner doors', lock(1.2, 4.35), 'airlock');
  await reach('airlock-cycle', 'roci-cycle');
  await leaves(true, false);
  await to('before the inner doors', lock(0.1, 4.6), 'airlock');
  await to('through the inner doors into the lock', lock(0, 2.0), 'airlock');
  await to('before the status panel', lock(-0.6, 2.2), 'airlock');
  // At the panel the feet stand out of the doorways' line (|z| 0.54 and over), where no walking or
  // turning of the head works a door (airlock.js): the buttons alone do. Which pair the walk in left
  // open depends on the last stride's heading, so both are shut first.
  await route(page, [[lock(-0.75, 2.2)[0], 0, lock(-0.75, 2.2)[1]]], { label: 'square to the panel', tol: 0.04 });
  await button('airlock-inner-close', 'roci-airlock-inner-close');
  await button('airlock-outer-close', 'roci-airlock-outer-close');
  await shot('rocinante-1b-door-buttons');
  await leaves(false, false);
  await button('airlock-outer-open', 'roci-airlock-outer-open');
  await leaves(false, true);
  await button('airlock-outer-close', 'roci-airlock-outer-close');
  await leaves(false, false);
  await button('airlock-inner-open', 'roci-airlock-inner-open');
  await leaves(false, false);
  await leaves(true, false);
  await leg('closed both pressure boundaries before opening the inner doors', { ok: true });
  await button('airlock-inner-close', 'roci-airlock-inner-close');
  await leaves(false, false);
  await button('airlock-inner-open', 'roci-airlock-inner-open');
  await leaves(true, false);
  await to('back into the suit store', lock(0, 5.4), 'airlock');

  await to('to the door at the far end, which is shut', lock(-0.1, 7.1), 'airlock');
  await shot('rocinante-1-far-end');

  // Out through the chamber and the outer doors, down the gantry's stair to the porch, and back.
  await to('through the inner doors into the lock', lock(0, 2.0), 'airlock');
  await shot('rocinante-2-chamber');
  await face(page, [-4.4, 1.7, 0], null);
  await leaves(false, true);
  let gone = await route(page, [[-4.6, 0, 0]], { label: 'out', tol: 0.3, where: 'porch' });
  if (gone.ok === false) {
    console.log('  stopped at the outer doors; leaves (inner, outer) apart by', JSON.stringify(await apart()));
    await wait(1500);
    console.log('  1.5 s later', JSON.stringify(await apart()));
    gone = await route(page, [[-4.6, 0, 0]], { label: 'out again', tol: 0.3, where: 'porch' });
  }
  await leg('out through the outer doors to the gantry', gone, 'porch');
  await leg('down the gantry stair to the porch', await route(page, GANTRY_DOWN, { label: 'stair', tol: 0.35 }), 'porch');
  await face(page, PORCH.look, null);
  await wait(900);
  await shot('rocinante-3-porch');
  await fps(page, 'Rocinante: the porch, the stair and the airlock above');
  await leg('back up the stair to the gantry', await route(page, GANTRY_UP, { label: 'stair up', tol: 0.35 }), 'porch');
  await leg('up to the outer doors', await route(page, [[SILL[0] - 0.45, 0, 0]], { label: 'to the doors', tol: 0.25 }), 'porch');   // the porch's own frame: the sill is the doors' side of the platform
  await wait(3000);   // the doors open as the owner comes square up to them; the room's scene is not drawn from the porch, so the leaves cannot be read here
  for (let attempt = 0; attempt < 4; attempt += 1) {   // a slow machine can leave the doors still shut as the owner steps up: wait and step again
    await route(page, [[SILL[0] + 0.15, 0, 0]], { label: 'in', tol: 0.3 });   // across the sill, in the porch's frame; the room's frame takes over there
    await route(page, [[lock(0, 1.4)[0], 0, 0]], { label: 'on in', tol: 0.15, where: 'room' });   // the room's frame takes over at the sill
    if ((await page.evaluate(() => !!window.herdrWorld.voyage.scene()))) break;
    await wait(3000);
  }
  await leg('in through the outer doors', await route(page, [[lock(0, 1.4)[0], 0, 0]], { label: 'on in', tol: 0.15 }), 'airlock');   // clear of the outer doors' guard, so they shut behind
  await face(page, [6, 1.7, 0], null);
  await wait(1500);
  await leaves(true, false);
  await to('through the lock to the suit store', lock(0, 5.4), 'airlock');

  // Below the suit store: the machine shop from its ladder, up its steps, over the hatch, up the stair
  // to the mezzanine, back down and by the platform's side into the machine hall; and the reactor deck.
  const shop = (x, z) => { const at = inShop([x, 0, z]); return [at[0], at[2]]; };
  const reactor = (x, z) => { const at = inEngineering([x, 0, z]); return [at[0], at[2]]; };
  await to('beside the hatch in the deck', lock(-1.3, 4.7), 'airlock');
  await face(page, [inLockers([-2.07, 0, 5.17])[0], 0.2, 2.07], null);
  await shot('rocinante-3b-deck-hatch');
  await climb('down the hatch to the machine shop', 'shop-down', 'shop');
  await climb('back up the ladder to the suit store', 'shop-up', 'airlock');
  await climb('down the hatch again', 'shop-down', 'shop');
  await to('to the repair display', shop(-2.75, 1.0), 'shop', DECKS.shop);
  await work('shop-diagnostics', 'roci-shop-diagnostics', 1200);
  await shot('rocinante-4-repair-bay');
  await to('along the platform into the machine hall', shop(2.8, 6.0), 'shop', DECKS.shop);
  await to('under the bridge in the machine hall', shop(2.0, 9.2), 'shop', DECKS.shop);
  await shot('rocinante-5-machine-hall');
  await to('back along the platform', shop(2.8, 3.0), 'shop', DECKS.shop);
  await to('to the foot of the steps', shop(1.3, 2.2), 'shop', DECKS.shop);
  await leg('up the steps to the platform', await route(page, [2.2, 4.6].map((z) => [shop(1.3, 0)[0], 0, shop(0, z)[1]]), { label: 'steps', tol: 0.15 }), 'shop');
  await to('over the hatch to the foot of the stair', shop(0, 6.85), 'shop', DECKS.landing);
  await climb('up the stair to the bridge', 'shop-stair', 'shop');
  await to('along the bridge to the mezzanine', shop(0, 11.2), 'shop', DECKS.mezzanine);
  await shot('rocinante-5b-mezzanine');
  await to('back along the bridge', shop(0, 8.6), 'shop', DECKS.mezzanine);
  await climb('down the stair to the platform', 'shop-stair-down', 'shop');
  await to('beside the hatch', shop(0, 5.0), 'shop', DECKS.platform);
  await climb('down the hatch to the reactor deck', 'engineering-down', 'engineering');
  await to('to the reactor terminal', reactor(-1.0, 0.75), 'engineering');
  await work('reactor-status', 'roci-reactor-status', 1200);
  await to('round the reactor', reactor(-2.3, 1.7), 'engineering');
  await shot('rocinante-6-reactor');
  await to('back past the terminal', reactor(-1.4, 0.6), 'engineering');
  await to('back to the ladder', reactor(-0.75, -0.35), 'engineering');
  await climb('up the ladder to the shop', 'engineering-up', 'shop');
  await leg('down the steps to the entry', await route(page, [[shop(1.3, 0)[0], 0, shop(0, 4.6)[1]], [shop(1.3, 0)[0], 0, shop(0, 2.2)[1]], [0, 0, shop(0, 1.2)[1]]], { label: 'steps down', tol: 0.15 }), 'shop');
  await to('along the platform to the ladder under the hatch', shop(2.8, 7.6), 'shop', DECKS.shop);
  await climb('up the ladder to the suit store', 'shop-up', 'airlock');

  // The ladder up through every deck; each room walked, each control worked.
  await to('to the ladder in its recess', lock(-2.7, 5.875), 'airlock');
  await climb('climb up to the galley', 'airlock-up', 'galley');
  const mess = (x, z) => { const at = inGalley([x, 0, z]); return [at[0], at[2]]; };   // the galley's own metres
  await climb('down the galley\'s ladder to the suit store', 'galley-down', 'airlock');
  await climb('back up to the galley', 'airlock-up', 'galley');
  await to('along the landing to the lift', mess(1.15, -0.8), 'galley');
  // The lift, stop by stop: from each board to the next deck, by the door itself, and the whole way down.
  await climb('up in the galley\'s lift to the crew deck', 'galley-lift-cabins', 'cabins');
  await climb('up in the lift to the medical bay', 'cabins-lift-medbay', 'medbay');
  await climb('up in the lift to ops, by its door', 'medbay-lift', 'ops');
  await climb('down in the lift from ops to the galley', 'ops-lift-galley', 'galley');
  await climb('up in the lift from the galley to ops', 'galley-lift-ops', 'ops');
  const began = Date.now();
  await climb('down in the lift from the top to the airlock deck', 'ops-lift-airlock', 'airlock');
  await leg(`which is a ride, not a door (${((Date.now() - began) / 1000).toFixed(1)} s)`, { ok: Date.now() - began > 6000 });
  await climb('up in the lift to the galley again', 'airlock-lift-galley', 'galley');
  await face(page, inGalley([0.45, 1.1, -1.9]), null);
  await shot('rocinante-6b-galley-landing');
  await to('in from the landing, before the display on the wall', mess(-2.5, 3.0), 'galley');
  await work('galley-comms', 'roci-galley-comms', 900);
  await to('up the side of the table', mess(-2.35, 5.4), 'galley');
  await to('into the kitchen, to the coffee machine', mess(-1.3, 7.9), 'galley');
  await work('galley-coffee', 'roci-coffee', 3800);
  await to('back out of the kitchen', mess(-2.35, 5.4), 'galley');
  await to('down the side of the table', mess(-2.3, 3.0), 'galley');
  await to('on to the stools', mess(-0.1, 2.9), 'galley');
  await sit('sat at the galley table', 'galley-table', 'roci-table');
  await shot('rocinante-7-galley-table');
  await stand('stood up from the table');
  await to('into the crew passage', mess(2.85, 1.6), 'galley');
  await to('down the passage to its arch', mess(2.95, 4.6), 'galley');
  await to('across the passage before the arch toward the table', mess(2.2, 4.6), 'galley');
  await to('back up the passage to the cargo door', mess(2.6, 1.7), 'galley');
  await face(page, inGalley([3.53, 1.4, 1.7]), null);
  await shot('rocinante-7b-cargo-door');
  await climb('through to the dorsal cargo access', 'galley-cargo', 'cargo');
  await work('cargo-hatch', 'roci-cargo-hatch', 1500);
  await shot('rocinante-8-cargo');
  await climb('back out to the crew passage', 'cargo-out', 'galley');
  await to('back up the passage', mess(2.85, 1.6), 'galley');
  await to('back out to the landing and its ladder', mess(-0.1, -0.45), 'galley');
  await climb('climb up to the crew deck', 'galley-up', 'cabins');
  const crew = (x, z) => { const at = inCabins([x, 0, z]); return [at[0], at[2]]; };   // the crew deck's own metres
  await to('along the corridor to Kamal\'s and Burton\'s doors', crew(0, 5.0), 'cabins');
  await work('cabins-kamal', 'roci-door-kamal');
  await to('into Kamal\'s cabin', crew(2.5, 4.7), 'cabins');
  await shot('rocinante-8c-kamal');
  await work('cabins-kamal', 'roci-door-kamal');
  await work('cabins-kamal', 'roci-door-kamal');
  await to('back out to the corridor', crew(0, 4.9), 'cabins');
  await work('cabins-burton', 'roci-door-burton');
  await to('into Burton\'s cabin', crew(-2.5, 4.9), 'cabins');
  await shot('rocinante-8d-burton');
  await to('and out again', crew(0, 4.9), 'cabins');
  await to('to the corridor\'s near end', crew(0, 1.0), 'cabins');
  await shot('rocinante-8b-near-end');
  await to('back to the ladder', crew(-0.7, 7.2), 'cabins');
  await to('past it to the head', crew(-0.5, 9.9), 'cabins');
  await work('cabins-head', 'roci-door-head');
  await to('into the head', crew(-2.05, 10.06), 'cabins');
  await to('and its shower', crew(-3.06, 10.13), 'cabins', DECKS.cabins);
  await shot('rocinante-8e-head');
  await to('out of the head', crew(-0.5, 10.1), 'cabins');
  await to('to the lift at the far end', crew(0, 11.6), 'cabins');
  await to('back past the ladder', crew(0.72, 9.2), 'cabins');
  await to('into Holden and Naomi\'s cabin', crew(2.6, 8.0), 'cabins');
  await work('cabins-holden', 'roci-door-holden');
  await work('cabins-holden', 'roci-door-holden');
  await sit('lain back in the lower berth', 'cabins-bunk', 'roci-bunk');
  await shot('rocinante-9-cabin');
  await stand('stood up from the berth');
  await to('out of the cabin to the ladder', crew(0, 6.8), 'cabins');
  await climb('climb up to the medical bay', 'cabins-up', 'medbay');
  const bay = (x, z) => { const at = inMedbay([x, 0, z]); return [at[0], at[2]]; };   // the medical bay's own metres
  await to('to the autodoc', bay(-1.2, 2.1), 'medbay');
  await work('medbay-autodoc', 'roci-autodoc-display', 4500);
  await to('before the middle chair', bay(-0.4, 3.6), 'medbay');
  await sit('lain back in the autodoc chair', 'medbay-bed', 'roci-autodoc-bed');
  await shot('rocinante-10-autodoc-bed');
  await stand('stood up from the chair');
  await to('down the bay to its end', bay(-0.8, 6.3), 'medbay');
  await to('back to the hatch and its ladder', bay(0, 0.8), 'medbay');
  await climb('climb up to ops', 'medbay-up', 'ops');

  // Ops (points in its model's own metres): the plot, each station and couch, the far end, then the
  // companion ladder to the gantry and through its far bulkhead to the cockpit.
  const deck = (x, z) => { const at = inOps([x, 0, z]); return [at[0], at[2]]; };
  await shot('rocinante-11a-ops-arrival');
  await to('round the foot of the ladder', deck(1.25, 4.2), 'ops');
  await to('to the plot table', deck(0.95, 7.3), 'ops');
  await work('ops-plot', 'roci-plot');
  await to('to the point defence station', deck(1.3, 5.9), 'ops');
  await work('ops-pdc', 'roci-pdc-panel', 4500);
  await sit("strapped into the gunner's couch", 'ops-tactical', 'roci-couch-tactical');
  await shot('rocinante-11b-ops-gunner');
  await stand("stood up from the gunner's couch");
  await to('to the nav station', deck(1.35, 7.35), 'ops');
  await work('ops-home', 'roci-nav');
  await sit('strapped into the nav couch', 'ops-nav', 'roci-couch-nav');
  await shot('rocinante-11c-ops-nav');
  await stand('stood up from the nav couch');
  await to('down the far end to door 36-D, which is shut', deck(0.8, 10.4), 'ops');
  await shot('rocinante-11d-ops-far-end');
  await to('back past the table to the command couch', deck(-1.3, 6.6), 'ops');
  await sit('strapped into the command couch', 'ops-couch', 'roci-couch-command');
  await shot('rocinante-11-ops-command-couch');
  await stand('stood up from the command couch');
  await to('to the station couch', deck(-1.3, 5.2), 'ops');
  await sit('strapped into the station couch', 'ops-station', 'roci-couch-station');
  await stand('stood up from the station couch');
  await to('to the foot of the ladder', deck(0, 4.3), 'ops');
  await climb('climb up to the gantry', 'ops-up', 'ops');
  await leg('stood on the gantry', { ok: Math.abs((await page.evaluate(() => window.herdrWorld.voyage.drive().feet.y)) - inOps([0, 2.95, 0])[1]) < 0.05 }, 'ops');
  await shot('rocinante-11e-gantry');
  await to('along the gantry to the forward hatch', deck(0.05, 10.8), 'ops');
  await climb('through to the cockpit', 'gantry-up', 'cockpit');

  // The cockpit: the co-pilot's couch, the touch screen, the comms, then the helm and the flight.
  await to('between the couches to the co-pilot\'s', [COCKPIT.second.stand[0], COCKPIT.second.stand[2]], 'cockpit');
  await sit('strapped into the co-pilot\'s couch', 'cockpit-copilot', 'roci-couch-copilot');
  await stand('stood up from the co-pilot\'s couch');
  await work('cockpit-touch', 'roci-touch-toggle');
  await sit('sat at the helm', 'cockpit-pilot', 'roci-pilot', 4000);
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await shot('rocinante-12-helm-seated');
  await fps(page, 'Rocinante: seated at the helm');
  await closePanel(page);
  await reach('cockpit-comms', 'roci-comms', { stand: false });    // on the right arm, reached from the couch itself
  await wait(1000);
  await closePanel(page);
  await reach('cockpit-burn', 'roci-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 30000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
  await shot('rocinante-13-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('take off with the throttle, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('rocinante-14-orbit');
  await closePanel(page);
  await reach('cockpit-nav', 'roci-nav-cockpit', { stand: false });
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jump.phase);
  await wait(8200);
  await shot('rocinante-15-landing-camera');
  // Watched from before the camera cuts to the ground: the gear comes down in about a second, and a
  // screenshot on a loaded machine outlasts the whole approach, its scene gone with it.
  const gear = page.waitForFunction(() => {
    const wake = window.herdrWorld.voyage.scene()?.getObjectByName('epstein-descent-wake');
    return wake?.parent.children.some((part) => part.userData.gear && part.visible && part.scale.x > 0.36);
  }, null, { timeout: 150000 }).then(() => true, () => false);
  await page.waitForFunction(() => window.herdrWorld.voyage.report().watch === 'approach');
  await wait(475);
  await shot('rocinante-15b-ground-observer');
  await leg('the gear deploys on the ground camera', { ok: await gear });
  await shot('rocinante-15c-gear-deploying');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the nav, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  await stand('stood up from the helm');

  // Back down: the ladder to ops, the lift to the airlock deck, out the way in.
  await to('round to the hatch down', [COCKPIT.stand.at[0], COCKPIT.stand.at[2]], 'cockpit');
  await climb('down to the gantry', 'cockpit-down', 'ops');
  await to('along the gantry to the ladder', deck(0, 7.1), 'ops');
  await climb('climb down to ops', 'gantry-down', 'ops');
  await to('round the well to the lift', deck(0.9, 0.8), 'ops');
  await climb('down in the lift to the airlock deck', 'ops-lift-airlock', 'airlock');
  await to('to the inner doors', lock(0, 4.6), 'airlock');
  await to('through the lock', lock(0, 1.6), 'airlock');
  await face(page, [-4.4, 1.7, 0], null);
  await leaves(false, true);
  await leg('out through the outer doors', await route(page, [[-4.6, 0, 0]], { label: 'out', tol: 0.3, where: 'porch' }), 'porch');
  await leg('down the stair to the porch', await route(page, GANTRY_DOWN, { label: 'stair 2', tol: 0.35 }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['airlock', 'shop', 'engineering', 'galley', 'cargo', 'cabins', 'medbay', 'ops', 'cockpit']);
};
