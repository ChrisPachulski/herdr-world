// The vestibule: the room at the head of the lift (design.md, "vestibule"), after the E-3's door
// area and the head of its mission cabin (04, 33, 34), the shuttle's floor hatch (23) and the
// station's hatches (21, 22). The pad rises into a square hatch in the floor, edged in white
// fastened panels with blue Velcro squares; its lid, hinged on the port edge, stands open while
// the pad is up and swings shut over the hole once the pad has gone down past the floor. On the
// lid's inner face a small round window, a lever and a WARNING plate. A yellow grab hoop on the
// deck at the hatch's starboard-aft corner, a white step plate at its forward edge.
//
// On the starboard wall, two reading stations shoulder to shoulder (34): a square screen each in a
// light frame with green keypads beside it, a keyboard on a shelf that slides out from under the
// shared carpeted worktop, and a grey seat facing the wall. The aft one is the archivist's seat
// (plan.js ARCHIVIST). The screens page through the catalogue a record at a time, shelfmarks of
// VOL I to V. On the port wall the card catalogue: a steel cabinet of sixty drawers with brass
// pulls, two columns to each volume, a reading lamp and a mug on its top; one drawer pulls out on
// its cards. Cream lining with its fastener rows, two lines of round ceiling lamps (33), green and
// blue status lamps, placards, and aft the ring frame into the archive.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS        the vestibule; the ring frame into the archive
//   build({ zones })          builds into zones.vestibule and returns what idle moves
//   controls                  the archivist's seat; a drawer of the card catalogue
//   idle(t, own, drive, all)  the lid with the lift's pad, the keyboards, the screens, the lamps
//   cockpit(g, m, parts)      nothing outside
import { THREE, std, basic, text, fitFont, canvasTex, glow } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, circle, square, lining, lamp, hitBox, redraw, titled, unit, hash, COLOURS, LAMPS, INK, FACE, VOLUMES } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, ARCHIVIST, F, AXIS, LINING, halfAt } from './plan.js';

export const AREAS = PLAN_AREAS.vestibule;
export const DOORWAYS = PLAN_DOORWAYS.vestibule;

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);
const round = (v) => Math.round(v * 1000) / 1000;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// Measurements
///////////////

const [PX, PZ] = LAYOUT.pad.at;                     // the pad's middle, and the hatch's
const PAD_R = LAYOUT.pad.r;
const HATCH = LAYOUT.hatch;
const ROOM = { z0: LAYOUT.frames[0], z1: LAYOUT.stair.z[0], half: 1.1, high: 2.3 };
// The hatch: the steel flange round the pad's hole out to the square opening, and the white
// fastened edging round that.
const EDGE = { inner: HATCH.half, outer: round(HATCH.half + 0.13), r0: HATCH.corner, r1: round(HATCH.corner + 0.12) };
// The lid on its hinge at the port edge, flush with the floor when shut; open, it stands a little
// past upright against its stop.
const LID = { hinge: HATCH.hinge, half: 0.8, corner: HATCH.corner, thick: 0.06, roll: 0.014, top: F + 0.012, window: 0.075, open: -PI / 2 - 0.05 };
// The reading stations: the lower cabinet's front with the keyboards' slot under the worktop, the
// carpeted worktop, the upper console's raked face with the screen in it, and its carpeted cap.
const ST = LAYOUT.stations;
const DESK = { front: ST.face, nose: round(ST.face + 0.07), face: round(ST.face - 0.15), rake: 0.08, top: ST.top, cap: round(F + 1.4), slot: round(F + 0.625), tray: round(F + 0.66), back: -1.62 };
const STATIONS = ST.seats.map(([x, z], i) => ({ n: i + 1, x, z, z0: round(z - 0.35), z1: round(z + 0.35) }));
const KEYS = { in: -1.21, out: -0.92 };             // the keyboard's shelf, tucked in and slid out
const SCREEN = { size: 0.4, at: 0.31 };             // the screen, and how far up the raked face its middle is
// On a station's raked face, metres right of its middle and up it: the two keypads' top left corners,
// their keys, and the two rotary switches.
const PADS = [{ a: -0.3255, b: 0.502, cols: 4, rows: 12 }, { a: 0.24, b: 0.302, cols: 3, rows: 6 }];
const PAD_KEY = 0.016;
const KNOBS = [[0.272, 0.47], [0.272, 0.39]];
// A keyboard's rows, a key each: how many, and how far in the row starts, in keys.
const KEY_ROWS = [[14, 0], [14, 0.3], [13, 0.5], [12, 0.8], [10, 1.6]];
// The card catalogue: drawers between `low` and `high`, two columns to a volume, under a band of
// volume plates; one drawer (col, row) pulls out.
const CAT = { face: LAYOUT.catalogue.x[0], back: 1.5, z0: 7.15, z1: 8.18, top: LAYOUT.catalogue.top, low: round(F + 0.12), high: round(F + 0.94), cols: 10, rows: 6 };
const DRAWER = { col: 4, row: 2, travel: 0.3, deep: 0.4 };
const DW = (CAT.z1 - CAT.z0) / CAT.cols;
const DH = (CAT.high - CAT.low) / CAT.rows;
const LAMP_AT = { base: [1.27, CAT.top, 7.98], elbow: [1.34, CAT.top + 0.36, 7.86], head: [1.1, CAT.top + 0.44, 7.7] };
const MUG = [0.95, CAT.top, 7.42];

///////////////
// Small makers
///////////////

// The corners [x, z] of a square `half` either side of [cx, cz], its corners rounded to r, going
// round, each with the way the edge faces there [nx, nz].
function rounded(half, r, [cx, cz] = [0, 0], steps = 8) {
  const points = [];
  for (const [sx, sz] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const [ox, oz] = [cx + sx * (half - r), cz + sz * (half - r)];
    const a0 = Math.atan2(sz, sx) - PI / 4;
    for (let i = 0; i <= steps; i += 1) {
      const a = a0 + (PI / 2) * (i / steps);
      points.push([ox + r * Math.cos(a), oz + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
    }
  }
  return points;
}

// One piece through four corners, each lit by its own normal.
function soft(into, corners, normals) {
  const n = cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]));
  for (const k of dot(n, add(normals[0], normals[2])) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...normals[k]);
    into.uv.push(0, 0);
  }
}

// An upright band round a run of corners from y0 to y1, facing away from [cx, cz] (or toward it), lit
// as one smooth curve. `top` and `foot` roll its upper and lower edges to that radius, back over the
// solid it bounds.
function skirt(into, points, y0, y1, [cx, cz], inward = false, { top = 0, foot = 0 } = {}) {
  const profile = [];
  const roll = (r, y, from) => {
    for (let i = 0; i <= 3; i += 1) {
      const a = from + (PI / 2) * (i / 3);
      profile.push([r * (Math.cos(a) - 1), y + r * Math.sin(a), Math.cos(a), Math.sin(a)]);
    }
  };
  if (foot) roll(foot, y0 + foot, -PI / 2);
  else profile.push([0, y0, 1, 0]);
  if (top) roll(top, y1 - top, 0);
  else profile.push([0, y1, 1, 0]);
  const turn = inward ? -1 : 1;
  const facing = points.map(([x, z, nx, nz]) => (nx === undefined ? unit([x - cx, 0, z - cz]) : [nx, 0, nz]));
  const at = (i, [out, y]) => [points[i][0] + facing[i][0] * out * turn, y, points[i][1] + facing[i][2] * out * turn];
  const lit = (i, [, , side, up]) => [facing[i][0] * side * turn, up, facing[i][2] * side * turn];
  points.forEach((_, i) => {
    const j = (i + 1) % points.length;
    for (let k = 0; k < profile.length - 1; k += 1) {
      const [p, q] = [profile[k], profile[k + 1]];
      soft(into, [at(i, p), at(j, p), at(j, q), at(i, q)], [lit(i, p), lit(j, p), lit(j, q), lit(i, q)]);
    }
  });
}

// A geometry of loose triangles laid into a heap about c, its x, y and z along `axes`.
const SQUARE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function pour(into, geometry, c = [0, 0, 0], axes = SQUARE) {
  const [p, n] = [geometry.attributes.position.array, geometry.attributes.normal.array];
  const turned = (list, i) => [0, 1, 2].map((d) => list[i] * axes[0][d] + list[i + 1] * axes[1][d] + list[i + 2] * axes[2][d]);
  for (let i = 0; i < p.length; i += 9) {
    const corners = [0, 3, 6].map((k) => turned(p, i + k));
    if (Math.hypot(...cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]))) < 1e-10) continue;
    corners.forEach((corner, k) => {
      into.position.push(...add(c, corner));
      into.normal.push(...turned(n, i + k * 3));
      into.uv.push(0, 0);
    });
  }
}

// Shapes used many times over are made once.
const cut = new Map();
function once(key, make) {
  if (!cut.has(key)) cut.set(key, make());
  return cut.get(key);
}

// A moulded pad about c: a box of the whole sizes given, every edge and corner rolled to r.
function pad(into, c, size, r, { axes = SQUARE, steps = 2 } = {}) {
  pour(into, once(`pad ${size} ${r} ${steps}`, () => roundedBox(...size, r, steps)), c, axes.map(unit));
}

// A part turned on a lathe about the axis n through c: its profile as [radius, height] from its foot
// up its outside and in over its top.
function turned(into, c, n, profile, sides = 24) {
  const k = unit(n);
  const a = unit(cross(k, Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const shape = once(`turned ${profile.join()} ${sides}`, () => smoothed(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), 0.75));
  pour(into, shape, c, [a, k, cross(a, k)]);
}
const dome = (into, c, n, r = 0.0065, high = 0.0035) => turned(into, c, n, [[r, 0], [r * 0.72, high * 0.75], [0, high]], 7);
// A ring standing `high` off a face, its rim rolled: a lamp's or a window's.
const collar = (into, c, n, r0, r1, high, sides = 32) => turned(into, c, n, [[r1, 0], [r1 - high * 0.05, high * 0.6], [r1 - high * 0.4, high], [r0 + high * 0.35, high], [r0 + high * 0.03, high * 0.6], [r0, 0]], sides);

// A round bar bent smoothly through a run of points.
function tube(into, points, r, { steps = 24, sides = 12 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  pour(into, new THREE.TubeGeometry(curve, steps, r, sides).toNonIndexed());
}

// A flat outline cut `deep` thick, its edges rolled to e, its foot at c and its face along axes[2].
function slab(into, shape, deep, e, c, axes) {
  const made = smoothed(new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * e, curveSegments: 6, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2 }).translate(0, 0, e), 0.7);
  pour(into, made, c, axes);
}
function roundRect(path, half, r) {
  path.absarc(half - r, half - r, r, 0, PI / 2);
  path.absarc(r - half, half - r, r, PI / 2, PI);
  path.absarc(r - half, r - half, r, PI, PI * 1.5);
  path.absarc(half - r, r - half, r, PI * 1.5, TAU);
  path.closePath();
  return path;
}

// A part of a painted region: [s0, t0, s1, t1] from 0 to 1 across it and up it.
const region = ([u0, v0, u1, v1], [s0, t0, s1, t1]) => [u0 + s0 * (u1 - u0), v0 + t0 * (v1 - v0), u0 + s1 * (u1 - u0), v0 + t1 * (v1 - v0)];

// A key about c on its board, its top drawn in, painted all over with its own part of a picture.
function keycap(into, c, u, w, wide, high, up, [u0, v0, u1, v1], draw = 0.0016) {
  const n = cross(u, w);
  const p = (x, y, h) => add(add(add(c, u, x), w, y), n, h);
  const [a, b, i, j] = [wide / 2, high / 2, wide / 2 - draw, high / 2 - draw];
  const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  quad(into, [p(-i, -j, up), p(i, -j, up), p(i, j, up), p(-i, j, up)], n, uvs);
  const [low, top] = [[[-a, -b], [a, -b], [a, b], [-a, b]], [[-i, -j], [i, -j], [i, j], [-i, j]]];
  low.forEach((from, k) => {
    const m = (k + 1) % 4;
    const out = add(add([0, 0, 0], u, from[0] + low[m][0]), w, from[1] + low[m][1]);
    quad(into, [p(...from, 0), p(...low[m], 0), p(...top[m], up), p(...top[k], up)], out, [uvs[k], uvs[m], uvs[m], uvs[k]]);
  });
}

// One triangle facing `facing`, with a colour on its corners when the heap carries colours.
function tri(into, a, b, c, facing, colour = null) {
  let n = unit(cross(sub(b, a), sub(c, a)));
  const out = dot(n, facing) >= 0;
  if (!out) n = n.map((k) => -k);
  for (const p of out ? [a, b, c] : [a, c, b]) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(0, 0);
    if (into.color) into.color.push(...colour);
  }
}

// A flat disc of radius r about c facing n; with r0, a ring from r0 out to r.
function disc(into, c, n, r, { r0 = 0, sides = 28, colour = null } = {}) {
  const k = unit(n);
  const a = unit(cross(k, Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const b = cross(k, a);
  const at = (rad, t) => [0, 1, 2].map((d) => c[d] + rad * (Math.cos(t) * a[d] + Math.sin(t) * b[d]));
  for (let i = 0; i < sides; i += 1) {
    const [t0, t1] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    if (r0 <= 0) {
      tri(into, c, at(r, t0), at(r, t1), k, colour);
    } else {
      tri(into, at(r0, t0), at(r, t0), at(r, t1), k, colour);
      tri(into, at(r0, t0), at(r, t1), at(r0, t1), k, colour);
    }
  }
}

// An open cone from a ring of radius r0 at `from` to one of r1 at `to`, facing out (or in).
function cone(into, from, to, r0, r1, { sides = 28, inward = false, colour = null } = {}) {
  const k = unit(sub(to, from));
  const a = unit(cross(k, Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const b = cross(k, a);
  const at = (c, r, t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * a[d] + Math.sin(t) * b[d]));
  for (let i = 0; i < sides; i += 1) {
    const [t0, t1] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const mid = (t0 + t1) / 2;
    const out = [0, 1, 2].map((d) => (inward ? -1 : 1) * (Math.cos(mid) * a[d] + Math.sin(mid) * b[d]));
    const [p, q, s, u] = [at(from, r0, t0), at(to, r1, t0), at(to, r1, t1), at(from, r0, t1)];
    tri(into, p, q, s, out, colour);
    tri(into, p, s, u, out, colour);
  }
}

// A heap whose corners carry their own colour: every lit lens of the room in one mesh.
function lensBin() {
  return { position: [], normal: [], uv: [], color: [] };
}
function lensMesh(parent, into, name) {
  const geometry = new THREE.BufferGeometry();
  for (const key of ['position', 'normal', 'color']) geometry.setAttribute(key, new THREE.Float32BufferAttribute(into[key], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }));
  made.name = name;
  parent.add(made);
  return made;
}
const rgb = (hex) => new THREE.Color(hex).toArray();

// A point on the lining at height y and along z, on the port (s = 1) or starboard (s = -1) side,
// stood off it by `off`: the point, the lining's inward normal, and the right and up of a viewer
// facing the wall.
function onWall(s, y, z, off = 0.004) {
  const x = s * halfAt(y);
  const n = unit([-x, AXIS - y, 0]);
  const u = [0, 0, s];
  return { c: add([x, y, z], n, off), n, u, v: cross(n, u) };
}

// Uvs laid again over the corners added to a heap since `from`: f(x, y, z) gives each [s, t]
// from 0 to 1 across the region [u0, v0, u1, v1] of a texture.
function remap(into, from, [u0, v0, u1, v1], f) {
  for (let i = from; i < into.uv.length / 2; i += 1) {
    const [s, t] = f(into.position[i * 3], into.position[i * 3 + 1], into.position[i * 3 + 2]);
    into.uv[i * 2] = u0 + s * (u1 - u0);
    into.uv[i * 2 + 1] = v0 + t * (v1 - v0);
  }
}

// A flat piece w by h about c, its right along u and its up along v, its uvs the region given.
function sticker(into, c, u, v, w, h, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
  const p = (s, t) => add(add(c, u, (s * w) / 2), v, (t * h) / 2);
  quad(into, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], cross(u, v), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// Many small drawings on one canvas, so every placard, face and plate of the room draws in one
// call: each is added with its size and its pen, packed in rows tallest first, and given its
// region once the sheet is finished.
function sheet(width = 2048) {
  const items = [];
  return {
    add(w, h, ppm, draw) {
      const item = { pw: Math.max(8, Math.round(w * ppm)), ph: Math.max(8, Math.round(h * ppm)), draw };
      items.push(item);
      return item;
    },
    finish() {
      let [x, y, row] = [0, 0, 0];
      for (const item of [...items].sort((a, b) => b.ph - a.ph)) {
        if (x + item.pw > width) [x, y, row] = [0, y + row + 6, 0];
        Object.assign(item, { px: x, py: y });
        x += item.pw + 6;
        row = Math.max(row, item.ph);
      }
      const height = y + row;
      const texture = canvasTex(width, height, (pen) => {
        for (const item of items) {
          pen.save();
          pen.translate(item.px, item.py);
          pen.beginPath();
          pen.rect(0, 0, item.pw, item.ph);
          pen.clip();
          item.draw(pen, item.pw, item.ph);
          pen.restore();
        }
      });
      for (const item of items) item.uv = [item.px / width, 1 - (item.py + item.ph) / height, (item.px + item.pw) / width, 1 - item.py / height];
      return texture;
    },
  };
}

// A painted surface, lit only by the room.
function printed(texture) {
  return new THREE.MeshStandardMaterial({ map: texture, roughness: 0.66, metalness: 0.05 });
}

///////////////
// Pens
///////////////

const ink = (size, weight = 700) => `${weight} ${Math.round(size)}px ${FACE}`;

function fasteners(pen, points, r, colour = '#A9A69C') {
  for (const [x, y] of points) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
    pen.fillStyle = 'rgba(255,255,255,0.55)';
    pen.beginPath();
    pen.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU);
    pen.fill();
  }
}

// One line of lettering fitted inside a width, never past it.
function fitted(pen, words, x, y, width, size, { colour = '#1C1E21', align = 'center', weight = 700, track = 1 } = {}) {
  const font = fitFont(pen, words, width, Math.round(size), FACE, weight, track);
  text(pen, words, x, y, { font, color: colour, align, track: `${track}px` });
}

// A black placard with white lettering, a line or two, in a thin frame.
function placard(lines, { paper = '#1C1E21', ink: colour = '#F1F0EA', frame = '#8E969E' } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = frame;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = paper;
    pen.fillRect(w * 0.025, h * 0.06, w * 0.95, h * 0.88);
    const row = (h * 0.82) / lines.length;
    lines.forEach((line, i) => fitted(pen, line, w / 2, h * 0.09 + row * (i + 0.74), w * 0.86, row * (i === 0 ? 0.72 : 0.6), { colour, track: 2 }));
  };
}

// Where the edging's fasteners sit, as [x, z] from the hatch's middle.
function edgeHeads() {
  const mid = (EDGE.inner + EDGE.outer) / 2;
  const heads = [];
  for (let i = -7; i <= 7; i += 1) heads.push([i / 10, mid], [i / 10, -mid], [mid, i / 10], [-mid, i / 10]);
  return heads;
}

// The hatch's edging, as the floor's square from above, the forward (+z) edge at the top and port
// on the left: white panels round the opening, their seams and fastener rows, blue Velcro squares
// and a stencil.
function edging(pen, w) {
  const E = EDGE.outer;
  const k = w / (2 * E);
  const X = (x) => (E - x) * k;
  const Y = (z) => (E - z) * k;
  const band = (EDGE.outer - EDGE.inner) * k;
  pen.fillStyle = '#EEEDE7';
  pen.fillRect(0, 0, w, w);
  pen.strokeStyle = '#A29E92';
  pen.lineWidth = 2;
  // Panel seams across the band at each side's thirds, and its inner and outer lines.
  for (const t of [-0.32, 0.32]) {
    pen.beginPath();
    pen.moveTo(X(t), 0);
    pen.lineTo(X(t), band);
    pen.moveTo(X(t), w - band);
    pen.lineTo(X(t), w);
    pen.moveTo(0, Y(t));
    pen.lineTo(band, Y(t));
    pen.moveTo(w - band, Y(t));
    pen.lineTo(w, Y(t));
    pen.stroke();
  }
  pen.strokeRect(band * 0.12, band * 0.12, w - band * 0.24, w - band * 0.24);
  // Fastener rows down the middle of the band.
  const mid = (EDGE.inner + EDGE.outer) / 2;
  fasteners(pen, edgeHeads().map(([x, z]) => [X(x), Y(z)]), w * 0.0065);
  // Blue Velcro squares, a few to a side.
  pen.fillStyle = '#3D6FB6';
  const v = 0.045 * k;
  for (const [x, z] of [[0.55, mid], [-0.15, mid], [0.6, -mid], [-0.55, -mid], [mid, 0.15], [-mid, -0.4], [-mid, 0.45]]) pen.fillRect(X(x) - v / 2, Y(z) - v / 2, v, v);
  // The stencil on the forward band, read walking forward.
  fitted(pen, 'LIFT  HATCH  04', w / 2, Y(mid) + band * 0.18, band * 3.2, band * 0.42, { colour: '#4B4F52' });
}

// The card catalogue's face: sixty drawer fronts in ten columns, two to each volume, a brass
// holder and a card on each, the volume plates over them, and the working drawer's dark slot.
function catalogueFace(pen, w, h) {
  const k = w / (CAT.z1 - CAT.z0);
  const top = CAT.top - 0.04;
  const Y = (y) => (top - y) * k;
  const Z = (z) => (z - CAT.z0) * k;
  pen.fillStyle = '#6E757C';
  pen.fillRect(0, 0, w, h);
  // The band of volume plates.
  for (let v = 0; v < 5; v += 1) {
    const [z0, z1] = [CAT.z0 + v * 2 * DW, CAT.z0 + (v + 1) * 2 * DW];
    const [x, y] = [Z(z0) + 6, Y(top - 0.012)];
    const [pw, ph] = [Z(z1) - Z(z0) - 12, Y(CAT.high + 0.012) - y];
    pen.fillStyle = '#B8893A';
    pen.fillRect(x, y, pw, ph);
    pen.fillStyle = '#1C1E21';
    pen.fillRect(x + 4, y + 4, pw - 8, ph - 8);
    fitted(pen, `VOL ${VOLUMES[v]}`, (Z(z0) + Z(z1)) / 2, Y(CAT.high + 0.034), pw * 0.7, 0.05 * k, { colour: '#F1F0EA', track: 3 });
  }
  // The drawers.
  for (let col = 0; col < CAT.cols; col += 1) {
    for (let row = 0; row < CAT.rows; row += 1) {
      const [x, y, dw, dh] = [Z(CAT.z0 + col * DW) + 3, Y(CAT.high - row * DH) + 3, DW * k - 6, DH * k - 6];
      if (col === DRAWER.col && row === DRAWER.row) {
        pen.fillStyle = '#121518';
        pen.fillRect(x, y, dw, dh);
        continue;
      }
      drawerFront(pen, x, y, dw, dh, col, row);
    }
  }
}

// One drawer's front: its bevel, the brass label holder and the card in it with the range of
// shelfmarks the drawer holds.
function drawerFront(pen, x, y, w, h, col, row) {
  pen.fillStyle = '#C9CDD0';
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#E4E7E9';
  pen.fillRect(x, y, w, h * 0.05);
  pen.fillRect(x, y, w * 0.05, h);
  pen.fillStyle = '#8F959A';
  pen.fillRect(x, y + h * 0.95, w, h * 0.05);
  pen.fillRect(x + w * 0.95, y, w * 0.05, h);
  const [hw, hh] = [w * 0.8, h * 0.3];
  const [hx, hy] = [x + (w - hw) / 2, y + h * 0.12];
  pen.fillStyle = '#B8893A';
  pen.fillRect(hx, hy, hw, hh);
  pen.fillStyle = '#F4EBD6';
  pen.fillRect(hx + hw * 0.06, hy + hh * 0.14, hw * 0.88, hh * 0.72);
  const [from, to] = range(col, row);
  fitted(pen, `${from}-${to}`, x + w / 2, hy + hh * 0.7, hw * 0.82, hh * 0.52, { colour: '#1C1E21', track: 0 });
}

// The shelfmarks a drawer holds: forty records to a drawer, twelve drawers to a volume.
function range(col, row) {
  const d = (col % 2) * CAT.rows + row;
  return [String(d * 40 + 1).padStart(4, '0'), String(d * 40 + 40).padStart(4, '0')];
}

// A reading station's upper console face, as seen from its seat: a grey panel, the screen's light
// frame, a tall green keypad left of the screen and a short one right of it under two rotary
// switches, a strip of lamps' words and small toggles over the screen, the station's plate and
// Velcro squares. `t` is the height up the raked face.
function stationFace(n) {
  return (pen, w, h) => {
    const k = w / 0.7;
    const Y = (t) => h - t * k;
    pen.fillStyle = '#7E858C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#8D949A';
    pen.fillRect(w * 0.015, h * 0.015, w * 0.97, h * 0.97);
    // The dark behind the screen; its frame stands proud round it.
    const s = SCREEN.size * k;
    const [sx, sy] = [(w - s) / 2, Y(SCREEN.at) - s / 2];
    pen.fillStyle = '#1A1D20';
    pen.fillRect(sx, sy, s, s);
    // The keypads.
    const pad = (x, y, cols, rows, size) => {
      pen.fillStyle = '#3A4046';
      pen.fillRect(x - size * 0.3, y - size * 0.3, cols * size * 1.25 + size * 0.35, rows * size * 1.25 + size * 0.35);
      for (let i = 0; i < cols; i += 1) {
        for (let j = 0; j < rows; j += 1) {
          pen.fillStyle = hash(n * 97 + i * 13 + j) > 0.85 ? '#E8D36A' : '#7FD08A';
          pen.fillRect(x + i * size * 1.25, y + j * size * 1.25, size, size);
        }
      }
    };
    const key = PAD_KEY * k;
    for (const { a, b, cols, rows } of PADS) pad((a + 0.35) * k, Y(b), cols, rows, key);
    // Rotary switches and their words, over the short keypad.
    ['PAGE', 'VOL'].forEach((word, i) => {
      const [cx, cy] = [(KNOBS[i][0] + 0.35) * k, Y(KNOBS[i][1])];
      pen.fillStyle = '#25292F';
      pen.beginPath();
      pen.arc(cx, cy, 0.014 * k, 0, TAU);
      pen.fill();
      pen.fillStyle = '#C9CDD0';
      pen.fillRect(cx - 0.002 * k, cy - 0.013 * k, 0.004 * k, 0.012 * k);
      fitted(pen, word, cx, cy + 0.032 * k, 0.07 * k, 0.015 * k, { colour: '#F1F0EA' });
    });
    // The strip over the screen: the lamps' words under them, and a row of small toggles.
    pen.fillStyle = '#C5CACE';
    pen.fillRect(w * 0.05, Y(0.64), w * 0.9, 0.085 * k);
    ['CAT', 'LINK', 'PLATTER'].forEach((word, i) => fitted(pen, word, w * (0.16 + i * 0.12), Y(0.568), 0.09 * k, 0.016 * k, { colour: '#1C1E21' }));
    for (let i = 0; i < 6; i += 1) {
      const x = w * (0.56 + i * 0.06);
      pen.fillStyle = '#25292F';
      pen.fillRect(x, Y(0.625), 0.012 * k, 0.05 * k);
    }
    // The station's plate, and Velcro.
    pen.fillStyle = '#1C1E21';
    pen.fillRect(w * 0.06, Y(0.058), w * 0.34, 0.04 * k);
    fitted(pen, n === 1 ? 'STATION 1  ARCHIVIST' : 'STATION 2  READER', w * 0.23, Y(0.028), w * 0.31, 0.024 * k, { colour: '#F1F0EA', track: 1 });
    pen.fillStyle = '#3D6FB6';
    for (const [u, t] of [[0.82, 0.06], [0.9, 0.63], [0.04, 0.63]]) pen.fillRect(w * u, Y(t), 0.04 * k, 0.04 * k);
  };
}

// The lower cabinet's front under the worktop, seen from the room, forward on the left: grey
// panels with their fastener rows, vents, the keyboards' slots, a plate to each station.
function cabinetFront(pen, w, h) {
  const k = w / (STATIONS[1].z1 - STATIONS[0].z0);
  pen.fillStyle = '#7E858C';
  pen.fillRect(0, 0, w, h);
  for (const st of STATIONS) {
    const x0 = (STATIONS[1].z1 - st.z1) * k;
    const pw = 0.7 * k;
    pen.strokeStyle = '#5E656C';
    pen.lineWidth = 2;
    pen.strokeRect(x0 + 3, 3, pw - 6, h - 6);
    pen.fillStyle = '#121518';
    pen.fillRect(x0 + (pw - 0.5 * k) / 2, 0, 0.5 * k, 0.075 * k);
    const heads = [];
    for (let i = 0; i < 6; i += 1) heads.push([x0 + 0.03 * k, h * (0.25 + i * 0.13)], [x0 + pw - 0.03 * k, h * (0.25 + i * 0.13)]);
    fasteners(pen, heads, 0.006 * k, '#9AA1A7');
    pen.fillStyle = '#4A5056';
    for (let i = 0; i < 7; i += 1) pen.fillRect(x0 + pw * 0.62, h * (0.4 + i * 0.075), pw * 0.28, h * 0.03);
    pen.fillStyle = '#1C1E21';
    pen.fillRect(x0 + pw * 0.12, h * 0.42, pw * 0.36, h * 0.16);
    fitted(pen, `STA ${st.n}  CAT ${st.n === 1 ? 'A' : 'B'}`, x0 + pw * 0.3, h * 0.535, pw * 0.32, h * 0.1, { colour: '#F1F0EA' });
  }
}

// The lift hatch's status panel: three lamps (the pad up, the lid open, moving) over their words.
function statusPanel(pen, w, h) {
  pen.fillStyle = '#D8D1BE';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#7E858C';
  pen.fillRect(w * 0.04, h * 0.08, w * 0.92, h * 0.84);
  pen.fillStyle = '#1C1E21';
  pen.fillRect(w * 0.08, h * 0.13, w * 0.84, h * 0.22);
  fitted(pen, 'LIFT HATCH', w / 2, h * 0.3, w * 0.78, h * 0.16, { colour: '#F1F0EA', track: 3 });
  ['PAD UP', 'LID OPEN', 'MOVING'].forEach((word, i) => fitted(pen, word, w * (0.2 + i * 0.3), h * 0.86, w * 0.26, h * 0.11, { colour: '#F1F0EA' }));
  fasteners(pen, [[w * 0.06, h * 0.5], [w * 0.94, h * 0.5]], h * 0.03);
}

// The step plate's tread from above, its aft edge (the hatch's side) at the bottom.
function stepTread(pen, w, h) {
  pen.fillStyle = '#E9E8E2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9C7BF';
  for (let i = 0; i < 9; i += 1) pen.fillRect(w * (0.06 + i * 0.105), h * 0.12, w * 0.05, h * 0.5);
  fitted(pen, 'STEP', w / 2, h * 0.9, w * 0.4, h * 0.24, { colour: '#6A6E70', track: 4 });
}

///////////////
// The catalogue's records
///////////////

const KIND = { I: 'FLIGHT LOG', II: 'TAPE REEL', III: 'MASTER DISC', IV: 'RACK UNIT', V: 'BOUND VOLUME' };
const SUBJECTS = [
  'Survey of the outer belt', 'Harbour lights, night passage', 'The cold relay, transcripts', 'First landfall, field notes',
  'Northern arc soundings', 'Deep station, crew register', 'The long drift, almanac', 'Signal index, the quiet years',
  'Charts of the narrow sea', 'Manifest, outbound stores', 'Weather of the far moons', 'Registry of lost beacons',
];
const PAGES = 12;

// The k-th record of a volume: its shelfmark, subject, medium, track on the platter and whether
// it is out.
export function record(vol, k) {
  const v = VOLUMES.indexOf(vol);
  const n = 40 * k + 1 + Math.floor(hash(v * 131 + k) * 39);
  const part = 1 + Math.floor(hash(v * 71 + k * 3) * 12);
  return {
    mark: `SP-${vol} ${String(n).padStart(4, '0')}/${String(part).padStart(2, '0')}`,
    subject: SUBJECTS[(v * 5 + k * 7) % SUBJECTS.length],
    kind: KIND[vol],
    track: 100 + Math.floor(hash(v * 13 + k * 17) * 800),
    out: hash(v * 29 + k * 5) > 0.8,
  };
}

// A screen's page: the record in full under the volume's title, and the next four after it.
function page(vol, k, n) {
  return (pen, w, h) => {
    titled(pen, w, h, `CATALOGUE   VOL ${vol}`);
    const r = record(vol, k);
    fitted(pen, r.mark, w * 0.05, h * 0.31, w * 0.9, h * 0.1, { colour: INK.cyan, align: 'left', track: 2 });
    fitted(pen, r.subject, w * 0.05, h * 0.4, w * 0.9, h * 0.062, { colour: INK.caption, align: 'left', weight: 600, track: 0 });
    const rows = [['MEDIUM', r.kind], ['PLATTER', `VOL ${vol}   TRACK ${r.track}`], ['STATUS', r.out ? 'ON LOAN' : 'ON SHELF']];
    rows.forEach(([name, value], i) => {
      const y = h * (0.5 + i * 0.065);
      text(pen, name, w * 0.05, y, { font: ink(h * 0.045), color: INK.dim, track: '1px' });
      fitted(pen, value, w * 0.3, y, w * 0.65, h * 0.05, { colour: name === 'STATUS' ? (r.out ? INK.amber : INK.green) : INK.caption, align: 'left', track: 1 });
    });
    pen.fillStyle = INK.rule;
    pen.fillRect(w * 0.05, h * 0.67, w * 0.9, Math.max(1, h * 0.006));
    for (let i = 1; i <= 4; i += 1) {
      const next = record(vol, (k + i) % PAGES);
      const y = h * (0.67 + i * 0.062);
      fitted(pen, next.mark, w * 0.05, y, w * 0.4, h * 0.042, { colour: INK.cyan, align: 'left', track: 1 });
      fitted(pen, next.subject, w * 0.48, y, w * 0.47, h * 0.042, { colour: INK.dim, align: 'left', weight: 600, track: 0 });
    }
    text(pen, `PAGE ${String(k + 1).padStart(2, '0')} / ${PAGES}    STA ${n}`, w * 0.05, h * 0.97, { font: ink(h * 0.038), color: INK.dim, track: '1px' });
    text(pen, 'SP-09 ARCHIVE', w * 0.95, h * 0.97, { font: ink(h * 0.038), color: INK.dim, align: 'right', track: '1px' });
  };
}

// What each screen shows at a moment: the archivist's pages through the volumes in turn (and the
// open drawer's record while it is out), the reader's through them the other way.
function shown(i, t, focus) {
  const p = Math.floor((t + i * 3.5) / 7);
  if (i === 0 && focus) return { vol: VOLUMES[Math.floor(DRAWER.col / 2)], k: (DRAWER.col % 2) * CAT.rows + DRAWER.row };
  if (i === 0) return { vol: VOLUMES[p % 5], k: Math.floor(p / 5) % PAGES };
  return { vol: VOLUMES[4 - ((p + 2) % 5)], k: (p * 7 + 3) % PAGES };
}

///////////////
// The parts
///////////////

// The room's shell: the lining from the ring frame to the stair's foot, the floor with the hatch's
// square cut out of it, the carpet runner either side of the hatch, the ring frame and its yellow
// sill plate, and the trunk along the crown with a line of round lamps either side of it.
function shell(bins, lens) {
  const { z0, z1 } = ROOM;
  lining(bins.lining, z0, z1, { from: F });
  const w = halfAt(F) + 0.02;
  plate(bins.floor, square(-w, w, z0, z1), F, 1, [rounded(EDGE.outer, EDGE.r1, [PX, PZ])]);
  plate(bins.carpet, square(-0.5, 0.5, z0, PZ - EDGE.outer), F + 0.005);
  plate(bins.carpet, square(-0.5, 0.5, PZ + EDGE.outer, z1), F + 0.005);
  frame(bins.rib, z0);
  cube(bins.rail, 2 * ROOM.half, 0.012, 0.16, 0, F + 0.006, z0);
  // A bead over the seam where the flight deck's lining begins.
  const reach = Math.acos((F - AXIS) / LINING);
  tube(bins.rib, Array.from({ length: 33 }, (_, i) => [LINING * Math.sin(reach * (i / 16 - 1)), AXIS + LINING * Math.cos(reach * (i / 16 - 1)), z1]), 0.014, { steps: 96, sides: 10 });
  const crown = AXIS + LINING;
  cube(bins.surround, 0.2, 0.05, z1 - z0 - 0.3, 0, crown - 0.04, (z0 + z1) / 2, ['+v']);
  for (const z of [5.6, 6.6, 7.6]) {
    cube(bins.dark, 0.13, 0.006, 0.36, 0, crown - 0.066, z);
    for (let i = -5; i <= 5; i += 1) block(bins.panel, [0, crown - 0.071, z + i * 0.032], [[1, 0, 0], [0, 1, 0.7], [0, -0.7, 1]], [0.058, 0.007, 0.0015]);
  }
  for (const s of [-1, 1]) {
    for (const z of [5.55, 6.45, 7.35, 8.15]) {
      const x = s * 0.42;
      const at = [x, AXIS + Math.sqrt(LINING * LINING - x * x), z];
      const n = unit([-x, AXIS - at[1], 0]);
      collar(bins.steel, add(at, n, -0.006), n, 0.074, 0.102, 0.024, 60);
      disc(lens, add(at, n, 0.008), n, 0.075, { sides: 60, colour: rgb(LAMPS.white) });
    }
  }
}

// The ring frame into the archive: a band proud of the lining, filled in below on either side of the
// way through, cut from one plate with every edge rolled.
function frame(into, z) {
  const [outer, inner, foot, deep] = [LINING + 0.02, LINING - 0.12, F - 0.03, 0.12];
  const [reach, open] = [Math.acos((foot - AXIS) / outer), Math.acos(ROOM.half / inner)];
  const shape = new THREE.Shape();
  shape.absarc(0, AXIS, outer, PI / 2 - reach, PI / 2 + reach, false);
  shape.lineTo(-ROOM.half, foot);
  shape.absarc(0, AXIS, inner, PI - open, open, true);
  shape.lineTo(ROOM.half, foot);
  const e = 0.014;
  pour(into, smoothed(new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * e, curveSegments: 64, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2 }).translate(0, 0, z - deep / 2 + e), 0.7));
}

// The hatch round the pad's hole: the white fastened edging (painted on the room's sheet), the
// steel flange inside it and its collar down to the shaft, the lid's hinge leaves, the grab hoop
// and the step plate.
function hatch(bins, art, later) {
  const centre = [PX, PZ];
  const outer = rounded(EDGE.outer, EDGE.r1, centre);
  const inner = rounded(EDGE.inner, EDGE.r0, centre);
  const hole = circle(PAD_R + 0.008, 48, centre);
  const top = F + 0.018;
  const lip = 0.01;
  const paint = art.add(2 * EDGE.outer, 2 * EDGE.outer, 400, edging);
  later.push(() => {
    const from = bins.decal.position.length / 3;
    plate(bins.decal, rounded(EDGE.outer - lip, EDGE.r1 - lip, centre), top, 1, [rounded(EDGE.inner + lip, EDGE.r0 + lip, centre)]);
    remap(bins.decal, from, paint.uv, (x, y, z) => [(EDGE.outer - (x - PX)) / (2 * EDGE.outer), (z - PZ + EDGE.outer) / (2 * EDGE.outer)]);
  });
  skirt(bins.white, outer, F, top, centre, false, { top: lip });
  skirt(bins.white, inner, F + 0.003, top, centre, true, { top: lip });
  for (const [x, z] of edgeHeads()) dome(bins.steel, [PX + x, top, PZ + z], [0, 1, 0]);
  plate(bins.panel, inner, F + 0.003, 1, [hole]);
  plate(bins.dark, outer, F - 0.06, -1, [hole]);
  skirt(bins.white, hole, F - 0.06, F + 0.003, centre, true);
  skirt(bins.white, circle(LAYOUT.shaft.r, 48, centre), F - 0.14, F - 0.055, centre, true);
  plate(bins.dark, circle(PAD_R + 0.03, 48, centre), F + 0.0045, 1, [hole]);
  // The lid's hinge leaves on the port edge.
  for (const dz of [-0.6, 0, 0.6]) cube(bins.steel, 0.08, 0.012, 0.2, LID.hinge + 0.07, top + 0.006, PZ + dz);
  // The grab hoop on the deck, along z, and its feet.
  const [gx, gz] = HATCH.grab;
  const hoop = [[gx, top, gz - 0.11]];
  for (let i = 0; i <= 10; i += 1) {
    const a = PI - (PI * i) / 10;
    hoop.push([gx, top + 0.1 + 0.1 * Math.sin(a), gz + 0.11 * Math.cos(a)]);
  }
  hoop.push([gx, top, gz + 0.11]);
  tube(bins.rail, hoop, 0.017, { steps: 24, sides: 12 });
  for (const s of [-1, 1]) turned(bins.steel, [gx, top, gz + s * 0.11], [0, 1, 0], [[0.034, 0], [0.034, 0.007], [0.03, 0.011], [0.022, 0.013], [0.0165, 0.02]], 24);
  // The step plate at the forward edge, its yellow nosing on the hatch's side.
  const sz = PZ + EDGE.outer + 0.14;
  cube(bins.white, 0.5, 0.03, 0.24, 0.1, F + 0.015, sz, ['+v']);
  cube(bins.rail, 0.5, 0.032, 0.03, 0.1, F + 0.016, sz - 0.12);
  const tread = art.add(0.46, 0.2, 300, stepTread);
  later.push(() => sticker(bins.decal, [0.1, F + 0.0305, sz + 0.01], [-1, 0, 0], [0, 0, 1], 0.46, 0.2, tread.uv));
  for (let i = 0; i < 9; i += 1) cube(bins.surround, 0.023, 0.005, 0.1, 0.1 - (0.105 * i - 0.415) * 0.46, F + 0.0325, sz + 0.036, ['-v']);
}

// The lid on its hinge: both faces painted (the inner face grey with its fasteners and the LATCH
// ring round the lever's boss, the outer white with its stencil), the window through it, the
// lever, the hinge's knuckles, and the WARNING plate (22).
function lid(zone, mats) {
  const group = new THREE.Group();
  group.position.set(LID.hinge, LID.top - LID.thick / 2, PZ);
  zone.add(group);
  const L = LID.half * 2;
  const t = LID.thick / 2;
  const mid = [-LID.half, 0];
  const outline = rounded(LID.half, LID.corner, mid);
  const bore = circle(LID.window, 40, mid);
  const into = { face: bin(), white: bin(), steel: bin(), dark: bin(), glass: bin() };
  const face = rounded(LID.half - LID.roll, LID.corner - LID.roll, mid);
  plate(into.face, face, t, 1, [bore]);
  remap(into.face, 0, [0.5, 0, 1, 1], (x, y, z) => [-x / L, (z + LID.half) / L]);
  const under = into.face.position.length / 3;
  plate(into.face, face, -t, -1, [bore]);
  remap(into.face, under, [0, 0, 0.5, 1], (x, y, z) => [(z + LID.half) / L, -x / L]);
  skirt(into.white, outline, -t, t, mid, false, { top: LID.roll, foot: LID.roll });
  skirt(into.dark, bore, -t, t, mid, true);
  for (const s of [-1, 1]) {
    collar(into.steel, [mid[0], s * t, 0], [0, s, 0], LID.window, 0.1, 0.009, 32);
    disc(into.glass, [mid[0], s * 0.006, 0], [0, s, 0], LID.window, { sides: 40 });
  }
  // The fastener heads round the inner face, where they are painted.
  for (let i = 0; i <= 14; i += 1) {
    const a = 0.1 + (i / 14) * (L - 0.2);
    for (const [z, x] of [[a, 0.035], [a, L - 0.035], [0.035, a], [L - 0.035, a]]) dome(into.steel, [x - L, -t, z - LID.half], [0, -1, 0], 0.0085, 0.0045);
  }
  // The hinge's knuckles along the port edge.
  for (const dz of [-0.6, 0, 0.6]) rod(into.steel, [0, 0, dz - 0.1], [0, 0, dz + 0.1], 0.03, 20);
  // The lever on the inner face: a boss, an arm 0.25 m along the face, a grip standing off it.
  const boss = [-1.3, -t, -0.32];
  turned(into.steel, boss, [0, -1, 0], [[0.047, 0], [0.047, 0.024], [0.043, 0.032], [0.034, 0.036], [0, 0.037]], 28);
  rod(into.steel, add(boss, [0, -0.026, 0]), add(boss, [0, -0.026, 0.25]), 0.013, 14);
  turned(into.dark, add(boss, [0, -0.01, 0.25]), [0, -1, 0], [[0, 0], [0.017, 0.002], [0.02, 0.01], [0.018, 0.05], [0.021, 0.09], [0.019, 0.104], [0.012, 0.11], [0, 0.112]], 20);
  // The pressure valve low on the inner face (22): a chrome body, its dark dial and a tee handle;
  // and the grab handle the lid is pulled shut by.
  const valve = [-0.36, -t, -0.42];
  turned(into.steel, valve, [0, -1, 0], [[0.056, 0], [0.056, 0.008], [0.05, 0.013], [0.05, 0.053], [0.048, 0.059], [0.044, 0.0605], [0.041, 0.059]], 28);
  disc(into.dark, add(valve, [0, -0.0585, 0]), [0, -1, 0], 0.042, { sides: 28 });
  rod(into.steel, add(valve, [0, -0.06, 0]), add(valve, [0, -0.09, 0]), 0.01, 12);
  pad(into.steel, add(valve, [0, -0.09, 0]), [0.09, 0.018, 0.018], 0.0085);
  tube(into.steel, [[-0.5, -t, 0.2], [-0.5, -t - 0.045, 0.207], [-0.5, -t - 0.065, 0.235], [-0.5, -t - 0.065, 0.465], [-0.5, -t - 0.045, 0.493], [-0.5, -t, 0.5]], 0.012, { steps: 30, sides: 14 });
  for (const z of [0.2, 0.5]) turned(into.steel, [-0.5, -t, z], [0, -1, 0], [[0.026, 0], [0.026, 0.004], [0.022, 0.007], [0.012, 0.008]], 20);
  // A flush pull on the outer face, at the far edge.
  cube(into.dark, 0.05, 0.006, 0.18, -L + 0.12, t + 0.003, 0);
  pad(into.dark, [-1.16, -t, 0.03], [0.108, 0.013, 0.288], 0.004);
  meshes(group, into, { ...mats, face: printed(canvasTex(1280, 640, lidFaces)) }, 'lid');
  // The WARNING plate over the window on the inner face, read with the lid standing open.
  const warn = bin();
  sticker(warn, [-1.16, -t - 0.0068, 0.03], [0, 0, 1], [-1, 0, 0], 0.28, 0.1);
  mesh(group, warn, printed(canvasTex(420, 150, warningPlate)), 'sp-lid-warning');
  return group;
}

// The lid's two faces on one canvas: the inner face (left half, the far edge up as it stands
// open) and the outer face (right half, forward up as it lies shut).
function lidFaces(pen) {
  const s = 640;
  const k = s / (LID.half * 2);
  pen.fillStyle = '#8A9096';
  pen.fillRect(0, 0, s, s);
  pen.strokeStyle = '#6A7076';
  pen.lineWidth = 4;
  pen.strokeRect(0.06 * k, 0.06 * k, s - 0.12 * k, s - 0.12 * k);
  const ring = [];
  for (let i = 0; i <= 14; i += 1) {
    const a = 0.1 * k + (i / 14) * (s - 0.2 * k);
    ring.push([a, 0.035 * k], [a, s - 0.035 * k], [0.035 * k, a], [s - 0.035 * k, a]);
  }
  fasteners(pen, ring, 0.009 * k, '#B4B8BC');
  // LATCH and UNLATCH round the lever's boss (1.3 m from the hinge, 0.32 m aft of the middle).
  const [bx, by] = [(-0.32 + LID.half) * k, (LID.half * 2 - 1.3) * k];
  pen.fillStyle = '#E8E9EA';
  pen.beginPath();
  pen.arc(bx, by, 0.09 * k, 0, TAU);
  pen.fill();
  pen.fillStyle = '#5A6066';
  pen.beginPath();
  pen.arc(bx, by, 0.05 * k, 0, TAU);
  pen.fill();
  fitted(pen, 'LATCH', bx, by + 0.083 * k, 0.08 * k, 0.024 * k, { colour: '#1C1E21', track: 0 });
  fitted(pen, 'UNLATCH', bx, by - 0.062 * k, 0.1 * k, 0.024 * k, { colour: '#1C1E21', track: 0 });
  pen.fillStyle = '#3D6FB6';
  for (const [u, v] of [[0.8, 0.3], [0.2, 0.75], [0.8, 0.82]]) pen.fillRect(u * s, v * s, 0.045 * k, 0.045 * k);
  pen.fillStyle = '#1C1E21';
  pen.fillRect(s * 0.56, s * 0.62, s * 0.32, s * 0.06);
  fitted(pen, 'SP-09  HATCH 04', s * 0.72, s * 0.665, s * 0.29, s * 0.04, { colour: '#F1F0EA' });
  pen.save();
  pen.translate(s, 0);
  pen.fillStyle = '#ECEBE5';
  pen.fillRect(0, 0, s, s);
  pen.strokeStyle = '#A29E92';
  pen.lineWidth = 3;
  pen.strokeRect(0.08 * k, 0.08 * k, s - 0.16 * k, s - 0.16 * k);
  fasteners(pen, ring, 0.009 * k);
  fitted(pen, 'LIFT HATCH', s / 2, s * 0.3, s * 0.6, s * 0.09, { colour: '#3A3E42', track: 6 });
  fitted(pen, 'KEEP CLEAR WHILE THE LIFT RUNS', s / 2, s * 0.76, s * 0.7, s * 0.045, { colour: '#3A3E42', track: 2 });
  pen.fillStyle = '#3D6FB6';
  for (const [u, v] of [[0.15, 0.15], [0.8, 0.12], [0.18, 0.84], [0.82, 0.86]]) pen.fillRect(u * s, v * s, 0.045 * k, 0.045 * k);
  pen.restore();
}

// The WARNING plate (22): yellow, black-edged, its word and its small print.
function warningPlate(pen, w, h) {
  pen.fillStyle = '#1C1E21';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E7B416';
  pen.fillRect(w * 0.025, h * 0.06, w * 0.95, h * 0.88);
  pen.fillStyle = '#1C1E21';
  for (const [x, y, sx] of [[0.04, 0.1, 1], [0.96, 0.1, -1]]) {
    pen.beginPath();
    pen.moveTo(w * x, h * y);
    pen.lineTo(w * (x + sx * 0.06), h * y);
    pen.lineTo(w * x, h * (y + 0.16));
    pen.fill();
  }
  fitted(pen, 'WARNING', w / 2, h * 0.38, w * 0.6, h * 0.25, { colour: '#1C1E21', track: 3 });
  fitted(pen, 'LID SHUTS WHEN THE LIFT GOES DOWN.', w / 2, h * 0.62, w * 0.88, h * 0.14, { colour: '#1C1E21', weight: 600, track: 0 });
  fitted(pen, 'KEEP HANDS CLEAR OF THE HINGE.', w / 2, h * 0.82, w * 0.88, h * 0.14, { colour: '#1C1E21', weight: 600, track: 0 });
}

// The two reading stations: the lower cabinet with the keyboards' slots, the carpeted worktop,
// the raked upper console with its screens, frames and lamps, the carpeted cap, the seats, and
// the keyboards on their shelves.
function stations(zone, bins, lens, art, later, mats, own) {
  const [z0, z1] = [STATIONS[0].z0, STATIONS[1].z1];
  const mid = (z0 + z1) / 2;
  const long = z1 - z0;
  // The lower cabinet, its recessed kick, and its front painted.
  const low = F + 0.08;
  const high = DESK.slot + 0.075;
  cube(bins.panel, DESK.front - DESK.back, DESK.slot - low, long, (DESK.front + DESK.back) / 2, (DESK.slot + low) / 2, mid, ['+u']);
  cube(bins.dark, 0.05, 0.08, long, DESK.front - 0.06, F + 0.04, mid);
  cube(bins.dark, DESK.front - DESK.back, 0.004, long, (DESK.front + DESK.back) / 2, high - 0.005, mid);
  const front = art.add(long, high - low, 300, cabinetFront);
  later.push(() => sticker(bins.decal, [DESK.front + 0.001, (high + low) / 2, mid], [0, 0, -1], [0, 1, 0], long, high - low, front.uv));
  // The worktop, its nosing and its carpet.
  cube(bins.panel, DESK.nose - DESK.face, 0.05, long, (DESK.nose + DESK.face) / 2, DESK.top - 0.025, mid);
  pad(bins.surround, [DESK.nose, DESK.top - 0.026, mid], [0.022, 0.057, long + 0.01], 0.0105, { steps: 3 });
  // The cabinet's fastener heads and its vents' louvres, where its front is painted.
  for (const st of STATIONS) {
    const y = (part) => high - part * (high - low);
    for (let i = 0; i < 6; i += 1) for (const dz of [0.03, 0.67]) dome(bins.steel, [DESK.front + 0.001, y(0.25 + i * 0.13), st.z1 - dz], [1, 0, 0]);
    for (let i = 0; i < 7; i += 1) block(bins.panel, [DESK.front + 0.003, y(0.4 + i * 0.075), st.z1 - 0.532], [[0, 0, 1], [0.6, 1, 0], [1, -0.6, 0]], [0.1, 0.006, 0.0015]);
  }
  plate(bins.carpet, square(DESK.face, DESK.nose - 0.01, z0, z1), DESK.top + 0.001);
  // The upper console: its raked face (painted), its sides back to the wall, its cap and carpet.
  const v = unit([-DESK.rake, DESK.cap - DESK.top, 0]);
  const u = [0, 0, -1];
  const n = cross(u, v);
  const slant = Math.hypot(DESK.rake, DESK.cap - DESK.top);
  for (const [s, z] of [[-1, z0], [1, z1]]) {
    quad(bins.panel, [[DESK.face, DESK.top, z], [DESK.back, DESK.top, z], [DESK.back, DESK.cap, z], [DESK.face - DESK.rake, DESK.cap, z]], [0, 0, s]);
  }
  // The console's raked edges, and the joint between the two stations.
  for (const [z, r] of [[z0, 0.008], [mid, 0.004], [z1, 0.008]]) rod(bins.panel, [DESK.face, DESK.top, z], [DESK.face - DESK.rake, DESK.cap, z], r, 10);
  const capFront = DESK.face - DESK.rake + 0.02;
  cube(bins.panel, capFront - DESK.back, 0.04, long + 0.02, (capFront + DESK.back) / 2, DESK.cap + 0.02, mid);
  plate(bins.carpet, square(-1.56, capFront - 0.005, z0 - 0.005, z1 + 0.005), DESK.cap + 0.041);
  own.screens = [];
  own.keys = [];
  for (const st of STATIONS) {
    const at = (a, b, d = 0) => add(add(add([DESK.face, DESK.top, st.z], u, a), v, b), n, d);
    const paint = art.add(0.7, slant, 1000, stationFace(st.n));
    later.push(() => sticker(bins.decal, at(0, slant / 2, 0.001), u, v, 0.7, slant, paint.uv));
    // The screen's frame standing proud round it, and the screen.
    const around = roundRect(new THREE.Shape(), SCREEN.size / 2 + 0.03, 0.03);
    around.holes.push(roundRect(new THREE.Path(), SCREEN.size / 2 - 0.001, 0.014));
    slab(bins.white, around, 0.024, 0.006, at(0, SCREEN.at), [u, v, n]);
    // The keypads' keys, the rotary switches with their pointers, and the toggles.
    const spot = (a, b, w, h) => region(paint.uv, [(a + 0.35) / 0.7, b / slant, (a + w + 0.35) / 0.7, (b + h) / slant]);
    later.push(() => {
      for (const { a, b, cols, rows } of PADS) for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
        const [ka, kb] = [a + i * 0.02, b - j * 0.02 - PAD_KEY];
        keycap(bins.decal, at(ka + PAD_KEY / 2, kb + PAD_KEY / 2, 0.001), u, v, PAD_KEY, PAD_KEY, 0.006, spot(ka + 0.002, kb + 0.002, PAD_KEY - 0.004, PAD_KEY - 0.004));
      }
    });
    for (const [a, b] of KNOBS) {
      turned(bins.dark, at(a, b, 0.001), n, [[0.016, 0], [0.016, 0.003], [0.0135, 0.005], [0.0125, 0.015], [0.0105, 0.017], [0, 0.0175]], 20);
      block(bins.white, at(a, b + 0.006, 0.0185), [u, v, n], [0.0012, 0.006, 0.001]);
    }
    for (let i = 0; i < 6; i += 1) {
      const [a, b] = [0.7 * (0.56 + i * 0.06) - 0.344, 0.6];
      turned(bins.steel, at(a, b, 0.001), n, [[0.0065, 0], [0.005, 0.005], [0, 0.005]], 8);
      const tip = i % 2 ? -0.008 : 0.008;
      rod(bins.steel, at(a, b, 0.004), at(a, b + tip, 0.018), 0.0025, 6);
      dome(bins.steel, at(a, b + tip, 0.018), n, 0.0036, 0.003);
    }
    const now = shown(st.n - 1, 0, false);
    const glass = bin();
    sticker(glass, at(0, SCREEN.at, 0.004), u, v, SCREEN.size, SCREEN.size);
    const screen = mesh(zone, glass, new THREE.MeshBasicMaterial({ map: canvasTex(400, 400, page(now.vol, now.k, st.n)), toneMapped: false, fog: false }), `sp-vestibule-screen-${st.n}`);
    own.screens.push({ mesh: screen, key: `${now.vol}:${now.k}` });
    // The lamps over the screen, over their words: CAT green, LINK blue, PLATTER green.
    [LAMPS.green, LAMPS.blue, LAMPS.green].forEach((c, i) => {
      const a = 0.7 * (0.16 + i * 0.12) - 0.35;
      collar(bins.steel, at(a, 0.605, 0.001), n, 0.0095, 0.0135, 0.005, 14);
      disc(lens, at(a, 0.605, 0.004), n, 0.01, { sides: 20, colour: rgb(c) });
    });
    chair(bins, st.x, st.z, st.n === 1 ? 0 : 0.3, st.n === 1);
    // The keyboard on its shelf.
    const group = new THREE.Group();
    group.position.set(KEYS.in, DESK.tray, st.z);
    zone.add(group);
    const tray = { panel: bin(), dark: bin(), white: bin(), keys: bin() };
    cube(tray.panel, 0.3, 0.014, 0.5, 0, 0, 0);
    pad(tray.dark, [0.15, 0.008, 0], [0.018, 0.031, 0.502], 0.0085, { steps: 1 });
    cube(tray.white, 0.16, 0.024, 0.44, 0.03, 0.019, 0, ['+v']);
    sticker(tray.keys, [0.03, 0.0312, 0], [0, 0, -1], [-1, 0, 0], 0.44, 0.16, own.keysUV);
    for (const [x, y, w, h] of keyRects()) keycap(tray.keys, [0.11 - (y + h / 2) / 1000, 0.0312, 0.22 - (x + w / 2) / 1000], [0, 0, -1], [-1, 0, 0], w / 1000, h / 1000, 0.007, region(own.keysUV, [(x + 1) / 440, 1 - (y + h - 5) / 160, (x + w - 1) / 440, 1 - (y + 1) / 160]), 0.0025);
    meshes(group, tray, { ...mats, keys: own.moving }, `keys-${st.n}`);
    own.keys.push({ group, out: null });
  }
  // Left on the reader's cap (34): a headset and a catalogue binder.
  const capY = DESK.cap + 0.041;
  const [hx, hz] = [-1.38, 8.15];
  for (const s of [-1, 1]) {
    turned(bins.harness, [hx, capY, hz + s * 0.085], [0, 1, 0], [[0.036, 0], [0.042, 0.005], [0.042, 0.016], [0.037, 0.02], [0.037, 0.026], [0.032, 0.034], [0.02, 0.037], [0, 0.038]], 20);
  }
  const band = [];
  for (let i = 0; i <= 8; i += 1) band.push([hx + 0.09 * Math.sin((PI * i) / 8), capY + 0.02, hz - 0.085 * Math.cos((PI * i) / 8)]);
  tube(bins.steel, band, 0.008, { steps: 24, sides: 10 });
  rod(bins.harness, [hx, capY + 0.03, hz + 0.085], [hx + 0.11, capY + 0.03, hz + 0.13], 0.005, 5);
  const [bx, bz] = [-1.355, 7.85];
  cube(bins.velcro, 0.17, 0.005, 0.26, bx, capY + 0.003, bz);
  cube(bins.white, 0.16, 0.026, 0.25, bx + 0.004, capY + 0.018, bz);
  cube(bins.velcro, 0.17, 0.005, 0.26, bx, capY + 0.033, bz);
  cube(bins.velcro, 0.012, 0.036, 0.26, bx + 0.085, capY + 0.018, bz);
}

// A grey seat on its track, facing -x (34), turned `turn` about its pedestal: the pedestal, the
// pan, the back leaning back with its lighter shell behind, a lighter cloth face on pan and back, the
// headrest on two posts with the black strap down its front, the arms with their black pads.
function chair(bins, sx, sz, turn = 0, belt = false) {
  const marks = Object.fromEntries(Object.entries(bins).map(([name, heap]) => [name, heap.position.length]));
  const x = sx - 0.05;
  for (const dz of [-0.14, 0.14]) cube(bins.steel, 0.56, 0.025, 0.04, x + 0.02, F + 0.0125, sz + dz);
  cube(bins.dark, 0.34, 0.07, 0.34, x + 0.02, F + 0.06, sz);
  turned(bins.steel, [x + 0.02, F + 0.092, sz], [0, 1, 0], [[0.075, 0], [0.072, 0.012], [0.052, 0.022], [0.045, 0.034], [0.045, 0.27]], 28);
  pad(bins.dark, [x, F + 0.385, sz], [0.46, 0.05, 0.46], 0.018);
  // Pan, back and headrest are each one moulded cushion, with a lighter pad let into its face.
  pad(bins.seat, [x - 0.016, F + 0.45, sz], [0.502, 0.084, 0.5], 0.041, { steps: 3 });
  pad(bins.pad, [x - 0.01, F + 0.487, sz], [0.38, 0.026, 0.34], 0.0125);
  const lean = unit([0.08, 1, 0]);
  const axes = [unit([1, -0.08, 0]), lean, [0, 0, 1]];
  const back = [x + 0.27, F + 0.74, sz];
  pad(bins.seat, add(back, lean, 0.01), [0.1, 0.52, 0.48], 0.045, { axes, steps: 3 });
  pad(bins.panel, [x + 0.322, F + 0.72, sz], [0.026, 0.45, 0.43], 0.012, { axes });
  pad(bins.pad, add(back, axes[0], -0.046), [0.026, 0.4, 0.3], 0.0125, { axes });
  // The headrest (34): a broad pad, the strap down its front.
  const head = [x + 0.3, F + 1.17, sz];
  const [hu, hv] = [0.05, 0.1];
  pad(bins.seat, head, [0.1, 0.3, 0.42], 0.047, { axes, steps: 3 });
  pad(bins.pad, add(head, axes[0], -0.046), [0.022, 0.2, 0.3], 0.0105, { axes });
  pad(bins.harness, add(head, axes[0], -hu - 0.006), [0.012, 2 * hv + 0.07, 0.08], 0.005, { axes, steps: 1 });
  for (const dz of [-0.08, 0.08]) rod(bins.steel, [x + 0.3, F + 0.97, sz + dz], [x + 0.3, F + 1.05, sz + dz], 0.008, 12);
  for (const s of [-1, 1]) {
    pad(bins.seat, [x + 0.02, F + 0.66, sz + s * 0.27], [0.36, 0.05, 0.07], 0.022);
    pad(bins.harness, [x, F + 0.686, sz + s * 0.27], [0.3, 0.02, 0.074], 0.0095, { steps: 1 });
    rod(bins.steel, [x + 0.12, F + 0.48, sz + s * 0.27], [x + 0.12, F + 0.637, sz + s * 0.27], 0.015, 14);
  }
  // The archivist's lap belt: two black straps over the pan from the arms' pivots to a buckle.
  if (belt) {
    for (const s of [-1, 1]) {
      pad(bins.harness, [x + 0.02, F + 0.5, sz + s * 0.2], [0.32, 0.012, 0.055], 0.005, { steps: 1 });
    }
    pad(bins.steel, [x - 0.14, F + 0.508, sz], [0.06, 0.014, 0.08], 0.005, { steps: 1 });
  }
  if (turn) spin(bins, marks, [x + 0.02, sz], turn);
}

// The corners laid in each heap since `marks`, turned by `a` about the upright through [cx, cz].
function spin(bins, marks, [cx, cz], a) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  for (const [name, heap] of Object.entries(bins)) {
    for (let i = marks[name]; i < heap.position.length; i += 3) {
      const [x, z] = [heap.position[i] - cx, heap.position[i + 2] - cz];
      heap.position[i] = cx + x * c + z * s;
      heap.position[i + 2] = cz - x * s + z * c;
      const [nx, nz] = [heap.normal[i], heap.normal[i + 2]];
      heap.normal[i] = nx * c + nz * s;
      heap.normal[i + 2] = -nx * s + nz * c;
    }
  }
}

// A brass cup pull about c, 5 cm wide, open below, standing 1 cm off a face toward -x.
function cup(into, [x, y, z]) {
  const at = (i, side) => [x - 0.0105 * Math.sin((PI / 2) * (i / 5)), y - 0.013 + 0.026 * Math.cos((PI / 2) * (i / 5)), z + side * 0.025];
  const lit = (i) => unit([-Math.sin((PI / 2) * (i / 5)) / 0.0105, Math.cos((PI / 2) * (i / 5)) / 0.026, 0]);
  for (let i = 0; i < 5; i += 1) {
    soft(into, [at(i, -1), at(i, 1), at(i + 1, 1), at(i + 1, -1)], [lit(i), lit(i), lit(i + 1), lit(i + 1)]);
    for (const side of [-1, 1]) tri(into, [x, y - 0.013, z + side * 0.025], at(i, side), at(i + 1, side), [0, 0, side]);
  }
}

// The card catalogue: plinth, body and top, its face painted on the room's sheet, the stiles
// between the volumes, brass pulls, and the one drawer that pulls out on its cards.
function catalogue(zone, bins, art, later, mats, own) {
  const C = CAT;
  const midZ = (C.z0 + C.z1) / 2;
  const wide = C.z1 - C.z0;
  const top = C.top - 0.04;
  cube(bins.dark, C.back - C.face - 0.04, 0.1, wide - 0.02, (C.face + 0.04 + C.back) / 2, F + 0.05, midZ);
  cube(bins.panel, C.back - C.face, top - (F + 0.1), wide, (C.face + C.back) / 2, (F + 0.1 + top) / 2, midZ, ['-u']);
  pad(bins.seat, [(C.face - 0.03 + C.back + 0.02) / 2, C.top - 0.02, midZ], [C.back - C.face + 0.05, 0.04, wide + 0.06], 0.015, { steps: 3 });
  const face = art.add(wide, top - (F + 0.1), 1000, catalogueFace);
  later.push(() => sticker(bins.decal, [C.face - 0.001, (F + 0.1 + top) / 2, midZ], [0, 0, 1], [0, 1, 0], wide, top - (F + 0.1), face.uv));
  // Stiles between the volumes and rails over and under the drawers, standing proud.
  for (let v = 0; v <= 5; v += 1) cube(bins.panel, 0.018, C.high - C.low + 0.02, 0.012, C.face - 0.009, (C.low + C.high) / 2, C.z0 + v * 2 * DW);
  for (const y of [C.low - 0.005, C.high + 0.005]) cube(bins.panel, 0.018, 0.012, wide, C.face - 0.009, y, midZ);
  // The volume plates, brass with their black faces let in.
  for (let v = 0; v < 5; v += 1) {
    const [z, y0, y1] = [C.z0 + (v * 2 + 1) * DW, C.high + 0.013, top - 0.013];
    pad(bins.gold, [C.face - 0.002, (y0 + y1) / 2, z], [0.01, y1 - y0, 2 * DW - 0.012], 0.0035, { steps: 1 });
    const [t0, t1] = [(y0 + 0.004 - F - 0.1) / (top - F - 0.1), (y1 - 0.004 - F - 0.1) / (top - F - 0.1)];
    const s0 = (v * 2 * DW + 0.01) / wide;
    later.push(() => sticker(bins.decal, [C.face - 0.0072, (y0 + y1) / 2, z], [0, 0, 1], [0, 1, 0], 2 * DW - 0.02, y1 - y0 - 0.008, region(face.uv, [s0, t0, (v * 2 * DW + 2 * DW - 0.01) / wide, t1])));
  }
  // The drawers' fronts, each standing off the case with its edges eased, its card in a brass holder
  // and a brass cup to pull it by.
  const centre = (col, row) => [C.z0 + (col + 0.5) * DW, C.high - (row + 0.5) * DH];
  for (let col = 0; col < C.cols; col += 1) {
    for (let row = 0; row < C.rows; row += 1) {
      if (col === DRAWER.col && row === DRAWER.row) continue;
      const [z, y] = centre(col, row);
      const [s0, t0] = [(z - DW / 2 - C.z0) / wide, (y - DH / 2 - F - 0.1) / (top - F - 0.1)];
      const [ds, dt] = [DW / wide, DH / (top - F - 0.1)];
      cube(bins.white, 0.014, DH - 0.008, DW - 0.008, C.face - 0.001, y, z, ['+u']);
      cup(bins.gold, [C.face - 0.008, y - 0.028, z]);
      cube(bins.gold, 0.006, 0.042, 0.081, C.face - 0.0095, y + 0.0305, z, ['+u']);
      later.push(() => sticker(bins.decal, [C.face - 0.0127, y + 0.0305, z], [0, 0, 1], [0, 1, 0], 0.073, 0.032, region(face.uv, [s0 + ds * 0.158, t0 + dt * 0.615, s0 + ds * 0.842, t0 + dt * 0.825])));
    }
  }
  // The drawer that works.
  const [dz, dy] = centre(DRAWER.col, DRAWER.row);
  const group = new THREE.Group();
  group.position.set(C.face, dy, dz);
  zone.add(group);
  const into = { white: bin(), surround: bin(), velcro: bin(), gold: bin(), keys: bin() };
  const [w, h] = [DW - 0.008, DH - 0.008];
  cube(into.white, 0.014, h, w, -0.001, 0, 0);
  cube(into.gold, 0.006, 0.042, 0.081, -0.0095, 0.0305, 0, ['+u']);
  sticker(into.keys, [-0.0127, 0.0305, 0], [0, 0, 1], [0, 1, 0], 0.073, 0.032, region(own.drawerUV, [0.13, 0.623, 0.87, 0.837]));
  cup(into.gold, [-0.008, -0.028, 0]);
  cube(into.white, DRAWER.deep, 0.006, w - 0.01, DRAWER.deep / 2, -h / 2 + 0.006, 0);
  for (const s of [-1, 1]) cube(into.white, DRAWER.deep, h - 0.03, 0.005, DRAWER.deep / 2, -0.012, s * (w / 2 - 0.007));
  cube(into.white, 0.005, h - 0.03, w - 0.01, DRAWER.deep - 0.003, -0.012, 0);
  for (let i = 0; i < 26; i += 1) {
    const x = 0.03 + i * 0.013;
    const tab = i % 6 === 0;
    const y1 = -h / 2 + 0.085 + (tab ? 0.012 : hash(i * 7.3) * 0.004);
    quad(tab ? into.velcro : into.surround, [[x, -h / 2 + 0.01, -0.036], [x, -h / 2 + 0.01, 0.036], [x, y1, 0.036], [x, y1, -0.036]], [-1, 0, 0]);
  }
  meshes(group, into, { ...mats, keys: own.moving }, 'drawer');
  own.drawer = group;
  own.open = 0;
}

// On the catalogue's top: the reading lamp (a yellow shade on a steel arm, lit warm, its pool on
// the top), the mug, a few loose cards.
function desk(zone, bins, lens) {
  const { base, elbow, head } = LAMP_AT;
  turned(bins.steel, base, [0, 1, 0], [[0.076, 0], [0.076, 0.013], [0.073, 0.02], [0.066, 0.024], [0.024, 0.028], [0.017, 0.034], [0.014, 0.046], [0, 0.048]], 64);
  rod(bins.steel, add(base, [0, 0.025, 0]), elbow, 0.011, 16);
  rod(bins.steel, elbow, head, 0.011, 16);
  turned(bins.dark, add(elbow, [0, 0, -0.022]), [0, 0, 1], [[0, 0], [0.017, 0], [0.021, 0.004], [0.021, 0.04], [0.017, 0.044], [0, 0.044]], 24);
  const mouth = add(head, [-0.04, -0.13, -0.02]);
  const long = Math.hypot(...sub(mouth, head));
  turned(bins.rail, head, sub(mouth, head), [[0, -0.024], [0.014, -0.023], [0.018, -0.018], [0.019, -0.006], [0.027, -0.003], [0.033, 0.005], [0.075, long - 0.004], [0.0765, long - 0.001], [0.0755, long + 0.001], [0.072, long]], 80);
  cone(lens, add(head, [0, -0.005, 0]), add(mouth, [0, 0.003, 0]), 0.026, 0.072, { sides: 80, inward: true, colour: rgb('#FFE7C2') });
  disc(lens, add(mouth, [0.008, 0.025, 0.004]), sub(mouth, head), 0.03, { colour: rgb('#FFF6E4') });
  glow(zone, LAMPS.warm, 0.32, mouth[0], mouth[1] - 0.01, mouth[2], 0.7);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: poolTexture(), color: LAMPS.warm, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  pool.rotation.x = -PI / 2;
  pool.position.set(1.05, CAT.top + 0.004, 7.62);
  pool.name = 'sp-vestibule-pool';
  zone.add(pool);
  // The mug: white, a blue band, its handle toward the aisle, tea in it.
  const [mx, my, mz] = MUG;
  turned(bins.white, [mx, my, mz], [0, 1, 0], [[0.036, 0], [0.0405, 0.004], [0.042, 0.012], [0.042, 0.095], [0.0412, 0.0988], [0.0395, 0.1], [0.0378, 0.0985], [0.037, 0.094], [0.037, 0.08]], 40);
  rod(bins.velcro, [mx, my + 0.055, mz], [mx, my + 0.07, mz], 0.0425, 40);
  disc(bins.tape, [mx, my + 0.088, mz], [0, 1, 0], 0.0375, { sides: 32 });
  const loop = [];
  for (let i = 0; i <= 6; i += 1) {
    const a = -PI / 2 + (PI * i) / 6;
    loop.push([mx - 0.042 - 0.028 * Math.cos(a), my + 0.05 + 0.028 * Math.sin(a), mz]);
  }
  tube(bins.white, loop, 0.007, { steps: 20, sides: 12 });
  // Loose cards.
  for (const [cx, cz, turn] of [[0.98, 7.62, 0.2], [1.02, 7.66, -0.15], [1.1, 7.5, 0.5]]) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const p = (a, b) => [cx + a * c - b * s, CAT.top + 0.003, cz + a * s + b * c];
    quad(bins.surround, [p(-0.06, -0.04), p(0.06, -0.04), p(0.06, 0.04), p(-0.06, 0.04)], [0, 1, 0]);
  }
}

let pooled = null;
function poolTexture() {
  if (pooled) return pooled;
  pooled = canvasTex(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  });
  return pooled;
}

// The walls' fittings: a yellow handrail and the lift hatch's status panel aft on the starboard
// wall, placards, and the ring frame's ARCHIVE plates with their lamps.
function fittings(zone, bins, lens, art, later, own) {
  const rail = -halfAt(F + 1.0) + 0.075;
  rod(bins.rail, [rail, F + 1.0, 5.3], [rail, F + 1.0, 6.8], 0.016, 18);
  for (const [z, s] of [[5.3, -1], [6.8, 1]]) turned(bins.rail, [rail, F + 1.0, z], [0, 0, s], [[0.016, 0], [0.0145, 0.007], [0.009, 0.0125], [0, 0.015]], 18);
  for (const z of [5.35, 6.75]) {
    rod(bins.steel, [rail - 0.08, F + 1.0, z], [rail, F + 1.0, z], 0.01, 14);
    turned(bins.steel, [rail - 0.075, F + 1.0, z], [1, 0, 0], [[0.03, 0], [0.03, 0.005], [0.026, 0.009], [0.014, 0.011], [0.01, 0.018]], 24);
  }
  // A placard's plate, its edges eased, standing off what it is fixed to.
  const plaque = (heap, { c, n, u, v }, w, h) => pad(heap, add(c, n, 0.004), [w + 0.012, h + 0.012, 0.016], 0.005, { axes: [u, v, n], steps: 1 });
  const front = ({ c, n, ...rest }) => ({ ...rest, n, c: add(c, n, 0.0128) });
  // The status panel; its three lamps are lit by idle.
  const panel = onWall(-1, F + 1.38, 5.75, 0.006);
  const paint = art.add(0.3, 0.16, 900, statusPanel);
  plaque(bins.surround, panel, 0.3, 0.16);
  later.push(() => sticker(bins.decal, front(panel).c, panel.u, panel.v, 0.3, 0.16, paint.uv));
  own.status = ['pad', 'lid', 'moving'].map((name, i) => {
    const made = bin();
    const at = add(add(front(panel).c, panel.u, (i - 1) * 0.09), panel.v, -0.015);
    collar(bins.steel, at, panel.n, 0.0165, 0.022, 0.007, 20);
    turned(made, at, panel.n, [[0.017, 0.002], [0.013, 0.005], [0.007, 0.0068], [0, 0.0074]], 28);
    return mesh(zone, made, basic('#FFFFFF', { fog: false }), `sp-vestibule-status-${name}`);
  });
  // Placards: the room's name over the lid, the stations' over them.
  const signs = [
    [onWall(1, F + 1.8, 5.55), 0.36, 0.1, placard(['SP-09  VESTIBULE', 'LIFT  ARCHIVE  FLIGHT DECK'])],
    [onWall(-1, F + 1.75, 7.65), 0.32, 0.07, placard(['READING STATIONS  1  2'])],
  ];
  for (const [at, w, h, draw] of signs) {
    const made = art.add(w, h, 1000, draw);
    plaque(bins.panel, at, w, h);
    later.push(() => sticker(bins.decal, front(at).c, at.u, at.v, w, h, made.uv));
  }
  // The ring frame's plates and lamps, on the vestibule's face of it.
  const face = ROOM.z0 + 0.061;
  for (const s of [-1, 1]) {
    const x = s * 1.225;
    const made = art.add(0.2, 0.09, 1200, placard(['ARCHIVE', 'VOL I - V']));
    const at = { c: [x, F + 1.5, face], n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] };
    plaque(bins.panel, at, 0.2, 0.09);
    later.push(() => sticker(bins.decal, front(at).c, at.u, at.v, 0.2, 0.09, made.uv));
    turned(bins.dark, [x, F + 1.36, face], [0, 0, 1], [[0.045, 0], [0.045, 0.006], [0.041, 0.01], [0, 0.0105]], 36);
    for (const [dx, colour] of [[-0.02, LAMPS.green], [0.02, LAMPS.blue]]) {
      collar(bins.steel, [x + dx, F + 1.36, face + 0.0102], [0, 0, 1], 0.0115, 0.0155, 0.005, 14);
      disc(lens, [x + dx, F + 1.36, face + 0.013], [0, 0, 1], 0.012, { sides: 20, colour: rgb(colour) });
    }
  }
}

// A keyboard's keys, each [x, y, wide, high, plain] in millimetres from its top left corner; the
// ones at the ends of a row are the darker.
function keyRects() {
  const size = 440 / 15.4;
  return KEY_ROWS.flatMap(([count, indent], j) => Array.from({ length: count }, (_, i) => i)
    .filter((i) => !(j === 4 && i > 4 && i < 9))
    .map((i) => [(indent + i * 1.04) * size + 6, 8 + j * 30, j === 4 && i === 4 ? size * 5 : size * 0.9, 25, i > 0 && i < count - 1]));
}

// The keyboards' keys and the working drawer's front, on one small canvas the moving parts share.
function movingArt(own) {
  const [W, H] = [1024, 256];
  const kb = [440, 160];
  const dr = [Math.round((DW - 0.008) * 1000), Math.round((DH - 0.008) * 1000)];
  const texture = canvasTex(W, H, (pen) => {
    pen.fillStyle = '#3A3F44';
    pen.fillRect(0, 0, kb[0], kb[1]);
    for (const [x, y, wide, , plain] of keyRects()) {
      pen.fillStyle = plain ? '#E9E4D6' : '#BDB6A2';
      pen.fillRect(x, y, wide, 25);
      pen.fillStyle = '#F7F4EC';
      pen.fillRect(x + 2, y + 2, wide - 4, 17);
    }
    drawerFront(pen, kb[0] + 8, 0, dr[0], dr[1], DRAWER.col, DRAWER.row);
  });
  own.moving = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, metalness: 0.05 });
  own.keysUV = [0, 1 - kb[1] / H, kb[0] / W, 1];
  own.drawerUV = [(kb[0] + 8) / W, 1 - dr[1] / H, (kb[0] + 8 + dr[0]) / W, 1];
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const zone = zones.vestibule;
  const mats = { ...surfaces(), pad: wear(std(COLOURS.panel, { rough: 0.9 }), { ship: 'spindle', room: 'room', ahead: 0, scale: 1.4, grime: 0.2, chips: 0, relief: 0, spread: 0.12, dirt: '#2E2A26', set: 'canvas', setScale: 0.2, setStrength: [0.5, 0.6, 0.8] }) };
  const own = { last: null, lidShut: null, focus: false };
  movingArt(own);
  const names = ['lining', 'floor', 'carpet', 'white', 'panel', 'surround', 'velcro', 'rail', 'rib', 'steel', 'dark', 'seat', 'pad', 'harness', 'gold', 'tape', 'decal'];
  const bins = Object.fromEntries(names.map((name) => [name, bin()]));
  const lens = lensBin();
  const art = sheet();
  const later = [];
  shell(bins, lens);
  hatch(bins, art, later);
  stations(zone, bins, lens, art, later, mats, own);
  catalogue(zone, bins, art, later, mats, own);
  desk(zone, bins, lens);
  fittings(zone, bins, lens, art, later, own);
  const texture = art.finish();
  for (const step of later) step();
  meshes(zone, bins, { ...mats, decal: printed(texture) }, 'vestibule');
  lensMesh(zone, lens, 'sp-vestibule-lenses');
  own.lid = lid(zone, mats);
  // Hung a little under the crown, so they light the room and do not burn out the lining over them.
  for (const [x, y, z] of LAYOUT.lamps.vestibule) lamp(zone, [x, y - 0.3, z], LAMPS.white, { power: 3.6, distance: 6, lens: false });
  // What the owner points at: the archivist's seat, and the drawer, shut or out.
  const [ax, , az] = ARCHIVIST.eye;
  hitBox(zone, 'sp-vestibule-seat', 0.6, 1.1, 0.62, ax - 0.02, F + 0.62, az);
  hitBox(zone, 'sp-vestibule-drawer', 0.42, DH + 0.04, DW + 0.06, CAT.face - 0.15, CAT.high - (DRAWER.row + 0.5) * DH, CAT.z0 + (DRAWER.col + 0.5) * DW);
  return own;
}

///////////////
// The controls
///////////////

const [FROM, TO] = range(DRAWER.col, DRAWER.row);
const VOL = VOLUMES[Math.floor(DRAWER.col / 2)];

export const controls = [
  { id: 'vestibule-seat', part: 'sp-vestibule-seat', kind: 'seat', act: 'sit', label: "Archivist's seat: sit at the catalogue", seat: { eye: ARCHIVIST.eye, look: ARCHIVIST.look, stand: ARCHIVIST.stand } },
  {
    id: 'vestibule-drawer', part: 'sp-vestibule-drawer', kind: 'drawer', seconds: 0.7,
    label: `Card catalogue: VOL ${VOL}, ${FROM}-${TO}`,
    tip: (own) => (own?.open > 0.5 ? `Card catalogue: VOL ${VOL}, ${FROM}-${TO}, out on the archivist's screen` : `Card catalogue: VOL ${VOL}, ${FROM}-${TO}`),
    move: (p, own, state) => {
      if (!own?.drawer) return;
      own.open = smooth(state?.on ? p : 1 - p);
      own.focus = !!state?.on;
      own.drawer.position.x = CAT.face - DRAWER.travel * own.open;
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The lid with the lift's pad: open while the pad stands within 1.9 m of the floor (the owner's
// head clear of its swing), shut once it is 2.9 m down. The archivist's keyboard slides out while
// they sit at it; the screens page; the hatch's lamps tell the pad and the lid.
export function idle(t, own, drive = {}, all = {}) {
  if (!own?.lid || !own.screens) return;
  const first = own.last === null;
  const dt = first ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const y = all?.lift?.pad?.position?.y ?? F;
  const shut = smooth(clamp((F - y - 1.9) / 1.0));
  const moving = !first && own.lidShut !== null && Math.abs(shut - own.lidShut) > 1e-5;
  own.lidShut = shut;
  own.lid.rotation.z = LID.open * (1 - shut);
  // The keyboards.
  const f = drive.feet;
  const here = !!(drive.seated && f && (drive.zone ?? 'vestibule') === 'vestibule' && f.x < 0.6 && Math.abs(f.z - ARCHIVIST.eye[2]) < 0.9);
  own.keys.forEach((k, i) => {
    const want = i === 0 ? (here ? 1 : 0.25) : 0.7;
    k.out = k.out === null ? want : k.out + (want - k.out) * Math.min(1, dt * 5);
    k.group.position.x = KEYS.in + (KEYS.out - KEYS.in) * k.out;
  });
  // The screens, redrawn only when their page turns.
  own.screens.forEach((s, i) => {
    const now = shown(i, t, own.focus);
    const key = `${now.vol}:${now.k}`;
    if (key === s.key) return;
    s.key = key;
    redraw(s.mesh, page(now.vol, now.k, i + 1));
  });
  // The hatch's lamps: the pad up (green), the lid open (blue), moving (amber, blinking).
  const [pad, open, going] = own.status;
  const blink = Math.sin(t * 8) > 0;
  pad.material.color.set(LAMPS.green).multiplyScalar(y > F - 0.05 ? 1 : 0.18);
  open.material.color.set(LAMPS.blue).multiplyScalar(shut < 0.01 ? 1 : 0.18);
  going.material.color.set(LAMPS.amber).multiplyScalar((moving || (y > 0.05 && y < F - 0.05)) && blink ? 1 : 0.15);
}

///////////////
// Outside
///////////////

// Nothing is hung round the hull while boarding.
export function cockpit() {
  return {};
}
