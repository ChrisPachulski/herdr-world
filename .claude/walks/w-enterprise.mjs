// The USS Enterprise, walked with held keys: berthed in this page only (walk-with-berth.mjs),
// boarded onto the transporter pad (the owner is beamed in, so nobody walks through a door at the
// hull), the transporter room and its controls, out by its doors and round deck 6 to the sickbay
// (ward, office, the biobeds and the table), the ladder up to deck 5, the captain's quarters and
// the briefing room, round to the turbolift and up to the bridge: round its tier past every
// station, the captain's chair, and from the chair the helm and navigation consoles pointed at and
// clicked to take off, the jump, orbit and home. Then the lift down to engineering: the room, the
// Jefferies tube and the gallery by their ladders, the controls on the way. Back by the lift to
// deck 6, along to the transporter room, and out to the deck pad by the lever's beam.
//
// Every place walked to is read from the ship's own plan (world/ships/enterprise/plan.js in the
// lane) and every control by the part it is drawn as. STAGE=<name> boards and goes straight to
// that stage's start (a development shortcut, with the feet put there; the full run walks it all).
//   PORT=<port> UNCAP=1 node run.mjs "" w-enterprise.mjs <out>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const rig = (file) => process.env.LANE || process.env.RIG_DIR
  ? pathToFileURL(path.join(process.env.RIG_DIR ?? path.join(process.env.LANE, '..', 'rig'), file)).href
  : new URL(file, import.meta.url).href;
const { rep, walkTo, route, until, key, legs, fps, closePanel, areaAt, aim } = await import(rig('common.mjs'));
const { berth } = await import(rig('walk-with-berth.mjs'));

const SHIP = 'enterprise';
const lane = (file) => pathToFileURL(path.join(process.env.LANE, file)).href;
const PLAN = await import(lane('world/ships/enterprise/plan.js'));
const { LAYOUT, DECKS, ENGINEERING, SHUTTLEBAY, TRANSPORTER } = PLAN;
const MID = LAYOUT.bridge.at[2];                    // z of the saucer's centre, under the bridge
const ring = (a, r, y = 0) => [r * Math.sin(a), y, MID + r * Math.cos(a)];
const arc = (a0, a1, r, step = 0.2) => {
  const out = [];
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / step));
  for (let i = 1; i <= n; i++) out.push(ring(a0 + ((a1 - a0) * i) / n, r));
  return out;
};
const P = (x, z) => [x, 0, z];
const R12 = 12.5;                                    // the middle of the corridor ring on decks 5 and 6
// The bearing from the saucer's centre of a spur's mouth on the ring, x = +-10 at z.
const bearing = (x, z) => Math.atan2(x, z - MID);

export default async ({ page, wait, shot, press, point, evalIn }) => {
  // The page's own berth of the ship, then boarded with F as the owner does.
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  console.log('berth', JSON.stringify(await page.evaluate((id) => { const s = window.herdrWorld.sorties.list().find((e) => e.id === id); return { ship: s.id, key: s.key }; }, SHIP)));
  const parts = await evalIn(async () => Object.fromEntries((await import('/world/ships/enterprise.js')).default.interior.controls.map((c) => [c.id, c.part])));
  const { leg: logged, sum, seen } = legs(page, SHIP);
  const leg = async (label, got, want = null) => {
    const ok = await logged(label, got, want);
    if (ok && want === 'porch' && (await rep(page)).where === 'porch') seen.add('porch');
    return ok;
  };
  // A window a control opened (the sessions, a reply box) put away with Esc, only while one is open,
  // since Esc with nothing open gets the owner out; nothing typed is ever sent.
  const shut = async () => {
    await closePanel(page);
    for (let i = 0; i < 4; i++) {
      const open = await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; });
      if (!open) return;
      await page.evaluate(() => document.activeElement?.blur?.());
      await key(page, 'Escape');
      await page.waitForTimeout(300);
    }
  };
  // A control worked by its id; a window it opens is put away, a seat it sits in is got up from.
  const work = async (label, id, ms = 900) => {
    const done = await press(id);
    await wait(ms);
    const mid = await rep(page);
    await shut();
    if (mid.sitting) {
      await key(page, 'Escape');
      await wait(800);
    }
    const after = await rep(page);
    return leg(`worked ${label} (${id})${mid.sitting ? ' seated' : ''}`, { ok: !!done && !after.sitting });
  };
  // A lift or a ladder worked by its control: carried until the feet stand in `area`.
  const goes = async (label, id, area, ms = 25000) => {
    const done = await press(id);
    const t0 = Date.now();
    for (;;) {
      const r = await rep(page);
      if (!r.going && (await areaAt(page, SHIP)).includes(area)) break;
      if (Date.now() - t0 > ms) return leg(label, { ok: false }, area);
      await wait(200);
    }
    await wait(300);
    return leg(label, { ok: !!done }, area);
  };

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
  const fromSeat = async (label, id, part, side = 0) => {
    await page.mouse.move(640, 400);
    await wait(250);
    if (side) await turnTo(part);
    await seek(part, 0);
    const spot = await point(part);
    let pointing = spot?.pointing ?? null;
    let took = false;
    if (pointing !== id && spot?.screen) {                // the part's centre can sit under a console edge; look for the visible lever around it
      const [cx, cy] = spot.screen;
      const hits = [];
      for (let dx = -90; dx <= 90; dx += 10) for (let dy = -90; dy <= 90; dy += 10) {
        await page.mouse.move(cx + dx, cy + dy);
        await wait(30);
        if ((await rep(page)).pointing === id) hits.push([cx + dx, cy + dy]);
      }
      if (hits.length) {
        const [hx, hy] = hits[Math.floor(hits.length / 2)];
        await page.mouse.move(hx, hy);
        await wait(80);
        pointing = (await rep(page)).pointing;
      }
    }
    if (pointing === id) {
      await page.mouse.down();
      await page.mouse.up();
      await wait(120);
      took = await page.evaluate(() => window.herdrWorld.voyage.drive().kick < 0.5);
    }
    console.log(`  seated ${id}: pointing ${JSON.stringify(pointing)} at ${JSON.stringify(spot?.screen?.map((v) => Math.round(v)) ?? null)}, ${took ? 'clicked and worked' : 'NOT WORKED'}`);
    return took;
  };

  const STAGE = process.env.STAGE || 'transporter';
  const order = ['transporter', 'deck6', 'sickbay', 'deck5', 'bridge', 'flight', 'engineering', 'home'];
  const from = order.indexOf(STAGE);
  const go = (name) => order.indexOf(name) >= from;

  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  const boarded = await page.evaluate((id) => window.herdrWorld.voyage.drop(id), SHIP);
  const inside = await until(page, (r) => r.where === 'room' && !r.beaming, 60000);
  console.log('board', JSON.stringify({ boarded, where: inside.where }));
  await leg('boarded: the beam sets the owner down on the transporter pad', { ok: boarded !== false && !inside.timedOut }, 'transporter');
  await wait(800);
  if (from > 0) {
    const START = { deck6: [-10, DECKS[6], -50], sickbay: [10, DECKS[6], -75], deck5: [11.8, DECKS[5], MID], bridge: [0, 12.6, -71], flight: [0, 12.2, -66.5], engineering: [0, DECKS.engineering, -142.6], home: [0, DECKS[6], -71] };
    await evalIn((at) => window.herdrWorld.voyage.goTo(at, null), START[STAGE]);
    await wait(1500);
  }

  // ---- the transporter room, deck 6
  if (go('transporter')) {
    const operator = TRANSPORTER.AREAS[0].anchors.console.at;
    await leg('from the dais into the operator booth', await route(page,
      [P(-16, -49.7), P(-14.28, -48.0), P(-13.15, -47.45), operator],
      { label: 'operator booth', tol: 0.19 }), 'transporter');
    for (const id of ['transporter-lever-1', 'transporter-lever-2', 'beam']) {
      await leg(`pointed at and worked ${id} from the booth`, { ok: await fromSeat(id, id, parts[id], 1) }, 'transporter');
    }
    await work('the circuits panel', 'transporter-circuits');
    await work('the communicator', 'transporter-communicator');
    await work('the operator\'s chair', 'transporter-chair', 1400);
    await work('the operator\'s viewer', 'transporter-viewer', 1200);
    await leg('out of the booth to the locker', await route(page,
      [P(-13.56, -47.52), P(-14.53, -47.59), P(-14.77, -46.24), P(-15.18, -45.76)],
      { label: 'locker', tol: 0.22 }), 'transporter');
    await work('the locker', 'transporter-locker');
    await work('the phaser', 'transporter-phaser');
    await work('the tricorder', 'transporter-tricorder');
    await leg('out by the doors', await route(page,
      [P(-14.77, -47.86), P(-12.2, -47.3), P(-11.0, -47.3), P(-10, -47.3)],
      { label: 'doors', tol: 0.25 }), 'deck6');
    await fps(page, 'Enterprise: the transporter room doors');
  }
  // ---- deck 6: down the spur, round the ring to the lift and on to the sickbay spur
  if (go('deck6')) {
    await leg('down the spur to the ring', await route(page, [P(-10, -50), P(-10, -55), ring(bearing(-10, -55.5), R12)], { label: 'spur', tol: 0.3 }), 'deck6');
    const a0 = bearing(-10, -55.5);
    await leg('round the ring aft to the lift', await route(page, [...arc(a0, -Math.PI, R12), P(0, -73.5)], { label: 'aft', tol: 0.35 }), 'deck6');
    await leg('into the lift on deck 6', await route(page, [P(0, -72), P(0, -71)], { label: 'lift', tol: 0.25 }), 'lift-6');
    await work('the intercom', 'deck6-intercom');
    await leg('back out to the ring', await route(page, [P(0, -73.5), P(0, -75.5)], { label: 'out', tol: 0.35 }), 'deck6');
  }
  if (go('sickbay')) {
    await leg('round the ring to the sickbay spur', await route(page, [...arc(Math.PI, bearing(10, -71.5), R12)], { label: 'east', tol: 0.35 }), 'deck6');
    await leg('down the sickbay spur to the doors', await route(page, [P(10, -72), P(10, -78), P(10, -84), P(10.9, -85.5)], { label: 'spur2', tol: 0.3 }), 'deck6');
    await leg('in through the sickbay doors', await route(page, [P(11.8, -85.5), P(13, -85.5)], { label: 'doors2', tol: 0.3 }), 'sickbay');
    await work('the surgical frame', 'sickbay-frame');
    await work('the examination table', 'sickbay-table', 1400);
    await work('the medical viewer', 'sickbay-scan');
    await work('the hypospray', 'sickbay-hypospray');
    await leg('through to the ward', await route(page, [P(13.88, -84.4), P(13.88, -83), P(14.4, -81.5), P(15.5, -79.5), P(15.5, -77)], { label: 'ward', tol: 0.3 }), 'sickbay-ward');
    for (const n of [1, 2, 3, 4]) {
      await work(`biobed ${n}'s readout`, `sickbay-bed-${n}`, 1000);
    }
    await work('biobed 1 (lying)', 'sickbay-bed-1-lie', 1400);
    await work('biobed 4 (lying)', 'sickbay-bed-4-lie', 1400);
    await leg('back to the main room', await route(page, [P(14.4, -81.5), P(13.88, -83), P(13.88, -85)], { label: 'back', tol: 0.3 }), 'sickbay');
    await leg('into the doctor\'s office', await route(page, [P(13.88, -87), P(13.88, -88), P(14.5, -89.6), P(16, -90)], { label: 'office', tol: 0.3 }), 'sickbay-office');
    await work('the doctor\'s viewer', 'sickbay-viewer');
    await work('the doctor\'s chair', 'sickbay-chair', 1400);
    await leg('out of the sickbay', await route(page, [P(13.88, -88), P(13.88, -85.5), P(12, -85.5), P(11, -85.5), P(10, -85)], { label: 'out2', tol: 0.3 }), 'deck6');
    await leg('back up the spur to the ring', await route(page, [P(10, -80), P(10, -73), ring(bearing(10, -71.5), R12)], { label: 'spur back', tol: 0.35 }), 'deck6');
    await leg('round to the ladder', await route(page, [...arc(bearing(10, -71.5), Math.PI / 2, R12), P(11.8, MID)], { label: 'to ladder', tol: 0.3 }), 'deck6');
    await goes('up the ladder to deck 5', 'deck6-ladder', 'deck5');
  }
  // ---- deck 5
  if (go('deck5')) {
    await leg('along the ring to the quarters spur', await route(page, [...arc(Math.PI / 2, bearing(10, -55.5), R12), P(10, -54), P(10, -50.5)], { label: 'q spur', tol: 0.3 }), 'deck5');
    await leg('in through the quarters door', await route(page, [P(11.3, -49.5), P(13, -49.5), P(15, -49.5)], { label: 'q door', tol: 0.3 }), 'quarters');
    await work('the desk', 'quarters-desk', 1400);
    await work('the viewer', 'quarters-viewer');
    await work('the recorder', 'quarters-recorder');
    await work('the chess set', 'quarters-chess');
    await leg('across to the shelf end', await route(page, [P(16.4, -48.4), P(18.2, -48.2), P(19, -48.2)], { label: 'shelf', tol: 0.3 }), 'quarters');
    await work('the tribble', 'quarters-tribble');
    await work('the brandy', 'quarters-brandy');
    await work('the bunk', 'quarters-bunk', 1400);
    await leg('out of the quarters', await route(page, [P(15, -49.5), P(12.5, -49.5), P(11.2, -49.5), P(10, -49.5)], { label: 'q out', tol: 0.3 }), 'deck5');
    await leg('back up the spur and round the fore side', await route(page, [P(10, -54), ...arc(bearing(10, -55.5), 0, R12), ...arc(0, bearing(-10, -55.5), R12), ...arc(bearing(-10, -55.5), -Math.PI / 2, R12)], { label: 'fore', tol: 0.35 }), 'deck5');
    await leg('to the briefing spur', await route(page, [...arc(-Math.PI / 2, bearing(-10, -75), R12), P(-10, -73), P(-10, -77.5)], { label: 'b spur', tol: 0.3 }), 'deck5');
    await leg('in through the briefing door', await route(page, [P(-11.3, -77.5), P(-13, -77.4), P(-13.3, -76), P(-16, -75.8)], { label: 'b door', tol: 0.3 }), 'briefing');
    await work('the head of the table', 'briefing-head', 1400);
    await work('the table\'s first key', 'briefing-key-1');
    await work('the table\'s fourth key', 'briefing-key-4');
    await work('the briefing viewer', 'briefing-viewer');
    await leg('out of the briefing room', await route(page, [P(-13, -77.5), P(-11.2, -77.5), P(-10, -77.5), P(-10, -73)], { label: 'b out', tol: 0.3 }), 'deck5');
    await leg('round aft to the lift', await route(page, [...arc(bearing(-10, -75), -Math.PI, R12), P(0, -73.5), P(0, -72), P(0, -71)], { label: 'to lift 5', tol: 0.3 }), 'lift-5');
    await work('the deck 5 intercom', 'deck5-intercom');
    await goes('up in the lift to the bridge', 'lift-5-to-lift-1', 'lift-1');
  }
  // ---- the bridge
  if (go('bridge')) {
    await leg('out of the lift onto the bridge', await route(page, [P(0, -69.8), P(0, -68.4)], { label: 'bridge in', tol: 0.3 }), 'bridge');
    const T = 4.6;
    await leg('round the tier by the east stations', await route(page, arc(Math.PI, 0.9, T), { label: 'tier e', tol: 0.35 }), 'bridge');
    await work('the weapons station', 'bridge-weapons');
    await work('the damage control station', 'bridge-damage');
    await work('the engineering station', 'bridge-engineering');
    await work('the environmental station', 'bridge-environmental');
    await leg('back round aft', await route(page, arc(0.9, Math.PI, T), { label: 'tier back', tol: 0.35 }), 'bridge');
    await leg('round the tier by the west stations', await route(page, arc(Math.PI, 2 * Math.PI - 0.9, T), { label: 'tier w', tol: 0.35 }), 'bridge');
    await work('the security station', 'bridge-security');
    await work('the sensors station', 'bridge-sensors');
    await work('the science station', 'bridge-science');
    await work('the communications station', 'bridge-comms');
    await work('the earpiece', 'bridge-earpiece');
    await leg('back aft and in over the steps', await route(page, [...arc(2 * Math.PI - 0.9, Math.PI, T), ring(Math.PI, 3.7), ring(Math.PI, 3.2), ring(Math.PI, 2.2)], { label: 'steps', tol: 0.3 }), 'bridge');
    await work('the tribble', 'bridge-tribble');
    await leg('forward to the console', await route(page, [P(0, -65.4), P(1.5, -64.6), P(1.5, -63.2), P(1.2, -62.3)], { label: 'console', tol: 0.3 }), 'bridge');
    for (const n of [1, 2, 3, 4, 5, 6]) await work(`console key ${n}`, `bridge-key-${n}`, 900);
    await fps(page, 'Enterprise: the bridge, the console and the viewscreen');
  }
  // ---- from the captain's chair: the helm and navigation consoles, pointed at and clicked
  if (go('flight')) {
    const sit = await press('bridge-chair');
    await wait(1800);
    const seated = await rep(page);
    await leg(`sat in the captain's chair (${seated.sitting})`, { ok: !!sit && !!seated.sitting });
    await shut();
    await wait(600);
    await fps(page, 'Enterprise: seated in the captain\'s chair');
    const took = await fromSeat('the helm', 'bridge-helm', parts['bridge-helm']);
    let lift = await until(page, (r) => r.phase === 'lift', 6000);
    if (lift.phase !== 'lift') {
      const picked = await page.evaluate(() => { const b = document.querySelector('#cockpit-spaces button.go:not(:disabled)'); if (!b) return null; b.click(); return b.textContent; });
      console.log('  take-off listed the spaces; took off with', JSON.stringify(picked));
      lift = await until(page, (r) => r.phase === 'lift', 20000);
    }
    await leg('from the chair: the helm pointed at and clicked, the lift', { ok: took && lift.phase === 'lift' });
    const orbit = await until(page, (r) => r.phase === 'orbit', 240000);
    await leg('the jump and orbit', { ok: orbit.phase === 'orbit' });
    await wait(2000);
    await shut();
    await fps(page, 'Enterprise: the bridge in orbit');
    const home = await fromSeat('navigation', 'bridge-nav', parts['bridge-nav']);
    const docked = await until(page, (r) => r.phase === 'docked', 300000);
    await leg('from the chair: navigation pointed at and clicked, home, docked', { ok: home && docked.phase === 'docked' });
    await wait(1500);
    await shut();
    await key(page, 'Escape');
    await wait(900);
    await leg('stood up from the chair', { ok: !(await rep(page)).sitting }, 'bridge');
    for (const [seat, throttle, keyboardDepart] of [
      ['bridge-helm-seat', 'bridge-helm-throttle', false],
      ['bridge-nav-seat', 'bridge-nav-throttle', true],
    ]) {
      const sat = await press(seat);
      const atSeat = await until(page, (r) => r.sitting === seat, 8000);
      await shut();
      let departure = false;
      if (keyboardDepart) {
        await key(page, 'KeyT');
        departure = true;
      } else departure = await fromSeat('departure throttle', throttle, parts[throttle]);
      let raised = await until(page, (r) => r.phase === 'lift', 6000);
      if (raised.phase !== 'lift') {
        await page.evaluate(() => document.querySelector('#cockpit-spaces button.go:not(:disabled)')?.click());
        raised = await until(page, (r) => r.phase === 'lift', 10000);
      }
      await leg(`${seat} departed by ${keyboardDepart ? 'T' : 'throttle'}`, {
        ok: sat && atSeat.sitting === seat && departure && raised.phase === 'lift',
      });
      if (raised.phase === 'lift') await key(page, 'Space');
      const reached = await until(page, (r) => r.phase === 'orbit', 240000);
      await shut();
      let returning = false;
      if (reached.phase === 'orbit') {
        if (keyboardDepart) returning = await fromSeat('return throttle', throttle, parts[throttle]);
        else {
          await key(page, 'KeyB');
          returning = true;
        }
        const away = await until(page, (r) => r.phase === 'lift', 6000);
        returning = returning && away.phase === 'lift';
        if (away.phase === 'orbit') await key(page, 'KeyB');
        await key(page, 'Space');
      }
      const back = await until(page, (r) => r.phase === 'docked', 300000);
      await leg(`${seat} returned by ${keyboardDepart ? 'throttle' : 'B'}`, { ok: returning && back.phase === 'docked' });
      await shut();
      if ((await rep(page)).sitting) await key(page, 'Escape');
      await wait(600);
    }
    await leg('aft to the lift', await route(page, [ring(Math.PI, 2.2), ring(Math.PI, 3.2), ring(Math.PI, 3.7), ring(Math.PI, 4.6), P(0, -69.2), P(0, -71)], { label: 'to lift 1', tol: 0.3 }), 'lift-1');
  }
  // ---- engineering
  if (go('engineering')) {
    await goes('down in the lift to engineering', 'lift-1-to-lift-e', 'lift-e');
    await leg('out of the lift into engineering', await route(page, [P(0, -143.8), P(0, -144.8), P(0, -146)], { label: 'eng in', tol: 0.3 }), 'engineering');
    await work('the dilithium crystals', 'engineering-dilithium', 1400);
    await leg('across to the chief engineer\'s station', await route(page, [P(-3, -147.5), P(-5.2, -149)], { label: 'chief', tol: 0.3 }), 'engineering');
    await work('the intermix lever', 'engineering-intermix', 1400);
    const { stair } = ENGINEERING.PLANT;
    const [foot, head] = stair.z;
    await route(page, [P(-5.93, -148.9), P(-5.93, -149.4)], { label: 'stair approach', tol: 0.06 });
    await leg('walked up the engineering stairs onto the crossing', await route(page, [
      P(-5.93, foot - 0.2), P(stair.x, foot - 0.48),
      P(stair.x, foot + 0.85), P(stair.x, head + 0.32), P(stair.x, -147.65),
    ], { label: 'engineering stair', tol: 0.24 }), 'engineering-gallery');
    await leg('walked back down the engineering stairs', await route(page,
      [P(stair.x, head - 0.3), P(stair.x, foot + 0.9), P(stair.x, foot - 0.48), P(-5.93, foot - 0.2)],
      { label: 'engineering stair down', tol: 0.24 }), 'engineering');
    await leg('to the gallery ladder', await route(page, [P(-5.93, -153.0), P(-5.93, -149.0), P(-5.2, -147), P(-4.83, -145.4)], { label: 'gal', tol: 0.25 }), 'engineering');
    await goes('up the red ladder to the gallery', 'engineering-gallery-up', 'engineering-gallery');
    await leg('along the gallery', await route(page, [P(-6.25, -146.4), P(-6.25, -145.4)], { label: 'gallery', tol: 0.3 }), 'engineering-gallery');
    await goes('down the red ladder', 'engineering-gallery-down', 'engineering');
    await leg('across to the tube ladder', await route(page, [P(-2, -148.5), P(2, -151), P(5.2, -153.6), P(6.05, -153.6)], { label: 'tube', tol: 0.3 }), 'engineering');
    await work('the Jefferies tube hatch', 'engineering-hatch', 1200);
    await goes('up the ladder into the Jefferies tube', 'engineering-climb', 'jefferies');
    await leg('along the tube', await route(page, [P(12.2, -153.6), P(13.6, -153.3)], { label: 'jeff', tol: 0.3 }), 'jefferies');
    await work('the junction tray', 'engineering-junction-tray', 1200);
    await work('Scotty\'s spanner', 'engineering-scotty-tool');
    await goes('down the ladder to engineering', 'engineering-descend', 'engineering');
    await leg('to the shuttle service transfer', await route(page, [P(4, -153.8), P(2.1, -154.05)], { label: 'shuttle transfer', tol: 0.3 }), 'engineering');
    await goes('transfer to the shuttle arrival hall', 'engineering-to-shuttle', 'shuttle-hall');
    await leg('through the trussed hall and across the landing deck', await route(page, [
      P(0, -189), P(0, -197), P(0, -201), P(0, -210), SHUTTLEBAY.arrival.at,
    ], { label: 'shuttle arrival', tol: 0.3 }), 'shuttlebay');
    await leg('back across the deck to the service transfer', await route(page, [
      P(0, -210), P(0, -201), P(0, -197), P(0, -189), SHUTTLEBAY.transfer.at,
    ], { label: 'shuttle return', tol: 0.3 }), 'shuttle-hall');
    await goes('transfer back to engineering', 'shuttle-to-engineering', 'engineering');
    await leg('back to the lift doors', await route(page, [
      P(3.15, -154), P(5, -152.5), P(1.5, -148), P(0, -145.5), P(0, -143.9), P(0, -142.6),
    ], { label: 'eng out', tol: 0.3 }), 'lift-e');
  }
  // ---- home: deck 6, the transporter room, and out by the lever's beam
  if (go('home')) {
    await goes('up in the lift to deck 6', 'lift-e-to-lift-6', 'lift-6');
    await leg('out of the lift to the ring', await route(page, [P(0, -73.5), P(0, -75.5)], { label: 'out6', tol: 0.35 }), 'deck6');
    await leg('round the ring to the transporter spur', await route(page, [...arc(Math.PI, bearing(-10, -55.5), R12), P(-10, -54), P(-10, -48)], { label: 'home', tol: 0.35 }), 'deck6');
    await leg('in by the transporter doors', await route(page, [P(-11.3, -47.3), P(-13, -47.3), P(-13.8, -48.6), P(-14.2, -50.2), P(-15.4, -49.4), P(-16, -50.4)], { label: 'pad', tol: 0.25 }), 'transporter');
    const started = await until(page, (r) => r.where === 'porch' || !!r.beaming, 9000);
    console.log('  on the pad, standing still:', started.timedOut ? 'no beam started' : `beam ${started.beaming ?? 'done'}`);
    if (started.timedOut) {
      await press('beam');
      await wait(600);
    }
    const out = await until(page, (r) => r.where === 'porch' && !r.beaming, 40000);
    await leg('beamed out onto the deck pad', { ok: !out.timedOut }, 'porch');
    await wait(800);
    await leg('walked off the pad, away from the ship', await route(page, [[8.2, 0, 15], [12, 0, 18]], { label: 'away', tol: 1.5, timeout: 20000 }), 'porch');
  }
  console.log('final', JSON.stringify(await rep(page)));
  sum(['transporter', 'deck6', 'lift-6', 'sickbay', 'sickbay-ward', 'sickbay-office', 'deck5', 'quarters', 'briefing', 'lift-5', 'lift-1', 'bridge', 'lift-e', 'engineering', 'engineering-gallery', 'jefferies', 'shuttle-hall', 'shuttlebay', 'porch']);
};
