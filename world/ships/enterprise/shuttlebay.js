// Stern hangar and arrival hall, with a service transfer to the engineering deck.
import { THREE, basic, box, glow, sign, std } from '../../../storyboard/rig.js';
import { SHUTTLEBAY, toRoom } from './plan.js';
import { hash, pile, placard, quad, tiled } from './engineering.js';
import { arrivalPose } from './flight.js';
import { mirrorRoom, roundedBox, smoothed } from './kit.js';
import { occlude, palette, reflect, surroundings, wear } from '../../../storyboard/shipkit.js';

export const ready = true;
export const { AREAS, DOORWAYS } = SHUTTLEBAY;

const { deck, hall, stern, transfer, engineering } = SHUTTLEBAY;
const y = deck.at[1];
const bulkhead = SHUTTLEBAY.DOORWAYS[0];
const [doorW, doorH] = bulkhead.span;
const bayEnd = bulkhead.at[2];
const hallEnd = hall.at[2] + hall.half[1];
const aft = stern.at[2];
const warm = basic('#EED2A0');
const cold = basic('#B3E2ED');
const amber = basic('#E8B365');
const finish = (color, name, o) => Object.assign(std(color, { flat: false, ...o }), { userData: { finish: name } });
const dim = finish('#2E3C3F', 'dark', { rough: 0.5, metal: 0.18 });
const charcoal = finish('#46565A', 'paint', { rough: 0.46, metal: 0.2 });
const panels = finish('#5B6B6C', 'paint', { rough: 0.5, metal: 0.16 });
const alloy = finish('#7F989B', 'alloy', { rough: 0.36, metal: 0.4 });
const truss = finish('#8B9482', 'truss', { rough: 0.36, metal: 0.24 });
const edge = finish('#B9BEA2', 'alloy', { rough: 0.36, metal: 0.32 });
const marks = finish('#BBA65F', 'marks', { rough: 0.74 });
const smoke = finish('#14303A', 'glass', { rough: 0.12, metal: 0.4 });
const SIGNALS = [basic('#EA6D4D'), basic('#76D4B1')];

function plateSkin(pen, w, h) {
  pen.fillStyle = '#777D75';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    const x = (i % 2) * w / 2;
    const z = Math.floor(i / 2) * h / 2;
    const light = 108 + Math.floor(hash(i + 19) * 18);
    pen.fillStyle = `rgb(${light},${light + 5},${light + 3})`;
    pen.fillRect(x + 1, z + 1, w / 2 - 2, h / 2 - 2);
    pen.strokeStyle = '#525954';
    pen.strokeRect(x + 1, z + 1, w / 2 - 2, h / 2 - 2);
    pen.fillStyle = '#92988B';
    for (const u of [5, w / 2 - 7]) for (const v of [5, h / 2 - 7]) pen.fillRect(x + u, z + v, 2, 2);
  }
  for (let i = 0; i < 720; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(151,156,139,0.35)' : 'rgba(51,57,52,0.18)';
    pen.fillRect(w * hash(i * 4.1), h * hash(i * 5.3), 1 + hash(i * 1.4) * 7, 1);
  }
}

// Painted plate: one repeat of the drawing is two plates by two.
function skin(color, name, metal = 0.15) {
  const mat = finish(color, name, { rough: 0.56, metal, side: THREE.DoubleSide });
  mat.map = tiled(512, (pen, w, h) => {
    pen.scale(2, 2);
    plateSkin(pen, w / 2, h / 2);
  });
  return mat;
}

// The metres one repeat of a skin covers on the decks and the hall's walls.
const PLATES = 2.4;

// A slab in a skin, its plates at one size on every face.
function slab(w, h, d) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  const { uv, normal } = geometry.attributes;
  for (let i = 0; i < uv.count; i += 1) {
    const [across, along] = Math.abs(normal.getX(i)) > 0.5 ? [d, h] : Math.abs(normal.getY(i)) > 0.5 ? [w, d] : [w, h];
    uv.setXY(i, (uv.getX(i) * across) / PLATES, (uv.getY(i) * along) / PLATES);
  }
  return geometry;
}

// A surface through rows of points, smooth but for its creases; `skinned` gives each corner's
// texture coordinates from its row and column.
function sheet(rows, crease = 0.7, skinned = null) {
  const positions = [];
  const uvs = [];
  const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-6;
  for (let i = 1; i < rows.length; i += 1) {
    for (let j = 1; j < rows[0].length; j += 1) {
      const corners = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]];
      for (const triangle of [[0, 1, 2], [0, 2, 3]]) {
        const spots = triangle.map((k) => rows[corners[k][0]][corners[k][1]]);
        if (!spots.every((p, k) => apart(p, spots[(k + 1) % 3]))) continue;
        for (const p of spots) positions.push(...p);
        if (skinned) for (const k of triangle) uvs.push(...skinned(...corners[k]));
      }
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (skinned) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return smoothed(geometry, crease);
}

// A turned part with its rims eased.
function drum(top, base, h, sides) {
  const r = Math.min(0.022, h * 0.3, top * 0.3);
  const profile = [[0, -h / 2], [base - r, -h / 2], [base, -h / 2 + r], [top, h / 2 - r], [top - r, h / 2], [0, h / 2]];
  return sheet(Array.from({ length: sides + 1 }, (_, i) => {
    const a = ((i % sides) / sides) * 2 * Math.PI;
    return profile.map(([out, up]) => [out * Math.sin(a), up, out * Math.cos(a)]);
  }), 0.9);
}

// A box with its edges eased. Slivers and lamps keep plain edges: nothing would show on them.
const eased = (material, w, h, d, r = 0.02) => {
  const thin = Math.min(w, h, d);
  return !material.isMeshStandardMaterial || thin < 0.03 ? new THREE.BoxGeometry(w, h, d) : roundedBox(w, h, d, Math.min(r, thin * 0.3), r > 0.045 ? 2 : 1);
};

// A pile (engineering.js) whose boxes and turned parts have soft edges.
function fittings(parent) {
  const heap = pile(parent);
  return {
    ...heap,
    plain: heap.box,
    box: (material, w, h, d, at, turn, r) => heap.put(material, () => eased(material, w, h, d, r), at, turn),
    cyl: (material, top, base, h, at, turn, sides = 24) => heap.put(material, () => drum(top, base, h, sides), at, turn),
  };
}

function light(zone, color, intensity, distance, at) {
  const point = new THREE.PointLight(color, intensity, distance, 1.45);
  point.position.set(...at);
  zone.add(point);
}

function strut(heap, mat, top, foot, width, depth) {
  const a = new THREE.Vector3(...top);
  const b = new THREE.Vector3(...foot);
  const run = a.clone().sub(b);
  const geometry = roundedBox(width, run.length(), depth, Math.min(0.045, Math.min(width, depth) * 0.22));
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), run.normalize()));
  heap.put(mat, geometry, a.lerp(b, 0.5).toArray());
}

function fixture(heap, x, height, z, length, color = cold) {
  heap.box(dim, 0.19, 0.12, length + 0.18, [x, height, z]);
  heap.plain(alloy, 0.15, 0.044, length + 0.055, [x, height - 0.065, z]);
  heap.box(color, 0.09, 0.025, length, [x, height - 0.09, z]);
}

function parameters(z) {
  const flare = Math.max(0, Math.min(1, (z - aft) / 6));
  return { half: stern.span[0] / 2 + (deck.half[0] - stern.span[0] / 2) * flare, crown: stern.span[1] + flare };
}

function archAt(i, z) {
  const a = i * Math.PI / 12;
  const { half, crown } = parameters(z);
  return [half * Math.cos(a), y + Math.pow(Math.sin(a), 0.72) * crown, z];
}

// A rib round the bay at z, `width` deep off the hull and `depth` along the bay, bent in one curve;
// `inside` moves its line.
const BENDS = 40;
function rib(z, width, depth, inside = (p) => p) {
  const line = Array.from({ length: BENDS + 1 }, (_, i) => inside(archAt((12 * i) / BENDS, z)));
  const [u, v] = [width / 2, depth / 2];
  const r = Math.min(0.045, width * 0.22);
  const outline = [[u, r - v], [u, v - r], [u - r, v], [r - u, v], [-u, v - r], [-u, r - v], [r - u, -v], [u - r, -v], [u, r - v]];
  return sheet(line.map(([x, up, zz], i) => {
    const [from, to] = [line[Math.max(0, i - 1)], line[Math.min(BENDS, i + 1)]];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [nx, ny] = [(to[1] - from[1]) / long, (from[0] - to[0]) / long];
    return outline.map(([out, along]) => [x + nx * out, up + ny * out, zz + along]);
  }), 0.9);
}

// The bulkhead's bay face, plated: pressed panels wherever a whole one fits under the arch, clear
// of the doorway and its sign.
function plated(heap, z) {
  const { half, crown } = parameters(z);
  for (let row = 0; row < 5; row += 1) {
    const middle = 1.1 + row * 1.75;
    for (let i = 0; i < 5; i += 1) {
      const x = i ? 1.05 + i * 2.25 : 0;
      const wide = i ? 2.15 : 4.35;
      const corner = Math.min(1, (x + wide / 2) / half);
      if ((!i && row < 2) || Math.pow(1 - corner * corner, 0.36) * crown < middle + 1.1) continue;
      for (const s of i ? [-1, 1] : [1]) heap.box(panels, wide, 1.65, 0.07, [s * x, y + middle, z - 0.185], [0, 0, 0], 0.02);
    }
  }
}

function portal(zone, heap, z, half, high) {
  const jamb = doorW / 2 + 0.14;
  const sideWidth = half - doorW / 2;
  for (const s of [-1, 1]) {
    heap.box(charcoal, sideWidth, high, 0.33, [s * (half - sideWidth / 2), y + high / 2, z]);
    heap.box(alloy, 0.26, doorH + 0.27, 0.58, [s * jamb, y + doorH / 2, z]);
    heap.box(dim, 0.18, doorH * 0.83, 0.05, [s * jamb, y + doorH / 2, z - 0.304]);
    heap.box(cold, 0.055, doorH * 0.71, 0.028, [s * jamb, y + doorH / 2, z - 0.338]);
  }
  heap.box(charcoal, doorW, high - doorH, 0.34, [0, y + (doorH + high) / 2, z]);
  heap.box(alloy, doorW + 0.54, 0.23, 0.58, [0, y + doorH + 0.11, z]);
  sign(zone, 1.39, 0.21, placard('ARRIVALS / 07', '#DCE7D3', '#222E2D'),
    { y: y + doorH + 0.37, z: z - 0.184, ry: Math.PI, ppm: 240 });
}

// The shuttle's shell in one skin through its stations, front to back, its folds and both its ends
// rolled over.
function pressed(stations) {
  const roll = (corners) => corners.flatMap((p, i) => {
    const toward = (q) => {
      const k = Math.min(0.42, 0.14 / Math.hypot(q[0] - p[0], q[1] - p[1]));
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const from = toward(corners[(i + 5) % 6]);
    const to = toward(corners[(i + 1) % 6]);
    return [0, 1, 2, 3, 4].map((step) => {
      const t = step / 4;
      return [0, 1].map((c) => (1 - t) ** 2 * from[c] + 2 * t * (1 - t) * p[c] + t * t * to[c]).concat(p[2]);
    });
  });
  const drawn = (loop, by, back) => {
    const middle = (Math.min(...loop.map((p) => p[1])) + Math.max(...loop.map((p) => p[1]))) / 2;
    return loop.map(([px, py, pz]) => {
      const k = 1 - Math.min(1, by / Math.hypot(px, py - middle));
      return [px * k, middle + (py - middle) * k, pz + back];
    });
  };
  const [tail, body, nose] = stations.map(roll);
  const lip = 0.09;
  const turn = [[9, 0], [lip, 0], [lip * 0.3, 0.3], [0, 1]];
  const loops = [
    ...turn.map(([by, k]) => drawn(nose, by, -lip * k)), body, ...turn.toReversed().map(([by, k]) => drawn(tail, by, lip * k)),
  ];
  return sheet(loops.map((loop) => [...loop, loop[0]]), 0.8);
}

// A plate on four corners of the shell, drawn in from its folds by `margin` of its size and
// `proud` metres off it; bowed out by `bow` in its middle where it is glass.
function inlay(corners, margin = 0.13, proud = 0.012, bow = 0) {
  const at = corners.map((p) => new THREE.Vector3(...p));
  const middle = at.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(4);
  const out = at[1].clone().sub(at[0]).cross(at[2].clone().sub(at[0])).normalize();
  const away = middle.clone().sub(new THREE.Vector3(0, 0.83, Math.abs(out.z) > 0.8 ? 0 : middle.z));
  const facing = out.dot(away) > 0;
  if (!facing) out.negate();
  const drawn = at.map((p) => p.lerp(middle, margin).addScaledVector(out, proud));
  if (!facing) drawn.reverse();
  if (!bow) return quad(...drawn.map((p) => p.toArray()));
  const [a, b, c, d] = drawn;
  const part = [0, 1, 2, 3, 4, 5, 6].map((i) => i / 6);
  return sheet(part.map((s) => part.map((t) => a.clone().lerp(b, s).lerp(d.clone().lerp(c, s), t)
    .addScaledVector(out, bow * (1 - (2 * s - 1) ** 2) * (1 - (2 * t - 1) ** 2)).toArray())), 1);
}

// The shuttle's taper stays inside its parked footprint and keeps the aisle open.
function shuttle(zone, x, z, number, turn, shell) {
  const ship = new THREE.Group();
  ship.position.set(x, y, z);
  ship.rotation.y = turn;
  zone.add(ship);
  const heap = fittings(ship);
  const runners = [[-2.77, 1.19, 0.34, 1.32], [1.38, 1.34, 0.36, 1.31], [2.65, 0.94, 0.46, 1.16]];
  const ring = ([cz, h, lo, hi]) => [
    [-h * 0.73, lo, cz], [h * 0.73, lo, cz], [h, lo + 0.22, cz],
    [h * 0.79, hi, cz], [-h * 0.79, hi, cz], [-h, lo + 0.22, cz],
  ];
  const stations = runners.map(ring);
  heap.put(shell, () => pressed(stations));
  // The glass and the end plates sit in the pressed shell, a finger's width inside its folds.
  const [a, m, b] = stations;
  for (const pane of [[m[2], m[3], b[3], b[2]], [m[4], m[5], b[5], b[4]], [b[5], b[2], b[3], b[4]]]) {
    heap.put(dim, () => inlay(pane, 0.1, 0.01));
    heap.put(smoke, () => inlay(pane, 0.17, 0.014, 0.03));
  }
  heap.put(charcoal, () => inlay([a[2], a[5], a[4], a[3]]));
  heap.put(charcoal, () => inlay([a[1], a[0], a[5], a[2]]));
  for (const s of [-1, 1]) {
    heap.box(charcoal, 0.35, 0.39, 3.9, [s * 1.34, 0.62, -0.42], [0, 0, 0], 0.09);
    heap.box(alloy, 0.2, 0.079, 3.66, [s * 1.43, 0.83, -0.43]);
    heap.box(dim, 0.2, 0.14, 4.1, [s * 1.07, 0.12, -0.2], [0, 0, 0], 0.04);
    heap.box(alloy, 0.09, 0.34, 0.09, [s * 1.07, 0.29, -1.75]);
    heap.box(alloy, 0.09, 0.34, 0.09, [s * 1.07, 0.29, 1.29]);
    heap.box(SIGNALS[(s + 1) / 2], 0.14, 0.08, 0.11, [s * 1.35, 0.79, 1.55]);
    heap.box(cold, 0.16, 0.12, 0.03, [s * 1.35, 0.67, -2.381]);
    heap.box(dim, 0.023, 0.39, 1.72, [s * 1.187, 0.77, -0.44]);
    for (let n = 0; n < 3; n += 1) {
      heap.box(smoke, 0.025, 0.13, 0.21, [s * 1.13, 1.15, -1.4 + n * 0.41]);
    }
    sign(ship, 1.23, 0.135, placard(`NCC-1701 / ${number}`, '#273236', '#AEB7A9'),
      { x: s * 1.203, y: 0.78, z: -0.43, ry: s * Math.PI / 2, ppm: 210 });
  }
  heap.box(alloy, 0.055, 0.64, 0.09, [0, 0.888, 2.66]);
  heap.box(alloy, 0.055, 0.64, 0.04, [0, 0.888, -2.8]);
  heap.done();
  return ship;
}

function buildDeck(zone, shell) {
  const heap = fittings(zone);
  const floor = skin('#A9BAB4', 'deck', 0.21);
  floor.roughness = 0.34;
  const hullLiner = skin('#A3ACA5', 'liner');
  const shield = new THREE.Shape();
  const ribs = [aft, -218.8, -215.6, -212.4, -209.2, -206, -202.8, bayEnd];
  const laid = (at) => at.map(([x, , z]) => [x / PLATES, z / PLATES]);
  for (let r = 0; r < ribs.length - 1; r += 1) {
    const [z0, z1] = ribs.slice(r, r + 2);
    const a = parameters(z0).half;
    const b = parameters(z1).half;
    const corners = [[-a, y, z0], [-b, y, z1], [b, y, z1], [a, y, z0]];
    heap.put(floor, () => quad(...corners, laid(corners)));
  }
  heap.put(hullLiner, () => sheet(Array.from({ length: BENDS + 1 }, (_, i) => ribs.map((z) => archAt((12 * i) / BENDS, z))), 0.7,
    (i, j) => [(12 * i) / BENDS, j * 1.5]));
  for (const z of ribs) {
    heap.put(charcoal, () => rib(z, z === aft ? 0.42 : 0.26, z === aft ? 0.54 : 0.28));
    heap.put(alloy, () => rib(z, 0.088, 0.22, ([x, yy, zz]) => [x * 0.975, y + (yy - y) * 0.979, zz]));
    for (const s of [-1, 1]) {
      const { half } = parameters(z);
      const base = s * (half - 0.31);
      const branch = [s * (half - 2.18), y + 5.3, z];
      strut(heap, charcoal, branch, [base, y + 0.11, z], 0.42, 0.43);
      strut(heap, alloy, [s * (half - 4.98), y + 7.65, z], branch, 0.25, 0.31);
      strut(heap, charcoal, [s * (half - 0.6), y + 6.88, z], branch, 0.31, 0.36);
      const hx = s * (half - 4.8);
      fixture(heap, hx, y + 7.68, z + 0.15, 0.58);
      heap.box(amber, 0.088, 0.1, 0.19, [s * (half - 0.78), y + 1.35, z + 0.23]);
    }
  }
  shield.moveTo(stern.span[0] / 2, 0);
  for (let i = 1; i <= 12; i += 1) {
    const [x, yy] = archAt(i, aft);
    shield.lineTo(x, yy - y);
  }
  shield.closePath();
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(shield), basic('#223B45', { side: THREE.DoubleSide }));
  pane.scale.set(2.0, 1.7, 1);
  pane.position.set(0, y - 2, aft - 5.65);
  pane.userData.outside = 'window';
  zone.add(pane);
  // The docked shuttle's boarding deck runs up to the open sill.
  heap.box(charcoal, 2.8, 0.15, 5.55, [0, y - 0.075, aft - 2.59]);
  for (const s of [-1, 1]) {
    heap.box(alloy, 0.09, 0.18, 5.4, [s * 1.38, y + 0.02, aft - 2.59]);
    for (let i = 0; i < 8; i += 1) {
      heap.box(i % 3 === 0 ? warm : cold, 0.045, 0.008, 0.18, [s * 1.27, y + 0.004, aft - 0.38 - i * 0.66]);
    }
  }
  heap.box(dim, stern.span[0] - 0.35, 0.19, 0.68, [0, y - 0.064, aft + 0.25]);
  heap.box(alloy, stern.span[0] - 0.58, 0.042, 0.14, [0, y + 0.015, aft + 0.15]);
  for (let i = -11; i <= 11; i += 1) {
    heap.box(i % 3 === 0 ? cold : charcoal, 0.16, 0.018, 0.22, [i * 0.75, y + 0.015, aft + 0.51]);
  }
  portal(zone, heap, bayEnd, deck.half[0], deck.height);
  plated(heap, bayEnd);
  for (const s of [-1, 1]) {
    heap.box(marks, 0.048, 0.009, bayEnd - aft - 1, [s * 2.67, y + 0.004, (bayEnd + aft) / 2]);
    heap.box(charcoal, 0.28, 0.07, bayEnd - aft - 1, [s * 2.93, y - 0.022, (bayEnd + aft) / 2]);
    for (const z of [-220.3, -218, -215.7, -213.4, -211.1, -208.8, -206.5, -204.2, -201.9]) {
      heap.box(cold, 0.076, 0.012, 0.2, [s * 2.93, y + 0.02, z]);
      heap.box(marks, 0.065, 0.012, 0.6, [s * 3.22, y + 0.006, z]);
    }
    for (const z of [-216.5, -213.3, -210.1, -206.9, -203.7, -200.5]) {
      const x = s * 11.85;
      heap.box(charcoal, 0.48, 0.92, 2.68, [x, y + 0.46, z]);
      heap.box(truss, 0.55, 0.075, 2.7, [x, y + 0.94, z]);
      heap.box(warm, 0.035, 0.085, 0.55, [x - s * 0.25, y + 0.71, z]);
    }
    for (const z of [-214, -207.6, -201.2]) {
      const x = s * 10.86;
      heap.box(dim, 0.85, 0.12, 2.35, [x, y + 2.89, z]);
      heap.box(truss, 0.15, 0.16, 2.37, [x - s * 0.37, y + 2.89, z]);
      strut(heap, truss, [x - s * 0.39, y + 2.83, z + 0.9], [x + s * 0.76, y + 0.2, z - 0.9], 0.13, 0.15);
      strut(heap, charcoal, [x - s * 0.39, y + 2.83, z - 0.9], [x + s * 0.76, y + 0.2, z + 0.9], 0.11, 0.14);
      fixture(heap, x - s * 0.3, y + 2.74, z, 0.7, warm);
    }
  }
  for (const z of [-219.6, -206.2, -200.2]) {
    for (const s of [-1, 1]) heap.box(marks, 0.93, 0.008, 0.115, [s * 0.43, y + 0.006, z - s * 0.21], [0, s * 0.51, 0]);
  }
  for (const [x, z, n] of [[-7.6, -212, '01'], [7.6, -209, '02']]) {
    for (const s of [-1, 1]) {
      heap.box(marks, 0.047, 0.009, 6.18, [x + s * 1.98, y + 0.004, z]);
      heap.box(marks, 3.91, 0.009, 0.048, [x, y + 0.004, z + s * 3.09]);
    }
    sign(zone, 1.4, 0.56, placard(`PAD ${n}`, '#BCCAAD', '#485550'), { x, y: y + 0.006, z: z + 3.02, rx: -Math.PI / 2, ppm: 145 });
    shuttle(zone, x, z, n, x < 0 ? 0.04 : -0.06, shell);
  }
  heap.done();
  light(zone, '#A0D6E3', 50, 17, [-2.5, y + 6.4, -217.8]);
  light(zone, '#C0DAD1', 55, 17, [4.3, y + 6.7, -210.3]);
  light(zone, '#E7C994', 42, 14, [-4, y + 5.3, -203.4]);
  zone.add(new THREE.HemisphereLight('#BBCCC8', '#4B5149', 1.6));
}

function overheadPipe(heap, material, x, height, start, end, radius) {
  const points = [[x, y + 0.29, start + 0.28], [x, height - 0.45, start + 0.28], [x, height, start + 0.75],
    [x, height, end - 1.4], [x * 0.78, height + 0.32, end - 0.78], [x * 0.66, height + 0.32, end - 0.17]];
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  // Measured from point to point, not along its length, so that the bends take most of the rings.
  curve.getPointAt = curve.getPoint;
  curve.getTangentAt = curve.getTangent;
  heap.put(material, () => new THREE.TubeGeometry(curve, 30, radius, 12, false));
  for (let z = start + 2.85; z < end - 2; z += 3) {
    heap.cyl(edge, radius + 0.036, radius + 0.036, 0.09, [x, height, z], [Math.PI / 2, 0, 0], 16);
    heap.plain(charcoal, 0.06, hall.height - (height - y), 0.1, [x, (y + hall.height + height) / 2, z]);
  }
}

function hallKiosk(zone) {
  const [x, yy, z] = transfer.at;
  const kiosk = new THREE.Group();
  kiosk.position.set(x + 1.12, yy, z + 0.52);
  zone.add(kiosk);
  const part = (material, w, h, d, up, r) => {
    const mesh = new THREE.Mesh(eased(material, w, h, d, r), material);
    mesh.position.y = up;
    kiosk.add(mesh);
    return mesh;
  };
  part(dim, 0.48, 0.1, 0.43, 0.05, 0.025);
  part(truss, 0.22, 1.15, 0.22, 0.63, 0.04);
  part(charcoal, 0.46, 0.45, 0.22, 1.34, 0.035).name = 'shuttle-engineering-transfer';
  sign(kiosk, 0.4, 0.19, placard('ENGINEERING', '#C8E7DA', '#203232'),
    { y: 1.39, z: -0.115, ry: Math.PI, ppm: 340 });
  box(kiosk, 0.18, 0.03, 0.018, amber, 0, 1.24, -0.12, false);
}

function buildHall(zone) {
  const heap = fittings(zone);
  const { height, half: [w] } = hall;
  const floor = skin('#A3A695', 'tiles');
  floor.roughness = 0.36;
  const walls = skin('#728684', 'walls');
  const roof = skin('#5C6C69', 'liner');
  const back = (hallEnd + bayEnd) / 2;
  const length = hallEnd - bayEnd;
  heap.put(floor, () => slab(w * 2, 0.15, length), [0, y - 0.075, back]);
  heap.put(roof, () => slab(w * 2, 0.14, length), [0, y + height + 0.04, back]);
  for (const s of [-1, 1]) {
    heap.put(walls, () => slab(0.15, height, length), [s * w, y + height / 2, back]);
    heap.box(dim, 0.18, 0.31, length, [s * (w - 0.13), y + 0.155, back]);
    heap.box(marks, 0.053, 0.007, length - 0.4, [s * 2.64, y + 0.006, back]);
    heap.box(warm, 0.05, 0.016, length - 0.4, [s * 2.8, y + 0.008, back]);
    overheadPipe(heap, alloy, s * 2.75, y + 3.83, bayEnd, hallEnd, 0.125);
    overheadPipe(heap, charcoal, s * 3.54, y + 4.77, bayEnd, hallEnd, 0.099);
    overheadPipe(heap, dim, s * 3.88, y + 4.95, bayEnd + 0.13, hallEnd, 0.064);
    heap.rod(truss, [s * 4.13, y + 0.73, bayEnd + 0.23], [s * 4.13, y + 0.73, hallEnd - 0.24], 0.083, 20);
  }
  const spacing = 3;
  for (let i = 0; i < 6; i += 1) {
    const z = bayEnd + 1.48 + i * spacing;
    heap.box(dim, w * 2, 0.23, 0.24, [0, y + height - 0.11, z]);
    heap.box(alloy, w * 2, 0.04, 0.31, [0, y + height - 0.25, z]);
    for (const s of [-1, 1]) {
      const x = s * 4.04;
      heap.put(truss, () => new THREE.CylinderGeometry(0.37, 0.43, height - 0.11, 36), [x, y + height / 2, z]);
      heap.cyl(dim, 0.46, 0.48, 0.14, [x, y + 0.07, z], [0, 0, 0], 32);
      heap.cyl(edge, 0.415, 0.42, 0.085, [x, y + 3.7, z], [0, 0, 0]);
      heap.box(dim, 0.45, 0.15, 0.63, [x - s * 0.05, y + 4.88, z]);
      const bracketX = s * 3.55;
      heap.box(charcoal, 0.11, 0.44, 0.23, [bracketX, y + 1.32, z]);
      heap.box(warm, 0.045, 0.29, 0.088, [bracketX - s * 0.07, y + 1.34, z]);
      if ((i + (s > 0 ? 1 : 0)) % 2 === 0) glow(zone, '#FFC88B', 0.48, bracketX - s * 0.13, y + 1.35, z, 0.34);
      fixture(heap, s * 2.35, y + height - 0.32, z + 0.17, 0.64, i % 3 === 1 ? cold : warm);
      if (i === 5) continue;
      const z0 = z + 0.24;
      const z1 = z + spacing - 0.24;
      const a = [s * 3.92, y + 0.92, z0];
      const b = [s * 3.92, y + height - 0.36, z1];
      const c = [s * 3.82, y + 0.92, z1];
      const d = [s * 3.82, y + height - 0.36, z0];
      heap.rod(i % 2 ? truss : alloy, a, b, 0.235, 28);
      heap.rod(i % 2 ? edge : charcoal, c, d, 0.19, 28);
      const joint = z + spacing / 2;
      heap.box(dim, 0.125, 0.74, 0.62, [s * 3.6745, y + 3.12, joint], [0.3, 0, 0]);
      for (const k of [-1, 1]) {
        heap.plain(alloy, 0.038, 0.069, 0.069, [s * 3.6, y + 3.13 + k * 0.22, joint], [0.3, 0, 0]);
      }
      heap.box(amber, 0.02, 0.073, 0.205, [s * 3.615, y + 2.89, joint]);
      if ((i + (s > 0 ? 1 : 0)) % 2 === 0) {
        const pool = glow(zone, '#FFC581', 0.58, s * 3.53, y + 2.90, joint, 0.44);
        pool.scale.set(0.73, 0.34, 1);
      }
    }
  }
  // Skinned rear face of the shared portal. The bay owns the wall and its clear opening.
  for (const s of [-1, 1]) {
    heap.box(alloy, 0.045, doorH * 0.75, 0.04, [s * (doorW / 2 + 0.14), y + doorH / 2, bayEnd + 0.31]);
    heap.box(cold, 0.042, doorH * 0.7, 0.024, [s * (doorW / 2 + 0.14), y + doorH / 2, bayEnd + 0.343]);
  }
  sign(zone, 1.4, 0.22, placard('AFT SHUTTLEBAY'), { y: y + doorH + 0.4, z: bayEnd + 0.18, ppm: 240 });
  heap.put(walls, () => slab(w * 2, height, 0.21), [0, y + height / 2, hallEnd]);
  heap.box(dim, 3.15, 3.18, 0.16, [0, y + 1.59, hallEnd - 0.16]);
  for (const s of [-1, 1]) {
    heap.box(truss, 1.38, 2.82, 0.11, [s * 0.71, y + 1.53, hallEnd - 0.27]);
    heap.box(charcoal, 1.07, 0.22, 0.06, [s * 0.71, y + 2.36, hallEnd - 0.34]);
    for (const [up, tall] of [[1.63, 0.88], [0.68, 0.84]]) heap.box(truss, 1.07, tall, 0.05, [s * 0.71, y + up, hallEnd - 0.335]);
    heap.box(amber, 0.66, 0.03, 0.025, [s * 0.71, y + 2.38, hallEnd - 0.376]);
    heap.box(alloy, 0.087, 2.84, 0.063, [s * 1.46, y + 1.53, hallEnd - 0.33]);
  }
  sign(zone, 2.23, 0.29, placard('SERVICE TRANSFER', '#D8E2C5', '#30392F'),
    { y: y + 3.42, z: hallEnd - 0.125, ry: Math.PI, ppm: 220 });
  heap.box(truss, 0.042, 0.169, 0.38, [-2.638, y + 3.82, -194.45]);
  sign(zone, 0.35, 0.14, placard('VF 36', '#CCDEBB', '#486053'),
    { x: -2.614, y: y + 3.82, z: -194.45, ry: Math.PI / 2, ppm: 280 });
  hallKiosk(zone);
  heap.done();
  light(zone, '#FFC782', 27, 6.6, [-3.06, y + 2.92, -194.0]);
  light(zone, '#ADDFE0', 25, 9.4, [1.9, y + 4.09, -186.3]);
  zone.add(new THREE.HemisphereLight('#B9C3AF', '#5F5544', 1.1));
}

export function build({ zones }) {
  const shell = finish('#C6CDBB', 'shell', { rough: 0.42, metal: 0.16 });
  buildDeck(zones.shuttlebay, shell);
  buildHall(zones['shuttle-hall']);
  const { at, turn } = arrivalPose(0);
  const approach = toRoom(at);
  const arrival = shuttle(zones.shuttlebay, approach[0], approach[2], '03', turn, shell);
  arrival.position.y = approach[1];
  arrival.visible = false;
  worn(zones, arrival);
  return { arrival };
}

// Nothing here glows but the lamps. The bay and its hall are worn as working decks are (wear.js):
// photographed plate underfoot in the bay and rubber tiles in the hall, brushed metal on the bare
// trim, moulded enamel on what is painted, and the decks mirroring the lamps over them (probe.js).
// Then the shade where things meet (shade.js), leaving out the shuttle that comes and goes.
function worn(zones, arrival) {
  const ship = 'enterprise-shuttlebay';
  palette(ship, {
    sky: new THREE.Color('#5B7478').multiplyScalar(0.5),
    ground: new THREE.Color('#3C423A').multiplyScalar(0.45),
    ahead: new THREE.Color('#8FB8BE').multiplyScalar(0.4),
  });
  // What its bare metal mirrors: a dark vault, cold lamps along the ribs and warm ones at eye height.
  surroundings(ship, mirrorRoom({
    ceiling: [0.03, 0.045, 0.05], floor: [0.012, 0.015, 0.014], walls: [0.1, 0.13, 0.13], bays: 7,
    lamps: [[[5, 6, 6.4], 0.9, 6, 0.006], [[5, 3.8, 2.2], 0.15, 9, 0.004]],
  }));
  const base = { ship, room: ship, ahead: 0, tint: '#F0F6F2', dirt: '#252A26', scale: 1.4, grime: 0.32, chips: 0.006, relief: 0.15, bare: '#A9B2B0', contrast: 1.2, mirror: 0.35 };
  // The enamel's fingermarks show as dark spots on dark paint, so its roughness is held back there.
  const enamel = { set: 'plastic', setScale: 0.6, setStrength: [2, 2.5, 1.5] };
  const painted = { ...enamel, setStrength: [2.5, 3.5, 0.6], grime: 0.2, chips: 0, relief: 0.05, spread: 0.1 };
  const brushed = { set: 'metal', setScale: 0.45, setStrength: [2, 2, 2.5] };
  const finishes = {
    deck: { set: 'plate', setScale: 1.1, setStrength: [1.1, 3, 1.6], grime: 0.45, chips: 0, relief: 0.15, mirror: 0.8, spread: 0.2 },
    tiles: { set: 'rubber', setScale: 1.2, setStrength: [1.4, 2, 1.4], grime: 0.35, chips: 0, relief: 0.1, mirror: 0.8, spread: 0.2 },
    liner: { ...brushed, setScale: 0.7, setStrength: [1.4, 0.9, 1.5], grime: 0.35, chips: 0, relief: 0.08 },
    walls: painted,
    alloy: { ...brushed, mirror: 0.8, chips: 0.01 },
    truss: { ...enamel, mirror: 0.45 },
    paint: painted,
    dark: painted,
    shell: { ...enamel, grime: 0.16, chips: 0.003, relief: 0.06, mirror: 0.6 },
    glass: { grime: 0.1, chips: 0, relief: 0, spread: 0.05, mirror: 3.5 },
    marks: { grime: 0.5, chips: 0.04, relief: 0.2, bare: '#6E7470' },
  };
  for (const zone of [zones.shuttlebay, zones['shuttle-hall']]) {
    zone.traverse(({ isMesh, material }) => {
      if (isMesh && finishes[material.userData.finish] && !material.userData.wear) wear(material, { ...base, ...finishes[material.userData.finish] });
    });
  }
  occlude(zones.shuttlebay, { cell: 0.12, reach: 0.9, near: 0.16, wide: 0.7, skip: [arrival] });
  occlude(zones['shuttle-hall'], { cell: 0.08, reach: 0.6, near: 0.1, wide: 0.45 });
  const look = { mirror: 1.1, bulbs: 0.12, glow: 30, dim: 0.6, streak: 0.12, contrast: 1.2, pivot: 0.2 };
  reflect(zones.shuttlebay, { ...look, only: (o) => o.material.userData.finish === 'deck' });
  reflect(zones['shuttle-hall'], { ...look, only: (o) => o.material.userData.finish === 'tiles' });
}

export function idle(t, own, drive) {
  if (!own?.arrival) return;
  const pose = drive?.phase === 'docked' ? arrivalPose(t) : null;
  const at = pose && toRoom(pose.at);
  own.arrival.visible = !!at && at[2] > aft - 4;
  if (!own.arrival.visible) return;
  own.arrival.position.set(...at);
  own.arrival.rotation.y = pose.turn;
}

export const controls = [{
  id: 'shuttle-to-engineering',
  part: 'shuttle-engineering-transfer',
  kind: 'panel',
  act: 'go',
  label: 'Service transfer to engineering',
  to: { ...engineering, seconds: 1.25 },
}];
