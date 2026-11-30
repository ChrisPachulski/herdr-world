// Getting out of ships and taking off again, as the owner meets it, on the three ships it went wrong
// on: the Tug, the Wasp and the Halo, each berthed in this page when no bridge berths one.
//
//   The Tug    Esc from the cab sets the owner down on the deck facing the Tug, F offered on it.
//   The Wasp   the sessions list brought up at the seat is put away once the owner is down on the
//              porch; the sill beside the ladder leads outboard to the wing walk; and out on the
//              deck, turned to the Wasp, F is offered on the Wasp and not on the ship behind it.
//   The Halo   sitting down again after standing up shuts the canopy and stows the ladder; and with
//              the canopy opened from the seat, take-off starts only once both are shut.
//
// It ends WALK PASSED or WALK FAILED with what failed.
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 SHOT_HUD=1 node run.mjs "" w-exits.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, closePanel } from './common.mjs';

const lane = (file) => import(pathToFileURL(path.join(process.env.LANE, file)).href);
const WASP = await lane('world/ships/wasp/plan.js');
const SHIPS = ['tug', 'wasp', 'halo'];

// A berth for each of `ships` that no bridge berths, in this page only (as walk-with-berth.mjs
// does for one): each on a free berth of this machine's bay, lent the sessions of a live space.
async function berthAll(page, ships) {
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local');
      if (!bay) return;
      const live = bay.workspaces.filter((w) => w.agents.length && !String(w.id).startsWith('local'));
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from) ?? live[0] ?? null;
      for (const ship of cfg.ships) {
        if (state.machines.some((m) => m.workspaces.some((w) => w.ship === ship))) continue;   // berthed already, here or elsewhere
        const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
        const partner = (s) => (bay.slot === 'hub' ? -1 : s < 4 ? s + 4 : s - 4);
        const free = [...Array(bay.berths).keys()].filter((s) => !used.has(s));
        const at = free.find((s) => !used.has(partner(s))) ?? free[0];
        if (at === undefined) continue;
        bay.workspaces.push({ id: `local${ship}`, label: `${ship} (this page)`, shells: 0, latest: lender?.latest ?? null, agents: (lender?.agents ?? []).map((a) => ({ ...a })), ship, slot: at, system: lender?.system ?? `${ship} trial`, custom: lender?.custom ?? null });
      }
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
  }, { ships, from: process.env.BERTH_FROM || '' });
}

// Where the owner stands on the deck and what the dot is on: the feet, the eye, whether the eye is
// inside `id`'s own box, the facing prompt, and whether the seat's card is up.
const deck = (page, id) => page.evaluate((ship) => {
  const { sorties, camera, walker, voyage } = window.herdrWorld;
  const own = sorties.list().find((s) => s.id === ship);
  const target = document.getElementById('target');
  const card = document.getElementById('cockpit');
  const fix = (v) => +v.toFixed(2);
  return {
    vmode: voyage.report().mode,
    feet: [walker.feet.x, walker.feet.y, walker.feet.z].map(fix),
    eye: camera.position.toArray().map(fix),
    inBox: !!own?.box?.containsPoint(camera.position),
    prompt: target && !target.hidden ? target.textContent.trim() : '',
    card: !!card && !card.hidden,
  };
}, id);
const cardUp = (page) => page.evaluate(() => { const card = document.getElementById('cockpit'); return !!card && !card.hidden && getComputedStyle(card).display !== 'none'; });
const nameOf = (page, id) => page.evaluate((ship) => window.herdrWorld.sorties.list().find((s) => s.id === ship)?.name ?? ship, id);
// Turn the owner on the deck to a point of `id`'s hull, [x, y, z] in the hull's own coordinates.
const turnTo = (page, id, at) => page.evaluate(([ship, local]) => {
  const { sorties, walker } = window.herdrWorld;
  const key = sorties.list().find((s) => s.id === ship)?.key;
  const craft = sorties.craft(key)?.craft;
  if (!craft) return false;
  const v = craft.localToWorld(craft.position.clone().set(...local));
  const p = walker.position;
  walker.face(Math.atan2(-(v.x - p.x), -(v.z - p.z)), Math.atan2(v.y - p.y, Math.hypot(v.x - p.x, v.z - p.z)));
  return true;
}, [id, at]);
const aboard = async (page, id, seated) => {
  await page.evaluate((ship) => window.herdrWorld.voyage.drop(ship), id);
  return until(page, (r) => r.ship === id && r.where === 'room' && (!seated || !!r.sitting), 60000);
};
const offShip = async (page) => {
  for (let i = 0; i < 4 && (await rep(page)).vmode !== 'base'; i += 1) {
    await closePanel(page);
    await key(page, 'Escape');
    await until(page, (r) => r.vmode === 'base' || r.mode === 'seated', 4000);
    await page.waitForTimeout(700);
  }
  return until(page, (r) => r.vmode === 'base', 8000);
};

export default async ({ page, wait, shot, press }) => {
  const bad = [];
  let checks = 0;
  const need = (ok, what) => {
    checks += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}`);
    if (!ok) bad.push(what);
  };
  await berthAll(page, SHIPS);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((ids) => ids.every((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked')), SHIPS, { timeout: 120000 });
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);

  // ---- the Tug: Esc from the cab ----
  const tug = await nameOf(page, 'tug');
  const inCab = await aboard(page, 'tug', false);
  console.log('TUG aboard', JSON.stringify({ where: inCab.where, zone: inCab.zone, feet: inCab.feet }));
  await wait(900);
  await key(page, 'Escape');
  await until(page, (r) => r.vmode === 'base', 8000);
  await wait(1200);
  const off = await deck(page, 'tug');
  console.log('TUG off', JSON.stringify(off));
  await shot('exits-1-tug-off');
  need(off.vmode === 'base' && off.prompt.toLowerCase().startsWith(tug.toLowerCase()), `Esc from the Tug's cab sets the owner down facing the Tug, F offered on it (prompt "${off.prompt}", inside its own box ${off.inBox})`);

  // ---- the Wasp: the card, the sill strip, and the ship faced on the deck ----
  const wasp = await nameOf(page, 'wasp');
  const { SILL, WALK_Y, LADDER, THRESHOLD } = WASP;
  const mid = (LADDER.z0 + LADDER.z1) / 2;         // the ladder's middle, fore and aft
  const sat = await aboard(page, 'wasp', true);
  await page.waitForFunction(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; }, null, { timeout: 5000 }).catch(() => {});
  await closePanel(page);
  console.log('WASP aboard', JSON.stringify({ sitting: sat.sitting, ajar: sat.ajar }));
  await press('wasp-screen');                       // the panel screen: the list of sessions, on the seat's card
  await wait(600);
  await closePanel(page);
  console.log('WASP list up at the seat', await cardUp(page));
  await key(page, 'Escape');
  const up = await until(page, (r) => !r.sitting && r.ajar === 1, 20000);
  console.log('WASP stood', JSON.stringify({ sitting: up.sitting, ajar: up.ajar, feet: up.feet, card: await cardUp(page) }));
  // Off the sill onto the wing walk by the part of the sill beside the ladder that was a wall: the
  // feet set down 0.14 m forward of the sill plate's aft edge (8 cm of it led through), then walked
  // with held keys outboard onto the head platform and down aft onto the strake.
  const beside = WASP.SILL_PLATE.z0 + 0.14;
  await page.evaluate(([at, facing]) => window.herdrWorld.voyage.goTo(at, facing), [[0.56, SILL, beside], -Math.PI / 2]);
  await wait(300);
  await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.pitch = -0.5; });
  await wait(300);
  await shot('exits-2-wasp-sill-aft');
  const strip = await route(page, [[0.90, SILL, beside], [0.92, WALK_Y, 0.02], [1.05, WALK_Y, -0.45]], { label: 'strip', tol: 0.1, timeout: 15000 });
  const onWalk = await rep(page);
  need(strip.ok && onWalk.where === 'room' && Math.abs(onWalk.feet[1] - WALK_Y) < 0.05, `0.14 m forward of the aft edge of the Wasp's sill, a step outboard leads on to the wing walk (${JSON.stringify(onWalk.feet)}, ${onWalk.where})`);
  // Back onto the sill if the walk left it, and down the ladder to the porch.
  if (onWalk.where === 'room') await route(page, [[0.92, WALK_Y, 0.02], [0.90, SILL, 0.24], [0.56, SILL, mid]], { label: 'back', tol: 0.1, timeout: 15000 });
  if ((await rep(page)).where === 'room') await walkTo(page, [LADDER.foot + 0.4, 0, mid], { label: 'down', where: 'porch', timeout: 20000 });
  await walkTo(page, [WASP.PORCH.stand[0], 0, WASP.PORCH.stand[2]], { label: 'porch', timeout: 20000 });
  await wait(400);
  const porch = await rep(page);
  const cardOnPorch = await cardUp(page);
  await shot('exits-3-wasp-porch');
  need(porch.where === 'porch' && !cardOnPorch, `the seat's card is put away on the Wasp's porch (where ${porch.where}, card up ${cardOnPorch})`);
  // Up again, and out with Esc from the sill, which is where getting out sets the owner down.
  await walkTo(page, [0.56, SILL, mid], { label: 'up', where: 'room', timeout: 20000 });
  await key(page, 'Escape');
  await until(page, (r) => r.vmode === 'base', 8000);
  await wait(1200);
  const out = await deck(page, 'wasp');
  console.log('WASP off', JSON.stringify(out));
  await turnTo(page, 'wasp', [0, 1.2, 0.68]);        // the pod's flank under the cockpit
  await wait(500);
  const faced = await deck(page, 'wasp');
  console.log('WASP turned to it', JSON.stringify(faced));
  await shot('exits-4-wasp-faced');
  need(faced.prompt.toLowerCase().startsWith(wasp.toLowerCase()), `out of the Wasp and turned to it, F is offered on the Wasp (prompt "${faced.prompt}", inside its own box ${faced.inBox})`);
  need(!faced.card, `no card is left up on the deck after the Wasp (${faced.card})`);

  // ---- the Halo: sitting again, and taking off ----
  const first = await aboard(page, 'halo', true);
  await page.waitForFunction(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; }, null, { timeout: 5000 }).catch(() => {});
  await closePanel(page);
  const shut = await until(page, (r) => r.ajar === 0, 20000);
  console.log('HALO first sit', JSON.stringify({ sitting: first.sitting, ajar: shut.ajar }));
  await key(page, 'Escape');
  const stood = await until(page, (r) => !r.sitting && r.ajar === 1, 30000);
  console.log('HALO stood', JSON.stringify({ sitting: stood.sitting, ajar: stood.ajar }));
  await shot('exits-5-halo-stood');
  await press('halo-seat');
  await until(page, (r) => !!r.sitting, 8000);
  await wait(400);
  await closePanel(page);
  const again = await until(page, (r) => r.ajar === 0, 15000);
  await shot('exits-6-halo-sat-again');
  need(!!again.sitting && again.ajar === 0, `sitting again at the Halo's helm shuts the canopy and stows the ladder (ajar ${again.ajar})`);
  // The canopy opened from the seat, then T: what the doors are doing on the first frame of the lift.
  if (again.ajar === 0) {
    await press('halo-canopy');
    await until(page, (r) => r.ajar === 1, 30000);
    await closePanel(page);
  }
  const before = await rep(page);
  await page.evaluate(() => {
    const drive = window.herdrWorld.voyage.drive();
    window.liftSeen = null;
    const watch = () => {
      if (drive.phase === 'lift') window.liftSeen = { ajar: drive.ajar, at: performance.now() };
      else requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  await key(page, 'KeyT');
  await page.waitForFunction(() => window.liftSeen !== null, null, { timeout: 40000, polling: 20 }).catch(() => {});
  const lift = await page.evaluate(() => window.liftSeen);
  await shot('exits-7-halo-lift');
  console.log('HALO take-off', JSON.stringify({ ajarAtT: before.ajar, lift }));
  need(before.ajar === 1 && !!lift && lift.ajar === 0, `the Halo's take-off starts with the canopy and the ladder shut (ajar ${before.ajar} when T was pressed, ${lift ? lift.ajar.toFixed(2) : 'no lift'} as the lift began)`);
  console.log(bad.length ? `WALK FAILED: ${bad.join('; ')}` : `WALK PASSED (${checks} checks)`);
};
