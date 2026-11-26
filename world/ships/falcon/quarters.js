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
import { bin, blinkStatus, bolts, cushion, hash, junction, mesh, painted, ribbedHose, soilAtFloor, surfaces } from './kit.js';
import { THREE, std, basic, canvasTex, glow, sign } from '../../../storyboard/rig.js';
import { RING, QUARTERS, ring, roomPoint } from './plan.js';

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
const WORK = 2.35;                                  // the work lamp's light, at rest
const READING = 2.55;                               // combined output of the four berth lamps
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

// The dark cast steel of the repairs alcove takes highlights on the rubbed edges and holds
// streaks of oil around its seams.
function grease(pen, w, h, base, seed) {
  const light = pen.createLinearGradient(0, 0, w * 0.86, h);
  light.addColorStop(0, base[0]);
  light.addColorStop(0.56, base[1]);
  light.addColorStop(1, base[2]);
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 410; i += 1) {
    pen.fillStyle = i % 5 ? 'rgba(13,14,17,0.14)' : 'rgba(157,168,179,0.14)';
    pen.fillRect(hash(i + seed) * w, hash(i * 3 + seed) * h, 1 + hash(i + 17) * 5, 0.8 + hash(i + 21) * 7);
  }
  for (let i = 0; i < 17; i += 1) {
    const x = w * hash(i * 3.2 + seed);
    const y = h * hash(i * 5.1 + seed);
    const run = pen.createLinearGradient(0, y, 0, y + h * 0.23);
    run.addColorStop(0, 'rgba(13,10,8,0.40)');
    run.addColorStop(1, 'rgba(13,10,8,0)');
    pen.fillStyle = run;
    pen.fillRect(x, y, 1 + hash(i + 23) * 4, h * 0.23);
  }
}

function metalFace(style) {
  return painted((pen, w, h) => {
    grease(pen, w, h, ['#59606A', '#444B52', '#343A40'], 72 + style);
    pen.fillStyle = '#272D32';
    pen.fillRect(5, 5, w - 10, h - 10);
    pen.fillStyle = '#5F6770';
    pen.fillRect(6, h - 7, w - 12, 2);
    pen.fillRect(w - 7, 6, 2, h - 12);
    pen.fillStyle = '#899099';
    bolts(pen, [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]], 3);
    pen.fillStyle = '#181D23';
    if (style === 0) {
      pen.fillRect(w * 0.17, h * 0.37, w * 0.58, h * 0.27);
      pen.fillStyle = '#988E7F';
      pen.fillRect(w * 0.41, h * 0.72, w * 0.17, 3);
    } else if (style === 1) {
      for (let i = 0; i < 6; i += 1) {
        const y = h * (0.22 + i * 0.10);
        pen.fillStyle = '#161B20';
        pen.fillRect(w * 0.17, y, w * 0.66, h * 0.055);
        pen.fillStyle = '#575F67';
        pen.fillRect(w * 0.17, y + h * 0.055, w * 0.66, 1);
      }
    } else {
      pen.fillRect(w * 0.08, h * 0.3, w * 0.86, h * 0.41);
      for (let i = 0; i < 5; i += 1) {
        pen.fillStyle = i === 2 ? '#814338' : '#69727A';
        pen.fillRect(w * 0.13, h * (0.34 + i * 0.064), w * 0.25, 2);
      }
    }
  }, [136, 96], { rough: 0.78, metal: 0.18, bump: 0.002 });
}

function accessPlate() {
  return painted((pen, w, h) => {
    grease(pen, w, h, ['#515963', '#3C434B', '#333A40'], 14);
    pen.fillStyle = '#22282D';
    pen.fillRect(w * 0.045, h * 0.07, w * 0.9, h * 0.86);
    pen.fillStyle = '#5A636C';
    pen.fillRect(w * 0.06, h * 0.87, w * 0.88, 3);
    pen.fillRect(w * 0.86, h * 0.08, 3, h * 0.8);
    pen.fillStyle = '#818387';
    bolts(pen, [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]], 4);
    pen.fillStyle = '#797871';
    pen.font = 'bold 12px monospace';
    pen.fillText('MOTIVATOR', w * 0.10, h * 0.95, w * 0.48);
  }, [192, 176], { rough: 0.8, metal: 0.2, bump: 0.003 });
}

// The engineering panel's face: gauges with their needles, rows of lamps and a strip readout.
function gauges(pen, w, h) {
  pen.scale(w / 500, h / 286);
  w = 500;
  h = 286;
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
const along = (axis) => (axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]);

// A quilt's edge thrown over a bunk's front: a sheet `wide` across that runs off the mattress, over
// the lip and hangs down the front, its folds deepening toward a hem that does not hang level.
// Made in the bunk's frame from the front's top edge: x across, y up, z out over the bunk (into
// the room is -z). `seed` makes each one hang its own way.
const DRAPE = [[0.74, 0.013], [0.63, 0.028], [0.42, 0.053], [0.27, 0.035], [0.14, 0.05], [0.06, 0.062], [-0.005, 0.058], [-0.04, 0.026], [-0.055, -0.08], [-0.06, -0.2]];
function drape(wide, seed) {
  const across = 14;
  const rows = DRAPE.length - 1;
  const position = [];
  const uv = [];
  for (let j = 0; j <= rows; j += 1) {
    const [dz, dy] = DRAPE[j];
    const hang = Math.max(0, (j - 6) / (rows - 6));  // 0 on the mattress to 1 at the hem
    for (let i = 0; i <= across; i += 1) {
      const u = i / across;
      const fold = Math.sin(u * Math.PI * (3 + hash(seed) * 2) + hash(seed + 1) * 6) * 0.5 + Math.sin(u * Math.PI * 7.3 + seed) * 0.22;
      const hem = hang === 1 ? (hash(seed * 3 + i) - 0.5) * 0.05 - 0.04 * Math.sin(u * Math.PI) : 0;
      const crease = (0.071 * fold + 0.023 * Math.sin(u * 26 + j * 0.54)) * Math.sin(Math.PI * j / rows);
      position.push((u - 0.5) * wide * (1 + 0.06 * hang), dy + hem + crease - 0.02 * hang * Math.abs(fold), dz - 0.05 * hang * fold);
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

function roomLamp(parent, color, intensity, distance, at) {
  const light = new THREE.PointLight(color, intensity, distance, 1.5);
  light.position.set(...at);
  parent.add(light);
  return light;
}

///////////////
// The bunks
///////////////

// The berths' mouths in the back wall: two columns, each `half` either side of its middle `x`,
// the lower tier from y0 to y1 and the upper from y2 to y3, the corners rounded by `round`.
const BERTH = { bed: 0.85, x: 1.0, half: 0.86, tiers: [[0.3, 1.02], [1.12, 1.74]], round: 0.12 };
const READOUTS = ['14', '07', '32', '21'];
const SEGMENTS = ['012345', '12', '01643', '01236', '5612', '05623', '056234', '012', '0123456', '012356'];

// A berth's readout (33): two red digits, segmented, on black behind a smoked glass.
function readout(digits) {
  return (pen, w, h) => {
    pen.fillStyle = '#141315';
    pen.fillRect(0, 0, w, h);
    const spans = [[1, 0, 3, 1], [4, 1, 1, 3], [4, 5, 1, 3], [1, 8, 3, 1], [0, 5, 1, 3], [0, 1, 1, 3], [1, 4, 3, 1]];
    const unit = h * 0.066;
    [...digits].forEach((digit, i) => {
      const x = (i ? 0.55 : 0.23) * w;
      const y = h * 0.20;
      spans.forEach(([sx, sy, sw, sh], j) => {
        pen.fillStyle = SEGMENTS[Number(digit)].includes(String(j)) ? '#BC3F34' : '#271A1C';
        pen.fillRect(x + sx * unit, y + sy * unit, sw * unit, sh * unit);
      });
    });
  };
}

function roundedMouth(path, x0, y0, x1, y1, k) {
  path.moveTo(x0 + k, y0);
  path.lineTo(x1 - k, y0);
  path.quadraticCurveTo(x1, y0, x1, y0 + k);
  path.lineTo(x1, y1 - k);
  path.quadraticCurveTo(x1, y1, x1 - k, y1);
  path.lineTo(x0 + k, y1);
  path.quadraticCurveTo(x0, y1, x0, y1 - k);
  path.lineTo(x0, y0 + k);
  path.quadraticCurveTo(x0, y0, x0 + k, y0);
  return path;
}

// The back wall the berths are let into, seen from the room: a flat outline across the room, up
// to the ceiling there, with a rounded mouth for each berth.
function berthFace(W, top) {
  const shape = new THREE.Shape([new THREE.Vector2(-W, 0), new THREE.Vector2(W, 0), new THREE.Vector2(W, top), new THREE.Vector2(-W, top)]);
  for (const s of [-1, 1]) {
    for (const [y0, y1] of BERTH.tiers) {
      const [x0, x1, k] = [s * BERTH.x - BERTH.half, s * BERTH.x + BERTH.half, BERTH.round];
      shape.holes.push(roundedMouth(new THREE.Path(), x0, y0, x1, y1, k));
    }
  }
  return new THREE.ShapeGeometry(shape, 4);
}

function buildBunks(zone, m) {
  const frame = new THREE.Group();
  frame.name = 'falcon-bunks';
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
  for (const s of [-1, 1]) {
    pile.put(m.pad, side, [s * W, 0, 0], [0, -Math.PI / 2, 0]);
    for (const z of [0.64, 1.25, 1.85]) {
      pile.put(m.berthRim, CUBE, [s * (W - 0.035), 1.25, z], [0, 0, 0], [0.06, 1.46, 0.026]);
    }
  }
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
  const soft = bin();
  const axes = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  const lampCollar = new THREE.TorusGeometry(1, 0.14, 7, 20);
  [-1, 1].forEach((s, k) => {
    const cx = s * BERTH.x;
    BERTH.tiers.forEach(([y0, y1], i) => {
      const n = k * 2 + i;
      // The alcove, lined dark, and the rim round its mouth.
      pile.put(m.alcove, CUBE, [cx, (y0 + y1) / 2, (front + D) / 2], [0, 0, 0], [length, y1 - y0 + 0.04, D - front + 0.02]);
      const w = BERTH.half;
      const lip = 0.025;
      const rim = roundedMouth(new THREE.Shape(), -w - lip, y0 - lip, w + lip, y1 + lip, BERTH.round + lip);
      rim.holes.push(roundedMouth(new THREE.Path(), -w + lip, y0 + lip, w - lip, y1 - lip, BERTH.round - lip));
      pile.put(m.berthRim, new THREE.ExtrudeGeometry(rim, { depth: 0.034, bevelThickness: 0.009, bevelSize: 0.008, bevelSegments: 1, curveSegments: 4 }), [cx, 0, front + 0.012], [0, Math.PI, 0]);
      // The mattress, the pillow at the head (by the middle of the room), and the blanket thrown
      // back, its edge draped over the lip and hanging down the wall below the mouth.
      const level = y0 + 0.02;
      const topOf = level + 0.14;
      cushion(soft, [cx, level + 0.0675, z], axes, [(length - 0.12) / 2, (BERTH.bed - 0.06) / 2, 0.0675]);
      const head = cx - s * (BERTH.half - 0.28);
      const pillow = new THREE.SphereGeometry(1, 18, 10);
      const points = pillow.attributes.position;
      for (let k = 0; k < points.count; k += 1) {
        const [x, y, z] = [points.getX(k), points.getY(k), points.getZ(k)];
        const crease = (z + x * 0.24) / 0.17;
        const sag = Math.max(0, y) * (0.47 * Math.exp(-crease * crease) + 0.09 * x + 0.053 * Math.sin(x * 9 + z * 5));
        points.setY(k, Math.max(-0.61, y - sag));
      }
      pillow.computeVertexNormals();
      pile.put(m.pillow, pillow, [head, topOf + 0.03, z + 0.055], [0, 0.16 * s, 0], [0.24, 0.072, 0.26]);
      pile.put(quilts[n], drape(length * 0.64, n + 1), [cx + s * 0.256, topOf, front], [0, 0.025 * s, 0]);
      pipe(pile, m.berthRim, m.bunkSteel, [cx - w + 0.075, level + 0.115, front - 0.04], [cx + w - 0.075, level + 0.115, front - 0.04], 0.025);
      // The round lamp fitting in the alcove's back wall over the pillow (33): a ring, a lens.
      const lampY = Math.min(y1 - 0.125, topOf + 0.36);
      const lampX = cx - s * 0.25;
      const lampZ = D - 0.065;
      pile.put(m.berthRim, ROUND, [lampX, lampY, lampZ + 0.014], along('z'), [0.108, 0.035, 0.108]);
      pile.put(m.bunkSteel, lampCollar, [lampX, lampY, lampZ - 0.008], [0, 0, 0], [0.105, 0.105, 0.105]);
      for (const dx of [-1, 1]) {
        pile.put(m.bunkSteel, FINE, [lampX + dx * 0.111, lampY + 0.058, lampZ + 0.004], along('z'), [0.014, 0.019, 0.014]);
      }
      const bulb = new THREE.Mesh(DOME, std('#77746E', { emissive: '#B9A68A', ei: 0.24, rough: 0.5, flat: false }));
      bulb.scale.set(0.091, 0.033, 0.091);
      bulb.position.set(lampX, lampY, lampZ - 0.012);
      bulb.rotation.x = -Math.PI / 2;
      frame.add(bulb);
      const hit = new THREE.Mesh(CUBE, m.hidden);
      hit.scale.set(0.23, 0.23, 0.09);
      hit.position.set(lampX, lampY, lampZ - 0.04);
      hit.name = `quarters-lamp-${n + 1}`;
      frame.add(hit);
      lamps.push(bulb);
      // The display by the head end of the opening, sunk into a small stamped bezel.
      const readX = s * 0.074;
      const readY = lampY - 0.09;
      pile.put(m.bunkSteel, CUBE, [readX, readY, front - 0.016], [0, 0, 0], [0.14, 0.08, 0.029]);
      sign(frame, 0.111, 0.052, readout(READOUTS[n]), { x: readX, y: readY, z: front - 0.032, ry: Math.PI, ppm: 750 });
    });
  });
  mesh(frame, soft, m.mattress, 'quarters-mattresses');
  // A ladder up to the upper port berth, a towel over its lip, and a bag and boots on the deck.
  for (const x of [-0.3, -0.62]) pile.put(m.steel, FINE, [x, 0.87, front - 0.1], [-0.06, 0, 0], [0.016, 1.74, 0.016]);
  for (const y of [0.3, 0.62, 0.94, 1.26]) pile.put(m.steel, FINE, [-0.46, y, front - 0.1 + 0.06 * (0.87 - y) / 0.87], [0, 0, Math.PI / 2], [0.013, 0.32, 0.013]);
  pile.put(m.towel, CUBE, [-1.4, 1.2, front - 0.04], [0, 0, 0.04], [0.32, 0.2, 0.05]);
  pile.put(m.duffel, ROUND, [1.67, 0.15, front - 0.25], [0, 0.15, Math.PI / 2], [0.15, 0.6, 0.15]);
  pile.put(m.dark, new THREE.TorusGeometry(1, 0.15, 4, 10, Math.PI), [1.67, 0.27, front - 0.25], [0, 0.15, 0], [0.09, 0.12, 0.09]);
  for (const dx of [0, 0.15]) {
    pile.put(m.boot, CUBE, [-1.53 + dx, 0.1, front - 0.2], [0, 0.2, 0], [0.11, 0.2, 0.13]);
    pile.put(m.boot, CUBE, [-1.53 + dx, 0.045, front - 0.27], [0, 0.2, 0], [0.11, 0.09, 0.26]);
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
  roomLamp(frame, '#C9D3E6', 0.68, 4.2, [0.45, 1.87, 0.8]);
  const reading = roomLamp(frame, '#FFE4BF', READING, 2.25, [-0.72, 1.18, front - 0.24]);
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
  return { curtain, rail: RAIL, locker: doorOf, alarm: alarmLamp(frame, BUNKS), lamps, reading, lit: [true, true, true, true], clicks: [0, 0, 0, 0] };
}

///////////////
// The engine room and the access bay
///////////////

function buildEngine(zone, m) {
  const frame = new THREE.Group();
  frame.name = 'falcon-engine';
  frame.position.set(...ring(E, R1));
  frame.rotation.y = E;
  zone.add(frame);
  const pile = heap(frame);
  const { deep: D, half: W, high: H } = ENGINE;
  // The shell. The port wall stands open on the bay.
  pile.put(m.deckDark, face(2 * W, D), [0, 0, D / 2], [-Math.PI / 2, 0, 0]);
  pile.put(m.ceilingDark, face(2 * W, D - FRONT), [0, H, (D + FRONT) / 2], [Math.PI / 2, 0, 0]);
  frontWall(pile, m.machine, ENGINE);
  pile.put(m.machine, face(2 * W, H), [0, H / 2, D], [0, Math.PI, 0]);
  for (const x of [-1.55, 0, 1.55]) {
    pile.put(m.duct, CUBE, [x, 1.05, D - 0.048], [0, 0, 0], [1.26, 1.86, 0.09]);
    pile.put(m.grille, face(1.15, 1.73), [x, 1.05, D - 0.095], [0, Math.PI, 0]);
    for (const dx of [-0.63, 0.63]) {
      pile.put(m.flange, CUBE, [x + dx, 1.05, D - 0.115], [0, 0, 0], [0.045, 1.88, 0.10]);
    }
  }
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
    for (const dz of [-1, 1]) {
      pile.put(m.duct, CUBE, [cx + s * 0.5, 0.18, cz + dz * 0.31], [-dz * 0.23, 0, 0], [0.25, 0.29, 0.15]);
    }
  }
  pile.put(m.drum, new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), [cx, DRUM.y, cz], along('x'), [DRUM.r, DRUM.long, DRUM.r]);
  for (const s of [-1, 1]) {
    pile.put(m.flange, ROUND, [cx + s * (DRUM.long / 2 + 0.03), DRUM.y, cz], along('x'), [DRUM.r + 0.03, 0.06, DRUM.r + 0.03]);
    pile.put(m.steel, ROUND, [cx + s * (DRUM.long / 2 + 0.08), DRUM.y, cz], along('x'), [0.2, 0.06, 0.2]);
    for (const k of [0.36, 0.62]) pile.put(m.band, new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), [cx + s * DRUM.long * (k - 0.5) * -1, DRUM.y, cz], along('x'), [DRUM.r + 0.012, 0.07, DRUM.r + 0.012]);
    for (let n = 0; n < 8; n += 1) {
      const a = n * TAU / 8;
      pile.put(m.duct, FINE, [cx + s * 0.79, DRUM.y + 0.455 * Math.cos(a), cz + 0.455 * Math.sin(a)], along('x'), [0.029, 0.035, 0.029]);
    }
    const neck = [cx + s * 0.48, DRUM.y + 0.29, cz - 0.37];
    pile.put(m.flange, CUBE, [neck[0], neck[1], neck[2] + 0.014], [-0.5, 0, 0], [0.19, 0.17, 0.07]);
    pipe(pile, m.pipeRed, m.flange, neck, [cx + s * 0.93, DRUM.y + 0.46, cz - 0.41], 0.044);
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
  pile.put(m.duct, CUBE, [W - 0.065, 1.5, 1.8], [0, 0, 0], [0.13, 0.86, 1.57]);
  sign(frame, 1.5, 0.8, gauges, { x: W - 0.132, y: 1.5, z: 1.8, ry: -Math.PI / 2, ppm: 320 });
  pile.put(m.dark, CUBE, [W - 0.22, 0.42, 1.8], [0, 0, 0], [0.4, 0.84, 1.5]);
  for (const z of [1.24, 1.80, 2.36]) {
    pile.put(m.duct, CUBE, [W - 0.425, 0.48, z], [0, 0, 0], [0.035, 0.27, 0.29]);
    for (const y of [0.41, 0.46, 0.51, 0.56]) {
      pile.put(m.flange, CUBE, [W - 0.447, y, z], [0, 0, 0], [0.026, 0.012, 0.24]);
    }
  }
  pile.put(m.desk, CUBE, [W - 0.27, 0.92, 1.8], [0, 0, 0.32], [0.5, 0.06, 1.5]);
  for (let i = 0; i < 12; i += 1) {
    pile.put(i % 3 ? m.key : m.blinkB, CUBE, [W - 0.27 - 0.12 + (i % 2) * 0.16, 0.97 - (i % 2) * 0.05, 1.25 + Math.floor(i / 2) * 0.2], [0, 0, 0.32], [0.06, 0.02, 0.07]);
  }
  // Caged lamps in the ceiling.
  for (const [x, z] of [[-1.3, 1.0], [1.3, 1.0]]) {
    pile.put(m.bulbCool, ROUND, [x, H - 0.03, z], [0, 0, 0], [0.12, 0.03, 0.12]);
    pile.put(m.steel, new THREE.TorusGeometry(1, 0.08, 4, 12), [x, H - 0.06, z], [Math.PI / 2, 0, 0], [0.14, 0.14, 0.14]);
  }

  pile.done();
  const coreLight = roomLamp(frame, '#FFAE6E', CORE_LIGHT, 2.7, [cx, 1.14, cz - 0.76]);
  roomLamp(frame, '#DAE4F2', 2.1, 5, [0.7, 2.05, 1.0]);
  roomLamp(frame, '#E57562', 0.65, 2.5, [W - 0.6, 0.6, 2.4]);
  return {
    ...buildBay(frame, m), indicators, column, sleeve, hoops, halos, blinks, coreLight, alarm: alarmLamp(frame, ENGINE),
    spin: 0, now: 0, last: null,
  };
}

// The access bay shares the engine zone and its local coordinates.
function buildBay(frame, m) {
  const bay = new THREE.Group();
  bay.name = 'falcon-bay';
  frame.add(bay);
  const bayPile = heap(bay);
  const bx = (BAY.x0 + BAY.x1) / 2;
  const bz = (BAY.z0 + BAY.z1) / 2;
  const bw = BAY.x0 - BAY.x1;
  const bd = BAY.z1 - BAY.z0;
  const cold = m.baySteel;
  const iron = m.bayIron;
  const black = m.bayRecess;
  const edge = m.bayEdge;
  const back = BAY.x1;
  const hz = (HATCH.z0 + HATCH.z1) / 2;
  const hy = (HATCH.y0 + HATCH.y1) / 2;
  const width = HATCH.z1 - HATCH.z0;
  const height = HATCH.y1 - HATCH.y0;
  const at = (x, y, z) => [back + x, y, z];
  const shell = (w, h, x, y, z, yaw) => bayPile.put(m.bayWall, face(w, h), [x, y, z], [0, yaw, 0]);
  bayPile.put(m.deckDark, face(bw, bd), [bx, 0, bz], [-Math.PI / 2, 0, 0]);
  bayPile.put(m.bayWall, face(bw, bd), [bx, BAY.high, bz], [Math.PI / 2, 0, 0]);
  shell(bw, BAY.high, bx, BAY.high / 2, BAY.z0, 0);
  shell(bw, BAY.high, bx, BAY.high / 2, BAY.z1, Math.PI);
  shell(bd, HATCH.y0, back, HATCH.y0 / 2, bz, Math.PI / 2);
  shell(bd, BAY.high - HATCH.y1, back, (BAY.high + HATCH.y1) / 2, bz, Math.PI / 2);
  shell(HATCH.z0 - BAY.z0, height, back, hy, (HATCH.z0 + BAY.z0) / 2, Math.PI / 2);
  shell(BAY.z1 - HATCH.z1, height, back, hy, (HATCH.z1 + BAY.z1) / 2, Math.PI / 2);
  bayPile.put(m.hollow, CUBE, at(-HATCH.deep / 2, hy, hz), [0, 0, 0], [HATCH.deep, height, width]);
  for (const z of [HATCH.z0 - 0.025, HATCH.z1 + 0.025]) {
    bayPile.put(iron, CUBE, at(0.02, hy, z), [0, 0, 0], [0.055, height + 0.1, 0.05]);
  }
  for (const y of [HATCH.y0 - 0.025, HATCH.y1 + 0.025]) {
    bayPile.put(cold, CUBE, at(0.02, y, hz), [0, 0, 0], [0.055, 0.05, width + 0.1]);
  }

  // The racks in 32 have stacked castings, dark sockets on proud faceplates, and small metal fasteners.
  const rack = (pile, centre, yaw, w, h, d, style) => {
    const [x, y, z] = centre;
    const place = (u, v, out) => [x + u * Math.cos(yaw) + out * Math.sin(yaw), y + v, z - u * Math.sin(yaw) + out * Math.cos(yaw)];
    const faceAt = (material, u, v, out, sx, sy, sz) => {
      pile.put(material, CUBE, place(u, v, out), [0, yaw, 0], [sx, sy, sz]);
    };
    faceAt(iron, 0, 0, d / 2, w, h, d);
    faceAt(cold, 0, 0, d + 0.008, w * 0.93, h * 0.85, 0.016);
    faceAt(m.bayFace[style], 0, 0, d + 0.017, w * 0.87, h * 0.72, 0.003);
    if (style === 0) {
      for (const u of [-0.25, 0.19]) {
        pile.put(edge, FINE, place(u * w, 0, d + 0.033), [Math.PI / 2, yaw, 0, 'YXZ'], [0.025, 0.031, 0.025]);
        pile.put(black, FINE, place(u * w, 0, d + 0.051), [Math.PI / 2, yaw, 0, 'YXZ'], [0.013, 0.006, 0.013]);
      }
    } else if (style === 2) {
      faceAt(black, w * 0.14, 0, d + 0.026, w * 0.54, h * 0.60, 0.021);
      faceAt(edge, w * 0.14, h * 0.27, d + 0.035, w * 0.54, 0.013, 0.031);
      for (const u of [-0.01, 0.24]) {
        const collared = [Math.PI / 2, yaw, 0, 'YXZ'];
        const radius = Math.min(h * 0.11, w * 0.11);
        pile.put(m.copper, FINE, place(u * w, h * 0.06, d + 0.05), collared, [radius, 0.045, radius]);
        pile.put(black, FINE, place(u * w, h * 0.06, d + 0.074), collared, [radius * 0.61, 0.006, radius * 0.61]);
      }
    }
  };

  for (const [y, z, w, h, d, style] of [
    [0.23, 1.55, 0.34, 0.3, 0.08, 1], [0.3, 1.97, 0.36, 0.45, 0.11, 2],
    [0.64, 1.56, 0.44, 0.19, 0.13, 0], [0.64, 2.03, 0.3, 0.2, 0.10, 1],
    [1.72, 1.52, 0.39, 0.19, 0.14, 2], [1.78, 1.96, 0.44, 0.25, 0.11, 1],
    [1.1, 2.22, 0.19, 0.6, 0.10, 1],
  ]) rack(bayPile, at(0.006, y, z), Math.PI / 2, w, h, d, style);
  for (const [x, y, w, h, d, style] of [
    [0.23, 0.24, 0.37, 0.32, 0.11, 1], [0.36, 1.2, 0.49, 0.19, 0.14, 0],
    [0.24, 1.46, 0.3, 0.26, 0.11, 2], [0.53, 1.51, 0.25, 0.24, 0.09, 1],
    [0.32, 1.77, 0.52, 0.16, 0.14, 2], [0.88, 1.05, 0.32, 0.36, 0.15, 1],
    [0.99, 1.51, 0.23, 0.45, 0.09, 1],
  ]) rack(bayPile, at(x, y, BAY.z0 + 0.008), 0, w, h, d, style);
  for (const [x, y, w, h, d, style] of [
    [0.27, 1.41, 0.44, 0.37, 0.14, 1], [0.89, 1.57, 0.42, 0.31, 0.1, 2],
    [0.47, 0.93, 0.61, 0.36, 0.09, 1], [0.88, 0.48, 0.4, 0.3, 0.13, 2],
  ]) rack(bayPile, at(x, y, BAY.z1 - 0.008), Math.PI, w, h, d, style);

  // At the side of the access panel, the red hardline stands between the cable bundle and the
  // large flexible conduit. The little branch turns into the machinery below the panel.
  pipe(bayPile, m.bayRed, edge, at(0.117, 0.07, 1.17), at(0.117, BAY.high - 0.02, 1.17), 0.044);
  pipe(bayPile, iron, null, at(0.043, 0.01, 1.19), at(0.043, BAY.high, 1.19), 0.02);
  const coil = bin();
  ribbedHose(coil, [at(0.135, 0.02, 1.073), at(0.135, BAY.high - 0.02, 1.073)], 0.04, 0.065, 8);
  ribbedHose(coil, [at(0.115, 0.52, 1.7), at(0.23, 0.59, 1.59), at(0.22, 0.67, 1.42), at(0.124, 0.87, 1.25)], 0.024, 0.058, 6);
  mesh(bay, coil, m.bayHose, 'falcon-bay-hoses');
  for (const [y, z, r, material] of [
    [1.96, 1.15, 0.029, cold], [1.91, 1.47, 0.034, iron], [1.93, 1.67, 0.025, m.bayRed], [1.92, 2.25, 0.035, cold],
  ]) pipe(bayPile, material, null, at(0.035, y, z), at(bw + 0.01, y, z), r);
  for (const [x, z, w] of [[0.26, 1.48, 0.28], [0.67, 1.88, 0.36], [1.00, 2.08, 0.2]]) {
    bayPile.put(iron, CUBE, at(x, 1.938, z), [0, 0, 0], [w, 0.122, 0.25]);
    bayPile.put(m.bayFace[1], CUBE, at(x, 1.875, z), [Math.PI / 2, 0, 0], [w * 0.9, 0.21, 0.008]);
  }

  const cable = (material, points, radius, segments = 9) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    bayPile.put(material, new THREE.TubeGeometry(curve, segments, radius, 5, false), [0, 0, 0]);
  };
  const mx = back - 0.2;
  for (const [side, dy, material] of [[-1, 0.12, m.bayRed], [1, -0.1, cold], [1, 0.14, m.cable]]) {
    cable(material, [[mx, hy + dy * 0.3, hz + side * 0.28], at(-0.25, hy + dy, hz + side * 0.35), at(-0.34, hy + dy * 1.4, hz + side * 0.38)], 0.016, 6);
  }
  for (const [y, z, d, material] of [[1.1, 2.23, 0.14, m.cable], [0.72, 2.29, 0.17, m.bayRed], [0.32, 2.32, 0.19, cold]]) {
    cable(material, [at(0.095, 1.88, z), at(d, 1.47, z), at(d + 0.035, y + 0.13, z - 0.045), at(0.09, y, z - 0.025)], 0.013);
  }

  // A second face hangs away from its loom. The cover and loose wires stay against the side wall.
  const loom = { x: back + 0.34, y: 0.79, w: 0.45, h: 0.45, z: BAY.z0 + 0.055 };
  bayPile.put(cold, CUBE, [loom.x, loom.y, loom.z - 0.02], [0, 0, 0], [loom.w, loom.h, 0.046]);
  const wiringFace = new THREE.Mesh(new THREE.PlaneGeometry(loom.w - 0.035, loom.h - 0.035), std('#949BA3', { rough: 0.84 }));
  wiringFace.material.map = canvasTex(144, 144, wiring);
  wiringFace.position.set(loom.x, loom.y, loom.z + 0.004);
  bay.add(wiringFace);
  rack(bayPile, [loom.x + 0.25, loom.y - 0.04, loom.z + 0.10], -0.89, 0.23, 0.36, 0.036, 1);
  cable(m.bayRed, [[loom.x, 0.7, loom.z], [loom.x + 0.1, 0.48, loom.z + 0.17], [loom.x + 0.22, 0.54, loom.z + 0.22], [loom.x + 0.26, 0.68, loom.z + 0.15]], 0.012);
  cable(edge, [[loom.x - 0.08, 0.73, loom.z], [loom.x + 0.06, 0.44, loom.z + 0.13], [loom.x + 0.24, 0.54, loom.z + 0.19], [loom.x + 0.29, 0.63, loom.z + 0.13]], 0.009);

  // Tools along the wall and at its foot, clear of the walking lane.
  const tool = at(0.46, 0.12, BAY.z1 - 0.14);
  bayPile.put(m.toolbox, CUBE, tool, [0, 0, 0], [0.43, 0.24, 0.21]);
  bayPile.put(cold, CUBE, [tool[0], 0.242, tool[2]], [0, 0, 0], [0.43, 0.026, 0.22]);
  bayPile.put(edge, CUBE, [tool[0] + 0.06, 0.268, tool[2] - 0.03], [0, 0.27, 0], [0.19, 0.018, 0.025]);
  bayPile.put(edge, new THREE.TorusGeometry(0.027, 0.007, 4, 8, Math.PI * 1.45), [tool[0] - 0.039, 0.27, tool[2] - 0.003], [Math.PI / 2, 0, 0.32]);
  bayPile.put(m.cable, new THREE.TorusGeometry(0.11, 0.01, 5, 14), at(0.9, 0.021, 1.15), [Math.PI / 2, 0, 0]);
  bayPile.put(cold, CUBE, at(0.59, 0.68, 2.32), [0, 0, 0], [0.25, 0.05, 0.08]);
  for (const [x, len] of [[0.51, 0.19], [0.61, 0.25], [0.69, 0.15]]) {
    pipe(bayPile, edge, null, at(x, 0.68, 2.30), at(x + 0.015, 0.68 - len, 2.30), 0.009);
    bayPile.put(x === 0.61 ? m.bayRed : cold, FINE, at(x + 0.015, 0.69 - len, 2.3), [0, 0, 0], [0.019, 0.056, 0.019]);
  }

  // A shaded lamp high and to the side rakes the faces of the boxes.
  const lampAt = new THREE.Vector3(...at(0.60, BAY.high - 0.14, 2.18));
  const aim = new THREE.Vector3(back + 0.20, hy + 0.11, hz - 0.08).sub(lampAt).normalize();
  const tilt = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim));
  const mouth = lampAt.clone().addScaledVector(aim, 0.052);
  bayPile.put(iron, FINE, [lampAt.x, BAY.high - 0.06, lampAt.z], [0, 0, 0], [0.013, 0.12, 0.013]);
  bayPile.put(cold, new THREE.CylinderGeometry(0.03, 0.065, 0.1, 10, 1, true), lampAt.toArray(), [tilt.x, tilt.y, tilt.z]);
  bayPile.put(m.workLens, ROUND, mouth.toArray(), [tilt.x, tilt.y, tilt.z], [0.052, 0.008, 0.052]);
  const workGlow = glow(bay, '#FFC589', 0.23, ...mouth.clone().addScaledVector(aim, 0.035).toArray(), 0.19);
  bayPile.done();

  // The hinged access cover is part of the rack. The handle and inserts travel with it.
  const hatch = new THREE.Group();
  hatch.name = 'quarters-hatch';
  hatch.position.set(back + 0.015, hy, HATCH.z0);
  bay.add(hatch);
  const cover = heap(hatch);
  cover.put(iron, CUBE, [0, 0, width / 2], [0, 0, 0], [0.035, height - 0.016, width - 0.016]);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.04, height - 0.04), m.access);
  panel.position.set(0.019, 0, width / 2);
  panel.rotation.y = Math.PI / 2;
  hatch.add(panel);
  rack(cover, [0.018, 0.189, 0.38], Math.PI / 2, 0.64, 0.18, 0.047, 2);
  rack(cover, [0.018, -0.095, 0.255], Math.PI / 2, 0.25, 0.25, 0.082, 0);
  rack(cover, [0.018, -0.075, 0.527], Math.PI / 2, 0.22, 0.3, 0.053, 1);
  for (const y of [-0.066, 0.069]) cover.put(cold, CUBE, [0.045, y, width - 0.083], [0, 0, 0], [0.052, 0.028, 0.052]);
  cover.put(edge, CUBE, [0.078, 0, width - 0.083], [0, 0, 0], [0.026, 0.16, 0.028]);
  cover.put(m.blinkA, CUBE, [0.071, 0.188, 0.61], [0, 0, 0], [0.008, 0.009, 0.011]);
  cover.done();

  // The motivator, in the hollow: a drum wound with copper coils, capped, with a glowing core
  // that brightens while it is worked on.
  const motivator = new THREE.Group();
  motivator.name = 'quarters-motivator';
  motivator.position.set(mx, hy, hz);
  motivator.visible = false;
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

  const workLight = roomLamp(bay, '#FFD6A0', WORK, 2.65, mouth.clone().addScaledVector(aim, 0.39).toArray());

  return {
    hatch, motivator, ember, sparks, streaks, flash, workLight, workGlow,
    origin: [back + 0.06, hy + 0.02, hz],
    open: 0, target: false, click: 0, fixed: 0, burst: null,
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
    pad: std('#5A5755', { rough: 0.92, side: THREE.DoubleSide, emissive: '#272931', ei: 0.21 }),
    machine: std('#C4C4C4', { rough: 0.75, metal: 0.3, side: THREE.DoubleSide }),
    grille: std('#FFFFFF', { rough: 0.7, metal: 0.3, emissive: '#FFFFFF', ei: 0.3 }),
    underGlow: std('#FFFFFF', { rough: 0.7, metal: 0.3, emissive: '#FFFFFF', ei: 0.45 }),
    hazard: shared.hazard,
    frame: shared.frame,
    jamb: std('#6E7176', { rough: 0.7, metal: 0.3 }),
    sill: std('#3A3C40', { rough: 0.6, metal: 0.5 }),
    dark: std('#2E3034', { rough: 0.7, metal: 0.4 }),
    steel: std('#8C9096', { rough: 0.4, metal: 0.7 }),
    bulbCool: basic('#DDEBFF'),
    berthRim: std('#35383D', { rough: 0.6, metal: 0.22, emissive: '#333940', ei: 0.18, flat: false }),
    bunkSteel: std('#70747C', { rough: 0.54, metal: 0.24, flat: false }),
    mattress: std('#938B7D', { rough: 0.96, flat: false }),
    pillow: std('#ACA79B', { rough: 0.96, flat: false }),
    quiltRed: std('#766B63', { rough: 1, flat: false, side: THREE.DoubleSide }),
    quiltOlive: std('#686B61', { rough: 1, flat: false, side: THREE.DoubleSide }),
    towel: std('#807A6C', { rough: 1 }),
    duffel: std('#5B584C', { rough: 0.95 }),
    boot: std('#454142', { rough: 0.88 }),
    jacket: std('#4F5338', { rough: 0.95 }),
    helmet: std('#C9C6BC', { rough: 0.5, metal: 0.1 }),
    lockerIn: std('#3C423D', { rough: 0.85, side: THREE.BackSide }),
    lockerEdge: std('#59625A', { rough: 0.7, metal: 0.3 }),
    lockers: [0, 1, 2].map(() => std('#FFFFFF', { rough: 0.7, metal: 0.3 })),
    curtain: std('#665953', { rough: 1, flat: false, side: THREE.DoubleSide }),
    mug: std('#8C4A33', { rough: 0.6 }),
    card: std('#D6CCB0', { rough: 0.9 }),
    tank: std('#626669', { rough: 0.78, metal: 0.3 }),
    duct: std('#586068', { rough: 0.75, metal: 0.27 }),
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
    hollow: std('#2A2C30', { rough: 0.8, side: THREE.BackSide }),
    access: accessPlate(),
    bayWall: std('#646971', { rough: 0.89, metal: 0.16, side: THREE.DoubleSide }),
    baySteel: std('#565F69', { rough: 0.66, metal: 0.19, flat: false }),
    bayIron: std('#3E464E', { rough: 0.73, metal: 0.19 }),
    bayRecess: std('#20252A', { rough: 0.88 }),
    bayEdge: std('#737983', { rough: 0.52, metal: 0.23, flat: false }),
    bayFace: [0, 1, 2].map(metalFace),
    bayRed: std('#6D292B', { rough: 0.58, metal: 0.22, flat: false }),
    bayHose: std('#515762', { rough: 0.63, metal: 0.21, flat: false }),
    workLens: basic('#B8BDCC'),
    copper: std('#90684C', { rough: 0.62, metal: 0.23 }),
    ember: basic('#FF8A3A'),
    toolbox: std('#603537', { rough: 0.74, metal: 0.18 }),
    cable: std('#323236', { rough: 0.72, flat: false }),
    hose: std('#59606B', { rough: 0.62, metal: 0.26, flat: false }),
    alcove: std('#49494D', { rough: 0.92, side: THREE.BackSide }),
    stripDim: basic('#B2AEA7'),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
  };
  m.deck.map = deckTile('#6C6F74');
  m.deckDark.map = deckTile('#5E6166');
  m.machine.map = machinery();
  m.bayWall.map = tiled(canvasTex(192, 192, (pen, w, h) => grease(pen, w, h, ['#595B60', '#44494F', '#30343B'], 28)));
  m.grille.map = grille(false);
  m.grille.emissiveMap = grille(true);
  m.underGlow.map = grille(false);
  m.underGlow.emissiveMap = grille(true);
  m.drum.map = drumSkin();
  m.lockers.forEach((material) => {
    material.map = lockerDoor();
  });
  const bunks = buildBunks(zones.bunks, m);
  const engine = buildEngine(zones.engine, m);
  const own = { bunks, engine, curtain: { open: 0, target: false, click: 0 }, locker: { open: 0, target: false, click: 0 } };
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
      bunks.lamps[n - 1].material.emissiveIntensity = bunks.lit[n - 1] ? 0.42 : 0;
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
      engine.motivator.visible = engine.open > 0.8;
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
  engine.workLight.intensity = WORK * (1 + 0.32 * engine.open + 1.6 * flare);
  engine.workLight.color.set(engine.open > 0.15 || flare > 0.5 ? '#FFD6A0' : '#E6DBCB');
  engine.workGlow.material.opacity = 0.19 + 0.34 * flare;
}
