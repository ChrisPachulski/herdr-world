// The Tug's hull, outside: the deck and the deep hull under it with its frames, the pushing bow,
// the belly, the four landing legs, the cab's and the deckhouse's shells and glass, the furnace
// tank, the deck's rails, the top of the ship, the lamps and the markings. The main engines and
// lift thrusters are engines.js's, the arm, the forge and the winch grapple.js's, and the bow
// stair, the catwalk and the cab door boarding.js's; outside.js puts them together.
//
// What the references make of it: a tug's short, deep black hull with a fender belt round its
// bow, a yellow band on its top and tyres hung under it (frames 08, 09, 10), the pushing face in
// broad yellow-and-black chevrons (13, 38, 39), a hauler's black mesh grille in the forefoot and a
// pair of lamps at each bow corner (02); a crawler's light grey riveted cab with framed windows on
// every side that faces the work and a raked lower front (06, 20); a lander's four splayed legs,
// each a strut with two braces, a shock cylinder and a round dish foot, folding into a well (15,
// 16, 22); a rust-red belly with the lift thrusters' mounts (12); a tug's raked stacks and lamp
// mast (09, 11). Lettering, chevrons and weathering are painted on canvases; the shapes stay plain.
//
// Port is +x, the pilot's left: the red lamps are on that side, the green to starboard (-x), the
// white at the stern. The hull leaves the stairwell's slot open over the stair's lining, keeps
// clear of the catwalk below CLEAR.catwalk, and of the porch's line of sight to the door.
import { THREE, box, cyl, glow, canvasTex } from '../../../storyboard/rig.js';
import { dish, vent } from '../../../storyboard/shipkit.js';
import { leg } from '../stock.js';
import { PAL, lit, chevrons, stencil, bar, tube, rail, gather, compact } from './kit.js';
import { LEVEL, HULL, CAB, cabRoof, WINDOWS, DECKHOUSE, TANK, LEGS, PAD, LIFT, HATCH, STAIRWELL, soffit } from './plan.js';

///////////////
// Measurements
///////////////

const DECK = LEVEL.deck;
const BELLY = LEVEL.belly;
const DEEP = DECK - BELLY;                                          // the hull's depth, deck to belly
const LONG = HULL.bow - HULL.stern;                                 // the deck's length
const CORNER = HULL.half - HULL.chamfer;                            // where the bow's chamfers meet its face, either side
const RAKE = HULL.bow - HULL.forefoot;                              // how far the forefoot rakes back under the knee
const SLOT = { x0: STAIRWELL.x0 - 0.12, x1: STAIRWELL.x1 + 0.12 };  // the stairwell's sides, as its lining stands
const RIM = 0.1;                                                    // the cab roof's thickness
const HOUSE = DECKHOUSE.roof - 0.14;                                // the deckhouse walls' top, under its roof slab
const HEAD = CAB.z1 + CAB.rake;                                     // the windscreen's head, z
const BELT = { y0: 4.2, y1: DECK, face: HULL.fender };              // the fender belt round the bow
const RUB = 4.3;                                                    // the rub rail's foot along the sides
const NAME = { z: 0.6, half: 2.6 };                                 // the hull's name on each side, along it

// The deckhouse's windows in its outboard wall: the mess's round one and the bunk room's two small
// square ones. quarters.js may seat its panes in these.
export const PORTS = {
  mess: { at: [DECKHOUSE.x0, 6.6, 4.75], r: 0.32 },
  bunks: [{ at: [DECKHOUSE.x0, 6.77, 0.3], half: 0.22 }, { at: [DECKHOUSE.x0, 6.77, 1.6], half: 0.22 }],
};

// The navigation lamps: red to port (+x) at the bow and the stern corners, green to starboard (-x),
// white over the stern. Each is [x, y, z, colour, side].
export const NAV = [
  [4.55, 5.62, 10.5, PAL.lampRed, 'port'],
  [-5.1, 6.0, 10.55, PAL.lampGreen, 'starboard'],
  [5.08, 4.05, HULL.stern - 0.06, PAL.lampRed, 'port'],
  [-5.08, 4.05, HULL.stern - 0.06, PAL.lampGreen, 'starboard'],
  [0, 6.16, HULL.stern + 0.14, '#FFF6E8', 'stern'],
];

// The forefoot's z at height y: upright down to the knee, then raking back to the belly.
const foreZ = (y) => (y >= HULL.knee ? HULL.bow : HULL.forefoot + (RAKE * (y - BELLY)) / (HULL.knee - BELLY));

// Where the stair's soffit meets the forefoot: under it the hull runs on across the slot.
function slotFloor() {
  let lo = BELLY;
  let hi = HULL.knee;
  for (let k = 0; k < 40; k += 1) {
    const y = (lo + hi) / 2;
    if (soffit(foreZ(y)) > y) lo = y;
    else hi = y;
  }
  return lo;
}

const hash = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

///////////////
// Pictures
///////////////

// Each picture is painted once and handed out as a copy, so a hull's textures are freed with it.
const pictures = new Map();
function picture(name, w, h, draw, repeat = null) {
  if (!pictures.has(name)) pictures.set(name, canvasTex(w, h, draw));
  const map = pictures.get(name).clone();
  map.needsUpdate = true;
  if (repeat) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(...repeat);
  }
  return map;
}

// A lit material painted with a picture; `clear` for lettering and grime laid over a surface.
function painted(map, { color = '#FFFFFF', rough = 0.82, metal = 0.05, clear = false, self = 0 } = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    map,
    emissive: self ? '#FFFFFF' : '#000000',   // `self`: the picture lights itself, for what no lamp reaches
    emissiveMap: self ? map : null,
    emissiveIntensity: self,
    roughness: rough,
    metalness: metal,
    flatShading: true,
    transparent: clear,
    depthWrite: !clear,
    polygonOffset: clear,
    polygonOffsetFactor: clear ? -2 : 0,
    polygonOffsetUnits: clear ? -2 : 0,
  });
}

const flat = (color, rough = 0.7, metal = 0.1, side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, flatShading: true, side });

// The hull's side plating, 21.6 m by 3 m, the stern at the left and the belly at the bottom: black
// strakes and butts with rivet rows, a sheen along each strake, rust at the skirt and streaks.
export function sidePaint(pen, w, h) {
  const ppm = w / LONG;
  pen.fillStyle = '#2C3036';
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 3; row += 1) {
    const top = (row * h) / 3;
    pen.fillStyle = 'rgba(255,255,255,0.05)';
    pen.fillRect(0, top + 2, w, 4);
    pen.fillStyle = '#1C1F23';
    pen.fillRect(0, top, w, 2);
    for (let z = (row % 2) * 0.9; z < LONG; z += 1.8) pen.fillRect(z * ppm, top, 2, h / 3);
    pen.fillStyle = 'rgba(200,210,220,0.1)';
    for (let z = (row % 2) * 0.9 + 0.12; z < LONG; z += 0.3) pen.fillRect(z * ppm, top + 7, 2, 2);
  }
  const band = pen.createLinearGradient(0, h, 0, h * 0.5);
  band.addColorStop(0, 'rgba(122,74,46,0.95)');
  band.addColorStop(0.3, 'rgba(122,74,46,0.55)');
  band.addColorStop(1, 'rgba(122,74,46,0)');
  pen.fillStyle = band;
  pen.fillRect(0, h * 0.5, w, h * 0.5);
  for (let i = 0; i < 90; i += 1) {
    const top = h * (0.08 + 0.5 * hash(i + 0.5));
    pen.fillStyle = `rgba(${130 + Math.round(30 * hash(i + 0.2))},80,48,${(0.18 + 0.3 * hash(i + 0.3)).toFixed(2)})`;
    pen.fillRect(hash(i) * w, top, 1 + 3 * hash(i + 0.7), (h - top) * (0.4 + 0.6 * hash(i + 0.9)));
  }
  for (let i = 0; i < 40; i += 1) {
    const x = (Math.round(hash(i + 70) * (LONG / 1.8)) * 1.8 + 0.05) * ppm;
    const top = h * (0.05 + 0.4 * hash(i + 71));
    pen.fillStyle = `rgba(110,62,38,${(0.25 + 0.3 * hash(i + 72)).toFixed(2)})`;
    pen.fillRect(x + 4 * hash(i + 73), top, 2, h * (0.2 + 0.5 * hash(i + 74)));
  }
  pen.fillStyle = 'rgba(150,160,170,0.12)';
  for (let i = 0; i < 24; i += 1) pen.fillRect(hash(i + 50) * w, h * (0.2 + 0.5 * hash(i + 51)), 20 + 60 * hash(i + 52), 2);
}

// The belly: rust-red plating with darker butts and bare patches (frame 12).
function bellyPaint(pen, w, h) {
  pen.fillStyle = '#8A4630';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 80; i += 1) {
    pen.fillStyle = `rgba(${170 + Math.round(60 * hash(i + 3))},${86 + Math.round(44 * hash(i + 4))},54,${(0.25 + 0.3 * hash(i + 5)).toFixed(2)})`;
    pen.beginPath();
    pen.ellipse(hash(i + 1) * w, hash(i + 2) * h, 6 + 20 * hash(i + 6), 4 + 30 * hash(i + 7), 0, 0, Math.PI * 2);
    pen.fill();
  }
  for (let i = 0; i < 26; i += 1) {
    pen.fillStyle = `rgba(52,30,22,${(0.25 + 0.3 * hash(i + 11)).toFixed(2)})`;
    pen.fillRect(hash(i + 12) * w, hash(i + 13) * h, 3 + 12 * hash(i + 14), 5 + 22 * hash(i + 15));
  }
  pen.fillStyle = '#4A2618';
  for (let x = 0; x < w; x += w / 5) pen.fillRect(x, 0, 3, h);
  for (let y = 0; y < h; y += h / 9) pen.fillRect(0, y, w, 3);
  pen.fillStyle = 'rgba(230,170,130,0.35)';
  for (let x = 0; x < w; x += w / 5) pen.fillRect(x + 3, 0, 1, h);
  for (let y = 0; y < h; y += h / 9) pen.fillRect(0, y + 3, w, 1);
  pen.fillStyle = 'rgba(210,150,110,0.5)';
  for (let x = 6; x < w; x += 14) for (let y = 0; y < h; y += h / 9) pen.fillRect(x, y + 6, 2, 2);
}

// The deck's top, 10 m across and 21.6 m long, the bow at the top: dark plates and their seams,
// tie-down rings, the yellow line of the walkway round the aft deck, the hatched ground round the
// winch and the tow line, and under the claw rest at the bow.
function deckPaint(pen, w, h) {
  const ppm = w / (HULL.half * 2);
  const X = (x) => (x + HULL.half) * ppm;
  const Z = (z) => (HULL.bow - z) * ppm;
  pen.fillStyle = '#353940';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#272A2F';
  for (let x = -HULL.half; x <= HULL.half; x += 2.0) pen.fillRect(X(x), 0, 2, h);
  for (let z = HULL.stern; z <= HULL.bow; z += 2.4) pen.fillRect(0, Z(z), w, 2);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = `rgba(150,158,168,${(0.05 + 0.08 * hash(i + 9)).toFixed(2)})`;
    pen.fillRect(hash(i + 7) * w, hash(i + 8) * h, 10 + 40 * hash(i + 10), 3);
  }
  const hatched = (x0, x1, z0, z1, alpha) => {
    pen.save();
    pen.beginPath();
    pen.rect(X(x0), Z(z1), (x1 - x0) * ppm, (z1 - z0) * ppm);
    pen.clip();
    pen.fillStyle = `rgba(232,178,28,${alpha})`;
    for (let k = -h; k < w + h; k += 0.6 * ppm) {
      pen.beginPath();
      pen.moveTo(k, Z(z1));
      pen.lineTo(k + 0.25 * ppm, Z(z1));
      pen.lineTo(k + 0.25 * ppm - (z1 - z0) * ppm, Z(z0));
      pen.lineTo(k - (z1 - z0) * ppm, Z(z0));
      pen.closePath();
      pen.fill();
    }
    pen.restore();
    pen.strokeStyle = PAL.yellow;
    pen.lineWidth = 0.08 * ppm;
    pen.strokeRect(X(x0), Z(z1), (x1 - x0) * ppm, (z1 - z0) * ppm);
  };
  hatched(-4.6, -1.0, HULL.stern + 0.3, -4.2, 0.55);
  hatched(1.9, 4.2, 10.0, HULL.bow - 0.15, 0.6);
  pen.strokeStyle = PAL.yellow;
  pen.lineWidth = 0.08 * ppm;
  pen.strokeRect(X(-4.5), Z(DECKHOUSE.z0 - 0.35), 9.0 * ppm, (DECKHOUSE.z0 - 0.35 - HULL.stern - 0.4) * ppm);
  for (let x = -4.0; x <= 4.0; x += 2.0) {
    for (let z = -9.2; z <= -4.0; z += 2.4) {
      pen.fillStyle = '#1A1C20';
      pen.beginPath();
      pen.arc(X(x), Z(z), 0.13 * ppm, 0, Math.PI * 2);
      pen.fill();
      pen.strokeStyle = '#8C939C';
      pen.lineWidth = 0.035 * ppm;
      pen.stroke();
    }
  }
}

// The fender belt's rubber: black with deep upright grooves (frame 09).
function fenderPaint(pen, w, h) {
  pen.fillStyle = '#1A1C1F';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += w / 4) {
    pen.fillStyle = '#060708';
    pen.fillRect(x, 0, w / 14, h);
    pen.fillStyle = '#2C2F34';
    pen.fillRect(x + w / 14, 0, w / 40, h);
  }
  pen.fillStyle = 'rgba(255,255,255,0.06)';
  pen.fillRect(0, h * 0.12, w, h * 0.06);
}

// The pushing face's chevrons, leaning one way or the other, grimed toward the bottom.
function chevronPaint(lean) {
  return (pen, w, h) => {
    chevrons(pen, w, h, { stripe: Math.round(h * 0.32), lean });
    const grime = pen.createLinearGradient(0, h, 0, h * 0.4);
    grime.addColorStop(0, 'rgba(40,26,18,0.55)');
    grime.addColorStop(1, 'rgba(40,26,18,0)');
    pen.fillStyle = grime;
    pen.fillRect(0, 0, w, h);
  };
}

// The forefoot's grille: black perforated mesh in a frame (frame 02).
function grillePaint(pen, w, h) {
  pen.fillStyle = '#24272B';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#060708';
  const step = h / 10;
  for (let y = step; y < h - step / 2; y += step) {
    for (let x = step + (Math.round(y / step) % 2) * step * 0.5; x < w - step / 2; x += step) {
      pen.beginPath();
      pen.arc(x, y, step * 0.32, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.fillStyle = '#383C42';
  for (let x = 0; x < w; x += w / 6) pen.fillRect(x, 0, 4, h);
  pen.fillRect(0, 0, w, 5);
  pen.fillRect(0, h - 5, w, 5);
}

// A leg well's mouth: chevrons round a black recess and the strut's socket.
function wellPaint(pen, w, h) {
  chevrons(pen, w, h, { stripe: Math.round(h * 0.09), lean: 1 });
  pen.fillStyle = '#0B0C0E';
  pen.fillRect(w * 0.13, h * 0.13, w * 0.74, h * 0.74);
  pen.strokeStyle = '#2A2E33';
  pen.lineWidth = w * 0.02;
  pen.strokeRect(w * 0.16, h * 0.16, w * 0.68, h * 0.68);
  pen.fillStyle = '#1E2125';
  pen.beginPath();
  pen.arc(w / 2, h * 0.36, w * 0.12, 0, Math.PI * 2);
  pen.fill();
}

// The cab's and deckhouse's riveted wall panels, 2 m square, on white so the hull grey shows.
function wallPaint(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#A9ADB2';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(0, h / 2, w, 2);
  pen.fillStyle = '#C2C6CB';
  for (let k = 8; k < w; k += 16) {
    pen.fillRect(k, 7, 3, 3);
    pen.fillRect(6, k, 3, 3);
    pen.fillRect(k, h / 2 + 5, 3, 3);
  }
  const grime = pen.createLinearGradient(0, h, 0, h * 0.6);
  grime.addColorStop(0, 'rgba(90,96,104,0.18)');
  grime.addColorStop(1, 'rgba(90,96,104,0)');
  pen.fillStyle = grime;
  pen.fillRect(0, 0, w, h);
}

// The glass from outside: the lit cab behind it (a warm ceiling strip, the panel's glow, the
// dark of the seat) under the sky's reflection and a sheen across it (frames 06, 20).
function glassPaint(pen, w, h) {
  const room = pen.createLinearGradient(0, 0, 0, h);
  room.addColorStop(0, '#6F7C86');
  room.addColorStop(0.12, '#C9A56A');
  room.addColorStop(0.5, '#5A5348');
  room.addColorStop(0.8, '#35383A');
  room.addColorStop(1, '#1C2226');
  pen.fillStyle = room;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255,214,150,0.55)';
  pen.fillRect(w * 0.08, h * 0.1, w * 0.84, h * 0.045);
  pen.fillStyle = 'rgba(20,24,28,0.7)';
  pen.fillRect(w * 0.18, h * 0.55, w * 0.34, h * 0.3);
  pen.fillStyle = 'rgba(120,200,150,0.55)';
  pen.fillRect(w * 0.6, h * 0.62, w * 0.12, h * 0.05);
  pen.fillStyle = 'rgba(255,150,70,0.55)';
  pen.fillRect(w * 0.76, h * 0.62, w * 0.08, h * 0.05);
  pen.fillStyle = 'rgba(210,226,240,0.2)';
  pen.beginPath();
  pen.moveTo(w * 0.15, 0);
  pen.lineTo(w * 0.5, 0);
  pen.lineTo(w * 0.12, h);
  pen.lineTo(0, h);
  pen.lineTo(0, h * 0.5);
  pen.closePath();
  pen.fill();
}

// A registration plate: white letters on black with a red line under them (frame 02).
function platePaint(pen, w, h) {
  pen.fillStyle = '#111316';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.red;
  pen.fillRect(w * 0.06, h * 0.8, w * 0.88, h * 0.05);
  stencil(pen, 'TG-16', w / 2, h * 0.44, h * 0.56, PAL.paper, 'center', w * 0.86);
}

// The hull's name on its black side: the registration, big, what it is and who runs it.
function namePaint(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  stencil(pen, 'TG-16', w / 2, h * 0.29, h * 0.5, PAL.paper, 'center', w * 0.62);
  stencil(pen, 'FORGE TUG  -  HOT WORK', w / 2, h * 0.64, h * 0.19, PAL.yellow, 'center', w * 0.94);
  stencil(pen, 'ANVIL FORGE WORKS', w / 2, h * 0.87, h * 0.19, PAL.paper, 'center', w * 0.9);
}

// The cab's outboard lettering: dark on the light grey (frame 20).
function cabPaint(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  stencil(pen, 'TG-16  CAB-1', w / 2, h / 2, h * 0.62, PAL.ink, 'center', w * 0.94);
}

// The tank's lettering, along it between its straps: what it holds, and its hazard.
function stockPaint(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  stencil(pen, 'FORGE STOCK', w / 2, h * 0.38, h * 0.28, PAL.ink, 'center', w * 0.76);
  stencil(pen, 'ANVIL FORGE WORKS', w / 2, h * 0.64, h * 0.1, PAL.ink, 'center', w * 0.76);
  stencil(pen, 'HOT METAL  -  1400 C', w / 2, h * 0.84, h * 0.09, PAL.ink, 'center', w * 0.76);
}
function hazardPaint(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const s = Math.min(w * 0.12, h * 0.3);
  pen.save();
  pen.translate(w * 0.2, h * 0.5);
  pen.rotate(Math.PI / 4);
  pen.fillStyle = PAL.ink;
  pen.fillRect(-s, -s, s * 2, s * 2);
  pen.fillStyle = PAL.yellow;
  pen.fillRect(-s * 0.84, -s * 0.84, s * 1.68, s * 1.68);
  pen.restore();
  stencil(pen, 'HOT', w * 0.2, h * 0.5, s * 0.6, PAL.ink, 'center', s * 1.2);
  stencil(pen, 'ANVIL FORGE', w * 0.64, h * 0.5, h * 0.26, PAL.ink, 'center', w * 0.5);
}

// Soot blown aft from the stacks: black fading out.
function sootPaint(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let i = 0; i < 5; i += 1) {
    const x = w * (0.2 + 0.6 * hash(i + 31));
    const r = pen.createRadialGradient(x, h * 0.15, 2, x, h * 0.15, w * (0.25 + 0.15 * hash(i + 32)));
    r.addColorStop(0, 'rgba(18,16,15,0.7)');
    r.addColorStop(1, 'rgba(18,16,15,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  }
}

///////////////
// Shapes
///////////////

// A flat face through the corners (a fan from the first), seen only from the side `out` points
// to; uv from uvOf(point) when given.
function sheet(parent, corners, material, out, uvOf = null) {
  let pts = corners.map((p) => new THREE.Vector3(...p));
  const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0]));
  if (n.dot(new THREE.Vector3(...out)) < 0) pts = [pts[0], ...pts.slice(1).reverse()];
  const position = [];
  const uv = [];
  for (let i = 1; i < pts.length - 1; i += 1) {
    for (const p of [pts[0], pts[i], pts[i + 1]]) {
      position.push(p.x, p.y, p.z);
      uv.push(...(uvOf ? uvOf(p) : [0, 0]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// A slab cut to an outline in a plane, with holes: the outline and each hole are [u, v] points (or
// a THREE.Path) in the plane through `at` spanned by the unit vectors u and v. Its outer face lies
// in that plane, facing u x v, and it is `thick` deep behind it.
function slab(parent, at, u, v, outline, holes, thick, material, curve = 6) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const hole of holes) shape.holes.push(hole instanceof THREE.Path ? hole : new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b))));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: curve });
  const U = new THREE.Vector3(...u);
  const V = new THREE.Vector3(...v);
  const N = new THREE.Vector3().crossVectors(U, V);
  geometry.applyMatrix4(new THREE.Matrix4().makeBasis(U, V, N).setPosition(new THREE.Vector3(...at).addScaledVector(N, -thick)));
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

const rect = (u0, v0, u1, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
const round = (cu, cv, r) => new THREE.Path().absarc(cu, cv, r, 0, Math.PI * 2, true);

// A flat panel painted with a material, w by h, facing +z turned by ry, then tipped by rx.
function decal(parent, w, h, material, x, y, z, ry = 0, rx = 0) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0, 'YXZ');
  parent.add(mesh);
  return mesh;
}

// An open tube along z, r in radius, from z0 to z1, `arc` of the way round from `start`.
function sleeve(parent, r, x, y, z0, z1, material, sides = 12, start = 0, arc = Math.PI * 2) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, Math.abs(z1 - z0), sides, 1, true, start, arc), material);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(x, y, (z0 + z1) / 2);
  parent.add(mesh);
  return mesh;
}

// An open pipe from a to b, r in radius: no end caps, where its ends are buried in what it joins.
function pipe(parent, a, b, r, material, sides = 6) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, from.distanceTo(to), sides, 1, true), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  parent.add(mesh);
  return mesh;
}

// A window's plane: an outward basis through its first corner and the corners' extent in it.
function windowPlane(corners) {
  const p = corners.map((c) => new THREE.Vector3(...c));
  const out = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[3], p[0])).normalize().negate();
  const v = new THREE.Vector3().subVectors(p[3], p[0]);
  v.addScaledVector(out, -v.dot(out)).normalize();
  const u = new THREE.Vector3().crossVectors(v, out);
  const us = p.map((q) => q.clone().sub(p[0]).dot(u));
  const vs = p.map((q) => q.clone().sub(p[0]).dot(v));
  return { o: p[0], u, v, out, u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs) };
}

// A point of a window's plane: u, v across it and `lift` out of it.
const onPlane = (f, a, b, lift = 0) => f.o.clone().addScaledVector(f.u, a).addScaledVector(f.v, b).addScaledVector(f.out, lift).toArray();

// The glass of a window seated in its opening, its frame proud of the wall round it (or, `flush`,
// lining the opening's edge inside the wall's face) and the frame's corners rounded off over the
// glass (frame 20). The glass is seen only from outside, so from the cab the view runs through.
function glaze(parent, corners, mats, { flush = false, margin = 0.07, proud = 0.06 } = {}) {
  const f = windowPlane(corners);
  const { u0, u1, v0, v1 } = f;
  sheet(parent, [onPlane(f, u0, v0, -0.03), onPlane(f, u1, v0, -0.03), onPlane(f, u1, v1, -0.03), onPlane(f, u0, v1, -0.03)], mats.glass, f.out.toArray(), (q) => {
    const d = q.clone().sub(f.o);
    return [(d.dot(f.u) - u0) / (u1 - u0), (d.dot(f.v) - v0) / (v1 - v0)];
  });
  const lip = flush ? 0.06 : 0;
  const outer = flush ? rect(u0, v0, u1, v1) : rect(u0 - margin, v0 - margin, u1 + margin, v1 + margin);
  const face = flush ? -0.004 : proud;
  slab(parent, onPlane(f, 0, 0, face), f.u.toArray(), f.v.toArray(), outer, [rect(u0 + lip, v0 + lip, u1 - lip, v1 - lip)], face + 0.05, mats.frame);
  const k = 0.09;
  for (const [a, b, da, db] of [[u0 + lip, v0 + lip, 1, 1], [u1 - lip, v0 + lip, -1, 1], [u1 - lip, v1 - lip, -1, -1], [u0 + lip, v1 - lip, 1, -1]]) {
    sheet(parent, [onPlane(f, a, b, -0.01), onPlane(f, a + da * k, b, -0.01), onPlane(f, a, b + db * k, -0.01)], mats.frame, f.out.toArray());
  }
}

///////////////
// Materials
///////////////

function hullMats(m) {
  const lenses = new Map();
  return {
    side: painted(picture('side', 1296, 180, sidePaint), { rough: 0.75, metal: 0.15 }),
    belly: painted(picture('belly', 160, 320, bellyPaint), { rough: 0.9, self: 0.55 }),
    deck: painted(picture('deck', 320, 691, deckPaint), { rough: 0.88, metal: 0.1 }),
    fender: painted(picture('fender', 128, 64, fenderPaint, [1, 1]), { rough: 0.95, metal: 0 }),
    chevronPort: painted(picture('chev-port', 512, 128, chevronPaint(1)), { rough: 0.7 }),
    chevronStbd: painted(picture('chev-stbd', 512, 128, chevronPaint(-1)), { rough: 0.7 }),
    grille: painted(picture('grille', 384, 128, grillePaint), { rough: 0.8, metal: 0.3 }),
    well: painted(picture('well', 192, 192, wellPaint), { rough: 0.75 }),
    plate: painted(picture('plate', 256, 112, platePaint), { rough: 0.6 }),
    name: painted(picture('name', 1024, 330, namePaint), { clear: true }),
    cabName: painted(picture('cab-name', 512, 96, cabPaint), { clear: true }),
    stock: painted(picture('stock', 640, 420, stockPaint), { clear: true }),
    hazard: painted(picture('hazard', 512, 400, hazardPaint), { clear: true }),
    sootDecal: painted(picture('soot', 256, 128, sootPaint), { clear: true, rough: 1 }),
    wall: painted(picture('wall', 128, 128, wallPaint, [0.5, 0.5]), { color: m.hull.color, rough: 0.7, metal: 0.1 }),
    glass: painted(picture('glass', 64, 128, glassPaint), { rough: 0.12, metal: 0.4, self: 0.6 }),
    frame: flat(PAL.trim, 0.6, 0.2),
    hull: m.hull,
    grey: m.plate,
    dark: m.dark,
    accent: m.accent,
    rubber: flat(PAL.fender, 0.95, 0),
    yellow: flat(PAL.yellow, 0.6, 0.1),
    rib: flat('#4A5058', 0.7, 0.2),
    rust: flat(PAL.rust, 0.95, 0),
    soot: flat(PAL.soot, 1, 0),
    heat: flat(PAL.heat, 0.45, 0.6),
    chrome: flat('#C9CED4', 0.25, 0.75),
    legPaint: flat('#8E959E', 0.6, 0.25),
    hole: flat('#08090A', 1, 0),
    red: flat(PAL.red, 0.6, 0.1),
    ring: flat('#E2521E', 0.6, 0),
    amber: lit(PAL.amber),
    cool: lit(PAL.cool),
    lens(color) {
      if (!lenses.has(color)) lenses.set(color, lit(color));
      return lenses.get(color);
    },
  };
}

///////////////
// The hull box
///////////////

// The deck, the side plating, the stern face and the deck-level rub rails; the web frames proud
// of the sides, the rusty chine at the belly and the leg wells' mouths (frames 05, 10, 14).
function frame(g, mats) {
  const sideUV = (p) => [(p.z - HULL.stern) / LONG, (p.y - BELLY) / DEEP];
  for (const s of [-1, 1]) {
    const x = s * HULL.half;
    sheet(g, [[x, BELLY, HULL.stern], [x, BELLY, HULL.forefoot - HULL.chamfer], [x, HULL.knee, HULL.bow - HULL.chamfer], [x, DECK, HULL.bow - HULL.chamfer], [x, DECK, HULL.stern]], mats.side, [s, 0, 0], sideUV);
  }
  sheet(g, [[-HULL.half, BELLY, HULL.stern], [HULL.half, BELLY, HULL.stern], [HULL.half, DECK, HULL.stern], [-HULL.half, DECK, HULL.stern]], mats.side, [0, 0, -1], (p) => [(p.x + HULL.half) / LONG, (p.y - BELLY) / DEEP]);

  // The deck's top, the stairwell's slot cut out of it at the bow.
  const outline = [[-HULL.half, HULL.stern], [HULL.half, HULL.stern], [HULL.half, HULL.bow - HULL.chamfer], [CORNER, HULL.bow], [SLOT.x1, HULL.bow], [SLOT.x1, STAIRWELL.z0], [SLOT.x0, STAIRWELL.z0], [SLOT.x0, HULL.bow], [-CORNER, HULL.bow], [-HULL.half, HULL.bow - HULL.chamfer]];
  const top = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z))));
  top.rotateX(-Math.PI / 2);
  top.translate(0, DECK, 0);
  const p = top.attributes.position;
  const uv = top.attributes.uv;
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getX(i) + HULL.half) / (HULL.half * 2), (p.getZ(i) - HULL.stern) / LONG);
  g.add(new THREE.Mesh(top, mats.deck));

  // The heavy rub rail along each side at deck level, its yellow top, and the chine at the belly.
  const runTo = HULL.bow - HULL.chamfer;
  for (const s of [-1, 1]) {
    box(g, HULL.skirt - HULL.half, DECK - RUB, runTo - HULL.stern, mats.rubber, (s * (HULL.half + HULL.skirt)) / 2, (DECK + RUB) / 2, (HULL.stern + runTo) / 2, false);
    box(g, HULL.skirt - HULL.half + 0.03, 0.08, runTo - HULL.stern, mats.yellow, (s * (HULL.half + HULL.skirt + 0.03)) / 2, DECK + 0.04, (HULL.stern + runTo) / 2, false);
    box(g, 0.3, 0.22, HULL.forefoot - HULL.chamfer - HULL.stern, mats.rust, s * HULL.half, BELLY + 0.05, (HULL.stern + HULL.forefoot - HULL.chamfer) / 2, false);
  }
  // The web frames, proud of the plating every 1.8 m, but where a leg's well or the name is.
  for (const s of [-1, 1]) {
    for (let z = HULL.stern + 0.9; z < runTo - 0.4; z += 1.8) {
      if (LEGS.some(({ hard }) => Math.sign(hard[0]) === s && Math.abs(z - hard[2]) < 1.25)) continue;
      if (Math.abs(z - NAME.z) < NAME.half + 0.15) continue;
      const low = z > HULL.forefoot - HULL.chamfer ? BELLY + ((z - (HULL.forefoot - HULL.chamfer)) * (HULL.knee - BELLY)) / RAKE : BELLY;
      box(g, 0.08, RUB - low - 0.2, 0.12, mats.rib, s * (HULL.half + 0.04), (RUB + low + 0.2) / 2, z, false);
    }
  }
  // The leg wells' mouths on the side plating, ringed with chevrons.
  for (const { hard } of LEGS) {
    const s = Math.sign(hard[0]);
    decal(g, 2.0, 2.0, mats.well, s * (HULL.half + 0.012), BELLY + 1.08, hard[2], (s * Math.PI) / 2);
  }
}

///////////////
// The bow
///////////////

// The pushing bow: chamfered corners, the chevron face over the knee, the grille in the raked
// forefoot, the fender belt round it with its yellow top and the tyres hung under it, a lamp pair
// and the registration plate on each corner (frames 02, 08, 09, 11, 13).
function bow(g, mats) {
  const sideUV = (p) => [(p.z - HULL.stern) / LONG, (p.y - BELLY) / DEEP];
  for (const s of [-1, 1]) {
    sheet(g, [[s * HULL.half, HULL.knee, HULL.bow - HULL.chamfer], [s * CORNER, HULL.knee, HULL.bow], [s * CORNER, DECK, HULL.bow], [s * HULL.half, DECK, HULL.bow - HULL.chamfer]], mats.side, [s, 0, 1], sideUV);
    sheet(g, [[s * HULL.half, BELLY, HULL.forefoot - HULL.chamfer], [s * CORNER, BELLY, HULL.forefoot], [s * CORNER, HULL.knee, HULL.bow], [s * HULL.half, HULL.knee, HULL.bow - HULL.chamfer]], mats.side, [s, -0.5, 1], sideUV);
  }
  // The face over the knee, in chevrons either side of the slot, and the grille under it.
  const faceUV = (x0, x1) => (p) => [(p.x - x0) / (x1 - x0), (p.y - HULL.knee) / (DECK - HULL.knee)];
  sheet(g, [[-CORNER, HULL.knee, HULL.bow], [SLOT.x0, HULL.knee, HULL.bow], [SLOT.x0, DECK, HULL.bow], [-CORNER, DECK, HULL.bow]], mats.chevronStbd, [0, 0, 1], faceUV(-CORNER, SLOT.x0));
  sheet(g, [[SLOT.x1, HULL.knee, HULL.bow], [CORNER, HULL.knee, HULL.bow], [CORNER, DECK, HULL.bow], [SLOT.x1, DECK, HULL.bow]], mats.chevronPort, [0, 0, 1], faceUV(SLOT.x1, CORNER));
  const grilleUV = (x0, x1) => (p) => [(p.x - x0) / (x1 - x0), (p.y - BELLY) / (HULL.knee - BELLY)];
  sheet(g, [[-CORNER, BELLY, HULL.forefoot], [SLOT.x0, BELLY, HULL.forefoot], [SLOT.x0, HULL.knee, HULL.bow], [-CORNER, HULL.knee, HULL.bow]], mats.grille, [0, -0.6, 1], grilleUV(-CORNER, SLOT.x0));
  sheet(g, [[SLOT.x1, BELLY, HULL.forefoot], [CORNER, BELLY, HULL.forefoot], [CORNER, HULL.knee, HULL.bow], [SLOT.x1, HULL.knee, HULL.bow]], mats.grille, [0, -0.6, 1], grilleUV(SLOT.x1, CORNER));
  // Under the slot the forefoot runs on up to where the stair's soffit meets it.
  const floor = slotFloor();
  sheet(g, [[SLOT.x0, BELLY, HULL.forefoot], [SLOT.x1, BELLY, HULL.forefoot], [SLOT.x1, floor, foreZ(floor)], [SLOT.x0, floor, foreZ(floor)]], mats.dark, [0, -0.6, 1]);
  // The grille's frame along the knee and down its ends.
  for (const [x0, x1] of [[-CORNER, SLOT.x0], [SLOT.x1, CORNER]]) {
    bar(g, [x0, HULL.knee - 0.02, HULL.bow + 0.03], [x1, HULL.knee - 0.02, HULL.bow + 0.03], 0.1, mats.dark, 0.08);
    for (const x of [x0 + Math.sign(x1 - x0) * 0.05, x1 - Math.sign(x1 - x0) * 0.05]) bar(g, [x, BELLY + 0.02, HULL.forefoot + 0.03], [x, HULL.knee - 0.02, HULL.bow + 0.03], 0.1, mats.dark, 0.08);
  }

  // The fender belt: its front either side of the slot and round the chamfers, the yellow band on
  // its top, the ribbed rubber of its face. Each run is its centre line's two ends and the way
  // its face looks, in x and z.
  const deep = BELT.face - HULL.bow;
  const tall = BELT.y1 - BELT.y0;
  const c = deep / 2 / Math.SQRT2;
  const runs = [
    [[-CORNER - 0.1, HULL.bow + deep / 2], [SLOT.x0, HULL.bow + deep / 2], [0, 1]],
    [[SLOT.x1, HULL.bow + deep / 2], [CORNER + 0.1, HULL.bow + deep / 2], [0, 1]],
    ...[-1, 1].map((s) => [[s * (HULL.half + c) + s * 0.07, HULL.bow - HULL.chamfer + c - 0.07], [s * (CORNER + c) - s * 0.07, HULL.bow + c + 0.07], [s * Math.SQRT1_2, Math.SQRT1_2]]),
  ];
  let along = 0;
  for (const [[ax, az], [bx, bz], [nx, nz]] of runs) {
    const y = (BELT.y0 + BELT.y1) / 2;
    bar(g, [ax, y, az], [bx, y, bz], deep, mats.rubber, tall);
    bar(g, [ax, DECK + 0.045, az], [bx, DECK + 0.045, bz], deep + 0.03, mats.yellow, 0.09);
    const lift = deep / 2 + 0.006;
    const [px, pz] = [nx * lift, nz * lift];
    const from = along;
    sheet(g, [[ax + px, BELT.y0, az + pz], [bx + px, BELT.y0, bz + pz], [bx + px, BELT.y1, bz + pz], [ax + px, BELT.y1, az + pz]], mats.fender, [nx, 0, nz], (q) => [from + Math.hypot(q.x - ax - px, q.z - az - pz) / 0.35, (q.y - BELT.y0) / tall]);
    along += Math.hypot(bx - ax, bz - az) / 0.35;
  }

  // Tyre fenders hung under the belt on short chains (frame 08).
  const tyre = new THREE.TorusGeometry(0.3, 0.13, 3, 12);   // round in face, the way a tyre is seen
  for (const x of [-3.1, -2.15, 1.0, 2.15]) {
    const mesh = new THREE.Mesh(tyre.clone(), mats.rubber);
    mesh.position.set(x, 3.72, HULL.bow + 0.14);
    g.add(mesh);
    box(g, 0.04, 0.2, 0.04, mats.dark, x, BELT.y0 - 0.06, HULL.bow + 0.14, false);
  }
  tyre.dispose();

  // On each chamfer: the registration plate and a pair of lamps under it, in a dark housing.
  for (const s of [-1, 1]) {
    const cx = (s * (HULL.half + CORNER)) / 2;
    const cz = HULL.bow - HULL.chamfer / 2;
    const turn = (s * Math.PI) / 4;
    const [nx, nz] = [s * Math.SQRT1_2, Math.SQRT1_2];
    decal(g, 1.1, 0.5, mats.plate, cx + nx * 0.012, 3.94, cz + nz * 0.012, turn);
    box(g, 1.0, 0.26, 0.12, mats.dark, cx + nx * 0.05, 3.52, cz + nz * 0.05, false).rotation.y = turn;
    for (const k of [-0.24, 0.24]) {
      box(g, 0.34, 0.16, 0.02, mats.lens('#FFF1D6'), cx + nx * 0.115 + Math.cos(turn) * k, 3.52, cz + nz * 0.115 - Math.sin(turn) * k, false).rotation.y = turn;
    }
    glow(g, '#FFE8C0', 1.2, cx + nx * 0.25, 3.52, cz + nz * 0.25, 0.35);
  }
}

///////////////
// The belly
///////////////

// The rust-red belly with its ribs, the two lift thrusters' mounts, the plumbing along it and the
// drain plugs (frame 12). The thrusters themselves are engines.js's.
function belly(g, mats) {
  sheet(g, [[-HULL.half, BELLY, HULL.stern], [HULL.half, BELLY, HULL.stern], [HULL.half, BELLY, HULL.forefoot - HULL.chamfer], [CORNER, BELLY, HULL.forefoot], [-CORNER, BELLY, HULL.forefoot], [-HULL.half, BELLY, HULL.forefoot - HULL.chamfer]], mats.belly, [0, -1, 0], (p) => [(p.x + HULL.half) / (HULL.half * 2), (p.z - HULL.stern) / LONG]);
  const mountZ = LIFT.at[0][1];
  for (let z = HULL.stern + 1.2; z < HULL.forefoot - 1.0; z += 2.4) {
    if (Math.abs(z - mountZ) < LIFT.r + 0.6) continue;
    box(g, HULL.half * 2 - 0.4, 0.1, 0.14, mats.rust, 0, BELLY - 0.05, z, false);
  }
  for (const [x, z] of LIFT.at) {
    box(g, (LIFT.r + 0.45) * 2, 0.05, (LIFT.r + 0.45) * 2, mats.grey, x, BELLY - 0.025, z, false);
    cyl(g, LIFT.r + 0.16, LIFT.r + 0.2, 0.16, mats.dark, x, BELLY - 0.08, z, 16, false);
    for (let k = 0; k < 4; k += 1) {
      const a = Math.PI / 4 + (k * Math.PI) / 2;
      box(g, 0.14, 0.08, 0.14, mats.rust, x + Math.cos(a) * (LIFT.r + 0.34), BELLY - 0.09, z + Math.sin(a) * (LIFT.r + 0.34), false);
    }
  }
  // The plumbing: a main run along each side of the belly, a branch to each mount, a drop up
  // into the hull at each end.
  for (const s of [-1, 1]) {
    const x = s * 3.7;
    pipe(g, [x, BELLY - 0.12, -8.6], [x, BELLY - 0.12, 6.2], 0.08, mats.grey, 6);
    for (const z of [-8.6, 6.2]) pipe(g, [x, BELLY - 0.12, z], [x, BELLY + 0.02, z + Math.sign(z) * 0.25], 0.08, mats.grey, 6);
    pipe(g, [x, BELLY - 0.12, mountZ], [s * (Math.abs(LIFT.at[0][0]) + LIFT.r + 0.2), BELLY - 0.12, mountZ], 0.06, mats.grey, 6);
    for (const z of [-5.0, 3.5]) box(g, 0.2, 0.08, 0.2, mats.dark, x, BELLY - 0.13, z, false);
  }
  for (const [x, z] of [[-1.5, -7.6], [1.5, -7.6], [0, -3.4], [-1.5, 4.2], [1.5, 4.2], [0, 8.2]]) box(g, 0.12, 0.07, 0.12, mats.chrome, x, BELLY - 0.035, z, false);
}

///////////////
// The legs
///////////////

// One landing leg in its own gear group, folding into its well at the hard point: the splayed main
// strut, its upper end the shock cylinder's barrel and its lower the bright piston, a damper beside
// it, two braces up to the belly, the clevis at the hard point, the ankle and the round dish foot,
// rusty at its rim (frames 15, 16, 22). Returns its meshes.
function landingLeg(g, { hard, foot }, mats) {
  const s = Math.sign(hard[0]);
  const f = Math.sign(foot[2] - hard[2]);
  const group = leg(g, hard);
  const ankle = [foot[0], 0.44, foot[2]];
  const point = (k) => hard.map((v, i) => v + (ankle[i] - v) * k);
  pipe(group, point(0), point(0.56), 0.2, mats.legPaint, 8);
  tube(group, point(0.5), point(0.6), 0.25, mats.dark, 8);
  pipe(group, point(0.58), ankle, 0.12, mats.chrome, 8);
  pipe(group, point(0.06), point(0.48), 0.07, mats.dark, 6).position.x += s * 0.17;
  box(group, 0.5, 0.5, 0.6, mats.dark, hard[0] - s * 0.1, hard[1], hard[2], false);
  const mid = point(0.42);
  for (const dz of [1.4 * f, -0.8 * f]) pipe(group, [s * (HULL.half - 1.1), BELLY + 0.02, hard[2] + dz], mid, 0.075, mats.legPaint, 6);
  box(group, 0.3, 0.3, 0.3, mats.dark, mid[0], mid[1], mid[2], false);
  cyl(group, 0.17, 0.17, 0.2, mats.dark, foot[0], 0.42, foot[2], 8, false);
  cyl(group, 0.12, PAD * 0.72, 0.24, mats.legPaint, foot[0], 0.25, foot[2], 10, false);
  cyl(group, PAD * 0.72, PAD, 0.13, mats.rust, foot[0], 0.065, foot[2], 10, false);
  return compact(group);
}

///////////////
// The cab and the deckhouse
///////////////

// The cab and the deckhouse behind it as one light grey house on the starboard side: its two long
// walls with every window and the door cut through them, the cab's raked lower front with its chin
// pane, the windscreen's header, both roofs (the cab's with its roof pane), the deckhouse's aft
// wall and the strip under the clerestory, every window glazed in its frame, the companionway's
// hatch on the aft deck (frames 06, 20, 27).
function house(g, mats) {
  const roofUnder = (z) => cabRoof(z) - RIM;
  const profile = [[DECKHOUSE.z0, DECK], [CAB.chin, DECK], [CAB.chin, LEVEL.upper], [CAB.z1, CAB.sill], [HEAD, CAB.head], [HEAD, roofUnder(HEAD)], [CAB.z0, roofUnder(CAB.z0)], [CAB.z0, HOUSE], [DECKHOUSE.z0, HOUSE]];
  const byFace = (face) => WINDOWS.filter((w) => w.face === face);
  const zyRect = (corners) => {
    const zs = corners.map((c) => c[2]);
    const ys = corners.map((c) => c[1]);
    return rect(Math.min(...zs), Math.min(...ys), Math.max(...zs), Math.max(...ys));
  };
  const bunkHoles = PORTS.bunks.map(({ at: [, y, z], half }) => rect(z - half, y - half, z + half, y + half));
  // The outboard wall: u along +z, facing -x.
  slab(g, [CAB.x0, 0, 0], [0, 0, 1], [0, 1, 0], profile, [...byFace('outboard').map((w) => zyRect(w.corners)), round(PORTS.mess.at[2], PORTS.mess.at[1], PORTS.mess.r), ...bunkHoles], CAB.wall, mats.wall, 8);
  // The inboard wall: u along -z, facing +x; the door is a real opening (boarding.js hangs it).
  const flip = (points) => points.map(([z, y]) => [-z, y]);
  slab(g, [CAB.x1, 0, 0], [0, 0, -1], [0, 1, 0], flip(profile).reverse(), [...byFace('inboard').map((w) => flip(zyRect(w.corners))), flip(rect(7.4, LEVEL.upper, 8.3, 7.45))], CAB.wall, mats.wall);

  // The raked lower front from the floor out at the chin up to the sill, the chin pane cut in it,
  // and the band under it down to the deck.
  const rise = new THREE.Vector3(0, CAB.sill - LEVEL.upper, CAB.z1 - CAB.chin);
  const L = rise.length();
  rise.normalize();
  const origin = new THREE.Vector3(CAB.x0, LEVEL.upper, CAB.chin);
  const chin = WINDOWS.find((w) => w.face === 'chin').corners.map((c) => {
    const d = new THREE.Vector3(...c).sub(origin);
    return [d.x, d.dot(rise)];
  });
  const cu = chin.map(([a]) => a);
  const cv = chin.map(([, b]) => b);
  slab(g, origin.toArray(), [1, 0, 0], rise.toArray(), rect(0, 0, CAB.x1 - CAB.x0, L), [rect(Math.min(...cu), Math.min(...cv), Math.max(...cu), Math.max(...cv))], 0.12, mats.wall);
  box(g, CAB.x1 - CAB.x0, LEVEL.upper - DECK, 0.12, mats.wall, (CAB.x0 + CAB.x1) / 2, (DECK + LEVEL.upper) / 2, CAB.chin - 0.06, false);
  // The windscreen's header, from its head to the roof.
  box(g, CAB.x1 - CAB.x0, roofUnder(HEAD) - CAB.head + 0.02, 0.14, mats.wall, (CAB.x0 + CAB.x1) / 2, (CAB.head + roofUnder(HEAD)) / 2, HEAD - 0.05, false);

  // The cab's roof, sloping up to the visor over the windscreen, the roof pane cut in it.
  const lean = new THREE.Vector3(0, CAB.roof.fore - CAB.roof.aft, CAB.z1 - CAB.z0).normalize();
  const back = CAB.z0 - 0.08;
  const roofAt = new THREE.Vector3(CAB.x1 + 0.08, cabRoof(back), back);
  const roofLen = (HEAD + 0.2 - back) / lean.z;
  const pane = WINDOWS.find((w) => w.face === 'roof').corners.map((c) => {
    const d = new THREE.Vector3(...c).sub(roofAt);
    return [-d.x, d.dot(lean)];
  });
  const pu = pane.map(([a]) => a);
  const pv = pane.map(([, b]) => b);
  slab(g, roofAt.toArray(), [-1, 0, 0], lean.toArray(), rect(0, 0, CAB.x1 - CAB.x0 + 0.16, roofLen), [rect(Math.min(...pu), Math.min(...pv), Math.max(...pu), Math.max(...pv))], RIM, mats.wall);
  // The deckhouse's roof, a little proud all round.
  box(g, DECKHOUSE.x1 - DECKHOUSE.x0 + 0.12, DECKHOUSE.roof - HOUSE, DECKHOUSE.z1 - DECKHOUSE.z0 + 0.06, mats.wall, (DECKHOUSE.x0 + DECKHOUSE.x1) / 2, (HOUSE + DECKHOUSE.roof) / 2, (DECKHOUSE.z0 + DECKHOUSE.z1) / 2 - 0.03, false);
  // The deckhouse's aft wall, and the strip of the cab's aft wall under the clerestory, its posts.
  box(g, DECKHOUSE.x1 - DECKHOUSE.x0, HOUSE - DECK, 0.15, mats.wall, (DECKHOUSE.x0 + DECKHOUSE.x1) / 2, (DECK + HOUSE) / 2, DECKHOUSE.z0 + 0.075, false);
  const aft = WINDOWS.find((w) => w.face === 'aft').corners;
  const sillY = Math.min(...aft.map((c) => c[1]));
  box(g, CAB.x1 - CAB.x0, sillY - DECKHOUSE.roof, CAB.wall, mats.wall, (CAB.x0 + CAB.x1) / 2, (sillY + DECKHOUSE.roof) / 2, CAB.z0 + CAB.wall / 2, false);
  for (const [x0, x1] of [[CAB.x0, Math.min(...aft.map((c) => c[0]))], [Math.max(...aft.map((c) => c[0])), CAB.x1]]) {
    box(g, x1 - x0, roofUnder(CAB.z0) - sillY, CAB.wall, mats.wall, (x0 + x1) / 2, (sillY + roofUnder(CAB.z0)) / 2, CAB.z0 + CAB.wall / 2, false);
  }

  // Every window of the cab glazed and framed; the inboard ones framed flush, clear of the catwalk.
  for (const w of WINDOWS) glaze(g, w.corners, mats, { flush: w.face === 'inboard' });
  // The deckhouse's: the mess's round window and the bunk room's two.
  const { at: [mx, my, mz], r } = PORTS.mess;
  slab(g, [mx - 0.05, 0, 0], [0, 0, 1], [0, 1, 0], round(mz, my, r + 0.1).getPoints(12).map((q) => [q.x, q.y]), [round(mz, my, r)], 0.1, mats.frame, 8);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 12), mats.glass);
  disc.rotation.y = -Math.PI / 2;
  disc.position.set(mx + 0.03, my, mz);
  g.add(disc);
  for (const { at: [x, y, z], half } of PORTS.bunks) glaze(g, [[x, y - half, z + half], [x, y - half, z - half], [x, y + half, z - half], [x, y + half, z + half]], mats, { margin: 0.06 });

  // The companionway's hatch in the aft deck: a coaming round it, the dark well, the lid stood open.
  const hx = (HATCH.x0 + HATCH.x1) / 2;
  const hz = (HATCH.z0 + HATCH.z1) / 2;
  box(g, HATCH.x1 - HATCH.x0 + 0.16, 0.32, 0.08, mats.yellow, hx, DECK + 0.16, HATCH.z0 - 0.04, false);
  for (const x of [HATCH.x0 - 0.04, HATCH.x1 + 0.04]) box(g, 0.08, 0.32, HATCH.z1 - HATCH.z0, mats.yellow, x, DECK + 0.16, hz, false);
  box(g, HATCH.x1 - HATCH.x0, 0.02, HATCH.z1 - HATCH.z0, mats.hole, hx, DECK - 0.2, hz, false);
  box(g, HATCH.x1 - HATCH.x0 - 0.04, 0.72, 0.05, mats.grey, hx, DECK + 0.32 + 0.36, HATCH.z0 - 0.06, false);
  bar(g, [HATCH.x0 + 0.1, DECK + 0.32, HATCH.z0 - 0.02], [HATCH.x0 + 0.1, DECK + 0.95, HATCH.z0 - 0.08], 0.03, mats.dark);

  // A life ring and a fire box on the deckhouse's aft wall.
  const life = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.075, 4, 8), mats.ring);
  life.position.set(-4.45, 6.25, DECKHOUSE.z0 - 0.08);
  g.add(life);
  box(g, 0.5, 0.62, 0.18, mats.red, -2.55, 6.0, DECKHOUSE.z0 - 0.09, false);
}

///////////////
// The tank
///////////////

// One domed end of the tank toward `dir` (1 forward, -1 aft): rings round its axis from the rim in
// to its tip. The forward dome's tip lies behind grapple.js's furnace mouth, which stands proud of it.
function dome(parent, dir, material) {
  const n = 20;
  const z0 = dir > 0 ? TANK.z1 : TANK.z0;
  const radii = [TANK.r, 1.8, 1.25, 0.65];
  const position = [];
  for (const rho of radii) {
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      const q = (rho * rho) / (TANK.r * TANK.r);
      position.push(TANK.x + rho * Math.cos(a), TANK.y + rho * Math.sin(a), z0 + dir * TANK.dome * Math.sqrt(1 - q));
    }
  }
  const index = [];
  for (let k = 0; k < radii.length - 1; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = k * n + i;
      const b = k * n + ((i + 1) % n);
      const c = (k + 1) * n + i;
      const d = (k + 1) * n + ((i + 1) % n);
      index.push(a, b, c, b, d, c);
    }
  }
  const tip = position.length / 3;
  position.push(TANK.x, TANK.y, z0 + dir * TANK.dome);
  const last = (radii.length - 1) * n;
  for (let i = 0; i < n; i += 1) index.push(last + i, last + ((i + 1) % n), tip);
  // Wound to face out of the tank.
  const p = (j) => new THREE.Vector3(position[j * 3], position[j * 3 + 1], position[j * 3 + 2]);
  const normal = new THREE.Vector3().subVectors(p(index[1]), p(index[0])).cross(new THREE.Vector3().subVectors(p(index[2]), p(index[0])));
  if (normal.dot(p(index[0]).sub(new THREE.Vector3(TANK.x, TANK.y, z0))) < 0) {
    for (let j = 0; j < index.length; j += 3) [index[j + 1], index[j + 2]] = [index[j + 2], index[j + 1]];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// A strip of the tank's skin from z0 to z1 and `arc` radians round, centred `about` radians round
// its axis from the top (PI / 2 toward +x), just off the shell: lettering painted on it reads
// along the tank from outside.
function tankStrip(parent, material, z0, z1, about, arc, segs = 6) {
  const r = TANK.r + 0.012;
  const side = Math.sign(Math.sin(about));
  const ys = [];
  for (let i = 0; i <= segs; i += 1) ys.push(TANK.y + r * Math.cos(about - arc / 2 + (arc * i) / segs));
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const position = [];
  const uv = [];
  for (let i = 0; i <= segs; i += 1) {
    const a = about - arc / 2 + (arc * i) / segs;
    for (const z of [z0, z1]) {
      const y = TANK.y + r * Math.cos(a);
      position.push(TANK.x + r * Math.sin(a), y, z);
      uv.push(side > 0 ? (z1 - z) / (z1 - z0) : (z - z0) / (z1 - z0), (y - lo) / (hi - lo));
    }
  }
  const index = [];
  for (let i = 0; i < segs; i += 1) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  const p = (j) => new THREE.Vector3(position[j * 3], position[j * 3 + 1], position[j * 3 + 2]);
  const normal = new THREE.Vector3().subVectors(p(index[1]), p(index[0])).cross(new THREE.Vector3().subVectors(p(index[2]), p(index[0])));
  if (normal.dot(p(index[0]).sub(new THREE.Vector3(TANK.x, TANK.y, p(index[0]).z))) < 0) {
    for (let j = 0; j < index.length; j += 3) [index[j + 1], index[j + 2]] = [index[j + 2], index[j + 1]];
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// The furnace tank along the port side: its shell and domed ends in the trim colour, three saddles
// from the deck with a strap over the top from each, the manway and fittings on top, the feed
// lines from its aft dome down into the deck, and its lettering between the straps on both sides
// (frames 16, 38, 39). The furnace mouth on its forward dome is grapple.js's.
function tank(g, mats) {
  sleeve(g, TANK.r, TANK.x, TANK.y, TANK.z0, TANK.z1, mats.accent, 20);
  dome(g, 1, mats.accent);
  dome(g, -1, mats.accent);

  // The saddles from the deck up round the tank's belly, a strap over the top from each.
  const reach = 1.7;
  const hug = TANK.r + 0.02;
  const ytop = TANK.y - Math.sqrt(hug * hug - reach * reach);
  const theta = Math.acos((TANK.y - ytop) / hug);
  for (const z of TANK.saddles) {
    const shape = new THREE.Shape();
    shape.moveTo(TANK.x - reach, DECK);
    shape.lineTo(TANK.x + reach, DECK);
    shape.lineTo(TANK.x + reach, ytop);
    shape.absarc(TANK.x, TANK.y, hug, Math.atan2(ytop - TANK.y, reach), Math.atan2(ytop - TANK.y, -reach), true);
    shape.lineTo(TANK.x - reach, DECK);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.4, bevelEnabled: false, curveSegments: 6 });
    geometry.translate(0, 0, z - 0.2);
    g.add(new THREE.Mesh(geometry, mats.dark));
    box(g, reach * 2 + 0.3, 0.07, 0.6, mats.dark, TANK.x, DECK + 0.035, z, false);
    sleeve(g, TANK.r + 0.035, TANK.x, TANK.y, z - 0.08, z + 0.08, mats.dark, 12, theta, Math.PI * 2 - theta * 2);
    for (const s of [-1, 1]) box(g, 0.12, 0.2, 0.22, mats.grey, TANK.x + s * (reach + 0.02), ytop + 0.02, z, false);
  }

  // On top: the manway with its lid, two flanged nozzles with their valves, a relief valve.
  const crown = TANK.y + TANK.r;
  cyl(g, 0.42, 0.44, 0.36, mats.accent, TANK.x, crown + 0.08, 0.6, 12, false);
  cyl(g, 0.5, 0.5, 0.08, mats.dark, TANK.x, crown + 0.3, 0.6, 12, false);
  box(g, 0.16, 0.12, 0.2, mats.dark, TANK.x, crown + 0.3, 0.05, false);
  for (const z of [-3.4, 2.5]) {
    cyl(g, 0.13, 0.13, 0.42, mats.grey, TANK.x - 0.5, crown + 0.08, z, 8, false);
    cyl(g, 0.23, 0.23, 0.05, mats.dark, TANK.x - 0.5, crown + 0.3, z, 8, false);
    box(g, 0.2, 0.18, 0.3, mats.heat, TANK.x - 0.5, crown + 0.42, z, false);
  }
  cyl(g, 0.06, 0.06, 0.6, mats.grey, TANK.x + 0.55, crown + 0.2, -1.9, 6, false);
  cyl(g, 0.12, 0.08, 0.12, mats.yellow, TANK.x + 0.55, crown + 0.52, -1.9, 6, false);

  // The feed lines from the aft dome down through the deck to the engines, a valve on each.
  for (const dx of [-0.6, 0.6]) {
    const x = TANK.x + dx;
    const from = [x, TANK.y - 1.3, TANK.z0 - TANK.dome * Math.sqrt(1 - (dx * dx + 1.69) / (TANK.r * TANK.r)) + 0.05];
    const elbow = [x, DECK + 0.7, -6.85];
    pipe(g, from, elbow, 0.1, mats.grey, 8);
    pipe(g, elbow, [x, DECK, -6.85], 0.1, mats.grey, 8);
    box(g, 0.32, 0.22, 0.32, mats.heat, x, DECK + 0.45, -6.85, false);
    box(g, 0.34, 0.05, 0.34, mats.dark, x, DECK + 0.025, -6.85, false);
  }

  // Its lettering, on its outboard side and on the side the catwalk looks at, between the straps.
  const [aft, mid, fore] = TANK.saddles;
  for (const about of [Math.PI / 2 + 0.08, -Math.PI / 2 - 0.08]) {
    tankStrip(g, mats.stock, mid + 0.2, fore - 0.2, about, 0.9);
    tankStrip(g, mats.hazard, aft + 0.25, mid - 0.25, about, 0.7);
  }
}

///////////////
// Rails
///////////////

// Yellow rails round the aft working deck, the edges a person walks: along each side and across
// the stern between the pods, broken where the tow line runs out over the fairlead (frames 05, 19).
function rails(g, mats) {
  rail(g, [[-HULL.half + 0.05, DECK, DECKHOUSE.z0 - 0.1], [-HULL.half + 0.05, DECK, -8.85]], mats.yellow, { toe: mats.yellow });
  rail(g, [[HULL.half - 0.05, DECK, -8.85], [HULL.half - 0.05, DECK, 6.3]], mats.yellow, { toe: mats.yellow });
  rail(g, [[-2.05, DECK, HULL.stern + 0.15], [3.55, DECK, HULL.stern + 0.15]], mats.yellow, { toe: mats.yellow });
}

///////////////
// The top of the ship
///////////////

// The lamp mast on the cab roof with its yard, whips and the beacon on top; the two floods housed
// over the cab's front; the stacks raked aft on the deckhouse roof over their casing, sooted at
// their tops and on the roof and wall behind; the old dish and vent; two whips on the deckhouse
// (frames 03, 09, 11). Returns the beacon, which idle() flashes.
function top(g, mats) {
  const mastZ = CAB.z0 + 0.55;
  const foot = cabRoof(mastZ);
  pipe(g, [-3.5, foot, mastZ], [-3.5, 10.22, mastZ], 0.07, mats.grey, 6);
  box(g, 0.36, 0.08, 0.36, mats.dark, -3.5, foot + 0.04, mastZ, false);
  bar(g, [-4.3, 9.6, mastZ], [-2.7, 9.6, mastZ], 0.06, mats.grey);
  for (const x of [-4.25, -2.75]) {
    box(g, 0.025, 0.75, 0.025, mats.dark, x, 9.95, mastZ, false);
    box(g, 0.1, 0.1, 0.1, mats.dark, x, 9.52, mastZ + 0.02, false);
  }
  bar(g, [-3.5, 9.0, mastZ], [-3.5, cabRoof(mastZ + 0.8), mastZ + 0.8], 0.04, mats.grey);
  cyl(g, 0.13, 0.13, 0.08, mats.dark, -3.5, 10.26, mastZ, 8, false);
  const lamp = new THREE.MeshBasicMaterial({ color: PAL.amber, fog: false, toneMapped: false });
  cyl(g, 0.1, 0.1, 0.16, lamp, -3.5, 10.38, mastZ, 8, false);
  cyl(g, 0.12, 0.13, 0.04, mats.dark, -3.5, 10.48, mastZ, 8, false);
  const halo = glow(g, PAL.amber, 0.7, -3.5, 10.38, mastZ, 0.9);

  // The floods over the cab's front, each in its box under a hood, amber.
  for (const x of [-4.3, -2.7]) {
    const y = cabRoof(CAB.z1) + 0.17;
    box(g, 0.42, 0.28, 0.3, mats.dark, x, y, CAB.z1 + 0.1, false);
    box(g, 0.48, 0.03, 0.4, mats.dark, x, y + 0.155, CAB.z1 + 0.15, false);
    box(g, 0.34, 0.18, 0.02, mats.amber, x, y, CAB.z1 + 0.26, false);
    glow(g, PAL.amber, 1.1, x, y, CAB.z1 + 0.35, 0.55);
  }

  // The stacks and their casing.
  const roof = DECKHOUSE.roof;
  box(g, 2.1, 0.5, 1.1, mats.hull, -3.55, roof + 0.25, -2.25, false);
  box(g, 2.2, 0.05, 1.2, mats.dark, -3.55, roof + 0.52, -2.25, false);
  for (const x of [-4.1, -3.0]) {
    const a = [x, roof + 0.5, -2.15];
    const b = [x, 9.55, -2.75];
    const along = (k) => a.map((v, i) => v + (b[i] - v) * k);
    tube(g, a, b, 0.2, mats.heat, 10);
    pipe(g, along(0.93), along(1.03), 0.215, mats.soot, 10);
  }
  decal(g, 2.6, 0.5, mats.sootDecal, -3.55, roof + 0.006, DECKHOUSE.z0 + 0.22, 0, -Math.PI / 2);
  decal(g, 2.6, 0.9, mats.sootDecal, -3.5, HOUSE - 0.4, DECKHOUSE.z0 - 0.006, Math.PI);

  // The old dish and vent, and two whips.
  dish(g, { dark: mats.dark, plate: mats.grey }, -2.75, roof, 1.0, 0.45);
  vent(g, { dark: mats.dark, plate: mats.grey }, -3.6, roof, 4.6, 1.4, 1.2);
  for (const z of [-0.9, 0.3]) {
    box(g, 0.1, 0.12, 0.1, mats.dark, -4.75, roof + 0.06, z, false);
    box(g, 0.025, 1.6, 0.025, mats.dark, -4.75, roof + 0.9, z, false);
  }
  return { material: lamp, halo };
}

///////////////
// Lamps
///////////////

// The navigation lamps (NAV), each a lens in a dark housing with its halo, the port bow's and the
// stern's on posts; and the work floods housed on the deckhouse's aft wall over the winch.
function lamps(g, mats) {
  const nav = [];
  for (const [x, y, z, color, side] of NAV) {
    if (y - DECK > 0.3) box(g, 0.08, y - DECK - 0.08, 0.08, mats.dark, x, (DECK + y - 0.08) / 2, z, false);
    box(g, 0.2, 0.18, 0.2, mats.dark, x, y, z, false);
    box(g, 0.26, 0.03, 0.26, mats.dark, x, y + 0.105, z, false);
    const [ox, oz] = side === 'port' ? [1, 0] : side === 'starboard' ? [-1, 0] : [0, -1];
    box(g, ox ? 0.03 : 0.14, 0.12, oz ? 0.03 : 0.14, mats.lens(color), x + ox * 0.105, y, z + oz * 0.105, false);
    const halo = glow(g, color, 1.0, x + ox * 0.16, y, z + oz * 0.16, 0.85);
    nav.push({ at: [x, y, z], color, side, halo });
  }
  const floods = [];
  for (const x of [-4.35, -2.65]) {
    const y = 7.0;
    box(g, 0.44, 0.3, 0.3, mats.dark, x, y, DECKHOUSE.z0 - 0.15, false);
    box(g, 0.5, 0.03, 0.4, mats.dark, x, y + 0.165, DECKHOUSE.z0 - 0.2, false);
    box(g, 0.36, 0.2, 0.02, mats.cool, x, y, DECKHOUSE.z0 - 0.31, false);
    floods.push(glow(g, PAL.cool, 1.2, x, y, DECKHOUSE.z0 - 0.4, 0.6));
  }
  return { nav, floods };
}

///////////////
// Markings
///////////////

// The registration on the cab's outboard side and the name on the hull's black sides (07, 10, 20).
function markings(g, mats) {
  decal(g, 2.2, 0.42, mats.cabName, CAB.x0 - 0.012, 5.9, 9.4, -Math.PI / 2);
  for (const s of [-1, 1]) decal(g, NAME.half * 2, 1.7, mats.name, s * (HULL.half + 0.012), 3.4, NAME.z, (s * Math.PI) / 2);
}

///////////////
// The hull
///////////////

function triangles(object) {
  let count = 0;
  object.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
}

// The whole hull onto g. Each area is built apart and its triangles counted (`tally`), then all but
// the legs are merged by material into a few meshes; each leg stays a gear group of its own.
export function build(g, m) {
  const mats = hullMats(m);
  const tally = {};
  const body = new THREE.Group();
  g.add(body);
  const area = (name, fill) => {
    const group = new THREE.Group();
    body.add(group);
    const made = fill(group, mats);
    tally[name] = triangles(group);
    return made;
  };
  area('frame', frame);
  area('bow', bow);
  area('belly', belly);
  area('house', house);
  area('tank', tank);
  area('rails', rails);
  const beacon = area('top', top);
  const { nav, floods } = area('lamps', lamps);
  area('markings', markings);
  const legs = LEGS.map((spec) => landingLeg(g, spec, mats));
  tally.legs = legs.flat().reduce((sum, mesh) => sum + triangles(mesh), 0);

  const merged = gather(body, g);
  for (const mesh of [...merged, ...legs.flat()]) {
    if (mesh.material.isMeshStandardMaterial && !mesh.material.transparent) mesh.castShadow = mesh.receiveShadow = true;
  }
  return { beacon, nav, floods, tally, mats };
}

// Every frame: the beacon on the mast flashes twice every two seconds.
export function idle(t, parts) {
  const beacon = parts?.beacon;
  if (!beacon) return;
  const phase = t % 2.0;
  const on = phase < 0.12 || (phase > 0.3 && phase < 0.42);
  beacon.material.color.set(on ? PAL.amber : '#4A3410');
  beacon.halo.material.opacity = on ? 0.95 : 0;
}
