// Matched shots of the Trident as it is: for each frame of the reference board
// (refs/trident/board.md), the camera put where it best matches that frame's view of our ship, and a
// pair made of the frame (left) and our shot (right), the same height. Outside, the camera orbits the
// berthed hull at the frame's angle; a frame taken in flight or in a factory hides the hangar and the
// other ships against the frame's sky, and a frame taken on the ground hides only what of the hangar
// stands in the line of sight. The way aboard is shot with the boarding scene held where the hatch
// stands open and the ladder is down. Inside, the owner sits in the survey dome and the camera is held
// where the frame's camera stands, looking where it looks. The flight frames are shot as the ship
// lifts off its berth, the camera held off the berth and turned to follow the hull.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-trident.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-trident.mjs). Pairs go to PAIRS (default ../pairs beside
// this rig), the frames are read from REFS (default ../../refs/trident).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { until, key } from './common.mjs';
import { docked } from './w-trident.mjs';

const SHIP = 'trident';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const W = 1200;                                                     // the shots' size: 3 to 2, as most of the frames
const H = 800;
const SPACE = '#030405';                                            // the sky of a frame taken in space
const H0 = -1.32;                                                   // x of the hatch, the middle of its slot
const OPEN = 11.6;                                                  // a moment of the boarding scene with the hatch open and the ladder down

// Outside, the ship at rest, in the hull's coordinates (+z the nose, the deck y = 0; the fork's red
// lamp is at x = -2.5, the green at +2.5). `sky` hides the hangar and sets the background; `up` is
// the camera's up for a view straight up or down; `missing` labels our half.
const OUTSIDE = [
  { n: '01', eye: [9, 1.4, 19], look: [0, 3.2, -1], fov: 36 },
  { n: '02', eye: [4, -14, 24], look: [0, 3, 0], fov: 32, sky: '#6E8296' },
  { n: '03', eye: [-28, 1.5, 1], look: [0, 3.2, 0], fov: 30, sky: '#C4C8CC' },
  { n: '04', eye: [-7, 3.5, 26], look: [0, 3.4, -1], fov: 32, sky: SPACE },
  { n: '05', eye: [15, -9, 17], look: [0, 3.4, 0], fov: 34, sky: '#2B3D50' },
  { n: '06', eye: [-20, 13, 8], look: [0, 3.2, 0], fov: 34, sky: '#CDD0D3' },
  { n: '07', eye: [7, 22, -6], look: [0, 4.2, -4], fov: 34, sky: SPACE },
  { n: '08', eye: [-26, 1.6, 3], look: [0, 3.0, 0], fov: 34 },
  { n: '09', eye: [0, -24, 0.5], look: [0, 3, 0.5], fov: 48, up: [0, 0, 1], sky: '#6A5C48' },
  { n: '10', eye: [5.5, 1.2, 15.5], look: [0, 3.0, 5], fov: 50 },
  { n: '11', eye: [0, 2.0, 27], look: [0, 2.6, 0], fov: 30 },
  { n: '12', eye: [-30, 2.2, 0], look: [0, 3.0, 0], fov: 30 },
  { n: '13', eye: [3, 1.4, -26], look: [0, 3.2, 0], fov: 36 },
  { n: '14', eye: [17, 1.8, 30], look: [0, 3.0, 0], fov: 26 },
  { n: '15', eye: [-7.5, 4.4, 1.5], look: [-1.5, 4.2, -4.4], fov: 42, missing: 'a nose with a framed windscreen and a name band (nearest: the bridge housing, its dome and TR-05)' },
  { n: '16', eye: [-19, 5.5, 5], look: [0, 4.6, -3], fov: 34 },
  { n: '20', eye: [-4.4, 0.9, -3.4], look: [-2.2, 0.25, -5.6], fov: 45 },
  { n: '22', eye: [H0, 2.7, 0.6], look: [H0, 2.95, -2.3], fov: 52, missing: 'the hatch seen from inside (ours: the hatch from the slot, shut)' },
  { n: '29', eye: [2.6, 6.4, 0.2], look: [0, 4.85, -3.4], fov: 38 },
  { n: '30', eye: [-6.5, 7.6, -0.5], look: [0, 4.4, -4.6], fov: 40 },
];

// The way aboard, the boarding scene held with the hatch open and the ladder down; the same
// coordinates.
const HATCH = [
  { n: '17', eye: [H0 + 0.1, 2.0, 4.2], look: [H0, 2.5, -2.3], fov: 48 },
  { n: '18', eye: [H0 + 0.45, 1.15, -0.9], look: [H0, 1.0, -2.25], fov: 50 },
  { n: '19', eye: [-6.2, 1.7, 7.5], look: [H0, 2.2, -2.3], fov: 44 },
  { n: '21', eye: [-4.4, 1.0, 3.2], look: [H0, 2.6, -2.3], fov: 56 },
  { n: '23', eye: [H0, 3.0, -1.55], look: [H0, 2.9, -4.2], fov: 64, missing: 'an airlock room behind the hatch (ours: a painted doorway with the ladder\'s foot)' },
];

// Inside, from the seat in the survey dome (the seat's eye [0, 4.82, -3.85]; the scanner console at
// x = -0.6, the shelf at +0.62, the chart table under the windscreen at z = -3.0, the head of the
// inner ladder behind the seat at [-0.58, 4.38, -4.15]).
const INSIDE = [
  { n: '24', eye: [0, 4.95, -4.05], look: [0, 4.4, -2.6], fov: 76 },
  { n: '25', eye: [0.1, 4.82, -3.8], look: [0.62, 4.5, -3.05], fov: 62 },
  { n: '26', eye: [0.42, 4.88, -3.0], look: [0, 4.35, -3.9], fov: 72 },
  { n: '27', eye: [0, 5.0, -4.05], look: [0, 4.2, -3.1], fov: 72 },
  { n: '28', eye: [-0.24, 4.78, -3.71], look: [-0.6, 4.6, -3.5], fov: 55 },
  { n: '31', eye: [-0.4, 4.3, -3.95], look: [0.05, 5.15, -3.2], fov: 76, missing: 'a hatch from below up into the dome (ours: the climb is a fade)' },
  { n: '32', eye: [0, 4.82, -3.85], look: [0, 5.25, -2.6], fov: 80 },
  { n: '33', eye: [0, 4.82, -3.85], look: [0, 4.5, 16], fov: 70 },
  { n: '34', eye: [0.2, 4.85, -3.35], look: [0.78, 4.75, -3.2], fov: 50 },
  { n: '35', eye: [0.05, 4.82, -3.85], look: [-0.6, 4.6, -3.5], fov: 55, missing: 'a survey bay (nearest: the scanner console at the seat)' },
  { n: '36', eye: [0, 4.88, -3.7], look: [0, 4.45, -3.0], fov: 55, missing: 'a survey bay\'s instrument racks (nearest: the chart table)' },
  { n: '37', eye: [0.3, 4.78, -3.45], look: [0, 4.12, -3.4], fov: 60, missing: 'a sensor tube in a cabin floor (nearest: the dome\'s tub floor)' },
  { n: '38', eye: [0.3, 4.8, -3.2], look: [-0.58, 4.38, -4.15], fov: 66, missing: 'a survey bay (nearest: the dome, looking aft to the ladder head)' },
  { n: '39', eye: [0.2, 4.85, -3.0], look: [-0.5, 4.4, -4.15], fov: 72, missing: 'a survey bay with racks and an end hatch (nearest: the ladder head)' },
  { n: '40', eye: [0.3, 4.95, -3.4], look: [0, 4.4, -3.9], fov: 60, missing: 'a crew quarter (nearest: the seat)' },
  { n: '41', eye: [0, 4.9, -2.9], look: [0, 4.45, -3.9], fov: 60, missing: 'a crew quarter booth (nearest: the seat in its tub)' },
];

// Taking off, the camera held off the berth and turned to follow the hull: each shot is taken once
// the hull has risen `rise` metres off its berth (0 in the hop on the gear as it spools up); `sky`
// hides the hangar, for a frame taken in the open air.
const FLIGHT = [
  { n: '42', eye: [11, 1.6, 23], at: 3.2, fov: 36, rise: 0, note: 'spooling up on its berth; nothing is left behind as a launch stand' },
  { n: '43', eye: [-26, 1.5, 9], at: 3.0, fov: 34, rise: 0.9 },
  { n: '44', eye: [5, 0.6, 28], at: 3.0, fov: 34, rise: 1.6, sky: '#9DAFC4' },
  { n: '45', eye: [-22, 1.0, 22], at: 3.0, fov: 30, rise: 2.4, sky: '#7F97B4' },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on: put in place before every picture taken with it, after
// everything else in the frame has moved it. `view` is in the drawn scene's coordinates; one with
// `follow` (a ship's key) looks at that ship as it moves, `at` metres over its origin.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage, sorties } = w;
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
    const t = p.follow ? sorties.track(p.follow) : null;
    camera.lookAt(t ? new V(t.at.x, t.at.y + p.at, t.at.z) : new V(...p.look));
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);                // a frame in the open: only the hull and the lights, on layer 31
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
  const s = sorties.list().find((entry) => entry.id === id);
  const t = sorties.track(s.key);
  const [hx, hy, hz] = [t.home.x, t.home.y, t.home.z];
  const [fx, fz] = [t.forward.x, t.forward.z];
  const at = ([x, y, z]) => [hx + fz * x + fx * z, hy + y, hz - fx * x + fz * z];
  const dir = ([x, y, z]) => [fz * x + fx * z, y, -fx * x + fz * z];
  return { eye: at(v.eye), look: v.look ? at(v.look) : null, up: v.up ? dir(v.up) : null, fov: v.fov, key: s.key, follow: v.follow ? s.key : null, at: v.at ?? 0, only: !!v.sky };
}, [SHIP, view]);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull,
// or for a frame in flight everything but the hull, against its sky.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.tdHidden ?? []) o.visible = true;
  window.tdHidden = [];
  if (window.tdSky === undefined) window.tdSky = { background: scene.background, fog: scene.fog };
  scene.background = window.tdSky.background;
  scene.fog = window.tdSky.fog;
  const craft = sorties.craft(v.key)?.craft ?? window.tdCraft;
  if (!craft) return 0;
  window.tdCraft = craft;                                         // kept for a frame shot once the ship has left its berth
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.tdHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    // The hangar shows and hides its own parts as the eye moves, so the hull and the lights are
    // also put on a layer of their own, the only one the camera draws for this frame.
    craft.traverse((o) => o.layers.enable(31));
    scene.traverse((o) => {
      if (o.isLight) o.layers.enable(31);
    });
    for (const o of solid) {
      o.visible = false;
      window.tdHidden.push(o);
    }
    const tone = craft.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(v.sky);
    scene.fog = null;
    return window.tdHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -4.5; x <= 4.5; x += 1.5) for (let z = -10; z <= 12; z += 2) for (const y of [0.6, 2.5, 4.5, 6.2]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.tdHidden.push(o);
        break;
      }
    }
  }
  return window.tdHidden.length;
}, view);

const unclear = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.tdHidden ?? []) o.visible = true;
  window.tdHidden = [];
  if (window.tdSky) {
    scene.background = window.tdSky.background;
    scene.fog = window.tdSky.fog;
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

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled in
// a band over its top.
function pair(n, ours, missing, note) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const label = (text, size = 20) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', String(size), '-splice', '0x40', '-annotate', '+0+9', text];
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n}: ${note}` : `ours ${n}`;
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${name}`), ')',
    '(', ours, '-resize', 'x600', ...label(ourText, ourText.length > 80 ? 15 : 20), ')',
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
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',')) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

// Sitting down opens the space's latest session in its window, which holds the keys; close it.
const shut = async (page) => {
  await page.evaluate(() => {
    const close = document.getElementById('panel-close');
    if (close) close.click();
    document.activeElement?.blur?.();
  });
  await page.waitForFunction(() => document.getElementById('panel').hidden, null, { timeout: 5000 }).catch(() => console.log('WARNING: the session window did not close'));
};

export default async ({ page, wait, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const berth = await docked(page);
  console.log('berthed in this page', JSON.stringify(berth));
  const K = berth.key;
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.mouse.move(W / 2, H / 2);
  await page.setViewportSize({ width: W, height: H });
  await page.mouse.move(W / 2, H / 2);                              // off the screen's edges, which turn the view from a seat
  await wait(1500);
  const shoot = async (views, settle = 1400) => {
    for (const view of views) {
      const v = await toWorld(page, view);
      const hidden = await clear(page, { ...v, sky: view.sky ?? null });
      await pin(page, v);
      await bare(page);
      await wait(settle);
      console.log(view.n, 'hid', hidden);
      made.push([view.n, await snap(page, dir, view.n), view.missing ?? null, view.note ?? null]);
    }
    await unclear(page);
    await pin(page, null);
  };

  // Outside, at rest.
  await shoot(wanted(OUTSIDE));

  // The way aboard: the boarding scene held with the hatch open.
  const boarded = await evalIn((k) => window.herdrWorld.voyage.board(k), K);
  console.log('board', boarded);
  await until(page, (r) => r.mode === 'scene' || r.mode === 'approach', 20000);
  await evalIn((s) => window.herdrWorld.voyage.hold(s), OPEN);
  await wait(1200);
  await shoot(wanted(HATCH));

  // Inside, in the seat.
  await key(page, 'Space');
  const sat = await until(page, (r) => r.mode === 'seated', 15000);
  console.log('seated', sat.mode);
  await wait(1200);
  await shut(page);
  await shoot(wanted(INSIDE), 1000);

  // Taking off, from the card's Take off.
  const flight = wanted(FLIGHT);
  if (flight.length) {
    const first = await toWorld(page, flight[0]);
    await clear(page, { ...first, sky: null });                     // the other ships hidden while the hull is still on its berth
    const go = await evalIn(() => {
      const b = document.getElementById('cockpit-spaces')?.querySelector('button.go');
      if (!b || b.disabled) return false;
      b.click();
      return true;
    });
    console.log('take off', go);
    for (const view of flight) {
      const v = await toWorld(page, { ...view, follow: true });
      if (view.sky) await clear(page, { ...v, sky: view.sky });
      await pin(page, v);
      await bare(page);
      const rise = await page.waitForFunction(([k, r]) => {
        const t = window.herdrWorld.sorties.track(k);
        if (r === 0) return t.state === 'winding' && t.at.y - t.home.y > 0.15 ? t.at.y - t.home.y : false;
        return t.at.y - t.home.y >= r ? t.at.y - t.home.y : false;
      }, [K, view.rise], { timeout: 60000, polling: 'raf' }).then((h) => h.jsonValue(), () => null);
      console.log(view.n, 'risen', rise);
      made.push([view.n, await snap(page, dir, view.n), view.missing ?? null, view.note ?? null]);
    }
    await pin(page, null);
  }

  // The pairs.
  for (const [n, file, missing, note] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, missing, note));
};
