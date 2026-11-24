// Matched shots of the Wasp's hull: for each hull frame of the reference board (refs/wasp/board.md,
// "Hull, outside": 01-14), the camera put where it best matches that frame's view of our ship, and
// a pair made of the frame (left) and our shot (right). Then the gear folding: the landed stance with
// the gear half up and fully up (the hangar's own fold), and close views of the chin window, a
// nozzle's cold throat and an intake. Port is +x, the pilot's left: a frame with the nose to the left
// shows the port flank, so its camera stands on +x.
//
//   PORT=<port> UNCAP=1 BERTH=wasp PAIRS=<pairs dir> node run.mjs "" hull-wasp.mjs <shots dir>
//
// ONLY=<n,n,...> shoots only those views (numbers or names). Copy p-wasp.mjs and w-wasp.mjs into the
// rig beside this file; their berth (docked) and pairing (pair) are used. The ship's code is
// untouched; the camera is held by wrapping the page's render, in this page only.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { docked } from './w-wasp.mjs';
import { pair } from './p-wasp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', 'wasp');
const H = 600;                                                      // every shot's height; its width is its frame's, or 4:3

// Views in the hull's coordinates (+z the nose, +x port, the deck y = 0). `sky` hides the hangar,
// for a frame in the air; `up` is the camera's up; `gear` folds the gear that far before the shot.
const VIEWS = [
  { n: '01', eye: [-15, 1.5, -0.6], look: [0, 1.45, -0.6], fov: 34, note: 'true side, the starboard flank' },
  { n: '02', eye: [9, 2.7, 8.5], look: [0, 1.3, -0.6], fov: 40, note: 'front three-quarter, the port flank' },
  { n: '03', eye: [0, 1.25, 10], look: [0, 1.35, 0], fov: 46, note: 'head-on' },
  { n: '04', eye: [-3.0, 2.5, 6.2], look: [0, 1.45, 1.2], fov: 50, note: 'nose close' },
  { n: '05', eye: [8, 3.2, -9], look: [0, 1.5, -1.2], fov: 40, note: 'rear three-quarter, the port flank' },
  { n: '06', eye: [-3, -9, 0.5], look: [0, 1.2, -0.6], fov: 50, up: [0, 0, 1], sky: '#A9C9EA', note: 'from below, the hangar hidden' },
  { n: '07', eye: [-6.5, 6.5, 6.5], look: [0, 1.3, 0.2], fov: 45, note: 'front, from above' },
  { n: '08', eye: [8, 1.6, 5.5], look: [0, 1.35, -0.6], fov: 40, note: 'front three-quarter, the port flank' },
  { n: '09', eye: [5.5, 2.0, -9.5], look: [0, 1.6, -2], fov: 40, note: 'rear three-quarter: nozzles and fin' },
  { n: '10', eye: [-9, 1.4, 4], look: [0, 1.25, -0.6], fov: 38, note: 'side three-quarter, the starboard flank' },
  { n: '11', eye: [-7, 1.9, 5.5], look: [0, 1.3, -0.6], fov: 50, note: 'side three-quarter in the hangar' },
  { n: '12', eye: [0, 22, -0.6], look: [0, 1.3, -0.6], fov: 34, up: [0, 0, 1], sky: '#9DB8DE', note: 'plan from above, the hangar hidden' },
  { n: '13', eye: [-16, 26, 13], look: [0, 1.3, 0], fov: 38, note: 'from high above on its berth' },
  { n: '14', eye: [-7, 0.9, 6], look: [0, 1.0, -0.6], fov: 45, note: 'landed stance: three short legs' },
  { n: 'gear-half', eye: [-7, 0.9, 6], look: [0, 1.0, -0.6], fov: 45, gear: 0.5 },
  { n: 'gear-up', eye: [-7, 0.9, 6], look: [0, 1.0, -0.6], fov: 45, gear: 1 },
  { n: 'chin', eye: [1.6, 1.0, 3.6], look: [0, 0.95, 2.35], fov: 40 },
  { n: 'nozzle', eye: [4.3, 1.55, -2.6], look: [3.4, 1.36, -0.8], fov: 40 },
  { n: 'intake', eye: [3.1, 1.6, 3.9], look: [3.4, 1.36, 2.0], fov: 40 },
  { n: 'beam-top', eye: [2.6, 3.4, 1.6], look: [1.6, 1.4, -0.4], fov: 50 },
];

// Hold the camera at a view from now on, placed before every picture taken with it, in the hull's
// coordinates (window.pCraft). `only` draws only layer 31 (the hull and the lights).
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const V = camera.position.constructor;
  const place = () => {
    const p = w.pinned;
    const craft = w.pCraft;
    if (!p || !craft) return;
    craft.updateWorldMatrix(true, false);
    camera.position.copy(craft.localToWorld(new V(...p.eye)));
    camera.up.copy(new V(...(p.up ?? [0, 1, 0])).transformDirection(craft.matrixWorld));
    camera.lookAt(craft.localToWorld(new V(...p.look)));
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);
    camera.updateMatrixWorld(true);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    const done = render(scene, cam);
    if (cam === camera && w.grab && w.pinned) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// The other ships hidden, and what of the hangar stands between the eye and the hull; for a frame in
// the air, everything but the hull (and its ground equipment) against its sky.
const clear = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { sorties, scene } = w;
  for (const o of w.pHidden ?? []) o.visible = true;
  w.pHidden = [];
  if (w.pSky === undefined) w.pSky = { background: scene.background, fog: scene.fog };
  scene.background = w.pSky.background;
  scene.fog = w.pSky.fog;
  const craft = w.pCraft;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.id === 'wasp' ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      w.pHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      w.pHidden.push(o);
    }
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          w.pHidden.push(o);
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
    let tone = null;
    craft.traverse((o) => {
      if (!tone && o.material?.color) tone = o.material.color.clone();
    });
    scene.background = tone.set(v.sky);
    scene.fog = null;
    return w.pHidden.length;
  }
  const V = craft.position.constructor;
  const eye = craft.localToWorld(new V(...v.eye));
  const pts = [];
  for (let x = -4.5; x <= 4.5; x += 1.5) for (let z = -5.5; z <= 4; z += 1.5) for (const y of [0.3, 1.3, 2.4]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        w.pHidden.push(o);
        break;
      }
    }
  }
  return w.pHidden.length;
}, view);

// The gear folded `up` of the way (0 down, 1 gone), as the hangar folds it in flight.
const gear = (page, up) => page.evaluate(async (k) => {
  const { setGear } = await import('/world/ships/index.js');
  setGear(window.herdrWorld.pCraft, k);
}, up);

const frames = path.join(REFS, 'frames');
const refOf = (n) => readdirSync(frames).find((f) => f.startsWith(`${n}-`));

async function fit(page, n) {
  const ref = refOf(n);
  const [w, h] = ref ? execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).trim().split(' ').map(Number) : [4, 3];
  await page.setViewportSize({ width: Math.round((H * w) / h), height: H });
}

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

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => (/^\d$/.test(s) ? `0${s}` : s))) : null;

export default async ({ page, wait, evalIn }) => {
  const dir = path.resolve(process.argv[4] || path.join(HERE, 'hull-shots'));
  const shipKey = await docked(page);
  console.log('berthed', shipKey);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  await evalIn((k) => {
    window.herdrWorld.pCraft = window.herdrWorld.sorties.craft(k).craft;
  }, shipKey);
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    await fit(page, view.n);
    await gear(page, view.gear ?? 0);
    const hidden = await clear(page, { eye: view.eye, sky: view.sky ?? null });
    await pin(page, { ...view, only: !!view.sky });
    await wait(1200);
    console.log(view.n, 'hid', hidden);
    const file = await snap(page, dir, view.n);
    if (refOf(view.n)) console.log('pair', pair(view.n, file, { missing: null, note: view.note ?? null }));
  }
  await gear(page, 0);
  await pin(page, null);
};
