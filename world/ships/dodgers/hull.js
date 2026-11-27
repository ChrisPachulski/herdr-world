// The silver, teal-trimmed Protectorate cruiser in board frames 01–13, 40 and 45–46.
// Hull metres: +z forward, +y up, +x port. Bearings start at the crown of the hull.
import { THREE, glow, std } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { BODY, LENGTH, NACELLE, PYLON, FIN, WINGLETS, CANOPY, FLANK, TURRET, LEGS, atT, radiusAt, axisAt } from './plan.js';
import { PAL, TAU, cel, lit, rod, clamp, smooth } from './kit.js';

const SIDES = [1, -1];
const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const WHITE = '#FFFFFF';
const SEAM = '#4A627B';
const BOW = 0.956;
const STROKE = 0.95;
const WELL = { aft: TURRET.t - TURRET.hatch / (2 * LENGTH), fore: TURRET.t + TURRET.hatch / (2 * LENGTH),
  angle: Math.asin(TURRET.hatch / (2 * BODY.r)), depth: 0.28 };
const top = (t) => axisAt(t) + radiusAt(t);
const keel = (t) => axisAt(t) - radiusAt(t);

function mesh(g, name, geometry, material, at = [0, 0, 0]) {
  const object = new THREE.Mesh(geometry, material);
  object.name = name;
  object.position.set(...at);
  g.add(object);
  return object;
}

function group(g, name, at = [0, 0, 0]) {
  const object = new THREE.Group();
  object.name = name;
  object.position.set(...at);
  g.add(object);
  return object;
}

function geometry(position, index, uv) {
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  if (uv) result.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  result.setIndex(index);
  result.computeVertexNormals();
  return result;
}

// Indexed surface with a separate seam in the UVs. The optional opening is bounded by grid rows.
function surface(rows, columns, point, omit = () => false) {
  const position = [], uv = [], index = [];
  for (const u of rows) for (const v of columns) {
    position.push(...point(u, v));
    uv.push(u, v);
  }
  const stride = columns.length;
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < stride - 1; j += 1) {
      if (omit(rows[i], columns[j])) continue;
      const a = i * stride + j;
      const b = a + stride;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return geometry(position, index, uv);
}

const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
const skin = (t, b, lift = 0) => [
  (radiusAt(t) + lift) * Math.sin(b), axisAt(t) + (radiusAt(t) + lift) * Math.cos(b), atT(t),
];

// A spun profile, given as [axial position, radius] pairs from aft to fore. Normalise the
// intervals for paint and use matching normals on either side of the texture seam.
function spin(profile, sides, { texStart = profile[0][0], texEnd = profile.at(-1)[0] } = {}) {
  const us = profile.map(([z]) => (z - texStart) / (texEnd - texStart));
  const byU = new Map(us.map((u, i) => [u, profile[i]]));
  const shape = surface(us, steps(sides), (u, v) => {
    const [z, r] = byU.get(u);
    const b = TAU * v;
    return [r * Math.sin(b), r * Math.cos(b), z];
  });
  joinNormals(shape, us.length, sides + 1);
  return shape;
}

function joinNormals(shape, rows, stride) {
  const normals = shape.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < rows; i += 1) {
    const first = i * stride;
    const last = first + stride - 1;
    a.fromBufferAttribute(normals, first).add(b.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, a.x, a.y, a.z);
    normals.setXYZ(last, a.x, a.y, a.z);
  }
}

// Lamps sit a little proud of their rim. A shallow lens catches light without a point light.
function lens(g, name, at, normal, rx, ry, color, rim = PAL.ink, segments = 10) {
  const frame = new THREE.Group();
  frame.position.set(...at);
  frame.quaternion.setFromUnitVectors(FORWARD, new THREE.Vector3(...normal).normalize());
  g.add(frame);
  const bezel = mesh(frame, '', new THREE.CircleGeometry(1, segments), cel(rim));
  const border = Math.min(0.022, rx * 0.18);
  bezel.scale.set(rx + border, ry + border, 1);
  const light = mesh(frame, name, new THREE.SphereGeometry(1, segments, 2, 0, TAU, 0, Math.PI / 2), color);
  light.rotation.x = Math.PI / 2;
  light.scale.set(rx, 0.032, ry);
  light.position.z = 0.003;
  return light;
}

function canvasTexture(w, h, draw, flipY = false) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = flipY;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function path(pen, points, fill, stroke, weight = 2) {
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  if (fill) {
    pen.closePath();
    pen.fillStyle = fill;
    pen.fill();
  }
  if (stroke) {
    pen.lineWidth = weight;
    pen.strokeStyle = stroke;
    pen.stroke();
  }
}

function ellipse(pen, x, y, w, h, fill, stroke, weight = 2) {
  pen.beginPath();
  pen.ellipse(x, y, w, h, 0, 0, TAU);
  pen.fillStyle = fill;
  pen.fill();
  if (stroke) {
    pen.lineWidth = weight;
    pen.strokeStyle = stroke;
    pen.stroke();
  }
}

function rolloff(pen, w, h, stops) {
  const shade = pen.createLinearGradient(0, 0, 0, h);
  stops.forEach(([v, color]) => shade.addColorStop(v, color));
  pen.globalCompositeOperation = 'multiply';
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

const cream = () => cel('#E7E2B2', { emissive: '#8B7948' });
const shade = (color, under) => cel(color, { emissive: under });
const silver = () => shade(PAL.hull, '#25272B');
const darkTeal = () => shade(PAL.tealDeep, '#06242E');

const LAMP_T = [0.308, 0.346];
const SMALL_T = [0.263, 0.279, 0.294];
const OVAL_T = [0.755, 0.774, 0.793];

function hullPaint() {
  return canvasTexture(2048, 1024, (pen, w, h) => {
    pen.fillStyle = PAL.hull;
    pen.fillRect(0, 0, w, h);
    pen.lineJoin = 'round';
    for (const side of SIDES) {
      const x = (t) => t * w;
      const y = (b) => h * (side > 0 ? b / TAU : 1 - b / TAU);
      const paint = (points, fill, stroke, weight) => path(pen, points.map(([t, b]) => [x(t), y(b)]), fill, stroke, weight);
      const panel = (t0, t1, b0, b1, fill, stroke = SEAM) =>
        paint([[t0, b0], [t1, b0], [t1, b1], [t0, b1], [t0, b0]], fill, stroke);
      const oval = (t, b, a, r, fill, stroke) =>
        ellipse(pen, x(t), y(b), a * w / LENGTH, r * h / (TAU * Math.max(radiusAt(t), 0.1)), fill, stroke);

      // Top field and the long pointed silver window band with three dark oval fittings.
      pen.beginPath();
      pen.moveTo(x(0.06), y(0));
      pen.lineTo(x(0.91), y(0));
      pen.bezierCurveTo(x(0.87), y(0.83), x(0.80), y(1.21), x(0.67), y(1.21));
      pen.bezierCurveTo(x(0.46), y(1.24), x(0.27), y(1.17), x(0.17), y(0.85));
      pen.quadraticCurveTo(x(0.09), y(0.57), x(0.06), y(0));
      pen.fillStyle = PAL.teal;
      pen.fill();
      pen.strokeStyle = SEAM;
      pen.lineWidth = 2;
      pen.stroke();

      pen.beginPath();
      pen.moveTo(x(0.22), y(1.045));
      pen.bezierCurveTo(x(0.39), y(0.82), x(0.7), y(0.60), x(0.813), y(0.68));
      pen.quadraticCurveTo(x(0.845), y(0.71), x(0.798), y(0.88));
      pen.bezierCurveTo(x(0.72), y(1.025), x(0.4), y(1.13), x(0.22), y(1.045));
      pen.fillStyle = '#EFF0EB';
      pen.fill();
      pen.strokeStyle = SEAM;
      pen.lineWidth = 1.7;
      pen.stroke();

      const { slot, square, dots, oval: nose } = FLANK;
      const halfSlot = slot.high / (2 * BODY.r);
      panel(...slot.t, slot.bearing - halfSlot, slot.bearing + halfSlot, PAL.slot, '#303D50');
      paint([[slot.t[0], slot.bearing + halfSlot], [slot.t[1], slot.bearing + halfSlot]], null, '#C1C8CA', 2);
      const wSquare = square.size * square.long / (2 * LENGTH);
      const hSquare = square.size / (2 * BODY.r);
      panel(square.t - wSquare, square.t + wSquare, square.bearing - hSquare, square.bearing + hSquare, '#CCD1D2');
      for (const t of [dots.t - 0.004, dots.t + 0.005]) oval(t, 1.88, 0.034, 0.034, '#EEF8D0', PAL.ink);
      oval(nose.t, nose.bearing, 0.245, 0.064, PAL.tealDeep, PAL.ink);
      oval(nose.t + 0.001, nose.bearing - 0.015, 0.174, 0.014, '#55AFC1');

      // The stepped access panels wrap through the keel but leave silver around the turret well.
      paint([[0.71, 2.64], [0.815, 2.64], [0.805, Math.PI], [0.706, Math.PI]], PAL.teal, PAL.tealDeep);
      paint([[0.45, 2.51], [0.495, 2.51], [0.495, 2.58], [0.55, 2.58], [0.55, 2.91],
        [0.536, 2.91], [0.536, Math.PI], [0.429, Math.PI], [0.429, 2.8], [0.45, 2.8]], PAL.teal, PAL.tealDeep);
      paint([[0.257, 2.24], [0.289, 2.24], [0.282, 1.99], [0.371, 1.99],
        [0.397, Math.PI], [0.25, Math.PI]], PAL.tealFlank, PAL.tealDeep);
      paint([[0.064, 2.95], [0.108, 2.55], [0.206, 2.32], [0.244, 2.51], [0.262, Math.PI],
        [0.079, Math.PI], [0.064, 2.95]], '#BBC9CC', '#677B8B', 2);
      oval(0.175, 2.72, 0.55, 0.16, '#E9EDCF', '#698288');
      for (const t of [0.12, 0.204, 0.41, 0.57, 0.68, 0.855]) {
        paint([[t, 2.25], [t + 0.013, 2.68], [t + 0.013, Math.PI]], null, SEAM, 1.8);
        for (const b of [2.52, 2.84]) oval(t + 0.02, b, 0.023, 0.026, '#BBC1C5', SEAM, 1);
      }
      for (const t of [0.43, 0.5, 0.56]) paint([[t, 0.78], [t + 0.007, 1.04]], null, SEAM, 1.7);

      // Turquoise stern cap, with two restrained divisions.
      panel(0, 0.036, 0, Math.PI, PAL.tealDeep, null);
      paint([[0.036, 0], [0.036, Math.PI]], null, SEAM);
      for (const b of [0.74, 1.64]) paint([[0.002, b], [0.035, b]], null, PAL.ink);
    }
    rolloff(pen, w, h, [[0, '#FFFFFF'], [0.12, '#FFFFFF'], [0.18, '#D6D9DC'],
      [0.24, '#A4A9AC'], [0.29, '#7A8085'], [0.35, '#959D9F'], [0.41, '#BBC4C6'], [0.5, '#DFE4E4'],
      [0.59, '#BBC4C6'], [0.65, '#959D9F'], [0.71, '#7A8085'], [0.76, '#A4A9AC'],
      [0.82, '#D6D9DC'], [0.88, '#FFFFFF'], [1, '#FFFFFF']]);
  });
}

function body(g) {
  const rows = [0, 0.006, 0.016, 0.036, 0.05, 0.073, 0.1, 0.14, 0.19, 0.25, 0.31, 0.36, 0.43, 0.5, 0.57,
    WELL.aft, WELL.fore, 0.69, 0.76, 0.79, 0.83, 0.87, 0.90, 0.926, BOW];
  const left = 0.5 - WELL.angle / TAU, right = 0.5 + WELL.angle / TAU;
  const columns = [...steps(30).filter((v) => v < left || v > right), left, 0.5, right].sort((a, b) => a - b);
  const shape = surface(rows, columns, (t, v) => skin(t, v * TAU), (t, v) => t === WELL.aft && v >= left && v < right);
  joinNormals(shape, rows.length, columns.length);
  const finish = std('#D6DCDF', { rough: 0.74, metal: 0.12, emissive: '#E2E5E3', ei: 0.47, flat: false });
  finish.map = hullPaint();
  finish.emissiveMap = finish.map;
  mesh(g, 'dodgers-body', shape, finish);

  const base = atT(BOW), r = radiusAt(BOW);
  const collar = [[base - 0.021, r - 0.018], [base, r + 0.019], [base + 0.17, r + 0.004], [base + 0.21, r - 0.057]];
  const cone = [[base + 0.19, r - 0.06], [base + 0.27, r - 0.077], [base + 0.5, r * 0.68],
    [BODY.nose - 0.11, r * 0.25], [BODY.nose - 0.025, r * 0.08], [BODY.nose, 0]];
  const capY = axisAt(BOW) + 0.025;
  const rimPaint = canvasTexture(128, 512, (pen, w, h) => {
    pen.fillStyle = '#08798C';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i += 1) {
      const y = (i + 0.5) * h / 14;
      ellipse(pen, w * 0.54, y, 6, 3.2, '#B5CED1', '#284C64');
      if (i % 2 === 0) path(pen, [[0, y - 13], [w, y - 13]], null, '#154759');
    }
    pen.fillStyle = '#235466';
    pen.fillRect(w - 8, 0, 8, h);
  });
  mesh(g, 'dodgers-bow-collar', spin(collar, 24), cel(WHITE, { map: rimPaint, emissive: '#061F27' }), [0, capY, 0]);
  mesh(g, 'dodgers-bow-cone', spin(cone, 28), shade('#72B9C0', '#173136'), [0, capY, 0]);
}

// The small paired ovals are one mesh per station so the two sides share the same fitting.
function pairedOvals(g, name, at, point, uRadius, vRadius, material) {
  for (const u of at) {
    const position = [], index = [];
    for (const side of SIDES) {
      const start = position.length / 3;
      position.push(...point(u, side, 0, u));
      for (let i = 0; i < 12; i += 1) {
        const b = i * TAU / 12;
        position.push(...point(u + uRadius * Math.cos(b), side, vRadius * Math.sin(b), u));
        index.push(start, start + 1 + i, start + 1 + (i + 1) % 12);
      }
    }
    mesh(g, name, geometry(position, index), material);
  }
}

function canopy(g) {
  const start = CANOPY.aft.t[0] - 0.04;
  const end = start + 4.36 / LENGTH;
  const profile = [[0, 0.18, 0.02], [0.10, 0.37, 0.12], [0.24, 0.65, 0.28], [0.45, 0.92, 0.50],
    [0.65, 1.02, 0.62], [0.78, 0.99, 0.65], [0.86, 0.96, 0.58], [0.94, 0.91, 0.38], [1, 0.75, -0.04]];
  function at(u, v, rise = 0) {
    const hi = profile.findIndex(([t]) => t >= u && t > 0);
    const [a, wa, ha] = profile[hi - 1], [b, wb, hb] = profile[hi];
    const f = (u - a) / (b - a);
    const t = start + (end - start) * u;
    const angle = (v - 0.5) * Math.PI;
    const width = wa + (wb - wa) * f;
    const height = ha + (hb - ha) * f;
    return [(width + rise) * Math.sin(angle), top(t) - 0.25 + (height + 0.25 + rise) * Math.cos(angle), atT(t)];
  }
  const foil = canvasTexture(512, 256, (pen, w, h) => {
    pen.fillStyle = '#075A6C';
    pen.fillRect(0, 0, w, h);
    path(pen, [[0, 0.30 * h], [0.76 * w, 0.29 * h], [0.88 * w, 0.36 * h], [0.88 * w, 0.64 * h],
      [0.76 * w, 0.71 * h], [0, 0.70 * h]], '#A5CCCE');
    for (const side of SIDES) {
      const v = (k) => (0.5 + side * k) * h;
      path(pen, [[0.77 * w, v(0.24)], [0.87 * w, v(0.18)], [0.962 * w, v(0)],
        [0.99 * w, v(0)], [0.975 * w, v(0.45)], [0.89 * w, v(0.42)], [0.765 * w, v(0.38)]],
        '#E9EDC7', '#284B56', 2.5);
      for (let i = 1; i <= 4; i += 1) {
        path(pen, [[(0.77 + i * 0.042) * w, v(0.24 - i * 0.046)],
          [(0.765 + i * 0.042) * w, v(0.381 + i * 0.012)]], null, '#4B6668', 2.5);
      }
    }
  });
  mesh(g, 'dodgers-canopy-aft', surface(profile.map(([u]) => u), steps(14), at), cel(WHITE, { map: foil, emissive: '#152D32' }));
  const windowAt = (u, side, dy, center) => {
    const y = at(center, 0.82)[1] + dy;
    const bottom = at(u, 1)[1];
    const bearing = Math.acos(clamp((y - bottom) / (at(u, 0.5)[1] - bottom)));
    return at(u, 0.5 + side * bearing / Math.PI, 0.026);
  };
  pairedOvals(g, 'dodgers-oval-aft', [0.40, 0.52, 0.64], windowAt,
    0.026, 0.106, cel('#E8E8B9', { side: THREE.DoubleSide, emissive: '#9A8C62' }));

  const ridge = CANOPY.fore.t;
  mesh(g, 'dodgers-canopy-fore', surface(steps(8), steps(8), (u, v) => {
    const t = ridge[0] + (ridge[1] - ridge[0]) * u;
    const k = Math.sin(Math.PI * u) ** 0.72;
    const b = (v - 0.5) * Math.PI;
    return [0.63 * k * Math.sin(b), top(t) - 0.1 + (0.1 + 0.14 * k) * Math.cos(b), atT(t)];
  }), shade('#3CA6B9', '#17383E'));
  pairedOvals(g, 'dodgers-oval-fore', OVAL_T,
    (u, side, v) => skin(u, side * 0.81 + v, 0.023), 0.0055, 0.024, cel('#384D5D', { side: THREE.DoubleSide }));
  for (const t of [0.385, 0.415, 0.445]) lens(g, '', skin(t, 0, 0.005), [0, 1, 0], 0.085, 0.25, cream(), PAL.tealDeep);
  const base = mesh(g, 'dodgers-beacon-base', new THREE.BoxGeometry(0.26, 0.09, 0.42), silver(), [0, top(0.562) + 0.1, atT(0.562)]);
  mesh(base, 'dodgers-roof-beacon', new THREE.SphereGeometry(0.085, 10, 5), lit('#FF251F'), [0, 0.067, 0]);
  glow(base, '#FF382D', 0.66, 0, 0.11, 0, 0.82);
  lens(g, 'dodgers-roof-fitting', skin(0.635, 0, 0.135), [0, 1, 0], 0.10, 0.18, cel('#B6C4C7'), PAL.tealDeep);
}

function fin(g) {
  const root = BODY.axis + BODY.r - 0.10;
  const [first, ...points] = FIN.outline;
  const p = ([t, h]) => new THREE.Vector2(atT(t), root + h);
  const silhouette = new THREE.Shape();
  silhouette.moveTo(...p(first).toArray());
  silhouette.splineThru(points.slice(0, FIN.lead + 2).map(p));
  points.slice(FIN.lead + 2).forEach((point) => silhouette.lineTo(...p(point).toArray()));
  silhouette.closePath();

  const half = FIN.thick / 2;
  const thick = new THREE.ExtrudeGeometry(silhouette, { depth: 2 * half, bevelEnabled: true,
    bevelThickness: 0.025, bevelSize: -0.024, bevelSegments: 1, curveSegments: 3 });
  thick.rotateY(-Math.PI / 2);
  thick.translate(half, 0, 0);
  const { position, uv } = thick.attributes;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, clamp((position.getZ(i) + 12.4) / 8.7), clamp((position.getY(i) - root) / 2.85));
  }
  const grey = canvasTexture(32, 128, (pen, w, h) => {
    const light = pen.createLinearGradient(0, 0, w, h);
    light.addColorStop(0, '#9BA5A9');
    light.addColorStop(0.48, '#B1B7B9');
    light.addColorStop(0.91, '#C2C8C8');
    light.addColorStop(1, '#DBDDDA');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  });
  mesh(g, 'dodgers-fin', thick, cel(WHITE, { map: grey, emissive: '#1E2329' }));

  const [a, b] = FIN.outline.slice(8, 10).map(p);
  const edge = (y) => b.x + (a.x - b.x) * (y - b.y) / (a.y - b.y);
  const y0 = root + FIN.panel.foot, y1 = root + FIN.panel.top;
  const strip = (y, x) => [x, y, edge(y) - 0.007];
  const rim = [...strip(y0, -half), ...strip(y0, half), ...strip(y1, -half), ...strip(y1, half)];
  mesh(g, 'dodgers-fin-trailing-edge', geometry(rim, [0, 2, 1, 1, 2, 3]), darkTeal());

  const spike = spin([[-0.40, 0], [-0.34, 0.045], [-0.12, 0.084], [0.12, 0.068], [0.32, 0]], 8);
  spike.scale(3, 0.66, 1);
  const spikeMat = shade('#B0CDD0', '#263D46');
  for (const k of [0.2, 0.5, 0.8]) {
    const y = y0 + (y1 - y0) * k;
    mesh(g, 'dodgers-fin-spike', spike, spikeMat, [0, y, edge(y) + 0.13]);
  }

  for (const s of SIDES) {
    const face = 0.001 + half + 0.025;
    const position = [...strip(y0, s * face), ...strip(y1, s * face),
      s * face, y0, edge(y0) + FIN.panel.wide + 0.13, s * face, y1, edge(y1) + FIN.panel.wide - 0.16];
    const material = cel('#07657A', { emissive: '#062A35', side: THREE.DoubleSide });
    mesh(g, 'dodgers-fin-panel', geometry(position, [0, 2, 1, 1, 2, 3]), material);
  }

  const podY = root + 1.15, podZ = atT(0.107);
  const pod = spin([[-1.1, 0], [-0.61, 0.116], [-0.15, 0.181], [0.36, 0.20], [0.66, 0.156], [0.79, 0.075], [0.81, 0]], 14);
  pod.scale(1.34, 0.78, 1);
  mesh(g, 'dodgers-fin-pod', pod, shade('#71AFB5', '#193B40'), [0, podY, podZ]);
  for (const s of SIDES) for (const [z, x] of [[-0.27, 0.217], [0.47, 0.247]]) {
    lens(g, '', [s * x, podY, podZ + z], [s, 0, 0], 0.044, 0.044, cream(), '#84BCC2');
  }
}

// Spanwise elliptical sections yield a thin curved leading edge and a rounded trailing edge.
function foil(g, name, side, sections, material, segments = 12) {
  const us = steps(sections.length - 1);
  const shape = surface(us, steps(segments), (u, v) => {
    const [x, y, z, chord, thick, wrap] = sections[Math.round(u * (sections.length - 1))];
    const b = TAU * v;
    const high = y + side * thick * Math.sin(b);
    const along = z + chord * Math.cos(b);
    if (wrap === undefined) return [side * x, high, along];
    const t = (along - BODY.tail) / LENGTH;
    const flank = Math.sqrt(Math.max(0, radiusAt(t) ** 2 - (high - axisAt(t)) ** 2));
    return [side * (flank + wrap), high, along];
  });
  const stride = segments + 1;
  joinNormals(shape, us.length, stride);
  const { position, normal } = shape.attributes;
  const tangent = new THREE.Vector3(), flank = new THREE.Vector3();
  for (let row = 0; row < sections.length; row += 1) {
    const wrap = sections[row][5];
    if (wrap === undefined || wrap > 0.06) break;
    for (let column = 0; column < stride; column += 1) {
      const i = row * stride + column;
      const t = (position.getZ(i) - BODY.tail) / LENGTH;
      const bearing = Math.atan2(position.getX(i), position.getY(i) - axisAt(t));
      const rise = axisAt(t + 0.001) - axisAt(t - 0.001);
      const grow = radiusAt(t + 0.001) - radiusAt(t - 0.001);
      const slope = (grow + Math.cos(bearing) * rise) / (0.002 * LENGTH);
      flank.set(Math.sin(bearing), Math.cos(bearing), -slope).normalize();
      tangent.fromBufferAttribute(normal, i).lerp(flank, wrap < 0 ? 1 : 0.55).normalize();
      normal.setXYZ(i, tangent.x, tangent.y, tangent.z);
    }
  }
  mesh(g, name, shape, material);
}

function strakes(g) {
  const steel = canvasTexture(128, 128, (pen, w, h) => {
    pen.fillStyle = '#79ADB9';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#42758F';
    pen.fillRect(0, h * 0.25, w, h * 0.5);
    path(pen, [[0, h * 0.25], [w, h * 0.25]], null, '#43758A', 1.5);
    path(pen, [[0, h * 0.75], [w, h * 0.75]], null, '#43758A', 1.5);
  });
  const [back, front] = WINGLETS.t;
  for (const s of SIDES) {
    foil(g, 'dodgers-winglet', s, [[0.62, 4.83, atT((back + front) / 2) + 0.34, 1.12, 0.13],
      [1.05, 4.97, atT(0.068), 0.96, 0.118], [1.49, 5.15, atT(0.05), 0.76, 0.074],
      [1.87, 5.29, atT(0.028), 0.46, 0.045], [2.16, 5.38, atT(back) - 0.46, 0.22, 0.025],
      [2.29, 5.40, atT(back) - WINGLETS.rake, 0, 0]], cel(WHITE, { map: steel, emissive: '#1B3744' }));
  }
}

function flanks(g) {
  const { slot, ports, green } = FLANK;
  const pipe = shade('#8393A4', '#1D2636');
  const sleeve = shade('#A9B6C4', '#263140');
  for (const s of SIDES) {
    const flank = (t, b, lift = 0.014) => skin(t, s * b, lift);
    const lamp = (name, t, b, rx, ry, mat = cream(), rim) =>
      lens(g, name, flank(t, b), [s * Math.sin(b), Math.cos(b), 0], rx, ry, mat, rim);
    const [a, b] = slot.t;
    const end = (t, lift) => flank(t, slot.bearing, lift);
    const rates = new Map([[0, 0.014], [0.016, 0.091], [0.045, 0.098], [0.3, 0.098], [0.57, 0.098],
      [0.96, 0.098], [0.99, 0.072], [1, 0.014]]);
    const barrel = surface([...rates.keys()], steps(10), (u, v) => {
      const [x, y, z] = end(a + 0.005 + (b - a - 0.01) * u, 0.078);
      const r = rates.get(u);
      return [x + r * Math.sin(TAU * v), y + r * Math.cos(TAU * v), z];
    });
    joinNormals(barrel, rates.size, 11);
    mesh(g, 'dodgers-slot-tube', barrel, pipe);
    for (const u of [0.09, 0.30, 0.58, 0.83]) {
      const t = a + u * (b - a);
      const [sx, sy, sz] = end(t, 0.073);
      const band = new THREE.CylinderGeometry(0.122, 0.122, 0.154, 8);
      band.rotateX(Math.PI / 2);
      mesh(g, 'dodgers-pipe-band', band, sleeve, [sx, sy, sz]);
      const bracket = mesh(g, 'dodgers-pipe-bracket', new THREE.BoxGeometry(0.16, 0.19, 0.23), pipe, [sx - s * 0.03, sy + 0.087, sz]);
      bracket.rotation.z = -s * 0.14;
    }
    for (const t of LAMP_T) {
      lamp('dodgers-lamp', t, 2.15, 0.211, 0.201, cream(), '#357C8A');
      glow(g, '#FFF0B5', 0.98, ...flank(t, 2.15, 0.20), 0.72);
    }
    for (const t of SMALL_T) {
      lamp('dodgers-lamp-pin', t, 2.14, 0.082, 0.082, cream(), '#465B68');
      glow(g, '#FFF0B5', 0.37, ...flank(t, 2.14, 0.10), 0.62);
    }
    lamp('dodgers-keel-lamp', 0.505, 2.75, 0.092, 0.078, cream(), '#357C8A');

    ports.t.forEach(([start, end], row) => {
      for (const t of [start, (start + end) / 2, end]) lamp('dodgers-port', t, ports.bearing[row], ports.r, ports.r, cream(), '#68757C');
    });
    const nav = s > 0 ? shade('#D8543D', PAL.red) : shade('#51C653', '#267529');
    lamp(s > 0 ? 'dodgers-red-light' : 'dodgers-green-light', green.t, green.bearing, green.r, green.r, nav);
  }
}

const DRUM = [[0, 0.51], [0.02, 0.56], [0.066, 0.59], [0.102, 0.77], [0.16, 0.91], [0.25, 0.99],
  [0.43, 1], [0.64, 1], [0.76, 0.97], [0.86, 0.92], [0.925, 0.85], [0.955, 0.77]];

function nacellePaint() {
  return canvasTexture(1024, 512, (pen, w, h) => {
    pen.fillStyle = '#F2F2ED';
    pen.fillRect(0, 0, w, h);
    for (const [a, b, color] of [[0, 0.063, '#7F729B'], [0.064, 0.105, '#08717E'], [0.928, 1, '#D694B1']]) {
      pen.fillStyle = color;
      pen.fillRect(a * w, 0, (b - a) * w, h);
    }
    for (const u of [0.017, 0.041, 0.101, 0.234, 0.69, 0.922]) {
      path(pen, [[u * w, 0], [u * w, h]], null, u < 0.12 ? '#555575' : '#7C818B', 2.5);
    }
    for (const v of [0.25, 0.75]) {
      path(pen, [[0.21 * w, (v - 0.086) * h], [0.66 * w, (v - 0.078) * h],
        [0.67 * w, (v + 0.065) * h], [0.24 * w, (v + 0.087) * h]], '#075F72', '#224C62', 3);
      for (const u of [0.34, 0.45, 0.56]) ellipse(pen, u * w, v * h, 12, 13, '#203844', '#6A9CA6');
    }
    for (const v of [0, 0.5, 1]) {
      path(pen, [[0.25 * w, (v - 0.115) * h], [0.63 * w, (v - 0.115) * h], [0.64 * w, (v + 0.115) * h],
        [0.25 * w, (v + 0.115) * h]], '#99D4D8', '#54828C', 3);
    }
    for (let i = 0; i < 6; i += 1) {
      const v = (i + 0.5) * h / 6;
      path(pen, [[0.74 * w, v - 24], [0.87 * w, v - 23], [0.883 * w, v + 23], [0.74 * w, v + 24]],
        '#322C64', '#2F2B44', 3);
      const pane = pen.createLinearGradient(0, v - 19, 0, v + 19);
      pane.addColorStop(0, '#A39EE1');
      pane.addColorStop(0.20, '#6E61C3');
      pane.addColorStop(1, '#463686');
      pen.fillStyle = pane;
      pen.fillRect(0.755 * w, v - 19, 0.106 * w, 38);
    }
    rolloff(pen, w, h, [[0, '#FFFFFF'], [0.13, '#FFFFFF'], [0.26, '#C6C8CE'],
      [0.41, '#9B9FA8'], [0.5, '#9FA2A9'], [0.59, '#9B9FA8'],
      [0.74, '#C6C8CE'], [0.87, '#FFFFFF'], [1, '#FFFFFF']]);
  });
}

// Trace the camera ray through a unit sphere inside a box. Stretching the box stretches the
// light along the nacelle, with a rounded profile that holds from the side and down the nozzle.
function burnVolume(edge, core, strength, blending) {
  return new THREE.ShaderMaterial({
    uniforms: {
      edge: { value: new THREE.Color(edge) },
      core: { value: new THREE.Color(core) },
      strength: { value: strength },
    },
    vertexShader: `
      varying vec3 surfaceAt;
      varying vec3 eyeAt;
      void main() {
        surfaceAt = position;
        eyeAt = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 edge;
      uniform vec3 core;
      uniform float strength;
      varying vec3 surfaceAt;
      varying vec3 eyeAt;
      void main() {
        vec3 ray = normalize(surfaceAt - eyeAt);
        vec3 closest = surfaceAt - dot(surfaceAt, ray) * ray;
        float density = 1.0 - dot(closest, closest);
        if (density <= 0.0) discard;
        vec3 color = mix(edge, core, smoothstep(0.22, 0.81, density));
        gl_FragColor = vec4(color, strength * smoothstep(0.0, 0.64, density));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    blending,
    depthWrite: false,
    toneMapped: false,
  });
}

function nacelles(g) {
  const body = cel(WHITE, { map: nacellePaint(), emissive: '#27252D' });
  const bowl = lit(PAL.amberDeep);
  bowl.map = canvasTexture(128, 128, (pen, w, h) => {
    const light = pen.createRadialGradient(0.55 * w, 0.63 * h, 3, 0.52 * w, 0.53 * h, 0.56 * w);
    light.addColorStop(0, '#FFFCEC');
    light.addColorStop(0.53, '#FFF2C2');
    light.addColorStop(0.84, '#B57124');
    light.addColorStop(1, '#563017');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  }, true);
  const cowl = shade('#DDAFC4', '#482C44');
  const throat = shade('#473F60', '#17162A');
  const mouth = lit('#312748');
  const sidePorts = shade('#434657', '#181D23').clone();
  const volume = new THREE.BoxGeometry(2, 2, 2);
  const plume = burnVolume('#7655E2', '#F8F3FF', 0.97, THREE.AdditiveBlending);
  const fire = burnVolume('#F7A02F', '#FFF2A9', 0.94, THREE.NormalBlending);
  const z0 = atT(NACELLE.t[0]), long = atT(NACELLE.t[1]) - z0;
  const r = NACELLE.r, x = NACELLE.x, y = NACELLE.y - 0.55;
  const shared = spin(DRUM.map(([u, k]) => [u * long, k * r]), 18, { texStart: 0, texEnd: long });
  const rim = spin([[0.944 * long, r * 0.79], [0.963 * long, r * 0.77], [0.975 * long, r * 0.70],
    [0.967 * long, r * 0.58], [0.945 * long, r * 0.56]], 18);
  const bowlR = r * 0.643;
  const dome = spin([[0.966 * long, bowlR], [0.983 * long, bowlR * 0.80], [0.999 * long, bowlR * 0.45], [1.003 * long, 0]], 18);
  const { position, uv } = dome.attributes;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, 0.5 + position.getX(i) / (2 * bowlR), 0.5 + position.getY(i) / (2 * bowlR));
  }
  const nozzle = spin([[-0.016, r * 0.45], [-0.045, r * 0.49], [-0.02, r * 0.56], [0.102, r * 0.59]], 16);
  const pylonPaint = canvasTexture(512, 256, (pen, w, h) => {
    pen.fillStyle = '#94D3DB';
    pen.fillRect(0, 0, w, h);
    for (const v of [0, 0.5, 1]) {
      const tint = pen.createLinearGradient(0, (v - 0.12) * h, 0, (v + 0.12) * h);
      tint.addColorStop(0, '#62BAC5');
      tint.addColorStop(0.26, '#249BAD');
      tint.addColorStop(0.66, '#12697A');
      tint.addColorStop(1, '#176C7C');
      for (const [a, b] of [[0.21, 0.57], [0.62, 0.95]]) {
        pen.beginPath();
        pen.roundRect(a * w, (v - 0.12) * h, (b - a) * w, 0.24 * h, 6);
        pen.fillStyle = tint;
        pen.fill();
        pen.strokeStyle = '#397D89';
        pen.lineWidth = 1.5;
        pen.stroke();
      }
    }
    rolloff(pen, w, h, [[0, '#A3B9BC'], [0.21, '#FFFFFF'], [0.33, '#F2FFFF'],
      [0.5, '#A0B9BC'], [0.67, '#828F9A'], [0.78, '#7B909A'], [1, '#A3B9BC']]);
    const root = pen.createLinearGradient(0, 0, w * 0.29, 0);
    root.addColorStop(0, '#8E9EA3');
    root.addColorStop(0.55, '#92ABADAF');
    root.addColorStop(1, '#92ABAD00');
    pen.fillStyle = root;
    pen.fillRect(0, 0, w * 0.29, h);
  });
  const pylonBack = pylonPaint.clone();
  pylonBack.repeat.y = -1;
  pylonBack.offset.y = 1;
  pylonBack.needsUpdate = true;
  const flames = [], spill = [], intakes = [];
  const [aft, fore] = PYLON.root.map(atT);
  for (const s of SIDES) {
    const pod = group(g, 'dodgers-nacelle', [s * x, y, z0]);
    mesh(pod, 'dodgers-nacelle-drum', shared, body);
    mesh(pod, 'dodgers-nacelle-rim', rim, cowl);
    mesh(pod, 'dodgers-nacelle-bowl', dome, bowl);
    const amber = glow(pod, '#FFB94F', 2.75, 0, 0, 1.055 * long, 0.72);
    amber.name = 'dodgers-nacelle-spill';
    amber.visible = false;
    spill.push(amber);
    const intake = mesh(pod, 'dodgers-nacelle-amber', volume, fire, [0, 0, 1.025 * long]);
    intake.scale.set(0.54, 0.48, 0.54);
    intake.visible = false;
    intakes.push(intake);
    mesh(pod, '', nozzle, throat);
    const rear = mesh(pod, 'dodgers-nacelle-exhaust', new THREE.CircleGeometry(r * 0.43, 18), mouth, [0, 0, 0.012]);
    rear.rotation.y = Math.PI;

    for (const side of SIDES) for (const u of [0.34, 0.45, 0.56]) {
      const rr = r * (u < 0.4 ? 0.995 : 1);
      lens(pod, 'dodgers-nacelle-port', [side * (rr + 0.005), 0, u * long], [side, 0, 0], 0.062, 0.064, sidePorts, '#2A5867', 8);
    }
    lens(pod, 'dodgers-nacelle-light', [s * r * 0.43, r * 0.84, 0.178 * long], [s * 0.42, 0.85, -0.25], 0.088, 0.059, shade('#44D256', '#225927'), '#4C887E');

    const flame = group(pod, 'dodgers-nacelle-flame', [0, 0, -0.045]);
    flame.visible = false;
    const exhaust = mesh(flame, '', volume, plume, [0, 0, -0.41]);
    exhaust.scale.set(0.73, 0.66, 0.59);
    flames.push(flame);

    const chord = (fore - aft) / 2, center = (aft + fore) / 2;
    const pylons = std('#D5E4E6', { rough: 0.63, flat: false, emissive: '#253F44', ei: 0.25 });
    pylons.map = s > 0 ? pylonPaint : pylonBack;
    // The first three rings follow the hull's own curvature before the foil sweeps out to the drum.
    foil(g, 'dodgers-pylon', s, [[0, y + 0.33, center + 0.44, chord + 0.70, 0.64, -0.032],
      [0, y + 0.32, center + 0.38, chord + 0.62, 0.56, 0.018],
      [0, y + 0.29, center + 0.29, chord + 0.48, 0.45, 0.079],
      [1.96, y + 0.23, center + 0.18, chord + 0.31, 0.33],
      [2.10, y + 0.19, center + 0.08, chord + 0.15, 0.26],
      [2.28, y + 0.16, center - 0.02, chord - 0.035, 0.215], [2.49, y + 0.13, center - 0.09, chord - 0.18, 0.19],
      [2.78, y + 0.10, center - 0.17, chord - 0.33, 0.18], [3.42, y + 0.03, center - 0.28, chord - 0.48, 0.15],
      [x, y, center - 0.30, chord - 0.63, 0.125]], pylons, 16);
  }
  return { nacelleGlow: bowl, nacelleMouth: mouth, nacelleFlames: flames, nacelleSpill: spill, nacelleAmber: intakes, nacellePorts: sidePorts };
}

function well(g) {
  const center = [0, keel(TURRET.t), atT(TURRET.t)];
  const opening = group(g, 'dodgers-turret', center);
  const edge = [Math.PI - WELL.angle, Math.PI, Math.PI + WELL.angle];
  const point = (t, b) => skin(t, b, -0.002).map((n, i) => n - center[i]);
  const contour = [point(WELL.aft, edge[0]), point(WELL.aft, edge[1]), point(WELL.aft, edge[2]),
    point(WELL.fore, edge[2]), point(WELL.fore, edge[1]), point(WELL.fore, edge[0])];
  const position = [...contour.flat(), ...contour.map(([x, , z]) => [x * 0.89, WELL.depth, z * 0.89]).flat()];
  const sides = [];
  contour.forEach((_, i) => {
    const j = (i + 1) % contour.length;
    sides.push(i, j, i + 6, j, j + 6, i + 6);
  });
  mesh(opening, 'dodgers-turret-well', geometry(position, sides),
    cel('#344A63', { emissive: '#1B2940', side: THREE.DoubleSide }));
  mesh(opening, '', geometry(position, [6, 7, 8, 6, 8, 9, 6, 9, 10, 6, 10, 11]),
    cel('#16283E', { emissive: '#101B2D', side: THREE.DoubleSide }));
  const cover = mesh(opening, 'dodgers-turret-cover', geometry(contour.flat(),
    [0, 1, 5, 1, 4, 5, 1, 2, 4, 2, 3, 4]), cel('#A5B4BB', { emissive: '#23282F', side: THREE.DoubleSide }));
  cover.scale.set(0.97, 1, 0.97);
  cover.position.y = 0.006;
  return { opening, cover };
}

function turret(g) {
  const { opening, cover } = well(g);
  const teal = std('#357C8B', { rough: 0.61, flat: false, emissive: '#0B3545', ei: 0.25 });
  const joint = shade('#36576B', '#162B39');
  mesh(opening, 'dodgers-turret-mount', new THREE.BoxGeometry(0.49, 0.05, 0.33), joint, [0, WELL.depth - 0.032, 0]);
  mesh(opening, '', new THREE.CylinderGeometry(0.14, 0.105, 0.083, 10), teal, [0, WELL.depth - 0.076, 0]);
  for (const s of SIDES) {
    const cable = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.079, 0.192, -0.04),
      new THREE.Vector3(s * 0.28, 0.11, -0.06), new THREE.Vector3(s * 0.30, 0.18, -0.32));
    mesh(opening, '', new THREE.TubeGeometry(cable, 5, 0.027, 5), teal);
  }

  const slide = group(opening, 'dodgers-turret-stalk');
  const pale = std('#ACC0C2', { rough: 0.59, flat: false, emissive: '#1D2429' });
  const stand = spin([[-0.245, 0.111], [-0.11, 0.074], [0.04, 0.056], [0.22, 0.071]], 10).rotateX(-Math.PI / 2);
  mesh(slide, '', stand, teal);
  const crown = spin([[-0.302, 0.218], [-0.27, 0.204], [-0.232, 0.178], [-0.205, 0.098]], 12).rotateX(-Math.PI / 2);
  mesh(slide, 'dodgers-turret-crown', crown, teal);
  const swivel = spin([[-0.365, 0.128], [-0.352, 0.219], [-0.328, 0.242], [-0.309, 0.228],
    [-0.301, 0.186]], 12).rotateX(-Math.PI / 2);
  mesh(slide, 'dodgers-turret-swivel', swivel, std('#67A9B3', { rough: 0.61, flat: false, emissive: '#1D4858', ei: 0.25 }));
  mesh(slide, '', new THREE.CylinderGeometry(0.093, 0.099, 0.078, 10), joint, [0, -0.389, 0]);

  const ball = group(slide, 'dodgers-turret-head', [0, -0.765, 0]);
  const radius = TURRET.ball * 0.85;
  const finish = std('#DFE1DD', { rough: 0.69, flat: false, emissive: '#24262A' });
  mesh(ball, 'dodgers-turret-ball', new THREE.SphereGeometry(radius, 20, 11), finish);
  const seam = new THREE.TorusGeometry(radius * 0.997, 0.009, 3, 16);
  seam.rotateY(Math.PI / 2);
  mesh(ball, '', seam, joint);
  lens(ball, 'dodgers-turret-face', [0, 0, radius - 0.015], [0, 0, 1], 0.137, 0.131,
    shade('#67D2D8', '#196D81'), '#26546B');
  const barrels = [];
  const shaft = std('#5796A2', { rough: 0.54, flat: false, emissive: '#13343D' });
  const pod = spin([[-0.35, 0], [-0.29, 0.088], [-0.13, 0.124], [0.05, 0.139],
    [0.19, 0.1], [0.245, 0.071]], 12);
  const barrelSides = 8;
  const barrel = spin([[0.208, 0.07], [0.30, 0.065], [0.33, 0.044], [0.66, 0.047],
    [0.69, 0.047], [0.715, 0.065], [0.77, 0.078], [0.89, 0.078], [0.95, 0.067],
    [0.975, 0.052], [1.017, 0.044], [1.024, 0]], barrelSides);
  const band = 6 * barrelSides;
  for (const [first, count, mat] of [[0, 2, 0], [2, 1, 1], [3, 1, 0], [4, 5, 2], [9, 2, 0]]) {
    barrel.addGroup(first * band, count * band, mat);
  }
  for (const s of SIDES) {
    const support = new THREE.QuadraticBezierCurve3(new THREE.Vector3(s * 0.16, 0.21, -0.13),
      new THREE.Vector3(s * 0.33, 0.23, -0.19), new THREE.Vector3(s * 0.36, 0.072, -0.14));
    mesh(ball, '', new THREE.TubeGeometry(support, 4, 0.037, 5), joint);
    mesh(ball, 'dodgers-turret-pod', pod, teal, [s * 0.36, -0.026, 0]);
    mesh(ball, 'dodgers-turret-barrel', barrel, [joint, shaft, pale], [s * 0.36, -0.026, 0]);
    barrels.push([s * 0.36, -0.026, 1.024]);
  }
  const flash = group(ball, 'dodgers-turret-flash');
  const flashMaterial = lit('#A4F9FF', { additive: true, opacity: 0 });
  const flashHalo = lit('#43EAFE', { additive: true, opacity: 0 });
  const haloMap = canvasTexture(256, 32, (pen, w, h) => {
    const fade = pen.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, '#FFFFFF00');
    fade.addColorStop(0.34, '#FFFFFF40');
    fade.addColorStop(0.50, '#FFFFFFFF');
    fade.addColorStop(0.66, '#FFFFFF40');
    fade.addColorStop(1, '#FFFFFF00');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, w, h);
  }, true);
  flashHalo.map = haloMap;
  flashHalo.side = THREE.DoubleSide;
  for (const at of barrels) {
    mesh(flash, '', spin([[0, 0.012], [4, 0.007]], 5), flashMaterial, at);
    const strip = new THREE.PlaneGeometry(4, 0.16);
    strip.rotateY(Math.PI / 2);
    for (const angle of [0, Math.PI / 2]) {
      const streak = mesh(flash, '', strip, flashHalo, [at[0], at[1], at[2] + 2]);
      streak.rotation.z = angle;
    }
    mesh(flash, '', new THREE.SphereGeometry(0.052, 6, 4), flashMaterial, at);
  }
  const parts = { slide, cover, ball, flash, flashMaterial, flashHalo };
  turretPose({ turret: parts });
  return parts;
}

// Frame 10's trails are an exterior pose for the reference camera.
export function turretPose(parts, { deploy = 0, flash = 0 } = {}) {
  const turret = parts?.turret;
  if (!turret) return;
  const open = smooth(deploy);
  const pulse = clamp(flash) * open;
  turret.slide.visible = open > 0.02;
  turret.slide.position.y = STROKE * (1 - open);
  turret.cover.visible = open < 0.93;
  turret.cover.position.y = 0.006 + 0.15 * open;
  turret.cover.position.z = -0.44 * open;
  turret.ball.rotation.x = 0.12 + pulse * 0.26;
  turret.flash.visible = pulse > 0.01;
  turret.flashMaterial.opacity = 0.94 * pulse;
  turret.flashHalo.opacity = 0.75 * pulse;
}

function landingGear(g) {
  const housing = shade('#B7BDBF', '#2D3035');
  const strut = shade('#74828B', '#242B34');
  const joint = shade('#3E4852', '#1E252C');
  const chrome = std('#C5CFD1', { rough: 0.39, metal: 0.44, flat: false, emissive: '#303335' });
  return LEGS.map(({ t, x }, i) => {
    const z = atT(t), y = axisAt(t) - Math.sqrt(radiusAt(t) ** 2 - x ** 2);
    const footZ = z + (i === 0 ? 0.34 : -0.27);
    const footX = x * 1.11;
    const hinge = [x, y - 0.115, z], ankle = [footX, 0.24, footZ];
    const mid = hinge.map((n, j) => n * 0.49 + ankle[j] * 0.51);
    const gear = leg(g, [x, y + 0.13, z]);
    gear.name = 'dodgers-leg';
    mesh(gear, '', new THREE.BoxGeometry(0.42, 0.16, 0.6), joint, [x, y - 0.037, z - 0.035]);
    rod(gear, hinge, mid, 0.127, housing, 8);
    rod(gear, mid, ankle, 0.071, chrome, 8);
    rod(gear, [x, y + 0.038, z - 0.43], [mid[0], mid[1] + 0.14, mid[2]], 0.054, strut, 8);
    mesh(gear, '', new THREE.CylinderGeometry(0.35, 0.41, 0.068, 10), joint, [footX, 0.034, footZ]);
    mesh(gear, '', new THREE.CylinderGeometry(0.19, 0.34, 0.146, 10), housing, [footX, 0.14, footZ]);
    for (const [jx, jy, jz] of [hinge, ankle]) {
      const pin = new THREE.CylinderGeometry(0.132, 0.132, 0.32, 8);
      pin.rotateZ(Math.PI / 2);
      mesh(gear, '', pin, strut, [jx, jy, jz]);
      for (const s of SIDES) {
        const cap = mesh(gear, '', new THREE.CircleGeometry(0.101, 10), chrome, [jx + s * 0.162, jy, jz]);
        cap.rotation.y = s * Math.PI / 2;
      }
    }
    return gear;
  });
}

export function build(g) {
  const shell = group(g, 'dodgers-shell');
  body(shell);
  canopy(shell);
  fin(shell);
  strakes(shell);
  flanks(shell);
  const drive = group(g, 'dodgers-drive');
  return { ...nacelles(drive), landingGear: landingGear(drive), turret: turret(g) };
}

export function engines(parts, { phase = 'docked', flight = 1, flash = 0 } = {}, t = 0) {
  if (!parts?.nacelleFlames) return;
  const on = phase !== 'docked';
  const burn = clamp(flight);
  parts.nacelleGlow.color.set(on ? '#FFE58D' : '#453747');
  parts.nacelleMouth.color.set(on ? '#7863BB' : '#312748');
  parts.nacellePorts.color.set(on ? '#DAD5B7' : '#434657');
  parts.nacellePorts.emissive.set(on ? '#A88545' : '#181D23');
  parts.nacelleSpill.forEach((halo) => {
    halo.visible = on;
    halo.material.opacity = 0.33 + 0.16 * burn;
  });
  parts.nacelleAmber.forEach((volume) => {
    volume.visible = on;
    volume.scale.z = 0.44 + 0.18 * burn;
  });
  parts.nacelleFlames.forEach((flame, i) => {
    flame.visible = on;
    const flicker = 1 + 0.045 * Math.sin(23 * t + i * 1.7);
    const swell = 1 + 0.035 * Math.sin(17.7 * t + i * 2.3);
    flame.scale.set(swell * 0.86, swell * 0.86, clamp((1.5 + 1.2 * burn) * flicker, 1.5, 3));
  });
  const inOrbit = phase === 'orbit' && parts.landingGear.every((gear) => !gear.visible);
  turretPose(parts, { deploy: inOrbit ? 1 : 0, flash: inOrbit ? flash : 0 });
}
