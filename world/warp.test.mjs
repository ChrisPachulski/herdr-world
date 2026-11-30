// Checks on the warp pass's own parts (warp.js): faces cut finer for it, each corner kept with all
// it carries and shared middles made once; the glass's line laid in a texture texel by texel; three's
// shaders and the hall's own made to move their points into the glass, a sprite by its middle; and
// the materials it can draw told apart from those it cannot. And what the hollow glass shows more
// than once: where the glass is parted for the eye, and each drawing's turning spot for a point
// (the search as the shader makes it), against every turning spot found by a fine search.
//
//   node --test world/warp.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const W = await import('./warp.js');

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not within ${tol} of ${b}`);
// One face's corners (world) from a cut geometry, three at a time.
function faces(geometry, matrix = new THREE.Matrix4()) {
  const position = geometry.attributes.position;
  const index = geometry.index;
  const corner = (i) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(matrix);
  const out = [];
  const count = index ? index.count : position.count;
  for (let i = 0; i + 2 < count; i += 3) out.push([corner(i), corner(i + 1), corner(i + 2)]);
  return out;
}
const area = ([a, b, c]) => b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;

test('a face longer than the limit is cut into faces within it, covering it all, each corner carrying what it carried', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 10, 0, 0, 0, 0, 10], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
  const made = W.finer(geometry, new THREE.Matrix4(), () => 2.5);
  assert.ok(made, 'not cut');
  const cut = faces(made);
  for (const [a, b, c] of cut) for (const d of [a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)]) assert.ok(d <= 2.5 + 1e-9, `an edge of ${d} m`);
  near(cut.reduce((sum, f) => sum + area(f), 0), 50, 1e-6, 'the area covered');
  // Each corner's uv is where it stands on the face: its share of the way along each side.
  const uv = made.attributes.uv;
  const position = made.attributes.position;
  for (let v = 0; v < position.count; v += 1) {
    near(uv.getX(v), position.getX(v) / 10, 1e-6, 'u');
    near(uv.getY(v), position.getZ(v) / 10, 1e-6, 'v');
  }
  // A middle shared by two faces is one corner: fewer corners than three a face.
  assert.ok(position.count < cut.length * 3 / 2, `${position.count} corners for ${cut.length} faces`);
});

test('faces are measured where they stand, nothing is cut that needs no cutting, and each material keeps its own faces', () => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1.5, 0, 0, 0, 0, 1.5, 5, 0, 5, 6, 0, 5, 5, 0, 6], 3));
  assert.equal(W.finer(geometry, new THREE.Matrix4(), () => 2.5), null, 'small faces were cut');
  // Twice as large where it stands: its 2.1 m side, 4.2 m there, is cut.
  const big = W.finer(geometry, new THREE.Matrix4().makeScale(2, 2, 2), () => 2.5);
  assert.ok(big, 'a face 4.2 m across where it stands was not cut');
  geometry.addGroup(0, 3, 1);
  geometry.addGroup(3, 3, 0);
  const made = W.finer(geometry, new THREE.Matrix4().makeScale(2, 2, 2), () => 2.5);
  assert.deepEqual(made.groups.map((g) => g.materialIndex), [1, 0]);
  const [first, second] = made.groups;
  assert.equal(first.start, 0);
  assert.equal(second.start, first.count);
  assert.equal(first.count + second.count, made.index.count);
  // The first group holds the first face's pieces only (within 3 m of the middle where it stands),
  // the second the other's (10 m out and more).
  const all = faces(made, new THREE.Matrix4().makeScale(2, 2, 2));
  for (const [k, f] of all.entries()) for (const p of f) assert.equal(p.x <= 3 + 1e-9, k < first.count / 3, 'a face in the other group');
});

test('the glass\'s line is laid in its texture every WARP.texel metres along it, with its normal', () => {
  const R = 40;
  const line = { length: 30, at: (s) => [R * Math.sin(s / R), R * Math.cos(s / R), -Math.sin(s / R), -Math.cos(s / R)] };
  const { texture, count } = W.lineTexture(line);
  assert.equal(count, Math.ceil(30 / W.WARP.texel) + 1);
  const data = texture.image.data;
  for (const i of [0, 1, 17, count - 2, count - 1]) {
    const want = line.at(Math.min(i * W.WARP.texel, line.length));
    want.forEach((v, k) => near(data[i * 4 + k], v, 1e-4, `texel ${i}, part ${k}`));
  }
  assert.ok(texture.image.width === W.WARP.width && texture.image.height * W.WARP.width >= count);
});

test('three\'s shaders move each point into the glass where they place it, a sprite by its middle, once however often asked', () => {
  W.patchChunks();
  const C = THREE.ShaderChunk;
  const project = C.project_vertex;
  assert.ok(project.includes('mirrorWarp( mvPosition, mirrorPath )'));
  const sprite = THREE.ShaderLib.sprite.vertexShader;
  const moved = sprite.indexOf('mirrorWarp( mvPosition, mirrorPath )');
  assert.ok(moved > 0 && moved < sprite.indexOf('mvPosition.xy += rotatedPosition'), 'the sprite\'s corners are laid out before its middle is moved');
  assert.ok(C.clipping_planes_fragment.startsWith('if ( uMirrorOn > 0.5'), 'the pass\'s cut is not first in the fragment');
  W.patchChunks();
  assert.equal(C.project_vertex, project, 'patched twice');
  assert.equal(THREE.ShaderLib.sprite.vertexShader, sprite, 'the sprite patched twice');
});

test('a shader of the hall\'s own is made to move its points when it places them in view space, and is left alone otherwise', () => {
  const made = W.warpShader('void main() {\n  vec4 mv = modelViewMatrix * vec4( position, 1.0 );\n  gl_Position = projectionMatrix * mv;\n}', 'void main() {\n  gl_FragColor = vec4( 1.0 );\n}');
  assert.ok(made.vertex.includes('gl_Position = projectionMatrix * mirrorWarp( mv, mirrorPath );'));
  assert.ok(/void main\(\) \{\s*if \( uMirrorOn > 0.5/.test(made.fragment), 'the cut is not first in its fragment shader');
  assert.equal(W.warpShader('void main() { gl_Position = vec4( position, 1.0 ); }', 'void main() {}'), null);
});

test('the materials the pass can draw take its values; one it cannot draw is told so', () => {
  assert.equal(W.hookMaterial(new THREE.RawShaderMaterial({ vertexShader: '', fragmentShader: '' })), false);
  const own = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'void main() { gl_FragColor = vec4( 1.0 ); }' });
  assert.equal(W.hookMaterial(own), true);
  assert.equal(own.uniforms.uMirrorOn, W.warpUniforms.uMirrorOn, 'the shared value was copied, not shared');
  const unmovable = new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4( position, 1.0 ); }', fragmentShader: 'void main() {}' });
  assert.equal(W.hookMaterial(unmovable), false);
  const standard = new THREE.MeshStandardMaterial();
  standard.customProgramCacheKey = () => 'its own';
  let before = 0;
  standard.onBeforeCompile = () => { before += 1; };
  assert.equal(W.hookMaterial(standard), true);
  assert.equal(standard.customProgramCacheKey(), 'its own', 'its program cache key was changed');
  const shader = { uniforms: {} };
  standard.onBeforeCompile(shader, null);
  assert.equal(before, 1, 'its own step before compiling was lost');
  assert.equal(shader.uniforms.uMirrorWin, W.warpUniforms.uMirrorWin);
  assert.equal(W.hookMaterial(standard), true, 'asked again');
  // A material that came with a step of its own is known as such; a plain one is not.
  assert.equal(W.ownShader(standard), true);
  const plain = new THREE.MeshStandardMaterial();
  assert.equal(W.hookMaterial(plain), true);
  assert.equal(W.ownShader(plain), false);
});

// A hall like the hangar's in plan: one hollow arc of glass about (0, -88), from a lane's width one
// side of the far end round to the other, facing its middle.
function hall(R = 58.5, gap = 0.25) {
  const long = R * (2 * Math.PI - 2 * gap);
  const at = (s) => { const a = gap + Math.min(long, Math.max(0, s)) / R; return [R * Math.sin(a), -88 + R * Math.cos(a), -Math.sin(a), -Math.cos(a)]; };
  return { length: long, pieces: [{ s0: 0, long, r: R, at }], at, R, gap };
}
// A point "along" metres round the wall from the bearing "from" and "depth" metres in from it.
const inHall = (line, from, along, depth) => { const a = from + along / line.R; return [(line.R - depth) * Math.sin(a), -88 + (line.R - depth) * Math.cos(a)]; };
// Every turning spot of p for the eye e between two places along the line (metres), by a fine
// search: [metres along, 1 where the path is shortest or -1 where it is longest].
function turnings(line, e, p, from, to) {
  const turn = (s) => {
    const [x, z, nx, nz] = line.at(s);
    const a = Math.hypot(e[0] - x, e[1] - z);
    const b = Math.hypot(p[0] - x, p[1] - z);
    return nz * ((e[0] - x) / a + (p[0] - x) / b) - nx * ((e[1] - z) / a + (p[1] - z) / b);
  };
  const out = [];
  const n = 6000;
  let g0 = turn(from);
  for (let i = 1; i <= n; i += 1) {
    const s = from + ((to - from) * i) / n;
    const g = turn(s);
    if ((g < 0) !== (g0 < 0)) {
      let a = s - (to - from) / n;
      let b = s;
      let ga = g0;
      for (let k = 0; k < 40; k += 1) { const m = (a + b) / 2; const gm = turn(m); if ((gm < 0) === (ga < 0)) { a = m; ga = gm; } else b = m; }
      out.push([(a + b) / 2, g0 < 0 ? 1 : -1]);
    }
    g0 = g;
  }
  return out;
}
// The eye 1.5 m from the wall at the bearing 2.4, the glass searched from 30 m before its place
// along the wall to 70 m past it, and the three drawings for it.
function nearWall() {
  const line = hall();
  const bearing = 2.4;
  const e = inHall(line, bearing, 0, 1.5);
  const foot = (bearing - line.gap) * line.R;
  const split = W.splitSpots(line, e[0], e[1]);
  const T = W.WARP.texel;
  const win = [(foot - 30) / T, (foot + 70) / T];
  const pick = (which) => [split[0] / T, split[1] / T, which];
  return { line, bearing, e, foot, split, win, about: pick(0), past: pick(1), left: pick(3), T };
}

test('the glass is parted where the eye\'s line along the wall meets a hollow arc, and nowhere else', () => {
  const { line, e, foot, split } = nearWall();
  const open = Math.acos((line.R - 1.5) / line.R) * line.R;
  near(split[0], foot - open, 1e-6, 'the near end');
  near(split[1], foot + open, 1e-6, 'the far end');
  // The eye's line to each end is square to its line to the arc's middle.
  for (const s of split) {
    const [x, z] = line.at(s);
    near((x - e[0]) * e[0] + (z - e[1]) * (e[1] + 88), 0, 1e-6, 'square to the line to the middle');
  }
  // The arc ending before one of them: that end is open.
  const short = hall(58.5, 0.25);
  const nearEnd = inHall(short, 0.3, 0, 1.5);
  const cut = W.splitSpots(short, nearEnd[0], nearEnd[1]);
  assert.equal(cut[0], -1e9);
  near(cut[1], (0.3 - 0.25) * 58.5 + open, 1e-6, 'the far end, the near one past the arc\'s end');
  // No arc, a straight piece, an arc that bulges toward the hall, the eye outside the arc: not parted.
  assert.deepEqual(W.splitSpots({ length: 30, at: line.at }, e[0], e[1]), [-1e9, 1e9]);
  assert.deepEqual(W.splitSpots({ length: 30, pieces: [{ s0: 0, long: 30, at: (s) => [s, 0, 0, 1] }], at: (s) => [s, 0, 0, 1] }, 3, 4), [-1e9, 1e9]);
  const bulge = { s0: 0, long: 30, r: 58.5, at: (s) => { const [x, z, nx, nz] = line.at(s); return [x, z, -nx, -nz]; } };
  assert.deepEqual(W.splitSpots({ length: 30, pieces: [bulge], at: bulge.at }, e[0], e[1]), [-1e9, 1e9]);
  assert.deepEqual(W.splitSpots(line, 0, 40), [-1e9, 1e9]);
});

test('a point along the wall turns three times on the hollow glass, and each drawing places it at its own; a point out in the hall turns once, in the first drawing only', () => {
  const { line, bearing, e, foot, split, win, about, past, left, T } = nearWall();
  for (const [along, depth] of [[45, 0.5], [45, 1], [45, 2], [60, 1], [60, 3], [30, 1.4]]) {
    const p = inHall(line, bearing, along, depth);
    const all = turnings(line, e, p, foot - 30, foot + 70);
    assert.deepEqual(all.map((t) => t[1]), [1, -1, 1], along + ' m along, ' + depth + ' m in: not three turning spots');
    assert.ok(all[0][0] < split[1] && all[2][0] > split[1], 'the two shortest ways do not lie either side of the parting');
    const [a, x, f] = [about, left, past].map((pick) => W.turnSpot(line, e, p, win, pick));
    near(a[0] * T, all[0][0], 2e-3, 'the spot about the eye');
    near(x[0] * T, all[1][0], 2e-3, 'the spot between');
    near(f[0] * T, all[2][0], 2e-3, 'the spot past the parting');
    assert.deepEqual([a[2], x[2], f[2]], [1, -1, 1]);
    assert.ok(a[1] > 0 && x[1] > 0 && f[1] > 0, 'a turning spot cut away: ' + [a[1], x[1], f[1]]);
    // The one between closes up with one of its neighbours first: its cut is the lesser of theirs.
    near(x[1], Math.min(a[1], f[1]), 2e-3, 'the cut of the spot between');
  }
  for (const [along, depth] of [[10, 5], [45, 12], [-20, 8], [5, 0.3]]) {
    const p = inHall(line, bearing, along, depth);
    const all = turnings(line, e, p, foot - 30, foot + 70);
    assert.equal(all.length, 1);
    const [a, x, f] = [about, left, past].map((pick) => W.turnSpot(line, e, p, win, pick));
    near(a[0] * T, all[0][0], 2e-3, 'the one spot');
    assert.ok(a[1] > 0);
    assert.ok(x[0] < 0 || x[1] < 0, 'drawn a second time');
    assert.ok(f[0] < 0 || f[1] < 0 || (f[0] - past[1]) * W.WARP.seam < 0, 'drawn a third time');
  }
});

test('a point\'s one turning spot is drawn by the drawing whose stretch of glass it lies in, and both find it where the stretches meet', () => {
  const { line, bearing, e, foot, split, win, about, past, T } = nearWall();
  // 20 m along the wall, moving in from it: the spot runs back through the parting.
  let before = 0;
  let after = 0;
  for (let depth = 0.3; depth <= 2; depth += 0.02) {
    const p = inHall(line, bearing, 20, depth);
    const all = turnings(line, e, p, foot - 30, foot + 70);
    assert.equal(all.length, 1);
    if (Math.abs(all[0][0] - split[1]) >= 3) continue;
    const a = W.turnSpot(line, e, p, win, about);
    const f = W.turnSpot(line, e, p, win, past);
    const inAbout = all[0][0] <= split[1];
    near(a[0] * T, all[0][0], 2e-3, 'the first drawing\'s spot');
    near(f[0] * T, all[0][0], 2e-3, 'the second drawing\'s spot');
    // Each one's cut at the meeting is the other's turned about: what one leaves the other draws.
    const seamA = Math.min(a[1], (about[1] - a[0]) * W.WARP.seam);
    const seamF = Math.min(f[1], (f[0] - past[1]) * W.WARP.seam);
    assert.equal(seamA > 0, inAbout, 'the first drawing ' + depth.toFixed(2) + ' m in');
    assert.equal(seamF > 0, !inAbout, 'the second drawing ' + depth.toFixed(2) + ' m in');
    near(about[1] - a[0], -(f[0] - past[1]), 0.05, 'how far inside the one stretch and outside the other, in texels');
    if (inAbout) before += 1; else after += 1;
  }
  assert.ok(before > 2 && after > 2, 'the spot did not cross the parting: ' + before + ' before, ' + after + ' after');
});

test('where two turning spots close up the two drawings end on one line: their cuts fall to nothing together and go on below it', () => {
  const { line, bearing, e, foot, win, left, past, T } = nearWall();
  // 60 m along the wall, moving in from it: the spot past the parting and the one between close up.
  let last = null;
  let crossed = false;
  for (let depth = 3; depth <= 6; depth += 0.05) {
    const p = inHall(line, bearing, 60, depth);
    const count = turnings(line, e, p, foot - 30, foot + 70).length;
    const x = W.turnSpot(line, e, p, win, left);
    const f = W.turnSpot(line, e, p, win, past);
    if (x[1] < -W.WARP.ghost || f[1] < -W.WARP.ghost || x[0] < 0 || f[0] < 0) break;
    near(x[1], f[1], 4e-3, 'the two cuts ' + depth.toFixed(2) + ' m in');
    const all = turnings(line, e, p, foot - 30, foot + 70);
    // Drawn only where it turns, and wherever the two spots are still a few samples of the search apart.
    if (x[1] > 0) assert.equal(count, 3, 'the spot between drawn ' + depth.toFixed(2) + ' m in, where the point turns ' + count + ' times');
    if (count === 3 && all[2][0] - all[1][0] > 5) assert.ok(x[1] > 0, 'the spot between cut away ' + depth.toFixed(2) + ' m in, its neighbour ' + (all[2][0] - all[1][0]).toFixed(1) + ' m off');
    if (last !== null) assert.ok(x[1] <= last + 1e-4, 'the cut rose again');
    if (x[1] <= 0) {
      crossed = true;
      // Placed where the two closed up: by the same spot of the glass, both.
      near(x[0] * T, f[0] * T, 1.5, 'where the two are placed once closed up');
      assert.equal(x[2], 0);
    }
    last = x[1];
  }
  assert.ok(crossed, 'the two never closed up');
});

test('with the glass not parted each point is placed once, at its shortest way, as before', () => {
  const { line, bearing, e, foot, win, T } = nearWall();
  const way = (p, s) => { const [x, z] = line.at(s); return Math.hypot(e[0] - x, e[1] - z) + Math.hypot(p[0] - x, p[1] - z); };
  for (const [along, depth] of [[45, 0.5], [45, 2], [60, 3], [10, 5], [-20, 8]]) {
    const p = inHall(line, bearing, along, depth);
    const all = turnings(line, e, p, foot - 30, foot + 70);
    const shortest = all.slice().sort((a, b) => way(p, a[0]) - way(p, b[0]))[0];
    const got = W.turnSpot(line, e, p, win, W.PICK_NONE, false);
    near(got[0] * T, shortest[0], 2e-3, 'the spot ' + along + ' m along');
  }
  // No turning spot in the glass searched: none given, where the parted drawings place it at the end.
  const p = inHall(line, bearing, 45, 0.5);
  const narrow = [(foot + 50) / T, (foot + 60) / T];
  assert.equal(W.turnSpot(line, e, p, narrow, W.PICK_NONE, false)[0], -1);
});

test('the shaders carry the drawing\'s pick and both cuts', () => {
  const made = W.warpShader('void main() {\n  vec4 mv = modelViewMatrix * vec4( position, 1.0 );\n  gl_Position = projectionMatrix * mv;\n}', 'void main() {\n  gl_FragColor = vec4( 1.0 );\n}');
  assert.ok(/uniform vec4 uMirrorPick;/.test(made.vertex));
  assert.ok(/varying vec2 vMirrorOk;/.test(made.vertex) && /varying vec2 vMirrorOk;/.test(made.fragment));
  assert.ok(made.fragment.includes('vMirrorOk.x < 0.0 || vMirrorOk.y < - 2e-4'));
  assert.ok(/vec3 mirrorFind\( vec2 e, vec2 p \)/.test(made.vertex));
  const standard = new THREE.MeshStandardMaterial();
  W.hookMaterial(standard);
  const shader = { uniforms: {} };
  standard.onBeforeCompile(shader, null);
  assert.equal(shader.uniforms.uMirrorPick, W.warpUniforms.uMirrorPick);
});

test('how far in front of the glass a place stands is told along straight and arc alike, and past the line\'s ends', () => {
  // A wall along x from 0 to 10 facing +z, then a quarter turn of 2 m bulging toward the hall, as bays.js lays its corners.
  const straight = { s0: 0, long: 10, at: (u) => [u, 0, 0, 1] };
  const corner = { s0: 10, long: Math.PI, r: 2, at: (u) => { const a = u / 2; return [10 + 2 * Math.sin(a), -2 + 2 * Math.cos(a), Math.sin(a), Math.cos(a)]; } };
  const depth = W.lineDepth({ length: 10 + Math.PI, pieces: [straight, corner], at: (s) => (s <= 10 ? straight.at(s) : corner.at(s - 10)) });
  near(depth(4, 1.5), 1.5, 1e-9, 'in front of the wall');
  near(depth(4, -0.7), -0.7, 1e-9, 'behind it');
  near(depth(10 + 3 * Math.SQRT1_2, -2 + 3 * Math.SQRT1_2), 1, 1e-9, 'off the corner');
  near(depth(10 + Math.SQRT1_2, -2 + Math.SQRT1_2), -1, 1e-9, 'inside the corner');
  near(depth(-3, 4), 5, 1e-9, 'past the wall\'s end, in front');
  near(depth(-3, -4), -5, 1e-9, 'past the wall\'s end, behind');
  // The hall's hollow arc: in front is toward its middle.
  const { line } = nearWall();
  const hollow = W.lineDepth(line);
  near(hollow(...inHall(line, 2.4, 0, 1.5)), 1.5, 1e-9, 'in the hall');
  near(hollow(...inHall(line, 2.4, 0, -2)), -2, 1e-9, 'in the gallery');
  assert.equal(W.lineDepth({ length: 5, at: () => [0, 0, 0, 1] }), null);
});

test('a face across the glass\'s line is cut along it: the part in front ends a hair before the line, the part behind a hair behind, and together they cover it', () => {
  const depth = W.lineDepth({ length: 40, pieces: [{ s0: 0, long: 40, at: (u) => [u - 20, 0, 0, 1] }], at: (u) => [u - 20, 0, 0, 1] });
  // A floor from 3 m behind the glass (z < 0) to 5 m in front, with its uv.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-4, 0, -3, 4, 0, -3, 4, 0, 5, -4, 0, -3, 4, 0, 5, -4, 0, 5], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  const made = W.finer(geometry, new THREE.Matrix4(), (p) => Math.min(2.5, 0.3 + 0.5 * Math.abs(depth(p.x, p.z))), depth);
  assert.ok(made, 'not cut');
  const cut = faces(made);
  const hair = W.WARP.hair;
  let front = 0;
  let behind = 0;
  for (const f of cut) {
    const zs = f.map((p) => p.z);
    // No face across the line: all in front of it by a hair or more, or all as far behind.
    assert.ok(Math.min(...zs) >= hair - 1e-6 || Math.max(...zs) <= -hair + 1e-6 || (Math.min(...zs) >= -hair - 1e-6 && Math.max(...zs) <= hair + 1e-6), 'a face from ' + Math.min(...zs) + ' to ' + Math.max(...zs));
    if (Math.min(...zs) >= hair - 1e-6) front += area(f); else if (Math.max(...zs) <= -hair + 1e-6) behind += area(f);
    // Up, as the floor was: its turn kept.
    assert.ok(f[1].clone().sub(f[0]).cross(f[2].clone().sub(f[0])).y < 0 === (new THREE.Vector3(8, 0, 0).cross(new THREE.Vector3(8, 0, 8)).y < 0), 'a face turned over');
  }
  // Together they cover the floor but for the two hairs: every place on it lies in some face.
  const inside = (f, x, z) => {
    const s = (a, b) => (b.x - a.x) * (z - a.z) - (b.z - a.z) * (x - a.x);
    const [u, v, w] = [s(f[0], f[1]), s(f[1], f[2]), s(f[2], f[0])];
    return (u >= -1e-9 && v >= -1e-9 && w >= -1e-9) || (u <= 1e-9 && v <= 1e-9 && w <= 1e-9);
  };
  const bare = [];
  for (let x = -3.95; x < 4; x += 0.1) for (const z of [-2.9, -1.3, -0.4, -0.06, -0.025, 0.025, 0.06, 0.4, 1.3, 2.9, 4.9]) if (!cut.some((f) => inside(f, x, z))) bare.push(x.toFixed(2) + '/' + z);
  assert.deepEqual(bare, [], 'floor left bare');
  near(front, 8 * (5 - hair), 0.05, 'the floor in front');
  near(behind, 8 * (3 - hair), 0.05, 'the floor behind');
  // Finer by the glass: no edge in front longer than its limit where it stands (and a little, for the cut).
  for (const f of cut) {
    const mid = f[0].clone().add(f[1]).add(f[2]).multiplyScalar(1 / 3);
    if (mid.z < hair) continue;
    for (const d of [f[0].distanceTo(f[1]), f[1].distanceTo(f[2]), f[2].distanceTo(f[0])]) assert.ok(d <= 0.3 + 0.5 * mid.z + 0.35, 'an edge of ' + d + ' m ' + mid.z + ' m from the glass');
  }
  // Each new corner carries what the face carried there (one moved a hair off the line, what it carried on it).
  const uv = made.attributes.uv;
  const position = made.attributes.position;
  for (let v = 0; v < position.count; v += 1) {
    near(uv.getX(v), (position.getX(v) + 4) / 8, 1e-5, 'u');
    near(uv.getY(v), (position.getZ(v) + 3) / 8, hair / 8 + 1e-5, 'v');
  }
  // Without the glass's line it is cut by size alone, as before.
  const plain = W.finer(geometry, new THREE.Matrix4(), () => 2.5);
  assert.ok(faces(plain).some((f) => Math.min(...f.map((p) => p.z)) < -0.5 && Math.max(...f.map((p) => p.z)) > 0.5));
});

test('a point at the glass itself has no turning spot at its own place; a hair in front of the glass it has', () => {
  const { line, bearing, e, foot, win, about, past, T } = nearWall();
  // On the glass 30 m along, seen at a slant: its own place is no spot of the far stretch's drawing.
  const on = W.turnSpot(line, e, inHall(line, bearing, 30, 0), win, past);
  assert.ok(on[2] === 0 || Math.abs(on[0] * T - (foot + 30)) > 1, 'placed at itself: ' + on);
  const onHard = W.turnSpot(line, e, inHall(line, bearing, 30, 1e-5), win, W.PICK_NONE, false);
  assert.ok(onHard[0] < 0 || Math.abs(onHard[0] * T - (foot + 30)) > 1, 'placed at itself, a rounding in front: ' + onHard);
  // A hair in front of it, near the eye and far along: turned just before its own place.
  for (const [along, pick] of [[3, about], [30, past]]) {
    const p = inHall(line, bearing, along, W.WARP.hair);
    const got = W.turnSpot(line, e, p, win, pick);
    assert.equal(got[2], 1, 'no spot ' + along + ' m along: ' + got);
    assert.ok(got[0] * T < foot + along && got[0] * T > foot + along - 1, 'the spot ' + along + ' m along: ' + (got[0] * T - foot));
    assert.ok(got[1] > 0);
  }
});

test('two turning spots closer together than the search\'s samples are both found', () => {
  const { line, bearing, e, foot, win, left, past, T } = nearWall();
  // 60 m along the wall, a few centimetres short of where the far spot and the turned one close up.
  let found = 0;
  for (let depth = 4.2; depth <= 4.45; depth += 0.002) {
    const p = inHall(line, bearing, 60, depth);
    const all = turnings(line, e, p, foot - 30, foot + 70);
    if (all.length !== 3 || all[2][0] - all[1][0] > 2 || all[2][0] - all[1][0] < 0.3) continue;
    const x = W.turnSpot(line, e, p, win, left);
    const f = W.turnSpot(line, e, p, win, past);
    near(x[0] * T, all[1][0], 5e-3, 'the turned spot, ' + (all[2][0] - all[1][0]).toFixed(2) + ' m from the far one');
    near(f[0] * T, all[2][0], 5e-3, 'the far spot');
    assert.deepEqual([x[2], f[2]], [-1, 1]);
    assert.ok(x[1] > 0 && f[1] > 0, 'cut away: ' + [x[1], f[1]]);
    found += 1;
  }
  assert.ok(found >= 2, 'no place where the two lie within 2 m of each other: ' + found);
});

test('in front of the glass a face is cut in bands along it, short toward the glass only: fewer than half the faces that cutting it short every way adds', () => {
  const line = hall();
  const depth = W.lineDepth(line);
  // One face of a floor laid as a fan about the hall's middle: 2.3 m wide where it passes under the glass.
  const rim = ([x, z]) => [x * 1.2, 0, -88 + (z + 88) * 1.2];
  const [x0, z0] = line.at(line.length / 2 - 1.15);
  const [x1, z1] = line.at(line.length / 2 + 1.15);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -88, ...rim([x0, z0]), ...rim([x1, z1])], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1], 2));
  const levels = [0.25, 0.56, 0.95, 1.44, 2.05, 2.81, 3.77, 4.96, 6.45, 8.31];
  const faces = (made) => {
    const position = made.attributes.position;
    const list = [];
    for (let i = 0; i < made.index.count; i += 3) list.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, made.index.getX(i + k))));
    return list;
  };
  const plain = faces(W.finer(geometry, new THREE.Matrix4(), () => 2.5, depth));
  const cut = faces(W.finer(geometry, new THREE.Matrix4(), () => 2.5, depth, levels));
  const everyWay = faces(W.finer(geometry, new THREE.Matrix4(), (p) => { const d = depth(p.x, p.z); return d < -0.5 ? 2.5 : Math.min(2.5, 0.25 + 0.25 * Math.abs(d)); }, depth));
  assert.ok(cut.length > plain.length && cut.length - plain.length < (everyWay.length - plain.length) / 2, 'bands add ' + (cut.length - plain.length) + ' faces, cutting short every way ' + (everyWay.length - plain.length));
  let area = 0;
  let byGlass = 0;
  for (const face of cut) {
    const d = face.map((p) => depth(p.x, p.z));
    const lo = Math.min(...d);
    const hi = Math.max(...d);
    area += new THREE.Vector3().crossVectors(face[1].clone().sub(face[0]), face[2].clone().sub(face[0])).length() / 2;
    assert.ok(!(lo < -1e-3 && hi > 1e-3), 'a face left across the glass\'s line');
    for (const level of levels) assert.ok(!(lo < level - 0.02 && hi > level + 0.02), 'a face across the line ' + level + ' m off: ' + lo + ' to ' + hi);
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) assert.ok(face[a].distanceTo(face[b]) <= 2.5 + 1e-6, 'an edge ' + face[a].distanceTo(face[b]) + ' m long');
    if (lo > 0 && hi < 0.26) byGlass += 1;
  }
  assert.ok(byGlass >= 2, 'no band at the glass\'s foot');
  const whole = new THREE.Vector3().crossVectors(new THREE.Vector3(...rim([x0, z0])).setZ(rim([x0, z0])[2] + 88), new THREE.Vector3(...rim([x1, z1])).setZ(rim([x1, z1])[2] + 88)).length() / 2;
  near(area, whole, 0.15, 'the face\'s area (but the hair left out along the line)');
});

test('patched built-in shaders carry valid non-null warp sampler uniforms so unhooked draws never collide with shadow samplers on unit 0', () => {
  W.patchChunks();
  assert.ok(W.warpUniforms.uMirrorMap.value?.isTexture, 'uMirrorMap starts with a texture');
  assert.ok(W.warpUniforms.uMirrorLine.value?.isTexture, 'uMirrorLine starts with a texture');
  for (const name of ['standard', 'physical', 'basic', 'lambert', 'phong', 'sprite']) {
    const uniforms = THREE.ShaderLib[name].uniforms;
    assert.ok(uniforms.uMirrorMap?.value?.isTexture, `${name} missing uMirrorMap texture`);
    assert.ok(uniforms.uMirrorLine?.value?.isTexture, `${name} missing uMirrorLine texture`);
    assert.equal(uniforms.uMirrorOn?.value, 0, `${name} uMirrorOn defaults off`);
  }
});

test('hookMaterial rebinds live warpUniforms on materials that were already compiled before hookMaterial ran', () => {
  W.patchChunks();
  const mat = new THREE.MeshBasicMaterial();
  // Simulate Three.js having compiled the material before hookMaterial ran: renderer.properties
  // holds cloned default uniforms and a cached uniformsList.
  const props = { uniforms: { uMirrorOn: { value: 0 }, uMirrorMap: { value: null } }, uniformsList: ['cached'] };
  const renderer = { properties: { get: (m) => (m === mat ? props : null) } };
  assert.equal(W.hookMaterial(mat, renderer), true);
  assert.equal(props.uniforms.uMirrorOn, W.warpUniforms.uMirrorOn, 'pre-compiled material kept stale uMirrorOn');
  assert.equal(props.uniforms.uMirrorMap, W.warpUniforms.uMirrorMap, 'pre-compiled material kept stale uMirrorMap');
  assert.equal(props.uniformsList, null, 'cached uniformsList was not invalidated');
  // Calling hookMaterial again (e.g. material hooked before compile, then passed renderer later) also heals stale props.
  const mat2 = new THREE.MeshStandardMaterial();
  assert.equal(W.hookMaterial(mat2), true);
  const props2 = { uniforms: { uMirrorOn: { value: 0 } }, uniformsList: ['cached'] };
  const renderer2 = { properties: { get: (m) => (m === mat2 ? props2 : null) } };
  assert.equal(W.hookMaterial(mat2, renderer2), true);
  assert.equal(props2.uniforms.uMirrorOn, W.warpUniforms.uMirrorOn, 'second call did not heal stale uMirrorOn');
  assert.equal(props2.uniformsList, null, 'second call did not invalidate cached uniformsList');
});
