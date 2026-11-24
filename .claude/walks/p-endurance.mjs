// The Endurance matched to her reference board: for each frame of refs/endurance/board.md, our ship
// from where that frame's camera stands, written to <outdir>/<NN>.png; then each pair, the frame left
// and ours right at one height, to <ship dir>/pairs/<NN>.jpg.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-endurance.mjs <ship dir>/ours
//
// Outside, the hull is drawn from a camera of the shot's own, placed in the hull's metres as she
// stands on her berth (+z toward the aisle and along the spine to the front Ranger, +y up, the hub
// at [0, 10, 4], module 01 at the bottom of the wheel and module 02 30 degrees round toward +x), with
// every other ship hidden for that one picture. The film only ever shows her in space, so those
// frames are drawn round her in orbit, from the system's scene; the way aboard (17) is drawn on the
// berth, the hatch shut. Every outside frame is drawn on the berth first as well, so a frame still
// has ours if the orbit is not reached. Inside, the owner stands where the frame's camera stands and
// looks where it looks, in orbit (the film's rooms are in space), and the view is drawn again from
// the live camera with no HUD over it. The seat view is from the pilot's seat in orbit, and the
// wormhole frames from it in the jump.
//
// The berth is made in this page before it loads, as walk-with-berth.mjs does. ImageMagick
// (`magick`) builds the pairs. SHIP_DIR (default ~/herdr-ships/endurance) and REFS (default
// ~/herdr-ships/refs/endurance) say where the pairs go and where the frames are.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { until, key, board, closePanel } from './common.mjs';
import { berth } from './walk-with-berth.mjs';

const SHIP = 'endurance';
const HERE = path.join(os.homedir(), 'herdr-ships');
const SHIP_DIR = process.env.SHIP_DIR || path.join(HERE, SHIP);
const REFS = process.env.REFS || path.join(HERE, 'refs', SHIP);
const OURS = path.resolve(process.argv[4] || path.join(SHIP_DIR, 'ours'));
const PAIRS = path.join(SHIP_DIR, 'pairs');

// What each of ours shows, for the label over its half; 'missing' where the ship has nothing of
// the frame and the shot is the nearest place.
const SAID = {};

// Outside, round the hull: [NN, camera, target, fov, roll in degrees, label]. Drawn in orbit, and
// on the berth first in case orbit is not reached.
const OUTSIDE = [
  ['01', [0, 10, 40], [0, 10, 4], 38, 0, 'face-on, the whole wheel'],
  ['02', [0, 10, 40], [0, 10, 4], 38, 75, 'face-on, the wheel turned'],
  ['03', [0, 10, 95], [0, 10, 4], 32, 0, 'straight along the axis, far'],
  ['04', [-6, 12, 62], [0, 10, 4], 32, 0, 'nearest: along the axis, nearer (no break-up)'],
  ['05', [60, 25, 150], [0, 10, 4], 48, 0, 'far and small'],
  ['06', [-1.5, 4.5, 9.5], [2.2, 1.9, 4.0], 62, 0, 'under the ring: modules 01 and 02, their joint'],
  ['07', [1.2, 5.0, 9.5], [0, 10, 5.0], 60, 0, 'the hub from below and in front, up the spoke'],
  ['08', [3.5, 11.5, 11], [0, 10, 5.4], 48, 0, 'the Ranger docked on the hub'],
  ['09', [0, 16, 10], [0, 8.5, 5], 58, 0, 'over the hub, the Ranger, modules either side'],
  ['10', [5.4, 11.4, 9.4], [3.0, 10, 7.0], 45, 0, 'the docked Ranger\'s nose and window field close'],
  ['11', [12.99, 2.5, 4.6], [8.31, 5.2, 4], 40, 90, 'a module side-on: the habitat\'s outer face'],
  ['12', [6.2, 4.6, -3.2], [4.05, 3.0, 2.4], 45, 0, 'an engine module\'s three nozzles, from aft, burning'],
  ['13', [-1.2, 4.8, 0.6], [-1.6, 8.2, 4.0], 55, 0, 'the hub\'s plated underside and its round port of cells'],
  ['14', [2.6, 14.6, 9.6], [0, 12, 5.3], 50, 0, 'the hub\'s junction off its fore face: its round port and arms'],
  ['15', [3.4, 6.4, 5.5], [0, 9.7, 5.35], 42, 0, 'the fore Ranger\'s ribbed docking collar on the hub\'s scale-plated panel'],
  ['16', [1.15, 8.3, 5.2], [0, 9.6, 5.4], 60, 0, 'the same collar closer: rib blocks, lip and step'],
  ['38', [120, 60, 260], [0, 10, 4], 45, 0, 'far, tiny'],
  ['41', [-6.5, 0.5, 9], [-2.2, 2.2, 4], 50, 0, 'nearest: a module and its joint close (no explosion)'],
  ['42', [-12, -2, 18], [0, 10, 4], 55, 0, 'nearest: the ring from low and wide (no wreck)'],
  ['43', [3, 6, 11], [0, 9.5, 5.5], 60, 0, 'nearest: the Ranger and a module close (no tumble)'],
  ['44', [0, 3, -16], [0, 10, 4], 50, 0, 'the hub and the craft from aft and below'],
  ['45', [-5, 12, -12], [0, 10, 4], 50, 0, 'nearest: the hub from aft above (no separation)'],
];

// On the berth only: the way aboard, the port with its hatch shut, from the stand.
const BERTHED = [
  ['17', [0.35, 10.35, -1.15], [0, 9.95, 1.4], 50, 0, 'the hatch in the Ranger\'s top from the gantry, shut'],
];

// Inside, in the room's metres (the hatch's sill at the origin, +z into the ship, +x toward the
// Ranger's nose; the ring's rooms at the floor RY along x): [NN, feet, look at, label]. Before any lid
// is worked.
const RY = -9.93;
const INSIDE = [
  ['18', [0, 0, 0.9], [0, 1.0, 2.4], "the hub's radial-ribbed hatch from the airlock, held open"],
  ['19', [0.3, 0, 1.6], [-0.6, 1.25, 0.06], 'the airlock: the hatch and its switch panel'],
  ['20', [0, 0, 3.0], [0, 0.8, 4.9], 'the docking tube to the ladder'],
  ['21', [1.2, RY, 3.2], [-4.0, RY + 1.0, 3.2], "the supply module's round hatchway toward the tunnel"],
  ['22', [-0.2, RY, 2.4], [-0.6, RY + 1.15, 0.4], "the iris door in the supply module's aft wall"],
  ['23', [0.6, RY, 3.2], [4.5, RY + 1.3, 3.2], 'through the round hatchway to the crew quarters'],
  ['24', [-8.7, RY, 1.6], [-13.0, RY + 1.4, 0.4], 'the cryo-lab wide: the beds and the bolted recesses'],
  ['26', [-11.8, RY, 2.05], [-11.8, RY + 0.6, 3.2], 'a bed close from above, lid shut'],
  ['27', [-11.8, RY, 4.9], [-11.8, RY + 1.5, 6.0], "the cryo-lab's windows"],
  ['28', [-6.0, RY, 3.6], [-7.35, RY + 0.8, 1.38], 'TARS folded beside the hatchway in the tunnel'],
  ['29', [-7.0, RY, 2.6], [-7.35, RY + 0.8, 1.38], 'TARS close'],
  ['30', [-30.6, RY, 3.6], [-32.0, RY + 1.4, 0.4], 'the comms room wide'],
  ['31', [-31.6, RY, 1.9], [-32.0, RY + 1.4, 0.4], 'the comms screen and its lamps'],
  ['32', [-23.8, RY, 4.2], [-27.7, RY + 1.4, 0.4], "the flight deck's monitor wall and desk"],
  ['33', [-5.0, RY, 3.2], [-8.0, RY + 1.0, 3.2], 'the tunnel along its round hatchways'],
  ['34', [-25.2, RY, 1.4], [-27.2, RY + 1.3, 6.0], "the flight deck's seats and teal wall"],
  ['35', [-27.6, RY, 2.2], [-29.4, RY + 1.3, 6.0], "the flight deck's hatchway toward the comms room"],
  ['36', [2.0, 0, 1.2], [4.5, 1.0, 1.2], 'the cockpit from behind the seats, the wide window'],
];
// After the lid of the second bed is worked open.
const OPENED = [
  ['25', [-11.8, RY, 1.6], [-11.8, RY + 0.7, 3.4], 'a bed, its lid open'],
];
const HELM_STAND = [2.35, 0, 0.5];

export default async ({ page, wait, stand, look, press }) => {
  mkdirSync(OURS, { recursive: true });

  // Draw the view again now from the live camera and keep it: what the owner sees, no HUD.
  const grab = async (nn) => {
    const url = await page.evaluate(() => {
      const W = window.herdrWorld;
      W.voyage.prerender(W.renderer);
      W.renderer.render(W.voyage.scene() ?? W.scene, W.camera);
      return W.renderer.domElement.toDataURL('image/png');
    });
    const file = path.join(OURS, `${nn}.png`);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
  };
  // Draw her from a camera of our own, in the hull's metres: on the berth (the hangar's scene) or in
  // orbit (the system's scene). Every other ship is hidden for the picture.
  const outside = async (nn, at, target, fov, roll, orbit = false) => {
    const burning = nn === '12';
    const url = await page.evaluate(({ id, at, target, fov, roll, orbit, burning }) => {
      const W = window.herdrWorld;
      const scene = orbit ? W.voyage.scene() : W.scene;
      if (!scene) return null;
      let craft = null;
      if (orbit) {
        scene.traverse((o) => {
          if (!craft && o.userData?.spec?.id === id && o.userData.hull) craft = o;
        });
      } else {
        const key = W.sorties.list().find((s) => s.id === id)?.key;
        craft = W.sorties.craft(key)?.craft ?? null;
      }
      if (!craft) return null;
      const hidden = [];
      scene.traverse((o) => {
        if (o !== craft && o.visible && o.userData?.spec && o.userData.hull) {
          o.visible = false;
          hidden.push(o);
        }
      });
      const Cam = W.camera.constructor;
      const V = W.camera.position.constructor;
      craft.updateWorldMatrix(true, true);
      const p = (v) => craft.localToWorld(new V(...v));
      const cam = new Cam(fov, W.camera.aspect, orbit ? 0.5 : 0.1, orbit ? 44000 : 4000);
      cam.layers.mask = W.camera.layers.mask;
      cam.up.copy(p([0, 1, 0]).sub(p([0, 0, 0])).normalize());
      cam.position.copy(p(at));
      cam.lookAt(p(target));
      cam.rotateZ((roll * Math.PI) / 180);
      cam.updateMatrixWorld();
      // The burn, for this picture only: the nozzles white-violet and their halos lit.
      const undo = [];
      if (burning) {
        craft.traverse((o) => {
          if (o.isMesh && /-nozzle$/.test(o.name)) {
            undo.push([o.material.color.getHex(), o]);
            o.material.color.set('#EEE8FF');
          }
          if (o.name === 'endurance-flame') {
            undo.push([o.visible, o, o.material.opacity]);
            o.visible = true;
            o.material.opacity = 0.9;
          }
        });
      }
      W.renderer.render(scene, cam);
      const shot = W.renderer.domElement.toDataURL('image/png');
      for (const [was, o, opacity] of undo) {
        if (o.isMesh) o.material.color.setHex(was);
        else {
          o.visible = was;
          o.material.opacity = opacity;
        }
      }
      for (const o of hidden) o.visible = true;
      return shot;
    }, { id: SHIP, at, target, fov, roll, orbit, burning });
    if (!url) {
      console.log(`  ${nn}: no Endurance found to draw${orbit ? ' in orbit' : ''}`);
      return false;
    }
    const file = path.join(OURS, `${nn}.png`);
    writeFileSync(file, Buffer.from(url.split(',')[1], 'base64'));
    console.log(`shot ${file}${orbit ? ' (orbit)' : ' (berth)'}`);
    return true;
  };
  const inside = async (list) => {
    for (const [nn, feet, target, said] of list) {
      const ok = await stand(feet);
      if (!ok) console.log(`  ${nn}: could not stand at ${JSON.stringify(feet)}`);
      await look(target);
      await wait(1500);
      await grab(nn);
      SAID[nn] = said;
    }
  };
  const sitHelm = async () => {
    await stand(HELM_STAND, -Math.PI / 2);
    await wait(300);
    await press('pilot');
    const r = await until(page, (x) => x.sitting === 'pilot', 15000);
    await closePanel(page);
    return r.sitting === 'pilot';
  };

  // Berth her in this page, and let the hangar settle.
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await page.click('#enter-go').catch(() => {});
  await wait(4000);

  // 1. On the berth: the way aboard, and every outside frame as a stand-in.
  for (const [nn, at, target, fov, roll, said] of [...BERTHED, ...OUTSIDE]) {
    await outside(nn, at, target, fov, roll);
    SAID[nn] = `${said}${BERTHED.some((b) => b[0] === nn) ? '' : ' (on the berth)'}`;
  }

  // 2. Board, in by the port, to the pilot's seat, and out: the wormhole from the seat.
  console.log('board', JSON.stringify(await board(page, wait, SHIP)));
  await closePanel(page);
  await stand('airlock');
  const inRoom = await until(page, (r) => r.where === 'room', 30000);
  console.log('in the airlock', inRoom.where);
  await closePanel(page);
  console.log('seated', await sitHelm());
  await press('launch');
  const lift = await until(page, (r) => r.phase === 'lift', 20000);
  console.log('lift', lift.phase);
  await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
  await wait(5000);
  await grab('39');
  SAID['39'] = 'from the pilot\'s seat, going in at Saturn';
  await wait(3000);
  await grab('40');
  SAID['40'] = 'from the pilot\'s seat, in the wormhole';
  const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
  console.log('orbit', orbit.phase);
  await wait(2000);
  await closePanel(page);
  await grab('37');
  SAID['37'] = 'from the pilot\'s seat, in orbit (no TARS slot)';

  // 3. Inside, room by room, in orbit.
  await key(page, 'Escape');
  await until(page, (r) => !r.sitting, 6000);
  await closePanel(page);
  await inside(INSIDE);
  await stand([-11.8, RY, 1.6]);
  await press('pod2');
  await wait(2200);
  await inside(OPENED);

  // 4. Back in the seat, EXT CAM looks outside, and round her in orbit.
  console.log('seated again', await sitHelm());
  await press('extcam');
  const out = await until(page, (r) => r.view === 'outside', 8000);
  if (out.view !== 'outside') await key(page, 'KeyV');
  await wait(2500);
  if (orbit.phase === 'orbit') {
    for (const [nn, at, target, fov, roll, said] of OUTSIDE) {
      if (await outside(nn, at, target, fov, roll, true)) SAID[nn] = `${said}, in orbit`;
    }
  }

  // 5. The pairs: the frame left, ours right, both 600 high, each labelled.
  mkdirSync(PAIRS, { recursive: true });
  const font = ['/System/Library/Fonts/Supplemental/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'].find(existsSync);
  const half = (file, label) => ['(', file, '-resize', 'x600', '-gravity', 'North', '-background', '#151515', '-splice', '0x34',
    ...(font ? ['-font', font] : []), '-fill', 'white', '-pointsize', '20', '-annotate', '+0+7', label, ')'];
  const frames = readdirSync(path.join(REFS, 'frames')).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort();
  for (const frame of frames) {
    const nn = frame.slice(0, 2);
    const ours = path.join(OURS, `${nn}.png`);
    if (!existsSync(ours)) {
      console.log(`PAIR ${nn}: no shot of ours`);
      continue;
    }
    const said = SAID[nn] ?? '';
    execFileSync('magick', [
      ...half(path.join(REFS, 'frames', frame), `${nn} reference: ${frame.slice(3, -4)}`),
      ...half(ours, `${nn} ours${said.startsWith('missing') ? '' : ':'} ${said}`),
      '+append', '-quality', '85', path.join(PAIRS, `${nn}.jpg`),
    ]);
    console.log(`PAIR ${path.join(PAIRS, `${nn}.jpg`)}`);
  }
};
