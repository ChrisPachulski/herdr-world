// The cockpit: a small, dark bubble under the canopy's dome, over the forward end of the corridor,
// as The Mandalorian shows it (frames 25 to 34, 43). The dome seen from inside: one big arch the
// pilot looks out through, split into three by two upright bars leaning in toward its crown, a row
// of amber lamps along its top, the big side panes and the small top panes behind it, the glass
// open to what lies outside. The back wall of angular raised panels in charcoal, a row of small
// white lamps across the ceiling at the back, round gauges in the roof over the front. The central
// helm has a stepped headrest, with two aft pads and a right-front perch behind the floating pram. Consoles
// both sides with columns of amber and red lamps; at the pilot's right the throttle bank (three
// levers, lit red and blue keys, rows of keys, a lit mesh grille) and the chrome ball knob on its
// stalk; at his left the lever on a stalk; ahead and right the hooded nav screen, amber on maroon,
// lavender grids in the jump, the small panel of red lamps, toggles and amber LEDs beside it; ahead
// and left the scope that lists the sessions. A hatch in the floor beside the seat looks down into
// a service recess of red cables and warm caged lamps under the cockpit; the ladder from the corridor
// comes up through a well behind the seat, with grips and a lit rim round it.
//
// Everything is in the room's coordinates (plan.js): the hold's deck at y = 0, the nose toward +z,
// port (the pilot's left) toward +x. The many small parts are gathered into heaps of the shared
// materials, which the entry joins into a few meshes.
import { THREE, std, basic, canvasTex, text, fitFont, glow } from '../../../storyboard/rig.js';
import { glyphRow } from '../../../storyboard/looks/kit.js';
import { COCKPIT, CANOPY, LADDER, PILOT, FIT, DASH_FACE, PORT_CONSOLE as PORT, THROTTLE_BANK as BANK, STARBOARD_CONSOLE as STAR, HYPERDRIVE } from './plan.js';
import { LAMPS, DISPLAY, FACE, sessionList, sessionKey, blink, hash, unit, surfaces, painted, wallPlate, bin, quad, block, cube, rod, mesh, hitBox } from './kit.js';
import { reading, readout, word } from '../../hyperdrive.js';
import { wear, occlude, smoothed, roundedBox } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const AFT = [0, 0, -1];

///////////////
// Measurements
///////////////

// The bubble: its floor, the canopy's spring (the sill) and inner crown, its inner half-width at
// the sill, the back wall, where the floor meets the dash, the small top panes from TOPS to GLASS,
// the big side panes from GLASS to the arch at ARCH, and the front glass bowing down from the arch
// to the sill at NOSE.
const F = COCKPIT.floor;
const SILL = COCKPIT.sill;
const CROWN = COCKPIT.crown;
const HALF = COCKPIT.half;
const RISE = CROWN - SILL;
const BACK = COCKPIT.back;
const FRONT = COCKPIT.front;
const TOPS = CANOPY.top;
const GLASS = CANOPY.glass;
const ARCH = CANOPY.arch;
const NOSE = CANOPY.front;
const N = 24;                                       // steps round the dome's section, port sill to starboard sill
const ang = (i) => (i / N) * Math.PI;

// The dash under the front glass: its aft face, its body down to `low`, the kick plate forward of
// the pilot's legs.
const DASH = { face: DASH_FACE, low: F + 0.27, kick: FRONT - 0.05, top: SILL };

// The ladder's well through the floor.
const WELL = LADDER.well;
const WX = WELL.half[0];
const W0 = WELL.at[1] - WELL.half[1];
const W1 = WELL.at[1] + WELL.half[1];
const THICK = 0.15;                                 // the floor's depth, cockpit over corridor

// The crawlspace hatch beside the seat, the space under the floor it looks into, and its cover's
// turn about its outboard edge when open, up against the wall's console.
const CRAWL = FIT.crawl;
const HATCH = { x0: CRAWL.hatch[0] - CRAWL.half[0], x1: CRAWL.hatch[0] + CRAWL.half[0], z0: CRAWL.hatch[2] - CRAWL.half[1], z1: CRAWL.hatch[2] + CRAWL.half[1] };
const SPACE = { x0: -0.2, x1: 1.35, z0: CRAWL.space.from + 0.05, z1: CRAWL.space.to - 0.05, low: CRAWL.space.low + 0.15, high: CRAWL.space.high };
const OPEN = -1.5;

// The consoles. Port: a narrow pedestal at the pilot's left carrying the lever on its stalk, and a
// cabinet on the wall outboard of the crawlspace hatch. Starboard: the throttle bank at the pilot's
// right, its shelf and the upright panel behind it, and outboard of it a cabinet running into the
// dash, forward of the pram.
const WALL = { x0: HATCH.x1 + 0.03, x1: HALF, z0: 8.85, z1: DASH.face, low: F + 0.25, top: F + 0.62 };
const PERCH = FIT.frontPerch;
const LEVERS = [0.09, 0.17, 0.25].map((d) => FIT.throttles[0] - d);
const PIVOT = { y: BANK.shelf, z: FIT.throttles[2] + 0.03 };
const LEVER = { long: FIT.throttles[1] - BANK.shelf + 0.03, rest: -0.28, thrown: 0.45, full: 0.3, swing: 0.9 };

// The ball knob on its stalk inboard of the throttle bank (frame 32). Taken, it rises off its stalk
// and floats over into the pram, where it hovers; put back, it floats home.
const KNOB = { at: FIT.knob, r: 0.0175, foot: F + 0.6 };
const HOVER = [FIT.pram.at[0], FIT.pram.at[1] + 0.19, FIT.pram.at[2] + 0.04];
const FLOAT = { rise: 0.12, out: 1.8, back: 1.6, settle: 0.6 };
const LIFT_U = 0.25;

// What the ball knob is doing now, for its label, which is asked for with no arguments.
const TAKEN = { out: false };

// The roof over the front: the gauge panel under the spine, facing aft and down (frame 27), and the
// amber lamp boxes under the arch's crown (frames 26, 33).
const GAUGES = { at: [0, CROWN - 0.19, ARCH - 0.42], n: unit([0, -0.75, -0.65]), size: [0.66, 0.22] };
const LAMPBOX = { from: 0.07, to: 0.58, low: CROWN - 0.27, high: CROWN - 0.18, z0: ARCH - 0.15, z1: ARCH - 0.07 };

// Colours of what lights and changes.
const AMBER = '#F0A63A';
const RED = '#FF3A2A';
const DIM_RED = '#3A0E0A';
const WHITE = new THREE.Color('#FFFFFF');
const BLUE = new THREE.Color();                     // the light of hyperspace, as the shared hyperdrive gives it

///////////////
// Pieces
///////////////

// A point of the canopy's inner skin at angle a round its section (0 the port sill, PI the
// starboard), z along it, `inset` in from it; forward of the arch the section bows down to the sill
// at NOSE. And the skin's inward normal there, in the section.
const bow = (z) => (z <= ARCH ? 1 : Math.sqrt(Math.max(0, 1 - ((z - ARCH) / (NOSE - ARCH)) ** 2)));
const inward = (a, k = 1) => unit([-Math.cos(a) / HALF, -Math.sin(a) / Math.max(1e-3, RISE * k), 0]);
function skin(a, z, inset = 0) {
  const k = bow(z);
  const n = inward(a, k);
  return [HALF * Math.cos(a) + n[0] * inset, SILL + RISE * k * Math.sin(a) + n[1] * inset, z];
}

// One triangle into a heap, turned to face `facing`.
function tri(into, a, b, c, facing, uv = [[0, 0], [1, 0], [1, 1]]) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  const points = [a, b, c];
  for (const i of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...points[i]);
    into.normal.push(...(flip ? n.map((v) => -v) : n));
    into.uv.push(...uv[i]);
  }
}

// One piece through three or four corners with a normal at each, wound to face them; one with no
// area is left out.
function facet(into, points, normals, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  for (const three of points.length > 3 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]]) {
    const [a, b, c] = three.map((k) => points[k]);
    const n = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...n) < 1e-10) continue;
    const facing = three.reduce((sum, k) => add(sum, normals[k]), [0, 0, 0]);
    const back = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
    for (const k of back ? [three[0], three[2], three[1]] : three) {
      into.position.push(...points[k]);
      into.normal.push(...normals[k]);
      into.uv.push(...uvs[k]);
    }
  }
}

// An outline with its corners rounded, each over at most `reach` of the edges beside it, as
// [x, y, nx, ny] a point: `steps` pieces to a corner, the normals pointing out of the outline.
function rounded(outline, reach, steps = 2) {
  const n = outline.length;
  const turn = Math.sign(outline.reduce((sum, [x, y], i) => sum + x * outline[(i + 1) % n][1] - y * outline[(i + 1) % n][0], 0)) || 1;
  const edges = outline.map(([x, y], i) => {
    const [dx, dy] = [outline[(i + 1) % n][0] - x, outline[(i + 1) % n][1] - y];
    const long = Math.hypot(dx, dy) || 1;
    return { long, along: [dx / long, dy / long], out: [(dy / long) * turn, (-dx / long) * turn] };
  });
  return outline.flatMap(([x, y], i) => {
    const [before, next] = [edges[(i + n - 1) % n], edges[i]];
    const d = Math.min(reach, 0.46 * before.long, 0.46 * next.long);
    return Array.from({ length: steps + 1 }, (_, k) => {
      const s = k / steps;
      const [p, q] = [-d * (1 - s) ** 2, d * s * s];
      const [nx, ny] = unit([0, 1].map((c) => before.out[c] * (1 - s) + next.out[c] * s).concat(0));
      return [x + before.along[0] * p + next.along[0] * q, y + before.along[1] * p + next.along[1] * q, nx, ny];
    });
  });
}

// An outline moved in by `inset` all round, by less where that would turn an edge about.
function drawnIn(outline, inset) {
  const n = outline.length;
  const sharp = rounded(outline, 0, 1);
  for (let by = inset; by > 1e-4; by *= 0.8) {
    const moved = outline.map(([x, y], i) => {
      const [[, , ax, ay], [, , bx, by1]] = [sharp[i * 2], sharp[i * 2 + 1]];
      const k = by / Math.max(0.3, 1 + ax * bx + ay * by1);
      return [x - (ax + bx) * k, y - (ay + by1) * k];
    });
    const holds = moved.every(([x, y], i) => {
      const j = (i + 1) % n;
      return (moved[j][0] - x) * (outline[j][0] - outline[i][0]) + (moved[j][1] - y) * (outline[j][1] - outline[i][1]) > 0;
    });
    if (holds) return moved;
  }
  return outline;
}

// A pressed panel, in local coordinates: its corners rounded, and its edges rolled over to both
// faces by `bevel`, or further in for a heap of padding (`soft`). `square` keeps the corners of a
// piece that meets another.
function pressed(into, outline, rear, front, bevel, at, square = false) {
  const deep = Math.min(bevel, (front - rear) / 2);
  const steps = bevel < 0.012 ? 1 : 2;
  const corner = into.soft || bevel >= 0.009 ? 2 : 1;
  const reach = square ? 0 : Math.max(bevel * 2.2, into.soft ? 0.05 : 0);
  const inner = drawnIn(outline, into.soft ? bevel * 1.8 : bevel);
  const wide = Math.max(1e-4, Math.hypot(inner[0][0] - outline[0][0], inner[0][1] - outline[0][1]));
  const outside = rounded(outline, reach, corner);
  const inside = rounded(inner, reach, corner);
  const zero = at([0, 0, 0]);
  const axes = [X, Y, Z].map((axis) => sub(at(axis), zero));
  const turned = [cross(axes[1], axes[2]), cross(axes[2], axes[0]), cross(axes[0], axes[1])];
  const hand = Math.sign(turned[0][0] * axes[0][0] + turned[0][1] * axes[0][1] + turned[0][2] * axes[0][2]) || 1;
  const carry = (n) => unit([0, 1, 2].map((c) => hand * (n[0] * turned[0][c] + n[1] * turned[1][c] + n[2] * turned[2][c])));
  const rings = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k <= steps; k += 1) {
      const a = (Math.PI / 2) * (side < 0 ? 1 - k / steps : k / steps);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const z = side < 0 ? rear + deep * (1 - s) : front - deep * (1 - s);
      rings.push(outside.map(([x, y, nx, ny], i) => ({
        p: at([x + (inside[i][0] - x) * (1 - c), y + (inside[i][1] - y) * (1 - c), z]),
        n: carry([(nx * c) / wide, (ny * c) / wide, (side * s) / Math.max(1e-4, deep)]),
      })));
    }
  }
  const count = outside.length;
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      const four = [rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]];
      facet(into, four.map(({ p }) => p), four.map(({ n }) => n));
    }
  }
  const uv = inside.map(([x, y]) => [x * 2, y * 2]);
  const faces = THREE.ShapeUtils.triangulateShape(inside.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const [ring, side] of [[rings[0], -1], [rings.at(-1), 1]]) {
    const n = carry([0, 0, side]);
    for (const three of faces) facet(into, three.map((i) => ring[i].p), [n, n, n], three.map((i) => uv[i]));
  }
}

// A small lit block of a lamp, w by h by d about a point, its corners rounded.
const lampBlock = (into, w, h, d, x, y, z) => pressed(into, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], -d / 2, d / 2, Math.min(w, h) * 0.14, ([a, b, c]) => [x + a, y + b, z + c]);

// A turned piece about c: `profile` is [radius, height, how far its normal leans out, and up] from
// its foot to its top, the radius counted along u and v and the height along n.
function turnedPiece(into, c, u, v, n, profile, sides, uvAt = () => [0, 0]) {
  const [uu, vv] = [unit(u), unit(v)];
  const ring = ([r, h, out, up]) => Array.from({ length: sides }, (_, k) => {
    const a = (k / sides) * TAU;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    return { p: add(add(add(c, u, r * cos), v, r * sin), n, h), n: unit(add(add([n[0] * up, n[1] * up, n[2] * up], uu, out * cos), vv, out * sin)), uv: uvAt(r * cos, r * sin) };
  });
  const rings = profile.map(ring);
  for (let r = 0; r < rings.length - 1; r += 1) {
    for (let k = 0; k < sides; k += 1) {
      const j = (k + 1) % sides;
      const four = [rings[r][k], rings[r][j], rings[r + 1][j], rings[r + 1][k]];
      facet(into, four.map((e) => e.p), four.map((e) => e.n), four.map((e) => e.uv));
    }
  }
}

const identity = (p) => p;
const chamfer = (w, h, c) => [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]];

// A box along any three axes, half sizes along them.
const slab = (into, c, axes, half) => block(into, c, axes, half);

// A rod bent through points.
function bent(into, points, r, sides = 6) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const tube = new THREE.TubeGeometry(path, points.length * 3, r, Math.max(sides, 8), false);
  append(into, tube);
  tube.dispose();
}

function append(into, geometry, matrix = new THREE.Matrix4()) {
  const { position, normal, uv } = geometry.attributes;
  const frame = new THREE.Matrix3().getNormalMatrix(matrix);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const index = geometry.index;
  for (let i = 0; i < (index?.count ?? position.count); i += 1) {
    const j = index ? index.getX(i) : i;
    into.position.push(...p.fromBufferAttribute(position, j).applyMatrix4(matrix).toArray());
    into.normal.push(...n.fromBufferAttribute(normal, j).applyNormalMatrix(frame).toArray());
    into.uv.push(uv.getX(j), uv.getY(j));
  }
}

// Turn an object so its x runs along `right` and its y along `up`.
const BASIS = new THREE.Matrix4();
function orient(object, right, up) {
  BASIS.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...cross(right, up)));
  object.quaternion.setFromRotationMatrix(BASIS);
}

// A group named for picking at `at`, turned so its +z faces along `n` with its +y as near up as
// that allows: a panel built in it faces whoever stands where n points.
function faced(parent, name, at, n) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  const right = unit(cross(Y, n));
  orient(group, right, cross(n, right));
  parent.add(group);
  return group;
}

// A group named for picking, at a point.
function part(parent, name, x, y, z) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// A display drawn on a canvas of its own, painted again only when what it shows changes. It lies
// in its parent's xy plane about [x, y], facing +z.
function display(parent, name, w, h, ppm, x = 0, y = 0, lift = 0.002) {
  const texture = canvasTex(Math.round(w * ppm), Math.round(h * ppm), () => {});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = name;
  screen.position.set(x, y, lift);
  parent.add(screen);
  return { screen, texture, shown: '' };
}
function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

///////////////
// The panel atlas
///////////////

// Every painted face of the cockpit is a cell of one atlas, so they all draw in one call. What is
// painted lit in it (lamps, keys, the grille, the gauges' faces) is drawn again into a second atlas
// that makes it glow.
const ATLAS = 1024;
const CELL = {
  dash: [0, 0, 1024, 140],                          // the dash's aft face, sill to knee, wall to wall
  bank: [0, 150, 360, 150],                         // the throttle bank's upright panel (frame 29)
  shelf: [360, 150, 300, 200],                      // the throttle bank's shelf, under the levers
  navSide: [660, 150, 170, 240],                    // the panel beside the nav screen (frame 30)
  column: [840, 150, 120, 360],                     // a column of amber and red lamps (frame 28)
  gauges: [0, 360, 480, 160],                       // the roof gauges' faces (frame 27)
  starTop: [480, 400, 300, 190],                    // the starboard console's top
  kick: [0, 560, 300, 190],                         // the kick plate's vents
  dashTop: [0, 760, 1024, 110],                     // the strip along the dash's top, under the glass
  back: [0, 880, 256, 140],                         // the breaker panel on a side wall
};
let GLOWS = [];
let AT = [0, 0];

// A worn plate: its tone, a lit top edge and a dark bottom edge, an inset line round it as frame 29
// shows, scratches, a screw in each corner.
function plate(pen, w, h, tone, seed) {
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.08)';
  pen.fillRect(0, 0, w, 3);
  pen.fillStyle = 'rgba(0, 0, 0, 0.45)';
  pen.fillRect(0, h - 3, w, 3);
  pen.strokeStyle = 'rgba(170, 176, 182, 0.35)';
  pen.lineWidth = 2;
  pen.strokeRect(8, 8, w - 16, h - 16);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(0, 0, 0, 0.2)' : 'rgba(190, 196, 200, 0.1)';
    pen.fillRect(w * hash(seed + i * 1.3), h * hash(seed + i * 2.7), 2 + 14 * hash(seed + i * 3.1), 1);
  }
  pen.fillStyle = '#5E6368';
  for (const [x, y] of [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]]) {
    pen.beginPath();
    pen.arc(x, y, 2.5, 0, TAU);
    pen.fill();
  }
}

// What stands up off a painted cell: its round lamps, its keys and its toggle switches, gathered as
// the cell is painted for face() to build.
let STANDING = null;
const FITTED = {};
function gather() {
  const pen = new Proxy({}, { get: (own, name) => own[name] ?? (() => ({ width: 0, addColorStop() {} })), set: (own, name, value) => { own[name] = value; return true; } });
  for (const [name, [, , w, h]] of Object.entries(CELL)) {
    STANDING = FITTED[name] = [];
    PAINT[name](pen, w, h);
  }
  STANDING = null;
}

// The colour of a domed lens from its bright spot to its rim.
const TONE = new THREE.Color();
const toned = (color, to, k) => `#${TONE.set(color).lerp(new THREE.Color(to), k).getHexString()}`;
function lens(pen, x, y, r, color) {
  const shade = pen.createRadialGradient(x - r * 0.22, y - r * 0.28, r * 0.05, x, y, r);
  shade.addColorStop(0, toned(color, '#FFFFFF', 0.4));
  shade.addColorStop(0.4, color);
  shade.addColorStop(1, toned(color, '#000000', 0.72));
  return shade;
}

// A round lamp, lit or dark; a lit one glows.
function lamp(pen, x, y, r, color, lit = true) {
  STANDING?.push({ lamp: true, x, y, r });
  pen.fillStyle = '#0E0F10';
  pen.beginPath();
  pen.arc(x, y, r * 1.45, 0, TAU);
  pen.fill();
  pen.fillStyle = lens(pen, x, y, r, lit ? color : '#2A2624');
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
  if (lit) GLOWS.push({ x: AT[0] + x, y: AT[1] + y, r, color, lens: true });
}

// A square key in a dark bezel, lit or dark.
function key(pen, x, y, w, h, color, lit = true) {
  STANDING?.push({ key: true, x: x + w / 2, y: y + h / 2, w, h });
  pen.fillStyle = '#0B0C0D';
  pen.fillRect(x - 3, y - 3, w + 6, h + 6);
  pen.fillStyle = lit ? color : '#34373B';
  pen.fillRect(x, y, w, h);
  if (lit) {
    pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
    pen.fillRect(x + w * 0.2, y + h * 0.15, w * 0.6, h * 0.18);
    GLOWS.push({ x: AT[0] + x, y: AT[1] + y, w, h, color });
  }
}

// A row of toggle switches: a dark collar, for the bat that stands in it, thrown up or down.
function toggles(pen, x, y, n, gap, size, seed) {
  for (let i = 0; i < n; i += 1) {
    const cx = x + i * gap;
    pen.fillStyle = '#121416';
    pen.beginPath();
    pen.arc(cx, y, size * 0.5, 0, TAU);
    pen.fill();
    STANDING?.push({ toggle: true, x: cx, y, size, up: hash(seed + i) > 0.4 });
  }
}

// A window of amber figures behind dark glass.
function figures(pen, x, y, w, h, words) {
  pen.fillStyle = '#1A0806';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = '#4A4F54';
  pen.lineWidth = 2;
  pen.strokeRect(x, y, w, h);
  text(pen, words, x + w - 6, y + h * 0.78, { font: fitFont(pen, words, w - 10, Math.round(h * 0.72), '"Courier New", monospace', 600), color: DISPLAY.amber, align: 'right' });
  GLOWS.push({ x: AT[0] + x + 2, y: AT[1] + y + 2, w: w - 4, h: h - 4, color: '#3A1A06' });
}

// A column of small lamps, amber and red, some dark.
function lampColumn(pen, x, y, n, step, r, seed) {
  for (let i = 0; i < n; i += 1) {
    const tone = hash(seed + i * 2.3) > 0.6 ? RED : AMBER;
    lamp(pen, x, y + i * step, r, tone, hash(seed + i * 5.1) > 0.25);
  }
}

// Each cell of the atlas.
const PAINT = {
  dash(pen, w, h) {
    plate(pen, w, h, '#2E3236', 11);
    for (let k = 0; k < 6; k += 1) {
      const x0 = w * (0.03 + k * 0.163);
      pen.strokeStyle = 'rgba(12, 13, 14, 0.8)';
      pen.lineWidth = 3;
      pen.strokeRect(x0, h * 0.12, w * 0.15, h * 0.76);
      if (k === 2 || k === 3) {
        figures(pen, x0 + w * 0.012, h * 0.2, w * 0.06, h * 0.22, ['0471', '12.6'][k - 2]);
        lampColumn(pen, x0 + w * 0.09, h * 0.24, 2, h * 0.2, h * 0.045, 20 + k);
        for (let j = 0; j < 5; j += 1) key(pen, x0 + w * (0.012 + j * 0.026), h * 0.6, w * 0.018, h * 0.16, [AMBER, '#EDEDE6', RED][j % 3], hash(30 + k * 5 + j) > 0.4);
      } else {
        toggles(pen, x0 + w * 0.02, h * 0.5, 5, w * 0.026, h * 0.14, 40 + k);
        for (let j = 0; j < 6; j += 1) lamp(pen, x0 + w * (0.02 + j * 0.022), h * 0.22, h * 0.04, j % 3 ? AMBER : RED, hash(50 + k * 6 + j) > 0.35);
        glyphRow(pen, x0 + w * 0.015, h * 0.72, 5, h * 0.09, '#8D9297', 60 + k);
      }
    }
  },
  bank(pen, w, h) {
    plate(pen, w, h, '#3A4044', 71);
    pen.strokeStyle = 'rgba(200, 206, 210, 0.5)';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.05, h * 0.08, w * 0.86, h * 0.5);
    key(pen, w * 0.1, h * 0.14, w * 0.09, h * 0.3, '#3A6BFF');
    key(pen, w * 0.32, h * 0.14, w * 0.15, h * 0.3, '#FF6A5E');
    key(pen, w * 0.53, h * 0.14, w * 0.15, h * 0.3, '#FF6A5E');
    for (let j = 0; j < 3; j += 1) lamp(pen, w * (0.75 + j * 0.06), h * 0.48, h * 0.03, j ? '#2A0C0A' : RED, j === 0);
    lamp(pen, w * 0.27, h * 0.22, h * 0.02, '#1C2A55', false);
    lamp(pen, w * 0.49, h * 0.22, h * 0.02, '#1C2A55', false);
    // The mesh grille under them, lit from behind.
    const [gx, gy, gw, gh] = [w * 0.38, h * 0.66, w * 0.3, h * 0.26];
    pen.fillStyle = '#0A0B0C';
    pen.fillRect(gx, gy, gw, gh);
    GLOWS.push({ x: AT[0] + gx, y: AT[1] + gy, w: gw, h: gh, color: '#9AA4AA', mesh: true });
    pen.fillStyle = '#D8E0E4';
    for (let r = 0; r < 6; r += 1) for (let c = 0; c < 14; c += 1) pen.fillRect(gx + 2 + (c * gw) / 14 + (r % 2 ? gw / 28 : 0), gy + 2 + (r * gh) / 6, gw / 22, gh / 9);
  },
  shelf(pen, w, h) {
    plate(pen, w, h, '#33383C', 81);
    for (let j = 0; j < 5; j += 1) key(pen, w * (0.06 + j * 0.1), h * 0.12, w * 0.075, h * 0.12, j === 3 ? RED : '#3A6BFF');
    const row = ['#3A4A8A', '#55595D', RED, '#EDEDE6', '#3A6BFF'];
    for (let j = 0; j < 5; j += 1) key(pen, w * (0.06 + j * 0.1), h * 0.34, w * 0.075, h * 0.12, row[j], j > 1);
    for (let j = 0; j < 2; j += 1) key(pen, w * 0.62, h * (0.3 + j * 0.15), w * 0.07, h * 0.1, RED);
    toggles(pen, w * 0.1, h * 0.75, 4, w * 0.1, h * 0.1, 84);
    glyphRow(pen, w * 0.08, h * 0.9, 6, h * 0.06, '#C04A3A', 85);
  },
  navSide(pen, w, h) {
    plate(pen, w, h, '#3A3F43', 91);
    glyphRow(pen, w * 0.12, h * 0.06, 3, h * 0.05, '#7D8287', 92);
    lamp(pen, w * 0.3, h * 0.2, w * 0.08, '#4A0E0A', false);
    lamp(pen, w * 0.7, h * 0.2, w * 0.08, '#4A0E0A', false);
    pen.strokeStyle = '#7D8287';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.15, h * 0.32, w * 0.7, h * 0.36);
    key(pen, w * 0.25, h * 0.36, w * 0.18, h * 0.08, '#EDEDE6');
    key(pen, w * 0.25, h * 0.47, w * 0.18, h * 0.06, '#3A6BFF');
    toggles(pen, w * 0.34, h * 0.64, 2, w * 0.34, w * 0.14, 93);
    for (let j = 0; j < 5; j += 1) lamp(pen, w * (0.14 + j * 0.18), h * 0.86, w * 0.045, '#FF7A1A');
  },
  column(pen, w, h) {
    plate(pen, w, h, '#2C3034', 101);
    lampColumn(pen, w * 0.3, h * 0.08, 9, h * 0.1, w * 0.07, 102);
    lampColumn(pen, w * 0.7, h * 0.12, 8, h * 0.1, w * 0.06, 103);
  },
  gauges(pen, w, h) {
    plate(pen, w, h, '#24272A', 131);
    for (let i = 0; i < 3; i += 1) {
      const [cx, cy, r] = [w * (0.2 + i * 0.3), h * 0.5, h * 0.36];
      // The face is a shallow dish: paler in the middle, shaded under its rim, ticked round.
      const dish = pen.createRadialGradient(cx, cy, r * 0.2, cx, cy, r);
      dish.addColorStop(0, '#C9D6D2');
      dish.addColorStop(0.75, '#AEBBB7');
      dish.addColorStop(1, '#56605D');
      pen.fillStyle = dish;
      pen.beginPath();
      pen.arc(cx, cy, r, 0, TAU);
      pen.fill();
      pen.strokeStyle = '#2A2F31';
      pen.lineWidth = r * 0.025;
      for (let k = 0; k < 36; k += 1) {
        const a = (k * TAU) / 36;
        pen.beginPath();
        pen.moveTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
        pen.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95);
        pen.stroke();
      }
      GLOWS.push({ x: AT[0] + cx, y: AT[1] + cy, r, color: '#7E8C88', disc: true });
      pen.strokeStyle = '#1C1F22';
      pen.lineWidth = r * 0.08;
      pen.beginPath();
      pen.arc(cx, cy, r * 0.62, 0, TAU);
      pen.stroke();
      for (let k = 0; k < 4; k += 1) {
        const a = (k * Math.PI) / 2 + i * 0.4;
        pen.beginPath();
        pen.moveTo(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62);
        pen.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        pen.stroke();
      }
      pen.fillStyle = '#1C1F22';
      pen.beginPath();
      pen.arc(cx, cy, r * 0.22, 0, TAU);
      pen.fill();
    }
  },
  starTop(pen, w, h) {
    plate(pen, w, h, '#30353A', 121);
    lampColumn(pen, w * 0.86, h * 0.14, 6, h * 0.14, h * 0.035, 122);
    lampColumn(pen, w * 0.93, h * 0.2, 5, h * 0.14, h * 0.03, 123);
    toggles(pen, w * 0.12, h * 0.35, 5, w * 0.12, h * 0.11, 124);
    for (let j = 0; j < 5; j += 1) key(pen, w * (0.1 + j * 0.12), h * 0.62, w * 0.08, h * 0.12, [RED, AMBER, '#EDEDE6'][j % 3], hash(125 + j) > 0.3);
  },
  kick(pen, w, h) {
    plate(pen, w, h, '#26292C', 161);
    for (let i = 0; i < 4; i += 1) {
      pen.fillStyle = '#121416';
      pen.fillRect(w * (0.08 + i * 0.22), h * 0.2, w * 0.16, h * 0.55);
      pen.fillStyle = 'rgba(160, 166, 170, 0.25)';
      for (let k = 0; k < 6; k += 1) pen.fillRect(w * (0.09 + i * 0.22), h * (0.24 + k * 0.08), w * 0.14, 2);
    }
  },
  dashTop(pen, w, h) {
    plate(pen, w, h, '#2A2E32', 141);
    for (let i = 0; i < 46; i += 1) {
      const x = w * (0.02 + i * 0.0213);
      if (i % 9 === 8) continue;
      const tone = [AMBER, RED, AMBER, '#EDEDE6'][Math.floor(hash(i + 142) * 4)];
      lamp(pen, x, h * 0.32, h * 0.07, tone, hash(i * 2.1 + 143) > 0.45);
    }
    toggles(pen, w * 0.03, h * 0.75, 30, w * 0.032, h * 0.12, 144);
  },
  back(pen, w, h) {
    plate(pen, w, h, '#2E3236', 151);
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 6; c += 1) {
        pen.fillStyle = '#16181A';
        pen.fillRect(w * (0.08 + c * 0.145), h * (0.14 + r * 0.27), w * 0.09, h * 0.2);
        pen.fillStyle = hash(r * 6 + c + 152) > 0.25 ? '#A9AEB3' : '#B8923E';
        pen.fillRect(w * (0.095 + c * 0.145), h * (0.16 + r * 0.27) + (hash(r * 7 + c) > 0.5 ? 0 : h * 0.08), w * 0.06, h * 0.06);
      }
    }
  },
};

// The atlas, and its glow: black but for what is lit.
function atlases() {
  GLOWS = [];
  const map = canvasTex(ATLAS, ATLAS, (pen) => {
    pen.fillStyle = '#2A2E32';
    pen.fillRect(0, 0, ATLAS, ATLAS);
    for (const [name, [x, y, w, h]] of Object.entries(CELL)) {
      AT = [x, y];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      PAINT[name](pen, w, h);
      pen.restore();
    }
  });
  const glow = canvasTex(ATLAS, ATLAS, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, ATLAS, ATLAS);
    for (const g of GLOWS) {
      pen.fillStyle = g.lens ? lens(pen, g.x, g.y, g.r, g.color) : g.color;
      if (g.w !== undefined) {
        pen.fillRect(g.x, g.y, g.w, g.h);
        if (g.mesh) {
          pen.fillStyle = '#000000';
          for (let c = 0; c <= 14; c += 1) pen.fillRect(g.x + (c * g.w) / 14 - 1, g.y, 2, g.h);
        }
      } else {
        pen.beginPath();
        pen.arc(g.x, g.y, g.r, 0, TAU);
        pen.fill();
      }
    }
  });
  return { map, glow };
}

// The uvs of one cell of the atlas, corner by corner from the lower left.
function cellUv(cell) {
  const [x, y, cw, ch] = CELL[cell];
  const [u0, u1, v0, v1] = [x / ATLAS, (x + cw) / ATLAS, 1 - (y + ch) / ATLAS, 1 - y / ATLAS];
  return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
}

// A flat face laid with one cell of the atlas: about c, along `right` and `up`, w by h metres,
// lifted off its surface by `lift`.
function face(into, cell, c, right, up, w, h, lift = 0.003) {
  const n = cross(right, up);
  const at = (i, j) => [0, 1, 2].map((d) => c[d] + n[d] * lift + (right[d] * i * w) / 2 + (up[d] * j * h) / 2);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], n, cellUv(cell));
  if (into.trim) stand(into, cell, at, right, up, n, w, h);
}

// The lamps, keys and toggles of a cell, standing off its face: a domed lens in a turned bezel, a
// keycap with rolled edges, a bat in its collar. Lens and cap take the paint under them.
function stand(into, cell, at, right, up, n, w, h) {
  const [cx, cy, cw, ch] = CELL[cell];
  const [sx, sy] = [w / cw, h / ch];
  const { edge, bat } = into.trim;
  for (const item of FITTED[cell]) {
    const c = at((item.x / cw) * 2 - 1, 1 - (item.y / ch) * 2);
    const uvAt = (x, y) => [(cx + item.x + x) / ATLAS, 1 - (cy + item.y - y) / ATLAS];
    if (item.lamp) {
      const [u, v] = [right.map((x) => x * item.r * sx), up.map((x) => x * item.r * sy)];
      const thin = item.r * Math.min(sx, sy);
      const tall = Math.min(0.007, thin * 0.55);
      const sides = thin > 0.006 ? 10 : 8;
      turnedPiece(into, c, u, v, n, [[1.02, 0, 1, 0.2], [0.72, tall * 0.75, 0.6, 1], [0, tall, 0, 1]], sides, (x, y) => uvAt(x * item.r * 0.94, y * item.r * 0.94));
      if (thin > 0.0025) turnedPiece(edge, c, u, v, n, [[1.45, 0, 1, 0.2], [1.32, tall * 0.55, 0.3, 1], [1.02, tall * 0.35, -0.8, 1]], sides);
    } else if (item.key) {
      const [a, b] = [(item.w * sx) / 2, (item.h * sy) / 2];
      const thin = Math.min(a, b);
      const tall = Math.min(0.006, thin * 0.6);
      const corner = (i, j, inset, lift) => add(add(add(c, right, i * (a - inset)), up, j * (b - inset)), n, lift);
      const ends = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const uv = ends.map(([i, j]) => uvAt((i * item.w) / 2.05, (j * item.h) / 2.05));
      const foot = ends.map(([i, j]) => corner(i, j, 0, 0));
      const lip = ends.map(([i, j]) => corner(i, j, thin * 0.12, tall * 0.75));
      const top = ends.map(([i, j]) => corner(i, j, thin * 0.34, tall));
      facet(into, top, ends.map(() => n), uv);
      ends.forEach(([i, j], k) => {
        const m = (k + 1) % 4;
        const out = add(add([0, 0, 0], right, (i + ends[m][0]) / 2), up, (j + ends[m][1]) / 2);
        const mid = unit(add(out, n, 0.8));
        facet(into, [foot[k], foot[m], lip[m], lip[k]], [out, out, mid, mid], [uv[k], uv[m], uv[m], uv[k]]);
        facet(into, [lip[k], lip[m], top[m], top[k]], [mid, mid, n, n], [uv[k], uv[m], uv[m], uv[k]]);
      });
    } else {
      const size = Math.min(0.024, item.size * Math.min(sx, sy));
      const tip = add(add(c, n, size * 0.95), up, size * (item.up ? 0.5 : -0.5));
      turnedPiece(edge, c, right, up, n, [[size * 0.48, 0, 1, 0.2], [size * 0.4, size * 0.2, 0.4, 1], [0, size * 0.24, 0, 1]], 8);
      rod(bat, c, tip, size * 0.1, 6);
      turnedPiece(bat, tip, right, up, n, [[size * 0.13, -size * 0.06, 1, 0.3], [0, size * 0.08, 0, 1]], 6);
    }
  }
}

///////////////
// The displays
///////////////

// The nav screen (frame 30): amber on maroon, a column of marks down its left, a list of entries
// over a list of targets, and the planet as a wireframe globe in a broken ring of its range, with
// brackets and markers round its edges. With the course set for home, the top entry reads HOME and
// the globe's target is lit. In the jump (frame 34) it shows two perspective grids in lavender, one
// over the other, running toward the gap between them. Along its foot runs the hyperdrive's
// readout, which every Star Wars ship shows alike (world/hyperdrive.js).
const READOUT = 0.24;                               // the part of the screen's height the readout takes, at its foot
function drawNav(pen, w, h, view) {
  const ink = DISPLAY.ink;
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  const band = Math.round(h * READOUT);
  const fit = 1 - READOUT;                          // the screen's own picture, drawn smaller over the readout
  pen.save();
  pen.translate((w * (1 - fit)) / 2, 0);
  pen.scale(fit, fit);
  const u = h / 100;
  pen.strokeStyle = view.jump === null ? ink : DISPLAY.grid;
  pen.fillStyle = pen.strokeStyle;
  pen.lineWidth = Math.max(1, 0.6 * u);
  // The brackets round the edges, and the markers on the right.
  pen.beginPath();
  pen.moveTo(w * 0.26, 6 * u);
  pen.lineTo(w * 0.26, 94 * u);
  pen.lineTo(w * 0.92, 94 * u);
  pen.moveTo(w * 0.9, 6 * u);
  pen.lineTo(w * 0.9, 50 * u);
  pen.lineTo(w * 0.93, 50 * u);
  pen.stroke();
  for (const y of [10, 50, 88]) {
    pen.beginPath();
    pen.moveTo(w * 0.97, (y - 2.5) * u);
    pen.lineTo(w * 0.94, y * u);
    pen.lineTo(w * 0.97, (y + 2.5) * u);
    pen.fill();
  }
  if (view.jump !== null) {
    drawGrid(pen, w, h, view.jump);
    glyphRow(pen, w * 0.06, 90 * u, 3, 5 * u, DISPLAY.grid, 171);
    glyphRow(pen, w * 0.06, 8 * u, 3, 5 * u, DISPLAY.grid, 172);
  } else {
    // The marks down the left.
    for (let i = 0; i < 7; i += 1) {
      const [x, y, r] = [w * 0.12, (12 + i * 12) * u, 3.4 * u];
      pen.beginPath();
      if (i % 3 === 0) pen.arc(x, y, r, 0, TAU);
      else if (i % 3 === 1) for (let k = 0; k <= 6; k += 1) pen[k ? 'lineTo' : 'moveTo'](x + Math.cos((k * TAU) / 6) * r, y + Math.sin((k * TAU) / 6) * r);
      else {
        pen.moveTo(x, y - r);
        pen.lineTo(x + r, y + r);
        pen.lineTo(x - r, y + r);
        pen.closePath();
      }
      pen.stroke();
    }
    // The entries over the targets: the course at the top.
    const rows = view.home ? ['HOME', 'PLOTTED'] : ['COURSE', 'NOT SET'];
    rows.forEach((word, i) => {
      pen.fillStyle = !i && view.home ? 'rgba(240, 166, 58, 0.5)' : 'rgba(240, 166, 58, 0.2)';
      pen.fillRect(w * 0.3, (6 + i * 11) * u, w * 0.24, 8.5 * u);
      text(pen, word, w * 0.31, (12.6 + i * 11) * u, { font: fitFont(pen, word, w * 0.22, Math.round(7.5 * u), FACE, 700), color: i ? ink : '#FFE2B0' });
    });
    for (let i = 0; i < 4; i += 1) {
      const y = (46 + i * 11) * u;
      pen.fillStyle = ink;
      pen.beginPath();
      pen.arc(w * 0.32, y, 2.8 * u, 0, TAU);
      pen.fill();
      pen.fillStyle = 'rgba(240, 166, 58, 0.16)';
      pen.fillRect(w * 0.35, y - 3.2 * u, w * 0.17, 6.4 * u);
      glyphRow(pen, w * 0.36, y - 2.4 * u, 4, 4.6 * u, ink, 180 + i);
    }
    // The planet, its range ring broken on the left, and the target on it.
    const [cx, cy, r] = [w * 0.7, 48 * u, 27 * u];
    pen.strokeStyle = '#7B87C8';
    pen.lineWidth = Math.max(1.5, 0.9 * u);
    pen.beginPath();
    pen.arc(cx, cy, r * 1.32, Math.PI * 0.62, Math.PI * 1.45);
    pen.stroke();
    pen.strokeStyle = '#F7E6B0';
    pen.lineWidth = Math.max(1, 0.6 * u);
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.stroke();
    for (let k = 1; k < 7; k += 1) {
      const yy = cy - r + (2 * r * k) / 7;
      const half = Math.sqrt(Math.max(0, r * r - (yy - cy) ** 2));
      pen.beginPath();
      pen.moveTo(cx - half, yy);
      pen.lineTo(cx + half, yy);
      pen.stroke();
    }
    for (let k = 1; k < 6; k += 1) {
      pen.beginPath();
      pen.ellipse(cx, cy, r * Math.abs(Math.cos((k * Math.PI) / 6)), r, 0, 0, TAU);
      pen.stroke();
    }
    pen.strokeStyle = view.home ? '#FFE2B0' : '#7B87C8';
    pen.lineWidth = Math.max(1.5, 0.9 * u);
    pen.beginPath();
    pen.arc(cx - r * 0.12, cy + r * 0.12, 3.4 * u, 0, TAU);
    pen.stroke();
  }
  pen.restore();
  readout(pen, 0, h - band, w, band, view.now);
  pen.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// Two perspective grids, the upper hung over the lower with a gap between them, their cross
// lines running toward it as the ship runs on (`run`, 0 to 9 and round again).
function drawGrid(pen, w, h, run) {
  const [x0, x1] = [w * 0.29, w * 0.88];
  const mid = (x0 + x1) / 2;
  pen.strokeStyle = DISPLAY.grid;
  pen.lineWidth = Math.max(1, h * 0.007);
  for (const [far, near] of [[h * 0.4, h * 0.1], [h * 0.58, h * 0.9]]) {
    const span = near - far;
    pen.beginPath();
    for (let k = -5; k <= 5; k += 1) {
      pen.moveTo(mid + (k / 5) * (x1 - x0) * 0.2, far);
      pen.lineTo(mid + (k / 5) * (x1 - x0) * 0.5, near);
    }
    for (let k = 0; k < 9; k += 1) {
      const d = ((k + run) % 9) / 9;
      const y = far + span * d * d;
      const reach = 0.2 + 0.3 * d * d;
      pen.moveTo(mid - (x1 - x0) * reach, y);
      pen.lineTo(mid + (x1 - x0) * reach, y);
    }
    pen.stroke();
    pen.fillStyle = 'rgba(185, 166, 232, 0.35)';
    pen.fillRect(x0, far - (span > 0 ? 0 : h * 0.012), x1 - x0, h * 0.012);
  }
}

// The scope's list is kit.js's, amber on maroon.
const drawScope = (pen, w, h, drive) => sessionList(pen, w, h, drive, 'SESSIONS');

///////////////
// The ball knob's way
///////////////

function bezier3(a, b, c, e, s) {
  const k = [(1 - s) ** 3, 3 * s * (1 - s) ** 2, 3 * s * s * (1 - s), s ** 3];
  return [0, 1, 2].map((d) => k[0] * a[d] + k[1] * b[d] + k[2] * c[d] + k[3] * e[d]);
}

// Where the knob is at u along its way: up off its stalk, then over in an arc into the pram.
export function knobAt(u) {
  const home = KNOB.at;
  const lift = [home[0], home[1] + FLOAT.rise, home[2]];
  if (u <= LIFT_U) return [home[0], home[1] + FLOAT.rise * smooth(u / LIFT_U), home[2]];
  const pull = [[home[0] - 0.12, home[1] + 0.32, home[2] - 0.05], [HOVER[0] + 0.15, HOVER[1] + 0.22, HOVER[2] + 0.12]];
  return bezier3(lift, pull[0], pull[1], HOVER, smooth((u - LIFT_U) / (1 - LIFT_U)));
}

///////////////
// The seats
///////////////

// Seat shells carry their upholstery, webbing and rear access plates on a single tilted frame.
function seatFrame(x, z, lean) {
  const up = [0, Math.cos(lean), -Math.sin(lean)];
  const forward = [0, Math.sin(lean), Math.cos(lean)];
  return ([a, b, c]) => add(add([x + a, F + 0.43, z], up, b), forward, c);
}

function seatBase(b, x, z, half, pad) {
  pressed(b.raised, chamfer(half * 0.94, 0.225, 0.045), F + 0.012, F + 0.052, 0.014, ([a, c, y]) => [x + a, y, z + c]);
  rod(b.pipe, [x, F + 0.04, z], [x, F + 0.36, z], 0.074, 12);
  rod(b.dark, [x, F + 0.29, z], [x, F + 0.39, z], 0.107, 12);
  for (const side of [-1, 1]) {
    cube(b.frame, 0.047, 0.038, 0.42, x + side * (half - 0.04), F + 0.365, z);
    cube(b.chrome, 0.032, 0.028, 0.36, x + side * (half - 0.04), F + 0.348, z);
  }
  pressed(pad, chamfer(half, 0.241, 0.042), F + 0.38, F + 0.486, 0.036, ([a, c, y]) => [x + a, y, z + c]);
}

function webbing(b, points, width) {
  const way = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const laid = way.getPoints((points.length - 1) * 3).map((p) => p.toArray());
  const outs = laid.map((p, i) => unit(cross(sub(laid[Math.min(i + 1, laid.length - 1)], laid[Math.max(i - 1, 0)]), X)));
  const edge = (p, w) => add(p, X, w);
  for (let i = 0; i < laid.length - 1; i += 1) {
    const [a, c] = [laid[i], laid[i + 1]];
    const corners = [edge(a, -width / 2), edge(c, -width / 2), edge(c, width / 2), edge(a, width / 2)];
    const uv = [[0, i / 3], [0, (i + 1) / 3], [1, (i + 1) / 3], [1, i / 3]];
    const normals = [outs[i], outs[i + 1], outs[i + 1], outs[i]];
    facet(b.strap, corners, normals, uv);
    facet(b.strap, corners, normals.map((n) => n.map((v) => -v)), uv);
    for (const side of [-1, 1]) rod(b.seam, edge(a, side * width * 0.37), edge(c, side * width * 0.37), 0.0018, 4);
  }
}

// A round cap standing on `at`, its top gently domed.
function roundCap(into, at, axis, r = 0.009) {
  const u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? X : Y));
  const sides = r < 0.004 ? 6 : r < 0.012 ? 10 : r < 0.025 ? 16 : 28;
  turnedPiece(into, at, u, cross(axis, u), axis, [[r, 0, 1, 0], [r, 0.0028, 1, 0.3], [r * 0.86, 0.005, 0.4, 1], [0, 0.006, 0, 1]], sides);
}

function pilotSeat(b) {
  const [x, , z] = PILOT.eye;
  const at = seatFrame(x, z - 0.224, 0.105);
  seatBase(b, x, z + 0.04, 0.273, b.pad);
  const shell = [[-0.21, -0.03], [0.21, -0.03], [0.255, 0.10], [0.255, 0.52], [0.296, 0.62], [0.29, 0.72], [0.20, 0.76], [-0.20, 0.76], [-0.29, 0.72], [-0.296, 0.62], [-0.255, 0.52], [-0.255, 0.10]];
  pressed(b.seatMetal, shell, -0.09, 0.032, 0.022, at);
  pressed(b.pad, [[-0.20, 0.01], [0.20, 0.01], [0.22, 0.13], [0.238, 0.59], [0.17, 0.714], [-0.17, 0.714], [-0.238, 0.59], [-0.22, 0.13]], 0.021, 0.105, 0.024, at);
  for (let k = 0; k < 6; k += 1) {
    const panelAt = ([a, y, d]) => at([a, y + 0.086 + k * 0.098, d]);
    pressed(b.pad, chamfer(0.175 + k * 0.009, 0.046, 0.023), 0.095, 0.128, 0.014, panelAt);
  }
  for (const side of [-1, 1]) {
    const mirrored = (p) => at([side * p[0], p[1], p[2]]);
    pressed(b.seatMetal, [[0.08, 0.43], [0.23, 0.45], [0.28, 0.57], [0.29, 0.675], [0.24, 0.713], [0.08, 0.62]], -0.116, -0.074, 0.014, mirrored);
    pressed(b.raised, [[0.027, 0.097], [0.186, 0.058], [0.233, 0.13], [0.223, 0.37], [0.055, 0.414], [0.025, 0.33]], -0.107, -0.083, 0.01, mirrored);
    pressed(b.pad, [[0.18, 0.054], [0.246, 0.15], [0.271, 0.55], [0.244, 0.645], [0.19, 0.605]], 0.052, 0.145, 0.027, mirrored);
    for (const [a, y] of [[0.214, 0.17], [0.259, 0.628]]) roundCap(b.pipe, mirrored([a, y, -0.106]), AFT);
    webbing(b, [[0.115, 0.25, -0.117], [0.108, 0.39, -0.13], [0.142, 0.52, -0.13], [0.158, 0.691, -0.122],
      [0.155, 0.77, -0.094], [0.149, 0.755, 0.07], [0.135, 0.65, 0.15], [0.09, 0.36, 0.148], [0.022, 0.19, 0.145]].map(mirrored), 0.044);
    const arm = x + side * 0.292;
    const armAt = ([a, c, y]) => [arm + a, y, z + c + 0.048];
    pressed(b.pad, chamfer(0.033, 0.156, 0.02), F + 0.608, F + 0.674, 0.014, armAt);
    rod(b.raised, [arm, F + 0.45, z - 0.12], [arm, F + 0.61, z - 0.09], 0.024, 8);
    rod(b.pipe, [arm, F + 0.46, z + 0.12], [arm, F + 0.62, z + 0.15], 0.012, 8);
  }
  pressed(b.raised, [[-0.13, 0.715], [0.13, 0.715], [0.171, 0.796], [0.141, 0.973], [0.111, 0.995], [-0.111, 0.995], [-0.141, 0.973], [-0.171, 0.796]], -0.104, 0.068, 0.022, at);
  pressed(b.seatMetal, [[-0.103, 0.76], [0.103, 0.76], [0.126, 0.79], [0.106, 0.941], [0.085, 0.961], [-0.085, 0.961], [-0.106, 0.941], [-0.126, 0.79]], -0.124, -0.096, 0.009, at);
  pressed(b.pad, chamfer(0.132, 0.119, 0.029), 0.045, 0.124, 0.027, ([a, y, d]) => at([a, y + 0.872, d]));
  pressed(b.pipe, chamfer(0.04, 0.025, 0.008), 0.137, 0.152, 0.005, ([a, y, d]) => at([a, y + 0.19, d]));
}

function passengerSeat(b, [x, z], pad, perch = false) {
  const half = perch ? 0.225 : 0.246;
  const at = seatFrame(x, z - 0.194, 0.09);
  const height = perch ? 0.57 : 0.78;
  seatBase(b, x, z, half, pad);
  pressed(b.raised, [[-half, 0], [half, 0], [half, height - 0.16], [half - 0.052, height], [-half + 0.052, height], [-half, height - 0.16]], -0.077, 0.014, 0.02, at);
  pressed(pad, chamfer(half - 0.015, height / 2 - 0.04, 0.07), 0.0, 0.066, 0.022, ([a, y, d]) => at([a, y + height / 2, d]));
  for (let k = 0; k < 4; k += 1) {
    pressed(pad, chamfer(half - 0.037, 0.066, 0.027), 0.05, 0.093, 0.018, ([a, y, d]) => at([a, y + height * (0.13 + k * 0.19), d]));
  }
  pressed(pad, chamfer(half * 0.78, 0.074, 0.025), -0.04, 0.092, 0.027, ([a, y, d]) => at([a, y + height - 0.02, d]));
  for (const side of [-1, 1]) {
    const rail = at([side * (half - 0.016), 0.17, -0.078]);
    rod(b.pipe, rail, at([side * (half - 0.016), height - 0.16, -0.078]), 0.012, 6);
    webbing(b, [[side * 0.135, height - 0.09, -0.09], [side * 0.15, height + 0.028, 0.065], [side * 0.12, height - 0.12, 0.104], [side * 0.047, 0.20, 0.108], [side * 0.02, 0.06, 0.096]].map(at), 0.032);
  }
  pressed(b.pipe, chamfer(0.033, 0.024, 0.008), 0.102, 0.12, 0.006, ([a, y, d]) => at([a, y + 0.18, d]));
}

///////////////
// build
///////////////

function buildCanopy(b) {
  // ---- The floor, round the well and the crawlspace hatch ----
  const floor = (x0, x1, z0, z1) => quad(b.deck, [[x0, F, z0], [x1, F, z0], [x1, F, z1], [x0, F, z1]], Y);
  floor(-HALF, HALF, BACK, W0);
  floor(-HALF, -WX, W0, W1);
  floor(WX, HALF, W0, W1);
  floor(-HALF, HALF, W1, HATCH.z0);
  floor(-HALF, HATCH.x0, HATCH.z0, HATCH.z1);
  floor(HATCH.x1, HALF, HATCH.z0, HATCH.z1);
  floor(-HALF, HALF, HATCH.z1, NOSE);

  // ---- The walls under the sill, and the dome ----
  for (const side of [-1, 1]) {
    const x = side * HALF;
    quad(b.wall, [[x, F, BACK], [x, F, NOSE], [x, SILL, NOSE], [x, SILL, BACK]], [-side, 0, 0]);
  }
  // The dome, aft to fore: solid behind the small top panes; the small top panes either side of
  // the spine; the big side panes from the sill nearly to the spine; then the front glass.
  const glassAt = (row, i) => {
    const fromSill = Math.min(i, N - i - 1);
    return (row === 1 && fromSill >= 8 && fromSill < 11) || (row === 2 && fromSill >= 1 && fromSill < 9);
  };
  const pane = (id) => b.glass[id] ??= bin();
  const middle = [0, SILL + 0.3, 8.6];
  [[BACK, TOPS, 0], [TOPS, 8.0, 1], [8.0, 8.18, 0], [8.18, GLASS, 1], [GLASS, ARCH, 2]].forEach(([z0, z1, row], band) => {
    for (let h = 0; h < N * 2; h += 1) {
      const i = Math.floor(h / 2);
      const [a0, a1] = [ang(h / 2), ang((h + 1) / 2)];
      const corners = [skin(a0, z0), skin(a1, z0), skin(a1, z1), skin(a0, z1)];
      const mid = corners.reduce((sum, p) => add(sum, p, 0.25), [0, 0, 0]);
      const side = i < N / 2 ? 'port' : 'starboard';
      quad(glassAt(row, i) ? pane(`${side}-${band}`) : b.wall, corners, sub(middle, mid), undefined, [a0, a1, a1, a0].map((a) => inward(a)));
    }
  });
  const STEPS = 6;
  for (let r = 0; r < STEPS; r += 1) {
    const [z0, z1] = [ARCH + ((NOSE - ARCH) * r) / STEPS, ARCH + ((NOSE - ARCH) * (r + 1)) / STEPS];
    for (let i = 0; i < N; i += 1) {
      const corners = [skin(ang(i), z0), skin(ang(i + 1), z0), skin(ang(i + 1), z1), skin(ang(i), z1)];
      const mid = corners.reduce((sum, p) => add(sum, p, 0.25), [0, 0, 0]);
      const section = i < 10 ? 'port' : i < 14 ? 'center' : 'starboard';
      quad(pane(`bow-${section}`), corners, sub([0, SILL + 0.5, ARCH - 0.6], mid));
    }
  }

  // ---- The canopy's frame ----
  // Its section's two inner corners are turned, and it runs round in twice the dome's steps.
  const TURN = 2;
  const arc = (z, thick, depth, i0 = 0, i1 = N) => {
    const corner = (end) => Array.from({ length: TURN + 1 }, (_, k) => {
      const [s, c] = [Math.sin((k / TURN) * (Math.PI / 2)), Math.cos((k / TURN) * (Math.PI / 2))];
      return { a: 0.69 + 0.31 * s, d: end * (0.31 + 0.19 * c), in: s / (0.31 * thick), on: (end * c) / (0.19 * depth) };
    });
    const profile = [{ a: 0, d: -0.5, in: 0, on: -1 }, ...corner(-1), ...corner(1).reverse(), { a: 0, d: 0.5, in: 0, on: 1 }];
    const section = (i) => profile.map((e) => ({ p: add(skin(ang(i), z, e.a * thick), Z, e.d * depth), n: unit(add(inward(ang(i)).map((v) => v * e.in), Z, e.on)) }));
    for (let h = i0 * 2; h < i1 * 2; h += 1) {
      const [p, q] = [section(h / 2), section((h + 1) / 2)];
      for (let k = 0; k < profile.length - 1; k += 1) {
        const flat = k === 0 || k === TURN + 1 || k === profile.length - 2;
        const four = [p[k], q[k], q[k + 1], p[k + 1]];
        facet(flat ? b.frame : b.edge, four.map((e) => e.p), four.map((e) => e.n));
      }
    }
  };
  // A frame along the dome at angle a, from z0 to z1.
  const rail = (into, a, z0, z1, wide, thick) => {
    const tangent = [-Math.sin(a) * HALF, Math.cos(a) * RISE, 0];
    slab(into, skin(a, (z0 + z1) / 2, thick / 2), [tangent, inward(a), Z], [wide / 2, thick / 2, (z1 - z0) / 2]);
  };
  arc(BACK + 0.04, 0.064, 0.10);
  arc(TOPS, 0.045, 0.08, 7, 17);
  arc(8.09, 0.05, 0.16, 7, 17);
  arc(GLASS, 0.065, 0.12);
  arc(ARCH, 0.115, 0.26);
  for (const i of [8, 16]) rail(b.frame, ang(i), TOPS, GLASS, 0.06, 0.05);
  for (const i of [11, 13]) rail(b.frame, ang(i), TOPS, GLASS, 0.05, 0.05);
  for (const i of [1, 9, 15, 23]) rail(b.frame, ang(i), GLASS, ARCH, 0.095, 0.058);
  for (const side of [-1, 1]) {
    cube(b.frame, 0.12, 0.068, ARCH - BACK, side * (HALF - 0.06), SILL + 0.026, (BACK + ARCH) / 2);
    cube(b.edge, 0.028, 0.018, ARCH - BACK - 0.06, side * (HALF - 0.105), SILL + 0.066, (BACK + ARCH) / 2);
  }
  // The spine's two pipes, from the back wall to the arch.
  for (const x of [-0.1, 0.1]) {
    const a = Math.acos(x / HALF);
    rod(b.pipe, skin(a, BACK + 0.1, 0.05), skin(a, ARCH - 0.2, 0.05), 0.016, 6);
  }
  // The two upright bars splitting the front into three (frames 33, 26): from the dash's top, a
  // little forward, leaning back and in to the arch's crown, wider at their feet.
  for (const side of [-1, 1]) {
    const foot = [side * CANOPY.bars, DASH.top - 0.03, ARCH + 0.59];
    const head = skin(Math.acos(side * CANOPY.barsTop / HALF), ARCH + 0.035, 0.055);
    const points = [foot, add(foot, sub(head, foot), 0.37), add(foot, sub(head, foot), 0.74), head];
    points[1][2] += 0.065;
    points[2][2] += 0.08;
    // Curved from foot to crown, its four corners turned; the corners are the worn edge.
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const STEP = 12;
    const rings = Array.from({ length: STEP + 1 }, (_, r) => {
      const k = (r / STEP) * 3;
      const [w, d, c] = [0.091 - k * 0.008, 0.051 - k * 0.003, 0.022];
      const p = curve.getPoint(r / STEP).toArray();
      const run = curve.getTangent(r / STEP).toArray();
      return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sz], quarter) => [0, 1, 2, 3].map((e) => {
        const a = (quarter + e / 3) * (Math.PI / 2);
        const out = [Math.cos(a), 0, Math.sin(a)];
        const lean = out[0] * run[0] + out[2] * run[2];
        return { p: add(p, [sx * (w - c) + c * out[0], 0, sz * (d - c) + c * out[2]]), n: unit(add(out, run, -lean)), turned: e < 3 };
      }));
    });
    for (let r = 0; r < STEP; r += 1) {
      const [lo, hi] = [rings[r], rings[r + 1]];
      lo.forEach((point, k) => {
        const j = (k + 1) % lo.length;
        const four = [lo[k], lo[j], hi[j], hi[k]];
        facet(point.turned ? b.edge : b.frame, four.map((e) => e.p), four.map((e) => e.n));
      });
    }
    for (const a of [0.13, 0.24]) roundCap(b.pipe, [foot[0] + side * 0.035, foot[1] + a, foot[2] - a * 0.18 - 0.057], AFT, 0.007);
  }
  // The amber lamps along the arch's top (frames 26, 33): two boxes under its crown, a gap between
  // them, two rows of small lamps on their aft faces, a few white.
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * LAMPBOX.from, side * LAMPBOX.to];
    const bankAt = ([x, y, z]) => [x + (x0 + x1) / 2, y + (LAMPBOX.low + LAMPBOX.high) / 2, z];
    pressed(b.frame, chamfer(Math.abs(x1 - x0) / 2, 0.052, 0.021), LAMPBOX.z0, LAMPBOX.z1, 0.014, bankAt);
    bent(b.pipe, [[x0, LAMPBOX.low + 0.023, ARCH], [x0 + side * 0.06, LAMPBOX.low - 0.02, ARCH], [x1, LAMPBOX.low - 0.01, ARCH], [x1 + side * 0.09, LAMPBOX.high, ARCH]], 0.009, 6);
    for (let row = 0; row < 2; row += 1) {
      for (let k = 0; k < 8; k += 1) {
        if (hash(k * 1.7 + row * 5 + side) < 0.12) continue;
        const white = hash(k * 3.1 + row * 7 + (side > 0 ? 0 : 11)) > 0.72;
        lampBlock(white ? b.white : b.amber, 0.03, 0.018, 0.006, side * (LAMPBOX.from + 0.04 + k * 0.064), LAMPBOX.low + 0.028 + row * 0.035, LAMPBOX.z0 - 0.003);
      }
    }
  }

  // ---- The back wall (frame 25) ----
  // Upright from the floor to the dome: charcoal, the angular raised panels on it, small lamps in
  // columns in them, and the row of white lamps across the ceiling over it.
  quad(b.wall, [[-HALF, F, BACK], [HALF, F, BACK], [HALF, SILL, BACK], [-HALF, SILL, BACK]], Z);
  for (let i = 0; i < N; i += 1) {
    const [p, q] = [skin(ang(i), BACK), skin(ang(i + 1), BACK)];
    quad(b.wall, [[p[0], SILL, BACK], [q[0], SILL, BACK], q, p], Z);
  }
  const PANELS = [
    [[0.6, 2.32], [1.35, 2.32], [1.35, 2.8], [1.2, 2.95], [0.6, 2.95]],
    [[0.62, 3.05], [1.25, 3.05], [1.25, 3.4], [0.95, 3.95], [0.62, 3.95]],
    [[0.12, 3.05], [0.52, 3.05], [0.52, 4.0], [0.32, 4.22], [0.12, 4.22]],
    [[0.12, 2.32], [0.5, 2.32], [0.5, 2.88], [0.12, 2.95]],
  ];
  for (const side of [-1, 1]) {
    for (const [i, outline] of PANELS.entries()) {
      const cx = outline.reduce((sum, [x]) => sum + x, 0) / outline.length;
      const cy = outline.reduce((sum, [, y]) => sum + y, 0) / outline.length;
      // Its rings from the wall up over the lip and down into the well, corners rounded; the
      // slopes take smooth normals together, so the lip rolls the light.
      const high = i % 2 ? 0.084 : 0.103;
      const contour = ([kx, ky, z]) => rounded(outline.map(([x, y]) => [side * (cx + (x - cx) * kx), cy + (y - cy) * ky]), 0.035, 3).map(([x, y]) => [x, y, BACK + z]);
      const rings = [[1, 1, 0.007], [0.945, 0.952, high * 0.8], [0.937, 0.945, high * 0.94], [0.92, 0.93, high], [0.898, 0.912, high * 0.94], [0.885, 0.9, high * 0.8],
        [0.765, 0.81, 0.036], [0.75, 0.797, 0.026], [0.73, 0.78, 0.023]].map(contour);
      const slopes = bin();
      for (let r = 0; r < rings.length - 1; r += 1) {
        for (let k = 0; k < rings[r].length; k += 1) {
          const j = (k + 1) % rings[r].length;
          quad(slopes, [rings[r][k], rings[r][j], rings[r + 1][j], rings[r + 1][k]], Z);
        }
      }
      const eased = smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(slopes.position, 3)), 1);
      const outer = 3 * rings[0].length * 6;
      for (let v = 0; v < slopes.position.length / 3; v += 1) {
        const into = v >= outer ? b.frame : i % 2 ? b.raised : b.edge;
        into.position.push(...slopes.position.slice(v * 3, v * 3 + 3));
        into.normal.push(...new THREE.Vector3().fromBufferAttribute(eased.attributes.normal, v).toArray());
        into.uv.push(...slopes.uv.slice(v * 2, v * 2 + 2));
      }
      const floor = rings.at(-1);
      for (let k = 1; k < floor.length - 1; k += 1) tri(i % 2 ? b.dark : b.wall, floor[0], floor[k], floor[k + 1], Z);
    }
    const lockerAt = ([x, y, d]) => [side * 1.05 + x, F + 1.42 + y, BACK + d];
    pressed(b.raised, chamfer(0.115, 0.138, 0.035), 0.035, 0.125, 0.022, lockerAt);
    pressed(b.edge, chamfer(0.077, 0.106, 0.018), 0.122, 0.143, 0.008, lockerAt);
    rod(b.dark, lockerAt([0, 0.038, 0.144]), lockerAt([0, 0.038, 0.177]), 0.036, 12);
    roundCap(b.pipe, lockerAt([0, 0.038, 0.177]), Z, 0.018);
    for (const x of [-0.065, 0.065]) roundCap(b.dark, lockerAt([x, -0.077, 0.144]), Z, 0.009);
    const recess = ([x, y, d]) => [side * (0.88 + x), F + 0.79 + y, BACK + d];
    pressed(b.raised, chamfer(0.183, 0.166, 0.042), 0.018, 0.08, 0.024, recess);
    pressed(b.dark, chamfer(0.144, 0.122, 0.032), 0.075, 0.087, 0.008, recess);
    for (let k = 0; k < 4; k += 1) {
      const [x, y, z] = recess([0, -0.072 + 0.045 * k, 0.093]);
      cube(b.grille, 0.229 - 0.01 * k, 0.012, 0.014, x, y, z);
    }
    bent(b.pipe, [lockerAt([side * 0.09, -0.12, 0.12]), recess([0.29, 0.25, 0.13]),
      recess([0.28, 0.08, 0.16]), recess([0.22, -0.14, 0.07])], 0.015, 6);
    if (side > 0) {
      const x = 1.13;
      rod(b.raised, [x, 3.16, BACK + 0.081], [x, 3.63, BACK + 0.081], 0.095, 10);
      for (const y of [3.24, 3.43, 3.62]) {
        rod(b.pipe, [x, y - 0.02, BACK + 0.083], [x, y + 0.02, BACK + 0.083], 0.101, 10);
        cube(b.edge, 0.043, 0.051, 0.03, x + 0.032, y, BACK + 0.176);
      }
    }
    // Lamp columns in the outer upper panel and the inner one: red and amber, a white one or two.
    for (let k = 0; k < 6; k += 1) {
      lampBlock(hash(k * 1.9 + side) > 0.65 ? b.red : b.amber, 0.025, 0.018, 0.008, side * 0.72, 3.2 + k * 0.07, BACK + 0.083);
      if (k < 4) lampBlock(hash(k * 2.7 + side) > 0.5 ? b.red : b.white, 0.025, 0.018, 0.008, side * 0.78, 3.27 + k * 0.07, BACK + 0.083);
    }
    for (let k = 0; k < 3; k += 1) lampBlock(b.white, 0.02, 0.04, 0.008, side * 0.3, 3.45 + k * 0.1, BACK + 0.102);
    // A small box on the outer lower panel, its face a column of lamps.
    cube(b.raised, 0.16, 0.2, 0.08, side * 1.24, 2.62, BACK + 0.07);
    face(b.panel, 'column', [side * 1.24, 2.62, BACK + 0.11], X, Y, 0.06, 0.18, 0.001);
  }
  cube(b.raised, 0.16, 1.35, 0.03, 0, 3.72, BACK + 0.015);
  // The ceiling's lamps at the back: nine small white ones in a dark strip under the crown.
  const strip = CROWN - 0.12;
  const reach = HALF * Math.sqrt(1 - ((strip - SILL) / RISE) ** 2);
  cube(b.raised, 2 * reach - 0.04, 0.034, 0.15, 0, strip + 0.015, BACK + 0.2);
  for (let k = 0; k < 9; k += 1) {
    const x = (k - 4) * 0.105;
    cube(b.edge, 0.082, 0.021, 0.09, x, strip, BACK + 0.2);
    pressed(b.white, chamfer(0.031, 0.035, 0.008), -0.005, 0.005, 0.004, ([a, c, d]) => [x + a, strip - 0.012 - d, BACK + 0.2 + c]);
  }

  // ---- The side walls under the sill and the dome's solid sides aft ----
  for (const side of [-1, 1]) {
    const x = side * (HALF - 0.008);
    // A breaker panel low on each wall beside the seats behind, a column of lamps forward of it.
    cube(b.dark, 0.016, 0.42, 0.72, x, F + 0.36, 8.45);
    face(b.panel, 'back', [x, F + 0.36, 8.3], [0, 0, side], Y, 0.38, 0.24, 0.01);
    face(b.panel, 'column', [x, F + 0.36, 8.66], [0, 0, side], Y, 0.12, 0.36, 0.01);
    // Cable bundles low along the wall.
    for (const [dy, dz] of [[0, 0], [0.04, 0.012], [0.02, 0.04]]) rod(b.grille, [side * (HALF - 0.05 - dz), F + 0.08 + dy, BACK], [side * (HALF - 0.05 - dz), F + 0.08 + dy, 8.05], 0.016, 5);
    // Angled panels on the solid dome aft, each with a column of lamps (frame 28).
    for (const [i0, i1] of side > 0 ? [[1, 4], [4, 7]] : [[17, 20], [20, 23]]) {
      const a = ang((i0 + i1) / 2);
      const c = skin(a, 7.55, 0.02);
      const n = inward(a);
      const tangent = unit([-Math.sin(a) * HALF, Math.cos(a) * RISE, 0]);
      const wide = Math.hypot(...sub(skin(ang(i1), BACK), skin(ang(i0), BACK))) - 0.06;
      pressed(b.raised, chamfer(wide / 2, 0.5, 0.03), -0.015, 0.016, 0.014, ([x, y, d]) => add(add(add(c, tangent, x), Z, y), n, d));
      face(b.panel, 'column', add(c, n, 0.016), unit(cross(Z, n)), Z, Math.min(wide, 0.3), 0.85, 0.001);
    }
    const panelX = side * 1.27;
    for (let k = 0; k < 3; k += 1) {
      const y = F + 0.68 + k * 0.16;
      const z = BACK + 0.44 + k * 0.022;
      rod(b.dark, [panelX, y, z], [panelX - side * 0.085, y, z], 0.063, 12);
      roundCap(b.edge, [panelX - side * 0.085, y, z], [-side, 0, 0], 0.053);
    }
  }
}

function buildConsoles(zone, b, look, s) {
  // ---- The dash ----
  // Its body from the arch forward under the glass, the space for the pilot's legs under it, its
  // aft face painted with keys and lamps, the strip of lamps along its top under the glass, and the
  // kick plate.
  cube(b.wall, 2 * HALF, DASH.top - DASH.low, NOSE - DASH.face, 0, (DASH.top + DASH.low) / 2, (DASH.face + NOSE) / 2);
  face(b.panel, 'dash', [0, (DASH.top + DASH.low) / 2, DASH.face], [-1, 0, 0], Y, 2 * HALF - 0.02, DASH.top - DASH.low - 0.02, 0.002);
  cube(b.dark, 2 * HALF, DASH.low - F, NOSE - DASH.kick, 0, (DASH.low + F) / 2, (DASH.kick + NOSE) / 2);
  face(b.panel, 'kick', [0, (DASH.low + F) / 2, DASH.kick], [-1, 0, 0], Y, 0.7, DASH.low - F - 0.04, 0.002);
  for (const side of [-1, 1]) cube(b.dark, 0.2, DASH.low - F, DASH.kick - DASH.face, side * 0.5, (DASH.low + F) / 2, (DASH.face + DASH.kick) / 2);
  face(b.panel, 'dashTop', [0, DASH.top, DASH.face + 0.07], [-1, 0, 0], Z, 1.7, 0.12, 0.002);
  cube(b.frame, 2 * HALF, 0.03, 0.04, 0, DASH.top - 0.005, DASH.face + 0.005);
  // Toggles standing on the dash's top, and a small housing either side of the screens.
  for (let i = 0; i < 9; i += 1) {
    const x = 0.95 - i * 0.24;
    if (Math.abs(x) < 0.12) continue;
    cube(b.dark, 0.06, 0.03, 0.05, x, DASH.top + 0.015, DASH.face + 0.2);
    rod(b.chrome, [x, DASH.top + 0.03, DASH.face + 0.2], [x, DASH.top + 0.065, DASH.face + 0.19], 0.004, 4);
  }
  for (const side of [-1, 1]) {
    cube(b.raised, 0.16, 0.08, 0.14, side * 1.05, DASH.top + 0.04, DASH.face + 0.25);
    lampBlock(b.amber, 0.03, 0.012, 0.006, side * 1.0, DASH.top + 0.055, DASH.face + 0.177);
    lampBlock(b.red, 0.03, 0.012, 0.006, side * 1.08, DASH.top + 0.055, DASH.face + 0.177);
  }

  // ---- The port consoles and the lever on its stalk (frame 28) ----
  for (const box of [PORT, WALL]) {
    cube(b.wall, box.x1 - box.x0, box.top - box.low, box.z1 - box.z0, (box.x0 + box.x1) / 2, (box.top + box.low) / 2, (box.z0 + box.z1) / 2);
    face(b.panel, 'column', [(box.x0 + box.x1) / 2, box.top, (box.z0 + box.z1) / 2], [-1, 0, 0], Z, box.x1 - box.x0 - 0.03, box.z1 - box.z0 - 0.04, 0.002);
    face(b.panel, 'column', [box.x0, (box.top + box.low) / 2, (box.z0 + box.z1) / 2], Y, AFT, box.top - box.low - 0.03, Math.min(0.5, box.z1 - box.z0 - 0.04), 0.002);
    cube(b.frame, 0.03, 0.03, box.z1 - box.z0, box.x0 + 0.015, box.top + 0.012, (box.z0 + box.z1) / 2);
  }
  const [sx, sy, sz] = FIT.stalk;
  cube(b.raised, 0.084, 0.035, 0.12, sx, PORT.top + 0.017, sz);
  rod(b.pipe, [sx + 0.018, PORT.top + 0.025, sz + 0.028], [sx, sy, sz], 0.023, 10);
  rod(b.edge, [sx - 0.067, sy, sz], [sx + 0.09, sy, sz], 0.023, 12);
  rod(b.pipe, [sx - 0.038, sy, sz], [sx + 0.052, sy, sz], 0.025, 12);
  for (const x of [sx - 0.052, sx + 0.065]) rod(b.dark, [x - 0.003, sy, sz], [x + 0.003, sy, sz], 0.024, 12);
  roundCap(b.edge, [sx - 0.067, sy, sz], [-1, 0, 0], 0.02);

  // ---- The throttle bank at the pilot's right (frame 29) ----
  // Its cabinet, the shelf under the levers painted with keys, the upright panel behind with the
  // lit red and blue keys and the grille, and the cabinet outboard of it running into the dash.
  cube(b.dark, BANK.x0 - BANK.x1, BANK.shelf - BANK.low, BANK.z1 - BANK.z0, (BANK.x0 + BANK.x1) / 2, (BANK.shelf + BANK.low) / 2, (BANK.z0 + BANK.z1) / 2);
  face(b.panel, 'shelf', [(BANK.x0 + BANK.x1) / 2, BANK.shelf, (BANK.z0 + BANK.z1) / 2 - 0.02], [-1, 0, 0], Z, BANK.x0 - BANK.x1 - 0.03, BANK.z1 - BANK.z0 - 0.07, 0.002);
  const bankAt = ([x, y, z]) => [-0.626 - x, F + 0.704 + y * 0.94 + z * 0.34, BANK.z1 - 0.055 + y * 0.34 - z * 0.94];
  const bankNormal = [0, 0.34, -0.94];
  pressed(b.wall, chamfer(0.225, 0.102, 0.023), -0.062, 0.012, 0.014, bankAt);
  pressed(b.dark, chamfer(0.192, 0.080, 0.018), 0.012, 0.019, 0.003, bankAt);
  for (const offset of [-0.041, 0.038]) {
    pressed(b.seatMetal, chamfer(0.174, 0.034, 0.011), 0.019, 0.025, 0.003, ([x, y, z]) => bankAt([x, y + offset, z]));
  }
  const toggleAt = ([x, y, z]) => bankAt([x - 0.098, y + 0.037, z + y * 0.26]);
  pressed(b.dark, chamfer(0.029, 0.025, 0.008), 0.025, 0.041, 0.004, toggleAt);
  pressed(b.edge, chamfer(0.021, 0.023, 0.007), 0.037, 0.056, 0.006, toggleAt);
  for (let k = 0; k < 4; k += 1) {
    const x = -0.027 + k * 0.035;
    const socket = bankAt([x, 0.038, 0.024]);
    roundCap(b.dark, socket, bankNormal, 0.011);
    roundCap(b.red, add(socket, bankNormal, 0.005), bankNormal, 0.0065);
    const knob = bankAt([x - 0.039, -0.041, 0.025]);
    rod(b.raised, knob, add(knob, bankNormal, 0.012), 0.017, 10);
    rod(b.pipe, add(knob, bankNormal, 0.012), add(knob, bankNormal, 0.018), 0.014, 10);
    roundCap(b.edge, add(knob, bankNormal, 0.016), bankNormal, 0.009);
  }
  for (const x of [-0.202, 0.202]) for (const y of [-0.071, 0.071]) roundCap(b.edge, bankAt([x, y, 0.012]), bankNormal, 0.006);
  face(b.panel, 'bank', [STAR.x1 + 0.31, (STAR.top + STAR.low) / 2, STAR.z0], [-1, 0, 0], Y, 0.52, STAR.top - STAR.low - 0.04, 0.004);
  face(b.panel, 'column', [BANK.x0, (BANK.shelf + BANK.low) / 2, (BANK.z0 + BANK.z1) / 2], [0, 0, -1], Y, 0.22, BANK.shelf - BANK.low - 0.03, 0.002);
  cube(b.dark, STAR.x0 - STAR.x1, STAR.top - STAR.low, STAR.z1 - STAR.z0, (STAR.x0 + STAR.x1) / 2, (STAR.top + STAR.low) / 2, (STAR.z0 + STAR.z1) / 2);
  face(b.panel, 'starTop', [(STAR.x0 + STAR.x1) / 2, STAR.top, (STAR.z0 + STAR.z1) / 2], [-1, 0, 0], Z, STAR.x0 - STAR.x1 - 0.04, STAR.z1 - STAR.z0 - 0.04, 0.002);
  // The levers' collars on the shelf, and the three levers: the two inboard the sublight
  // throttles, the outboard the hyperdrive.
  for (const x of LEVERS) rod(b.chrome, [x, BANK.shelf, PIVOT.z], [x, BANK.shelf + 0.025, PIVOT.z], 0.022, 10);
  const throttle = part(zone, 'razorcrest-hyperdrive', LEVERS[1], PIVOT.y + 0.02, PIVOT.z);
  const levers = LEVERS.map((x, i) => {
    const lever = part(throttle, `razorcrest-lever-${i}`, x - LEVERS[1], 0, 0);
    const heap = bin();
    const grip = bin();
    const long = LEVER.long + (i === 2 ? 0.03 : 0);
    rod(heap, [0, 0, 0], [0, long * 0.6, 0], 0.014, 10);
    rod(heap, [0, long * 0.6, 0], [0, long - 0.02, -0.012], 0.019, 10);
    pressed(grip, chamfer(0.027, 0.038, 0.014), -0.053, 0.004, 0.016, ([x, y, z]) => [x, y + long + 0.018, z]);
    for (const y of [long + 0.01, long + 0.025, long + 0.04]) cube(heap, 0.034, 0.004, 0.004, 0, y, -0.054);
    mesh(lever, heap, s.pipe);
    mesh(lever, grip, look.edge);
    return lever;
  });
  hitBox(throttle, '', 0.28, 0.22, 0.18, 0, 0.1, -0.02);

  // ---- The ball knob on its stalk (frame 32) ----
  const [kx, ky, kz] = KNOB.at;
  cube(b.dark, 0.09, KNOB.foot - BANK.low, 0.12, kx, (KNOB.foot + BANK.low) / 2, kz);
  cube(b.raised, 0.1, 0.012, 0.13, kx, KNOB.foot + 0.006, kz);
  rod(b.chrome, [kx, KNOB.foot, kz], [kx, ky - KNOB.r, kz], 0.004, 6);
  const knob = part(zone, 'razorcrest-knob', 0, 0, 0);
  knob.add(new THREE.Mesh(new THREE.SphereGeometry(KNOB.r, 20, 14), look.silver));
  hitBox(knob, '', 0.08, 0.08, 0.08, 0, 0, 0);

  // ---- The hooded nav screen ahead and right (frame 30), and the panel beside it ----
  const eye = PILOT.eye;
  const navAt = FIT.nav.at;
  const nav = faced(zone, 'razorcrest-nav', navAt, unit([0.09, 0.59, -0.8]));
  nav.rotateZ(-0.085);
  const [nw, nh] = FIT.nav.size;
  const navHeap = { dark: bin(), raised: bin(), chrome: bin(), recess: bin() };
  pressed(navHeap.dark, chamfer(nw / 2 + 0.103, nh / 2 + 0.062, 0.028), -0.081, -0.01, 0.016, identity);
  for (let k = 0; k < 9; k += 1) cube(navHeap.raised, 0.038, 0.008, 0.006, (k - 4) * 0.041, nh / 2 - 0.034, -0.082);
  // The frame round the screen, the plates either side cut with steps as frame 30 shows them, and
  // a handle either side.
  for (const side of [-1, 1]) {
    const sidePlate = ([x, y, z]) => [x + side * (nw / 2 + 0.050), y, z];
    pressed(navHeap.raised, chamfer(0.05, nh / 2 + 0.033, 0.012), -0.016, 0.017, 0.009, sidePlate);
    pressed(navHeap.recess, [[-0.029, -0.12], [0.025, -0.12], [0.025, 0.018], [0.032, 0.033], [0.032, 0.116], [-0.029, 0.116]], 0.016, 0.023, 0.003, sidePlate);
    for (let k = 0; k < 10; k += 1) cube(navHeap.dark, 0.012 + (k % 3) * 0.004, 0.0025, 0.002, side * (nw / 2 + 0.035 + (k % 3) * 0.018), nh * (0.31 - Math.floor(k / 3) * 0.19), 0.024);
    for (const y of [-0.123, 0.123]) roundCap(navHeap.chrome, sidePlate([0, y, 0.018]), Z, 0.005);
    const hx = side * (nw / 2 + 0.115);
    bent(navHeap.chrome, [[hx - side * 0.02, nh * 0.3, 0.0], [hx, nh * 0.3, 0.02], [hx, -nh * 0.3, 0.02], [hx - side * 0.02, -nh * 0.3, 0.0]], 0.008, 6);
  }
  cube(navHeap.raised, nw + 0.2, 0.045, 0.036, 0, nh / 2 + 0.022, 0);
  // The lower pull is an opening through its own tab. The four plates leave the opening clear.
  const pullAt = ([x, y, z]) => [x, y - nh / 2, z];
  const pull = [
    [[-0.31, 0], [0.31, 0], [0.301, -0.029], [-0.301, -0.029]],
    [[-0.135, -0.029], [-0.095, -0.029], [-0.074, -0.059], [-0.064, -0.088], [-0.102, -0.088]],
    [[0.095, -0.029], [0.135, -0.029], [0.102, -0.088], [0.064, -0.088], [0.074, -0.059]],
    [[-0.074, -0.059], [0.074, -0.059], [0.102, -0.088], [-0.102, -0.088]],
  ];
  pull.forEach((outline) => pressed(navHeap.raised, outline, -0.027, 0.014, 0.005, pullAt, true));
  const hoodAt = ([x, d, y]) => [x, nh / 2 + 0.035 - d * 0.11 + y, d + 0.035];
  pressed(navHeap.raised, chamfer(nw / 2 + 0.109, 0.091, 0.018), -0.008, 0.021, 0.009, hoodAt);
  for (const side of [-1, 1]) {
    const cx = side * (nw / 2 + 0.1);
    const cheek = [[cx, nh / 2 + 0.055, -0.02], [cx, nh / 2 + 0.055, 0.14], [cx, nh * 0.15, 0.02], [cx, nh * 0.15, -0.02]];
    quad(navHeap.dark, cheek, [-side, 0, 0]);
    quad(navHeap.dark, cheek, [side, 0, 0]);
  }
  mesh(nav, navHeap.dark, look.shell);
  mesh(nav, navHeap.raised, look.navMetal);
  mesh(nav, navHeap.recess, look.raised);
  mesh(nav, navHeap.chrome, look.edge);
  const navScreen = display(nav, 'razorcrest-nav-screen', nw, nh, 900, 0, 0, 0.003);
  hitBox(nav, '', nw + 0.24, nh + 0.12, 0.2, 0, 0, 0.02);
  // The side panel: two red round lamps, toggles, amber LEDs.
  const sideAt = [navAt[0] - nw / 2 - 0.24, navAt[1] - 0.02, navAt[2] + 0.04];
  const navSide = faced(zone, 'razorcrest-nav-side', sideAt, unit([0.16, 0.55, -0.82]));
  navSide.rotateZ(-0.04);
  const sideHeap = bin();
  slab(sideHeap, [0, 0, -0.03], [X, Y, Z], [0.08, 0.115, 0.03]);
  mesh(navSide, sideHeap, look.shell);
  const sidePanel = bin();
  quad(sidePanel, [[-0.07, -0.1, 0.002], [0.07, -0.1, 0.002], [0.07, 0.1, 0.002], [-0.07, 0.1, 0.002]], Z, cellUv('navSide'));
  mesh(navSide, sidePanel, look.panel);
  const redLamps = [basic(RED), basic(RED)];
  redLamps.forEach((material, i) => {
    const made = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.012, 0.01, 24), material);
    made.rotation.x = Math.PI / 2;
    made.position.set((i ? 1 : -1) * 0.028, 0.06, 0.008);
    navSide.add(made);
  });
  const navKeys = { dark: bin(), edge: bin(), amber: bin() };
  for (const x of [-0.022, 0.025]) {
    roundCap(navKeys.dark, [x, -0.028, 0.003], Z, 0.012);
    rod(navKeys.edge, [x, -0.028, 0.007], [x, -0.019, 0.024], 0.004, 8);
  }
  for (let k = 0; k < 5; k += 1) roundCap(navKeys.amber, [(k - 2) * 0.025, -0.074, 0.002], Z, 0.004);
  mesh(navSide, navKeys.dark, look.charcoal);
  mesh(navSide, navKeys.edge, look.edge);
  mesh(navSide, navKeys.amber, s.amberLamp);

  // ---- The scope ahead and left, listing the sessions ----
  const scopeAt = FIT.scope.at;
  const scopeGroup = faced(zone, 'razorcrest-scope', scopeAt, unit(sub(eye, scopeAt)));
  const [cw, ch] = FIT.scope.size;
  const scopeHeap = { dark: bin(), raised: bin() };
  slab(scopeHeap.dark, [0, 0, -0.04], [X, Y, Z], [cw / 2 + 0.03, ch / 2 + 0.03, 0.04]);
  for (const side of [-1, 1]) {
    slab(scopeHeap.raised, [side * (cw / 2 + 0.018), 0, 0.006], [X, Y, Z], [0.012, ch / 2 + 0.02, 0.008]);
    slab(scopeHeap.raised, [0, side * (ch / 2 + 0.018), 0.006], [X, Y, Z], [cw / 2 + 0.03, 0.012, 0.008]);
  }
  slab(scopeHeap.dark, [0, ch / 2 + 0.035, 0.04], [X, unit([0, 1, -0.2]), Z], [cw / 2 + 0.03, 0.006, 0.06]);
  mesh(scopeGroup, scopeHeap.dark, look.shell);
  mesh(scopeGroup, scopeHeap.raised, look.seatMetal);
  const scope = display(scopeGroup, 'razorcrest-scope-screen', cw, ch, 1000, 0, 0, 0.003);
  hitBox(scopeGroup, '', cw + 0.08, ch + 0.08, 0.12, 0, 0, 0.02);
  const dialAt = ([x, y, z]) => [0.94 - x, F + 0.77 + y * 0.88 + z * 0.47, 9.55 + y * 0.47 - z * 0.88];
  const dialNormal = [0, 0.47, -0.88];
  pressed(b.wall, chamfer(0.221, 0.09, 0.026), -0.045, 0.006, 0.016, dialAt);
  const dial = dialAt([-0.101, 0.007, 0.009]);
  roundCap(b.edge, dial, dialNormal, 0.055);
  for (let k = 0; k < 12; k += 1) {
    const a = k * TAU / 12;
    const at = dialAt([-0.101 + Math.cos(a) * 0.038, 0.007 + Math.sin(a) * 0.038, 0.017]);
    roundCap(b.dark, at, dialNormal, 0.0027);
  }
  rod(b.red, dialAt([-0.102, -0.006, 0.018]), dialAt([-0.12, 0.034, 0.018]), 0.0024, 5);
  for (let k = 0; k < 7; k += 1) {
    const x = -0.008 + (k % 4) * 0.038;
    const y = k > 3 ? -0.032 : 0.042;
    roundCap(k === 3 ? b.amber : b.red, dialAt([x, y, 0.014]), dialNormal, 0.006);
    rod(b.pipe, dialAt([x, y - 0.019, 0.01]), dialAt([x, y - 0.016, 0.021]), 0.004, 6);
  }

  // ---- The roof over the front: the round gauges (frame 27) and the row of switches ----
  const roof = faced(zone, 'razorcrest-overhead', GAUGES.at, GAUGES.n);
  const [gw, gh] = GAUGES.size;
  const roofHeap = { dark: bin(), raised: bin(), edge: bin(), panel: bin() };
  slab(roofHeap.dark, [0, 0, -0.03], [X, Y, Z], [gw / 2 + 0.03, gh / 2 + 0.03, 0.03]);
  face(roofHeap.panel, 'gauges', [0, 0, 0], X, Y, gw, gh, 0.002);
  for (let i = 0; i < 3; i += 1) {
    // A turned bezel standing round each face, rolled over at its lip.
    turnedPiece(roofHeap.edge, [gw * (-0.3 + i * 0.3), 0, 0], X, Y, Z, [[0.0895, 0, 1, 0], [0.0895, 0.017, 1, 0.2], [0.0875, 0.0205, 0.7, 0.7], [0.0845, 0.022, 0, 1], [0.0815, 0.0205, -0.7, 0.7], [0.079, 0.016, -1, 0.3], [0.077, 0.003, -1, 0.3]], 48);
  }
  slab(roofHeap.raised, [0, -gh / 2 - 0.03, 0.0], [X, Y, Z], [gw / 2 + 0.03, 0.022, 0.035]);
  mesh(roof, roofHeap.dark, look.charcoal);
  mesh(roof, roofHeap.raised, look.raised);
  mesh(roof, roofHeap.edge, look.edge);
  mesh(roof, roofHeap.panel, look.panel);
  hitBox(roof, '', gw + 0.1, gh + 0.12, 0.12, 0, -0.03, 0);
  // Under the gauges, the row of slanted lamps and the row of switches that throws them.
  const roofLamps = [];
  for (let k = 0; k < 5; k += 1) {
    const made = new THREE.Mesh(roundedBox(0.05, 0.016, 0.008, 0.004, 2), basic('#EDEDE6'));
    made.position.set(-0.2 + k * 0.1, -gh / 2 - 0.03, 0.037);
    made.rotation.z = 0.5;
    roof.add(made);
    roofLamps.push(made);
  }
  const switches = new THREE.Group();
  switches.position.set(0, -gh / 2 - 0.055, 0.02);
  roof.add(switches);
  const sticks = bin();
  for (let k = 0; k < 6; k += 1) rod(sticks, [-0.25 + k * 0.1, 0, 0], [-0.25 + k * 0.1, -0.035, 0], 0.0045, 5);
  mesh(switches, sticks, s.chrome);
  return { levers, knob, switches, roofLamps, scope, navScreen, redLamps };
}

function buildSeating(zone, b, look, s) {
  // ---- The seats ----
  pilotSeat(b);
  const helm = part(zone, 'razorcrest-helm', PILOT.eye[0], F, PILOT.eye[2]);
  hitBox(helm, '', 0.57, 0.68, 0.55, 0, 0.34, -0.05);
  hitBox(helm, '', 0.49, 0.47, 0.13, 0, 0.88, -0.33);
  FIT.rearSeats.forEach((at, i) => {
    passengerSeat(b, at, i ? b.grey : b.maroon);
    const seat = part(zone, i ? 'razorcrest-seat-starboard' : 'razorcrest-seat-port', at[0], F, at[1]);
    hitBox(seat, '', 0.52, 0.75, 0.5, 0, 0.38, -0.05);
  });
  passengerSeat(b, PERCH, b.maroon, true);
  const perch = part(zone, 'razorcrest-passenger', PERCH[0], F, PERCH[1]);
  hitBox(perch, '', 0.43, 0.94, 0.35, 0, 0.49, -0.02);

  // ---- The pram, empty, floating at the pilot's right (frame 28) ----
  const pram = part(zone, 'razorcrest-pram', ...FIT.pram.at);
  const pr = FIT.pram.across / 2;
  const cradle = { hull: bin(), lip: bin(), trim: bin(), light: bin() };
  const shellAt = new THREE.Matrix4().makeScale(1, 0.86, 1.13);
  const pramHood = new THREE.Matrix4().makeRotationX(-0.83)
    .multiply(new THREE.Matrix4().makeScale(1, 0.83, 1.09))
    .setPosition(0, 0.034, -0.044);
  const shell = (matrix, start, heap, radius) => {
    const dome = new THREE.SphereGeometry(radius, 32, 12, 0, TAU, start, Math.PI / 2);
    append(heap, dome, matrix);
    dome.dispose();
  };
  const lining = bin();
  const lid = bin();
  shell(shellAt, Math.PI / 2, cradle.hull, pr);
  shell(shellAt, Math.PI / 2, lining, pr * 0.91);
  shell(pramHood, 0, cradle.hull, pr * 0.986);
  shell(pramHood, 0, lid, pr * 0.927);
  const lip = new THREE.TorusGeometry(pr * 0.95, 0.008, 10, 48);
  lip.rotateX(Math.PI / 2);
  append(cradle.lip, lip, shellAt);
  append(cradle.lip, lip, pramHood);
  lip.dispose();
  for (const side of [-1, 1]) {
    const x = side * (pr - 0.007);
    rod(cradle.trim, [x, -0.009, -0.078], [x, -0.009, 0.028], 0.014, 8);
    roundCap(cradle.lip, [x, -0.009, 0.027], Z, 0.01);
    for (const z of [-0.056, 0.056]) {
      const y = -0.12;
      const podX = side * 0.058;
      const at = ([x, a, b]) => [podX + x, b, z + a];
      pressed(cradle.trim, chamfer(0.031, 0.044, 0.013), y - 0.038, y + 0.014, 0.009, at);
      rod(cradle.lip, [podX, y - 0.032, z], [podX, y - 0.043, z], 0.021, 10);
      roundCap(cradle.light, [podX, y - 0.04, z], [0, -1, 0], 0.009);
    }
  }
  for (let k = 0; k < 4; k += 1) {
    const x = (k - 1.5) * 0.019;
    const z = Math.sqrt(1 - (x / pr) ** 2 - 0.12) * pr * 1.13;
    cube(cradle.trim, 0.016, 0.009, 0.004, x, -0.043, z);
    cube(cradle.light, 0.008, 0.004, 0.003, x, -0.043, z + 0.003);
  }
  mesh(pram, cradle.hull, look.pramShell);
  mesh(pram, cradle.lip, look.edge);
  mesh(pram, cradle.trim, look.raised);
  mesh(pram, cradle.light, s.amberLamp);
  mesh(pram, lining, look.lining);
  mesh(pram, lid, look.lidLining);
  return pram;
}

function buildServiceRecess(zone, b, look) {
  // ---- The service recess (generated 01) ----
  const { x0: hx0, x1: hx1, z0: hz0, z1: hz1 } = HATCH;
  for (const z of [hz0, hz1]) cube(b.raised, hx1 - hx0 + 0.06, 0.025, 0.03, (hx0 + hx1) / 2, F + 0.012, z + (z === hz0 ? -0.015 : 0.015));
  for (const x of [hx0, hx1]) cube(b.raised, 0.03, 0.025, hz1 - hz0, x + (x === hx0 ? -0.015 : 0.015), F + 0.012, (hz0 + hz1) / 2);
  quad(b.service, [[hx0, SPACE.high, hz0], [hx1, SPACE.high, hz0], [hx1, F, hz0], [hx0, F, hz0]], Z);
  quad(b.service, [[hx0, SPACE.high, hz1], [hx1, SPACE.high, hz1], [hx1, F, hz1], [hx0, F, hz1]], AFT);
  quad(b.service, [[hx0, SPACE.high, hz0], [hx0, SPACE.high, hz1], [hx0, F, hz1], [hx0, F, hz0]], X);
  quad(b.service, [[hx1, SPACE.high, hz0], [hx1, SPACE.high, hz1], [hx1, F, hz1], [hx1, F, hz0]], [-1, 0, 0]);
  const crawl = part(zone, 'razorcrest-crawl', hx1, F, (hz0 + hz1) / 2);
  const cover = new THREE.Group();
  crawl.add(cover);
  const coverHeap = { plate: bin(), rib: bin(), grip: bin() };
  const coverAt = ([x, z, y]) => [x - (hx1 - hx0) / 2, y, z];
  pressed(coverHeap.plate, chamfer((hx1 - hx0 - 0.01) / 2, (hz1 - hz0 - 0.01) / 2, 0.042), 0, 0.027, 0.008, coverAt);
  for (let k = 0; k < 3; k += 1) cube(coverHeap.rib, hx1 - hx0 - 0.08, 0.012, 0.03, -(hx1 - hx0) / 2, 0.03, -0.18 + k * 0.18);
  const pullX = -(hx1 - hx0) + 0.074;
  bent(coverHeap.grip, [[pullX, 0.032, -0.082], [pullX, 0.059, -0.066], [pullX, 0.059, 0.066], [pullX, 0.032, 0.082]], 0.008, 8);
  for (const z of [-0.19, 0.19]) rod(coverHeap.rib, [-0.018, 0.027, z - 0.034], [-0.018, 0.027, z + 0.034], 0.015, 10);
  mesh(cover, coverHeap.plate, look.recess);
  mesh(cover, coverHeap.rib, look.seatMetal);
  mesh(cover, coverHeap.grip, look.edge);
  hitBox(crawl, '', hx1 - hx0 + 0.1, 0.25, hz1 - hz0 + 0.1, -(hx1 - hx0) / 2, 0.1, 0);
  // The space: a dark box packed with red cables running fore and aft and looping up toward the
  // hatch, grey conduits and boxes along its walls, white point lamps in rows, a grille.
  const { x0: c0, x1: c1, z0: d0, z1: d1, low, high } = SPACE;
  quad(b.service, [[c0, low, d0], [c1, low, d0], [c1, low, d1], [c0, low, d1]], Y);
  quad(b.service, [[c1, low, d0], [c1, high, d0], [c1, high, d1], [c1, low, d1]], [-1, 0, 0]);
  quad(b.service, [[c0, low, d0], [c0, high, d0], [c0, high, d1], [c0, low, d1]], X);
  quad(b.service, [[c0, low, d0], [c1, low, d0], [c1, high, d0], [c0, high, d0]], Z);
  quad(b.service, [[c0, low, d1], [c1, low, d1], [c1, high, d1], [c0, high, d1]], AFT);
  for (let k = 0; k < 9; k += 1) {
    const x = hx0 - 0.37 + 0.083 * k;
    const y = high - 0.28 - 0.22 * hash(k * 1.3);
    const mid = (hz0 + hz1) / 2;
    const swap = (k % 3 === 0 ? 0.38 : -0.12) * (1 - k * 0.12);
    const r = 0.018 + 0.016 * hash(k * 2.3);
    bent(k % 3 === 0 ? b.cable : b.cableDark,
      [[x, high - 0.22, d0 + 0.04], [x + 0.03, y - 0.1, mid - 0.57], [x + swap, y - 0.26, mid], [x + swap * 0.83, y - 0.38, mid + 0.32], [x + swap, low + 0.22, d1 - 0.025]], r, 10);
  }
  for (let k = 0; k < 6; k += 1) rod(b.pipe, [c0 + 0.2 + k * 0.24, low + 0.02, d0 + 0.02], [c0 + 0.2 + k * 0.24, low + 0.02, d1 - 0.02], 0.022, 6);
  for (const [x, z, w, h, d] of [[c1 - 0.15, 8.6, 0.27, 0.45, 0.5], [c1 - 0.12, 10.0, 0.22, 0.6, 0.4], [c0 + 0.2, 9.2, 0.35, 0.35, 0.7], [0.4, d1 - 0.12, 0.6, 0.8, 0.2]]) {
    cube(b.seatMetal, w, h, d, x, low + h / 2, z);
    for (let k = 0; k < 5; k += 1) cube(b.grille, w * 0.61, 0.012, 0.011, x, low + h - 0.06 - k * 0.032, z - d / 2);
  }
  for (const z of [d0 + 0.24, hz0 - 0.17, hz1 + 0.13]) {
    const ribAt = ([x, y, d]) => [c1 - x, y, z + d];
    pressed(b.warmBack, [[0, low], [0.14, low], [0.085, low + 0.28], [0.085, high - 0.16], [0.17, high], [0, high]], -0.038, 0.038, 0.014, ribAt);
  }
  for (let k = 0; k < 3; k += 1) for (const x of [c0 + 0.06, c1 - 0.10]) {
    const y = low + 0.94 + k * 0.125;
    rod(b.pipe, [x, y, d0 + 0.025], [x, y, d1 - 0.025], 0.03 + k * 0.003, 10);
    for (const z of [d0 + 0.35, hz0 - 0.05, hz1 + 0.04]) rod(b.edge, [x, y, z - 0.016], [x, y, z + 0.016], 0.037 + k * 0.003, 10);
  }
  for (const [x, y, z] of [[c1 - 0.16, high - 0.38, hz0 + 0.12], [c1 - 0.14, high - 0.56, hz1 + 0.13], [hx0 - 0.23, high - 0.61, hz1 - 0.18]]) {
    const at = [x, y, z];
    const n = [-1, 0, 0];
    roundCap(b.raised, at, n, 0.045);
    roundCap(b.amber, add(at, n, 0.005), n, 0.031);
    for (const d of [-0.016, 0.016]) rod(b.edge, [x - 0.015, y - 0.029, z + d], [x - 0.015, y + 0.029, z + d], 0.004, 6);
    glow(zone, '#FFC47E', 0.18, x - 0.02, y, z, 0.34);
  }
  return cover;
}

function buildLadderHead(zone, b) {
  // ---- The ladder's head: the rim round the well, its collar down to the corridor, the grips ----
  for (const z of [W0, W1]) cube(b.raised, 2 * WX + 0.1, 0.03, 0.05, 0, F + 0.015, z + (z === W0 ? -0.025 : 0.025));
  for (const side of [-1, 1]) cube(b.raised, 0.05, 0.03, W1 - W0, side * (WX + 0.025), F + 0.015, WELL.at[1]);
  cube(b.strip, 2 * WX + 0.06, 0.006, 0.016, 0, F + 0.033, W1 + 0.025);
  for (const side of [-1, 1]) cube(b.strip, 0.016, 0.006, W1 - W0 - 0.04, side * (WX + 0.025), F + 0.033, WELL.at[1]);
  quad(b.dark, [[-WX, F - THICK, W0], [WX, F - THICK, W0], [WX, F, W0], [-WX, F, W0]], Z);
  quad(b.dark, [[-WX, F - THICK, W1], [WX, F - THICK, W1], [WX, F, W1], [-WX, F, W1]], [0, 0, -1]);
  for (const side of [-1, 1]) quad(b.dark, [[side * WX, F - THICK, W0], [side * WX, F - THICK, W1], [side * WX, F, W1], [side * WX, F, W0]], [-side, 0, 0]);
  // Grips up the back wall over the well on stand-offs, the hatch's cover standing open against the
  // wall between them.
  for (const side of [-1, 1]) {
    const x = side * (LADDER.rail + 0.04);
    rod(b.chrome, [x, F + 0.12, BACK + 0.09], [x, F + 1.05, BACK + 0.09], 0.016, 8);
    for (const y of [F + 0.12, F + 1.05]) rod(b.chrome, [x, y, BACK + 0.035], [x, y, BACK + 0.09], 0.012, 6);
  }
  cube(b.dark, 0.5, 0.75, 0.03, 0, F + 0.43, BACK + 0.05);
  for (let k = 0; k < 4; k += 1) cube(b.raised, 0.4, 0.02, 0.012, 0, F + 0.15 + k * 0.18, BACK + 0.07);
  const grips = part(zone, 'razorcrest-ladder-grips', 0, F, WELL.at[1]);
  hitBox(grips, '', 2 * WX + 0.08, 0.5, W1 - W0, 0, 0.2, 0);
}

export function build({ zones }) {
  const zone = zones.cockpit;
  const s = surfaces();
  const look = {
    glass: basic('#9DB0C2', { opacity: 0.05 }),
    panel: std('#FFFFFF', { rough: 0.6, metal: 0.3, flat: false }),
    shell: painted((pen, w, h) => wallPlate(pen, w, h, '#45494B'), [128, 128], { rough: 0.76, metal: 0.22, bump: 0.004, metre: true }),
    edge: std('#646A6D', { rough: 0.63, metal: 0.25, flat: false }),
    seatMetal: painted((pen, w, h) => wallPlate(pen, w, h, '#52565A'), [128, 128], { rough: 0.67, metal: 0.2, bump: 0.003, metre: true }),
    navMetal: painted((pen, w, h) => wallPlate(pen, w, h, '#444A4E'), [128, 128], { rough: 0.94, metal: 0.16, bump: 0.006, metre: true }),
    pad: std('#55504C', { rough: 0.91, metal: 0.03, flat: false }),
    lining: std('#928163', { rough: 0.95, flat: false, side: THREE.BackSide }),
    lidLining: std('#575250', { rough: 0.88, flat: false, side: THREE.BackSide }),
    strap: painted((pen, w, h) => {
      pen.fillStyle = '#888075';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#5A544E';
      for (let y = 0; y < h; y += 4) for (let x = (y % 8) / 2; x < w; x += 4) pen.fillRect(x, y, 2, 3);
    }, [32, 32], { rough: 0.94, metal: 0, bump: 0.002 }),
    seam: std('#ADA191', { rough: 0.9, flat: false }),
    silver: std('#A9B0B3', { rough: 0.51, metal: 0.39, flat: false }),
    cableDark: std('#6C2D25', { rough: 0.77, metal: 0.08, flat: false }),
    recess: painted((pen, w, h) => wallPlate(pen, w, h, '#584F43'), [128, 128], { rough: 0.78, metal: 0.18, bump: 0.006, metre: true }),
    warmBack: std('#786B52', { rough: 0.82, flat: false }),
    pramShell: std('#62645E', { rough: 0.72, metal: 0.3, flat: false }),
    charcoal: s.charcoal.clone(),
    raised: s.raised.clone(),
  };
  gather();
  const { map, glow: emissiveMap } = atlases();
  look.panel.map = map;
  look.panel.emissiveMap = emissiveMap;
  look.panel.emissive = new THREE.Color('#FFFFFF');
  look.panel.emissiveIntensity = 1;
  const b = {
    wall: bin(), dark: bin(), raised: bin(), frame: bin(), deck: bin(), pad: bin(), maroon: bin(), grey: bin(), strap: bin(),
    chrome: bin(), pipe: bin(), grille: bin(), cable: bin(), panel: bin(), glass: {}, amber: bin(), white: bin(), red: bin(),
    strip: bin(), edge: bin(), seatMetal: bin(), seam: bin(), cableDark: bin(), service: bin(), warmBack: bin(),
  };

  for (const heap of [b.pad, b.maroon, b.grey]) heap.soft = true;
  b.panel.trim = { edge: b.edge, bat: b.chrome };

  buildCanopy(b);
  const consoles = buildConsoles(zone, b, look, s);
  const pram = buildSeating(zone, b, look, s);
  const cover = buildServiceRecess(zone, b, look);
  buildLadderHead(zone, b);

  // ---- Into meshes, one for each material ----
  const panes = new THREE.Group();
  zone.add(panes);
  // Give the window pass separate bounds for the side, roof and forward panes.
  for (const [id, glass] of Object.entries(b.glass)) {
    mesh(panes, glass, look.glass, `razorcrest-canopy-${id}`).userData.outside = 'window';
  }
  // The cockpit's metal is worn (wear.js): gunmetal grimed brown, paint chipped through to bare
  // steel on the frames and the deck, the pads and straps only soiled. The shared materials are
  // worn as copies, so the rooms behind keep their own; glass, screens and lamps are left alone.
  // Each lies under a photographed set: mottled steel on the shell and the arches, brushed metal on
  // the raised panels and fittings, leather on the pads, woven cloth on the straps, moulded enamel on
  // the painted panels and the cables. None lights itself: the dim fill does, more on what the
  // two lamps do not reach.
  const cabin = { ship: 'razorcrest', room: 'room', ahead: 0.3, tint: '#F0E6D8', dirt: '#2E241A', scale: 2.2, grime: 0.7, chips: 0.012, relief: 0.4, bare: '#8E8A84', contrast: 1.5, mirror: 0.4, fill: 4 };
  const STEEL = { set: 'steel', setScale: 1.3, setStrength: [0.8, 1.3, 0.8] };
  const BRUSHED = { set: 'metal', setScale: 0.45, setStrength: [1.1, 1.6, 0.9] };
  const TREAD = { set: 'plate', setScale: 0.7, setStrength: [0.7, 1.6, 0.8] };
  const HIDE = { set: 'leather', setScale: 0.45, setStrength: [0.7, 3.5, 1.5], grime: 0.45, chips: 0, relief: 0.12, spread: 0.15, mirror: 0 };
  const WOVEN = { set: 'canvas', setScale: 0.25, setStrength: [0.8, 2, 1], grime: 0.45, chips: 0, relief: 0.1, spread: 0.15, mirror: 0 };
  const MOULDED = { set: 'plastic', setScale: 0.5, setStrength: [1.2, 2.5, 1.2], grime: 0.4, chips: 0, relief: 0.15 };
  const worn = (material, o) => wear(material, { ...cabin, ...o });
  const copy = (name, o) => worn(s[name].clone(), o);
  worn(look.charcoal, BRUSHED);
  worn(look.raised, BRUSHED);
  const metal = {
    charcoal: look.charcoal, raised: look.raised, frame: copy('frame', { ...STEEL, chips: 0.014, relief: 0.55, dirt: '#3A281A' }),
    deck: copy('deck', { ...TREAD, scale: 1.8, grime: 0.8, chips: 0.02, low: 0.3 }), maroon: copy('maroon', HIDE), greyPad: copy('greyPad', { ...HIDE, grime: 0.75, tint: '#F2DCC2' }),
    pipe: copy('pipe', { ...BRUSHED, mirror: 0.6 }), grille: copy('grille', { ...BRUSHED, chips: 0, relief: 0.3 }), cable: copy('cable', MOULDED),
  };
  // The canopy's arches and the shell a step darker, as the films' sooted gunmetal is.
  metal.frame.color.multiplyScalar(0.62);
  look.shell.color.multiplyScalar(0.8);
  for (const name of ['shell', 'seatMetal', 'navMetal', 'recess', 'warmBack', 'pramShell']) worn(look[name], STEEL);
  // The bevels of the canopy's arches and bars (and the consoles' trim) are the edge: sooted
  // gunmetal, its paint worn through at the corners.
  look.edge.color.set('#3C3E3C');
  worn(look.edge, { ...BRUSHED, grime: 0.8, chips: 0.02, relief: 0.5, bare: '#A09C94', dirt: '#2A2018' });
  worn(look.pad, HIDE);
  worn(look.lidLining, HIDE);
  for (const name of ['strap', 'seam', 'lining']) worn(look[name], WOVEN);
  worn(look.panel, { ...MOULDED, grime: 0.25, fill: 18 });
  worn(look.cableDark, MOULDED);
  worn(look.silver, { ...BRUSHED, grime: 0.2, chips: 0, relief: 0.1, mirror: 0.9 });
  for (const [into, material] of [
    [b.wall, look.shell], [b.dark, metal.charcoal], [b.raised, metal.raised], [b.frame, metal.frame], [b.deck, metal.deck], [b.pad, look.pad],
    [b.maroon, metal.maroon], [b.grey, metal.greyPad], [b.strap, look.strap], [b.chrome, s.chrome], [b.pipe, metal.pipe], [b.grille, metal.grille],
    [b.cable, metal.cable], [b.panel, look.panel], [b.amber, s.amberLamp], [b.white, s.whiteKey], [b.red, s.redKey], [b.strip, s.whiteStrip],
    [b.edge, look.edge], [b.seatMetal, look.seatMetal], [b.seam, look.seam], [b.cableDark, look.cableDark], [b.service, look.recess], [b.warmBack, look.warmBack],
  ]) mesh(zone, into, material);

  // ---- Light ----
  // Two practical pools, with a pale front key to bring out the levers and the seat contours.
  const [backAt, glowAt] = FIT.cockpitLamps;
  const ceiling = new THREE.PointLight('#D9E3E8', 4.3, 4.6, 1.4);
  ceiling.position.set(backAt[0] + 0.49, backAt[1] - 0.22, backAt[2] + 0.24);
  zone.add(ceiling);
  const glowColour = new THREE.Color(LAMPS.console).lerp(WHITE, 0.77);
  const consoleGlow = new THREE.PointLight(glowColour, 3.0, 3.7, 1.4);
  consoleGlow.position.set(glowAt[0] - 0.39, glowAt[1] - 0.20, glowAt[2] - 0.09);
  zone.add(consoleGlow);

  TAKEN.out = false;
  const own = {
    ...consoles, pram, cover, panes, panel: look.panel,
    lights: { ceiling: { lamp: ceiling, colour: ceiling.color.clone(), power: ceiling.intensity }, glow: { lamp: consoleGlow, colour: glowColour, power: consoleGlow.intensity } },
    last: null, now: 0, jumpAt: null, angle: LEVER.rest, push: LEVER.rest, flipped: false, shownFlip: null,
    homeAt: null, homeAway: false, homeCount: 0, shut: false, ball: { u: 0, from: 0, to: 0, at: null, dur: 1, count: 0, spin: 0, settle: null },
  };
  for (const lever of consoles.levers) lever.rotation.x = LEVER.rest;
  cover.rotation.z = OPEN;
  consoles.knob.position.set(...knobAt(0));
  // The cockpit's own shade (shade.js): the levers, the pram, the ball knob, the roof switches and
  // the hatch's cover move, and the glass is no surface.
  occlude(zone, { skip: [...consoles.levers, pram, consoles.knob, consoles.switches, cover, panes].filter(Boolean) });
  return own;
}

///////////////
// The controls
///////////////

const GIVE = LEVER.rest + (LEVER.thrown - LEVER.rest) * 0.3;
// What a flight control says while the ship is under way: what the hyperdrive is doing, in the
// readout's own word for it (world/hyperdrive.js).
const underway = (drive) => (drive?.phase && drive.phase !== 'docked' ? word(drive.phase).toLowerCase() : null);

const rearSeatControl = ([x, z], i) => ({
  id: i ? 'cockpit-seat-starboard' : 'cockpit-seat-port',
  part: i ? 'razorcrest-seat-starboard' : 'razorcrest-seat-port',
  kind: 'seat',
  act: 'sit',
  label: i ? 'Seat behind the pilot, starboard: sit' : 'Seat behind the pilot, port: sit',
  seat: { eye: [x, F + 1.15, z + 0.038], look: [-x * 5.7, F + 1.08, z + 18], stand: [Math.sign(x) * 0.6, F, LADDER.head[2]] },
});

export const controls = [
  { id: 'cockpit-ladder-down', part: 'razorcrest-ladder-grips', kind: 'ladder', act: 'go', label: 'Ladder: climb down to the corridor', to: { at: LADDER.foot, facing: Math.PI, seconds: 2.4, how: 'climb' } },
  {
    id: 'cockpit-helm',
    part: 'razorcrest-helm',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit at the controls",
    seat: { eye: PILOT.eye, look: PILOT.look, helm: true, stand: PILOT.stand },
  },
  ...FIT.rearSeats.map(rearSeatControl),
  {
    id: 'cockpit-passenger',
    part: 'razorcrest-passenger',
    kind: 'seat',
    act: 'sit',
    label: 'Right-front passenger seat',
    seat: { eye: [PERCH[0], F + 1.03, PERCH[1] + 0.02], look: [-0.22, F + 1.0, 29.05], stand: [-0.62, F, LADDER.head[2]] },
  },
  {
    id: 'cockpit-hyperdrive',
    part: 'razorcrest-hyperdrive',
    kind: 'lever',
    act: 'depart',
    phase: 'docked',
    label: 'Throttles: take off and jump',
    tip: (own, drive) => `Throttles: ${underway(drive) ?? 'take off and jump'}`,
  },
  {
    id: 'cockpit-home',
    part: 'razorcrest-nav',
    kind: 'switch',
    act: 'home',
    phase: 'orbit',
    label: 'Nav screen: set the course home',
    tip: (own, drive) => {
      const message = drive?.phase === 'orbit' ? 'set the course home' : underway(drive) ?? word('docked').toLowerCase();
      return `Nav screen: ${message}`;
    },
    seconds: 0.5,
    move: (p, own, state) => {
      if (!own || !state || state.count === own.homeCount) return;
      own.homeCount = state.count;
      own.homeAt = own.now;
      own.homeAway = false;
    },
  },
  { id: 'cockpit-scope', part: 'razorcrest-scope', kind: 'screen', act: 'sessions', label: 'Scope: every session', seconds: 0.3 },
  {
    id: 'cockpit-knob',
    part: 'razorcrest-knob',
    kind: 'find',
    label: 'Ball knob: leave it alone',
    tip: () => (TAKEN.out ? 'Ball knob: put that back' : 'Ball knob: leave it alone'),
    seconds: 1.6,
    // Taken, it floats off into the pram; put back, it floats home. Its way is run by idle, from
    // here.
    move: (p, own, state) => {
      const ball = own?.ball;
      if (!ball || !state || state.count === ball.count) return;
      ball.count = state.count;
      TAKEN.out = !!state.on;
      ball.from = ball.u;
      ball.at = own.now;
      ball.settle = null;
      ball.to = state.on ? 1 : 0;
      ball.dur = Math.max(0.5, (state.on ? FLOAT.out : FLOAT.back) * Math.abs(ball.to - ball.u));
    },
  },
  {
    id: 'cockpit-overhead',
    part: 'razorcrest-overhead',
    kind: 'switch',
    label: 'Roof switches: throw the row',
    seconds: 0.3,
    move: (p, own, state) => {
      if (!own?.switches) return;
      own.flipped = !!state?.on;
      const from = own.flipped ? 0.5 : -0.5;
      own.switches.rotation.x = from - 2 * from * smooth(p);
    },
  },
  {
    id: 'cockpit-crawl',
    part: 'razorcrest-crawl',
    kind: 'hatch',
    label: 'Crawlspace hatch: shut or open',
    seconds: 0.8,
    move: (p, own, state) => {
      if (!own?.cover) return;
      own.shut = !!state?.on;
      const [from, to] = own.shut ? [OPEN, 0] : [0, OPEN];
      own.cover.rotation.z = from + (to - from) * smooth(p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);

  // The canopy's glass is on show only from the cockpit, and on the way up the ladder into it.
  own.panes.visible = !drive.zone || drive.zone === 'cockpit' || (drive.feet?.y ?? 0) > 1.0;

  // The hyperdrive: what it is doing, how far through the jump the ship is, and the jump's light,
  // dimmed while this ship's tired drive falters.
  const now = reading(own, drive, t, HYPERDRIVE);

  // The hyperdrive lever: given while the ship spools up or lifts, thrown to the stop as the jump
  // begins, held there through it, and eased back once the ship drops out. The two throttles creep
  // forward as the ship lifts and come back as it lands.
  if (phase === 'jump') {
    own.angle = GIVE + (LEVER.thrown - GIVE) * smooth((t - own.jumpAt) / LEVER.swing);
  } else {
    const want = phase === 'lift' ? GIVE : LEVER.rest;
    own.angle += (want - own.angle) * Math.min(1, dt * (phase === 'drop' ? 1.2 : 3));
  }
  own.levers[2].rotation.x = own.angle;
  own.push += (LEVER.rest + (LEVER.full - LEVER.rest) * flight - own.push) * Math.min(1, dt * 2.5);
  own.levers[0].rotation.x = own.push;
  own.levers[1].rotation.x = own.push + 0.04;

  // The pram floats, rising and falling a little, turning a little.
  own.pram.position.y = FIT.pram.at[1] + 0.012 * Math.sin(t * 1.3);
  own.pram.rotation.y = 0.06 * Math.sin(t * 0.37);

  // The scope's list, painted again only when the sessions change.
  repaint(own.scope, sessionKey(drive), drawScope, drive);

  // The nav screen: the grids through the jump, else the planet and the course, HOME lit from the
  // turn of the control until the ship is home, or a while; the hyperdrive's readout along its foot.
  if (own.homeAt !== null) {
    if (phase !== 'docked' && phase !== 'orbit') own.homeAway = true;
    if (own.homeAway ? phase === 'docked' : t - own.homeAt > 6) own.homeAt = null;
  }
  const home = own.homeAt !== null;
  const run = phase === 'jump' ? (Math.floor(t * 14) % 36) / 4 : null;
  repaint(own.navScreen, `${home}|${now.key}|${run}`, drawNav, { home, jump: run, now });

  // Lamps: the two red lamps by the nav screen blink in turn, quicker in flight, both while a
  // session waits on the owner; the slanted lamps under the gauges as the roof row was thrown.
  const beat = Math.floor(t * (flight > 0 ? 3 : 1.1)) % 2;
  const waits = blink(t, drive.cloister);
  own.redLamps[0].color.set(waits || beat ? RED : DIM_RED);
  own.redLamps[1].color.set(waits || !beat ? RED : DIM_RED);
  if (own.flipped !== own.shownFlip) {
    own.shownFlip = own.flipped;
    own.roofLamps.forEach((made, k) => made.material.color.set(own.flipped ? (k % 2 ? AMBER : '#EDEDE6') : k === 2 ? AMBER : '#4A4A44'));
  }

  // Light: the jump washes the cockpit, its lamps and its panels, with the shared hyperdrive's light.
  const sky = now.sky;
  const blue = BLUE.set(sky.color);
  const { ceiling, glow } = own.lights;
  ceiling.lamp.color.copy(ceiling.colour).lerp(blue, sky.amount * 0.47);
  ceiling.lamp.intensity = ceiling.power * (1 - 0.16 * sky.amount);
  glow.lamp.color.copy(glow.colour).lerp(blue, sky.amount * 0.7);
  glow.lamp.intensity = glow.power * (1 + 0.32 * flight + 0.52 * sky.amount);
  own.panel.emissive.copy(WHITE).lerp(blue, sky.amount * 0.19);

  // The ball knob: on its stalk, or on its way, or hovering over the pram and turning slowly
  // while it is taken; put back, it bobs on its stalk as it settles.
  const ball = own.ball;
  if (ball.at !== null) {
    const k = clamp((t - ball.at) / ball.dur);
    ball.u = ball.from + (ball.to - ball.from) * k;
    if (k >= 1) {
      ball.at = null;
      if (ball.to === 0) ball.settle = t;
    }
  }
  let bounce = 0;
  if (ball.settle !== null) {
    const q = (t - ball.settle) / FLOAT.settle;
    if (q >= 1) ball.settle = null;
    else bounce = 0.012 * Math.abs(Math.sin(q * 2.5 * Math.PI)) * (1 - q) ** 2;
  }
  const at = knobAt(ball.u);
  const away = ball.u > 1e-4;
  const hovering = away && ball.at === null;
  const bob = hovering ? 0.012 * Math.sin(t * 1.7) + own.pram.position.y - FIT.pram.at[1] : 0;
  own.knob.position.set(at[0], at[1] + bounce + bob, at[2]);
  if (away) ball.spin += dt * (hovering ? 1.1 : 0.5);
  else ball.spin = 0;
  own.knob.rotation.set(away ? 0.5 * Math.sin(t * 0.6) : 0, ball.spin, 0);
}
