// The starboard boarding ramp and curved main-deck corridor (frames 15 to 22).
// The ramp, hatch and hydraulics share the hull coordinates from plan.js. Inside, the corridor
// wraps around the well and meets the forward hold at its two ends. Static fittings are batched.

import { bin, blinkStatus, block, bolts, hash, lampFlicker, lampLens, mesh, painted, quad, ramMaterials, ribbedHose, rod, soilAtFloor, surfaces, unit } from './kit.js';
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { wear, relief, cheaperLamps, occlude, roundedBox } from '../../../storyboard/shipkit.js';
import { STOW, DOWN, LIFT, OUT, HINGE, RAMP_LONG, rampPoint, bellyAt, RAMP, RAMP_RAMS, RING, ORIGIN, GROW, CORRIDOR, ARCH, OPENINGS, RAMP_HEAD, RAMP_WALL, PITB, B0, roundRing, rampSpot, rampMeasure, rampFloor, toRoom, overRamp, HOLD_JOINS, RING_LIMITS, THRESHOLD, SMUGGLING } from './plan.js';

const TAU = Math.PI * 2;
const trimmed = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

///////////////
// Measures
///////////////

const BAYS = CORRIDOR.bays;                             // ribs round the ring, one bay of wall and deck between each two
const BAY = TAU / BAYS;
const WALL = CORRIDOR.wall;                             // where the upright walls give way to the arch; the openings' height
const ROOF = RING.roof;                                 // the crown of the arch
const RISE = ROOF - WALL;                               // how far the arch rises over the walls
const SPAN = (RING.r1 - RING.r0) / 2;                   // how far it reaches in from each wall to the crown
const EDGE = CORRIDOR.edge;                             // the ramp's sides and the passage's walls, across in the hull
const ACROSS = [-OUT[1], OUT[0]];                       // square to the ramp, seen from above; negative across is forward
const LID = ORIGIN[1] + 1.10;                           // the ceiling of the hole in the belly, hull height; the passage's roof runs on level with it
const SILL = LID - 0.79;                                // the foot of the hole's lined sides, hull height
const PASS = (LID - ORIGIN[1]) * GROW;                  // the passage's roof in the room
const DOOR = RAMP.door;                                 // the doorway across the ramp, h in the hull
const GUTTER = { inner: 0.15, outer: 0.18, high: 0.16 };  // the grilled gutter along each wall's foot: how far it reaches over the deck, and up the wall
const NICHE = { deep: 0.18, low: 0.32, high: 1.9, margin: 0.1 };  // an open bay of the wall: how far it is set back, its foot and head, and the padding left each side
const RIB = { wide: 0.13, deep: 0.07 };                 // a rib's width along the ring, and how far it stands into the corridor
const HOOP = { deep: 0.24, set: 0.1, thick: 0.16 };     // the cushion hoops round the openings: their depth, how far their middle stands in from the wall, a cushion's thickness
const ROWS = { cockpit: 2 };                            // the cockpit throat has two padded rows

///////////////
// The section, and the ring's geometry
///////////////

const at = (b, r, y) => [r * Math.sin(b), y, r * Math.cos(b)];
// The way out from the middle at a bearing, and the way round toward the bearing growing.
const outward = (b) => [Math.sin(b), 0, Math.cos(b)];
const onward = (b) => [Math.cos(b), 0, -Math.sin(b)];
const lerp = (a, b, t) => a + (b - a) * t;
const flat = ([x, y]) => {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};
const bearingOf = ([x, z]) => Math.atan2(x, z);

// The two walls: their radius, and which way along the radius is into the corridor.
const WALLS = { inner: { id: 'inner', r: RING.r0, k: 1 }, outer: { id: 'outer', r: RING.r1, k: -1 } };
// A point `d` in from a wall (negative is behind it) and `y` up, at bearing b.
const onWall = (wall, b, d, y) => at(b, wall.r + wall.k * d, y);
// The way into the corridor from a wall, at bearing b.
const inward = (wall, b) => outward(b).map((v) => v * wall.k);
// A point of the section: `d` in from the wall, `y` up, its normal into the corridor as [in, up],
// and `v`, the texture's height there.
const P = (d, y, n = [1, 0], v = y) => ({ d, y, n, v });

// The arch over each wall: a quarter ellipse from the top of the wall, rising straight up from it,
// to the crown, where it lies level (18, 20). `v` runs on in metres along it from the wall's top.
const STEPS = 10;
const CURVE = (() => {
  const points = Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = (Math.PI / 2) * (i / STEPS);
    return P(SPAN * (1 - Math.cos(t)), WALL + RISE * Math.sin(t), flat([Math.cos(t) / SPAN, -Math.sin(t) / RISE]));
  });
  for (let i = 1; i < points.length; i += 1) points[i].v = points[i - 1].v + Math.hypot(points[i].d - points[i - 1].d, points[i].y - points[i - 1].y);
  return points;
})();
// The ceiling's height `d` in from a wall, and how far in from it the ceiling comes down to `y`.
const archY = (d) => WALL + RISE * Math.sqrt(Math.max(0, 1 - (1 - Math.min(SPAN, d) / SPAN) ** 2));
const archD = (y) => SPAN * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, Math.max(0, (y - WALL) / RISE)) ** 2)));
// The ceiling's hoses: in from each wall, under the arch.
const HOSE = { d: 0.45, r: 0.05 };
HOSE.y = archY(HOSE.d) - HOSE.r - 0.015;

// Bearings from b0 to b1, about `step` apart, both ends kept.
function bearings(b0, b1, step = BAY / 2) {
  const n = Math.max(1, Math.ceil((b1 - b0) / step - 1e-6));
  return Array.from({ length: n + 1 }, (_, i) => b0 + ((b1 - b0) * i) / n);
}

// The intervals of [from, to] left once the `cuts` ([b0, b1] pairs) are taken out.
function apart(from, to, cuts) {
  let left = [[from, to]];
  for (const [c0, c1] of cuts) {
    left = left.flatMap(([a, b]) => {
      if (c1 <= a || c0 >= b) return [[a, b]];
      return [[a, Math.max(a, c0)], [Math.min(b, c1), b]].filter(([x, y]) => y - x > 1e-4);
    });
  }
  return left;
}

// A strip of a wall's section swept round the ring from b0 to b1, from section point p to q, each
// corner given the normal of its own point, so the arch shades round. `uOf(bearing)` is the
// texture's u.
function strip(into, wall, b0, b1, p, q, uOf, step = BAY / 2) {
  const list = bearings(b0, b1, step);
  const normal = (b, n) => {
    const o = outward(b);
    return [o[0] * n[0] * wall.k, n[1], o[2] * n[0] * wall.k];
  };
  for (let i = 0; i < list.length - 1; i += 1) {
    const [a, b] = [list[i], list[i + 1]];
    const corners = [onWall(wall, a, p.d, p.y), onWall(wall, a, q.d, q.y), onWall(wall, b, q.d, q.y), onWall(wall, b, p.d, p.y)];
    const normals = [normal(a, p.n), normal(a, q.n), normal(b, q.n), normal(b, p.n)];
    const facing = unit([0, 1, 2].map((d) => normals[0][d] + normals[1][d] + normals[2][d] + normals[3][d]));
    quad(into, corners, facing, [[uOf(a), p.v], [uOf(a), q.v], [uOf(b), q.v], [uOf(b), p.v]], normals);
  }
}

// The pads' u: metres along the wall.
const metres = (wall) => (b) => (b - B0) * wall.r;

// A block standing at bearing b on the ring: `r` out, `y` up, `w` along the ring, `d` out and `h` up.
function onRing(into, b, r, y, w, d, h, skip = []) {
  block(into, at(b, r, y), [onward(b), [0, 1, 0], outward(b)], [w / 2, h / 2, d / 2], skip);
}

// A small lens or button on a wall at bearing b, moulded and round at its corners: its foot `d` in
// from the wall, `w` along it, `h` up and `deep` thick.
function stud(into, wall, b, d, y, w, h, deep) {
  liner(into, onWall(wall, b, d, y), [onward(b), [0, 1, 0], inward(wall, b)], [w / 2, h / 2, deep], { corner: h * 0.25, curve: 2 });
}

// The deck's u: one bay of the grating texture to each bay of the ring.
const U = (b) => (b - B0) / BAY;

// The corridor's deck texture at a point of the room, for the smuggling holds' stretch, which
// smuggling.js lays.
export function ringDeckUV(x, z) {
  return [U(roundRing(Math.atan2(x, z))), (Math.hypot(x, z) - RING.r0) / (RING.r1 - RING.r0)];
}

// The deck swept from b0 to b1, wall to wall.
function deckStrip(into, b0, b1) {
  const list = bearings(b0, b1);
  for (let i = 0; i < list.length - 1; i += 1) {
    const [a, b] = [list[i], list[i + 1]];
    quad(into, [at(a, RING.r0, 0), at(a, RING.r1, 0), at(b, RING.r1, 0), at(b, RING.r0, 0)], [0, 1, 0], [[U(a), 0], [U(a), 1], [U(b), 1], [U(b), 0]]);
  }
}

// Where the line `a` across the ramp meets the circle of radius r, going out: its h.
const hAt = (a, r) => {
  const [px, pz] = rampSpot(0, a);
  const run = px * OUT[0] + pz * OUT[1];
  return (-run + Math.sqrt(run * run - (px * px + pz * pz - r * r))) / GROW;
};
// Where the line `a` across the ramp is at the radius r: [x, z].
const edgeAt = (a, r) => rampSpot(hAt(a, r), a);
// A point on the room's ramp, h out and `a` across in the hull's metres, `up` above its tread.
function onTread(h, a, up = 0) {
  const [x, z] = rampSpot(h, a);
  return [x, rampFloor(x, z) + up, z];
}
// A point over the ramp's line, h out and `a` across, at height y.
function overTread(h, a, y) {
  const [x, z] = rampSpot(h, a);
  return [x, y, z];
}

// The ramp's stretch of the ring and the openings, as bearings round from B0.
const PIT = [roundRing(PITB[0]), roundRing(PITB[1])];
const HOLD_CUT = RING_LIMITS.map(roundRing).sort((a, b) => a - b);
const RUNS = apart(B0, B0 + TAU, [HOLD_CUT]);
const inRing = (b) => b < HOLD_CUT[0] || b > HOLD_CUT[1];
const HATCHES = [SMUGGLING.from, SMUGGLING.to].map(roundRing);
// The bearings at the outer wall between which the ramp's passage comes in under it.
const GATE = [bearingOf(edgeAt(EDGE, RING.r1)), bearingOf(edgeAt(-EDGE, RING.r1))].map(roundRing).sort((a, b) => a - b);
const rowsOf = (o) => ROWS[o.id] ?? 1;
// How far round from an opening's middle its hoop reaches, as a bearing.
const reach = (o) => (ARCH.open / 2 + HOOP.thick * rowsOf(o) + 0.05) / o.r;
const cutsOf = (wall) => [
  HOLD_CUT,
  ...OPENINGS.filter((o) => o.wall === wall.id).map((o) => [o.b - o.half, o.b + o.half]),
  ...(wall.id === 'outer' ? [GATE] : []),
];
// Which bays of a wall are left open to the machinery: about one in seven, of those the hoops and
// the gate leave clear, and not the bay the ramp control is in.
const CONTROL_AT = roundRing(PITB[0] - 0.05);
function open(wall, k) {
  const [a, b] = [B0 + k * BAY, B0 + (k + 1) * BAY];
  const busy = [
    [HOLD_CUT[0] - 0.02, HOLD_CUT[1] + 0.02],
    ...OPENINGS.filter((o) => o.wall === wall.id).map((o) => [o.b - reach(o), o.b + reach(o)]),
    ...(wall.id === 'outer' ? [[GATE[0] - 0.05, GATE[1] + 0.05]] : [[CONTROL_AT - 0.06, CONTROL_AT + 0.06]]),
  ];
  if (busy.some(([c0, c1]) => c1 > a && c0 < b)) return false;
  return (wall.k > 0 ? [0, 2, 4, 30].includes(k) : [5, 13, 27].includes(k));
}

///////////////
// Surfaces specific to the ring and ramp
///////////////

// The gutter along the foot of a wall: a dark steel strip of short slanted slots, a metre of it
// across the canvas (17, 21, 22).
function gutter(pen, w, h) {
  pen.fillStyle = '#3A3B3D';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5B5D60';
  pen.fillRect(0, 0, w, h * 0.12);
  pen.fillRect(0, h * 0.88, w, h * 0.12);
  for (let k = 0; k < 14; k += 1) {
    const x = (w * (k + 0.2)) / 14;
    pen.fillStyle = '#0F1011';
    pen.beginPath();
    pen.moveTo(x, h * 0.2);
    pen.lineTo(x + w * 0.03, h * 0.2);
    pen.lineTo(x + w * 0.045, h * 0.8);
    pen.lineTo(x + w * 0.015, h * 0.8);
    pen.fill();
    pen.fillStyle = 'rgba(160, 162, 165, 0.35)';
    pen.fillRect(x + w * 0.031, h * 0.2, 2, h * 0.6);
  }
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = `rgba(28, 24, 20, ${0.15 + 0.2 * hash(i * 3.3)})`;
    pen.fillRect(w * hash(i * 1.9), h * hash(i * 2.7), 3 + 12 * hash(i * 4.1), 2);
  }
}

// The photographed grain each kind of surface takes (wear.js): bare steel, the pads' vinyl, the
// backing cloth, rubbered hose, chipped cream paint and moulded plastic.
const GRAIN = {
  steel: { set: 'steel', setScale: 0.6, setStrength: [0.6, 1, 1] },
  vinyl: { set: 'leather', setScale: 0.5, setStrength: [0.3, 1.3, 1] },
  cloth: { set: 'canvas', setScale: 0.25, setStrength: [0.6, 1, 1] },
  rubber: { set: 'grit', setScale: 0.25, setStrength: [0.4, 0.6, 0.8] },
  paint: { set: 'painted', setScale: 1.1, setStrength: [0.03, 0.4, 0.6] },
  plastic: { set: 'plastic', setScale: 0.3, setStrength: [0.6, 1.5, 1] },
};

// A painted material whose drawn seams, slots, ribs and bolts stand in relief.
function raised(material, strength, depth = 0.6) {
  const bumps = relief(material.map.image, { strength, wrap: true });
  if (!bumps) return material;
  bumps.wrapS = bumps.wrapT = THREE.RepeatWrapping;
  material.normalMap = bumps;
  material.normalScale.set(depth, depth);
  return material;
}

let ringSteel;
export function ringDeckMaterial() {
  ringSteel ??= painted((pen, w, h) => {
    const shade = pen.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, '#383A3C');
    shade.addColorStop(0.28, '#56585A');
    shade.addColorStop(0.72, '#57595A');
    shade.addColorStop(1, '#3B3D40');
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#353638';
    pen.fillRect(0, 0, 3, h);
    for (const y of [h * 0.14, h * 0.86]) {
      pen.fillRect(0, y, w, 2);
      bolts(pen, [[w * 0.09, y + 7], [w * 0.91, y + 7]], 2);
    }
    for (let i = 0; i < 370; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(29,28,26,0.17)' : 'rgba(204,202,193,0.16)';
      pen.fillRect(w * hash(i + 85), h * hash(i + 903), 1 + 11 * hash(i + 31), 1);
    }
  }, [384, 256], { metal: 0.5, rough: 0.1 });
  // Dark, worn, with a soft sheen of the lamps in it.
  ringSteel.color.set('#5E5E5C');
  wear(ringSteel, { ...GRAIN.steel, setScale: 0.9, setStrength: [0.7, 0.8, 1], room: 'room', ahead: 0, tint: '#FFF0E0', scale: 1.2, grime: 0.55, chips: 0.01, relief: 0.12, bare: '#6E6A64', dirt: '#2C2824', contrast: 1.5, mirror: 4.2, spread: 0.12, fill: 0.8 });
  return ringSteel;
}

// The back of an open bay of the wall: bundles of cables run across it, grey, black and red, tied
// and sagging, with the fluff and grime that gathers on them (17, 21, 22).
function cables(pen, w, h) {
  pen.fillStyle = '#1C1B19';
  pen.fillRect(0, 0, w, h);
  const tones = ['#6E6C67', '#4A4845', '#8A847A', '#2A2927', '#7D2A22', '#5D5A55', '#A39C8E'];
  for (let i = 0; i < 26; i += 1) {
    const y = h * (0.04 + 0.92 * hash(i * 5.7 + 0.2));
    const thick = 3 + 9 * hash(i * 2.3);
    const sag = h * 0.03 * hash(i * 8.1);
    pen.strokeStyle = tones[i % tones.length];
    pen.lineWidth = thick;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.quadraticCurveTo(w / 2, y + sag, w, y);
    pen.stroke();
    pen.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    pen.lineWidth = 1;
    pen.beginPath();
    pen.moveTo(0, y - thick / 3);
    pen.quadraticCurveTo(w / 2, y + sag - thick / 3, w, y - thick / 3);
    pen.stroke();
  }
  for (let k = 0; k < 5; k += 1) {
    pen.fillStyle = '#2E2D2B';
    pen.fillRect(w * (0.12 + k * 0.19), 0, 6, h);
  }
  for (let i = 0; i < 70; i += 1) {
    const x = w * hash(i * 1.3 + 4);
    const y = h * hash(i * 2.9 + 1);
    const r = 3 + 10 * hash(i * 6.1);
    const fluff = pen.createRadialGradient(x, y, 0, x, y, r);
    fluff.addColorStop(0, 'rgba(176, 160, 128, 0.5)');
    fluff.addColorStop(1, 'rgba(176, 160, 128, 0)');
    pen.fillStyle = fluff;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// The ramp's tread, as the hull's: steel-grey deck plate with fine ribs across it and a gold edge
// each side, worn along the middle where feet go.
function tread(pen, w, h) {
  pen.fillStyle = '#5E5C58';
  pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) {
    pen.fillStyle = '#403E3A';
    pen.fillRect(0, y, w, 3);
    pen.fillStyle = '#86837C';
    pen.fillRect(0, y + 3, w, 1);
  }
  const worn = pen.createLinearGradient(0, 0, w, 0);
  worn.addColorStop(0.2, 'rgba(150, 152, 155, 0)');
  worn.addColorStop(0.5, 'rgba(150, 152, 155, 0.18)');
  worn.addColorStop(0.8, 'rgba(150, 152, 155, 0)');
  pen.fillStyle = worn;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#948058';
  for (const x of [0, w * 0.965]) pen.fillRect(x, 0.16 * h, w * 0.035, h * 0.56);
  pen.fillStyle = '#3A3834';
  pen.fillRect(w * 0.05, 0, w * 0.03, h);
  pen.fillRect(w * 0.92, 0, w * 0.03, h);
}

// The passage's roof and the belly's lining: pale warm cream plates in ribbed panels, darker
// toward the foot.
function lining(pen, w, h) {
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#E6DDCE');
  shade.addColorStop(1, '#B6AA98');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 4; k += 1) {
    pen.fillStyle = 'rgba(0, 0, 0, 0.3)';
    pen.fillRect(0, (h * (k + 1)) / 5, w, 3);
  }
  pen.fillStyle = '#2E2A26';
  pen.fillRect(w * 0.1, h * 0.15, w * 0.8, h * 0.08);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(60,48,36,0.16)' : 'rgba(250,244,232,0.12)';
    pen.fillRect(w * hash(i + 3.1), h * hash(i + 7.7), 2 + 14 * hash(i + 1.9), 1);
  }
  bolts(pen, [[w * 0.06, h * 0.06], [w * 0.94, h * 0.06], [w * 0.06, h * 0.94], [w * 0.94, h * 0.94]], 3);
}

// The ramp control's face: a plate of push-buttons under a strip of tell-tales, as the boxes beside
// the corridor's doorways (17).
function keypad(pen, w, h) {
  pen.fillStyle = '#C9C6BC';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#26272A';
  pen.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);
  const lamps = ['#FF6A3A', '#FFD27A', '#7DFFA4'];
  for (let k = 0; k < 3; k += 1) {
    pen.fillStyle = lamps[k];
    pen.fillRect(w * (0.2 + k * 0.22), h * 0.14, w * 0.14, h * 0.06);
  }
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      pen.fillStyle = '#E8E4D8';
      pen.fillRect(w * (0.22 + col * 0.34), h * (0.32 + row * 0.18), w * 0.22, h * 0.11);
      pen.fillStyle = '#8E8A80';
      pen.fillRect(w * (0.22 + col * 0.34), h * (0.41 + row * 0.18), w * 0.22, h * 0.02);
    }
  }
}

///////////////
// A moulded pad, full across its middle and rolled round its edge back into what it is fixed to,
// as the set's padding is (17, 18): a grid over its face whose depth falls away in a quarter round
// `roll` wide at the edge. `place(u, v, w)` lays it on a curved wall; `corner` sets how wide the
// roll is, or `round` makes it that share of the pad's smaller half, for a fat cushion domed all over.
// Its uvs run 0 to 1 across and up its face. Its corners are rounded as its edges are: the square
// of each corner is folded onto a quarter of a disc. `spanUp` cuts the flat between the rolled
// edges, for a pad that bends with what it lies on.
export function liner(into, centre, axes, [half, high, depth], { place, corner = 0.053, round = 0, curve = 1, curveUp = curve, spanUp = 1 } = {}) {
  const at = (u, v, w) => (place ? place(u, v, w) : centre.map((p, d) => p + u * axes[0][d] + v * axes[1][d] + w * axes[2][d]));
  const roll = round ? Math.min(half, high) * round : Math.min(corner * 1.6, half * 0.45, high * 0.45);
  // The rolled edge in `curve` pieces round its quarter turn across the pad and `curveUp` up it
  // (one: a single chamfer).
  const steps = (size, pieces, span) => {
    const edge = Array.from({ length: pieces }, (_, i) => roll * (1 - Math.cos((Math.PI / 2) * (i / pieces))));
    return [...edge.map((k) => -size + k), ...Array.from({ length: span + 1 }, (_, i) => lerp(roll - size, size - roll, i / span)), ...[...edge].reverse().map((k) => size - k)];
  };
  const us = steps(half, curve, 1);
  const vs = steps(high, curveUp, spanUp);
  const e = Math.min(0.004, roll * 0.2);
  const pointAt = (u, v) => {
    const [a, b] = [trimmed((Math.abs(u) - half + roll) / roll, 0, 1), trimmed((Math.abs(v) - high + roll) / roll, 0, 1)];
    const [x, y] = [Math.sign(u) * a * Math.sqrt(1 - (b * b) / 2), Math.sign(v) * b * Math.sqrt(1 - (a * a) / 2)];
    const rise = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const [pu, pv, pw] = [a > 0 ? Math.sign(u) * (half - roll) + x * roll : u, b > 0 ? Math.sign(v) * (high - roll) + y * roll : v, depth * rise];
    const way = (p, q) => unit(p.map((n, d) => n - q[d]));
    const across = way(at(pu + e, pv, pw), at(pu - e, pv, pw));
    const up = way(at(pu, pv + e, pw), at(pu, pv - e, pw));
    const out = way(at(pu, pv, pw + e), at(pu, pv, pw));
    let face = unit([across[1] * up[2] - across[2] * up[1], across[2] * up[0] - across[0] * up[2], across[0] * up[1] - across[1] * up[0]]);
    if (face[0] * out[0] + face[1] * out[1] + face[2] * out[2] < 0) face = face.map((n) => -n);
    const n = unit(face.map((f, d) => (across[d] * x + up[d] * y) / roll + (f * rise) / depth));
    return { p: at(pu, pv, pw), n, uv: [0.5 + pu / (2 * half), 0.5 + pv / (2 * high)] };
  };
  const grid = us.map((u) => vs.map((v) => pointAt(u, v)));
  for (let i = 1; i < us.length; i += 1) {
    for (let j = 1; j < vs.length; j += 1) {
      const corners = [grid[i - 1][j - 1], grid[i][j - 1], grid[i][j], grid[i - 1][j]];
      const facing = unit(corners.reduce((sum, c) => sum.map((x, d) => x + c.n[d]), [0, 0, 0]));
      quad(into, corners.map((c) => c.p), facing, corners.map((c) => c.uv), corners.map((c) => c.n));
    }
  }
}

// How finely the corridor's own pads and arches are drawn.
const PAD = { curve: 3 };
const FINE = { curve: 3, curveUp: 3, around: 28 };

// A hose or cable in one skin along the points given: its corners bent round over up to `round`
// metres, its rings turned with it so no joint opens at a bend, a moulded rib every `pitch` metres
// (none at 0), and its ends closed.
function sweep(into, points, radius, { sides = 10, pitch = 0, round = 0, steps = 3 } = {}) {
  const between = (a, b, t) => a.map((v, d) => lerp(v, b[d], t));
  const long = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const way = (a, b) => unit(b.map((v, d) => v - a[d]));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const path = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [a, b, c] = points.slice(i - 1, i + 2);
    const [la, lc] = [long(a, b), long(b, c)];
    const cut = Math.min(round, la * 0.45, lc * 0.45);
    if (cut < 0.004 || dot(way(a, b), way(b, c)) > 0.99) {
      path.push(b);
      continue;
    }
    const [from, to] = [between(b, a, cut / la), between(b, c, cut / lc)];
    for (let k = 0; k <= steps; k += 1) path.push(between(between(from, b, k / steps), between(b, to, k / steps), k / steps));
  }
  path.push(points.at(-1));
  // A rib's section: along the hose, how far it stands off it, and which way its side leans.
  const rib = [[-0.018, 1, -0.4], [-0.008, 1.2, -0.4], [0.008, 1.2, 0.4], [0.018, 1, 0.4]];
  const rings = [];
  let due = pitch ? pitch / 2 : Infinity;
  path.forEach((p, i) => {
    const before = i ? way(path[i - 1], p) : null;
    const after = i < path.length - 1 ? way(p, path[i + 1]) : null;
    const along = unit([0, 1, 2].map((d) => (before?.[d] ?? 0) + (after?.[d] ?? 0)));
    rings.push({ p, along, r: radius, lean: 0 });
    if (!after) return;
    const run = long(p, path[i + 1]);
    while (due < run) {
      if (run < 0.05) {
        due = run;
        break;
      }
      const s = trimmed(due, 0.02, run - 0.02);
      for (const [off, wide, lean] of rib) rings.push({ p: between(p, path[i + 1], (s + off) / run), along: after, r: radius * wide, lean });
      due = s + Math.max(pitch, 0.05);
    }
    due -= run;
  });
  let side = Math.abs(rings[0].along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const skin = rings.map(({ p, along, r, lean }) => {
    const off = dot(side, along);
    side = unit(side.map((v, d) => v - off * along[d]));
    const up = [along[1] * side[2] - along[2] * side[1], along[2] * side[0] - along[0] * side[2], along[0] * side[1] - along[1] * side[0]];
    return Array.from({ length: sides + 1 }, (_, i) => {
      const t = ((i % sides) / sides) * TAU;
      const out = side.map((v, d) => Math.cos(t) * v + Math.sin(t) * up[d]);
      return { p: p.map((v, d) => v + out[d] * r), n: unit(out.map((v, d) => v + lean * along[d])) };
    });
  });
  for (let k = 1; k < skin.length; k += 1) {
    for (let i = 1; i <= sides; i += 1) {
      const q = [skin[k - 1][i - 1], skin[k][i - 1], skin[k][i], skin[k - 1][i]];
      quad(into, q.map((c) => c.p), q[0].n.map((v, d) => v + q[2].n[d]), undefined, q.map((c) => c.n));
    }
  }
  for (const [ring, k] of [[0, -1], [skin.length - 1, 1]]) {
    for (let i = 1; i < sides - 1; i += 2) quad(into, [0, i, i + 1, i + 2].map((j) => skin[ring][j].p), rings[ring].along.map((v) => v * k));
  }
}

export function paddedArch(bins, centre, along, out, { half, high, deep, count = 17, rows = 1, thick, curve = 1, curveUp = 2, around = 14 }) {
  const spring = high - half;
  const arc = Math.PI * half;
  const long = 2 * spring + arc;
  const axis = (x, y) => [x * along[0], y, x * along[2]];
  const point = ([u, v], offset, behind) => centre.map((p, d) => p + u * along[d] + v * (d === 1) - behind * out[d] + offset[d]);
  const section = (s, r, behind) => {
    const t = trimmed((s - spring) / half, 0, Math.PI);
    const [x, y] = [-Math.cos(t), Math.sin(t)];
    const rise = s < spring ? s : s > spring + arc ? long - s : spring + (half + r) * y;
    return point([(half + r) * x, rise], [0, 0, 0], behind);
  };
  const hoop = [[-half, 0, -1, 0], ...Array.from({ length: around + 1 }, (_, i) => {
    const a = (Math.PI * i) / around;
    return [-half * Math.cos(a), spring + half * Math.sin(a), -Math.cos(a), Math.sin(a)];
  }), [half, 0, 1, 0]];
  for (let i = 1; i < hoop.length; i += 1) {
    const a = hoop[i - 1], b = hoop[i];
    const inner = (p, inset) => point(p, axis(0, 0), inset);
    const outer = (p) => point(p, axis(p[2] * (rows * thick + 0.035), p[3] * (rows * thick + 0.035)), deep * 0.19);
    const facing = axis(-a[2] - b[2], -a[3] - b[3]);
    quad(bins.rib, [inner(a, deep * 0.19), inner(b, deep * 0.19), outer(b), outer(a)], out);
    const [na, nb] = [a, b].map((p) => axis(-p[2], -p[3]));
    quad(bins.rib, [inner(a, deep * 0.95), inner(b, deep * 0.95), inner(b, deep * 0.19), inner(a, deep * 0.19)], facing, undefined, [na, nb, nb, na]);
  }
  for (let row = 0; row < rows; row += 1) {
    const r = thick * (0.5 + row) + row * 0.012;
    const rail = r - thick * 0.5 + 0.012;
    const railAt = (p, offset) => point(p, axis(p[2] * (rail + offset), p[3] * (rail + offset)), deep * 0.14);
    if (row === 0) {
      const path = hoop.map((p) => railAt(p, 0.02));
      if (curve > 1) sweep(bins.hose, path, 0.032, { sides: 8, pitch: 0.24 });
      else ribbedHose(bins.hose, path, 0.032, 0.24, 5, { even: true });
    }
    const n = count + 3 * row;
    const step = long / n;
    for (let k = 0; k < n; k += 1) {
      const s = (k + 0.5) * step;
      const t = Math.min(Math.PI, Math.max(0, (s - spring) / half));
      const [x, y] = [-Math.cos(t), Math.sin(t)];
      const rise = s < spring ? s : s > spring + arc ? long - s : spring + (half + r) * y;
      const offset = (half + r) * x;
      const c = point([offset, rise], [0, 0, 0], deep * 0.27);
      const scale = (s > spring && s < spring + arc) ? half / (half + r) : 1;
      liner(bins.cushion, c, [axis(y, -x), axis(x, y), out], [step / 2 - 0.008, thick / 2, deep * 0.46], {
        place: (u, v, w) => section(s + u * scale, r + v, deep * 0.27 - w),
        round: 0.85,
        curve,
        curveUp,
      });
    }
  }
}

// A pad's cover, the whole pad across the canvas: worn cream-grey vinyl, mottled and rubbed, creased
// in from its rolled edges, grimed darker toward its foot and round its edge. relief() raises the
// creases from it.
function upholstery(pen, w, h) {
  pen.fillStyle = '#C6BEB0';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(60,50,40,0.09)' : 'rgba(245,240,228,0.12)';
    pen.fillRect(w * hash(i), h * hash(i + 550), 1 + 6 * hash(i + 17), 1 + 2 * hash(i + 29));
  }
  for (let i = 0; i < 9; i += 1) {
    const [x, y] = [w * hash(i + 71), h * hash(i + 97)];
    const blot = pen.createRadialGradient(x, y, 0, x, y, 8 + 26 * hash(i + 13));
    blot.addColorStop(0, i % 3 ? 'rgba(80,64,48,0.22)' : 'rgba(250,244,230,0.18)');
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = blot;
    pen.fillRect(0, 0, w, h);
  }
  // Creases running in from the edges.
  for (let i = 0; i < 16; i += 1) {
    const side = i % 4;
    const t = hash(i + 201);
    const [x, y] = side === 0 ? [t * w, 2] : side === 1 ? [t * w, h - 2] : side === 2 ? [2, t * h] : [w - 2, t * h];
    const [dx, dy] = side === 0 ? [0, 1] : side === 1 ? [0, -1] : side === 2 ? [1, 0] : [-1, 0];
    const long = 6 + 14 * hash(i + 233);
    const bend = (hash(i + 251) - 0.5) * 10;
    for (const [off, ink, lw] of [[0, 'rgba(40,30,22,0.18)', 1.3], [1.3, 'rgba(255,250,240,0.1)', 1]]) {
      pen.strokeStyle = ink;
      pen.lineWidth = lw;
      pen.beginPath();
      pen.moveTo(x + off * dy, y + off * dx);
      pen.quadraticCurveTo(x + dx * long * 0.5 + dy * bend + off * dy, y + dy * long * 0.5 + dx * bend + off * dx, x + dx * long + off * dy, y + dy * long + off * dx);
      pen.stroke();
    }
  }
  // Grime run down it in faint streaks.
  for (let i = 0; i < 14; i += 1) {
    const x = w * hash(i + 401);
    const run = pen.createLinearGradient(0, 0, 0, h);
    run.addColorStop(0, 'rgba(50,40,30,0.12)');
    run.addColorStop(0.4 + 0.5 * hash(i + 433), 'rgba(50,40,30,0)');
    pen.fillStyle = run;
    pen.fillRect(x, 0, 1 + 3 * hash(i + 457), h);
  }
  const foot = pen.createLinearGradient(0, 0, 0, h);
  foot.addColorStop(0, 'rgba(40,32,24,0)');
  foot.addColorStop(0.65, 'rgba(40,32,24,0.06)');
  foot.addColorStop(1, 'rgba(40,32,24,0.3)');
  pen.fillStyle = foot;
  pen.fillRect(0, 0, w, h);
  const rim = pen.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.62);
  rim.addColorStop(0, 'rgba(40,32,24,0)');
  rim.addColorStop(1, 'rgba(40,32,24,0.28)');
  pen.fillStyle = rim;
  pen.fillRect(0, 0, w, h);
}

// The pads' and the hoops' covers (upholstery() with its creases in relief), worn, and the dark
// metal of the ribs and hoops; the hold's doorways use them too.
let covers;
export function padding() {
  if (covers) return covers;
  const cover = (shade) => {
    const made = painted(upholstery, [192, 160], { rough: 0.62, metal: 0 });
    made.color.set(shade);
    const bumps = relief(made.map.image, { strength: 1.8 });
    if (bumps) {
      made.normalMap = bumps;
      made.normalScale.set(0.55, 0.55);
    }
    return wear(made, { ...GRAIN.vinyl, room: 'room', ahead: 0, tint: '#FFF0E0', scale: 1.4, grime: 0.55, chips: 0, relief: 0.15, spread: 0.2, dirt: '#4A3C2C', contrast: 1.3, fill: 1.3, low: 0.35, under: 1.3 });
  };
  covers = {
    pad: cover('#FFFFFF'),
    hoop: cover('#F2EEE6'),
    ring: wear(std('#2E2B28', { rough: 0.5, metal: 0.55, flat: false }), { ...GRAIN.steel, room: 'room', ahead: 0, tint: '#FFF0E0', scale: 2.2, grime: 0.85, chips: 0.02, relief: 0.5, bare: '#8A857D', dirt: '#3A2C20', contrast: 1.4, mirror: 0.4, fill: 1 }),
  };
  return covers;
}

// Five round lamps in a row, each a lit ring on a dark cup with a moulded rim.
export function lensBank(bins, centre, along, up, into, lens, scale = 1) {
  const sides = 18;
  const at = (u, v, n) => centre.map((p, i) => p + scale * (u * along[i] + v * up[i] + n * into[i]));
  const band = (bin, u, [r0, d0, out0], [r1, d1, out1], sides = 18) => {
    for (let i = 0; i < sides; i += 1) {
      const point = (r, d, k) => at(u + r * Math.cos((k * TAU) / sides), r * 0.79 * Math.sin((k * TAU) / sides), d);
      const lean = (out, k) => unit(into.map((n, d) => n * (1 - Math.abs(out)) + out * (along[d] * Math.cos((k * TAU) / sides) + up[d] * Math.sin((k * TAU) / sides))));
      quad(bin, [point(r0, d0, i), point(r0, d0, i + 1), point(r1, d1, i + 1), point(r1, d1, i)], lean((out0 + out1) / 2, i + 0.5), undefined,
        [lean(out0, i), lean(out0, i + 1), lean(out1, i + 1), lean(out1, i)]);
    }
  };
  for (let lamp = -2; lamp <= 2; lamp += 1) {
    const u = lamp * 0.185;
    // The lit ring is eight plain pieces; the round rim and the round boss before it give it its outline.
    band(lens, u, [0.0747, 0.013, 0], [0.041, 0.013, 0], 8);
    band(bins.lampPanel, u, [0.069, 0.0145, -0.6], [0.076, 0.021, 0]);
    band(bins.lampPanel, u, [0.076, 0.021, 0], [0.086, 0, 1]);
    const cup = Array.from({ length: sides }, (_, i) => at(u + 0.043 * Math.cos((i * TAU) / sides), 0.043 * 0.79 * Math.sin((i * TAU) / sides), 0.0155));
    for (let i = 1; i < sides - 1; i += 2) quad(bins.lampPanel, [cup[0], cup[i], cup[i + 1], cup[(i + 2) % sides]], into);
  }
}

///////////////
// The hoops round the openings
///////////////

// The wall behind a hoop's round top, from the curve up to `top`, in the hoop's plane and faced both
// ways: `centre` the opening's middle on its floor, `along` across it, `out` through it, `half` its
// half width, `spring` where its round top begins over `centre`.
function fillArch(into, centre, along, out, half, spring, top, uv) {
  const n = FINE.around;
  const on = (x, y) => [0, 1, 2].map((d) => centre[d] + x * along[d] + (d === 1 ? y : 0));
  for (let i = 0; i < n; i += 1) {
    const [a0, a1] = [Math.PI - (Math.PI * i) / n, Math.PI - (Math.PI * (i + 1)) / n];
    const [x0, x1] = [half * Math.cos(a0), half * Math.cos(a1)];
    const [y0, y1] = [spring + half * Math.sin(a0), spring + half * Math.sin(a1)];
    const corners = [on(x0, y0), on(x1, y1), on(x1, top), on(x0, top)];
    const uvs = [[uv(x0), centre[1] + y0], [uv(x1), centre[1] + y1], [uv(x1), centre[1] + top], [uv(x0), centre[1] + top]];
    quad(into, corners, out, uvs);
    quad(into, corners, out.map((v) => -v), uvs);
  }
}

// An opening off the corridor, on this side: the hoop of cushions round it, the wall filled in
// behind its round top, the five green lamps over it on a housing under the arch, and the door pad
// beside it (17, 19, 25).
function opening(bins, o) {
  const wall = WALLS[o.wall];
  const rows = rowsOf(o);
  const half = ARCH.open / 2;
  const centre = onWall(wall, o.b, HOOP.set, 0);
  const along = onward(o.b);
  const into = inward(wall, o.b);
  paddedArch(bins, centre, along, into, { half, high: ARCH.high, deep: HOOP.deep, rows, count: 19, thick: HOOP.thick, ...FINE });
  const spring = ARCH.high - half;
  const edge = half + rows * HOOP.thick + 0.04;
  // The cable round it keeps to the curve of the wall, clear of the pads.
  const on = (x, y) => onWall(wall, o.b + x / wall.r, HOOP.set, y);
  const path = [[-edge, 0.18], ...Array.from({ length: 21 }, (_, i) => {
    const a = -Math.PI / 2 + Math.PI * i / 20;
    return [edge * Math.sin(a), Math.min(ROOF - 0.04, spring + edge * Math.cos(a))];
  }), [edge, 0.18]];
  sweep(bins.cable, path.map(([x, y]) => on(x, y)), 0.035, { pitch: 0.3 });
  fillArch(bins.padded, onWall(wall, o.b, 0, 0), along, into, half, ARCH.high - half, WALL, (x) => (o.b - B0) * wall.r + x);
  doorLamps(bins, wall, o.b, ARCH.high);
  // The door pad, a box with a lit pad, beside it at the height of a hand.
  const pad = o.b - reach(o) - 0.12 / o.r;
  onRing(bins.kit, pad, wall.r + wall.k * 0.04, 1.2, 0.16, 0.08, 0.26);
  stud(bins.glow, wall, pad, 0.08, 1.26, 0.08, 0.06, 0.011);
  stud(bins.status, wall, pad, 0.08, 1.14, 0.03, 0.02, 0.01);
}

///////////////
// The corridor
///////////////

// One bay of a wall left open to the machinery behind it (17, 21, 22): set back from the wall,
// cables tangled across its back, a hose and three cables run across it, and the ceiling's hose
// dropping into it and climbing out again. The padding stays round it.
function niche(bins, wall, a, b) {
  const m = NICHE.margin / wall.r;
  const [a1, b1] = [a + m, b - m];
  const pads = metres(wall);
  const back = -NICHE.deep;
  strip(bins.padded, wall, a, b, P(0, GUTTER.high), P(0, NICHE.low), pads);
  strip(bins.padded, wall, a, b, P(0, NICHE.high), P(0, WALL), pads);
  strip(bins.padded, wall, a, a1, P(0, NICHE.low), P(0, NICHE.high), pads);
  strip(bins.padded, wall, b1, b, P(0, NICHE.low), P(0, NICHE.high), pads);
  strip(bins.cables, wall, a1, b1, P(back, NICHE.low, [1, 0], 0), P(back, NICHE.high, [1, 0], 1), (x) => (x - a1) / (b1 - a1));
  strip(bins.reveal, wall, a1, b1, P(back, NICHE.high, [0, -1], 0), P(0, NICHE.high, [0, -1], 1), (x) => (x - B0) * wall.r);
  strip(bins.reveal, wall, a1, b1, P(0, NICHE.low, [0, 1], 0), P(back, NICHE.low, [0, 1], 1), (x) => (x - B0) * wall.r);
  for (const [x, s] of [[a1, 1], [b1, -1]]) {
    const corners = [onWall(wall, x, 0, NICHE.low), onWall(wall, x, back, NICHE.low), onWall(wall, x, back, NICHE.high), onWall(wall, x, 0, NICHE.high)];
    quad(bins.reveal, corners, onward(x).map((v) => v * s));
  }
  // Across it: a ribbed hose, and three cables, one of them red.
  const across = (d, y) => [onWall(wall, a1, d, y), onWall(wall, (a1 + b1) / 2, d - 0.01, y - 0.02), onWall(wall, b1, d, y)];
  sweep(bins.hose, across(back + 0.07, 1.08), 0.04, { pitch: 0.23, round: 0.2 });
  for (const [y, into] of [[0.55, bins.cable], [0.68, bins.red], [1.32, bins.cable]]) {
    sweep(into, across(back + 0.05, y), 0.022, { sides: 8, round: 0.2 });
  }
  // A loose bundle of cables, grey, black, red and pale, drops in at one end from over the bay
  // and sags across it to the other, bound together where it comes in (21, 22).
  const loom = [bins.kit, bins.red, bins.kit, bins.hose, bins.kit, bins.red, bins.gutter, bins.kit];
  loom.forEach((into, j) => {
    const d = back + 0.04 + 0.014 * (j % 4);
    const spread = (j - 3.5) * 0.022;
    const sag = 0.1 + 0.18 * hash(j * 3.7 + wall.k);
    const run = [[0.07 + spread * 0.4, NICHE.high + 0.02], [0.09 + spread, NICHE.high - 0.42 + spread], [0.3 + spread, 0.78 + sag * 0.5 + spread],
      [(b1 - a1) * wall.r * 0.62, 0.5 + sag + spread * 0.5], [(b1 - a1) * wall.r - 0.06, 0.4 + 0.06 * j]]
      .map(([u, y]) => onWall(wall, b1 - u / wall.r, d, y));
    sweep(into, run, 0.011 + 0.004 * (j % 3), { sides: 8, round: 0.16, steps: 4 });
  });
  for (const y of [NICHE.high - 0.12, NICHE.high - 0.36]) block(bins.trim, onWall(wall, b1 - 0.09 / wall.r, back + 0.065, y), [onward(b1), [0, 1, 0], inward(wall, b1)], [0.06, 0.018, 0.04]);
  // The ceiling's hose comes down in front of it at one end, in under its hoop, along it and back
  // up and out at the other.
  const [x1, x2] = [a1 + 0.12 / wall.r, b1 - 0.12 / wall.r];
  sweep(bins.hose, [
    onWall(wall, x1 - 0.25 / wall.r, HOSE.d, HOSE.y), onWall(wall, x1, 0.028, 2.14), onWall(wall, x1, 0.028, 1.72), onWall(wall, x1, back + 0.07, 1.6),
    onWall(wall, (x1 + x2) / 2, back + 0.06, 1.55), onWall(wall, x2, back + 0.07, 1.6), onWall(wall, x2, 0.028, 1.72), onWall(wall, x2, 0.028, 2.14),
    onWall(wall, x2 + 0.25 / wall.r, HOSE.d, HOSE.y),
  ], 0.042, { pitch: 0.24, round: 0.12, steps: 4 });
  // Framed, as the films' wall bays are, by a hoop of cushions that stands in for the ribs either
  // side, with five green lamps over it (17, 21, 22).
  const mid = (a + b) / 2;
  const half = ((b1 - a1) * wall.r) / 2;
  const along = onward(mid);
  const into = inward(wall, mid);
  paddedArch(bins, onWall(wall, mid, -0.008, 0), along, into, { half, high: NICHE.high, deep: 0.2, count: 11, thick: 0.15, ...FINE });
  doorLamps(bins, wall, mid, NICHE.high + 0.15);
}

// Five green lamps on a housing under the arch, over an opening or a wall bay whose hoop reaches up
// to `top` (17).
function doorLamps(bins, wall, b, top) {
  const y = Math.min(ROOF - 0.12, Math.max(WALL + 0.13, top + 0.09));
  const d = archD(y + 0.055) + 0.073;
  const along = onward(b);
  const into = inward(wall, b);
  block(bins.trim, onWall(wall, b, d / 2, y), [along, [0, 1, 0], into], [0.4, 0.055, d / 2], ['-w', '+v']);
  lensBank(bins, onWall(wall, b, d, y), along, [0, 1, 0], into, bins.doorLamp);
}

// A rib runs from its foot above the gutter, over the arch and down the opposite wall (18, 20).
function ribAt(bins, b, legs, upholstered) {
  for (const wall of [WALLS.inner, WALLS.outer]) {
    const into = inward(wall, b);
    const axes = (dir) => [onward(b), dir, into];
    // A wall bay's hoop stands in for the rib's leg either side of it.
    if (legs[wall.id]) ribLeg(bins, wall, b, axes, upholstered);
    // Over the arch, a piece for each step of it, standing off the ceiling along its normal, its two
    // long edges eased: across it, how far round and off the ceiling, and which way it faces there.
    const [w, h, e] = [RIB.wide / 2, RIB.deep, 0.016];
    const section = [[-w, 0, -1, 0], [-w, h - e, -1, 0], [e - w, h, 0, 1], [w - e, h, 0, 1], [w, h - e, 1, 0], [w, 0, 1, 0]];
    const point = ([x, off], c) => onWall(wall, b + x / wall.r, c.d + c.n[0] * off, c.y + c.n[1] * off);
    const normal = ([, , side, face], c) => unit([0, 1, 2].map((d) => side * onward(b)[d] + face * (d === 1 ? c.n[1] : into[d] * c.n[0])));
    for (let i = 0; i < STEPS; i += 1) {
      for (let k = 1; k < section.length; k += 1) {
        const corners = [[section[k - 1], CURVE[i]], [section[k], CURVE[i]], [section[k], CURVE[i + 1]], [section[k - 1], CURVE[i + 1]]];
        const normals = corners.map(([s, c]) => normal(s, c));
        quad(bins.rib, corners.map(([s, c]) => point(s, c)), normals[0].map((v, d) => v + normals[2][d]), corners.map(([s, c]) => [s[0], c.v]), normals);
      }
    }
  }
}

// A rib's leg, broad foot and optional stack of padded inserts.
function ribLeg(bins, wall, b, axes, upholstered) {
  {
    const leg = [onWall(wall, b, RIB.deep / 2, GUTTER.high), onWall(wall, b, RIB.deep / 2, WALL)];
    block(bins.rib, [0, 1, 2].map((d) => (leg[0][d] + leg[1][d]) / 2), axes([0, 1, 0]), [RIB.wide / 2, (WALL - GUTTER.high) / 2 + 0.01, RIB.deep / 2], ['-w']);
    block(bins.rib, onWall(wall, b, 0.09, (GUTTER.high + 0.04) / 2), axes([0, 1, 0]), [RIB.wide / 2 + 0.02, (GUTTER.high + 0.04) / 2, 0.09], ['-w', '-v']);
    const rib = axes([0, 1, 0]);
    for (const y of upholstered ? [0.46, 0.89, 1.32, 1.75] : []) {
      liner(bins.upholstery, onWall(wall, b, RIB.deep - 0.014, y), rib, [0.077, 0.192, 0.047], { corner: 0.027, curve: 2 });
    }
  }
}

// The lamps that light the ring, and the one of them that flickers: under five of the ceiling's
// lamp panels, the first over the ramp's head.
const LAMPS = [-1.68, -0.70, 1.07, 2.15, 3.65].map((b) => B0 + (Math.floor((roundRing(b) - B0) / BAY) + 0.5) * BAY);
const FLICKERING = 1;
const RAM_OFF = -0.27;                                // how far the rams and hose on the ramp's arch stand in front of it

// A short tapered passage carries the round corridor section to each flat hold bulkhead.
function holdPassage(bins, { inner, outer, span, facing, at: door }) {
  const point = (side, across, y) => inner[side].map((p, d) => d === 1 ? y : lerp(p, outer[side][d], across));
  const across = [Math.cos(facing), 0, -Math.sin(facing)];
  const into = [Math.sin(facing), 0, Math.cos(facing)];
  const section = [[0, 0], [0, WALL], ...CURVE.slice(1).map(({ d, y }) => [d / (2 * SPAN), y]),
    ...CURVE.slice(0, -1).reverse().map(({ d, y }) => [1 - d / (2 * SPAN), y]), [1, 0]];
  for (let i = 1; i < section.length; i += 1) {
    const [[a, y], [b, z]] = [section[i - 1], section[i]];
    const [u, v] = [Math.min(HOLD_ROOF, y + 0.10 * y / ROOF), Math.min(HOLD_ROOF, z + 0.10 * z / ROOF)];
    const normal = [0, a === b ? 0 : -1, a === b ? 1 - 2 * a : 0];
    const corners = [point(0, a, y), point(0, b, z), point(1, b, v), point(1, a, u)];
    quad(bins.passage, corners, normal);
    quad(bins.passage, corners, normal.map((n) => -n));
  }
  quad(bins.deck, [point(0, 0, 0), point(0, 1, 0), point(1, 1, 0), point(1, 0, 0)], [0, 1, 0]);
  const origin = door.map((p, d) => p + into[d] * 0.024);
  const [half, high] = [span[0] / 2, span[1]];
  paddedArch(bins, origin, across, into, { half, high, deep: 0.14, count: 19, thick: 0.15, ...FINE });
  fillArch(bins.padded, origin, across, into, half, high - half, HOLD_ROOF, (x) => x);
  for (const side of [0, 1]) {
    const [start, end] = side ? outer : inner;
    const d = Math.hypot(end[0] - start[0], end[2] - start[2]);
    if (d < 0.6) continue;
    const line = unit([end[0] - start[0], 0, end[2] - start[2]]);
    const acrossPassage = point(0, side ? 0 : 1, 0).map((v, i) => v - start[i]);
    const sign = Math.sign(line[2] * acrossPassage[0] - line[0] * acrossPassage[2]);
    const inWall = [line[2] * sign, 0, -line[0] * sign];
    const local = (y, depth) => [lerp(start[0], end[0], 0.56) + inWall[0] * depth, y, lerp(start[2], end[2], 0.56) + inWall[2] * depth];
    const axes = [line, [0, 1, 0], inWall];
    for (const y of [0.36, 0.76, 1.16]) {
      liner(bins.upholstery, local(y, -0.020), axes, [d * 0.28, 0.171, 0.035], { corner: 0.069, ...PAD });
    }
    const hoseAt = (f, y) => start.map((p, i) => i === 1 ? y : lerp(p, end[i], f) + inWall[i] * 0.05);
    sweep(bins.hose, [hoseAt(0.16, 0.12), hoseAt(0.12, 0.31), hoseAt(0.12, 1.49),
      hoseAt(0.16, 1.65), hoseAt(0.29, 1.70)], 0.022, { sides: 8, pitch: 0.14, round: 0.06 });
    lensBank(bins, local(1.95, 0.03), line, [0, 1, 0], inWall, bins.whiteLamp, Math.min(0.84, d * 0.78));
    lensBank(bins, local(2.12, 0.05), line, [0, 1, 0], inWall, bins.whiteLamp, Math.min(0.78, d * 0.78));
  }
}
const HOLD_ROOF = 2.51;

function corridor(bins) {
  // The deck in bays, leaving out the ramp's stretch and the smuggling holds' stretch.
  for (const [a, b] of apart(B0, B0 + TAU, [PIT, HATCHES, HOLD_CUT])) deckStrip(bins.deck, a, b);
  // Either side of the ramp, the deck runs from the stretch's end to the ramp's side, row by row
  // across the corridor, so the plates stay true to the bays round them.
  const rows = 6;
  for (const [s, from] of [[EDGE, PIT[0]], [-EDGE, PIT[1]]]) {
    for (let j = 0; j < rows; j += 1) {
      const [ra, rb] = [lerp(RING.r0, RING.r1, j / rows), lerp(RING.r0, RING.r1, (j + 1) / rows)];
      const [ea, eb] = [roundRing(bearingOf(edgeAt(s, ra))), roundRing(bearingOf(edgeAt(s, rb)))];
      for (let i = 0; i < 3; i += 1) {
        const [t0, t1] = [i / 3, (i + 1) / 3];
        const [a0, a1, b0, b1] = [lerp(from, ea, t0), lerp(from, ea, t1), lerp(from, eb, t0), lerp(from, eb, t1)];
        const v = (r) => (r - RING.r0) / (RING.r1 - RING.r0);
        quad(bins.deck, [at(a0, ra, 0), at(a1, ra, 0), at(b1, rb, 0), at(b0, rb, 0)], [0, 1, 0], [[U(a0), v(ra)], [U(a1), v(ra)], [U(b1), v(rb)], [U(b0), v(rb)]]);
      }
    }
  }
  for (const join of HOLD_JOINS) holdPassage(bins, join);
  for (const wall of [WALLS.inner, WALLS.outer]) {
    const cuts = cutsOf(wall);
    const reachOver = wall.k > 0 ? GUTTER.inner : GUTTER.outer;
    // The gutter along the wall's foot, sloping up from the deck to the wall.
    for (const [a, b] of apart(B0, B0 + TAU, cuts)) strip(bins.gutter, wall, a, b, P(reachOver, 0, [0.7, 0.71], 0), P(0, GUTTER.high, [0.7, 0.71], 1), metres(wall));
    // The wall, bay by bay: padded, or open to the machinery behind.
    for (let k = 0; k < BAYS; k += 1) {
      const [s0, s1] = [B0 + k * BAY, B0 + (k + 1) * BAY];
      if (open(wall, k)) {
        niche(bins, wall, s0, s1);
        continue;
      }
      for (const [a, b] of apart(s0, s1, cuts)) {
        strip(bins.padded, wall, a, b, P(0, GUTTER.high), P(0, WALL), metres(wall));
        const width = (b - a) * wall.r;
        if (width < 0.18) continue;
        const mid = (a + b) / 2;
        const lo = GUTTER.high;
      const offset = (hash(k * 4 + wall.k) - 0.5) * 0.19;
      const heights = k % 5 === 2 ? [lo, 0.75 + offset, 1.37 - offset, WALL] : [lo, 0.66 + offset, 1.32 - offset, WALL];
        for (let row = 0; row < heights.length - 1; row += 1) {
          const [bottom, top] = heights.slice(row, row + 2);
          const y = (bottom + top) / 2;
          const d = 0.022 + hash(k * 7 + row) * 0.012;
          const lean = (hash(k + 3 * row) - 0.5) * 0.115;
          const t = onward(mid);
          const up = unit([t[0] * lean, 1, t[2] * lean]);
          const along = unit([t[0], -lean, t[2]]);
          liner(bins.upholstery, onWall(wall, mid, d, y), [along, up, inward(wall, mid)],
            [width / 2 - 0.027 - Math.abs(lean) * 0.23, (top - bottom) / 2 - 0.023, 0.051], {
              place: (u, v, w) => onWall(wall, mid + (u + v * lean) / wall.r, d + w, y + v - u * lean),
              corner: 0.039,
              ...PAD,
            });
        }
      }
    }
    for (const [a, b] of RUNS) {
      for (let i = 0; i < STEPS; i += 1) strip(bins.padded, wall, a, b, CURVE[i], CURVE[i + 1], metres(wall));
      const path = bearings(a, b).map((b) => onWall(wall, b, HOSE.d, HOSE.y));
      sweep(bins.hose, path, HOSE.r, { sides: 14, pitch: 1.24 });
      // Over the outer wall, a bare pipe runs beside the hose where the ceiling meets the wall.
      if (wall.k === -1) {
        for (const [d, dy, r] of [[HOSE.d - 0.15, -0.03, 0.026]]) {
          sweep(bins.trim, bearings(a, b).map((b) => onWall(wall, b, d, HOSE.y + dy)), r);
        }
      }
    }
    for (let k = 0; k < BAYS; k += 1) {
      const mid = B0 + (k + 0.5) * BAY;
      if (!inRing(mid - BAY / 2) || !inRing(mid + BAY / 2)) continue;
      for (const [i, j] of [[0, STEPS / 2], [STEPS / 2, STEPS]]) {
        const p = CURVE[i], q = CURVE[j];
        const n = flat([p.n[0] + q.n[0], p.n[1] + q.n[1]]);
        const out = inward(wall, mid);
        const normal = [out[0] * n[0], n[1], out[2] * n[0]];
        const up = unit([out[0] * (q.d - p.d), q.y - p.y, out[2] * (q.d - p.d)]);
        const c = onWall(wall, mid, (p.d + q.d) / 2, (p.y + q.y) / 2);
        const rise = Math.hypot(q.d - p.d, q.y - p.y);
        const radius = wall.r + wall.k * (p.d + q.d) / 2;
        liner(bins.upholstery, c, [onward(mid), up, normal], [(radius * BAY) / 2 - 0.05, rise / 2 - 0.022, 0.044], {
          place: (u, v, w) => {
            const t = trimmed(0.5 + v / rise, 0, 1);
            const d = lerp(p.d, q.d, t);
            return onWall(wall, mid + u / radius, d + w * n[0], archY(d) + w * n[1]);
          },
          curve: 2,
          spanUp: 4,
        });
      }
    }
  }
  // Bands of colour round the outer hose, every third bay (18).
  for (let k = 0; k < BAYS; k += 4) {
    const b = B0 + (k + 0.3) * BAY;
    if (!inRing(b)) continue;
    [bins.red, bins.amber, bins.green].forEach((into, i) => {
      const x = b + (i * 0.07) / RING.r1;
      rod(into, onWall(WALLS.outer, x, HOSE.d, HOSE.y), onWall(WALLS.outer, x + 0.04 / RING.r1, HOSE.d, HOSE.y), HOSE.r * 1.32, 14);
    });
  }
  // The wall over the ramp's passage comes down only to the top of its hoop.
  strip(bins.padded, WALLS.outer, GATE[0], GATE[1], P(0, PASS + HOOP.thick), P(0, WALL), metres(WALLS.outer), 0.02);
  // The ceiling has dark spine rails and clusters of five small white oval fixtures (20).
  for (const [a, b] of RUNS) {
    strip(bins.trim, WALLS.inner, a, b, P(SPAN - 0.055, ROOF - 0.026, [0, -1], 0), P(SPAN + 0.055, ROOF - 0.026, [0, -1], 1), metres(WALLS.inner));
  }
  for (let k = 0; k < BAYS; k += 1) {
    const b = B0 + (k + 0.5) * BAY;
    // None where a wall bay's green lamps hang in the same place.
    if (!inRing(b) || (!LAMPS.includes(b) && (k % 3 !== 2 || open(WALLS.inner, k)))) continue;
    const wall = WALLS.inner;
    const out = inward(wall, b);
    const normal = [out[0] * 0.5, -0.866, out[2] * 0.5];
    const up = [out[0] * 0.866, 0.5, out[2] * 0.866];
    const lens = b === LAMPS[FLICKERING] ? bins.flickerLens : bins.whiteLamp;
    const centre = onWall(wall, b, 0.23, archY(0.23) - 0.091);
    if (LAMPS.includes(b)) {
      lensBank(bins, centre, onward(b), up, normal, lens, 0.95);
    } else {
      const along = onward(b);
      const wide = k % 2 ? 0.31 : 0.16;
      const axes = [along, up, normal];
      block(bins.rib, centre, axes, [wide / 2 + 0.028, 0.067, 0.022], ['-w']);
      const at = (d) => centre.map((p, i) => p + normal[i] * d);
      liner(lens, at(0.018), axes, [wide / 2, 0.042, 0.014], { corner: 0.014, ...PAD });
    }
  }
  // The ribs, one at the start of every bay but where an opening's hoop or the ramp's passage is.
  const clear = (b) => inRing(b - 0.02) && inRing(b + 0.02) && OPENINGS.every((o) => Math.abs(b - o.b) > reach(o) + 0.02) && (b < GATE[0] - 0.08 || b > GATE[1] + 0.08);
  for (let k = 0; k < BAYS; k += 1) {
    const b = B0 + k * BAY;
    const legs = Object.fromEntries([WALLS.inner, WALLS.outer].map((wall) => [wall.id, !open(wall, k) && !open(wall, (k + BAYS - 1) % BAYS)]));
    if (clear(b)) ribAt(bins, b, legs, k % 3 === 0 || k < 7);
  }
  // Tell-tales low on the inner wall, every third one blinking; running lights low on the outer.
  for (let k = 0; k < BAYS; k += 1) {
    const b = B0 + (k + 0.5) * BAY;
    if (!inRing(b)) continue;
    if (!open(WALLS.inner, k) && OPENINGS.every((o) => o.wall !== 'inner' || Math.abs(b - o.b) > reach(o) + 0.04)) {
      stud(k % 3 ? bins.glow : bins.telltale, WALLS.inner, b - BAY * 0.3, 0, 0.3, 0.16, 0.04, 0.022);
    }
    if (b > GATE[0] - BAY && b < GATE[1] + BAY) continue;
    if (open(WALLS.outer, k) || OPENINGS.some((o) => o.wall === 'outer' && Math.abs(b - o.b) < reach(o) + 0.04)) continue;
    stud(k % 4 ? bins.running : bins.flicker, WALLS.outer, b, 0, 0.3, 0.22, 0.05, 0.022);
  }
  for (const o of OPENINGS) opening(bins, o);
  // The low red readout among the starboard service panels (20).
  for (const b of [-0.66, 1.37, 4.46]) {
    onRing(bins.kit, b, RING.r0 + 0.11, 0.78, 0.30, 0.055, 0.17);
    onRing(bins.display, b, RING.r0 + 0.14, 0.78, 0.25, 0.005, 0.13, ['-w', '+u', '-u', '+v', '-v']);
  }
}

///////////////
// The ramp
///////////////

function ramp(bins) {
  // The tread, from just past the doorway to where it meets the inner wall, a grid on the floor.
  const cols = 6;
  const rows = 30;
  const from = DOOR + 0.18;
  const head = (a) => hAt(a, RING.r0);
  for (let i = 0; i < cols; i += 1) {
    const [a0, a1] = [lerp(-EDGE, EDGE, i / cols), lerp(-EDGE, EDGE, (i + 1) / cols)];
    for (let j = 0; j < rows; j += 1) {
      const [t0, t1] = [j / rows, (j + 1) / rows];
      const h = (a, t) => lerp(from, head(a), t);
      const corners = [onTread(h(a0, t0), a0), onTread(h(a1, t0), a1), onTread(h(a1, t1), a1), onTread(h(a0, t1), a0)];
      const v = (a, t) => (from - h(a, t)) * 1.1;
      quad(bins.tread, corners, [0, 1, 0], [[i / cols, v(a0, t0)], [(i + 1) / cols, v(a1, t0)], [(i + 1) / cols, v(a1, t1)], [i / cols, v(a0, t1)]]);
    }
  }
  // Raised bars across it, on the hull's spacing.
  for (let i = -1; i < 6; i += 1) {
    const h = 0.325 + 0.434 * i;
    for (let k = 0; k < 4; k += 1) {
      const [a0, a1] = [lerp(-0.6, 0.6, k / 4), lerp(-0.6, 0.6, (k + 1) / 4)];
      if (h <= head(a0) + 0.05 || h <= head(a1) + 0.05 || h >= DOOR) continue;
      const lift = 0.02;
      quad(bins.trim, [onTread(h, a0, lift), onTread(h, a1, lift), onTread(h - 0.05, a1, lift), onTread(h - 0.05, a0, lift)], [0, 1, 0]);
      quad(bins.trim, [onTread(h, a0, 0), onTread(h, a1, 0), onTread(h, a1, lift), onTread(h, a0, lift)], [OUT[0], 0, OUT[1]]);
    }
  }
  // The sides of the way up through the deck, from the deck's edge down to the tread, and on out as
  // the passage's walls up to its roof: padded, as the corridor is; a steel lip along the deck's
  // edge where it stops, its ends striped.
  const steps = 16;
  // A moulded panel standing off a side wall, from h0 to h1 along it and from share t0 to t1 of its
  // height, its foot at `low(h)` and its head at `high`.
  // `sunk` metres back, so a panel may lie flush with the side the feet come up against.
  const panel = (s, [h0, h1], [t0, t1], low, high, sunk = 0) => {
    const mid = (h0 + h1) / 2;
    const tall = (high - low(mid)) * (t1 - t0);
    if (tall < 0.16) return;
    const seam = 0.011;
    liner(bins.passage, null, null, [((h1 - h0) * GROW) / 2 - seam, tall / 2 - seam, 0.026], {
      place: (u, v, w) => {
        const h = mid + u / GROW;
        const [x, z] = rampSpot(h, s * EDGE - (s * (w - sunk)) / GROW);
        return [x, lerp(low(h), high, (t0 + t1) / 2 + (v / tall) * (t1 - t0)), z];
      },
      corner: 0.026,
      ...PAD,
    });
  };
  for (const s of [-1, 1]) {
    const a = s * EDGE;
    const foot = hAt(a, RING.r1);
    const inside = [-s * ACROSS[0], 0, -s * ACROSS[1]];
    const pads = (h) => h * GROW;
    const list = Array.from({ length: steps + 1 }, (_, i) => lerp(head(a), foot, i / steps));
    for (let i = 0; i < steps; i += 1) {
      const [h0, h1] = [list[i], list[i + 1]];
      const [p0, p1] = [onTread(h0, a), onTread(h1, a)];
      // It leans back from the tread's edge, behind the panels, which lie flush with the way up.
      const [q0, q1] = [h0, h1].map((h) => rampSpot(h, a + (s * 0.03) / GROW));
      quad(bins.passage, [p0, p1, [q1[0], 0, q1[1]], [q0[0], 0, q0[1]]], inside, [[pads(h0), p0[1]], [pads(h1), p1[1]], [pads(h1), 0], [pads(h0), 0]]);
      const e = (h, up) => {
        const [x, z] = rampSpot(h, a + s * 0.09);
        return [x, up, z];
      };
      quad(i < 2 || i > 13 ? bins.hazard : bins.trim, [[p0[0], 0.004, p0[2]], [p1[0], 0.004, p1[2]], e(h1, 0.004), e(h0, 0.004)], [0, 1, 0], [[0, 0], [(h1 - h0) * 6, 0], [(h1 - h0) * 6, 1], [0, 1]]);
    }
    for (let i = 0; i < steps; i += 4) panel(s, [list[i], list[i + 4]], [0, 1], (h) => onTread(h, a)[1], -0.012, 0.026);
    const out = Array.from({ length: 7 }, (_, i) => lerp(foot - 0.02, DOOR + 0.02, i / 6));
    const wallFoot = (h) => {
      const [x, , z] = overRamp(h, a, 0);
      return Math.min(0, toRoom([x, bellyAt(x, z) - 0.045, z])[1]);
    };
    for (let i = 0; i < 6; i += 2) for (let k = 0; k < 3; k += 1) panel(s, [out[i], out[i + 2]], [k / 3, (k + 1) / 3], wallFoot, PASS);
    for (let i = 0; i < 6; i += 1) {
      const [h0, h1] = [out[i], out[i + 1]];
      const wallBottom = (h) => {
        const foot = onTread(h, a, -0.05);
        foot[1] = wallFoot(h);
        return foot;
      };
      const [p0, p1] = [wallBottom(h0), wallBottom(h1)];
      quad(bins.passage, [p0, p1, [p1[0], PASS, p1[2]], [p0[0], PASS, p0[2]]], inside, [[pads(h0), p0[1]], [pads(h1), p1[1]], [pads(h1), PASS], [pads(h0), PASS]]);
      // Its back, lined, for what is seen of it from beside the ramp outside, up through the hole.
      quad(bins.lining, [p0, p1, [p1[0], PASS, p1[2]], [p0[0], PASS, p0[2]]], inside.map((v) => -v), [[h0, 0], [h1, 0], [h1, 1], [h0, 1]]);
    }
    // A drain channel set into the tread along the foot of each wall.
    const sideOf = (h, off, up) => {
      const [x, z] = rampSpot(h, a - s * off);
      return [x, rampFloor(x, z) + up, z];
    };
    for (let i = 0; i < 6; i += 1) {
      const [h0, h1] = [out[i], out[i + 1]];
      quad(bins.gutter, [sideOf(h0, 0.11, 0.005), sideOf(h1, 0.11, 0.005), sideOf(h1, 0, 0.018), sideOf(h0, 0, 0.018)], [0, 1, 0], [[h0 * GROW, 0], [h1 * GROW, 0], [h1 * GROW, 1], [h0 * GROW, 1]]);
    }
  }
  // The passage's roof from the outer wall to the doorway, level with the ceiling of the hole in the
  // belly outside, in strips across it so its inner end follows the wall; three lamp boxes down its
  // middle; and over the doorway a fascia, closing off what is seen up through it.
  const strips = 4;
  for (let i = 0; i < strips; i += 1) {
    const [a0, a1] = [lerp(-EDGE, EDGE, i / strips), lerp(-EDGE, EDGE, (i + 1) / strips)];
    const list = (a) => Array.from({ length: 7 }, (_, k) => lerp(hAt(a, RING.r1), DOOR + 0.02, k / 6));
    const [l0, l1] = [list(a0), list(a1)];
    for (let k = 0; k < 6; k += 1) {
      quad(bins.lining, [overTread(l0[k], a0, PASS), overTread(l1[k], a1, PASS), overTread(l1[k + 1], a1, PASS), overTread(l0[k + 1], a0, PASS)], [0, -1, 0], [[l0[k], i / strips], [l1[k], (i + 1) / strips], [l1[k + 1], (i + 1) / strips], [l0[k + 1], i / strips]]);
    }
  }
  // Moulded panels under it, two across and three along, their inner ends following the wall, behind
  // the hoop at its head.
  for (let i = 0; i < 2; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      const wide = EDGE * GROW;
      const long = ((DOOR - 0.17 - hAt(0, RING.r1)) * GROW) / 3;
      liner(bins.lining, null, null, [wide / 2 - 0.012, long / 2 - 0.012, 0.024], {
        place: (u, v, w) => {
          const across = (i - 0.5) * EDGE + u / GROW;
          return overTread(lerp(hAt(across, RING.r1) + 0.19, DOOR + 0.02, (k + 0.5 + v / long) / 3), across, PASS - w);
        },
        corner: 0.024,
        ...PAD,
      });
    }
  }
  const axes = [[OUT[0], 0, OUT[1]], [0, 1, 0], [ACROSS[0], 0, ACROSS[1]]];
  const wallAt = Math.max(RAMP_WALL.fore, RAMP_WALL.aft);
  // The crown's service lines turn down into the jamb before the exposed sill.
  for (const side of [-1, 1]) {
    const edge = side * (EDGE - 0.042);
    const z = DOOR - 0.27;
    const conduit = [overTread(wallAt + 0.075, edge, PASS - 0.064),
      overTread(z - 0.18, edge, PASS - 0.064), overTread(z, edge, PASS - 0.19),
      overTread(z, edge, PASS - 0.49)];
    sweep(bins.hose, conduit, 0.027, { round: 0.1, steps: 4 });
    for (const h of [wallAt + 0.17, (wallAt + z) / 2, z - 0.22]) {
      block(bins.trim, overTread(h, edge, PASS - 0.064), axes, [0.023, 0.041, 0.038]);
    }
    block(bins.trim, overTread(z, edge, PASS - 0.49), axes, [0.068, 0.102, 0.047]);
    block(bins.telltale, overTread(z, side * (EDGE - 0.086), PASS - 0.44), axes, [0.027, 0.015, 0.018]);
  }
  for (let i = 0; i < 3; i += 1) {
    const h = lerp(wallAt + 0.2, DOOR - 0.25, i / 2);
    lensBank(bins, overTread(h, 0, PASS - 0.032), axes[2], axes[0], [0, -1, 0], bins.whiteLamp, 0.76);
  }
  const face = DOOR - 0.03;
  const wider = EDGE + 0.05;
  quad(bins.lining, [overTread(face, -wider, PASS), overTread(face, wider, PASS), overTread(face, wider, PASS + 0.5), overTread(face, -wider, PASS + 0.5)], [OUT[0], 0, OUT[1]]);
  // The passage's head: a hoop of cushions where it comes in under the corridor's outer wall, its
  // sides down the pit to the tread and its round top standing over the deck, the wall filled in
  // behind it, and five green lamps on the wall over it (17).
  const hc = hAt(0, RING.r1) + 0.15;
  const [cx, cz] = rampSpot(hc, 0);
  const cy = rampFloor(cx, cz);
  const centre = [cx, cy, cz];
  const along = [ACROSS[0], 0, ACROSS[1]];
  const back = [-OUT[0], 0, -OUT[1]];
  const half = EDGE * GROW - 0.02;
  const spring = PASS - cy - half;
  const contour = [[-1, 0, 0], ...Array.from({ length: FINE.around + 1 }, (_, i) => {
    const angle = Math.PI * (1 - i / FINE.around);
    return [Math.cos(angle), Math.sin(angle), spring];
  }), [1, 0, 0]];
  const carrier = ([x, y, rise], r, inset) => centre.map((p, d) => p + x * r * along[d] + (y * r + rise) * axes[1][d] + inset * back[d]);
  for (let i = 1; i < contour.length; i += 1) {
    const [a, b] = contour.slice(i - 1, i + 1);
    quad(bins.trim, [carrier(a, half, -0.062), carrier(b, half, -0.062), carrier(b, half + HOOP.thick, -0.062), carrier(a, half + HOOP.thick, -0.062)], back);
    const [na, nb] = [a, b].map((p) => along.map((v, d) => -p[0] * v - p[1] * axes[1][d]));
    const inward = na.map((v, d) => v + nb[d]);
    quad(bins.trim, [carrier(a, half, -0.14), carrier(b, half, -0.14), carrier(b, half, -0.062), carrier(a, half, -0.062)], inward, undefined, [na, nb, nb, na]);
  }
  paddedArch(bins, centre, along, back, { half, high: PASS - cy, deep: HOOP.deep, count: 19, thick: HOOP.thick, ...FINE });
  // On the arch's frame either side: a ram standing up it, its barrel low and bright rod above,
  // pinned in clevises at each end, and a hose climbing beside it and over the top in clamps.
  const onFrame = (x, y, inset) => centre.map((p, d) => p + x * along[d] + y * axes[1][d] + inset * back[d]);
  const ramAt = half - 0.06;
  for (const s of [-1, 1]) {
    const x = s * ramAt;
    // Inside the opening, just in from the frame, where the passage's lamps reach them.
    const foot = 0.62;
    const top = PASS - cy - 0.3;
    const knee = foot + (top - foot) * 0.48;
    rod(bins.kit, onFrame(x, foot, RAM_OFF), onFrame(x, knee, RAM_OFF), 0.045, 18);
    rod(bins.gutter, onFrame(x, knee, RAM_OFF), onFrame(x, top, RAM_OFF), 0.018, 12);
    for (const y of [foot - 0.04, top + 0.03]) block(bins.trim, onFrame(x, y, RAM_OFF), axes, [0.032, 0.04, 0.05]);
  }
  const hoseR = half - 0.02;
  const hoseUp = [[-hoseR, 0.62], [-hoseR, spring], ...Array.from({ length: 15 }, (_, i) => {
    const angle = Math.PI * (1 - (i + 0.5) / 15);
    return [hoseR * Math.cos(angle), spring + hoseR * Math.sin(angle)];
  }), [hoseR, spring], [hoseR, 0.62]].map(([x, y]) => onFrame(x, y, RAM_OFF + 0.02));
  sweep(bins.cable, hoseUp, 0.024);
  for (const i of [1, 17]) block(bins.trim, hoseUp[i], axes, [0.03, 0.03, 0.04]);
  fillArch(bins.passage, centre, along, back, half, spring, PASS - cy + 0.02, (x) => x);
  const bearing = bearingOf([cx, cz]);
  const inwardAtHead = inward(WALLS.outer, bearing);
  const bezel = onWall(WALLS.outer, bearing, 0.24, PASS + HOOP.thick + 0.13);
  const header = bezel.map((p, d) => p - (d === 1 ? 0.12 : 0));
  block(bins.rib, header, [onward(bearing), [0, 1, 0], inwardAtHead], [0.64, 0.053, 0.049]);
  block(bins.rib, bezel, [onward(bearing), [0, 1, 0], inwardAtHead], [0.49, 0.084, 0.042]);
  lensBank(bins, bezel.map((p, d) => p + 0.044 * inwardAtHead[d]), onward(bearing), [0, 1, 0], inwardAtHead, bins.doorLamp, 1.07);
  const h0 = Math.min(RAMP_HEAD.fore, RAMP_HEAD.aft);
  quad(bins.trim, [onTread(h0, -EDGE, 0.008), onTread(h0 + 0.14, -EDGE, 0.008), onTread(h0 + 0.14, EDGE, 0.008), onTread(h0, EDGE, 0.008)], [0, 1, 0]);
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const zone = zones.ring;
  const shared = surfaces();
  const covers = padding();
  // The corridor's metal is worn as the hold's is (wear.js), and mirrors the same dim room.
  const room = { room: 'room', ahead: 0, tint: '#FFF0E0', dirt: '#3A2C20' };
  const metal = (m, o) => wear(m, { ...room, scale: 2, grime: 0.85, chips: 0.035, relief: 0.45, bare: '#9C978F', contrast: 1.4, fill: 1, ...o });
  const materials = {
    deck: ringDeckMaterial(),
    padded: metal(std('#3A3631', { rough: 0.8, flat: false, vertexColors: true }), { ...GRAIN.cloth, chips: 0, low: 0.3 }),
    upholstery: covers.pad,
    passage: metal(raised(painted(lining, [192, 192], { rough: 0.7, metal: 0.3 }), 2), { ...GRAIN.paint, scale: 1.6, chips: 0.02, grime: 0.6, dirt: '#6A5848' }),
    cushion: covers.hoop,
    gutter: metal(raised(painted(gutter, [256, 48], { rough: 0.45, metal: 0.6 }), 2), { ...GRAIN.steel, scale: 1.4, grime: 0.7, chips: 0.05, mirror: 0.6 }),
    cables: metal(raised(painted(cables, [256, 256], { rough: 0.9, metal: 0.1 }), 2), { ...GRAIN.rubber, chips: 0, grime: 0.3, fill: 1.8 }),
    reveal: metal(std('#24211E', { rough: 0.7, metal: 0.35, flat: false }), GRAIN.steel),
    rib: covers.ring,
    hose: metal(std('#4E4A45', { rough: 0.55, metal: 0.2, flat: false }), { ...GRAIN.rubber, chips: 0, relief: 0.3, mirror: 0.3, fill: 1.6 }),
    cable: metal(std('#2A2724', { rough: 0.5, metal: 0.1, flat: false }), { ...GRAIN.rubber, chips: 0, relief: 0.2, fill: 1.6 }),
    red: metal(std('#8E2A20', { rough: 0.6, flat: false }), { ...GRAIN.plastic, chips: 0, grime: 0.3, relief: 0.2, fill: 1.6 }),
    amber: metal(std('#C9A23A', { rough: 0.6, flat: false }), { ...GRAIN.plastic, chips: 0, grime: 0.3, relief: 0.2, fill: 1.6 }),
    green: metal(std('#3E7A46', { rough: 0.6, flat: false }), { ...GRAIN.plastic, chips: 0, grime: 0.3, relief: 0.2, fill: 1.6 }),
    tread: metal(raised(painted(tread, [256, 256], { rough: 0.45, metal: 0.55 }), 2.2), { ...GRAIN.steel, scale: 1.6, grime: 0.9, chips: 0.04, relief: 0.4, mirror: 0.35, bare: '#A8A39A' }),
    lining: metal(raised(painted(lining, [256, 256], { rough: 0.6, metal: 0.4 }), 2), { ...GRAIN.paint, scale: 1.8, grime: 0.6, chips: 0.025, relief: 0.5, mirror: 0.3, dirt: '#6A5848' }),
    hazard: metal(shared.hazard.clone(), { ...GRAIN.steel, grime: 0.9, chips: 0.04 }),
    trim: metal(shared.iron.clone(), { ...GRAIN.steel, mirror: 0.4, chips: 0.05 }),
    kit: metal(shared.frame.clone(), { ...GRAIN.steel, chips: 0.06, mirror: 0.4 }),
    lampPanel: shared.lampPanel,
    doorLamp: shared.doorLamp,
    whiteLamp: basic('#F1F4FF'),
    display: new THREE.MeshBasicMaterial({ map: canvasTex(96, 48, (pen, w, h) => {
      pen.fillStyle = '#25191A';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#EF372C';
      for (const [i, segments] of [[0, [0, 1, 3, 5, 6]], [1, [0, 1, 2, 4, 5, 6]]]) {
        const x = w * 0.25 + i * w * 0.27;
        const bars = [[0.01, 0.19, 0.15, 0.07], [0, 0.25, 0.04, 0.23], [0.13, 0.25, 0.04, 0.23],
          [0.01, 0.47, 0.15, 0.07], [0, 0.54, 0.04, 0.23], [0.13, 0.54, 0.04, 0.23], [0.01, 0.77, 0.15, 0.07]];
        for (const n of segments) {
          const [dx, y, wide, high] = bars[n];
          pen.fillRect(x + dx * w, y * h, wide * w, high * h);
        }
      }
    }) }),
    flickerLens: lampLens(),
    glow: basic('#FFCF91'),
    status: shared.statusOff,
    running: basic('#FFF1D6'),
    flicker: basic('#FFF1D6'),
    telltale: basic('#FFB23A'),
  };
  // The corridor's bins and the ramp's, kept apart so each area's triangles can be told.
  const ring = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const way = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  corridor(ring);
  ramp(way);
  const own = {};
  for (const [prefix, bins] of [['falcon-ring', ring], ['falcon-ramp', way]]) {
    for (const [name, into] of Object.entries(bins)) {
      const made = mesh(zone, into, materials[name], `${prefix}-${name}`);
      if (!made) continue;
      if (prefix === 'falcon-ring' && name === 'status') own.indicators = made;
      if (name === 'padded') soilAtFloor(made.geometry);
    }
  }

  // The ramp control at its head: a box on the inner wall just aft of the way up, with a keypad
  // face, a lit pad and a hazard stripe.
  const control = new THREE.Group();
  control.name = 'falcon-ramp-control';
  control.position.set(...at(CONTROL_AT, RING.r0 + 0.06, 1.2));
  control.rotation.y = CONTROL_AT;
  const square = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const casing = bin();
  block(casing, [0, 0, 0], square, [0.11, 0.17, 0.05]);
  mesh(control, casing, materials.kit, 'falcon-ramp-control-case');
  // Its six push-buttons stand off the face, each over the one drawn there.
  const keys = bin();
  for (const x of [-0.0306, 0.0306]) for (const y of [0.05, 0.0068, -0.0364]) liner(keys, [x, y, 0.0512], square, [0.0198, 0.0132, 0.008], { corner: 0.004, curve: 2 });
  mesh(control, keys, metal(std('#E8E4D8', { rough: 0.5, flat: false }), { ...GRAIN.plastic, chips: 0, grime: 0.5, relief: 0.15 }), 'falcon-ramp-control-keys');
  const plate = metal(painted(keypad, [96, 128], { rough: 0.6, metal: 0.1 }), { ...GRAIN.plastic, chips: 0, grime: 0.5, relief: 0.15 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.24), plate);
  face.position.set(0, 0.02, 0.051);
  control.add(face);
  const pad = new THREE.Mesh(roundedBox(0.1, 0.035, 0.012, 0.005, 2), basic('#FFB23A'));
  pad.position.set(0, -0.12, 0.055);
  control.add(pad);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.012), materials.hazard);
  stripe.position.set(0, -0.155, 0.052);
  control.add(stripe);
  zone.add(control);

  // The ramp's inner face, which closes the passage at the doorway while the ramp is up: a plate
  // of tread with its bars, hung from the top of the doorway, swinging out and up as it opens.
  const [hx, hz] = rampSpot(DOOR + 0.17, 0);
  const sill = rampFloor(hx, hz);
  const tall = PASS - sill;
  const wide = 2 * EDGE * GROW;
  const shut = new THREE.Group();
  shut.position.set(hx, PASS, hz);
  shut.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(ACROSS[0], 0, ACROSS[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-OUT[0], 0, -OUT[1])));
  const hinge = new THREE.Group();
  shut.add(hinge);
  const leaf = bin();
  quad(leaf, [[-wide / 2, -tall, 0], [wide / 2, -tall, 0], [wide / 2, 0, 0], [-wide / 2, 0, 0]], [0, 0, 1], [[0, 0], [1, 0], [1, tall * 1.1], [0, tall * 1.1]]);
  mesh(hinge, leaf, materials.tread, 'falcon-ramp-face');
  const bars = bin();
  for (let y = 0.35; y < tall - 0.10; y += 0.434 * GROW) block(bars, [0, -y, 0.02], square, [wide / 2 - 0.08, 0.026, 0.014], ['-w']);
  for (const x of [-1, 1]) block(bars, [x * (wide / 2 - 0.03), -tall / 2, 0.03], square, [0.03, tall / 2, 0.03], ['-w']);
  mesh(hinge, bars, materials.trim, 'falcon-ramp-bars');
  zone.add(shut);
  Object.assign(own, { shut, hinge, pad, running: materials.running, flicker: materials.flicker, telltale: materials.telltale, tick: -1, alarm: null });

  // Light: one in the passage, spilling down the ramp to the doorway; five round the ring under the
  // ceiling's lamp panels, the first over the ramp's head; and a soft fill everywhere.
  const passage = new THREE.PointLight('#F6E2C2', 5.6, 6.5, 1.9);
  passage.position.set(...overTread(DOOR - 0.75, 0, PASS - 0.25));
  zone.add(passage);
  own.passage = passage;
  // A low fill, so what the ring's lamps do not reach is dim, not black.
  zone.add(new THREE.HemisphereLight('#BEB6AA', '#3A342C', 0.72));
  // The ramp passage's walls, a step brighter and warmer than the lining they are painted from.
  materials.passage.color.setRGB(1.08, 1.02, 0.9);
  LAMPS.forEach((b, i) => {
    const rampHead = i === 0;
    // The lamp over the smuggling stretch is dimmer and cooler: the deck there reads grey, as the
    // stretch's ceiling pipes and dark compartments do.
    const overHolds = i === FLICKERING;
    const lamp = new THREE.PointLight(rampHead ? '#F6E4C6' : overHolds ? '#E2E6EA' : '#F2EDE5', rampHead ? 3.8 : overHolds ? 2.2 : 3.8, rampHead ? 5.6 : 6.6, 1.55);
    lamp.position.set(...(rampHead
      ? onWall(WALLS.outer, bearingOf(rampSpot(hAt(0, RING.r1), 0)), 0.69, PASS + 0.16)
      : onWall(WALLS.inner, b, 0.46, archY(0.23) - 0.27)));
    zone.add(lamp);
    if (i === FLICKERING) own.lampFlicker = lampFlicker(lamp, materials.flickerLens, 17);
  });
  // The ring corridor's own shade (shade.js), then the ramp passage's, each baked about its own
  // parts (the ring zone runs all the way round the ship); the ramp's inner face swings.
  occlude(zone, { skip: [own.hinge, own.shut].filter(Boolean), only: (mesh) => mesh.name.startsWith('falcon-ring-') });
  occlude(zone);
  cheaperLamps(...Object.values(zones));
  return own;
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'ramp-control',
    part: 'falcon-ramp-control',
    kind: 'button',
    act: 'doors',
    label: 'Ramp control: raise or lower the ramp',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.pad) own.pad.position.z = 0.055 - 0.008 * Math.sin(Math.PI * p);
    },
  },
];

const RUNNING = new THREE.Color('#E7B478');
const DIM = new THREE.Color('#5A5446');
const RED = new THREE.Color('#FF3A24');
const DARK_RED = new THREE.Color('#4A100A');
const AMBER = new THREE.Color('#FFB23A');
const DARK_AMBER = new THREE.Color('#4A3410');

// The ramp's inner face swings shut as the ramp comes up and the passage's lamp dims with it; the
// blinking tell-tales and running lights step; and while a session waits on the owner the running
// lights go red, the blinking ones flashing, and the ramp control's pad with them.
export function idle(t, own, drive = {}) {
  if (!own?.shut) return;
  own.lampFlicker(t);
  blinkStatus(t, own.indicators, 0);
  const ajar = Math.min(1, Math.max(0, drive.ajar ?? 0));
  own.hinge.rotation.x = (Math.PI / 2) * ajar;
  own.shut.visible = ajar < 0.98;
  own.passage.intensity = 5.6 * (0.36 + 0.64 * ajar);
  const alarm = !!drive.cloister;
  const tick = Math.floor(t * (alarm ? 3 : 1.4));
  if (tick === own.tick && alarm === own.alarm) return;
  own.tick = tick;
  own.alarm = alarm;
  const on = tick % 31 !== 13;
  own.running.color.copy(alarm ? RED : RUNNING);
  own.flicker.color.copy(alarm ? (tick % 2 ? RED : DARK_RED) : on ? RUNNING : DIM);
  own.telltale.color.copy(hash(tick * 2.1 + 0.5) > 0.4 ? AMBER : DARK_AMBER);
  own.pad.material.color.copy(alarm ? (tick % 2 ? RED : DARK_RED) : AMBER);
}

///////////////
// Outside: the ramp on the hull, its rams, the steam, and the lining of the hole in the belly
///////////////

// What cockpit() hangs in the hole, kept by the hull's parts they move with.
const fitted = new WeakMap();

// The flanged truss stops behind the toe so the tread can meet the deck unobstructed (16).
export function buildBoardSides(board, m) {
  const rails = bin();
  const webs = bin();
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const start = 0.12;
  const end = RAMP_LONG - 0.55;
  const run = end - start;
  for (const side of [-1, 1]) {
    const hidden = side > 0 ? '-w' : '+w';
    const z = side * 0.662;
    block(rails, [start + run / 2, -0.261, z], axes, [run / 2, 0.036, 0.048], [hidden]);
    for (let i = 0; i < 6; i += 1) {
      const x = start + 0.08 + (run - 0.16) * i / 5;
      block(webs, [x, -0.193, z], axes, [0.084, 0.082, 0.035], [hidden, '+v', '-v']);
    }
  }
  mesh(board, rails, m.plate, 'falcon-ramp-side-flanges');
  mesh(board, webs, m.dark, 'falcon-ramp-side-webs');
}

function fitRams(set, ajar) {
  const tilt = STOW + (DOWN - STOW) * ajar;
  for (const ram of set) {
    const foot = new THREE.Vector3(...rampPoint(ram.u, ram.side * RAMP_RAMS.across, tilt, LIFT * ajar));
    foot.y -= 0.07;
    const way = foot.clone().sub(ram.top);
    const length = Math.max(0.05, way.length());
    way.normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    const body = Math.min(RAMP_RAMS.sleeve, length * 0.67);
    ram.rod.position.copy(ram.top).addScaledVector(way, length / 2);
    ram.rod.scale.set(1, length, 1);
    ram.body.position.copy(ram.top).addScaledVector(way, body / 2 - 0.05);
    ram.body.scale.set(1, body + 0.11, 1);
    ram.gland.position.copy(ram.top).addScaledVector(way, body);
    ram.clevis.position.copy(foot);
    for (const part of [ram.rod, ram.body, ram.gland, ram.clevis]) part.quaternion.copy(turn);
    for (const part of [ram.rod, ram.body, ram.gland, ram.clevis, ram.collar, ram.cap]) part.visible = ajar > 0.02;
  }
}

// The exhaust follows the moving toe and drifts out along the deck (16).
const PUFFS = Array.from({ length: 10 }, (_, i) => ({
  u: (0.87 + 0.12 * hash(i * 3.1 + 0.4)) * RAMP_LONG,
  side: i % 2 ? 1 : -1,
  phase: hash(i * 5.3 + 0.9),
  size: 0.65 + 0.42 * hash(i * 7.7),
}));
function vent(set, ajar) {
  const on = ajar > 0.2 && ajar < 1;
  const q = on ? (ajar - 0.2) / 0.8 : 0;
  const swell = Math.sin(Math.PI * q);
  const tilt = STOW + (DOWN - STOW) * ajar;
  for (const puff of set) {
    puff.sprite.visible = on;
    if (!on) {
      puff.sprite.scale.setScalar(0.001);
      continue;
    }
    const s = (q * 1.7 + puff.phase) % 1;
    const [x, y, z] = rampPoint(puff.u, puff.side * RAMP_RAMS.across, tilt, LIFT * ajar);
    puff.sprite.position.set(x + puff.drift[0] * s, lerp(Math.max(0.14, y), 0.13, s), z + puff.drift[1] * s);
    const size = puff.size * (0.4 + 1.35 * s);
    puff.sprite.scale.set(size, size * (1 - 0.55 * s), 1);
    puff.sprite.material.opacity = 0.81 * swell * Math.sin(Math.PI * s);
  }
}

// The ramp on the hull, lowered as the doors open: it swings down on its hinge and its top end
// rises into the hull; the dark well over it when shut shows only then. The rams follow it, and
// the steam vents while it moves.
export function doors(ajar, parts) {
  if (parts.ramp) {
    parts.ramp.rotation.z = STOW + (DOWN - STOW) * ajar;
    parts.ramp.position.y = LIFT * ajar;
  }
  if (parts.well) parts.well.visible = ajar <= 0;
  const set = fitted.get(parts);
  if (set) {
    fitRams(set.rams, ajar);
    set.wellSides.visible = ajar > 0.02;
    vent(set.puffs, ajar);
  }
}

// The hole in the belly over the ramp outside the doorway, lined so the sky does not show through
// the saucer: a ribbed ceiling with lamp panels down it and ribbed sides; the four hydraulic rams
// that lower the ramp, from gold-capped collars in the ceiling down to its sides; and the steam.
export function cockpit(g, m, parts = {}) {
  // Lit by the wear's own fill, not from within.
  const lit = wear(raised(painted(lining, [192, 144], { rough: 0.83, metal: 0.16 }), 2), { ...GRAIN.paint, room: 'room', ahead: 0, tint: '#FFF0E0', scale: 1.6, grime: 0.6, chips: 0.02, relief: 0.4, dirt: '#6A5848', fill: 8 });
  const dark = std('#505660', { rough: 0.67, metal: 0.28, flat: false });
  const { piston, sleeve, flange, bushing } = ramMaterials();
  const glowing = basic('#FFD7A2');
  const into = { lit: bin(), dark: bin(), glow: bin() };
  const from = RAMP.door - 0.05;
  const to = RAMP_LONG - 0.05;
  const over = (h, v, y) => [HINGE[0] + h * OUT[0] + v * ACROSS[0], y, HINGE[2] + h * OUT[1] + v * ACROSS[1]];
  const axes = [[OUT[0], 0, OUT[1]], [0, 1, 0], [ACROSS[0], 0, ACROSS[1]]];
  block(into.lit, over((from + to) / 2, 0, LID), axes, [(to - from) / 2, 0.02, 0.75], ['+v']);
  for (const side of [-1, 1]) block(into.lit, over((from + to) / 2, side * 0.75, (LID + SILL) / 2), axes, [(to - from) / 2, (LID - SILL) / 2, 0.02]);
  for (let i = 0; i < 4; i += 1) {
    const h = lerp(from + 0.15, to - 0.15, i / 3);
    block(into.dark, over(h, 0, LID - 0.04), axes, [0.05, 0.04, 0.74], ['+v']);
    for (const side of [-1, 1]) block(into.dark, over(h, side * 0.72, (LID + SILL) / 2), axes, [0.05, (LID - SILL) / 2, 0.03]);
  }
  for (const h of [from + 0.2, (from + to) / 2]) {
    block(into.dark, over(h, 0, LID - 0.03), axes, [0.10, 0.028, 0.23]);
    block(into.glow, over(h, 0, LID - 0.06), axes, [0.064, 0.008, 0.18], ['+v']);
  }
  mesh(g, into.lit, lit);
  mesh(g, into.dark, dark);
  mesh(g, into.glow, glowing);
  // The roof of the opening has short structural cheeks. Below the belly the tread and its
  // hydraulics are exposed, with open air through to the far edge of the ramp.
  const wellSides = new THREE.Group();
  wellSides.name = 'falcon-ramp-well-sides';
  const sides = bin();
  const braces = bin();
  const start = RAMP.door - THRESHOLD.hollow.deep - 0.20;
  const end = RAMP.door - 0.035;
  const edge = THRESHOLD.hollow.wide / 2 + 0.009;
  const bottom = (h, v) => {
    const [x, , z] = over(h, v, 0);
    return bellyAt(x, z) - 0.10;
  };
  for (const sign of [-1, 1]) {
    const normal = axes[2].map((v) => v * sign);
    for (let i = 0; i < 2; i += 1) {
      const a = lerp(start, end, i / 2);
      const b = lerp(start, end, (i + 1) / 2);
      const s = sign * edge;
      const low = bottom(a, s);
      const corners = [over(a, s, low), over(b, s, bottom(b, s)), over(b, s, LID), over(a, s, LID)];
      quad(sides, corners, normal);
      const depth = LID - low;
      block(braces, over(a + 0.035, sign * (edge + 0.012), LID - depth / 2), axes, [0.037, depth / 2 - 0.04, 0.017], [sign > 0 ? '-w' : '+w']);
      block(braces, over((a + b) / 2, sign * (edge + 0.015), LID - 0.22), axes, [(b - a) * 0.38, 0.018, 0.019], [sign > 0 ? '-w' : '+w']);
    }
  }
  mesh(wellSides, sides, lit);
  mesh(wellSides, braces, dark);
  g.add(wellSides);
  // The rams: a collar with a gold cap in the ceiling, a grey body hanging from it, a gold gland
  // where the bright rod leaves the body, and a gold clevis on the board's side.
  const rams = [];
  const mounts = bin();
  for (const side of [-1, 1]) {
    const middle = (RAMP_RAMS.mount[0] + RAMP_RAMS.mount[1]) / 2;
    const slot = RAMP_RAMS.mount[1] - RAMP_RAMS.mount[0];
    const cheek = side * RAMP_RAMS.shoulder;
    const [mx, , mz] = over(middle, cheek, 0);
    const mountY = bellyAt(mx, mz) - 0.045;
    block(mounts, over(middle, cheek, mountY), axes, [slot / 2 + 0.29, 0.178, 0.22], ['+v']);
    for (const k of [0, 1]) {
      for (const ear of [-1, 1]) {
        block(mounts, over(RAMP_RAMS.mount[k], cheek + ear * 0.165, mountY - 0.13),
          axes, [0.128, 0.112, 0.048], ['+v']);
      }
      const top = new THREE.Vector3(...over(RAMP_RAMS.mount[k], cheek, mountY - 0.087));
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 1, 16, 1, true), piston);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.129, 0.115, 1, 16), sleeve);
      const gland = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.131, 0.095, 16), flange);
      const clevis = new THREE.Group();
      for (const ear of [-0.078, 0.078]) {
        const cheekPlate = new THREE.Mesh(roundedBox(0.062, 0.196, 0.175, 0.014), flange);
        cheekPlate.position.x = ear;
        clevis.add(cheekPlate);
      }
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.069, 0.26, 12), bushing);
      pin.rotation.z = Math.PI / 2;
      clevis.add(pin);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.163, 0.07, 16), flange);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.145, 0.065, 16), bushing);
      collar.position.copy(top);
      cap.position.copy(top).add(new THREE.Vector3(0, -0.05, 0));
      g.add(rod, body, gland, clevis, collar, cap);
      rams.push({ side, u: RAMP_RAMS.board[k], top, rod, body, gland, clevis, collar, cap });
    }
  }
  mesh(wellSides, mounts, sleeve);
  const puffs = PUFFS.map((p) => {
    const sprite = glow(g, '#C9CCCF', 1, 0, 0, 0, 0);
    sprite.material.blending = THREE.NormalBlending;
    sprite.visible = false;
    sprite.scale.setScalar(0.001);
    const drift = ACROSS.map((across, i) => p.side * across * 0.68 + OUT[i] * 0.64);
    return { ...p, sprite, drift };
  });
  const set = { rams, puffs, wellSides };
  const ajar = parts.ramp ? (parts.ramp.rotation.z - STOW) / (DOWN - STOW) : 0;
  wellSides.visible = ajar > 0.02;
  fitRams(rams, Math.min(1, Math.max(0, ajar)));
  vent(puffs, Math.min(1, Math.max(0, ajar)));
  if (parts && typeof parts === 'object') fitted.set(parts, set);
  return {};
}
