// Matched shots of the Twinhull as it is: for each frame of the reference board
// (refs/twinhull/board.md), the camera put where it best matches that frame's view of our ship,
// and a pair made of the frame (left) and our shot (right), the same height. Outside, the camera
// orbits the berthed hull at the frame's angle; a frame taken in flight hides the hangar, the other
// ships and anything left on the berth against a flat sky of the frame's tone, and a frame taken on
// the ground hides only what of the hangar stands in the line of sight. The way aboard is shot with
// the boarding scene held where the ramp is down. Inside, the owner sits, and the camera is held
// where the frame's camera stands in the pod, looking where it looks. Lift-off is shot as the ship
// rises off its berth, and the burn from over the bubble in orbit.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-twinhull.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-twinhull.mjs). Pairs go to PAIRS (default ../pairs beside
// this rig), the frames are read from REFS (default ../../refs/twinhull).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { key, closePanel } from './common.mjs';
import { docked } from './w-twinhull.mjs';

const SHIP = 'twinhull';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 700;                                                      // the shots' height; each is as wide as its frame's shape asks
const DESERT = '#7C6B57';                                           // the ground under a frame taken from above in flight
const BLUE = '#6A93C8';                                             // the sky behind a frame taken from below
const HAZE = '#C4C8CC';                                             // the grey haze behind the P-61 in flight
const SEAT = { eye: [0, 5.0, 0.76], look: [0, 4.7, 20.76] };        // twinhull.js SEAT

// Outside, the ship on its berth, in the hull's coordinates (+z the nose, +x to the left seen from
// behind, the deck y = 0; the hulls' middles at x = +-3.4, the bridge's belly at y = 3.05, the
// bubble at about y = 5). `sky` hides the hangar and sets the background, for a frame taken in
// flight; `up` is the camera's up; `note` is added to our half's label.
const OUTSIDE = [
  { n: '01', eye: [-4, 1.4, 34], look: [0, 2.7, 0], fov: 22, note: 'one ship, not three moored' },
  { n: '02', eye: [18, 2.0, 22], look: [0, 2.8, -1], fov: 30 },
  { n: '03', eye: [16, 1.0, 9], look: [0, 3.4, -3], fov: 42 },
  { n: '04', eye: [9, 1.4, 12], look: [3.4, 3.0, 6.0], fov: 42 },
  { n: '05', eye: [-12, 2.5, -20], look: [0, 3, -4], fov: 40, note: 'no stern ramp: ours folds under the bridge' },
  { n: '06', eye: [8, 0.5, 17], look: [0, 3.0, 1], fov: 50 },
  { n: '07', eye: [40, 2.2, -1], look: [0, 2.8, -1], fov: 30 },
  { n: '08', eye: [0, 36, -1], look: [0, 3, -1], up: [1, 0, -0.3], fov: 34, sky: DESERT, note: 'on its berth, gear down' },
  { n: '09', eye: [-14, 16, 20], look: [0, 3, -1], fov: 34, sky: DESERT, note: 'on its berth, gear down' },
  { n: '10', eye: [16, -7, 4], look: [0, 3, -1], fov: 34, sky: BLUE, note: 'on its berth, gear down' },
  { n: '11', eye: [-9, 1.5, 13], look: [0, 2.6, 0], fov: 50 },
  { n: '12', eye: [-26, 2.5, 6], look: [0, 3, -1], fov: 32, sky: HAZE, note: 'on its berth, gear down' },
  { n: '13', eye: [-8, 0.6, 9], look: [-3.4, 0.9, -1], fov: 50 },
  { n: '14', eye: [10, 2.2, 9], look: [3.4, 2.7, 4.5], fov: 45 },
  { n: '15', eye: [2.8, 6.4, 3.8], look: [0, 5.1, 1.6], fov: 45, note: 'the bubble: no bolted frames, no name' },
  { n: '16', eye: [7.5, 2.6, -1], look: [3.4, 2.2, -3], fov: 45, note: 'the stripe: no flag, no tiles' },
  { n: '17', eye: [-1.3, 8.5, -1.0], look: [-2.3, 3.99, -3.3], fov: 45, missing: 'a rescue placard (nearest: TW-21 on the bridge)' },
  { n: '18', eye: [0, 1.3, 2.5], look: [0, 3.05, -1.0], fov: 55, missing: 'stencilled tiles (nearest: the bridge\'s belly)' },
  { n: '27', eye: [-10, 3.5, 12], look: [0, 4.0, 0.5], fov: 40, note: 'the bubble reads black from outside' },
  { n: '28', eye: [-1.6, 5.6, 5.4], look: [0, 5.0, 1.8], fov: 42, note: 'no centre post, no glare shield seen' },
];

// The way aboard, the boarding scene held at `t` seconds (the ramp is down from 5.6 s to 12.5 s).
const SCENE = [
  { n: '19', t: 8, eye: [0, 1.7, 11], look: [0, 2.4, -1.5], fov: 45, note: 'the ramp down under the bridge, seen from the bows' },
  { n: '21', t: 8, eye: [0.9, 0.7, 3.2], look: [0, 1.3, 0.6], fov: 55, note: 'the ramp\'s foot: treads, no built-in steps' },
  { n: '20', t: 10.9, eye: [0, 2.75, 0.8], look: [0, 3.4, -2.6], fov: 70, missing: 'a lit bay (nearest: the well from the ramp\'s head)' },
  { n: '23', t: 8, eye: [-1.6, 1.4, 5.5], look: [0, 1.9, 0.5], fov: 60, missing: 'a side hatch and stair (nearest: the ramp between the bows)' },
];

// Seated, the hull hidden and the pod built round the seat: the camera held in the pod.
const SEATED = [
  { n: '22', eye: [0.72, 5.15, 1.25], look: [0.72, 4.0, 0.95], fov: 75 },
  { n: '24', eye: [0.2, 4.75, 0.3], look: [0.6, 4.58, -1.6], fov: 70, missing: 'a round airlock hatch (nearest: the door aft)' },
  { n: '25', eye: [0.85, 4.95, 0.5], look: [-0.2, 4.25, 1.3], fov: 85 },
  { n: '26', eye: [0.75, 5.2, 0.55], look: [0, 4.4, 1.6], fov: 80 },
  { n: '29', eye: [0, 5.25, 0.68], look: [0, 4.4, 2.3], fov: 85, note: 'one seat, not two; the eye over its headrest' },
  { n: '30', eye: [0.9, 4.75, 0.55], look: [0, 4.98, 0], fov: 65, note: 'the overhead console, aft of the seat' },
  { n: '31', eye: [0.95, 4.9, 0.3], look: [0, 4.65, -1.6], fov: 75, missing: 'aft windows (nearest: the back wall, door and jump seat)' },
  { n: '32', eye: [-0.4, 4.9, 0.7], look: [-0.85, 4.35, 1.05], fov: 60, note: 'the throttle console, to the seat\'s right' },
  { n: '33', eye: SEAT.eye, look: SEAT.look, fov: 70, note: 'from the seat, docked' },
  { n: '34', eye: [0.95, 4.85, 0.3], look: [-0.3, 4.4, -1.6], fov: 80, missing: 'a cabin of seats (nearest: the pod aft of the seat)' },
  { n: '35', eye: [-0.95, 4.85, 0.3], look: [0.3, 4.5, -1.6], fov: 80, missing: 'a long cabin (nearest: the pod aft of the seat)' },
  { n: '36', eye: [0, 4.75, 0.3], look: [0.3, 4.6, -1.6], fov: 70, missing: 'locker walls (nearest: the back wall and its door)' },
  { n: '37', eye: [0.3, 4.6, 0.25], look: [-0.6, 4.3, -1.5], fov: 70, missing: 'a middeck galley (nearest: the jump seat)' },
];

// Lift-off: `after` seconds into the rise off the berth, the eye on the hangar deck, looking at the
// ship as it rises.
const FLIGHT = [
  { n: '38', after: 0.25, eye: [-40, 1.5, 0], fov: 28, note: 'lifting level, as it does: no wheels to rotate on' },
  { n: '39', after: 0.9, eye: [-12, 1.2, 18], fov: 40, note: 'no downwash' },
  { n: '40', after: 1.35, eye: [-10, 0.6, 4], fov: 45, note: 'lifting off the berth, no trails' },
];

// In orbit, in the hull's coordinates as it flies: from over the bubble looking aft at the engines.
const ORBIT = [
  { n: '41', eye: [0, 6.6, 3.4], look: [0, 3.4, -10], fov: 70 },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on: put in place before every picture taken with it, after
// everything else in the frame has moved it. With `craft: true` the eye and look are in the hull's
// coordinates as it flies (found in the scene drawn); with `follow` the look is the ship's place
// right now, raised that many metres; else both are in the hangar's.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage, sorties } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const V = camera.position.constructor;
  const place = (scene) => {
    const p = w.pinned;
    if (!p) return;
    let eye = new V(...p.eye);
    let look = p.look ? new V(...p.look) : null;
    const up = new V(...(p.up ?? [0, 1, 0]));
    if (p.craft) {
      if (scene && w.pinScene !== scene) {
        w.pinScene = scene;
        w.pinCraft = null;
        scene.traverse((o) => {
          if (!w.pinCraft && o.userData?.spec?.id === p.ship && o.visible) w.pinCraft = o;
        });
      }
      const c = w.pinCraft;
      if (!c) return;
      c.updateMatrixWorld(true);
      eye = c.localToWorld(eye);
      look = c.localToWorld(look);
      up.applyQuaternion(c.getWorldQuaternion(c.quaternion.clone()));
    }
    if (p.follow !== undefined) {
      const t = sorties.track(p.key);
      look = t.at.clone().add(new V(0, p.follow, 0));
    }
    camera.position.copy(eye);
    camera.up.copy(up).normalize();
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);                // a frame in flight: only what is on the ship's own layer
    camera.updateMatrixWorld(true);
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place(null);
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

// A view in the hull's coordinates on its berth, in the hangar's.
const toWorld = (page, view) => page.evaluate(([id, v]) => {
  const { sorties } = window.herdrWorld;
  const s = sorties.list().find((entry) => entry.id === id);
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  const dir = ([x, y, z]) => [fz * x + fx * z, y, -fx * x + fz * z];
  return { eye: at(v.eye), look: v.look ? at(v.look) : null, up: v.up ? dir(v.up) : null, fov: v.fov, key: s.key };
}, [SHIP, view]);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame in flight, everything but the hull itself (what stays on the berth too), against
// its sky.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.pairHidden ?? []) o.visible = true;
  window.pairHidden = [];
  if (window.pairSky === undefined) window.pairSky = { background: scene.background, fog: scene.fog };
  scene.background = window.pairSky.background;
  scene.fog = window.pairSky.fog;
  const craft = sorties.list().filter((s) => s.key === v.key).map((s) => sorties.craft(s.key)?.craft)[0]
    ?? (() => { let found = null; scene.traverse((o) => { if (!found && o.userData?.spec?.id === v.ship) found = o; }); return found; })();
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.pairHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.pairHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture.
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          window.pairHidden.push(o);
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
    const tone = craft.userData.hull.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(v.sky);
    scene.fog = null;
    return window.pairHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -4.6; x <= 4.6; x += 1.15) for (let z = -9; z <= 7.5; z += 1.5) for (const y of [0.5, 1.5, 2.6, 3.6, 4.6, 5.4]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.pairHidden.push(o);
        break;
      }
    }
  }
  return window.pairHidden.length;
}, view);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.pairHidden ?? []) o.visible = true;
  window.pairHidden = [];
  if (window.pairSky) {
    scene.background = window.pairSky.background;
    scene.fog = window.pairSky.fog;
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

// The reference frame for number `n`.
const frameOf = (n) => readdirSync(path.join(REFS, 'frames')).find((f) => f.startsWith(`${n}-`)) ?? null;

// The viewport for frame `n`: H high, as wide as the frame's shape.
function sizeOf(n) {
  const ref = frameOf(n);
  if (!ref) return { width: Math.round(H * 1.5), height: H };
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(REFS, 'frames', ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { width: Math.round((H * w) / h / 2) * 2, height: H };
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each with its
// label wrapped to its own width over its top.
function pair(n, ours, { missing = null, note = null } = {}) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const wide = (file) => {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).trim().split(' ').map(Number);
    return Math.round((600 * w) / h);
  };
  const half = (file, text) => [
    '(', '-size', `${wide(file)}x72`, '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', '19', '-gravity', 'center', `caption:${text}`,
    '(', file, '-resize', 'x600', ')', '-append', ')',
  ];
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    ...half(path.join(REFS, 'frames', ref), `reference ${name}`),
    ...half(ours, ourText),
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

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  const size = async (n) => {
    await page.setViewportSize(sizeOf(n));
    await wait(400);
  };
  const berthed = await docked(page);
  console.log('berthed in this page', JSON.stringify(berthed));
  const K = berthed.key;
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.mouse.move(400, 300);
  await wait(1500);

  // Outside, the ramp folded.
  for (const view of wanted(OUTSIDE)) {
    await size(view.n);
    const v = await toWorld(page, view);
    const hidden = await clear(page, { ...v, ship: SHIP, sky: view.sky ?? null });
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1200);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // The way aboard: the boarding scene held with the ramp down.
  const scene = wanted(SCENE);
  const seated = wanted(SEATED);
  const flight = wanted(FLIGHT);
  const orbit = wanted(ORBIT);
  if (scene.length || seated.length || flight.length || orbit.length) {
    console.log('board', await page.evaluate((k) => window.herdrWorld.voyage.board(k), K));
    await wait(800);
  }
  for (const view of scene) {
    await size(view.n);
    await page.evaluate((t) => window.herdrWorld.voyage.hold(t), view.t);
    await wait(500);
    const v = await toWorld(page, view);
    const hidden = await clear(page, { ...v, ship: SHIP, sky: null });
    await pin(page, v);
    await bare(page);
    await wait(1200);
    const ramp = await page.evaluate((k) => window.herdrWorld.sorties.craft(k)?.craft.userData.parts.ramp.rotation.x ?? null, K);
    console.log(view.n, 'hid', hidden, 'ramp', ramp?.toFixed(3));
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // Seated: the scene cut short, the pod built round the seat.
  if (seated.length || flight.length || orbit.length) {
    await closePanel(page);
    await key(page, 'Space');
    await page.waitForFunction(() => window.herdrWorld.voyage.report().cabin?.mode === 'seated', null, { timeout: 60000 });
    await wait(1200);
    await closePanel(page);
    console.log('seated', JSON.stringify(await page.evaluate(() => window.herdrWorld.voyage.report().cabin.mode)));
  }
  for (const view of seated) {
    await size(view.n);
    await pin(page, await toWorld(page, view));
    await bare(page);
    await wait(1200);
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // Lift-off: Take off with T, each frame shot at its moment of the rise off the berth.
  if (flight.length || orbit.length) {
    await page.setViewportSize(sizeOf(flight[0]?.n ?? '41'));
    await closePanel(page);
    const v0 = flight.length ? await toWorld(page, flight[0]) : null;
    if (v0) {
      await clear(page, { ...v0, ship: SHIP, sky: null });
      await pin(page, { ...v0, follow: 3.5 });
    }
    await key(page, 'KeyT');
    await page.waitForFunction((k) => window.herdrWorld.sorties.track(k)?.state === 'lifting', K, { timeout: 30000, polling: 'raf' });
    const t0 = Date.now();
    for (const view of flight) {
      const v = await toWorld(page, view);
      await pin(page, { ...v, follow: 3.5 });
      const left = view.after * 1000 - (Date.now() - t0);
      if (left > 0) await wait(left);
      console.log(view.n, 'at', ((Date.now() - t0) / 1000).toFixed(2), 's', await page.evaluate((k) => window.herdrWorld.sorties.track(k)?.state, K));
      keep(view, await snap(page, dir, view.n));
    }
    await restore(page);
    const up = await page.waitForFunction(() => window.herdrWorld.voyage.report().mode === 'orbit', null, { timeout: 150000 }).then(() => true).catch(() => false);
    console.log('orbit', up);
    await wait(2500);
  }
  for (const view of orbit) {
    await size(view.n);
    await pin(page, { ...view, craft: true, ship: SHIP });
    await bare(page);
    await wait(1200);
    keep(view, await snap(page, dir, view.n));
  }
  if (flight.length || orbit.length) {
    await restore(page);
    await closePanel(page);
    await key(page, 'KeyB');
    const home = await page.waitForFunction((k) => window.herdrWorld.voyage.report().mode === 'base' && window.herdrWorld.sorties.track(k)?.state === 'docked', K, { timeout: 150000 }).then(() => true).catch(() => false);
    console.log('home', home);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
