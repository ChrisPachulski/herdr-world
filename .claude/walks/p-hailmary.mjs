// Matched shots of the Hail Mary against the reference board's frames (refs/hailmary/board.md):
// for each frame, a camera put where it best matches that frame's view of our ship, and a pair,
// the film's frame left and ours right, the same height, each half labelled.
//
// Outside, the berthed hull is shot as it flies: its ground equipment (the cradle, the gantry and
// the lift car) and the hangar round it hidden for the picture only, the camera orbited round it at
// the frame's angle, distance and roll. Inside, the owner boards, rides the gantry, cycles the
// airlock and stands where the frame's camera stands; the picture is taken from that point toward
// what the frame looks at, the room drawn as it is from there (its zones and lamps follow the
// feet, which are turned the same way). The seat view is from the chair. Every picture is the
// canvas alone, read back the moment it is drawn, so no prompt, card or list is over it. A frame
// whose room or prop we lack is still paired, with our nearest place, and labelled missing.
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 node run.mjs "" p-hailmary.mjs <dir>/ours
//
// OURS (default ~/herdr-ships/hailmary/ours), PAIRS (~/herdr-ships/hailmary/pairs) and FRAMES
// (~/herdr-ships/refs/hailmary/frames) say where the pictures go and come from; ONLY=01,16 takes
// just those frames. The berth is made here, in the page only, as w-hailmary.mjs makes it.
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { until, board } from './common.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const { berth } = await import(pathToFileURL(path.join(here, 'walk-with-berth.mjs')).href);
const SHIP = 'hailmary';
const HOME = path.join(os.homedir(), 'herdr-ships');
const OURS = process.env.OURS || path.join(HOME, SHIP, 'ours');
const PAIRS = process.env.PAIRS || path.join(HOME, SHIP, 'pairs');
const FRAMES = process.env.FRAMES || path.join(HOME, 'refs', SHIP, 'frames');
const FONT = process.env.PAIR_FONT || path.join(path.sep, 'System', 'Library', 'Fonts', 'Helvetica.ttc');
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const CONTROL = 19.7, LAB = 16.5, DORM = 13.3, OBS = 10.1;   // the decks' floors (plan.js DECKS)

// What each pair says under each half: the film's frame, and our view (or what we lack).
const LABELS = {};
const want = (nn) => !ONLY || ONLY.has(nn);

export default async ({ page, wait, stand, look: turnTo, press, where }) => {
  mkdirSync(OURS, { recursive: true });
  mkdirSync(PAIRS, { recursive: true });
  await page.setViewportSize({ width: 1280, height: 720 });           // the frames are 16:9
  await berth(page, SHIP);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  const key = await page.evaluate((id) => window.herdrWorld.sorties.list().find((s) => s.id === id).key, SHIP);
  await wait(2500);

  // The next picture the world draws with its own camera is drawn instead from the camera asked for
  // in window.__shot, and read back at once. `only`: the berthed hull alone, its ground equipment and
  // everything round it hidden, on black. `main`: the world's own camera as it stands.
  await page.evaluate(() => {
    const w = window.herdrWorld;
    const r = w.renderer;
    const draw = r.render.bind(r);
    const cam = new w.camera.constructor(50, 16 / 9, 0.1, 4000);
    r.render = (s, c) => {
      const q = window.__shot;
      if (!q || c !== w.camera) return draw(s, c);
      window.__shot = null;
      cam.aspect = w.camera.aspect;
      cam.fov = q.fov ?? w.camera.fov;
      cam.near = q.near ?? w.camera.near;
      cam.far = q.far ?? w.camera.far;
      if (q.main) {
        cam.position.copy(w.camera.position);
        cam.quaternion.copy(w.camera.quaternion);
      } else {
        cam.position.set(...q.eye);
        cam.up.set(...(q.up ?? [0, 1, 0]));
        cam.lookAt(...q.look);
        if (q.spin) cam.rotateZ((-q.spin * Math.PI) / 180);   // the picture turned counterclockwise by spin degrees
        if (q.pan) {
          cam.translateX(q.pan[0]);
          cam.translateY(q.pan[1]);
        }
      }
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      const hidden = [];
      const kept = { background: s.background, fog: s.fog };
      if (q.only) {
        const craft = w.sorties.craft(q.only)?.craft;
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
      draw(s, cam);
      q.data = r.domElement.toDataURL('image/png');
      for (const o of hidden) o.visible = true;
      s.background = kept.background;
      s.fog = kept.fog;
      window.__done = q;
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

  // Outside: eye, look and up in the hull's own coordinates (+y the nose, +z the aisle side, the
  // radiators along x), turned into the hangar's by the berthed hull's own matrix.
  const hull = async (nn, label, { eye, look, up = [0, 1, 0], spin = 0, pan = null, fov = 35 }) => {
    LABELS[nn] = label;
    if (!want(nn)) return;
    const q = await page.evaluate(([k, e, l, u]) => {
      const craft = window.herdrWorld.sorties.craft(k).craft;
      craft.updateWorldMatrix(true, true);
      const V = craft.position.constructor;
      const o = craft.localToWorld(new V(0, 0, 0));
      return {
        eye: craft.localToWorld(new V(...e)).toArray(),
        look: craft.localToWorld(new V(...l)).toArray(),
        up: craft.localToWorld(new V(...u)).sub(o).normalize().toArray(),
      };
    }, [key, eye, look, up]);
    await snap(nn, { ...q, spin, pan, fov, near: 0.2, far: 3000, only: key });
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
    if (feet) await stand(feet);
    await turnTo(aim ?? look);
    await wait(settle);
    await snap(nn, { eye, look, fov, spin, up, near: 0.03, far: 600 });
  };

  ///////////////
  // Outside, the berthed hull alone
  ///////////////

  await hull('01', 'side profile, nose right, from the aisle side (+z)', { eye: [0, 9.2, 44], look: [0, 9.2, 0], spin: -90, fov: 30, pan: [0, 1.2] });
  await hull('02', 'far three-quarter, the radiators crossing the aft end', { eye: [50, -28, 86], look: [0, 9.7, 0], spin: -105, fov: 30, pan: [21, 4] });
  await hull('03', 'the "+" silhouette, nose upper left', { eye: [14, 9.7, 92], look: [0, 9.7, 0], spin: 70, fov: 30, pan: [2, -8] });
  await hull('04', 'aft three-quarter, radiators either side of the drive', { eye: [3, -14, 22], look: [0, 4.5, 0], spin: -90, fov: 40, pan: [3, 0] });
  await hull('05', 'from below and aft, the tanks converging on the drive', { eye: [9, -12, 18], look: [0, 8, 0], spin: 116, fov: 42 });
  await hull('06', 'from aft and below, the bundle rising to upper right', { eye: [8, -18, 20], look: [0, 9, 0], spin: -40, fov: 40, pan: [8, 5] });
  await hull('07', 'missing: the ship parted on its cables -- ours, side view nose left', { eye: [0, 12, 60], look: [0, 9.7, 0], spin: 90, fov: 30, pan: [6, -2] });
  await hull('08', 'missing: the parted crew column -- ours, from aft and above', { eye: [18, -26, 42], look: [0, 9.7, 0], spin: 115, fov: 34, pan: [4, -2] });
  await hull('09', 'the three tanks side by side, noses up, gold bands', { eye: [2, 7, 26], look: [0, 15, 0], fov: 40, pan: [7, 3] });
  await hull('10', 'the crew module seen whole (y 3.9 to 7.6, between the tanks), from the gap at bearing 120', { eye: [7.4, 5.9, -4.3], look: [0, 5.9, 0], spin: -90, fov: 42 });
  await hull('11', 'the Beetles on the strut frame (y 8.0), from the gap at bearing 120', { eye: [5.2, 9.4, -3.0], look: [0.6, 8.0, -0.35], spin: -90, fov: 34 });
  await hull('12', 'hull plates close: the third tank\'s barrel', { eye: [0.8, 11.5, -8.6], look: [0, 11.5, -5.1], spin: -90, fov: 45 });
  await hull('13', 'the nose: cone, antenna and the tank tops, from forward', { eye: [2.5, 24.5, 7.5], look: [0, 17.8, 0], spin: -90, fov: 42 });
  await hull('14', 'near silhouette along the axis from forward, radiators across', { eye: [4, 42, 9], look: [0, 4, 0], up: [0, 0, -1], spin: -19, fov: 40, pan: [2, 3] });
  await hull('15', 'a Beetle close (PAUL, stowed in the gap at bearing 120)', { eye: [2.35, 8.25, -1.36], look: [0.82, 7.9, -0.47], fov: 40 });
  LABELS['45'] = 'the drive lit full (hull.js burn, level 1), from beside the tail';
  if (want('45')) {
    await page.evaluate(async (k) => {
      const { burn } = await import('/world/ships/hailmary/hull.js');
      burn(window.herdrWorld.sorties.craft(k).craft.userData.parts, 1);
    }, key);
    await hull('45', LABELS['45'], { eye: [4.2, 10, 8.5], look: [0, 1.5, 0], spin: -90, fov: 50 });
    await page.evaluate(async (k) => {
      const { burn } = await import('/world/ships/hailmary/hull.js');
      burn(window.herdrWorld.sorties.craft(k).craft.userData.parts, 0);
    }, key);
  }

  ///////////////
  // Aboard: the gantry, the airlock, the control room
  ///////////////

  const inside = [...Array(29).keys()].map((i) => String(i + 16).padStart(2, '0'));
  if (inside.some(want)) {
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    await stand('lift', 0);
    await stand([0, 0, 5.5], 0);
    await wait(800);
    await press('lift-up');
    await wait(1500);
    await until(page, (r) => !r.going && Math.abs(r.feet?.[1] - 19.7) < 0.1, 30000);
    await wait(1200);
    // The car at the top: the outer hatch open over its sill, seen from low in the car.
    await room('17', 'the outer hatch open, from low in the car at the gantry\'s top', { feet: [0, CONTROL, 5.0], eye: [0.3, 20.05, 5.75], look: [0, 21.1, 3.6], fov: 62 });
    await room('16', 'the inner hatch from inside the barrel -- ours stands open on the berth, the control room beyond', { feet: [0, CONTROL, 5.0], eye: [0, 20.75, 4.0], look: [0, 20.7, 2.65], fov: 66 });
    await stand([0.2, CONTROL, 3.5], 0);
    await press('cycle');
    await wait(4000);
    await room('18', 'the octagonal window in the observation room\'s far wall, the ladder on the floor below it', { feet: [-0.9, OBS, -0.9], eye: [-0.6, 11.85, -1.1], look: [0.45, 11.2, 2.3], fov: 62 });
    await room('19', 'the control room through the inner door, the chair low left', { feet: [0, CONTROL, 3.0], eye: [0.1, 21.15, 3.7], look: [1.7, 20.6, 0.1], fov: 64, spin: 15 });
    await room('20', 'the screen bank, looking up through the inner door', { feet: [0, CONTROL, 3.0], eye: [0, 21.0, 2.85], look: [2.4, 22.3, -0.2], fov: 62, spin: -15 });
    await room('23', 'missing: Rocky\'s pod beside the chair -- ours, wide through the inner door', { feet: [0, CONTROL, 3.0], eye: [-0.1, 21.2, 3.8], look: [2.5, 21.3, -0.6], fov: 58 });
    await room('21', 'the chair from the console', { feet: [1.05, CONTROL, 0.2], eye: [1.5, 20.95, 0.3], look: [-0.3, 21.0, 0], fov: 62 });
    await room('22', 'the chair from its side', { feet: [0.3, CONTROL, 0.6], eye: [0.55, 20.95, 0.5], look: [-0.3, 20.5, -0.3], fov: 62 });
    await room('24', 'the main bank from behind the chair', { feet: [0.4, CONTROL, 0.3], eye: [-0.3, 21.15, 0.6], look: [0, 21.1, -1.4], fov: 55 });
    LABELS['25'] = 'the NAVIGATION screen close';
    if (want('25')) {
      const nav = (await part('hm-navigation')) ?? [2.5, 21.55, -1.25];
      await room('25', LABELS['25'], { feet: [1.05, CONTROL, -0.5], eye: add(nav, [0.85, -0.12, 0.7]), look: nav, fov: 40 });
    }
    LABELS['43'] = 'down the ladder well from the control room';
    if (want('43')) await room('43', LABELS['43'], { feet: [0.1, CONTROL, 0.4], aim: [-0.6, 17.5, 1.3], eye: [-0.6, 21.3, 1.2], look: [-0.6, 16.0, 1.22], up: [1, 0, 0], fov: 66 });
    // Seated at the helm.
    if (want('26') || want('27')) {
      await stand([1.05, CONTROL, 0], 0);
      await press('pilot');
      await wait(2200);
      LABELS['27'] = 'from the chair, as the owner sits (the world\'s own camera)';
      if (want('27')) await snap('27', { main: true });
      LABELS['26'] = 'the flight console from the chair: the throttle and the screens over it';
      if (want('26')) {
        const seat = await page.evaluate(() => window.herdrWorld.camera.position.toArray());
        const stick = (await part('hm-throttle')) ?? [1.75, 20.5, 0.6];
        await snap('26', { eye: seat, look: add(stick, [0, 0.35, 0]), fov: 45, near: 0.03, far: 600 });
      }
      // Esc puts the helm's card away first, then stands the owner up.
      for (let i = 0; i < 3 && (await where()).sitting; i += 1) {
        await page.keyboard.press('Escape');
        await wait(1000);
      }
      console.log('stood up', !(await where()).sitting);
    }
    LABELS['26'] ??= 'the flight console from the chair';
    LABELS['27'] ??= 'from the chair';

    ///////////////
    // The lab
    ///////////////

    await room('28', 'down the lab from the ladder bay, racks both sides, the tube far end', { feet: [0, LAB, 1.3], eye: [0, 18.2, 1.55], look: [0, 17.7, -3.5], fov: 55 });
    await room('29', 'the glove box in the +x rack', { feet: [-0.3, LAB, -0.35], eye: [-0.3, 18.0, -0.35], look: [1.5, 17.7, -1.0], fov: 55 });
    await room('30', 'wide across the lab to the bench and the xenonite wall', { feet: [-0.4, LAB, 1.0], eye: [-0.6, 18.1, 1.2], look: [0.5, 17.2, -2.0], fov: 65 });
    await room('32', 'the bench microscope', { feet: [-0.4, LAB, -0.3], eye: [-0.4, 17.9, -0.3], look: [0.3, 17.6, -1.6], fov: 55 });
    await room('33', 'the breeder wall on the -x side', { feet: [0.4, LAB, -0.2], eye: [0.4, 17.7, -0.2], look: [-1.5, 17.7, -1.35], fov: 60 });
    await room('34', 'from the ladder bay through the hatchway to the xenonite', { feet: [0, LAB, 1.4], eye: [0, 17.9, 1.5], look: [0, 17.6, -1.5], fov: 58 });
    await room('35', 'the xenonite wall across the lab, the side hatch at right', { feet: [-0.3, LAB, -0.3], eye: [-0.3, 18.0, -0.3], look: [0.8, 17.6, -2.8], fov: 60 });
    LABELS['40'] = 'missing: the berth recesses -- ours, down the lab\'s floor hatch to the dormitory';
    if (want('40')) await room('40', LABELS['40'], { feet: [0, LAB, 0.6], aim: [-0.6, 14.0, 1.3], eye: [-0.42, 17.3, 1.5], look: [-1.25, 13.6, 0.7], fov: 70 });
    if (want('31') || want('36')) {
      await stand([0.3, LAB, -0.8], 0);
      await press('xenonite');
      await wait(5200);
      await room('31', 'missing: Rocky\'s pod on the lab floor -- ours, Rocky behind the xenonite wall, his side lit', { feet: [-0.4, LAB, -0.6], eye: [-0.5, 17.7, -1.0], look: [0.42, 16.9, -2.45], fov: 50 });
      await room('36', 'missing: the ribbed tube door -- ours, from the tunnel mouth back through the xenonite', { feet: [0.3, LAB, -0.8], eye: [0, 18.0, -2.7], look: [0, 17.6, -4.6], fov: 60 });
    }
    LABELS['31'] ??= 'Rocky behind the xenonite wall';
    LABELS['36'] ??= 'from the tunnel mouth';

    ///////////////
    // The dormitory
    ///////////////

    await room('37', 'the dormitory from the ladder\'s foot, the three beds', { feet: [0.6, DORM, 1.0], eye: [0.7, 14.6, 1.6], look: [-0.2, 14.0, -4.6], fov: 62 });
    await room('41', 'the ladder on the dormitory\'s -x wall', { feet: [0.4, DORM, -0.2], eye: [0.4, 14.6, -0.4], look: [-0.6, 14.4, 1.4], fov: 55 });
    await room('42', 'up the ladder through the hatch to the lab', { feet: [0.2, DORM, 0.6], aim: [-0.6, 17.0, 1.3], eye: [-0.6, 13.9, 1.2], look: [-0.6, 20, 1.22], up: [1, 0, 0], fov: 70 });
    await room('44', 'the observation room: the red-ringed floor hatch and the wall tally of numbered boxes', { feet: [-0.8, OBS, 1.2], eye: [-0.8, 11.8, 1.3], look: [-0.2, 10.5, -0.6], fov: 72 });
    if (want('38') || want('39')) {
      await stand([0.45, DORM, 0], 0);
      await press('coma');
      await wait(2600);
      await room('38', 'high in a corner, Grace\'s arm reaching over his bed', { feet: [0.6, DORM, 1.0], eye: [1.2, 15.15, 1.6], look: [-0.9, 13.9, -2.3], fov: 75 });
      await room('39', 'the care arm close over Grace\'s bed', { feet: [0.6, DORM, -0.8], eye: [0.9, 14.5, -0.9], look: [-0.5, 14.7, -2.3], fov: 55 });
      await press('coma');
      await wait(1500);
    }
    LABELS['38'] ??= 'the dormitory from a high corner';
    LABELS['39'] ??= 'the care arm';
    console.log('where', JSON.stringify(await where()));
  }

  ///////////////
  // The pairs
  ///////////////

  const frames = readdirSync(FRAMES).filter((f) => /^\d\d-.*\.jpg$/.test(f)).sort();
  const font = existsSync(FONT) ? ['-font', FONT] : [];
  const half = (input, text, out) => execFileSync('magick', [input, '-resize', 'x600', '-background', '#111111', '-gravity', 'south', '-splice', '0x40', ...font, '-pointsize', '19', '-fill', '#F2F2F2', '-annotate', '+0+10', text, out]);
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
    execFileSync('magick', [tmpL, tmpR, '+append', '-quality', '88', path.join(PAIRS, `${nn}.jpg`)]);
    rmSync(tmpL, { force: true });
    rmSync(tmpR, { force: true });
    console.log(`PAIR ${nn}: ${path.join(PAIRS, `${nn}.jpg`)}  ${LABELS[nn] ?? ''}`);
  }
};
