// Checks on the one-way glass's mirror (mirror.js): the mirror image of a point, a pane's frame,
// the capture's five views (every direction on the hall's side lands inside its own view's
// place in the texture, at its depth), and the walk of a reflected ray through a capture's depth
// over a hall made of planes: exact for the pane the capture was taken for, close for a pane
// turned a few degrees from it, and not stopped by something thin it only passes behind.
//
//   node --test world/mirror.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const M = await import('./mirror.js');

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);
const atlas = M.atlasOf();

test('a point mirrored across a plane is as far behind it as it was in front, and mirrored back is itself', () => {
  const on = V(3, 2, -1);
  const n = V(0.3, 0, -1).normalize();
  for (const p of [V(0, 1.6, -10), V(5, 0, 3), V(-2, 7, -0.5)]) {
    const q = M.mirrorPoint(p, on, n);
    near(q.clone().sub(on).dot(n), -p.clone().sub(on).dot(n), 1e-9, 'its side of the plane');
    near(q.clone().add(p).multiplyScalar(0.5).sub(on).dot(n), 0, 1e-9, 'the middle between them');
    near(M.mirrorPoint(q, on, n).distanceTo(p), 0, 1e-9, 'mirrored twice');
  }
});

test('a pane\'s frame is square, right-handed and level', () => {
  for (const n of [V(0, 0, -1), V(0.6, 0, 0.8), V(-1, 0, 0.001)]) {
    const f = M.frameOf(n);
    near(f.right.dot(f.up), 0, 1e-9, 'right against up');
    near(f.right.dot(f.n), 0, 1e-9, 'right against n');
    near(f.right.clone().cross(f.up).dot(f.n), 1, 1e-9, 'right × up is n');
    near(f.right.y, 0, 1e-9, 'right is level');
  }
});

// A capture taken behind a pane at the origin facing -z, as the plaza's glass is taken.
const pane = { c: V(0, 2.8, 0), n: V(0, 0, -1) };
const frame = M.frameOf(pane.n);
const eye = V(1.2, 2.3, -9);
const from = M.mirrorPoint(eye, pane.c, pane.n);
const views = M.viewsOf(from, frame, atlas);

test('every direction on the hall\'s side of a capture lands inside its own view\'s place, at its depth along that view', () => {
  const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  for (let k = 0; k < 4000; k += 1) {
    const d = V(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
    if (d.dot(frame.n) <= 0.001) continue;
    const p = from.clone().addScaledVector(d, 0.5 + rand() * 300);
    const hit = M.lookUp(p, from, frame, views, atlas);
    assert.equal(hit.view, M.viewOf(d, frame));
    const [x, y, w, h] = views[hit.view].rect;
    const [u, v] = [hit.uv[0] * atlas.w, hit.uv[1] * atlas.h];
    assert.ok(u >= x - 1e-6 && u <= x + w + 1e-6 && v >= y - 1e-6 && v <= y + h + 1e-6, `a direction lands at (${u.toFixed(1)}, ${v.toFixed(1)}), outside its view's place`);
    const look = V(0, 0, -1).applyQuaternion(views[hit.view].turn);
    near(hit.depth, p.clone().sub(from).dot(look), 1e-6 * hit.depth + 1e-9, 'its depth');
  }
});

// A hall of planes on the plaza's side of the pane: the floor, a far wall, and a thin post out
// on the floor. What the capture's depth holds at a uv of a view: the nearest of them along
// that view's line through the uv, all behind the pane cut away as the capture cuts it.
const post = { x: [-6.15, -5.85], z: [-3.15, -2.85], y: [0, 5] };
function sceneHit(o, d, posts = true) {
  let best = Infinity;
  const keep = (t) => {
    const p = o.clone().addScaledVector(d, t);
    if (t > 1e-6 && p.clone().sub(pane.c).dot(pane.n) > 0 && t < best) best = t;
  };
  if (d.y < 0) keep(-o.y / d.y);
  if (d.z < 0) keep((-30 - o.z) / d.z);
  if (posts) {
    // The post as a box: the slab method.
    let t0 = -Infinity;
    let t1 = Infinity;
    for (const [axis, [lo, hi]] of [['x', post.x], ['y', post.y], ['z', post.z]]) {
      if (Math.abs(d[axis]) < 1e-12) { if (o[axis] < lo || o[axis] > hi) { t0 = Infinity; } continue; }
      const a = (lo - o[axis]) / d[axis];
      const b = (hi - o[axis]) / d[axis];
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    }
    if (t0 <= t1) keep(t0);
  }
  return best;
}
function depthAt(uv, i, posts = true) {
  const [x, y, w, h] = views[i].rect;
  const ndc = [((uv[0] * atlas.w - x) / w) * 2 - 1, ((uv[1] * atlas.h - y) / h) * 2 - 1];
  const inverse = views[i].viewProjection.clone().invert();
  const far = new THREE.Vector4(ndc[0], ndc[1], 1, 1).applyMatrix4(inverse);
  const d = V(far.x / far.w, far.y / far.w, far.z / far.w).sub(from).normalize();
  const t = sceneHit(from, d, posts);
  const look = V(0, 0, -1).applyQuaternion(views[i].turn);
  return Number.isFinite(t) ? Math.min(M.MIRROR.far, t * d.dot(look)) : M.MIRROR.far;
}
const reflect = (d, n) => d.clone().sub(n.clone().multiplyScalar(2 * d.dot(n)));

test('on the pane the capture was taken for, the walk finds just what the reflected ray meets', () => {
  let met = 0;
  for (let i = -4; i <= 4; i += 1) {
    for (let j = -5; j <= 5; j += 1) {
      const s = pane.c.clone().add(V(i * 0.6, j * 0.5, 0));
      const r = reflect(s.clone().sub(eye).normalize(), pane.n);
      const truth = sceneHit(s, r);
      const got = M.march(s, r, (uv, view) => depthAt(uv, view), from, frame, views, atlas);
      if (!Number.isFinite(truth)) {
        assert.equal(got.hit, false, 'a ray to the open sky met something');
        continue;
      }
      met += 1;
      assert.ok(got.hit, `a ray that meets the hall at ${truth.toFixed(2)} m met nothing`);
      near(got.t, truth, 0.01 * truth + 0.02, 'where it meets the hall');
      const want = M.lookUp(s.clone().addScaledVector(r, truth), from, frame, views, atlas).uv;
      near(got.uv[0] * atlas.w, want[0] * atlas.w, 1, 'the texel it reads, across');
      near(got.uv[1] * atlas.h, want[1] * atlas.h, 1, 'the texel it reads, up');
    }
  }
  assert.ok(met > 40, 'too few rays met the hall to tell');
});

test('on a pane turned 6 degrees from it, the walk finds what each ray meets to within a few per cent', () => {
  const turn = (6 * Math.PI) / 180;
  const n = V(Math.sin(turn), 0, -Math.cos(turn));
  const along = V(Math.cos(turn), 0, Math.sin(turn));
  const c = pane.c.clone().add(V(4.3, 0, 0.2));
  let met = 0;
  for (let i = -4; i <= 4; i += 1) {
    for (let j = -5; j <= 5; j += 1) {
      const s = c.clone().addScaledVector(along, i * 0.6).add(V(0, j * 0.5, 0));
      const r = reflect(s.clone().sub(eye).normalize(), n);
      const truth = sceneHit(s, r, false);
      if (!Number.isFinite(truth) || truth > 200) continue;
      met += 1;
      const got = M.march(s, r, (uv, view) => depthAt(uv, view, false), from, frame, views, atlas);
      assert.ok(got.hit, `a ray that meets the hall at ${truth.toFixed(2)} m met nothing`);
      near(got.t, truth, 0.03 * truth + 0.05, 'where it meets the hall');
    }
  }
  assert.ok(met > 40, 'too few rays met the hall to tell');
});

test('a ray that only passes behind something thin goes on to what it truly meets', () => {
  // A capture that holds, besides the hall, something thin 1 m from its point just where the two
  // steps of a ray (from a turned pane) before it meets the hall fall, metres behind it: the walk
  // must go on past it to the floor or the wall, as the ray truly does.
  const turn = (8 * Math.PI) / 180;
  const n = V(Math.sin(turn), 0, -Math.cos(turn));
  const along = V(Math.cos(turn), 0, Math.sin(turn));
  const c = pane.c.clone().add(V(4.3, 0, 0.2));
  let tried = 0;
  for (let i = -3; i <= 3; i += 1) {
    for (let j = -4; j <= 4; j += 1) {
      const s = c.clone().addScaledVector(along, i * 0.6).add(V(0, j * 0.5, 0));
      const r = reflect(s.clone().sub(eye).normalize(), n);
      const truth = sceneHit(s, r, false);
      if (!Number.isFinite(truth) || truth > 200) continue;
      const seen = (q) => M.lookUp(s.clone().addScaledVector(r, M.stepAt(q)), from, frame, views, atlas);
      const K = Array.from({ length: M.MIRROR.steps }, (_, q) => q).find((q) => M.stepAt(q) > truth);
      if (K === undefined || K < 3) continue;
      // Only rays clear of the thin thing for a quarter of a step before they meet the hall:
      // nearer than that, the thin thing hides from the capture where they meet it.
      if (truth - M.stepAt(K - 1) < (M.stepAt(K) - M.stepAt(K - 1)) / 4) continue;
      const hidden = [seen(K - 2), seen(K - 1)];
      if (hidden.some((h, q) => h.depth < 1 + M.thickness(M.stepAt(K - 2 + q)) + 0.5)) continue;
      tried += 1;
      const thin = (uv, view) => (hidden.some((h) => view === h.view && Math.hypot((uv[0] - h.uv[0]) * atlas.w, (uv[1] - h.uv[1]) * atlas.h) < 2) ? 1 : depthAt(uv, view, false));
      const got = M.march(s, r, thin, from, frame, views, atlas);
      assert.ok(got.hit, `a ray that meets the hall at ${truth.toFixed(2)} m met nothing`);
      near(got.t, truth, 0.03 * truth + 0.05, 'where a ray that passed behind the thin thing meets the hall');
    }
  }
  assert.ok(tried > 10, `only ${tried} rays to tell by`);
});

test('the pane faced is the one nearest the middle of the view, of those that face the eye within the cone', () => {
  const panes = [
    { c: [0, 2.8, 0], n: [0, 0, -1] },
    { c: [6, 2.8, 0.4], n: [-0.1, 0, -0.995] },
    { c: [0, 2.8, -20], n: [0, 0, -1] },               // behind the eye, its mirror side away from it
    { c: [-40, 2.8, 0], n: [0, 0, -1] },               // well out of the cone
  ];
  const at = [0, 2.3, -10];
  assert.equal(M.facedPane(at, V(0, 0, 1), panes), 0);
  assert.equal(M.facedPane(at, V(0.5, 0, 0.87).normalize(), panes), 1);
  assert.equal(M.facedPane(at, V(0, 0, -1), panes), null);
});
