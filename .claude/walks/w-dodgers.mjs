// Duck Dodgers' ship (the series' cruiser), walked with held keys: berthed in this page only
// (walk-with-berth.mjs), boarded onto the deck pad, beamed in by F, the transporter room (its lever
// worked), the cross passage, the bridge from its rear door (round it, the viewscreen, the Cadet's
// panel, the radar and the red button on foot), the captain's chair, take-off from the chair arm's
// pad and the flight out, the radar pad in orbit, the home pad and the flight home, up again to the
// console's levers on foot, then the port bay passage, the
// briefing room (the lectern), the energy core, the cargo hold (its door's wheel), and all the way
// back to the transporter pad, beamed out onto the deck pad.
// Every place walked to is read from the ship's own plan (world/ships/dodgers/plan.js in the lane)
// and checked against its floor before the walk starts. From the seat, the rig's point() puts the
// pointer on each chair-arm control where it is drawn: the hover must name the control, and a click
// works it.
//   PORT=4788 UNCAP=1 node run.mjs "" w-dodgers.mjs <out>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rep, walkTo, route, until, key, legs, board, closePanel, face, fps } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'dodgers';
const lane = (file) => pathToFileURL(path.join(process.env.LANE, file)).href;

// The plan, read from the lane.
export async function places() {
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, k) => (k === 'measureText' ? (w) => ({ width: String(w).length * 10 }) : k in kept ? kept[k] : () => ({ addColorStop() {} })), set: (kept, k, v) => { kept[k] = v; return true; } }) }) };
  const plan = await import(lane('world/ships/dodgers/plan.js'));
  const { standAt } = await import(lane('world/floorplan.js'));
  const spec = (await import(lane('world/ships/dodgers.js'))).default;
  const walked = spec.interior.plan;
  const { AREAS, TRANSPORTER, PASSAGE, PORTBAY, CORE, CARGO, BRIEFING, BRIDGE, RISE, DOORWAYS, CADET } = plan;
  const free = (x, z) => !!standAt(walked, x, z, 0, true);
  // Round the bridge: a circle of 3.3 from aft round each side as far as the floor is free.
  const side = (way) => {
    const out = [];
    for (let a = Math.PI; Math.abs(a - Math.PI) <= Math.PI * 0.8; a -= way * 0.25) {
      const at = [3.3 * Math.sin(a), 0, 3.3 * Math.cos(a)];
      if (!free(at[0], at[2])) break;
      out.push(at);
    }
    return out.slice(1);
  };
  const left = side(1);
  const right = side(-1);
  const cross = PASSAGE.cross.at[1];
  const doorIn = [0, 0, -3.4];
  const at = {
    pad: [TRANSPORTER.pad[0], 0, TRANSPORTER.pad[1]],
    toDoor: [[-10.0, 0, cross], [DOORWAYS.transporterDoor.at[0] - 0.75, 0, cross]],
    lever: [-11.6, 0, -9.0],
    toBridge: [[-4, 0, cross], [0, 0, cross], [0, 0, PASSAGE.vestibule.at[1]], [0, 0, -4.4], doorIn],
    doorIn,
    round: [...left, ...left.slice(0, -1).reverse(), doorIn, ...right, ...right.slice(0, -1).reverse(), doorIn],
    viewscreen: [[1.1, 0, -1.4], [0.95, 0, 0.0], [0.95, 0, 1.0], [0, 0, 2.2]],
    levers: [1.0, 0, 2.6],
    cadet: [plan.CADET.at[0] * 0.7, 0, plan.CADET.at[1] * 0.7],
    radar: [-0.6, 0, 2.6],
    helm: [RISE[0], 0, RISE[2]],
    toArch: [[3, 0, cross], [DOORWAYS.portbayArch.at[0] - 0.6, 0, cross], [PORTBAY.at[0], 0, -10.4]],
    toBriefing: [[PORTBAY.at[0], 0, BRIEFING.at[1]], [5.9, 0, BRIEFING.at[1]], [4.2, 0, BRIEFING.at[1]]],
    briefingBack: [[5.9, 0, BRIEFING.at[1]], [PORTBAY.at[0], 0, BRIEFING.at[1]]],
    toCore: [[PORTBAY.at[0], 0, -22], [PORTBAY.at[0], 0, -24.4], [PORTBAY.at[0], 0, -25.4]],
    toCargo: [[PORTBAY.at[0] - 1.8, 0, -25.4], [5.3, 0, CARGO.at[1]], [3.6, 0, CARGO.at[1]], [1.6, 0, CARGO.at[1]]],
    cargoBack: [[4.6, 0, CARGO.at[1]], [PORTBAY.at[0] - 1.8, 0, -25.2], [PORTBAY.at[0], 0, -22], [PORTBAY.at[0], 0, -10.4], [DOORWAYS.portbayArch.at[0] - 0.6, 0, cross]],
    home: [[3, 0, cross], [-4, 0, cross], [-10.0, 0, cross], [-11.5, 0, TRANSPORTER.pad[1]]],
    plan,
  };
  const bad = [...at.viewscreen, at.cadet, at.levers, ...at.round, ...at.toDoor, ...at.toBridge, ...at.toArch, ...at.toBriefing, ...at.toCore, ...at.toCargo, ...at.cargoBack, ...at.home, at.helm].filter(([x, , z]) => !free(x, z));
  if (bad.length) throw new Error(`waypoints off the plan: ${JSON.stringify(bad)}`);
  return at;
}

// Give the page its own berth of the ship, pinned.
export async function berthHere(page) {
  await berth(page, SHIP, { pin: true });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  return page.evaluate((id) => {
    const s = window.herdrWorld.sorties.list().find((entry) => entry.id === id);
    return { ship: s.id, key: s.key, machine: typeof s.machine === 'string' ? s.machine : s.machine?.id ?? null };
  }, SHIP);
}

// Sample the same crossing while the owner moves, so changes in the drawn zones show in the result.
async function crossing(page, path, options) {
  await page.evaluate(() => {
    const world = window.herdrWorld;
    const sample = { start: performance.now(), last: 0, frames: 0, worst: 0, calls: 0, tris: 0, worstAt: null };
    let lastZone, lastCalls, lastTris;
    window.__dodgersCrossing = sample;
    const tick = (now) => {
      if (window.__dodgersCrossing !== sample) return;
      const draw = world.renderer.info.render;
      if (sample.last) {
        sample.frames += 1;
        const gap = now - sample.last;
        if (gap > sample.worst) {
          sample.worst = gap;
          sample.worstAt = { zone: lastZone, calls: lastCalls, tris: lastTris };
        }
        sample.calls = Math.max(sample.calls, draw.calls);
        sample.tris = Math.max(sample.tris, draw.triangles);
      }
      sample.last = now;
      lastZone = world.voyage.drive().zone;
      lastCalls = draw.calls;
      lastTris = draw.triangles;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  try {
    return await route(page, path, options);
  } finally {
    const sample = await page.evaluate(() => {
      const { start, frames, worst, calls, tris, worstAt } = window.__dodgersCrossing;
      delete window.__dodgersCrossing;
      return { fps: +(frames * 1000 / (performance.now() - start)).toFixed(1), worst: +worst.toFixed(1), calls, tris, worstAt };
    });
    console.log('FPS Dodgers: Port Bay boundary', options.label, JSON.stringify(sample));
  }
}

export default async ({ page, wait, press, point, shot }) => {
  const at = await places();
  console.log('berth', JSON.stringify(await berthHere(page)));
  // The porch is where the owner stands outside, not an area of the rooms' plan, so the area log
  // cannot see it: it counts as stood in when a porch leg passes with the feet out there.
  const { leg: logged, sum, seen } = legs(page, SHIP);
  const leg = async (label, got, want = null) => {
    const ok = await logged(label, got, want);
    if (ok && want === 'porch' && (await rep(page)).where === 'porch') seen.add('porch');
    return ok;
  };
  const work = async (label, id, ms = 1400, check = null) => {
    const done = await press(id);
    await wait(ms);
    const extra = check ? await check() : true;
    return leg(`worked ${label} (${id})`, { ok: !!done && extra !== false });
  };
  // A control worked from the seat as the owner works it: the pointer moved onto the part where it
  // is drawn, the hover naming the control, a click; drive.kick, the seconds since a control was
  // last worked, shows the click took.
  // Where a part is drawn, -1..1 each way across the view (y up); a part behind the head is put
  // far off the edge on the side it lies, so the head turns that way. Null when there is no part.
  // A third value is -1 or 1 when the part is in view but a panel over the view lies on its spot
  // (the side of the spot that panel's middle is on), 0 when the view itself is there.
  const ndc = (name) => page.evaluate((n) => {
    const { voyage, camera } = window.herdrWorld;
    const o = voyage.scene()?.getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    camera.updateMatrixWorld();
    const p = o.getWorldPosition(o.position.clone());
    const near = p.clone().applyMatrix4(camera.matrixWorldInverse);
    if (near.z >= 0) {
      const l = Math.hypot(near.x, near.y) || 1;
      return [3 * near.x / l, 3 * near.y / l, 0];
    }
    const v = p.project(camera);
    if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return [v.x, v.y, 0];
    const canvas = document.getElementById('view');
    const box = canvas.getBoundingClientRect();
    const sx = box.left + ((v.x + 1) / 2) * box.width;
    const under = document.elementFromPoint(sx, box.top + ((1 - v.y) / 2) * box.height);
    if (!under || under === canvas) return [v.x, v.y, 0];
    const panel = under.getBoundingClientRect();
    return [v.x, v.y, panel.left + panel.width / 2 < sx ? -1 : 1];
  }, name);
  // The head turned toward a part the seat's view leaves out, as the owner turns it: the cursor
  // held near the edge of the view on the part's side, until the part is well inside the view.
  // Where an overlay covers that stretch of the edge (in orbit, the system's list), the cursor is
  // slid along the edge to where the view itself is under it, as the owner would. A part well in
  // view but under a panel (seated, the cockpit's panel on the left) is not yet seen: the head
  // turns on toward the panel's side, so the part slides out from under it into the open view.
  const seek = async (part, side = 0) => {
    const view = page.viewportSize();
    for (let i = 0; i < 30; i += 1) {
      const at = await ndc(part);
      const inside = at && Math.abs(at[0]) < 0.3 && Math.abs(at[1]) < 0.3;
      if (inside && !at[2]) break;
      if (inside) console.log(`  seek ${part}: at ${JSON.stringify(at.map((v) => +v.toFixed(2)))}, under a panel, turning on`);
      let [x, y] = at ? (inside ? [at[2], 0] : at) : [0, -1];
      if (side && at && !at[2] && Math.abs(at[0]) < 0.6 && Math.abs(at[1]) > 1) [x, y] = [side * 3, 0];   // behind and below: the head turns on round to that side
      const edge = (n) => (Math.abs(n) < 0.3 ? 0.5 : n > 0 ? 0.985 : 0.015);
      const { spot, seen } = await page.evaluate(([ex, ey, w, h]) => {
        const canvas = document.getElementById('view');
        const along = [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4, 0.48, -0.48];
        const seen = [];
        for (const k of along) {
          const px = ey === 0.5 ? w * ex : w * Math.min(0.985, Math.max(0.015, ex + k));
          const py = ey === 0.5 ? h * Math.min(0.985, Math.max(0.015, ey + k)) : h * ey;
          const under = document.elementFromPoint(px, py);
          if (under === canvas) return { spot: [px, py], seen };
          seen.push(under?.id || under?.className || under?.tagName);
        }
        return { spot: [w * ex, h * ey], seen };
      }, [edge(x), 1 - edge(y), view.width, view.height]);
      if (i === 0 || i === 15) console.log(`  seek ${part}: at ${JSON.stringify(at?.map((v) => +v.toFixed(2)))}, cursor ${JSON.stringify(spot.map(Math.round))}, covered ${JSON.stringify(seen)}`);
      await page.mouse.move(...spot);
      await wait(220);
      await page.mouse.move(view.width / 2, view.height / 2);
      await wait(60);
    }
  };
  // The head turned round to a part by dragging the view, as the owner could: the part's bearing from where the camera now looks, turned off in steps until it is well inside the view.
  const turnTo = async (part) => {
    for (let i = 0; i < 14; i += 1) {
      const err = await page.evaluate((n) => {
        const { voyage, camera } = window.herdrWorld;
        const o = voyage.scene()?.getObjectByName(n);
        if (!o) return null;
        o.updateWorldMatrix(true, true);
        camera.updateMatrixWorld();
        const v = o.getWorldPosition(o.position.clone()).applyMatrix4(camera.matrixWorldInverse);
        return [Math.atan2(v.x, -v.z), Math.atan2(v.y, Math.hypot(v.x, v.z))];
      }, part);
      console.log('  turnTo', part, JSON.stringify(err?.map((v) => +v.toFixed(2))));
      if (!err || (Math.abs(err[0]) < 0.25 && Math.abs(err[1]) < 0.25)) return;
      // Yaw by the turn keys, pitch by dragging the view down or up and letting go out there.
      const dy = Math.max(-260, Math.min(260, -err[1] / 0.0022));
      if (Math.abs(err[0]) >= 0.25) {
        await page.keyboard.down(err[0] > 0 ? 'ArrowRight' : 'ArrowLeft');
        await wait(Math.min(900, 120 + Math.abs(err[0]) * 250));
        await page.keyboard.up(err[0] > 0 ? 'ArrowRight' : 'ArrowLeft');
      }
      if (Math.abs(err[1]) >= 0.25) {
        await page.mouse.move(640, 400);
        await page.mouse.down();
        await page.mouse.move(640, 400 + dy, { steps: 6 });
        await page.mouse.up();
        await page.mouse.move(640, 400);
      }
      await wait(150);
    }
  };
  const fromSeat = async (label, id, part, settle = 1400, check = null, side = 0) => {
    await page.mouse.move(640, 400);
    await wait(250);
    if (side) await turnTo(part);
    await seek(part, 0);
    const spot = await point(part);
    const pointing = spot?.pointing ?? null;
    let took = false;
    if (pointing === id) {
      await page.mouse.down();
      await page.mouse.up();
      await wait(120);
      took = await page.evaluate(() => window.herdrWorld.voyage.drive().kick < 0.5);
    }
    await wait(settle);
    const extra = check ? await check() : true;
    console.log(`  seated ${id}: pointing ${JSON.stringify(pointing)} at ${JSON.stringify(spot?.screen?.map((v) => Math.round(v)) ?? null)}, ${took ? 'clicked and worked' : 'NOT WORKED'}`);
    return leg(`from the seat: ${label} (${id}, pointed at, clicked)`, { ok: pointing === id && took && extra !== false });
  };

  // common.board() waits for the porch, which a beamed ship never stands on first; board it here.
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id), SHIP);
  console.log('board', JSON.stringify({ boarded, where: (await until(page, (r) => r.where === 'room', 60000)).where }));
  // Boarding plays only the beam's arrival (cabin.js, entry 'beam'): the owner is set down on the
  // transporter room's pad, and the deck pad outside is stood on again only when beaming out at the end.
  const inside = await until(page, (r) => r.where === 'room' && !r.beaming, 30000);
  await leg('boarded: the beam sets the owner down on the transporter pad', { ok: !inside.timedOut }, 'transporter');
  await wait(800);
  await leg('off the pad to the door', await route(page, at.toDoor, { label: 'door', tol: 0.25 }), 'transporter');
  await leg('to the transporter lever', await walkTo(page, at.lever, { label: 'lever', tol: 0.3 }), 'transporter');
  await work('the transporter lever', 'beam', 1200);
  await closePanel(page);
  await leg('along the cross passage to the bridge door', await route(page, at.toBridge, { label: 'bridge', tol: 0.25 }), 'bridge');
  await wait(600);
  await leg('round the bridge both ways', await route(page, at.round, { label: 'round', tol: 0.25 }), 'bridge');
  await leg('to the viewscreen', await route(page, at.viewscreen, { label: 'screen', tol: 0.3 }), 'bridge');
  await face(page, [0, 2.4, 3.7]);
  await work('the viewscreen', 'viewscreen', 1200);
  await closePanel(page);
  await leg('to the Cadet\'s station', await walkTo(page, at.cadet, { label: 'cadet', tol: 0.3 }), 'bridge');
  await work('the Cadet\'s station', 'cadet', 1200);
  await closePanel(page);
  await leg('to the radar', await walkTo(page, at.radar, { label: 'radar', tol: 0.3 }), 'bridge');
  await work('the radar', 'radar', 1600);
  await closePanel(page);
  await work('the red button', 'button', 900);
  await closePanel(page);
  await leg('to the chair', await walkTo(page, at.helm, { label: 'helm', tol: 0.2 }), 'bridge');
  await work('the captain\'s chair', 'helm', 1800, async () => !!(await rep(page)).sitting);
  await closePanel(page);
  await wait(800);
  // From the seat, as the owner flies it: the chair arms' inset panels (22, 33) take off, look
  // outside and fly home, each pointed at where it is drawn and clicked. The console's levers are
  // their on-foot duplicates, 4.5 m from the seat and past reach from it.
  await fromSeat('the take-off pad on the chair\'s port arm', 'arm-take-off', 'dodgers-arm-depart', 300);
  let lift = await until(page, (r) => r.phase === 'lift', 5000);
  if (lift.phase !== 'lift') {
    const go = await page.evaluate(() => {
      const b = document.querySelector('#cockpit-spaces button.go:not(:disabled)');
      if (!b) return null;
      b.click();
      return b.textContent;
    });
    console.log('  take-off listed the spaces; took off with', JSON.stringify(go));
    lift = await until(page, (r) => r.phase === 'lift', 20000);
  }
  await leg('take-off: the lift', { ok: lift.phase === 'lift' });
  if (process.env.SHOTS) await shot('w-lift-seated');
  const orbit = await until(page, (r) => r.phase === 'orbit', 900000);
  await leg('the run out, orbit', { ok: orbit.phase === 'orbit' });
  await wait(1500);
  await closePanel(page);
  if (process.env.SHOTS) await shot('w-orbit-seated');
  await fps(page, 'Dodgers: bridge, flying');
  await fromSeat('the radar pad on the chair\'s starboard arm (in orbit)', 'arm-radar', 'dodgers-arm-radar', 1500, async () => (await rep(page)).view === 'outside', 1);
  if (process.env.SHOTS) await shot('w-orbit-outside');
  await key(page, 'KeyV');
  await until(page, (r) => r.view === 'inside', 3000);
  await closePanel(page);
  await leg('back inside from the radar with V', { ok: (await rep(page)).view === 'inside' && !!(await rep(page)).sitting });
  await fromSeat('the home pad on the chair\'s starboard arm', 'arm-home', 'dodgers-arm-home', 200, null, 1);
  const docked = await until(page, (r) => r.phase === 'docked', 900000);
  console.log('  docked:', JSON.stringify(await rep(page)));
  await leg('the run home, docked', { ok: docked.phase === 'docked' });
  await wait(1500);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(800);
  await leg('stood up from the chair', { ok: !(await rep(page)).sitting }, 'bridge');
  await leg('to the console levers on foot', await route(page, [[0.95, 0, 0.6], at.levers], { label: 'levers', tol: 0.25 }), 'bridge');
  await leg('back to the bridge door', await route(page, [[0.95, 0, 0.6], [0.95, 0, -1.0], at.doorIn], { label: 'back', tol: 0.25 }), 'bridge');
  await leg('through the passage to the port bay', await route(page, [[0, 0, -4.4], [0, 0, -5.7], [0, 0, at.plan.PASSAGE.cross.at[1]], ...at.toArch], { label: 'arch', tol: 0.3 }), 'portbay');
  await face(page, [8.5, 1.7, -24.05], 0);
  await wait(400);
  console.log('Port Bay zones in view:', (await rep(page)).drawn.join(', '));
  await fps(page, 'Dodgers: port bay passage');
  await leg('to the briefing room', await crossing(page, at.toBriefing, { label: 'briefing', tol: 0.25 }), 'briefing');
  await face(page, [3.0, 1.0, -16.5]);
  await work('the lectern', 'lectern', 1200);
  await closePanel(page);
  await leg('back out to the port bay', await crossing(page, at.briefingBack, { label: 'bback', tol: 0.3 }), 'portbay');
  await leg('to the energy core', await crossing(page, at.toCore, { label: 'core', tol: 0.3 }), 'core');
  await face(page, [8.5, 1.3, -27]);
  await work('the energy core', 'core', 1500);
  await closePanel(page);
  await leg('to the cargo hold', await route(page, at.toCargo, { label: 'cargo', tol: 0.3 }), 'cargo');
  await face(page, [0.0, 1.0, -27]);
  await work('the cargo door wheel', 'cargo-door', 1600);
  await closePanel(page);
  await leg('back along the port bay to the passage', await crossing(page, at.cargoBack, { label: 'cback', tol: 0.35 }), 'passage');
  await leg('along the cross passage to the transporter', await route(page, at.home, { label: 'home', tol: 0.3 }), 'transporter');
  await work('the transporter lever (to beam out)', 'beam', 1200);
  await closePanel(page);
  await walkTo(page, at.pad, { label: 'pad', tol: 0.2 });
  // Standing still on the pad beams the owner out. Only when no beam has started after a while is
  // the lever worked again from the pad, as the owner would: a press while a beam runs lands on
  // the hangar pad once it is done and beams the owner straight back in.
  const started = await until(page, (r) => r.where === 'porch' || !!r.beaming, 8000);
  console.log('  on the pad, standing still:', started.timedOut ? 'no beam started' : `beam ${started.beaming ?? 'done'}`);
  if (started.timedOut) {
    await press('beam');
    await wait(600);
    const said = await page.evaluate(() => [...document.querySelectorAll('.toast, #toast, [class*=toast]')].map((e) => e.textContent).filter(Boolean).join(' | '));
    console.log('  on the pad, lever worked again; toast:', JSON.stringify(said), JSON.stringify(await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { phase: d.phase, outside: d.outside }; })));
  }
  const out = await until(page, (r) => r.where === 'porch' && !r.beaming, 40000);
  await leg('beamed out onto the deck pad', { ok: !out.timedOut }, 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  sum(['porch', 'transporter', 'passage', 'bridge', 'portbay', 'briefing', 'core', 'cargo']);
};
