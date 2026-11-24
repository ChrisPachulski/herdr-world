// Matched shots of the Naboo royal starship's hull and ramp from outside: for each hull frame of the
// reference board (refs/naboo/board.md, frames 01 to 17), the camera put where it best matches that
// frame's view of the rebuilt hull (hull.js, lines.js), and a pair made of the frame (left) and our
// shot (right). The camera orbits the berthed hull at the frame's angle, with whatever of the hangar
// stands in the line of sight hidden; for a frame taken in flight the hangar is hidden altogether
// against the frame's sky, with the landing legs folded away as they are in flight. `burn` sets the engines and the repulsors'
// wash for a shot ([thrust, wash], hull.js burn) before the owner is aboard, when nothing else sets
// them; `gear` folds the legs part way (index.js setGear). The ramp's frames are shot from the porch
// once the ramp is down. Copy it beside the rig's common.mjs and w-naboo.mjs to run it:
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-naboo-hull.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames; PAIRS sets where the pairs go (default ../pairs beside
// this rig), REFS where the frames are read from (default ../../refs/naboo).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, board } from './common.mjs';
import { docked } from './w-naboo.mjs';

const SHIP = 'naboo';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const W = 1280;                                                     // the shots' size: the frames' 2.35 to 1
const H = 545;
const SPACE = '#050608';

// Outside, in the hull's coordinates (+z the nose, +x port, the deck y = 0; the body from z 13.9
// to -10.2, the spine 3.1 high and the dome 3.5; the pods' axes at x 5.0, y 2.35, z 0.2 to -11.1).
// The board's "near side" is taken as port, so a profile with the nose to the left is shot from +x.
// `sky` hides the hangar and sets the background, for a frame taken in flight, and folds the legs;
// `up` is the camera's up for a view straight down.
const OUTSIDE = [
  { n: '01', eye: [12, 7.5, 24], look: [0, 2.4, -1], fov: 40, burn: [0.6, 1] },
  { n: '02', eye: [6.0, 3.9, 16.0], look: [0.6, 2.3, 1.5], fov: 54 },
  { n: '07', eye: [2.6, 0.6, -5.5], look: [-0.5, 1.9, 6], fov: 72 },
  { n: '08', eye: [-0.7, 3.7, -2.6], look: [-2.6, 2.5, -8.0], fov: 55, sky: SPACE },
  { n: '09', eye: [7.0, 0.3, 7.0], look: [2.0, 2.0, -2.5], fov: 54, burn: [0.6, 1], gear: 0.35 },
  { n: '10', eye: [26, -6, 4], look: [0, 2.6, -0.5], fov: 34, sky: '#A9C6E4', burn: [1, 0] },
  { n: '11', eye: [44, 5, 1], look: [0, 2.6, 1], fov: 34, sky: '#B4BCB2', burn: [1, 0] },
  { n: '12', eye: [-7, 7, -34], look: [0, 2.6, -5], fov: 30, sky: SPACE, burn: [1, 0] },
  { n: '13', eye: [-34, 14, 38], look: [0, 2.6, 0], fov: 34, sky: SPACE, burn: [1, 0] },
  { n: '14', eye: [0, 2.6, -44], look: [0, 2.6, 0], fov: 24, sky: SPACE, burn: [1, 0] },
];

// Outside with the ramp down, shot from the porch once it has come down; the same coordinates.
const RAMP = [
  { n: '03', eye: [28, 2.2, 6], look: [0, 1.6, -0.5], fov: 34 },
  { n: '04', eye: [30, 9, 0.5], look: [0, 2.0, 0.5], fov: 40 },
  { n: '05', eye: [7, 36, 1], look: [0, 2, 1], fov: 46, up: [-1, 0, 0] },
  { n: '06', eye: [8, 1.8, 7], look: [5.0, 2.35, -1], fov: 50 },
  { n: '15', eye: [3.0, 0.4, 7.5], look: [0, 1.5, 3.0], fov: 60 },
  { n: '16', eye: [-0.9, 1.3, 9.5], look: [0.1, 1.5, 2.0], fov: 50 },
  { n: '17', eye: [-2.4, 1.4, 10.5], look: [0.3, 1.2, 3.5], fov: 56 },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on: put in place before every picture taken with it, after
// everything else in the frame has moved it. `view` is in the drawn scene's coordinates.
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
    camera.up.set(...(p.up ?? [0, 1, 0]));
    camera.lookAt(new V(...p.look));
    camera.up.set(0, 1, 0);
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

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull,
// or for a frame in flight everything but the hull, against its sky, with the legs folded away.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.nbHidden ?? []) o.visible = true;
  window.nbHidden = [];
  if (window.nbSky === undefined) window.nbSky = { background: scene.background, fog: scene.fog };
  scene.background = window.nbSky.background;
  scene.fog = window.nbSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.nbHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.nbHidden.push(o);
    }
    craft.traverse((o) => {
      if ((o.userData.gear || o.userData.ground) && o.visible) {
        o.visible = false;
        window.nbHidden.push(o);
      }
    });
    const tone = craft.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(v.sky);
    scene.fog = null;
    return window.nbHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -7; x <= 7; x += 1.75) for (let z = -12; z <= 14; z += 2) for (const y of [0.6, 2.5, 3.6, 5.0]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.nbHidden.push(o);
        break;
      }
    }
  }
  return window.nbHidden.length;
}, view);

// Put back everything `clear` hid, and the hangar's own sky.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.nbHidden ?? []) o.visible = true;
  window.nbHidden = [];
  if (window.nbSky) {
    scene.background = window.nbSky.background;
    scene.fog = window.nbSky.fog;
  }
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
function pair(n, ours, missing) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const label = (text) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '20', '-splice', '0x40', '-annotate', '+0+9', text];
  const name = ref.replace(/\.jpg$/, '');
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${name}`), ')',
    '(', ours, '-resize', 'x600', ...label(missing ? `ours ${n}: MISSING, ${missing}` : `ours ${n}`), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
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

// Lower the ramp from the porch with F, as the porch's hint offers, and wait for it to come down;
// how far down it came. The doorway is at the ramp's foot, so walking up into it would carry the
// owner through. Arriving on the porch may already have opened it, and F would then raise it again,
// so F is pressed only while it is not on its way down.
async function lower(page) {
  const t0 = Date.now();
  let r = await rep(page);
  const last = r.ajar;
  await page.waitForTimeout(400);
  r = await rep(page);
  if (r.ajar < 0.99 && r.ajar <= last) await page.keyboard.press('KeyF');
  await page.waitForTimeout(600);
  r = await rep(page);
  // F may not reach a page without focus; a click on the view asks for the doors the same way.
  if (r.ajar < 0.99 && r.ajar <= last) await page.mouse.click(640, 272);
  while (r.ajar < 0.99 && Date.now() - t0 < 20000) {
    await page.waitForTimeout(200);
    r = await rep(page);
  }
  return `${r.ajar} ${r.where}`;
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

// Set the hull's engines and wash, and how far its legs have folded, as hull.js and index.js would
// in flight; both put back to rest with [restBurn, 0] and 0.
const pose = (page, view) => page.evaluate(async ([key, set, up]) => {
  const { sorties } = window.herdrWorld;
  const craft = sorties.craft(key)?.craft;
  if (!craft) return 'no craft';
  const hull = await import('/world/ships/naboo/hull.js');
  const ships = await import('/world/ships/index.js');
  ships.setGear(craft, up ?? 0);
  hull.burn(craft.userData.parts, set ? set[0] : hull.restBurn, set ? set[1] : 0);
  return 'posed';
}, [view.key, view.burn ?? null, view.gear ?? 0]);

export default async ({ page, wait }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  console.log('berth', await docked(page, wait));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  const outside = async (views) => {
    for (const view of views) {
      const v = await toWorld(page, view);
      const hidden = await clear(page, { ...v, sky: view.sky ?? null });
      console.log(view.n, await pose(page, { key: v.key, burn: view.burn, gear: view.gear ?? (view.sky ? 1 : 0) }));
      await pin(page, v);
      await bare(page);
      await wait(1400);
      console.log(view.n, 'hid', hidden);
      made.push([view.n, await snap(page, dir, view.n)]);
      if (view.burn || view.gear || view.sky) await pose(page, { key: v.key });
    }
    await restore(page);
    await pin(page, null);
  };

  // Outside, the ramp shut.
  await outside(wanted(OUTSIDE));

  // On the porch, the ramp lowered by walking up into it, then shot with it down.
  if (wanted(RAMP).length) {
    const boarded = await board(page, wait, SHIP);
    console.log('board', JSON.stringify(boarded));
    console.log('ramp', await lower(page));
    await outside(wanted(RAMP));
  }

  // The pairs.
  for (const [n, file] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, null));
  console.log('taken', made.map(([n]) => n).sort().join(','));
};
