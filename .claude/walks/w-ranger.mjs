// The Ranger, walked with held keys from the stern hatch: boarded (the owner lands just inside it),
// the docking throat and its airlock lever, the crew cabin with TARS and both rear seats, the
// cockpit's power bank, comms selector and push-to-talk, both front seats, the docking switches on
// the tower pointed at from the aisle and from the helm seat, DETACH worked from the seat, the run
// to orbit, AUTO-DOCK home from the seat, then aft to the hatch lever, down the dry steps onto the
// deck, turned about and back in. The Ranger flown is berthed in this page only (ours()).
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-ranger.mjs <outdir>
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RIG = process.env.RANGER_RIG ?? (existsSync(path.join(HERE, 'common.mjs'))
  ? HERE
  : path.join(HERE, '..', '..', '..', 'rig'));
const rig = (name) => import(pathToFileURL(path.join(RIG, name)).href);
const { rep, walkTo, route, until, key, legs, board, face, aim, fps } = await rig('common.mjs');

// The panel over the view, shut with Escape while it is shown.
export const closePanel = async (page) => {
  for (let k = 0; k < 3; k += 1) {
    const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
    if (!open) break;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  await page.evaluate(() => document.activeElement?.blur?.());
};

// A Ranger the owner can fly from here, berthed in this page only on this machine's bay with the
// sessions of a live space (BERTH_FROM names one, else the first) lent to it. A berth of it elsewhere is set aside
// in this page: its space can be on a machine this bridge does not reach, and then DETACH has
// nowhere to fly. Nothing reaches the bridge or its keep, as with walk-with-berth.mjs.
export async function ours(page, ship = 'ranger', from = process.env.BERTH_FROM || null) {
  await page.addInitScript((cfg) => {
    const add = (state) => {
      const bay = state?.machines?.find((m) => m.id === state.host) ?? state?.machines?.find((m) => m.source === 'local');
      if (!bay) return;
      window.rangerBay = bay.id;
      for (const machine of state.machines) {
        for (const w of machine.workspaces) {
          if (w.ship !== cfg.ship || w.id === `local${cfg.ship}`) continue;
          w.ship = null;
          w.slot = null;
        }
      }
      if (bay.workspaces.some((w) => w.id === `local${cfg.ship}`)) return;
      const live = bay.workspaces.filter((w) => w.agents.length);
      const lender = live.find((w) => w.label === cfg.from || w.id === cfg.from || w.system === cfg.from) ?? live[0] ?? null;
      const used = new Set(bay.workspaces.filter((w) => w.ship && Number.isInteger(w.slot)).map((w) => w.slot));
      const partner = (s) => (bay.slot === 'hub' ? -1 : s < 4 ? s + 4 : s - 4);
      const free = [...Array(bay.berths).keys()].filter((s) => !used.has(s));
      const at = free.find((s) => !used.has(partner(s))) ?? free[0];
      if (at === undefined) return;
      bay.workspaces.push({
        id: `local${cfg.ship}`,
        label: `${cfg.ship} (this page)`,
        shells: 0,
        latest: lender?.latest ?? null,
        agents: (lender?.agents ?? []).map((a) => ({ ...a })),
        ship: cfg.ship,
        slot: at,
        system: lender?.system ?? `${cfg.ship} trial`,
        custom: lender?.custom ?? null,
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
  }, { ship, from });
}

// The Ranger docked on its berth in this page, ready to fly.
export async function docked(page, wait, ship = 'ranger') {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 20000 }).catch(() => {});
  const was = await page.evaluate((id) => window.herdrWorld?.sorties?.list().find((s) => s.id === id)?.key ?? null, ship);
  await ours(page, ship);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked' && (typeof s.machine === 'string' ? s.machine : s.machine?.id) === window.rangerBay), ship, { timeout: 120000 });
  await wait(1500);
  return `this page${was ? ` (set aside ${was})` : ''}`;
}

// Routes in the hull's own metres (the rooms' are the same), by the open lanes of each area.
export const TO_DOCK = [[0, 0, -8.6], [0, 0, -6.8], [0, 0, -5.6]];
export const TO_CABIN = [[0, 0, -4.2], [0, 0, -3.0]];
export const TO_COCKPIT = [[0, 0, -1.2], [0, 0, 0.4], [0, 0, 1.3]];
export const BACK = [[0, 0, 0.4], [0, 0, -1.2], [0, 0, -3.0], [0, 0, -4.4], [0, 0, -5.8], [0, 0, -7.4], [0, 0, -9.0]];

export default async ({ page, wait, shot, press, point, where }) => {
  const { leg, sum } = legs(page, 'ranger');
  const reach = async (id, part, { stand = true, must = true, normal = false, inspect = false } = {}) => {
    if (stand) {
      await aim(page, part);
      await wait(150);
    }
    await wait(250);
    const got = await point(part);
    let pointing = got?.pointing ?? null;
    if (pointing !== id && stand) pointing = await hunt(id);
    if (must) await leg(`pointed at ${id} (${pointing})`, { ok: pointing === id });
    else console.log(`  pointing at ${part}: ${pointing}`);
    if (inspect) return pointing === id;
    if (normal) {
      if (pointing !== id) return false;
      await key(page, 'KeyF');
      return true;
    }
    return press(id);
  };
  // A part's origin is not always where its face is: when the pointer is not on the control, it is
  // moved out from the middle of the view until it is, as the owner's hand finds a screen.
  const hunt = async (id) => {
    for (let ring = 1; ring <= 14; ring += 1) {
      const n = ring * 6;
      for (let a = 0; a < n; a += 1) {
        const th = (a / n) * Math.PI * 2;
        const px = 640 + Math.cos(th) * ring * 40;
        const py = 400 + Math.sin(th) * ring * 28;
        if (px < 0 || px > 1280 || py < 0 || py > 800) continue;
        await page.mouse.move(px, py);
        await wait(40);
        if ((await where()).pointing === id) return id;
      }
    }
    return (await where()).pointing;
  };
  const rise = async () => {
    await closePanel(page);
    await key(page, 'Escape');
    await wait(900);
    if ((await rep(page)).sitting) {
      await key(page, 'Escape');
      await wait(900);
    }
    return rep(page);
  };
  // Sit in a seat from its standing spot, look from it, stand up again.
  const sitIn = async (name, id, stand, area, snap = null, during = null) => {
    await leg(`to ${name}'s seat`, await walkTo(page, stand, { label: `${name} stand`, tol: 0.2 }), area);
    await reach(id, `ranger-seat-${name}`);
    await wait(1500);
    await leg(`sat in ${name}'s seat`, { ok: !!(await rep(page)).sitting });
    await closePanel(page);
    await wait(500);
    if (snap) await shot(snap);
    if (during) await during();
    return (async () => leg(`stood up from ${name}'s seat`, { ok: !(await rise()).sitting }))();
  };

  console.log('berth', await docked(page, wait));
  const boarded = await board(page, wait, 'ranger');
  console.log('board', JSON.stringify(boarded));
  await leg('boarded, standing inside the stern hatch', { ok: boarded.boarded === true && !boarded.timedOut }, 'airlock');
  await closePanel(page);
  await wait(600);
  await face(page, [0, 1.95, 3.13]);
  await leg('cockpit visible through the three airlock doorways', { ok: await page.evaluate(() =>
    window.herdrWorld.voyage.scene().getObjectByName('zone:cockpit')?.visible === true) });
  await shot('ranger-1-airlock');

  await leg('forward into the docking throat', await route(page, TO_DOCK, { label: 'dock', tol: 0.3 }), 'dock');
  await face(page, [0, 3.2, -5.6]);
  await wait(300);
  await shot('ranger-2-throat');
  await reach('ranger-airlock', 'ranger-airlock-lever');
  await wait(2000);
  await closePanel(page);

  await leg('on into the crew cabin', await route(page, TO_CABIN, { label: 'cabin', tol: 0.3 }), 'cabin');
  await shot('ranger-3-cabin');
  await reach('ranger-tars', 'ranger-tars');
  await wait(1500);
  await closePanel(page);
  await sitIn('romilly', 'ranger-seat-romilly', [-0.50, 0, -1.65], 'cabin');
  await sitIn('doyle', 'ranger-seat-doyle', [0.50, 0, -1.65], 'cabin');

  await leg('forward into the cockpit', await route(page, TO_COCKPIT, { label: 'cockpit', tol: 0.3 }), 'cockpit');
  await shot('ranger-4-cockpit');
  const standing = await rep(page);
  await leg('standing cockpit FPS position', { ok: standing.zone === 'cockpit' && !standing.sitting });
  if (standing.zone === 'cockpit' && !standing.sitting) await fps(page, 'Ranger: cockpit standing');
  await reach('ranger-power', 'ranger-power-bank');
  await wait(1500);
  await reach('ranger-power', 'ranger-power-bank');
  await wait(1500);
  await reach('ranger-comms', 'ranger-comms');
  await wait(500);
  await closePanel(page);

  await sitIn('brand', 'ranger-seat-brand', [-0.25, 0, 1.18], 'cockpit', 'ranger-5-brand-eye', async () => {
    // The push-to-talk key is on the co-pilot's side panel, under the seat's eye line: pointed at from the seat.
    const got = await point('ranger-ptt');
    const pointing = got?.pointing === 'ranger-ptt' ? 'ranger-ptt' : await hunt('ranger-ptt');
    await leg(`pointed at ranger-ptt from the co-pilot's seat (${pointing})`, { ok: pointing === 'ranger-ptt' });
    await press('ranger-ptt');
    await wait(600);
    await closePanel(page);
  });
  await leg('back to the middle', await walkTo(page, [0, 0, 1.3], { label: 'middle', tol: 0.25 }), 'cockpit');
  // Standing in the aisle, both docking switches on the tower's plate are within reach.
  await reach('ranger-detach', 'ranger-detach', { inspect: true });
  await reach('ranger-dock', 'ranger-autodock', { inspect: true });
  await reach('ranger-seat', 'ranger-seat-cooper', { stand: true });
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(600);
  await shot('ranger-6-helm-eye');
  if (seated.zone === 'cockpit' && seated.sitting) await fps(page, 'Ranger: Cooper seated');
  // From the helm seat, as the pilots work them in the film, both docking switches are in the
  // seat's own view on the tower's plate: pointed at where they are on screen, the head not turned
  // and the pointer not hunted about, and worked there with F.
  const fromSeat = async (id, part) => {
    const got = await point(part);
    const pointing = got?.pointing ?? null;
    await leg(`pointed at ${id} from the helm seat (${pointing})`, { ok: pointing === id && !!(await rep(page)).sitting });
    return pointing === id;
  };
  // In orbit the seat's card, the system's list, covers the right of the view and the tower with
  // it, so the owner in the seat takes the mouse (a click on the window) and turns the head until
  // AUTO-DOCK is in the middle of the view, as in play. Headless has no pointer lock: it is faked
  // here as in w-look.mjs.
  const glance = async (id, part) => {
    await page.evaluate(() => {
      if (window.fakeLock) return;
      window.fakeLock = true;
      let held = null;
      Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => held });
      Element.prototype.requestPointerLock = function () { held = this; document.dispatchEvent(new Event('pointerlockchange')); return Promise.resolve(); };
      Document.prototype.exitPointerLock = function () { held = null; document.dispatchEvent(new Event('pointerlockchange')); };
    });
    await page.mouse.click(200, 120);
    await wait(300);
    for (let k = 0; k < 6; k += 1) {
      const turn = await page.evaluate((n) => {
        const { voyage, scene, camera } = window.herdrWorld;
        const o = (voyage.scene() ?? scene).getObjectByName(n);
        if (!o) return null;
        const v = o.getWorldPosition(o.position.clone());
        camera.worldToLocal(v);
        return [Math.atan2(v.x, -v.z), Math.atan2(v.y, Math.hypot(v.x, v.z))];
      }, part);
      if (!turn || Math.hypot(...turn) < 0.01) break;
      await page.evaluate(([yaw, pitch]) => document.dispatchEvent(new MouseEvent('mousemove', { movementX: yaw / 0.0022, movementY: -pitch / 0.0022, bubbles: true })), turn);
      await wait(120);
    }
    const r = await rep(page);
    const captured = await page.evaluate(() => !!document.pointerLockElement);
    await leg(`glanced at ${id} from the helm seat, the mouse taken (${r.pointing})`, { ok: captured && r.pointing === id && !!r.sitting });
    return r.pointing === id;
  };
  await fromSeat('ranger-detach', 'ranger-detach');
  await fromSeat('ranger-dock', 'ranger-autodock');
  if (await fromSeat('ranger-detach', 'ranger-detach')) await key(page, 'KeyF');
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('lift-off with DETACH from the helm seat, the run up, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('ranger-7-orbit');
  if (await glance('ranger-dock', 'ranger-autodock')) await key(page, 'KeyF');
  await page.evaluate(() => document.exitPointerLock());
  const home = await until(page, (r) => r.phase === 'docked', 200000);
  await leg('home with AUTO-DOCK from the helm seat, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await leg('stood up from the helm', { ok: !(await rise()).sitting }, 'cockpit');
  await wait(600);

  await leg('aft through the cabin and the throat to the airlock', await route(page, BACK, { label: 'back', tol: 0.35 }), 'airlock');
  await face(page, [-0.72, 1.6, -10.13]);
  await wait(3500);                                  // the hatch opens by itself as the owner nears it; let it settle, then work the lever
  const before = (await rep(page)).ajar;
  await reach('ranger-hatch', 'ranger-hatch-lever');
  const swung = await until(page, (r) => Math.abs(r.ajar - before) >= 0.97, 9000);
  await leg(`hatch lever works the stern hatch (${before} to ${swung.ajar})`, { ok: !swung.timedOut });
  if (swung.ajar < 0.97) {
    await reach('ranger-hatch', 'ranger-hatch-lever', { must: false });
    await until(page, (r) => r.ajar >= 0.97, 9000);
  }
  await shot('ranger-8-stern-open');
  // Down the dry steps onto the hangar deck, every waypoint walked to (being on the porch is not
  // enough: the top step is on it already), then turned about to face the open stern and back in.
  const down = await route(page, [[0, 0, -10.9], [0, 0, -11.5], [0, 0, -12.6]], { label: 'steps', tol: 0.3 });
  const deck = await rep(page);
  console.log('deck', JSON.stringify(deck));
  await leg(`down the dry steps onto the deck (${deck.feet?.map((v) => v.toFixed(2))})`, { ok: down.ok && deck.where === 'porch' && deck.feet?.[2] <= -12.3 && deck.feet?.[1] <= 0.02 }, 'porch');
  await face(page, [0, 1.6, -10.6]);
  await wait(500);
  const facing = await page.evaluate(() => {
    const f = window.herdrWorld.voyage.drive().feet;
    const [dx, dz] = [0 - f.x, -10.6 - f.z];
    return (-Math.sin(f.yaw) * dx - Math.cos(f.yaw) * dz) / Math.hypot(dx, dz);
  });
  await leg(`turned about on the deck to face the open stern (${facing.toFixed(2)})`, { ok: facing > 0.95 && (await rep(page)).where === 'porch' });
  await shot('ranger-9-outside');
  await leg('back up the steps and in through the hatch', await route(page, [[0, 0, -12.0], [0, 0, -11.2], [0, 0, -10.5], [0, 0, -9.6]], { label: 'in', tol: 0.3 }), 'airlock');
  const back = await rep(page);
  await leg(`reboarded, standing in the airlock (${back.zone})`, { ok: back.where === 'room' && back.zone === 'airlock' });
  console.log('final', JSON.stringify(await rep(page)));
  sum(['airlock', 'dock', 'cabin', 'cockpit']);
};
