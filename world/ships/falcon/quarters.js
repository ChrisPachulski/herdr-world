// The crew bunks, the engine room and the hyperdrive access bay, off the outer wall of the ring
// corridor aft (plan.js QUARTERS, LAYOUT.bunks and LAYOUT.engine).
//
// The bunks (33): a low, dim cabin to port aft. The berths are recessed into its back wall, two
// tiers of two, each a padded alcove under the slope of the hull with a round lamp fitting in its
// back wall over the pillow and a small black readout of two red digits by its mouth. A row of
// lockers, a fold-down table with what the crew leave lying about, and a curtain drawn half across
// one berth. The curtain draws, the middle locker opens, the lower port berth can be sat on, and
// each berth's lamp switches on and off.
//
// The engine room: dead astern, the hyperdrive's drum lying on its cradles against the aft
// bulkhead between two tanks, banded in dirty off-white and rust, glowing amber through the vent
// slots round its middle and brighter in flight; crowded with pipework overhead, down the walls
// and across the bulkhead, ribbed hoses and cable runs, and the gauge panel over its desk. Cold
// light, red and amber tell-tales. Off its port side is the hyperdrive access bay (32): a wall of
// crowded machinery modules, a red pipe and a coiled ribbed hose running up beside the access
// panel, cables looping out of it, a second panel hanging open on its wiring, a work lamp over
// it, tools on the wall and the floor. Worked on, the motivator throws sparks and the lamp jumps
// with them.
//
// Each room has a red lamp over the inside of its door that pulses while a session waits on the
// owner, as the cockpit's alarm does; nothing sounds.
//
// Everything is in the room's coordinates (plan.js). Each room is built in a frame of its own: its
// origin on the corridor's outer wall at the room's bearing, +z straight out from the saucer's
// middle, +x along the wall toward a higher bearing, the deck at y = 0. The areas and doorways are
// plan.js's (AREAS.quarters, DOORWAYS.quarters).
import { bin, blinkStatus, junction, mesh, ribbedHose, soilAtFloor, surfaces } from './kit.js';
import { THREE, std, basic, canvasTex, glow, sign } from '../../../storyboard/rig.js';
import { RING, QUARTERS, ring, roomPoint, roomYaw } from './plan.js';

const TAU = Math.PI * 2;
const R1 = RING.r1;                                 // the corridor's outer wall, where both rooms open
const FRONT = QUARTERS.front;                       // the wall's thickness: each room starts this far out from it
// The two rooms, each in its own frame: how far out from the wall it goes, half its width, its
// ceiling (the bunks' comes down to `low` over the berths), and its door's half width and lintel.
// The bay opens off the engine room's port wall.
const BUNKS = QUARTERS.bunks;
const ENGINE = QUARTERS.engine;
const BAY = QUARTERS.bay;
const CORE = QUARTERS.core;                         // the hyperdrive's drum, in the engine room's frame
const TANKS = QUARTERS.tanks;
// The access panel's opening in the bay's back wall, and how deep the hollow behind it goes.
const HATCH = { z0: 1.3, z1: 2.1, y0: 0.82, y1: 1.58, deep: 0.36 };
const SPARKS = 110;                                 // sparks in one burst
const BURST = 1.8;                                  // seconds a burst lasts
const CORE_LIGHT = 2.8;                             // the core's light, at rest
const WORK = 3.2;                                   // the work lamp's light, at rest
const READING = 1.2;                                // combined output of the four berth lamps
const ALARM = new THREE.Color('#FF2A1A');
const DARK = new THREE.Color('#3A0E0A');

// The red lamp over the inside of a room's door, dark until a session waits on the owner.
function alarmLamp(frame, room) {
  const lamp = new THREE.Mesh(CUBE, basic('#3A0E0A'));
  lamp.scale.set(0.26, 0.08, 0.05);
  lamp.position.set(0, room.lintel + 0.08, FRONT + 0.03);
  frame.add(lamp);
  return lamp;
}

const hash = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const ease = (p) => p * p * (3 - 2 * p);
const point = roomPoint;
const B = BUNKS.bearing;
const E = ENGINE.bearing;

///////////////
// Surfaces
///////////////

const tiled = (texture, x = 1, y = 1) => {
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(x, y);
  return texture;
};

// Deck plating, one metre to the tile: plates half a metre square, seams, rivets and wear.
function deckTile(base) {
  return tiled(canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i += 1) {
      pen.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + 0.04 * hash(i + 7)})`;
      pen.fillRect(hash(i + 1) * w, hash(i + 2) * h, 6 + 30 * hash(i + 3), 2 + 6 * hash(i + 4));
    }
    pen.fillStyle = '#34363A';
    for (const k of [0, 0.5]) {
      pen.fillRect(k * w, 0, 3, h);
      pen.fillRect(0, k * h, w, 3);
    }
    pen.fillStyle = '#9A9DA2';
    for (let i = 0; i < 4; i += 1) {
      for (const [x, y] of [[8, 8], [120, 8], [8, 120], [120, 120]]) {
        pen.beginPath();
        pen.arc(x + (i % 2) * 128, y + Math.floor(i / 2) * 128, 2.4, 0, TAU);
        pen.fill();
      }
    }
  }));
}

// Machinery plating for the engine room's walls, one metre square: dark panels, bolts, a vent
// grille and a cable run.
function machinery() {
  return tiled(canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#4E5156';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#5C6065';
    pen.fillRect(8, 8, 112, 240);
    pen.fillRect(136, 8, 112, 108);
    pen.fillStyle = '#2C2E31';
    for (let i = 0; i < 9; i += 1) pen.fillRect(146, 132 + i * 12, 92, 5);
    pen.fillStyle = '#3A3C40';
    pen.fillRect(20, 30, 88, 10);
    pen.fillRect(20, 200, 88, 10);
    pen.fillStyle = '#8E2B22';
    pen.fillRect(60, 48, 8, 144);
    pen.fillStyle = '#9A9DA2';
    for (const [x, y] of [[14, 14], [114, 14], [14, 242], [114, 242], [142, 14], [242, 14], [142, 110], [242, 110]]) {
      pen.beginPath();
      pen.arc(x, y, 3, 0, TAU);
      pen.fill();
    }
  }));
}

// The aft bulkhead behind the core: a grille of slots, dark, and the light that shows through.
function grille(lit) {
  return tiled(canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = lit ? '#000000' : '#3C3F44';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i += 1) {
      pen.fillStyle = lit ? '#B8742E' : '#15171A';
      pen.fillRect(8, 6 + i * 16, w - 16, 7);
    }
  }));
}

// The drum's skin, round it: dirty off-white plates with rust in their seams and streaks.
function drumSkin() {
  return canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = '#A8ACAC';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i += 1) {
      pen.fillStyle = `rgba(${90 + 30 * hash(i + 3)},${80 + 20 * hash(i + 4)},60,0.18)`;
      pen.fillRect((i * w) / 8, 0, w / 8 - 2, h);
      pen.fillStyle = '#6E4A34';
      pen.fillRect((i * w) / 8 - 1, 0, 3, h);
    }
    for (let i = 0; i < 40; i += 1) {
      pen.fillStyle = `rgba(122,74,48,${0.15 + 0.3 * hash(i + 20)})`;
      pen.fillRect(hash(i + 30) * w, hash(i + 40) * h, 2 + 4 * hash(i + 50), 10 + 50 * hash(i + 60));
    }
  });
}

// The vent slots round the drum's middle: amber light through a dark grille, clear between.
function slots() {
  return canvasTex(512, 64, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = '#1C1A18';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i += 1) {
      const g = pen.createLinearGradient(0, 8, 0, h - 8);
      g.addColorStop(0, '#FF8A2A');
      g.addColorStop(0.5, '#FFE2A6');
      g.addColorStop(1, '#FF8A2A');
      pen.fillStyle = g;
      pen.fillRect((i * w) / 32 + 3, 8, w / 32 - 7, h - 16);
    }
  });
}

// A locker door: grey-green metal, vents at the top and the foot, a handle and a number.
function lockerDoor() {
  return canvasTex(96, 360, (pen, w, h) => {
    pen.fillStyle = '#69736B';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#3F4640';
    pen.lineWidth = 4;
    pen.strokeRect(4, 4, w - 8, h - 8);
    pen.fillStyle = '#2B302C';
    for (let i = 0; i < 5; i += 1) {
      pen.fillRect(20, 24 + i * 9, w - 40, 4);
      pen.fillRect(20, h - 70 + i * 9, w - 40, 4);
    }
    pen.fillStyle = '#B9BCB2';
    pen.fillRect(w - 26, h / 2 - 22, 8, 44);
  });
}

// The access panel: plate steel with a band of warning stripes, bolts and a stencilled tag.
function accessPlate() {
  return canvasTex(160, 152, (pen, w, h) => {
    pen.fillStyle = '#7E8287';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#C9A227';
    pen.fillRect(0, 0, w, 18);
    pen.fillStyle = '#1B1B1B';
    for (let i = 0; i < 12; i += 1) pen.fillRect(i * 16, 0, 8, 18);
    pen.fillStyle = '#5A5E63';
    pen.fillRect(20, 40, w - 40, h - 64);
    pen.fillStyle = '#ABAEB2';
    for (const [x, y] of [[10, 30], [w - 10, 30], [10, h - 10], [w - 10, h - 10]]) {
      pen.beginPath();
      pen.arc(x, y, 4, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = '#E4DFCF';
    for (let i = 0; i < 6; i += 1) pen.fillRect(34 + i * 16, 60, 9, 4);
    pen.fillRect(34, 72, 90, 4);
    pen.fillStyle = '#B5552F';
    pen.fillRect(34, 92, 40, 30);
  });
}

// The engineering panel's face: gauges with their needles, rows of lamps and a strip readout.
function gauges(pen, w, h) {
  pen.fillStyle = '#26282B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#4A4D52';
  pen.lineWidth = 6;
  pen.strokeRect(3, 3, w - 6, h - 6);
  const dial = (x, y, r, a) => {
    pen.fillStyle = '#D9D2BC';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#1B1B1B';
    pen.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      const k = Math.PI * 0.8 + (i / 8) * Math.PI * 1.4;
      pen.beginPath();
      pen.moveTo(x + Math.cos(k) * r * 0.78, y + Math.sin(k) * r * 0.78);
      pen.lineTo(x + Math.cos(k) * r * 0.92, y + Math.sin(k) * r * 0.92);
      pen.stroke();
    }
    pen.strokeStyle = '#A6452E';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
    pen.stroke();
  };
  for (let i = 0; i < 4; i += 1) dial(70 + i * 120, 80, 44, Math.PI * (0.95 + 1.1 * hash(i + 2)));
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 14; i += 1) {
      const pick = hash(row * 14 + i);
      pen.fillStyle = pick > 0.7 ? '#E0452E' : pick > 0.4 ? '#F2B33D' : pick > 0.2 ? '#7FD36A' : '#3A3C40';
      pen.fillRect(30 + i * 30, 160 + row * 22, 18, 12);
    }
  }
  pen.fillStyle = '#0E1A12';
  pen.fillRect(30, 236, w - 60, 30);
  pen.fillStyle = '#7FD36A';
  for (let i = 0; i < 26; i += 1) pen.fillRect(38 + i * 16, 252 - 14 * hash(i + 40), 10, 4 + 14 * hash(i + 40));
}

// The wiring behind the bay's open panel (32): a dark board, bundles of coloured wire running
// down it in loops, terminal blocks and a few components.
function wiring(pen, w, h) {
  pen.fillStyle = '#1B1C1E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A3C40';
  for (let i = 0; i < 4; i += 1) pen.fillRect(10, 14 + i * (h / 4), w - 20, 10);
  const tones = ['#B8452E', '#D8C9A0', '#6C8A4A', '#C99A2E', '#7A7F86', '#3E6A9A'];
  pen.lineWidth = 3;
  for (let i = 0; i < 18; i += 1) {
    pen.strokeStyle = tones[i % tones.length];
    const x = 16 + (i / 18) * (w - 32);
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.bezierCurveTo(x + 30 * (hash(i) - 0.5), h * 0.35, x + 40 * (hash(i + 5) - 0.5), h * 0.65, x + 20 * (hash(i + 9) - 0.5), h);
    pen.stroke();
  }
  for (let i = 0; i < 9; i += 1) {
    pen.fillStyle = i % 3 ? '#5C6065' : '#9A8A5A';
    pen.fillRect(14 + hash(i + 30) * (w - 50), 20 + hash(i + 40) * (h - 50), 18 + 14 * hash(i + 50), 10 + 10 * hash(i + 60));
  }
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
        if (material.vertexColors) soilAtFloor(geometry);
        parent.add(new THREE.Mesh(geometry, material));
      }
      piles.clear();
    },
  };
}

const CUBE = new THREE.BoxGeometry(1, 1, 1);
const ROUND = new THREE.CylinderGeometry(1, 1, 1, 12);
const FINE = new THREE.CylinderGeometry(1, 1, 1, 6);
const PIPE = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
const DOME = new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2);
const SOFT = new THREE.SphereGeometry(1, 10, 6);
const along = (axis) => (axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]);

// A quilt's edge thrown over a bunk's front: a sheet `wide` across that runs off the mattress, over
// the lip and hangs down the front, its folds deepening toward a hem that does not hang level.
// Made in the bunk's frame from the front's top edge: x across, y up, z out over the bunk (into
// the room is -z). `seed` makes each one hang its own way.
const DRAPE = [[0.32, 0.035], [0.16, 0.05], [0.06, 0.085], [-0.005, 0.088], [-0.04, 0.045], [-0.055, -0.07], [-0.06, -0.19]];
function drape(wide, seed) {
  const across = 14;
  const rows = DRAPE.length - 1;
  const position = [];
  const uv = [];
  for (let j = 0; j <= rows; j += 1) {
    const [dz, dy] = DRAPE[j];
    const hang = Math.max(0, (j - 2) / (rows - 2));  // 0 on the mattress to 1 at the hem
    for (let i = 0; i <= across; i += 1) {
      const u = i / across;
      const fold = Math.sin(u * Math.PI * (3 + hash(seed) * 2) + hash(seed + 1) * 6) * 0.5 + Math.sin(u * Math.PI * 7.3 + seed) * 0.22;
      const hem = hang === 1 ? (hash(seed * 3 + i) - 0.5) * 0.05 - 0.04 * Math.sin(u * Math.PI) : 0;
      position.push((u - 0.5) * wide * (1 + 0.06 * hang), dy + hem - 0.02 * hang * Math.abs(fold), dz - 0.05 * hang * fold);
      uv.push(u, 1 - j / rows);
    }
  }
  const index = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < across; i += 1) {
      const a = j * (across + 1) + i;
      const b = a + across + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A flat face `w` by `h` with its texture running a tile to the metre, its middle at `at`, facing
// the way `turn` turns +z.
function face(w, h) {
  const geometry = new THREE.PlaneGeometry(w, h);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return geometry;
}

// A side wall of a room as a flat outline: `points` are its corners as (z, y), so its top can
// follow a sloping ceiling. Stood at a side of the room, it runs along z.
function sideWall(points) {
  const shape = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ShapeGeometry(shape);
}

// A straight pipe from a to b, with a flange at each end.
function pipe(pile, material, flange, a, b, r) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mid = from.clone().lerp(to, 0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  pile.put(material, PIPE, mid.toArray(), [e.x, e.y, e.z], [r, from.distanceTo(to), r]);
  if (flange) {
    for (const end of [from, to]) pile.put(flange, FINE, end.toArray(), [e.x, e.y, e.z], [r * 1.45, 0.05, r * 1.45]);
  }
}

// The opening in a room's front wall and the frame round it, as the Falcon's doorways are: thick,
// square-shouldered, with the top corners cut across. It reaches into the corridor a little, over
// the edge of the hole in the corridor's wall.
function doorway(pile, m, half, lintel) {
  const W = 0.16;
  const depth = FRONT + 0.14;
  const z = FRONT - depth / 2 + 0.02;
  for (const side of [-1, 1]) {
    pile.put(m.jamb, CUBE, [side * (half + W / 2), lintel / 2, z], [0, 0, 0], [W, lintel, depth]);
    pile.put(m.jamb, CUBE, [side * (half - 0.05), lintel - 0.05, z], [0, 0, side * Math.PI / 4], [0.07, 0.18, depth - 0.02]);
  }
  pile.put(m.jamb, CUBE, [0, lintel + 0.09, z], [0, 0, 0], [2 * half + 2 * W, 0.18, depth]);
  pile.put(m.sill, CUBE, [0, 0.008, z], [0, 0, 0], [2 * half, 0.016, depth]);
}

// A room's front wall at z = FRONT, facing in, with the opening left in it.
function frontWall(pile, material, room) {
  const side = room.half - room.door;
  for (const s of [-1, 1]) pile.put(material, face(side, room.high), [s * (room.door + side / 2), room.high / 2, FRONT], [0, 0, 0]);
  pile.put(material, face(2 * room.door, room.high - room.lintel), [0, (room.high + room.lintel) / 2, FRONT], [0, 0, 0]);
}

///////////////
// The bunks
///////////////

// The berths' mouths in the back wall: two columns, each `half` either side of its middle `x`,
// the lower tier from y0 to y1 and the upper from y2 to y3, the corners rounded by `round`.
const BERTH = { bed: 0.85, x: 1.0, half: 0.86, tiers: [[0.3, 1.02], [1.12, 1.74]], round: 0.12 };
// The two red digits on each berth's readout.
const READOUTS = ['14', '07', '32', '21'];

// A berth's readout (33): two red digits, segmented, on black behind a smoked glass.
function readout(digits) {
  return (pen, w, h) => {
    pen.fillStyle = '#0A0707';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1C1212';
    pen.fillRect(2, 2, w - 4, h - 4);
    pen.fillStyle = '#FF3324';
    pen.font = `bold ${Math.round(h * 0.72)}px monospace`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText(digits, w / 2, h / 2 + 1, w - 8);
  };
}

// The back wall the berths are let into, seen from the room: a flat outline across the room, up
// to the ceiling there, with a rounded mouth for each berth.
function berthFace(W, top) {
  const shape = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(W, top), new THREE.Vector2(-W, top)]);
  for (const s of [-1, 1]) {
    for (const [y0, y1] of BERTH.tiers) {
      const [x0, x1, k] = [s * BERTH.x - BERTH.half, s * BERTH.x + BERTH.half, BERTH.round];
      const mouth = new THREE.Path();
      mouth.moveTo(x0 + k, y0);
      mouth.lineTo(x1 - k, y0);
      mouth.quadraticCurveTo(x1, y0, x1, y0 + k);
      mouth.lineTo(x1, y1 - k);
      mouth.quadraticCurveTo(x1, y1, x1 - k, y1);
      mouth.lineTo(x0 + k, y1);
      mouth.quadraticCurveTo(x0, y1, x0, y1 - k);
      mouth.lineTo(x0, y0 + k);
      mouth.quadraticCurveTo(x0, y0, x0 + k, y0);
      shape.holes.push(mouth);
    }
  }
  return new THREE.ShapeGeometry(shape, 4);
}

function buildBunks(zone, m) {
  const frame = new THREE.Group();
  frame.position.set(...ring(B, R1));
  frame.rotation.y = B;
  zone.add(frame);
  const pile = heap(frame);
  const { deep: D, half: W, high: H, low: L } = BUNKS;
  const SLOPE = 2.0;                                // where the ceiling starts to come down over the berths
  const front = D - BERTH.bed;                      // the back wall the berths are let into
  const z = D - BERTH.bed / 2;
  // The shell: deck, ceiling and its slope, the walls in padding.
  pile.put(m.deck, face(2 * W, D), [0, 0, D / 2], [-Math.PI / 2, 0, 0]);
  pile.put(m.ceiling, face(2 * W, SLOPE - FRONT), [0, H, (SLOPE + FRONT) / 2], [Math.PI / 2, 0, 0]);
  const tilt = Math.atan2(H - L, D - SLOPE);
  pile.put(m.ceiling, face(2 * W, Math.hypot(H - L, D - SLOPE)), [0, (H + L) / 2, (SLOPE + D) / 2], [Math.PI / 2 + tilt, 0, 0]);
  frontWall(pile, m.pad, BUNKS);
  const side = sideWall([[FRONT, 0], [D, 0], [D, L], [SLOPE, H], [FRONT, H]]);
  for (const s of [-1, 1]) pile.put(m.pad, side, [s * W, 0, 0], [0, -Math.PI / 2, 0]);
  doorway(pile, m, BUNKS.door, BUNKS.lintel);
  // A dim strip lamp down the middle of the ceiling, and the trim where the ceiling meets the walls.
  pile.put(m.stripDim, CUBE, [0, H - 0.015, 1.0], [0, 0, 0], [0.14, 0.02, 0.9]);
  pile.put(m.frame, CUBE, [0, H - 0.03, 1.0], [0, 0, 0], [0.24, 0.03, 1.0]);
  for (const s of [-1, 1]) pile.put(m.frame, CUBE, [s * (W - 0.03), H - 0.05, (FRONT + SLOPE) / 2], [0, 0, 0], [0.06, 0.1, SLOPE - FRONT]);

  // The back wall, padded, with the berths' mouths in it, each mouth framed and lipped, and the
  // padded alcove of each berth behind it (33).
  const top = H - ((H - L) * Math.max(0, front - SLOPE)) / (D - SLOPE);
  pile.put(m.pad, berthFace(W, top), [0, 0, front], [0, Math.PI, 0]);
  const quilts = [m.quiltRed, m.quiltOlive, m.quiltOlive, m.quiltRed];
  const lamps = [];
  const length = 2 * BERTH.half + 0.08;
  [-1, 1].forEach((s, k) => {
    const cx = s * BERTH.x;
    BERTH.tiers.forEach(([y0, y1], i) => {
      const n = k * 2 + i;
      // The alcove, lined dark, and the rim round its mouth.
      pile.put(m.alcove, CUBE, [cx, (y0 + y1) / 2, (front + D) / 2], [0, 0, 0], [length, y1 - y0 + 0.04, D - front + 0.02]);
      for (const y of [y0 - 0.02, y1 + 0.02]) pile.put(m.frame, CUBE, [cx, y, front - 0.02], [0, 0, 0], [2 * BERTH.half - 0.16, 0.04, 0.05]);
      for (const dx of [-1, 1]) pile.put(m.frame, CUBE, [cx + dx * (BERTH.half + 0.02), (y0 + y1) / 2, front - 0.02], [0, 0, 0], [0.04, y1 - y0 - 0.16, 0.05]);
      // The mattress, the pillow at the head (by the middle of the room), and the blanket thrown
      // back, its edge draped over the lip and hanging down the wall below the mouth.
      const level = y0 + 0.02;
      const topOf = level + 0.14;
      pile.put(m.mattress, CUBE, [cx, level + 0.07, z], [0, 0, 0], [length - 0.1, 0.14, BERTH.bed - 0.06]);
      const head = cx - s * (BERTH.half - 0.28);
      pile.put(m.pillow, SOFT, [head, topOf + 0.04, z + 0.05], [0, 0.12 * s, 0], [0.22, 0.065, 0.25]);
      const quilt = quilts[n];
      const fold = cx + s * 0.25;
      for (let j = 0; j < 4; j += 1) {
        const along = fold + s * (j - 1.5) * length * 0.15;
        const lift = 0.02 + 0.03 * hash(n * 7 + j);
        pile.put(quilt, SOFT, [along, topOf + lift, z + 0.04 + (hash(n * 5 + j) - 0.5) * 0.12], [0.1 * (hash(n + j) - 0.5), 0.5 * (hash(n * 3 + j) - 0.5), 0.15 * (hash(n * 2 + j) - 0.5)], [length * 0.13, 0.05 + 0.03 * hash(n + j * 2), (BERTH.bed - 0.16) / 2]);
      }
      pile.put(quilt, CUBE, [fold, topOf + 0.01, z + 0.04], [0, 0, 0], [length * 0.6, 0.03, BERTH.bed - 0.12]);
      pile.put(quilt, drape(length * 0.45, n + 1), [fold - s * 0.1, topOf, front], [0, 0.04 * s, 0]);
      pile.put(m.frame, CUBE, [cx, level + 0.15, front - 0.02], [0, 0, 0], [2 * BERTH.half - 0.1, 0.1, 0.05]);
      // The round lamp fitting in the alcove's back wall over the pillow (33): a ring, a lens.
      const lampY = Math.min(y1 - 0.13, topOf + 0.4);
      pile.put(m.steel, new THREE.TorusGeometry(1, 0.2, 6, 16), [head, lampY, D - 0.01], [0, 0, 0], [0.085, 0.085, 0.085]);
      pile.put(m.dark, ROUND, [head, lampY, D - 0.005], [Math.PI / 2, 0, 0], [0.09, 0.01, 0.09]);
      const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), basic('#FFD9A6'));
      bulb.position.set(head, lampY, D - 0.016);
      bulb.rotation.y = Math.PI;
      frame.add(bulb);
      const hit = new THREE.Mesh(CUBE, m.hidden);
      hit.scale.set(0.24, 0.24, 0.12);
      hit.position.set(head, lampY, D - 0.06);
      hit.name = `quarters-lamp-${n + 1}`;
      frame.add(hit);
      lamps.push(bulb);
      // The readout by the mouth, on the wall between the columns at the head's end.
      sign(frame, 0.1, 0.05, readout(READOUTS[n]), { x: s * 0.07, y: (y0 + y1) / 2 + 0.12, z: front - 0.006, ry: Math.PI, ppm: 600 });
    });
  });
  // A ladder up to the upper port berth, a towel over its lip, and a bag and boots on the deck.
  for (const x of [-0.3, -0.62]) pile.put(m.steel, FINE, [x, 0.87, front - 0.1], [-0.06, 0, 0], [0.016, 1.74, 0.016]);
  for (const y of [0.3, 0.62, 0.94, 1.26]) pile.put(m.steel, FINE, [-0.46, y, front - 0.1 + 0.06 * (0.87 - y) / 0.87], [0, 0, Math.PI / 2], [0.013, 0.32, 0.013]);
  pile.put(m.towel, CUBE, [-1.4, 1.2, front - 0.04], [0, 0, 0.04], [0.32, 0.2, 0.05]);
  pile.put(m.duffel, ROUND, [1.35, 0.15, front - 0.25], [0, 0.15, Math.PI / 2], [0.15, 0.6, 0.15]);
  pile.put(m.dark, new THREE.TorusGeometry(1, 0.15, 4, 10, Math.PI), [1.35, 0.27, front - 0.25], [0, 0.15, 0], [0.09, 0.12, 0.09]);
  for (const dx of [0, 0.15]) {
    pile.put(m.boot, CUBE, [-1.05 + dx, 0.1, front - 0.2], [0, 0.2, 0], [0.11, 0.2, 0.13]);
    pile.put(m.boot, CUBE, [-1.05 + dx, 0.045, front - 0.27], [0, 0.2, 0], [0.11, 0.09, 0.26]);
  }
  // A hose and a conduit along the ceiling's sides, as the corridor has them.
  const hose = bin();
  for (const s of [-1, 1]) ribbedHose(hose, [[s * (W - 0.12), H - 0.12, FRONT + 0.1], [s * (W - 0.12), H - 0.12, SLOPE - 0.05], [s * (W - 0.12), L + 0.05, front - 0.05]], 0.04, 0.1, 6);
  mesh(frame, hose, m.hose, 'quarters-bunks-hose');

  // Lockers down the port wall: three, each a hollow with a door on its own hinge.
  const LOCK = { x: -W, deep: 0.5, z0: 0.25, wide: 0.5, high: 1.9 };
  const fronts = LOCK.x + LOCK.deep;
  pile.put(m.frame, CUBE, [LOCK.x + LOCK.deep / 2, LOCK.high + 0.03, LOCK.z0 + 0.75], [0, 0, 0], [LOCK.deep, 0.06, 1.55]);
  pile.put(m.frame, CUBE, [LOCK.x + LOCK.deep / 2, 0.03, LOCK.z0 + 0.75], [0, 0, 0], [LOCK.deep, 0.06, 1.55]);
  let doorOf = null;
  for (let i = 0; i < 3; i += 1) {
    const cz = LOCK.z0 + LOCK.wide / 2 + i * LOCK.wide;
    pile.put(m.lockerIn, CUBE, [LOCK.x + LOCK.deep / 2, LOCK.high / 2 + 0.03, cz], [0, 0, 0], [LOCK.deep - 0.02, LOCK.high - 0.06, LOCK.wide - 0.03]);
    for (const dz of [-1, 1]) pile.put(m.frame, CUBE, [fronts - 0.02, LOCK.high / 2, cz + dz * (LOCK.wide / 2 - 0.01)], [0, 0, 0], [0.05, LOCK.high, 0.02]);
    const hinge = new THREE.Group();
    hinge.position.set(fronts, 0.06, cz - LOCK.wide / 2 + 0.02);
    frame.add(hinge);
    const door = new THREE.Mesh(CUBE, [m.lockers[i], m.lockerEdge, m.lockerEdge, m.lockerEdge, m.lockerEdge, m.lockerEdge]);
    door.scale.set(0.02, LOCK.high - 0.1, LOCK.wide - 0.04);
    door.position.set(0.01, (LOCK.high - 0.1) / 2, (LOCK.wide - 0.04) / 2);
    hinge.add(door);
    if (i === 1) {
      hinge.name = 'quarters-locker';
      doorOf = hinge;
      // Inside the middle one: a flight jacket on a hook, a shelf with a helmet on it, boots.
      const inside = LOCK.x + LOCK.deep / 2;
      pile.put(m.steel, FINE, [inside, 1.58, cz], [0, 0, 0], [0.01, 0.06, 0.01]);
      pile.put(m.jacket, new THREE.CylinderGeometry(0.17, 0.21, 0.62, 4).rotateY(Math.PI / 4), [inside, 1.22, cz], [0, 0, 0], [0.55, 1, 1]);
      for (const dz of [-1, 1]) pile.put(m.jacket, FINE, [inside, 1.2, cz + dz * 0.17], [dz * 0.12, 0, 0], [0.05, 0.56, 0.05]);
      pile.put(m.jacket, CUBE, [inside + 0.02, 1.48, cz], [0, 0, 0], [0.16, 0.06, 0.3]);
      pile.put(m.frame, CUBE, [inside, 1.68, cz], [0, 0, 0], [LOCK.deep - 0.04, 0.025, LOCK.wide - 0.05]);
      pile.put(m.helmet, DOME, [inside, 1.7, cz], [0, 0, 0], [0.13, 0.13, 0.13]);
      pile.put(m.boot, CUBE, [inside, 0.13, cz - 0.08], [0, 0, 0], [0.24, 0.16, 0.1]);
      pile.put(m.boot, CUBE, [inside, 0.13, cz + 0.08], [0, 0, 0], [0.24, 0.16, 0.1]);
    }
  }

  // A table folded down from the starboard wall, with what is left on it; a shelf over it.
  const TX = W - 0.22;
  pile.put(m.frame, CUBE, [TX, 0.75, 1.15], [0, 0, 0], [0.44, 0.04, 1.1]);
  pile.put(m.dark, CUBE, [W - 0.1, 0.55, 1.15], [0, 0, 0.75], [0.04, 0.4, 0.05]);
  pile.put(m.mug, ROUND, [TX - 0.05, 0.815, 0.8], [0, 0, 0], [0.04, 0.09, 0.04]);
  pile.put(m.mug, new THREE.TorusGeometry(1, 0.25, 4, 8), [TX - 0.05, 0.815, 0.75], [0, Math.PI / 2, 0], [0.028, 0.028, 0.028]);
  pile.put(m.dark, CUBE, [TX - 0.04, 0.778, 1.12], [0, 0.3, 0], [0.15, 0.012, 0.22]);
  for (let i = 0; i < 4; i += 1) pile.put(m.card, CUBE, [TX - 0.1 + i * 0.03, 0.772 + i * 0.002, 1.38 + i * 0.012], [0, -0.4 + i * 0.25, 0], [0.06, 0.003, 0.09]);
  pile.put(m.card, CUBE, [TX + 0.06, 0.785, 1.52], [0, 0.1, 0], [0.06, 0.03, 0.09]);
  pile.put(m.steel, ROUND, [TX + 0.05, 0.78, 1.3], [0, 0, 0], [0.05, 0.02, 0.05]);
  pile.put(m.frame, CUBE, [W - 0.15, 1.5, 1.15], [0, 0, 0], [0.3, 0.03, 1.2]);
  pile.put(m.duffel, CUBE, [W - 0.15, 1.6, 0.8], [0, 0.1, 0], [0.22, 0.17, 0.3]);
  pile.put(m.quiltOlive, CUBE, [W - 0.15, 1.58, 1.3], [0, -0.1, 0], [0.24, 0.13, 0.2]);
  pile.put(m.steel, new THREE.TorusGeometry(1, 0.12, 4, 12), [W - 0.15, 1.53, 1.6], [Math.PI / 2, 0, 0], [0.08, 0.08, 0.08]);
  // The datapad's screen, lit.
  sign(frame, 0.12, 0.18, (pen, w, h) => {
    pen.fillStyle = '#0D1A1C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#7FD3C0';
    for (let i = 0; i < 8; i += 1) pen.fillRect(4, 6 + i * 6, 6 + 22 * hash(i + 60), 2);
  }, { x: TX - 0.04, y: 0.786, z: 1.12, rx: -Math.PI / 2, rz: 0.3, ppm: 300 });
  pile.done();

  // A dim warm lamp in the ceiling, and the glow of the berths' lamps before their mouths, as
  // bright as how many of them are on.
  const glows = [['#F0D9BC', 0.7, 4.2, [0.3, 1.95, 1.0]], ['#FFD3A0', READING, 2.6, [0, 1.25, front - 0.4]]].map(([color, intensity, distance, at]) => {
    const light = new THREE.PointLight(color, intensity, distance, 1.5);
    light.position.set(...at);
    frame.add(light);
    return light;
  });
  // What the lower port berth's seat is pointed at: its mattress.
  {
    const bunk = new THREE.Mesh(CUBE, m.hidden);
    bunk.scale.set(length - 0.1, 0.2, BERTH.bed - 0.1);
    bunk.position.set(-BERTH.x, 0.42, z);
    bunk.name = 'quarters-bunk';
    frame.add(bunk);
  }

  // The curtain on the lower starboard berth, hung from a rail: drawn half across it at first.
  const RAIL = { y: 1.08, z: front - 0.07, from: BERTH.x - BERTH.half, to: BERTH.x + BERTH.half };
  const rail = new THREE.Mesh(FINE, m.steel);
  rail.scale.set(0.012, RAIL.to - RAIL.from, 0.012);
  rail.rotation.z = Math.PI / 2;
  rail.position.set((RAIL.from + RAIL.to) / 2, RAIL.y, RAIL.z);
  frame.add(rail);
  const cloth = new THREE.PlaneGeometry(1, 0.66, 28, 1);
  const pos = cloth.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    pos.setX(i, x - 0.5);
    pos.setZ(i, 0.035 * Math.sin(x * Math.PI * 14));
  }
  cloth.computeVertexNormals();
  const curtain = new THREE.Mesh(cloth, m.curtain);
  curtain.name = 'quarters-curtain';
  curtain.position.set(RAIL.to, RAIL.y - 0.35, RAIL.z);
  frame.add(curtain);
  const own = { curtain, rail: RAIL, locker: doorOf, alarm: alarmLamp(frame, BUNKS), lamps, reading: glows[1], lit: [true, true, true, true], clicks: [0, 0, 0, 0] };
  return own;
}

///////////////
// The engine room and the access bay
///////////////

function buildEngine(zone, m) {
  const frame = new THREE.Group();
  frame.position.set(...ring(E, R1));
  frame.rotation.y = E;
  zone.add(frame);
  const pile = heap(frame);
  const { deep: D, half: W, high: H } = ENGINE;
  // The shell. The port wall stands open on the bay.
  pile.put(m.deckDark, face(2 * W, D), [0, 0, D / 2], [-Math.PI / 2, 0, 0]);
  pile.put(m.ceilingDark, face(2 * W, D - FRONT), [0, H, (D + FRONT) / 2], [Math.PI / 2, 0, 0]);
  frontWall(pile, m.machine, ENGINE);
  pile.put(m.grille, face(2 * W, H), [0, H / 2, D], [0, Math.PI, 0]);
  pile.put(m.machine, face(D - FRONT, H), [W, H / 2, (D + FRONT) / 2], [0, -Math.PI / 2, 0]);
  pile.put(m.machine, face(BAY.z0 - FRONT, H), [-W, H / 2, (BAY.z0 + FRONT) / 2], [0, Math.PI / 2, 0]);
  pile.put(m.machine, face(D - BAY.z1, H), [-W, H / 2, (D + BAY.z1) / 2], [0, Math.PI / 2, 0]);
  pile.put(m.machine, face(BAY.z1 - BAY.z0, H - BAY.high), [-W, (H + BAY.high) / 2, (BAY.z0 + BAY.z1) / 2], [0, Math.PI / 2, 0]);
  doorway(pile, m, ENGINE.door, ENGINE.lintel);
  for (const z of [BAY.z0, BAY.z1]) pile.put(m.frame, CUBE, [-W, BAY.high / 2, z], [0, 0, 0], [0.12, BAY.high, 0.1]);
  pile.put(m.frame, CUBE, [-W, BAY.high + 0.05, (BAY.z0 + BAY.z1) / 2], [0, 0, 0], [0.12, 0.1, BAY.z1 - BAY.z0 + 0.1]);
  // The grating down the middle of the deck, lit from the conduits under it.
  pile.put(m.underGlow, face(0.7, CORE[1] - 1.0 - 0.5), [0, 0.004, (CORE[1] - 1.0 + 0.5) / 2], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) pile.put(m.frame, CUBE, [s * 0.37, 0.01, (CORE[1] - 1.0 + 0.5) / 2], [0, 0, 0], [0.05, 0.02, CORE[1] - 1.5]);

  // The hyperdrive's drum: lying across the room on two cradles, banded, its ends capped, the
  // amber of its motor showing through a ring of vent slots round its middle, with a riser from
  // its top to the cap overhead where the conduits leave it.
  const [cx, cz] = CORE;
  const DRUM = { y: 0.95, r: 0.52, long: 1.44 };
  pile.put(m.hazard, new THREE.RingGeometry(0.74, 0.92, 32, 1), [cx, 0.006, cz], [-Math.PI / 2, 0, 0]);
  pile.put(m.tank, ROUND, [cx, H - 0.13, cz], [0, 0, 0], [0.72, 0.26, 0.72]);
  for (const s of [-1, 1]) {
    pile.put(m.dark, CUBE, [cx + s * 0.5, 0.2, cz], [0, 0, 0], [0.16, 0.4, 0.86]);
    pile.put(m.steel, CUBE, [cx + s * 0.5, 0.42, cz], [0, 0, 0], [0.2, 0.06, 0.9]);
  }
  pile.put(m.drum, new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), [cx, DRUM.y, cz], along('x'), [DRUM.r, DRUM.long, DRUM.r]);
  for (const s of [-1, 1]) {
    pile.put(m.flange, ROUND, [cx + s * (DRUM.long / 2 + 0.03), DRUM.y, cz], along('x'), [DRUM.r + 0.03, 0.06, DRUM.r + 0.03]);
    pile.put(m.steel, ROUND, [cx + s * (DRUM.long / 2 + 0.08), DRUM.y, cz], along('x'), [0.2, 0.06, 0.2]);
    for (const k of [0.36, 0.62]) pile.put(m.band, new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), [cx + s * DRUM.long * (k - 0.5) * -1, DRUM.y, cz], along('x'), [DRUM.r + 0.012, 0.07, DRUM.r + 0.012]);
  }
  pipe(pile, m.pipe, m.flange, [cx, DRUM.y + DRUM.r - 0.02, cz], [cx, H - 0.26, cz], 0.09);
  // The vent slots: a band of light, lying just proud of the drum, its glow worked by idle.
  const column = new THREE.Mesh(new THREE.CylinderGeometry(DRUM.r + 0.006, DRUM.r + 0.006, 0.3, 24, 1, true), m.core);
  column.position.set(cx, DRUM.y, cz);
  column.rotation.z = Math.PI / 2;
  frame.add(column);
  // A faint amber haze round the slots, and the two end caps that turn, faster in flight.
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(DRUM.r + 0.05, DRUM.r + 0.05, 0.36, 24, 1, true), m.sleeve);
  sleeve.position.copy(column.position);
  sleeve.rotation.z = Math.PI / 2;
  frame.add(sleeve);
  const hoops = [-1, 1].map((s) => {
    const holder = new THREE.Group();
    holder.position.set(cx + s * (DRUM.long / 2 + 0.12), DRUM.y, cz);
    frame.add(holder);
    for (let k = 0; k < 3; k += 1) {
      const spoke = new THREE.Mesh(CUBE, m.steel);
      spoke.scale.set(0.03, 0.36, 0.05);
      spoke.rotation.x = (k / 3) * Math.PI;
      holder.add(spoke);
    }
    holder.rotation.order = 'YXZ';
    return holder;
  });
  const halos = [-0.45, 0, 0.45].map((x) => glow(frame, '#FFB060', 1.0, cx + x, DRUM.y, cz - DRUM.r - 0.04, 0.4));

  // The tanks either side, banded, domed, and piped into the core.
  for (const [tx, tz] of TANKS) {
    pile.put(m.tank, ROUND, [tx, 0.9, tz], [0, 0, 0], [0.42, 1.7, 0.42]);
    pile.put(m.tank, DOME, [tx, 1.75, tz], [0, 0, 0], [0.42, 0.3, 0.42]);
    for (const y of [0.45, 1.3]) pile.put(m.band, ROUND, [tx, y, tz], [0, 0, 0], [0.435, 0.08, 0.435]);
    pile.put(m.dark, ROUND, [tx, 0.04, tz], [0, 0, 0], [0.5, 0.08, 0.5]);
    const s = Math.sign(tx);
    for (const y of [0.62, 1.22]) pipe(pile, m.pipe, m.flange, [tx - s * 0.38, y, tz - 0.05], [cx + s * 0.8, y, cz + 0.05], 0.065);
    pipe(pile, m.pipe, m.flange, [tx, 1.95, tz], [tx, H, tz], 0.08);
  }
  // Conduits from the core's cap along the ceiling to the door, and down the walls.
  for (const [x, r] of [[-0.42, 0.06], [0, 0.085], [0.42, 0.06]]) pipe(pile, x ? m.pipe : m.pipeRed, m.flange, [x, H - 0.13, cz - 0.55], [x, H - 0.13, FRONT + 0.1], r);
  for (const s of [-1, 1]) {
    pipe(pile, m.pipe, m.flange, [s * (W - 0.09), 2.12, FRONT + 0.1], [s * (W - 0.09), 2.12, D - 0.1], 0.06);
    pipe(pile, m.pipeRed, null, [s * (W - 0.16), 2.0, FRONT + 0.1], [s * (W - 0.16), 2.0, D - 0.1], 0.03);
  }
  pipe(pile, m.pipe, m.flange, [W - 0.09, 0.3, FRONT + 0.1], [W - 0.09, 0.3, D - 0.1], 0.07);
  // Runs across the aft bulkhead behind the core, and bundles up its corners.
  for (const [y, r, material] of [[2.08, 0.07, m.pipe], [1.92, 0.04, m.pipeRed], [0.22, 0.06, m.pipe]]) pipe(pile, material, m.flange, [-W + 0.1, y, D - 0.12], [W - 0.1, y, D - 0.12], r);
  for (const s of [-1, 1]) {
    for (const k of [0, 1, 2]) pipe(pile, k === 1 ? m.pipeRed : m.pipe, null, [s * (W - 0.18 - k * 0.1), 0, D - 0.1], [s * (W - 0.18 - k * 0.1), H, D - 0.1], 0.035);
  }
  pipe(pile, m.pipe, m.flange, [-W + 0.09, 0.3, FRONT + 0.1], [-W + 0.09, 0.3, BAY.z0 - 0.08], 0.07);
  pipe(pile, m.pipe, m.flange, [-W + 0.09, 0.3, BAY.z1 + 0.08], [-W + 0.09, 0.3, D - 0.1], 0.07);
  for (const [x, z] of [[W - 0.12, 0.6], [-W + 0.12, 2.9]]) {
    pile.put(m.wheel, new THREE.TorusGeometry(1, 0.12, 4, 14), [x - Math.sign(x) * 0.08, 0.3, z], [0, Math.PI / 2, 0], [0.12, 0.12, 0.12]);
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) pile.put(m.wheel, CUBE, [x - Math.sign(x) * 0.08, 0.3, z], [a, 0, 0], [0.012, 0.22, 0.012]);
  }
  // More of it, crowding the room (32): ribbed hoses down from the ceiling's runs into the deck
  // beside each tank, a cable tray along each wall with its bundle, a stack of pipes up each side
  // of the door, and elbows and valves where the runs turn.
  const hoses = bin();
  for (const s of [-1, 1]) {
    ribbedHose(hoses, [[s * 0.42, H - 0.2, cz - 0.9], [s * 0.95, 1.7, cz - 1.05], [s * 1.05, 0.9, cz - 1.0], [s * 1.0, 0.05, cz - 0.95]], 0.05, 0.1, 6);
    ribbedHose(hoses, [[s * (W - 0.09), 2.12, 0.8], [s * (W - 0.22), 1.6, 0.85], [s * (W - 0.22), 0.6, 0.9], [s * (W - 0.1), 0.3, 1.0]], 0.035, 0.08, 6);
    pile.put(m.dark, CUBE, [s * (W - 0.06), 1.78, (FRONT + D) / 2], [0, 0, 0], [0.12, 0.03, D - FRONT - 0.2]);
    for (const [dy, dz] of [[0.04, -0.02], [0.05, 0.03], [0.035, 0.0]]) pipe(pile, m.cable, null, [s * (W - 0.06), 1.8 + dy, FRONT + 0.15], [s * (W - 0.06), 1.8 + dy, D - 0.15], 0.018 + dz * 0.2);
    for (let k = 0; k < 4; k += 1) pipe(pile, k % 2 ? m.pipeRed : m.pipe, m.flange, [s * (ENGINE.door + 0.12 + k * 0.09), 0, FRONT + 0.1], [s * (ENGINE.door + 0.12 + k * 0.09), H, FRONT + 0.1], 0.03 + 0.01 * (k % 2));
    for (const y of [0.62, 1.22]) {
      pile.put(m.flange, ROUND, [cx + s * 0.8, y, cz + 0.05], along('x'), [0.1, 0.08, 0.1]);
      pile.put(m.wheel, new THREE.TorusGeometry(1, 0.14, 4, 12), [cx + s * 0.92, y + 0.12, cz + 0.05], [Math.PI / 2, 0, 0], [0.07, 0.07, 0.07]);
    }
  }
  mesh(frame, hoses, m.hose, 'falcon-engine-hoses');
  for (let k = 0; k < 6; k += 1) {
    const x = -1.9 + k * 0.62;
    pipe(pile, k % 3 === 1 ? m.pipeRed : m.pipe, null, [x, H - 0.05, FRONT + 0.3], [x, H - 0.05, D - 0.3], 0.025);
    pile.put(m.dark, CUBE, [x, H - 0.09, 1.2 + (k % 2) * 0.9], [0, 0, 0], [0.08, 0.06, 0.05]);
  }
  // Two junction boxes on the aft conduit run, flanking the core.
  const housings = bin(), lenses = bin();
  for (const x of [-0.83, 0.83]) {
    junction({ trim: housings, rib: housings }, [x, 1.72, D - 0.055], [1, 0, 0], [0, 0, -1], lenses);
  }
  mesh(frame, housings, m.frame, 'falcon-engine-junctions');
  const indicators = mesh(frame, lenses, surfaces().statusOff, 'falcon-engine-status');
  // A breaker box on the port wall by the door, its lamps blinking.
  pile.put(m.dark, CUBE, [-W + 0.1, 1.3, 0.62], [0, 0, 0], [0.18, 0.6, 0.5]);
  const blinks = [];
  for (let i = 0; i < 6; i += 1) {
    const lit = new THREE.Mesh(CUBE, i % 2 ? m.blinkA : m.blinkB);
    lit.scale.set(0.01, 0.035, 0.05);
    lit.position.set(-W + 0.195, 1.12 + (i % 3) * 0.12, 0.52 + Math.floor(i / 3) * 0.2);
    frame.add(lit);
    blinks.push(lit);
  }
  // The engineering station on the starboard wall: the gauge panel and the desk under it.
  sign(frame, 1.5, 0.8, gauges, { x: W - 0.03, y: 1.5, z: 1.8, ry: -Math.PI / 2, ppm: 320 });
  pile.put(m.dark, CUBE, [W - 0.22, 0.42, 1.8], [0, 0, 0], [0.4, 0.84, 1.5]);
  pile.put(m.desk, CUBE, [W - 0.27, 0.92, 1.8], [0, 0, 0.32], [0.5, 0.06, 1.5]);
  for (let i = 0; i < 12; i += 1) {
    pile.put(i % 3 ? m.key : m.blinkB, CUBE, [W - 0.27 - 0.12 + (i % 2) * 0.16, 0.97 - (i % 2) * 0.05, 1.25 + Math.floor(i / 2) * 0.2], [0, 0, 0.32], [0.06, 0.02, 0.07]);
  }
  // Caged lamps in the ceiling.
  for (const [x, z] of [[-1.3, 1.0], [1.3, 1.0]]) {
    pile.put(m.bulbCool, ROUND, [x, H - 0.03, z], [0, 0, 0], [0.12, 0.03, 0.12]);
    pile.put(m.steel, new THREE.TorusGeometry(1, 0.08, 4, 12), [x, H - 0.06, z], [Math.PI / 2, 0, 0], [0.14, 0.14, 0.14]);
  }

  // The access bay: its own floor, ceiling and walls, the hatch in its back wall with the
  // motivator in the hollow behind, a work lamp over it, and tools.
  pile.done();
  const bay = new THREE.Group();
  bay.name = 'falcon-bay';
  frame.add(bay);
  const bayPile = heap(bay);
  const bx = (BAY.x0 + BAY.x1) / 2;
  const bz = (BAY.z0 + BAY.z1) / 2;
  const bw = BAY.x0 - BAY.x1;
  const bd = BAY.z1 - BAY.z0;
  // The bay's walls in the machinery's paint gone dark with grease and soot (32).
  const grease = m.machine.clone();
  grease.color.multiplyScalar(0.42);
  bayPile.put(m.deckDark, face(bw, bd), [bx, 0, bz], [-Math.PI / 2, 0, 0]);
  bayPile.put(m.ceilingDark, face(bw, bd), [bx, BAY.high, bz], [Math.PI / 2, 0, 0]);
  bayPile.put(grease, face(bw, BAY.high), [bx, BAY.high / 2, BAY.z0], [0, 0, 0]);
  bayPile.put(grease, face(bw, BAY.high), [bx, BAY.high / 2, BAY.z1], [0, Math.PI, 0]);
  const back = BAY.x1;
  const hz = (HATCH.z0 + HATCH.z1) / 2;
  const hy = (HATCH.y0 + HATCH.y1) / 2;
  bayPile.put(grease, face(bd, HATCH.y0), [back, HATCH.y0 / 2, bz], [0, Math.PI / 2, 0]);
  bayPile.put(grease, face(bd, BAY.high - HATCH.y1), [back, (BAY.high + HATCH.y1) / 2, bz], [0, Math.PI / 2, 0]);
  bayPile.put(grease, face(HATCH.z0 - BAY.z0, HATCH.y1 - HATCH.y0), [back, hy, (HATCH.z0 + BAY.z0) / 2], [0, Math.PI / 2, 0]);
  bayPile.put(grease, face(BAY.z1 - HATCH.z1, HATCH.y1 - HATCH.y0), [back, hy, (HATCH.z1 + BAY.z1) / 2], [0, Math.PI / 2, 0]);
  bayPile.put(m.hollow, CUBE, [back - HATCH.deep / 2, hy, hz], [0, 0, 0], [HATCH.deep, HATCH.y1 - HATCH.y0, HATCH.z1 - HATCH.z0]);
  for (const z of [HATCH.z0 - 0.03, HATCH.z1 + 0.03]) bayPile.put(m.frame, CUBE, [back + 0.02, hy, z], [0, 0, 0], [0.05, HATCH.y1 - HATCH.y0 + 0.1, 0.06]);
  for (const y of [HATCH.y0 - 0.03, HATCH.y1 + 0.03]) bayPile.put(m.frame, CUBE, [back + 0.02, y, hz], [0, 0, 0], [0.05, 0.06, HATCH.z1 - HATCH.z0 + 0.12]);
  // Cables from the motivator into the sides of the hollow.
  const mx = back - 0.2;
  for (const [dz, dy, material] of [[-1, 0.12, m.pipeRed], [1, -0.1, m.cable], [1, 0.14, m.cable]]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(mx, hy + dy * 0.3, hz + dz * 0.3),
      new THREE.Vector3(mx - 0.06, hy + dy, hz + dz * 0.36),
      new THREE.Vector3(back - HATCH.deep + 0.01, hy + dy * 1.4, hz + dz * 0.38),
    ]);
    bayPile.put(material, new THREE.TubeGeometry(curve, 8, 0.018, 5, false), [0, 0, 0]);
  }
  // Pipes overhead in the bay, and the tools.
  for (const z of [BAY.z0 + 0.15, BAY.z1 - 0.15]) pipe(bayPile, m.pipe, m.flange, [BAY.x0 + 0.05, BAY.high - 0.12, z], [BAY.x1 + 0.02, BAY.high - 0.12, z], 0.05);
  // The ceiling crowded too: conduit at three heights across it, a red pipe, and boxes hung
  // between them, so no stretch of it is bare (32).
  for (const [k, material] of [[0.3, m.cable], [0.45, m.pipeRed], [0.6, m.pipe], [0.75, m.cable]]) {
    const z = BAY.z0 + bd * k;
    const y = BAY.high - 0.08 - (k * 7 % 1) * 0.16;
    pipe(bayPile, material, m.flange, [BAY.x0 + 0.05, y, z], [BAY.x1 + 0.02, y, z], 0.03 + (k * 5 % 1) * 0.02);
  }
  for (let i = 0; i < 6; i += 1) {
    const x = BAY.x1 + 0.15 + (bw - 0.3) * (i / 5);
    const deep = 0.08 + Math.abs(Math.sin(i * 4.1)) * 0.14;
    bayPile.put(i % 2 ? grease : m.frame, CUBE, [x, BAY.high - deep / 2 - 0.01, BAY.z0 + bd * (0.2 + 0.6 * Math.abs(Math.sin(i * 2.7)))], [0, 0, 0], [0.16 + Math.abs(Math.cos(i * 1.3)) * 0.14, deep, 0.12 + Math.abs(Math.sin(i * 3.1)) * 0.12]);
  }
  // The wall where a tool board hung, crowded with machinery instead (32): boxes stacked and
  // bolted on, cans, and pipes and cable running up through them, no two alike.
  const middle = bx - 0.05;
  for (let i = 0; i < 14; i += 1) {
    const x = middle - 0.55 + (i % 7) * 0.17 + Math.sin(i * 7.1) * 0.03;
    const y = 0.95 + Math.floor(i / 7) * 0.42 + Math.sin(i * 3.3) * 0.08;
    const deep = 0.06 + Math.abs(Math.sin(i * 5.7)) * 0.12;
    if (i % 3 === 1) bayPile.put(m.pipe, ROUND, [x, y, BAY.z1 - 0.06], [Math.PI / 2, 0, 0], [0.05, 0.12, 0.05]);
    else bayPile.put(i % 2 ? grease : m.frame, CUBE, [x, y, BAY.z1 - deep / 2 - 0.01], [0, 0, 0], [0.1 + Math.abs(Math.sin(i * 2.3)) * 0.12, 0.1 + Math.abs(Math.cos(i * 1.9)) * 0.2, deep]);
  }
  for (const [dx, material] of [[-0.42, m.pipeRed], [-0.1, m.cable], [0.22, m.pipe], [0.36, m.cable]]) bayPile.put(material, ROUND, [middle + dx, 1.35, BAY.z1 - 0.16], [0, 0, 0], [0.025, 1.1, 0.025]);
  // A toolbox in the corner with a spanner across it, and a coil of cable on the deck.
  bayPile.put(m.toolbox, CUBE, [back + 0.3, 0.12, BAY.z1 - 0.17], [0, 0.12, 0], [0.46, 0.24, 0.24]);
  bayPile.put(m.dark, CUBE, [back + 0.3, 0.255, BAY.z1 - 0.17], [0, 0.12, 0], [0.3, 0.03, 0.03]);
  bayPile.put(m.steel, CUBE, [back + 0.32, 0.25, BAY.z1 - 0.26], [0, 0.5, 0], [0.24, 0.012, 0.03]);
  bayPile.put(m.cable, new THREE.TorusGeometry(1, 0.1, 4, 16), [BAY.x0 - 0.35, 0.025, BAY.z0 + 0.18], [Math.PI / 2, 0, 0], [0.16, 0.16, 0.16]);
  bayPile.put(m.cable, new THREE.TorusGeometry(1, 0.1, 4, 16), [BAY.x0 - 0.33, 0.05, BAY.z0 + 0.19], [Math.PI / 2, 0, 0.3], [0.14, 0.14, 0.16]);
  // The work lamp, hung from the bay's ceiling and aimed at the hatch.
  const lampAt = new THREE.Vector3(back + 0.32, BAY.high - 0.16, BAY.z0 + 0.22);
  const aim = new THREE.Vector3(back, hy, hz).sub(lampAt).normalize();
  const tilt = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim));
  const mouth = lampAt.clone().addScaledVector(aim, 0.05);
  bayPile.put(m.dark, FINE, [lampAt.x, BAY.high - 0.06, lampAt.z], [0, 0, 0], [0.01, 0.12, 0.01]);
  bayPile.put(m.dark, new THREE.CylinderGeometry(0.022, 0.06, 0.1, 10, 1, true), lampAt.toArray(), [tilt.x, tilt.y, tilt.z]);
  bayPile.put(m.bulb, ROUND, mouth.toArray(), [tilt.x, tilt.y, tilt.z], [0.05, 0.006, 0.05]);
  const workGlow = glow(bay, '#FFE2B8', 0.3, ...lampAt.clone().addScaledVector(aim, 0.08).toArray(), 0.8);
  // The machinery the bay is crowded with (32): a wall of boxed modules on its forward wall, each
  // with its connectors, packed round a panel hanging open on its wiring; modules above and below
  // the access panel; a red pipe and a ribbed grey hose running up beside it, and cables looping
  // down from the overhead pipes.
  const mods = [];
  for (let row = 0; row < 7; row += 1) {
    let x = BAY.x0 - 0.06;
    for (let k = 0; x > BAY.x1 + 0.12; k += 1) {
      const n = row * 11 + k;
      const wide = 0.12 + 0.16 * hash(n + 3);
      const y = 0.16 + row * 0.25;
      const open = row >= 2 && row <= 3 && x < BAY.x0 - 0.35 && x > BAY.x0 - 0.85;
      if (!open) mods.push({ x: x - wide / 2, y, wide, high: 0.18 + 0.05 * hash(n + 5), out: 0.06 + 0.1 * hash(n + 7), n });
      x -= wide + 0.025;
    }
  }
  for (const mod of mods) {
    const tone = [m.dark, m.plate, m.desk, m.tank][Math.floor(hash(mod.n + 9) * 4)];
    bayPile.put(tone, CUBE, [mod.x, mod.y, BAY.z0 + mod.out / 2], [0, 0, 0], [mod.wide, mod.high, mod.out]);
    if (hash(mod.n + 11) > 0.45) bayPile.put(m.steel, FINE, [mod.x - mod.wide * 0.25, mod.y + mod.high * 0.2, BAY.z0 + mod.out + 0.012], along('z'), [0.022, 0.025, 0.022]);
    if (hash(mod.n + 13) > 0.6) bayPile.put(m.key, CUBE, [mod.x + mod.wide * 0.2, mod.y - mod.high * 0.25, BAY.z0 + mod.out + 0.004], [0, 0, 0], [mod.wide * 0.35, 0.02, 0.008]);
    if (hash(mod.n + 17) > 0.8) bayPile.put(m.blinkA, CUBE, [mod.x + mod.wide * 0.3, mod.y + mod.high * 0.3, BAY.z0 + mod.out + 0.004], [0, 0, 0], [0.015, 0.015, 0.008]);
  }
  for (const [y0, y1] of [[0.05, HATCH.y0 - 0.08], [HATCH.y1 + 0.08, BAY.high - 0.2]]) {
    for (let k = 0; k < 4; k += 1) {
      const n = 200 + k + (y0 > 1 ? 10 : 0);
      const z = HATCH.z0 + 0.1 + k * 0.2;
      const out = 0.05 + 0.1 * hash(n);
      bayPile.put(k % 2 ? m.plate : m.dark, CUBE, [back + out / 2, (y0 + y1) / 2, z], [0, 0, 0], [out, (y1 - y0) * (0.7 + 0.3 * hash(n + 1)), 0.17]);
      bayPile.put(m.steel, FINE, [back + out + 0.01, (y0 + y1) / 2 + 0.05, z], along('x'), [0.02, 0.02, 0.02]);
    }
  }
  pipe(bayPile, m.pipeBright, m.flange, [back + 0.08, 0, BAY.z0 + 0.12], [back + 0.08, BAY.high, BAY.z0 + 0.12], 0.04);
  const coil = bin();
  ribbedHose(coil, [[back + 0.1, 0.05, BAY.z0 + 0.24], [back + 0.1, BAY.high - 0.05, BAY.z0 + 0.24]], 0.045, 0.09, 6);
  ribbedHose(coil, [[BAY.x0 - 0.2, BAY.high - 0.12, BAY.z1 - 0.1], [BAY.x0 - 0.25, 1.75, BAY.z1 - 0.12], [BAY.x0 - 0.22, 0.05, BAY.z1 - 0.14]], 0.035, 0.11, 6);
  mesh(bay, coil, m.hose, 'falcon-bay-hoses');
  for (const [z, drop, material] of [[BAY.z0 + 0.15, 0.55, m.cable], [BAY.z0 + 0.4, 0.75, m.cableRed], [BAY.z1 - 0.15, 0.45, m.cable], [BAY.z1 - 0.3, 0.6, m.cable]]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(back + 0.4, BAY.high - 0.12, z),
      new THREE.Vector3(back + 0.6, BAY.high - 0.12 - drop, z + 0.03),
      new THREE.Vector3(back + 0.85, BAY.high - 0.12 - drop * 0.8, z - 0.02),
      new THREE.Vector3(BAY.x0 - 0.05, BAY.high - 0.12, z),
    ]);
    bayPile.put(material, new THREE.TubeGeometry(curve, 8, 0.014, 4, false), [0, 0, 0]);
  }
  // The panel hanging open on its wiring: the bundle behind it lit by the work lamp, and its cover
  // swung out on a hinge at its edge.
  const wires = { x: BAY.x0 - 0.6, y: 0.79, w: 0.46, h: 0.46 };
  bayPile.put(m.hollow, CUBE, [wires.x, wires.y, BAY.z0 + 0.02], [0, 0, 0], [wires.w, wires.h, 0.04]);
  sign(bay, wires.w - 0.04, wires.h - 0.04, wiring, { x: wires.x, y: wires.y, z: BAY.z0 + 0.045, ppm: 320 });
  for (const s of [-1, 1]) bayPile.put(m.frame, CUBE, [wires.x + s * (wires.w / 2 + 0.015), wires.y, BAY.z0 + 0.05], [0, 0, 0], [0.03, wires.h + 0.06, 0.06]);
  const coverAt = [wires.x + wires.w / 2 + 0.02, wires.y, BAY.z0 + 0.08];
  bayPile.put(m.access, CUBE, [coverAt[0] + Math.cos(1.2) * wires.w / 2 - 0.01, wires.y, coverAt[2] + Math.sin(1.2) * wires.w / 2], [0, -1.2, 0], [wires.w, wires.h, 0.02]);
  bayPile.done();

  // The hatch: hinged on its aft edge, it swings open into the bay.
  const hatch = new THREE.Group();
  hatch.name = 'quarters-hatch';
  hatch.position.set(back + 0.015, hy, HATCH.z0);
  bay.add(hatch);
  const plate = new THREE.Mesh(CUBE, [m.plate, m.plate, m.plate, m.plate, m.plate, m.plate]);
  plate.material = [m.access, m.dark, m.dark, m.dark, m.dark, m.dark];
  plate.scale.set(0.03, HATCH.y1 - HATCH.y0 - 0.01, HATCH.z1 - HATCH.z0 - 0.01);
  plate.position.set(0, 0, (HATCH.z1 - HATCH.z0) / 2);
  hatch.add(plate);
  const handle = new THREE.Mesh(CUBE, m.steel);
  handle.scale.set(0.03, 0.14, 0.025);
  handle.position.set(0.03, 0, HATCH.z1 - HATCH.z0 - 0.08);
  hatch.add(handle);

  // The motivator, in the hollow: a drum wound with copper coils, capped, with a glowing core
  // that brightens while it is worked on.
  const motivator = new THREE.Group();
  motivator.name = 'quarters-motivator';
  motivator.position.set(mx, hy, hz);
  bay.add(motivator);
  const drum = heap(motivator);
  drum.put(m.tank, ROUND, [0, 0, 0], along('z'), [0.12, 0.6, 0.12]);
  for (const k of [-1, 1]) drum.put(m.dark, ROUND, [0, 0, k * 0.31], along('z'), [0.15, 0.05, 0.15]);
  for (let i = 0; i < 5; i += 1) drum.put(m.copper, new THREE.TorusGeometry(1, 0.13, 4, 10), [0, 0, -0.2 + i * 0.1], [0, 0, 0], [0.13, 0.13, 0.13]);
  drum.put(m.dark, CUBE, [0.1, 0, 0], [0, 0, 0], [0.04, 0.1, 0.2]);
  drum.done();
  const heart = new THREE.Mesh(ROUND, m.ember);
  heart.scale.set(0.035, 0.16, 0.035);
  heart.rotation.x = Math.PI / 2;
  heart.position.set(0.125, 0, 0);
  motivator.add(heart);
  const ember = glow(motivator, '#FF9A4A', 0.35, 0.16, 0, 0, 0.35);

  // The sparks: a burst of hot points thrown out of the hollow, falling to the deck.
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  const dot = canvasTex(32, 32, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const sparks = new THREE.Points(geometry, new THREE.PointsMaterial({ size: 0.06, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  sparks.visible = false;
  sparks.frustumCulled = false;
  bay.add(sparks);
  // And a short streak behind each, where it was a moment before.
  const trail = new THREE.BufferGeometry();
  trail.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 6), 3));
  trail.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 6), 3));
  const streaks = new THREE.LineSegments(trail, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
  streaks.visible = false;
  streaks.frustumCulled = false;
  bay.add(streaks);
  const flash = glow(bay, '#FFD9A0', 0.9, back + 0.08, hy, hz, 0);

  // The lights: the core's glow, a warm lamp overhead, a low red one by the station, and the work
  // lamp in the bay.
  const lamp = (color, intensity, distance, at) => {
    const light = new THREE.PointLight(color, intensity, distance, 1.5);
    light.position.set(...at);
    frame.add(light);
    return light;
  };
  const coreLight = lamp('#FFAE6E', CORE_LIGHT, 2.7, [cx, 1.14, cz - 0.76]);
  lamp('#E1E8ED', 2.8, 5, [0.7, 2.05, 1.0]);
  lamp('#FF6546', 0.85, 2.5, [W - 0.6, 0.6, 2.4]);
  const workLight = lamp('#FFE0B4', WORK, 3.4, [back + 0.5, 1.65, hz - 0.15]);
  frame.remove(workLight);
  bay.add(workLight);

  return {
    indicators, column, sleeve, hoops, halos, blinks, hatch, motivator, heart, ember, sparks, streaks, flash, coreLight, workLight, workGlow, alarm: alarmLamp(frame, ENGINE),
    origin: [back + 0.06, hy + 0.02, hz],
    open: 0, target: false, click: 0, fixed: 0, burst: null, spin: 0, now: 0, last: null,
  };
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const shared = surfaces();
  const m = {
    deck: std('#FFFFFF', { rough: 0.85, metal: 0.2, side: THREE.DoubleSide }),
    deckDark: std('#B4B4B4', { rough: 0.8, metal: 0.25, side: THREE.DoubleSide }),
    ceiling: std('#7A7C80', { rough: 0.9, side: THREE.DoubleSide }),
    ceilingDark: std('#4C4F54', { rough: 0.9, side: THREE.DoubleSide }),
    pad: shared.quilt.clone(),
    machine: std('#C4C4C4', { rough: 0.75, metal: 0.3, side: THREE.DoubleSide }),
    grille: std('#FFFFFF', { rough: 0.7, metal: 0.3, emissive: '#FFFFFF', ei: 0.3 }),
    underGlow: std('#FFFFFF', { rough: 0.7, metal: 0.3, emissive: '#FFFFFF', ei: 0.45 }),
    hazard: shared.hazard,
    frame: shared.frame,
    jamb: std('#6E7176', { rough: 0.7, metal: 0.3 }),
    sill: std('#3A3C40', { rough: 0.6, metal: 0.5 }),
    dark: std('#2E3034', { rough: 0.7, metal: 0.4 }),
    steel: std('#8C9096', { rough: 0.4, metal: 0.7 }),
    strip: basic('#FFE6C2'),
    bulb: basic('#FFE2B0'),
    bulbCool: basic('#DDEBFF'),
    mattress: std('#B5A486', { rough: 1 }),
    pillow: std('#D8D1BF', { rough: 1 }),
    quiltRed: std('#6E3A2E', { rough: 1, side: THREE.DoubleSide }),
    quiltOlive: std('#5A5F42', { rough: 1, side: THREE.DoubleSide }),
    towel: std('#A8A08A', { rough: 1 }),
    duffel: std('#4E4A36', { rough: 1 }),
    boot: std('#2B2420', { rough: 0.8 }),
    jacket: std('#4F5338', { rough: 0.95 }),
    helmet: std('#C9C6BC', { rough: 0.5, metal: 0.1 }),
    lockerIn: std('#3C423D', { rough: 0.85, side: THREE.BackSide }),
    lockerEdge: std('#59625A', { rough: 0.7, metal: 0.3 }),
    lockers: [0, 1, 2].map(() => std('#FFFFFF', { rough: 0.7, metal: 0.3 })),
    curtain: std('#6B4A35', { rough: 1, side: THREE.DoubleSide }),
    mug: std('#8C4A33', { rough: 0.6 }),
    card: std('#D6CCB0', { rough: 0.9 }),
    tank: std('#626669', { rough: 0.78, metal: 0.3 }),
    band: std('#7A4A30', { rough: 0.8 }),
    drum: std('#FFFFFF', { rough: 0.7, metal: 0.3 }),
    pipe: shared.pipe,
    pipeRed: std('#76503A', { rough: 0.7, metal: 0.2 }),
    flange: std('#5C6065', { rough: 0.5, metal: 0.6 }),
    wheel: std('#86563A', { rough: 0.7, metal: 0.3 }),
    desk: std('#3A3D42', { rough: 0.6, metal: 0.4 }),
    key: std('#B9BCB2', { rough: 0.6 }),
    blinkA: basic('#E0452E'),
    blinkB: basic('#F2B33D'),
    core: new THREE.MeshBasicMaterial({ map: slots(), transparent: true, toneMapped: false, depthWrite: false }),
    sleeve: basic('#FF9A40', { opacity: 0.22, additive: true, side: THREE.DoubleSide }),
    hoop: basic('#E6F4FF'),
    hollow: std('#2A2C30', { rough: 0.8, side: THREE.BackSide }),
    plate: std('#7E8287', { rough: 0.6, metal: 0.4 }),
    access: std('#FFFFFF', { rough: 0.6, metal: 0.4 }),
    copper: std('#B87333', { rough: 0.35, metal: 0.8 }),
    ember: basic('#FF8A3A'),
    tool: std('#C9A227', { rough: 0.6, metal: 0.3 }),
    grip: std('#1E1F22', { rough: 0.8 }),
    toolbox: std('#8E2B22', { rough: 0.6, metal: 0.3 }),
    cable: std('#1A1A1C', { rough: 0.7 }),
    cableRed: std('#7E2A22', { rough: 0.7 }),
    pipeBright: std('#9E2C22', { rough: 0.5, metal: 0.3 }),
    hose: std('#8E9096', { rough: 0.5, metal: 0.5, flat: false }),
    alcove: std('#3E3A33', { rough: 1, side: THREE.BackSide }),
    stripDim: basic('#C9B89A'),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
  };
  m.deck.map = deckTile('#6C6F74');
  m.deckDark.map = deckTile('#5E6166');
  m.pad.side = THREE.DoubleSide;
  m.pad.color.set('#948E84');
  m.machine.map = machinery();
  m.grille.map = grille(false);
  m.grille.emissiveMap = grille(true);
  m.underGlow.map = grille(false);
  m.underGlow.emissiveMap = grille(true);
  m.drum.map = drumSkin();
  m.access.map = accessPlate();
  m.lockers.forEach((material, i) => {
    material.map = lockerDoor();
  });
  const bunks = buildBunks(zones.bunks, m);
  const engine = buildEngine(zones.engine, m);
  const own = { bunks, engine, m, curtain: { open: 0, target: false, click: 0 }, locker: { open: 0, target: false, click: 0 } };
  drawCurtain(own);
  return own;
}

// The curtain, `open` of the way from half drawn to pulled right across the bunk.
function drawCurtain(own) {
  const { curtain, rail } = own.bunks;
  const run = rail.to - rail.from;
  const k = ease(own.curtain.open);
  const wide = run * (0.5 + 0.5 * k);
  curtain.scale.set(wide, 1, 1.5 - 0.6 * k);
}

// A click flips which way a part is going; `p` moves it there.
function toggle(state, part, p, allowed = true) {
  if (state.count !== part.click) {
    part.click = state.count;
    if (allowed) part.target = !part.target;
  }
  const e = ease(p);
  part.open = part.target ? Math.max(part.open, e) : Math.min(part.open, 1 - e);
}

export const controls = [
  {
    id: 'quarters-curtain', part: 'quarters-curtain', kind: 'curtain', label: 'Bunk curtain', seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.bunks) return;
      toggle(state, own.curtain, p);
      drawCurtain(own);
    },
  },
  {
    id: 'quarters-locker', part: 'quarters-locker', kind: 'door', label: 'Locker', seconds: 0.8,
    move: (p, own, state) => {
      if (!own?.bunks) return;
      toggle(state, own.locker, p);
      own.bunks.locker.rotation.y = 1.9 * ease(own.locker.open);
    },
  },
  {
    id: 'quarters-bunk', part: 'quarters-bunk', kind: 'seat', act: 'sit', label: 'Lower bunk: sit on its edge',
    seat: { eye: point(B, -0.95, 1.02, 1.7), look: point(B, -0.6, 0.9, -1.2), stand: point(B, -0.7, 0, 1.25) },
  },
  ...[1, 2, 3, 4].map((n) => ({
    id: `quarters-lamp-${n}`, part: `quarters-lamp-${n}`, kind: 'switch', label: 'Reading lamp: on or off', seconds: 0.2,
    move: (p, own, state) => {
      const bunks = own?.bunks;
      if (!bunks || state.count === bunks.clicks[n - 1]) return;
      bunks.clicks[n - 1] = state.count;
      bunks.lit[n - 1] = !bunks.lit[n - 1];
      bunks.lamps[n - 1].material.color.set(bunks.lit[n - 1] ? '#FFE2B0' : '#3A332A');
      bunks.reading.intensity = READING * (bunks.lit.filter(Boolean).length / 4);
    },
  })),
  {
    id: 'quarters-hatch', part: 'quarters-hatch', kind: 'panel', label: 'Hyperdrive access panel', seconds: 1.1,
    move: (p, own, state) => {
      const engine = own?.engine;
      if (!engine) return;
      toggle(state, engine, p);
      engine.hatch.rotation.y = 1.85 * ease(engine.open);
    },
  },
  {
    id: 'quarters-motivator', part: 'quarters-motivator', kind: 'panel', label: 'Hyperdrive motivator: repair', seconds: BURST,
    move: (p, own, state) => {
      const engine = own?.engine;
      if (!engine || state.count === engine.fixed) return;
      engine.fixed = state.count;
      if (engine.open > 0.8) engine.burst = { start: engine.now, seed: state.count };
    },
  },
];

// Every frame: the core breathes and its hoops turn, faster and brighter in flight and brightest
// in the jump; the breaker lamps blink; a burst of sparks flies and falls and the work lamp jumps
// with it.
export function idle(t, own, drive = {}) {
  const engine = own?.engine;
  if (!engine) return;
  blinkStatus(t, engine.indicators, 1.7);
  const dt = engine.last === null ? 0 : Math.min(0.1, Math.max(0, t - engine.last));
  engine.last = t;
  engine.now = t;
  const pulse = drive.cloister ? 0.5 + 0.5 * Math.sin(t * 2.4 * Math.PI * 2) : 0;
  for (const lamp of [engine.alarm, own.bunks.alarm]) lamp.material.color.copy(DARK).lerp(ALARM, pulse);
  const flight = drive.flight ?? 0;
  const jump = drive.phase === 'jump' ? 1 : 0;
  const breath = 1 + 0.12 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 5.1);
  const power = breath * (1 + 0.7 * flight + 0.9 * jump);
  engine.spin += dt * (0.9 + 2.5 * flight + 4 * jump);
  engine.hoops[0].rotation.x = engine.spin;
  engine.hoops[1].rotation.x = -engine.spin * 1.3;
  engine.column.material.color.setScalar(Math.min(1.4, 0.6 + 0.4 * power));
  engine.sleeve.material.opacity = Math.min(0.6, 0.18 * power);
  for (const halo of engine.halos) halo.material.opacity = Math.min(0.9, 0.36 * power);
  engine.coreLight.intensity = CORE_LIGHT * power;
  engine.blinks.forEach((lit, i) => {
    lit.visible = Math.sin(t * (1.3 + i * 0.7) + i * 2.1) > -0.2;
  });
  // The sparks, while a burst lasts.
  const burst = engine.burst;
  const since = burst ? t - burst.start : Infinity;
  let flare = 0;
  if (since >= 0 && since < BURST) {
    const position = engine.sparks.geometry.attributes.position;
    const color = engine.sparks.geometry.attributes.color;
    const line = engine.streaks.geometry.attributes.position;
    const tint = engine.streaks.geometry.attributes.color;
    const [ox, oy, oz] = engine.origin;
    const at = (vx, vy, vz, age) => [ox + vx * age, Math.max(0.015, oy + vy * age - 4.9 * age * age), oz + vz * age];
    for (let i = 0; i < SPARKS; i += 1) {
      const n = i + burst.seed * 131;
      const launch = hash(n) * hash(n + 5) * (BURST - 0.6);
      const life = 0.3 + 0.5 * hash(n + 1);
      const age = since - launch;
      if (age < 0 || age > life) {
        position.setXYZ(i, ox, -10, oz);
        color.setXYZ(i, 0, 0, 0);
        line.setXYZ(i * 2, ox, -10, oz);
        line.setXYZ(i * 2 + 1, ox, -10, oz);
        continue;
      }
      const vx = 0.8 + 2.6 * hash(n + 2);
      const vy = -0.6 + 2.6 * hash(n + 3);
      const vz = (hash(n + 4) - 0.5) * 3.0;
      const heat = 1 - age / life;
      const [r, g, b] = [1, 0.5 + 0.5 * heat, 0.15 + 0.7 * heat * heat];
      position.setXYZ(i, ...at(vx, vy, vz, age));
      color.setXYZ(i, r, g, b);
      line.setXYZ(i * 2, ...at(vx, vy, vz, age));
      line.setXYZ(i * 2 + 1, ...at(vx, vy, vz, Math.max(0, age - 0.045)));
      tint.setXYZ(i * 2, r, g, b);
      tint.setXYZ(i * 2 + 1, r * 0.4, g * 0.2, 0);
    }
    for (const attribute of [position, color, line, tint]) attribute.needsUpdate = true;
    engine.sparks.visible = true;
    engine.streaks.visible = true;
    flare = (since < BURST - 0.5 ? 1 : (BURST - since) / 0.5) * (hash(Math.floor(since * 24) + burst.seed * 17) > 0.45 ? 1 : 0.25);
  } else {
    engine.sparks.visible = false;
    engine.streaks.visible = false;
    if (burst) engine.burst = null;
  }
  engine.flash.material.opacity = 0.8 * flare;
  engine.ember.material.opacity = 0.3 + 0.6 * flare + 0.1 * Math.sin(t * 3);
  engine.workLight.intensity = WORK * (1 + 1.6 * flare);
  engine.workLight.color.set(flare > 0.5 ? '#FFD8A0' : '#FFE0B4');
  engine.workGlow.material.opacity = 0.8 + 0.2 * flare;
}
