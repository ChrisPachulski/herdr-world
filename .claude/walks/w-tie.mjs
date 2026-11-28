// The TIE fighter, walked with held keys: from the porch on the starboard quarter round to the foot
// of the gantry stair, up it to the platform, the boarding arm run out and the door slid down as
// the owner walks up, along the housing and the arm to the hatch, down the ladder (pointed at in
// the tight arm) into the ball, where the climb ends in the seat, and from the
// seat the targeting computer, the cannons, the status display, the comlink and the sensor scope;
// the throttle to take off, the sublight run, orbit, the nav switch home (each pointed at from the
// seat), stand up, which is the climb up the ladder, back along the tube, out of the door,
// down the stair and off onto the deck. The berth is this page's own when no bridge berths a TIE.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-tie.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, face, aim, fps } from './common.mjs';

// The panel is position: fixed, so offsetParent is null whether it is open or not: common.mjs's
// closePanel never sees it open. Escape once while its hidden flag is down closes it; a second
// Escape would stand the owner up from the seat.
export const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

const SHIP = 'tie';
const { DECK, FLOOR, STAIR, CY } = await import(path.join(process.env.LANE, 'world/ships/tie/plan.js'));
const { CZ, HALL } = await import(path.join(process.env.LANE, 'world/bowl.js'));
const MID = (STAIR.z0 + STAIR.z1) / 2;                              // the stair's middle line, z
const FOOT = [STAIR.foot - 0.6, 0, MID];                           // on the deck at the stair's foot
const ROUND = [[-9.6, 0, -6.6], FOOT];                             // from the porch round to it, clear of the newel posts
const UP = [[STAIR.foot + 0.4, 0, MID], [-4.8, 0, MID], [STAIR.head - 0.15, 0, MID], [-0.4, 0, -4.8]];
const DOWN = [[-0.4, 0, -4.95], [STAIR.head - 0.15, 0, MID], [-4.8, 0, MID], [STAIR.foot + 0.3, 0, MID], FOOT];
const OFF = [-9.6, 0, -7.4];                                       // off the stair's foot onto the deck

// A TIE berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the throttle has somewhere to fly. A
// TIE some bridge berths elsewhere is taken off its berth in this page only: the one the bridges
// pair may hold a space with no session, and nothing could take off from it. Nothing is written to
// the bridge or its keep.
export async function docked(page, ship = SHIP) {
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local') ?? state?.machines?.find((m) => m.berths);  // no machine here matches this host: the first deck machine stands in
      if (!bay) return;
      bay.online = true;
      for (const m of state.machines) for (const w of m.workspaces) if (w.ship === cfg.ship && w.id !== `local${cfg.ship}`) { w.ship = null; w.slot = null; }
      if (bay.workspaces.some((w) => w.id === `local${cfg.ship}`)) return;
      const live = bay.workspaces.filter((w) => w.agents.length);
      // No live space on this machine: one made up here, a single idle session, so the throttle has somewhere to fly.
      const made = { latest: `${bay.id}/trial`, system: 'trial', custom: null, agents: [{ key: `${bay.id}/trial`, pane: 'trial', name: 'trial', kind: 'claude', title: 'trial', status: 'idle', folder: '~', focused: false, since: Date.now(), approx: false, tab: { id: 'trial', place: 1, label: '1', named: false }, seq: 1, meter: null, dialog: null }] };
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from) ?? live[0] ?? made;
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
  }, { ship, from: process.env.BERTH_FROM || '' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
    return { key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, ship);
}

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  // Point at a part from where the owner is, check the room says it is that control, and work it.
  // The pointer is tried over the middles of the part's meshes on screen, nearest the part's own
  // middle first, until the room's hover names the control.
  const reach = async (id, part, { stand = true, must = true, click = false } = {}) => {
    if (stand) {
      await aim(page, part);
      await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw += 0.04; });
    }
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
          if (!mesh.isMesh) return;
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
      for (const [x, y] of spots) {
        await page.mouse.move(x, y);
        await wait(120);
        pointing = (await rep(page)).pointing;
        if (pointing === id) break;
      }
    }
    if (must) await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    else console.log(`  pointing at ${part}: ${pointing}`);
    if (click) {
      if (pointing !== id) return false;
      await page.mouse.down();
      await page.mouse.up();
      return true;
    }
    return press(id);
  };
  const flightShot = async (name, state, { lift = null, edge = null, settle = null } = {}) => {
    await page.waitForFunction(({ state, lift, edge, settle }) => {
      const { voyage, sorties } = window.herdrWorld;
      const track = sorties.track(voyage.holding());
      if (voyage.report().watch !== 'hangar' || track?.state !== state) return false;
      const height = track.at.y - track.home.y;
      return (lift === null || height >= lift) && (edge === null || track.at.z <= edge) &&
        (settle === null || height <= settle);
    }, { state, lift, edge, settle }, { timeout: 120000 });
    await shot(name);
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
  const climb = async (label, zone) => {
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    return leg(label, { ok: r.zone === zone && !r.timedOut }, zone);
  };

  console.log('berthed in this page', JSON.stringify(await docked(page)));
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  // A drop lands inside, in the boarding tube; the walk goes out through the door and down the
  // stair to the deck first, so the porch, the stair and the way in are all walked.
  if ((await rep(page)).where === 'room') {
    await leg('aft to the door from where the drop lands', await route(page, [[0, DECK, -3.0], [0, DECK, -3.6]], { label: 'aft', tol: 0.3 }), 'tube');
    await until(page, (r) => r.ajar >= 0.99, 8000);
    await leg('out through the door onto the platform', await walkTo(page, [0, DECK, -4.6], { label: 'out', where: 'porch' }), 'porch');
    await leg('down the gantry stair', await route(page, DOWN, { label: 'down', tol: 0.3 }), 'porch');
    await leg('off the stair onto the deck', await walkTo(page, OFF, { label: 'off' }), 'porch');
  }
  await leg('porch (the way in)', { ok: true }, 'porch');
  await face(page, [0, CY, 0], null);
  await wait(800);
  await shot('tie-1-porch');

  // Round to the stair's foot and up it to the platform; the arm runs out as the owner walks up.
  await leg('round to the foot of the gantry stair', await route(page, ROUND, { label: 'foot', tol: 0.35 }), 'porch');
  await leg('up the gantry stair to the platform', await route(page, UP, { label: 'stair', tol: 0.3 }), 'porch');
  const top = await rep(page);
  await leg(`on the platform at the deck's height (${top.feet?.[1]})`, { ok: Math.abs((top.feet?.[1] ?? 0) - DECK) < 0.1 });
  await face(page, [0, DECK + 1.2, -2], 0);
  let open = await until(page, (r) => r.ajar >= 0.99, 6000);
  if (open.ajar < 0.99) {
    await key(page, 'KeyF');
    open = await until(page, (r) => r.ajar >= 0.99, 8000);
  }
  await leg(`the arm runs out and the door slides down (${open.ajar})`, { ok: open.ajar >= 0.99 });
  await wait(600);
  await shot('tie-2-platform-door');

  // Along the tube to the hatch.
  await leg('through the door into the housing', await walkTo(page, [0, DECK, -3.3], { label: 'in', where: 'room' }));
  await leg('along the housing', await walkTo(page, [0, DECK, -2.6], { label: 'housing', tol: 0.3 }), 'tube');
  await leg('into the arm, to the hatch', await walkTo(page, [0, DECK, -0.75], { label: 'arm', tol: 0.25 }), 'tube');
  await face(page, [0, DECK - 0.4, 0.4], -0.5);
  await wait(800);
  await shot('tie-3-tube-hatch');
  await fps(page, 'TIE: boarding arm over the hatch');
  await reach('tie-ladder-down', 'tie-hatch-ladder');
  await climb('down the ladder through the hatch into the ball', 'cockpit');

  // The ball is too low to stand in: the climb ends in the seat.
  await wait(1800);
  const seated = await rep(page);
  await leg(`the climb ends in the seat (${seated.sitting})`, { ok: seated.sitting === 'tie-seat' });
  await closePanel(page);
  await wait(600);
  await shot('tie-4-cockpit-arrival');
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await closePanel(page);
  await wait(900);
  await shot('tie-5-seat');
  await fps(page, 'TIE: seated in the cockpit');

  // From the seat: each control pointed at where it is drawn.
  await reach('tie-targeting', 'tie-targeting', { stand: false });
  await wait(1400);
  await reach('tie-fire', 'tie-guns', { stand: false });
  await wait(600);
  await shot('tie-6-targeting-fire');
  await reach('tie-targeting', 'tie-targeting', { stand: false });
  await wait(1400);
  await reach('tie-status', 'tie-status', { stand: false });
  await wait(900);
  await closePanel(page);
  await reach('tie-comm', 'tie-comm', { stand: false });
  await wait(900);
  await closePanel(page);
  await wait(400);
  const still = await rep(page);
  await leg(`still seated after the comlink and the status display (${still.sitting})`, { ok: still.sitting === 'tie-seat' });
  await reach('tie-scanner', 'tie-scanner', { stand: false });
  await wait(1500);
  const scan = await page.evaluate(() => window.herdrWorld.voyage.report().view);
  console.log('scanner view', JSON.stringify(scan));
  await closePanel(page);
  const after = await rep(page);
  if (!after.sitting) {
    await press('tie-seat');
    await wait(1800);
  }
  const back = await rep(page);
  await leg(`in the seat after the scope (${back.sitting}, ${back.vmode})`, { ok: back.sitting === 'tie-seat' });

  // The throttle: take off, the sublight run, orbit; the nav switch home.
  await reach('tie-throttle', 'tie-throttle', { stand: false });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await flightShot('tie-release', 'lifting', { lift: 0.40 });
  await flightShot('tie-mouth-crossing', 'outbound', { edge: CZ - HALL });
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(2500);
  await shot('tie-7-sublight');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the throttle, the sublight run, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('tie-8-orbit');
  await reach('tie-scanner', 'tie-scanner', { stand: false, click: true });
  const exterior = await until(page, (r) => r.view === 'outside', 6000);
  await leg('the orbit scope switches to the exterior', { ok: exterior.view === 'outside' });
  if (exterior.view === 'outside') {
    await wait(600);
    await shot('tie-scope-exterior');
    await key(page, 'KeyV');
    await wait(600);
  }
  await reach('tie-nav', 'tie-nav', { stand: false });
  await flightShot('tie-touchdown', 'landing', { settle: 0.18 });
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the nav switch, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  const stood = await rise();
  await leg('stood up from the seat', { ok: !stood.sitting });

  // Getting up is the climb up the ladder; then aft along the tube, out of the door, down the stair.
  await climb('up the ladder into the arm', 'tube');
  await leg('aft along the tube to the door', await route(page, [[0, DECK, -2.4], [0, DECK, -3.6]], { label: 'aft', tol: 0.3 }), 'tube');
  await until(page, (r) => r.ajar >= 0.99, 6000);
  await leg('out through the door onto the platform', await walkTo(page, [0, DECK, -4.6], { label: 'out', where: 'porch' }), 'porch');
  await leg('down the gantry stair', await route(page, DOWN, { label: 'down', tol: 0.3 }), 'porch');
  await leg('off the stair onto the deck', await walkTo(page, OFF, { label: 'off' }), 'porch');
  const last = await rep(page);
  await leg(`on the deck (${last.feet?.[1]})`, { ok: Math.abs(last.feet?.[1] ?? 1) < 0.05 });
  console.log('final', JSON.stringify(last));
  sum(['tube', 'cockpit']);
};
