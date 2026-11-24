// Matched shots of the Arwing as it is: for each frame of the reference board
// (refs/arwing/board.md), the camera put where it best matches that frame's view of our ship, and a
// pair made of the frame (left) and our shot (right), the same height. Outside, the camera orbits
// the berthed hull at the frame's angle; a frame taken on a flat render, in flight or in space hides
// the hangar, the other ships and the boarding stand (ground equipment, which stays on the berth in
// flight) against the frame's background; a frame taken in a hangar hides only what of the hangar
// stands in the line of sight. Inside, the owner boards up the stand and over the rim, stands on the
// seat pad, and the camera is held where the frame's camera stands, looking where it looks; the
// views from the seat are taken seated, docked, on the run out to the planet and in orbit. Frames
// of what our ship lacks (the Walker legs, a second ship, the game's own HUD over the hull) get the
// nearest view of ours, labelled missing.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-arwing.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-arwing.mjs). Pairs go to PAIRS (default ../pairs beside this
// rig), the frames are read from REFS (default ../../refs/arwing).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, walkTo, route, until, board, closePanel } from './common.mjs';
import { docked, ROUND, UP, TREAD, LIP } from './w-arwing.mjs';

const SHIP = 'arwing';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const { HELM, LANDING } = await import(path.join(process.env.LANE, 'world/ships/arwing/plan.js'));
const H = 600;                                                      // every shot's height; its width follows its frame
const GREY = '#7F7F7F';                                             // the flat grey behind the official renders
const SPACE = '#020306';                                            // the sky of a frame taken in space
const SKY = '#5E86BE';                                              // a day sky, behind a frame flown over a planet
const BLACK = '#000000';
const M = [0, 2.4, 1.0];                                            // the hull's middle, near enough, in its own coordinates

// Outside, in the hull's coordinates (+z the nose, +x the pilot's left, the deck y = 0). `sky` hides
// the hangar and the stand and sets the background; `up` is the camera's up, for a frame where the
// ship is rolled; `note` is added to our half's label, `missing` replaces it.
const OUTSIDE = [
  { n: '01', eye: [0, 2.7, 46], look: [0, 2.35, 0], fov: 13, sky: GREY },
  { n: '02', eye: [26, 9, -9], look: [0, 2.4, 0.8], fov: 26, sky: GREY },
  { n: '03', eye: [0, 50, 1.0], look: [0, 2.4, 1.0], fov: 20, up: [0, 0, -1], sky: GREY },
  { n: '04', eye: [17, 25, 15], look: [0, 2.4, 0.5], fov: 24, sky: GREY },
  { n: '05', eye: [5, 15, 31], look: [0, 2.3, 0.5], fov: 19, up: [-0.6, 0.8, 0], sky: GREY },
  { n: '06', eye: [-20, 7, 26], look: [0, 2.4, 0.5], fov: 21, sky: GREY },
  { n: '07', eye: [9, 13, 32], look: [0, 2.4, 0.5], fov: 34, sky: GREY, missing: 'the other three ships of the squad (one Arwing, the same paint)' },
  { n: '08', eye: [4.6, 4.4, 11.5], look: [0.2, 2.4, 1.5], fov: 44, stand: false, note: 'lying on its blades on its berth, the hangar behind; the work platform left out of this view' },
  { n: '09', eye: [-2, 7.5, -15], look: [0.8, 3.4, 8], fov: 60, sky: SPACE, note: 'the ring station and the bolt not ours' },
  { n: '10', eye: [7, 1.4, -15], look: [-2.5, 2.8, 4], fov: 48, up: [0.35, 0.94, 0], sky: SKY, note: 'the city road and the boost glow not ours' },
  { n: '11', eye: [6, 5.5, -34], look: [2.5, 2.2, 0], fov: 40, up: [0.25, 0.97, 0], sky: SKY, note: 'over water in the frame; our HUD is in the cockpit (23)' },
  { n: '12', eye: [0.5, 6, -38], look: [0, 2.2, 0], fov: 40, sky: SKY, note: 'over water in the frame; our HUD is in the cockpit (23)' },
  { n: '13', eye: [-2, 3.5, -46], look: [-3, 2.4, 0], fov: 40, sky: SPACE, note: 'the explosion not ours; our HUD is in the cockpit (23)' },
  { n: '14', eye: [-3, 5.5, -15], look: [0.5, 2.6, 3], fov: 44, up: [0.75, 0.66, 0], sky: SKY, note: 'the tower and the city not ours' },
  { n: '15', eye: [-9, 1.6, 16], look: [0, 2.6, 0], fov: 50, sky: SKY, missing: 'the Walker legs (ours is the fighter only); the city not ours' },
  { n: '16', eye: [-12, 4, 14], look: [0, 2.4, 0], fov: 40, sky: BLACK, missing: 'the Walker legs and the nose-up stance (ours: the fighter)' },
  { n: '17', eye: [-26, 2.4, 1], look: [0, 2.4, 1], fov: 30, sky: '#0E1C3A', missing: 'the Walker legs, side on (ours: the fighter, side on)' },
  { n: '18', eye: [-22, 3.2, 2], look: [0, 2.4, 1], fov: 32, missing: 'the Walker legs (ours: the fighter on its berth, side on)' },
  { n: '19', eye: [-3, 2.6, 20], look: [0, 2.4, 0], fov: 46, missing: 'the Walker in a corridor (ours: the fighter on its berth)' },
  { n: '20', eye: [-30, 2.4, 1], look: [0, 2.4, 1], fov: 28, sky: BLACK, missing: 'the change from Walker to fighter (ours: the fighter only)' },
  { n: '21', eye: [9, 6.5, 15], look: [0, 2.4, 0], fov: 56, missing: 'the Walker stance; ours: lying on its blades beside the work platform and the berth dressing' },
  { n: '22', eye: [12, 7.5, 18], look: [0, 2.2, 0], fov: 60, missing: 'the Walker stance; ours: lying on its blades beside the work platform and the berth dressing' },
  { n: '27', eye: [9, 6, 25], look: [0, 2.4, 0.5], fov: 27, sky: BLACK, note: 'the frame is the 64 3D model (lineage)' },
  { n: '28', eye: [0.5, 3.0, -17], look: [0, 2.4, 0], fov: 32, sky: '#3A3A3A', note: 'the frame is the 64 3D concept (lineage); ours from behind' },
  { n: '31', eye: [-10, 9, 22], look: [0, 2.4, 0.5], fov: 29, sky: GREY, note: 'the frame is the 1997 model (lineage)' },
];

// Inside, in the room's coordinates, which are the hull's (plan.js: scale 1, turn 0), standing on
// the seat pad; the eye over the panel looking aft at the seat, as the promo's camera looks in
// through the windscreen.
const INSIDE = [
  { n: '25', eye: [0, 3.06, 1.0], look: [0, 2.82, -1.0], fov: 74, note: 'no pilot modelled' },
  { n: '26', eye: [0, 2.92, 0.92], look: [0, 2.72, -1.0], fov: 84, note: 'no pilot modelled' },
];

// From the seat, docked: the panel and the stick under the windscreen (29), the screens (30, 33).
const SEATED = [
  { n: '29', eye: HELM.eye, look: [0, 2.35, 2.8], fov: 72, note: 'docked; the frame is the 64 3D concept (lineage)' },
  { n: '30', eye: HELM.eye, look: [0, 2.55, 1.6], fov: 46, note: 'docked; the frame is the 64 3D concept (lineage)' },
  { n: '33', eye: HELM.eye, look: [-0.3, 2.78, 1.1], fov: 30, missing: 'the game\'s stat card (ours: the status screen)' },
];

// On the run out to the planet, from the seat: the run itself (34), the barrel roll (35).
const RUN = [
  { n: '34', eye: HELM.eye, look: HELM.look, fov: 62, note: 'the run out to the planet; the frame is 64 (lineage)' },
  { n: '35', eye: HELM.eye, look: HELM.look, fov: 62, roll: true, note: 'the barrel roll, from the seat; the frame is 64 3D from outside (lineage)' },
];

// From the seat in orbit: the view through the canopy (23, 24), and the HUD (32).
const ORBIT = [
  { n: '23', eye: HELM.eye, look: [0, 1.2, 20.35], fov: 50, aspect: 16 / 9, note: 'in orbit; the frame is the GamePad view over mountains' },
  { n: '24', eye: HELM.eye, look: HELM.look, fov: 50, aspect: 16 / 9, fire: true, note: 'in orbit, the lasers fired' },
  { n: '32', eye: HELM.eye, look: HELM.look, fov: 62, note: 'in orbit; the frame is the 64 HUD (lineage)' },
];

// Every view by its frame's number, with its label.
export const VIEWS = Object.fromEntries([...OUTSIDE, ...INSIDE, ...SEATED, ...RUN, ...ORBIT].map((v) => [v.n, { missing: v.missing ?? null, note: v.note ?? null }]));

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
    if (p.only) camera.layers.set(31);                // a frame on a flat background: only what is on the ship's own layer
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

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame on a flat background, everything but the hull itself (the stand too), against it.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.arwingHidden ?? []) o.visible = true;
  window.arwingHidden = [];
  if (window.arwingSky === undefined) window.arwingSky = { background: scene.background, fog: scene.fog };
  scene.background = window.arwingSky.background;
  scene.fog = window.arwingSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.arwingHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.arwingHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture. The landing gear
    // is folded away, as it is in flight and in every frame.
    const mark = (o) => {
      if (o.userData?.ground || o.userData?.gear) {
        if (o.visible) {
          o.visible = false;
          window.arwingHidden.push(o);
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
    return window.arwingHidden.length;
  }
  // The stand left out of the picture, for a frame that has none in front of the ship.
  if (v.stand === false) craft.traverse((o) => {
    if (o.userData?.ground && o.visible) {
      o.visible = false;
      window.arwingHidden.push(o);
    }
  });
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -7; x <= 7; x += 1.75) for (let z = -6; z <= 8.4; z += 1.6) for (const y of [0.6, 2.4, 4.0]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.arwingHidden.push(o);
        break;
      }
    }
  }
  return window.arwingHidden.length;
}, view);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.arwingHidden ?? []) o.visible = true;
  window.arwingHidden = [];
  if (window.arwingSky) {
    scene.background = window.arwingSky.background;
    scene.fog = window.arwingSky.fog;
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

// The frame for `n`, and its width over its height.
const frameOf = (n) => readdirSync(path.join(REFS, 'frames')).find((f) => f.startsWith(`${n}-`)) ?? null;
function aspect(n) {
  const ref = frameOf(n);
  if (!ref) return 16 / 9;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(REFS, 'frames', ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return w / h;
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled
// over its top.
export function pair(n, ours, { missing = null, note = null } = {}) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: missing ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  // A half: the picture 600 px high, under its label set as a caption that wraps to its width.
  const half = (file, text) => {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).trim().split(' ').map(Number);
    const width = Math.round((H * w) / h);
    return ['(', ...(face ? ['-font', face] : []), '-background', '#111111', '-fill', '#F2F2F2', '-size', `${width - 16}x52`, '-gravity', 'center', `caption:${text}`, '-bordercolor', '#111111', '-border', '8x0', '(', file, '-resize', `x${H}`, ')', '-append', ')'];
  };
  execFileSync('magick', [
    ...half(path.join(REFS, 'frames', ref), `reference ${name}`),
    ...half(ours, ourText),
    '-background', '#111111', '-gravity', 'north', '+append', '-quality', '88', out,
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

// The page sized to the frame's shape, 600 px high.
const size = async (page, view) => {
  const want = { width: Math.round(H * (view.aspect ?? aspect(view.n))), height: H };
  const now = page.viewportSize();
  if (now.width !== want.width || now.height !== want.height) {
    await page.setViewportSize(want);
    await page.waitForTimeout(500);
  }
};

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);

  // Outside, the canopy down and the stand on the berth.
  for (const view of wanted(OUTSIDE)) {
    await size(page, view);
    const v = await toWorld(page, view);
    const hidden = await clear(page, { ...v, sky: view.sky ?? null, stand: view.stand ?? true });
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // Aboard: up the stand, the canopy lifted, through the gate onto the lip, then the seat pad.
  const inside = wanted(INSIDE);
  const seated = wanted(SEATED);
  const run = wanted(RUN);
  const orbit = wanted(ORBIT);
  if (inside.length || seated.length || run.length || orbit.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    const boarded = await board(page, wait, SHIP);
    console.log('board', JSON.stringify(boarded));
    await route(page, [...ROUND, ...UP], { label: 'stair', tol: 0.3 });
    await walkTo(page, TREAD, { label: 'tread', tol: 0.2 });
    const open = await until(page, (r) => r.ajar >= 0.99, 12000);
    console.log('canopy', open.ajar);
    await walkTo(page, LIP, { label: 'lip', tol: 0.2 });
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [LANDING.seat]);
    await wait(1200);
    console.log('aboard', JSON.stringify(await rep(page)));
  }
  for (const view of inside) {
    await size(page, view);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
    await closePanel(page);
    await bare(page);
    await wait(1400);
    keep(view, await snap(page, dir, view.n));
  }

  // The seat: docked, on the run, in orbit.
  if (seated.length || run.length || orbit.length) {
    await pin(page, null);
    await press('arwing-seat');
    await wait(2200);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    for (const view of seated) {
      await size(page, view);
      await pin(page, view);
      await bare(page);
      await wait(1400);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
  }
  if (run.length || orbit.length) {
    await press('arwing-throttle');
    await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
    await wait(1500);
    for (const view of run) {
      await size(page, view);
      await pin(page, view);
      await bare(page);
      if (view.roll) {
        await press('arwing-roll');
        await wait(450);
      } else await wait(400);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
    const up = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('orbit', up.phase);
    await wait(3000);
    for (const view of orbit) {
      await size(page, view);
      await pin(page, view);
      await bare(page);
      await wait(1200);
      if (view.fire) {
        await press('arwing-fire');
        await wait(Number(process.env.FIRE_MS || 220));
      }
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
    await press('arwing-nav');
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
