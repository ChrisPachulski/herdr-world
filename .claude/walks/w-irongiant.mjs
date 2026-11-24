// The Iron Giant as he boards now, walked with held keys: berthed in this page if no bridge berths
// him, the glide to the porch off his fingertips, where he kneels and lays his right hand open on
// the deck; up his fingers into the palm and standing still there, so his fingers close round the
// owner (the beam, which moves them nowhere); round the palm; his fingertips pointed at to step
// down, and back up into the palm; his thumb pointed at, the carry up to his shoulder; round the
// shoulder; the hand-hold pointed at to sit (the helm); from the seat the S on his chest and the
// scrap heap pointed at and clicked; his face pointed at to fly, the burn, orbit; his ear pointed
// at to fly home; up again, his resting hand pointed at to be set down in the palm, standing still
// there to step down, and back down his fingers and out to the deck. Every control is pointed at
// from where the owner stands or sits and clicked, as the owner works it (F in his palm would
// beam the owner out, the palm being the pad).
//
//   PORT=<port> UNCAP=1 node run.mjs "" w-irongiant.mjs <outdir>
//
// If no bridge berths the Iron Giant, one is berthed in this page only (walk-with-berth.mjs) first.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, legs, fps, board, closePanel, face } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'irongiant';
const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/irongiant/plan.js')).href);
const { PAD, TIP, SPOT, PORCH, HEEL_Z, KNUCKLE_Z } = P;
const at = (x, z, y = 0) => [x, y, z];

// Make sure the Giant stands on a berth this page can see: the bridge's, or one of the page's own.
export async function docked(page) {
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const has = () => page.evaluate((id) => window.herdrWorld.sorties.list().find((s) => s.id === id && s.state === 'docked')?.key ?? null, SHIP);
  let k = await has();
  if (!k) {
    await berth(page, SHIP);
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
    console.log('berthed the Iron Giant in this page');
    await page.waitForTimeout(1500);
    k = await has();
  }
  return k;
}

export default async ({ page, wait, shot, evalIn }) => {
  console.log('ship key', await docked(page));
  const { leg, sum } = legs(page, SHIP);
  const worked = new Set();
  // Where a part is, in the world and on screen: the middle of the box round its meshes (a part
  // may be a group whose own origin lies elsewhere, as his fingertips are), and its bearing from
  // the view's middle, across and up.
  const spotOf = (part) => evalIn((n) => {
    const { voyage, scene, camera } = window.herdrWorld;
    const o = (voyage.scene() ?? scene).getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    const box = new o.position.constructor();
    let count = 0;
    const sum = o.position.clone().set(0, 0, 0);
    o.traverse((c) => {
      if (!c.isMesh) return;
      if (!c.geometry.boundingBox) c.geometry.computeBoundingBox();
      c.geometry.boundingBox.getCenter(box).applyMatrix4(c.matrixWorld);
      sum.add(box);
      count += 1;
    });
    const v = count ? sum.divideScalar(count) : o.getWorldPosition(sum);
    const at = v.toArray();
    const cam = v.clone().applyMatrix4(camera.matrixWorldInverse);
    const bearing = [Math.atan2(cam.x, -cam.z), Math.atan2(cam.y, Math.hypot(cam.x, cam.z))];
    v.project(camera);
    const view = document.getElementById('view').getBoundingClientRect();
    const screen = v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 ? null : [view.left + ((v.x + 1) / 2) * view.width, view.top + ((1 - v.y) / 2) * view.height];
    return { at, bearing, screen };
  }, part);
  // Turn to a part. On foot the head turns as the mouse would turn it; seated, only as the owner
  // turns it there: the cursor held at an edge of the view (edgelook.js) until the part is near
  // the middle, then let go in the middle.
  const turnTo = async (part, seated) => {
    if (!seated) {
      const spot = await spotOf(part);
      if (!spot) return false;
      await face(page, spot.at);
      await wait(350);
      return true;
    }
    // Turned until the part is near the middle, as an owner centres what they look at: the helm
    // panel covers the left of the view, so a part left loosely off-centre can sit under it (the
    // S did, in walk8). Across first, then up or down. Far off, the cursor goes to the edge; near,
    // only just past where the turn starts (edgelook.js EDGE 0.78), so it turns slowly; a slow
    // turn to the left is made above the panel, since over it the head does not turn.
    for (let i = 0; i < 200; i++) {
      const spot = await spotOf(part);
      if (!spot) return false;
      const [h, u] = spot.bearing;
      const far = (b) => Math.abs(b) > 0.3;
      if (Math.abs(h) >= 0.06) await page.mouse.move(h > 0 ? (far(h) ? 1276 : 1180) : (far(h) ? 4 : 100), h < 0 && !far(h) ? 150 : 400);
      else if (Math.abs(u) >= 0.08) await page.mouse.move(640, u > 0 ? (far(u) ? 4 : 62) : (far(u) ? 796 : 738));
      else break;
      await wait(100);
    }
    await page.mouse.move(640, 400);
    await wait(350);
    return true;
  };
  // Point at a part from where the owner stands or sits and work it: the head turned toward it,
  // then the pointer onto it where it is drawn. The hover must name the control; a click works it,
  // and the cabin's drive.kick shows it took.
  const pointAndWork = async (part, id) => {
    await turnTo(part, !!(await rep(page)).sitting);
    const spot = await spotOf(part);
    if (spot?.screen) {
      await page.mouse.move(spot.screen[0], spot.screen[1]);
      await wait(200);
    }
    const pointing = (await rep(page)).pointing;
    let took = false;
    if (pointing === id) {
      await page.mouse.down();
      await page.mouse.up();
      await wait(150);
      took = await evalIn(() => window.herdrWorld.voyage.drive().kick < 0.6);
      if (took) worked.add(id);
    }
    console.log(`  point ${part}: pointing ${JSON.stringify(pointing)} at ${JSON.stringify(spot?.screen?.map((v) => Math.round(v)) ?? null)}, ${took ? 'worked' : 'NOT WORKED'}`);
    return pointing === id && took;
  };

  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await closePanel(page);
  await leg('porch (on the deck off his fingertips)', { ok: true }, 'porch');
  await leg('up to his fingertips (he kneels)', await walkTo(page, at(PAD[0], TIP.z + 1.0), { label: 'tips' }), 'porch');
  await wait(3200);
  await face(page, [0.6, 7.0, 3.0], 0.15);
  await wait(500);
  await shot('ig-1-kneel');
  await fps(page, 'Iron Giant: the porch, kneeling, his hand on the deck');

  // Up his fingers into the palm, and stand still for his fingers to close.
  await leg('up his fingers into his palm', await route(page, [at(PAD[0], TIP.z - 0.3), at(PAD[0], KNUCKLE_Z + 0.2), at(PAD[0], PAD[2])], { label: 'fingers', tol: 0.25 }), 'hand');
  const held = await until(page, (r) => r.where === 'room' && !r.beaming, 12000);
  if (held.where !== 'room') {
    console.log('  not taken in by standing still; F');
    await key(page, 'KeyF');
  }
  const inHand = await until(page, (r) => r.where === 'room', 12000);
  await leg('his fingers close round the owner (the beam)', { ok: inHand.where === 'room' }, 'hand');
  await wait(1200);
  // Round the palm, ending off the pad in its middle: stepping back onto it and standing still
  // would beam the owner out again, as would F anywhere on it, so the controls here are clicked.
  await leg('round the palm', await route(page, [at(PAD[0] - 0.45, KNUCKLE_Z - 0.2), at(PAD[0] + 0.45, KNUCKLE_Z - 0.2), at(PAD[0] + 0.45, HEEL_Z + 0.15), at(PAD[0] - 0.45, HEEL_Z + 0.15), at(PAD[0] - 0.45, KNUCKLE_Z - 0.2)], { label: 'palm', tol: 0.18 }), 'hand');
  await face(page, [0, 12, 0], 0.4);
  await wait(500);
  await shot('ig-2-palm');

  // His fingertips: step down onto the deck (the beam back out), then up into the palm again and
  // stand still, and his fingers close round the owner once more.
  // The control works only on the pad, and the pad is armed now the owner has stepped off it, so
  // it is clicked the moment the feet are back on it, before standing still there beams them out.
  await walkTo(page, at(PAD[0], PAD[2] + 0.3), { label: 'onto the pad', tol: 0.15 });
  const off = await pointAndWork('ig-tips', 'ig-step-off');
  const out = await until(page, (r) => r.where === 'porch' && !r.beaming, 12000);
  await leg('his fingertips pointed at, stepped down (the beam back)', { ok: off && out.where === 'porch' }, 'porch');
  await leg('down his fingers to the deck', await route(page, [at(PAD[0], KNUCKLE_Z + 0.3), at(PAD[0], TIP.z + 1.0)], { label: 'off', tol: 0.3 }), 'porch');
  await leg('up his fingers into his palm again', await route(page, [at(PAD[0], TIP.z - 0.3), at(PAD[0], KNUCKLE_Z + 0.2), at(PAD[0], PAD[2])], { label: 'fingers 2', tol: 0.25 }), 'hand');
  const again = await until(page, (r) => r.where === 'room' && !r.beaming, 12000);
  await leg('his fingers close round the owner again', { ok: again.where === 'room' }, 'hand');
  await wait(1200);
  // Off the pad before the lift: a beam started by standing still there is not stopped by the
  // carry, and the two together leave the owner on his shoulder with the hangar drawn as the porch.
  await leg('off the pad, by his thumb', await walkTo(page, at(PAD[0] - 0.45, KNUCKLE_Z - 0.2), { label: 'off pad', tol: 0.18 }), 'hand');

  // The thumb: hold on, and the carry up beside his head to the shoulder.
  const lifted = await pointAndWork('ig-thumb', 'ig-lift');
  const up = await until(page, (r) => r.zone === 'shoulder' && !r.going, 20000);
  await leg('his thumb pointed at, the carry up to his shoulder', { ok: lifted && up.zone === 'shoulder' && !up.timedOut }, 'shoulder');
  await wait(2200);
  await leg('round the shoulder', await route(page, [at(SPOT[0] + 0.3, 0.3), at(SPOT[0] - 0.25, 0.3), at(SPOT[0] - 0.25, -0.3), at(SPOT[0] + 0.3, -0.3), at(SPOT[0], SPOT[2])], { label: 'shoulder', tol: 0.15 }), 'shoulder');

  // Sit on the shoulder, by the hand-hold: the helm.
  const sat = await pointAndWork('ig-hold', 'ig-shoulder');
  const seated = await until(page, (r) => r.sitting === 'ig-shoulder', 8000);
  await closePanel(page);
  await leg(`sat on his shoulder (${seated.sitting})`, { ok: sat && seated.sitting === 'ig-shoulder' }, 'shoulder');
  await wait(1200);
  await page.mouse.move(640, 400);
  await wait(400);
  await shot('ig-3-seat');
  await fps(page, 'Iron Giant: seated on his shoulder');

  // From the seat: the S, then the heap.
  await leg('from the seat: the S on his chest (pointed at, clicked)', { ok: await pointAndWork('ig-s', 'ig-chest') });
  await wait(5000);
  await shot('ig-4-chest');
  await leg('from the seat: the scrap heap (pointed at, clicked)', { ok: await pointAndWork('ig-heap', 'ig-scrap') });
  await wait(3600);
  await shot('ig-5-eating');
  await wait(3400);

  // Fly: his face, from the seat.
  await closePanel(page);
  const asked = await pointAndWork('ig-face', 'ig-fly');
  await wait(600);
  await closePanel(page);
  let lift = await until(page, (r) => r.phase === 'lift', 8000);
  if (lift.phase !== 'lift') {
    console.log('  no lift from the face; T');
    await key(page, 'KeyT');
    lift = await until(page, (r) => r.phase === 'lift', 20000);
  }
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
  await shot('ig-6-burn');
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('his face pointed at: the take-off, the burn, orbit', { ok: asked && orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await page.mouse.move(640, 400);
  await shot('ig-7-orbit');

  // Home: his ear, from the seat.
  const homeAsked = await pointAndWork('ig-ear', 'ig-home');
  await wait(600);
  await closePanel(page);
  const home = await until(page, (r) => r.phase === 'jump' || r.phase === 'lift', 60000);
  console.log('home', home.phase);
  const back = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('his ear pointed at: home, docked', { ok: homeAsked && back.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await key(page, 'Escape');
  const stood = await until(page, (r) => !r.sitting, 6000);
  await leg('stood up on his shoulder', { ok: !stood.sitting }, 'shoulder');
  await wait(1600);

  // Down: his resting hand. Set down on the palm by the carry, not by the beam, the pad is armed:
  // standing still there a moment beams the owner back out to the deck.
  const down = await pointAndWork('ig-rest', 'ig-down');
  const low = await until(page, (r) => r.zone === 'hand' && !r.going, 20000);
  await leg('his resting hand pointed at, set down in the palm', { ok: down && low.zone === 'hand' && !low.timedOut }, 'hand');
  const left = await until(page, (r) => r.where === 'porch' && !r.beaming, 15000);
  await leg('standing still in the palm, stepped down (the beam back)', { ok: left.where === 'porch' }, 'porch');
  await wait(800);
  await leg('down his fingers to the deck', await route(page, [at(PAD[0], KNUCKLE_Z + 0.3), at(PAD[0], TIP.z + 0.6), at(PORCH.stand[0], PORCH.stand[2])], { label: 'off', tol: 0.3 }), 'porch');
  // Turned to him by his S (a world point, wherever the berth puts him), the view lowered to take
  // in his body down on its knees rather than the deck.
  await page.evaluate(() => {
    const w = window.herdrWorld;
    const o = (w.voyage.scene?.() ?? w.scene).getObjectByName('ig-s-mark') ?? w.scene.getObjectByName('ig-s-mark');
    o.updateWorldMatrix(true, false);
    const v = o.getWorldPosition(o.position.clone());
    const f = w.voyage.drive().feet;
    f.yaw = Math.atan2(-(v.x - f.x), -(v.z - f.z));
    f.pitch = Math.min(0.42, Math.atan2(v.y - (f.y + 1.7), Math.hypot(v.x - f.x, v.z - f.z)));
  });
  await wait(4000);
  await shot('ig-8-back-out');
  console.log('controls worked', [...worked].join(', '));
  const all = await evalIn(() => import('/world/ships/irongiant.js').then(({ default: spec }) => spec.interior.controls.map((c) => c.id)));
  const missed = all.filter((id) => !worked.has(id));
  await leg(`every control worked once (${worked.size} of ${all.length}${missed.length ? `, missed ${missed.join(', ')}` : ''})`, { ok: missed.length === 0 });
  console.log('final', JSON.stringify(await rep(page)));
  sum(['hand', 'shoulder']);
};
