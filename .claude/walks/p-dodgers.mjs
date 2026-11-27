// Matched shots of Duck Dodgers' rocket as it is built now: one picture of our ship for each frame
// of the reference board (refs/dodgers/board.md). Berth and lift shots use the actual berth craft.
// The clean space angles use a gear-up hull lit in the ship's own cruise effect. Bridge flight
// views are taken during the actual jump, with the normal helm aim in 43.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-dodgers.mjs <shots dir>      (OUT=<dir> for <NN>.png)
//   ONLY=01,02,25 ...                                                     only those frames
import path from 'node:path';
import { mkdir, copyFile } from 'node:fs/promises';
import { rep, until, closePanel } from './common.mjs';
import { berthHere } from './w-dodgers.mjs';

const OUT = process.env.OUT || path.join(process.env.HOME, 'herdr-ships', 'dodgers', 'ours');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const want = (nn) => !ONLY || ONLY.has(nn);
const W = 1280, H = 720;                                // the frames' 16:9
const SPACE = new Set(['02', '04', '05', '06', '07', '08', '09', '10', '11', '40', '45', '46']);
const CRUISE = ['24', '43'];

// Every frame has a place of ours now: the rooms the series shows are all built (decks.js, chambers.js).
export const MISSING = {};

///////////////
// The hull's axes
///////////////

// The series' ship axes laid on ours: forward f along +z from the body's middle, dorsal u along
// +y from its axis, flank s along +x. A point and a direction in those terms, in the hull's metres.
const MID = [3.6, 2.6];                                 // the body's axis over the deck, and its middle along it
const point = ([f, u = 0, s = 0]) => [s, MID[0] + u, MID[1] + f];
const along = ([f, u, s]) => [s, u, f];
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// A camera `dist` from `look` (ship terms), off the flank `side` (+1 or -1), `az` radians toward
// the nose and `el` toward the dorsal; its head toward the dorsal, then turned `roll` radians
// about the line of sight (positive turns the picture clockwise).
function orbit({ look, side = 1, az = 0, el = 0, dist, roll = 0, fov, lift = 0 }) {
  const d = norm(along([Math.cos(el) * Math.sin(az), Math.sin(el), side * Math.cos(el) * Math.cos(az)]));
  const target = point(look);
  const at = target.map((v, i) => v + dist * d[i]);
  const view = d.map((v) => -v);
  let up = along([0, 1, 0]);
  up = norm(cross(cross(view, up), view));
  const right = cross(view, up);
  const c = Math.cos(roll), s = Math.sin(roll);
  up = up.map((v, i) => c * v - s * right[i]);
  return { at, look: target, up, fov, lift };
}

// Each hull frame: where the camera stands against the series' ship, read off the frame.
const HULL = [
  ['01', orbit({ look: [4.5, 0], side: -1, az: 0.05, el: -0.02, dist: 8, fov: 50 })],                 // the flank close, nose running off right
  ['02', orbit({ look: [-0.7, 0.75], side: 1, az: 0.25, el: -0.06, dist: 31, fov: 38 })],              // low profile with the amber bowl in sight
  ['04', orbit({ look: [-0.6, -0.28], side: 1, az: 0.67, el: -0.78, dist: 30, roll: 0.42, fov: 45 })], // forward underside, both bowls
  ['05', orbit({ look: [-2, 0.5], side: 1, az: -0.5, el: -0.2, dist: 32, fov: 40 })],                // three-quarter from below the flank and behind, small, nose left
  ['06', orbit({ look: [-8.0, 0.45, 2.78], side: 1, az: -1.49, el: 0.24, dist: 5.9, fov: 62 })],      // from astern along the pylon
  ['07', orbit({ look: [-6.7, 0.40, 2.9], side: 1, az: 1.04, el: 0.33, dist: 5.9, fov: 62 })],        // the forward amber bowl and pylon root
  ['08', orbit({ look: [0, 0], side: -1, az: 0.1, el: -1.05, dist: 30, fov: 45 })],                  // from below, the nose to the right
  ['09', orbit({ look: [3.0, -2.27], side: -1, az: 0.36, el: -0.38, dist: 2.9, fov: 45 })],           // turret, well and stalk
  ['10', orbit({ look: [3.65, -2.63], side: -1, az: Math.PI / 2, el: -0.46, dist: 4.75, roll: 0.24, fov: 47 })], // head-on below the well, with both pods and trails
  ['11', orbit({ look: [-9.6, 1.57, 1.63], side: 1, az: -0.7, el: 0.16, dist: 3.4, fov: 50 })],        // strake section clear of the nacelle
  ['13', orbit({ look: [9.5, 0], side: -1, az: 0.6, el: -0.2, dist: 10, fov: 55 })],                 // the bow close, from ahead and below
  ['45', orbit({ look: [-5.6, 1.38], side: 1, az: 0.72, el: 0.02, dist: 12.3, fov: 55 })],              // the rear flank with the glass, fin, pylon and amber bowl
  ['46', orbit({ look: [0, 0.3], side: -1, az: 0.5, el: -0.1, dist: 22, fov: 45 })],                  // the whole ship at speed, nose right, three-quarter from ahead and below
  ['40', orbit({ look: [-3, 0.8], side: 1, az: -0.7, el: 0.2, dist: 20, fov: 50 })],                 // rear three-quarter: the fin, the nacelles, the body running off forward
];

// The rooms, in the rooms' metres (plan.js): the camera's place, what it looks at, the field of view,
// and the area the owner stands in so its zone is drawn. The bridge's window faces +z, the console
// ring r 4.1 to 4.95 in front; the rooms behind run on one deck (the passage at z -7.95, the port
// bay at x 8.5, the briefing room at (3, -16.5), the core and the cargo hold at z -27).
const ROOM = [
  ['14', 'bridge', { at: [0, 3.9, -3.6], look: [0, 0.5, 1.0], fov: 80 }],
  ['15', 'bridge', { at: [0, 4.3, -1.2], look: [0, 0, 0], fov: 95 }],
  ['16', 'bridge', { at: [0.5, 3.0, -2.0], look: [0, 0, 1.0], fov: 90 }],
  ['17', 'bridge', { at: [0.3, 1.9, 3.2], look: [0, 1.4, -2], fov: 70 }],
  ['18', 'bridge', { at: [0.41, 1.36, -3.26], look: [0, 1.58, -5.4], fov: 73 }],
  ['19', 'bridge', { at: [0.5, 1.6, -2.4], look: [0, 1.6, -4.8], fov: 50 }],
  ['20', 'bridge', { at: [0.9, 0.5, -2.3], look: [0, 1.9, -4.8], fov: 75 }],
  ['21', 'bridge', { at: [-1.8, 1.65, -0.8], look: [0.6, 1.0, 1.2], fov: 70 }],
  ['22', 'bridge', { at: [0.75, 1.7, -0.85], look: [0.25, 1.15, 1.6], fov: 65 }],
  ['23', 'bridge', { at: [-0.5, 1.6, 0.8], look: [1.4, 1.1, 4.3], fov: 65 }],
  ['25', 'bridge', { at: [0.54, 1.69, 0.25], look: [0, 1.99, 3.55], fov: 61 }],
  ['26', 'bridge', { at: [0.24, 1.85, 0.96], look: [0, 2.64, 3.25], fov: 57 }],
  ['27', 'bridge', { at: [0.4, 1.5, 1.2], look: [-1.2, 1.25, 4.3], fov: 62 }],
  ['28', 'bridge', { at: [1.9, 1.7, -0.8], look: [1.95, 1.0, 1.05], fov: 60 }],
  ['29', 'bridge', { at: [0, 1.6, 0.9], look: [0.4, 1.1, 4.3], fov: 65 }],
  ['30', 'bridge', { part: 'dodgers-radar', back: 0.9, rise: 0.55, fov: 50 }],
  ['31', 'bridge', { part: 'dodgers-radar-sweep', back: 0.55, rise: 0.9, fov: 45 }],
  ['32', 'bridge', { at: [0.6, 1.5, 2.4], look: [1.4, 1.1, 4.3], fov: 55 }],
  ['33', 'bridge', { at: [1.99, 1.49, 0.36], look: [0.15, 1.01, -0.2], fov: 54 }],
  ['34', 'briefing', { at: [-0.5, 1.7, -17.2], look: [7.2, 1.4, -16.5], fov: 70 }],
  ['35', 'briefing', { at: [1.2, 1.7, -19.4], look: [3.0, 1.0, -16.5], fov: 65 }],
  ['36', 'transporter', { at: [-8.0, 1.66, -7.95], look: [-13.0, 1.36, -7.95], fov: 56 }],
  ['37', 'core', { at: [9.38, 2.05, -24.03], look: [8.5, 2.04, -27], up: [0.19, 0.98, 0], fov: 73 }],
  ['38', 'portbay', { at: [7.23, 1.71, -7.05], look: [9.85, 2.00, -9.7], fov: 78 }],
  ['39', 'cargo', { at: [3.7, 1.4, -26.4], look: [-0.5, 0.86, -27.15], fov: 60 }],
  ['41', 'bridge', { at: [0, 1.5, 2.8], look: [0, 1.3, -3], fov: 60 }],
  ['42', 'bridge', { at: [-2.2, 1.6, 2.6], look: [0.5, 2.2, 3.0], fov: 70 }],
  ['44', 'bridge', { at: [1.2, 1.6, 0.2], look: [1.95, 1.1, 1.05], fov: 55 }],
];

export default async ({ page, wait, shot, press, evalIn, stand }) => {
  await mkdir(OUT, { recursive: true });
  let stacks = 0;
  page.on('pageerror', (e) => { if (stacks++ < 2) console.log('STACK', String(e.stack).split('\n').slice(0, 5).join(' | ')); });
  const taken = [];
  const snap = async (nn, settle = 420) => {
    await wait(settle);
    const file = await shot(`p${nn}`);
    await copyFile(file, path.join(OUT, `${nn}.png`));
    taken.push(nn);
  };

  console.log('berth', JSON.stringify(await berthHere(page)));
  await page.setViewportSize({ width: W, height: H });
  await page.addStyleTag({ content: 'body * { visibility: hidden !important; } #view { visibility: visible !important; }' });

  // The camera for a shot, applied just before the windows and the frame are drawn: in the hull's
  // metres ('ship', moved with the hull wherever it is) or the room's ('room'), the hangar drawn in
  // place of the room when asked ('hangar'), the other ships hidden when asked ('alone').
  await evalIn(async (withSpace) => {
    const world = window.herdrWorld;
    const s = world.sorties.list().find((e) => e.id === 'dodgers' && e.state === 'docked');
    window.__craft = world.sorties.craft(s.key).craft;
    window.__key = s.key;
    window.__others = world.sorties.list().filter((e) => e.key !== s.key).map((e) => world.sorties.craft(e.key)?.craft).filter(Boolean);
    window.__shot = null;
    const cam = world.camera;
    window.__shotFov = cam.fov;
    window.__shotFar = cam.far;
    if (withSpace) {
      const [{ THREE }, { buildShip, hideGround, setGear }, { create }, { engines }] = await Promise.all([
        import('/storyboard/rig.js'), import('/world/ships/index.js'),
        import('/world/ships/dodgers/flight.js'), import('/world/ships/dodgers/hull.js'),
      ]);
      const space = create({ outbound: false });
      const craft = buildShip('dodgers');
      setGear(craft, 1);
      hideGround(craft);
      space.scene.add(craft, new THREE.HemisphereLight('#DAEDFF', '#738393', 2.0));
      const key = new THREE.DirectionalLight('#FFF3D8', 2.2);
      key.position.set(-6, 10, 13);
      const bounce = new THREE.DirectionalLight('#D6F0FF', 1.05);
      bounce.position.set(1, -9, 4);
      space.scene.add(key, bounce);
      window.__space = { ...space, parts: craft.userData.parts, engines };
    }
    const apply = () => {
      const want = window.__shot;
      if (!want) return;
      const at = cam.position.clone().set(...want.at);
      const look = cam.position.clone().set(...want.look);
      const up = cam.up.clone().set(...(want.up ?? [0, 1, 0]));
      if (want.space === 'ship') {
        window.__craft.updateWorldMatrix(true, false);
        window.__craft.localToWorld(at);
        window.__craft.localToWorld(look);
        up.transformDirection(window.__craft.matrixWorld);
      }
      cam.position.copy(at);
      cam.up.copy(up).normalize();
      cam.lookAt(look);
      if (want.fov && cam.fov !== want.fov) {
        cam.fov = want.fov;
        cam.updateProjectionMatrix();
      }
      if (want.space === 'blue' && cam.far !== window.__space.depth.far) {
        cam.far = window.__space.depth.far;
        cam.updateProjectionMatrix();
      }
      cam.updateMatrixWorld();
    };
    const pre = world.voyage.prerender;
    world.voyage.prerender = (r) => {
      apply();
      return pre.call(world.voyage, r);
    };
    const render = world.renderer.render.bind(world.renderer);
    world.renderer.render = (scene, camera) => {
      if (!window.__shot || camera !== cam) return render(scene, camera);
      apply();
      if (window.__shot.space === 'blue') {
        const space = window.__space;
        space.frame(window.__shot.progress, camera);
        return render(space.scene, camera);
      }
      const hidden = window.__shot.alone ? window.__others.filter((o) => o.visible) : [];
      hidden.forEach((o) => { o.visible = false; });
      let out;
      if (!window.__shot.hangar) out = render(scene, camera);
      else {
        // The hangar in place of the room, with the hull on show: the cabin hides it while the
        // owner is in the room.
        const hull = window.__craft.userData.hull;
        const shown = hull?.visible;
        if (hull) hull.visible = true;
        out = render(world.scene, camera);
        if (hull) hull.visible = shown;
      }
      hidden.forEach((o) => { o.visible = true; });
      return out;
    };
  }, HULL.some(([nn]) => want(nn) && SPACE.has(nn)));
  const aim = (s) => evalIn((x) => { window.__shot = x; }, s);
  const free = () => evalIn(() => {
    window.__shot = null;
    const cam = window.herdrWorld.camera;
    cam.up.set(0, 1, 0);
    cam.fov = window.__shotFov;
    cam.far = window.__shotFar;
    cam.updateProjectionMatrix();
  });
  const lift = (h) => evalIn((y) => { window.__craft.position.y += y; window.__craft.updateMatrixWorld(true); }, h);

  // Outside: board to the porch and orbit the hull, the other ships hidden.
  // Boarding plays the beam's arrival only: the owner stands in the transporter room, the hull
  // hidden by the cabin. The hull shots draw the hangar in place of the room, as the flame shots do.
  await wait(2000);
  await page.click('#enter-go').catch(() => {});
  await wait(500);
  await evalIn(() => window.herdrWorld.voyage.drop('dodgers'));
  await until(page, (r) => r.where === 'room' && !r.beaming, 60000);
  await wait(1500);
  for (const [nn, s] of HULL) {
    if (!want(nn)) continue;
    if (SPACE.has(nn)) {
      const turret = nn === '09' || nn === '10';
      await evalIn(([phase, flash]) => window.__space.engines(window.__space.parts, { phase, flash }, 1.5),
        [turret ? 'orbit' : nn === '11' ? 'docked' : 'lift', nn === '10' ? 1 : 0]);
      await aim({ ...s, space: 'blue', progress: nn === '46' ? 0.54 : 0.04 });
      await snap(nn);
      continue;
    }
    if (s.lift) await lift(s.lift);
    await aim({ ...s, space: 'ship', alone: true, hangar: true });
    await snap(nn);
    if (s.lift) await lift(-s.lift);
  }
  await free();

  console.log('aboard', JSON.stringify(await rep(page)));
  const comms = ['25', '26'].filter(want);
  for (let [nn, , s] of ROOM) {
    if (!want(nn)) continue;
    if (s.part) {
      // Placed from a named part: the camera drawn back toward the room's middle and up, looking at it.
      const p = await evalIn((n) => { const o = window.herdrWorld.voyage.scene().getObjectByName(n); if (!o) return null; o.updateWorldMatrix(true, true); const v = o.getWorldPosition(o.position.clone()); return [v.x, v.y, v.z]; }, s.part);
      if (!p) { console.log('FAILED: no part', s.part); continue; }
      const l = Math.hypot(p[0], p[2]) || 1;
      s = { ...s, at: [p[0] - (p[0] / l) * s.back, p[1] + s.rise, p[2] - (p[2] / l) * s.back], look: p };
      console.log('part', s.part, JSON.stringify(p.map((v) => +v.toFixed(2))));
    }
    if (nn === comms[0]) {
      await stand([0, 0, 1.9], null);
      await press('viewscreen');
    } else {
      await stand([s.at[0], 0, s.at[2]], null);
    }
    await wait(400);
    await aim({ ...s, space: 'room' });
    await snap(nn, nn === '36' ? 1750 : 420);
    await free();
    if (nn === comms.at(-1)) await press('viewscreen');
  }

  const liftFrames = ['03', '12'];
  if (![...liftFrames, ...CRUISE].some(want)) {
    console.log('taken', taken.join(','));
    return;
  }

  // Take off normally. Capture the exterior only after the real gears have cleared the hull.
  await stand([0, 0, -0.2], null);
  await wait(500);
  await press('helm');
  await wait(1800);
  await closePanel(page);
  await page.mouse.move(W / 2, H / 2);
  await wait(1200);
  {
    await press('take-off');
    let lifted = await until(page, (r) => r.phase === 'lift', 5000);
    if (lifted.phase !== 'lift') {
      await evalIn(() => document.querySelector('#cockpit-spaces button.go:not(:disabled)')?.click());
      lifted = await until(page, (r) => r.phase === 'lift', 20000);
    }
    console.log('lift', lifted.phase);
    const flame = { hangar: true, alone: true, space: 'ship' };
    const angles = {
      '03': orbit({ look: [-2.5, 0.55], side: 1, az: 0.04, el: -0.09, dist: 24, fov: 43 }),
      '12': orbit({ look: [-1.0, 0.5], side: -1, az: 0.08, el: 0.01, dist: 30, fov: 48 }),
    };
    if (liftFrames.some(want)) {
      await page.waitForFunction(() => {
        const { sorties, voyage } = window.herdrWorld;
        return voyage.drive().phase !== 'lift' || (sorties.track(window.__key)?.state === 'outbound' &&
          window.__craft.userData.parts.landingGear.every((gear) => !gear.visible));
      }, null, { timeout: 25000 });
    }
    for (const nn of liftFrames.filter(want)) {
      if ((await rep(page)).phase !== 'lift') break;
      await aim({ ...flame, ...angles[nn] });
      await snap(nn, 120);
      await free();
    }
  }
  if (CRUISE.some(want)) {
    const cruise = await until(page, (r) => r.phase === 'jump' || r.phase === 'orbit', 55000);
    if (cruise.phase === 'jump') {
      await wait(2350);
      if (want('43')) await snap('43', 0);
      if (want('24')) {
        await aim({ at: [0, 2.04, -4.1], look: [0, 2.364, 3.1], fov: 21.5, space: 'room' });
        await snap('24', 180);
        await free();
      }
    }
  }
  console.log('taken', taken.join(','));
};
