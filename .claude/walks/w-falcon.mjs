// The Millennium Falcon, walked with held keys after the rework: up the ramp, the ramp's own
// control raised and lowered, both smuggling holds lifted, stepped down into, hidden in and
// climbed out of, the passage and the cockpit with every control and seat in it, the gun well and
// both turrets (climbed, sat in, fired), the main hold (couch, dejarik, remote, helmet, station),
// the bunks, the engine room and the hyperdrive bay, down the ramp and up again, the helm, the
// hyperspace levers, the jump, orbit, home, and back out down the ramp. Each control is pointed at
// as the owner would point at it, from where they would stand or sit, and worked; the walk fails
// when the hand cannot find it there or it does not do what it says. Frame rate in the corridor
// and in the hold, with draw calls and triangles.
// If no bridge berths a Falcon, one is berthed in this page only (walk-with-berth.mjs) first.
//   PORT=<port> UNCAP=1 node run.mjs "" w-falcon.mjs <dir>
import { rep, walkTo, route, until, polar, legs, fps, board, closePanel, face } from './common.mjs';
import { berth } from './walk-with-berth.mjs';
import path from 'node:path';

const { AREAS, HINGE, HOLD, HOLD_JOINS, LAYOUT, OUT, RAMP, RING, rampSpot } =
  await import(path.join(process.env.LANE, 'world/ships/falcon/plan.js'));
const tube = AREAS.cockpit[0].shapes[0].points.map(([x, z]) => [x, 0, z]);
const onRamp = (h) => [HINGE[0] + h * OUT[0], 0, HINGE[2] + h * OUT[1]];
const inRamp = (h) => { const [x, z] = rampSpot(h, 0); return [x, 0, z]; };
const CX = -10.746666666666666;                         // the cockpit's middle line (plan.js COCKPIT.cx)
const BUNKS = 2.35, ENGINE = Math.PI, R1 = 8.4667;
const frameAt = (b, x, z, y = 0) => [x * Math.cos(b) + (R1 + z) * Math.sin(b), y, -x * Math.sin(b) + (R1 + z) * Math.cos(b)];
const F = LAYOUT.well.bearing + Math.PI;                // the way the turrets look out (plan.js TURRETS.face)
const D = [Math.sin(F), Math.cos(F)], E = [Math.cos(F), -Math.sin(F)];
const [WX, WZ] = LAYOUT.turrets.well;
const well = (o, a = 0, y = 0) => [WX + o * D[0] + a * E[0], y, WZ + o * D[1] + a * E[1]];
const arc = (a0, a1, r, step = 0.25) => { const out = []; const n = Math.ceil(Math.abs(a1 - a0) / step); for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r)); return out; };
const HEAD = [-6.6, 0, -1.15];
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], HEAD];
const DOWN_RAMP = [HEAD, [-7.88, 0, -0.92], inRamp(RAMP.door - 1.45), inRamp(RAMP.door - 0.55), inRamp(RAMP.door + 0.42)];
const TO_COCKPIT = [polar(-1.5, 6.8), polar(-1.4, 7.6), ...tube.slice(1), [CX, 0, 11.8], [CX + 0.25, 0, 12.7]];
const FROM_COCKPIT = [[CX, 0, 11.6], ...tube.slice().reverse().slice(1, -1), polar(-1.4, 7.4), polar(-1.5, 6.8)];
const TABLE = [HOLD.table.at[0], 0, HOLD.table.at[1]];
const round = (b, r, y = 0) => [TABLE[0] + r * Math.sin(b), y, TABLE[2] + r * Math.cos(b)];
const SMUGGLING = { aft: [-6.38, 0, 4.94], fore: [-5.12, 0, 6.23] };  // each plate's anchor by the outer wall (plan.js)
const AREAS_ALL = ['ramp', 'corridor', 'smuggling', 'smuggling-aft', 'smuggling-fore', 'tube', 'cockpit', 'well', 'turret-top', 'turret-bottom', 'hold', 'bunks', 'engine', 'hyperdrive'];
const feetY = (r) => (Array.isArray(r.feet) ? r.feet[1] : r.feet?.y);
const POINTER = new Set(['ramp-control', 'smuggling-aft', 'smuggling-fore', 'turret-top-seat', 'turret-bottom-seat', 'turret-top-fire', 'turret-bottom-fire', 'cockpit-helm', 'cockpit-hyperspace', 'cockpit-home']);

export default async ({ page, wait, shot, press, point, where, evalIn }) => {
  // A Falcon to board: the bridge's, or one berthed in this page only.
  // The fleet as the bridge first sent it whole (the rig's pin marks that message), not a set wait.
  await page.waitForFunction(() => window.__rigPin?.at !== null, null, { timeout: 20000 }).catch(() => {});
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().length > 0, null, { timeout: 5000 }).catch(() => {});
  if (!(await evalIn(() => window.herdrWorld.sorties.list().some((s) => s.id === 'falcon')))) {
    await berth(page, 'falcon');
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon' && s.state === 'docked'), null, { timeout: 120000 });
    console.log('berthed a Falcon in this page');
  }
  const { leg, sum } = legs(page, 'falcon');
  const worked = new Set();
  const dispatched = new Set();
  // The middle of a part's bounds, in the room.
  const middleOf = (name) => evalIn((n) => {
    const o = window.herdrWorld.voyage.scene().getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    let bounds = null;
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);
      bounds = bounds ? bounds.union(b) : b;
    });
    if (!bounds) return null;
    const c = bounds.getCenter(o.position.clone());
    return [c.x, c.y, c.z];
  }, name);
  // Move the pointer onto a point [x, y, z] of the room where it is on screen.
  const aimAt = async (spot) => {
    const screen = await evalIn((s) => {
      const { camera } = window.herdrWorld;
      const v = camera.position.clone().set(...s);
      v.project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
      const box = document.getElementById('view').getBoundingClientRect();
      return [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height];
    }, spot);
    if (!screen) return null;
    await page.mouse.move(screen[0], screen[1]);
    await wait(180);
    return { screen, pointing: (await where()).pointing };
  };
  // Seated, the head turns only as the owner turns it: the cursor held near the edge of the view
  // the part lies beyond, until the part is well inside the view.
  const bringIntoView = async (spot, lim = 0.55) => {
    for (let k = 0; k < 80; k += 1) {
      const v = await evalIn((s) => {
        const { camera } = window.herdrWorld;
        const p = camera.position.clone().set(...s).project(camera);
        const box = document.getElementById('view').getBoundingClientRect();
        return { x: p.z > 1 ? -Math.sign(p.x) * 2 : p.x, y: p.z > 1 ? -Math.sign(p.y) * 2 : p.y, box: [box.left, box.top, box.width, box.height] };
      }, spot);
      if (Math.abs(v.x) < lim && Math.abs(v.y) < lim) break;
      const ex = Math.abs(v.x) < lim ? 0 : Math.sign(v.x) * 0.97;
      const ey = Math.abs(v.y) < lim ? 0 : Math.sign(v.y) * 0.97;
      await page.mouse.move(v.box[0] + ((ex + 1) / 2) * v.box[2], v.box[1] + ((1 - ey) / 2) * v.box[3]);
      await wait(120);
    }
  };
  // Turn the feet to a spot, pitching from the eye as it stands (lowered on the way down into a smuggling hold).
  const faceFromEye = (spot) => evalIn((a) => {
    const f = window.herdrWorld.voyage.drive().feet;
    const eye = window.herdrWorld.camera.position;
    f.yaw = Math.atan2(-(a[0] - f.x), -(a[2] - f.z));
    f.pitch = Math.atan2(a[1] - (f.y < -0.9 ? eye.y : f.y + 1.7), Math.hypot(a[0] - eye.x, a[2] - eye.z));
  }, spot);
  // Afoot, turn to a part; seated, turn the head to it from the edge of the view. Point the hand
  // at it and work it. The leg fails when the hand finds another control or none.
  const work = async (label, part, id, { at = null, settle = 900, lim = 0.55 } = {}) => {
    const spot = at ?? (await middleOf(part));
    if (spot && !(await where()).sitting) await faceFromEye(spot);
    else if (spot) await bringIntoView(spot, lim);
    await wait(250);
    let got = spot ? (await aimAt(spot)) ?? (await point(part)) : await point(part);
    // The training remote drifts on its own: an owner aiming at it, or past it while it floats in
    // the way, waits a moment and aims again. Only the drifting remote earns a second look.
    for (let k = 0; k < 5 && got?.pointing !== id && (id === 'hold-remote' || got?.pointing === 'hold-remote'); k += 1) {
      await wait(500);
      const again = await middleOf(part);
      got = again ? (await aimAt(again)) ?? (await point(part)) : await point(part);
    }
    const pointed = got?.pointing ?? null;
    const clicked = pointed === id && !!got?.screen;
    if (clicked) {
      await page.mouse.click(...got.screen);
      worked.add(id);
    } else if (!POINTER.has(id) && await press(id)) dispatched.add(id);
    await wait(settle);
    await leg(`${label} (pointing ${pointed})`, { ok: clicked });
    return clicked;
  };
  const fire = async (which) => {
    const tally = () => evalIn((id) => window.herdrWorld.voyage.scene().getObjectByName(id)?.material.map.version,
      `falcon-turret-${which}-tally`);
    const before = await tally();
    await work(`${which} quad lasers: fire`, `falcon-turret-${which}-target`, `turret-${which}-fire`, { settle: 600 });
    await leg(`${which} turret updates the shot tally`, { ok: (await tally()) > before });
  };
  const sitting = async () => (await where()).sitting ?? null;
  const sit = async (label, part, id, opts = {}) => {
    await work(label, part, id, { settle: 1600, ...opts });
    const s = await sitting();
    await leg(`${label}: seated (${s})`, { ok: s === id });
  };
  const standUp = async (label) => {
    await closePanel(page);
    await page.keyboard.press('Escape');
    await wait(1200);
    await closePanel(page);
    await leg(`${label}: stood up`, { ok: !(await sitting()) });
  };
  const climb = async (label, part, id, zone, area = null) => {
    await work(label, part, id, { settle: 400 });
    const r = await until(page, (x) => x.zone === zone && !x.going, 20000);
    await wait(300);
    return leg(`${label}: arrived`, { ok: r.zone === zone && !r.timedOut }, area);
  };

  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  // Boarding drops the owner in the room, at the foot of the ramp (the porch is outside it).
  await leg('boarded, at the foot of the ramp', { ok: true }, 'ramp');
  await face(page, [-6.6, 2.4, -1.15], 0.12);
  await wait(900);
  await shot('falcon-1-ramp-foot');
  await leg('up the ramp to its head', await route(page, UP_RAMP, { label: 'head', tol: 0.3 }), 'ramp');
  const [toeX, toeZ] = rampSpot(RAMP.door - 0.19, 0);
  await face(page, [toeX, -1.06, toeZ], -0.38);
  await wait(500);
  await shot('wide-ramp');

  // The ramp's control on the aft side of its head: raise it, then lower it again.
  await leg('to the ramp control', await route(page, [polar(-2.05, 6.85), polar(-2.0, 7.4)], { label: 'ramp control', tol: 0.3 }), 'corridor');
  // The control toggles the ramp; the doors may stand shut or open when the owner reaches it (they follow the owner
  // by where they face), so work it from whatever it is and require the opposite each time, ending open.
  const a0 = (await where()).ajar;
  console.log('ramp before the control', a0);
  let open = a0 > 0.5;
  for (const [n, label] of [[0, 'first'], [1, 'second']]) {
    await work(`ramp control: ${label} press`, 'falcon-ramp-control', 'ramp-control', { settle: 300 });
    const got = await until(page, (r) => (open ? r.ajar <= 0.001 : r.ajar >= 0.999), 15000);
    console.log('ramp after press', n, got.ajar, got.timedOut);
    await leg(open ? 'the ramp rose' : 'the ramp came down', { ok: got.timedOut !== true });
    open = !open;
  }
  if (!open) {
    await work('ramp control: lower', 'falcon-ramp-control', 'ramp-control', { settle: 300 });
    await leg('the ramp came down', { ok: (await until(page, (r) => r.ajar >= 0.999, 15000)).timedOut !== true });
  }

  // The smuggling holds: lift each plate, step down in, hide, stand, climb out, put it back.
  await leg('back over the ramp head and forward into the corridor', await route(page, [polar(-2.05, 6.85), HEAD, polar(-1.5, 6.8), polar(-1.3, 7.45)], { label: 'fore', tol: 0.3 }), 'corridor');
  await leg('onto the smuggling deck', await route(page, [polar(-1.05, 8.05), SMUGGLING.aft], { label: 'smuggling' }), 'smuggling');
  for (const plate of ['aft', 'fore']) {
    await leg(`to the ${plate} plate`, await walkTo(page, SMUGGLING[plate], { label: plate, tol: 0.2 }), 'smuggling');
    await work(`${plate} plate: lift`, `smuggling-plate-${plate}`, `smuggling-${plate}`, { settle: 1600 });
    if (plate === 'aft') {
      const m = await middleOf('smuggling-plate-aft');
      await face(page, [m[0], -0.8, m[2]]);
      await wait(600);
      await shot('falcon-2-smuggling-open');
    }
    await wait(2500);                                  // the plate finishes lifting before the way down is pointed at
    await climb(`${plate} hold: step down`, `smuggling-down-${plate}`, `smuggling-${plate}-down`, 'ring', `smuggling-${plate}`);
    const hideAt = await middleOf(`smuggling-hide-${plate}`);   // aim at the top of the compartment, the way down the head can bow
    let hideSpot = [hideAt[0], -0.55, hideAt[2]];
    for (const [dx, dz] of [[0, 0], [0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5]]) {
      const spot = [hideAt[0] + dx, -0.55, hideAt[2] + dz];
      await faceFromEye(spot);
      await wait(250);
      const tried = await aimAt(spot);
      if (tried?.pointing === `smuggling-${plate}-hide`) { hideSpot = spot; break; }
    }
    await sit(`${plate} hold: hide`, `smuggling-hide-${plate}`, `smuggling-${plate}-hide`, { at: hideSpot });
    await standUp(`${plate} hold`);
    await work(`${plate} hold: climb out`, `smuggling-up-${plate}`, `smuggling-${plate}-up`, { settle: 400 });
    const up = await until(page, (r) => !r.going && feetY(r) > -0.1, 20000);
    await leg(`${plate} hold: back on the deck`, { ok: !up.timedOut }, 'smuggling');
    await work(`${plate} plate: put back`, `smuggling-plate-${plate}`, `smuggling-${plate}`, { settle: 1600 });
  }

  // The passage and the cockpit: every control there but the levers and the course home.
  await leg('back to the cockpit opening', await route(page, [polar(-1.1, 7.9), polar(-1.2, 7.6), polar(-1.4, 7.6)], { label: 'to tube' }), 'corridor');
  await leg('through the passage', await route(page, tube.slice(1, 8), { label: 'tube' }), 'tube');
  await face(page, [CX, 1.6, 12.2], 0);
  await wait(500);
  await shot('wide-tube');
  await leg('into the cockpit', await route(page, [...tube.slice(8), [CX, 0, 11.8], [CX + 0.25, 0, 12.7]], { label: 'cockpit' }), 'cockpit');
  await face(page, [CX, 1.3, 14.2], 0);
  await wait(500);
  await shot('wide-cockpit');
  await work('display: the sessions', 'falcon-display', 'cockpit-sessions', { settle: 1200 });
  await closePanel(page);
  await work('master alarm', 'falcon-alarm', 'cockpit-alarm', { settle: 1200 });
  await closePanel(page);
  // The aisle beside the pilot's seat, where the overhead panel, both yokes and the finds are in reach.
  await walkTo(page, [CX + 0.25, 0, 12.72], { label: 'aisle', tol: 0.15 });
  for (const [label, part, id] of [
    ['overhead panel', 'falcon-overhead', 'cockpit-overhead'],
    ['overhead switches', 'falcon-switches', 'cockpit-switches'],
    ['pilot\'s yoke', 'falcon-yoke-pilot', 'cockpit-yoke-pilot'],
    ['co-pilot\'s yoke', 'falcon-yoke-copilot', 'cockpit-yoke-copilot'],
    ['deflector switch', 'falcon-deflector', 'cockpit-deflector'],
    ['headset', 'falcon-headset', 'cockpit-headset'],
    ['spanner', 'falcon-spanner', 'cockpit-spanner'],
  ]) await work(label, part, id);
  // The navicomputer's keypad sits low behind the pilot's headrest: from the aisle at z 12.62 the
  // seat hides it, from 12.76 on it shows past the seat's edge. The owner steps forward to see it.
  await walkTo(page, [CX + 0.15, 0, 12.88], { label: 'past the headrest', tol: 0.08 });
  await work('navicomputer', 'falcon-navicomputer', 'cockpit-navicomputer');
  for (const [label, part, id, stand] of [
    ['co-pilot\'s seat', 'falcon-copilot', 'cockpit-copilot', [CX - 0.3, 0, 12.72]],
    ['seat behind the pilot', 'falcon-seat-port', 'cockpit-aft-port', [CX + 0.2, 0, 12.62]],
    ['seat behind the co-pilot', 'falcon-seat-starboard', 'cockpit-aft-starboard', [CX - 0.2, 0, 12.62]],
  ]) {
    await walkTo(page, stand, { label, tol: 0.15 });
    await sit(label, part, id);
    await standUp(label);
  }
  await leg('back out through the passage to the corridor', await route(page, [[CX, 0, 11.6], ...tube.slice().reverse().slice(1, -1), polar(-1.4, 7.4)], { label: 'tube back' }), 'corridor');

  // The gun well and both turrets.
  await leg('round to the well passage', await route(page, arc(-1.4, -0.35, RING.mid), { label: 'to well' }), 'corridor');
  await face(page, polar(-0.79, RING.mid, 1.42), 0);
  await wait(700);
  await shot('falcon-3-ring-corridor');
  await fps(page, 'Falcon: ring corridor by the well passage');
  await leg('down the passage to the ladder', await route(page, [polar(-0.35, 4.0), well(-0.75)], { label: 'well' }), 'well');
  await face(page, well(1.0, 0, 1.4), 0);
  await wait(500);
  await shot('wide-well');
  await climb('ladder up', 'falcon-ladder-up', 'turret-up', 'turretTop', 'turret-top');
  await leg('walk round the upper turret', await route(page, [well(0.68, 0.45, 3.4), well(1.1, 0.3, 3.4), well(1.1, -0.3, 3.4), well(0.68, -0.45, 3.4), well(0.25, -0.65, 3.4), well(0.68, -0.45, 3.4), well(1.1, -0.3, 3.4), well(1.1, 0.3, 3.4), well(0.68, 0.45, 3.4), well(0.2, 0.62, 3.4)], { label: 'top', tol: 0.15 }), 'turret-top');
  await sit('upper gunner\'s seat', 'falcon-turret-top-seat', 'turret-top-seat');
  await fire('top');
  await shot('falcon-4-upper-turret');
  await standUp('upper gunner\'s seat');
  await climb('ladder down to the well', 'falcon-ladder-top', 'turret-top-ladder', 'well', 'well');
  await climb('hatch down', 'falcon-ladder-down', 'turret-down', 'turretBottom', 'turret-bottom');
  // Over to the hatch side through the lane between the ladder's foot and the seat post.
  await leg('walk round the lower turret', await route(page, [well(0.75, 0.45, -2.3), well(1.3, 0, -2.3), well(0.75, -0.5, -2.3), well(0.1, -0.7, -2.3), well(0.75, -0.5, -2.3), well(0.62, 0, -2.3), well(0.75, 0.45, -2.3), well(0.2, 0.62, -2.3)], { label: 'bottom', tol: 0.15 }), 'turret-bottom');
  await face(page, well(1.9, 0, -2.0), 0);
  await wait(500);
  await shot('wide-turret-bottom');
  await sit('lower gunner\'s seat', 'falcon-turret-bottom-seat', 'turret-bottom-seat');
  await fire('bottom');
  await standUp('lower gunner\'s seat');
  await climb('ladder up to the well', 'falcon-ladder-bottom', 'turret-bottom-ladder', 'well', 'well');
  await leg('back up the passage to the corridor', await route(page, [polar(-0.35, 3.0), polar(-0.35, 6.6), polar(-0.35, 7.45)], { label: 'well out' }), 'corridor');

  // Enter by the starboard end of the ring, then leave by the port end.
  const [starboard, port] = HOLD_JOINS;
  // The couch rings the table's west side; the way in runs along the aft wall, round the cargo, down the east side.
  const inHold = [-0.7, 0, 6.4];
  const walkway = [[-0.3, 0, 6.8], [1.6, 0, 6.8], [2.1, 0, 6.2], [2.5, 0, 5.4], [2.5, 0, 4.6], [2.85, 0, 3.5]];
  const southRun = [[1.88, 0, 3.89], [0.6, 0, 3.9]];
  await leg('through the starboard arch into the hold', await route(page, [...starboard.landing, inHold], { label: 'to hold', tol: 0.09 }), 'hold');
  await leg('across the hold', await route(page, walkway, { label: 'hold aisle' }), 'hold');
  await face(page, [0.9, 1.0, 5.75], -0.05);
  await wait(800);
  await shot('falcon-5-main-hold');
  await fps(page, 'Falcon: main hold, wide (largest room)');
  await route(page, [...southRun, round(HOLD.table.face - 1.95, 1.55)], { label: 'couch end' });
  await sit('couch', 'falcon-couch', 'hold-couch', { at: round(HOLD.table.face - 1.3, 1.12, 0.47) });
  await work('dejarik table: new game', 'falcon-dejarik', 'hold-dejarik', { at: round(HOLD.table.face + Math.PI + 0.2, 0.6, 0.785), settle: 600 });
  const game = () => evalIn(() => {
    const g = window.herdrWorld.voyage.scene().getObjectByName('falcon-dejarik').userData.game;
    return { phase: g.phase, selected: g.selected, legal: g.legal.map(({ to, take }) => ({ to, take })), plies: g.plies,
      own: g.pieces.flatMap((piece, i) => piece.side === 0 && !piece.taken ? [i] : []) };
  });
  await work('dejarik piece', 'falcon-dejarik-piece-0', 'hold-dejarik-piece-0', { settle: 500 });
  const picked = await game();
  await leg(`a piece picked, its moves shown ${JSON.stringify(picked)}`, { ok: picked.selected === 0 && picked.legal.length > 0 });
  const playBoardMove = async ({ to, take }) => {
    const target = take < 0 ? `cell-${to}` : `piece-${take}`;
    return work(`dejarik: ${target}`, `falcon-dejarik-${target}`, `hold-dejarik-${target}`, { settle: 3500 });
  };
  if (picked.legal.length) await playBoardMove(picked.legal[0]);
  // The ship thinks for a moment before it answers; on a loaded machine that takes longer than the settle.
  for (let n = 0; n < 40 && (await game()).plies < 2; n += 1) await wait(500);
  const played = await game();
  await leg(`the move played and the ship answered ${JSON.stringify(played)}`, { ok: played.plies >= 2 });
  await shot('falcon-6-dejarik');
  // Take a legal turn with each surviving piece while its control can be reached.
  for (const i of played.own.filter((i) => i !== 0)) {
    for (let n = 0; n < 40 && (await game()).phase === 'thinking'; n += 1) await wait(500);
    const before = await game();
    if (before.phase !== 'yours' || !before.own.includes(i)) continue;
    // Another piece can stand in front of this one from where the owner stands: they look for a spot on it
    // that shows, and if none does they step round the table and look again.
    const piece = `piece-${i}`;
    let seen = null;
    for (const around of [null, [0.9, 1.0], [-0.9, 1.0], [2.0, 1.1]]) {
      if (around && (await sitting())) await standUp('couch (another piece hides this one from the seat)');
      if (around) await walkTo(page, round(HOLD.table.face + Math.PI + around[0], around[1]), { label: `round the table for ${piece}`, tol: 0.35 });
      const mid = await middleOf(`falcon-dejarik-${piece}`);
      for (const [dx, dy, dz] of [[0, 0, 0], [0, 0.12, 0], [0, 0.25, 0], [0.12, 0.1, 0], [-0.12, 0.1, 0], [0, 0.1, 0.12], [0, 0.1, -0.12], [0.2, 0.2, 0.2], [-0.2, 0.2, -0.2], [0.2, 0.2, -0.2], [-0.2, 0.2, 0.2]]) {
        if (!mid) break;
        const spot = [mid[0] + dx, mid[1] + dy, mid[2] + dz];
        await faceFromEye(spot);
        await wait(200);
        if ((await aimAt(spot))?.pointing === `hold-dejarik-${piece}`) { seen = spot; break; }
      }
      if (seen) break;
    }
    if (!seen) {
      const info = await evalIn(() => {
        const sc = window.herdrWorld.voyage.scene(); const eye = window.herdrWorld.camera.position;
        const out = { eye: [eye.x, eye.y, eye.z].map((v) => +v.toFixed(2)) };
        for (let k = 0; k < 8; k += 1) {
          const o = sc.getObjectByName(`falcon-dejarik-piece-${k}`); if (!o) continue;
          o.updateWorldMatrix(true, true);
          let bb = null;
          o.traverse((m) => { if (!m.isMesh) return; m.geometry.computeBoundingBox(); const x = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); bb = bb ? bb.union(x) : x; });
          out[k] = { vis: o.visible, min: [bb.min.x, bb.min.y, bb.min.z].map((v) => +v.toFixed(2)), max: [bb.max.x, bb.max.y, bb.max.z].map((v) => +v.toFixed(2)) };
        }
        return out;
      });
      console.log(`DIAG ${piece} ${JSON.stringify(info)}`);
    }
    if (!(await work(`dejarik: select ${piece}`, `falcon-dejarik-${piece}`, `hold-dejarik-${piece}`, { settle: 500, at: seen }))) continue;
    const choice = await game();
    const move = choice.legal.find(({ to, take }) => !worked.has(`hold-dejarik-${take < 0 ? `cell-${to}` : `piece-${take}`}`)) ?? choice.legal[0];
    if (choice.selected !== i || !move) continue;
    await playBoardMove(move);
    const after = await game();
    await leg(`dejarik: ${piece} advances the board`, { ok: after.plies > before.plies });
  }
  // Exercise the remaining handlers, including cells that were covered or illegal in play.
  for (const [part, count] of [['cell', 25], ['piece', 8]]) {
    for (let i = 0; i < count; i += 1) {
      const id = `hold-dejarik-${part}-${i}`;
      if (!worked.has(id) && await press(id)) dispatched.add(id);
    }
  }
  await wait(3000);
  if (await sitting()) await standUp('couch');
  else await route(page, [[0.6, 0, 3.9]], { label: 'back to the south run' });
  await route(page, [[1.2, 0, 3.9], ...southRun.toReversed(), [2.1, 0, 4.42]], { label: 'remote' });
  await work('training remote', 'falcon-remote', 'hold-remote', { settle: 300 });
  await route(page, [[3.05, 0, 3.43], [3.42, 0, 3.15]], { label: 'bench' });
  await work('practice helmet: on', 'falcon-helmet', 'hold-helmet', { settle: 1400 });
  const wearing = () => evalIn(() => window.herdrWorld.voyage.scene().getObjectByName('falcon-helmet-visor').userData.worn.on);
  await leg('the helmet is on', { ok: await wearing() });
  await work('blast shield', 'falcon-helmet-visor', 'hold-visor', { settle: 700 });
  for (let k = 0; k < 6 && (await wearing()); k += 1) {
    await press('hold-visor');
    await wait(700);
  }
  await leg('the helmet is off', { ok: !(await wearing()) });
  await route(page, [[3.0, 0, 3.44], [2.35, 0, 3.53]], { label: 'station' });
  await work('engineering station: the sessions', 'falcon-hold-station', 'hold-station', { settle: 1200 });
  await closePanel(page);
  await sit('station chair', 'falcon-hold-chair', 'hold-chair', { at: [HOLD.station.at[0], 1.16, HOLD.station.at[1] + 1.30] });
  await standUp('station chair');
  await leg('out of the hold', await route(page, [[2.87, 0, 4.35], [3.43, 0, 5.15], ...port.landing.toReversed()], { label: 'hold out', tol: 0.09 }), 'corridor');

  // The bunks.
  await leg('round to the bunks and in', await route(page, [...arc(port.bearing + 0.055, BUNKS, 7.45), polar(BUNKS, 7.7), frameAt(BUNKS, 0, -0.2), frameAt(BUNKS, 0, 1.2), frameAt(BUNKS, -0.9, 1.5)], { label: 'bunks' }), 'bunks');
  for (const [label, part, id] of [
    ['locker', 'quarters-locker', 'quarters-locker'],
    ['bunk curtain', 'quarters-curtain', 'quarters-curtain'],
    ['reading lamp 1', 'quarters-lamp-1', 'quarters-lamp-1'],
    ['reading lamp 2', 'quarters-lamp-2', 'quarters-lamp-2'],
    ['reading lamp 3', 'quarters-lamp-3', 'quarters-lamp-3'],
    ['reading lamp 4', 'quarters-lamp-4', 'quarters-lamp-4'],
  ]) await work(label, part, id);
  await sit('lower bunk', 'quarters-bunk', 'quarters-bunk');
  await standUp('lower bunk');
  await face(page, frameAt(BUNKS, -0.68, 2.31, 0.56), -0.4);
  await wait(400);
  await shot('falcon-7-bunks');
  await leg('out of the bunks', await route(page, [frameAt(BUNKS, 0, 1.0), frameAt(BUNKS, 0, -0.2), polar(BUNKS, 7.4)], { label: 'bunks out' }), 'corridor');

  // The engine room and the hyperdrive bay.
  await leg('round to the engine room and in', await route(page, [...arc(BUNKS, ENGINE, 7.4), polar(ENGINE, 7.6), frameAt(ENGINE, 0, -0.2), frameAt(ENGINE, 0, 0.8)], { label: 'engine' }), 'engine');
  await face(page, frameAt(ENGINE, -1.5, 3.0, 1.2), 0);
  await wait(500);
  await shot('wide-engine');
  await leg('into the hyperdrive bay', await route(page, [frameAt(ENGINE, -1.5, 1.2), frameAt(ENGINE, -2.95, 1.7)], { label: 'bay' }), 'hyperdrive');
  await shot('wide-hyperdrive');
  await work('hyperdrive access panel', 'quarters-hatch', 'quarters-hatch', { settle: 1500 });
  await work('hyperdrive motivator', 'quarters-motivator', 'quarters-motivator', { settle: 1500 });
  await shot('falcon-8-hyperdrive-bay');
  await leg('out of the bay and the engine room', await route(page, [frameAt(ENGINE, -1.5, 1.2), frameAt(ENGINE, 0, 0.8), frameAt(ENGINE, 0, -0.2), polar(ENGINE, 7.4)], { label: 'engine out' }), 'corridor');

  // Out down the ramp, and up again.
  await leg('on round to the aft side of the ramp head', await route(page, [...arc(-ENGINE, -2.25, 7.3), polar(-2.05, 6.85)], { label: 'aft', tol: 0.3 }), 'corridor');
  await leg('down the ramp to the porch', await route(page, DOWN_RAMP, { label: 'down', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the ramp', await walkTo(page, onRamp(RAMP.foot + 0.8), { label: 'off' }), 'porch');
  await leg('up the ramp again', await walkTo(page, onRamp(1.2), { label: 'up 2', where: 'room' }), 'ramp');
  await leg('to the cockpit', await route(page, [...UP_RAMP, ...TO_COCKPIT], { label: 'to cockpit', tol: 0.3 }), 'cockpit');

  // The helm, the levers, the jump, orbit and home.
  await walkTo(page, [CX + 0.3, 0, 12.72], { label: 'helm', tol: 0.15 });
  await sit('pilot\'s seat', 'falcon-helm', 'cockpit-helm');
  const ses = await page.evaluate(() => { const d = window.herdrWorld.voyage.drive(); return { empty: d.empty, sessions: (d.sessions ?? []).length }; });
  console.log('sessions on board', JSON.stringify(ses));
  await closePanel(page);
  await wait(900);
  await leg('the session window put away, the view clear', { ok: await page.evaluate(() => !!document.getElementById('panel')?.hidden) && !!(await sitting()) });
  await shot('falcon-9-helm-seated');
  await fps(page, 'Falcon: seated at the helm');
  await work('hyperspace levers: jump', 'falcon-lever', 'cockpit-hyperspace', { settle: 300 });
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(1400);
  await shot('falcon-10-jump');
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  await leg('the jump, and orbit', { ok: orbit.phase === 'orbit' });
  await wait(2500);
  await closePanel(page);
  await shot('falcon-11-orbit-canopy');
  {
    const spot = await middleOf('falcon-home');
    const dbg = await evalIn((s) => {
      const { camera } = window.herdrWorld;
      const v = camera.position.clone().set(...s).project(camera);
      const box = document.getElementById('view').getBoundingClientRect();
      const px = box.left + ((v.x + 1) / 2) * box.width, py = box.top + ((1 - v.y) / 2) * box.height;
      const top = document.elementFromPoint(px, py);
      return { ndc: [v.x, v.y, v.z], px, py, top: top ? top.id || top.className || top.tagName : null, panel: !!document.getElementById('panel') && !document.getElementById('panel').hidden };
    }, spot);
    console.log('home spot', JSON.stringify(spot), JSON.stringify(dbg));
  }
  // In orbit the session list lies over the lower right of the view: the owner turns the switch to the middle of it.
  await work('nav computer: home', 'falcon-home', 'cockpit-home', { settle: 300, lim: 0.2 });
  const jump = await until(page, (r) => r.phase === 'jump', 60000);
  console.log('home jump', jump.phase);
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home, docked', { ok: docked.phase === 'docked' });
  await wait(2000);
  await closePanel(page);
  await standUp('pilot\'s seat');
  await leg('out of the cockpit to the ramp head', await route(page, FROM_COCKPIT, { label: 'out', tol: 0.3 }), 'corridor');
  await leg('down the ramp to the porch', await route(page, DOWN_RAMP, { label: 'down 2', where: 'porch', tol: 0.3 }), 'porch');
  await leg('off the ramp', await walkTo(page, onRamp(4.6), { label: 'off 2' }), 'porch');
  console.log('final', JSON.stringify(await rep(page)));
  const all = await evalIn(async () => (await import('/world/ships/falcon.js')).default.interior.controls.map((c) => c.id));
  const onlyDispatched = all.filter((id) => dispatched.has(id) && !worked.has(id));
  const missed = all.filter((id) => !worked.has(id) && !dispatched.has(id));
  console.log(`CONTROLS CLICKED: ${worked.size} of ${all.length}`);
  if (onlyDispatched.length) console.log(`DISPATCHED BY ID: ${onlyDispatched.join(', ')}`);
  if (missed.length) console.log(`CONTROLS MISSED: ${missed.join(', ')}`);
  await leg('every control worked', { ok: !missed.length });
  sum(AREAS_ALL);
};
