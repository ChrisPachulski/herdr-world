// The Lancer's bays: the places a walker looks into on a real interceptor, built on the hull. The
// twin-wheeled nose leg with its oleo, torque link and taxi lamp, and the two main legs, each with a
// single wheel on a stub axle, an oleo and a drag brace raking up into its well; the wells, dark
// recesses with their plumbing under the roof; the long gear doors hanging open, the nose leg's
// pair and one for each main leg, that close as the gear comes up. The intake ducts, big enough to
// lean into, curving inward and up from the D-shaped mouths to merge in front of the bladed
// compressor face, with the splitter's bleed slots just inside each mouth; the nozzle's inside, its
// ribbed liner, the flame holder rings and the turbine face; the spine's access panels, one of them
// hinged up on the berth, and the shut airbrake behind the canopy; the belly's door outlines, the
// stores pylons, the arrestor hook and the drain masts.
//
// Frames 05, 11, 13, 14, 17, 37 and 38 of the reference board show these on real craft of the
// Lancer's kind. They make it believable; none is copied.
//
// What this file gives:
//   outside(g, m)                   builds into the hull and returns what idle moves
//   idle(t, own, drive)             every frame aboard: the gear doors and the open spine panel
import { THREE, std, canvasTex } from '../../../storyboard/rig.js';
import { leg, hinge } from '../stock.js';
import { GEAR, INTAKE, NOZZLE, SPINE, WING, LAMPS, SILL, BUBBLE, section, bellyAt, topAt, wingY } from './plan.js';
import { PAL, mats, lit, batch, smooth } from './kit.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

///////////////
// Measures
///////////////

// The wing's underside at x out along the span: the chord plane less half the aerofoil there.
const wingLow = (x) => wingY(x) - lerp(WING.thick[0], WING.thick[1], clamp((Math.abs(x) - WING.root) / (WING.tip - WING.root))) / 2;
// What is overhead at x, z under the body or the wing root: the belly, or the wing's underside
// where the body has curved away above it.
const under = (x, z) => (Math.abs(x) < section(z).a - 0.02 ? Math.min(bellyAt(z, x), wingLow(x)) : wingLow(x));
// The spine's top and half-width at z, straight between plan.js's rows, and its height at x across
// it: the crown hull.js lofts, a superellipse of the canopy's exponent standing on the body's top.
function spineTop(z) {
  let i = 0;
  while (i < SPINE.length - 2 && z < SPINE[i + 1][0]) i += 1;
  const [a, b] = [SPINE[i], SPINE[i + 1]];
  const k = clamp((z - a[0]) / (b[0] - a[0]));
  return { top: lerp(a[1], b[1], k), half: lerp(a[2], b[2], k) };
}
function spineY(z, x) {
  const { top, half } = spineTop(z);
  const foot = z >= SPINE[0][0] - 1e-6 ? SILL : (topAt(z, half) ?? SILL) - 0.03;
  return foot + (top - foot) * (1 - Math.min(1, Math.abs(x) / half) ** BUBBLE) ** (1 / BUBBLE);
}
// A sheet from z0 to z1 and x0 to x1 whose height at z and x is `on(z, x)`, `cols` across and
// `rows` along, facing up (way 1) or down (way -1), less `at` (a hinge's place) from every point.
function sheet(z0, z1, x0, x1, on, cols, rows, way, at = [0, 0, 0]) {
  const g = new THREE.PlaneGeometry(1, 1, cols, rows);
  g.rotateX(way > 0 ? -Math.PI / 2 : Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = lerp(x0, x1, p.getX(i) + 0.5);
    const z = lerp(z0, z1, 0.5 - p.getZ(i) * way);
    p.setXYZ(i, x - at[0], on(z, x) - at[1], z - at[2]);
  }
  g.computeVertexNormals();
  return g;
}
// The same lying on the spine's crown, `lift` over it.
const crown = (z0, z1, x0, x1, lift, cols, way, at) => sheet(z0, z1, x0, x1, (z, x) => spineY(z, x) + lift, cols, 1, way, at);

// The nose well and its doors: the doors hinge on the well's edges at x ±wide and hang `open`
// radians from shut. The main wells: from the inboard edge, where
// each main door hinges, out under the wing root, aft to fore; the strut stands at x `strut`,
// inboard of its wheel; the main door hangs `open` radians from level.
const NOSE = { wide: 0.28, open: 1.72, z0: GEAR.nose.doors[0], z1: GEAR.nose.doors[1] };
const MAIN = { in: GEAR.main.well[0], out: GEAR.main.well[1], aft: GEAR.main.well[2], fore: GEAR.main.well[3], strut: 1.36, open: -1.52 };
// The open spine panel: its run in z, its half-width, and how far up it stands on the berth on
// its hinge along the port edge.
const HATCH = { z0: -2.95, z1: -2.05, half: 0.17, open: -1.25 };
const AWAY = ['lift', 'jump', 'vortex', 'drop', 'orbit'];
const FOLD = 3.2;                                  // seconds into the lift by which the sortie has folded the legs (wind 1.5 + lift 1.4)
const SWING = 1.6;                                 // seconds the doors take by the phase, when nothing folds the legs

///////////////
// Faces drawn on a canvas and lit as the hull is
///////////////

let faces = null;
function faceMats() {
  if (faces) return faces;
  const drawn = (w, h, draw, o = {}) => {
    const material = std('#FFFFFF', { rough: 0.55, metal: 0.35, flat: false, ...o });
    material.map = canvasTex(w, h, draw);
    return material;
  };
  faces = {
    compressor: drawn(256, 256, (pen, w, h) => blades(pen, w, h, { count: 23, back: '#15181B', blade: '#9AA1A8', edge: '#D8DDE1', hub: 0.30, twist: 0.42 })),
    turbine: drawn(256, 256, (pen, w, h) => blades(pen, w, h, { count: 31, back: '#0E0C0B', blade: '#9A9088', edge: '#D2C8BE', hub: 0.36, twist: -0.30 })),
    bay: drawn(96, 320, avionics, { metal: 0.2 }),
    liner: drawn(512, 128, liner, { rough: 0.6, metal: 0.3, side: THREE.DoubleSide }),
    // The wells' inside: kit.js's well, with a little light of its own, since the hull shades
    // the recesses from every lamp in the hangar and the plumbing would be lost in plain black.
    well: std(PAL.well, { rough: 0.85, side: THREE.BackSide, emissive: '#4A5056', ei: 1 }),
  };
  return faces;
}

// The nozzle's liner unrolled: round the nozzle along u, from the turbine (v 0) out to the shroud's
// lip (v 1). Sooted panels, lighter deep in toward the turbine where the hangar's light hardly
// reaches, each with a lit seam and a row of rivets down it, and the cooling rings across them.
function liner(pen, w, h) {
  const fade = pen.createLinearGradient(0, h, 0, 0);
  fade.addColorStop(0, '#4E4945');
  fade.addColorStop(1, '#221F1E');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
  const panels = 16;
  for (let k = 0; k < panels; k += 1) {
    const x = (k / panels) * w;
    pen.fillStyle = 'rgba(0, 0, 0, 0.28)';
    pen.fillRect(x + w / panels / 2, 0, w / panels / 2, h);
    pen.fillStyle = '#8C847C';
    pen.fillRect(x, 0, 2, h);
    pen.fillStyle = '#A39A90';
    for (let y = 6; y < h; y += 12) pen.fillRect(x + 5, y, 2, 2);
  }
  pen.fillStyle = '#6E6760';
  for (const y of [0.30, 0.62]) pen.fillRect(0, y * h, w, 3);
}

// A ring of blades on a dark disc seen face on: each blade a twisted quad with its leading edge
// lit, a shroud ring round them and a hub in the middle.
function blades(pen, w, h, o) {
  const [cx, cy, r] = [w / 2, h / 2, Math.min(w, h) / 2];
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = o.back;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  const at = (a, k) => [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  const span = (TAU / o.count) * 0.62;
  for (let i = 0; i < o.count; i += 1) {
    const a = (i / o.count) * TAU;
    const quad = [at(a, o.hub), at(a + span * 0.55, o.hub), at(a + span + o.twist * 0.4, 0.95), at(a + o.twist * 0.4, 0.95)];
    pen.fillStyle = o.blade;
    pen.beginPath();
    pen.moveTo(...quad[0]);
    for (const p of quad.slice(1)) pen.lineTo(...p);
    pen.closePath();
    pen.fill();
    pen.strokeStyle = o.edge;
    pen.lineWidth = Math.max(1, r * 0.012);
    pen.beginPath();
    pen.moveTo(...quad[0]);
    pen.lineTo(...quad[3]);
    pen.stroke();
  }
  pen.lineWidth = r * 0.05;
  pen.strokeStyle = o.edge;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.97, 0, TAU);
  pen.stroke();
  pen.fillStyle = o.back;
  pen.beginPath();
  pen.arc(cx, cy, r * o.hub, 0, TAU);
  pen.fill();
}

// The bay under the open spine panel: dark structure, three boxes of equipment on their trays
// with handles and round connectors, a loom of cables along one side.
function avionics(pen, w, h) {
  pen.fillStyle = '#1E2226';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#30363C';
  pen.lineWidth = 3;
  for (let k = 1; k < 4; k += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * k) / 4);
    pen.lineTo(w, (h * k) / 4);
    pen.stroke();
  }
  for (const [x, y, bw, bh] of [[0.08, 0.04, 0.70, 0.27], [0.08, 0.36, 0.70, 0.25], [0.08, 0.68, 0.70, 0.27]]) {
    pen.fillStyle = '#5E666E';
    pen.fillRect(x * w, y * h, bw * w, bh * h);
    pen.strokeStyle = '#2A2F34';
    pen.lineWidth = 2;
    pen.strokeRect(x * w, y * h, bw * w, bh * h);
    pen.fillStyle = '#8A9299';
    pen.fillRect(x * w + 4, y * h + 4, bw * w - 8, 5);
    pen.fillStyle = '#C9A23A';
    for (let k = 0; k < 3; k += 1) {
      pen.beginPath();
      pen.arc((x + bw / 2) * w + (k - 1) * 16, (y + bh * 0.62) * h, 4, 0, TAU);
      pen.fill();
    }
  }
  pen.strokeStyle = '#7A5A3A';
  pen.lineWidth = 6;
  pen.beginPath();
  pen.moveTo(w * 0.88, 0);
  pen.bezierCurveTo(w * 0.96, h * 0.4, w * 0.82, h * 0.6, w * 0.9, h);
  pen.stroke();
}

///////////////
// Fittings
///////////////

// A wheel on an axle along x: a tyre with rounded shoulders, the hub's two faces set in it and a
// boss through it. `segs` round.
function wheel(b, M, r, w, x, y, z, segs) {
  const [rim, half] = [r * 0.64, w / 2];
  const profile = [[rim, -half * 0.86], [r * 0.86, -half], [r * 0.97, -half * 0.7], [r, 0], [r * 0.97, half * 0.7], [r * 0.86, half], [rim, half * 0.86]];
  b.add(new THREE.LatheGeometry(profile.map(([a, h]) => new THREE.Vector2(a, h)), segs), M.tyre, x, y, z, 0, 0, Math.PI / 2);
  for (const way of [-1, 1]) b.add(new THREE.CircleGeometry(rim, segs), M.gear, x + way * half * 0.8, y, z, (way * Math.PI) / 2);  // the rims' faces
  b.add(new THREE.CylinderGeometry(rim * 0.36, rim * 0.36, w * 1.04, 12, 1, false), M.metal, x, y, z, 0, 0, Math.PI / 2);      // the hub
}

// A round strut standing from y0 up to y1 at x, z: an oleo, a piston, a collar.
function strut(b, material, r, x, y0, y1, z, sides = 8) {
  b.add(new THREE.CylinderGeometry(r, r, y1 - y0, sides, 1, false), material, x, (y0 + y1) / 2, z);
}

// A swept blade under the belly, its root at x, z: a drain mast.
function mast(b, material, x, z, tall) {
  const shape = new THREE.Shape([[0.09, 0], [-0.07, 0], [-0.16, -tall], [-0.10, -tall]].map(([u, v]) => new THREE.Vector2(u, v)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false });
  g.translate(0, 0, -0.007);
  b.add(g, material, x, bellyAt(z, x) + 0.02, z, -Math.PI / 2);
}

// A well's walls and roof, as a tub open at the bottom: the walls stand on the opening's edge,
// where its height at z and x is `w.on`, the same `w.cols` by `w.rows` steps round it as the
// sheet that covers it, up to a flat roof at `w.ceil`. Every face looks outward, so the well's
// BackSide material shows only its inside.
function recess(w) {
  const { z0, z1, x0, x1, on, cols, rows, ceil } = w;
  const edge = [];
  for (let k = 0; k < cols; k += 1) edge.push([lerp(x0, x1, k / cols), z0]);
  for (let k = 0; k < rows; k += 1) edge.push([x1, lerp(z0, z1, k / rows)]);
  for (let k = 0; k < cols; k += 1) edge.push([lerp(x1, x0, k / cols), z1]);
  for (let k = 0; k < rows; k += 1) edge.push([x0, lerp(z1, z0, k / rows)]);
  const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
  const out = [];
  const face = (a, c, d, roof) => {
    const n = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a));
    const mid = new THREE.Vector3().add(a).add(c).add(d).divideScalar(3);
    const away = roof ? n.y : n.x * (mid.x - cx) + n.z * (mid.z - cz);
    for (const v of away > 0 ? [a, c, d] : [a, d, c]) out.push(v.x, v.y, v.z);
  };
  for (let k = 0; k < edge.length; k += 1) {
    const [[xa, za], [xb, zb]] = [edge[k], edge[(k + 1) % edge.length]];
    const [a, c] = [new THREE.Vector3(xa, on(za, xa), za), new THREE.Vector3(xb, on(zb, xb), zb)];
    const [d, e] = [new THREE.Vector3(xa, ceil, za), new THREE.Vector3(xb, ceil, zb)];
    face(a, c, d, false);
    face(c, e, d, false);
  }
  const roof = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector3(x, ceil, z));
  face(roof[0], roof[1], roof[2], true);
  face(roof[0], roof[2], roof[3], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  return g;
}

// A flat strip `w` wide through points, facing up (way 1) or down (way -1): a panel line.
function ribbon(b, material, pts, w, way) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const [p, q] = [new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1])];
    const across = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3(0, 1, 0)).normalize().multiplyScalar(w / 2);
    const [a, c] = [p.clone().add(across), p.clone().sub(across)];
    const [d, e] = [q.clone().add(across), q.clone().sub(across)];
    const up = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, a)).y * way > 0;
    for (const v of up ? [a, c, d, d, c, e] : [a, d, c, d, e, c]) out.push(v.x, v.y, v.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.computeVertexNormals();
  b.add(g, material);
}

// A panel's outline as a ring of strips from z0 to z1 and ±half across, laid on a surface whose
// height at z and x is `on`, facing `way`.
function outline(b, material, on, z0, z1, half, way) {
  const at = (x, z) => [x, on(z, x), z];
  ribbon(b, material, [at(-half, z0), at(0, z0), at(half, z0), at(half, z1), at(0, z1), at(-half, z1), at(-half, z0)], 0.018, way);
}

///////////////
// The parts
///////////////

// The nose leg: oleo, chrome piston, steering collar, the torque link's two arms in front, the
// fork and the axle under the twin wheels, the drag brace and the retraction jack raking up and
// aft into the well, a brake line, and the taxi lamp on its bracket facing ahead.
function noseLeg(M) {
  const b = batch();
  const [z, top, r] = [GEAR.nose.at[1], GEAR.nose.top, GEAR.nose.r];
  strut(b, M.gear, 0.075, 0, 0.80, top + 0.12, z);
  strut(b, M.metal, 0.052, 0, r + 0.02, 0.82, z);
  strut(b, M.metal, 0.098, 0, 1.12, 1.21, z);
  b.add(new THREE.BoxGeometry(0.15, 0.10, 0.16), M.gear, 0, r + 0.02, z);
  b.add(new THREE.CylinderGeometry(0.032, 0.032, 0.58, 6), M.metal, 0, r, z, 0, 0, Math.PI / 2);
  b.bar([0, 0.80, z + 0.07], [0, 0.62, z + 0.19], 0.035, 0.045, M.metal, 0.03);
  b.bar([0, 0.62, z + 0.19], [0, 0.38, z + 0.08], 0.035, 0.045, M.metal, 0.03);
  for (const x of [-0.05, 0.05]) b.bar([x, 1.00, z - 0.05], [x, top + 0.10, NOSE.z0 + 0.14], 0.04, 0.05, M.gear, 0.04);
  b.tube([0, 1.24, z - 0.07], [0, top + 0.20, NOSE.z0 + 0.35], 0.028, M.metal, 6);
  b.tube([0.08, top, z - 0.02], [0.08, r + 0.10, z - 0.02], 0.009, M.metal, 4);
  // The taxi lamp: its housing on a bracket off the oleo, the lens facing ahead.
  const [lx, ly, lz] = LAMPS.taxi;
  b.bar([lx, ly + 0.05, lz - 0.03], [lx, 1.10, z + 0.04], 0.04, 0.03, M.gear);
  b.add(new THREE.CylinderGeometry(0.058, 0.064, 0.09, 10, 1, true), M.gear, lx, ly, lz, 0, Math.PI / 2);
  b.add(new THREE.CircleGeometry(0.058, 10), lit(PAL.core), lx, ly, lz + 0.04);
  for (const x of GEAR.nose.wheels) wheel(b, M, r, GEAR.nose.w, x, r, z, 20);
  return b;
}

// A main leg (side 1 port, -1 starboard): the oleo inboard of its single wheel, the chrome piston,
// the stub axle and the brake pack, the torque link, the drag brace raking up and forward into the
// well and the side stay to the point the leg folds into, the retraction jack and a brake line.
function mainLeg(M, side) {
  const b = batch();
  const [z, top, r] = [GEAR.main.at[1], GEAR.main.top, GEAR.main.r];
  const [x, sx] = [side * MAIN.strut, side * GEAR.main.at[0]];
  strut(b, M.gear, 0.088, x, 0.86, top + 0.14, z, 10);
  strut(b, M.metal, 0.062, x, r - 0.06, 0.88, z);
  strut(b, M.metal, 0.1, x, 0.82, 0.90, z);
  b.add(new THREE.BoxGeometry(0.16, 0.14, 0.18), M.gear, x, r, z);
  b.add(new THREE.CylinderGeometry(0.045, 0.045, Math.abs(sx - x), 6), M.metal, (x + sx) / 2, r, z, 0, 0, Math.PI / 2);
  b.bar([x, 0.84, z + 0.08], [x, 0.66, z + 0.22], 0.04, 0.05, M.metal, 0.03);
  b.bar([x, 0.66, z + 0.22], [x, r + 0.05, z + 0.09], 0.04, 0.05, M.metal, 0.03);
  b.bar([x, 1.04, z + 0.04], [side * (MAIN.in + 0.42), top + 0.02, MAIN.fore - 0.12], 0.06, 0.07, M.gear, 0.05);
  b.bar([x - side * 0.04, 1.12, z], [side * GEAR.main.into[0], GEAR.main.into[1], GEAR.main.into[2]], 0.05, 0.06, M.gear, 0.05);
  b.tube([x, 1.30, z - 0.06], [side * (MAIN.in + 0.25), top + 0.18, MAIN.aft + 0.25], 0.032, M.metal, 6);
  b.tube([x + side * 0.09, top, z - 0.03], [x + side * 0.09, r + 0.06, z - 0.03], 0.01, M.metal, 4);
  wheel(b, M, r, GEAR.main.w, sx, r, z, 24);
  return b;
}

// A gear door in a swing group of its own, which idle turns: a skin panel `long` along z and
// `wide` across from its hinge toward `way` (1 to +x, -1 to -x, in the swing's own frame), its
// inner face stiffened by ribs and an edge member.
function door(pivot, M, long, wide, way, ribs = [0.3, 0.7]) {
  const swing = new THREE.Group();
  pivot.add(swing);
  const b = batch();
  const mid = (way * wide) / 2;
  b.add(new THREE.BoxGeometry(wide, 0.016, long), M.skin, mid, -0.008, 0);
  b.add(new THREE.BoxGeometry(wide - 0.02, 0.004, long - 0.02), M.gear, mid, 0.002, 0);                   // the inner face, in the wells' paint
  for (const k of ribs) b.add(new THREE.BoxGeometry(0.03, 0.03, long - 0.10), M.gear, way * wide * k, 0.02, 0);
  b.add(new THREE.BoxGeometry(0.04, 0.035, long - 0.02), M.gear, way * (wide - 0.03), 0.02, 0);
  b.done(swing);
  return swing;
}

// The intake duct on one side, as rings from just inside the mouth back to where the two merge:
// a D whose flat side is the splitter, inboard, turning inward and up into the half of the
// compressor face on its side. A ring at `s` (0 the mouth, 1 the merge), shrunk by `less`; the
// duct's run of rings, one of them at the mask's station so that the mask fills it exactly.
const DUCT0 = INTAKE.lip - 0.02;
const MASK = INTAKE.lip - 0.17;                    // the mask's station: behind the hull's hand-width of duct, ahead of the body
const along = (z) => (DUCT0 - z) / (DUCT0 - INTAKE.merge);
const flatAt = (s) => lerp(INTAKE.x0 + 0.015, 0.004, smooth(s));
function ring(side, s, less = 0) {
  const e = smooth(s);
  const flat = flatAt(s) + less;
  const w = lerp(INTAKE.x1 - INTAKE.x0 - 0.03, INTAKE.face.r, e) - 2 * less;
  const yc = lerp((INTAKE.y0 + INTAKE.y1) / 2, INTAKE.face.y, e);
  const h = lerp((INTAKE.y1 - INTAKE.y0) / 2 - 0.015, INTAKE.face.r, e) - less;
  const n = lerp(3.2, 2, e);
  const pts = [];
  for (let k = 0; k <= 10; k += 1) {
    const t = -Math.PI / 2 + (k * Math.PI) / 10;
    const [sin, cos] = [Math.sin(t), Math.cos(t)];
    pts.push([side * (flat + w * Math.abs(cos) ** (2 / n)), yc + h * Math.sign(sin) * Math.abs(sin) ** (2 / n)]);
  }
  pts.push([side * flat, yc]);
  return { z: lerp(DUCT0, INTAKE.merge, s), pts };
}
const duct = (side) => [0, along(MASK), 1 / 8, 2 / 8, 3 / 8, 4 / 8, 5 / 8, 6 / 8, 7 / 8, 1].map((s) => ring(side, s));

// The mask across one duct at its station: a fan over the ring, a hair inside it, that writes
// depth and no colour. It is drawn after the ducts and the face and before the hull, so the
// body's skin, which the ducts run through on their way to the face, is not drawn across the
// view down them; everything nearer than the station is drawn as ever.
function mask(side) {
  const { z, pts } = ring(side, along(MASK), 0.006);
  const points = [];
  const mid = [side * (flatAt(along(MASK)) + 0.3), pts[pts.length - 1][1]];
  for (let k = 0; k < pts.length; k += 1) {
    const [a, c] = [pts[k], pts[(k + 1) % pts.length]];
    points.push(mid[0], mid[1], z, a[0], a[1], z, c[0], c[1], z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
  mesh.renderOrder = -1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

// Faces between rings of the same count, wrapping round; no caps.
function tunnel(rings) {
  const points = [];
  const n = rings[0].pts.length;
  const at = (r, k) => [r.pts[k % n][0], r.pts[k % n][1], r.z];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const [a, b, c, d] = [at(rings[i], j), at(rings[i], j + 1), at(rings[i + 1], j), at(rings[i + 1], j + 1)];
      points.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

///////////////
// The hull's share
///////////////

export function outside(g) {
  const M = mats();
  const F = faceMats();
  const b = batch();

  // The legs, each folding into its well. They are drawn before the wells' covers (below), so
  // the parts of them up inside a well still show through its opening.
  const early = (meshes) => meshes.forEach((mesh) => { mesh.renderOrder = -2; });
  const legs = [leg(g, GEAR.nose.into)];
  early(noseLeg(M).done(legs[0]));
  for (const side of [-1, 1]) {
    legs.push(leg(g, [side * GEAR.main.into[0], GEAR.main.into[1], GEAR.main.into[2]]));
    early(mainLeg(M, side).done(legs[legs.length - 1]));
  }

  // The wells, open while the doors hang: dark BackSide recesses up into the body and the wing
  // root, with the plumbing and the jack housings under their roofs. The hull's belly is whole,
  // so each opening is covered by a sheet that writes depth and no colour, drawn after the wells
  // and the legs and before the hull, as the intakes' masks are: the skin is not drawn across
  // the opening and the well behind it shows. Idle hides it all once the doors have shut.
  const bays = new THREE.Group();
  g.add(bays);
  const wells = [{ z0: NOSE.z0 + 0.02, z1: NOSE.z1 - 0.02, x0: -NOSE.wide + 0.01, x1: NOSE.wide - 0.01, on: (z, x) => bellyAt(z, x) - 0.006, cols: 1, rows: 3, ceil: 1.70 }];
  for (const side of [-1, 1]) {
    const [x0, x1] = side > 0 ? [MAIN.in, MAIN.out] : [-MAIN.out, -MAIN.in];
    wells.push({ z0: MAIN.aft + 0.02, z1: MAIN.fore - 0.02, x0: x0 + 0.01, x1: x1 - 0.01, on: (z, x) => under(x, z) - 0.008, cols: 3, rows: 2, ceil: 1.84 });
  }
  const wb = batch();
  const cb = batch();
  const cover = new THREE.MeshBasicMaterial({ colorWrite: false });
  for (const w of wells) {
    wb.add(recess(w), F.well);
    cb.add(sheet(w.z0, w.z1, w.x0, w.x1, w.on, w.cols, w.rows, -1), cover);
  }
  for (const [x, r, dy] of [[0.13, 0.018, 0.04], [-0.14, 0.014, 0.07]]) {
    wb.tube([x, wells[0].ceil - dy, NOSE.z0 + 0.06], [x, wells[0].ceil - dy, NOSE.z1 - 0.06], r, M.metal, 6);
  }
  wb.add(new THREE.BoxGeometry(0.15, 0.07, 0.30), M.plate, -0.02, wells[0].ceil - 0.04, NOSE.z1 - 0.32);
  for (const side of [-1, 1]) {
    const ceil = wells[side > 0 ? 2 : 1].ceil;
    for (const [k, r, dy] of [[0.3, 0.02, 0.035], [0.5, 0.016, 0.06], [0.75, 0.022, 0.035]]) {
      const x = side * lerp(MAIN.in, MAIN.out, k);
      wb.tube([x, ceil - dy, MAIN.aft + 0.06], [x, ceil - dy, MAIN.fore - 0.06], r, M.metal, 6);
    }
    const [xa, xb] = [side * lerp(MAIN.in, MAIN.out, 0.4), side * lerp(MAIN.in, MAIN.out, 0.65)];
    wb.add(new THREE.BoxGeometry(0.20, 0.08, 0.34), M.plate, xa, ceil - 0.05, MAIN.aft + 0.36);
    wb.add(new THREE.BoxGeometry(0.14, 0.07, 0.22), M.plate, xb, ceil - 0.05, MAIN.fore - 0.30);
  }
  early(wb.done(bays, false));
  for (const mesh of cb.done(bays, false)) mesh.renderOrder = -1;     // after the wells and the legs, before the hull

  // The gear doors, hung open; idle swings them shut. The nose pair hinge on the well's edges
  // along the belly, which rises toward the nose; each main door on its well's inboard edge.
  const doors = [];
  const rise = Math.atan2(bellyAt(NOSE.z1, NOSE.wide) - bellyAt(NOSE.z0, NOSE.wide), NOSE.z1 - NOSE.z0);
  for (const side of [-1, 1]) {
    const zm = (NOSE.z0 + NOSE.z1) / 2;
    const pivot = hinge(g, side * NOSE.wide, bellyAt(zm, NOSE.wide) - 0.012, zm);
    pivot.rotation.x = -rise;
    doors.push({ swing: door(pivot, M, NOSE.z1 - NOSE.z0 - 0.04, NOSE.wide - 0.01, -side, [0.45]), shut: side * 0.07, open: side * NOSE.open });
  }
  for (const side of [-1, 1]) {
    const zm = (MAIN.aft + MAIN.fore) / 2;
    const y0 = bellyAt(zm, MAIN.in) - 0.012;
    const [dx, dy] = [MAIN.out - MAIN.in, under(MAIN.out, zm) - 0.012 - y0];
    const pivot = hinge(g, side * MAIN.in, y0, zm);
    doors.push({ swing: door(pivot, M, MAIN.fore - MAIN.aft - 0.04, Math.hypot(dx, dy), side), shut: side * Math.atan2(dy, dx), open: side * MAIN.open });
  }

  // The intake ducts, the bleed slots on each splitter's inner face, and the round throat where
  // they have merged, back to the compressor face: the blades, the spinner and the inlet guide
  // vanes in front of them. They run through the hull's body, so they are drawn first and a
  // mask at each mouth keeps the body's skin out of the view down them (mask()).
  const face = INTAKE.face;
  const db = batch();
  for (const side of [-1, 1]) {
    db.add(tunnel(duct(side)), M.duct);
    for (let k = 0; k < 4; k += 1) {
      const z = INTAKE.lip - 0.30 - k * 0.11;
      db.add(new THREE.PlaneGeometry(0.05, 0.36), M.dark, side * (flatAt(along(z)) + 0.004), (INTAKE.y0 + INTAKE.y1) / 2 + 0.06, z, (side * Math.PI) / 2);
    }
  }
  db.add(new THREE.CylinderGeometry(face.r, face.r, INTAKE.merge - face.z + 0.02, 16, 1, true), M.duct, 0, face.y, (INTAKE.merge + face.z) / 2, 0, Math.PI / 2);
  db.add(new THREE.CircleGeometry(face.r, 24), F.compressor, 0, face.y, face.z);
  const spinner = [[0.15, 0], [0.13, 0.08], [0.07, 0.17], [0.0, 0.22]];
  db.add(new THREE.LatheGeometry(spinner.map(([r, h]) => new THREE.Vector2(r, h)), 10), M.metal, 0, face.y, face.z + 0.01, 0, Math.PI / 2);
  for (let k = 0; k < 7; k += 1) {
    const a = (k / 7) * TAU + 0.2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    db.bar([c * 0.15, face.y + s * 0.15, face.z + 0.07], [c * (face.r - 0.01), face.y + s * (face.r - 0.01), face.z + 0.07], 0.016, 0.07, M.plate);
  }
  for (const mesh of db.done(g)) mesh.renderOrder = -2;                 // before the masks, and the masks before the hull
  for (const side of [-1, 1]) g.add(mask(side));

  // The nozzle's inside: the liner, ribbed, from the shroud's lip in to the turbine (its faces
  // turned inward); the flame holder's two rings and the spray bars across them; the turbine
  // face, its tail cone and the struts of its rear frame.
  const liner = [];
  for (let k = 0; k <= 2; k += 1) liner.push([lerp(NOZZLE.r0 - 0.01, NOZZLE.r0 - 0.10, k / 2), lerp(NOZZLE.z0 - 0.02, NOZZLE.turbine, k / 2)]);
  liner.reverse();
  b.add(new THREE.LatheGeometry(liner.map(([r, z]) => new THREE.Vector2(r, z)), 16), F.liner, 0, NOZZLE.y, 0, 0, Math.PI / 2);
  for (const [r, round] of [[0.44, 14], [0.24, 10]]) b.add(new THREE.TorusGeometry(r, 0.024, 3, round), M.burnt, 0, NOZZLE.y, NOZZLE.holder);
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU + Math.PI / 6;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    b.bar([c * 0.1, NOZZLE.y + s * 0.1, NOZZLE.holder], [c * 0.6, NOZZLE.y + s * 0.6, NOZZLE.holder], 0.022, 0.03, M.burnt);
  }
  b.add(new THREE.CircleGeometry(NOZZLE.r0 - 0.08, 24), F.turbine, 0, NOZZLE.y, NOZZLE.turbine, Math.PI);
  const cone = [[0.18, 0], [0.15, 0.12], [0.08, 0.24], [0.0, 0.3]];
  b.add(new THREE.LatheGeometry(cone.map(([r, h]) => new THREE.Vector2(r, h)), 10), M.burnt, 0, NOZZLE.y, NOZZLE.turbine - 0.01, 0, -Math.PI / 2);
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    b.bar([c * 0.17, NOZZLE.y + s * 0.17, NOZZLE.turbine - 0.06], [c * 0.6, NOZZLE.y + s * 0.6, NOZZLE.turbine - 0.06], 0.026, 0.05, M.burnt);
  }

  // The spine: the shut airbrake behind the canopy with its hinge fairing and jack housing; two
  // access panels outlined; the open panel's bay (the panel itself swings in its own group).
  const strip = (z0, z1, half) => outline(b, M.dark, (z, x) => spineY(z, x) + 0.007, z0, z1, half, 1);
  strip(0.20, 0.92, 0.24);
  b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.30, 6), M.plate, 0, spineY(0.92, 0) + 0.02, 0.92, 0, 0, Math.PI / 2);
  b.bar([0, spineY(0.80, 0) + 0.01, 0.80], [0, spineY(0.40, 0) + 0.008, 0.40], 0.07, 0.025, M.plate);
  strip(-1.80, -1.05, 0.20);
  strip(-4.05, -3.30, 0.17);
  const [h0, h1, hw] = [HATCH.z0 + 0.01, HATCH.z1 - 0.01, HATCH.half - 0.01];
  b.add(crown(h0, h1, -hw, hw, 0.009, 4, 1), F.bay);
  strip(HATCH.z0, HATCH.z1, HATCH.half);
  const zh = (HATCH.z0 + HATCH.z1) / 2;
  const at = [HATCH.half, spineY(zh, HATCH.half) + 0.012, zh];
  const flap = new THREE.Group();
  hinge(g, ...at).add(flap);
  const fb = batch();
  fb.add(crown(h0, h1, -hw, hw, 0.016, 4, 1, at), M.skin);
  fb.add(crown(h0, h1, -hw, hw, 0.010, 4, -1, at), M.skin);
  for (const dz of [-0.22, 0.22]) {
    const y = spineY(zh + dz, hw) - at[1];
    fb.bar([-hw + 0.03 - at[0], y, dz], [hw - 0.03 - at[0], y, dz], 0.025, 0.018, M.skin);
  }
  fb.done(flap);
  doors.push({ swing: flap, shut: 0, open: HATCH.open });
  for (const d of doors) d.swing.rotation.z = d.open;                  // as they stand on the berth, before idle first runs

  // The belly: door outlines; the arrestor hook stowed under the tail in yellow and black, its
  // pivot and its damper; the two drain masts. The stores' pylons and rails are hull.js's.
  const belly = (z, x) => bellyAt(z, x) - 0.006;
  outline(b, M.dark, belly, 3.00, 3.90, 0.22, -1);
  outline(b, M.dark, belly, -1.25, -0.20, 0.24, -1);
  outline(b, M.dark, belly, -5.70, -4.65, 0.26, -1);
  const hook = [-5.95, -6.40, -6.85, -7.30, -7.75];
  for (let k = 0; k + 1 < hook.length; k += 1) {
    const [za, zb] = [hook[k], hook[k + 1]];
    b.bar([0, bellyAt(za, 0) - 0.045, za], [0, bellyAt(zb, 0) - 0.045, zb], 0.07, 0.06, k % 2 ? M.dark : M.ladder, 0.01);
  }
  b.add(new THREE.BoxGeometry(0.11, 0.08, 0.16), M.metal, 0, bellyAt(-7.80, 0) - 0.06, -7.84);
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.16, 6), M.dark, 0, bellyAt(-5.95, 0) - 0.03, -5.95, 0, 0, Math.PI / 2);
  b.bar([0, bellyAt(-5.6, 0) - 0.01, -5.6], [0, bellyAt(-6.3, 0) - 0.035, -6.3], 0.10, 0.03, M.plate);
  mast(b, M.plate, 0, 0.10, 0.16);
  mast(b, M.plate, 0, -4.40, 0.14);

  b.done(g);
  return { doors, legs, bays };
}

// Every frame aboard: the gear doors and the open spine panel swing shut as the gear comes up and
// open as it comes down. While the sortie folds the legs (setGear scales them) the doors follow
// the nose leg; when nothing folds them in view, they follow the phase: shut once the lift has
// had time to fold the gear, open from the landing on.
export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === undefined ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const nose = own.legs[0];
  const folded = nose.visible ? clamp(1 - nose.scale.x) : 1;
  own.away = AWAY.includes(drive.phase) ? (own.away ?? 0) + dt : 0;
  const goal = own.away > FOLD ? 1 : 0;
  const was = own.shut ?? 0;
  own.shut = folded > 0.001 ? folded : clamp(was + clamp(goal - was, -dt / SWING, dt / SWING));
  const k = smooth(own.shut);
  for (const d of own.doors) d.swing.rotation.z = lerp(d.open, d.shut, k);
  own.bays.visible = k < 0.97;
}
