// Spindle, the archive ship, walked as the owner meets it: boarding sets the owner down on the pad
// at the deck (contract.md, Walking in), so out off its front edge to the porch under the needle
// nose first, the pad lowering on its three threads as the owner faces it, back onto it, up the
// lift with the eye open into the vestibule, the stair and the flight deck, the helm seat and
// standing up, the archive aisle and through the aft hatch to the core room, back to the pad, down
// to the deck and off its front edge. Pictures at each step and the frame rate in the vestibule and
// the archive. When no bridge berths a Spindle, run it with BERTH=spindle (run.mjs berths one in
// the page); berthHere below does the same for the pairs script.
//
//   BERTH=spindle PORT=<port> UNCAP=1 node run.mjs "" w-spindle.mjs <outdir>
import { rep, walkTo, route, until, key, legs, board, face, aim, fps, closePanel } from './common.mjs';

export const SHIP = 'spindle';

// Berth a Spindle in this page when no bridge berths one: in a front-row berth whose back-row
// partner is empty, so there is deck behind the engines to stand on and see from (a back-row
// berth puts the tail against the hangar wall). This machine's bay first, then any other bay;
// failing both, this bay's first free berth. The sessions are lent from a live space on this
// machine, as walk-with-berth.mjs does, so the seat can take off. Gives 'bridge' or 'page'.
export async function berthHere(page) {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  if (await page.evaluate((id) => window.herdrWorld.sorties.list().some((s) => s.id === id), SHIP)) return 'bridge';
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const home = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local');
      if (!home || state.machines.some((m) => m.workspaces.some((w) => w.ship === cfg.ship))) return;
      const live = home.workspaces.filter((w) => w.agents.length);
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from) ?? live[0] ?? null;
      const freeOf = (m) => {
        const used = new Set(m.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
        return [...Array(Number.isInteger(m.berths) ? m.berths : 8).keys()].filter((s) => !used.has(s)).map((s) => ({ s, open: s < 4 && !used.has(s + 4) }));
      };
      const bays = [home, ...state.machines.filter((m) => m !== home && m.slot && m.slot !== 'hub')];
      const bay = bays.find((m) => freeOf(m).some((f) => f.open)) ?? home;
      const free = freeOf(bay);
      const at = (free.find((f) => f.open) ?? free.find((f) => f.s < 4) ?? free[0])?.s;
      if (at === undefined) return;
      bay.workspaces.push({ id: `local${cfg.ship}`, label: `${cfg.ship} (this page)`, shells: 0, latest: lender?.latest ?? null, agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship: cfg.ship, slot: at, system: lender?.system ?? `${cfg.ship} trial`, custom: lender?.custom ?? null });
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
  return 'page';
}

// Ship coordinates to the hangar's, through the berthed hull's own transform.
export const toWorld = (page, p) => page.evaluate(([id, v]) => {
  const s = window.herdrWorld.sorties.list().find((e) => e.id === id && e.state === 'docked');
  const c = window.herdrWorld.sorties.craft(s.key).craft;
  c.updateWorldMatrix(true, false);
  const w = c.localToWorld(new window.herdrWorld.camera.position.constructor(...v));
  return [w.x, w.y, w.z];
}, [SHIP, p]);

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, 'spindle');
  // Work one control the way the owner does: face its part, put the pointer on it, require the
  // room's hover to name that control, then press it (twice for a toggle that must be put back).
  const ctl = async (id, part, { times = 1, dwell = 600, seated = false } = {}) => {
    await aim(page, part);
    await wait(150);
    await page.evaluate((n) => { const o = window.herdrWorld.voyage.scene().getObjectByName(n); window.__box = o; }, part);
    let at = await point(part);
    if (!at?.screen || at.at.every((v) => v === 0)) {                                    // a part whose geometry is baked away from its origin: aim at the box centre
      const spot = await page.evaluate((n) => {
        const { voyage, camera } = window.herdrWorld;
        const o = voyage.scene().getObjectByName(n);
        if (!o) return null;
        const THREE_Box = window.herdrWorld.camera.position.constructor;
        const b = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
        o.updateWorldMatrix(true, true);
        o.traverse((m) => {
          if (!m.geometry) return;
          m.geometry.computeBoundingBox();
          const g = m.geometry.boundingBox;
          for (const x of [g.min.x, g.max.x]) for (const y of [g.min.y, g.max.y]) for (const z of [g.min.z, g.max.z]) {
            const v = new THREE_Box(x, y, z).applyMatrix4(m.matrixWorld);
            ['x', 'y', 'z'].forEach((k, i) => { b.min[i] = Math.min(b.min[i], v[k]); b.max[i] = Math.max(b.max[i], v[k]); });
          }
        });
        const c = b.min.map((v, i) => (v + b.max[i]) / 2);
        const v = new THREE_Box(...c);
        const f = window.herdrWorld.voyage.drive().feet;
        f.yaw = Math.atan2(-(c[0] - f.x), -(c[2] - f.z));
        const w = v.clone().project(camera);
        if (w.z > 1 || Math.abs(w.x) > 1 || Math.abs(w.y) > 1) return { at: c, screen: null };
        const box = document.getElementById('view').getBoundingClientRect();
        return { at: c, screen: [box.left + ((w.x + 1) / 2) * box.width, box.top + ((1 - w.y) / 2) * box.height] };
      }, part);
      if (spot?.screen) {
        await page.mouse.move(spot.screen[0], spot.screen[1]);
        await wait(200);
        at = { ...spot, pointing: (await page.evaluate(() => window.herdrWorld.voyage.report().cabin)).pointing };
      } else at = spot ?? at;
    }
    await leg(`point ${id}`, { ok: at?.pointing === id || at?.pointing?.id === id, note: JSON.stringify(at?.pointing ?? at) });
    if (!at?.screen) console.log('  part at', JSON.stringify(at?.at), 'camera', JSON.stringify(await page.evaluate(() => { const c = window.herdrWorld.camera; const w = c.getWorldPosition(c.position.clone()); const d = c.getWorldDirection(c.position.clone()); return { pos: [w.x, w.y, w.z], dir: [d.x, d.y, d.z] }; })));
    console.log(`  pointing ${id}:`, JSON.stringify(at?.pointing ?? null), JSON.stringify(at?.at?.map((v) => +v.toFixed(2))), at?.screen ? '' : 'part off screen');
    for (let i = 0; i < times; i++) {
      await press(id);
      await wait(dwell);
    }
    await closePanel(page);
  };
  const probe = async () => page.evaluate(async () => {
    const fp = await import('/world/floorplan.js');
    const plan = (await import('/world/ships/spindle.js')).default.interior.plan;
    const { STATE } = await import('/world/ships/spindle/plan.js');
    const d = window.herdrWorld.voyage.drive();
    const out = { afloat: STATE.afloat, ajar: d.ajar, feet: [d.feet.x, d.feet.y, d.feet.z], yaw: d.feet.yaw };
    for (const z of [6.84, 6.86, 6.87, 6.88]) out[z] = fp.standAt(plan, d.feet.x, z, d.feet.y, true)?.area ?? null;
    return out;
  });
  console.log('board', JSON.stringify(await board(page, wait, 'spindle')));
  // Boarding stands the owner on the pad at the deck, so out off its front edge the owner's way:
  // the walk ends where the feet cross onto the porch, then on to where the porch is stood on
  // (PORCH.stand, in the hull's own metres once outside).
  const out = await walkTo(page, [0, 0, 9.5], { label: 'out to the porch', where: 'porch' });
  const stand = out.ok ? await walkTo(page, [0, 0, 8.15], { label: 'porch stand', tol: 0.3 }) : out;
  const porch = await rep(page);
  await leg('porch, walked out off the pad', { ...stand, ok: !!out.ok && !!stand.ok && porch.where === 'porch' }, 'porch');
  await wait(800);
  await shot('c01-porch');
  // Standing at the porch facing the pad lowers it by itself (cabin.js doorsFollow; F would now
  // raise it again). The pad is no floor while it moves: step on once it rests on the deck.
  const lowered = await until(page, (r) => r.ajar >= 0.99, 20000);
  console.log('pad down', JSON.stringify({ ajar: lowered.ajar, timedOut: lowered.timedOut ?? false }));
  await wait(400);
  await face(page, [0, 2.0, 4.6], -0.05);
  await wait(500);
  await shot('c02-pad-down');
  await leg('onto the pad', await walkTo(page, [0, 0, 4.75], { label: 'pad', where: 'room' }), 'lift');
  await wait(600);
  await leg('on the pad', await walkTo(page, [0, 0, 6.2], { label: 'pad middle', tol: 0.3 }), 'lift');
  await face(page, [0, 3, -3], 0.25);
  await wait(500);
  await shot('c03-on-pad');
  await press('lift-up');
  await wait(2300);
  await shot('c04-ride-mid');
  const up = await until(page, (r) => r.zone === 'vestibule' || (r.zone === 'lift' && !r.going && (r.feet?.[1] ?? r.feet?.y ?? 0) > 3), 15000);
  console.log('after ride', JSON.stringify(up));
  await wait(800);
  await shot('c05-arrived');
  await wait(2500);
  await fps(page, 'Spindle: vestibule, looking forward up the stair');
  await leg('to the reading station', await walkTo(page, [-0.2, 0, 7.6], { label: 'station' }), 'vestibule');
  await ctl('vestibule-drawer', 'sp-vestibule-drawer', { times: 2, dwell: 900 });
  await ctl('vestibule-seat', 'sp-vestibule-seat');
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(1200);
  await leg('stood up from the catalogue', { ok: !(await rep(page)).sitting });
  await leg('to the stair', await walkTo(page, [0, 0, 7.9], { label: 'stair foot' }), 'vestibule');
  await leg('up the stair to the flight deck', await route(page, [[0, 0, 9.0], [0.2, 0, 10.9]], { label: 'flight deck' }), 'cockpit');
  await face(page, [0, 8.3, 14], -0.05);
  await wait(500);
  await shot('c06-cockpit');
  for (const [id, part, times] of [['home', 'sp-home', 1], ['lift', 'sp-lift', 2], ['toggles-platters', 'sp-toggles-platters', 2], ['toggles-core', 'sp-toggles-core', 2], ['toggles-lift', 'sp-toggles-lift', 2], ['cabin-lamps', 'sp-overhead', 2]]) await ctl(id, part, { times });
  await leg('beside the helm', await route(page, [[-0.5, 0, 10.9], [-0.58, 0, 11.7]], { label: 'beside helm', tol: 0.25 }), 'cockpit');
  await ctl('toggles-engines', 'sp-toggles-engines', { times: 2 });
  await leg('back from the helm', await route(page, [[-0.5, 0, 10.9], [0.19, 0, 10.8]], { label: 'back', tol: 0.25 }), 'cockpit');
  await ctl('jump-seat', 'sp-jump-seat');
  await wait(2000);
  await key(page, 'Escape');
  await wait(1200);
  await leg('stood up from the jump seat', { ok: !(await rep(page)).sitting });
  await ctl('helm', 'sp-helm-seat');
  await wait(2500);
  await shot('c07-seat');
  await ctl('reply', 'sp-reply', { seated: true });
    await ctl('sessions', 'sp-monitor', { seated: true });
  await closePanel(page);
  await wait(900);
  // The flight: take off with the depart handle, the jump, orbit, then HOME and docked again.
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump' || r.phase === 'orbit', 30000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 }).catch(() => {});
  await wait(1400);
  await shot('c07b-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('c07c-orbit');
  await press('home');
  await until(page, (r) => r.phase === 'jump', 60000);
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(1200);
  await leg('stood up', { ok: !(await rep(page)).sitting });
  await leg('back down to the vestibule', await route(page, [[0.2, 0, 9.8], [0, 0, 8.9], [0, 0, 7.8]], { label: 'down' }), 'vestibule');
  await leg('aft into the archive', await route(page, [[0.4, 0, 5.6], [0, 0, 3.7]], { label: 'archive' }), 'archive');
  for (let i = 0; i < 5; i++) {
    const z = [3.7, 1.1, -1.5, -4.1, -6.7][i];
    await leg(`bay ${i + 1}`, await walkTo(page, [0, 0, z], { label: `bay ${i + 1}`, tol: 0.4 }), 'archive');
    await ctl(`bay-${i + 1}`, `sp-archive-reader-${i + 1}`, { dwell: 400 });
    if (i === 0) await ctl('locker', 'sp-archive-locker', { times: 2 });
  }
  await face(page, [0, 7.4, -8], -0.02);
  await wait(500);
  await shot('c08-archive');
  await fps(page, 'Spindle: archive aisle, looking aft (largest room)');
  await leg('aft through the hatch to the core room', await route(page, [[0, 0, -7.5], [0, 0, -8.6], [0.7, 0, -9.2]], { label: 'core' }), 'core');
  await ctl('core', 'sp-core-column');
  await ctl('hatch', 'sp-core-hatch', { times: 2, dwell: 1500 });
  await face(page, [0, 6.8, -12.6], 0);
  await wait(500);
  await shot('c09-core');
  await leg('forward to the pad', await route(page, [[0, 0, -7.5], [0, 0, 4.5], [0, 0, 5.9]], { label: 'pad top' }), 'lift');
  await press('lift-down');
  await wait(6500);
  await leg('down at the deck', { ok: true }, 'lift');
  await shot('c10-down');
  console.log('landed', JSON.stringify(await rep(page)));
  const open = await until(page, (r) => r.ajar >= 0.99, 8000);
  console.log('doors', JSON.stringify({ ajar: open.ajar, timedOut: open.timedOut }));
  await leg('off the pad and out', await walkTo(page, [0, 0, 9.5], { label: 'out', where: 'porch' }), 'porch');
  console.log('probe', JSON.stringify(await probe()));
  console.log('final', JSON.stringify(await rep(page)));
  sum(['lift', 'vestibule', 'cockpit', 'archive', 'core']);
};
