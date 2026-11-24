// Pictures of the Hail Mary for the contact sheet: the boarding scene at the gantry's foot, one of
// each area (the lift car, the ride up, the airlock, the control room, the lab with Rocky's side
// lit, the dormitory), the view from the helm, the burn (the AFT CAMERA close at p 0.2, 0.5 and
// 0.95) and orbit; and the frame rate, once each, in the control room, the lab and the dormitory and
// in the Falcon's corridor, in the same page, with draw calls and triangles beside each. The cycle
// panel, the throttle, the NAV key and the coma monitor are worked by pointing at them and pressing
// F, as the owner works them, not by their ids.
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 node run.mjs "" s-hailmary.mjs <dir>/shots
//
// The berth is made here, in the page only, as w-hailmary.mjs makes it.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rep, until, key, board, closePanel, fps, aim, rates } from './common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { berth } = await import(pathToFileURL(path.join(here, 'walk-with-berth.mjs')).href);
const SHIP = 'hailmary';
const PI = Math.PI;
const CAR = 0, TOP = 19.7, CONTROL = 19.7, LAB = 16.5, DORM = 13.3, OBS = 10.1;

export default async ({ page, wait, shot, press, stand: standRaw, look, face, point, where }) => {
  // Standing somewhere takes the room a moment to draw; the picture waits for it.
  const stand = async (...a) => { const r = await standRaw(...a); await wait(1800); return r; };
  // Point at a control's part, as the owner would, and press F; say what was pointed at.
  // Standing, the head is turned a little off the part, so the cursor on it is not under the
  // crosshair (which would take the mouse's events from the view).
  const pointF = async (part, id) => {
    await aim(page, part);
    await page.evaluate(() => {
      const r = window.herdrWorld.voyage.report().cabin;
      if (!r.sitting) window.herdrWorld.voyage.drive().feet.yaw += 0.15;
    });
    await wait(300);
    const spot = await point(part);
    const pointing = spot?.pointing ?? null;
    if (pointing === id) await key(page, 'KeyF');
    console.log(`POINT ${part}: pointing ${pointing}, ${pointing === id ? 'pressed F' : 'NOT the control'}`);
    return pointing === id;
  };
  // A close picture of a part: the part's box on the screen, a little wide.
  const close = async (name, part, pad = 30) => {
    const clip = await page.evaluate(([n, p]) => {
      const { voyage, camera } = window.herdrWorld;
      const o = voyage.scene().getObjectByName(n);
      if (!o) return null;
      o.updateWorldMatrix(true, true);
      const THREE = o.position.constructor;
      const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
      const g = o.geometry;
      g.computeBoundingBox();
      const { min, max } = g.boundingBox;
      const view = document.getElementById('view').getBoundingClientRect();
      for (let i = 0; i < 8; i += 1) {
        const v = new THREE(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(o.matrixWorld).project(camera);
        const [x, y] = [view.left + ((v.x + 1) / 2) * view.width, view.top + ((1 - v.y) / 2) * view.height];
        box.x0 = Math.min(box.x0, x); box.y0 = Math.min(box.y0, y); box.x1 = Math.max(box.x1, x); box.y1 = Math.max(box.y1, y);
      }
      const x = Math.max(0, box.x0 - p);
      const y = Math.max(0, box.y0 - p);
      return { x, y, width: Math.min(view.width - x, box.x1 - box.x0 + 2 * p), height: Math.min(view.height - y, box.y1 - box.y0 + 2 * p) };
    }, [part, pad]);
    if (!clip || clip.width < 4 || clip.height < 4) return console.log(`close ${name}: ${part} not on screen`);
    const file = path.join(process.argv[4] ?? '.', `${name}.png`);
    await page.screenshot({ path: file, clip });
    console.log(`shot ${file}`);
  };
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await wait(2500);
  await shot('hm-0-boarding-porch');

  // The lift car at the deck, gate open, looking up the hull; then the ride, two thirds of the way up.
  await stand('lift', 0);
  await stand([0, CAR, 6.3], 0);
  await wait(800);
  await look([0, CAR + 3.2, 4.3], 0.35);
  await wait(800);
  await shot('hm-1-lift-car');
  await stand([0, CAR, 5.5], 0);
  await wait(300);
  await press('lift-up');
  await wait(7200);
  await face(-PI / 2 + 0.5, 0.25);
  await wait(200);
  await shot('hm-2-lift-ride');
  await until(page, (r) => !r.going, 15000);

  // The airlock, from the car's back edge, the suit on the left and the cycle panel on the right.
  await stand([0, TOP, 4.5], 0);
  await wait(1500);
  await look([0, TOP + 1.3, 2.4], 0);
  await wait(700);
  await shot('hm-3-airlock');
  await stand([0.2, TOP, 3.5], 0);
  await wait(900);
  await pointF('hm-cycle', 'cycle');
  await wait(1600);
  await shot('hm-3b-airlock-cycled');

  // The control room from beside the inner door, the screen bank and the console ahead.
  await stand([-0.4, CONTROL, 1.5], 0);
  await wait(800);
  await look([2.5, CONTROL + 1.55, -0.2], 0.02);
  await wait(1200);
  await shot('hm-4-control-room');
  await fps(page, 'Hail Mary: control room, facing the screen bank (largest area)');
  await stand([0.2, CONTROL, -0.4], 0);
  await wait(600);
  await look([-2.7, CONTROL + 1.3, -0.6], 0);
  await wait(900);
  await shot('hm-4b-control-aft-wall');

  // Seated at the helm.
  await press('pilot');
  await wait(2200);
  await closePanel(page);
  await wait(800);
  await shot('hm-5-seat');

  // Take off from the seat on the throttle, pointed at and pressed: the burn on the forward camera,
  // the AFT CAMERA close at three points of it, then orbit.
  if (!(await pointF('hm-throttle', 'drives'))) await key(page, 'KeyT');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('take off', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  const lit = Date.now();
  await closePanel(page);
  await page.mouse.move(640, 300);
  const BURN = 12000;
  for (const [p, name] of [[0.2, 'hm-6a-aft-p020'], [0.5, 'hm-6b-aft-p050'], [0.95, 'hm-6c-aft-p095']]) {
    const due = lit + p * BURN - Date.now();
    if (due > 0) await wait(due);
    await close(name, 'hm-aft-camera', 40);
    if (p === 0.5) await shot('hm-6-flight-burn');
  }
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  console.log('orbit', orbit.phase);
  await wait(2500);
  await closePanel(page);
  await shot('hm-7-flight-orbit');
  // The NAV key is on the left arm's keypad, down by the pilot's left hand: the head turned down
  // and left to it by holding the cursor at the view's lower left edge, as the owner looks round
  // from the seat.
  await page.mouse.move(4, 796, { steps: 8 });
  await wait(1100);
  await page.mouse.move(640, 300, { steps: 8 });
  await wait(400);
  await shot('hm-7b-seat-nav-key');
  if (!(await pointF('hm-nav-key', 'home'))) await press('home');
  const docked = await until(page, (r) => r.phase === 'docked', 150000);
  console.log('home', docked.phase);
  await wait(1500);
  await closePanel(page);
  await key(page, 'Escape');
  await wait(800);

  // The lab, the far side lit, from the ladder side toward the bench and the xenonite wall.
  await stand([-1.0, LAB, 0.9], 0);
  await wait(800);
  await press('xenonite');
  await wait(4600);
  await look([1.0, LAB + 1.2, -1.5], -0.05);
  await wait(600);
  await shot('hm-8-lab');
  await close('hm-8c-lab-rocky', 'hm-rocky-carapace', 260);
  await fps(page, 'Hail Mary: lab, Rocky lit');
  await stand([0.9, LAB, 1.2], 0);
  await wait(600);
  await look([-1.6, LAB + 0.9, -0.7], -0.1);
  await wait(800);
  await shot('hm-8b-lab-table');

  // The dormitory, from the ladder's foot toward Grace's bed between the other two.
  await stand([-1.2, DORM, 0.8], 0);
  await wait(800);
  await stand([0.5, DORM, 0.2], 0);
  await wait(600);
  if (!(await pointF('hm-coma', 'coma'))) await press('coma');
  await stand([-1.2, DORM, 0.8], 0);
  await wait(2000);
  await page.mouse.move(640, 300);
  await look([1.8, DORM + 1.0, -0.2], -0.12);
  await wait(800);
  await shot('hm-9-dormitory');
  await fps(page, 'Hail Mary: dormitory');

  // The observation room, from the ladder's foot toward the octagonal window, and the floor hatch and tally.
  await stand([-0.6, OBS, 0.6], 0);
  await wait(800);
  await stand([-0.2, OBS, -0.6], 0);
  await wait(600);
  await look([0.45, OBS + 1.3, 2.3], -0.05);
  await wait(1200);
  await shot('hm-10-observation-window');
  await fps(page, 'Hail Mary: observation room, facing the window');
  await stand([0.3, OBS, 1.4], 0);
  await wait(600);
  await look([-0.4, OBS, -0.8], -0.35);
  await wait(900);
  await shot('hm-10b-observation-hatch');

  // Off the ship, and the Falcon's corridor in the same page, for the frame rate beside it.
  await closePanel(page);
  await key(page, 'Escape');
  await wait(1500);
  const left = await until(page, (r) => r.mode === 'none', 60000).catch(() => rep(page));
  console.log('left the Hail Mary', JSON.stringify({ mode: left.mode, ship: left.ship }));
  const dropped = await page.evaluate(() => window.herdrWorld.voyage.drop('falcon', 'corridor'));
  console.log('drop falcon corridor', dropped);
  await page.waitForFunction(() => window.herdrWorld?.voyage?.report?.()?.cabin?.zone === 'ring', null, { timeout: 150000 });
  await wait(3000);
  await shot('hm-z-falcon-corridor');
  await fps(page, 'Falcon: corridor');
  const falcon = rates.find(([w]) => w === 'Falcon: corridor')?.[1]?.fps;
  for (const [w, r] of rates) console.log(`RATE ${w}: ${r.fps} fps, ${falcon ? ((100 * r.fps) / falcon).toFixed(0) : '?'}% of the Falcon corridor`);
};
