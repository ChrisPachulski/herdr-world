// The ribbed corridors on Decks 5 and 6 and the backlit turbolift cars.
// The ring, room spurs, ladder and four lift stops share their walkable joins in plan.js.
import { THREE, std, basic, box, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { DECKS, MIDDLE, TURBOLIFT } from './plan.js';
import { alarm, alertPanel, flash, hitBox, mirrorRoom, roundedBox } from './kit.js';
import { occlude, palette, surroundings, wear } from '../../../storyboard/shipkit.js';
import { join, made, markOf } from '../fixed.js';

const { SX, SZ, CAR, HALF, R, IN, OUT, TALL, COVE, LINE, SPUR, DOOR, FACE, TAU, ARCHES, LADDER, ROUND, BITE, round, spurs, gapOf, LOBBY, LOBBY_GAPS, spans, STOPS, carPoint, CAR_DOORS, SERVICE_DOORS } = TURBOLIFT;
export const { AREAS, DOORWAYS } = TURBOLIFT;

///////////////
// Building
///////////////

// Shapes of one material gathered and drawn as one mesh each: quads given by their corners, and
// any three.js shape moved, turned and sized. A quad may give the way its surface faces at each
// corner, into the room, so that a curve built of flats is lit as a curve. A box is given rounded
// edges to catch the light, but for slivers and lamps, where nothing would show.
const BOX = new THREE.BoxGeometry(1, 1, 1);
const EDGE = 0.012;
const eased = (material, w, h, d, r = EDGE) => {
  const thin = Math.min(w, h, d);
  const sliver = thin < 0.025 || (thin < 0.035 && Math.max(w, h, d) < 0.5);
  return sliver || !material.isMeshStandardMaterial ? 0 : Math.min(r, thin * 0.34);
};
const dummy = new THREE.Object3D();
function pile() {
  const by = new Map();
  const add = (material, piece) => {
    if (!by.has(material)) by.set(material, []);
    by.get(material).push(piece);
  };
  const placed = ({ geometry: given, at, turn, size, r }) => {
    const geometry = r ? roundedBox(...size, r) : made(given);
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    dummy.scale.set(...(r ? [1, 1, 1] : size));
    dummy.updateMatrix();
    const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    piece.applyMatrix4(dummy.matrix);
    piece.dispose();
    return { array: piece.attributes.position.array, normals: piece.attributes.normal.array };
  };
  // A quad is wound so that its front is the side its normals are on.
  const ORDER = [0, 1, 2, 0, 2, 3];
  const BACK = [0, 2, 1, 0, 3, 2];
  const flat = ({ corners: [a, b, c, d], normals }) => {
    const face = cross(less(c, a), less(d, b));
    const order = normals && dot(face, normals[0]) + dot(face, normals[2]) < 0 ? BACK : ORDER;
    const ends = [a, b, c, d];
    return { array: order.flatMap((i) => ends[i]), normals: normals && order.flatMap((i) => normals[i]) };
  };
  const joined = ([, pieces]) => {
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
    at = 0;
    for (const { array, normals } of arrays) {
      if (normals) geometry.attributes.normal.array.set(normals, at);
      at += array.length;
    }
    return geometry;
  };
  return {
    quad: (material, a, b, c, d, normals) => add(material, { corners: [a, b, c, d], normals }),
    put: (material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) => add(material, { geometry, at, turn, size, r: geometry === BOX ? eased(material, ...size) : 0 }),
    done(parent) {
      const pieces = [...by.values()].flat();
      const mark = pieces.reduce((sum, { corners, at, turn, size, r }) => (corners ?? [at, turn, size, [r]]).reduce((all, list) => markOf(list, all), sum), 0);
      const geometries = join({ finishes: by.size, pieces: pieces.length, mark }, () => [...by].map(joined));
      [...by.keys()].forEach((material, i) => parent.add(new THREE.Mesh(geometries[i], material)));
      by.clear();
    },
  };
}

const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const long = Math.hypot(...a) || 1;
  return [a[0] / long, a[1] / long, a[2] / long];
};
const mix = (a, k, b, n) => unit([0, 1, 2].map((i) => a[i] * k + b[i] * n));

// A box of its own (a part that moves, or stands in the car), its edges eased the same way.
function soft(parent, w, h, d, material, x, y, z, r) {
  const mesh = box(parent, w, h, d, material, x, y, z, false);
  const round = eased(material, w, h, d, r);
  if (round) mesh.geometry = roundedBox(w, h, d, round);
  return mesh;
}

// Nothing painted glows from within: the lamps and the fill light it (worn, below).
const lit = (color, o = {}) => std(color, { rough: o.rough ?? 0.52, metal: o.metal ?? 0.06, flat: false, side: THREE.DoubleSide });

function materials() {
  return {
    carpet: lit('#1E2429', { rough: 0.2, metal: 0.15 }),
    wall: lit('#C6CCC7', { rough: 0.36 }),
    panel: lit('#D9DFDA', { rough: 0.24 }),
    rib: lit('#D3DAD5', { rough: 0.34, metal: 0.4 }),
    panelEdge: lit('#A9B4B0', { rough: 0.36, metal: 0.4 }),
    base: lit('#4A5454'),
    trim: lit('#A1ADAA', { rough: 0.36, metal: 0.4 }),
    ceiling: lit('#D7DBD1', { rough: 0.6 }),
    strip: basic('#E9F5EF', { side: THREE.DoubleSide }),
    bar: lit('#58676A'),
    frame: lit('#1F2629', { rough: 0.38 }),
    door: lit('#ABB5AE', { rough: 0.38, metal: 0.45 }),
    leaf: lit('#ABB5AE', { rough: 0.38, metal: 0.45 }),
    leafSteel: lit('#ACC0BD', { metal: 0.5, rough: 0.34 }),
    grey: lit('#C2CBC2'),
    car: lit('#CFD5CF', { rough: 0.38 }),
    round: lit('#9CA9A8'),
    yellow: lit('#CEAB56'),
    steel: lit('#ACC0BD', { metal: 0.5, rough: 0.34 }),
    black: lit('#253035'),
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

// How a wall leans at each height of VAULT: the way its curve runs there, the two flats that meet averaged.
const RUN = VAULT.map((_, i) => {
  const ways = [[i - 1, i], [i, i + 1]].filter(([a, b]) => VAULT[a] && VAULT[b]).map(([a, b]) => {
    const [l, h] = [VAULT[b][0] - VAULT[a][0], VAULT[b][1] - VAULT[a][1]];
    return [l / Math.hypot(l, h), h / Math.hypot(l, h)];
  });
  return [0, 1].map((k) => ways.reduce((sum, way) => sum + way[k], 0) / ways.length);
});
const STEP = 0.001;
function wallStrip(p, m, point, a, b, low = 0) {
  const facing = (s, i) => {
    const [l, h] = VAULT[i];
    const from = point(s, l, h);
    const n = unit(cross(less(point(s + STEP, l, h), point(s - STEP, l, h)), less(point(s, l + RUN[i][0] * STEP, h + RUN[i][1] * STEP), from)));
    return dot(n, less(point(s, l + STEP, h), from)) < 0 ? n.map((v) => -v) : n;
  };
  const [near, far] = [a, b].map((s) => VAULT.map((_, i) => facing(s, i)));
  for (let i = 0; i < SKIN.length; i += 1) {
    const [l0, h0] = VAULT[i];
    const [l1, h1] = VAULT[i + 1];
    if (h1 <= low) continue;
    const h = Math.max(h0, low);
    const lean = l0 + ((h - h0) / (h1 - h0)) * (l1 - l0);
    p.quad(m[SKIN[i]], point(a, lean, h), point(b, lean, h), point(b, l1, h1), point(a, l1, h1), [near[i], far[i], far[i + 1], near[i + 1]]);
  }
}

// Where a wall of the ring meets a straight one: a strip that turns from the one to the other.
// Each end is the point of its wall at (lean, height), and the way that wall faces.
function turnIn(p, m, y, [ringAt, ringWay], [flatAt, flatWay]) {
  const facing = (way, i) => unit([way[0] * RUN[i][1], -RUN[i][0], way[1] * RUN[i][1]]);
  for (let i = 0; i < SKIN.length; i += 1) {
    const [[l0, h0], [l1, h1]] = [VAULT[i], VAULT[i + 1]];
    p.quad(m[SKIN[i]], ringAt(l0, y + h0), flatAt(l0, y + h0), flatAt(l1, y + h1), ringAt(l1, y + h1),
      [facing(ringWay, i), facing(flatWay, i), facing(flatWay, i + 1), facing(ringWay, i + 1)]);
  }
}

const FINE = 16;                                    // flats to a radian of the ring: none is seen as one
function arcStrip(p, material, y, a0, a1, r0, r1, offset = 0) {
  const steps = Math.max(1, Math.ceil((a1 - a0) * FINE));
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
      const n = Math.max(1, Math.ceil((a1 - a0) * FINE));
      for (let i = 0; i < n; i += 1) wallStrip(p, m, at, a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n, low);
    }
  };
  draw(runs, 0);
  draw(cut, DOOR_HEAD);
}

function flatWall(p, m, y, a, b, normal, cuts = [], head = DOOR_HEAD) {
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
      recesses(p, m, at, s, 1.02);
    }
  }
}

const corners = (w, h, r, turns = [0, 0.5, 1]) => [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([x, y], i) =>
  turns.map((t) => {
    const a = (i - 1 + t) * Math.PI / 2;
    return [x * (w / 2 - r) + r * Math.cos(a), y * (h / 2 - r) + r * Math.sin(a)];
  }));

// Moulded panels, three to a bay, one over the other: each stands proud of the wall in a rounded
// rim and dishes in to its face, with a slot of light in a steel channel along its foot. A panel is
// given in flats enough (`divisions`) to follow the ring's curve. Each loop round it is
// [in from its edge, out from the wall, how far it turns out toward the edge in radians].
const LOOPS = [[0, -0.004, 1.15], [0.014, 0.026, 0.1], [0.062, 0.015, 0]];
const BEND = 5;                                     // points to a rounded corner
function recesses(p, m, at, centre, width, divisions = 1) {
  for (const [[l0, h0], [l1, h1]] of [[PROFILE[2], PROFILE[3]], [PROFILE[3], PROFILE[4]], [PROFILE[4], PROFILE[5]]]) {
    const rise = h1 - h0;
    const height = rise - 0.055;
    const mid = (h0 + h1) / 2;
    const lean = (h) => l0 + ((h - h0) / rise) * (l1 - l0);
    const point = (s, h, d) => at(centre + s, lean(mid + h) + d, mid + h);
    const radius = Math.min(0.17, height * 0.43);
    const inward = (s, h) => unit(less(point(s, h, STEP), point(s, h, 0)));
    const loops = LOOPS.map(([inset, d, tilt]) => {
      const [w, tall, r] = [width - 2 * inset, height - 2 * inset, radius - inset];
      const turned = corners(w, tall, r, Array.from({ length: BEND }, (_, i) => i / (BEND - 1))).map(([s, h], i) => {
        const a = (Math.floor(i / BEND) - 1 + (i % BEND) / (BEND - 1)) * Math.PI / 2;
        return [s, h, Math.cos(a), Math.sin(a)];
      });
      const along = (side) => Array.from({ length: divisions - 1 }, (_, i) => [side * (w / 2 - r) * (1 - 2 * (i + 1) / divisions), side * tall / 2, 0, side]);
      return [...turned.slice(0, 2 * BEND), ...along(1), ...turned.slice(2 * BEND), ...along(-1)].map(([s, h, x, y]) => {
        const out = unit(less(point(s + x * STEP, h + y * STEP, 0), point(s, h, 0)));
        return { at: point(s, h, d), n: mix(inward(s, h), Math.cos(tilt), out, Math.sin(tilt)), s, h };
      });
    });
    for (let k = 1; k < loops.length; k += 1) {
      const [outer, inner] = [loops[k - 1], loops[k]];
      outer.forEach((from, i) => {
        const [to, near, far] = [outer[(i + 1) % outer.length], inner[(i + 1) % outer.length], inner[i]];
        p.quad(m.panel, from.at, to.at, near.at, far.at, [from.n, to.n, near.n, far.n]);
      });
    }
    // The face, in upright strips between the top of the last loop and its foot.
    const depth = LOOPS.at(-1)[1];
    const top = loops.at(-1).slice(BEND, 3 * BEND + divisions - 1);
    for (let i = 1; i < top.length; i += 1) {
      const [a, b] = [top[i - 1], top[i]];
      p.quad(m.panel, a.at, b.at, point(b.s, -b.h, depth), point(a.s, -a.h, depth), [a.n, b.n, inward(b.s, -b.h), inward(a.s, -a.h)]);
    }
    const foot = -height / 2 + 0.1;
    const band = (material, reach, low, high, d) => {
      for (let i = 0; i < divisions; i += 1) {
        const [a, b] = [i, i + 1].map((j) => (j / divisions * 2 - 1) * reach * width);
        p.quad(material, point(a, foot + low, d), point(b, foot + low, d), point(b, foot + high, d), point(a, foot + high, d));
      }
    };
    band(m.panelEdge, 0.325, -0.013, 0.03, 0.019);
    band(m.strip, 0.31, 0, 0.017, 0.023);
  }
}

function nearBearing(b, centre, radius, clearance) {
  return Math.abs(turnOf(b - centre)) * radius < clearance;
}

function arch(p, m, y, b) {
  rib(p, m, HALF, 0.13, (x, h, z) => round(b + z / R, R + x, y + h));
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
  rib(p, m, half, 0.107, fixtureAt(at, direction));
}

// A rib round the corridor, `deep` each way along it from its middle: a smooth curve over the wall's
// shoulders and the crown, its two edges rounded and a steel flange down each side to the wall.
function rib(p, m, half, deep, place) {
  const given = ribProfile(half).map(([x, h]) => new THREE.Vector3(x, h, 0));
  const line = new THREE.CatmullRomCurve3(given).getPoints(Math.round((given.length - 1) * 1.5));
  const section = [[-deep, 0.05, -1.57], [-deep, 0.016, -1.2], [-deep + 0.016, 0, -0.2], [deep - 0.016, 0, 0.2], [deep, 0.016, 1.2], [deep, 0.05, 1.57]];
  const rows = line.map(({ x, y: h }, i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    const [ox, oh] = [-(b.y - a.y) / long, (b.x - a.x) / long];
    const from = place(x, h, 0);
    const inward = unit(less(place(x - ox * STEP, h - oh * STEP, 0), from));
    const along = unit(less(place(x, h, STEP), from));
    return section.map(([z, out, turn]) => ({ at: place(x + ox * out, h + oh * out, z), n: mix(inward, Math.cos(turn), along, Math.sin(turn)) }));
  });
  for (let i = 1; i < rows.length; i += 1) {
    for (let k = 1; k < section.length; k += 1) {
      const ends = [rows[i - 1][k - 1], rows[i][k - 1], rows[i][k], rows[i - 1][k]];
      p.quad(k === 1 || k === section.length - 1 ? m.panelEdge : m.rib, ...ends.map((end) => end.at), ends.map((end) => end.n));
    }
  }
}

function roundFittings(p, m, at, facing) {
  const point = fixtureAt(at, facing);
  const plate = new THREE.CircleGeometry(0.092, 28);
  const rim = new THREE.RingGeometry(0.095, 0.119, 28);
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
  const arc = [-1, -0.96, -0.86, -0.7, -0.5, -0.25, 0, 0.25, 0.5, 0.7, 0.86, 0.96, 1].map((x) => [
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

// Lamps let into the ceiling in pairs, each in a steel rim.
const RIM = () => new THREE.LatheGeometry([new THREE.Vector2(0.083, -0.004), new THREE.Vector2(0.118, 0.016)], 12);
function ceilingLamps(p, m, views, x, y, z, yaw, across, width = HALF - COVE) {
  for (const side of [-1, 1]) {
    const u = side * across;
    views.lights.push({ x: x + u * Math.cos(yaw), y: y + TALL + roofHeight((across + 0.09) / width) - 0.012,
      z: z - u * Math.sin(yaw), yaw, w: 0.205, h: 0.205 });
    const { x: lx, y: ly, z: lz } = views.lights.at(-1);
    p.put(m.steel, RIM, [lx, ly, lz]);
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
  const bays = Math.ceil(TAU * FINE);
  for (let i = 0; i < bays; i += 1) {
    const a = -Math.PI + i * TAU / bays, b = a + TAU / bays;
    for (let j = 1; j < CROSS.length; j += 1) {
      // The outer edges run a little way behind the top of the walls, so that no gap shows between.
      const [u, v] = [CROSS[j - 1], CROSS[j]].map((k) => (Math.abs(k) === 1 ? k * 1.03 : k));
      p.quad(m.ceiling, at(a, u), at(b, u), at(b, v), at(a, v), [normal(a, u), normal(b, u), normal(b, v), normal(a, v)]);
    }
  }
  for (const side of [-1, 1]) {
    const r = R + 0.88 * side;
    arcStrip(p, m.trim, y + 0.005, -Math.PI, Math.PI, r - 0.013, r + 0.013);
  }
  for (let i = 0; i < 60; i += 1) {
    const b = TAU * (i + 0.5) / 60;
    ceilingLamps(p, m, views, ...round(b, R, y), b, 0.52);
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
      recesses(p, m, (s, l, h) => round(s / r, r + inward * l, y + h), b * r, 2.14, 3);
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
  // The ring's inner wall is carried round into the lobby's, as it is into the spurs.
  for (const k of [-1, 1]) {
    const b = Math.PI - k * LOBBY;
    turnIn(p, m, y, [(l, h) => round(b, IN + l, h), [Math.sin(b), Math.cos(b)]], [(l, h) => [k * (CAR - l), h, lobbyStart], [-k, 0]]);
  }
  p.put(m.ceiling, BOX, [SX, y + TALL + CROWN / 2 + 0.03, lobbyEnd + 0.01], [0, 0, 0], [CAR * 2, CROWN + 0.06, 0.05]);
  p.put(m.carpet, BOX, [SX, y - 0.007, (under + lobbyEnd) / 2], [0, 0, 0], [CAR * 2, 0.012, lobbyEnd - under]);
  spurVault(p, m, SX, y, under, lobbyEnd, CAR);
  for (let z = lobbyStart + 0.53; z < lobbyEnd - 0.24; z += 0.82) ceilingLamps(p, m, views, SX, y, z, 0, 0.46, CAR - COVE);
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
    flatWall(p, m, y, [inside, z(end * nearWall)], [inside, z(spur.far)], [side, 0]);
    flatWall(p, m, y, [outside, z(wallFrom)], [outside, z(spur.far)], [-side, 0], [cut], head);
    // The transition joins the two cross-sections where the round wall meets a straight spur.
    for (const [x, dz, lean] of [[inside, end * nearWall, side], [outside, wallFrom, -side]]) {
      const b = Math.atan2(x, dz);
      turnIn(p, m, y, [(l, h) => round(b, OUT - l, h), [-Math.sin(b), -Math.cos(b)]], [(l, h) => [x + lean * l, h, z(dz)], [lean, 0]]);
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
      ceilingLamps(p, m, views, spur.x, y, z(end * along), 0, 0.50);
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
  // Four more, fore and aft on the ring and one down each spur, which keep their white at red alert.
  for (const [at, power, reach] of [
    [round(Math.PI, R, y + TALL - 0.4), 1.4, 12], [round(0, R, y + TALL - 0.4), 3.2, 12],
    ...list.map((spur) => [[spur.x, y + TALL - 0.4, MIDDLE + (spur.end * OUT + spur.far) / 2], 1.5, 12]),
  ]) {
    const lamp = new THREE.PointLight('#EDF7EB', power, reach, 1.2);
    lamp.position.set(...at);
    zone.add(lamp);
  }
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
  const sides = 48;
  const gate = 2.1;
  const floor = (mat, inner, outer, y) => p.put(mat, () => new THREE.RingGeometry(inner, outer, 56), [0, y, 0], [-Math.PI / 2, 0, 0]);
  const slab = [ROUND * 2 + 0.04, W + ROUND + 0.02];   // out behind the round wall all the way
  box(g, slab[0], 0.035, slab[1], m.car, 0, -0.018, slab[1] / 2 - W, false);
  box(g, DOOR, 0.038, 0.24, m.steel, 0, -0.019, -W - 0.086, false);
  box(g, slab[0], 0.04, slab[1], m.car, 0, H + 0.02, slab[1] / 2 - W, false);
  floor(m.base, 0, 1.007, 0.001);
  floor(m.strip, 0.72, 0.974, 0.004);
  floor(m.car, 0, 0.72, 0.005);
  p.put(m.trim, BOX, [0, 0.005, -W + 0.12], [0, 0, 0], [0.087, 0.009, 0.63]);
  p.put(m.round, BOX, [0, H - 0.012, 0.04], [0, 0, 0], [1.35, 0.024, 1.08]);
  p.put(m.strip, () => new THREE.CircleGeometry(0.53, 48), [0, H - 0.027, 0.04], [Math.PI / 2, 0, 0]);

  const wall = new THREE.Mesh(new THREE.CylinderGeometry(ROUND, ROUND, H - 0.14, sides, 1, true, a, span), slats);
  wall.position.y = (H + 0.10) / 2;
  g.add(wall);
  const ring = (mat, r, y, h, n = sides) => p.put(mat, () => new THREE.CylinderGeometry(r, r, h, n, 1, true, a, span), [0, y, 0]);
  ring(m.base, ROUND - 0.01, 0.054, 0.11);
  ring(m.steel, ROUND - 0.017, 0.115, 0.025);
  ring(m.steel, ROUND - 0.024, H - 0.04, 0.072);
  // Hoops standing off the lit slats, rounded top and foot.
  const hoop = () => new THREE.LatheGeometry([[0.012, -0.0275], [0.037, -0.0275], [0.047, -0.017], [0.047, 0.017], [0.037, 0.0275], [0.012, 0.0275]].map(([r, h]) => new THREE.Vector2(ROUND - r, h)), 28, a, span);
  for (let i = 0; i < 9; i += 1) {
    const y = 0.24 + 0.224 * i;
    p.put(m.car, hoop, [0, y, 0]);
    ring(m.steel, ROUND - 0.034, y - 0.028, 0.015, 28);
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
  soft(column, 0.42, 2.07, 0.14, m.car, 0, 1.103, 0, 0.02);
  soft(column, 0.36, 1.78, 0.033, m.steel, 0, 1.10, 0.082);
  const indicator = (r, h, mat, z) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 36), mat);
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
  soft(handle, 0.045, 0.107, 0.055, m.frame, 0, -0.021, 0.003);
  soft(handle, 0.23, 0.083, 0.087, m.car, 0, 0.035, 0.039, 0.02);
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
    const leaf = soft(g, DOOR / 2 - 0.014, gate, 0.057, m.leaf, k * DOOR / 4, gate / 2, -W - 0.035);
    soft(leaf, 0.026, 1.86, 0.067, m.leafSteel, -k * 0.16, 0, 0);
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
  worn(m, zones, own);
  return own;
}

// The corridors are kept clean: moulded enamel walls and panels, brushed metal ribs, rims and doors,
// rubber tiles underfoot, each a photographed set (wear.js) with only a faint film of grime. What
// the lamps do not reach is lit by the fill, near as bright as the white walls would throw back, and
// the rims, the panels and the deck mirror a white corridor with its rows of lamps. Then the shade
// (shade.js), each deck's corridor and each car a bake of its own, the sliding doors left out.
function worn(m, zones, own) {
  const ship = 'enterprise-turbolift';
  palette(ship, {
    sky: new THREE.Color('#F0F6F2').multiplyScalar(0.36),
    ground: new THREE.Color('#C6CFCC').multiplyScalar(0.34),
    ahead: new THREE.Color('#DDEBE8').multiplyScalar(0.2),
  });
  surroundings(ship, mirrorRoom({
    ceiling: [0.3, 0.32, 0.31], floor: [0.03, 0.035, 0.04], walls: [0.32, 0.34, 0.33], bays: 8,
    lamps: [[[6, 6.4, 6.1], 1.0, 8, 0.004], [[5, 5.3, 5.1], 0.55, 14, 0.0016]],
  }));
  const base = { ship, room: ship, ahead: 0, dirt: '#4A4C48', scale: 1.6, grime: 0.07, chips: 0, relief: 0.05, spread: 0.1, contrast: 1.2, mirror: 0.3, bare: '#C4CACA' };
  const enamel = { set: 'plastic', setScale: 0.6, setStrength: [0.8, 3.5, 1.2] };
  const brushed = { set: 'metal', setScale: 0.4, setStrength: [1.7, 2.5, 1.2], mirror: 0.9, grime: 0.05, spread: 0.04, fill: 1.2 };
  const tiles = { set: 'rubber', setScale: 2.2, setStrength: [1, 1.4, 0.8], spread: 0.04 };
  const tuned = {
    carpet: { ...tiles, mirror: 1.4, grime: 0.06 },
    base: { ...tiles, setScale: 0.6 },
    wall: { ...enamel, mirror: 0.6 },
    ceiling: { ...enamel, setScale: 1.2 },
    panel: { ...enamel, mirror: 0.8 },
    car: { ...enamel, mirror: 0.7, fill: 1.8 },
    grey: enamel, round: enamel, red: enamel, yellow: { ...enamel, chips: 0.02 },
    frame: { ...enamel, mirror: 0.3 }, bar: { ...enamel, mirror: 0.5 },
  };
  for (const name of ['rib', 'panelEdge', 'trim', 'door', 'leaf', 'leafSteel', 'steel']) tuned[name] = brushed;
  for (const [name, how] of Object.entries(tuned)) wear(m[name], { ...base, ...how });
  const cars = STOPS.map((stop) => ({ zone: zones[stop.zone], ...own.cars[stop.id] }));
  const within = (group) => (mesh) => {
    for (let at = mesh; at; at = at.parent) if (at === group) return true;
    return false;
  };
  const skip = cars.flatMap(({ leaves }) => leaves.map(({ leaf }) => leaf));
  for (const deck of [5, 6]) {
    const lift = within(own.cars[`lift-${deck}`].group);
    occlude(zones[`deck${deck}`], { skip, strength: 0.8, floor: 0.25, only: (mesh) => !lift(mesh) });
  }
  for (const { zone, group } of cars) occlude(zone, { skip, strength: 0.8, floor: 0.25, only: within(group) });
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
