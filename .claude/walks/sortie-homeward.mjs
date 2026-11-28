// A ship heading home from orbit turns round and flies home nose first (Fault 2 of the sortie
// paths brief). The Falcon is boarded, sat at its helm, flown to orbit with T and sent home with
// the helm's home control. From the moment home is asked until the jump, every frame of the hull
// out in space is read in the page: where it is and where its nose points. Pictures are taken
// through the turn for reading frame by frame.
//
//   PORT=<port> UNCAP=1 node run.mjs "" sortie-homeward.mjs <outdir>
//
// It prints HOMEWARD PASSED when, through the return, the nose turns smoothly (never faster
// than TURN radians a second, never a jump between frames), the ship comes right round (its way
// turns through more than 120 degrees), and once the turn is done it flies nose first (the nose
// along its motion) all the way to the jump; HOMEWARD FAILED otherwise, with what failed.
import { rep, route, until, key, polar, legs, board, closePanel } from './common.mjs';
import path from 'node:path';

// The Falcon's way from its ramp to its helm (w-falcon.mjs).
const { AREAS: TUBE } = await import(path.join(process.env.LANE, 'world/ships/falcon/cockpit.js'));
const tube = TUBE[0].shapes[0].points.map(([x, z]) => [x, 0, z]);
const CX = -10.746666666666666;
const UP_RAMP = [[-7.88, 0, -0.92], [-6.83, 0, -1.11], [-6.6, 0, -1.15]];
const TO_COCKPIT = [polar(-1.5, 6.8), polar(-1.4, 7.6), ...tube.slice(1), [CX, 0, 11.8], [CX + 0.25, 0, 12.7]];

const TURN = 3;                                     // radians a second the nose may swing at most
const STEP = 0.2;                                   // radians the nose may swing between two frames at most
const ALONG = 0.3;                                  // nose along motion, once the turn is done, at the least (cosine)

export default async ({ page, wait, shot, press }) => {
  const { leg, sum } = legs(page, 'falcon');
  console.log('board', JSON.stringify(await board(page, wait, 'falcon')));
  // Boarding stands the owner at the foot of the ramp, in the room.
  await leg('up the ramp to its head', await route(page, UP_RAMP, { label: 'head', tol: 0.3 }), 'ramp');
  await leg('to the cockpit', await route(page, TO_COCKPIT, { label: 'to cockpit', tol: 0.3 }), 'cockpit');
  await press('cockpit-helm');
  await wait(1800);
  const seated = await rep(page);
  await leg(`sat at the helm (${seated.sitting})`, { ok: !!seated.sitting });
  await closePanel(page);
  await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  const orbit = await until(page, (r) => r.phase === 'orbit', 150000);
  await leg('take off with T, the jump, orbit', { ok: orbit.phase === 'orbit' });
  await wait(3000);
  await closePanel(page);
  await shot('home-0-orbit');

  // Read every frame from the press of home to the jump, in the page.
  await page.evaluate(() => {
    const world = window.herdrWorld;
    // The hull out in space: the voyage's own when it says, else the one shown in its scene.
    const craftOf = () => {
      const own = world.voyage.craft?.();
      if (own) return own;
      let found = null;
      world.voyage.scene()?.traverse((o) => { if (!found && o.userData?.parts && o.visible) found = o; });
      return found;
    };
    const frames = [];
    window.homeward = { frames, done: false };
    const start = performance.now();
    const read = () => {
      const phase = world.voyage.drive().phase;
      const craft = craftOf();
      if (craft) {
        craft.updateMatrixWorld(true);
        const e = craft.matrixWorld.elements;
        const cam = world.camera;
        const at = { x: e[12], y: e[13], z: e[14] };
        // Where it is on the screen: from -1 to 1 across and up when it is in the frame.
        const p = [at.x, at.y, at.z];
        const m = cam.matrixWorldInverse.elements;
        const q = cam.projectionMatrix.elements;
        const vx = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
        const vy = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
        const vz = m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14];
        const cx = q[0] * vx + q[4] * vy + q[8] * vz + q[12];
        const cy = q[1] * vx + q[5] * vy + q[9] * vz + q[13];
        const cw = q[3] * vx + q[7] * vy + q[11] * vz + q[15];
        frames.push({ t: (performance.now() - start) / 1000, phase, at: [at.x, at.y, at.z], nose: [e[8], e[9], e[10]], up: [e[4], e[5], e[6]], screen: cw > 0 ? [cx / cw, cy / cw] : null });
      }
      if (phase === 'jump' || phase === 'docked' || performance.now() - start > 40000) window.homeward.done = true;
      else requestAnimationFrame(read);
    };
    requestAnimationFrame(read);
  });
  await press('cockpit-home');
  for (let k = 1; k <= 12; k += 1) {
    await wait(350);
    if (await page.evaluate(() => window.homeward.done)) break;
    await shot(`home-${String(k).padStart(2, '0')}-turn`);
  }
  await page.waitForFunction(() => window.homeward.done, null, { timeout: 60000, polling: 100 });
  const frames = await page.evaluate(() => window.homeward.frames);

  // Read the frames: the way it goes and the way its nose points.
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (a) => { const l = Math.hypot(...a); return l > 1e-9 ? a.map((x) => x / l) : null; };
  const turning = frames.filter((f) => f.phase === 'lift');
  const rows = [];
  for (let i = 1; i < turning.length - 1; i += 1) {
    const a = turning[i - 1];
    const b = turning[i + 1];
    const dt = b.t - a.t;
    if (dt <= 0) continue;
    const vel = sub(b.at, a.at).map((x) => x / dt);
    const speed = Math.hypot(...vel);
    const nose = unit(turning[i].nose);
    rows.push({ t: turning[i].t, speed, way: unit(vel), nose, along: speed > 0.5 ? dot(unit(vel), nose) : null, screen: turning[i].screen });
  }
  const bad = [];
  if (rows.length < 30) bad.push(`only ${rows.length} frames of the turn were read`);
  // How fast the nose swings: between frames, and over each quarter second or more (the page's
  // clock between two frames can be a millisecond, and jitters when the machine is busy).
  let worstRate = 0;
  let worstAt = null;
  let worstStep = 0;
  let from = 0;
  for (let i = 1; i < rows.length; i += 1) {
    worstStep = Math.max(worstStep, Math.acos(Math.max(-1, Math.min(1, dot(rows[i].nose, rows[i - 1].nose)))));
    const dt = rows[i].t - rows[from].t;
    if (dt >= 0.25) {
      const rate = Math.acos(Math.max(-1, Math.min(1, dot(rows[i].nose, rows[from].nose)))) / dt;
      if (rate > worstRate) worstAt = { t: +rows[i].t.toFixed(2), speed: +rows[i].speed.toFixed(1), over: +dt.toFixed(3) };
      worstRate = Math.max(worstRate, rate);
      from = i;
    }
  }
  if (worstStep > STEP) bad.push(`the nose jumped ${worstStep.toFixed(3)} rad between two frames`);
  if (worstRate > TURN) bad.push(`the nose swung at ${worstRate.toFixed(2)} rad/s`);
  const moving = rows.filter((r) => r.way);
  const first = moving[0]?.way;
  const turned = moving.reduce((most, r) => Math.max(most, Math.acos(Math.max(-1, Math.min(1, dot(first, r.way))))), 0);
  if (turned < (2 * Math.PI) / 3) bad.push(`its way turned only ${((turned * 180) / Math.PI).toFixed(0)} degrees`);
  // The turn is done once the way has come round; from there on, nose first.
  const round = moving.findIndex((r) => Math.acos(Math.max(-1, Math.min(1, dot(first, r.way)))) > (2 * Math.PI) / 3);
  const after = round < 0 ? [] : moving.slice(round).filter((r) => r.along !== null);
  const least = after.reduce((low, r) => Math.min(low, r.along), 1);
  if (!after.length) bad.push('it never came round');
  else if (least < ALONG) bad.push(`after the turn its nose was ${least.toFixed(2)} along its motion at the worst`);
  const backward = rows.filter((r) => r.along !== null && r.along < 0).length;
  if (backward) bad.push(`${backward} frames flew tail first`);
  const seen = rows.filter((r) => r.screen && Math.abs(r.screen[0]) < 1 && Math.abs(r.screen[1]) < 1).length;
  console.log('homeward frames', JSON.stringify({ read: frames.length, turning: rows.length, worstRate: +worstRate.toFixed(2), worstAt, worstStep: +worstStep.toFixed(3), turnedDeg: +((turned * 180) / Math.PI).toFixed(0), leastAlongAfterTurn: +least.toFixed(3), tailFirst: backward, onScreen: `${seen}/${rows.length}` }));
  for (let i = 0; i < rows.length; i += Math.max(1, Math.floor(rows.length / 16))) {
    const r = rows[i];
    console.log(`  t ${r.t.toFixed(2)} s  speed ${r.speed.toFixed(1)}  nose along motion ${r.along === null ? '-' : r.along.toFixed(3)}  on screen ${r.screen ? r.screen.map((x) => x.toFixed(2)).join(',') : '-'}`);
  }
  console.log(bad.length ? `HOMEWARD FAILED: ${bad.join('; ')}` : 'HOMEWARD PASSED');
  await leg('home turned nose first', { ok: !bad.length });
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  await leg('home, docked', { ok: docked.phase === 'docked' });
  sum([]);
};
