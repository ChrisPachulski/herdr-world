// The smuggling holds: two compartments hidden under the deck of the ring corridor, forward of the
// cockpit's tube (plan.js, LAYOUT.smuggling), each under a wide deck plate that looks like any other
// (frames 22 to 24). Each plate lifts and tilts on its hinge, revealing an under-deck strip lamp:
// spice crates in the aft bay, a blaster with its kit in the forward one. Pointing into an open
// compartment steps down into it with a low eye. Pointing at its rim climbs back out. Hiding
// pulls its plate shut and dims its lamps, and standing up opens it again.
//
// This file lays the corridor's deck over that stretch itself, with the plates let into it, so
// the deck and the plates match (ringDeckUV). The walls and the ceiling over it are the corridor's.
//
// Everything is in the room's coordinates (plan.js): metres at true size, the corridor's deck at
// y = 0, the saucer's middle at the origin, bearings atan2(x, z).
import { surfaces } from './kit.js';
import { ringDeckMaterial, ringDeckUV } from './ramp.js';
import { wear, cheaperLamps, occlude, relief, roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { within } from '../../floorplan.js';
import { RING, ring, SMUGGLING, SMUGGLING_BAYS, PLATES, SMUGGLING_FLOOR, plateSpot, compartmentFloor, downAt, upAt, hideAt } from './plan.js';

// The measures are plan.js's (SMUGGLING); how the plates move is this file's.
const FROM = SMUGGLING.from;                        // the stretch of deck this file lays, aft end
const TO = SMUGGLING.to;                            // and forward end
const MID = SMUGGLING.mid;
const RC = SMUGGLING.rc;                            // the plates' middle line
const ALONG = SMUGGLING.along;                      // a plate's length along the corridor
const ACROSS = SMUGGLING.across;                    // and its width across it
const DEEP = SMUGGLING.deep;                        // how far a compartment goes down under the deck
const LIFT = 0.03;                                  // how far a plate rises before it tilts
const SWING = SMUGGLING.swing;                      // how far it tilts up, radians
const SLIT = 0.018;                                 // the gap left all round a shut plate
const BELOW = SMUGGLING.below;                      // feet lower than this are down in a compartment
const SECONDS = 1.3;                                // how long the plates take to go up or down

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const ease = (p) => p * p * (3 - 2 * p);
const spot = plateSpot;
const FLOOR = SMUGGLING_FLOOR;
const inside = compartmentFloor;

///////////////
// Surfaces
///////////////

// A crate's side: painted metal, banded, with a stencilled block of marks and a hazard corner.
function crateSide(paint, mark) {
  return canvasTex(128, 96, (pen, w, h) => {
    pen.fillStyle = paint;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(0,0,0,0.35)';
    pen.fillRect(0, 0, w, 6);
    pen.fillRect(0, h - 6, w, 6);
    pen.fillRect(0, 0, 6, h);
    pen.fillRect(w - 6, 0, 6, h);
    pen.fillStyle = 'rgba(255,255,255,0.16)';
    pen.fillRect(6, 6, w - 12, 3);
    pen.fillStyle = mark;
    for (let i = 0; i < 5; i += 1) {
      const x = 20 + i * 15;
      pen.fillRect(x, 30, 9, 3);
      if (hash(i + 3) > 0.4) pen.fillRect(x + 3, 30, 3, 14);
      if (hash(i + 9) > 0.5) pen.fillRect(x, 41, 9, 3);
    }
    pen.fillRect(20, 56, 70, 4);
    pen.fillStyle = '#6D6552';
    pen.beginPath();
    pen.moveTo(w - 6, h - 30);
    pen.lineTo(w - 6, h - 6);
    pen.lineTo(w - 30, h - 6);
    pen.fill();
  });
}

// The inside of a compartment, one wall to the canvas: welded plates, their bolts, a band of round
// pressed dimples low down (22), streaks of grime run down from the seams, and scuffs where boots go.
function holdWall() {
  return canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#6A6D72';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i += 1) {
      pen.fillStyle = `rgba(${hash(i + 40) > 0.5 ? '255,250,240' : '20,16,12'},${0.04 + 0.05 * hash(i + 41)})`;
      pen.fillRect(hash(i + 42) * w, hash(i + 43) * h, 10 + 50 * hash(i + 44), 6 + 30 * hash(i + 45));
    }
    pen.fillStyle = '#34363A';
    pen.fillRect(w * 0.5 - 2, 0, 4, h);
    for (const k of [0.3, 0.62]) pen.fillRect(0, k * h - 2, w, 4);
    for (let row = 0; row < 2; row += 1) {
      for (let i = 0; i < 9; i += 1) {
        const [x, y] = [w * (0.06 + i * 0.111), h * (0.7 + row * 0.13)];
        const dimple = pen.createRadialGradient(x - 3, y - 3, 1, x, y, 12);
        dimple.addColorStop(0, '#8A8D92');
        dimple.addColorStop(0.7, '#55585D');
        dimple.addColorStop(1, '#3E4045');
        pen.fillStyle = dimple;
        pen.beginPath();
        pen.ellipse(x, y, 11, 9, 0, 0, Math.PI * 2);
        pen.fill();
      }
    }
    for (let i = 0; i < 14; i += 1) {
      pen.fillStyle = `rgba(30,24,18,${0.12 + 0.12 * hash(i + 60)})`;
      pen.fillRect(hash(i + 61) * w, (hash(i + 62) > 0.5 ? 0.3 : 0.62) * h, 2 + 3 * hash(i + 63), 20 + 40 * hash(i + 64));
    }
    pen.fillStyle = '#9EA1A6';
    for (const y of [0.3, 0.62]) for (let x = 8; x < w; x += 24) pen.fillRect(x, y * h - 7, 3, 3);
    pen.fillStyle = 'rgba(20,18,16,0.35)';
    pen.fillRect(0, h * 0.92, w, h * 0.08);
  });
}

// The plate's underside: grey steel with recessed stiffeners and a polished free edge (22).
function plateUnder() {
  return canvasTex(128, 96, (pen, w, h) => {
    pen.fillStyle = '#73777B';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#3A3C40';
    pen.fillRect(0, h * 0.48, w, 4);
    pen.fillRect(w * 0.49, 0, 4, h);
    for (let i = 0; i < 96; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(34,36,39,0.24)' : 'rgba(194,198,201,0.19)';
      pen.fillRect(w * hash(i + 8), h * hash(i + 110), 2 + 6 * hash(i + 6), 1);
    }
    pen.fillStyle = '#9A9992';
    pen.fillRect(0, h - 5, w, 2);
  });
}

///////////////
// Shapes
///////////////

const dummy = new THREE.Object3D();

// Small parts in several materials, put one at a time, joined into one mesh for each material.
function heap(parent) {
  const piles = new Map();
  return {
    put(material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      dummy.position.set(...at);
      dummy.rotation.set(turn[0], turn[1], turn[2], turn[3] ?? 'XYZ');
      // A box is made at its own size, so its edges are eased alike however long it is.
      const box = geometry === CUBE;
      if (box) dummy.scale.set(1, 1, 1);
      else dummy.scale.set(...size);
      dummy.updateMatrix();
      const piece = (box ? eased(...size) : geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(dummy.matrix);
      if (!piles.has(material)) piles.set(material, []);
      piles.get(material).push(piece);
    },
    done(name = '') {
      for (const [material, pieces] of piles) {
        const count = pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0);
        const mapped = pieces.every((piece) => piece.attributes.uv);
        const position = new Float32Array(count * 3);
        const normal = new Float32Array(count * 3);
        const uv = mapped ? new Float32Array(count * 2) : null;
        let at = 0;
        for (const piece of pieces) {
          position.set(piece.attributes.position.array, at * 3);
          normal.set(piece.attributes.normal.array, at * 3);
          if (uv) uv.set(piece.attributes.uv.array, at * 2);
          at += piece.attributes.position.count;
          piece.dispose();
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
        if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        parent.add(mesh);
      }
    },
  };
}

const CUBE = new THREE.BoxGeometry(1, 1, 1);
const SLAT = CUBE.clone();                          // a box whose edges stay square: seen from too far off for an eased edge to fill a pixel
const ROUND = new THREE.CylinderGeometry(1, 1, 1, 16);
const FINE = new THREE.CylinderGeometry(1, 1, 1, 10);
const DISC = new THREE.CircleGeometry(1, 16);
const CYL_SHELL = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true);

// A box with its edges broken to `r`, the light rolling over them: each face keeps its own normal
// and the narrow strips between two faces turn from one to the other. For the small parts.
function broken(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2];
  const position = [];
  const normal = [];
  // The corner of the face across `axis` nearest the box's corner on the sides `s`.
  const corner = (s, axis) => ({ at: s.map((side, i) => side * (half[i] - (i === axis ? 0 : r))), n: s.map((side, i) => (i === axis ? side : 0)) });
  const face = (a, b, c) => {
    const [u, v] = [b, c].map((p) => p.at.map((value, i) => value - a.at[i]));
    const across = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const out = across.reduce((sum, value, i) => sum + value * (a.n[i] + b.n[i] + c.n[i]), 0) > 0;
    for (const p of out ? [a, b, c] : [a, c, b]) {
      position.push(...p.at);
      normal.push(...p.n);
    }
  };
  const sides = (pairs) => pairs.reduce((s, [axis, side]) => { s[axis] = side; return s; }, [1, 1, 1]);
  for (let a = 0; a < 3; a += 1) {
    const [b, c] = [(a + 1) % 3, (a + 2) % 3];
    for (const i of [-1, 1]) {
      const flat = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([j, k]) => corner(sides([[a, i], [b, j], [c, k]]), a));
      face(flat[0], flat[1], flat[2]);
      face(flat[0], flat[2], flat[3]);
      for (const j of [-1, 1]) {
        const [p, q] = [-1, 1].map((k) => sides([[a, i], [b, j], [c, k]]));
        face(corner(p, a), corner(q, a), corner(q, b));
        face(corner(p, a), corner(q, b), corner(p, b));
        if (a < 2) face(corner([i, j, a ? 1 : -1], 0), corner([i, j, a ? 1 : -1], 1), corner([i, j, a ? 1 : -1], 2));
      }
    }
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
}

// A box of a part's true size with eased edges: the big ones rounded, the small ones broken, the
// long rails more than the rest. Its faces carry the uvs a plain box's do, for the drawn crate sides.
function eased(w, h, d) {
  const thin = Math.min(w, h, d);
  const box = thin > 0.09 ? roundedBox(w, h, d, Math.min(0.022, thin * 0.14)) : broken(w, h, d, Math.min(0.012, thin * (Math.max(w, h, d) > 0.6 ? 0.34 : 0.2)));
  const { position, normal } = box.attributes;
  const uv = [];
  for (let i = 0; i < position.count; i += 3) {
    const n = [0, 1, 2].map((c) => normal.array[i * 3 + c] + normal.array[i * 3 + 3 + c] + normal.array[i * 3 + 6 + c]);
    const axis = n.reduce((best, value, c) => (Math.abs(value) > Math.abs(n[best]) + 1e-6 ? c : best), 0);
    const side = Math.sign(n[axis]);
    for (let k = i; k < i + 3; k += 1) {
      const [x, y, z] = [position.getX(k) / w, position.getY(k) / h, position.getZ(k) / d];
      if (axis === 0) uv.push(0.5 - side * z, 0.5 + y);
      else if (axis === 1) uv.push(0.5 + x, 0.5 - side * z);
      else uv.push(0.5 + side * x, 0.5 + y);
    }
  }
  return box.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

const turned = (points, segments) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segments);
// A drum standing on end, `e` of its rims rolled over.
const drum = (r, h, e, segments) => smoothed(turned([
  [r - e, -h / 2], [r - e * 0.3, -h / 2 + e * 0.3], [r, -h / 2 + e], [r, h / 2 - e], [r - e * 0.3, h / 2 - e * 0.3], [r - e, h / 2], [0, h / 2],
], segments), 0.9);
// A pipe's clamp, a band with sloped shoulders round a pipe of 0.68 of its size.
const CLAMP = smoothed(turned([[0.68, -0.5], [1, -0.3], [1, 0.3], [0.68, 0.5]], 14), 1.2);
const HATCH_COAMING = turned([
  [0.427, -0.015], [0.435, 0.026], [0.431, 0.052], [0.419, 0.07], [0.404, 0.077], [0.385, 0.077], [0.367, 0.068], [0.344, 0.042],
], 28).rotateX(Math.PI / 2);
const PORTS = Array.from({ length: 7 }, (_, i) => {
  const angle = (i - 3) * 0.47;
  return [0.274 * Math.sin(angle), 0.274 * Math.cos(angle)];
});
const hatchFace = new THREE.Shape();
hatchFace.absarc(0, 0, 0.367, 0, 2 * Math.PI, false);
for (const [x, y] of PORTS) {
  const cut = new THREE.Path();
  cut.absarc(x, y, 0.044, 0, 2 * Math.PI, true);
  hatchFace.holes.push(cut);
}
const HATCH_FACE = new THREE.ShapeGeometry(hatchFace, 7);
const FLAT_HATCH = new THREE.CircleGeometry(0.367, 28);
const PORT_SEAT = turned([[0.062, -0.013], [0.06, 0.028], [0.053, 0.037], [0.046, 0.03], [0.042, -0.024]], 18).rotateX(Math.PI / 2);
const PORT_RIM = turned([[0.055, -0.002], [0.05, 0.004], [0.045, -0.002]], 18).rotateX(Math.PI / 2);
const PORT_GLASS = new THREE.ConeGeometry(1, 1, 14, 1, true).rotateX(Math.PI / 2);

// A blaster pistol lying on its side, its barrel along +x: a heavy pistol with a long barrel, a
// flared muzzle, a sight on top and the grip raked back. Built at the origin, then put by `at`.
function blaster(pile, m, at, turn) {
  const group = new THREE.Group();
  group.position.set(...at);
  group.rotation.set(Math.PI / 2, turn, 0);
  group.updateMatrixWorld(true);
  const put = (material, geometry, local, rotation, size) => {
    const point = new THREE.Vector3(...local).applyMatrix4(group.matrixWorld);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
    const whole = group.quaternion.clone().multiply(q);
    const e = new THREE.Euler().setFromQuaternion(whole);
    pile.put(material, geometry, point.toArray(), [e.x, e.y, e.z], size);
  };
  const along = [0, 0, -Math.PI / 2];
  put(m.gun, CUBE, [0, 0, 0], [0, 0, 0], [0.15, 0.05, 0.034]);
  put(m.gun, ROUND, [0.155, 0.008, 0], along, [0.013, 0.17, 0.013]);
  put(m.gun, ROUND, [0.25, 0.008, 0], along, [0.021, 0.045, 0.021]);
  put(m.steel, FINE, [0.25, 0.008, 0.022], along, [0.004, 0.05, 0.004]);
  put(m.steel, FINE, [0.25, 0.008, -0.022], along, [0.004, 0.05, 0.004]);
  put(m.gun, FINE, [0.11, -0.024, 0], along, [0.009, 0.08, 0.009]);
  put(m.gun, ROUND, [0.01, 0.052, 0], along, [0.011, 0.12, 0.011]);
  put(m.steel, CUBE, [-0.02, 0.036, 0], [0, 0, 0], [0.012, 0.02, 0.012]);
  put(m.steel, CUBE, [0.04, 0.036, 0], [0, 0, 0], [0.012, 0.02, 0.012]);
  put(m.grip, CUBE, [-0.06, -0.062, 0], [0, 0, 0.42], [0.036, 0.1, 0.03]);
  put(m.gun, CUBE, [-0.005, -0.04, 0], [0, 0, 0], [0.04, 0.006, 0.01]);
  put(m.steel, CUBE, [-0.06, 0.008, 0.02], [0, 0, 0], [0.03, 0.03, 0.006]);
}

///////////////
// Building
///////////////

// A box seen from inside with no lid: its four walls and its floor, for a compartment open at the top.
const WELL = (() => {
  const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const keep = (array, size) => [...array.slice(0, 12 * size), ...array.slice(18 * size)];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(keep(box.attributes.position.array, 3), 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(keep(box.attributes.normal.array, 3), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(keep(box.attributes.uv.array, 2), 2));
  box.dispose();
  return geometry;
})();
const THROAT = WELL.clone();
for (const name of ['position', 'normal', 'uv']) {
  const attribute = THROAT.attributes[name];
  const { array, itemSize } = attribute;
  const walls = [...array.slice(0, 12 * itemSize), ...array.slice(18 * itemSize)];
  THROAT.setAttribute(name, new THREE.Float32BufferAttribute(walls, itemSize));
}

function chamberShoulders([cx, cz], [hx, hz]) {
  const rectangle = (x, z, u, v) => [[x - u, z - v], [x + u, z - v], [x + u, z + v], [x - u, z + v]];
  const flat = ([x, z]) => new THREE.Vector2(x, z);
  const shape = new THREE.Shape(rectangle(cx, cz, hx, hz).map(flat));
  shape.holes.push(new THREE.Path(rectangle(0, 0, ALONG / 2 + 0.006, ACROSS / 2 + 0.006).map(flat)));
  return new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
}

function compartmentHatch(pile, m, x, y, z, deep) {
  pile.put(m.tin, HATCH_COAMING, [x, y, z]);
  pile.put(m.case, deep ? HATCH_FACE : FLAT_HATCH, [x, y, z + 0.021]);
  pile.put(m.socket, CUBE, [x, y - 0.07, z + 0.036], [0, 0, 0], [0.093, 0.145, 0.033]);
  pile.put(m.steel, CUBE, [x, y - 0.07, z + 0.062], [0, 0, 0], [0.135, 0.025, 0.025]);
  for (const side of [-1, 1]) {
    pile.put(m.rim, CUBE, [x + side * 0.232, y - 0.096, z + 0.055], [0, 0, side * 0.16], [0.07, 0.168, 0.05]);
    pile.put(m.tin, FINE, [x + side * 0.21, y - 0.242, z + 0.035], [Math.PI / 2, 0, 0], [0.022, 0.042, 0.022]);
  }
  for (const offset of [-0.052, -0.026, 0, 0.026, 0.052]) {
    pile.put(m.socket, SLAT, [x + offset, y - 0.217, z + 0.025], [0, 0, 0], [0.012, 0.065, 0.016]);
  }
  for (const [u, v] of PORTS) {
    if (deep) {
      pile.put(m.tin, PORT_SEAT, [x + u, y + v, z + 0.034]);
      pile.put(m.glass, PORT_GLASS, [x + u, y + v, z + 0.011], [0, 0, 0], [0.043, 0.043, 0.017]);
    } else {
      pile.put(m.socket, DISC, [x + u, y + v, z + 0.027], [0, 0, 0], [0.046, 0.046, 1]);
    }
    pile.put(m.ring, PORT_RIM, [x + u, y + v, z + (deep ? 0.071 : 0.045)]);
  }
  for (const side of [-1, 1]) {
    pile.put(m.rib, CUBE, [x + side * 0.395, y - 0.025, z + 0.043], [0, 0, side * 0.12], [0.061, 0.143, 0.093]);
  }
}

// A smooth deck plate sits between the slotted grilles (21, 22).
function plateTop(plate) {
  const [a, b] = [ALONG / 2 - SLIT, ACROSS / 2 - SLIT];
  const corners = [[-a, b], [a, b], [a, -b], [-a, -b]];
  const position = [];
  const uv = [];
  for (const k of [0, 1, 2, 0, 2, 3]) {
    const [u, v] = corners[k];
    position.push(u, 0, v + ACROSS / 2);
    uv.push(...ringDeckUV(...spot(plate, u, v)));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0]).flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

// Two pipes and a conduit along the inner wall from the stretch's aft end to its forward end,
// following the wall's curve, held on dark clamps every half metre.
function pipeRun(zone, m) {
  const along = (r, y) => new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => new THREE.Vector3(...ring(SMUGGLING.from - 0.08 + ((SMUGGLING.to - SMUGGLING.from + 0.16) * i) / 12, r, y))));
  const run = new THREE.Group();
  run.name = 'falcon-smuggling-pipes';
  for (const [r, y, thick] of [[RING.r0 + 0.14, 2.0, 0.028], [RING.r0 + 0.2, 2.07, 0.022]]) run.add(new THREE.Mesh(new THREE.TubeGeometry(along(r, y), 16, thick, 10), m.pipeRun));
  const box = new THREE.Mesh(new THREE.TubeGeometry(along(RING.r0 + 0.1, 1.9), 16, 0.034, 4), m.conduit);
  run.add(box);
  const span = SMUGGLING.to - SMUGGLING.from + 0.16;
  const clamps = Math.round((span * (RING.r0 + 0.15)) / 0.5);
  for (let k = 0; k <= clamps; k += 1) {
    const b = SMUGGLING.from - 0.08 + (span * k) / clamps;
    const clamp = new THREE.Mesh(eased(0.03, 0.22, 0.15), m.socket);
    clamp.position.set(...ring(b, RING.r0 + 0.14, 1.98));
    clamp.rotation.y = b;
    run.add(clamp);
  }
  zone.add(run);
}

export function build({ zones }) {
  const zone = zones.ring;
  const shared = surfaces();
  const m = {
    deck: ringDeckMaterial(),
    under: std('#B9B4AC', { rough: 0.6, metal: 0.35, flat: false }),
    edge: std('#96989A', { rough: 0.62, metal: 0.35, flat: false }),
    rim: shared.frame.clone(),
    hold: std('#FFFFFF', { rough: 0.85, metal: 0.25, side: THREE.BackSide, flat: false }),
    rib: std('#55585D', { rough: 0.7, metal: 0.4, flat: false }),
    olive: std('#B1AC9E', { rough: 0.75, metal: 0.15, flat: false }),
    rust: std('#ABA29A', { rough: 0.75, metal: 0.15 }),
    case: std('#A3AAA8', { rough: 0.71, metal: 0.12, flat: false }),
    tin: std('#8A8C8E', { rough: 0.5, metal: 0.6, flat: false }),
    spice: std('#82929D', { rough: 0.6, metal: 0.1 }),
    cloth: std('#5A2721', { rough: 1, flat: false }),
    gun: std('#42464C', { rough: 0.47, metal: 0.51, flat: false }),
    steel: shared.grip.clone(),
    grip: std('#4A3A2E', { rough: 0.8, flat: false }),
    cell: std('#9A9DA2', { rough: 0.4, metal: 0.6, flat: false }),
    cap: std('#B5552F', { rough: 0.6, flat: false }),
    cable: std('#1A1A1C', { rough: 0.7, flat: false }),
    strip: basic('#D4DBE2'),
    ring: std('#B8AB65', { rough: 0.44, metal: 0.32, flat: false }),
    glass: std('#50616A', { rough: 0.18, metal: 0.26, flat: false }),
    socket: std('#1E1F21', { rough: 0.6, metal: 0.3, flat: false }),
    pipeRun: std('#6E6A64', { rough: 0.45, metal: 0.6, flat: false }),
    conduit: std('#3E3C3A', { rough: 0.6, metal: 0.4 }),
    slit: basic('#FFF1D6', { opacity: 0, additive: true }),
    hit: new THREE.MeshBasicMaterial({ visible: false }),
  };
  m.under.map = plateUnder();
  m.under.normalMap = relief(m.under.map.image);
  m.rim.flatShading = false;
  m.olive.map = crateSide('#737C7D', '#B2B6B4');
  m.rust.map = crateSide('#656D70', '#A7AEAE');
  m.hold.map = holdWall();
  m.hold.normalMap = relief(m.hold.map.image, { strength: 3 });
  // The plates, the compartments and the cargo are worn as the corridor over them is (wear.js).
  const worn = (material, o = {}) => wear(material, { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20', scale: 2, grime: 0.85, chips: 0.006, relief: 0.45, bare: '#6E6A64', contrast: 1.4, mirror: 0.3, fill: 1, ...o });
  // Little bare metal down here: chips catch what light there is and read as dust.
  // Over the wear, photographed grain: mottled steel on what the ship is built of, brushed metal on
  // what is handled, moulded enamel on the cases, cloth, rubber and leather on the rest.
  const bareSteel = { set: 'steel', setScale: 0.6, setStrength: [0.6, 1.3, 1] };
  const brushed = { set: 'metal', setScale: 0.3, setStrength: [1.2, 2, 1.4], chips: 0, mirror: 0.6 };
  const enamel = { set: 'plastic', setScale: 0.4, setStrength: [1.5, 3, 1.5] };
  const rubber = { set: 'rubber', setScale: 0.4, setStrength: [0.5, 1, 1], chips: 0 };
  for (const material of [m.under, m.rim, m.hold, m.rib, m.rust, m.conduit]) worn(material, bareSteel);
  for (const material of [m.edge, m.gun, m.steel, m.cell]) worn(material, brushed);
  for (const material of [m.tin, m.pipeRun]) worn(material, { ...bareSteel, chips: 0, mirror: 0.6 });
  worn(m.case, enamel);
  worn(m.cap, { ...enamel, grime: 0.5 });
  worn(m.olive, { ...bareSteel, setScale: 0.5, setStrength: [0.45, 1.6, 1] });
  for (const material of [m.socket, m.cable]) worn(material, rubber);
  worn(m.grip, { set: 'leather', setScale: 0.2, setStrength: [0.6, 3, 1.5], chips: 0 });
  worn(m.cloth, { set: 'canvas', setScale: 0.3, setStrength: [0.7, 1.6, 0.8], grime: 0.6, chips: 0, relief: 0.2, spread: 0.2 });
  worn(m.spice);
  // The portholes' brass and glass shine by the lamp over them, not from within.
  worn(m.ring, { ...brushed, grime: 0.5, fill: 1.8 });
  worn(m.glass, { grime: 0.3, chips: 0, relief: 0, mirror: 1.4, fill: 6 });
  // What goes dark down in a compartment once the plates are shut over the owner: the corridor's
  // lamps light everything under the deck as well, so the walls and the cargo are dimmed instead.
  const dims = [m.hold, m.rib, m.rim, m.olive, m.rust, m.case, m.tin, m.cloth, m.gun, m.steel, m.grip, m.cell, m.cap, m.cable, m.under, m.edge, m.socket].map((material) => ({ material, base: material.color.clone() }));

  // The deck over the stretch, wall to wall, with a hole for each plate. A shape is drawn in x
  // and y and laid flat, so a point of the room [x, z] is (x, -z) on it; its texture is the
  // corridor's deck's.
  const flat = ([x, z]) => new THREE.Vector2(x, -z);
  const outline = [];
  const n = 12;
  for (let i = 0; i <= n; i += 1) outline.push(ring(FROM + ((TO - FROM) * i) / n, RING.r1));
  for (let i = n; i >= 0; i -= 1) outline.push(ring(FROM + ((TO - FROM) * i) / n, RING.r0));
  const shape = new THREE.Shape(outline.map(([x, , z]) => flat([x, z])));
  for (const plate of PLATES) {
    const a = ALONG / 2 + 0.006;
    const b = ACROSS / 2 + 0.006;
    shape.holes.push(new THREE.Path([spot(plate, -a, -b), spot(plate, a, -b), spot(plate, a, b), spot(plate, -a, b)].map(flat)));
  }
  const deck = new THREE.ShapeGeometry(shape);
  deck.rotateX(-Math.PI / 2);
  const { position, uv } = deck.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, ...ringDeckUV(position.getX(i), position.getZ(i)));
  const laid = new THREE.Mesh(deck, m.deck);
  laid.name = 'falcon-smuggling-deck';
  zone.add(laid);

  // Each plate and the compartment under it, built in the plate's own frame: +z out across the
  // corridor toward the outer wall, +x along it toward the bow, the deck at y = 0.
  const plates = [];
  for (const plate of PLATES) {
    const frame = new THREE.Group();
    frame.position.set(...ring(plate.bearing, RC));
    frame.rotation.y = plate.bearing;
    zone.add(frame);
    const pile = heap(frame);
    const { centre, half, tank } = SMUGGLING_BAYS[plate.id];
    const [bx, bz] = centre;
    const [hx, hz] = half;
    const wide = plate.id === 'aft';
    const upper = wide ? -0.14 : 0;
    // The compartment: four walls and a floor seen from inside, ribbed down its long sides and
    // across its floor, a steel lip round its mouth and a tab at each corner the plate rests on.
    const room = heap(frame);
    room.put(m.hold, WELL, [bx, (upper - DEEP) / 2, bz], [0, 0, 0], [hx * 2, DEEP + upper, hz * 2]);
    if (wide) {
      pile.put(m.rib, chamberShoulders(centre, half), [0, upper, 0]);
      pile.put(m.hold, THROAT, [0, upper / 2, 0], [0, 0, 0], [ALONG + 0.012, -upper, ACROSS + 0.012]);
    }
    room.done(`falcon-smuggling-bay-${plate.id}`);
    for (const side of [-1, 1]) {
      for (const k of [-0.55, 0.55]) pile.put(m.rib, CUBE, [bx + k, (upper - DEEP) / 2, bz + side * (hz - 0.015)], [0, 0, 0], [0.05, DEEP + upper, 0.03]);
      pile.put(m.rib, CUBE, [bx, -DEEP * 0.45, bz + side * (hz - 0.02)], [0, 0, 0], [hx * 2, 0.05, 0.03]);
      for (const end of [-1, 1]) pile.put(m.rim, SLAT, [end * (ALONG / 2 - 0.05), -0.06, side * (ACROSS / 2 - 0.05)], [0, 0, 0], [0.1, 0.03, 0.1]);
      pile.put(m.rim, SLAT, [0, -0.022, side * (ACROSS / 2 - 0.005)], [0, 0, 0], [ALONG + 0.018, 0.036, 0.034]);
      pile.put(m.rim, SLAT, [side * (ALONG / 2 - 0.005), -0.022, 0], [0, 0, 0], [0.034, 0.036, ACROSS + 0.018]);
    }
    for (const k of [-0.25, 0.25]) pile.put(m.rib, SLAT, [0, -DEEP + 0.01, k], [0, 0, 0], [ALONG, 0.02, 0.05]);
    // Raised service runs and the small, warm portholes on the circular hatch (23, 24).
    for (const [y, r, offset] of [[-0.265, 0.029, 0.15], [-0.376, 0.02, 0.098]]) {
      const z = bz - hz + offset;
      pile.put(m.steel, CYL_SHELL, [bx, y, z], [0, 0, Math.PI / 2], [r, hx * 1.89, r]);
      for (const k of [-0.41, 0.46]) pile.put(m.tin, CLAMP, [bx + k, y, z], [0, 0, Math.PI / 2], [r * 1.45, 0.044, r * 1.45]);
    }
    if (wide) {
      const z = bz - hz + 0.11;
      const x = bx - 0.77;
      pile.put(m.cable, FINE, [x, -0.56, z], [0, 0, 0], [0.026, 0.36, 0.026]);
      pile.put(m.cable, FINE, [x + 0.095, -0.408, z], [0, 0, 1.08], [0.026, 0.22, 0.026]);
      pile.put(m.tin, CUBE, [x, -0.752, z - 0.01], [0, 0, 0], [0.098, 0.072, 0.063]);
      for (const [i, offset] of [0, 0.079, 0.14].entries()) {
        const run = new THREE.CatmullRomCurve3([
          [bx - hx + 0.10, -0.24 - offset * 0.52, z + 0.16 + offset],
          [bx - 0.57, -0.25 - offset * 0.52, z + 0.12 + offset],
          [bx - 0.29, -0.29 - offset * 0.52, z + 0.025 + offset],
          [bx + 0.52, -0.29 - offset * 0.52, z + 0.025 + offset],
          [bx + 0.72, -0.43 - offset * 0.52, z + offset],
          [bx + 0.72, -0.68 - offset * 0.52, z + offset],
        ].map((p) => new THREE.Vector3(...p)));
        pile.put(i === 1 ? m.tin : m.cable, new THREE.TubeGeometry(run, 13, 0.017, 7, false), [0, 0, 0]);
      }
    }
    const wall = bz + hz;
    pile.put(m.cable, ROUND, [bx, -1.15, wall - 0.04], [0, 0, Math.PI / 2], [0.02, 2 * hx - 0.07, 0.02]);
    pile.put(m.rim, CUBE, [bx - 0.05, -1.12, wall - 0.06], [0, 0, 0], [0.16, 0.16, 0.08]);
    pile.put(m.cap, CUBE, [bx - 0.05, -1.07, wall - 0.105], [0, 0, 0], [0.03, 0.03, 0.01]);
    compartmentHatch(pile, m, bx - 0.17, -0.76, bz - hz + 0.024, wide);
    pile.put(m.rib, CUBE, [bx, upper - 0.032, bz - hz + 0.24], [0, 0, 0], [0.74, 0.035, 0.095]);
    pile.put(m.strip, CUBE, [bx, upper - 0.053, bz - hz + 0.24], [0, 0, 0], [0.68, 0.008, 0.067]);
    const floor = -DEEP + 0.02;
    if (plate.holds === 'spice') {
      // Spice: two low stacks against the forward wall, and a pale case against the aft wall.
      for (const [x, height, z, w, h, d] of [[0.46, 0.20, -0.17, 0.4, 0.4, 0.5], [0.46, 0.20, 0.25, 0.38, 0.4, 0.36],
        [0.48, 0.54, -0.15, 0.32, 0.28, 0.42], [0.49, 0.51, 0.25, 0.31, 0.22, 0.28], [-0.59, 0.13, 0.26, 0.24, 0.26, 0.33]]) {
        const y = floor + height;
        pile.put(m.case, CUBE, [x, y, z], [0, 0, 0], [w, h, d]);
        pile.put(m.tin, CUBE, [x, y + h * 0.5, z], [0, 0, 0], [w + 0.016, 0.025, d + 0.016]);
        for (const s of [-1, 1]) {
          pile.put(m.rim, CUBE, [x - w / 2, y + h * 0.28, z + s * d * 0.29], [0, 0, 0], [0.024, 0.064, 0.039]);
          pile.put(m.steel, CUBE, [x - w / 2 - 0.011, y + h * 0.26, z + s * d * 0.29], [0, 0, 0], [0.017, 0.032, 0.025]);
        }
      }
      const [x, z] = tank;
      pile.put(m.tin, drum(0.16, 0.48, 0.03, 22), [x, floor + 0.24, z]);
      pile.put(m.rib, CYL_SHELL, [x, floor + 0.31, z], [0, 0, 0], [0.166, 0.043, 0.166]);
      pile.put(m.steel, FINE, [x, floor + 0.48, z], [0, 0, 0], [0.051, 0.04, 0.051]);
      const top = floor + 0.62;
      pile.put(m.tin, drum(0.08, 0.08, 0.01, 22), [0.49, top + 0.04, 0.25]);
      for (let i = 0; i < 7; i += 1) {
        const a = i * 0.9;
        pile.put(m.spice, new THREE.OctahedronGeometry(1, 0), [0.49 + Math.cos(a) * 0.045 * hash(i), top + 0.085, 0.25 + Math.sin(a) * 0.045 * hash(i)], [hash(i + 1) * 3, hash(i + 2) * 3, 0], [0.018, 0.026, 0.018]);
      }
    } else {
      // A crate at the forward end with a blaster on an oilcloth on top, a box of power cells and a
      // coil of cable beside it.
      pile.put(m.olive, CUBE, [0.45, floor + 0.3, 0], [0, 0.04, 0], [0.42, 0.6, 0.78]);
      const top = floor + 0.6;
      pile.put(m.cloth, CUBE, [0.44, top + 0.006, -0.04], [0, 0.1, 0], [0.36, 0.012, 0.5]);
      blaster(pile, m, [0.44, top + 0.03, -0.06], 0.25 + Math.PI / 2);
      pile.put(m.cell, CUBE, [0.45, top + 0.05, 0.28], [0, 0.3, 0], [0.2, 0.1, 0.13]);
      for (let i = 0; i < 4; i += 1) pile.put(m.cap, ROUND, [0.45 + Math.cos(0.3) * (i - 1.5) * 0.045, top + 0.105, 0.28 - Math.sin(0.3) * (i - 1.5) * 0.045], [0, 0, 0], [0.016, 0.012, 0.016]);
      pile.put(m.cable, new THREE.TorusGeometry(1, 0.13, 6, 20), [0.33, floor + 0.015, 0.33], [Math.PI / 2, 0, 0], [0.12, 0.12, 0.1]);
      pile.put(m.cable, new THREE.TorusGeometry(1, 0.13, 6, 20), [0.34, floor + 0.04, 0.34], [Math.PI / 2, 0, 0.4], [0.1, 0.1, 0.1]);
    }
    pile.done();
    // The light in the slits round the plate, on the tops of the walls just under the deck: it
    // shows only from below, once the plate is shut over the owner.
    const slits = new THREE.Group();
    for (const side of [-1, 1]) {
      const long = new THREE.Mesh(new THREE.PlaneGeometry(ALONG, 0.025), m.slit);
      long.position.set(0, -0.016, side * (ACROSS / 2 + 0.004));
      long.rotation.y = side > 0 ? Math.PI : 0;
      slits.add(long);
      const short = new THREE.Mesh(new THREE.PlaneGeometry(ACROSS, 0.025), m.slit);
      short.position.set(side * (ALONG / 2 + 0.004), -0.016, 0);
      short.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      slits.add(short);
    }
    frame.add(slits);
    // What is pointed at: the open mouth from the deck to step down, the rim on the corridor's side
    // from below to climb out, and the compartment below the deck to crouch and hide, the whole of
    // it down from below the lowered eye, since standing in it the head cannot bow far enough to see
    // its floor. Each is there only while it can be used.
    const target = (name, size, at, parent = frame) => {
      const hit = new THREE.Mesh(CUBE, m.hit);
      hit.name = name;
      hit.scale.set(...size);
      hit.position.set(...at);
      parent.add(hit);
      return hit;
    };
    const down = target(`smuggling-down-${plate.id}`, [ALONG - 0.1, 0.3, ACROSS - 0.1], [0, -0.3, 0]);
    const up = target(`smuggling-up-${plate.id}`, [ALONG - 0.2, 0.2, 0.16], [0, -0.05, ACROSS / 2 - 0.06]);
    const hide = target(`smuggling-hide-${plate.id}`, [hx * 2 - 0.24, DEEP - 0.5, hz * 2 - 0.24], [bx, -DEEP + (DEEP - 0.5) / 2, bz]);
    // The plate, on a hinge along its inner edge, a slit short of the hole all round: its top is the
    // deck's, its edges and underside bare steel, stiffened, with a grip to pull it shut from below.
    // It is pointed at by a lid that turns with it, there from the deck and while hiding under it,
    // and not to someone standing below, whose way out over the rim it would otherwise screen.
    const hinge = new THREE.Group();
    hinge.name = `smuggling-hinge-${plate.id}`;
    hinge.position.set(0, 0, -ACROSS / 2);
    frame.add(hinge);
    const lid = target(`smuggling-plate-${plate.id}`, [ALONG - SLIT * 2, 0.06, ACROSS - SLIT * 2], [0, -0.02, ACROSS / 2], hinge);
    hinge.add(new THREE.Mesh(plateTop(plate), m.deck));
    const slab = new THREE.Mesh(eased(ALONG - SLIT * 2, 0.012, ACROSS - SLIT * 2), m.edge);
    slab.position.set(0, -0.007, ACROSS / 2);
    hinge.add(slab);
    const under = new THREE.Mesh(new THREE.PlaneGeometry(ALONG - SLIT * 2 - 0.008, ACROSS - SLIT * 2 - 0.008).rotateX(Math.PI / 2), m.under);
    under.position.set(0, -0.0135, ACROSS / 2);
    hinge.add(under);
    for (const k of [-0.42, 0, 0.42]) {
      const strut = new THREE.Mesh(eased(0.035, 0.015, ACROSS - 0.22), m.rib);
      strut.position.set(k, -0.020, ACROSS / 2);
      hinge.add(strut);
    }
    const grip = new THREE.Mesh(eased(0.2, 0.025, 0.03), m.steel);
    grip.position.set(-0.2, -0.036, ACROSS / 2 + 0.1);
    hinge.add(grip);
    plates.push({ ...plate, hinge, lid, down, up, hide, slits, click: 0, holed: false, open: 0, target: false });
  }

  // The compartments share one point light, placed beneath the active bay's strip fixture.
  const light = new THREE.PointLight('#DAD4BF', 0, 2.25, 1.6);
  light.position.set(...ring(MID, RC, -0.9));
  zone.add(light);
  // The pipe run along the inner wall over the stretch, crossing over the compartments' doorway
  // under the lamp: two pipes and a square conduit on clamps, a little proud of the pads.
  pipeRun(zone, m);
  FLOOR.holes.length = 0;
  const own = { plates, light, feet: null, dims, slit: m.slit, dark: 0, active: plates[0], hiding: null, last: null };
  for (const plate of plates) pose(plate, null, null);
  // The holds' own shade (shade.js), and the pipes over the stretch; the loose plates lift.
  occlude(zone, { skip: plates.map((plate) => plate.hinge) });
  cheaperLamps(...Object.values(zones));
  return own;
}

// Whether the owner's feet are down in a compartment, and which.
const downIn = (own) => (own?.feet && own.feet.y < BELOW ? own.plates.find((plate) => within(inside(plate), own.feet.x, own.feet.z) || within(plate.hole, own.feet.x, own.feet.z)) ?? null : null);

const standingOnPlate = ({ feet }, plate) => feet && feet.y > BELOW
  && plate.open < 0.01 && within(plate.hole, feet.x, feet.z);

// The plate rises off its tabs, then tilts. Each interaction follows its own opening.
function pose(plate, here, hiding) {
  const rise = Math.min(1, plate.open / 0.2);
  const swing = ease(Math.max(0, (plate.open - 0.15) / 0.85));
  plate.hinge.position.y = LIFT * rise;
  plate.hinge.rotation.x = -SWING * swing;
  const wide = plate.open > 0.85;
  plate.lid.visible = !here || hiding === plate;
  plate.down.visible = wide && !here;
  plate.up.visible = wide && here === plate && hiding !== plate;
  plate.hide.visible = here === plate;
}

// Keep the plate still while the owner is on it or walking in the bay underneath.
function work(own, i, state) {
  const plate = own?.plates?.[i];
  if (!plate || state.count === plate.click) return;
  plate.click = state.count;
  if (standingOnPlate(own, plate) || (downIn(own) === plate && !own.hiding && plate.target)) return;
  plate.target = !plate.target;
  own.active = plate;
}

function plateTip(own, i) {
  const plate = own?.plates?.[i];
  if (!plate) return 'Loose deck plate: lift';
  const up = plate.target || plate.open > 0.5;
  if (downIn(own) === plate) return up ? 'Deck plate: crouch to pull it shut' : 'Deck plate: push it open';
  if (standingOnPlate(own, plate)) return 'Step off the deck plate to lift it';
  return up ? 'Deck plate: drop it shut' : 'Loose deck plate: lift';
}

export const controls = PLATES.flatMap((plate, i) => [
  {
    id: `smuggling-${plate.id}`,
    part: `smuggling-plate-${plate.id}`,
    kind: 'panel',
    label: 'Loose deck plate: lift',
    tip: (own) => plateTip(own, i),
    seconds: 0.4,
    move: (p, own, state) => work(own, i, state),
  },
  {
    id: `smuggling-${plate.id}-down`,
    part: `smuggling-down-${plate.id}`,
    kind: 'ladder',
    act: 'go',
    label: `Smuggling hold, ${plate.name}: step down into it`,
    to: { at: downAt(plate), facing: plate.bearing - Math.PI / 2, seconds: 1.8, how: 'climb' },
  },
  {
    id: `smuggling-${plate.id}-up`,
    part: `smuggling-up-${plate.id}`,
    kind: 'ladder',
    act: 'go',
    label: 'Climb out onto the deck',
    to: { at: upAt(plate), facing: plate.bearing, seconds: 1.8, how: 'climb', from: (() => { const [x, z] = spot(plate, 0, ACROSS / 2 - 0.25); return [x, -0.45, z]; })() },
  },
  {
    id: `smuggling-${plate.id}-hide`,
    part: `smuggling-hide-${plate.id}`,
    kind: 'seat',
    act: 'sit',
    label: 'Crouch down and hide under the deck plate',
    seat: { ...hideAt(plate), stand: downAt(plate) },
  },
]);

// Hiding shuts the active plate. Standing up opens it again and restores the exit.
export function idle(t, own, drive = {}) {
  if (!own?.plates) return;
  own.feet = drive.feet ?? null;
  const step = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const here = downIn(own);
  const hiding = drive.seated ? here : null;
  if (own.hiding && own.hiding !== hiding) own.hiding.target = true;
  if (hiding && own.hiding !== hiding) hiding.target = false;
  own.hiding = hiding;
  for (const plate of own.plates) {
    plate.open = Math.min(1, Math.max(0, plate.open + (plate.target ? 1 : -1) * (step / SECONDS)));
    const up = plate.target || plate.open > 0.01;
    if (up !== plate.holed) {
      if (up) FLOOR.holes.push(plate.hole);
      else FLOOR.holes.splice(FLOOR.holes.indexOf(plate.hole), 1);
      plate.holed = up;
    }
    pose(plate, here, hiding);
  }
  const lit = here ?? own.active;
  const [x, z] = spot(lit, -0.36, 0.25);
  own.light.position.set(x, -0.41, z);
  const shut = here ? 1 - Math.min(1, here.open * 4) : 0;
  own.dark += (shut - own.dark) * 0.15;
  const k = 1 - 0.8 * own.dark;
  for (const { material, base } of own.dims) material.color.copy(base).multiplyScalar(k);
  own.slit.opacity = 0.5 * own.dark;
  for (const plate of own.plates) plate.slits.visible = plate === here && own.dark > 0.02;
  const on = here ? 1 : Math.min(1, lit.open * 2);
  own.light.intensity = (1.16 + 0.52 * own.dark) * on * (0.97 + 0.03 * Math.sin(t * 7.3));
}
