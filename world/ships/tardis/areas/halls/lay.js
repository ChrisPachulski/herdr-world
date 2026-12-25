// Setting the corridors' pieces (shapes.js) in a zone: each kind drawn once with a copy wherever it stands,
// those near the feet modelled in full and those further off more simply (near()), and what is built in place, the corners, the faces round doors and mouths, joined into one mesh to a finish.
import { THREE } from '../../../../../storyboard/rig.js';
import { M } from './shapes.js';

const FINISH = (name) => (/^(deck|sill)/.test(name) ? 'deck' : /^coral/.test(name) ? 'coral' : 'metal');
const NEEDS = [['lampA', 4], ['lampB', 4], ['tint', 4], ['lane', 4], ['fit', 1]];
const DARK = [0, 0, 0, 0];
export const REACH = 5.5;                             // how near a piece must stand to be drawn in full, in metres
const STEP = 0.8;                                     // how far the feet go before it is asked again

// 'made' the pieces by name, 'plainer' the same for far off, 'finish' their three materials, 'tintAt(x, z)' the corridor's own light at a place.
export function layer(group, made, plainer, finish, tintAt) {
  const copies = new Map();
  const loose = new Map();
  const sets = [];
  let count = 0;
  let stood = null;
  const light = (p, how) => {
    const c = tintAt(p.x, p.z);
    const k = how.bright ?? 1;
    return [c.r * k, c.g * k, c.b * k, how.seed ?? count * 0.6180339 + 0.1];
  };
  return {
    // A copy of piece 'name' stood by 'matrix'. 'how': the lamps 'a' and 'b' [x, y, z, strength], the 'lane',
    // 'fit', 'seed' its own number, 'bright' how much of the corridor's light it takes.
    put(name, matrix, how) {
      count += 1;
      if (!copies.has(name)) copies.set(name, []);
      copies.get(name).push({ matrix, lampA: how.a ?? DARK, lampB: how.b ?? DARK, tint: light(new THREE.Vector3().setFromMatrixPosition(matrix), how), lane: how.lane, fit: [how.fit ?? 0] });
    },
    // A geometry of shapes.js's own kind built in place.
    add(geometry, matrix, how, kind = 'metal') {
      count += 1;
      if (!loose.has(kind)) loose.set(kind, { position: [], normal: [], uv: [], ink: [], trait: [], pull: [], lampA: [], lampB: [], tint: [], lane: [], fit: [], index: [] });
      const into = loose.get(kind);
      const base = into.position.length / 3;
      const { position, normal, uv, ink, trait } = geometry.attributes;
      const turn = new THREE.Matrix3().getNormalMatrix(matrix);
      const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
      const own = how.seed ?? count * 0.6180339 + 0.1;
      for (let i = 0; i < position.count; i += 1) {
        p.fromBufferAttribute(position, i).applyMatrix4(matrix);
        n.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
        into.position.push(p.x, p.y, p.z);
        into.normal.push(n.x, n.y, n.z);
        into.uv.push(uv.getX(i), uv.getY(i));
        for (let k = 0; k < 4; k += 1) {
          into.ink.push(ink.getComponent(i, k));
          into.trait.push(trait.getComponent(i, k));
        }
        into.pull.push(0);
        into.lampA.push(...(how.a ?? DARK));
        into.lampB.push(...(how.b ?? DARK));
        const c = tintAt(p.x, p.z);
        const k = how.bright ?? 1;
        into.tint.push(c.r * k, c.g * k, c.b * k, own);
        into.lane.push(...how.lane);
        into.fit.push(0);
      }
      for (let i = 0; i < geometry.index.count; i += 1) into.index.push(base + geometry.index.getX(i));
      geometry.dispose();
    },
    done() {
      for (const [name, set] of copies) {
        const drawn = [made, plainer].map((all, far) => {
          const whole = all[name];
          const geometry = new THREE.BufferGeometry();
          for (const [key, attribute] of Object.entries(whole.attributes)) geometry.setAttribute(key, attribute);
          geometry.setIndex(whole.index);
          for (const [key, size] of NEEDS) geometry.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(set.length * size), size).setUsage(THREE.DynamicDrawUsage));
          const mesh = new THREE.InstancedMesh(geometry, finish[FINISH(name)], set.length);
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.name = `tardis-hall-${name}${far ? '-far' : ''}`;
          set.forEach((each, i) => mesh.setMatrixAt(i, each.matrix));
          mesh.computeBoundingSphere();               // round every place it may stand
          mesh.boundingSphere.radius += 0.6;          // and what slides may reach a little past it
          group.add(mesh);
          return mesh;
        });
        sets.push({ set, drawn, at: set.map((each) => new THREE.Vector3().setFromMatrixPosition(each.matrix)), said: null });
      }
      for (const [kind, parts] of loose) {
        const geometry = new THREE.BufferGeometry();
        for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['ink', 4], ['trait', 4], ['pull', 1], ...NEEDS]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(parts[key], size));
        geometry.setIndex(parts.index);
        const mesh = new THREE.Mesh(geometry, finish[kind]);
        mesh.name = `tardis-hall-built-${kind}`;
        group.add(mesh);
      }
    },
    // Part the copies by how far each stands from 'feet' ({ x, y, z }, or null for none near): called as they walk.
    near(feet, reach = REACH) {
      if (feet && stood && reach === REACH && Math.hypot(feet.x - stood.x, feet.z - stood.z) < STEP) return;
      stood = feet && { x: feet.x, z: feet.z };
      for (const each of sets) {
        const far = each.at.map((p) => (feet && Math.hypot(p.x - feet.x, p.z - feet.z) < reach ? 0 : 1));
        const said = far.join('');
        if (said === each.said) continue;
        each.said = said;
        each.drawn.forEach((mesh, k) => {
          let n = 0;
          each.set.forEach((copy, i) => {
            if (far[i] !== k) return;
            mesh.setMatrixAt(n, copy.matrix);
            for (const [key, size] of NEEDS) mesh.geometry.attributes[key].array.set(copy[key], n * size);
            n += 1;
          });
          mesh.count = n;
          mesh.visible = n > 0;
          mesh.instanceMatrix.needsUpdate = true;
          for (const [key] of NEEDS) mesh.geometry.attributes[key].needsUpdate = true;
        });
      }
    },
  };
}

// A plain geometry (position, normal, uv, in metres) given one metal all over, for add().
export function plated(geometry, metal = M.dull, open = 0.85) {
  const count = geometry.attributes.position.count;
  const [ink, trait] = [new Float32Array(count * 4), new Float32Array(count * 4)];
  for (let i = 0; i < count; i += 1) {
    ink.set([...metal.ink, 0], i * 4);
    trait.set([metal.metal, metal.gloss, metal.glass, open], i * 4);
  }
  geometry.setAttribute('ink', new THREE.BufferAttribute(ink, 4));
  geometry.setAttribute('trait', new THREE.BufferAttribute(trait, 4));
  if (!geometry.index) geometry.setIndex(Array.from({ length: count }, (_, i) => i));
  return geometry;
}
