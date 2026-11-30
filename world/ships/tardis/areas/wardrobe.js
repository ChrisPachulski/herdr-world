// The wardrobe, as the tenth Doctor dressed in it: a tall round room of dark wood with an iron
// spiral stair round a brass column up to a gallery, and clothes on every wall, rail over rail,
// to the ceiling: coats, suits, frocks and shirts, hats on the shelves above them and shoes on
// the racks beneath. A cheval mirror stands by the dress form, and it is a real mirror: the owner
// is in it, in whatever they have tried on from the rail of five outfits beside it. Double doors
// open on their own as the owner comes to them. A chandelier hangs round the column.
import { THREE, std, basic, canvasTex } from '../../../../storyboard/rig.js';
import { TAU, heap, tube as bend } from '../kit.js';
import { LEVEL, WARDROBE, VALET, DRESSING, SCARF_STAND, PLAN, ARCH, tollAt } from '../plan.js';
import { outline, standing } from './corridors.js';

const [CX, CZ] = WARDROBE.at;
const R = WARDROBE.r;
const TOP = LEVEL + WARDROBE.tall;                  // the ceiling
const UP = WARDROBE.gallery;                        // the gallery's floor
const DOOR = Math.PI / 2;                           // the door, toward the corridor
const LEAF = WARDROBE.door / 2;                     // each of the two leaves' width, half the doorway's
// The frame's half width across the wall: as wide as the wall's round lets it stand flat 27 cm in from
// the wall's line and still meet the wall at its edges.
const FRAME = LEAF + 0.22;
const GAP = Math.asin(FRAME / R);                   // half the door's opening in the wall, as an angle
// How high the opening in the wall goes: over the crown of the round-headed doorway the doors fill.
const LINTEL = ARCH.tall + 0.2;
const MIRROR = DRESSING.mirror.a;                   // the dressing corner: mirror, dress form and screen
const RAIL = WARDROBE.rail;                         // the clothes rails, from the middle
const SHELF = R - 0.3;                              // the hats, hat boxes and shoes on their shelves
const at = (a, r, y) => [CX + r * Math.sin(a), y, CZ + r * Math.cos(a)];

// The dress form by the mirror, where it stands and which way it faces; `onForm` gives a point
// of its own coordinates (across, up, out of its front) in the room's, and the coat's pick box.
const FORM_AT = at(DRESSING.form.a, DRESSING.form.r, LEVEL);
const FORM_TURN = DRESSING.form.a + Math.PI + 0.4;
const onForm = (x, y, z) => [FORM_AT[0] + x * Math.cos(FORM_TURN) + z * Math.sin(FORM_TURN), FORM_AT[1] + y, FORM_AT[2] - x * Math.sin(FORM_TURN) + z * Math.cos(FORM_TURN)];
const COAT_R = [[0.62, 0.27], [0.85, 0.24], [1.15, 0.21], [1.42, 0.23], [1.56, 0.25]];   // the coat's radius up its length
const coatR = (y) => {
  const k = COAT_R.findIndex(([h]) => h >= y);
  if (k <= 0) return COAT_R[Math.max(0, k)][1];
  const [h0, r0] = COAT_R[k - 1];
  const [h1, r1] = COAT_R[k];
  return r0 + ((r1 - r0) * (y - h0)) / (h1 - h0);
};
export const FORM = {
  rest: { at: onForm(0.09, 1.12, 0.075), turn: FORM_TURN, dir: [-0.03, 0.8, 0.6] },     // the rest pose of what the coat holds, in the form's turn
  box: { at: onForm(0, 1.15, 0), turn: FORM_TURN, size: [0.66, 1.3, 0.56] },           // what is pointed at
};

// No chance: a number from 0 to 1 that is always the same for the same `n`.
export const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

///////////////
// Surfaces
///////////////

function panelling() {
  const texture = canvasTex(256, 256, (pen) => {
    pen.fillStyle = '#3A2414';
    pen.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i += 1) {
      const x = i * 64;
      pen.fillStyle = i % 2 ? '#43291A' : '#3E2616';
      pen.fillRect(x + 4, 0, 56, 256);
      pen.strokeStyle = 'rgba(20, 10, 4, 0.5)';
      pen.lineWidth = 1;
      for (let k = 0; k < 6; k += 1) {
        pen.beginPath();
        pen.moveTo(x + 10 + k * 8 + Math.sin(k) * 3, 0);
        pen.bezierCurveTo(x + 14 + k * 8, 80, x + 6 + k * 8, 170, x + 10 + k * 8, 256);
        pen.stroke();
      }
    }
    pen.fillStyle = '#5A3820';
    pen.fillRect(0, 118, 256, 20);
    pen.fillStyle = '#24160C';
    pen.fillRect(0, 136, 256, 3);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  const wall = std('#FFFFFF', { rough: 0.7, flat: false });
  wall.map = texture;
  return wall;
}

function boards(color) {
  const texture = canvasTex(256, 256, (pen) => {
    pen.fillStyle = color;
    pen.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 8; i += 1) {
      pen.fillStyle = `rgba(0, 0, 0, ${0.08 + 0.1 * hash(i)})`;
      pen.fillRect(0, i * 32, 256, 30);
      pen.fillStyle = 'rgba(0, 0, 0, 0.5)';
      pen.fillRect(0, i * 32 + 30, 256, 2);
      pen.fillRect(Math.floor(hash(i + 9) * 256), i * 32, 2, 32);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  const material = std('#FFFFFF', { rough: 0.6, flat: false });
  material.map = texture;
  return material;
}

///////////////
// Shapes
///////////////

// Inward-facing round wall in rows at `heights` (above the floor), with uv in metres, leaving
// out the door's opening below LINTEL.
function drum(parent, material, heights) {
  const around = 72;
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  heights.forEach((h, i) => {
    for (let k = 0; k <= around; k += 1) {
      const a = (k / around) * TAU;
      position.push(...at(a, R, LEVEL + h));
      normal.push(-Math.sin(a), 0, -Math.cos(a));
      uv.push((k / around) * R * TAU, h);
    }
  });
  for (let i = 0; i < heights.length - 1; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const a = ((k + 0.5) / around) * TAU;
      if (heights[i] < LINTEL && Math.abs(Math.atan2(Math.sin(a - DOOR), Math.cos(a - DOOR))) < GAP) continue;
      const p = i * (around + 1) + k;
      const q = p + around + 1;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// Pieces in many colours drawn as one mesh: each geometry is moved and painted one colour.
export function bundle() {
  const position = [];
  const color = [];
  const shade = new THREE.Color();
  return {
    add(geometry, matrix, paint) {
      const flat = (geometry.index ? geometry.toNonIndexed() : geometry).applyMatrix4(matrix);
      const p = flat.attributes.position;
      shade.set(paint);
      for (let i = 0; i < p.count; i += 1) {
        position.push(p.getX(i), p.getY(i), p.getZ(i));
        color.push(shade.r, shade.g, shade.b);
      }
      geometry.dispose();
    },
    done(parent, material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    },
  };
}

const place = (a, r, y, turn = a) => new THREE.Matrix4().makeRotationY(turn).setPosition(...at(a, r, y));

///////////////
// Clothes
///////////////

const CLOTH = {
  suit: ['#1C2A44', '#2E2E30', '#4A3424', '#5A4A36', '#3A3F48', '#2A3A2E', '#463A5A'],
  coat: ['#8E6E46', '#5A3A22', '#18161A', '#5A1A20', '#1E3A2A', '#6A6058', '#2A2E44'],
  frock: ['#8A1E22', '#1E5A5A', '#B08A3A', '#4A2440', '#D8CCB0', '#6A8AB0', '#A04A6A', '#2A6A3A'],
  shirt: ['#E8E4DC', '#A8BCD0', '#D0A0A0', '#C8C0A0', '#F0E8D8'],
};

// One garment on its hanger: a slab with shoulders, `wide` across (out from the rail), `thick`
// along it, hanging `long` below the rail, its hem `flare` times as wide as its shoulders.
function garment(wide, thick, long, flare) {
  const s = wide / 2;
  const t = thick / 2;
  const v = [
    [-s * 0.8, -0.08, -t], [s * 0.8, -0.08, -t], [s * 0.8, -0.08, t], [-s * 0.8, -0.08, t],
    [-s * flare, -long, -t * 1.3], [s * flare, -long, -t * 1.3], [s * flare, -long, t * 1.3], [-s * flare, -long, t * 1.3],
  ];
  const faces = [[7, 6, 5, 4], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
  const position = [];
  for (const [a, b, c, d] of faces) position.push(...v[a], ...v[c], ...v[b], ...v[a], ...v[d], ...v[c]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  return geometry;
}

// The hanger every garment hangs from: a flat triangle under the rail.
const HANGER = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.22, -0.1, 0, 0.22, -0.1, 0, 0, -0.01, 0, -0.22, -0.1, 0, 0, -0.01, 0, 0.22, -0.1, 0], 3));

// A rail of clothes round the wall from angle a0 to a1, `y` the rail's height, `drop` the most
// room below it. Returns how many garments it holds.
function rack(cloth, pile, mats, a0, a1, y, drop, seed, spacing = 0.085) {
  const rail = new THREE.TorusGeometry(RAIL, 0.018, 3, Math.max(4, Math.round((a1 - a0) * 12)), a1 - a0).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + a1);
  pile.put(mats.brass, rail, [CX, y, CZ]);
  for (let a = a0 + 0.15; a < a1; a += 2.4 / RAIL) {
    const bracket = new THREE.BoxGeometry(0.03, 0.03, R - RAIL);
    pile.put(mats.brass, bracket, at(a, (R + RAIL) / 2, y), [0, a, 0]);
  }
  let n = 0;
  for (let a = a0 + 0.04; a < a1 - 0.03; a += (spacing * (0.8 + 0.5 * hash(seed + n))) / RAIL) {
    const k = seed + n;
    const kind = ['suit', 'coat', 'frock', 'shirt', 'suit', 'coat'][Math.floor(hash(k * 3.1) * 6)];
    const palette = CLOTH[kind];
    const paint = palette[Math.floor(hash(k * 7.7) * palette.length)];
    const long = Math.min(drop, { suit: 0.85, coat: 1.15, frock: 1.2, shirt: 0.72 }[kind] * (0.9 + 0.2 * hash(k * 1.3)));
    const flare = { suit: 1.0, coat: 1.1, frock: 1.45, shirt: 0.95 }[kind];
    const twist = (hash(k * 4.1) - 0.5) * 0.8;
    const wide = 0.46 + 0.1 * hash(k * 2.9);
    const hang = place(a, RAIL, y, a - Math.PI / 2 + twist).multiply(new THREE.Matrix4().makeRotationX((hash(k * 6.7) - 0.5) * 0.08));
    cloth.add(garment(wide, 0.05 + 0.04 * hash(k * 5.3), long, flare), hang, paint);
    cloth.add(HANGER.clone().scale(wide / 0.5, 1, 1), hang, hash(k * 8.3) < 0.6 ? '#8A6236' : '#B8B0A0');
    n += 1;
  }
  return n;
}

// Hats along a shelf, from angle a0 to a1 at height y.
const HATS = [
  ['top', '#141414'], ['bowler', '#1E1A16'], ['fez', '#A01818'], ['panama', '#E0D6B8'], ['deerstalker', '#7A6A4A'],
  ['boater', '#D8C48A'], ['top', '#3A2E24'], ['bowler', '#4A3A2A'], ['wide', '#5A3A22'], ['beret', '#2A2A3A'], ['cap', '#6A6A5A'],
];
function hats(cloth, a0, a1, y, seed) {
  let n = 0;
  for (let a = a0 + 0.06; a < a1 - 0.05; a += 0.68 / SHELF) {
    const [kind, paint] = HATS[Math.floor(hash(seed + n * 1.7) * HATS.length)];
    const m = place(a, SHELF, y, a + hash(n + seed) * 1.5);
    const crown = { top: [0.11, 0.12, 0.2], bowler: [0.11, 0.1, 0.12], fez: [0.07, 0.09, 0.13], panama: [0.11, 0.11, 0.1], deerstalker: [0.11, 0.11, 0.11], boater: [0.11, 0.11, 0.07], wide: [0.11, 0.12, 0.11], beret: [0.13, 0.13, 0.04], cap: [0.11, 0.11, 0.07] }[kind];
    const brim = { top: 0.17, bowler: 0.16, fez: 0, panama: 0.2, deerstalker: 0.13, boater: 0.18, wide: 0.27, beret: 0, cap: 0.13 }[kind];
    const top = new THREE.CylinderGeometry(crown[0], crown[1], crown[2], 7, 1).translate(0, crown[2] / 2 + 0.01, 0);
    cloth.add(top, m, paint);
    if (brim) cloth.add(new THREE.CircleGeometry(brim, 10).rotateX(-Math.PI / 2).translate(0, 0.014, 0), m, paint);
    n += 1;
  }
}

// Hat boxes along a shelf, from angle a0 to a1 at height y.
const BOXES = ['#C8A878', '#5A2A2A', '#2A3A4A', '#D8D0C0', '#3A4A2A', '#8A5A3A'];
function hatboxes(cloth, a0, a1, y, seed) {
  let n = 0;
  for (let a = a0 + 0.08; a < a1 - 0.06; a += 0.62 / SHELF) {
    const r = 0.17 + 0.06 * hash(seed + n);
    const h = 0.18 + 0.1 * hash(seed + n * 3);
    cloth.add(new THREE.CylinderGeometry(r, r, h, 8, 1).translate(0, h / 2, 0), place(a, SHELF, y, a), BOXES[Math.floor(hash(seed + n * 5) * BOXES.length)]);
    n += 1;
  }
}

// Pairs of shoes on a low rack, from angle a0 to a1.
const SHOES = ['#1A1410', '#3A2414', '#5A3A22', '#141414', '#7A1E1E', '#2A2A2A', '#6A4A2A'];
function shoes(cloth, pile, mats, a0, a1, seed) {
  const segs = Math.max(4, Math.round((a1 - a0) * 12));
  for (const y of [LEVEL + 0.05, LEVEL + 0.27]) {
    const shelf = new THREE.RingGeometry(R - 0.45, R, segs, 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2);
    pile.put(mats.drum, shelf, [CX, y, CZ]);
    const lip = new THREE.TorusGeometry(R - 0.45, 0.015, 3, segs, a1 - a0).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + a1);
    pile.put(mats.brass, lip, [CX, y + 0.02, CZ]);
  }
  let n = 0;
  for (let a = a0 + 0.05; a < a1 - 0.04; a += 0.3 / SHELF) {
    const y = n % 2 ? LEVEL + 0.27 : LEVEL + 0.05;
    const converse = (seed + n) % 23 === 0;
    const paint = converse ? ((seed + n) % 2 ? '#E8E2D2' : '#9A1A1A') : SHOES[Math.floor(hash(seed + n * 2.3) * SHOES.length)];
    for (const side of [-0.055, 0.055]) {
      const m = place(a + side / SHELF, R - 0.28, y + 0.045, a);
      cloth.add(new THREE.BoxGeometry(0.09, 0.08, 0.26), m, paint);
      if (converse) cloth.add(new THREE.BoxGeometry(0.095, 0.025, 0.27).translate(0, -0.03, 0.005), m, '#F4F0E6');
    }
    n += 1;
  }
}

///////////////
// The mirror
///////////////

// The layer only the mirror sees: the owner's own figure is on it.
const SEEN = 1;

// A mirror that shows the room: each frame it is seen, the room is drawn again from the eye's
// reflection in its plane, clipped at the glass, and laid on it. The same way three.js's own
// Reflector does it, written here with the core classes. Farther than `reach` it keeps its last
// picture.
function mirror(width, height, shape, reach = 14) {
  const target = new THREE.WebGLRenderTarget(512, Math.round((512 * height) / width), { type: THREE.HalfFloatType });
  const textureMatrix = new THREE.Matrix4();
  const material = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color('#D8D0C0') }, picture: { value: target.texture }, textureMatrix: { value: textureMatrix } },
    vertexShader: 'uniform mat4 textureMatrix;\nvarying vec4 vUv;\nvarying vec2 vFlat;\nvoid main() {\n  vUv = textureMatrix * vec4(position, 1.0);\n  vFlat = position.xy;\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n}',
    fragmentShader: `uniform vec3 tint;\nuniform sampler2D picture;\nvarying vec4 vUv;\nvarying vec2 vFlat;\nvoid main() {\n  vec4 seen = texture2DProj(picture, vUv);\n  float edge = smoothstep(0.0, 0.18, ${(width / 2).toFixed(3)} - abs(vFlat.x));\n  gl_FragColor = vec4(seen.rgb * tint * (0.72 + 0.28 * edge), 1.0);\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n}`,
  });
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8), material);
  glass.name = 'wardrobe-mirror-glass';
  const plane = new THREE.Plane();
  const normal = new THREE.Vector3();
  const where = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const turn = new THREE.Matrix4();
  const look = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const view = new THREE.Vector3();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();
  const virtual = new THREE.PerspectiveCamera();
  virtual.layers.enable(SEEN);
  glass.onBeforeRender = (renderer, scene, camera) => {
    where.setFromMatrixPosition(glass.matrixWorld);
    eye.setFromMatrixPosition(camera.matrixWorld);
    if (where.distanceTo(eye) > reach) return;
    turn.extractRotation(glass.matrixWorld);
    normal.set(0, 0, 1).applyMatrix4(turn);
    view.subVectors(where, eye);
    if (view.dot(normal) > 0) return;
    view.reflect(normal).negate().add(where);
    turn.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(turn).add(eye);
    aim.subVectors(where, look).reflect(normal).negate().add(where);
    virtual.position.copy(view);
    virtual.up.set(0, 1, 0).applyMatrix4(turn).reflect(normal);
    virtual.lookAt(aim);
    virtual.far = camera.far;
    virtual.near = camera.near;
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    textureMatrix.multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse).multiply(glass.matrixWorld);
    plane.setFromNormalAndCoplanarPoint(normal, where).applyMatrix4(virtual.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = virtual.projectionMatrix.elements;
    q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    e[2] = clip.x;
    e[6] = clip.y;
    e[10] = clip.z + 1;
    e[14] = clip.w;
    glass.visible = false;
    const before = renderer.getRenderTarget();
    const xr = renderer.xr.enabled;
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, virtual);
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(before);
    if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
    glass.visible = true;
  };
  return glass;
}

// The cheval mirror on its stand, the glass tilting between two posts.
function cheval(room, mats, frameMat) {
  const w = 0.92;
  const t = 1.95;
  const hole = outline('door', w, t);
  const shape = new THREE.Shape(hole.map(([p, q]) => new THREE.Vector2(p, q - t / 2)));
  const stand = new THREE.Group();
  stand.matrixAutoUpdate = false;
  const r = DRESSING.mirror.r;
  const a = MIRROR;
  const face = Math.atan2(CX + 1.2 - at(a, r, 0)[0], CZ + 0.8 - at(a, r, 0)[2]);
  stand.matrix.copy(standing(at(a, r, LEVEL), [Math.sin(face), Math.cos(face)]));
  room.add(stand);
  const pivot = new THREE.Group();
  pivot.name = 'wardrobe-mirror';
  pivot.position.set(0, 0.3 + t / 2, 0);
  stand.add(pivot);
  const glass = mirror(w, t, shape);
  pivot.add(glass);
  const rim = hole.map(([p, q]) => [p, q - t / 2, 0]);
  rim.push(rim[0]);
  bend(pivot, rim.map(([p, q]) => [p, q, 0.01]), 0.045, frameMat, 48, 6);
  const back = new THREE.Mesh(new THREE.ShapeGeometry(shape, 8).rotateY(Math.PI).translate(0, 0, -0.02), mats.drum);
  pivot.add(back);
  for (const k of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.75, 8), frameMat);
    post.position.set(k * (w / 2 + 0.1), 0.875, 0);
    stand.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), frameMat);
    knob.position.set(k * (w / 2 + 0.1), 1.78, 0);
    stand.add(knob);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.6), frameMat);
    foot.position.set(k * (w / 2 + 0.1), 0.03, 0);
    stand.add(foot);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, w + 0.2, 6).rotateZ(Math.PI / 2), frameMat);
  bar.position.set(0, 0.22, 0);
  stand.add(bar);
  return pivot;
}

// The dress form by the mirror, in a long brown coat over a brown pinstriped suit, and a folding
// screen beside it.
function dressing(room, mats) {
  const form = new THREE.Group();
  form.position.set(...FORM_AT);
  form.rotation.y = FORM_TURN;
  room.add(form);
  const lathe = (profile, material, segs = 14) => {
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs), material);
    form.add(mesh);
    return mesh;
  };
  const stripes = canvasTex(64, 64, (pen) => {
    pen.fillStyle = '#4A3424';
    pen.fillRect(0, 0, 64, 64);
    pen.fillStyle = '#7A6248';
    for (let i = 0; i < 64; i += 8) pen.fillRect(i, 0, 1, 64);
  });
  stripes.wrapS = THREE.RepeatWrapping;
  stripes.repeat.set(10, 1);
  const suit = std('#FFFFFF', { rough: 0.85, flat: false });
  suit.map = stripes;
  lathe([[0.001, 1.05], [0.16, 1.06], [0.18, 1.22], [0.2, 1.42], [0.22, 1.58], [0.12, 1.66], [0.05, 1.7], [0.001, 1.71]], suit);
  lathe([[0.001, 0.62], [0.27, 0.6], [0.24, 0.85], [0.21, 1.15], [0.23, 1.42], [0.25, 1.56], [0.14, 1.64], [0.06, 1.69], [0.001, 1.7]], std('#5A3A20', { rough: 0.9, flat: false, side: THREE.DoubleSide }), 16).scale.set(1.05, 1, 0.82);
  lathe([[0.001, 1.7], [0.05, 1.72], [0.06, 1.8], [0.001, 1.84]], std('#D8C8A8', { rough: 0.8 }));
  // The coat's collar, lapels, buttons and flaps.
  const wool = std('#6A4426', { rough: 0.9, flat: false, side: THREE.DoubleSide });
  lathe([[0.15, 1.54], [0.2, 1.6], [0.215, 1.72], [0.17, 1.74], [0.15, 1.62]], wool, 16).scale.set(1.05, 1, 0.9);
  for (const s of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.4, 0.014), wool);
    lapel.position.set(s * 0.07, 1.42, coatR(1.42) * 0.82 + 0.006);
    lapel.rotation.set(0, -s * 0.22, s * 0.3);
    form.add(lapel);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.012), wool);
    flap.position.set(s * 0.13, 0.92, coatR(0.92) * 0.82 * 0.97 + 0.01);
    flap.rotation.set(0.05, -s * 0.35, s * 0.06);
    form.add(flap);
  }
  const horn = std('#2A1A0E', { rough: 0.6, flat: false });
  for (let k = 0; k < 5; k += 1) {
    const y = 0.78 + k * 0.14;
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 8).rotateX(Math.PI / 2), horn);
    button.position.set(0.02, y, coatR(y) * 0.82 + 0.004);
    form.add(button);
  }
  // The slit in the left breast, a dark line where the lining shows.
  const [rx, ry, rz] = FORM.rest.dir;
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.012), horn);
  slit.position.set(0.09 + rx * 0.15, 1.12 + ry * 0.15 - 0.012, 0.075 + rz * 0.15 - 0.012);
  slit.rotation.x = -0.2;
  form.add(slit);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 6), mats.brass);
  pole.position.y = 0.31;
  form.add(pole);
  for (let k = 0; k < 3; k += 1) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.34), mats.brass);
    leg.position.set(Math.sin((k * TAU) / 3) * 0.15, 0.02, Math.cos((k * TAU) / 3) * 0.15);
    leg.rotation.y = (k * TAU) / 3;
    form.add(leg);
  }
  const screen = new THREE.Group();
  screen.position.set(...at(MIRROR - 0.42, R - 0.55, LEVEL));
  screen.rotation.y = MIRROR - 0.42;
  room.add(screen);
  const silk = canvasTex(64, 128, (pen) => {
    pen.fillStyle = '#5A1E22';
    pen.fillRect(0, 0, 64, 128);
    pen.strokeStyle = '#C8A050';
    pen.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      pen.beginPath();
      pen.arc(32, 20 + i * 24, 8, 0, TAU);
      pen.stroke();
    }
  });
  const cloth = std('#FFFFFF', { rough: 0.8 });
  cloth.map = silk;
  for (let i = -1; i <= 1; i += 1) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.03), cloth);
    panel.position.set(i * 0.47, 0.9, Math.abs(i) * 0.14);
    panel.rotation.y = -i * 0.55;
    screen.add(panel);
  }
}

///////////////
// Trying things on
///////////////

// The five outfits: what each is called, and what the figure in the mirror wears in it: jacket,
// sleeves, trousers, shoes, what shows at the neck, a tie, and a long coat over it all (how far down
// it reaches), a scarf, a hat, a stick of celery. `own` is what the owner came in.
const OUTFITS = [
  { id: 'pinstripe', name: 'Brown pinstripe and long coat', jacket: '#4A3424', sleeves: '#8E6E46', legs: '#4A3424', shoes: '#ECE4D0', neck: '#A8BCD0', tie: '#6A1E22', coat: ['#8E6E46', 1] },
  { id: 'blue', name: 'Blue suit', jacket: '#1C2A5A', sleeves: '#1C2A5A', legs: '#1C2A5A', shoes: '#B0302A', neck: '#E8E4DC', tie: '#8A2A30' },
  { id: 'leather', name: 'Leather jacket', jacket: '#141210', sleeves: '#141210', legs: '#26262C', shoes: '#141210', neck: '#4A2028' },
  { id: 'cricket', name: 'Cricket whites and a stick of celery', jacket: '#EEE6D2', sleeves: '#EEE6D2', legs: '#DCD4C0', shoes: '#F0EAE0', neck: '#E8E0CC', coat: ['#EEE6D2', 0.55], celery: true },
  { id: 'scarf', name: 'Long scarf and hat', jacket: '#6A3A2A', sleeves: '#6A3A2A', legs: '#5A4A36', shoes: '#3A2414', neck: '#D8CCB0', coat: ['#6A3A2A', 0.9], scarf: true, hat: true },
];
const OWN = { jacket: '#2A3440', sleeves: '#2A3440', legs: '#2A2E3A', shoes: '#1A1410', neck: '#2A3440' };
const SCARF = ['#A04A2A', '#C8A040', '#6A7A3A', '#8A5A7A', '#D8C8A0', '#3A5A7A', '#B07A3A'];

// The scarf's stripes, `n` of them, `each` long, falling from (x, y) in front.
function scarfFall(cloth, x, y, z, n, each, seed) {
  for (let i = 0; i < n; i += 1) cloth.add(new THREE.BoxGeometry(0.12, each, 0.02), new THREE.Matrix4().makeTranslation(x + Math.sin(i * 0.7 + seed) * 0.01, y - each * (i + 0.5), z), SCARF[(i + seed) % SCARF.length]);
}

// The owner as the mirror sees them: a plain figure standing where the owner stands, facing where
// they look, on the layer only the mirror draws. Its pieces each keep their own material, so an
// outfit is a change of colours and of what shows.
function figure(room) {
  const body = new THREE.Group();
  body.visible = false;
  room.add(body);
  const paint = (color, extra = {}) => std(color, { rough: 0.85, flat: false, ...extra });
  const m = { skin: paint('#D8A888'), hair: paint('#3A2418'), jacket: paint('#2A3440'), sleeves: paint('#2A3440'), legs: paint('#2A2E3A'), shoes: paint('#1A1410'), neck: paint('#2A3440'), tie: paint('#6A1E22'), coat: paint('#8E6E46', { side: THREE.DoubleSide }), hat: paint('#5A3A22'), celery: paint('#8AC050') };
  const add = (geometry, material, at, turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    body.add(mesh);
    return mesh;
  };
  const eye = PLAN.eye;
  add(new THREE.SphereGeometry(0.105, 8, 6).scale(0.9, 1.05, 1), m.skin, [0, eye - 0.02, 0]);
  add(new THREE.SphereGeometry(0.11, 8, 3, 0, TAU, 0, 1.3).scale(0.92, 1, 1.02), m.hair, [0, eye - 0.01, 0.01]);
  add(new THREE.CylinderGeometry(0.045, 0.05, 0.12, 6, 1, true), m.skin, [0, eye - 0.15, 0]);
  add(new THREE.CylinderGeometry(0.19, 0.16, 0.6, 8).scale(1, 1, 0.62), m.jacket, [0, eye - 0.5, 0]);
  add(new THREE.CircleGeometry(0.07, 3).rotateZ(-Math.PI / 2).scale(0.9, 1.6, 1).rotateY(Math.PI), m.neck, [0, eye - 0.3, -0.103]);
  const tie = add(new THREE.BoxGeometry(0.045, 0.34, 0.012), m.tie, [0, eye - 0.42, -0.106]);
  for (const side of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.052, 0.045, 0.6, 6), m.sleeves, [side * 0.235, eye - 0.52, 0], [0, 0, side * 0.08]);
    add(new THREE.SphereGeometry(0.045, 6, 4), m.skin, [side * 0.26, eye - 0.86, 0]);
    add(new THREE.CylinderGeometry(0.07, 0.055, 0.86, 6), m.legs, [side * 0.09, 0.47, 0]);
    add(new THREE.BoxGeometry(0.1, 0.07, 0.25), m.shoes, [side * 0.09, 0.035, -0.04]);
  }
  const coat = add(new THREE.CylinderGeometry(0.2, 0.27, 1, 8, 1, true).translate(0, -0.5, 0).scale(1, 1, 0.7), m.coat, [0, eye - 0.32, 0.005]);
  const scarf = bundle();
  scarf.add(new THREE.TorusGeometry(0.075, 0.03, 4, 10).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0, eye - 0.2, 0), SCARF[0]);
  scarfFall(scarf, -0.07, eye - 0.22, -0.11, 7, 0.16, 1);
  scarfFall(scarf, 0.08, eye - 0.22, -0.11, 9, 0.16, 4);
  const wrap = scarf.done(body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }));
  const hat = new THREE.Group();
  hat.position.set(0, eye + 0.06, 0.01);
  body.add(hat);
  hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 12), m.hat));
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.13, 10), m.hat);
  crown.position.y = 0.07;
  hat.add(crown);
  const celery = new THREE.Group();
  celery.position.set(0.1, eye - 0.32, -0.1);
  celery.rotation.z = -0.15;
  body.add(celery);
  for (const k of [-1, 0, 1]) {
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.14, 4), m.celery);
    stick.position.set(k * 0.012, 0.03, 0);
    stick.rotation.z = k * 0.15;
    celery.add(stick);
  }
  body.traverse((part) => part.layers.set(SEEN));
  return { body, m, tie, coat, wrap, hat, celery };
}

// Dress the figure in an outfit, or in the owner's own clothes.
function dress(fig, outfit) {
  const look = outfit ?? OWN;
  for (const slot of ['jacket', 'sleeves', 'legs', 'shoes', 'neck']) fig.m[slot].color.set(look[slot]);
  fig.tie.visible = Boolean(look.tie);
  if (look.tie) fig.m.tie.color.set(look.tie);
  fig.coat.visible = Boolean(look.coat);
  if (look.coat) {
    fig.m.coat.color.set(look.coat[0]);
    fig.coat.scale.y = look.coat[1];
  }
  fig.wrap.visible = Boolean(look.scarf);
  fig.hat.visible = Boolean(look.hat);
  fig.celery.visible = Boolean(look.celery);
}

// One outfit on its hanger, front to +z, hanging from the rail at y = 0.
function hung(cloth, outfit) {
  const at = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  cloth.add(HANGER.clone().scale(0.92, 1, 1), at(0, 0, 0), '#8A6236');
  cloth.add(new THREE.TorusGeometry(0.03, 0.006, 3, 8, Math.PI), at(0, 0.02, 0), '#B8913E');
  const long = outfit.coat ? 0.45 + 0.85 * outfit.coat[1] : 0;
  if (outfit.coat) cloth.add(garment(0.54, 0.16, long, 1.15), at(0, 0, -0.01), outfit.coat[0]);
  cloth.add(new THREE.BoxGeometry(0.34, 0.9, 0.04), at(0, -0.55, -0.06), outfit.legs);
  cloth.add(garment(0.46, 0.17, 0.74, 1.0), at(0, 0, 0.005), outfit.jacket);
  cloth.add(new THREE.CircleGeometry(0.075, 3).rotateZ(-Math.PI / 2).scale(0.9, 1.7, 1), at(0, -0.17, 0.1), outfit.neck);
  if (outfit.tie) cloth.add(new THREE.BoxGeometry(0.045, 0.3, 0.012), at(0, -0.3, 0.104), outfit.tie);
  if (outfit.id === 'cricket') {
    for (const side of [-1, 1]) cloth.add(new THREE.BoxGeometry(0.018, 0.72, 0.008), at(side * 0.08, -0.45, 0.106), '#A02A2A');
    for (const k of [-1, 0, 1]) cloth.add(new THREE.CylinderGeometry(0.008, 0.01, 0.15, 4).rotateZ(k * 0.15 - 0.2), at(0.13 + k * 0.012, -0.22, 0.11), '#8AC050');
  }
  if (outfit.scarf) {
    scarfFall(cloth, -0.08, -0.05, 0.12, 8, 0.15, 1);
    scarfFall(cloth, 0.08, -0.05, 0.12, 10, 0.15, 4);
  }
  if (outfit.hat) {
    cloth.add(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 12), at(0, 0.1, 0), '#5A3A22');
    cloth.add(new THREE.CylinderGeometry(0.095, 0.115, 0.13, 10), at(0, 0.17, 0), '#5A3A22');
  }
  for (const side of [-1, 1]) cloth.add(new THREE.BoxGeometry(0.1, 0.07, 0.25), at(side * 0.08, -1.725, 0.08), outfit.shoes);
}

// The rail: a brass bar on two posts with feet, the five outfits hung from it, each turned a
// little to the room so it shows, each a part of its own to click.
function valet(room, mats) {
  const c = at(VALET.a, VALET.r, LEVEL);
  const rail = new THREE.Group();
  rail.position.set(...c);
  rail.rotation.y = VALET.a + Math.PI;
  room.add(rail);
  const pile = heap(rail);
  const high = 1.78;
  const half = VALET.long / 2;
  pile.put(mats.brass, new THREE.CylinderGeometry(0.016, 0.016, VALET.long + 0.1, 6).rotateZ(Math.PI / 2), [0, high, 0]);
  for (const side of [-1, 1]) {
    pile.put(mats.brass, new THREE.CylinderGeometry(0.02, 0.022, high, 6), [side * half, high / 2, 0]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.035, 6, 4), [side * half, high + 0.02, 0]);
    pile.put(mats.brass, new THREE.BoxGeometry(0.05, 0.04, 0.5), [side * half, 0.02, 0]);
  }
  pile.done();
  const shown = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
  const groups = OUTFITS.map((outfit, k) => {
    const group = new THREE.Group();
    group.name = `wardrobe-outfit-${outfit.id}`;
    group.position.set((k - 2) * (VALET.long - 0.3) / 4, high - 0.02, 0);
    group.rotation.y = -0.5;
    rail.add(group);
    const cloth = bundle();
    hung(cloth, outfit);
    cloth.done(group, shown);
    return group;
  });
  return groups;
}

///////////////
// The stair, the gallery and the doors
///////////////

function stair(room, pile, mats, iron) {
  const steps = 24;
  const [r0, r1] = [WARDROBE.column, WARDROBE.stair];
  // The handrail stops where the bridge to the gallery leaves the stair's side.
  const top = WARDROBE.a0 + WARDROBE.turn - 0.12;
  const open = top - Math.asin(WARDROBE.bridge / (r1 - 0.06));
  const sweep = WARDROBE.turn / steps;
  const rail = [];
  for (let i = 0; i < steps; i += 1) {
    const a = WARDROBE.a0 + i * sweep;
    const y = LEVEL + ((UP - LEVEL) * (i + 0.6)) / steps;
    const tread = new THREE.CylinderGeometry(r1, r1, 0.05, 3, 1, false, a, sweep);
    pile.put(iron, tread, [CX, y - 0.025, CZ]);
    const nose = new THREE.BoxGeometry(0.05, 0.04, r1 - r0);
    pile.put(mats.brass, nose, at(a, (r0 + r1) / 2, y), [0, a, 0]);
    const post = new THREE.CylinderGeometry(0.012, 0.012, 0.92, 4);
    if (a + sweep / 2 < open) pile.put(iron, post, at(a + sweep / 2, r1 - 0.06, y + 0.46));
  }
  for (let i = 0; i <= 48; i += 1) {
    const a = WARDROBE.a0 + (i / 48) * (open - WARDROBE.a0);
    rail.push(at(a, r1 - 0.06, LEVEL + (UP - LEVEL) * Math.min(1, ((a - WARDROBE.a0) / WARDROBE.turn) * (1 + 1 / steps)) + 0.95));
  }
  bend(room, rail, 0.025, mats.brass, 72, 5);
  const column = new THREE.CylinderGeometry(WARDROBE.column, WARDROBE.column, TOP - LEVEL, 14, 1, true);
  pile.put(mats.brass, column, [CX, (TOP + LEVEL) / 2, CZ]);
  for (const y of [LEVEL + 0.1, UP + 0.05, TOP - 0.3]) pile.put(mats.bronze, new THREE.CylinderGeometry(0.52, 0.52, 0.16, 14), [CX, y, CZ]);
  // The bridge from the top step to the gallery.
  // It runs from the treads to the gallery's edge, its rails as far as the gallery's railing.
  const span = [r1 - 0.21, WARDROBE.inner - 0.05];
  const mid = (span[0] + span[1]) / 2;
  const reach = Math.sqrt((WARDROBE.inner + 0.05) ** 2 - WARDROBE.bridge ** 2);
  pile.put(iron, new THREE.BoxGeometry(WARDROBE.bridge * 2 + 0.04, 0.06, span[1] - span[0] + 0.1), at(top, mid, UP - 0.03), [0, top, 0]);
  for (const k of [-1, 1]) {
    const across = [Math.cos(top) * WARDROBE.bridge * k, -Math.sin(top) * WARDROBE.bridge * k];
    const c = at(top, (span[0] + reach) / 2, UP + 0.95);
    pile.put(mats.brass, new THREE.BoxGeometry(0.04, 0.04, reach - span[0]), [c[0] + across[0], c[1], c[2] + across[1]], [0, top, 0]);
  }
}

function gallery(room, pile, mats, floor) {
  const IN = WARDROBE.inner;
  const deck = new THREE.Mesh(new THREE.RingGeometry(IN, R, 72, 1).rotateX(-Math.PI / 2), floor);
  deck.position.set(CX, UP, CZ);
  room.add(deck);
  const under = new THREE.RingGeometry(IN, R, 72, 1).rotateX(Math.PI / 2);
  pile.put(mats.drum, under, [CX, UP - 0.22, CZ]);
  const fascia = new THREE.CylinderGeometry(IN, IN, 0.22, 72, 1, true);
  pile.put(mats.bronze, fascia, [CX, UP - 0.11, CZ]);
  const inner = new THREE.CylinderGeometry(IN - 0.01, IN - 0.01, 0.22, 72, 1, true);
  pile.put(mats.bronze, inner.scale(-1, 1, 1), [CX, UP - 0.11, CZ]);
  // The railing, open where the bridge comes in.
  const top = WARDROBE.a0 + WARDROBE.turn - 0.12;
  const gap = (WARDROBE.bridge + 0.1) / (IN + 0.05);
  const from = top + gap;
  const sweep = TAU - 2 * gap;
  for (const [h, r] of [[0.95, 0.03], [0.12, 0.02]]) {
    const ring = new THREE.TorusGeometry(IN + 0.05, r, 3, 48, sweep).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + from + sweep);
    pile.put(mats.brass, ring, [CX, UP + h, CZ]);
  }
  for (let a = from; a < from + sweep; a += 0.1) pile.put(mats.iron, new THREE.BoxGeometry(0.022, 0.83, 0.022), at(a, IN + 0.05, UP + 0.53), [0, a, 0]);
}

// The double doors from the corridor, in a frame of the corridor's own round. Each leaf turns
// into the room about its outer edge.
function doors(room, mats, oak) {
  const x = CX + R - 0.27;
  const look = [-1, 0];
  const hole = outline('door', WARDROBE.door, ARCH.tall);
  const frame = new THREE.Shape([[FRAME, 0], [FRAME, LINTEL], [-FRAME, LINTEL], [-FRAME, 0], ...hole].map(([p, q]) => new THREE.Vector2(p, q)));
  const plate = new THREE.Mesh(new THREE.ShapeGeometry(frame, 1), mats.drum);
  plate.matrixAutoUpdate = false;
  plate.matrix.copy(standing([x, LEVEL, CZ], look));
  room.add(plate);
  const leaves = [];
  for (const k of [-1, 1]) {
    const half = hole.filter(([p]) => p * k >= -0.001).map(([p, q]) => [p, q]);
    if (k < 0) half.push([0, 0]);
    else half.unshift([0, 0]);
    const shape = new THREE.Shape(half.map(([p, q]) => new THREE.Vector2(p - k * LEAF, q)));
    const leaf = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.025), oak);
    const hinge = new THREE.Group();
    hinge.matrixAutoUpdate = false;
    hinge.userData.base = standing([x - 0.06, LEVEL, CZ], look).multiply(new THREE.Matrix4().makeTranslation(k * LEAF, 0, 0));
    hinge.matrix.copy(hinge.userData.base);
    hinge.add(leaf);
    for (const h of [0.5, 1.6]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.8 * LEAF, 0.04, 0.07), mats.brass);
      band.position.set(-k * LEAF / 2, h, 0);
      hinge.add(band);
    }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.09, 14), basic('#E8A858'));
    glow.position.set(-k * LEAF / 2, 2.0, 0.03);
    hinge.add(glow);
    const back = glow.clone();
    back.position.z = -0.03;
    back.rotation.y = Math.PI;
    hinge.add(back);
    room.add(hinge);
    leaves.push({ hinge, k });
  }
  return leaves;
}

// Turn the doors `open`, 0 shut to 1 wide.
function swing(leaves, open) {
  const ease = open * open * (3 - 2 * open);
  for (const { hinge, k } of leaves) {
    hinge.matrix.copy(hinge.userData.base).multiply(new THREE.Matrix4().makeRotationY(k * ease * WARDROBE.swing));
    hinge.matrixWorldNeedsUpdate = true;
  }
}

///////////////
// The room
///////////////

export function build({ zones, mats }) {
  const room = zones.wardrobe;
  const pile = heap(room);
  const wood = panelling();
  const floor = boards('#5A3A22');
  const iron = std('#1E1A18', { rough: 0.5, metal: 0.4 });
  const gilt = std('#C8A050', { rough: 0.3, metal: 0.6 });
  drum(room, wood, [0, LINTEL, 3.6, 6.3, 9]);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2), boards('#4A2E1A'));
  ground.position.set(CX, LEVEL + 0.003, CZ);
  room.add(ground);
  const rug = new THREE.Mesh(new THREE.RingGeometry(WARDROBE.stair + 0.24, WARDROBE.stair + 1.74, 48).rotateX(-Math.PI / 2), std('#5A1E22', { rough: 1 }));
  rug.position.set(CX, LEVEL + 0.008, CZ);
  room.add(rug);
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(Math.PI / 2), wood);
  ceiling.position.set(CX, TOP, CZ);
  room.add(ceiling);
  gallery(room, pile, mats, floor);
  stair(room, pile, mats, iron);

  // Clothes: under the gallery all round but for the door and the dressing corner; on the
  // gallery a rail at hand height and another above it, to the ceiling, with hats between.
  const cloth = bundle();
  const groundArcs = [[DOOR + 0.42, MIRROR - 0.62], [MIRROR + 0.62, DOOR + TAU - 0.42]];
  for (const [a0, a1] of groundArcs) {
    rack(cloth, pile, mats, a0, a1, LEVEL + 1.95, 1.3, a0 * 100);
    hats(cloth, a0, a1, LEVEL + 2.35, a0 * 31);
    shoes(cloth, pile, mats, a0, a1, Math.round(a0 * 10));
    for (const y of [LEVEL + 2.33, LEVEL + 3.05]) {
      const ledge = new THREE.RingGeometry(R - 0.55, R, Math.round((a1 - a0) * 12), 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2);
      pile.put(mats.drum, ledge, [CX, y, CZ]);
    }
    hatboxes(cloth, a0, a1, LEVEL + 3.06, a0 * 57);
  }
  const scarf = SCARF_STAND.a + TAU;
  const galleryArcs = [[scarf + 0.24 - TAU, scarf - 0.24]];
  for (const [a0, a1] of galleryArcs) {
    rack(cloth, pile, mats, a0, a1, UP + 1.85, 1.25, 900 + a0, 0.09);
    rack(cloth, pile, mats, a0, a1, UP + 3.75, 1.3, 1700 + a0, 0.13);
    hats(cloth, a0, a1, UP + 4.65, 77);
    const ledge = new THREE.RingGeometry(R - 0.55, R, 64, 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2);
    pile.put(mats.drum, ledge, [CX, UP + 4.64, CZ]);
  }
  const hook = new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI);
  pile.put(mats.brass, hook, at(scarf, R - 0.08, UP + 1.55), [0, scarf + Math.PI / 2, Math.PI]);
  cloth.done(room, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide }));

  // The rolling ladder up to the high rail.
  const ladder = MIRROR - Math.PI + 0.5;
  for (const k of [-0.25, 0.25]) pile.put(mats.drum, new THREE.BoxGeometry(0.05, 3.9, 0.05), at(ladder + k / (R - 0.75), R - 0.75, UP + 1.95), [0, ladder, 0]);
  for (let i = 0; i < 11; i += 1) pile.put(mats.brass, new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5).rotateZ(Math.PI / 2), at(ladder, R - 0.75, UP + 0.2 + i * 0.35), [0, ladder, 0]);

  // The chandelier round the column, and the lamps under the gallery.
  const glass = basic('#FFE2A8');
  pile.put(mats.brass, new THREE.TorusGeometry(1.15, 0.035, 4, 32).rotateX(Math.PI / 2), [CX, TOP - 2.0, CZ]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.75, 0.03, 4, 24).rotateX(Math.PI / 2), [CX, TOP - 1.55, CZ]);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    pile.put(glass, new THREE.OctahedronGeometry(0.08), at(a, 1.15, TOP - 1.9));
    if (i % 3 === 0) pile.put(mats.brass, new THREE.CylinderGeometry(0.008, 0.008, 2.0, 3), at(a, 1.15, TOP - 1.0));
  }
  for (let i = 0; i < 10; i += 1) {
    const a = DOOR + 0.6 + (i / 10) * (TAU - 1.2);
    pile.put(glass, new THREE.OctahedronGeometry(0.065), at(a, R - 0.2, UP - 0.45));
    pile.put(mats.brass, new THREE.CylinderGeometry(0.1, 0.03, 0.12, 6), at(a, R - 0.14, UP - 0.36));
  }
  pile.done();

  const mirrorGlass = cheval(room, mats, gilt);
  dressing(room, mats);
  const rail = valet(room, mats);
  const fig = figure(room);
  dress(fig, null);
  const leaves = doors(room, mats, std('#4A2A16', { rough: 0.6 }));

  const lamps = [
    ['#FFD8A0', 3.2, 16, [CX, TOP - 2.4, CZ]],
    ['#FFC890', 2.2, 10, at(MIRROR, R - 2.5, LEVEL + 2.6)],
    ['#FFD2A0', 1.8, 10, at(MIRROR - Math.PI + 0.3, R - 1.3, UP + 2.4)],
  ];
  const lit = lamps.map(([color, intensity, reach, where]) => {
    const lamp = new THREE.PointLight(color, intensity, reach, 1);
    lamp.position.set(...where);
    room.add(lamp);
    return lamp;
  });
  return { leaves, open: 0, mirror: mirrorGlass, outfits: rail, figure: fig, wearing: null, tried: {}, lamps: lit.map((lamp) => ({ lamp, base: lamp.color.clone(), full: lamp.intensity })) };
}

// The doors open as the owner comes near them on the ground floor, and shut behind them. The
// lamps go red with each stroke of the cloister bell. The figure in the mirror stands where the
// owner stands.
const RED = new THREE.Color('#FF2A18');
export function idle(t, parts, drive = {}) {
  if (!parts?.leaves) return;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  for (const { lamp, base, full } of parts.lamps) {
    lamp.color.copy(base).lerp(RED, bell);
    lamp.intensity = full * (1 + 0.8 * bell);
  }
  const feet = drive.feet;
  const inside = Boolean(feet && Math.hypot(feet.x - CX, feet.z - CZ) < R);
  parts.figure.body.visible = inside;
  if (inside) {
    parts.figure.body.position.set(feet.x, feet.y, feet.z);
    parts.figure.body.rotation.y = feet.yaw ?? 0;
  }
  const near = feet && feet.y < LEVEL + 1 && Math.hypot(feet.x - (CX + R), feet.z - CZ) < 3.4;
  const goal = near ? 1 : 0;
  const step = Math.min(0.1, Math.max(0, t - (parts.last ?? t)));
  parts.last = t;
  parts.open = goal > parts.open ? Math.min(goal, parts.open + step * 1.4) : Math.max(goal, parts.open - step * 0.9);
  swing(parts.leaves, parts.open);
}

// Tilting the mirror on its stand; trying on an outfit from the rail, or taking it off again.
const outfitControls = OUTFITS.map((outfit) => ({
  id: `wardrobe-outfit-${outfit.id}`,
  part: `wardrobe-outfit-${outfit.id}`,
  kind: 'outfit',
  label: `${outfit.name}: try it on`,
  seconds: 1.0,
  move(p, parts, state) {
    if (!parts?.figure) return;
    if (parts.tried[outfit.id] !== state.count) {
      parts.tried[outfit.id] = state.count;
      parts.wearing = parts.wearing === outfit.id ? null : outfit.id;
      dress(parts.figure, OUTFITS.find((entry) => entry.id === parts.wearing));
    }
    const group = parts.outfits.find((entry) => entry.name === `wardrobe-outfit-${outfit.id}`);
    group.rotation.z = Math.sin(p * Math.PI * 4) * 0.06 * (1 - p);
  },
}));
export const controls = [...outfitControls, {
  id: 'wardrobe-mirror',
  part: 'wardrobe-mirror',
  kind: 'mirror',
  label: 'Cheval mirror',
  seconds: 1.4,
  move(p, parts) {
    if (parts?.mirror) parts.mirror.rotation.x = Math.sin(p * Math.PI) * 0.16;
  },
}];
