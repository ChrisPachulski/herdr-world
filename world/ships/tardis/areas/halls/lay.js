// Setting the corridors' pieces (shapes.js) in a zone: each kind drawn once with a copy wherever it stands,
// those near the feet modelled in full and those further off more simply, those round a corner not at all
// (near(), sight.js), and what is built in place, the corners, the faces round doors and mouths, joined into
// one mesh to a finish for each stretch of some metres.
import { THREE } from '../../../../../storyboard/rig.js';
import { M } from './shapes.js';
import { TURNING } from './light.js';

const FINISH = (name) => (/^(deck|sill)/.test(name) ? 'deck' : /^coral/.test(name) ? 'coral' : 'metal');
const NEEDS = [['lampA', 4], ['lampB', 4], ['tint', 4], ['lane', 4], ['fit', 1]];
const TURN = ['turn', 2];                              // when a copy began to change, and whether this drawing of it is coming (1) or going (-1)
const DARK = [0, 0, 0, 0];
export const REACH = 4;                               // how near a piece must stand to be drawn in full, in metres
const SLACK = 0.5;                                    // and how much further off again before it is not
const STEP = 0.5;                                     // how far the feet go before it is asked again
const STRETCH = 7;                                    // metres to a stretch of what is built in place
const NOTHING = new THREE.BufferAttribute(new Uint16Array(3), 1);
const [NEAR, FAR, NONE] = [0, 1, 2];                  // how a copy is drawn

// The corners of a box round some points, on the floor plan, and its middle.
function footing(box) {
  const { min, max } = box;
  const points = [[(min.x + max.x) / 2, (min.z + max.z) / 2]];
  const [nx, nz] = [max.x - min.x, max.z - min.z].map((d) => Math.max(1, Math.ceil(d / 0.7)));
  for (let i = 0; i <= nx; i += 1) for (let j = 0; j <= nz; j += 1) points.push([min.x + ((max.x - min.x) * i) / nx, min.z + ((max.z - min.z) * j) / nz]);
  return points;
}

// 'made' the pieces by name, 'plainer' the same for far off, 'finish' their three materials and the same for a
// piece as it changes ('turning'), 'tintAt(x, z)' the corridor's own light at a place, 'eyes' gives sight.js's looks.
export function layer(group, made, plainer, finish, tintAt, eyes) {
  const copies = new Map();
  const loose = new Map();
  const sets = [];
  let count = 0;
  let stood = null;
  let turned = 0;                                     // when the last copy that is changing began to
  const built = [];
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
      geometry.computeBoundingBox();
      const box = geometry.boundingBox.applyMatrix4(matrix);
      const at = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2].map((v) => Math.round(v / STRETCH));
      const key = `${kind}:${at}`;
      if (!loose.has(key)) loose.set(key, { kind, points: [], position: [], normal: [], uv: [], ink: [], trait: [], pull: [], lampA: [], lampB: [], tint: [], lane: [], fit: [], index: [] });
      const into = loose.get(key);
      into.points.push(...footing(box));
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
      const look = eyes();
      for (const [name, set] of copies) {
        // Each kind drawn four ways: in full, more simply, and each of those again for the copies that are changing from one to the other.
        const drawn = [[made, ''], [plainer, '-far'], [made, '-in'], [plainer, '-out']].map(([all, tag], k) => {
          const whole = all[name];
          const geometry = new THREE.BufferGeometry();
          for (const [key, attribute] of Object.entries(whole.attributes)) geometry.setAttribute(key, attribute);
          geometry.setIndex(NOTHING);                  // its faces are handed to it once a copy is drawn this way (near)
          for (const [key, size] of k < 2 ? NEEDS : [...NEEDS, TURN]) geometry.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(set.length * size), size).setUsage(THREE.DynamicDrawUsage));
          const mesh = new THREE.InstancedMesh(geometry, (k < 2 ? finish : finish.turning)[FINISH(name)], set.length);
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.name = `tardis-hall-${name}${tag}`;
          mesh.count = 0;
          mesh.visible = false;
          mesh.boundingSphere = new THREE.Sphere();
          group.add(mesh);
          return mesh;
        });
        const whole = made[name];
        whole.computeBoundingBox();
        for (const copy of set) {
          copy.at = new THREE.Vector3().setFromMatrixPosition(copy.matrix);
          const box = whole.boundingBox.clone();
          box.min.x -= Math.max(0, copy.fit[0]);        // its ends slid out
          box.max.x += Math.max(0, copy.fit[0]);
          box.applyMatrix4(copy.matrix);
          copy.round = box.getBoundingSphere(new THREE.Sphere());
          copy.squares = look.squares(footing(box));
          copy.as = null;
          copy.turn = [-1e3, 1];
        }
        sets.push({ name, set, drawn, said: null });
      }
      for (const parts of loose.values()) {
        const geometry = new THREE.BufferGeometry();
        for (const [key, size] of [['position', 3], ['normal', 3], ['uv', 2], ['ink', 4], ['trait', 4], ['pull', 1], ...NEEDS]) geometry.setAttribute(key, new THREE.Float32BufferAttribute(parts[key], size));
        geometry.setIndex(parts.index);
        const mesh = new THREE.Mesh(geometry, finish[parts.kind]);
        mesh.name = `tardis-hall-built-${parts.kind}`;
        group.add(mesh);
        built.push({ mesh, squares: look.squares(parts.points) });
      }
    },
    // Part the copies by how far each stands from 'feet' ({ x, y, z }, or null for all as from afar), and
    // leave out what cannot be seen from there: called as they walk, 't' the seconds a change is timed by
    // (none: at once). An endless 'reach' draws every one in full, seen or not.
    near(feet, reach = REACH, t = null) {
      const changing = turned && t !== null && t < turned + TURNING;
      const due = turned && !changing;                // copies that have changed go back among the rest
      const still = feet && stood && reach === REACH && Math.hypot(feet.x - stood.x, feet.z - stood.z) < STEP;
      if (still && !due) return;
      if (still) feet = stood;
      // Whoever has just come in, or been set down elsewhere, finds it done.
      if (!still && (!feet || !stood || Math.hypot(feet.x - stood.x, feet.z - stood.z) > 2)) {
        t = null;
        turned = 0;
        for (const { set } of sets) for (const copy of set) copy.turn = [-1e3, 1];
      }
      stood = feet && { x: feet.x, z: feet.z };
      if (due) turned = 0;
      const sees = feet && reach < Infinity ? eyes().round(feet) : () => true;
      for (const { mesh, squares } of built) mesh.visible = sees(squares);
      for (const each of sets) {
        let said = '';
        for (const copy of each.set) {
          const was = copy.as;
          const off = feet ? Math.hypot(copy.at.x - feet.x, copy.at.z - feet.z) : Infinity;
          copy.as = !sees(copy.squares) ? NONE : off < (was === NEAR ? reach + SLACK : reach) || reach === Infinity ? NEAR : FAR;
          if (t !== null && copy.as !== was && copy.as !== NONE && was !== null && was !== NONE) {
            copy.turn = [t, copy.as === NEAR ? 1 : -1];
            turned = t;
          }
          copy.mid = t !== null && copy.as !== NONE && t < copy.turn[0] + TURNING;
          said += copy.mid ? `${3 + copy.as}${copy.turn[0]}` : copy.as;
        }
        if (said === each.said) continue;
        each.said = said;
        each.drawn.forEach((mesh, k) => {
          let n = 0;
          const round = mesh.boundingSphere.makeEmpty();
          for (const copy of each.set) {
            if (k < 2 ? copy.mid || copy.as !== k : !copy.mid) continue;
            mesh.setMatrixAt(n, copy.matrix);
            for (const [key, size] of NEEDS) mesh.geometry.attributes[key].array.set(copy[key], n * size);
            if (k > 1) mesh.geometry.attributes.turn.array.set([copy.turn[0], copy.turn[1] * (k === 2 ? 1 : -1)], n * 2);
            round.union(copy.round);
            n += 1;
          }
          mesh.count = n;
          mesh.visible = n > 0;
          mesh.geometry.setIndex(n ? (k % 2 ? plainer : made)[each.name].index : NOTHING);
          if (!n) return;
          mesh.instanceMatrix.needsUpdate = true;
          for (const [key] of k < 2 ? NEEDS : [...NEEDS, TURN]) mesh.geometry.attributes[key].needsUpdate = true;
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
