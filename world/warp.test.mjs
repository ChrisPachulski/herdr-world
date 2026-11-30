// Checks on the warp pass's own parts (warp.js): faces cut finer for it, each corner kept with all
// it carries and shared middles made once; the glass's line laid in a texture texel by texel; three's
// shaders and the hall's own made to move their points into the glass, a sprite by its middle; and
// the materials it can draw told apart from those it cannot.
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
