// The Millennium Falcon's main hold (hold.js), walked with held keys: up the ramp, round the ring
// corridor to the hold's arch and in, round the room, then every control the hold has, each
// pointed at from where the owner would stand and worked: sit on the couch and stand, start a
// game of dejarik and make a move, let the remote fire, put the helmet on and take it off, the
// station's sessions, sit in the station's chair. Frame rate once in the corridor and once in the
// hold, with draw calls and triangles. Pictures of each step.
//   PORT=<port> UNCAP=1 BERTH=falcon node run.mjs "" w-falcon-hold.mjs <dir>
import { rep, walkTo, route, until, polar, legs, fps, board, closePanel, face } from './common.mjs';

const HINGE = [-4.924, 2.07, -3.467];
const OUT = [-0.98476, 0.17391];
const onRamp = (h) => [HINGE[0] + h * OUT[0], 0, HINGE[2] + h * OUT[1]];
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];
const arc = (a0, a1, r, step = 0.25) => { const out = []; const n = Math.ceil(Math.abs(a1 - a0) / step); for (let i = 1; i <= n; i++) out.push(polar(a0 + ((a1 - a0) * i) / n, r)); return out; };
const TABLE = [4.75 * Math.sin(1.62), 0, 4.75 * Math.cos(1.62)];

export default async ({ page, wait, shot, press, point, where, evalIn }) => {
  const { leg } = legs(page, 'falcon');
  const check = (label, ok, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${extra ? `: ${extra}` : ''}`);
  // Move the pointer onto the middle of a part's bounds, where the owner's hand would go (lib's
  // point() aims at the part's origin, which is a piece's feet or the couch seat's turning axis).
  // `name` may instead be a point [x, y, z] on the part, for a part whose middle is not on it
  // (the couch's seat, a ring round the table).
  const aimAt = async (name) => {
    const screen = await evalIn((n) => {
      const { voyage, camera } = window.herdrWorld;
      const project = (v) => {
        v.project(camera);
        if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
        const box = document.getElementById('view').getBoundingClientRect();
        return [box.left + ((v.x + 1) / 2) * box.width, box.top + ((1 - v.y) / 2) * box.height];
      };
      if (Array.isArray(n)) return project(camera.position.clone().set(...n));
      const o = voyage.scene().getObjectByName(n);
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
      return project(bounds.getCenter(o.position.clone()));
    }, name);
    if (!screen) return null;
    await page.mouse.move(screen[0], screen[1]);
    await wait(150);
    return { screen, pointing: (await where()).pointing };
  };
  // Point at a part as the owner does and say whether the hand found the control, then work it.
  const work = async (label, part, id, at = part) => {
    const got = (await aimAt(at)) ?? (await point(part));
    const ok = got?.pointing === id;
    check(`${label}: pointing at ${id}`, ok, JSON.stringify(got?.pointing ?? null));
    await press(id);
    await wait(500);
    return ok;
  };
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  await walkTo(page, onRamp(3.6), { label: 'foot' });
  await until(page, (r) => r.ajar >= 1, 15000);
  await leg('up the ramp', await walkTo(page, onRamp(1.2), { label: 'up', where: 'room' }), 'ramp');
  await leg('to the ramp head', await route(page, UP_RAMP, { label: 'head', tol: 0.3 }), 'ramp');
  await leg('round the corridor to the hold', await route(page, [polar(-1.3, 7.45), ...arc(-1.3, 0.55, 7.45)], { label: 'ring' }), 'corridor');
  await face(page, polar(0.9, 7.45, 1.5), 0);
  await wait(800);
  await fps(page, 'Falcon: ring corridor at the hold arch');
  await face(page, polar(0.55, 5.0, 1.4), 0);
  await wait(700);
  await shot('h1-arch-from-corridor');
  await leg('through the arch into the hold', await route(page, [polar(0.55, 6.6), polar(0.55, 5.4)], { label: 'in' }), 'hold');
  await leg('round the hold', await route(page, [polar(1.1, 3.4), polar(1.62, 3.2), polar(1.9, 3.1), polar(1.5, 3.7), polar(1.05, 3.45), polar(0.8, 4.6)], { label: 'round' }), 'hold');
  await walkTo(page, polar(0.7, 5.6), { label: 'view' });
  await face(page, polar(1.6, 2.2, 0.9), -0.05);
  await wait(800);
  await shot('h2-hold-wide');
  await fps(page, 'Falcon: main hold, wide');

  // The couch: from in front of the table, sit and stand.
  // Beside the couch's forward end, pointing at the seat near that end, clear of the board.
  const round = (b, r, y = 0) => [TABLE[0] + r * Math.sin(b), y, TABLE[2] + r * Math.cos(b)];
  await walkTo(page, round(1.62 - 1.95, 1.55), { label: 'couch end' });
  const SEAT = round(1.62 - 1.3, 1.12, 0.47);
  await face(page, SEAT);
  await wait(400);
  await work('couch', 'falcon-couch', 'hold-couch', SEAT);
  await wait(1500);
  check('seated on the couch', (await where()).sitting === 'hold-couch', JSON.stringify((await where()).sitting));
  await shot('h3-seated-couch');
  // From the couch: a new game, pick a piece, a move.
  await work('dejarik rim', 'falcon-dejarik', 'hold-dejarik', round(1.62 + Math.PI + 0.35, 0.72, 0.79));
  const game = () => evalIn(() => {
    const rim = window.herdrWorld.voyage.scene().getObjectByName('falcon-dejarik');
    const g = rim.userData.game;
    return { phase: g.phase, selected: g.selected, legal: g.legal.map((m) => m.to), plies: g.plies };
  });
  console.log('game', JSON.stringify(await game()));
  await work('dejarik piece', 'falcon-dejarik-piece-0', 'hold-dejarik-piece-0');
  const picked = await game();
  check('a piece picked with its moves shown', picked.selected === 0 && picked.legal.length > 0, JSON.stringify(picked));
  if (picked.legal.length) await work('dejarik cell', `falcon-dejarik-cell-${picked.legal[0]}`, `hold-dejarik-cell-${picked.legal[0]}`);
  await wait(3500);
  const played = await game();
  check('the move played and the ship answered', played.plies >= 2, JSON.stringify(played));
  await shot('h4-dejarik-played');
  await page.keyboard.press('Escape');
  await wait(1200);
  check('stood up from the couch', !(await where()).sitting);

  // The remote, the helmet on and off.
  await walkTo(page, polar(0.98, 4.6), { label: 'remote' });
  const remoteAt = await evalIn(() => {
    const o = window.herdrWorld.voyage.scene().getObjectByName('falcon-remote');
    return [o.position.x, o.position.y, o.position.z];
  });
  await face(page, remoteAt);
  await wait(300);
  await work('remote', 'falcon-remote', 'hold-remote');
  await wait(150);
  await shot('h5-remote-fires');
  await walkTo(page, polar(1.05, 3.45), { label: 'bench' });
  await face(page, polar(0.93, 2.6, 0.5));
  await wait(400);
  await work('helmet', 'falcon-helmet', 'hold-helmet');
  await wait(1200);
  const worn = await evalIn(() => window.herdrWorld.voyage.scene().getObjectByName('falcon-helmet-visor').userData.worn.on);
  check('helmet on', worn);
  await shot('h6-helmet-on');
  // A click while a bolt closes in is a block; one between bolts takes the helmet off.
  const wearing = () => evalIn(() => window.herdrWorld.voyage.scene().getObjectByName('falcon-helmet-visor').userData.worn.on);
  for (let k = 0; k < 6 && (await wearing()); k += 1) {
    await press('hold-visor');
    await wait(700);
  }
  check('helmet off', !(await wearing()));

  // The station: the sessions, then its chair.
  await walkTo(page, polar(2.05, 3.3), { label: 'station' });
  await face(page, polar(2.3, 3.75, 1.5));
  await wait(400);
  await work('station screen', 'falcon-hold-station', 'hold-station');
  await wait(1200);
  await shot('h7-station-sessions');
  await closePanel(page);
  await wait(500);
  await face(page, polar(2.2, 3.75, 0.5));
  await work('station chair', 'falcon-hold-chair', 'hold-chair');
  await wait(1500);
  check('seated at the station', (await where()).sitting === 'hold-chair', JSON.stringify((await where()).sitting));
  await shot('h8-seated-station');
  await page.keyboard.press('Escape');
  await wait(1000);
  await leg('out of the hold', await route(page, [polar(1.2, 4.6), polar(0.55, 5.4), polar(0.55, 6.6), polar(0.55, 7.45)], { label: 'out' }), 'corridor');
  console.log('report', JSON.stringify(await rep(page)));
};
