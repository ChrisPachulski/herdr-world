// Matched shots of Anvil as it is: for each frame of the reference board (refs/anvil/board.md),
// the camera put where it best matches that frame's view of our ship, and a pair made of the frame
// (left) and our shot (right), the same height. Anvil is an original design; the frames are of
// real craft of its kind (V-22, C-130, CH-47, Mi-8). Outside, the camera orbits the berthed hull
// at the frame's angle, with the other ships and whatever of the hangar stands in the line of sight
// hidden; a frame taken in the open sky or at night hides the whole hangar against the frame's
// sky. A frame with the ramp down is taken with the boarding scene held where the ramp is down.
// Inside, the owner walks in up the lowered ramp and the feet are stood where the frame's camera
// stood, in the bay and on the flight deck, looking where it looks. The take-off frame is shot as
// Anvil lifts off its berth from the helm, and the frame in flight from above in orbit.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-anvil.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-anvil.mjs). Pairs go to PAIRS (default ../pairs beside this
// rig), the frames are read from REFS (default ../../refs/anvil).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { until, closePanel, board, key, route, rep } from './common.mjs';
import { docked } from './w-anvil.mjs';

const SHIP = 'anvil';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 600;                                                      // the shots' height; each is as wide as its frame's shape
const RAMP_DOWN = 10.6;                                             // a moment of the boarding scene: the ramp down, the eye outside
const IN_BAY = 14.5;                                                // past the hatch dip, the ramp still down
const SEATED = 20;                                                  // the scene's end: in the left seat, the ramp shut

// Every view is in the hull's coordinates (+z the nose, +y up, the deck y = 0). Seen with the
// nose toward +z and the head up, -x is the starboard flank and +x the port one. `sky` hides the
// hangar and sets the background, for a frame taken in the open or at night; `note` is added to
// our half's label, `missing` names what the frame shows that Anvil has no counterpart for.
const OUTSIDE = [
  { n: '01', eye: [0, 2.0, 22], look: [0, 3.4, 0], fov: 32 },
  { n: '02', eye: [-19, 2.8, -1.8], look: [0, 3.4, -1.8], fov: 40, note: 'starboard, nose right' },
  { n: '03', eye: [-17, 2.6, -19], look: [0, 3.4, -1.5], fov: 40 },
  { n: '04', eye: [21.5, 2.6, -1.8], look: [0, 3.4, -1.8], fov: 40, note: 'port, nose left' },
  { n: '05', eye: [14, 3, 16], look: [0, 3.2, -1.5], fov: 42 },
  { n: '06', eye: [10, 2.4, 19], look: [0, 3.2, -2], fov: 44 },
  { n: '07', eye: [0, 1.7, 18], look: [0, 3.6, 0], fov: 50 },
  { n: '08', eye: [13, 17, 12], look: [0, 3, -2], fov: 46 },
  { n: '09', eye: [-12, 1.0, 17], look: [0, 4, 0], fov: 46, sky: '#B9BEC4', note: 'on its berth, gear down, the hangar hidden' },
  { n: '10', eye: [1.4, 0.28, 7.4], look: [0, 0.85, -4], fov: 74, sky: '#D3D6DA', note: 'on its berth, from under the chin looking up and aft along the belly, the hangar hidden' },
  { n: '11', eye: [-21, 2.6, 0.5], look: [0, 3.2, 0.5], fov: 40, note: 'starboard; its side door is shut' },
  { n: '12', eye: [12.8, 3.0, 8.6], look: [6.6, 4.4, -0.6], fov: 46, note: 'the port engine pod whole; Anvil has no rotors' },
  { n: '13', eye: [3.4, 0.7, 6.2], look: [0, 1.4, 5.7], fov: 62 },
  { n: '14', eye: [0.5, 0.45, 10], look: [0, 1.2, 4.5], fov: 62 },
  { n: '15', eye: [4.3, 0.55, 0.6], look: [2.1, 0.45, -1.2], fov: 52, note: 'the port main leg' },
  { n: '16', eye: [-2.8, 0.6, 8.0], look: [0, 1.3, 5.4], fov: 60 },
  { n: '41', eye: [13, 3, 11], look: [0, 4, -1], fov: 40, sky: '#06110E', note: 'on its berth, the hangar hidden for the night sky; no rotors, so no tip-lamp rings' },
];

// Outside with the ramp down: the boarding scene held where it lies on the deck.
const RAMP = [
  { n: '17', eye: [0, 1.8, -19], look: [0, 2.6, -4], fov: 40 },
  { n: '18', eye: [0, 1.1, -10.8], look: [0, 0.6, -6.6], fov: 56 },
  { n: '19', eye: [-3.2, 2.4, -20], look: [0, 3.5, -5], fov: 52 },
  { n: '20', eye: [0, 1.6, -30], look: [0, 3, -3], fov: 34, sky: '#05070C', note: 'the frame is a C-130 at night; the hangar hidden' },
  { n: '21', eye: [-2.6, 2.0, -11.8], look: [0, 2.6, -4], fov: 62, note: 'the frame is a CH-47' },
];

// Inside, the ramp down: the bay as its boarding scene builds it.
const BAY = [
  { n: '22', eye: [0, 3.4, 2.0], look: [0, 2.6, -8], fov: 70 },
  { n: '23', eye: [-0.6, 3.0, -2.8], look: [0.2, 2.2, -10], fov: 70, note: 'on the berth, looking down the lowered ramp' },
  { n: '24', eye: [-0.6, 3.6, -1.6], look: [0.2, 3.95, 6], fov: 55 },
  { n: '25', eye: [0, 3.5, -4.6], look: [0, 3.3, 4], fov: 60 },
  { n: '26', eye: [0, 3.6, -4.9], look: [0, 3.0, 4], fov: 76, note: 'the frame is a C-130' },
  { n: '27', eye: [0.6, 3.5, -0.4], look: [-1.5, 2.6, -4.6], fov: 72, note: 'the frame is a C-130' },
  { n: '28', eye: [0, 3.9, -4.9], look: [0, 1.6, 2.5], fov: 72, note: 'the frame is a C-130' },
  { n: '29', eye: [0.4, 3.3, 1.6], look: [0, 2.6, -8], fov: 62, note: 'the frame is a C-130' },
  { n: '30', eye: [1.1, 3.4, -4.15], look: [-1.7, 2.55, -4.15], fov: 66, note: 'the starboard jump door, shut, from the aisle; the frame is a C-130' },
];

// The flight deck, the owner seated.
const DECK = [
  { n: '31', eye: [0.8, 4.3, 3.95], look: [0.1, 2.9, 5.3], fov: 72, note: 'from behind the pilot seat' },
  { n: '32', eye: [0, 4.2, 3.95], look: [0.1, 2.35, 5.4], fov: 78, note: 'between the seat backs, looking down at the sticks and pedals' },
  { n: '33', eye: [0, 4.3, 3.92], look: [0, 3.9, 6.5], fov: 72 },
  { n: '34', eye: [0, 4.25, 3.5], look: [0, 3.9, 8], fov: 60, note: 'no crew modelled' },
  { n: '35', eye: [0.55, 4.1, 4.2], look: [0.3, 5.1, 8], fov: 72 },
  { n: '36', eye: [0, 4.35, 3.98], look: [0, 2.9, 6], fov: 76, note: 'the frame is a Mi-8' },
  { n: '37', eye: [-0.4, 4.15, 3.95], look: [0.35, 2.4, 5.3], fov: 72, note: 'pitched down over the seats; the frame is a CH-47' },
  { n: '38', eye: [0, 4.32, 3.96], look: [0, 2.8, 5.4], fov: 72, note: 'the frame is a C-130' },
];

// In flight, the camera carried with the ship: lifting off its berth, and in orbit.
export const VIEWS = () => [...OUTSIDE, ...RAMP, ...BAY, ...DECK, ...LIFT, ...ORBIT];
const LIFT = [
  { n: '39', eye: [13, 1.2, -16], look: [0, 3, -2], fov: 40, outside: true, at: 'lift', note: 'the moment of lift: pods running, the wash ring on the deck; no rotors' },
  { n: '40', eye: [5, 6.5, -18], look: [0, 3.2, 1], fov: 46, outside: true, at: 'tilt', note: 'climbing out of the hangar, the pods swinging level' },
];
const ORBIT = [{ n: '42', eye: [30, 16, 8], look: [0, 3, -2], fov: 40, note: 'in orbit, seen from outside (V)' }];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on, in the hull's coordinates of the Anvil in whatever scene
// is being drawn (on its berth, lifting off, or in orbit), put in place before every picture taken
// with it, after everything else in the frame has moved it.
const pin = (page, view) => page.evaluate(([id, v]) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  w.anvilOf = new WeakMap();
  const craftIn = (scene) => {
    if (!scene) return null;
    if (w.anvilOf.has(scene) && w.anvilOf.get(scene)?.parent) return w.anvilOf.get(scene);
    let found = null;
    scene.traverse((o) => {
      if (!found && o.userData?.spec?.id === id && o.userData.hull) found = o;
    });
    w.anvilOf.set(scene, found);
    return found;
  };
  const place = (scene) => {
    const p = w.pinned;
    if (!p) return;
    const craft = craftIn(scene);
    if (!craft) return;
    craft.updateMatrixWorld(true);
    const V = camera.position.constructor;
    const eye = craft.localToWorld(new V(...p.eye));
    const look = craft.localToWorld(new V(...p.look));
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);                // a frame in the open: only what is on the ship's own layer
    camera.updateMatrixWorld(true);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    // A view from outside while the owner is aboard: the frame is drawn as usual, then the hangar
    // drawn again from the pinned eye round the craft in it, read off and the camera given back.
    if (cam === camera && w.pinned?.outside && w.grab) {
      const done = render(scene, cam);
      const saved = { p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, near: camera.near, far: camera.far, mask: camera.layers.mask };
      camera.near = 0.1;
      camera.far = 3000;
      camera.layers.mask = w.camMask;
      place(w.scene);
      render(w.scene, camera);
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
      camera.position.copy(saved.p);
      camera.quaternion.copy(saved.q);
      Object.assign(camera, { fov: saved.fov, near: saved.near, far: saved.far });
      camera.layers.mask = saved.mask;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(true);
      return done;
    }
    if (cam === camera) place(scene);
    const done = render(scene, cam);
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab && (w.pinned || w.grabAny)) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, [SHIP, view]);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame in the open, everything but the hull itself, against its sky.
const clear = (page, view) => page.evaluate(([id, v]) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.anvilHidden ?? []) o.visible = true;
  window.anvilHidden = [];
  if (window.anvilSky === undefined) window.anvilSky = { background: scene.background, fog: scene.fog };
  scene.background = window.anvilSky.background;
  scene.fog = window.anvilSky.fog;
  const s = sorties.list().find((entry) => entry.id === id);
  let craft = s ? sorties.craft(s.key)?.craft ?? null : null;
  // While it flies out the sortie no longer hands its craft over: it is found in the hangar.
  if (!craft) scene.traverse((o) => {
    if (!craft && o.userData?.spec?.id === id && o.userData.hull) craft = o;
  });
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const other of sorties.list()) {
    const made = other.key === s?.key ? null : sorties.craft(other.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.anvilHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.anvilHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture.
    const mark = (o) => {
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
    return window.anvilHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar part they cross is hidden.
  const V = craft.position.constructor;
  const eye = craft.localToWorld(new V(...v.eye));
  const pts = [];
  for (let x = -7; x <= 7; x += 1.75) for (let z = -11.5; z <= 8; z += 1.5) for (const y of [0.6, 2.2, 3.8, 5.4]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && eye.y > 0.2) continue;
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
        window.anvilHidden.push(o);
        break;
      }
    }
  }
  return window.anvilHidden.length;
}, [SHIP, view]);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene, camera } = window.herdrWorld;
  for (const o of window.anvilHidden ?? []) o.visible = true;
  window.anvilHidden = [];
  if (window.anvilSky) {
    scene.background = window.anvilSky.background;
    scene.fog = window.anvilSky.fog;
  }
  if (window.herdrWorld.camMask !== undefined) camera.layers.mask = window.herdrWorld.camMask;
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

// The frame numbered `n` and its shape, width over height.
function frameOf(n) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`) && f.endsWith('.jpg'));
  if (!ref) return null;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { file: path.join(frames, ref), name: ref.replace(/\.jpg$/, ''), aspect: w / h };
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled
// over its top in a band as wide as its picture, the words wrapped to fit a narrow one. Exported,
// with VIEWS, so the pairs can be made again from the shots alone.
export function pair(n, ours, { missing = null, note = null } = {}) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const wide = (file) => {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).trim().split(' ').map(Number);
    return Math.round((600 * w) / h);
  };
  const half = (file, text) => [
    '(', file, '-resize', 'x600',
    '(', '-size', `${wide(file)}x`, ...(face ? ['-font', face] : []), '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '20', '-gravity', 'center', `caption:${text}`, '-bordercolor', '#111111', '-border', '0x8', ')',
    '+swap', '-background', '#111111', '-append', ')',
  ];
  const ourText = missing ? `ours ${n}: missing ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    ...half(ref.file, `reference ${ref.name}`),
    ...half(ours, ourText),
    '-background', '#111111', '-gravity', 'south', '+append', '-quality', '88', out,
  ]);
  return out;
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn, so a busy page's
// compositor cannot hold it up; written to <dir>/<n>.png.
async function snap(page, dir, n) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 30000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 30 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, press }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  // The page sized to the frame's shape, 600 px high.
  const size = async (view) => {
    const aspect = frameOf(view.n)?.aspect ?? 1.5;
    await page.setViewportSize({ width: Math.round(H * aspect), height: H });
  };
  // One shot: sized, pinned, the overlays hidden, a moment to settle, then read off the canvas.
  const take = async (view, settle = 1400) => {
    await size(view);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov, only: !!view.sky, outside: !!view.outside });
    await bare(page);
    await wait(settle);
    keep(view, await snap(page, dir, view.n));
  };
  const scene = async (seconds) => {
    await page.evaluate((s) => window.herdrWorld.voyage.hold(s), seconds);
    await wait(900);
  };
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);

  // Outside, on the berth, the ramp shut.
  for (const view of wanted(OUTSIDE)) {
    const hidden = await clear(page, { eye: view.eye, sky: view.sky ?? null });
    console.log(view.n, 'hid', hidden);
    await take(view);
  }
  await restore(page);

  // Aboard: walked in as the owner boards, the ramp lowered with F. The outside views with the ramp
  // down are pinned at the porch; the rooms' views stand the feet where the frame's camera stood
  // (in the room's coordinates, the hull's less DECK in y) and look where it looks.
  const ramp = wanted(RAMP);
  const bay = wanted(BAY);
  const deck = wanted(DECK);
  const lift = wanted(LIFT);
  const orbit = wanted(ORBIT);
  const DECK_Y = 0.95;
  const ajar = async () => (await rep(page)).ajar ?? 0;
  const inRoom = async (view, floor) => {
    await size(view);
    await pin(page, { eye: [0, 0, 0], look: [0, 0, 1], fov: 62 });  // wraps the render so a frame can be read off; unpinned below
    await page.evaluate(([v, y0, drop]) => {
      const w = window.herdrWorld;
      w.pinned = null;
      w.grabAny = true;
      const f = w.voyage.drive().feet;
      f.x = v.eye[0];
      f.z = v.eye[2];
      f.y = y0;
      const at = [v.look[0], v.look[1] - drop, v.look[2]];
      f.yaw = Math.atan2(-(at[0] - f.x), -(at[2] - f.z));
      f.pitch = Math.atan2(at[1] - (f.y + 1.7), Math.hypot(at[0] - f.x, at[2] - f.z));
    }, [view, floor, DECK_Y]);
    await bare(page);
    await wait(900);
    keep(view, await snap(page, dir, view.n));
  };
  if (ramp.length || bay.length || deck.length || lift.length || orbit.length) {
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    for (let k = 0; k < 3 && (await ajar()) < 0.01; k += 1) {
      await wait(1500);
      await key(page, 'KeyF');
    }
    for (let i = 0; i < 160 && (await ajar()) < 0.99; i += 1) await wait(250);
    console.log('ramp ajar', await ajar());
  }
  if (ramp.length) {
    for (const view of ramp) {
      const hidden = await clear(page, { eye: view.eye, sky: view.sky ?? null });
      console.log(view.n, 'hid', hidden);
      await take(view);
    }
    await restore(page);
  }
  if (bay.length || deck.length || lift.length || orbit.length) {
    await route(page, [[0, 0, -7.6], [0, 0, -5.0], [0, 0, -3.0]], { label: 'in', tol: 0.3 });
  }
  for (const view of bay) {
    await inRoom({ ...view, eye: [Math.max(-1.2, Math.min(1.2, view.eye[0])), 0, Math.max(-4.9, Math.min(1.6, view.eye[2]))] }, 0);
  }
  if (deck.length || lift.length || orbit.length) {
    await route(page, [[0, 0, 1.2], [0, 0, 1.6], [0, 0, 3.0], [0, 0, 3.95]], { label: 'to the deck', tol: 0.3 });
  }
  for (const view of deck) await inRoom({ ...view, eye: [Math.max(-0.8, Math.min(0.8, view.eye[0])), 0, Math.max(3.95, Math.min(4.3, view.eye[2]))] }, 1.25);
  await restore(page);

  // Seated, T to take off, the lift-off shot as the ship climbs off its berth; orbit.
  if (lift.length || orbit.length) {
    await page.evaluate(() => { window.herdrWorld.pinned = null; });
    await bare(page).catch(() => {});
    await press('deck-pilot');
    await wait(1800);
    await closePanel(page);
    await key(page, 'KeyT');
    const up = await until(page, (x) => x.vmode === 'launch' || x.phase === 'lift', 20000);
    console.log('launch', up.vmode);
    if (lift.length) {
      for (const view of lift) {
        // 'lift': her wheels just off the deck, the wash on it; 'tilt': climbing, the pods swinging.
        await page.waitForFunction(([id, at]) => {
          const { sorties, voyage } = window.herdrWorld;
          const s = sorties.list().find((entry) => entry.id === id);
          const t = s && sorties.track(s.key);
          const d = voyage.drive();
          if (at === 'lift') return d.phase === 'lift' && t && t.at.y - t.home.y > 0.12;
          return d.phase === 'lift' && d.flight > 0.62;
        }, [SHIP, view.at], { timeout: 60000, polling: 30 }).catch(() => console.log(`lift: never reached ${view.at}`));
        const d = await page.evaluate(() => { const { phase, flight } = window.herdrWorld.voyage.drive(); return { phase, flight }; });
        console.log(view.n, 'at', JSON.stringify(d));
        await take(view, 0);
      }
      await restore(page);
    }
    const there = await until(page, (x) => x.vmode === 'orbit' || x.phase === 'orbit', 150000);
    console.log('orbit', there.vmode);
    await wait(2500);
    await key(page, 'KeyV');
    await wait(1500);
    for (const view of orbit) await take(view);
    await restore(page);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
