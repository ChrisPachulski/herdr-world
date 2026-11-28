// The key that brings up a box must not type itself into it (the owner, 2026-11-27: an "f" landed
// in the reply box on opening a space at the cockpit, on every ship). Walks to the Falcon's helm,
// points at the pilot's seat and presses the real F key, which seats the owner and opens the latest
// session's window with its reply box focused, then reads the box. H at the helm does not show it:
// it seats the owner after the key is done with. Its helpers are w-falcon.mjs's.
//   PORT=<port> UNCAP=1 node run.mjs "" falcon-f-leak.mjs <dir>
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
  await page.waitForFunction(() => !!window.herdrWorld?.sorties, null, { timeout: 60000 });
  await wait(1500);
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
  await route(page, UP_RAMP, { label: 'head', tol: 0.3 });
  await route(page, TO_COCKPIT, { label: 'to cockpit', tol: 0.3 });
  await walkTo(page, [CX + 0.3, 0, 12.72], { label: 'helm', tol: 0.15 });
  const spot = await middleOf('falcon-helm');
  await faceFromEye(spot);
  await wait(300);
  const got = await aimAt(spot);
  console.log('pointing', got?.pointing);
  await page.keyboard.press('KeyF');
  await wait(2500);
  const r = await evalIn(() => ({ seated: window.herdrWorld.voyage.drive?.().sitting ?? null, panel: !document.getElementById('panel').hidden, value: document.getElementById('panel-text').value, active: document.activeElement?.id }));
  console.log('FLEAK', JSON.stringify(r), r.panel && r.value.length ? 'RED: the F leaked into the reply box' : (r.panel ? 'GREEN' : 'NO PANEL'));
  await shot('fleak');
};
