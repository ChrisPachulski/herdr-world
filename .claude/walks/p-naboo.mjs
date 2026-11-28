// Reference-board cameras for the Naboo Royal Starship. Static views use the test berth.
// Motion views follow the live sortie between the helm's takeoff and return controls.
// ONLY=<frame,frame,...> selects a subset. REFS and PAIRS can override the input and output folders.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until } from './common.mjs';
import { docked, closePanel } from './w-naboo.mjs';

const SHIP = 'naboo';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const { TARGET_HELM } = await import(path.join(process.env.LANE, 'world/ships/naboo/plan.js'));
const W = 1280;                                                     // the shots' size: the frames' 2.35 to 1
const H = 545;

// Exterior camera points are in hull metres, with +z at the nose.
const OUTSIDE = [
  { n: '05', eye: [19, 8.2, 19], look: [0, 2.3, 0.5], fov: 33 },
  { n: '07', eye: [0, 25, 1], look: [0, 2.8, 1], fov: 41, up: [-1, 0, 0], sky: '#0A0C12' },
  { n: '08', eye: [7.1, 3.1, 3.9], look: [4.65, 2.45, -1.9], fov: 51 },
  { n: '09', eye: [3.4, 0.42, 5.65], look: [0.15, 2.12, -3.6], fov: 58 },
  { n: '11', eye: [-0.8, 5.7, -4.5], look: [-4.25, 2.53, -4.85], fov: 55 },
];

const RAMP = [
  { n: '01', eye: [24, 2.6, 0.6], look: [0, 1.97, 0.5], fov: 31 },
  { n: '16', eye: [-3.25, 1.16, 9.4], look: [-0.35, 1.14, 3.3], fov: 48 },
  { n: '17', eye: [-4.7, 1.23, 9.2], look: [-0.55, 1.12, 4.2], fov: 53 },
  { n: '18', eye: [2.0, 0.55, 6.7], look: [0, 1.59, 1.8], fov: 56 },
];

const OUTBOUND = [
  { n: '03', state: 'lifting', t: 0.72, eye: [11.5, 4.9, 26], look: [0, 2.35, 1.9], fov: 33 },
  { n: '04', state: 'lifting', t: 0.98, eye: [10, 1.05, 8.0], look: [0.7, 2.3, -2.9], fov: 56 },
  { n: '10', state: 'lifting', t: 1.33, eye: [9, -1.9, 0.5], look: [0.5, 1.84, -3.6], fov: 57 },
  { n: '12', state: 'lifting', t: 2.25, eye: [39, 3.3, -4.3], look: [0, 2.3, 0.7], fov: 24 },
  { n: '13', state: 'outbound', t: 1.75, eye: [-51, 12, -6.6], look: [0, 2.4, 0.5], fov: 22 },
  { n: '14', state: 'jumping', t: 0.045, eye: [5.0, 4.9, -35], look: [0, 2.45, -5.0], fov: 24 },
  { n: '15', state: 'jumping', t: 0.25, eye: [12, 9.0, -59], look: [0, 2.65, -3.5], fov: 22 },
];

const INBOUND = [
  { n: '06', state: 'landing', t: 0.96, eye: [14, 8.5, 25], look: [0, 2.4, 0.9], fov: 34 },
  { n: '02', state: 'landing', t: 1.88, eye: [14, 10.4, 27], look: [0, 2.1, 1.1], fov: 32 },
];

// Inside, in the room's coordinates (the main deck y = 0 throughout: the cockpit, the lobby and the
// throne room are aft of the ramp's head along the middle line, z falling toward the tail; the hold,
// the hyperdrive bay, the corridor and the storage bay forward and to starboard, x falling). `stand`
// is where the feet are put, facing the way the shot looks, so the room's zones are drawn as from
// there; `act` works a control first.
const INSIDE = [
  { n: '19', stand: [0, 0, -1.9], eye: [0, 1.4, 0.2], look: [0.4, 1.3, -4.1], fov: 62 },
  { n: '20', stand: [0, 0, -1.9], eye: [-1.4, 1.35, 0.0], look: [0.3, 1.2, -3.2], fov: 55 },
  { n: '21', stand: [0, 0, -1.9], eye: [0, 1.45, 0.3], look: [-1.0, 1.3, -4.0], fov: 58 },
  { n: '22', stand: [0, 0, -1.9], eye: [0.15, 1.54, 0.92], look: [0.05, 1.02, -0.72], fov: 58 },
  { n: '23', stand: [0, 0, -1.9], eye: [0.3, 1.4, -1.0], look: [0.8, 1.9, 1.7], fov: 54 },
  { n: '25', stand: [0, 0, -1.9], eye: [0, 1.8, -2.2], look: [0.6, 1.7, 1.7], fov: 56 },
  { n: '26', stand: [0, 0, -1.9], part: 'naboo-scope', from: [0.05, 0.42, -0.3], fov: 40 },
  { n: '27', stand: [0, 0, -1.9], part: 'naboo-side-display', from: [-1.12, 0.17, -0.12], fov: 37 },
  { n: '28', stand: [0, 0, -9.0], eye: [0, 1.6, -5.6], look: [0, 1.3, -12.0], fov: 62 },
  { n: '29', stand: [0, 0, -9.0], eye: [1.6, 1.6, -11.0], look: [-0.4, 1.4, -5.5], fov: 62, doorPose: true },
  { n: '30', stand: [0, 0, -9.0], eye: [-2.6, 1.55, -6.4], look: [0.6, 1.2, -10.6], fov: 62, act: 'throne-holo', settle: 2600 },
  { n: '31', stand: [0, 0, -9.0], eye: [0, 1.45, -9.4], look: [0, 1.35, -12.0], fov: 52 },
  { n: '32', stand: [0, 0, -9.0], eye: [-2.4, 1.7, -10.6], look: [1.2, 2.1, -6.4], fov: 64 },
  { n: '33', stand: [-1.9, 0, 2.52], eye: [-0.67, 1.56, 2.06], look: [1.7, 1.30, 4.66], fov: 69 },
  { n: '34', stand: [-2.9, 0, 6.1], eye: [-2.23, 1.54, 5.74], look: [-4.43, 1.28, 6.88], fov: 58 },
  { n: '35', stand: [2.4, 0, 8.0], eye: [1.9, 1.5, 9.5], look: [3.4, 1.0, 5.5], fov: 48 },
  { n: '36', stand: [-6.27, 0, 5.81], eye: [-6.29, 1.51, 5.85], look: [-2.08, 1.20, 7.28], fov: 61 },
  { n: '37', stand: [-1.9, 0, 4.6], eye: [-1.9, 1.5, 4.6], look: [-4.9, 1.2, 4.6], fov: 66, act: 'hold-hyperdrive', settle: 4000 },
  { n: '38', stand: [-4.1, 0, 4.6], eye: [-4.07, 1.60, 4.72], look: [-5.39, 1.21, 3.83], fov: 54, act: 'hold-hyperdrive', settle: 4000 },
  { n: '39', stand: [-6.5, 0, 4.0], eye: [-5.0, 1.6, 5.0], look: [-7.5, 1.0, 2.0], fov: 62 },
  { n: '40', stand: [-6.5, 0, 4.0], eye: [-6.96, 1.49, 4.15], look: [-6.70, 1.27, 5.65], fov: 64 },
  { n: '41', stand: [-2.8, 0, 5.6], eye: [-2.0, 1.4, 9.0], look: [-3.3, 0.8, 7.3], fov: 50 },
  { n: '42', stand: [-7.0, 0, -10.0], eye: [-6.14, 1.49, -10.81], look: [-8.12, 0.94, -9.71], fov: 65 },
  { n: '43', stand: [-7.0, 0, -9.0], eye: [-7.37, 1.41, -9.67], look: [-6.25, 1.09, -8.87], fov: 62 },
];

// Through the windscreen, in orbit, from behind the seats.
const ORBIT = [
  { n: '24', eye: [0.35, 1.5, -0.9], look: [1.5, 1.8, 4.0], fov: 50 },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on: put in place before every picture taken with it, after
// everything else in the frame has moved it. `view` is in the drawn scene's coordinates.
const pin = (page, view) => page.evaluate(async (v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    const eye = new V(...p.eye);
    const look = new V(...p.look);
    if (p.follow) {
      const hull = w.nbCraft.userData.hull;
      hull.localToWorld(eye);
      hull.localToWorld(look);
    }
    camera.position.copy(eye);
    camera.up.set(...(p.up ?? [0, 1, 0]));
    camera.lookAt(look);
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
    const motion = cam === camera ? w.nbMotion : null;
    const next = motion?.views[0];
    const track = next && w.sorties.track(motion.key);
    const captureMotion = next && track?.state === next.state && track.t >= next.t;
    if (captureMotion) w.pinned = { ...next, follow: true };
    if (cam === camera) {
      place();
      // The hangar's own tick shows a sign or a fixture again between pictures: whatever was hidden for this view is hidden again before each draw.
      if (w.pinned) for (const o of window.nbHidden ?? []) o.visible = false;
    }
    const done = render(captureMotion ? w.scene : scene, cam);
    if (captureMotion) {
      motion.files.push([next.n, renderer.domElement.toDataURL('image/png')]);
      motion.views.shift();
      w.pinned = null;
      if (!motion.views.length) motion.done(motion.files);
    }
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
      if (((o.userData.gear && !v.legs) || o.userData.ground) && o.visible) {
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

// Inside: a view taken from a named part, `from` its offset from the part, looking at the part.
const fromPart = (page, view) => page.evaluate((v) => {
  const o = window.herdrWorld.voyage.scene().getObjectByName(v.part);
  if (!o) return null;
  o.updateWorldMatrix(true, true);
  o.geometry?.computeBoundingBox();
  const bounds = o.geometry?.boundingBox;
  const p = bounds ? o.localToWorld(bounds.getCenter(o.position.clone())) : o.getWorldPosition(o.position.clone());
  return { eye: [p.x + v.from[0], p.y + v.from[1], p.z + v.from[2]], look: [p.x, p.y, p.z], fov: v.fov };
}, view);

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
function pair(n, ours) {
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
    '(', ours, '-resize', 'x600', ...label(`ours ${n}`), ')',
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
  return saveShot(data, dir, n);
}

function saveShot(data, dir, n) {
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
  console.log('berth', await docked(page, wait));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  const outside = async (views) => {
    for (const view of views) {
      const v = await toWorld(page, view);
      const hidden = await clear(page, { ...v, sky: view.sky ?? null, legs: !!view.legs });
      await pin(page, v);
      await bare(page);
      await wait(1400);
      console.log(view.n, 'hid', hidden);
      made.push([view.n, await snap(page, dir, view.n)]);
    }
    await restore(page);
    await pin(page, null);
  };

  await outside(wanted(OUTSIDE));

  if (wanted(RAMP).length) {
    const posed = await evalIn((id) => {
      const { sorties } = window.herdrWorld;
      const berth = sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
      const { craft } = sorties.craft(berth.key);
      const { parts, spec, paint } = craft.userData;
      const fittings = craft.getObjectByName('naboo-ramp-photography') ?? new craft.constructor();
      if (!fittings.parent) {
        fittings.name = 'naboo-ramp-photography';
        craft.add(fittings);
        spec.cockpit(fittings, paint, parts);
      }
      spec.interior.doors(1, parts);
      return berth.key;
    }, SHIP);
    await outside(wanted(RAMP));
    await evalIn((key) => {
      const { craft } = window.herdrWorld.sorties.craft(key);
      const { parts, spec } = craft.userData;
      spec.interior.doors(0, parts);
      craft.getObjectByName('naboo-ramp-photography').removeFromParent();
    }, posed);
  }

  const aboard = wanted(INSIDE).length || wanted(OUTBOUND).length || wanted(INBOUND).length || wanted(ORBIT).length;
  if (aboard) {
    const dropped = await evalIn((id) => window.herdrWorld.voyage.drop(id, 'hold'), SHIP);
    const room = await until(page, (r) => r.ship === SHIP && r.where === 'room', 60000);
    if (!dropped || room.timedOut) throw new Error('Unable to board the ship for photography');
  }
  for (const view of wanted(INSIDE)) {
    await pin(page, null);
    const v0 = view.part ? null : view;
    const facing = v0 ? Math.atan2(-(v0.look[0] - v0.eye[0]), -(v0.look[2] - v0.eye[2])) : Math.PI;
    const went = await evalIn(([at, yaw]) => window.herdrWorld.voyage.goTo(at, yaw), [view.stand, facing]);
    if (!went) throw new Error(`No walkable camera anchor for frame ${view.n}`);
    await wait(600);
    if (view.act) {
      await press(view.act);
      await wait(view.settle ?? 1200);
    }
    const v = view.part ? await fromPart(page, view) : { eye: view.eye, look: view.look, fov: view.fov };
    if (!v) {
      console.log(`  ${view.n}: no part ${view.part}`);
      continue;
    }
    if (view.doorPose) {
      await press('throne-doors');
      await page.waitForFunction(() => {
        const leaf = window.herdrWorld.voyage.scene().getObjectByName('naboo-throne-leaf-1');
        return leaf.visible && leaf.position.x < 0.025;
      }, null, { timeout: 5000 });
    }
    await pin(page, v);
    await closePanel(page);
    await bare(page);
    if (view.doorPose) {
      await press('throne-doors');
      await page.waitForFunction(() => {
        const leaf = window.herdrWorld.voyage.scene().getObjectByName('naboo-throne-leaf-1');
        return leaf.visible && leaf.position.x > 0.31;
      }, null, { timeout: 5000 });
    } else await wait(1200);
    console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone));
    made.push([view.n, await snap(page, dir, view.n)]);
    if (view.act === 'throne-holo') await press(view.act);
  }

  const orbit = wanted(ORBIT);
  const outbound = wanted(OUTBOUND);
  const inbound = wanted(INBOUND);
  if (orbit.length || outbound.length || inbound.length) {
    await pin(page, null);
    const key = await evalIn((id) => {
      const w = window.herdrWorld;
      const berth = w.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
      w.nbCraft = w.sorties.craft(berth.key).craft;
      return berth.key;
    }, SHIP);
    const motion = async (views) => {
      if (!views.length) return;
      const files = await evalIn(({ key, views }) => new Promise((done) => {
        window.herdrWorld.nbMotion = { key, views, files: [], done };
        setTimeout(() => done(window.herdrWorld.nbMotion?.files ?? []), 60000);
      }), { key, views });
      await evalIn(() => { window.herdrWorld.nbMotion = null; });
      for (const [n, data] of files) made.push([n, saveShot(data, dir, n)]);
      if (files.length !== views.length) {
        const missed = views.filter((v) => !files.some(([n]) => v.n === n));
        throw new Error(`Missed sortie frames ${missed.map((v) => v.n).join(', ')}`);
      }
    };
    if (!await evalIn((at) => window.herdrWorld.voyage.goTo(at, Math.PI), TARGET_HELM.stand)) throw new Error('Unable to place the pilot');
    if (!await press('cockpit-helm')) throw new Error('Unable to sit at the helm');
    const seated = await until(page, (r) => r.sitting === 'cockpit-helm', 10000);
    if (seated.timedOut) throw new Error('The helm seat did not engage');
    await closePanel(page);
    await bare(page);
    if (!await press('cockpit-hyperdrive')) throw new Error('Unable to launch from the helm');
    await motion(outbound);
    const there = await until(page, (r) => r.phase === 'orbit', 150000);
    if (there.timedOut) throw new Error('The sortie did not reach orbit');

    for (const view of orbit) {
      await pin(page, view);
      await wait(1200);
      made.push([view.n, await snap(page, dir, view.n)]);
    }
    await pin(page, null);
    if (!await press('cockpit-home')) throw new Error('Unable to return from orbit');
    await motion(inbound);
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    if (home.timedOut) throw new Error('The sortie did not land');
  }

  // The pairs.
  for (const [n, file] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file));
  console.log('taken', made.map(([n]) => n).sort().join(','));
};
