// What every ship's matched shots share, so a ship's p-<id>.mjs is only its table of views.
// The camera is held at a view by wrapping the page's render (in this page only; the world's
// code is untouched), a picture is read off the canvas the moment the world is drawn into it,
// whatever would stand between the camera and the hull is hidden, and each pair is the board's
// frame (left) beside our shot (right), both 600 px high, each with a label strip over it.
//
//   import { kit } from './pairkit.mjs';
//   const k = kit(page, { ship: 'lancer' });
//   await k.hold();                    // keep the docked hull for views in its coordinates
//   await k.size(1.5);                 // the page set to a frame's width over height
//   await k.clear(view);               // hide the other ships and what blocks the view
//   await k.pin(view);                 // { eye, look, up?, fov, near?, frame: 'hull' | 'orbit' }
//   await k.snap(file);
//   k.pair(n, ours, { refs, out, left, right });
//
// A view's `eye`, `look` and `up` are in the hull's own coordinates (+z the nose, the deck
// y = 0): 'hull' moves them with the craft that stands on the berth (and flies off it), and
// 'orbit' with the copy of the ship drawn in a system. `sky` hides everything but the hull
// against that colour, for a frame taken in flight.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';

// The font for the labels: FONT, or the first of a few common ones found on this machine.
export function font() {
  if (process.env.FONT) return process.env.FONT;
  const roots = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts', path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = readdirSync(root, { recursive: true }).map(String).find((f) => /^(Arial Bold|DejaVuSans-Bold|arialbd)\.ttf$/i.test(path.basename(f)));
    if (found) return path.join(root, found);
  }
  return null;
}

// The board's frame numbered `n` in `<refs>/frames`, and its width over height.
export function frame(refs, n) {
  const dir = path.join(refs, 'frames');
  const name = readdirSync(dir).find((f) => f.startsWith(`${n}-`));
  if (!name) return null;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(dir, name)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { file: path.join(dir, name), name: name.replace(/\.[a-z]+$/i, ''), aspect: w / h };
}

// One half of a pair: the picture 600 px high under a label strip that wraps its words.
function half(file, text, face) {
  const [w] = execFileSync('magick', [file, '-resize', 'x600', '-format', '%w', 'info:'], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return [
    '(',
    '(', '-size', `${w}x76`, '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', '20', '-gravity', 'center', `caption:${text}`, ')',
    '(', file, '-resize', 'x600', ')',
    '-append', ')',
  ];
}

// The pair for frame `n`: <out>/<n>.jpg, the frame left and ours right.
export function pair(n, ours, { refs, out, right, left = null }) {
  const ref = frame(refs, n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(out, { recursive: true });
  const file = path.join(out, `${n}.jpg`);
  const face = font();
  execFileSync('magick', [...half(ref.file, left ?? `reference ${ref.name}`, face), ...half(ours, right, face), '-background', '#111111', '+append', '-quality', '88', file]);
  return file;
}

export function kit(page, { ship }) {
  // The docked craft kept by name, so a view in hull coordinates still follows it once it flies.
  const hold = () => page.evaluate((id) => {
    const { sorties } = window.herdrWorld;
    const s = sorties.list().find((e) => e.id === id && e.state === 'docked');
    window.kitCraft = sorties.craft(s.key).craft;
    window.kitShip = id;
    return s.key;
  }, ship);

  // The page set to a frame's shape, `high` pixels tall.
  const size = async (aspect, high = 700) => {
    await page.setViewportSize({ width: Math.round(high * aspect), height: high });
    await page.waitForTimeout(400);
  };

  // Hold the camera at `view` from now on (null lets it go): put in place before every picture
  // of the world, after everything else in the frame has moved it.
  const pin = (view) => page.evaluate((v) => {
    const w = window.herdrWorld;
    const { camera, renderer, voyage } = w;
    w.pinned = v;
    if (!w.pinWrapped) {
      w.pinWrapped = true;
      w.pinLens = { near: camera.near, far: camera.far, mask: camera.layers.mask };
      const craftOf = (scene, p) => {
        if (p.frame !== 'orbit') return window.kitCraft;
        if (w.pinOrbit?.parent && w.pinOrbit.userData?.spec?.id === window.kitShip) return w.pinOrbit;
        w.pinOrbit = null;
        scene?.traverse((o) => {
          if (!w.pinOrbit && o.userData?.spec?.id === window.kitShip && o !== window.kitCraft) w.pinOrbit = o;
        });
        return w.pinOrbit;
      };
      w.pinPlace = (scene) => {
        const p = w.pinned;
        if (!p) return;
        const craft = craftOf(scene, p);
        if (!craft) return;
        craft.updateMatrixWorld(true);
        const V = camera.position.constructor;
        const at = (q) => craft.localToWorld(new V(...q));
        const eye = at(p.eye);
        const up = p.up ? at(p.up).sub(at([0, 0, 0])).normalize() : new V(0, 1, 0);
        camera.position.copy(eye);
        camera.up.copy(up);
        camera.lookAt(at(p.look));
        camera.up.set(0, 1, 0);
        if (p.near && w.pinNear === undefined) w.pinNear = camera.near;
        const near = p.near ?? w.pinNear ?? camera.near;
        if (camera.fov !== p.fov || camera.near !== near) {
          camera.fov = p.fov;
          camera.near = near;
          camera.updateProjectionMatrix();
        }
        if (p.sky) camera.layers.set(31);
        else camera.layers.mask = w.pinLens.mask;
        camera.updateMatrixWorld(true);
      };
      const pre = voyage.prerender;
      voyage.prerender = (r) => {
        w.pinPlace(null);
        return pre(r);
      };
      const render = renderer.render.bind(renderer);
      renderer.render = (scene, cam) => {
        if (cam === camera) w.pinPlace(scene);
        const done = render(scene, cam);
        if (cam === camera && w.grab) {
          const take = w.grab;
          w.grab = null;
          take(renderer.domElement.toDataURL('image/png'));
        }
        return done;
      };
    }
    if (!v) {
      camera.layers.mask = w.pinLens.mask;
      if (w.pinNear !== undefined) camera.near = w.pinNear;
      delete w.pinNear;
      camera.updateProjectionMatrix();
    }
  }, view);

  // The other ships hidden, and whatever stands between the eye and the hull; or, with `sky`,
  // everything but the hull and the lights, against that colour. Undone by restore().
  const clear = (view) => page.evaluate((v) => {
    const { sorties, scene } = window.herdrWorld;
    for (const o of window.kitHidden ?? []) o.visible = true;
    window.kitHidden = [];
    if (window.kitSky === undefined) window.kitSky = { background: scene.background, fog: scene.fog };
    scene.background = window.kitSky.background;
    scene.fog = window.kitSky.fog;
    const craft = window.kitCraft;
    craft.updateMatrixWorld(true);
    const own = new Set();
    craft.traverse((o) => own.add(o));
    const hide = (o) => {
      if (o.visible) {
        o.visible = false;
        window.kitHidden.push(o);
      }
    };
    for (const s of sorties.list()) {
      const made = sorties.craft(s.key)?.craft;
      if (made && made !== craft) hide(made);
    }
    const solid = [];
    scene.traverse((o) => {
      if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
    });
    if (v.sky) {
      solid.forEach(hide);
      const mark = (o) => {
        o.layers.enable(31);
        o.children.forEach(mark);
      };
      mark(craft);
      scene.traverse((o) => {
        if (o.isLight) o.layers.enable(31);
      });
      const tone = craft.getObjectByProperty('isMesh', true)?.material?.color?.clone();
      if (tone) scene.background = tone.set(v.sky);
      scene.fog = null;
      return window.kitHidden.length;
    }
    const V = craft.position.constructor;
    const eye = craft.localToWorld(new V(...v.eye));
    const pts = [];
    for (let x = -6; x <= 6; x += 2) for (let z = -9; z <= 8; z += 1.7) for (const y of [0.4, 1.6, 2.8, 4.0, 5.5]) pts.push(craft.localToWorld(new V(x, y, z)));
    for (const o of solid) {
      if (!o.geometry) continue;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      if (b.max.y <= 0.3 && eye.y > 0.2) continue;                   // the deck itself stays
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
          hide(o);
          break;
        }
      }
    }
    return window.kitHidden.length;
  }, view);

  // Everything hidden shown again, the sky and the camera given back.
  const restore = async () => {
    await page.evaluate(() => {
      const { scene } = window.herdrWorld;
      for (const o of window.kitHidden ?? []) o.visible = true;
      window.kitHidden = [];
      if (window.kitSky) {
        scene.background = window.kitSky.background;
        scene.fog = window.kitSky.fog;
      }
    });
    await pin(null);
  };

  // A picture of the world as drawn, read off the canvas in the frame it is drawn.
  const snap = async (file) => {
    const data = await page.evaluate(() => new Promise((done) => {
      window.herdrWorld.grab = done;
      setTimeout(() => done(null), 20000);
    }));
    if (!data) throw new Error(`FAILED: no frame drawn for ${file} in 20 s`);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    console.log(`shot ${file}`);
    return file;
  };

  return { hold, size, pin, clear, restore, snap };
}
