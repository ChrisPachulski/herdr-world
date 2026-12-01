// The Halo's spine: the long slim body from the ball nose to the engine mounting ring, its nose
// cone, its chines, its underside, the probes and lamps on it, the nose leg and its well, and its
// paint and markings.
//
// The spine is lofted through plan.js's sections, wider than tall everywhere aft of the nose cone,
// an ogive over its front third (as the X-15's body, frames 01, 02), and a boat-tail into a riveted
// mounting ring that the main engine is set in (frame 05). The tub's opening is cut in its top
// under the canopy and lined. A chine stands out along each flank from the canopy aft (frame 01),
// broken on the port side round the ladder bay, with a thin lit strip under it so the far flank
// holds its form against the hangar wall. On the nose: a polished ball on a dark collar, the
// pitot ahead of it and a probe either side of the cone, each on a base fairing with a vane
// (frames 01, 03, 08), and two landing lamps under it (frame 07). Under the belly: the nose leg,
// an oleo strut with twin wheels, torque links and a pair of drag braces (frames 01, 03, 22),
// standing in its well with the doors hung open; a ventral keel, two antenna blades, drains and a
// red beacon (frames 04, 08, 44).
//
// All the paint is one drawing wrapped round the spine: gloss off-white over riveted panels, the
// blue and black cheat line from the nose to the tail (ER-2, frames 07, 44), the graphite
// anti-glare panel ahead of the canopy, the radome's red joint line (frame 08), the name and the
// registry, the rescue arrow and canopy-release plate under the port sill and the ejection-seat
// triangle (frame 41), the stencils (frames 01, 02, 05), the blast plate (frame 03), the
// equipment bay's hatch, and the wear at the sill and round the ladder bay. The words are the
// Halo's own; no agency's marks.
//
// What this file gives (halo.js puts the hull together from it and the other outside parts):
//   outside(g, m, parts)            builds into g; returns { spine, landingLamps, bellyBeacon }
//   motion(t, parts, drive)         the landing lamps and the beacon with what the ship is doing
import { THREE, std, glow, canvasTex } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { PAL, FACE, STENCIL, NAME, REGISTRY, surfaces, lit, loft, superellipse, hash, clamp, stripes } from './kit.js';
import { NOSE, STERN, CHINE, OPENING, TUB, SILL, BAY, PROBES, LANDING_LAMPS, GEAR, section, skin } from './plan.js';

const TAU = Math.PI * 2;
const AROUND = 40;                                  // points round each section of the spine
const SPAN = NOSE.tip - STERN.mount;                // the spine's length, along which its drawing runs
const PAINT = { round: 1024, along: 2048 };         // the skin drawing's pixels: round the spine and along it
const RADOME = '#D3D6D3';                           // the radome ahead of its joint line, a shade off the hull
const GLARE = '#30353B';                            // the anti-glare panel
const LINE = 'rgba(52, 60, 68, 0.5)';               // panel lines
const RIVET = 'rgba(52, 60, 68, 0.42)';             // rivet heads
const STRIP = '#A8D8FF';                            // the chines' lit strips
export const LENS = '#FFF1D6';                             // the landing lamps' lenses
export const BEACON = '#FF3B30';                           // the belly beacon
// A landing lamp's axis, down and ahead and a little out to its own side (measures.py's).
export const LAMP_WAY = (x) => new THREE.Vector3(Math.sign(x) * 0.12, -0.78, 0.60).normalize();

// The stations the spine is lofted through, nose to stern: close over the ogive and the boat-tail
// where the section turns, and at the two ends of the tub's opening, which is cut between them.
const STATIONS = [NOSE.tip, 9.55, 9.30, 9.00, 8.60, NOSE.radome, 7.80, 7.35, 6.90, 6.40, 5.90, 5.45, 5.00, NOSE.ogive, OPENING.z1, OPENING.z0, -0.90, -2.00, -3.50, STERN.boat, -5.35, -5.70, -6.05, STERN.mount];

// The nose leg's parts: the strut's radius, its collar, the chromed piston down to the fork, the
// axle, the tyres' width and their hubs, and the well's half-width the doors hang from.
const STRUT = { r: 0.10, collar: 1.55, brace: 3.25, piston: 0.065, fork: 0.46, axle: 0.03, tyre: 0.15, hub: 0.15, well: 0.21 };

// Under the belly and on the top: the keel, the antenna blades, the drains [z, x], the beacon's
// station, the equipment bay's hatch on top and where its fill and vent points are.
const KEEL = { fore: -1.0, aft: -5.0, deep: 0.18, thick: 0.05 };
const BLADES = [{ z: -4.95, a: 0, high: 0.17 }, { z: 2.75, a: Math.PI, high: 0.15 }];
const DRAINS = [[3.70, 0.12], [-0.30, -0.14], [-5.20, 0.10]];
const BELLY_LAMP = 0.60;
const HATCH = { fore: -0.40, aft: -1.60, half: 0.30 };
const POINTS = { z: -1.98, y: 6.62 };               // the fill cap (port) and the vent (starboard)

///////////////
// The spine's sections
///////////////

const kept = new Map();
// The section at station z and the arc round it, from the bottom by way of starboard, the top and
// port back to the bottom, as a fraction of its girth: `u(a)` for the angle a round it (from the
// top toward port, -PI to PI). The skin drawing runs round the spine by that fraction, so a line
// drawn at one fraction runs along the spine at the same place on every section.
function station(z) {
  const key = Math.round(z * 100);
  if (kept.has(key)) return kept.get(key);
  const [, w, cy, up, down, n] = section(key / 100);
  const steps = 256;
  const table = new Float64Array(steps + 1);
  let [px, py] = superellipse(w, up, down, n, Math.PI);
  for (let i = 1; i <= steps; i += 1) {
    const [x, y] = superellipse(w, up, down, n, Math.PI + (TAU * i) / steps);
    table[i] = table[i - 1] + Math.hypot(x - px, y - py);
    [px, py] = [x, y];
  }
  const girth = table[steps];
  const u = (a) => {
    const k = ((a + Math.PI) / TAU) * steps;
    const i = Math.min(steps - 1, Math.max(0, Math.floor(k)));
    return (table[i] + (table[i + 1] - table[i]) * (k - i)) / girth;
  };
  const made = { w, cy, up, down, n, girth, u };
  kept.set(key, made);
  return made;
}

// The angle round the section at z of the point on its flank at height y, on side s (1 port, -1
// starboard).
function flankA(z, y, s) {
  const { cy, up, down, n } = station(z);
  const c = y >= cy ? Math.min(1, (y - cy) / up) ** (n / 2) : -(Math.min(1, (cy - y) / down) ** (n / 2));
  return s * Math.acos(c);
}

// The angle of the point x across its top, or across its bottom.
function acrossA(z, x, under = false) {
  const { w, n } = station(z);
  const a = Math.asin(Math.min(1, Math.abs(x) / w) ** (n / 2));
  return (x < 0 ? -1 : 1) * (under ? Math.PI - a : a);
}

// The point of the skin at station z and angle a (moved `out` along the skin's normal), and the way
// out of the skin there.
function onSpine(z, a, out = 0) {
  const [, w, cy, up, down, n] = section(z);
  const [x, dy] = superellipse(w, up, down, n, a);
  const h = dy >= 0 ? up : down;
  const nx = (n / w) * Math.abs(x / w) ** (n - 1) * Math.sign(x);
  const ny = (n / h) * Math.abs(dy / h) ** (n - 1) * Math.sign(dy);
  const way = new THREE.Vector3(nx, ny, 0).normalize();
  return { at: new THREE.Vector3(x, cy + dy, z).addScaledVector(way, out), way };
}

///////////////
// Building
///////////////

// Static parts gathered by material and merged into one mesh each, so the spine and everything on
// it stays at a few draw calls.
function batch() {
  const lots = new Map();
  function add(geometry, material, matrix = null) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  function done(parent, shadow = false) {
    const made = [];
    for (const [material, list] of lots) {
      const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      let k = 0;
      for (const g of list) {
        position.set(g.attributes.position.array, k * 3);
        normal.set(g.attributes.normal.array, k * 3);
        uv.set(g.attributes.uv.array, k * 2);
        k += g.attributes.position.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = shadow;
      mesh.receiveShadow = shadow;
      parent.add(mesh);
      made.push(mesh);
    }
    lots.clear();
    return made;
  }
  return { add, done };
}

const UP = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
// The matrix that lays a shape made along +y (a cylinder, a cone) on the line from a to b.
function along(a, b) {
  const from = new THREE.Vector3(...a);
  const run = new THREE.Vector3(...b).sub(from);
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, run.clone().normalize());
  return new THREE.Matrix4().compose(from.addScaledVector(run, 0.5), turn, ONE);
}
// The matrix that stands a shape made along +y at a point, its +y along `way`.
function standing(at, way) {
  return new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(UP, way), ONE);
}
// A placed and turned matrix.
function placed(x, y, z, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), ONE);
}
// A round tube from a (radius ra) to b (radius rb).
function tube(a, b, ra, rb, sides, open = true) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  return new THREE.CylinderGeometry(rb, ra, long, sides, 1, open).applyMatrix4(along(a, b));
}
// A square bar from a to b, w across and h deep (its depth laid toward +y as far as it can be).
function slat(a, b, w, h) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const steep = Math.abs(to.clone().sub(from).normalize().y) > 0.95;
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, steep ? new THREE.Vector3(0, 0, 1) : UP));
  return new THREE.BoxGeometry(w, h, from.distanceTo(to)).applyMatrix4(new THREE.Matrix4().compose(from.clone().lerp(to, 0.5), turn, ONE));
}
// A thin flat blade standing out of the spine's axis line: its outline [z, out] in its own plane,
// `thick` across, the plane through the axis at angle a. Move it out to the skin when adding it.
function blade(outline, thick, a) {
  const shape = new THREE.Shape(outline.map(([z, out]) => new THREE.Vector2(z, out)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false });
  g.translate(0, 0, -thick / 2);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(Math.sin(a), Math.cos(a), 0), new THREE.Vector3(-Math.cos(a), Math.sin(a), 0));
  return g.applyMatrix4(basis);
}

///////////////
// The skin drawing
///////////////

// Draw on the skin centred on station z and angle a, the pen turned so that, as seen from outside
// on side s, x runs as words are read (aft on the port side and the top, forward on the starboard
// side) and y runs down the flank. Lengths are in pixels, k of them a metre in both directions.
function onSkin(pen, W, H, z, a, s, draw) {
  const st = station(z);
  const k = W / st.girth;
  pen.save();
  pen.translate(st.u(a) * W, ((z - STERN.mount) / SPAN) * H);
  pen.rotate(s < 0 ? Math.PI / 2 : -Math.PI / 2);
  pen.scale(H / SPAN / k, 1);
  draw(pen, k);
  pen.restore();
}

// Words h metres high, shrunk to fit `max` metres wide when given.
function words(pen, k, string, x, y, h, color, { face = STENCIL, weight = 700, align = 'center', track = 0, max = 0 } = {}) {
  let size = h * k;
  pen.font = `${weight} ${Math.round(size)}px ${face}`;
  pen.letterSpacing = `${Math.round(track * k)}px`;
  const wide = pen.measureText(string)?.width;
  if (max && wide > max * k) {
    size *= (max * k) / wide;
    pen.font = `${weight} ${Math.round(size)}px ${face}`;
  }
  pen.fillStyle = color;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(string, x * k, y * k);
  pen.letterSpacing = '0px';
}

function roundRect(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.lineTo(x + w - r, y);
  pen.arcTo(x + w, y, x + w, y + r, r);
  pen.lineTo(x + w, y + h - r);
  pen.arcTo(x + w, y + h, x + w - r, y + h, r);
  pen.lineTo(x + r, y + h);
  pen.arcTo(x, y + h, x, y + h - r, r);
  pen.lineTo(x, y + r);
  pen.arcTo(x, y, x + r, y, r);
  pen.closePath();
}

// The height of the cheat line's middle at z: just under the chine along the body, running up into
// the nose as the section closes.
function cheatY(z) {
  const { cy, down } = station(z);
  return cy - 0.17 * clamp(down / 0.30);
}

// Stations from z0 to z1 about `step` apart, both ends included.
function run(z0, z1, step = 0.05) {
  const count = Math.max(1, Math.round(Math.abs(z1 - z0) / step));
  return Array.from({ length: count + 1 }, (_, i) => z0 + ((z1 - z0) * i) / count);
}

function drawSkin(pen, W, H) {
  const Y = (z) => ((z - STERN.mount) / SPAN) * H;
  const X = (z, a) => station(z).u(a) * W;
  const kz = H / SPAN;
  const trace = (points, close = false) => {
    pen.beginPath();
    points.forEach(([z, a], i) => (i ? pen.lineTo(X(z, a), Y(z)) : pen.moveTo(X(z, a), Y(z))));
    if (close) pen.closePath();
  };
  const fill = (points, color) => {
    trace(points, true);
    pen.fillStyle = color;
    pen.fill();
  };

  // ---- the base paint, the radome a shade off it, grime toward the belly, soot on the boat-tail ----
  pen.fillStyle = PAL.hull;
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = RADOME;
  pen.fillRect(0, Y(NOSE.radome), W, H - Y(NOSE.radome));
  const belly = pen.createLinearGradient(0, 0, W, 0);
  for (const [u, alpha] of [[0, 0.16], [0.14, 0.05], [0.3, 0], [0.7, 0], [0.86, 0.05], [1, 0.16]]) belly.addColorStop(u, `rgba(70, 74, 78, ${alpha})`);
  pen.fillStyle = belly;
  pen.fillRect(0, 0, W, Y(5.4));
  const soot = pen.createLinearGradient(0, 0, 0, Y(-5.3));
  soot.addColorStop(0, 'rgba(58, 52, 46, 0.42)');
  soot.addColorStop(1, 'rgba(58, 52, 46, 0)');
  pen.fillStyle = soot;
  pen.fillRect(0, 0, W, Y(-5.3));

  // ---- panel lines: the frames round the spine and the longerons along it, with their rivets ----
  pen.strokeStyle = LINE;
  pen.lineWidth = Math.max(1.5, 0.007 * kz);
  for (const z of [9.05, 7.55, 6.80, 6.05, 5.30, NOSE.ogive, 3.55, 0.05, -0.45, -1.65, -2.10, -3.10, -4.05, -4.95, -5.55, -6.05]) {
    pen.beginPath();
    pen.moveTo(0, Y(z));
    pen.lineTo(W, Y(z));
    pen.stroke();
    pen.fillStyle = RIVET;
    const step = (0.045 / station(z).girth) * W;
    for (let x = step / 2; x < W; x += step) {
      pen.fillRect(x - 1, Y(z) + 0.022 * kz - 1, 2, 2);
      pen.fillRect(x - 1, Y(z) - 0.022 * kz - 1, 2, 2);
    }
  }
  for (const [a, z0, z1] of [[1.10, -5.9, 7.5], [-1.10, -5.9, 7.5], [2.20, -5.9, 6.0], [-2.20, -5.9, 6.0], [0, -5.9, -1.75]]) {
    trace(run(z0, z1).map((z) => [z, a]));
    pen.stroke();
    pen.fillStyle = RIVET;
    for (const z of run(z0, z1, 0.045)) {
      const d = (0.02 / station(z).girth) * W;
      pen.fillRect(X(z, a) - d - 1, Y(z) - 1, 2, 2);
      pen.fillRect(X(z, a) + d - 1, Y(z) - 1, 2, 2);
    }
  }
  // Access panels on both flanks: [z fore, z aft, angle from the top, angle further down].
  for (const [z0, z1, a0, a1] of [[7.30, 6.20, 1.32, 1.92], [5.20, 4.55, 2.30, 2.70], [3.30, 2.45, 2.35, 2.75], [-0.15, -1.20, 2.28, 2.72], [-4.25, -4.85, 1.25, 1.85], [-5.62, -6.00, 2.05, 2.50]]) {
    for (const s of [1, -1]) {
      trace([...run(z1, z0, 0.1).map((z) => [z, s * a0]), ...run(z0, z1, 0.1).map((z) => [z, s * a1])], true);
      pen.stroke();
      pen.fillStyle = RIVET;
      for (const [z, a] of [[z0 - 0.03, s * (a0 + 0.04)], [z0 - 0.03, s * (a1 - 0.04)], [z1 + 0.03, s * (a0 + 0.04)], [z1 + 0.03, s * (a1 - 0.04)]]) pen.fillRect(X(z, a) - 2, Y(z) - 2, 4, 4);
    }
  }

  // ---- the radome's red joint line ----
  pen.fillStyle = PAL.red;
  pen.fillRect(0, Y(NOSE.radome) - 0.018 * kz, W, 0.036 * kz);

  // ---- the anti-glare panel ahead of the canopy, tapering to a rounded point ----
  const glare = (z) => 0.60 * Math.sqrt(Math.max(0, 1 - clamp((z - 3.50) / 1.55) ** 2.2));
  const tip = run(3.50, 5.05, 0.04);
  fill([...tip.map((z) => [z, acrossA(z, glare(z))]), ...tip.slice().reverse().map((z) => [z, -acrossA(z, glare(z))])], GLARE);

  // ---- the cheat line: a blue band with a black line under it, nose to tail on both flanks ----
  for (const s of [1, -1]) {
    const zs = run(STERN.mount + 0.06, 9.42);
    const narrow = (z) => clamp(station(z).down / 0.30, 0.35, 1);
    const band = (top, bottom, color) => fill([...zs.map((z) => [z, flankA(z, cheatY(z) + top * narrow(z), s)]), ...zs.slice().reverse().map((z) => [z, flankA(z, cheatY(z) + bottom * narrow(z), s)])], color);
    band(0.024, -0.024, PAL.cheat);
    band(-0.031, -0.043, PAL.black);
  }

  // ---- the gear well's doors, shut, under the nose ----
  const [w0, w1] = GEAR.nose.well;
  pen.strokeStyle = 'rgba(40, 46, 52, 0.7)';
  pen.lineWidth = Math.max(1.5, 0.008 * kz);
  for (const x of [-STRUT.well, -1e-4, 1e-4, STRUT.well]) {
    trace(run(w0, w1, 0.1).map((z) => [z, acrossA(z, x, true)]));
    pen.stroke();
  }
  for (const z of [w0, w1]) {
    pen.beginPath();
    pen.moveTo(X(z, acrossA(z, STRUT.well, true)), Y(z));
    pen.lineTo(W, Y(z));
    pen.moveTo(0, Y(z));
    pen.lineTo(X(z, acrossA(z, -STRUT.well, true)), Y(z));
    pen.stroke();
  }

  // ---- the equipment bay's hatch on top behind the cockpit, its fasteners, NO STEP ----
  pen.strokeStyle = 'rgba(40, 46, 52, 0.8)';
  pen.lineWidth = Math.max(2, 0.012 * kz);
  trace([...run(HATCH.aft, HATCH.fore, 0.1).map((z) => [z, acrossA(z, HATCH.half)]), ...run(HATCH.fore, HATCH.aft, 0.1).map((z) => [z, -acrossA(z, HATCH.half)])], true);
  pen.stroke();
  pen.fillStyle = 'rgba(40, 46, 52, 0.75)';
  for (const z of run(HATCH.aft + 0.08, HATCH.fore - 0.08, 0.2)) {
    for (const x of [-HATCH.half + 0.04, HATCH.half - 0.04]) {
      pen.beginPath();
      pen.arc(X(z, acrossA(z, x)), Y(z), 0.014 * kz, 0, TAU);
      pen.fill();
    }
  }
  onSkin(pen, W, H, (HATCH.fore + HATCH.aft) / 2, 0, 1, (p, k) => {
    words(p, k, 'NO STEP', 0, 0, 0.07, PAL.black, { track: 0.012, max: 0.5 });
    words(p, k, 'EQUIPMENT BAY', 0, 0.12, 0.04, 'rgba(22, 24, 27, 0.8)', { track: 0.006, max: 0.5 });
  });
  onSkin(pen, W, H, -4.50, 0, 1, (p, k) => words(p, k, 'NO STEP', 0, 0, 0.07, PAL.black, { track: 0.012, max: 0.5 }));

  // ---- both flanks ----
  for (const s of [1, -1]) {
    // The roundel on the nose: a blue ring round a white point.
    onSkin(pen, W, H, 6.55, flankA(6.55, 6.24, s), s, (p, k) => {
      for (const [r, color] of [[0.17, PAL.cheat], [0.115, PAL.hull], [0.04, PAL.cheat]]) {
        p.fillStyle = color;
        p.beginPath();
        p.arc(0, 0, r * k, 0, TAU);
        p.fill();
      }
    });
    // The name over the chine and the registry under the cheat line, behind the canopy.
    onSkin(pen, W, H, -1.15, flankA(-1.15, 6.43, s), s, (p, k) => words(p, k, NAME, 0, 0, 0.36, PAL.dark, { face: FACE, weight: 600, track: 0.08, max: 1.30 }));
    onSkin(pen, W, H, -1.15, flankA(-1.15, 5.84, s), s, (p, k) => words(p, k, REGISTRY, 0, 0, 0.17, PAL.dark, { face: FACE, weight: 600, track: 0.03, max: 0.8 }));
    // The ejection-seat triangle by the sill (aft of the ladder bay on port).
    const tz = s > 0 ? 0.62 : 1.40;
    onSkin(pen, W, H, tz, flankA(tz, 6.50, s), s, (p, k) => {
      const r = 0.15 * k;
      p.fillStyle = PAL.red;
      p.beginPath();
      p.moveTo(-r, -r * 0.62);
      p.lineTo(r, -r * 0.62);
      p.lineTo(0, r);
      p.closePath();
      p.fill();
      words(p, k, 'EJECTION', 0, -0.050, 0.042, PAL.hull, { max: 0.17 });
      words(p, k, 'SEAT', 0, -0.006, 0.042, PAL.hull, { max: 0.12 });
    });
    // The exhaust louvre behind the canopy.
    onSkin(pen, W, H, -0.18, flankA(-0.18, 6.66, s), s, (p, k) => {
      p.fillStyle = PAL.graphite;
      roundRect(p, -0.16 * k, -0.05 * k, 0.32 * k, 0.10 * k, 0.015 * k);
      p.fill();
      p.fillStyle = '#5A6068';
      for (let i = 0; i < 7; i += 1) p.fillRect((-0.135 + i * 0.042) * k, -0.035 * k, 0.016 * k, 0.07 * k);
      words(p, k, 'EXHAUST', 0, 0.10, 0.05, PAL.black, { max: 0.34 });
    });
    // The fill cap (port) and the vent (starboard) by the equipment bay.
    onSkin(pen, W, H, POINTS.z, flankA(POINTS.z, POINTS.y, s), s, (p, k) => words(p, k, s > 0 ? 'FILL' : 'VENT', 0, 0.09, 0.055, PAL.black, { max: 0.3 }));
    // The jettison ports and the blast plate at the tail.
    onSkin(pen, W, H, -5.55, flankA(-5.55, 5.90, s), s, (p, k) => {
      p.fillStyle = PAL.graphite;
      for (const x of [-0.10, 0.10]) {
        p.beginPath();
        p.arc(x * k, 0, 0.034 * k, 0, TAU);
        p.fill();
      }
      words(p, k, 'JETTISON', 0, 0.09, 0.055, PAL.black, { max: 0.5 });
    });
    onSkin(pen, W, H, -5.42, flankA(-5.42, 6.44, s), s, (p, k) => {
      p.fillStyle = '#F4F4F0';
      roundRect(p, -0.24 * k, -0.10 * k, 0.48 * k, 0.20 * k, 0.02 * k);
      p.fill();
      p.strokeStyle = PAL.red;
      p.lineWidth = 0.022 * k;
      roundRect(p, -0.225 * k, -0.085 * k, 0.45 * k, 0.17 * k, 0.015 * k);
      p.stroke();
      words(p, k, 'DANGER', 0, -0.035, 0.055, PAL.red, { max: 0.38 });
      words(p, k, 'ENGINE BLAST', 0, 0.035, 0.05, PAL.red, { max: 0.40 });
    });
  }
  // On the top at the tail, the fuel vent's stencil; under the belly, by each drain.
  onSkin(pen, W, H, -5.85, 0, 1, (p, k) => words(p, k, 'VENT', 0, 0.10, 0.055, PAL.black, { max: 0.3 }));
  for (const [z, x] of DRAINS) onSkin(pen, W, H, z, acrossA(z, x, true), 1, (p, k) => words(p, k, 'DRAIN', 0.12, 0, 0.04, PAL.black, { max: 0.2 }));

  // ---- the rescue arrow and the canopy-release plate under the port sill, forward of the bay ----
  onSkin(pen, W, H, 2.30, flankA(2.30, 6.50, 1), 1, (p, k) => {
    // The arrow points forward, which is -x on the port side.
    p.fillStyle = PAL.yellow;
    p.beginPath();
    p.moveTo(-0.40 * k, 0);
    p.lineTo(-0.26 * k, -0.11 * k);
    p.lineTo(-0.26 * k, -0.065 * k);
    p.lineTo(0.40 * k, -0.065 * k);
    p.lineTo(0.40 * k, 0.065 * k);
    p.lineTo(-0.26 * k, 0.065 * k);
    p.lineTo(-0.26 * k, 0.11 * k);
    p.closePath();
    p.fill();
    words(p, k, 'RESCUE', 0.07, 0.004, 0.085, PAL.black, { track: 0.01, max: 0.58 });
  });
  onSkin(pen, W, H, 2.76, flankA(2.76, 6.50, 1), 1, (p, k) => stripes(p, -0.045 * k, -0.025 * k, 0.09 * k, 0.05 * k));
  onSkin(pen, W, H, 3.08, flankA(3.08, 6.50, 1), 1, (p, k) => {
    p.fillStyle = PAL.black;
    roundRect(p, -0.22 * k, -0.11 * k, 0.44 * k, 0.22 * k, 0.015 * k);
    p.fill();
    words(p, k, 'PULL HANDLE TO', 0, -0.045, 0.055, PAL.hull, { max: 0.40 });
    words(p, k, 'RELEASE CANOPY', 0, 0.035, 0.055, PAL.hull, { max: 0.40 });
  });
  onSkin(pen, W, H, 2.40, flankA(2.40, 6.50, -1), -1, (p, k) => {
    p.fillStyle = PAL.yellow;
    roundRect(p, -0.30 * k, -0.09 * k, 0.60 * k, 0.18 * k, 0.015 * k);
    p.fill();
    words(p, k, 'RESCUE', 0, -0.032, 0.07, PAL.black, { track: 0.01, max: 0.54 });
    words(p, k, 'CANOPY RELEASE ON LEFT SIDE', 0, 0.045, 0.04, PAL.black, { max: 0.54 });
  });
  // The ladder bay's placard under it.
  onSkin(pen, W, H, 1.40, flankA(1.40, 5.70, 1), 1, (p, k) => words(p, k, 'BOARDING LADDER', 0, 0, 0.045, PAL.black, { max: 0.62 }));

  // ---- wear: scuffed paint along the port sill and round the ladder bay, stains aft of the vents ----
  const scuff = (z, a, long, wide, color, tilt) => {
    pen.save();
    pen.translate(X(z, a), Y(z));
    pen.rotate(tilt);
    pen.fillStyle = color;
    pen.fillRect(-long / 2, -wide / 2, long, wide);
    pen.restore();
  };
  for (let i = 0; i < 90; i += 1) {
    const z = 0.85 + hash(i * 3 + 1) * 1.15;
    const y = SILL - 0.01 - hash(i * 5 + 2) ** 1.6 * 0.30;
    const metal = hash(i * 7 + 3) > 0.7;
    scuff(z, flankA(z, y, 1), 4 + hash(i * 11) * 22, metal ? 1.4 : 2.5 + hash(i * 13) * 3, metal ? 'rgba(176, 182, 188, 0.75)' : 'rgba(110, 116, 122, 0.28)', (hash(i * 17) - 0.5) * 0.9);
  }
  for (let i = 0; i < 70; i += 1) {
    const z = BAY.z0 - 0.10 + hash(i * 19 + 5) * (BAY.z1 - BAY.z0 + 0.20);
    const y = BAY.bottom - 0.16 + hash(i * 23 + 6) * 0.22;
    scuff(z, flankA(z, y, 1), 3 + hash(i * 29) * 16, 1.5 + hash(i * 31) * 3, hash(i * 37) > 0.6 ? 'rgba(227, 230, 233, 0.85)' : 'rgba(96, 100, 104, 0.3)', (hash(i * 41) - 0.5) * 1.2);
  }
  for (const s of [1, -1]) {
    for (const [z, y, long, wide] of [[-0.28, 6.66, 0.70, 0.07], [POINTS.z - 0.06, POINTS.y, 0.45, 0.05], [-5.62, 5.90, 0.55, 0.12]]) {
      const x = X(z, flankA(z, y, s));
      const stain = pen.createLinearGradient(0, Y(z), 0, Y(z - long));
      stain.addColorStop(0, 'rgba(84, 76, 66, 0.30)');
      stain.addColorStop(1, 'rgba(84, 76, 66, 0)');
      pen.fillStyle = stain;
      const half = (wide / station(z).girth) * W * 0.5;
      pen.fillRect(x - half, Y(z - long), half * 2, Y(z) - Y(z - long));
    }
  }
}

// The value lift that keeps a face in shadow from going flat: an emissive glow round the spine,
// strongest on the starboard flank (which faces the hangar wall on the berth) and under the belly
// (which the hangar's ceiling lights never reach), least on the lit top and port flank.
function drawLift(pen, W, H) {
  const lift = pen.createLinearGradient(0, 0, W, 0);
  for (const [u, v] of [[0, 1], [0.12, 0.95], [0.25, 1], [0.40, 0.7], [0.5, 0.3], [0.62, 0.3], [0.75, 0.4], [0.88, 0.75], [1, 1]]) {
    const c = Math.round(v * 255);
    lift.addColorStop(u, `rgb(${c}, ${c}, ${c})`);
  }
  pen.fillStyle = lift;
  pen.fillRect(0, 0, W, H);
}

let painted = null;
// The spine's paint: the drawing and the value lift on one gloss material, made once.
function paint() {
  if (painted) return painted;
  painted = std('#FFFFFF', { rough: 0.35, metal: 0.1, flat: false, emissive: '#4A545F' });
  painted.map = canvasTex(PAINT.round, PAINT.along, drawSkin);
  painted.emissiveMap = canvasTex(64, 8, drawLift);
  return painted;
}

///////////////
// The spine
///////////////

// The spine lofted through the stations, each ring starting at the bottom and running round by
// starboard, the top and port; the uv runs round it by girth and along it by station. The faces
// over the tub's opening are left out, and the seam under the belly is smoothed across.
function spine(material) {
  const mid = station((OPENING.z0 + OPENING.z1) / 2);
  const edge = Math.asin((OPENING.half / mid.w) ** (mid.n / 2));
  const top = AROUND / 2;
  const snap = Math.round(edge / (TAU / AROUND));
  const t = Array.from({ length: AROUND }, (_, j) => Math.PI + (TAU * j) / AROUND);
  t[top - snap] = TAU - edge;
  t[top + snap] = TAU + edge;
  const row = AROUND + 1;
  const points = [];
  const uv = [];
  for (const z of STATIONS) {
    const [, w, cy, up, down, n] = section(z);
    const st = station(z);
    for (let j = 0; j <= AROUND; j += 1) {
      const a = j === AROUND ? 3 * Math.PI : t[j];
      const [x, y] = superellipse(w, up, down, n, a);
      points.push(x, cy + y, z);
      uv.push(j === AROUND ? 1 : st.u(a - TAU), (NOSE.tip - z) / SPAN);
    }
  }
  const open = STATIONS.indexOf(OPENING.z1);
  const index = [];
  for (let i = 0; i < STATIONS.length - 1; i += 1) {
    for (let j = 0; j < AROUND; j += 1) {
      if (i === open && j >= top - snap && j < top + snap) continue;
      const a = i * row + j;
      const c = a + row;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const normal = geometry.attributes.normal;
  for (let i = 0; i < STATIONS.length; i += 1) {
    const [p, q] = [i * row, i * row + AROUND];
    const n = new THREE.Vector3().fromBufferAttribute(normal, p).add(new THREE.Vector3().fromBufferAttribute(normal, q)).normalize();
    normal.setXYZ(p, n.x, n.y, n.z);
    normal.setXYZ(q, n.x, n.y, n.z);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'halo-spine';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// The chine's section: [out, up] from where it leaves the flank, top root, over its edge, to the
// bottom root; the roots stay buried, the rest grows with its fade.
const CHINE_SECTION = [[-0.04, 0.052], [0.08, 0.056], [CHINE.out, 0], [0.08, -0.064], [-0.04, -0.058]];
const LAMP = [[0.02, -0.066], [0.09, -0.059]];      // the lit strip under the chine: its inner and outer edges
const BAY_GAP = { clear: 0.14, fade: 0.28 };        // how far the port chine stops short of the ladder bay, and fades over

// How far the chine stands out at z on side s, 0 to 1: faded in and out at its ends, and on the
// port side faded away round the ladder bay so the bay door and the ladder pack run clear.
function chineFade(z, s) {
  const ease = (k) => k * k * (3 - 2 * k);
  const ends = clamp((CHINE.fore - z) / CHINE.fade) * clamp((z - CHINE.aft) / CHINE.fade);
  const reach = BAY_GAP.clear + BAY_GAP.fade;
  const bay = s > 0 ? 1 - clamp((z - (BAY.z0 - reach)) / BAY_GAP.fade) * clamp((BAY.z1 + reach - z) / BAY_GAP.fade) : 1;
  return ease(ends) * ease(bay);
}

// The chine's stations from fore to aft: close where it fades, far apart where it stands full.
function chineStations(fore, aft, s) {
  const zs = new Set([fore, aft]);
  for (let z = fore; z > aft; z -= 0.3) if (chineFade(z, s) < 0.999) zs.add(Math.round(z * 1000) / 1000);
  for (let z = fore; z > aft; z -= 1.6) zs.add(Math.round(z * 1000) / 1000);
  return [...zs].sort((p, q) => q - p);
}

// One chine as lofted runs, and the lit strip under it where it stands at least half out.
function chine(add, material, s) {
  const gap = BAY_GAP.clear;
  const runs = s > 0 ? [[CHINE.fore, BAY.z1 + gap], [BAY.z0 - gap, CHINE.aft]] : [[CHINE.fore, CHINE.aft]];
  const order = s > 0 ? CHINE_SECTION : CHINE_SECTION.slice().reverse();
  for (const [fore, aft] of runs) {
    const zs = chineStations(fore, aft, s);
    const rings = zs.map((z) => {
      const f = chineFade(z, s);
      const root = onSpine(z, flankA(z, CHINE.y, s)).at;
      return order.map(([out, up]) => [root.x + s * (out > 0 ? out * f : out), CHINE.y + up * Math.max(f, 0.05), z]);
    });
    const body = loft(rings, material, { closed: false }).geometry;
    const uv = body.attributes.uv;
    zs.forEach((z, i) => {
      const u = station(z).u(flankA(z, CHINE.y, s));
      for (let j = 0; j < order.length; j += 1) uv.setXY(i * order.length + j, u, (NOSE.tip - z) / SPAN);
    });
    add(body, material);
    const lampZ = zs.filter((z) => chineFade(z, s) > 0.5);
    if (lampZ.length > 1) {
      const edges = s > 0 ? LAMP.slice().reverse() : LAMP;
      const strip = lampZ.map((z) => {
        const f = chineFade(z, s);
        const root = onSpine(z, flankA(z, CHINE.y, s)).at;
        return edges.map(([out, up]) => [root.x + s * out * f, CHINE.y + up * f - 0.002, z]);
      });
      add(loft(strip, lit(STRIP), { closed: false }).geometry, lit(STRIP));
    }
  }
}

///////////////
// The nose
///////////////

// The ball on its collar, the pitot ahead of it and a probe either side of the cone, each on a
// base fairing with a vane. A side probe leaves the skin at its station and height (plan.js gives
// x 0.42, a little inside the skin there), angled in a touch to follow the cone.
function nose(add, mats) {
  const [, , cy] = section(NOSE.tip);
  add(new THREE.SphereGeometry(NOSE.ball, 12, 8), mats.chrome, placed(0, cy, NOSE.tip));
  add(tube([0, cy, NOSE.tip - 0.10], [0, cy, NOSE.tip + 0.01], 0.074, 0.08, 14), mats.steel);
  for (const probe of PROBES) {
    const [px, py, pz] = probe.at;
    const side = Math.sign(px);
    const root = side ? [onSpine(pz, flankA(pz, py, side)).at.x + side * 0.012, py, pz] : [0, py, pz + NOSE.ball * 0.8];
    const reach = side ? probe.long : probe.long - NOSE.ball * 0.8;
    const end = [root[0] - side * 0.06 * reach, py, root[2] + reach];
    const at = (k) => root.map((v, c) => v + (end[c] - v) * k);
    const fair = (side ? 0.30 : 0.22) / reach;
    add(tube(at(0), at(fair), side ? 0.042 : 0.034, side ? 0.013 : 0.016, 8), mats.plate);
    add(tube(at(fair - 0.01), at(0.97), side ? 0.011 : 0.014, side ? 0.010 : 0.012, 6), mats.chrome);
    add(new THREE.ConeGeometry(side ? 0.010 : 0.012, 0.035, 6), mats.chrome, along(at(0.97), at(1)));
    add(tube(at(0.80), at(0.84), 0.019, 0.019, 8, false), mats.dark);
    // The vanes: one standing up, red-tipped, and on the pitot one lying flat as well.
    const v = at(0.66);
    add(slat([v[0], v[1] + 0.015, v[2] - 0.03], [v[0], v[1] + 0.015, v[2] + 0.03], 0.004, 0.05), mats.dark);
    add(slat([v[0], v[1] + 0.04, v[2] - 0.025], [v[0], v[1] + 0.04, v[2] + 0.025], 0.005, 0.012), mats.red);
    if (!side) {
      add(slat([v[0] + 0.015, v[1], v[2] - 0.03], [v[0] + 0.015, v[1], v[2] + 0.03], 0.05, 0.004), mats.dark);
      add(tube(at(0.42), at(0.45), 0.02, 0.02, 8, false), mats.dark);
    }
  }
}

// The glows of the two landing lamps under the nose, aimed down and ahead, that come up as the
// ship lifts and lands: each stands off the model's lens face (model.js raiseLamps() gives where
// it ended; measures.py LANDING_LAMPS, 0.02 up, if not), clear of the bezel round it.
function landing(g, faces) {
  const glows = [];
  for (const [n, [x, y, z]] of LANDING_LAMPS.entries()) {
    const way = LAMP_WAY(x);
    const at = faces?.[n] ?? new THREE.Vector3(x, y + 0.02, z).addScaledVector(way, 0.006);
    const sprite = glow(g, LENS, 0.55, ...at.clone().addScaledVector(way, 0.05).toArray(), 0.32);
    sprite.userData.rest = { size: 0.55, opacity: 0.32 };
    glows.push(sprite);
  }
  return glows;
}

///////////////
// The underside and the stern
///////////////

// The keel, the antenna blades, the drains, the fill cap and vents, and the red beacon.
function underside(g, add, mats) {
  const { fore, aft, deep, thick } = KEEL;
  add(blade([[fore, -0.02], [fore - 0.55, deep], [aft + 0.28, deep], [aft, -0.02]], thick, Math.PI), mats.hull, placed(0, skin(0, (fore + aft) / 2).bottom, 0));
  for (const { z, a, high } of BLADES) {
    add(blade([[z + 0.12, -0.02], [z - 0.02, high], [z - 0.10, high], [z - 0.12, -0.02]], 0.02, a), mats.dark, placed(0, onSpine(z, a).at.y, 0));
  }
  for (const [z, x] of DRAINS) {
    const { at, way } = onSpine(z, acrossA(z, x, true));
    add(tube(at.toArray(), at.clone().addScaledVector(way, 0.06).add(new THREE.Vector3(0, 0, -0.02)).toArray(), 0.013, 0.011, 6), mats.steel);
  }
  const fill = onSpine(POINTS.z, flankA(POINTS.z, POINTS.y, 1));
  add(new THREE.CylinderGeometry(0.045, 0.048, 0.014, 12), mats.chrome, standing(fill.at, fill.way));
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 8), mats.red, standing(fill.at.clone().addScaledVector(fill.way, 0.004), fill.way));
  const vent = onSpine(POINTS.z, flankA(POINTS.z, POINTS.y, -1));
  add(tube(vent.at.toArray(), vent.at.clone().addScaledVector(vent.way, 0.05).add(new THREE.Vector3(0, 0, -0.03)).toArray(), 0.024, 0.02, 8), mats.steel);
  const tail = onSpine(-5.85, 0);
  add(tube(tail.at.toArray(), tail.at.clone().add(new THREE.Vector3(0, 0.07, -0.06)).toArray(), 0.02, 0.017, 8), mats.steel);
  const bottom = onSpine(BELLY_LAMP, Math.PI);
  add(new THREE.CylinderGeometry(0.06, 0.065, 0.02, 8, 1, true), mats.graphite, standing(bottom.at, bottom.way));
  add(new THREE.SphereGeometry(0.045, 8, 3, 0, TAU, 0, Math.PI / 2), lit(BEACON), standing(bottom.at.clone().addScaledVector(bottom.way, 0.01), bottom.way));
  return glow(g, BEACON, 0.5, ...bottom.at.clone().addScaledVector(bottom.way, 0.06).toArray(), 0.25);
}

// The riveted mounting ring at the end of the boat-tail that the main engine's bell is set in, and
// the dark bulkhead inside it.
const MOUNT = { inner: [0.46, 0.37], rivets: 22, face: 16 };
function mount(add, mats) {
  const m = STERN.mount;
  const cy = section(m)[2];
  const count = 28;
  const t = Array.from({ length: count }, (_, j) => (TAU * j) / count);
  const shaped = (z, grow) => {
    const [, w, c, up, down, n] = section(z);
    return t.map((a) => {
      const [x, y] = superellipse(w * grow, up * grow, down * grow, n, a);
      return [x, c + y, z];
    });
  };
  const [iw, ih] = MOUNT.inner;
  const inner = (z, grow = 1) => t.map((a) => [iw * grow * Math.sin(a), cy + ih * grow * Math.cos(a), z]);
  add(loft([shaped(m + 0.18, 1.0), shaped(m + 0.13, 1.045), shaped(m - 0.05, 1.045), shaped(m - 0.09, 1.0), inner(m - 0.09, 1.08), inner(m - 0.05), inner(m + 0.06)], mats.steel).geometry, mats.steel);
  add(new THREE.CircleGeometry(1, 24).rotateY(Math.PI).scale(iw, ih, 1), mats.graphite, placed(0, cy, m + 0.06));
  const [, w, , up, down, n] = section(m);
  for (let i = 0; i < MOUNT.rivets; i += 1) {
    const a = (TAU * (i + 0.5)) / MOUNT.rivets;
    const [x, y] = superellipse(w * 1.045, up * 1.045, down * 1.045, n, a);
    add(new THREE.ConeGeometry(0.013, 0.008, 4, 1, true), mats.chrome, standing(new THREE.Vector3(x, cy + y, m + 0.04), onSpine(m, a).way));
  }
  for (let i = 0; i < MOUNT.face; i += 1) {
    const a = (TAU * i) / MOUNT.face;
    const [x, y] = superellipse((w + iw) / 2, (up + ih) / 2, (down + ih) / 2, n, a);
    add(new THREE.ConeGeometry(0.013, 0.008, 4, 1, true), mats.chrome, standing(new THREE.Vector3(x, cy + y, m - 0.093), new THREE.Vector3(0, 0, -1)));
  }
}

// The tub's opening in the spine's top, lined down to the tub's floor, so that from outside, with
// the canopy shut or lifted, it reads as the deep narrow tub it is (frames 21, 28).
function liner(add, mats) {
  const x = OPENING.half;
  const [z0, z1] = [OPENING.z0, OPENING.z1];
  const f = TUB.floor - 0.03;
  const lip = skin(x, (z0 + z1) / 2).top + 0.004;
  const quad = (a, b, c, d) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.computeVertexNormals();
    return g;
  };
  add(quad([x, lip, z0], [x, f, z0], [x, f, z1], [x, lip, z1]), mats.tub);
  add(quad([-x, lip, z1], [-x, f, z1], [-x, f, z0], [-x, lip, z0]), mats.tub);
  add(quad([x, lip, z1], [x, f, z1], [-x, f, z1], [-x, lip, z1]), mats.tub);
  add(quad([-x, lip, z0], [-x, f, z0], [x, f, z0], [x, lip, z0]), mats.tub);
  add(quad([-x, f, z1], [x, f, z1], [x, f, z0], [-x, f, z0]), mats.tub);
}

///////////////
// The nose leg
///////////////

// The nose leg in its own group, folding into its well: the well's dark roof with its frames and
// lines, the doors hung open either side, the strut down to its collar, the chromed piston, the
// torque links ahead of it, the fork, axle and twin wheels, and the two drag braces raked back to
// the belly. The strut runs up through the well's roof into the belly: no gap.
function noseLeg(g, mats) {
  const foot = leg(g, GEAR.nose.into);
  foot.name = 'halo-nose-leg';
  const kit = batch();
  const [x, z] = GEAR.nose.at;
  const [w0, w1] = GEAR.nose.well;
  const wz = (w0 + w1) / 2;
  const wl = w1 - w0 - 0.04;
  const belly = Math.min(skin(0, w0).bottom, skin(0, w1).bottom, skin(STRUT.well, wz).bottom);
  kit.add(new THREE.BoxGeometry(2 * STRUT.well - 0.01, 0.10, wl), mats.graphite, placed(x, belly + 0.045, wz));
  for (const k of [-0.36, 0.36]) kit.add(new THREE.BoxGeometry(2 * STRUT.well - 0.03, 0.02, 0.03), mats.gear, placed(x, belly - 0.012, wz + k));
  for (const s of [-1, 1]) kit.add(tube([s * 0.13, belly - 0.012, w0 + 0.05], [s * 0.13, belly - 0.012, w1 - 0.05], 0.009, 0.009, 5), mats.chrome);
  for (const s of [-1, 1]) {
    kit.add(new THREE.BoxGeometry(0.018, 0.21, wl).translate(0, -0.105, 0), mats.hull, placed(s * (STRUT.well + 0.01), belly + 0.005, wz, 0, 0, s * 0.14));
    kit.add(new THREE.BoxGeometry(0.02, 0.018, wl).translate(0, -0.205, 0), mats.red, placed(s * (STRUT.well + 0.01), belly + 0.005, wz, 0, 0, s * 0.14));
  }
  kit.add(tube([x, STRUT.collar, z], [x, STRUT.brace + 0.05, z], STRUT.r * 1.05, STRUT.r, 12), mats.gear);
  kit.add(tube([x, STRUT.collar - 0.05, z], [x, STRUT.collar + 0.07, z], STRUT.r + 0.018, STRUT.r + 0.018, 12, false), mats.gear);
  kit.add(tube([x, STRUT.brace - 0.07, z], [x, STRUT.brace + 0.07, z], STRUT.r + 0.03, STRUT.r + 0.03, 12, false), mats.gear);
  kit.add(tube([x, STRUT.fork - 0.02, z], [x, STRUT.collar, z], STRUT.piston, STRUT.piston, 12), mats.chrome);
  const knee = [x, (STRUT.collar + STRUT.fork) / 2 + 0.05, z + 0.17];
  kit.add(slat([x, STRUT.collar - 0.10, z + 0.08], knee, 0.05, 0.03), mats.gear);
  kit.add(slat(knee, [x, STRUT.fork + 0.06, z + 0.08], 0.05, 0.03), mats.gear);
  const axle = GEAR.nose.wheel;
  kit.add(new THREE.BoxGeometry(0.20, 0.16, 0.16), mats.gear, placed(x, axle + 0.08, z));
  kit.add(tube([x - GEAR.nose.track / 2 - 0.09, axle, z], [x + GEAR.nose.track / 2 + 0.09, axle, z], STRUT.axle, STRUT.axle, 8, false), mats.steel);
  for (const s of [-1, 1]) {
    const wx = x + (s * GEAR.nose.track) / 2;
    kit.add(new THREE.CylinderGeometry(GEAR.nose.wheel, GEAR.nose.wheel, STRUT.tyre, 16), mats.tyre, placed(wx, axle, z, 0, 0, Math.PI / 2));
    kit.add(new THREE.CylinderGeometry(STRUT.hub, STRUT.hub * 0.9, STRUT.tyre + 0.012, 10), mats.gear, placed(wx, axle, z, 0, 0, Math.PI / 2));
    kit.add(new THREE.CylinderGeometry(0.045, 0.045, STRUT.tyre + 0.03, 6), mats.chrome, placed(wx, axle, z, 0, 0, Math.PI / 2));
  }
  for (const s of [-1, 1]) kit.add(tube([x + s * 0.05, STRUT.brace, z - 0.06], [s * 0.18, skin(0.18, w0 - 0.10).bottom + 0.02, w0 - 0.10], 0.038, 0.032, 6), mats.gear);
  kit.done(foot);
  const strut = new THREE.Mesh(tube([x, STRUT.brace + 0.05, z], [x, GEAR.nose.top + 0.06, z], STRUT.r, STRUT.r, 12), mats.gear);
  strut.name = 'halo-nose-strut';
  foot.add(strut);
  return foot;
}

///////////////
// The hull
///////////////

// The spine's drawn skin, for the model's 'spine' paint (model.js).
export const spinePaint = () => paint();

// The spine drawing's uv for a mesh of the model: round the section by girth from the angle a
// (from the top toward port) and along the spine by station from the nose, as the code-built
// spine had it. The drawing's two ends meet on the belly's centreline, so the mesh is split into
// loose triangles first and a vertex on that line takes the end of the side its triangle lies on:
// no face across the seam squeezes the whole drawing into a sliver.
export function spineUV(geometry) {
  if (geometry.index) {
    const loose = geometry.toNonIndexed();
    for (const name of Object.keys(loose.attributes)) geometry.setAttribute(name, loose.attributes[name]);
    geometry.setIndex(null);
  }
  const p = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let t = 0; t < p.count; t += 3) {
    const side = Math.sign(p.getX(t) + p.getX(t + 1) + p.getX(t + 2)) || 1;  // the triangle's side of the centreline
    for (let i = t; i < t + 3; i += 1) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const at = station(clamp(z, STERN.mount, NOSE.tip));
      const dy = y - at.cy;
      const s = (Math.abs(x) < 1e-4 ? side * 1e-6 : Math.sign(x)) * Math.min(1, Math.abs(x) / at.w) ** (at.n / 2);
      const c = Math.sign(dy) * Math.min(1, Math.abs(dy) / (dy >= 0 ? at.up : at.down)) ** (at.n / 2);
      uv.setXY(i, at.u(Math.atan2(s, c)), (NOSE.tip - z) / SPAN);
    }
  }
}

// The spine and everything on it are the model's (model.js); kept here are the lamps' glows, their
// lenses now in the model, and the spine's mesh the engines lay their soot on.
export function outside(g, m, parts = {}) {
  const mats = surfaces();
  const scrap = batch();                            // the beacon's code-built housing, never added: the model has it
  const landingLamps = landing(g, parts.lampFaces);
  const bellyBeacon = underside(g, scrap.add, mats);
  return { spine: parts.spine, landingLamps, bellyBeacon };
}

// The landing lamps come up as the ship lifts and lands, stay half up in flight and rest dim on the
// berth; the beacon blinks while it flies and rests dim on the berth.
export function motion(t, parts, drive = {}) {
  const flight = drive.flight ?? 0;
  const near = ['lift', 'land', 'drop'].includes(drive.phase);
  for (const sprite of parts.landingLamps ?? []) {
    const { size, opacity } = sprite.userData.rest;
    const on = near ? 1 : flight > 0 ? 0.3 : 0;
    sprite.material.opacity = opacity + (0.95 - opacity) * on;
    sprite.scale.setScalar(size + 1.1 * on);
  }
  if (parts.bellyBeacon) {
    const blink = flight > 0 ? (Math.sin(t * TAU * 0.8) > 0.55 ? 1 : 0.12) : 0.25;
    parts.bellyBeacon.material.opacity = blink;
    parts.bellyBeacon.scale.setScalar(blink > 0.5 ? 0.8 : 0.5);
  }
}
