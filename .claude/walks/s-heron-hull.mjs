// Shots of the Heron's hull on its berth (hull.js), each from where a reference frame of its kind
// was taken, and a pair of each made with its frame (left) and the shot (right): the body and its
// sections, the canopy and the glazing, the fins as legs with their struts and pads, the quads, the
// nose cluster, the dock and the radiators open as in orbit.
//
//   BERTH=heron PORT=<port> UNCAP=1 node run.mjs "" s-heron-hull.mjs <outdir>
//
// Run it from the walk rig (it imports nothing from it but run.mjs's helpers). ONLY=<name,...>
// shoots only those views. Pairs go to PAIRS (default ../pairs-hull beside the rig) when REFS (the
// reference board's folder, default ../../refs/heron) has the frame. The camera is held by wrapping
// the page's render, in this page only; the other ships, and whatever of the hangar stands between
// the eye and the hull, are hidden while each shot is taken.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';

const HERE = process.cwd();
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', 'heron');
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs-hull');

// Each view in the hull's coordinates (the deck y = 0, the nose up +y, the canopy +z, the hatch -x).
// `frame` is the reference frame it is set beside; `open` lays the radiators open as in orbit;
// `lit` lights the lamps as in flight.
const VIEWS = [
  { name: 'whole', frame: '01', eye: [-15, 2.2, 20], look: [-1.5, 8.6, 0], fov: 46 },
  { name: 'taper', frame: '03', eye: [8.5, 1.4, 10], look: [0, 8.8, 0], fov: 58 },
  { name: 'porch', frame: '05', eye: [-9.5, 1.4, 5.5], look: [-0.8, 6.8, 0.5], fov: 62 },
  { name: 'legs', frame: '13', eye: [-6.2, 0.9, 7.2], look: [-1.6, 1.6, 1.4], fov: 55 },
  { name: 'pad', frame: '42', eye: [6.2, 1.1, 5.6], look: [3.9, 0.55, 2.3], fov: 42 },
  { name: 'canopy', frame: '11', eye: [3.2, 16.8, 8.5], look: [0, 13.6, 1.2], fov: 42 },
  { name: 'dock', frame: '12', eye: [6.2, 14.6, 2.4], look: [1.7, 12.8, 0], fov: 46 },
  { name: 'nose', frame: '10', eye: [3.0, 18.6, -3.4], look: [0, 16.6, 0], fov: 46 },
  { name: 'aft', frame: '07', eye: [6.5, 4.2, -9], look: [0, 5.2, 0], fov: 55, open: true },
  { name: 'front', frame: '08', eye: [0.4, 13.2, 6.5], look: [0, 13.2, 0], fov: 42 },
  { name: 'hatch', frame: '21', eye: [-6.5, 12.0, 2.0], look: [-1.7, 11.6, 0], fov: 46 },
  { name: 'lights', frame: '39', eye: [-3.5, 3.0, 11], look: [0, 6.5, 0], fov: 60, lit: true },
  // What the glass and the open hatch show from outside, and a quad close. `pair` names the pair
  // when its frame is already paired with another view.
  { name: 'cabin', frame: '33', eye: [1.0, 14.9, 5.2], look: [0, 14.55, 0.4], fov: 40 },
  { name: 'below', frame: '25', eye: [2.6, 10.0, 5.6], look: [0, 14.5, 1.2], fov: 45 },
  { name: 'airlock', frame: '21', pair: '21-airlock', eye: [-5.6, 12.6, 1.3], look: [-1.0, 12.25, -0.2], fov: 30 },
  { name: 'quad', frame: '11', pair: '11-quad', eye: [3.4, 15.9, 3.0], look: [1.4, 15.25, 1.4], fov: 38 },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view in the world from now on, put in place before every picture drawn.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    camera.position.set(...p.eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(new V(...p.look));
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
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
    w.heronApply?.();
    const done = render(scene, cam);
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// The view in the world: through the berthed hull's own matrix.
const toWorld = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const V = w.camera.position.constructor;
  const m = w.heronHull.matrixWorld;
  return { eye: new V(...v.eye).applyMatrix4(m).toArray(), look: new V(...v.look).applyMatrix4(m).toArray(), fov: v.fov };
}, view);

// The other ships hidden, and whatever of the hangar stands between the eye and the hull.
const clear = (page, eye) => page.evaluate((at) => {
  const w = window.herdrWorld;
  for (const o of w.heronHidden ?? []) o.visible = true;
  w.heronHidden = [];
  const own = new Set();
  w.heronCraft.traverse((o) => own.add(o));
  for (const s of w.sorties.list()) {
    const made = s.key === w.heronKey ? null : w.sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      w.heronHidden.push(made);
    }
  }
  const V = w.camera.position.constructor;
  const eye = new V(...at);
  const pts = [];
  for (const x of [-2.5, 0, 2.5]) for (const z of [-2.5, 0, 2.5]) for (const y of [0.4, 3, 7, 11, 15, 18]) pts.push(w.heronHull.localToWorld(new V(x, y, z)));
  w.scene.traverse((o) => {
    if (!(o.isMesh || o.isSprite) || !o.visible || own.has(o) || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && at[1] > 0.2) return;
    for (const to of pts) {
      const d = to.clone().sub(eye);
      const far = d.length();
      d.normalize();
      let [lo, hi, hit] = [0, far - 0.5, true];
      for (const k of ['x', 'y', 'z']) {
        if (Math.abs(d[k]) < 1e-9) {
          if (eye[k] < b.min[k] || eye[k] > b.max[k]) hit = false;
          continue;
        }
        let [a, c] = [(b.min[k] - eye[k]) / d[k], (b.max[k] - eye[k]) / d[k]];
        if (a > c) [a, c] = [c, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, c);
        if (lo > hi) hit = false;
      }
      if (hit) {
        o.visible = false;
        w.heronHidden.push(o);
        return;
      }
    }
  });
  return w.heronHidden.length;
}, eye);

// The hull's own state forced for a shot (the radiators open as in orbit, the lamps lit as coming
// in to land), by running the hull part's own idle for that state just before each picture.
const force = (page, { open = false, lit = false }) => page.evaluate(async ([o, l]) => {
  const w = window.herdrWorld;
  const own = w.heronCraft.userData.parts?.hull;
  if (!own) return 'no hull parts';
  w.heronHullPart ??= await import('/world/ships/heron/hull.js');
  w.heronState = o ? { phase: 'orbit', stroke: 1, sway: [0, 0] } : l ? { phase: 'drop', stroke: 1, sway: [0, 0] } : null;
  w.heronApply = () => {
    if (!w.heronState) return;
    if (w.heronState.phase === 'orbit') own.open = 1;
    w.heronHullPart.idle(performance.now() / 1000, own, w.heronState);
  };
  return w.heronState?.phase ?? 'as it is';
}, [open, lit]);

// A picture read off the canvas in the frame it is drawn.
async function snap(page, dir, name) {
  const got = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 20000);
  }));
  if (!got) throw new Error(`FAILED: no frame drawn for ${name}`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${name}.png`);
  writeFileSync(file, Buffer.from(got.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

// The pair: the frame and the shot side by side, 600 px high.
function pair(view, ours) {
  const frames = path.join(REFS, 'frames');
  const ref = existsSync(frames) ? readdirSync(frames).find((f) => f.startsWith(`${view.frame}-`) && f.endsWith('.jpg')) : null;
  if (!ref) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${view.pair ?? `${view.frame}-${view.name}`}.jpg`);
  execFileSync('magick', [path.join(frames, ref), '-resize', 'x600', '(', ours, '-resize', 'x600', ')', '-background', '#111111', '+append', '-quality', '88', out]);
  return out;
}

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || 'out');
  await page.waitForFunction(() => window.herdrWorld?.sorties?.list().some((s) => window.herdrWorld.sorties.craft(s.key)?.craft?.userData?.spec?.id === 'heron'), null, { timeout: 90000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('berth', await page.evaluate(() => {
    const w = window.herdrWorld;
    const s = w.sorties.list().find((it) => w.sorties.craft(it.key)?.craft?.userData?.spec?.id === 'heron');
    w.heronKey = s.key;
    w.heronCraft = w.sorties.craft(s.key).craft;
    w.heronHull = w.heronCraft.userData.hull;
    w.heronCraft.updateMatrixWorld(true);
    return s.key;
  }));
  await page.setViewportSize({ width: 1100, height: 800 });
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.name))) {
    const v = await toWorld(page, view);
    console.log(view.name, 'hid', await clear(page, v.eye), await force(page, view));
    await pin(page, v);
    await bare(page);
    await wait(1500);
    const file = await snap(page, dir, view.name);
    console.log('pair', pair(view, file));
  }
};
