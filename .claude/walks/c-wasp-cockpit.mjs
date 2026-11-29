// The Wasp's cockpit shot for the comparison pairs and the sight checks: berthed and boarded as
// w-wasp.mjs does, out and back up the ladder onto the sill, onto the seat pan and into the seat
// with H. From the seat: the panel dark and then lit by the master, the head turned left and right
// to the intakes, and the same views again with the canopy's glass hidden (design.md section 10:
// the dark discs). Then the eye is moved to each reference frame's camera place, in the room's own
// coordinates, and the frame's shot taken with the overlays hidden; the pairs are made afterwards
// with magick from <outdir>/f<n>.png. Last, every control is pointed at with the head turned to it
// and must answer with its own id. The frame rate is measured once, seated with the master on.
//
//   LANE=<worktree> PORT=<port> UNCAP=1 node run.mjs "" c-wasp-cockpit.mjs <outdir>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { walkTo, rep, fps, closePanel, key, until } from './common.mjs';
import { docked, seat, ashore, headTo } from './w-wasp.mjs';

const SHIP = 'wasp';
const plan = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/wasp/plan.js')).href);
const { THRESHOLD, SILL, SEAT_PAN } = plan;
const mid = THRESHOLD.ship[2];

// Every control the owner must reach from the seat.
const REACHED = ['wasp-master', 'wasp-home', 'wasp-screen', 'wasp-throttles', 'wasp-canopy-lever', 'wasp-gear', 'wasp-trim', 'wasp-canopy-lock', 'wasp-panel-lights', 'wasp-radio', 'wasp-emergency'];

// Each reference frame's camera place in the room: [eye, look, vertical fov].
const FRAMES = {
  24: [[0, 2.02, 0.42], [0, 1.52, 1.25], 62],
  25: [[0.05, 2.18, -0.05], [0, 1.85, 3.0], 90],
  26: [[-0.06, 1.98, 0.40], [0.36, 1.40, 0.85], 64],
  27: [[0.06, 1.98, 0.40], [-0.36, 1.40, 0.85], 64],
  28: [[0, 1.92, 0.62], [0, 1.45, 1.25], 62],
  30: [[0, 2.03, 0.30], [0, 1.62, 3.0], 70],
  31: [[0.1, 1.95, 1.18], [0, 1.65, 0.20], 64],
  32: [[-0.2, 1.95, 0.75], [0.30, 1.85, -0.30], 70],
  34: [[0, 1.80, 0.80], [0, 1.50, 1.25], 56],
  36: [[0.05, 2.05, 0.95], [0, 1.40, -0.15], 66],
  42: [[0, 1.85, 1.30], [0, 1.80, 0.0], 60],
  43: [[-0.20, 2.10, 0.85], [-0.36, 1.25, 0.45], 66],
};

export default async ({ page, wait, shot, point }) => {
  const hide = (yes) => page.evaluate((on) => {
    const glass = window.herdrWorld.voyage.scene().getObjectByName('wasp-canopy-glass');
    if (glass) glass.visible = !on;
  }, yes);
  const turnHead = async (code, ms) => {
    await page.keyboard.down(code);
    await wait(ms);
    await page.keyboard.up(code);
    await wait(500);
  };
  const bare = async (name) => {
    const style = await page.addStyleTag({ content: 'body > *:not(#view) { visibility: hidden !important; }' });
    const file = await shot(name);
    await style.evaluate((n) => n.remove()).catch(() => {});
    return file;
  };

  console.log('docked', await docked(page));
  await seat(page);                                 // boarding ends in the seat
  await ashore(page);                               // these shots start from the deck off the port bow
  console.log('foot', JSON.stringify(await walkTo(page, [plan.LADDER.foot + 0.3, 0, mid], { label: 'foot' })));
  console.log('up', JSON.stringify(await walkTo(page, [0.42, SILL, mid], { label: 'up', where: 'room' })));
  console.log('sill', JSON.stringify(await walkTo(page, [0.42, SILL, mid], { label: 'sill' })));
  console.log('pan', JSON.stringify(await walkTo(page, [0, SEAT_PAN, 0.48], { label: 'pan', tol: 0.15 })));
  await key(page, 'KeyH');                          // H aboard: to the helm and into its seat
  await until(page, (r) => !!r.sitting, 8000);
  await page.waitForFunction(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; }, null, { timeout: 5000 }).catch(() => {});
  const seated = await rep(page);
  console.log(`${seated.sitting ? 'PASS' : 'FAIL'} seated with H from the seat pan (${seated.sitting})`);
  await closePanel(page);
  await wait(900);
  await shot('c-1-seat-dark');

  // The master on, then the panel lit.
  await page.evaluate(() => window.herdrWorld.voyage.press('wasp-master'));
  await wait(1500);
  await page.mouse.move(640, 760);
  await closePanel(page);
  await wait(1500);
  await shot('c-2-seat-lit');
  await fps(page, 'Wasp: seated, master on');
  await hide(true);
  await wait(400);
  await shot('c-3-seat-no-glass');
  await hide(false);
  await turnHead('KeyQ', 620);
  await shot('c-4-look-left');
  await hide(true);
  await wait(400);
  await shot('c-5-look-left-no-glass');
  await hide(false);
  await turnHead('KeyE', 1240);
  await shot('c-6-look-right');
  await hide(true);
  await wait(400);
  await shot('c-7-look-right-no-glass');
  await hide(false);
  await turnHead('KeyQ', 620);

  // The reference frames' views: the seat's eye moved for each and put back after. The seat sat
  // in is the plan's SEATED (the seat control's), the very object the page's module holds.
  const seatTo = (to) => page.evaluate(async (p) => {
    const { SEATED } = await import('/world/ships/wasp/plan.js');
    const { camera } = window.herdrWorld;
    const was = { eye: SEATED.eye, look: SEATED.look, fov: camera.fov };
    if (p) {
      SEATED.eye = p.eye;
      SEATED.look = p.look;
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    return was;
  }, to);
  const kept = await seatTo(null);
  await page.setViewportSize({ width: 960, height: 720 });
  for (const [n, [eye, look, fov]] of Object.entries(FRAMES)) {
    await seatTo({ eye, look, fov });
    await wait(700);
    const off = await page.evaluate((e) => window.herdrWorld.camera.position.distanceTo({ x: e[0], y: e[1], z: e[2] }), eye);
    if (off > 0.05) console.log(`FAIL frame ${n}: the eye is ${off.toFixed(2)} m from the frame's camera place`);
    await bare(`f${n}`);
  }
  await seatTo(kept);
  await page.setViewportSize({ width: 1280, height: 800 });
  await wait(600);
  await shot('c-8-seat-again');

  // Each control from the seat, pointed at with the mouse, the head turned to it as the owner turns
  // it (last, so the views above are taken with the head where the seat faces).
  for (const id of REACHED) {
    const left = await headTo(page, id);
    const got = await point(id);
    const ok = got?.pointing === id;
    const off = left ? ` ${left.yaw.toFixed(2)},${left.pitch.toFixed(2)} rad off the middle` : ' not found';
    console.log(`${ok ? 'PASS' : 'FAIL'} point ${id}: ${got?.pointing ?? 'nothing'}${got?.screen ? '' : ' (off screen)'}${ok ? '' : off}`);
    // The canopy stood open from the climb in: the lever, once pointed at, is pulled to bring it
    // down, so the lock on its rail is where the owner reaches for it.
    if (id === 'wasp-canopy-lever' && ok) {
      await page.mouse.down();
      await page.mouse.up();
      const shut = await until(page, (r) => r.ajar === 0, 8000);
      console.log(`${shut.ajar === 0 ? 'PASS' : 'FAIL'} the canopy lever, clicked, shuts the canopy (${shut.ajar})`);
    }
  }
  await page.mouse.move(640, 400);
};
