// Matched shots of the Hail Mary against the reference board's frames (refs/hailmary/board.md):
// for each frame, a camera put where it best matches that frame's view of our ship, and a pair,
// the film's frame left and ours right, the same height, each half labelled.
//
// Joined studio views hide the ground equipment. Adrian, launch and separation views use the
// live orbital hull. The interior camera follows the selected room dress and active monitors.
// Every picture is read back from the canvas without the prompt, card or session list.
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 node run.mjs "" p-hailmary.mjs <dir>/ours
//
// OURS (default ~/herdr-ships/hailmary/ours), PAIRS (~/herdr-ships/hailmary/pairs) and FRAMES
// (~/herdr-ships/refs/hailmary/frames) say where the pictures go and come from; ONLY=01,16 takes
// just those frames. The berth is made here, in the page only, as w-hailmary.mjs makes it.
import path from 'node:path';
import os from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const rig = process.env.HERDR_WORLD_RIG || (existsSync(path.join(here, 'common.mjs')) ? here : process.cwd());
const { berth } = await import(pathToFileURL(path.join(rig, 'walk-with-berth.mjs')).href);
const { until, board, closePanel, fps } = await import(pathToFileURL(path.join(rig, 'common.mjs')).href);
const SHIP = 'hailmary';
const HOME = path.join(os.homedir(), 'herdr-ships');
const OURS = process.env.OURS || process.env.OUT || path.join(HOME, SHIP, 'ours');
const PAIRS = process.env.PAIRS || path.join(HOME, SHIP, 'pairs');
const FRAMES = process.env.FRAMES || path.join(HOME, 'refs', SHIP, 'frames');
const FONT = process.env.PAIR_FONT || path.join(path.sep, 'System', 'Library', 'Fonts', 'Helvetica.ttc');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const CONTROL = 19.7, LAB = 16.5, DORM = 13.3, OBS = 10.1;   // the decks' floors (plan.js DECKS)

// What each pair says under each half: the film's frame, and our view (or what we lack).
const LABELS = {};
const want = (nn) => !ONLY || ONLY.has(nn);
const any = (...frames) => frames.some(want);
const ORBIT = ['03', '04', '05', '06', '07', '08', '10', '11', '12', '13', '15', '16', '27', '45'];

async function adrian(page) {
  // Set the test destination on the browser's copy of the berth as it reads the event stream.
  await page.addInitScript(() => {
    const descriptor = Object.getOwnPropertyDescriptor(EventSource.prototype, 'onmessage');
    Object.defineProperty(EventSource.prototype, 'onmessage', {
      ...descriptor,
      set(handler) {
        descriptor.set.call(this, (event) => {
          const fleet = window.herdrWorld.fleet;
          const update = fleet.update;
          fleet.update = (state) => {
            const result = update.call(fleet, state);
            for (const machine of state.machines) {
              for (const workspace of machine.workspaces) {
                if (workspace.ship !== 'hailmary') continue;
                workspace.system = 'adrian';
                workspace.custom = { planet: { name: 'Adrian', kind: 'haze', hue: 108, ring: null }, sky: { hue: 108 } };
              }
            }
            return result;
          };
          try {
            handler(event);
          } finally {
            fleet.update = update;
          }
        });
      },
    });
  });
}

export default async ({ page, wait, stand, look: turnTo, press, where }) => {
  mkdirSync(OURS, { recursive: true });
  mkdirSync(PAIRS, { recursive: true });
  await page.setViewportSize({ width: 1280, height: 720 });           // the frames are 16:9
  await berth(page, SHIP);
  if (any(...ORBIT)) await adrian(page);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  const key = await page.evaluate((id) => window.herdrWorld.sorties.list().find((s) => s.id === id).key, SHIP);
  await wait(2500);

  // The next picture the world draws with its own camera is drawn instead from the camera asked for
  // in window.__shot, and read back at once. `only`: the berthed hull alone, its ground equipment and
  // everything round it hidden, on black. `main`: the world's own camera as it stands.
  await page.evaluate(async () => {
    const { THREE } = await import('/storyboard/rig.js');
    const w = window.herdrWorld;
    const r = w.renderer;
    const draw = r.render.bind(r);
    const cam = new w.camera.constructor(50, 16 / 9, 0.1, 4000);
    const keyLight = new THREE.DirectionalLight('#FFE8D0', 2.7);
    const rimFill = new THREE.AmbientLight('#CBD5DD', 0.11);
    const worldPoint = (craft, p) => craft.localToWorld(new THREE.Vector3(...p));
    r.render = (s, c) => {
      const q = window.__shot;
      if (!q || c !== w.camera) return draw(s, c);
      const craft = q.orbit ? s.children.find((o) => o.userData.spec?.id === 'hailmary')
        : q.only ? w.sorties.craft(q.only)?.craft : null;
      if (q.orbit && !craft) return draw(s, c);
      const basis = (q.probe && craft?.getObjectByName(q.probe)) || craft;
      window.__shot = null;
      cam.aspect = w.camera.aspect;
      cam.fov = q.fov ?? w.camera.fov;
      cam.near = q.near ?? w.camera.near;
      cam.far = q.far ?? w.camera.far;
      if (q.main) {
        cam.position.copy(w.camera.position);
        cam.quaternion.copy(w.camera.quaternion);
      } else {
        const up = q.up ?? [0, 1, 0];
        if (basis) {
          basis.updateWorldMatrix(true, true);
          cam.position.copy(worldPoint(basis, q.eye));
          cam.up.copy(worldPoint(basis, up).sub(worldPoint(basis, [0, 0, 0]))).normalize();
          cam.lookAt(worldPoint(basis, q.look));
        } else {
          cam.position.set(...q.eye);
          cam.up.set(...up);
          cam.lookAt(...q.look);
        }
        if (q.spin) cam.rotateZ((-q.spin * Math.PI) / 180);   // the picture turned counterclockwise by spin degrees
        if (q.pan) {
          cam.translateX(q.pan[0]);
          cam.translateY(q.pan[1]);
        }
      }
      cam.updateProjectionMatrix();
      const attitude = craft?.quaternion.clone();
      if (q.limb !== undefined && q.orbit) {
        const radius = w.voyage.drive().planet?.radius;
        const center = craft.getWorldPosition(new THREE.Vector3());
        if (radius && center.length() > radius) {
          const edge = Math.asin(radius / center.length()) + q.limb;
          const down = new THREE.Vector3(0, -Math.sin(edge), -Math.cos(edge)).applyQuaternion(cam.quaternion);
          const turn = new THREE.Quaternion().setFromUnitVectors(down, center.clone().negate().normalize());
          craft.quaternion.premultiply(turn);
          craft.updateMatrixWorld(true);
          cam.position.sub(center).applyQuaternion(turn).add(center);
          cam.quaternion.premultiply(turn);
        }
      }
      cam.updateMatrixWorld();
      const hidden = [];
      const kept = { background: s.background, fog: s.fog };
      if (q.only) {
        const own = new Set();
        craft?.traverse((o) => own.add(o));
        s.traverse((o) => {
          if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !own.has(o) && o.visible) hidden.push(o);
        });
        craft?.traverse((o) => {
          if (o.userData.ground && o.visible) hidden.push(o);
        });
        for (const o of hidden) o.visible = false;
        s.background = null;
        s.fog = null;
      }
      if (q.rim) s.traverse((o) => {
        if (o.isLight && o.visible) {
          hidden.push(o);
          o.visible = false;
        }
      });
      if (q.rim) s.add(rimFill);
      if (q.light && craft) {
        keyLight.position.copy(worldPoint(craft, q.light));
        keyLight.target.position.copy(worldPoint(craft, [0, 8, 0]));
        keyLight.color.set(q.tint ?? '#FFE8D0');
        keyLight.intensity = q.power ?? 2.7;
        s.add(keyLight, keyLight.target);
      }
      try {
        draw(s, cam);
        q.data = r.domElement.toDataURL('image/png');
        window.__done = q;
      } finally {
        for (const o of hidden) o.visible = true;
        s.background = kept.background;
        s.fog = kept.fog;
        if (attitude && q.limb !== undefined) {
          craft.quaternion.copy(attitude);
          craft.updateMatrixWorld(true);
        }
        s.remove(keyLight, keyLight.target, rimFill);
      }
    };
  });

  // Take the picture asked for and write it as ours/<nn>.png.
  const snap = async (nn, q) => {
    await page.evaluate((x) => {
      window.__done = null;
      window.__shot = x;
    }, q);
    await page.waitForFunction(() => window.__done, null, { timeout: 30000 });
    const data = await page.evaluate(() => {
      const d = window.__done.data;
      window.__done = null;
      return d;
    });
    const file = path.join(OURS, `${nn}.png`);
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
  };

  // Eye and look are in hull metres, transformed in the frame being recorded.
  const hull = async (nn, label, { orbit = false, fov = 35, ...pose }) => {
    LABELS[nn] = label;
    if (!want(nn)) return;
    await snap(nn, { ...pose, orbit, fov, near: 0.13, far: orbit ? undefined : 3000, only: orbit ? null : key });
  };

  // A named part's middle, in the room.
  const part = (name) => page.evaluate((n) => {
    const o = window.herdrWorld.voyage.scene()?.getObjectByName(n);
    if (!o) return null;
    o.updateWorldMatrix(true, true);
    const v = o.getWorldPosition(o.position.clone());
    if (o.geometry) {
      o.geometry.computeBoundingBox();
      o.geometry.boundingBox.getCenter(v).applyMatrix4(o.matrixWorld);
    }
    return [v.x, v.y, v.z];
  }, name);
  const add = (a, b) => a.map((v, i) => v + b[i]);

  // Inside: the feet stood at `feet` (a floor of the plan) and turned toward `look`, so the zones
  // and lamps there are the ones drawn (toward `aim` instead, when the way there is through a hatch
  // the feet must look into); then the picture from `eye` toward `look`.
  const room = async (nn, label, { feet = null, aim = null, eye, look, fov = 60, spin = 0, up = null, settle = 900 }) => {
    LABELS[nn] = label;
    if (!want(nn)) return;
    if (feet && !await stand(feet)) throw new Error(`Hail Mary frame ${nn} has no floor at ${feet.join(', ')}`);
    await turnTo(aim ?? look);
    await wait(settle);
    await snap(nn, { eye, look, fov, spin, up, near: 0.03, far: 600 });
  };

  ///////////////
  // Outside, the berthed hull alone
  ///////////////

  // Keep the drive, tank tips and docking mouth registered across the long views.
  await hull('01', 'shoulders, crew spine and exposed drive machinery', { eye: [10, 8, 35], look: [0, 9.65, 0], spin: -85, fov: 36, pan: [0, 1.8], light: [7, 20, 8], power: 2.9 });
  await hull('02', 'distant three-quarter with foreshortened radiator faces', { eye: [47, 68, 45], look: [0, 9.5, 0], spin: -77, fov: 26, pan: [17, 4], light: [-14, 28, 22] });
  await hull('09', 'three barrels, foil bands and recessed end fittings', { eye: [25, 24, 9], look: [0, 14.4, 0], spin: 8, fov: 26, light: [16, 26, 6] });
  await hull('14', 'axial rim light on the radiator trusses', { eye: [2.7, 40, 2.2], look: [0, 4, 0], up: [0, 0, -1], spin: -16, fov: 25, light: [5, -15, 9], power: 4.3, rim: true });

  const exterior = (nn, label, pose) => hull(nn, label, { ...pose, orbit: true });
  const phase = async (name) => {
    const state = await until(page, (r) => r.phase === name, 130000);
    if (state.phase !== name) throw new Error('Hail Mary did not reach ' + name);
  };
  const orbitView = async (on) => {
    const status = await page.evaluate(() => window.herdrWorld.voyage.report().view);
    if ((status === 'outside') !== on) {
      // take-off leaves the session panel open (its element is fixed, so closePanel cannot see it), and the view key does nothing while it is
      for (let k = 0; k < 3 && await page.evaluate(() => { const p = document.getElementById('panel'); return !!p && !p.hidden && getComputedStyle(p).display !== 'none'; }); k += 1) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(400);
      }
      await closePanel(page);
      await page.keyboard.press('KeyV');
    }
    await page.waitForFunction((view) => window.herdrWorld.voyage.report().view === view, on ? 'outside' : 'inside');
  };
  const use = async (id) => {
    if (!await press(id)) throw new Error('Hail Mary shot control unavailable: ' + id);
  };
  const depart = async () => {
    await use('drives');
    const stillDocked = await page.evaluate(() => window.herdrWorld.voyage.drive().phase === 'docked');
    if (stillDocked) {
      const takeOff = page.locator('#cockpit-spaces button.go:enabled:visible').first();
      if (!await takeOff.count()) throw new Error('Hail Mary has no ready destination in the browser berth');
      await takeOff.click();
    }
  };
  const story = async (name) => page.evaluate((value) => {
    const scene = window.herdrWorld.voyage.scene();
    if (value) scene.userData.hailmaryStory = value;
    else delete scene.userData.hailmaryStory;
  }, name);
  const orbitState = (state) => page.waitForFunction((condition) => {
    const scene = window.herdrWorld.voyage.scene();
    const craft = scene?.children.find((o) => o.userData.spec?.id === 'hailmary');
    const hull = craft?.userData.parts.exterior;
    if (!hull) return false;
    if (condition === 'extended') return hull.separation === 1;
    if (condition === 'joined') return hull.separation === 0;
    if (condition === 'near dock') return hull.probes[0].age > 1.35 && hull.probes[0].age < 1.85;
    return hull.probes.slice(0, 3).every(({ age, craft: probe, dock, fins }) => age !== null
      && age < 4.2 && probe.position.distanceTo(dock) > 1.0 && fins.every((fin) => fin.scale.y > 0.88));
  }, state, { timeout: 20000 });
  const standUp = async () => {
    for (let i = 0; i < 3 && (await where()).sitting; i += 1) {
      await page.keyboard.press('Escape');
      await wait(350);
    }
    if ((await where()).sitting) throw new Error('Hail Mary shot could not stand from the helm');
  };

  ///////////////
  // Aboard: the gantry, the airlock, the control room
  ///////////////

  const inside = [...Array(29).keys()].map((i) => String(i + 16).padStart(2, '0'));
  if (inside.some(want) || any(...ORBIT)) {
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    await stand('lift', 0);
    await stand([0, 0, 5.5], 0);
    await wait(800);
    await press('lift-up');
    await wait(1500);
    await until(page, (r) => !r.going && Math.abs(r.feet?.[1] - 19.7) < 0.1, 30000);
    await wait(1200);
    await room('17', 'round gold lock above the dark crystalline landing sleeve', { feet: [0, CONTROL, 4.92], eye: [0.18, 19.82, 5.81], look: [0.06, 20.75, 4.15], fov: 82, spin: 5 });
    await stand([0.2, CONTROL, 3.5], 0);
    await use('cycle');
    await wait(1350);
    await room('18', 'the octagon and loose floor ladder inside the dark toothed entry', { feet: [0.31, OBS, -0.98], eye: [0.27, 11.37, -1.34], look: [0.36, 11.21, 2.23], fov: 83 });
    if (want('18') && typeof fps === 'function') {
      await stand([0.45, OBS, 1.2]);
      await turnTo([0.45, 11.4, 2.3]);
      await wait(600);
      await fps(page, 'Hail Mary observation window');
    }
    await stand([0.2, CONTROL, 3.5], 0);
    await story('control-early');
    await room('19', 'inner hatch ring and early console drum', { feet: [0.18, CONTROL, 3.5], eye: [0.30, 20.77, 3.56], look: [-0.04, 20.79, -0.33], fov: 103, spin: 10 });
    await room('20', 'overhead consoles and articulated screen inside the bolted ring', { feet: [0.18, CONTROL, 3.5], eye: [0.32, 20.79, 3.55], look: [0.42, 21.07, -0.19], fov: 103, spin: -17 });
    await story('control');
    await room('23', 'chair and raised amber pod inside the hatch ring', { feet: [0.18, CONTROL, 3.5], eye: [0.35, 20.75, 3.59], look: [0.18, 20.77, -0.75], fov: 104 });
    await story('control-early');
    await room('21', 'padded seat and continuous harness against the dark hatch', { feet: [0.46, CONTROL, -0.42], eye: [0.42, 20.96, -0.98], look: [-0.38, 20.59, -0.11], fov: 71 });
    await room('22', 'side bolsters, pivot rails and round right-hand display', { feet: [0.59, CONTROL, 0.48], eye: [-1.05, 20.55, -0.72], look: [-0.14, 20.53, -0.36], fov: 76 });
    await story('control-flight');
    await room('24', 'three green flight plots and amber keys beside the chair', { feet: [0.56, CONTROL, 0.57], eye: [0.07, 21.18, -0.43], look: [0.04, 21.25, -1.50], fov: 78 });
    await story('control-early');
    LABELS['25'] = 'the NAVIGATION screen close';
    if (want('25')) {
      const nav = (await part('hm-navigation')) ?? [2.5, 21.55, -1.25];
      await room('25', LABELS['25'], { feet: [1.05, CONTROL, -0.5], eye: add(nav, [0.85, -0.12, 0.7]), look: nav, fov: 40 });
    }
    await room('26', 'joystick-side view of the display stack and POWER TRANSFER', { feet: [0.4, CONTROL, 0.35], eye: [0.42, 20.79, 0.01], look: [0.13, 20.85, -1.29], fov: 70 });

    if (any(...ORBIT)) {
      await stand([0.57, CONTROL, 0.52], 0);
      await use('pilot');
      await wait(800);
      if (any('10', '11', '12', '15')) {
        await use('beetles');
        if (!any('10', '12')) {
          await wait(350);
          await use('beetles');
          await wait(350);
          await use('beetles');
        }
      }
      await depart();
      if (want('45')) {
        await phase('drop');
        await exterior('45', 'live arrival burn over Adrian', { eye: [5.9, 9.5, 8.3], look: [0.2, 0.63, 0], spin: -69, fov: 47, light: [6, 5, 10], tint: '#76AB57', power: 0.4, limb: -0.12 });
      }
      await phase('orbit');
      const planet = await page.evaluate(() => window.herdrWorld.voyage.drive().planet?.name);
      if (planet !== 'Adrian') throw new Error('Expected Adrian, reached ' + planet);

      if (any('10', '11', '12', '15')) {
        await orbitView(true);
        if (any('10', '12')) {
          await orbitState('near dock');
          await exterior('12', 'ribbed crew skin, seated Beetle and first release', { eye: [4.4, 6.08, -2.6], look: [0.9, 6.04, -0.59], spin: -88, fov: 56, light: [11, 13, -8] });
          await exterior('10', 'crew cylinder, rung collar and marked plating', { eye: [5.1, 5.9, -3.1], look: [0.62, 5.83, -0.34], spin: -89, fov: 47, light: [14, 10, -8] });
          if (any('11', '15')) {
            // Finish the current launch cycle and queue the first three together for the next orbit.
            await orbitView(false);
            await use('home');
            await phase('docked');
            for (let i = 0; i < 3; i += 1) {
              await use('beetles');
              await wait(330);
            }
            await depart();
            await phase('orbit');
            await orbitView(true);
          }
        }
        if (any('11', '15')) {
          await orbitState('three clear');
          await exterior('11', 'three launched Beetles clear of the hull', { eye: [11.3, 7.0, 1.8], look: [2.55, 6.80, -1.9], spin: -85, fov: 56, light: [12, 14, -12] });
          await exterior('15', 'Beetle lens, ribbed belt and deployed rods', { probe: 'hm-beetle-paul', eye: [0.75, 1.05, 0.91], look: [0, -0.07, 0], up: [0, 0, 1], spin: 17, fov: 45, light: [14, 12, -12] });
        }
      }
      await orbitView(true);
      await exterior('03', 'tank bundle and radiator crossing above Adrian', { eye: [48, 88, -32], look: [0, 9.5, 0], spin: 69, fov: 27, light: [8, 14, -6], tint: '#93B672', power: 0.9, limb: 0.075 });
      await exterior('04', 'aft spar roots and inward elbows above Adrian', { eye: [11, -14, 21], look: [0, 5.55, 0], spin: -83, fov: 44, light: [-5, -12, 8], tint: '#77B066', power: 1.2, limb: -0.10 });
      if (want('05')) {
        await orbitView(false);
        await story('tank-cut');
        await orbitView(true);
        await exterior('05', 'orange tank incision and falling sparks above Adrian', { eye: [12, 6.1, 15.7], look: [1.6, 8.55, 1.15], spin: 108, fov: 50, light: [-4, 1, 15], tint: '#7AB578', power: 0.78, limb: -0.09 });
        await orbitView(false);
        await story(null);
        await orbitView(true);
      }
      await exterior('06', 'three-quarter tank shoulders and collar joints over Adrian', { eye: [10, -13, 21], look: [0, 8, 0], spin: -54, fov: 45, pan: [2.5, 0.6], light: [6, 16, 18], tint: '#B8C3A0', power: 1.2, limb: 0.14 });
      await exterior('13', 'recessed docking bracing, couplings and both dishes', { eye: [8.0, 25.1, -3.5], look: [0.18, 17.8, 0], spin: -90, fov: 42, light: [7, 25, -4], tint: '#A3CC80', power: 1.45 });

      if (any('07', '08')) {
        await orbitView(false);
        await use('centrifuge');
        await orbitView(true);
        await orbitState('extended');
        await exterior('07', 'full centrifuge extension at the side bearing', { eye: [-7, 14, -48], look: [0, 14.5, 0], spin: 102, fov: 40, light: [-15, 24, -18] });
        await exterior('08', 'turned crew column and twin tethers seen past the aft rails', { eye: [32, -3, -6], look: [0, 13.5, 0], spin: 88, fov: 38, light: [18, 15, -12] });
        await orbitView(false);
        await use('centrifuge');
        await orbitView(true);
        await orbitState('joined');
      }
      await orbitView(false);
      LABELS['27'] = 'seated view with active hull feed, red lamps and key strips';
      if (want('27')) await snap('27', { main: true });
      await standUp();
      await room('16', 'closed inner hatch in orbit with recessed porthole', { feet: [0.31, CONTROL, 3.62], eye: [0, 20.79, 4.015], look: [0, 20.79, 2.65], fov: 84 });
    }

    ///////////////
    // The lab
    ///////////////

    await story(null);
    await room('28', 'lab aisle and lit service racks beyond the frame', { feet: [0.18, LAB, 1.04], eye: [-0.29, 17.80, 1.40], look: [0.08, 17.77, -4.10], fov: 58 });
    await room('29', 'glovebox ports, sleeves, instruments and sample rack', { feet: [-0.41, LAB, -1.0], eye: [-0.86, 17.75, -1.36], look: [1.15, 17.75, -0.95], fov: 54 });
    await room('33', 'all six breeder chambers, duct and extinguisher', { feet: [-0.2, LAB, -1.40], eye: [0.30, 17.64, -1.20], look: [-1.2, 17.64, -1.20], fov: 67 });
    if (any('30', '31', '32', '34', '35', '36')) {
      await stand([-0.37, LAB, -1.97], -Math.PI / 2);
      if (any('30', '31')) {
        await use('lab-layout');
        await room('30', 'floor pod and the lit service racks behind it', { feet: [-0.35, LAB, 0.27], eye: [-0.58, 17.77, 0.76], look: [-0.10, 17.54, -3.4], fov: 56 });
        await room('31', 'Rocky and the clear floor pod, bags and whiteboard', { feet: [-0.70, LAB, -3.04], eye: [-0.46, 17.65, -3.91], look: [0.14, 17.17, -2.48], fov: 63 });
        await stand([-0.37, LAB, -1.97], -Math.PI / 2);
        await wait(330);
      }
      if (!any('30', '31')) {
        await use('lab-layout');
        await wait(360);
      }
      await use('lab-layout');
      await use('xenonite');
      await room('32', 'microscope optics beside backlit xenonite', { feet: [-0.51, LAB, -1.11], eye: [-0.43, 17.94, -2.18], look: [0.60, 17.68, -1.70], fov: 61 });
      await room('34', 'irregular clear facets beyond the lab threshold', { feet: [0.16, LAB, 1.57], eye: [0.06, 17.71, 1.39], look: [0.05, 17.69, -2.74], fov: 62 });
      await room('35', 'reflected light on xenonite beside the toothed side hatch', { feet: [-0.62, LAB, -1.58], eye: [-0.64, 17.82, -1.77], look: [0.58, 17.59, -2.66], fov: 74 });
      if (want('36')) {
        await story('lab-tube');
        await room('36', 'from inside the amber bore, through its open throat past the stool', { feet: [-0.19, 16.575, -5.55], eye: [-0.22, 17.56, -5.82], look: [0.1, 17.51, -2.55], fov: 84 });
        await story(null);
      }
    }

    ///////////////
    // The Medical Bay and the Observation Room
    ///////////////

    await room('41', 'Medical Bay ladder against the blue straps and pale quilt', { feet: [0.55, DORM, -0.19], eye: [0.65, 14.69, -0.4], look: [-0.19, 14.51, 1.7], fov: 61 });
    await room('42', 'lab whiteboard and extinguisher framed in the grated bore', { feet: [0.16, LAB, 1.4], aim: [-0.6, 15.7, 1.3], eye: [-0.72, 15.82, 0.97], look: [-0.46, 17.52, 2.07], up: [0, 0, -1], fov: 70 });
    await room('43', 'down from the blue FWD lip into the nested rings and grating', { feet: [-0.56, LAB, 0.47], aim: [-0.6, 14.8, 1.3], eye: [-0.6, 17.42, 1.2], look: [-0.26, 14.25, 1.51], up: [-0.8, 0, 0.6], fov: 93 });
    await room('44', 'physical observation monitor with the live CAM. 1 recording legend', { feet: [0.29, OBS, 0.89], eye: [0.84, 11.56, 0.92], look: [1.52, 11.55, 0.89], fov: 42 });
    if (any('37', '38', '39', '40')) {
      await stand([0.45, DORM, 0], 0);
      await story('medical');
      await room('37', 'berth wall and extended bed from the gold entry', { feet: [0.43, DORM, 0.91], eye: [0.36, 14.78, 2.85], look: [-0.46, 14.36, -2.2], fov: 84 });
      await use('coma');
      await wait(850);
      await room('38', 'physical WC.4 monitor with the cool live Medical Bay feed and bezel', { feet: [0.43, DORM, 0.29], eye: [0.72, 14.96, 0.19], look: [1.44, 14.93, 0.21], fov: 43 });
      await room('39', 'care arm, open fingers and separate examination lamp', { feet: [0.47, DORM, -0.9], eye: [0.86, 14.48, -1.76], look: [-0.46, 14.65, -2.57], fov: 67 });
      await story('medical-warm');
      await room('40', 'amber Medical Bay looking down across the berth recesses', { feet: [0.71, DORM, -1.0], eye: [0.99, 15.52, -1.4], look: [-0.63, 13.91, -2.59], fov: 81, spin: 77 });
      await story(null);
    }
    console.log('where', JSON.stringify(await where()));
  }

  ///////////////
  // The pairs
  ///////////////

  const frames = readdirSync(FRAMES).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort();
  const font = existsSync(FONT) ? ['-font', FONT] : [];
  // ImageMagick when this machine has it; else Pillow (python3), which draws the same strip and joins.
  const magick = !spawnSync('magick', ['-version']).error;
  const PIL = 'import sys\nfrom PIL import Image, ImageDraw, ImageFont\nmode, font = sys.argv[1], sys.argv[2]\nif mode == "half":\n    src, text, out = sys.argv[3:6]\n    im = Image.open(src).convert("RGB")\n    im = im.resize((round(im.width * 600 / im.height), 600), Image.LANCZOS)\n    canvas = Image.new("RGB", (im.width, 640), "#111111")\n    canvas.paste(im, (0, 0))\n    try:\n        f = ImageFont.truetype(font, 19, index=0)\n    except Exception:\n        f = ImageFont.load_default()\n    d = ImageDraw.Draw(canvas)\n    w = d.textlength(text, font=f)\n    d.text(((im.width - w) / 2, 610), text, fill="#F2F2F2", font=f)\n    canvas.save(out)\nelse:\n    a, b, out = sys.argv[3:6]\n    l, r = Image.open(a), Image.open(b)\n    canvas = Image.new("RGB", (l.width + r.width, l.height), "#111111")\n    canvas.paste(l, (0, 0))\n    canvas.paste(r, (l.width, 0))\n    canvas.save(out, quality=88)\n';
  const py = (...args) => execFileSync('python3', ['-I', '-c', PIL, ...args]);
  const half = (input, text, out) => !magick ? py('half', FONT, input, text, out) : execFileSync('magick', [input, '-resize', 'x600', '-background', '#111111', '-gravity', 'south', '-splice', '0x40', ...font, '-pointsize', '19', '-fill', '#F2F2F2', '-annotate', '+0+10', text, out]);
  for (const f of frames) {
    const nn = f.slice(0, 2);
    if (!want(nn)) continue;
    const ours = path.join(OURS, `${nn}.png`);
    if (!existsSync(ours)) {
      console.log(`PAIR ${nn}: no picture of ours`);
      continue;
    }
    const tmpL = path.join(PAIRS, `.${nn}-l.png`);
    const tmpR = path.join(PAIRS, `.${nn}-r.png`);
    half(path.join(FRAMES, f), `${nn} film: ${f.slice(3, -4)}`, tmpL);
    half(ours, `${nn} ours: ${LABELS[nn] ?? ''}`, tmpR);
    if (magick) execFileSync('magick', [tmpL, tmpR, '+append', '-quality', '88', path.join(PAIRS, `${nn}.jpg`)]);
    else py('join', FONT, tmpL, tmpR, path.join(PAIRS, `${nn}.jpg`));
    rmSync(tmpL, { force: true });
    rmSync(tmpR, { force: true });
    console.log(`PAIR ${nn}: ${path.join(PAIRS, `${nn}.jpg`)}  ${LABELS[nn] ?? ''}`);
  }
};
