// Matched shots of the Planet Express ship as it is: for each frame of the reference board
// (refs/planetexpress/board.md), the camera put where it best matches that frame's view of our ship,
// and a pair made of the frame (left) and our shot (right), the same height.
//
// Outside, docked: the camera orbits the berthed hull at the frame's angle, in the hull's own
// coordinates (+z the nose, +x port, the deck y = 0, the hull's axis at y 6). A frame taken in the
// open (space, sky, sea) draws only the hull, against the frame's sky colour; a frame taken in a
// hangar keeps ours and hides only the other ships and what of the hangar stands in the line of
// sight. Frames of the ship in flight are taken again in orbit, from outside (V), so the gear is up
// and the engine burns; the docked shot stands when the outside view cannot be had. Inside: the
// owner boards and stands in the area the frame was taken in, and the camera is held
// where the frame's camera stands, in the room's coordinates (plan.js: true size, the main deck
// y = 0, the hold's floor HOLD_Y). The burn through the window is taken from the captain's chair.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-planetexpress.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. The ship's own code is untouched; the camera is held by
// wrapping the page's render, in this page only. The berth is this page's own (w-planetexpress.mjs).
// Pairs go to PAIRS (default ../pairs beside this rig), the frames are read from REFS (default
// ../../refs/planetexpress).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, key, board } from './common.mjs';
import { SHIP, docked, reacher, closePanel } from './w-planetexpress.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const partsPath = path.join(process.env.LANE, 'world', 'ships', SHIP);
const { HOLD_Y: HY, HELM, LAYOUT } = await import(path.join(partsPath, 'plan.js'));
const { controls } = await import(path.join(partsPath, 'bridge.js'));
const { SECONDS, STAGE } = await import(path.join(partsPath, 'darkmatter.js'));
const SPACE = '#020306';                                            // the sky of a frame taken in space
const TALL = 600;                                                   // every shot's height
// The frames' shapes: seasons 1 to 4 are 4:3 inside a 16:9 frame, season 7 is 16:9.
const WIDE = new Set(['09', '16', '17', '30', '31', '33', '36', '38', '40', '49', '51', '52', '53', '54', '55']);

// Outside, docked, in the hull's coordinates. `sky` draws only the hull against that colour; `up`
// is the camera's up, for a frame where the ship is rolled or climbing; `fly` takes it again in orbit
// from outside; `note` and `missing` go on our half's label.
const OUTSIDE = [
  { n: '01', eye: [-28, 5.2, -0.75], look: [0, 4.45, -0.7], fov: 39, sky: SPACE, fly: true },
  { n: '02', eye: [-36, 5, 0], look: [0, 6, 0.5], fov: 30, sky: SPACE, fly: true, note: 'the asteroids not ours' },
  { n: '03', eye: [-28, -2.5, 15.5], look: [0, 4.35, -0.35], fov: 35, up: [0, 1, 0.2], sky: '#3FDCC8', fly: true },
  { n: '04', eye: [-24, -5, 5], look: [0, 4.35, -0.8], fov: 43, up: [0, 1, 0.64], sky: '#3A9AD0', fly: true },
  { n: '05', eye: [-34, 9, 0], look: [0, 5, -0.5], fov: 34, note: 'on its berth; the pad and the dome not ours' },
  { n: '06', eye: [9, 2.0, -15.5], look: [0, 6.0, -3], fov: 55, note: 'on its berth in our hangar' },
  { n: '07', eye: [0, 5.35, -24.5], look: [0, 4.4, -7.5], fov: 42, sky: '#3F6F78', fly: true, note: 'the full tripod from directly aft' },
  { n: '08', eye: [-15, 13, 28], look: [0, 4.8, 0], fov: 31, sky: SPACE, fly: true },
  { n: '09', eye: [-1.0, 8.9, -3.5], look: [0, 6.5, 2.5], fov: 66, sky: SPACE, note: 'the spine: vent, finned panel, red band, top hatch' },
  { n: '10', eye: [-2.15, 8.15, 3.5], look: [0, 6.60, 1.44], fov: 36, sky: '#7FC8E8', note: 'the open bubble hatch' },
  { n: '11', eye: [-18, 4, 4], look: [0, 7, 3], fov: 42, sky: '#173A4A', fly: true },
  { n: '12', eye: [-4.1, 0.6, 4.75], look: [0, 2, -0.2], fov: 65, note: 'trapezoid bay, inspection plates and landing gear' },
  { n: '13', eye: [-9.5, 7.0, 9.0], look: [0, 5.2, 9.0], fov: 36, sky: '#4FD6C8', note: 'the window strip on the nose' },
  { n: '15', eye: [4.6, 0.95, 14.9], look: [0, 2.55, 7.9], fov: 52, note: 'nose, boarding slot and stair' },
  { n: '46', eye: [-14, 9, 19], look: [0, 5.5, 3], fov: 36, note: 'on its berth; the pad not ours' },
  { n: '47', eye: [14, 1.8, -14], look: [0, 5.5, -8], fov: 46, note: 'on its berth, from low behind' },
  { n: '48', eye: [-6, 5.2, -0.5], look: [0, 5.1, -0.3], fov: 30, note: 'the side door' },
  { n: '49', eye: [1.7, 5.45, -12.9], look: [0, 4.0, -8.35], fov: 47, sky: SPACE, note: 'the cold engine face and pilot bore' },
  { n: '50', eye: [-8, 1.6, 13.5], look: [0, 4.3, 8.4], fov: 46, sky: '#7FD0E0', note: 'the windshield and full nose lip' },
  { n: '41', eye: [-14, 40, -30], look: [0, 4, 0], fov: 45, note: 'our hangar: the shared bay, not the Planet Express shed' },
  { n: '44', eye: [-6.3, 4.55, -11.1], look: [0, 4.2, -7.7], fov: 48, sky: SPACE, fly: true },
  { n: '51', eye: [7, 6.2, 58], look: [0, 6, 0], fov: 24, sky: SPACE, fly: true },
];
// Look inboard from just below the near fin. Include the toothed sector and the
// floor under the deflector with enough height for release.
const LAUNCH = { n: '42', eye: [28, 2.1, -12.1], look: [0, 7.55, -2.65], fov: 50 };

// Inside, in the room's coordinates. `stand` is where the feet are put (so the zone the frame was
// taken in is drawn). `part` with `off` looks at a named part from that offset, in place of `eye`
// and `look`.
const INSIDE = [
  { n: '16', stand: [-0.65, 0, 3.65], eye: [-0.45, 1.66, 3.95], look: [-1.48, 1.3, 0.85], fov: 66, note: 'hall toward the windowed hatch-room door' },
  { n: '17', stand: [-1.5, 0, LAYOUT.hatch.airlock[2]], eye: [0.4, 1.6, LAYOUT.hatch.airlock[2]], look: [-2.45, 1.2, LAYOUT.hatch.airlock[2]], fov: 62, note: 'the airlock door in the hatch room' },
  { n: '18', stand: [0, 0, -2.63], facing: 0, eye: [-1.44, 1.93, 0.31], look: [0.12, 1.0, -2.35], fov: 70, note: 'hatch room, open portal and service well' },
  { n: '19', stand: [0, 0, -3.45], facing: 0, eye: [0, 1.5, -3.38], look: [0, 1.44, -6.0], fov: 71, note: 'lit passage from inside its threshold' },
  { n: '20', stand: [0, 0, 7.85], eye: [0, 1.79, 7.70], look: [0, 1.17, 10.72], fov: 78 },
  { n: '21', stand: [0.8, 0, 7.9], eye: [0.9, 1.55, 9.75], look: [-1.3, 1.3, 6.6], fov: 62 },
  { n: '22', stand: [-0.7, 0, 7.9], eye: [-0.7, 1.45, 7.95], look: [0.1, 1.2, 11.5], fov: 62, note: 'the captain\'s chair and the window' },
  { n: '23', stand: [0, 0, 7.85], eye: [-0.49, 1.53, 7.71], look: [0.38, 1.02, 10.8], fov: 73 },
  { n: '24', stand: [-0.2, 0, 9.4], eye: [0.2, 1.6, 9.9], look: [0.65, 1.27, 7.3], fov: 61 },
  { n: '25', stand: [0, 0, 8.0], eye: [-0.67, 1.42, 8.08], look: [1.7, 1.08, 9.82], fov: 73 },
  { n: '27', stand: [0.45, 0, 8.95], eye: [0.45, 1.4, 8.95], look: [0, 0.85, 9.5], fov: 50 },
  { n: '29', stand: [0.6, 0, 8.9], part: 'pe-throttle', off: [-0.05, 0.42, -0.12], fov: 40 },
  { n: '30', stand: [-1.0, 0, 5.6], eye: [-0.5, 1.65, 6.2], look: [-1.6, 1.3, 1.0], fov: 62, note: 'the hall looking aft' },
  { n: '31', stand: [-0.8, 0, 3.95], eye: [-1.2, 1.5, 3.0], look: [0.75, 1.28, 3.76], fov: 70, note: 'hall door and console bank' },
  { n: '32', stand: [-1.5, 0, -3.5], eye: [-1.38, 1.44, -3.3], look: [-1.92, 1.35, -4.96], fov: 78, note: 'the hammocks and ladder into the ceiling hatch' },
  { n: '32', as: '32desk', stand: [-1.6, 0, -4.0], eye: [-1.95, 1.51, -4.7], look: [-1.38, 0.95, -3.35], fov: 68, note: 'the writing desk by the quarters door' },
  { n: '33', stand: [1.55, 0, -4.1], eye: [1.035, 1.38, -4.0], look: [2.3, 1.1, -4.19], fov: 70, press: 'closet-door', note: 'the supply closet from its doorway' },
  { n: '34', stand: [0, 0, -5.9], eye: [0, 1.7, -5.45], look: [0.3, 1.0, -7.6], fov: 85, note: 'the engine room' },
  { n: '36', stand: [0, HY, 3.0], eye: [0.65, HY + 1.57, 3.48], look: [1.95, HY + 1.33, 3.53], fov: 60, note: 'hold ribs, dome lamp and stacked crates' },
  { n: '37', stand: [0, HY, 3.0], eye: [0, HY + 1.2, 2.6], look: [-1.25, HY + 0.2, 3.2], fov: 55 },
  { n: '38', stand: [1.25, 0, 2.5], eye: [0.93, 1.75, 2.5], look: [3.0, 0.7, 2.5], fov: 74, note: 'the game room' },
  { n: '39', stand: [1.25, 0, 5.25], eye: [0.91, 1.42, 5.53], look: [2.78, 1.1, 4.91], fov: 73, note: 'galley table and bench under the hull\'s two portholes' },
  { n: '40', stand: [1.25, 0, 2.5], eye: [0.86, 1.36, 2.22], look: [3.1, 1.02, 2.22], fov: 82, note: 'blue panel banks, table and central passage' },
  // Round 3's frames.
  { n: '52', stand: [-0.3, 0, -3.45], facing: 0, eye: [-0.4, 1.45, -3.25], look: [0.2, 1.35, -5.2], fov: 72, note: 'the lit passage, the closet door to the right' },
  { n: '53', stand: [-1.2, 0, -1.1], eye: [-0.9, 1.35, -1.1], look: [2.45, 1.2, -1.1], fov: 58, note: 'the nearest flat wall: the hatch room, port side' },
  { n: '54', stand: [1.16, 0, 1.82], eye: [1.16, 1.55, 1.82], look: [2.04, 1.37, 3.37], fov: 64, note: 'the blue monitor, twin grips and game controls' },
  { n: '55', stand: [0, 0, -5.5], eye: [0, 1.45, -5.38], look: [0, 1.25, -7.4], fov: 103, note: 'the two furnaces and the hatch ladder between them' },
];

for (const side of ['port', 'stbd']) {
  const { seat } = controls.find((c) => c.id === `bridge-seat-${side}`);
  INSIDE.push({
    n: '25', as: `25${side}`, stand: seat.stand, sit: `bridge-seat-${side}`,
    eye: seat.eye, look: seat.look, fov: 74,
    note: `${side === 'port' ? 'port' : 'starboard'} station from its seat`,
  });
}

// From the captain's chair during the dark matter burn.
const BURN = { n: '28', eye: HELM.eye, look: HELM.look, fov: 62 };

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on, put in place before every picture taken with it, after
// everything else in the frame has moved it. A view is { eye, look, up, fov } in the drawn scene's
// coordinates, or { craft: { eye, look, up } } in the hull's own, round the craft wherever the drawn
// scene holds it (in orbit). `sky` draws only the hull and the lights, against that colour.
const pin = (page, view) => page.evaluate(([v, id]) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const findCraft = (scene) => {
    let found = null;
    scene?.traverse((o) => { if (!found && (o === w.peCraft || o.userData?.spec?.id === id)) found = o; });
    return found;
  };
  const place = (scene) => {
    const p = w.pinned;
    if (!p) return false;
    const V = camera.position.constructor;
    let eye = new V(...(p.eye ?? [0, 0, 0]));
    let look = new V(...(p.look ?? [0, 0, -1]));
    let up = new V(...(p.up ?? [0, 1, 0]));
    if (p.craft) {
      const craft = findCraft(scene);
      w.pinFound = !!craft;
      if (!craft) return false;
      craft.updateMatrixWorld(true);
      eye = craft.localToWorld(new V(...p.craft.eye));
      look = craft.localToWorld(new V(...p.craft.look));
      up = new V(...(p.craft.up ?? [0, 1, 0])).transformDirection(craft.matrixWorld);
    }
    camera.position.copy(eye);
    camera.up.copy(up).normalize();
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
    return true;
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place(w.scene);
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    const p = w.pinned;
    let kept = null;
    if (cam === camera && place(scene) && p?.sky) {
      // Only the hull and the lights, on a layer of their own, against the frame's sky.
      const craft = findCraft(scene);
      if (craft && !craft.userData.peSky) {
        craft.userData.peSky = true;
        craft.traverse((o) => o.layers.enable(31));
      }
      scene.traverse((o) => { if (o.isLight) o.layers.enable(31); });
      kept = { background: scene.background, fog: scene.fog };
      scene.background = w.peColor.clone().set(p.sky);
      scene.fog = null;
      camera.layers.set(31);
    }
    const done = render(scene, cam);
    if (kept) {
      scene.background = kept.background;
      scene.fog = kept.fog;
      camera.layers.mask = w.camMask;
    }
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, [view, SHIP]);

// The berthed craft, its matrix as it stood when the run began, and a colour to build skies from.
const home = (page) => page.evaluate((id) => {
  const w = window.herdrWorld;
  const s = w.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const craft = w.sorties.craft(s.key).craft;
  craft.updateMatrixWorld(true);
  w.peCraft = craft;
  w.peKey = s.key;
  w.peHome = craft.matrixWorld.clone();
  let color = null;
  craft.traverse((o) => { if (!color && o.material?.color) color = o.material.color; });
  w.peColor = color.clone();
  return s.key;
}, SHIP);

// A view in the hull's coordinates, in the hangar's.
const toWorld = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const V = w.camera.position.constructor;
  const at = (p) => new V(...p).applyMatrix4(w.peHome).toArray();
  const dir = (p) => new V(...p).transformDirection(w.peHome).toArray();
  return { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov, sky: v.sky ?? null };
}, view);

// Outside in the hangar: the other ships hidden, and whatever of the hangar stands between the eye
// and the hull. A frame with a sky hides nothing here: the render draws only the hull's layer.
const clear = (page, v) => page.evaluate((view) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.peHidden ?? []) o.visible = true;
  window.peHidden = [];
  const craft = window.herdrWorld.peCraft;
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === window.herdrWorld.peKey ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.peHidden.push(made);
    }
  }
  if (view.sky) return window.peHidden.length;
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...view.eye);
  const pts = [];
  for (let x = -4; x <= 4; x += 2) for (let z = -12; z <= 10.5; z += 2.5) for (const y of [0.5, 2.5, 5, 7.5, 10, 12.5]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && view.eye[1] > 0.2) continue;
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
        window.peHidden.push(o);
        break;
      }
    }
  }
  return window.peHidden.length;
}, v);

const restore = (page) => page.evaluate(() => {
  for (const o of window.peHidden ?? []) o.visible = true;
  window.peHidden = [];
  window.herdrWorld.pinned = null;
});

// The viewport for frame `n`: as tall as every shot, as wide as the frame's picture.
const fit = (page, n) => page.setViewportSize({ width: Math.round((WIDE.has(n) ? 16 / 9 : 4 / 3) * TALL), height: TALL });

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
function pair(n, ours, { missing = null, note = null } = {}, as = n) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${as}.jpg`);
  const face = font();
  // Each label's size, so it fits across its half: at most 20 pt, a bold letter about 0.6 of that.
  const wide = (file) => Math.round((TALL * Number(execFileSync('magick', ['identify', '-format', '%w', file], { encoding: 'utf8' }))) / Number(execFileSync('magick', ['identify', '-format', '%h', file], { encoding: 'utf8' })));
  const label = (text, file) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', String(Math.min(20, Math.floor((wide(file) - 24) / (0.6 * text.length)))), '-splice', '0x40', '-annotate', '+0+9', text];
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${name}`, path.join(frames, ref)), ')',
    '(', ours, '-resize', 'x600', ...label(ourText, ours), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// True when the picture is one flat colour: nothing of the ship was drawn.
const blank = (file) => Number(execFileSync('magick', [file, '-format', '%[fx:standard_deviation]', 'info:'], { encoding: 'utf8' })) < 0.01;

// A picture of the world as drawn, read off the canvas in the frame it is drawn, written to
// <dir>/<n>.png.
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

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, press, point, evalIn }) => {
  const made = new Map();
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file, extra = {}) => made.set(extra.as ?? view.n, [file, { missing: view.missing ?? null, note: extra.note ?? view.note ?? null }]);
  const reach = reacher(page, { wait, press, point });
  // Every ship drawn in full: a docked ship far off is otherwise drawn as its far version, outside the
  // hull's own group, which the sky frames leave out and the hangar frames hide (hangar.js, ?far=0).
  await page.evaluate(() => history.replaceState(null, '', '?far=0'));
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('craft', await home(page));

  // Outside, docked.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    const hidden = await clear(page, v);
    await fit(page, view.n);
    await pin(page, v);
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden, 'camera in the hull\'s coordinates', JSON.stringify(await page.evaluate(() => { const w = window.herdrWorld; const p = w.peCraft.worldToLocal(w.camera.position.clone()); return [p.x, p.y, p.z, w.camera.fov, w.camera.aspect].map((n) => +n.toFixed(2)); })));
    let file = await snap(page, dir, view.n);
    // A frame that comes out one flat colour (the hull not yet drawn on a slow page) is taken again.
    for (let again = 0; again < 4 && blank(file); again += 1) {
      console.log(view.n, 'WARNING: blank frame, taken again');
      await wait(1500);
      await pin(page, v);
      await wait(1500);
      file = await snap(page, dir, view.n);
    }
    keep(view, file);
  }
  await restore(page);

  // Board directly for the pictures. The verification walk covers the stairs and room joins.
  const inside = wanted(INSIDE);
  const [burn] = wanted([BURN]);
  const [launch] = wanted([LAUNCH]);
  const fly = wanted(OUTSIDE.filter((view) => view.fly));
  if (inside.length || burn || launch || fly.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    console.log('aboard', JSON.stringify(await rep(page)));
  }
  for (const view of inside) {
    await pin(page, null);
    const went = await evalIn(([at, facing]) => window.herdrWorld.voyage.goTo(at, facing), [view.stand, view.facing
      // The feet face the way the camera looks, so the doors and the rooms drawn are those the owner would have.
      ?? (view.eye && view.look ? Math.atan2(view.eye[0] - view.look[0], view.eye[2] - view.look[2]) : Math.PI)]);
    await wait(700);
    if (view.press) {
      await press(view.press);
      await wait(1200);
    }
    if (view.sit) {
      await press(view.sit);
      await until(page, (state) => state.sitting === view.sit, 5000);
      await closePanel(page);
    }
    await fit(page, view.n);
    let { eye, look } = view;
    if (view.part) {
      look = await evalIn((n) => {
        const o = window.herdrWorld.voyage.scene().getObjectByName(n);
        o.updateWorldMatrix(true, true);
        return o.getWorldPosition(o.position.clone()).toArray();
      }, view.part);
      eye = look.map((v, i) => v + view.off[i]);
    }
    // A view from a seat is the seat's own camera, as the owner has it sitting there.
    await pin(page, view.sit ? null : { eye, look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1300);
    console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone));
    keep(view, await snap(page, dir, view.as ?? view.n), { as: view.as });
    if (view.sit) {
      await pin(page, null);
      await key(page, 'Escape');
      await until(page, (state) => !state.sitting, 5000);
    }
  }

  // The captain's chair, the throttle, the burn, and in orbit the hull from outside.
  if (burn || launch || fly.length) {
    await pin(page, null);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [HELM.stand]);
    await wait(900);
    await press('bridge-helm');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    const pointing = await reach('bridge-throttle', 'pe-throttle', { stand: false });
    console.log('throttle', pointing);
    if (launch) {
      const view = await toWorld(page, launch);
      await fit(page, launch.n);
      await pin(page, view);
      await bare(page);
      for (const [as, state, time, note] of [
        ['42a', 'winding', 0.52, 'loaded on the cradle, gear stowing'],
        ['42b', 'winding', 2.26, 'gear up, shoes carrying the belly through pitch'],
        ['42', 'winding', 3.77, 'ignition on the pitched cradle'],
        ['42c', 'lifting', 0.73, 'airborne, shoes clear of the belly'],
      ]) {
        await page.waitForFunction(([phase, after]) => {
          const w = window.herdrWorld;
          const flight = w.sorties.track(w.peKey);
          return flight?.state === phase && flight.t >= after;
        }, [state, time], { timeout: 16000 });
        keep(launch, await snap(page, dir, as), { as, note });
      }
      await pin(page, null);
    }
    if (burn) {
      await fit(page, burn.n);
      await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
      const start = await page.evaluate(() => window.herdrWorld.voyage.drive().t);
      await pin(page, burn);
      await bare(page);
      for (const [as, at, note] of [
        ['28a', STAGE.flash[2] - 0.01, 'ignition from the captain’s seat'],
        ['28', 0.43, 'sustained jump from the captain’s seat'],
        ['28b', 0.94, 'late burn, approaching orbit from the captain’s seat'],
      ]) {
        await page.waitForFunction((after) => window.herdrWorld.voyage.drive().t >= after, start + at * SECONDS.out, { timeout: 12000 });
        keep(burn, await snap(page, dir, as), { as, note });
      }
    }
    await pin(page, null);
    const up = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('orbit', up.phase);
    await wait(2500);
    if (burn) {
      await pin(page, burn);
      await bare(page);
      keep(burn, await snap(page, dir, '28c'), { as: '28c', note: 'settled orbit from the captain’s seat' });
      await pin(page, null);
    }
    if (fly.length) {
      await closePanel(page);
      await key(page, 'KeyV');
      await wait(1500);
      console.log('looking out', JSON.stringify((await rep(page)).view));
      for (const view of fly) {
        await fit(page, view.n);
        await pin(page, { craft: { eye: view.eye, look: view.look, up: view.up }, fov: view.fov, sky: view.sky });
        await bare(page);
        await wait(1400);
        const found = await page.evaluate(() => window.herdrWorld.pinFound);
        if (!found) {
          console.log(view.n, 'WARNING: no craft in the orbit view; the docked shot stands');
          continue;
        }
        const file = await snap(page, path.join(dir, 'orbit'), view.n);
        keep(view, file, { note: `in orbit, the gear up${view.note ? `; ${view.note}` : ''}` });
        // The docked shot kept beside it, for its own pair.
        made.set(`${view.n}d`, [path.join(dir, `${view.n}.png`), { missing: null, note: `docked${view.note ? `; ${view.note}` : ''}` }]);
      }
      await pin(page, null);
      await key(page, 'KeyV');
      await wait(1000);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    await reach('bridge-home', 'pe-home', { stand: false });
    const back = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', back.phase);
  }

  // The pairs. A frame taken in orbit and docked gives two: <n>.jpg (orbit) and <n>d.jpg (docked).
  for (const [n, [file, label]] of [...made.entries()].sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n.slice(0, 2), file, label, n));
};
