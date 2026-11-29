// Ebon Hawk exterior. The station coordinates and the movable parts are shared with plan.js,
// ramp.js and flight.js. Keep the long forked bow and low semicircular stern in one envelope.
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { FORM, SEAT, HINGE, RAMP_HALF, RAMP_LONG } from './plan.js';
import { bin, quad, block, drum, rod, hash, unit, skinUV } from './kit.js';
import { ramp } from './ramp.js';
import { fires, jets, bellyAt } from './flight.js';

export { SEAT };
export { doors } from './ramp.js';
export { burn } from './flight.js';

const P = Math.PI;
const D = P / 180;
const { disc, body, pods, block: cab, spine, engines, housings, slot, guns, turret, probe, legs } = FORM;
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const PALE = '#B3AEA2';
const RUST = '#82513E';
const BROWN = '#654439';
const STEEL = '#707677';
const BELLY = '#777D80';
const SIDES = [-1, 1];
const RIM_STEPS = 32;

///////////////
// Paint
///////////////

const PLAN_X = [-10.4, 10.4];
const PLAN_Z = [-12, 3];
const planU = (x) => (x - PLAN_X[0]) / (PLAN_X[1] - PLAN_X[0]);
const planV = (z) => (z - PLAN_Z[0]) / (PLAN_Z[1] - PLAN_Z[0]);

// Broad patches of panel tone, recessed hatches, and directional chips and runoff.
function weather(pen, w, h, count, stretch, seed) {
  for (let i = 0; i < count; i += 1) {
    const n = seed + i * 13;
    const x = hash(n) * w;
    const y = hash(n + 1) * h;
    const wide = 0.6 + hash(n + 2) * 1.8;
    const long = wide * (0.6 + stretch * hash(n + 3));
    pen.fillStyle = hash(n + 4) > 0.43 ? 'rgba(37,33,28,0.22)' : 'rgba(214,211,198,0.30)';
    pen.fillRect(x, y, wide, long);
    if (i % 23 !== 0) continue;
    const run = pen.createLinearGradient(x, y, x + 2, y + long * 8);
    run.addColorStop(0, 'rgba(38,32,28,0.36)');
    run.addColorStop(1, 'rgba(38,32,28,0)');
    pen.fillStyle = run;
    pen.fillRect(x - 1, y, wide * 2.4, long * 8);
  }
}

function plate(pen, x, y, w, h, seed) {
  pen.fillStyle = hash(seed) < 0.56 ? `rgba(47,44,37,${0.05 + 0.15 * hash(seed + 1)})` : 'rgba(237,234,214,0.07)';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(40,39,35,0.48)';
  pen.strokeRect(x, y, w, h);
  pen.fillStyle = 'rgba(222,217,201,0.32)';
  pen.fillRect(x + 2, y + 2, w - 4, 1);
  if (w < 22 || h < 15) return;
  pen.fillStyle = 'rgba(31,32,31,0.48)';
  for (const dx of [4, w - 6]) for (const dy of [4, h - 6]) pen.fillRect(x + dx, y + dy, 2, 2);
}

function plating(base, seed, service = false) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 5; row += 1) {
      let x = -45 * (row % 2);
      const y = (h * row) / 5;
      for (let col = 0; x < w; col += 1) {
        const n = seed + row * 39 + col * 7;
        const wide = 110 + 150 * hash(n);
        plate(pen, x, y, wide, h / 5, n);
        if (hash(n + 3) > 0.63) plate(pen, x + wide * 0.17, y + h * 0.06, wide * 0.47, h * 0.08, n + 3);
        x += wide;
      }
    }
    weather(pen, w, h, service ? 700 : 330, 3.6, seed);
    if (service) {
      for (let i = 0; i < 24; i += 1) {
        const x = hash(seed + i * 7) * w;
        const y = hash(seed + i * 7 + 2) * h;
        const depth = 14 + 65 * hash(seed + i * 7 + 3);
        const runoff = pen.createLinearGradient(x, y, x, y + depth);
        runoff.addColorStop(0, 'rgba(28,35,33,0.35)');
        runoff.addColorStop(1, 'rgba(28,35,33,0)');
        pen.fillStyle = runoff;
        pen.fillRect(x, y, 1.5 + 4 * hash(i + 78), depth);
      }
    }
  };
}

// The stern arc is painted under the seams so its plates retain their joints.
function topside(pen, w, h) {
  const at = (x, z) => [planU(x) * w, (1 - planV(z)) * h];
  const [cx, cz] = disc.at;
  const polar = (r, b) => at(cx + r * Math.sin(b), cz + r * Math.cos(b));
  const sector = (r0, r1, a, b, steps = 6) => {
    pen.beginPath();
    pen.moveTo(...polar(r1, a));
    for (let k = 1; k <= steps; k += 1) pen.lineTo(...polar(r1, a + (b - a) * k / steps));
    for (let k = steps; k >= 0; k -= 1) pen.lineTo(...polar(r0, a + (b - a) * k / steps));
    pen.closePath();
  };
  pen.fillStyle = PALE;
  pen.fillRect(0, 0, w, h);
  for (const side of SIDES) {
    for (const angle of [38, 64, 85]) {
      const a = P + side * angle * D;
      pen.beginPath();
      pen.moveTo(...polar(1.9, a - 0.074));
      pen.lineTo(...polar(10.4, a - 0.038));
      pen.lineTo(...polar(10.4, a + 0.038));
      pen.lineTo(...polar(1.9, a + 0.074));
      pen.closePath();
      pen.fillStyle = '#9B7866';
      pen.fill();
    }
  }
  sector(6.65, 8.17, P / 2, 1.5 * P, 80);
  pen.fillStyle = RUST;
  pen.fill();

  const rings = [0, 1.6, 3.0, 4.55, 5.7, 6.65, 8.17, 9.17, 10.25];
  pen.lineWidth = 1.6;
  pen.strokeStyle = 'rgba(34,33,31,0.52)';
  for (let row = 0; row < rings.length - 1; row += 1) {
    const n = 7 + row * 3;
    for (let col = 0; col < n; col += 1) {
      const a = P / 2 + P * col / n;
      const b = a + P / n;
      sector(rings[row], rings[row + 1], a, b);
      const k = hash(row * 67 + col * 13);
      pen.fillStyle = k < 0.55 ? `rgba(40,36,31,${0.03 + 0.18 * k})` : 'rgba(234,226,208,0.08)';
      pen.fill();
      pen.stroke();
      if ((row + col * 7) % 6 !== 0) continue;
      const [x, y] = polar((rings[row] + rings[row + 1]) / 2, (a + b) / 2);
      plate(pen, x - 16, y - 9, 27 + 18 * k, 19, row + col);
    }
  }
  for (let row = 0; row < 4; row += 1) {
    const z = disc.at[1] + (row + 1) * 1.2;
    for (let col = 0; col < 9; col += 1) {
      const [x, y] = at(-6.7 + 1.48 * col - 0.45 * (row % 2), z);
      plate(pen, x, y, w * 1.48 / 20.8, h * 1.2 / 15, row * 37 + col);
    }
  }
  weather(pen, w, h, 3400, 4, 683);
}

function underside(pen, w, h) {
  pen.fillStyle = BELLY;
  pen.fillRect(0, 0, w, h);
  const rowHeight = h / 12;
  for (let row = 0; row < 12; row += 1) {
    let x = -w * 0.07 * (row % 2);
    for (let col = 0; x < w; col += 1) {
      const n = row * 53 + col * 19;
      const wide = w * (0.07 + 0.085 * hash(n));
      plate(pen, x, row * rowHeight, wide, rowHeight, n);
      x += wide;
    }
  }
  weather(pen, w, h, 1320, 2.2, 489);
}

// Machinery within the trench, with bolt heads, grill slots and offset service covers.
function machinery(pen, w, h) {
  pen.fillStyle = '#303638';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5C6260';
  pen.fillRect(2, 6, w - 4, 6);
  pen.fillRect(2, h - 14, w - 4, 6);
  plate(pen, w * 0.06, h * 0.17, w * 0.64, h * 0.64, 30);
  plate(pen, w * 0.76, h * 0.24, w * 0.17, h * 0.52, 44);
  for (let k = 0; k < 6; k += 1) {
    const y = h * (0.27 + 0.078 * k);
    pen.fillStyle = '#202627';
    pen.fillRect(w * 0.11, y, w * 0.54, h * 0.036);
    pen.fillStyle = '#596060';
    pen.fillRect(w * 0.11, y + h * 0.036, w * 0.54, h * 0.016);
  }
  weather(pen, w, h, 160, 2, 239);
}

function ribbing(pen, w, h) {
  for (let i = 0; i < w; i += 1) {
    const wave = 0.5 + 0.5 * Math.cos(2 * P * i / w);
    const grey = 54 + Math.round(64 * wave ** 1.6);
    pen.fillStyle = `rgb(${grey},${grey + 5},${grey + 3})`;
    pen.fillRect(i, 0, 1, h);
  }
}

// Faint blue reflections toward the foot of the inset panes.
function glazing(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, '#172023');
  light.addColorStop(0.48, '#303E43');
  light.addColorStop(0.72, '#20303A');
  light.addColorStop(1, '#141C22');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  for (const [x, y, wide] of [[0.18, 0.8, 0.16], [0.48, 0.76, 0.13], [0.69, 0.8, 0.09]]) {
    pen.fillStyle = '#345261';
    pen.fillRect(w * x, h * y, w * wide, h * 0.035);
    pen.fillStyle = '#557384';
    pen.fillRect(w * (x + 0.016), h * y, w * (wide - 0.025), h * 0.014);
  }
}

let paint;
function paints() {
  if (paint) return paint;
  const mapped = (w, h, draw, { repeat, rough = 0.73, metal = 0.08, lift = 0.13, bump = 0.016 } = {}) => {
    const map = canvasTex(w, h, draw);
    if (repeat) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(...repeat);
    }
    const mat = std('#FFFFFF', { rough, metal });
    mat.map = mat.emissiveMap = map;
    mat.emissive.set('#FFFFFF');
    mat.emissiveIntensity = lift;
    if (bump) {
      mat.bumpMap = map;
      mat.bumpScale = bump;
    }
    return mat;
  };
  const coated = (base, seed, service = false) => mapped(512, 512, plating(base, seed, service), { repeat: [1, 1], rough: service ? 0.66 : 0.78 });
  paint = {
    pale: coated(PALE, 79),
    rust: coated(RUST, 67),
    brown: coated(BROWN, 83),
    collar: coated('#626C65', 91, true),
    seam: coated('#707874', 111, true),
    belly: mapped(1024, 768, underside),
    top: mapped(1536, 1152, topside),
    vent: mapped(128, 128, machinery, { lift: 0.2 }),
    ribbed: mapped(32, 8, ribbing, { repeat: [34, 1], rough: 0.56, bump: 0.042 }),
    dark: std('#343B3E', { rough: 0.82, metal: 0.1 }),
    steel: std(STEEL, { rough: 0.63, metal: 0.24 }),
    frame: std('#565453', { rough: 0.56, metal: 0.24 }),
    bare: std('#9D9B91', { rough: 0.6, metal: 0.22 }),
    brass: std('#837257', { rough: 0.64, metal: 0.31 }),
    glass: mapped(128, 64, glazing, { lift: 0.36, rough: 0.34, metal: 0.18, bump: 0 }),
  };
  return paint;
}

///////////////
// Geometry
///////////////
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  for (const v of flip ? [a, c, b] : [a, b, c]) into.position.push(...v);
  for (let k = 0; k < 3; k += 1) into.normal.push(...(flip ? n.map((v) => -v) : n));
  into.uv.push(0, 0, 1, 0, 1, 1);
}

// A box between two corners, each face put in the heap `faces` names for it ('+x', '-x', '+y',
// '-y', '+z', '-z'), else in `faces.all`; a face whose heap is null is left off.
function slab(faces, [x0, y0, z0], [x1, y1, z1]) {
  const names = { '+x': '+u', '-x': '-u', '+y': '+v', '-y': '-v', '+z': '+w', '-z': '-w' };
  const c = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
  const half = [Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2];
  for (const [name, own] of Object.entries(names)) {
    const into = name in faces ? faces[name] : faces.all;
    if (into) block(into, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], half, Object.values(names).filter((other) => other !== own));
  }
}

// The section of a box with its corners cut by ch, as [x, y] points round.
const octagon = ([x0, x1], [y0, y1], ch) => [[x0 + ch, y0], [x1 - ch, y0], [x1, y0 + ch], [x1, y1 - ch], [x1 - ch, y1], [x0 + ch, y1], [x0, y1 - ch], [x0, y0 + ch]];

// A solid lofted fore and aft through sections, each { z, pts } with the same number of [x, y]
// points round, closed at both ends. `pick(i, k)` names the heap for the face between section i
// and i + 1 along edge k, `pick(-1)` and `pick(last)` those of the after and forward ends; null
// leaves a face off.
function loft(sections, pick) {
  const rings = sections.map(({ z, pts }) => pts.map(([x, y]) => [x, y, z]));
  const n = rings[0].length;
  const area = sections[0].pts.reduce((sum, [x, y], k) => {
    const [x2, y2] = sections[0].pts[(k + 1) % n];
    return sum + x * y2 - x2 * y;
  }, 0);
  const out = (a, b) => (area > 0 ? [b[1] - a[1], a[0] - b[0], 0] : [a[1] - b[1], b[0] - a[0], 0]);
  for (let i = 0; i < rings.length - 1; i += 1) {
    for (let k = 0; k < n; k += 1) {
      const into = pick(i, k);
      if (into) quad(into, [rings[i][k], rings[i][(k + 1) % n], rings[i + 1][(k + 1) % n], rings[i + 1][k]], out(sections[i].pts[k], sections[i].pts[(k + 1) % n]));
    }
  }
  for (const [ring, end, sign] of [[rings[0], -1, -1], [rings[rings.length - 1], rings.length - 1, 1]]) {
    const into = pick(end);
    if (!into) continue;
    const middle = [0, 1, 2].map((d) => ring.reduce((sum, v) => sum + v[d], 0) / n);
    for (let k = 0; k < n; k += 1) tri(into, middle, ring[k], ring[(k + 1) % n], [0, 0, sign]);
  }
}

// A hoop of quads round an axis along z through [x, y]: from radius r0 at z0 to r1 at z1, facing
// out from the axis ('out'), in toward it ('in') or along `face` ([0, 0, +-1]) for a flat ring.
function hoop(into, [x, y], r0, z0, r1, z1, sides, face = 'out', yaw = 0, pivot = z0) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const rotate = ([u, v, w]) => [u * c + w * s, v, w * c - u * s];
  const at = (r, cosine, sine, z) => {
    const [u, v, w] = rotate([r * cosine, r * sine, z - pivot]);
    return [x + u, y + v, pivot + w];
  };
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * 2 * P);
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const m = [(ca + cb) / 2, (sa + sb) / 2, 0];
    const facing = rotate(face === 'out' ? m : face === 'in' ? m.map((v) => -v) : face);
    const normals = face === 'out' ? [[ca, sa, 0], [cb, sb, 0], [cb, sb, 0], [ca, sa, 0]].map(rotate) : null;
    const p = at(r0, ca, sa, z0);
    const q = at(r0, cb, sb, z0);
    const u = at(r1, cb, sb, z1);
    const v = at(r1, ca, sa, z1);
    if (r1 === 0) tri(into, p, q, u, facing);
    else quad(into, [p, q, u, v], facing, [[0, 0], [0, 1], [1, 1], [1, 0]], normals);
  }
}

// A dome over [x, y, z] of radius r: `sides` round and `rows` up to its crown.
function dome(into, [x, y, z], r, sides, rows, rise) {
  const point = (i, j) => {
    const a = (i / sides) * 2 * P;
    const e = (j / rows) * (P / 2);
    return [x + r * Math.cos(e) * Math.cos(a), y + r * rise * Math.sin(e), z + r * Math.cos(e) * Math.sin(a)];
  };
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < sides; i += 1) {
      const corners = [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)];
      const out = sub(corners[0], [x, y, z]);
      if (j === rows - 1) tri(into, corners[0], corners[1], corners[2], out);
      else quad(into, corners, out);
    }
  }
}

// A strip of width w from a to b on a flat face, a hair off it along `normal`, facing out only: a
// frame member on glass, seen from outside and not from within.
function strip(into, a, b, w, normal) {
  const along = unit(sub(b, a));
  const across = unit(cross(normal, along)).map((v) => (v * w) / 2);
  const lift = normal.map((v) => v * 0.012);
  const at = (p, s) => [0, 1, 2].map((d) => p[d] + s * across[d] + lift[d]);
  quad(into, [at(a, -1), at(b, -1), at(b, 1), at(a, 1)], normal);
}

// A heap made into one mesh in its material, its faces mapped: 'skin' in hull metres on the plane
// each face is most square to, 'plan' over the planform painting, else as built.
function heap(parent, into, material, map = 'skin', shadow = true) {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  if (into.color) geometry.setAttribute('color', new THREE.Float32BufferAttribute(into.color, 3));
  if (map === 'skin') skinUV(geometry);
  if (map === 'plan') {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) uv.setXY(i, planU(position.getX(i)), planV(position.getZ(i)));
  }
  geometry.computeBoundingSphere();
  const made = new THREE.Mesh(geometry, material);
  made.castShadow = shadow;
  made.receiveShadow = shadow;
  parent.add(made);
  return made;
}

///////////////
// Bow and pods
///////////////

// The keel of the centre neck stops at the cab. The broad head of each pod is
// chamfered down and inward to its snout, leaving a continuous pale flank below.
function forward(h) {
  const x0 = slot.x - slot.half;
  const x1 = slot.x + slot.half;
  const [aft, fore] = body.z;
  const skin = { all: h.pale, '+y': h.top, '-y': h.belly };
  slab(skin, [-body.half, body.belly, aft], [x0, body.top, fore]);
  slab(skin, [x1, body.belly, aft], [body.half, body.top, fore]);
  slab(skin, [x0, body.belly, aft], [x1, body.top, slot.z[0]]);
  slab({ ...skin, '-y': h.dark }, [x0, slot.roof, slot.z[0]], [x1, body.top, fore]);
  for (const side of SIDES) {
    const x = side * (body.half - 0.12);
    slab({ all: h.seam, '-y': h.frame }, [x - 0.16, body.belly - 0.1, aft + 0.13], [x + 0.16, body.top + 0.075, fore - 0.11]);
    slab({ all: h.frame }, [x - 0.055, body.top + 0.075, aft + 0.14], [x + 0.055, body.top + 0.112, fore - 0.12]);
  }

  loft([
    { z: fore - 0.12, pts: octagon([-2.2, 2.2], [1.2, 4.67], 0.42) },
    { z: 4.05, pts: octagon([-1.62, 1.62], [1.28, 4.76], 0.29) },
    { z: 6.24, pts: octagon([-1.42, 1.42], [1.16, 4.94], 0.24) },
  ], (i, k) => k === 4 ? h.rust : k < 2 || k === 7 ? h.brown : h.pale);
  for (const side of SIDES) {
    const x = side * 1.57;
    slab({ all: h.steel, '+y': h.pale }, [x - 0.13, 2.05, 3.1], [x + 0.13, 2.27, 5.85]);
  }
}

function podSection(side, inner, outer, low, high, bevel) {
  const wide = outer - inner;
  const section = [
    [inner + 0.35, low], [outer - 0.55, low], [outer, low + 0.58],
    [outer, 2.47], [outer - 0.18, 2.53], [outer - 0.18, 2.82], [outer, 2.89],
    [outer - 0.12, Math.max(2.91, high - bevel)], [inner + 0.56 * wide, high],
    [inner + 0.18 * wide, high], [inner, high - 0.28], [inner, low + 0.4],
  ];
  return section.map(([x, y]) => [side * x, y]);
}

function podsPart(h) {
  const [inside, outside] = pods.x;
  const [aft, fore] = pods.z;
  const [low, high] = pods.y;
  for (const side of SIDES) {
    const sections = [
      [aft - 0.24, inside + 0.08, outside - 0.46, low + 0.12, high - 0.36, 0.62],
      [aft + 0.54, inside, outside, low, high + 0.09, 0.87],
      [3.95, inside, outside, low, high + 0.37, 1.17],
      [6.02, inside + 0.12, outside - 0.34, low + 0.08, high + 0.19, 1.33],
      [fore - 0.54, inside + 0.24, outside - 1.58, low + 0.14, high - 0.58, 0.83],
      [fore, inside + 0.44, outside - 1.98, low + 0.31, high - 0.8, 0.54],
    ];
    loft(sections.map(([z, ...shape]) => ({ z, pts: podSection(side, ...shape) })), (i, k) => {
      if (i < 0 || i === sections.length - 1) return h.brown;
      if (k >= 3 && k <= 5) return h.dark;
      if (k === 0 || k === 1 || k === 11) return h.brown;
      if (k === 7) return i < 4 ? h.pale : h.rust;
      if (k === 2 || k === 6 || k === 10) return i === 0 || i === 4 ? h.brown : h.seam;
      return h.rust;
    });

    const sx = (inside + 1.43) * side;
    const run = (0.37 - 0.09) / (3.95 - aft - 0.54);
    const roof = (z) => high + 0.09 + (z - aft - 0.54) * run;
    const axes = [AXES[0], [0, 1, -run], [0, run, 1]];
    block(h.dark, [sx, roof(2.89) + 0.021, 2.89], axes, [0.43, 0.031, 0.46], ['-v']);
    block(h.steel, [sx, roof(2.89) + 0.061, 2.89], axes, [0.33, 0.014, 0.38], ['-v']);
    for (const z of [2.61, 2.79, 2.99, 3.17]) {
      block(h.dark, [sx, roof(z) + 0.077, z], axes, [0.26, 0.012, 0.023], ['-v']);
    }

    const noseX = side * (outside - 2.48);
    slab({ all: h.frame }, [noseX - 0.16, 2.5, fore - 0.08], [noseX + 0.16, 2.83, fore + 0.16]);
    rod(h.steel, [noseX, 2.66, fore + 0.12], [noseX, 2.66, fore + 0.89], 0.064, 8);
    hoop(h.bare, [noseX, 2.66], 0.084, fore + 0.8, 0.084, fore + 0.99, 8);
    hoop(h.dark, [noseX, 2.66], 0.084, fore + 0.99, 0.037, fore + 0.99, 8, [0, 0, 1]);

    const x = side * guns.x;
    const mount = [side * (outside - 0.19), guns.y, guns.z - 0.1];
    rod(h.steel, mount, [x, guns.y, guns.z - 0.1], 0.21, 10);
    slab({ all: h.brown }, [x - 0.145, guns.y - 0.21, guns.z - 0.91], [x + 0.145, guns.y + 0.19, guns.z + 0.53]);
    hoop(h.steel, [x, guns.y], 0.15, guns.z - 0.74, 0.15, guns.z + 0.71, 10);
    for (const dx of [-0.06, 0.06]) {
      const center = [x + dx, guns.y];
      const end = guns.z + guns.long - 0.48;
      hoop(h.steel, center, 0.048, guns.z + 0.6, 0.048, end, 8);
      hoop(h.brass, center, 0.064, end - 0.28, 0.064, end + 0.04, 8);
      hoop(h.dark, center, 0.064, end + 0.04, 0.025, end + 0.04, 8, [0, 0, 1]);
    }
  }
}

// A U section in the fore-aft plane. The top and inner edges remain open to
// expose the travel of both tubes, with an armoured elbow around their ends.
function collarPath(r, back, centerZ, centerY) {
  const path = [[back, centerY + r]];
  for (let i = 0; i <= 10; i += 1) {
    const a = P / 2 - i * P / 10;
    path.push([centerZ + r * Math.cos(a), centerY + r * Math.sin(a)]);
  }
  path.push([back, centerY - r]);
  return path;
}

function tubeCollars(h) {
  const back = body.z[1] - 0.08;
  const turn = housings.z[1] - 0.1;
  const middle = 3.04;
  const outer = collarPath(0.9, back, turn, middle);
  const inner = collarPath(0.58, back, turn, middle);
  for (const side of SIDES) {
    const xo = side * (housings.x[1] - 0.12);
    const xi = side * (housings.x[0] + 0.24);
    const [lo, hi] = [Math.min(xo, xi), Math.max(xo, xi)];
    const width = 0.53;
    for (const [x0, x1] of [[lo, lo + width], [hi - width, hi]]) {
      const at = (x, [z, y]) => [x, y, z];
      for (let i = 0; i < outer.length - 1; i += 1) {
        const [a, b] = [outer[i], outer[i + 1]];
        const [c, d] = [inner[i], inner[i + 1]];
        const n = unit([0, b[0] - a[0], a[1] - b[1]]);
        quad(h.collar, [at(x0, a), at(x1, a), at(x1, b), at(x0, b)], n);
        quad(h.steel, [at(x0, c), at(x1, c), at(x1, d), at(x0, d)], n.map((v) => -v));
        quad(h.collar, [at(x0, a), at(x0, b), at(x0, d), at(x0, c)], [-1, 0, 0]);
        quad(h.pale, [at(x1, a), at(x1, b), at(x1, d), at(x1, c)], [1, 0, 0]);
      }
    }
    const at = (x, [z, y]) => [x, y, z];
    const aperture = [side * 3.36, side * 4.26].sort((a, b) => a - b);
    // The elbow and the housing floor join the cast sides, with a recessed upper service opening.
    for (let i = 4; i <= 8; i += 1) {
      const [a, b] = [outer[i], outer[i + 1]];
      const [c, d] = [inner[i], inner[i + 1]];
      const open = i >= 5 && i <= 7;
      const bands = open ? [[lo, aperture[0]], [aperture[1], hi]] : [[lo, hi]];
      for (const [x0, x1] of bands) {
        quad(h.collar, [at(x0, a), at(x1, a), at(x1, b), at(x0, b)], [0, 0, 1]);
        quad(h.seam, [at(x0, c), at(x1, c), at(x1, d), at(x0, d)], [0, 0, -1]);
      }
      if (!open) continue;
      for (const [edge, x] of aperture.entries()) {
        quad(h.seam, [at(x, a), at(x, b), at(x, d), at(x, c)], [edge ? -1 : 1, 0, 0]);
      }
      if (i === 5 || i === 7) {
        const [p, q] = i === 5 ? [a, c] : [b, d];
        quad(h.frame, [at(aperture[0], p), at(aperture[1], p), at(aperture[1], q), at(aperture[0], q)], [0, i === 5 ? -1 : 1, 0]);
      }
    }
    slab({ all: h.collar, '+y': h.seam, '-y': h.frame }, [lo, 3.74, back], [hi, 3.92, back + 1.12]);
    const bays = side === 1 ? [[lo, hi]] : [[lo, slot.x - slot.half], [slot.x + slot.half, hi]];
    for (const [a, b] of bays) {
      slab({ all: h.collar, '+z': h.vent }, [a, 2.6, back - 0.08], [b, 3.72, back + 0.13]);
    }
    const bedLo = side === 1 ? lo + width : slot.x + slot.half;
    slab({ all: h.seam, '+y': h.vent, '-y': h.frame }, [bedLo, 2.22, back], [hi - width, 2.43, turn + 0.31]);
    for (const [x, y, radius] of [[side * 3.58, 2.78, 0.31], [side * 4.03, 3.42, 0.35]]) {
      const c = [x, y];
      const end = turn - 0.52;
      hoop(h.ribbed, c, radius, back, radius, end - 0.2, 16);
      for (const z of [back + 0.39, back + 1.57, end - 0.26]) {
        hoop(h.steel, c, radius * 1.07, z, radius * 1.07, z + 0.12, 16);
      }
      hoop(h.steel, c, radius, end - 0.15, radius * 0.73, end + 0.1, 16);
      hoop(h.frame, c, radius * 0.73, end + 0.1, radius * 0.45, end + 0.1, 16, [0, 0, 1]);
      hoop(h.dark, c, radius * 0.45, end + 0.06, 0, end + 0.06, 12, [0, 0, 1]);
    }
  }
}

function cockpit(h) {
  const [back, fore] = cab.z;
  const [sill, lintel] = cab.glass;
  const cap = 6.26;
  const joints = [back, 7.8, 8.73, 9.03, 10.21, fore - 0.22, fore];
  const cut = 3;
  const ends = [
    [1.59, lintel - 0.03, 4.94, 0.24], [1.77, lintel - 0.04, 5.42, 0.24],
    [2.22, lintel - 0.04, cap - 0.28, 0.22], [2.22, lintel - 0.04, cap - 0.24, 0.22],
    [2.23, lintel - 0.10, cap - 0.10, 0.23], [2.18, lintel - 0.16, cap, 0.22],
    [1.91, lintel - 0.05, cap - 0.12, 0.14],
  ];
  const crown = joints.map((z, i) => {
    const [half, lo, hi, chamfer] = ends[i];
    return { z, pts: octagon([-half, half], [lo, hi], chamfer) };
  });
  loft(crown, (i, k) => {
    if (i === cut && k === 4) return null;
    if (i >= 0 && i < 5 && (k === 2 || k === 6)) return h.pale;
    return h.rust;
  });

  // The slot is cut through the roof, with a visible floor under the plate.
  const z0 = joints[cut];
  const z1 = joints[cut + 1];
  const [, , y0, c0] = ends[cut];
  const [, , y1, c1] = ends[cut + 1];
  for (const side of SIDES) {
    const outsideA = side * (ends[cut][0] - c0);
    const outsideB = side * (ends[cut + 1][0] - c1);
    const edge = side * 0.16;
    quad(h.rust, [[outsideA, y0, z0], [outsideB, y1, z1], [edge, y1, z1], [edge, y0, z0]], [0, 1, 0]);
    quad(h.frame, [[edge, y0, z0], [edge, y1, z1], [edge, y1 - 0.1, z1], [edge, y0 - 0.1, z0]], [-side, 0, 0]);
  }
  quad(h.dark, [[-0.16, y0 - 0.1, z0], [0.16, y0 - 0.1, z0], [0.16, y1 - 0.1, z1], [-0.16, y1 - 0.1, z1]], [0, 1, 0]);
  for (const [y, z, s] of [[y0, z0, 1], [y1, z1, -1]]) {
    quad(h.frame, [[-0.16, y, z], [0.16, y, z], [0.16, y - 0.1, z], [-0.16, y - 0.1, z]], [0, 0, s]);
  }
  const neckZ = joints[2];
  const topEdge = ends[2][2];
  const slope = (topEdge - ends[1][2]) / (neckZ - joints[1]);
  const shoulder = (z, x, y) => [x, y + 0.012, z];
  const seamBack = ends[2][0] - ends[2][3];
  const seamFront = ends[3][0] - ends[3][3];
  quad(h.frame, [
    shoulder(neckZ - 0.07, -seamBack, topEdge - 0.07 * slope), shoulder(neckZ - 0.07, seamBack, topEdge - 0.07 * slope),
    shoulder(neckZ + 0.03, seamFront, topEdge), shoulder(neckZ + 0.03, -seamFront, topEdge),
  ], [0, 1, 0]);

  loft([
    { z: back, pts: octagon([-1.5, 1.5], [1.11, sill], 0.21) },
    { z: 8.61, pts: octagon([-1.98, 1.98], [0.8, sill + 0.045], 0.25) },
    { z: fore - 0.18, pts: octagon([-2.04, 2.04], [0.8, sill + 0.045], 0.25) },
    { z: fore, pts: octagon([-1.94, 1.94], [0.94, sill - 0.01], 0.16) },
  ], (i, k) => i >= 0 && i < 2 && (k === 2 || k === 6) ? h.pale : h.brown);

  const frontZ = fore - 0.60;
  const sideZ = frontZ - 0.44;
  const rearZ = cab.sides[0];
  const frontHalf = 1.61;
  const sideHalf = 1.91;
  slab({ all: h.pale, '+y': null, '-y': null }, [-1.61, sill, back], [1.61, lintel, rearZ]);
  const pane = (a, b, n, braces = []) => {
    const point = (u, v) => [a[0] + (b[0] - a[0]) * u, sill + (lintel - sill) * v, a[1] + (b[1] - a[1]) * u];
    quad(h.glass, [point(0, 0), point(1, 0), point(1, 1), point(0, 1)], n);
    for (const [u0, v0, u1, v1, w] of [[0, 0.04, 1, 0.04, 0.08], [0, 0.96, 1, 0.96, 0.08], ...braces]) {
      strip(h.dark, point(u0, v0), point(u1, v1), w * 0.73, n);
    }
  };
  pane([-frontHalf, frontZ], [frontHalf, frontZ], [0, 0, 1], [
    [0.17, 0.56, 0.83, 0.56, 0.065], [0, 0.95, 0.17, 0.56, 0.075], [0.17, 0.56, 0, 0.05, 0.075],
    [1, 0.95, 0.83, 0.56, 0.075], [0.83, 0.56, 1, 0.05, 0.075], [0.5, 0.08, 0.5, 0.92, 0.074],
  ]);
  for (const side of SIDES) {
    pane([side * frontHalf, frontZ], [side * sideHalf, sideZ], [side * 0.83, 0, 0.56], [[0.02, 0.05, 0.98, 0.95, 0.09]]);
    pane([side * sideHalf, sideZ], [side * 1.78, rearZ], [side, 0, -0.056], [
      [0.02, 0.05, 0.02, 0.95, 0.105], [0.34, 0.05, 0.34, 0.95, 0.088],
      [0.67, 0.05, 0.67, 0.95, 0.088], [0.98, 0.05, 0.98, 0.95, 0.105],
      [0.04, 0.08, 0.33, 0.92, 0.064], [0.35, 0.92, 0.66, 0.08, 0.064],
      [0.68, 0.08, 0.97, 0.92, 0.064],
    ]);
    quad(h.collar, [[side * 1.61, sill, rearZ], [side * 1.78, sill, rearZ], [side * 1.78, lintel, rearZ], [side * 1.61, lintel, rearZ]], [0, 0, 1]);
    const x = side * 1.89;
    slab({ all: null, [side > 0 ? '+x' : '-x']: h.vent }, [x - 0.043, 1.3, 8.14], [x + 0.043, 1.64, 8.77]);
  }
}

// The probe stays tucked under the cab with its collar and fork readable.
function probePart(h) {
  const [x, z] = probe.at;
  const [low, high] = probe.y;
  slab({ all: h.frame }, [x - 0.1, high - 0.07, z - 0.09], [x + 0.1, high + 0.04, z + 0.09]);
  rod(h.bare, [x, low + 0.07, z], [x, high + 0.08, z], 0.03, 6);
  slab({ all: h.steel }, [x - 0.13, low + 0.044, z - 0.025], [x + 0.13, low + 0.088, z + 0.025]);
  for (const dx of [-0.11, 0.11]) slab({ all: h.brass }, [x + dx - 0.018, low, z - 0.02], [x + dx + 0.018, low + 0.055, z + 0.02]);
}

///////////////
// Stern
///////////////

const discAt = (r, a, y) => [disc.at[0] + r * Math.sin(a), y, disc.at[1] + r * Math.cos(a)];
const rimAngle = (k) => P / 2 + P * k / RIM_STEPS;

function discShell(h) {
  const [low, high] = disc.rim;
  const r = disc.r;
  const profile = [
    [0, disc.top + 0.17],
    [3.65, disc.top + 0.13, h.top],
    [6.55, disc.top - 0.04, h.top],
    [r - 0.48, high + 0.21, h.top],
    [r, high, h.pale],
    [r, high - 0.14, h.pale],
    [r - 0.51, high - 0.23, h.seam],
    [r - 0.51, low + 0.18, h.dark],
    [r, low + 0.13, h.collar],
    [r, low, h.pale],
  ];
  for (let k = 0; k < RIM_STEPS; k += 1) {
    const a = rimAngle(k);
    const b = rimAngle(k + 1);
    const mid = (a + b) / 2;
    for (let i = 1; i < profile.length; i += 1) {
      const [ra, ya] = profile[i - 1];
      const [rb, yb, material] = profile[i];
      const facing = [(ya - yb) * Math.sin(mid), rb - ra, (ya - yb) * Math.cos(mid)];
      if (i === 1) {
        tri(material, discAt(0, a, ya), discAt(rb, a, yb), discAt(rb, b, yb), facing);
        continue;
      }
      const strip = (into, a0, a1, sink = 0) => {
        quad(into, [discAt(ra, a0, ya - sink), discAt(ra, a1, ya - sink), discAt(rb, a1, yb - sink), discAt(rb, a0, yb - sink)], facing);
      };
      if ((k !== 5 && k !== 26) || i > 4) {
        strip(material, a, b);
        continue;
      }

      // Two narrow service channels cross the arc, with lowered floors and metal sides.
      const left = mid - 0.015;
      const right = mid + 0.015;
      const deep = 0.082;
      strip(material, a, left);
      strip(h.dark, left, right, deep);
      strip(material, right, b);
      for (const [edge, side] of [[left, 1], [right, -1]]) {
        const normal = [side * Math.cos(edge), 0, -side * Math.sin(edge)];
        quad(h.steel, [discAt(ra, edge, ya), discAt(rb, edge, yb), discAt(rb, edge, yb - deep), discAt(ra, edge, ya - deep)], normal);
      }
      const cap = (r, y, side) => quad(h.frame, [discAt(r, left, y), discAt(r, right, y), discAt(r, right, y - deep), discAt(r, left, y - deep)], [side * Math.sin(mid), 0, side * Math.cos(mid)]);
      if (i === 2) cap(ra, ya, 1);
      if (i === 4) cap(rb, yb, -1);
    }

    // Divider ribs and plated sleeves are set behind the outer lips.
    const center = discAt(r - 0.41, mid, (high + low) / 2);
    const tangent = [Math.cos(mid), 0, -Math.sin(mid)];
    const outward = [Math.sin(mid), 0, Math.cos(mid)];
    const inset = discAt(r - 0.49, mid, (high + low) / 2);
    const span = (k % 5 === 2 ? 0.29 : 0.43) - (k % 3 === 0 ? 0.06 : 0);
    block(k % 5 === 2 ? h.collar : h.vent, inset, [tangent, AXES[1], outward], [span, 0.23, k % 4 === 2 ? 0.15 : 0.043], ['-w']);
    if (k % 3 === 0) {
      block(h.collar, center, [tangent, AXES[1], outward], [0.055, 0.3, 0.09]);
    } else if (k % 4 === 2) {
      block(h.steel, center, [tangent, AXES[1], outward], [0.2, 0.10, 0.09]);
      const bolts = discAt(r - 0.14, mid, (high + low) / 2);
      block(h.bare, bolts, [tangent, AXES[1], outward], [0.065, 0.038, 0.028]);
    }
  }
}

function spinePart(h) {
  const [aft, fore] = spine.z;
  const base = disc.top - 0.23;
  const top = spine.top;
  loft([
    { z: aft, pts: octagon([-0.67, 0.67], [base - 0.65, top - 0.64], 0.15) },
    { z: -7.5, pts: octagon([-spine.half, spine.half], [base, top - 0.14], 0.23) },
    { z: -5.9, pts: octagon([-1.29, 1.29], [base, top], 0.24) },
    { z: -3.97, pts: octagon([-1.23, 1.23], [base, top], 0.24) },
    { z: 1.9, pts: octagon([-1.48, 1.48], [base, top - 0.16], 0.25) },
    { z: fore + 0.09, pts: octagon([-1.35, 1.35], [base, top - 0.07], 0.18) },
  ], (i, k) => k === 3 || k === 4 || k === 5 ? h.rust : h.pale);

  for (const [z0, z1, y] of [[-6.32, -5.95, 4.98], [-2.05, -0.93, 4.95], [0.8, 1.64, 4.87], [3, 4.42, 4.93]]) {
    slab({ all: h.frame, '+y': h.vent, '-y': null }, [-0.46, y - 0.14, z0], [0.46, y, z1]);
    for (const x of [-0.43, 0.43]) slab({ all: h.pale, '-y': null }, [x - 0.045, y - 0.022, z0], [x + 0.045, y + 0.022, z1]);
  }
}

const NOZZLE_STEPS = 24;
const NOZZLE_FACE = engines.z + 0.015;
const NOZZLE_FIRE = NOZZLE_FACE + 0.49;
const NOZZLE_SPLAY = 0.105;

function engineTrunks(h) {
  const { x, y, z, r, box } = engines;
  const outer = r + 0.19;
  for (const side of SIDES) {
    // Each trunk widens and sweeps outward into its splayed barrel.
    const yaw = -side * NOZZLE_SPLAY;
    const sections = [
      [z + 0.93, x - 0.09, 1.41, y - outer + 0.08, 4.82, 0.44],
      [z + 1.76, x - 0.13, 1.42, 2.73, 4.86, 0.37],
      [-8.29, x - 0.71, 1.27, 3.43, 4.94, 0.34],
      [-5.87, 1.72, 0.94, 3.87, 4.99, 0.24],
      [box.z[1] - 0.74, 1.32, 0.63, 4.08, 4.68, 0.17],
    ];
    loft(sections.map(([at, offset, half, low, high, chamfer]) => ({
      z: at, pts: octagon([side * offset - half, side * offset + half], [low, high], chamfer),
    })), (i, k) => {
      if (i < 0) return null;
      return k >= 3 && k <= 5 ? h.rust : k === 0 ? h.dark : h.pale;
    });

    for (const s of SIDES) {
      const a = [side * (x - 0.13) + s * 1.435, 3.94, z + 1.81];
      const b = [side * (x - 0.71) + s * 1.28, 4.10, -8.33];
      quad(h.vent, [[a[0], a[1] - 0.29, a[2]], [b[0], b[1] - 0.29, b[2]], [b[0], b[1] + 0.29, b[2]], [a[0], a[1] + 0.29, a[2]]], [s, 0, 0]);
    }

    const c = [side * x, y];
    const ring = (mat, r0, z0, r1, z1, n) => hoop(mat, c, r0, z0, r1, z1, NOZZLE_STEPS, n, yaw, NOZZLE_FACE);
    ring(h.collar, outer - 0.09, z + 1.31, outer, z + 0.92);
    ring(h.steel, outer, z + 0.92, outer, NOZZLE_FACE + 0.16);
    ring(h.frame, outer, z + 0.63, outer + 0.025, z + 0.46);
    ring(h.bare, outer + 0.027, NOZZLE_FACE + 0.16, outer + 0.028, NOZZLE_FACE + 0.047);
    ring(h.steel, outer + 0.029, NOZZLE_FACE + 0.047, outer - 0.04, NOZZLE_FACE, [0, 0, -1]);
    ring(h.brass, outer - 0.04, NOZZLE_FACE, r + 0.035, NOZZLE_FACE, [0, 0, -1]);
    ring(h.frame, r + 0.035, NOZZLE_FACE, r * 0.91, NOZZLE_FIRE, 'in');
    ring(h.dark, r * 0.91, NOZZLE_FIRE, r * 0.82, NOZZLE_FIRE + 0.16, 'in');
  }

  // One bar between the hubs sits ahead of the light from the two throats.
  const barZ = z - 0.08;
  slab({ all: h.steel, '+y': h.bare }, [-x, y - 0.071, barZ - 0.06], [x, y + 0.071, barZ + 0.14]);
  slab({ all: h.collar, '-z': h.vent }, [-0.57, y - 0.25, barZ], [0.57, y + 0.24, z + 1.09]);
  for (const side of SIDES) {
    const cx = side * x;
    hoop(h.bare, [cx, y], 0.18, barZ - 0.10, 0.235, barZ + 0.02, 12);
    hoop(h.steel, [cx, y], 0.18, barZ - 0.10, 0, barZ - 0.10, 12, [0, 0, -1]);
  }
}

function turretPart(h) {
  const [x, z] = turret.at;
  const { y, r } = turret;
  drum(h.steel, x, z, r + 0.1, y - 0.065, y + 0.105, 18, true);
  drum(h.brown, x, z, r + 0.01, y + 0.09, y + 0.2, 18, false);
  dome(h.rust, [x, y + 0.19, z], r * 0.91, 18, 5, 0.61);
  for (const a of [0.15, 1.72, 3.29, 4.86]) {
    for (let i = 0; i < 5; i += 1) {
      const at = (e, b) => [
        x + r * 0.921 * Math.cos(e) * Math.cos(b),
        y + 0.19 + r * 0.56 * Math.sin(e),
        z + r * 0.921 * Math.cos(e) * Math.sin(b),
      ];
      const e0 = i * 0.288;
      const e1 = (i + 1) * 0.288;
      quad(h.frame, [at(e0, a), at(e0, a + 0.065), at(e1, a + 0.065), at(e1, a)], sub(at(e0, a), [x, y + 0.19, z]));
    }
  }
  slab({ all: h.steel, '+z': h.frame }, [x + 0.27, y + 0.17, z + 0.58], [x + 0.79, y + 0.40, z + 0.92]);
  for (const dx of [0.43, 0.63]) {
    const c = [x + dx, y + 0.27];
    hoop(h.steel, c, 0.061, z + 0.84, 0.061, z + 2.19, 8);
    hoop(h.bare, c, 0.078, z + 0.79, 0.078, z + 1.22, 8);
    hoop(h.frame, c, 0.074, z + 2.19, 0.03, z + 2.19, 8, [0, 0, 1]);
  }
}

///////////////
// Belly and landing gear
///////////////

const clippedRect = (x, z, half, deep, cut) => [
  [x - half + cut, z - deep], [x + half - cut, z - deep], [x + half, z - deep + cut], [x + half, z + deep - cut],
  [x + half - cut, z + deep], [x - half + cut, z + deep], [x - half, z + deep - cut], [x - half, z - deep + cut],
];

// The flat underside is pierced by a handful of service wells. The outer bevel
// carries separate plate runs, outside the jet discs and the ramp swing.
function bellyPlates(h) {
  const lower = disc.belly;
  const [rim] = disc.rim;
  const outline = Array.from({ length: RIM_STEPS + 1 }, (_, k) => {
    const [x, , z] = discAt(disc.under, rimAngle(k), lower);
    return [x, z];
  });
  const bays = [
    [-3.48, -3.34, 0.9, 1.12], [3.37, -3.82, 0.91, 1.26],
    [-1.22, -4.90, 0.71, 1.24], [1.11, -5.69, 0.67, 0.85], [0.61, -2.77, 1.07, 0.67],
  ];
  const holes = bays.map(([x, z, wide, long]) => clippedRect(x, z, wide, long, 0.14));
  const vector = (loop) => loop.map(([x, z]) => new THREE.Vector2(x, z));
  const points = outline.concat(...holes);
  for (const face of THREE.ShapeUtils.triangulateShape(vector(outline), holes.map(vector))) {
    const [a, b, c] = face.map((i) => [points[i][0], lower, points[i][1]]);
    tri(h.belly, a, b, c, [0, -1, 0]);
  }

  for (const [i, [x, z, wide, long]] of bays.entries()) {
    const outer = holes[i];
    const inner = clippedRect(x, z, wide - 0.12, long - 0.12, 0.09);
    for (let k = 0; k < outer.length; k += 1) {
      const next = (k + 1) % outer.length;
      const at = ([px, pz], y) => [px, y, pz];
      const normal = [x - outer[k][0], -0.65, z - outer[k][1]];
      quad(h.steel, [at(outer[k], lower), at(outer[next], lower), at(inner[next], lower + 0.09), at(inner[k], lower + 0.09)], normal);
      quad(h.frame, [at(inner[k], lower + 0.09), at(inner[next], lower + 0.09), at(inner[next], lower + 0.21), at(inner[k], lower + 0.21)], normal);
      tri(h.dark, [x, lower + 0.21, z], at(inner[k], lower + 0.21), at(inner[next], lower + 0.21), [0, -1, 0]);
    }
    for (const side of SIDES) {
      const offset = wide * 0.5 * side;
      slab({ all: h.collar, '-y': h.vent }, [x + offset - 0.14, lower + 0.135, z - long * 0.69], [x + offset + 0.14, lower + 0.20, z + long * 0.69]);
    }
  }

  for (let k = 0; k < RIM_STEPS; k += 1) {
    const a = rimAngle(k);
    const b = rimAngle(k + 1);
    const mid = (a + b) / 2;
    const shear = (rim - lower) / (disc.r - disc.under);
    const deck = (r) => lower + (r - disc.under) * shear;
    const facing = [shear * Math.sin(mid), -1, shear * Math.cos(mid)];
    quad(h.belly, [discAt(disc.under, a, lower), discAt(disc.under, b, lower), discAt(disc.r, b, rim), discAt(disc.r, a, rim)], facing);
    if (k % 3 === 2) continue;
    const inner = 7.0 + 0.5 * hash(k + 87);
    const outer = 9.13 + 0.31 * hash(k + 48);
    const aa = a + 0.011;
    const bb = b - 0.011;
    const points = [
      discAt(inner, aa, deck(inner) - 0.045), discAt(inner, bb, deck(inner) - 0.045),
      discAt(outer, bb, deck(outer) - 0.045), discAt(outer, aa, deck(outer) - 0.045),
    ];
    quad(k % 5 === 0 ? h.collar : h.belly, points, facing);
    for (const i of [0, 2]) {
      const p = points[i];
      const q = points[i + 1];
      quad(h.frame, [p, q, [q[0], q[1] + 0.06, q[2]], [p[0], p[1] + 0.06, p[2]]], [(i - 1) * Math.sin(mid), 0, (i - 1) * Math.cos(mid)]);
    }
  }

  for (const [x, z, wide, long] of [[-2.57, 1.05, 1.55, 2.72], [2.83, 1.42, 2.04, 1.37], [0.15, 0.04, 1.21, 2.12], [7.91, 1.68, 1.72, 2.10], [-7.72, 1.12, 1.85, 2.43]]) {
    const y = bellyAt(x, z);
    const w = wide / 2;
    const l = long / 2;
    slab({ all: h.collar, '+y': null, '-y': h.belly }, [x - w, y - 0.12, z - l], [x + w, y + 0.08, z + l]);
    slab({ all: h.steel, '+y': null, '-y': h.vent }, [x - w * 0.64, y - 0.16, z - l * 0.67], [x + w * 0.64, y - 0.12, z + l * 0.67]);
  }
  // The lower spine and its two shoulders step down from the deck. The inboard faces sit higher
  // than their lips, so they retain a shadow from the bow as well as straight below.
  loft([
    { z: -4.23, pts: octagon([-0.48, 0.48], [lower - 0.07, lower + 0.06], 0.06) },
    { z: -3.25, pts: octagon([-0.53, 0.55], [lower - 0.22, lower + 0.07], 0.09) },
    { z: -0.92, pts: octagon([-0.74, 0.67], [lower - 0.29, lower + 0.07], 0.08) },
    { z: 0.81, pts: octagon([-0.61, 0.73], [lower - 0.16, lower + 0.07], 0.09) },
  ], (i, k) => k === 4 ? null : k === 0 ? h.seam : h.collar);
  for (const side of SIDES) {
    const w = side === 1 ? 0.91 : 0.77;
    const section = (x, y) => octagon([side * x - w, side * x + w], [lower - y, lower + 0.07], 0.08);
    loft([
      { z: -2.7, pts: section(3.78, 0.14) },
      { z: -1.54, pts: section(4.14, 0.34) },
      { z: -0.38, pts: section(4.35, 0.34) },
      { z: 0.28, pts: section(4.42, 0.17) },
    ], (i, k) => k === 4 ? null : k === 0 ? h.seam : h.frame);
  }
}

const gearMetal = std('#FFFFFF', { rough: 0.65, metal: 0.21 });
gearMetal.vertexColors = true;

function gear(g, paint) {
  for (const [x, z] of legs) {
    const top = bellyAt(x, z);
    const foot = leg(g, [x, top + 0.12, z]);
    const { steel, dark, bare, frame } = Object.fromEntries(['steel', 'dark', 'bare', 'frame'].map((name) => [name, bin()]));
    const sled = [
      [-0.98, 0.43, 0.1], [-0.73, 0.57, 0], [0.71, 0.57, 0], [0.98, 0.43, 0.12],
    ];
    loft(sled.map(([along, half, low]) => ({
      z: z + along, pts: octagon([x - half, x + half], [low, low + 0.15], 0.05),
    })), (i, k) => k === 4 ? bare : k === 0 ? dark : steel);

    slab({ all: frame, '+y': bare }, [x - 0.32, 0.1, z - 0.36], [x + 0.32, 0.23, z + 0.19]);
    slab({ all: dark, '-y': steel }, [x - 0.43, top - 0.06, z - 0.45], [x + 0.43, top + 0.15, z + 0.39]);
    const mid = top - 0.19;
    const angle = z > 0 ? -1 : 1;
    for (const side of SIDES) {
      const sx = x + side * 0.19;
      const lower = [sx, 0.23, z - angle * 0.22];
      const upper = [sx, mid, z + angle * 0.24];
      const barrel = [sx, 0.23 + (mid - 0.23) * 0.46, z - angle * 0.008];
      rod(bare, lower, upper, 0.062, 8);
      rod(steel, barrel, upper, 0.104, 8);
      for (const [cx, cy, cz, r] of [[...lower, 0.123], [...upper, 0.149]]) {
        rod(frame, [cx - 0.105, cy, cz], [cx + 0.105, cy, cz], r, 10);
        rod(bare, [cx + side * 0.092, cy, cz], [cx + side * 0.13, cy, cz], r * 0.68, 8);
      }
    }
    rod(steel, [x, 0.2, z - angle * 0.43], [x, mid, z + angle * 0.21], 0.072, 8);
    // One mesh per folding group, with separate tones for the pad, sleeve and piston.
    const joined = { ...bin(), color: [] };
    for (const [name, into] of Object.entries({ steel, dark, bare, frame })) {
      joined.position.push(...into.position);
      joined.normal.push(...into.normal);
      joined.uv.push(...into.uv);
      const color = paint[name].color.toArray();
      for (let i = 0; i < into.position.length; i += 3) joined.color.push(...color);
    }
    heap(foot, joined, gearMetal, 'own');
  }
}

function rampWell(h) {
  const reach = HINGE[2] + RAMP_LONG + 0.09;
  const low = 3.56;
  const half = slot.half;
  slab({ all: h.dark, '-y': h.frame }, [slot.x - half, low, slot.z[0]], [slot.x + half, slot.roof + 0.02, reach]);
  for (const side of SIDES) {
    const x = slot.x + side * (RAMP_HALF + 0.1);
    slab({ all: h.dark, '+y': null, '-y': h.belly }, [x - 0.055, HINGE[1] - 0.14, body.z[1]], [x + 0.055, low + 0.01, reach]);
    slab({ all: h.steel, '+y': null }, [x - 0.068, HINGE[1] - 0.17, body.z[1]], [x + 0.068, HINGE[1] - 0.10, reach + 0.015]);
  }
}

function landingLamps(g) {
  const lamps = [];
  const emitters = [];
  const lens = basic('#F3E8D3', { opacity: 0.99, fog: false });
  const housing = std('#414747', { rough: 0.62, metal: 0.3 });
  const cover = new THREE.CircleGeometry(0.16, 12);
  cover.rotateX(P / 2);
  for (const [x, y, z] of [[7.95, 1.06, 6.78], [-7.95, 1.06, 6.78], [0, cab.y[0], 11]]) {
    const lamp = glow(g, '#F3E8D3', 1.1, x, y - 0.08, z, 0.46);
    lamp.userData.rest = 0.46;
    lamps.push(lamp);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), lens);
    disk.rotation.x = P / 2;
    disk.position.set(x, y - 0.012, z);
    g.add(disk);
    emitters.push(disk);
    const plate = new THREE.Mesh(cover, housing);
    plate.position.set(x, y - 0.008, z);
    g.add(plate);
  }
  return { lamps, emitters };
}

export function build(g, m) {
  const paint = paints();
  const h = Object.fromEntries(Object.keys(paint).map((name) => [name, bin()]));
  forward(h);
  podsPart(h);
  tubeCollars(h);
  cockpit(h);
  probePart(h);

  discShell(h);
  spinePart(h);
  engineTrunks(h);
  turretPart(h);

  bellyPlates(h);
  rampWell(h);

  const mapping = { top: 'plan', belly: 'plan', vent: 'own', ribbed: 'own', glass: 'own' };
  for (const name of Object.keys(h)) heap(g, h[name], paint[name], mapping[name] ?? 'skin', name !== 'frame' && name !== 'glass');
  gear(g, paint);

  // The halo blooms beyond the lip, with the annulus and core inside the throat.
  const fire = fires(g, SIDES.map((side) => {
    const yaw = -side * NOZZLE_SPLAY;
    const deep = NOZZLE_FIRE - NOZZLE_FACE;
    return [side * engines.x + Math.sin(yaw) * deep, engines.y, NOZZLE_FACE + Math.cos(yaw) * deep, yaw];
  }), engines.r * 0.94);
  for (const halo of fire.glows) halo.position.z = engines.z - 0.26;
  const lights = landingLamps(g);
  const { ramp: swing, spill, strips } = ramp(g, m);
  const row = jets(g);

  // Outside the cabin the ship's height also triggers the landing plumes.
  const berth = { y: null, x: 0, z: 0 };
  const watch = g.children.find((child) => child.isMesh);
  if (watch) {
    watch.onBeforeRender = () => {
      const e = g.matrixWorld.elements;
      if (berth.y === null) [berth.x, berth.y, berth.z] = [e[12], e[13], e[14]];
      const rise = e[13] - berth.y;
      row.userData.lift = rise > 0.04 && rise < 7 && Math.hypot(e[12] - berth.x, e[14] - berth.z) < 1.5;
      row.visible = row.userData.lift || !!row.userData.aboard;
    };
  }
  return { ramp: swing, spill, strips, glows: fire.glows, ring: fire.ring, core: fire.core, jump: fire.jump, jets: row, ...lights };
}
