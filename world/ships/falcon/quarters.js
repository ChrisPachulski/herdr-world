// The crew bunks, the engine room and the hyperdrive access bay, off the outer wall of the ring
// corridor aft (plan.js QUARTERS, LAYOUT.bunks and LAYOUT.engine).
//
// The aft-port cabin has a wide inset berth with a reading light, three auxiliary bunks, a fitted
// closet, lockers and a folding table. The painted enclosure and bedding follow generated view 01.
//
// Aft, the drive drum sits on cradles between two tanks and their fuel pumps. The access bay
// opens off the engine room's port side. Its frame 32 control face swings aside to uncover the
// motivator, cable terminations and the separate repair action.
//
// Each room has a red lamp over the inside of its door that pulses while a session waits on the
// owner, as the cockpit's alarm does; nothing sounds.
//
// Everything is in the room's coordinates (plan.js). Each room is built in a frame of its own: its
// origin on the corridor's outer wall at the room's bearing, +z straight out from the saucer's
// middle, +x along the wall toward a higher bearing, the deck at y = 0. The areas and doorways are
// plan.js's (AREAS.quarters, DOORWAYS.quarters).
import { bin, blinkStatus, bolts, cushion, hash, junction, mesh, padHoop, painted, ribbedHose, rod, soilAtFloor, surfaces } from './kit.js';
import { THREE, std, basic, canvasTex, glow, sign } from '../../../storyboard/rig.js';
import { RING, QUARTERS, ring, roomPoint } from './plan.js';
import { wear, cheaperLamps, relief, occlude, roundedBox, smoothed } from '../../../storyboard/shipkit.js';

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
const HATCH = { z0: 1.16, z1: 2.22, y0: 0.45, y1: 1.79, deep: 0.34 };
const RIB_PITCH = 0.014;                             // the access bay hose's corrugation, ridge to ridge
const SPARKS = 110;                                 // sparks in one burst
const BURST = 1.8;                                  // seconds a burst lasts
const CORE_LIGHT = 2.8;                             // the core's light, at rest
const WORK = 2.35;                                  // the work lamp's light, at rest
const READING = 2.55;                               // combined output of the four berth lamps
const BULB = 1.15;                                  // a lit berth lamp's glow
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
    for (let i = 0; i < 140; i += 1) {
      pen.fillStyle = `rgba(${hash(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + 0.04 * hash(i + 7)})`;
      pen.fillRect(hash(i + 1) * w, hash(i + 2) * h, 6 + 30 * hash(i + 3), 2 + 6 * hash(i + 4));
    }
    for (let i = 0; i < 47; i += 1) {
      const x = hash(i + 740) * w;
      const y = hash(i + 810) * h;
      pen.strokeStyle = i % 3 ? 'rgba(191,174,153,0.18)' : 'rgba(24,21,20,0.20)';
      pen.lineWidth = 0.55 + 1.05 * hash(i + 75);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + 3 + 15 * hash(i + 97), y + 5 * hash(i + 117));
      pen.stroke();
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

// A plated shell round a tank or the engine's drum, drawn light to be tinted by the material's
// colour: `cols` plates round it and `rows` along it, each a shade off the next, dark seams
// between them with a row of rivets either side of each, and rust run down from the seams. Its
// relief (wear.js) cuts the seams in and stands the rivets out. `squeeze` narrows the rivets
// and their spacing across the picture where it is stretched more round the shell than along it.
function platedSkin(cols, rows, seed = 0, ground = '#E2E0DC', squeeze = 1) {
  return canvasTex(512, 512, (pen, w, h) => {
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const tone = hash(seed * 97 + r * cols + c) - 0.5;
        pen.fillStyle = tone > 0 ? `rgba(255,252,244,${0.16 * tone})` : `rgba(40,34,28,${-0.3 * tone})`;
        pen.fillRect((c * w) / cols, (r * h) / rows, w / cols, h / rows);
      }
    }
    for (let i = 0; i < 70; i += 1) {
      const x = hash(seed * 13 + i + 400) * w;
      const y = Math.floor(hash(seed * 17 + i + 500) * rows) * (h / rows);
      const long = (h / rows) * (0.2 + 0.6 * hash(i + 600));
      const run = pen.createLinearGradient(x, y, x, y + long);
      run.addColorStop(0, 'rgba(110,62,34,0.45)');
      run.addColorStop(1, 'rgba(110,62,34,0)');
      pen.fillStyle = run;
      pen.fillRect(x, y, 2 + 5 * hash(i + 700), long);
    }
    const seam = (x0, y0, x1, y1) => {
      pen.fillStyle = '#3A342E';
      pen.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    };
    const rivet = (x, y) => {
      pen.fillStyle = '#2E2A26';
      pen.beginPath();
      pen.ellipse(x, y + 0.8, 3 * squeeze, 3, 0, 0, TAU);
      pen.fill();
      pen.fillStyle = '#F4F2EE';
      pen.beginPath();
      pen.ellipse(x, y, 2.2 * squeeze, 2.2, 0, 0, TAU);
      pen.fill();
    };
    for (let c = 0; c <= cols; c += 1) {
      const x = Math.round((c * w) / cols);
      seam(x, 0, x, h);
      for (let y = 14; y < h; y += 30) for (const dx of [-8, 8]) rivet(x + dx * squeeze, y);
    }
    for (let r = 0; r <= rows; r += 1) {
      const y = Math.round((r * h) / rows);
      seam(0, y, w, y);
      for (let x = 14 * squeeze; x < w; x += 30 * squeeze) for (const dy of [-8, 8]) rivet(x, y + dy);
    }
  });
}

// A strap round a tank or the drum: rust-red steel, a rivet every hand's breadth along its middle.
function strapSkin() {
  return canvasTex(512, 32, (pen, w, h) => {
    pen.fillStyle = '#E8E4DE';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(40,30,24,0.5)';
    pen.fillRect(0, 0, w, 3);
    pen.fillRect(0, h - 3, w, 3);
    for (let x = 16; x < w; x += 32) {
      pen.fillStyle = '#2A2420';
      pen.beginPath();
      pen.arc(x, h / 2 + 1, 6, 0, TAU);
      pen.fill();
      pen.fillStyle = '#FFFFFF';
      pen.beginPath();
      pen.arc(x, h / 2, 4.6, 0, TAU);
      pen.fill();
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
    } else if (style === 2) {
      pen.fillRect(w * 0.08, h * 0.3, w * 0.86, h * 0.41);
      for (let i = 0; i < 5; i += 1) {
        pen.fillStyle = i === 2 ? '#814338' : '#69727A';
        pen.fillRect(w * 0.13, h * (0.34 + i * 0.064), w * 0.25, 2);
      }
    } else {
      for (const y of [h * 0.14, h * 0.58]) {
        pen.fillStyle = '#1F2429';
        pen.fillRect(w * 0.13, y, w * 0.74, h * 0.27);
        for (let i = 1; i <= 4; i += 1) {
          const slot = y + h * 0.045 * i;
          pen.fillStyle = '#666A6A';
          pen.fillRect(w * 0.18, slot, w * 0.64, h * 0.026);
          pen.fillStyle = '#35393C';
          pen.fillRect(w * 0.18, slot + 1, w * 0.64, h * 0.015);
        }
      }
    }
  }, [136, 96], { rough: 0.78, metal: 0.18, bump: 0.002 });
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
  const tones = ['#9D493B', '#AC9C7D', '#677554', '#AF8C4B', '#7A7F86', '#59728A'];
  for (let i = 0; i < 18; i += 1) {
    const x = 16 + (i / 18) * (w - 32);
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.bezierCurveTo(x + 36 * (hash(i) - 0.5), h * 0.35, x + 44 * (hash(i + 5) - 0.5), h * 0.65, x + 20 * (hash(i + 9) - 0.5), h);
    pen.strokeStyle = '#171819';
    pen.lineWidth = 4.5;
    pen.stroke();
    pen.strokeStyle = tones[i % tones.length];
    pen.lineWidth = 2.4;
    pen.stroke();
  }
  for (let i = 0; i < 9; i += 1) {
    const x = 14 + hash(i + 30) * (w - 50);
    const y = 20 + hash(i + 40) * (h - 50);
    const wide = 18 + 14 * hash(i + 50);
    const high = 10 + 10 * hash(i + 60);
    pen.fillStyle = '#232428';
    pen.fillRect(x, y, wide + 2, high + 2);
    pen.fillStyle = i % 3 ? '#62666A' : '#8A7950';
    pen.fillRect(x, y, wide, high);
    pen.fillStyle = '#B0A095';
    pen.fillRect(x + 2, y + 1, wide - 4, 1);
    pen.fillStyle = '#29292A';
    for (let dx = 4; dx < wide - 2; dx += 5) pen.fillRect(x + dx, y + 3, 2, high - 6);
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
      const fine = eased(material, geometry, size);
      if (fine) {
        dummy.scale.set(1, 1, geometry === CUBE ? 1 : size[2] / size[0]);
        dummy.updateMatrix();
      }
      const shape = fine ?? geometry;
      const piece = (shape.index ? shape.toNonIndexed() : shape.clone()).applyMatrix4(dummy.matrix);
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

// Unit parts, put at a size. A box, a disc, a bolt or a pipe in a lit material is not stretched to
// its size but made at it (eased), so its edges are rounded alike on every side.
const CUBE = new THREE.BoxGeometry(1, 1, 1);
const ROUND = new THREE.CylinderGeometry(1, 1, 1, 24);
const FINE = new THREE.CylinderGeometry(1, 1, 1, 10);
const PIPE = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
const DOME = new THREE.SphereGeometry(1, 24, 7, 0, TAU, 0, Math.PI / 2);
const EASE = 0.013;                                  // how far a hard part's edge is rounded, at most
const SLIVER = 0.014;                                // a part thinner than this keeps its plain edges

// A box with rounded edges, its picture laid on each face as on a plain box. A hard part's edge is
// one narrow face whose normals turn from one side's to the next; with `steps` it is a full round.
function easedBox(w, h, d, radius, steps = 0) {
  const size = [w, h, d];
  const position = [];
  const normal = [];
  const uv = [];
  const picture = (p, axis, side) => {
    const [x, y, z] = p.map((value, k) => value / size[k]);
    return [[-side * z, y], [x, -side * z], [side * x, y]][axis].map((value) => value + 0.5);
  };
  if (steps) {
    const round = roundedBox(w, h, d, radius, steps);
    const at = round.attributes.position;
    // roundedBox gives its faces in turn: each axis's low side, then its high one.
    const each = at.count / 6;
    for (let i = 0; i < at.count; i += 1) uv.push(...picture([at.getX(i), at.getY(i), at.getZ(i)], Math.floor(i / (each * 2)), Math.floor(i / each) % 2 ? 1 : -1));
    return round.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  }
  // The point of the face on `axis` nearest the box's corner `at`, and a flat piece through such points.
  const near = (axis, at) => ({ axis, p: at.map((side, k) => side * (size[k] / 2 - (k === axis ? 0 : radius))), n: at.map((side, k) => (k === axis ? side : 0)) });
  const piece = (points) => {
    const [a, b, c] = points.map(({ p }) => new THREE.Vector3(...p));
    const facing = points.reduce((sum, { n }) => sum.add(new THREE.Vector3(...n)), new THREE.Vector3());
    const turned = b.clone().sub(a).cross(c.sub(a)).dot(facing) < 0;
    const { axis, n } = points[0];
    for (const k of points.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
      const point = points[turned ? points.length - 1 - k : k];
      position.push(...point.p);
      normal.push(...point.n);
      uv.push(...picture(point.p, axis, n[axis]));
    }
  };
  const corner = (a, b, c, i, j, k) => { const at = [0, 0, 0]; at[a] = i; at[b] = j; at[c] = k; return at; };
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    for (const i of [-1, 1]) {
      piece([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([j, k]) => near(a, corner(a, b, c, i, j, k))));
      for (const j of [-1, 1]) {
        const ends = [-1, 1].map((k) => corner(a, b, c, i, j, k));
        piece([near(a, ends[0]), near(a, ends[1]), near(b, ends[1]), near(b, ends[0])]);
      }
    }
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) piece([0, 1, 2].map((axis) => near(axis, [i, j, k])));
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// A disc or a short drum, its rims rounded over.
function turned(r, h, sides) {
  const b = Math.min(EASE, r * 0.3, h * 0.3);
  const outline = [[r - b, -h / 2], [r, b - h / 2], [r, h / 2 - b], [r - b, h / 2]];
  const wall = new THREE.LatheGeometry(outline.map((p) => new THREE.Vector2(...p)), sides).toNonIndexed();
  const ends = [-1, 1].map((s) => new THREE.CircleGeometry(r - b, sides).rotateX(-s * Math.PI / 2).rotateY(s * Math.PI / 2).translate(0, s * h / 2, 0).toNonIndexed());
  const all = new THREE.BufferGeometry();
  for (const [name, each] of [['position', 3], ['uv', 2]]) {
    all.setAttribute(name, new THREE.Float32BufferAttribute([wall, ...ends].flatMap((part) => [...part.attributes[name].array]), each));
  }
  return smoothed(all, 0.9);
}

// The part a unit shape stands for at this size, or null where the plain one will do: lamps and
// screens, the inside of a hollow, and slivers too thin for an edge to show. Cloth and leather
// (`userData.soft`) are rounded as far as they are thick.
function eased(material, geometry, [w, h, d]) {
  if (!material.isMeshStandardMaterial || material.side === THREE.BackSide) return null;
  if (geometry === CUBE) {
    const least = Math.min(w, h, d);
    if (least < SLIVER) return null;
    return material.userData.soft ? easedBox(w, h, d, least * 0.42, 2) : easedBox(w, h, d, Math.min(EASE, least * 0.34));
  }
  if (geometry === PIPE) return new THREE.CylinderGeometry(w, w, h, w < 0.02 ? 8 : w < 0.045 ? 12 : 18, 1, true);
  if (geometry === ROUND || (geometry === FINE && w >= 0.02)) return turned(w, h, w < 0.03 ? 8 : w < 0.08 ? 12 : w < 0.3 ? 20 : 40);
  return null;
}

// A material copied before a room wears it: what wear.js keeps on a worn one stays behind.
function twin(material) {
  const kept = material.userData;
  material.userData = {};
  const copy = material.clone();
  material.userData = kept;
  for (const name of ['metrePlate', 'soft']) if (kept[name]) copy.userData[name] = true;
  return copy;
}

// A strap round a tank or the drum: a band of steel whose edges roll down to the plates.
function strapBand() {
  const band = new THREE.LatheGeometry([[0.965, -0.5], [0.992, -0.42], [1, -0.3], [1, 0.3], [0.992, 0.42], [0.965, 0.5]].map((p) => new THREE.Vector2(...p)), 48);
  const { position, uv } = band.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, position.getY(i) + 0.5);
  return band;
}

// A flat outline as a moulded frame `deep` thick, its edges rolled over by `r` within the outline.
function moulded(shape, deep, r, curveSegments = 8) {
  return smoothed(new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * r, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 2, curveSegments }).translate(0, 0, r), 0.7);
}
const POOL = new THREE.PlaneGeometry(1, 1);
// A soft warm pool of lamp light laid over a surface, added to what is under it.
let poolMap = null;
function poolMaterial() {
  poolMap ??= canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    r.addColorStop(0.7, 'rgba(255,255,255,0.1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  return new THREE.MeshBasicMaterial({ map: poolMap, color: '#A87440', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
}
const TANK = new THREE.CylinderGeometry(1, 1, 1, 56, 1, true);   // the engine room's tanks, round to the eye; the dome closes the top and the foot stands on the deck
const TANK_DOME = new THREE.SphereGeometry(1, 56, 10, 0, TAU, 0, Math.PI / 2);
const STRAP = strapBand();
const along = (axis) => (axis === 'x' ? [0, 0, Math.PI / 2] : axis === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, 0]);

// A quilt's edge thrown over a bunk's front: a sheet `wide` across that runs off the mattress, over
// the lip and hangs down the front, its folds deepening toward a hem that does not hang level.
// Made in the bunk's frame from the front's top edge: x across, y up, z out over the bunk (into
// the room is -z). `seed` makes each one hang its own way.
const DRAPE = [[0.74, 0.013], [0.63, 0.028], [0.42, 0.053], [0.27, 0.035], [0.14, 0.05], [0.06, 0.062], [-0.005, 0.058], [-0.04, 0.026], [-0.055, -0.08], [-0.06, -0.2]];
function drape(wide, seed) {
  const across = 22;
  const rows = DRAPE.length - 1;
  const position = [];
  const uv = [];
  for (let j = 0; j <= rows; j += 1) {
    const [dz, dy] = DRAPE[j];
    const hang = Math.max(0, (j - 6) / (rows - 6));  // 0 on the mattress to 1 at the hem
    for (let i = 0; i <= across; i += 1) {
      const u = i / across;
      const fold = Math.sin(u * Math.PI * (3 + hash(seed) * 2) + hash(seed + 1) * 6) * 0.5 + Math.sin(u * Math.PI * 7.3 + seed) * 0.22;
      const hem = hang ** 3 * (0.014 * Math.sin(u * 11 + seed) + 0.008 * Math.sin(u * 23) - 0.031 * Math.sin(u * Math.PI));
      const amplitude = (seed === 1 ? 0.042 : 0.032) + 0.025 * hang;
      const crease = (amplitude * fold + 0.008 * Math.sin(u * 26 + j * 0.41)) * Math.sin(Math.PI * j / rows);
      const creaseOffset = (dz - 0.26) * 24;
      const turnedEdge = seed === 1 ? 0.012 * Math.exp(-creaseOffset * creaseOffset) * (0.58 + 0.42 * Math.sin(Math.PI * u)) : 0;
      position.push((u - 0.5) * wide * (1 + 0.06 * hang), dy + hem + crease + turnedEdge - 0.02 * hang * Math.abs(fold), dz - 0.05 * hang * fold);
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

const BED_DEPTH = 0.94;
const BERTHS = [
  { x: -0.91, half: 1.035, y0: 0.31, y1: 1.15 },
  { x: -0.99, half: 0.91, y0: 1.25, y1: 1.78 },
  { x: 1.08, half: 0.86, y0: 0.32, y1: 1.02 },
  { x: 1.02, half: 0.91, y0: 1.13, y1: 1.78 },
];
const CORNER = 0.12;
const READOUTS = ['14', '07', '32', '21'];
const SEGMENTS = ['012345', '12', '01643', '01236', '5612', '05623', '056234', '012', '0123456', '012356'];

// Two red digits behind smoked glass at the head of each berth.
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
  for (const { x, half, y0, y1 } of BERTHS) {
    shape.holes.push(roundedMouth(new THREE.Path(), -x - half, y0, -x + half, y1, CORNER));
  }
  return new THREE.ShapeGeometry(shape, 10);
}

// Worn enamel, soft: a base mottled by broad blots of grime and rubbed paler patches, a few fine
// scratches; no hard speckle.
function softWorn(pen, w, h, base, seed) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i += 1) {
    const [x, y, r] = [w * hash(seed + i * 1.3), h * hash(seed + i * 2.7), 12 + 50 * hash(seed + i * 3.1)];
    const blot = pen.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, i % 3 ? 'rgba(70,58,44,0.16)' : 'rgba(250,244,232,0.14)');
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = blot;
    pen.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(60,50,40,0.14)' : 'rgba(250,244,232,0.14)';
    pen.fillRect(w * hash(seed + i * 5.1), h * hash(seed + i * 7.3), 2 + 10 * hash(seed + i * 9.7), 0.8);
  }
}

// Grime gathered in a panel's corners and along its edges and seams.
function seamGrime(pen, w, h, seams) {
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    const corner = pen.createRadialGradient(x, y, 0, x, y, Math.min(w, h) * 0.3);
    corner.addColorStop(0, 'rgba(40,32,24,0.6)');
    corner.addColorStop(1, 'rgba(46,36,26,0)');
    pen.fillStyle = corner;
    pen.fillRect(0, 0, w, h);
  }
  for (const [x0, y0, x1, y1] of [[0, 0, 0, 1], [0, 0, 1, 0], [1, 0, 0, 0], [0, 1, 0, 0]]) {
    const edge = pen.createLinearGradient(w * x0, h * y0, w * (x0 || x1 ? 1 - x0 : 0) * (x0 || x1 ? 1 : 0), h * (y0 || y1 ? 1 - y0 : 0) * (y0 || y1 ? 1 : 0));
    edge.addColorStop(0, 'rgba(40,32,24,0.45)');
    edge.addColorStop(0.1, 'rgba(40,32,24,0)');
    pen.fillStyle = edge;
    pen.fillRect(0, 0, w, h);
  }
  for (const k of seams) {
    for (const [x, y, sw, sh] of [[w * k - 5, 0, 12, h], [0, h * k - 5, w, 12]]) {
      pen.fillStyle = 'rgba(40,32,24,0.28)';
      pen.fillRect(x, y, sw, sh);
    }
  }
}

function cabinEnamel() {
  const material = painted((pen, w, h) => {
    softWorn(pen, w, h, '#A9A69F', 59);
    pen.strokeStyle = '#786E60';
    pen.lineWidth = 1.4;
    pen.strokeRect(3, 3, w - 6, h - 6);
    pen.strokeStyle = 'rgba(245,230,211,0.65)';
    pen.strokeRect(5, 5, w - 10, h - 10);
    bolts(pen, [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]], 2.3);
    seamGrime(pen, w, h, []);
  }, [224, 160], { rough: 0.77, metal: 0.13, bump: 0.004 });
  material.side = THREE.DoubleSide;
  return material;
}

function cabinShell() {
  const material = painted((pen, w, h) => {
    softWorn(pen, w, h, '#A7A49E', 41);
    // Panel seams, a plate a little under a metre square.
    pen.fillStyle = 'rgba(60,50,40,0.45)';
    for (const k of [0.33, 0.66]) {
      pen.fillRect(w * k, 0, 2, h);
      pen.fillRect(0, h * k, w, 2);
    }
    pen.fillStyle = 'rgba(250,240,225,0.25)';
    for (const k of [0.33, 0.66]) {
      pen.fillRect(w * k + 2, 0, 1, h);
      pen.fillRect(0, h * k + 2, w, 1);
    }
    const grime = pen.createLinearGradient(0, 0, 0, h);
    grime.addColorStop(0, 'rgba(73,59,45,0)');
    grime.addColorStop(0.7, 'rgba(58,46,34,0)');
    grime.addColorStop(1, 'rgba(58,46,34,0.5)');
    pen.fillStyle = grime;
    pen.fillRect(0, 0, w, h);
    seamGrime(pen, w, h, [0.33, 0.66]);
  }, [256, 256], { rough: 0.86, metal: 0.08, bump: 0.002 });
  material.side = THREE.DoubleSide;
  return material;
}

function closetBack() {
  const map = canvasTex(128, 256, (pen, w, h) => {
    const wash = pen.createRadialGradient(w * 0.49, 3, 0, w * 0.49, 3, h * 0.84);
    // The lamp over it reaches less of the wall the lower it goes.
    wash.addColorStop(0, '#FFFAF0');
    wash.addColorStop(0.31, '#D2CBBF');
    wash.addColorStop(1, '#8F8A82');
    pen.fillStyle = wash;
    pen.fillRect(0, 0, w, h);
    for (const y of [0.31, 0.55, 0.76]) {
      pen.fillStyle = 'rgba(12,10,7,0.34)';
      pen.fillRect(0, y * h, w, 3);
    }
  });
  const material = std('#CFC6B6', { rough: 0.86 });
  material.map = map;
  return material;
}

function quiltMap() {
  return canvasTex(192, 192, (pen, w, h) => {
    pen.fillStyle = '#A39B92';
    pen.fillRect(0, 0, w, h);
    for (let i = 1; i < w; i += 4) {
      pen.fillStyle = 'rgba(220,214,201,0.17)';
      pen.fillRect(i, 0, 1, h);
      pen.fillStyle = 'rgba(61,52,44,0.18)';
      pen.fillRect(i + 1, 0, 1, h);
    }
    for (let i = 1; i < h; i += 5) {
      pen.fillStyle = 'rgba(45,39,33,0.17)';
      pen.fillRect(0, i, w, 1);
    }
    for (const x of [3, w - 7]) {
      pen.fillStyle = 'rgba(34,27,21,0.28)';
      pen.fillRect(x, 0, 2, h);
    }
  });
}

function buildCloset(room, m, wall) {
  const closet = new THREE.Group();
  closet.name = 'quarters-closet';
  closet.position.set(wall - 0.46, 0, 0.62);
  closet.rotation.y = -Math.PI / 2;
  room.add(closet);
  const pile = heap(closet);
  pile.put(m.closetBack, CUBE, [0, 1.02, -0.45], [0, 0, 0], [0.76, 1.93, 0.032]);
  for (const x of [-0.41, 0.41]) {
    pile.put(m.bunkEnamel, CUBE, [x, 1.03, -0.19], [0, 0, 0], [0.09, 2.06, 0.52]);
    pile.put(m.bunkSteel, CUBE, [x * 0.89, 0.96, 0.024], [0, 0, 0], [0.023, 1.78, 0.035]);
  }
  for (const y of [0.12, 1.57, 1.99]) {
    pile.put(m.bunkEnamel, CUBE, [0, y, -0.19], [0, 0, 0], [0.82, 0.075, 0.52]);
  }
  const fascia = roundedMouth(new THREE.Shape(), -0.465, 0.025, 0.465, 2.10, 0.09);
  fascia.holes.push(roundedMouth(new THREE.Path(), -0.369, 0.085, 0.369, 1.96, 0.10));
  pile.put(m.bunkEnamel, moulded(fascia, 0.038, 0.012), [0, 0, 0.029]);
  for (const y of [0.52, 0.93]) {
    pile.put(m.bunkEnamel, CUBE, [-0.245, y, -0.22], [0, 0, 0], [0.25, 0.035, 0.41]);
  }
  pile.put(m.bunkEnamel, CUBE, [-0.104, 0.85, -0.22], [0, 0, 0], [0.032, 1.42, 0.41]);
  const linens = bin();
  for (const [x, y, w, d] of [[-0.12, 1.64, 0.48, 0.35], [-0.15, 1.71, 0.40, 0.34], [-0.24, 0.98, 0.21, 0.30], [-0.25, 1.03, 0.19, 0.24]]) {
    cushion(linens, [x, y, -0.22], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [w / 2, d / 2, 0.03], true);
  }
  mesh(closet, linens, m.pillow);
  pile.put(m.bunkSteel, CUBE, [-0.238, 0.28, -0.22], [0, 0, 0], [0.19, 0.235, 0.27]);
  pile.put(m.steel, CUBE, [-0.238, 0.385, -0.083], [0, 0, 0], [0.16, 0.035, 0.017]);
  pile.put(m.berthRim, CUBE, [-0.241, 0.696, -0.23], [0, 0, 0], [0.19, 0.275, 0.26]);
  pile.put(m.bunkSteel, CUBE, [-0.241, 0.814, -0.23], [0, 0, 0], [0.205, 0.047, 0.272]);
  pile.put(m.steel, CUBE, [-0.241, 0.77, -0.09], [0, 0, 0], [0.055, 0.045, 0.014]);
  pipe(pile, m.steel, m.bunkSteel, [-0.093, 1.45, -0.16], [0.365, 1.45, -0.16], 0.014);
  for (const x of [0.035, 0.145, 0.26]) {
    const neck = [x, 1.40, -0.16];
    const left = [x - 0.1, 1.30, -0.24];
    const right = [x + 0.1, 1.30, -0.08];
    for (const [a, b] of [[[x, 1.464, -0.16], neck], [neck, left], [neck, right], [left, right]]) {
      pipe(pile, m.bunkSteel, null, a, b, 0.006);
    }
  }
  pile.put(m.stripDim, CUBE, [0, 1.942, 0.015], [0, 0, 0], [0.48, 0.02, 0.045]);
  pile.put(m.bunkSteel, CUBE, [0, 1.963, 0.015], [0, 0, 0], [0.53, 0.036, 0.074]);
  pile.done();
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
  const front = D - BED_DEPTH;                      // the back wall the berths are let into
  const z = D - BED_DEPTH / 2;
  // The shell: steel deck, sloping ceiling and painted enclosure panels.
  pile.put(m.deck, face(2 * W, D), [0, 0, D / 2], [-Math.PI / 2, 0, 0]);
  pile.put(m.ceiling, face(2 * W, SLOPE - FRONT), [0, H, (SLOPE + FRONT) / 2], [Math.PI / 2, 0, 0]);
  const tilt = Math.atan2(H - L, D - SLOPE);
  pile.put(m.ceiling, face(2 * W, Math.hypot(H - L, D - SLOPE)), [0, (H + L) / 2, (SLOPE + D) / 2], [Math.PI / 2 + tilt, 0, 0]);
  frontWall(pile, m.bunkShell, BUNKS);
  const side = sideWall([[FRONT, 0], [D, 0], [D, L], [SLOPE, H], [FRONT, H]]);
  for (const s of [-1, 1]) {
    pile.put(m.bunkShell, side, [s * W, 0, 0], [0, -Math.PI / 2, 0]);
    pile.put(m.berthRim, CUBE, [s * (W - 0.035), 0.075, 1.13], [0, 0, 0], [0.06, 0.15, 1.96]);
    pipe(pile, m.steel, m.bunkSteel, [s * 0.86, 0.09, FRONT + 0.07], [s * 0.86, 1.97, FRONT + 0.07], 0.023);
    for (const y of [0.55, 1.32]) {
      pile.put(m.bunkEnamel, CUBE, [s * 1.37, y, FRONT + 0.018], [0, 0, 0], [0.84, 0.68, 0.04]);
    }
    pile.put(m.lockerVent, CUBE, [s * 1.28, 0.009, s > 0 ? 0.66 : 1.56], [-Math.PI / 2, 0, 0], [0.28, 0.14, 0.012]);
  }
  doorway(pile, { ...m, jamb: m.bunkSteel }, BUNKS.door, BUNKS.lintel);
  const socket = bin();
  const status = bin();
  junction({ trim: socket, rib: socket }, [0.93, 1.71, FRONT + 0.044], [1, 0, 0], [0, 0, 1], status);
  mesh(frame, socket, m.bunkSteel, 'quarters-door-junction');
  mesh(frame, status, m.ember, 'quarters-door-junction-indicator');
  pipe(pile, m.hose, m.bunkSteel, [0.93, 1.8, FRONT + 0.05], [0.93, H - 0.04, FRONT + 0.05], 0.029);
  pipe(pile, m.bunkSteel, null, [0.93, 1.60, FRONT + 0.05], [0.93, 1.4, FRONT + 0.05], 0.016);
  // Ceiling plates, a central strip and the row of five lenses above the entrance.
  for (const x of [-1.59, -0.795, 0, 0.795, 1.59]) {
    for (const z of [0.61, 1.53]) {
      pile.put(m.bunkEnamel, CUBE, [x, H - 0.015, z], [0, 0, 0], [0.778, 0.03, 0.903]);
    }
  }
  // The ceiling light, a tube in an open fitting with end caps.
  pile.put(m.bunkSteel, CUBE, [0.33, H - 0.04, 1.0], [0, 0, 0], [0.15, 0.04, 0.98]);
  for (const dz of [-0.46, 0.46]) pile.put(m.bunkSteel, CUBE, [0.33, H - 0.085, 1.0 + dz], [0, 0, 0], [0.12, 0.07, 0.05]);
  pile.put(m.tubeGlow, PIPE, [0.33, H - 0.1, 1.0], along('z'), [0.022, 0.87, 0.022]);
  for (let i = -2; i <= 2; i += 1) {
    const x = i * 0.18;
    pile.put(m.bunkSteel, ROUND, [x, 2.072, FRONT + 0.031], along('z'), [0.047, 0.033, 0.063]);
    pile.put(m.stripDim, DOME, [x, 2.072, FRONT + 0.048], [Math.PI / 2, 0, 0], [0.035, 0.022, 0.05]);
  }
  for (const s of [-1, 1]) pile.put(m.frame, CUBE, [s * (W - 0.03), H - 0.05, (FRONT + SLOPE) / 2], [0, 0, 0], [0.06, 0.1, SLOPE - FRONT]);

  // The berths sit behind a lipped bulkhead. The lower one has a warmer reading strip.
  pile.put(m.bunkShell, berthFace(W, H), [0, 0, front], [0, Math.PI, 0]);
  const quilts = [m.quiltStone, m.quiltOlive, m.quiltOlive, m.quiltRed];
  const lamps = [];
  const pools = [];
  const soft = bin();
  const featured = bin();
  const axes = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  const lampCollar = new THREE.TorusGeometry(1, 0.14, 8, 32);
  const strip = new THREE.Mesh(CUBE, basic('#FFF0D3'));
  BERTHS.forEach(({ x: cx, half: w, y0, y1 }, n) => {
    const s = Math.sign(cx);
    const length = 2 * w + 0.08;
    // The alcove and the rim around its mouth.
    const y = (y0 + y1) / 2;
    pile.put(m.alcove, CUBE, [cx, y, (front + D) / 2], [0, 0, 0], [length, y1 - y0 + 0.04, D - front + 0.02]);
    for (const dx of [-0.66, 0, 0.66]) {
      pile.put(m.bunkEnamel, CUBE, [cx + w * dx, y, D - 0.023], [0, 0, 0], [w * 0.66 - 0.018, y1 - y0 - 0.058, 0.035]);
    }
    const lip = 0.033;
    const rim = roundedMouth(new THREE.Shape(), -w - lip, y0 - lip, w + lip, y1 + lip, CORNER + lip);
    rim.holes.push(roundedMouth(new THREE.Path(), -w + lip, y0 + lip, w - lip, y1 - lip, CORNER - lip));
    pile.put(n === 0 ? m.bunkEnamel : m.berthRim, moulded(rim, 0.06, 0.016), [cx, 0, front + 0.021], [0, Math.PI, 0]);
    // The mattress, head pillow and the blanket draped over the front edge.
    const level = y0 + 0.02;
    const topOf = level + 0.14;
    cushion(n === 0 ? featured : soft, [cx, level + 0.0675, z], axes, [(length - 0.12) / 2, (BED_DEPTH - 0.06) / 2, 0.0675], true);
    const head = cx + s * (w - 0.36);
    const pillow = new THREE.SphereGeometry(1, 24, 14);
    const points = pillow.attributes.position;
    for (let k = 0; k < points.count; k += 1) {
      const [x, y, z] = [points.getX(k), points.getY(k), points.getZ(k)];
      const crease = (z + x * 0.24) / 0.17;
      const sag = Math.max(0, y) * (0.47 * Math.exp(-crease * crease) + 0.09 * x + 0.053 * Math.sin(x * 9 + z * 5));
      points.setY(k, Math.max(-0.61, y - sag));
    }
    pillow.computeVertexNormals();
    pile.put(m.pillow, pillow, [head, topOf + 0.03, z + 0.055], [0, 0.16 * s, 0], [0.24, 0.072, 0.26]);
    const quiltEdge = front + (n === 0 ? 0.015 : 0.115);
    pile.put(quilts[n], drape(length * 0.64, n + 1), [cx - s * 0.256, topOf + 0.004, quiltEdge], [0, 0.018 * s, 0], [1, 1, 1.05]);
    if (n === 0) {
      pile.put(m.pillow, drape(0.29, 7), [cx - 0.48, topOf + 0.01, front + 0.005], [0, 0, 0], [1, 0.84, 1.12]);
      pile.put(m.bunkSteel, CUBE, [cx, y1 - 0.025, z - 0.27], [0, 0, 0], [1.18, 0.054, 0.09]);
      strip.position.set(cx, y1 - 0.057, z - 0.27);
      strip.scale.set(1.08, 0.016, 0.045);
      frame.add(strip);
      const headX = cx - w + 0.15;
      const headZ = D - 0.11;
      pipe(pile, m.hose, m.bunkSteel, [headX, topOf + 0.04, headZ], [headX, y1 - 0.08, headZ], 0.024);
      pipe(pile, m.steel, m.bunkSteel, [headX, y1 - 0.08, headZ], [headX + 0.21, y1 - 0.08, headZ], 0.018);
      pile.put(m.bunkSteel, CUBE, [headX + 0.14, topOf + 0.27, headZ + 0.025], [0, 0, 0], [0.13, 0.19, 0.05]);
      for (const dy of [0.217, 0.32]) {
        pile.put(m.berthRim, FINE, [headX + 0.14, topOf + dy, headZ - 0.009], along('z'), [0.035, 0.02, 0.035]);
        pile.put(m.steel, FINE, [headX + 0.14, topOf + dy, headZ - 0.021], along('z'), [0.017, 0.014, 0.017]);
      }
    } else {
      pipe(pile, m.berthRim, m.bunkSteel, [cx - w + 0.075, level + 0.115, front - 0.04], [cx + w - 0.075, level + 0.115, front - 0.04], 0.025);
    }
    // A round head light and a front-mounted switch.
    const lampY = Math.min(y1 - 0.125, topOf + 0.36);
    const lampX = head;
    const lampZ = D - 0.065;
    pile.put(m.berthRim, ROUND, [lampX, lampY, lampZ + 0.014], along('z'), [0.108, 0.035, 0.108]);
    pile.put(m.bunkSteel, lampCollar, [lampX, lampY, lampZ - 0.008], [0, 0, 0], [0.105, 0.105, 0.105]);
    for (const dx of [-1, 1]) {
      pile.put(m.bunkSteel, FINE, [lampX + dx * 0.111, lampY + 0.058, lampZ + 0.004], along('z'), [0.014, 0.019, 0.014]);
    }
    const bulb = new THREE.Mesh(DOME, std('#A3927B', { emissive: '#FFB866', ei: BULB, rough: 0.5, flat: false }));
    bulb.scale.set(0.091, 0.033, 0.091);
    bulb.position.set(lampX, lampY, lampZ - 0.012);
    bulb.rotation.x = -Math.PI / 2;
    frame.add(bulb);
    const hit = new THREE.Mesh(CUBE, m.hidden);
    const readX = cx - s * (w - 0.19);
    const readY = n === 2 ? 1.112 : y1 - 0.092;
    hit.scale.set(0.17, 0.083, 0.05);
    hit.position.set(readX, readY, front - 0.039);
    hit.name = `quarters-lamp-${n + 1}`;
    frame.add(hit);
    lamps.push(bulb);
    // The pool the lamp throws on the back of the berth, and the warm wash over the bedding.
    const pool = new THREE.Group();
    const back = new THREE.Mesh(POOL, poolMaterial());
    back.scale.set(1.15, 0.8, 1);
    back.position.set(lampX + s * 0.12, lampY - 0.1, D - 0.045);
    back.rotation.y = Math.PI;
    const bed = new THREE.Mesh(POOL, poolMaterial());
    bed.scale.set(1.1, 0.5, 1);
    bed.position.set(lampX + s * 0.2, Math.max(topOf + 0.09, lampY - 0.3), D - 0.3);
    bed.rotation.x = -Math.PI / 2;
    pool.add(back, bed);
    pool.name = `quarters-berth-pool-${n + 1}`;
    frame.add(pool);
    pools.push(pool);
    // The display next to the switch sits in a stamped bezel.
    pile.put(m.bunkSteel, CUBE, [readX, readY, front - 0.031], [0, 0, 0], [0.17, 0.078, 0.029]);
    pile.put(m.steel, FINE, [readX - 0.054, readY, front - 0.054], along('z'), [0.012, 0.019, 0.012]);
    sign(frame, 0.092, 0.042, readout(READOUTS[n]), { x: readX + 0.017, y: readY, z: front - 0.047, ry: Math.PI, ppm: 750 });
  });
  mesh(frame, featured, m.mattress, 'quarters-featured-berth');
  mesh(frame, soft, m.mattress, 'quarters-mattresses');
  for (const [x, width] of [[-1.48, 0.75], [-0.51, 1.03], [0.69, 0.79], [1.57, 0.69]]) {
    pile.put(m.bunkEnamel, CUBE, [x, 0.16, front - 0.016], [0, 0, 0], [width, 0.23, 0.052]);
    pile.put(m.bunkSteel, CUBE, [x + width * 0.34, 0.17, front - 0.048], [0, 0, 0], [0.067, 0.036, 0.019]);
  }
  pile.put(m.lockerVent, CUBE, [-1.48, 0.15, front - 0.046], [0, Math.PI, 0], [0.32, 0.12, 0.014]);
  // A ladder up to the upper port berth, and a bag and boots on the deck.
  for (const x of [-1.74, -1.43]) pipe(pile, m.steel, m.bunkSteel, [x, 0.18, front - 0.13], [x, 1.34, front - 0.065], 0.015);
  for (const y of [0.33, 0.65, 0.97, 1.28]) {
    const z = front - 0.13 + (y - 0.18) * 0.056;
    pipe(pile, m.steel, null, [-1.74, y, z], [-1.43, y, z], 0.016);
  }
  pile.put(m.duffel, new THREE.CapsuleGeometry(0.15, 0.3, 6, 24), [1.67, 0.15, front - 0.25], [0, 0.15, Math.PI / 2]);
  pile.put(m.dark, new THREE.TorusGeometry(1, 0.15, 8, 20, Math.PI), [1.67, 0.27, front - 0.25], [0, 0.15, 0], [0.09, 0.12, 0.09]);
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
    const [high, wide] = [LOCK.high - 0.1, LOCK.wide - 0.04];
    const panel = easedBox(0.02, high, wide, 0.0075, 1);
    // The painted face looks into the room; the other five sides are the plain edge.
    const each = panel.attributes.position.count / 6;
    panel.addGroup(0, each, 1);
    panel.addGroup(each, each, 0);
    panel.addGroup(each * 2, each * 4, 1);
    const door = new THREE.Mesh(panel, [m.lockers[i], m.lockerEdge]);
    door.position.set(0.01, high / 2, wide / 2);
    hinge.add(door);
    // The handle, a steel bar over the painted one, and the lips of its ten louvres.
    const fittings = heap(hinge);
    fittings.put(m.steel, CUBE, [0.031, high / 2, wide * 0.23], [0, 0, 0], [0.022, 0.25, 0.034]);
    for (let k = 0; k < 5; k += 1) {
      for (const v of [1 - (23 + k * 9) / 360, (71 - k * 9) / 360]) {
        fittings.put(m.lockerEdge, CUBE, [0.022, high * v, wide / 2], [0, 0, -0.5], [0.016, 0.014, wide * 0.58]);
      }
    }
    fittings.done();
    if (i === 1) {
      hinge.name = 'quarters-locker';
      doorOf = hinge;
      // Inside the middle one: a flight jacket on a hook, a shelf with a helmet on it, boots.
      const inside = LOCK.x + LOCK.deep / 2;
      pile.put(m.steel, FINE, [inside, 1.58, cz], [0, 0, 0], [0.01, 0.06, 0.01]);
      pile.put(m.jacket, new THREE.CylinderGeometry(0.15, 0.2, 0.62, 24), [inside, 1.22, cz], [0, 0, 0], [0.55, 1, 1]);
      for (const dz of [-1, 1]) pile.put(m.jacket, FINE, [inside, 1.2, cz + dz * 0.17], [dz * 0.12, 0, 0], [0.05, 0.56, 0.05]);
      pile.put(m.jacket, CUBE, [inside + 0.02, 1.48, cz], [0, 0, 0], [0.16, 0.06, 0.3]);
      pile.put(m.frame, CUBE, [inside, 1.68, cz], [0, 0, 0], [LOCK.deep - 0.04, 0.025, LOCK.wide - 0.05]);
      pile.put(m.helmet, DOME, [inside, 1.7, cz], [0, 0, 0], [0.13, 0.13, 0.13]);
      pile.put(m.boot, CUBE, [inside, 0.13, cz - 0.08], [0, 0, 0], [0.24, 0.16, 0.1]);
      pile.put(m.boot, CUBE, [inside, 0.13, cz + 0.08], [0, 0, 0], [0.24, 0.16, 0.1]);
    }
  }

  buildCloset(frame, m, W);

  // A table folded down from the starboard wall, with what is left on it; a shelf over it.
  const TX = W - 0.22;
  const table = new THREE.Group();
  table.position.z = 0.67;
  table.scale.z = 0.71;
  frame.add(table);
  const tablePile = heap(table);
  tablePile.put(m.frame, CUBE, [TX, 0.75, 1.15], [0, 0, 0], [0.44, 0.04, 1.1]);
  tablePile.put(m.dark, CUBE, [W - 0.1, 0.55, 1.15], [0, 0, 0.75], [0.04, 0.4, 0.05]);
  tablePile.put(m.mug, ROUND, [TX - 0.05, 0.815, 0.8], [0, 0, 0], [0.04, 0.09, 0.04]);
  tablePile.put(m.mug, new THREE.TorusGeometry(1, 0.25, 8, 20), [TX - 0.05, 0.815, 0.75], [0, Math.PI / 2, 0], [0.028, 0.028, 0.028]);
  tablePile.put(m.dark, CUBE, [TX - 0.04, 0.778, 1.12], [0, 0.3, 0], [0.15, 0.012, 0.22]);
  for (let i = 0; i < 4; i += 1) tablePile.put(m.card, CUBE, [TX - 0.1 + i * 0.03, 0.772 + i * 0.002, 1.38 + i * 0.012], [0, -0.4 + i * 0.25, 0], [0.06, 0.003, 0.09]);
  tablePile.put(m.card, CUBE, [TX + 0.06, 0.785, 1.52], [0, 0.1, 0], [0.06, 0.03, 0.09]);
  tablePile.put(m.steel, ROUND, [TX + 0.05, 0.78, 1.3], [0, 0, 0], [0.05, 0.02, 0.05]);
  tablePile.put(m.frame, CUBE, [W - 0.15, 1.5, 1.15], [0, 0, 0], [0.3, 0.03, 1.2]);
  tablePile.put(m.duffel, CUBE, [W - 0.15, 1.6, 0.8], [0, 0.1, 0], [0.22, 0.17, 0.3]);
  tablePile.put(m.quiltOlive, CUBE, [W - 0.15, 1.58, 1.3], [0, -0.1, 0], [0.24, 0.13, 0.2]);
  tablePile.put(m.steel, new THREE.TorusGeometry(1, 0.12, 8, 28), [W - 0.15, 1.53, 1.6], [Math.PI / 2, 0, 0], [0.08, 0.08, 0.08]);
  // The datapad's screen, lit.
  sign(table, 0.12, 0.18, (pen, w, h) => {
    pen.fillStyle = '#0D1A1C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#7FD3C0';
    for (let i = 0; i < 8; i += 1) pen.fillRect(4, 6 + i * 6, 6 + 22 * hash(i + 60), 2);
  }, { x: TX - 0.04, y: 0.786, z: 1.12, rx: -Math.PI / 2, rz: 0.3, ppm: 300 });
  tablePile.done();
  pile.done();

  // Broad ceiling light and a local pool within the wide berth.
  roomLamp(frame, '#F2E9DC', 2.35, 4.6, [0.48, 1.94, 0.89]);
  const reading = roomLamp(frame, '#FFE5C2', READING, 2.4, [-0.93, 1.04, front + 0.18]);
  // What the lower port berth's seat is pointed at: its mattress.
  {
    const bunk = new THREE.Mesh(CUBE, m.hidden);
    bunk.scale.set(1.98, 0.2, BED_DEPTH - 0.1);
    bunk.position.set(BERTHS[0].x, 0.42, z);
    bunk.name = 'quarters-bunk';
    frame.add(bunk);
  }

  // The curtain on the lower starboard berth, hung from a rail: drawn half across it at first.
  const RAIL = { y: 1.08, z: front - 0.07, from: BERTHS[2].x - BERTHS[2].half, to: BERTHS[2].x + BERTHS[2].half };
  const rail = new THREE.Mesh(FINE, m.steel);
  rail.scale.set(0.012, RAIL.to - RAIL.from, 0.012);
  rail.rotation.z = Math.PI / 2;
  rail.position.set((RAIL.from + RAIL.to) / 2, RAIL.y, RAIL.z);
  frame.add(rail);
  const cloth = new THREE.PlaneGeometry(1, 0.66, 112, 1);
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
  const alarm = alarmLamp(frame, BUNKS);
  alarm.position.x = 0.76;
  return { curtain, rail: RAIL, locker: doorOf, alarm, lamps, pools, strip, reading, lit: [true, true, true, true], clicks: [0, 0, 0, 0] };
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
  pile.put(m.deckDark, face(2 * ENGINE.door, 0.52), [0, -0.008, -0.24], [-Math.PI / 2, 0, 0]);
  pile.put(m.ceilingDark, face(2 * W, D - FRONT), [0, H, (D + FRONT) / 2], [Math.PI / 2, 0, 0]);
  frontWall(pile, m.machine, ENGINE);
  pile.put(m.machine, face(2 * W, H), [0, H / 2, D], [0, Math.PI, 0]);
  for (const [x, w, h, lift] of [[-1.67, 1.25, 1.64, 0.14], [0, 1.61, 1.11, 0.38], [1.68, 1.25, 1.46, 0.23]]) {
    pile.put(m.dark, CUBE, [x, lift + h / 2, D - 0.067], [0, 0, 0], [w, h, 0.135]);
    pile.put(m.grille, face(w - 0.16, h - 0.16), [x, lift + h / 2, D - 0.138], [0, Math.PI, 0]);
    // A slat over each dark bar of the grille's picture (eight to the metre), tipped to shed dust.
    for (let y = 0.113; y < h - 0.19; y += 0.125) {
      pile.put(m.flange, CUBE, [x, lift + 0.08 + y, D - 0.152], [0.35, 0, 0], [w - 0.18, 0.06, 0.018]);
    }
    for (const s of [-1, 1]) {
      pile.put(m.duct, CUBE, [x + s * (w / 2 - 0.055), lift + h / 2, D - 0.153], [0, 0, 0], [0.11, h, 0.091]);
      pile.put(m.flange, CUBE, [x, lift + h / 2 + s * (h / 2 - 0.027), D - 0.16], [0, 0, 0], [w - 0.16, 0.058, 0.075]);
    }
  }
  pile.put(m.machine, face(D - FRONT, H), [W, H / 2, (D + FRONT) / 2], [0, -Math.PI / 2, 0]);
  pile.put(m.machine, face(BAY.z0 - FRONT, H), [-W, H / 2, (BAY.z0 + FRONT) / 2], [0, Math.PI / 2, 0]);
  pile.put(m.machine, face(D - BAY.z1, H), [-W, H / 2, (D + BAY.z1) / 2], [0, Math.PI / 2, 0]);
  pile.put(m.machine, face(BAY.z1 - BAY.z0, H - BAY.high), [-W, (H + BAY.high) / 2, (BAY.z0 + BAY.z1) / 2], [0, Math.PI / 2, 0]);
  doorway(pile, m, ENGINE.door, ENGINE.lintel);
  const bayCentre = (BAY.z0 + BAY.z1) / 2;
  const opening = roundedMouth(new THREE.Shape(), -0.79, 0, 0.79, BAY.high + 0.14, 0.19);
  opening.holes.push(roundedMouth(new THREE.Path(), -0.64, 0.016, 0.64, BAY.high - 0.035, 0.22));
  const collar = moulded(opening, 0.18, 0.02);
  pile.put(m.duct, collar, [-W - 0.125, 0, bayCentre], [0, Math.PI / 2, 0]);
  const pads = bin();
  padHoop(pads, [-W + 0.085, 0, bayCentre], [0, 0, 1], [1, 0, 0], { half: 0.685, high: 1.99, deep: 0.23, thick: 0.11, count: 13 });
  mesh(frame, pads, m.enginePads, 'quarters-bay-arch');
  for (const y of [0.74, 0.94, 1.14]) {
    pile.put(m.duct, CUBE, [-W + 0.093, y, BAY.z0 - 0.134], [0, 0, 0], [0.043, 0.114, 0.1]);
    pile.put(m.workLens, CUBE, [-W + 0.118, y, BAY.z0 - 0.134], [0, 0, 0], [0.014, 0.079, 0.066]);
  }
  // The grating down the middle of the deck, lit from the conduits under it.
  pile.put(m.underGlow, face(0.7, CORE[1] - 1.0 - 0.5), [0, 0.004, (CORE[1] - 1.0 + 0.5) / 2], [-Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) pile.put(m.frame, CUBE, [s * 0.37, 0.01, (CORE[1] - 1.0 + 0.5) / 2], [0, 0, 0], [0.05, 0.02, CORE[1] - 1.5]);

  // The hyperdrive's drum: lying across the room on two cradles, banded, its ends capped, the
  // amber of its motor showing through a ring of vent slots round its middle, with a riser from
  // its top to the cap overhead where the conduits leave it.
  const [cx, cz] = CORE;
  const DRUM = { y: 0.95, r: 0.52, long: 1.44 };
  pile.put(m.hazard, new THREE.RingGeometry(0.74, 0.92, 64, 1), [cx, 0.006, cz], [-Math.PI / 2, 0, 0]);
  pile.put(m.tank, ROUND, [cx, H - 0.13, cz], [0, 0, 0], [0.72, 0.26, 0.72]);
  for (const s of [-1, 1]) {
    pile.put(m.dark, CUBE, [cx + s * 0.5, 0.2, cz], [0, 0, 0], [0.16, 0.4, 0.86]);
    pile.put(m.steel, CUBE, [cx + s * 0.5, 0.42, cz], [0, 0, 0], [0.2, 0.06, 0.9]);
    for (const dz of [-1, 1]) {
      pile.put(m.duct, CUBE, [cx + s * 0.5, 0.18, cz + dz * 0.31], [-dz * 0.23, 0, 0], [0.25, 0.29, 0.15]);
    }
    pile.put(m.duct, CUBE, [cx + s * 0.50, 0.095, cz], [0, 0, 0], [0.31, 0.14, 1.02]);
    pile.put(m.bunkSteel, CUBE, [cx + s * 0.51, 0.21, cz - 0.39], [0.2, 0, 0], [0.23, 0.22, 0.11]);
    for (const z of [cz - 0.42, cz + 0.42]) {
      pile.put(m.steel, FINE, [cx + s * 0.5, 0.175, z], [0, 0, 0], [0.034, 0.024, 0.034]);
    }
  }
  pile.put(m.drum, new THREE.CylinderGeometry(1, 1, 1, 56, 1, true), [cx, DRUM.y, cz], along('x'), [DRUM.r, DRUM.long, DRUM.r]);
  for (const s of [-1, 1]) {
    pile.put(m.flange, ROUND, [cx + s * (DRUM.long / 2 + 0.03), DRUM.y, cz], along('x'), [DRUM.r + 0.03, 0.06, DRUM.r + 0.03]);
    pile.put(m.steel, ROUND, [cx + s * (DRUM.long / 2 + 0.08), DRUM.y, cz], along('x'), [0.2, 0.06, 0.2]);
    for (const k of [0.36, 0.62]) pile.put(m.strap ?? m.band, STRAP, [cx + s * DRUM.long * (k - 0.5) * -1, DRUM.y, cz], along('x'), [DRUM.r + 0.012, 0.07, DRUM.r + 0.012]);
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
  const column = new THREE.Mesh(new THREE.CylinderGeometry(DRUM.r + 0.006, DRUM.r + 0.006, 0.3, 56, 1, true), m.core);
  column.position.set(cx, DRUM.y, cz);
  column.rotation.z = Math.PI / 2;
  frame.add(column);
  // A faint amber haze round the slots, and the two end caps that turn, faster in flight.
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(DRUM.r + 0.05, DRUM.r + 0.05, 0.36, 56, 1, true), m.sleeve);
  sleeve.position.copy(column.position);
  sleeve.rotation.z = Math.PI / 2;
  frame.add(sleeve);
  const hoops = [-1, 1].map((s) => {
    const holder = new THREE.Group();
    holder.position.set(cx + s * (DRUM.long / 2 + 0.12), DRUM.y, cz);
    frame.add(holder);
    for (let k = 0; k < 3; k += 1) {
      const spoke = new THREE.Mesh(easedBox(0.03, 0.36, 0.05, 0.009), m.steel);
      spoke.rotation.x = (k / 3) * Math.PI;
      holder.add(spoke);
    }
    holder.rotation.order = 'YXZ';
    return holder;
  });
  const halos = [-0.45, 0, 0.45].map((x) => glow(frame, '#FFB060', 1.0, cx + x, DRUM.y, cz - DRUM.r - 0.04, 0.4));

  // Louvre rows on the drum's face either side of its vent band, an upper and a lower bank each.
  for (const s of [-1, 1]) {
    for (const centre of [0.62, -0.34]) {
      for (let k = -1.5; k <= 1.5; k += 1) {
        const a = centre + k * 0.07;
        pile.put(m.duct, CUBE, [cx + s * 0.43, DRUM.y + (DRUM.r + 0.006) * Math.sin(a), cz - (DRUM.r + 0.006) * Math.cos(a)], [a, 0, 0], [0.34, 0.01, 0.03]);
      }
    }
  }
  // Overhead: pipe runs across the room before and behind the drum and down either side, and two
  // lamp panels in the ceiling.
  for (const [z, r, y] of [[cz - 0.92, 0.032, 0.16], [cz - 0.8, 0.024, 0.13], [cz + 0.9, 0.045, 0.22]]) pile.put(m.pipe, PIPE, [0, H - y, z], along('x'), [r, 2 * W, r]);
  for (const s of [-1, 1]) {
    pile.put(m.pipeRed, PIPE, [s * (W - 0.3), H - 0.18, D / 2 + 0.2], along('z'), [0.03, D - 0.8, 0.03]);
    pile.put(m.dark, CUBE, [s * 1.2, H - 0.03, cz - 0.35], [0, 0, 0], [0.5, 0.06, 0.3]);
    pile.put(m.lampFace, CUBE, [s * 1.2, H - 0.063, cz - 0.35], [0, 0, 0], [0.42, 0.008, 0.22]);
  }

  // The tanks either side, banded, domed, and piped into the core.
  for (const [tx, tz] of TANKS) {
    pile.put(m.tankShell ?? m.tank, TANK, [tx, 0.9, tz], [0, 0, 0], [0.42, 1.7, 0.42]);
    pile.put(m.tank, TANK_DOME, [tx, 1.75, tz], [0, 0, 0], [0.42, 0.3, 0.42]);
    for (const y of [0.45, 1.3]) pile.put(m.strap ?? m.band, STRAP, [tx, y, tz], [0, 0, 0], [0.435, 0.08, 0.435]);
    pile.put(m.dark, ROUND, [tx, 0.04, tz], [0, 0, 0], [0.5, 0.08, 0.5]);
    const s = Math.sign(tx);
    for (const y of [0.62, 1.22]) pipe(pile, m.pipe, m.flange, [tx - s * 0.38, y, tz - 0.05], [cx + s * 0.8, y, cz + 0.05], 0.065);
    pipe(pile, m.pipe, m.flange, [tx, 1.95, tz], [tx, H, tz], 0.08);
    // Each tank feeds a low pump on a saddle with a pressure cap and paired hard lines.
    const px = tx + s * 0.13;
    const pz = tz - 0.35;
    pile.put(m.duct, CUBE, [px, 0.115, pz], [0, 0, 0], [0.45, 0.19, 0.36]);
    pile.put(m.band, ROUND, [px, 0.29, pz], along('x'), [0.13, 0.37, 0.13]);
    pile.put(m.steel, ROUND, [px + s * 0.19, 0.29, pz], along('x'), [0.15, 0.05, 0.15]);
    pile.put(m.dark, ROUND, [px + s * 0.22, 0.29, pz], along('x'), [0.089, 0.026, 0.089]);
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
      pile.put(m.flange, FINE, [px + s * 0.219, 0.29 + 0.116 * Math.cos(a), pz + 0.116 * Math.sin(a)], along('x'), [0.014, 0.023, 0.014]);
    }
    const lid = [px, 0.372, pz - 0.109];
    pile.put(m.dark, CUBE, lid, [0.17, 0, 0], [0.22, 0.107, 0.025]);
    pile.put(m.lockerVent, CUBE, [lid[0], lid[1], lid[2] - 0.015], [0.17, Math.PI, 0], [0.205, 0.09, 0.012]);
    for (const dx of [-0.14, 0.12]) {
      pipe(pile, m.copper, m.flange, [px + dx, 0.35, pz - 0.05], [px + dx, 0.51, pz + 0.06], 0.029);
      pipe(pile, m.copper, m.flange, [px + dx, 0.51, pz + 0.06], [px + dx, 0.53, tz - 0.17], 0.029);
    }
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
    pile.put(m.wheel, new THREE.TorusGeometry(1, 0.12, 8, 32), [x - Math.sign(x) * 0.08, 0.3, z], [0, Math.PI / 2, 0], [0.12, 0.12, 0.12]);
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) pile.put(m.wheel, CUBE, [x - Math.sign(x) * 0.08, 0.3, z], [a, 0, 0], [0.012, 0.22, 0.012]);
  }
  // More of it, crowding the room (32): ribbed hoses down from the ceiling's runs into the deck
  // beside each tank, a cable tray along each wall with its bundle, a stack of pipes up each side
  // of the door, and elbows and valves where the runs turn.
  const hoses = bin();
  for (const s of [-1, 1]) {
    ribbedHose(hoses, [[s * 0.42, H - 0.17, cz - 0.9], [s * 0.66, H - 0.18, cz + 0.19], [s * 0.72, 1.18, cz + 0.32], [s * 0.74, 0.05, cz + 0.36]], 0.05, 0.11, 6);
    ribbedHose(hoses, [[s * (W - 0.09), 2.12, 0.8], [s * (W - 0.22), 1.6, 0.85], [s * (W - 0.22), 0.6, 0.9], [s * (W - 0.1), 0.3, 1.0]], 0.035, 0.08, 6);
    const trayY = s < 0 ? 2.21 : 1.79;
    pile.put(m.dark, CUBE, [s * (W - 0.06), trayY, (FRONT + D) / 2], [0, 0, 0], [0.12, 0.03, D - FRONT - 0.2]);
    for (const [dy, dz] of [[0.04, -0.02], [0.05, 0.03], [0.035, 0.0]]) {
      pipe(pile, m.cable, null, [s * (W - 0.06), trayY + dy, FRONT + 0.15], [s * (W - 0.06), trayY + dy, D - 0.15], 0.018 + dz * 0.2);
    }
    for (let k = 0; k < 4; k += 1) pipe(pile, k % 2 ? m.pipeRed : m.pipe, m.flange, [s * (ENGINE.door + 0.12 + k * 0.09), 0, FRONT + 0.1], [s * (ENGINE.door + 0.12 + k * 0.09), H, FRONT + 0.1], 0.03 + 0.01 * (k % 2));
    for (const y of [0.62, 1.22]) {
      pile.put(m.flange, ROUND, [cx + s * 0.8, y, cz + 0.05], along('x'), [0.1, 0.08, 0.1]);
      pile.put(m.wheel, new THREE.TorusGeometry(1, 0.14, 8, 24), [cx + s * 0.92, y + 0.12, cz + 0.05], [Math.PI / 2, 0, 0], [0.07, 0.07, 0.07]);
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
  pile.put(m.bayFace[2], new THREE.PlaneGeometry(0.46, 0.54), [-W + 0.191, 1.3, 0.62], [0, Math.PI / 2, 0]);
  const blinks = [];
  for (let i = 0; i < 6; i += 1) {
    const lit = new THREE.Mesh(CUBE, i % 2 ? m.blinkA : m.blinkB);
    lit.scale.set(0.01, 0.035, 0.05);
    lit.position.set(-W + 0.209, 1.12 + (i % 3) * 0.12, 0.52 + Math.floor(i / 3) * 0.2);
    pile.put(m.bayEdge, CUBE, [-W + 0.2, lit.position.y, lit.position.z], [0, 0, 0], [0.015, 0.061, 0.076]);
    frame.add(lit);
    blinks.push(lit);
  }
  // The engineering station on the starboard wall: the gauge panel and the desk under it.
  pile.put(m.duct, CUBE, [W - 0.065, 1.5, 1.8], [0, 0, 0], [0.13, 0.86, 1.57]);
  sign(frame, 1.5, 0.8, gauges, { x: W - 0.132, y: 1.5, z: 1.8, ry: -Math.PI / 2, ppm: 320 });
  // A steel bezel round each of its four dials (gauges), and a rail down each side of the panel.
  for (let i = 0; i < 4; i += 1) pile.put(m.steel, new THREE.TorusGeometry(0.136, 0.011, 8, 32), [W - 0.136, 1.676, 1.8 + ((70 + i * 120) / 500 - 0.5) * 1.5], [0, Math.PI / 2, 0]);
  for (const z of [1.045, 2.555]) pile.put(m.bunkSteel, CUBE, [W - 0.142, 1.42, z], [0, 0, 0], [0.034, 0.79, 0.034]);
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
  for (const [z, w, h] of [[0.44, 0.39, 0.29], [0.78, 0.22, 0.21]]) {
    pile.put(m.toolbox, CUBE, [W - 0.29, h / 2, z], [0, 0, 0], [0.39, h, w]);
    pile.put(m.flange, CUBE, [W - 0.29, h + 0.011, z], [0, 0, 0], [0.4, 0.029, w + 0.015]);
    pile.put(m.steel, CUBE, [W - 0.494, h * 0.63, z], [0, 0, 0], [0.032, 0.047, w * 0.43]);
  }
  for (const y of [1.01, 1.83]) {
    pile.put(m.bunkSteel, CUBE, [W - 0.145, y, 1.8], [0, 0, 0], [0.086, 0.045, 1.61]);
  }
  // Caged lamps in the ceiling.
  for (const [x, z] of [[-1.3, 1.0], [1.3, 1.0]]) {
    pile.put(m.bulbCool, ROUND, [x, H - 0.03, z], [0, 0, 0], [0.12, 0.03, 0.12]);
    pile.put(m.steel, new THREE.TorusGeometry(1, 0.08, 10, 40), [x, H - 0.06, z], [Math.PI / 2, 0, 0], [0.14, 0.14, 0.14]);
  }

  pile.done();
  const coreLight = roomLamp(frame, '#FFAE6E', CORE_LIGHT, 2.7, [cx, 1.14, cz - 0.76]);
  // The room's own lamps are kept low, so the drive's slots and the ceiling's panels carry it.
  roomLamp(frame, '#DCE6F5', 2.5, 5, [0.85, 1.96, 0.94]);
  roomLamp(frame, '#D9C7AD', 1.2, 3.2, [-1.8, 1.98, 1.51]);
  return {
    ...buildBay(frame, m), indicators, column, sleeve, hoops, halos, blinks, coreLight, alarm: alarmLamp(frame, ENGINE),
    spin: 0, now: 0, last: null,
  };
}

// The right-hand control wall in frame 32, painted relay cards below physical switches and lamps.
function filmPanel() {
  return painted((pen, w, h) => {
    grease(pen, w, h, ['#424549', '#292C30', '#202329'], 181);
    const cards = [[18, 22, 65, 297], [91, 28, 169, 99], [91, 135, 169, 66],
      [91, 222, 101, 84], [202, 221, 58, 85], [270, 25, 92, 137], [270, 174, 92, 63], [268, 249, 98, 85],
      [18, 324, 240, 21]];
    for (const [x, y, cw, ch] of cards) {
      pen.fillStyle = '#171B20';
      pen.fillRect(x, y, cw, ch);
      pen.strokeStyle = '#545450';
      pen.lineWidth = 1.4;
      pen.strokeRect(x, y, cw, ch);
      bolts(pen, [[x + 5, y + 5], [x + cw - 5, y + 5], [x + 5, y + ch - 5], [x + cw - 5, y + ch - 5]], 1.5);
    }
    for (const [x, y, count] of [[104, 51, 13], [106, 88, 11], [105, 149, 13], [105, 177, 9], [108, 237, 9], [112, 260, 8], [281, 264, 7], [98, 332, 13]]) {
      for (let i = 0; i < count; i += 1) {
        const k = i + y;
        pen.fillStyle = k % 8 === 2 ? '#DB6651' : k % 3 ? '#534C45' : '#B6AEA1';
        pen.fillRect(x + i * 10, y, 3 + k % 4, 3 + k % 3);
      }
    }
    pen.strokeStyle = '#5B5850';
    for (const y of [112, 119, 191, 292, 337]) {
      pen.beginPath();
      pen.moveTo(104, y);
      pen.lineTo(181, y);
      pen.stroke();
    }
  }, [384, 360], { rough: 0.72, metal: 0.18, bump: 0.003 });
}

function buildFilmCover(bay, m, back, hy, width, height) {
  const hinge = new THREE.Group();
  hinge.name = 'quarters-hatch';
  hinge.position.set(back + 0.035, hy, HATCH.z0);
  bay.add(hinge);
  const panel = new THREE.Group();
  panel.position.z = width / 2;
  panel.rotation.y = Math.PI / 2;
  hinge.add(panel);
  const practicals = new THREE.Group();
  practicals.name = 'quarters-panel-lenses';
  panel.add(practicals);
  const hardware = heap(panel);
  const lenses = heap(practicals);
  hardware.put(m.bayIron, CUBE, [0, 0, 0], [0, 0, 0], [width - 0.02, height - 0.022, 0.055]);
  hardware.put(m.filmPanel, new THREE.PlaneGeometry(width - 0.044, height - 0.047), [0, 0, 0.029]);
  hardware.put(m.bayFace[3], new THREE.PlaneGeometry(width - 0.05, height - 0.05), [0, 0, -0.028], [0, Math.PI, 0]);
  for (const y of [-0.47, 0.47]) {
    hardware.put(m.baySteel, CUBE, [0, y, -0.035], [0, 0, 0], [width - 0.115, 0.028, 0.027]);
  }
  hardware.put(m.bayIron, CUBE, [0, -0.006, -0.041], [0, 0, 0], [width - 0.25, 0.12, 0.038]);
  hardware.put(m.bayFace[2], new THREE.PlaneGeometry(width - 0.29, 0.096), [0, -0.006, -0.061], [0, Math.PI, 0]);
  for (const x of [-0.483, 0.483]) {
    hardware.put(m.bayEdge, CUBE, [x, 0, 0.037], [0, 0, 0], [0.018, height - 0.055, 0.031]);
    for (const y of [-0.61, 0, 0.61]) {
      hardware.put(m.steel, FINE, [x, y, 0.056], along('z'), [0.012, 0.013, 0.012]);
    }
  }
  for (const y of [-0.622, 0.622]) hardware.put(m.bayEdge, CUBE, [0, y, 0.036], [0, 0, 0], [width - 0.09, 0.018, 0.032]);
  for (const y of [-0.49, 0.49]) {
    hardware.put(m.steel, FINE, [width * 0.48, y, 0], [0, 0, 0], [0.025, 0.19, 0.025]);
  }
  hardware.put(m.bayEdge, CUBE, [-0.449, -0.31, 0.024], [0, 0, 0], [0.072, 0.26, 0.061]);
  hardware.put(m.steel, CUBE, [-0.449, -0.31, 0.072], [0, 0, 0], [0.028, 0.174, 0.036]);

  const light = (x, y, w, h, material) => {
    hardware.put(m.dark, CUBE, [x, y, 0.04], [0, 0, 0], [w + 0.012, h + 0.012, 0.031]);
    lenses.put(material, CUBE, [x, y, 0.058], [0, 0, 0], [w, h, 0.015]);
  };
  for (let i = 0; i < 6; i += 1) {
    light(-0.404, 0.41 - 0.096 * i, 0.033, 0.056, i % 3 === 1 ? m.filmBlue : m.filmWhite);
  }
  for (let i = 0; i < 5; i += 1) {
    light(-0.355 + i * 0.043, 0.258, 0.025, 0.047, i === 2 ? m.filmBlue : m.filmWhite);
    light(0.225 + i * 0.042, -0.106, 0.026, 0.045, i < 2 ? m.filmWhite : m.filmBlue);
  }
  for (let i = 0; i < 4; i += 1) {
    light(0.424, 0.44 - i * 0.095, 0.034, 0.055, i === 1 ? m.filmBlue : m.filmWhite);
  }
  for (const [x, y, sizes] of [[-0.073, -0.077, [0.043, 0.045, 0.058, 0.038, 0.043]], [0.318, -0.459, [0.043, 0.034, 0.039, 0.034, 0.049]]]) {
    const total = sizes.reduce((sum, size) => sum + size, 0);
    hardware.put(m.bayEdge, CUBE, [x, y, 0.047], [0, 0, 0], [total + 0.024, 0.122, 0.041]);
    let left = x - total / 2;
    sizes.forEach((w, i) => {
      lenses.put(i === 1 ? m.filmRed : i === 2 ? m.filmPink : m.filmWhite, CUBE, [left + w / 2, y, 0.071], [0, 0, 0], [w - 0.002, 0.092, 0.013]);
      left += w;
    });
  }
  for (const [x, y, count] of [[-0.18, 0.47, 9], [-0.18, 0.12, 9], [0.24, -0.32, 7], [-0.18, -0.23, 5]]) {
    for (let i = 0; i < count; i += 1) {
      lenses.put(i % 3 ? m.filmRed : m.filmWhite, CUBE, [x + 0.025 * i, y, 0.035], [0, 0, 0], [0.012, 0.012, 0.01]);
    }
  }
  for (const x of [-0.23, -0.165, -0.1, -0.035, 0.03]) {
    hardware.put(m.bayEdge, CUBE, [x, 0.309, 0.036], [0, 0, 0], [0.044, 0.072, 0.023]);
    hardware.put(m.bayRed, CUBE, [x, 0.315, 0.054], [0, 0, 0], [0.025, 0.031, 0.021]);
  }
  for (const x of [0.258, 0.338]) {
    hardware.put(m.bayEdge, CUBE, [x, 0.356, 0.051], [0, 0, -0.11], [0.058, 0.229, 0.044]);
    hardware.put(m.bayRed, CUBE, [x - 0.012, 0.36, 0.078], [0.22, 0, -0.11], [0.032, 0.178, 0.025]);
    for (const y of [0.278, 0.433]) hardware.put(m.steel, FINE, [x, y, 0.08], along('z'), [0.009, 0.011, 0.009]);
  }
  for (const x of [-0.29, -0.206, -0.122]) {
    hardware.put(m.bayEdge, CUBE, [x, -0.363, 0.061], [0, 0, 0], [0.053, 0.12, 0.065]);
    pipe(hardware, m.steel, m.bayIron, [x, -0.332, 0.072], [x, -0.398, 0.145], 0.022);
    hardware.put(m.filmGrip, FINE, [x, -0.41, 0.163], [0.83, 0, 0], [0.025, 0.045, 0.025]);
  }
  hardware.done();
  lenses.done();
  return hinge;
}

// The access bay shares the engine zone and its local coordinates.
function buildBay(frame, m) {
  const bay = new THREE.Group();
  bay.name = 'falcon-bay';
  frame.add(bay);
  const pile = heap(bay);
  const back = BAY.x1;
  const bx = (BAY.x0 + back) / 2;
  const bz = (BAY.z0 + BAY.z1) / 2;
  const bw = BAY.x0 - back;
  const bd = BAY.z1 - BAY.z0;
  const hz = (HATCH.z0 + HATCH.z1) / 2;
  const hy = (HATCH.y0 + HATCH.y1) / 2;
  const width = HATCH.z1 - HATCH.z0;
  const height = HATCH.y1 - HATCH.y0;
  const at = (x, y, z) => [back + x, y, z];
  const steel = m.baySteel;
  const iron = m.bayIron;
  const edge = m.bayEdge;
  const wall = (w, h, x, y, z, yaw) => pile.put(m.bayWall, face(w, h), [x, y, z], [0, yaw, 0]);
  pile.put(m.deckDark, face(bw, bd), [bx, 0, bz], [-Math.PI / 2, 0, 0]);
  pile.put(m.bayWall, face(bw, bd), [bx, BAY.high, bz], [Math.PI / 2, 0, 0]);
  wall(bw, BAY.high, bx, BAY.high / 2, BAY.z0, 0);
  wall(bw, BAY.high, bx, BAY.high / 2, BAY.z1, Math.PI);
  wall(bd, HATCH.y0, back, HATCH.y0 / 2, bz, Math.PI / 2);
  wall(bd, BAY.high - HATCH.y1, back, (BAY.high + HATCH.y1) / 2, bz, Math.PI / 2);
  wall(HATCH.z0 - BAY.z0, height, back, hy, (HATCH.z0 + BAY.z0) / 2, Math.PI / 2);
  wall(BAY.z1 - HATCH.z1, height, back, hy, (HATCH.z1 + BAY.z1) / 2, Math.PI / 2);
  pile.put(m.hollow, CUBE, at(-HATCH.deep / 2, hy, hz), [0, 0, 0], [HATCH.deep, height, width]);
  for (const z of [HATCH.z0 - 0.016, HATCH.z1 + 0.016]) {
    pile.put(iron, CUBE, at(0.022, hy, z), [0, 0, 0], [0.077, height + 0.07, 0.051]);
    for (const y of [0.62, 0.94, 1.28, 1.6]) pile.put(edge, FINE, at(0.068, y, z), along('x'), [0.015, 0.026, 0.015]);
  }
  for (const y of [HATCH.y0 - 0.018, HATCH.y1 + 0.018]) {
    pile.put(steel, CUBE, at(0.023, y, hz), [0, 0, 0], [0.074, 0.053, width + 0.09]);
  }

  for (const [x, y, z, yaw, w, h, kind] of [
    [0.12, 0.24, 1.69, Math.PI / 2, 0.95, 0.29, 1],
    [0.27, 1.35, 2.31, Math.PI, 0.51, 0.43, 2],
    [0.86, 1.05, 2.35, Math.PI, 0.39, 0.51, 0],
    [0.52, 0.61, 2.32, Math.PI, 0.43, 0.19, 1],
  ]) {
    const [nx, nz] = [Math.sin(yaw), Math.cos(yaw)];
    pile.put(iron, CUBE, at(x, y, z), [0, yaw, 0], [w, h, 0.11]);
    pile.put(m.bayFace[kind], CUBE, at(x + nx * 0.057, y, z + nz * 0.057), [0, yaw, 0], [w - 0.03, h - 0.026, 0.028]);
  }

  // A ribbed service line wraps over the hatch and returns beside it: a round hose in segments
  // between steel clamp bands.
  const coil = bin();
  const bands = bin();
  const feed = [[0.104, 1.94, 2.33], [0.114, 1.91, 2.23], [0.115, 1.85, 2.06],
    [0.117, 1.87, 1.77], [0.122, 1.93, 1.52], [0.131, 1.93, 1.32],
    [0.146, 1.88, 1.17], [0.164, 1.77, 1.10], [0.171, 1.54, 1.09], [0.19, 1.15, 1.09]].map(([x, y, z]) => at(x, y, z));
  let gone = 0.1;
  let run = 0;
  for (let i = 1; i < feed.length; i += 1) {
    const [a, b] = [feed[i - 1], feed[i]];
    const from = coil.uv.length;
    rod(coil, a, b, 0.044, 16);
    // u runs along the hose in ribs (RIB_PITCH apart), so its painted corrugation lies even.
    const span = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let k = from; k < coil.uv.length; k += 2) coil.uv[k] = (run + coil.uv[k] * span) / RIB_PITCH;
    run += span;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const way = [0, 1, 2].map((d) => (b[d] - a[d]) / long);
    for (; gone < long; gone += 0.22) {
      const c = [0, 1, 2].map((d) => a[d] + way[d] * gone);
      rod(bands, c.map((p, d) => p - way[d] * 0.024), c.map((p, d) => p + way[d] * 0.024), 0.052, 18);
    }
    gone -= long;
  }
  mesh(bay, coil, m.bayHose, 'falcon-bay-hoses');
  mesh(bay, bands, m.bayIron, 'falcon-bay-hose-bands');
  // The panel's frame bolted at its top corners and over its middle, and a slim locker on the
  // side wall beside it.
  for (const z of [HATCH.z0 - 0.016, hz, HATCH.z1 + 0.016]) pile.put(edge, FINE, at(0.065, HATCH.y1 + 0.018, z), along('x'), [0.022, 0.03, 0.022]);
  pile.put(steel, CUBE, at(0.32, 0.38, BAY.z1 - 0.085), [0, 0, 0], [0.5, 0.76, 0.17]);
  pile.put(iron, CUBE, at(0.32, 0.77, BAY.z1 - 0.09), [0, 0, 0], [0.52, 0.03, 0.18]);
  pile.put(edge, CUBE, at(0.32, 0.6, BAY.z1 - 0.172), [0, 0, 0], [0.12, 0.02, 0.012]);
  pile.put(m.copper, FINE, at(0.19, 1.24, 1.09), [0, 0, 0], [0.057, 0.039, 0.057]);
  for (const [x, y, z] of [[0.113, 1.883, 2.15], [0.124, 1.929, 1.43]]) {
    pile.put(edge, CUBE, at(x, y, z), [0, 0, 0], [0.035, 0.12, 0.038]);
    pile.put(steel, CUBE, at(x - 0.06, y, z), [0, 0, 0], [0.085, 0.097, 0.042]);
  }
  pipe(pile, m.bayRed, steel, at(0.1, 0.15, 2.30), at(0.1, 1.1, 2.30), 0.035);

  // The open side loom and tools are set back from the walking lane.
  const loom = { x: back + 0.56, y: 1.04, z: BAY.z1 - 0.018 };
  pile.put(steel, CUBE, [loom.x, loom.y, loom.z], [0, 0, 0], [0.39, 0.44, 0.062]);
  const loomMat = painted(wiring, [160, 192], { rough: 0.88, metal: 0.12, bump: 0.002 });
  pile.put(loomMat, new THREE.PlaneGeometry(0.33, 0.37), [loom.x, loom.y, loom.z - 0.033], [0, Math.PI, 0]);
  pile.put(m.bayFace[1], CUBE, [loom.x - 0.239, 0.84, loom.z - 0.106], [0, 2.49, 0.08], [0.15, 0.34, 0.036]);
  for (const [x, length] of [[0.77, 0.13], [0.87, 0.19]]) {
    pipe(pile, edge, null, at(x, 0.55, 2.29), at(x + 0.027, 0.55 - length, 2.29), 0.012);
    pile.put(m.bayRed, FINE, at(x + 0.027, 0.53 - length, 2.29), [0, 0, 0], [0.024, 0.06, 0.024]);
  }
  pile.put(m.toolbox, CUBE, at(0.38, 0.104, 2.24), [0, 0, 0], [0.38, 0.208, 0.21]);
  pile.put(edge, CUBE, at(0.38, 0.222, 2.24), [0, 0, 0], [0.4, 0.033, 0.224]);
  pile.put(m.steel, CUBE, at(0.38, 0.245, 2.24), [0, 0, 0], [0.137, 0.018, 0.038]);

  const mx = back - 0.15;
  for (const [s, dy, material] of [[-1, 0.1, m.bayRed], [1, -0.13, steel], [1, 0.18, m.copper]]) {
    const start = [mx + 0.11, hy + dy * 0.5, hz + s * 0.27];
    const end = [back - 0.22, hy + dy * 1.6, hz + s * 0.48];
    const curve = new THREE.CatmullRomCurve3([start, [mx + 0.17, hy + dy, hz + s * 0.39], end].map((p) => new THREE.Vector3(...p)));
    pile.put(material, new THREE.TubeGeometry(curve, 12, 0.022, 10, false), [0, 0, 0]);
    for (const p of [start, end]) pile.put(edge, FINE, p, along('z'), [0.033, 0.031, 0.033]);
  }
  const rack = painted(wiring, [192, 176], { rough: 0.83, metal: 0.14, bump: 0.002 });
  pile.put(rack, new THREE.PlaneGeometry(0.99, 1.15), at(-HATCH.deep + 0.008, hy, hz), [0, Math.PI / 2, 0]);
  pile.put(steel, CUBE, at(-0.155, HATCH.y0 + 0.014, hz), [0, 0, 0], [0.23, 0.035, 0.67]);
  pile.put(m.lockerVent, new THREE.PlaneGeometry(0.62, 0.20), at(-0.155, HATCH.y0 + 0.033, hz), [-Math.PI / 2, 0, Math.PI / 2]);
  for (const z of [hz - 0.34, hz + 0.34]) {
    pile.put(steel, CUBE, at(-0.224, hy - 0.26, z), [0, 0, 0], [0.22, 0.12, 0.15]);
    pile.put(iron, CUBE, at(-0.187, hy - 0.19, z), [0, 0, 0], [0.29, 0.045, 0.095]);
  }

  pile.put(iron, CUBE, at(0.63, 1.955, 1.65), [0, 0, 0], [0.27, 0.081, 0.44]);
  pile.put(m.workLens, CUBE, at(0.63, 1.91, 1.65), [0, 0, 0], [0.16, 0.029, 0.36]);
  const workGlow = glow(bay, '#FFD7AF', 0.27, ...at(0.63, 1.89, 1.65), 0.14);
  pile.done();

  const hatch = buildFilmCover(bay, m, back, hy, width, height);
  const motivator = new THREE.Group();
  motivator.name = 'quarters-motivator';
  motivator.position.set(mx, hy, hz);
  motivator.visible = false;
  bay.add(motivator);
  const drum = heap(motivator);
  const barrel = new THREE.CylinderGeometry(1, 1, 1, 32);
  const collar = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
  drum.put(m.drum, barrel, [0, 0, 0], along('z'), [0.122, 0.66, 0.122]);
  for (const s of [-1, 1]) {
    drum.put(iron, ROUND, [0, 0, s * 0.331], along('z'), [0.141, 0.064, 0.141]);
    drum.put(edge, ROUND, [0, 0, s * 0.366], along('z'), [0.089, 0.039, 0.089]);
  }
  for (const z of [-0.235, -0.116, 0, 0.116, 0.235]) {
    drum.put(m.copper, collar, [0, 0, z], along('z'), [0.13, 0.038, 0.13]);
  }
  drum.put(steel, CUBE, [0.125, 0, 0], [0, 0, 0], [0.04, 0.14, 0.25]);
  drum.put(iron, CUBE, [0.148, 0, 0], [0, 0, 0], [0.014, 0.094, 0.185]);
  drum.put(m.ember, FINE, [0.153, 0, 0], along('z'), [0.036, 0.146, 0.036]);
  for (const z of [-0.109, 0.109]) drum.put(edge, FINE, [0.149, 0.042, z], along('x'), [0.016, 0.015, 0.016]);
  drum.done();
  const ember = glow(motivator, '#FF9A4A', 0.27, 0.176, 0, 0, 0.25);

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

  const workLight = roomLamp(bay, '#FFD6A0', WORK, 2.65, at(0.77, 1.73, 1.66));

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
    ceiling: std('#A79F8E', { rough: 0.9, side: THREE.DoubleSide }),
    ceilingDark: std('#4C4F54', { rough: 0.9, side: THREE.DoubleSide }),
    machine: std('#C4C4C4', { rough: 0.75, metal: 0.3, side: THREE.DoubleSide }),
    grille: std('#FFFFFF', { rough: 0.7, metal: 0.3, emissive: '#FFFFFF', ei: 0.3 }),
    underGlow: std('#FFFFFF', { rough: 0.7, metal: 0.3, emissive: '#FFFFFF', ei: 0.45 }),
    hazard: shared.hazard,
    frame: twin(shared.frame),
    jamb: std('#6E7176', { rough: 0.7, metal: 0.3 }),
    sill: std('#3A3C40', { rough: 0.6, metal: 0.5 }),
    dark: std('#34363B', { rough: 0.74, metal: 0.28 }),
    steel: std('#8C9096', { rough: 0.47, metal: 0.39, flat: false }),
    bulbCool: basic('#DDEBFF'),
    berthRim: std('#35383D', { rough: 0.6, metal: 0.22, flat: false }),
    bunkSteel: std('#8F8B82', { rough: 0.54, metal: 0.24, flat: false }),
    bunkEnamel: cabinEnamel(),
    bunkShell: cabinShell(),
    closetBack: closetBack(),
    enginePads: shared.quilt,
    lockerVent: painted((pen, w, h) => {
      pen.fillStyle = '#67615A';
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i += 1) {
        pen.fillStyle = '#302D29';
        pen.fillRect(8, 7 + i * 10, w - 16, 5);
        pen.fillStyle = '#8B8173';
        pen.fillRect(8, 12 + i * 10, w - 16, 2);
      }
      bolts(pen, [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]], 2);
    }, [128, 60], { rough: 0.72, metal: 0.22 }),
    mattress: std('#BCB1A1', { rough: 0.96, flat: false }),
    pillow: std('#C9BDAB', { rough: 0.96, flat: false, side: THREE.DoubleSide }),
    quiltStone: std('#E7DDD0', { rough: 1, flat: false, side: THREE.DoubleSide }),
    quiltRed: std('#766B63', { rough: 1, flat: false, side: THREE.DoubleSide }),
    quiltOlive: std('#686B61', { rough: 1, flat: false, side: THREE.DoubleSide }),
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
    filmPanel: filmPanel(),
    filmBlue: basic('#4165E4'),
    filmWhite: basic('#EDF0FF'),
    filmRed: basic('#F9584E'),
    filmPink: basic('#FFC3CD'),
    filmGrip: std('#B02E29', { rough: 0.55, metal: 0.22 }),
    bayWall: std('#C6C6C6', { rough: 0.89, metal: 0.16, side: THREE.DoubleSide }),
    baySteel: std('#66717C', { rough: 0.66, metal: 0.19, flat: false }),
    bayIron: std('#3E464E', { rough: 0.73, metal: 0.19 }),
    bayEdge: std('#737983', { rough: 0.52, metal: 0.23, flat: false }),
    bayFace: [0, 1, 2, 3].map(metalFace),
    bayRed: std('#6D292B', { rough: 0.58, metal: 0.22, flat: false }),
    bayHose: std('#666D6C', { rough: 0.63, metal: 0.21, flat: false }),
    workLens: basic('#B8BDCC'),
    copper: std('#90684C', { rough: 0.62, metal: 0.23 }),
    ember: basic('#FF8A3A'),
    toolbox: std('#603537', { rough: 0.74, metal: 0.18 }),
    cable: std('#323236', { rough: 0.72, flat: false }),
    hose: std('#59606B', { rough: 0.62, metal: 0.26, flat: false }),
    alcove: std('#8F8272', { rough: 0.92, side: THREE.BackSide }),
    stripDim: basic('#FFF0D3'),
    tubeGlow: basic('#FFE4BE'),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
  };
  // The eased edges carry normals of their own, so nothing here is shaded flat.
  for (const material of Object.values(m).flat()) if (material.flatShading) material.flatShading = false;
  for (const name of ['duffel', 'boot', 'jacket', 'quiltOlive']) m[name].userData.soft = true;
  m.deck.map = deckTile('#77716D');
  m.deckDark.map = deckTile('#5E6166');
  m.machine.map = machinery();
  m.bayWall.map = tiled(canvasTex(192, 192, (pen, w, h) => grease(pen, w, h, ['#595B60', '#44494F', '#30343B'], 28)));
  // The seams, bolts and vents drawn on the plating are given depth.
  for (const [name, strength] of [['deck', 1.5], ['deckDark', 1.5], ['machine', 2.5]]) {
    const depth = relief(m[name].map.image, { strength, wrap: true });
    if (depth) m[name].normalMap = tiled(depth);
  }
  m.grille.map = grille(false);
  m.grille.emissiveMap = grille(true);
  m.underGlow.map = grille(false);
  m.underGlow.emissiveMap = grille(true);
  m.drum.map = drumSkin();
  m.quiltStone.map = quiltMap();
  m.quiltStone.bumpMap = m.quiltStone.map;
  m.quiltStone.bumpScale = 0.001;
  m.lockers.forEach((material) => {
    material.map = lockerDoor();
    material.normalMap = relief(material.map.image, { strength: 1.5 });
  });
  // The bunks are worn as the rooms forward of them are (wear.js): grimy enamel and steel, dark
  // worn rims, the bedding a little soiled.
  const wornBunk = (material, o = {}) => wear(material, { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20', scale: 2, grime: 0.8, chips: 0.015, relief: 0.4, bare: '#9C978F', contrast: 1.4, mirror: 0.3, fill: 1, ...o });
  m.berthRim.color.set('#2A2724');
  m.ceiling.color.set('#8A8276');
  // The cabin's enamel and its ceiling a step darker and greyer, as the films' worn bunk room is.
  for (const [name, c] of [['bunkEnamel', '#D2D2D0'], ['bunkShell', '#D0D0CE'], ['ceiling', '#B8B8B6']]) m[name].color.multiply(new THREE.Color(c));
  // The engine room's own copies of what it shares with the bunks, taken before either wears them.
  const e = { ...m };
  for (const name of ['dark', 'steel', 'frame', 'hose', 'lockerVent', 'bunkSteel', 'pipe', 'enginePads', 'drum', 'deckDark']) e[name] = twin(m[name]);
  // Photographed grain over each paint, in the colour it has (wear.js, SETS).
  const bare = { set: 'steel', setScale: 0.7, setStrength: [0.5, 1.2, 1] };
  const enamelled = { set: 'plastic', setScale: 0.5, setStrength: [1.5, 3, 1.5] };
  const brushed = { set: 'metal', setScale: 0.35, setStrength: [1.2, 2, 1.4] };
  const cloth = { set: 'canvas', setScale: 0.35, setStrength: [0.6, 1, 0.8] };
  const hide = { set: 'leather', setScale: 0.45, setStrength: [0.6, 3, 1.5] };
  const pebbled = { set: 'rubber', setScale: 0.5, setStrength: [0.5, 1, 1] };
  for (const name of ['bunkEnamel', 'bunkShell', 'ceiling']) wornBunk(m[name], { tint: '#F4F2EE', grime: 0.8, ...enamelled });
  for (const name of ['lockerEdge', 'lockerVent', 'dark', 'frame', 'sill']) wornBunk(m[name], bare);
  wornBunk(m.deck, { set: 'grit', setScale: 0.6, setStrength: [0.7, 1.5, 1] });
  for (const name of ['berthRim', 'steel', 'bunkSteel']) wornBunk(m[name], { chips: 0.03, mirror: 0.6, bare: '#8E8A82', ...(name === 'bunkSteel' ? bare : brushed) });
  m.lockers.forEach((material) => wornBunk(material, enamelled));
  for (const name of ['mattress', 'pillow', 'quiltStone', 'quiltRed', 'quiltOlive', 'curtain', 'duffel', 'jacket']) wornBunk(m[name], { grime: 0.5, chips: 0, relief: 0.15, spread: 0.15, mirror: 0, ...cloth });
  wornBunk(m.boot, { grime: 0.5, chips: 0, relief: 0.2, ...hide });
  wornBunk(m.hose, { grime: 0.5, fill: 1.6, chips: 0, relief: 0.3, ...pebbled });
  wornBunk(m.helmet, { grime: 0.5, ...enamelled });
  wornBunk(m.mug, { grime: 0.35, chips: 0.01, relief: 0.15, ...enamelled });
  for (const name of ['alcove', 'closetBack', 'lockerIn']) wornBunk(m[name], { grime: 0.5, chips: 0.005, mirror: 0.1, fill: name === 'closetBack' ? 2.6 : 2, ...enamelled });
  const bunks = buildBunks(zones.bunks, m);
  // The engine room and the hyperdrive bay are worn as the rooms forward of them are (wear.js). The drive's light stays the brightest thing.
  const worn = (material, o = {}) => wear(material, { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20', scale: 2, grime: 0.85, chips: 0.02, relief: 0.45, bare: '#9C978F', contrast: 1.4, mirror: 0.35, fill: 1.35, ...o });
  // The tanks' and the drum's plated shells and their riveted straps, drawn and given relief.
  e.tankShell = m.tank.clone();
  e.tankShell.map = platedSkin(8, 3, 1, '#E2E0DC', 0.64);   // round it 2.6 m, up it 1.7 m
  e.tankShell.normalMap = relief(e.tankShell.map.image, { strength: 3, wrap: true });
  e.drum.map = platedSkin(10, 3, 2, '#C4C2BE', 0.44);       // round it 3.3 m, along it 1.4 m
  e.drum.normalMap = relief(e.drum.map.image, { strength: 3, wrap: true });
  e.lampFace = basic('#E8EEF4');
  e.strap = m.band.clone();
  e.strap.map = strapSkin();
  e.strap.normalMap = relief(e.strap.map.image, { strength: 3, wrap: true });
  e.tank.color.set('#56595C');
  e.tankShell.color.set('#5C5F63');
  e.strap.color.set('#8A4A2E');
  e.duct.color.set('#4C4844');
  e.hose.color.set('#2E2C2A');
  e.bayHose.color.set('#3A3734');
  // Its corrugation, painted and raised: a lit ridge and a dark groove for each rib.
  const ribs = canvasTex(32, 8, (pen, w, h) => {
    const band = pen.createLinearGradient(0, 0, w, 0);
    band.addColorStop(0, '#2A2A2A');
    band.addColorStop(0.3, '#9A9A9A');
    band.addColorStop(0.5, '#D8D8D8');
    band.addColorStop(0.7, '#8A8A8A');
    band.addColorStop(1, '#2A2A2A');
    pen.fillStyle = band;
    pen.fillRect(0, 0, w, h);
  });
  ribs.wrapS = THREE.RepeatWrapping;
  ribs.wrapT = THREE.RepeatWrapping;
  e.bayHose.map = ribs;
  e.bayHose.bumpMap = ribs;
  e.bayHose.bumpScale = 2;
  e.bayWall.color.set('#B0A89E');
  e.baySteel.color.set('#5E5952');
  e.bayIron.color.set('#38342F');
  e.machine.color.set('#A8A096');
  e.drum.color.set('#8C8F93');
  for (const name of ['ceilingDark', 'machine', 'dark', 'duct', 'bayWall', 'bayIron', 'lockerVent', 'frame', 'grille', 'underGlow']) worn(e[name], { ...bare, fill: ['ceilingDark', 'machine', 'dark', 'duct'].includes(name) ? 2.4 : 1.35 });
  worn(e.jamb, { ...bare, grime: 0.55, fill: 2.2 });
  e.sill = twin(e.jamb);
  e.sill.color.set('#3A3C40');
  worn(e.sill, { set: 'plate', setScale: 0.5, setStrength: [0.7, 1.5, 1] });
  worn(e.deckDark, { set: 'grit', setScale: 0.6, setStrength: [0.7, 1.5, 1] });
  for (const name of ['desk', 'bayRed', 'toolbox', 'key']) worn(e[name], enamelled);
  for (const name of ['tank', 'steel', 'bunkSteel', 'flange', 'baySteel', 'bayEdge', 'pipe', 'copper']) worn(e[name], { chips: 0.012, mirror: 0.7, bare: '#A8A39A', ...(['steel', 'bayEdge', 'copper'].includes(name) ? brushed : bare), ...(name === 'tank' ? { tint: '#F2F2F2', dirt: '#2A2928' } : {}) });
  for (const name of ['pipeRed', 'band', 'strap', 'wheel', 'filmGrip']) worn(e[name], { chips: 0.05, grime: 0.9, bare: '#9A8E80', set: 'rust', setScale: 0.7, setStrength: [0.3, 1.4, 0.8] });
  // The tanks and the drum are grey steel, grimed grey; the rust is left to their straps and seams.
  worn(e.tankShell, { chips: 0.012, mirror: 0.7, bare: '#A9AAAC', relief: 0.3, tint: '#F2F2F2', dirt: '#2A2928', ...bare });
  for (const name of ['hose', 'bayHose', 'cable']) worn(e[name], { chips: 0, relief: 0.3, mirror: 0.4, ...pebbled });
  worn(e.drum, { grime: 0.7, chips: 0.03, mirror: 0.4, bare: '#C4C5C7', tint: '#F2F2F2', dirt: '#2A2928', ...bare });
  worn(e.enginePads, { scale: 1.6, grime: 0.7, chips: 0, relief: 0.15, spread: 0.2, low: 0.3, ...hide });
  e.bayFace.forEach((face) => worn(face, { chips: 0.03, ...bare }));
  const engine = buildEngine(zones.engine, e);
  const own = { bunks, engine, curtain: { open: 0, target: false, click: 0 }, locker: { open: 0, target: false, click: 0 } };
  drawCurtain(own);
  // The bunks' and the engine room's own shade (shade.js): the curtain draws, the locker door
  // swings and the drive's hoops turn.
  // The bedding casts the shade but does not take it: its rumpled folds read as cell-sized blotches.
  const bedding = new Set(['mattress', 'pillow', 'quiltStone', 'quiltRed', 'quiltOlive'].map((name) => m[name]));
  occlude(zones.bunks, { skip: [bunks.curtain, bunks.locker].filter(Boolean), only: (mesh) => !bedding.has(mesh.material) });
  // The hyperdrive bay is small and close: there the shade reaches less far and darkens less, so
  // the hose and the wall behind it keep their light and only the contact lines darken.
  const inBay = (mesh) => { for (let o = mesh; o; o = o.parent) if (o.name === 'falcon-bay') return true; return false; };
  occlude(zones.engine, { skip: engine.hoops, only: (mesh) => !inBay(mesh) });
  occlude(zones.engine, { only: inBay, wide: 0.12, strength: 0.5, spread: 0.1, floor: 0.7, direct: 0.35 });
  cheaperLamps(...Object.values(zones));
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
      bunks.lamps[n - 1].material.emissiveIntensity = bunks.lit[n - 1] ? BULB : 0;
      bunks.pools[n - 1].visible = bunks.lit[n - 1];
      if (n === 1) bunks.strip.material.color.set(bunks.lit[0] ? '#FFF0D3' : '#5F5850');
      bunks.reading.intensity = READING * bunks.lit.reduce((total, lit, i) => total + (lit ? (i === 0 ? 0.64 : 0.12) : 0), 0);
    },
  })),
  {
    id: 'quarters-hatch', part: 'quarters-hatch', kind: 'panel', label: 'Hyperdrive access panel', seconds: 1.1,
    move: (p, own, state) => {
      const engine = own?.engine;
      if (!engine) return;
      toggle(state, engine, p);
      engine.hatch.rotation.y = 1.66 * ease(engine.open);
      engine.motivator.visible = engine.open > 0.8;
      if (!engine.motivator.visible) engine.burst = null;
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
