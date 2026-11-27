// Milano's exterior. The shell stands outside the plan's rooms and opens around the belly hatch.
// Flight turns the wings, feathers and rear nozzles and varies the engine and belly lights.
import { THREE, basic, canvasTex, std } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import {
  AFT_WINDOW, BELLY, CANOPY, CANOPY_FRAME, COCKPIT, DECK, HATCH, HOOP, HULL, LAYOUT, LINING,
  PADS, PODS, QUARTERS_END, ROOF, SEATS, SKIN, STERN, SWIVEL, WAIST, WING, BLADES,
  canopyAt, canopyPoint, frontFrameAt, pose as poseOf, rowAt,
} from './plan.js';
import { bin, cube, hash, mesh, pipe, quad, rod, unit } from './kit.js';

export { create, shine, stage, SECONDS } from './jump.js';

const TAU = 2 * Math.PI;
const SIDES = [-1, 1];
const UP = [0, 1, 0];
const DOWN = [0, -1, 0];
const BACK = [0, 0, -1];
const FRONT = [0, 0, 1];
const [HX, HZ] = HATCH.at;
const NOSE = HULL.nose[2];
const GLASS_AFT = CANOPY[0][0];
const GLASS_FORE = CANOPY.at(-1)[0];
const GLASS_Z = CANOPY.map(([z]) => z);

const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => add(a, b, -1);
const mid = (a, b) => add(a, sub(b, a), 0.5);
const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const mix = (a, b, t) => a + (b - a) * t;

// The window sits between swept corners, above a stern that rakes out of the belly.
const sternRake = (x, y) => Math.min(0.27, Math.abs(x) * 0.21 + 0.25 * Math.max(0, 3.1 - y) + 0.22 * Math.max(0, y - 4.1));

function tri(into, corners, facing, uvs = [[0, 0], [1, 0], [0, 1]]) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const forward = dot(n, facing) >= 0;
  for (const k of forward ? [0, 1, 2] : [0, 2, 1]) {
    into.position.push(...corners[k]);
    into.normal.push(...(forward ? n : n.map((v) => -v)));
    into.uv.push(...uvs[k]);
  }
}

function draw(parent, mats, bins, shadows = true) {
  for (const [name, into] of Object.entries(bins)) {
    const made = mesh(parent, into, mats[name], `${parent.name}-${name}`);
    if (!made) continue;
    made.castShadow = shadows;
    made.receiveShadow = true;
  }
}

const binsOf = (...names) => Object.fromEntries(names.map((name) => [name, bin()]));
function group(parent, name) {
  const part = new THREE.Group();
  part.name = name;
  parent.add(part);
  return part;
}

// A joint strip lies against the skin, with a bright bevel on either side of a dark seam.
function strip(into, a, b, normal, width, depth) {
  const across = unit(cross(normal, sub(b, a)));
  const corners = [add(a, across, -width / 2), add(b, across, -width / 2), add(b, across, width / 2), add(a, across, width / 2)];
  const ridge = corners.map((p) => add(p, normal, depth));
  quad(into, ridge, normal);
  if (!depth) return;
  for (const [i, j] of [[0, 1], [2, 3]]) {
    quad(into, [corners[i], corners[j], ridge[j], ridge[i]], add(normal, across, i === 0 ? -1 : 1));
  }
}

// A turned profile, in local metres along the axis. Reversing the normal makes the inner well.
function turned(into, centre, axis, profile, sides, inward = false) {
  const first = unit(cross(Math.abs(axis[1]) > 0.9 ? FRONT : UP, axis));
  const second = cross(axis, first);
  for (let j = 0; j < sides; j += 1) {
    const around = [j, j + 1].map((i) => add(first.map((v) => v * Math.cos(i * TAU / sides)), second, Math.sin(i * TAU / sides)));
    const facing = mid(...around).map((v) => inward ? -v : v);
    const point = ([z, r], i) => add(add(centre, axis, z), around[i], r);
    for (let i = 1; i < profile.length; i += 1) {
      const [a, b] = [profile[i - 1], profile[i]];
      const normal = a[0] === b[0] ? axis.map((v) => a[1] < b[1] ? -v : v) : facing;
      const smooth = (radial) => {
        if (a[0] === b[0]) return normal;
        const slope = (b[1] - a[1]) / (b[0] - a[0]);
        return unit(add(radial, axis, -slope)).map((v) => inward ? -v : v);
      };
      const [n0, n1] = around.map(smooth);
      const uv = (r, k) => [((j + k) / sides) * TAU * r[1] * 0.52, r[0] * 0.5];
      quad(into, [point(a, 0), point(a, 1), point(b, 1), point(b, 0)], normal,
        [uv(a, 0), uv(a, 1), uv(b, 1), uv(b, 0)], [n0, n1, n1, n0]);
    }
  }
}

function disk(into, centre, axis, radius, sides = 20) {
  const first = unit(cross(Math.abs(axis[1]) > 0.9 ? FRONT : UP, axis));
  const second = cross(axis, first);
  const uv = (a) => [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)];
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [i * TAU / sides, (i + 1) * TAU / sides];
    const point = (t) => add(add(centre, first, radius * Math.cos(t)), second, radius * Math.sin(t));
    tri(into, [centre, point(a), point(b)], axis, [[0.5, 0.5], uv(a), uv(b)]);
  }
}

function skinDetail() {
  const tex = canvasTex(512, 512, (pen, w, h) => {
    pen.fillStyle = '#e7e6e1';
    pen.fillRect(0, 0, w, h);
    for (let j = 0; j < 4; j += 1) {
      const y = j * h / 4;
      pen.fillStyle = ['#dde0e0', '#efefea', '#d5d5d1', '#ecebe7'][j];
      pen.fillRect(0, y, w, h / 4);
      pen.fillStyle = '#96989a';
      pen.fillRect(0, y + 2, w, 1.5);
      pen.fillStyle = '#f6f5ef';
      pen.fillRect(0, y + 4, w, 1);
      for (const x of [64 + j * 32, 304 + j * 24]) {
        pen.fillStyle = '#97999a';
        pen.fillRect(x, y + 4, 1.5, h / 4 - 5);
        for (let i = 0; i < 7; i += 1) {
          pen.fillStyle = '#a2a2a0';
          pen.fillRect(x + 5, y + 11 + i * 16, 2.2, 2);
        }
      }
    }
    for (let i = 0; i < 1650; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(51,46,39,0.12)' : 'rgba(255,255,251,0.42)';
      pen.fillRect(w * hash(i, 131), h * hash(i, 135), 1 + 7 * hash(i, 133) ** 3, 1.2);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// The wing markings are drawn in wing coordinates, continuously across the cambered shell.
const WING_UV = { x: [-0.45, 7.6], z: [-6.35, 3.6] };
const wingUV = (x, z) => [(x - WING_UV.x[0]) / (WING_UV.x[1] - WING_UV.x[0]), (z - WING_UV.z[0]) / (WING_UV.z[1] - WING_UV.z[0])];

function wingPaint() {
  return canvasTex(1024, 1280, (pen, w, h) => {
    const xy = (x, z) => {
      const [u, v] = wingUV(x, z);
      return [w * u, h * (1 - v)];
    };
    const line = (a, b, colour, width) => {
      pen.strokeStyle = colour;
      pen.lineWidth = width;
      pen.beginPath();
      pen.moveTo(...xy(...a));
      pen.lineTo(...xy(...b));
      pen.stroke();
    };
    pen.fillStyle = '#4d627a';
    pen.fillRect(0, 0, w, h);
    line([0.2, -4.6], [3.9, 2.4], '#d1cec2', 63);
    line([1.3, -5.6], [5, 1.4], '#dedbd0', 40);
    line([4.15, -5.8], [6.65, -3.07], '#bb743e', 22);
    const [x, y] = xy(...WING.ring.at);
    pen.beginPath();
    pen.strokeStyle = '#e5e0d3';
    pen.lineWidth = 23;
    pen.ellipse(x, y, WING.ring.r * 104, WING.ring.r * 106, 0, 0, TAU);
    pen.stroke();
    for (let i = 0; i < 13; i += 1) {
      const z = -6.1 + 0.78 * i;
      line([-0.5, z], [8, z - 2.1], 'rgba(27,36,45,0.50)', 2.2);
      line([-0.5, z - 0.024], [8, z - 2.124], 'rgba(226,231,233,0.24)', 1.4);
      for (let j = 0; j < 25; j += 1) {
        const x = j * 0.32 - 0.4;
        const [u, v] = xy(x, z - 0.055 - 2.1 * (x + 0.5) / 8.5);
        pen.fillStyle = 'rgba(217,213,204,0.55)';
        pen.fillRect(u, v, 2.1, 1.9);
      }
    }
    for (let i = 0; i < 3200; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(38,37,35,0.20)' : 'rgba(205,208,207,0.38)';
      pen.fillRect(w * hash(i, 179), h * hash(i, 173), 1 + 8 * hash(i, 171) ** 4, 1.3);
    }
  });
}

function badgePaint() {
  return canvasTex(512, 448, (pen, w, h) => {
    const edge = pen.createRadialGradient(w * 0.52, h * 0.49, h * 0.23, w * 0.52, h * 0.49, h * 0.58);
    edge.addColorStop(0, 'rgba(36, 52, 73, 0.95)');
    edge.addColorStop(1, 'rgba(36, 52, 73, 0)');
    pen.fillStyle = edge;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#843C37';
    pen.beginPath();
    pen.arc(273, 281, 113, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#B69A60';
    pen.lineWidth = 21;
    pen.lineJoin = 'miter';
    for (const y of [54, 111]) {
      pen.beginPath();
      pen.moveTo(185, y);
      pen.lineTo(267, y + 46);
      pen.lineTo(342, y);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(209, 330);
    pen.lineTo(285, 210);
    pen.lineTo(346, 330);
    pen.moveTo(255, 327);
    pen.lineTo(282, 293);
    pen.lineTo(310, 293);
    pen.stroke();
    for (const y of [205, 315]) {
      pen.fillStyle = 'rgba(28,39,52,0.52)';
      pen.fillRect(0, y, w, 2.4);
      pen.fillStyle = 'rgba(199,191,170,0.27)';
      for (let x = 101; x <= 410; x += 26) pen.fillRect(x, y + 5, 2.8, 2.3);
    }
    for (let i = 0; i < 1450; i += 1) {
      pen.globalCompositeOperation = 'destination-out';
      const x = w * hash(i, 197);
      const y = h * hash(i, 192);
      const alongSeam = Math.min(Math.abs(y - 205), Math.abs(y - 315)) < 13;
      pen.fillStyle = alongSeam ? 'rgba(0,0,0,0.82)' : 'rgba(0,0,0,0.44)';
      pen.fillRect(x, y, 26 * hash(i, 194) ** 3 + 0.5, alongSeam ? 3.1 : 1.7);
    }
  });
}

function enginePaint() {
  return canvasTex(128, 128, (pen) => {
    const g = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.34, '#DFEEFF');
    g.addColorStop(0.65, '#9BD2FF');
    g.addColorStop(0.83, '#5E9DF8');
    g.addColorStop(0.94, '#326196');
    g.addColorStop(1, '#192C49');
    pen.fillStyle = g;
    pen.fillRect(0, 0, 128, 128);
  });
}

let textures;
function paints() {
  textures ??= { detail: skinDetail(), wing: wingPaint(), badge: badgePaint(), engine: enginePaint() };
  const detail = textures.detail.clone();
  const paint = (colour, lift = 0.21, metal = 0.19, worn = true) => {
    const m = std(colour, { rough: 0.57, metal, flat: false, emissive: colour, ei: lift });
    if (worn) m.map = m.emissiveMap = detail;
    return m;
  };
  const decal = (map, lift) => {
    const m = paint('#FFFFFF', lift, 0.14, false);
    m.map = m.emissiveMap = map.clone();
    return m;
  };
  const glass = std('#425C70', { rough: 0.19, metal: 0, flat: false, opacity: 0.25 });
  glass.depthWrite = false;
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.4);
      outgoingLight += vec3(0.15, 0.21, 0.26) * (0.33 + rim * 0.67);
      diffuseColor.a += rim * 0.42;
      #include <opaque_fragment>`);
  };
  const hot = basic('#505D70');
  hot.map = textures.engine.clone();
  const ring = basic('#74889D');
  const mark = decal(textures.badge, 0.19);
  mark.transparent = true;
  mark.depthWrite = false;
  return {
    gold: paint('#BE8346'), goldShade: paint('#94643D'), blue: paint('#4E627B'), blueLight: paint('#65778A'),
    band: paint('#D4CEBF', 0.18, 0.13), edge: paint('#B56A38'), slate: paint('#465769'),
    gap: paint('#28343E', 0.27, 0.07), dark: paint('#3C4750', 0.26), plant: paint('#72777A', 0.22, 0.28),
    rib: paint('#9A9D9D', 0.22, 0.26), chrome: paint('#B5BCC2', 0.35, 0.24, false),
    seal: paint('#263440', 0.3, 0.1, false), floor: paint('#535D67'), leather: paint('#996344', 0.38, 0.03, false),
    harness: paint('#405978', 0.3, 0.04, false), lamp: basic('#E7C095'),
    wing: decal(textures.wing, 0.19), mark, glass,
    hot, ring, window: paint('#527084', 0.34, 0.25, false),
  };
}

// z, waist width, lower chine width and height, shoulder width and height, spine height.
const STATIONS = [
  [HULL.stern, 1.52, 0.80, 2.02, 1.42, 4.40, 4.68],
  [-5.1,       1.87, 1.17, 1.91, 1.56, 4.18, 4.70],
  [STERN,      2.70, 1.71, BELLY, 1.91, 4.40, 4.83],
  [-3.2,       3.13, 2.06, BELLY, 2.30, 4.55, 4.91],
  [-1.3,       3.38, 2.18, BELLY, 2.58, 4.67, 5.02],
  [0.7,        3.56, 2.34, BELLY, 3.14, 4.65, 5.15],
  [2.5,        3.61, 2.39, BELLY, 3.39, 4.76, 5.36],
  [3.5,        3.54, 2.39, BELLY, 3.34, 4.86, 5.93],
  [4.4,        3.40, 2.36, BELLY, 3.14, 4.83, 5.96],
  [5.4,        3.24, 2.31, BELLY, 2.96, 4.79, 5.65],
  [6.6,        3.04, 2.21, BELLY, 2.75, 4.69, 5.52],
  [7.8,        2.68, 1.92, BELLY, 2.49, 4.60, 5.40],
  [8.4,        2.40, 1.53, BELLY, 2.20, 4.59, 5.39],
  [9.2,        1.79, 0.96, 1.88, 1.86, 4.46, 5.35],
  [9.9,        1.34, 0.65, 1.74, 1.51, 4.20, 5.26],
  [10.55,      0.91, 0.44, 1.48, 1.12, 3.71, 5.04],
  [10.95,      0.59, 0.29, 1.26, 0.80, 3.08, 4.29],
  [11.5,       0.28, 0.14, 1.13, 0.42, 2.22, 2.91],
  [11.86,      0.12, 0.09, 1.10, 0.18, 1.55, 1.76],
  [NOSE,       0.025, 0.02, HULL.nose[1], 0.025, 1.12, 1.18],
];

function section(z, side) {
  const [, w, chine, low, shoulder, shoulderY, spine] = rowAt(STATIONS, z);
  const glazed = z >= GLASS_AFT && z <= GLASS_FORE;
  const [, sillWidth, sillY] = canopyAt(z);
  const lip = glazed ? sillWidth : 0;
  const top = glazed ? sillY : spine;
  const space = shoulder - lip;
  const cowl = lip + space * (glazed ? mix(0.33, 0.72, THREE.MathUtils.smoothstep(z, 8.4, 10.7)) : z < GLASS_AFT ? 0.36 : 0.78);
  const band = cowl + Math.min(0.029, space * 0.035);
  const [floorW, waistW, roofW] = rowAt(LINING, z).slice(1);
  const clear = z >= STERN && z <= QUARTERS_END;
  const floor = Math.max(chine, w * mix(0.77, 0.45, THREE.MathUtils.smoothstep(z, 7.8, 10.55)), clear ? floorW + SKIN : 0);
  const waist = Math.max(w, clear ? waistW + SKIN : 0);
  const roof = Math.max(shoulder, clear ? mix(waistW, roofW, (shoulderY - WAIST) / (ROOF - WAIST)) + SKIN : 0);
  const waistY = WAIST - 0.87 * THREE.MathUtils.smoothstep(z, 8.4, 10.55);
  return [
    [lip, top], [lip + space * (z <= 5.4 ? 0.15 : 0.23), top + (glazed ? -0.023 : -0.02)],
    [cowl, mix(top, shoulderY, glazed ? 0.26 : 0.16)], [band, mix(top, shoulderY, glazed ? 0.29 : 0.22)],
    [lip + space * 0.79, mix(top, shoulderY, 0.58)], [roof, shoulderY],
    [waist, Math.min(waistY, shoulderY - 0.025)], [floor, mix(DECK, low + 0.025, THREE.MathUtils.smoothstep(z, 8.6, NOSE))],
    [chine, low],
  ].map(([x, y]) => [side * x, y, z === HULL.stern ? z + sternRake(x, y) : z]);
}

const Z = [...new Set([...STATIONS.map(([z]) => z), ...GLASS_Z, 3.72, 10.67, 7.2, 8.0, 8.85])].sort((a, b) => a - b);
const SKIN_BANDS = ['gold', 'gold', 'band', 'slate', 'blue', 'blue', 'blueLight', 'dark'];

function cowlVents(panels, [a, b, c, d], [ua, ub, uc, ud], side) {
  const interpolate = (lo, hi, t) => add(lo, sub(hi, lo), t);
  const at = (t, u) => interpolate(interpolate(a, b, t), interpolate(d, c, t), u);
  const uv = (t, u) => interpolate(interpolate(ua, ub, t), interpolate(ud, uc, t), u);
  const facing = [side * 0.3, 1, 0];
  const slant = (t, u) => u + 0.17 * t;
  const skin = (edges) => quad(panels.gold, edges.map(([t, u]) => at(t, u)), facing, edges.map(([t, u]) => uv(t, u)));
  for (const [lo, hi] of [[0, 0.18], [0.84, 1]]) skin([[lo, 0], [hi, 0], [hi, 1], [lo, 1]]);
  const cuts = [[0, 0], [0.12, 1], [0.22, 1], [0.36, 1], [0.46, 1], [0.60, 1], [0.70, 1], [1, 0]];
  for (let i = 1; i < cuts.length; i += 1) {
    const [u, skew] = cuts[i - 1];
    const [v, nextSkew] = cuts[i];
    const edges = [[0.18, slant(0.18 * skew, u)], [0.84, slant(0.84 * skew, u)],
      [0.84, slant(0.84 * nextSkew, v)], [0.18, slant(0.18 * nextSkew, v)]];
    if (i % 2) {
      skin(edges);
      continue;
    }
    const mouth = edges.map(([t, w]) => at(t, w));
    const center = mid(mouth[0], mouth[2]);
    const well = mouth.map((p) => add(interpolate(p, center, 0.16), DOWN, 0.079));
    quad(panels.gap, well, facing);
    for (let j = 0; j < mouth.length; j += 1) {
      const k = (j + 1) % mouth.length;
      quad(panels[j === 0 ? 'blueLight' : 'goldShade'], [mouth[j], mouth[k], well[k], well[j]], sub(center, mid(mouth[j], mouth[k])));
    }
  }
}

function shell(parent, M, panels) {
  for (const side of SIDES) {
    const rings = Z.map((z) => section(z, side));
    const uv = rings.map((ring) => {
      let walk = 0;
      return ring.map((point, i) => {
        if (i) walk += Math.hypot(...sub(point, ring[i - 1]));
        return [0.37 * walk, 0.42 * point[2]];
      });
    });
    for (let i = 0; i < rings.length - 1; i += 1) {
      for (let j = 0; j < SKIN_BANDS.length; j += 1) {
        const [a, b, c, d] = [rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]];
        let band = SKIN_BANDS[j];
        if (j === 0 && Z[i] >= 5.4 && Z[i + 1] <= 8.8) band = 'goldShade';
        if (j === 1 && Z[i] >= 5.4 && Z[i + 1] <= 8.8) band = 'slate';
        if (j === 1 && Z[i] < 0.7) band = Z[i] < -3.2 ? 'slate' : 'goldShade';
        const material = j > 3 && Z[i] >= (j === 7 ? 9.9 : 10.67) ? 'goldShade' : band;
        const corners = [a, b, c, d];
        const coords = [uv[i][j], uv[i][j + 1], uv[i + 1][j + 1], uv[i + 1][j]];
        if (j === 1 && Z[i] === 4.4 && Z[i + 1] === 5.4) cowlVents(panels, corners, coords, side);
        else quad(panels[material], corners, j < 5 ? [side * 0.3, 1, 0] : [side, -0.15, 0], coords);
      }
    }
    const tip = HULL.nose;
    const rim = rings.at(-1);
    for (let j = 0; j < rim.length - 1; j += 1) tri(panels.gold, [tip, rim[j], rim[j + 1]], FRONT);
  }
  // The underside is cut in plan around the tube, before its triangles are lifted onto the chine.
  const chin = (z) => rowAt(STATIONS, z)[2];
  const run = Z.filter((z) => z <= 8.4);
  const outline = new THREE.Shape([
    ...run.map((z) => new THREE.Vector2(chin(z), z)),
    ...run.slice().reverse().map((z) => new THREE.Vector2(-chin(z), z)),
  ]);
  outline.holes.push(new THREE.Path().absarc(HX, HZ, HATCH.r + 0.008, 0, TAU, true));
  const geometry = new THREE.ShapeGeometry(outline, 14);
  const points = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < points.count; i += 1) {
    const [x, z] = [points.getX(i), points.getY(i)];
    const y = rowAt(STATIONS, z)[3];
    points.setXYZ(i, x, y, Math.abs(z - HULL.stern) < 1e-5 ? HULL.stern + sternRake(x, y) : z);
    uv.setXY(i, x * 0.34, z * 0.40);
  }
  geometry.computeVertexNormals();
  const belly = new THREE.Mesh(geometry, M.dark);
  belly.name = 'milano-belly';
  belly.castShadow = belly.receiveShadow = true;
  parent.add(belly);

  // The prow runs straight out of the chine. On the starboard side the slope starts
  // inboard of the standing approach, so there is still room under the nose to board.
  const keel = [[8.4, BELLY], [8.85, 1.51], [9.2, 1.19], [9.9, 0.91], [10.55, 0.85],
    [10.95, 0.87], [11.5, 0.93], [11.86, 1.01], [NOSE, HULL.nose[1]]];
  for (const side of SIDES) {
    const rings = keel.map(([z, y]) => {
      const cheek = section(z, side).at(-1);
      const width = Math.abs(cheek[0]);
      return [[0, y, z], [side * width * 0.41, mix(y, cheek[1], 0.29), z],
        [side * width * 0.72, mix(y, cheek[1], side < 0 && width > 0.9 ? 0.95 : 0.64), z], cheek];
    });
    for (let i = 1; i < rings.length; i += 1) {
      for (let j = 0; j < 3; j += 1) {
        const corners = [rings[i - 1][j], rings[i - 1][j + 1], rings[i][j + 1], rings[i][j]];
        const name = j === 0 || keel[i][0] >= 10.95 ? 'gold' : j === 1 ? 'goldShade' : 'slate';
        quad(panels[name], corners, [0, -1, 0], corners.map(([x, y, z]) => [Math.hypot(x, y - 0.7) * 0.6, z * 0.44]));
      }
    }
  }

  // Segmented belly panels and longitudinal pipework. The hatch rim stays unobstructed.
  for (const [za, zb, x0, x1] of [[2.7, 4.25, -1.55, -0.45], [4.45, 5.65, -1.67, -0.35], [5.0, 7.38, 0.04, 1.48], [7.56, 8.24, -1.57, -0.63]]) {
    const midZ = (za + zb) / 2;
    cube(panels.gap, [(x0 + x1) / 2, BELLY - 0.012, midZ], [x1 - x0, 0.035, zb - za]);
    cube(panels.plant, [(x0 + x1) / 2, BELLY - 0.04, midZ], [x1 - x0 - 0.08, 0.024, zb - za - 0.1]);
    for (const x of [x0 + 0.15, x1 - 0.15]) {
      pipe(panels.rib, [x, BELLY - 0.046, za + 0.12], [x, BELLY - 0.046, zb - 0.12], 0.012, 5);
    }
    for (const x of [x0 + 0.13, x1 - 0.13]) {
      for (const z of [za + 0.17, zb - 0.17]) {
        const point = [x, BELLY - 0.055, z];
        strip(panels.gap, add(point, BACK, 0.023), add(point, FRONT, 0.023), DOWN, 0.042, 0);
      }
    }
  }
}

function aftWindow(frame) {
  const { points, rim, panes, insert } = AFT_WINDOW;
  const z = HULL.stern - 0.04;
  const at = ([x, y], depth = 0) => [x, y, z + sternRake(x, y) + depth];
  const outline = new THREE.Shape(section(HULL.stern, 1).concat(section(HULL.stern, -1).slice(1).reverse())
    .map(([x, y]) => new THREE.Vector2(x, y)));
  outline.holes.push(new THREE.Path(rim.map((i) => new THREE.Vector2(-points[i][0], points[i][1]))));
  const end = new THREE.ShapeGeometry(outline).rotateY(Math.PI);
  const positions = end.attributes.position;
  for (let i = 0; i < positions.count; i += 1) positions.setZ(i, sternRake(positions.getX(i), positions.getY(i)));
  for (let i = 0; i < end.index.count; i += 3) {
    const corners = [i, i + 1, i + 2].map((j) => {
      const p = end.index.getX(j);
      return [positions.getX(p), positions.getY(p), HULL.stern + positions.getZ(p)];
    });
    const centre = corners.reduce((sum, p) => add(sum, p, 1 / 3), [0, 0, 0]);
    tri(frame[Math.abs(centre[0]) < 0.48 && centre[1] < 3.02 ? 'goldShade' : 'slate'],
      corners, BACK, corners.map(([x, y]) => [x * 0.57, y * 0.56]));
  }
  end.dispose();
  const keel = [[0, 1.92], [-0.72, 2.18], [-0.45, 2.66], [0, 2.56], [0.45, 2.66], [0.72, 2.18]];
  for (let i = 1; i < keel.length - 1; i += 1) {
    const corners = [keel[0], keel[i], keel[i + 1]];
    tri(frame[i < 3 ? 'goldShade' : 'gold'], corners.map((p) => at(p, 0.017)), BACK, corners.map(([x, y]) => [x * 0.58, y * 0.56]));
  }

  const drawn = new Set();
  const inside = points.map((p, i) => at(p, rim.includes(i) ? 0.12 : 0.07));
  for (const [i, j] of rim.map((i, k) => [i, rim[(k + 1) % rim.length]])) {
    const [a, b] = [at(points[i]), at(points[j])];
    strip(frame.plant, a, b, BACK, 0.15, 0.03);
    quad(frame.gap, [a, b, inside[j], inside[i]], unit(cross(BACK, sub(b, a))));
    strip(frame.rib, a, b, BACK, 0.045, 0.039);
    if (Math.hypot(...sub(b, a)) > 0.6) {
      for (const t of [0.25, 0.75]) {
        const screw = add(add(a, sub(b, a), t), BACK, 0.053);
        strip(frame.rib, add(screw, DOWN, 0.013), add(screw, UP, 0.013), BACK, 0.026, 0);
      }
    }
    drawn.add([i, j].sort((a, b) => a - b).join());
  }
  panes.forEach((face, n) => {
    const corners = face.map((i) => inside[i]);
    tri(n === insert ? frame.goldShade : frame.window, corners, BACK);
    face.forEach((i, k) => {
      const j = face[(k + 1) % 3];
      const key = [i, j].sort((a, b) => a - b).join();
      if (drawn.has(key)) return;
      drawn.add(key);
      strip(frame.dark, inside[i], inside[j], BACK, 0.078, 0.024);
      strip(frame.rib, inside[i], inside[j], BACK, 0.024, 0.029);
    });
  });
}

// The overlapping shoulder plates wrap the wing hinge without a box across the root.
function shoulders(part) {
  for (const side of SIDES) {
    const plates = [
      [-5.89, 4.23, 3.88, 0.34, 0.61],
      [-4.52, 4.39, 4.05, 0.85, 1.68],
      [-2.50, 4.02, 4.12, 1.02, 1.45],
      [-0.49, 3.69, 4.25, 1.08, 1.36],
      [1.40,  3.46, 4.52, 0.99, 0.86],
      [2.86,  3.33, 4.72, 0.78, 0.49],
      [4.35,  3.18, 4.71, 0.53, 0.30],
      [5.76,  2.60, 4.87, 0.12, 0.03],
    ];
    const shape = ([z, x, y, w, h]) => [
      [side * (x - w * 0.68), y - 0.07, z], [side * (x - w * 0.36), y + h * 0.73, z],
      [side * (x + w * 0.05), y + h, z], [side * (x + w * 0.68), y + h * 0.40, z],
      [side * (x + w * 0.94), y - 0.1, z], [side * (x + w * 0.62), y - 0.40, z],
    ];
    const rings = plates.map(shape);
    rings.forEach((row, i) => {
      if (i === 0) return;
      const prev = rings[i - 1];
      for (let j = 0; j < row.length - 1; j += 1) {
        const corners = [prev[j], prev[j + 1], row[j + 1], row[j]];
        quad(part[['dark', 'blueLight', 'blue', 'blueLight', 'gap'][j]], corners, [side * (j < 2 ? -0.7 : 0.7), j < 4 ? 1 : -1, 0],
          corners.map(([x, y, z]) => [Math.hypot(x - side * 2.9, y - 4) * 0.52, z * 0.51]));
      }
      if (i === 1 || i === 3 || i === 4) {
        for (let j = 1; j <= 3; j += 1) {
          strip(part.gap, row[j], row[j + 1], unit([0.40 * side, 1, 0]), 0.052, 0.023);
        }
      }
    });
    const rows = [[-4.6, 1.48, 1.48], [-3.75, 2.22, 1.24], [-2.15, 2.56, 1.14], [-0.5, 2.57, 1.25], [1.1, 2.09, 1.57], [2.5, 1.52, 1.86]];
    const skid = ([z, x, y]) => [
      [side * (x - 0.64), 1.96, z], [side * (x - 0.38), mix(1.84, y, 0.7), z],
      [side * (x - 0.12), y, z], [side * (x + 0.33), y + 0.08, z],
      [side * (x + 0.56), mix(1.87, y, 0.69), z], [side * (x + 0.63), 2.14, z],
    ];
    const keel = rows.map(skid);
    for (let i = 1; i < keel.length; i += 1) {
      for (let j = 0; j < 5; j += 1) {
        const corners = [keel[i - 1][j], keel[i - 1][j + 1], keel[i][j + 1], keel[i][j]];
        quad(part[['blue', 'slate', 'dark', 'plant', 'dark'][j]],
          corners, [side * (j < 2 ? -1 : 1), -0.7, 0], corners.map(([x, y, z]) => [Math.hypot(x, y) * 0.61, z * 0.42]));
      }
    }
    for (const i of [0, keel.length - 1]) {
      for (let j = 1; j < 5; j += 1) tri(part.dark, [keel[i][0], keel[i][j], keel[i][j + 1]], i ? FRONT : BACK);
    }
    const centre = [[0, 1.87, 2.5], [0, 1.12, 0.05], [0, 1.06, -3.22], [0, 1.94, -5.28]];
    const edge = [[0, 1.87, 2.5], [side * 0.91, 1.76, 0.05], [side * 0.58, 1.75, -3.22], [0, 1.94, -5.28]];
    tri(part.goldShade, [centre[0], centre[1], edge[1]], DOWN);
    quad(part.goldShade, [centre[1], centre[2], edge[2], edge[1]], DOWN);
    tri(part.goldShade, [centre[2], centre[3], edge[2]], DOWN);
  }
}

function surface(z, t) {
  const i = Math.floor(t);
  const row = section(z, 1);
  return add(row[i], sub(row[i + 1], row[i]), t - i);
}

function cowlFittings(fittings) {
  for (const side of SIDES) {
    const on = (z, t, out = 0) => {
      const [x, y] = surface(z, t);
      return [side * (x + out * 0.64), y + out * 0.77, z];
    };
    for (const delta of [0, 0.19]) {
      const a = on(8.62 + delta, 4.6, 0.04);
      const b = on(9.58 + delta, 4.0, 0.055);
      strip(fittings.gap, a, b, UP, 0.21, 0.018);
      strip(fittings.slate, a, mid(a, b), UP, 0.163, 0.044);
      pipe(fittings.plant, a, mid(a, b), 0.062, 8);
      pipe(fittings.chrome, mid(a, b), b, 0.031, 6);
      pipe(fittings.gap, b, add(b, sub(a, b), 0.12), 0.054, 8);
    }
  }

  // From port, z runs from the left of the badge to the right. The black port interrupts the glyph.
  const markOn = (u, v, depth) => {
    const z = mix(8.48, 6.38, u) + mix(-0.12, 0.15, v);
    const t = mix(7.41, 4.55, v);
    const [x, y] = surface(z, t);
    return [x + depth, y + depth * 0.23, z];
  };
  for (let v = 0; v < 6; v += 1) {
    for (let u = 0; u < 5; u += 1) {
      const uv = [[u / 5, v / 6], [(u + 1) / 5, v / 6], [(u + 1) / 5, (v + 1) / 6], [u / 5, (v + 1) / 6]];
      quad(fittings.mark, uv.map(([x, y]) => markOn(x, y, 0.043)), [1, 0, 0], uv);
    }
  }
  const port = (into, u, v, w, h, depth) => quad(into,
    [[u - w, v - h], [u + w, v - h], [u + w, v + h], [u - w, v + h]].map(([x, y]) => markOn(x, y, depth)), [1, 0, 0]);
  port(fittings.plant, 0.453, 0.359, 0.063, 0.023, 0.058);
  port(fittings.gap, 0.453, 0.359, 0.047, 0.014, 0.064);
}

const ARCH_STEPS = 18;
const arch = (z) => Array.from({ length: ARCH_STEPS + 1 }, (_, i) => canopyPoint(z, Math.PI * i / ARCH_STEPS));

function glazing(parent, M) {
  const frame = binsOf('slate', 'blueLight', 'seal', 'chrome', 'floor', 'dark', 'leather', 'harness', 'plant', 'lamp');
  const rings = GLASS_Z.map(arch);
  const pos = rings.flat(2);
  const indices = [];
  for (let r = 1; r < rings.length; r += 1) {
    for (let i = 0; i < ARCH_STEPS; i += 1) {
      const a = (r - 1) * (ARCH_STEPS + 1) + i;
      const d = r * (ARCH_STEPS + 1) + i;
      indices.push(a, d, d + 1, a, d + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const glass = new THREE.Mesh(geometry, M.glass);
  glass.name = 'milano-canopy';
  parent.add(glass);

  const framePath = (points, width, lift = 0.027) => {
    for (let i = 1; i < points.length; i += 1) {
      const [a, b] = [points[i - 1], points[i]];
      const centre = mid(a, b);
      const normal = unit(sub(centre, [0, canopyAt(centre[2])[2] - 0.26, centre[2]]));
      strip(frame.seal, a, b, normal, width + 0.043, 0);
      strip(frame.slate, a, b, normal, width, lift);
      strip(frame.blueLight, add(a, normal, lift + 0.003), add(b, normal, lift + 0.003), normal, width * 0.30, 0);
    }
  };
  const run = (angle, until = GLASS_FORE) => [...GLASS_Z.filter((z) => z < until), until].map((z) => canopyPoint(z, angle, 0.012));
  framePath(run(Math.PI / 2), 0.14);
  for (const a of [0, Math.PI]) framePath(run(a), 0.20, 0.031);
  for (const a of [CANOPY_FRAME.rail, Math.PI - CANOPY_FRAME.rail]) {
    framePath(run(a, frontFrameAt(a)), 0.15, 0.046);
    for (const [z, wide, half] of [[CANOPY_FRAME.junction, 0.26, 0.14], [frontFrameAt(a), 0.31, 0.16]]) {
      const at = (dz, da, ease) => canopyPoint(z + dz, a + da, ease);
      const corners = [at(-half, -0.061, 0.062), at(-half, 0.061, 0.062),
        at(-0.061, 0.14, 0.073), at(0.06, 0.14, 0.073), at(half, 0.061, 0.062),
        at(half, -0.061, 0.062), at(0.06, -0.14, 0.075), at(-0.061, -0.14, 0.075)];
      const normal = unit(sub(at(0, 0, 0.06), [0, canopyAt(z)[2] - 0.2, z]));
      for (let i = 0; i < corners.length; i += 1) {
        const next = (i + 1) % corners.length;
        tri(frame.slate, [at(0, 0, 0.092), corners[i], corners[next]], normal);
      }
      strip(frame.blueLight, at(-wide * 0.3, 0, 0.083), at(wide * 0.3, 0, 0.083), normal, 0.036, 0);
    }
  }
  for (const [z, width, lift] of [[GLASS_AFT, 0.19, 0.036], [CANOPY_FRAME.junction, 0.18, 0.06],
    [CANOPY_FRAME.cross, HOOP.half * 1.44, HOOP.deep * 0.35], [GLASS_FORE, 0.13, 0.032]]) {
    const samples = Array.from({ length: 13 }, (_, i) => {
      const angle = Math.PI * i / 12;
      return canopyPoint(z === CANOPY_FRAME.cross ? frontFrameAt(angle) : z, angle, 0.012);
    });
    framePath(samples, width, lift);
    if (z === GLASS_AFT || z === GLASS_FORE) {
      const [, , y] = canopyAt(z);
      const c = [0, y, z];
      for (let i = 1; i < samples.length; i += 1) tri(frame.slate, [c, samples[i - 1], samples[i]], z === GLASS_AFT ? BACK : FRONT);
    }
  }
  for (let i = 1; i < GLASS_Z.length; i += 1) {
    const [a, b] = [GLASS_Z[i - 1], GLASS_Z[i]];
    const ring = (z, side) => [side * (canopyAt(z)[1] - 0.04), COCKPIT - 0.04, z];
    quad(frame.floor, [ring(a, -1), ring(a, 1), ring(b, 1), ring(b, -1)], UP);
    for (const side of SIDES) {
      const [p, q] = [ring(a, side), ring(b, side)];
      const rim = (z) => canopyPoint(z, side === 1 ? Math.PI : 0, -0.038);
      quad(frame.dark, [p, q, rim(b), rim(a)], [-side, 0.3, 0]);
    }
  }

  // Seat and control silhouettes share the same locations as the full cockpit.
  for (const [x, y, z] of [SEATS.pilot, SEATS.copilot, SEATS.centre, ...SEATS.rear]) {
    const rear = z === SEATS.rear[0][2];
    cube(frame.floor, [x, y + 0.23, z - 0.12], [0.28, 0.45, 0.36]);
    cube(frame.leather, [x, y + 0.45, z], [0.47, 0.13, 0.55]);
    for (let j = 0; j < 5; j += 1) {
      const yy = y + 0.58 + j * 0.125;
      const dz = z - 0.255 - j * 0.023;
      pipe(frame.leather, [x - 0.218, yy, dz], [x + 0.218, yy, dz], 0.073, 6);
    }
    const centre = x === SEATS.centre[0];
    const head = centre ? 1.27 : 1.35;
    const half = centre ? 0.121 : 0.149;
    pipe(frame.leather, [x - half, y + head, z - 0.39], [x + half, y + head, z - 0.39], 0.071, 8);
    rod(frame.plant, [x - 0.23, y + 1.22, z - 0.41], [x + 0.23, y + 1.22, z - 0.41], 0.073);
    for (const side of SIDES) {
      const sx = x + side * 0.235;
      rod(frame.plant, [sx, y + 0.41, z - 0.23], [sx, y + 1.35, z - 0.435], 0.047);
      rod(frame.harness, [x + side * 0.043, y + 0.71, z - 0.17], [x + side * 0.168, y + 1.22, z - 0.30], 0.045);
      const pivot = [x + side * (rear ? 0.32 : 0.29), y + 0.69, z + 0.28];
      const grip = [pivot[0], y + (rear ? 0.84 : 0.91), z + 0.43];
      const base = [pivot[0], y + 0.58, z + 0.1];
      rod(frame.dark, base, pivot, 0.067);
      for (const offset of [-0.043, 0.043]) {
        rod(frame.plant, add(pivot, [offset, 0, 0]), add(grip, [offset, 0, 0]), 0.025);
      }
      pipe(frame.chrome, add(pivot, [-0.081, 0, 0]), add(pivot, [0.081, 0, 0]), 0.078, 8);
      disk(frame.dark, add(pivot, [side * 0.082, 0, 0]), [side, 0, 0], 0.055, 8);
      disk(frame.plant, add(pivot, [side * 0.084, 0, 0]), [side, 0, 0], 0.022, 6);
      pipe(frame.chrome, add(grip, [-0.091, 0, 0]), add(grip, [0.091, 0, 0]), 0.024, 6);
      pipe(frame.leather, add(grip, [-0.052, 0, 0]), add(grip, [0.052, 0, 0]), 0.033, 6);
      const pedal = [x + side * (rear ? 0.23 : 0.14), y + (rear ? 0.32 : 0.23), z + 0.59];
      rod(frame.plant, add(pedal, [0, -0.11, -0.09]), pedal, 0.038);
      const tread = (u, v) => add(pedal, [u * 0.19 + side * 0.065 * v, v * 0.18, v * 0.123]);
      const face = [side * 0.16, 1, -1];
      quad(frame.dark, [tread(-0.5, 0), tread(0.5, 0), tread(0.5, 1), tread(-0.5, 1)], face);
      for (const u of [-0.43, 0.43]) strip(frame.chrome, tread(u, 0), tread(u, 1), face, 0.019, 0.007);
      for (const v of [0.22, 0.50, 0.78]) {
        strip(frame.plant, tread(-0.40, v), tread(0.40, v), face, 0.016, 0.005);
      }
    }
  }
  const [consoleAft, consoleFore] = LAYOUT.console.z;
  const consoleZ = (consoleFore + consoleAft) / 2;
  cube(frame.floor, [0, COCKPIT + 0.34, consoleZ], [0.57, 0.68, 0.63]);
  cube(frame.plant, [0, COCKPIT + 0.64, consoleZ], [0.65, 0.065, 0.64]);
  for (const side of SIDES) {
    const x = side * 0.265;
    rod(frame.chrome, [x, COCKPIT + 0.68, consoleZ - 0.24], [x, COCKPIT + 0.92, consoleZ - 0.36], 0.037);
    pipe(frame.leather, [x - 0.031, COCKPIT + 0.92, consoleZ - 0.36], [x + 0.031, COCKPIT + 0.92, consoleZ - 0.36], 0.023, 6);
    pipe(frame.chrome, [x, COCKPIT + 0.73, consoleZ + 0.24], [x, COCKPIT + 1.14, consoleZ + 0.24], 0.029, 6);
  }
  for (const x of [-0.83, -0.24, 0.24, 0.83]) {
    const z = 9.13 + Math.abs(x) * 0.31;
    cube(frame.dark, [x, COCKPIT + 0.32, z], [0.39, 0.59, 0.28]);
    for (const d of [-0.10, 0, 0.1]) cube(frame.lamp, [x + d, COCKPIT + 0.622, z], [0.054, 0.012, 0.10]);
  }
  for (const z of [4.6, 5.25, 5.95]) {
    const [, , crown] = canopyAt(z);
    cube(frame.lamp, [0, crown - 0.10, z], [0.12, 0.03, 0.16]);
  }
  draw(parent, M, frame, false);
}

const WING_STATIONS = [
  // out, trailing, leading, upper crown, lower crown
  [-0.76, -4.16,  4.82, 0.86, -0.36],
  [ 0.38, -4.42,  3.91, 0.85, -0.68],
  [ 1.61, -4.42,  2.35, 0.62, -0.76],
  [ 2.89, -4.96,  1.07, 0.47, -0.62],
  [ 4.30, -5.36, -0.35, 0.38, -0.48],
  [ 5.61, -5.73, -1.95, 0.28, -0.37],
  [ 6.74, -5.89, -3.31, 0.20, -0.26],
  [ 7.36, -5.44, -4.54, 0.105, -0.12],
];
const CHORD = [0, 0.065, 0.29, 0.61, 0.88, 1];
const UPPER = [0.13, 0.61, 1, 0.80, 0.34, 0.04];
const LOWER = [0.15, 0.48, 0.86, 1, 0.52, 0.06];
const sectionAt = (x) => rowAt(WING_STATIONS, x);
const wingPoint = (side, [x, trailing, leading, hi, lo], n, upper) =>
  [side * x, upper ? hi * UPPER[n] : lo * LOWER[n], mix(leading, trailing, CHORD[n])];

function wing(parent, M, side, halos, halo) {
  const root = group(parent, 'milano-wing');
  root.position.set(side * WING.root[0], WING.root[1], 0);
  const part = binsOf('wing', 'edge', 'blue', 'dark', 'gap', 'plant', 'rib', 'hot', 'ring', 'goldShade');
  const rings = (upper) => WING_STATIONS.map((row) => CHORD.map((_, i) => wingPoint(side, row, i, upper)));
  const [top, bottom] = [rings(true), rings(false)];
  for (let r = 1; r < top.length; r += 1) {
    for (const [skin, above] of [[top, true], [bottom, false]]) {
      for (let i = 1; i < CHORD.length; i += 1) {
        const corners = [skin[r - 1][i - 1], skin[r][i - 1], skin[r][i], skin[r - 1][i]];
        const uv = corners.map(([x, , z]) => above ? wingUV(side * x, z) : [side * x * 0.47, z * 0.45]);
        quad(part[above ? (i === 1 && r > 1 ? 'edge' : 'wing') : (i < 3 ? 'dark' : 'plant')], corners, above ? UP : DOWN, uv);
      }
    }
    for (const j of [0, CHORD.length - 1]) {
      quad(part[j === 0 && r > 1 ? 'edge' : 'blue'], [top[r - 1][j], top[r][j], bottom[r][j], bottom[r - 1][j]], j ? BACK : FRONT);
    }
  }
  for (const r of [0, top.length - 1]) {
    for (let j = 1; j < CHORD.length; j += 1) {
      quad(part[r ? 'edge' : 'dark'], [top[r][j - 1], top[r][j], bottom[r][j], bottom[r][j - 1]], [r ? side : -side, 0, 0]);
    }
  }

  // Lapped underskin transitions from the deep root to longer, thinner structural plates.
  for (let i = 0; i < 5; i += 1) {
    const x = 0.38 + i * 0.84;
    const on = (xx, iz, drop) => add(wingPoint(side, sectionAt(xx), iz, false), DOWN, drop);
    const a = on(x - 0.15, 2, 0.06);
    const b = add(on(x - 0.15, 4, 0.08), BACK, 0.17);
    const c = add(on(x + 0.62, 4, 0.52 - i * 0.060), BACK, 0.35);
    const d = add(on(x + 0.62, 2, 0.47 - i * 0.055), BACK, 0.31);
    quad(part[i % 2 ? 'dark' : 'plant'], [a, b, c, d], DOWN);
    quad(part.gap, [b, c, add(c, UP, 0.29), add(b, UP, 0.13)], BACK);
    quad(part.gap, [c, d, add(d, UP, 0.29), add(c, UP, 0.29)], [side, 0, 0]);
    strip(part.rib, a, b, DOWN, 0.044, 0);
    strip(part.plant, d, c, DOWN, 0.038, 0);
  }
  // Three hollow service barrels follow the sweep rather than projecting out of the wing.
  for (const x of [2.52, 3.26, 4]) {
    const row = sectionAt(x);
    const c = [side * x, row[4] - 0.05, row[2] - 0.62];
    const rootAt = (dx, y, z) => [c[0] + side * dx, c[1] + y, c[2] + z];
    const shoulders = [rootAt(-0.34, 0.33, 0.19), rootAt(0.35, 0.42, 0.19), rootAt(0.38, 0.48, -1.27), rootAt(-0.37, 0.32, -1.43)];
    const bed = [rootAt(-0.16, -0.11, 0.10), rootAt(0.16, -0.11, 0.10),
      rootAt(0.22, -0.07, -1.17), rootAt(-0.19, -0.06, -1.29)];
    quad(part.dark, shoulders, DOWN);
    quad(part.plant, bed, DOWN);
    quad(part.rib, [shoulders[0], shoulders[3], bed[3], bed[0]], [-side, -1, 0]);
    quad(part.plant, [shoulders[1], shoulders[2], bed[2], bed[1]], [side, -1, 0]);
    turned(part.plant, c, FRONT, [[-0.55, 0.19], [0.13, 0.253], [0.39, 0.217], [0.54, 0.137]], 10);
    turned(part.dark, c, FRONT, [[0.32, 0.093], [0.54, 0.137]], 10, true);
    disk(part.gap, add(c, FRONT, 0.32), FRONT, 0.102, 10);
  }
  for (const [span, chord, depth, radius] of [[1.76, 4, 0.44, 0.50], [3.52, 2, 0.39, 0.46]]) {
    const at = add(wingPoint(side, sectionAt(span), chord, false), DOWN, depth + 0.1);
    halos.push(liftRing(root, part, at, radius, halo));
  }
  draw(root, M, part);
  return root;
}

function feather(parent, M, side, i) {
  const pivot = group(parent, 'milano-blade');
  const [x, z] = BLADES.pivot;
  pivot.position.set(side * (x - 1.57 + i * 0.37), -0.30 - i * 0.22, z + 0.72 - i * 0.18);
  const part = binsOf('blue', 'blueLight', 'dark', 'edge', 'plant');
  const l = BLADES.long[i];
  const w = BLADES.wide * (1.50 - i * 0.14);
  const rows = [[0, 0.77, 0.09, 0], [0.16, 1, 0.142, 0.07], [0.67, 0.72, 0.125, 0.01], [0.92, 0.35, 0.075, -0.09], [1, 0.017, 0.013, -0.16]];
  const points = rows.map(([t, width, depth, sweep]) => {
    const centre = w * sweep;
    return [[side * t * l, 0, centre + width * w * 0.52], [side * t * l, depth, centre + width * w * 0.16],
      [side * t * l, 0.52 * depth, centre - width * w * 0.49], [side * t * l, -depth, centre - width * w * 0.19]];
  });
  for (let j = 1; j < points.length; j += 1) {
    for (let k = 0; k < 4; k += 1) {
      const next = (k + 1) % 4;
      const face = [points[j - 1][k], points[j][k], points[j][next], points[j - 1][next]];
      quad(part[['blueLight', 'blue', 'dark', 'plant'][k]], face, k < 2 ? UP : DOWN, face.map(([x, , z]) => [side * x * 0.45, z * 0.57]));
    }
    const [a, b] = [points[j - 1][0], points[j][0]];
    strip(part.edge, a, b, unit([0, 0.34, 1]), 0.057 * (1.12 - rows[j][0]), 0.006);
  }
  pipe(part.dark, [0, 0, 0], [side * 0.83, -0.023, -0.01], 0.14, 8);
  draw(pivot, M, part);
  return pivot;
}

let hazeTexture;
function haze(parent, centre, facing, diameter, material) {
  if (!hazeTexture) {
    hazeTexture = canvasTex(96, 96, (pen) => {
      const falloff = pen.createRadialGradient(48, 48, 0, 48, 48, 48);
      falloff.addColorStop(0, 'rgba(213,238,255,0.86)');
      falloff.addColorStop(0.40, 'rgba(138,192,255,0.43)');
      falloff.addColorStop(0.70, 'rgba(108,164,239,0.12)');
      falloff.addColorStop(1, 'rgba(108,164,239,0)');
      pen.fillStyle = falloff;
      pen.fillRect(0, 0, 96, 96);
    });
  }
  material.map ??= hazeTexture.clone();
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(diameter, diameter), material);
  halo.position.set(...centre);
  halo.quaternion.setFromUnitVectors(new THREE.Vector3(...FRONT), new THREE.Vector3(...facing));
  parent.add(halo);
  return halo;
}

function driveFace(parent, part, centre, axis, reach, r, halo, sides) {
  turned(part.rib, centre, axis, [[reach - 0.13, r * 0.92], [reach, r * 0.90], [reach, r * 0.79]], sides);
  turned(part.gap, centre, axis, [[reach - 0.24, r * 0.69], [reach, r * 0.79]], sides, true);
  turned(part.ring, centre, axis, [[reach - 0.20, r * 0.73], [reach - 0.20, r * 0.67]], sides);
  disk(part.hot, add(centre, axis, reach - 0.235), axis, r * 0.709, sides);
  return haze(parent, add(centre, axis, reach + 0.022), axis, r * 2.15, halo);
}

function liftRing(parent, part, c, r, halo) {
  turned(part.plant, c, DOWN, [[-0.17, r * 1.23], [0.095, r]], 10);
  turned(part.gap, c, DOWN, [[0.095, r], [0.095, r * 0.87]], 10, true);
  turned(part.ring, c, DOWN, [[0.096, r * 0.87], [0.096, r * 0.62]], 10);
  disk(part.hot, add(c, DOWN, 0.086), DOWN, r * 0.63, 10);
  return haze(parent, add(c, DOWN, 0.101), DOWN, r * 2.22, halo);
}

function propulsion(parent, M) {
  const fixed = binsOf('edge', 'blue', 'dark', 'gap', 'plant', 'rib', 'hot', 'ring');
  const nozzles = [];
  const halos = [];
  const halo = basic('#B3D6FF', { opacity: 0, additive: true, fog: false });
  for (const side of SIDES) {
    PODS.forEach(({ at: [x, y, z], r, long }, i) => {
      // The inner intakes break the leading edge. The smaller housings show behind it from above.
      const c = [side * x, y, z + (i ? 0 : 0.97)];
      const radius = r * (i ? 0.79 : 1.19);
      const reach = long / 2 + 0.18;
      const n = i ? 14 : 16;
      turned(fixed.plant, c, FRONT, [[-0.32, radius * 0.73], [0.30, radius],
        [0.78, radius * 0.98], [reach - 0.13, radius * 0.92]], n);
      turned(fixed.edge, c, FRONT, [[0.32, radius * 1.008], [0.38, radius * 1.006]], n);
      halos.push(driveFace(parent, fixed, c, FRONT, reach, radius, halo, n));
      for (let j = 0; j < 4; j += 1) {
        const a = TAU * (j + 0.5) / 4;
        const at = (along, rr) => [c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a), c[2] + along];
        strip(fixed.gap, at(0.56, radius * 0.986), at(reach - 0.17, radius * 0.936), [Math.cos(a), Math.sin(a), 0], 0.073, 0.035);
      }
      const pivot = group(parent, 'milano-nozzle');
      pivot.position.set(...c);
      const rear = binsOf('dark', 'gap', 'plant', 'rib', 'edge', 'hot', 'ring');
      const rearRadius = radius * 0.96;
      const rearReach = reach + (i ? 0.11 : 0.18);
      turned(rear.dark, [0, 0, 0], BACK, [[0.12, rearRadius * 0.66], [0.88, rearRadius]], n);
      turned(rear.plant, [0, 0, 0], BACK, [[0.88, rearRadius], [rearReach - 0.13, rearRadius * 0.92]], n);
      turned(rear.edge, [0, 0, 0], BACK, [[0.90, rearRadius * 1.008], [0.98, rearRadius * 1.007]], n);
      halos.push(driveFace(pivot, rear, [0, 0, 0], BACK, rearReach, rearRadius, halo, n));
      draw(pivot, M, rear);
      nozzles.push(pivot);

      // Conduits rise into the roots beside the intake neck and disappear under overlapping armour.
      const [cx, cy, cz] = c;
      const mount = [side * (i ? 4.11 : 2.95), i ? 4.03 : 4.37, cz + 0.13];
      const spine = [
        [mount[0] - side * 0.42, mount[1] + 0.33, cz + 1.62], [mount[0], mount[1] + 0.17, cz - 1.00],
        [cx + side * radius * 0.62, cy + radius * 0.69, cz - 0.64], [cx + side * radius * 0.55, cy + radius * 0.81, cz + 0.74],
      ];
      const webs = spine.map((point, j) => add(point, DOWN, [0.14, 0.37, 0.17, 0.32][j]));
      quad(fixed.blue, spine, UP);
      quad(fixed.dark, webs, DOWN);
      quad(fixed.plant, [spine[1], spine[2], webs[2], webs[1]], BACK);
      quad(fixed.rib, [spine[2], spine[3], webs[3], webs[2]], [side, 0, 0]);
      quad(fixed.blue, [spine[3], spine[0], webs[0], webs[3]], FRONT);
      const beds = [[-1.48, 0.47, 0.81], [-0.66, 0.98, i ? 1.66 : 1.18],
        [0.33, 1.04, i ? 1.94 : 1.49], [reach - 0.09, 0.58, 0.82]];
      const shells = beds.map(([dz, w, high]) => [
        [cx - side * radius * (w + 0.22), cy + radius * 0.54, cz + dz],
        [cx - side * radius * w * 0.64, cy + radius * (high + 0.12), cz + dz],
        [cx - side * radius * w * 0.11, cy + radius * (high + 0.28), cz + dz],
        [cx + side * radius * w * 0.62, cy + radius * (high - 0.13), cz + dz],
        [cx + side * radius * w, cy + radius * 0.31, cz + dz],
      ]);
      for (let j = 1; j < shells.length; j += 1) {
        const [a, b] = [shells[j - 1], shells[j]];
        for (let l = 1; l < a.length; l += 1) {
          const skin = [a[l - 1], b[l - 1], b[l], a[l]];
          quad(fixed[l === 1 ? 'blue' : 'plant'], skin, [side * (l - 2), 1, 0], skin.map(([x, y, z]) => [Math.hypot(x, y) * 0.56, z * 0.55]));
        }
        strip(fixed.gap, b[1], b[2], UP, 0.082, 0.025);
        strip(fixed.gap, b[2], b[3], UP, 0.068, 0.014);
        const heel = add(a[0], sub(a[1], a[0]), 0.44);
        const toe = add(b[0], sub(b[1], b[0]), 0.46);
        strip(fixed.rib, heel, toe, unit([-side, 1, 0]), 0.061, 0.037);
      }
    });
    for (const [x, y, z, r] of [[1.14, 1.67, 2.15, 0.49], [1.40, 1.48, 0.14, 0.51], [1.66, 1.37, -2.13, 0.54]]) {
      halos.push(liftRing(parent, fixed, [side * x, y, z], r, halo));
    }
  }
  draw(parent, M, fixed);
  return { nozzles, halos, halo };
}

function landingGear(parent, M) {
  const mould = binsOf('dark', 'blue', 'plant', 'gap');
  for (const [x, z] of PADS) {
    const front = z > 0;
    const side = Math.sign(x);
    const top = front ? 2.72 : 1.58;
    const within = [front ? side * 1.82 : x, top, z];
    const pad = leg(parent, within);
    pad.name = 'milano-landing-gear';
    const parts = binsOf('dark', 'plant', 'chrome', 'gap');
    if (front) {
      const c = [x, 0.71, z];
      turned(mould.dark, c, UP, [[0.22, 0.16], [0.54, 0.27], [0.94, 0.29], [1.25, 0.36]], 9);
      disk(mould.gap, add(c, UP, 0.22), DOWN, 0.16, 9);
      const panel = (dx, y, dz) => [x + side * dx, y, z + dz];
      const spine = [panel(-0.56, 2.82, -0.54), panel(-0.49, 2.65, 0.62),
        panel(0.27, 1.20, 0.28), panel(0.32, 1.43, -0.33)];
      const root = [panel(-0.53, 2.17, -0.54), panel(-0.52, 2.10, 0.62),
        panel(0.11, 1.01, 0.22), panel(0.13, 1.16, -0.39)];
      quad(mould.blue, spine, [side, 1, 0]);
      quad(mould.dark, root, DOWN);
      for (const [a, b, face] of [[0, 1, [-side, 0, 0]], [1, 2, FRONT], [2, 3, [side, 0, 0]], [3, 0, BACK]]) {
        quad(mould.plant, [spine[a], spine[b], root[b], root[a]], face);
      }
      pipe(mould.plant, [x + side * 0.14, 1.53, z + 0.03], [x + side * 0.13, 2.40, z], 0.076, 7);
    }
    pipe(parts.dark, [x, 0.20, z - 0.02], [x - side * 0.06, 0.69, z + 0.11], 0.144, 8);
    pipe(parts.chrome, [x, 0.18, z - 0.024], [x - side * 0.05, 0.47, z + 0.05], 0.089, 7);
    const row = [[-0.47, 0.09, 0.13], [-0.34, 0.18, 0.17], [0.32, 0.18, 0.16], [0.45, 0.10, 0.11]];
    for (let i = 1; i < row.length; i += 1) {
      const [a, b] = [row[i - 1], row[i]];
      const at = ([dz, half, h], s, face) => [x + s * half, face ? h : 0, z + dz];
      quad(parts.plant, [at(a, -1, 1), at(b, -1, 1), at(b, 1, 1), at(a, 1, 1)], UP);
      for (const s of SIDES) quad(parts.dark, [at(a, s, 0), at(b, s, 0), at(b, s, 1), at(a, s, 1)], [s, 0, 0]);
    }
    cube(parts.gap, [x, 0.031, z], [0.24, 0.062, 0.72]);
    draw(pad, M, parts);
  }
  draw(group(parent, 'milano-gear-fairings'), M, mould);
}

export function build(g) {
  const M = paints();
  const exterior = group(g, 'milano-exterior');
  const panels = binsOf('gold', 'goldShade', 'band', 'blue', 'blueLight', 'slate', 'dark', 'edge', 'plant', 'chrome', 'rib', 'gap', 'mark', 'window');
  shell(exterior, M, panels);
  aftWindow(panels);
  shoulders(panels);
  cowlFittings(panels);
  draw(exterior, M, panels);
  const windowCover = group(g, 'milano-canopy-skin');
  glazing(windowCover, M);
  const { nozzles, halos, halo } = propulsion(group(g, 'milano-propulsion'), M);
  const wingArea = group(g, 'milano-wings');
  const wings = SIDES.map((side) => wing(wingArea, M, side, halos, halo));
  const blades = wings.flatMap((part, i) => BLADES.long.map((_, j) => feather(part, M, SIDES[i], j)));
  landingGear(g, M);

  const dim = new THREE.Color('#505D70');
  const soft = new THREE.Color('#7D94AB');
  const bright = new THREE.Color('#F4FAFF');
  const kit = { k: 0, s: 0, level: 0 };
  kit.pose = (k, s = 0) => {
    const { raise, fan, blades: turns } = poseOf(k);
    const liftCant = Math.min(1, raise / WING.lift);
    SIDES.forEach((side, i) => {
      wings[i].rotation.z = side * raise;
      turns.forEach((turn, j) => {
        const blade = blades[i * turns.length + j];
        blade.rotation.y = side * turn;
        blade.rotation.z = side * mix(BLADES.rise[j], BLADES.liftRise[j], liftCant) * fan;
      });
    });
    for (const nozzle of nozzles) nozzle.rotation.x = -SWIVEL * s;
    kit.k = k;
    kit.s = s;
  };
  kit.burn = (level) => {
    const power = THREE.MathUtils.clamp(level, 0, 1);
    const lit = power > 0.02 ? 0.28 + 0.72 * power : 0;
    M.hot.color.copy(dim).lerp(bright, lit);
    M.ring.color.copy(soft).lerp(bright, lit);
    halo.opacity = 0.73 * lit;
    for (const glow of halos) glow.visible = lit > 0;
    kit.level = level;
  };
  g.userData.milano = kit;
  kit.pose(0, 0);
  kit.burn(0);
  return { body: g, wings, blades, pods: nozzles, windowCover };
}
