// The wardrobe, as the tenth Doctor dressed in it: a tall round room of dark wood, galleried storey
// over storey round an ornate bronze column set with lit roundels, up into a dome of glowing glass
// panes under a brass-and-glass lantern. An iron spiral stair climbs the column to the first gallery,
// which is walked; the two over it are seen. Clothes of every era hang on every wall, rail over rail,
// hats on the shelves above them and shoes on the racks beneath, between bronze pilasters that carry
// a lantern at every storey. A cheval mirror stands by the dress form, and it is a real mirror: the
// owner is in it, in whatever they have tried on from the rail of five outfits beside it, or from the
// stand before the column, where the eleventh Doctor's has a place of its own with his fez. Across the
// room a chaise, trunks, two dressed mannequins and a hat stand stand on a round Persian carpet.
// Double doors open on their own as the owner comes to them.
// Its surfaces are worn and shaded with the ship kit's wear (storyboard/shipkit.js).
import { THREE, std, basic, canvasTex, glow } from '../../../../storyboard/rig.js';
import { wear, relief, cheaperLamps, occlude, palette } from '../../../../storyboard/shipkit.js';
import { pools, LOW } from './glowing.js';
import { TAU, heap, gallifreyan, tube as bend } from '../kit.js';
import { LEVEL, WARDROBE, VALET, SHOWPIECE, DRESSING, SCARF_STAND, PARLOUR, PLAN, ARCH, tollAt } from '../plan.js';
import { outline, standing } from './corridors.js';
import { loadProp, loadPicture, placed } from '../props/props.js';

const [CX, CZ] = WARDROBE.at;
const R = WARDROBE.r;
const UP = WARDROBE.gallery;                        // the gallery's floor
const STOREYS = [UP, UP + 2.65, UP + 4.25];          // the first walked, the two over it only seen and closer, as the target's tiers
const UPPER_IN = R - 1.25;                              // how far in the galleries over the first reach, from the middle: shallow ledges, as the target's, so their bays of coats show from the floor
const TOP = LEVEL + 9.4;                           // the walls' top, where the dome springs
const DOME = { rise: 3.4, lantern: 0.95 };          // how far the dome's crown stands over its springing, and the lantern's radius
const SHIP = 'tardis-wardrobe';                     // the wear's own fill and programs for this room (storyboard/wear)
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
// The bronze pilasters between the bays round the wall, a pair either side of the doors.
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const DISC = new THREE.CircleGeometry(1, 18);                        // a lit roundel's face, facing +z
const RIM = new THREE.TorusGeometry(1, 0.14, 3, 18);                 // the gilt rim round it
// The cast sunburst a lamp sits in: a shallow dish of 24 rays, its picture across it.
const BURST = (() => {
  const shape = new THREE.CylinderGeometry(0.92, 1, 0.045, 24, 1).rotateX(Math.PI / 2);
  const { position, uv } = shape.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + position.getX(i) / 2, 0.5 + position.getY(i) / 2);
  return shape;
})();
const SPOT = new THREE.CircleGeometry(1, 10);                        // a small roundel, or its gilt back
// A hexagonal bronze frame round a roundel, its face toward +z, 1 across its flats' middle.
const HEX = new THREE.CylinderGeometry(1, 1, 1, 6, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 6);
const BUTTON = new THREE.SphereGeometry(1, 6, 4);
const LANTERN = new THREE.CylinderGeometry(0.06, 0.06, 0.2, 6);      // a pilaster lantern's glass
// A cast leaf on the column's vines: a pointed oval, 12 cm long.
const LEAF_SHAPE = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.06);
  shape.quadraticCurveTo(0.045, 0, 0, 0.06);
  shape.quadraticCurveTo(-0.045, 0, 0, -0.06);
  return new THREE.ShapeGeometry(shape, 3);
})();
// A brass figure carrying each pilaster's band at every storey: a turned body under a crowned head.
const FIGURE = new THREE.LatheGeometry([[0.001, 0], [0.085, 0], [0.065, 0.06], [0.05, 0.22], [0.062, 0.36], [0.075, 0.44], [0.08, 0.48], [0.04, 0.51], [0.05, 0.56], [0.052, 0.6], [0.07, 0.64], [0.075, 0.68], [0.001, 0.69]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
const FASCIA = 0.42;
const GROUND_RAIL = LEVEL + 2.5;                    // the ground floor's coat rail, high under the portholes
const FAN = Math.PI / 2 - 0.4;                                    // how far the ground rail's coats turn to face the room
const BAY_RAIL = 2.1;                                // the first gallery's rail over its floor
const HIGH_RAIL = 1.3;                               // and those over it, whose clothes are at HIGH_CLOTH of their size
const HIGH_CLOTH = 0.72;
const PILASTERS = Array.from({ length: 8 }, (_, k) => DOOR + Math.PI / 8 + (k * Math.PI) / 4);
// Slimmer piers halfway between them up the galleries' walls, so each gallery bay is about the
// target's, some two and a half metres, its rail lit by a caged lantern on the pier either side.
const MIDPIERS = PILASTERS.map((p) => p + Math.PI / 8);
// Where the ladder stands on the first gallery, up through the second's floor.
const LADDER = MIRROR - Math.PI + 0.5;
// Arcs [a0, a1] round the wall with the pilasters' bays cut out of them, each `gap` either side.
function bays(arcs, gap = 0.075, piers = PILASTERS) {
  const out = [];
  for (const [a0, a1] of arcs) {
    const cuts = [];
    for (const p of piers) for (let k = -2; k <= 2; k += 1) { const c = p + k * TAU; if (c > a0 && c < a1) cuts.push(c); }
    cuts.sort((p, q) => p - q);
    let from = a0;
    for (const c of cuts) {
      if (c - gap - from > 0.12) out.push([from, c - gap]);
      from = c + gap;
    }
    if (a1 - from > 0.12) out.push([from, a1]);
  }
  return out;
}

// The dress form by the mirror, where it stands and which way it faces, and its coat's radius.
const FORM_AT = at(DRESSING.form.a, DRESSING.form.r, LEVEL);
const FORM_TURN = DRESSING.form.a + Math.PI + 0.4;
const COAT_R = [[0.62, 0.27], [0.85, 0.24], [1.15, 0.21], [1.42, 0.23], [1.56, 0.25]];   // the coat's radius up its length
const coatR = (y) => {
  const k = COAT_R.findIndex(([h]) => h >= y);
  if (k <= 0) return COAT_R[Math.max(0, k)][1];
  const [h0, r0] = COAT_R[k - 1];
  const [h1, r1] = COAT_R[k];
  return r0 + ((r1 - r0) * (y - h0)) / (h1 - h0);
};
// The pocket on each Doctor's outfit on the ground floor that his sonic screwdriver stands in
// (sonics.js): on an outfit of the rail or on the stand by the column, on the dress form's coat or on one of the two mannequins, the
// middle of its mouth across and up from the wearer's own origin as one faces them (the rail's bar,
// the floor), how far what is in it leans, its thread, and how much of
// the small lamp's light its cloth takes.
export const POCKETS = [
  { sonic: 'tenth', outfit: 'pinstripe', at: [0.136, -0.49], lean: 0.1, thread: '#C49A68', lit: 0.75 },
  { sonic: 'river', outfit: 'blue', at: [0.108, -0.45], lean: 0.1, thread: '#56608A', lit: 2.2 },
  { sonic: 'ninth', outfit: 'leather', at: [0.125, -0.47], lean: 0.08, thread: '#4A423A', lit: 1.8 },
  { sonic: 'fifth', outfit: 'cricket', at: [0.14, -0.52], lean: 0.1, thread: '#C43A34', lit: 0.22 },
  { sonic: 'fourth', outfit: 'scarf', at: [0.19, -0.52], lean: 0.1, thread: '#8A5A3A', lit: 1.2 },
  { sonic: 'burnt', form: true, at: [0.13, 1.2], lean: 0.1, thread: '#C8A070', lit: 0.6 },
  { sonic: 'eighth', stand: 0, at: [0.062, 1.62], lean: 0.08, thread: '#A88A5A', lit: 0.6 },
  { sonic: 'eleventh', outfit: 'eleventh', at: [0.147, -0.5], lean: 0.1, thread: '#D2B48A', lit: 1.5 },
  { sonic: 'third', stand: 1, at: [0.17, 1.62], lean: 0.08, thread: '#7A3A40', lit: 2.4 },
];
// Whoever wears a pocket: their frame in the world (x across as one faces them, y up, z out of their
// front), the meshes of their clothes, whether those are the modelled ones yet, and what the pocket is
// to hang with.
export function wearer(room, parts, pocket) {
  const meshes = [];
  const all = (from) => from.traverse((child) => child.isMesh && !child.isInstancedMesh && child.material.visible !== false && child.layers.isEnabled(0) && meshes.push(child));
  if (pocket.outfit) {
    const host = parts?.outfits?.find((group) => group.name === `wardrobe-outfit-${pocket.outfit}`) ?? room.getObjectByName(`wardrobe-outfit-${pocket.outfit}`);
    const real = host.children.find((child) => child.name === `wardrobe-fit-${pocket.outfit}`);
    host.updateWorldMatrix(true, false);
    all(real ?? host.children.find((child) => child.name === 'standin') ?? host);
    return { frame: host.matrixWorld.clone(), meshes, real: Boolean(real), host };
  }
  const real = room.getObjectByName(pocket.form ? 'wardrobe-dress-form' : `wardrobe-form-${pocket.stand}`);
  const { a, r } = pocket.form ? DRESSING.form : PARLOUR.forms[pocket.stand];
  const turn = pocket.form ? FORM_TURN : a + Math.PI + FORM_TURNS[pocket.stand];
  const frame = new THREE.Matrix4().makeRotationY(turn).setPosition(...(pocket.form ? FORM_AT : square(a, r)(0, 0, 0)));
  all(real ?? room);
  room.updateWorldMatrix(true, false);
  return { frame: frame.premultiply(room.matrixWorld), meshes, real: Boolean(real), host: room };
}

// No chance: a number from 0 to 1 that is always the same for the same `n`.
export const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

///////////////
// Surfaces
///////////////

// The wall behind the clothes: cast bronze plates, gold where they catch the light, in raised
// panels framed in gilt, gone green with verdigris in their hollows.
function panelling() {
  const texture = canvasTex(256, 256, (pen) => {
    // Dark cast bronze with no joints: mottled, a faint cast ornament of scrolls in low relief, and
    // runs of verdigris.
    pen.fillStyle = '#46290F';
    pen.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 90; k += 1) {
      pen.fillStyle = k % 2 ? 'rgba(12,6,2,0.16)' : 'rgba(96,56,26,0.1)';
      pen.beginPath();
      pen.ellipse(hash(k * 2.3) * 256, hash(k * 4.1) * 256, 8 + 34 * hash(k * 7.7), 6 + 24 * hash(k * 3.9), hash(k) * 3, 0, TAU);
      pen.fill();
    }
    // The ornament: a scroll each way from a small rosette, twice to the tile, offset row to row.
    pen.lineCap = 'round';
    for (const [x0, y0] of [[64, 64], [192, 192]]) {
      for (const [color, dx, dy, width] of [['rgba(10,6,2,0.35)', 1.5, 1.5, 5], ['rgba(170,130,70,0.22)', 0, 0, 3]]) {
        pen.strokeStyle = color;
        pen.lineWidth = width;
        for (const s of [-1, 1]) {
          pen.beginPath();
          pen.moveTo(x0 + dx + s * 8, y0 + dy);
          pen.bezierCurveTo(x0 + dx + s * 30, y0 + dy - 30, x0 + dx + s * 50, y0 + dy + 30, x0 + dx + s * 60, y0 + dy);
          pen.stroke();
          pen.beginPath();
          pen.arc(x0 + dx + s * 52, y0 + dy - 2, 8, 0, TAU * 0.8);
          pen.stroke();
        }
        pen.beginPath();
        pen.arc(x0 + dx, y0 + dy, 6, 0, TAU);
        pen.stroke();
      }
    }
    for (let k = 0; k < 30; k += 1) {
      const x = hash(k * 2.3) * 256;
      const y0 = hash(k * 4.1) * 256;
      const run = pen.createLinearGradient(0, y0, 0, y0 + 60);
      run.addColorStop(0, 'rgba(60,110,84,0.22)');
      run.addColorStop(1, 'rgba(60,110,84,0)');
      pen.fillStyle = run;
      pen.fillRect(x, y0, 2 + 4 * hash(k), 60);
    }
    pit(pen, 256, 256, 160, 9);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  const wall = std('#D09A5C', { rough: 0.6, metal: 0.1, flat: false });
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
  const uv = [];
  const shade = new THREE.Color();
  return {
    add(geometry, matrix, paint) {
      const flat = (geometry.index ? geometry.toNonIndexed() : geometry).applyMatrix4(matrix);
      const p = flat.attributes.position;
      const tone = flat.attributes.tone;
      const cloth = flat.attributes.cloth;
      shade.set(paint);
      for (let i = 0; i < p.count; i += 1) {
        position.push(p.getX(i), p.getY(i), p.getZ(i));
        const k = tone ? tone.getX(i) : 1;
        color.push(shade.r * k, shade.g * k, shade.b * k);
        uv.push(cloth ? cloth.getX(i) : 0.97, cloth ? cloth.getY(i) : 0.5);
      }
      geometry.dispose();
    },
    done(parent, material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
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

const HUNG = ['#C8BC9C', '#5A5A34', '#4E4E2C', '#7A4426', '#6A3820', '#2A3450', '#232C42', '#5A3A24', '#4A3020', '#5A2024', '#682A28', '#3A3430', '#A89878', '#6A5A3C'];
const CLOTH = {
  suit: ['#1E2638', '#2A3448', '#4A3020', '#5A4028', '#3E3E26', '#4A4A2C', '#4A4640', '#2E2824', '#6A4E30'],
  coat: ['#B8AC88', '#4A4A28', '#5A5A30', '#6E3820', '#7A4426', '#222C44', '#4A3020', '#5E4228', '#5A3A2A', '#3A2A30', '#5A2024'],
  frock: ['#C8BC9C', '#6E3A22', '#4A4A2A', '#2A3450', '#5A1E22', '#7A5A38', '#4A3040', '#3A4A3A', '#5E2A20'],
  shirt: ['#D8D0BC', '#A8A490', '#B8A48C', '#9A9680', '#C8C0A8'],
}

// One garment on its hanger: a slab with shoulders, `wide` across (out from the rail), `thick`
// along it, hanging `long` below the rail, its hem `flare` times as wide as its shoulders.
function garment(wide, thick, long, flare, sleeves = false, seed = 0, waist = 0.7) {
  const s = wide / 2;
  const t = thick / 2;
  // The hem hangs unevenly: each corner a few centimetres longer or shorter.
  const hem = (k) => -long * (1 + 0.05 * (hash(seed * 3.3 + k) - 0.5));
  const mid = -0.12 - long * 0.36;
  // Three rings, front (+z) and back: the sloped shoulders, the waist taken in, the flared hem.
  const v = [
    [-s * 0.86, -0.17, -t], [s * 0.86, -0.17, -t], [s * 0.86, -0.17, t], [-s * 0.86, -0.17, t],
    [-s * waist, mid, -t * 0.9], [s * waist, mid, -t * 0.9], [s * waist, mid, t * 0.9], [-s * waist, mid, t * 0.9],
    [-s * flare, hem(1), -t * 1.3], [s * flare, hem(2), -t * 1.3], [s * flare, hem(3), t * 1.3], [-s * flare, hem(4), t * 1.3],
  ];
  // Where each corner falls on the painted cloth (CLOTHES): coats and suits on its left half,
  // gowns on its right; the sides on the cloth's dark edges.
  const left = sleeves ? 0.01 : 0.47;
  const span = 0.42;
  const reach = s * Math.max(flare, 0.86);
  const cloth = v.map(([x, y, z], i) => [left + span * (0.5 + (i % 4 === 0 || i % 4 === 3 ? -1 : 1) * (Math.abs(x) / reach) * 0.5) * (z > 0 || i % 4 > 1 ? 1 : 1), 1 + y / (long * 1.03)]);
  // Light falls on the shoulders; the folds darken toward the hem.
  const k0 = 0.85 + 0.3 * hash(seed * 9.1);
  const lit = [1.15, 1.15, 1.15, 1.15, 0.92, 0.92, 0.92, 0.92, 0.66, 0.66, 0.66, 0.66].map((k) => k * k0);
  const faces = [];
  // The back, toward the wall, is never seen and is left out.
  for (const o of [0, 4]) faces.push([o + 1, o + 5, o + 6, o + 2], [o + 2, o + 6, o + 7, o + 3], [o + 3, o + 7, o + 4, o]);
  const position = [];
  const tone = [];
  const uv = [];
  for (const [a, b, c, d] of faces) for (const i of [a, c, b, a, d, c]) {
    position.push(...v[i]);
    tone.push(lit[i]);
    // The sides take the cloth's dark edge.
    const side = (a % 4 === 1 && d % 4 === 2) || (a % 4 === 3 && d % 4 === 0);
    uv.push(side ? left + 0.002 : cloth[i][0], cloth[i][1]);
  }
  // The shoulders sloping up to the collar at the hook.
  for (const [x, y] of [[-s * 0.86, -0.17], [s * 0.86, -0.17], [0, -0.05]]) {
    position.push(x, y, t + 0.002);
    tone.push(1.15 * k0);
    uv.push(left + span * 0.5, 0.98);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1));
  geometry.setAttribute('cloth', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

// The cloth every garment is painted from, white to be tinted by each garment's own colour: one
// solid cloth with only faint darker folds down it and a little shade at the hem (coats on the
// left, gowns with deeper folds on the right); at the far right plain white, for everything else.
function drawClothes(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  const part = (x0, deep) => {
    const cw = w * 0.42;
    pen.fillStyle = '#F0F0F0';
    pen.fillRect(x0, 0, cw, h);
    for (let k = 0; k < 6; k += 1) {
      const x = x0 + cw * (0.1 + k * 0.16);
      const fold = pen.createLinearGradient(x - cw * 0.05, 0, x + cw * 0.05, 0);
      fold.addColorStop(0, 'rgba(0,0,0,0)');
      fold.addColorStop(0.5, `rgba(0,0,0,${deep ? 0.22 : 0.14})`);
      fold.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = fold;
      pen.fillRect(x - cw * 0.05, h * 0.25, cw * 0.1, h);
    }
    const hemShade = pen.createLinearGradient(0, h * 0.85, 0, h);
    hemShade.addColorStop(0, 'rgba(0,0,0,0)');
    hemShade.addColorStop(1, 'rgba(0,0,0,0.2)');
    pen.fillStyle = hemShade;
    pen.fillRect(x0, h * 0.85, cw, h * 0.15);
    pen.fillStyle = '#C8C8C8';
    pen.fillRect(x0, 0, cw * 0.03, h);
    pen.fillRect(x0 + cw * 0.97, 0, cw * 0.03, h);
  };
  part(0, false);
  part(w * 0.46, true);
}

// The hanger every garment hangs from: a flat triangle under the rail.
const HANGER = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.22, -0.1, 0, 0.22, -0.1, 0, 0, -0.01, 0, -0.22, -0.1, 0, 0, -0.01, 0, 0.22, -0.1, 0], 3));

// A rail of clothes round the wall from angle a0 to a1, `y` the rail's height, `drop` the most
// room below it. Returns how many garments it holds.
function rack(cloth, pile, mats, a0, a1, y, drop, seed, spacing = 0.06, gowns = false, fan = 0.95, across = 0.4) {
  const rail = new THREE.TorusGeometry(RAIL, 0.018, 3, Math.max(4, Math.round((a1 - a0) * 12)), a1 - a0).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + a1);
  pile.put(mats.brass, rail, [CX, y, CZ]);
  for (let a = a0 + 0.15; a < a1; a += 2.4 / RAIL) {
    const bracket = new THREE.BoxGeometry(0.03, 0.03, R - RAIL);
    pile.put(mats.brass, bracket, at(a, (R + RAIL) / 2, y), [0, a, 0]);
  }
  let n = 0;
  if (spacing >= 9) return n;
  for (let a = a0 + 0.1; a < a1 - 0.08; a += (spacing * (0.9 + 0.2 * hash(seed + n))) / RAIL) {
    const k = seed + n;
    const kind = (gowns ? ['coat', 'frock', 'coat', 'frock', 'suit', 'coat'] : ['suit', 'coat', 'frock', 'shirt', 'suit', 'coat'])[Math.floor(hash(k * 3.1) * 6)];
    // One muted colour each: cream, olive, rust, navy, brown, claret, now and then a pale one.
    const paint = HUNG[Math.floor(hash(k * 7.7) * HUNG.length)];
    const long = Math.min(drop, (gowns ? { suit: 0.95, coat: 1.45, frock: 1.55, shirt: 0.72 } : { suit: 0.85, coat: 1.15, frock: 1.2, shirt: 0.72 })[kind] * (0.9 + 0.2 * hash(k * 1.3)));
    const flare = { suit: 1.0, coat: 1.1, frock: 1.45, shirt: 0.95 }[kind];
    // Each faces the room, `across` wide at the shoulder, overlapping the one before it by about a
    // third, each a little in front of the last so they lie like shingles.
    const twist = (hash(k * 4.1) - 0.5) * 0.12;
    const wide = across * (0.94 + 0.12 * hash(k * 2.9));
    const hang = place(a, RAIL - 0.02 * (n % 3), y, a + Math.PI - fan + twist).multiply(new THREE.Matrix4().makeRotationX((hash(k * 6.7) - 0.5) * 0.06));
    cloth.add(garment(wide, 0.06 + 0.03 * hash(k * 5.3), long, Math.min(flare, 1.15), kind !== 'frock', k, 0.95), hang, paint);
    cloth.add(HANGER.clone().scale(wide / 0.5, 0.6, 1), hang, hash(k * 8.3) < 0.6 ? '#4A3018' : '#6A5030');
    n += 1;
  }
  return n;
}

// The painted racks: a rail's worth of clothes painted on a card hung just behind the real rail,
// cut out round them so the wall and the floor show below their hems. SPAN metres of rail to
// each canvas; DROP metres from the canvas's top (TOP_OVER over the rail) to its foot.
const SPAN = 8;
// The page's graphics level, read as graphics.js reads it: the query's, else the bridge's meta tag.
const GRAPHICS = (() => {
  const levels = ['low', 'medium', 'high', 'ultra'];
  const asked = new URLSearchParams(globalThis.location?.search ?? '').get('graphics');
  if (levels.includes(asked)) return asked;
  const saved = globalThis.document?.querySelector?.('meta[name="herdr-world-graphics"]')?.content;
  return levels.includes(saved) ? saved : 'medium';
})();
const DROP = 1.85;
const TOP_OVER = 0.12;
// Their colours: deep green, rust, brown, navy, claret, tan, charcoal, and about every sixth a
// cream or a white.
const COATS = ['#2E4430', '#3A4A2A', '#7A3E22', '#8A4A2A', '#4A2E1C', '#5E3E24', '#1E2A44', '#2A3656', '#5A1C22', '#6E2428', '#8A6A44', '#9A7A50', '#2E2A28', '#4A4238'];
const PALE = ['#D8CCB0', '#E8E0CC', '#C8BC98'];
const shadeOf = (paint, k) => {
  const c = new THREE.Color(paint).multiplyScalar(k);
  return `rgb(${Math.round(Math.min(1, c.r) * 255)},${Math.round(Math.min(1, c.g) * 255)},${Math.round(Math.min(1, c.b) * 255)})`;
};

// One garment's soft folds: a light ridge beside a dark crease, from `top` to its hem.
function folds(pen, x0, x1, top, hem, n, seed) {
  for (let k = 0; k < n; k += 1) {
    const x = x0 + (x1 - x0) * (0.2 + 0.6 * ((k + 0.5) / n) + 0.08 * (hash(seed + k) - 0.5));
    const wide = (x1 - x0) * 0.11;
    const crease = pen.createLinearGradient(x - wide, 0, x + wide, 0);
    crease.addColorStop(0, 'rgba(255,240,220,0)');
    crease.addColorStop(0.35, 'rgba(255,240,220,0.3)');
    crease.addColorStop(0.55, 'rgba(0,0,0,0.55)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = crease;
    pen.fillRect(x - wide, top, wide * 2, hem - top);
  }
}



// The ground rail's front row: real coats hung side on in front of the painted row, so the rail
// has depth when walked up to. Each is a thin shell curved in a shallow arc across its breadth,
// its shoulders sloping from a wire hanger hooked over the rail, a tapered sleeve hanging down its
// near side, its hem flaring a little and ending at its own height; 12 to 15 cm apart along the
// rail, in the painted row's colours with a cream about every sixth, painted with its folds. Four
// cuts, each drawn instanced. Its geometry: x along the rail, z out toward the wall, y down from it.
const CUTS = [
  { long: 1.3, wide: 0.42, flare: 1.1, sleeve: 0.6 },              // a coat
  { long: 1.5, wide: 0.46, flare: 1.18, sleeve: 0.64 },            // a greatcoat
  { long: 0.8, wide: 0.42, flare: 1.0, sleeve: 0.58 },             // a jacket
  { long: 1.12, wide: 0.4, flare: 1.32, sleeve: 0.6 },             // a frock coat
];
function coatShape({ long, wide, flare, sleeve }) {
  const position = [];
  const uv = [];
  const index = [];
  // A grid of points, smooth across: `point(i, j)` for i in 0..cols, j in 0..rows.
  const grid = (cols, rows, point) => {
    const base = position.length / 3;
    for (let j = 0; j <= rows; j += 1) {
      for (let i = 0; i <= cols; i += 1) {
        const [p, t] = point(i, j);
        position.push(...p);
        uv.push(...t);
      }
    }
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const [a, b] = [base + j * (cols + 1) + i, base + (j + 1) * (cols + 1) + i];
        index.push(a, b, b + 1, a, b + 1, a + 1);
      }
    }
  };
  // The body: across from the near side (u -1, the room's) to the wall's, down from the shoulders,
  // bowed along the rail as a coat is round the shoulders it was cut for, deeper toward the hem.
  grid(6, 6, (i, j) => {
    const u = (i / 6) * 2 - 1;
    const v = j / 6;
    const half = (wide / 2) * (v < 0.4 ? 1 - 0.1 * (v / 0.4) : 0.9 + (flare - 0.9) * ((v - 0.4) / 0.6));
    const top = 0.03 + 0.13 * Math.abs(u) ** 1.2;
    const bow = 0.075 * (1 + 0.35 * v) * Math.cos((u * Math.PI) / 2);
    // The folds stand out of the cloth a little toward the hem.
    const ripple = 0.012 * v * Math.sin(u * 9 + 1.3);
    return [[bow + ripple, -(top + v * (long - top)), u * half], [i / 6, 1 - v]];
  });
  // A sleeve down each side: a tube from the shoulder narrowing to the cuff, hanging at the body's
  // edge and a little in front of it.
  for (const side of [-1, 1]) {
    const sz = side * (wide / 2) * 0.9;
    // (One row down it: every measure of it runs straight from shoulder to cuff.)
    grid(4, 1, (k, s) => {
      const t = (k / 4) * TAU;
      const r = 0.05 - 0.012 * s;
      return [[0.05 + Math.cos(t) * r, -0.1 - s * sleeve, sz + side * 0.01 * s + Math.sin(t) * r * 0.8], [0.02 + 0.1 * (k / 4), 0.92 - 0.55 * s]];
    });
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The painted cloth of the front row's coats, white to take each coat's colour: lit at the
// shoulder and darker to the hem, with soft folds down it, a ridge beside each crease.
function drawCoatCloth(pen, w, h) {
  // Seen from the room, top the shoulders: light catching them, falling to shade at the hem; a
  // collar V of lapels round a dark opening, the front's edge down from it, and the sleeves' shade
  // down each side to the cuffs.
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, '#FFFFFF');
  fall.addColorStop(0.3, '#C8C8C8');
  fall.addColorStop(1, '#6E6E6E');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  folds(pen, w * 0.2, w * 0.8, h * 0.5, h, 2, 3);
  for (const [x0, x1] of [[0, w * 0.2], [w, w * 0.8]]) {
    const edge = pen.createLinearGradient(x0, 0, x1, 0);
    edge.addColorStop(0, 'rgba(0,0,0,0.5)');
    edge.addColorStop(0.75, 'rgba(0,0,0,0.25)');
    edge.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = edge;
    pen.fillRect(Math.min(x0, x1), h * 0.04, Math.abs(x1 - x0), h * 0.44);
    pen.fillStyle = 'rgba(0,0,0,0.45)';
    pen.fillRect(Math.min(x0, x1), h * 0.46, Math.abs(x1 - x0), h * 0.03);
  }
  pen.fillStyle = 'rgba(0,0,0,0.6)';
  pen.beginPath();
  pen.moveTo(w * 0.36, 0);
  pen.lineTo(w * 0.5, h * 0.24);
  pen.lineTo(w * 0.64, 0);
  pen.fill();
  pen.strokeStyle = 'rgba(255,255,255,0.5)';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.moveTo(w * 0.32, 0);
  pen.lineTo(w * 0.49, h * 0.25);
  pen.moveTo(w * 0.68, 0);
  pen.lineTo(w * 0.51, h * 0.25);
  pen.stroke();
  pen.strokeStyle = 'rgba(0,0,0,0.35)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.25);
  pen.lineTo(w * 0.51, h);
  pen.stroke();
}

// The wire hanger: its two shoulders down from the hook's neck, and the hook over the rail.
function hangerShape() {
  // Each wire a flat strip in the hanger's own plane, seen from either side (its material is
  // two-sided): at a coat's width from the landing a wire 4 mm across shows no roundness.
  const parts = [];
  for (const k of [-1, 1]) {
    const bar = new THREE.PlaneGeometry(0.0044, 0.2).rotateY(Math.PI / 2);
    bar.rotateX(-k * 1.1);
    bar.translate(0, -0.08, k * 0.09);
    parts.push(bar);
  }
  const neck = new THREE.PlaneGeometry(0.005, 0.05).rotateY(Math.PI / 2).translate(0, -0.02, 0);
  // The hook: a strip bent round in two straight lengths.
  const bend = [0, 1, 2].map((i) => (i / 2) * Math.PI * 1.3);
  const rim = (r, t) => [r * Math.cos(t), r * Math.sin(t), 0];
  const hook = new THREE.BufferGeometry();
  hook.setAttribute('position', new THREE.Float32BufferAttribute([0, 1].flatMap((i) => [...rim(0.0195, bend[i]), ...rim(0.0245, bend[i]), ...rim(0.0245, bend[i + 1]), ...rim(0.0195, bend[i]), ...rim(0.0245, bend[i + 1]), ...rim(0.0195, bend[i + 1])]), 3));
  hook.rotateY(Math.PI / 2).translate(0, 0.022, 0.0);
  parts.push(neck, hook);
  const position = [];
  for (const part of parts) {
    const flat = part.index ? part.toNonIndexed() : part;
    position.push(...flat.attributes.position.array);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function frontRow(room, arcs, y) {
  const cloth = std('#FFFFFF', { rough: 0.9, flat: false, side: THREE.DoubleSide });
  cloth.map = canvasTex(128, 256, drawCoatCloth);
  const wire = std('#8A7450', { rough: 0.5, side: THREE.DoubleSide });
  const spots = [];
  // Greens, ochres, creams and browns, as the target's ground rail.
  const GROUND = ['#34482C', '#3E4E26', '#2A3A2A', '#405A34', '#8A6A2A', '#9A7A3A', '#7A5A24', '#5A3A22', '#4A2E1C', '#6A4A2C', '#6E3A24', '#3A2A1E', '#6A2A24'];
  const CREAM = ['#D8CCB0', '#C8B890', '#E0D4B8'];
  for (const [a0, a1] of arcs) {
    // Packed shoulder to shoulder from pier to pier, about one to every 11 cm.
    for (let a = a0 + 0.03, k = Math.round(a0 * 1000); a < a1 - 0.03; k += 1) {
      const pale = hash(k * 4.7 + 1) < 0.22;
      const paint = pale ? CREAM[k % CREAM.length] : GROUND[Math.floor(hash(k * 2.3) * GROUND.length)];
      spots.push({ a, k, paint, cut: hash(k * 8.3) < 0.08 ? 2 : [0, 1, 3][Math.floor(hash(k * 3.1) * 3)] });
      a += (0.1 + 0.025 * hash(k * 9.1)) / RAIL;
    }
  }
  // Each facing the room on its hanger, turned so the next one lies over it like a shingle, its
  // shoulder showing over its neighbour's; its length its own, long, nearly to the floor.
  const hung = (a, k) => place(a, RAIL - 0.03 * (k % 3), y, a + FAN + (hash(k * 4.1) - 0.5) * 0.2);
  const made = [];
  const turn = new THREE.Matrix4();
  const tone = new THREE.Color();
  CUTS.forEach((cut, c) => {
    const these = spots.filter((spot) => spot.cut === c);
    if (!these.length) return;
    const coats = new THREE.InstancedMesh(coatShape(cut), cloth, these.length);
    these.forEach(({ a, k, paint }, i) => {
      // Each turned a little on its hook and a little longer or shorter than the cut.
      const length = cut.long < 1 ? 1.1 + 0.2 * hash(k * 1.3) : 1.8 + 0.5 * hash(k * 1.3);
      const m = hung(a, k).multiply(turn.makeScale(1, length / cut.long, 0.72));
      coats.setMatrixAt(i, m);
      coats.setColorAt(i, tone.set(paint).multiplyScalar(2.3 * (0.8 + 0.4 * hash(k * 5.9))));
    });
    coats.name = 'tardis-wardrobe-front-row';
    room.add(coats);
    made.push(coats);
  });
  const hangers = new THREE.InstancedMesh(hangerShape(), wire, spots.length);
  spots.forEach(({ a, k }, i) => hangers.setMatrixAt(i, hung(a, k)));
  room.add(hangers);
  made.push(hangers);
  return made;
}

// An upper bay's rail, the clothes facing the room, painted.
function drawBay(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const mx = w / SPAN;
  const my = h / DROP;
  const rail = TOP_OVER * my;
  // Each garment a silhouette on its hanger, as the target's: narrow sloped shoulders, a collar V,
  // sleeves hanging at its sides, a hem wider than its shoulders, its length its own, and a little
  // dark between it and the next. Four to a metre, ten to a bay; muted reds, teals and
  // browns, one cream in ten; the light from the pier lanterns catching the shoulders.
  const n = 32;
  const pitch = SPAN / n;
  // The target bay's mix: browns, slate, teal-grey, olive, rust, a plum and one dark red.
  const MUTED = ['#6A4A34', '#7E5E40', '#4A5868', '#4E6662', '#66663E', '#8A5434', '#5A3A48', '#6E2E2C', '#5E4A36', '#46525E'];
  for (let k = 0; k < n; k += 1) {
    const cx = ((k + 0.5) * pitch + (hash(k * 1.3) - 0.5) * 0.012) * mx;
    const cream = k % 10 === 6;
    const paint = cream ? '#B8A888' : MUTED[Math.floor(hash(k * 3.7 + 1) * MUTED.length)];
    const short = !cream && hash(k * 6.1) < 0.1;
    const long = short ? 1.0 + 0.12 * hash(k * 2.1) : Math.min(DROP - TOP_OVER - 0.14, 1.38 + 0.24 * hash(k * 2.9));
    const fitted = hash(k * 5.3) < 0.5;
    const X = (m) => cx + m * mx;
    const top = rail + 0.07 * my;
    const Y = (m) => top + m * my;
    const S = 0.115 + 0.01 * hash(k * 7.9);                // half the shoulders: neighbours touch
    const H = S + 0.045 + 0.035 * hash(k * 8.7);           // half the hem, wider
    const waist = fitted ? S - 0.012 : S + 0.005;
    // The body: neck, sloped shoulders, under the arms, the waist, out to the hem.
    const body = pen.createLinearGradient(0, Y(0), 0, Y(long));
    body.addColorStop(0, shadeOf(paint, 1.3));
    body.addColorStop(0.3, shadeOf(paint, 1.15));
    body.addColorStop(1, shadeOf(paint, 0.85));
    pen.fillStyle = body;
    pen.beginPath();
    // Rounded shoulders: the cloth rises from the neck over each shoulder's curve.
    pen.moveTo(X(-0.03), Y(-0.015));
    pen.bezierCurveTo(X(-S * 0.7), Y(-0.01), X(-S * 1.02), Y(0.01), X(-S), Y(0.07));
    pen.lineTo(X(-S + 0.004), Y(0.24));
    pen.quadraticCurveTo(X(-waist), Y(0.45), X(-waist - 0.005), Y(0.5));
    pen.quadraticCurveTo(X(-H * 0.9), Y(long * 0.75), X(-H), Y(long));
    pen.quadraticCurveTo(X(0), Y(long + 0.015 * (hash(k) - 0.5)), X(H), Y(long + 0.01 * hash(k + 4)));
    pen.quadraticCurveTo(X(H * 0.9), Y(long * 0.75), X(waist + 0.005), Y(0.5));
    pen.quadraticCurveTo(X(waist), Y(0.45), X(S - 0.004), Y(0.24));
    pen.lineTo(X(S), Y(0.07));
    pen.bezierCurveTo(X(S * 1.02), Y(0.01), X(S * 0.7), Y(-0.01), X(0.03), Y(-0.015));
    pen.closePath();
    pen.fill();
    pen.strokeStyle = 'rgba(0,0,0,0.5)';
    pen.lineWidth = Math.max(2, mx * 0.004);
    pen.stroke();
    pen.save();
    pen.clip();
    // The opening down the front, faint, and the skirts a shade darker toward the hem's edges.
    pen.strokeStyle = 'rgba(0,0,0,0.25)';
    pen.lineWidth = Math.max(2, mx * 0.003);
    pen.beginPath();
    pen.moveTo(X(0.004), Y(0.24));
    pen.lineTo(X(0.008), Y(long));
    pen.stroke();
    // The collar V: lapels catching the light either side of a dark opening.
    pen.fillStyle = shadeOf(paint, 0.4);
    pen.beginPath();
    pen.moveTo(X(-0.032), Y(-0.01));
    pen.lineTo(X(0.002), Y(0.25));
    pen.lineTo(X(0.032), Y(-0.01));
    pen.fill();
    pen.strokeStyle = shadeOf(paint, 1.55);
    pen.lineWidth = Math.max(2, mx * 0.005);
    pen.beginPath();
    pen.moveTo(X(-0.04), Y(0.0));
    pen.lineTo(X(-0.002), Y(0.25));
    pen.moveTo(X(0.04), Y(0.0));
    pen.lineTo(X(0.006), Y(0.25));
    pen.stroke();
    // The lanterns' light on the shoulders.
    for (const s of [-1, 1]) {
      const sheen = pen.createRadialGradient(X(s * S * 0.6), Y(0.04), 0, X(s * S * 0.6), Y(0.04), S * 0.9 * mx);
      sheen.addColorStop(0, 'rgba(255,214,150,0.12)');
      sheen.addColorStop(1, 'rgba(255,214,150,0)');
      pen.fillStyle = sheen;
      pen.fillRect(X(s * S * 0.6 - S), Y(-0.05), S * 2 * mx, S * 2 * mx);
    }
    pen.restore();
    // The sleeves, hanging at the sides from the shoulders to the cuffs, parted from the body by
    // a line of shade.
    for (const s of [-1, 1]) {
      const sleeve = pen.createLinearGradient(0, Y(0.05), 0, Y(0.64));
      sleeve.addColorStop(0, shadeOf(paint, 1.05));
      sleeve.addColorStop(1, shadeOf(paint, 0.6));
      pen.fillStyle = sleeve;
      pen.beginPath();
      pen.moveTo(X(s * (S - 0.012)), Y(0.04));
      pen.bezierCurveTo(X(s * (S + 0.012)), Y(0.035), X(s * (S + 0.03)), Y(0.07), X(s * (S + 0.034)), Y(0.16));
      pen.lineTo(X(s * (S + 0.03)), Y(0.64));
      pen.lineTo(X(s * (S - 0.012)), Y(0.64));
      pen.lineTo(X(s * (S - 0.008)), Y(0.16));
      pen.closePath();
      pen.fill();
      pen.fillStyle = shadeOf(paint, 0.45);
      pen.fillRect(Math.min(X(s * (S + 0.03)), X(s * (S - 0.012))), Y(0.6), 0.042 * mx, 0.04 * my);
      pen.strokeStyle = 'rgba(0,0,0,0.6)';
      pen.lineWidth = Math.max(2, mx * 0.004);
      pen.beginPath();
      pen.moveTo(X(s * (S - 0.009)), Y(0.12));
      pen.lineTo(X(s * (S - 0.012)), Y(0.64));
      pen.stroke();
    }
    // Its hanger, across the shoulders and up to the hook on the rail.
    pen.strokeStyle = '#8A7048';
    pen.lineWidth = Math.max(2, mx * 0.005);
    pen.beginPath();
    pen.moveTo(X(-S * 0.9), Y(0.03));
    pen.quadraticCurveTo(X(0), Y(-0.05), X(S * 0.9), Y(0.03));
    pen.moveTo(X(0), Y(-0.025));
    pen.lineTo(X(0), rail + my * 0.005);
    pen.stroke();
    pen.beginPath();
    pen.arc(X(0.012), rail - my * 0.01, mx * 0.013, Math.PI * 0.9, Math.PI * 2.2);
    pen.stroke();
  }
}

// A painted rack's card from angle a0 to a1, its top TOP_OVER over the rail at `y`, standing
// `r` out from the middle, its canvas shifted along by `shift` metres.
function card(a0, a1, y, r, shift, size = 1) {
  const segs = Math.max(3, Math.round((a1 - a0) * 10));
  const shape = new THREE.CylinderGeometry(r, r, DROP * size, segs, 1, true, a0, a1 - a0);
  const uv = shape.attributes.uv;
  const length = (a1 - a0) * r;
  // Seen from inside the room the cylinder's u runs right to left; the card runs it back.
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, shift / SPAN + (1 - uv.getX(i)) * (length / SPAN / size));
  return shape.translate(0, y + (TOP_OVER - DROP / 2) * size, 0);
}



// Pairs of shoes on a low rack, from angle a0 to a1.
const SHOES = ['#1A1410', '#3A2414', '#5A3A22', '#141414', '#7A1E1E', '#2A2A2A', '#6A4A2A'];
// A shoe, or a boot `tall` over its ankle, 27 cm long with its toe to +z: rings of ten points round
// the foot from heel to toe, on a sole of its own with a heel under it. The sole is dark, the inside black.
function shoeShape(tall = 0) {
  const spots = [];
  const tones = [];
  const quad = (a, b, c, d, tone) => {
    for (const p of [a, b, c, a, c, d]) {
      spots.push(...p);
      tones.push(tone, tone, tone);
    }
  };
  // Along the foot: z, half its width, the height of its upper.
  const along = [[-0.131, 0.001, 0.016], [-0.124, 0.027, 0.07], [-0.085, 0.037, 0.084], [-0.03, 0.036, 0.08], [0.05, 0.044, 0.056], [0.11, 0.037, 0.042], [0.137, 0.001, 0.016]];
  const N = 6;
  const ring = ([z, w, h]) => Array.from({ length: N + 1 }, (_, i) => {
    const t = Math.PI * (i / N);
    return [-w * Math.cos(t) * (1 - 0.35 * Math.sin(t) ** 2), 0.014 + (h - 0.014) * Math.sin(t) ** 0.7, z];
  });
  const rings = along.map(ring);
  for (let k = 0; k < rings.length - 1; k += 1) for (let i = 0; i < N; i += 1) {
    // The mouth of a shoe, where the foot goes in, between the heel and the instep.
    const mouth = !tall && k === 2 && i >= 2 && i < N - 2;
    quad(rings[k][i], rings[k + 1][i], rings[k + 1][i + 1], rings[k][i + 1], mouth ? 0.12 : 1);
  }
  for (let k = 0; k < along.length - 1; k += 1) {
    const [[z0, w0], [z1, w1]] = [along[k], along[k + 1]];
    const low = z0 < -0.04 ? 0 : 0.006;
    for (const side of [-1, 1]) {
      const wall = [[side * (w0 + 0.004), low, z0], [side * (w1 + 0.004), low, z1], [side * (w1 + 0.004), 0.017, z1], [side * (w0 + 0.004), 0.017, z0]];
      quad(...(side > 0 ? wall.reverse() : wall), 0.3);
    }
  }
  if (tall) {
    const leg = [[0.06, 0.033, 0.046, -0.07], [0.12, 0.034, 0.044, -0.076], [tall, 0.042, 0.05, -0.08]].map(([y, w, d, z]) => Array.from({ length: 11 }, (_, i) => [w * Math.sin((i / 10) * TAU), y, z + d * Math.cos((i / 10) * TAU)]));
    for (let k = 0; k < 2; k += 1) for (let i = 0; i < 10; i += 1) quad(leg[k][i], leg[k][i + 1], leg[k + 1][i + 1], leg[k + 1][i], 1);
    for (let i = 0; i < 10; i += 1) quad(leg[2][i], leg[2][i + 1], [0, tall - 0.03, -0.08], [0, tall - 0.03, -0.08], 0.1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  shape.setAttribute('color', new THREE.Float32BufferAttribute(tones, 3));
  shape.computeVertexNormals();
  // Rounded: corners that meet in one tone share one normal.
  const { normal } = shape.attributes;
  const met = new Map();
  const corner = (i) => spots.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 1e4)).join() + ':' + tones[i * 3];
  for (let i = 0; i < normal.count; i += 1) {
    const sum = met.get(corner(i)) ?? met.set(corner(i), new THREE.Vector3()).get(corner(i));
    sum.add(new THREE.Vector3().fromBufferAttribute(normal, i));
  }
  for (const sum of met.values()) sum.normalize();
  for (let i = 0; i < normal.count; i += 1) normal.setXYZ(i, ...met.get(corner(i)).toArray());
  return shape;
}

const LEATHERS = ['#2A1A12', '#6A3A1C', '#8A4E24', '#1C1816', '#7A1E1E', '#A87A48', '#4A2A18', '#D8CCB0'];

// The pairs the racks hold, shoes and boots each drawn as one.
function shod(room, pairs) {
  const leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
  const dye = new THREE.Color();
  // (Boots stand on the upper rack alone, where there is room over them.)
  const boot = ({ n, y }) => y > LEVEL + 0.2 && hash(n * 5.7) < 0.3;
  return [[shoeShape(), (pair) => !boot(pair)], [shoeShape(0.25), boot]].map(([shape, which]) => {
    const these = pairs.filter(which);
    const mesh = new THREE.InstancedMesh(shape, leather, these.length * 2);
    these.forEach(({ a, y, n }, i) => {
      const paint = dye.set(LEATHERS[Math.floor(hash(n * 2.3) * LEATHERS.length)]).getStyle();
      for (const side of [0, 1]) {
        const askew = (hash(n * 3.1 + side) - 0.5) * 0.16;
        mesh.setMatrixAt(i * 2 + side, place(a + (side ? 0.058 : -0.058) / SHELF, R - 0.27, y + 0.004, a + Math.PI + askew));
        mesh.setColorAt(i * 2 + side, dye.set(paint));
      }
    });
    mesh.computeBoundingSphere();
    mesh.name = 'wardrobe-shoes';
    room.add(mesh);
    return mesh;
  });
}

// With `pairs`, where each pair stands is put there for shod(); without, each is a plain block.
function shoes(cloth, pile, mats, a0, a1, seed, pairs = null) {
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
    if (pairs) {
      pairs.push({ a, y, n: seed + n });
      n += 1;
      continue;
    }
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
// screen beside it. Returns the form.
function dressing(room, mats) {
  const holder = new THREE.Group();
  holder.position.set(...FORM_AT);
  holder.rotation.y = FORM_TURN;
  room.add(holder);
  const form = new THREE.Group();                   // the hand-built form, which the modelled one stands in for (clothe)
  holder.add(form);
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
  screen.position.set(...at(MIRROR - 0.42, R - 0.55, LEVEL));            // (the ground rail stops clear of it: SCREEN in build)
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
  // Each of its gilt rings holds a lit roundel.
  const lamps = canvasTex(64, 128, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, 64, 128);
    for (let i = 0; i < 5; i += 1) {
      const light = pen.createRadialGradient(32, 20 + i * 24, 0, 32, 20 + i * 24, 7);
      light.addColorStop(0, '#FFF0C8');
      light.addColorStop(0.7, '#FFB860');
      light.addColorStop(1, '#000000');
      pen.fillStyle = light;
      pen.beginPath();
      pen.arc(32, 20 + i * 24, 7, 0, TAU);
      pen.fill();
    }
  });
  const cloth = std('#FFFFFF', { rough: 0.8, emissive: '#FFFFFF', ei: 1.4 });
  cloth.map = silk;
  cloth.emissiveMap = lamps;
  for (let i = -1; i <= 1; i += 1) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.03), cloth);
    panel.position.set(i * 0.47, 0.9, Math.abs(i) * 0.14);
    panel.rotation.y = -i * 0.55;
    screen.add(panel);
  }
  return form;
}

///////////////
// Trying things on
///////////////

// The six outfits: what each is called, and what the figure in the mirror wears in it: jacket,
// sleeves, trousers, shoes, what shows at the neck, a tie, and a long coat over it all (how far down
// it reaches), a scarf, a hat, a stick of celery, a bow tie and braces. `apart` is the one that hangs on a
// stand of its own (showpiece) and not on the rail. `own` is what the owner came in.
const OUTFITS = [
  { id: 'pinstripe', name: 'Brown pinstripe and long coat', jacket: '#4A3424', sleeves: '#8E6E46', legs: '#4A3424', shoes: '#ECE4D0', neck: '#A8BCD0', tie: '#6A1E22', coat: ['#8E6E46', 1] },
  { id: 'blue', name: 'Blue suit', jacket: '#1C2A5A', sleeves: '#1C2A5A', legs: '#1C2A5A', shoes: '#B0302A', neck: '#E8E4DC', tie: '#8A2A30' },
  { id: 'leather', name: 'Leather jacket', jacket: '#141210', sleeves: '#141210', legs: '#26262C', shoes: '#141210', neck: '#4A2028' },
  { id: 'cricket', name: 'Cricket whites and a stick of celery', jacket: '#EEE6D2', sleeves: '#EEE6D2', legs: '#DCD4C0', shoes: '#F0EAE0', neck: '#E8E0CC', coat: ['#EEE6D2', 0.55], celery: true },
  { id: 'scarf', name: 'Long scarf and hat', jacket: '#6A3A2A', sleeves: '#6A3A2A', legs: '#5A4A36', shoes: '#3A2414', neck: '#D8CCB0', coat: ['#6A3A2A', 0.9], scarf: true, hat: true },
  { id: 'eleventh', name: 'Tweed jacket, braces and bow tie', jacket: '#76604A', sleeves: '#76604A', legs: '#2C2826', shoes: '#141110', neck: '#E4DAD0', bow: '#6E1220', apart: true },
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
  const bow = new THREE.Group();
  bow.position.set(0, eye - 0.215, -0.11);
  body.add(bow);
  for (const s of [-1, 1]) {
    const half = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.055, 4).rotateZ((s * Math.PI) / 2), m.tie);
    half.position.x = s * 0.027;
    bow.add(half);
  }
  body.traverse((part) => part.layers.set(SEEN));
  // What the modelled outfits stand in for once they are read (clothe): all but the head and hands.
  const plain = body.children.filter((part) => part.isMesh && [m.jacket, m.sleeves, m.legs, m.shoes, m.neck].includes(part.material));
  return { body, m, tie, coat, wrap, hat, celery, bow, plain, fits: {}, outfit: null };
}

// Dress the figure in an outfit, or in the owner's own clothes.
function dress(fig, outfit) {
  const look = outfit ?? OWN;
  for (const slot of ['jacket', 'sleeves', 'legs', 'shoes', 'neck']) fig.m[slot].color.set(look[slot]);
  fig.tie.visible = Boolean(look.tie);
  fig.bow.visible = Boolean(look.bow);
  if (look.tie ?? look.bow) fig.m.tie.color.set(look.tie ?? look.bow);
  fig.coat.visible = Boolean(look.coat);
  if (look.coat) {
    fig.m.coat.color.set(look.coat[0]);
    fig.coat.scale.y = look.coat[1];
  }
  fig.wrap.visible = Boolean(look.scarf);
  fig.hat.visible = Boolean(look.hat) && !fig.fez?.visible;        // the fez goes over all
  fig.celery.visible = Boolean(look.celery);
  // The modelled outfit in place of all of it, where it has been read; the hat is kept.
  fig.outfit = outfit;
  const worn = fig.fits[outfit?.id ?? 'own'];
  for (const [id, fit] of Object.entries(fig.fits)) fit.visible = fit === worn && Boolean(id);
  for (const part of fig.plain) part.visible = !worn;
  if (worn) for (const part of [fig.tie, fig.coat, fig.wrap, fig.celery, fig.bow]) part.visible = false;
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
  if (outfit.bow) {
    cloth.add(new THREE.BoxGeometry(0.17, 0.58, 0.006), at(0, -0.4, 0.1), outfit.neck);
    for (const side of [-1, 1]) cloth.add(new THREE.BoxGeometry(0.13, 0.86, 0.12), at(side * 0.08, -1.25, 0), outfit.legs);
    for (const side of [-1, 1]) {
      cloth.add(new THREE.ConeGeometry(0.03, 0.055, 4).rotateZ((side * Math.PI) / 2), at(side * 0.027, -0.13, 0.112), outfit.bow);
      cloth.add(new THREE.BoxGeometry(0.026, 0.56, 0.008), at(side * 0.05, -0.45, 0.106), outfit.bow);
    }
  }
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
  // The one that hangs apart, from the crook of its own stand.
  const own = showpiece(room, mats);
  const groups = OUTFITS.map((outfit, k) => {
    const group = new THREE.Group();
    group.name = `wardrobe-outfit-${outfit.id}`;
    if (outfit.apart) {
      group.position.set(SHOWPIECE.outfit[0], SHOWPIECE.tall + high - 0.02, SHOWPIECE.outfit[1]);
      own.add(group);
    } else {
      group.position.set((k - 2) * (VALET.long - 0.3) / 4, high - 0.02, 0);
      group.rotation.y = -0.5;
      rail.add(group);
    }
    const cloth = bundle();
    hung(cloth, outfit);
    cloth.done(group, shown).name = 'standin';
    // The hanger's hook over the rail, kept over the modelled outfit too.
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 4, 10, Math.PI * 1.3).rotateY(Math.PI / 2), mats.brass);
    hook.position.y = 0.02;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 4), mats.brass);
    stem.position.y = -0.06;
    group.add(hook, stem);
    return group;
  });
  return groups;
}

// The eleventh Doctor's stand: a round step of dark oak bound in brass, lit roundels set round it, its top laid
// with blue baize that has a ring of Gallifreyan stitched in gold; a brass crook his clothes hang from, his boots
// on the baize; and beside them a turned hat block for the fez (eggs.js).
function showpiece(room, mats) {
  const { size, tall, turn, outfit, fez } = SHOWPIECE;
  const own = new THREE.Group();
  own.name = 'wardrobe-showpiece';
  own.position.set(...at(SHOWPIECE.a, SHOWPIECE.r, LEVEL));
  own.rotation.y = turn;
  room.add(own);
  const pile = heap(own);
  const lathe = (rows, sides) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), sides);
  const round = LOW ? 28 : 56;
  pile.put(mats.oak, lathe([[size - 0.004, 0], [size, 0.004], [size, 0.018], [size - 0.03, 0.03], [size - 0.034, 0.088], [size - 0.012, 0.096], [size - 0.008, 0.104], [size - 0.016, tall - 0.003], [size - 0.022, tall], [size - 0.05, tall]], round), [0, 0, 0]);
  pile.put(mats.brass, new THREE.TorusGeometry(size - 0.03, 0.0045, 6, round).rotateX(Math.PI / 2), [0, 0.031, 0]);
  pile.put(mats.brass, new THREE.TorusGeometry(size - 0.05, 0.004, 6, round).rotateX(Math.PI / 2), [0, tall, 0]);
  for (let k = 0; k < 18; k += 1) {
    const a = ((k + 0.5) / 18) * TAU;
    const on = (r) => [Math.sin(a) * r, 0.06, Math.cos(a) * r];
    pile.put(mats.roundel, DISC, on(size - 0.0295), [0, a, 0], [0.0145, 0.0145, 1]);
    pile.put(mats.brass, RIM, on(size - 0.031), [0, a, 0], [0.0165, 0.0165, 0.03]);
  }
  // Where the boots and the block stand is dark on the baize.
  const baize = std('#FFFFFF', { rough: 0.98, flat: false });
  baize.map = canvasTex(LOW ? 256 : 1024, LOW ? 256 : 1024, (pen, w) => {
    const spot = (x, z) => [w / 2 + (x / (size - 0.05)) * (w / 2), w / 2 + (z / (size - 0.05)) * (w / 2)];
    pen.fillStyle = '#1E3C70';
    pen.fillRect(0, 0, w, w);
    for (let k = 0; k < 5000; k += 1) {
      pen.fillStyle = k % 2 ? 'rgba(8,16,40,0.16)' : 'rgba(110,150,220,0.1)';
      pen.fillRect(hash(k * 1.7) * w, hash(k * 2.9) * w, 1 + 3 * hash(k), 1.5);
    }
    pen.lineWidth = w * 0.006;
    pen.strokeStyle = '#C79A48';
    for (const r of [0.475, 0.452]) { pen.beginPath(); pen.arc(w / 2, w / 2, w * r, 0, TAU); pen.stroke(); }
    pen.save();
    pen.globalAlpha = 0.85;
    gallifreyan(pen, w / 2, w / 2, w * 0.4, '#C79A48', 11);
    pen.restore();
    const dark = (x, z, across, along, k) => {
      const [u, v] = spot(x, z);
      pen.save();
      pen.translate(u, v);
      pen.scale(across, along);
      const shade = pen.createRadialGradient(0, 0, 0, 0, 0, w);
      shade.addColorStop(0, `rgba(2,4,12,${k})`);
      shade.addColorStop(0.55, `rgba(2,4,12,${k * 0.55})`);
      shade.addColorStop(1, 'rgba(2,4,12,0)');
      pen.fillStyle = shade;
      pen.fillRect(-w, -w, 2 * w, 2 * w);
      pen.restore();
    };
    for (const s of [-1, 1]) dark(outfit[0] + s * 0.135, outfit[1] + 0.03, 0.1, 0.2, 0.85);
    dark(outfit[0], outfit[1], 0.42, 0.3, 0.4);
    dark(fez[0], fez[1], 0.17, 0.17, 0.75);
    dark(outfit[0], outfit[1] - 0.24, 0.05, 0.05, 0.7);
  });
  baize.map.anisotropy = 8;
  pile.put(baize, new THREE.CircleGeometry(size - 0.05, round).rotateX(-Math.PI / 2), [0, tall + 0.0005, 0]);
  // The crook, up behind the jacket and over its collar.
  const [x, z] = [outfit[0], outfit[1]];
  const top = tall + 1.78;
  const crook = new THREE.CatmullRomCurve3([[x, tall, z - 0.235], [x, tall + 0.8, z - 0.235], [x, top - 0.16, z - 0.235], [x, top + 0.09, z - 0.2], [x, top + 0.155, z - 0.1], [x, top + 0.085, z - 0.012], [x, top + 0.018, z], [x, top + 0.002, z + 0.018], [x, top + 0.012, z + 0.036]].map((p) => new THREE.Vector3(...p)));
  pile.put(mats.brass, new THREE.TubeGeometry(crook, LOW ? 20 : 44, 0.0095, LOW ? 5 : 9), [0, 0, 0]);
  pile.put(mats.brass, new THREE.SphereGeometry(0.0135, 10, 7), [x, top + 0.014, z + 0.038]);
  pile.put(mats.brass, lathe([[0.05, 0], [0.05, 0.006], [0.03, 0.014], [0.016, 0.03], [0.011, 0.05]], 20), [x, tall, z - 0.235]);
  // The hat block: a turned foot and stem, a brass ring, and a head of pale wood.
  const [fx, fz, fy] = fez;
  pile.put(mats.oak, lathe([[0.001, 0], [0.105, 0], [0.108, 0.008], [0.1, 0.018], [0.06, 0.03], [0.034, 0.052], [0.024, 0.09], [0.03, 0.12], [0.036, 0.15], [0.026, 0.18], [0.017, 0.26], [0.0145, 0.6], [0.017, 0.94], [0.026, 1.02], [0.036, 1.05], [0.03, 1.08], [0.02, 1.11], [0.018, 1.17], [0.02, 1.262]], LOW ? 12 : 24), [fx, tall, fz]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.0365, 0.005, 6, 24).rotateX(Math.PI / 2), [fx, tall + 0.15, fz]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.0365, 0.005, 6, 24).rotateX(Math.PI / 2), [fx, tall + 1.05, fz]);
  pile.put(mats.strap, lathe([[0.02, fy - 0.04], [0.045, fy - 0.03], [0.068, fy - 0.016], [0.0765, fy - 0.004], [0.0785, fy + 0.01], [0.074, fy + 0.05], [0.058, fy + 0.082], [0.03, fy + 0.099], [0.001, fy + 0.103]], LOW ? 14 : 28), [fx, tall, fz]);
  pile.done();
  return own;
}

///////////////
// The parlour
///////////////

// A point `u` along the wall, `v` out toward it and `y` up, of a piece standing at angle `a`, `r`
// out from the middle, square to the wall.
const square = (a, r) => (u, y, v) => [CX + r * Math.sin(a) + u * Math.cos(a) + v * Math.sin(a), LEVEL + y, CZ + r * Math.cos(a) - u * Math.sin(a) + v * Math.cos(a)];
// The same for a piece standing at angle `at`, `r` out, but turned to `a` (plan.js PARLOUR's `turn`).
const turned = (at, r, a) => (u, y, v) => [CX + r * Math.sin(at) + u * Math.cos(a) + v * Math.sin(a), LEVEL + y, CZ + r * Math.cos(at) - u * Math.sin(a) + v * Math.cos(a)];

// A chaise longue in buttoned red velvet on gilt legs, its back to the wall, its raised end rolled.
// Drawn in its own frame and grown by PARLOUR.chaise's `grow` ([along and across, up]): larger than
// a real one, as the target shows it from the landing.
function chaise(shared, mats) {
  const { a: place, r, half, turn = 0, grow = [1, 1] } = PARLOUR.chaise;
  const frame = new THREE.Matrix4().compose(new THREE.Vector3(...turned(place, r, place + turn)(0, 0, 0)), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), place + turn), new THREE.Vector3(grow[0], grow[1], grow[0]));
  const pile = moved(shared, frame);
  const a = 0;
  const p = (u, y, v) => [u, y, v];
  // Its block reaches 5 cm past its rolled arm, and 3 cm past its front and back, so the throw
  // falling down its front stays inside it.
  // (Its block is 5 cm deeper than the chaise at the front, room for the throw's folds there.)
  const [hu, hv] = [half[0] / grow[0] - 0.05, (half[1] - 0.05) / grow[0] - 0.03];
  // An upholstered base, the velvet carried down over it, edged along the bottom by a thin carved
  // gilt rail and a bead, on four gilt cabriole legs.
  pile.put(mats.velvet, CUBE, p(0, 0.3, 0), [0, a, 0], [hu * 2 - 0.04, 0.12, hv * 2]);
  pile.put(mats.gilt, CUBE, p(0, 0.252, -hv - 0.006), [0, a, 0], [hu * 2 - 0.04, 0.026, 0.014]);
  pile.put(mats.gilt, new THREE.CylinderGeometry(0.01, 0.01, hu * 2 - 0.06, 5).rotateZ(Math.PI / 2), p(0, 0.272, -hv - 0.012), [0, a, 0]);
  for (const u of [-hu + 0.1, hu - 0.12]) {
    for (const v of [-hv + 0.08, hv - 0.08]) {
      const [x, y, z] = p(u, 0, v);
      const out = Math.sign(v);
      const curve = new THREE.CatmullRomCurve3([[0, 0.24, 0], [0, 0.17, -0.03 * out], [0, 0.08, 0.02 * out], [0, 0.015, -0.035 * out]].map(([dx, dy, dz]) => new THREE.Vector3(dx, dy, dz)));
      pile.put(mats.gilt, new THREE.TubeGeometry(curve, 6, 0.03, 5), [x, y, z], [0, a, 0]);
      // A carved scroll at its knee.
      pile.put(mats.gilt, new THREE.TorusGeometry(0.03, 0.01, 3, 8), [x, y + 0.2, z], [0, a + Math.PI / 2, 0]);
      pile.put(mats.gilt, new THREE.SphereGeometry(0.028, 6, 4), [x, y + 0.015, z], [0, a, 0], [1, 0.5, 1]);
    }
  }
  // The deep-buttoned seat: a soft cushion rounded at its edges, swelling between its buttons.
  pile.put(mats.velvet, tufted(hu * 2 - 0.08, 0.14, hv * 2 - 0.06, 8, 2, 0.032), p(0, 0.42, -0.02), [0, a, 0]);
  // The one scrolled arm, rolling over and sweeping down to the seat.
  const depth = hv * 2 - 0.12;
  const arm = new THREE.Shape();
  arm.moveTo(-0.3, 0);
  arm.bezierCurveTo(-0.08, 0.04, -0.02, 0.36, 0.08, 0.48);
  arm.bezierCurveTo(0.16, 0.6, 0.27, 0.52, 0.24, 0.42);
  arm.bezierCurveTo(0.22, 0.36, 0.16, 0.36, 0.17, 0.3);
  arm.bezierCurveTo(0.18, 0.2, 0.16, 0.08, 0.14, 0);
  arm.closePath();
  const armShape = new THREE.ExtrudeGeometry(arm, { depth, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.02, bevelSegments: 3, curveSegments: 12 }).translate(hu - 0.22, 0.48, -depth / 2);
  pile.put(mats.velvet, armShape, p(0, 0, 0), [0, a, 0]);
  // A carved gilt edge round the scroll's face.
  const edge = new THREE.CatmullRomCurve3(arm.getPoints(12).map((q) => new THREE.Vector3(hu - 0.22 + q.x * 0.93 + 0.01, 0.48 + q.y * 0.93 + 0.01, -depth / 2 - 0.037)));
  pile.put(mats.gilt, new THREE.TubeGeometry(edge, 40, 0.011, 4), p(0, 0, 0), [0, a, 0]);
  // The scroll's carved, gilt end.
  // A gilt spiral carved in the scroll's end, and a gilt edge along the arm's front.
  const spiral = [];
  for (let k = 0; k <= 24; k += 1) {
    const t = (k / 24) * TAU * 1.6;
    const rr = 0.075 * (1 - k / 30);
    spiral.push(new THREE.Vector3(Math.cos(t) * rr, Math.sin(t) * rr, 0));
  }
  const curl = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral), 24, 0.012, 4);
  pile.put(mats.gilt, curl, p(hu - 0.05, 0.48 + 0.46, -(depth / 2 + 0.025)), [0, a, 0]);
  // The back, rising from the foot toward the scrolled arm.
  const back = new THREE.Shape();
  back.moveTo(-hu + 0.06, 0);
  back.lineTo(-hu + 0.06, 0.14);
  back.bezierCurveTo(-hu * 0.3, 0.16, hu * 0.2, 0.46, hu - 0.32, 0.44);
  back.lineTo(hu - 0.26, 0);
  back.closePath();
  pile.put(mats.velvet, new THREE.ExtrudeGeometry(back, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 12 }).translate(0, 0.48, hv - 0.15), p(0, 0, 0), [0, a, 0]);
  // Its face deep-buttoned: a padded skin over the back's front that swells between buttons set in
  // a diamond, four rows up its rise, sinking to each button and rolling in at its edges.
  const rise = new THREE.CubicBezierCurve(new THREE.Vector2(-hu + 0.06, 0.14), new THREE.Vector2(-hu * 0.3, 0.16), new THREE.Vector2(hu * 0.2, 0.46), new THREE.Vector2(hu - 0.32, 0.44));
  const rimTop = rise.getPoints(40);
  const backTop = (u) => {
    for (let k = 1; k < rimTop.length; k += 1) if (rimTop[k].x >= u) {
      const [q0, q1] = [rimTop[k - 1], rimTop[k]];
      return q0.y + ((u - q0.x) / (q1.x - q0.x)) * (q1.y - q0.y);
    }
    return rimTop[rimTop.length - 1].y;
  };
  const [bu0, bu1, bf] = [-hu + 0.09, hu - 0.34, hv - 0.15 - 0.036];
  const [cols, rows] = [44, 10];
  const skin = [];
  const skinUv = [];
  const skinIndex = [];
  const buttons = [];
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) {
    const u = bu0 + ((bu1 - bu0) * i) / cols;
    const h = backTop(u) - 0.025;
    const y = 0.02 + ((h - 0.02) * j) / rows;
    // Buttons every 18 cm along, four rows up, alternate rows offset half a step: a diamond.
    const along = (u - bu0) / 0.18;
    const up = ((y - 0.02) / Math.max(0.05, h - 0.02)) * 4;
    const swell = Math.abs(Math.sin(Math.PI * (along + 0.5 * (Math.floor(up) % 2)))) * Math.abs(Math.sin(Math.PI * up));
    const edge = Math.max(Math.abs((u - (bu0 + bu1) / 2) / ((bu1 - bu0) / 2)), Math.abs((j / rows) * 2 - 1)) ** 8;
    skin.push(u, 0.48 + y, bf - (0.008 + 0.024 * swell) * (1 - edge));
    skinUv.push(i / cols, j / rows);
  }
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const [s0, t0] = [j * (cols + 1) + i, (j + 1) * (cols + 1) + i];
    skinIndex.push(s0, s0 + 1, t0, s0 + 1, t0 + 1, t0);
  }
  const face = new THREE.BufferGeometry();
  face.setAttribute('position', new THREE.Float32BufferAttribute(skin, 3));
  face.setAttribute('uv', new THREE.Float32BufferAttribute(skinUv, 2));
  face.setIndex(skinIndex);
  face.computeVertexNormals();
  pile.put(mats.velvet, face, p(0, 0, 0), [0, a, 0]);
  for (let r = 1; r < 4; r += 1) for (let u = bu0 + 0.18 * (r % 2 ? 0.5 : 1); u < bu1 - 0.05; u += 0.18) {
    const h = backTop(u) - 0.025;
    if (h < 0.12) continue;
    pile.put(mats.button, BUTTON, p(u, 0.48 + 0.02 + ((h - 0.02) * r) / 4, bf - 0.006), [0, 0, 0], [0.014, 0.014, 0.01]);
  }
  // Buttons sunk where the seat's swells meet.
  const [sw, sd] = [hu * 2 - 0.08, hv * 2 - 0.06];
  for (let i = 1; i < 8; i += 1) pile.put(mats.button, BUTTON, p(-sw / 2 + (i * sw) / 8, 0.49, -0.02), [0, 0, 0], [0.016, 0.01, 0.016]);
  // An ochre throw draped over the scrolled arm: laid on the seat by it, up over the roll and a
  // little down its outer side in folds, fringed; its end tucked under it.
  const ax = hu - 0.22;                                // the arm's shape, from its foot on the seat
  const over = [[-0.5, 0.03], [-0.3, 0.04], [-0.12, 0.13], [0.0, 0.36], [0.08, 0.55], [0.17, 0.63], [0.27, 0.56], [0.29, 0.4], [0.29, 0.2], [0.29, -0.02], [0.29, -0.22], [0.29, -0.43]];
  const path = new THREE.CatmullRomCurve3(over.map(([s, t]) => new THREE.Vector3(ax + s, 0.48 + t, 0)));
  const drape = (rows, cols, point) => {
    const position = [];
    const uv = [];
    const index = [];
    for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) {
      position.push(...point(j / rows, i / cols));
      uv.push(i / cols, 1 - j / rows);
    }
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
      const [s, t] = [j * (cols + 1) + i, (j + 1) * (cols + 1) + i];
      index.push(s, t, s + 1, s + 1, t, t + 1);
    }
    const cloth = new THREE.BufferGeometry();
    cloth.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    cloth.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cloth.setIndex(index);
    cloth.computeVertexNormals();
    pile.put(mats.throw, cloth, p(0, 0, 0), [0, a, 0]);
  };
  const front = -hv - 0.035;
  // Its fringe: a short strand every 1.5 cm along a hem.
  const fringe = (point) => {
    for (let i = 0; i <= 24; i += 1) {
      const q = point(1, i / 24);
      pile.put(mats.cushion, CUBE, [q[0], q[1] - 0.028, q[2]], [0, a, 0.1 * Math.sin(i * 2.3)], [0.006, 0.05, 0.006]);
    }
  };
  // Over the whole roll of the arm and down its outer side, its front half falling in deep folds
  // to the floor at the head end, its back half ending on the roll: a slanting, fringed hem.
  const overArm = (s0, c) => {
    const s = Math.min(s0, 1 - 0.5 * Math.max(0, c - 0.45) / 0.55);
    const q = path.getPoint(s);
    const fall = Math.max(0, s - 0.55) / 0.45;
    const v = front + c * (hv * 2 - 0.02);
    const fold = 0.07 * fall * (0.5 + 0.5 * Math.sin(c * 15 + 0.7 + s * 2));
    const hem = s0 > 0.96 ? 0.03 * Math.sin(c * 11) : 0;
    return [q.x - fold, q.y + 0.016 + hem, v + 0.03 * fall * Math.sin(c * 7 + s * 4)];
  };
  drape(26, 18, overArm);
  fringe(overArm);
  // And its end, falling from over the roll down the front of the arm to the floor at the head end,
  // spreading as it falls, in folds standing forward of it, its hem uneven and fringed.
  // The arm's top over a point `x` along it (in its shape's own metres), read off its outline.
  const outline = arm.getPoints(24);
  const armTop = (x) => {
    let best = 0;
    for (let k = 1; k < outline.length; k += 1) {
      const [q0, q1] = [outline[k - 1], outline[k]];
      if ((q0.x - x) * (q1.x - x) <= 0 && q0.x !== q1.x) best = Math.max(best, q0.y + ((x - q0.x) / (q1.x - q0.x)) * (q1.y - q0.y));
    }
    return best;
  };
  const hanging = (s, c) => {
    const spread = 0.11 + 0.08 * s;
    const fold = Math.sin(c * 12 + 0.5 + s * 2.5);
    const u = ax - 0.14 + (c - 0.5) * spread * 2 + 0.03 * s * Math.sin(c * 5 + 1);
    // Its top edge lies over the arm's curve, low by the seat and higher up the roll.
    const top = 0.48 + Math.max(0.03, armTop(ax - 0.14 + (c - 0.5) * 0.22 - ax)) + 0.03;
    if (s < 0.12) {
      // Over the roll and its front edge.
      const t = s / 0.12;
      return [u, top - 0.06 * t * t, -hv + 0.12 - t * (0.12 + 0.035 + 0.02)];
    }
    const t = (s - 0.12) / 0.88;
    const hem = s > 0.96 ? 0.035 * Math.sin(c * 11 + 2) : 0;
    return [u, top - 0.06 - t * (top - 0.06 - 0.06) + hem, front - 0.01 - 0.03 * t * (0.5 + 0.5 * fold)];
  };
  drape(22, 16, hanging);
  fringe(hanging);
  // An olive-gold cushion propped in the arm's crook: a pillow, its corners rounded, plump in the
  // middle, sagging a little.
  const pillow = new THREE.BoxGeometry(1, 1, 1, 10, 10, 2);
  const at3 = pillow.attributes.position;
  for (let i = 0; i < at3.count; i += 1) {
    let [x, y, z] = [at3.getX(i), at3.getY(i), at3.getZ(i)];
    const m = Math.max(Math.abs(x), Math.abs(y));
    if (m > 0) {
      const round = m / Math.pow(Math.abs(x) ** 3 + Math.abs(y) ** 3, 1 / 3);
      [x, y] = [x * round, y * round];
    }
    const plump = Math.sqrt(Math.max(0, 1 - 4 * x * x)) * Math.sqrt(Math.max(0, 1 - 4 * y * y));
    at3.setXYZ(i, x, y - 0.07 * (1 - 4 * x * x), z * (0.2 + 0.8 * plump));
  }
  pillow.computeVertexNormals();
  // A gold cushion leaning back against the back by the arm.
  pile.put(mats.cushion, pillow, p(hu - 0.62, 0.68, hv - 0.22), [0.35, a + 0.2, 0.08], [0.34, 0.32, 0.13]);
}

// Two steamer trunks one on another, in brown leather with brass corners and leather straps.
function trunks(pile, mats, spec = PARLOUR.trunks) {
  const { a: place, r, half, turn = 0 } = spec;
  const a = place + turn;
  const p = turned(place, r, a);
  // Two trunks, the upper smaller and a little turned, each in tan leather: brass caps on its
  // corners, a dark seam under its lid, two straps over it buckled on the front, a lock plate and a
  // handle on its front (its -v, toward the room).
  for (const [lift, w, d, h, twist] of [[0, half[0] * 2, half[1] * 2, 0.38, 0], [0.38, half[0] * 1.5, half[1] * 1.5, 0.26, 0.12]]) {
    const q = (u, y, v) => p(u * Math.cos(twist) + v * Math.sin(twist), y, v * Math.cos(twist) - u * Math.sin(twist));
    const R = [0, a + twist, 0];
    pile.put(mats.trunk, CUBE, q(0, lift + h / 2, 0), R, [w, h, d]);
    pile.put(mats.strap, CUBE, q(0, lift + h - 0.075, 0), R, [w + 0.004, 0.012, d + 0.004]);
    for (const u of [-1, 1]) for (const v of [-1, 1]) for (const y of [lift + 0.025, lift + h - 0.025]) {
      pile.put(mats.gilt, CUBE, q(u * (w / 2 - 0.022), y, v * (d / 2 - 0.022)), R, [0.05, 0.055, 0.05]);
    }
    for (const u of [-w / 4, w / 4]) {
      pile.put(mats.strap, CUBE, q(u, lift + h / 2, 0), R, [0.045, h + 0.012, d + 0.012]);
      pile.put(mats.strap, CUBE, q(u, lift + h + 0.003, 0), R, [0.045, 0.006, d + 0.012]);
      pile.put(mats.gilt, CUBE, q(u, lift + h * 0.52, -d / 2 - 0.009), R, [0.055, 0.045, 0.008]);
    }
    pile.put(mats.gilt, CUBE, q(0, lift + h - 0.06, -d / 2 - 0.007), R, [0.075, 0.085, 0.008]);
    pile.put(mats.gilt, new THREE.TorusGeometry(0.045, 0.008, 4, 8, Math.PI), q(0, lift + h * 0.42, -d / 2 - 0.016), [0, a + twist, Math.PI]);
  }
}

// A mannequin on a brass tripod in a costume: `coat` its colour and `flare` how far its skirts
// spread at the hem, `trim` its braid.
function mannequin(shared, mats, { a, r, grow = 1 }, coat, flare, trim, turn = 0, vest = null) {
  const p = square(a, r);
  // Grown about its foot, larger than life, as the target shows the pair from the landing.
  const pile = grow === 1 ? shared : moved(shared, grownAbout(p(0, 0, 0), grow));
  const face = a + Math.PI + turn;
  // Across and forward in the figure's own frame (forward its -v, toward the room).
  const f = (u, y, v) => p(u * Math.cos(turn) + v * Math.sin(turn), y, v * Math.cos(turn) - u * Math.sin(turn));
  // A turned shape, its front (+z) open by `open` either side if it is a coat worn open, its
  // breadth across the shoulders swelled, its skirts falling in folds.
  const lathe = (profile, material, { folds = 0, open = 0, broad = 0, segments = 12 } = {}) => {
    const shape = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments, open, TAU - 2 * open);
    const at = shape.attributes.position;
    for (let i = 0; i < at.count; i += 1) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const deep = Math.max(0, (0.95 - y) / 0.4);
      const k = 1 + folds * deep * Math.sin(Math.atan2(x, z) * 9);
      const wide = 1 + broad * Math.exp(-(((y - 1.43) / 0.12) ** 2));
      at.setXYZ(i, x * k * wide, y, z * k * (1 - 0.15 * Math.exp(-(((y - 1.4) / 0.2) ** 2))));
    }
    shape.computeVertexNormals();
    pile.put(material, shape, p(0, 0, 0), [0, face, 0]);
  };
  // The coat: broad sloped shoulders, a narrow waist, its skirts flared to the knee; worn open over
  // a waistcoat if it has one, else closed and buttoned.
  const open = vest ? 0.42 : 0;
  lathe([[0.2 * flare, 0.6], [0.185 * flare, 0.78], [0.15, 0.98], [0.142, 1.04], [0.17, 1.2], [0.19, 1.33], [0.2, 1.44], [0.15, 1.52], [0.075, 1.57], [0.06, 1.6]], coat, { folds: 0.05, open, broad: 0.35, segments: 28 });
  if (vest) {
    // The waistcoat under it, and a cream cravat and collar at the throat.
    lathe([[0.001, 0.95], [0.14, 0.95], [0.138, 1.04], [0.165, 1.22], [0.18, 1.38], [0.12, 1.5], [0.06, 1.56], [0.001, 1.57]], vest, { broad: 0.2, segments: 16 });
    pile.put(mats.form, new THREE.ConeGeometry(0.045, 0.16, 8), f(0, 1.44, -0.135), [0.25 + Math.PI, face, 0]);
    pile.put(mats.form, new THREE.SphereGeometry(0.04, 8, 6), f(0, 1.52, -0.1), [0, face, 0], [1.1, 0.8, 0.9]);
    // The lapels turned back down the opening's edges.
    for (const side of [-1, 1]) pile.put(coat, CUBE, f(side * 0.09, 1.3, -0.16), [0.1, face - side * 0.5, side * 0.12], [0.07, 0.34, 0.015]);
  } else {
    // Frogging across the chest: a row of gold cords, each with a knot at its middle.
    for (let k = 0; k < 6; k += 1) {
      const y = 1.12 + k * 0.055;
      const wide = 0.1 + 0.02 * Math.sin((k / 5) * Math.PI);
      pile.put(trim, new THREE.CylinderGeometry(0.006, 0.006, wide, 4).rotateZ(Math.PI / 2), f(0, y, -0.168 - 0.012 * Math.sin((k / 5) * Math.PI)), [0, face, 0]);
      pile.put(trim, BUTTON, f(0, y, -0.172 - 0.012 * Math.sin((k / 5) * Math.PI)), [0, 0, 0], [0.012, 0.012, 0.012]);
    }
    pile.put(trim, CUBE, f(0, 1.03, -0.145), [0, face, 0], [0.2, 0.04, 0.02]);
  }
  pile.put(trim, new THREE.TorusGeometry(0.075, 0.016, 4, 14).rotateX(Math.PI / 2), p(0, 1.57, 0));
  // The sleeves from the shoulders to the cuffs, hanging a little forward, and the hands.
  for (const side of [-1, 1]) {
    const [from, to] = [f(side * 0.25, 1.44, 0), f(side * 0.27, 0.88, -0.05)];
    const arm = new THREE.Vector3(...to).sub(new THREE.Vector3(...from));
    const sleeve = new THREE.CylinderGeometry(0.06, 0.048, arm.length(), 10, 1);
    const q = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), arm.clone().normalize()));
    pile.put(coat, sleeve, new THREE.Vector3(...from).lerp(new THREE.Vector3(...to), 0.5).toArray(), [q.x, q.y, q.z]);
    pile.put(trim, new THREE.CylinderGeometry(0.052, 0.052, 0.05, 10), f(side * 0.27, 0.9, -0.048), [q.x, q.y, q.z]);
    pile.put(mats.form, new THREE.SphereGeometry(0.04, 8, 6), f(side * 0.272, 0.83, -0.055), [0, face, 0], [0.8, 1.3, 0.6]);
  }
  // The trousers under the coat's skirts, to just over the tripod.
  for (const side of [-1, 1]) pile.put(mats.trousers, new THREE.CylinderGeometry(0.06, 0.055, 0.46, 8), f(side * 0.075, 0.47, 0));
  // The neck, its turned cap and a finial.
  // The neck, a small flat cap on it and a little brass knob: headless, never a head and hat.
  lathe([[0.001, 1.58], [0.045, 1.6], [0.04, 1.7], [0.05, 1.71], [0.05, 1.73], [0.001, 1.735]], mats.form);
  lathe([[0.001, 1.735], [0.012, 1.74], [0.014, 1.755], [0.006, 1.77], [0.001, 1.772]], mats.brass);
  pile.put(trim, new THREE.TorusGeometry(0.2 * flare, 0.012, 3, 24).rotateX(Math.PI / 2), p(0, 0.6, 0));
  // The turned brass pole on its tripod.
  pile.put(mats.brass, new THREE.CylinderGeometry(0.016, 0.02, 0.3, 8), p(0, 0.15, 0));
  pile.put(mats.brass, new THREE.SphereGeometry(0.03, 8, 6), p(0, 0.2, 0));
  for (let k = 0; k < 3; k += 1) pile.put(mats.brass, CUBE, p(0.13 * Math.sin((k * TAU) / 3), 0.015, 0.13 * Math.cos((k * TAU) / 3)), [0, (k * TAU) / 3, 0], [0.025, 0.025, 0.3]);
}

// How far each mannequin is turned from facing the column, as the target shows the pair.
const FORM_TURNS = [0.25, -0.2];

// Triangles drawn by everything under `object`, an instanced mesh once for each copy.
function trianglesIn(object) {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh) count += ((child.isInstancedMesh ? child.count : 1) * (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count)) / 3;
  });
  return Math.round(count);
}

// A frame taking a prop's file into the room: standing at `at`, turned to `facing` (as a piece
// drawn along u is), grown [across, up, along] in the file's own frame.
function frameOf(prop, at, facing, grow) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), facing + prop.turn), new THREE.Vector3(...grow));
}

// The modelled chaise, trunks and mannequins (props/) each in its hand-built stand-in's place, on
// the plan's footprint for it, once its file is read; the stand-in goes then. A file that cannot
// be read leaves its stand-in. The scene's `ready` waits for them all, and its count of the
// wardrobe's triangles is put right as each comes, so the ship's check counts what is drawn.
function furnish(scene, room, stands, mats, clothing) {
  const size = (box) => box.getSize(new THREE.Vector3());
  // Lit as the hand-built pieces are, with no wear over them: their own colour laid on again as a
  // little light of its own (PROP_FILL), and the room's lamps in their gilt, as the brass mirrors them.
  const lit = (material, name) => {
    if (material.userData.lit) return;
    material.userData.lit = true;
    if (material.map && PROP_FILL[name] > 0) {
      material.emissiveMap = material.map;
      material.emissive.setRGB(1, 1, 1);
      material.emissiveIntensity = PROP_FILL[name];
    } else if (PROP_HAZE[name]) {
      // An even dull light instead, so a deep dye greys a little toward the target's.
      material.emissive.set(PROP_HAZE[name]);
      material.emissiveIntensity = 1;
    }
    if (mats.brass.envMap) {
      material.envMap = mats.brass.envMap;
      material.envMapIntensity = PROP_SHINE[name];
    }
    material.color.setRGB(...PROP_TONE[name]);
    material.metalness = PROP_METAL[name];
    material.needsUpdate = true;
  };
  const swap = (key, names, frames) => Promise.all(names.map(loadProp)).then((props) => {
    props.forEach((prop, k) => lit(prop.material, names[k]));
    const meshes = frames(...props);
    const was = trianglesIn(stands[key].group);
    for (const [mesh, label] of meshes) {
      mesh.name = 'wardrobe-' + label;
      room.add(mesh);
    }
    room.remove(stands[key].group);
    stands[key].group.traverse((child) => child.isMesh && child.geometry.dispose());
    const spent = scene?.userData?.spent;
    if (spent && spent.wardrobe !== undefined) spent.wardrobe += meshes.reduce((sum, [mesh]) => sum + trianglesIn(mesh), 0) - was;
  }).catch((error) => console.warn('wardrobe: the ' + key + ' stays hand-built: ' + error.message));
  const chaiseFrames = (prop) => {
    const { a: place, r, half, turn = 0, grow = [1, 1] } = PARLOUR.chaise;
    const s = size(prop.box);
    // As long as the hand-built one, as deep as its footprint less 3 cm a side, and as tall for
    // its length as the hand-built one is grown up over along.
    const along = (2 * (half[0] - 0.05)) / s.z;
    return [[placed(prop, [frameOf(prop, turned(place, r, place + turn)(0, 0, 0), place + turn, [(2 * (half[1] - 0.03)) / s.x, (along * grow[1]) / grow[0], along])]), 'chaise']];
  };
  const trunkFrames = (prop) => {
    const s = size(prop.box);
    return [[placed(prop, [PARLOUR.trunks, PARLOUR.cases].map(({ a: place, r, half, turn = 0 }) => frameOf(prop, turned(place, r, place + turn)(0, 0, 0), place + turn, [(2 * half[1]) / s.x, TRUNKS_TALL / s.y, (2 * half[0]) / s.z]))), 'trunks']];
  };
  // The navy frock coat on the first form, the wine coat with its frogging and belt on the second.
  const formFrames = (...props) => PARLOUR.forms.map(({ a, r, grow = 1 }, k) => {
    const prop = props[k];
    const g = (FORM_TALL * grow) / size(prop.box).y;
    return [placed(prop, [frameOf(prop, square(a, r)(0, 0, 0), a + FORM_TURNS[k], [g, g, g])]), 'form-' + k];
  });
  const ready = Promise.all([clothe(scene, room, mats, clothing), swap('chaise', ['chaise'], chaiseFrames), swap('trunks', ['trunks'], trunkFrames), swap('forms', ['mannequin', 'mannequin2'], formFrames)]);
  if (scene) scene.userData.ready = Promise.all([scene.userData.ready, ready]);
}
// The modelled clothes (props/) in place of the hand-built ones, once read: coats packed along the
// ground rail and standing out from the painted rows on the first gallery, the long coat on the
// dress form, the hat stand, the outfits on the rail by the mirror and the figure in it that wears
// them; and the galleries' painted rows drawn over with a picture of the same coats. Whatever
// cannot be read stays hand-built.
const DYES = ['#2E4A34', '#4A5630', '#7A5424', '#9A7638', '#6E4A2E', '#8A4A26', '#A0562C', '#5A2026', '#742C30', '#26324E', '#34405E', '#5E5244', '#7C6A52', '#2C4A4C', '#4A3A30'];
const PALES = ['#B0A080', '#9C8A66', '#B8A888'];
const PLAIN = ['tailcoat', 'greatcoat', 'frockcoat', 'gown'];
const OWN_CLOTH = ['duster', 'brocade', 'hussar', 'smoking', 'navygold', 'lace', 'claret', 'paisley', 'greengold', 'tweed'];
const OWN_SHARE = [0.03, 0.08, 0.03, 0.05, 0.11, 0.04, 0.07, 0.09, 0.07, 0.12];   // how much of a rail each of them is; the dyed plain cloths are the rest
const COAT_GROWN = 1.3;                             // the coats grown past life size, as the forms are, to fill the rail from the landing as the target's do
const COAT_APART = 0.202;                           // metres of rail to a coat
const GALLERY_APART = 0.226;                        // the same on the first gallery, whose coats are smaller
const SIDE_ON = 1.0;                                // how far a ground rail's coat turns to face the room from side on, in radians: enough that its front, both sleeves and its collar show from the middle of the room
const PRESSED = 0.36;                               // a packed coat's depth, as its neighbours press it
const FIT_TALL = 1.6;                               // metres: an outfit from its soles to its collar
function clothe(scene, room, mats, { front, groundArcs, galleryArcs, outfits, fig, form, hats }) {
  const gone = (...parts) => parts.reduce((sum, part) => {
    const was = trianglesIn(part);
    part.removeFromParent();
    part.traverse((child) => child.isMesh && child.geometry.dispose());
    return sum + was;
  }, 0);
  const count = (more) => {
    const spent = scene?.userData?.spent;
    if (spent && spent.wardrobe !== undefined) spent.wardrobe += more;
  };
  // Cloth: dull, with a little of its own colour as light, dyed as the cloth is, so that packed in
  // the galleries' shade it is dim and not black.
  const cloth = (prop, fill = 0.22) => {
    const { material } = prop;
    if (material.userData.lit) return prop;
    material.userData.lit = true;
    material.emissiveMap = material.map;
    material.emissive.set('#FFE2BC');
    material.emissiveIntensity = fill;
    if (mats.brass.envMap) {
      material.envMap = mats.brass.envMap;
      material.envMapIntensity = 0.35;
    }
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance *= vColor.rgb;
        #endif`);
    };
    material.customProgramCacheKey = () => 'tardis-wardrobe-cloth';
    return prop;
  };
  const read = (what, names, done, fill) => Promise.all(names.map(loadProp))
    .then((props) => done(...props.map((prop) => cloth(prop, fill))))
    .catch((error) => console.warn('wardrobe: the ' + what + ' stay hand-built: ' + error.message));
  const dye = new THREE.Color();
  const faceOn = new THREE.Matrix4().makeRotationY(Math.PI / 2);
  // Every coat of one cut, drawn as one: `spots` are { frame, cut, paint }.
  const hang = (props, spots, name) => props.reduce((sum, prop, c) => {
    const these = spots.filter((spot) => spot.cut === c);
    if (!these.length) return sum;
    const coats = new THREE.InstancedMesh(prop.geometry, prop.material, these.length);
    these.forEach(({ frame, paint }, i) => {
      coats.setMatrixAt(i, frame);
      coats.setColorAt(i, dye.set(paint));
    });
    coats.computeBoundingSphere();
    coats.name = name;
    room.add(coats);
    return sum + trianglesIn(coats);
  }, 0);
  // About seven in ten in their own cloth, the linen the rarest, so the creams stay a coat here and there.
  const cutOf = (k) => {
    const h = hash(k * 7.7);
    const own = OWN_SHARE.findIndex((_, i) => h < OWN_SHARE.slice(0, i + 1).reduce((sum, share) => sum + share));
    return own >= 0 ? PLAIN.length + own : Math.floor(hash(k * 3.1) * PLAIN.length);
  };
  const paintOf = (k, c, lift) => {
    // (The brocade's gold deeper than its picture, to the target's ochre, and the hussar's scarlet to its claret.)
    if (c >= PLAIN.length) return dye.set({ duster: '#B8A078', brocade: '#A08C70', hussar: '#A88078', lace: '#B8A480', claret: '#C0987C', greengold: '#C8B898', smoking: '#C8B898', paisley: '#D0B898' }[OWN_CLOTH[c - PLAIN.length]] ?? '#FFFFFF').multiplyScalar((c - PLAIN.length > 3 ? 0.74 : 0.66) + 0.2 * hash(k * 1.9)).getStyle();
    const pale = hash(k * 4.7 + 1) < 0.1;
    return dye.set(pale ? PALES[k % PALES.length] : DYES[Math.floor(hash(k * 2.3) * DYES.length)]).multiplyScalar(lift).getStyle();
  };
  const coats = read('coats', [...PLAIN, ...OWN_CLOTH], (...props) => {
    const spots = [];
    // Never a coat within two of another of its cut.
    let last = [];
    const cutAfter = (k) => {
      let cut = cutOf(k);
      for (let j = 1; last.includes(cut); j += 1) cut = cutOf(k + j * 31);
      last = [last.at(-1), cut];
      return cut;
    };
    for (const [a0, a1] of groundArcs) {
      for (let a = a0 + 0.045, k = Math.round(a0 * 1000); a < a1 - 0.045; k += 1) {
        const cut = cutAfter(k);
        const turn = a + SIDE_ON + (hash(k * 4.1) - 0.5) * 0.24;
        const grown = COAT_GROWN * (0.96 + 0.1 * hash(k * 1.3));
        const frame = place(a, RAIL, GROUND_RAIL, turn).multiply(faceOn).multiply(new THREE.Matrix4().makeScale(grown * 0.92, grown, grown * PRESSED));
        spots.push({ frame, cut, paint: paintOf(k, cut, 1.1) });
        a += (COAT_APART * (0.85 + 0.3 * hash(k * 9.1))) / RAIL;
      }
    }
    // On the first gallery, which is walked, as close and as turned as on the ground.
    for (const [a0, a1] of galleryArcs) {
      for (let a = a0 + 0.035, k = 5000 + Math.round(a0 * 1000); a < a1 - 0.02; k += 1) {
        const cut = cutAfter(k);
        const grown = 1.12 + 0.1 * hash(k * 1.3);
        const turn = a + SIDE_ON + (hash(k * 4.1) - 0.5) * 0.3;
        const frame = place(a, RAIL - 0.02, UP + BAY_RAIL, turn).multiply(faceOn).multiply(new THREE.Matrix4().makeScale(grown * 0.95, grown, grown * 0.45));
        spots.push({ frame, cut, paint: paintOf(k, cut, 1.2) });
        a += (GALLERY_APART * (0.85 + 0.3 * hash(k * 9.1))) / RAIL;
      }
    }
    const more = hang(props, spots, 'wardrobe-coats');
    count(more - gone(...front, ...room.children.filter((mesh) => mesh.isMesh && mesh.material === mats.bayFirst)));
  });
  const dressForm = read('dress form\'s clothes', ['form'], (prop) => {
    const mesh = placed(prop, [new THREE.Matrix4()]);
    mesh.name = 'wardrobe-dress-form';
    form.parent.add(mesh);
    count(trianglesIn(mesh) - gone(form));
  });
  const hatStand = read('hat stand\'s hats', ['hatstand'], (prop) => {
    const { a, r } = PARLOUR.hatstand;
    const mesh = placed(prop, [frameOf(prop, square(a, r)(0, 0, 0), a + Math.PI, [1, 1, 1])]);
    mesh.name = 'wardrobe-hatstand';
    room.add(mesh);
    count(trianglesIn(mesh) - gone(hats));
  });
  // Each outfit on its hanger on the rail, and again on the figure, on the layer only the mirror sees.
  const eye = PLAN.eye;
  const fits = [...OUTFITS.map(({ id }) => id), 'own'].map((id, k) => read(id + ' outfit', ['fit-' + id], (prop) => {
    const tall = FIT_TALL / prop.box.getSize(new THREE.Vector3()).y;
    if (outfits[k]) {
      const mesh = placed(prop, [new THREE.Matrix4().makeScale(tall, tall, tall).setPosition(0, (OUTFITS[k].apart ? 0.002 : 0.09) - 1.76, 0)]);
      mesh.name = 'wardrobe-fit-' + id;
      const was = gone(...outfits[k].children.filter((child) => child.name === 'standin'));
      outfits[k].add(mesh);
      count(trianglesIn(mesh) - was);
    }
    const on = (eye - 0.13) / FIT_TALL * tall;
    const worn = placed(prop, [new THREE.Matrix4().makeRotationY(Math.PI).scale(new THREE.Vector3(on, on, on))]);
    worn.name = 'wardrobe-worn-' + id;
    worn.layers.set(SEEN);
    fig.body.add(worn);
    fig.fits[id] = worn;
    count(trianglesIn(worn));
    dress(fig, fig.outfit);
  }));
  const row = loadPicture('coats.webp').then((bitmap) => {
    if (!bitmap) return;
    const map = canvasTex(bitmap.width, bitmap.height, (pen, w, h) => pen.drawImage(bitmap, 0, 0, w, h));
    map.wrapS = THREE.RepeatWrapping;
    map.anisotropy = 16;
    mats.bay.map.dispose();
    mats.bay.map = mats.bay.emissiveMap = map;
    mats.bay.emissiveIntensity = 0.3;              // the picture is lit already; the painted row was flat
    mats.bay.color.set('#A89478');
    mats.bay.needsUpdate = true;
  }).catch((error) => console.warn('wardrobe: the galleries\' rows stay painted: ' + error.message));
  return Promise.all([coats, dressForm, hatStand, ...fits, row]);
}

// The carpet's field and the piers' bronze as pictures (props/), once read. The field is laid over
// the painted carpet between its borders, round the column's collar to the stair's ring and from
// that ring out to the band at the wall, a tile every CARPET_TILE metres; the bronze lies over the
// piers' painted gilt. Until then, if a picture cannot be read, and at the lowest graphics level,
// the painted ones show. (The bronze on the column read redder and more streaked than the target's
// brass, so the column keeps its painted bronze.)
function pictures(scene, room, pilasterMat, wearIt) {
  const ring = RUG_BAND;
  const annulus = (r0, r1) => {
    const shape = new THREE.RingGeometry(r0, r1, 72, 1);   // as the painted carpet under it
    const at = shape.attributes.position;
    const uv = shape.attributes.uv;
    for (let i = 0; i < at.count; i += 1) uv.setXY(i, at.getX(i) / CARPET_TILE, at.getY(i) / CARPET_TILE);
    return shape.rotateX(-Math.PI / 2);
  };
  const field = loadPicture('carpet.jpg').then((bitmap) => {
    const material = std('#FFFFFF', { rough: 0.95, flat: false });
    if (bitmap) {
      material.map = new THREE.Texture(bitmap);
      material.map.flipY = false;
      material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
      material.map.colorSpace = THREE.SRGBColorSpace;
      material.map.anisotropy = 8;
      material.map.needsUpdate = true;
    }
    material.color.setRGB(...CARPET_LIGHT);
    material.emissive = new THREE.Color(CARPET_HAZE);
    material.polygonOffset = true;                  // over the painted carpet, never through it
    material.polygonOffsetFactor = -1;
    material.polygonOffsetUnits = -2;
    wearIt(material);
    for (const [r0, r1] of [[WARDROBE.column + 0.12, ring - 0.18]]) {
      const mesh = new THREE.Mesh(annulus(r0, r1), material);
      mesh.name = 'wardrobe-carpet-field';
      mesh.position.set(CX, LEVEL + 0.011, CZ);
      room.add(mesh);
    }
  }).catch((error) => console.warn('wardrobe: the carpet stays painted: ' + error.message));
  const piers = loadPicture('bronze.jpg').then((bitmap) => {
    if (!bitmap) return;
    const map = canvasTex(64, 512, (pen, w, h) => {
      drawPier(pen, w, h);
      pen.globalCompositeOperation = 'soft-light';
      pen.globalAlpha = PIER_BRONZE;
      pen.drawImage(bitmap, 0, 0, w, h);
    });
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.copy(pilasterMat.map.repeat);
    pilasterMat.map = pilasterMat.emissiveMap = map;
    pilasterMat.needsUpdate = true;
  }).catch((error) => console.warn('wardrobe: the piers stay painted: ' + error.message));
  if (scene) scene.userData.ready = Promise.all([scene.userData.ready, field, piers]);
}
const PIER_BRONZE = 1;                              // how strongly the bronze picture lies over the piers' painted gilt (soft light)
const RUG = 4.95;                                    // the round carpet's radius, the dark floor showing past it
const RUG_BAND = RUG - 0.42;                         // the middle of its border
const CARPET_TILE = 2.5;                            // metres of floor to one tile of the carpet's picture
const CARPET_LIGHT = [1.12, 1.12, 1.2];              // the picture's colour, lifted to the target's and its red held back
const CARPET_HAZE = '#1C1610';                      // a little even light of its own, so its dark wine is not dyed to black

const PROP_FILL = { chaise: 0.25, trunks: 0, mannequin: 0.15, mannequin2: 0 };
const PROP_SHINE = { chaise: 0.5, trunks: 0.8, mannequin: 0.5, mannequin2: 0.5 };
const PROP_TONE = { chaise: [1, 1, 1], trunks: [1, 1, 1], mannequin: [1, 1, 1], mannequin2: [1, 1, 1] };
const PROP_HAZE = { mannequin2: '#120C0A' };
const PROP_METAL = { chaise: 1, trunks: 1, mannequin: 1, mannequin2: 1 };
const TRUNKS_TALL = 0.64;                           // metres: the hand-built pair, 0.38 and 0.26 one on the other
const FORM_TALL = 1.772;                            // metres: the hand-built form to its knob, before it is grown

// A pile whose every piece is first moved by `matrix`: a piece drawn in its own frame and grown or
// turned as a whole, still merged with the room's pile by material.
function moved(pile, matrix) {
  const dummy = new THREE.Object3D();
  return {
    put(material, geometry, where, turn = [0, 0, 0], size = [1, 1, 1]) {
      dummy.position.set(...where);
      dummy.rotation.set(...turn);
      dummy.scale.set(...size);
      dummy.updateMatrix();
      pile.put(material, (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(dummy.matrix).applyMatrix4(matrix), [0, 0, 0]);
    },
  };
}
// Grown `k` times (or [across, up]) about the point `base` on the floor.
const grownAbout = (base, k) => {
  const [s, u] = Array.isArray(k) ? k : [k, k];
  return new THREE.Matrix4().makeTranslation(...base).multiply(new THREE.Matrix4().makeScale(s, u, s)).multiply(new THREE.Matrix4().makeTranslation(-base[0], -base[1], -base[2]));
};

// A deep-buttoned cushion `w` by `h` by `d`, centred: its top swells `bulge` between buttons
// set `nu` by `nv` across it, and rolls down round its edges.
function tufted(w, h, d, nu, nv, bulge) {
  const shape = new THREE.BoxGeometry(w, h, d, nu * 4, 2, nv * 4);
  const at = shape.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    if (y <= 0) continue;
    const edge = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)) ** 6;
    const swell = Math.abs(Math.sin(Math.PI * nu * (x / w + 0.5)) * Math.sin(Math.PI * nv * (z / d + 0.5)));
    at.setY(i, y - 0.04 * edge + bulge * swell * (1 - edge));
  }
  shape.computeVertexNormals();
  return shape;
}

// A box from a to b, `w` by `d` across.
function strut(pile, material, a, b, w, d) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  pile.put(material, CUBE, from.clone().lerp(to, 0.5).toArray(), [turn.x, turn.y, turn.z], [w, from.distanceTo(to), d]);
}

// The galleries' fronts, cast in bronze: a run of beads over a band of scrolls and leaves.
function drawFascia(pen, w, h) {
  // A band of dark cast bronze: a worn lip along its top and foot and, sunk between them, a fret of
  // squared keys and small bosses, only their edges catching the light.
  pen.fillStyle = '#1E1208';
  pen.fillRect(0, 0, w, h);
  for (const [y0, y1] of [[0, 0.13], [0.87, 1]]) {
    const lip = pen.createLinearGradient(0, y0 * h, 0, y1 * h);
    lip.addColorStop(0, '#B07E3A');
    lip.addColorStop(1, '#2E1C0C');
    pen.fillStyle = lip;
    pen.fillRect(0, y0 * h, w, (y1 - y0) * h);
  }
  const cell = w / 4;
  for (let k = 0; k < 4; k += 1) {
    const x = k * cell;
    for (const [color, d, width] of [['#070301', 0.025, 0.07], ['#94682E', 0, 0.045]]) {
      pen.strokeStyle = color;
      pen.lineWidth = h * width;
      pen.beginPath();
      const key = [[0.06, 0.74], [0.06, 0.27], [0.62, 0.27], [0.62, 0.6], [0.26, 0.6], [0.26, 0.42], [0.44, 0.42]];
      key.forEach(([u, v], i) => (i ? pen.lineTo(x + (u + d) * cell, (v + d) * h) : pen.moveTo(x + (u + d) * cell, (v + d) * h)));
      pen.stroke();
      pen.beginPath();
      pen.moveTo(x + (0.06 + d) * cell, (0.74 + d) * h);
      pen.lineTo(x + (0.98 + d) * cell, (0.74 + d) * h);
      pen.stroke();
      pen.beginPath();
      pen.arc(x + (0.81 + d) * cell, (0.45 + d) * h, h * 0.12, 0, TAU);
      pen.stroke();
    }
  }
  for (let k = 0; k < 50; k += 1) {
    pen.fillStyle = k % 3 ? 'rgba(150,104,50,0.16)' : 'rgba(70,120,96,0.2)';
    pen.beginPath();
    pen.ellipse(hash(k * 1.7) * w, h * hash(k * 2.9), 2 + 8 * hash(k * 5.1), 1 + 4 * hash(k * 6.7), 0, 0, TAU);
    pen.fill();
  }
  pit(pen, w, h, 200, 11);
}

// Buttoned velvet: diamonds pulled in to a button at each crossing, each pillow catching the
// light along its top.
function drawTufted(pen, w, h) {
  // Deep-buttoned wine velvet: each diamond swelling and lit on its top, pulled down to a dark
  // button at every crossing.
  pen.fillStyle = '#4A0E16';
  pen.fillRect(0, 0, w, h);
  const n = 4;
  const c = w / n;
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      const [x, y] = [i * c + (j % 2) * c / 2, j * c / 2];
      const pillow = pen.createRadialGradient(x, y - c * 0.14, 0, x, y, c * 0.55);
      pillow.addColorStop(0, '#9A3240');
      pillow.addColorStop(0.5, '#6A1A24');
      pillow.addColorStop(1, '#2A060C');
      pen.fillStyle = pillow;
      pen.beginPath();
      pen.moveTo(x, y - c / 2);
      pen.lineTo(x + c / 2, y);
      pen.lineTo(x, y + c / 2);
      pen.lineTo(x - c / 2, y);
      pen.fill();
    }
  }
  pen.fillStyle = '#1A0406';
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      pen.beginPath();
      pen.arc(i * c + ((j + 1) % 2) * c / 2, j * c / 2, c * 0.07, 0, TAU);
      pen.fill();
    }
  }
}

// The throw over the chaise: olive and ochre stripes of small figures, fringed at its ends.
function drawThrowCloth(pen, w, h) {
  // Ochre-gold damask: small scrolls a shade lighter on an ochre ground, close all over, a fringe at
  // its end.
  pen.fillStyle = '#9A7428';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(210,176,96,0.45)';
  pen.lineWidth = 1.5;
  for (let i = 0; i < 10; i += 1) {
    for (let j = 0; j < 10; j += 1) {
      const [x, y] = [(i + 0.5 + (j % 2) * 0.5) * (w / 10), (j + 0.5) * (h / 10)];
      pen.beginPath();
      pen.arc(x, y, w * 0.03, 0.3, 5.2);
      pen.stroke();
      pen.beginPath();
      pen.arc(x + w * 0.025, y - h * 0.025, w * 0.014, 2, 7);
      pen.stroke();
    }
  }
  // Its folds, so it reads as hanging cloth from across the room: deep shade in each trough and
  // light along each ridge, running the length of the cloth and spreading toward its hem.
  for (let k = 0; k < 7; k += 1) {
    const x = ((k + 0.5) / 7) * w + (hash(k * 3.1) - 0.5) * w * 0.06;
    const wide = w * (0.05 + 0.03 * hash(k * 5.7));
    const fold = pen.createLinearGradient(x - wide, 0, x + wide, 0);
    fold.addColorStop(0, 'rgba(255,236,190,0)');
    fold.addColorStop(0.3, 'rgba(255,236,190,0.35)');
    fold.addColorStop(0.55, 'rgba(20,10,2,0.55)');
    fold.addColorStop(1, 'rgba(20,10,2,0)');
    pen.fillStyle = fold;
    pen.fillRect(x - wide, 0, wide * 2, h);
  }
  pen.strokeStyle = '#B89A50';
  for (let x = 0; x < w; x += 3) {
    pen.beginPath();
    pen.moveTo(x, h - 8);
    pen.lineTo(x + 1, h);
    pen.stroke();
  }
}

// Brocade: a damask of large figures woven a little lighter than its ground.
function drawBrocade(ground, figure) {
  return (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = figure;
    for (const [x, y] of [[w / 2, h / 2], [0, 0], [w, 0], [0, h], [w, h]]) {
      pen.beginPath();
      pen.moveTo(x, y - h * 0.3);
      pen.quadraticCurveTo(x + w * 0.35, y, x, y + h * 0.3);
      pen.quadraticCurveTo(x - w * 0.35, y, x, y - h * 0.3);
      pen.fill();
    }
    pen.fillStyle = ground;
    for (const [x, y] of [[w / 2, h / 2], [0, 0], [w, 0], [0, h], [w, h]]) {
      pen.beginPath();
      pen.ellipse(x, y, w * 0.08, h * 0.14, 0, 0, TAU);
      pen.fill();
    }
  };
}

// Worn oak boards: three planks with dark joints, their grain running long, paler where feet go.
function drawOak(pen, w, h) {
  pen.fillStyle = '#5A3A20';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 3; k += 1) {
    const y0 = (k * h) / 3;
    pen.fillStyle = ['#5E3E22', '#523418', '#634224'][k];
    pen.fillRect(0, y0 + 1, w, h / 3 - 2);
    pen.strokeStyle = 'rgba(30,16,6,0.5)';
    pen.lineWidth = 1;
    for (let g = 0; g < 7; g += 1) {
      const y = y0 + 3 + g * (h / 3 - 6) / 7;
      pen.beginPath();
      pen.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) pen.lineTo(x, y + Math.sin(x * 0.07 + g + k) * 1.5);
      pen.stroke();
    }
    pen.fillStyle = '#1E1008';
    pen.fillRect(0, y0, w, 1.5);
  }
  const worn = pen.createRadialGradient(w * 0.6, h / 2, 0, w * 0.6, h / 2, w * 0.4);
  worn.addColorStop(0, 'rgba(120,90,60,0.18)');
  worn.addColorStop(1, 'rgba(200,160,110,0)');
  pen.fillStyle = worn;
  pen.fillRect(0, 0, w, h);
}

// A trunk's leather: brown hide, scuffed paler at its edges, stitched round, with a pale label.
function drawLeather(pen, w, h) {
  // Tan leather, smooth and worn, with a fine grain and a few scuffs.
  // (Even across each face, so the faces of a box do not read as squares of a check.)
  const face = pen.createLinearGradient(0, 0, 0, h);
  face.addColorStop(0, '#B07840');
  face.addColorStop(1, '#966232');
  pen.fillStyle = face;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) {
    pen.fillStyle = k % 2 ? 'rgba(40,20,8,0.06)' : 'rgba(200,150,90,0.05)';
    pen.fillRect(hash(k * 1.9) * w, hash(k * 3.3) * h, 1 + 3 * hash(k * 5.1), 1);
  }
  for (let k = 0; k < 8; k += 1) {
    pen.strokeStyle = 'rgba(60,30,10,0.25)';
    pen.lineWidth = 1;
    pen.beginPath();
    const [x, y] = [hash(k * 7.3) * w, hash(k * 9.1) * h];
    pen.moveTo(x, y);
    pen.lineTo(x + 10 * (hash(k) - 0.5), y + 6 * (hash(k * 2) - 0.5));
    pen.stroke();
  }
}

// The galleries' undersides: a grid of sunk coffers, each with a gilt boss, in dark oak.
function drawSoffit(pen, w, h) {
  // Dark cast bronze in the galleries' shadow, coffered: each coffer a frame catching a little
  // light round a deeper well with a boss in it.
  pen.fillStyle = '#2E1E0E';
  pen.fillRect(0, 0, w, h);
  const n = 20;
  const c = w / n;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [x, y] = [i * c, j * c];
      pen.fillStyle = '#4E3618';
      pen.fillRect(x + c * 0.08, y + c * 0.08, c * 0.84, c * 0.84);
      pen.fillStyle = '#24160A';
      pen.fillRect(x + c * 0.16, y + c * 0.16, c * 0.7, c * 0.7);
      pen.fillStyle = '#342210';
      pen.fillRect(x + c * 0.22, y + c * 0.22, c * 0.56, c * 0.56);
      pen.fillStyle = '#7A5A2C';
      pen.beginPath();
      pen.arc(x + c / 2, y + c / 2, c * 0.08, 0, TAU);
      pen.fill();
    }
  }
  pen.fillStyle = 'rgba(60,110,84,0.14)';
  for (let k = 0; k < 300; k += 1) pen.fillRect(hash(k * 3.1) * w, hash(k * 5.7) * h, 4 + 8 * hash(k), 3);
  pit(pen, w, h, 3000, 5);
}



// A pier's cast bronze face: a sunk panel down its middle holding a chain of beads and leaves,
// between raised edges caught by the light.
// Gilt bronze mottled with verdigris, for the room's cast pieces.
function drawGilt(pen, w, h) {
  pen.fillStyle = '#B88E46';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k += 1) {
    pen.fillStyle = k % 3 ? 'rgba(232,192,112,0.35)' : 'rgba(90,60,24,0.3)';
    pen.beginPath();
    pen.ellipse(hash(k * 2.1) * w, hash(k * 3.7) * h, 3 + 12 * hash(k * 5.3), 2 + 8 * hash(k * 7.1), hash(k) * 3, 0, TAU);
    pen.fill();
  }
  for (let k = 0; k < 40; k += 1) {
    pen.fillStyle = 'rgba(70,130,100,' + (0.12 + 0.22 * hash(k * 3.3)) + ')';
    pen.beginPath();
    pen.ellipse(hash(k * 1.7) * w, hash(k * 2.9) * h, 1 + 5 * hash(k * 5.1), 1 + 4 * hash(k * 6.7), 0, 0, TAU);
    pen.fill();
  }
}

// The same gilt as the piers' for the brackets and rims: mottled light and deep, every colour with
// next to no blue, a touch of verdigris.
function drawCast(pen, w, h) {
  pen.fillStyle = '#946A2C';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k += 1) {
    pen.fillStyle = k % 3 ? 'rgba(216,160,56,0.4)' : 'rgba(110,64,22,0.35)';
    pen.beginPath();
    pen.ellipse(hash(k * 2.1) * w, hash(k * 3.7) * h, 3 + 12 * hash(k * 5.3), 2 + 8 * hash(k * 7.1), hash(k) * 3, 0, TAU);
    pen.fill();
  }
  for (let k = 0; k < 8; k += 1) {
    pen.fillStyle = 'rgba(70,130,100,0.15)';
    pen.beginPath();
    pen.ellipse(hash(k * 1.7) * w, hash(k * 2.9) * h, 1 + 4 * hash(k * 5.1), 1 + 3 * hash(k * 6.7), 0, 0, TAU);
    pen.fill();
  }
}

function drawPier(pen, w, h) {
  // Gilt bronze, bright where it stands proud: lit edges, a sunk middle a shade darker (not so dark
  // that the room's fill greys it) set with cast bosses and leaves, a touch of verdigris in its
  // hollows; every colour with next to no blue, so the gold keeps its saturation.
  pen.fillStyle = '#946A0C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#D8A01C';
  pen.fillRect(0, 0, w * 0.1, h);
  pen.fillRect(w * 0.9, 0, w * 0.1, h);
  pen.fillStyle = '#8A5C08';
  pen.fillRect(w * 0.18, 0, w * 0.64, h);
  for (let y = 0; y < h; y += w * 0.5) {
    pen.fillStyle = '#C88C14';
    pen.beginPath();
    pen.arc(w / 2, y + w * 0.12, w * 0.1, 0, TAU);
    pen.fill();
    pen.fillStyle = '#A8740C';
    for (const side of [-1, 1]) {
      pen.beginPath();
      pen.ellipse(w / 2 + side * w * 0.14, y + w * 0.32, w * 0.12, w * 0.05, side * 0.7, 0, TAU);
      pen.fill();
    }
  }
  for (let k = 0; k < 10; k += 1) {
    pen.fillStyle = 'rgba(70,130,100,' + (0.1 + 0.12 * hash(k * 3.3)) + ')';
    pen.beginPath();
    pen.ellipse(hash(k * 1.7) * w, hash(k * 2.9) * h, 1 + 4 * hash(k * 5.1), 2 + 10 * hash(k * 6.7), 0, 0, TAU);
    pen.fill();
  }
  pit(pen, w, h, 80, 3);
}

// A bentwood hat stand, its hooks hung with a top hat, a bowler and a boater.
function hatstand(cloth, pile, mats) {
  const { a, r } = PARLOUR.hatstand;
  const p = square(a, r);
  pile.put(mats.oak, new THREE.CylinderGeometry(0.025, 0.035, 1.85, 8), p(0, 0.925, 0));
  pile.put(mats.oak, new THREE.SphereGeometry(0.045, 8, 6), p(0, 1.88, 0));
  for (let k = 0; k < 3; k += 1) pile.put(mats.oak, CUBE, p(0.18 * Math.sin((k * TAU) / 3), 0.02, 0.18 * Math.cos((k * TAU) / 3)), [0, (k * TAU) / 3, 0], [0.035, 0.035, 0.42]);
  for (let k = 0; k < 6; k += 1) {
    const s = (k * TAU) / 6;
    pile.put(mats.oak, CUBE, p(0.09 * Math.sin(s), 1.72, 0.09 * Math.cos(s)), [0.7, s, 0], [0.02, 0.02, 0.2]);
  }
  for (const [k, paint, tall, brim] of [[0, '#141414', 0.18, 0.16], [2, '#1E1A16', 0.1, 0.15], [4, '#D8C48A', 0.07, 0.18]]) {
    const s = (k * TAU) / 6;
    const m = new THREE.Matrix4().makeRotationY(s).setPosition(...p(0.17 * Math.sin(s), 1.74, 0.17 * Math.cos(s)));
    m.multiply(new THREE.Matrix4().makeRotationX(0.5));
    cloth.add(new THREE.CylinderGeometry(0.1, 0.11, tall, 8).translate(0, tall / 2 + 0.01, 0), m, paint);
    cloth.add(new THREE.CircleGeometry(brim, 10).rotateX(-Math.PI / 2).translate(0, 0.014, 0), m, paint);
  }
}

// A round Persian carpet: a deep red field strewn with flowers round a gold and blue medallion,
// within bands of blue, gold and rust, its rim fringed.
function drawCarpet(pen, w, h) {
  const c = w / 2;
  const m = c / RUG;                              // canvas units to the metre
  // A dark red ground, its dye a little uneven in broad soft patches.
  pen.fillStyle = '#44181E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k += 1) {
    pen.fillStyle = `rgba(${k % 2 ? '24,4,4' : '90,26,20'},0.07)`;
    pen.beginPath();
    pen.ellipse(hash(k * 2.7) * w, hash(k * 6.1) * h, m * (0.6 + 1.4 * hash(k * 3.9)), m * 0.4, hash(k) * 3, 0, TAU);
    pen.fill();
  }
  // Every figure in one dull ochre-brown, at a third, no line wider than 3 cm.
  const ochre = 'rgba(150,104,52,0.2)';
  pen.fillStyle = ochre;
  pen.strokeStyle = ochre;
  pen.lineWidth = m * 0.025;
  const rosette = (x, y, r) => {
    for (let q = 0; q < 6; q += 1) {
      const t = (q / 6) * TAU;
      pen.beginPath();
      pen.ellipse(x + Math.cos(t) * r * 0.5, y + Math.sin(t) * r * 0.5, r * 0.42, r * 0.2, t, 0, TAU);
      pen.fill();
    }
  };
  const palmette = (x, y, t, r) => {
    for (const s of [-0.5, 0, 0.5]) {
      const u = t + s;
      pen.beginPath();
      pen.ellipse(x + Math.cos(u) * r * 0.45, y + Math.sin(u) * r * 0.45, r * 0.5, r * 0.16, u, 0, TAU);
      pen.fill();
    }
  };
  // The field runs from the column's collar out to the border, one all-over ground of fine
  // arabesque, with only a faint line round the stair's foot.
  const inner = (WARDROBE.column + 0.12) * m;
  pen.strokeStyle = 'rgba(150,104,52,0.18)';
  pen.lineWidth = m * 0.02;
  pen.beginPath();
  pen.arc(c, c, inner + m * 0.25, 0, TAU);
  pen.stroke();
  const field0 = inner + m * 0.05;
  // A circular border near its rim, 30 cm wide, its gold guard lines and running leaves
  // drawn over the field after it (see the end).
  const ring = RUG_BAND * m;
  // The field covered all over, close, in fine scrolling arabesques: on a diagonal lattice 20 cm
  // apart, a round gold flower at each node and thin vines in ochre and rust curling out of it
  // into leaves, among small rosettes and tendrils.
  const field1 = c - m * 0.16;
  const inField = (x, y) => {
    const d = Math.hypot(x - c, y - c);
    return d > field0 + m * 0.12 && d < field1 - m * 0.12;
  };
  // Low contrast on the dark wine, as the target's.
  const vine = 'rgba(160,124,72,0.34)';
  const rust = 'rgba(128,62,46,0.36)';
  const lattice = m * 0.24;
  pen.lineCap = 'round';
  for (let i = -44; i <= 44; i += 1) {
    for (let j = -44; j <= 44; j += 1) {
      // Each node pushed off the lattice a little, so the field reads as scrolling, not a check.
      const [x, y] = [c + (i + j) * lattice * 0.7071 + (hash(i * 3.1 + j * 7.3) - 0.5) * lattice * 0.6, c + (i - j) * lattice * 0.7071 + (hash(i * 8.9 + j * 2.7) - 0.5) * lattice * 0.6];
      if (!inField(x, y)) continue;
      const k = (i * 7 + j * 3) & 3;
      // A larger medallion at one node in four, half a metre across.
      if (i % 2 === 0 && j % 2 === 0) {
        pen.fillStyle = 'rgba(168,128,70,0.2)';
        for (let q = 0; q < 16; q += 1) {
          const t = (q / 16) * TAU;
          pen.beginPath();
          pen.ellipse(x + Math.cos(t) * lattice * 0.62, y + Math.sin(t) * lattice * 0.62, lattice * 0.26, lattice * 0.08, t, 0, TAU);
          pen.fill();
        }
      }
      const spin = hash(i * 13.7 + j * 3.1) * TAU;
      for (let q = 0; q < 4; q += 1) {
        const t = (q * TAU) / 4 + spin + (hash(i * 5.3 + j * 9.7 + q) - 0.5) * 0.8;
        const reach = lattice * (0.32 + 0.16 * hash(i + j * 7.1 + q * 3.3));
        const [ex, ey] = [x + Math.cos(t) * reach, y + Math.sin(t) * reach];
        pen.strokeStyle = q % 2 ? vine : rust;
        pen.lineWidth = m * 0.011;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.bezierCurveTo(x + Math.cos(t + 0.8) * lattice * 0.3, y + Math.sin(t + 0.8) * lattice * 0.3, ex + Math.cos(t - 1.2) * lattice * 0.2, ey + Math.sin(t - 1.2) * lattice * 0.2, ex, ey);
        pen.stroke();
        // The vine's end curling back on itself.
        pen.beginPath();
        pen.arc(ex + Math.cos(t + 1.6) * lattice * 0.06, ey + Math.sin(t + 1.6) * lattice * 0.06, lattice * 0.06, t - 1.6, t + 3);
        pen.stroke();
        // A curl off the vine, and a leaf.
        const [mx2, my2] = [(x + ex) / 2 + Math.cos(t + 1.4) * lattice * 0.1, (y + ey) / 2 + Math.sin(t + 1.4) * lattice * 0.1];
        pen.beginPath();
        pen.arc(mx2, my2, lattice * 0.07, t, t + TAU * 0.75);
        pen.stroke();
        pen.fillStyle = q % 2 ? rust : vine;
        pen.beginPath();
        pen.ellipse(ex - Math.cos(t) * lattice * 0.12, ey - Math.sin(t) * lattice * 0.12, lattice * 0.09, lattice * 0.035, t + 0.6, 0, TAU);
        pen.fill();
      }
      // A round flower at the node: two rings of petals in dull gold round a dark eye.
      for (const [ring, petals, color] of [[0.2, 12, 'rgba(168,130,74,0.36)'], [0.1, 8, k % 2 ? 'rgba(168,130,74,0.34)' : rust]]) {
        pen.fillStyle = color;
        for (let q = 0; q < petals; q += 1) {
          const t = (q / petals) * TAU;
          pen.beginPath();
          pen.ellipse(x + Math.cos(t) * lattice * ring, y + Math.sin(t) * lattice * ring, lattice * ring * 0.55, lattice * ring * 0.22, t, 0, TAU);
          pen.fill();
        }
      }
      pen.fillStyle = 'rgba(30,6,6,0.5)';
      pen.beginPath();
      pen.arc(x, y, lattice * 0.03, 0, TAU);
      pen.fill();
    }
  }
  pen.fillStyle = ochre;
  pen.strokeStyle = ochre;
  pen.lineWidth = m * 0.025;
  // Small tendrils curling between, one to each 7 cm, and small rosettes 6 cm across on a
  // diagonal grid 10 cm apart.
  pen.lineWidth = m * 0.008;
  for (let k = 0; k < 22000; k += 1) {
    const [x, y] = [hash(k * 1.37) * w, hash(k * 2.91) * h];
    const d = Math.hypot(x - c, y - c);
    if (d < field0 + m * 0.1 || d > field1 - m * 0.1) continue;
    const t = hash(k * 3.7) * TAU;
    pen.strokeStyle = k % 3 ? vine : rust;
    pen.beginPath();
    pen.arc(x, y, m * (0.015 + 0.015 * hash(k * 5.3)), t, t + 4);
    pen.stroke();
  }
  pen.fillStyle = ochre;
  const step = m * 0.1;
  for (let i = -80; i <= 80; i += 1) {
    for (let j = -80; j <= 80; j += 1) {
      const [x, y] = [c + (i + j) * step * 0.7071, c + (i - j) * step * 0.7071];
      const d = Math.hypot(x - c, y - c);
      if (d > field0 + m * 0.1 && d < field1 - m * 0.1) rosette(x, y, m * 0.03);
    }
  }
  // The border at the wall: a band of running leaves between two lines.
  for (const r of [field1, c - m * 0.04]) {
    pen.beginPath();
    pen.arc(c, c, r, 0, TAU);
    pen.stroke();
  }
  const band = (field1 + c - m * 0.04) / 2;
  const n = Math.round((TAU * band) / (m * 0.16));
  for (let k = 0; k < n; k += 1) {
    const t = (k / n) * TAU;
    const side = k % 2 ? 1 : -1;
    const r = band + side * m * 0.07;
    pen.beginPath();
    pen.ellipse(c + Math.cos(t) * r, c + Math.sin(t) * r, m * 0.07, m * 0.025, t + Math.PI / 2 + side * 0.6, 0, TAU);
    pen.fill();
  }
  pen.beginPath();
  for (let k = 0; k <= n * 4; k += 1) {
    const t = (k / (n * 4)) * TAU;
    const r = band + m * 0.04 * Math.sin(t * n);
    pen.lineTo(c + Math.cos(t) * r, c + Math.sin(t) * r);
  }
  pen.stroke();
  // The border round the stair's foot: a darker band between two gold lines, running leaves in it.
  pen.lineWidth = m * 0.5;
  pen.strokeStyle = '#4A1A1C';
  pen.beginPath();
  pen.arc(c, c, ring, 0, TAU);
  pen.stroke();
  pen.lineWidth = m * 0.02;
  pen.strokeStyle = 'rgba(176,136,72,0.55)';
  for (const r of [ring - m * 0.17, ring - m * 0.13, ring + m * 0.13, ring + m * 0.17]) {
    pen.beginPath();
    pen.arc(c, c, r, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(176,136,72,0.45)';
  const leaves = Math.round((TAU * ring) / (m * 0.06));
  for (let q = 0; q < leaves; q += 1) {
    const t = (q / leaves) * TAU;
    const side = q % 2 ? 1 : -1;
    pen.beginPath();
    pen.ellipse(c + Math.cos(t) * (ring + side * m * 0.05), c + Math.sin(t) * (ring + side * m * 0.05), m * 0.05, m * 0.018, t + Math.PI / 2 + side * 0.6, 0, TAU);
    pen.fill();
  }
}

// The dome's glass: panes of warm amber, lit from behind, leaded in a grid.
function drawPanes(pen, w, h) {
  // One of the dome's sixteen bays, from the lantern (top) to the cornice (bottom): bronze leading, a
  // short light and over it three tall ones with round heads at the cornice, each pale gold where the
  // lantern's light comes through and amber at its leads.
  const behind = pen.createLinearGradient(0, 0, 0, h);
  behind.addColorStop(0, '#E8B058');
  behind.addColorStop(1, '#C07424');
  pen.fillStyle = behind;
  pen.fillRect(0, 0, w, h);
  const lead = w * 0.022;
  const light = (x0, x1, y0, y1, round, k) => {
    const r = round ? (x1 - x0) / 2 : 0;
    pen.save();
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x1, y0);
    pen.lineTo(x1, y1 - r);
    if (round) pen.arc((x0 + x1) / 2, y1 - r, r, 0, Math.PI);
    else pen.lineTo(x0, y1);
    pen.closePath();
    pen.clip();
    const down = pen.createLinearGradient(0, y0, 0, y1);
    down.addColorStop(0, '#FFEFC0');
    down.addColorStop(0.55, '#FFD488');
    down.addColorStop(1, '#F0A444');
    pen.fillStyle = down;
    pen.fillRect(x0, y0, x1 - x0, y1 - y0);
    // Darker toward its leads, and no two panes of quite one gold.
    for (const [a, b] of [[x0, x0 + (x1 - x0) * 0.3], [x1, x1 - (x1 - x0) * 0.3]]) {
      const edge = pen.createLinearGradient(a, 0, b, 0);
      edge.addColorStop(0, 'rgba(170,92,24,0.6)');
      edge.addColorStop(1, 'rgba(170,92,24,0)');
      pen.fillStyle = edge;
      pen.fillRect(x0, y0, x1 - x0, y1 - y0);
    }
    pen.fillStyle = 'rgba(190,104,30,' + 0.16 * hash(k * 3.1) + ')';
    pen.fillRect(x0, y0, x1 - x0, y1 - y0);
    pen.restore();
    pen.strokeStyle = '#4A2C0E';
    pen.lineWidth = lead;
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x0, y1 - r);
    if (round) pen.arc((x0 + x1) / 2, y1 - r, r, Math.PI, 0, true);
    else pen.lineTo(x1, y1);
    pen.lineTo(x1, y0);
    pen.closePath();
    pen.stroke();
  };
  light(w * 0.06, w * 0.5 - lead / 2, h * 0.02, h * 0.3, false, 1);
  light(w * 0.5 + lead / 2, w * 0.94, h * 0.02, h * 0.3, false, 2);
  for (let k = 0; k < 3; k += 1) light(w * (0.05 + 0.3 * k) + lead / 2, w * (0.05 + 0.3 * (k + 1)) - lead / 2, h * 0.33, h * 0.975, true, k + 3);
}

// The column's bronze: warm gold-brown cast in long ribs that swell, part and twist round each other
// as they climb, dark in their hollows and touched green.
// Age on cast bronze: darker pits, and a little verdigris gathered in some of them.
function pit(pen, w, h, n = 300, seed = 1) {
  for (let k = 0; k < n; k += 1) {
    const [x, y] = [hash(seed + k * 1.31) * w, hash(seed + k * 2.17) * h];
    const r = 0.6 + 2.2 * hash(seed + k * 3.7);
    pen.fillStyle = hash(seed + k * 5.3) > 0.88 ? 'rgba(70,130,100,0.45)' : 'rgba(30,18,6,0.35)';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  }
}

// The column's ribs: eight, swaying in pairs so that they part round a hollow and close again every
// RIB_RISE metres. `t` is the way up one rise, 0 to 1; the answer is the share of the way round.
const RIBS = 8;
const RIB_RISE = 1.4;
const RIB_EYE = 2.28;                                // the height over the floor of the first hollow that holds a lamp, facing the doors; another every RIB_RISE over it
const ribAt = (k, t) => (k + 0.5) / RIBS + (k % 2 ? -1 : 1) * 0.034 * Math.cos((t - RIB_EYE / RIB_RISE) * TAU);
// How proud the casting stands at a share `u` of the way round: 1 on a rib, 0 deep in a hollow.
const proudAt = (u, t) => {
  let near = 1;
  for (let k = 0; k < RIBS; k += 1) {
    const d = Math.abs(u - ribAt(k, t));
    near = Math.min(near, d, 1 - d);
  }
  const x = Math.min(1, near / 0.05);
  return (1 - x * x) ** 1.2;
};

// The piers' metal: old gilt gone brown, worn bright in patches, verdigris in its hollows, pitted.
function drawAged(pen, w, h) {
  pen.fillStyle = '#8E6A2C';
  pen.fillRect(0, 0, w, h);
  const blot = (n, seed, color, size) => {
    for (let k = 0; k < n; k += 1) {
      const [x, y, r] = [hash(seed + k * 1.7) * w, hash(seed + k * 2.9) * h, size * w * (0.3 + 0.9 * hash(seed + k * 5.1))];
      const spot = pen.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, color);
      spot.addColorStop(1, color.replace(/[\d.]+\)$/, '0)'));
      pen.fillStyle = spot;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  blot(60, 1, 'rgba(58,38,18,0.35)', 0.16);
  blot(60, 2, 'rgba(186,134,60,0.32)', 0.14);
  blot(26, 3, 'rgba(72,128,104,0.42)', 0.09);
  blot(110, 4, 'rgba(240,196,104,0.42)', 0.03);
  blot(420, 5, 'rgba(40,24,10,0.42)', 0.009);
  blot(40, 6, 'rgba(50,30,12,0.35)', 0.05);
  pit(pen, w, h, 260, 21);
}

// A lamp's sunburst: dark bronze rays round it, worn bright along their edges.
function drawBurst(pen, w, h) {
  pen.fillStyle = '#2C1C0E';
  pen.fillRect(0, 0, w, h);
  pen.translate(w / 2, h / 2);
  for (let k = 0; k < 24; k += 1) {
    pen.rotate(TAU / 24);
    pen.fillStyle = '#6E4C24';
    pen.fillRect(w * 0.3, -w * 0.022, w * 0.15, w * 0.03);
    pen.fillStyle = '#120A04';
    pen.fillRect(w * 0.3, w * 0.012, w * 0.15, w * 0.022);
  }
  pen.strokeStyle = '#8A6230';
  pen.lineWidth = w * 0.025;
  pen.beginPath();
  pen.arc(0, 0, w * 0.475, 0, TAU);
  pen.stroke();
  pen.setTransform(1, 0, 0, 1, 0, 0);
}

function drawBronze(pen, w, h) {
  // Cast bronze, its colour where its shape is (proudAt): the hollows near black and green with
  // verdigris, the flanks brown, the ribs' backs rubbed to gold.
  pen.fillStyle = '#6A4E28';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 260; k += 1) {
    pen.fillStyle = k % 3 ? 'rgba(74,128,104,' + (0.06 + 0.12 * hash(k * 3.3)) + ')' : 'rgba(150,108,48,0.25)';
    pen.beginPath();
    pen.ellipse(hash(k * 1.7) * w, hash(k * 2.9) * h, w * (0.01 + 0.03 * hash(k * 5.1)), h * (0.01 + 0.05 * hash(k * 6.7)), 0, 0, TAU);
    pen.fill();
  }
  pen.lineCap = 'butt';
  // (Laid in many thin coats, so the colour climbs smoothly from the hollow to the rib's back.)
  for (let n = 0; n < 22; n += 1) {
    const up = n / 21;
    pen.strokeStyle = 'rgba(' + Math.round(128 + 104 * up) + ',' + Math.round(96 + 92 * up) + ',' + Math.round(46 + 58 * up) + ',0.12)';
    pen.lineWidth = w * (0.084 * (1 - up) + 0.005);
    for (let k = 0; k < RIBS; k += 1) {
      pen.beginPath();
      for (let i = -1; i <= 65; i += 1) {
        const x = ribAt(k, 1 - i / 64) * w;
        if (i < 0) pen.moveTo(x, (i / 64) * h);
        else pen.lineTo(x, (i / 64) * h);
      }
      pen.stroke();
    }
  }
  for (const side of [-1, 1]) for (const [d, width, color] of [[0.05, 0.03, 'rgba(34,20,8,0.12)'], [0.05, 0.02, 'rgba(34,20,8,0.14)'], [0.05, 0.01, 'rgba(26,14,6,0.2)']]) {
    pen.strokeStyle = color;
    pen.lineWidth = w * width;
    for (let k = 0; k < RIBS; k += 1) {
      pen.beginPath();
      for (let i = -1; i <= 65; i += 1) {
        const x = (ribAt(k, 1 - i / 64) + side * d) * w;
        if (i < 0) pen.moveTo(x, (i / 64) * h);
        else pen.lineTo(x, (i / 64) * h);
      }
      pen.stroke();
    }
  }
  // Blotches of older, browner metal over the ribs, so none is one even gold.
  for (let k = 0; k < 420; k += 1) {
    pen.fillStyle = k % 4 ? 'rgba(62,40,18,0.07)' : 'rgba(236,196,120,0.06)';
    pen.beginPath();
    pen.ellipse(hash(k * 4.7) * w, hash(k * 7.9) * h, w * (0.008 + 0.03 * hash(k * 2.1)), h * (0.006 + 0.03 * hash(k * 8.3)), hash(k) * 3, 0, TAU);
    pen.fill();
  }
  pit(pen, w, h, 260, 7);
  // Verdigris run down from the collars, in soft tongues.
  for (let k = 0; k < 44; k += 1) {
    const [x, y, long] = [hash(k * 3.3) * w, hash(k * 5.9) * h, h * (0.04 + 0.12 * hash(k * 7.1))];
    for (let j = 0; j < 4; j += 1) {
      pen.fillStyle = 'rgba(84,146,120,0.09)';
      pen.beginPath();
      pen.ellipse(x, y, w * 0.016 * (1 - j * 0.2), long * (1 - j * 0.2), 0, 0, TAU);
      pen.fill();
    }
  }
}

// A lit roundel's face, warm white in the middle to amber at its rim.
function drawRoundelFace(pen, w, h) {
  const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  light.addColorStop(0, '#FFE8B8');
  light.addColorStop(0.55, '#FBCB80');
  light.addColorStop(1, '#B8702A');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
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
    // Heavy treads of dark worn oak, 8 cm thick, with a brass nosing strip, one slim dark iron
    // baluster to each under the rail.
    const tread = new THREE.CylinderGeometry(r1, r1, 0.08, 3, 1, false, a, sweep);
    pile.put(iron, tread, [CX, y - 0.04, CZ]);
    const nose = new THREE.BoxGeometry(0.05, 0.05, r1 - r0);
    pile.put(mats.brass, nose, at(a, (r0 + r1) / 2, y - 0.012), [0, a, 0]);
    const post = new THREE.CylinderGeometry(0.009, 0.009, 0.92, 4);
    if (a + sweep * 0.5 < open) pile.put(mats.iron, post, at(a + sweep * 0.5, r1 - 0.06, y + 0.46));
  }
  for (let i = 0; i <= 48; i += 1) {
    const a = WARDROBE.a0 + (i / 48) * (open - WARDROBE.a0);
    rail.push(at(a, r1 - 0.06, LEVEL + (UP - LEVEL) * Math.min(1, ((a - WARDROBE.a0) / WARDROBE.turn) * (1 + 1 / steps)) + 0.95));
  }
  bend(room, rail, 0.034, mats.brass, 72, 6);
  column(room, pile, mats);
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

// A gallery round the wall at `y`: its deck, its underside, a bronze fascia banded in gilt, and its
// railing. The first is walked and open where the bridge comes in; those over it (`upper`) are seen
// from below, railed all round, their decks open where the ladder comes up through them.
function gallery(room, pile, mats, floor, y = UP, upper = false) {
  // The galleries over the first are only seen, so they reach in less far, and the storeys over
  // them, the dome and its lantern show up the middle from the floor.
  const IN = upper ? UPPER_IN : WARDROBE.inner;
  const hole = upper ? 0.07 : 0;
  const deck = new THREE.Mesh(new THREE.RingGeometry(IN, R, 72, 1, LADDER + hole - Math.PI / 2, TAU - 2 * hole).rotateX(-Math.PI / 2), floor);
  deck.position.set(CX, y, CZ);
  room.add(deck);
  const under = new THREE.RingGeometry(IN, R, 72, 1, LADDER + hole - Math.PI / 2, TAU - 2 * hole).rotateX(Math.PI / 2);
  pile.put(mats.soffit, under, [CX, y - 0.22, CZ]);
  // A deep fascia, half a metre, hanging below the underside.
  const fascia = new THREE.CylinderGeometry(IN, IN, FASCIA, 72, 1, true);
  pile.put(mats.bronze, fascia, [CX, y - FASCIA / 2, CZ]);
  const inner = new THREE.CylinderGeometry(IN - 0.01, IN - 0.01, FASCIA, 72, 1, true);
  pile.put(mats.fascia, inner.scale(-1, 1, 1), [CX, y - FASCIA / 2, CZ]);
  // Brass ribs across the underside from the fascia to the wall, coffering it.
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * TAU;
    pile.put(mats.brass, CUBE, at(a, (IN + R) / 2, y - 0.25), [0, a, 0], [0.05, 0.06, R - IN]);
  }
  pile.put(mats.brass, new THREE.TorusGeometry((IN + R) / 2, 0.025, 3, 72).rotateX(Math.PI / 2), [CX, y - 0.26, CZ]);
  for (const h of [-0.01, -FASCIA + 0.01]) pile.put(mats.gilt, new THREE.TorusGeometry(IN - 0.005, 0.02, 3, 72).rotateX(Math.PI / 2), [CX, y + h, CZ]);
  // The railing, open where the bridge comes in.
  const top = WARDROBE.a0 + WARDROBE.turn - 0.12;
  const gap = upper ? 0 : (WARDROBE.bridge + 0.1) / (IN + 0.05);
  const from = top + gap;
  const sweep = TAU - 2 * gap;
  // One brass handrail and a foot rail on widely spaced slim balusters, so the clothes behind them
  // read from the floor.
  for (const [h, r] of [[0.95, 0.024], [0.06, 0.016]]) {
    const ring = new THREE.TorusGeometry(IN + 0.05, r, 3, 48, sweep).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + from + sweep);
    pile.put(mats.brass, ring, [CX, y + h, CZ]);
  }
  for (let a = from; a < from + sweep - 0.01; a += 0.85 / IN) pile.put(mats.brass, new THREE.CylinderGeometry(0.01, 0.01, 0.89, 5), at(a, IN + 0.05, y + 0.505));
  // The underside in shadow, warm only in a soft pool over each pier's lantern.
  for (const a of PILASTERS) {
    const spot = at(a, R - 0.9, y - 0.225);
    mats.pools.put([spot[0], spot[1] - 0.003, spot[2]], [0, -1, 0], 1.7, 1.7, 'round', 0.2);
  }
}

// The column the stair climbs, from the floor up to the dome's lantern: bronze cast in long
// flowing ribs, bound with collars at every storey, set round with lit roundels in gilt rims at
// each gallery's eye and, low down where the stair leaves it clear, on its open side.
function column(room, pile, mats) {
  const high = TOP + DOME.rise - 0.2;
  const shaft = new THREE.CylinderGeometry(WARDROBE.column, WARDROBE.column, high - LEVEL, LOW ? 24 : 64, LOW ? 1 : 56, true);
  if (!LOW) {
    // Its hollows sunk in, its ribs left at the plan's radius.
    const { position, uv, normal } = shaft.attributes;
    const sunk = (u, y) => WARDROBE.column - 0.095 * (1 - proudAt(((u % 1) + 1) % 1, ((((y + (high - LEVEL) / 2) / RIB_RISE) % 1) + 1) % 1));
    for (let i = 0; i < position.count; i += 1) {
      const [u, y] = [uv.getX(i), position.getY(i)];
      const r = sunk(u, y);
      const [s, c] = [Math.sin(u * TAU), Math.cos(u * TAU)];
      position.setXYZ(i, r * s, y, r * c);
      const round = (sunk(u + 0.004, y) - sunk(u - 0.004, y)) / (0.008 * TAU * r);
      const up = (sunk(u, y + 0.02) - sunk(u, y - 0.02)) / 0.04;
      const n = Math.hypot(1, round, up);
      normal.setXYZ(i, (s - round * c) / n, -up / n, (c + round * s) / n);
    }
  }
  pile.put(mats.column, shaft, [CX, (high + LEVEL) / 2, CZ]);
  // (Smooth bronze, streaked with verdigris, as the target's: no vines.)
  for (const phase of []) {
    const vine = [];
    for (let i = 0; i <= 160; i += 1) {
      const y = LEVEL + 0.25 + ((high - LEVEL - 0.5) * i) / 160;
      const a = phase + (y - LEVEL) * 1.35 + 0.35 * Math.sin(y * 2.3 + phase);
      vine.push(new THREE.Vector3(...at(a, WARDROBE.column + 0.012, y)));
    }
    pile.put(mats.vine, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vine), 220, 0.024, 5), [0, 0, 0]);
    // Leaves along it, every half turn.
    for (let i = 0; i < vine.length; i += 7) {
      const p = vine[i];
      const a = Math.atan2(p.x - CX, p.z - CZ);
      pile.put(mats.vine, LEAF_SHAPE, [p.x + 0.02 * Math.sin(a), p.y, p.z + 0.02 * Math.cos(a)], [0.3 * Math.sin(i), a, 0.9 * Math.cos(i * 0.7)], [1, 1, 1]);
    }
  }
  // Collars, each banded in gilt, at every storey and between; but no gilt where the stair's walkers
  // pass the column, from the floor to a head's height over the first gallery.
  const collars = [LEVEL + 0.1, ...[1.5, 3.5, 5.5].map((k) => LEVEL + RIB_EYE + k * RIB_RISE)];
  // Where each gallery meets the column, a moulded bronze collar.
  const moulding = new THREE.LatheGeometry([[0.42, -0.2], [0.47, -0.18], [0.46, -0.13], [0.51, -0.09], [0.54, -0.04], [0.54, 0.04], [0.5, 0.07], [0.52, 0.11], [0.47, 0.15], [0.42, 0.16]].map(([r, h]) => new THREE.Vector2(r, h)), 24);
  // (At the first gallery, where the stair's walkers pass close by, it stands out less.)
  const { collar } = mats;
  for (const y of collars.slice(1)) pile.put(collar, moulding, [CX, y, CZ], [0, 0, 0], [1.02, 1, 1.02]);
  for (const y of collars) {
    pile.put(collar, new THREE.CylinderGeometry(0.55, 0.57, 0.14, 36), [CX, y, CZ]);
  }
  // Great lit roundels in gilt rims at each gallery's eye and under the dome, smaller ones low down
  // where the stair leaves the column clear.
  const spots = [];
  // (At the first gallery, where the stair's walkers pass close by them, they are smaller.)
  // One in every hollow that faces the doors, and round the column over the stair's walkers' heads.
  for (let k = 0; k < 6; k += 1) {
    const y = LEVEL + RIB_EYE + k * RIB_RISE;
    for (const q of y > UP + 2.2 ? [0, 1, 2, 3] : [0]) spots.push([DOOR + (q * TAU) / 4, y, 0.14]);
  }
  for (const [a, y, size] of spots) {
    const proud = WARDROBE.column + 0.015;
    // The lamp in a dark cast sunburst, sunk between the ribs.
    pile.put(mats.roundel, DISC, at(a, proud + 0.012, y), [0, a, 0], [size, size, 1]);
    pile.put(mats.burst, BURST, at(a, proud - 0.035, y), [0, a, 0], [size * 1.8, size * 1.8, 1]);
    pile.put(mats.collar, RIM, at(a, proud + 0.004, y), [0, a, 0], [size * 1.06, size * 1.06, size * 0.8]);
    glow(room, '#FFC880', size * 3.4, ...at(a, proud + 0.05, y), 0.28);
    mats.pools.put(at(a, WARDROBE.column + 0.03, y), [Math.sin(a), 0, Math.cos(a)], size * 5, size * 5, 'round', 0.2);
  }
}

// A curved bronze bracket `size` deep and high, from a pier's face `r` out at angle `a` up to an
// underside at `top`: solid in the corner, its free edge sweeping concave from the pier's foot to
// the underside, a gilt scroll at its foot.
const BRACKETS = new Map();
function bracket(pile, mats, a, r, top, size) {
  if (!BRACKETS.has(size)) {
    const L = size;
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.12 * L);
    shape.lineTo(0, L);
    shape.lineTo(L, L);
    shape.lineTo(L, 0.9 * L);
    shape.bezierCurveTo(0.38 * L, 0.84 * L, 0.1 * L, 0.5 * L, 0.09 * L, -0.12 * L);
    shape.closePath();
    BRACKETS.set(size, new THREE.ExtrudeGeometry(shape, { depth: 0.11, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1, curveSegments: 8 }).translate(0, 0, -0.055).rotateY(Math.PI / 2));
  }
  pile.put(mats.cast, BRACKETS.get(size), at(a, r, top - size), [0, a, 0]);
  pile.put(mats.gilt, new THREE.TorusGeometry(0.045 * size / 0.8 + 0.02, 0.012, 3, 10), at(a, r - 0.05, top - size * 1.05), [0, a + Math.PI / 2, 0]);
}

// A caged lantern's parts, 40 cm tall.
const CAGED = new THREE.CylinderGeometry(0.078, 0.078, 0.34, 10);
const HOOP = new THREE.TorusGeometry(0.098, 0.008, 3, 10).rotateX(Math.PI / 2);
const CAP = new THREE.ConeGeometry(0.12, 0.09, 10);

// One tier of a pier against the wall at angle 0, from `y0` up to `y1`: `w0` wide at its foot and
// `w1` at its head, where it stands `reach` out from the wall; round-backed, its edges uneven as
// cast coral is, its uv in metres.
function pier(y0, y1, w0, w1, reach) {
  const position = [];
  const uv = [];
  const index = [];
  const rows = LOW ? 3 : 10;
  const cols = LOW ? 4 : 8;
  for (let j = 0; j <= rows; j += 1) {
    const t = j / rows;
    const y = y0 + (y1 - y0) * t;
    const flare = Math.max(0, (t - 0.25) / 0.75) ** 2.6;
    const wide = w0 + (w1 - w0) * flare;
    const deep = 0.2 + (reach - 0.2) * flare;
    for (let i = 0; i <= cols; i += 1) {
      const u = (i / cols) * Math.PI;
      const knot = 1 + 0.07 * Math.sin(y * 5.1 + i * 1.7) + 0.05 * Math.sin(y * 11.3 + i * 2.9);
      position.push(-Math.cos(u) * (wide / 2) * knot, y, R - deep * Math.sin(u) ** 0.6 * knot);
      uv.push((i / cols) * (wide + deep), y);
    }
  }
  const n = cols + 1;
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const a = j * n + i;
    index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// The piers between the bays, from the floor to the dome, a flare to every tier.
function pilasters(room, pile, mats) {
  // Each tier's pier: cast like the ship's own coral, narrow at its foot and flaring out over the
  // clothes to carry the ledge above, its lantern on its face.
  const lantern = (p, r, y, size, near) => {
    pile.put(mats.lantern, CAGED, at(p, r, y), [0, p, 0], [size, size, size]);
    for (const h of near ? [-0.15, -0.05, 0.05, 0.15] : [0]) pile.put(mats.brass, HOOP, at(p, r, y + h * size), [0, p, 0], [size, size, size]);
    pile.put(mats.brass, CAP, at(p, r, y + 0.2 * size), [0, p, 0], [size, size, size]);
    pile.put(mats.brass, CAP, at(p, r, y - 0.19 * size), [Math.PI, p, 0], [size, size * 0.6, size]);
    const bars = near ? 6 : 4;
    for (let k = 0; k < bars; k += 1) {
      const t = ((k + 0.5) / bars) * TAU;
      const s = [0.098 * size * Math.sin(t), 0.098 * size * Math.cos(t)];
      const c = at(p, r, y);
      pile.put(mats.brass, CUBE, [c[0] + s[0], c[1], c[2] + s[1]], [0, t, 0], [0.01, 0.34 * size, 0.01]);
    }
    pile.put(mats.brass, CUBE, at(p, r + 0.14, y + 0.23 * size), [0, p, 0], [0.03, 0.03, 0.3]);
    glow(room, '#FFB860', 0.8, ...at(p, r - 0.05, y), 0.45);
  };
  const tiers = [[LEVEL, UP], ...STOREYS.map((y, k) => [y, STOREYS[k + 1] ?? TOP])];
  for (const [n, p] of [...PILASTERS, ...MIDPIERS].entries()) {
    const main = n < PILASTERS.length;
    tiers.forEach(([y, over], k) => {
      // (The slimmer ones between spring from over the ground rail, so its clothes run on behind.)
      const foot = !k && !main ? y + 2.62 : y;
      const head = over - (k === 3 ? 0 : 0.2);
      const reach = k === 0 ? 1.5 : k === 1 ? 0.7 : 1.1;
      pile.put(LOW ? mats.pilaster : mats.pier, pier(foot, head, main ? 0.4 : 0.26, main ? 1.0 : 0.72, reach), [CX, 0, CZ], [0, p, 0]);
      const lamp = k === 0 ? y + 2.6 : k === 1 ? y + 1.75 : y + 1.0;
      if (main || k) lantern(p, R - (k === 0 ? 1.0 : k === 1 ? 0.6 : 0.8), lamp, main ? 1.35 : 1.0, k < 2 && main);
      mats.pools.put(at(p, R - 0.5, lamp - 0.2), [-Math.sin(p), 0, -Math.cos(p)], 1.1, 1.5, 'fall', 0.12);
      if (y <= UP && main) mats.pools.put(at(p, R - 1.5, y + 0.015), [0, 1, 0], 2.4, 2.4, 'round', 0.3);
    });
  }
  // The cornice round the wall's top, where the dome springs, set with a ring of small amber lights.
  pile.put(mats.bronze, new THREE.CylinderGeometry(R - 0.15, R - 0.02, 0.3, 72, 1, true).scale(-1, 1, 1), [CX, TOP - 0.15, CZ]);
  for (let k = 0; k < 48; k += 1) {
    const a = ((k + 0.5) / 48) * TAU;
    pile.put(mats.roundel, SPOT, at(a, R - 0.1, TOP - 0.15), [0, a + Math.PI, 0], [0.045, 0.045, 1]);
  }
  pile.put(mats.gilt, new THREE.TorusGeometry(R - 0.16, 0.03, 3, 72).rotateX(Math.PI / 2), [CX, TOP - 0.32, CZ]);
}

// The dome over the room: a shallow cap of dark wood springing from the cornice, glazed in its upper
// part with panes of warm glass between bronze ribs, and in its crown the lantern: glass on brass
// mullions under a small cupola, all aglow.
function dome(room, pile, mats) {
  const big = (R * R + DOME.rise * DOME.rise) / (2 * DOME.rise);
  const centre = TOP + DOME.rise - big;
  const reach = Math.asin(R / big);
  const eye = Math.asin(DOME.lantern / big);
  const glazed = reach * 0.93;
  pile.put(mats.domeWood, new THREE.SphereGeometry(big, 72, 4, 0, TAU, glazed, reach - glazed), [CX, centre, CZ]);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(big - 0.01, 48, 6, 0, TAU, eye, glazed - eye), mats.domeGlass);
  glass.position.set(CX, centre, CZ);
  room.add(glass);
  const onDome = (a, t, inset = 0) => [CX + (big - inset) * Math.sin(t) * Math.sin(a), centre + (big - inset) * Math.cos(t), CZ + (big - inset) * Math.sin(t) * Math.cos(a)];
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU;
    const line = Array.from({ length: 10 }, (_, i) => new THREE.Vector3(...onDome(a, eye + ((reach - eye) * i) / 9, 0.06)));
    pile.put(LOW ? mats.bronze : mats.cast, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 12, 0.07, 4), [0, 0, 0]);
  }
  // Lit roundels in gilt rims all round the band the glass springs from, two between each pair of ribs.
  if (!LOW) for (let k = 0; k < 32; k += 1) {
    const a = ((k + 0.5) / 32) * TAU;
    const t = (glazed + reach) / 2;
    const n = [-Math.sin(t) * Math.sin(a), -Math.cos(t), -Math.sin(t) * Math.cos(a)];
    const turn = [Math.atan2(-n[1], n[2]), Math.asin(n[0]), 0];
    pile.put(mats.roundel, SPOT, onDome(a, t, 0.06), turn, [0.09, 0.09, 1]);
    pile.put(mats.cast, RIM, onDome(a, t, 0.05), turn, [0.105, 0.105, 0.14]);
  }
  for (const [t, r] of [[glazed, 0.05], [eye, 0.08], [(eye + glazed) / 2, 0.025]]) {
    const y = centre + (big - 0.06) * Math.cos(t);
    pile.put(mats.gilt, new THREE.TorusGeometry((big - 0.06) * Math.sin(t), r, 3, 64).rotateX(Math.PI / 2), [CX, y, CZ]);
  }
  // The lantern.
  const base = centre + big * Math.cos(eye);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(DOME.lantern, DOME.lantern, 1.1, 16, 1, true), mats.lanternGlass);
  lantern.position.set(CX, base + 0.55, CZ);
  room.add(lantern);
  for (let k = 0; k < 8; k += 1) pile.put(mats.brass, CUBE, at((k / 8) * TAU, DOME.lantern - 0.02, base + 0.55), [0, (k / 8) * TAU, 0], [0.06, 1.1, 0.06]);
  for (const h of [0, 1.1]) pile.put(mats.brass, new THREE.TorusGeometry(DOME.lantern, 0.045, 4, 32).rotateX(Math.PI / 2), [CX, base + h, CZ]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.1, DOME.lantern + 0.05, 0.5, 16, 1, true).scale(-1, 1, 1), [CX, base + 1.35, CZ]);
  pile.put(mats.lanternGlass, new THREE.CircleGeometry(0.12, 12).rotateX(Math.PI / 2), [CX, base + 1.58, CZ]);
  glow(room, '#FFD890', 3.4, CX, base + 0.6, CZ, 0.45);
}

// Polished dark mahogany, its grain running up the leaf; the texture's metres are the leaf's own.
function drawMahogany(pen, w, h) {
  pen.fillStyle = '#5A3420';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 240; k += 1) {
    const x = hash(k * 1.9) * w;
    pen.strokeStyle = k % 3 ? 'rgba(34,16,8,' + (0.05 + 0.14 * hash(k * 4.1)) + ')' : 'rgba(150,96,56,' + (0.05 + 0.09 * hash(k * 2.7)) + ')';
    pen.lineWidth = 0.6 + 2.2 * hash(k * 6.1);
    pen.beginPath();
    for (let i = 0; i <= 16; i += 1) pen.lineTo(x + Math.sin((i / 16) * TAU + k) * w * 0.012, (i / 16) * h);
    pen.stroke();
  }
}
function doorWood() {
  const wood = std(LOW ? '#4A2A16' : '#FFFFFF', { rough: 0.38, flat: false });
  if (LOW) return wood;
  wood.map = canvasTex(256, 512, drawMahogany);
  wood.map.wrapS = wood.map.wrapT = THREE.RepeatWrapping;
  wood.map.repeat.set(1.6, 0.8);
  wood.emissive = new THREE.Color('#FFC890');
  wood.emissiveMap = wood.map;
  wood.emissiveIntensity = 0.12;
  return wood;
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
    // Panels on both faces, two square ones under one that follows the arch: each a moulding round a
    // raised field. Then a long brass handle by the meeting edge, on brass plates.
    const topAt = (p) => {
      const r = WARDROBE.door / 2;
      return ARCH.tall - r + Math.sqrt(Math.max(0, r * r - p * p));
    };
    const panel = (inset, q0, q1) => {
      const [p0, p1] = [0.2 + inset, LEAF - 0.16 - inset];
      const points = [[p0, q0 + inset], [p1, q0 + inset]];
      if (q1) points.push([p1, q1 - inset], [p0, q1 - inset]);
      else for (let i = 0; i <= 10; i += 1) {
        const p = p1 + ((p0 - p1) * i) / 10;
        points.push([p, Math.max(q0 + inset + 0.02, topAt(p + 0.1) - 0.14 - inset)]);
      }
      return points.map(([p, q]) => new THREE.Vector2(k * (p - LEAF), q));
    };
    const slab = (shape, deep) => hinge.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.016, bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -deep / 2), oak));
    for (const [q0, q1] of [[0.16, 0.8], [0.92, 0]]) {
      const moulding = new THREE.Shape(panel(0, q0, q1));
      moulding.holes.push(new THREE.Path(panel(0.055, q0, q1)));
      slab(moulding, 0.078);
      slab(new THREE.Shape(panel(0.12, q0, q1)), 0.062);
    }
    const grip = k * (0.09 - LEAF);
    for (const face of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.5, 8), mats.brass);
      bar.position.set(grip, 1.15, face * 0.062);
      hinge.add(bar);
      for (const h of [0.93, 1.37]) {
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.05, 8).rotateX(Math.PI / 2), mats.brass);
        foot.position.set(grip, h, face * 0.042);
        hinge.add(foot);
      }
    }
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

// The room's fill, warm from the lamps and the dome above and the carpet below, for the wear
// (storyboard/wear): what the lamps do not reach is dim and brown, not black.
palette(SHIP, { sky: new THREE.Color('#E0AC64').multiplyScalar(0.72), ground: new THREE.Color('#94602E').multiplyScalar(0.72), ahead: new THREE.Color('#000000') });

export function build({ scene, zones, mats: kit }) {
  const room = zones.wardrobe;
  // The room's own copies of the ship's metals, worn here without wearing them in other rooms.
  const mats = { ...kit, brass: kit.brass.clone(), bronze: kit.bronze.clone(), drum: kit.drum.clone(), iron: kit.iron.clone() };
  // The room's cast bronze (the column's lamp frames, the piers' bands, the fronts' backs, the
  // cornice) is gilt here, gold-bronze mottled with verdigris, not the ship's dark bronze; its colour
  // is set once, below with the drum's.
  mats.bronze.roughness = 0.38;
  mats.bronze.metalness = 0.5;
  if (!LOW) {
    mats.bronze.map = canvasTex(128, 128, drawGilt);
    mats.bronze.map.wrapS = mats.bronze.map.wrapT = THREE.RepeatWrapping;
    mats.bronze.emissive = new THREE.Color('#FFC070');
    mats.bronze.emissiveMap = mats.bronze.map;
    mats.bronze.emissiveIntensity = 0.1;
  }
  mats.drum.color.set('#6A4C28');
  mats.bronze.color.set('#9A7840');
  mats.pools = pools('#FFD4A8');
  const pile = heap(room);
  const pairs = LOW ? null : [];
  const wood = panelling();
  const floor = boards('#5A3A22');
  const iron = std(LOW ? '#2E1C10' : '#C07C46', { rough: 0.5, metal: 0.0 });           // the stair's treads and the bridge: dark worn oak
  if (!LOW) {
    iron.map = canvasTex(128, 128, drawOak);
    iron.emissive = new THREE.Color('#FFC890');      // a little warm under, so the treads and the landing over the walker's head read as oak, never black
    iron.emissiveMap = iron.map;
    iron.emissiveIntensity = 0.1;
  }
  const gilt = std('#C8A050', { rough: 0.3, metal: 0.6 });
  const bronze = canvasTex(LOW ? 256 : 1024, LOW ? 512 : 1024, drawBronze);
  bronze.wrapS = THREE.RepeatWrapping;
  bronze.wrapT = THREE.RepeatWrapping;
  bronze.repeat.set(1, (TOP + DOME.rise - 0.2 - LEVEL) / RIB_RISE);
  const columnMat = std('#FFFFFF', { rough: 0.42, metal: 0.45, flat: false });
  columnMat.map = bronze;
  if (!LOW) {
    columnMat.emissive = new THREE.Color('#FFD08A');  // a little of its own gold, so the side from the lamps is bronze and not black
    columnMat.emissiveMap = bronze;
    columnMat.emissiveIntensity = 0.16;
  }
  const bumps = relief(bronze.image, { strength: 3, wrap: true });
  if (bumps) {
    bumps.wrapS = THREE.RepeatWrapping;
    bumps.wrapT = THREE.RepeatWrapping;
    bumps.repeat.copy(bronze.repeat);
    columnMat.normalMap = bumps;
  }
  const panes = canvasTex(LOW ? 256 : 512, LOW ? 256 : 512, drawPanes);
  panes.wrapS = THREE.RepeatWrapping;
  panes.repeat.set(16, 1);
  const cast = canvasTex(LOW ? 256 : 512, LOW ? 128 : 192, drawFascia);
  cast.wrapS = THREE.RepeatWrapping;
  cast.repeat.set(20, 1);
  // The cast fronts, the piers' faces and the coffers are painted only above the lowest graphics
  // level; there they are plain bronze and oak.
  const fasciaMat = std(LOW ? '#5A4020' : '#C8B090', { rough: 0.5, metal: 0.25, flat: false, side: THREE.DoubleSide });
  if (!LOW) {
    fasciaMat.map = cast;
    fasciaMat.emissive = new THREE.Color('#FFC070');
    fasciaMat.emissiveMap = cast;
    fasciaMat.emissiveIntensity = 0.14;
  }
  const castBumps = relief(cast.image, { strength: 4, wrap: true });
  if (castBumps) {
    castBumps.wrapS = THREE.RepeatWrapping;
    castBumps.repeat.copy(cast.repeat);
    fasciaMat.normalMap = castBumps;
  }
  const pier = canvasTex(64, 512, drawPier);
  pier.wrapT = THREE.RepeatWrapping;
  pier.repeat.set(1, 8);
  const pilasterMat = std(LOW ? '#8A6A38' : '#F0D810', { rough: 0.55, metal: 0.65, flat: false });
  if (!LOW) {
    pilasterMat.map = pier;
    // Gilt: it gives back the lanterns' warmth, so the piers read gold against the dark bays.
    pilasterMat.emissive = new THREE.Color('#FFF090');
    pilasterMat.emissiveMap = pier;
    pilasterMat.emissiveIntensity = 0.1;
  }
  const pierBumps = relief(pier.image, { strength: 4, wrap: true });
  if (pierBumps) {
    pierBumps.wrapT = THREE.RepeatWrapping;
    pierBumps.repeat.copy(pier.repeat);
    pilasterMat.normalMap = pierBumps;
    pilasterMat.normalScale.set(0.3, 0.3);
  }
  const soffit = std(LOW ? '#4A3220' : '#FFFFFF', { rough: 0.45, metal: 0.3, flat: false, side: THREE.DoubleSide });
  if (!LOW) {
    soffit.map = canvasTex(1024, 1024, drawSoffit);
    soffit.map.anisotropy = 8;
    // A little warmth from the lanterns below, but in shadow, as the target's.
    soffit.emissive = new THREE.Color('#FFC890');
    soffit.emissiveMap = soffit.map;
    soffit.emissiveIntensity = 0.1;
  }
  // The painted racks, sampled sharp; none at the lowest graphics level, and at the default level
  // painted at half the size (a quarter of the memory).
  const paintedRack = (draw) => {
    const material = std('#FFFFFF', { rough: 0.9, flat: false, side: THREE.DoubleSide });
    material.map = GRAPHICS === 'medium' ? canvasTex(2048, 512, draw) : canvasTex(4096, 1024, draw);
    material.map.wrapS = THREE.RepeatWrapping;
    material.map.anisotropy = 16;
    material.alphaTest = 0.5;
    // A little warm light of its own, as the pier lanterns give it, so the paint reads under the
    // galleries.
    material.emissive = new THREE.Color('#FFC890');
    material.emissiveMap = material.map;
    material.emissiveIntensity = 0.6;
    return material;
  };
  Object.assign(mats, {
    gilt,
    soffit,
    bay: LOW ? null : paintedRack(drawBay),
    fascia: fasciaMat,
    collar: std('#FFFFFF', { rough: 0.4, metal: 0.5, flat: false }),
    pier: std('#FFFFFF', { rough: 0.5, metal: 0.45, flat: false }),
    burst: std(LOW ? '#3A2612' : '#FFFFFF', { rough: 0.5, metal: 0.4, flat: false }),
    column: columnMat,
    pilaster: pilasterMat,
    // The brackets and the portholes' rims: gilt as the piers are, mottled, with no blue in it.
    cast: std(LOW ? '#9A7438' : '#F0D810', { rough: 0.55, metal: 0.65, flat: false }),
    vine: std('#6A4A20', { rough: 0.45, metal: 0.6, flat: false, side: THREE.DoubleSide }),
    roundel: new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, drawRoundelFace), toneMapped: false }),
    lantern: basic('#FFDCA0'),
    domeWood: std('#7A5A2C', { rough: 0.5, metal: 0.5, flat: false, side: THREE.BackSide }),
    domeGlass: new THREE.MeshBasicMaterial({ map: panes, side: THREE.BackSide, toneMapped: false }),
    lanternGlass: new THREE.MeshBasicMaterial({ color: '#FFE8B8', side: THREE.DoubleSide, toneMapped: false }),
    velvet: std(LOW ? '#7A1A1E' : '#FFFFFF', { rough: 0.8, flat: false }),
    button: std('#3A0A0C', { rough: 0.6, flat: false }),
    cushion: std('#8A843A', { rough: 0.5, metal: 0.25 }),
    throw: std(LOW ? '#8A7A3A' : '#FFFFFF', { rough: 0.9, side: THREE.DoubleSide }),
    trunk: std(LOW ? '#8A5A30' : '#FFFFFF', { rough: 0.45, flat: false }),
    strap: std('#2A1A0E', { rough: 0.7 }),
    oak: std('#4A2A16', { rough: 0.6, flat: false }),
    form: std('#D8C8A8', { rough: 0.8 }),
    teal: std(LOW ? '#1E2A44' : '#FFFFFF', { rough: 0.7, flat: false }),
    vest: std(LOW ? '#8A6A30' : '#FFFFFF', { rough: 0.6, metal: 0.2, flat: false }),
    claret: std('#6A1420', { rough: 0.75, flat: false }),
    trousers: std('#1C2030', { rough: 0.8 }),
  });
  // The first gallery's painted row, a stand-in that goes once its coats are read (clothe).
  if (!LOW) mats.bayFirst = mats.bay.clone();
  if (!LOW) {
    const aged = canvasTex(512, 512, drawAged);
    aged.wrapS = aged.wrapT = THREE.RepeatWrapping;
    aged.repeat.set(0.6, 0.6);
    mats.pier.map = aged;
    const bumpy = relief(aged.image, { strength: 3.5, wrap: true });
    if (bumpy) {
      bumpy.wrapS = bumpy.wrapT = THREE.RepeatWrapping;
      bumpy.repeat.copy(aged.repeat);
      mats.pier.normalMap = bumpy;
    }
    mats.pier.emissive = new THREE.Color('#FFE09A');
    mats.pier.emissiveMap = aged;
    mats.pier.emissiveIntensity = 0.3;
    mats.burst.map = canvasTex(128, 128, drawBurst);
    mats.burst.emissive = new THREE.Color('#FFCE88');
    mats.burst.emissiveMap = mats.burst.map;
    mats.burst.emissiveIntensity = 0.15;
  }
  if (!LOW) {
    mats.collar.map = canvasTex(256, 256, drawAged);
    mats.collar.map.wrapS = mats.collar.map.wrapT = THREE.RepeatWrapping;
    mats.collar.map.repeat.set(5, 0.4);
    mats.collar.emissive = new THREE.Color('#FFD08A');
    mats.collar.emissiveMap = mats.collar.map;
    mats.collar.emissiveIntensity = 0.3;
  } else mats.collar.color.set('#A07A40');
  drum(room, wood, [0, LINTEL, ...STOREYS.map((y) => y - LEVEL), TOP - LEVEL]);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2), boards('#4A2E1A'));
  ground.position.set(CX, LEVEL + 0.003, CZ);
  room.add(ground);
  const carpet = std('#FFFFFF', { rough: 0.95, flat: false });
  carpet.map = canvasTex(LOW ? 1024 : 2048, LOW ? 1024 : 2048, drawCarpet);
  carpet.map.anisotropy = 8;
  const rug = new THREE.Mesh(new THREE.RingGeometry(WARDROBE.column + 0.12, RUG, 72).rotateX(-Math.PI / 2), carpet);
  rug.position.set(CX, LEVEL + 0.008, CZ);
  room.add(rug);
  STOREYS.forEach((y, k) => gallery(room, pile, mats, floor, y, k > 0));
  stair(room, pile, mats, iron);
  pilasters(room, pile, mats);
  dome(room, pile, mats);

  // Clothes: under the first gallery all round but for the door and the dressing corner; on each
  // gallery a rail at hand height with hats over it; between the pilasters.
  const cloth = bundle();
  // One rail all the way round from door to door, behind the dressing corner too.
  // Stopping half a metre clear of each side of the dressing screen, which stands 0.7 m either side
  // of its middle.
  const SCREEN = MIRROR - 0.42;
  const groundArcs = bays([[DOOR + 0.42, SCREEN - 1.2 / RAIL], [SCREEN + 1.2 / RAIL, DOOR + TAU - 0.42]], 0.045);
  for (const [a0, a1] of groundArcs) {
    if (LOW) rack(cloth, pile, mats, a0, a1, GROUND_RAIL, 1.62, a0 * 100, 0.22, true, 0.08, 0.4);
    // (Above LOW the rail's coats are the front row's, each its own, against the dark wall.)
    else rack(cloth, pile, mats, a0, a1, GROUND_RAIL, 1.5, a0 * 100, 99, true, 0.6, 0.42);
    shoes(cloth, pile, mats, a0, a1, Math.round(a0 * 10), pairs);
    // Just over the rail a row of round lit portholes in heavy bronze rims set in hexagons, about
    // 1.2 m apart.
    const step = 1.2 / R;
    for (let a = a0 + ((a1 - a0) % step) / 2 + step / 2; a < a1; a += step) {
      pile.put(mats.burst, HEX, at(a, R - 0.03, LEVEL + 2.95), [0, a + Math.PI, 0], [0.25, 0.25, 0.04]);
      pile.put(mats.collar, new THREE.TorusGeometry(0.145, 0.022, 5, 18), at(a, R - 0.06, LEVEL + 2.95), [0, a + Math.PI, 0]);
      pile.put(mats.roundel, DISC, at(a, R - 0.055, LEVEL + 2.95), [0, a + Math.PI, 0], [0.13, 0.13, 1]);
      // Its light falling down the shoulders of the clothes under it.
      mats.pools.put(at(a, R - 0.47, LEVEL + 1.5), [-Math.sin(a), 0, -Math.cos(a)], 1.5, 1.6, 'fall', 0.3);
    }
  }

  const scarf = SCARF_STAND.a + TAU;
  STOREYS.forEach((y, k) => {
    const arcs = k ? [[LADDER + 0.12, LADDER + TAU - 0.12]] : [[scarf + 0.24 - TAU, LADDER - 0.12], [LADDER + 0.12, scarf - 0.24]];
    for (const [a0, a1] of bays(arcs, 0.05, [...PILASTERS, ...MIDPIERS])) {
      // Full length and facing the room, side by side, so each reads as a garment from the floor,
      // in the warmth of the lanterns along the bay.
      // The rail high in the bay, just under the gallery over it, so from the floor the coats fill
      // the bay over the railing, as the target's do.
      const hang = y + (k ? HIGH_RAIL : BAY_RAIL);
      if (LOW) rack(cloth, pile, mats, a0, a1, hang, 1.6, 900 + a0 + k * 300, 0.26, true, 0.08, 0.47);
      else {
        // Painted clothes facing the room on a card behind the rail.
        pile.put(k ? mats.bay : mats.bayFirst, card(a0, a1, hang, RAIL + 0.03, hash(a0 * 7 + k) * SPAN, k ? HIGH_CLOTH : 1), [CX, 0, CZ]);
        rack(cloth, pile, mats, a0, a1, hang, 1.3, 900 + a0 + k * 300, 99, true, 0.08, 0.45);
      }
      // The lanterns' light on the coats' shoulders, soft, the wall behind them left dark.
      for (let a = a0 + 0.5 / R; a < a1 - 0.3 / R; a += 1.0 / R) mats.pools.put(at(a, R - 0.52, hang - 0.45), [-Math.sin(a), 0, -Math.cos(a)], 1.4, 1.4, 'fall', 0.02);
    }
  });
  const hook = new THREE.TorusGeometry(0.06, 0.012, 4, 10, Math.PI);
  pile.put(mats.brass, hook, at(scarf, R - 0.08, UP + 1.55), [0, scarf + Math.PI / 2, Math.PI]);

  // The parlour across from the doors.
  if (!LOW) {
    // Buttoned velvet and a figured throw, but at the lowest graphics level plain cloth.
    const tufts = canvasTex(256, 128, drawTufted);
    tufts.wrapS = THREE.RepeatWrapping;
    tufts.wrapT = THREE.RepeatWrapping;
    tufts.repeat.set(4, 2);
    mats.velvet.map = tufts;
    // The frock coat's dark navy brocade and its waistcoat's gold.
    // Navy brocade with its figures in gold, large enough to read from the landing.
    const navy = canvasTex(64, 64, drawBrocade('#1A2442', '#B08A40'));
    navy.wrapS = THREE.RepeatWrapping;
    navy.wrapT = THREE.RepeatWrapping;
    navy.repeat.set(10, 8);
    mats.teal.map = navy;
    mats.trunk.map = canvasTex(256, 256, drawLeather);
    mats.vest.map = canvasTex(64, 64, drawBrocade('#D0BC90', '#E0D0A8'));
    mats.throw.map = canvasTex(256, 256, drawThrowCloth);
  }
  // The hand-built chaise, trunks and mannequins: above the lowest graphics level each set is its
  // own group, a stand-in that goes once the modelled piece is read (furnish()); at it, they are the
  // room's own and nothing is read.
  const standIn = (name) => {
    if (LOW) return { pile, group: null };
    const group = new THREE.Group();
    group.name = 'wardrobe-standin-' + name;
    room.add(group);
    return { pile: heap(group), group };
  };
  const stands = { chaise: standIn('chaise'), trunks: standIn('trunks'), forms: standIn('forms') };
  chaise(stands.chaise.pile, mats);
  trunks(stands.trunks.pile, mats);
  trunks(stands.trunks.pile, mats, PARLOUR.cases);
  mannequin(stands.forms.pile, mats, PARLOUR.forms[0], mats.teal, 1.05, gilt, FORM_TURNS[0], mats.vest);
  mannequin(stands.forms.pile, mats, PARLOUR.forms[1], mats.claret, 1.15, gilt, FORM_TURNS[1]);
  const hats = new THREE.Group();
  room.add(hats);
  {
    const wood = heap(hats);
    const felt = bundle();
    hatstand(felt, wood, mats);
    wood.done();
    felt.done(hats, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide }));
  }
  const clothes = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide });
  // Painted cloth on every garment, but at the lowest graphics level plain colour.
  if (!LOW) clothes.map = canvasTex(256, 256, drawClothes);
  const hung = cloth.done(room, clothes);

  // The rolling ladder from the first gallery up through the second's floor.
  for (const k of [-0.25, 0.25]) pile.put(mats.drum, new THREE.BoxGeometry(0.05, 3.6, 0.05), at(LADDER + k / (R - 0.75), R - 0.75, UP + 1.8), [0, LADDER, 0]);
  for (let i = 0; i < 10; i += 1) pile.put(mats.brass, new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5).rotateZ(Math.PI / 2), at(LADDER, R - 0.75, UP + 0.2 + i * 0.35), [0, LADDER, 0]);

  // Worn and filled: the wood, the metals and the clothes a little grimed, the brass and bronze
  // polished to mirror the room's lamps, at the room's own fill; at the lowest graphics level none of it.
  const worn = (material, how = {}) => wear(material, { ship: SHIP, room: 'room', ahead: 0, tint: '#FFE8D0', dirt: '#20140A', scale: 2, grime: 0.35, chips: 0, relief: 0.2, contrast: 1.2, mirror: 0.1, low: 0.4, under: 1.0, ...how });
  if (!LOW) worn(wood, { fill: 1.9 });
  for (const material of [...(LOW ? [wood] : []), floor, mats.drum, mats.soffit, iron, mats.iron, mats.oak, mats.trunk, mats.strap, mats.form, mats.cushion, mats.throw, mats.domeWood, ground.material]) worn(material);
  for (const material of [mats.brass, gilt]) worn(material, { grime: 0.2, mirror: 0.75, relief: 0.1, low: 0 });
  worn(mats.bronze, { grime: 0.15, mirror: 0.12, relief: 0.25, low: 0, tint: '#FFDCA0' });
  worn(mats.pier, { grime: 0.25, mirror: 0.25, relief: 0.2, low: 0 });
  worn(mats.burst, { grime: 0.2, mirror: 0.1, relief: 0, low: 0 });
  worn(mats.collar, { grime: 0.3, mirror: 0.3, relief: 0.1, low: 0 });
  worn(mats.pilaster, { grime: 0.05, mirror: 0, relief: 0.1, low: 0, fill: 0 });
  if (!LOW) {
    mats.cast.map = canvasTex(128, 128, drawCast);
    mats.cast.map.wrapS = mats.cast.map.wrapT = THREE.RepeatWrapping;
    // In the galleries' shade, with no fill, the brackets went black: a little warm light of their
    // own, the gilt's colour, keeps them gold.
    mats.cast.emissive = new THREE.Color('#FFE8C8');
    mats.cast.emissiveMap = mats.cast.map;
    mats.cast.emissiveIntensity = 0.3;
  }
  worn(mats.cast, { grime: 0.05, mirror: 0, relief: 0.1, low: 0, fill: 0.35 });
  worn(columnMat, { grime: 0.35, mirror: 0.6, relief: 0, low: 0 });
  worn(mats.vine, { grime: 0.5, mirror: 0.5, relief: 0.2, low: 0 });
  worn(fasciaMat, { grime: 0.2, mirror: 0.1, relief: 0, low: 0, tint: '#FFDCB0' });
  worn(carpet, { grime: 0.25, relief: 0.3, low: 0 });
  for (const material of [mats.velvet, mats.teal, mats.claret]) worn(material, { grime: 0.2, relief: 0.35, mirror: 0.05, low: 0 });
  worn(clothes, { grime: 0.25, relief: 0.3, low: 0.3 });
  pile.done();
  if (!LOW) for (const stand of Object.values(stands)) stand.pile.done();

  const mirrorGlass = cheval(room, mats, gilt);
  const form = dressing(room, mats);
  const rail = valet(room, mats);
  const fig = figure(room);
  dress(fig, null);
  const leaves = doors(room, mats, doorWood());

  const lamps = [
    ['#FFD09A', 7.0, 26, [CX, LEVEL + 6.8, CZ]],
    ['#FFD0A0', 2.2, 10, at(MIRROR, R - 2.5, LEVEL + 2.6)],
    ['#FFD4A8', 1.8, 10, at(MIRROR - Math.PI + 0.3, R - 1.3, UP + 2.4)],
  ];
  const lit = lamps.map(([color, intensity, reach, where]) => {
    const lamp = new THREE.PointLight(color, intensity, reach, 1);
    lamp.position.set(...where);
    room.add(lamp);
    return lamp;
  });
  // The room's shade in its creases and corners, baked from its own surfaces, but for the doors'
  // leaves, the mirror, the outfits on their rail and the figure, which move.
  const painted = mats.pools.done(room);
  // The clothes, packed close, would shade each other to black; they are left out of the bake.
  const cards = room.children.filter((mesh) => mesh.material && (mesh.material === mats.bay || mesh.material === mats.bayFirst));
  // The ground rail's real front row, but for at the lowest graphics level, where the rail holds
  // its plain garments instead.
  const front = LOW ? [] : frontRow(room, groundArcs, GROUND_RAIL);
  const footwear = pairs ? shod(room, pairs) : [];
  occlude(room, { skip: [...footwear, ...leaves.map(({ hinge }) => hinge), mirrorGlass, ...rail, fig.body, form, hats, ...painted, hung, ...cards, ...front], cell: 0.1 });
  cheaperLamps(room);
  const galleryArcs = bays([[scarf + 0.24 - TAU, LADDER - 0.12], [LADDER + 0.12, scarf - 0.24]], 0.05, [...PILASTERS, ...MIDPIERS]);
  if (!LOW) furnish(scene, room, stands, mats, { front, groundArcs, galleryArcs, outfits: rail, fig, form, hats });
  if (!LOW) pictures(scene, room, pilasterMat, (material) => worn(material, { grime: 0.25, relief: 0.3, low: 0 }));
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
