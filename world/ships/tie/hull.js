// TIE/ln flight hull. The gantry and cradles are ground equipment in gantry.js.
import { THREE, std, basic, place, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { PAL, batch, onBall, inset, solarFace, hash, DEFAULT_AIM, PULSE_RADIUS, muzzleFlash, pulse, posePulse, sampleVolley } from './kit.js';
import { CY, R, WX, HZ, RV, PANEL, HEX, FRAME, OUTER, WINDOW, MUZZLES, MUZZLE, CROWN, STERN, PYLON, HATCH, LIP } from './plan.js';

const TAU = Math.PI * 2;
const CENTRE = new THREE.Vector3(0, CY, 0);
const UP = new THREE.Vector3(0, 1, 0);
const NOSE = new THREE.Vector3(0, 0, 1);
const REAR = new THREE.Matrix4().makeRotationY(Math.PI).setPosition(0, CY, 0);
const RIM = { width: 0.18, half: 0.075 };
const LID = { thick: 0.03, rise: 0.07, dome: 0.42 };
const DIM = new THREE.Color('#7A1610');
const BRIGHT = new THREE.Color('#FF3A26');
const lamping = new THREE.Color();

const mesh = (positions, normals, uvs) => {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (normals) geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  else geometry.computeVertexNormals();
  if (uvs) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geometry;
};

// Each pair of loops runs in the same direction. The order across the section determines which
// way the strip faces, including the returns down into a channel or an open bore.
function strip(a, b, reverse = false) {
  const positions = [];
  for (let i = 0; i < a.length; i += 1) {
    const j = (i + 1) % a.length;
    const first = reverse ? [a[i], b[j], a[j]] : [a[i], a[j], b[j]];
    const second = reverse ? [a[i], b[i], b[j]] : [a[i], b[j], b[i]];
    positions.push(...first.flat(), ...second.flat());
  }
  return mesh(positions);
}

function ring(r, z, count, sides = count, start = 0) {
  return Array.from({ length: count }, (_, i) => {
    const a = i * TAU / count;
    const half = Math.PI / sides;
    const reach = r * Math.cos(half) / Math.cos((a + 1e-8) % (2 * half) - half);
    return [reach * Math.cos(a + start), reach * Math.sin(a + start), z];
  });
}

// A section cut along its axis. Each row gives radius, depth, finish toward the next row,
// and optionally the number of sides when a circular section transitions into a polygon.
function profile(kit, matrix, count, rows, start = 0) {
  let last = null;
  for (const [r, z, material, sides] of rows) {
    const next = ring(r, z, count, sides, start);
    if (last) kit.put(strip(last.points, next), last.material, matrix);
    last = { points: next, material };
  }
}

function onSkin(at, lift = 0) {
  const normal = new THREE.Vector3(...at).sub(CENTRE).normalize();
  const east = new THREE.Vector3().crossVectors(Math.abs(normal.y) > 0.99 ? NOSE : UP, normal).normalize();
  const up = new THREE.Vector3().crossVectors(normal, east);
  return new THREE.Matrix4().makeBasis(east, up, normal).setPosition(CENTRE.clone().addScaledVector(normal, R + lift));
}

const topPoint = (r, a, b) => [r * Math.sin(a) * Math.sin(b), CY + r * Math.cos(a), r * Math.sin(a) * Math.cos(b)];

function block(kit, m, matrix, [w, h, d], x = 0, y = 0, z = 0) {
  kit.put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), m, matrix);
}

function stud(kit, m, matrix, r, x, y, z, sides = 4) {
  const head = new THREE.CylinderGeometry(r * 0.81, r, r * 0.65, sides, 1, true).rotateX(Math.PI / 2);
  kit.put(head.translate(x, y, z - r * 0.325), m.edge, matrix);
  kit.put(new THREE.CircleGeometry(r * 0.81, sides, Math.PI / 2).translate(x, y, z), m.fastener, matrix);
}

///////////////
// Wing arrays
///////////////

const wingLoop = (x, outline, depth) => outline.map(([z, y]) => [x + depth, CY + y, z]);
const wingUV = ([, y, z]) => [(z + HZ) / (2 * HZ), (y - CY + RV) / (2 * RV)];

function solar(kit, m, x) {
  const outline = inset(HEX, 0.04);
  const half = PANEL * 0.45;
  const positions = [];
  for (const face of [-1, 1]) {
    const points = wingLoop(x, outline, face * half);
    const center = [x + face * half, CY, 0];
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length];
      positions.push(...(face > 0 ? [center, point, next] : [center, next, point]));
    });
  }
  kit.add(mesh(positions.flat(), null, positions.flatMap(wingUV)), m.solar);
}

function rim(kit, m, x) {
  const section = [
    [0, -0.047, m.edge], [0, 0.047, m.alloy], [0.033, RIM.half, m.alloy],
    [RIM.width - 0.028, RIM.half, m.shoulder], [RIM.width, 0.048, m.joint],
    [RIM.width, -0.048, m.shoulder], [RIM.width - 0.028, -RIM.half, m.alloy],
    [0.033, -RIM.half, m.alloy], [0, -0.047],
  ];
  for (let i = 0; i < section.length - 1; i += 1) {
    const [in0, d0, material] = section[i];
    const [in1, d1] = section[i + 1];
    kit.add(strip(wingLoop(x, inset(HEX, in0), d0), wingLoop(x, inset(HEX, in1), d1)), material);
  }
}

// A broad structural face carries the narrow inset track. The spine rises toward the hub.
function spar(kit, m, x, face, [z, y], i) {
  const direction = new THREE.Vector3(0, y, z).normalize();
  const outward = new THREE.Vector3(face, 0, 0);
  const across = new THREE.Vector3().crossVectors(outward, direction);
  const basis = new THREE.Matrix4().makeBasis(across, outward, direction).setPosition(x, CY, 0);
  const start = FRAME.hub * 0.88;
  const end = Math.hypot(z, y) - 0.013;
  const horizontal = y === 0;
  const wide = horizontal ? 0.145 : 0.132;
  const crown = horizontal ? 0.112 : 0.094;
  const tipDepth = (depth) => 0.045 + (depth - 0.042) * 0.34;
  const section = horizontal ? [
    [-1, 0.042, m.joint], [-0.85, crown, m.alloy], [-0.58, crown, m.shoulder],
    [-0.45, crown - 0.023, m.sparFloor], [0.45, crown - 0.023, m.shoulder],
    [0.58, crown, m.alloy], [0.85, crown, m.shoulder], [1, 0.042],
  ] : [
    [-1, 0.042, m.joint], [-0.82, crown, m.alloy], [0.42, crown, m.shoulder],
    [0.48, crown - 0.009, m.sparFloor], [0.60, crown - 0.009, m.shoulder], [0.68, crown, m.alloy],
    [0.84, crown, m.shoulder], [1, 0.042],
  ];
  for (let k = 0; k < section.length - 1; k += 1) {
    const [u0, d0, material] = section[k];
    const [u1, d1] = section[k + 1];
    const points = [[u0 * wide, d0, start], [u1 * wide, d1, start],
      [u1 * wide * 0.77, tipDepth(d1), end], [u0 * wide * 0.77, tipDepth(d0), end]];
    kit.put(mesh([points[0], points[3], points[2], points[0], points[2], points[1]].flat()), material, basis);
  }
  const at = i % 2 ? 0.68 : 0.51;
  const seam = new THREE.PlaneGeometry(wide * 1.32, 0.026).rotateX(-Math.PI / 2);
  seam.translate(wide * -0.18, THREE.MathUtils.lerp(crown, tipDepth(crown), at) + 0.001, THREE.MathUtils.lerp(start, end, at));
  kit.put(seam, m.shoulder, basis);
}

function hub(kit, m, x, face, outer) {
  const basis = new THREE.Matrix4().makeRotationY(face * Math.PI / 2).setPosition(x, CY, 0);
  const max = outer ? OUTER : 0.235;
  const h = FRAME.hub;
  profile(kit, basis, 6, [
    [h, 0.049, m.joint], [h * 0.94, max - 0.041, m.edge], [h * 0.84, max - 0.034, m.shoulder],
    [h * 0.79, max - 0.066, m.joint], [h * 0.69, max - 0.066, m.joint], [h * 0.58, max - 0.013, m.shoulder],
    [h * 0.28, max - 0.013],
  ]);
  profile(kit, basis, 8, [
    [0.29, max - 0.018, m.joint], [0.24, max - 0.002, m.edge],
    [0.13, max - 0.002, m.shoulder], [0, max - 0.002],
  ], Math.PI / 8);

  // Strap ends overlap the raised shoes. Bare sections between the shoes expose their rebate.
  const shoes = [
    [0.36, 1.04, 0.16, -0.09], [0.46, 1.02, 0.13, 0.04], [0.23, 1.08, 0.21, -0.03],
    [0.54, 0.93, 0.11, -0.09], [0.38, 1.05, 0.15, 0.06], [0.26, 1.14, 0.23, 0.07],
  ];
  HEX.forEach(([z, y], i) => {
    const a = Math.atan2(y, -face * z);
    const tool = basis.clone().multiply(new THREE.Matrix4().makeRotationZ(a));
    const [inner, end, wide, offset] = shoes[i];
    const lip = max - (y === 0 ? 0.008 : 0.018 + (i % 3) * 0.009);
    const shape = [
      [inner, offset - wide * 0.65], [inner + 0.11, offset - wide],
      [end, -wide * 0.67], [end + 0.04, wide * 0.48],
      [inner + 0.15, offset + wide], [inner, offset + wide * 0.55],
    ];
    const at = (depth, inset) => shape.map(([u, v]) => [
      THREE.MathUtils.lerp(u, (inner + end) / 2, inset), THREE.MathUtils.lerp(v, offset / 2, inset), depth,
    ]);
    const base = at(0.073, 0);
    const top = at(lip, 0.16);
    kit.put(strip(base, top), m.joint, tool);
    kit.put(mesh(top.slice(1, -1).flatMap((point, k) => [top[0], point, top[k + 2]]).flat()), i % 3 === 0 ? m.alloy : m.shoulder, tool);
    if (y === 0) {
      block(kit, m.sparFloor, tool, [0.78, 0.105, 0.027], 0.65, 0, max - 0.031);
      for (const cross of [-0.092, 0.092]) {
        block(kit, m.edge, tool, [0.86, 0.038, 0.036], 0.73, cross, max - 0.018);
      }
      block(kit, m.shoulder, tool, [0.10, 0.23, 0.052], 0.94, 0, max - 0.026);
    } else {
      block(kit, m.channel, tool, [0.32, 0.048, 0.012], 0.72, -offset * 0.7, lip + 0.005);
    }
    stud(kit, m, tool, 0.032, inner + 0.15, offset, max);
  });
  block(kit, m.shoulder, basis, [0.34, 0.16, 0.069], -0.27, 0.22, max - 0.035);
  block(kit, m.edge, basis, [0.41, 0.11, 0.060], 0.14, -0.27, max - 0.030);
  block(kit, m.channel, basis, [0.17, 0.075, 0.016], 0.026, 0.035, max - 0.008);
  stud(kit, m, basis, 0.034, -0.04, -0.13, max);
}

function wing(kit, m, side) {
  const x = side * WX;
  solar(kit, m, x);
  rim(kit, m, x);
  for (const face of [-1, 1]) {
    inset(HEX, 0.07).forEach((point, i) => spar(kit, m, x, face, point, i));
    hub(kit, m, x, face, face === side);
  }
}

///////////////
// Pylons and sphere
///////////////

function shoulder(w, h, x) {
  const cut = Math.min(w, h) * 0.16;
  const a = w / 2;
  const b = h / 2;
  return [[a - cut, -b], [a, -b + cut], [a, b - cut], [a - cut, b],
    [-a + cut, b], [-a, b - cut], [-a, -b + cut], [-a + cut, -b]].map(([u, v]) => [u, v, x]);
}

function pylon(kit, m, side) {
  const basis = new THREE.Matrix4().makeRotationY(side * Math.PI / 2).setPosition(0, CY, 0);
  const steps = [
    [PYLON.from, 1.50, 0.84, m.alloy], [1.23, 1.30, 0.77, m.shoulder],
    [1.39, 1.18, 0.71, m.edge], [1.52, 1.13, 0.69, m.alloy],
    [1.59, 1.03, 0.62, m.joint], [1.64, 0.74, 0.49, m.channel],
    [1.77, 0.70, 0.46, m.shoulder], [2.20, 0.49, 0.38, m.shoulder],
    [2.34, 0.41, 0.34, m.joint], [2.77, ...PYLON.tip],
  ];
  let last = null;
  for (const [x, h, w, material] of steps) {
    const next = shoulder(w, h, x);
    if (last) kit.put(strip(last.points, next), last.material, basis);
    last = { points: next, material };
  }
  profile(kit, basis, 12, [
    [0.178, 2.33, m.shoulder], [0.178, 2.47, m.channel], [0.168, 2.51, m.joint],
    [0.168, 2.61, m.shoulder], [0.225, 2.64, m.edge], [PYLON.cuff.r, PYLON.to, m.alloy],
    [PYLON.cuff.r, PYLON.to + PYLON.cuff.long, m.shoulder], [0.294, 2.96, m.joint], [0.269, 3.10],
  ]);

  const { at: shoeAt, size: [shoeDepth, shoeHeight, shoeWidth] } = PYLON.shoe;
  const fitting = [
    [2.71, 0.43, 0.49, m.joint], [2.75, 0.54, 0.65, m.alloy], [2.87, 0.57, 0.65, m.shoulder],
    [2.92, 0.52, 0.57, m.joint], [2.96, 0.53, 0.58, m.edge], [3.01, 0.69, 0.75, m.alloy],
    [shoeAt + 0.08, shoeWidth + 0.02, shoeHeight + 0.01, m.shoulder],
    [shoeAt + shoeDepth / 2 + 0.01, shoeWidth - 0.06, shoeHeight - 0.07],
  ];
  for (let i = 1; i < fitting.length; i += 1) {
    const [a, w, h, material] = fitting[i - 1];
    const [b, nextW, nextH] = fitting[i];
    kit.put(strip(shoulder(w, h, a), shoulder(nextW, nextH, b)), material, basis);
  }
  for (const face of [-1, 1]) {
    const panel = basis.clone().multiply(new THREE.Matrix4().makeRotationY(face * Math.PI / 2));
    block(kit, m.joint, panel, [0.30, 0.34, 0.036], -face * 3.118, 0.04, 0.354);
    block(kit, m.shoulder, panel, [0.22, 0.23, 0.044], -face * 3.124, 0.04, 0.382);
    stud(kit, m, panel, 0.03, -face * 3.055, 0.04, 0.413);

    for (const [x, y, w, h, d, angle] of [
      [1.42, 0.05, 0.20, 0.49, 0.356, 0.25], [1.98, -0.015, 0.34, 0.17, 0.22, 0.10],
    ]) {
      const bracket = panel.clone()
        .multiply(new THREE.Matrix4().makeTranslation(-face * x, y, d))
        .multiply(new THREE.Matrix4().makeRotationY(face * angle));
      block(kit, m.shoulder, bracket, [w, h, 0.04]);
      block(kit, m.alloy, bracket, [w * 0.83, h * 0.78, 0.018], 0, 0, 0.025);
      stud(kit, m, bracket, 0.018, -w * 0.29, 0, 0.04);
      kit.put(new THREE.PlaneGeometry(0.035, h * 0.50).translate(w * 0.27, 0, 0.035), m.joint, bracket);
    }
  }
}

// The skin is open between the collars and cut horizontally at the seat of the crown grille.
function shell(kit, m) {
  const cols = 36;
  const bands = 16;
  const open = Math.asin(WINDOW.r / R);
  const closed = Math.PI - Math.asin((STERN.boss - 0.026) / R);
  const ceiling = R * Math.cos(CROWN.to);
  const points = [];
  const normals = [];
  const uv = [];
  const vertex = (i, j) => {
    const a = open + (closed - open) * j / bands;
    const b = i * TAU / cols;
    return { p: onBall(R, a, b), u: i / cols, v: j / bands };
  };
  function clip(a, b) {
    const t = (ceiling + CY - a.p[1]) / (b.p[1] - a.p[1]);
    const x = THREE.MathUtils.lerp(a.p[0], b.p[0], t);
    const z = THREE.MathUtils.lerp(a.p[2], b.p[2], t);
    const fix = Math.sqrt(R * R - ceiling * ceiling) / Math.hypot(x, z);
    return { p: [x * fix, CY + ceiling, z * fix], u: THREE.MathUtils.lerp(a.u, b.u, t), v: THREE.MathUtils.lerp(a.v, b.v, t) };
  }
  for (let j = 0; j < bands; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const corners = [vertex(i, j), vertex(i + 1, j), vertex(i + 1, j + 1), vertex(i, j + 1)];
      const kept = corners.flatMap((a, k) => {
        const b = corners[(k + 1) % 4];
        const inA = a.p[1] <= CY + ceiling;
        const inB = b.p[1] <= CY + ceiling;
        if (inA === inB) return inA ? [a] : [];
        const crossing = clip(a, b);
        return inA ? [a, crossing] : [crossing];
      });
      for (let k = 1; k < kept.length - 1; k += 1) {
        for (const { p, u, v } of [kept[0], kept[k + 1], kept[k]]) {
          points.push(...p);
          normals.push(p[0] / R, (p[1] - CY) / R, p[2] / R);
          uv.push(u, v);
        }
      }
    }
  }
  kit.add(mesh(points, normals, uv), m.skin);
}

function viewport(kit, m) {
  const opening = Math.asin(WINDOW.r / R);
  const frame = new THREE.Matrix4().setPosition(0, CY, 0);
  const face = WINDOW.plane + 0.045;
  const foot = Math.sqrt(R * R - WINDOW.collar ** 2) - 0.016;
  profile(kit, frame, 32, [
    [WINDOW.collar + 0.006, foot, m.alloy], [WINDOW.collar - 0.016, face - 0.043, m.edge], [WINDOW.collar - 0.067, face, m.shoulder],
    [WINDOW.r + 0.013, face - 0.004, m.channel], [WINDOW.r, face - 0.016, m.gunmetal],
    [WINDOW.r - 0.012, WINDOW.plane - 0.024],
  ]);
  const glaze = new THREE.SphereGeometry(R - 0.012, 32, 3, 0, TAU, 0, opening).rotateX(Math.PI / 2);
  kit.put(glaze, m.glass, frame);
  const spoke = (a, b, wide) => {
    kit.bar(a, b, wide, 0.036, m.gunmetal, 0.027);
    const raise = (p) => [p[0], p[1], p[2] + 0.014];
    kit.bar(raise(a), raise(b), wide * 0.55, 0.025, m.frameEdge, 0.019);
  };
  const octagon = Math.asin(WINDOW.octagon / R);
  for (let i = 0; i < 8; i += 1) {
    const a = WINDOW.outside + i * TAU / 8;
    const inner = onBall(R + 0.007, octagon, a);
    const outer = onBall(R + 0.011, opening, a);
    spoke(inner, outer, WINDOW.strut);
    spoke(inner, onBall(R + 0.007, octagon, a + TAU / 8), WINDOW.strut * 1.12);
    stud(kit, m, frame, 0.022, outer[0], outer[1] - CY, outer[2] + 0.036);
    stud(kit, m, frame, 0.016, inner[0], inner[1] - CY, inner[2] + 0.028);
  }
  for (const at of MUZZLES) {
    const n = new THREE.Vector3(...at).sub(CENTRE).normalize().add(NOSE).normalize();
    const rotation = new THREE.Quaternion().setFromUnitVectors(NOSE, n);
    const basis = new THREE.Matrix4().makeRotationFromQuaternion(rotation).setPosition(...at);
    profile(kit, basis, 8, [
      [MUZZLE.collar + 0.015, -0.028, m.shoulder], [MUZZLE.collar, 0.038, m.alloy],
      [MUZZLE.collar * 0.85, 0.064, m.edge], [MUZZLE.r, 0.065, m.channel],
      [MUZZLE.r * 0.84, 0.029, m.black], [0.001, 0.026],
    ]);
  }
}

///////////////
// Crown and underside
///////////////

function quad(kit, material, a, b, c, d) {
  kit.add(mesh([a, b, c, a, c, d].flat()), material);
}

function crown(kit, m, g) {
  const axis = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, CY, 0);
  const lip = LIP - CY;
  const top = R * Math.cos(CROWN.from);
  const low = R * Math.cos(CROWN.to);
  const pitch = TAU / CROWN.slots;
  const upper = R * Math.sin(CROWN.from);
  const lower = R * Math.sin(CROWN.to);
  profile(kit, axis, 36, [
    [lower + 0.018, low - 0.027, m.alloy], [lower + 0.012, low + 0.009, m.edge],
    [lower - 0.018, low + 0.025, m.joint], [lower - 0.052, low + 0.025],
  ]);
  profile(kit, axis, 24, [
    [upper - 0.010, top - 0.018, m.shoulder], [upper - 0.004, top + 0.004, m.alloy],
    [0.568, lip - 0.041, m.alloy], [0.532, lip - 0.012, m.edge],
    [0.508, lip, m.shoulder], [HATCH.hole + 0.008, lip, m.joint],
    [HATCH.hole, lip - 0.039, m.channel], [HATCH.hole, lip - 0.23],
  ]);
  // The opening between each pair of ribs has its own four returns and a dark floor below them.
  for (let i = 0; i < CROWN.slots; i += 1) {
    const a = i * pitch;
    const rim = (start, end, r) => [
      topPoint(r, CROWN.to + 0.009, a + start * pitch),
      topPoint(r, CROWN.to + 0.009, a + end * pitch),
      topPoint(r, CROWN.from - 0.016, a + end * pitch),
      topPoint(r, CROWN.from - 0.016, a + start * pitch),
    ];
    const skin = (k) => topPoint(R + 0.008, k[0], a + k[1] * pitch);
    const corners = rim(0.22, 0.78, R + 0.008);
    const well = rim(0.26, 0.74, R - 0.086);
    const next = rim(0.78, 1.22, R + 0.008);
    const mid = [[CROWN.to + 0.009, 1], [CROWN.from - 0.016, 1]].map(skin);
    quad(kit, m.alloy, next[0], mid[0], mid[1], next[3]);
    quad(kit, m.alloy, mid[0], next[1], next[2], mid[1]);
    for (let j = 0; j < 4; j += 1) {
      const k = (j + 1) % 4;
      quad(kit, j === 0 ? m.edge : m.joint, corners[j], corners[k], well[k], well[j]);
    }
    quad(kit, m.black, ...well);
  }

  const lid = hinge(g, 0, LIP, HATCH.hinge);
  const movable = batch();
  const panel = new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, 0, -HATCH.hinge);
  profile(movable, panel, 24, [
    [HATCH.lid - 0.02, 0.004, m.joint], [HATCH.lid, 0.019, m.edge],
    [HATCH.lid - 0.012, LID.thick, m.alloy], [LID.dome + 0.012, LID.thick, m.channel],
    [LID.dome, LID.thick, m.alloy],
  ]);
  const bend = (LID.dome ** 2 + LID.rise ** 2) / (2 * LID.rise);
  movable.add(new THREE.SphereGeometry(bend, 24, 4, 0, TAU, 0, Math.asin(LID.dome / bend)),
    m.lid, 0, LID.thick + LID.rise - bend, -HATCH.hinge);
  movable.put(new THREE.CircleGeometry(HATCH.lid - 0.019, 24).rotateY(Math.PI).translate(0, 0, 0.004), m.shoulder, panel);
  for (let k = 0; k < 6; k += 1) {
    const a = (k + 0.5) * TAU / 6;
    stud(movable, m, panel, 0.016, Math.cos(a) * 0.454, Math.sin(a) * 0.454, LID.thick + 0.007);
  }
  movable.add(new THREE.CylinderGeometry(0.035, 0.035, 0.20, 12).rotateZ(Math.PI / 2), m.shoulder, 0, 0.027, -0.024);
  movable.add(new THREE.BoxGeometry(0.12, 0.028, 0.07), m.alloy, 0, 0.018, -0.87);
  movable.done(lid);
  return lid;
}

function hatches(kit, m) {
  const { a, b, w, h, count } = CROWN.ribs;
  for (const side of [-1, 1]) {
    const at = onSkin(onBall(R, a, side * b), 0.001);
    block(kit, m.shoulder, at, [w + 0.018, h, 0.044]);
    block(kit, m.channel, at, [w * 0.92, h * 0.81, 0.03], 0, 0, 0.016);
    for (let i = 0; i < count; i += 1) {
      const across = (i - (count - 1) / 2) * w / count;
      block(kit, m.edge, at, [0.029, h * 0.80, 0.051], across, 0, 0.025);
    }
    stud(kit, m, at, 0.015, 0, h * 0.43, 0.027);
    stud(kit, m, at, 0.015, 0, -h * 0.43, 0.027);
  }
  const axis = new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, CY, 0);
  profile(kit, axis, 20, [
    [0.371, 1.199, m.shoulder], [0.366, 1.229, m.alloy], [0.343, 1.254, m.joint],
    [0.314, 1.268, m.channel], [0.29, 1.266, m.edge], [0.280, 1.281, m.alloy],
    [0.118, 1.302, m.shoulder], [0.001, 1.296],
  ]);
  block(kit, m.shoulder, axis, [0.13, 0.038, 0.022], 0, 0, 1.306);
  for (let i = 0; i < 6; i += 1) {
    const a = i * TAU / 6;
    stud(kit, m, axis, 0.018, 0.234 * Math.cos(a), 0.234 * Math.sin(a), 1.302);
  }

  // Flush fittings between the principal apertures. The cool shoulder shows the edge of each plate.
  for (const [a, b, w, h, d] of [
    [1.22, 2.42, 0.16, 0.079, 0.022], [1.5, 2.72, 0.12, 0.10, 0.025],
    [2.13, 2.44, 0.14, 0.085, 0.031],
    [2.59, 0.55, 0.13, 0.09, 0.021],
  ]) {
    for (const side of [-1, 1]) {
      const at = onSkin(onBall(R, a, side * b));
      block(kit, m.joint, at, [w, h, d]);
      block(kit, m.shoulder, at, [w * 0.78, h * 0.69, d], 0, 0, d * 0.63);
      kit.put(new THREE.CircleGeometry(0.012, 6).translate(-w * 0.24, 0, d * 1.16), m.fastener, at);
    }
  }
}

///////////////
// Aft engine fitting and running lamps
///////////////

function after(g, kit, m) {
  const face = R + STERN.rise;
  const back = Math.sqrt(R * R - STERN.boss ** 2) - 0.029;
  const bore = STERN.opening;
  profile(kit, REAR, 24, [
    [STERN.boss + 0.045, back, m.shoulder], [STERN.boss + 0.008, back + 0.075, m.alloy],
    [STERN.boss - 0.008, face - 0.042, m.alloy], [STERN.boss - 0.037, face - 0.006, m.edge],
    [STERN.boss - 0.077, face, m.alloy], [bore + 0.055, face - 0.013, m.shoulder, 6],
    [bore, face - 0.03, m.channel, 6], [bore - 0.019, face - 0.115, m.bore, 6],
    [bore - 0.011, face - 0.253, null, 6],
  ]);
  kit.put(new THREE.CircleGeometry(bore - 0.011, 6).translate(0, 0, face - 0.253), m.black, REAR);
  for (let i = 0; i < 8; i += 1) {
    const a = (i + 0.5) * TAU / 8;
    const r = STERN.boss - 0.1;
    stud(kit, m, REAR, 0.017, r * Math.cos(a), r * Math.sin(a), face + 0.009);
  }
  for (const side of [-1, 1]) {
    block(kit, m.shoulder, REAR, [0.11, 0.047, 0.055], side * 0.13, 0.475, face - 0.069);
    block(kit, m.edge, REAR, [0.064, 0.024, 0.019], side * 0.13, 0.483, face - 0.035);
  }

  const lamp = basic(DIM.getStyle(), { fog: false });
  const glows = STERN.lamps.map((at) => {
    const mount = onSkin(at);
    const r = STERN.lamp;
    profile(kit, mount, 8, [
      [r + 0.033, -0.011, m.shoulder], [r + 0.026, 0.025, m.edge], [r + 0.008, 0.032, m.channel],
      [r, 0.026, lamp], [r * 0.68, 0.027, lamp], [0.001, 0.036],
    ]);
    const bulb = new THREE.Vector3(0, 0, 0.055).applyMatrix4(mount);
    return glow(g, BRIGHT.getStyle(), 0.17, bulb.x, bulb.y, bulb.z, 0);
  });
  return { lamp, glows, level: null };
}

///////////////
// Finishes and moving parts
///////////////

function plating(pen, w, h) {
  pen.fillStyle = '#E6E7EB';
  pen.fillRect(0, 0, w, h);
  const rows = [0, 0.13, 0.30, 0.49, 0.67, 0.85, 1];
  for (let row = 0; row < rows.length - 1; row += 1) {
    const y = rows[row] * h;
    const high = rows[row + 1] * h - y;
    for (let i = -1; i < 12; i += 1) {
      const x = (i + (row % 2) * 0.38) * w / 12;
      const tint = Math.round(221 + hash(i + row * 20) * 16);
      pen.fillStyle = `rgb(${tint}, ${tint + 1}, ${tint + 4})`;
      pen.fillRect(x, y, w / 12 + 1, high);
      pen.fillStyle = 'rgba(55,63,74,0.46)';
      pen.fillRect(x, y, 1, high);
      pen.fillStyle = 'rgba(247,250,255,0.38)';
      pen.fillRect(x + 1, y, 1, high);
      pen.fillStyle = 'rgba(64,65,70,0.30)';
      pen.fillRect(x + 5, y + 6, 2, 2);
      pen.fillRect(x + w / 12 - 7, y + high - 8, 2, 2);
    }
    pen.fillStyle = 'rgba(57,64,74,0.33)';
    pen.fillRect(0, y, w, 1.6);
    pen.fillStyle = 'rgba(255,255,255,0.42)';
    pen.fillRect(0, y + 2, w, 1);
  }
  for (let i = 0; i < 550; i += 1) {
    const x = hash(i * 3 + 330) * w;
    const y = hash(i * 3 + 331) * h;
    pen.fillStyle = i % 3 ? 'rgba(62,64,69,0.075)' : 'rgba(122,94,73,0.11)';
    pen.fillRect(x, y, 1 + hash(i * 3 + 332) * 4, 1);
  }
}

let solarMap;
let shellMap;
function surfaces(paint) {
  solarMap ??= canvasTex(800, 980, solarFace);
  shellMap ??= canvasTex(1024, 512, plating);
  const solar = std('#D3DCE7', { rough: 0.37, metal: 0.08, emissive: '#1C263B', ei: 0.15 });
  solar.map = solarMap;
  solar.bumpMap = solarMap;
  solar.bumpScale = 0.011;
  const skin = paint.hull.clone();
  skin.flatShading = false;
  skin.map = shellMap;
  skin.roughness = 0.48;
  const lid = paint.hull.clone();
  lid.flatShading = false;
  return {
    skin, solar, lid,
    alloy: paint.hull,
    edge: std('#C8D0D9', { rough: 0.42, metal: 0.14 }),
    shoulder: std('#919CA9', { rough: 0.56, metal: 0.12 }),
    joint: std('#626D7B', { rough: 0.68, metal: 0.12 }),
    fastener: std('#838D9A', { rough: 0.44, metal: 0.30 }),
    channel: std('#303947', { rough: 0.70, metal: 0.10 }),
    sparFloor: std('#626E7D', { rough: 0.67, metal: 0.10 }),
    bore: std('#141C23', { rough: 0.86 }),
    black: basic('#080B10'),
    gunmetal: std('#34404E', { rough: 0.49, metal: 0.23 }),
    frameEdge: std('#707E8C', { rough: 0.44, metal: 0.26 }),
    glass: std('#111A26', { rough: 0.21, metal: 0.22, flat: false }),
  };
}

function cannons(g) {
  const list = MUZZLES.map((at) => {
    const bolt = pulse(g, 1);
    const from = new THREE.Vector3(...at);
    bolt.position.copy(from);
    return { bolt, from };
  });
  const reflection = MUZZLES.map(([x, y, z]) => {
    const flash = glow(g, PAL.laser, 0.42, x, y, z + 0.10, 0);
    flash.visible = false;
    return flash;
  });
  return { list, reflection };
}

export function build(g, paint) {
  const m = surfaces(paint);
  const kit = batch();
  for (const side of [-1, 1]) {
    wing(kit, m, side);
    pylon(kit, m, side);
  }
  shell(kit, m);
  viewport(kit, m);
  const lid = crown(kit, m, g);
  hatches(kit, m);
  const stern = after(g, kit, m);
  kit.done(g);
  return { lid, stern, bolts: cannons(g) };
}

// The two aft lamps stay small even at full ion power.
export function engines(parts, drive = {}) {
  const stern = parts?.stern;
  if (!stern) return;
  const phase = drive.phase ?? 'docked';
  let level = 1;
  if (phase === 'docked') level = drive.zone === 'cockpit' ? 0.2 : 0;
  else if (phase === 'lift' || phase === 'land') level = 0.2 + 0.8 * (drive.flight ?? 0);
  if (level === stern.level) return;
  stern.level = level;
  stern.lamp.color.copy(lamping.copy(DIM).lerp(BRIGHT, level));
  for (const halo of stern.glows) halo.material.opacity = 0.55 * level;
}


const tail = new THREE.Vector3();
const tip = new THREE.Vector3();

export function guns(parts, age = Infinity, aim = DEFAULT_AIM) {
  const bolts = parts?.bolts;
  if (!bolts) return;
  for (const { bolt, from } of bolts.list) {
    bolt.visible = sampleVolley(from, aim, age, tail, tip) > 0;
    if (bolt.visible) posePulse(bolt, tail, tip, PULSE_RADIUS);
  }
  const flare = muzzleFlash(age);
  for (const flash of bolts.reflection) {
    flash.visible = flare > 0;
    flash.material.opacity = flare * 0.62;
  }
}
