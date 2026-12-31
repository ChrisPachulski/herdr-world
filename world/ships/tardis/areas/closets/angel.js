// The art gallery's angel. angel-bake.mjs carved her into angel.bin, read here once the gallery is
// asked for: what never changes (gown, belt, wings), and three stances of the rest: her hands over
// her eyes, her hands come down, and her hands out. She is only ever found standing still.
import { THREE } from './kit.js';
import { read } from '../../../hullglb.js';
import { lunge, restand, sighted, stance, touched } from './art-stance.js';

const NEAR = 7;                                       // within this many metres every feather is drawn
const DARK = 0.22;                                    // seconds after the lamps begin to fail until they are at their lowest

///////////////
// The carving, read
///////////////

export function opened(bytes) {
  const all = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const long = new DataView(all).getUint32(0, true);
  return { ...JSON.parse(new TextDecoder().decode(new Uint8Array(all, 4, long))), all, from: 4 + long };
}
// The pieces of one level and stance as one shape; loose: three corners to a face, as the moon's shadow wants them.
export function shape(file, level, pose, loose = false) {
  const list = file.pieces.filter((p) => p.level === level && p.pose === pose);
  const count = list.reduce((n, p) => n + p.count, 0);
  const position = new Float32Array(count * 3);
  const normal = new Int8Array(count * 3);
  const color = new Uint8Array(count * 3);
  const index = new Uint32Array(list.reduce((n, p) => n + p.corners, 0));
  let [v, i] = [0, 0];
  for (const p of list) {
    const place = new Int16Array(file.all, file.from + p.position, p.count * 3);
    const skin = new Int8Array(file.all, file.from + p.skin, p.count * 4);
    const corner = new Uint16Array(file.all, file.from + p.index, p.corners);
    for (let k = 0; k < p.count; k += 1) for (let j = 0; j < 3; j += 1) { position[(v + k) * 3 + j] = place[k * 3 + j] / 10000; normal[(v + k) * 3 + j] = skin[k * 4 + j]; color[(v + k) * 3 + j] = skin[k * 4 + 3] * 2; }
    for (let k = 0; k < p.corners; k += 1) index[i + k] = v + corner[k];
    v += p.count;
    i += p.corners;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
  out.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return loose ? out.toNonIndexed() : out;
}

///////////////
// Herself
///////////////

// She stands at `at` { x, d, y } of the room. later(work, rank) does a piece of work when there is time;
// night.cast(meshes) draws her shadow; falter() makes the lamps fail a moment. Returns what is run each frame.
export function weeper({ room, at, stone, later, night, plain, falter = () => {} }) {
  const group = new THREE.Group();
  group.name = 'weeping-angel';
  group.position.set(at.x, at.y, -at.d);
  group.rotation.y = 0.16;
  room.add(group);
  let fresh = false;
  const eye = new THREE.Matrix4();                    // the picture's matrix times hers, for whoever is drawing her
  const levels = plain ? ['far'] : ['far', 'near'];
  const drawn = [];                                   // { mesh, level, pose }: pose null is always there
  const shade = {};
  const her = stance();
  let [pose, level, whole] = ['weeping', 'far', false];
  let dark = 0;                                       // how long until the lamps are out, once a sonic has put them out
  let last = 0;
  group.userData.moved = 0;                           // how often she has been found otherwise than she was
  // Touched or worked with a sonic (eggs/gallery-angel.js, which makes the sound).
  group.userData.touch = (how) => {
    if (!whole) return;
    if (how === 'sonic') { if (!dark) { dark = DARK; falter(); } } else touched(her);
  };
  const show = () => { for (const each of drawn) each.mesh.visible = each.level === level && (each.pose === null || each.pose === pose); };
  const cast = () => night.cast([shade.all, shade[pose]]);
  read(new URL('./angel.bin', import.meta.url)).then((bytes) => {
    const file = opened(bytes);
    const nothing = new THREE.MeshBasicMaterial();
    const stand = (of, name) => {
      const mesh = new THREE.Mesh(shape(file, of, name), stone);
      mesh.geometry.computeBoundingBox();
      const ends = [...mesh.geometry.boundingBox.min.toArray(), ...mesh.geometry.boundingBox.max.toArray()];
      const place = mesh.geometry.attributes.position.array;
      // Drawn is not yet seen: three.js draws her while the ball round her is in the picture, so her corners are asked.
      mesh.onBeforeRender = (renderer, scene, camera) => { fresh ||= sighted(eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld).elements, ends, place); };
      mesh.visible = false;
      group.add(mesh);
      drawn.push({ mesh, level: of, pose: name });
    };
    const shaded = (name) => {
      const mesh = new THREE.Mesh(shape(file, 'shade', name, true), nothing);
      mesh.visible = false;
      group.add(mesh);
      shade[name ?? 'all'] = mesh;
    };
    for (const of of levels) for (const name of [null, ...file.poses]) later(() => stand(of, name), of === 'far' ? 0 : 1);
    for (const name of [null, ...file.poses]) later(() => shaded(name), 0);
    later(() => { show(); cast(); }, 0);
    later(() => { whole = true; }, 1);
  }).catch((error) => console.warn('the angel could not be read', error));
  return (t, feet) => {
    const [dx, dz] = [feet.x - group.position.x, feet.z - group.position.z];
    const far = Math.hypot(dx, dz);
    const want = plain || !whole || far > NEAR + (level === 'near' ? 0.6 : 0) ? 'far' : 'near';
    if (want !== level) { level = want; show(); }
    const out = dark > 0 && (dark -= Math.min(0.1, Math.max(0, t - last))) <= 0;
    last = t;
    if (out) dark = 0;
    const now = restand(her, t, fresh, dx, dz, whole && !dark) ?? (out ? lunge(her, dx, dz) : null);
    fresh = false;
    if (!now) return;
    group.userData.moved += 1;
    group.rotation.y = now.way;
    if (now.pose !== pose) { pose = now.pose; if (pose !== 'weeping' && !out) falter(); }
    show();
    cast();
  };
}
