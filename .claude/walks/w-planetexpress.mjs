// The Planet Express ship, walked with held keys: up the nose stair from under the nose, the doors
// at its head opening as the owner comes up, into the cargo hold, the DO NOT OPEN package and the
// door button, up the companionway's ladder into the hatch room, the airlock's keypad, along the
// service passage to the engine room (the valve, the pilot light), the crew quarters and the supply
// closet (its door), back and forward into the hall, the blue room (the board game, the bench), the
// galley at the end of its side passage, the bridge (both crew seats, the display), sit in the
// captain's chair, the caution lamp and the throttle pointed at from the chair to take off, the dark
// matter burn, orbit, the course-home button from the chair, stand up, and back down through the ship
// and out down the stair. The berth is this page's own when no bridge berths a Planet Express ship.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-planetexpress.mjs <outdir>
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { rep, walkTo, route, until, key, legs, board, face, aim, fps } from './common.mjs';

// The seat's card, shut with Escape while it is shown (it keeps the seat), as the rig's own closePanel
// does; kept here for the probe walks that import it with docked and reacher.
export const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

export const SHIP = 'planetexpress';
const plan = await import(path.join(process.env.LANE, 'world/ships/planetexpress/plan.js'));
const { parse } = await import(path.join(process.env.LANE, 'world/ships/glb.js'));
const { HOLD_Y: H, STAIR, DOOR, CREW, COUCH, LADDER, HELM, PLACES, QUARTERS_DOOR, ENGINE_DOOR, inRoom } = plan;
// A place on a room's floor, or a route over it, in that room's own model.
const floor = (room, x, z) => inRoom(room, [x, 0, z]);
const over = (room, ...points) => points.map(([x, z]) => floor(room, x, z));

// The blue room: in at its door, up between its right bench and the wall to the console, and down past
// its crates and its left bench, which with the way across before the table goes round both. The way
// across keeps to the middle between the table and the console's wall, 0.54 m from each, and is turned
// into over three points: a slow run swings wide of a corner, and one swung 0.3 m wide of the sharp turn
// there was, to the floor's edge by the wall (2026-12-31).
export const BLUE = {
  enter: [[0, 1.6], [0, 2.62]],
  right: [[1.95, 2.62], [2.05, 6.3], [1.95, 6.75], [1.55, 7.0], [0, 7.02]],
  bench: [[-1.6, 7.02], [-1.7, 6.4], [-1.7, 4.7]],
  leave: [[-1.8, 3.2], [-1.7, 2.62], [0, 2.62], [0, 1.6]],
};
// What of the blue room's model a body `BODY.r` round, `BODY.low` to `BODY.high` off the floor, passes
// through on its way along `feet` (the ship's coordinates): the plan keeps feet off the furniture, and
// this holds the feet to what is drawn. The doors' leaves are left out, as is what the game leaves out.
export const BODY = { r: 0.25, low: 0.05, high: 1.75 };
export function through(feet, bytes = readFileSync(path.join(process.env.LANE, 'world/ships/planetexpress/blueroom.glb'))) {
  const { at: [ox, , oz], turn } = PLACES.blueroom;
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const steps = new Map();
  for (const [x, z] of feet) {
    const p = [(x - ox) * cos - (z - oz) * sin, (x - ox) * sin + (z - oz) * cos];
    steps.set(p.map((v) => Math.round(v * 50)).join(), p);
  }
  // The part of a triangle between two heights.
  const cut = (points, y, side) => points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const [da, db] = [(a[1] - y) * side, (b[1] - y) * side];
    const k = da / (da - db);
    return [...(da >= 0 ? [a] : []), ...(da * db < 0 ? [a.map((v, n) => v + (b[n] - v) * k)] : [])];
  });
  const off = ([x, z], points) => {
    let inside = false;
    let least = Infinity;
    points.forEach(([ax, , az], i) => {
      const [bx, , bz] = points[(i + 1) % points.length];
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      const long = (bx - ax) ** 2 + (bz - az) ** 2;
      const k = long ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / long)) : 0;
      least = Math.min(least, Math.hypot(ax + (bx - ax) * k - x, az + (bz - az) * k - z));
    });
    return inside ? 0 : least;
  };
  const hits = [];
  let near = Infinity;
  for (const node of parse(bytes, ({ name }) => ({ name }))) {
    if (['door_left', 'door_right', 'passage_view'].includes(node.name)) continue;
    for (const { geometry: { attributes: { position }, index } } of node.isMesh ? [node] : node.children) {
      for (let i = 0; i < index.count; i += 3) {
        const points = cut(cut([0, 1, 2].map((k) => index.getX(i + k)).map((k) => [position.getX(k), position.getY(k), position.getZ(k)]), BODY.low, 1), BODY.high, -1);
        if (!points.length) continue;
        const [xs, zs] = [0, 2].map((k) => points.map((p) => p[k]));
        const box = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...zs) - 1, Math.max(...zs) + 1];
        for (const p of steps.values()) {
          if (p[0] < box[0] || p[0] > box[1] || p[1] < box[2] || p[1] > box[3]) continue;
          const d = off(p, points);
          near = Math.min(near, d);
          if (d < BODY.r) hits.push(`${node.name} from ${p.map((v) => v.toFixed(2))}`);
        }
      }
    }
  }
  return { steps: steps.size, near: +near.toFixed(3), hits: [...new Set(hits)] };
}

// Along the hall past the three of the crew who stand in its middle (plan.js STATIONS), to starboard of them.
export const PAST_CREW = [[-1.95, 0, 3.0], [-1.95, 0, 6.2]];

// Outside, in the hull: before the stair's foot, and a step up its treads toward the doors.
export const STAIR_FOOT = [0, 0, STAIR.foot + 0.6];
export const UNDER_NOSE = [0, 0, STAIR.foot + 2.2];
// A step out through the doors, in the room: past it the feet are on the stair, in the hull's metres.
export const OUT = inRoom('hold', [0, 0, -0.6]);
// Inside, in the room: the hold's middle, a turn round it, and the ladder's foot.
export const IN_HOLD = floor('hold', 0, 4.6);
export const HOLD_ROUND = over('hold', [1.7, 5.4], [1.7, 7.6], [0, 8.6], [-1.6, 7.0], [-1.6, 5.4]);
export const AT_LADDER = [floor('hold', 0, 9.0), LADDER.up.from];

// A Planet Express ship berthed in this page, on this machine's bay, lending the sessions of a live
// space (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the helm has somewhere to fly. One
// some bridge berths elsewhere is taken off its berth in this page only: the one the bridges pair
// may hold a space with no session. Nothing is written to the bridge or its keep.
export async function docked(page, ship = SHIP) {
  // Reload keeps earlier init scripts. Only install the berth selected for this timing pass.
  await page.evaluate((id) => sessionStorage.setItem('pe-trial-ship', id), ship);
  await page.addInitScript((cfg) => {
    if (sessionStorage.getItem('pe-trial-ship') !== cfg.ship) return;
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local');
      if (!bay) return;
      for (const m of state.machines) for (const w of m.workspaces) if (w.ship === cfg.ship && w.id !== `local${cfg.ship}`) { w.ship = null; w.slot = null; }
      if (bay.workspaces.some((w) => w.id === `local${cfg.ship}`)) return;
      const live = bay.workspaces.filter((w) => w.agents.length);
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from) ?? live[0] ?? null;
      const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
      const partner = (s) => (bay.slot === 'hub' ? -1 : s < 4 ? s + 4 : s - 4);
      const free = [...Array(bay.berths).keys()].filter((s) => !used.has(s));
      let at = free.find((s) => !used.has(partner(s))) ?? free[0];
      if (at === undefined) {
        // Every berth of the bay is taken (the hub has four): one ship is taken off its berth, in this page only.
        const out = bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).sort((a, b) => b.slot - a.slot)[0];
        if (!out) return;
        at = out.slot;
        out.ship = null;
        out.slot = null;
      }
      bay.workspaces.push({
        id: `local${cfg.ship}`, label: `${cfg.ship} (this page)`, shells: 0, latest: lender?.latest ?? null,
        agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship: cfg.ship, slot: at,
        system: lender?.system ?? `${cfg.ship} trial`, custom: lender?.custom ?? null,
      });
    };
    let world;
    Object.defineProperty(window, 'herdrWorld', {
      configurable: true,
      get: () => world,
      set(value) {
        world = value;
        const update = value.fleet.update;
        value.fleet.update = (state) => {
          add(state);
          window.__peState = state;
          return update.call(value.fleet, state);
        };
      },
    });
  }, { ship, from: process.env.BERTH_FROM || '' });
  await page.reload({ waitUntil: 'load' });
  // The page loads only the code of ships the bridge's own message holds, and this berth is added after
  // that is read: load the ship here and hand the fleet the message again, since a quiet bridge sends no other.
  await page.waitForFunction(() => window.__peState, null, { timeout: 60000 });
  await page.evaluate(async (id) => {
    const { loadShip } = await import('/world/ships/index.js');
    await loadShip(id);
    window.herdrWorld.fleet.update(window.__peState);
  }, ship);
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
    return { key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, ship);
}

// Point at a part from where the owner is and work it. Standing, the head is turned to it; seated,
// the head is turned as the owner turns it, by holding the cursor near the view's edge on the
// part's side (world/edgelook.js). The pointer is tried over the middles of the part's meshes on
// screen until the room's hover names the control. Gives what the hover named.
export function reacher(page, { wait, press, point }) {
  const glance = async (part) => {
    for (let i = 0; i < 40; i += 1) {
      const at = await page.evaluate((n) => {
        const { voyage, camera } = window.herdrWorld;
        const o = voyage.scene().getObjectByName(n);
        if (!o) return null;
        o.updateWorldMatrix(true, true);
        const v = o.getWorldPosition(o.position.clone());
        const ahead = v.clone().applyMatrix4(camera.matrixWorldInverse);
        v.project(camera);
        const b = document.getElementById('view').getBoundingClientRect();
        return { x: ahead.z > 0 ? Math.sign(ahead.x || 1) * 2 : v.x, y: ahead.z > 0 ? 0 : v.y, box: [b.left, b.top, b.width, b.height] };
      }, part);
      if (!at || (Math.abs(at.x) < 0.55 && Math.abs(at.y) < 0.55)) break;
      const [left, top, w, h] = at.box;
      const ex = Math.abs(at.x) < 0.55 ? 0.5 : at.x > 0 ? 0.985 : 0.015;
      const ey = Math.abs(at.y) < 0.55 ? 0.5 : at.y > 0 ? 0.015 : 0.985;
      await page.mouse.move(left + ex * w, top + ey * h);
      await wait(250);
    }
  };
  return async (id, part, { stand = true } = {}) => {
    if (stand) await aim(page, part);
    else await glance(part);
    await wait(300);
    let pointing = (await point(part))?.pointing ?? null;
    if (pointing !== id) {
      const spots = await page.evaluate((n) => {
        const { voyage, scene, camera } = window.herdrWorld;
        const o = (voyage.scene() ?? scene).getObjectByName(n);
        if (!o) return [];
        o.updateWorldMatrix(true, true);
        const out = [];
        const box = document.getElementById('view').getBoundingClientRect();
        o.traverse((mesh) => {
          if (!mesh.isMesh || !mesh.visible) return;
          mesh.geometry.computeBoundingBox();
          const b = mesh.geometry.boundingBox;
          for (const [u, v, w] of [[0.5, 0.5, 0.5], [0.5, 0.85, 0.5], [0.5, 0.15, 0.5], [0.25, 0.5, 0.5], [0.75, 0.5, 0.5]]) {
            const p = b.min.clone().set(b.min.x + u * (b.max.x - b.min.x), b.min.y + v * (b.max.y - b.min.y), b.min.z + w * (b.max.z - b.min.z));
            p.applyMatrix4(mesh.matrixWorld).project(camera);
            if (p.z > 1 || Math.abs(p.x) > 0.98 || Math.abs(p.y) > 0.98) continue;
            out.push([box.left + ((p.x + 1) / 2) * box.width, box.top + ((1 - p.y) / 2) * box.height]);
          }
        });
        return out.slice(0, 40);
      }, part);
      for (let round = 0; round < 3 && pointing !== id; round += 1) {
        for (const [x, y] of spots) {
          await page.mouse.move(x, y);
          await wait(120 + 300 * round);                            // a slow page needs a frame or two to hover; a loaded machine, more
          pointing = (await rep(page)).pointing;
          if (pointing === id) break;
        }
      }
    }
    // A missed hover leaves the control untouched so the next attempt starts in the same state.
    if (pointing !== id) return pointing;
    await press(id);
    const view = await page.evaluate(() => { const b = document.getElementById('view').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await page.mouse.move(view[0], view[1]);
    return pointing;
  };
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  const reach = reacher(page, { wait, press, point });
  const picture = async (name) => {
    try {
      await shot(name);
    } catch (error) {
      console.log(`WARNING: picture ${name} not taken: ${error.message.split('\n')[0]}`);
    }
  };
  const worked = async (label, id, part, opts = {}) => {
    const pointing = await reach(id, part, opts);
    return leg(`${label} (pointing ${pointing})`, { ok: pointing === id });
  };
  const rise = async () => {
    await closePanel(page);
    await key(page, 'Escape');
    await wait(800);
    if ((await rep(page)).sitting) {
      await key(page, 'Escape');
      await wait(800);
    }
    return rep(page);
  };
  const sit = async (label, id, part, stay = false) => {
    await worked(`${label}: pointed`, id, part);
    await wait(1800);
    const s = await rep(page);
    await leg(`${label} (${s.sitting})`, { ok: s.sitting === id });
    if (stay) return;
    const r = await rise();
    return leg(`${label}: stood up`, { ok: !r.sitting });
  };

  console.log('berthed in this page', JSON.stringify(await docked(page)));
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('boarded into the cargo hold', { ok: true }, 'hold');
  await leg('out through the doors', await walkTo(page, OUT, { label: 'doors', where: 'porch' }), 'porch');
  await leg('down to the foot of the stair, under the nose', await walkTo(page, STAIR_FOOT, { label: 'foot' }), 'porch');
  await face(page, [0, 3.2, DOOR.z], 0.15);
  await wait(900);
  await picture('pe-1-stair-foot');

  // Up the stair; the doors open as the owner comes up to them, and the hold shows through.
  await walkTo(page, [0, 0, DOOR.z + 1.1], { label: 'treads', where: 'porch' });
  await face(page, [0, 3.0, DOOR.z], 0);
  await until(page, (r) => r.ajar >= 0.99, 8000);
  await wait(600);
  await picture('pe-1b-doors-open');
  await leg('up the nose stair and through the doors', await walkTo(page, [0, 0, DOOR.z - 0.6], { label: 'up', where: 'room' }));
  await leg('into the cargo hold', await walkTo(page, IN_HOLD, { label: 'hold' }), 'hold');
  await walkTo(page, floor('hold', 0.4, 2.6), { label: 'button', tol: 0.25 });
  // Walking up to the doors may open them again: the button is used once they stand still.
  await until(page, (r) => r.ajar <= 0.01 || r.ajar >= 0.99, 8000);
  await worked('door button shuts the stair doors', 'stair-door', 'pe-stair-button');
  const shut = await until(page, (r) => r.ajar <= 0.01, 8000);
  await leg(`stair doors shut (${shut.ajar})`, { ok: shut.ajar <= 0.01 });
  await leg('round the hold', await route(page, HOLD_ROUND, { label: 'hold round', tol: 0.3 }), 'hold');
  await face(page, inRoom('hold', [0, 1.2, 0]), -0.05);
  await wait(800);
  await picture('pe-2-hold-forward');
  await fps(page, 'Planet Express: cargo hold looking forward');
  await leg('up to the parcel', await walkTo(page, floor('hold', -0.95, 4.0), { label: 'parcel', tol: 0.25 }), 'hold');
  await worked('DO NOT OPEN package opened', 'hold-package', 'pe-do-not-open');
  await wait(2000);
  const unwrapped = await page.evaluate(() => {
    const { voyage, scene } = window.herdrWorld;
    return (voyage.scene() ?? scene).getObjectByName('pe-parcel-universe')?.visible;
  });
  if (!unwrapped) throw new Error('The parcel stayed shut');
  await worked('package folded shut again', 'hold-package', 'pe-do-not-open');
  await wait(1800);

  // Up the companionway's ladder into the hatch room.
  const climb = async (label, id, part, there) => {
    await worked(`${label}: ladder pointed`, id, part);
    const up = await until(page, (r) => Math.hypot(r.feet[0] - there[0], r.feet[1] - there[1], r.feet[2] - there[2]) < 0.3 && !r.going, 15000);
    await wait(500);
    return { ok: !up.timedOut };
  };
  await leg('aft to the foot of the ladder', await route(page, AT_LADDER, { label: 'ladder', tol: 0.25 }), 'hold');
  await leg('up the companionway to the hatch room', await climb('up', 'well-up', 'pe-well-up', LADDER.up.at), 'hatch');
  await face(page, inRoom('hatch', [-3.4, 1.4, 2.4]), 0);
  await wait(800);
  await picture('pe-3-hatch-room');
  await leg('across to the airlock', await route(page, over('hatch', [1.6, 2.6], [-1.4, 2.0]), { label: 'airlock', tol: 0.3 }), 'hatch');
  await worked('airlock keypad tried', 'hatch-airlock', 'pe-airlock-keypad');
  await wait(1600);

  // The service passage: the engine room, the quarters, the closet.
  await leg('through the hatch room door into the passage', await route(page, [...over('hatch', [1.0, 3.0], [3.2, 3.55]), ...over('passage', [0, 1.6])], { label: 'passage', tol: 0.25 }), 'passage');
  await face(page, inRoom('passage', [0, 1.5, 7]), 0);
  await wait(800);
  await picture('pe-4-passage');
  await fps(page, 'Planet Express: passage looking to its arch');
  await leg('through the arch and along the cross passage', await route(page, over('passage', [0.65, 6.0], [0.65, 9.4], [-1.4, 10.6], [-6.4, 11.8]), { label: 'cross', tol: 0.3 }), 'passage');
  await face(page, inRoom('passage', [0, 1.3, 11]), 0);
  await wait(800);
  await picture('pe-4b-cross-passage');
  const [quartersOut, engineOut] = [QUARTERS_DOOR, ENGINE_DOOR].map(({ at }) => [at[0], 0, at[2] + 1.3]);
  await leg('to the engine room door', await route(page, [engineOut], { label: 'engine door', tol: 0.25 }), 'passage');
  await leg('into the engine room', await route(page, over('engine', [0, 1.2], [0, 2.6]), { label: 'engine', tol: 0.3 }), 'engine');
  await face(page, inRoom('engine', [0, 1.6, 7]), 0);
  await wait(800);
  await picture('pe-5-engine');
  await fps(page, 'Planet Express: engine room');
  await leg('to the valve', await walkTo(page, floor('engine', 2.7, 2.54), { label: 'valve', tol: 0.3 }), 'engine');
  await worked('engine valve turned', 'engine-valve', 'pe-engine-valve');
  await wait(1600);
  await leg('to the pilot light', await walkTo(page, floor('engine', 1.6, 4.3), { label: 'pilot', tol: 0.3 }), 'engine');
  await worked('engine pilot light turned up', 'engine-pilot', 'pe-pilot-light');
  await wait(1400);
  await leg('out of the engine room', await route(page, [...over('engine', [0, 2.2]), engineOut], { label: 'engine out', tol: 0.25 }), 'passage');
  await leg('to the quarters door', await route(page, [[quartersOut[0], 0, quartersOut[2] + 0.4]], { label: 'quarters door', tol: 0.2 }), 'passage');
  await leg('into the crew quarters', await route(page, over('quarters', [0, 1.9], [1.9, 1.85]), { label: 'quarters', tol: 0.25 }), 'quarters');
  await face(page, inRoom('quarters', [-0.9, 1.3, 1.6]), 0);
  await wait(800);
  await picture('pe-5b-quarters');
  await leg('out of the crew quarters', await route(page, [...over('quarters', [0, 1.9]), [quartersOut[0], 0, quartersOut[2] + 0.4]], { label: 'quarters out', tol: 0.2 }), 'passage');
  await leg('to the closet hatch', await route(page, over('passage', [-7.0, 12.0], [-4.75, 14.9]), { label: 'closet hatch', tol: 0.25 }), 'passage');
  await worked('supply closet door opened', 'closet-door', 'closet-door');
  await wait(1400);
  await leg('into the supply closet', await route(page, over('closet', [6.0, -0.6], [6.0, 0.7]), { label: 'closet', tol: 0.2 }), 'closet');
  await face(page, inRoom('closet', [6.0, 1.3, 2]), 0);
  await wait(600);
  await picture('pe-5c-closet');
  await leg('out of the supply closet', await route(page, [...over('closet', [6.0, -0.6]), ...over('passage', [-4.9, 14.6])], { label: 'closet out', tol: 0.25 }), 'passage');
  await leg('back through the arch to the hatch room', await route(page, [...over('passage', [-6.6, 13.0], [-5.6, 11.8], [-1.4, 10.4], [0.65, 9.3], [0.65, 6.6], [0, 1.4]), ...over('hatch', [3.2, 3.55], [0.8, 3.0])], { label: 'back', tol: 0.3 }), 'hatch');
  await walkTo(page, floor('hatch', 0.1, 2.2), { label: 'hall door', tol: 0.25 });
  await face(page, [-1.5, 1.4, 6], 0);
  await wait(1000);
  await picture('pe-5d-hall-from-hatch');
  await leg('forward into the hall', await route(page, [...over('hatch', [0, 0.6]), [-1.5, 0, 1.6], PAST_CREW[0]], { label: 'hall', tol: 0.25 }), 'corridor');

  // The hall: the blue room, the galley, the bridge.
  await face(page, [-0.6, 1.4, 12], 0);
  await wait(800);
  await picture('pe-6-hall');
  await fps(page, 'Planet Express: the hall looking forward');
  await leg('along the hall to the blue room door', await route(page, [PAST_CREW[1], [-0.6, 0, 7.0], [0.3, 0, 9.8]], { label: 'blue door', tol: 0.2 }), 'corridor');
  // Every place the feet are in the blue room, a picture at a time, from its door until they leave it.
  await page.evaluate(() => {
    window.__blue = [];
    const look = () => {
      const s = window.herdrWorld.voyage.report().cabin;
      if (s?.zone === 'lounge' && !s.sitting) window.__blue.push([s.feet[0], s.feet[2]]);
      if (window.__blue) requestAnimationFrame(look);
    };
    look();
  });
  await leg('into the blue room', await route(page, over('blueroom', ...BLUE.enter), { label: 'blue room', tol: 0.12 }), 'lounge');
  await leg('round its right bench to the console', await route(page, over('blueroom', ...BLUE.right), { label: 'blue right', tol: 0.12 }), 'lounge');
  await face(page, inRoom('blueroom', [0, 1.0, 1]), 0);
  await wait(600);
  await worked('board game dealt', 'lounge-tv', 'lounge-game');
  await wait(1200);
  await picture('pe-7-blue-room');
  await leg('to the bench', await route(page, over('blueroom', ...BLUE.bench), { label: 'bench', tol: 0.15 }), 'lounge');
  await sit('sat on the bench', 'lounge-couch', 'lounge-couch', true);
  await worked('board game played on', 'lounge-tv', 'lounge-game', { stand: false });
  await wait(800);
  await worked('board game packed away', 'lounge-tv', 'lounge-game', { stand: false });
  await rise();
  await leg('round its left bench and out of the blue room', await route(page, [...over('blueroom', ...BLUE.leave), [0.2, 0, 9.8]], { label: 'blue out', tol: 0.12 }), 'corridor');
  const trod = await page.evaluate(() => { const seen = window.__blue; window.__blue = null; return seen; });
  const met = through(trod);
  console.log(`  blue room: ${trod.length} looks at the feet, ${met.steps} places, nearest drawn thing ${met.near} m`, met.hits.slice(0, 8).join('; '));
  await leg('nothing in the blue room walked through', { ok: met.steps > 100 && !met.hits.length });
  await leg('along the side passage to the galley door', await route(page, [[0.2, 0, 13.47], [3.0, 0, 13.47], [6.75, 0, 13.47]], { label: 'side', tol: 0.15 }), 'corridor');
  await leg('into the galley', await route(page, over('galley', [0, 0.7], [-1.8, 1.0], [-1.8, 4.6]), { label: 'galley', tol: 0.25 }), 'galley');
  await face(page, inRoom('galley', [0.8, 1.1, 6.6]), 0);
  await wait(800);
  await picture('pe-8-galley');
  await leg('out of the galley', await route(page, [...over('galley', [-1.8, 1.0], [0, 0.7]), [6.75, 0, 13.5], [3.0, 0, 13.47], [0, 0, 13.2]], { label: 'galley out', tol: 0.2 }), 'corridor');

  // The bridge.
  await leg('forward through the bridge door', await route(page, over('bridge', [0, -0.6], [0, 0.9]), { label: 'bridge', tol: 0.25 }), 'bridge');
  await leg('round the bridge', await route(page, over('bridge', [-1.4, 1.4], [1.4, 1.4], [0, 1.2]), { label: 'bridge round', tol: 0.3 }), 'bridge');
  await face(page, inRoom('bridge', [0, 1.2, 8]), 0);
  await wait(800);
  await picture('pe-9-bridge');
  await fps(page, 'Planet Express: bridge from the door');
  await worked('monitor pointed: every session', 'bridge-display', 'pe-display');
  await wait(900);
  await closePanel(page);
  for (const { id, side, stand } of CREW) {
    const by = side === 'port' ? floor('bridge', 1.5, 1.9) : floor('bridge', -1.95, 1.9);
    await leg(`to the ${side} crew seat`, await route(page, [by, stand], { label: side, tol: 0.25 }), 'bridge');
    await sit(`sat in the ${side} crew seat`, id, `pe-seat-${side}`);
    await leg(`back from the ${side} seat`, await route(page, [stand, by, floor('bridge', 0, 1.5)], { label: `${side} back`, tol: 0.3 }), 'bridge');
  }
  await leg('behind the captain\'s chair', await walkTo(page, floor('bridge', 0, 1.9), { label: 'helm', tol: 0.25 }), 'bridge');
  await worked('captain\'s chair pointed', 'bridge-helm', 'pe-captain-chair');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: seated.sitting === 'bridge-helm' });
  await closePanel(page);
  await wait(900);
  await picture('pe-10-helm');
  await fps(page, 'Planet Express: seated at the helm');
  await worked('caution lamp pointed from the chair', 'bridge-caution', 'pe-caution', { stand: false });
  await wait(900);
  await closePanel(page);
  await worked('throttle pointed from the chair', 'bridge-throttle', 'pe-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await face(page, HELM.look, 0);
  await wait(1400);
  await picture('pe-11-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttle, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await face(page, HELM.look, 0);
  await wait(600);
  await picture('pe-12-orbit');
  await worked('course-home button pointed from the chair', 'bridge-home', 'pe-home', { stand: false });
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jump.phase);
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the course-home button, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  const stood = await rise();
  await leg('stood up from the helm', { ok: !stood.sitting });

  // Back through the ship and out.
  await leg('out of the bridge', await route(page, [...over('bridge', [0, 1.4], [0, 0.6]), [0, 0, 13.4], [-0.8, 0, 8], ...[...PAST_CREW].reverse(), [-1.5, 0, 1.8]], { label: 'bridge out', tol: 0.25 }), 'corridor');
  await leg('aft into the hatch room and to the well', await route(page, over('hatch', [0, 0.9], [1.2, 2.4], [3.1, 2.3]), { label: 'well', tol: 0.25 }), 'hatch');
  await leg('down the companionway into the hold', await climb('down', 'well-down', 'pe-well-down', LADDER.down.at), 'hold');
  await leg('forward through the hold', await route(page, over('hold', [0, 8.6], [0, 4.4], [0.4, 2.6]), { label: 'hold out', tol: 0.3 }), 'hold');
  // Walking up to the doors opens them; shut them with the button, then open them with it again.
  // The doors may still be sliding from the owner's approach: let them settle before the button is used.
  // The doors' travel is logged every half second with the page's frame rate, so a slow swing
  // shows whether the doors or the page were slow.
  const travel = async (done, ms) => {
    const seen = [];
    const t0 = Date.now();
    let r = await rep(page);
    while (!done(r) && Date.now() - t0 < ms) {
      await wait(500);
      r = await rep(page);
      seen.push(r.ajar);
    }
    console.log(`  doors over ${((Date.now() - t0) / 1000).toFixed(1)} s: ${seen.join(' ')}`);
    return r;
  };
  await fps(page, 'Planet Express: cargo hold after the flight');
  await travel((r) => r.ajar <= 0.01 || r.ajar >= 0.99, 8000);
  if ((await rep(page)).ajar > 0.5) {
    await worked('door button shuts the stair doors again', 'stair-door', 'pe-stair-button');
    const again = await travel((r) => r.ajar <= 0.01, 20000);
    await leg(`stair doors shut again (${again.ajar})`, { ok: again.ajar <= 0.01 });
  }
  await worked('door button opens the stair doors', 'stair-door', 'pe-stair-button');
  const open = await travel((r) => r.ajar >= 0.99, 20000);
  await leg(`stair doors open (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await leg('out through the doors and down the stair', await walkTo(page, OUT, { label: 'out', where: 'porch' }), 'porch');
  await leg('off the stair', await walkTo(page, UNDER_NOSE, { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['hold', 'hatch', 'passage', 'closet', 'quarters', 'engine', 'corridor', 'lounge', 'galley', 'bridge']);
};
