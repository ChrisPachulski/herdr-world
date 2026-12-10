// The wardrobe, as the tenth Doctor dressed in it: a tall round room of dark wood, galleried storey
// over storey round an ornate bronze column set with lit roundels, up into a dome of glowing glass
// panes under a brass-and-glass lantern. An iron spiral stair climbs the column to the first gallery,
// which is walked; the two over it are seen. Clothes of every era hang on every wall, rail over rail,
// hats on the shelves above them and shoes on the racks beneath, between bronze pilasters that carry
// a lantern at every storey. A cheval mirror stands by the dress form, and it is a real mirror: the
// owner is in it, in whatever they have tried on from the rail of five outfits beside it. Across the
// room a chaise, trunks, two dressed mannequins and a hat stand stand on a round Persian carpet.
// Double doors open on their own as the owner comes to them. A chandelier hangs round the column.
// Its surfaces are worn and shaded with the ship kit's wear (storyboard/shipkit.js).
import { THREE, std, basic, canvasTex, glow } from '../../../../storyboard/rig.js';
import { wear, relief, cheaperLamps, occlude, palette } from '../../../../storyboard/shipkit.js';
import { pools, LOW } from './glowing.js';
import { TAU, heap, tube as bend } from '../kit.js';
import { LEVEL, WARDROBE, VALET, DRESSING, SCARF_STAND, PARLOUR, PLAN, ARCH, tollAt } from '../plan.js';
import { outline, standing } from './corridors.js';

const [CX, CZ] = WARDROBE.at;
const R = WARDROBE.r;
const UP = WARDROBE.gallery;                        // the gallery's floor
const STOREYS = [UP, UP + 2.9, UP + 5.8];
const UPPER_IN = 4.7;                               // how far in the galleries over the first reach, from the middle           // the galleries' floors: the first walked, the two over it seen
const TOP = LEVEL + 12.0;                           // the walls' top, where the dome springs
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
const SPOT = new THREE.CircleGeometry(1, 10);                        // a small roundel, or its gilt back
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
const PILASTERS = Array.from({ length: 8 }, (_, k) => DOOR + Math.PI / 8 + (k * Math.PI) / 4);
// Where the ladder stands on the first gallery, up through the second's floor.
const LADDER = MIRROR - Math.PI + 0.5;
// Arcs [a0, a1] round the wall with the pilasters' bays cut out of them, each `gap` either side.
function bays(arcs, gap = 0.075) {
  const out = [];
  for (const [a0, a1] of arcs) {
    const cuts = [];
    for (const p of PILASTERS) for (let k = -2; k <= 2; k += 1) { const c = p + k * TAU; if (c > a0 && c < a1) cuts.push(c); }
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
    pen.fillStyle = '#4E321C';
    pen.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i += 1) {
      const x = i * 64;
      pen.fillStyle = i % 2 ? '#5E3E22' : '#58381E';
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
    // Raised and fielded panels, each in a moulded frame, a brass stud at each corner.
    for (let i = 0; i < 4; i += 1) {
      for (const [y0, y1] of [[10, 110], [146, 246]]) {
        const x0 = i * 64 + 9;
        pen.strokeStyle = 'rgba(214,170,110,0.55)';
        pen.lineWidth = 2;
        pen.strokeRect(x0, y0, 46, y1 - y0);
        pen.strokeStyle = 'rgba(16,8,2,0.8)';
        pen.strokeRect(x0 + 3, y0 + 3, 40, y1 - y0 - 6);
        pen.strokeStyle = 'rgba(214,170,110,0.3)';
        pen.lineWidth = 1;
        pen.strokeRect(x0 + 8, y0 + 8, 30, y1 - y0 - 16);
        pen.fillStyle = '#C8A060';
        for (const [x, y] of [[x0, y0], [x0 + 46, y0], [x0, y1], [x0 + 46, y1]]) {
          pen.beginPath();
          pen.arc(x, y, 2, 0, TAU);
          pen.fill();
        }
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  const wall = std('#D8D0C8', { rough: 0.7, flat: false });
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
      const tone = flat.attributes.tone;
      shade.set(paint);
      for (let i = 0; i < p.count; i += 1) {
        position.push(p.getX(i), p.getY(i), p.getZ(i));
        const k = tone ? tone.getX(i) : 1;
        color.push(shade.r * k, shade.g * k, shade.b * k);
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
  suit: ['#2A3450', '#34405A', '#5A3A24', '#6E5034', '#4A4A2C', '#5A5A34', '#6A6458', '#3A3430', '#8A6A44'],
  coat: ['#C8BC98', '#5A5A30', '#6A6A3A', '#8A4A2A', '#9A5A30', '#2A3450', '#5A3A24', '#6E5034', '#7A6A4A', '#D8CCB0', '#6A2A28'],
  frock: ['#D8CCB0', '#C8B48A', '#8A4A2A', '#5A5A34', '#34405A', '#6A2A28', '#9A7A50', '#7A5A6A', '#4A5A4A'],
  shirt: ['#E4DCC8', '#C8C0A8', '#D0B8A0', '#B8B49A', '#E8E0CC'],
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
    [-s * 0.86, -0.13, -t], [s * 0.86, -0.13, -t], [s * 0.86, -0.13, t], [-s * 0.86, -0.13, t],
    [-s * waist, mid, -t * 0.9], [s * waist, mid, -t * 0.9], [s * waist, mid, t * 0.9], [-s * waist, mid, t * 0.9],
    [-s * flare, hem(1), -t * 1.3], [s * flare, hem(2), -t * 1.3], [s * flare, hem(3), t * 1.3], [-s * flare, hem(4), t * 1.3],
  ];
  // Light falls on the shoulders; the folds darken toward the hem.
  const k0 = 0.6 + 0.9 * hash(seed * 9.1);
  const lit = [1.15, 1.15, 1.15, 1.15, 0.92, 0.92, 0.92, 0.92, 0.66, 0.66, 0.66, 0.66].map((k) => k * k0);
  const faces = [];
  // The back, toward the wall, is never seen and is left out.
  for (const o of [0, 4]) faces.push([o + 1, o + 5, o + 6, o + 2], [o + 2, o + 6, o + 7, o + 3], [o + 3, o + 7, o + 4, o]);
  const position = [];
  const tone = [];
  for (const [a, b, c, d] of faces) for (const i of [a, c, b, a, d, c]) {
    position.push(...v[i]);
    tone.push(lit[i]);
  }
  // Sleeves: a darker panel down each side of the front, from the shoulder seam past the waist.
  if (sleeves) {
    for (const side of [-1, 1]) {
      const z = t * 1.0;
      const x0 = side * s * 0.6;
      const x1 = side * s * 0.9;
      const y1 = -0.14;
      const y0 = -0.14 - long * 0.6;
      const quad = [[x0, y1], [x1, y1 - 0.03], [x1 * 0.98, y0], [x0 * 1.05, y0 + 0.03]];
      for (const i of side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) {
        position.push(quad[i][0], quad[i][1], z + 0.004);
        tone.push(i < 2 ? 0.95 * k0 : 0.55 * k0);
      }
    }
  }
  // Coats and suits open at the neck in a dark V between the lapels, with the line of their
  // buttons running down from it.
  if (sleeves) {
    const z = t * 1.0 + 0.006;
    for (const [x, y, k] of [[-s * 0.4, -0.13, 0.35], [s * 0.4, -0.13, 0.35], [0, -0.13 - long * 0.3, 0.35]]) {
      position.push(x, y, z);
      tone.push(k * k0);
    }
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const quad = [[-0.006, -0.13 - long * 0.3], [0.006, -0.13 - long * 0.3], [0.006, mid - long * 0.25], [-0.006, mid - long * 0.25]];
      position.push(quad[i][0], quad[i][1], z);
      tone.push(1.5 * k0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1));
  return geometry;
}

// The hanger every garment hangs from: a flat triangle under the rail.
const HANGER = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.22, -0.1, 0, 0.22, -0.1, 0, 0, -0.01, 0, -0.22, -0.1, 0, 0, -0.01, 0, 0.22, -0.1, 0], 3));

// A rail of clothes round the wall from angle a0 to a1, `y` the rail's height, `drop` the most
// room below it. Returns how many garments it holds.
function rack(cloth, pile, mats, a0, a1, y, drop, seed, spacing = 0.06, gowns = false) {
  const rail = new THREE.TorusGeometry(RAIL, 0.018, 3, Math.max(4, Math.round((a1 - a0) * 12)), a1 - a0).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + a1);
  pile.put(mats.brass, rail, [CX, y, CZ]);
  for (let a = a0 + 0.15; a < a1; a += 2.4 / RAIL) {
    const bracket = new THREE.BoxGeometry(0.03, 0.03, R - RAIL);
    pile.put(mats.brass, bracket, at(a, (R + RAIL) / 2, y), [0, a, 0]);
  }
  let n = 0;
  for (let a = a0 + 0.04; a < a1 - 0.03; a += (spacing * (0.8 + 0.5 * hash(seed + n))) / RAIL) {
    const k = seed + n;
    const kind = (gowns ? ['coat', 'frock', 'coat', 'frock', 'suit', 'coat'] : ['suit', 'coat', 'frock', 'shirt', 'suit', 'coat'])[Math.floor(hash(k * 3.1) * 6)];
    const palette = CLOTH[kind];
    const paint = palette[Math.floor(hash(k * 7.7) * palette.length)];
    const long = Math.min(drop, (gowns ? { suit: 0.95, coat: 1.45, frock: 1.55, shirt: 0.72 } : { suit: 0.85, coat: 1.15, frock: 1.2, shirt: 0.72 })[kind] * (0.9 + 0.2 * hash(k * 1.3)));
    const flare = { suit: 1.0, coat: 1.1, frock: 1.45, shirt: 0.95 }[kind];
    // Packed coat to coat, each turned a little over half toward the room, so the rail shows a run
    // of fronts, shoulders and sleeves rather than their edges.
    const twist = (hash(k * 4.1) - 0.5) * 0.4;
    const wide = 0.46 + 0.1 * hash(k * 2.9);
    const hang = place(a, RAIL + 0.03 * (hash(k * 2.1) - 0.5), y, a + Math.PI - (gowns ? 0.7 : 0.95) + twist).multiply(new THREE.Matrix4().makeRotationX((hash(k * 6.7) - 0.5) * 0.08));
    const waist = { suit: 0.74, coat: 0.76, frock: 0.56, shirt: 0.86 }[kind];
    cloth.add(garment(wide, 0.07 + 0.06 * hash(k * 5.3), long, flare, kind !== 'frock', k, waist), hang, paint);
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
  for (let a = a0 + 0.06; a < a1 - 0.05; a += 0.44 / SHELF) {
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
const BOXES = ['#C8A878', '#7A3A30', '#3A4A5A', '#E0D8C8', '#5A6A3A', '#A0703A', '#D8B888', '#4A2A3A'];
function hatboxes(cloth, a0, a1, y, seed) {
  let n = 0;
  for (let a = a0 + 0.08; a < a1 - 0.06; a += 0.4 / SHELF) {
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
// The parlour
///////////////

// A point `u` along the wall, `v` out toward it and `y` up, of a piece standing at angle `a`, `r`
// out from the middle, square to the wall.
const square = (a, r) => (u, y, v) => [CX + r * Math.sin(a) + u * Math.cos(a) + v * Math.sin(a), LEVEL + y, CZ + r * Math.cos(a) - u * Math.sin(a) + v * Math.cos(a)];

// A chaise longue in buttoned red velvet on gilt legs, its back to the wall, its raised end rolled.
function chaise(pile, mats) {
  const { a, r, half } = PARLOUR.chaise;
  const p = square(a, r);
  const [hu, hv] = half;
  for (const u of [-hu + 0.08, hu - 0.08]) for (const v of [-hv + 0.08, hv - 0.08]) pile.put(mats.gilt, new THREE.CylinderGeometry(0.03, 0.02, 0.22, 6), p(u, 0.11, v));
  pile.put(mats.gilt, CUBE, p(0, 0.25, 0), [0, a, 0], [hu * 2, 0.08, hv * 2]);
  pile.put(mats.velvet, CUBE, p(0, 0.36, -0.02), [0, a, 0], [hu * 2 - 0.06, 0.16, hv * 2 - 0.08]);
  pile.put(mats.velvet, CUBE, p(-hu * 0.25, 0.62, hv - 0.08), [-0.18, a, 0], [hu * 1.5, 0.42, 0.12]);
  pile.put(mats.velvet, new THREE.CylinderGeometry(0.14, 0.14, hv * 2 - 0.04, 12).rotateX(Math.PI / 2), p(hu - 0.12, 0.6, -0.02), [0, a, 0]);
  pile.put(mats.velvet, CUBE, p(hu - 0.1, 0.48, -0.02), [0, a, 0], [0.16, 0.26, hv * 2 - 0.06]);
  pile.put(mats.gilt, new THREE.TorusGeometry(0.14, 0.015, 3, 12, Math.PI), p(hu - 0.12, 0.6, hv - 0.02), [0, a, 0]);
  pile.put(mats.cushion, CUBE, p(hu - 0.38, 0.52, 0.05), [0.2, a + 0.3, 0.1], [0.34, 0.24, 0.1]);
  // Buttons sunk in the velvet, in diamonds over the back and the seat.
  for (let i = 0; i < 7; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const u = -hu * 0.25 - hu * 0.7 + (i + 0.5 * j) * (hu * 1.4) / 7;
      pile.put(mats.button, BUTTON, p(u, 0.52 + j * 0.16, hv - 0.15 + j * 0.03), [0, 0, 0], [0.018, 0.018, 0.018]);
      pile.put(mats.button, BUTTON, p(u + 0.1, 0.445, -hv * 0.5 + j * hv * 0.6), [0, 0, 0], [0.016, 0.012, 0.016]);
    }
  }
  pile.put(mats.throw, CUBE, p(-hu * 0.55, 0.45, -0.05), [0, a + 0.05, 0], [0.5, 0.02, hv * 2 - 0.04]);
  pile.put(mats.throw, CUBE, p(-hu * 0.55, 0.28, -hv - 0.01), [0, a + 0.05, 0], [0.5, 0.36, 0.02]);
}

// Two steamer trunks one on another, in brown leather with brass corners and leather straps.
function trunks(pile, mats) {
  const { a, r, half } = PARLOUR.trunks;
  const p = square(a, r);
  for (const [lift, w, d, h, twist] of [[0, half[0] * 2, half[1] * 2, 0.42, 0], [0.42, half[0] * 1.6, half[1] * 1.7, 0.32, 0.12], [0.74, half[0] * 1.1, half[1] * 1.3, 0.22, -0.1]]) {
    pile.put(mats.trunk, CUBE, p(0, lift + h / 2, 0), [0, a + twist, 0], [w, h, d]);
    for (const u of [-w / 2 + 0.03, w / 2 - 0.03]) for (const v of [-d / 2 + 0.03, d / 2 - 0.03]) pile.put(mats.brass, CUBE, p(u * Math.cos(twist) + v * Math.sin(twist), lift + h - 0.03, v * Math.cos(twist) - u * Math.sin(twist)), [0, a + twist, 0], [0.07, 0.07, 0.07]);
    for (const u of [-w / 4, w / 4]) pile.put(mats.strap, CUBE, p(u * Math.cos(twist), lift + h / 2, -u * Math.sin(twist)), [0, a + twist, 0], [0.05, h + 0.01, d + 0.01]);
    pile.put(mats.brass, CUBE, p(0, lift + h - 0.08, -d / 2 - 0.005), [0, a + twist, 0], [0.08, 0.06, 0.02]);
  }
}

// A mannequin on a brass tripod in a costume: `coat` its colour and `flare` how far its skirts
// spread at the hem, `trim` its braid.
function mannequin(pile, mats, { a, r }, coat, flare, trim, turn = 0) {
  const p = square(a, r);
  const face = a + Math.PI + turn;
  // A turned shape whose skirts fall in folds: every point below the waist pushed in and out round
  // it, deepest at the hem.
  const lathe = (profile, material, folds = 0) => {
    const shape = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), folds ? 28 : 12);
    if (folds) {
      const at = shape.attributes.position;
      for (let i = 0; i < at.count; i += 1) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
        const deep = Math.max(0, (0.95 - y) / 0.7);
        const k = 1 + folds * deep * Math.sin(Math.atan2(x, z) * 9);
        at.setXYZ(i, x * k, y, z * k);
      }
      shape.computeVertexNormals();
    }
    pile.put(material, shape, p(0, 0, 0), [0, face, 0]);
  };
  lathe([[0.001, 0.25], [0.3 * flare, 0.25], [0.24 * flare, 0.6], [0.19, 0.95], [0.17, 1.12], [0.21, 1.35], [0.23, 1.5], [0.13, 1.6], [0.05, 1.64], [0.001, 1.65]], coat, flare > 1.2 ? 0.09 : 0.04);
  lathe([[0.001, 1.64], [0.05, 1.66], [0.06, 1.74], [0.001, 1.78]], mats.form);
  // The sleeves, hanging from the shoulders a little forward, and their cuffs.
  const f = (u, y, v) => p(u * Math.cos(turn) + v * Math.sin(turn), y, v * Math.cos(turn) - u * Math.sin(turn));
  for (const side of [-1, 1]) {
    strut(pile, coat, f(side * 0.22, 1.47, 0), f(side * 0.27, 0.92, -0.06), 0.085, 0.09);
    pile.put(trim, new THREE.CylinderGeometry(0.048, 0.048, 0.05, 8), f(side * 0.27, 0.95, -0.06));
  }
  // A standing collar, lapels or a bodice's lacing, and buttons down the front.
  pile.put(trim, new THREE.TorusGeometry(0.11, 0.02, 4, 14).rotateX(Math.PI / 2), p(0, 1.58, 0));
  for (const side of [-1, 1]) pile.put(coat, CUBE, f(side * 0.07, 1.36, -0.2), [0.15, face + side * 0.35, side * 0.25], [0.08, 0.32, 0.02]);
  for (let k = 0; k < 6; k += 1) pile.put(trim, BUTTON, f(0, 1.0 + k * 0.08, -0.205 + k * 0.002 - (k < 2 ? 0.02 : 0)), [0, 0, 0], [0.014, 0.014, 0.014]);
  for (const h of [0.27, 0.97]) pile.put(trim, new THREE.TorusGeometry(h < 0.5 ? 0.3 * flare : 0.19, 0.012, 3, 24).rotateX(Math.PI / 2), p(0, h, 0));
  pile.put(mats.brass, new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), p(0, 0.13, 0));
  for (let k = 0; k < 3; k += 1) pile.put(mats.brass, CUBE, p(0.13 * Math.sin((k * TAU) / 3), 0.015, 0.13 * Math.cos((k * TAU) / 3)), [0, (k * TAU) / 3, 0], [0.025, 0.025, 0.3]);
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
  pen.fillStyle = '#7A5A30';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B08A48';
  for (let x = 6; x < w; x += 12) {
    pen.beginPath();
    pen.arc(x, h * 0.12, h * 0.06, 0, TAU);
    pen.fill();
    pen.beginPath();
    pen.arc(x, h * 0.88, h * 0.06, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = '#C8A058';
  pen.lineWidth = h * 0.06;
  for (let x = 0; x < w; x += h) {
    pen.beginPath();
    pen.arc(x + h * 0.5, h * 0.5, h * 0.22, Math.PI * 0.2, Math.PI * 1.7);
    pen.stroke();
    pen.fillStyle = '#5A3E20';
    pen.beginPath();
    pen.ellipse(x + h * 0.95, h * 0.5, h * 0.12, h * 0.06, 0.5, 0, TAU);
    pen.fill();
  }
}

// Buttoned velvet: diamonds pulled in to a button at each crossing, each pillow catching the
// light along its top.
function drawTufted(pen, w, h) {
  pen.fillStyle = '#6A161A';
  pen.fillRect(0, 0, w, h);
  const n = 4;
  const c = w / n;
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      const [x, y] = [i * c + (j % 2) * c / 2, j * c / 2];
      const pillow = pen.createRadialGradient(x, y - c * 0.12, 0, x, y, c * 0.5);
      pillow.addColorStop(0, '#9A2A2C');
      pillow.addColorStop(1, '#4A0C10');
      pen.fillStyle = pillow;
      pen.beginPath();
      pen.moveTo(x, y - c / 2);
      pen.lineTo(x + c / 2, y);
      pen.lineTo(x, y + c / 2);
      pen.lineTo(x - c / 2, y);
      pen.fill();
    }
  }
  pen.fillStyle = '#C8A060';
  for (let i = 0; i <= n; i += 1) {
    for (let j = 0; j <= n; j += 1) {
      pen.beginPath();
      pen.arc(i * c + ((j + 1) % 2) * c / 2, j * c / 2, c * 0.05, 0, TAU);
      pen.fill();
    }
  }
}

// The throw over the chaise: olive and ochre stripes of small figures, fringed at its ends.
function drawThrowCloth(pen, w, h) {
  pen.fillStyle = '#6A6230';
  pen.fillRect(0, 0, w, h);
  for (let b = 0; b < 8; b += 1) {
    pen.fillStyle = b % 2 ? '#8A7A3A' : '#4A4424';
    pen.fillRect(0, (b * h) / 8, w, h / 16);
    for (let x = 0; x < w; x += w / 12) {
      pen.fillStyle = b % 2 ? '#A8402A' : '#C8B070';
      pen.beginPath();
      pen.arc(x + w / 24, (b * h) / 8 + h / 32, h / 80, 0, TAU);
      pen.fill();
    }
  }
  pen.strokeStyle = '#C8B070';
  for (let x = 0; x < w; x += 3) {
    pen.beginPath();
    pen.moveTo(x, h - 8);
    pen.lineTo(x + 1, h);
    pen.stroke();
  }
}

// The galleries' undersides: a grid of sunk coffers, each with a gilt boss, in dark oak.
function drawSoffit(pen, w, h) {
  pen.fillStyle = '#3A2616';
  pen.fillRect(0, 0, w, h);
  const n = 26;
  const c = w / n;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [x, y] = [i * c, j * c];
      pen.fillStyle = '#A87C48';
      pen.fillRect(x + c * 0.08, y + c * 0.08, c * 0.84, c * 0.84);
      pen.fillStyle = '#20140A';
      pen.fillRect(x + c * 0.16, y + c * 0.16, c * 0.7, c * 0.7);
      pen.fillStyle = '#2E1E10';
      pen.fillRect(x + c * 0.22, y + c * 0.22, c * 0.56, c * 0.56);
      pen.fillStyle = '#B08A48';
      pen.beginPath();
      pen.arc(x + c / 2, y + c / 2, c * 0.08, 0, TAU);
      pen.fill();
    }
  }
}

// One folded garment on a shelf, seen from the room: its folded front and its top.
function fold(w, h, d) {
  const [x, y, z] = [w / 2, h / 2, d / 2];
  const v = [[-x, -y, -z], [-x, y, -z], [x, y, -z], [x, -y, -z], [-x, y, z], [x, y, z]];
  const position = [0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2].flatMap((i) => v[i]);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
}

// Open shelves of folded shirts and jumpers on the wall round the mirror, from a0 to a1.
function folded(cloth, pile, mats, a0, a1, seed) {
  const segs = Math.max(4, Math.round((a1 - a0) * 12));
  const levels = 7;
  for (let i = 0; i <= levels; i += 1) {
    const y = LEVEL + 0.35 + i * 0.42;
    pile.put(mats.drum, new THREE.RingGeometry(R - 0.42, R, segs, 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2), [CX, y, CZ]);
    pile.put(mats.brass, new THREE.TorusGeometry(R - 0.42, 0.012, 3, segs, a1 - a0).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + a1), [CX, y + 0.015, CZ]);
    if (i === levels) break;
    let n = 0;
    for (let a = a0 + 0.2 / R; a < a1 - 0.15 / R; a += 0.34 / R) {
      const k = seed + i * 50 + n;
      const tall = 2 + Math.floor(hash(k * 1.3) * 3);
      for (let s = 0; s < tall; s += 1) {
        const kind = ['shirt', 'suit', 'coat', 'frock'][Math.floor(hash(k * 2.1 + s) * 4)];
        const paint = CLOTH[kind][Math.floor(hash(k * 5.7 + s * 3) * CLOTH[kind].length)];
        const thick = 0.05 + 0.03 * hash(k + s * 7);
        const m = place(a + (hash(k * 3 + s) - 0.5) * 0.01, R - 0.2, y + 0.01 + s * 0.085 + thick / 2, a + (hash(k * 9 + s) - 0.5) * 0.12);
        cloth.add(fold(0.28, thick, 0.3), m, paint);
      }
      n += 1;
    }
  }
  for (const a of [a0, a1]) pile.put(mats.drum, new THREE.BoxGeometry(0.04, levels * 0.42 + 0.05, 0.42), at(a, R - 0.21, LEVEL + 0.35 + (levels * 0.42) / 2), [0, a, 0]);
}

// The galleries' balustrade: a cast lattice of scrolls in brass, the rest cut away.
function drawLattice(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#C89A50';
  pen.lineWidth = 3;
  pen.strokeRect(0, 2, w, h - 4);
  pen.lineWidth = 2.5;
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(w / 2, h * 0.5);
    pen.bezierCurveTo(w / 2 + side * w * 0.1, h * 0.1, w / 2 + side * w * 0.45, h * 0.15, w / 2 + side * w * 0.35, h * 0.4);
    pen.arc(w / 2 + side * w * 0.27, h * 0.4, w * 0.08, 0, TAU * 0.75);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(w / 2, h * 0.5);
    pen.bezierCurveTo(w / 2 + side * w * 0.1, h * 0.9, w / 2 + side * w * 0.45, h * 0.85, w / 2 + side * w * 0.35, h * 0.6);
    pen.arc(w / 2 + side * w * 0.27, h * 0.6, w * 0.08, 0, TAU * 0.75);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(w / 2, 4);
  pen.lineTo(w / 2, h - 4);
  pen.stroke();
  pen.fillStyle = '#D8AA5A';
  pen.beginPath();
  pen.arc(w / 2, h / 2, 5, 0, TAU);
  pen.fill();
}

// A pier's cast bronze face: a sunk panel down its middle holding a chain of beads and leaves,
// between raised edges caught by the light.
function drawPier(pen, w, h) {
  pen.fillStyle = '#6A4A26';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#A88048';
  pen.fillRect(0, 0, w * 0.12, h);
  pen.fillRect(w * 0.88, 0, w * 0.12, h);
  pen.fillStyle = '#3A2614';
  pen.fillRect(w * 0.2, 0, w * 0.6, h);
  for (let y = 0; y < h; y += w * 0.5) {
    pen.fillStyle = '#B08A4C';
    pen.beginPath();
    pen.arc(w / 2, y + w * 0.12, w * 0.1, 0, TAU);
    pen.fill();
    pen.fillStyle = '#8A6634';
    for (const side of [-1, 1]) {
      pen.beginPath();
      pen.ellipse(w / 2 + side * w * 0.14, y + w * 0.32, w * 0.12, w * 0.05, side * 0.7, 0, TAU);
      pen.fill();
    }
  }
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
  // Dark red, tone on tone: every figure only a little lighter or darker than the ground.
  pen.fillStyle = '#3E0E0C';
  pen.fillRect(0, 0, w, h);
  // A soft abrash: the dye lots of the wool, in broad uneven bands.
  for (let k = 0; k < 60; k += 1) {
    pen.fillStyle = `rgba(${k % 2 ? '30,6,6' : '110,34,24'},0.06)`;
    pen.beginPath();
    pen.ellipse(hash(k * 2.7) * w, hash(k * 6.1) * h, w * (0.05 + 0.12 * hash(k * 3.9)), w * 0.03, hash(k) * 3, 0, TAU);
    pen.fill();
  }
  const ring = (r0, r1, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(c, c, r1, 0, TAU);
    pen.arc(c, c, r0, 0, TAU, true);
    pen.fill();
  };
  // The field's curling figures: arabesques sprung in pairs from a ring of palmettes, sixteen
  // times round, at three distances out.
  pen.lineCap = 'round';
  const rows = [];
  for (let r = 0.36; r < 0.85; r += 0.035) rows.push([r, Math.round(r * 150), rows.length % 2 ? '#5A1C16' : '#561A14', '#260806']);
  for (const [r, n, light, dark] of rows) {
    for (let k = 0; k < n; k += 1) {
      const t = (k / n) * TAU;
      const [x, y] = [c + Math.cos(t) * c * r, c + Math.sin(t) * c * r];
      for (const side of [-1, 1]) {
        pen.strokeStyle = k % 2 ? light : dark;
        pen.lineWidth = c * 0.005;
        pen.beginPath();
        pen.moveTo(x, y);
        const u = t + side * (TAU / n) * 0.5;
        pen.bezierCurveTo(x + Math.cos(t) * c * 0.025, y + Math.sin(t) * c * 0.025, c + Math.cos(u) * c * (r + 0.035), c + Math.sin(u) * c * (r + 0.035), c + Math.cos(u) * c * (r + 0.012), c + Math.sin(u) * c * (r + 0.012));
        pen.stroke();
        pen.beginPath();
        pen.arc(c + Math.cos(u) * c * (r + 0.02), c + Math.sin(u) * c * (r + 0.02), c * 0.008, 0, TAU * 0.8);
        pen.stroke();
      }
      pen.fillStyle = k % 2 ? dark : light;
      pen.beginPath();
      pen.ellipse(x, y, c * 0.011, c * 0.006, t, 0, TAU);
      pen.fill();
    }
  }
  // The pile: a fine speckle of lighter and darker wool all over.
  for (let k = 0; k < 60000; k += 1) {
    pen.fillStyle = k % 2 ? 'rgba(90,30,22,0.35)' : 'rgba(26,6,4,0.35)';
    pen.fillRect(hash(k * 1.37) * w, hash(k * 2.71) * h, w / 512, w / 512);
  }
  // The great medallion round the stair's foot: a sixteen-lobed rosette, its lobes outlined a
  // shade darker and filled a shade lighter.
  pen.beginPath();
  for (let k = 0; k <= 160; k += 1) {
    const t = (k / 160) * TAU;
    const r = c * (0.3 + 0.035 * Math.cos(t * 16));
    pen.lineTo(c + Math.cos(t) * r, c + Math.sin(t) * r);
  }
  pen.fillStyle = '#4A1410';
  pen.fill();
  pen.strokeStyle = '#2A0808';
  pen.lineWidth = c * 0.01;
  pen.stroke();
  // Inside it, the same curling figures in rows round the stair's foot.
  for (let r = 0.1; r < 0.29; r += 0.03) {
    const n = Math.round(r * 150);
    for (let k = 0; k < n; k += 1) {
      const t = ((k + (r * 100) % 2 * 0.5) / n) * TAU;
      const [x, y] = [c + Math.cos(t) * c * r, c + Math.sin(t) * c * r];
      pen.strokeStyle = k % 2 ? '#661E18' : '#2A0806';
      pen.lineWidth = c * 0.005;
      pen.beginPath();
      pen.arc(x, y, c * 0.009, t, t + TAU * 0.75);
      pen.stroke();
      pen.fillStyle = k % 2 ? '#2A0806' : '#661E18';
      pen.beginPath();
      pen.ellipse(x + Math.cos(t) * c * 0.012, y + Math.sin(t) * c * 0.012, c * 0.006, c * 0.003, t, 0, TAU);
      pen.fill();
    }
  }
  ring(c * 0.2, c * 0.23, '#3A0E0C');
  for (let k = 0; k < 16; k += 1) {
    const t = (k / 16) * TAU;
    pen.fillStyle = '#521812';
    pen.beginPath();
    pen.ellipse(c + Math.cos(t) * c * 0.26, c + Math.sin(t) * c * 0.26, c * 0.025, c * 0.01, t, 0, TAU);
    pen.fill();
  }
  // The border: a darker band between guard stripes, with a running vine a shade lighter.
  ring(c * 0.88, c * 0.98, '#2E0A0A');
  ring(c * 0.87, c * 0.88, '#5A2418');
  ring(c * 0.98, c * 0.99, '#5A2418');
  pen.strokeStyle = '#4A1610';
  pen.lineWidth = c * 0.008;
  pen.beginPath();
  for (let k = 0; k <= 720; k += 1) {
    const t = (k / 720) * TAU;
    const r = c * (0.93 + 0.025 * Math.sin(t * 48));
    pen.lineTo(c + Math.cos(t) * r, c + Math.sin(t) * r);
  }
  pen.stroke();
  for (let k = 0; k < 48; k += 1) {
    const t = ((k + 0.25) / 48) * TAU;
    pen.fillStyle = '#501a14';
    pen.beginPath();
    pen.ellipse(c + Math.cos(t) * c * 0.93, c + Math.sin(t) * c * 0.93, c * 0.014, c * 0.008, t, 0, TAU);
    pen.fill();
  }
}

// The dome's glass: panes of warm amber, lit from behind, leaded in a grid.
function drawPanes(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, '#FFF0C8');
  light.addColorStop(1, '#E89A40');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      pen.fillStyle = `rgba(255, ${200 + ((i * 7 + j * 3) % 5) * 10}, 140, ${0.15 + ((i + j) % 3) * 0.08})`;
      pen.fillRect((i * w) / 4 + 3, (j * h) / 4 + 3, w / 4 - 6, h / 4 - 6);
    }
  }
  pen.strokeStyle = '#4A2A10';
  pen.lineWidth = 5;
  for (let i = 0; i <= 4; i += 1) {
    pen.beginPath();
    pen.moveTo((i * w) / 4, 0);
    pen.lineTo((i * w) / 4, h);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(0, (i * h) / 4);
    pen.lineTo(w, (i * h) / 4);
    pen.stroke();
  }
}

// The column's bronze: warm gold-brown cast in long ribs that swell, part and twist round each other
// as they climb, dark in their hollows and touched green.
function drawBronze(pen, w, h) {
  pen.fillStyle = '#B8944C';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 6; k += 1) {
    const x0 = (k / 6) * w;
    for (const [shift, dark] of [[0, '#3A2410'], [w / 12, '#4A3018']]) {
      pen.strokeStyle = dark + '88';
      pen.lineWidth = w * 0.008;
      pen.beginPath();
      for (let y = 0; y <= h; y += h / 32) {
        const x = x0 + shift + Math.sin((y / h) * TAU * 1.5 + k * 1.7) * w * 0.05 * (shift ? -1 : 1);
        if (y) pen.lineTo(x, y);
        else pen.moveTo(x, y);
      }
      pen.stroke();
    }
    pen.strokeStyle = 'rgba(232,196,120,0.55)';
    pen.lineWidth = w * 0.012;
    pen.beginPath();
    for (let y = 0; y <= h; y += h / 32) {
      const x = x0 + w / 24 + Math.sin((y / h) * TAU * 1.5 + k * 1.7 + 0.6) * w * 0.03;
      if (y) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.stroke();
  }
  pen.fillStyle = 'rgba(70,120,90,0.22)';
  for (let k = 0; k < 400; k += 1) pen.fillRect((k * 131) % w, (k * 71) % h, 3, 5);
}

// A lit roundel's face, warm white in the middle to amber at its rim.
function drawRoundelFace(pen, w, h) {
  const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  light.addColorStop(0, '#FFF6E0');
  light.addColorStop(0.6, '#FFD890');
  light.addColorStop(1, '#C87A30');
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
  const fascia = new THREE.CylinderGeometry(IN, IN, 0.22, 72, 1, true);
  pile.put(mats.bronze, fascia, [CX, y - 0.11, CZ]);
  const inner = new THREE.CylinderGeometry(IN - 0.01, IN - 0.01, 0.22, 72, 1, true);
  pile.put(mats.fascia, inner.scale(-1, 1, 1), [CX, y - 0.11, CZ]);
  // Brass ribs across the underside from the fascia to the wall, coffering it.
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * TAU;
    pile.put(mats.brass, CUBE, at(a, (IN + R) / 2, y - 0.25), [0, a, 0], [0.05, 0.06, R - IN]);
  }
  pile.put(mats.brass, new THREE.TorusGeometry((IN + R) / 2, 0.025, 3, 72).rotateX(Math.PI / 2), [CX, y - 0.26, CZ]);
  for (const h of [-0.03, -0.19]) pile.put(mats.gilt, new THREE.TorusGeometry(IN + 0.012, 0.014, 3, 72).rotateX(Math.PI / 2), [CX, y + h, CZ]);
  // Small lit roundels set along the fascia.
  for (let k = 0; k < 32; k += 1) {
    const a = (k / 32) * TAU + 0.13;
    pile.put(mats.roundel, SPOT, at(a, IN - 0.018, y - 0.11), [0, a + Math.PI, 0], [0.06, 0.06, 1]);
    pile.put(mats.gilt, SPOT, at(a, IN - 0.012, y - 0.11), [0, a + Math.PI, 0], [0.078, 0.078, 1]);
  }
  // The railing, open where the bridge comes in.
  const top = WARDROBE.a0 + WARDROBE.turn - 0.12;
  const gap = upper ? 0 : (WARDROBE.bridge + 0.1) / (IN + 0.05);
  const from = top + gap;
  const sweep = TAU - 2 * gap;
  for (const [h, r] of [[0.95, 0.03], [0.12, 0.02]]) {
    const ring = new THREE.TorusGeometry(IN + 0.05, r, 3, 48, sweep).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + from + sweep);
    pile.put(mats.brass, ring, [CX, y + h, CZ]);
  }
  // Posts, and between them a cast brass lattice of scrolls, cut out of one band.
  for (let a = from; a < from + sweep - 0.01; a += 0.3) pile.put(mats.iron, new THREE.BoxGeometry(0.03, 0.83, 0.03), at(a, IN + 0.05, y + 0.53), [0, a, 0]);
  if (mats.lattice) pile.put(mats.lattice, new THREE.CylinderGeometry(IN + 0.05, IN + 0.05, 0.8, 72, 1, true, from, sweep), [CX, y + 0.535, CZ]);
  // Lamps let into the gallery's underside, and their light on it.
  for (let k = 0; k < 12; k += 1) {
    const a = ((k + 0.5) / 12) * TAU;
    const spot = at(a, (IN + R) / 2, y - 0.225);
    pile.put(mats.roundel, DISC.clone().rotateX(Math.PI / 2), spot, [0, 0, 0], [0.12, 1, 0.12]);
    mats.pools.put([spot[0], spot[1] - 0.003, spot[2]], [0, -1, 0], 2.4, 2.4, 'round', 0.6);
    // The lanterns' light on the gallery's front, toward the column.
    mats.pools.put(at(a, IN - 0.015, y - 0.1), [-Math.sin(a), 0, -Math.cos(a)], 1.9, 0.9, 'round', 0.45);
  }
}

// The column the stair climbs, from the floor up to the dome's lantern: bronze cast in long
// flowing ribs, bound with collars at every storey, set round with lit roundels in gilt rims at
// each gallery's eye and, low down where the stair leaves it clear, on its open side.
function column(room, pile, mats) {
  const high = TOP + DOME.rise - 0.2;
  pile.put(mats.column, new THREE.CylinderGeometry(WARDROBE.column, WARDROBE.column, high - LEVEL, 24, 1, true), [CX, (high + LEVEL) / 2, CZ]);
  // Two vines of cast brass twined up it, standing off its face.
  for (const phase of [0, Math.PI]) {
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
  const collars = [LEVEL + 0.1, ...STOREYS.map((s) => s + 0.05), ...STOREYS.slice(1).map((s) => s - 1.45), TOP + 1.3, TOP - 0.3];
  for (const y of collars) {
    pile.put(mats.bronze, new THREE.CylinderGeometry(0.52, 0.52, 0.16, 18), [CX, y, CZ]);
    if (y > UP + 1.9 || y < LEVEL + 0.4) for (const dy of [-0.1, 0.1]) pile.put(mats.gilt, new THREE.TorusGeometry(0.5, 0.025, 4, 24).rotateX(Math.PI / 2), [CX, y + dy, CZ]);
  }
  // Great lit roundels in gilt rims at each gallery's eye and under the dome, smaller ones low down
  // where the stair leaves the column clear.
  const spots = [];
  // (At the first gallery, where the stair's walkers pass close by them, they are smaller.)
  for (const s of [...STOREYS, TOP]) for (let k = 0; k < 4; k += 1) spots.push([(k * TAU) / 4 + (s === TOP ? Math.PI / 4 : 0), s + 1.05, s === UP ? 0.14 : 0.2]);
  for (const y of [LEVEL + 1.25, LEVEL + 2.45]) spots.push([DOOR - 0.65, y, 0.15]);
  for (const [a, y, size] of spots) {
    const proud = WARDROBE.column + size * size * 1.2;
    pile.put(mats.roundel, DISC, at(a, proud + 0.004, y), [0, a, 0], [size, size, 1]);
    pile.put(mats.gilt, RIM, at(a, proud, y), [0, a, 0], [size * 1.12, size * 1.12, size * 1.6]);
    glow(room, '#FFD898', size * 4.5, ...at(a, proud + 0.05, y), 0.75);
    mats.pools.put(at(a, WARDROBE.column + 0.03, y), [Math.sin(a), 0, Math.cos(a)], size * 6, size * 6, 'round', 0.4);
  }
}

// The bronze pilasters between the bays, from the floor to the dome, banded at every storey, each
// carrying a lantern on a bracket over the clothes on every storey.
function pilasters(room, pile, mats) {
  for (const p of PILASTERS) {
    pile.put(mats.pilaster, CUBE, at(p, R - 0.11, (LEVEL + TOP) / 2), [0, p, 0], [0.34, TOP - LEVEL, 0.22]);
    for (const y of [LEVEL, ...STOREYS]) {
      pile.put(mats.bronze, CUBE, at(p, R - 0.15, y + 0.06), [0, p, 0], [0.44, 0.12, 0.3]);
      pile.put(mats.gilt, CUBE, at(p, R - 0.15, y - 0.28), [0, p, 0], [0.42, 0.05, 0.3]);
      const lamp = y === LEVEL ? LEVEL + 2.72 : y + 2.42;
      pile.put(mats.brass, CUBE, at(p, R - 0.3, lamp + 0.12), [0, p, 0], [0.025, 0.025, 0.2]);
      pile.put(mats.brass, new THREE.TorusGeometry(0.1, 0.012, 3, 12, Math.PI * 1.4), at(p, R - 0.3, lamp + 0.02), [0, p + Math.PI / 2, -0.3]);
      // The brass figure on the pilaster's face at the storey's foot, carrying a gilt capital.
      pile.put(mats.brass, FIGURE, at(p, R - 0.3, y + 0.3), [0, p, 0]);
      pile.put(mats.gilt, CUBE, at(p, R - 0.28, y + 1.02), [0, p, 0], [0.22, 0.05, 0.16]);
      pile.put(mats.lantern, LANTERN, at(p, R - 0.4, lamp), [0, p, 0]);
      pile.put(mats.brass, new THREE.ConeGeometry(0.08, 0.08, 6), at(p, R - 0.4, lamp + 0.13), [0, p, 0]);
      pile.put(mats.brass, new THREE.CylinderGeometry(0.065, 0.05, 0.03, 6), at(p, R - 0.4, lamp - 0.1), [0, p, 0]);
      glow(room, '#FFC070', 1.0, ...at(p, R - 0.42, lamp), 0.85);
      // The lantern's light on the clothes either side of it and under it, and on the floor below.
      mats.pools.put(at(p, R - 0.8, lamp - 0.55), [-Math.sin(p), 0, -Math.cos(p)], 2.8, 2.4, 'fall', 0.75);
      mats.pools.put(at(p, R - 1.5, y + 0.015), [0, 1, 0], 2.4, 2.4, 'round', 0.3);
    }
  }
  // The cornice round the wall's top, where the dome springs.
  pile.put(mats.bronze, new THREE.CylinderGeometry(R - 0.15, R - 0.02, 0.3, 72, 1, true).scale(-1, 1, 1), [CX, TOP - 0.15, CZ]);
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
  const glazed = reach * 0.88;
  pile.put(mats.domeWood, new THREE.SphereGeometry(big, 72, 4, 0, TAU, glazed, reach - glazed), [CX, centre, CZ]);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(big - 0.01, 48, 6, 0, TAU, eye, glazed - eye), mats.domeGlass);
  glass.position.set(CX, centre, CZ);
  room.add(glass);
  const onDome = (a, t, inset = 0) => [CX + (big - inset) * Math.sin(t) * Math.sin(a), centre + (big - inset) * Math.cos(t), CZ + (big - inset) * Math.sin(t) * Math.cos(a)];
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU;
    const line = Array.from({ length: 10 }, (_, i) => new THREE.Vector3(...onDome(a, eye + ((reach - eye) * i) / 9, 0.06)));
    pile.put(mats.bronze, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 12, 0.06, 4), [0, 0, 0]);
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

// The room's fill, warm from the lamps and the dome above and the carpet below, for the wear
// (storyboard/wear): what the lamps do not reach is dim and brown, not black.
palette(SHIP, { sky: new THREE.Color('#D8A868').multiplyScalar(0.48), ground: new THREE.Color('#8A5A30').multiplyScalar(0.55), ahead: new THREE.Color('#000000') });

export function build({ zones, mats: kit }) {
  const room = zones.wardrobe;
  // The room's own copies of the ship's metals, worn here without wearing them in other rooms.
  const mats = { ...kit, brass: kit.brass.clone(), bronze: kit.bronze.clone(), drum: kit.drum.clone(), iron: kit.iron.clone() };
  mats.drum.color.set('#4A3420');
  mats.bronze.color.set('#8A6A3A');
  mats.pools = pools('#FFE0B0');
  const pile = heap(room);
  const wood = panelling();
  const floor = boards('#5A3A22');
  const iron = std('#4A2E1A', { rough: 0.55, metal: 0.05 });           // the stair's treads and the bridge: worn oak
  const gilt = std('#C8A050', { rough: 0.3, metal: 0.6 });
  const bronze = canvasTex(256, 512, drawBronze);
  bronze.wrapS = THREE.RepeatWrapping;
  bronze.wrapT = THREE.RepeatWrapping;
  bronze.repeat.set(1, (TOP + DOME.rise - LEVEL) / 3);
  const columnMat = std('#FFFFFF', { rough: 0.4, metal: 0.55, flat: false });
  columnMat.map = bronze;
  const bumps = relief(bronze.image, { strength: 3, wrap: true });
  if (bumps) {
    bumps.wrapS = THREE.RepeatWrapping;
    bumps.wrapT = THREE.RepeatWrapping;
    bumps.repeat.copy(bronze.repeat);
    columnMat.normalMap = bumps;
  }
  const panes = canvasTex(256, 256, drawPanes);
  panes.wrapS = THREE.RepeatWrapping;
  panes.repeat.set(16, 2);
  const cast = canvasTex(512, 32, drawFascia);
  cast.wrapS = THREE.RepeatWrapping;
  cast.repeat.set(24, 1);
  // The cast fronts, the piers' faces and the coffers are painted only above the lowest graphics
  // level; there they are plain bronze and oak.
  const fasciaMat = std(LOW ? '#8A6434' : '#FFFFFF', { rough: 0.4, metal: 0.55, flat: false, side: THREE.DoubleSide });
  if (!LOW) fasciaMat.map = cast;
  const castBumps = relief(cast.image, { strength: 4, wrap: true });
  if (castBumps) {
    castBumps.wrapS = THREE.RepeatWrapping;
    castBumps.repeat.copy(cast.repeat);
    fasciaMat.normalMap = castBumps;
  }
  const pier = canvasTex(64, 512, drawPier);
  pier.wrapT = THREE.RepeatWrapping;
  pier.repeat.set(1, 8);
  const pilasterMat = std(LOW ? '#8A6A38' : '#FFFFFF', { rough: 0.4, metal: 0.6, flat: false });
  if (!LOW) pilasterMat.map = pier;
  const pierBumps = relief(pier.image, { strength: 4, wrap: true });
  if (pierBumps) {
    pierBumps.wrapT = THREE.RepeatWrapping;
    pierBumps.repeat.copy(pier.repeat);
    pilasterMat.normalMap = pierBumps;
  }
  // At the lowest graphics level the balustrade is its posts and rails alone.
  let lattice = null;
  if (!LOW) {
    const scrolls = canvasTex(64, 128, drawLattice);
    scrolls.wrapS = THREE.RepeatWrapping;
    scrolls.repeat.set(72, 1);
    lattice = std('#FFFFFF', { rough: 0.35, metal: 0.6, flat: false, side: THREE.DoubleSide });
    lattice.map = scrolls;
    lattice.alphaTest = 0.5;
    lattice.transparent = false;
  }
  const soffit = std(LOW ? '#4A3220' : '#FFFFFF', { rough: 0.6, flat: false, side: THREE.DoubleSide });
  if (!LOW) soffit.map = canvasTex(1024, 1024, drawSoffit);
  Object.assign(mats, {
    gilt,
    lattice,
    soffit,
    fascia: fasciaMat,
    column: columnMat,
    pilaster: pilasterMat,
    vine: std('#6A4A20', { rough: 0.45, metal: 0.6, flat: false, side: THREE.DoubleSide }),
    roundel: new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, drawRoundelFace), toneMapped: false }),
    lantern: basic('#FFD080'),
    domeWood: std('#3A2414', { rough: 0.7, flat: false, side: THREE.BackSide }),
    domeGlass: new THREE.MeshBasicMaterial({ map: panes, side: THREE.BackSide, toneMapped: false }),
    lanternGlass: new THREE.MeshBasicMaterial({ color: '#FFE8B8', side: THREE.DoubleSide, toneMapped: false }),
    velvet: std(LOW ? '#7A1A1E' : '#FFFFFF', { rough: 0.8, flat: false }),
    button: std('#3A0A0C', { rough: 0.6, flat: false }),
    cushion: std('#6A6A2A', { rough: 0.8 }),
    throw: std(LOW ? '#8A7A3A' : '#FFFFFF', { rough: 0.9 }),
    trunk: std('#5A3418', { rough: 0.6 }),
    strap: std('#2A1A0E', { rough: 0.7 }),
    oak: std('#4A2A16', { rough: 0.6, flat: false }),
    form: std('#D8C8A8', { rough: 0.8 }),
    teal: std('#1E4A4A', { rough: 0.8, flat: false }),
    claret: std('#6A1420', { rough: 0.75, flat: false }),
  });
  drum(room, wood, [0, LINTEL, 3.6, 6.5, 9.4, TOP - LEVEL]);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R, 48).rotateX(-Math.PI / 2), boards('#4A2E1A'));
  ground.position.set(CX, LEVEL + 0.003, CZ);
  room.add(ground);
  const carpet = std('#FFFFFF', { rough: 0.95, flat: false });
  carpet.map = canvasTex(LOW ? 1024 : 2048, LOW ? 1024 : 2048, drawCarpet);
  carpet.map.anisotropy = 8;
  const rug = new THREE.Mesh(new THREE.RingGeometry(WARDROBE.column + 0.12, R - 0.5, 72).rotateX(-Math.PI / 2), carpet);
  rug.position.set(CX, LEVEL + 0.008, CZ);
  room.add(rug);
  STOREYS.forEach((y, k) => gallery(room, pile, mats, floor, y, k > 0));
  stair(room, pile, mats, iron);
  pilasters(room, pile, mats);
  dome(room, pile, mats);

  // Clothes: under the first gallery all round but for the door and the dressing corner; on each
  // gallery a rail at hand height with hats over it; between the pilasters.
  const cloth = bundle();
  const groundArcs = bays([[DOOR + 0.42, MIRROR - 0.62], [MIRROR + 0.62, DOOR + TAU - 0.42]], 0.05);
  for (const [a0, a1] of groundArcs) {
    rack(cloth, pile, mats, a0, a1, LEVEL + 1.95, 1.62, a0 * 100, 0.085, true);
    hats(cloth, a0, a1, LEVEL + 2.35, a0 * 31);
    shoes(cloth, pile, mats, a0, a1, Math.round(a0 * 10));
    for (const y of [LEVEL + 2.33, LEVEL + 3.05]) {
      const ledge = new THREE.RingGeometry(R - 0.55, R, Math.round((a1 - a0) * 12), 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2);
      pile.put(mats.drum, ledge, [CX, y, CZ]);
    }
    hatboxes(cloth, a0, a1, LEVEL + 3.06, a0 * 57);
    // A cast bronze band on the wall over the rail, set with a row of small lit roundels.
    const band = new THREE.CylinderGeometry(R - 0.012, R - 0.012, 0.3, Math.max(3, Math.round((a1 - a0) * 16)), 1, true, a0, a1 - a0);
    pile.put(mats.fascia, band, [CX, LEVEL + 2.15, CZ], [0, 0, 0]);
    const step = 0.55 / R;
    for (let a = a0 + ((a1 - a0) % step) / 2 + step / 2; a < a1; a += step) {
      pile.put(mats.gilt, SPOT, at(a, R - 0.02, LEVEL + 2.15), [0, a + Math.PI, 0], [0.085, 0.085, 1]);
      pile.put(mats.roundel, SPOT, at(a, R - 0.026, LEVEL + 2.15), [0, a + Math.PI, 0], [0.065, 0.065, 1]);
      // Its light falling down the shoulders of the clothes under it.
      mats.pools.put(at(a, R - 0.66, LEVEL + 1.45), [-Math.sin(a), 0, -Math.cos(a)], 0.8, 1.3, 'fall', 0.3);
    }
  }
  for (const [a0, a1] of bays([[MIRROR - 0.62, MIRROR - 0.2], [MIRROR + 0.2, MIRROR + 0.62]], 0.05)) folded(cloth, pile, mats, a0, a1, Math.round(a0 * 100));
  const scarf = SCARF_STAND.a + TAU;
  STOREYS.forEach((y, k) => {
    const arcs = k ? [[LADDER + 0.12, LADDER + TAU - 0.12]] : [[scarf + 0.24 - TAU, LADDER - 0.12], [LADDER + 0.12, scarf - 0.24]];
    for (const [a0, a1] of bays(arcs)) {
      rack(cloth, pile, mats, a0, a1, y + 1.85, 1.25, 900 + a0 + k * 300, 0.064 + k * 0.006);
      hats(cloth, a0, a1, y + 2.3, 77 + k * 13 + a0);
      const ledge = new THREE.RingGeometry(R - 0.55, R, Math.max(4, Math.round((a1 - a0) * 12)), 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2);
      pile.put(mats.drum, ledge, [CX, y + 2.29, CZ]);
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
    tufts.repeat.set(3, 1.5);
    mats.velvet.map = tufts;
    mats.throw.map = canvasTex(128, 128, drawThrowCloth);
  }
  chaise(pile, mats);
  trunks(pile, mats);
  mannequin(pile, mats, PARLOUR.forms[0], mats.teal, 1.05, gilt, 0.25);
  mannequin(pile, mats, PARLOUR.forms[1], mats.claret, 1.6, gilt, -0.2);
  hatstand(cloth, pile, mats);
  const clothes = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true, side: THREE.DoubleSide });
  cloth.done(room, clothes);

  // The rolling ladder from the first gallery up through the second's floor.
  for (const k of [-0.25, 0.25]) pile.put(mats.drum, new THREE.BoxGeometry(0.05, 3.9, 0.05), at(LADDER + k / (R - 0.75), R - 0.75, UP + 1.95), [0, LADDER, 0]);
  for (let i = 0; i < 11; i += 1) pile.put(mats.brass, new THREE.CylinderGeometry(0.015, 0.015, 0.5, 5).rotateZ(Math.PI / 2), at(LADDER, R - 0.75, UP + 0.2 + i * 0.35), [0, LADDER, 0]);

  // The chandelier round the column between the second gallery and the third, and the lamps under
  // the first gallery.
  const glass = basic('#FFE2A8');
  const hang = LEVEL + 8.3;
  pile.put(mats.brass, new THREE.TorusGeometry(1.15, 0.035, 4, 32).rotateX(Math.PI / 2), [CX, hang, CZ]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.75, 0.03, 4, 24).rotateX(Math.PI / 2), [CX, hang + 0.45, CZ]);
  pile.put(mats.brass, new THREE.TorusGeometry(1.15, 0.02, 4, 32).rotateX(Math.PI / 2), [CX, hang + 0.9, CZ]);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    pile.put(glass, new THREE.OctahedronGeometry(0.08), at(a, 1.15, hang + 0.1));
    if (i % 3 === 0) {
      pile.put(mats.brass, new THREE.CylinderGeometry(0.008, 0.008, 0.9, 3), at(a, 1.15, hang + 0.45));
      pile.put(mats.brass, new THREE.BoxGeometry(0.02, 0.02, 0.73), at(a, 0.785, hang + 0.9), [0, a, 0]);
    }
    glow(room, '#FFD898', 0.4, ...at(a, 1.15, hang + 0.1), 0.6);
  }
  for (let i = 0; i < 10; i += 1) {
    const a = DOOR + 0.6 + (i / 10) * (TAU - 1.2);
    pile.put(glass, new THREE.OctahedronGeometry(0.065), at(a, R - 0.2, UP - 0.45));
    pile.put(mats.brass, new THREE.CylinderGeometry(0.1, 0.03, 0.12, 6), at(a, R - 0.14, UP - 0.36));
  }

  // Worn and filled: the wood, the metals and the clothes a little grimed, the brass and bronze
  // polished to mirror the room's lamps, at the room's own fill; at the lowest graphics level none of it.
  const worn = (material, how = {}) => wear(material, { ship: SHIP, room: 'room', ahead: 0, tint: '#FFE8D0', dirt: '#20140A', scale: 2, grime: 0.35, chips: 0, relief: 0.2, contrast: 1.2, mirror: 0.1, low: 0.4, under: 1.0, ...how });
  for (const material of [wood, floor, mats.drum, mats.soffit, iron, mats.iron, mats.oak, mats.trunk, mats.strap, mats.form, mats.cushion, mats.throw, mats.domeWood, ground.material]) worn(material);
  for (const material of [mats.brass, gilt]) worn(material, { grime: 0.2, mirror: 0.75, relief: 0.1, low: 0 });
  for (const material of [mats.bronze, mats.pilaster]) worn(material, { grime: 0.4, mirror: 0.4, relief: 0.25, low: 0 });
  worn(columnMat, { grime: 0.35, mirror: 0.6, relief: 0, low: 0 });
  worn(mats.vine, { grime: 0.5, mirror: 0.5, relief: 0.2, low: 0 });
  worn(fasciaMat, { grime: 0.4, mirror: 0.5, relief: 0, low: 0 });
  worn(carpet, { grime: 0.25, relief: 0.3, low: 0 });
  for (const material of [mats.velvet, mats.teal, mats.claret]) worn(material, { grime: 0.2, relief: 0.35, mirror: 0.05, low: 0 });
  worn(clothes, { grime: 0.25, relief: 0.3, low: 0.3 });
  pile.done();

  const mirrorGlass = cheval(room, mats, gilt);
  dressing(room, mats);
  const rail = valet(room, mats);
  const fig = figure(room);
  dress(fig, null);
  const leaves = doors(room, mats, std('#4A2A16', { rough: 0.6 }));

  const lamps = [
    ['#FFD8A0', 5.8, 26, [CX, LEVEL + 6.8, CZ]],
    ['#FFC890', 2.2, 10, at(MIRROR, R - 2.5, LEVEL + 2.6)],
    ['#FFD2A0', 1.8, 10, at(MIRROR - Math.PI + 0.3, R - 1.3, UP + 2.4)],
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
  const cutouts = room.children.filter((mesh) => mats.lattice && mesh.material === mats.lattice);
  occlude(room, { skip: [...leaves.map(({ hinge }) => hinge), mirrorGlass, ...rail, fig.body, ...painted, ...cutouts], cell: 0.1 });
  cheaperLamps(room);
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
