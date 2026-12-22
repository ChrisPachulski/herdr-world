// The ribbed corridors on Decks 5 and 6 and the backlit turbolift cars.
// The ring, room spurs, ladder and four lift stops share their walkable joins in plan.js.
import { THREE, std, basic, box, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { DECKS, MIDDLE, TURBOLIFT } from './plan.js';
import { alarm, alertPanel, flash, hitBox } from './kit.js';
import { join, made, markOf } from '../fixed.js';

const { SX, SZ, CAR, HALF, R, IN, OUT, TALL, COVE, LINE, SPUR, DOOR, FACE, TAU, ARCHES, LADDER, ROUND, BITE, round, spurs, gapOf, LOBBY, LOBBY_GAPS, spans, STOPS, carPoint, CAR_DOORS, SERVICE_DOORS } = TURBOLIFT;
export const { AREAS, DOORWAYS } = TURBOLIFT;

///////////////
// Building
///////////////

// Shapes of one material gathered and drawn as one mesh each: quads given by their corners, and
// any three.js shape moved, turned and sized.
const dummy = new THREE.Object3D();
function pile() {
  const by = new Map();
  const add = (material, piece) => {
    if (!by.has(material)) by.set(material, []);
    by.get(material).push(piece);
  };
  const placed = ({ geometry: given, at, turn, size }) => {
    const geometry = made(given);
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    dummy.scale.set(...size);
    dummy.updateMatrix();
    const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    piece.applyMatrix4(dummy.matrix);
    piece.dispose();
    return { array: piece.attributes.position.array };
  };
  const ORDER = [0, 1, 2, 0, 2, 3];
  const flat = ({ corners, normals, uv }) => ({ array: ORDER.flatMap((i) => [...corners[i]]), normals: normals && ORDER.flatMap((i) => normals[i]), uv: uv && ORDER.flatMap((i) => uv[i]) });
  const joined = ([material, pieces]) => {
    const arrays = pieces.map((piece) => (piece.corners ? flat(piece) : placed(piece)));
    const count = arrays.reduce((sum, { array }) => sum + array.length, 0);
    const position = new Float32Array(count);
    let at = 0;
    for (const { array } of arrays) {
      position.set(array, at);
      at += array.length;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.computeVertexNormals();
    const coords = material.map ? new Float32Array(count / 3 * 2) : null;
    at = 0;
    for (const { array, normals, uv } of arrays) {
      if (normals) geometry.attributes.normal.array.set(normals, at);
      if (coords && uv) coords.set(uv, at / 3 * 2);
      at += array.length;
    }
    if (coords) geometry.setAttribute('uv', new THREE.BufferAttribute(coords, 2));
    return geometry;
  };
  return {
    quad: (material, a, b, c, d, normals, uv) => add(material, { corners: [a, b, c, d], normals, uv }),
    put: (material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) => add(material, { geometry, at, turn, size }),
    done(parent) {
      const pieces = [...by.values()].flat();
      const mark = pieces.reduce((sum, { corners, at, turn, size }) => (corners ?? [at, turn, size]).reduce((all, list) => markOf(list, all), sum), 0);
      const geometries = join({ finishes: by.size, pieces: pieces.length, mark }, () => [...by].map(joined));
      [...by.keys()].forEach((material, i) => parent.add(new THREE.Mesh(geometries[i], material)));
      by.clear();
    },
  };
}

const BOX = new THREE.BoxGeometry(1, 1, 1);


const lit = (color, o = {}) => std(color, {
  rough: o.rough ?? 0.52, metal: o.metal ?? 0.06, flat: false,
  emissive: color, ei: o.ei ?? 0.30, side: THREE.DoubleSide,
});

function materials() {
  return {
    carpet: lit('#22272C', { rough: 0.23, metal: 0.18, ei: 0.10 }),
    wall: lit('#D2D6CD'),
    panelEdge: lit('#C3CEC6', { rough: 0.39, ei: 0.29 }),
    panelBevel: lit('#CCD5CE', { rough: 0.37, ei: 0.28 }),
    panel: lit('#C6D0C6', { rough: 0.41 }),
    panelSkin: panelSkin(),
    rib: lit('#DAE0D6'),
    base: lit('#5C6765'),
    trim: lit('#A1ADAA'),
    ceiling: lit('#D7DBD1'),
    strip: basic('#E9F5EF', { side: THREE.DoubleSide }),
    bar: lit('#58676A', { ei: 0.18 }),
    frame: lit('#30383B', { ei: 0.12 }),
    door: lit('#ABB5AE'),
    seam: lit('#242E33', { ei: 0.09 }),
    grey: lit('#C2CBC2'),
    car: lit('#CFD5CF'),
    round: lit('#9CA9A8'),
    yellow: lit('#CEAB56'),
    steel: lit('#ACC0BD', { metal: 0.32, rough: 0.37 }),
    black: lit('#253035', { ei: 0.13 }),
    lamp: basic('#F3B795'),
    dim: basic('#2F6269'),
    button: basic('#C8E8EC'),
    red: lit('#586C6A'),
  };
}

// The rounded wall flares at shoulder height and returns to the floor and crown.
const PROFILE = [
  [0.24, 0], [0.19, 0.19], [0.075, 0.44], [0, 1.23], [0.026, 1.91], [0.13, 2.28], [COVE, TALL],
];
const VAULT = [...PROFILE.slice(0, -2), [0.066, 2.1], PROFILE[5], [0.175, 2.46], [0.238, 2.61], PROFILE.at(-1)];
const SKIN = ['base', 'wall', 'wall', 'wall', 'wall', 'wall', 'ceiling', 'ceiling', 'ceiling'];
const CROWN = 0.28;
const CROSS = [-1, -0.83, -0.64, -0.43, -0.22, 0, 0.22, 0.43, 0.64, 0.83, 1];
const roofHeight = (u) => CROWN * (1 - u * u);
const roofNormal = (u, width, x = 1, z = 0) => {
  const d = -2 * CROWN * u / width;
  const length = Math.hypot(d, 1);
  return [x * d / length, -1 / length, z * d / length];
};
const DOOR_HEAD = 2.08;
const turnOf = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function wallStrip(p, m, point, a, b, low = 0) {
  for (let i = 0; i < SKIN.length; i += 1) {
    const [l0, h0] = VAULT[i];
    const [l1, h1] = VAULT[i + 1];
    if (h1 <= low) continue;
    const h = Math.max(h0, low);
    const lean = l0 + ((h - h0) / (h1 - h0)) * (l1 - l0);
    p.quad(m[SKIN[i]], point(a, lean, h), point(b, lean, h), point(b, l1, h1), point(a, l1, h1));
  }
}

function arcStrip(p, material, y, a0, a1, r0, r1, offset = 0) {
  const steps = Math.max(1, Math.ceil((a1 - a0) * 8));
  for (let i = 0; i < steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const b = a0 + ((a1 - a0) * (i + 1)) / steps;
    p.quad(material, round(a, r0, y), round(b, r0, y), round(b, r1, y + offset), round(a, r1, y + offset));
  }
}

function ringSide(p, m, y, r, inward, runs, cut = []) {
  const at = (b, l, h) => round(b, r + inward * l, y + h);
  const draw = (list, low) => {
    for (const [a0, a1] of list) {
      const n = Math.max(1, Math.ceil((a1 - a0) * 8));
      for (let i = 0; i < n; i += 1) wallStrip(p, m, at, a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n, low);
    }
  };
  draw(runs, 0);
  draw(cut, DOOR_HEAD);
}

function flatWall(p, m, y, a, b, normal, cuts = [], head = DOOR_HEAD, detail = false) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const at = (s, lean, h) => [a[0] + along[0] * s + normal[0] * lean, y + h, a[1] + along[1] * s + normal[1] * lean];
  let from = 0;
  for (const [c0, c1] of cuts) {
    wallStrip(p, m, at, from, c0);
    wallStrip(p, m, at, c0, c1, head);
    from = c1;
  }
  wallStrip(p, m, at, from, length);
  for (let s = 0.7; s < length - 0.54; s += 1.18) {
    if (cuts.every(([c0, c1]) => s < c0 - 0.65 || s > c1 + 0.65)) {
      recesses(p, m, at, s, 1.02, detail && s > length - 6);
    }
  }
}

const corners = (w, h, r, turns = [0, 0.5, 1]) => [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([x, y], i) =>
  turns.map((t) => {
    const a = (i - 1 + t) * Math.PI / 2;
    return [x * (w / 2 - r) + r * Math.cos(a), y * (h / 2 - r) + r * Math.sin(a)];
  }));

function panelSkin() {
  const material = lit('#FFFFFF', { rough: 0.47, ei: 0.21 });
  material.map = canvasTex(256, 144, (pen, w, h) => {
    const bevel = pen.createLinearGradient(0, 0, w * 0.32, h);
    bevel.addColorStop(0, '#E3E3D9');
    bevel.addColorStop(0.35, '#A9B6AD');
    bevel.addColorStop(1, '#D9DCD3');
    pen.fillStyle = bevel;
    pen.beginPath();
    pen.roundRect(1, 1, w - 2, h - 2, 30);
    pen.fill();
    const face = pen.createLinearGradient(0, 0, 0, h);
    face.addColorStop(0, '#A9B5AA');
    face.addColorStop(0.24, '#C1CDC1');
    face.addColorStop(0.78, '#C6CFC3');
    face.addColorStop(1, '#D7DDD1');
    pen.fillStyle = face;
    pen.beginPath();
    pen.roundRect(8, 8, w - 16, h - 16, 25);
    pen.fill();
  });
  material.alphaTest = 0.40;
  return material;
}

// Use physical profiles in the near spur and shallow moulded skins along the long corridor runs.
function recesses(p, m, at, centre, width, detail = false, divisions = 1) {
  for (const [[l0, h0], [l1, h1]] of [[PROFILE[2], PROFILE[3]], [PROFILE[3], PROFILE[4]], [PROFILE[4], PROFILE[5]]]) {
    const rise = h1 - h0;
    const height = rise - 0.055;
    const mid = (h0 + h1) / 2;
    const lean = (h) => l0 + ((h - h0) / rise) * (l1 - l0);
    const point = (s, h, d) => at(centre + s, lean(mid + h) + d, mid + h);
    if (detail) {
      const radius = Math.min(0.17, height * 0.43);
      const turns = [0, 0.25, 0.5, 0.75, 1];
      const border = corners(width, height, radius, turns).map(([s, h]) => point(s, h, 0.032));
      const dish = corners(width - 0.078, height - 0.066, radius - 0.033, turns).map(([s, h]) => point(s, h, 0.010));
      for (let i = 0; i < border.length; i += 1) {
        const j = (i + 1) % border.length;
        p.quad(i < border.length / 2 ? m.panelBevel : m.panelEdge, border[i], border[j], dish[j], dish[i]);
      }
      for (let i = 1; i < dish.length - 1; i += 2) p.quad(m.panel, dish[0], dish[i], dish[i + 1], dish[i + 2]);
    } else {
      const edge = (u, h) => point((u - 0.5) * width, h * height / 2, 0.018);
      for (let i = 0; i < divisions; i += 1) {
        const a = i / divisions, b = (i + 1) / divisions;
        p.quad(m.panelSkin, edge(a, -1), edge(b, -1), edge(b, 1), edge(a, 1), null, [[a, 0], [b, 0], [b, 1], [a, 1]]);
      }
    }
    const bottom = -height / 2 + 0.085;
    for (let i = 0; i < divisions; i += 1) {
      const a = i / divisions * 0.62 - 0.31, b = (i + 1) / divisions * 0.62 - 0.31;
      p.quad(m.strip, point(width * a, bottom, 0.030), point(width * b, bottom, 0.030),
        point(width * b * 0.94, bottom + 0.017, 0.030), point(width * a * 0.94, bottom + 0.017, 0.030));
    }
  }
}

function nearBearing(b, centre, radius, clearance) {
  return Math.abs(turnOf(b - centre)) * radius < clearance;
}

function arch(p, m, y, b) {
  const section = ribProfile(HALF).map(([x, h]) => [R + x, h]);
  const end = 0.13 / R;
  const front = section.map(([r, h]) => round(b - end, r, y + h));
  const back = section.map(([r, h]) => round(b + end, r, y + h));
  for (let i = 0; i < section.length - 1; i += 1) {
    p.quad(m.rib, front[i], back[i], back[i + 1], front[i + 1]);
  }
  for (const [at, bb] of [[front, b - end], [back, b + end]]) {
    const seam = section.map(([r, h]) => round(bb, r + Math.sign(r - R) * 0.043, y + h + (h > 2.6 ? 0.038 : 0)));
    for (let i = 0; i < section.length - 1; i += 1) p.quad(m.panelEdge, seam[i], at[i], at[i + 1], seam[i + 1]);
  }
}

function fixtureAt(at, facing) {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  return (x, y, z) => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
}

function spurVault(p, m, x, y, start, end, half) {
  const width = half - COVE;
  const at = (u, z) => [x + width * u, y + TALL + roofHeight(u), z];
  const near = Math.min(start, end) - 0.025, far = Math.max(start, end) + 0.025;
  for (let i = 1; i < CROSS.length; i += 1) {
    const a = CROSS[i - 1], b = CROSS[i];
    const na = roofNormal(a, width), nb = roofNormal(b, width);
    p.quad(m.ceiling, at(a, near), at(b, near), at(b, far), at(a, far), [na, nb, nb, na]);
  }
  const overlap = 0.22 * Math.sign(end - start);
  const edge = half + 0.12;
  const soffit = y + TALL + CROWN + 0.042;
  p.quad(m.ceiling, [x - edge, soffit, start - overlap], [x + edge, soffit, start - overlap],
    [x + edge, soffit, end + overlap], [x - edge, soffit, end + overlap]);
}

function ribProfile(half) {
  const width = half - COVE - 0.045;
  const shoulder = VAULT.slice(0, -1).map(([l, h]) => [-half + l + 0.045, h]);
  const crown = CROSS.map((u) => [width * u, TALL + roofHeight(u) - 0.042]);
  return [...shoulder, ...crown, ...shoulder.slice().reverse().map(([x, h]) => [-x, h])];
}

function spurRib(p, m, at, half, direction) {
  const cross = ribProfile(half);
  const point = fixtureAt(at, direction);
  for (let i = 0; i < cross.length - 1; i += 1) {
    const [x, y] = cross[i];
    const [u, v] = cross[i + 1];
    p.quad(m.rib, point(x, y, -0.107), point(x, y, 0.107), point(u, v, 0.107), point(u, v, -0.107));
    for (const z of [-0.107, 0.107]) p.quad(m.panelEdge, point(x + Math.sign(x) * 0.046, y + (y > 2.6 ? 0.050 : 0), z),
      point(x, y, z), point(u, v, z), point(u + Math.sign(u) * 0.046, v + (v > 2.6 ? 0.050 : 0), z));
  }
}

function roundFittings(p, m, at, facing) {
  const point = fixtureAt(at, facing);
  const plate = new THREE.CircleGeometry(0.092, 16);
  const rim = new THREE.RingGeometry(0.095, 0.119, 16);
  p.put(m.panelEdge, BOX, point(0, 0, 0.009), [0, facing, 0], [0.39, 0.70, 0.039]);
  p.put(m.ceiling, BOX, point(0, 0, 0.035), [0, facing, 0], [0.36, 0.66, 0.02]);
  for (const y of [-0.16, 0.16]) {
    p.put(m.steel, rim, point(0, y, 0.048), [0, facing, 0]);
    p.put(m.bar, plate, point(0, y, 0.049), [0, facing, 0]);
    p.put(m.strip, BOX, point(0, y, 0.051), [0, facing, 0], [0.072, 0.011, 0.003]);
  }
}

// The charcoal reveal holds pale jamb strips and a narrow dark lintel.
function frame(p, m, at, facing, wide = DOOR, head = DOOR_HEAD) {
  const part = fixtureAt(at, facing);
  for (const k of [-1, 1]) {
    p.put(m.frame, BOX, part(k * (wide / 2 + 0.073), head / 2, 0.09), [0, facing, 0], [0.146, head, 0.23]);
    p.put(m.steel, BOX, part(k * (wide / 2 + 0.035), head / 2, 0.21), [0, facing, 0], [0.065, head, 0.02]);
    p.put(m.strip, BOX, part(k * (wide / 2 + 0.034), head / 2, 0.224), [0, facing, 0], [0.028, head * 0.85, 0.013]);
  }
  const arc = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((x) => [
    x * (wide / 2 + 0.145), head + 0.14 * Math.sqrt(1 - x * x),
  ]);
  for (let i = 1; i < arc.length; i += 1) {
    const [a, h0] = arc[i - 1], [b, h1] = arc[i];
    p.quad(m.frame, part(a, h0, 0.21), part(b, h1, 0.21), part(b, h1 + 0.13, 0.21), part(a, h0 + 0.13, 0.21));
    p.quad(m.frame, part(a, h0, -0.042), part(b, h1, -0.042), part(b, h1, 0.21), part(a, h0, 0.21));
  }
}

function verticalPlate(zone, words, at, facing, width = 0.14) {
  sign(zone, width, 1.25, (pen, w, h) => {
    pen.strokeStyle = '#F1FBF5';
    pen.lineWidth = Math.max(2, w * 0.041);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = `500 ${Math.round(w * 0.72)}px ${FACE}`;
    const letters = [...words];
    letters.forEach((letter, i) => pen.strokeText(letter, w / 2, h * (0.19 + i * 0.62 / Math.max(1, letters.length - 1))));
    for (const y of [0.055, 0.90]) pen.strokeRect(w * 0.36, h * y, w * 0.28, h * 0.058);
  }, { x: at[0], y: at[1], z: at[2], ry: facing, ppm: 460, transparent: true });
}

const SERVICE_MARKS = ['AIRLOCK', 'K-1201', 'A-7708', 'M'];

function crewDoor(p, m, zone, y, { b, r, number, name }, i) {
  const inward = r === OUT ? -1 : 1;
  const facing = inward < 0 ? b + Math.PI : b;
  const at = round(b, r + inward * 0.035, y);
  const part = fixtureAt(at, facing);
  for (const side of [-1, 1]) {
    p.put(m.door, BOX, part(side * DOOR / 4, DOOR_HEAD / 2, 0), [0, facing, 0], [DOOR / 2 - 0.012, DOOR_HEAD, 0.08]);
    p.put(m.trim, BOX, part(side * 0.18, DOOR_HEAD / 2, 0.05), [0, facing, 0], [0.028, 1.82, 0.021]);
  }
  p.put(m.strip, BOX, part(0, DOOR_HEAD / 2, 0.062), [0, facing, 0], [0.036, 1.64, 0.024]);
  frame(p, m, round(b, r, y), facing);
  for (const [side, mark] of [[-1, SERVICE_MARKS[i % SERVICE_MARKS.length]], [1, number]]) {
    const patch = part(side * (DOOR / 2 + 0.26), 1.15, 0.107);
    p.put(m.bar, BOX, patch, [0, facing, 0], [0.185, 1.28, 0.06]);
    verticalPlate(zone, mark, part(side * (DOOR / 2 + 0.26), 1.15, 0.141), facing);
  }
  plate(zone, name, part(0, 2.29, 0.21), facing, 0.94, 0.12);
}

function surfaceDecals(zone, material, views) {
  const positions = [];
  const coords = [];
  for (const { x, y, z, yaw, w, h } of views) {
    const at = (u, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), y, z - u * Math.sin(yaw) + v * Math.cos(yaw)];
    const a = at(-w / 2, -h / 2);
    const b = at(w / 2, -h / 2);
    const c = at(w / 2, h / 2);
    const d = at(-w / 2, h / 2);
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    coords.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  zone.add(new THREE.Mesh(geometry, material));
}

function lampLooks() {
  const disc = canvasTex(80, 80, (pen, w, h) => {
    const c = w / 2;
    const ellipse = (radius, color) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(c, c, radius, 0, TAU);
      pen.fill();
    };
    ellipse(c - 1, '#424D50');
    ellipse(c * 0.79, '#7A8D8B');
    ellipse(c * 0.62, '#F4FFF4');
    ellipse(c * 0.38, '#FDFFF7');
  });
  const reflect = canvasTex(52, 112, (pen, w, h) => {
    pen.save();
    pen.scale(1, h / w);
    const stretched = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    stretched.addColorStop(0, 'rgba(219,237,227,0.4)');
    stretched.addColorStop(0.25, 'rgba(162,185,177,0.18)');
    stretched.addColorStop(1, 'rgba(178,208,202,0)');
    pen.fillStyle = stretched;
    pen.fillRect(0, 0, w, w);
    pen.restore();
  });
  return {
    downlight: new THREE.MeshBasicMaterial({ map: disc, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false }),
    reflection: new THREE.MeshBasicMaterial({ map: reflect, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  };
}
// A window in a wall, framed as the hull's lit ports are seen from inside: the glass, which shows
// what lies outside the ship (world/outside.js: the hangar on the berth, the warp, the system in
// orbit), a dark frame standing proud of the wall round it, a steel bezel inside the frame, and a
// sill under it. `at` is the middle of the glass, `facing` the way its face looks into the room.
export const PORT = { w: 1.2, h: 0.6, at: 1.55 };   // the glass's width and height, and the height of its middle
export function port(p, m, zone, at, facing, name, w = PORT.w, h = PORT.h) {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const out = (dx, dy, o) => [at[0] + dx * c + o * s, at[1] + dy, at[2] - dx * s + o * c];
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m.black);
  glass.position.set(...at);
  glass.rotation.y = facing;
  glass.name = name;
  glass.userData.outside = 'window';
  zone.add(glass);
  const rim = 0.11;                                 // the frame's width round the glass
  for (const k of [-1, 1]) {
    p.put(m.frame, BOX, out(k * (w / 2 + rim / 2), 0, 0.05), [0, facing, 0], [rim, h + rim * 2, 0.1]);
    p.put(m.frame, BOX, out(0, k * (h / 2 + rim / 2), 0.05), [0, facing, 0], [w, rim, 0.1]);
    p.put(m.steel, BOX, out(k * (w / 2 + 0.012), 0, 0.03), [0, facing, 0], [0.024, h, 0.06]);
    p.put(m.steel, BOX, out(0, k * (h / 2 + 0.012), 0.03), [0, facing, 0], [w + 0.048, 0.024, 0.06]);
  }
  p.put(m.frame, BOX, out(0, -h / 2 - rim - 0.02, 0.1), [0, facing, 0], [w + rim * 2 + 0.1, 0.04, 0.2]);
  return glass;
}

function wallTerminal(p, m, zone, at, facing, title) {
  const part = fixtureAt(at, facing);
  const turn = [0, facing, 0];
  const outline = new THREE.Shape(corners(0.58, 0.87, 0.061).map(([x, y]) => new THREE.Vector2(x, y)));
  p.put(m.car, () => new THREE.ExtrudeGeometry(outline, { depth: 0.13, bevelSize: 0.031, bevelThickness: 0.022, bevelSegments: 1 }), part(0, 0, 0.047), turn);
  p.put(m.frame, BOX, part(0.197, 0, 0.192), turn, [0.077, 0.71, 0.026]);
  p.put(m.strip, BOX, part(0.197, 0, 0.214), turn, [0.047, 0.66, 0.014]);
  const [x, y, z] = part(-0.042, 0, 0.201);
  sign(zone, 0.364, 0.68, (pen, w, h) => {
    pen.fillStyle = '#284852';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#A5BAB7';
    pen.fillRect(w * 0.045, h * 0.19, w * 0.91, h * 0.57);
    const label = (words, u, v, max, size, ink) => text(pen, words, w * u, h * v,
      { font: fitFont(pen, words, w * max, Math.round(h * size), FACE, 700), color: ink });
    label(title, 0.07, 0.12, 0.86, 0.077, '#D4E7E7');
    pen.strokeStyle = '#41676E';
    for (const [xx, yy, r] of [[0.49, 0.39, 0.26], [0.49, 0.39, 0.19], [0.49, 0.39, 0.10]]) {
      pen.beginPath();
      pen.arc(w * xx, h * yy, w * r, 0, TAU);
      pen.stroke();
    }
    pen.fillStyle = '#41676E';
    for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.14, h * (0.56 + i * 0.028), w * (0.52 + 0.09 * (i % 4)), 2);
    for (let i = 0; i < 5; i += 1) {
      pen.fillStyle = i === 0 ? '#D27D69' : '#8DC4CB';
      pen.fillRect(w * (0.09 + 0.17 * i), h * 0.82, w * 0.105, h * 0.055);
    }
    label('NCC-1701', 0.07, 0.96, 0.48, 0.048, '#AFC8CB');
  }, { x, y, z, ry: facing, ppm: 520 });
}

function ceilingLamps(views, x, y, z, yaw, across, width = HALF - COVE) {
  for (const side of [-1, 1]) {
    const u = side * across;
    views.lights.push({ x: x + u * Math.cos(yaw), y: y + TALL + roofHeight((across + 0.09) / width) - 0.012,
      z: z - u * Math.sin(yaw), yaw, w: 0.205, h: 0.205 });
    views.floor.push({ x: x + u * Math.cos(yaw), y: y + 0.002, z: z - u * Math.sin(yaw), yaw, w: 0.29, h: 0.92 });
  }
}
// The ladder between decks 5 and 6, in an alcove in the inner wall: two side walls standing out of
// it, a dark back, the yellow rails and rungs, and the hatch it goes through, in the floor on deck
// 5 and in the ceiling on deck 6, edged in yellow and black.
const LADDER_AT = (y) => round(LADDER, IN + 0.6, y);
function ladder(p, m, zone, y, deck) {
  const b = LADDER;
  const at = (side, lean, h) => round(b + side / IN, IN + lean, y + h);
  for (const side of [-0.55, 0.55]) {
    const c = at(side, 0.25, 0);
    p.put(m.wall, BOX, [c[0], y + (TALL - 0.2) / 2, c[2]], [0, b, 0], [0.08, TALL - 0.2, 0.5]);
    p.put(m.trim, BOX, [c[0], y + LINE + 0.045, c[2]], [0, b, 0], [0.09, 0.09, 0.51]);
  }
  const head = at(0, 0.25, TALL - 0.3);
  p.put(m.wall, BOX, head, [0, b, 0], [1.18, 0.2, 0.5]);
  const back = at(0, 0.02, 0);
  p.put(m.bar, BOX, [back[0], y + LINE / 2 + 0.1, back[2]], [0, b, 0], [1.02, LINE, 0.02]);
  for (const side of [-0.22, 0.22]) {
    const rail = at(side, 0.16, 0);
    p.put(m.yellow, BOX, [rail[0], y + TALL / 2 - (deck === 5 ? 0.5 : -0.5), rail[2]], [0, b, 0], [0.04, TALL + 1, 0.04]);
  }
  for (let h = deck === 5 ? -0.6 : 0.3; h < TALL + (deck === 5 ? -0.2 : 0.4); h += 0.3) {
    const rung = at(0, 0.16, h);
    p.put(m.yellow, BOX, rung, [0, b, 0], [0.44, 0.03, 0.03]);
  }
  // The hatch.
  const hatch = at(0, 0.25, deck === 5 ? -0.005 : TALL + 0.06);
  p.put(m.black, BOX, hatch, [0, b, 0], [0.86, 0.02, 0.44]);
  for (const side of [-1, 1]) {
    const edge = at(side * 0.45, 0.25, deck === 5 ? 0 : TALL + 0.05);
    p.put(m.yellow, BOX, edge, [0, b, 0], [0.05, 0.025, 0.5]);
  }
  plate(zone, deck === 5 ? 'LADDER  ·  DECK 6 BELOW' : 'LADDER  ·  DECK 5 ABOVE', at(0, 0.36, TALL - 0.3), b, 0.9, 0.12);
  const reach = at(0, 0.25, 1.1);
  hitBox(zone, `deck${deck}-ladder`, 0.6, 1.6, 0.4, reach[0], reach[1], reach[2], b);
}

// A plate of lettering: dark, edged in red, white capitals; or a door's number, smaller.
const plates = new Map();
function plate(zone, words, at, facing, w, h, kind = 'name') {
  const key = `${kind}|${words}|${w}|${h}`;
  let material = plates.get(key);
  if (!material) {
    const made = sign(new THREE.Group(), w, h, (pen, pw, ph) => {
      pen.fillStyle = '#121316';
      pen.fillRect(0, 0, pw, ph);
      pen.fillStyle = '#C63A2E';
      pen.fillRect(0, 0, pw, ph * 0.1);
      pen.fillRect(0, ph * 0.9, pw, ph * 0.1);
      const size = Math.round(ph * (kind === 'number' ? 0.5 : 0.52));
      text(pen, words, pw / 2, ph * 0.53, { font: fitFont(pen, words, pw * 0.88, size, FACE, 700, Math.round(ph * 0.04)), color: kind === 'number' ? '#F2C14E' : '#F4F1EA', align: 'center', base: 'middle', track: `${Math.round(ph * 0.04)}px` });
    }, { ppm: 360 });
    material = made.material;
    plates.set(key, material);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(...at);
  mesh.rotation.y = facing;
  zone.add(mesh);
  return mesh;
}

// An intercom panel: a grey box on the wall with its speaker grille, its button and its lamp.
let grilleMaterial = null;
function intercom(p, m, zone, at, facing, name) {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const out = (dx, dy, o) => [at[0] + dx * c + o * s, at[1] + dy, at[2] - dx * s + o * c];
  p.put(m.grey, BOX, out(0, 0, 0.03), [0, facing, 0], [0.26, 0.36, 0.06]);
  if (!grilleMaterial) {
    grilleMaterial = sign(new THREE.Group(), 0.2, 0.16, (pen, w, h) => {
      pen.fillStyle = '#2A2B2F';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#0B0B0D';
      for (let i = 0; i < 7; i += 1) pen.fillRect(w * 0.08, h * (0.1 + i * 0.12), w * 0.84, h * 0.06);
    }, { ppm: 300 }).material;
  }
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.16), grilleMaterial);
  grille.position.set(...out(0, 0.06, 0.062));
  grille.rotation.y = facing;
  zone.add(grille);
  const button = box(zone, 0.07, 0.05, 0.03, m.red, ...out(-0.05, -0.12, 0.07), false);
  button.rotation.y = facing;
  button.name = name;
  const off = m.dim;
  const lamp = box(zone, 0.035, 0.035, 0.02, off, ...out(0.06, -0.12, 0.065), false);
  lamp.rotation.y = facing;
  return { button, lamp, off };
}

function corridor(zone, m, deck) {
  const y = DECKS[deck];
  const p = pile();
  const own = { intercoms: [] };
  const views = { lights: [], floor: [] };
  const list = spurs(deck);
  const doors = SERVICE_DOORS[deck];
  const gaps = list.map(gapOf);
  const placeDoors = (r) => doors.filter((door) => door.r === r).map(({ b }) => [b - DOOR / (2 * r), b + DOOR / (2 * r)]);
  for (const [r, inward, openings] of [[IN, 1, LOBBY_GAPS], [OUT, -1, gaps]]) {
    const cuts = placeDoors(r);
    ringSide(p, m, y, r, inward, spans([...openings, ...cuts]), cuts);
  }
  arcStrip(p, m.carpet, y, -Math.PI, Math.PI, IN, OUT);
  const width = HALF - COVE;
  const at = (b, u) => round(b, R + u * width, y + TALL + roofHeight(u));
  const normal = (b, u) => roofNormal(u, width, Math.sin(b), Math.cos(b));
  for (let i = 0; i < 51; i += 1) {
    const a = -Math.PI + i * TAU / 51, b = a + TAU / 51;
    for (let j = 1; j < CROSS.length; j += 1) {
      const u = CROSS[j - 1], v = CROSS[j];
      p.quad(m.ceiling, at(a, u), at(b, u), at(b, v), at(a, v), [normal(a, u), normal(b, u), normal(b, v), normal(a, v)]);
    }
  }
  for (const side of [-1, 1]) {
    const r = R + 0.88 * side;
    arcStrip(p, m.trim, y + 0.005, -Math.PI, Math.PI, r - 0.013, r + 0.013);
  }
  for (let i = 0; i < 60; i += 1) {
    const b = TAU * (i + 0.5) / 60;
    ceilingLamps(views, ...round(b, R, y), b, 0.52);
  }

  const arches = Array.from({ length: ARCHES }, (_, i) => -Math.PI + (i + 0.5) * TAU / ARCHES)
    .filter((b) => [...gaps, ...LOBBY_GAPS].every(([a, end]) => b < a - 0.045 || b > end + 0.045)
      && doors.every((door) => !nearBearing(b, door.b, door.r, 1.05)) && !nearBearing(b, LADDER, IN, 0.92));
  for (const b of arches) arch(p, m, y, b);
  const clear = (b, r, width) => (r === IN ? LOBBY_GAPS : gaps).every(([a, end]) => b < a - width / r || b > end + width / r)
    && doors.every((door) => door.r !== r || !nearBearing(b, door.b, r, DOOR / 2 + width + 0.48))
    && (r !== IN || !nearBearing(b, LADDER, r, width + 0.65))
    && arches.every((a) => !nearBearing(b, a, r, width + 0.09));

  const windowCandidates = Array.from({ length: 45 }, (_, i) => -Math.PI + TAU * (i + 0.5) / 45).filter((b) => clear(b, OUT, 0.91));
  const windows = [0.15, 0.48, 0.81].map((fraction) => windowCandidates[Math.floor(fraction * windowCandidates.length)]);
  windows.forEach((b, i) => port(p, m, zone, round(b, OUT - 0.06, y + PORT.at), b + Math.PI, `deck${deck}-window-${i + 1}`));

  const terminals = [-0.75, 0.95].filter((b) => clear(b, IN, 0.38));
  for (const b of terminals) wallTerminal(p, m, zone, round(b, IN + 0.025, y + 1.5), b, `DECK 0${deck} DIRECTORY`);
  for (const [r, inward] of [[IN, 1], [OUT, -1]]) {
    const count = Math.round(TAU * r / 3.55);
    for (let i = 0; i < count; i += 1) {
      const b = -Math.PI + TAU * (i + (r === IN ? 0.28 : 0.62)) / count;
      if (!clear(b, r, 1.24)) continue;
      if (r === OUT && windows.some((a) => nearBearing(b, a, r, 1.44))) continue;
      if (r === IN && terminals.some((a) => nearBearing(b, a, r, 1.14))) continue;
      recesses(p, m, (s, l, h) => round(s / r, r + inward * l, y + h), b * r, 2.14, false, 3);
    }
  }

  ladder(p, m, zone, y, deck);
  doors.forEach((door, i) => crewDoor(p, m, zone, y, door, i));
  for (const k of [-1, 1]) {
    const b = Math.PI + k * (LOBBY + 0.068);
    plate(zone, `DECK ${deck}`, round(b, IN + 0.06, y + 1.62), b, 0.49, 0.15);
  }

  const lobbyEnd = SZ - CAR - 0.15;                  // face of the shaft around the car's doors
  const lobbyStart = MIDDLE - Math.sqrt(IN * IN - CAR * CAR);
  const under = MIDDLE - IN - COVE - 0.1;
  for (const k of [-1, 1]) flatWall(p, m, y, [k * CAR, lobbyStart], [k * CAR, lobbyEnd], [-k, 0]);
  p.put(m.carpet, BOX, [SX, y - 0.007, (under + lobbyEnd) / 2], [0, 0, 0], [CAR * 2, 0.012, lobbyEnd - under]);
  spurVault(p, m, SX, y, under, lobbyEnd, CAR);
  for (let z = lobbyStart + 0.53; z < lobbyEnd - 0.24; z += 0.82) ceilingLamps(views, SX, y, z, 0, 0.46, CAR - COVE);
  spurRib(p, m, [SX, y, lobbyStart + 0.22], CAR, 0);
  plate(zone, 'TURBOLIFT', [SX, y + 2.43, lobbyEnd - 0.051], Math.PI, 0.8, 0.17);
  own.intercoms.push(intercom(p, m, zone, [SX - CAR + 0.11, y + 1.3, lobbyEnd - 0.75], Math.PI / 2, `deck${deck}-intercom`));

  for (const spur of list) {
    const { side, end } = spur;
    const z = (dz) => MIDDLE + dz;
    const nearWall = Math.sqrt(OUT * OUT - (SPUR - HALF) ** 2);
    const farWall = Math.sqrt(OUT * OUT - (SPUR + HALF) ** 2);
    const inside = side * (SPUR - HALF);
    const outside = side * (SPUR + HALF);
    const wallFrom = end * farWall;
    const isTransporter = spur.to === 'transporter';
    const width = isTransporter ? 1.50 : DOOR;
    const head = isTransporter ? 2.30 : DOOR_HEAD;
    const cut = [Math.abs(spur.door - wallFrom) - width / 2, Math.abs(spur.door - wallFrom) + width / 2];
    flatWall(p, m, y, [inside, z(end * nearWall)], [inside, z(spur.far)], [side, 0], [], DOOR_HEAD, isTransporter);
    flatWall(p, m, y, [outside, z(wallFrom)], [outside, z(spur.far)], [-side, 0], [cut], head, isTransporter);
    // The transition joins the two cross-sections where the round wall meets a straight spur.
    for (const [x, dz, lean] of [[inside, end * nearWall, side], [outside, wallFrom, -side]]) {
      const b = Math.atan2(x, dz);
      for (let i = 0; i < SKIN.length; i += 1) {
        const [l0, h0] = VAULT[i];
        const [l1, h1] = VAULT[i + 1];
        p.quad(m[SKIN[i]], round(b, OUT - l0, y + h0), [x + lean * l0, y + h0, z(dz)],
          [x + lean * l1, y + h1, z(dz)], round(b, OUT - l1, y + h1));
      }
    }
    const facing = end > 0 ? Math.PI : 0;
    const stop = [spur.x, y, z(spur.far)];
    flatWall(p, m, y, [inside, stop[2]], [outside, stop[2]], [0, -end], [[0.51, HALF * 2 - 0.51]]);
    p.put(m.ceiling, BOX, [stop[0], y + TALL + CROWN / 2 - 0.015, stop[2]], [0, 0, 0], [HALF * 2, CROWN + 0.035, 0.065]);
    frame(p, m, stop, facing, 1.58);
    p.put(m.door, BOX, [stop[0], y + DOOR_HEAD / 2, stop[2] - 0.027 * end], [0, facing, 0], [1.58, DOOR_HEAD, 0.05]);
    p.put(m.strip, BOX, [stop[0], y + DOOR_HEAD / 2, stop[2] - 0.062 * end], [0, facing, 0], [0.035, 1.48, 0.02]);
    plate(zone, `DECK ${deck}  ·  SECTION ${deck}${side > 0 ? 'P' : 'S'}${end > 0 ? 'F' : 'A'}`,
      [spur.x, y + 2.36, stop[2] - 0.154 * end], facing, 1.26, 0.13);
    own.intercoms.push(intercom(p, m, zone, [spur.x + side * 1.02, y + 1.25, stop[2] - 0.08 * end], facing, `deck${deck}-${spur.to}-intercom`));
    const from = end * 6.2;
    const length = Math.abs(spur.far - from);
    const mid = z((from + spur.far) / 2);
    p.put(m.carpet, BOX, [spur.x, y - 0.007, mid], [0, 0, 0], [HALF * 2, 0.012, length]);
    spurVault(p, m, spur.x, y, z(from), z(spur.far), HALF);
    for (let along = nearWall + 0.49; along < Math.abs(spur.far) - 0.3; along += 0.98) {
      ceilingLamps(views, spur.x, y, z(end * along), 0, 0.50);
    }
    const open = [outside, y, z(spur.door)];
    frame(p, m, open, -side * Math.PI / 2, width, head);
    for (const k of [-1, 1]) {
      const labelZ = z(spur.door + k * (width / 2 + 0.27));
      p.put(m.frame, BOX, [outside - side * 0.17, y + 1.16, labelZ], [0, -side * Math.PI / 2, 0], [0.23, 1.49, 0.12]);
      const mark = isTransporter ? (k === end ? '3110' : 'A-7708') : SERVICE_MARKS[list.indexOf(spur) % SERVICE_MARKS.length];
      verticalPlate(zone, mark, [outside - side * 0.235, y + 1.16, labelZ], -side * Math.PI / 2, 0.19);
    }
    plate(zone, spur.plate, [open[0] - side * 0.19, y + head + 0.14, open[2]], -side * Math.PI / 2, 0.94, 0.106);
    p.put(m.carpet, BOX, [side * (SPUR + HALF + 0.28), y - 0.007, z(spur.door)], [0, 0, 0], [0.6, 0.012, width]);
    spurRib(p, m, [spur.x, y, z(end * (nearWall + 0.21))], HALF, 0);
    if (isTransporter) {
      wallTerminal(p, m, zone, [inside + side * 0.12, y + 1.45, z(spur.door - end * 0.36)], side * Math.PI / 2 - end * 0.35, 'TRANSPORTER 3110');
      roundFittings(p, m, [inside + side * 0.084, y + 1.5, z(end * (nearWall + 0.76))], side * Math.PI / 2);
    }
  }
  p.done(zone);
  const looks = lampLooks();
  surfaceDecals(zone, looks.downlight, views.lights);
  surfaceDecals(zone, looks.reflection, views.floor);
  const lamps = [];
  for (let i = 0; i < 4; i += 1) {
    const b = Math.PI / 4 + (i * TAU) / 4;
    const lamp = new THREE.PointLight('#EDF7EB', 5.8, 14, 1.2);
    lamp.position.set(...round(b, R, y + TALL - 0.40));
    zone.add(lamp);
    lamps.push(lamp);
  }
  own.alert = alarm(lamps);
  for (const b of arches) {
    const [x, h, z] = round(b, R, y + TALL - 0.11);
    alertPanel(zone, own.alert, 0.38, 0.065, x, h, z, b + Math.PI / 2);
  }
  alertPanel(zone, own.alert, 0.52, 0.06, SX, y + 2.59, lobbyEnd - 0.045, Math.PI);
  return own;
}
function slatBacking() {
  const map = canvasTex(1536, 384, (pen, w, h) => {
    const n = 86;
    for (let i = 0; i < n; i += 1) {
      const a = i * w / n;
      const width = w / n + 1;
      const bright = Math.sin(i * 1.72) + Math.cos(i * 0.25) > 0.18;
      const sheen = pen.createLinearGradient(a, 0, a + width, 0);
      sheen.addColorStop(0, '#394952');
      sheen.addColorStop(0.11, '#344852');
      sheen.addColorStop(0.20, bright ? '#AAC7CD' : '#75898C');
      sheen.addColorStop(0.43, bright ? '#F6FFFF' : '#C4CECE');
      sheen.addColorStop(0.57, bright ? '#E0F1EF' : '#A4B7B9');
      sheen.addColorStop(0.83, '#4D6169');
      sheen.addColorStop(1, '#3E4F53');
      pen.fillStyle = sheen;
      pen.fillRect(a, 0, width, h);
    }
    for (let y = 3; y < h; y += 5) {
      pen.fillStyle = y % 2 ? 'rgba(47,68,76,0.17)' : 'rgba(240,255,252,0.15)';
      pen.fillRect(0, y, w, 1);
    }
    const light = pen.createLinearGradient(0, 0, 0, h);
    light.addColorStop(0, 'rgba(210,235,224,0.13)');
    light.addColorStop(0.29, 'rgba(222,237,240,0.03)');
    light.addColorStop(0.68, 'rgba(37,59,72,0.19)');
    light.addColorStop(1, 'rgba(31,41,46,0.48)');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  });
  return new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, toneMapped: false });
}

function drawStops(pen, w, h, stop) {
  const gloss = pen.createLinearGradient(0, 0, w, h);
  gloss.addColorStop(0, '#20424E');
  gloss.addColorStop(1, '#407685');
  pen.fillStyle = gloss;
  pen.fillRect(0, 0, w, h);
  text(pen, 'DECK SELECT', w * 0.09, h * 0.125,
    { font: fitFont(pen, 'DECK SELECT', w * 0.81, Math.round(h * 0.09), FACE, 700), color: '#DFEFEE' });
  STOPS.forEach((entry, i) => {
    const yy = h * (0.25 + i * 0.187);
    const here = entry.id === stop.id;
    pen.fillStyle = here ? '#497D80' : '#315861';
    pen.fillRect(w * 0.04, yy - h * 0.075, w * 0.92, h * 0.15);
    text(pen, entry.plate, w * 0.09, yy, {
      font: fitFont(pen, entry.plate, w * 0.66, Math.round(h * 0.08), FACE, 700, 1),
      color: here ? '#F5E6C6' : '#B9D8DD', base: 'middle', track: '1px',
    });
  });
}

function liftPlaque(pen, w, h) {
  pen.fillStyle = '#8C9994';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#B6C9C2';
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#A08D66';
  pen.fillRect(3, h * 0.71, w - 6, h * 0.20);
  text(pen, 'TURBOLIFT', w / 2, h * 0.48, {
    font: fitFont(pen, 'TURBOLIFT', w * 0.86, Math.round(h * 0.34), FACE, 700),
    color: '#283937', align: 'center', base: 'middle',
  });
}

function car(zone, m, stop, alerts, slats) {
  const g = new THREE.Group();
  g.name = `enterprise-${stop.id}-car`;
  g.position.set(...stop.at);
  g.rotation.y = stop.turn;
  zone.add(g);
  const p = pile();
  const H = 2.30;
  const W = CAR;
  const open = Math.acos(BITE / ROUND);
  const a = Math.PI + open;
  const span = TAU - 2 * open;
  const sides = 28;
  const gate = 2.1;
  const floor = (mat, inner, outer, y) => p.put(mat, () => new THREE.RingGeometry(inner, outer, 32), [0, y, 0], [-Math.PI / 2, 0, 0]);
  box(g, W * 2, 0.035, W * 2, m.car, 0, -0.018, 0, false);
  box(g, DOOR, 0.038, 0.24, m.steel, 0, -0.019, -W - 0.086, false);
  box(g, W * 2, 0.04, W * 2, m.car, 0, H + 0.02, 0, false);
  floor(m.base, 0, 1.007, 0.001);
  floor(m.strip, 0.72, 0.974, 0.004);
  floor(m.car, 0, 0.72, 0.005);
  p.put(m.trim, BOX, [0, 0.005, -W + 0.12], [0, 0, 0], [0.087, 0.009, 0.63]);
  p.put(m.round, BOX, [0, H - 0.012, 0.04], [0, 0, 0], [1.35, 0.024, 1.08]);
  p.put(m.strip, () => new THREE.CircleGeometry(0.53, 24), [0, H - 0.027, 0.04], [Math.PI / 2, 0, 0]);

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(ROUND, ROUND, H - 0.14, sides, 1, true, a, span), slats);
  wall.position.y = (H + 0.10) / 2;
  g.add(wall);
  const ring = (mat, r, y, h) => p.put(mat, () => new THREE.CylinderGeometry(r, r, h, sides, 1, true, a, span), [0, y, 0]);
  ring(m.base, ROUND - 0.01, 0.054, 0.11);
  ring(m.steel, ROUND - 0.017, 0.115, 0.025);
  ring(m.steel, ROUND - 0.024, H - 0.04, 0.072);
  for (let i = 0; i < 9; i += 1) {
    const y = 0.24 + 0.224 * i;
    ring(m.car, ROUND - 0.047, y, 0.055);
    ring(m.steel, ROUND - 0.034, y - 0.028, 0.015);
  }
  for (let i = 0; i <= 6; i += 1) {
    const b = a + (i * span) / 6;
    p.put(m.steel, BOX, [Math.sin(b) * (ROUND - 0.019), H / 2, Math.cos(b) * (ROUND - 0.019)], [0, b, 0], [0.037, H - 0.11, 0.03]);
  }
  const jamb = ROUND * Math.sin(open);
  for (const k of [-1, 1]) {
    p.put(m.steel, BOX, [k * jamb, H / 2, -(BITE + W - 0.07) / 2], [0, 0, 0], [0.057, H, W - 0.07 - BITE]);
  }

  // Two bulkhead skins conceal the leaves when open, and expose a small jamb display outside.
  const portal = TALL + 0.1;
  for (const skin of [-W + 0.067, -W - 0.14]) {
    for (const k of [-1, 1]) p.put(m.car, BOX, [k * (DOOR / 2 + 0.36), portal / 2, skin], [0, 0, 0], [0.72, portal, 0.045]);
    p.put(m.car, BOX, [0, (gate + portal) / 2, skin], [0, 0, 0], [DOOR, portal - gate, 0.045]);
  }
  for (const side of [-1, 1]) {
    const x = side * (DOOR / 2 + 0.027);
    p.put(m.frame, BOX, [x, gate / 2, -W - 0.047], [0, 0, 0], [0.07, gate, 0.222]);
    p.put(m.steel, BOX, [x + side * 0.052, gate / 2, -W - 0.164], [0, 0, 0], [0.08, gate, 0.027]);
    p.put(m.strip, BOX, [x + side * 0.07, gate / 2, -W - 0.182], [0, 0, 0], [0.028, gate * 0.83, 0.015]);
  }
  p.put(m.frame, BOX, [0, gate + 0.036, -W - 0.024], [0, 0, 0], [DOOR + 0.11, 0.072, 0.24]);
  if (stop.id !== 'lift-1') {
    wallTerminal(p, m, g, [-0.98, 1.46, -W - 0.166], Math.PI, stop.plate);
    sign(g, 0.2, 0.068, liftPlaque, { x: -1.02, y: 1.99, z: -W - 0.17, ry: Math.PI, ppm: 500 });
  }

  const column = new THREE.Group();
  column.position.set(0.84, 0, -0.18);
  column.rotation.y = -Math.PI / 2 + 0.15;
  g.add(column);
  box(column, 0.42, 2.07, 0.14, m.car, 0, 1.103, 0, false);
  box(column, 0.36, 1.78, 0.033, m.steel, 0, 1.10, 0.082, false);
  const indicator = (r, h, mat, z) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 16), mat);
    mesh.position.set(0, 1.91, z);
    mesh.rotation.x = Math.PI / 2;
    column.add(mesh);
  };
  indicator(0.101, 0.035, m.frame, 0.093);
  indicator(0.082, 0.023, m.lamp, 0.119);
  sign(column, 0.28, 0.085, liftPlaque, { y: 1.755, z: 0.102, ppm: 540 });
  box(column, 0.318, 0.588, 0.019, m.frame, 0, 1.40, 0.102, false);
  sign(column, 0.284, 0.549, (pen, w, h) => drawStops(pen, w, h, stop), { y: 1.4, z: 0.114, ppm: 630 });
  const buttons = {};
  STOPS.forEach((entry, i) => {
    const y = 1.4 + 0.549 * (0.25 - i * 0.187);
    const here = entry.id === stop.id;
    const button = box(column, 0.043, 0.047, 0.026, here ? m.lamp : m.button, 0.108, y, 0.126, false);
    if (here) return;
    button.name = `${stop.id}-to-${entry.id}`;
    buttons[entry.id] = button;
    hitBox(button, '', 0.275, 0.093, 0.079, -0.105, 0, 0.025);
  });
  const handle = new THREE.Group();
  handle.position.set(0, 0.92, 0.135);
  column.add(handle);
  box(handle, 0.045, 0.107, 0.055, m.frame, 0, -0.021, 0.003, false);
  box(handle, 0.23, 0.083, 0.087, m.car, 0, 0.035, 0.039, false);
  box(handle, 0.16, 0.026, 0.01, m.strip, 0, 0.048, 0.086, false);
  const slot = sign(column, 0.19, 0.24, (pen, w, h) => {
    pen.fillStyle = '#223B41';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i += 1) {
      pen.fillStyle = i % 4 === 0 ? '#DEBE97' : '#91B5BA';
      pen.fillRect(w * 0.15, h * (0.03 + i / 12), w * (0.42 + 0.12 * (i % 3)), h * 0.021);
    }
  }, { y: 0.65, z: 0.102, ppm: 260 });
  slot.material.map.wrapT = THREE.RepeatWrapping;

  const alertAt = carPoint(stop, 0, 2.24, -W + 0.092);
  const status = alertPanel(zone, alerts[stop.zone] ?? alerts.none, 0.42, 0.045, ...alertAt, stop.turn);
  status.visible = !!alerts[stop.zone];
  const leaves = [-1, 1].map((k) => {
    const leaf = box(g, DOOR / 2 - 0.014, gate, 0.057, m.door, k * DOOR / 4, gate / 2, -W - 0.035, false);
    box(leaf, 0.026, 1.86, 0.067, m.steel, -k * 0.16, 0, 0, false);
    box(leaf, 0.024, 1.66, 0.074, m.strip, -k * 0.19, 0, 0, false);
    return { leaf, k };
  });
  p.done(g);
  let lamp = null;
  if (!stop.apron) {
    lamp = new THREE.PointLight('#EAF6ED', 3.2, 4, 1.2);
    lamp.position.set(0, H - 0.22, 0.1);
    g.add(lamp);
  }
  return { group: g, handle, buttons, leaves, lamp, slot, door: { ...CAR_DOORS[stop.id], ajar: 0 } };
}
export function build({ zones }) {
  const m = materials();
  const slats = slatBacking();
  const own = { decks: {}, cars: {}, doors: [], last: null };
  for (const deck of [5, 6]) own.decks[deck] = corridor(zones[`deck${deck}`], m, deck);
  const alerts = { deck5: own.decks[5].alert, deck6: own.decks[6].alert, none: alarm([]) };
  for (const stop of STOPS) {
    const made = car(zones[stop.zone], m, stop, alerts, slats);
    if (made.lamp && alerts[stop.zone]) alerts[stop.zone].lamps.push({ light: made.lamp, white: made.lamp.color.clone(), power: made.lamp.intensity });
    own.cars[stop.id] = made;
    own.doors.push({ ...made.door, leaves: made.leaves, wide: DOOR / 2 });
  }
  own.lit = m.lamp;
  return own;
}

///////////////
// Controls
///////////////

// From every stop, one button to each of the others. Working one twists the handle and carries
// the owner to the car at that stop, through a dip to dark. They come out of the dark facing the lit
// slot in the back wall, its map of the decks running past, and the doors behind them stay shut
// until it stops.
export const controls = STOPS.flatMap((stop) => STOPS.filter((other) => other.id !== stop.id).map((other) => ({
  id: `${stop.id}-to-${other.id}`,
  part: `${stop.id}-to-${other.id}`,
  kind: 'button',
  act: 'go',
  label: `Turbolift: ${other.name}`,
  seconds: 0.8,
  to: { at: other.at, facing: other.turn + Math.PI, seconds: 1.6, how: 'dip' },
  move(p, own) {
    const handle = own?.cars?.[stop.id]?.handle;
    if (handle) handle.rotation.y = 0.9 * Math.sin(Math.PI * Math.min(1, p * 1.6));
    // The ride: the map in the slot runs up or down as the car goes.
    if (own && p >= 1) own.ride = { way: STOPS.indexOf(other) > STOPS.indexOf(stop) ? 1 : -1, from: null };
  },
}))).concat([5, 6].map((deck) => ({
  id: `deck${deck}-ladder`,
  part: `deck${deck}-ladder`,
  kind: 'ladder',
  act: 'go',
  label: deck === 5 ? 'Ladder: climb down to deck 6' : 'Ladder: climb up to deck 5',
  seconds: 0.3,
  to: { at: LADDER_AT(DECKS[deck === 5 ? 6 : 5]), facing: LADDER + Math.PI, seconds: 2.4, how: 'climb' },
}))).concat([5, 6].map((deck) => ({
  id: `deck${deck}-intercom`,
  part: `deck${deck}-intercom`,
  kind: 'button',
  label: 'Intercom',
  seconds: 0.4,
  move(p, own, state) {
    const unit = own?.decks?.[deck]?.intercoms?.[0];
    if (unit) unit.lamp.material = state?.on ? own.lit : unit.off;
  },
})));

///////////////
// Every frame
///////////////

// Slide each door toward open while the owner comes up to it facing it, or stands in its doorway
// while it is open, and shut otherwise; its block stops the feet until it is more than half open,
// so a shut door is walked into but not through.
const OPEN = 0.45;                                  // seconds a door takes to open or shut
export function slideDoors(doors, feet, dt) {
  for (const door of doors) {
    let want = 0;
    if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
      const dx = door.at[0] - feet.x;
      const dz = door.at[2] - feet.z;
      const far = Math.hypot(dx, dz);
      const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
      const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
      want = (within && door.ajar > 0) || (far < 2.4 && toward > 0.3) ? 1 : 0;
    }
    door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
    door.block.low = door.ajar > 0.6 ? Infinity : -Infinity;
    const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
    for (const { leaf, k: side } of door.leaves) leaf.position.x = side * (door.wide / 2 + k * (door.wide - 0.04));
  }
}

const RIDE = 2.2;                                   // seconds the map in the slot runs after the owner arrives, the doors shut
export function idle(t, own, drive) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slideDoors(own.doors, own.ride ? null : drive?.feet, dt);
  if (own.ride) {
    if (own.ride.from === null) own.ride.from = t;
    const p = Math.min(1, (t - own.ride.from) / RIDE);
    const pace = Math.sin(Math.PI * p);
    own.slide = (own.slide ?? 0) + own.ride.way * pace * dt * 1.6;
    for (const made of Object.values(own.cars)) made.slot.material.map.offset.y = own.slide;
    if (p >= 1) own.ride = null;
  }
  for (const deck of [5, 6]) flash(own.decks[deck]?.alert, t, !!drive?.cloister);
}
