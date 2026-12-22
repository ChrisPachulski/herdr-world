// Compares a model with the one it was packed from: every node by its name, its place in the tree
// and its pivot, every surface by its material, and how far any corner of any triangle has moved,
// turned or changed its shade; a figure's bones, weights and clips, and a model's pictures.
//
//   node world/blender/survives.mjs BEFORE.glb AFTER.glb     one pair
//   node world/blender/survives.mjs --was REF                every .glb of world/ against git's REF
//
// A line for each file, PASS or FAIL; the run ends with status 1 if any is FAIL or none was compared.
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THREE } from '../../storyboard/rig.js';
import { parse, opened } from '../ships/glb.js';

// The most a corner may differ: metres (or a 20000th of the model, if more), degrees, UV, shade of 1.
export const MOST = { move: 0.0006, turn: 0.35, uv: 0.002, shade: 0.004 };
const RIGGED = 0.0002;                              // the most a clip's key, or a bone's hold on a corner, may differ

const documentOf = (bytes) => JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + new DataView(bytes.buffer, bytes.byteOffset).getUint32(12, true))));

// The tree: each node's path by name with its own move, turn and scale; the clips, bones and materials.
function treeOf(bytes) {
  const json = documentOf(bytes);
  const nodes = new Map();
  const visit = (index, above) => {
    const n = json.nodes[index];
    const at = above + '/' + (n.name ?? '');
    nodes.set(at, { t: n.translation ?? [0, 0, 0], r: n.rotation ?? [0, 0, 0, 1], s: n.scale ?? [1, 1, 1], skin: n.skin !== undefined });
    for (const child of n.children ?? []) visit(child, at);
  };
  for (const top of json.scenes[json.scene ?? 0].nodes) visit(top, '');
  return {
    nodes,
    clips: new Map((json.animations ?? []).map((a) => [a.name, a.channels.length])),
    bones: (json.skins ?? []).map((s) => s.joints.map((j) => json.nodes[j].name)),
    materials: (json.materials ?? []).map((m) => m.name),
  };
}

// Every accessor's numbers of a model as three reads them, for what parse() has no use for.
function numbersOf(bytes) {
  const { json, bin } = opened(bytes);
  return (index) => {
    const a = json.accessors[index];
    const Kind = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
    const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const start = (json.bufferViews[a.bufferView].byteOffset ?? 0) + (a.byteOffset ?? 0);
    const list = new Kind(bin.slice(start, start + a.count * width * Kind.BYTES_PER_ELEMENT).buffer);
    const whole = a.normalized ? 2 ** (8 * Kind.BYTES_PER_ELEMENT) - 1 : 1;
    return Array.from({ length: a.count }, (_, i) => Array.from(list.subarray(i * width, (i + 1) * width), (v) => v / whole));
  };
}

// What a figure moves by, and a model's pictures: how they differ, a line for each.
function riggedApart(before, after) {
  const problems = [];
  const [a, b] = [before, after].map((bytes) => ({ of: numbersOf(bytes), ...opened(bytes) }));
  const worst = (p, q) => (p.length === q.length ? p.reduce((most, row, i) => Math.max(most, ...row.map((v, k) => Math.abs(v - q[i][k]))), 0) : Infinity);
  const channel = (m, c, clip) => m.json.nodes[c.target.node].name + ' ' + c.target.path + ' ' + (clip.samplers[c.sampler].interpolation ?? 'LINEAR');
  for (const clip of a.json.animations ?? []) {
    const other = (b.json.animations ?? []).find((c) => c.name === clip.name);
    for (const c of clip.channels) {
      const d = other?.channels.find((each) => channel(b, each, other) === channel(a, c, clip));
      const off = d ? Math.max(...['input', 'output'].map((end) => worst(a.of(clip.samplers[c.sampler][end]), b.of(other.samplers[d.sampler][end])))) : Infinity;
      if (off > RIGGED) problems.push('clip ' + clip.name + ', ' + channel(a, c, clip) + ' is off by ' + off);
    }
  }
  (a.json.skins ?? []).forEach((skin, i) => {
    const off = worst(a.of(skin.inverseBindMatrices), b.of(b.json.skins[i].inverseBindMatrices));
    if (off > 0) problems.push('the bones of skin ' + i + ' are off by ' + off);
  });
  // Each corner's hold: its bones and weights by where it stands and which way it faces, on every skinned surface.
  a.json.meshes.forEach((mesh, m) => mesh.primitives.forEach((p, k) => {
    if (p.attributes.WEIGHTS_0 === undefined) return;
    const q = b.json.meshes[m].primitives[k];
    const read = (model, from) => ['POSITION', 'JOINTS_0', 'WEIGHTS_0'].map((name) => model.of(from.attributes[name]));
    const hold = (ids, shares) => {
      const held = new Map();
      ids.forEach((id, i) => shares[i] > 0 && held.set(id, (held.get(id) ?? 0) + shares[i]));
      return held;
    };
    const cell = 0.002;
    // The most any corner of one is held otherwise than the nearest-held corner of the other in its place.
    const strays = ([at, joints, weights], [at2, joints2, weights2]) => {
      const near = new Map();
      at2.forEach((v, i) => {
        const spot = v.map((x) => Math.floor(x / cell)).join();
        near.set(spot, [...(near.get(spot) ?? []), i]);
      });
      return at.reduce((off, v, i) => {
        const [x, y, z] = v.map((n) => Math.floor(n / cell));
        const mine = hold(joints[i], weights[i]);
        let best = Infinity;
        for (let n = 0; n < 27; n += 1) {
          for (const j of near.get([x + (n % 3) - 1, y + (Math.floor(n / 3) % 3) - 1, z + Math.floor(n / 9) - 1].join()) ?? []) {
            if (span(v, at2[j]) > MOST.move) continue;
            const theirs = hold(joints2[j], weights2[j]);
            best = Math.min(best, Math.max(...[...new Set([...mine.keys(), ...theirs.keys()])].map((id) => Math.abs((mine.get(id) ?? 0) - (theirs.get(id) ?? 0)))));
          }
        }
        return Math.max(off, best);
      }, 0);
    };
    const [mine, theirs] = [read(a, p), read(b, q)];       // both ways: a corner held wrongly may have a twin at a seam
    const off = Math.max(strays(mine, theirs), strays(theirs, mine));
    if (off > RIGGED) problems.push('a corner of ' + mesh.name + ' is held by its bones off by ' + off);
  }));
  const pictures = (m) => (m.json.images ?? []).map((image) => {
    const view = m.json.bufferViews[image.bufferView];
    return image.name + ' ' + createHash('sha256').update(m.bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)).digest('hex');
  });
  if (JSON.stringify(pictures(a)) !== JSON.stringify(pictures(b))) problems.push('the pictures differ');
  return problems;
}

// Every surface's geometries, by the node and the material it is on.
function surfacesOf(bytes) {
  const root = new THREE.Group();
  for (const node of parse(bytes, (m) => ({ name: m.name ?? '' }))) root.add(node);
  const found = new Map();
  root.traverse((child) => {
    if (!child.isMesh) return;
    // A node of several surfaces is a group of its own name's meshes (glb.js parse).
    const node = !child.children.length && child.parent !== root && (child.name === child.parent.name || !child.name) ? child.parent : child;
    const names = [];
    for (let at = node; at !== root; at = at.parent) names.unshift(at.name);
    const key = names.join('/') + ' | ' + child.material.name;
    if (!found.has(key)) found.set(key, []);
    found.get(key).push(child.geometry);
  });
  return found;
}

const span = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const between = (a, b) => (Math.acos(Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1))) * 180) / Math.PI;
const wide = ([a, b, c]) => {
  const [u, v] = [b.map((x, i) => x - a[i]), c.map((x, i) => x - a[i])];
  return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
};

function trianglesOf(geometries) {
  const list = [];
  for (const g of geometries) {
    const { position, normal, uv, uv1, color } = g.attributes;
    const count = g.index ? g.index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      const ids = [0, 1, 2].map((k) => (g.index ? g.index.getX(i + k) : i + k));
      const at = ids.map((k) => [position.getX(k), position.getY(k), position.getZ(k)]);
      list.push({
        at,
        area: wide(at),
        middle: [0, 1, 2].map((d) => (at[0][d] + at[1][d] + at[2][d]) / 3),
        normal: ids.map((k) => [normal.getX(k), normal.getY(k), normal.getZ(k)]),
        uv: ids.map((k) => (uv ? [uv.getX(k), uv.getY(k)] : [0, 0])),
        uv1: ids.map((k) => (uv1 ? [uv1.getX(k), uv1.getY(k)] : [0, 0])),
        shade: ids.map((k) => (color ? color.getX(k) : 1)),
      });
    }
  }
  return list;
}

// How far triangle b, begun at corner `turn`, is from triangle a at its worst corner.
function apart(a, b, turn) {
  const worst = { move: 0, turn: 0, uv: 0, shade: 0 };
  for (let k = 0; k < 3; k += 1) {
    const j = (k + turn) % 3;
    worst.move = Math.max(worst.move, span(a.at[k], b.at[j]));
    worst.turn = Math.max(worst.turn, between(a.normal[k], b.normal[j]));
    for (const uv of ['uv', 'uv1']) worst.uv = Math.max(worst.uv, span(a[uv][k], b[uv][j]) / Math.max(1, Math.abs(a[uv][k][0]), Math.abs(a[uv][k][1])));
    worst.shade = Math.max(worst.shade, Math.abs(a.shade[k] - b.shade[j]));
  }
  return worst;
}

// How two models differ: { problems, nodes, surfaces, triangles, dropped, worst: { move, turn, uv, shade } }.
export function compare(before, after) {
  const problems = [];
  const [was, now] = [treeOf(before), treeOf(after)];
  for (const [at, n] of was.nodes) {
    const m = now.nodes.get(at);
    if (!m) problems.push('node ' + at + ' is gone');
    else if (span(n.t, m.t) > 1e-5 || span(n.s, m.s) > 1e-5 || Math.min(span(n.r, m.r), span(n.r, m.r.map((v) => -v))) > 1e-5) problems.push('node ' + at + ' is off its pivot');
    else if (n.skin !== m.skin) problems.push('node ' + at + ' has lost its skin');
  }
  for (const at of now.nodes.keys()) if (!was.nodes.has(at)) problems.push('node ' + at + ' is new');
  for (const name of was.materials) if (!now.materials.includes(name)) problems.push('material ' + name + ' is gone');
  for (const [name, channels] of was.clips) if (now.clips.get(name) !== channels) problems.push('clip ' + name + ' has ' + now.clips.get(name) + ' tracks, not ' + channels);
  if (JSON.stringify(was.bones) !== JSON.stringify(now.bones)) problems.push('the bones differ');
  const [a, b] = [surfacesOf(before), surfacesOf(after)];
  const worst = { move: 0, turn: 0, uv: 0, shade: 0 };
  let triangles = 0;
  let dropped = 0;
  for (const key of b.keys()) if (!a.has(key)) problems.push('surface ' + key + ' is new');
  for (const [key, geometries] of a) {
    const from = trianglesOf(geometries);
    let size = 0;
    for (const t of from) for (const corner of t.at) for (const v of corner) size = Math.max(size, Math.abs(v));
    const reach = Math.max(MOST.move, size / 20000);
    const cell = reach * 4;
    const spot = (at) => at.map((v) => Math.floor(v / cell));
    const near = new Map();
    const theirs = trianglesOf(b.get(key) ?? []);
    for (const t of theirs) {
      const at = spot(t.middle).join();
      if (!near.has(at)) near.set(at, []);
      near.get(at).push(t);
    }
    // Each triangle takes the closest one of the other model not taken yet, corner for corner.
    for (const t of from) {
      const [x, y, z] = spot(t.middle);
      let best = null;
      for (let i = 0; i < 27; i += 1) {
        for (const other of near.get([x + (i % 3) - 1, y + (Math.floor(i / 3) % 3) - 1, z + Math.floor(i / 9) - 1].join()) ?? []) {
          for (let turn = 0; turn < 3 && !other.taken; turn += 1) {
            const off = apart(t, other, turn);
            const score = off.move / reach + off.turn + off.uv + off.shade;
            if (off.move <= reach && (!best || score < best.score)) best = { score, other, off };
          }
        }
      }
      triangles += 1;
      if (best) {
        best.other.taken = true;
        worst.move = Math.max(worst.move, (best.off.move * MOST.move) / reach);
        worst.uv = Math.max(worst.uv, best.off.uv);
        worst.turn = Math.max(worst.turn, best.off.turn);
        worst.shade = Math.max(worst.shade, best.off.shade);
        continue;
      }
      // Only a triangle that shows nothing may go: a needle with no width.
      const longest = Math.max(span(t.at[0], t.at[1]), span(t.at[1], t.at[2]), span(t.at[2], t.at[0]));
      if (t.area <= longest * reach) dropped += 1;
      else if (problems.length < 20) problems.push('a triangle of ' + key + ' (' + t.area.toExponential(1) + ' m2 at ' + t.middle.map((v) => v.toFixed(3)) + ') is gone');
    }
    const extra = theirs.filter((t) => !t.taken).length;
    if (extra) problems.push(extra + ' triangles of ' + key + ' are new');
  }
  problems.push(...riggedApart(before, after));
  for (const [name, most] of Object.entries(MOST)) if (worst[name] > most) problems.push(name + ' is off by ' + worst[name].toPrecision(3) + ', over ' + most);
  return { problems, nodes: was.nodes.size, surfaces: a.size, triangles, dropped, worst };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const git = (...rest) => execFileSync('git', ['-C', root, ...rest], { maxBuffer: 1 << 28 });
  const models = () => git('ls-tree', '-r', '--name-only', args[1], 'world').toString().split('\n').filter((name) => name.endsWith('.glb'));
  const pairs = args[0] === '--was'
    ? models().map((name) => [name, () => git('show', args[1] + ':' + name), () => readFileSync(path.join(root, name))])
    : args.length === 2 ? [[args[1], () => readFileSync(args[0]), () => readFileSync(args[1])]] : [];
  let failed = 0;
  let nodes = 0;
  for (const [name, a, b] of pairs) {
    const [before, after] = [new Uint8Array(a()), new Uint8Array(b())];
    const { problems, worst, ...told } = compare(before, after);
    nodes += told.nodes;
    if (problems.length) failed += 1;
    console.log((problems.length ? 'FAIL ' : 'PASS ') + name + ': ' + before.length + ' to ' + after.length + ' bytes, ' + told.nodes + ' nodes, ' + told.surfaces + ' surfaces, ' + told.triangles + ' triangles (' + told.dropped + ' without width dropped); at most ' + (worst.move * 1000).toFixed(2) + ' mm, ' + worst.turn.toFixed(2) + ' degrees, UV ' + worst.uv.toFixed(5) + ', shade ' + worst.shade.toFixed(4) + problems.map((line) => '\n  ' + line).join(''));
  }
  console.log(pairs.length + ' compared, ' + nodes + ' nodes, ' + failed + ' failed');
  process.exitCode = failed || !pairs.length ? 1 : 0;
}
