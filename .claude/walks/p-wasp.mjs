// Matched shots of the Wasp as it is: for each frame of the reference board
// (refs/wasp/board.md, photographs of real craft of its kind), the camera put where it best
// matches that frame's view of our ship, and a pair made of the frame (left) and our shot (right),
// the same height. Outside, the camera orbits the berthed hull at the frame's angle, with the other
// ships and whatever of the hangar stands in the line of sight hidden; a frame taken in the air
// hides the hangar too, against the frame's sky. The way aboard is shot with the boarding scene
// held still at the moment the frame shows (the canopy up on its back hinge); the cockpit from
// where the frame's camera stands, seated and docked; take-off as it happens; the cabin frames, a
// room the Wasp does not have, from the nearest place, labelled missing.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-wasp.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only, and each shot is the size of its frame, 600 px high. The berth is this page's own
// (w-wasp.mjs). Pairs go to PAIRS (default ../pairs beside this rig), the frames are read from
// REFS (default ../../refs/wasp).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, key, closePanel } from './common.mjs';
import { docked } from './w-wasp.mjs';

const SHIP = 'wasp';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 600;                                                      // every shot's height; its width is its frame's
const UP = 5;                                                       // a moment of the boarding scene with the canopy fully up

// Views in the hull's coordinates (+z the nose, the deck y = 0). The ladder is on the -x flank,
// which the eye sees with the nose to the right (the frames' ladders are on the port flank, seen
// nose left). `sky` hides the hangar and sets the background, for a frame in the air; `up` is the
// camera's up where the frame is rolled; `note` is added to our half's label, `missing` names what
// the frame shows that the Wasp does not have.
const OUTSIDE = [
  { n: '01', eye: [-24, 2.2, -0.6], look: [0, 2.4, -0.6], fov: 28, note: 'true side, the -x flank' },
  { n: '02', eye: [13, 3.4, 10], look: [0, 2.3, -0.8], fov: 36, note: 'front three-quarter, the +x flank' },
  { n: '03', eye: [0, 1.6, 17], look: [0, 2.5, -0.5], fov: 42, note: 'head-on' },
  { n: '04', eye: [-4.5, 3.4, 8], look: [0, 2.7, 0.5], fov: 48, note: 'nose close, canopy shut' },
  { n: '05', eye: [11, 4, -11], look: [0, 2.4, -0.8], fov: 38, note: 'rear three-quarter, the +x flank' },
  { n: '06', eye: [-6, -14, 2], look: [0, 2.4, -0.6], fov: 42, up: [0.3, 1, 0], sky: '#A9C9EA', note: 'on its berth from below, the hangar hidden' },
  { n: '07', eye: [-9, 8, 7], look: [0, 2.4, 0], fov: 45, note: 'front, from above' },
  { n: '08', eye: [12, 2.2, 7], look: [0, 2.4, -0.6], fov: 38, note: 'front three-quarter, the +x flank' },
  { n: '09', eye: [8, 2.6, -13], look: [0, 2.6, -1.5], fov: 38, note: 'rear three-quarter: engine pods and fin' },
  { n: '10', eye: [-13, 2.0, 5], look: [0, 2.4, -0.6], fov: 36, note: 'side three-quarter, the -x flank' },
  { n: '11', eye: [-9, 2.6, 7], look: [0, 2.4, -0.6], fov: 50, note: 'side three-quarter in the hangar' },
  { n: '12', eye: [2, 30, 0], look: [0, 2.4, -0.6], fov: 25, up: [-1, 0, 0], sky: '#9DB8DE', note: 'plan from above, the hangar hidden' },
  { n: '13', eye: [-25, 40, 20], look: [0, 2.4, 0], fov: 50, note: 'from high above on its berth' },
  { n: '14', eye: [-10, 1.2, 8], look: [0, 2.2, -0.6], fov: 45, note: 'landed stance: three short legs' },
  { n: '22', eye: [-2.8, 1.5, 2.4], look: [-0.6, 2.9, 0.3], fov: 55, note: 'the ladder from below, canopy shut' },
  { n: '23', eye: [-2.3, 2.9, 1.9], look: [0, 2.6, 0.2], fov: 55, missing: 'rescue arrow, ejection-seat triangle, crew names (ours: the plain flank under the canopy)' },
];

// The way aboard, the boarding scene held at `hold` seconds (the canopy up from 3.2 s to 9.3 s; the
// seat plan on the roof shown until 7.4 s).
const HELD = [
  { n: '15', hold: UP, eye: [-3.6, 2.6, 2.4], look: [-0.2, 3.1, 0.2], fov: 55, note: 'canopy up, the ladder on the -x flank' },
  { n: '16', hold: UP, eye: [-5, 2.2, 2.2], look: [-0.3, 2.9, 0.2], fov: 50, note: 'the ladder at the sill, canopy up' },
  { n: '17', hold: UP, eye: [-2.6, 3.3, 1.6], look: [0, 3.0, 0.3], fov: 55, note: 'canopy raised, the flank below it' },
  { n: '18', hold: UP, eye: [-9, 2.2, 9], look: [0, 2.8, 0], fov: 40, note: 'canopy up, the ladder at the side' },
  { n: '19', hold: UP, eye: [-6, 2.0, 6], look: [-0.3, 2.8, 0.5], fov: 48, note: 'canopy up, nose and ladder' },
  { n: '20', hold: UP, eye: [-1.2, 2.0, 5.2], look: [0, 3.0, 0.8], fov: 55, missing: 'a glazed nose bay (ours: the solid nose under the open canopy)' },
  { n: '21', hold: UP, eye: [-3.0, 1.6, 2.5], look: [-0.72, 1.7, 0.7], fov: 55, note: 'three rungs on the flank, no leg ladder' },
  { n: '29', hold: UP, eye: [-5.5, 2.4, 5.5], look: [0, 2.9, -0.5], fov: 45, note: 'canopy up, ladder on the sill' },
  { n: '31', hold: UP, eye: [-3.5, 4.2, -1.5], look: [0, 2.5, 0.3], fov: 50, missing: 'a seat to see from outside (ours: the hull roof stays shut, the seat only painted on it)' },
  { n: '32', hold: UP, eye: [-2.2, 3.4, 1.4], look: [0.2, 3.0, -0.1], fov: 60, note: 'the canopy frame and hinge behind the seat' },
  { n: '33', hold: UP, eye: [-1.4, 3.3, 0.9], look: [0.2, 2.3, 0.9], fov: 60, missing: 'a cockpit seen through the opening (ours: over the sill, a painting of the seat on the shut roof)' },
  { n: '41', hold: UP, eye: [-4.2, 2.8, 2.0], look: [-0.2, 3.0, 0.4], fov: 55, note: 'canopy up, the ladder at the sill' },
  { n: '42', hold: UP, eye: [0, 3.6, 4.6], look: [0, 2.8, 0.3], fov: 50, note: 'head-on, the canopy up behind; the tub painted on the shut roof' },
  { n: '43', hold: UP, eye: [-1.4, 4.0, 0.6], look: [0, 2.6, 0.9], fov: 60, missing: 'seat, harness and side consoles from above (ours: the painted seat plan on the shut roof)' },
];

// Seated and docked, the canopy shut, the hangar ahead. Heights from the seated eye at 2.03
// (plan.HELM), 0.69 under the old pod's.
const SEATED = [
  { n: '24', eye: [0, 2.03, 0.30], look: [0, 1.61, 1.7], fov: 62, note: 'the panel from behind the seat' },
  { n: '25', eye: [0.1, 2.32, -0.30], look: [0, 1.81, 3], fov: 95, note: 'from behind the pilot, docked' },
  { n: '26', eye: [-0.1, 2.06, 0.35], look: [0.35, 1.51, 1.1], fov: 65, note: 'the console at the pilot\'s left' },
  { n: '27', eye: [0.1, 2.06, 0.35], look: [-0.35, 1.51, 1.1], fov: 65, note: 'the console at the pilot\'s right' },
  { n: '28', eye: [0, 2.01, 0.45], look: [0, 1.46, 1.3], fov: 62, note: 'panel and stick from above' },
  { n: '30', eye: [0, 1.90, 0.45], look: [0, 1.51, 3], fov: 70, note: 'the panel from the seat' },
  { n: '34', eye: [0, 1.90, 0.45], look: [0.6, 1.71, 2.5], fov: 65, missing: 'a cabin of switch blocks and windows (ours: the panel from the seat, looking left)' },
  { n: '35', eye: [0, 2.06, -0.1], look: [0, 1.71, 2], fov: 75, missing: 'a cabin to stand in (ours: from behind the seat, looking forward)' },
  { n: '36', eye: [0, 1.73, 1.35], look: [0, 1.81, -0.5], fov: 70, missing: 'stowage and hose ports on a back wall (ours: from the panel, looking aft at the seat)' },
];

// Take-off, shot as the ship goes through each state of its flight out (sorties.js): winding up
// on the berth, lifting, outbound. The camera rides with the hull (`eye` in its coordinates).
const LAUNCH = [
  { n: '38', state: 'winding', eye: [-10, 2.2, -9], look: [0, 2.6, -4], fov: 45, note: 'winding up on its berth, the burn' },
  { n: '40', state: 'winding', eye: [7, 2.6, -5.5], look: [3.9, 2.4, -4.0], fov: 50, note: 'the +x pod\'s nozzle, winding up' },
  { n: '39', state: 'lifting', eye: [-18, 2.0, 0], look: [0, 2.6, -0.6], fov: 35, note: 'lifting off, gear folding' },
  { n: '37', state: 'outbound', eye: [-25, 8, -20], look: [0, 2.4, 0], fov: 35, note: 'outbound from the hangar' },
];

// Hold the camera at a view from now on, placed before every picture taken with it. A view in the
// hull's coordinates follows the hull (window.pCraft) wherever it goes. `only` draws only what is
// on layer 31 (the hull and the lights), for a frame against its sky.
const pin = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { camera, renderer } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const V = camera.position.constructor;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const craft = w.pCraft;
    if (!craft) return;
    craft.updateWorldMatrix(true, false);
    const at = craft.localToWorld(new V(...p.eye));
    const look = craft.localToWorld(new V(...p.look));
    const up = new V(...(p.up ?? [0, 1, 0])).transformDirection(craft.matrixWorld);
    camera.position.copy(at);
    camera.up.copy(up);
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);
    camera.updateMatrixWorld(true);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place();
    const done = render(scene, cam);
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab && w.pinned) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, view);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, for a frame in the air, everything but the hull itself (its ground equipment too), against
// its sky.
const clear = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { sorties, scene } = w;
  for (const o of w.pHidden ?? []) o.visible = true;
  w.pHidden = [];
  if (w.pSky === undefined) w.pSky = { background: scene.background, fog: scene.fog };
  scene.background = w.pSky.background;
  scene.fog = w.pSky.fog;
  const craft = w.pCraft;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.id === v.ship ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      w.pHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      w.pHidden.push(o);
    }
    const mark = (o) => {
      if (o.userData?.ground) {
        if (o.visible) {
          o.visible = false;
          w.pHidden.push(o);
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
    let tone = null;
    craft.traverse((o) => {
      if (!tone && o.material?.color) tone = o.material.color.clone();
    });
    scene.background = tone.set(v.sky);
    scene.fog = null;
    return w.pHidden.length;
  }
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = craft.localToWorld(new V(...v.eye));
  const pts = [];
  for (let x = -5; x <= 5; x += 1.25) for (let z = -5.5; z <= 4; z += 1.5) for (const y of [0.5, 2.4, 3.4, 4.2]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && eye.y > 0.2) continue;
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
        w.pHidden.push(o);
        break;
      }
    }
  }
  return w.pHidden.length;
}, { ...view, ship: SHIP });

// Everything hidden for the outside shots shown again, the sky given back.
const restore = (page) => page.evaluate(() => {
  const w = window.herdrWorld;
  for (const o of w.pHidden ?? []) o.visible = true;
  w.pHidden = [];
  if (w.pSky) {
    w.scene.background = w.pSky.background;
    w.scene.fog = w.pSky.fog;
  }
});

// The board's frame file for a number.
const frames = path.join(REFS, 'frames');
const refOf = (n) => readdirSync(frames).find((f) => f.startsWith(`${n}-`));

// The page sized to the frame's shape, 600 px high.
async function fit(page, n) {
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, refOf(n))], { encoding: 'utf8' }).trim().split(' ').map(Number);
  await page.setViewportSize({ width: Math.round((H * w) / h), height: H });
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn; <dir>/<n>.png.
async function snap(page, dir, n) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 30000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 30 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

// A font magick can find, for the labels.
function font() {
  for (const f of ['/System/Library/Fonts/Supplemental/Arial.ttf', '/Library/Fonts/Arial.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']) if (existsSync(f)) return f;
  return null;
}

// The pair for frame n: the reference left, ours right, both 600 px high, each under a label strip
// as wide as its half that wraps a long label onto up to three lines rather than clip it.
export function pair(n, ours, { missing, note }) {
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const ref = refOf(n);
  const [fw, fh] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  const wide = Math.round((H * fw) / fh);
  const half = (file, text) => ['(', '-size', `${wide}x66`, '-background', '#111111', '-fill', '#F2F2F2', ...(face ? ['-font', face] : []), '-pointsize', '19', '-gravity', 'center', `caption:${text}`, '(', '+size', file, '-resize', `${wide}x${H}!`, ')', '-append', ')'];
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    ...half(path.join(frames, ref), `reference ${ref.replace(/\.jpg$/, '')}`),
    ...half(ours, ourText),
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// Every pair made again from the shots already in `dir`, labels and all, with no browser:
//   node -e "import('./p-wasp.mjs').then((p) => p.rebuild('../ours'))"
export function rebuild(dir) {
  for (const view of [...OUTSIDE, ...HELD, ...SEATED, ...LAUNCH].sort((a, b) => a.n.localeCompare(b.n))) {
    const file = path.resolve(dir, `${view.n}.png`);
    if (existsSync(file)) console.log('pair', pair(view.n, file, { missing: view.missing ?? null, note: view.note ?? null }));
  }
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, evalIn }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  const shipKey = await docked(page);
  console.log('berthed', shipKey);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  await evalIn((k) => {
    window.herdrWorld.pCraft = window.herdrWorld.sorties.craft(k).craft;
  }, shipKey);

  // Outside, on the berth.
  for (const view of wanted(OUTSIDE)) {
    await fit(page, view.n);
    const hidden = await clear(page, { eye: view.eye, sky: view.sky ?? null });
    await pin(page, { ...view, only: !!view.sky });
    await wait(1200);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);
  await restore(page);

  // The way aboard, the scene held still.
  const held = wanted(HELD);
  const seated = wanted(SEATED);
  const launch = wanted(LAUNCH);
  if (held.length || seated.length || launch.length) {
    console.log('board', await evalIn((k) => window.herdrWorld.voyage.board(k), shipKey));
    await wait(600);
  }
  for (const view of held) {
    await evalIn((t) => window.herdrWorld.voyage.hold(t), view.hold);
    await fit(page, view.n);
    const hidden = await clear(page, { eye: view.eye, sky: null });
    await pin(page, view);
    await wait(1500);
    console.log(view.n, 'held at', view.hold, 'hid', hidden, JSON.stringify((await rep(page)).mode));
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);
  await restore(page);

  // Seated, docked.
  if (seated.length || launch.length) {
    await key(page, 'Space');
    const sat = await until(page, (r) => r.mode === 'seated', 30000);
    console.log('seated', sat.mode, sat.where);
    await wait(1500);
    await closePanel(page);
    await wait(500);
  }
  for (const view of seated) {
    await fit(page, view.n);
    await pin(page, view);
    await wait(1200);
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);

  // Take-off, then orbit and home.
  if (launch.length) {
    await closePanel(page);
    await key(page, 'KeyT');
    const shot = new Set();
    const t0 = Date.now();
    while (shot.size < launch.length && Date.now() - t0 < 60000) {
      const state = await evalIn((k) => window.herdrWorld.sorties.track(k)?.state ?? null, shipKey);
      const due = launch.filter((v) => !shot.has(v.n) && (v.state === state || (state === 'outbound' && v.state !== 'outbound') || ['charging', 'jumping'].includes(state)));
      for (const view of due) {
        await fit(page, view.n);
        await clear(page, { eye: view.eye, sky: null });
        await pin(page, view);
        await wait(250);
        console.log(view.n, 'at', state);
        keep(view, await snap(page, dir, view.n));
        shot.add(view.n);
      }
      await wait(60);
    }
    await pin(page, null);
    await restore(page);
    const up = await until(page, (r) => r.vmode === 'orbit', 150000);
    console.log('orbit', up.vmode);
    await key(page, 'KeyB');
    const home = await until(page, (r) => r.vmode === 'base', 120000);
    console.log('home', home.vmode);
  }

  // The pairs.
  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
