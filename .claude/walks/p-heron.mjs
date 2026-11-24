// Matched shots of the Heron as it is: for each frame of the reference board (refs/heron/board.md),
// the camera put where it best matches that frame's view of our ship, and a pair made of the frame
// (left) and our shot (right), the same height. The Heron is an original design and the frames are
// real craft of its kind, so each pair sets a real lander, tail-sitter or test vehicle beside the
// nearest view of the Heron.
//
// Outside, docked: the camera orbits the berthed hull at the frame's angle, with the other ships and
// whatever of the hangar stands in the line of sight hidden; a frame taken under open sky hides the
// hangar altogether against the frame's sky. The way aboard: the owner boards, the boarding scene is
// held at the moment the frame matches (the booms out, the hatch down as a gangway, the lift on the
// deck, half way up, or at the hatch), and the camera is held outside. The cockpit: the owner is in
// the seat and the camera is held where the frame's camera stands. Flight: the owner takes off with
// T and each frame is caught as the ship winds up and rises off its berth, or settles back on it,
// from a camera on the deck that keeps the ship in view; in orbit the camera rides with the ship,
// set round it from the view the world itself gives there.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-heron.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. The ship's own code is untouched; the camera is held by
// wrapping the page's render, in this page only. The berth is this page's own (w-heron.mjs). Pairs
// go to PAIRS (default ../pairs beside this rig), the frames are read from REFS (default
// ../../refs/heron).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, key, closePanel } from './common.mjs';
import { docked } from './w-heron.mjs';

const SHIP = 'heron';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 600;                                                      // every shot's height; its width follows its frame
const SEAT = { eye: [0, 8.48, -0.22], look: [0, 7.61, 19.78] };     // heron.js SEAT
const ON = 8.2;                                                     // heron.js: on the lift at the deck
const UP = 12.8;                                                    // the lift at the hatch

// The hull's coordinates: the deck y = 0, the nose up +y to 13.45, the canopy in the +z face of the
// nose section, the hatch in the -x face (sill 7.25), the three fins aft (-z) and at +-60 degrees
// either side of +z, the lift let down at x = -2.86. `sky` hides the hangar and sets the background;
// `up` is the camera's up for a view straight down.
const OUTSIDE = [
  { n: '01', eye: [-16, 1.4, 22], look: [-2.4, 6.8, 0], fov: 42, note: 'on its berth, the hangar for the Moon' },
  { n: '02', eye: [0, 1.7, 34], look: [0, 6.4, 0], fov: 34, note: 'alone; the frame sets three landers side by side' },
  { n: '03', eye: [7, -4.5, 9], look: [0, 6.6, 0], fov: 50, sky: '#5B80B0', note: 'from below, the deck hidden for the sky' },
  { n: '06', eye: [0, 40, 0.01], look: [0, 0, 0], fov: 30, up: [0, 0, 1], sky: '#EEEEEE', note: 'from above: three fins where the Pogo has four tips' },
  { n: '13', eye: [-7, 1.0, 9], look: [0, 2.6, 0], fov: 55, note: 'the fins and engine skirt at the deck' },
  { n: '15', eye: [8, 1.7, 14], look: [0, 3.6, 0], fov: 50 },
];

// The boarding scene held at `t` seconds (heron.js: booms out by 2.4, hatch down by 3.2, the lift out
// by 4.2 and on the deck by 7.0, the owner on it at 8.2, at the hatch at 12.8), shot from outside.
const SCENE = [
  { n: '05', t: UP, eye: [-10, 0.6, 6], look: [-1.2, 7.4, 0], fov: 62, note: 'the lift at the hatch where the Pogo has its scaffold' },
  { n: '16', t: UP, eye: [-14, 9, 10], look: [-1.6, 6, 0], fov: 45, note: 'the lift at the hatch, where Blue Moon has its stair tower' },
  { n: '17', t: 10.4, eye: [-9, 1.7, 15], look: [-1.8, 6.8, 0], fov: 50, note: 'the booms, cables and lift half way up' },
  { n: '18', t: 10.8, eye: [-1.9, 1.5, -2.4], look: [-2.86, 6.2, 0], fov: 62, note: 'the lift on its cables, from below beside the hull' },
  { n: '19', t: 7.6, eye: [-3.4, 1.7, -4.4], look: [-2.86, 1.0, 0], fov: 50, note: 'the lift on the deck' },
  { n: '20', t: 7.6, eye: [-6.4, 1.5, 3.4], look: [-2.2, 1.2, -0.4], fov: 55, note: 'the lift on the deck beside a fin' },
  { n: '21', t: 13.4, eye: [-4.2, 8.2, 1.3], look: [-1.3, 7.95, 0], fov: 45, note: 'the hatch open as a gangway' },
  { n: '23', t: UP, eye: [-5, 3.5, 3.5], look: [-1.6, 7.5, 0], fov: 45, note: 'the hatch, gangway and lift; no ladder or porch' },
  { n: '24', t: 7.6, eye: [-5.8, 1.5, -1.6], look: [-3.4, 0.9, 1.4], fov: 50, missing: 'a ladder on a leg (nearest: the fin by the lift on the deck)' },
  { n: '25', t: UP, eye: [-4.6, 5.0, 3.2], look: [-1.2, 9.0, 0.3], fov: 55, note: 'the lift at the hatch beside the canopy' },
  { n: '32', t: 4.0, eye: [0.6, 7.4, 10], look: [0, 8.2, 0], fov: 50, note: 'the canopy from in front; its glass shows nothing of the cockpit' },
  { n: '33', t: 4.0, eye: [-3.5, 8.0, 7.5], look: [0, 8.4, 0], fov: 40, note: 'the canopy and open hatch; the cockpit does not show through' },
];

// In the seat, docked, the camera held where the frame's camera stands, in the hull's coordinates.
const CABIN = [
  { n: '22', eye: [0.55, 8.45, 0.25], look: [-0.9, 8.0, -0.1], fov: 70, missing: 'an airlock room (nearest: the hatch in the cabin wall)' },
  { n: '26', eye: [0, 9.0, -0.6], look: [0, 8.3, 1.5], fov: 75, note: 'from the back of the cabin over the seat' },
  { n: '27', eye: [0.15, 8.55, 0.05], look: [-0.25, 8.25, 0.62], fov: 52 },
  { n: '28', eye: [0.4, 9.5, -0.45], look: [-0.2, 8.2, 0.6], fov: 110, note: 'a wide lens from the back corner; no crew modelled' },
  { n: '29', eye: SEAT.eye, look: [0, 3.2, 14], fov: 60, note: 'from the seat, docked: the hangar deck for the ground' },
  { n: '30', eye: SEAT.eye, look: SEAT.look, fov: 62, note: 'the view from the seat' },
  { n: '31', eye: [0, 9.88, 0], look: [0, 7.2, 0.001], fov: 105, up: [0, 0, 1], missing: 'a round crew deck (ours: one small cabin, from the ceiling)' },
];

// Flight, caught as it happens. `state` is the sortie's ('winding' on the berth, 'lifting' off it,
// 'landing' onto it) and `h` how high its base must be; the eye is on the deck in the berth's
// coordinates, and the camera keeps `follow` metres over the ship's base in view.
const LIFTOFF = [
  { n: '43', state: 'winding', after: 0.6, eye: [-12, 1.5, 9], follow: 4.5, fov: 50, note: 'winding up on its berth' },
  { n: '04', state: 'winding', after: 1.1, eye: [3, 1.2, 24], follow: 6.5, fov: 40, note: 'winding up on its berth' },
  { n: '36', state: 'lifting', h: 1.0, eye: [3, 0.4, 15], follow: 7, fov: 55, note: 'just off its berth' },
  { n: '37', state: 'lifting', h: 3.0, eye: [-6, 1.5, 22], follow: 6, fov: 40, note: 'rising off its berth' },
  { n: '40', state: 'lifting', h: 6.0, eye: [8, 3, 45], follow: 4, fov: 30, note: 'rising off its berth' },
  { n: '34', state: 'lifting', h: 9.0, eye: [-30, 2, 60], follow: 5, fov: 30, note: 'rising straight up off its berth' },
];
const LANDING = [
  { n: '39', state: 'landing', h: 5.0, eye: [0, 2, 18], follow: 5, fov: 55, note: 'settling onto its berth' },
  { n: '35', state: 'landing', h: 2.5, eye: [10, 1, 30], follow: 6, fov: 35, note: 'settling onto its berth' },
  { n: '42', state: 'landing', h: 0.8, eye: [8, 2, 50], follow: 6, fov: 18, note: 'touching down on its berth' },
];

// In orbit, round the ship's middle, in its own coordinates (+y its nose, +z its canopy face).
// `behind` puts the eye `dist` metres from the ship on the side away from the planet it circles,
// so the planet lies behind the ship; without it the eye is between them, with space behind.
// `rise` is along the nose and `side` across; `up: 'out'` turns the camera so the planet is
// below, for a frame with the ground under a craft in level flight. `eye` and `look` in place of
// those give the view in the ship's coordinates outright. 41 is the world's own orbit camera,
// astern of the ship with the engine skirt toward it.
const ORBIT = [
  { n: '41', own: true, note: 'in orbit, the world\'s own view: astern, the engine skirt lit' },
  { n: '07', behind: true, dist: 22, rise: -3, side: 5, fov: 45, note: 'in orbit, the planet behind' },
  { n: '08', behind: true, dist: 18, rise: 9, side: -6, fov: 45, note: 'in orbit, the planet behind' },
  { n: '09', behind: true, dist: 18, rise: -9, side: 6, fov: 45, note: 'in orbit, from below, the planet behind' },
  { n: '10', behind: true, dist: 30, rise: 14, side: 12, fov: 35, note: 'in orbit, the planet behind' },
  { n: '11', eye: [3, 20, 9], look: [0, 9, 0.5], fov: 38, note: 'in orbit, the canopy face from above' },
  { n: '12', eye: [1.5, 16.5, 3], look: [0, 12, 0], fov: 50, missing: 'a roof hatch and docking ring (ours: the nose cap and mast)' },
  { n: '14', dist: 22, rise: 3, side: -6, fov: 45, note: 'in orbit' },
  { n: '38', behind: true, dist: 24, rise: 0, side: 10, up: 'out', fov: 40, note: 'in orbit, nose first along its path, the planet below' },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on, put in place before every picture taken with it, after
// everything else in the frame has moved it. A view is { eye, look, up, fov } in the world, or
// { follow } (the look kept that far over the ship's base as it flies), or { orbit } (set round the
// ship in the scene the world draws in orbit, in the ship's own coordinates).
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage, sorties } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = (scene) => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    let eye = new V(...(p.eye ?? [0, 0, 0]));
    let look = new V(...(p.look ?? [0, 0, -1]));
    let up = new V(...(p.up ?? [0, 1, 0]));
    if (p.follow !== undefined) {
      const t = sorties.track(p.key);
      look = t.at.clone().add(new V(0, p.follow, 0));
    }
    if (p.orbit) {
      const craft = scene?.children?.find((o) => o.userData?.spec?.id === 'heron');
      if (!craft) return;
      craft.updateMatrixWorld(true);
      const q = craft.getWorldQuaternion(new craft.quaternion.constructor());
      const o = p.orbit;
      const mid = new V(0, 6.7, 0);
      const Y = new V(0, 1, 0);
      const P = craft.localToWorld(mid.clone()).negate().normalize().applyQuaternion(q.clone().invert());  // toward the planet, at the cosmos's origin
      const S = new V().crossVectors(P, Y).normalize();
      const eyeL = o.eye ? new V(...o.eye) : mid.clone().addScaledVector(P, o.behind ? -o.dist : o.dist).addScaledVector(Y, o.rise ?? 0).addScaledVector(S, o.side ?? 0);
      const lookL = o.look ? new V(...o.look) : mid.clone();
      eye = craft.localToWorld(eyeL);
      look = craft.localToWorld(lookL);
      up = (o.up === 'out' ? P.clone().negate() : Y).applyQuaternion(q);
    }
    camera.position.copy(eye);
    camera.up.copy(up).normalize();
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);                              // under open sky: only what is on the ship's own layer
    camera.updateMatrixWorld(true);
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place(w.scene);
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place(scene);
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

// A view in the hull's coordinates, in the hangar's: through the berthed craft's own matrix as it
// stood when the run began.
const toWorld = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const V = w.camera.position.constructor;
  const m = w.heronHome;
  const at = (p) => new V(...p).applyMatrix4(m).toArray();
  const dir = (p) => new V(...p).transformDirection(m).toArray();
  return { eye: at(v.eye), look: v.look ? at(v.look) : null, up: v.up ? dir(v.up) : null, fov: v.fov, follow: v.follow, key: w.heronKey };
}, view);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, under open sky, everything but the hull itself, against its sky.
const clear = (page, views) => page.evaluate((list) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.heronHidden ?? []) o.visible = true;
  window.heronHidden = [];
  if (window.heronSky === undefined) window.heronSky = { background: scene.background, fog: scene.fog };
  scene.background = window.heronSky.background;
  scene.fog = window.heronSky.fog;
  const craft = window.herdrWorld.heronCraft;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === window.herdrWorld.heronKey ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.heronHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  const sky = list.find((v) => v.sky)?.sky;
  if (sky) {
    for (const o of solid) {
      o.visible = false;
      window.heronHidden.push(o);
    }
    const mark = (o) => {
      o.layers.enable(31);
      o.children.forEach(mark);
    };
    mark(craft);
    scene.traverse((o) => {
      if (o.isLight) o.layers.enable(31);
    });
    const tone = craft.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(sky);
    scene.fog = null;
    return window.heronHidden.length;
  }
  // Lines of sight from each eye to points over the hull, and up the column it rises in: any
  // hangar box they cross is hidden.
  const V = craft.position.constructor;
  const pts = [];
  for (let x = -3.5; x <= 3.5; x += 1.75) for (let z = -3.5; z <= 3.5; z += 1.75) for (const y of [0.6, 3, 6, 9, 12, 15, 19, 24]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const v of list) {
    const eye = new V(...v.eye);
    for (const o of solid) {
      if (!o.visible || !o.geometry) continue;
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
          window.heronHidden.push(o);
          break;
        }
      }
    }
  }
  return window.heronHidden.length;
}, views);

// Everything hidden shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.heronHidden ?? []) o.visible = true;
  window.heronHidden = [];
  if (window.heronSky) {
    scene.background = window.heronSky.background;
    scene.fog = window.heronSky.fog;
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

// The frame for `n`, and its width at the shots' height.
function frameOf(n) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`) && f.endsWith('.jpg'));
  if (!ref) return null;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { file: path.join(frames, ref), name: ref.replace(/\.jpg$/, ''), full: Math.round((H * w) / h), width: Math.max(400, Math.min(1600, Math.round((H * w) / h))) };
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled over
// its top.
function pair(n, ours, { missing = null, note = null } = {}) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  // Each label sized to fit over its own half: about 0.6 of the point size a letter, 20 at most.
  const label = (text, wide) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', String(Math.max(11, Math.min(20, Math.floor((wide - 16) / (text.length * 0.6))))), '-splice', '0x40', '-annotate', '+0+10', text];
  const [ow, oh] = execFileSync('magick', ['identify', '-format', '%w %h', ours], { encoding: 'utf8' }).trim().split(' ').map(Number);
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    '(', ref.file, '-resize', `x${H}`, ...label(`reference ${ref.name}`, ref.full), ')',
    '(', ours, '-resize', `x${H}`, ...label(ourText, Math.round((H * ow) / oh)), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn, so a busy page's
// compositor cannot hold it up; written to <dir>/<n>.png. `when` holds it until the sortie is in
// that state and that high (or past it), and gives back what it was when taken.
async function snap(page, dir, n, when = null) {
  const stall = new Promise((done) => setTimeout(() => done(null), 150000));     // a page that stops drawing altogether
  const got = await Promise.race([stall, page.evaluate((c) => new Promise((done) => {
    const w = window.herdrWorld;
    const t0 = performance.now();
    const order = ['docked', 'winding', 'lifting', 'outbound', 'arriving', 'inbound', 'landing'];
    const ready = () => {
      if (!c) return true;
      const t = w.sorties.track(w.heronKey);
      const h = t.at.y - w.heronBase;
      const since = (performance.now() - (w.heronSince?.[t.state] ?? performance.now())) / 1000;
      if (c.state === 'landing') return (t.state === 'landing' && h <= c.h) || t.state === 'docked' && w.heronLanded;
      if (t.state !== c.state) return order.indexOf(t.state) > order.indexOf(c.state);
      return c.h !== undefined ? h >= c.h : since >= (c.after ?? 0);
    };
    const wait = () => {
      if (performance.now() - t0 > 90000) return done(null);
      if (!ready()) return requestAnimationFrame(wait);
      const t = w.sorties.track(w.heronKey);
      const info = { state: t.state, h: +(t.at.y - w.heronBase).toFixed(2) };
      w.grab = (data) => done({ data, ...info });
      setTimeout(() => { if (w.grab) { w.grab = null; done(null); } }, 20000);
    };
    wait();
  }), when)]);
  if (!got) throw new Error(`FAILED: no frame drawn for ${n}`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(got.data.split(',')[1], 'base64'));
  console.log(`shot ${file}${when ? `  (${got.state}, base ${got.h} m up)` : ''}`);
  return file;
}

// The size of the page for frame `n`: the frame's shape, H high.
const fit = async (page, n) => {
  const ref = frameOf(n);
  await page.setViewportSize({ width: ref ? ref.width : 900, height: H });
};

// The pairs again from shots already taken in `dir`, with no browser, for a change of label:
//   node -e "import('./p-heron.mjs').then((m) => m.remake('<ours dir>'))"
export function remake(dir) {
  for (const view of [...OUTSIDE, ...SCENE, ...CABIN, ...LIFTOFF, ...LANDING, ...ORBIT].sort((a, b) => a.n.localeCompare(b.n))) {
    const file = path.join(dir, `${view.n}.png`);
    if (existsSync(file)) console.log('pair', pair(view.n, file, { missing: view.missing ?? null, note: view.note ?? null }));
  }
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  const told = await docked(page);
  console.log('berthed in this page', JSON.stringify(told));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  // The berthed hull as it stands, and the sortie's state changes timed, for the flight shots.
  await page.evaluate((k) => {
    const w = window.herdrWorld;
    w.heronKey = k;
    w.heronCraft = w.sorties.craft(k).craft;
    w.heronCraft.updateMatrixWorld(true);
    w.heronHome = w.heronCraft.matrixWorld.clone();
    w.heronBase = w.sorties.track(k).home.y;
    w.heronSince = {};
    let last = null;
    const watch = () => {
      const s = w.sorties.track(k).state;
      if (s !== last) {
        w.heronSince[s] = performance.now();
        if (s === 'landing') w.heronLanded = true;
        last = s;
      }
      requestAnimationFrame(watch);
    };
    watch();
  }, told.key);

  // Outside, docked.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    await fit(page, view.n);
    const hidden = await clear(page, [{ ...v, sky: view.sky ?? null }]);
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // The way aboard: the scene held at each frame's moment.
  const scene = wanted(SCENE);
  const cabin = wanted(CABIN);
  const lift = wanted(LIFTOFF);
  const land = wanted(LANDING);
  const orbit = wanted(ORBIT);
  if (scene.length || cabin.length || lift.length || land.length || orbit.length) {
    console.log('board', await page.evaluate((k) => window.herdrWorld.voyage.board(k), told.key));
    await until(page, (r) => r.mode === 'scene', 90000);
  }
  for (const view of scene) {
    await page.evaluate((t) => window.herdrWorld.voyage.hold(t), view.t);
    const v = await toWorld(page, view);
    await fit(page, view.n);
    const hidden = await clear(page, [v]);
    await pin(page, v);
    await bare(page);
    await wait(1500);
    console.log(view.n, 'held at', view.t, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // The seat.
  if (cabin.length || lift.length || land.length || orbit.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await key(page, 'Space');
    const sat = await until(page, (r) => r.mode === 'seated', 90000);
    console.log('seated', sat.mode, sat.where);
    await wait(1500);
    await closePanel(page);
  }
  for (const view of cabin) {
    const v = await toWorld(page, view);
    await fit(page, view.n);
    await pin(page, v);
    await bare(page);
    await wait(1200);
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // Take off, caught from the deck.
  if (lift.length || land.length || orbit.length) {
    const eyes = [];
    for (const view of [...lift, ...land]) eyes.push(await toWorld(page, view));
    const hidden = await clear(page, eyes);
    console.log('hidden for the flight shots', hidden);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    await closePanel(page);
    await key(page, 'KeyT');
    await until(page, (r) => r.vmode === 'launch', 15000);
    await bare(page);
    for (const view of lift) {
      const v = await toWorld(page, view);
      await fit(page, view.n);
      await pin(page, v);
      keep(view, await snap(page, dir, view.n, { state: view.state, h: view.h, after: view.after }));
    }
    await pin(page, null);
    await restore(page);
    const up = await until(page, (r) => r.vmode === 'orbit', 150000);
    console.log('orbit', up.vmode);
    await wait(3000);
  }

  // In orbit, round the ship.
  if (orbit.length) {
    await bare(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await wait(800);
    for (const view of orbit) {
      await fit(page, view.n);
      await pin(page, view.own ? null : { orbit: view, fov: view.fov });
      await wait(1400);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
  }

  // Home, caught settling onto the berth from the deck.
  if (lift.length || land.length || orbit.length) {
    const eyes = [];
    for (const view of land) eyes.push(await toWorld(page, view));
    if (eyes.length) await clear(page, eyes);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { window.herdrWorld.heronLanded = false; });
    await key(page, 'KeyB');
    for (const view of land) {
      const v = await toWorld(page, view);
      await fit(page, view.n);
      await pin(page, v);
      await bare(page);
      keep(view, await snap(page, dir, view.n, { state: view.state, h: view.h }));
    }
    await pin(page, null);
    await restore(page);
    const home = await until(page, (r) => r.vmode === 'base', 150000);
    console.log('home', home.vmode, JSON.stringify(await rep(page)));
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
