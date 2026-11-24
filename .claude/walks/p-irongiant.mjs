// Matched shots of the Iron Giant as he is: for each frame of the reference board
// (refs/irongiant/board.md, frames of The Iron Giant, 1999), the camera put where it best matches
// that frame's view of our Giant, and a pair made of the frame (left) and our shot (right), the
// same height. Outside, the camera orbits the berthed Giant at the frame's angle, with the other
// ships and whatever of the hangar stands in the line of sight hidden; he is put in the pose the
// frame shows by his own pose() (hull.js), from the states the carry, the heap and the burn give him
// (kneeling with his hand on the deck, his hand at rest under the shoulder, eating, the S, his eyes
// narrowed, flying on his rockets), which changes nothing of his. A frame in the air hides the
// hangar against the frame's sky. The carry is shot aboard, from where the frame's camera stands:
// in his palm, on his shoulder, and from the seat. A pose he never takes (sitting, lying down, his
// hands at his head, the scrap disguise) is shot in the nearest he has, labelled missing.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-irongiant.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames.
//
// The ship's own code is untouched; the camera is held by wrapping the page's render, in this page
// only, and each shot is the size of its frame, 600 px high. The berth is this page's own when no
// bridge berths him (w-irongiant.mjs). Pairs go to PAIRS (default ../pairs beside this rig), the
// frames are read from REFS (default ../../refs/irongiant).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rep, until, route, board, closePanel } from './common.mjs';
import { docked } from './w-irongiant.mjs';

const SHIP = 'irongiant';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 600;                                                      // every shot's height; its width is its frame's
const P = await import(pathToFileURL(path.join(process.env.LANE, 'world/ships/irongiant/plan.js')).href);
const { PAD, TIP, RAISED, KNUCKLE_Z, SEAT } = P;

// Poses, as the states hull.js pose() takes.
const KNEEL = { kneel: 1, palm: { at: PAD, w: 1 } };                  // down on his knees, his right hand open on the deck
const HELD = { palm: { at: RAISED, w: 1 } };                        // standing, his right hand lifted open beside his head
const EAT = (p) => ({ eat: { n: 1, p }, eaten: 1 });                // the rail from the heap, p seconds in
const FLY = { fly: 1, burn: 1, space: 0.6 };                        // leaning into flight on his foot rockets

// Views in the hull's coordinates (+z his front, +x his left, the deck y = 0), or with `rel` as
// offsets from that joint of his (along the hull's axes). `pose` is his state; `watch` turns his
// head to the camera. `sky` hides the hangar and sets the background, for a frame in the air;
// `up` is the camera's up; `note` is added to our half's label, `missing` names what the frame
// shows that we do not have.
const OUTSIDE = [
  { n: '01', pose: KNEEL, eye: [0, 1.4, 17], look: [0, 6, 0], fov: 52, missing: 'sitting, soles to camera (ours: kneeling, his hand on the deck)' },
  { n: '02', pose: KNEEL, eye: [13, 2.2, 11], look: [0, 5.5, 1], fov: 48, missing: 'sitting, knees up (ours: kneeling, from his left)' },
  { n: '03', eye: [0.3, 12.6, 6.2], look: [0, 13.4, 0], fov: 40 },
  { n: '04', eye: [-1.2, 12.3, 6], look: [0, 13.4, 0], fov: 42, watch: 0.5 },
  { n: '05', pose: { narrow: 0.5 }, watch: 1, eye: [0.6, 3.0, 8.5], look: [0, 10.5, 0.5], fov: 66 },
  { n: '06', pose: KNEEL, eye: [-0.6, 2.0, 12.5], look: [0, 4.6, 0], fov: 56 },
  { n: '07', eye: [0, 12, 7], look: [0, 13.4, 0], fov: 45, missing: 'both hands at his head, on the ear rods (ours: hands at his sides)' },
  { n: '08', eye: [-6, 2, 28], look: [9, 7.6, 0], fov: 40 },
  { n: '09', pose: KNEEL, rel: 'head', eye: [3.4, -0.4, 3.2], look: [0, 0, 0], fov: 52, missing: 'his head lying on the ground (ours: kneeling, his head low)' },
  { n: '10', rel: 'head', eye: [-2.2, -2.4, 3.6], look: [0, 0.3, 0], fov: 50 },
  { n: '11', rel: 'head', eye: [0.5, -2.4, 3.6], look: [0, -0.3, 0], fov: 50, watch: 1 },
  { n: '12', pose: KNEEL, watch: 1, eye: [-1, 1.0, 13], look: [0.5, 5, 0], fov: 55 },
  { n: '13', pose: KNEEL, watch: 1, rel: 'head', eye: [0, 0.1, 4.0], look: [0, 0.1, 0], fov: 50 },
  { n: '14', pose: HELD, eye: [-6.5, 6.5, 6.5], look: [-3.85, 12.6, 1.45], fov: 52, note: 'his right hand lifted open beside his head, from below' },
  { n: '15', pose: HELD, eye: [-6, 9.5, 17], look: [-3.2, 12, 1], fov: 45, note: 'his right hand open at shoulder height' },
  { n: '19', eye: [0, 7.5, 11], look: [0, 12, 0], fov: 55, note: 'the owner rides his right shoulder; arms at his sides' },
  { n: '20', eye: [-15, 2.2, 10], look: [-4, 4.5, 0], fov: 50, missing: 'lying against the heap (ours: standing by it)' },
  { n: '21', pose: EAT(3.6), eye: [-5, 6, 17], look: [-1, 9.5, 0], fov: 50, note: 'chewing a piece from the heap' },
  { n: '22', pose: KNEEL, eye: [1.5, 2.8, -11], look: [0, 0.6, -4.5], fov: 52, note: 'kneeling, his soles up behind him: the tread pads (ours has no sitting pose)' },
  { n: '23', eye: [1.8, 1.7, 4.4], look: [1.14, 3.3, 0.2], fov: 62 },
  { n: '24', eye: [6, 1.6, 7.5], look: [1.14, 0.9, 0.4], fov: 52 },
  { n: '25', eye: [0, 4, 15], look: [0, 10, 0], fov: 55 },
  { n: '26', watch: 1, rel: 'head', eye: [0.9, -0.3, 2.6], look: [0, 0.3, 0], fov: 48 },
  { n: '28', eye: [0, 8, 14], look: [0, 11, 0], fov: 56, missing: 'the scrap disguise (ours: as he stands)' },
  { n: '30', pose: { chest: 2.2 }, eye: [2.5, 8.6, 14], look: [0, 11.4, 0], fov: 45, note: 'showing off the S' },
  { n: '31', pose: { eye: [-6, 0, 6] }, watch: 0.9, rel: 'head', eye: [-3.0, 2.6, 2.8], look: [0, 0, 0], fov: 52 },
  { n: '33', eye: [-2.0, 15.6, -2.6], look: [1.5, 6, 10], fov: 65 },
  { n: '34', eye: [3, 1.7, 26], look: [0, 8, 0], fov: 50, missing: 'walking, arms out, a boy on his forearm (ours: standing)' },
  { n: '90', pose: EAT(0.5), eye: [17, 4, 12], look: [7, 4.5, 0], fov: 55, note: 'heap from his left' },
  { n: '91', pose: EAT(0.5), eye: [4, 14, 14], look: [7, 4, 0], fov: 55, note: 'heap from above' },
  { n: '35', eye: [-26, 7.6, 1.0], look: [0, 7.6, 0], fov: 75, note: 'standing, his side: the right, clear of the heap on his left' },
  { n: '36', pose: { burn: 0.55 }, lift: 3.2, eye: [0, 3, 24], look: [0, 6.5, 0], fov: 52, note: 'his rockets lit just after he lifts off the berth' },
  { n: '37', pose: FLY, rel: 'head', eye: [9, -6, 2], look: [0, -1.5, 0], fov: 58, sky: '#B9AFCB', note: 'posed in flight as in his burn, the hangar hidden' },
  { n: '38', pose: FLY, rel: 'head', eye: [0.5, -7, 12], look: [0, -3.5, 0], fov: 58, sky: '#B9AFCB', note: 'posed in flight as in his burn, the hangar hidden' },
  { n: '39', pose: FLY, rel: 'waist', eye: [10, 7, 26], look: [0, 0, 0], fov: 34, sky: '#C4BBD2', note: 'posed in flight as in his burn, the hangar hidden' },
  { n: '40', pose: { ...KNEEL, narrow: 1 }, rel: 'head', eye: [3.2, -0.6, 3.0], look: [0, 0, 0], fov: 55, missing: 'lying crashed, his head on its side (ours: kneeling, shutters closed)' },
  { n: '41', pose: KNEEL, eye: [-4.4, 0.35, 9.0], look: [-2.9, 2.2, 5.0], fov: 70, note: 'his hand on the deck, from the deck' },
  { n: '44', pose: EAT(4.0), rel: 'head', eye: [-2.2, -0.6, 3.6], look: [-0.3, -0.6, 0], fov: 55, note: 'biting a piece from the heap' },
  { n: '45', pose: FLY, rel: 'head', eye: [1.8, -1.2, 7], look: [0, -1, 0], fov: 58, sky: '#5E5878', note: 'posed in flight as in his burn, the hangar hidden' },
];

// Aboard, in the room's coordinates (the hull's): in his palm on the deck, his fingers closed round
// the owner; on his shoulder; and from the seat.
const PALM = [
  { n: '16', eye: [-2.9, 2.5, 3.9], look: [-2.9, 0.4, 10], fov: 62, note: 'from his palm, on the deck' },
  { n: '18', eye: [-2.9, 1.9, 6.9], look: [-2.9, 1.0, 4.8], fov: 72, note: 'his palm on the deck, the fingers closed round the owner' },
  { n: '27', eye: [-3.3, 1.9, 6.2], look: [-0.6, 8.5, 1.8], fov: 62, note: 'from his hand, looking up at his face' },
  { n: '32', eye: [-4.2, 7.2, 9.5], look: [-2.2, 1.6, 3.6], fov: 58, note: 'over his hand on the deck' },
  { n: '43', eye: [-3.2, 1.6, 5.8], look: [-1, 9.0, 1.5], fov: 66, note: 'from his palm, looking up' },
];
const SHOULDER = [
  { n: '29', eye: [-3.5, 16.6, -2.6], look: [-0.4, 13.4, 0.9], fov: 56, note: 'his right shoulder, from above and behind' },
  { n: '42', eye: [0, 16.6, -1.9], look: [0, 6, 8], fov: 75, note: 'from above and behind his head' },
];
const SEATED = [
  { n: '17', eye: SEAT.eye, look: [2.5, 8.5, 10], fov: 75, note: 'from the seat on his right shoulder, looking down past his head' },
];

// Hold the camera at a view from now on, placed before every picture taken with it, and before
// the room's windows are drawn. Outside, the view is in the hull's coordinates and follows the
// hull (window.igCraft), and his pose is set each picture; aboard, the room's coordinates are the
// hull's and the room is drawn at the origin. `only` draws only what is on layer 31 (the hull and
// the lights), for a frame against its sky.
const pin = (page, view) => page.evaluate(async (v) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  w.igHull = w.igHull ?? (await import('/world/ships/irongiant/hull.js'));
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const V = camera.position.constructor;
  const place = () => {
    const p = w.pinned;
    if (!p) return;
    const craft = w.igCraft;
    const parts = craft.userData.parts;
    const aboard = voyage.report().cabin.where === 'room';
    if (!aboard && p.pose) w.igHull.pose(parts, p.state);
    // Lifted off the deck by `lift` metres (his rockets' take-off), his deck pool and spray left below.
    if (!aboard && parts.pivot) {
      parts.pivot.userData.y0 = parts.pivot.userData.y0 ?? parts.pivot.position.y;
      parts.pivot.position.y = parts.pivot.userData.y0 + (p.lift ?? 0);
    }
    // Against a sky, the pool of his rockets' light on the deck has no deck under it, and the
    // pieces on top of his heap (which pose shows or hides by what he has eaten) stay behind.
    if (p.only) for (const o of [...parts.pools, ...parts.pieces.heap]) o.visible = false;
    craft.updateMatrixWorld(true);
    const toWorld = (pt) => (aboard ? new V(...pt) : craft.localToWorld(new V(...pt)));
    let base = [0, 0, 0];
    if (p.rel) {
      const j = w.igHull.jointAt(parts, p.rel);
      j.updateWorldMatrix(true, false);
      base = craft.worldToLocal(j.getWorldPosition(new V())).toArray();
    }
    const add = (a) => [a[0] + base[0], a[1] + base[1], a[2] + base[2]];
    // Watching the camera from a view placed by his joint: the eye is known only once he is posed.
    if (!aboard && p.pose && p.state.watch && !p.state.eye) w.igHull.pose(parts, { ...p.state, eye: add(p.eye) });
    const at = toWorld(add(p.eye));
    const look = toWorld(add(p.look));
    camera.position.copy(at);
    camera.up.set(...(p.up ?? [0, 1, 0]));
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);
    camera.updateMatrixWorld(true);
  };
  const prerender = voyage.prerender;
  voyage.prerender = (r) => {
    place();
    return prerender(r);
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

// A view's pose (standing, when it names none) with the camera to watch, worked out in the page: his state, the eye he watches
// in the hull's coordinates and how much.
const posed = (view) => {
  const state = { t: 0, ...(view.pose ?? {}) };
  if (view.watch) {
    state.watch = view.watch;
    state.eye = state.eye ?? (view.rel ? null : view.eye);
  }
  return state;
};

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the
// Giant; or, for a frame in the air, everything but the Giant himself (his heap too), against its
// sky.
const clear = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const { sorties, scene } = w;
  for (const o of w.igHidden ?? []) o.visible = true;
  w.igHidden = [];
  if (w.igSky === undefined) w.igSky = { background: scene.background, fog: scene.fog };
  scene.background = w.igSky.background;
  scene.fog = w.igSky.fog;
  const craft = w.igCraft;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.id === 'irongiant' ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      w.igHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  const V = craft.position.constructor;
  if (v.sky) {
    for (const o of solid) {
      o.visible = false;
      w.igHidden.push(o);
    }
    craft.traverse((o) => o.layers.enable(31));
    // His scrap heap, which flies with him nowhere: its own group, by name, never his limbs.
    craft.traverse((o) => {
      if (o.name === 'ig-heap' && o.visible) {
        o.visible = false;
        w.igHidden.push(o);
      }
    });
    scene.traverse((o) => {
      if (o.isLight) o.layers.enable(31);
    });
    let tone = null;
    craft.traverse((o) => {
      if (!tone && o.material?.color) tone = o.material.color.clone();
    });
    scene.background = tone.set(v.sky);
    scene.fog = null;
    return w.igHidden.length;
  }
  // Lines of sight from the eye to points over the Giant: any hangar box they cross is hidden.
  const eye = craft.localToWorld(new V(...v.eye));
  const pts = [];
  for (let x = -6; x <= 6; x += 2) for (let z = -4; z <= 6; z += 2.5) for (const y of [1, 4, 8, 11, 14]) pts.push(craft.localToWorld(new V(x, y, z)));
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
        w.igHidden.push(o);
        break;
      }
    }
  }
  return w.igHidden.length;
}, view);

// Everything hidden for the outside shots shown again, the sky given back, and the Giant stood at
// rest as he is left on his berth.
const restore = (page) => page.evaluate(() => {
  const w = window.herdrWorld;
  for (const o of w.igHidden ?? []) o.visible = true;
  w.igHidden = [];
  if (w.igSky) {
    w.scene.background = w.igSky.background;
    w.scene.fog = w.igSky.fog;
  }
  w.igHull?.rest(w.igCraft.userData.parts);
});

// The board's frame file for a number.
const frames = path.join(REFS, 'frames');
const refOf = (n) => readdirSync(frames).find((f) => f.startsWith(`${n}-`)) ?? readdirSync(frames).find((f) => f.startsWith('22-'));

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

// The pair for frame n: the reference left, ours right, both 600 px high, each labelled.
function pair(n, ours, { missing, note }) {
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const label = (text) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', '20', '-splice', '0x40', '-annotate', '+0+9', text];
  const ref = refOf(n);
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', `x${H}`, ...label(`reference ${ref.replace(/\.jpg$/, '')}`), ')',
    '(', ours, '-resize', `x${H}`, ...label(ourText), ')',
    '-background', '#111111', '-gravity', 'north', '+append', '-quality', '88', out,
  ]);
  return out;
}

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));
const at = (x, z, y = 0) => [x, y, z];

export default async ({ page, wait, evalIn, press }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  const shipKey = await docked(page);
  console.log('berthed', shipKey);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  await evalIn((k) => {
    window.herdrWorld.igCraft = window.herdrWorld.sorties.craft(k).craft;
  }, shipKey);

  // Outside, on the berth, posed.
  for (const view of wanted(OUTSIDE)) {
    await fit(page, view.n);
    const hidden = await clear(page, { eye: view.rel ? [0, 8, 20] : view.eye, sky: view.sky ?? null, heap: [P.HEAP.at[0], P.HEAP.at[1], P.HEAP.r + 2.0, P.HEAP.high + 1.6] });
    await pin(page, { ...view, pose: true, state: posed(view) ?? { t: 0 }, only: !!view.sky });
    await wait(1200);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);
  await restore(page);

  // Aboard: up his fingers into the palm, his fingers close round the owner.
  const palm = wanted(PALM);
  const shoulder = wanted(SHOULDER);
  const seated = wanted(SEATED);
  if (palm.length || shoulder.length || seated.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    await closePanel(page);
    await route(page, [at(PAD[0], TIP.z + 1.0), at(PAD[0], TIP.z - 0.3), at(PAD[0], KNUCKLE_Z + 0.2), at(PAD[0], PAD[2])], { label: 'to the palm', tol: 0.25 });
    const inHand = await until(page, (r) => r.where === 'room' && !r.beaming, 15000);
    console.log('in his hand', inHand.where, inHand.zone);
    await wait(2500);
  }
  for (const view of palm) {
    await fit(page, view.n);
    await pin(page, view);
    await wait(1500);
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);

  // Up to his shoulder.
  if (shoulder.length || seated.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await press('ig-lift');
    const up = await until(page, (r) => r.zone === 'shoulder' && !r.going, 25000);
    console.log('on his shoulder', up.zone);
    await wait(3000);
  }
  for (const view of shoulder) {
    await fit(page, view.n);
    await pin(page, view);
    await wait(1500);
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);
  if (seated.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await press('ig-shoulder');
    const sat = await until(page, (r) => r.sitting === 'ig-shoulder', 8000);
    console.log('seated', sat.sitting);
    await closePanel(page);
    await wait(2500);
  }
  for (const view of seated) {
    await fit(page, view.n);
    await pin(page, view);
    await wait(1500);
    keep(view, await snap(page, dir, view.n));
  }
  await pin(page, null);
  console.log('final', JSON.stringify(await rep(page)));

  for (const [n, file, label] of made.sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n, file, label));
};
