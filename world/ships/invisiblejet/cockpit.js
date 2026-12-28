// The Invisible Jet's cockpit as Wonder Woman 1984 shows it (frames 15, 20-27, 35-38), in the
// hull's own coordinates (plan.js): +z the nose, +x port, so the pilot's seat, the right one, is
// at -x. Two grey ejection seats side by side in a solid tub of worn grey-green metal, each with
// its red headrest of two upright lobes on a headbox carried by tall rails, its linkages and
// handles on the headbox's sides, its harness and its yellow-and-black firing handle. Between the
// headrests the narrow centre column stands with its four stacked panels (knobs and dials, a small
// panel, the block of round white lamp buttons, a switch panel at its foot) and its two grey pipes
// arching to the headboxes. Behind the seats the grey rear bulkhead fills the canopy's arch, its
// panels riveted and stencilled. Over it all the long canopy on its rear hinge: a heavy front bow
// with its grip overhead to pull it shut, a second arch over the seats, the rear bow, and the rails
// along both sides, every pane of it a window that the hangar, and later the night over Washington
// and its fireworks, are seen through; the fixed windscreen ahead of it. The tub is lit dim
// teal-green by its instruments, and in flight the fireworks' colours wash in through the canopy.
// The jet being invisible, the tub, the bulkhead and the canopy's frame break up with the hull
// (all.jet.gone), leaving the seats, the column and the panel in mid-air; made solid with the
// switch, they come back with it.
//
// The main panel, its hoods, the consoles, the throttles, the stick and the invisibility switch
// are panel.js's, built into the same zone.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS              the area of the floor plan it builds, and no doorways
//   build({ zones, scene })         builds into zones.cockpit and returns what idle moves
//   controls                        the two seats and the canopy's grip
//   idle(t, own, drive, all)        every frame aboard; all.jet says how the jet stands
//   doors(ajar, own, hull)          the canopy's frame and panes swing with the hull's canopy
//   cockpit(g, m, hull)             the instruments' glow at the open side, built round the hull
import { THREE, std, basic, box, cyl, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { COCKPIT, HELM, LEFT, SEATS, SEAT_PAN, FLOOR, SILL, HINGE, CANOPY, BOWS, BULKHEAD, COLUMN, GRIP, HOODS, TIMING, LADDER, LANDING, THRESHOLD, canopyAt } from './plan.js';
import { PAL, STENCIL, paint, seat, seatMats, column, veil, dissolve } from './kit.js';
import { shine, SECONDS } from './flight.js';
import { wear, roundedBox } from '../../../storyboard/shipkit.js';

export const AREAS = [COCKPIT];
export const DOORWAYS = [];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const there = (p) => Math.sin(Math.PI * p);         // a pull and let go, as p runs 0 to 1

///////////////
// Measurements
///////////////

const ARC = 36;                                     // steps round each arch of the canopy
const EASE = { r: 0.01, steps: 4 };                 // how far the frame's long edges are rounded, and in how many faces each (an even number)
const TUB = { front: 4.42, floor: 0.76, deep: 0.08 };  // the footwells' forward wall, the tub's half-width at the floor, the sill rail's depth under SILL
const WINDSCREEN = { foot: CANOPY.foot, footY: CANOPY.footY, half: 0.62, arch: CANOPY.front + 0.05 };  // the fixed windscreen ahead of the canopy's front bow
const MIDBOW = BULKHEAD.z + 0.05;                   // the canopy's second arch, over the bulkhead behind the headrests (24)
const ENVELOPE = { at: [0, 3.3, 3.2], r: 12, detail: 1 };  // the window behind everything, for the open canopy's gap
// The light: the instruments' teal-green glow ahead of the seats, and the wash from outside the
// canopy (the hangar's floodlights on the berth, the fireworks in flight).
const GLOW = { color: PAL.instruments, power: 0.55, reach: 2.6, decay: 1.3, at: [0, 3.78, 3.15] };
const WASH = { color: '#A9BCC6', power: 1.4, reach: 3.6, decay: 1.2, at: [0, 4.5, 3.3] };
const AIR = { sky: '#767C7A', ground: '#1C1F1E', power: 0.6 };

// The canopy's section at z, `inset` metres inside its glass, at angle a round it (0 the port
// rail, PI the starboard rail, PI / 2 overhead): an ellipse standing on the rail (plan.js).
function arch(z, a, inset = 0) {
  const { half, top } = canopyAt(z);
  return [(half - inset) * Math.cos(a), SILL + (top - SILL - inset) * Math.sin(a), z];
}
// The fixed windscreen's section, from the canopy's front bow down to its foot on the nose.
function screenAt(z, a, inset = 0) {
  const k = clamp((z - CANOPY.front) / (WINDSCREEN.foot - CANOPY.front));
  const front = canopyAt(CANOPY.front);
  const half = front.half + (WINDSCREEN.half - front.half) * k;
  const top = front.top + (WINDSCREEN.footY + 0.03 - front.top) * k ** 1.2;
  return [(half - inset) * Math.cos(a), SILL + (top - SILL - inset) * Math.sin(a), z];
}
// The point measured from the canopy's hinge: the frame and panes are built on it.
const rel = ([x, y, z]) => [x - HINGE[0], y - HINGE[1], z - HINGE[2]];

///////////////
// Shapes
///////////////

// A section's corners each turned in a short curve, `r` metres either side of it. It starts and
// ends half way round its first corner. Returns { points, vs }: how far round the section, 0 to 1,
// each point is, a corner of the four standing at a quarter.
function turned(ring, r, steps) {
  const k = ring.length;
  const toward = (p, q) => {
    const share = Math.min(0.4, r / (Math.hypot(...q.map((v, c) => v - p[c])) || 1));
    return { share, at: p.map((v, c) => v + (q[c] - v) * share) };
  };
  const corner = (i, from, to) => {
    const p = ring[i % k];
    const [a, b] = [toward(p, ring[(i + k - 1) % k]), toward(p, ring[(i + 1) % k])];
    return Array.from({ length: steps + 1 }, (_, s) => s / steps).filter((t) => t >= from && t <= to).map((t) => ({
      point: p.map((v, c) => (1 - t) ** 2 * a.at[c] + 2 * t * (1 - t) * v + t * t * b.at[c]),
      v: (i + (t < 0.5 ? -a.share * (1 - 2 * t) : b.share * (2 * t - 1))) / k,
    }));
  };
  const all = [...corner(0, 0.5, 1), ...ring.slice(1).flatMap((_, i) => corner(i + 1, 0, 1)), ...corner(k, 0, 0.5)];
  return { points: all.map(({ point }) => point), vs: all.map(({ v }) => v) };
}

// A closed section swept along a path: `rings` are its sections in turn, each the same number of
// corners, its edges rounded (EASE). Its texture runs along the path every `period` metres (u) and
// round the section (v), so a face of the section is a band of v.
function sweep(corners, period = 0.3) {
  const eased = corners.map((ring) => turned(ring, EASE.r, EASE.steps));
  const rings = eased.map(({ points }) => points);
  const { vs } = eased[0];
  const cols = rings[0].length;
  const position = [];
  const uv = [];
  const index = [];
  let s = 0;
  const middle = (ring) => ring.reduce((sum, p) => sum.map((v, i) => v + p[i] / cols), [0, 0, 0]);
  rings.forEach((ring, i) => {
    if (i) s += Math.hypot(...middle(ring).map((v, c) => v - middle(rings[i - 1])[c]));
    for (let j = 0; j < cols; j += 1) {
      position.push(...ring[j]);
      uv.push(s / period, vs[j]);
    }
  });
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let j = 0; j < cols - 1; j += 1) {
      const a = i * cols + j;
      index.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  // The section's two ends are one line, so they face one way.
  const normal = geometry.attributes.normal;
  for (let i = 0; i < rings.length; i += 1) {
    const [a, b] = [i * cols, i * cols + cols - 1];
    const both = new THREE.Vector3().fromBufferAttribute(normal, a).add(new THREE.Vector3().fromBufferAttribute(normal, b)).normalize();
    normal.setXYZ(a, ...both);
    normal.setXYZ(b, ...both);
  }
  return geometry;
}

// A surface through a grid of points, rows by columns, with its texture across it 0 to 1.
function sheet(rows) {
  const n = rows.length;
  const m = rows[0].length;
  const position = [];
  const uv = [];
  const index = [];
  rows.forEach((row, i) => row.forEach((p, j) => {
    position.push(...p);
    uv.push(j / (m - 1), i / (n - 1));
  }));
  for (let i = 0; i < n - 1; i += 1) {
    for (let j = 0; j < m - 1; j += 1) {
      const a = i * m + j;
      index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// One of the canopy's arches at z: a heavy bow `wide` along z and `deep` in from the glass, from
// rail to rail.
function bow(z, wide, deep, inset = 0) {
  const rings = [];
  for (let i = 0; i <= ARC; i += 1) {
    const a = (Math.PI * i) / ARC;
    rings.push([arch(z - wide, a, inset), arch(z, a, inset), arch(z, a, inset + deep), arch(z - wide, a, inset + deep)].map(rel));
  }
  return sweep(rings, 0.16);
}

// How this file's surfaces have worn: the photographed set each wears (storyboard/wear/sets), its
// grain and how strongly it shows, and the grime and chipped paint of a working jet over it.
const WORN = { ship: 'invisiblejet', scale: 1.6, grime: 0.34, chips: 0.012, relief: 0.2, spread: 0.25, bare: '#8F979A', dirt: '#2B2A26', mirror: 0.6 };
const WEAR = {
  tub: { ...WORN, set: 'plastic', setScale: 0.3, setStrength: [1.5, 1.8, 1.6] },                            // painted metal
  floor: { ...WORN, set: 'plate', setScale: 0.34, setStrength: [0.7, 1.4, 1], grime: 0.45, mirror: 0.4 },   // tread plate
  shelf: { ...WORN, set: 'grit', setScale: 0.3, setStrength: [0.8, 1.2, 1], mirror: 0.2 },                  // the non-slip coating stepped on
  frame: { ...WORN, set: 'metal', setScale: 0.3, setStrength: [1.4, 1.2, 1.5], grime: 0.2, mirror: 0.8 },   // the canopy's bows and rails, the hooks
  felt: { ...WORN, set: 'canvas', setScale: 0.12, setStrength: [1.4, 1.6, 1], chips: 0, relief: 0.05, mirror: 0 },  // the cowl's anti-glare cloth
  grip: { ...WORN, set: 'leather', setScale: 0.12, setStrength: [0.8, 2.5, 1.5], chips: 0, relief: 0.05, mirror: 0.4 },
};

// A lit material painted on a canvas of w by h metres at ppm pixels a metre, worn as `how` says.
function painted(w, h, ppm, draw, rough = 0.72, metal = 0.15, how = WEAR.tub) {
  const material = std('#FFFFFF', { rough, metal, side: THREE.DoubleSide, flat: false });
  material.map = canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), draw);
  return wear(material, how);
}

// A box with its edges eased to `r`, placed as rig.js's box places one, with no shadow. It has no
// uvs, so it takes a plain colour and not a drawn face.
function eased(parent, w, h, d, material, x, y, z, r = 0.006, steps = 2) {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, r, steps), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A bar with round ends, `long` overall, lying along x.
function rounded(parent, r, long, material, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, long - 2 * r, 5, 20), material);
  mesh.position.set(x, y, z);
  mesh.rotation.z = Math.PI / 2;
  parent.add(mesh);
  return mesh;
}

// A box of [w, h, d] at [x, y, z] in a group, to point at; never drawn.
const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
function pick(parent, w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), HIDDEN);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A tube through [x, y, z] points, for the cable runs.
function hose(parent, points, r, material, segments = 24) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, segments, r, 10, false), material);
  parent.add(mesh);
  return mesh;
}

///////////////
// Drawings
///////////////

// Worn grey-green panels: seams every `pitch` metres along, rows of rivets beside them, scuffs.
// Drawn over w by h pixels at ppm pixels a metre.
function worn(base, seam, pitch) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    const ppm = w / pitch.span;
    // Scuffs, lighter, where hands and boots go: fixed streaks, the same every time.
    pen.strokeStyle = 'rgba(205, 215, 208, 0.07)';
    pen.lineWidth = Math.max(1, ppm * 0.004);
    for (let i = 0; i < 26; i += 1) {
      const x = ((i * 0.618) % 1) * w;
      const y = ((i * 0.377 + 0.11) % 1) * h;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + ppm * (0.04 + 0.05 * ((i * 0.29) % 1)), y + ppm * 0.01 * ((i % 3) - 1));
      pen.stroke();
    }
    pen.strokeStyle = seam;
    pen.lineWidth = Math.max(2, ppm * 0.006);
    for (let x = pitch.along * ppm; x < w; x += pitch.along * ppm) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, h);
      pen.stroke();
      rivets(pen, x - ppm * 0.02, 0, x - ppm * 0.02, h, ppm * 0.045, ppm * 0.005);
    }
    for (const y of pitch.rows ?? []) {
      pen.beginPath();
      pen.moveTo(0, y * h);
      pen.lineTo(w, y * h);
      pen.stroke();
      rivets(pen, 0, y * h - ppm * 0.02, w, y * h - ppm * 0.02, ppm * 0.045, ppm * 0.005);
    }
  };
}

// A row of rivet heads from one point to another, `gap` pixels apart, `r` across.
function rivets(pen, x0, y0, x1, y1, gap, r) {
  const n = Math.floor(Math.hypot(x1 - x0, y1 - y0) / gap);
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / Math.max(1, n);
    const y = y0 + ((y1 - y0) * i) / Math.max(1, n);
    pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
    pen.beginPath();
    pen.arc(x + r * 0.4, y + r * 0.4, r, 0, Math.PI * 2);
    pen.fill();
    pen.fillStyle = 'rgba(220, 228, 222, 0.32)';
    pen.beginPath();
    pen.arc(x, y, r, 0, Math.PI * 2);
    pen.fill();
  }
}

// Black stencilled words on the paint, each line fitted to `wide` pixels.
function stencilled(pen, lines, x, y, wide, size, color = '#16191A') {
  lines.forEach((words, i) => {
    text(pen, words, x, y + i * size * 1.25, { font: fitFont(pen, words, wide, Math.round(size), STENCIL, 700, 1), color, align: 'center', base: 'middle' });
  });
}

// The rear bulkhead (22, 26, 27): grey panels with riveted seams, a heavier frame member across
// at BULKHEAD.top, the upper panels under the canopy's arch a shade darker, and the stencils
// beside the headrests. The canvas spans x from -SPAN to +SPAN and y from FLOOR to ROOF.
const BH = { span: 0.9, roof: 3.92, ppm: 420 };
function bulkheadFace(pen, w, h) {
  const px = (x) => ((x + BH.span) / (2 * BH.span)) * w;
  const py = (y) => ((BH.roof - y) / (BH.roof - FLOOR)) * h;
  const ppm = BH.ppm;
  pen.fillStyle = '#7F8985';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#6B7571';
  pen.fillRect(0, 0, w, py(BULKHEAD.top));
  // The seams: verticals either side of the column and outboard of each seat, and rows across.
  pen.strokeStyle = '#4E5754';
  pen.lineWidth = Math.max(2, ppm * 0.006);
  for (const x of [-0.62, -0.12, 0.12, 0.62]) {
    pen.beginPath();
    pen.moveTo(px(x), 0);
    pen.lineTo(px(x), h);
    pen.stroke();
    rivets(pen, px(x) + ppm * 0.018, py(3.84), px(x) + ppm * 0.018, py(FLOOR + 0.05), ppm * 0.05, ppm * 0.0055);
  }
  for (const y of [3.7, BULKHEAD.top, 3.0, 2.62]) {
    pen.beginPath();
    pen.moveTo(0, py(y));
    pen.lineTo(w, py(y));
    pen.stroke();
    rivets(pen, px(-0.84), py(y) + ppm * 0.02, px(0.84), py(y) + ppm * 0.02, ppm * 0.045, ppm * 0.0055);
  }
  // Lightening holes in the upper panels, either side of the column (21, 24).
  pen.fillStyle = '#3E4643';
  for (const side of [-1, 1]) {
    for (const [x, y] of [[0.42, 3.78], [0.52, 3.6]]) {
      pen.beginPath();
      pen.ellipse(px(side * x), py(y), ppm * 0.035, ppm * 0.022, 0, 0, Math.PI * 2);
      pen.fill();
    }
  }
  // The stencils: on the strip between each headrest and the column, and outboard of each seat.
  const size = ppm * 0.016;
  for (const side of [-1, 1]) {
    stencilled(pen, ['TURN OFF MAIN', 'OXYGEN BEFORE', 'LEAVING SEAT'], px(side * 0.165), py(3.56), ppm * 0.085, size);
    stencilled(pen, ['EJECTION SEAT', 'INSERT SAFETY PINS', 'BEFORE UNLATCHING', 'SEAT PAN'], px(side * 0.7), py(3.32), ppm * 0.13, size);
    stencilled(pen, ['NO STEP'], px(side * 0.4), py(2.9), ppm * 0.12, size * 1.4);
  }
  // A small red and white placard low on the starboard side: the canopy jettison warning.
  const [x0, y0] = [px(-0.48), py(3.2)];
  pen.fillStyle = '#B52A22';
  pen.fillRect(x0, y0, ppm * 0.12, ppm * 0.05);
  stencilled(pen, ['DANGER', 'CANOPY JETTISON'], x0 + ppm * 0.06, y0 + ppm * 0.016, ppm * 0.11, size, '#F2EFE6');
}

// The canopy's bows: plain heavy dark metal, a lighter band along the inner face (24, 29, 36).
// The section's v runs 0 to 1 round it; the inner face is the band from 0.5 to 0.75.
function bowFace(pen, w, h) {
  pen.fillStyle = '#4A5357';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5C666A';
  pen.fillRect(0, h * 0.25, w, h * 0.25);
  pen.fillStyle = 'rgba(200, 210, 214, 0.35)';
  pen.fillRect(0, h * 0.25, w, h * 0.015);
  pen.fillRect(0, h * 0.485, w, h * 0.015);
}

// The firing handle's yellow and black stripes.
function stripes(pen, w, h) {
  pen.fillStyle = PAL.stripe;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#141414';
  for (let x = -h; x < w; x += h) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h * 0.5, h);
    pen.lineTo(x + h, 0);
    pen.lineTo(x + h * 0.5, 0);
    pen.fill();
  }
}

///////////////
// The room
///////////////

export function build({ zones }) {
  const zone = zones.cockpit;
  const mat = {
    tub: painted(1.0, 2.0, 160, worn(PAL.tub, '#2B3430', { span: 1.0, along: 0.32, rows: [0.5] })),
    floor: painted(1.6, 2.2, 150, worn('#323C37', '#232A27', { span: 1.6, along: 0.4, rows: [0.33, 0.66] }), 0.85, 0.15, WEAR.floor),
    sill: paint('#2E3532', 0.6),
    dark: paint('#202624', 0.7),
    bow: std('#FFFFFF', { rough: 0.5, metal: 0.3, side: THREE.DoubleSide, flat: false }),
    bracket: paint('#58615F', 0.55),
    cable: paint('#1A1D1E', 0.8),
    hook: wear(std('#9AA2A6', { rough: 0.4, metal: 0.45, flat: false }), WEAR.frame),
    grip: wear(std('#151718', { rough: 0.6, flat: false }), WEAR.grip),
    chrome: wear(std(PAL.chrome, { rough: 0.3, metal: 0.45, flat: false }), WEAR.frame),
    frame: paint('#58615F', 0.55),
    deck: wear(std('#202624', { rough: 0.7, metal: 0.15, flat: false }), WEAR.shelf),
  };
  const slots = canvasTex(64, 64, bowFace);
  slots.wrapS = THREE.RepeatWrapping;
  mat.bow.map = slots;
  wear(mat.bow, WEAR.frame);
  // What is the jet's and not the cockpit's breaks up with it, as the hull does (kit.dissolve):
  // the tub, its floor and sill rails, the bulkhead, the canopy's frame, the windscreen's arch
  // and the coaming. The seats, the column, the panel and the handles the owner works stay, so
  // seated in the invisible jet the owner is in mid-air with the controls in front of them.
  const v = veil();
  v.uGone.value = 1;
  const breaks = new Set(['tub', 'floor', 'sill', 'cable', 'bow', 'hook', 'frame', 'deck'].map((name) => dissolve(mat[name], v)));

  // ---- the window behind everything, so the gap under the raised canopy shows outside ----
  const envelope = new THREE.Mesh(new THREE.IcosahedronGeometry(ENVELOPE.r, ENVELOPE.detail), basic('#000000'));
  envelope.position.set(...ENVELOPE.at);
  envelope.userData.outside = 'window';
  envelope.name = 'ij-envelope';
  zone.add(envelope);

  // ---- the tub ----
  const tub = new THREE.Group();
  tub.name = 'ij-tub';
  zone.add(tub);
  const zs = [];
  for (let z = BULKHEAD.z; z < TUB.front - 1e-6; z += 0.2) zs.push(z);
  zs.push(TUB.front);
  const railIn = (z) => Math.min(canopyAt(z).half, 0.86) - 0.09;
  // The side walls, each from the sill rail down to the floor, leaning in a little.
  for (const side of [-1, 1]) {
    const rows = zs.map((z) => [[side * railIn(z), SILL - TUB.deep, z], [side * (railIn(z) - 0.02), (SILL + FLOOR) / 2, z], [side * TUB.floor, FLOOR, z]]);
    const wall = new THREE.Mesh(sheet(rows), mat.tub);
    wall.name = 'ij-wall';
    tub.add(wall);
  }
  // The floor of the footwells and under the seats, the footwells' forward wall under the panel.
  const floor = new THREE.Mesh(sheet([[[-TUB.floor, FLOOR, BULKHEAD.z], [TUB.floor, FLOOR, BULKHEAD.z]], [[-TUB.floor, FLOOR, TUB.front], [TUB.floor, FLOOR, TUB.front]]]), mat.floor);
  tub.add(floor);
  box(tub, 2 * TUB.floor + 0.1, SILL - FLOOR, 0.04, mat.tub, 0, (SILL + FLOOR) / 2, TUB.front + 0.02, false);
  // The sill rails along both sides, the fuselage's edge the canopy closes on, from the
  // bulkhead forward to the windscreen's foot; the cable run under each.
  for (const side of [-1, 1]) {
    const rings = [];
    for (let z = BULKHEAD.z; z <= WINDSCREEN.foot + 1e-6; z += 0.12) {
      const out = z > CANOPY.front ? screenAt(z, 0)[0] + 0.02 : canopyAt(z).half + 0.02;
      const inn = railIn(Math.min(z, CANOPY.front)) - (z > CANOPY.front ? (z - CANOPY.front) * 0.3 : 0);
      // Round the section the way that faces its surface outward on either side.
      const ring = [[side * inn, SILL - TUB.deep, z], [side * out, SILL - TUB.deep, z], [side * out, SILL, z], [side * inn, SILL, z]];
      rings.push(side > 0 ? ring.reverse() : ring);
    }
    tub.add(new THREE.Mesh(sweep(rings), mat.sill));
    const x = side * (railIn(3.2) - 0.03);
    hose(tub, [[x, SILL - 0.13, BULKHEAD.z + 0.02], [x, SILL - 0.12, 3.1], [x + side * 0.005, SILL - 0.14, 3.8], [x, SILL - 0.11, 4.3]], 0.011, mat.cable, 20);
    for (const z of [2.6, 3.35, 4.05]) eased(tub, 0.03, 0.03, 0.02, mat.frame, x - side * 0.005, SILL - 0.12, z);
  }

  // ---- the rear bulkhead (22, 26, 27) ----
  const wallShape = new THREE.Shape();
  const top = canopyAt(BULKHEAD.z);
  wallShape.moveTo(-TUB.floor, FLOOR);
  wallShape.lineTo(TUB.floor, FLOOR);
  wallShape.lineTo(railIn(BULKHEAD.z), SILL - TUB.deep);
  for (let i = 0; i <= ARC; i += 1) {
    const a = (Math.PI * i) / ARC;
    wallShape.lineTo((top.half - 0.03) * Math.cos(a), SILL + (top.top - SILL - 0.03) * Math.sin(a));
  }
  wallShape.lineTo(-railIn(BULKHEAD.z), SILL - TUB.deep);
  const wallGeometry = new THREE.ShapeGeometry(wallShape);
  const uv = wallGeometry.attributes.uv;
  const pos = wallGeometry.attributes.position;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (pos.getX(i) + BH.span) / (2 * BH.span), (pos.getY(i) - FLOOR) / (BH.roof - FLOOR));
  const bulkhead = new THREE.Mesh(wallGeometry, painted(2 * BH.span, BH.roof - FLOOR, BH.ppm, bulkheadFace, 0.7, 0.12));
  breaks.add(dissolve(bulkhead.material, v));
  bulkhead.position.z = BULKHEAD.z;
  bulkhead.name = 'ij-bulkhead';
  zone.add(bulkhead);
  // The frame member across at BULKHEAD.top, and the fittings on the bulkhead: the oxygen and
  // comms connectors beside the column, the cable bundle up its middle to the canopy's arch.
  const ledge = (x) => Math.sqrt(Math.max(0, 1 - ((BULKHEAD.top - SILL) / (top.top - SILL)) ** 2)) * top.half * Math.sign(x);
  eased(zone, 2 * ledge(1) - 0.06, 0.035, 0.05, mat.frame, 0, BULKHEAD.top, BULKHEAD.z + 0.025, 0.01);
  for (const side of [-1, 1]) {
    const socket = cyl(zone, 0.022, 0.022, 0.05, mat.frame, side * 0.16, 3.2, BULKHEAD.z + 0.03, 24, false);
    socket.rotation.x = Math.PI / 2;
    eased(zone, 0.05, 0.05, 0.015, mat.frame, side * 0.16, 3.2, BULKHEAD.z + 0.008, 0.005);
    hose(zone, [[side * 0.16, 3.2, BULKHEAD.z + 0.05], [side * 0.2, 3.08, BULKHEAD.z + 0.12], [side * 0.24, 2.98, BULKHEAD.z + 0.3]], 0.014, mat.cable, 16);
  }
  hose(zone, [[0.03, COLUMN.y1, BULKHEAD.z + 0.02], [0.03, 3.86, BULKHEAD.z + 0.03], [0.02, top.top - 0.06, BULKHEAD.z + 0.02]], 0.012, mat.cable, 12);
  hose(zone, [[-0.03, COLUMN.y1, BULKHEAD.z + 0.02], [-0.03, 3.86, BULKHEAD.z + 0.03], [-0.02, top.top - 0.06, BULKHEAD.z + 0.02]], 0.012, mat.cable, 12);

  // ---- the two ejection seats (20, 21, 24, 27) ----
  const mats = seatMats();
  const handle = painted(0.3, 0.02, 400, stripes, 0.5, 0);
  const seats = [[-SEATS.x, 'ij-seat'], [SEATS.x, 'ij-seat-left']].map(([x, name]) => {
    const made = seat(zone, x, mats, true);
    made.name = name;
    // The seat's base on the floor under its bucket, and its yellow-and-black firing handle loop
    // between the knees.
    const under = SEAT_PAN - 0.35 - FLOOR;
    eased(made, 0.34, under, 0.38, mat.dark, 0, -0.35 - under / 2, -0.02, 0.02);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 12, 28, Math.PI), handle);
    loop.position.set(0, -0.06, SEATS.pan[1] / 2 + 0.035);
    loop.rotation.x = -0.35;
    made.add(loop);
    pick(made, 0.5, 0.25, 0.5, 0, -0.05, 0);
    return made;
  });

  // The seat deck between the cushions and out past them to the rails: a dark metal shelf level
  // with the seat pans, the plan's floor across both seats, so the owner steps from one to the other.
  // Its rounded edges stand outside the floor, which is flat to its corners.
  const lip = 0.01;
  for (const [x0, x1] of [[-0.64, -0.5], [-0.22, 0.22], [0.5, 0.6]]) eased(zone, x1 - x0 + 2 * lip, 0.04, 0.5 + 2 * lip, mat.deck, (x0 + x1) / 2, SEAT_PAN - 0.035, 3.05, lip);

  // ---- the centre column between the headrests (24, 21, 26) ----
  const columnMats = { ...mats, frame: paint('#7A8480', 0.55) };
  const { group: columnGroup, lamps } = column(zone, columnMats, true);
  columnGroup.name = 'ij-column';
  // Its foot down to the floor between the seats, where the centre console runs forward.
  eased(zone, COLUMN.w - 0.02, COLUMN.y0 - FLOOR, COLUMN.d, mat.dark, COLUMN.x, (COLUMN.y0 + FLOOR) / 2, COLUMN.z, 0.015);
  // The cap over its top, where the pipes leave it.
  eased(zone, COLUMN.w + 0.03, 0.03, COLUMN.d + 0.03, columnMats.frame, COLUMN.x, COLUMN.y1 + 0.005, COLUMN.z, 0.012, 3);

  // ---- the canopy, on its rear hinge (BOWS; 20, 24, 25, 35, 36) ----
  const rim = new THREE.Group();
  rim.position.set(...HINGE);
  rim.name = 'ij-canopy-frame';
  zone.add(rim);
  const [wide, deep] = BOWS.section;
  // The panes: one long window from the rear bow to the front bow, just inside the glass.
  const paneRows = [];
  for (let i = 0; i <= 14; i += 1) {
    const z = BOWS.rear + ((BOWS.front - BOWS.rear) * i) / 14;
    const row = [];
    for (let j = 0; j <= ARC; j += 1) row.push(rel(arch(z, (Math.PI * j) / ARC, 0.006)));
    paneRows.push(row);
  }
  const panes = new THREE.Mesh(sheet(paneRows), basic('#000000'));
  panes.userData.outside = 'window';
  panes.name = 'ij-canopy-panes';
  rim.add(panes);
  // The heavy front bow, with an inner flange behind it; the second arch over the bulkhead; the
  // rear bow; and the rails along both sides, on the sill when shut.
  rim.add(new THREE.Mesh(bow(BOWS.front, wide, deep), mat.bow));
  rim.add(new THREE.Mesh(bow(BOWS.front - wide, 0.03, deep + 0.025, 0.01), mat.bow));
  rim.add(new THREE.Mesh(bow(MIDBOW, 0.07, deep), mat.bow));
  rim.add(new THREE.Mesh(bow(BOWS.rear + wide, wide, deep), mat.bow));
  for (const side of [-1, 1]) {
    const rings = [];
    for (let i = 0; i <= 16; i += 1) {
      const z = BOWS.rear + ((BOWS.front - BOWS.rear) * i) / 16;
      const { half } = canopyAt(z);
      rings.push([[side * (half - BOWS.rail), SILL, z], [side * half, SILL, z], [side * half, SILL + 0.05, z], [side * (half - BOWS.rail), SILL + 0.05, z]].map(rel));
    }
    rim.add(new THREE.Mesh(sweep(rings), mat.bow));
    // The latch hooks along the inside of each rail (21), which lock the canopy to the sill.
    for (let i = 0; i < 7; i += 1) {
      const z = 2.0 + i * 0.32;
      const { half } = canopyAt(z);
      const hook = eased(rim, 0.02, 0.05, 0.025, mat.hook, ...rel([side * (half - BOWS.rail - 0.01), SILL + 0.01, z]));
      hook.rotation.z = side * 0.25;
    }
  }
  // The grip on the front bow overhead (20): two short posts down from the bow and a rubber grip
  // between them, pulled to shut the canopy.
  // The control's part is a fixed group holding the overhead grip, which rides the canopy up, and a
  // lock handle on the pilot's sill rail, which stays: with the canopy open the grip is overhead and
  // behind the head, and the handle is what the owner points at to pull it shut from the seat.
  const handles = new THREE.Group();
  handles.name = 'ij-canopy';
  zone.add(handles);
  const holder = new THREE.Group();
  holder.position.set(...HINGE);
  handles.add(holder);
  const grip = new THREE.Group();
  grip.position.set(...rel(GRIP));
  grip.name = 'ij-canopy-grip';
  holder.add(grip);
  const pull = new THREE.Group();
  grip.add(pull);
  for (const side of [-1, 1]) eased(pull, 0.014, 0.05, 0.014, mat.chrome, side * 0.06, 0.02, 0, 0.005);
  rounded(pull, 0.013, 0.14, mat.grip, 0, -0.005, 0);
  eased(pull, 0.16, 0.012, 0.03, mat.bracket, 0, 0.045, 0, 0.004);
  pick(grip, 0.2, 0.1, 0.1, 0, 0.01, 0);
  const lock = new THREE.Group();
  lock.position.set(-(canopyAt(2.8).half - BOWS.rail - 0.04), SILL + 0.03, 2.8);
  lock.name = 'ij-canopy-lock';
  handles.add(lock);
  eased(lock, 0.05, 0.03, 0.05, mat.bracket, 0, 0, 0, 0.008, 3);
  eased(lock, 0.018, 0.06, 0.018, mat.chrome, 0, 0.04, 0, 0.006);
  rounded(lock, 0.012, 0.12, mat.grip, 0, 0.075, 0);
  pick(lock, 0.16, 0.14, 0.12, 0, 0.05, 0);

  // ---- the fixed windscreen ahead of the canopy, and the coaming at its foot ----
  const screenRows = [];
  for (let i = 0; i <= 5; i += 1) {
    const z = CANOPY.front + ((WINDSCREEN.foot - CANOPY.front) * i) / 5;
    const row = [];
    for (let j = 0; j <= ARC; j += 1) row.push(screenAt(z, (Math.PI * j) / ARC, 0.006));
    screenRows.push(row);
  }
  const windscreen = new THREE.Mesh(sheet(screenRows), basic('#000000'));
  windscreen.userData.outside = 'window';
  windscreen.name = 'ij-windscreen';
  zone.add(windscreen);
  const archRings = [];
  for (let i = 0; i <= ARC; i += 1) {
    const a = (Math.PI * i) / ARC;
    const z = WINDSCREEN.arch;
    archRings.push([screenAt(z, a, 0), screenAt(z + 0.04, a, 0), screenAt(z + 0.04, a, 0.035), screenAt(z, a, 0.035)]);
  }
  zone.add(new THREE.Mesh(sweep(archRings, 0.16), mat.bow));
  const coaming = sheet([
    [[-0.7, SILL + 0.002, HOODS.foot], [0.7, SILL + 0.002, HOODS.foot]],
    [[-WINDSCREEN.half + 0.02, WINDSCREEN.footY + 0.01, WINDSCREEN.foot], [WINDSCREEN.half - 0.02, WINDSCREEN.footY + 0.01, WINDSCREEN.foot]],
  ]);
  const cowl = dissolve(wear(std(PAL.hood, { rough: 0.9, side: THREE.DoubleSide, flat: false }), WEAR.felt), v);
  breaks.add(cowl);
  zone.add(new THREE.Mesh(coaming, cowl));

  // ---- the ladder's hooks over the port sill, there while the ladder is out ----
  const hooks = new THREE.Group();
  hooks.visible = false;
  zone.add(hooks);
  for (const z of [LADDER.z0 + 0.03, LADDER.z1 - 0.03]) {
    eased(hooks, 0.2, 0.014, 0.03, mat.hook, railIn(z) + 0.1, SILL + 0.007, z, 0.005);
    eased(hooks, 0.014, 0.07, 0.03, mat.hook, railIn(z) - 0.002, SILL - 0.03, z, 0.005);
  }

  // ---- the light: the instruments' glow, the wash from outside, and the air ----
  const glowLamp = new THREE.PointLight(GLOW.color, GLOW.power, GLOW.reach, GLOW.decay);
  glowLamp.position.set(...GLOW.at);
  glowLamp.name = 'ij-glow';
  zone.add(glowLamp);
  const washLamp = new THREE.PointLight(WASH.color, WASH.power, WASH.reach, WASH.decay);
  washLamp.position.set(...WASH.at);
  washLamp.name = 'ij-wash';
  zone.add(washLamp);
  const air = new THREE.HemisphereLight(AIR.sky, AIR.ground, AIR.power);
  air.name = 'ij-air';
  zone.add(air);

  // ---- all round, past the tub and the canopy: the outside, as through glass ----
  // A window turned inward round the whole cockpit and well past the porch (contract:
  // userData.outside), so that from the porch, through the doorway, wherever the room has nothing
  // (its open side under the raised canopy, past the sill) the hangar shows. It is drawn only while
  // the owner is off the jet (idle); aboard, the canopy and the doorway show outside already.
  const round = new THREE.SphereGeometry(12, 16, 8);
  round.scale(-1, 1, 1);
  const backdrop = new THREE.Mesh(round, basic('#000000'));
  backdrop.position.set(0, SILL, 3.0);
  backdrop.name = 'ij-backdrop';
  backdrop.userData.outside = 'window';
  backdrop.visible = false;
  zone.add(backdrop);

  // The break-up reads each point in the jet's own coordinates, the zone's, wherever it is drawn.
  const sync = () => {
    if (v.uGone.value > 0) v.uHull.value.copy(zone.matrixWorld).invert();
  };
  zone.traverse((child) => {
    if (child.isMesh && breaks.has(child.material)) child.onBeforeRender = sync;
  });

  return {
    rim, holder, pull, hooks, seats, lamps, glow: glowLamp, wash: washLamp, air, veil: v,
    phase: 'docked',
    outbound: true,
    jumpAt: null,
    backdrop,
  };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'ij-seat',
    part: 'ij-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit and take the stick",
    // Standing up under the canopy opens it on the berth, and is not done in flight: standing on
    // the cushion puts the head above the canopy's crown.
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: COCKPIT.anchors.seat.at, open: true },
  },
  {
    id: 'ij-seat-left',
    part: 'ij-seat-left',
    kind: 'seat',
    act: 'sit',
    label: "Left seat: sit beside the pilot",
    seat: { eye: LEFT.eye, look: LEFT.look, stand: COCKPIT.anchors.left.at, open: true },
  },
  {
    id: 'ij-canopy',
    part: 'ij-canopy',
    kind: 'lever',
    act: 'doors',
    label: 'Canopy grip: pull it shut, or push it open',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.pull) own.pull.position.y = -0.03 * there(p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const TINT = new THREE.Color();

// What lights the room from outside at this point of the flight: the fireworks' wash (flight.js)
// through the canopy in flight, the hangar's floodlights on the berth.
function outside(own, phase, flight, t) {
  if (phase === 'docked') return { amount: 0, color: WASH.color };
  if (phase === 'lift') {
    const lit = shine(0, own.outbound);
    return { amount: lit.amount * flight, color: lit.color };
  }
  if (phase === 'jump' || phase === 'vortex') {
    const p = own.jumpAt === null ? 0 : clamp((t - own.jumpAt) / (own.outbound ? SECONDS.out : SECONDS.home));
    return shine(p, own.outbound);
  }
  if (phase === 'drop' || phase === 'land') return shine(1, own.outbound);
  return shine(1, true);
}

export function idle(t, own, drive = {}, all = {}) {
  if (!own?.rim) return;
  // In the cockpit means inside the doorway's plane, on the rail strip or below it.
  const feet = drive.feet;
  const inside = !!feet && feet.x < THRESHOLD.ship[0] - 0.02 && feet.y > FLOOR - 0.3 && feet.z > CANOPY.rear && feet.z < CANOPY.foot;
  own.backdrop.visible = !drive.seated && !inside;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;

  // Which way the jet flies: a lift from the berth goes out, a lift from orbit comes home.
  if (phase !== own.phase) {
    if (phase === 'lift') own.outbound = own.phase === 'docked';
    if (phase === 'jump' || phase === 'vortex') own.jumpAt = t;
    own.phase = phase;
  }

  // The instruments glow a little stronger once the jet round them has gone: the cockpit is all
  // that is left to see by.
  const gone = all?.jet?.gone ?? 1;
  own.veil.uGone.value = gone;
  own.glow.intensity = GLOW.power * (1 + 0.3 * gone) * (1 + 0.04 * Math.sin(t * 1.3));

  // The wash through the canopy: the hangar's light on the berth, then the runway's sodium glow
  // and the colours of the fireworks bursting round the jet.
  const sky = outside(own, phase, flight, t);
  TINT.set(sky.color);
  own.wash.color.set(WASH.color).lerp(TINT, phase === 'docked' ? 0 : 0.85);
  own.wash.intensity = phase === 'docked' ? WASH.power : WASH.power * (0.25 + 2.6 * sky.amount);
  own.air.color.set(AIR.sky).lerp(TINT, clamp(sky.amount * 1.4));
  own.air.intensity = AIR.power * (phase === 'docked' ? 1 : 0.7 + 0.8 * sky.amount);

  // The column's block of white lamps flashes while a session waits on the owner.
  if (own.lamps?.material) own.lamps.material.color.setScalar(drive.cloister && (t * 2.2) % 1 < 0.5 ? 0.45 : 1);
}

// The room's canopy, its frame, panes and grip, swings up with the hull's canopy about the same
// hinge; the ladder's hooks show over the sill while the ladder is out; the instruments' glow at
// the open side (kept on the hull's parts, so each jet keeps its own) comes up as it opens.
export function doors(ajar, own, hull) {
  const open = between(ajar, ...TIMING.canopy);
  if (own?.rim) own.rim.rotation.x = -CANOPY.open * open;
  if (own?.holder) own.holder.rotation.x = -CANOPY.open * open;
  if (own?.hooks) own.hooks.visible = ajar > TIMING.ladder[1] * 0.8;
  if (hull?.entry) {
    for (const [material, most] of hull.entry) {
      material.opacity = most * open;
      material.visible = material.opacity > 0.003;
    }
  }
}

// What is built round the hull outside while boarding: the instruments' teal-green light spilling
// out over the port rail at the open side of the raised canopy, unseen until it opens.
export function cockpit(g, m, hull) {
  const [x, , z] = THRESHOLD.ship;
  const y = SILL;
  const spill = sign(g, LANDING.x1 - LANDING.x0 + 0.2, LADDER.z1 - LADDER.z0 + 0.3, (pen, w, h) => {
    const r = pen.createRadialGradient(0, h / 2, 0, 0, h / 2, w);
    r.addColorStop(0, 'rgba(180, 195, 188, 0.8)');
    r.addColorStop(1, 'rgba(180, 195, 188, 0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, h);
  }, { x: (LANDING.x0 + LANDING.x1) / 2 + 0.1, y: SILL + 0.006, z, rx: -Math.PI / 2, ppm: 160, transparent: true, additive: true, fog: false });
  spill.material.opacity = 0.35;
  const halo = glow(g, PAL.instruments, 0.8, x - 0.4, y + 0.25, z + 0.3, 0.3);
  const entry = new Map([[spill.material, spill.material.opacity], [halo.material, halo.material.opacity]]);
  for (const material of entry.keys()) {
    material.opacity = 0;
    material.visible = false;
  }
  if (hull) hull.entry = entry;
  return {};
}
