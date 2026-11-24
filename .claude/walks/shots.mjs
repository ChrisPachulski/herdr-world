// The camera kit for matched shots, shared by every ship's p-<ship>.mjs: hold the camera at a view,
// hide the overlays, read a picture straight off the canvas, place a view given in a berthed
// hull's metres in the hangar, clear the hangar from a view of the hull (or all of it, against a
// sky), give it all back, and put a reference frame and our shot side by side as a pair.
// Lifted from the TIE's p-tie.mjs so each ship's script holds only its views.
//
//   import { pin, bare, snap, toWorld, clear, restore, pair } from './shots.mjs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';

export const SPACE = '#020306';                     // the sky of a frame taken in space

// Hide every HTML overlay: only the world's canvas is in the picture.
export const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on: put in place before every picture taken with it, after
// everything else in the frame has moved it. `view` ({ eye, look, fov, up, only }) is in the drawn
// scene's coordinates: the hangar's outside, the room's aboard. null lets the camera go.
export const pin = (page, view) => page.evaluate((v) => {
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
    if (p.only) camera.layers.set(31);                // a frame against a sky: only what is on the ship's own layer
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

// A picture of the world as drawn, read off the canvas in the frame it is drawn, so a busy page's
// compositor cannot hold it up; written to <dir>/<n>.png.
export async function snap(page, dir, n) {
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

// A view in the hull's coordinates of the ship `id` docked on its berth, in the hangar's.
export const toWorld = (page, id, view) => page.evaluate(([ship, v]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === ship && entry.state === 'docked');
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  const dir = ([x, y, z]) => [fz * x + fx * z, y, -fx * x + fz * z];
  return { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov, key: s.key };
}, [id, view]);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull
// (the points looked past: a grid over `span`, [[x0, x1], [y0, y1], [z0, z1]] in the hull's
// metres); or, for a frame against a sky, everything but the hull itself, ground equipment too.
export const clear = (page, view, span) => page.evaluate(([v, box]) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.shotHidden ?? []) o.visible = true;
  window.shotHidden = [];
  if (window.shotSky === undefined) window.shotSky = { background: scene.background, fog: scene.fog };
  scene.background = window.shotSky.background;
  scene.fog = window.shotSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.shotHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.shotHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture.
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          window.shotHidden.push(o);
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
    return window.shotHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  for (const x of steps(box[0][0], box[0][1], 4)) for (const y of steps(box[1][0], box[1][1], 4)) for (const z of steps(box[2][0], box[2][1], 8)) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.shotHidden.push(o);
        break;
      }
    }
  }
  return window.shotHidden.length;
}, [view, span]);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
export const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.shotHidden ?? []) o.visible = true;
  window.shotHidden = [];
  if (window.shotSky) {
    scene.background = window.shotSky.background;
    scene.fog = window.shotSky.fog;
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

// The pair for frame `n`: the frame from `refs`/frames (left) and our shot (right), both 600 px
// high, side by side, each labelled over its top; written to `pairs`/<n>.jpg.
export function pair(refs, pairs, n, ours, { missing = null, note = null } = {}) {
  const frames = path.join(refs, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(pairs, { recursive: true });
  const out = path.join(pairs, `${n}.jpg`);
  const face = font();
  const label = (text) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '22', '-splice', '0x40', '-annotate', '+0+8', text];
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${name}`), ')',
    '(', ours, '-resize', 'x600', ...label(ourText), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}
