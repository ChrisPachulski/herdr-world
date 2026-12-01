// The Manta's landing gear (design.md, "Gear"; frames 18 to 21). Tricycle gear on short legs, as
// the flying wings in the frames stand: the nose leg on the centreline under the cockpit with twin
// wheels, a torque link on its face, a steering collar under the bay and a pair of taxi lamps; a
// main leg each side under the nacelles with paired wheels on a trailing link and an oleo behind
// the strut. Each stands in its bay with the doors down: a door across the front of the nose bay,
// edged red and carrying the registration (frames 18 and 20), with a narrow leaf each side behind
// it, and a big angular door 2.3 m long standing down outboard of each main leg on hinge brackets
// and a brace (frame 19), carrying the house mark, the registration and a band (frame 21). Wheel
// chocks are left on the berth.
//
// The legs, bays, doors and chocks are the model's (hull.glb, blender/gear.py): each leg is handed to
// hullglb.js legs() so the engine folds it away as the ship lifts, the chocks to grounded(). The
// door faces are drawn here and laid on the model's doors. The shut doors are painted flush on the
// skin: while the legs are down the open bays hide them, and once the legs are gone the bays read
// as closed.
//
// Everything is in the hull's coordinates (plan.js).
import { THREE } from '../../../storyboard/rig.js';
import { legs, grounded } from '../hullglb.js';
import { skinBottom } from './plan.js';
import { PAL, painted, houseMark, STENCIL, bin, quad, mesh } from './kit.js';

const TAU = Math.PI * 2;

// The bays and the doors. The nose bay runs from just behind the leg to the forward door's hinge;
// its forward door shuts over the front of it and the two leaves over the back. Each main bay is
// as wide as its door is deep, hinged along its outboard edge.
const NOSE_BAY = { half: 0.3, z: [4.85, 6.55] };
const NOSE_DOOR = { drop: 0.8, notch: 0.08, split: 5.75, leaf: 0.26, thick: 0.03 };
const MAIN_BAY = { x: [2.93, 3.85], z: [-1.25, -3.55] };
const MAIN_DOOR = { drop: 0.92, fore: 0.4, aft: 0.18, thick: 0.035 };
const SHUT = 0.012;                                 // the shut doors, just under the skin

const below = (x, z, by) => skinBottom(x, z) - by;

///////////////
// Shapes
///////////////

// A plate under the skin, `by` below it, over x0..x1 and z0..z1 in nx by nz pieces, each corner
// mapped by uv(x, z).
function underPlate(into, [x0, x1], [z0, z1], by, nx, nz, uv) {
  const at = (i, j) => {
    const x = x0 + ((x1 - x0) * i) / nx;
    const z = z0 + ((z1 - z0) * j) / nz;
    return [x, below(x, z, by), z];
  };
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < nz; j += 1) {
      const corners = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      quad(into, corners, [0, -1, 0], corners.map(([x, , z]) => uv(x, z)));
    }
  }
}

///////////////
// Paint
///////////////

// The main door's outer face (frame 21): the pale underside, the house mark on a dark disc, the
// registration, and a band along the bottom edge ending in an arrow, with checks at both ends.
// Its corners are cut away, so everything keeps to the middle two thirds.
function mainFace(pen, w, h) {
  pen.fillStyle = PAL.under;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.lineUnder;
  pen.lineWidth = 2;
  for (const v of [0.3, 0.62]) {
    pen.beginPath();
    pen.moveTo(0, h * v);
    pen.lineTo(w, h * v);
    pen.stroke();
  }
  const s = h * 0.46;
  pen.fillStyle = PAL.ink;
  pen.beginPath();
  pen.arc(w * 0.29, h * 0.36, s * 0.5, 0, TAU);
  pen.fill();
  pen.save();
  pen.translate(w * 0.29 - s / 2, h * 0.36 - s / 2);
  houseMark(pen, s, s);
  pen.restore();
  pen.fillStyle = PAL.ink;
  pen.font = `700 ${Math.round(h * 0.34)}px ${STENCIL}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('MANTA', w * 0.6, h * 0.38);                         // the craft's name, where frame 21 carries it
  const [u0, u1, top, bot] = [w * 0.19, w * 0.81, h * 0.7, h * 0.86];
  pen.lineWidth = 3;
  pen.strokeStyle = PAL.ink;
  pen.beginPath();
  pen.moveTo(u1, top);
  pen.lineTo(u0 + h * 0.06, top);
  pen.lineTo(u0, (top + bot) / 2);
  pen.lineTo(u0 + h * 0.06, bot);
  pen.lineTo(u1, bot);
  pen.stroke();
  const cell = (bot - top - 12) / 2;
  for (const start of [u0 + h * 0.09, u1 - cell * 6 - 6]) {
    for (let i = 0; i < 6; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        pen.fillStyle = (i + j) % 2 ? PAL.ink : '#EEF1EE';
        pen.fillRect(start + i * cell, top + 6 + j * cell, cell, cell);
      }
    }
  }
  pen.fillStyle = PAL.ink;
  pen.font = `700 ${Math.round(h * 0.09)}px ${STENCIL}`;
  pen.fillText('MT-18  FREE TRADER', w * 0.5, (top + bot) / 2 + 2);
}

const DOOR_GREY = '#A3A9A7';                        // the belly's pale grey, a step down so the hangar's light does not blow it out

// The nose door's outer face (frames 18 and 20): a red edge down both sides and along the notched
// foot, the registration across the middle and a stencil under it.
function noseFace(bottom) {
  return (pen, w, h) => {
    pen.fillStyle = DOOR_GREY;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = PAL.red;
    pen.lineWidth = w * 0.16;
    pen.lineJoin = 'miter';
    pen.beginPath();
    pen.moveTo(0, -10);
    pen.lineTo(0, h * (1 - bottom));
    pen.lineTo(w / 2, h);
    pen.lineTo(w, h * (1 - bottom));
    pen.lineTo(w, -10);
    pen.stroke();
    pen.fillStyle = PAL.ink;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = `700 ${Math.round(w * 0.2)}px ${STENCIL}`;
    pen.fillText('MT-18', w / 2, h * 0.36);
    pen.font = `700 ${Math.round(w * 0.06)}px ${STENCIL}`;
    pen.fillText('OWNER: R. OSTLER', w / 2, h * 0.47);
    pen.fillText('MT-18 TRADING', w / 2, h * 0.52);
    pen.font = `700 ${Math.round(w * 0.05)}px ${STENCIL}`;
    pen.fillText('NOSE GEAR DOOR', w / 2, h * 0.6);
    pen.fillText('KEEP CLEAR', w / 2, h * 0.65);
  };
}

// The shut doors on the skin: seams round each door and a red line along its hinge. `seams` are
// polylines and `hinges` lines, both in uv.
function shutFace(seams, hinges) {
  return (pen, w, h) => {
    pen.fillStyle = PAL.under;
    pen.fillRect(0, 0, w, h);
    const at = ([u, v]) => [u * w, (1 - v) * h];
    const draw = (lines, color, width) => {
      pen.strokeStyle = color;
      pen.lineWidth = width;
      for (const line of lines) {
        pen.beginPath();
        line.forEach((p, i) => (i ? pen.lineTo(...at(p)) : pen.moveTo(...at(p))));
        pen.stroke();
      }
    };
    draw(seams, PAL.ink, 4);
    draw(hinges, PAL.red, 5);
  };
}

function shutMaterial(draw, size) {
  const material = painted(draw, size, { rough: 0.7, metal: 0.1 });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -2;
  return material;
}

///////////////
// The legs
///////////////

///////////////
// Build
///////////////

// The main doors' face, for the model's 'door' paint (hull.js); build() lays the nose door's own
// face on the nose door and each door's uvs over its outer face.
export function doorFace() {
  const material = painted(mainFace, [1024, 410], { rough: 0.7, metal: 0.1 });
  material.userData.door = true;
  return material;
}

// The model's legs (hull.glb, `made` from hullglb.js hull()), each folding up into the hull as the
// ship lifts, the chocks left on the berth, and the shut doors painted on the belly.
export function build(g, made) {
  legs(made, { gear_nose: [0, 0.84, 5.6], gear_port: null, gear_starboard: null });
  grounded(made, ['chocks']);
  const nose = painted(noseFace(NOSE_DOOR.notch / (NOSE_DOOR.drop + NOSE_DOOR.notch)), [256, 384], { rough: 0.85, metal: 0 });
  for (const name of ['gear_nose', 'gear_port', 'gear_starboard']) {
    made.nodes[name].traverse((child) => {
      if (!child.isMesh || !child.material.userData.door) return;
      const position = child.geometry.attributes.position;
      const uv = child.geometry.attributes.uv;
      // The nose door's leaves share its mesh: its face is laid by the forward door's box alone,
      // and the leaves take the face's plain grey, clear of its red edge.
      const leaf = (i) => name === 'gear_nose' && position.getZ(i) < NOSE_BAY.z[1] - 0.1;
      const box = new THREE.Box3();
      for (let i = 0; i < position.count; i += 1) if (!leaf(i)) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(position, i));
      const size = box.getSize(new THREE.Vector3());
      const port = box.max.x + box.min.x > 0;
      for (let i = 0; i < position.count; i += 1) {
        const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
        const v = (y - box.min.y) / size.y;
        // Read from outside: the nose door across x; the main doors along z, the fore end on the
        // left of the port door and the right of the starboard.
        if (leaf(i)) uv.setXY(i, 0.5, 0.94);
        else if (name === 'gear_nose') uv.setXY(i, (x - box.min.x) / size.x, v);
        else uv.setXY(i, port ? (box.max.z - z) / size.z : (z - box.min.z) / size.z, v);
      }
      uv.needsUpdate = true;
      if (name === 'gear_nose') child.material = nose;
    });
  }
  // The doors shut, on the skin: hidden under the open bays' lining while the legs are down.
  const half = NOSE_BAY.half;
  const [n0, n1] = NOSE_BAY.z;
  const nv = (z) => (z - n0) / (n1 - n0);
  const split = nv(NOSE_DOOR.split);
  const point = split - NOSE_DOOR.notch / (n1 - n0);
  const noseShut = bin();
  underPlate(noseShut, [-half, half], [n0, n1], SHUT, 2, 4, (x, z) => [(x + half) / (2 * half), nv(z)]);
  const noseSeams = [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], [[0, split], [0.5, point], [1, split]], [[0.5, 0], [0.5, point]]];
  mesh(g, noseShut, shutMaterial(shutFace(noseSeams, [[[0, 1], [1, 1]], [[0, 0], [0, split]], [[1, 0], [1, split]]]), [128, 384]));
  const [bx0, bx1] = MAIN_BAY.x;
  const [z0, z1] = MAIN_BAY.z;
  const long = z0 - z1;
  const mainShut = bin();
  for (const side of [-1, 1]) {
    const xs = side > 0 ? [bx0, bx1] : [-bx1, -bx0];
    underPlate(mainShut, xs, [z0, z1], SHUT, 3, 5, (x, z) => [(Math.abs(x) - bx0) / (bx1 - bx0), (z0 - z) / long]);
  }
  const fore = MAIN_DOOR.fore / long;
  const aft = MAIN_DOOR.aft / long;
  mesh(g, mainShut, shutMaterial(shutFace([[[1, 0], [1, 1], [0, 1 - aft], [0, fore], [1, 0]]], [[[1, 0.02], [1, 0.98]]]), [128, 320]));

  return {};
}
