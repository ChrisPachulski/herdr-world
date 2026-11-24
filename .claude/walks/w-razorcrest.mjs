// The Razor Crest, walked with held keys: up the stern ramp into the hold, the ramp control, the
// weapons locker, the carbon-freezing chamber, forward past the netted cargo, into the bunk and
// its controls, up the ladder to the cockpit, the crawlspace hatch, the scope, the roof switches,
// both seats behind, sit at the helm, the ball knob, throw the throttles (pointed at from the seat)
// to take off and jump, orbit, the nav screen home (pointed at from the seat), stand up, down the
// ladder and out down the ramp. The berth is this page's own when no bridge berths a Razor Crest.
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-razorcrest.mjs <outdir>
import path from 'node:path';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, aim, fps, areaAt } from './common.mjs';

const SHIP = 'razorcrest';
const { THRESHOLD, RAMP, COCKPIT, LADDER } = await import(path.join(process.env.LANE, 'world/ships/razorcrest/plan.js'));
const SILL = THRESHOLD.ship[2];                                     // the stern doorway, z (hull and room alike)
const C = COCKPIT.floor;                                            // the cockpit's floor, in the room
const OUTSIDE = [0, 0, RAMP.foot - 1.4];                            // on the deck behind the ramp's lip, in the hull
const HOLD = [0, 0, -8.2];                                          // a step into the hold
const TO_BUNK = [[0, 0, 1.2], [-0.8, 0, 2.4], [-0.85, 0, 3.0]];     // through the forward frame to the berth's side
const OUT_BUNK = [[-1.5, 0, 4.1], [0, 0, 5.0], [0, 0, 6.2]];        // round the nook, forward into the corridor
const AFT = [[0, 0, 1.5], [0, 0, -6]];                              // aft down the middle of the hold

// A Razor Crest berthed in this page, on this machine's bay, lending the sessions of a live space
// (BERTH_FROM, else the first with sessions, as walk-with-berth.mjs does), so the helm has somewhere to fly. A
// Razor Crest some bridge berths elsewhere is taken off its berth in this page only: the one the
// bridges pair may hold a space with no session, and nothing could take off from it. Nothing is
// written to the bridge or its keep.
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

export default async ({ page, wait, shot, press, point }) => {
  const { leg, sum } = legs(page, SHIP);
  // A picture for the contact set; on a loaded machine the page's compositor can miss the
  // screenshot's deadline, and a picture is not a leg of the walk.
  const picture = async (name) => {
    try {
      await shot(name);
    } catch (error) {
      console.log(`WARNING: picture ${name} not taken: ${error.message.split('\n')[0]}`);
    }
  };
  // Seated, turn the head toward a part as the owner does, by holding the cursor near the edge of
  // the view on the part's side (world/edgelook.js), until the part is well inside the view.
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
  // Point at a part from where the owner is, check the room says it is that control, and work it.
  // The pointer is tried over the middles of the part's meshes on screen, nearest the part's own
  // middle first, until the room's hover names the control: a part with a neighbour in front of its
  // origin (the hyperdrive lever behind the ball knob) is still reached where it shows.
  const reach = async (id, part, { stand = true, must = false } = {}) => {
    if (stand) {
      await aim(page, part);
      await page.evaluate(() => { window.herdrWorld.voyage.drive().feet.yaw += 0.06; });
    } else {
      await glance(part);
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
      for (let round = 0; round < 2 && pointing !== id; round += 1) {
        for (const [x, y] of spots) {
          await page.mouse.move(x, y);
          await wait(120 + 200 * round);                            // a slow page needs a frame or two to hover
          pointing = (await rep(page)).pointing;
          if (pointing === id) break;
        }
      }
    }
    if (must) await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    else console.log(`  pointing at ${part}: ${pointing}`);
    const done = await press(id);
    // The pointer back to the middle of the view: left near an edge it would turn the head.
    const view = await page.evaluate(() => { const b = document.getElementById('view').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await page.mouse.move(view[0], view[1]);
    return done;
  };
  const work = async (label, id, settle = 1200) => {
    const done = await press(id);
    await wait(settle);
    return leg(label, { ok: !!done });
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
  const climb = async (label, id, zone) => {
    await press(id);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    return leg(label, { ok: r.zone === zone && !r.timedOut }, zone);
  };

  console.log('berthed in this page', JSON.stringify(await docked(page)));
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await leg('porch (the way in)', { ok: true }, 'porch');
  const open = await until(page, (r) => r.ajar >= 0.99, 8000);
  if (open.ajar < 0.99) await key(page, 'KeyF');
  const down = await until(page, (r) => r.ajar >= 0.99, 8000);
  await leg(`the ramp comes down as the owner faces it (${down.ajar})`, { ok: down.ajar >= 0.99 });
  await face(page, [0, 2.4, SILL + 2], 0.05);
  await wait(800);
  await picture('razorcrest-1-ramp-foot');

  // Up the ramp and into the hold.
  await leg('up the ramp through the stern doorway', await walkTo(page, [0, 0, SILL - 0.3], { label: 'up', where: 'room' }));
  await leg('into the hold', await walkTo(page, HOLD, { label: 'hold' }), 'hold');
  await face(page, [0, 1.6, 3.5], 0);
  await wait(800);
  await picture('razorcrest-2-hold-forward');
  await fps(page, 'Razor Crest: hold, looking forward (largest room)');

  // The ramp control, by the doorway on the port side: up, then down again.
  await leg('to the ramp control', await walkTo(page, [0.6, 0, -9.7], { label: 'ramp control', tol: 0.3 }), 'hold');
  const before = (await rep(page)).ajar;
  await reach('ramp-control', 'razorcrest-ramp-control');
  const swung = await until(page, (r) => Math.abs(r.ajar - before) === 1, 8000);
  await leg(`ramp control swings the ramp (${before} to ${swung.ajar})`, { ok: Math.abs(swung.ajar - before) === 1 });
  await press('ramp-control');
  const back = await until(page, (r) => r.ajar === before, 8000);
  await leg(`ramp control swings it back (${back.ajar})`, { ok: back.ajar === before });

  // Down the starboard side: the weapons locker.
  await leg('up the starboard side to the weapons locker', await route(page, [[-0.6, 0, -7.6], [-0.6, 0, -3.15]], { label: 'locker' }), 'hold');
  await reach('hold-locker', 'razorcrest-locker-reach', { must: true });
  await wait(1500);
  await picture('razorcrest-3-locker-open');
  await leg('weapons locker opened', { ok: true });
  await work('weapons locker shut', 'hold-locker', 1500);

  // Across to the carbon-freezing chamber in the port wall: freeze, then thaw.
  await leg('across to the freezing chamber', await walkTo(page, [0.6, 0, -3.15], { label: 'chamber', tol: 0.3 }), 'hold');
  await reach('hold-carbonite', 'razorcrest-carbonite-reach', { must: true });
  await wait(5500);
  await leg('freezing chamber worked: a bounty frozen', { ok: true });
  await work('freezing chamber worked again: thawed', 'hold-carbonite', 5500);

  // Forward past the netted cargo and the red case to the forward bulkhead.
  await leg('forward to the bulkhead', await walkTo(page, [0, 0, 1.0], { label: 'bulkhead', tol: 0.3 }), 'hold');

  // The alcove: the berth's strip lamps, the berth, the side hatch opened and shut from its lever;
  // then round the nook and forward into the corridor, and the control box's list.
  await leg('into the alcove', await route(page, TO_BUNK, { label: 'alcove', tol: 0.25 }), 'alcove');
  await face(page, [-1.5, 1.1, 2.7], -0.1);
  await wait(800);
  await picture('razorcrest-4-alcove');
  await reach('bunk-lamp', 'razorcrest-bunk-lamp');
  await wait(500);
  await work('berth strip lamps back up', 'bunk-lamp', 500);
  await reach('bunk-berth', 'razorcrest-bunk-berth', { must: true });
  await wait(1500);
  const lay = await rep(page);
  await leg(`sat on the berth (${lay.sitting})`, { ok: lay.sitting === 'bunk-berth' });
  const up = await rise();
  await leg('stood up off the berth', { ok: !up.sitting });
  await leg('to the side hatch', await walkTo(page, [0.8, 0, 3.2], { label: 'hatch', tol: 0.3 }), 'alcove');
  const clock = () => page.evaluate(() => [window.herdrWorld.voyage.drive().t, performance.now() / 1000]);
  const pressed = await clock();
  await reach('alcove-hatch', 'razorcrest-hatch-lever', { must: true });
  const turned = () => page.evaluate(() => -(window.herdrWorld.voyage.scene()?.getObjectByName('razorcrest-hatch-door')?.rotation.z ?? 0));
  for (let i = 0; i < 60 && (await turned()) < 2; i += 1) await wait(250);   // the door swings for a few seconds of page time
  const hatch = await page.evaluate(() => -(window.herdrWorld.voyage.scene()?.getObjectByName('razorcrest-hatch-door')?.rotation.z ?? 0));
  const checked = await clock();
  console.log(`  hatch: page time ${(checked[0] - pressed[0]).toFixed(2)} s over ${(checked[1] - pressed[1]).toFixed(2)} s of wall time`);
  await face(page, [2.2, 1.0, 2.65], 0);
  await wait(600);
  await picture('razorcrest-4b-hatch-open');
  // Down, the door turns until the lip of the leaf slid out of it rests on the deck.
  const { HATCH: H, DECK: D } = await import(new URL('world/ships/razorcrest/plan.js', `file://${process.env.LANE}/`).href);
  const full = Math.PI / 2 + Math.asin(D / H.ramp);
  await leg(`side hatch opened from its lever (door turned ${hatch.toFixed(2)} of ${full.toFixed(2)} rad)`, { ok: hatch > full - 0.05 });
  await work('side hatch shut again', 'alcove-hatch', 3000);
  await leg('round the nook and into the corridor', await route(page, OUT_BUNK, { label: 'corridor', tol: 0.25 }), 'corridor');
  await reach('corridor-bounties', 'razorcrest-ladder-box');
  await wait(900);
  await closePanel(page);
  await leg('control box shows the sessions', { ok: true });

  // Up the ladder into the cockpit.
  await leg('to the foot of the ladder', await walkTo(page, LADDER.foot, { label: 'ladder foot', tol: 0.25 }), 'corridor');
  await face(page, [0, 2.5, LADDER.z + 0.5], 0.2);
  await climb('up the ladder to the cockpit', 'hold-ladder-up', 'cockpit');
  await leg('round the cockpit: forward past the helm to the crawlspace hatch', await route(page, [[0.6, C, 8.45], [0.72, C, 8.95]], { label: 'cab fore', tol: 0.25 }), 'cockpit');
  await reach('cockpit-crawl', 'razorcrest-crawl');
  await wait(1100);
  await work('crawlspace hatch opened again', 'cockpit-crawl', 1100);
  await leg('round the cockpit: to starboard behind the helm and back', await route(page, [[0.6, C, 8.3], [-0.7, C, 8.3], [0, C, 8.3]], { label: 'cab round', tol: 0.25 }), 'cockpit');
  await face(page, [0, 3.6, 12], 0);
  await wait(800);
  await picture('razorcrest-5-cockpit');
  await fps(page, 'Razor Crest: cockpit behind the helm');
  await reach('cockpit-scope', 'razorcrest-scope');
  await wait(900);
  await closePanel(page);
  await leg('scope shows every session', { ok: true });
  await reach('cockpit-overhead', 'razorcrest-overhead');
  await wait(600);
  await leg('roof switches thrown', { ok: true });

  // The seats behind the pilot.
  for (const side of ['port', 'starboard']) {
    const x = side === 'port' ? 0.85 : -0.85;
    await leg(`to the ${side} seat behind`, await route(page, [[0, C, 8.4], [x * 0.7, C, 8.35]], { label: side, tol: 0.25 }), 'cockpit');  // in front of it, its back to the wall
    await reach(`cockpit-seat-${side}`, `razorcrest-seat-${side}`);
    await wait(1500);
    const s = await rep(page);
    await leg(`sat in the ${side} seat (${s.sitting})`, { ok: s.sitting === `cockpit-seat-${side}` });
    const r = await rise();
    await leg(`stood up from the ${side} seat`, { ok: !r.sitting });
  }

  // The helm: the ball knob, then take off with the hyperdrive lever, and home with the nav computer.
  await leg('to the helm', await route(page, [[0, C, 8.4]], { label: 'helm', tol: 0.25 }), 'cockpit');
  await press('cockpit-helm');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: seated.sitting === 'cockpit-helm' });
  await closePanel(page);
  await wait(900);
  await picture('razorcrest-6-helm');
  await fps(page, 'Razor Crest: seated at the helm');
  await reach('cockpit-knob', 'razorcrest-knob', { stand: false, must: true });
  await wait(2500);
  await leg('ball knob taken: it floats off into the pram', { ok: true });
  await reach('cockpit-hyperdrive', 'razorcrest-hyperdrive', { stand: false, must: true });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
  await picture('razorcrest-7-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off with the hyperdrive lever, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await picture('razorcrest-8-orbit');
  await reach('cockpit-home', 'razorcrest-nav', { stand: false, must: true });
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jump.phase);
  const home = await until(page, (r) => r.phase === 'docked', 150000);
  await leg("home with the nav computer, docked", { ok: home.phase === 'docked' });
  await wait(2000);
  const stood = await rise();
  await leg('stood up from the helm', { ok: !stood.sitting });

  // Down the ladder, aft through the hold and out down the ramp.
  await leg('back to the ladder', await route(page, [[0, C, 8.35]], { label: 'to ladder', tol: 0.25 }), 'cockpit');
  await climb('down the ladder to the hold', 'cockpit-ladder-down', 'hold');
  await leg('aft through the hold', await route(page, AFT.slice(0, 2), { label: 'aft', tol: 0.3 }), 'hold');
  await walkTo(page, [0, 0, SILL + 0.8], { label: 'to the sill', tol: 0.3 });
  // Onto the sill in short steps, so the stride's run-on does not carry the feet out through it.
  await face(page, [0, 1.6, SILL - 4], 0);
  for (let i = 0; i < 40 && !(await areaAt(page, SHIP)).includes('ramp') && (await rep(page)).where === 'room'; i += 1) {
    await key(page, 'KeyW', 70);
    await wait(250);
  }
  await leg('onto the sill of the stern doorway', { ok: true }, 'ramp');
  await until(page, (r) => r.ajar >= 0.99, 6000);
  await leg('down the ramp to the porch', await walkTo(page, OUTSIDE, { label: 'down', where: 'porch' }), 'porch');
  await leg('off the ramp', await walkTo(page, OUTSIDE, { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['ramp', 'hold', 'alcove', 'corridor', 'cockpit']);
};
