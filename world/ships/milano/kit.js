// The Milano's own materials and the fittings more than one part of it is built from: the paint of
// the hull and of each room as the films show them, the lamps, skins lofted through rings of
// points, square bars, round bars, parts gathered by material into one mesh, and the fittings the
// rooms share: ladders, the great round ring frames, banks of padded leather rolls, square ceiling
// lamps and the white grille of a round window. The measurements are plan.js's. A part file keeps
// its own helpers in itself; what is here is shared.
import { THREE, std } from '../../../storyboard/rig.js';
import { wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const UP = new THREE.Vector3(0, 1, 0);
export const ALONG = new THREE.Vector3(0, 0, 1);

///////////////
// The palette
///////////////

// The hull's tones as the films paint it (frames 01, 02, 03, 04, 05, 08), and the inside's (20 to 39).
export const PALETTE = {
  // The hull.
  gold: '#B4844D',                                  // the muted orange-gold down the middle of the body, over the nose and round the canopy
  slate: '#596B7E',                                 // the desaturated slate blue-grey of the flanks and the wings
  frame: '#4E5B6A',                                 // the canopy's surround, its hoop and bar, a darker blue-grey
  white: '#DCDAD2',                                 // the stripes across the wings, the rings, the stencils
  edge: '#B8673A',                                  // the orange of the wings' leading edges and tips
  navy: '#1F2A44',                                  // the marking's panel
  yellow: '#E2B43A',                                // the marking's chevrons and glyph
  red: '#A8322B',                                   // the marking's disc
  machinery: '#7C8086',                             // the grey machinery under the wings and the belly
  dark: '#25292E',                                  // seams, muzzles, nozzles, gear
  grime: '#4A4036',                                 // scuffs and soot over the paint
  glass: '#B8D2DC',                                 // the canopy from outside, nearly clear
  // The cockpit: pale grey metal, tan-orange leather rolls, blue harness, chrome.
  pale: '#A6AAAD',                                  // the cockpit's walls, ceiling shell and seat frames
  plate: '#8E9296',                                 // its floor plates
  quilt: '#4B4F55',                                 // the quilted padding on its side walls
  leather: '#9B633D',                               // the tan-orange roll cushions
  harness: '#364865',                               // the blue fabric seat harness straps
  chrome: '#C9CED3',                                // hand grips, posts, the stereo's knobs and handles
  // The lounge: dark grey-brown metal, warm lamps.
  metal: '#555C63',                                 // its walls, ribs and beams, cold grey steel (32)
  drum: '#6A6C70',                                  // the drum housings
  deck: '#33373C',                                  // its floor plates, blue-grey
  hex: '#2F4F86',                                   // the hexagonal door
  // The quarters: wood grain, orange-brown rolls, the red padded wall.
  wood: '#6B4528',                                  // the stereo's panel
  roll: '#6E4126',                                  // the padded rolls round the walls, dark orange-brown (37)
  pad: '#7A2A22',                                   // the red padded wall
};

// The lamps: what glows, never lit by anything else.
export const LAMP = {
  white: '#F2F6FF',                                 // the hatch tube, the drum grilles, the ring lights under the belly
  engine: '#DDEBFF',                                // the pods' glows
  warm: '#FFC27A',                                  // the lounge's and the quarters' lamps
  square: '#F4EEDC',                                // the small square ceiling lamps
  amber: '#FFB45A',
  green: '#6DFFA8',
  red: '#FF4A3A',
  orange: '#FF8A2A',                                // the holo screen's ring readouts
  holo: '#C0392B',                                  // the holo screen's red frame
};

export const lit = (colour) => new THREE.MeshBasicMaterial({ color: colour, fog: false });

// The photographed surfaces the materials take (wear.js): a hard-used ship's, so the grain shows.
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.9, 3, 1.4] };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2] };
const STEEL = { set: 'steel', setScale: 0.9, setStrength: [0.5, 1, 0.9] };
const HIDE = { set: 'leather', setScale: 0.5, setStrength: [0.9, 3, 1.4], chips: 0, relief: 0.2 };
const CLOTH = { set: 'canvas', setScale: 0.3, setStrength: [0.8, 1.6, 0.8], chips: 0, relief: 0.2 };
const TREAD = { set: 'plate', setScale: 0.7, setStrength: [0.7, 1.2, 0.9] };
const BOARDS = { set: 'veneer', setScale: 0.8, setStrength: [2.5, 1, 1.2], chips: 0 };
const SURFACE = {
  gold: ENAMEL, slate: ENAMEL, frame: ENAMEL, white: ENAMEL, edge: ENAMEL, navy: ENAMEL, yellow: ENAMEL, red: ENAMEL,
  machinery: BRUSHED, dark: ENAMEL, pale: ENAMEL, plate: STEEL, metal: STEEL, drum: BRUSHED, deck: TREAD, hex: ENAMEL,
  quilt: CLOTH, harness: CLOTH, leather: HIDE, roll: HIDE, pad: HIDE, wood: BOARDS,
  chrome: { ...BRUSHED, setStrength: [0.7, 0.8, 0.8], grime: 0.3, chips: 0, relief: 0.15, mirror: 0.7, fill: 1.4 },
};

// The materials every part uses, made once per build: one of each, keyed by name, so a part asks
// for `M.pale` and two parts never make two of the same. None glows of itself: what lights them is
// the room's lamps and the wear's fill.
export function materials() {
  const m = (colour, rough, metal = 0) => std(colour, { rough, metal, flat: false });
  const made = {
    gold: m(PALETTE.gold, 0.55, 0.25),
    slate: m(PALETTE.slate, 0.6, 0.2),
    frame: m(PALETTE.frame, 0.5, 0.35),
    white: m(PALETTE.white, 0.6),
    edge: m(PALETTE.edge, 0.55, 0.2),
    navy: m(PALETTE.navy, 0.55, 0.1),
    yellow: m(PALETTE.yellow, 0.5),
    red: m(PALETTE.red, 0.55),
    machinery: m(PALETTE.machinery, 0.55, 0.45),
    dark: m(PALETTE.dark, 0.6, 0.3),
    grime: m(PALETTE.grime, 0.85),
    pale: m(PALETTE.pale, 0.55, 0.35),
    plate: m(PALETTE.plate, 0.6, 0.4),
    quilt: m(PALETTE.quilt, 0.9),
    leather: std(PALETTE.leather, { rough: 0.64, flat: false }),
    harness: m(PALETTE.harness, 0.75),
    chrome: std(PALETTE.chrome, { rough: 0.29, metal: 0.4, flat: false }),
    metal: m(PALETTE.metal, 0.65, 0.35),
    drum: m(PALETTE.drum, 0.55, 0.45),
    deck: m(PALETTE.deck, 0.7, 0.4),
    hex: m(PALETTE.hex, 0.5, 0.3),
    wood: m(PALETTE.wood, 0.6),
    roll: std(PALETTE.roll, { rough: 0.62, flat: false }),
    pad: m(PALETTE.pad, 0.8),
  };
  for (const [name, surface] of Object.entries(SURFACE)) {
    wear(made[name], { ship: 'milano', room: 'room', ahead: 0, tint: '#FFE6C8', scale: 2, grime: 0.5, chips: 0.015, relief: 0.3, contrast: 1.4, ...surface });
  }
  return made;
}

export const hash = (a, b = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

///////////////
// Skins
///////////////

// A skin lofted through rings of points. Each band between neighbouring points takes the paint
// `bands` names from `materials`; every face is turned to look away from the axis, or toward it
// with `inward`, for a lining seen from inside. `open` leaves the last band out, for an arch; `caps`
// closes the first and last rings; `skip(k, r)` leaves out the panel of band k between rings r and
// r + 1.
export function loft(parent, rings, materials, bands, o = {}) {
  const n = rings[0].length;
  const flat = rings.flat();
  const at = (i) => new THREE.Vector3(...flat[i]);
  const hubs = rings.map((ring) => {
    const hub = ring.reduce((sum, p) => sum.add(new THREE.Vector3(...p)), new THREE.Vector3()).multiplyScalar(1 / n);
    if (o.open) hub.y = Math.min(...ring.map((p) => p[1]));
    return hub;
  });
  const index = [];
  const geometry = new THREE.BufferGeometry();
  const face = (a, b, c, out) => {
    const normal = at(b).sub(at(a)).cross(at(c).sub(at(a)));
    if (normal.dot(out) < 0) index.push(a, c, b);
    else index.push(a, b, c);
  };
  for (let k = 0; k < (o.open ? n - 1 : n); k += 1) {
    const start = index.length;
    for (let r = 0; r < rings.length - 1; r += 1) {
      if (o.skip?.(k, r)) continue;
      const a = r * n + k;
      const b = r * n + ((k + 1) % n);
      const out = at(a).add(at(b)).add(at(b + n)).add(at(a + n)).multiplyScalar(0.25).sub(hubs[r].clone().add(hubs[r + 1]).multiplyScalar(0.5));
      if (o.inward) out.negate();
      face(a, b, b + n, out);
      face(a, b + n, a + n, out);
    }
    geometry.addGroup(start, index.length - start, bands[k] ?? 0);
  }
  for (const [r, other, paint] of [[0, 1, o.caps?.[0]], [rings.length - 1, rings.length - 2, o.caps?.[1]]]) {
    if (paint === undefined) continue;
    const start = index.length;
    const out = hubs[r].clone().sub(hubs[other]);
    for (let k = 1; k < n - 1; k += 1) face(r * n, r * n + k, r * n + k + 1, out);
    geometry.addGroup(start, index.length - start, paint);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(flat.flat(), 3));
  // The uv in metres: round each ring by the distance along it, and along the skin by z, so that a
  // panelled lining lies square on it.
  const uv = [];
  for (const ring of rings) {
    let run = 0;
    ring.forEach((p, k) => {
      if (k) run += Math.hypot(p[0] - ring[k - 1][0], p[1] - ring[k - 1][1], p[2] - ring[k - 1][2]);
      uv.push(run, p[2]);
    });
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, materials);
  mesh.castShadow = o.shadow ?? true;
  mesh.receiveShadow = o.shadow ?? true;
  parent.add(mesh);
  return mesh;
}

// A square bar of thickness t from point a to point b.
export function beam(parent, a, b, t, material, shadow = false) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(t, t, from.distanceTo(to) + t * 0.5), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(ALONG, to.clone().sub(from).normalize());
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}


// A flat wall across the hull at z, its outline [x, y] points; seen from both sides.
export function bulkhead(parent, outline, z, material) {
  const shape = new THREE.Shape();
  outline.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  mesh.position.z = z;
  parent.add(mesh);
  return mesh;
}

// A group for a panel facing the pilot: turned `yaw` toward the middle and leaning back by `lean`.
// In it, +z points at the pilot and a sign at z = 0 lies on the panel's face.
export function mount(parent, x, y, z, yaw, lean) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.order = 'YXZ';
  group.rotation.set(-lean, Math.PI + yaw, 0);
  parent.add(group);
  return group;
}

export const dot = (pen, x, y, r) => {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
};

///////////////
// Many small parts made into one mesh for each material
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dotOf = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export function bin() {
  return { position: [], normal: [], uv: [] };
}

// One flat piece through four corners, turned to face `facing`.
export function quad(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], normals = null) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const outward = dotOf(n, facing) >= 0;
  const order = outward ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const normal = outward ? n : [-n[0], -n[1], -n[2]];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals?.[k] ?? normal));
    into.uv.push(...uvs[k]);
  }
}

// How far a box's edges are eased: a quarter of its thinnest side, 14 mm at most; none under 1 mm,
// where nobody would see it.
const easing = (half) => {
  const r = Math.min(Math.min(...half) * 0.5, 0.014);
  return r < 0.001 ? 0 : r;
};

// A box about `c` with its three axes, half sizes along them, and which faces to leave off ('+u',
// '-u', '+v', '-v', '+w', '-w'). Its edges and corners are eased: a narrow face along each, its
// normals running from one side's to the next, so a lamp rolls round it. An edge of a face left off
// stays square, so the box still meets what it was cut to stand against; so do the two ends across
// `ends` (0, 1 or 2, an axis), for a bar that meets the next one.
export function block(into, c, axes, half, skip = [], ends = -1) {
  const dirs = axes.map(unit);
  const off = [0, 1, 2].map((a) => [-1, 1].map((s) => skip.includes(`${s > 0 ? '+' : '-'}${'uvw'[a]}`)));
  const r = easing(half);
  const gone = (a, s) => off[a][s > 0 ? 1 : 0];
  const square = (a, s) => a === ends || gone(a, s);
  const inset = (a, s) => s * (half[a] - (square(a, s) ? 0 : r));
  const place = (k) => [0, 1, 2].map((d) => c[d] + k[0] * dirs[0][d] + k[1] * dirs[1][d] + k[2] * dirs[2][d]);
  const facing = (a, s) => dirs[a].map((x) => x * s);
  // The corner of the face of axis `a` nearest the box's corner `s` (three signs).
  const corner = (a, s) => place([0, 1, 2].map((b) => (b === a ? s[a] * half[a] : inset(b, s[b]))));
  for (let a = 0; a < 3; a += 1) {
    const [b, e] = [(a + 1) % 3, (a + 2) % 3];
    const signs = (sa, sb, se) => { const s = []; s[a] = sa; s[b] = sb; s[e] = se; return s; };
    for (const sa of [-1, 1]) {
      if (gone(a, sa)) continue;
      const n = facing(a, sa);
      const round = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      if (a === ends && r && !skip.length) {
        // The end of a bar: its middle, and a strip either side between the eased edges.
        const at = (x, y) => { const p = []; p[a] = sa * half[a]; p[b] = x; p[e] = y; return place(p); };
        const [x, y, xr, yr] = [half[b], half[e], half[b] - r, half[e] - r];
        quad(into, [at(-x, -yr), at(x, -yr), at(x, yr), at(-x, yr)], n);
        for (const s of [-1, 1]) quad(into, [at(-x, s * yr), at(x, s * yr), at(xr, s * y), at(-xr, s * y)], n);
        continue;
      }
      const uvs = round.map((s) => [0.5 + inset(b, s[0]) / (2 * half[b]), 0.5 + inset(e, s[1]) / (2 * half[e])]);
      quad(into, round.map((s) => corner(a, signs(sa, ...s))), n, uvs);
      if (!r) continue;
      for (const sb of [-1, 1]) {
        if (square(a, sa) || square(b, sb)) continue;
        const m = facing(b, sb);
        const [low, high] = [signs(sa, sb, -1), signs(sa, sb, 1)];
        quad(into, [corner(a, low), corner(a, high), corner(b, high), corner(b, low)], [0, 1, 2].map((d) => n[d] + m[d]), undefined, [n, n, m, m]);
      }
    }
  }
  if (!r) return;
  for (const s of [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((l) => [i, j, l])))) {
    if (s.some((sign, a) => square(a, sign))) continue;
    const order = s[0] * s[1] * s[2] * dotOf(cross(dirs[0], dirs[1]), dirs[2]) > 0 ? [0, 1, 2] : [0, 2, 1];
    for (const a of order) {
      into.position.push(...corner(a, s));
      into.normal.push(...facing(a, s[a]));
      into.uv.push(0.5 + s[(a + 1) % 3] * 0.5, 0.5 + s[(a + 2) % 3] * 0.5);
    }
  }
}

// An upright box, the commonest part: its middle [x, y, z] and its full size [w, h, d].
export const cube = (into, [x, y, z], [w, h, d], skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A square rod from a to b, t thick, gathered into `into`.
export function rod(into, a, b, t) {
  const along = unit(sub(b, a));
  const side = unit(Math.abs(along[1]) > 0.9 ? cross(along, [1, 0, 0]) : cross(along, [0, 1, 0]));
  const up = cross(side, along);
  const mid = [0, 1, 2].map((d) => (a[d] + b[d]) / 2);
  const long = Math.hypot(...sub(b, a));
  block(into, mid, [side, up, along], [t / 2, t / 2, long / 2], [], 2);
}

// A round bar from a to b, of `sides` faces or as many more as its thickness needs to read round, the
// light running smoothly over them.
export function pipe(into, a, b, radius, sides = 6) {
  const faces = Math.max(sides, radius >= 0.04 ? 16 : radius >= 0.02 ? 12 : radius >= 0.009 ? 10 : 0);
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < faces; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / faces) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [
      [0, 1, 2].map((d) => a[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[1][d] * radius),
      [0, 1, 2].map((d) => a[d] + ring[1][d] * radius),
    ];
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// What was gathered into `into`, as one mesh of `material` added to `parent`, named `name`. The
// material is drawn with the normals gathered, not faceted, or no eased edge would show.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  if (material.isMeshStandardMaterial) material.flatShading = false;
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}


///////////////
// Fittings the rooms share
///////////////

// A ladder from `foot` to `head` ([x, y, z] of the middle of its lowest and highest rung), `half`
// wide each side, its rails stood off the wall toward `off` ([x, z], the way it faces), with rungs
// every `pitch` metres. Gathered into `rails` and `rungs` (bins).
export function ladder(rails, rungs, foot, head, half, off = [0, -1], pitch = 0.3) {
  const along = sub(head, foot);
  const across = unit(cross(along, [off[0], 0, off[1]]));
  const long = Math.hypot(...along);
  for (const side of [-1, 1]) {
    const shift = across.map((d) => d * side * half);
    rod(rails, add(foot, shift), add(head, shift), 0.05);
  }
  const count = Math.max(2, Math.round(long / pitch));
  for (let i = 0; i <= count; i += 1) {
    const at = add(foot, along.map((d) => (d * i) / count));
    pipe(rungs, add(at, across.map((d) => -d * half)), add(at, across.map((d) => d * half)), 0.018, 5);
  }
}

// A great round ring frame standing across z: its middle `at` ([x, y, z]), the opening's radius
// `r`, the frame's outer radius `outer`, `deep` along z, cut off below `floor`. Gathered into `into`;
// lamps, if given, are placed round its inner face at the `lamps` angles (0 is the top) into
// `bulbs` as small cubes.
export function ringFrame(into, [x, y, z], r, outer, deep, floor = -Infinity, { sides = 28, bulbs = null, lamps = [] } = {}) {
  const point = (radius, a, dz) => [x + radius * Math.sin(a), y + radius * Math.cos(a), z + dz];
  const low = (radius, a) => y + radius * Math.cos(a) < floor;
  const count = sides * 2;
  const h = deep / 2;
  const ease = Math.min(0.014, deep * 0.2, (outer - r) * 0.2);
  // Its section, edge by edge: from [radius, z] to [radius, z], and the way each end faces, [out, z].
  const section = [
    [[r, -h + ease], [r, h - ease], [-1, 0], [-1, 0]],                    // the inner face, toward the opening
    [[r, h - ease], [r + ease, h], [-1, 0], [0, 1]],
    [[r + ease, h], [outer - ease, h], [0, 1], [0, 1]],                   // the forward face
    [[outer - ease, h], [outer, h - ease], [0, 1], [1, 0]],
    [[outer, h - ease], [outer, -h + ease], [1, 0], [1, 0]],              // the outer face
    [[outer, -h + ease], [outer - ease, -h], [1, 0], [0, -1]],
    [[outer - ease, -h], [r + ease, -h], [0, -1], [0, -1]],               // the aft face
    [[r + ease, -h], [r, -h + ease], [0, -1], [-1, 0]],
  ];
  const at = ([radius, dz], a) => {
    const p = point(radius, a, dz);
    p[1] = Math.max(p[1], floor);
    return p;
  };
  const way = ([out, along], a) => [out * Math.sin(a), out * Math.cos(a), along];
  for (let k = 0; k < count; k += 1) {
    const [a, b] = [(k / count) * TAU, ((k + 1) / count) * TAU];
    if (low(outer, a) && low(outer, b)) continue;
    for (const [p, q, np, nq] of section) {
      const middle = way([np[0] + nq[0], np[1] + nq[1]], (a + b) / 2);
      quad(into, [at(p, a), at(p, b), at(q, b), at(q, a)], middle, undefined, [way(np, a), way(np, b), way(nq, b), way(nq, a)]);
    }
  }
  if (bulbs) for (const a of lamps) cube(bulbs, point(r + 0.01, a, 0), [0.07, 0.07, deep * 0.6]);
}

// A bank of padded leather rolls on a flat face: `origin` its lower left corner, `right` and `up`
// unit directions across and up the face, `wide` and `high` its size, `count` rolls stacked up it,
// each bulging `bulge` out along `out`. Gathered into `into`.
export function rolls(into, origin, right, up, wide, high, count, out, bulge = 0.05) {
  const pitch = high / count;
  const at = (u, v, w) => [0, 1, 2].map((d) => origin[d] + right[d] * u + up[d] * v + out[d] * w);
  // Half round from crease to crease, in even turns.
  const turns = Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI);
  const steps = turns.map((t) => (1 - Math.cos(t)) / 2);
  const lift = turns.map((t) => Math.max(0.004, Math.sin(t)));
  const normals = turns.map((t) => unit(out.map((v, d) => v * (pitch / 2) * Math.sin(t) - up[d] * bulge * Math.cos(t))));
  for (let i = 0; i < count; i += 1) {
    const v0 = i * pitch;
    for (let k = 0; k < steps.length - 1; k += 1) {
      const [a, b] = [v0 + pitch * steps[k], v0 + pitch * steps[k + 1]];
      const [wa, wb] = [bulge * lift[k], bulge * lift[k + 1]];
      const [na, nb] = [normals[k], normals[k + 1]];
      quad(into, [at(0, a, wa), at(wide, a, wa), at(wide, b, wb), at(0, b, wb)], out, undefined, [na, na, nb, nb]);
    }
  }
}

// A small square lamp in a ceiling: middle [x, y, z], side `s`, facing down. Into `into`.
export const squareLamp = (into, [x, y, z], s = 0.16) => quad(into, [[x - s / 2, y, z - s / 2], [x + s / 2, y, z - s / 2], [x + s / 2, y, z + s / 2], [x - s / 2, y, z + s / 2]], [0, -1, 0]);

// The white grille of a round window, as on the drums' end faces (frame 32): a white disc crossed by
// a dark grid of bars and rings. Drawn on canvas.
export function grilleFace(pen, w, h) {
  const r = Math.min(w, h) / 2;
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#F2F4F6';
  dot(pen, w / 2, h / 2, r * 0.98);
  pen.strokeStyle = '#3A3E44';
  pen.lineWidth = r * 0.06;
  for (const k of [0.38, 0.72]) {
    pen.beginPath();
    pen.arc(w / 2, h / 2, r * k, 0, TAU);
    pen.stroke();
  }
  for (let i = -3; i <= 3; i += 1) {
    const d = (i / 3.6) * r;
    const reach = Math.sqrt(Math.max(0, r * r - d * d)) * 0.98;
    pen.beginPath();
    pen.moveTo(w / 2 + d, h / 2 - reach);
    pen.lineTo(w / 2 + d, h / 2 + reach);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(w / 2 - r, h / 2);
  pen.lineTo(w / 2 + r, h / 2);
  pen.stroke();
}

// The outline of the blue hexagonal door (frame 36), standing on the floor: `w` its half-width,
// `high` its height, its upper corners cut `cx` across and `cy` down. [x, y] points round it from the
// floor, its middle at x = 0.
export const hexagon = (w, high, cx = w * 0.45, cy = high * 0.16) => [[-w, 0], [w, 0], [w, high - cy], [w - cx, high], [-w + cx, high], [-w, high - cy]];

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
