// Matched shots of the TIE fighter as it is: for each frame of the reference board
// (refs/tie/board.md), the camera put where it best matches that frame's view of our ship, and a
// pair made of the frame (left) and our shot (right), the same height. Outside, the camera orbits
// the berthed hull at the frame's angle; a frame taken in space hides the hangar, the other ships
// and the gantry (ground equipment, which stays on the berth in flight) against the frame's sky,
// and a frame taken in a hangar hides only what of the hangar stands in the line of sight. Inside,
// the owner boards, stands in the area the frame was taken in, and the camera is held where the
// frame's camera stands, looking where it looks; the window views are taken from the seat, docked
// and in orbit, with the targeting computer down and the cannons fired where the frame has them.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-tie.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-tie.mjs). Pairs go to PAIRS (default ../pairs beside this
// rig), the frames are read from REFS (default ../../refs/tie). TIE_PAIR_PYTHON selects a Python
// with Pillow when it is installed outside the default python3.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, walkTo, route, until, board } from './common.mjs';
import { docked, closePanel } from './w-tie.mjs';

const SHIP = 'tie';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PICKER = path.join(HERE, 'pairkit-tie.py');
const PAIR_TOOL = existsSync(PICKER) ? PICKER : path.join(HERE, 'pairkit.py');
const PYTHON = process.env.TIE_PAIR_PYTHON || 'python3';
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const newFrame = (name) => existsSync(path.join(REFS, 'frames', `${name}.jpg`));
const { CY, DECK, FLOOR, STAIR, HELM } = await import(path.join(process.env.LANE, 'world/ships/tie/plan.js'));
const W = 1410;                                                     // the shots' size: the frames' 2.35 to 1
const H = 600;
const SPACE = '#020306';                                            // the sky of a frame taken in space
const TRENCH = '#525C68';                                           // the Death Star trench's grey, behind a trench frame
const MID = (STAIR.z0 + STAIR.z1) / 2;
const UP = [[STAIR.foot - 0.6, 0, -6.6], [STAIR.foot - 0.6, 0, MID], [STAIR.foot + 0.4, 0, MID], [-4.8, 0, MID], [STAIR.head - 0.15, 0, MID], [-0.4, 0, -4.8]];

// Outside, in the hull's coordinates (+z the nose, +x port, the deck y = 0, the ball's middle at
// [0, CY, 0], the wings' planes at x = +-3.25). `sky` hides the hangar and the gantry and sets the
// background, for a frame taken in flight; `up` is the camera's up, for a frame where the ship is
// rolled; `note` is added to our half's label.
const OUTSIDE = [
  { n: '01', eye: [-34, CY + 2, 3], look: [0, CY, 9], fov: 34, up: [0, 1, 0.3], sky: SPACE, at: [0.40, 0.66] },
  { n: '02', eye: [0, CY + 1.5, 46], look: [2.5, CY + 0.5, 0], fov: 30, sky: SPACE, at: [0.38, 0.44] },
  newFrame('03-front-headon-single')
    ? { n: '03', eye: [0, CY, 76], look: [0, CY, 0], fov: 30, up: [0.11, 1, 0], sky: SPACE, at: [0.55, 0.44] }
    : { n: '03', eye: [-2.8, CY - 0.5, 33.5], look: [0, CY, 0], fov: 27.4, up: [-0.04, 1, 0], sky: TRENCH, at: [0.77, 0.67], note: 'the TIE/ln at right' },
  { n: '04', eye: [-3.2, CY - 1.1, 24.9], look: [0, CY, 0], fov: 25.4, up: [-0.21, 0.98, 0.02], sky: SPACE, at: [0.53, 0.58] },
  { n: '05', eye: [-9.3, CY + 1.3, 31.5], look: [0, CY, 0], fov: 30.4, up: [-0.09, 0.99, -0.07], sky: SPACE, at: [0.51, 0.59] },
  { n: '06', eye: [13.9, CY + 1.4, -35], look: [0, CY, 0], fov: 34.5, up: [-0.44, 0.89, -0.14], sky: SPACE, shift: [0.01, -0.25], note: 'aft quarter' },
  { n: '07', eye: [1.2, CY - 2.2, 38.7], look: [0, CY, 0], fov: 32.3, up: [-0.54, 0.84, 0.05], sky: SPACE, at: [0.62, 0.60], note: 'the right-hand fighter' },
  { n: '08', eye: [-20, CY + 6.5, 48], look: [0, CY, 0], fov: 14.8, up: [0.04, 0.99, -0.15], sky: SPACE, shift: [0.34, 0.04] },
  { n: '09', eye: [0.4, CY + 15.8, 78], look: [0, CY, 0], fov: 19, up: [0.72, 0.69, -0.15], sky: SPACE, at: [0.63, 0.46] },
  { n: '10', eye: [1.35, CY - 10.3, 48.9], look: [0, CY, 0], fov: 14, up: [0.971, 0.238, 0], sky: SPACE, bolts: [25, 36, 48], primary: 25, aim: [-62, CY + 38, 338], shift: [-0.055, 0.10] },
  { n: '11', eye: [-12, CY + 1, -12], look: [2.8, CY, -2.8], fov: 32, sky: TRENCH, at: [0.74, 0.55], note: 'the TIE/ln at right' },
  { n: '12', eye: [20, CY + 2, 16], look: [-3.7, CY, 4.7], fov: 27.5, sky: TRENCH, at: [0.72, 0.53], note: 'the TIE/ln at right' },
  { n: '13', eye: [21.7, CY - 0.65, 25.7], look: [0, CY, 0], fov: 28.6, up: [-0.05, 1, 0.04], sky: TRENCH, at: [0.74, 0.51], note: 'the TIE/ln at right' },
  { n: '14', eye: [8, CY + 0.3, -1.5], look: [3.25, CY, 0.2], fov: 42, sky: SPACE, note: 'the outer face of a wing' },
  { n: '15', eye: [-8.7, CY + 20, 15], look: [0, CY, 0], fov: 23.9, up: [0.47, 0.65, -0.60], sky: TRENCH, shift: [-0.11, 0.14], note: 'the near TIE/ln' },
  { n: '16', eye: [-2.7, CY + 2.3, -12], look: [0, CY, 0], fov: 37, sky: SPACE, shift: [-0.33, 0.22], burn: true },
  { n: '17', eye: [-19, CY + 22, 34], look: [0, CY, 0], fov: 36, up: [0.59, 0.76, -0.16], sky: SPACE, shift: [0.063, -0.045], formation: true },
  { n: '18', eye: [20.4, CY + 11.8, 21.3], look: [0, CY, 0], fov: 39.7, up: [0.46, 0.89, -0.05], sky: '#15171C', at: [0.80, 0.63] },
  { n: '19', eye: [-7.8, CY + 10.2, -39.5], look: [0, CY, 0], fov: 35.3, up: [-0.4, 0.86, 0.30], sky: '#0A0B0E', at: [0.69, 0.71] },
  { n: '20', eye: [-4.5, CY + 8, 54.8], look: [0, CY, 0], fov: 45.4, up: [0.09, 0.99, -0.14], sky: SPACE, bolts: [25, 48, 72], primary: 72, aim: [182, CY - 53, 300], shift: [-0.10, 0.09] },
];

// Inside, in the room's coordinates, which are the hull's (plan.js: scale 1, turn 0). `stand` is
// where the feet are put, so the room's zones are drawn as from there.
const C = [0, FLOOR, 0.05];
const INSIDE = [
  { n: '21', stand: C, eye: [0, CY + 0.08, 0.8], look: [0, CY + 0.2, -1.3], fov: 72, note: 'no pilot modelled' },
  { n: '22', stand: C, eye: [0.28, CY + 0.12, 0.78], look: [-0.25, CY + 0.25, -1.3], fov: 72, note: 'no pilot modelled' },
  { n: '23', stand: C, eye: [0, CY + 0.05, 0.8], look: [0, CY + 0.35, -1.3], fov: 62, note: 'no pilot modelled' },
  { n: '24', stand: C, eye: [0, CY + 0.1, 0.8], look: [0, CY + 0.05, -1.3], fov: 62, note: 'no pilot modelled' },
  { n: '25', stand: C, eye: [0.5, CY + 0.05, -0.1], look: [-0.8, CY - 0.15, -0.8], fov: 72, note: 'no pilot modelled' },
];

// From the seat, docked, the hangar ahead (the Falcon is berthed across the aisle).
const SEATED = [
  { n: '26', eye: HELM.eye, look: [0, CY + 0.12, 20], fov: 34, light: 'viewport', note: 'docked, the hangar ahead' },
];

// From the seat in orbit, the targeting computer down: the X-wings it plays against out of the
// window, the cannons fired, the planet below; and the cockpit from the front.
const ORBIT = [
  { n: '27', eye: HELM.eye, look: [0, CY + 0.12, 20], fov: 34 },
  { n: '28', eye: HELM.eye, look: HELM.look, fov: 62, fire: true, note: 'normal seat, 48 ms after trigger' },
  newFrame('29-window-falcon-center')
    ? { n: '29', eye: HELM.eye, look: [0, CY + 0.27, 20], fov: 36, note: 'the window in orbit' }
    : { n: '29', eye: HELM.eye, look: [0, CY + 0.12, 20], fov: 58, note: 'the whole window from the seat, in orbit' },
  { n: '30', eye: [0, CY + 0.08, 0.8], look: [0, CY + 0.2, -1.3], fov: 66, light: 'amber', note: 'amber set lighting, no pilot modelled' },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Light the set for the photograph. The live cockpit keeps its regular practicals and fill.
const lightSet = (page, style) => page.evaluate(async (style) => {
  window.tieResetLight?.();
  delete window.tieResetLight;
  if (!style) return;
  const { THREE } = await import('/storyboard/rig.js');
  const room = window.herdrWorld.voyage.scene();
  const zone = room.getObjectByName('zone:cockpit');
  if (!zone) throw new Error('TIE comparison light needs the cockpit scene');
  if (style === 'viewport') {
    const key = new THREE.DirectionalLight('#C9DDFC', 1.35);
    key.position.set(-0.65, 2.0, -1.7);
    room.add(key);
    window.tieResetLight = () => key.removeFromParent();
    return;
  }
  const glyphs = zone.children.find((part) => part.material?.name === 'tie-glyphs').material;
  const practicals = [0, 1].map((i) => zone.getObjectByName('tie-practical-' + i));
  const colors = [glyphs.emissive, ...practicals.map((lamp) => lamp.color)];
  const saved = colors.map((color) => color.clone());
  colors.forEach((color, i) => color.set(['#FF9E27', '#FF9D32', '#FFB55A'][i]));
  window.tieResetLight = () => colors.forEach((color, i) => color.copy(saved[i]));
}, style);

// Hold the camera at a view from now on: put in place before every picture taken with it, after
// everything else in the frame has moved it. `view` is in the drawn scene's coordinates.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    camera.position.set(...p.eye);
    camera.up.set(...(p.up ?? [0, 1, 0])).normalize();
    camera.lookAt(new V(...p.look));
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.shift) camera.setViewOffset(renderer.domElement.width, renderer.domElement.height, -p.shift[0] * renderer.domElement.width, -p.shift[1] * renderer.domElement.height, renderer.domElement.width, renderer.domElement.height);
    else camera.clearViewOffset();
    if (p.only) camera.layers.set(31);                // a frame in space: only what is on the ship's own layer
    camera.updateMatrixWorld(true);
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place();
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    const done = render(scene, cam);
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// A view in the hull's coordinates, in the hangar's.
const toWorld = (page, view) => page.evaluate(([id, v]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  const dir = ([x, y, z]) => [fz * x + fx * z, y, -fx * x + fz * z];
  return { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov, key: s.key };
}, [SHIP, view]);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame in flight, everything but the hull itself (the gantry too), against its sky.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.tieHidden ?? []) o.visible = true;
  window.tieHidden = [];
  if (window.tieSky === undefined) window.tieSky = { background: scene.background, fog: scene.fog };
  scene.background = window.tieSky.background;
  scene.fog = window.tieSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.tieHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.tieHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture.
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          window.tieHidden.push(o);
        }
        return;
      }
      o.layers.enable(31);
      o.children.forEach(mark);
    };
    mark(craft);
    scene.traverse((o) => {
      if (o.isLight) o.layers.enable(31);
    });
    const tone = craft.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(v.sky);
    scene.fog = null;
    return window.tieHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -3.5; x <= 3.5; x += 1.75) for (let z = -3.6; z <= 3.6; z += 1.2) for (const y of [0.6, 2.5, 4.5, 6.5, 8.5]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && v.eye[1] > 0.2) continue;
    for (const to of pts) {
      const d = to.clone().sub(eye);
      const far = d.length();
      d.normalize();
      let lo = 0;
      let hi = far - 0.5;
      let hit = true;
      for (const k of ['x', 'y', 'z']) {
        if (Math.abs(d[k]) < 1e-9) {
          if (eye[k] < b.min[k] || eye[k] > b.max[k]) hit = false;
          continue;
        }
        let a = (b.min[k] - eye[k]) / d[k];
        let c = (b.max[k] - eye[k]) / d[k];
        if (a > c) [a, c] = [c, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, c);
        if (lo > hi) hit = false;
      }
      if (hit) {
        o.visible = false;
        window.tieHidden.push(o);
        break;
      }
    }
  }
  return window.tieHidden.length;
}, view);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.tieHidden ?? []) o.visible = true;
  window.tieHidden = [];
  if (window.tieSky) {
    scene.background = window.tieSky.background;
    scene.fog = window.tieSky.fog;
  }
  window.herdrWorld.pinned = null;
});

// The font for the pairs' labels: FONT, or the first of a few common ones found on this machine.
function font() {
  if (process.env.FONT) return process.env.FONT;
  const roots = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts', path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = readdirSync(root, { recursive: true }).map(String).find((f) => /^(Arial Bold|DejaVuSans-Bold|arialbd)\.ttf$/i.test(path.basename(f)));
    if (found) return path.join(root, found);
  }
  return null;
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled
// over its top.
function pair(n, ours, { missing = null, note = null, suffix = '' } = {}) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}${suffix}.jpg`);
  const face = font();
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync(PYTHON, ['-I', PAIR_TOOL, 'pair', path.join(frames, ref), ours, out, `reference ${name}`, ourText, ...(face ? [face] : [])]);
  return out;
}

// Put the five wingmen on the same camera rays as the reference formation.
const formation = (page, key, view) => page.evaluate(async ([key, { eye, look, up, fov }, aspect]) => {
  const { THREE } = await import('/storyboard/rig.js');
  const { scene, sorties } = window.herdrWorld;
  const craft = sorties.craft(key).craft;
  const hull = craft.userData.hull;
  const center = new THREE.Vector3(...look);
  const back = new THREE.Vector3(...eye).sub(center);
  const distance = back.length();
  back.normalize();
  const heading = Math.atan2(back.x, back.z);
  const right = new THREE.Vector3(...up).cross(back).normalize();
  const high = back.clone().cross(right);
  const group = new THREE.Group();
  const slots = [
    [-0.438, 0.004, 0.94, 0.04], [-0.265, 0.045, 1.00, -0.03], [-0.134, -0.25, 0.45, 0.04],
    [0.007, -0.247, 0.44, -0.02], [0.228, 0.002, 0.90, -0.08],
  ];
  for (const [x, y, size, yaw] of slots) {
    const wingman = new THREE.Group();
    for (const part of hull.children) {
      if (!part.userData.ground && part.visible) wingman.add(part.clone());
    }
    const deep = distance / size;
    const span = 2 * deep * Math.tan(fov * Math.PI / 360);
    wingman.position.copy(center).addScaledVector(back, distance - deep)
      .addScaledVector(right, x * span * aspect).addScaledVector(high, -y * span);
    const eyeFromSlot = new THREE.Vector3(...eye).sub(wingman.position);
    wingman.rotateY(Math.atan2(eyeFromSlot.x, eyeFromSlot.z) - heading + yaw);
    wingman.position.sub(center.clone().applyQuaternion(wingman.quaternion));
    wingman.traverse((o) => o.layers.set(31));
    group.add(wingman);
  }
  const keyLight = new THREE.DirectionalLight('#C1D7FF', 6.5);
  keyLight.position.copy(center).add(new THREE.Vector3(-10, -13, -16));
  keyLight.target.position.copy(center);
  keyLight.layers.set(31);
  group.add(keyLight, keyLight.target);
  craft.add(group);
  window.tieFormation = group;
}, [key, view, W / H]);

const dressFlight = (page, key, age, burn, aim) => page.evaluate(async ([key, age, burn, aim]) => {
  const { engines, guns } = await import('/world/ships/tie/hull.js');
  const craft = window.herdrWorld.sorties.craft(key).craft;
  const parts = craft.userData.parts;
  guns(parts, age === null ? Infinity : age / 1000, aim ? craft.position.clone().set(...aim) : undefined);
  engines(parts, burn ? { phase: 'orbit' } : undefined);
}, [key, age, burn, aim]);

// Trigger once through the seated control. Hold only the render age of that live volley, leaving
// the room camera, the real aim, and the game's clock and scoring on their ordinary path.
async function seatVolley(page, press, dir, frame) {
  const ages = [0, 0.025, 0.048];
  await page.evaluate(async () => {
    const { default: spec } = await import('/world/ships/tie.js');
    const { showVolley } = await import('/world/ships/tie/cockpit.js');
    const capture = { age: 0 };
    const idle = spec.idle;
    capture.restore = () => { spec.idle = idle; };
    spec.idle = function (t, parts, fittings, room, drive, orbitParts) {
      const own = room?.cockpit;
      const before = own?.game.volley;
      idle.call(this, t, parts, fittings, room, drive, orbitParts);
      const current = own?.game.volley;
      if (drive?.seated && current && before !== current) capture.volley = current;
      if (capture.volley) showVolley(own, capture.volley, capture.age);
    };
    window.tieVolleyCapture = capture;
  });
  try {
    await press('tie-fire');
    await page.waitForFunction(() => window.tieVolleyCapture?.volley, null, { timeout: 8000 });
    let file;
    for (const age of ages) {
      await page.evaluate((since) => { window.tieVolleyCapture.age = since; }, age);
      const suffix = age === ages.at(-1) ? '' : `-${age * 1000}ms`;
      file = await snap(page, dir, frame + suffix);
      if (suffix) console.log('pair', pair(frame, file, { note: `normal seat, ${age * 1000} ms after trigger`, suffix }));
      console.log(frame, 'volley age', age);
    }
    return file;
  } finally {
    await page.evaluate(() => {
      window.tieVolleyCapture?.restore();
      delete window.tieVolleyCapture;
    });
  }
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn, so a busy page's
// compositor cannot hold it up; written to <dir>/<n>.png.
async function snap(page, dir, n) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 20000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 20 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);

  // Outside, the arm in and the hatch shut.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    const hidden = await clear(page, { ...v, sky: view.sky ?? null });
    await pin(page, { ...v, only: !!view.sky, shift: view.shift });
    await bare(page);
    if (view.formation) await formation(page, v.key, view);
    if (view.burn) await dressFlight(page, v.key, null, true);
    await wait(1400);
    console.log(view.n, 'hid', hidden);
    if (view.bolts) {
      for (const age of view.bolts) {
        await dressFlight(page, v.key, age, false, view.aim);
        const note = `${age} ms after trigger`;
        const suffix = age === view.primary ? '' : `-${age}ms`;
        const file = await snap(page, dir, view.n + suffix);
        if (suffix) console.log('pair', pair(view.n, file, { note, suffix }));
        else keep({ ...view, note }, file);
      }
      await dressFlight(page, v.key, null, false);
      continue;
    }
    let shot = await snap(page, dir, view.n);
    // A frame with `at` (where the reference's ship stands, as fractions of the picture): the
    // picture is read for the middle of the hull and the view shifted in the frame, so the hull
    // stands where the reference's does; the camera's angle and the hull's size are not touched.
    if (view.at) {
      const mid = execFileSync(PYTHON, ['-I', PAIR_TOOL, 'center', shot], { encoding: 'utf8' }).trim().split(' ').map(Number);
      if (mid.length === 2 && mid.every(Number.isFinite)) {
        const shift = [view.at[0] - mid[0], view.at[1] - mid[1]];
        console.log(view.n, 'middle', mid.map((x) => x.toFixed(2)).join(' '), 'shifted', shift.map((x) => x.toFixed(2)).join(' '));
        await pin(page, { ...v, only: !!view.sky, shift });
        await wait(600);
        shot = await snap(page, dir, view.n);
      }
    }
    keep(view, shot);
    if (view.formation) await page.evaluate(() => {
      window.tieFormation?.removeFromParent();
      delete window.tieFormation;
    });
    if (view.burn) await dressFlight(page, v.key, null, false);
  }
  await restore(page);

  // Aboard: the drop lands in the boarding tube.
  const inside = wanted(INSIDE);
  const seated = wanted(SEATED);
  const orbit = wanted(ORBIT);
  if (inside.length || seated.length || orbit.length) {
    const boarded = await board(page, wait, SHIP);
    console.log('board', JSON.stringify(boarded));
    // The drop lands inside, in the tube: the rooms are shot from where it puts the owner.
    console.log('aboard', JSON.stringify(await rep(page)));
  }
  for (const view of inside) {
    await pin(page, null);
    const went = await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [view.stand]);
    await wait(700);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1200);
    console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone));
    keep(view, await snap(page, dir, view.n));
  }

  // The seat: docked, then in orbit.
  if (seated.length || orbit.length) {
    await pin(page, null);
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [C]);
    await wait(700);
    await press('tie-seat');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    for (const view of seated) {
      await pin(page, view);
      await lightSet(page, view.light);
      await bare(page);
      await wait(1200);
      keep(view, await snap(page, dir, view.n));
    }
    await lightSet(page, null);
    await pin(page, null);
  }
  if (orbit.length) {
    await press('tie-targeting');
    await wait(1400);
    await press('tie-throttle');
    const up = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('orbit', up.phase);
    await wait(3000);
    for (const view of orbit) {
      await pin(page, view);
      await lightSet(page, view.light);
      await bare(page);
      await wait(900);
      const file = view.fire ? await seatVolley(page, press, dir, view.n) : await snap(page, dir, view.n);
      keep(view, file);
    }
    await lightSet(page, null);
    await pin(page, null);
    await press('tie-targeting');
    await wait(1200);
    await press('tie-nav');
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
