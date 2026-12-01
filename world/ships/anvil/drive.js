// Anvil's drive and gear, outside (refs/anvil/board.md, frames 01, 07, 09, 10, 12 to 16, 39 to 42).
//
// The two engine pods at the beam's tips, each turning on its pivot (on end, intake up, to rest and
// lift; level, intake forward, to fly): a round nacelle in its panels, the intake's rounded lip, a
// black spinner and fan in the duct that turn as the drive spools, a scooped side intake low on
// the face that looks forward while the pod stands on end (frame 12), the nozzle at its foot and
// the plume out of it, the pivot collar in the accent colour round the shaft on its inboard face,
// and a fixed fairing over the beam's tip where it meets the pod. A nav lamp on each pod's outer
// face, red to port (+x), green to starboard, and BEWARE OF BLAST lettered under it.
//
// The landing gear, low as the plan stands her: a nose leg under the flight deck and a main leg in
// each sponson, each an oleo (a grey casing over a bright piston) on twin wheels, with its torque
// links and the drag brace raked back into its bay. Each folds into its bay as she lifts (leg from
// stock.js); the bay's doors, edged red (frame 13), hang open beside the leg while it is out and
// close once it is in. And the ground wash, the ring of blown dust under her as she leaves the deck
// and meets it again.
//
// In the hull's coordinates (plan.js: POD, GEAR, BEAM, SPONSON). Each pod is built along its own z,
// intake forward, about its pivot, as the port pod; the starboard one is its mirror.
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { nav } from '../../../storyboard/shipkit.js';
import { hinge, leg } from '../stock.js';
import { legs } from '../hullglb.js';
import { POD, GEAR, BEAM, SPONSON, sectionAt } from './plan.js';
import { bin, quad, cube, rod, mesh, unit, painted, hash, FACE } from './kit.js';

const TAU = Math.PI * 2;
const PLUME = '#BFDFFF';
const HOT = new THREE.Color('#D8ECFF');
const COLD = new THREE.Color('#121516');
const RED = '#B0261E';
const INK = '#1E2220';
const clamp = (v) => Math.min(1, Math.max(0, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

///////////////
// Shapes
///////////////

// One triangle into `into`, facing `facing`, its corners' normals given.
function tri(into, points, facing, normals) {
  const n = unit(cross3(sub3(points[1], points[0]), sub3(points[2], points[0])));
  const order = dot3(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
  for (const k of order) {
    into.position.push(...points[k]);
    into.normal.push(...normals[k]);
    into.uv.push(0.5, 0.5);
  }
}

// A surface of revolution into `into`: `profile` is [[r, a], ...], a along the axis, walked so the
// surface faces to the right of the walk (fore to aft along the outside faces out; a duct walked
// toward its mouth faces in). `sides` round, smooth normals. `at` and `scale` place and stretch the
// round across the axis; `axis` 'z' (the default) or 'x'. Its uv runs round (u) and along (v, from
// `span`[0] to `span`[1] of a).
function lathe(into, profile, sides, { at = [0, 0], scale = [1, 1], axis = 'z', span = null } = {}) {
  const seg = profile.slice(1).map(([r1, a1], i) => {
    const [r0, a0] = profile[i];
    const l = Math.hypot(r1 - r0, a1 - a0) || 1;
    return [-(a1 - a0) / l, (r1 - r0) / l];
  });
  const normalAt = (i) => {
    const [a, b] = [seg[Math.max(0, i - 1)], seg[Math.min(seg.length - 1, i)]];
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1;
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  };
  const place = (x, y, a) => (axis === 'x' ? [a, x, y] : [x, y, a]);
  const point = (r, a, t) => place(at[0] + scale[0] * r * Math.cos(t), at[1] + scale[1] * r * Math.sin(t), a);
  const normal = ([nr, na], t) => unit(place((nr * Math.cos(t)) / scale[0], (nr * Math.sin(t)) / scale[1], na));
  const [lo, hi] = span ?? [Math.min(...profile.map(([, a]) => a)), Math.max(...profile.map(([, a]) => a))];
  const v = (a) => (a - lo) / (hi - lo || 1);
  for (let i = 0; i < profile.length - 1; i += 1) {
    const [[r0, a0], [r1, a1]] = [profile[i], profile[i + 1]];
    const [n0, n1] = [normalAt(i), normalAt(i + 1)];
    for (let k = 0; k < sides; k += 1) {
      const [t0, t1] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
      const corners = [point(r0, a0, t0), point(r1, a1, t0), point(r1, a1, t1), point(r0, a0, t1)];
      const normals = [normal(n0, t0), normal(n1, t0), normal(n1, t1), normal(n0, t1)];
      const facing = normal(seg[i], (t0 + t1) / 2);
      if (r0 === 0) tri(into, [corners[0], corners[1], corners[2]], facing, [normals[0], normals[1], normals[2]]);
      else if (r1 === 0) tri(into, [corners[0], corners[1], corners[3]], facing, [normals[0], normals[1], normals[3]]);
      else quad(into, corners, facing, [[k / sides, v(a0)], [k / sides, v(a1)], [(k + 1) / sides, v(a1)], [(k + 1) / sides, v(a0)]], normals);
    }
  }
}

// A heap turned to its mirror across x = 0: the starboard pod from the port one.
function mirror(into) {
  const { position: p, normal: n, uv } = into;
  for (let i = 0; i < p.length; i += 3) {
    p[i] = -p[i];
    n[i] = -n[i];
  }
  for (let i = 0; i < p.length; i += 9) {
    for (const list of [p, n]) for (let d = 0; d < 3; d += 1) [list[i + 3 + d], list[i + 6 + d]] = [list[i + 6 + d], list[i + 3 + d]];
    const j = (i / 3) * 2;
    for (let d = 0; d < 2; d += 1) [uv[j + 2 + d], uv[j + 4 + d]] = [uv[j + 4 + d], uv[j + 2 + d]];
  }
  return into;
}

// The points of `into` from point `from` on, sheared along z by `s` for each unit of y above `y0`
// (z += s * (y - y0)), their normals turned to match: a round cut on the slant.
function shear(into, from, s, y0) {
  const { position: p, normal: n } = into;
  for (let i = from * 3; i < p.length; i += 3) {
    p[i + 2] += s * (p[i + 1] - y0);
    const turned = unit([n[i], n[i + 1] - s * n[i + 2], n[i + 2]]);
    for (let d = 0; d < 3; d += 1) n[i + d] = turned[d];
  }
}

// The heaps as meshes on `parent`, named `<prefix>-<name>`, mirrored first for the starboard side.
function made(parent, bins, mats, side, prefix) {
  const out = {};
  for (const [name, into] of Object.entries(bins)) out[name] = mesh(parent, side < 0 ? mirror(into) : into, mats[name], `${prefix}-${name}`);
  return out;
}

///////////////
// Paint
///////////////

// The nacelle's skin, laid round it (u, from its outer face) and along it (v, nozzle 0 to intake
// 1): the hull's paint in panels, their seams and rivet rows, two access doors with latches on the
// outer face, a louvre on the inboard face, streaks, and soot darkening toward the nozzle.
function nacelleSkin(hull) {
  const base = `#${hull.color.getHexString()}`;
  return painted((pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    const soot = pen.createLinearGradient(0, h, 0, h * 0.55);
    soot.addColorStop(0, 'rgba(24, 24, 22, 0.6)');
    soot.addColorStop(1, 'rgba(24, 24, 22, 0)');
    pen.fillStyle = soot;
    pen.fillRect(0, h * 0.55, w, h * 0.45);
    pen.strokeStyle = 'rgba(28, 32, 30, 0.6)';
    pen.lineWidth = 2;
    for (const v of [0.93, 0.72, 0.5, 0.31, 0.14]) {
      pen.beginPath();
      pen.moveTo(0, h * (1 - v));
      pen.lineTo(w, h * (1 - v));
      pen.stroke();
      pen.fillStyle = 'rgba(28, 32, 30, 0.35)';
      for (let x = 4; x < w; x += 9) pen.fillRect(x, h * (1 - v) + 4, 2, 2);
    }
    for (const u of [0.18, 0.43, 0.68, 0.9]) {
      pen.beginPath();
      pen.moveTo(w * u, h * (1 - 0.93));
      pen.lineTo(w * u, h * (1 - 0.14));
      pen.stroke();
    }
    pen.lineWidth = 3;
    for (const [u0, u1, v0, v1] of [[0.94, 1.06, 0.52, 0.7], [0.95, 1.05, 0.33, 0.48]]) {
      for (const shift of [0, -1]) {
        const x0 = w * (u0 + shift);
        pen.strokeRect(x0, h * (1 - v1), w * (u1 - u0), h * (v1 - v0));
        pen.fillStyle = INK;
        for (const k of [0.3, 0.7]) pen.fillRect(x0 + w * (u1 - u0) * k - 5, h * (1 - v0) - 9, 10, 4);
      }
    }
    pen.fillStyle = 'rgba(20, 22, 20, 0.8)';
    for (let k = 0; k < 6; k += 1) pen.fillRect(w * 0.47, h * (1 - 0.66) + k * 7, w * 0.06, 3);
    for (let i = 0; i < 26; i += 1) {
      pen.fillStyle = `rgba(30, 32, 26, ${0.05 + 0.08 * hash(i * 1.3)})`;
      pen.fillRect(w * hash(i * 3.1 + 0.4), h * (0.15 + 0.7 * hash(i * 5.7 + 0.2)), 3 + 5 * hash(i * 2.2), 20 + 60 * hash(i * 7.9));
    }
  }, [512, 512], { color: '#FFFFFF', rough: hull.roughness, metal: hull.metalness });
}

// BEWARE OF BLAST in dark stencil capitals inside a thin frame, fitted to its plate.
function blastStencil() {
  return painted((pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = INK;
    pen.lineWidth = 5;
    pen.strokeRect(6, 6, w - 12, h - 12);
    let size = h * 0.56;
    pen.font = `700 ${Math.round(size)}px ${FACE}`;
    const wide = pen.measureText('BEWARE OF BLAST').width;
    if (wide > w - 48) size *= (w - 48) / wide;
    pen.fillStyle = INK;
    pen.font = `700 ${Math.round(size)}px ${FACE}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText('BEWARE OF BLAST', w / 2, h / 2 + 2);
  }, [512, 112], { color: '#FFFFFF', rough: 0.8, metal: 0.05, alpha: true });
}

// The drive's own materials, smooth-shaded, from the ship's paint.
function materials(m) {
  const soft = (material) => {
    const copy = material.clone();
    copy.flatShading = false;
    return copy;
  };
  return {
    skin: nacelleSkin(m.hull),
    hull: soft(m.hull),
    plate: soft(m.plate),
    accent: soft(m.accent),
    dark: std('#2C2E2D', { rough: 0.5, metal: 0.45, flat: false }),
    black: std('#121414', { rough: 0.42, metal: 0.25, flat: false }),
    stencil: blastStencil(),
    casing: std('#9A9E98', { rough: 0.45, metal: 0.35, flat: false }),
    chrome: std('#E4E8E8', { rough: 0.18, metal: 0.55, flat: false }),
    tyre: std('#2E3031', { rough: 0.82, metal: 0, flat: false }),
    hub: std('#B4B8B4', { rough: 0.45, metal: 0.35, flat: false }),
    well: std('#4A4E4A', { rough: 0.8, metal: 0.1 }),
    red: std(RED, { rough: 0.6, metal: 0.05 }),
  };
}

///////////////
// The pods
///////////////

// Along the pod's own z (intake +z, nozzle -z), [radius, z] at each station of each piece, walked so
// each faces out (lathe).
const LIP = [[0.79, 1.0], [0.81, 1.36], [0.9, 1.5], [0.98, 1.42], [0.97, 1.24]];
const BODY = [[0.97, 1.24], [0.97, 0.7], [0.95, -0.2], [0.92, -1.0], [0.84, -1.7], [0.72, -2.2], [0.66, -2.42]];
const NOZZLE = [[0.66, -2.42], [0.63, -2.58], [0.57, -2.7], [0.51, -2.62], [0.49, -2.42]];
const SPINNER = [[0, 1.76], [0.15, 1.7], [0.26, 1.54], [0.31, 1.3], [0.32, 1.08]];  // a black dome standing proud of the lip (frame 12)
const FAN = { z: 1.12, root: 0.17, tip: 0.77, blades: 12 };
const SCOOP = {
  at: [0, -0.93],                                                                // its middle, under the pod's axis (it faces forward on end)
  scale: [1.3, 1],                                                               // wider than deep
  duct: [[0.2, 0.5], [0.24, 0.72]],                                              // the dark duct inside the mouth
  mouth: [[0.24, 0.72], [0.3, 0.82], [0.37, 0.76]],                              // its rounded lip
  body: [[0.37, 0.76], [0.37, 0.4], [0.3, -0.15], [0.16, -0.5], [0.04, -0.62]],  // faired aft into the nacelle
  slant: 0.6,                                                                    // the mouth cut on the slant, open toward the outer side
};
const COLLAR = [[0.52, -0.8], [0.52, -1.0], [0.3, -1.02]];  // [radius, x] about the pivot, on the inboard face
const STENCIL = { z: -1.15, r: 0.912, w: 0.6, h: 0.13, lean: Math.atan2(0.08, 0.7) };

// One pod on its pivot at `side` (1 port, -1 starboard). Returns { pod, fan, plume, light, core, hot, side }.
// A pod from the model: its node on end at rest, its fan; the plume, the core, the glow, the nav
// lamp's glow and the stencil hung in a group turned to the level frame, as today's pod has them.
function modelPod(made, mats, side) {
  const name = side > 0 ? 'port' : 'starboard';
  const node = made.nodes['pod_' + name];
  const fan = made.nodes['fan_' + name];
  const pivot = new THREE.Group();
  pivot.name = `anvil-pod-${name}`;
  pivot.rotation.x = POD.up;
  node.add(pivot);
  const hot = new THREE.Mesh(new THREE.CircleGeometry(0.49, 24), basic(COLD.clone(), { fog: false }));
  hot.position.set(0, 0, NOZZLE[NOZZLE.length - 1][1] - 0.03);
  hot.rotation.y = Math.PI;
  hot.name = `${pivot.name}-throat`;
  pivot.add(hot);
  const exit = NOZZLE[2][1];
  const cone = (r, long, opacity) => {
    const shape = new THREE.Mesh(new THREE.CylinderGeometry(0.04, r, long, 12, 1, true), basic(PLUME, { additive: true, opacity, fog: false, side: THREE.DoubleSide }));
    shape.geometry.translate(0, long / 2, 0);
    shape.rotation.x = -Math.PI / 2;
    shape.position.set(0, 0, exit);
    pivot.add(shape);
    return shape;
  };
  const plume = cone(0.52, 3.2, 0.38);
  const core = cone(0.3, 2.0, 0.7);
  const light = glow(pivot, PLUME, 2.4, 0, 0, exit - 0.35, 0);
  glow(pivot, side > 0 ? '#FF4B3E' : '#52FF8A', 1.1, side * (POD.r + 0.02), 0, 0.4, 0.9);   // as nav() lights today's pod
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(STENCIL.w, STENCIL.h), mats.stencil);
  const normal = new THREE.Vector3(side * Math.cos(STENCIL.lean), 0, -Math.sin(STENCIL.lean));
  const up = new THREE.Vector3(side * Math.sin(STENCIL.lean), 0, Math.cos(STENCIL.lean));
  plate.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(normal), up, normal));
  plate.position.set(side * (STENCIL.r + 0.012), 0, STENCIL.z);
  plate.name = `${pivot.name}-stencil`;
  pivot.add(plate);
  return { pod: node, fan, plume, light, core, hot, side, model: true };
}

function pod(g, mats, side) {
  const pivot = hinge(g, side * POD.x, POD.y, POD.z);
  pivot.name = `anvil-pod-${side > 0 ? 'port' : 'starboard'}`;
  const bins = { skin: bin(), hull: bin(), plate: bin(), accent: bin(), dark: bin() };
  lathe(bins.skin, BODY, 16, { span: [BODY[BODY.length - 1][1], BODY[0][1]] });
  lathe(bins.plate, LIP, 16);
  lathe(bins.dark, NOZZLE, 16);
  lathe(bins.dark, [[0, FAN.z - 0.12], [0.79, FAN.z - 0.12]], 16);
  for (const [into, profile] of [[bins.plate, SCOOP.mouth], [bins.hull, SCOOP.body], [bins.dark, SCOOP.duct], [bins.dark, [[0, 0.46], [0.2, 0.5]]]]) {
    const from = into.position.length / 3;
    lathe(into, profile, 12, SCOOP);
    shear(into, from, SCOOP.slant, SCOOP.at[1]);
  }
  lathe(bins.dark, COLLAR, 14, { axis: 'x' });
  cube(bins.plate, 0.04, 0.06, 1.2, 0.965, 0, -0.55);                             // a strake down the outer face
  for (const z of [0.35, -1.2]) cube(bins.plate, 0.05, 0.22, 0.14, -0.93, 0, z);  // latch fairings on the inboard face
  made(pivot, bins, mats, side, pivot.name);

  // The fan and its spinner, turning together in the duct.
  const fan = new THREE.Group();
  fan.name = `${pivot.name}-fan`;
  pivot.add(fan);
  const blades = bin();
  for (let k = 0; k < FAN.blades; k += 1) {
    const t = (k / FAN.blades) * TAU;
    const at = (r, dt, dz) => [r * Math.cos(t + dt), r * Math.sin(t + dt), FAN.z + dz];
    const points = [at(FAN.root, -0.2, 0.05), at(FAN.tip, -0.07, 0.02), at(FAN.tip, 0.07, -0.02), at(FAN.root, 0.2, -0.05)];
    const face = unit(cross3(sub3(points[1], points[0]), sub3(points[3], points[0])));
    quad(blades, points, face);
    quad(blades, points, face.map((v) => -v));
  }
  lathe(blades, SPINNER, 12);
  made(fan, { black: blades }, mats, side, fan.name);

  // The nozzle's throat, dark while she is parked and lit as the drive runs.
  const hot = new THREE.Mesh(new THREE.CircleGeometry(0.49, 16), basic(COLD.clone(), { fog: false }));
  hot.position.set(0, 0, NOZZLE[NOZZLE.length - 1][1] - 0.02);
  hot.rotation.y = Math.PI;
  hot.name = `${pivot.name}-throat`;
  pivot.add(hot);

  // The plume: a bright core in a fainter sheath, each a cone whose wide end sits on the nozzle and
  // which grows aft from there; and a glow over the nozzle.
  const exit = NOZZLE[2][1];
  const cone = (r, long, opacity) => {
    const shape = new THREE.Mesh(new THREE.CylinderGeometry(0.04, r, long, 12, 1, true), basic(PLUME, { additive: true, opacity, fog: false, side: THREE.DoubleSide }));
    shape.geometry.translate(0, long / 2, 0);
    shape.rotation.x = -Math.PI / 2;
    shape.position.set(0, 0, exit);
    pivot.add(shape);
    return shape;
  };
  const plume = cone(0.52, 3.2, 0.38);
  const core = cone(0.3, 2.0, 0.7);
  const light = glow(pivot, PLUME, 2.4, 0, 0, exit - 0.35, 0);

  // The nav lamp on the outer face, and BEWARE OF BLAST under it, read across the pod as it stands.
  nav(pivot, side * (POD.r + 0.02), 0, 0.4, side > 0 ? '#FF4B3E' : '#52FF8A');
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(STENCIL.w, STENCIL.h), mats.stencil);
  const normal = new THREE.Vector3(side * Math.cos(STENCIL.lean), 0, -Math.sin(STENCIL.lean));
  const up = new THREE.Vector3(side * Math.sin(STENCIL.lean), 0, Math.cos(STENCIL.lean));
  plate.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(up.clone().cross(normal), up, normal));
  plate.position.set(side * (STENCIL.r + 0.012), 0, STENCIL.z);
  plate.name = `${pivot.name}-stencil`;
  pivot.add(plate);

  return { pod: pivot, fan, plume, light, core, hot, side };
}

// The fairing over the beam's tip where it meets the pod at `side`: a rounded cap along the chord,
// fixed to the beam while the pod turns beside it.
function tipFairing(into, side) {
  const [z0, z1] = [BEAM.z[0] - 0.05, BEAM.z[1] + 0.05];
  const profile = [[0, z1 + 0.12], [0.17, z1 + 0.06], [0.26, z1 - 0.12], [0.26, z0 + 0.12], [0.17, z0 - 0.06], [0, z0 - 0.12]];
  lathe(into, profile, 8, { at: [side * (BEAM.tip - 0.1), POD.y], scale: [0.85, 1] });
}

///////////////
// The gear
///////////////

const WHEEL = { r: GEAR.wheel, half: 0.085, hub: 0.2, gap: 0.2 };

const BAY = { fore: 0.55, aft: 1.0, half: 0.3 };  // each bay from its leg: how far ahead and aft it runs, and its half width

// A tyre about its axle across x at height y and z, its middle at x, its hub on the face toward
// `out` (1 +x, -1 -x): a flat light wheel disc and the dark axle nut proud of it (frames 13, 15).
function wheel(bins, x, y, z, out) {
  const { r, half, hub } = WHEEL;
  const tread = [[hub, x + half], [r, x + half * 0.55], [r, x - half * 0.55], [hub, x - half]];
  lathe(bins.tyre, tread, 12, { axis: 'x', at: [y, z] });
  const face = x + out * (half + 0.004);
  const outward = (profile) => (out > 0 ? profile : profile.slice().reverse());
  lathe(bins.hub, outward([[0, face], [hub, face]]), 10, { axis: 'x', at: [y, z] });
  lathe(bins.dark, outward([[0, face + 0.03 * out], [0.065, face + 0.012 * out]]), 10, { axis: 'x', at: [y, z] });
}

// A leg at [x, z] standing on the deck and rising into its bay in the belly at `top`: twin wheels on
// an axle at [x, z], carried on a trailing arm from the foot of the oleo ahead of them, so the bright
// piston stands clear of the tyres (frames 13, 15); the grey casing over it into the bay, the torque
// links on its front, the drag brace raked aft up into the bay. Marked as landing gear (leg), folding
// aft and up to `into`, the middle of its bay.
function strut(g, mats, [x, z], top, into) {
  const group = leg(g, into);
  group.name = `anvil-gear-${z > 0 ? 'nose' : x > 0 ? 'port' : 'starboard'}`;
  const bins = { tyre: bin(), hub: bin(), casing: bin(), chrome: bin(), dark: bin() };
  const axle = WHEEL.r;
  for (const out of [-1, 1]) wheel(bins, x + out * WHEEL.gap, axle, z, out);
  const zs = z + WHEEL.r + 0.07;                        // the oleo, ahead of the tyres
  const foot = axle - 0.08;                             // the piston's lower end, on the arm
  const sleeve = Math.max(foot + WHEEL.r + 0.02, top - 0.12);  // the casing's lower end
  rod(bins.dark, [x - WHEEL.gap + 0.08, axle, z], [x + WHEEL.gap - 0.08, axle, z], 0.035, 6);
  cube(bins.dark, 0.16, 0.08, 0.1, x, axle, z);
  rod(bins.dark, [x, axle, z], [x, foot, zs], 0.04, 6);
  cube(bins.dark, 0.13, 0.09, 0.12, x, foot, zs);
  rod(bins.chrome, [x, foot + 0.04, zs], [x, sleeve + 0.04, zs], 0.05, 10);
  rod(bins.casing, [x, sleeve, zs], [x, top + 0.12, zs], 0.078, 10);
  rod(bins.casing, [x, sleeve - 0.01, zs], [x, sleeve + 0.05, zs], 0.095, 10);
  // The torque links, a scissor on the front of the oleo.
  const elbow = [x, (foot + sleeve) / 2, zs + 0.14];
  rod(bins.dark, [x, sleeve + 0.02, zs + 0.06], elbow, 0.018, 6);
  rod(bins.dark, elbow, [x, foot + 0.03, zs + 0.06], 0.018, 6);
  // The drag brace, from the casing aft and up into the bay.
  rod(bins.dark, [x, sleeve + 0.03, zs - 0.05], [x, top + 0.08, zs - 0.5], 0.028, 6);
  made(group, bins, mats, 1, group.name);
  return group;
}

// A bay under the hull at `x`, from z0 to z1, its opening at height y0 aft to y1 fore and `half`
// across: its dark well, red edging, and two doors hinged along its long edges. Returns the doors,
// each { door, way }, `way` the side of the bay its hinge is on.
function bay(g, statics, mats, x, [z0, z1], [y0, y1], half) {
  const y = (z, drop) => y0 + ((y1 - y0) * (z - z0)) / (z1 - z0) - drop;
  const strip = (into, a, b, c, d, drop) => quad(into, [[a, y(b, drop), b], [c, y(b, drop), b], [c, y(d, drop), d], [a, y(d, drop), d]], [0, -1, 0]);
  strip(statics.well, x - half, z0, x + half, z1, 0.01);
  const e = 0.035;
  strip(statics.red, x - half - e, z0 - e, x + half + e, z0, 0.018);
  strip(statics.red, x - half - e, z1, x + half + e, z1 + e, 0.018);
  strip(statics.red, x - half - e, z0, x - half, z1, 0.018);
  strip(statics.red, x + half, z0, x + half + e, z1, 0.018);
  const slope = Math.atan2(y1 - y0, z1 - z0);
  const long = z1 - z0;
  const doors = [];
  for (const way of [-1, 1]) {
    const line = new THREE.Group();
    line.position.set(x + way * half, y((z0 + z1) / 2, 0.02), (z0 + z1) / 2);
    line.rotation.x = -slope;
    g.add(line);
    const door = new THREE.Group();
    door.name = `anvil-gear-door-${x.toFixed(1)}-${way > 0 ? 'a' : 'b'}`;
    line.add(door);
    const leaf = bin();
    cube(leaf, half - 0.01, 0.012, long - 0.02, -way * (half / 2), 0, 0);
    const edge = bin();
    cube(edge, 0.03, 0.014, long - 0.03, -way * (half - 0.03), -0.002, 0);
    for (const k of [-0.25, 0.25]) cube(edge, half - 0.06, 0.016, 0.025, -way * (half / 2), 0.012, k * long);
    mesh(door, leaf, mats.plate, `${door.name}-leaf`);
    mesh(door, edge, mats.red, `${door.name}-edge`);
    doors.push({ door, way });
  }
  return doors;
}

// The bay doors by how far the leg is out: open while it is out, shutting over the last of its
// travel in; `left` is how much of the leg is out, 1 down to 0 stowed.
const OPEN = Math.PI / 2 - 0.14;
function swing(doors, left) {
  const k = smooth(left / 0.25);
  for (const { door, way, model } of doors) door.rotation.z = way * OPEN * (model ? k - 1 : k);
}

///////////////
// The ground wash
///////////////

// A ring of blown dust seen from above: puffs scattered round between two radii.
function dust(seed) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const c = w / 2;
    for (let i = 0; i < 150; i += 1) {
      const a = TAU * hash(seed + i * 1.7);
      const r = c * (0.38 + 0.58 * hash(seed + i * 3.3));
      const s = c * (0.05 + 0.1 * hash(seed + i * 5.1));
      const [px, py] = [c + r * Math.cos(a), c + r * Math.sin(a)];
      const puff = pen.createRadialGradient(px, py, 0, px, py, s);
      puff.addColorStop(0, `rgba(196, 184, 160, ${0.25 + 0.3 * hash(seed + i * 7.7)})`);
      puff.addColorStop(1, 'rgba(196, 184, 160, 0)');
      pen.fillStyle = puff;
      pen.fillRect(px - s, py - s, s * 2, s * 2);
    }
  };
}
function washRing(g, inner, outer, seed, lift) {
  const material = basic('#FFFFFF', { opacity: 0, fog: false, side: THREE.DoubleSide, depthWrite: false });
  material.map = canvasTex(256, 256, dust(seed));
  const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 20, 1), material);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, lift, POD.z);
  ring.visible = false;
  g.add(ring);
  return ring;
}

///////////////
// Build
///////////////

export function drive(g, m, made = null) {
  const mats = materials(m);
  if (made) {
    const pods = [modelPod(made, mats, 1), modelPod(made, mats, -1)];
    const keel = (z) => sectionAt(z).keel[0];
    const [nx, nz] = GEAR.nose;
    const into = { gear_nose: [nx, keel(nz) + 0.12, nz + (BAY.fore - BAY.aft) / 2] };
    for (const [x, z] of GEAR.main) into[x > 0 ? 'gear_port' : 'gear_starboard'] = [x, SPONSON.low + 0.12, z + (BAY.fore - BAY.aft) / 2];
    const groups = legs(made, into);
    const doorsOf = (name) => [['a', 1], ['b', -1]].map(([k, way]) => ({ door: made.nodes[`bay_${name}_${k}`], way, model: true }));
    const gear = [{ leg: groups.gear_nose, doors: doorsOf('nose') }];
    for (const [x] of GEAR.main) {
      const name = x > 0 ? 'port' : 'starboard';
      gear.push({ leg: groups['gear_' + name], doors: doorsOf(name) });
    }
    const wash = washRing(g, 2.6, 9.5, 11, 0.04);
    const swirl = washRing(g, 4.2, 8.2, 29, 0.06);
    for (const { doors } of gear) swing(doors, 1);
    const parts = { pods, gear, wash, swirl };
    tilt(parts, POD.up);
    spool(parts, 0, 0);
    return parts;
  }
  const pods = [pod(g, mats, 1), pod(g, mats, -1)];

  const statics = { hull: bin(), well: bin(), red: bin() };
  for (const side of [-1, 1]) tipFairing(statics.hull, side);

  // The gear: the nose leg under the flight deck, a main leg in each sponson, each in its bay. Each
  // bay runs aft from just ahead of its leg, so its doors hang behind the leg as seen from ahead and
  // abeam (frames 13, 15, 16), and the leg folds aft and up into the middle of it.
  const keel = (z) => sectionAt(z).keel[0];
  const span = (z) => [z - BAY.aft, z + BAY.fore];
  const middle = (z) => z + (BAY.fore - BAY.aft) / 2;
  const [nx, nz] = GEAR.nose;
  const gear = [{
    leg: strut(g, mats, GEAR.nose, keel(nz), [nx, keel(nz) + 0.12, middle(nz)]),
    doors: bay(g, statics, mats, nx, span(nz), span(nz).map(keel), BAY.half),
  }];
  for (const spot of GEAR.main) {
    const [x, z] = spot;
    gear.push({
      leg: strut(g, mats, spot, SPONSON.low, [x, SPONSON.low + 0.12, middle(z)]),
      doors: bay(g, statics, mats, x, span(z), [SPONSON.low, SPONSON.low], BAY.half),
    });
  }
  for (const [name, into] of Object.entries(statics)) mesh(g, into, mats[name], `anvil-drive-${name}`);

  // The ground wash: two rings of dust under the ship, turning against each other, seen only as she
  // lifts and lands.
  const wash = washRing(g, 2.6, 9.5, 11, 0.04);
  const swirl = washRing(g, 4.2, 8.2, 29, 0.06);

  for (const { doors } of gear) swing(doors, 1);
  const parts = { pods, gear, wash, swirl };
  tilt(parts, POD.up);
  spool(parts, 0, 0);
  return parts;
}

// Both pods turned to `angle` about their pivots: POD.up on end, 0 level.
export function tilt(parts, angle) {
  for (const { pod: pivot, model } of parts?.pods ?? []) pivot.rotation.x = model ? angle - POD.up : angle;
}

// The pods' fans, nozzles and plumes at drive `level` 0 (dark and still, parked) to 1 (full),
// turning with time t; `wash` 0 to 1 is how much dust they blow off the deck below. The gear's bay
// doors follow their legs as the engine folds them (index.js setGear).
export function spool(parts, level, t, wash = 0) {
  const k = clamp(level);
  const on = k > 0.02;
  const dt = parts ? Math.min(0.1, Math.max(0, t - (parts.spunAt ?? t))) : 0;
  if (parts) parts.spunAt = t;
  for (const { fan, plume, core, light, hot, side = 1, model } of parts?.pods ?? []) {
    const axis = model ? 'y' : 'z';
    fan.rotation[axis] = (fan.rotation[axis] + side * 40 * k * dt) % (Math.PI * 2);
    plume.visible = on;
    plume.material.opacity = 0.32 * k;
    plume.scale.set(0.8 + 0.2 * k, 0.25 + 0.85 * k, 0.8 + 0.2 * k);
    if (core) {
      core.visible = on;
      core.material.opacity = 0.65 * k;
      core.scale.set(1, 0.3 + 0.9 * k, 1);
    }
    light.visible = on;
    light.material.opacity = 0.85 * k;
    light.scale.setScalar(1.4 + 1.6 * k);
    hot?.material.color.copy(COLD).lerp(HOT, smooth(k * 1.4));
  }
  const w = clamp(wash);
  for (const [ring, turn, grow] of [[parts?.wash, 0.25, 0.1], [parts?.swirl, -0.5, 0.06]]) {
    if (!ring) continue;
    ring.visible = w > 0.02;
    ring.material.opacity = 0.7 * w;
    ring.rotation.z = t * turn;
    ring.scale.setScalar(ring.visible ? 1 + grow * (1 - w) : 1);
  }
  for (const { leg: group, doors } of parts?.gear ?? []) swing(doors, group.visible ? group.scale.y : 0);
}
