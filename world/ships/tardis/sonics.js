// The Doctors' sonic screwdrivers: nine of them, each in the pocket of its own Doctor's outfit on the
// wardrobe's ground floor (areas/wardrobe.js POCKETS), to take, carry, open doors with and put back.
// Every one is turned on the same lathe out of rows of [along, radius, finish] in millimetres, true to
// its size on the show, along +z from its tail. Its metal, knurling, crackle glaze, paint and wear are
// worked out in one shader, so they stay sharp however near it is held.
//
// Whose is whose, and what was chosen where the show leaves it open:
//   third   the frogged claret coat. His as in The Sea Devils: black spiral, foil thumb grip, a collar in
//           yellow and black, burgundy head.
//   fourth  the long scarf. The same tool worn by seven years' use: paint gone from the halo down to its
//           brass, the thumb grip chipped, a black magnet behind the bullet, the head a little bent.
//   fifth   the cricket whites. Smartened up in bright red and white. A Terileptil destroyed it in The
//           Visitation, so this is a spare: the story first ended with a room full of them.
//   eighth  the frock coat, waistcoat and cravat. His of the 1996 film: flat base, brass band, cherry
//           bullet in a silver ring, a neck that telescopes.
//   ninth   the leather jacket. His from Rose, closed up, its glaze still pale.
//   tenth   the pinstripes and long coat on the rail. Pale ivory with its neck run out.
//   burnt   the coat on the dress form, also the Tenth's: the one he burnt out on an X-ray machine in
//           Smith and Jones, forgotten in a deep pocket. It splutters, and still opens doors.
//   river   the blue suit, also the Tenth's, which he wore in the Library: his own screwdriver from later
//           on, with the red settings, dampers and a neural relay, as River Song brought it back to him.
//   eleventh  the tweed jacket. The one the TARDIS made him in The Eleventh Hour, larger than any before it: copper
//           and bronze, an ivory grip, and four claws that spring open round a green light.
import { THREE, glow, basic, std } from '../../../storyboard/rig.js';
import { POCKETS, wearer } from './areas/wardrobe.js';

const TAU = Math.PI * 2;
const SIDES = 32;
const MM = 0.001;

///////////////
// Finishes
///////////////

// What a surface is made of: its colour, roughness, metal, the pattern worked into it, and that
// pattern's own number (how many round, or how worn).
const PLAIN = 0, KNURL = 1, CRACKLE = 2, FLUTE = 3, PAINT = 4, THREAD = 5, RUBBER = 6, SPIRAL = 7, AGED = 8, LIT = 9, CHIPPED = 10;
const fin = (ink, rough, metal, pattern = PLAIN, n = 0) => ({ ink: new THREE.Color(ink), rough, metal, pattern, n });
const F = {
  alu: fin('#CDD0D4', 0.25, 1),
  worn: fin('#AFB0AF', 0.33, 1, PLAIN, 1),
  chrome: fin('#E6E8EA', 0.1, 1, PLAIN, 2),
  steel: fin('#A9ADB2', 0.2, 1),
  dark: fin('#1C1D1F', 0.5, 0.6),
  knurl: fin('#C4C7CA', 0.3, 1, KNURL, 46),
  brass: fin('#D9A94E', 0.24, 1),
  gunmetal: fin('#536871', 0.32, 0.88, AGED),
  oldKnurl: fin('#526469', 0.41, 0.9, KNURL, 40),
  copper: fin('#C67A4A', 0.28, 1),
  black: fin('#0C0D0E', 0.28, 0),
  rubber: fin('#0E0F10', 0.42, 0, RUBBER),
  foil: fin('#C9CCCE', 0.38, 1, RUBBER, 1),
  spiral: fin('#C6C9CC', 0.3, 1, SPIRAL, 1),
  white: fin('#EFECE2', 0.3, 0, PAINT, 0.1),
  oldWhite: fin('#DDD8C8', 0.5, 0, PAINT, 0.62),
  red: fin('#C40A10', 0.22, 0, PAINT, 0.06),
  oldRed: fin('#7C1518', 0.42, 0, PAINT, 0.34),
  haloRed: fin('#7C1518', 0.42, 0, CHIPPED, 0.74),
  burgundy: fin('#520A1C', 0.24, 0, PAINT, 0.12),
  cherry: fin('#9C0418', 0.14, 0, PAINT, 0.02),
  trim: fin('#A80E10', 0.34, 0),
  yellow: fin('#E8AC08', 0.34, 0),
  tape: fin('#0B0B0B', 0.34, 0),
  glaze: fin('#C9C9BC', 0.2, 0, CRACKLE, 15),
  oldGlaze: fin('#BCAE84', 0.24, 0, CRACKLE, 13),
  darkGrip: fin('#2B363D', 0.47, 0.38),
  enamel: fin('#BEBDB8', 0.42, 0),
  glass: fin('#FFFFFF', 0.1, 0),
  bronze: fin('#8E5C38', 0.3, 1, PLAIN, 1),
  redCopper: fin('#C8764A', 0.24, 1),
  ivory: fin('#94805C', 0.48, 0),
  relay: fin('#7CFFB0', 0.3, 0, LIT),
  ember: fin('#FF5A3C', 0.3, 0, LIT),
};

///////////////
// The lathe
///////////////

const pile = () => ({ position: [], normal: [], color: [], fin: [], band: [], index: [] });

function put(out, p, n, f, band) {
  out.position.push(p[0] * MM, p[1] * MM, p[2] * MM);
  out.normal.push(...n);
  out.color.push(f.ink.r, f.ink.g, f.ink.b);
  out.fin.push(f.rough, f.metal, f.pattern, f.n);
  out.band.push(...band);
  return out.position.length / 3 - 1;
}

// Rows of [along, radius, finish of the stretch to the next row, soft], turned round the axis. Each
// stretch has its own flat normal, so an edge is an edge; soft ones run into each other. With every
// point goes how far it is from its stretch's two ends and whether those stand proud or lie in a
// corner, by which the shader rubs the edges bright and lets grime lie in the grooves.
function turned(out, rows, sides = SIDES) {
  const runs = [];
  for (let i = 0; i < rows.length - 1; i += 1) {
    const [z0, r0, finish, soft] = rows[i];
    const [z1, r1] = rows[i + 1];
    const long = Math.hypot(z1 - z0, r1 - r0);
    if (finish && long > 1e-5) runs.push({ i, z0, r0, z1, r1, finish, soft, long, d: [(z1 - z0) / long, (r1 - r0) / long] });
  }
  const next = (a, b) => a && b && b.i === a.i + 1;
  const proud = (a, b) => (next(a, b) ? a.d[1] * b.d[0] - a.d[0] * b.d[1] : 0);
  const mean = (a, b) => {
    const n = [a.d[0] + b.d[0], -(a.d[1] + b.d[1])];
    const l = Math.hypot(...n) || 1;
    return [n[0] / l, n[1] / l];
  };
  runs.forEach((run, k) => {
    const [before, after] = [runs[k - 1], runs[k + 1]];
    const own = [run.d[0], -run.d[1]];
    const n0 = run.soft && next(before, run) && before.soft ? mean(before, run) : own;
    const n1 = run.soft && next(run, after) && after.soft ? mean(run, after) : own;
    const [c0, c1] = [run.soft && before?.soft ? 0 : proud(before, run), run.soft && after?.soft ? 0 : proud(run, after)];
    const first = [];
    const last = [];
    for (let j = 0; j <= sides; j += 1) {
      const [s, c] = [Math.sin((j / sides) * TAU), Math.cos((j / sides) * TAU)];
      first.push(put(out, [run.r0 * s, run.r0 * c, run.z0], [n0[0] * s, n0[0] * c, n0[1]], run.finish, [0, run.long, c0, c1]));
      last.push(put(out, [run.r1 * s, run.r1 * c, run.z1], [n1[0] * s, n1[0] * c, n1[1]], run.finish, [run.long, run.long, c0, c1]));
    }
    for (let j = 0; j < sides; j += 1) {
      if (run.r0 > 1e-4) out.index.push(first[j], last[j], first[j + 1]);
      if (run.r1 > 1e-4) out.index.push(first[j + 1], last[j], last[j + 1]);
    }
  });
}

// A block of [across, high, long] with its edges bevelled, set by a matrix (in millimetres).
function block(out, [w, h, l], bevel, finish, at) {
  const half = [w / 2, h / 2, l / 2];
  const corner = (s, axis) => new THREE.Vector3(...s.map((v, i) => v * (half[i] - (i === axis ? 0 : bevel)))).applyMatrix4(at);
  const middle = new THREE.Vector3().setFromMatrixPosition(at);
  const face = (points, edge) => {
    const n = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
    if (n.dot(points[0].clone().sub(middle)) < 0) {
      points.reverse();
      n.negate();
    }
    const at = points.map((p) => put(out, p.toArray(), n.toArray(), finish, edge ? [0, 0.01, 0.8, 0.8] : [9, 18, 0, 0]));
    for (let i = 1; i < at.length - 1; i += 1) out.index.push(at[0], at[i], at[i + 1]);
  };
  for (let i = 0; i < 3; i += 1) {
    const [j, k] = [(i + 1) % 3, (i + 2) % 3];
    const s = (a, b, c) => { const v = [0, 0, 0]; v[i] = a; v[j] = b; v[k] = c; return v; };
    for (const a of [-1, 1]) face([s(a, -1, -1), s(a, 1, -1), s(a, 1, 1), s(a, -1, 1)].map((v) => corner(v, i)), false);
    for (const b of [-1, 1]) for (const c of [-1, 1]) face([corner(s(-1, b, c), j), corner(s(1, b, c), j), corner(s(1, b, c), k), corner(s(-1, b, c), k)], true);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) face([0, 1, 2].map((axis) => corner([a, b, c], axis)), true);
}

// Where a part stands on the side of the tool: `along` it, its middle `out` from the axis, `round` it
// by an angle from the top, leaning `tip` toward the tip.
const beside = (along, outward, round = 0, tip = 0) => new THREE.Matrix4().makeRotationZ(-round)
  .multiply(new THREE.Matrix4().makeTranslation(0, outward, along)).multiply(new THREE.Matrix4().makeRotationX(tip));

// An emitter's glass: rounded over from `r` at `z` to its point `high` further on, blunter the greater
// `blunt` (2 is a dome, less is a bullet), its normals the curve's own.
function lens(out, z, straight, r, high, blunt, steps = 7) {
  const rows = [[z, r * 0.96, F.glass, true], [z + 0.4, r, F.glass, true]];
  for (let k = 0; k < steps; k += 1) {
    const a = 1 - (1 - k / steps) ** 1.7;                                     // closer together toward the point
    rows.push([z + straight + high * a, r * (1 - a ** blunt) ** (1 / blunt), F.glass, true]);
  }
  rows.push([z + straight + high, 0]);
  turned(out, rows);
}

// Any other shape of three's, in one finish.
function add(out, shape, finish, at = new THREE.Matrix4()) {
  const g = shape.index ? shape : shape.clone().setIndex([...Array(shape.attributes.position.count).keys()]);
  g.applyMatrix4(at);
  const from = out.position.length / 3;
  const { position: p, normal: n } = g.attributes;
  for (let i = 0; i < p.count; i += 1) put(out, [p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], finish, [9, 18, 0, 0]);
  for (const i of g.index.array) out.index.push(from + i);
}

function shaped(out) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.color, 3));
  g.setAttribute('aFin', new THREE.Float32BufferAttribute(out.fin, 4));
  g.setAttribute('aBand', new THREE.Float32BufferAttribute(out.band, 4));
  g.setIndex(out.index);
  return g;
}

///////////////
// The designs
///////////////

// The halo of the older ones: a ring round the bullet on three spokes.
function halo(out, z, finish, spoke) {
  turned(out, [[z + 0.7, 11.9, finish], [z, 12.7, finish], [z, 14, finish], [z + 0.8, 14.8, finish], [z + 6.4, 14.8, finish], [z + 7.2, 14, finish], [z + 7.2, 12.7, finish], [z + 6.5, 11.9, finish], [z + 0.7, 11.9]]);
  for (let k = 0; k < 3; k += 1) block(out, [1.5, 7.6, 2.4], 0.35, spoke, beside(z + 3.6, 8.5, (k * TAU) / 3));
}

// The tool that served from 1971 to 1982: a handle turned from bar, a sleeve that slides on it with
// a thumb grip, tapering to a rod with the halo and its bullet. `f` its finishes.
function classic(f) {
  const body = pile();
  turned(body, [
    [0, 0, f.cap], [0, 5.4, f.cap], [1.2, 7.4, f.cap, true], [3.6, 8.7, f.cap, true], [10, 9.1, F.dark], [10.7, 8, F.dark], [12.6, 8, f.cap],
    [13.2, 8.8, f.handle], [57, 8.8, f.cap], [57.8, 8, F.dark], [57.8, 6.3, F.steel], [68, 6.3, null],
  ]);
  const sleeve = pile();
  turned(sleeve, [
    [68, 6.4, f.cap], [68, 9, f.cap], [68.8, 10.2, f.lip], [71.6, 10.2, f.lip], [72.2, 9.7, f.grip], [96.6, 9.7, f.lip], [97, 10.2, f.lip],
    [99.8, 10.2, f.lip], [100.4, 9.6, f.bands ? f.bands[0] : f.sleeve],
    ...(f.bands ? f.bands.slice(1).map((finish, k) => [100.4 + (k + 1) * 5.2, 9.6, finish]) : [[114, 9.6, F.dark], [114.5, 9, F.dark], [115.7, 9, f.sleeve], [116.2, 9.6, f.sleeve]]),
    [126.4, 9.6, f.taper], [140.6, 5.9, f.taper], [141.2, 6.5, f.cap], [144.6, 6.5, f.cap], [145.2, 5.7, F.dark], [145.2, 4.4, null],
  ]);
  const head = pile();
  turned(head, [
    [132, 4.2, f.seat], [147.4, 4.2, f.seat], [148, 5.5, f.seat], [151.2, 5.5, f.seat], [152, 4.4, f.seat], [155.6, 2.9, F.steel], [156, 2.3, F.steel], [175, 2.3, f.magnet],
    [175, 5.3, f.magnet], [182.8, 5.3, null],
  ]);
  halo(head, 183.4, f.ring, f.spoke ?? F.steel);
  const glass = pile();
  lens(glass, 182.6, 9.6, 5.2, 10.8, 1.75, 5);
  return { body, sleeve, head, lens: glass, long: 203, tip: 196 };
}

// The one of the 1996 film: a flat base, a brass band, a button, and a neck of three tubes.
function film() {
  const body = pile();
  turned(body, [
    [0, 0, F.chrome], [0, 8.8, F.chrome], [0.8, 9.6, F.chrome], [7, 9.6, F.dark], [7.5, 9, F.dark], [8.7, 9, F.chrome], [9.2, 9.6, F.chrome], [48, 9.6, F.brass],
    [48, 10.1, F.brass], [48.6, 10.7, F.brass], [60.4, 10.7, F.brass], [61, 10.1, F.brass], [61, 9.6, F.chrome], [92, 9.6, F.dark], [92.5, 9, F.dark], [93.7, 9, F.chrome],
    [94.2, 9.6, F.chrome], [110, 9.6, F.chrome], [121, 6.8, F.chrome], [121.6, 7.4, F.chrome], [125.4, 7.4, F.chrome], [126, 6.8, F.dark], [126, 5.5, F.chrome], [139.4, 5.5, F.chrome], [140, 5, F.dark], [140, 4.1, null],
  ]);
  block(body, [4.4, 2.6, 8], 0.8, F.brass, beside(72, 10, 0));      // the button that lets it out
  block(body, [6.6, 0.9, 12], 0.3, F.dark, beside(72, 9.6, 0));
  const head = pile();
  turned(head, [
    [104, 4, F.chrome], [150, 4, F.chrome], [150.6, 3.4, F.dark], [150.6, 2.6, F.chrome], [162, 2.6, F.cherry],
    [162, 4.8, F.cherry], [162.5, 5.3, F.cherry], [166.6, 5.3, F.cherry], [167.1, 4.9, null],
  ]);
  halo(head, 167.6, F.chrome, F.chrome);
  const glass = pile();
  lens(glass, 166.8, 6.6, 5.2, 14.6, 1.3, 6);
  return { body, head, lens: glass, long: 188, tip: 180, run: 34 };
}

// The one of 2005: a black pommel, a silver casing, the glazed grip with its bracing coil and slider,
// and a caged emitter that runs out on a clear tube. `f` its finishes.
function modern(f) {
  const body = pile();
  turned(body, [
    [0, 0, f.pommel, true], [0.6, 4.6, f.pommel, true], [3, 6.9, f.pommel, true], [8.4, 7.5, F.dark], [8.4, 6.8, f.metal], [9, 8.1, f.metal],
    [14.4, 8.2, F.dark], [15.2, 7.4, F.dark], [16, 8.2, f.metal], [29.4, 8.2, f.metal], [30.8, 6.3, f.glaze],
    [36.6, 6.2, f.glaze, true], [37.8, 7.5, f.glaze, true], [40, 7.5, f.glaze, true], [41.2, 6.2, f.glaze], [44.4, 6.2, f.glaze, true], [45.6, 7.5, f.glaze, true], [47.8, 7.5, f.glaze, true], [49, 6.2, f.glaze],
    [53.8, 6.6, f.metal], [54.1, 8.8, f.metal], [56.8, 8.8, f.glaze], [57.4, 9, f.glaze], [103.8, 9, F.dark], [104.4, 8.4, f.metal],
    [105, 9.8, f.metal], [109.6, 9.8, F.dark], [110.8, 8.2, f.metal], [112, 9.2, f.metal], [115, 9, F.dark], [115, 5.6, null],
  ]);
  block(body, [5.6, 1.6, 34], 0.5, f.track ?? F.black, beside(80, 9.1));
  block(body, [4.4, 2.6, 8.4], 0.7, f.metal, beside(f.slid ? 92 : 72, 10.3));
  const head = pile();
  turned(head, [
    [115.2, 5.6, F.dark], [115.2, 8.7, f.metal], [115.8, 9.2, f.metal], [120.2, 9, f.metal], [120.2, 3.6, f.core], [142.6, 3.6, f.metal],
    [142.6, 8.6, f.metal], [146, 9.8, f.metal], [150.2, 9.8, f.metal], [151, 9, F.dark], [151, 7.2, null],
  ]);
  for (let k = 0; k < 4; k += 1) block(head, [5.4, 2, 23], 0.6, f.cage, beside(131.4, 7.7, (k * TAU) / 4 + TAU / 8));
  const glass = pile();
  lens(glass, 150.4, 1.6, 7.4, 7, 2, 5);
  // What shows when it runs out: the emitter's channel and its little wires, in a clear tube.
  const neck = pile();
  turned(neck, [[86, 1.3, F.copper], [116, 1.3, null]], 10);
  [F.trim, F.yellow, F.black].forEach((finish, k) => {
    const line = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map((i) => {
      const a = (k * TAU) / 3 + i * 0.8;
      return new THREE.Vector3(Math.sin(a) * 3.1, Math.cos(a) * 3.1, 86 + i * 7.5);
    }));
    add(neck, new THREE.TubeGeometry(line, 6, 0.55, 4), finish);
  });
  const tube = pile();
  turned(tube, [[86, 5.3, F.glass], [116, 5.3, null]]);
  return { body, head, lens: glass, neck, tube, long: 159, tip: 154, run: 29 };
}

// The Doctor's own from later on: the same bones in worn gunmetal, two red
// switches, dampers and prongs about the head, and the neural relay's lights in its tail.
function later() {
  const f = { metal: F.gunmetal, glaze: F.darkGrip };
  const body = pile();
  turned(body, [
    [0, 0, F.rubber, true], [0.8, 5.2, F.rubber, true], [4, 7.6, F.rubber, true], [16, 7.8, f.metal], [16.4, 8.6, f.metal],
    [20, 8.6, F.oldKnurl], [31, 8.6, f.metal], [34, 8.6, f.metal], [35.4, 6.4, f.glaze],
    [40, 6.4, f.metal], [40.8, 7.8, f.metal], [43.4, 7.8, f.metal], [44.2, 6.4, f.glaze], [48, 6.4, f.metal], [48.8, 7.8, f.metal], [51.4, 7.8, f.metal], [52.2, 6.4, f.glaze],
    [56.4, 6.8, f.metal], [56.6, 9.2, f.metal], [60, 9.2, f.glaze], [108, 9.2, f.metal],
    [108.6, 10.2, f.metal], [113, 10.2, F.dark], [114.2, 8.6, f.metal], [115.4, 9.8, f.metal], [119, 9.6, F.dark], [119, 5.6, null],
  ]);
  for (const round of [-0.42, 0.42]) {
    block(body, [4.6, 1.6, 30], 0.5, F.black, beside(84, 9.2, round));
    block(body, [3.6, 2.6, 6.4], 0.7, F.trim, beside(round < 0 ? 92 : 77, 10.4, round));
  }
  block(body, [7.4, 1.2, 9.6], 0.4, f.metal, beside(10, 7.7, 0));
  for (let k = 0; k < 6; k += 1) add(body, new THREE.BoxGeometry(1.5, 0.9, 1.5), F.relay, beside(7.4 + (k % 3) * 2.6, 8.3, k < 3 ? -0.16 : 0.16));
  const head = pile();
  turned(head, [
    [119.2, 5.6, F.dark], [119.2, 9.4, f.metal], [124.4, 10.6, f.metal], [124.4, 4.7, F.dark], [152, 4.7, f.metal],
    [152, 10.6, f.metal], [156.6, 12, f.metal], [160.6, 12, f.metal], [161.4, 10.8, F.dark], [161.4, 7.2, null],
  ]);
  for (let k = 0; k < 4; k += 1) {
    block(head, [6.2, 3.4, 28], 0.8, f.metal, beside(138.4, 10, (k * TAU) / 4 + TAU / 8));
    add(head, new THREE.BoxGeometry(3.2, 2.4, 10), F.rubber, beside(138, 11.6, (k * TAU) / 4 + TAU / 8));       // the dampers
    block(head, [3.8, 2.6, 12], 0.7, f.metal, beside(161, 11.4, (k * TAU) / 4, 0.16));                  // the prongs past the lens
  }
  const glass = pile();
  lens(glass, 160.8, 3.6, 8.2, 9.6, 2, 5);
  return { body, head, lens: glass, long: 174, tip: 167 };
}

// The one of 2010: a bronze barrel with a strip of black hide let into it, a grip of ivory ribs between copper
// collars, a switch, and a crown whose four claws close over the crystal and spring open when it works. Each
// claw is shaped shut, on the side it stands, and turned about its hinge.
const HINGE = [11.4, 163];                          // how far out and how far along a claw is hinged
function clawed() {
  const body = pile();
  const ribs = [];
  // (Each rib two flats that meet in a groove, so the grime lies there.)
  for (let k = 0; k < 6; k += 1) ribs.push([70.6 + k * 8.9, 10.8, F.ivory], [74.2 + k * 8.9, 10.8, F.ivory], [76.9 + k * 8.9, 8.8, F.ivory]);
  turned(body, [
    [0, 0, F.bronze, true], [0.8, 6.4, F.bronze, true], [3.6, 9.6, F.bronze, true], [9, 10.4, F.dark], [10, 9.2, F.redCopper],
    [10.4, 11.1, F.redCopper], [15, 11.1, F.dark], [15.8, 9.9, F.bronze], [62, 9.5, F.dark], [62.6, 11, F.redCopper], [67.4, 11, F.dark], [68, 8.8, F.ivory],
    ...ribs.slice(0, -1), [122.4, 8.8, F.redCopper], [122.8, 11.1, F.redCopper], [127.4, 11.1, F.dark], [128, 9.8, F.bronze], [149, 9.8, F.redCopper, true], [154, 11.6, F.redCopper, true], [161, 13.1, F.redCopper, true],
    [164, 13.1, F.dark], [164.4, 6, null],
  ]);
  block(body, [7.6, 1.3, 38], 0.4, F.black, beside(39, 9.7));
  block(body, [6.8, 1.2, 15], 0.4, F.dark, beside(138.4, 9.8));
  block(body, [4.4, 2.8, 7.4], 0.8, F.brass, beside(135.6, 10.6));
  for (const z of [24.6, 53.4]) add(body, new THREE.CylinderGeometry(1.3, 1.5, 1, 8), F.brass, beside(z, 10.6));
  const head = pile();
  turned(head, [[158, 5, F.steel], [174, 5, F.redCopper], [174, 7.3, F.redCopper], [177.6, 7.3, F.redCopper], [178.4, 6.2, null]], 24);
  const glass = pile();
  lens(glass, 177.8, 9, 5.7, 15, 1.7, 3);
  const claws = [0, 1, 2, 3].map((k) => {
    const out = pile();
    // Its back's line from the hinge to its point, [out, along, half across, half thick], bevelled all round.
    const line = [[11.4, 161.4, 3.3, 1.7], [13.7, 168, 3.2, 1.7], [14.3, 178, 2.9, 1.6], [12.8, 188.6, 2.6, 1.5], [9.8, 198.6, 2.2, 1.4], [6.9, 206.6, 1.8, 1.2], [4.9, 212.4, 1.2, 0.8]];
    const turn = new THREE.Matrix4().makeRotationZ(-(k * TAU) / 4 - TAU / 8);
    const rings = line.map(([r, z, w, h], i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [nr, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      return [[-1, -0.45], [-1, 0.45], [-0.6, 1], [0.6, 1], [1, 0.45], [1, -0.45], [0.6, -1], [-0.6, -1]].map(([u, v]) => new THREE.Vector3(u * w, r + nr * v * h, z + nz * v * h).applyMatrix4(turn));
    });
    const face = (points, f) => {
      const n = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
      const at = points.map((p) => put(out, p.toArray(), n.toArray(), f, [0.35, 6, 0.5, 0.5]));
      for (let i = 1; i < at.length - 1; i += 1) out.index.push(at[0], at[i], at[i + 1]);
    };
    for (let i = 0; i < rings.length - 1; i += 1) for (let j = 0; j < 8; j += 1) face([rings[i][j], rings[i + 1][j], rings[i + 1][(j + 1) % 8], rings[i][(j + 1) % 8]], j === 6 ? F.dark : j % 2 ? F.redCopper : F.bronze);
    face([...rings.at(-1)].reverse(), F.redCopper);
    face(rings[0], F.dark);
    return out;
  });
  return { body, head, lens: glass, claws, long: 213, tip: 196 };
}

///////////////
// The nine
///////////////

const pertwee = { cap: F.alu, handle: F.spiral, lip: F.trim, grip: F.foil, bands: [F.yellow, F.tape, F.yellow, F.tape, F.yellow], sleeve: F.alu, taper: F.alu, seat: F.burgundy, magnet: F.burgundy, ring: F.burgundy, spoke: F.steel };
const baker = { cap: F.worn, handle: F.worn, lip: F.worn, grip: F.oldWhite, sleeve: F.worn, taper: F.worn, seat: F.oldRed, magnet: F.black, ring: F.haloRed, spoke: F.brass };
const davison = { cap: F.alu, handle: F.alu, lip: F.alu, grip: F.white, sleeve: F.alu, taper: F.alu, seat: F.red, magnet: F.black, ring: F.red, spoke: F.steel };
const closed = { pommel: F.rubber, metal: F.alu, glaze: F.glaze, core: F.steel, cage: F.alu };

// Each one: whose it is, as it is named when pointed at; how it is made; the colour of its light and
// of the glass it shines through; how far its head stands out at rest and runs out at work; and its
// voice: how loud (evened out between them, as measured), the wave, where its pitch starts and ends (Hz), its warble and its chatter [a second, how
// deep], and the band it sings in.
export const SONICS = [
  { id: 'tenth', of: 'The Tenth Doctor', make: () => modern({ ...closed, glaze: F.enamel, track: F.enamel, metal: F.worn, cage: F.worn, slid: true }), light: '#3F9BFF', glass: '#1B103D', standby: 0.015, out: [16, 29],
    voice: { loud: 0.54, wave: 'sawtooth', from: 1180, to: 1420, warble: [31, 160], chatter: [62, 0.75], band: [2600, 2.2] } },
  { id: 'river', of: 'The Tenth Doctor', name: 'River Song\'s sonic, the Tenth Doctor\'s own from later on', make: later, light: '#FF3A2A', idle: '#005DFF', glass: '#001767', standby: 2.6, out: [0, 0],
    voice: { loud: 0.49, wave: 'sawtooth', from: 860, to: 1290, warble: [22, 210], chatter: [44, 0.7], band: [2100, 2.6], twin: 1.5 } },
  { id: 'ninth', of: 'The Ninth Doctor', make: () => modern(closed), light: '#7FC8FF', glass: '#3E8FD0', out: [0, 29],
    voice: { loud: 0.56, wave: 'sawtooth', from: 1320, to: 1320, warble: [27, 120], chatter: [54, 0.8], band: [3000, 2] } },
  { id: 'fifth', of: 'The Fifth Doctor', make: () => classic(davison), light: '#FF2E24', glass: '#C40F16', slide: 9,
    voice: { loud: 0.17, wave: 'square', from: 1560, to: 1560, warble: [19, 330], chatter: [19, 0.35], band: [1900, 3] } },
  { id: 'fourth', of: 'The Fourth Doctor', make: () => classic(baker), light: '#FF6A34', glass: '#8E1A14', slide: 9, bent: 0.045,
    voice: { loud: 0.17, wave: 'square', from: 1380, to: 1380, warble: [16, 300], chatter: [16, 0.4], band: [1700, 3] } },
  { id: 'burnt', of: 'The Tenth Doctor', what: 'first sonic, burnt out on an X-ray machine', make: () => modern({ ...closed, glaze: F.oldGlaze, metal: F.worn, cage: F.worn }), light: '#FF9A3A', glass: '#5A4632', out: [5, 5], bent: 0.05, char: 1,
    voice: { loud: 0.54, wave: 'sawtooth', from: 980, to: 520, warble: [13, 240], chatter: [23, 0.95], band: [1500, 1.6], splutter: true } },
  { id: 'eighth', of: 'The Eighth Doctor', make: film, key: 0.45, light: '#FF2450', glass: '#B00E2A', out: [0, 34],
    voice: { loud: 0.33, wave: 'triangle', from: 1240, to: 1760, warble: [24, 260], chatter: [24, 0.45], band: [2200, 2.4] } },
  { id: 'eleventh', of: 'The Eleventh Doctor', make: clawed, key: 0.95, warm: 1, light: '#46FF7E', glass: '#0B7A3A', out: [0, 5], opens: 0.72,
    voice: { loud: 0.5, wave: 'sawtooth', from: 1540, to: 1960, warble: [41, 260], chatter: [82, 0.6], band: [3300, 2.8], twin: 0.5 } },
  { id: 'third', of: 'The Third Doctor', make: () => classic(pertwee), light: '#FFB42E', glass: '#6E1224', slide: 9,
    voice: { loud: 0.17, wave: 'sine', from: 720, to: 980, warble: [9, 260], chatter: [36, 0.3], band: [1100, 1.4] } },
];
export const named = (sonic) => sonic.name ?? `${sonic.of}'s ${sonic.what ?? 'sonic'}`;

///////////////
// Light and material
///////////////

// The room as the metal mirrors it: worked out from numbers, not drawn from the page, so it is the
// same in every room and costs nothing after the first. Amber walls set with a few lit
// roundels, a pale lamp overhead, the rotor's green-blue to one side, a dark floor.
let mirrored = null;
function surroundings() {
  if (mirrored) return mirrored;
  const [w, h] = [512, 256];
  const data = new Uint16Array(w * h * 4);
  const lamps = [];
  for (const [a, up, wide, power] of [[0.35, 0.1, 0.3, 4.2], [1.75, 0.34, 0.16, 5], [2.5, 0.02, 0.12, 5], [3.5, 0.2, 0.36, 3.4], [4.75, 0.42, 0.13, 5], [5.45, 0.06, 0.19, 4.4]]) lamps.push([Math.cos(up) * Math.sin(a), Math.sin(up), Math.cos(up) * Math.cos(a), Math.cos(wide), power, [1, 0.74, 0.42]]);
  lamps.push([0.18, 0.95, 0.2, Math.cos(0.42), 6.5, [1, 0.93, 0.82]], [-0.86, 0.3, -0.4, Math.cos(0.24), 3.2, [0.42, 0.85, 1]]);
  for (const lamp of lamps) {
    const l = Math.hypot(lamp[0], lamp[1], lamp[2]);
    for (let i = 0; i < 3; i += 1) lamp[i] /= l;
  }
  const half = THREE.DataUtils.toHalfFloat;
  const one = half(1);
  for (let j = 0; j < h; j += 1) {
    const up = ((j + 0.5) / h - 0.5) * Math.PI;
    const [y, flat] = [Math.sin(up), Math.cos(up)];
    for (let i = 0; i < w; i += 1) {
      const a = ((i + 0.5) / w) * TAU;
      const [x, z] = [flat * Math.sin(a), flat * Math.cos(a)];
      const wall = Math.exp(-((y - 0.2) ** 2) / 0.18);
      const c = y < -0.12 ? [0.07, 0.035, 0.022] : [0.05 + 0.36 * wall, 0.032 + 0.2 * wall, 0.022 + 0.085 * wall];
      for (const [lx, ly, lz, edge, power, ink] of lamps) {
        const d = x * lx + y * ly + z * lz;
        if (d < edge - 0.05) continue;
        const k = Math.min(1, Math.max(0, (d - edge + 0.05) / 0.05)) ** 2 * power * (d > edge ? 0.75 + (0.25 * (d - edge)) / (1 - edge) : 1);
        for (let n = 0; n < 3; n += 1) c[n] += k * ink[n];
      }
      const o = (j * w + i) * 4;
      data[o] = half(c[0]);
      data[o + 1] = half(c[1]);
      data[o + 2] = half(c[2]);
      data[o + 3] = one;
    }
  }
  mirrored = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  mirrored.mapping = THREE.EquirectangularReflectionMapping;
  mirrored.colorSpace = THREE.LinearSRGBColorSpace;
  mirrored.minFilter = mirrored.magFilter = THREE.LinearFilter;
  mirrored.wrapS = THREE.RepeatWrapping;
  mirrored.needsUpdate = true;
  return mirrored;
}

const VARYINGS = `
varying vec3 vSpot;
varying vec4 vFin;
varying vec4 vBand;
varying vec3 vRound;
varying vec3 vAlong;
varying vec3 vTipAt;
varying vec3 vKeyTo;
`;
const NOISE = `
uniform vec3 uTip;
uniform vec3 uKey;
uniform float uChar;
uniform float uTipZ;
float sHash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
vec2 sHash2(vec2 p) { float n = sHash(p); return vec2(n, sHash(p + n + 3.1)); }
float sNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float sNoise3(vec3 p) {
  float k = floor(p.z), f = fract(p.z);
  f = f * f * (3.0 - 2.0 * f);
  return mix(sNoise(p.xy + k * vec2(17.3, 31.7)), sNoise(p.xy + (k + 1.0) * vec2(17.3, 31.7)), f);
}
float sFbm(vec3 p) { return 0.55 * sNoise3(p) + 0.3 * sNoise3(p.yzx * 2.13 + 7.7) + 0.15 * sNoise3(p.zxy * 4.31 + 3.3); }
// The glaze's cracks: how near the border between two cells, n cells round the grip.
float sCrack(float a, float z, float r, float n) {
  n = floor(n + 0.5);
  float size = 6.28318 * r / n;
  vec2 p = vec2(a / 6.28318 * n, z / size);
  vec2 i = floor(p), f = fract(p);
  float d1 = 9.0, d2 = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y);
    vec2 o = vec2(x, y) + 0.12 + 0.76 * sHash2(vec2(mod(c.x, n), c.y) + n) - f;
    float d = dot(o, o);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return (sqrt(d2) - sqrt(d1)) * size;
}
// How far the pattern stands proud, in millimetres, at the angle a, z along, r from the axis.
float sProud(float a, float z, float r, float kind, float n) {
  if (kind < 0.5) return (n > 1.5 ? 0.0006 : 0.0032) * sNoise(vec2(cos(a) * 1.4 + 3.0, z * 17.0)) + (n > 0.5 && n < 1.5 ? 0.02 * sNoise3(vec3(cos(a) * r, sin(a) * r, z) * 0.8) : 0.0);
  if (kind < 1.5) {
    n = floor(n + 0.5);
    float u = a / 6.28318 * n, v = z / (6.28318 * r / n);
    vec2 d = abs(fract(vec2(u + v, u - v) * 0.5 + 0.25) - 0.5) * 2.0;
    return 0.42 * smoothstep(0.05, 0.6, min(d.x, d.y));
  }
  if (kind < 2.5) return 0.09 * smoothstep(0.02, 0.32, sCrack(a, z, r, n)) + 0.05 * sNoise3(vec3(cos(a) * r, sin(a) * r, z) * 0.5);
  if (kind < 3.5) return 0.3 * abs(sin(a * n * 0.5));
  if (kind > 5.5 && kind < 6.5) return (n > 0.5 ? 0.12 : 0.03) * sNoise3(vec3(cos(a) * r, sin(a) * r, z) * (n > 0.5 ? 0.9 : 4.0));
  return 0.004 * sNoise(vec2(cos(a) * 1.4 + 3.0, z * 9.0));
}
`;
const SURFACE = `#include <color_fragment>
  float sRough = vFin.x, sMetal = vFin.y;
  float sKind = floor(vFin.z + 0.5), sN = vFin.w;
  float sR = max(length(vSpot.xy), 0.0001) * 1000.0, sA = atan(vSpot.x, vSpot.y) + 3.14159, sZ = vSpot.z * 1000.0;
  float sPixel = max(length(dFdx(vSpot)), length(dFdy(vSpot))) * 1000.0;       // millimetres to a pixel
  vec3 sInk = diffuseColor.rgb;
  vec3 sLit = vec3(0.0);
  float sFine = 1.0 - smoothstep(0.25, 0.8, sPixel);
  vec3 sAt = vSpot * 120.0;
  float sPatch = smoothstep(0.2, 0.8, sFbm(sAt * 1.4 + 5.0));
  float sConvex = max(vBand.z, 0.0) * exp(-vBand.x / 0.45) + max(vBand.w, 0.0) * exp(-(vBand.y - vBand.x) / 0.45);
  float sCave = max(-vBand.z, 0.0) * exp(-vBand.x / 1.1) + max(-vBand.w, 0.0) * exp(-(vBand.y - vBand.x) / 1.1);
  float sStep = 0.0;
  if (sKind == 2.0) {
    float crack = sCrack(sA, sZ, sR, sN);
    float line = 1.0 - smoothstep(0.05, 0.2 + sPixel, crack);
    sInk *= 0.86 + 0.24 * sPatch;
    sInk = mix(sInk, sInk * vec3(0.17, 0.14, 0.11), line * mix(0.55, 0.95, sFine));
    sRough = mix(sRough, 0.75, line);
  } else if (sKind == 4.0 || sKind == 10.0) {
    float hold = sFbm(sAt * 2.6 + 11.0) * 0.75 + 0.25 * sNoise3(sAt * 9.0);
    float bare = smoothstep(0.0, 0.035, sN * 0.78 + sConvex * (0.18 + sN * 0.5) - hold);
    sInk = mix(sInk * (0.82 + 0.3 * sPatch), sKind == 10.0 ? vec3(0.5, 0.29, 0.09) * (0.6 + 0.6 * sPatch) : vec3(0.5, 0.51, 0.52), bare);
    sRough = mix(sRough, 0.36, bare);
    sMetal = mix(sMetal, 1.0, bare);
  } else if (sKind == 7.0) {
    float wind = fract(sA / 6.28318 + sZ / 11.0);
    float black = smoothstep(0.0, 0.03 + sPixel * 0.09, wind) * (1.0 - smoothstep(0.3, 0.33 + sPixel * 0.09, wind));
    sInk = mix(sInk, vec3(0.012), black);
    sRough = mix(sRough, 0.38, black);
    sMetal = mix(sMetal, 0.0, black);
  } else if (sKind == 8.0) {
    // Gunmetal darkened by handling, with traces of green in its corners.
    float brown = sFbm(sAt * 2.2 + 2.0);
    float green = clamp(sCave * 1.2 + smoothstep(0.66, 0.9, brown) * 0.35, 0.0, 1.0);
    sInk = mix(sInk * mix(0.42, 1.0, smoothstep(0.25, 0.75, 1.0 - brown)), vec3(0.09, 0.14, 0.1), green * 0.6);
    sRough = mix(sRough + 0.14 * brown, 0.75, green);
    sMetal = mix(sMetal, 0.4, green * 0.7);
  } else if (sKind == 9.0) {
    sLit = sInk * 1.6;
  } else if (sKind == 1.0) {
    sInk *= mix(0.72, 0.5 + 1.3 * sProud(sA, sZ, sR, 1.0, sN), sFine);
    sRough = mix(0.42, sRough, sFine);
  }
  // Handled for years: fingers have dulled it in patches, scratched it, and rubbed its edges bright.
  float sUsed = sMetal * (0.45 + 0.55 * step(0.5, sN) * step(sKind, 0.5));
  sRough *= 0.8 + 0.55 * sPatch;
  float sScratch = 0.0;
  for (int k = 0; k < 3; k++) {
    // Long thin marks across it, each set at its own slant.
    float slant = 0.35 + 0.8 * float(k);
    vec2 q = vec2(sAt.z * cos(slant) + (sAt.x + sAt.y) * sin(slant), sAt.z * sin(slant) - (sAt.x + sAt.y) * cos(slant));
    sScratch += smoothstep(0.95, 1.0, sNoise(vec2(q.x * 0.45 + float(k) * 9.0, q.y * 26.0)));
  }
  sInk *= 1.0 - (0.2 + 0.3 * step(0.5, sN) * step(sKind, 0.5) * step(sN, 1.5)) * sUsed * sPatch;
  sInk = mix(sInk, sInk * 0.55, clamp(sScratch, 0.0, 1.0) * sUsed * sFine * 0.8);
  sRough = clamp(sRough + 0.25 * sScratch * sUsed * sFine, 0.05, 1.0);
  sInk = mix(sInk, min(sInk * 1.35, vec3(0.95)), clamp(sConvex, 0.0, 1.0) * sMetal * 0.8);
  sRough = mix(sRough, min(sRough, 0.2), clamp(sConvex, 0.0, 1.0) * sMetal * 0.7);
  sInk = mix(sInk, sInk * vec3(0.2, 0.16, 0.12), clamp(sCave, 0.0, 1.0) * (0.5 + 0.5 * sPatch));
  sRough = mix(sRough, 0.8, clamp(sCave, 0.0, 1.0) * 0.6);
  if (uChar > 0.0) {
    // Burnt from its tip back: soot, and the straw and blue that heat leaves in metal.
    float heat = smoothstep(uTipZ * 1000.0 - 118.0, uTipZ * 1000.0 - 12.0, sZ + 34.0 * (sPatch - 0.5)) * uChar;
    vec3 temper = mix(vec3(0.75, 0.5, 0.22), vec3(0.3, 0.27, 0.42), smoothstep(0.3, 0.6, heat));
    sInk = mix(sInk, sInk * temper, sMetal * smoothstep(0.03, 0.35, heat));
    float soot = smoothstep(0.3, 0.8, heat + 1.1 * (sFbm(sAt * 2.4) - 0.52)) * smoothstep(0.02, 0.3, heat);
    sInk = mix(sInk, vec3(0.009, 0.008, 0.007) + 0.022 * smoothstep(0.5, 0.8, sFbm(sAt * 5.0)), soot * 0.93);
    sRough = mix(sRough, 0.88, soot);
    sMetal *= 1.0 - 0.8 * soot;
  }
  diffuseColor.rgb = sInk;
  vec2 sLean = vec2(0.0);
  if (sFine > 0.01) {
    float e = max(0.04, sPixel * 0.6);
    float here = sProud(sA, sZ, sR, sKind, sN);
    sLean = vec2(sProud(sA + e / sR, sZ, sR, sKind, sN) - here, sProud(sA, sZ + e, sR, sKind, sN) - here) / e * sFine;
  }`;

const TRAVEL = `#include <begin_vertex>
  vSpot = position + vec3(0.0, 0.0, uShift);
  vFin = aFin;
  vBand = aBand;
  vec3 round = normalize(vec3(position.y, -position.x, 0.0) + vec3(0.00001, 0.0, 0.0));
  vRound = normalize(normalMatrix * round);
  vAlong = normalize(normalMatrix * cross(round, normal));
  vTipAt = (modelViewMatrix * vec4(0.0, 0.0, uTipZ - uShift, 1.0)).xyz;
  vKeyTo = normalize(normalMatrix * uKeyTo);`;

// The metal and the rest of it, lit by the room's own lamps, by what it mirrors, by a small lamp over
// it, and by its own tip.
function finish(uniforms, shift) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMap: surroundings(), envMapIntensity: 0.6 });
  const own = { ...uniforms, uShift: shift };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 aFin;\nattribute vec4 aBand;\nuniform float uShift;\nuniform float uTipZ;\nuniform vec3 uKeyTo;\n${VARYINGS}`)
      .replace('#include <begin_vertex>', TRAVEL);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uWarm;\n${VARYINGS}\n${NOISE}`)
      .replace('#include <color_fragment>', SURFACE)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = sRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal - sLean.x * vRound - sLean.y * vAlong);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += sLit;')
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
  // Warm in the hand: what its own light throws back on it from the room keeps to the metal's colour.
  vec3 sKept = sInk / max(sInk.r, 0.01) * 1.1;
  reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, min(reflectedLight.directDiffuse, reflectedLight.directDiffuse.r * sKept), uWarm);
  reflectedLight.directSpecular = mix(reflectedLight.directSpecular, min(reflectedLight.directSpecular, reflectedLight.directSpecular.r * sKept) * 0.7, uWarm);
  {
    IncidentLight sLamp;
    sLamp.visible = true;
    sLamp.direction = normalize(vKeyTo);
    sLamp.color = uKey;
    RE_Direct(sLamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    vec3 toTip = vTipAt - geometryPosition;
    float far = length(toTip) * 1000.0;
    sLamp.direction = normalize(toTip / max(far * 0.001, 0.0001) + geometryNormal * 0.5);
    sLamp.color = uTip / (1.0 + far * far / 260.0) * (1.0 - uWarm);
    RE_Direct(sLamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    // A warm light all over it, and its tip's only on the claws, within and round to their sides.
    float sPower = max(uTip.r, max(uTip.g, uTip.b));
    vec3 sDeep = uTip / max(sPower, 0.001);
    float sFacing = smoothstep(-0.55, 0.05, dot(geometryNormal, normalize(toTip))) / (1.0 + pow(far / 24.0, 4.0));
    reflectedLight.directSpecular *= 1.0 - 0.96 * uWarm * min(1.0, sFacing * 2.0);     // (so that its green shows as green)
    reflectedLight.directDiffuse *= 1.0 - 0.8 * uWarm * sFacing;
    float sOver = 0.5 + 0.5 * dot(geometryNormal, normalize(vKeyTo));
    float sBrow = pow(1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0), 3.0);
    reflectedLight.directDiffuse += uWarm * sInk * vec3(1.0, 0.76, 0.52) * mix(0.3, 1.0, sMetal) * (0.09 + 0.85 * pow(sOver, 3.5) + 0.3 * sBrow) * (1.0 - 0.8 * sFacing);
    reflectedLight.directDiffuse += uWarm * sDeep * sDeep * min(0.75, sPower * 0.3) * sFacing;
  }`);
  };
  material.customProgramCacheKey = () => 'tardis-sonic';
  return material;
}

// The emitter's glass: tinted and glossy when dark; alight, white-hot in its middle and its own colour
// at its edge.
function lensOf(uniforms, glass) {
  const material = new THREE.MeshStandardMaterial({ color: glass, roughness: 0.07, metalness: 0, envMap: surroundings(), envMapIntensity: 0.7 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uTip;\nuniform float uChar;\nuniform float uCyan;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  {
    float straight = pow(clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.2);
    float power = max(uTip.r, max(uTip.g, uTip.b));
    totalEmissiveRadiance += uTip * (0.1 + 0.36 * straight) + vec3(power) * 0.16 * pow(straight, 4.0) * smoothstep(0.8, 3.0, power);
    totalEmissiveRadiance *= 1.0 - 0.55 * uChar;
  }`)
      .replace('#include <tonemapping_fragment>', `#include <tonemapping_fragment>
  // Keep River's cobalt rim and cyan core saturated through the filmic highlight roll-off.
  if (uCyan > 0.0) {
    float facing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
    vec3 blue = vec3(0.002, 0.025 + 0.84 * smoothstep(0.28, 0.9, facing), 1.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, blue * gl_FragColor.b, uCyan);
  }`);
  };
  material.customProgramCacheKey = () => 'tardis-sonic-lens';
  return material;
}

// The clear tube, seen by its edges and by what it mirrors.
function clear() {
  const material = new THREE.MeshStandardMaterial({ color: '#0A1014', roughness: 0.04, metalness: 0, transparent: true, depthWrite: false, envMap: surroundings(), envMapIntensity: 0.9, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `float edge = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);
  diffuseColor.a = 0.1 + 0.5 * edge;
  #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'tardis-sonic-tube';
  return material;
}

const offsetBy = new THREE.Vector3();
// One of them, built: a group along +z with its tail at the origin, its sliding parts, and light(level),
// which lights its tip. `parts` are all its meshes.
export function make(sonic) {
  const made = sonic.make();
  const group = new THREE.Group();
  const uniforms = { uTip: { value: new THREE.Color(0) }, uKey: { value: new THREE.Color('#FFE2B8') }, uKeyTo: { value: new THREE.Vector3(0.5, 0.8, 0.3).normalize() }, uChar: { value: sonic.char ?? 0 }, uCyan: { value: 0 }, uWarm: { value: 0 }, uTipZ: { value: made.tip * MM } };
  const parts = {};
  const still = { value: 0 };
  const mesh = (name, material) => {
    if (!made[name]) return;
    const piece = new THREE.Mesh(shaped(made[name]), material);
    piece.name = `sonic-${name}`;
    piece.raycast = () => {};                       // it is its pocket that is pointed at (eggs.js)
    group.add(piece);
    parts[name] = piece;
  };
  mesh('body', finish(uniforms, still));
  mesh('sleeve', parts.body.material);
  const out = { value: 0 };
  mesh('head', finish(uniforms, out));
  mesh('neck', parts.head.material);
  mesh('lens', lensOf(uniforms, sonic.glass));
  mesh('tube', clear());
  const halo = glow(group, sonic.light, 0.05, 0, 0, made.tip * MM, 0);
  halo.raycast = () => {};
  if (sonic.bent) for (const piece of [parts.head, parts.lens]) {
    // A little bent where the head joins on.
    const g = piece.geometry;
    const from = (made.long - 60) * MM;
    g.translate(0, 0, -from).rotateX(sonic.bent).translate(0, 0, from);
  }
  // Its claws, each a piece of its own that turns about its hinge.
  const claws = (made.claws ?? []).map((each, k) => {
    made[`claw${k}`] = each;
    mesh(`claw${k}`, parts.body.material);
    const a = (k * TAU) / 4 + TAU / 8;
    return { piece: parts[`claw${k}`], hinge: new THREE.Vector3(Math.sin(a) * HINGE[0], Math.cos(a) * HINGE[0], HINGE[1]).multiplyScalar(MM), axis: new THREE.Vector3(-Math.cos(a), Math.sin(a), 0) };
  });
  const spring = (angle) => { for (const { piece, hinge, axis } of claws) piece.position.copy(hinge).sub(offsetBy.copy(hinge).applyQuaternion(piece.quaternion.setFromAxisAngle(axis, angle))); };
  const color = new THREE.Color();
  const cool = new THREE.Color(sonic.idle ?? sonic.light);
  const hot = new THREE.Color(sonic.light);
  const place = (run, slide) => {
    out.value = run * MM;
    for (const name of ['head', 'lens', 'neck', 'tube']) if (parts[name]) parts[name].position.z = run * MM;
    if (parts.neck) parts.neck.visible = parts.tube.visible = run > 0.5 && !group.userData.far;
    if (parts.sleeve) parts.sleeve.position.z = -slide * MM;
    uniforms.uTipZ.value = (made.tip + run) * MM;
    halo.position.z = (made.tip + run) * MM;
  };
  place(sonic.out?.[0] ?? 0, 0);
  const all = [...group.children];
  return {
    group, parts: all, uniforms, halo, long: made.long, tip: made.tip,
    // How lit its tip is, 0 to 1 and over, how far through its work it is, and the small lamp on it.
    light(level, work, key) {
      const active = Math.min(1, work * 3);
      color.copy(cool).lerp(hot, sonic.idle ? active : 1);
      // The Tenth's glass goes dark between uses. River's stays blue until the red setting takes over.
      uniforms.uCyan.value = sonic.idle ? 1 - active : 0;
      if (sonic.standby !== undefined) level += (Math.min(1, level * sonic.standby) - level) * (1 - active);
      uniforms.uTip.value.copy(color).multiplyScalar(level * 3.4);
      halo.material.color.copy(color);
      halo.material.opacity = Math.min(1, 0.12 + level * 0.5, level * 1.5);
      halo.scale.setScalar(0.045 + 0.05 * level);
      uniforms.uKey.value.set('#FFE2B8').multiplyScalar(key);
      return color;
    },
    // Its head run out, its sleeve drawn back or its claws sprung open, by its work.
    work(k) {
      const [rest, most] = sonic.out ?? [0, 0];
      place(rest + (most - rest) * k, (sonic.slide ?? 0) * k);
      if (claws.length) spring(sonic.opens * (k + 0.3 * Math.sin(k * Math.PI) * k));     // past open, and back
    },
    triangles: all.reduce((sum, piece) => sum + (piece.isMesh ? piece.geometry.index.count / 3 : 0), 0),
  };
}

///////////////
// The pockets
///////////////

const PATCH = [0.082, 0.022];                       // a pocket's width, and how far it goes on below the tail of what is in it
const AROUND = [0.105, 0.155, 0.14];                  // the cloth gone over about a pocket's mouth: to each side, below and above it
const ROUND = 0.0112;                               // half the thickness of what is in it
const DEEP = 0.47;                                  // the share of a sonic that is down in its pocket

const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// The cloth in front of a pocket's place: every triangle there of the garment as it hangs, in the
// frame of whoever would wear it (x across as one faces it, y up, z out of its front), and how far
// out the cloth stands at any point.
function clothAt(frame, meshes, [x0, y0]) {
  const [left, right, low, high] = [x0 - AROUND[0], x0 + AROUND[0], y0 - AROUND[1], y0 + AROUND[2]];
  const into = new THREE.Matrix4();
  const back = frame.clone().invert();
  const turn = new THREE.Matrix3();
  const v = new THREE.Vector3();
  const box = new THREE.Box3();
  const faces = [];
  for (const mesh of meshes) {
    const g = mesh.geometry;
    mesh.updateWorldMatrix(true, false);
    into.multiplyMatrices(back, mesh.matrixWorld);
    if (!g.boundingBox) g.computeBoundingBox();
    box.copy(g.boundingBox).applyMatrix4(into);
    if (box.min.x > right || box.max.x < left || box.min.y > high || box.max.y < low) continue;
    turn.getNormalMatrix(into);
    const { position: p, normal: n, uv, color } = g.attributes;
    const at = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) v.fromBufferAttribute(p, i).applyMatrix4(into).toArray(at, i * 3);
    const count = g.index ? g.index.count : p.count;
    const corner = (i) => {
      const w = v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize();
      return [at[i * 3], at[i * 3 + 1], at[i * 3 + 2], w.x, w.y, w.z, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, color ? color.getX(i) : 1, color ? color.getY(i) : 1, color ? color.getZ(i) : 1];
    };
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (g.index ? g.index.getX(i + k) : i + k));
      const [ax, ay, bx, by, cx, cy] = [at[a * 3], at[a * 3 + 1], at[b * 3], at[b * 3 + 1], at[c * 3], at[c * 3 + 1]];
      if (Math.min(ax, bx, cx) > right || Math.max(ax, bx, cx) < left || Math.min(ay, by, cy) > high || Math.max(ay, by, cy) < low) continue;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-10 || (area < 0 && mesh.material.side === THREE.FrontSide)) continue;
      const points = [corner(a), corner(b), corner(c)];
      const out = Math.max(points[0][2], points[1][2], points[2][2]);
      if (out < 0 || out > 0.5) continue;           // its back, or something standing in front of it
      faces.push({ mesh, points: area > 0 ? points : [points[0], points[2], points[1]] });
    }
  }
  // How far out the foremost cloth is, on a grid of 4 mm, and that smoothed, for what lies on it.
  const step = 0.004;
  const [nx, ny] = [Math.ceil((right - left) / step) + 1, Math.ceil((high - low) / step) + 1];
  const top = new Float32Array(nx * ny).fill(-1);
  for (const { points: [a, b, c] } of faces) {
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    const [i0, i1] = [Math.max(0, Math.ceil((Math.min(a[0], b[0], c[0]) - left) / step)), Math.min(nx - 1, Math.floor((Math.max(a[0], b[0], c[0]) - left) / step))];
    const [j0, j1] = [Math.max(0, Math.ceil((Math.min(a[1], b[1], c[1]) - low) / step)), Math.min(ny - 1, Math.floor((Math.max(a[1], b[1], c[1]) - low) / step))];
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) {
      const [x, y] = [left + i * step, low + j * step];
      const wb = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / area;
      const wc = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / area;
      if (wb < -1e-4 || wc < -1e-4 || wb + wc > 1.0001) continue;
      const z = a[2] + wb * (b[2] - a[2]) + wc * (c[2] - a[2]);
      if (z > top[j * nx + i]) top[j * nx + i] = z;
    }
  }
  const even = new Float32Array(nx * ny).fill(-1);
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) {
    let [sum, weight] = [0, 0];
    for (let q = -2; q <= 2; q += 1) for (let p = -2; p <= 2; p += 1) {
      const z = top[Math.min(ny - 1, Math.max(0, j + q)) * nx + Math.min(nx - 1, Math.max(0, i + p))];
      if (z > -0.9) { const w = Math.exp(-(p * p + q * q) / 4); sum += z * w; weight += w; }
    }
    if (weight) even[j * nx + i] = sum / weight;
  }
  const read = (grid) => (x, y) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - left) / step));
    const w = Math.min(ny - 1.001, Math.max(0, (y - low) / step));
    const [i, j] = [Math.floor(u), Math.floor(w)];
    const z = [grid[j * nx + i], grid[j * nx + i + 1], grid[(j + 1) * nx + i], grid[(j + 1) * nx + i + 1]];
    if (Math.min(...z) < -0.9) return Math.max(...z);
    return (z[0] * (1 - u + i) + z[1] * (u - i)) * (1 - w + j) + (z[2] * (1 - u + i) + z[3] * (u - i)) * (w - j);
  };
  return { faces, top: read(top), even: read(even) };
}

// How a sonic stands in its pocket: its axis up the cloth, leaning `lean` to the side, as close as it
// can lie with none of it inside the cloth. In the wearer's frame.
function lie(cloth, { at: [x0, y0], lean = 0 }, made) {
  const [long, down] = [made.long * MM, made.long * MM * DEEP];
  const way = [Math.sin(lean), Math.cos(lean)];
  let best = null;
  for (let slope = -0.4; slope <= 0.401; slope += 0.04) {
    let off = -Infinity;
    const under = [];
    for (let s = -down; s <= long - down; s += 0.006) {
      const [x, y] = [x0 + way[0] * s, y0 + way[1] * s];
      const z = Math.max(cloth.even(x, y), cloth.top(x - ROUND, y) - 0.004, cloth.top(x + ROUND, y) - 0.004);     // a lapel beside it counts too
      if (z < -0.9) continue;
      under.push([s, z]);
      off = Math.max(off, z + (s > long - down - 0.03 ? made.wide * MM : ROUND) - slope * s);
    }
    const gap = under.reduce((sum, [s, z]) => sum + (off + slope * s - z) * (s < 0 ? 2 : 1), 0) / Math.max(1, under.length);
    if (!best || gap < best.gap) best = { slope, off: off > -1 ? off : 0.1, gap };
  }
  const along = new THREE.Vector3(way[0], way[1], best.slope).normalize();
  const out = new THREE.Vector3(0, 0, 1).addScaledVector(along, -along.z).normalize();
  const side = new THREE.Vector3().crossVectors(out, along);
  const mouth = new THREE.Vector3(x0, y0, best.off);
  return {
    down, way, slope: best.slope, off: best.off, mouth, along,
    matrix: new THREE.Matrix4().makeBasis(side, out, along).setPosition(mouth.clone().addScaledVector(along, -down)),
  };
}

// A polygon cut off at a straight line across x (axis 0) or y (1), keeping its side `sign` of `edge`.
function cut(polygon, axis, edge, sign) {
  const kept = [];
  for (let i = 0; i < polygon.length; i += 1) {
    const [a, b] = [polygon[i], polygon[(i + 1) % polygon.length]];
    const [da, db] = [(a[axis] - edge) * sign, (b[axis] - edge) * sign];
    if (da >= 0) kept.push(a);
    if (da * db < 0) kept.push(a.map((v, k) => v + ((b[k] - v) * da) / (da - db)));
  }
  return kept;
}

// A patch pocket sewn on where a sonic is to stand, cut from the garment's own cloth so its weave and
// pattern run on over it, lying on the cloth, tented over what is in it and open at the top; and the
// cloth round it, both in the small lamp's light. In the wearer's frame, a mesh for each material.
function sew(cloth, spec, set, thread) {
  const [x0, y0] = spec.at;
  const [half, foot] = [PATCH[0] / 2, y0 - set.down - PATCH[1]];
  // It is cut on the slant, falling to the side where the cloth turns away, so that from the eye its
  // mouth runs straight. `level` takes a height to the pocket's own.
  const across = cloth.even(x0 + half, y0) - cloth.even(x0 - half, y0);
  const slant = Math.max(-0.4, Math.min(0.4, ((spec.outfit ? 0.75 : 0.25) * across) / (2 * half)));
  const level = (x, y) => y - slant * (x - x0);
  // How far inside the pocket's edge a point is; its lower corners are round. Its open top is no edge.
  const inside = (x, high) => {
    const y = level(x, high);
    const [qx, qy] = [Math.abs(x - x0) - (half - 0.016), foot + 0.016 - y];
    return 0.016 - Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - Math.min(Math.max(qx, qy), 0);
  };
  const beside = (x, y) => {                                                  // along the sonic from the mouth, and across it
    const [dx, dy] = [x - x0, y - y0];
    return [dx * set.way[0] + dy * set.way[1], Math.abs(dx * set.way[1] - dy * set.way[0])];
  };
  const raised = (x, y, z) => {
    const edge = inside(x, y);
    const up = level(x, y) - y0;
    const flat = 0.0022 * smooth(-0.0005, 0.003, edge) + 0.0009 * smooth(-0.0135, -0.0125, up) - 0.0006;
    const [s, across] = beside(x, y);
    const axis = set.off + set.slope * s;
    const crown = across < ROUND ? axis + Math.sqrt(ROUND * ROUND - across * across) * 0.96 : axis + 0.28 * ROUND;
    const drape = across < ROUND ? 1 : Math.exp(-(((across - ROUND) / 0.013) ** 2));
    const held = smooth(-set.down - 0.016, -set.down - 0.003, s) * smooth(0, 0.012, edge);
    const gape = 0.003 * smooth(-0.03, 0, up) * Math.max(0, 1 - ((x - x0) / half) ** 2);
    return Math.max(flat, (crown + 0.0026 - z) * drape * held) + gape;
  };
  // How far out the cloth is, or where the pocket runs past its edge, the nearest of it inward.
  const near = (x, y) => {
    for (let k = 0; k < 1; k += 0.1) {
      const z = cloth.top(x + (x0 - x) * k, y);
      if (z > -0.9) return z;
    }
    return set.off;
  };
  const lamp = (x, y) => 1 + spec.lit * (1 - smooth(0, 0.1, Math.hypot(x - x0, (y - y0) * 0.72)));
  const piles = new Map();
  const pileOf = (mesh) => {
    if (!piles.has(mesh)) piles.set(mesh, { position: [], normal: [], uv: [], color: [] });
    return piles.get(mesh);
  };
  const corner = (out, p, lift, lean, light) => {
    out.position.push(p[0], p[1], p[2] + lift);
    const n = new THREE.Vector3(p[3] - lean[0], p[4] - lean[1], p[5]).normalize();
    out.normal.push(n.x, n.y, n.z);
    out.uv.push(p[6], p[7]);
    out.color.push(p[8] * light, p[9] * light, p[10] * light);
  };
  // Lay every piece of cloth in the box, cut to squares of `size`, raised and shaded by `dress`.
  const lay = (box, size, dress, skip) => {
    const [ni, nj] = [Math.ceil((box[1] - box[0]) / size - 0.01), Math.ceil((box[3] - box[2]) / size - 0.01)];
    const [sx, sy] = [(box[1] - box[0]) / ni, (box[3] - box[2]) / nj];
    for (const { mesh, points: hung } of cloth.faces) {
      const points = hung.map((p) => { const q = [...p]; q[1] = level(p[0], p[1]); return q; });
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      for (let i = Math.max(0, Math.floor((Math.min(...xs) - box[0]) / sx)); i <= Math.min(ni - 1, Math.floor((Math.max(...xs) - box[0]) / sx)); i += 1) {
        for (let j = Math.max(0, Math.floor((Math.min(...ys) - box[2]) / sy)); j <= Math.min(nj - 1, Math.floor((Math.max(...ys) - box[2]) / sy)); j += 1) {
          if (skip?.(box[0] + (i + 0.5) * sx, box[2] + (j + 0.5) * sy)) continue;
          let piece = cut(points, 0, box[0] + i * sx, 1);
          if (piece.length > 2) piece = cut(piece, 0, box[0] + (i + 1) * sx, -1);
          if (piece.length > 2) piece = cut(piece, 1, box[2] + j * sy, 1);
          if (piece.length > 2) piece = cut(piece, 1, box[2] + (j + 1) * sy, -1);
          if (piece.length < 3) continue;
          for (const p of piece = piece.map((q) => [...q])) p[1] += slant * (p[0] - x0);
          const middle = [0, 1, 2].map((k) => piece.reduce((sum, p) => sum + p[k], 0) / piece.length);
          if (middle[2] < Math.min(cloth.top(middle[0] - 0.005, middle[1]), cloth.top(middle[0], middle[1]), cloth.top(middle[0] + 0.005, middle[1])) - 0.009) continue;   // cloth under other cloth, but not beside its edge
          const out = pileOf(mesh);
          const dressed = piece.map((p) => dress(p));
          for (let k = 1; k < piece.length - 1; k += 1) for (const c of [0, k, k + 1]) corner(out, piece[c], ...dressed[c]);
        }
      }
    }
  };
  // The garment round the pocket, a hair proud of itself, lit, and dark close to the pocket's edge.
  lay([x0 - AROUND[0] + 0.002, x0 + AROUND[0] - 0.002, y0 - AROUND[1] + 0.002, y0 + AROUND[2] - 0.002], 0.021, (p) => {
    const up = level(p[0], p[1]) - y0;
    const edge = up > 0 ? -Math.hypot(Math.max(0, Math.abs(p[0] - x0) - half), up) : inside(p[0], p[1]);
    return [0.0006, [0, 0], lamp(p[0], p[1]) * (1 - 0.4 * Math.exp(-Math.max(0, -edge) / 0.006))];
  }, (x, y) => y < y0 - 0.012 && inside(x, y + slant * (x - x0)) > 0.012);
  // The pocket.
  lay([x0 - half - 0.001, x0 + half + 0.001, foot - 0.001, y0], 0.0074, (p) => {
    const lift = raised(p[0], p[1], p[2]);
    const e = 0.0012;
    const z = cloth.even(p[0], p[1]);
    const lean = [(raised(p[0] + e, p[1], cloth.even(p[0] + e, p[1])) - raised(p[0] - e, p[1], cloth.even(p[0] - e, p[1]))) / (2 * e), (raised(p[0], p[1], z) - raised(p[0], p[1] - e, z)) / e];
    return [lift, lean, lamp(p[0], p[1]) * (0.72 + 0.28 * smooth(0, 0.005, inside(p[0], p[1])))];
  });
  // Down inside its mouth: the lining, dark, from the lip back to the cloth.
  {
    const mesh = cloth.faces.find(({ points }) => points[0][2] > 0)?.mesh;
    if (mesh) {
      const out = pileOf(mesh);
      const from = cloth.faces.find((face) => face.mesh === mesh).points[0];
      const N = 14;
      const row = (k) => {
        const x = x0 + (k / N - 0.5) * 2 * (half - 0.0015);
        const mouth = y0 + slant * (x - x0);
        const z = near(x, mouth);
        const lip = z + raised(x, mouth, z);
        const at = (y, w) => [x, y, w, 0, 0.8, 0.6, ...from.slice(6)];
        return [at(mouth, lip), at(mouth - 0.0006, lip - 0.0016), at(mouth - 0.009, z - 0.004)];
      };
      for (let k = 0; k < N; k += 1) {
        const [a, b] = [row(k), row(k + 1)];
        for (const [q, light] of [[0, 0.95], [1, 0.05]]) for (const p of [a[q], b[q], b[q + 1], a[q], b[q + 1], a[q + 1]]) corner(out, p, 0, [0, 0], light);
      }
    }
  }
  const group = new THREE.Group();
  for (const [mesh, out] of piles) {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(out[name], size));
    const material = mesh.material.clone();
    material.vertexColors = true;
    material.side = THREE.DoubleSide;
    material.flatShading = false;
    material.onBeforeCompile = mesh.material.onBeforeCompile;
    material.customProgramCacheKey = mesh.material.customProgramCacheKey;
    material.needsUpdate = true;
    group.add(new THREE.Mesh(g, material));
  }
  // Its stitching: a thread in and out all round, 3.5 mm in from its edge.
  const stitches = [];
  const [r, inset] = [0.0125, 0.0035];
  const down = y0 - 0.004 - (foot + inset + r);
  const flatRun = PATCH[0] - 2 * inset - 2 * r;
  const total = 2 * down + flatRun + Math.PI * r;
  const onPath = (s) => {
    const [xl, xr, yb] = [x0 - half + inset, x0 + half - inset, foot + inset];
    if (s < down) return [xl, y0 - 0.004 - s];
    s -= down;
    if (s < (Math.PI * r) / 2) return [xl + r - r * Math.cos(s / r), yb + r - r * Math.sin(s / r)];
    s -= (Math.PI * r) / 2;
    if (s < flatRun) return [xl + r + s, yb];
    s -= flatRun;
    if (s < (Math.PI * r) / 2) return [xr - r + r * Math.sin(s / r), yb + r - r * Math.cos(s / r)];
    return [xr, yb + r + s - (Math.PI * r) / 2];
  };
  const count = Math.floor(total / 0.0052);
  for (let k = 0; k < count; k += 1) {
    const [a, b] = [onPath(((k + 0.18) / count) * total), onPath(((k + 0.82) / count) * total)];
    const n = [-(b[1] - a[1]), b[0] - a[0]];
    const l = Math.hypot(...n) || 1;
    const w = 0.00045;
    const p = [[a, w], [a, -w], [b, -w], [b, w]].map(([at, off]) => {
      const x = at[0] + (n[0] / l) * off;
      const y = at[1] + (n[1] / l) * off + slant * (x - x0);
      const z = near(x, y);
      return [x, y, z + raised(x, y, z) + 0.0006];
    });
    for (const i of [0, 1, 2, 0, 2, 3]) stitches.push(...p[i]);
  }
  const seam = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(stitches, 3));
  seam.computeVertexNormals();
  group.add(new THREE.Mesh(seam, std(thread, { rough: 0.8, side: THREE.DoubleSide, emissive: thread, ei: 0.25 })));
  return group;
}

///////////////
// Taking one, and putting it back
///////////////

const TALL = 1.7;                                   // the owner's eye above the floor
const SEEN = 1;                                     // the layer only the wardrobe's mirror draws (areas/wardrobe.js)
const ease = (p) => p * p * (3 - 2 * p);
const TAIL = [0.132, -0.152, -0.232];               // where the tail rides in the hand, in the eye's own coordinates: just out of sight, as a hand would cover it
const POINT = [-0.21, 0.54, -0.82];                  // and which way it points, up and ahead
const WORKING = [[0.098, -0.128, -0.27], [-0.075, 0.12, -0.99]];     // the same while it works on something: straight at it
const WORKS = 1.15;                                 // seconds it works for
const FAR = 4.5;                                    // metres off at which a sonic and its pocket are drawn plainly
const PICK = [0.12, 0.21, 0.1];                     // the box about a pocket that is pointed at
const REACH = new THREE.BoxGeometry(1, 1, 1);
const unseen = basic('#000000');

const count = (object) => {
  let sum = 0;
  object.traverse((child) => { if (child.isMesh && child.geometry !== REACH) sum += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3; });
  return Math.round(sum);
};

// Every sonic in its pocket. `part` names what is pointed at for each. Returns the record the rest of
// the ship reads: `mode` is 'held' while any of them is in the hand.
export function pocketed({ scene, zones, home, parts }) {
  const f = { items: {}, held: null, mode: 'rest', want: 'rest', blend: 0, buzz: 0, zones, home, eye: new THREE.Vector3(0, -100, 0), feet: null, t: 0, since: -10, stride: 0, turn: 0, tried: null, ahead: new THREE.Vector3(), color: new THREE.Color('#62C4FF'), scene, wardrobe: parts?.wardrobe };
  if (parts?.wardrobe) parts.wardrobe.tool = f;          // whoever is in the mirrors holds it too (self.js)
  for (const sonic of SONICS) {
    const pocket = POCKETS.find((entry) => entry.sonic === sonic.id);
    const made = make(sonic);
    const place = new THREE.Group();
    place.name = partOf(sonic);
    const proxy = new THREE.Mesh(REACH, unseen);
    proxy.scale.set(...PICK);
    proxy.visible = false;
    place.add(proxy);
    home.add(place);
    made.group.name = `sonic:${sonic.id}`;
    made.group.matrixAutoUpdate = false;
    home.add(made.group);
    const item = { sonic, pocket, made, place, rest: new THREE.Matrix4(), blend: 0, since: -10, want: false, worked: 0, real: false, count: 0, sewn: null };
    f.items[sonic.id] = item;
    settle(f, item);
    for (const part of made.parts) part.onBeforeRender = (renderer, view, camera) => carry(f, item, part, camera);
    made.light(0.3, 0, 0.8);
  }
  // Fitted again to each garment's modelled cloth once that is read (idle does it sooner).
  if (scene) scene.userData.ready = Promise.resolve(scene.userData.ready).then((got) => { for (const item of Object.values(f.items)) settle(f, item); return got; });
  return f;
}
export const partOf = (sonic) => (sonic.id === 'burnt' ? 'find:tool' : `find:sonic-${sonic.id}`);

// Set a sonic in its pocket and sew the pocket on, on the garment as it now is. Once it is the
// modelled one, that is the last time.
function settle(f, item) {
  if (item.real) return;
  const { frame, meshes, real, host } = wearer(f.home, f.wardrobe, item.pocket);
  if (!real && item.sewn) return;
  // A hand-built stand-in is narrower than the garment it stands for: there the pocket moves in from
  // its edge until there is cloth under all of it.
  let spec = item.pocket;
  let cloth = clothAt(frame, meshes, spec.at);
  for (let k = 0; !real && k < 8; k += 1) {
    const [x, y] = spec.at;
    if ([y, y - 0.09].every((up) => cloth.top(x + Math.sign(x) * PATCH[0] * 0.55, up) > -0.9)) break;
    spec = { ...spec, at: [x - Math.sign(x) * 0.012, y] };
    cloth = clothAt(frame, meshes, spec.at);
  }
  if (!cloth.faces.length) return;
  item.set = lie(cloth, spec, { ...item.made, wide: item.sonic.slide || item.sonic.opens || item.sonic.id === 'eighth' ? 14.8 : 10.4 });
  const spent = f.scene?.userData?.spent;
  if (item.sewn) {
    if (spent?.eggs !== undefined) spent.eggs -= count(item.sewn);
    item.sewn.traverse((mesh) => { if (mesh.isMesh) { mesh.geometry.dispose(); mesh.material.dispose(); } });
    item.sewn.removeFromParent();
  }
  item.sewn = sew(cloth, spec, item.set, spec.thread);
  item.sewn.name = `wardrobe-pocket-${item.sonic.id}`;
  item.sewn.matrixAutoUpdate = false;
  host.updateWorldMatrix(true, false);
  item.sewn.matrix.copy(host.matrixWorld).invert().multiply(frame);
  host.add(item.sewn);
  item.host = host;
  item.frame = item.sewn.matrix.clone();            // the wearer's frame in its host's own
  if (item.sewnBefore && spent?.eggs !== undefined) spent.eggs += count(item.sewn);
  item.sewnBefore = true;
  item.real = real;
  item.worn = null;
  hang(item);
}

const world = new THREE.Matrix4();
const pickAt = new THREE.Matrix4();
const offset = new THREE.Matrix4();
// Where it stands now: its garment may be swinging on the rail.
function hang(item) {
  item.host.updateWorldMatrix(true, false);
  world.multiplyMatrices(item.host.matrixWorld, item.frame);
  item.rest.multiplyMatrices(world, item.set.matrix);
  pickAt.copy(world).multiply(offset.setPosition(item.set.mouth.x, item.set.mouth.y + 0.012, item.set.mouth.z + 0.012));
  pickAt.decompose(item.place.position, item.place.quaternion, item.place.scale);
  item.made.group.matrix.copy(item.rest);
  item.made.group.matrixWorldNeedsUpdate = true;
}

// How it is held, in the eye's own coordinates: pointing ahead and up out of the lower right, its
// controls to the eye; swaying with the owner's step, trailing a little as they turn; and at work,
// straight at what it works on.
const hand = { at: new THREE.Vector3(), along: new THREE.Vector3(), up: new THREE.Vector3(), side: new THREE.Vector3(), matrix: new THREE.Matrix4(), other: new THREE.Vector3() };
const keyTo = new THREE.Vector3();
const inverse = new THREE.Quaternion();
function hold(f, item) {
  const { at, along, up, side, matrix, other } = hand;
  const k = ease(Math.min(1, item.worked));
  const t = f.t;
  const step = f.stride;
  const pace = f.pace ?? 0;
  at.set(...TAIL).lerp(other.set(...WORKING[0]), k);
  at.x += Math.sin(step) * 0.0055 * pace + f.turn * 0.02;
  at.y += Math.abs(Math.cos(step)) * -0.006 * pace + Math.sin(t * 1.1) * 0.0009;
  along.set(...POINT).lerp(other.set(...WORKING[1]), k);
  along.x += Math.sin(step + 0.6) * 0.035 * pace + f.turn * 0.22 + Math.sin(t * 0.7) * 0.006;
  along.y += Math.cos(step * 2) * 0.018 * pace + Math.sin(t * 0.9) * 0.006;
  if (f.buzz > 0) { along.x += Math.sin(t * 71) * 0.006 * f.buzz; along.y += Math.sin(t * 53) * 0.006 * f.buzz; }
  along.normalize();
  up.set(-0.42, 0.42, 0.8);
  up.addScaledVector(along, -up.dot(along)).normalize();
  side.crossVectors(up, along);
  // Turned in the fingers a little with every step.
  const roll = 0.25 * Math.sin(step * 0.5) * pace + 0.05 * Math.sin(t * 0.5) + f.turn * 0.5;
  up.multiplyScalar(Math.cos(roll)).addScaledVector(side, Math.sin(roll));
  side.crossVectors(up, along);
  return matrix.makeBasis(side, up, along).setPosition(at);
}

const eyeAt = new THREE.Vector3();
const pose = new THREE.Matrix4();
const placed = new THREE.Matrix4();
const from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
const to = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
// Drawn from the owner's own eye, it is drawn where the hand holds it. Any other eye is a mirror's,
// which has the owner in it, or the doorway's: there it is in the hand of whoever stands there.
function carry(f, item, mesh, camera) {
  if (item.blend <= 0) return;
  eyeAt.setFromMatrixPosition(camera.matrixWorld);
  const own = eyeAt.distanceTo(f.eye) < 0.6;
  if (own) pose.multiplyMatrices(camera.matrixWorld, f.grip);
  else if (f.feet) {
    pose.makeRotationY(f.feet.yaw).setPosition(f.feet.x, f.feet.y, f.feet.z).multiply(item.hip ??= hipOf());
  } else return;
  item.rest.decompose(from.p, from.q, from.s);
  pose.decompose(to.p, to.q, to.s);
  const k = item.blend;
  from.p.lerp(to.p, k).y += Math.sin(k * Math.PI) * 0.1;
  from.q.slerp(to.q, k);
  placed.compose(from.p, from.q, from.s);
  mesh.matrixWorld.multiplyMatrices(placed, mesh.matrix);
}
// In the figure's right hand, as a mirror shows the owner: at the hip, held upright.
function hipOf() {
  const along = new THREE.Vector3(-0.22, 0.78, -0.58).normalize();
  const up = new THREE.Vector3(0, 0.4, -1).addScaledVector(along, -new THREE.Vector3(0, 0.4, -1).dot(along)).normalize();
  const side = new THREE.Vector3().crossVectors(up, along);
  return new THREE.Matrix4().makeBasis(side, up, along).setPosition(new THREE.Vector3(0.275, 0.86, -0.035).addScaledVector(along, -0.05));
}

// The figure in the wardrobe's mirror, wearing one of the outfits, has its pocket on and, unless it
// has been taken, the sonic in it.
function wornBy(f, item) {
  const fig = f.wardrobe?.figure;
  const id = item.pocket.outfit;
  const fit = id && fig?.fits?.[id];
  if (!fit || !item.real) return;
  if (!item.worn && fit.visible) {
    const hung = item.host.children.find((child) => child.name === `wardrobe-fit-${id}`);
    if (!hung) return;
    hung.updateMatrix();
    fit.updateMatrix();
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.matrix.copy(fit.matrix).multiply(hung.matrix.clone().invert()).multiply(item.frame);
    for (const mesh of item.sewn.children) group.add(new THREE.Mesh(mesh.geometry, mesh.material));
    const own = new THREE.Group();
    own.matrixAutoUpdate = false;
    own.matrix.copy(item.set.matrix);
    for (const mesh of item.made.parts) if (mesh.isMesh) {
      const twin = new THREE.Mesh(mesh.geometry, mesh.material);
      twin.position.copy(mesh.position);
      twin.quaternion.copy(mesh.quaternion);
      own.add(twin);
    }
    group.add(own);
    group.traverse((each) => each.layers.set(SEEN));
    fig.body.add(group);
    item.worn = { group, own };
  }
  if (item.worn) {
    item.worn.group.visible = fit.visible;
    item.worn.own.visible = item.blend < 0.02;
  }
}

///////////////
// Its voice
///////////////

// What a sonic sounds like, made as it is heard and played through the page's own sound, at the
// level the owner has picked there: with sound off, or none in the page, it is silent. Each has its
// own wave, pitch, warble and band (SONICS). `fails`: wood does not give, and its pitch drops away.
export function sing(sonic, seconds, fails = false) {
  const sound = globalThis.window?.herdrWorld?.sound;
  if (!sound || sound.level?.() === 'off') return;
  const tap = sound.tap?.();
  if (!tap || tap.context.state !== 'running') return;
  const { context, master } = tap;
  const v = sonic.voice;
  const now = context.currentTime;
  const end = now + seconds;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(v.loud, now + 0.03);
  gain.gain.setValueAtTime(v.loud, end - 0.14);
  gain.gain.linearRampToValueAtTime(0, end);
  const chatter = context.createGain();
  chatter.gain.value = 1 - v.chatter[1] / 2;
  const band = context.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = v.band[0];
  band.Q.value = v.band[1];
  chatter.connect(band).connect(gain).connect(master);
  const nodes = [];
  const wave = (type, pitch, level, into) => {
    const osc = context.createOscillator();
    const amount = context.createGain();
    osc.type = type;
    osc.frequency.value = pitch;
    amount.gain.value = level;
    osc.connect(amount).connect(into);
    osc.start(now);
    osc.stop(end + 0.02);
    nodes.push(osc);
    return osc;
  };
  const voices = [wave(v.wave, v.from, 0.6, chatter)];
  if (v.twin) voices.push(wave(v.wave, v.from * v.twin, 0.35, chatter));
  voices.forEach((osc, k) => {
    const scale = k ? v.twin : 1;
    osc.frequency.setValueAtTime(v.from * scale, now);
    osc.frequency.linearRampToValueAtTime((fails ? v.from * 0.45 : v.to) * scale, end);
    wave('sine', v.warble[0], v.warble[1] * scale, osc.frequency);
  });
  wave('square', v.chatter[0], v.chatter[1] / 2, chatter.gain);
  if (v.splutter) for (let k = 0; k < 7; k += 1) {
    const at = now + 0.06 + (k / 7) * (seconds - 0.25) + 0.03 * Math.sin(k * 7.3);
    gain.gain.setValueAtTime(v.loud * (k % 3 === 1 ? 0.05 : 0.25), at);
    gain.gain.setValueAtTime(v.loud, at + 0.02 + 0.03 * Math.abs(Math.sin(k * 3.1)));
  }
  nodes[0].onended = () => gain.disconnect();
}

///////////////
// Working them
///////////////

// Pointing at a pocket names what is in it; a click takes it, a click again puts it back, and taking
// another puts the first back in its own pocket. `found` is told the first time.
export const sonicControls = (found) => SONICS.map((sonic) => ({
  id: sonic.id === 'burnt' ? 'find-tool' : `find-sonic-${sonic.id}`,
  part: partOf(sonic),
  kind: 'find',
  label: `${named(sonic)}: take it`,
  seconds: 0.6,
  tip: (parts) => (parts?.finds?.tool?.held?.sonic === sonic ? `${named(sonic)}: put it back` : `${named(sonic)}: take it`),
  move(p, parts, state) {
    const f = parts.finds.tool;
    const item = f.items[sonic.id];
    if (item.count !== state.count) {
      item.count = state.count;
      f.held = f.held === item ? null : item;
      f.want = f.held ? 'held' : 'rest';
      if (f.held) sing(sonic, 0.28);
    }
    if (p >= 1) found(parts);
  },
}));

const look = new THREE.Euler(0, 0, 0, 'YXZ');
const facing = new THREE.Quaternion();
const dead = (t) => Math.max(0, Math.sin(t * 13.7) * Math.sin(t * 5.3 + 1) * 1.8 - 0.1);   // how the burnt one comes and goes
const DOORS_WOOD = ['tardis-door-secondary', 'tardis-door-cloister'];

// Every frame: each on its way to the hand or back to its pocket, lit by how hard it works. Returns
// where its light falls from, a little ahead of its tip.
export function carried(t, f, drive, inner) {
  const gone = Math.min(0.1, Math.max(0, t - f.t));
  f.t = t;
  const feet = drive.feet;
  if (feet) {
    const before = f.feet;
    const walked = before ? Math.hypot(feet.x - before.x, feet.z - before.z) : 0;
    const swung = before ? Math.atan2(Math.sin(feet.yaw - before.yaw), Math.cos(feet.yaw - before.yaw)) : 0;
    if (walked < 1) f.stride += walked * 4.2;       // two steps to a stride of a metre and a half
    const soft = 1 - Math.exp(-gone * 7);
    f.pace = (f.pace ?? 0) + (Math.min(1, gone ? walked / gone / 2.4 : 0) - (f.pace ?? 0)) * soft;
    f.turn += (Math.max(-1, Math.min(1, gone ? swung / gone / 3 : 0)) - f.turn) * soft;
    f.feet = { x: feet.x, y: feet.y, z: feet.z, yaw: feet.yaw ?? 0 };
    f.eye.set(feet.x, feet.y + TALL, feet.z);
    look.set(feet.pitch, feet.yaw, 0);
    facing.setFromEuler(look);
  }
  if (f.want !== f.mode) f.mode = f.want;

  // A corridor's door tried with one in the hand: it works, and sings.
  const doors = inner?.corridors?.rooms;
  if (doors) {
    let tried = 0;
    let last = null;
    for (const [name, holder] of Object.entries(doors)) {
      if (!holder.tried) continue;
      tried += holder.tried;
      if (f.doors?.[name] !== holder.tried) last = [name, holder];
    }
    if (f.tried !== null && tried !== f.tried && last && f.held) {
      f.since = t;
      f.fails = DOORS_WOOD.includes(last[0]);
      sing(f.held.sonic, f.fails ? 0.7 : WORKS, f.fails);
    }
    if (tried !== f.tried) {
      f.tried = tried;
      f.doors = Object.fromEntries(Object.entries(doors).map(([name, holder]) => [name, holder.tried]));
    }
  }
  const at = (t - f.since) / WORKS;
  f.buzz = f.held && at >= 0 && at < 1 ? smooth(0, 0.08, at) * (1 - smooth(0.75, 1, at)) * (f.fails ? 0.45 : 1) : 0;

  f.blend = 0;
  let fitted = false;
  for (const item of Object.values(f.items)) {
    const { made, sonic } = item;
    if (!item.real && !fitted && !(t < (item.next ?? 0))) {
      item.next = t + 0.3;
      settle(f, item);
      fitted = item.real;                           // one to a frame, some 15 ms each
    }
    const want = f.held === item;
    if (want !== item.want) {
      item.want = want;
      item.since = t;
      item.start = item.blend;
    }
    const k = Math.min(1, (t - item.since) / 0.55);
    item.blend = want ? item.start + (1 - item.start) * ease(k) : (item.start ?? 0) * (1 - ease(k));
    if (item.set) hang(item);
    item.worked += ((want ? f.buzz : 0) - item.worked) * (1 - Math.exp(-gone * 14));
    if (item.worked < 0.001) item.worked = 0;
    made.work(ease(Math.min(1, item.worked)));
    const beat = sonic.voice.splutter ? 0.25 + dead(t) : 1;
    const level = (0.34 + 0.05 * Math.sin(t * 1.7 + made.long)) * (sonic.voice.splutter ? 0.5 + 0.5 * beat : 1) + item.blend * 0.3 + item.worked * beat * (0.85 + 0.15 * Math.sin(t * sonic.voice.chatter[0]));
    // In the hand it is drawn where the hand is and not where it stands, so nothing is left out by where
    // it stands; across the room, a pocket and what is fine in a sonic are too small to see.
    const far = item.blend <= 0 && f.eye.distanceTo(item.place.position) > FAR;
    if (item.blend > 0 !== item.near || far !== made.group.userData.far) {
      item.near = item.blend > 0;
      made.group.userData.far = far;
      for (const part of made.parts) part.frustumCulled = !item.near;
      made.halo.visible = !far;
      if (item.sewn) item.sewn.visible = !far;
    }
    const color = made.light(level, item.worked, (1.5 - 0.8 * item.blend) * (sonic.key ?? 1) * (sonic.opens ? 1 + 1.6 * item.worked : 1));   // (copper takes little of a green light: at work, more of the room's)
    made.uniforms.uWarm.value = (sonic.warm ?? 0) * item.blend;
    // Carried out of the wardrobe, it goes with the owner into whatever zone they are in.
    const zone = item.blend > 0 && drive.zone ? f.zones[drive.zone] ?? f.home : f.home;
    if (made.group.parent !== zone) zone.add(made.group);
    keyTo.set(-0.4, 0.75, 0.5);
    if (want) {
      f.grip = hold(f, item);
      f.blend = item.blend;
      f.color.copy(color);
      made.uniforms.uKeyTo.value.copy(keyTo).applyQuaternion(inverse.setFromRotationMatrix(f.grip).invert()).normalize();
    } else if (item.blend <= 0) made.uniforms.uKeyTo.value.copy(keyTo).normalize();
    wornBy(f, item);
  }
  // The rest of the ship asks only how far one is in the hand; one going back still needs its place there.
  f.grip ??= new THREE.Matrix4();
  return f.ahead.set(0.05, -0.05, -0.75).applyQuaternion(facing).add(f.eye);
}
