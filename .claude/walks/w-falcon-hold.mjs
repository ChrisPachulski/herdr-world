// The Millennium Falcon's main hold (hold.js), walked with held keys: up the ramp, round the ring
// corridor to the starboard arch and in, across the hold, then every control the hold has, each
// pointed at from where the owner would stand and worked: sit on the couch, start a game of
// dejarik, make a move and see the ship answer, stand, let the remote fire, put the helmet on and
// take it off, the station's sessions, sit in the station's chair and stand; out by the port arch.
// Frame rate once in the corridor and once in the hold, with draw calls and triangles. Pictures of
// each step. Every point comes from world/ships/falcon/plan.js in the lane and the route is the one
// w-falcon.mjs walks, so the walk follows the plan as it changes.
// If no bridge berths a Falcon, one is berthed in this page only (walk-with-berth.mjs) first.
//   PORT=<port> UNCAP=1 node run.mjs "" w-falcon-hold.mjs <dir>
import { rep, route, polar, legs, fps, board, closePanel, face } from './common.mjs';
import { berth } from './walk-with-berth.mjs';
import path from 'node:path';

const { HOLD, HOLD_JOINS, RING } = await import(path.join(process.env.LANE, 'world/ships/falcon/plan.js'));
const arc = (a0, a1, r, step = 0.25) => { const out = []; const n = Math.ceil(Math.abs(a1 - a0) / step); for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r)); return out; };
const HEAD = [-6.6, 0, -1.15];
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], HEAD];
const TABLE = [HOLD.table.at[0], 0, HOLD.table.at[1]];
const round = (b, r, y = 0) => [TABLE[0] + r * Math.sin(b), y, TABLE[2] + r * Math.cos(b)];
const [STARBOARD, PORT] = HOLD_JOINS;
const IN_HOLD = [-0.7, 0, 6.4];
// The couch rings the table's west side; the way in runs along the aft wall, round the cargo, down the east side.
const WALKWAY = [[-0.3, 0, 6.8], [1.6, 0, 6.8], [2.1, 0, 6.2], [2.5, 0, 5.4], [2.5, 0, 4.6], [2.85, 0, 3.5]];
const SOUTH_RUN = [[1.88, 0, 3.89], [0.6, 0, 3.9]];

export default async ({ page, wait, shot, press, point, where, evalIn }) => {
  // A Falcon to board: the bridge's, or one berthed in this page only.
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  await wait(1500);
  if (!(await evalIn(() => window.herdrWorld.sorties.list().some((s) => s.id === 'falcon')))) {
    await berth(page, 'falcon');
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => s.id === 'falcon' && s.state === 'docked'), null, { timeout: 120000 });
    console.log('berthed a Falcon in this page');
  }
  const { leg, sum } = legs(page, 'falcon');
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
  // Turn the feet to a spot, pitching from the eye.
  const faceFromEye = (spot) => evalIn((a) => {
    const f = window.herdrWorld.voyage.drive().feet;
    const eye = window.herdrWorld.camera.position;
    f.yaw = Math.atan2(-(a[0] - f.x), -(a[2] - f.z));
    f.pitch = Math.atan2(a[1] - eye.y, Math.hypot(a[0] - eye.x, a[2] - eye.z));
  }, spot);
  // Afoot, turn to a part; seated, turn the head to it from the edge of the view. Point the hand
  // at it and click where it is on screen. The leg fails when the hand finds another control or
  // none; nothing is then worked by its id.
  const work = async (label, part, id, { at = null, settle = 900 } = {}) => {
    const spot = at ?? (await middleOf(part));
    if (spot && !(await where()).sitting) await faceFromEye(spot);
    else if (spot) await bringIntoView(spot);
    await wait(250);
    let got = spot ? (await aimAt(spot)) ?? (await point(part)) : await point(part);
    // The training remote drifts on its own: an owner aiming at it, or past it while it floats in
    // the way, waits a moment and aims again.
    for (let k = 0; k < 5 && got?.pointing !== id && (id === 'hold-remote' || got?.pointing === 'hold-remote'); k += 1) {
      await wait(500);
      const again = await middleOf(part);
      got = again ? (await aimAt(again)) ?? (await point(part)) : await point(part);
    }
    const pointed = got?.pointing ?? null;
    const clicked = pointed === id && !!got?.screen;
    if (clicked) await page.mouse.click(...got.screen);
    await wait(settle);
    await leg(`${label} (pointing ${pointed})`, { ok: clicked });
    return clicked;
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

  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  // Boarding sets the owner down inside at the foot of the ramp (boardingSpot in floorplan.js).
  await leg('boarded, at the foot of the ramp', { ok: true }, 'ramp');
  await leg('up the ramp to its head', await route(page, UP_RAMP, { label: 'head', tol: 0.3 }), 'ramp');
  await leg('into the corridor', await route(page, [polar(-1.5, 6.8), polar(-1.3, 7.45)], { label: 'fore', tol: 0.3 }), 'corridor');
  await leg('round the corridor to the starboard arch', await route(page, arc(-1.3, -0.35, RING.mid), { label: 'ring' }), 'corridor');
  await face(page, polar(STARBOARD.bearing - 0.9, RING.mid, 1.5), 0);
  await wait(800);
  await shot('h1-ring-corridor');
  await fps(page, 'Falcon: ring corridor by the hold arch');
  await leg('through the starboard arch into the hold', await route(page, [...STARBOARD.landing, IN_HOLD], { label: 'to hold', tol: 0.09 }), 'hold');
  await leg('across the hold', await route(page, WALKWAY, { label: 'hold aisle' }), 'hold');
  await face(page, [0.9, 1.0, 5.75], -0.05);
  await wait(800);
  await shot('h2-hold-wide');
  await fps(page, 'Falcon: main hold, wide');

  // The couch: from beside its forward end, sit; from the seat, a new game, a piece, a move.
  await route(page, [...SOUTH_RUN, round(HOLD.table.face - 1.95, 1.55)], { label: 'couch end' });
  await sit('couch', 'falcon-couch', 'hold-couch', { at: round(HOLD.table.face - 1.3, 1.12, 0.47) });
  await shot('h3-seated-couch');
  await work('dejarik table: new game', 'falcon-dejarik', 'hold-dejarik', { at: round(HOLD.table.face + Math.PI + 0.2, 0.6, 0.785), settle: 600 });
  const game = () => evalIn(() => {
    const g = window.herdrWorld.voyage.scene().getObjectByName('falcon-dejarik').userData.game;
    return { phase: g.phase, selected: g.selected, legal: g.legal.map(({ to, take }) => ({ to, take })), plies: g.plies };
  });
  console.log('game', JSON.stringify(await game()));
  await work('dejarik piece', 'falcon-dejarik-piece-0', 'hold-dejarik-piece-0', { settle: 500 });
  const picked = await game();
  await leg(`a piece picked, its moves shown ${JSON.stringify(picked)}`, { ok: picked.selected === 0 && picked.legal.length > 0 });
  if (picked.legal.length) {
    const { to, take } = picked.legal[0];
    const target = take < 0 ? `cell-${to}` : `piece-${take}`;
    await work(`dejarik: ${target}`, `falcon-dejarik-${target}`, `hold-dejarik-${target}`, { settle: 3500 });
  }
  // The ship thinks for a moment before it answers; on a loaded machine that takes longer than the settle.
  for (let n = 0; n < 40 && (await game()).plies < 2; n += 1) await wait(500);
  const played = await game();
  await leg(`the move played and the ship answered ${JSON.stringify(played)}`, { ok: played.plies >= 2 });
  await shot('h4-dejarik-played');
  await standUp('couch');

  // The remote, the helmet on and off.
  await route(page, [[1.2, 0, 3.9], ...SOUTH_RUN.toReversed(), [2.1, 0, 4.42]], { label: 'remote' });
  await work('training remote', 'falcon-remote', 'hold-remote', { settle: 300 });
  await shot('h5-remote');
  await route(page, [[3.05, 0, 3.43], [3.42, 0, 3.15]], { label: 'bench' });
  await work('practice helmet: on', 'falcon-helmet', 'hold-helmet', { settle: 1400 });
  const wearing = () => evalIn(() => window.herdrWorld.voyage.scene().getObjectByName('falcon-helmet-visor').userData.worn.on);
  await leg('the helmet is on', { ok: await wearing() });
  await shot('h6-helmet-on');
  // A click while a bolt closes in is a block; one between bolts takes the helmet off. The shield
  // covers the whole view, so a click anywhere on it is the owner's click.
  await work('blast shield', 'falcon-helmet-visor', 'hold-visor', { settle: 700 });
  for (let k = 0; k < 6 && (await wearing()); k += 1) {
    await press('hold-visor');
    await wait(700);
  }
  await leg('the helmet is off', { ok: !(await wearing()) });

  // The station: the sessions, then its chair.
  await route(page, [[3.0, 0, 3.44], [2.35, 0, 3.53]], { label: 'station' });
  await work('engineering station: the sessions', 'falcon-hold-station', 'hold-station', { settle: 1200 });
  await shot('h7-station-sessions');
  await closePanel(page);
  await sit('station chair', 'falcon-hold-chair', 'hold-chair', { at: [HOLD.station.at[0], 1.16, HOLD.station.at[1] + 1.30] });
  // Sitting opens the latest session's window over the view (voyage.js onSit) once the session is
  // fetched; the owner puts it away with Esc, which leaves them seated.
  const windowUp = () => evalIn(() => { const p = document.getElementById('panel'); return !!p && !p.hidden; });
  for (let i = 0; i < 12 && !(await windowUp()); i += 1) await wait(250);
  await closePanel(page);
  await leg('seated at the station, the window put away', { ok: !(await windowUp()) && (await sitting()) === 'hold-chair' });
  await shot('h8-seated-station');
  await standUp('station chair');
  await leg('out of the hold by the port arch', await route(page, [[2.87, 0, 4.35], [3.43, 0, 5.15], ...PORT.landing.toReversed()], { label: 'hold out', tol: 0.09 }), 'corridor');
  console.log('report', JSON.stringify(await rep(page)));
  sum(['ramp', 'corridor', 'hold']);
};
