// The Twinhull's hull, shot from outside beside its reference frames: for each frame of the board
// (refs/twinhull/board.md) that shows the hull, the camera put where it best matches that frame's
// view of our ship, and a pair made of the frame (left) and our shot (right), the same height. Then
// the hull's own moving parts posed through its own exports (hull.js): the airstair down with its
// struts, the gear half folded with its doors closing, the lift nozzles blowing with their haze on
// the deck. The other ships, and whatever of the hangar stands between the eye and the hull, are
// hidden in this page only.
//
//   cd <rig> && PORT=<port> UNCAP=1 BERTH=twinhull node run.mjs "" h-twinhull.mjs <ours dir>
//
// ONLY=<name,name,...> shoots only those views. Pairs go to PAIRS (default ../pairs beside the rig),
// the frames are read from REFS (default ../../refs/twinhull).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SHIP = 'twinhull';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 700;                                                      // the shots' height; each is as wide as its frame's shape asks
const DESERT = '#7C6B57';                                           // the ground under a frame taken from above in flight
const BLUE = '#6A93C8';                                             // the sky behind a frame taken from below

// In the hull's coordinates on its berth (+z the nose, +x port, the deck y = 0). `sky` hides the
// hangar and sets the background; `pose` sets the hull's moving parts first: `stair` how far down
// the airstair is, `gear` how far up the legs are, `lift` how hard the lift nozzles blow.
const VIEWS = [
  { n: '01', eye: [0, 1.6, 36], look: [0, 3.6, 0], fov: 26 },
  { n: '02', eye: [22, 2.0, 26], look: [0, 3.6, 0], fov: 34 },
  { n: '03', eye: [17, 1.0, 13], look: [3.8, 4.0, 0], fov: 52 },
  { n: '04', eye: [10, 2.2, 15.5], look: [4.4, 4.7, 8.2], fov: 40 },
  { n: '05', eye: [-14, 3.0, -24], look: [0, 3.5, -5], fov: 42 },
  { n: '06', eye: [10, 0.6, 20], look: [0, 4.0, 2], fov: 50 },
  { n: '07', eye: [44, 3.0, 0], look: [0, 3.8, 0], fov: 30 },
  { n: '08', eye: [0, 40, -0.5], look: [0, 3, -0.5], up: [1, 0, -0.3], fov: 34, sky: DESERT },
  { n: '09', eye: [-16, 18, 22], look: [0, 4.0, 0], fov: 36, sky: DESERT },
  { n: '10', eye: [18, -7, 6], look: [0, 3, 0], fov: 38, sky: BLUE, pose: { gear: 1, phase: 'orbit', flight: 1 } },
  { n: '13', eye: [-8.5, 0.7, 10], look: [-3.8, 0.8, 2], fov: 50 },
  { n: '14', eye: [-10, 3.5, 9], look: [-5.2, 4.0, 5], fov: 40 },
  { n: '15', eye: [3.0, 8.6, 7.6], look: [0, 6.8, 3.5], fov: 45 },
  { n: '16', eye: [9, 2.6, -2], look: [5.2, 2.6, -4.5], fov: 45 },
  { n: '17', eye: [-7.6, 4.2, 3.8], look: [-5.2, 4.05, 4.4], fov: 40 },
  { n: '18', eye: [0, 1.4, 3.5], look: [0, 2.7, -1.5], fov: 60 },
  { n: '19', eye: [0, 1.7, 12], look: [0, 2.4, -1], fov: 45, pose: { stair: 1 } },
  { n: '21', eye: [1.3, 0.9, 4.2], look: [0, 2.4, 0.0], fov: 60, pose: { stair: 1 } },
  { n: '27', eye: [-9, 6.5, 14], look: [0, 6.6, 3], fov: 36 },
  { n: '28', eye: [-2.0, 7.6, 9.5], look: [0, 6.7, 4.0], fov: 42 },
  { n: '39', eye: [-12, 1.2, 18], look: [-2, 2, 0], fov: 40, pose: { gear: 0.5, lift: 1, phase: 'lift', flight: 0.3 } },
  { n: 'stern', eye: [7, 3.0, -15], look: [3.8, 3.0, -9.0], fov: 42 },
  { n: 'roof', eye: [-4.5, 10.0, -7.5], look: [-0.6, 5.8, -2.8], fov: 50 },
  { n: 'tunnel', eye: [0, 1.7, 5.6], look: [0, 2.8, -2], fov: 75 },
  { n: 'belly', eye: [6.5, 0.35, 6.5], look: [3.8, 0.8, 2.5], fov: 55, pose: { gear: 0.35, phase: 'lift', flight: 0.3 } },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view, in the hangar's coordinates, before every picture drawn with it; and
// read a picture straight off the canvas when one is asked for.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const V = camera.position.constructor;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    camera.position.set(...p.eye);
    camera.up.set(...(p.up ?? [0, 1, 0])).normalize();
    camera.lookAt(new V(...p.look));
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    camera.layers.mask = p.only ? 1 << 31 : w.camMask ?? camera.layers.mask;
    camera.updateMatrixWorld(true);
  };
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place();
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    const done = render(scene, cam);
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// A view in the hull's coordinates on its berth, in the hangar's.
const toWorld = (page, view) => page.evaluate(([id, v]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id);
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  const dir = ([x, y, z]) => [fz * x + fx * z, y, -fx * x + fz * z];
  return { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov, key: s.key };
}, [SHIP, view]);

// The hull's moving parts posed through its own module, and the gear through the world's.
const pose = (page, key, p = {}) => page.evaluate(async ([k, q]) => {
  const hull = await import('/world/ships/twinhull/hull.js');
  const ships = await import('/world/ships/index.js');
  const craft = window.herdrWorld.sorties.craft(k)?.craft;
  const parts = craft?.userData.parts;
  if (!parts) return 'no parts';
  hull.doors(parts, q.stair ?? 0);
  hull.thrust(parts, q.lift ?? 0);
  hull.idle(0, parts, { phase: q.phase ?? 'docked', flight: q.flight ?? 0 });
  ships.setGear(craft, q.gear ?? 0);
  return 'posed';
}, [key, p]);

// The other ships hidden, and whatever of the hangar stands between the eye and the hull; for a view
// with a sky, everything but the hull itself, against it.
const clear = (page, v) => page.evaluate((view) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.pairHidden ?? []) o.visible = true;
  window.pairHidden = [];
  if (window.pairSky === undefined) window.pairSky = { background: scene.background, fog: scene.fog };
  scene.background = window.pairSky.background;
  scene.fog = window.pairSky.fog;
  const craft = sorties.craft(view.key)?.craft;
  if (!craft) return -1;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === view.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.pairHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (view.sky) {
    for (const o of solid) {
      o.visible = false;
      window.pairHidden.push(o);
    }
    const mark = (o) => {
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
    if (tone) scene.background = tone.set(view.sky);
    scene.fog = null;
    return window.pairHidden.length;
  }
  const V = craft.position.constructor;
  const eye = new V(...view.eye);
  const pts = [];
  for (let x = -5.2; x <= 5.2; x += 1.3) for (let z = -10; z <= 9.5; z += 1.5) for (const y of [0.5, 1.5, 2.6, 3.6, 4.6, 5.6, 6.8]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.pairHidden.push(o);
        break;
      }
    }
  }
  return window.pairHidden.length;
}, v);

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

const frameOf = (n) => (existsSync(path.join(REFS, 'frames')) ? readdirSync(path.join(REFS, 'frames')).find((f) => f.startsWith(`${n}-`)) ?? null : null);

// The viewport for view `n`: H high, as wide as its frame's shape (3:2 when it has none).
function sizeOf(n) {
  const ref = frameOf(n);
  if (!ref) return { width: Math.round(H * 1.5), height: H };
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(REFS, 'frames', ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { width: Math.round((H * w) / h / 2) * 2, height: H };
}

// The pair for frame `n`: the frame and our shot side by side, 600 px high, each labelled.
function pair(n, ours) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const wide = (file) => {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).trim().split(' ').map(Number);
    return Math.round((600 * w) / h);
  };
  const half = (file, label) => [
    '(', '-size', `${wide(file)}x72`, '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', '19', '-gravity', 'center', `caption:${label}`,
    '(', file, '-resize', 'x600', ')', '-append', ')',
  ];
  execFileSync('magick', [...half(path.join(REFS, 'frames', ref), `reference ${ref.replace(/\.jpg$/, '')}`), ...half(ours, `ours ${n}`), '-background', '#111111', '+append', '-quality', '88', out]);
  return out;
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn.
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

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;

export default async ({ page, wait }) => {
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));
  await page.waitForFunction((id) => window.herdrWorld?.sorties?.list().some((s) => s.id === id && s.state === 'docked'), SHIP, { timeout: 120000 });
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.mouse.move(400, 300);
  await wait(1500);
  const made = [];
  for (const view of VIEWS.filter((v) => !ONLY || ONLY.has(v.n))) {
    await page.setViewportSize(sizeOf(view.n));
    const v = await toWorld(page, view);
    console.log(view.n, await pose(page, v.key, view.pose));
    const hidden = await clear(page, { ...v, sky: view.sky ?? null });
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1200);
    console.log(view.n, 'hid', hidden);
    made.push([view.n, await snap(page, dir, view.n)]);
  }
  await pose(page, (await toWorld(page, VIEWS[0])).key, {});
  for (const [n, file] of made) console.log('pair', pair(n, file));
};
