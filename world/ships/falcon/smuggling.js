// The smuggling holds: two compartments hidden under the deck of the ring corridor, forward of the
// cockpit's tube (plan.js, LAYOUT.smuggling), each under a wide deck plate that looks like any other
// (frames 21 to 24). Worked, the two plates rise together a little and tilt up at a shallow angle on
// their hinges by the inner wall, and the compartments show, their rims lit from below by lamp
// strips under the deck and a group of round lamps on the inner wall: spice crates in the aft one,
// a blaster with its kit in the forward one. Each is deep enough to stand in with head and
// shoulders above the deck, as the crew do in the film. Pointing into an open compartment steps
// down into it, and pointing at its rim from below climbs back out (act 'go'). Down in one, the
// owner can crouch to hide (act 'sit'): the plates are pulled shut overhead and it goes dark but for
// its lamps and the corridor's light in the slits round the plate; standing up pushes them open
// again. While the plates are up the feet keep off their holes.
//
// This file lays the corridor's deck over that stretch itself, with the plates let into it, so
// the deck and the plates match (ringDeckUV). The walls and the ceiling over it are the corridor's.
//
// Everything is in the room's coordinates (plan.js): metres at true size, the corridor's deck at
// y = 0, the saucer's middle at the origin, bearings atan2(x, z).
import { surfaces } from './kit.js';
import { ringDeckUV } from './ramp.js';
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { within } from '../../floorplan.js';
import { RING, ring, SMUGGLING, PLATES, SMUGGLING_FLOOR, plateSpot, compartmentFloor, downAt, upAt, hideAt } from './plan.js';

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
    pen.fillStyle = '#C9A227';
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

// The plate's underside: bare grey steel with a cross of stiffeners stencilled on and a warning
// band along its free edge, so it reads lifted against the dark hole (21).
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
    pen.fillStyle = '#C9A227';
    for (let x = -h; x < w; x += 16) {
      pen.beginPath();
      pen.moveTo(x, h);
      pen.lineTo(x + 8, h);
      pen.lineTo(x + 16, h - 8);
      pen.lineTo(x + 8, h - 8);
      pen.fill();
    }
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
      dummy.scale.set(...size);
      dummy.updateMatrix();
      const piece = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(dummy.matrix);
      if (!piles.has(material)) piles.set(material, []);
      piles.get(material).push(piece);
    },
    done() {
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
        parent.add(new THREE.Mesh(geometry, material));
      }
    },
  };
}

const CUBE = new THREE.BoxGeometry(1, 1, 1);
const ROUND = new THREE.CylinderGeometry(1, 1, 1, 10);
const FINE = new THREE.CylinderGeometry(1, 1, 1, 6);
const RIM = new THREE.RingGeometry(0.6, 1, 12);
const DISC = new THREE.CircleGeometry(1, 10);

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

// A smooth deck plate sits between the slotted grilles (21, 22).
function plateTop() {
  const [a, b] = [ALONG / 2 - SLIT, ACROSS / 2 - SLIT];
  const corners = [[-a, b], [a, b], [a, -b], [-a, -b]];
  const position = [];
  const uv = [];
  for (const k of [0, 1, 2, 0, 2, 3]) {
    const [u, v] = corners[k];
    position.push(u, 0, v + ACROSS / 2);
    uv.push(u / ALONG + 0.5, v / ACROSS + 0.5);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [0, 1, 0]).flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

export function build({ zones }) {
  const zone = zones.ring;
  const shared = surfaces();
  const m = {
    deck: shared.grating,
    plate: std('#FFFFFF', { rough: 0.62, metal: 0.33 }),
    under: std('#C7C6C2', { rough: 0.74, metal: 0.24, emissive: '#777C83', ei: 0.09 }),
    edge: std('#96989A', { rough: 0.62, metal: 0.35 }),
    rim: shared.frame.clone(),
    hold: std('#FFFFFF', { rough: 0.85, metal: 0.25, side: THREE.BackSide }),
    rib: std('#55585D', { rough: 0.7, metal: 0.4 }),
    olive: std('#B1AC9E', { rough: 0.75, metal: 0.15 }),
    rust: std('#ABA29A', { rough: 0.75, metal: 0.15 }),
    case: std('#666965', { rough: 0.69, metal: 0.12 }),
    tin: std('#8A8C8E', { rough: 0.5, metal: 0.6 }),
    spice: std('#82929D', { rough: 0.6, metal: 0.1 }),
    cloth: std('#5A2721', { rough: 1 }),
    gun: std('#42464C', { rough: 0.47, metal: 0.51 }),
    steel: shared.grip.clone(),
    grip: std('#4A3A2E', { rough: 0.8 }),
    cell: std('#9A9DA2', { rough: 0.4, metal: 0.6 }),
    cap: std('#B5552F', { rough: 0.6 }),
    cable: std('#1A1A1C', { rough: 0.7 }),
    strip: basic('#8795A6'),
    ring: basic('#C6D2B1'),
    socket: std('#1E1F21', { rough: 0.6, metal: 0.3 }),
    slit: basic('#FFF1D6', { opacity: 0, additive: true }),
    hit: new THREE.MeshBasicMaterial({ visible: false }),
  };
  m.under.map = plateUnder();
  m.under.emissiveMap = m.under.map;
  m.plate.map = canvasTex(192, 128, (pen, w, h) => {
    pen.fillStyle = '#53575D';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#686D73';
    pen.fillRect(5, 5, w - 10, h - 10);
    for (let i = 0; i < 150; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(38,41,44,0.12)' : 'rgba(193,197,198,0.15)';
      pen.fillRect(w * hash(i + 22), h * hash(i + 104), 1 + 9 * hash(i + 42), 1);
    }
    pen.fillStyle = '#393C40';
    pen.fillRect(w * 0.34, h * 0.12, w * 0.32, h * 0.066);
    pen.fillStyle = '#808991';
    pen.fillRect(w * 0.36, h * 0.121, w * 0.28, h * 0.025);
  });
  m.olive.map = crateSide('#5F6343', '#E2DCC4');
  m.rust.map = crateSide('#7A4B2E', '#EDE2C8');
  m.hold.map = holdWall();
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
    // The compartment: four walls and a floor seen from inside, ribbed down its long sides and
    // across its floor, a steel lip round its mouth and a tab at each corner the plate rests on.
    pile.put(m.hold, WELL, [0, -DEEP / 2, 0], [0, 0, 0], [ALONG + 0.012, DEEP, ACROSS + 0.012]);
    for (const side of [-1, 1]) {
      for (const k of [-0.36, 0, 0.36]) pile.put(m.rib, CUBE, [k, -DEEP / 2, side * (ACROSS / 2 - 0.015)], [0, 0, 0], [0.05, DEEP, 0.03]);
      pile.put(m.rib, CUBE, [0, -DEEP * 0.45, side * (ACROSS / 2 - 0.02)], [0, 0, 0], [ALONG, 0.05, 0.03]);
      for (const end of [-1, 1]) pile.put(m.rim, CUBE, [end * (ALONG / 2 - 0.05), -0.06, side * (ACROSS / 2 - 0.05)], [0, 0, 0], [0.1, 0.03, 0.1]);
      pile.put(m.rim, CUBE, [0, -0.022, side * (ACROSS / 2 - 0.009)], [0, 0, 0], [ALONG, 0.036, 0.016]);
      pile.put(m.rim, CUBE, [side * (ALONG / 2 - 0.009), -0.022, 0], [0, 0, 0], [0.016, 0.036, ACROSS]);
      // The rim lit from below: a lamp strip under the lip down each long side and across each end,
      // shining up the walls to the mouth (22, 24).
      pile.put(m.strip, CUBE, [0, -0.088, side * (ACROSS / 2 - 0.022)], [0, 0, 0], [ALONG - 0.16, 0.011, 0.012]);
      pile.put(m.strip, CUBE, [side * (ALONG / 2 - 0.022), -0.088, 0], [0, 0, 0], [0.012, 0.011, ACROSS - 0.16]);
    }
    for (const k of [-0.25, 0.25]) pile.put(m.rib, CUBE, [0, -DEEP + 0.01, k], [0, 0, 0], [ALONG, 0.02, 0.05]);
    // Pipes along the inner wall, a conduit along the outer one with its junction box, and the group
    // of three round lamps on the inner wall (23).
    for (const [y, r] of [[-0.42, 0.03], [-0.52, 0.022]]) pile.put(m.steel, ROUND, [0, y, -ACROSS / 2 + 0.06], [0, 0, Math.PI / 2], [r, ALONG - 0.02, r]);
    pile.put(m.cable, ROUND, [0, -1.15, ACROSS / 2 - 0.05], [0, 0, Math.PI / 2], [0.02, ALONG - 0.02, 0.02]);
    pile.put(m.rim, CUBE, [-0.05, -1.12, ACROSS / 2 - 0.06], [0, 0, 0], [0.16, 0.16, 0.08]);
    pile.put(m.cap, CUBE, [-0.05, -1.07, ACROSS / 2 - 0.105], [0, 0, 0], [0.03, 0.03, 0.01]);
    pile.put(m.rim, CUBE, [-0.32, -0.3, -ACROSS / 2 + 0.012], [0, 0, 0], [0.5, 0.16, 0.012]);
    for (const k of [-1, 0, 1]) {
      pile.put(m.socket, DISC, [-0.32 + k * 0.15, -0.3, -ACROSS / 2 + 0.02], [0, 0, 0], [0.055, 0.055, 1]);
      pile.put(m.ring, RIM, [-0.32 + k * 0.15, -0.3, -ACROSS / 2 + 0.022], [0, 0, 0], [0.055, 0.055, 1]);
    }
    const floor = -DEEP + 0.02;
    if (plate.holds === 'spice') {
      // Spice: two low stacks against the forward wall, and a pale case against the aft wall.
      pile.put(m.olive, CUBE, [0.46, floor + 0.2, -0.17], [0, 0.05, 0], [0.4, 0.4, 0.5]);
      pile.put(m.rust, CUBE, [0.46, floor + 0.2, 0.25], [0, -0.06, 0], [0.38, 0.4, 0.36]);
      pile.put(m.olive, CUBE, [0.48, floor + 0.55, -0.15], [0, 0.08, 0], [0.32, 0.30, 0.42]);
      pile.put(m.rust, CUBE, [0.49, floor + 0.51, 0.25], [0, -0.1, 0], [0.31, 0.22, 0.28]);
      pile.put(m.case, CUBE, [-0.59, floor + 0.13, 0.26], [0, 0.08, 0], [0.24, 0.26, 0.33]);
      pile.put(m.rim, CUBE, [-0.59, floor + 0.265, 0.26], [0, 0.08, 0], [0.18, 0.012, 0.04]);
      const top = floor + 0.62;
      pile.put(m.tin, ROUND, [0.49, top + 0.04, 0.25], [0, 0, 0], [0.08, 0.08, 0.08]);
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
      pile.put(m.cable, new THREE.TorusGeometry(1, 0.13, 5, 14), [0.33, floor + 0.015, 0.33], [Math.PI / 2, 0, 0], [0.12, 0.12, 0.1]);
      pile.put(m.cable, new THREE.TorusGeometry(1, 0.13, 5, 14), [0.34, floor + 0.04, 0.34], [Math.PI / 2, 0, 0.4], [0.1, 0.1, 0.1]);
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
    // it, since standing in it the head cannot bow far enough to see its floor. Each is there only
    // while it can be used.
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
    const hide = target(`smuggling-hide-${plate.id}`, [ALONG - 0.24, DEEP - 0.25, ACROSS - 0.24], [0, -DEEP + (DEEP - 0.25) / 2, 0]);
    // The plate, on a hinge along its inner edge, a slit short of the hole all round: its top is the
    // deck's, its edges and underside bare steel, stiffened, with a grip to pull it shut from below.
    // It is pointed at by a lid that turns with it, there from the deck and while hiding under it,
    // and not to someone standing below, whose way out over the rim it would otherwise screen.
    const hinge = new THREE.Group();
    hinge.name = `smuggling-hinge-${plate.id}`;
    hinge.position.set(0, 0, -ACROSS / 2);
    frame.add(hinge);
    const lid = target(`smuggling-plate-${plate.id}`, [ALONG - SLIT * 2, 0.06, ACROSS - SLIT * 2], [0, -0.02, ACROSS / 2], hinge);
    hinge.add(new THREE.Mesh(plateTop(), m.plate));
    const slab = new THREE.Mesh(CUBE, [m.edge, m.edge, m.edge, m.under, m.edge, m.edge]);
    slab.scale.set(ALONG - SLIT * 2, 0.012, ACROSS - SLIT * 2);
    slab.position.set(0, -0.007, ACROSS / 2);
    hinge.add(slab);
    for (const k of [-0.42, 0, 0.42]) {
      const strut = new THREE.Mesh(CUBE, m.rib);
      strut.scale.set(0.035, 0.015, ACROSS - 0.22);
      strut.position.set(k, -0.020, ACROSS / 2);
      hinge.add(strut);
    }
    const grip = new THREE.Mesh(CUBE, m.steel);
    grip.scale.set(0.2, 0.025, 0.03);
    grip.position.set(-0.2, -0.036, ACROSS / 2 + 0.1);
    hinge.add(grip);
    plates.push({ ...plate, hinge, lid, down, up, hide, slits, click: 0, holed: false });
  }

  // The compartments' light: one, in the compartment the owner is in or the aft one, showing only
  // while the plates are up or the owner is down in one; and a soft glow over each lit rim.
  const light = new THREE.PointLight('#DAD4BF', 0, 2.25, 1.6);
  light.position.set(...ring(MID, RC, -0.9));
  zone.add(light);
  const halos = PLATES.map((plate) => {
    const [x, z] = spot(plate, 0, 0);
    return glow(zone, '#D6C8AC', 0.78, x, -0.38, z, 0);
  });
  FLOOR.holes.length = 0;
  const own = { plates, light, halos, feet: null, dims, slit: m.slit, dark: 0, open: 0, target: false, hiding: false, last: null };
  for (const plate of plates) pose(plate, own);
  return own;
}

// Whether the owner's feet are down in a compartment, and which.
const downIn = (own) => (own?.feet && own.feet.y < BELOW ? own.plates.find((plate) => within(inside(plate), own.feet.x, own.feet.z) || within(plate.hole, own.feet.x, own.feet.z)) ?? null : null);

const standingOnPlate = ({ feet, open, plates }) => feet && feet.y > BELOW && open < 0.01
  && plates.some((plate) => within(plate.hole, feet.x, feet.z));

// A plate as far up as the plates are: it rises off its tabs first, then tilts up on its hinge. The
// ways to climb and to hide are shown only while they can be used: down while the plates are up
// and the owner is on the deck, up while they are up and the owner stands below, and hiding while
// the owner is down in this one. The plate itself is pointed at from the deck and while hiding.
function pose(plate, own) {
  const rise = Math.min(1, own.open / 0.2);
  const swing = ease(Math.max(0, (own.open - 0.15) / 0.85));
  plate.hinge.position.y = LIFT * rise;
  plate.hinge.rotation.x = -SWING * swing;
  const below = !!own.feet && own.feet.y < BELOW;
  const wide = own.open > 0.85;
  plate.lid.visible = !below || own.hiding;
  plate.down.visible = wide && !below;
  plate.up.visible = wide && below && !own.hiding;
  plate.hide.visible = below && downIn(own) === plate;
}

// A click sends both plates the other way, but not up while the owner stands on one, nor down on
// the owner standing below with head and shoulders through the hole: to be shut in they crouch.
function work(own, i, state) {
  const plate = own?.plates?.[i];
  if (!plate || state.count === plate.click) return;
  plate.click = state.count;
  const feet = own.feet;
  const standingIn = feet && feet.y < BELOW && !own.hiding && own.target;
  if (!standingOnPlate(own) && !standingIn) own.target = !own.target;
}

// What a plate is called, from where the owner is and which way the plates are.
function plateTip(own) {
  if (!own?.plates) return 'Loose deck plates: lift';
  const up = own.target || own.open > 0.5;
  if (downIn(own)) return up ? 'Deck plates: crouch down to pull them shut over you' : 'Deck plates: push them open';
  if (standingOnPlate(own)) return 'Step off the deck plate to lift it';
  return up ? 'Deck plates: drop them shut' : 'Loose deck plates: lift';
}

export const controls = PLATES.flatMap((plate, i) => [
  {
    id: `smuggling-${plate.id}`,
    part: `smuggling-plate-${plate.id}`,
    kind: 'panel',
    label: 'Loose deck plates: lift',
    tip: plateTip,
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
    label: 'Crouch down and hide, the plates pulled shut over you',
    seat: { ...hideAt(plate), stand: downAt(plate) },
  },
]);

// Every frame: the plates go the way they were last sent; crouching to hide shuts them and standing
// up again opens them; while they are up, or going up, the feet keep off their holes; the ways to
// climb and hide are shown as they can be used; the lamps come up with the plates and with the
// owner below; and down in a compartment with the plates shut it is dark but for its lamps and the
// slits.
export function idle(t, own, drive = {}) {
  if (!own?.plates) return;
  own.feet = drive.feet ?? null;
  const step = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  const here = downIn(own);
  const hiding = !!drive.seated && !!here;
  if (hiding && !own.hiding) own.target = false;
  if (!hiding && own.hiding) own.target = true;
  own.hiding = hiding;
  own.open = Math.min(1, Math.max(0, own.open + (own.target ? 1 : -1) * (step / SECONDS)));
  const up = own.target || own.open > 0.01;
  for (const plate of own.plates) {
    if (up !== plate.holed) {
      if (up) FLOOR.holes.push(plate.hole);
      else FLOOR.holes.splice(FLOOR.holes.indexOf(plate.hole), 1);
      plate.holed = up;
    }
    pose(plate, own);
  }
  const lit = here ?? own.plates[0];
  const [x, z] = spot(lit, -0.36, 0.25);
  own.light.position.set(x, -0.41, z);
  const shut = here ? 1 - Math.min(1, own.open * 4) : 0;
  own.dark += (shut - own.dark) * 0.15;
  const k = 1 - 0.8 * own.dark;
  for (const { material, base } of own.dims) material.color.copy(base).multiplyScalar(k);
  own.slit.opacity = 0.5 * own.dark;
  for (const plate of own.plates) plate.slits.visible = plate === here && own.dark > 0.02;
  const on = Math.max(Math.min(1, own.open * 2), here ? 1 : 0);
  own.light.intensity = (0.57 + 0.68 * own.dark) * on * (0.97 + 0.03 * Math.sin(t * 7.3));
  for (const halo of own.halos) halo.material.opacity = 0.035 * Math.min(1, own.open * 2) * (1 - own.dark);
}
