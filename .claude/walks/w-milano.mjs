// The Milano, walked with held keys, as its core stands after the rework against the films: in
// under the nose to the belly hatch, the hatch opened, up its bottom rungs into the tube and the
// ladder climbed into the hatch bay; through the blue hex door into the lounge, aft to the window and
// round to Quill's quarters through the arch; up the ladder through the cockpit's floor hatch, to the
// helm, take off, the jump, orbit and home; then down the ladder, back to the bay, down the hatch and
// out under the nose. The ladders are worked by their controls (act 'go'). The rooms' fittings are
// their part agents' to walk. The berth is this page's own when no bridge berths a Milano.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-milano.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, fps } from './common.mjs';

const SHIP = 'milano';
const { HATCH, STEP, DECK, COCKPIT, HELM, PORCH } = await import(path.join(process.env.LANE, 'world/ships/milano/plan.js'));
const [HX, HZ] = HATCH.at;

// A Milano berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the helm has somewhere to fly. A Milano
// some bridge berths elsewhere is taken off its berth in this page only: the one the bridges pair
// may hold a space with no session, and nothing could take off from it. Nothing is written to the
// bridge or its keep.
export async function docked(page) {
  await page.addInitScript((cfg) => {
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
      const at = free.find((s) => !used.has(partner(s))) ?? free[0];
      if (at === undefined) return;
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
          return update.call(value.fleet, state);
        };
      },
    });
  }, { ship: SHIP, from: process.env.BERTH_FROM || '' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
    return { key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, SHIP);
}

// The hatch opened as the owner faces it from the porch: a loaded page can take many seconds to
// swing it, so it is given time, and F is pressed once only if it has not begun to move.
export async function lower(page) {
  const first = await until(page, (r) => r.ajar >= 0.99 || r.ajar > 0.02, 12000);
  if (first.ajar <= 0.02) await key(page, 'KeyF');
  return until(page, (r) => r.ajar >= 0.99, 45000);
}

// The middle of a named part of the room as drawn: several of the Milano's parts are groups at the
// room's origin with their meshes placed in the room's metres, so the group's own position says
// nothing about where the part is.
export const centre = (page, part) => page.evaluate((n) => {
  const o = window.herdrWorld.voyage.scene()?.getObjectByName(n);
  if (!o) return null;
  o.updateWorldMatrix(true, true);
  let lo = null;
  let hi = null;
  o.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible) return;
    // An instanced mesh's own box holds every instance; its geometry's holds only the one shape.
    const own = mesh.isInstancedMesh ? (mesh.computeBoundingBox(), mesh.boundingBox) : (mesh.geometry.boundingBox ?? (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox));
    const b = own.clone().applyMatrix4(mesh.matrixWorld);
    lo = lo ? lo.min(b.min) : b.min.clone();
    hi = hi ? hi.max(b.max) : b.max.clone();
  });
  if (!lo) {
    const v = o.getWorldPosition(o.position.clone());
    return [v.x, v.y, v.z];
  }
  return [(lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2];
}, part);

export default async ({ page, wait, shot, press }) => {
  const { leg, sum } = legs(page, SHIP);
  const picture = async (name) => {
    try {
      await shot(name);
    } catch (error) {
      console.log(`WARNING: picture ${name} not taken: ${error.message.split('\n')[0]}`);
    }
  };
  const climb = async (label, id, zone) => {
    await press(id);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    return leg(label, { ok: r.zone === zone && !r.timedOut });
  };

  console.log('berthed in this page', JSON.stringify(await docked(page)));
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('porch (the way in)', { ok: true }, 'porch');
  await face(page, [HX, 1.9, HZ], 0.15);
  await wait(800);
  await picture('milano-0-porch');
  const open = await lower(page);
  await leg(`the belly hatch opens as the owner faces it (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await face(page, [HX, 2.0, HZ], 0.3);
  await wait(800);
  await picture('milano-1-hatch');

  // Up the bottom rungs into the tube, then the ladder up through the hatch.
  await leg('to the foot of the ladder', await walkTo(page, [HX, 0, STEP.from + 0.4], { label: 'foot' }), 'porch');
  await leg('onto the bottom rungs through the doorway', await walkTo(page, [HX, 0, STEP.to + 0.08], { label: 'rungs', tol: 0.2 }), 'tube');
  await face(page, [HX, DECK + 1.2, HZ - 1.2], 0);
  await wait(700);
  await picture('milano-2-tube');
  await climb('up the ladder into the hatch bay', 'ways-board', 'hatch');
  await face(page, [-1.9, DECK + 1.1, 4.6], 0);
  await wait(700);
  await picture('milano-3-bay');
  await face(page, [HX, DECK + 0.6, 7.6], -0.2);
  await wait(700);
  await picture('milano-3b-bay-door');

  // Through the hex door into the lounge, aft to the window, round to the quarters.
  await leg('through the hex door into the lounge', await route(page, [[-1.9, 0, 5.0], [-1.9, 0, 4.0], [-1.6, 0, 3.6]], { label: 'hex', tol: 0.3 }), 'lounge');
  await leg('aft past the table to the window', await route(page, [[-1.6, 0, -0.6], [0, 0, -0.6], [0, 0, -3.2]], { label: 'aft', tol: 0.3 }), 'lounge');
  await face(page, [0, DECK + 1.3, -4.6], 0);
  await wait(800);
  await picture('milano-4-lounge-aft');
  await leg('forward to the arch', await route(page, [[0, 0, -0.6], [1.6, 0, -0.6], [1.6, 0, 3.6]], { label: 'fore', tol: 0.3 }), 'lounge');
  await face(page, [0, DECK + 1.4, 4.6], 0);
  await wait(800);
  await picture('milano-5-lounge-forward');
  await fps(page, 'Milano: lounge, looking forward to the ladder (largest view)');
  await leg("through the arch into Quill's quarters", await route(page, [[1.5, 0, 4.9], [1.3, 0, 5.6]], { label: 'arch', tol: 0.3 }), 'quarters');
  await leg('back to the foot of the ladder', await route(page, [[1.5, 0, 4.9], [1.5, 0, 4.0], [0, 0, 4.05]], { label: 'ladder', tol: 0.25 }), 'lounge');

  // Up to the cockpit, the helm, the flight.
  await climb('up the ladder to the cockpit', 'ways-up', 'cockpit');
  await face(page, [0, COCKPIT + 1.1, 11], 0);
  await wait(800);
  await picture('milano-6-cockpit');
  await leg('round the centre seat to the helm', await route(page, [[0, 0, 6.5], [0.7, 0, 6.6], [0.7, 0, 7.8], [HELM.stand[0], 0, HELM.stand[2]]], { label: 'helm', tol: 0.25 }), 'cockpit');
  await press('cockpit-seat');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: seated.sitting === 'cockpit-seat' });
  await closePanel(page);
  await wait(900);
  await picture('milano-7-helm');
  await fps(page, 'Milano: seated at the helm');
  await press('cockpit-launch');
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await wait(3500);
  await picture('milano-8-lift');
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
  await picture('milano-9-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await picture('milano-10-orbit');
  await press('cockpit-home');
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(800);
  if ((await rep(page)).sitting) {
    await key(page, 'Escape');
    await wait(800);
  }
  await leg('stood up from the helm', { ok: !(await rep(page)).sitting });

  // Down the ladder, back to the bay, down the hatch and out.
  await leg('back to the floor hatch', await route(page, [[0.7, 0, 7.8], [0.7, 0, 6.6], [0, 0, 6.3], [0, 0, 4.9]], { label: 'aft', tol: 0.25 }), 'cockpit');
  await climb('down the ladder to the lounge', 'ways-down', 'lounge');
  await leg('through the hex door to the hatch bay', await route(page, [[-1.6, 0, 3.6], [-1.9, 0, 4.0], [-1.9, 0, 5.0], [HX, 0, 5.6]], { label: 'bay', tol: 0.3 }), 'bay');
  await until(page, (r) => r.ajar >= 0.99, 6000);
  await climb('down the hatch onto the bottom rungs', 'ways-leave', 'hatch');
  await leg('down the rungs and out under the belly', await walkTo(page, [HX, 0, STEP.from + 0.6], { label: 'out', where: 'porch' }), 'porch');
  await leg('out from under the nose', await walkTo(page, [HX, 0, PORCH.stand[2]], { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['tube', 'bay', 'lounge', 'quarters', 'cockpit']);
};
