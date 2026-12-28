// Checks on the one-way glass's mirror (mirror.js): the mirror image of a point and the glass's
// frame; a probe's camera and its look-up agreeing (a point of the hall inside a probe's field
// lands inside its place in the texture, at its depth along the probe's look, and a point past
// its reach or outside its field does not); the walk of a reflected ray through a probe's depth
// over a hall made of planes: exact for glass whose own mirror image of the eye is the probe's
// point, close for curved glass whose own image lies a metre or two from it, finding a solid
// hologram where it stands, and not stopped by something thin it only passes behind; which
// probe a point of the glass reads; the probes planned along a curved glass (every point of the
// glass in view inside one, each run's mirror images of the eye within the spread, as many and
// as large as allowed) and placed in the texture without overlap.
//
// And the probes taken again when the eye moves past its step, when the view turns to glass no
// probe covers, and while something in the hall moves, never while all is still; and the
// holograms' solid parts (meshes and lines, not glows) writing their depth while a probe is
// drawn, so the walk finds them where they stand, put back as they were after.
//
//   node --test world/mirror.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const plain = THREE.ShaderChunk.project_vertex;
const M = await import('./mirror.js');
const W = await import('./warp.js');
const unpatched = THREE.ShaderChunk.project_vertex === plain;
// The checks below drive the pass itself, as a level with the mirror draws it.
M.MIRROR.on = true;

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);
const random = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const reflect = (d, n) => d.clone().sub(n.clone().multiplyScalar(2 * d.dot(n)));

test('at a level without the mirror three\'s chunks are left as they are, and the glass is plain glass with no pass', async () => {
  const { GRAPHICS } = await import('./graphics.js');
  assert.equal(GRAPHICS.mirror, false, 'in Node the level is medium');
  assert.ok(unpatched, 'importing mirror.js patched three\'s chunks');
  M.MIRROR.on = false;
  try {
    const glass = M.mirrorMaterials(null);
    assert.ok(glass.outer.isMeshStandardMaterial && !glass.outer.isShaderMaterial, 'the outer glass is three\'s own material');
    assert.equal(M.tickMirror({}, {}, new THREE.PerspectiveCamera(), 0), false, 'the pass does nothing');
  } finally {
    M.MIRROR.on = true;
  }
});

test('at a level with the mirror, importing mirror.js patches three\'s chunks as before', async () => {
  const { execFileSync } = await import('node:child_process');
  const here = new URL('.', import.meta.url).pathname;
  const script = [
    "globalThis.location = { search: '?graphics=ultra' };",
    'const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });',
    'globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };',
    "const { THREE } = await import('../storyboard/rig.js');",
    "await import('./mirror.js');",
    "process.stdout.write(String(THREE.ShaderChunk.project_vertex.includes('mirrorWarp')));",
  ].join('\n');
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', script], { cwd: here, encoding: 'utf8' });
  assert.equal(out, 'true');
});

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

test('the glass\'s frame is square, right-handed and level', () => {
  for (const n of [V(0, 0, -1), V(0.6, 0, 0.8), V(-1, 0, 0.001)]) {
    const f = M.frameOf(n);
    near(f.right.dot(f.up), 0, 1e-9, 'right against up');
    near(f.right.dot(f.n), 0, 1e-9, 'right against n');
    near(f.right.clone().cross(f.up).dot(f.n), 1, 1e-9, 'right × up is n');
    near(f.right.y, 0, 1e-9, 'right is level');
  }
});

// A probe as layProbes makes one, from its camera: its point, the glass's point and normal at its
// middle, its field, its near plane, its reach and its place in the texture.
const probeOf = (from, c, n, span, near0 = 0.5, rect = [0, 0, 1, 1], reach = Infinity) => ({ ...M.probeCamera(from, n, span, near0), from, c, n, span, near: near0, reach, rect });

test('a point inside a probe\'s field lands inside its place in the texture, at its depth along its look; past its reach or outside its field, not', () => {
  const rand = random(7);
  for (const [from, n] of [[V(1.2, 2.3, 9), V(0, 0, -1)], [V(-4, 3, 2), V(0.6, 0, -0.8)], [V(0, 2, 0), V(-1, 0, 0.001)]]) {
    const span = [-0.7, 0.4, -0.3, 0.55];
    const rect = [0.25, 0.5, 0.125, 0.25];
    const probe = probeOf(from, from, n, span, 0.5, rect, 60);
    const [l, r, b, t] = span;
    const at = (u, v, depth) => from.clone().addScaledVector(probe.look, depth).addScaledVector(probe.right, u * depth).addScaledVector(probe.up, v * depth);
    for (let k = 0; k < 2000; k += 1) {
      const [u, v, depth] = [l + (r - l) * rand(), b + (t - b) * rand(), 0.6 + 59 * rand()];
      const hit = M.lookUp(at(u, v, depth), probe);
      assert.ok(hit.inside, `a point at tangents (${u.toFixed(2)}, ${v.toFixed(2)}), ${depth.toFixed(1)} m deep, is not inside`);
      near(hit.depth, depth, 1e-6 * depth, 'its depth along the look');
      near(hit.uv[0], rect[0] + ((u - l) / (r - l)) * rect[2], 1e-6, 'its place across');
      near(hit.uv[1], rect[1] + ((v - b) / (t - b)) * rect[3], 1e-6, 'its place up');
      const outside = [
        at(u, v, 60.5 + 100 * rand()),                     // past its reach
        at(r + 0.02 + rand(), v, depth),                   // off its right edge
        at(l - 0.02 - rand(), v, depth),                   // its left
        at(u, t + 0.02 + rand(), depth),                   // over its top
        at(u, b - 0.02 - rand(), depth),                   // under its foot
        from.clone().addScaledVector(probe.look, -depth),  // behind it
      ];
      for (const p of outside) {
        const miss = M.lookUp(p, probe);
        assert.ok(!miss.inside, 'a point outside its field or past its reach is inside');
        assert.ok(miss.uv[0] >= rect[0] - 1e-9 && miss.uv[0] <= rect[0] + rect[2] + 1e-9 && miss.uv[1] >= rect[1] - 1e-9 && miss.uv[1] <= rect[1] + rect[3] + 1e-9, 'a point outside reads outside the probe\'s place');
      }
    }
  }
});

// A flat stretch of glass at the origin facing -z, an eye on the plaza's side of it, and a probe
// taken from the eye's mirror image across it, as planProbes takes one at a run's middle.
const glassAt = { c: V(0, 2.8, 0), n: V(0, 0, -1) };
const eye = V(1.2, 2.3, -9);
const from = M.mirrorPoint(eye, glassAt.c, glassAt.n);
const probe = probeOf(from, glassAt.c, glassAt.n, [-2.5, 2.5, -2.5, 2.5]);

// A hall of planes on the plaza's side of the glass: the floor, a far wall, a thin post out on
// the floor, and (when asked for) a solid hologram's panel standing over the floor facing the
// glass. What the probe's depth holds at a uv: the nearest of them along the probe's line
// through the uv, all behind the glass's plane at the probe's middle cut away as drawProbe cuts
// it, and the far plane where the line meets nothing.
const post = { x: [-6.15, -5.85], z: [-3.15, -2.85], y: [0, 5] };
const panel = { c: V(0, 0, 0), w: 2.4, h: 1.6 };  // placed below, in the way of rays from curved glass
function slab(o, d, bounds) {
  let t0 = -Infinity;
  let t1 = Infinity;
  for (const [axis, [lo, hi]] of Object.entries(bounds)) {
    if (Math.abs(d[axis]) < 1e-12) {
      if (o[axis] < lo || o[axis] > hi) return Infinity;
      continue;
    }
    const a = (lo - o[axis]) / d[axis];
    const b = (hi - o[axis]) / d[axis];
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  return t0 <= t1 ? t0 : Infinity;
}
function sceneHit(o, d, { posts = true, hologram = false, cut = glassAt } = {}) {
  let best = Infinity;
  const keep = (t) => {
    if (!Number.isFinite(t)) return;
    const p = o.clone().addScaledVector(d, t);
    if (t > 1e-6 && p.clone().sub(cut.c).dot(cut.n) > 0 && t < best) best = t;
  };
  if (d.y < 0) keep(-o.y / d.y);
  if (d.z < 0) keep((-30 - o.z) / d.z);
  if (posts) keep(slab(o, d, post));
  if (hologram && Math.abs(d.z) > 1e-12) {
    const t = (panel.c.z - o.z) / d.z;
    const p = o.clone().addScaledVector(d, t);
    if (Math.abs(p.x - panel.c.x) <= panel.w / 2 && Math.abs(p.y - panel.c.y) <= panel.h / 2) keep(t);
  }
  return best;
}
const unproject = (uv, at) => {
  const [x, y, w, h] = at.rect;
  const ndc = [((uv[0] - x) / w) * 2 - 1, ((uv[1] - y) / h) * 2 - 1];
  const far = new THREE.Vector4(ndc[0], ndc[1], 1, 1).applyMatrix4(at.viewProjection.clone().invert());
  return V(far.x / far.w, far.y / far.w, far.z / far.w).sub(at.from).normalize();
};
function depthAt(uv, options = {}, at = probe) {
  const d = unproject(uv, at);
  const t = sceneHit(at.from, d, { cut: at, ...options });
  return Number.isFinite(t) ? Math.min(M.MIRROR.far, t * d.dot(at.look)) : M.MIRROR.far;
}

test('on glass whose own mirror image of the eye is the probe\'s point, the walk finds just what the reflected ray meets', () => {
  let met = 0;
  for (let i = -4; i <= 4; i += 1) {
    for (let j = -5; j <= 5; j += 1) {
      const s = glassAt.c.clone().add(V(i * 0.6, j * 0.5, 0));
      const r = reflect(s.clone().sub(eye).normalize(), glassAt.n);
      const truth = sceneHit(s, r);
      const got = M.march(s, r, (uv) => depthAt(uv), probe);
      if (!Number.isFinite(truth)) {
        assert.equal(got.hit, false, 'a ray to the open sky met something');
        continue;
      }
      met += 1;
      assert.ok(got.hit, `a ray that meets the hall at ${truth.toFixed(2)} m met nothing`);
      near(got.t, truth, 0.01 * truth + 0.02, 'where it meets the hall');
      const want = M.lookUp(s.clone().addScaledVector(r, truth), probe).uv;
      near(got.uv[0] * 1024, want[0] * 1024, 1, 'the texel it reads, across');
      near(got.uv[1] * 1024, want[1] * 1024, 1, 'the texel it reads, up');
    }
  }
  assert.ok(met > 40, 'too few rays met the hall to tell');
});

// Curved glass through the probe's middle: an upright arc of radius 40 m (the face's, about),
// tangent there to the flat stretch above, curving toward the plaza. A point "a" metres along it
// and its normal; its own mirror image of the eye moves off the probe's point as "a" grows.
const ARC = 40;
const onArc = (a, y) => {
  const turn = a / ARC;
  return { s: V(ARC * Math.sin(turn), y, -ARC * (1 - Math.cos(turn))), n: V(-Math.sin(turn), 0, -Math.cos(turn)) };
};
// The points of the arc whose own mirror image of the eye lies 1 to 2 m from the probe's point.
const aside = [];
for (let a = -6; a <= 6; a += 0.2) {
  for (let y = 0.4; y <= 5.4; y += 0.25) {
    const { s, n } = onArc(a, y);
    const off = M.mirrorPoint(eye, s, n).distanceTo(from);
    if (off >= 1 && off <= 2) aside.push({ s, n, off });
  }
}
// The hologram's panel 9 m out along the reflected ray of the point of them farthest off, at
// about head height, so the rays of its neighbours meet it too.
{
  const { s, n } = aside.filter((p) => p.s.y > 1.5 && p.s.y < 3.5).sort((a, b) => b.off - a.off)[0];
  panel.c.copy(s).addScaledVector(reflect(s.clone().sub(eye).normalize(), n), 9);
}

test('on curved glass whose own mirror image of the eye lies 1 to 2 m from the probe\'s point, the walk finds what each ray meets to within a few per cent', () => {
  let met = 0;
  for (const { s, n } of aside) {
    const r = reflect(s.clone().sub(eye).normalize(), n);
    const truth = sceneHit(s, r, { posts: false });
    if (!Number.isFinite(truth) || truth > 200) continue;
    met += 1;
    const got = M.march(s, r, (uv) => depthAt(uv, { posts: false }), probe);
    assert.ok(got.hit, `a ray that meets the hall at ${truth.toFixed(2)} m met nothing`);
    near(got.t, truth, 0.03 * truth + 0.05, 'where it meets the hall');
  }
  assert.ok(met > 40, `only ${met} rays met the hall to tell`);
});

test('a solid hologram, its depth in the probe, is found where it stands from curved glass 1 to 2 m of mirror image off the probe\'s point', () => {
  // A true mirror at s shows the panel where the reflected ray meets it; the walk through a probe
  // taken elsewhere must find the same spot of it, not where the probe's own mirror puts it.
  let met = 0;
  for (const { s, n } of aside) {
    const r = reflect(s.clone().sub(eye).normalize(), n);
    const truth = sceneHit(s, r, { posts: false, hologram: true });
    const floor = sceneHit(s, r, { posts: false });
    if (!Number.isFinite(truth) || truth >= floor - 0.5) continue;  // only rays that meet the panel
    // and meet it a quarter metre or more in from its edges: a ray that only clips its edge can
    // pass it between two steps of the walk, as it can pass any thin thing.
    const hit = s.clone().addScaledVector(r, truth);
    if (Math.abs(hit.x - panel.c.x) > panel.w / 2 - 0.25 || Math.abs(hit.y - panel.c.y) > panel.h / 2 - 0.25) continue;
    met += 1;
    const got = M.march(s, r, (uv) => depthAt(uv, { posts: false, hologram: true }), probe);
    assert.ok(got.hit, 'a ray that meets the hologram met nothing');
    near(got.t, truth, 0.03 * truth + 0.05, 'where it meets the hologram');
    const at = s.clone().addScaledVector(r, got.t);
    assert.ok(Math.abs(at.x - panel.c.x) <= panel.w / 2 + 0.1 && Math.abs(at.y - panel.c.y) <= panel.h / 2 + 0.1, 'the spot found is off the hologram');
    // Where the probe's own mirror (the flat glass's) would put that spot instead.
    const flat = reflect(s.clone().sub(eye).normalize(), glassAt.n);
    const wrong = sceneHit(s, flat, { posts: false, hologram: true });
    assert.ok(!Number.isFinite(wrong) || s.clone().addScaledVector(flat, wrong).distanceTo(at) > 0.05, 'the flat mirror would show it as well: nothing to tell by');
  }
  assert.ok(met > 3, `only ${met} rays met the hologram to tell`);
});

test('a ray that only passes behind something thin goes on to what it truly meets', () => {
  // A probe that holds, besides the hall, something thin 1 m from its point just where the two
  // steps of a ray (from curved glass) before it meets the hall fall, metres behind it: the walk
  // must go on past it to the floor or the wall, as the ray truly does.
  let tried = 0;
  for (const { s, n } of aside) {
    const r = reflect(s.clone().sub(eye).normalize(), n);
    const truth = sceneHit(s, r, { posts: false });
    if (!Number.isFinite(truth) || truth > 200) continue;
    const seen = (q) => M.lookUp(s.clone().addScaledVector(r, M.stepAt(q)), probe);
    const K = Array.from({ length: M.MIRROR.steps }, (_, q) => q).find((q) => M.stepAt(q) > truth);
    if (K === undefined || K < 3) continue;
    const hidden = [seen(K - 2), seen(K - 1)];
    if (hidden.some((h, q) => h.depth < 1 + M.thickness(M.stepAt(K - 2 + q)) + 0.5)) continue;
    // Only rays whose meeting with the hall the probe sees past the thin thing (4 texels clear
    // of it): where the thin thing hides that spot from the probe, no walk through it can find
    // it, and the glass reads the next probe there.
    const met = M.lookUp(s.clone().addScaledVector(r, truth), probe).uv;
    if (hidden.some((h) => Math.hypot((met[0] - h.uv[0]) * 1024, (met[1] - h.uv[1]) * 1024) < 4)) continue;
    tried += 1;
    const thin = (uv) => (hidden.some((h) => Math.hypot((uv[0] - h.uv[0]) * 1024, (uv[1] - h.uv[1]) * 1024) < 2) ? 1 : depthAt(uv, { posts: false }));
    const got = M.march(s, r, thin, probe);
    assert.ok(got.hit, `a ray that meets the hall at ${truth.toFixed(2)} m met nothing`);
    near(got.t, truth, 0.03 * truth + 0.05, 'where a ray that passed behind the thin thing meets the hall');
    assert.ok(got.hidden, 'the walk did not tell that the ray went behind something');
  }
  assert.ok(tried > 10, `only ${tried} rays to tell by`);
});

test('a point of the glass reads the probe taken nearest its own mirror image of the eye, of those whose field holds it, and the next nearest', () => {
  const { s, n } = onArc(2, 2.5);
  const own = M.mirrorPoint(eye, s, n);
  const wide = [-2.5, 2.5, -2.5, 2.5];
  const placed = M.layProbes([
    { from: own.clone().add(V(1.0, 0, 0)), n, span: wide, near: 0.5, reach: 100, size: [64, 64] },                      // 0: holds s, 1 m off
    { from: own.clone().add(V(0.3, 0, 0)), n, span: [2, 2.5, 2, 2.5], near: 0.5, reach: 100, size: [64, 64] },          // 1: nearest, but looks away from s
    { from: own.clone().add(V(-2.0, 0.4, 0)), n, span: wide, near: 0.5, reach: 100, size: [64, 64] },                   // 2: holds s, 2 m off
    { from: own.clone().add(V(0.1, 0, 0)), n, span: wide, near: 0.5, reach: 3, size: [64, 64] },                        // 3: nearer still, s past its reach
    { from: own.clone().add(V(0.6, 0, 0)), n: n.clone().negate(), span: wide, near: 0.5, reach: 100, size: [64, 64] },  // 4: s behind it
  ]);
  assert.equal(placed.length, 5);
  assert.ok(M.lookUp(s, placed[0]).inside && !M.lookUp(s, placed[1]).inside && !M.lookUp(s, placed[3]).inside && !M.lookUp(s, placed[4]).inside, 'the probes are not as the test means them');
  assert.deepEqual(M.pickProbe(s, n, eye, placed), [0, 2]);
  assert.deepEqual(M.pickProbe(s, n, eye, [placed[1], placed[2], placed[3]]), [1, null]);
  assert.deepEqual(M.pickProbe(s, n, eye, [placed[1], placed[3], placed[4]]), [null, null]);
  assert.deepEqual(M.pickProbe(s, n, eye, []), [null, null]);
});

// The face's glass as a synthetic line in plan (bays.js glassLine's shape): an arc of radius 40 m
// round the hall's middle at the origin, facing in, all but the gap where the lane runs through.
const R = 40;
const a0 = 0.6;
const a1 = 2 * Math.PI - 0.6;
const line = {
  length: R * (a1 - a0),
  R,
  pieces: [],
  at: (s) => {
    const a = a0 + s / R;
    return [R * Math.sin(a), R * Math.cos(a), -Math.sin(a), -Math.cos(a)];
  },
};
const TOP = 5.6;
const PIXELS = 1600;
const owner = (at, look) => {
  const camera = new THREE.PerspectiveCamera(62, 1.6, 0.1, 4000);
  camera.position.copy(at);
  camera.lookAt(look);
  camera.updateMatrixWorld(true);
  return camera;
};
const viewOf = (camera) => new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
// Every point of the glass the camera sees (in its view, the eye on its plaza side), every
// quarter metre along it, every 45 cm up it.
function seenGlass(camera, at = line) {
  const view = viewOf(camera);
  const E = camera.position;
  const points = [];
  const n = Math.ceil(at.length / 0.25);
  for (let i = 0; i <= n; i += 1) {
    const s = (at.length * i) / n;
    const [x, z, nx, nz] = at.at(s);
    if ((E.x - x) * nx + (E.z - z) * nz <= 0.02) continue;
    for (let k = 0.02; k <= 0.98 + 1e-9; k += 0.08) {
      const c = new THREE.Vector4(x, TOP * k, z, 1).applyMatrix4(view);
      if (c.w <= 0.01 || Math.abs(c.x / c.w) > 1 || Math.abs(c.y / c.w) > 1) continue;
      points.push({ s, p: V(x, TOP * k, z), n: V(nx, 0, nz) });
    }
  }
  return points;
}
const imageAt = (E, s) => {
  const [x, z, nx, nz] = line.at(s);
  return M.mirrorPoint(E, V(x, 0, z), V(nx, 0, nz));
};
// The columns planProbes plans on, and those of a probe's run (its run reaches half a column past
// its first and last).
const columns = (() => {
  const n = Math.max(2, Math.ceil(line.length / M.MIRROR.column));
  return Array.from({ length: n + 1 }, (_, i) => (line.length * i) / n);
})();
const runColumns = (probe) => columns.filter((s) => (s >= probe.run[0] + M.MIRROR.column * 0.4 || probe.run[0] === 0) && (s <= probe.run[1] - M.MIRROR.column * 0.4 || probe.run[1] === line.length) && s >= probe.run[0] - 1e-9 && s <= probe.run[1] + 1e-9);
const views = [
  owner(V(4, 2.3, -28), V(0, 2.8, -40)),    // facing the glass from 12 m
  owner(V(-6, 2.3, 30), V(-20, 2.8, 34)),   // along the glass, aslant
  owner(V(1, 2.3, -38.5), V(1, 2.8, -40)),  // close up to it
];

function checkPlan(camera, planned, spread) {
  const laid = M.layProbes(planned);
  assert.ok(planned.length >= 1 && planned.length <= M.MIRROR.probes, `${planned.length} probes`);
  assert.equal(laid.length, planned.length, 'the probes do not all fit in the texture');
  for (const p of planned) {
    assert.ok(p.size[0] >= 16 && p.size[1] >= 16 && p.size[0] <= M.MIRROR.most && p.size[1] <= M.MIRROR.most, `a probe ${p.size.join(' by ')} pixels`);
    // The probe's point is the eye's mirror image across the glass at its middle, behind the glass.
    near(p.from.distanceTo(M.mirrorPoint(camera.position, p.c, p.n)), 0, 1e-9, 'its point');
    assert.ok(p.from.clone().sub(p.c).dot(p.n) < 0, 'its point is not behind the glass');
    // Its run's mirror images of the eye: each within the spread of the run's first, and of the
    // probe's point.
    const cols = runColumns(p);
    assert.ok(cols.length >= 1, `a probe with no column: its run ${p.run.map((v) => v.toFixed(3)).join(' to ')}`);
    const first = imageAt(camera.position, cols[0]);
    for (const s of cols) {
      const image = imageAt(camera.position, s);
      assert.ok(image.distanceTo(first) <= spread + 1e-9, `a run's mirror images of the eye ${image.distanceTo(first).toFixed(2)} m apart`);
      assert.ok(image.distanceTo(p.from) <= spread + 1e-9, `a mirror image of the eye ${image.distanceTo(p.from).toFixed(2)} m from its probe's point`);
    }
  }
  // Every point of the glass in view lies inside some probe's field, within its reach.
  const seen = seenGlass(camera);
  assert.ok(seen.length > 40, `only ${seen.length} points of glass in view`);
  for (const { s, p } of seen) assert.ok(laid.some((probe) => M.lookUp(p, probe).inside), `the glass ${s.toFixed(2)} m along at ${p.y.toFixed(2)} m high is in no probe`);
  return laid;
}

test('the probes planned along a curved glass hold every point of it in view, each run within the spread, within the count and size allowed', () => {
  for (const camera of views) {
    const planned = M.planProbes(camera.position, viewOf(camera), line, TOP, PIXELS);
    checkPlan(camera, planned, M.MIRROR.spread);
  }
});

test('the probes too many for the count are widened to it evenly, and still hold every point of the glass in view', () => {
  // A spread so small every column would want its own probe: the planner widens it (by 1.3 at a
  // time) until the runs fit the count. The widened spread is not given out; it is the least that
  // bounds every run, and the runs are cut by it alone (none of them near the width allowed), so
  // no two runs' first images stand within it.
  const camera = views[0];
  const spread = 0.05;
  const planned = M.planProbes(camera.position, viewOf(camera), line, TOP, PIXELS, spread);
  const widest = Math.max(...planned.map((p) => {
    const cols = runColumns(p);
    const first = imageAt(camera.position, cols[0]);
    return Math.max(...cols.map((s) => imageAt(camera.position, s).distanceTo(first)));
  }));
  const reach = spread * Math.pow(1.3, Math.max(0, Math.ceil(Math.log(widest / spread) / Math.log(1.3) - 1e-9)));
  assert.ok(reach > spread * 2, 'the spread was not widened: the test asks too little');
  assert.ok(planned.length > M.MIRROR.probes / 2, `only ${planned.length} probes`);
  checkPlan(camera, planned, reach);
  const firsts = planned.map((p) => runColumns(p)[0]).sort((a, b) => a - b);
  for (let k = 1; k < firsts.length; k += 1) {
    const gap = imageAt(camera.position, firsts[k]).distanceTo(imageAt(camera.position, firsts[k - 1]));
    assert.ok(gap > reach / 1.3, `two runs' first mirror images ${gap.toFixed(2)} m apart: cut finer than the widened spread`);
  }
});

test('probes are placed in the texture inside it and without overlap, shrunk when too many to fit, and refused a place too big for it', () => {
  const check = (laid) => {
    const size = M.MIRROR.atlas;
    const pad = M.MIRROR.pad;
    for (const p of laid) {
      const [x, y, w, h] = p.pixel;
      assert.ok(x >= pad && y >= pad && x + w + pad <= size && y + h + pad <= size, `a probe at ${p.pixel.join(', ')} is not inside the texture`);
      near(p.rect[0], x / size, 1e-12, 'its uv place');
      near(p.rect[2], w / size, 1e-12, 'its uv width');
    }
    for (let i = 0; i < laid.length; i += 1) {
      for (let j = i + 1; j < laid.length; j += 1) {
        const [ax, ay, aw, ah] = laid[i].pixel;
        const [bx, by, bw, bh] = laid[j].pixel;
        const apart = ax + aw + pad <= bx || bx + bw + pad <= ax || ay + ah + pad <= by || by + bh + pad <= ay;
        assert.ok(apart, `probes ${i} and ${j} overlap`);
      }
    }
  };
  for (const camera of views) check(M.layProbes(M.planProbes(camera.position, viewOf(camera), line, TOP, PIXELS)));
  const rand = random(3);
  const many = Array.from({ length: M.MIRROR.probes }, () => ({ from: V(0, 2, 10), n: V(0, 0, -1), span: [-1, 1, -1, 1], near: 0.5, reach: 50, size: [M.MIRROR.most, Math.round(200 + 824 * rand())] }));
  assert.equal(M.packProbes(many.map((p) => p.size)), null, 'so many probes so large fit as they are: the test asks too little');
  const laid = M.layProbes(many);
  assert.equal(laid.length, many.length, 'shrunk, they still did not all fit');
  check(laid);
  assert.equal(M.packProbes([[M.MIRROR.atlas, 16]]), null, 'a probe as wide as the texture, with its margin, was given a place');
});

// A renderer that draws nothing, as the probes ask it: what it is asked to draw is kept.
function stubRenderer(onRender = () => {}) {
  const drawn = [];
  const renderer = {
    clippingPlanes: [],
    xr: { enabled: false },
    getRenderTarget: () => null,
    setRenderTarget() {},
    initRenderTarget() {},
    copyTextureToTexture() {},
    getDrawingBufferSize: (into) => into.set(PIXELS, 1000),
    render: (scene, camera) => {
      drawn.push(camera.position.clone());
      onRender(scene, camera);
    },
  };
  return { renderer, drawn };
}
// The glass laid out for the mirror: its sheet along the synthetic line, and the inner sheet the
// probes leave out.
function layGlass() {
  const materials = M.mirrorMaterials(null);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), materials.outer);
  const inner = new THREE.Group();
  inner.add(new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), materials.inner));
  const scene = new THREE.Scene();
  scene.add(sheet, inner);
  M.mirrorGlass({ meshes: [sheet], line, top: TOP, hide: [inner] });
  return { scene, inner };
}

// The probes are the glass's way without the warp (MIRROR.warp false): these checks take them so.
function probesOnly(check) {
  return () => {
    const warp = M.MIRROR.warp;
    M.MIRROR.warp = false;
    try { check(); } finally { M.MIRROR.warp = warp; }
  };
}

test('the glass takes its probes again when the eye moves past its step, when the view turns to glass no probe covers, and while something in the hall moves, and not otherwise', probesOnly(() => {
  const { renderer, drawn } = stubRenderer();
  const { scene } = layGlass();
  M.mirrorHolograms(() => []);
  const camera = owner(V(4, 2.3, -28), V(0, 2.8, -40));
  const tick = (moving = false) => M.tickMirror(renderer, scene, camera, 0, moving);
  // One set of probes to its end, at most MIRROR.each drawn a frame: how many frames it took. With
  // "kept" (the probes shown before a turn alone), the set keeps those as its first probes and
  // draws only the rest.
  const set = (moving = () => false, kept = null) => {
    const each = M.MIRROR.each;
    let frames = 0;
    let probes = 0;
    do {
      const before = drawn.length;
      assert.ok(tick(moving(frames)), 'a frame of the set drew no probe');
      assert.ok(drawn.length - before >= 1 && drawn.length - before <= each, `a frame drew ${drawn.length - before} probes, not 1 to ${each}`);
      probes += drawn.length - before;
      frames += 1;
      assert.ok(frames <= M.MIRROR.probes, 'the set never ended');
    } while (M.mirrorReport().taking);
    const now = M.mirrorReport().shown.probes;
    if (kept) {
      assert.ok(now.length > kept.length, 'the turn added no probes');
      kept.forEach((p, i) => near(V(...p.from).distanceTo(V(...now[i].from)), 0, 1e-9, 'a probe kept through the turn'));
    }
    assert.equal(probes, now.length - (kept?.length ?? 0), 'the set drew each probe it did not keep, once');
    return frames;
  };
  const still = (what) => {
    const before = drawn.length;
    for (let k = 0; k < 20; k += 1) assert.ok(!tick(), what);
    assert.equal(drawn.length, before, what);
  };
  set();
  // Each probe is drawn from its point: the eye's mirror image across the glass at its middle.
  for (const p of M.mirrorReport().shown.probes) assert.ok(drawn.some((at) => at.distanceTo(V(...p.from)) < 1e-9), 'a probe was not drawn from its point');
  still('nothing moved: no probes');
  // The eye's step: MIRROR.move, or farther out a share of its distance from the glass.
  const shown = M.mirrorReport().shown;
  const gap = Math.min(...shown.probes.map((p) => V(...p.from).distanceTo(V(...p.c))));
  const step = Math.max(M.MIRROR.move, M.MIRROR.drift * gap);
  const start = V(...shown.eye);
  const side = V(1, 0, 0);
  camera.position.copy(start).addScaledVector(side, step * 0.6);
  camera.updateMatrixWorld(true);
  still('moved less than its step: no probes');
  camera.position.copy(start).addScaledVector(side, step * 1.4);
  camera.updateMatrixWorld(true);
  set();
  still('moved, and taken: no more');
  // A slight turn keeps to the glass the probes reach past the view; a wide one does not.
  camera.rotateY(0.03);
  camera.updateMatrixWorld(true);
  still('turned a little: no probes');
  camera.rotateY(0.45);
  camera.updateMatrixWorld(true);
  const runs = M.mirrorReport().shown.probes.map((p) => p.run);
  assert.ok(seenGlass(camera).some(({ s }) => !runs.some(([s0, s1]) => s >= s0 && s <= s1)), 'the wide turn sees no glass the probes do not already serve');
  // The eye has not moved: the probes shown are kept and only the glass newly in view drawn.
  set(() => false, M.mirrorReport().shown.probes);
  still('turned, and taken: no more');
  // Something moves: a set begins at once, and takes it in; it stopped then, so no more.
  assert.ok(set((frame) => frame === 0) >= 2, 'a set of one probe: the next step cannot tell');
  still('stopped: no probes');
  // It moves as a set begins and still on its second frame: one more set after it, then still.
  set((frame) => frame <= 1);
  set();
  still('stopped again: no probes');
}));

test('while a probe is drawn the holograms\' solid parts write depth, their glows and the holograms not solid do not, and all are put back after; the inner sheet is left out', probesOnly(() => {
  // The projections over a berth, as fleet.js gives them: their panels and lines in a unit marked
  // solid, writing no depth in the owner's view; their glows (sprites) among them; and the beams,
  // a unit not marked solid. And a unit drawn by its owner (the podium's ship on show).
  const panelMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const lineMaterial = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false });
  const keptMaterial = new THREE.MeshBasicMaterial({ depthWrite: true });
  const glowMaterial = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
  const beamMaterial = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  const light = new THREE.Group();
  const panels = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), [panelMaterial, keptMaterial]);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), lineMaterial);
  panels.add(lines);
  light.add(panels, new THREE.Sprite(glowMaterial));
  const beam = new THREE.Group();
  beam.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), beamMaterial));
  const seen = [];
  const drawnBy = [];
  const all = [panelMaterial, lineMaterial, keptMaterial, glowMaterial, beamMaterial];
  const { renderer } = stubRenderer((scene, camera) => seen.push({ write: all.map((m) => m.depthWrite), inner: inner.visible, camera }));
  const { scene, inner } = layGlass();
  M.mirrorHolograms(() => [{ root: light, solid: true }, { root: beam }, { root: new THREE.Group(), draw: (gl, camera) => drawnBy.push({ camera, write: all.map((m) => m.depthWrite) }) }, null]);
  const camera = owner(V(4, 2.3, -28), V(0, 2.8, -40));
  let frames = 0;
  // Its last probes were taken for other glass: these may come in a hurry, several a frame.
  while (M.tickMirror(renderer, scene, camera, 0)) {
    frames += 1;
    // Between probes everything is as it was: only a probe's drawing sees the depth written.
    assert.deepEqual(all.map((m) => m.depthWrite), [false, false, true, false, false], 'a material was left changed after a probe');
    assert.ok(inner.visible, 'the inner sheet was left hidden');
    assert.ok(frames <= M.MIRROR.probes);
  }
  assert.ok(frames >= 1 && seen.length === M.mirrorReport().shown.probes.length, `${seen.length} probes drawn in ${frames} frames`);
  for (const { write, inner: shown } of seen) {
    assert.deepEqual(write, [true, true, true, false, false], 'while a probe is drawn: the solid unit\'s panels and line segments write depth; its glow and the beams do not');
    assert.equal(shown, false, 'the inner sheet is drawn into a probe');
  }
  assert.equal(drawnBy.length, seen.length, 'the unit its owner draws was not drawn into each probe');
  drawnBy.forEach((d, k) => assert.equal(d.camera, seen[k].camera, 'the owner\'s unit was drawn with another camera than the probe\'s'));
}));

// Gathering held off (each mesh drawn by itself, so whether it is drawn is its own to read), and put back.
const { GATHER } = await import('./gather.js');
function GATHER_ON() {
  const on = GATHER.on;
  GATHER.on = false;
  return { back() { GATHER.on = on; } };
}

// A renderer for the warp pass: what is drawn where, and the state it is left in.
function warpRenderer(onRender = () => {}) {
  let target = null;
  const clear = new THREE.Color(0x123456);
  let alpha = 1;
  const setMaterial = () => {};
  const renderer = {
    isWebGLRenderer: false,
    coordinateSystem: THREE.WebGLCoordinateSystem,
    autoClear: false,
    clippingPlanes: [],
    xr: { enabled: true },
    state: { setMaterial },
    info: { render: { calls: 0, triangles: 0 } },
    getRenderTarget: () => target,
    setRenderTarget(made) { target = made; },
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    initRenderTarget() {},
    clear() {},
    clearDepth() {},
    getClearColor: (into) => into.copy(clear),
    getClearAlpha: () => alpha,
    setClearColor(color, a = 1) { clear.set(color); alpha = a; },
    getDrawingBufferSize: (into) => into.set(PIXELS, 1000),
    render: (scene, camera) => onRender(scene, camera, target),
  };
  return { renderer, setMaterial };
}

test('the warp draws its picture of the hall at once, on every walking frame and less often while all is still, and leaves the hall as it found it', () => {
  const { scene, inner } = layGlass();
  M.mirrorHolograms(() => []);
  // A wall of the hall in front of the glass, one-sided, with a big face the pass cuts finer.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 8), new THREE.MeshStandardMaterial());
  wall.position.set(0, 4, -20);
  wall.updateMatrixWorld(true);
  // Tall ribs drawn as copies of one box (three's instancing): cut finer as any face.
  const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 40, 0.3), new THREE.MeshStandardMaterial(), 3);
  for (let k = 0; k < 3; k += 1) ribs.setMatrixAt(k, new THREE.Matrix4().makeTranslation(-6 + 6 * k, 20, -24));
  ribs.updateMatrixWorld(true);
  const ribBox = ribs.geometry;
  const sky = new THREE.Color(0x0a0b0c);
  scene.add(wall, ribs);
  scene.background = sky;
  const passes = [];
  const { renderer, setMaterial } = warpRenderer((drawn, camera, target) => {
    if (drawn !== scene) return;
    passes.push({ background: drawn.background, inner: inner.visible, geometry: wall.geometry, ribs: ribs.geometry, culled: wall.frustumCulled, target, flipped: renderer.state.setMaterial !== setMaterial });
  });
  const camera = owner(V(4, 2.3, -28), V(0, 2.8, -40));
  const geometry = wall.geometry;
  const tick = (moving = false) => M.tickMirror(renderer, scene, camera, 0, moving);
  const warp = M.MIRROR.warp;
  M.MIRROR.warp = true;
  try {
    assert.ok(tick(), 'no picture at first');
    assert.equal(passes.length, 1);
    const [pass] = passes;
    assert.equal(pass.background, null, 'the sky was drawn into the picture behind the hall');
    assert.equal(pass.inner, false, 'the inner sheet was drawn into the picture');
    assert.notEqual(pass.geometry, geometry, 'the wall was drawn uncut');
    assert.notEqual(pass.ribs, ribBox, 'the ribs were drawn uncut');
    assert.equal(ribs.geometry, ribBox, 'the ribs were left cut');
    assert.equal(pass.culled, false, 'the wall was left to the eye\'s own view to cull');
    assert.ok(pass.target && !pass.target.isWebGLCubeRenderTarget, 'the picture was not drawn into its own target');
    assert.ok(pass.flipped, 'the faces were not turned over');
    // Put back as it was.
    assert.equal(scene.background, sky);
    assert.equal(inner.visible, true);
    assert.equal(wall.geometry, geometry);
    assert.equal(wall.frustumCulled, true);
    assert.equal(renderer.state.setMaterial, setMaterial);
    assert.equal(renderer.getRenderTarget(), null);
    assert.equal(renderer.xr.enabled, true);
    assert.equal(renderer.autoClear, false);
    assert.equal(renderer.getClearColor(new THREE.Color()).getHex(), 0x123456);
    // All still: again only every MIRROR.warpIdle frames.
    const frames = (step, count) => { const drew = []; for (let k = 1; k <= count; k += 1) { step(); if (tick()) drew.push(k); } return drew; };
    assert.deepEqual(frames(() => {}, 2 * M.MIRROR.warpIdle), [M.MIRROR.warpIdle, 2 * M.MIRROR.warpIdle], 'still');
    const walk = () => { camera.position.x += 0.15; camera.updateMatrixWorld(true); };
    assert.deepEqual(frames(walk, 4), [1, 2, 3, 4], 'the reflection must follow every walking frame');
    // The hall's sky turns throughout the walk. Read its original cube in that orientation.
    const skyCube = new THREE.WebGLCubeRenderTarget(16);
    scene.background = skyCube.texture;
    scene.backgroundRotation.set(0.14, -0.3, 0.05);
    scene.backgroundIntensity = 0.75;
    walk();
    assert.ok(tick());
    const glass = M.mirrorMaterials().outer.uniforms;
    assert.equal(glass.uSky.value, skyCube.texture);
    assert.equal(glass.uSkyIntensity.value, scene.backgroundIntensity);
    const rotation = new THREE.Matrix4().makeRotationFromEuler(scene.backgroundRotation);
    assert.ok(glass.uSkyRotation.value.equals(new THREE.Matrix3().setFromMatrix4(rotation).transpose()));
    scene.background = sky;
    skyCube.dispose();
    // The glass laid again: at once.
    M.mirrorGlass({ meshes: [], line, top: TOP, hide: [inner] });
    assert.ok(tick(), 'the glass laid again, and no new picture');
  } finally {
    M.MIRROR.warp = warp;
  }
});

test('the pass draws the hall\'s still meshes gathered and a hull of glass clear, keeps the shadows for the owner\'s own view, and leaves the hall as it found it', async () => {
  const { GATHER } = await import('./gather.js');
  const { scene } = layGlass();
  M.mirrorHolograms(() => []);
  M.gather.clear();
  const paint = new THREE.MeshStandardMaterial();
  const crates = [0, 1, 2].map((k) => {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), paint);
    crate.position.set(-3 + 3 * k, 0.5, -20);
    return crate;
  });
  // A hull of glass: three shows it the hall behind it from a second drawing of everything solid.
  const glass = new THREE.MeshPhysicalMaterial({ transmission: 1, transparent: true, opacity: 0.6, color: '#E6ECFF' });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), glass);
  hull.position.set(6, 2, -22);
  scene.add(...crates, hull);
  scene.updateMatrixWorld(true);
  const passes = [];
  const { renderer } = warpRenderer((drawn) => {
    if (drawn !== scene) return;
    const gathered = [];
    scene.traverse((object) => { if (object.isMesh && object.name === 'gathered' && object.visible) gathered.push(object); });
    passes.push({ crates: crates.map((crate) => crate.visible), gathered, hull: hull.material, shadows: renderer.shadowMap.needsUpdate });
  });
  renderer.shadowMap = { needsUpdate: true };
  const camera = owner(V(4, 2.3, -28), V(0, 2.8, -40));
  const tick = () => M.tickMirror(renderer, scene, camera, 0, true);
  const kept = { warp: M.MIRROR.warp, idle: M.MIRROR.warpIdle, every: M.MIRROR.warpEvery, cull: M.MIRROR.warpCull, clear: M.MIRROR.warpClear, on: GATHER.on };
  Object.assign(M.MIRROR, { warp: true, warpIdle: 1, warpEvery: 1, warpCull: false, warpClear: true });
  GATHER.on = true;
  try {
    for (let k = 0; k < GATHER.steady + 2; k += 1) assert.ok(tick(), 'no picture at pass ' + k);
    // First drawn one by one; once they have stood still, as one mesh in their place.
    assert.deepEqual(passes[0].crates, [true, true, true]);
    assert.equal(passes[0].gathered.length, 0);
    const last = passes[passes.length - 1];
    assert.deepEqual(last.crates, [false, false, false], 'the crates were drawn as well as their gathered mesh');
    assert.equal(last.gathered.length, 1);
    assert.equal(last.gathered[0].material, paint);
    assert.equal(last.gathered[0].geometry.index.count / 3, 36);
    assert.equal(M.warpStats.gather.hidden, 3);
    for (const pass of passes) {
      // The hull is clear glass in the pass: nothing three would draw the hall a second time for.
      assert.notEqual(pass.hull, glass);
      assert.equal(pass.hull.transmission, 0);
      assert.equal(pass.hull.blending, THREE.AdditiveBlending);
      assert.equal(pass.hull.opacity, 0.6);
      assert.equal(pass.hull.color.getHex(), 0x000000);
      assert.equal(pass.shadows, false, 'the shadows were left for this pass to draw');
    }
    // Put back as it was.
    assert.ok(crates.every((crate) => crate.visible));
    assert.equal(hull.material, glass);
    assert.equal(glass.transmission, 1);
    assert.equal(renderer.shadowMap.needsUpdate, true, 'the shadows are no longer due for the owner\'s view');
    assert.equal(scene.getObjectByName('gathered'), undefined, 'the gathered meshes were left in the hall');
    // The hull's strength follows its own material.
    glass.opacity = 0.2;
    tick();
    assert.equal(passes[passes.length - 1].hull.opacity, 0.2);
    // Drawn as before, to compare (?lean=0): every mesh by itself, the hull as three draws it.
    GATHER.on = false;
    M.MIRROR.warpClear = false;
    tick();
    const plain = passes[passes.length - 1];
    assert.deepEqual(plain.crates, [true, true, true]);
    assert.equal(plain.gathered.length, 0);
    assert.equal(plain.hull, glass);
  } finally {
    Object.assign(M.MIRROR, { warp: kept.warp, warpIdle: kept.idle, warpEvery: kept.every, warpCull: kept.cull, warpClear: kept.clear });
    GATHER.on = kept.on;
    M.gather.clear();
  }
});

test('seen along the hollow glass from close by, the pass draws the hall three times into its one picture: the turned picture and the far stretch\'s first, of what can show there alone, then all of it; and once as before otherwise', () => {
  // The glass as one hollow arc (bays.js glassLine gives its pieces): parted for an eye near it.
  const hollow = { ...line, pieces: [{ s0: 0, long: line.length, r: R, at: line.at }] };
  const materials = M.mirrorMaterials(null);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), materials.outer);
  const scene = new THREE.Scene();
  scene.add(sheet);
  M.mirrorGlass({ meshes: [sheet], line: hollow, top: TOP, hide: [] });
  M.mirrorHolograms(() => []);
  M.gather.clear();
  const at = (a, r, y) => V(r * Math.sin(a), y, r * Math.cos(a));
  // One crate out in the hall, one by the wall 30 m along it from the eye.
  const out = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial());
  out.position.copy(at(Math.PI + 0.3, 20, 1));
  const along = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  along.position.copy(at(Math.PI + 0.75, R - 1, 0.5));
  scene.add(out, along);
  scene.updateMatrixWorld(true);
  const passes = [];
  const through = [];
  const { renderer, setMaterial } = warpRenderer((drawn, camera, target) => {
    // As three does when a drawing ends: the picture copied for who reads it, its samples let go.
    const from = through.length;
    if (drawn === scene && target.resolveColorBuffer) through.push('copy', 'let go');
    if (drawn !== scene) return;
    const pick = W.warpUniforms.uMirrorPick.value;
    passes.push({ pick: pick.toArray(), out: out.visible, along: along.visible, turned: renderer.state.setMaterial !== setMaterial, target, camera, clear: renderer.autoClear, on: W.warpUniforms.uMirrorOn.value, through: through.slice(from) });
  });
  renderer.autoClear = true;
  const kept = { warp: M.MIRROR.warp, idle: M.MIRROR.warpIdle, every: M.MIRROR.warpEvery, second: M.MIRROR.second, least: M.MIRROR.warpLeast, spread: M.MIRROR.secondSpread };
  Object.assign(M.MIRROR, { warp: true, warpIdle: 1, warpEvery: 1, second: true, warpLeast: 0, secondSpread: false });
  const gather = GATHER_ON();
  try {
    // 2 m from the wall, looking along it: the glass past the parting is in view.
    const eyeAt = at(Math.PI, R - 2, 2.3);
    const camera = owner(eyeAt, at(Math.PI + 0.8, R, 2.5));
    const split = W.splitSpots(hollow, eyeAt.x, eyeAt.z);
    const foot = R * (Math.PI - a0);
    const open = R * Math.acos((R - 2) / R);
    near(split[0], foot - open, 1e-6, 'the parting before the eye');
    near(split[1], foot + open, 1e-6, 'the parting past the eye');
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true), 'no picture');
    assert.equal(passes.length, 3, 'drawings of the hall');
    const [turnedPicture, far, all] = passes;
    assert.deepEqual(passes.map((pass) => pass.pick[2]), [3, 1, 0], 'which turning spot each drawing places a point at');
    for (const pass of passes) {
      // Counted from where the line the pass searches begins: WARP.overlap before the glass's own.
      near(pass.pick[0], (split[0] + W.WARP.overlap) / W.WARP.texel, 1e-2, 'the parting, in texels');
      near(pass.pick[1], (split[1] + W.WARP.overlap) / W.WARP.texel, 1e-2, 'the parting, in texels');
      assert.equal(pass.pick[3], 1);
      assert.equal(pass.target, passes[0].target, 'the drawings went into different pictures');
      assert.equal(pass.clear, false, 'a drawing cleared the ones before it');
      assert.equal(pass.on, 1);
    }
    // Where the path is longest the picture is turned round once more: faces as they are.
    assert.deepEqual(passes.map((pass) => pass.turned), [false, true, true]);
    // Only what can turn past the parting is drawn there: the crate by the wall, not the one out in the hall.
    assert.deepEqual([turnedPicture.along, far.along, all.along], [true, true, true], 'the crate by the wall');
    assert.deepEqual([turnedPicture.out, far.out, all.out], [false, false, true], 'the crate out in the hall');
    assert.deepEqual(M.warpStats.second.drawings, 2);
    // Put back as it was.
    assert.ok(out.visible && along.visible);
    assert.equal(renderer.autoClear, true);
    assert.equal(renderer.state.setMaterial, setMaterial);
    assert.equal(scene.matrixWorldAutoUpdate, true);
    assert.equal(W.warpUniforms.uMirrorOn.value, 0);
    // A stationary refresh takes a drawing a frame, all from where the eye stood when it was
    // begun. The drawings gather in the picture's samples; the copy the glass reads is made (as
    // three makes it when a drawing ends, here by the stand-in renderer) only with the last.
    const glass = materials.outer.uniforms;
    const shown = passes[0].target;
    assert.equal(glass.uWarp.value, shown.texture);
    M.MIRROR.secondSpread = true;
    passes.length = 0;
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true));
    assert.deepEqual(passes.map((pass) => pass.pick[2]), [3], 'the first frame\'s drawing');
    assert.deepEqual(passes[0].through, [], 'the picture was copied for the glass before it was whole');
    assert.ok(out.visible && along.visible, 'the hall was not left as found between two drawings');
    assert.equal(renderer.state.setMaterial, setMaterial);
    assert.equal(W.warpUniforms.uMirrorOn.value, 0);
    const moved = owner(at(Math.PI + 0.05, R - 3, 2.3), at(Math.PI + 0.7, R, 2.5));
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true));
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true));
    assert.deepEqual(passes.map((pass) => pass.pick[2]), [3, 1, 0], 'a drawing a frame');
    assert.deepEqual(passes.map((pass) => pass.through), [[], [], ['copy', 'let go']], 'the copy for the glass is made with the last drawing only');
    assert.equal(shown.resolveColorBuffer, true);
    for (const pass of passes) {
      assert.equal(pass.target, shown, 'the drawings went into different pictures');
      assert.ok(new THREE.Vector3().setFromMatrixPosition(pass.camera.matrixWorld).distanceTo(eyeAt) < 1e-9, 'a drawing made from where the eye has moved to');
    }
    assert.deepEqual([passes[0].out, passes[1].out, passes[2].out], [false, false, true], 'the crate out in the hall, a drawing a frame');
    assert.equal(glass.uWarp.value, shown.texture);
    near(glass.uWarpView.value.elements[12], viewOf(camera).elements[12], 1e-9, 'the picture is read as seen from where the pass was begun');
    assert.ok(out.visible && along.visible);
    assert.equal(scene.matrixWorldAutoUpdate, true);
    // Move while a stationary refresh is unfinished, then turn while staying in place.
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true));
    for (const current of [moved, owner(moved.position, at(Math.PI + 0.65, R, 2.5))]) {
      passes.length = 0;
      M.tickMirror(renderer, scene, current, 0);
      assert.ok(glass.uWarpView.value.equals(viewOf(current)), 'glass still showing the previous camera pose');
      assert.deepEqual(passes.map((pass) => pass.pick[2]), [3, 1, 0], 'every reflection from the curved glass in this frame');
    }
    // An unfinished refresh that goes out of view cannot become the first frame on return.
    assert.ok(M.tickMirror(renderer, scene, camera, 0));
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true));
    const above = eyeAt.clone().setY(TOP + 5);
    const away = owner(above, above.clone().add(V(0, 20, 0)));
    assert.equal(M.tickMirror(renderer, scene, away, 0), false);
    passes.length = 0;
    assert.ok(M.tickMirror(renderer, scene, camera, 0));
    assert.deepEqual(passes.map((pass) => pass.pick[2]), [3, 1, 0]);
    renderer.getDrawingBufferSize = (size) => size.set(800, 600);
    passes.length = 0;
    assert.ok(M.tickMirror(renderer, scene, camera, 0));
    assert.deepEqual(glass.uWarpSize.value.toArray(), [800, 600]);
    assert.deepEqual(passes.map((pass) => pass.pick[2]), [3, 1, 0]);
    M.MIRROR.secondSpread = false;
    // Looking straight at the wall from the same place: the glass past the parting is out of view.
    passes.length = 0;
    const straight = owner(eyeAt, at(Math.PI, R, 2.5));
    assert.ok(M.tickMirror(renderer, scene, straight, 0, true));
    // One drawing, of the whole glass from its one end to its other: the glass not parted.
    const whole = [W.WARP.overlap / W.WARP.texel, (W.WARP.overlap + line.length) / W.WARP.texel, 0, 0];
    assert.deepEqual(passes.map((pass) => pass.pick), [whole]);
    assert.equal(M.warpStats.second.drawings, 0);
    // As before, to compare: one drawing, each point at its shortest way, the glass not parted.
    passes.length = 0;
    M.MIRROR.second = false;
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true));
    assert.deepEqual(passes.map((pass) => pass.pick), [whole]);
    assert.deepEqual(passes.map((pass) => pass.turned), [true]);
  } finally {
    Object.assign(M.MIRROR, { warp: kept.warp, warpIdle: kept.idle, warpEvery: kept.every, second: kept.second, warpLeast: kept.least, secondSpread: kept.spread });
    gather.back();
    M.gather.clear();
  }
});

test('a mesh first met in the frame it was added is cut where it stands: its faces across the glass\'s line cut along it', () => {
  const hollow = { ...line, pieces: [{ s0: 0, long: line.length, r: R, at: line.at }] };
  const materials = M.mirrorMaterials(null);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), materials.outer);
  const scene = new THREE.Scene();
  scene.add(sheet);
  M.mirrorGlass({ meshes: [sheet], line: hollow, top: TOP, hide: [] });
  M.mirrorHolograms(() => []);
  // The hall's floor as it is made: a disc lying in its own plane, turned flat and moved under the
  // hall, reaching out past the glass. Its place in the world has not been worked out yet.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 12, 24), new THREE.MeshStandardMaterial());
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const drawn = [];
  const { renderer } = warpRenderer((seen) => { if (seen === scene) drawn.push(floor.geometry); });
  const kept = { warp: M.MIRROR.warp, idle: M.MIRROR.warpIdle, every: M.MIRROR.warpEvery, cull: M.MIRROR.warpCull };
  Object.assign(M.MIRROR, { warp: true, warpIdle: 1, warpEvery: 1, warpCull: false });
  const gather = GATHER_ON();
  try {
    const camera = owner(V(0, 2.3, -(R - 6)), V(0, 2.5, -R));
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true), 'no picture');
    const cut = drawn[drawn.length - 1];
    assert.notEqual(cut, floor.geometry, 'the floor was drawn uncut');
    const depth = W.lineDepth(hollow);
    const position = cut.attributes.position;
    const index = cut.index;
    let across = 0;
    let longest = 0;
    let nearGlass = 0;
    const corner = (i) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i)).applyMatrix4(floor.matrixWorld);
    for (let i = 0; i + 2 < index.count; i += 3) {
      const face = [corner(i), corner(i + 1), corner(i + 2)];
      // Only before the glass the eye faces: past the line's ends there is no glass to cut along.
      if (face.some((p) => p.z > -20)) continue;
      const depths = face.map((p) => depth(p.x, p.z));
      if (Math.min(...depths) < -0.05 && Math.max(...depths) > 0.05) across += 1;
      longest = Math.max(longest, face[0].distanceTo(face[1]), face[1].distanceTo(face[2]), face[2].distanceTo(face[0]));
      // By the glass: in bands along it, each short toward it.
      if (Math.min(...depths) > 0 && Math.max(...depths) < 0.6) { nearGlass += 1; assert.ok(Math.max(...depths) - Math.min(...depths) < 0.4, 'a face by the glass ' + (Math.max(...depths) - Math.min(...depths)) + ' m deep'); }
    }
    assert.equal(across, 0, 'faces left across the glass\'s line');
    assert.ok(longest <= 2.5 + 1e-6, 'a face ' + longest + ' m long');
    assert.ok(nearGlass > 50, 'no faces by the glass: ' + nearGlass);
    assert.equal(scene.matrixWorldAutoUpdate, true);
  } finally {
    Object.assign(M.MIRROR, { warp: kept.warp, warpIdle: kept.idle, warpEvery: kept.every, warpCull: kept.cull });
    gather.back();
    M.gather.clear();
  }
});

test('the mirror renders hall labels with the current view and keeps overlay masks out', () => {
  const hollow = { ...line, pieces: [{ s0: 0, long: line.length, r: R, at: line.at }] };
  const materials = M.mirrorMaterials(null);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), materials.outer);
  const scene = new THREE.Scene();
  scene.add(sheet);
  M.mirrorGlass({ meshes: [sheet], line: hollow, top: TOP, hide: [] });
  M.mirrorHolograms(() => []);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.6), new THREE.MeshBasicMaterial());
  banner.layers.set(2);
  banner.position.set(0, 12, -R + 10);
  const overlay = banner.clone();
  overlay.layers.set(3);
  scene.add(banner, overlay);
  const seenMasks = [];
  const seenGeoms = [];
  const { renderer } = warpRenderer((seen, cam) => {
    if (seen === scene) {
      seenMasks.push(cam.layers.mask);
      seenGeoms.push([banner.geometry, overlay.geometry]);
    }
  });
  const kept = { warp: M.MIRROR.warp, idle: M.MIRROR.warpIdle, every: M.MIRROR.warpEvery, cull: M.MIRROR.warpCull };
  Object.assign(M.MIRROR, { warp: true, warpIdle: 1, warpEvery: 1, warpCull: false });
  const gather = GATHER_ON();
  try {
    const camera = owner(V(0, 2.3, -(R - 6)), V(0, 2.5, -R));
    camera.layers.enable(3);
    assert.ok(M.tickMirror(renderer, scene, camera, 0, true), 'no picture');
    assert.ok(seenMasks.length > 0, 'no scene draw recorded');
    for (const mask of seenMasks) {
      assert.ok(mask & (1 << 2), 'missing hall labels in the reflection');
      assert.equal(mask & (1 << 3), 0, 'overlay mask entered the reflection');
    }
    for (const [labelGeometry, overlayGeometry] of seenGeoms) {
      assert.notEqual(labelGeometry, banner.geometry);
      assert.equal(overlayGeometry, overlay.geometry);
    }
    assert.equal(camera.layers.mask, 1 | (1 << 3));
  } finally {
    Object.assign(M.MIRROR, { warp: kept.warp, warpIdle: kept.idle, warpEvery: kept.every, warpCull: kept.cull });
    gather.back();
    M.gather.clear();
  }
});

test('if the warp pass throws mid-draw, uMirrorOn and all scene/camera/renderer state are restored cleanly', () => {
  const hollow = { ...line, pieces: [{ s0: 0, long: line.length, r: R, at: line.at }] };
  const materials = M.mirrorMaterials(null);
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(3, 3.4), materials.outer);
  const prop = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial());
  prop.position.set(0, 1, -R + 8);
  const scene = new THREE.Scene();
  scene.add(sheet, prop);
  M.mirrorGlass({ meshes: [sheet], line: hollow, top: TOP, hide: [] });
  M.mirrorHolograms(() => []);
  const { renderer } = warpRenderer((seen) => {
    if (seen === scene) throw new Error('simulated draw failure');
  });
  renderer.autoClear = true;
  const setMaterial = renderer.state.setMaterial;
  const kept = { warp: M.MIRROR.warp, idle: M.MIRROR.warpIdle, every: M.MIRROR.warpEvery, cull: M.MIRROR.warpCull };
  Object.assign(M.MIRROR, { warp: true, warpIdle: 1, warpEvery: 1, warpCull: false });
  const gather = GATHER_ON();
  try {
    const camera = owner(V(0, 2.3, -(R - 6)), V(0, 2.5, -R));
    camera.layers.enable(2);
    assert.throws(() => M.tickMirror(renderer, scene, camera, 0, true), /simulated draw failure/);
    assert.equal(W.warpUniforms.uMirrorOn.value, 0, 'uMirrorOn stayed stuck on after throw');
    assert.equal(materials.outer.uniforms.uSelf.value, 0, 'uSelf stayed stuck on after throw');
    assert.equal(camera.layers.mask & (1 << 2), 1 << 2, 'camera layer 2 was not restored after throw');
    assert.equal(scene.matrixWorldAutoUpdate, true, 'scene.matrixWorldAutoUpdate was not restored');
    assert.equal(renderer.autoClear, true, 'renderer.autoClear was not restored');
    assert.equal(renderer.state.setMaterial, setMaterial, 'renderer.state.setMaterial was not restored');
    assert.equal(prop.visible, true, 'prop visibility was not restored');
    assert.ok(!scene.children.includes(M.gather.group), 'gather.group stayed attached to scene');
  } finally {
    Object.assign(M.MIRROR, { warp: kept.warp, warpIdle: kept.idle, warpEvery: kept.every, warpCull: kept.cull });
    gather.back();
    M.gather.clear();
  }
});

test('each side of the hangar entrance searches the glass in view on its own side of the opening', async () => {
  const { glassLine } = await import('./bays.js');
  const line = glassLine({ terrace: { r0: 50 } });
  const scene = new THREE.Scene();
  M.mirrorMaterials(null);
  M.mirrorGlass({ line, top: 5.6 });
  M.mirrorHolograms(() => []);
  const windows = [];
  const maps = [];
  const { renderer } = warpRenderer((drawn, camera, target) => {
    const { x, y } = W.warpUniforms.uMirrorWin.value;
    const span = [x * W.WARP.texel, y * W.WARP.texel];
    if (drawn === scene) windows.push(span);
    else if (target?.width === W.WARP.map[0] && target.height === W.WARP.map[1]) maps.push(span);
  });
  for (const side of [1, -1]) {
    const corner = line.pieces[side > 0 ? 1 : 3];
    const [x, z] = corner.at(corner.long / 2);
    const camera = owner(V(x + side * 1.5, 2.3, z - 10), V(x, 2.1, z));
    camera.aspect = 2.125;
    camera.updateProjectionMatrix();
    windows.length = 0;
    maps.length = 0;
    assert.ok(M.tickMirror(renderer, scene, camera, 0));
    assert.ok(M.mirrorMaterials().outer.uniforms.uWarpView.value.equals(viewOf(camera)), 'published on the moving frame');
    assert.deepEqual(windows, maps, 'geometry must use the same search as its lookup map');
    assert.ok(windows.some(([lo]) => lo < 12));
    assert.ok(windows.some(([, hi]) => hi > line.length - 12));
    assert.ok(windows.every(([lo, hi]) => hi - lo < line.length / 2), 'a single search crossed the unseen back of the gallery');
  }
});

test('a point whose place in the glass lies just past the glass\'s end still has one there, so a face the end cuts is drawn up to it', async () => {
  const { glassLine } = await import('./bays.js');
  const line = glassLine({ terrace: { r0: 50 } });
  const scene = new THREE.Scene();
  M.mirrorMaterials(null);
  M.mirrorGlass({ line, top: 5.6 });
  M.mirrorHolograms(() => []);
  let pass = null;
  const { renderer } = warpRenderer((drawn) => {
    if (drawn !== scene) return;
    const u = W.warpUniforms;
    pass = { win: u.uMirrorWin.value.toArray(), pick: u.uMirrorPick.value.toArray(), rows: u.uMirrorLine.value.image.data };
  });
  const past = W.WARP.overlap / W.WARP.texel;
  const length = line.length / W.WARP.texel;
  for (const side of [1, -1]) {
    // In the lane by one end of the glass, looking at that end.
    const [x, z] = line.at(side > 0 ? 0 : line.length);
    const camera = owner(V(-side * 6, 2.3, z - 7), V(x, 2.1, z - 2));
    pass = null;
    assert.ok(M.tickMirror(renderer, scene, camera, 0), 'no picture');
    assert.deepEqual(pass.pick.slice(2), [0, 0], 'one drawing, not parted');
    near(pass.pick[0], past, 1e-6, 'the glass\'s own first end');
    near(pass.pick[1], past + length, 1e-6, 'the glass\'s own last end');
    // The search as the shader makes it, over the line the pass was given.
    const row = (f) => Array.from(pass.rows.subarray(f * 4, f * 4 + 4));
    const searched = {
      length: (pass.win[2] - 1) * W.WARP.texel,
      at: (s) => {
        const i = Math.min(Math.floor(s / W.WARP.texel), pass.win[2] - 2);
        const [a, b] = [row(i), row(i + 1)];
        return a.map((v, k) => v + (b[k] - v) * (s / W.WARP.texel - i));
      },
    };
    const e = [camera.position.x, camera.position.z];
    // Each point stands in the lane's middle; its place is on the straight wall between it and the eye.
    for (const [away, beyond] of [[-4, false], [11, true]]) {
      const p = [0, z + away];
      const [spot] = W.turnSpot(searched, e, p, pass.win.slice(0, 2), pass.pick.slice(0, 3), false);
      assert.ok(spot >= 0, `the point ${away} m from the end has no place`);
      const from = Math.abs(x - e[0]);
      const at = e[1] + ((p[1] - e[1]) * from) / (from + Math.abs(x - p[0]));
      const want = side > 0 ? past + (z - at) / W.WARP.texel : past + length - (z - at) / W.WARP.texel;
      near(spot, want, 0.5, 'its place, in texels');
      assert.equal(side > 0 ? spot < past : spot > past + length, beyond, 'which side of the glass\'s end it lies');
    }
  }
});
