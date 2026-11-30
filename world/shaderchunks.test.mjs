// Checks that every shader of three's own still compiles its names once the warp pass has patched
// three's shared chunks (warp.js patchChunks). The patches make a chunk call or read what the pass
// declares (mirrorWarp, uMirrorOn and the rest), and the declarations ride in on another chunk; a
// shader that includes the first without the second does not compile, and what it draws is gone
// without a word. That happened to three's sky box: it places its corners with project_vertex and
// declares no clipping planes, so the hangar's sky was not drawn, and the clear colour showed in
// its place: black, or white in any frame that drew the shadows again (three's shadow pass leaves
// the clear colour white), which is every frame of a take-off.
//
//   node --test world/shaderchunks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const W = await import('./warp.js');

// What the pass adds to a shader, each with the line that declares it.
const NAMES = {
  mirrorWarp: /\bvec4\s+mirrorWarp\s*\(/,
  mirrorPath: /\bfloat\s+mirrorPath\s*;/,
  uMirrorOn: /\buniform\s+float\s+uMirrorOn\s*;/,
  uMirrorMap: /\buniform\s+sampler2D\s+uMirrorMap\s*;/,
  vMirrorOk: /\bvarying\s+vec2\s+vMirrorOk\s*;/,
  uMirrorPick: /\buniform\s+vec4\s+uMirrorPick\s*;/,
  vMirrorEye: /\bvarying\s+vec3\s+vMirrorEye\s*;/,
  vMirrorSeer: /\bvarying\s+vec3\s+vMirrorSeer\s*;/,
};

// A shader with its includes laid in, as three lays them in.
function whole(text, depth = 0) {
  assert.ok(depth < 16, 'includes nested without end');
  return text.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (all, name) => {
    assert.ok(THREE.ShaderChunk[name] !== undefined, 'no chunk named ' + name);
    return whole(THREE.ShaderChunk[name], depth + 1);
  });
}

// The lines of a shader the compiler reads, as far as the pass's own switches (MIRROR_...) decide
// it; a branch on anything else is kept whole, both ways.
function read(text) {
  const defined = new Set();
  const stack = [];                                 // one entry an open #if: null when not the pass's own, else whether its branch is read
  const kept = [];
  const live = () => stack.every((entry) => entry !== false);
  for (const line of text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n')) {
    const code = line.replace(/\/\/.*$/, '');
    const directive = /^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(code);
    if (!directive) {
      if (live()) kept.push(code);
      continue;
    }
    const [, word, rest] = directive;
    const name = /^(MIRROR_\w+)$/.exec(rest)?.[1];
    if (word === 'ifdef' || word === 'ifndef') stack.push(name ? (word === 'ifdef') === defined.has(name) : null);
    else if (word === 'if') stack.push(null);
    else if (word === 'else') {
      if (stack[stack.length - 1] !== null) stack[stack.length - 1] = !stack[stack.length - 1];
    } else if (word === 'endif') stack.pop();
    else if (word === 'define' && live()) {
      const made = /^(MIRROR_\w+)\b/.exec(rest)?.[1];
      if (made) defined.add(made);
    }
  }
  assert.equal(stack.length, 0, 'an #if left open');
  return kept.join('\n');
}

// The names of the pass a shader uses before it declares them (or without declaring them at all).
function undeclared(text) {
  const code = read(whole(text));
  const missing = [];
  for (const [name, declared] of Object.entries(NAMES)) {
    const used = new RegExp('\\b' + name + '\\b').exec(code);
    if (!used) continue;
    const at = declared.exec(code);
    if (!at || at.index > used.index) missing.push(name);
  }
  return missing;
}

test('the reader follows the pass\'s own switches and no others', () => {
  assert.deepEqual(undeclared('void main() { gl_Position = mirrorWarp( a, b ); }'), ['mirrorWarp']);
  assert.deepEqual(undeclared('#ifdef MIRROR_DECL\nvoid main() { gl_Position = mirrorWarp( a, b ); }\n#endif'), []);
  assert.deepEqual(undeclared('#define MIRROR_DECL\n#ifdef MIRROR_DECL\nx = uMirrorOn;\n#else\ny = 1.0;\n#endif'), ['uMirrorOn']);
  assert.deepEqual(undeclared('#ifdef USE_FOG\nx = uMirrorOn;\n#endif'), ['uMirrorOn'], 'a branch on three\'s own switch is read');
  assert.deepEqual(undeclared('uniform float uMirrorOn; // uMirrorOn\nx = uMirrorOn;'), []);
  assert.deepEqual(undeclared('// vMirrorOk is how far\nvarying vec2 vMirrorOk;'), [], 'a comment is not a use');
});

test('every shader of three\'s own declares what the warp\'s patches make it use', () => {
  W.patchChunks();
  const bad = [];
  for (const [name, lib] of Object.entries(THREE.ShaderLib)) {
    for (const stage of ['vertexShader', 'fragmentShader']) {
      const missing = undeclared(lib[stage]);
      if (missing.length) bad.push(name + ' ' + stage + ': ' + missing.join(', '));
    }
  }
  assert.deepEqual(bad, [], 'shaders that would not compile');
});

test('three\'s sky box, which declares none of the pass, places its corners as three wrote it', () => {
  W.patchChunks();
  for (const name of ['backgroundCube', 'cube', 'equirect']) {
    const code = read(whole(THREE.ShaderLib[name].vertexShader));
    assert.ok(!/mirrorWarp/.test(code), name + ' calls the move');
    assert.ok(code.includes('gl_Position = projectionMatrix * mvPosition;'), name + ' no longer places its corners');
  }
  // One that takes the declarations is moved: a mesh in the hall.
  const lit = read(whole(THREE.ShaderLib.standard.vertexShader));
  assert.ok(lit.includes('gl_Position = projectionMatrix * mirrorWarp( mvPosition, mirrorPath );'), 'a lit mesh is not moved');
  assert.ok(!lit.includes('gl_Position = projectionMatrix * mvPosition;'), 'a lit mesh is placed twice');
});
