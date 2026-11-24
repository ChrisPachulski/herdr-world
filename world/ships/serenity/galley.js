// The foredeck hall, the captain's bunk and the galley, as the show has them (frames 22 to 27, 30
// and 31; herdr-ships/serenity/design.md).
//
// The hall runs down the neck from the five steps up out of the galley to the three steps up onto
// the bridge: dark teal walls leaning out as they rise, lined with louvres lit white from behind
// between dark posts, a peaked ceiling braced in a zigzag of pale struts, a string of small warm
// bulbs and a slung rope along the port wall, a lit grating strip down the deck, and the bridge's
// oval door at its forward end. Four crew hatches sit low in its walls, each a heavy door that
// slides aft into the wall: the captain's (starboard, aft) opens on the ladder down to his bunk;
// WASH & ZOE, KAYLEE and JAYNE open on their own dark wells.
//
// Down the captain's ladder is Mal's bunk, under the hall: amber frosted panes in wooden frames
// along its walls with cream boards over them, the bed in its alcove under the sloping hull, a
// small desk, a footlocker, his coat on its hook, and one lamp.
//
// The galley is the long cream room over the cargo bay: Kaylee's flowers and vines climbing the
// pillar by the fore door and running along the soffits, the long plank table down the middle
// with its strung ladder-back chairs and the candle drum on it, the kitchen run on the starboard
// wall (cream cabinets, the range, the sink, open shelves of tins), the wall of grey food lockers
// on the port wall, cabinets either side of the fore door, and at the aft end the sitting corner,
// a padded bench round a low table under a row of lamp strips. Oval doors at both ends: forward,
// five steps up to the hall; aft, starboard, onto the stair down to the aft hall.
//
// Everything is in the room's coordinates (plan.js): the bay's floor at y = 0, the nose toward +z,
// port toward +x.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, LAYOUT, LADDER, HALL, BUNK, GALLEY } from './plan.js';
import { COLOURS, LAMPS, bin, quad, block, cube, rod, pipe, plate, mesh, hitBox, lamp, hazardEdge, hatchFace, vines, painted, wallPlate, grime, fill, gate, surfaces, blink, hash, unit, oval, louvreWall } from './kit.js';

export const AREAS = ALL.galley;
export const DOORWAYS = WAYS.galley;

const PI = Math.PI;
const TAU = PI * 2;
const ease = (p) => p * p * (3 - 2 * p);

///////////////
// Measures
///////////////

// The foredeck hall (LAYOUT.hall): its walls lean out from FOOT at the deck, LEAN for every metre
// they rise, to TOP; the ceiling rises from there to the shoulder line and the ridge.
const HL = LAYOUT.hall;
const FOOT = 1.22;                                // the walls' foot, either side of the middle
const LEAN = 0.17;                                // how far they lean out for every metre up
const KICK = HALL + 0.25;                         // the top of the plain kick under the louvres
const TOP = 9.85;                                 // the top of the louvred walls
const SHOULDER = [0.72, 10.3];                    // where the ceiling's slopes meet the flat over the middle
const RIDGE = HL.ceiling;                         // the ceiling's peak
const AFT = HL.aft;                               // the hall's aft bulkhead, over the galley's steps
const BOW = HL.steps[3];                          // its forward bulkhead, the bridge's oval door in it
const PASS = { half: 0.8, top: 9.9 };             // the way up from the galley: its walls and its ceiling
const HATCH = { wide: 0.9, high: 1.0 };           // a crew hatch's opening
const SLIDE = 0.95;                               // how far a hatch's door slides aft to open
const OVER = HALL + HATCH.high;                   // the hatches' heads, and the louvres over them
const CAPTAIN = LAYOUT.hatches.captain.at;
const sideX = (y) => FOOT + (y - HALL) * LEAN;    // the wall's distance from the middle at height y
const HATCHES = [
  { key: 'captain', han: '船长' },
  { key: 'washZoe', han: '' },
  { key: 'kaylee', han: '' },
  { key: 'jayne', han: '' },
].map((entry, cell) => ({ ...entry, ...LAYOUT.hatches[entry.key], cell }));

// The wall's bays along the hall, the same both sides: louvres; a hatch with louvres over it; the
// plain pocket aft of a hatch that its door slides into, louvres over that too.
const BAYS = [[AFT, 1.55, 'pocket'], [1.55, 2.45, 'hatch'], [2.45, 3.5, 'louvre'], [3.5, 4.55, 'louvre'], [4.55, 5.55, 'pocket'], [5.55, 6.45, 'hatch'], [6.45, 7.5, 'louvre'], [7.5, 8.55, 'louvre'], [8.55, 9.55, 'louvre'], [9.55, BOW, 'louvre']];

// The three steps up to the bridge and the five up from the galley, where the plan's floor rises:
// [z of the riser, height of the tread beyond it].
const BRIDGE_STEPS = [[10.15, HALL + 0.15], [10.3, HALL + 0.3], [10.45, HALL + 0.45]];
const G = { ...LAYOUT.galley, wall: 3.6, soffit: GALLEY + 1.9, inner: 2.7 };  // the galley's walls straight up to `soffit`, then in to `inner` at the ceiling
const UP_STEPS = [1, 2, 3, 4, 5].map((k) => [G.steps[0] + ((G.steps[1] - G.steps[0]) * k) / 6, GALLEY + 0.2 * k]);

// The captain's bunk, under the hall (LAYOUT.bunk).
const BK = LAYOUT.bunk;
const BX = { out: -2.6, in: BK.x[1] };            // its outboard and inboard walls
const BZ = { aft: BK.z[0], fore: BK.z[1] };       // its aft and forward walls
const LID = HALL - 0.15;                          // its ceiling: the underside of the hall's deck
const EAVE = BUNK + 1.25;                         // where the outboard wall meets the ceiling sloping down to it
const SHAFT = { x: [-1.25, -1.95], z: [1.55, 2.45], top: OVER };  // the well up to the captain's hatch
const RUNG = { x: -1.42, z: [1.62, 1.98] };      // the ladder up the well, its two rails
const BED = { at: BK.bed.at, half: BK.bed.half, top: BUNK + 0.5 };
const slopeY = (x) => LID - ((-1.25 - x) * (LID - EAVE)) / (-1.25 - BX.out);  // the ceiling's height outboard of the deck's edge

// The galley (LAYOUT.galley, table, kitchen, lockers, pillar, corner).
const T = LAYOUT.table;
const TABLE_TOP = GALLEY + 0.76;
const K = LAYOUT.kitchen;
const COUNTER = GALLEY + 0.9;
const LK = LAYOUT.lockers;
const AFT_DOOR = [(LAYOUT.galleyStair.x[0] + LAYOUT.galleyStair.x[1]) / 2, GALLEY, G.aft];
const RANGE = [-3.4, -4.3];                       // the range's span along the kitchen run
const SINK = [-5.4, -6.0];

///////////////
// Small makers
///////////////

// Any geometry of three.js, placed, turned and scaled, put into a heap of triangles.
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at, turn = [0, 0, 0], scale = [1, 1, 1]) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(...turn)), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A flat wall across the room at z, facing `facing` (1 forward, -1 aft), filling the outline
// [[x, y], ...], with holes cut out of it.
function bulkhead(into, points, z, facing, holes = []) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const geometry = new THREE.ShapeGeometry(shape);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const tri = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k), z]);
    const n = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
    const order = n * facing >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(0, 0, facing);
      into.uv.push(tri[k][0], tri[k][1]);
    }
  }
  geometry.dispose();
}

// The outline of an oval door's opening, as kit.js oval draws its rim: [x, y] round from its foot,
// centred on x, its foot at y.
function ovalHole(x, y, wide, high, steps = 28, round = 3.2) {
  const points = [];
  for (let k = 0; k < steps; k += 1) {
    const a = -PI / 2 + (TAU * k) / steps;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    points.push([x + (wide / 2) * Math.sign(c) * Math.abs(c) ** (2 / round), y + high / 2 + (high / 2) * Math.sign(s) * Math.abs(s) ** (2 / round)]);
  }
  return points;
}

// A flat rectangle square to the room about [x, y, z], facing along one axis ('+x', '-z', ...),
// `u` by `v` metres, its texture from `uv` ([u0, v0, u1, v1]); u runs to the viewer's right.
function panel(into, axis, x, y, z, u, v, uv = [0, 0, 1, 1]) {
  const [sign, dim] = [axis[0] === '-' ? -1 : 1, axis[1]];
  const facing = [dim === 'x' ? sign : 0, dim === 'y' ? sign : 0, dim === 'z' ? sign : 0];
  const [hu, hv] = [u / 2, v / 2];
  let corners;
  if (dim === 'x') corners = [[x, y - hv, z + sign * hu], [x, y - hv, z - sign * hu], [x, y + hv, z - sign * hu], [x, y + hv, z + sign * hu]];
  else if (dim === 'z') corners = [[x - sign * hu, y - hv, z], [x + sign * hu, y - hv, z], [x + sign * hu, y + hv, z], [x - sign * hu, y + hv, z]];
  else corners = [[x - hu, y, z + sign * hv], [x + hu, y, z + sign * hv], [x + hu, y, z - sign * hv], [x - hu, y, z - sign * hv]];
  const [u0, v0, u1, v1] = uv;
  quad(into, corners, facing, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// What was built upright at the wall's foot (x = side * FOOT), leant out with the hall's wall: each
// point moved out by LEAN for every metre over the deck, its normal turned with it.
function lean(into, from, side) {
  for (let i = 0; i < from.position.length; i += 3) {
    const [x, y, z] = from.position.slice(i, i + 3);
    into.position.push(x + side * (y - HALL) * LEAN, y, z);
    const [nx, ny, nz] = from.normal.slice(i, i + 3);
    into.normal.push(...unit([nx, ny - side * LEAN * nx, nz]));
  }
  into.uv.push(...from.uv);
}

// A rod sagging between two points by `sag`, in `n` pieces: a cable, a rope, a string of lights.
function swag(a, b, sag, n = 8) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = i / n;
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - sag * 4 * f * (1 - f), a[2] + (b[2] - a[2]) * f];
  });
}

// One louvre panel of the hall's wall from a to b at heights low to high, as kit.js louvreWall
// lays them but closer set (frame 27): dark slats PITCH apart, tilted down toward the room, each
// hiding all but a thin slit of the white light behind; a post at its aft edge (and at its
// forward edge when `last`). Into bins.light, bins.slat and bins.frame.
const PITCH = 0.095;                              // from one slat to the next, up the panel
const SLAT = 0.74;                                // how much of each pitch a slat hides
function louvrePanel(bins, a, b, low, high, toward, last = false) {
  const at = (k, y, off = 0) => [a[0] + (b[0] - a[0]) * k + toward[0] * off, y, a[2] + (b[2] - a[2]) * k + toward[2] * off];
  quad(bins.light, [at(0.06, low + 0.06, -0.04), at(0.94, low + 0.06, -0.04), at(0.94, high - 0.06, -0.04), at(0.06, high - 0.06, -0.04)], toward);
  const count = Math.max(3, Math.round((high - low - 0.16) / PITCH));
  const step = (high - low - 0.16) / count;
  for (let j = 0; j < count; j += 1) {
    const y = low + 0.08 + step * (j + 0.5);
    quad(bins.slat, [at(0.06, y + step * SLAT * 0.55, 0), at(0.94, y + step * SLAT * 0.55, 0), at(0.94, y - step * SLAT * 0.45, 0.035), at(0.06, y - step * SLAT * 0.45, 0.035)], unit([toward[0], 0.5, toward[2]]));
  }
  rod(bins.frame, at(0, low, 0.02), at(0, high, 0.02), 0.03, 4);
  if (last) rod(bins.frame, at(1, low, 0.02), at(1, high, 0.02), 0.03, 4);
}

///////////////
// Painters
///////////////

// The crew's hatches, side by side on one canvas: the captain's, then WASH & ZOE, KAYLEE, JAYNE,
// each a heavy door in its rust-red frame with its wheel and its name.
function hatchAtlas(pen, w, h) {
  const cell = w / HATCHES.length;
  HATCHES.forEach((hatch, i) => {
    pen.save();
    pen.translate(i * cell, 0);
    hatchFace(pen, cell, h, hatch.name, hatch.han);
    pen.restore();
  });
}

// One door of the galley's cabinets, half a metre wide: cream, a grey panel let into it, a round
// knob, the seam to the next.
function cabinetDoor(pen, w, h) {
  pen.fillStyle = '#E3D6B4';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9C9A8E';
  pen.fillRect(w * 0.14, h * 0.4, w * 0.72, h * 0.42);
  pen.strokeStyle = 'rgba(60, 52, 40, 0.55)';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.14, h * 0.4, w * 0.72, h * 0.42);
  pen.strokeStyle = 'rgba(70, 60, 44, 0.7)';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  pen.fillStyle = '#6B6658';
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.22, w * 0.05, 0, TAU);
  pen.fill();
  grime(pen, w, h, 0.7, 4, 23);
}

// Two of the food lockers stacked, half a metre wide each (frame 25): pale grey boxes in a steel
// frame, each with its round latch, a red tab under it and a small blue label.
function lockerPair(pen, w, h) {
  pen.fillStyle = '#8E918E';
  pen.fillRect(0, 0, w, h);
  for (const y0 of [0, h / 2]) {
    const [x, y, bw, bh] = [w * 0.05, y0 + h * 0.03, w * 0.9, h * 0.42];
    pen.fillStyle = '#B2B8B8';
    pen.fillRect(x, y, bw, bh);
    pen.strokeStyle = 'rgba(66, 72, 72, 0.85)';
    pen.lineWidth = 2;
    pen.strokeRect(x, y, bw, bh);
    // The steel's lit edge along the box's top and its near side.
    pen.strokeStyle = '#E2E6E4';
    pen.beginPath();
    pen.moveTo(x + 2, y + bh - 2);
    pen.lineTo(x + 2, y + 2);
    pen.lineTo(x + bw - 2, y + 2);
    pen.stroke();
    pen.fillStyle = '#9CA2A2';
    pen.beginPath();
    pen.arc(x + bw * 0.72, y + bh * 0.42, bw * 0.13, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#7C807C';
    pen.lineWidth = 3;
    pen.stroke();
    pen.fillStyle = '#6E726E';
    pen.fillRect(x + bw * 0.64, y + bh * 0.38, bw * 0.16, bh * 0.08);
    pen.fillRect(x + bw * 0.16, y + bh * 0.48, bw * 0.24, bh * 0.05);
    pen.fillStyle = '#5A86B4';
    pen.fillRect(x + bw * 0.1, y + bh * 0.12, bw * 0.2, bh * 0.07);
    pen.fillStyle = '#B23A2A';
    pen.fillRect(x + bw * 0.36, y + bh + h * 0.01, bw * 0.08, h * 0.03);
  }
  grime(pen, w, h, 0.4, 5, 41);
}

// Small square tiles, cream and white, grey grout: the splashback behind the counters.
function splashTiles(pen, w, h) {
  pen.fillStyle = '#8E8A80';
  pen.fillRect(0, 0, w, h);
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      pen.fillStyle = (i + j * 3) % 5 ? '#E8E2D2' : '#D8D2BE';
      pen.fillRect((i * w) / n + 1.5, (j * h) / n + 1.5, w / n - 3, h / n - 3);
    }
  }
}

// Kaylee's vines and flowers on the cream pillar (frame 26): thin dark stems climbing, leaves, red
// flowers, the paint worn and the cream mottled.
function pillarPaint(pen, w, h) {
  vines(pen, w, h, 3, COLOURS.cream);
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = `rgba(150, 128, 96, ${0.05 + 0.12 * hash(i + 300)})`;
    pen.beginPath();
    pen.arc(w * hash(i + 11), h * hash(i + 47), 2 + 6 * hash(i + 5), 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < 14; i += 1) {
    const [x, y] = [w * hash(i + 70), h * (0.05 + 0.9 * hash(i + 91))];
    const r = 3 + 2 * hash(i + 13);
    pen.fillStyle = i % 3 ? '#B8262A' : '#D0443A';
    for (let k = 0; k < 3; k += 1) {
      pen.beginPath();
      pen.ellipse(x + Math.cos(k * 2.1) * r, y + Math.sin(k * 2.1) * r, r, r * 0.7, k, 0, TAU);
      pen.fill();
    }
    pen.strokeStyle = '#2F4A2A';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.moveTo(x, y + r);
    pen.quadraticCurveTo(x + 6, y + r * 4, x - 3, y + r * 7);
    pen.stroke();
  }
}

// The soffits' band: plain cream, a seam along its foot.
function frieze(pen, w, h) {
  pen.fillStyle = COLOURS.cream;
  pen.fillRect(0, 0, w, h);
  // Plain cream with a faint seam: the flowers are only on the pillar by the aft door (frame 26).
  pen.fillStyle = 'rgba(60, 50, 36, 0.12)';
  pen.fillRect(0, h * 0.9, w, h * 0.04);
}

// One metre of the galley's beams: cream steel pierced with rows of round holes (frame 23).
function pierced(pen, w, h) {
  wallPlate(pen, w, h, '#DCCDA6');
  pen.fillStyle = 'rgba(40, 32, 22, 0.7)';
  for (let i = 0; i < 10; i += 1) {
    for (const row of [0.3, 0.7]) {
      pen.beginPath();
      pen.arc(((i + 0.5) * w) / 10, row * h, w * 0.022, 0, TAU);
      pen.fill();
    }
  }
}

// One metre of the galley's deck: blue-grey boards with their seams, scuffed.
function galleyDeck(pen, w, h) {
  pen.fillStyle = '#7A878C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)';
    pen.fillRect((i * w) / 4, 0, w / 4, h);
    pen.fillStyle = 'rgba(40, 46, 50, 0.45)';
    pen.fillRect((i * w) / 4, 0, 2, h);
  }
  pen.fillRect(0, (h * (0.3 + 0.4 * hash(5))) | 0, w / 2, 2);
  for (let i = 0; i < 60; i += 1) {
    pen.fillStyle = 'rgba(30, 34, 36, 0.12)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 91), 2 + 12 * hash(i + 17), 1.5);
  }
}

// One metre of the rug under the table: woven jute, a darker border band.
function jute(pen, w, h) {
  pen.fillStyle = '#B49A6C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 4) {
    pen.fillStyle = (i / 4) % 2 ? 'rgba(80, 60, 30, 0.18)' : 'rgba(255, 240, 200, 0.12)';
    pen.fillRect(i, 0, 2, h);
    pen.fillRect(0, i, w, 2);
  }
}

// One metre of the cord the chairs are strung with: pale cord crossing in a weave.
function cord(pen, w, h) {
  pen.fillStyle = '#6E5A40';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 24; i += 1) {
    pen.fillStyle = i % 2 ? '#CDB98E' : '#BFA97C';
    pen.fillRect(0, (i * h) / 24, w, h / 24 - 2);
  }
  pen.fillStyle = 'rgba(70, 54, 34, 0.5)';
  for (let i = 0; i < 12; i += 1) pen.fillRect((i * w) / 12, 0, 3, h);
}

// One metre of the bunk's boards over its panes (frame 31): cream, thin red-brown seams.
function boards(pen, w, h) {
  pen.fillStyle = '#D2BC92';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120, 52, 30, 0.55)';
  for (let k = 0; k < 4; k += 1) pen.fillRect(0, (k * h) / 4, w, 2);
  pen.fillRect(0, 0, 2, h);
  grime(pen, w, h, 0.3, 8, 77);
}

// One metre of the bunk's frosted amber: ribbed glass lit from behind, brighter in the middle.
function frosted(pen, w, h) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  glow.addColorStop(0, '#C8843A');
  glow.addColorStop(0.5, '#E6A64E');
  glow.addColorStop(1, '#C07A34');
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 3) {
    pen.fillStyle = (x / 3) % 2 ? 'rgba(255, 228, 160, 0.25)' : 'rgba(110, 60, 20, 0.22)';
    pen.fillRect(x, 0, 1.5, h);
  }
}

// The materials of these rooms besides the shared ones, made once.
let own = null;
function materials() {
  if (own) return own;
  const s = surfaces();
  const frost = basic('#FFFFFF');
  frost.map = canvasTex(128, 128, frosted);
  frost.map.wrapS = frost.map.wrapT = THREE.RepeatWrapping;
  frost.userData.metrePlate = true;
  own = {
    ...s,
    teal: painted((pen, w, h) => wallPlate(pen, w, h, '#3D504C'), [128, 128], { rough: 0.7, metal: 0.25, bump: 0.005, metre: true }),
    hatch: painted(hatchAtlas, [960, 272], { rough: 0.6, metal: 0.25 }),
    cabinet: painted(cabinetDoor, [96, 160], { rough: 0.7, metal: 0.05 }),
    locker: painted(lockerPair, [96, 192], { rough: 0.45, metal: 0.35 }),
    splash: painted(splashTiles, [128, 128], { rough: 0.35, metal: 0.05, metre: true }),
    pillar: painted(pillarPaint, [160, 384], { rough: 0.8, metal: 0 }),
    frieze: painted(frieze, [512, 96], { rough: 0.85, metal: 0 }),
    beam: painted(pierced, [128, 128], { rough: 0.7, metal: 0.2, metre: true }),
    deckBoards: painted(galleyDeck, [128, 128], { rough: 0.7, metal: 0.1, metre: true }),
    rug: painted(jute, [128, 128], { rough: 0.95, metal: 0, metre: true }),
    cord: painted(cord, [128, 128], { rough: 0.9, metal: 0, metre: true }),
    boards: painted(boards, [128, 128], { rough: 0.8, metal: 0, metre: true }),
    frost,
    oak: std('#4A2F1C', { rough: 0.75 }),
    shadeGreen: std('#3E5148', { rough: 0.45, metal: 0.35, flat: false, side: THREE.DoubleSide }),
    drum: std('#9C7A4C', { rough: 0.45, metal: 0.5, flat: false, side: THREE.DoubleSide }),
    tell: new THREE.MeshBasicMaterial({ color: '#FFB23A', toneMapped: false }),
  };
  return own;
}

///////////////
// The foredeck hall
///////////////

// One side of the hall's wall, bay by bay, built upright at its foot and leant out: louvres lit
// from behind between posts, a plain kick under them, a hatch's opening or its plain pocket under
// those over the hatches, and a rail along the top.
function hallWall(bins, side) {
  const up = { light: bin(), slat: bin(), frame: bin(), teal: bin(), rib: bin() };
  const x = side * FOOT;
  const toward = [-side, 0, 0];
  const face = side > 0 ? '-x' : '+x';
  for (const [z0, z1, kind] of BAYS) {
    const low = kind === 'louvre' ? KICK : OVER + 0.05;
    louvrePanel(up, [x, 0, z0], [x, 0, z1], low, TOP, toward, z1 === BOW);
    if (kind !== 'hatch') panel(up.teal, face, x, (HALL + low) / 2, (z0 + z1) / 2, z1 - z0, low - HALL);
    else cube(up.rib, 0.06, 0.06, z1 - z0, x - side * 0.02, OVER + 0.02, (z0 + z1) / 2);
  }
  cube(up.rib, 0.1, 0.06, BOW - AFT, x - side * 0.03, TOP + 0.03, (AFT + BOW) / 2, ['+v']);
  cube(up.rib, 0.05, 0.08, BOW - AFT, x - side * 0.02, KICK, (AFT + BOW) / 2);
  for (const [name, heap] of Object.entries(up)) lean(bins[name], heap, side);
}

// The hall's section from the top of the wall on one side up over the ridge: [x, y] points.
const roof = (side) => [[side * sideX(TOP), TOP], [side * SHOULDER[0], SHOULDER[1]], [0, RIDGE]];

// The ceiling: its two slopes and the flat over the middle, bay by bay; the zigzag of pale struts
// along each slope (frame 27), the rods along its lines, and a dark rib across it at every post.
function hallCeiling(bins) {
  const middle = [0, 9.2];
  for (const side of [-1, 1]) {
    const r = roof(side);
    for (const [z0, z1] of BAYS) {
      for (let k = 0; k < r.length - 1; k += 1) {
        const [a, b] = [r[k], r[k + 1]];
        quad(bins.teal, [[...a, z0], [...a, z1], [...b, z1], [...b, z0]], unit([middle[0] - (a[0] + b[0]) / 2, middle[1] - (a[1] + b[1]) / 2, 0]));
      }
      // The zigzag: up from the wall's top at the bay's ends to the shoulder at its middle.
      const inset = (p, d = 0.04) => [p[0] * (1 - d / Math.abs(p[0] || 1)), p[1] - d];
      const [lo, hi] = [inset(r[0], 0.05), inset(r[1], 0.05)];
      const zm = (z0 + z1) / 2;
      rod(bins.strut, [...lo, z0], [...hi, zm], 0.022, 4);
      rod(bins.strut, [...hi, zm], [...lo, z1], 0.022, 4);
      rod(bins.strut, [...hi, zm], [side * 0.05, RIDGE - 0.05, zm], 0.018, 4);
    }
    for (const p of r.slice(0, 2)) rod(bins.strut, [p[0] * 0.97, p[1] - 0.04, AFT], [p[0] * 0.97, p[1] - 0.04, BOW], 0.025, 4);
  }
  rod(bins.strut, [0, RIDGE - 0.05, AFT], [0, RIDGE - 0.05, BOW], 0.03, 4);
  for (const [z] of BAYS) {
    const section = [...roof(-1), ...roof(1).reverse().slice(1)].map(([x, y]) => [x * 0.98, y - 0.05]);
    for (let k = 0; k < section.length - 1; k += 1) rod(bins.rib, [...section[k], z], [...section[k + 1], z], 0.035, 4);
  }
}

// The deck: steel plate either side of a lit grating strip down the middle (frame 27), the steps up
// to the bridge with hazard nosings, and conduits along the foot of each wall.
function hallDeck(bins) {
  const end = BRIDGE_STEPS[0][0];
  plate(bins.deck, [[-FOOT, AFT], [-0.2, AFT], [-0.2, end], [-FOOT, end]], HALL, 1);
  plate(bins.deck, [[0.2, AFT], [FOOT, AFT], [FOOT, end], [0.2, end]], HALL, 1);
  plate(bins.grate, [[-0.2, AFT], [0.2, AFT], [0.2, end], [-0.2, end]], HALL, 1);
  plate(bins.light, [[-0.17, AFT], [0.17, AFT], [0.17, end], [-0.17, end]], HALL - 0.05, 1);
  for (const x of [-0.2, 0.2]) cube(bins.rib, 0.04, 0.06, end - AFT, x, HALL - 0.02, (AFT + end) / 2, ['-v']);
  BRIDGE_STEPS.forEach(([z, y]) => {
    const w = 2 * sideX(y) - 0.04;
    cube(bins.step, w, y - HALL, BOW - z, 0, (HALL + y) / 2, (z + BOW) / 2, ['-v', '+w']);
    hazardEdge(bins.hazard, [-w / 2 + 0.05, z + 0.05], [w / 2 - 0.05, z + 0.05], y + 0.003, 0.08);
  });
  for (const side of [-1, 1]) rod(bins.pipe, [side * (FOOT - 0.06), HALL + 0.07, AFT + 0.05], [side * (FOOT - 0.06), HALL + 0.07, end - 0.05], 0.035, 5);
}

// The hall's two bulkheads. Aft, over the galley's steps: the opening down to them, framed.
// Forward, at the top of the bridge steps: the bridge's oval door in its thick rim, the wall set
// back inside the rim's depth.
function hallEnds(bins) {
  const over = [[sideX(TOP), TOP], [SHOULDER[0], SHOULDER[1]], [0, RIDGE], [-SHOULDER[0], SHOULDER[1]], [-sideX(TOP), TOP]];
  const aft = [[-FOOT, HALL], [-PASS.half, HALL], [-PASS.half, PASS.top], [PASS.half, PASS.top], [PASS.half, HALL], [FOOT, HALL], ...over];
  bulkhead(bins.teal, aft, AFT, 1);
  cube(bins.rib, 2 * PASS.half + 0.12, 0.1, 0.08, 0, PASS.top + 0.05, AFT + 0.04);
  for (const x of [-PASS.half - 0.03, PASS.half + 0.03]) cube(bins.rib, 0.08, PASS.top - HALL, 0.08, x, (HALL + PASS.top) / 2, AFT + 0.04);
  bulkhead(bins.teal, [[-FOOT, HALL], [FOOT, HALL], ...over], BOW - 0.08, -1, [ovalHole(0, HALL + 0.46, 1.6, 2.1)]);
  oval(bins.rim, [0, HALL + 0.45, BOW], PI, { wide: 1.6, high: 2.1, rim: 0.16, deep: 0.3 });
}

// The crew's hatches: a rust-red frame round each, its hazard sill, and behind each but the
// captain's the dark well its ladder goes down. The doors are built apart, as they slide.
function hatches(bins) {
  for (const hatch of HATCHES) {
    const [x, , z] = hatch.at;
    const side = Math.sign(x);
    const up = { rust: bin(), hazard: bin(), edge: bin(), rib: bin() };
    const fx = side * FOOT;
    const [z0, z1] = [z - HATCH.wide / 2, z + HATCH.wide / 2];
    for (const zz of [z0 - 0.04, z1 + 0.04]) cube(up.rust, 0.08, HATCH.high + 0.08, 0.08, fx - side * 0.02, HALL + (HATCH.high + 0.08) / 2, zz);
    cube(up.rust, 0.08, 0.08, HATCH.wide + 0.16, fx - side * 0.02, OVER + 0.04, z);
    hazardEdge(up.hazard, [fx - side * 0.04, z0], [fx - side * 0.04, z1], HALL + 0.004, 0.08);
    lean(bins.rust, up.rust, side);
    lean(bins.hazard, up.hazard, side);
    if (hatch.key !== 'captain') {
      const [w0, w1] = [side * (sideX(HALL + 0.5) + 0.06), side * (sideX(HALL + 0.5) + 0.75)];
      const [mx, wide] = [(w0 + w1) / 2, Math.abs(w1 - w0)];
      const [y0, y1] = [HALL - 1.2, OVER];
      panel(bins.edge, '-z', mx, (y0 + y1) / 2, z1, wide, y1 - y0);
      panel(bins.edge, '+z', mx, (y0 + y1) / 2, z0, wide, y1 - y0);
      panel(bins.edge, side > 0 ? '-x' : '+x', w1, (y0 + y1) / 2, z, z1 - z0, y1 - y0);
      panel(bins.edge, '-y', mx, y1, z, wide, z1 - z0);
      panel(bins.edge, '+y', mx, y0, z, wide, z1 - z0);
      const lx = side * (sideX(HALL + 0.5) + 0.5);
      for (const dz of [-0.2, 0.2]) rod(bins.rib, [lx, y0, z + dz], [lx, OVER - 0.12, z + dz], 0.022, 5);
      for (let y = y0 + 0.2; y < OVER - 0.2; y += 0.3) rod(bins.rib, [lx, y, z - 0.2], [lx, y, z + 0.2], 0.016, 4);
    }
  }
}

// A crew hatch's door at z in the wall on `side`, just outboard of the wall: its face from the
// canvas of hatches (cell), facing into the hall, leaning with the wall.
function door(into, side, z, cell) {
  const n = HATCHES.length;
  const [z0, z1] = [z - HATCH.wide / 2 - 0.03, z + HATCH.wide / 2 + 0.03];
  const [y0, y1] = [HALL, OVER + 0.02];
  const [x0, x1] = [side * (sideX(y0) + 0.03), side * (sideX(y1) + 0.03)];
  const [u0, u1] = [cell / n, (cell + 1) / n];
  const corners = side > 0 ? [[x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0]] : [[x0, y0, z1], [x0, y0, z0], [x1, y1, z0], [x1, y1, z1]];
  quad(into, corners, unit([-side, LEAN, 0]), [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
}

// A hatch's door in a group of its own that slides aft along its track into the wall, its pull and
// the track: all of it the part worked, named serenity-hatch-<key>.
function slidingHatch(zone, m, hatch) {
  const part = new THREE.Group();
  part.name = `serenity-hatch-${hatch.key.toLowerCase()}`;
  zone.add(part);
  const leaf = new THREE.Group();
  part.add(leaf);
  const [x, , z] = hatch.at;
  const side = Math.sign(x);
  const face = bin();
  door(face, side, z, hatch.cell);
  mesh(leaf, face, m.hatch, `${part.name}-door`);
  const pull = bin();
  const px = side * (sideX(HALL + 0.55) + 0.0);
  cube(pull, 0.04, 0.05, 0.22, px, HALL + 0.55, z + HATCH.wide / 2 - 0.22);
  cube(pull, 0.05, HATCH.high - 0.1, 0.04, side * (sideX(HALL + 0.5) - 0.01), HALL + 0.5, z + HATCH.wide / 2 + 0.01);
  mesh(leaf, pull, m.rust, `${part.name}-pull`);
  const track = bin();
  cube(track, 0.04, 0.04, HATCH.wide + SLIDE + 0.1, side * (sideX(OVER) - 0.02), OVER + 0.1, z - SLIDE / 2);
  mesh(part, track, m.stringer, `${part.name}-track`);
  hitBox(part, '', 0.12, HATCH.high, HATCH.wide, side * (sideX(HALL + 0.5) - 0.02), HALL + HATCH.high / 2, z);
  return { leaf, open: 0 };
}

// The captain's hatch: as any other, a lever on its forward jamb, and a lamp over it, green while
// it is open.
function captainHatch(zone, m) {
  const hatch = HATCHES.find((entry) => entry.key === 'captain');
  const made = slidingHatch(zone, m, hatch);
  const part = zone.getObjectByName('serenity-hatch-captain');
  const [, , z] = CAPTAIN;
  const lever = bin();
  const x = -(sideX(HALL + 0.62) - 0.04);
  rod(lever, [x, HALL + 0.62, z + HATCH.wide / 2 + 0.12], [x + 0.14, HALL + 0.86, z + HATCH.wide / 2 + 0.12], 0.016, 5);
  cube(lever, 0.06, 0.12, 0.06, x, HALL + 0.6, z + HATCH.wide / 2 + 0.12);
  mesh(part, lever, m.stringer, 'serenity-hatch-captain-lever');
  const tell = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.08), m.tell);
  tell.position.set(-(sideX(OVER + 0.12) - 0.04), OVER + 0.12, z + HATCH.wide / 2 + 0.1);
  zone.add(tell);
  return { leaf: made.leaf, tell };
}

// The string of small warm bulbs along the top of the port wall, sagging between hooks, and two
// lengths of rope slung from the ceiling over it (frame 27).
function garland(bins) {
  const x = sideX(TOP - 0.1) - 0.08;
  for (let z = AFT + 0.2; z < BOW - 0.6; z += 1.05) {
    const run = swag([x, TOP - 0.08, z], [x, TOP - 0.08, z + 1.05], 0.14, 6);
    pipe(bins.cable, run, 0.006, 3);
    for (let i = 1; i < run.length - 1; i += 1) cube(bins.bulb, 0.028, 0.04, 0.028, run[i][0], run[i][1] - 0.03, run[i][2]);
  }
  for (const [z0, z1] of [[0.8, 3.3], [3.6, 5.4]]) pipe(bins.rope, swag([1.05, RIDGE - 0.12, z0], [1.1, RIDGE - 0.15, z1], 0.55, 10), 0.022, 5);
}

///////////////
// The captain's bunk
///////////////

// The bunk's shell: deck; ceiling, flat under the hall's deck and sloping down outboard to the eave,
// the well up to the hatch through it; the outboard wall under the eave; the inboard, aft and
// forward walls; and the well's walls up to the hatch.
function bunkShell(bins) {
  plate(bins.deck, [[BX.out, BZ.aft], [BX.in, BZ.aft], [BX.in, BZ.fore], [BX.out, BZ.fore]], BUNK, 1);
  plate(bins.boards, [[SHAFT.x[0], BZ.aft], [BX.in, BZ.aft], [BX.in, BZ.fore], [SHAFT.x[0], BZ.fore]], LID, -1);
  // The slope, either side of the well and outboard of it.
  const slope = (x0, x1, z0, z1) => quad(bins.boards, [[x0, slopeY(x0), z0], [x1, slopeY(x1), z0], [x1, slopeY(x1), z1], [x0, slopeY(x0), z1]], unit([0.6, -1, 0]));
  slope(SHAFT.x[0], BX.out, BZ.aft, SHAFT.z[0]);
  slope(SHAFT.x[0], BX.out, SHAFT.z[1], BZ.fore);
  slope(SHAFT.x[1], BX.out, SHAFT.z[0], SHAFT.z[1]);
  panel(bins.boards, '+x', BX.out, (BUNK + EAVE) / 2, (BZ.aft + BZ.fore) / 2, BZ.fore - BZ.aft, EAVE - BUNK);
  // The aft and forward walls up to the slope, and the inboard wall.
  for (const [z, facing] of [[BZ.aft, 1], [BZ.fore, -1]]) {
    bulkhead(bins.boards, [[BX.out, BUNK], [BX.in, BUNK], [BX.in, LID], [SHAFT.x[0], LID], [BX.out, EAVE]], z, facing);
  }
  panel(bins.boards, '-x', BX.in, (BUNK + LID) / 2, (BZ.aft + BZ.fore) / 2, BZ.fore - BZ.aft, LID - BUNK);
  // The well: its two ends and outboard side from the slope up to the hatch's head, its top, and
  // the edge of the hall's deck it rises past.
  const [sx0, sx1] = SHAFT.x;
  for (const [z, axis] of [[SHAFT.z[0], '+z'], [SHAFT.z[1], '-z']]) {
    const facing = axis === '+z' ? 1 : -1;
    bulkhead(bins.teal, [[sx0, LID], [sx0, SHAFT.top], [sx1, SHAFT.top], [sx1, slopeY(sx1)]], z, facing);
  }
  panel(bins.teal, '+x', sx1, (slopeY(sx1) + SHAFT.top) / 2, (SHAFT.z[0] + SHAFT.z[1]) / 2, SHAFT.z[1] - SHAFT.z[0], SHAFT.top - slopeY(sx1));
  panel(bins.teal, '-y', (sx0 + sx1) / 2, SHAFT.top, (SHAFT.z[0] + SHAFT.z[1]) / 2, sx0 - sx1, SHAFT.z[1] - SHAFT.z[0]);
  panel(bins.edge, '-x', sx0, (LID + HALL) / 2, (SHAFT.z[0] + SHAFT.z[1]) / 2, SHAFT.z[1] - SHAFT.z[0], HALL - LID);
  // A kick along the foot of the walls, and the ribs across the ceiling.
  cube(bins.wood, 0.03, 0.12, BZ.fore - BZ.aft, BX.in - 0.015, BUNK + 0.06, (BZ.aft + BZ.fore) / 2, ['+u']);
  for (const z of [1.2, 2.9]) cube(bins.wood, BX.in - SHAFT.x[0], 0.06, 0.08, (BX.in + SHAFT.x[0]) / 2, LID - 0.03, z, ['+v']);
}

// The amber screens (frames 30 and 31): frosted panes lit from behind in wooden frames, two rows
// over a low one, along the inboard wall and the inboard ends of the aft and forward walls.
function screens(bins) {
  const rows = [BUNK + 0.12, BUNK + 0.5, BUNK + 1.15, BUNK + 1.62];  // the frames' rails
  const run = (axis, fixed, from, to, cols) => {
    const along = (k) => from + ((to - from) * k) / cols;
    for (let c = 0; c < cols; c += 1) {
      for (let r = 0; r < rows.length - 1; r += 1) {
        const [a, b] = [along(c), along(c + 1)];
        const [y0, y1] = [rows[r], rows[r + 1]];
        const mid = (a + b) / 2;
        if (axis[1] === 'x') panel(bins.frost, axis, fixed, (y0 + y1) / 2, mid, Math.abs(b - a), y1 - y0);
        else panel(bins.frost, axis, mid, (y0 + y1) / 2, fixed, Math.abs(b - a), y1 - y0);
      }
    }
    const off = axis[0] === '-' ? -0.025 : 0.025;
    for (let k = 0; k <= cols; k += 1) {
      const p = along(k);
      if (axis[1] === 'x') cube(bins.wood, 0.05, rows[3] - rows[0] + 0.06, 0.05, fixed + off, (rows[0] + rows[3]) / 2, p);
      else cube(bins.wood, 0.05, rows[3] - rows[0] + 0.06, 0.05, p, (rows[0] + rows[3]) / 2, fixed + off);
    }
    for (const y of rows) {
      const long = Math.abs(to - from) + 0.05;
      if (axis[1] === 'x') cube(bins.wood, 0.05, 0.05, long, fixed + off, y, (from + to) / 2);
      else cube(bins.wood, long, 0.05, 0.05, (from + to) / 2, y, fixed + off);
    }
  };
  run('-x', BX.in - 0.01, BZ.aft + 0.1, BZ.fore - 0.1, 4);
  run('+z', BZ.aft + 0.01, -1.35, BX.in - 0.1, 2);
  run('-z', BZ.fore - 0.01, -1.35, BX.in - 0.1, 2);
  // The sliding screen's track over the inboard wall, and its latch.
  cube(bins.wood, 0.08, 0.06, BZ.fore - BZ.aft - 0.1, BX.in - 0.05, rows[3] + 0.08, (BZ.aft + BZ.fore) / 2);
  cube(bins.pipe, 0.03, 0.12, 0.03, BX.in - 0.06, BUNK + 0.9, 2.0);
}

// The ladder up the well: two rails running on above the hatch's sill as handholds, rungs between.
function ladder(into) {
  const [za, zb] = RUNG.z;
  for (const z of [za, zb]) rod(into, [RUNG.x, BUNK, z], [RUNG.x, HALL + 0.75, z], 0.025, 6);
  for (const z of [za, zb]) rod(into, [RUNG.x, HALL + 0.75, z], [SHAFT.x[1] + 0.03, HALL + 0.75, z], 0.022, 5);
  for (let y = BUNK + 0.28; y < HALL - 0.1; y += 0.28) rod(into, [RUNG.x, y, za], [RUNG.x, y, zb], 0.018, 5);
  for (const z of [za, zb]) cube(into, 0.06, 0.04, 0.06, RUNG.x, BUNK + 0.02, z);
}

// The bed in its alcove under the slope: a wooden frame and its drawers, the mattress under a grey
// blanket turned back at the head, a pillow; a shelf along the outboard wall with a book on it.
function bed(bins) {
  const [bx, bz] = BED.at;
  const [hx, hz] = BED.half;
  const [x0, x1, z0, z1] = [bx - hx, bx + hx, bz - hz, bz + hz];
  cube(bins.wood, x1 - x0, BED.top - 0.14 - BUNK, z1 - z0, bx, (BUNK + BED.top - 0.14) / 2, bz, ['-v']);
  for (const dz of [-0.5, 0.5]) cube(bins.oak, 0.01, 0.2, 0.8, x1 + 0.005, BUNK + 0.18, bz + dz, ['-u']);
  for (const dz of [-0.5, 0.5]) cube(bins.pipe, 0.02, 0.025, 0.16, x1 + 0.02, BUNK + 0.2, bz + dz, ['-u']);
  cube(bins.mattress, x1 - x0 - 0.06, 0.12, z1 - z0 - 0.06, bx, BED.top - 0.08, bz, ['-v']);
  cube(bins.blanket, x1 - x0 - 0.02, 0.03, z1 - z0 - 0.6, bx, BED.top - 0.005, z0 + (z1 - z0 - 0.6) / 2, ['-v']);
  cube(bins.blanket, 0.02, 0.14, z1 - z0 - 0.6, x1 - 0.005, BED.top - 0.07, z0 + (z1 - z0 - 0.6) / 2, ['-u']);
  cube(bins.blanket, x1 - x0 - 0.05, 0.05, 0.14, bx, BED.top + 0.01, z1 - 0.66, ['-v']);
  put(bins.mattress, new THREE.SphereGeometry(0.2, 8, 5), [bx - 0.05, BED.top + 0.05, z1 - 0.28], [0, 0, 0], [1.5, 0.4, 0.75]);
  // The alcove's post at the foot of its mouth, and the shelf.
  cube(bins.wood, 0.08, slopeY(x1) - BUNK, 0.08, x1 + 0.04, (BUNK + slopeY(x1)) / 2, z1 + 0.04);
  cube(bins.wood, 0.24, 0.03, 1.3, BX.out + 0.12, BUNK + 1.05, bz + 0.2);
  cube(bins.leather, 0.16, 0.22, 0.04, BX.out + 0.1, BUNK + 1.18, bz + 0.6);
  cube(bins.oak, 0.16, 0.2, 0.035, BX.out + 0.1, BUNK + 1.17, bz + 0.65);
  put(bins.tin, new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8, 1), [BX.out + 0.12, BUNK + 1.13, bz - 0.2]);
}

// The desk against the forward wall with a book, papers and a bottle on it; the footlocker by the
// ladder; the coat on its hook on the aft wall (frame 31).
function furniture(bins) {
  const [dx, dz] = BK.desk.at;
  const [hx, hz] = BK.desk.half;
  const top = BUNK + 0.74;
  cube(bins.wood, 2 * hx, 0.04, 2 * hz, dx, top, dz);
  for (const [sx, sz] of [[-1, -1], [1, -1]]) cube(bins.oak, 0.04, top - BUNK, 0.04, dx + sx * (hx - 0.04), (BUNK + top) / 2, dz + sz * (hz - 0.04));
  cube(bins.oak, 2 * hx - 0.04, 0.12, 0.02, dx, top - 0.08, dz - hz + 0.02);
  cube(bins.leather, 0.18, 0.04, 0.26, dx - 0.08, top + 0.04, dz - 0.05);
  cube(bins.paper, 0.22, 0.01, 0.3, dx + 0.08, top + 0.025, dz + 0.05, ['-v']);
  put(bins.bottle, new THREE.CylinderGeometry(0.035, 0.04, 0.22, 8, 1), [dx + 0.18, top + 0.13, dz + 0.18]);
  put(bins.bottle, new THREE.CylinderGeometry(0.013, 0.025, 0.07, 6, 1), [dx + 0.18, top + 0.275, dz + 0.18]);
  // The footlocker: a trunk with bands and a hasp.
  const [fx, fz] = BK.ladder;
  cube(bins.trunk, 0.56, 0.4, 0.4, fx, BUNK + 0.2, fz);
  for (const dzz of [-0.12, 0.12]) cube(bins.rust, 0.57, 0.41, 0.03, fx, BUNK + 0.2, fz + dzz);
  cube(bins.brass, 0.06, 0.08, 0.02, fx, BUNK + 0.33, fz + 0.205);
  // The coat on its hook.
  const [cx, cz] = [-0.95, BZ.aft + 0.09];
  cube(bins.pipe, 0.04, 0.04, 0.1, cx, BUNK + 1.85, cz - 0.04);
  put(bins.coat, new THREE.CylinderGeometry(0.12, 0.24, 1.05, 8, 1), [cx, BUNK + 1.27, cz], [0, 0, 0], [1, 1, 0.32]);
  put(bins.coat, new THREE.SphereGeometry(0.13, 8, 4, 0, TAU, 0, PI / 2), [cx, BUNK + 1.79, cz], [0, 0, 0], [1, 0.5, 0.32]);
}

// The bunk's lamp: a spot on a short arm from the ceiling by the ladder (LAYOUT.bunk.lamp), its
// shade, its bulb and its light.
function bunkLamp(zone, bins) {
  const [x, y, z] = BK.lamp;
  rod(bins.pipe, [x, x < SHAFT.x[0] ? slopeY(x) : LID, z], [x, y + 0.1, z], 0.015, 4);
  put(bins.shade, new THREE.CylinderGeometry(0.05, 0.1, 0.14, 10, 1, true), [x, y + 0.02, z]);
  put(bins.bulb, new THREE.SphereGeometry(0.045, 8, 4), [x, y - 0.05, z]);
  const light = new THREE.PointLight(LAMPS.bunk, 4.0, 7, 1.4);
  light.position.set(x, y - 0.15, z);
  zone.add(light);
  return light;
}

///////////////
// The galley
///////////////

// The galley's section: [x, y] from the starboard foot up the wall, in along the soffit, across the
// ceiling and down the port side.
const SECTION = [[-G.wall, GALLEY], [-G.wall, G.soffit], [-G.inner, G.ceiling], [G.inner, G.ceiling], [G.wall, G.soffit], [G.wall, GALLEY]];

// The galley's shell: the deck; the cream walls, soffits and the dark ceiling; the forward wall with
// its oval door and the aft wall with the aft door; the beams across, Kaylee's border along the
// soffits, the ceiling's light panels; the skirting.
function galleyShell(bins) {
  const [f, a] = [G.fore, G.aft];
  plate(bins.deckBoards, [[-G.wall, f], [G.wall, f], [G.wall, a], [-G.wall, a]], GALLEY, 1);
  for (const side of [-1, 1]) {
    quad(bins.cream, [[side * G.wall, GALLEY, f], [side * G.wall, GALLEY, a], [side * G.wall, G.soffit, a], [side * G.wall, G.soffit, f]], [-side, 0, 0]);
    quad(bins.cream, [[side * G.wall, G.soffit, f], [side * G.wall, G.soffit, a], [side * G.inner, G.ceiling, a], [side * G.inner, G.ceiling, f]], unit([-side, -1, 0]));
    // Kaylee's border along the soffit's foot, a hair inside it.
    const k = 0.32 / Math.hypot(G.wall - G.inner, G.ceiling - G.soffit);
    const [x0, y0] = [side * (G.wall - 0.006), G.soffit + 0.01];
    const [x1, y1] = [side * (G.wall - (G.wall - G.inner) * k - 0.006), G.soffit + (G.ceiling - G.soffit) * k - 0.004];
    const [u0, u1] = side > 0 ? [0, (f - a) / 1.6] : [(f - a) / 1.6, 0];
    quad(bins.frieze, [[x0, y0, f], [x0, y0, a], [x1, y1, a], [x1, y1, f]], unit([-side, -1, 0]), [[u0, 0], [u1, 0], [u1, 1], [u0, 1]]);
    cube(bins.wood, 0.03, 0.12, f - a, side * (G.wall - 0.015), GALLEY + 0.06, (f + a) / 2, [side > 0 ? '+u' : '-u']);
  }
  // The ceiling over the middle: dark grey-green plating with its seams (frames 22 and 24), not black.
  plate(bins.teal, [[-G.inner, f], [G.inner, f], [G.inner, a], [-G.inner, a]], G.ceiling, -1);
  // The end walls.
  const hole = (x) => ovalHole(x, GALLEY + 0.01, 1.2, 2.1);
  bulkhead(bins.cream, SECTION, f, -1, [hole(0)]);
  bulkhead(bins.cream, SECTION, a, 1, [hole(AFT_DOOR[0])]);
  // Both doors in heavy steel rims, darker than the wall, each on a raised sill (frames 22 to 26).
  for (const at of [[0, GALLEY, f], AFT_DOOR]) {
    oval(bins.rimCream, at, 0, { wide: 1.2, high: 2.1, rim: 0.26, deep: 0.26 });
    oval(bins.rimCream, [at[0], at[1] - 0.05, at[2]], 0, { wide: 1.72, high: 2.62, rim: 0.05, deep: 0.3 });  // the lip round its outer edge
    cube(bins.rimCream, 1.1, 0.04, 0.26, at[0], at[1] + 0.02, at[2]);
  }
  // The beams across the ceiling and down the soffits and walls (frames 22, 23).
  for (const z of [-1.9, -3.7, -5.5, -7.3]) {
    cube(bins.beam, 2 * G.inner + 0.1, 0.12, 0.16, 0, G.ceiling - 0.06, z, ['+v']);
    for (const side of [-1, 1]) {
      const [p, q] = [[side * (G.wall - 0.06), G.soffit], [side * (G.inner - 0.02), G.ceiling - 0.06]];
      const along = unit([q[0] - p[0], q[1] - p[1], 0]);
      const out = [-along[1] * side, along[0] * side, 0];
      block(bins.beam, [(p[0] + q[0]) / 2 - out[0] * 0.03, (p[1] + q[1]) / 2 - out[1] * 0.03, z], [along, out, [0, 0, 1]], [Math.hypot(q[0] - p[0], q[1] - p[1]) / 2 + 0.06, 0.05, 0.08]);
      cube(bins.beam, 0.08, G.soffit - GALLEY, 0.16, side * (G.wall - 0.04), (GALLEY + G.soffit) / 2, z, [side > 0 ? '+u' : '-u']);
    }
  }
  // The two light panels in the ceiling over the fore door (frame 22).
  for (const x of [-0.75, 0.75]) {
    panel(bins.bulb, '-y', x, G.ceiling - 0.012, f - 0.55, 1.1, 0.4);
    cube(bins.edge, 1.2, 0.03, 0.5, x, G.ceiling - 0.006, f - 0.55, ['+v']);
  }
}

// The way up out of the galley: the five steps through the fore door to the hall's deck, the walls
// either side and the ceiling over them, a rail up each wall, the wall of the fore door on their
// side (frame 22, through the door).
function galleySteps(bins) {
  const w = PASS.half;
  let from = G.fore;
  let y = GALLEY;
  for (const [z, top] of [...UP_STEPS, [AFT, HALL]]) {
    if (z > from) plate(bins.deck, [[-w, from], [w, from], [w, z], [-w, z]], y, 1);
    if (top > y) {
      panel(bins.edge, '-z', 0, (y + top) / 2, z, 2 * w, top - y);
      hazardEdge(bins.hazard, [-w + 0.04, z + 0.04], [w - 0.04, z + 0.04], top + 0.003, 0.07);
    }
    [from, y] = [z, top];
  }
  for (const side of [-1, 1]) {
    panel(bins.teal, side > 0 ? '-x' : '+x', side * w, (GALLEY + PASS.top) / 2, (G.fore + AFT) / 2, AFT - G.fore + 0.04, PASS.top - GALLEY);
    const rx = side * (w - 0.06);
    pipe(bins.rail, [[rx, GALLEY + 0.95, G.fore + 0.15], [rx, HALL + 0.95, AFT - 0.05], [rx, HALL + 0.95, AFT + 0.3]], 0.022, 6);
    for (const [z, yy] of [[G.fore + 0.3, GALLEY + 0.95 + 0.17], [AFT - 0.1, HALL + 0.95]]) rod(bins.rail, [side * (w - 0.01), yy, z], [rx, yy, z], 0.015, 4);
  }
  plate(bins.teal, [[-w, G.fore], [w, G.fore], [w, AFT], [-w, AFT]], PASS.top, -1);
  bulkhead(bins.teal, [[-w, GALLEY], [w, GALLEY], [w, PASS.top], [-w, PASS.top]], G.fore + 0.1, 1, [ovalHole(0, GALLEY + 0.01, 1.2, 2.1)]);
  // A caged tube lamp on the ceiling over the steps, lighting them as the frame shows.
  cube(bins.bulb, 0.08, 0.04, 0.9, 0, PASS.top - 0.03, (G.fore + AFT) / 2 + 0.1);
}

// The cabinets either side of the fore door (frame 22): a low counter on cabinet doors, tiles over
// it, cabinets high on the wall over those, and what stands on the counter.
function foreCabinets(bins) {
  const z = G.fore;
  const deep = 0.27;
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * 0.98, side * 2.7];
    const [mx, wide] = [(x0 + x1) / 2, Math.abs(x1 - x0)];
    cube(bins.cream, wide, 0.84, deep, mx, GALLEY + 0.42, z - deep / 2, ['+w']);
    panel(bins.cabinet, '-z', mx, GALLEY + 0.44, z - deep - 0.001, wide - 0.04, 0.78, [0, 0, wide / 0.5, 1]);
    cube(bins.tin, wide + 0.02, 0.04, deep + 0.03, mx, GALLEY + 0.86, z - (deep + 0.03) / 2);
    panel(bins.splash, '-z', mx, GALLEY + 1.27, z - 0.004, wide, 0.78);
    cube(bins.cream, wide, 0.56, 0.3, mx, GALLEY + 2.1, z - 0.15, ['+w']);
    panel(bins.cabinet, '-z', mx, GALLEY + 2.1, z - 0.301, wide - 0.04, 0.52, [0, 0, wide / 0.5, 0.75]);
    // On the counter: tins, a box, a kettle on the port side, jars on the starboard.
    for (let i = 0; i < 4; i += 1) {
      const x = mx + side * (-0.6 + i * 0.32);
      const kind = [bins.tin, bins.copper, bins.white, bins.tin][i];
      put(kind, new THREE.CylinderGeometry(0.06 + 0.02 * hash(i + side), 0.06 + 0.02 * hash(i + side), 0.14 + 0.1 * hash(i + 4 + side), 8, 1), [x, GALLEY + 0.95 + 0.05 * hash(i + 4 + side), z - 0.15]);
    }
    cube(side > 0 ? bins.steel : bins.crateGreen, 0.34, 0.22, 0.22, mx + side * 0.55, GALLEY + 0.99, z - 0.14);
    // Tins along the top of the high cabinets.
    for (let i = 0; i < 3; i += 1) put(bins.tin, new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8, 1), [mx + (i - 1) * 0.28, GALLEY + 2.43, z - 0.15]);
  }
}

// Kaylee's pillar beside the aft door (frames 23, 26): a cream column painted with vines and flowers, a
// steel collar at its foot and head.
function pillar(bins) {
  const [x, , z] = LAYOUT.pillar;
  const geometry = new THREE.CylinderGeometry(0.2, 0.2, G.ceiling - GALLEY, 16, 1, true);
  put(bins.pillar, geometry, [x, (GALLEY + G.ceiling) / 2, z]);
  for (const y of [GALLEY + 0.06, G.ceiling - 0.08]) put(bins.steel, new THREE.CylinderGeometry(0.23, 0.23, 0.12, 16, 1, true), [x, y, z]);
}

// The long plank table (frames 22, 23): dark planks with gaps between, a skirt, four turned legs
// and a stretcher; on it the candle drum, mugs, a bowl and a bottle; the rug under it.
function table(bins) {
  const [tx, tz] = T.at;
  const [hx, hz] = T.half;
  const planks = 4;
  for (let i = 0; i < planks; i += 1) {
    const w = (2 * hx) / planks;
    cube(i % 2 ? bins.oak : bins.wood, w - 0.012, 0.05, 2 * hz, tx - hx + w * (i + 0.5), TABLE_TOP - 0.025, tz, ['-v']);
  }
  cube(bins.oak, 2 * hx - 0.1, 0.1, 2 * hz - 0.1, tx, TABLE_TOP - 0.1, tz, ['+v']);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod(bins.oak, [tx + sx * (hx - 0.1), GALLEY, tz + sz * (hz - 0.12)], [tx + sx * (hx - 0.1), TABLE_TOP - 0.1, tz + sz * (hz - 0.12)], 0.045, 6);
  cube(bins.oak, 0.06, 0.08, 2 * hz - 0.3, tx, GALLEY + 0.2, tz);
  plate(bins.rug, [[tx - 1.6, tz + 2.2], [tx + 1.6, tz + 2.2], [tx + 1.6, tz - 2.15], [tx - 1.6, tz - 2.15]], GALLEY + 0.006, 1);
  // The candle drum: a round tin with two rims and candles burning in it (frames 22, 23).
  const [dx, dz] = [tx, tz + 0.35];
  put(bins.drum, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16, 1, true), [dx, TABLE_TOP + 0.27, dz]);
  put(bins.drum, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 16, 1, true), [dx, TABLE_TOP + 0.04, dz]);
  put(bins.drum, new THREE.CylinderGeometry(0.17, 0.17, 0.012, 16, 1), [dx, TABLE_TOP + 0.02, dz]);
  for (let i = 0; i < 4; i += 1) {
    const a = (i * TAU) / 4 + 0.4;
    rod(bins.steel, [dx + Math.cos(a) * 0.17, TABLE_TOP + 0.04, dz + Math.sin(a) * 0.17], [dx + Math.cos(a) * 0.18, TABLE_TOP + 0.24, dz + Math.sin(a) * 0.18], 0.008, 3);
  }
  for (let i = 0; i < 5; i += 1) {
    const a = (i * TAU) / 5;
    const h = 0.08 + 0.05 * hash(i + 60);
    put(bins.candle, new THREE.CylinderGeometry(0.025, 0.025, h, 8, 1), [dx + Math.cos(a) * 0.09, TABLE_TOP + 0.04 + h / 2, dz + Math.sin(a) * 0.09]);
    put(bins.bulb, new THREE.SphereGeometry(0.014, 6, 3), [dx + Math.cos(a) * 0.09, TABLE_TOP + 0.06 + h, dz + Math.sin(a) * 0.09], [0, 0, 0], [1, 1.8, 1]);
  }
  // Mugs, a bowl, a bottle, plates.
  for (const [x, z, which] of [[0.32, -3.2, 'blue'], [-0.3, -3.8, 'tin'], [0.28, -5.2, 'white'], [-0.25, -5.4, 'copper']]) put(bins[which], new THREE.CylinderGeometry(0.045, 0.04, 0.1, 8, 1), [x, TABLE_TOP + 0.05, z]);
  put(bins.tin, new THREE.SphereGeometry(0.16, 10, 4, 0, TAU, PI / 2, PI / 2), [tx, TABLE_TOP + 0.12, tz - 0.6], [0, 0, 0], [1, 0.6, 1]);
  for (let i = 0; i < 5; i += 1) put(i % 2 ? bins.apple : bins.orange, new THREE.SphereGeometry(0.045, 6, 4), [tx + Math.cos(i * 1.3) * 0.07, TABLE_TOP + 0.08, tz - 0.6 + Math.sin(i * 1.3) * 0.07]);
  put(bins.bottle, new THREE.CylinderGeometry(0.04, 0.045, 0.24, 8, 1), [-0.22, TABLE_TOP + 0.12, tz - 1.0]);
  put(bins.bottle, new THREE.CylinderGeometry(0.015, 0.03, 0.08, 6, 1), [-0.22, TABLE_TOP + 0.28, tz - 1.0]);
  for (const [x, z] of [[-0.3, -3.3], [0.3, -4.3], [-0.28, -4.9], [0.3, -5.6]]) put(bins.white, new THREE.CylinderGeometry(0.12, 0.09, 0.02, 10, 1), [x, TABLE_TOP + 0.01, z]);
}

// A ladder-back chair strung with cord (frames 22, 23), at [x, z] facing along `facing` ([dx, dz],
// the way its sitter looks): four legs, the seat, the back's two posts and its strung panel.
function chair(bins, x, z, facing, high = 1.0) {
  const [fx, fz] = facing;
  const [sx, sz] = [-fz, fx];
  const seat = GALLEY + 0.45;
  const at = (a, b, y) => [x + fx * a + sx * b, y, z + fz * a + sz * b];
  for (const [a, b] of [[-0.19, -0.2], [-0.19, 0.2], [0.19, -0.2], [0.19, 0.2]]) rod(bins.wood, at(a, b, GALLEY), at(a, b, seat), 0.02, 4);
  block(bins.wood, at(0, 0, seat - 0.02), [[sx, 0, sz], [0, 1, 0], [fx, 0, fz]], [0.22, 0.025, 0.21]);
  block(bins.cord, at(0.01, 0, seat + 0.01), [[sx, 0, sz], [0, 1, 0], [fx, 0, fz]], [0.19, 0.012, 0.18]);
  for (const b of [-0.2, 0.2]) rod(bins.wood, at(-0.2, b, GALLEY), at(-0.23, b, seat + high * 0.55), 0.022, 4);
  block(bins.cord, at(-0.215, 0, seat + high * 0.32), [[sx, 0, sz], [0, 1, 0], [fx, 0, fz]], [0.18, high * 0.2, 0.012]);
  for (const y of [seat + high * 0.1, seat + high * 0.54]) rod(bins.wood, at(-0.215, -0.2, y), at(-0.215, 0.2, y), 0.016, 4);
  rod(bins.wood, at(-0.19, -0.2, GALLEY + 0.15), at(0.19, -0.2, GALLEY + 0.15), 0.012, 3);
  rod(bins.wood, at(-0.19, 0.2, GALLEY + 0.15), at(0.19, 0.2, GALLEY + 0.15), 0.012, 3);
}

// The head chair at the table's forward end, looking aft down it: a taller ladder-back, the part
// the galley's seat is worked by.
function headChair(zone, m) {
  const part = new THREE.Group();
  part.name = 'serenity-galley-chair';
  zone.add(part);
  const bins = { wood: bin(), cord: bin() };
  const [x, z] = LAYOUT.headChair;
  chair(bins, x, z, [0, -1], 1.2);
  mesh(part, bins.wood, m.wood, 'serenity-galley-chair-wood');
  mesh(part, bins.cord, m.cord, 'serenity-galley-chair-cord');
}

// The kitchen run on the starboard wall (frame 22): cream cabinets under a grey counter, the range
// with its burners, kettle and pot, the sink and its tap, tiles over the counter, two open shelves
// of tins and jars over those, a canister hung on the cabinets' end, and the steel post at its fore
// end.
function kitchen(bins) {
  const [kx, kz] = K.at;
  const [hx, hz] = K.half;
  const back = -G.wall;
  const front = kx + hx + 0.04;
  const [z0, z1] = [kz + hz, kz - hz];
  const mx = (back + front) / 2;
  const wide = front - back;
  for (const [a, b] of [[z0, RANGE[0]], [RANGE[1], SINK[0]], [SINK[0], z1]]) {
    cube(bins.cream, wide - 0.04, COUNTER - GALLEY - 0.1, a - b, mx - 0.02, (GALLEY + 0.1 + COUNTER) / 2, (a + b) / 2, ['-u']);
    cube(bins.edge, wide - 0.1, 0.1, a - b, mx - 0.05, GALLEY + 0.05, (a + b) / 2, ['-u', '-v']);
    panel(bins.cabinet, '+x', front - 0.039, (GALLEY + 0.1 + COUNTER) / 2, (a + b) / 2, a - b - 0.04, COUNTER - GALLEY - 0.14, [0, 0, (a - b) / 0.5, 1]);
  }
  cube(bins.counter, wide + 0.02, 0.05, z0 - z1, mx, COUNTER + 0.025, (z0 + z1) / 2);
  panel(bins.splash, '+x', back + 0.004, COUNTER + 0.4, (z0 + z1) / 2, z0 - z1, 0.7);
  // The range: dark steel, its oven door and handle, four burners, a kettle and a pot.
  const [r0, r1] = RANGE;
  const rz = (r0 + r1) / 2;
  cube(bins.range, wide - 0.04, COUNTER - GALLEY, r0 - r1, mx - 0.02, (GALLEY + COUNTER) / 2, rz, ['-u', '-v']);
  cube(bins.edge, 0.02, 0.4, (r0 - r1) * 0.75, front - 0.03, GALLEY + 0.4, rz);
  cube(bins.steel, 0.03, 0.03, (r0 - r1) * 0.55, front, GALLEY + 0.66, rz);
  for (let k = 0; k < 4; k += 1) put(bins.steel, new THREE.CylinderGeometry(0.022, 0.022, 0.03, 6, 1), [front - 0.02, COUNTER - 0.08, r0 - 0.15 - k * 0.2], [0, 0, PI / 2]);
  for (const [dx, dz] of [[-0.18, -0.22], [-0.18, 0.22], [0.16, -0.22], [0.16, 0.22]]) put(bins.edge, new THREE.TorusGeometry(0.09, 0.014, 3, 10), [mx + dx, COUNTER + 0.06, rz + dz], [PI / 2, 0, 0]);
  put(bins.steel, new THREE.CylinderGeometry(0.08, 0.1, 0.17, 12, 1), [mx + 0.16, COUNTER + 0.15, rz - 0.22]);
  rod(bins.steel, [mx + 0.24, COUNTER + 0.14, rz - 0.22], [mx + 0.34, COUNTER + 0.22, rz - 0.22], 0.014, 4);
  put(bins.copper, new THREE.CylinderGeometry(0.13, 0.12, 0.16, 12, 1), [mx - 0.16, COUNTER + 0.14, rz + 0.22]);
  // The sink and its tap.
  const [s0, s1] = SINK;
  cube(bins.edge, 0.44, 0.006, s0 - s1 - 0.1, mx + 0.05, COUNTER + 0.052, (s0 + s1) / 2);
  pipe(bins.steel, [[back + 0.12, COUNTER + 0.05, (s0 + s1) / 2], [back + 0.12, COUNTER + 0.34, (s0 + s1) / 2], [back + 0.3, COUNTER + 0.34, (s0 + s1) / 2], [back + 0.3, COUNTER + 0.26, (s0 + s1) / 2]], 0.014, 5);
  // Two open shelves on brackets over the counter, and their tins and jars.
  const colours = ['tin', 'copper', 'blue', 'white', 'brass', 'tin', 'crateGreen', 'white', 'apple', 'tin'];
  let n = 0;
  for (const y of [COUNTER + 0.48, COUNTER + 0.84]) {
    cube(bins.wood, 0.28, 0.03, z0 - z1, back + 0.14, y, (z0 + z1) / 2);
    for (const z of [z0 - 0.15, (z0 + z1) / 2, z1 + 0.15]) cube(bins.edge, 0.2, 0.12, 0.02, back + 0.1, y - 0.075, z);
    for (let z = z0 - 0.15; z > z1 + 0.1; z -= 0.21) {
      const r = 0.04 + 0.025 * hash(n + 3);
      const h = 0.1 + 0.06 * hash(n + 7);
      put(bins[colours[n % colours.length]], new THREE.CylinderGeometry(r, r, h, 7, 1), [back + 0.15, y + 0.015 + h / 2, z]);
      n += 1;
    }
  }
  // Things on the counter: a cutting board and a loaf, jars, a pot of ladles.
  cube(bins.wood, 0.3, 0.025, 0.42, mx + 0.05, COUNTER + 0.06, -2.95);
  put(bins.bread, new THREE.SphereGeometry(0.1, 7, 4), [mx + 0.05, COUNTER + 0.12, -2.95], [0, 0, 0], [1, 0.6, 1.7]);
  for (const [z, r] of [[-4.75, 0.06], [-4.95, 0.05]]) put(bins.glass, new THREE.CylinderGeometry(r, r, 0.2, 10, 1), [back + 0.35, COUNTER + 0.15, z]);
  put(bins.steel, new THREE.CylinderGeometry(0.07, 0.07, 0.18, 10, 1), [back + 0.3, COUNTER + 0.14, -6.35]);
  for (let i = 0; i < 3; i += 1) rod(bins.steel, [back + 0.3, COUNTER + 0.2, -6.35], [back + 0.3 + 0.04 * (i - 1), COUNTER + 0.45, -6.35 + 0.03 * i], 0.008, 3);
  // The canister hung on the run's aft end, and the steel post at its fore end (frame 22).
  put(bins.steel, new THREE.CylinderGeometry(0.08, 0.08, 0.36, 10, 1), [mx, GALLEY + 0.5, z1 - 0.09]);
  put(bins.edge, new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6, 1), [mx, GALLEY + 0.72, z1 - 0.09]);
  rod(bins.steel, [front - 0.06, GALLEY, z0 - 0.02], [front - 0.06, G.ceiling, z0 - 0.02], 0.045, 8);
}

// The food lockers on the port wall (frame 25): a steel frame of pale grey lockers, two rows over a
// counter ledge, cabinet doors under it, and pots and jars standing on the ledge.
function lockers(bins) {
  const [lx, lz] = LK.at;
  const [hx, hz] = LK.half;
  const front = lx - hx;
  const [z0, z1] = [lz + hz, lz - hz];
  const back = G.wall;
  const run = z0 - z1;
  cube(bins.locker, back - front, COUNTER - GALLEY - 0.08, run, (front + back) / 2, (GALLEY + 0.08 + COUNTER) / 2, lz, ['+u']);
  panel(bins.locker, '-x', front - 0.001, (GALLEY + 0.08 + COUNTER) / 2, lz, run - 0.02, COUNTER - GALLEY - 0.12, [0, 0, run / 0.5, 0.88]);
  cube(bins.edge, back - front - 0.06, 0.08, run, (front + back) / 2 + 0.03, GALLEY + 0.04, lz, ['+u', '-v']);
  cube(bins.counter, back - front + 0.06, 0.05, run + 0.02, (front + back) / 2 - 0.03, COUNTER + 0.025, lz);
  const set = 0.22;
  const top = COUNTER + 1.05;
  cube(bins.steel, back - front - set, top - COUNTER, run, (front + set + back) / 2, (COUNTER + top) / 2, lz, ['+u']);
  panel(bins.locker, '-x', front + set - 0.001, (COUNTER + 0.05 + top) / 2, lz, run, top - COUNTER - 0.05, [0, 0, run / 0.5, 1]);
  cube(bins.steel, back - front - set + 0.04, 0.05, run + 0.04, (front + set + back) / 2 - 0.02, top + 0.025, lz);
  for (const [z, kind, r, h] of [[z0 - 0.3, 'glass', 0.08, 0.26], [z0 - 0.6, 'steel', 0.1, 0.2], [lz + 0.2, 'steel', 0.11, 0.24], [lz - 0.5, 'steel', 0.07, 0.16], [z1 + 0.5, 'glass', 0.06, 0.2], [z1 + 0.25, 'tin', 0.09, 0.12]]) {
    put(bins[kind], new THREE.CylinderGeometry(r, r, h, 10, 1), [front + 0.1, COUNTER + 0.05 + h / 2, z]);
  }
}

// The sitting corner at the aft end (frame 23): a padded bench along the aft wall under a row of
// lamp strips, cushions on it, a round low table on its pedestal before it with a book and a lit
// candle.
function corner(bins) {
  const [cx, cz] = LAYOUT.corner.at;
  const [hx] = LAYOUT.corner.half;
  const [x0, x1] = [cx - hx, Math.min(cx + hx + 0.4, G.wall)];
  const back = G.aft;
  const seat = GALLEY + 0.42;
  const deep = 0.55;
  cube(bins.oak, x1 - x0, seat - GALLEY - 0.1, deep, (x0 + x1) / 2, (GALLEY + seat - 0.1) / 2, back + deep / 2, ['-w']);
  cube(bins.couch, x1 - x0, 0.12, deep - 0.05, (x0 + x1) / 2, seat - 0.04, back + deep / 2 + 0.02);
  cube(bins.couch, x1 - x0, 0.5, 0.16, (x0 + x1) / 2, seat + 0.27, back + 0.1, ['-w']);
  cube(bins.couch, 0.14, 0.36, deep, x0 + 0.07, seat + 0.14, back + deep / 2);
  for (let i = 0; i < 3; i += 1) put(bins.cushion, new THREE.BoxGeometry(0.42, 0.34, 0.12), [x0 + 0.45 + i * 0.85, seat + 0.2, back + 0.22], [-0.2, 0.1 * (i - 1), 0]);
  // The low table.
  const [tx, tz] = [cx, LAYOUT.corner.at[1] + 0.12];
  put(bins.oak, new THREE.CylinderGeometry(0.34, 0.34, 0.04, 18, 1), [tx, GALLEY + 0.5, tz]);
  put(bins.oak, new THREE.CylinderGeometry(0.06, 0.08, 0.46, 8, 1, true), [tx, GALLEY + 0.25, tz]);
  put(bins.oak, new THREE.CylinderGeometry(0.22, 0.24, 0.03, 12, 1), [tx, GALLEY + 0.02, tz]);
  cube(bins.leather, 0.2, 0.05, 0.26, tx - 0.1, GALLEY + 0.545, tz + 0.05);
  put(bins.white, new THREE.CylinderGeometry(0.05, 0.05, 0.09, 8, 1), [tx + 0.12, GALLEY + 0.565, tz - 0.05]);
  put(bins.bulb, new THREE.SphereGeometry(0.018, 6, 3), [tx + 0.12, GALLEY + 0.63, tz - 0.05], [0, 0, 0], [1, 1.8, 1]);
  // The lamp strips on the aft wall over the bench, glowing tubes in dark holders (frame 23).
  for (let i = 0; i < 5; i += 1) {
    const x = x0 + 0.3 + i * ((x1 - x0 - 0.6) / 4);
    cube(bins.edge, 0.08, 0.95, 0.05, x, GALLEY + 1.55, back + 0.025, ['-w']);
    cube(bins.bulb, 0.04, 0.85, 0.03, x, GALLEY + 1.55, back + 0.06, ['-w']);
  }
  cube(bins.wood, x1 - x0, 0.06, 0.08, (x0 + x1) / 2, GALLEY + 1.0, back + 0.04);
}

// The two lamps over the table, each in a group of its own so it can swing: a cord, a green enamel
// shade, the bulb glowing under it, and its light.
function pendants(zone, m) {
  return LAYOUT.galleyLamps.map((at) => {
    const hung = new THREE.Group();
    hung.position.set(at[0], G.ceiling, at[2]);
    zone.add(hung);
    const drop = G.ceiling - at[1];
    const wire = bin();
    rod(wire, [0, 0, 0], [0, -drop + 0.1, 0], 0.008, 3);
    mesh(hung, wire, m.cage, 'serenity-galley-pendant-cord');
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.07, 14, 1, true), m.shadeGreen);  // a flat round fitting, not a cone
    shade.position.y = -drop + 0.04;
    hung.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 4), m.bulb);
    bulb.position.y = -drop - 0.03;
    hung.add(bulb);
    const light = new THREE.PointLight(LAMPS.galley, 3.4, 10, 1.4);
    light.position.y = -drop - 0.12;
    hung.add(light);
    return hung;
  });
}

///////////////
// Build
///////////////

// The lamp over the captain's hatch: green open, amber shut, red blinking while a session waits on
// the owner.
const GREEN = new THREE.Color('#5BFF8E');
const AMBER = new THREE.Color('#FFB23A');
const RED = new THREE.Color('#FF3A24');
const DIM = new THREE.Color('#2A1C10');

// What the hatches' tips read: tip() is handed nothing, so whether each is open is kept here.
let open = false;
const shut = { washZoe: true, kaylee: true, jayne: true };

// Heaps by name, each made into one mesh of the material of the same name in a zone.
const heaps = (names) => Object.fromEntries(names.map((name) => [name, bin()]));
const meshAll = (zone, bins, m, prefix) => {
  for (const [name, into] of Object.entries(bins)) mesh(zone, into, m[name], `serenity-${prefix}-${name}`);
};

export function build({ zones }) {
  const m = materials();
  m.tell.color.copy(AMBER);
  m.slat = m.dark;
  m.frame = m.rib;
  m.light = m.louvreLight;
  m.strut = m.tin;
  m.step = m.stringer;
  m.grate = m.grating;
  m.rope = m.canvas;
  m.mattress = m.white;
  m.trunk = m.crateGreen;
  m.paper = m.white;
  m.coat = m.couch;
  m.bottle = m.crateGreen;
  m.candle = m.white;
  m.apple = m.rust;
  m.orange = m.copper;
  m.bread = m.brass;
  m.counter = m.edge;
  m.range = m.dark;
  m.cushion = m.blanket;
  m.rimCream = m.rim ?? m.steel;  // the door rims, steel against the cream walls

  // The foredeck hall.
  const hallBins = heaps(['teal', 'light', 'slat', 'frame', 'rib', 'strut', 'deck', 'grate', 'step', 'hazard', 'pipe', 'rust', 'edge', 'rim', 'cable', 'bulb', 'shade', 'cage', 'rope']);
  for (const side of [-1, 1]) hallWall(hallBins, side);
  hallCeiling(hallBins);
  hallDeck(hallBins);
  hallEnds(hallBins);
  hatches(hallBins);
  garland(hallBins);
  const lights = LAYOUT.hallLamps.map((at) => lamp(zones.hall, hallBins, at, '#DCE6EC', { power: 2.4, reach: 8, decay: 1.5, drop: RIDGE - at[1] - 0.05 }).light);
  meshAll(zones.hall, hallBins, m, 'hall');
  const { leaf, tell } = captainHatch(zones.hall, m);
  const crew = Object.fromEntries(HATCHES.filter((hatch) => hatch.key !== 'captain').map((hatch) => [hatch.key, slidingHatch(zones.hall, m, hatch)]));
  const ladderHit = hitBox(zones.hall, 'serenity-hatch-ladder', 0.3, HATCH.high - 0.1, HATCH.wide - 0.1, CAPTAIN[0] - 0.15, HALL + HATCH.high / 2, CAPTAIN[2]);
  ladderHit.visible = false;

  // The captain's bunk.
  const bunkBins = heaps(['deck', 'boards', 'teal', 'edge', 'frost', 'wood', 'oak', 'pipe', 'mattress', 'blanket', 'leather', 'paper', 'tin', 'bottle', 'trunk', 'rust', 'brass', 'coat', 'shade', 'bulb']);
  bunkShell(bunkBins);
  screens(bunkBins);
  bed(bunkBins);
  furniture(bunkBins);
  const bunkLight = bunkLamp(zones.bunk, bunkBins);
  meshAll(zones.bunk, bunkBins, m, 'bunk');
  const climb = new THREE.Group();
  climb.name = 'serenity-bunk-ladder';
  zones.bunk.add(climb);
  const rungs = bin();
  ladder(rungs);
  // The group stands at the ladder's foot, so the ladder's reach is measured from there.
  climb.position.set(RUNG.x, BUNK, (RUNG.z[0] + RUNG.z[1]) / 2);
  mesh(climb, rungs, m.stringer, 'serenity-bunk-ladder-rails').geometry.translate(-RUNG.x, -BUNK, -(RUNG.z[0] + RUNG.z[1]) / 2);
  const [bx, bz] = BED.at;
  hitBox(zones.bunk, 'serenity-bunk-bed', 2 * BED.half[0] - 0.1, 0.16, 2 * BED.half[1] - 0.1, bx, BED.top - 0.06, bz);

  // The galley.
  const galleyBins = heaps(['deckBoards', 'cream', 'dark', 'beam', 'frieze', 'bulb', 'edge', 'rimCream', 'deck', 'hazard', 'teal', 'rail', 'cabinet', 'splash', 'tin', 'copper', 'white', 'steel', 'crateGreen', 'pillar', 'wood', 'oak', 'rug', 'drum', 'candle', 'blue', 'apple', 'orange', 'bottle', 'cord', 'counter', 'range', 'bread', 'glass', 'locker', 'couch', 'cushion', 'leather', 'brass']);
  galleyShell(galleyBins);
  galleySteps(galleyBins);
  foreCabinets(galleyBins);
  pillar(galleyBins);
  table(galleyBins);
  const [tx, tz] = T.at;
  const side = T.half[0] + 0.4;
  for (const z of [tz + 1.0, tz, tz - 1.0]) {
    chair(galleyBins, tx + side, z, [-1, 0]);
    chair(galleyBins, tx - side, z, [1, 0]);
  }
  kitchen(galleyBins);
  lockers(galleyBins);
  corner(galleyBins);
  meshAll(zones.galley, galleyBins, m, 'galley');
  headChair(zones.galley, m);
  const hung = pendants(zones.galley, m);

  // Each room's faint fill, on only while the owner is in it.
  const fills = {
    hall: fill(zones.hall, 0.4, '#C2D0CE', '#26302E'),
    bunk: fill(zones.bunk, 0.55, '#E6D2B0', '#5E5040'),
    galley: fill(zones.galley, 0.45, '#F2E2C0', '#4A4030'),
  };

  open = false;
  for (const key of Object.keys(shut)) shut[key] = true;
  return { leaf, tell, ladderHit, lights, bunkLight, hung, fills, m, crew, open: 0 };
}

// The captain's hatch at `open` of its way, 0 shut to 1 slid aft into the wall.
function place(own, amount) {
  own.open = amount;
  own.leaf.position.z = -SLIDE * ease(amount);
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'hall-hatch',
    part: 'serenity-hatch-captain',
    kind: 'hatch',
    label: "Captain's hatch: open or shut",
    seconds: 0.9,
    tip: () => (open ? "Captain's hatch: shut it" : "Captain's hatch: open it, and the ladder leads down"),
    move: (p, own, state) => {
      if (!own?.leaf) return;
      open = !!state.on;
      place(own, state.on ? p : 1 - p);
      own.ladderHit.visible = open;
    },
  },
  ...[['washZoe', 'hall-hatch-washzoe', "Wash and Zoe's hatch"], ['kaylee', 'hall-hatch-kaylee', "Kaylee's hatch"], ['jayne', 'hall-hatch-jayne', "Jayne's hatch"]].map(([key, id, name]) => ({
    id,
    part: `serenity-hatch-${key.toLowerCase()}`,
    kind: 'hatch',
    label: `${name}: open or shut`,
    seconds: 0.9,
    tip: () => (shut[key] ? `${name}: open it` : `${name}: shut it`),
    move: (p, own, state) => {
      const hatch = own?.crew?.[key];
      if (!hatch) return;
      shut[key] = !state.on;
      hatch.open = state.on ? p : 1 - p;
      hatch.leaf.position.z = -SLIDE * ease(hatch.open);
    },
  })),
  {
    id: 'hall-bunk-down',
    part: 'serenity-hatch-ladder',
    kind: 'ladder',
    act: 'go',
    label: "Ladder: climb down to the captain's bunk",
    to: LADDER.down,
  },
  {
    id: 'bunk-up',
    part: 'serenity-bunk-ladder',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: climb up to the hall',
    to: LADDER.up,
  },
  {
    id: 'bunk-bed',
    part: 'serenity-bunk-bed',
    kind: 'seat',
    act: 'sit',
    label: 'Bunk: sit on its edge',
    seat: { eye: [BK.bed.sit[0], BUNK + 1.2, BK.bed.sit[1]], look: [0.6, BUNK + 0.95, BK.bed.sit[1] + 0.5], stand: [BK.bed.sit[0] + 0.45, BUNK, BK.bed.sit[1]] },
  },
  {
    id: 'galley-table',
    part: 'serenity-galley-chair',
    kind: 'seat',
    act: 'sit',
    label: 'Table: sit down to supper',
    seat: { eye: [LAYOUT.headChair[0], GALLEY + 1.2, LAYOUT.headChair[1]], look: [0, GALLEY + 0.75, G.aft], stand: [1.2, GALLEY, LAYOUT.headChair[1]] },
  },
];

// Every frame: each room's fill on while the owner is in it; the lamp over the captain's hatch
// shows whether it is open, and blinks red while a session waits on the owner; the galley's lamps
// swing a little as the ship shakes.
export function idle(t, own, drive = {}) {
  if (!own?.leaf) return;
  gate(own.fills, drive);
  let colour = own.open >= 1 ? GREEN : AMBER;
  if (drive.cloister) colour = blink(t, true, 0.6) ? RED : DIM;
  own.m.tell.color.copy(colour);
  const shake = drive.shake ?? 0;
  own.hung.forEach((hung, i) => {
    hung.rotation.z = (0.015 + 0.08 * shake) * Math.sin(t * (1.1 + 0.2 * i) + i);
    hung.rotation.x = (0.01 + 0.06 * shake) * Math.sin(t * (0.9 + 0.15 * i) + 2 * i);
  });
}
