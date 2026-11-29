// The Heron, walked in as the owner walks it (plan.js, design.md): boarding sets the owner down in
// the lift cage at the deck (boardingSpot in floorplan.js), so first out of its gate onto the porch
// the way in, then back into the cage through its gate, up the side in the cage, along the gangway
// through the crew hatch into the airlock, through the inner hatch onto the mid deck, down the
// ladder to the equipment bay and back, up to the flight deck, into the helm seat; T takes off, the
// burn, orbit, home; then up out of the seat, down the ladder, out through the airlock and the
// hatch, down in the cage and out of its gate onto the deck. Pictures on boarding, at the
// porch, at the top of the ride, on each deck and from the seat.
//
//   BERTH=heron PORT=<port> UNCAP=1 node run.mjs "" w-heron.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, fps, board, closePanel, face } from './common.mjs';

const plan = await import(path.join(process.env.LANE, 'world/ships/heron/plan.js'));
const { DECKS, LAYOUT, CAGE, FACE, SILL, PORCH } = plan;
const C = LAYOUT.cage;
const L = LAYOUT.ladder;
const near = (y) => (r) => Array.isArray(r.feet) && Math.abs(r.feet[1] - y) < 0.3 && !r.going;

// Every control of the plan, by area: id, part. Each is pointed at from where the owner can reach it
// (the pointing must be the control's id), and the harmless ones are worked. Reply is only pointed at.
const CONTROLS = {
  lift: [['lift-up', 'hn-lift-up']],
  airlock: [['hatch', 'hn-hatch-panel'], ['lock-cycle', 'hn-lock-cycle']],
  mid: [['galley', 'hn-deck-galley'], ['docking-hatch', 'hn-deck-dock'], ['flight-log', 'hn-deck-log'], ['thermos', 'hn-deck-thermos'], ['stowage-net', 'hn-deck-net'], ['ladder-mid-down', 'hn-ladder-mid-down'], ['ladder-mid-up', 'hn-ladder-mid-up']],
  bay: [['bunk', 'hn-bunk'], ['engine-cover', 'hn-deck-cover'], ['ladder-bay-up', 'hn-ladder-bay-up']],
  flight: [['helm', 'hn-helm-seat'], ['takeoff', 'hn-takeoff'], ['home', 'hn-home'], ['sessions', 'hn-monitor'], ['reply', 'hn-keypad'], ['scanner', 'hn-radar'], ['landing-lights', 'hn-landing-lights'], ['abort', 'hn-abort'], ['cabin-air', 'hn-cabin-air'], ['jump-seat', 'hn-jump-seat'], ['patch', 'hn-patch-hit'], ['pencil', 'hn-pencil-hit'], ['flight-plan', 'hn-flight-plan'], ['ladder-flight-down', 'hn-ladder-flight-down']],
};
const WORK = new Set(['hatch', 'lock-cycle', 'galley', 'docking-hatch', 'flight-log', 'thermos', 'stowage-net', 'engine-cover', 'landing-lights', 'cabin-air', 'patch', 'pencil', 'flight-plan']);

// A Heron berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the helm has somewhere to fly; the
// pairs script (p-heron.mjs) boards it. A Heron some bridge berths elsewhere is taken off its berth
// in this page only. Nothing is written to the bridge or its keep.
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
  }, { ship: 'heron', from: process.env.BERTH_FROM || '' });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), 'heron', { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
    return { key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, 'heron');
}

export default async ({ page, wait, shot, press, point, look, stand, where }) => {
  const { leg, sum } = legs(page, 'heron');
  // Point at each control of an area from the spot the owner stands at, or from a metre off it; the
  // owner is put back where they were.
  const sweep = async (area) => {
    const home = (await where()).feet;
    let bad = [];
    for (const [id, name] of CONTROLS[area]) {
      const at = await page.evaluate((n) => {
        const { voyage, scene } = window.herdrWorld;
        const o = (voyage.scene() ?? scene).getObjectByName(n);
        if (!o) return null;
        const v = o.getWorldPosition(o.position.clone());
        return [v.x, v.y, v.z];
      }, name);
      if (!at) { bad.push(`${id}: no part ${name}`); continue; }
      let got = null;
      const spots = [home, ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => [at[0] + Math.sin(k * Math.PI / 4) * 1.0, home[1], at[2] + Math.cos(k * Math.PI / 4) * 1.0])];
      for (const sp of spots) {
        if (sp !== home) await stand(sp);
        await look(at);
        await wait(150);
        const p = await point(name);
        got = p && p.pointing;
        if (got === id) break;
      }
      if (got !== id) { bad.push(`${id}: pointing ${got}`); continue; }
      if (WORK.has(id)) { await press(id); await wait(900); if (id === 'hatch') { await press(id); await wait(3200); } if (id === 'lock-cycle') await wait(9000); }   // the hatch reopened, the cycle run and both hatches open again
      await closePanel(page);
    }
    await stand(home);
    await wait(300);
    await leg(`every control of the ${area} pointed at${bad.length ? ' (' + bad.join('; ') + ')' : ''}`, { ok: !bad.length }, area);
  };
  const ride = async (label, id, y, zone = null) => {
    await press(id);
    const r = await until(page, near(y), 30000);
    return leg(label, { ok: !r.timedOut }, zone);
  };
  console.log('board', JSON.stringify(await board(page, wait, 'heron')));
  // Boarding leaves the feet in the cage at the deck, the gate shut behind; walking up to it opens
  // it, and the owner walks out onto the deck to where the porch's view up the side is (PORCH.stand).
  await leg('aboard in the cage at the deck', { ok: (await rep(page)).where === 'room' }, 'lift');
  await face(page, [C.gate - 2.0, 1.7, 0], 0);
  await wait(900);
  await shot('heron-0-aboard');
  const out = await walkTo(page, [C.gate - 1.0, 0, 0], { label: 'first out', where: 'porch' });
  const onPorch = out.ok ? await walkTo(page, [PORCH.stand[0], 0, PORCH.stand[2]], { label: 'porch', tol: 0.3 }) : out;
  await leg('porch (the way in), out of the gate onto the deck', onPorch, 'porch');
  await face(page, [-FACE, SILL + 1.0, 0]);
  await wait(1500);
  await shot('heron-1-porch');
  await fps(page, 'Heron: porch, looking up the side at the hatch');
  await leg('into the cage through its gate', await walkTo(page, [CAGE.x0 + 0.5, 0, 0], { label: 'gate', where: 'room' }), 'lift');
  await leg('to the middle of the cage', await walkTo(page, [C.mid, 0, 0], { label: 'cage' }), 'lift');
  await sweep('lift');
  await ride('the lift up the side to the hatch', 'lift-up', DECKS.mid, 'lift');
  await face(page, [LAYOUT.hatch.x, DECKS.mid + 1.4, 0], 0);
  await wait(900);
  await shot('heron-2-top-of-ride');
  await leg('along the gangway through the crew hatch into the airlock', await route(page, [[-4.0, 0, 0], [-2.6, 0, 0], [-1.5, 0, 0]], { label: 'gangway' }), 'airlock');
  await sweep('airlock');
  await leg('through the inner hatch onto the mid deck', await route(page, [[-0.4, 0, 0], [0.2, 0, 0.35]], { label: 'inner' }), 'mid');
  await shot('heron-3-mid-deck');
  await sweep('mid');
  await fps(page, 'Heron: mid deck');
  await leg('to the ladder', await walkTo(page, [L.x, 0, L.head], { label: 'ladder' }), 'mid');
  await ride('down the ladder to the bay', 'ladder-mid-down', DECKS.bay, 'bay');
  await leg('round the bay', await route(page, [[0.25, 0, -0.1], [-0.6, 0, 0.6], [L.x, 0, L.head]], { label: 'bay' }), 'bay');
  await shot('heron-4-bay');
  await sweep('bay');
  await ride('up the ladder to the mid deck', 'ladder-bay-up', DECKS.mid, 'mid');
  await ride('up the ladder to the flight deck', 'ladder-mid-up', DECKS.flight, 'flight');
  await leg('to the front of the helm seat', await route(page, [[0.75, 0, 0.6]], { label: 'helm' }), 'flight');
  await sweep('flight');
  await fps(page, 'Heron: flight deck standing');
  await press('helm');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(900);
  await shot('heron-5-helm-seated');
  await fps(page, 'Heron: seated at the helm');
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(3500);
  await shot('heron-6-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with T, the burn, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('heron-7-orbit');
  await press('home');
  const docked = await until(page, (r) => r.phase === 'docked', 180000);
  await leg('home with the panel\'s home control, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(800);
  const stood = await rep(page);
  await leg('stood up', { ok: !stood.sitting });
  await leg('to the ladder', await route(page, [[0.95, 0, -0.3], [L.x, 0, L.head]], { label: 'to ladder', tol: 0.2 }), 'flight');   // standing up puts the owner on the ladder's side of the seat (plan.js HELM.stand)
  await ride('down the ladder to the mid deck', 'ladder-flight-down', DECKS.mid, 'mid');
  await leg('back through the airlock and the hatch to the cage', await route(page, [[0.2, 0, 0.35], [-0.4, 0, 0], [-1.5, 0, 0], [-2.6, 0, 0], [-4.0, 0, 0], [C.mid, 0, 0]], { label: 'out' }), 'lift');
  await ride('the lift down to the deck', 'lift-down', DECKS.cage, 'lift');
  await leg('out of the gate onto the deck', await walkTo(page, [C.gate - 1.0, 0, 0], { label: 'off', where: 'porch' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['lift', 'airlock', 'mid', 'bay', 'flight']);
};
