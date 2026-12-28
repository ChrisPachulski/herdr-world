// The stern loader, in its lowered pose about the sill hinge. The flat landing carries the
// hold's deck out under the tail and breaks into a sloping, ribbed tread at the crank. Outside,
// two telescoping rams and their vents follow the door. Inside, the same ramp skin closes the
// opening while the raised door is hidden by the hull.
import { THREE, basic, canvasTex, std } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { hinge } from '../stock.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, DECK, FIT, HOLD, RAMS, RAMP, STERN, rampTurn } from './plan.js';
import { bin, block, cube, grime, hash, mesh, painted, quad, surfaces, unit, wallPlate } from './kit.js';

export const AREAS = PLAN_AREAS.ramp;
export const DOORWAYS = PLAN_DOORWAYS.ramp;

const AFT = STERN.z;
const JAMB = STERN.half;
const LINTEL = STERN.lintel - DECK;
const WIDE = JAMB - 0.022;
const KERB = WIDE - 0.08;
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const UP = [0, Math.cos(RAMP.tilt), -Math.sin(RAMP.tilt)];
const DOWN = [0, -Math.sin(RAMP.tilt), -Math.cos(RAMP.tilt)];
const LAND_AXES = [X, Y, [0, 0, -1]];
const SLOPE_AXES = [X, UP, DOWN];
const stage = (d, lift = 0, x = 0) => [x, lift, -d];
const slope = (d, lift = 0, x = 0) => [x, DOWN[1] * d + UP[1] * lift, -RAMP.flap + DOWN[2] * d + UP[2] * lift];

function batches(parent, prefix, materials, fill) {
  const bins = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  fill(bins);
  for (const [name, heap] of Object.entries(bins)) mesh(parent, heap, materials[name], `${prefix}-${name}`);
}

// A box with a wide, truly round edge, for the parts an eye comes close to.
function soft(into, c, axes, half, radius, steps = 2) {
  const { position, normal } = roundedBox(half[0] * 2, half[1] * 2, half[2] * 2, radius, steps).attributes;
  const [u, v, w] = axes;
  const turned = (a, i) => [0, 1, 2].map((d) => a.getX(i) * u[d] + a.getY(i) * v[d] + a.getZ(i) * w[d]);
  const mirrored = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).dot(new THREE.Vector3(...w)) < 0;
  for (let i = 0; i < position.count; i += 3) {
    for (const k of mirrored ? [i, i + 2, i + 1] : [i, i + 1, i + 2]) {
      into.position.push(...turned(position, k).map((x, d) => x + c[d]));
      into.normal.push(...turned(normal, k));
      into.uv.push(0.5 + position.getX(k) / (2 * half[0]), 0.5 + position.getY(k) / (2 * half[1]));
    }
  }
}
const softCube = (into, w, h, d, x, y, z, radius, steps) => soft(into, [x, y, z], [X, Y, Z], [w / 2, h / 2, d / 2], radius, steps);

let loaderMaterials;
function loaderLooks() {
  if (loaderMaterials) return loaderMaterials;
  const rubbed = (colour, seed) => painted((pen, w, h) => {
    wallPlate(pen, w, h, colour);
    for (let i = 0; i < 330; i += 1) {
      const x = w * hash(seed + i * 3.17);
      const y = h * hash(seed + i * 5.27);
      pen.fillStyle = i % 3 ? 'rgba(19,20,20,0.21)' : 'rgba(207,198,179,0.26)';
      pen.fillRect(x, y, 1 + 8 * hash(seed + i * 7.71), 0.6 + hash(seed + i * 9.13));
    }
    grime(pen, w, h, 0, 24, seed);
  }, [192, 192], { rough: 0.76, metal: 0.28, bump: 0.008, metre: true });
  const rim = rubbed('#77736A', 86);
  // Plain metal, worn and lit as the painted plate is, with a photographed grain of its own.
  const grained = (material, how) => wear(material, { ...rim.userData.wearWith, ...how });
  const cast = { set: 'steel', setScale: 0.8, setStrength: [0.8, 1.2, 0.8], grime: 0.45 };
  const drawn = { set: 'metal', setScale: 0.4, setStrength: [1, 1.4, 0.9], mirror: 0.5 };
  const alloy = (colour, metal, how, rough = 0.67) => grained(std(colour, { rough, metal, flat: false }), how);
  loaderMaterials = {
    deck: grained(rubbed('#595750', 59), { set: 'plate', setScale: 0.7, setStrength: [0.7, 1.5, 0.8], chips: 0.02 }),
    rim,
    cast: alloy('#77736A', 0.28, cast),
    rail: painted((pen, w, h) => {
      wallPlate(pen, w, h, '#706C63');
      const head = pen.createRadialGradient(w * 0.48, h * 0.46, 1, w * 0.53, h * 0.51, w * 0.29);
      head.addColorStop(0, '#B5AFA0');
      head.addColorStop(0.47, '#77756B');
      head.addColorStop(0.79, '#34332E');
      head.addColorStop(1, 'rgba(38,37,33,0)');
      pen.fillStyle = head;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#47453C';
      pen.fillRect(w * 0.41, h * 0.49, w * 0.15, Math.max(1, h * 0.008));
    }, [64, 128], { rough: 0.72, metal: 0.31, bump: 0.008 }),
    skin: rubbed('#606264', 104),
    dark: alloy('#393A39', 0.24, cast),
    bar: alloy('#53534F', 0.31, { ...cast, chips: 0.03 }),
    edge: alloy('#88857A', 0.30, drawn),
    brass: alloy('#847256', 0.45, drawn),
    steel: alloy('#9C9F9D', 0.48, { ...drawn, grime: 0.25 }, 0.29),
    lens: basic('#E9C79A'),
    shade: alloy('#676154', 0.26, { ...cast, fill: 8 }, 0.78),
  };
  return loaderMaterials;
}

// A shallow rounded rib. Its ends taper in both plan and section, and its crown catches light
// across the whole tread. The low ramps between ribs stay clear of the walker's step.
function roundedBar(into, at, axes, d, half, wide, high) {
  const outline = (w, r, lift, bevel) => [
    [-w, -r + bevel], [-w + bevel, -r], [w - bevel, -r], [w, -r + bevel],
    [w, r - bevel], [w - bevel, r], [-w + bevel, r], [-w, r - bevel],
  ].map(([x, z]) => at(d + z, lift, x));
  const rings = [
    outline(half, wide / 2, 0.001, 0.014),
    outline(half - 0.004, wide / 2 - 0.003, high * 0.65, 0.012),
    outline(half - 0.014, wide / 2 - 0.011, high, 0.009),
  ];
  const rise = [0, 0.6, 3];
  const normal = (x, z) => axes[0].map((v, i) => x * v + z * axes[2][i]);
  const normals = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
  const upper = rings[2];
  for (let i = 0; i < upper.length; i += 1) {
    const j = (i + 1) % upper.length;
    const out = unit(normal(...normals[i]));
    const [foot, waist, crown] = rise.map((r) => unit(out.map((n, d) => n + r * axes[1][d])));
    quad(into, [rings[0][i], rings[0][j], rings[1][j], rings[1][i]], out, undefined, [foot, foot, waist, waist]);
    quad(into, [rings[1][i], rings[1][j], upper[j], upper[i]], waist, undefined, [waist, waist, crown, crown]);
  }
  for (const ids of [[0, 3, 4, 7], [0, 1, 2, 3], [7, 4, 5, 6]]) {
    quad(into, ids.map((i) => upper[i]), axes[1]);
  }
}

// A sloping upper face and a rubbed bevel on the kerb, with a recessed row of marker lamps in
// the outer face. Low bolt heads break up the rail between the lamps.
function kerbs(into, at, axes, from, to, lamps) {
  const [across, up] = axes;
  const len = to - from;
  for (const side of [-1, 1]) {
    const outer = side * WIDE;
    const inner = side * (KERB - 0.075);
    const crest = side * (WIDE - 0.024);
    const inset = side * (KERB - 0.054);
    const normal = across.map((n) => n * side);
    // The light rolls over the kerb: its two slopes and its crest share their normals where they meet.
    const lean = (out) => unit(up.map((n, d) => n + normal[d] * out));
    const [inward, turnIn, turnOut, outward] = [-1.1, -0.45, 0.45, 0.96].map(lean);
    block(into.rim, at((from + to) / 2, 0.032, (outer + inner) / 2), axes, [(WIDE - Math.abs(inner)) / 2, 0.036, len / 2], ['-v', '+v']);
    quad(into.rim, [at(from, 0.068, inner), at(to, 0.068, inner), at(to, 0.091, inset), at(from, 0.091, inset)], up, undefined, [inward, inward, turnIn, turnIn]);
    quad(into.rail, [at(from, 0.091, inset), at(to, 0.091, inset), at(to, 0.091, crest), at(from, 0.091, crest)], up,
      [[0, 0], [0, len / 0.2], [1, len / 0.2], [1, 0]], [turnIn, turnIn, turnOut, turnOut]);
    quad(into.edge, [at(from, 0.091, crest), at(to, 0.091, crest), at(to, 0.068, outer), at(from, 0.068, outer)], normal, undefined, [turnOut, turnOut, outward, outward]);
    quad(into.rim, [at(from, 0.068, inner), at(from, 0.091, inset), at(from, 0.091, crest), at(from, 0.068, outer)], axes[2].map((n) => -n));
    quad(into.rim, [at(to, 0.068, outer), at(to, 0.091, crest), at(to, 0.091, inset), at(to, 0.068, inner)], axes[2]);
    for (const d of lamps) {
      block(into.dark, at(d, 0.018, outer + side * 0.004), axes, [0.012, 0.034, 0.077], [side > 0 ? '-u' : '+u', '-v']);
      const x = outer + side * 0.017;
      quad(into.lens, [at(d - 0.054, -0.002, x), at(d + 0.054, -0.002, x), at(d + 0.054, 0.031, x), at(d - 0.054, 0.031, x)], normal);
    }
  }
}

function platform(into) {
  // Keep the surface level over the hinge. The broad scraped nose and double seam mark the
  // break between the landing and the tread when seen from below.
  block(into.deck, stage(RAMP.flap / 2, -RAMP.thick / 2), LAND_AXES, [WIDE, RAMP.thick / 2, RAMP.flap / 2], ['-v']);
  block(into.skin, stage(RAMP.flap / 2, -RAMP.thick - 0.034), LAND_AXES, [WIDE - 0.075, 0.034, RAMP.flap / 2 - 0.025], ['+v']);
  block(into.rim, stage(RAMP.flap - 0.055, -0.031), LAND_AXES, [WIDE, 0.053, 0.045], ['+u', '-u']);
  block(into.dark, stage(RAMP.flap - 0.102, 0.002), LAND_AXES, [WIDE - 0.1, 0.004, 0.013], ['-v']);
  for (const y of [-0.126, -0.088]) block(into.edge, stage(RAMP.flap - 0.067, y), LAND_AXES, [WIDE - 0.072, 0.011, 0.055], ['+v']);
  for (const d of [0.18, 0.73]) block(into.dark, stage(d, -RAMP.thick - 0.072), LAND_AXES, [WIDE - 0.13, 0.006, 0.029], ['+v']);
  kerbs(into, stage, LAND_AXES, 0.08, RAMP.flap - 0.03, [0.29, 0.63]);
}

function loadingRamp(into) {
  const toe = RAMP.tread - 0.32;
  block(into.deck, slope(toe / 2, -RAMP.thick / 2), SLOPE_AXES, [WIDE, RAMP.thick / 2, toe / 2], ['-v', '+w']);
  block(into.skin, slope(RAMP.tread / 2, -RAMP.thick / 2), SLOPE_AXES, [WIDE, RAMP.thick / 2, RAMP.tread / 2], ['+v', '+w', '+u', '-u']);
  for (let i = 0; i < 12; i += 1) roundedBar(into.bar, slope, SLOPE_AXES, 0.15 + i * 0.205, KERB - 0.135, 0.071, 0.029);
  for (const d of [0.52, 1.32, 2.13]) {
    block(into.rim, slope(d, -RAMP.thick - 0.017), SLOPE_AXES, [KERB - 0.08, 0.02, 0.032], ['+v']);
  }
  kerbs(into, slope, SLOPE_AXES, 0.015, toe, [0.24, 0.71, 1.18, 1.65, 2.12, 2.52]);

  // The skid plate drops the last few centimetres to the berth. Its nose stays inside the
  // planned footprint and keeps one straight line with the ribbed tread when the door is up.
  const ends = [[-WIDE, WIDE], [-WIDE + 0.07, WIDE - 0.07]];
  const start = ends[0].map((x) => slope(toe, 0, x));
  const back = ends[0].map((x) => slope(toe, -RAMP.thick, x));
  const tip = ends[1].map((x) => [x, -DECK + 0.015, RAMP.foot - AFT]);
  const sole = tip.map(([x, , z]) => [x, -DECK, z]);
  const fold = ends[1].map((x) => slope(RAMP.tread, -RAMP.thick, x));
  for (const p of fold) p[1] -= 0.008;
  quad(into.rim, [start[0], start[1], tip[1], tip[0]], UP);
  const under = UP.map((n) => -n);
  quad(into.toe, [back[0], back[1], fold[1], fold[0]], under);
  quad(into.toe, [fold[0], fold[1], sole[1], sole[0]], under);
  quad(into.edge, [tip[0], tip[1], sole[1], sole[0]], [0, 0, -1]);
  for (const i of [0, 1]) {
    const out = [i * 2 - 1, 0, 0];
    quad(into.toe, [start[i], back[i], fold[i], tip[i]], out);
    quad(into.toe, [fold[i], sole[i], tip[i], tip[i]], out);
  }
  for (const x of [-0.57, 0.57]) {
    const a = slope(toe + 0.025, 0, x);
    const z = tip[0][2] + 0.033;
    const y = THREE.MathUtils.lerp(tip[0][1], start[0][1], (z - tip[0][2]) / (start[0][2] - tip[0][2]));
    quad(into.dark, [[x - 0.45, a[1] - 0.003, a[2]], [x + 0.45, a[1] - 0.003, a[2]], [x + 0.4, y + 0.004, z], [x - 0.4, y + 0.004, z]], UP);
  }
}

// The inside edge of the hold and the wear plate across its sill. Lamp lenses sit inside rebates
// under the head and above the netted flank, as seen looking up the ramp in frames 16–18.
function sill(into) {
  const face = AFT + 0.013;
  const shoulders = [[0, HOLD.panel], [1.9, HOLD.panel], [LINTEL, JAMB + 0.095]];
  for (const side of [-1, 1]) {
    const x = side * JAMB;
    for (let i = 1; i < shoulders.length; i += 1) {
      const [[y0, w0], [y1, w1]] = [shoulders[i - 1], shoulders[i]];
      quad(into.olive, [[x, y0, face], [side * w0, y0, face], [side * w1, y1, face], [x, y1, face]], Z);
    }
    softCube(into.rim, 0.095, LINTEL, 0.18, side * (JAMB + 0.0475), LINTEL / 2, AFT + 0.068, 0.024, 3);
    cube(into.dark, 0.11, 0.83, 0.025, side * (JAMB + 0.17), 0.71, face + 0.012, ['-w']);
    for (let k = 0; k < 8; k += 1) {
      cube(into.rim, 0.096, 0.037, 0.019, side * (JAMB + 0.17), 0.38 + k * 0.094, face + 0.028, ['-w']);
    }
    softCube(into.rim, 0.34, 0.25, 0.085, side * (JAMB + 0.107), 0.15, face + 0.055, 0.022);
  }
  const head = shoulders[2][1];
  quad(into.olive, [[-head, LINTEL, face], [head, LINTEL, face], [1.05, HOLD.roof, face], [-1.05, HOLD.roof, face]], Z);
  softCube(into.rim, JAMB * 2 + 0.19, 0.11, 0.22, 0, LINTEL + 0.055, AFT + 0.085, 0.026, 3);
  cube(into.rim, JAMB * 2, 0.04, 0.38, 0, -0.013, AFT + 0.189, ['-v']);
  for (const side of [-1, 1]) {
    cube(into.dark, 0.066, 0.01, 0.24, side * (JAMB - 0.102), 0.01, AFT + 0.154, ['-v']);
    cube(into.lens, 0.031, 0.006, 0.167, side * (JAMB - 0.102), 0.016, AFT + 0.154, ['-v']);
    for (const x of [0.51, 0.94, 1.23]) {
      cube(into.dark, 0.044, 0.009, 0.036, side * x, 0.01, AFT + 0.333, ['-v']);
    }
  }
  const down = [0, -1, 0];
  for (const z of [AFT + 0.43, AFT + 1.1, AFT + 1.62]) {
    const axes = [Z, [0.6, 0.8, 0], [-0.8, 0.6, 0]];
    soft(into.shade, [-1.12, 2.22, z], axes, [0.25, 0.075, 0.1], 0.03, 3);
    for (const dz of [-0.12, 0, 0.12]) {
      block(into.lens, [-1.17, 2.156, z + dz], axes, [0.053, 0.009, 0.052], ['+v']);
    }
  }
  for (const z of [AFT + 0.28, AFT + 0.56]) {
    softCube(into.dark, 2.05, 0.067, 0.084, 0, LINTEL + 0.033, z, 0.018, 3);
    quad(into.shade, [[-1.005, LINTEL - 0.003, z - 0.026], [1.005, LINTEL - 0.003, z - 0.026],
      [1.005, LINTEL - 0.003, z + 0.026], [-1.005, LINTEL - 0.003, z + 0.026]], down);
  }
}

function controlOn(zone, looks) {
  const control = new THREE.Group();
  control.name = 'razorcrest-ramp-control';
  control.position.set(...FIT.rampControl);
  zone.add(control);
  batches(control, 'razorcrest-loader-switch', { dark: looks.dark, cast: looks.cast, edge: looks.edge, lens: looks.lens }, (into) => {
    softCube(into.dark, 0.195, 0.33, 0.095, 0, 0, 0, 0.02, 3);
    softCube(into.cast, 0.163, 0.276, 0.026, 0, 0, 0.049, 0.011, 3);
    cube(into.dark, 0.105, 0.108, 0.012, 0, 0.065, 0.066, ['-w']);
    for (const x of [-0.055, 0, 0.055]) cube(into.lens, 0.026, 0.014, 0.009, x, -0.055, 0.066, ['-w']);
    for (const x of [-0.065, 0.065]) cube(into.edge, 0.014, 0.014, 0.012, x, -0.103, 0.066, ['-w']);
  });
  const lamp = basic('#FFB23A');
  const pad = new THREE.Mesh(roundedBox(0.075, 0.062, 0.023, 0.009, 3), lamp);
  pad.position.set(0, 0.065, 0.079);
  control.add(pad);
  return { pad, lamp };
}

function rampSkin(parent) {
  const { deck, skin, rim, rail, dark, edge, bar, lens } = loaderLooks();
  batches(parent, 'razorcrest-stern-platform', { deck, skin, rim, rail, dark, edge, lens }, platform);
  batches(parent, 'razorcrest-stern-tread', { deck, skin, rim, rail, bar, dark, edge, lens, toe: rim }, loadingRamp);
}

export function build({ zones }) {
  const zone = zones.hold;
  const { rim, shade, dark, lens } = loaderLooks();
  batches(zone, 'razorcrest-stern-sill', { olive: surfaces().olive, rim, shade, dark, lens }, sill);
  const shut = hinge(zone, 0, 0, AFT);
  shut.rotation.x = RAMP.shut;
  rampSkin(shut);
  return { ...controlOn(zone, loaderLooks()), shut };
}

export const controls = [
  {
    id: 'ramp-control',
    part: 'razorcrest-ramp-control',
    kind: 'button',
    act: 'doors',
    label: 'Ramp control: raise or lower the ramp',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.pad) own.pad.position.z = 0.079 - 0.012 * Math.sin(Math.PI * p);
    },
  },
];

const AMBER = new THREE.Color('#FFB23A');
const GREEN = new THREE.Color('#5BFF8E');
const RED = new THREE.Color('#FF3A24');
const DARK = new THREE.Color('#3A2A10');

export function idle(t, own, drive = {}) {
  if (!own?.lamp) return;
  const ajar = drive.ajar ?? 0;
  own.shut.visible = ajar < 0.02;
  let colour = AMBER;
  if (drive.outside === 'orbit') colour = RED;
  else if (ajar >= 0.99) colour = GREEN;
  else if (ajar > 0.01) colour = Math.floor(t * 4) % 2 ? AMBER : DARK;
  own.lamp.color.copy(colour);
}

// The raked mouth continues the bevel of the outer tail down the sides of the opening.
function coaming(into) {
  const [head, topZ] = RAMP.top;
  const line = [[DECK, AFT - 0.015], [DECK + 0.98, AFT - 0.13], [head - 0.09, topZ]];
  for (const side of [-1, 1]) {
    const x = side * JAMB;
    for (let i = 0; i < line.length - 1; i += 1) {
      const [[y0, z0], [y1, z1]] = [line[i], line[i + 1]];
      const width = 0.14 + i * 0.075;
      quad(into.skin, [[x, y0, z0], [side * (JAMB + width), y0, z0 + 0.035],
        [side * (JAMB + width + 0.075), y1, z1 + 0.035], [x, y1, z1]], [0, 0, -1]);
      quad(into.shade, [[x, y0, z0], [x, y1, z1], [x, y1, AFT + 0.015], [x, y0, AFT + 0.015]], [-side, 0, 0]);
    }
  }
  const soffit = (x, k, offset = 0) => [x,
    THREE.MathUtils.lerp(STERN.lintel, head - 0.02, k) - offset,
    THREE.MathUtils.lerp(AFT + 0.005, topZ, k)];
  for (const [x0, x1] of [[-JAMB, -0.65], [-0.65, 0.65], [0.65, JAMB]]) {
    quad(into.skin, [soffit(x0, 0), soffit(x1, 0), soffit(x1, 1), soffit(x0, 1)], [0, -1, 0]);
  }
  for (const x of [-0.66, 0.66]) {
    quad(into.shade, [soffit(x - 0.025, 0.06, 0.005), soffit(x + 0.025, 0.06, 0.005),
      soffit(x + 0.025, 0.95, 0.005), soffit(x - 0.025, 0.95, 0.005)], [0, -1, 0]);
  }
}

function cylinder(parent, top, bottom, length, material, segments, at, open = false) {
  const part = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, length, segments, 1, open), material);
  part.position.set(...at);
  parent.add(part);
  return part;
}

// A ring turned about its own length, its ends eased down to what it is clamped round.
function collar(parent, within, radius, length, material, at) {
  const [half, ease] = [length / 2, 0.018];
  const line = [[within, -half], [radius - ease * 0.3, -half + ease * 0.3], [radius, -half + ease], [radius, half - ease], [radius - ease * 0.3, half - ease * 0.3], [within, half]];
  const part = new THREE.Mesh(new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), 32), material);
  part.position.set(...at);
  parent.add(part);
}

const lug = (side) => slope(RAMS.up, -RAMP.thick - 0.071, side * RAMS.across);

function hydraulics(group, ramp, looks) {
  batches(group, 'razorcrest-ram-mount', { dark: looks.dark, rim: looks.rim, skin: looks.skin, shade: looks.shade }, (into) => {
    coaming(into);
    for (const side of [-1, 1]) {
      const x = side * (RAMS.across + 0.078);
      const [y, z] = RAMS.mount;
      softCube(into.skin, 0.31, 0.44, 0.15, x, y + 0.117, z + 0.054, 0.03);
      softCube(into.dark, 0.25, 0.245, 0.17, x, y, z - 0.03, 0.03);
      softCube(into.rim, 0.045, 0.32, 0.23, x + side * 0.122, y + 0.022, z - 0.028, 0.016);
    }
  });
  batches(ramp, 'razorcrest-ram-lug', { rim: looks.rim, dark: looks.dark }, (into) => {
    for (const side of [-1, 1]) {
      block(into.dark, slope(RAMS.up, -0.11, side * (RAMS.across - 0.028)), SLOPE_AXES, [0.078, 0.087, 0.13], ['+v']);
      soft(into.rim, lug(side), SLOPE_AXES, [0.068, 0.063, 0.106], 0.02);
    }
  });

  return [-1, 1].map((side) => {
    const top = new THREE.Vector3(side * RAMS.across, ...RAMS.mount);
    const boss = cylinder(group, 0.11, 0.11, 0.22, looks.cast, 32, top.toArray());
    boss.rotation.z = Math.PI / 2;
    const rod = cylinder(group, 0.056, 0.056, 1, looks.steel, 24, [0, 0, 0], true);
    const sleeve = new THREE.Group();
    group.add(sleeve);
    cylinder(sleeve, 0.139, 0.121, 1, looks.dark, 32, [0, 0.5, 0], true);
    collar(sleeve, 0.12, 0.151, 0.105, looks.cast, [0, 0.13, 0]);
    cylinder(sleeve, 0.131, 0.119, 0.09, looks.brass, 32, [0, 0.955, 0]);
    const pin = cylinder(ramp, 0.064, 0.064, 0.166, looks.steel, 24, lug(side));
    pin.rotation.z = Math.PI / 2;
    return { side, top, rod, sleeve };
  });
}

let steamMap;
function steamTexture() {
  steamMap ??= canvasTex(128, 128, (pen, w, h) => {
    for (let i = 0; i < 19; i += 1) {
      const x = w * (0.27 + hash(67 + i * 7.9) * 0.46);
      const y = h * (0.25 + hash(81 + i * 5.4) * 0.50);
      const r = w * (0.11 + hash(12 + i * 3.2) * 0.11);
      const curl = pen.createRadialGradient(x, y, 0, x, y, r);
      curl.addColorStop(0, 'rgba(255, 255, 255, 0.30)');
      curl.addColorStop(0.5, 'rgba(255, 255, 255, 0.11)');
      curl.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pen.fillStyle = curl;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  return steamMap;
}

function vents(group, looks) {
  const y = STERN.y + 0.25;
  const x = JAMB + 0.28;
  const z = AFT - 0.06;
  batches(group, 'razorcrest-steam-vent', { dark: looks.dark, rim: looks.rim, edge: looks.edge }, (into) => {
    for (const side of [-1, 1]) {
      cube(into.rim, 0.27, 0.235, 0.104, side * x, y, z, ['+w']);
      cube(into.dark, 0.196, 0.159, 0.021, side * x, y, z - 0.057, ['+w']);
      for (const dy of [-0.049, 0, 0.049]) {
        block(into.edge, [side * x, y + dy, z - 0.072],
          [X, [0, 1, -0.45], [0, 0.45, 1]], [0.083, 0.008, 0.015], ['+w']);
      }
    }
  });
  const sprites = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k += 1) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTexture(), color: '#DDDCD6', transparent: true, depthWrite: false, opacity: 0 }));
      sprite.name = 'razorcrest-steam';
      sprite.userData = { side, k, outlet: [side * x, y - 0.065, z - 0.16] };
      group.add(sprite);
      sprites.push(sprite);
    }
  }
  return sprites;
}

export function outside(group) {
  const looks = loaderLooks();
  const ramp = hinge(group, 0, STERN.y, AFT);
  ramp.name = 'razorcrest-stern-ramp';
  rampSkin(ramp);
  const fittings = hinge(group, 0, 0, 0);
  fittings.name = 'razorcrest-stern-fittings';
  const rams = hydraulics(fittings, ramp, looks);
  const steam = vents(fittings, looks);
  const stern = { ramp, rams, steam, open: 0, ventAt: null };
  fit(stern, 0);
  return { stern };
}

const AXIS = new THREE.Vector3(0, 1, 0);
const HINGE_AXIS = new THREE.Vector3(1, 0, 0);
const HINGE_AT = new THREE.Vector3(0, STERN.y, AFT);
const IDLE = 0.15;
const VENT_SECONDS = 3;
const SETTLE = 0.56;

export const idling = (ajar) => 1 - (1 - IDLE) * THREE.MathUtils.clamp(ajar, 0, 1);

function setSteam(stern, opacity, drift) {
  for (const sprite of stern.steam) {
    const { side, k, outlet } = sprite.userData;
    const trail = k * 0.25 + drift * 0.26;
    const size = 0.45 + trail * 0.95;
    sprite.material.opacity = opacity * (1 - 0.17 * k);
    sprite.visible = opacity > 0;
    sprite.position.set(outlet[0] + side * (0.05 + trail * 0.23), Math.max(0.1, outlet[1] - trail * 1.53), outlet[2] - trail * 0.43);
    sprite.scale.set(size * 0.84, size * 1.35, 1);
    sprite.material.rotation = side * (k * 0.72 + drift * 0.45);
  }
}

function fit(stern, ajar) {
  const changed = stern.open !== ajar;
  if (changed) stern.ventAt = null;
  stern.open = ajar;
  const turn = rampTurn(ajar);
  stern.ramp.rotation.x = turn;
  for (const ram of stern.rams) {
    const foot = new THREE.Vector3(...lug(ram.side)).applyAxisAngle(HINGE_AXIS, turn).add(HINGE_AT);
    const way = foot.sub(ram.top);
    const length = way.length();
    way.normalize();
    ram.rod.position.copy(ram.top).addScaledVector(way, length / 2);
    ram.rod.scale.y = length;
    ram.rod.quaternion.setFromUnitVectors(AXIS, way);
    ram.sleeve.position.copy(ram.top);
    ram.sleeve.quaternion.copy(ram.rod.quaternion);
    ram.sleeve.scale.y = Math.min(RAMS.sleeve, length * 0.76);
  }
  if (ajar < 1 || changed) setSteam(stern, 0.65 * Math.sin(Math.PI * ajar) + SETTLE * ajar ** 8, ajar);
}

export function vent(t, parts, drive) {
  const stern = parts?.stern;
  if (!stern || stern.open !== 1) return;
  stern.ventAt ??= t;
  const age = Math.max(0, t - stern.ventAt);
  const opacity = SETTLE * Math.max(0, 1 - age / VENT_SECONDS);
  setSteam(stern, drive.phase && drive.phase !== 'docked' ? 0 : opacity, 1 + age);
}

export function doors(ajar, parts) {
  if (parts?.stern) fit(parts.stern, ajar);
}

// The ship itself supplies the outer fittings seen through the opening while boarding.
export function cockpit() {
  return {};
}
