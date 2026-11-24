// Matched shots of the Naboo royal starship as it is: for each frame of the reference board
// (refs/naboo/board.md), the camera put where it best matches that frame's view of our ship, and a
// pair made of the frame (left) and our shot (right), the same height. Outside, the camera orbits
// the berthed hull at the frame's angle, with whatever of the hangar stands in the line of sight
// hidden; for a frame taken in flight the hangar is hidden altogether against the frame's sky and
// the landing legs with it, as they fold away in flight. The ramp's frames are shot from the porch
// once the ramp is down. Inside, the owner walks up the ramp, is stood in the room the frame was
// taken in, and the camera is held where the frame's camera stands, looking where it looks; the
// view out through the windscreen is shot in orbit.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-naboo.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. If no bridge berths a Naboo starship, one is berthed in this page only (w-naboo.mjs). Pairs
// go to PAIRS (default ../pairs beside this rig), the frames are read from REFS (default
// ../../refs/naboo).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, walkTo, route, until, board, closePanel } from './common.mjs';
import { docked } from './w-naboo.mjs';

const SHIP = 'naboo';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const { CAB_FLOOR: C, THRESHOLD } = await import(path.join(process.env.LANE, 'world/ships/naboo/plan.js'));
const SILL = THRESHOLD.ship[2];
const W = 1280;                                                     // the shots' size: the frames' 2.35 to 1
const H = 545;
const SPACE = '#050608';

// Outside, in the hull's coordinates (+z the nose, +x port, the deck y = 0; the body from z -12.4
// to 13.9, its roof 5.6 high at the dome; the nacelles' axes at x 6.2, y 3.55, z -0.9 to -9.75).
// The board's "near side" is taken as port, so a profile with the nose to the left is shot from +x.
// `sky` hides the hangar and sets the background, for a frame taken in flight, and folds the legs;
// `up` is the camera's up for a view straight down.
const OUTSIDE = [
  { n: '01', eye: [12, 9, 24], look: [0, 3.5, -1], fov: 40 },
  { n: '02', eye: [6.5, 4.6, 17], look: [0.5, 3.6, 0], fov: 50 },
  { n: '07', eye: [3.2, 1.0, -6], look: [-1.0, 2.6, 5], fov: 72 },
  { n: '08', eye: [1.6, 6.3, -5.4], look: [0, 5.0, -1.5], fov: 55, sky: SPACE },
  { n: '09', eye: [7.6, 0.35, 7.0], look: [1.8, 3.0, -2.5], fov: 52 },
  { n: '10', eye: [26, -6, 4], look: [0, 3.6, -0.5], fov: 34, sky: '#A9C6E4' },
  { n: '11', eye: [44, 6, 1], look: [0, 3.8, 1], fov: 34, sky: '#B4BCB2' },
  { n: '12', eye: [-7, 9, -34], look: [0, 3.6, -5], fov: 30, sky: SPACE },
  { n: '13', eye: [-34, 16, 38], look: [0, 3.6, 0], fov: 34, sky: SPACE },
  { n: '14', eye: [0, 3.6, -44], look: [0, 3.6, 0], fov: 24, sky: SPACE },
];

// Outside with the ramp down, shot from the porch once it has come down; the same coordinates.
const RAMP = [
  { n: '03', eye: [42, 1.8, 0.5], look: [0, 0.8, 0.5], fov: 38 },
  { n: '04', eye: [30, 9, 0.5], look: [0, 2.6, 0.5], fov: 40 },
  { n: '05', eye: [7, 36, 1], look: [0, 3, 1], fov: 46, up: [-1, 0, 0] },
  { n: '06', eye: [8, 2.2, 7], look: [6.2, 3.55, -1], fov: 50 },
  { n: '15', eye: [3.0, 0.4, 8.0], look: [0, 2.2, 3.5], fov: 60 },
  { n: '16', eye: [2.8, 1.25, 11.0], look: [0, 1.3, 3.2], fov: 48 },
  { n: '17', eye: [5.2, 1.3, 12.0], look: [0.8, 1.4, 3.8], fov: 56 },
];

// Inside, in the room's coordinates (the main deck y = 0, the cockpit's floor C). `stand` is where
// the feet are put, facing the way the shot looks, so the room's zones (the throne room through its
// arch) are drawn as from there; `act` works a control first.
// The cockpit's aft wall is at z 7.7 with the lift's doorway in it at x 2.3, the seats' eyes at z 11,
// the pilot's to port (+x); the throne room runs from its doors at z -8 aft to the dais at z -16.
const MISSING = {
  '31': 'no crew console desks or curved corridor; nearest the tech station and the throne room arch',
  '32': 'no console desk or lit closet; nearest the tech station',
  '33': 'no console desk with its ceiling arm; nearest the tech station',
  '34': 'no blue-lit panel bays; nearest the hyperdrive generator raised',
  '35': 'no storage bay; nearest the royal cases in the hold',
  '36': 'no storage bay; nearest the royal cases in the hold',
  '37': 'no storage bay or pods; nearest the royal cases in the hold',
  '38': 'no dim passage; nearest the throne room doors from the hold',
  '39': 'no lift shaft room; nearest the droid elevator tubes, raised',
};
const INSIDE = [
  { n: '18', stand: [0, C, 9.4], eye: [0.2, C + 1.5, 12.2], look: [0.9, C + 1.45, 7.7], fov: 62 },
  { n: '19', stand: [0, C, 9.4], eye: [-0.3, C + 1.55, 12.15], look: [1.4, C + 1.5, 7.7], fov: 66 },
  { n: '20', stand: [0, C, 9.4], eye: [0, C + 1.45, 12.3], look: [1.0, C + 1.3, 7.7], fov: 58 },
  { n: '21', stand: [0, C, 9.4], eye: [-0.4, C + 1.4, 12.2], look: [1.4, C + 1.3, 7.7], fov: 56 },
  { n: '22', stand: [0, C, 9.4], eye: [0.6, C + 1.35, 9.6], look: [-2.05, C + 0.9, 9.2], fov: 52 },
  { n: '23', stand: [0, C, 9.4], eye: [0, C + 1.45, 12.55], look: [0.1, C + 1.05, 10.4], fov: 54 },
  { n: '25', stand: [0, C, 9.4], eye: [0.25, C + 1.8, 10.2], look: [0.6, C + 1.7, 14], fov: 56 },
  { n: '26', stand: [0, C, 9.4], part: 'naboo-scope', from: [0.05, 0.42, -0.3], fov: 40 },
  { n: '27', stand: [0, 0, -12.5], eye: [1.6, 1.6, -15.4], look: [-0.4, 1.4, -8.0], fov: 62 },
  { n: '29', stand: [0, 0, -12.5], eye: [0.0, 1.45, -13.2], look: [0, 1.35, -16.3], fov: 50 },
  { n: '30', stand: [0, 0, -12.5], eye: [-2.4, 1.7, -14.2], look: [1.2, 2.1, -8.6], fov: 64 },
  { n: '28', stand: [0, 0, -12.5], eye: [-2.6, 1.55, -9.4], look: [0.6, 1.2, -14.6], fov: 62, act: 'throne-holo', settle: 2600 },
  { n: '31', stand: [0, 0, -1.5], eye: [1.6, 1.6, -1.2], look: [-2.4, 1.3, -7.6], fov: 60 },
  { n: '32', stand: [0, 0, -1.5], eye: [0.4, 1.6, -1.6], look: [-3.15, 1.2, -4.6], fov: 58 },
  { n: '33', stand: [0, 0, -1.5], eye: [-1.4, 1.5, -2.9], look: [-3.15, 1.2, -4.4], fov: 52 },
  { n: '34', stand: [0, 0, -1.5], eye: [-0.2, 1.6, -2.0], look: [-2.15, 0.8, -4.2], fov: 54, act: 'hold-hyperdrive', settle: 4000 },
  { n: '35', stand: [0, 0, -1.5], eye: [0.9, 1.6, -3.8], look: [-2.8, 0.7, -7.2], fov: 58 },
  { n: '36', stand: [0, 0, -1.5], eye: [-1.2, 1.3, -5.6], look: [-2.8, 0.6, -7.2], fov: 50 },
  { n: '37', stand: [0, 0, -1.5], eye: [-1.4, 1.0, -5.4], look: [-2.8, 0.4, -7.4], fov: 56 },
  { n: '38', stand: [0, 0, -1.5], eye: [0.3, 1.65, -4.4], look: [0, 1.6, -8.0], fov: 54 },
  { n: '39', stand: [0, 0, -1.5], eye: [0.95, 1.2, -2.0], look: [0, 2.8, -3.0], fov: 66, act: 'hold-droid-lift', settle: 5000 },
];

// Through the windscreen, in orbit, from behind the seats.
const ORBIT = [
  { n: '24', eye: [0.35, C + 1.5, 11.6], look: [1.5, C + 1.8, 16], fov: 56 },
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
  // A frame taken in flight shows the engines at full burn, as they burn once the ship flies: the
  // hull's own burn() is put on its parts before each picture, after the berth's idle has set them.
  if (v?.burn != null && !w.nbBurn) {
    const src = performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/ships\/naboo\/hull\.js(\?|$)/.test(n));
    if (src) w.nbBurn = (await import(src)).burn;
  }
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
    // Stood on the lowered ramp the owner counts as aboard and the world draws the rooms; a frame
    // of the hull from outside draws the hangar's scene instead, the ramp down in it.
    let shown = null;
    if (cam === camera && w.pinned?.hangar && scene !== w.scene) {
      scene = w.scene;
      scene.traverse((o) => {
        if (!shown && o.userData?.parts?.burns) shown = o;
      });
      const was = shown?.visible;
      if (shown) shown.visible = true;
      const done = render(scene, cam);
      if (shown) shown.visible = was;
      if (w.grab) {
        const take = w.grab;
        w.grab = null;
        take(renderer.domElement.toDataURL('image/png'));
      }
      return done;
    }
    if (cam === camera && w.pinned?.burn != null && w.nbBurn) {
      let parts = null;
      scene.traverse((o) => {
        if (!parts && o.userData?.parts?.burns) parts = o.userData.parts;
      });
      if (parts) w.nbBurn(parts, w.pinned.burn, 0);
    }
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

// Inside: a view taken from a named part, `from` its offset from the part, looking at the part.
const fromPart = (page, view) => page.evaluate((v) => {
  const o = window.herdrWorld.voyage.scene().getObjectByName(v.part);
  if (!o) return null;
  o.updateWorldMatrix(true, true);
  const p = o.getWorldPosition(o.position.clone());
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

// Lower the ramp from the porch as the owner does, by walking up into it, and stop there once it is
// down; how far down it came.
async function lower(page) {
  const sill = [0, SILL - 1.0];
  const steer = () => page.evaluate(([tx, tz]) => {
    const f = window.herdrWorld.voyage.drive().feet;
    f.yaw = Math.atan2(-(tx - f.x), -(tz - f.z));
  }, sill);
  await steer();
  await page.keyboard.down('KeyW');
  const t0 = Date.now();
  let r = await rep(page);
  try {
    while (r.ajar < 0.99 && r.where === 'porch' && Date.now() - t0 < 20000) {
      await steer();
      await page.waitForTimeout(100);
      r = await rep(page);
    }
  } finally {
    await page.keyboard.up('KeyW');
  }
  // Standing still at the porch, the ramp finishes coming down.
  while (r.ajar < 0.99 && Date.now() - t0 < 30000) {
    await page.waitForTimeout(200);
    r = await rep(page);
  }
  return `${r.ajar} ${r.where} ${r.view}`;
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
  const outside = async (views, hangar = false) => {
    for (const view of views) {
      const v = await toWorld(page, view);
      const hidden = await clear(page, { ...v, sky: view.sky ?? null });
      await pin(page, { ...v, burn: view.sky ? 1 : null, hangar });
      await bare(page);
      await wait(1400);
      console.log(view.n, 'hid', hidden);
      made.push([view.n, await snap(page, dir, view.n)]);
    }
    await restore(page);
    await pin(page, null);
  };

  // Outside, the ramp shut.
  await outside(wanted(OUTSIDE));

  // On the porch, the ramp lowered by walking up into it, then shot with it down.
  const boarded = await board(page, wait, SHIP);
  console.log('board', JSON.stringify(boarded));
  console.log('ramp', await lower(page));
  await outside(wanted(RAMP), true);

  // Inside: up the ramp as the owner walks it.
  await walkTo(page, [0, 0, SILL - 1.0], { label: 'in', where: 'room' });
  await route(page, [[0, 0, 4.4], [0, 0, 2.4], [0, 0, 1.0]], { label: 'up', tol: 0.3 });
  console.log('aboard', JSON.stringify(await rep(page)));
  for (const view of wanted(INSIDE)) {
    await pin(page, null);
    const v0 = view.part ? null : view;
    const facing = v0 ? Math.atan2(-(v0.look[0] - v0.eye[0]), -(v0.look[2] - v0.eye[2])) : Math.PI;
    const went = await evalIn(([at, yaw]) => window.herdrWorld.voyage.goTo(at, yaw), [view.stand, facing]);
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
    await pin(page, v);
    await closePanel(page);
    await bare(page);
    await wait(1200);
    console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone));
    made.push([view.n, await snap(page, dir, view.n)]);
    if (view.act === 'throne-holo') await press(view.act);
  }

  // Through the windscreen in orbit: sit at the helm, the hyperdrive levers, and home again.
  const orbit = wanted(ORBIT);
  if (orbit.length) {
    await pin(page, null);
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [[0.75, C, 10.3]]);
    await wait(600);
    await press('cockpit-helm');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    await press('cockpit-hyperdrive');
    const there = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('orbit', there.phase);
    await wait(2500);
    for (const view of orbit) {
      await pin(page, view);
      await closePanel(page);
      await bare(page);
      await wait(1200);
      made.push([view.n, await snap(page, dir, view.n)]);
    }
    await pin(page, null);
    await press('cockpit-home');
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }

  // The pairs.
  for (const [n, file] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, MISSING[n] ?? null));
  console.log('taken', made.map(([n]) => n).sort().join(','));
};
