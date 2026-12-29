// The Planet Express ship, walked with held keys: up the nose stair from under the nose, the doors
// at its head opening as the owner comes up, into the cargo hold, the DO NOT OPEN package and the
// door button, up the companionway to the corridor, round the well, aft past the airlock to the
// engine room's door, forward into the lounge (the TV, the couch), Bender's closet (its door), the
// bridge (both crew seats, the display), sit in the captain's chair, the caution lamp and the
// throttle pointed at from the chair to take off, the dark matter burn, orbit, the course-home
// button from the chair, stand up, and back down through the ship and out down the stair. The
// berth is this page's own when no bridge berths a Planet Express ship.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-planetexpress.mjs <outdir>
import path from 'node:path';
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
const { HOLD_Y, LAYOUT, STAIR, DOOR, COMPANION } = plan;
const H = HOLD_Y;
const AIRLOCK_Z = LAYOUT.hatch.airlock[2];

// Outside, in the hull: before the stair's foot, and a step up its treads toward the doors.
export const STAIR_FOOT = [0, 0, STAIR.foot + 0.6];
export const UNDER_NOSE = [0, 0, STAIR.foot + 2.2];
// Inside, in the room.
export const IN_HOLD = [0, H, 4.6];
export const HOLD_ROUND = [[-0.35, H, 3.3], [-0.6, H, 2.0], [0, H, 1.7]];
export const UP_COMPANION = [[0, H, COMPANION.foot - 0.1], [0, 0, COMPANION.head - 0.15]];
// Aft past the well in the lane between its rail and the service well, taken closely (tol 0.15 where
// it is walked). A slow page overshoots a waypoint by a stride, so the lane is entered heading aft
// along it, never across it toward the rail.
export const BACK_WELL = [[-1.5, 0, 0.3], [-1.05, 0, 0.3], [-0.83, 0, -0.6], [-0.83, 0, -2.68], [0, 0, -2.68]];
export const DOWN_COMPANION = [[0, 0, COMPANION.head - 0.15], [0, H, COMPANION.foot + 0.25], [0, H, 2.6], [0, H, 4.6]];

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
  await leg('in under the nose to the foot of the stair', await walkTo(page, STAIR_FOOT, { label: 'foot' }), 'porch');
  await face(page, [0, 3.2, DOOR.z], 0.15);
  await wait(900);
  await picture('pe-1-stair-foot');

  // Up the stair; the doors open as the owner comes up to them.
  await leg('up the nose stair and through the doors', await walkTo(page, [0, 0, DOOR.z - 0.6], { label: 'up', where: 'room' }));
  await leg('into the cargo hold', await walkTo(page, IN_HOLD, { label: 'hold' }), 'hold');
  await worked('door button shuts the stair doors', 'stair-door', 'pe-stair-button');
  const shut = await until(page, (r) => r.ajar <= 0.01, 8000);
  await leg(`stair doors shut (${shut.ajar})`, { ok: shut.ajar <= 0.01 });
  await leg('round the hold', await route(page, HOLD_ROUND, { label: 'hold round', tol: 0.3 }), 'hold');
  await face(page, [0, H + 1.2, 5.6], -0.05);
  await wait(800);
  await picture('pe-2-hold-forward');
  await fps(page, 'Planet Express: cargo hold looking forward');
  await leg('up to the parcel', await walkTo(page, [0.25, H, 3.35], { label: 'parcel', tol: 0.25 }), 'hold');
  await worked('DO NOT OPEN package opened', 'hold-package', 'pe-do-not-open');
  await wait(2000);
  const unwrapped = await page.evaluate(() => {
    const { voyage, scene } = window.herdrWorld;
    return (voyage.scene() ?? scene).getObjectByName('pe-parcel-universe')?.visible;
  });
  if (!unwrapped) throw new Error('The parcel stayed shut');
  await worked('package folded shut again', 'hold-package', 'pe-do-not-open');
  await wait(1800);
  await leg('back to the companionway', await walkTo(page, [0, H, 1.74], { label: 'hold return', tol: 0.15 }), 'hold');

  // Up the companionway into the hatch room.
  await leg('up the companionway to the hatch room', await route(page, UP_COMPANION, { label: 'companion', tol: 0.3 }), 'hatch');
  await face(page, [-2.45, 1.4, AIRLOCK_Z], 0);
  await wait(800);
  await picture('pe-3-hatch-room');
  // Clear of the companionway's rail first, whatever tread the climb ended on (a climb that stops at
  // z -2.51 has the rail's corner beside the feet): aft of the well, out to the lane between it and
  // the service well, closely, and only then forward to the airlock.
  const aft = await route(page, [[0, 0, -2.68], [-0.6, 0, -2.68], [-0.83, 0, -2.2]], { label: 'airlock aft', tol: 0.15 });
  await leg('round the well to the airlock door', aft.ok ? await route(page, [[-0.83, 0, AIRLOCK_Z], [-1.9, 0, AIRLOCK_Z]], { label: 'airlock', tol: 0.3 }) : aft, 'hatch');
  await worked('airlock keypad tried', 'hatch-airlock', 'pe-airlock-keypad');
  await wait(1600);

  // The passage aft: the closet, the quarters, the engine room.
  await leg('aft through the hatch room door into the passage', await route(page, [[-0.8, 0, -2.65], [0, 0, -2.65], [0, 0, -4.1]], { label: 'passage', tol: 0.3 }), 'passage');
  await face(page, [0, 1.6, -7.0], 0);
  await wait(800);
  await picture('pe-4-passage');
  await fps(page, 'Planet Express: passage looking aft');
  await face(page, [1.0, 1.2, -4.1], 0);
  await worked('supply closet door opened', 'closet-door', 'closet-door');
  await wait(1400);
  await leg('into the supply closet', await route(page, [[0.5, 0, -4.1], [1.6, 0, -4.1]], { label: 'closet', tol: 0.25 }), 'closet');
  await leg('out of the supply closet', await walkTo(page, [0, 0, -4.1], { label: 'closet out', tol: 0.3 }), 'passage');
  await leg('into the crew quarters', await route(page, [[-0.5, 0, -4.1], [-1.6, 0, -4.1]], { label: 'quarters', tol: 0.25 }), 'quarters');
  await leg('out of the crew quarters', await walkTo(page, [0, 0, -4.1], { label: 'quarters out', tol: 0.3 }), 'passage');
  await leg('into the engine room', await route(page, [[0, 0, -5.0], [0, 0, -5.9]], { label: 'engine', tol: 0.3 }), 'engine');
  await route(page, [[0, 0, -6.1]], { label: 'engine door', tol: 0.3 });
  await face(page, [-0.6, 1.0, -7.6], 0);
  await wait(800);
  await picture('pe-5-engine');
  await fps(page, 'Planet Express: engine room');
  await worked('engine valve turned', 'engine-valve', 'pe-engine-valve');
  await wait(1600);
  await worked('engine pilot light turned up', 'engine-pilot', 'pe-pilot-light');
  await wait(1400);
  await leg('out of the engine room and forward to the hatch room', await route(page, [[0, 0, -5.0], [0, 0, -2.65], [-0.8, 0, -2.65], [-0.8, 0, 0.3], [-1.5, 0, 0.3], [-1.5, 0, 1.75]], { label: 'forward', tol: 0.3 }), 'corridor');

  // The hall: the game room, the galley, the bridge.
  await face(page, [-0.6, 1.6, 6.0], 0);
  await wait(800);
  await picture('pe-6-hall');
  await fps(page, 'Planet Express: the hall looking forward');
  await leg('into the game room', await route(page, [[0.1, 0, 2.5], [1.4, 0, 2.5]], { label: 'game room', tol: 0.3 }), 'lounge');
  await leg('round the game room', await route(page, [[1.3, 0, 2.75], [1.3, 0, 2.0]], { label: 'game round', tol: 0.3 }), 'lounge');
  await worked('board game dealt', 'lounge-tv', 'lounge-game');
  await wait(1200);
  await picture('pe-7-game-room');
  await leg('to the bench', await route(page, [LAYOUT.lounge.couch.stand], { label: 'bench', tol: 0.3 }), 'lounge');
  await sit('sat on the bench', 'lounge-couch', 'lounge-couch', true);
  await worked('board game played on', 'lounge-tv', 'lounge-game', { stand: false });
  await wait(800);
  await worked('board game packed away', 'lounge-tv', 'lounge-game', { stand: false });
  await rise();
  await leg('out of the game room', await route(page, [[1.4, 0, 2.5], [0.1, 0, 2.5]], { label: 'game out', tol: 0.3 }), 'corridor');
  await leg('into the galley', await route(page, [[-0.5, 0, 3.0], [-0.5, 0, 5.3], [1.4, 0, 5.3]], { label: 'galley', tol: 0.3 }), 'galley');
  await face(page, [2.75, 1.4, 5.0], 0);
  await wait(800);
  await picture('pe-8-galley');
  await leg('out of the galley', await route(page, [[1.4, 0, 5.3], [-0.3, 0, 5.3]], { label: 'galley out', tol: 0.3 }), 'corridor');

  // The bridge.
  await leg('forward through the bridge door', await route(page, [[-0.5, 0, 5.3], [0, 0, 6.0], [0.4, 0, 6.75], [1.15, 0, 7.0], [1.15, 0, 7.9]], { label: 'bridge', tol: 0.3 }), 'bridge');
  await leg('round the bridge', await route(page, [[-1.3, 0, 8.0], [-1.3, 0, 8.8], [-1.3, 0, 8.0], [1.3, 0, 8.0], [1.3, 0, 8.8], [0, 0, 7.6]], { label: 'bridge round', tol: 0.3 }), 'bridge');
  await face(page, [0, 1.2, 14], 0);
  await wait(800);
  await picture('pe-9-bridge');
  await fps(page, 'Planet Express: bridge from the door');
  for (const [index, side] of ['port', 'stbd'].entries()) {
    const [x, z] = LAYOUT.bridge.crew[index];
    const stand = [x, 0, z - 0.62];
    await leg(`to the ${side} crew seat`, await route(page, [[x * 0.5, 0, 7.8], stand], { label: side, tol: 0.25 }), 'bridge');
    await sit(`sat in the ${side} crew seat`, `bridge-seat-${side}`, `pe-seat-${side}`);
    await leg(`back from the ${side} seat`, await route(page, [stand, [x * 0.5, 0, 7.8]], { label: `${side} back`, tol: 0.3 }), 'bridge');
  }
  await leg('behind the captain\'s chair', await walkTo(page, [0, 0, 7.85], { label: 'helm', tol: 0.25 }), 'bridge');
  await worked('captain\'s chair pointed', 'bridge-helm', 'pe-captain-chair');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: seated.sitting === 'bridge-helm' });
  await closePanel(page);
  await wait(900);
  await picture('pe-10-helm');
  await fps(page, 'Planet Express: seated at the helm');
  await worked('display pointed from the chair: every session', 'bridge-display', 'pe-display', { stand: false });
  await wait(900);
  await closePanel(page);
  await worked('caution lamp pointed from the chair', 'bridge-caution', 'pe-caution', { stand: false });
  await wait(900);
  await closePanel(page);
  await worked('throttle pointed from the chair', 'bridge-throttle', 'pe-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await face(page, [0, 1.4, 30], 0);
  await wait(1400);
  await picture('pe-11-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttle, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await face(page, [0, 1.4, 30], 0);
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
  await leg('out of the bridge', await route(page, [[1.15, 0, 7.9], [1.15, 0, 7.0], [0.4, 0, 6.75], [0, 0, 6.0], [0, 0, 5.8], [-0.5, 0, 5.0], [-1.0, 0, 3.0], [-1.5, 0, 1.4]], { label: 'bridge out', tol: 0.3 }), 'corridor');
  await leg('round the well to the companionway', await route(page, BACK_WELL, { label: 'back well', tol: 0.15 }), 'hatch');
  await leg('down the companionway into the hold', await route(page, DOWN_COMPANION, { label: 'down', tol: 0.3 }), 'hold');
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
  await leg('out through the doors and down the stair', await walkTo(page, UNDER_NOSE, { label: 'out', where: 'porch' }), 'porch');
  await leg('off the stair', await walkTo(page, UNDER_NOSE, { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['hold', 'hatch', 'passage', 'closet', 'quarters', 'engine', 'corridor', 'lounge', 'galley', 'bridge']);
};
