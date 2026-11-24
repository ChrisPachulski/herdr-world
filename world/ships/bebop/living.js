// The Bebop's living quarters, as the series drew them (design.md, "Pathway, kitchen, living room
// and gallery"; frames 29 to 37 and 45): the pathway tube aft of the hangar, the kitchen off its port
// side, and the living room at its end with the gallery over its aft wall.
//
// The pathway (frames 36, 37) is a blue-lit tube with a grey plate floor and a narrow channel down
// its middle: dark ribbed hoops about every metre, which turn slowly round it out in space, small
// white light slits in its walls, a rod along each side braced to the wall at every hoop, a pipe low
// along the starboard wall and cables slung overhead. A round door closes each end. Half way down,
// its port wall gives way to a flat panel with the kitchen's round door cut in it, and a short
// collar with a flat sill runs through to the kitchen.
//
// The kitchen is not in the series (frame 37 only shows that it is off the passage): white tiled
// walls, the domed range against the aft wall with its blowtorch ring burner and a wok, the white
// fridge, the steel counter and sink along the port wall with cupboards over it, a small table with
// two chairs and a plate of bell peppers, a rail of ladles and spatulas, and a fluorescent tube.
//
// The living room (frames 29 to 35): brown panelled walls with small yellow and blue lamps let into
// them; the entry platform inside the round door, its gold-brass tube rail, and four steps down at
// its starboard end to the main floor of grey-blue tiles; two yellow three-seat couches in grey
// shells facing each other across the long grey steel box table, a yellow armchair at its aft end
// facing the tall dark-grey TV at its fore end, the TV's back to the door; built-in grey cabinets
// along both side walls, Jet's bonsai on the port one. Over the aft wall the gallery: a wooden stair
// with mustard rails rising to port to a landing with a wooden rail, and on the landing the
// octagonal hatch with its three-spoked wheel door and the round lamp over it. One warm pool of light
// over the couches, deep shadow round it, and a teal spill at the platform's starboard end.
//
// Controls: the couch (sit, stretched out as Spike lies on it), the bonsai (Jet's shears take one
// of eight sprigs in a fixed order onto the tray; the ninth click finds them grown back), the TV
// (static, then the next of three bounty programme cards laid out as frame 45, then off) and the
// stove (a blowtorch-blue flame under the wok, steam off it, and the kitchen's second lamp). Every
// name and figure on the cards is made up, and the portrait on them is an empty silhouette frame.
//
// Everything is in the room's coordinates (plan.js).
import { THREE, std, basic, text, fitFont, glow } from '../../../storyboard/rig.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, PLATFORM, LOUNGE, GALLERY, COUCH, NOSE, livingStairY, galleryStairY } from './plan.js';
import { LAMPS, FACE, hash, bin, quad, block, cube, rod, pipe, meshes, hitBox, plate, wall, roundDoorway, ring, spokes, pipeRun, painted, grime, weep, lamp, fill, gate, surfaces, merge } from './kit.js';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const ease = (p) => {
  const q = clamp(p);
  return q * q * (3 - 2 * q);
};
const span = (p, a, b) => ease((p - a) / (b - a));
const mix = (a, b, f) => a + (b - a) * f;
const mixed = (a, b, f) => a.map((v, i) => mix(v, b[i], f));

///////////////
// Measures
///////////////

const P = LAYOUT.pathway;
const RD = LAYOUT.round;
const KD = LAYOUT.kitchenDoor;
const K = LAYOUT.kitchen;
const V = LAYOUT.living;
const LS = LAYOUT.livingStair;
const GS = LAYOUT.galleryStair;
const GL = LAYOUT.gallery;
const HT = LAYOUT.hatch;
const T = LAYOUT.table;
const BONSAI = LAYOUT.bonsai;
const [POOL, ROUND_LAMP, TEAL] = LAYOUT.livingLamps;
const [TUBE_LAMP, FLAME_LAMP] = LAYOUT.kitchenLamps;

const F = LOUNGE;            // the living room's main floor
const KF = PLATFORM;         // the pathway's floor, the kitchen's and the platform's
const CEIL = V.ceiling;      // the living room's ceiling, over both its floors
const KCEIL = K.ceiling;     // the kitchen's
const LIP = V.edge - NOSE;   // the platform's nosed edge, where its face drops to the main floor
const SPIN = 0.25;           // how fast the pathway's hoops turn out in space, rad/s

// The pathway's tube: its skin drawn over the arc that stands above the floor, in FACETS flat
// strips from SKIN[0] round over the top to SKIN[1] (an angle about the axis, 0 toward port). Its
// port wall gives way, for COLLAR.z, to a flat panel at the floor's edge with the kitchen's round
// door cut in it: the first COLLAR facets are left off there. A hoop stands every P.hoops but where
// the panel is.
const ARC = Math.asin(P.axis / P.r);
const SKIN = [-ARC, PI + ARC];
const FACETS = 18;
const facet = (k) => SKIN[0] + ((SKIN[1] - SKIN[0]) * k) / FACETS;
const onTube = (a, r, z) => [P.x + Math.cos(a) * r, P.axis + Math.sin(a) * r, z];
const COLLAR = { x: P.x + P.walk, z: [KD.z - 1.45, KD.z + 1.45], high: 2.42 };
COLLAR.facets = Array.from({ length: FACETS }, (_, k) => k).filter((k) => facet(k) < PI / 4).length;
const inCollar = (z, by = 0) => z > COLLAR.z[0] - by && z < COLLAR.z[1] + by;
const HOOPS = Array.from({ length: Math.round((P.fore - P.aft) / P.hoops) }, (_, i) => P.fore - P.hoops * (i + 0.5));
const STANDING = HOOPS.filter((z) => !inCollar(z, 0.2));

// The TV: the tall dark-grey set, its screen on its aft face (frames 29, 34), 4 by 3.
const TV = { x: LAYOUT.tv.at[0], z: LAYOUT.tv.at[1], wide: LAYOUT.tv.half[0] * 2, deep: LAYOUT.tv.half[1] * 2, tall: LAYOUT.tv.tall };
const SCREEN = { w: 0.62, h: 0.465, x: TV.x, y: F + 0.84, z: TV.z - TV.deep / 2 - 0.013 };

// The gallery: its stair's open side, the landing's front edge and its rail, the hatch's middle.
const STAIR_SIDE = GS.z[0] + 0.05;   // the stair's rail and stringer, half way between the lounge's walk and the stair's
const LANDING_EDGE = GL.z[0] + 0.1;  // the landing's front edge, under its rail
const CORNER = GS.head - 0.15;       // where the stair's rail turns along the landing's front
const HATCH = [HT.at[0], HT.at[1] + HT.tall / 2 + 0.05, HT.at[2]];

export const AREAS = PLAN_AREAS.living;
export const DOORWAYS = PLAN_DOORWAYS.living;

///////////////
// Small makers
///////////////

// Any geometry of three.js, placed, turned and scaled, put into a heap of triangles; `frame`, a
// matrix, carries the piece on from there (a couch built about its own middle).
const placing = new THREE.Matrix4();
const turning = new THREE.Quaternion();
const euler = new THREE.Euler();
function put(into, geometry, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], frame = null) {
  const shape = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  placing.compose(new THREE.Vector3(...at), turning.setFromEuler(euler.set(...turn)), new THREE.Vector3(...scale));
  shape.applyMatrix4(placing);
  if (frame) shape.applyMatrix4(frame);
  into.position.push(...shape.attributes.position.array);
  into.normal.push(...shape.attributes.normal.array);
  into.uv.push(...shape.attributes.uv.array);
  shape.dispose();
  geometry.dispose();
}

// A matrix that stands a piece built about its own middle at `at`, turned `yaw` about y: its own +z
// comes round to face the way it looks.
const frameAt = (at, yaw) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(1, 1, 1));

// A box `w` by `h` by `d` with its edges rounded by `r`: a cushion, a set's case, a fridge.
function cushion(w, h, d, r = Math.min(w, h, d) * 0.3) {
  const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4);
  const half = [w / 2, h / 2, d / 2];
  const rr = Math.min(r, ...half.map((v) => v * 0.98));
  const inner = half.map((v) => v - rr);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 1) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c, d) => {
      const a = Math.abs(c / half[d]);
      return Math.sign(c) * (a > 0.75 ? half[d] : a > 0.25 ? inner[d] : 0);
    });
    const c = v.map((x, d) => clamp(x, -inner[d], inner[d]));
    const dv = v.map((x, d) => x - c[d]);
    const len = Math.hypot(...dv);
    if (len > 1e-6) {
      const u = dv.map((x) => x / len);
      p.setXYZ(i, c[0] + u[0] * rr, c[1] + u[1] * rr, c[2] + u[2] * rr);
      n.setXYZ(i, ...u);
    } else {
      p.setXYZ(i, ...v);
    }
  }
  return g;
}

// A turned shape from [radius, height] points, bottom up, `sides` round.
const lathe = (points, sides = 16) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides);

// A round blob `size` across each way about `at`: a foliage pad, a pepper.
const ovoid = (into, at, size, turn = [0, 0, 0], seg = [12, 8], frame = null) => put(into, new THREE.SphereGeometry(1, seg[0], seg[1]), at, turn, size, frame);

// A flat sheet in a plane: the outline [[a, b], ...] with holes, each point put in the room by
// `place(a, b)`, facing `normal`.
function sheet(into, outline, holes, place, normal) {
  const shape = new THREE.Shape(outline.map(([a, b]) => new THREE.Vector2(a, b)));
  for (const hole of holes) shape.holes.push(new THREE.Path(hole.map(([a, b]) => new THREE.Vector2(a, b))));
  const geometry = new THREE.ShapeGeometry(shape, 1);
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  for (let i = 0; i < index.length; i += 3) {
    const flat = [index[i], index[i + 1], index[i + 2]].map((k) => [p.getX(k), p.getY(k)]);
    const tri = flat.map(([a, b]) => place(a, b));
    const e1 = tri[1].map((v, d) => v - tri[0][d]);
    const e2 = tri[2].map((v, d) => v - tri[0][d]);
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const order = c[0] * normal[0] + c[1] * normal[1] + c[2] * normal[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...tri[k]);
      into.normal.push(...normal);
      into.uv.push(flat[k][0], flat[k][1]);
    }
  }
  geometry.dispose();
}

// A circle of `sides` points about [ca, cb], as [a, b], starting at `from`.
const circle = (r, sides = 32, ca = 0, cb = 0, from = 0) => Array.from({ length: sides }, (_, i) => [ca + r * Math.cos(from + (i / sides) * TAU), cb + r * Math.sin(from + (i / sides) * TAU)]);

// An upright prism on a floor plan of [x, z] corners, from y0 to y1: its sides and its top, no foot.
function prism(into, points, y0, y1) {
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const out = [b[1] - a[1], 0, -(b[0] - a[0])];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const middle = points.reduce((s, p) => [s[0] + p[0] / points.length, s[1] + p[1] / points.length], [0, 0]);
    const facing = out[0] * (mid[0] - middle[0]) + out[2] * (mid[1] - middle[1]) >= 0 ? out : out.map((v) => -v);
    quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], facing);
  }
  plate(into, points, y1, 1);
}

// The four corners of a box in plan, for plate().
const box4 = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

///////////////
// Materials
///////////////

// One metre of the pathway's wall: blue-grey plates, their seams, rivets along them, grime low.
function tubePanel(pen, w, h) {
  pen.fillStyle = '#5A7494';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4E6788';
  pen.fillRect(0, 0, w, h / 2);
  pen.fillStyle = 'rgba(10, 16, 26, 0.75)';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.fillRect(0, h / 2 - 1, w, 2);
  pen.fillStyle = 'rgba(210, 224, 240, 0.35)';
  for (let k = 0; k < 8; k += 1) {
    pen.beginPath();
    pen.arc(8 + (k * w) / 8, 8, 2, 0, TAU);
    pen.arc(8, 8 + (k * h) / 8, 2, 0, TAU);
    pen.fill();
  }
  grime(pen, w, h, 0.6, 6, 29);
}

// The pathway's centre channel: a dark slot with steel bars across it.
function channelGrille(pen, w, h) {
  pen.fillStyle = '#101317';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#4A525A';
  for (let y = 0; y < h; y += h / 10) pen.fillRect(0, y, w, h / 22);
}

// One metre of the living room's floor: grey-blue tiles half a metre square, dark grout, each tile
// a little lighter or darker, scuffs.
function floorTiles(pen, w, h) {
  pen.fillStyle = '#3A434C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i += 1) {
    for (let j = 0; j < 2; j += 1) {
      const v = Math.round(92 + 12 * hash(i * 7 + j * 3 + 11));
      pen.fillStyle = `rgb(${v - 8}, ${v + 4}, ${v + 18})`;
      pen.fillRect(i * w / 2 + 2, j * h / 2 + 2, w / 2 - 4, h / 2 - 4);
    }
  }
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(26, 30, 36, 0.18)' : 'rgba(220, 230, 240, 0.1)';
    pen.fillRect(w * hash(i + 501), h * hash(i + 607), 2 + 10 * hash(i + 703), 1.2);
  }
  grime(pen, w, h, 0, 3, 71);
}

// Two metres of the living room's wall: brown, two tall panels with cut corners and dark seams,
// rivets along the seams, rust weeping from the top, grime low.
function brownPanels(pen, w, h) {
  pen.fillStyle = '#47301F';
  pen.fillRect(0, 0, w, h);
  for (const [x0, x1] of [[0.04, 0.48], [0.52, 0.96]]) {
    const [a, b, c, d] = [x0 * w, x1 * w, 0.06 * h, 0.94 * h];
    const k = 0.07 * w;
    pen.beginPath();
    pen.moveTo(a + k, c);
    pen.lineTo(b - k, c);
    pen.lineTo(b, c + k);
    pen.lineTo(b, d - k);
    pen.lineTo(b - k, d);
    pen.lineTo(a + k, d);
    pen.lineTo(a, d - k);
    pen.lineTo(a, c + k);
    pen.closePath();
    pen.fillStyle = '#56392A';
    pen.fill();
    pen.lineWidth = 5;
    pen.strokeStyle = 'rgba(20, 12, 8, 0.85)';
    pen.stroke();
    pen.lineWidth = 2;
    pen.strokeStyle = 'rgba(170, 120, 80, 0.22)';
    pen.stroke();
  }
  pen.fillStyle = 'rgba(18, 12, 8, 0.85)';
  pen.fillRect(0, 0, w, 4);
  pen.fillRect(0, 0, 4, h);
  pen.fillStyle = 'rgba(200, 170, 140, 0.25)';
  for (let k = 0; k < 10; k += 1) {
    pen.beginPath();
    pen.arc(10, 10 + (k * h) / 10, 2.4, 0, TAU);
    pen.arc(10 + (k * w) / 10, 10, 2.4, 0, TAU);
    pen.fill();
  }
  weep(pen, w, h, 4, 13);
  grime(pen, w, h, 0.65, 10, 37);
}

// One metre of the kitchen's wall: white tiles a quarter metre square, grey grout, a few chipped,
// grime low.
function whiteTiles(pen, w, h) {
  pen.fillStyle = '#8C8A82';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const v = Math.round(206 + 14 * hash(i * 5 + j * 13 + 3));
      pen.fillStyle = `rgb(${v}, ${v - 2}, ${v - 8})`;
      pen.fillRect(i * w / 4 + 1.5, j * h / 4 + 1.5, w / 4 - 3, h / 4 - 3);
    }
  }
  grime(pen, w, h, 0.7, 6, 91);
}

let made = null;
function materials() {
  if (made) return made;
  const s = surfaces();
  const panels = painted(brownPanels, [256, 256], { rough: 0.8, metal: 0.08, bump: 0.006 });
  panels.map.repeat.set(0.5, 0.5);  // one canvas over two metres of wall
  made = {
    ...s,
    tubeSkin: painted(tubePanel, [128, 128], { rough: 0.6, metal: 0.35, bump: 0.005 }),
    channel: painted(channelGrille, [64, 64], { rough: 0.6, metal: 0.5, metre: true }),
    tiles: painted(floorTiles, [128, 128], { rough: 0.7, metal: 0.1, bump: 0.006, metre: true }),
    panels,
    kitchenTile: painted(whiteTiles, [128, 128], { rough: 0.45, metal: 0.05, metre: true }),
    roundFrame: std('#6F6C44', { rough: 0.6, metal: 0.35 }),
    ceiling: std('#2A2420', { rough: 0.9, metal: 0.1 }),
    beam: std('#3B2C21', { rough: 0.8, metal: 0.1 }),
    trim: std('#3F2B1F', { rough: 0.8, metal: 0.05 }),
    shell: std('#5E636C', { rough: 0.6, metal: 0.3 }),
    tvGrey: std('#6A6F78', { rough: 0.55, metal: 0.3 }),
    tableGrey: std('#8A8E90', { rough: 0.5, metal: 0.35 }),
    doorBlue: std('#8090A2', { rough: 0.5, metal: 0.4 }),
    brass: std('#D2A846', { rough: 0.35, metal: 0.25, emissive: '#B88A30', ei: 0.22 }),
    step: std('#4A4C4E', { rough: 0.7, metal: 0.35 }),
    doorDark: std('#3C4146', { rough: 0.55, metal: 0.4 }),
    cabTop: std('#575A5E', { rough: 0.5, metal: 0.35 }),
    kitchenCeiling: std('#B8B6AE', { rough: 0.8, metal: 0.1 }),
    dark: std('#24282A', { rough: 0.6, metal: 0.45 }),
    chrome: std('#B9BFBC', { rough: 0.28, metal: 0.75 }),
    black: std('#151515', { rough: 0.55, metal: 0.1 }),
    rubber: std('#1A1A1A', { rough: 0.9 }),
    red: std('#B2302A', { rough: 0.55, metal: 0.2 }),
    leaf: std('#3D5C2A', { rough: 0.9 }),
    leafLight: std('#5E8A38', { rough: 0.9 }),
    bark: std('#5B4431', { rough: 0.9 }),
    soil: std('#3A2E20', { rough: 1 }),
    tray: std('#3B2A1E', { rough: 0.7 }),
    paper: std('#E4DED0', { rough: 0.9 }),
    cardBack: std('#A8352E', { rough: 0.85 }),
    mug: std('#CBC6B6', { rough: 0.45, metal: 0.05 }),
    ashtray: std('#9A6A2E', { rough: 0.3, metal: 0.1 }),
    butt: std('#E9E4D8', { rough: 0.8 }),
    fridge: std('#E2E0D8', { rough: 0.5, metal: 0.15 }),
    formica: std('#BDB49A', { rough: 0.55, metal: 0.05 }),
    vinyl: std('#A8352A', { rough: 0.6, metal: 0.05 }),
    seat: std('#A9C8B4', { rough: 0.85 }),
    pepperGreen: std('#3C8B2A', { rough: 0.35, metal: 0.05 }),
    pepperRed: std('#BC261A', { rough: 0.35, metal: 0.05 }),
    stem: std('#56722E', { rough: 0.8 }),
    plateWhite: std('#E8E4D8', { rough: 0.4, metal: 0.05 }),
    grate: std('#2A2D2C', { rough: 0.5, metal: 0.6 }),
    cans: std('#9C3D2C', { rough: 0.5, metal: 0.4 }),
    jar: std('#C9A65A', { rough: 0.4, metal: 0.05 }),
    blue: std('#3D5F86', { rough: 0.5, metal: 0.3 }),
    lampYellow: basic('#FFD36A'),
    lampBlue: basic('#8CC4FF'),
    tealGlow: basic('#6FE6D2'),
    roundGlow: basic('#E4F0FF'),
    warmBulb: basic('#FFE2A8'),
    tubeGlow: basic('#F2F8EC'),
    pilot: basic('#5E9CFF'),
  };
  return made;
}

// A heap for each of `names`.
const heaps = (names) => Object.fromEntries(names.map((name) => [name, bin()]));

// What a group holds now, in triangles.
function triangles(root) {
  let count = 0;
  root.traverse((child) => {
    if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
}

///////////////
// The pathway
///////////////

// The skin of the tube over the arc above the floor, facing in, in strips between the hoops; the
// panel's run of the port wall left off.
function tubeSkin(into) {
  const cuts = [...new Set([P.fore, ...HOOPS, ...COLLAR.z, P.aft])].sort((a, b) => b - a);
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const [z0, z1] = [cuts[i], cuts[i + 1]];
    for (let k = 0; k < FACETS; k += 1) {
      if (k < COLLAR.facets && inCollar((z0 + z1) / 2)) continue;
      const [a0, a1] = [facet(k), facet(k + 1)];
      const n = (a) => [-Math.cos(a), -Math.sin(a), 0];
      const [u0, u1] = [a0 * P.r, a1 * P.r];
      quad(into, [onTube(a0, P.r, z0), onTube(a1, P.r, z0), onTube(a1, P.r, z1), onTube(a0, P.r, z1)], n((a0 + a1) / 2), [[u0, z0], [u1, z0], [u1, z1], [u0, z1]], [n(a0), n(a1), n(a1), n(a0)]);
    }
  }
}

// A bulkhead closing an end of the tube round its round door, at z, facing `facing` along z.
function bulkhead(into, z, facing) {
  const outline = circle(P.r + 0.03, 36, P.x, P.axis);
  const hole = circle(RD.r, 20, P.x, RD.y).map(([a, b]) => [a, Math.max(KF - 0.6, b)]);
  sheet(into, outline, [hole], (a, b) => [a, b, z], [0, 0, facing]);
}

function pathway(zone, M) {
  const b = heaps(['tubeSkin', 'plate', 'channel', 'step', 'dark', 'pipe', 'clamp', 'rubber', 'roundFrame', 'hatchGrey', 'tubeLight', 'sill']);
  tubeSkin(b.tubeSkin);
  bulkhead(b.hatchGrey, P.fore - 0.02, -1);
  bulkhead(b.hatchGrey, P.aft + 0.02, 1);

  // The floor: grey plate either side of the channel, out to the skin, and in the panel's run only
  // to the panel; the channel sunk between them; a sill over each door's threshold.
  const [cz0, cz1] = COLLAR.z;
  const out = P.walk + 0.01;
  plate(b.plate, [[P.x - out, P.fore], [P.x - 0.08, P.fore], [P.x - 0.08, P.aft], [P.x - out, P.aft]], KF, 1);
  plate(b.plate, [[P.x + 0.08, P.fore], [P.x + out, P.fore], [P.x + out, cz1], [COLLAR.x, cz1], [COLLAR.x, cz0], [P.x + out, cz0], [P.x + out, P.aft], [P.x + 0.08, P.aft]], KF, 1);
  plate(b.channel, box4(P.x - 0.08, P.x + 0.08, P.fore, P.aft), KF - 0.025, 1);
  wall(b.step, { across: 'x', at: P.x - 0.08, from: P.aft, to: P.fore, low: KF - 0.025, high: KF, facing: 1 });
  wall(b.step, { across: 'x', at: P.x + 0.08, from: P.aft, to: P.fore, low: KF - 0.025, high: KF, facing: -1 });
  for (const z of [P.fore + 0.2, P.aft - 0.2]) cube(b.sill, RD.r * 1.2, 0.02, 0.62, P.x, KF + 0.01, z + (z > P.fore ? -0.29 : 0.29) * 0, ['-v']);

  // The kitchen's door: the flat panel with the round door cut in it and its olive ring, the collar
  // through to the kitchen's wall, and the flat sill along its foot.
  roundDoorway(b.hatchGrey, b.roundFrame, { across: 'x', at: COLLAR.x, from: cz0, to: cz1, low: KF, high: COLLAR.high, facing: -1, mid: KD.z, y: RD.y, r: RD.r });
  const sides = 20;
  for (let k = 0; k < sides; k += 1) {
    const [p0, p1] = [k, k + 1].map((i) => {
      const a = (i / sides) * TAU;
      return [KD.z + Math.cos(a) * RD.r, Math.max(KF, RD.y + Math.sin(a) * RD.r)];
    });
    if (p0[1] <= KF + 1e-6 && p1[1] <= KF + 1e-6) continue;
    const middle = [(p0[0] + p1[0]) / 2 - KD.z, (p0[1] + p1[1]) / 2 - RD.y];
    quad(b.hatchGrey, [[COLLAR.x, p0[1], p0[0]], [K.x[0], p0[1], p0[0]], [K.x[0], p1[1], p1[0]], [COLLAR.x, p1[1], p1[0]]], [0, -middle[1], -middle[0]]);
  }
  plate(b.plate, box4(COLLAR.x, K.x[0], KD.z - 0.75, KD.z + 0.75), KF, 1);

  // A rod along each side at shoulder height, braced to the wall at every hoop with a pair of struts
  // that meet on it (frame 37), the port one broken by the kitchen's door.
  for (const a of [1.0, PI - 1.0]) {
    const runs = a < PI / 2 ? [[P.fore - 0.05, cz1 - 0.05], [cz0 + 0.05, P.aft + 0.05]] : [[P.fore - 0.05, P.aft + 0.05]];
    for (const [z0, z1] of runs) rod(b.dark, onTube(a, 1.36, z0), onTube(a, 1.36, z1), 0.026, 6);
    for (const z of STANDING) for (const s of [-1, 1]) rod(b.dark, onTube(a + 0.05, P.r - 0.03, z + s * 0.28), onTube(a, 1.36, z), 0.014, 4);
  }
  // The pipe low along the starboard wall, on brackets, a six-sided collar between each pair of hoops.
  const low = PI + 0.42;
  rod(b.pipe, onTube(low, 1.33, P.fore - 0.05), onTube(low, 1.33, P.aft + 0.05), 0.06, 8);
  for (let i = 0; i < HOOPS.length - 1; i += 1) {
    const z = (HOOPS[i] + HOOPS[i + 1]) / 2;
    rod(b.clamp, onTube(low, 1.33, z - 0.07), onTube(low, 1.33, z + 0.07), 0.085, 6);
    rod(b.clamp, onTube(low, 1.38, z), onTube(low, P.r - 0.02, z), 0.02, 4);
  }
  // Cables slung overhead from hoop to hoop.
  for (const a of [PI / 2 - 0.16, PI / 2 + 0.2]) {
    const points = [];
    for (let z = P.fore - 0.05; z > P.aft; z -= 0.5) points.push(onTube(a, Math.abs(((z - P.fore) % 1 + 1) % 1 - 0.5) < 0.25 ? 1.36 : 1.26, z));
    pipe(b.rubber, points, 0.022, 3);
  }
  // The white light slits in the walls, one each side of every bay, one high and the next low.
  for (let i = 0; i < HOOPS.length - 1; i += 1) {
    const z = (HOOPS[i] + HOOPS[i + 1]) / 2;
    const lift = i % 2 ? 0.28 : -0.05;
    for (const a of [-0.1 + lift, PI + 0.1 - lift]) {
      if (Math.cos(a) > 0 && inCollar(z, 0.2)) continue;
      const c = onTube(a, P.r - 0.03, z);
      const t = [-Math.sin(a), Math.cos(a), 0];
      const corner = (s, u) => [c[0] + t[0] * s * 0.1, c[1] + t[1] * s * 0.1, c[2] + u * 0.028];
      quad(b.tubeLight, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], [-Math.cos(a), -Math.sin(a), 0]);
    }
  }
  meshes(zone, b, M, 'pathway');

  // The hoops, dark and ribbed, in one group about the axis, which turns in space.
  const spin = new THREE.Group();
  spin.position.set(P.x, P.axis, 0);
  spin.name = 'bebop-pathway-hoops';
  zone.add(spin);
  const h = heaps(['tube']);
  for (const z of STANDING) {
    ring(h.tube, [0, 0, z], [[1, 0, 0], [0, 1, 0]], P.r - 0.1, { thick: 0.2, deep: 0.14, sides: 20 });
    for (let j = 0; j < 10; j += 1) {
      const a = ((j + 0.25) / 10) * TAU;
      block(h.tube, [Math.cos(a) * (P.r - 0.23), Math.sin(a) * (P.r - 0.23), z], [[-Math.sin(a), Math.cos(a), 0], [Math.cos(a), Math.sin(a), 0], [0, 0, 1]], [0.07, 0.035, 0.1], ['+v']);
    }
  }
  meshes(spin, h, M, 'pathway-hoops');

  const light = lamp(zone, [P.x, P.axis + 1.0, (P.fore + P.aft) / 2], LAMPS.blue, { power: 3.2, reach: 9, decay: 1.3 });
  return { group: spin, speed: 0, light };
}

///////////////
// The kitchen
///////////////

function kitchen(zone, M) {
  const b = heaps(['plate', 'kitchenCeiling', 'kitchenTile', 'roundFrame', 'pipe', 'clamp', 'range', 'grate', 'chrome', 'dark', 'black', 'counter', 'steel', 'cabinet', 'fridge', 'formica', 'vinyl', 'seat', 'plateWhite', 'pepperGreen', 'pepperRed', 'stem', 'brass', 'tubeGlow', 'pilot', 'cans', 'jar', 'blue', 'wood', 'rubber', 'red', 'paper']);
  const [x0, x1] = K.x;
  const [zf, za] = K.z;
  plate(b.plate, box4(x0, x1, zf, za), KF, 1);
  plate(b.kitchenCeiling, box4(x0, x1, zf, za), KCEIL, -1);
  wall(b.kitchenTile, { across: 'z', at: zf, from: x0, to: x1, low: KF, high: KCEIL, facing: -1 });
  wall(b.kitchenTile, { across: 'z', at: za, from: x0, to: x1, low: KF, high: KCEIL, facing: 1 });
  wall(b.kitchenTile, { across: 'x', at: x1, from: za, to: zf, low: KF, high: KCEIL, facing: -1 });
  roundDoorway(b.kitchenTile, b.roundFrame, { across: 'x', at: x0, from: za, to: zf, low: KF, high: KCEIL, facing: 1, mid: KD.z, y: RD.y, r: RD.r });
  // A steel skirting round the foot of the walls, and cold pipes along the fore wall's head.
  cube(b.steel, x1 - x0, 0.1, 0.02, (x0 + x1) / 2, KF + 0.05, zf - 0.01, ['+w', '-v']);
  cube(b.steel, 0.02, 0.1, zf - za, x1 - 0.01, KF + 0.05, (zf + za) / 2, ['+u', '-v']);
  pipeRun(b.pipe, b.clamp, [[x0 + 0.05, KCEIL - 0.12, zf - 0.14], [x1 - 0.12, KCEIL - 0.12, zf - 0.14], [x1 - 0.12, KCEIL - 0.12, za + 0.14]], 0.05, { every: 1.2, reach: 0.07, toward: [0, 1, 0], sides: 8 });

  // The range against the aft wall: its dark body, the oven door and its handle, knobs, the grate,
  // two small burners and the big blowtorch ring in the middle; the domed hood over it.
  const R = LAYOUT.stove;
  const top = KF + 0.86;
  const front = R.at[1] + R.half[1];
  cube(b.range, R.half[0] * 2, 0.86, R.half[1] * 2, R.at[0], KF + 0.43, R.at[1], ['-v', '-w']);
  cube(b.dark, R.half[0] * 2 - 0.24, 0.42, 0.01, R.at[0], KF + 0.36, front + 0.005, ['-w']);
  cube(b.pilot, 0.3, 0.03, 0.004, R.at[0], KF + 0.49, front + 0.012, ['-w']);
  rod(b.chrome, [R.at[0] - 0.45, KF + 0.62, front + 0.05], [R.at[0] + 0.45, KF + 0.62, front + 0.05], 0.012, 6);
  for (const dx of [-0.45, 0.45]) rod(b.chrome, [R.at[0] + dx, KF + 0.62, front], [R.at[0] + dx, KF + 0.62, front + 0.05], 0.008, 4);
  for (let i = 0; i < 5; i += 1) put(b.chrome, new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), [R.at[0] - 0.5 + i * 0.25, KF + 0.76, front + 0.015], [PI / 2, 0, 0]);
  for (let i = 0; i < 6; i += 1) rod(b.grate, [R.at[0] - R.half[0] + 0.05, top + 0.01, R.at[1] - R.half[1] + 0.07 + i * 0.1], [R.at[0] + R.half[0] - 0.05, top + 0.01, R.at[1] - R.half[1] + 0.07 + i * 0.1], 0.007, 4);
  for (const [x, r] of [[R.at[0], 0.12], [R.at[0] - 0.48, 0.075], [R.at[0] + 0.48, 0.075]]) {
    put(b.brass, new THREE.TorusGeometry(r, 0.02, 6, 16), [x, top + 0.025, R.at[1]], [PI / 2, 0, 0]);
    put(b.dark, new THREE.CylinderGeometry(r * 0.5, r * 0.7, 0.05, 10), [x, top, R.at[1]]);
  }
  const hood = [R.at[0], KF + 1.55, za];
  put(b.steel, new THREE.SphereGeometry(1, 18, 6, 0, PI, 0, PI / 2), hood, [0, 0, 0], [R.half[0] + 0.05, 0.6, 0.55]);
  sheet(b.dark, Array.from({ length: 13 }, (_, i) => [Math.cos((i / 12) * PI) * (R.half[0] + 0.05), Math.sin((i / 12) * PI) * 0.55]), [], (a, c) => [hood[0] + a, hood[1] - 0.001, hood[2] + c], [0, -1, 0]);
  cube(b.dark, 0.5, 0.02, 0.01, hood[0], hood[1] + 0.32, za + 0.49, ['-w']);
  // The wok on the big burner, its handle toward the room and peppers in it; a pot on a small one.
  const wokY = top + 0.07;
  put(b.steel, lathe([[0, 0], [0.08, 0.01], [0.17, 0.05], [0.23, 0.1], [0.225, 0.105], [0.165, 0.058], [0.078, 0.018], [0, 0.008]], 20), [R.at[0], wokY, R.at[1]]);
  rod(b.steel, [R.at[0], wokY + 0.1, R.at[1] + 0.22], [R.at[0], wokY + 0.12, R.at[1] + 0.3], 0.01, 5);
  rod(b.wood, [R.at[0], wokY + 0.12, R.at[1] + 0.3], [R.at[0], wokY + 0.16, R.at[1] + 0.48], 0.018, 6);
  for (let i = 0; i < 9; i += 1) {
    const a = i * 2.3;
    const r = 0.03 + 0.08 * hash(i + 171);
    put(i % 3 ? b.pepperGreen : b.pepperRed, new THREE.BoxGeometry(0.05, 0.008, 0.016), [R.at[0] + Math.cos(a) * r, wokY + 0.022 + 0.01 * hash(i + 173), R.at[1] + Math.sin(a) * r], [0, a, 0.2]);
  }
  put(b.chrome, lathe([[0, 0], [0.11, 0], [0.11, 0.16], [0.103, 0.16], [0.103, 0.006], [0, 0.006]], 16), [R.at[0] - 0.48, top + 0.05, R.at[1]]);
  put(b.dark, lathe([[0, 0.17], [0.115, 0.16], [0.11, 0.17], [0.02, 0.185], [0.02, 0.2], [0, 0.2]], 14), [R.at[0] - 0.48, top + 0.05, R.at[1]]);

  // The steel counter along the port wall: cupboard doors, the top with the sink let into it, a
  // gooseneck tap, a chopping board; cupboards on the wall over it and a shelf of tins and jars.
  const C = LAYOUT.counter;
  const [cx0, cx1] = [C.at[0] - C.half[0], C.at[0] + C.half[0]];
  const [cz0, cz1] = [C.at[1] - C.half[1], C.at[1] + C.half[1]];
  const ctop = KF + 0.9;
  cube(b.counter, x1 - cx0, 0.85, cz1 - cz0, (cx0 + x1) / 2, KF + 0.425, C.at[1], ['-v', '+u']);
  const sink = { z: C.at[1] + 0.3, half: 0.3, x: [cx0 + 0.1, cx1 - 0.08] };
  const slab = (z0, z1, xa = cx0 - 0.02, xb = x1) => cube(b.steel, xb - xa, 0.05, Math.abs(z1 - z0), (xa + xb) / 2, ctop - 0.025, (z0 + z1) / 2, ['+u', '-v']);
  slab(cz1 + 0.02, sink.z + sink.half);
  slab(sink.z - sink.half, cz0 - 0.02);
  slab(sink.z + sink.half, sink.z - sink.half, cx0 - 0.02, sink.x[0]);
  slab(sink.z + sink.half, sink.z - sink.half, sink.x[1], x1);
  const deep = 0.18;
  cube(b.dark, sink.x[1] - sink.x[0], 0.01, sink.half * 2, (sink.x[0] + sink.x[1]) / 2, ctop - deep, sink.z, ['-v']);
  wall(b.steel, { across: 'z', at: sink.z + sink.half, from: sink.x[0], to: sink.x[1], low: ctop - deep, high: ctop, facing: -1 });
  wall(b.steel, { across: 'z', at: sink.z - sink.half, from: sink.x[0], to: sink.x[1], low: ctop - deep, high: ctop, facing: 1 });
  wall(b.steel, { across: 'x', at: sink.x[0], from: sink.z - sink.half, to: sink.z + sink.half, low: ctop - deep, high: ctop, facing: 1 });
  wall(b.steel, { across: 'x', at: sink.x[1], from: sink.z - sink.half, to: sink.z + sink.half, low: ctop - deep, high: ctop, facing: -1 });
  pipe(b.chrome, [[cx1 - 0.04, ctop, sink.z], [cx1 - 0.04, ctop + 0.3, sink.z], [cx1 - 0.12, ctop + 0.36, sink.z], [cx1 - 0.22, ctop + 0.3, sink.z], [cx1 - 0.22, ctop + 0.24, sink.z]], 0.013, 6);
  for (const dz of [-0.1, 0.1]) put(b.red, new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8), [cx1 - 0.05, ctop + 0.03, sink.z + dz]);
  const doors = 5;
  const door = (cz1 - cz0 - 0.1) / doors;
  for (let i = 0; i < doors; i += 1) {
    const z = cz1 - 0.05 - door * (i + 0.5);
    cube(b.dark, 0.006, 0.66, door - 0.05, cx0 - 0.003, KF + 0.45, z, ['+u']);
    rod(b.chrome, [cx0 - 0.03, KF + 0.68, z - 0.1], [cx0 - 0.03, KF + 0.68, z + 0.1], 0.008, 4);
  }
  cube(b.wood, 0.34, 0.025, 0.46, C.at[0] - 0.05, ctop + 0.012, cz0 + 0.45, ['-v']);
  cube(b.steel, 0.03, 0.006, 0.26, C.at[0] - 0.12, ctop + 0.028, cz0 + 0.5, ['-v']);
  cube(b.black, 0.03, 0.014, 0.1, C.at[0] - 0.12, ctop + 0.03, cz0 + 0.68, ['-v']);
  for (let i = 0; i < 3; i += 1) ovoid(i ? b.pepperGreen : b.pepperRed, [C.at[0] + 0.05 - 0.04 * i, ctop + 0.04, cz0 + 0.35 + 0.07 * i], [0.03, 0.012, 0.03], [0, 0, 0], [8, 3]);
  // The wall cupboards and the shelf under them.
  const [ux0, uy0, uy1] = [x1 - 0.34, KF + 1.55, KF + 2.25];
  cube(b.cabinet, x1 - ux0, uy1 - uy0, cz1 - cz0 - 0.4, (ux0 + x1) / 2, (uy0 + uy1) / 2, C.at[1] - 0.2, ['+u']);
  for (let i = 0; i < 4; i += 1) {
    const z = cz1 - 0.2 - ((cz1 - cz0 - 0.4) * (i + 0.5)) / 4;
    cube(b.dark, 0.006, uy1 - uy0 - 0.08, 0.012, ux0 - 0.003, (uy0 + uy1) / 2, z - (cz1 - cz0 - 0.4) / 8, ['+u']);
    rod(b.chrome, [ux0 - 0.025, uy0 + 0.08, z - 0.05], [ux0 - 0.025, uy0 + 0.08, z + 0.05], 0.007, 4);
  }
  const shelfY = KF + 1.3;
  cube(b.steel, 0.24, 0.025, cz1 - cz0 - 0.6, x1 - 0.12, shelfY, C.at[1] - 0.2, ['+u']);
  for (let i = 0; i < 9; i += 1) {
    const z = cz1 - 0.5 - i * 0.28;
    const tall = 0.1 + 0.07 * hash(i + 191);
    const kind = i % 3;
    put(kind === 0 ? b.cans : kind === 1 ? b.jar : b.blue, new THREE.CylinderGeometry(0.04, 0.04, tall, 10), [x1 - 0.13, shelfY + 0.012 + tall / 2, z]);
  }

  // The white fridge in the starboard aft corner: rounded, its two doors and their handles, a few
  // magnets and a note.
  const FR = LAYOUT.fridge;
  const fh = 1.75;
  put(b.fridge, cushion(FR.half[0] * 2, fh, FR.half[1] * 2, 0.06), [FR.at[0], KF + fh / 2, FR.at[1]]);
  const ff = FR.at[1] + FR.half[1];
  cube(b.dark, FR.half[0] * 2 - 0.1, 0.012, 0.01, FR.at[0], KF + 1.2, ff + 0.002, ['-w']);
  for (const [y0, y1] of [[KF + 1.3, KF + 1.6], [KF + 0.4, KF + 1.05]]) {
    rod(b.chrome, [FR.at[0] + 0.3, y0, ff + 0.05], [FR.at[0] + 0.3, y1, ff + 0.05], 0.013, 6);
    for (const y of [y0, y1]) rod(b.chrome, [FR.at[0] + 0.3, y, ff], [FR.at[0] + 0.3, y, ff + 0.05], 0.008, 4);
  }
  for (let i = 0; i < 4; i += 1) cube(i % 2 ? b.red : b.blue, 0.05, 0.05, 0.012, FR.at[0] - 0.2 + 0.11 * i, KF + 1.45 + 0.08 * hash(i + 201), ff + 0.006, ['-w']);
  cube(b.paper, 0.14, 0.18, 0.004, FR.at[0] - 0.12, KF + 1.36, ff + 0.004, ['-w']);
  cube(b.black, FR.half[0] * 2 - 0.08, 0.06, 0.02, FR.at[0], KF + 0.05, ff + 0.01, ['-v', '-w']);

  // The small table, a diner chair of chrome and red vinyl each side of it, and the plate of bell
  // peppers, green and red, lobed, each with its stem.
  const KT = LAYOUT.kitchenTable;
  const tY = KF + 0.74;
  cube(b.formica, KT.half[0] * 2, 0.035, KT.half[1] * 2, KT.at[0], tY - 0.017, KT.at[1]);
  cube(b.chrome, KT.half[0] * 2 + 0.01, 0.025, KT.half[1] * 2 + 0.01, KT.at[0], tY - 0.045, KT.at[1], ['+v', '-v']);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(b.chrome, [KT.at[0] + sx * (KT.half[0] - 0.06), KF, KT.at[1] + sz * (KT.half[1] - 0.06)], [KT.at[0] + sx * (KT.half[0] - 0.06), tY - 0.05, KT.at[1] + sz * (KT.half[1] - 0.06)], 0.016, 6);
  const one = [1, 1, 1];
  for (const s of [-1, 1]) {
    const diner = frameAt([KT.at[0] + s * (KT.half[0] + 0.24), KF, KT.at[1] + s * 0.06], s * -PI / 2 + 0.1 * s);
    put(b.vinyl, cushion(0.42, 0.07, 0.42, 0.03), [0, 0.46, 0], [0, 0, 0], one, diner);
    put(b.vinyl, cushion(0.4, 0.26, 0.06, 0.03), [0, 0.8, -0.19], [-0.1, 0, 0], one, diner);
    for (const sx of [-1, 1]) {
      put(b.chrome, new THREE.CylinderGeometry(0.012, 0.012, 0.92, 6), [sx * 0.18, 0.46, -0.19], [-0.06, 0, 0], one, diner);
      put(b.chrome, new THREE.CylinderGeometry(0.012, 0.012, 0.43, 6), [sx * 0.18, 0.215, 0.17], [0, 0, 0], one, diner);
    }
  }
  const dish = [KT.at[0] + 0.05, tY, KT.at[1] + 0.05];
  put(b.plateWhite, lathe([[0, 0], [0.09, 0], [0.15, 0.018], [0.145, 0.022], [0.088, 0.008], [0, 0.008]], 18), dish);
  const peppers = [[0, 0, 0, 1], [0.07, 0.02, 0.04, 0], [-0.06, 0.03, 0.05, 1], [0.03, -0.07, 0.03, 0], [-0.05, -0.05, 0.1, 1], [0.01, 0.0, 0.0, 0]];
  peppers.forEach(([dx, dz, tilt, green], i) => {
    const g = new THREE.SphereGeometry(1, 10, 7);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k += 1) {
      const [x, y, z] = [p.getX(k), p.getY(k), p.getZ(k)];
      const lobe = 1 + 0.13 * Math.cos(4 * Math.atan2(z, x)) * (1 - Math.abs(y) * 0.6);
      const taper = y < 0 ? 1 + y * 0.25 : 1;
      p.setXYZ(k, x * lobe * taper, y, z * lobe * taper);
    }
    g.computeVertexNormals();
    const at = [dish[0] + dx, dish[1] + (i === 5 ? 0.11 : 0.058), dish[2] + dz];
    put(green ? b.pepperGreen : b.pepperRed, g, at, [tilt, i, tilt * 0.5], [0.045, 0.05, 0.045]);
    put(b.stem, new THREE.CylinderGeometry(0.006, 0.01, 0.03, 5), [at[0], at[1] + 0.06, at[2]], [tilt * 0.5, 0, 0.3]);
  });

  // The rail of ladles and spatulas on the aft wall, port of the hood.
  const railZ = za + 0.07;
  const [rx0, rx1] = [R.at[0] + R.half[0] + 0.25, cx0 - 0.1];
  const railY = KF + 1.55;
  rod(b.chrome, [rx0, railY, railZ], [rx1, railY, railZ], 0.012, 6);
  for (const x of [rx0 + 0.03, rx1 - 0.03]) rod(b.chrome, [x, railY, railZ], [x, railY, za], 0.01, 4);
  for (let i = 0; i < 4; i += 1) {
    const x = rx0 + 0.1 + i * ((rx1 - rx0 - 0.2) / 3);
    const long = 0.26 + 0.06 * hash(i + 221);
    rod(i % 2 ? b.black : b.wood, [x, railY - 0.01, railZ], [x, railY - long, railZ], 0.009, 5);
    const end = railY - long;
    if (i % 2) put(b.steel, lathe([[0, 0], [0.04, 0.01], [0.055, 0.04], [0.05, 0.042], [0.036, 0.014], [0, 0.006]], 12), [x, end - 0.04, railZ + 0.03], [PI / 2 - 0.3, 0, 0]);
    else put(b.steel, new THREE.BoxGeometry(0.075, 0.1, 0.004), [x, end - 0.05, railZ], [0, 0.1 * i, 0]);
  }

  // The fluorescent tube in its housing.
  const [lx, , lz] = TUBE_LAMP;
  cube(b.steel, 1.3, 0.05, 0.16, lx, KCEIL - 0.025, lz, ['+v']);
  put(b.tubeGlow, new THREE.CylinderGeometry(0.02, 0.02, 1.2, 8), [lx, KCEIL - 0.075, lz], [0, 0, PI / 2]);
  for (const dx of [-0.62, 0.62]) cube(b.dark, 0.03, 0.05, 0.06, lx + dx, KCEIL - 0.07, lz);
  meshes(zone, b, M, 'kitchen');

  // The stove's flame: a flaring ring of blowtorch blue with a pale core, out until lit; steam off
  // the wok; the knob it is worked by.
  const flame = new THREE.Group();
  flame.position.set(R.at[0], top + 0.03, R.at[1]);
  flame.name = 'bebop-stove-flame';
  zone.add(flame);
  const blue = basic('#2F6BFF', { additive: true, opacity: 0.8, fog: false, side: THREE.DoubleSide });
  const core = basic('#BFE6FF', { additive: true, opacity: 0.9, fog: false, side: THREE.DoubleSide });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.1, 0.09, 16, 1, true), blue);
  outer.position.y = 0.045;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.05, 12, 1, true), core);
  inner.position.y = 0.025;
  const jets = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.07, 12, 1, true), blue);
  jets.rotation.x = PI;
  jets.position.y = 0.03;
  flame.add(outer, inner, jets);
  flame.scale.setScalar(0.001);
  flame.visible = false;
  const steam = Array.from({ length: 5 }, (_, i) => glow(zone, '#E6EEF0', 0.25 + 0.05 * i, R.at[0] + 0.05 * Math.sin(i * 2), wokY + 0.15, R.at[1] + 0.04 * Math.cos(i * 3), 0));
  const halo = glow(zone, '#5C9CFF', 0.7, R.at[0], top + 0.08, R.at[1], 0);
  hitBox(zone, 'bebop-stove', R.half[0] * 2, 0.4, 0.3, R.at[0], KF + 0.75, front);
  return { flame, steam, halo, wokY, level: 0 };
}

///////////////
// The living room
///////////////

// The room's shell: the platform's grey plate and the main floor's tiles, the ceiling and its
// beams, the brown panelled walls with the round door in the fore one, pilasters, and the platform's
// face with its panel doors.
function shell(b) {
  plate(b.plate, box4(V.x[0], V.x[1], V.fore, LIP), PLATFORM, 1);
  plate(b.tiles, box4(V.x[0], V.x[1], LIP, V.aft), F, 1);
  plate(b.ceiling, box4(V.x[0], V.x[1], V.fore, V.aft), CEIL, -1);
  for (const z of [-31.2, -34.0, -36.8, -39.6]) cube(b.beam, V.x[1] - V.x[0], 0.14, 0.22, (V.x[0] + V.x[1]) / 2, CEIL - 0.07, z, ['+v']);
  roundDoorway(b.panels, b.roundFrame, { across: 'z', at: V.fore, from: V.x[0], to: V.x[1], low: PLATFORM, high: CEIL, facing: -1, mid: P.x, y: RD.y, r: RD.r });
  wall(b.panels, { across: 'z', at: V.aft, from: V.x[0], to: V.x[1], low: F, high: CEIL, facing: 1 });
  wall(b.panels, { across: 'x', at: V.x[0], from: V.aft, to: V.fore, low: F, high: CEIL, facing: 1 });
  wall(b.panels, { across: 'x', at: V.x[1], from: V.aft, to: V.fore, low: F, high: CEIL, facing: -1 });
  // Pilasters up the side walls and a band along their heads.
  for (const [x, s] of [[V.x[0], 1], [V.x[1], -1]]) {
    for (const z of [-30.9, -33.0, -35.2, -37.4, -39.6]) cube(b.trim, 0.06, CEIL - F, 0.24, x + s * 0.03, (CEIL + F) / 2, z, [s > 0 ? '-u' : '+u']);
    cube(b.trim, 0.05, 0.16, V.fore - V.aft, x + s * 0.025, CEIL - 0.08, (V.fore + V.aft) / 2, [s > 0 ? '-u' : '+u', '+v']);
  }
  for (const x of [V.x[0] + 0.8, -1.0, V.x[1] - 0.2]) cube(b.trim, 0.24, CEIL - F, 0.06, x, (CEIL + F) / 2, V.aft + 0.03, ['-w']);
  cube(b.trim, V.x[1] - V.x[0], 0.16, 0.05, (V.x[0] + V.x[1]) / 2, CEIL - 0.08, V.aft + 0.025, ['-w', '+v']);
  // The platform's face, grey, its panel doors, and a kick plate at its foot.
  wall(b.cabinet, { across: 'z', at: LIP, from: V.x[0], to: V.x[1], low: F, high: PLATFORM, facing: -1 });
  for (let x = V.x[0] + 0.6; x < V.x[1] - 0.3; x += 0.9) {
    if (x > LS.x[0] - 0.1 && x < LS.x[1] + 0.1) continue;
    cube(b.dark, 0.014, 0.86, 0.008, x, F + 0.62, LIP - 0.004, ['+w']);
    put(b.black, new THREE.CylinderGeometry(0.018, 0.018, 0.01, 8), [x + 0.12, F + 0.75, LIP - 0.005], [PI / 2, 0, 0]);
  }
  cube(b.dark, V.x[1] - V.x[0], 0.12, 0.01, (V.x[0] + V.x[1]) / 2, F + 0.06, LIP - 0.005, ['+w', '-v']);
  cube(b.dark, V.x[1] - V.x[0], 0.012, 0.012, (V.x[0] + V.x[1]) / 2, PLATFORM - 0.03, LIP - 0.006, ['+w']);
}

// The four steps down from the platform at its starboard end: three dark steel treads falling aft,
// each nosed over the one below, and the platform's own edge for the top step.
function steps(b) {
  const [sx0, sx1] = LS.x;
  const low = LS.top - (LS.risers - 1) * LS.run;
  for (let k = 1; k < LS.risers; k += 1) {
    const riser = low + (k - 1) * LS.run;
    const y = livingStairY(riser + LS.run / 2);
    const end = k < LS.risers - 1 ? riser + LS.run - NOSE : LIP;
    cube(b.step, sx1 - sx0, y - F, end - (riser - NOSE), (sx0 + sx1) / 2, (F + y) / 2, (riser - NOSE + end) / 2, ['-v', '+w']);
    cube(b.dark, sx1 - sx0 - 0.02, 0.035, 0.008, (sx0 + sx1) / 2, y - 0.02, riser - NOSE - 0.004, ['+w']);
  }
}

// The gold-brass tube rail along the platform's edge either side of the steps: a top rail and a
// middle one on posts that kink out over the edge (frame 30).
function brassRail(b) {
  const z = V.edge + 0.12;
  for (const [a, c] of [[V.x[0] + 0.06, LS.x[0] - 0.05], [LS.x[1] + 0.05, V.x[1] - 0.06]]) {
    pipe(b.brass, [[a, PLATFORM + 1.0, z - 0.06], [c, PLATFORM + 1.0, z - 0.06]], 0.03, 8);
    pipe(b.brass, [[a, PLATFORM + 0.52, z - 0.06], [c, PLATFORM + 0.52, z - 0.06]], 0.018, 6);
    const n = Math.max(1, Math.round((c - a) / 1.0));
    for (let i = 0; i <= n; i += 1) {
      const x = a + ((c - a) * i) / n;
      pipe(b.brass, [[x, PLATFORM, z], [x, PLATFORM + 0.4, z], [x, PLATFORM + 0.56, z - 0.06], [x, PLATFORM + 1.0, z - 0.06]], 0.022, 6);
    }
  }
}

// A couch, `wide` across and `deep`, with `seats` cushions, its front toward `yaw`: a grey plinth,
// a grey shell round its back and its ends, yellow seat and back cushions and rounded yellow arms
// (frames 29 to 31).
function sofa(b, [x, z], yaw, wide, deep, seats) {
  const m = frameAt([x, F, z], yaw);
  const one = [1, 1, 1];
  const [hw, hd] = [wide / 2, deep / 2];
  put(b.shell, new THREE.BoxGeometry(wide - 0.04, 0.2, deep - 0.08), [0, 0.1, -0.04], [0, 0, 0], one, m);
  put(b.couchYellow, cushion(wide - 0.02, 0.86, 0.16, 0.07), [0, 0.43, -hd + 0.095], [0, 0, 0], one, m);
  for (const s of [-1, 1]) put(b.couchYellow, cushion(0.1, 0.58, deep - 0.1, 0.04), [s * (hw - 0.05), 0.29, 0.05], [0, 0, 0], one, m);
  const inside = wide - 0.52;
  const each = inside / seats;
  for (let i = 0; i < seats; i += 1) {
    const cx = -inside / 2 + each * (i + 0.5);
    put(b.couchYellow, cushion(each - 0.02, 0.2, deep - 0.22, 0.06), [cx, 0.32, 0.05], [0, 0, 0], one, m);
    put(b.couchYellow, cushion(each - 0.02, 0.44, 0.2, 0.08), [cx, 0.62, -hd + 0.2], [-0.12, 0, 0], one, m);
  }
  for (const s of [-1, 1]) put(b.couchYellow, cushion(0.2, 0.34, deep - 0.12, 0.08), [s * (hw - 0.16), 0.4, 0.04], [0, 0, 0], one, m);
  for (const s of [-1, 1]) put(b.black, new THREE.CylinderGeometry(0.02, 0.02, 0.01, 8), [s * (hw - 0.25), 0.1, hd - 0.075], [PI / 2, 0, 0], one, m);
}

// The long grey steel box table: a dark plinth, the body with its corners cut, the fore half of its
// top raised a step, rivets along its foot and a panel let into its aft end (frames 30, 33); on it
// a scatter of cards and two dice, a can, a mug and an ashtray.
function table(b) {
  const [cx, cz] = T.at;
  const [hx, hz] = T.half;
  const cut = 0.12;
  const plan = (ix, z0, z1, ends = [true, true]) => [
    [cx - ix, z0 + (ends[0] ? cut : 0)], [cx - ix + (ends[0] ? cut : 0), z0], [cx + ix - (ends[0] ? cut : 0), z0], [cx + ix, z0 + (ends[0] ? cut : 0)],
    [cx + ix, z1 - (ends[1] ? cut : 0)], [cx + ix - (ends[1] ? cut : 0), z1], [cx - ix + (ends[1] ? cut : 0), z1], [cx - ix, z1 - (ends[1] ? cut : 0)],
  ];
  const body = T.top - 0.05;
  prism(b.dark, plan(hx - 0.04, cz - hz + 0.04, cz + hz - 0.04), F, F + 0.07);
  prism(b.tableGrey, plan(hx, cz - hz, cz + hz), F + 0.07, body);
  prism(b.tableGrey, plan(hx, cz + 0.08, cz + hz, [false, true]), body, T.top);
  for (const s of [-1, 1]) {
    for (const dz of [-0.62, -0.2, 0.2, 0.62]) put(b.black, new THREE.CylinderGeometry(0.022, 0.022, 0.012, 8), [cx + s * (hx + 0.004), F + 0.15, cz + dz], [0, 0, PI / 2]);
  }
  const end = cz - hz - 0.004;
  for (const [w, h, x, y] of [[0.012, 0.22, cx - 0.14, F + 0.25], [0.012, 0.22, cx + 0.14, F + 0.25], [0.29, 0.012, cx, F + 0.14]]) cube(b.black, w, h, 0.008, x, y, end, ['+w']);
  // The cards and the dice on the lower half, the can, the mug and the ashtray on the raised one.
  for (let i = 0; i < 7; i += 1) put(i % 3 ? b.paper : b.cardBack, new THREE.BoxGeometry(0.06, 0.003, 0.09), [cx - 0.2 + 0.4 * hash(i + 31), body + 0.002 + i * 0.0035, cz - 0.6 + 0.45 * hash(i + 41)], [0, hash(i + 51) * PI, 0]);
  for (let i = 0; i < 2; i += 1) cube(b.paper, 0.022, 0.022, 0.022, cx + 0.18 + 0.05 * i, body + 0.011, cz - 0.3 + 0.04 * i, ['-v']);
  put(b.red, new THREE.CylinderGeometry(0.033, 0.033, 0.12, 10), [cx + 0.2, T.top + 0.06, cz + 0.55]);
  const cup = [cx - 0.22, T.top, cz + 0.4];
  put(b.mug, lathe([[0, 0], [0.038, 0], [0.042, 0.095], [0.036, 0.095], [0.034, 0.02], [0, 0.02]], 12), cup);
  put(b.mug, new THREE.TorusGeometry(0.026, 0.007, 4, 8, PI), [cup[0] - 0.045, cup[1] + 0.05, cup[2]], [0, 0, PI / 2]);
  put(b.ashtray, lathe([[0, 0], [0.07, 0], [0.08, 0.03], [0.065, 0.03], [0.055, 0.012], [0, 0.012]], 12), [cx + 0.05, T.top, cz + 0.72]);
  for (let i = 0; i < 2; i += 1) rod(b.butt, [cx + 0.05, T.top + 0.017, cz + 0.72], [cx + 0.05 + Math.cos(i * 2.2) * 0.07, T.top + 0.03, cz + 0.72 + Math.sin(i * 2.2) * 0.07], 0.005, 4);
}

// The TV: the tall dark-grey set, its back to the door (frames 29, 32, 34): a slot for a handle,
// two round holes and a hatch on its back; on its aft face the bezel round the screen, a row of keys
// and two knobs, and a speaker grille.
function television(b) {
  put(b.tvGrey, cushion(TV.wide, TV.tall, TV.deep, 0.05), [TV.x, F + TV.tall / 2, TV.z]);
  const back = TV.z + TV.deep / 2;
  const face = TV.z - TV.deep / 2;
  cube(b.black, 0.2, 0.075, 0.01, TV.x + 0.12, F + 1.0, back + 0.004, ['-w']);
  cube(b.black, 0.05, 0.1, 0.01, TV.x - 0.27, F + 1.02, back + 0.004, ['-w']);
  for (const [x, y, r] of [[TV.x + 0.24, F + 0.82, 0.035], [TV.x - 0.06, F + 0.56, 0.022]]) put(b.black, new THREE.CylinderGeometry(r, r, 0.01, 12), [x, y, back + 0.004], [PI / 2, 0, 0]);
  const [hx, hy, hw, hh] = [TV.x - 0.12, F + 0.3, 0.3, 0.42];
  for (const [w, h, x, y] of [[hw, 0.014, hx, hy + hh / 2], [hw, 0.014, hx, hy - hh / 2], [0.014, hh, hx - hw / 2, hy], [0.014, hh, hx + hw / 2, hy]]) cube(b.black, w, h, 0.008, x, y, back + 0.003, ['-w']);
  cube(b.black, SCREEN.w + 0.07, SCREEN.h + 0.07, 0.012, SCREEN.x, SCREEN.y, face - 0.004, ['+w']);
  for (let i = 0; i < 4; i += 1) cube(b.dark, 0.07, 0.035, 0.012, TV.x - 0.27 + i * 0.09, F + 0.5, face - 0.005, ['+w']);
  for (const x of [TV.x + 0.14, TV.x + 0.25]) put(b.black, new THREE.CylinderGeometry(0.026, 0.026, 0.03, 12), [x, F + 0.5, face - 0.014], [PI / 2, 0, 0]);
  for (let i = 0; i < 6; i += 1) cube(b.black, 0.5, 0.012, 0.008, TV.x, F + 0.16 + i * 0.035, face - 0.003, ['+w']);
  cube(b.pilot, 0.02, 0.012, 0.004, TV.x + 0.33, F + 0.6, face - 0.006, ['+w']);
}

// The built-in grey cabinets along both side walls, the height of the bonsai's tray: a top, door
// seams and handles, a drawer line under the top.
function cabinets(b) {
  const top = BONSAI[1];
  for (const c of LAYOUT.cabinets) {
    const [x0, x1] = c.x;
    const [z0, z1] = [Math.min(...c.z), Math.max(...c.z)];
    const s = x0 > 0 ? -1 : 1;
    const front = s < 0 ? x0 : x1;
    cube(b.cabinet, x1 - x0, top - 0.03 - F, z1 - z0, (x0 + x1) / 2, (F + top - 0.03) / 2, (z0 + z1) / 2, ['-v', s < 0 ? '+u' : '-u']);
    cube(b.cabTop, x1 - x0 + 0.02, 0.03, z1 - z0 + 0.02, (x0 + x1) / 2 + s * 0.01, top - 0.015, (z0 + z1) / 2, [s < 0 ? '+u' : '-u']);
    const n = Math.round((z1 - z0) / 0.62);
    for (let i = 1; i < n; i += 1) cube(b.dark, 0.008, top - F - 0.24, 0.014, front + s * 0.004, F + (top - F - 0.24) / 2 + 0.06, z0 + ((z1 - z0) * i) / n, [s < 0 ? '+u' : '-u']);
    cube(b.dark, 0.008, 0.012, z1 - z0 - 0.04, front + s * 0.004, top - 0.2, (z0 + z1) / 2, [s < 0 ? '+u' : '-u']);
    for (let i = 0; i < n; i += 1) {
      const z = z0 + ((z1 - z0) * (i + 0.5)) / n;
      rod(b.chrome, [front + s * 0.025, top - 0.3, z - 0.08], [front + s * 0.025, top - 0.3, z + 0.08], 0.008, 4);
    }
    cube(b.dark, 0.008, 0.08, z1 - z0, front + s * 0.004, F + 0.04, (z0 + z1) / 2, [s < 0 ? '+u' : '-u', '-v']);
  }
}

// The lamps' fittings: the round dish over the couches, the teal lamp on the starboard wall by the
// platform, and the small yellow and blue lamps let into the walls (frame 31).
function fittings(b) {
  put(b.dark, lathe([[0.05, 0], [0.32, -0.02], [0.36, -0.08], [0.34, -0.1], [0.3, -0.06], [0.05, -0.04]], 18), [POOL[0], CEIL, POOL[2]]);
  put(b.warmBulb, new THREE.CircleGeometry(0.28, 18), [POOL[0], CEIL - 0.06, POOL[2]], [PI / 2, 0, 0]);
  const tx = V.x[0];
  cube(b.dark, 0.08, 0.56, 0.24, tx + 0.04, TEAL[1], TEAL[2], ['-u']);
  cube(b.tealGlow, 0.01, 0.46, 0.15, tx + 0.085, TEAL[1], TEAL[2], ['-u']);
  for (let i = 0; i < 4; i += 1) cube(b.dark, 0.012, 0.012, 0.17, tx + 0.092, TEAL[1] - 0.18 + i * 0.12, TEAL[2], ['-u']);
  const lights = [
    ['x', V.x[0], -36.2, F + 2.7, 'lampYellow'], ['x', V.x[0], -38.5, F + 2.0, 'lampYellow'], ['x', V.x[0], -37.3, F + 1.35, 'lampBlue'],
    ['x', V.x[1], -34.6, F + 2.6, 'lampYellow'], ['x', V.x[1], -32.0, F + 2.3, 'lampBlue'], ['z', V.aft, V.x[0] + 0.5, F + 2.4, 'lampYellow'], ['z', V.aft, V.x[0] + 0.25, F + 1.5, 'lampBlue'],
  ];
  for (const [across, at, along, y, glowing] of lights) {
    const s = across === 'x' ? (at < 0 ? 1 : -1) : 1;
    if (across === 'x') {
      cube(b.dark, 0.04, 0.22, 0.3, at + s * 0.02, y, along, [s > 0 ? '-u' : '+u']);
      cube(b[glowing], 0.008, 0.15, 0.23, at + s * 0.044, y, along, [s > 0 ? '-u' : '+u']);
    } else {
      cube(b.dark, 0.3, 0.22, 0.04, along, y, at + 0.02, ['-w']);
      cube(b[glowing], 0.23, 0.15, 0.008, along, y, at + 0.044, ['-w']);
    }
  }
}

///////////////
// The gallery
///////////////

// The wooden stair along the aft wall, rising to port: its treads, each nosed over the one below,
// closed risers, a stringer along its open side, mustard rails on posts up that side and a handrail
// on the wall; the landing at its head, its fascia and its wooden rail of kinked posts (frames 29,
// 34, 35); the octagonal hatch on the landing with its round door and three-spoked wheel; the round
// lamp over it.
function gallery(b) {
  const [zs, zw] = [GS.z[0] + 0.04, GS.z[1] + 0.01];
  for (let k = 1; k < GS.risers; k += 1) {
    const riser = GS.foot + (k - 1) * GS.run;
    const y = galleryStairY(riser + GS.run / 2);
    cube(b.woodRail, GS.run + NOSE, 0.05, zs - zw, riser - NOSE + (GS.run + NOSE) / 2, y - 0.025, (zs + zw) / 2);
    cube(b.trim, 0.02, GS.rise - 0.05, zs - zw - 0.04, riser + 0.01, y - 0.05 - (GS.rise - 0.05) / 2, (zs + zw) / 2, ['+u']);
  }
  // The stringer up the open side, from the foot to the landing.
  const head = GS.foot + (GS.risers - 1) * GS.run;
  const a = [GS.foot - 0.05, F - 0.05, STAIR_SIDE];
  const c = [head, GALLERY - 0.12, STAIR_SIDE];
  const along = [c[0] - a[0], c[1] - a[1], 0];
  const long = Math.hypot(...along);
  block(b.woodRail, [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, STAIR_SIDE], [along.map((v) => v / long), [-along[1] / long, along[0] / long, 0], [0, 0, 1]], [long / 2, 0.11, 0.02]);
  // The mustard rails: a newel at the foot, posts on every other tread, the handrail and a middle
  // rail sloping with the stair to the corner post at the landing.
  const railAt = (x, up) => [x, galleryStairY(Math.min(x, head - 0.01)) + up, STAIR_SIDE];
  const posts = [GS.foot + 0.05, ...Array.from({ length: 4 }, (_, i) => GS.foot + GS.run * (2 * i + 1.5)), CORNER];
  for (const x of posts) {
    const y0 = x >= head ? GALLERY : galleryStairY(x);
    cube(b.mustard, 0.05, 0.95, 0.05, x, y0 + 0.475, STAIR_SIDE);
  }
  const foot = railAt(GS.foot + 0.05, 0.95);
  const top = [CORNER, GALLERY + 0.95, STAIR_SIDE];
  block(b.mustard, mixed(foot, top, 0.5), [[top[0] - foot[0], top[1] - foot[1], 0].map((v) => v / Math.hypot(top[0] - foot[0], top[1] - foot[1])), [-(top[1] - foot[1]), top[0] - foot[0], 0].map((v) => v / Math.hypot(top[0] - foot[0], top[1] - foot[1])), [0, 0, 1]], [Math.hypot(top[0] - foot[0], top[1] - foot[1]) / 2, 0.035, 0.035]);
  pipe(b.mustard, [railAt(GS.foot + 0.05, 0.48), [CORNER, GALLERY + 0.48, STAIR_SIDE]], 0.02, 6);
  // The handrail on the wall, on brackets.
  const wallRail = (x) => [x, galleryStairY(Math.min(x, head - 0.01)) + 0.9, GS.z[1] + 0.08];
  pipe(b.mustard, [wallRail(GS.foot + 0.1), wallRail(head - 0.05)], 0.022, 6);
  for (const x of [GS.foot + 0.4, (GS.foot + head) / 2, head - 0.3]) rod(b.mustard, wallRail(x), [x, wallRail(x)[1], GS.z[1] + 0.002], 0.012, 4);

  // The landing: its deck from the stair's head along the wall, its front edge under the rail, the
  // fascia along that edge, and the joists under it.
  const [lx0, lx1] = [head - NOSE, GL.x[1]];
  cube(b.woodRail, lx1 - lx0, 0.12, zs - zw, (lx0 + lx1) / 2, GALLERY - 0.06, (zs + zw) / 2, ['+u']);
  cube(b.woodRail, lx1 - CORNER + 0.03, 0.12, LANDING_EDGE - zs, (CORNER - 0.03 + lx1) / 2, GALLERY - 0.06, (LANDING_EDGE + zs) / 2, ['+u', '-w']);
  cube(b.trim, lx1 - CORNER + 0.04, 0.03, 0.02, (CORNER - 0.04 + lx1) / 2, GALLERY - 0.135, LANDING_EDGE + 0.01, ['-w']);
  // Joists under the deck, front to wall, and a beam along its front edge.
  for (let x = CORNER + 0.3; x < lx1 - 0.1; x += 0.55) cube(b.woodRail, 0.07, 0.1, LANDING_EDGE - zw - 0.04, x, GALLERY - 0.17, (LANDING_EDGE + zw) / 2 - 0.02, ['+v']);
  cube(b.trim, lx1 - CORNER, 0.1, 0.08, (CORNER + lx1) / 2, GALLERY - 0.17, LANDING_EDGE - 0.06, ['+v']);
  // The wooden rail along the landing's front: kinked posts, a broad top rail and a middle one.
  const rz = LANDING_EDGE - 0.05;
  const n = 5;
  for (let i = 0; i <= n; i += 1) {
    const x = CORNER + ((lx1 - 0.04 - CORNER) * i) / n;
    cube(b.woodRail, 0.1, 0.46, 0.07, x, GALLERY + 0.23, rz);
    cube(b.woodRail, 0.1, 0.5, 0.06, x, GALLERY + 0.71, rz + 0.012);
  }
  cube(b.woodRail, lx1 - CORNER + 0.06, 0.06, 0.11, (CORNER + lx1) / 2, GALLERY + 0.98, rz + 0.01);
  cube(b.woodRail, lx1 - CORNER, 0.05, 0.05, (CORNER + lx1) / 2, GALLERY + 0.5, rz + 0.012);
  cube(b.woodRail, 0.06, 0.06, rz - STAIR_SIDE + 0.03, CORNER, GALLERY + 0.98, (rz + STAIR_SIDE) / 2);
  cube(b.woodRail, 0.04, 0.05, rz - STAIR_SIDE, CORNER, GALLERY + 0.5, (rz + STAIR_SIDE) / 2);

  // The hatch: the octagonal frame, a dark plate behind it, the round door with its rim, three spokes
  // and a hub, and a hinge block on its starboard side.
  const [hx, hy, hz] = HATCH;
  const face = [[1, 0, 0], [0, 1, 0]];
  sheet(b.doorDark, circle(0.82, 8, hx, hy, PI / 8), [], (p, q) => [p, q, hz + 0.012], [0, 0, 1]);
  ring(b.hatchGrey, [hx, hy, hz + 0.06], face, 0.87, { thick: 0.2, deep: 0.1, sides: 8, turn: PI / 8 });
  put(b.doorBlue, new THREE.CylinderGeometry(0.66, 0.66, 0.05, 24), [hx, hy, hz + 0.045], [PI / 2, 0, 0]);
  ring(b.hatchGrey, [hx, hy, hz + 0.08], face, 0.57, { thick: 0.08, deep: 0.03, sides: 24 });
  spokes(b.hatchGrey, [hx, hy, hz + 0.08], face, 0.56, { count: 3, thick: 0.07, hub: 0.17, turn: -PI / 2 });
  cube(b.dark, 0.12, 0.34, 0.06, hx - 0.86, hy, hz + 0.08);
  // The round lamp over it: its housing, the glowing disc and the cross over the disc.
  const [lx, ly, lz] = [HT.lamp[0], HT.lamp[1], V.aft];
  put(b.dark, new THREE.CylinderGeometry(0.2, 0.22, 0.06, 18), [lx, ly, lz + 0.03], [PI / 2, 0, 0]);
  put(b.roundGlow, new THREE.CircleGeometry(0.16, 18), [lx, ly, lz + 0.062]);
  cube(b.dark, 0.3, 0.025, 0.02, lx, ly, lz + 0.072);
  cube(b.dark, 0.025, 0.3, 0.02, lx, ly, lz + 0.072);
}

///////////////
// Jet's bonsai
///////////////

// On the port cabinet: a tray, the shallow oval pot in blue glaze on four little feet, the soil
// and moss, a twisted trunk and its branches, five foliage pads, and eight untidy sprigs poking out
// of the pads, each a group that the shears can take; the shears lie on the tray.
const SPRIGS = [
  { pad: 0, dir: [-0.9, 0.5, 0.2] }, { pad: 1, dir: [0.9, 0.45, -0.1] }, { pad: 2, dir: [0.1, 1, 0.3] }, { pad: 3, dir: [-0.3, 0.6, -0.9] },
  { pad: 4, dir: [0.4, 0.7, 0.8] }, { pad: 0, dir: [-0.6, 0.6, -0.7] }, { pad: 2, dir: [-0.5, 0.9, -0.2] }, { pad: 1, dir: [0.6, 0.5, 0.7] },
];
const ORDER = [2, 5, 1, 7, 0, 4, 3, 6];  // which sprig each click takes, first to eighth
const PADS = [[-0.11, 0.17, 0.02, 0.085], [0.11, 0.21, -0.02, 0.075], [0.0, 0.3, 0.0, 0.08], [-0.03, 0.24, -0.07, 0.06], [0.04, 0.2, 0.07, 0.06]];

function bonsai(zone, M) {
  const [bx, ty, bz] = BONSAI;
  const b = heaps(['tray', 'pot', 'soil', 'leafLight', 'bark', 'leaf']);
  cube(b.tray, 0.3, 0.02, 0.42, bx, ty + 0.01, bz, ['-v']);
  const potY = ty + 0.02;
  put(b.pot, lathe([[0, 0.008], [0.1, 0.008], [0.115, 0.02], [0.12, 0.07], [0.128, 0.078], [0.112, 0.078], [0.108, 0.06], [0, 0.06]], 20), [bx, potY, bz], [0, 0, 0], [1, 1, 1.3]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cube(b.pot, 0.03, 0.012, 0.03, bx + sx * 0.06, potY + 0.006, bz + sz * 0.1, ['-v']);
  put(b.soil, new THREE.CircleGeometry(0.106, 16), [bx, potY + 0.062, bz], [-PI / 2, 0, 0], [1, 1.3, 1]);
  for (let i = 0; i < 5; i += 1) ovoid(b.leafLight, [bx + 0.05 * Math.sin(i * 2.1), potY + 0.064, bz - 0.08 + 0.04 * i], [0.02, 0.006, 0.025], [0, i, 0], [6, 3]);
  // The trunk, twisting up and thinning, and branches out to the pads.
  const trunk = [[0, 0.065, 0.02], [0.01, 0.11, 0.035], [-0.01, 0.16, -0.01], [0.0, 0.2, -0.03], [0.0, 0.25, 0.01], [0.0, 0.29, 0.0]];
  for (let i = 0; i < trunk.length - 1; i += 1) {
    const a = [bx + trunk[i][0], potY + trunk[i][1], bz + trunk[i][2]];
    const c = [bx + trunk[i + 1][0], potY + trunk[i + 1][1], bz + trunk[i + 1][2]];
    rod(b.bark, a, c, 0.024 - i * 0.003, 7);
  }
  ovoid(b.bark, [bx, potY + 0.07, bz + 0.02], [0.035, 0.02, 0.04], [0, 0, 0], [8, 4]);
  const branchFrom = [2, 3, 4, 3, 2];
  PADS.forEach(([z, y, x, r], i) => {
    const from = trunk[branchFrom[i]];
    rod(b.bark, [bx + from[0], potY + from[1], bz + from[2]], [bx + x * 0.8, potY + y - 0.01, bz + z * 0.8], 0.008, 5);
    put(i % 2 ? b.leafLight : b.leaf, new THREE.IcosahedronGeometry(1, 1), [bx + x, potY + y, bz + z], [0, i, 0], [r, r * 0.45, r * 1.15]);
    put(i % 2 ? b.leaf : b.leafLight, new THREE.IcosahedronGeometry(1, 0), [bx + x * 1.1, potY + y + r * 0.25, bz + z * 1.1], [0, i * 2, 0], [r * 0.6, r * 0.3, r * 0.7]);
  });
  meshes(zone, b, M, 'living-bonsai');

  // The sprigs, each at its base on its pad's rim, and where it lies once cut, along the tray's
  // two long edges.
  const sprigs = SPRIGS.map((s, i) => {
    const [z, y, x, r] = PADS[s.pad];
    const len = Math.hypot(...s.dir);
    const dir = [s.dir[2] / len, s.dir[1] / len, s.dir[0] / len];
    const home = [bx + x + dir[0] * r * 0.7, potY + y + dir[1] * r * 0.25, bz + z + dir[2] * r * 0.8];
    const group = new THREE.Group();
    group.position.set(...home);
    group.name = `bebop-bonsai-sprig-${i}`;
    zone.add(group);
    const h = heaps(['bark', 'leafLight']);
    rod(h.bark, [0, 0, 0], dir.map((v) => v * 0.05), 0.003, 4);
    put(h.leafLight, new THREE.IcosahedronGeometry(1, 0), dir.map((v) => v * 0.055), [i, i * 0.7, 0], [0.02, 0.014, 0.022]);
    put(h.leafLight, new THREE.IcosahedronGeometry(1, 0), dir.map((v, d) => v * 0.035 + (d === 1 ? 0.008 : 0)), [0, i, 0.5], [0.013, 0.01, 0.014]);
    meshes(group, h, M, `living-sprig-${i}`);
    const rest = [bx + (i % 2 ? 0.115 : -0.115), ty + 0.024, i < 4 ? bz - 0.18 + 0.035 * i : bz + 0.075 + 0.035 * (i - 4)];
    return { group, home, rest, tilt: [PI / 2, (i * 1.3) % PI, 0] };
  });

  // Jet's shears: two blades on a pivot with big ring handles, lying on the tray's corner.
  const shears = new THREE.Group();
  shears.name = 'bebop-bonsai-shears';
  zone.add(shears);
  const halves = [-1, 1].map((s) => {
    const half = new THREE.Group();
    shears.add(half);
    const h = heaps(['chrome', 'black']);
    put(h.chrome, new THREE.BoxGeometry(0.07, 0.003, 0.012), [0.035, s * 0.0016, s * 0.003], [0, s * 0.05, 0]);
    rod(h.black, [0, 0, 0], [-0.04, 0, -s * 0.012], 0.004, 4);
    put(h.black, new THREE.TorusGeometry(0.016, 0.0045, 4, 10), [-0.055, 0, -s * 0.02], [PI / 2, 0, 0]);
    meshes(half, h, M, 'living-shears');
    return half;
  });
  const shearRest = [bx - 0.06, ty + 0.026, bz + 0.15];
  shears.position.set(...shearRest);
  shears.rotation.set(0, 2.2, 0);
  hitBox(zone, 'bebop-bonsai', 0.34, 0.4, 0.46, bx, ty + 0.2, bz);
  return { sprigs, shears, halves, shearRest, grown: SPRIGS.length };
}

// The bonsai after `count` clicks, the last of them `p` of the way through: the sprigs already
// taken lie on the tray, the one being taken is snipped and falls, the rest stand; every ninth
// click they are all grown back.
function trim(own, p, count) {
  const tree = own?.bonsai;
  if (!tree) return;
  const k = count % 9;
  const taking = k === 0 ? -1 : ORDER[k - 1];
  const gone = new Set(ORDER.slice(0, Math.max(0, k - 1)));
  const cut = span(p, 0.42, 0.85);
  tree.sprigs.forEach((s, i) => {
    const g = s.group;
    if (k === 0) {
      g.position.set(...s.home);
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(0.25 + 0.75 * ease(p));
    } else if (gone.has(i)) {
      g.position.set(...s.rest);
      g.rotation.set(...s.tilt);
      g.scale.setScalar(1);
    } else if (i === taking) {
      const at = mixed(s.home, s.rest, cut);
      at[1] += 0.06 * Math.sin(PI * cut);
      g.position.set(...at);
      g.rotation.set(...s.tilt.map((v) => v * cut));
      g.scale.setScalar(1);
    } else {
      g.position.set(...s.home);
      g.rotation.set(0, 0, 0);
      g.scale.setScalar(1);
    }
  });
  tree.grown = k === 0 ? SPRIGS.length : SPRIGS.length - (k - 1) - (p >= 0.42 ? 1 : 0);
  // The shears: up to the sprig, closing on it, back to the tray.
  const target = taking >= 0 ? tree.sprigs[taking].home : [tree.shearRest[0] - 0.05, tree.shearRest[1] + 0.2, tree.shearRest[2] - 0.12];
  const go = span(p, 0, 0.3) * (1 - span(p, 0.6, 0.95));
  tree.shears.position.set(...mixed(tree.shearRest, [target[0] - 0.04, target[1] + 0.005, target[2]], go));
  tree.shears.rotation.set(0, mix(2.2, PI * 0.4, go), mix(0, -0.4, go));
  const open = go * (k === 0 ? 1 : 1 - span(p, 0.3, 0.42));
  tree.halves[0].rotation.y = -0.35 * open;
  tree.halves[1].rotation.y = 0.35 * open;
}

///////////////
// The TV and its bounty cards
///////////////

// The bounty programme's cards, as frame 45 lays one out. Every name and figure is made up.
const SERIF = '"Rockwell", "Clarendon", "Georgia", serif';
const CARDS = [
  { name: 'ORSON VANTA', reward: '2,500,000', id: 'K31704RTX', height: '5 FEET 11 INCHES', weight: '182 POUNDS', age: '41', home: 'GANYMEDE', record: ['FUEL DEPOT ROBBERY', 'ARMED HOLD-UP', 'ESCAPE FROM CUSTODY.'] },
  { name: 'DUKE SALTER', reward: '4,800,000', id: 'B20561MQA', height: '6 FEET 4 INCHES', weight: '231 POUNDS', age: '29', home: 'THE BELT', record: ['SHIP HIJACKING', 'SMUGGLING', 'ASSAULT ON AN OFFICER.'] },
  { name: 'MAMA LUCHA', reward: '12,000,000', id: 'R88213LCV', height: '5 FEET 3 INCHES', weight: '139 POUNDS', age: '52', home: 'MARS', record: ['RACKETEERING', 'TRAFFICKING', 'BRIBERY OF OFFICIALS.'] },
];
const KEYS = ['OPEN', 'CLOSE', 'LOCK', 'EXIT'];

// A panel with its corners cut by `k`, filled, and edged.
function plaque(pen, x, y, w, h, k, fillStyle, edge = null, width = 2) {
  pen.beginPath();
  pen.moveTo(x + k, y);
  pen.lineTo(x + w - k, y);
  pen.lineTo(x + w, y + k);
  pen.lineTo(x + w, y + h - k);
  pen.lineTo(x + w - k, y + h);
  pen.lineTo(x + k, y + h);
  pen.lineTo(x, y + h - k);
  pen.lineTo(x, y + k);
  pen.closePath();
  pen.fillStyle = fillStyle;
  pen.fill();
  if (edge) {
    pen.lineWidth = width;
    pen.strokeStyle = edge;
    pen.stroke();
  }
}

// The picture tube's look over whatever it shows: scan lines and the dark rim of the glass.
function tube(pen, w, h) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
  const rim = pen.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.66);
  rim.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rim.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
  pen.fillStyle = rim;
  pen.fillRect(0, 0, w, h);
}

// Off: dark grey glass with the room's light caught in it.
function screenOff(pen, w, h) {
  pen.fillStyle = '#23272C';
  pen.fillRect(0, 0, w, h);
  const shine = pen.createLinearGradient(0, 0, w, h);
  shine.addColorStop(0, 'rgba(200, 210, 225, 0.22)');
  shine.addColorStop(0.35, 'rgba(200, 210, 225, 0.05)');
  shine.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = shine;
  pen.fillRect(0, 0, w, h);
  tube(pen, w, h);
}

// Static between channels: grey snow and a rolling bar, the same for the same frame.
function screenStatic(pen, w, h, frame) {
  pen.fillStyle = '#4A4E4C';
  pen.fillRect(0, 0, w, h);
  const cell = 8;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      const v = Math.round(60 + 180 * hash(frame * 977 + x * 13 + y * 7));
      pen.fillStyle = `rgb(${v}, ${v}, ${v})`;
      pen.fillRect(x, y, cell, cell / 2);
    }
  }
  pen.fillStyle = 'rgba(255, 255, 255, 0.18)';
  pen.fillRect(0, ((frame * 37) % 100) * h * 0.01, w, h * 0.12);
  tube(pen, w, h);
}

// One line of text fitted to its plate: the largest size up to `size` (a fraction of h) that keeps
// it inside `room` (a fraction of w).
function line(pen, words, w, h, x, y, room, size, family, weight, color, align = 'left') {
  text(pen, words, x * w, y * h, { font: fitFont(pen, words, room * w, Math.round(size * h), family, weight, 0), color, align, base: 'middle' });
}

// A bounty card (frame 45): the grey-violet console frame with the OPEN, CLOSE, LOCK and EXIT keys
// down its left; the portrait panel with the reward over it and the ID under it, the portrait left
// an empty silhouette frame; WANTED CRIMINAL and the name; height and weight, age and home, the
// criminal record; the retina, voice print and DNA finger print panels along the foot.
function wanted(pen, w, h, card) {
  pen.fillStyle = '#211E36';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(120, 116, 170, 0.22)';
  pen.lineWidth = 2;
  for (let x = 0.12; x < 1; x += 0.11) {
    pen.beginPath();
    pen.moveTo(x * w, 0);
    pen.lineTo(x * w, h);
    pen.stroke();
  }
  // The keys down the left.
  plaque(pen, 0.012 * w, 0.03 * h, 0.1 * w, 0.1 * h, 6, '#45426A', '#8F8CB8');
  line(pen, 'NEXT', w, h, 0.062, 0.062, 0.085, 0.036, SERIF, 700, '#C9C6E8', 'center');
  line(pen, 'PAGE', w, h, 0.062, 0.1, 0.085, 0.036, SERIF, 700, '#C9C6E8', 'center');
  KEYS.forEach((key, i) => {
    const y = 0.15 + i * 0.078;
    plaque(pen, 0.012 * w, y * h, 0.1 * w, 0.06 * h, 5, '#45426A', '#8F8CB8');
    line(pen, key, w, h, 0.062, y + 0.031, 0.08, 0.034, SERIF, 700, '#C9C6E8', 'center');
  });
  ['SORT', 'FIND', 'SEND', 'DATA'].forEach((key, i) => {
    const y = 0.5 + i * 0.065;
    plaque(pen, 0.012 * w, y * h, 0.1 * w, 0.05 * h, 4, '#3A3860', '#6E6C98');
    line(pen, key, w, h, 0.062, y + 0.026, 0.08, 0.026, FACE, 700, '#8E8CB4', 'center');
  });
  // The portrait panel: the reward over it, an empty silhouette frame, the ID under it.
  plaque(pen, 0.135 * w, 0.1 * h, 0.4 * w, 0.6 * h, 14, '#55527A', '#8C89B4', 3);
  plaque(pen, 0.155 * w, 0.125 * h, 0.36 * w, 0.55 * h, 10, '#1B1830');
  line(pen, `₩ ${card.reward}`, w, h, 0.335, 0.19, 0.33, 0.075, FACE, 800, '#F4F2FF', 'center');
  const [cx, cy] = [0.335 * w, 0.42 * h];
  pen.fillStyle = '#2C2846';
  pen.strokeStyle = '#6A66A0';
  pen.lineWidth = 3;
  pen.setLineDash([8, 6]);
  pen.beginPath();
  pen.arc(cx, cy - 0.06 * h, 0.075 * h, 0, TAU);
  pen.fill();
  pen.stroke();
  pen.beginPath();
  pen.moveTo(cx - 0.13 * w, 0.62 * h);
  pen.quadraticCurveTo(cx - 0.12 * w, 0.47 * h, cx, 0.46 * h);
  pen.quadraticCurveTo(cx + 0.12 * w, 0.47 * h, cx + 0.13 * w, 0.62 * h);
  pen.closePath();
  pen.fill();
  pen.stroke();
  pen.setLineDash([]);
  line(pen, card.id, w, h, 0.335, 0.645, 0.3, 0.058, FACE, 800, '#F4F2FF', 'center');
  // The red tell-tales along the top, and the ID line under the panel.
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = i % 3 ? '#B9483C' : '#5E2A28';
    pen.fillRect((0.3 + i * 0.022) * w, 0.035 * h, 0.016 * w, 0.04 * h);
  }
  line(pen, 'ID no.', w, h, 0.28, 0.74, 0.07, 0.034, FACE, 600, '#A8A6C8');
  line(pen, card.id, w, h, 0.36, 0.742, 0.17, 0.038, FACE, 700, '#C8C6E4');
  // WANTED CRIMINAL and the name.
  plaque(pen, 0.565 * w, 0.03 * h, 0.41 * w, 0.15 * h, 10, '#34315A', '#77749F');
  line(pen, 'WANTED CRIMINAL /', w, h, 0.59, 0.07, 0.36, 0.044, SERIF, 700, '#BFEBDD');
  line(pen, card.name, w, h, 0.59, 0.133, 0.37, 0.064, SERIF, 800, '#FFAE45');
  // Height and weight; age and home.
  const label = (words, x, y) => {
    pen.strokeStyle = '#D0483C';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo((x - 0.025) * w, (y - 0.015) * h);
    pen.lineTo((x - 0.01) * w, (y + 0.012) * h);
    pen.stroke();
    line(pen, words, w, h, x, y, 0.16, 0.038, SERIF, 700, '#CFEDE4');
  };
  plaque(pen, 0.565 * w, 0.2 * h, 0.41 * w, 0.18 * h, 10, '#2E2B50', '#6E6B98');
  label('HEIGHT', 0.615, 0.235);
  line(pen, card.height, w, h, 0.64, 0.275, 0.32, 0.044, FACE, 700, '#E8F4F0');
  label('WEIGHT', 0.705, 0.315);
  line(pen, card.weight, w, h, 0.73, 0.352, 0.23, 0.044, FACE, 700, '#E8F4F0');
  plaque(pen, 0.6 * w, 0.4 * h, 0.375 * w, 0.12 * h, 10, '#2E2B50', '#6E6B98');
  label('AGE', 0.645, 0.433);
  line(pen, ':', w, h, 0.73, 0.433, 0.02, 0.04, FACE, 700, '#CFEDE4');
  line(pen, card.age, w, h, 0.76, 0.433, 0.18, 0.044, FACE, 700, '#E8F4F0');
  label('DOML', 0.645, 0.485);
  line(pen, ':', w, h, 0.73, 0.485, 0.02, 0.04, FACE, 700, '#CFEDE4');
  line(pen, card.home, w, h, 0.76, 0.485, 0.2, 0.044, FACE, 700, '#E8F4F0');
  // The criminal record.
  plaque(pen, 0.565 * w, 0.54 * h, 0.41 * w, 0.21 * h, 10, '#2E2B50', '#6E6B98');
  line(pen, 'CRIMINAL RECORD', w, h, 0.6, 0.575, 0.35, 0.042, SERIF, 700, '#CFEDE4');
  card.record.forEach((entry, i) => line(pen, entry, w, h, 0.6, 0.625 + i * 0.04, 0.36, 0.036, FACE, 700, '#E8F4F0'));
  // The retina, voice print and DNA finger print panels.
  const panel = (x, wide, title) => {
    plaque(pen, x * w, 0.78 * h, wide * w, 0.2 * h, 10, '#2A2748', '#6E6B98');
    line(pen, title, w, h, x + 0.015, 0.805, wide - 0.03, 0.032, FACE, 600, '#9C9AC0');
  };
  panel(0.13, 0.17, 'RETINA');
  for (const [r, c] of [[0.065, '#1A2448'], [0.05, '#3F5FA8'], [0.033, '#24356A'], [0.014, '#0C1020']]) {
    pen.fillStyle = c;
    pen.beginPath();
    pen.arc(0.215 * w, 0.9 * h, r * h, 0, TAU);
    pen.fill();
  }
  panel(0.315, 0.29, 'VOICE PRINT');
  for (let i = 0; i < 42; i += 1) {
    const x = (0.33 + i * 0.0063) * w;
    const tall = (0.015 + 0.055 * Math.abs(Math.sin(i * 0.55)) * (0.4 + 0.6 * hash(i + 911))) * h;
    pen.fillStyle = `hsl(${(i * 9 + 200) % 360}, 70%, 62%)`;
    pen.fillRect(x, 0.9 * h - tall, 0.0035 * w, tall * 2);
  }
  panel(0.625, 0.25, 'DNA FINGER PRINT');
  for (let r = 0; r < 8; r += 1) {
    for (let i = 0; i < 6; i += 1) {
      if (hash(r * 7 + i * 3 + 401) < 0.35) continue;
      pen.fillStyle = r % 2 ? '#8FE0D8' : '#6FB8D8';
      pen.fillRect((0.645 + i * 0.035) * w, (0.835 + r * 0.017) * h, 0.026 * w, 0.005 * h);
    }
  }
  // Knobs down the right edge.
  for (const y of [0.2, 0.3, 0.55, 0.65]) {
    pen.fillStyle = '#4E4B74';
    pen.beginPath();
    pen.arc(0.988 * w, y * h, 0.012 * w, 0, TAU);
    pen.fill();
  }
  tube(pen, w, h);
}

// The set's screen: a canvas redrawn as the channel changes, and the glow it throws when on.
function tvScreen(zone) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 576;
  const pen = canvas.getContext('2d');
  screenOff(pen, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), material);
  screen.position.set(SCREEN.x, SCREEN.y, SCREEN.z);
  screen.rotation.y = PI;
  screen.name = 'bebop-tv-screen';
  zone.add(screen);
  const halo = glow(zone, '#A9B4FF', 1.2, SCREEN.x, SCREEN.y, SCREEN.z - 0.12, 0);
  hitBox(zone, 'bebop-tv', TV.wide, TV.tall, TV.deep, TV.x, F + TV.tall / 2, TV.z);
  return { pen, size: [canvas.width, canvas.height], map, material, halo, showing: 0, drawn: 'off' };
}

// What the set shows after `count` clicks, the last `p` of the way through: 0 off, 1 to 3 the
// cards, -1 static.
function tune(own, p, count) {
  const tv = own?.tv;
  if (!tv) return;
  const k = count % 4;
  const [w, h] = tv.size;
  let want;
  if (k === 0) want = p < 0.35 ? `static:${Math.floor(p * 40)}` : 'off';
  else want = p < 0.45 ? `static:${Math.floor(p * 40)}` : `card:${k - 1}`;
  tv.showing = want === 'off' ? 0 : want.startsWith('card') ? k : -1;
  if (want === tv.drawn) return;
  tv.drawn = want;
  if (want === 'off') screenOff(tv.pen, w, h);
  else if (want.startsWith('static')) screenStatic(tv.pen, w, h, Number(want.split(':')[1]) + count * 50);
  else wanted(tv.pen, w, h, CARDS[k - 1]);
  tv.map.needsUpdate = true;
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const M = materials();
  const walk = zones.pathway;
  const lounge = zones.living;
  const cook = zones.kitchen;
  const spent = {};

  const spin = pathway(walk, M);
  spent.pathway = triangles(walk);

  let before = triangles(cook);
  const stove = kitchen(cook, M);
  const lights = {
    tube: lamp(cook, TUBE_LAMP, LAMPS.strip, { power: 4.2, reach: 8, decay: 1.3 }),
    flame: lamp(cook, FLAME_LAMP, LAMPS.flame, { power: 0, reach: 4, decay: 1.6 }),
  };
  spent.kitchen = triangles(cook) - before;

  before = triangles(lounge);
  const b = heaps(['plate', 'tiles', 'ceiling', 'beam', 'panels', 'trim', 'roundFrame', 'cabinet', 'cabTop', 'step', 'dark', 'black', 'brass', 'shell', 'couchYellow', 'tableGrey', 'paper', 'cardBack', 'red', 'mug', 'ashtray', 'butt', 'tvGrey', 'pilot', 'chrome', 'warmBulb', 'tealGlow', 'lampYellow', 'lampBlue']);
  shell(b);
  steps(b);
  brassRail(b);
  sofa(b, LAYOUT.couch.at, PI / 2, LAYOUT.couch.half[1] * 2, LAYOUT.couch.half[0] * 2, 3);
  sofa(b, LAYOUT.couch2.at, -PI / 2, LAYOUT.couch2.half[1] * 2, LAYOUT.couch2.half[0] * 2, 3);
  sofa(b, LAYOUT.armchair.at, 0, LAYOUT.armchair.half[0] * 2, LAYOUT.armchair.half[1] * 2, 1);
  table(b);
  television(b);
  cabinets(b);
  fittings(b);
  meshes(lounge, b, M, 'living');
  const tree = bonsai(lounge, M);
  const tv = tvScreen(lounge);
  hitBox(lounge, 'bebop-couch', LAYOUT.couch.half[0] * 2, 0.8, LAYOUT.couch.half[1] * 2, LAYOUT.couch.at[0], F + 0.4, LAYOUT.couch.at[1]);
  glow(lounge, '#FFE2A8', 1.4, POOL[0], CEIL - 0.12, POOL[2], 0.35);
  glow(lounge, '#6FE6D2', 0.9, TEAL[0] - 0.5, TEAL[1], TEAL[2], 0.4);
  lights.pool = lamp(lounge, POOL, LAMPS.pool, { power: 13.0, reach: 6.5, decay: 1.5 });
  lights.teal = lamp(lounge, TEAL, LAMPS.teal, { power: 5.0, reach: 8, decay: 1.3 });
  lights.round = lamp(lounge, ROUND_LAMP, '#D8E8FF', { power: 4.0, reach: 8, decay: 1.3 });
  spent.living = triangles(lounge) - before;

  before = triangles(lounge);
  const g = heaps(['woodRail', 'trim', 'mustard', 'hatchGrey', 'doorDark', 'doorBlue', 'dark', 'roundGlow']);
  gallery(g);
  meshes(lounge, g, M, 'gallery');
  glow(lounge, '#DCEBFF', 0.8, HT.lamp[0], HT.lamp[1], V.aft + 0.1, 0.55);
  spent.gallery = triangles(lounge) - before;

  const fills = { pathway: fill(walk, 0.9, '#A8C0E8', '#1A2230'), living: fill(lounge, 0.55, '#6F86A4', '#3A3028'), kitchen: fill(cook, 1.1) };
  // Join what never changes into a few meshes in each zone.
  const statics = new Set(Object.values(M));
  merge(walk, statics);
  merge(lounge, statics);
  merge(cook, statics);

  return { spin, bonsai: tree, tv, stove, lights, fills, spent, last: null, stoveOn: false };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'living-couch',
    part: 'bebop-couch',
    kind: 'seat',
    act: 'sit',
    label: 'Couch: stretch out like Spike',
    seconds: 0.6,
    seat: { eye: COUCH.eye, look: COUCH.look, stand: COUCH.stand },
  },
  {
    id: 'living-bonsai',
    part: 'bebop-bonsai',
    kind: 'tool',
    label: 'Bonsai: trim a sprig',
    seconds: 0.9,
    tip: (own) => (own?.bonsai?.grown === 0 ? 'Bonsai: trimmed bare; look again' : 'Bonsai: trim a sprig'),
    move: (p, own, state) => trim(own, p, state.count),
  },
  {
    id: 'living-tv',
    part: 'bebop-tv',
    kind: 'screen',
    label: 'TV: the bounty programme',
    seconds: 0.6,
    tip: (own) => (own?.tv?.showing === 3 ? 'TV: switch it off' : own?.tv?.showing > 0 ? 'TV: the next bounty' : 'TV: the bounty programme'),
    move: (p, own, state) => tune(own, p, state.count),
  },
  {
    id: 'kitchen-stove',
    part: 'bebop-stove',
    kind: 'knob',
    label: 'Stove: light the burner',
    seconds: 0.6,
    tip: (own) => (own?.stoveOn ? 'Stove: put out the burner' : 'Stove: light the burner'),
    move: (p, own, state) => {
      if (!own?.stove) return;
      own.stoveOn = !!state.on;
      own.stove.level = state.on ? ease(p) : 1 - ease(p);
    },
  },
];

///////////////
// Idle
///////////////

// Every frame: the rooms' fill while the owner is in them, the hoops turning in space, the set's
// glow, and the flame's flicker with the steam off the wok.
export function idle(t, own, drive = {}) {
  if (!own?.spin) return;
  gate(own.fills, drive);
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const turning = ['jump', 'drop', 'orbit'].includes(drive.phase);
  own.spin.speed += ((turning ? SPIN : 0) - own.spin.speed) * Math.min(1, dt * 0.5);
  own.spin.group.rotation.z = (own.spin.group.rotation.z + own.spin.speed * dt) % TAU;
  const tv = own.tv;
  const on = tv.showing !== 0;
  const flicker = 0.92 + 0.05 * Math.sin(t * 31) + 0.03 * Math.sin(t * 7.3);
  tv.material.color.setScalar(on ? flicker : 1);
  tv.halo.material.opacity = on ? 0.3 * flicker : 0;
  const s = own.stove;
  const lit = s.level;
  const roar = 0.85 + 0.1 * Math.sin(t * 23) + 0.05 * Math.sin(t * 61);
  const wide = Math.max(0.001, lit * (0.95 + 0.05 * roar));
  s.flame.visible = lit > 0.01;
  s.flame.scale.set(wide, Math.max(0.001, lit * roar), wide);
  s.flame.rotation.y = (t * 1.7) % TAU;
  s.halo.material.opacity = 0.5 * lit * roar;
  own.lights.flame.intensity = 1.8 * lit * roar;
  s.steam.forEach((puff, i) => {
    const f = (t * 0.22 + i / s.steam.length) % 1;
    puff.position.y = s.wokY + 0.12 + f * 0.6;
    puff.position.x = LAYOUT.stove.at[0] + 0.06 * Math.sin(t * 0.8 + i * 1.9) * (0.3 + f);
    puff.scale.setScalar(0.18 + 0.35 * f);
    puff.material.opacity = 0.35 * lit * Math.sin(PI * f);
  });
}
