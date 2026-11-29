// The Razor Crest on its branch, walked with held keys: boarded in the hold at the stern doorway,
// the length of the hold (locker, carbonite chamber and slabs), the alcove (the berth, its lamp, the
// side hatch's lever), the corridor (the ladder's control box), up the ladder to the cockpit, every
// seat and every control worked from where the owner stands or sits (each pointed at first, then
// pressed), T to take off, the jump, orbit, home, stand up, down the ladder, the ramp lowered from
// the doorway's own control, and out down it to the porch. Pictures for the contact set.
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const rig = path.dirname(process.argv[1]);
const { rep, walkTo, route, until, key, legs, fps, board, face } = await import(pathToFileURL(path.join(rig, 'common.mjs')));
const { berth } = await import(pathToFileURL(path.join(rig, 'walk-with-berth.mjs')));
export default async ({ page, wait, shot, press, point, where }) => {
  const { leg, sum } = legs(page, 'razorcrest');
  // The window over the view closes with Esc. common.mjs's closePanel asks the panel for its
  // offsetParent, which a fixed panel never has, so it sat out with the panel open; this asks the
  // panel's own box.
  const closePanel = async () => {
    for (let k = 0; k < 1; k += 1) {
      const open = await page.evaluate(() => { const p = document.getElementById('panel'); const r = p?.getBoundingClientRect(); return !!p && !p.hidden && r.width > 0 && getComputedStyle(p).visibility !== 'hidden'; });
      if (!open) break;
      await page.keyboard.press('Escape');
      await wait(900);
    }
    await page.evaluate(() => document.activeElement?.blur?.());
  };
  const climb = async (label, id, zone) => {
    await press(id);
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    return leg(label, { ok: r.zone === zone && !r.timedOut });
  };
  // The middle of a part's boxes, in the world, and where that falls on the screen. The rig's
  // point() takes the part's origin, and a part built in place from several meshes has its origin
  // at the zone's, so it is pointed at by its middle here instead.
  const centre = (part) => page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene().getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    o.traverse((m) => {
      if (!m.isMesh || !m.geometry) return;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        const v = m.localToWorld(m.position.clone().set(x, y, z));
        lo[0] = Math.min(lo[0], v.x); lo[1] = Math.min(lo[1], v.y); lo[2] = Math.min(lo[2], v.z);
        hi[0] = Math.max(hi[0], v.x); hi[1] = Math.max(hi[1], v.y); hi[2] = Math.max(hi[2], v.z);
      }
    });
    if (lo[0] > hi[0]) return null;
    return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
  }, part);
  const onScreen = (at) => page.evaluate((a) => {
    const { camera } = window.herdrWorld;
    camera.updateMatrixWorld();
    const v = camera.position.clone().set(a[0], a[1], a[2]).project(camera);
    if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    const box = document.getElementById('view').getBoundingClientRect();
    return [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height];
  }, at);
  // Send look input without the click that a real drag's release can trigger.
  const lookBy = (dx, dy) => page.evaluate(([mx, my]) => {
    const canvas = document.querySelector('#view canvas') ?? document.querySelector('canvas');
    canvas.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: 640, clientY: 400 }));
    for (let i = 0; i < 8; i += 1) document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, movementX: mx / 8, movementY: my / 8 }));
    window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  }, [dx, dy]);
  // The head turned to a point. On foot the feet's yaw and pitch are set; seated, the head is
  // turned as the mouse does it, by a drag across the view (the seat holds the body still), a few
  // strokes, each measured from where the part then stands against the view's middle.
  const turnTo = async (at) => {
    const sitting = !!(await rep(page)).sitting;
    for (let k = 0; k < (sitting ? 8 : 1); k += 1) {
      const err = await page.evaluate(([a, seated]) => {
        const { camera, voyage } = window.herdrWorld;
        camera.updateMatrixWorld();
        const eye = camera.getWorldPosition(camera.position.clone());
        if (!seated) {
          const f = voyage.drive().feet;
          f.yaw = Math.atan2(-(a[0] - eye.x), -(a[2] - eye.z));
          f.pitch = Math.atan2(a[1] - eye.y, Math.hypot(a[0] - eye.x, a[2] - eye.z));
          return [0, 0];
        }
        const d = camera.position.clone().set(a[0] - eye.x, a[1] - eye.y, a[2] - eye.z).applyQuaternion(camera.quaternion.clone().invert());
        return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))];
      }, [at, sitting]);
      if (!sitting || (Math.abs(err[0]) < 0.02 && Math.abs(err[1]) < 0.02)) break;
      const dx = Math.max(-500, Math.min(500, -err[0] / 0.0022));
      const dy = Math.max(-300, Math.min(300, -err[1] / 0.0022));
      await lookBy(dx, dy);
      await wait(200);
    }
    await wait(250);
  };
  // A control worked as the owner would: the head turned to its part where the owner is on foot,
  // the pointer put on the part's middle, what the room says it is pointing at checked against the
  // control's id, then the control worked.
  const work = async (label, id, part) => {
    const at = await centre(part);
    if (at) await turnTo(at);
    await wait(250);
    const spot = at ? await onScreen(at) : null;
    let got = null;
    if (spot) {
      await page.mouse.move(spot[0] + 30, spot[1] + 30);
      await wait(100);
      await page.mouse.move(spot[0], spot[1]);
      await wait(250);
      got = (await where()).pointing;
    }
    const p = { screen: spot };
    const reached = got === id;
    console.log(`  point ${part}: pointing ${JSON.stringify(got)} (want ${id}) screen ${JSON.stringify(p?.screen ?? null)}`);
    const done = await press(id);
    await wait(500);
    return leg(`${label} (${id})`, { ok: reached && done !== false });
  };
  // A bridge that berths no Razor Crest gets one in this page only (a berth a bridge already has
  // is boarded as it is); nothing reaches the bridge or its keep.
  await berth(page, 'razorcrest');
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'razorcrest' && s.state === 'docked'), null, { timeout: 120000 });
  console.log('board', JSON.stringify(await board(page, wait, 'razorcrest')));
  await leg('boarded in the hold at the stern doorway', { ok: true }, 'hold');
  await face(page, [0, 1.6, 0]);
  await wait(700);
  await shot('razorcrest-1-hold-from-the-doorway');
  await fps(page, 'Razor Crest: hold from the stern doorway');
  await leg('along the hold to the locker and the chamber', await route(page, [[0, 0, -8.6], [0, 0, -6.4], [0, 0, -3.2]], { label: 'hold' }), 'hold');
  await work('the weapons locker', 'hold-locker', 'razorcrest-locker');
  await work('the carbonite chamber', 'hold-carbonite', 'razorcrest-carbonite');
  await leg('on to the forward bulkhead', await route(page, [[0, 0, -1.2], [0, 0, 0.9]], { label: 'fore' }), 'hold');
  await leg('through the bulkhead into the alcove', await route(page, [[0, 0, 1.9], [0, 0, 2.8]], { label: 'alcove' }), 'alcove');
  await work('the side hatch lever', 'alcove-hatch', 'razorcrest-hatch-lever');
  const [sideX, sideY, sideZ, sideReach] = await page.evaluate(async () => {
    const { HATCH } = await import('/world/ships/razorcrest/plan.js');
    return [HATCH.x, HATCH.y, (HATCH.from + HATCH.to) / 2, HATCH.reach];
  });
  await wait(2600);
  await leg('line up at the port sill', await walkTo(page, [0.9, 0, sideZ], { label: 'port sill', tol: 0.09 }), 'alcove');
  await leg('step out the port hatch', await walkTo(page, [sideX + 0.55, sideY, sideZ], { label: 'port exit', where: 'porch', tol: 0.1 }), 'porch');
  const portFoot = await walkTo(page, [sideX + sideReach + 0.35, 0, sideZ], { label: 'port foot', tol: 0.12 });
  await leg('the port ramp meets the berth', { ...portFoot, ok: portFoot.ok && portFoot.where === 'porch' && Math.abs(portFoot.at[1]) < 0.08 }, 'porch');
  await leg('reboard through the port hatch', await walkTo(page, [sideX - 0.4, 0, sideZ], { label: 'port entry', where: 'room', tol: 0.1 }), 'alcove');
  await leg('move inboard from the port sill', await walkTo(page, [0.85, 0, sideZ], { label: 'port hall' }), 'alcove');
  await work('shut the side hatch from the alcove', 'alcove-hatch', 'razorcrest-hatch-lever');
  await work('the berth lamp', 'bunk-lamp', 'razorcrest-bunk-lamp');
  await leg('to the berth', await route(page, [[-0.5, 0, 3.05]], { label: 'berth', tol: 0.3 }), 'alcove');
  await face(page, [-1.5, 0.9, 2.6]);
  await wait(700);
  await shot('razorcrest-2-alcove-berth');
  await work('sit on the berth', 'bunk-berth', 'razorcrest-bunk-berth');
  const bunk = await rep(page);
  await leg(`sat on the berth (${bunk.sitting})`, { ok: !!bunk.sitting });
  await key(page, 'Escape', 150);
  await wait(900);
  const up = await rep(page);
  await leg('stood up from the berth', { ok: !up.sitting });
  await leg('on through the alcove to the corridor', await route(page, [[0, 0, 4.0], [0, 0, 5.4], [0, 0, 6.6]], { label: 'corridor' }), 'corridor');
  await work('the ladder box and its bounties', 'corridor-bounties', 'razorcrest-ladder-box');
  await closePanel();
  await leg('to the foot of the ladder', await route(page, [[0, 0, 7.1]], { label: 'foot', tol: 0.3 }), 'corridor');
  await climb('up the ladder to the cockpit', 'hold-ladder-up', 'cockpit');
  await face(page, [0, 3.4, 20]);
  await wait(800);
  await shot('razorcrest-3-cockpit-from-the-ladder');
  await fps(page, 'Razor Crest: cockpit from the ladder head');
  await leg('to the crawlspace hatch beside the pilot seat', await route(page, [[0.5, 2.25, 8.9]], { label: 'crawl', tol: 0.3 }), 'cockpit');
  await work('the crawlspace hatch', 'cockpit-crawl', 'razorcrest-crawl');
  await leg('back to the ladder head', await route(page, [[0, 2.25, 8.35]], { label: 'head', tol: 0.3 }), 'cockpit');
  for (const [label, id, part] of [
    ['the port rear seat', 'cockpit-seat-port', 'razorcrest-seat-port'],
    ['the starboard rear seat', 'cockpit-seat-starboard', 'razorcrest-seat-starboard'],
    ['the right-front perch', 'cockpit-passenger', 'razorcrest-passenger'],
  ]) {
    await work(`sit in ${label}`, id, part);
    const sat = await rep(page);
    await leg(`sat in ${label} (${sat.sitting})`, { ok: !!sat.sitting });
    await wait(600);
    await shot(`razorcrest-seat-${id.split('-').pop()}`);
    await key(page, 'Escape', 150);
    await wait(900);
    await leg(`stood up from ${label}`, { ok: !(await rep(page)).sitting });
  }
  await work('sit at the helm', 'cockpit-helm', 'razorcrest-helm');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel();
  await wait(600);
  await shot('razorcrest-4-helm-seated');
  await fps(page, 'Razor Crest: seated at the helm');
  for (const [label, id, part] of [['the scope', 'cockpit-scope', 'razorcrest-scope'], ['the ball knob', 'cockpit-knob', 'razorcrest-knob'], ['the overhead panel', 'cockpit-overhead', 'razorcrest-overhead']]) {
    await work(label, id, part);
    await closePanel();
    await leg(`still in the helm seat after ${label}`, { ok: !!(await rep(page)).sitting });
  }
  await work('the hyperdrive lever, to take off', 'cockpit-hyperdrive', 'razorcrest-hyperdrive');
  const lift = await until(page, (r) => r.phase === 'lift' || r.phase === 'jump', 30000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  const jumpAt = Date.now();
  await wait(1150);
  // The head turned to each corner of the canopy in the jump, each look read the moment it is made.
  // The jump lasts plan.js's JUMP (6.5 s) and a picture takes one to two and a half seconds on a
  // loaded machine, so the four looks are made one after another and pictured afterwards: with a
  // picture between each look, the last look fell after the drop on a slow run.
  const corners = [['port-high', -1800, -1000], ['port-low', 0, 1000], ['starboard-low', 1800, 0], ['starboard-high', 0, -1000]];
  const phaseNow = () => page.evaluate(() => window.herdrWorld.voyage.drive().phase);
  for (const [name, x, y] of corners) {
    await lookBy(x, y);
    await wait(70);
    const view = await page.evaluate(() => {
      const { camera, voyage } = window.herdrWorld;
      const direction = camera.getWorldDirection(camera.position.clone()).toArray();
      return { phase: voyage.drive().phase, direction };
    });
    console.log('jump view', name, `${((Date.now() - jumpAt) / 1000).toFixed(2)} s in`, JSON.stringify(view));
    const [across, vertical] = view.direction;
    const yaw = name.startsWith('port') ? across : -across;
    const pitch = name.endsWith('high') ? vertical : -vertical;
    await leg(`jump look ${name}`, { ok: view.phase === 'jump' && yaw > 0.4 && pitch > 0.65 });
  }
  // The pictures: the throttles in the jump, then each corner, each kept only if the jump was still
  // on both before and after it was taken; a corner the jump out ran out of time for is pictured in
  // the jump home.
  const pictured = new Set();
  const picture = async (out) => {
    for (const [name, x, y] of corners) {
      if (pictured.has(name)) continue;
      await lookBy(x, y);
      await wait(70);
      if ((await phaseNow()) !== 'jump') break;
      await shot(`razorcrest-jump-${name}`);
      if ((await phaseNow()) !== 'jump') break;
      pictured.add(name);
    }
    console.log(`jump pictures (${out}): ${[...pictured].join(', ') || 'none'}`);
  };
  const lever = await centre('razorcrest-hyperdrive');
  if (lever) await turnTo(lever);
  await shot('razorcrest-5-jump');
  await picture('out');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('take off, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel();
  await shot('razorcrest-6-orbit-canopy');
  await work('the nav screen, home', 'cockpit-home', 'razorcrest-nav');
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jump.phase);
  if (jump.phase === 'jump' && pictured.size < corners.length) await picture('home');
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home with the nav screen, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel();
  await key(page, 'Escape', 150);
  await wait(900);
  await leg('stood up from the helm', { ok: !(await rep(page)).sitting });
  await leg('to the ladder head', await route(page, [[0, 2.25, 8.35]], { label: 'head', tol: 0.3 }), 'cockpit');
  await climb('down the ladder to the corridor', 'cockpit-ladder-down', 'hold');
  await leg('back through the alcove to the hold', await route(page, [[0, 0, 5.4], [0, 0, 3.0], [0, 0, 0.9], [0, 0, -3.0], [0, 0, -8.0], [0, 0, -10.0]], { label: 'back' }), 'hold');
  await leg('to the stern doorway', await route(page, [[0.6, 0, -10.2]], { label: 'door', tol: 0.3 }), 'hold');
  // Walking up to the doorway lowers the ramp by itself; the control on the jamb then raises it, and
  // lowers it again.
  const auto = await until(page, (r) => r.ajar >= 0.97, 20000);
  await leg('the ramp lowered as the owner walked up to the doorway', { ok: auto.ajar >= 0.97 });
  await work('the ramp control on the doorway jamb, to raise the ramp', 'ramp-control', 'razorcrest-ramp-control');
  const shut = await until(page, (r) => r.ajar <= 0.02, 20000);
  await leg('the ramp raised', { ok: shut.ajar <= 0.02 });
  await work('the ramp control again, to lower the ramp', 'ramp-control', 'razorcrest-ramp-control');
  const down = await until(page, (r) => r.ajar >= 0.97, 20000);
  await leg('the ramp lowered', { ok: down.ajar >= 0.97 });
  await face(page, [0, 0.4, -16]);
  await wait(900);
  await shot('razorcrest-7-ramp-down-from-the-doorway');
  await leg('out down the ramp to the porch', await route(page, [[0, 0, -10.9], [0, 0, -12.4], [0, 0, -13.9]], { label: 'down', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the ramp', await walkTo(page, [0, 0, -15.2], { label: 'off' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['ramp', 'hold', 'alcove', 'corridor', 'cockpit']);
};
