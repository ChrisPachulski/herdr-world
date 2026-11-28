// The Ranger, walked with held keys from the stern hatch: boarded (the owner lands just inside it),
// the docking throat and its airlock lever, the crew cabin with TARS and both rear seats, the
// cockpit's power bank, comms selector and push-to-talk, both front seats, DETACH, the run to orbit,
// AUTO-DOCK home, then aft to the hatch lever, out over the dry steps and back in. If no bridge
// berths a Ranger, one is berthed in this page only (walk-with-berth.mjs) before boarding.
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
const { berth } = await rig('walk-with-berth.mjs');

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

// A ship docked on some berth: the bridge's, or one berthed in this page only.
export async function docked(page, wait, ship = 'ranger') {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 20000 }).catch(() => {});
  await wait(1500);
  const has = () => page.evaluate((id) => window.herdrWorld.sorties.list().some((s) => s.id === id && s.state === 'docked'), ship);
  if (await has()) return 'bridge';
  await berth(page, ship);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), ship, { timeout: 120000 });
  return 'this page';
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
  await reach('ranger-seat', 'ranger-seat-cooper', { stand: true });
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await wait(600);
  await shot('ranger-6-helm-eye');
  if (seated.zone === 'cockpit' && seated.sitting) await fps(page, 'Ranger: Cooper seated');
  await reach('ranger-dock', 'ranger-autodock', { stand: false, inspect: true, must: false });   // from the helm seat: logged, the owner stands to work it
  await leg('stood up from the helm', { ok: !(await rise()).sitting });
  await leg('to the docking switches', await walkTo(page, [0, 0, 1.3], { label: 'switches', tol: 0.25 }), 'cockpit');
  await reach('ranger-detach', 'ranger-detach', { inspect: true });
  await reach('ranger-seat', 'ranger-seat-cooper');
  await wait(1400);
  await closePanel(page);
  await leg('stood up from the helm for DETACH', { ok: !(await rise()).sitting }, 'cockpit');
  await reach('ranger-detach', 'ranger-detach', { normal: true });
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 20000);
  console.log('take off', lift.phase);
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('lift-off with DETACH, the run up, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('ranger-7-orbit');
  await leg('stood in the cockpit aisle for AUTO-DOCK', { ok: !(await rise()).sitting }, 'cockpit');
  await reach('ranger-dock', 'ranger-autodock', { normal: true });
  const home = await until(page, (r) => r.phase === 'docked', 200000);
  await leg('home with AUTO-DOCK, docked', { ok: home.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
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
  await leg('out over the dry steps', await route(page, [[0, 0, -10.9], [0, 0, -11.5], [0, 0, -12.6]], { label: 'steps', tol: 0.3, where: 'porch' }), 'porch');
  await face(page, [0, 1.6, -10.6]);
  await wait(500);
  await shot('ranger-9-outside');
  await leg('back in through the hatch', await route(page, [[0, 0, -11.2], [0, 0, -10.5], [0, 0, -9.6]], { label: 'in', tol: 0.3 }), 'airlock');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['airlock', 'dock', 'cabin', 'cockpit']);
};
