// Matched shots of the Razor Crest as it is: for each frame of the reference board, the camera put
// where it best matches that frame's view of our ship, and a pair made of the frame (left) and our
// shot (right), the same height. Outside, the camera orbits the berthed hull at the frame's angle,
// with whatever of the hangar stands in the line of sight hidden, and for a frame taken in flight
// the hangar hidden altogether against the frame's sky. Inside, the owner boards, stands in the
// room the frame was taken in, and the camera is held where the frame's camera stands, looking
// where it looks; the jump and the nav screen are shot from the helm as the ship jumps.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-razorcrest.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only. The berth is this page's own (w-razorcrest.mjs). Pairs go to PAIRS (default ../pairs beside
// this rig), the frames are read from REFS (default ../../refs/razorcrest).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, walkTo, until, board, closePanel } from './common.mjs';
import { docked } from './w-razorcrest.mjs';

const SHIP = 'razorcrest';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const { COCKPIT, LADDER, THRESHOLD, HATCH } = await import(path.join(process.env.LANE, 'world/ships/razorcrest/plan.js'));
const SILL = THRESHOLD.ship[2];
const C = COCKPIT.floor;                                            // the cockpit's floor, in the room
const CAB = LADDER.head;                                            // where the feet are put to shoot the cockpit
const W = 1440;                                                     // the shots' size: the frames' 2.4 to 1
const H = 600;

// Outside, in the hull's coordinates (+z the nose, +x port, the deck y = 0). `sky` hides the hangar
// and sets the background, for a frame taken in flight; `up` is the camera's up for a view straight
// down or up; `flight` folds the gear and burns the engines as under way; `hatch` lowers the side
// hatch's door and its leaf.
const OUTSIDE = [
  { n: '01', eye: [21, 1.3, 12], look: [0, 3.6, -1], fov: 30, hatch: true },
  { n: '02', eye: [10, 1.9, 21], look: [0, 4.0, 3], fov: 34 },
  { n: '03', eye: [0, 2.0, 25], look: [0, 4.2, 0], fov: 33 },
  { n: '04', eye: [8, 7.5, 20], look: [0, 3.6, 2], fov: 34 },
  { n: '05', eye: [-30, 4.6, 1], look: [0, 4.0, 1], fov: 27, sky: '#050608', flight: true },
  { n: '06', eye: [18, 0.6, -2], look: [0, 4.2, 1.5], fov: 42, sky: '#8FA8C4', hatch: true },
  { n: '07', eye: [0, 32, 0.5], look: [0, 0, 0.5], fov: 34, up: [-1, 0, 0], sky: '#C9D2DC' },
  { n: '08', eye: [15, 2.0, -20], look: [0, 3.2, -1], fov: 34, hatch: true },
  { n: '09', eye: [26, 0.4, 2], look: [0, 4.6, 0], fov: 30, sky: '#7E868C' },
  { n: '10', eye: [-14, 13, 17], look: [0, 3.2, 0], fov: 40, sky: '#9AA6B2' },
  { n: '11', eye: [17, 2.6, 8], look: [0, 4.2, -1], fov: 40, sky: '#050608', flight: true },
  { n: '12', eye: [16, 1.7, 3], look: [0, 2.6, 1.4], fov: 30, hatch: true },
  { n: '13', eye: [12, 0.25, 7], look: [0, 6.5, -2], fov: 48, sky: '#8DB0D0' },
  { n: '19', eye: [4, 0.35, 8], look: [0, 2.3, -1], fov: 55, sky: '#7E868C' },
  { n: '20', eye: [14, -12, 9], look: [0, 3, 0], fov: 40, up: [0, 0, 1], sky: '#A7AAAE', flight: true },
  { n: '21', eye: [-32, 14, -42], look: [0, 3.5, 0], fov: 24, sky: '#050608', flight: true },
  { n: '22', eye: [-5, 7, -46], look: [0, 3.8, 0], fov: 20, sky: '#050608', flight: true },
  { n: '23', eye: [8.2, 0.3, -12.5], look: [6.4, 4.5, -9.5], fov: 60, sky: '#7FA6CC', flight: true },
  { n: '24', eye: [4.6, 5.4, 12.2], look: [0.6, 5.2, 8.9], fov: 40 },
  { n: '31', eye: [0, -26, 0.5], look: [0, 3, 0.5], fov: 28, up: [-1, 0, 0], sky: '#B9C3CC' },
];

// Outside with the stern ramp down, shot from the porch once the owner has walked up to it and it
// has come down; the same coordinates.
const RAMP = [
  { n: '14', eye: [-5, 1.7, -24], look: [-0.5, 3.2, -9], fov: 30 },
  { n: '15', eye: [0, 1.7, -18.5], look: [0, 2.7, -10.6], fov: 30 },
  { n: '16', eye: [0, 1.0, -13.9], look: [0, 3.0, -10.6], fov: 55 },
  { n: '17', eye: [12, 1.5, -18], look: [0, 2.6, -6], fov: 40 },
  { n: '18', eye: [-1.8, 1.7, -16], look: [0, 1.8, -10.6], fov: 45 },
];

// Inside, in the room's coordinates (the hold's deck y = 0, the cockpit's floor C). `stand` is where
// the feet are put, so the room's zones are drawn as from there; `act` works a control first, and
// `ramp` lowers the stern ramp from its control first if it is up.
const INSIDE = [
  { n: '25', stand: CAB, eye: [0.15, 3.75, 10.0], look: [0, 3.5, 7.2], fov: 62 },
  { n: '26', stand: CAB, eye: [0.5, 3.75, 8.3], look: [0, 3.5, 16], fov: 58 },
  { n: '27', stand: CAB, eye: [0.35, 3.7, 7.3], look: [-0.1, 3.5, 9.3], fov: 58 },
  { n: '28', stand: CAB, eye: [0.1, 3.5, 10.1], look: [-0.4, 3.2, 8.0], fov: 55 },
  { n: '29', stand: CAB, part: 'razorcrest-hyperdrive', from: [0.45, 0.35, -0.75], fov: 34 },
  { n: '30', stand: CAB, part: 'razorcrest-nav', from: [0.55, 0.4, -0.7], fov: 34 },
  { n: '32', stand: CAB, part: 'razorcrest-knob', from: [0.45, 0.2, -0.55], fov: 40 },
  { n: '35', stand: [0, 0, -4.5], eye: [0, 1.6, -4.6], look: [0, 1.45, 4], fov: 55 },
  { n: '36', stand: [0, 0, -8], eye: [0.4, 1.9, -9.6], look: [-0.2, 1.2, 3], fov: 50 },
  { n: '37', stand: [0, 0, -4.5], eye: [0, 1.8, -2.5], look: [0, 1.4, -11], fov: 55, ramp: true },
  { n: '38', stand: [-0.6, 0, -3.15], eye: [0.1, 1.55, -3.15], look: [-1.5, 1.2, -3.15], fov: 50, act: 'hold-locker', settle: 1800 },
  { n: '39', stand: [0, 0, -8.9], eye: [-0.3, 1.75, -8.9], look: [0.1, 0.2, -4.4], fov: 55 },
  { n: '40', stand: [0.6, 0, -3.15], eye: [-0.1, 1.55, -3.15], look: [1.5, 1.25, -3.15], fov: 50, act: 'hold-carbonite', settle: 2200 },
  { n: '41', stand: [0.3, 0, -6.15], eye: [0.25, 1.45, -6.15], look: [1.42, 1.3, -6.15], fov: 45 },
  { n: '42', stand: [-0.3, 0, 6.0], eye: [-0.45, 1.6, 6.0], look: [0.35, 1.6, 7.6], fov: 50 },
  { n: '43', stand: CAB, eye: [0.95, 1.98, 9.0], look: [0.55, 1.75, 10.3], fov: 70, act: 'cockpit-crawl', settle: 1800 },
  { n: '44', stand: [0, 0, -7], eye: [0.3, 1.75, -7.2], look: [0, 1.5, 4], fov: 45 },
  { n: '45', stand: [-0.5, 0, 3.7], eye: [-0.6, 1.45, 3.6], look: [-1.5, 1.0, 2.5], fov: 55 },
];

// The jump, from the helm.
const JUMP = [
  { n: '33', eye: [0.05, 3.5, 8.75], look: [0, 3.55, 29], fov: 62 },
  { n: '34', part: 'razorcrest-nav', from: [0.4, 0.35, -0.6], fov: 40 },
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
// or for a frame in flight everything but the hull, against its sky.
const clear = (page, view) => page.evaluate((v) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.rcHidden ?? []) o.visible = true;
  window.rcHidden = [];
  if (window.rcSky === undefined) window.rcSky = { background: scene.background, fog: scene.fog };
  scene.background = window.rcSky.background;
  scene.fog = window.rcSky.fog;
  const craft = sorties.craft(v.key)?.craft;
  if (!craft) return 0;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === v.key ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.rcHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      window.rcHidden.push(o);
    }
    const tone = craft.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(v.sky);
    scene.fog = null;
    return window.rcHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...v.eye);
  const pts = [];
  for (let x = -7; x <= 7; x += 1.75) for (let z = -11; z <= 13; z += 2) for (const y of [0.6, 2.5, 4.5, 6.5]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        window.rcHidden.push(o);
        break;
      }
    }
  }
  return window.rcHidden.length;
}, view);

// The hull's pose for a view: the gear folded and the engines burning as under way (`flight`),
// or standing on the berth idling; the side hatch's door and leaf down (`hatch`) or shut. The same
// numbers hull.js uses for its burn and its hatch.
const DROP = Math.PI / 2 + Math.asin(HATCH.y / HATCH.ramp);
const LEAF = HATCH.ramp - HATCH.high;
const pose = (page, key, view) => page.evaluate(([k, flight, hatch, drop, leafOut]) => {
  const parts = window.herdrWorld.sorties.craft(k)?.craft?.userData?.parts;
  if (!parts) return false;
  // The world sets the gear's visibility every frame while the ship is berthed, so in this page
  // only a leg's visibility reads the pose's flag: folded away under way, shown on the ground.
  window.rcFolded = flight;
  for (const made of parts.legs ?? []) {
    if (!made.userData.rcFold) {
      Object.defineProperty(made, 'visible', { get: () => !window.rcFolded, set: () => {}, configurable: true });
      made.userData.rcFold = true;
    }
  }
  const heat = flight ? 1 : 0.1;
  for (const made of parts.glows ?? []) made.material.opacity = made.userData.rest * heat * heat;
  if (parts.exhaust) {
    parts.exhaust.core.opacity = heat;
    parts.exhaust.ring.color.set('#FFB878').multiplyScalar(0.06 + 0.94 * heat ** 1.5);
    parts.exhaust.rim.opacity = flight ? 0.6 : 0;
  }
  if (parts.hatch) {
    parts.hatch.rotation.z = hatch ? -drop : 0;
    if (parts.hatch.userData.leaf) parts.hatch.userData.leaf.position.y = hatch ? leafOut : 0;
  }
  return true;
}, [key, !!view.flight, !!view.hatch, DROP, LEAF]);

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

// The pair for frame `n`: the frame (its letterbox cropped) and our shot, both 600 px high, side
// by side, each labelled over its top.
function pair(n, ours, missing) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const label = (text) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '22', '-splice', '0x40', '-annotate', '+0+8', text];
  const size = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).split(' ').map(Number);
  const crop = size[1] / size[0] > 0.5 ? ['-gravity', 'center', '-crop', `${size[0]}x${Math.round(size[0] / 2.38)}+0+0`, '+repage'] : [];
  const name = ref.replace(/\.jpg$/, '');
  execFileSync('magick', [
    '(', path.join(frames, ref), ...crop, '-resize', 'x600', ...label(`reference ${name}`), ')',
    '(', ours, '-resize', 'x600', ...label(missing ? `ours ${n}: MISSING ${missing}` : `ours ${n}`), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// How the page is drawing: frames counted over a second, and the slowest, or null if none came.
const ticking = (page) => page.evaluate(() => new Promise((done) => {
  let n = 0;
  let worst = 0;
  let last = performance.now();
  const start = last;
  const tick = (now) => {
    n += 1;
    worst = Math.max(worst, now - last);
    last = now;
    if (now - start < 1000) requestAnimationFrame(tick);
    else done({ n, worst: Math.round(worst) });
  };
  requestAnimationFrame(tick);
  setTimeout(() => done(n ? { n, worst: Math.round(worst), stalled: true } : null), 4000);
}));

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

export default async ({ page, wait, press, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await page.setViewportSize({ width: W, height: H });
  await wait(1500);
  const outside = async (views) => {
    for (const view of views) {
      const v = await toWorld(page, view);
      const hidden = await clear(page, { ...v, sky: view.sky ?? null });
      console.log(view.n, 'posed', await pose(page, v.key, view));
      await pin(page, v);
      await bare(page);
      await wait(1400);
      console.log(view.n, 'hid', hidden);
      made.push([view.n, await snap(page, dir, view.n), view.missing ?? null]);
    }
    if (views.length) await pose(page, (await toWorld(page, views[0])).key, {});
    await evalIn(() => {
      const { scene } = window.herdrWorld;
      for (const o of window.rcHidden ?? []) o.visible = true;
      window.rcHidden = [];
      if (window.rcSky) {
        scene.background = window.rcSky.background;
        scene.fog = window.rcSky.fog;
      }
      window.herdrWorld.pinned = null;
    });
  };

  // Outside, the ramp shut.
  await outside(wanted(OUTSIDE));

  // On the porch, the ramp down.
  const boarded = await board(page, wait, SHIP);
  console.log('board', JSON.stringify(boarded));
  const down = await until(page, (r) => r.ajar >= 0.99, 8000);
  console.log('ramp', down.ajar);
  await outside(wanted(RAMP));

  // Inside.
  await walkTo(page, [0, 0, SILL - 0.3], { label: 'up', where: 'room' });
  for (const view of wanted(INSIDE)) {
    await pin(page, null);
    const went = await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [view.stand]);
    await wait(600);
    if (view.ramp && (await rep(page)).ajar < 0.5) {
      await press('ramp-control');
      await until(page, (r) => r.ajar >= 0.99, 8000);
    }
    if (view.act) {
      await press(view.act);
      await wait(view.settle ?? 1200);
    }
    const v = view.part ? await fromPart(page, view) : { eye: view.eye, look: view.look, fov: view.fov };
    await pin(page, v);
    await closePanel(page);
    await bare(page);
    await wait(1200);
    console.log(view.n, 'stood', went, JSON.stringify((await rep(page)).zone), 'frames', JSON.stringify(await ticking(page)));
    made.push([view.n, await snap(page, dir, view.n), view.missing ?? null]);
    if (view.act === 'hold-locker') await press(view.act);
  }

  // The jump, from the helm.
  const jump = wanted(JUMP);
  if (jump.length) {
    await pin(page, null);
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [CAB]);
    await wait(600);
    await press('cockpit-helm');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    await press('cockpit-hyperdrive');
    await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
    for (const view of jump) {
      await pin(page, view.part ? await fromPart(page, view) : view);
      await bare(page);
      await wait(view === jump[0] ? 3200 : 700);
      made.push([view.n, await snap(page, dir, view.n), view.missing ?? null]);
    }
    await pin(page, null);
    const orbit = await until(page, (r) => r.phase === 'orbit', 120000);
    console.log('orbit', orbit.phase);
    await press('cockpit-home');
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }

  // The pairs.
  for (const [n, file, missing] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, missing));
};
