// Matched shots of the Invisible Jet as it is: for each frame of the reference board
// (refs/invisiblejet/board.md, Wonder Woman 1984), the camera put where it best matches that
// frame's view of our ship, and a pair made of the frame (left) and our shot (right), the same
// height. Outside, the camera orbits the berthed hull at the frame's angle; a frame taken on the
// night apron or in flight hides the hangar, the other ships and the ground equipment against the
// frame's sky, and a frame taken in the museum hangar hides only what of our hangar stands in the
// line of sight. A frame of the invisible jet is shot with the hull broken up as far as the frame
// shows it (outline() from hull.js, the gear folded for a jet in flight), and the astern frames with
// both burners lit. Inside, the owner boards up the ladder, sits, shuts the canopy, and the camera is
// held where the frame's camera stands, looking where it looks; the flight frames are taken on the
// flight itself, its clock held at the frame's moment (the take-off roll, the city and its
// fireworks, the cloud), and one shot in orbit checks the jet stays invisible there.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-invisiblejet.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// Side views: +x is the jet's port side, so a camera on the port side sees the nose to its left.
// The film's taxi frames (01 to 04, nose right, a green lamp) show the starboard flank and are shot
// from -x; the take-off frame (12, nose left, a red lamp) shows the port flank and is shot from +x.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-invisiblejet.mjs). Pairs go to PAIRS (default ../pairs
// beside this rig), the frames are read from REFS (default ../../refs/invisiblejet).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, walkTo, route, until, board, closePanel, face } from './common.mjs';
import { docked, find } from './w-invisiblejet.mjs';

const SHIP = 'invisiblejet';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const { LADDER, LANDING, SILL, COCKPIT, HELM, PORCH, GEAR, VANISH, THROTTLES, AUTOPILOT, RADIO } = await import(path.join(process.env.LANE, 'world/ships/invisiblejet/plan.js'));
const W = 1410;                                                     // the shots' size: the frames' 2.35 to 1
const H = 600;
const NIGHT = '#05070A';                                            // the night sky over the museum apron
const CITY = '#070A14';                                             // the night over Washington
const CLOUD = '#1A2628';                                            // the dark among the clouds
const MID = (LADDER.z0 + LADDER.z1) / 2;
const OUT = 10.0;                                                   // flight.js SECONDS.out: the flight out, in seconds
const [MX, MZ] = GEAR.main.at;                                      // the port main leg; the starboard one is at -MX
const UP = [[4.0, 0, 4.4], [LADDER.foot + 0.7, 0, MID], [LADDER.foot - 0.1, 0, MID], [(LADDER.foot + LADDER.head) / 2, 0, MID], [LADDER.head + 0.05, 0, MID]];
const LAND = [(LANDING.x0 + LANDING.x1) / 2 + 0.05, SILL, MID];

// Outside, in the hull's coordinates (+z the nose at z = 9, +x port, the deck y = 0, the fuselage's
// middle about y = 2.55, the wings out to x = +-5, the fin's tip at y = 5.5 over z = -6.3 to -7.1).
// `sky` hides the hangar and the ground equipment and sets the background; `others` keeps the other
// ships in view; `up` is the camera's up; `note` and `missing` are added to our half's label.
const OUTSIDE = [
  { n: '01', eye: [-22, 1.5, 8], look: [0, 2.7, 0.5], fov: 30, sky: NIGHT, note: 'starboard flank, nose right' },
  { n: '02', eye: [-23, 1.5, 4], look: [0, 3.0, -0.5], fov: 30, sky: NIGHT, note: 'starboard flank, nose right' },
  { n: '03', eye: [-11.5, 1.0, 1.5], look: [0, 2.6, 1.5], fov: 50, sky: NIGHT, note: 'starboard flank, nose right' },
  { n: '04', eye: [-8, 1.3, 5.5], look: [0, 2.5, 4.3], fov: 50, sky: NIGHT, note: 'starboard flank, nose right' },
  { n: '05', eye: [0, 1.75, 11.2], look: [0, 3.4, 5.5], fov: 62, note: 'under the nose, our hangar round it' },
  { n: '06', eye: [0, 1.75, 13.5], look: [0, 2.3, 4], fov: 58, note: 'our hangar round it' },
  { n: '07', eye: [-2.4, 1.6, 0.6], look: [-1.6, 2.45, -0.6], fov: 55, note: 'under the starboard wing root' },
  { n: '08', eye: [-MX - 1.0, 2.45, MZ + 0.9], look: [-MX, 0.25, MZ - 0.2], up: [0, 0, -1], fov: 52, note: 'under the wing, down onto the starboard main leg' },
  { n: '09', eye: [0, 2.2, -13], look: [0, 2.8, 0], fov: 34, sky: NIGHT, burn: true, note: 'astern; both burners lit' },
  { n: '10', eye: [0, 1.8, -20], look: [0, 3.0, 0], fov: 34, sky: NIGHT, burn: true, note: 'astern, wider; both burners lit' },
  { n: '11', eye: [-5, 0.35, 3], look: [0, 0.7, 2.6], fov: 52, sky: NIGHT, note: 'low along the gear, starboard' },
  { n: '12', eye: [22, 1.2, 0], look: [0, 2.6, 0], fov: 30, sky: NIGHT, gone: 0.5, burn: true, note: 'port flank, nose left; halfway through the break-up' },
  { n: '13', eye: [0, 1.6, 40], look: [0, 2.0, 0], fov: 30, missing: 'the empty runway and the guards (nearest: ahead of the jet down the aisle)' },
  { n: '14', eye: [2, 30, 1], look: [0, 2.5, 0.5], up: [1, 0, 0.3], fov: 40, sky: CITY, gone: 1, gearUp: true, burn: true, note: 'from above, invisible, gear up' },
  { n: '15', eye: [0, 3.7, 9.6], look: [0, 3.4, 2.6], fov: 46, sky: CITY, gone: 1, gearUp: true, note: 'from ahead into the canopy, invisible' },
  { n: '16', eye: [-3, 4.4, 8], look: [0, 3.5, 2.2], fov: 52, sky: CITY, gone: 1, gearUp: true, note: 'the canopy and nose edges, invisible' },
  { n: '17', eye: [-14, 8, 10], look: [0, 2.5, 2], fov: 34, sky: CLOUD, gone: 1, gearUp: true, note: 'from above the starboard bow, invisible' },
  { n: '18', eye: PORCH.stand, look: PORCH.look, fov: 55, missing: 'the museum hangar\'s glass doors (nearest: the porch, our hangar)' },
  { n: '19', eye: [14, 11, 34], look: [0, 0, 0], fov: 52, others: true, missing: 'the museum apron and its aircraft (nearest: our berth row)' },
  { n: '21', eye: [0, 3.75, 7.6], look: [0, 3.4, 2.6], fov: 50, sky: NIGHT, note: 'from the nose into the canopy' },
  { n: '23', eye: [0, 3.6, 5.6], look: [0, 3.3, 2.6], fov: 56, note: 'from in front on the berth' },
];

// Inside, seated and docked, the canopy shut: in the room's coordinates, which are the hull's
// (plan.js: scale 1, turn 0). The seat is at x = 0 under the canopy, the eye at HELM.eye.
const SEATED = [
  { n: '20', eye: [0.25, 3.35, 3.65], look: [0, 3.6, 2.6], fov: 55, note: 'the seat with the canopy shut; nobody modelled' },
  { n: '22', eye: [0.15, 3.5, 4.35], look: [0, 3.4, 2.4], fov: 56, note: 'the left seat from in front; nobody modelled' },
  { n: '26', eye: [0.15, 3.55, 3.75], look: [0, 3.5, 2.6], fov: 46, note: 'the left seat and the column; nobody modelled' },
  { n: '27', eye: [-0.55, 3.5, 3.4], look: [0.1, 3.5, 2.6], fov: 52, note: 'the right seat\'s headrest mount' },
  { n: '28', eye: [0, 3.98, 2.85], look: [0, 3.0, 3.95], fov: 66, note: 'from behind, between the seats, over the column' },
  { n: '30', eye: [0.05, 3.38, 3.25], look: [-0.15, 3.25, 3.75], fov: 46, note: 'the panel\'s top edge' },
  { n: '31', eye: [-0.42, 3.36, 3.0], look: AUTOPILOT, fov: 40, note: 'the autopilot toggles on the right console' },
  { n: '32', eye: [0.25, 3.32, 3.18], look: THROTTLES.at, fov: 44, note: 'the two throttles and the placard' },
  { n: '33', eye: [0.16, 3.25, 3.05], look: [-0.05, 3.12, 3.7], fov: 48, note: 'the stick and the compass' },
  { n: '34', eye: [-0.4, 3.36, 3.22], look: [RADIO[0], RADIO[1], RADIO[2] + 0.12], fov: 46, note: 'the right console and the radio' },
  { n: '38', eye: [0, 3.55, 4.4], look: [0, 3.35, 2.5], fov: 60, flare: true, note: 'the visibility switch worked, the hull gone; nobody modelled' },
];

// Seated in flight, the clock held at `p` of the flight out: the take-off roll, the city and its
// fireworks, the cloud, above it. In frame order of the flight.
const FLIGHT = [
  { n: '29', p: 0.05, eye: HELM.eye, look: [HELM.eye[0], 3.2, 14], fov: 55, note: 'the seat\'s view on the take-off roll' },
  { n: '24', p: 0.36, eye: [0, 3.5, 3.78], look: [0, 3.95, 2.3], fov: 78, note: 'from in front of the column, fireworks overhead' },
  { n: '35', p: 0.4, eye: [0.42, 3.8, 2.5], look: [1.3, 3.3, 5.5], fov: 52, note: 'over the left shoulder, the city and the fireworks' },
  { n: '36', p: 0.45, eye: [-0.45, 3.5, 3.2], look: [0.6, 3.6, 3.6], fov: 56, note: 'the canopy bow; nobody modelled' },
  { n: '37', p: 0.5, eye: [-0.5, 3.55, 3.6], look: [0.4, 3.3, 2.6], fov: 56, note: 'the city below, from the right; nobody modelled' },
  { n: '25', p: 0.82, eye: [0, 3.5, 3.78], look: [0, 3.95, 2.3], fov: 70, note: 'from in front of the column, above the cloud' },
  { n: '39', p: 0.86, eye: [HELM.eye[0], 3.85, 3.0], look: [-8, -1.5, 8], fov: 60, note: 'out through the canopy over the lit cloud' },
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
    if (p.only) camera.layers.set(31);                // a night frame: only what is on the ship's own layer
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

// Outside: the other ships hidden (unless `others`), and whatever of the hangar stands between the
// eye and the hull; or, for a night frame, everything but the hull itself, against its sky.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.ijHidden ?? []) o.visible = true;
  window.ijHidden = [];
  if (window.ijSky === undefined) window.ijSky = { background: scene.background, fog: scene.fog };
  scene.background = window.ijSky.background;
  scene.fog = window.ijSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  if (!v.others) {
    for (const s of sorties.list()) {
      const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
      if (made && made.visible) {
        made.visible = false;
        window.ijHidden.push(made);
      }
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.ijHidden.push(o);
    }
    // The hull and the hangar's lights on a layer of their own, so whatever of the hangar shows
    // itself again each frame (lamps, lanes) is still left out of the picture.
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          window.ijHidden.push(o);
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
    return window.ijHidden.length;
  }
  if (v.others) return window.ijHidden.length;
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -4.5; x <= 4.5; x += 1.5) for (let z = -7; z <= 9; z += 2) for (const y of [0.5, 1.5, 2.6, 3.6, 5.0]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.ijHidden.push(o);
        break;
      }
    }
  }
  return window.ijHidden.length;
}, view);

// The berthed hull as the frame shows it: broken up `gone` of the way (0 solid, 1 invisible), its
// gear folded (`gearUp`), its burners lit (`burn`), by the ship's own outline(), setGear() and
// engines(). `none` puts it back at rest.
const stage = (page, key, v, none = false) => page.evaluate(async ([key, v, out, none]) => {
  const hull = await import('/world/ships/invisiblejet/hull.js');
  const { setGear } = await import('/world/ships/index.js');
  const craft = window.herdrWorld.sorties.craft(key)?.craft;
  const parts = craft?.userData.parts;
  if (!parts) return 'FAILED: no parts';
  const t = 1000;
  const gone = none ? 0 : v.gone ?? 0;
  hull.outline(parts, {}, gone > 0 ? t - gone * out : null, t, null);
  setGear(craft, !none && v.gearUp ? 1 : 0);
  hull.engines(parts, !none && v.burn ? { seated: true, phase: 'orbit', flight: 1 } : {});
  return `gone ${parts.veil.uGone.value.toFixed(2)} burn ${parts.state.burn}`;
}, [key, v, VANISH.out, none]);

// The world's clock held still at `target` seconds into the flight effect (the voyage's 'jump'):
// every frame is handed the same time once there, so the flight, the fireworks and the cockpit's
// light stand still while the camera is pinned and the picture taken. The seconds counted mirror
// main.js's (each frame's step, at most 0.05 s).
const hold = (page) => page.evaluate(() => {
  if (window.ijFlight) return;
  const f = { acc: 0, last: null, seen: null, target: null, held: null };
  window.ijFlight = f;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((now) => {
    if (f.held === null && now !== f.seen) {
      const { mode } = window.herdrWorld.voyage.report();
      if (mode === 'jump' && f.last !== null) f.acc += Math.min(0.05, (now - f.last) / 1000);
      f.last = now;
      f.seen = now;
      if (f.target !== null && f.acc >= f.target) f.held = now;
    }
    cb(f.held ?? now);
  });
});
const holdAt = (page, seconds) => page.evaluate((s) => {
  window.ijFlight.target = s;
  window.ijFlight.held = null;
}, seconds);

// Everything hidden for the outside shots shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.ijHidden ?? []) o.visible = true;
  window.ijHidden = [];
  if (window.ijSky) {
    scene.background = window.ijSky.background;
    scene.fog = window.ijSky.fog;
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

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled
// over its top.
function pair(n, ours, { missing = null, note = null } = {}) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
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

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);

  // Outside, the canopy shut and the ladder not yet found.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    const hidden = await clear(page, { ...v, sky: view.sky ?? null, others: !!view.others });
    const staged = await stage(page, v.key, view);
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden, staged);
    keep(view, await snap(page, dir, view.n));
  }
  if (wanted(OUTSIDE).length) await stage(page, (await toWorld(page, OUTSIDE[0])).key, {}, true);
  await restore(page);

  // Aboard: up the ladder, through the canopy's open side, onto the seat pan, into the seat.
  const seated = wanted(SEATED);
  const flight = wanted(FLIGHT);
  if (seated.length || flight.length) {
    await pin(page, null);
    const boarded = await board(page, wait, SHIP);
    console.log('board', JSON.stringify(boarded));
    await route(page, UP.slice(0, 2), { label: 'foot', tol: 0.35 });
    await face(page, [LANDING.x1, SILL, MID], null);
    const open = await find(page);
    console.log('canopy', open.ajar);
    await route(page, UP.slice(2), { label: 'ladder', tol: 0.3 });
    await walkTo(page, LAND, { label: 'landing', tol: 0.15 });
    await walkTo(page, COCKPIT.anchors.seat.at, { label: 'in', tol: 0.12 });
    console.log('aboard', JSON.stringify(await rep(page)));
    await press('ij-seat');
    await until(page, (x) => !!x.sitting, 30000);
    await closePanel(page);
    // Sitting leaves the canopy open on the berth; the film's cockpit is seen with it shut.
    if ((await rep(page)).ajar > 0.5) {
      await press('ij-canopy');
      await until(page, (x) => x.ajar <= 0.01, 30000);
    }
    const r = await rep(page);
    console.log('seated', r.sitting, 'canopy', r.ajar);
    for (const view of seated) {
      if (view.flare) {
        await pin(page, null);
        await press('ij-visibility');
        await wait(VANISH.out * 1000 + 600);
      }
      await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
      await closePanel(page);
      await bare(page);
      await wait(1200);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
  }
  if (flight.length) {
    await hold(page);
    await holdAt(page, flight[0].p * OUT);
    await press('ij-throttle');
    for (const view of flight) {
      await holdAt(page, view.p * OUT);
      await page.waitForFunction(() => window.ijFlight.held !== null, null, { timeout: 150000 });
      console.log(view.n, 'held at', (await page.evaluate(() => window.ijFlight.acc)).toFixed(2), 's', (await rep(page)).phase);
      await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
      await closePanel(page);
      await bare(page);
      await wait(1200);
      keep(view, await snap(page, dir, view.n));
    }
    await pin(page, null);
    await holdAt(page, null);
    // In orbit the jet stays invisible: the nose ahead of the hoods must not be there.
    const up = await until(page, (x) => x.phase === 'orbit', 150000);
    console.log('orbit', up.phase);
    await wait(3000);
    await pin(page, { eye: HELM.eye, look: [HELM.eye[0], 3.0, 12], fov: 55 });
    await bare(page);
    await wait(1200);
    await snap(page, dir, 'orbit-ahead');
    await pin(page, null);
  }

  // The pairs, in frame order.
  made.sort((a, b) => a[0].localeCompare(b[0]));
  for (const [n, file, opts] of made) {
    const out = pair(n, file, opts);
    console.log(out ? `pair ${out}` : `pair ${n}: FAILED, no frame or no shot`);
  }
};
