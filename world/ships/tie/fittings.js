// What hangs on the TIE/ln cockpit's faceted lining (21-25, 29, 30): the black triangular glyph
// panels lit red low on both walls, the clusters of red glass canisters with chrome caps in the
// two upper corners and the coiled conduits that run down from them, the ring of dark panes round
// the pilot's head, the round gauge high on each side and the chrome studs by it, the red and pale
// yellow lamps either side of the rear hatch, and Rogue One's column of amber lamps at the right
// edge of the forward view. Each is placed on its plate of the lining (plan.js GLYPHS, CANISTERS,
// PANES, LAMPS, GAUGES, AMBER; kit.js facetAt and onFacet). It adds no lights: the room's red
// practicals are the cockpit's (cockpit.js, plan.js LIGHT).
//
// The plates and their frames are the cockpit's; what is here sits on a plate, inside its frames,
// or stands off it on brackets. All of it is static but the glyphs, which flash while a session
// waits on the owner, and it is merged by material into a few meshes.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     none: it builds into the cockpit's zone
//   build({ zones })       builds into zones.cockpit and returns what idle moves
//   idle(t, own, drive)    every frame aboard
import { THREE, std, canvasTex, glow } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { PAL, batch, surfaces, facetAt, onFacet, shrink, glyphPanel, starPane, onBall } from './kit.js';
import { CY, RI, LINING, REAR, GLYPHS, CANISTERS, PANES, LAMPS, GAUGES, AMBER } from './plan.js';

export const AREAS = [];
export const DOORWAYS = [];

const TAU = Math.PI * 2;

///////////////
// Measurements
///////////////

// The glyph panels: how far each is drawn in from its plate's corners and how far in off the
// plate; and where kit.glyphPanel draws its glyphs on its square (their middle and half sizes, as
// shares of the square) and how far they keep from the panel's edges, in metres.
const PANEL = { keep: 0.05, lift: 0.01 };
const GLYPH = { mid: [0.5, 0.505], half: [0.33, 0.245], margin: 0.015 };
// The canisters: how far in off the plate their axes stand, the gap between them, how far they
// lean their lower ends off the wall, and the caps on their ends (length, and radius at the glass and
// at the end, as shares of a canister's).
const CLUSTER = { lift: 0.095, pitch: 0.074, stagger: 0.022, lean: 0.24, cap: 0.025, capR: 1.13 };
// The conduits: the coil's radius and pitch, the wire's radius, the hose inside the coil, and
// points a turn, and how many faces round the wire and the hose have.
const CONDUIT = { coil: 0.019, pitch: 0.028, wire: 0.0055, hose: 0.016, turn: 12, round: 7, hoseRound: 12 };
// The cutouts in the shared aft bulkhead have dark metal reveals and recessed glazing.
const STEP = Math.PI / 8;
const REVEAL = 0.104;
// How round the bulkhead is: the corners of its cutouts, the roll from its face into them, the
// bends along its sill, and the faces each roll is made of.
const EASE = { corner: 0.035, roll: 0.013, sill: 0.011, faces: 4 };
const LAMP = { r: 0.039, bezel: 0.067, deep: 0.051, halo: 0.21 };
// The gauges: the bezel behind the dial, its depth, and the pale ring.
const DIAL = { bezel: 0.08, deep: 0.022, ring: 0.007 };
// The chrome studs: a stud's radius and the gap between them.
const STUD = { r: 0.014, pitch: 0.042 };
// The amber lamps: a lamp's width and height, and the dark strip they sit in.
const AMBER_LAMP = { w: 0.034, h: 0.03, strip: 0.058 };

///////////////
// Surfaces
///////////////

// The photographed grain these parts wear over the colours they have (wear.js), kept as clean as the
// kit's own: enamel on the bulkhead and the lamp mounts, brushed metal on the caps, trim and wire, and a
// woven sleeve on the hose. `fill` gives each the room's dim light it used to make for itself.
const WORN = { ship: 'tie', room: 'room', ahead: 0, scale: 1, grime: 0.2, chips: 0, relief: 0.1, spread: 0.12, dirt: '#15171A' };
const ENAMEL = { set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], mirror: 0.25 };
const BRUSHED = { set: 'metal', setScale: 0.3, setStrength: [1.3, 1.8, 1.1], mirror: 0.5 };
const GRAIN = {
  bulkhead: { ...ENAMEL, setStrength: [1, 2, 1.4], fill: 3 },
  reveal: ENAMEL,
  mount: ENAMEL,
  rim: { ...BRUSHED, fill: 2 },
  cap: { ...BRUSHED, setScale: 0.2, setStrength: [0.4, 0.4, 0.3], spread: 0.04, mirror: 0.8 },
  wire: { ...BRUSHED, setScale: 0.2, fill: 1.5 },
  hose: { set: 'canvas', setScale: 0.12, setStrength: [0.8, 1.5, 0.6] },
  fluid: { grime: 0, relief: 0, mirror: 0.4, fill: 2 },
};

///////////////
// Placing
///////////////

// onFacet's basis (across, up, normal) is a mirror, which would turn a shape inside out; turned
// once more about its own x it is a true turn, its +x running against `across`, which is toward
// the right hand of someone facing the plate.
const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1);
function on(p, lift = 0, right = 0, high = 0) {
  return onFacet(p, lift, right, high).multiply(FLIP);
}

// A matrix moved by x, y, z and turned about x by rx, about z by rz, inside `m`.
function within(m, x = 0, y = 0, z = 0, rx = 0, rz = 0) {
  const local = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz, 'XYZ')),
    new THREE.Vector3(1, 1, 1),
  );
  return m.clone().multiply(local);
}

// A point's place in a plate's own plane, [u, v]: u to the right hand of someone facing the plate,
// v up.
function flat(p, q) {
  const d = q.clone().sub(p.middle);
  return [-d.dot(p.across), d.dot(p.up)];
}

// A flat polygon (corners going round so that its face looks in) as a fan of triangles, with the
// uv given for each corner.
function face(points, uvs, normal) {
  const position = [];
  const normals = [];
  const uv = [];
  for (let k = 1; k + 1 < points.length; k += 1) {
    for (const i of [0, k, k + 1]) {
      position.push(...points[i].toArray());
      normals.push(normal.x, normal.y, normal.z);
      uv.push(...uvs[i]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

// A closed outline of points (2D or 3D) with each corner turned on a curve that starts `r` short of
// it, or a third of the way along the shorter side there, in `steps` pieces.
function rounded(points, r, steps = 4) {
  return points.flatMap((p, i) => {
    const before = points[(i + points.length - 1) % points.length];
    const after = points[(i + 1) % points.length];
    const d = Math.min(r, p.distanceTo(before) / 3, p.distanceTo(after) / 3);
    const from = p.clone().add(before.clone().sub(p).setLength(d));
    const to = p.clone().add(after.clone().sub(p).setLength(d));
    return Array.from({ length: steps + 1 }, (_, k) => {
      const s = k / steps;
      return from.clone().lerp(p, s).lerp(p.clone().lerp(to, s), s);
    });
  });
}

// A skin of plates and rolls in several materials, its normals smoothed across all of it, so that
// light rolls over a join between two materials as it does over any other edge. `tri` and `quad`
// take corners going round either way and turn them to face along `toward`.
function skin() {
  const at = [];
  const of = [];
  const tri = (a, b, c, material, toward) => {
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.lengthSq() < 1e-16) return;
    for (const p of n.dot(toward) < 0 ? [a, c, b] : [a, b, c]) at.push(p.x, p.y, p.z);
    of.push(material);
  };
  const quad = (a, b, c, d, material, toward) => {
    tri(a, b, c, material, toward);
    tri(a, c, d, material, toward);
  };
  const done = (kit, crease) => {
    const whole = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), crease);
    for (const material of new Set(of)) {
      const part = new THREE.BufferGeometry();
      for (const name of ['position', 'normal']) {
        const { array } = whole.attributes[name];
        part.setAttribute(name, new THREE.Float32BufferAttribute(of.flatMap((m, i) => (m === material ? [...array.subarray(i * 9, i * 9 + 9)] : [])), 3));
      }
      kit.put(part, material, new THREE.Matrix4());
    }
  };
  return { tri, quad, done };
}

// A cylinder standing along its own z (out of a plate), r and h, `segments` round.
function disc(r, h, segments, rBack = r, open = false) {
  return new THREE.CylinderGeometry(r, rBack, h, segments, 1, open).rotateX(Math.PI / 2);
}

// A dome of radius r rising along z off its own plate.
function dome(r, segments, rings) {
  return new THREE.SphereGeometry(r, segments, rings, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
}

///////////////
// Drawings
///////////////

// The six glyph panels side by side on one sheet, three across and two down. Each panel's square
// sits in the middle of a cell two and a half times its size, so a triangle cut round it never
// reaches the next panel's glyphs.
const SHEET = { cols: 3, rows: 2, cell: 640, square: 256 };
function glyphSheet(glowOnly) {
  const { cols, rows, cell, square } = SHEET;
  return canvasTex(cols * cell, rows * cell, (pen, w, h) => {
    pen.fillStyle = glowOnly ? '#000000' : '#07080A';
    pen.fillRect(0, 0, w, h);
    GLYPHS.forEach(({ seed }, i) => {
      pen.save();
      pen.translate((i % cols) * cell + (cell - square) / 2, Math.floor(i / cols) * cell + (cell - square) / 2);
      if (glowOnly) {
        pen.shadowBlur = 13;
        pen.shadowColor = '#777777';
      }
      glyphPanel(pen, square, square, seed, glowOnly ? '#FFFFFF' : '#292A2E', glowOnly);
      pen.restore();
    });
    // Each lit key is brightest along its middle and falls off to its edges, as a moulded lens does.
    if (glowOnly) {
      pen.globalCompositeOperation = 'multiply';
      pen.filter = 'blur(5px)';
      pen.drawImage(pen.canvas, 0, 0);
      pen.filter = 'none';
      pen.globalCompositeOperation = 'source-over';
    }
  });
}

// The two round gauges side by side: a dark face, a pale ring of ticks over three quarters of a
// turn with a red band at its top end, and a pale needle, each at its own reading.
function dials(pen, w, h) {
  pen.fillStyle = '#0B0D10';
  pen.fillRect(0, 0, w, h);
  [0.38, 0.71].forEach((reading, i) => {
    const cx = (i + 0.5) * (w / 2);
    const cy = h / 2;
    const r = h * 0.47;
    const from = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;
    pen.lineCap = 'butt';
    pen.strokeStyle = '#8E2018';
    pen.lineWidth = r * 0.1;
    pen.beginPath();
    pen.arc(cx, cy, r * 0.8, from + sweep * 0.8, from + sweep);
    pen.stroke();
    for (let k = 0; k <= 20; k += 1) {
      const a = from + (sweep * k) / 20;
      const major = k % 5 === 0;
      pen.strokeStyle = '#D9E0E8';
      pen.lineWidth = r * (major ? 0.06 : 0.03);
      pen.beginPath();
      pen.moveTo(cx + Math.cos(a) * r * (major ? 0.62 : 0.7), cy + Math.sin(a) * r * (major ? 0.62 : 0.7));
      pen.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
      pen.stroke();
    }
    const a = from + sweep * reading;
    pen.strokeStyle = '#F2F4F6';
    pen.lineWidth = r * 0.06;
    pen.lineCap = 'round';
    pen.beginPath();
    pen.moveTo(cx - Math.cos(a) * r * 0.15, cy - Math.sin(a) * r * 0.15);
    pen.lineTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78);
    pen.stroke();
    pen.fillStyle = '#2A2F36';
    pen.beginPath();
    pen.arc(cx, cy, r * 0.1, 0, TAU);
    pen.fill();
  });
}

// The four panes' night, two across and two down, each with stars of its own.
const PANE_CELL = 256;
function paneSheet(pen) {
  PANES.forEach((_, i) => {
    pen.save();
    pen.translate((i % 2) * PANE_CELL, Math.floor(i / 2) * PANE_CELL);
    starPane(pen, PANE_CELL, PANE_CELL, i + 3);
    pen.restore();
  });
}

///////////////
// The fittings
///////////////

// The six glyph panels: each its plate drawn in, black, its glyphs cut from the sheet by uv,
// standing on the panel's longest edge (25) and as large as the panel holds them, GLYPH.margin
// clear of its edges.
function glyphPanels(kit, material) {
  const { cols, rows, cell, square } = SHEET;
  GLYPHS.forEach(({ a, b }, i) => {
    const p = facetAt(a, b);
    const corners = shrink(p, PANEL.keep, PANEL.lift);
    const at = corners.map((c) => flat(p, c));
    const fit = largest(at);
    const ox = (i % cols) * cell + cell / 2;
    const oy = Math.floor(i / cols) * cell + cell / 2;
    const k = (GLYPH.half[0] * square) / fit.w;                    // pixels a metre
    const uvs = at.map(([u, v]) => {
      const x = (u - fit.from[0]) * fit.along[0] + (v - fit.from[1]) * fit.along[1] - fit.x;
      const y = (u - fit.from[0]) * fit.rise[0] + (v - fit.from[1]) * fit.rise[1] - fit.y;
      return [(ox + (GLYPH.mid[0] - 0.5) * square + x * k) / (cols * cell), 1 - (oy + (GLYPH.mid[1] - 0.5) * square - y * k) / (rows * cell)];
    });
    kit.put(face(corners, uvs, p.normal), material, new THREE.Matrix4());
  });
}

// The largest box of the glyphs' proportions inside the triangle `at` ([[u, v] x 3], in a plate's
// plane), standing on its longest edge: that edge's start, its direction and the one in to the
// far corner, and the box's middle (x along, y in) and half width.
function largest(at) {
  const sides = at.map((_, k) => Math.hypot(at[(k + 2) % 3][0] - at[(k + 1) % 3][0], at[(k + 2) % 3][1] - at[(k + 1) % 3][1]));
  const top = sides.indexOf(Math.max(...sides));
  let [from, to] = [at[(top + 1) % 3], at[(top + 2) % 3]];
  const apex = at[top];
  const turn = (q, r) => {
    const len = Math.hypot(r[0] - q[0], r[1] - q[1]);
    return [(r[0] - q[0]) / len, (r[1] - q[1]) / len];
  };
  let along = turn(from, to);
  if ((apex[0] - from[0]) * -along[1] + (apex[1] - from[1]) * along[0] < 0) {
    [from, to] = [to, from];
    along = turn(from, to);
  }
  const rise = [-along[1], along[0]];
  const local = (q) => [(q[0] - from[0]) * along[0] + (q[1] - from[1]) * along[1], (q[0] - from[0]) * rise[0] + (q[1] - from[1]) * rise[1]];
  const [long] = local(to);
  const [px, high] = local(apex);
  // Inside the triangle by GLYPH.margin: over the base, and on the inner side of both slopes.
  const slope = (q, r) => (x, y) => ((r[0] - q[0]) * (y - q[1]) - (r[1] - q[1]) * (x - q[0])) / Math.hypot(r[0] - q[0], r[1] - q[1]);
  const left = slope([px, high], [0, 0]);
  const right = slope([long, 0], [px, high]);
  const holds = (x, y, w) => {
    const h = (w * GLYPH.half[1]) / GLYPH.half[0];
    if (y - h < GLYPH.margin) return false;
    return [[x - w, y - h], [x + w, y - h], [x - w, y + h], [x + w, y + h]].every(([cx, cy]) => left(cx, cy) >= GLYPH.margin && right(cx, cy) >= GLYPH.margin);
  };
  let best = { x: long / 2, y: high / 3, w: 0 };
  for (let i = 1; i < 20; i += 1) {
    for (let j = 1; j < 12; j += 1) {
      const x = (long * i) / 20;
      const y = (high * j) / 24;
      let [lo, hi] = [0, long];
      for (let n = 0; n < 24; n += 1) {
        const w = (lo + hi) / 2;
        if (holds(x, y, w)) lo = w;
        else hi = w;
      }
      if (lo > best.w) best = { x, y, w: lo };
    }
  }
  return { from, along, rise, ...best };
}

// A cluster of five red glass canisters with chrome caps, side by side on a two-strap bracket,
// leaning their lower ends off the wall; and from under it the coiled conduit down the wall to
// the plate it goes into.
function canisters(kit, m, cluster) {
  const p = facetAt(cluster.a, cluster.b);
  const frame = on(p);
  const { r, long, count } = cluster;
  const lean = -CLUSTER.lean;
  const axis = (s) => [Math.cos(lean) * s, Math.sin(lean) * s];      // [y, z] along a canister's axis from its middle
  for (let k = 0; k < count; k += 1) {
    const x = (k - (count - 1) / 2) * CLUSTER.pitch;
    const y = (k % 2 ? 1 : -1) * CLUSTER.stagger;
    const own = within(frame, x, y, CLUSTER.lift, lean);
    kit.put(new THREE.CylinderGeometry(r * 0.76, r * 0.76, long, 8, 1, true), m.fluid, own);
    kit.put(new THREE.CylinderGeometry(r, r, long, 12, 1, true), m.glass, own);
    const cap = [[1, -0.19], [1, 0.20], [0.89, 0.63], [0.67, 0.94], [0, 1]]
      .map(([width, height]) => new THREE.Vector2(width * r * CLUSTER.capR, height * CLUSTER.cap));
    for (const end of [-1, 1]) {
      kit.put(new THREE.LatheGeometry(cap, 12), m.cap, within(own, 0, end * long / 2, 0, end < 0 ? Math.PI : 0));
    }
  }
  // The bracket: two straps across behind the canisters, each on two posts from the plate.
  const wide = (count - 1) * CLUSTER.pitch + 2 * r + 0.04;
  for (const s of [-0.07, 0.07]) {
    const [y, z] = axis(s);
    const back = CLUSTER.lift + z - r - 0.008;
    kit.put(roundedBox(wide, 0.03, 0.016, 0.006, 2), m.steel, within(frame, 0, y, back, lean));
    for (const x of [-wide / 2 + 0.03, wide / 2 - 0.03]) kit.put(roundedBox(0.026, 0.026, back, 0.006), m.dark, within(frame, x, y, back / 2));
  }
  // The short U of conduit hangs under the carrier and turns up into its wall socket.
  const [ly, lz] = axis(-(long / 2 + CLUSTER.cap + 0.02));
  const start = new THREE.Vector3(0, ly, CLUSTER.lift + lz).applyMatrix4(frame);
  const side = Math.sign(cluster.b);
  const socket = within(frame, side * -0.17, ly - 0.015, 0.045);
  const end = new THREE.Vector3().setFromMatrixPosition(socket);
  const bend = (x, y, z) => new THREE.Vector3(side * -x, ly - y, z).applyMatrix4(frame);
  const path = new THREE.CatmullRomCurve3([start, bend(0.025, 0.100, 0.125),
    bend(0.103, 0.140, 0.115), bend(0.165, 0.093, 0.077), end], false, 'centripetal');
  coil(kit, m, path);
  kit.put(disc(0.031, 0.029, 10, 0.038), m.steel, socket);
  kit.put(disc(0.026, 0.02, 10), m.steel, within(frame, 0, ly, CLUSTER.lift + lz + 0.01, lean + Math.PI / 2));
}

// A flexible conduit along `path`: a dark hose wound round with a steel wire coil.
function coil(kit, m, path) {
  const long = path.getLength();
  const turns = Math.round(long / CONDUIT.pitch);
  const n = turns * CONDUIT.turn;
  const { normals, binormals } = path.computeFrenetFrames(n, false);
  const wound = [];
  for (let i = 0; i <= n; i += 1) {
    const s = i / n;
    const a = TAU * turns * s;
    wound.push(path.getPointAt(s).addScaledVector(normals[i], CONDUIT.coil * Math.cos(a)).addScaledVector(binormals[i], CONDUIT.coil * Math.sin(a)));
  }
  kit.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wound), n, CONDUIT.wire, CONDUIT.round, false), m.wire, new THREE.Matrix4());
  kit.put(new THREE.TubeGeometry(path, 40, CONDUIT.hose, CONDUIT.hoseRound, false), m.hose, new THREE.Matrix4());
}

// The upper bulkhead carries four recessed apertures in one surround. Its returns meet
// the liner on the outside and the flange of the service cover on the inside.
function bulkhead(kit, night, m) {
  const last = LINING.rings.at(-2);
  const outer = (b) => new THREE.Vector3(...onBall(RI, last, b));
  const inner = (b) => new THREE.Vector3(...onBall(RI, LINING.rings.at(-1), b));
  const wall = skin();
  const ahead = new THREE.Vector3(0, 0, 1);
  const inward = (p) => new THREE.Vector3(0, CY, 0).sub(p);
  const at = (x, y, lift = 0) => {
    const returnDepth = 0.74 * Math.max(0, Math.abs(x) - 0.48);
    return new THREE.Vector3(x, CY + y, -0.997 + 0.148 * y + returnDepth + lift);
  };
  const upperOuter = Array.from({ length: 5 }, (_, k) => outer((2 * k - 4) * STEP));
  const upperInner = Array.from({ length: 4 }, (_, k) => inner((3 - 2 * k) * STEP));
  const outline = [...upperOuter, ...upperInner];
  const lip = outline.map((p, i) => {
    const scale = i < upperOuter.length ? 0.965 : 1.01;
    return new THREE.Vector2(p.x * scale, (p.y - CY) * scale);
  });
  const holes = PANES.map(({ b }) => {
    const sign = -Math.sign(b);
    const slot = Math.abs(b) < 2 * STEP
      ? [[0.053, 0.817], [0.251, 0.764], [0.266, 0.492], [0.064, 0.487]]
      : [[0.314, 0.732], [0.612, 0.577], [0.603, 0.243], [0.338, 0.347]];
    return slot.map(([x, y]) => new THREE.Vector2(sign * x, y));
  });
  // Each cutout's edge with its corners turned, and the way out of the cutout at each of its points.
  const mouths = holes.map((hole) => {
    const middle = hole.reduce((sum, p) => sum.add(p), new THREE.Vector2()).multiplyScalar(0.25);
    const line = rounded(hole, EASE.corner);
    return line.map((p, i) => {
      const along = line[(i + 1) % line.length].clone().sub(line[(i + line.length - 1) % line.length]);
      const out = new THREE.Vector2(along.y, -along.x).normalize();
      if (out.dot(p.clone().sub(middle)) < 0) out.negate();
      return { p, out };
    });
  });
  const cut = mouths.map((mouth) => mouth.map(({ p, out }) => p.clone().addScaledVector(out, EASE.roll)));
  const xy = [...lip, ...cut.flat()].map(({ x, y }) => at(x, y));
  for (const tris of THREE.ShapeUtils.triangulateShape(lip, cut)) {
    wall.tri(...tris.map((i) => xy[i]), m.bulkhead, ahead);
  }
  outline.forEach((point, i) => {
    const next = (i + 1) % outline.length;
    wall.quad(point, outline[next], xy[next], xy[i], m.bulkhead, inward(point));
  });
  holes.forEach((hole, i) => {
    const mouth = hole.map(({ x, y }) => at(x, y));
    const center = mouth.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(0.25);
    const back = mouth.map((point) => point.clone().lerp(center, 0.07).add(new THREE.Vector3(0, 0, -REVEAL)));
    const cell = [(i % 2) * 0.5, 1 - (Math.floor(i / 2) + 1) * 0.5];
    const uv = [[0.02, 0.98], [0.98, 0.98], [0.98, 0.02], [0.02, 0.02]].map(([u, v]) => [cell[0] + u * 0.5, cell[1] + v * 0.5]);
    const facing = back[1].clone().sub(back[0]).cross(back[2].clone().sub(back[0])).normalize();
    kit.put(face(back, uv, facing), night, new THREE.Matrix4());
    // The wall rolls over into the cutout, and the reveal runs on back to the glass.
    const rings = Array.from({ length: EASE.faces + 1 }, (_, n) => {
      const turn = (Math.PI / 2) * (n / EASE.faces);
      return mouths[i].map(({ p, out }) => {
        const over = p.clone().addScaledVector(out, EASE.roll * (1 - Math.sin(turn)));
        return at(over.x, over.y, -EASE.roll * (1 - Math.cos(turn)));
      });
    });
    rings.push(mouths[i].map(({ p }) => at(p.x, p.y).lerp(center, 0.07).add(new THREE.Vector3(0, 0, -REVEAL))));
    for (let n = 1; n < rings.length; n += 1) {
      const turn = (Math.PI / 2) * Math.min(1, (n - 0.5) / EASE.faces);
      mouths[i].forEach(({ out }, j) => {
        const next = (j + 1) % mouths[i].length;
        const toward = new THREE.Vector3(-out.x * Math.sin(turn), -out.y * Math.sin(turn), Math.cos(turn));
        wall.quad(rings[n - 1][j], rings[n - 1][next], rings[n][next], rings[n][j], n > EASE.faces ? m.reveal : m.bulkhead, toward);
      });
    }
  });

  // One curved sill carries the four panes down to the lamp mounts and behind the hatch flange.
  const sill = [[-0.88, 0.10], [-0.74, 0.16], [-0.59, 0.21], [-0.43, 0.275], [-0.28, 0.353],
    [-0.14, 0.401], [0, 0.408], [0.14, 0.401], [0.28, 0.353], [0.43, 0.275], [0.59, 0.21], [0.74, 0.16], [0.88, 0.10]];
  const run = new THREE.SplineCurve(sill.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(48);
  // Its section, [up, out] from the line: a pale lip, the face, and the return under it.
  const [top, brow, chin, under] = [[0.038, 0.004], [0.011, 0.068], [-0.096, 0.081], [-0.140, 0.014]].map((p) => new THREE.Vector2(...p));
  const bends = rounded([top, brow, chin, under], EASE.sill);
  const each = bends.length / 4;
  const section = [top, ...bends.slice(each, 3 * each), under];
  const core = new THREE.Vector2(-0.05, 0);
  for (let j = 1; j < section.length; j += 1) {
    const material = j <= each ? m.rim : j < section.length - 1 ? m.bulkhead : m.reveal;
    const out = section[j - 1].clone().lerp(section[j], 0.5).sub(core);
    const toward = new THREE.Vector3(0, out.x, out.y);
    for (let i = 1; i < run.length; i += 1) {
      const [p, q] = [run[i - 1], run[i]];
      const [s, e] = [section[j - 1], section[j]];
      wall.quad(at(q.x, q.y + s.x, s.y), at(p.x, p.y + s.x, s.y), at(p.x, p.y + e.x, e.y), at(q.x, q.y + e.x, e.y), material, toward);
    }
  }
  for (const [x, y] of [[0.54, 0.196], [0.58, 0.180], [-0.50, 0.212], [-0.56, 0.187]]) {
    const p = at(x, y, 0.081);
    kit.add(dome(0.014, 16, 6), m.cap, p.x, p.y, p.z);
  }

  for (let k = 2; k < 6; k += 1) {
    const start = k * 2 * STEP;
    const end = start + 2 * STEP;
    const mid = outer(start).lerp(outer(end), 0.5);
    wall.quad(outer(start), mid, inner(start + STEP), inner(start - STEP), m.bulkhead, inward(mid));
    wall.quad(mid, outer(end), inner(end + STEP), inner(start + STEP), m.bulkhead, inward(mid));
  }
  wall.done(kit, 0.75);
}

// A lamp's moulded glass: lit from behind, hottest at the crown and deeper in colour toward its rim,
// with a gloss that takes the room's lights.
function lens(color) {
  const crown = canvasTex(4, 64, (pen, w, h) => {
    const fade = pen.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#FFFFFF');
    fade.addColorStop(0.45, '#D8D8D8');
    fade.addColorStop(1, '#6C6C6C');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  });
  const glass = std(new THREE.Color(color).multiplyScalar(0.3), { rough: 0.14, flat: false, emissive: color, ei: 1.05 });
  glass.emissiveMap = crown;
  return glass;
}

// The round lamps either side of the rear hatch, each a domed lens in a dark bezel with a pale
// lip, and a soft glow before it.
function lamps(kit, zone, m) {
  LAMPS.forEach(({ color }, i) => {
    const side = i === 0 ? -1 : 1;
    const x = side * 0.60;
    const frame = new THREE.Matrix4().makeRotationY(-side * 0.57).setPosition(x, CY + 0.009, -0.955);
    const outline = i === 0
      ? [[-0.104, -0.064], [0.052, -0.082], [0.103, -0.022], [0.072, 0.095], [-0.080, 0.060]]
      : [[-0.083, -0.079], [0.082, -0.056], [0.101, 0.049], [0.031, 0.082], [-0.076, 0.052]];
    const shoe = new THREE.Shape(rounded(outline.map(([u, v]) => new THREE.Vector2(u, v)), 0.024));
    const body = new THREE.ExtrudeGeometry(shoe, {
      depth: 0.053, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 3,
    });
    kit.put(body, m.mount, within(frame, 0, -0.008, 0.004, 0, side * 0.15));
    kit.put(roundedBox(0.14, 0.038, 0.021, 0.008, 2), m.rim, within(frame, side * -0.020, -0.05, 0.063, 0, side * 0.12));
    for (const x of [-0.071, 0.072]) kit.put(disc(0.010, 0.009, 6), m.cap, within(frame, x, -0.052, 0.079));
    const frontZ = LAMP.deep + 0.035;
    kit.put(disc(LAMP.bezel, LAMP.deep, 16, LAMP.bezel + 0.008), m.dark, within(frame, 0, 0, frontZ - LAMP.deep / 2));
    kit.put(new THREE.TorusGeometry(LAMP.r + 0.01, 0.006, 4, 16), m.rim, within(frame, 0, 0, frontZ));
    kit.put(dome(LAMP.r, 28, 8), lens(color), within(frame, 0, 0, frontZ - 0.012));
    const front = new THREE.Vector3(0, 0, frontZ + 0.07).applyMatrix4(frame);
    const halo = glow(zone, color, LAMP.halo, front.x, front.y, front.z, 0.55);
    halo.renderOrder = 2;
  });
}

// The round gauge high on each side, in a dark bezel with a pale ring, and the row of chrome studs
// on the plate beside it.
function gauges(kit, material, m) {
  GAUGES.forEach(({ a, b, r, studs }, i) => {
    const frame = within(on(facetAt(a, b)), i === 0 ? -0.036 : 0.036, 0.044, 0.042);
    kit.put(disc(DIAL.bezel, DIAL.deep, 20, DIAL.bezel + 0.006), m.dark, within(frame, 0, 0, DIAL.deep / 2));
    const dial = new THREE.CircleGeometry(r, 48);
    const uv = dial.attributes.uv;
    for (let k = 0; k < uv.count; k += 1) uv.setX(k, (uv.getX(k) + i) / 2);
    kit.put(dial, material, within(frame, 0, 0, DIAL.deep + 0.001));
    kit.put(new THREE.TorusGeometry(r + DIAL.ring / 2, DIAL.ring, 8, 40), m.cap, within(frame, 0, 0, DIAL.deep + 0.002));
    kit.put(disc(0.007, 0.01, 8), m.cap, within(frame, 0, 0, DIAL.deep + 0.005));
    const row = on(facetAt(studs.a, studs.b));
    for (let k = 0; k < studs.count; k += 1) {
      const x = (k - (studs.count - 1) / 2) * STUD.pitch;
      kit.put(disc(STUD.r + 0.007, 0.006, 8), m.dark, within(row, x, 0, 0.003));
      kit.put(dome(STUD.r, 16, 5), m.cap, within(row, x, 0, 0.006));
    }
  });
}

// Rogue One's column of amber lamps at the right edge of the forward view, in a dark strip.
function amber(kit, m) {
  const frame = on(facetAt(AMBER.a, AMBER.b));
  const { count, pitch } = AMBER;
  kit.put(roundedBox(AMBER_LAMP.strip, count * pitch + 0.03, 0.02, 0.008, 2), m.dark, within(frame, 0, 0, 0.01));
  for (let k = 0; k < count; k += 1) {
    kit.put(roundedBox(AMBER_LAMP.w, AMBER_LAMP.h, 0.008, 0.004, 2), m.amber, within(frame, 0, (k - (count - 1) / 2) * pitch, 0.024));
  }
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.cockpit;
  const shared = surfaces();
  const m = {
    fluid: std('#430A13', { rough: 0.2, metal: 0.12, flat: false }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#7B2228', roughness: 0.16, metalness: 0.17, clearcoat: 0.85, clearcoatRoughness: 0.13,
      transparent: true, opacity: 0.69, depthWrite: false,
    }),
    cap: std('#8996A8', { rough: 0.17, metal: 0.8, flat: false }),
    bulkhead: std('#30343B', { rough: 0.55, metal: 0.16, side: THREE.DoubleSide }),
    reveal: std('#13171C', { rough: 0.56, metal: 0.23, side: THREE.DoubleSide }),
    mount: std('#313238', { rough: 0.48, metal: 0.2 }),
    steel: shared.steel,
    dark: shared.console,
    rim: std('#636B76', { rough: 0.38, metal: 0.37 }),
    wire: std('#53565E', { rough: 0.32, metal: 0.30, flat: false }),
    amber: std('#8B4D15', { rough: 0.2, flat: false, emissive: '#8B4D15', ei: 0.9 }),
    hose: std('#121418', { rough: 0.8, metal: 0.1, flat: false }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) wear(m[name], { ...WORN, ...grain });
  const glyphs = new THREE.MeshStandardMaterial({
    name: 'tie-glyphs',
    map: glyphSheet(false),
    emissiveMap: glyphSheet(true),
    emissive: PAL.glyph,
    emissiveIntensity: 1,
    roughness: 0.55,
    metalness: 0.1,
    toneMapped: false,
  });
  // The glyphs stand off their dark face as raised keys, and the face is moulded enamel.
  const keys = canvasTex((SHEET.cols * SHEET.cell) / 2, (SHEET.rows * SHEET.cell) / 2, (pen, w, h) => pen.drawImage(glyphs.emissiveMap.image, 0, 0, w, h));
  glyphs.normalMap = relief(keys.image, { strength: 2.4 });
  keys.dispose();
  wear(glyphs, { ...WORN, ...ENAMEL });
  const night = new THREE.MeshBasicMaterial({
    map: canvasTex(2 * PANE_CELL, 2 * PANE_CELL, paneSheet), color: '#747E8C', side: THREE.DoubleSide, toneMapped: false,
  });
  const face = canvasTex(512, 256, dials);
  const dial = new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: '#FFFFFF', emissiveIntensity: 0.4, roughness: 0.4, metalness: 0.1 });

  const kit = batch();
  glyphPanels(kit, glyphs);
  for (const cluster of CANISTERS) canisters(kit, m, cluster);
  bulkhead(kit, night, m);
  lamps(kit, zone, m);
  gauges(kit, dial, m);
  amber(kit, m);
  kit.done(zone, false);
  return { glyphs };
}

// While a session waits on the owner the glyph panels flash, two quick beats and a rest.
export function idle(t, own, drive = {}) {
  const glyphs = own?.glyphs;
  if (!glyphs) return;
  const beat = (t * 1.4) % 1;
  const level = drive.cloister && (beat < 0.12 || (beat > 0.24 && beat < 0.36)) ? 0.2 : 1;
  if (glyphs.emissiveIntensity !== level) glyphs.emissiveIntensity = level;
}
