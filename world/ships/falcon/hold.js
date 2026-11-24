// The main hold, inside the ring corridor to port (plan.js, HOLD), as the films' set has it
// (frames 25 to 31): a dim wedge of a room walled in moulded pads over a machinery dado, its way
// in a round arch of padded cushions with five green lamps under its crown and ribbed hoses
// looping over it; the round dejarik table on its drum pedestal, its chequered ring board lit
// from below, and the curved couch with its sculpted grey back wrapped round it in an alcove,
// a control strip and two white tube lamps over the couch's back and a soffit of downlights over
// that; a padded bench on the inner wall with the practice helmet on it; shelves of white sacks,
// barrels, crates and coils of hose on the inner wall aft under three strip lamps; the green
// screened console by the outer wall aft of the doorway; the engineering station's black lamp
// panel with its round scope set into a bay on the aft bulkhead, with a desk and a high-backed
// chair; raised grating plates over a dark sub-floor at the aft end; crates and dull drums
// stowed in the forward corner by the inner wall, the silver ribbed crate by the outer wall; and
// the training remote darting about the middle of the floor.
//
// What works: the dejarik table plays a game against the ship by pointing and clicking, its
// pieces small holographic monsters; the remote fires a harmless bolt at the owner when clicked
// or come near; the helmet is put on to train blind against the remote with its blast shield
// down; the couch and the station's chair are sat in; the station's screen shows the space's
// sessions. While a session waits on the owner the station's lamps flash red, its row on the
// screen blinks and the red lamp on the ceiling by the doorway pulses.
//
// Everything is in the room's coordinates (plan.js). Static parts are merged into one mesh for
// each material, so the room costs few draw calls. The areas and the doorway are plan.js's
// (AREAS.hold, DOORWAYS.hold); falcon.js hands them to this file.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   build({ zones, mats, parts })   builds into zones.hold and returns what idle moves
//   controls                        the controls in it
//   idle(t, own, drive, all)        every frame aboard
import { bin, block, fiveLamps, hash, lampFlicker, padHoop, ribbedHose, soilAtFloor, surfaces } from './kit.js';
import { THREE, std, basic, canvasTex, glow, text, fitFont } from '../../../storyboard/rig.js';
import { HOLD, STATION_CHAIR, COUCH_SEAT, RING } from './plan.js';

const TAU = Math.PI * 2;
const { a0: A0, a1: A1, rIn: R_IN, rOut: R_OUT, high: HIGH, door: DOOR, doorHalf: DOOR_HALF, doorHigh: DOOR_HIGH } = HOLD;
const TABLE_AT = HOLD.table.at;                     // the dejarik table's middle
const TABLE_FACE = HOLD.table.face;                 // the couch is wrapped round the table on this side, as a bearing about it
const COUCH = HOLD.couch;                           // the couch's sweep and radii from the table's middle
const BENCH = HOLD.bench;
const SHELVES = HOLD.shelves;
const DADO = 1.05;                                  // the machinery dado's top
const HOOP = { thick: 0.2, deep: 0.3, count: 15 };  // the padded arch's cushions round the doorway
const BAND = DOOR_HALF + HOOP.thick + 0.04;         // the middle of the dark frame round the arch
const HOOP_OUT = BAND + 0.05;                       // half the arch's width over its frame
const DOOR_SPAN = HOOP_OUT / R_OUT;                 // the outer wall's gap for it, as an angle
const SPRING = DOOR_HIGH - DOOR_HALF;               // where the opening's sides give way to its round top
const GRATE_FROM = 1.86;                            // the grating deck runs from this bearing to the aft wall

// A point at a bearing round the saucer and a radius from its middle: [x, z].
const pt = (b, r) => [r * Math.sin(b), r * Math.cos(b)];
// The couch's ends, as bearings about the table, and the alcove's ends: where its curved wall
// meets the short bulkheads out to the outer wall, as bearings round the saucer and radii.
const C0 = TABLE_FACE - COUCH.half;
const C1 = TABLE_FACE + COUCH.half;
const ALCOVE = [C0 - 0.06, C1 + 0.06].map((a) => {
  const [x, z] = pt(a, COUCH.alcove);
  const at = [TABLE_AT[0] + x, TABLE_AT[1] + z];
  return { a, b: Math.atan2(at[0], at[1]), r: Math.hypot(at[0], at[1]) };
});

// The dejarik board: 25 cells, the middle (cell 0), a ring of twelve round it (cells 1 to 12) and
// a ring of twelve outside that (13 to 24), each ring counted round from bearing 0 about the
// table's middle. A piece steps from a cell to the cells beside it round its ring, or in and out
// across the rings; the middle touches all twelve of the inner ring.
const FACE = HOLD.table.r;                          // the board's radius
const RINGS = [0, 0.19, 0.36, 0.52];                // the radii the cells are bounded by, out to the rim of keys
const TOP = 0.772;                                  // the board's face over the deck
const cellAt = (c) => {
  if (c === 0) return [0, 0];
  const r = c <= 12 ? (RINGS[1] + RINGS[2]) / 2 : (RINGS[2] + RINGS[3]) / 2;
  const a = ((((c - 1) % 12) + 0.5) / 12) * TAU;
  return [r * Math.sin(a), r * Math.cos(a)];
};
const NEXT = Array.from({ length: 25 }, (_, c) => {
  if (c === 0) return Array.from({ length: 12 }, (_, i) => i + 1);
  const i = (c - 1) % 12;
  const base = c <= 12 ? 1 : 13;
  const round = [base + ((i + 1) % 12), base + ((i + 11) % 12)];
  return c <= 12 ? [...round, 0, 13 + i] : [...round, 1 + i];
});
// How many steps apart any two cells are, worked out once.
const STEPS = NEXT.map((_, from) => {
  const far = Array(25).fill(99);
  far[from] = 0;
  const queue = [from];
  while (queue.length) {
    const c = queue.shift();
    for (const n of NEXT[c]) if (far[n] > far[c] + 1) { far[n] = far[c] + 1; queue.push(n); }
  }
  return far;
});
// The four kinds of piece, alike on both sides: how many steps one goes, how hard it bites and
// how hard it is to take (a piece takes another only when its bite is at least the other's hide),
// and what it is worth to the ship's reckoning.
const KINDS = [
  { reach: 1, bite: 3, hide: 2, worth: 3, words: 'one step, takes any piece' },
  { reach: 2, bite: 1, hide: 1, worth: 2, words: 'two steps, takes only the light' },
  { reach: 1, bite: 2, hide: 3, worth: 4, words: 'one step, hard to take' },
  { reach: 2, bite: 2, hide: 1, worth: 2, words: 'two steps, cannot take the heavy' },
];
// The eight pieces, the game's monsters as the board projects them (27): the owner's four (blue
// bases) start on the outer ring by the couch, the ship's four (amber bases) across the board.
const PIECES = [
  { name: 'Kintan strider', kind: 0, side: 0, cell: 15, ink: '#8E9A3C' },
  { name: 'Ghhhk', kind: 1, side: 0, cell: 14, ink: '#6E8A3E' },
  { name: 'Houjix', kind: 2, side: 0, cell: 16, ink: '#A8903E' },
  { name: "K'lor'slug", kind: 3, side: 0, cell: 17, ink: '#6E4C74' },
  { name: 'Mantellian savrip', kind: 0, side: 1, cell: 21, ink: '#7A8A48' },
  { name: 'Grimtaash', kind: 1, side: 1, cell: 22, ink: '#5C4A66' },
  { name: "Ng'ok", kind: 2, side: 1, cell: 20, ink: '#9A8A42' },
  { name: 'Monnok', kind: 3, side: 1, cell: 23, ink: '#58703E' },
];
const SIDE_INK = ['#2C8FA8', '#B87428'];            // the lit base under each side's pieces
const ON_BOARD = TOP + 0.004;                       // the height a piece stands at on the board
const LONGEST = 80;                                 // moves in a game before it is settled on what is left
// How long a move takes, a plain one and a take, in seconds; and how long the ship thinks.
const STEP_TIME = 0.9;
const TAKE_TIME = 2.0;
const THINK = 0.8;
// The practice helmet worn: its blast shield is a dark shell round the eye with a thin slit at eye
// level, and the remote fires at its own pace while it is down.
const SHIELD = { r: 0.3, slit: 0.045 };             // the shell's radius, and half the slit's height as an angle
const BLIND = { gap: 2.1, more: 1.2, flight: 0.9, ward: 0.45, keep: 1.4 };  // seconds between bolts, and up to how many more; a bolt's flight; the share of it at the end in which a click turns it aside; and how near the remote comes
const REMOTE_AT = HOLD.remote;                      // where the training remote drifts about

///////////////
// Building blocks
///////////////

// Static parts, gathered by material and merged into one mesh each when the room is done.
function batch() {
  const lots = new Map();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const at = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // A frame to build in: a point and a yaw (and a pitch), as a matrix. Nest them with `inside`.
  const frame = (x, y, z, ry = 0, rx = 0, inside = null) => {
    euler.set(rx, ry, 0, 'YXZ');
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(euler), one);
    return inside ? inside.clone().multiply(m) : m;
  };
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, within = null, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    euler.set(rx, ry, rz, 'YXZ');
    matrix.compose(at.set(x, y, z), turn.setFromEuler(euler), one);
    if (within) matrix.premultiply(within);
    g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  // Plain colours (no texture, no glow, opaque) that shade alike are drawn as one mesh, each
  // part's colour carried in its vertices: the room's draw calls, which cost its frame rate.
  const plain = (m) => !m.map && !m.bumpMap && !m.emissiveMap && !m.alphaMap && !m.transparent && !m.vertexColors
    && (m.isMeshBasicMaterial || (m.isMeshStandardMaterial && m.emissive.getHex() === 0));
  // Roughness and metalness to the nearest of three steps, both faces drawn, and a flat-shaded
  // part's faces given their own normals, so that few sets remain.
  const step = (v, steps) => steps.reduce((best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best));
  const rough = (m) => step(m.roughness ?? 1, [0.45, 0.7, 0.95]);
  const metal = (m) => step(m.metalness ?? 0, [0, 0.3, 0.6]);
  const shading = (m) => [m.type, m.isMeshStandardMaterial ? rough(m) : '', m.isMeshStandardMaterial ? metal(m) : '', m.toneMapped, m.fog].join('|');
  function done(parent) {
    const groups = new Map();
    for (const [material, list] of lots) {
      const key = plain(material) ? shading(material) : material;
      if (!groups.has(key)) groups.set(key, { material, parts: [] });
      groups.get(key).parts.push([material, list]);
    }
    for (const [key, { material, parts }] of groups) {
      const tinted = typeof key === 'string';
      const count = parts.reduce((sum, [, list]) => list.reduce((n, g) => n + g.attributes.position.count, sum), 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      const color = tinted ? new Float32Array(count * 3) : null;
      let k = 0;
      for (const [own, list] of parts) {
        for (const g of list) {
          const n = g.attributes.position.count;
          if (color && own.flatShading) g.computeVertexNormals();
          position.set(g.attributes.position.array, k * 3);
          normal.set(g.attributes.normal.array, k * 3);
          if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
          if (color) for (let i = 0; i < n; i += 1) own.color.toArray(color, (k + i) * 3);
          k += n;
          g.dispose();
        }
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      let drawn = material;
      if (color) {
        merged.setAttribute('color', new THREE.BufferAttribute(color, 3));
        drawn = material.clone();
        drawn.color.set('#FFFFFF');
        drawn.vertexColors = true;
        drawn.side = THREE.DoubleSide;
        drawn.flatShading = false;
        if (drawn.isMeshStandardMaterial) [drawn.roughness, drawn.metalness] = [rough(material), metal(material)];
      } else if (material.vertexColors) soilAtFloor(merged);
      merged.computeBoundingSphere();
      parent.add(new THREE.Mesh(merged, drawn));
    }
    lots.clear();
  }
  return { add, done, frame };
}

// What kit.js's fittings put in a bin, as a geometry for the batch.
function fromBin(into) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  return g;
}

// A curved block round a middle [cx, cz]: between radii r0 and r1, bearings a0 to a1 and heights
// y0 to y1, in n steps round. `faces` picks which of its sides are made: top, bottom, inner,
// outer, ends. The inner and outer faces run u round the curve and v up it, a metre to one.
function arc(cx, cz, r0, r1, a0, a1, y0, y1, n, faces = 'top inner outer ends') {
  const position = [];
  const uv = [];
  const p = (r, a, y) => [cx + r * Math.sin(a), y, cz + r * Math.cos(a)];
  const quad = (a, b, c, d, ua, ub, va, vb) => {
    position.push(...a, ...b, ...c, ...a, ...c, ...d);
    uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
  };
  const step = (a1 - a0) / n;
  for (let i = 0; i < n; i += 1) {
    const [s, e] = [a0 + i * step, a0 + (i + 1) * step];
    const [us, ue] = [i * step, (i + 1) * step];
    if (faces.includes('top')) quad(p(r0, s, y1), p(r0, e, y1), p(r1, e, y1), p(r1, s, y1), us * r1, ue * r1, 0, r1 - r0);
    if (faces.includes('bottom')) quad(p(r0, s, y0), p(r1, s, y0), p(r1, e, y0), p(r0, e, y0), us * r1, ue * r1, 0, r1 - r0);
    if (faces.includes('inner')) quad(p(r0, e, y0), p(r0, s, y0), p(r0, s, y1), p(r0, e, y1), ue * r0, us * r0, y0, y1);
    if (faces.includes('outer')) quad(p(r1, s, y0), p(r1, e, y0), p(r1, e, y1), p(r1, s, y1), us * r1, ue * r1, y0, y1);
  }
  if (faces.includes('ends')) {
    quad(p(r0, a0, y0), p(r0, a0, y1), p(r1, a0, y1), p(r1, a0, y0), 0, 1, 0, 1);
    quad(p(r1, a1, y0), p(r1, a1, y1), p(r0, a1, y1), p(r0, a1, y0), 0, 1, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

// A flat wall standing along a bearing from radius r0 to r1, heights y0 to y1, u along it and v
// up it a metre to one.
function radial(b, r0, r1, y0, y1) {
  const g = new THREE.PlaneGeometry(r1 - r0, y1 - y0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, r0 + uv.getX(i) * (r1 - r0), y0 + uv.getY(i) * (y1 - y0));
  const [x, z] = pt(b, (r0 + r1) / 2);
  g.rotateY(b + Math.PI / 2);
  g.translate(x, (y0 + y1) / 2, z);
  return g;
}

// A shape turned about a middle [cx, cz] from bearing a0 to a1: `profile` is [radius, height]
// points, u runs round it from 0 to 1 and v along the profile from 0 to 1.
function turned(cx, cz, profile, a0, a1, n) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), n, a0, a1 - a0);
  g.translate(cx, 0, cz);
  return g;
}

// A texture that repeats every `w` by `h` metres, drawn once; `y0` is the height its bottom
// edge sits at on a wall whose v runs a metre to one.
function tile(px, py, draw, w = 1, h = w, y0 = 0) {
  const texture = canvasTex(px, py, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / w, 1 / h);
  texture.offset.set(0, -y0 / h);
  return texture;
}

// A lit panel: its drawing is both what it shows under the room's lamps and what glows of it,
// so its dark parts stay dark and its lamps and screens shine.
function panel(map, glowing = 0.9, o = {}) {
  return new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#FFFFFF', emissiveIntensity: glowing, roughness: o.rough ?? 0.55, metalness: 0.1, side: o.side ?? THREE.FrontSide });
}

///////////////
// What is painted on the set
///////////////

// The deck: dark grey plates with bolted seams, scuffed where feet go.
function deckPlates(pen, w, h) {
  pen.fillStyle = '#3E4144';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const shade = 70 + Math.round(hash(i * 7 + j * 3) * 12);
      pen.fillStyle = `rgb(${shade},${shade + 3},${shade + 5})`;
      pen.fillRect((i * w) / 4 + 3, (j * h) / 4 + 3, w / 4 - 6, h / 4 - 6);
      pen.fillStyle = '#25272A';
      for (const [u, v] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) pen.fillRect((i + u) * (w / 4) - 2, (j + v) * (h / 4) - 2, 4, 4);
    }
  }
  for (let i = 0; i < 400; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(28,29,31,0.25)' : 'rgba(150,154,158,0.18)';
    pen.fillRect(w * hash(i + 11), h * hash(i + 610), 1 + 7 * hash(i + 41), 1.5);
  }
}

// A grating plate (30): rows of slots punched through dark steel, staggered row by row.
function grating(pen, w, h) {
  pen.fillStyle = '#585B5F';
  pen.fillRect(0, 0, w, h);
  const rows = 10;
  const cols = 6;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols + 1; c += 1) {
      const x = ((c + (r % 2) * 0.5) * w) / cols - w * 0.06;
      const y = ((r + 0.5) * h) / rows - h * 0.025;
      pen.fillStyle = '#0D0E0F';
      pen.fillRect(x, y, w * 0.12, h * 0.05);
      pen.fillStyle = 'rgba(160,164,168,0.35)';
      pen.fillRect(x, y + h * 0.05, w * 0.12, 1.5);
    }
  }
  for (let i = 0; i < 160; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(30,31,33,0.3)' : 'rgba(170,174,178,0.2)';
    pen.fillRect(w * hash(i + 3), h * hash(i + 77), 1 + 6 * hash(i + 9), 1.2);
  }
}

// The machinery of the dado (25): grey boxes and panels, louvred vents, pipes and conduits, a few
// labels, between dark recesses.
function machinery(pen, w, h) {
  pen.fillStyle = '#26282B';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 30; i += 1) {
    const [x, y] = [hash(i * 1.7) * w, hash(i * 2.3) * h];
    const [bw, bh] = [w * (0.06 + hash(i * 3.1) * 0.22), h * (0.06 + hash(i * 4.7) * 0.3)];
    const shade = 56 + Math.round(hash(i * 5.3) * 60);
    pen.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
    pen.fillRect(x, y, bw, bh);
    pen.fillStyle = 'rgba(255,255,255,0.12)';
    pen.fillRect(x, y, bw, 2);
    pen.fillStyle = 'rgba(0,0,0,0.45)';
    pen.fillRect(x, y + bh - 3, bw, 3);
  }
  for (let i = 0; i < 7; i += 1) {
    const x = hash(i * 9.1) * w;
    const y = h * (0.2 + 0.5 * hash(i * 4.4));
    pen.fillStyle = '#18191B';
    pen.fillRect(x, y, w * 0.09, h * 0.22);
    pen.fillStyle = '#4E5256';
    for (let k = 0; k < 6; k += 1) pen.fillRect(x + 3, y + 4 + k * h * 0.034, w * 0.09 - 6, h * 0.014);
  }
  for (let i = 0; i < 5; i += 1) {
    const x = w * (0.08 + i * 0.2 + 0.05 * hash(i + 2));
    const g = pen.createLinearGradient(x, 0, x + 10, 0);
    g.addColorStop(0, '#3E4246');
    g.addColorStop(0.5, '#8A8F94');
    g.addColorStop(1, '#2E3134');
    pen.fillStyle = g;
    pen.fillRect(x, 0, 10, h);
  }
  pen.fillStyle = '#A8862E';
  pen.fillRect(w * 0.62, h * 0.12, w * 0.07, h * 0.04);
  pen.fillStyle = '#8E2E22';
  pen.fillRect(w * 0.18, h * 0.7, w * 0.04, h * 0.05);
}

// The ceiling: dark panels between seams, a few grilles.
function ceilingPanels(pen, w, h) {
  pen.fillStyle = '#26282B';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      const shade = 40 + Math.round(hash(i * 5 + j) * 14);
      pen.fillStyle = `rgb(${shade},${shade + 2},${shade + 4})`;
      pen.fillRect((i * w) / 3 + 3, (j * h) / 3 + 3, w / 3 - 6, h / 3 - 6);
    }
  }
  pen.fillStyle = '#141516';
  for (let k = 0; k < 8; k += 1) pen.fillRect(w * 0.38, h * 0.4 + k * 8, w * 0.24, 4);
}

// The couch's sculpted back (26): grey moulding in panels a little under half a metre wide, each
// a pointed oval standing in the middle between two half-lenses, a teardrop over it, all raised
// with a dark groove round them.
function sculpt(pen, w, h) {
  pen.fillStyle = '#5E5C57';
  pen.fillRect(0, 0, w, h);
  // A raised form: lit from above, a deep groove round it and a pale edge just inside that.
  const raise = (path, light = '#A9A69F', low = '#77756F') => {
    pen.beginPath();
    path();
    const g = pen.createLinearGradient(0, 0, w * 0.25, h);
    g.addColorStop(0, light);
    g.addColorStop(1, low);
    pen.fillStyle = g;
    pen.fill();
    pen.lineWidth = 12;
    pen.strokeStyle = 'rgba(26,25,23,0.9)';
    pen.stroke();
    pen.lineWidth = 3;
    pen.strokeStyle = 'rgba(214,210,200,0.6)';
    pen.stroke();
  };
  // A tall pointed arch standing in the middle, a lozenge in it, and half a rounded lobe at each
  // side, which meets the next panel's to make a whole one.
  raise(() => {
    pen.moveTo(w * 0.5, h * 0.06);
    pen.bezierCurveTo(w * 0.84, h * 0.28, w * 0.82, h * 0.72, w * 0.66, h * 0.95);
    pen.lineTo(w * 0.34, h * 0.95);
    pen.bezierCurveTo(w * 0.18, h * 0.72, w * 0.16, h * 0.28, w * 0.5, h * 0.06);
  });
  raise(() => {
    pen.moveTo(w * 0.5, h * 0.36);
    pen.quadraticCurveTo(w * 0.66, h * 0.58, w * 0.5, h * 0.82);
    pen.quadraticCurveTo(w * 0.34, h * 0.58, w * 0.5, h * 0.36);
  }, '#8E8B84', '#66645F');
  for (const x of [0, w]) raise(() => pen.ellipse(x, h * 0.52, w * 0.12, h * 0.34, 0, 0, TAU), '#9C9992', '#6E6C66');
  for (let i = 0; i < 300; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(40,38,34,0.12)' : 'rgba(230,226,216,0.1)';
    pen.fillRect(w * hash(i + 21), h * hash(i + 300), 2 + 4 * hash(i + 5), 2);
  }
}

// The couch's seat: grey cushions half a metre wide, rolled at their seams.
function seatCushions(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#55534E');
  g.addColorStop(0.06, '#8E8B84');
  g.addColorStop(0.5, '#9C9991');
  g.addColorStop(0.94, '#8E8B84');
  g.addColorStop(1, '#55534E');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
}

// The control strip over the couch's back (26): grey plates of switches and small lamps, a
// louvred vent, a black box of keys.
function controlStrip(pen, w, h) {
  pen.fillStyle = '#2A2C2F';
  pen.fillRect(0, 0, w, h);
  const plates = [[0.01, 0.2], [0.22, 0.2], [0.43, 0.16], [0.6, 0.2], [0.81, 0.18]];
  plates.forEach(([x, wide], i) => {
    pen.fillStyle = i === 2 ? '#141516' : '#45484C';
    pen.fillRect(x * w, h * 0.12, wide * w, h * 0.76);
    if (i === 2) {
      pen.fillStyle = '#3C3F43';
      for (let k = 0; k < 7; k += 1) pen.fillRect(x * w + 4, h * (0.18 + k * 0.095), wide * w - 8, h * 0.05);
      return;
    }
    for (let k = 0; k < 8; k += 1) {
      const kx = x * w + 8 + (k % 4) * ((wide * w - 16) / 4);
      const ky = h * (0.25 + Math.floor(k / 4) * 0.3);
      const lit = hash(i * 13 + k) < 0.4;
      pen.fillStyle = lit ? ['#FF4A3A', '#F2F2EA', '#FFB040', '#7AC8FF'][Math.floor(hash(i + k * 3) * 4)] : '#1E2022';
      pen.fillRect(kx, ky, 12, 10);
    }
    pen.fillStyle = '#C8CCD0';
    pen.fillRect(x * w + 8, h * 0.78, wide * w * 0.5, 3);
  });
}

// The green-screened console (25): a black face with big square keys in white, pale blue, blue
// and red to the left, and two green screens to the right with their traces and lines of text.
function consoleFace(pen, w, h) {
  pen.fillStyle = '#0B0C0D';
  pen.fillRect(0, 0, w, h);
  const inks = ['#F0F0EA', '#9CC8F0', '#2A50C8', '#D8342A', '#F0F0EA', '#6A6E72'];
  for (let r = 0; r < 3; r += 1) {
    for (let c = 0; c < 6; c += 1) {
      const k = r * 6 + c;
      pen.fillStyle = inks[Math.floor(hash(k * 2.7) * inks.length)];
      pen.fillRect(w * (0.03 + c * 0.068), h * (0.14 + r * 0.27), w * 0.052, h * 0.19);
    }
  }
  for (const [x0, x1] of [[0.47, 0.72], [0.74, 0.98]]) {
    pen.fillStyle = '#1A1C1E';
    pen.fillRect(w * x0, h * 0.06, w * (x1 - x0), h * 0.88);
    const [sx, sy, sw, sh] = [w * x0 + 10, h * 0.12, w * (x1 - x0) - 20, h * 0.76];
    const g = pen.createRadialGradient(sx + sw / 2, sy + sh / 2, 4, sx + sw / 2, sy + sh / 2, sw * 0.7);
    g.addColorStop(0, '#2EC85A');
    g.addColorStop(1, '#0E5A24');
    pen.fillStyle = g;
    pen.fillRect(sx, sy, sw, sh);
    pen.fillStyle = 'rgba(0,30,8,0.35)';
    for (let y = sy; y < sy + sh; y += 4) pen.fillRect(sx, y, sw, 1);
    pen.strokeStyle = '#B8FFC8';
    pen.lineWidth = 2;
    for (let k = 1; k < 4; k += 1) {
      pen.beginPath();
      pen.moveTo(sx + (sw * k) / 4, sy);
      pen.lineTo(sx + (sw * k) / 4, sy + sh);
      pen.stroke();
    }
    pen.fillStyle = '#D8FFE0';
    for (let k = 0; k < 6; k += 1) pen.fillRect(sx + 8, sy + 10 + k * (sh / 7), sw * (0.25 + 0.5 * hash(k + x0 * 9)), 4);
  }
}

// The engineering station's panel (31): black, lined in thin tan, with rows of white, orange and
// purple lamps, purple and white squares, two round lamps, a white strip of dials, a recess for
// the screen of sessions and a place for the round scope. The canvas is 2 m by 0.94 m.
const STATION = { w: 2.0, h: 0.94, screen: [540, 150, 320, 220], scope: [800, 170] };  // the panel, and the screen's and the scope's places on its canvas, in pixels
function stationPanel(pen, w, h) {
  pen.fillStyle = '#08090B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#A88C5E';
  pen.lineWidth = 2;
  const boxes = [[14, 14, 360, h - 28], [150, 70, 222, 150], [150, 300, 222, 150], [380, 14, 330, h - 28], [720, 14, 290, h - 28], [870, 70, 120, 300]];
  for (const [x, y, bw, bh] of boxes) pen.strokeRect(x, y, bw, bh);
  // Two round lamps up the left and a column of squares.
  for (const [x, y, ink] of [[50, 50, '#E8624A'], [104, 50, '#E8846A']]) {
    const g = pen.createRadialGradient(x, y, 2, x, y, 20);
    g.addColorStop(0, '#FFD8C8');
    g.addColorStop(1, ink);
    pen.fillStyle = g;
    pen.beginPath();
    pen.arc(x, y, 20, 0, TAU);
    pen.fill();
  }
  for (let k = 0; k < 9; k += 1) {
    pen.fillStyle = k % 3 === 0 ? '#8A5CE8' : '#E8E8E4';
    pen.fillRect(100, 96 + k * 36, 26, 28);
  }
  // Rows of lamps.
  const dots = (x0, x1, y, seed) => {
    for (let x = x0; x < x1; x += 13) {
      const k = hash(seed + x * 0.37);
      if (k < 0.25) continue;
      pen.fillStyle = k < 0.55 ? '#FFB070' : k < 0.8 ? '#F4F4EE' : '#9A7CFF';
      pen.beginPath();
      pen.arc(x, y, 3.5, 0, TAU);
      pen.fill();
    }
  };
  dots(162, 362, 100, 1);
  dots(162, 362, 190, 2);
  for (let x = 170; x < 362; x += 30) {
    pen.strokeStyle = '#3A3C40';
    pen.beginPath();
    pen.arc(x, 145, 8, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = '#E4E4DE';
  pen.fillRect(150, 236, 222, 48);
  pen.strokeStyle = '#4A4A46';
  for (let x = 176; x < 372; x += 52) {
    pen.beginPath();
    pen.arc(x, 260, 10, 0, TAU);
    pen.stroke();
  }
  for (let r = 0; r < 4; r += 1) dots(162, 362, 322 + r * 34, 10 + r);
  // Under the screen: two round white lamps and rows of lamps.
  for (const x of [420, 460]) {
    pen.fillStyle = '#DDE8F4';
    pen.beginPath();
    pen.arc(x, 300, 15, 0, TAU);
    pen.fill();
  }
  for (let r = 0; r < 3; r += 1) dots(400, 700, 350 + r * 34, 20 + r);
  // The right: squares down the side of the scope, and a row of lamps under it.
  for (let k = 0; k < 8; k += 1) {
    pen.fillStyle = k % 2 ? '#8A5CE8' : '#E8E8E4';
    pen.fillRect(k % 3 === 2 ? 948 : 910, 84 + k * 34, 26, 26);
  }
  for (let r = 0; r < 2; r += 1) dots(740, 860, 380 + r * 34, 30 + r);
  for (let k = 0; k < 4; k += 1) {
    pen.fillStyle = k % 2 ? '#E8E8E4' : '#8A5CE8';
    pen.fillRect(760 + k * 30, 300, 24, 24);
  }
  // The recess the screen of sessions is set in.
  const [sx, sy, sw, sh] = STATION.screen;
  pen.fillStyle = '#1C1E21';
  pen.fillRect(sx - sw / 2 - 10, sy - sh / 2 - 10, sw + 20, sh + 20);
}

// The dark upper bay over the station: three tall rounded panels.
function upperBay(pen, w, h) {
  pen.fillStyle = '#1C1D20';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 4; k += 1) {
    pen.fillStyle = k === 3 ? '#26282B' : '#303236';
    const x = w * (0.32 + k * 0.17);
    pen.fillRect(x, h * 0.08, w * 0.15, h * 0.84);
    pen.fillStyle = 'rgba(255,255,255,0.08)';
    pen.fillRect(x, h * 0.08, w * 0.15, 3);
  }
}

// The barrels' staves (26, 29): pale grey wood, dark joins, rust run down from the hoops.
function staves(pen, w, h) {
  pen.fillStyle = '#7E7C76';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 16; k += 1) {
    const shade = 128 + Math.round(hash(k + 4) * 26);
    pen.fillStyle = `rgb(${shade},${shade - 3},${shade - 10})`;
    pen.fillRect((k * w) / 16 + 2, 0, w / 16 - 4, h);
  }
  for (let k = 0; k < 12; k += 1) {
    const x = w * hash(k + 40);
    const g = pen.createLinearGradient(0, h * 0.2, 0, h * (0.5 + 0.4 * hash(k)));
    g.addColorStop(0, 'rgba(110,72,40,0.35)');
    g.addColorStop(1, 'rgba(110,72,40,0)');
    pen.fillStyle = g;
    pen.fillRect(x, h * 0.2, 3 + 5 * hash(k + 3), h * 0.7);
  }
}

// The panel of switches and lamps on the engineering station's desk.
function switches(pen, w, h) {
  pen.fillStyle = '#1E2023';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 3; i += 1) {
    pen.fillStyle = '#2E3236';
    pen.fillRect(8 + (i * w) / 3, 8, w / 3 - 16, h - 16);
  }
  const colours = ['#FF5A3A', '#FFB23A', '#9A7CFF', '#F2EEDC'];
  for (let i = 0; i < 60; i += 1) {
    const x = 18 + (i % 15) * ((w - 36) / 15);
    const y = 18 + Math.floor(i / 15) * ((h - 36) / 4);
    if (hash(i * 2.1) < 0.45) {
      pen.fillStyle = colours[Math.floor(hash(i * 3.3) * colours.length)];
      pen.fillRect(x, y, 10, 7);
    } else {
      pen.fillStyle = '#BFC3C8';
      pen.fillRect(x + 3, y - 2, 4, 12);
      pen.fillStyle = '#0E0F10';
      pen.fillRect(x, y + 8, 10, 3);
    }
  }
}

// The dejarik board as the game stands: grey cells in rings round the middle, pale and dark by
// turns (26), each lit from below so it glows at its heart, the rim of small keys round them lit
// in the colour of whoever is to move (or of how the game ended), and over the cells the owner's
// chosen piece, where it can go, and the last move made. The canvas lies on the table with x
// across it and z down it, as the room's are.
const KEY_INK = { win: '#7CFF9A', loss: '#FF5A4A', drawn: '#F2EEDC' };
function paintBoard(pen, w, h, game) {
  const c = w / 2;
  const scale = c / FACE;
  const P = (r, a) => [c + r * scale * Math.sin(a), c + r * scale * Math.cos(a)];
  const sector = (r0, r1, a0, a1) => {
    pen.beginPath();
    for (let k = 0; k <= 8; k += 1) pen.lineTo(...P(r1, a0 + ((a1 - a0) * k) / 8));
    for (let k = 8; k >= 0; k -= 1) pen.lineTo(...P(r0, a0 + ((a1 - a0) * k) / 8));
    pen.closePath();
  };
  const cellPath = (cell) => {
    if (cell === 0) {
      pen.beginPath();
      pen.arc(c, c, RINGS[1] * scale, 0, TAU);
      return;
    }
    const i = (cell - 1) % 12;
    const [r0, r1] = cell <= 12 ? [RINGS[1], RINGS[2]] : [RINGS[2], RINGS[3]];
    sector(r0, r1, (i / 12) * TAU, ((i + 1) / 12) * TAU);
  };
  pen.fillStyle = '#060708';
  pen.fillRect(0, 0, w, h);
  // The cells, each with its light from below.
  for (let cell = 0; cell < 25; cell += 1) {
    const pale = cell === 0 ? false : ((cell - 1) % 12 + (cell <= 12 ? 1 : 0)) % 2 === 0;
    const [x, y] = cellAt(cell).map((v) => c + v * scale);
    const lit = pen.createRadialGradient(x, y, 0, x, y, (cell === 0 ? RINGS[1] : 0.13) * scale);
    lit.addColorStop(0, pale ? '#5E6862' : '#343C42');
    lit.addColorStop(0.6, pale ? '#46504C' : '#22282C');
    lit.addColorStop(1, pale ? '#323A38' : '#121518');
    cellPath(cell);
    pen.fillStyle = lit;
    pen.fill();
  }
  // The lines between the cells.
  pen.strokeStyle = '#08090A';
  pen.lineWidth = 4;
  for (let cell = 0; cell < 25; cell += 1) {
    cellPath(cell);
    pen.stroke();
  }
  // The rim and its keys.
  pen.beginPath();
  pen.arc(c, c, FACE * scale, 0, TAU);
  pen.arc(c, c, RINGS[3] * scale + 2, 0, TAU, true);
  pen.fillStyle = '#1C1F22';
  pen.fill();
  const ink = game.result ? KEY_INK[game.result] : SIDE_INK[game.phase === 'yours' || game.moving?.side === 0 ? 0 : 1];
  for (let i = 0; i < 24; i += 1) {
    const [x, y] = P((RINGS[3] + FACE) / 2, ((i + 0.5) / 24) * TAU);
    pen.fillStyle = i % 2 && !game.result ? '#3A3F44' : ink;
    pen.fillRect(x - 6, y - 6, 12, 12);
  }
  // The last move, in the mover's colour: where it came from and where it went.
  if (game.last) {
    pen.lineWidth = 5;
    pen.strokeStyle = SIDE_INK[game.last.side];
    for (const cell of [game.last.from, game.last.to]) {
      cellPath(cell);
      pen.stroke();
    }
  }
  // The owner's chosen piece, and the cells it can go to: green for a step, red for a take.
  if (game.selected >= 0) {
    cellPath(game.pieces[game.selected].cell);
    pen.fillStyle = 'rgba(56, 216, 255, 0.55)';
    pen.fill();
    for (const move of game.legal) {
      const [x, y] = cellAt(move.to).map((v) => c + v * scale);
      cellPath(move.to);
      pen.lineWidth = 6;
      pen.strokeStyle = move.take >= 0 ? '#FF5A4A' : '#7CFF9A';
      pen.stroke();
      pen.beginPath();
      pen.arc(x, y, 9, 0, TAU);
      pen.fillStyle = move.take >= 0 ? '#FF5A4A' : '#7CFF9A';
      pen.fill();
    }
  }
}

// The banner over the table when a game ends.
function paintBanner(pen, w, h, result) {
  pen.clearRect(0, 0, w, h);
  if (!result) return;
  const words = { win: 'YOU WIN', loss: 'THE SHIP WINS', drawn: 'A DRAWN GAME' }[result];
  const ink = KEY_INK[result];
  pen.fillStyle = 'rgba(4, 10, 14, 0.55)';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = ink;
  pen.lineWidth = 4;
  pen.strokeRect(4, 4, w - 8, h - 8);
  pen.font = fitFont(pen, words, w - 40, 64, '"Courier New", monospace', 700);
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.fillText(words, w / 2, h * 0.58);
  text(pen, 'Click the board for a new game', w / 2, h * 0.86, { font: '700 18px "Courier New", monospace', color: '#CFEFD8', align: 'center' });
  pen.textAlign = 'left';
}

const STATUS_INK = { blocked: '#FF5A4A', working: '#FFB23A', done: '#7CFF9A', idle: '#A9B2A0' };
const STATUS_WORD = { blocked: 'NEEDS YOU', working: 'WORKING', done: 'FINISHED', idle: 'STANDING BY' };

// The station's screen: the space's sessions, one to a row, or the empty ship's line.
function paintSessions(pen, w, h, sessions, empty, blink = false) {
  pen.fillStyle = '#050A07';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120,255,160,0.05)';
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 1);
  pen.strokeStyle = '#2E6B44';
  pen.lineWidth = 3;
  pen.strokeRect(6, 6, w - 12, h - 12);
  pen.font = fitFont(pen, 'SESSIONS ABOARD', w - 44, 26, '"Courier New", monospace', 700, 2);
  pen.letterSpacing = '2px';
  pen.fillStyle = '#FFB23A';
  pen.fillText('SESSIONS ABOARD', 22, 44);
  pen.letterSpacing = '0px';
  pen.fillStyle = '#2E6B44';
  pen.fillRect(22, 56, w - 44, 2);
  if (empty || !sessions.length) {
    const line = empty ? 'No space yet: press Shift N' : 'No sessions';
    pen.font = fitFont(pen, line, w - 60, 30, '"Courier New", monospace', 700);
    pen.fillStyle = '#7CFF9A';
    pen.textAlign = 'center';
    pen.fillText(line, w / 2, h / 2 + 20);
    pen.textAlign = 'left';
    return;
  }
  // Each session's name alone on a line across the whole screen, its state under it; the rows
  // share the screen's height between however many there are. A waiting row blinks while `blink`.
  const rows = Math.min(sessions.length, 5);
  const tall = Math.min(110, (h - 76) / rows);
  const size = Math.max(18, Math.min(34, Math.round(tall * 0.42)));
  sessions.slice(0, rows).forEach((entry, i) => {
    const top = 70 + i * tall;
    const ink = STATUS_INK[entry.status] ?? '#A9B2A0';
    const hidden = blink && entry.status === 'blocked';
    pen.fillStyle = hidden ? '#3A0E0A' : ink;
    pen.fillRect(24, top + tall * 0.12, 8, tall * 0.76);
    if (hidden) return;
    const name = `${i + 1} ${entry.name}`;
    pen.font = fitFont(pen, name, w - 70, size, '"Courier New", monospace', 700);
    pen.fillStyle = '#CFEFD8';
    pen.textAlign = 'left';
    pen.fillText(name, 44, top + tall * 0.5);
    const word = STATUS_WORD[entry.status] ?? String(entry.status ?? '').toUpperCase();
    pen.font = fitFont(pen, word, w - 70, Math.round(size * 0.65), '"Courier New", monospace', 700);
    pen.fillStyle = ink;
    pen.fillText(word, 44, top + tall * 0.5 + Math.round(size * 0.9));
  });
  if (sessions.length > rows) text(pen, `+${sessions.length - rows} more`, w - 24, h - 14, { font: '700 16px "Courier New", monospace', color: '#7CFF9A', align: 'right' });
}

// The remote's shell: pale grey metal, dimpled all over in rows.
function dimples(pen, w, h) {
  pen.fillStyle = '#A9ACB0';
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 16; col += 1) {
      const [x, y] = [(col + (row % 2) * 0.5) * (w / 16), (row + 0.5) * (h / 8)];
      pen.fillStyle = '#7E8185';
      pen.beginPath();
      pen.arc(x, y, 4, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#C9CCD0';
      pen.beginPath();
      pen.arc(x + 1, y + 1.5, 2, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

///////////////
// The hologram pieces
///////////////

// The game's monsters (27), each built of a few rounded shapes in a colour of its own and stood
// on a lit base in its side's colour. Sizes are in metres: each is about a tenth of a metre
// across and up to fifteen centimetres tall, to stand inside one cell, and faces along -z.
function creature(index) {
  const shapes = [];
  const part = (geometry, x, y, z, sx, sy, sz, rx = 0, rz = 0, ry = 0) => {
    const g = geometry.toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    shapes.push(g);
  };
  const blob = new THREE.SphereGeometry(1, 7, 5);
  const limb = new THREE.CylinderGeometry(0.6, 1, 1, 5);
  const horn = new THREE.ConeGeometry(1, 1, 5);
  const slab = new THREE.BoxGeometry(1, 1, 1);
  if (index === 0) {
    // Kintan strider: a hulking biped, a great hunched back and shoulders, a small head carried
    // low in front, long heavy arms ending in fists, thick bent legs and a short tail.
    part(blob, 0, 0.088, 0.004, 0.036, 0.04, 0.03, 0.35);
    part(blob, 0, 0.118, 0.008, 0.046, 0.022, 0.032);
    part(blob, 0, 0.104, -0.036, 0.012, 0.012, 0.014);
    for (const s of [-1, 1]) {
      part(limb, s * 0.046, 0.082, -0.012, 0.013, 0.055, 0.013, 0.2, s * 0.15);
      part(blob, s * 0.052, 0.048, -0.022, 0.016, 0.016, 0.016);
      part(limb, s * 0.018, 0.03, 0.01, 0.013, 0.06, 0.013, -0.25);
      part(blob, s * 0.02, 0.006, -0.002, 0.014, 0.006, 0.018);
    }
    part(horn, 0, 0.05, 0.04, 0.01, 0.045, 0.01, 1.9);
  } else if (index === 1) {
    // Ghhhk: a low beast under a humped, ribbed shell, its head thrust forward and down, splayed
    // legs along its sides.
    part(blob, 0, 0.05, 0.006, 0.042, 0.03, 0.044);
    for (let k = 0; k < 4; k += 1) part(slab, 0, 0.074 + 0.004 * Math.sin(k), -0.02 + k * 0.016, 0.07, 0.006, 0.006);
    part(blob, 0, 0.038, -0.046, 0.017, 0.013, 0.018);
    part(horn, 0, 0.03, -0.066, 0.006, 0.02, 0.006, -Math.PI / 2);
    for (const s of [-1, 1]) {
      for (const z of [-0.026, 0.004, 0.032]) part(limb, s * 0.046, 0.022, z, 0.004, 0.046, 0.004, 0, s * 0.8);
    }
  } else if (index === 2) {
    // Houjix: squat and broad, a wide jawed head on a short neck, short thick limbs.
    part(blob, 0, 0.05, 0.004, 0.04, 0.042, 0.036);
    part(blob, 0, 0.082, -0.03, 0.03, 0.018, 0.022);
    part(slab, 0, 0.066, -0.044, 0.044, 0.008, 0.024, 0.25);
    for (const s of [-1, 1]) {
      part(limb, s * 0.028, 0.016, 0.01, 0.012, 0.032, 0.012);
      part(limb, s * 0.044, 0.05, -0.02, 0.01, 0.04, 0.01, 0.5, s * 0.5);
      part(horn, s * 0.022, 0.1, -0.03, 0.005, 0.022, 0.005, 0, s * -0.4);
    }
  } else if (index === 3) {
    // K'lor'slug: a segmented slug reared up and curling back, two small arms, a head with two
    // mandibles, its tail curled on the board.
    const curl = [[0, 0.014, 0.03, 0.02], [0, 0.03, 0.012, 0.019], [0, 0.052, 0, 0.017], [0, 0.076, -0.006, 0.016], [0, 0.1, -0.004, 0.015], [0, 0.12, 0.008, 0.014]];
    for (const [x, y, z, r] of curl) part(blob, x, y, z, r, r * 0.8, r);
    part(blob, 0, 0.136, 0.0, 0.016, 0.014, 0.018);
    part(blob, 0, 0.01, 0.052, 0.014, 0.009, 0.014);
    for (const s of [-1, 1]) {
      part(horn, s * 0.008, 0.132, -0.018, 0.004, 0.018, 0.004, -1.3, s * 0.3);
      part(limb, s * 0.018, 0.084, -0.016, 0.003, 0.028, 0.003, -0.8, s * 0.5);
    }
  } else if (index === 4) {
    // Mantellian savrip: hunched forward, long arms reaching down to its knuckles, a long snouted
    // head low on its shoulders, short bent legs.
    part(blob, 0, 0.088, 0.006, 0.03, 0.034, 0.036, 0.7);
    part(blob, 0, 0.11, -0.03, 0.014, 0.014, 0.03);
    part(blob, 0, 0.12, 0.012, 0.024, 0.016, 0.02);
    for (const s of [-1, 1]) {
      part(limb, s * 0.036, 0.06, -0.03, 0.007, 0.09, 0.007, 0.35, s * 0.1);
      part(blob, s * 0.038, 0.012, -0.046, 0.01, 0.008, 0.012);
      part(limb, s * 0.016, 0.03, 0.024, 0.009, 0.06, 0.009, -0.4);
    }
  } else if (index === 5) {
    // Grimtaash: a bony creature, a thin spine and ribcage, a spiked skull, long thin limbs, one
    // arm raised.
    part(limb, 0, 0.085, 0, 0.006, 0.07, 0.006);
    part(blob, 0, 0.1, 0, 0.018, 0.022, 0.012);
    part(blob, 0, 0.142, -0.004, 0.012, 0.012, 0.012);
    for (const [x, z] of [[0, 0], [-0.01, 0.006], [0.01, 0.006]]) part(horn, x, 0.16, z, 0.003, 0.02, 0.003);
    for (const s of [-1, 1]) {
      part(limb, s * 0.012, 0.03, 0, 0.004, 0.065, 0.004, 0, s * 0.18);
      part(limb, s * 0.026, s > 0 ? 0.14 : 0.075, -0.006, 0.003, 0.06, 0.003, 0, s * (s > 0 ? -0.5 : 0.4));
    }
  } else if (index === 6) {
    // Ng'ok: a heavy four-footed beast, a low head with two horns swept forward, a ridge down
    // its back.
    part(blob, 0, 0.06, 0.008, 0.028, 0.026, 0.046);
    part(blob, 0, 0.066, -0.046, 0.018, 0.017, 0.02);
    part(slab, 0, 0.088, 0.008, 0.006, 0.01, 0.06);
    for (const s of [-1, 1]) {
      part(horn, s * 0.014, 0.08, -0.064, 0.005, 0.034, 0.005, -1.1, s * -0.4);
      for (const z of [-0.02, 0.036]) part(limb, s * 0.02, 0.02, z, 0.008, 0.04, 0.008);
    }
  } else {
    // Monnok: a bulky upright brute, a great head with a crest, thick arms hanging, thick legs.
    part(blob, 0, 0.08, 0, 0.038, 0.044, 0.03);
    part(blob, 0, 0.13, -0.008, 0.022, 0.02, 0.022);
    part(slab, 0, 0.15, 0.002, 0.006, 0.02, 0.03, 0.3);
    for (const s of [-1, 1]) {
      part(limb, s * 0.044, 0.072, -0.004, 0.012, 0.06, 0.012, 0, s * 0.12);
      part(limb, s * 0.018, 0.024, 0.004, 0.012, 0.05, 0.012);
    }
  }
  const count = shapes.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const position = new Float32Array(count * 3);
  let k = 0;
  for (const g of shapes) {
    position.set(g.attributes.position.array, k * 3);
    k += g.attributes.position.count;
    g.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  const { ink, side } = PIECES[index];
  const muted = new THREE.Color(ink).lerp(new THREE.Color('#3E4A2C'), 0.5);
  const hologram = new THREE.MeshStandardMaterial({ color: muted, emissive: muted, emissiveIntensity: 0.12, roughness: 0.9, flatShading: true, transparent: true, opacity: 0.86 });
  const piece = new THREE.Group();
  piece.add(new THREE.Mesh(geometry, hologram));
  const tint = basic(SIDE_INK[side], { fog: false });
  tint.transparent = true;
  tint.opacity = 0.16;
  const base = new THREE.Mesh(BASE, tint);
  base.position.y = 0.002;
  piece.add(base);
  return { piece, hologram };
}
const BASE = new THREE.CylinderGeometry(0.036, 0.036, 0.002, 14);

///////////////
// The room
///////////////

// Machinery along a stretch of the dado: `at(s)` is the wall's foot [x, z] s metres along it, and
// `yaw(s)` the turn that faces out of it into the room. Boxes, vents and short pipes stand off
// it, each a few centimetres deep.
function dadoRun(add, kinds, at, yaw, long, seed) {
  for (let s = 0.1, i = 0; s < long - 0.25; i += 1) {
    const k = seed * 37 + i * 1.3;
    const w = 0.14 + 0.34 * hash(k);
    if (s + w > long - 0.08) break;
    const h = 0.12 + 0.48 * hash(k + 0.31);
    const d = 0.03 + 0.08 * hash(k + 0.73);
    const y = 0.08 + (DADO - 0.16 - h) * hash(k + 0.97);
    const [x, z] = at(s + w / 2);
    const ry = yaw(s + w / 2);
    const [ox, oz] = [Math.sin(ry), Math.cos(ry)];
    const m = kinds[Math.floor(hash(k + 1.37) * kinds.length)];
    add(new THREE.BoxGeometry(w, h, d), m, x + (ox * d) / 2, y + h / 2, z + (oz * d) / 2, ry);
    if (hash(k + 2.9) < 0.35) {
      // A louvred face on it.
      for (let v = 0; v < Math.min(6, Math.floor(h / 0.05)); v += 1) add(new THREE.BoxGeometry(w * 0.8, 0.012, 0.012), kinds[0], x + ox * (d + 0.006), y + 0.04 + v * 0.05, z + oz * (d + 0.006), ry);
    }
    if (hash(k + 4.1) < 0.3) {
      // A pipe up past it to the rail.
      const [px, pz] = at(s + w + 0.03);
      add(new THREE.CylinderGeometry(0.025, 0.025, DADO, 6), kinds[2], px + ox * 0.04, DADO / 2, pz + oz * 0.04);
    }
    s += w + 0.03 + 0.22 * hash(k + 2.1);
  }
}

export function build({ zones }) {
  const zone = zones.hold;
  const kit = batch();
  const { add, frame } = kit;
  const both = THREE.DoubleSide;
  const shared = surfaces();
  const two = (material) => {
    const copy = material.clone();
    copy.side = both;
    return copy;
  };
  const bumped = (map, bump, o = {}) => new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: bump, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0.15, side: o.side ?? both });
  // The deck, ceiling and machinery runs fill most of the view and their painted shading reads
  // without relief, so they go without the bump map's cost (the hold's frame rate, 0.73 of the
  // corridor's with it).
  const mapped = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0.15, side: o.side ?? both });
  const pads = two(shared.quilt);
  pads.color.set('#CFCCC4');                        // the pads a shade greyer under the hold's dim lamps (25, 28)
  const mat = {
    pads,
    deck: mapped(tile(512, 512, deckPlates, 1.6), { rough: 0.8 }),
    grating: bumped(tile(256, 256, grating, 0.55), 1.2, { metal: 0.35, rough: 0.6 }),
    sub: std('#070809', { rough: 1, side: both }),
    dado: mapped(tile(512, 448, machinery, 1.2, DADO), { rough: 0.75, metal: 0.2 }),
    // Over the dado the walls are pipes, hose bundles and black panels to the ceiling, darker than
    // the dado; the pads are only round the doorway's arch (25, 29, 30).
    upper: (() => {
      const made = mapped(tile(512, 448, machinery, 1.2, HIGH - DADO - 0.05, DADO + 0.05), { rough: 0.8, metal: 0.25 });
      made.color.set('#6A6C70');
      return made;
    })(),
    ceiling: mapped(tile(256, 256, ceilingPanels, 1.0), { rough: 0.9 }),
    alcove: mapped(tile(512, 448, machinery, 1.2, 0.62, 1.4), { rough: 0.75, metal: 0.2 }),
    strip: panel(tile(512, 160, controlStrip, 0.9, 0.28, DADO + 0.03), 0.6, { side: both }),
    back: bumped(tile(256, 320, sculpt, 1 / 11, 1), 2.2, { rough: 0.88, metal: 0 }),
    seat: bumped(tile(128, 32, seatCushions, 1 / 9, 1), 0.4, { rough: 0.9, metal: 0 }),
    wing: bumped(tile(256, 320, sculpt, 0.42, 0.6), 2.2, { rough: 0.88, metal: 0 }),
    couch: std('#86837C', { rough: 0.9, flat: false, side: both }),
    hoop: shared.cushion,
    lampPanel: shared.lampPanel,
    doorLamp: shared.doorLamp,
    rail: shared.frame,
    pipe: shared.pipe,
    conduit: shared.conduit,
    iron: shared.iron,
    grip: shared.grip,
    beam: std('#33363A', { rough: 0.7, metal: 0.3, side: both }),
    dark: std('#202225', { rough: 0.75, metal: 0.2, side: both }),
    grey: std('#5E6267', { rough: 0.75, metal: 0.2, side: both }),
    steel: std('#8C9196', { rough: 0.45, metal: 0.5, flat: false, side: both }),
    silver: std('#CDD1D4', { rough: 0.35, metal: 0.25, flat: false }),
    hose: std('#2C2E31', { rough: 0.65, metal: 0.1, flat: false }),
    helmet: std('#D9D5CA', { rough: 0.5, metal: 0.1, flat: false }),
    crate: std('#62665E', { rough: 0.85, side: both }),
    crateEdge: std('#3E423C', { rough: 0.8, metal: 0.2 }),
    drum: std('#6A6153', { rough: 0.7, metal: 0.3, flat: false }),
    barrel: bumped(canvasTex(256, 128, staves), 0.8, { rough: 0.9, metal: 0 }),
    sack: std('#B9B7B0', { rough: 1 }),
    bin: std('#3C7A44', { rough: 0.6, flat: false }),
    white: std('#D8D8D2', { rough: 0.6, flat: false }),
    bronze: std('#6A5634', { rough: 0.45, metal: 0.6 }),
    tube: basic('#F4F8FF'),
    lamp: basic('#E6EEF8'),
    warm: basic('#FFE2B8'),
    red: basic('#FF4A2E'),
    amber: basic('#FFA640'),
    blue: basic('#6A86FF'),
  };
  mat.couchKeys = panel(canvasTex(64, 64, (pen, w, h) => {
    pen.fillStyle = '#0A0A0B';
    pen.fillRect(0, 0, w, h);
    for (const [x, y, ink] of [[0.25, 0.25, '#FF4A3A'], [0.6, 0.25, '#F2F2EA'], [0.25, 0.6, '#2A2C2E'], [0.6, 0.6, '#FFB040']]) {
      pen.fillStyle = ink;
      pen.fillRect(x * w, y * h, w * 0.2, h * 0.16);
    }
  }), 0.8);
  // The lens the lamp by the doorway lights, flickering now and then.
  const doorLens = std('#3B3D42', { emissive: '#E8F0FF', ei: 1, rough: 0.85 });

  // The deck: plates from the forward wall to the grating, the grating's dark sub-floor beyond,
  // the throat out through the doorway, and the ceiling over the whole wedge.
  const outline = (a, b, n) => [
    ...Array.from({ length: n + 1 }, (_, i) => pt(a + ((b - a) * i) / n, R_OUT)),
    ...Array.from({ length: Math.ceil(n / 2) + 1 }, (_, i) => pt(b - ((b - a) * i) / Math.ceil(n / 2), R_IN)),
  ];
  const flat = (points, y, material) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))));
    g.rotateX(-Math.PI / 2);
    add(g, material, 0, y, 0);
  };
  flat(outline(A0, GRATE_FROM, 20), 0, mat.grating);  // grating panels underfoot (25, 30)
  flat(outline(GRATE_FROM, A1, 8), -0.07, mat.sub);
  const throat = DOOR_HALF / R_OUT;
  flat([pt(DOOR - throat, R_OUT - 0.01), pt(DOOR - throat, RING.r0 + 0.02), pt(DOOR + throat, RING.r0 + 0.02), pt(DOOR + throat, R_OUT - 0.01)], 0, mat.deck);
  flat(outline(A0, A1, 24), HIGH, mat.ceiling);
  // The grating (30): plates in rows across the aft end, each standing a little proud of the dark
  // sub-floor with a gap round it.
  {
    const rows = [R_IN, 2.95, 3.6, 4.25, 4.9, 5.6, R_OUT];
    for (let i = 0; i < rows.length - 1; i += 1) {
      const [r0, r1] = [rows[i], rows[i + 1]];
      const cols = Math.max(2, Math.round(((A1 - GRATE_FROM) * (r0 + r1)) / 2 / 0.7));
      for (let j = 0; j < cols; j += 1) {
        const b0 = GRATE_FROM + ((A1 - GRATE_FROM) * j) / cols;
        const b1 = GRATE_FROM + ((A1 - GRATE_FROM) * (j + 1)) / cols;
        const gap = 0.022;
        add(arc(0, 0, r0 + gap, r1 - gap, b0 + gap / r0, b1 - gap / r1, -0.045, 0, 3, 'top inner outer ends'), mat.grating);
      }
    }
  }

  // The walls: the machinery dado to DADO with a steel rail along its top, the moulded pads above
  // it to the ceiling. The outer wall is broken by the doorway and by the couch's alcove; the
  // inner wall by the shelves' bay, which is dark behind them.
  const wallArc = (r, a, b, inward) => {
    const n = Math.max(2, Math.round((b - a) * r * 1.2));
    const face = inward ? 'inner' : 'outer';
    const lip = inward ? -0.07 : 0.07;
    add(arc(0, 0, r, r, a, b, 0, DADO, n, face), mat.dado);
    add(arc(0, 0, Math.min(r, r + lip), Math.max(r, r + lip), a, b, DADO, DADO + 0.05, n, `${face} top bottom`), mat.rail);
    add(arc(0, 0, r, r, a, b, DADO + 0.05, HIGH, n, face), mat.upper);
    // Two pipes run along it in the dado.
    for (const [y, size] of [[0.2, 0.05], [0.88, 0.04]]) {
      const [r0, r1] = inward ? [r - 0.1, r - 0.1 + size] : [r + 0.1 - size, r + 0.1];
      add(arc(0, 0, r0, r1, a, b, y, y + size, n, `${face} top bottom`), mat.pipe);
    }
    const yaw = inward ? (s) => a + s / r + Math.PI : (s) => a + s / r;
    dadoRun(add, [mat.grey, mat.dark, mat.steel, mat.iron], (s) => pt(a + s / r, r), yaw, (b - a) * r, Math.round(a * 100 + r));
  };
  const wallFlat = (b, r0, r1, into, seed) => {
    add(radial(b, r0, r1, 0, DADO), mat.dado);
    add(radial(b, r0, r1, DADO + 0.05, HIGH), mat.upper);
    const [tx, tz] = [Math.cos(b) * into, -Math.sin(b) * into];
    const [mx, mz] = pt(b, (r0 + r1) / 2);
    add(new THREE.BoxGeometry(r1 - r0, 0.05, 0.07), mat.rail, mx + tx * 0.035, DADO + 0.025, mz + tz * 0.035, b + Math.PI / 2);
    const ry = b + (into > 0 ? Math.PI / 2 : -Math.PI / 2);
    dadoRun(add, [mat.grey, mat.dark, mat.steel, mat.iron], (s) => pt(b, r0 + s), () => ry, r1 - r0, seed);
  };
  const [fore, aft] = ALCOVE;
  wallArc(R_OUT, A0, DOOR - DOOR_SPAN, true);
  wallArc(R_OUT, DOOR + DOOR_SPAN, fore.b, true);
  wallArc(R_OUT, aft.b, A1, true);
  wallArc(R_IN, A0, SHELVES.a0, false);
  wallArc(R_IN, SHELVES.a1, A1, false);
  wallFlat(A0, R_IN, R_OUT, 1, 5);
  wallFlat(A1, R_IN, R_OUT, -1, 7);
  wallFlat(fore.b, fore.r, R_OUT, -1, 11);
  wallFlat(aft.b, aft.r, R_OUT, 1, 13);
  // Heavy posts where the straight bulkheads meet the curved walls.
  for (const [a, r] of [[A0, R_IN], [A0, R_OUT], [A1, R_IN], [A1, R_OUT], [fore.b, R_OUT], [aft.b, R_OUT], [fore.b, fore.r], [aft.b, aft.r]]) {
    const [x, z] = pt(a, r + (r === R_IN ? 0.1 : -0.1));
    add(new THREE.BoxGeometry(0.22, HIGH, 0.22), mat.beam, x, HIGH / 2, z, a);
  }

  // The doorway (25, 28): a round arch of padded cushions on the hold's side, a dark steel band
  // round it, the wall's pads filling over its round top, a dark liner through the wall, five
  // green lamps on a bar under its crown, and a ribbed hose looping over it.
  {
    const along = [Math.cos(DOOR), 0, -Math.sin(DOOR)];
    const into = [-Math.sin(DOOR), 0, -Math.cos(DOOR)];
    // A point on the wall's face, s along it from the doorway's middle, y up and d into the room.
    const on = (s, y, d) => {
      const [x, z] = pt(DOOR + s / R_OUT, R_OUT - d);
      return [x, y, z];
    };
    const flatOn = (s, y, d) => {
      const [x, z] = pt(DOOR, R_OUT);
      return [x + s * along[0] + d * into[0], y, z + s * along[2] + d * into[2]];
    };
    const hoop = bin();
    padHoop(hoop, flatOn(0, 0, HOOP.deep / 2 + 0.04), along, into, { half: DOOR_HALF, high: DOOR_HIGH, deep: HOOP.deep, count: HOOP.count, thick: HOOP.thick });
    add(fromBin(hoop), mat.hoop);
    // The outline of the arch at a radius from the round top's middle: up one side, over, down.
    const outlineAt = (radius, n) => [
      [-radius, 0], [-radius, SPRING],
      ...Array.from({ length: n - 1 }, (_, i) => {
        const a = -Math.PI / 2 + (Math.PI * (i + 1)) / n;
        return [radius * Math.sin(a), SPRING + radius * Math.cos(a)];
      }),
      [radius, SPRING], [radius, 0],
    ];
    const band = bin();
    const edge = outlineAt(BAND, 14);
    for (let i = 0; i < edge.length - 1; i += 1) {
      const [p, q] = [edge[i], edge[i + 1]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const t = [(q[0] - p[0]) / long, (q[1] - p[1]) / long];
      const tangent = [0, 1, 2].map((d) => t[0] * along[d] + (d === 1 ? t[1] : 0));
      const normal = [0, 1, 2].map((d) => -t[1] * along[d] + (d === 1 ? t[0] : 0));
      block(band, flatOn((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0.2), [tangent, normal, into], [long / 2 + 0.02, 0.05, 0.2]);
    }
    add(fromBin(band), mat.beam);
    // The pads over the round top, from the band up to the ceiling.
    const fill = [];
    const fillUv = [];
    const over = outlineAt(HOOP_OUT, 16).slice(1, -1);
    for (let i = 0; i < over.length - 1; i += 1) {
      const [p, q] = [over[i], over[i + 1]];
      const corners = [on(p[0], p[1], 0), on(q[0], q[1], 0), on(q[0], HIGH, 0), on(p[0], HIGH, 0)];
      fill.push(...corners[0], ...corners[1], ...corners[2], ...corners[0], ...corners[2], ...corners[3]);
      fillUv.push(p[0], p[1], q[0], q[1], q[0], HIGH, p[0], p[1], q[0], HIGH, p[0], HIGH);
    }
    const spandrel = new THREE.BufferGeometry();
    spandrel.setAttribute('position', new THREE.Float32BufferAttribute(fill, 3));
    spandrel.setAttribute('uv', new THREE.Float32BufferAttribute(fillUv, 2));
    spandrel.computeVertexNormals();
    add(spandrel, mat.pads);
    // The liner through the wall to the corridor, and the dark sides of the band beside the
    // opening down to the deck.
    const liner = [];
    const rim = outlineAt(DOOR_HALF, 14);
    for (let i = 0; i < rim.length - 1; i += 1) {
      const [p, q] = [rim[i], rim[i + 1]];
      liner.push(...flatOn(p[0], p[1], -0.12), ...flatOn(q[0], q[1], -0.12), ...flatOn(q[0], q[1], 0.06));
      liner.push(...flatOn(p[0], p[1], -0.12), ...flatOn(q[0], q[1], 0.06), ...flatOn(p[0], p[1], 0.06));
    }
    const lining = new THREE.BufferGeometry();
    lining.setAttribute('position', new THREE.Float32BufferAttribute(liner, 3));
    lining.computeVertexNormals();
    add(lining, mat.dark);
    // Five green lamps on a bar under the arch's crown, hung from it on two short rods.
    const lamps = { panel: bin(), lens: bin() };
    const bar = flatOn(0, DOOR_HIGH - 0.2, HOOP.deep + 0.06);
    fiveLamps(lamps, bar, along, into);
    add(fromBin(lamps.panel), mat.lampPanel);
    add(fromBin(lamps.lens), mat.doorLamp);
    for (const s of [-0.3, 0.3]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 5), mat.iron, bar[0] + s * along[0], DOOR_HIGH - 0.06, bar[2] + s * along[2]);
    // The hose over it, from the dado on one side to the dado on the other.
    const hose = bin();
    const loop = outlineAt(HOOP_OUT + 0.06, 12).map(([s, y]) => flatOn(s, Math.max(0.55, Math.min(HIGH - 0.06, y)), 0.1));
    ribbedHose(hose, loop, 0.05, 0.12, 6);
    add(fromBin(hose), mat.hose);
  }

  // The red lamp on the ceiling inside the doorway (25), dark until a session waits on the owner.
  const warning = (() => {
    const [x, z] = pt(DOOR + 0.2, R_OUT - 1.0);
    add(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 12), mat.dark, x, HIGH - 0.025, z);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), basic('#3A0E0A'));
    lamp.position.set(x, HIGH - 0.05, z);
    zone.add(lamp);
    return lamp;
  })();

  // The ceiling: radial beams, a beam round the room, conduits along its edges and ribbed hoses
  // along the outer wall's top; lamp strips between the beams.
  for (let a = A0 + 0.16; a < A1 - 0.05; a += 0.26) {
    const [x, z] = pt(a, (R_IN + R_OUT) / 2);
    add(new THREE.BoxGeometry(0.14, 0.16, R_OUT - R_IN), mat.beam, x, HIGH - 0.08, z, a);
  }
  add(arc(0, 0, 4.05, 4.2, A0, A1, HIGH - 0.18, HIGH, 20, 'inner outer bottom'), mat.beam);
  for (const [r, y, size, m] of [[R_IN + 0.08, HIGH - 0.14, 0.07, mat.conduit], [R_IN + 0.2, HIGH - 0.1, 0.05, mat.pipe], [R_OUT - 0.14, HIGH - 0.22, 0.06, mat.conduit]]) {
    add(arc(0, 0, r, r + size, A0, A1, y, y + size, 24, 'inner outer bottom'), m);
  }
  {
    const hose = bin();
    for (const [a, b] of [[A0 + 0.05, DOOR - DOOR_SPAN - 0.05], [DOOR + DOOR_SPAN + 0.05, fore.b - 0.02], [aft.b + 0.02, A1 - 0.05]]) {
      const n = Math.max(2, Math.round((b - a) * 8));
      ribbedHose(hose, Array.from({ length: n + 1 }, (_, i) => {
        const [x, z] = pt(a + ((b - a) * i) / n, R_OUT - 0.32);
        return [x, HIGH - 0.12 - 0.05 * Math.sin((Math.PI * i) / n), z];
      }), 0.045, 0.12, 6);
    }
    add(fromBin(hose), mat.hose);
  }
  // Lamp strips in the ceiling, cool white: three over the shelves (29), one by the doorway (its
  // lens flickers), one over the middle of the floor, one before the station.
  const strip = (a, r, long, wide, lens = mat.lamp) => {
    const [x, z] = pt(a, r);
    add(new THREE.BoxGeometry(long + 0.08, 0.05, wide + 0.08), mat.dark, x, HIGH - 0.03, z, a + Math.PI / 2);
    add(new THREE.BoxGeometry(long, 0.02, wide), lens, x, HIGH - 0.065, z, a + Math.PI / 2);
  };
  for (const a of [1.58, 1.81, 2.04]) strip(a, R_IN + 0.75, 0.2, 0.75);
  strip(DOOR + 0.28, R_OUT - 1.05, 0.7, 0.16, doorLens);
  strip(1.0, 4.6, 0.7, 0.16);
  strip(2.13, 3.6, 0.16, 0.7);

  // The dejarik table (26, 27, 28): a drum pedestal on a low plinth, a round top with a rolled
  // silver rim and a row of blue lamps round its side, a little panel of keys on its front, and
  // the chequered board set in the top.
  const [tx, tz] = TABLE_AT;
  add(new THREE.CylinderGeometry(0.5, 0.54, 0.05, 24), mat.dark, tx, 0.025, tz);
  add(new THREE.CylinderGeometry(0.4, 0.42, 0.56, 24), mat.grey, tx, 0.33, tz);
  add(new THREE.CylinderGeometry(0.415, 0.415, 0.06, 24), mat.dark, tx, 0.56, tz);
  for (let i = 0; i < 16; i += 1) {
    const [x, z] = pt((i / 16) * TAU, 0.405);
    add(new THREE.BoxGeometry(0.03, 0.46, 0.02), mat.steel, tx + x, 0.3, tz + z, (i / 16) * TAU);
  }
  const rolled = [[0.42, 0.6], [0.62, 0.64], [0.76, 0.68], [0.8, 0.71], [0.805, 0.735], [0.79, 0.76], [0.76, 0.772], [0.7, 0.777], [FACE + 0.005, TOP + 0.004], [FACE + 0.005, TOP - 0.01]];
  add(turned(tx, tz, rolled, 0, TAU, 48), mat.steel);
  for (let i = 0; i < 28; i += 1) {
    const a = ((i + 0.5) / 28) * TAU;
    const [x, z] = pt(a, 0.806);
    add(new THREE.BoxGeometry(0.022, 0.016, 0.01), mat.blue, tx + x, 0.722, tz + z, a);
  }
  {
    const a = TABLE_FACE + Math.PI;
    const [x, z] = pt(a, 0.79);
    add(new THREE.BoxGeometry(0.36, 0.06, 0.05), mat.steel, tx + x, 0.705, tz + z, a);
    for (let k = 0; k < 5; k += 1) {
      const [kx, kz] = pt(a, 0.818);
      add(new THREE.BoxGeometry(0.03, 0.022, 0.01), k % 2 ? mat.red : mat.amber, tx + kx + (k - 2) * 0.06 * Math.cos(a), 0.708, tz + kz - (k - 2) * 0.06 * Math.sin(a), a);
    }
  }
  // The board's face, painted again whenever the game changes.
  const boardCanvas = document.createElement('canvas');
  boardCanvas.width = 512;
  boardCanvas.height = 512;
  const boardTexture = new THREE.CanvasTexture(boardCanvas);
  boardTexture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.CircleGeometry(FACE, 48), new THREE.MeshBasicMaterial({ map: boardTexture, toneMapped: false }));
  face.rotation.x = -Math.PI / 2;
  face.position.set(tx, TOP, tz);
  zone.add(face);
  // What the hand points at on the board, unseen: each cell, and the rim of keys round them.
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  for (let cell = 0; cell < 25; cell += 1) {
    const i = (cell - 1) % 12;
    const shape = cell === 0
      ? new THREE.CircleGeometry(RINGS[1], 12)
      : new THREE.RingGeometry(cell <= 12 ? RINGS[1] : RINGS[2], cell <= 12 ? RINGS[2] : RINGS[3], 3, 1, (i / 12) * TAU - Math.PI / 2, TAU / 12);
    const pad = new THREE.Mesh(shape.rotateX(-Math.PI / 2), unseen);
    pad.position.set(tx, TOP + 0.003, tz);
    pad.name = `falcon-dejarik-cell-${cell}`;
    zone.add(pad);
  }
  const rim = new THREE.Mesh(new THREE.RingGeometry(RINGS[3], 0.81, 24, 1).rotateX(-Math.PI / 2), unseen);
  rim.position.set(tx, TOP + 0.012, tz);
  rim.name = 'falcon-dejarik';
  zone.add(rim);

  // The couch (26, 28), wrapped round the table: a dark plinth, the grey seat rolled at its front
  // edge, the sculpted back, its rolled top, rounded wings at its ends and small black boxes of
  // keys along its top.
  add(turned(tx, tz, [[COUCH.front + 0.05, 0], [COUCH.front + 0.05, 0.24]], C0, C1, 40), mat.dark);
  const seat = new THREE.Mesh(turned(tx, tz, [[COUCH.front + 0.02, 0.24], [COUCH.front, 0.33], [COUCH.front + 0.02, 0.41], [COUCH.front + 0.07, 0.45], [COUCH.front + 0.14, 0.465], [COUCH.seat + 0.02, 0.47]], C0, C1, 40), mat.seat);
  seat.name = 'falcon-couch';
  zone.add(seat);
  add(turned(tx, tz, [[COUCH.seat, 0.46], [COUCH.seat + 0.1, 1.0]], C0, C1, 40), mat.back);
  add(turned(tx, tz, [[COUCH.seat + 0.1, 1.0], [COUCH.seat + 0.1, 1.04], [COUCH.seat + 0.14, 1.075], [COUCH.back, 1.08], [COUCH.alcove, 1.08]], C0, C1, 40), mat.couch);
  // The wings at the couch's ends: a dark base, a padded slab rising to the back's height with a
  // rolled top and a padded face toward the seat, sweeping up from the front to the back.
  for (const a of [C0, C1]) {
    const side = a === C0 ? -1 : 1;
    const out = [Math.cos(a) * side, -Math.sin(a) * side];
    const at = (r, d) => {
      const [x, z] = pt(a, r);
      return [tx + x + out[0] * d, tz + z + out[1] * d];
    };
    const long = COUCH.back - COUCH.front + 0.06;
    const [mx, mz] = at((COUCH.front + COUCH.back) / 2 + 0.03, 0.07);
    add(new THREE.BoxGeometry(0.14, 0.26, long), mat.dark, mx, 0.13, mz, a);
    const wing = new THREE.Shape([[0, 0], [long, 0], [long, 0.78], [long * 0.55, 0.74], [0.12, 0.58], [0, 0.5]].map(([u, v]) => new THREE.Vector2(u, v)));
    const slab = new THREE.ExtrudeGeometry(wing, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 4 });
    slab.translate(-long / 2, 0, -0.06);
    slab.rotateY(-Math.PI / 2);
    add(slab, mat.wing, mx, 0.26, mz, a);
    const [fx, fz] = at((COUCH.front + COUCH.back) / 2 + 0.03, 0.0);
    add(new THREE.BoxGeometry(0.02, 0.3, long - 0.18), mat.dark, fx, 0.66, fz, a);
  }
  for (let k = 0; k < 7; k += 1) {
    const a = C0 + 0.25 + ((C1 - C0 - 0.5) * k) / 6;
    const [x, z] = pt(a, COUCH.seat + 0.095);
    const box = new THREE.BoxGeometry(0.08, 0.11, 0.035);
    add(box, mat.dark, tx + x, 0.9, tz + z, a + Math.PI);
    const [fx, fz] = pt(a, COUCH.seat + 0.075);
    add(new THREE.PlaneGeometry(0.06, 0.085), mat.couchKeys, tx + fx, 0.9, tz + fz, a + Math.PI);
  }
  // The alcove the couch is built into: its curved wall over the couch's back with the control
  // strip along it, two white tube lamps over that, the moulded pads up to a soffit of
  // downlights, and dark machinery over the soffit to the ceiling.
  const [w0, w1] = [C0 - 0.06, C1 + 0.06];
  add(arc(tx, tz, COUCH.alcove, COUCH.alcove, w0, w1, 1.08, 1.36, 32, 'inner'), mat.strip);
  add(arc(tx, tz, COUCH.alcove - 0.06, COUCH.alcove, w0, w1, 1.36, 1.4, 32, 'inner top'), mat.rail);
  add(arc(tx, tz, COUCH.alcove, COUCH.alcove, w0, w1, 1.4, 2.02, 32, 'inner'), mat.alcove);
  add(arc(tx, tz, COUCH.alcove - 0.08, COUCH.alcove, w0, w1, 1.42, 1.5, 32, 'inner top bottom'), mat.beam);
  add(arc(tx, tz, COUCH.alcove - 0.5, COUCH.alcove, w0, w1, 2.02, 2.12, 32, 'inner bottom'), mat.grey);
  add(arc(tx, tz, COUCH.alcove - 0.5, COUCH.alcove, w0, w1, 2.12, HIGH, 16, 'inner'), mat.dado);
  // The two tube lamps (26), along the alcove's wall over the middle of the couch, each in dark
  // end caps on a shared bracket.
  for (const s of [-1, 1]) {
    const a = TABLE_FACE + s * 0.21;
    const [x, z] = pt(a, COUCH.alcove - 0.08);
    const lamp = new THREE.CylinderGeometry(0.045, 0.045, 0.46, 12);
    lamp.rotateZ(Math.PI / 2);
    add(lamp, mat.tube, tx + x, 1.68, tz + z, a);
    for (const e of [-1, 1]) {
      const cap = new THREE.CylinderGeometry(0.056, 0.056, 0.05, 10);
      cap.rotateZ(Math.PI / 2);
      add(cap, mat.dark, tx + x + e * 0.25 * Math.cos(a), 1.68, tz + z - e * 0.25 * Math.sin(a), a);
    }
  }
  {
    const [x, z] = pt(TABLE_FACE, COUCH.alcove - 0.04);
    add(new THREE.BoxGeometry(0.9, 0.05, 0.06), mat.dark, tx + x, 1.68, tz + z, TABLE_FACE);
  }
  for (const k of [-1, 0, 1]) {
    const a = TABLE_FACE + k * 0.9;
    const [x, z] = pt(a, COUCH.alcove - 0.25);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 12), mat.warm, tx + x, 2.014, tz + z);
  }

  // The bench on the inner wall (25): three grey cushions on a dark base, padded backs against
  // the wall, and a grab rail over them.
  const bench = (b0, b1) => {
    add(arc(0, 0, R_IN + 0.04, R_IN + BENCH.deep - 0.06, b0 + 0.01, b1 - 0.01, 0, 0.34, 4, 'outer ends'), mat.dark);
    const cut = (b1 - b0) / 3;
    for (let k = 0; k < 3; k += 1) {
      const [c0, c1] = [b0 + k * cut + 0.008, b0 + (k + 1) * cut - 0.008];
      add(arc(0, 0, R_IN + 0.12, R_IN + BENCH.deep, c0, c1, 0.34, 0.46, 4, 'outer top ends'), mat.couch);
      add(arc(0, 0, R_IN, R_IN + 0.12, c0, c1, 0.5, 1.0, 4, 'outer top ends'), mat.couch);
    }
    add(arc(0, 0, R_IN + 0.08, R_IN + 0.12, b0, b1, 1.38, 1.42, 6, 'outer top bottom'), mat.grip);
  };
  bench(BENCH.a0, BENCH.a1);
  // A practice helmet left on the bench: a pale dome with a dark visor band across its front and
  // its blast shield tipped up over the crown. Worked, it is put on and the shield comes down.
  const helmet = new THREE.Group();
  helmet.name = 'falcon-helmet';
  {
    const a = BENCH.a0 + (BENCH.a1 - BENCH.a0) * 0.3;
    const [x, z] = pt(a, R_IN + BENCH.deep * 0.6);
    helmet.position.set(x, 0.47, z);
    helmet.rotation.y = a + 0.6;
    helmet.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8, 0, TAU, 0, Math.PI * 0.55), mat.helmet));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.133, 0.133, 0.05, 12, 1, true, -0.9, 1.8), mat.dark);
    band.position.y = 0.04;
    helmet.add(band);
    const raised = new THREE.Mesh(new THREE.SphereGeometry(0.138, 10, 3, -0.85, 1.7, Math.PI * 0.12, Math.PI * 0.2), mat.dark);
    raised.rotation.x = -0.35;
    helmet.add(raised);
    zone.add(helmet);
  }

  // The shelves on the inner wall aft (29): a dark bay with steel uprights, a shelf of white sacks
  // high up, a shelf of crates, a green bin and coiled hose at waist height, barrels and drums on
  // the deck under it, and hoses hung on the wall beside it.
  {
    const { a0, a1, deep } = SHELVES;
    add(arc(0, 0, R_IN, R_IN, a0, a1, 0, HIGH, 10, 'outer'), mat.dark);
    for (let k = 0; k <= 3; k += 1) {
      const a = a0 + 0.02 + ((a1 - a0 - 0.04) * k) / 3;
      const [x, z] = pt(a, R_IN + deep / 2);
      add(new THREE.BoxGeometry(0.06, HIGH - 0.2, deep), mat.beam, x, (HIGH - 0.2) / 2, z, a);
    }
    for (const y of [0.92, 1.72]) {
      add(arc(0, 0, R_IN, R_IN + deep, a0, a1, y, y + 0.04, 10, 'outer top bottom'), mat.dark);
      add(arc(0, 0, R_IN + deep - 0.02, R_IN + deep, a0, a1, y - 0.06, y, 10, 'outer'), mat.beam);
    }
    const on = (a, r) => pt(a, R_IN + r);
    // White sacks, slumped, on the top shelf.
    for (let k = 0; k < 6; k += 1) {
      const a = a0 + 0.07 + ((a1 - a0 - 0.14) * k) / 5;
      const [x, z] = on(a, 0.24);
      const sack = new THREE.SphereGeometry(1, 10, 7);
      sack.scale(0.2 + 0.04 * hash(k), 0.12 + 0.03 * hash(k + 3), 0.17);
      add(sack, mat.sack, x, 1.76 + 0.1, z, a + 0.3 * hash(k + 7));
    }
    // Crates, a green bin and coils of hose at waist height.
    for (const [a, w, h, d, m] of [[a0 + 0.1, 0.34, 0.3, 0.34, mat.crate], [a0 + 0.3, 0.3, 0.22, 0.3, mat.white], [a1 - 0.12, 0.36, 0.34, 0.34, mat.crate]]) {
      const [x, z] = on(a, 0.22);
      add(new THREE.BoxGeometry(w, h, d), m, x, 0.96 + h / 2, z, a);
      add(new THREE.BoxGeometry(w + 0.02, 0.025, d + 0.02), mat.crateEdge, x, 0.96 + h - 0.02, z, a);
    }
    {
      const [x, z] = on((a0 + a1) / 2 + 0.06, 0.22);
      add(new THREE.BoxGeometry(0.4, 0.26, 0.32), mat.grey, x, 1.09, z, (a0 + a1) / 2);
      add(new THREE.BoxGeometry(0.42, 0.05, 0.34), mat.bin, x, 1.24, z, (a0 + a1) / 2);
    }
    for (let k = 0; k < 3; k += 1) {
      const [x, z] = on(a1 - 0.36, 0.22);
      const coil = new THREE.TorusGeometry(0.13, 0.025, 6, 16);
      coil.rotateX(Math.PI / 2);
      add(coil, mat.hose, x, 0.985 + k * 0.05, z);
    }
    // Barrels on the deck: pale staves, dark hoops; and a dull drum.
    const barrel = (a, r, tall) => {
      const [x, z] = on(a, r);
      add(turned(x, z, [[0.18, 0], [0.205, tall * 0.25], [0.212, tall * 0.5], [0.205, tall * 0.75], [0.18, tall]], 0, TAU, 14), mat.barrel);
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 14), mat.grey, x, tall - 0.012, z);
      for (const f of [0.15, 0.85]) add(new THREE.CylinderGeometry(0.207, 0.207, 0.03, 14, 1, true), mat.iron, x, tall * f, z);
    };
    barrel(a0 + 0.12, 0.23, 0.62);
    barrel(a0 + 0.38, 0.23, 0.62);
    barrel(a1 - 0.14, 0.23, 0.62);
    {
      const [x, z] = on(a0 + 0.62, 0.22);
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.58, 14), mat.drum, x, 0.29, z);
      for (const y of [0.12, 0.46]) add(new THREE.CylinderGeometry(0.206, 0.206, 0.03, 14), mat.dark, x, y, z);
    }
    // Coils of hose hung on hooks on the wall forward of the bay (29).
    for (const [a, y, size] of [[a0 - 0.06, 1.78, 0.2], [a0 - 0.06, 1.74, 0.17], [a0 - 0.17, 1.7, 0.18]]) {
      const [x, z] = pt(a, R_IN + 0.06);
      const coil = new THREE.TorusGeometry(size, 0.022, 6, 18);
      add(coil, mat.hose, x, y - size, z, a);
      add(new THREE.BoxGeometry(0.05, 0.04, 0.1), mat.iron, x, y + 0.01, z, a);
    }
  }

  // The green-screened console by the outer wall (25): a dark grey body, its sloping face of keys
  // and green screens, a hood along its back and a filler back to the wall.
  {
    const { a, r } = HOLD.console;
    const [cx, cz] = pt(a, r);
    const cf = frame(cx, 0, cz, a + Math.PI);
    add(new THREE.BoxGeometry(1.36, 0.72, 0.5), mat.grey, 0, 0.4, 0, 0, 0, cf);
    add(new THREE.BoxGeometry(1.3, 0.08, 0.44), mat.dark, 0, 0.04, -0.02, 0, 0, cf);
    add(new THREE.BoxGeometry(1.4, 0.04, 0.06), mat.steel, 0, 0.75, 0.24, 0, 0, cf);
    const up = [Math.sin(0.94), Math.cos(0.94)];   // the sloping face's outward normal, in y and z
    add(new THREE.BoxGeometry(1.36, 0.42, 0.04), mat.dark, 0, 0.86, 0.06, 0, -0.94, cf);
    add(new THREE.PlaneGeometry(1.3, 0.38), panel(canvasTex(1024, 300, consoleFace), 0.95), 0, 0.86 + 0.024 * up[0], 0.06 + 0.024 * up[1], 0, -0.94, cf);
    add(new THREE.BoxGeometry(1.36, 0.24, 0.16), mat.grey, 0, 1.02, -0.16, 0, 0, cf);
    add(new THREE.BoxGeometry(1.36, 0.95, 0.22), mat.dark, 0, 0.475, -0.36, 0, 0, cf);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.3, 0.46), mat.steel, s * 0.7, 0.92, -0.02, 0, 0, cf);
  }

  // The silver ribbed crate by the outer wall forward (30): bright metal with raised ribs at its
  // edges and corners, a seam under its lid and a handle on its side.
  {
    const { a, r } = HOLD.crate;
    const [x, z] = pt(a, r);
    const cf = frame(x, 0, z, a + 0.15);
    const [w, h, d] = [0.72, 0.44, 0.46];
    add(new THREE.BoxGeometry(w, h, d), mat.silver, 0, h / 2, 0, 0, 0, cf);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.035, h + 0.01, 0.035), mat.steel, sx * w / 2, h / 2, sz * d / 2, 0, 0, cf);
    for (const sz of [-1, 1]) for (const y of [0.01, h - 0.07, h]) add(new THREE.BoxGeometry(w, 0.025, 0.03), mat.steel, 0, y, sz * d / 2, 0, 0, cf);
    for (const sx of [-1, 1]) for (const y of [0.01, h]) add(new THREE.BoxGeometry(0.03, 0.025, d), mat.steel, sx * w / 2, y, 0, 0, 0, cf);
    add(new THREE.BoxGeometry(0.16, 0.08, 0.02), mat.dark, 0, h * 0.55, d / 2 + 0.012, 0, 0, cf);
    add(new THREE.BoxGeometry(0.14, 0.02, 0.03), mat.grip, 0, h * 0.5, d / 2 + 0.03, 0, 0, cf);
  }

  // The cargo stowed in the forward corner by the inner wall (25, 26): two crates and a smaller
  // one on top, strapped, and two dull drums beside them.
  {
    const { a, r } = HOLD.cargo;
    const place = (along, out, y, w, h, d, turn, m) => {
      const [x, z] = pt(a + along / r, r + out);
      add(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z, a + turn);
      for (const e of [0.02, h - 0.02]) add(new THREE.BoxGeometry(w + 0.015, 0.03, d + 0.015), mat.crateEdge, x, y + e, z, a + turn);
    };
    place(-0.25, -0.1, 0, 0.62, 0.55, 0.58, 0.05, mat.crate);
    place(0.38, 0.0, 0, 0.56, 0.48, 0.56, -0.08, mat.crate);
    place(-0.22, -0.08, 0.55, 0.44, 0.34, 0.42, 0.25, mat.grey);
    {
      const [x, z] = pt(a - 0.25 / r, r - 0.1);
      add(new THREE.BoxGeometry(0.05, 0.56, 0.6), mat.grip, x, 0.28, z, a + 0.05);
    }
    for (const [along, out] of [[0.05, 0.58], [0.52, 0.5]]) {
      const [x, z] = pt(a + along / r, r + out);
      add(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 14), mat.drum, x, 0.31, z);
      for (const y of [0.12, 0.5]) add(new THREE.CylinderGeometry(0.206, 0.206, 0.03, 14), mat.dark, x, y, z);
      add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8), mat.iron, x + 0.08, 0.63, z);
    }
  }

  // The engineering station (31), set into a bay in the aft bulkhead: the black panel of lamps
  // with its round scope and the screen of sessions, a desk of switches before it, the bay's
  // posts and header, a dark upper bay with a hose looped across it, and a high-backed chair.
  const sb = A1 - 0.02 / HOLD.station;
  const [sx, sz] = pt(sb, HOLD.station);
  const sry = Math.atan2(-Math.cos(sb), Math.sin(sb));
  const st = frame(sx, 0, sz, sry);
  const PANEL_TOP = 1.92;
  const panelAt = ([px, py]) => [(px / 512) - STATION.w / 2, PANEL_TOP - py / 512];  // a point of the panel's canvas, on the panel
  add(new THREE.BoxGeometry(STATION.w + 0.08, STATION.h + 0.06, 0.06), mat.dark, 0, PANEL_TOP - STATION.h / 2, 0.03, 0, 0, st);
  add(new THREE.PlaneGeometry(STATION.w, STATION.h), panel(canvasTex(1024, 482, stationPanel), 0.85), 0, PANEL_TOP - STATION.h / 2, 0.062, 0, 0, st);
  {
    const [x, y] = panelAt(STATION.scope);
    add(new THREE.BoxGeometry(0.2, 0.22, 0.07), mat.bronze, x, y, 0.095, 0, 0, st);
    const glass = new THREE.CylinderGeometry(0.078, 0.078, 0.02, 24);
    glass.rotateX(Math.PI / 2);
    add(glass, std('#A9BCC4', { rough: 0.12, metal: 0.25, emissive: '#3E4E56', ei: 0.6, flat: false }), x, y, 0.13, 0, 0, st);
    for (const [dx, dy] of [[-0.085, 0.095], [0.085, 0.095], [-0.085, -0.095], [0.085, -0.095]]) add(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 6).rotateX(Math.PI / 2), mat.steel, x + dx, y + dy, 0.13, 0, 0, st);
    const knob = new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12);
    knob.rotateX(Math.PI / 2);
    add(knob, mat.dark, x + 0.1, y - 0.24, 0.09, 0, 0, st);
  }
  add(new THREE.BoxGeometry(STATION.w, 0.72, 0.52), mat.grey, 0, 0.36, 0.33, 0, 0, st);
  add(new THREE.BoxGeometry(STATION.w + 0.06, 0.04, 0.58), mat.dark, 0, 0.74, 0.33, 0, 0, st);
  add(new THREE.BoxGeometry(STATION.w - 0.1, 0.06, 0.06), mat.steel, 0, 0.7, 0.6, 0, 0, st);
  add(new THREE.PlaneGeometry(1.86, 0.3), panel(canvasTex(512, 128, switches), 0.7), 0, 0.775, 0.3, 0, -Math.PI / 2 + 0.3, st);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.14, HIGH, 0.42), mat.beam, s * (STATION.w / 2 + 0.11), HIGH / 2, 0.21, 0, 0, st);
    add(new THREE.CylinderGeometry(0.03, 0.03, HIGH, 6), mat.pipe, s * (STATION.w / 2 + 0.22), HIGH / 2, 0.08, 0, 0, st);
  }
  add(new THREE.BoxGeometry(STATION.w + 0.36, HIGH - 2.28, 0.44), mat.beam, 0, (HIGH + 2.28) / 2, 0.22, 0, 0, st);
  add(new THREE.PlaneGeometry(STATION.w, 2.28 - PANEL_TOP), panel(canvasTex(512, 96, upperBay), 0.0, { rough: 0.8 }), 0, (2.28 + PANEL_TOP) / 2, 0.02, 0, 0, st);
  {
    const hose = bin();
    const p = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(st).toArray();
    ribbedHose(hose, Array.from({ length: 9 }, (_, i) => {
      const t = (i / 8) * Math.PI;
      return p(-0.55 - 0.42 * Math.cos(t), PANEL_TOP + 0.02 + 0.28 * Math.sin(t), 0.12);
    }), 0.05, 0.1, 8);
    add(fromBin(hose), mat.hose);
  }
  // The station's eight lamps, each with a material of its own so idle can flash them.
  const LAMP_INK = ['#FF5A3A', '#FFB23A', '#CFE6FF'];
  const stationLamps = Array.from({ length: 8 }, (_, i) => {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.025, 0.015), basic(LAMP_INK[i % 3]));
    lamp.applyMatrix4(frame(-0.3 + i * 0.09, PANEL_TOP - 0.045, 0.07, 0, 0, st));
    zone.add(lamp);
    return { lamp, ink: new THREE.Color(LAMP_INK[i % 3]) };
  });
  // The screen of sessions, painted when they change.
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 512;
  screenCanvas.height = 352;
  const screenTexture = new THREE.CanvasTexture(screenCanvas);
  screenTexture.colorSpace = THREE.SRGBColorSpace;
  const [dw, dh] = [STATION.screen[2] / 512, STATION.screen[3] / 512];
  const display = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), new THREE.MeshBasicMaterial({ map: screenTexture, toneMapped: false }));
  {
    const [x, y] = panelAt(STATION.screen);
    display.applyMatrix4(frame(x, y, 0.075, 0, 0, st));
  }
  display.name = 'falcon-hold-station';
  zone.add(display);
  // The chair before it (28): a padded seat on a post and a round foot, a tall back of ribbed
  // padding with a headrest, turned to the panel.
  const chair = new THREE.Group();
  chair.name = 'falcon-hold-chair';
  chair.applyMatrix4(frame(0, 0, 1.08, 0, 0, st));
  // A padded block w by h by d with its edges rolled.
  const pillow = (w, h, d, r = 0.025) => {
    const shape = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => new THREE.Vector2(u * (w / 2 - r), v * (h / 2 - r))));
    const g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2 });
    g.translate(0, 0, -(d - 2 * r) / 2);
    return g;
  };
  const padded = std('#8E8B84', { rough: 0.9, flat: false });
  const chairKit = batch();
  for (const [geometry, material, x, y, z] of [
    [new THREE.CylinderGeometry(0.26, 0.28, 0.05, 16), mat.dark, 0, 0.025, 0],
    [new THREE.CylinderGeometry(0.05, 0.055, 0.4, 8), mat.steel, 0, 0.25, 0],
    [new THREE.CylinderGeometry(0.16, 0.16, 0.05, 12), mat.dark, 0, 0.44, 0],
    [pillow(0.52, 0.11, 0.5, 0.035), padded, 0, 0.51, 0],
    ...Array.from({ length: 5 }, (_, k) => [pillow(0.48, 0.15, 0.1, 0.03), padded, 0, 0.66 + k * 0.16, 0.25]),
    [pillow(0.34, 0.2, 0.12, 0.04), padded, 0, 1.56, 0.26],
    [new THREE.BoxGeometry(0.54, 0.96, 0.04), mat.dark, 0, 1.0, 0.32],
    [new THREE.BoxGeometry(0.06, 0.82, 0.06), mat.steel, 0, 1.1, 0.35],
    [pillow(0.07, 0.07, 0.42, 0.02), mat.dark, -0.29, 0.7, 0.02],
    [pillow(0.07, 0.07, 0.42, 0.02), mat.dark, 0.29, 0.7, 0.02],
    [new THREE.BoxGeometry(0.03, 0.18, 0.03), mat.steel, -0.29, 0.6, 0.12],
    [new THREE.BoxGeometry(0.03, 0.18, 0.03), mat.steel, 0.29, 0.6, 0.12],
  ]) chairKit.add(geometry, material, x, y, z);
  chairKit.done(chair);
  zone.add(chair);

  kit.done(zone);

  // The hologram pieces, their faint glow over the board, and the banner shown when a game ends.
  const haze = glow(zone, '#7FD8FF', 1.3, tx, TOP + 0.05, tz, 0.16);
  const pieces = PIECES.map((entry, i) => {
    const { piece, hologram } = creature(i);
    piece.name = `falcon-dejarik-piece-${i}`;
    zone.add(piece);
    return { mesh: piece, hologram, kind: entry.kind, side: entry.side, cell: entry.cell, taken: false };
  });
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 512;
  bannerCanvas.height = 128;
  const bannerTexture = new THREE.CanvasTexture(bannerCanvas);
  bannerTexture.colorSpace = THREE.SRGBColorSpace;
  // A sprite, so it always faces whoever looks at it, from the couch or standing anywhere.
  const banner = new THREE.Sprite(new THREE.SpriteMaterial({ map: bannerTexture, transparent: true, toneMapped: false, depthWrite: false, fog: false }));
  banner.scale.set(0.64, 0.16, 1);
  banner.position.set(tx, 1.12, tz);
  banner.visible = false;
  zone.add(banner);
  const game = {
    at: [tx, tz], pieces, haze, banner, bannerCanvas, bannerTexture, boardCanvas, boardTexture,
    phase: 'yours', result: null, selected: -1, legal: [], last: null, moving: null, plies: 0, thinkFrom: 0,
    seen: {}, taps: [], drawn: null,
  };
  fresh(game);
  table = game;
  rim.userData.game = game;                         // for a test to read how the game stands

  // The training remote (29): a ball with a dark band, little emitters round it and three stubby
  // aerials, and the flash and bolt it fires.
  const remote = new THREE.Group();
  remote.name = 'falcon-remote';
  remote.position.set(REMOTE_AT[0], 1.5, REMOTE_AT[1]);
  const shell = std('#FFFFFF', { rough: 0.45, metal: 0.35, flat: false });
  shell.map = canvasTex(256, 128, dimples);
  const dark = std('#26282B', { rough: 0.5, metal: 0.3, flat: false });
  remote.add(new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), shell));
  const remoteKit = batch();
  remoteKit.add(new THREE.CylinderGeometry(0.087, 0.087, 0.03, 16, 1, true), dark);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    remoteKit.add(new THREE.CylinderGeometry(0.012, 0.016, 0.03, 6), dark, Math.sin(a) * 0.085, 0, Math.cos(a) * 0.085, a, Math.PI / 2);
  }
  for (const [x, y, z] of [[0, 1, 0], [0.8, -0.5, 0.3], [-0.6, -0.5, -0.6]]) {
    const dir = new THREE.Vector3(x, y, z).normalize();
    const aerial = new THREE.CylinderGeometry(0.004, 0.006, 0.07, 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    remoteKit.add(aerial, dark, dir.x * 0.11, dir.y * 0.11, dir.z * 0.11);
  }
  remoteKit.done(remote);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 4), basic('#FF4A2A'));
  eye.position.set(0, 0, 0.086);
  remote.add(eye);
  zone.add(remote);
  const flash = glow(zone, '#FF6A3A', 0.5, 0, -50, 0, 0);
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), basic('#FF5030', { additive: true, opacity: 0.95, fog: false }));
  bolt.visible = false;
  zone.add(bolt);

  // The room's four lamps: warm white at the couch under its tube lamps, cool at the station,
  // cool by the doorway (it flickers with its strip) and cool white over the shelves.
  let flicker;
  const lamps = [
    ['#FFE8CC', 4.6, 4.2, [tx + 0.5 * Math.sin(TABLE_FACE), 1.85, tz + 0.5 * Math.cos(TABLE_FACE)]],
    ['#D2DCEA', 2.4, 3.8, new THREE.Vector3(0, 2.1, 1.1).applyMatrix4(st).toArray()],
    ['#E2EAF6', 3.0, 4.6, (() => { const [x, z] = pt(DOOR + 0.28, R_OUT - 1.25); return [x, 2.25, z]; })(), doorLens],
    ['#DCE6F4', 3.0, 4.2, (() => { const [x, z] = pt(1.81, R_IN + 0.9); return [x, 2.25, z]; })()],
  ];
  for (const [colour, power, reach, [x, y, z], lens] of lamps) {
    const lamp = new THREE.PointLight(colour, power, reach, 1.4);
    lamp.position.set(x, y, z);
    zone.add(lamp);
    if (lens) flicker = lampFlicker(lamp, lens, 43);
  }
  // A low fill, grey from above and dark from below, so what the lamps miss is dim, not black.
  zone.add(new THREE.HemisphereLight('#AEBACB', '#4E5560', 0.3));

  // The blast shield, seen from inside the helmet: a dark shell round the eye above and below a
  // thin slit at eye level, a flash in front of the eye for a bolt turned aside or one that
  // stings, the training's tally lit small under the slit, and a clear ball inside the shell that
  // is what a click strikes while it is worn. Each is put at the eye of whatever camera draws it,
  // just before it is drawn, so it never lags the head; it is drawn over everything else.
  const shield = new THREE.Group();
  shield.name = 'falcon-helmet-visor';
  shield.position.copy(helmet.position);
  shield.visible = false;
  const atEye = (mesh) => {
    mesh.frustumCulled = false;
    mesh.onBeforeRender = (renderer, scene, camera) => mesh.matrixWorld.multiplyMatrices(camera.matrixWorld, mesh.matrix);
    shield.add(mesh);
    return mesh;
  };
  const shade = new THREE.MeshBasicMaterial({ color: '#060607', side: THREE.BackSide, transparent: true, opacity: 0.97, depthTest: false, depthWrite: false, fog: false });
  for (const [from, to] of [[0, Math.PI / 2 - SHIELD.slit], [Math.PI / 2 + SHIELD.slit, Math.PI]]) {
    atEye(new THREE.Mesh(new THREE.SphereGeometry(SHIELD.r, 64, 8, 0, TAU, from, to - from), shade)).renderOrder = 20;
  }
  const sting = new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (pen, w, h) => {
      const fall = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      fall.addColorStop(0, 'rgba(255, 255, 255, 1)');
      fall.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
      fall.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pen.fillStyle = fall;
      pen.fillRect(0, 0, w, h);
    }),
    transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false,
  });
  const burst = atEye(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), sting));
  burst.position.set(0, 0, -0.2);
  burst.renderOrder = 21;
  const tallyCanvas = document.createElement('canvas');
  tallyCanvas.width = 256;
  tallyCanvas.height = 48;
  const tallyTexture = new THREE.CanvasTexture(tallyCanvas);
  tallyTexture.colorSpace = THREE.SRGBColorSpace;
  const tally = atEye(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.019), new THREE.MeshBasicMaterial({ map: tallyTexture, transparent: true, depthTest: false, depthWrite: false, fog: false })));
  tally.position.set(0, -0.032, -0.2);
  tally.renderOrder = 21;
  const feel = atEye(new THREE.Mesh(new THREE.SphereGeometry(SHIELD.r * 0.85, 8, 6), new THREE.MeshBasicMaterial({ side: THREE.BackSide, colorWrite: false, depthTest: false, depthWrite: false })));
  feel.renderOrder = 19;
  zone.add(shield);
  const worn = { bench: helmet, shield, shade, burst, tally: { canvas: tallyCanvas, texture: tallyTexture, drawn: null }, on: false, seen: { on: 0, click: 0 }, taps: [], next: 0, live: null, turned: 0, stung: 0, flashAt: -10 };
  shield.userData.worn = worn;                      // for a test to read how the training stands

  return {
    lampFlicker: flicker,
    table: game,
    helmet: worn,
    remote: { group: remote, eye, flash, bolt, shots: 0, firedAt: -10, aim: new THREE.Vector3(), from: new THREE.Vector3(), asked: 0, near: false },
    station: { canvas: screenCanvas, texture: screenTexture, drawn: null, lamps: stationLamps, warning, alarm: null },
  };
}

// The game on the table, as the last room built has it, for the words shown when a cell or a
// piece is pointed at.
let table = null;
// A click on the helmet or on its shield, noted once for each time the control is worked.
function wear(own, what, state) {
  const helmet = own?.helmet;
  if (!helmet || helmet.seen[what] === state.count) return;
  helmet.seen[what] = state.count;
  helmet.taps.push(what);
}

// The tally inside the shield: bolts turned aside and bolts that stung.
function paintTally(pen, w, h, turned, stung) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(10, 8, 6, 0.6)';
  pen.fillRect(0, 0, w, h);
  text(pen, `TURNED ${turned}`, w * 0.27, h / 2, { font: '600 26px monospace', color: '#A8DCFF', align: 'center', base: 'middle' });
  text(pen, `STUNG ${stung}`, w * 0.75, h / 2, { font: '600 26px monospace', color: '#FF7A5A', align: 'center', base: 'middle' });
}

// A click on the board, noted once for each time a control is worked, for idle to play.
function tap(own, id, state, what) {
  const game = own?.table;
  if (!game || game.seen[id] === state.count) return;
  game.seen[id] = state.count;
  game.taps.push(what);
}

// What pointing at a cell or a piece says, as the game stands.
function tipFor(cell, piece = -1) {
  const game = table;
  if (!game) return '';
  if (game.phase === 'over') return 'Dejarik: click for a new game';
  if (game.phase !== 'yours') return 'Dejarik: the ship is moving';
  const at = piece >= 0 ? game.pieces[piece].cell : cell;
  const move = game.legal.find((entry) => entry.to === at);
  const there = game.pieces.findIndex((entry) => !entry.taken && entry.cell === at);
  if (move) return move.take >= 0 ? `Dejarik: take the ${PIECES[move.take].name} here` : 'Dejarik: move here';
  if (there >= 0) return `${PIECES[there].name}, ${KINDS[PIECES[there].kind].words}${PIECES[there].side ? ' (the ship\'s)' : ': pick it'}`;
  return 'Dejarik: your move, pick one of your blue-based pieces';
}

export const controls = [
  { id: 'hold-couch', part: 'falcon-couch', kind: 'seat', act: 'sit', label: 'Couch: sit at the dejarik table', seat: { eye: COUCH_SEAT.eye, look: COUCH_SEAT.look } },
  { id: 'hold-dejarik', part: 'falcon-dejarik', kind: 'table', label: 'Dejarik table: start a new game', seconds: 0.3, move: (p, own, state) => tap(own, 'rim', state, { fresh: true }) },
  ...Array.from({ length: 25 }, (_, cell) => ({
    id: `hold-dejarik-cell-${cell}`, part: `falcon-dejarik-cell-${cell}`, kind: 'cell', label: 'Dejarik board', seconds: 0.2,
    tip: () => tipFor(cell), move: (p, own, state) => tap(own, `cell${cell}`, state, { cell }),
  })),
  ...PIECES.map((entry, piece) => ({
    id: `hold-dejarik-piece-${piece}`, part: `falcon-dejarik-piece-${piece}`, kind: 'piece', label: `Dejarik piece: ${entry.name}`, seconds: 0.2,
    tip: () => tipFor(-1, piece), move: (p, own, state) => tap(own, `piece${piece}`, state, { piece }),
  })),
  { id: 'hold-remote', part: 'falcon-remote', kind: 'remote', label: 'Training remote: let it fire', seconds: 0.3, move: (p, own, state) => {
    if (own?.remote) own.remote.asked = state.count;
  } },
  { id: 'hold-helmet', part: 'falcon-helmet', kind: 'helmet', label: 'Practice helmet: put it on, blast shield down, and train blind against the remote', seconds: 0.2, move: (p, own, state) => wear(own, 'on', state) },
  { id: 'hold-visor', part: 'falcon-helmet-visor', kind: 'visor', label: 'Blast shield down: click as you feel a bolt close in; click between bolts to take the helmet off', seconds: 0.2, move: (p, own, state) => wear(own, 'click', state) },
  { id: 'hold-station', part: 'falcon-hold-station', kind: 'screen', act: 'sessions', label: 'Engineering station: the sessions aboard', seconds: 0.4 },
  { id: 'hold-chair', part: 'falcon-hold-chair', kind: 'seat', act: 'sit', label: 'Station chair: sit at the engineering station', seat: { eye: STATION_CHAIR.eye, look: STATION_CHAIR.look, stand: STATION_CHAIR.stand } },
];

const ALARM = new THREE.Color('#FF2A1A');
const DARK = new THREE.Color('#3A0E0A');

///////////////
// The dejarik game
///////////////

// The game: the owner's blue-based pieces against the ship's amber, a move each in turn.
// A piece steps up to its reach through empty cells and takes an enemy piece by stepping onto it,
// when its bite is at least the other's hide. Whoever loses every piece, or has no move on their
// turn, has lost; after LONGEST moves the side with more worth left on the board wins.

// Every move the piece `i` can make: [{ piece, to, take, from }], take the piece taken or -1.
function movesOf(pieces, i) {
  const me = pieces[i];
  const kind = KINDS[me.kind];
  const at = new Map();
  pieces.forEach((entry, k) => { if (!entry.taken) at.set(entry.cell, k); });
  const out = [];
  const seen = new Set([me.cell]);
  let edge = [me.cell];
  for (let step = 0; step < kind.reach; step += 1) {
    const next = [];
    for (const c of edge) {
      for (const n of NEXT[c]) {
        if (seen.has(n)) continue;
        seen.add(n);
        const there = at.get(n);
        if (there === undefined) {
          out.push({ piece: i, to: n, take: -1, from: me.cell });
          next.push(n);
        } else if (pieces[there].side !== me.side && kind.bite >= KINDS[pieces[there].kind].hide) {
          out.push({ piece: i, to: n, take: there, from: me.cell });
        }
      }
    }
    edge = next;
  }
  return out;
}
const movesFor = (pieces, side) => pieces.flatMap((entry, i) => (entry.side === side && !entry.taken ? movesOf(pieces, i) : []));
const after = (pieces, move) => pieces.map((entry, i) => ({ ...entry, cell: i === move.piece ? move.to : entry.cell, taken: entry.taken || i === move.take }));
const worthOf = (pieces, side) => pieces.reduce((sum, entry) => sum + (entry.side === side && !entry.taken ? KINDS[entry.kind].worth : 0), 0);

// The ship's move: the best take it can make, less what the owner could take back at once, and
// otherwise closing on a piece it can take. Ties fall by a fixed table, so a game can be replayed.
function shipMove(pieces, ply) {
  let best = null;
  let most = -Infinity;
  movesFor(pieces, 1).forEach((move, n) => {
    const next = after(pieces, move);
    let score = move.take >= 0 ? 10 * KINDS[pieces[move.take].kind].worth : 0;
    const back = movesFor(next, 0).filter((entry) => entry.take >= 0).map((entry) => KINDS[next[entry.take].kind].worth);
    score -= 8 * Math.max(0, ...back);
    const kind = KINDS[pieces[move.piece].kind];
    const prey = next.filter((entry) => entry.side === 0 && !entry.taken && kind.bite >= KINDS[entry.kind].hide).map((entry) => STEPS[move.to][entry.cell]);
    if (prey.length) score -= 0.6 * Math.min(...prey);
    score += 0.4 * hash(ply * 31 + n);
    if (score > most) {
      most = score;
      best = move;
    }
  });
  return best;
}

// Set the pieces out for a new game.
function fresh(game) {
  game.pieces.forEach((entry, i) => {
    entry.cell = PIECES[i].cell;
    entry.taken = false;
    entry.mesh.visible = true;
    entry.mesh.scale.setScalar(1);
    entry.mesh.rotation.set(0, 0, 0);
    stand(game, entry);
  });
  Object.assign(game, { phase: 'yours', result: null, selected: -1, legal: [], last: null, moving: null, plies: 0 });
}

// A piece put on its cell, facing across the board toward the other side's start (the owner's
// start round bearing PI / 2 about the table, the ship's round -PI / 2).
function stand(game, entry) {
  const [x, z] = cellAt(entry.cell);
  entry.mesh.position.set(game.at[0] + x, ON_BOARD, game.at[1] + z);
  entry.mesh.rotation.set(0, entry.side === 0 ? Math.PI / 2 : -Math.PI / 2, 0);
}

// The game ends when a side has lost every piece, has no move on its turn, or the moves run out.
function settle(game, toMove) {
  const plain = (side) => game.pieces.some((entry) => entry.side === side && !entry.taken);
  let result = null;
  if (!plain(1)) result = 'win';
  else if (!plain(0)) result = 'loss';
  else if (!movesFor(game.pieces, toMove).length) result = toMove === 0 ? 'loss' : 'win';
  else if (game.plies >= LONGEST) {
    const [mine, theirs] = [worthOf(game.pieces, 0), worthOf(game.pieces, 1)];
    result = mine > theirs ? 'win' : mine < theirs ? 'loss' : 'drawn';
  }
  if (result) {
    game.phase = 'over';
    game.result = result;
  }
  return !!result;
}

function begin(game, move, t) {
  game.moving = { ...move, start: t, side: game.pieces[move.piece].side };
  game.phase = 'moving';
  game.selected = -1;
  game.legal = [];
}

// The owner's click: pick one of their pieces, then a cell it can go to.
function click(game, what, t) {
  if (what.fresh || game.phase === 'over') {
    fresh(game);
    return;
  }
  if (game.phase !== 'yours') return;
  const cell = what.piece !== undefined ? game.pieces[what.piece].cell : what.cell;
  const move = game.legal.find((entry) => entry.to === cell);
  if (move) {
    begin(game, move, t);
    return;
  }
  const there = game.pieces.findIndex((entry) => !entry.taken && entry.cell === cell);
  game.selected = there >= 0 && game.pieces[there].side === 0 ? there : -1;
  game.legal = game.selected >= 0 ? movesOf(game.pieces, game.selected) : [];
}

const smooth = (p) => p * p * (3 - 2 * p);
const between = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

// A move as it plays: a hop from cell to cell; or, for a take, the taker closes in, lifts the
// other piece high over its head, and throws it down off the edge of the board.
function playMove(game, t) {
  const move = game.moving;
  const piece = game.pieces[move.piece];
  const [tx, tz] = game.at;
  const [fx, fz] = cellAt(move.from);
  const [gx, gz] = cellAt(move.to);
  const long = move.take >= 0 ? TAKE_TIME : STEP_TIME;
  const p = Math.min(1, (t - move.start) / long);
  piece.mesh.rotation.y = Math.atan2(-(gx - fx), -(gz - fz));
  if (move.take < 0) {
    const k = smooth(p);
    piece.mesh.position.set(tx + fx + (gx - fx) * k, ON_BOARD + Math.sin(Math.PI * p) * 0.06, tz + fz + (gz - fz) * k);
  } else {
    // Up to the other piece, most of the way; then into its cell once it is thrown.
    const k = 0.7 * smooth(between(p, 0, 0.3)) + 0.3 * smooth(between(p, 0.72, 1));
    const [px, pz] = [fx + (gx - fx) * k, fz + (gz - fz) * k];
    piece.mesh.position.set(tx + px, ON_BOARD + 0.02 * Math.sin(Math.PI * between(p, 0.3, 0.72)), tz + pz);
    const victim = game.pieces[move.take].mesh;
    const lift = smooth(between(p, 0.3, 0.55));
    const throwing = between(p, 0.68, 1);
    const [ox, oz] = [gx / Math.hypot(gx, gz || 1e-6), gz / Math.hypot(gx, gz || 1e-6)];
    const overhead = [px, ON_BOARD + 0.2, pz];
    const outside = [ox * 0.75, ON_BOARD - 0.2, oz * 0.75];
    if (throwing <= 0) {
      victim.position.set(tx + gx + (overhead[0] - gx) * lift, ON_BOARD + (overhead[1] - ON_BOARD) * lift, tz + gz + (overhead[2] - gz) * lift);
      victim.rotation.z = Math.PI * lift;
    } else {
      const s = throwing * throwing;
      victim.position.set(tx + overhead[0] + (outside[0] - overhead[0]) * throwing, overhead[1] + 0.05 * Math.sin(Math.PI * throwing) - (overhead[1] - outside[1]) * s, tz + overhead[2] + (outside[2] - overhead[2]) * throwing);
      victim.rotation.z = Math.PI + 4 * throwing;
      victim.scale.setScalar(Math.max(0.05, 1 - 0.8 * throwing));
    }
  }
  if (p < 1) return;
  piece.cell = move.to;
  stand(game, piece);
  if (move.take >= 0) game.pieces[move.take].taken = true;
  for (const entry of game.pieces) entry.mesh.visible = !entry.taken;
  game.last = { from: move.from, to: move.to, side: move.side };
  game.moving = null;
  game.plies += 1;
  const next = move.side === 0 ? 1 : 0;
  if (settle(game, next)) return;
  game.phase = next === 1 ? 'thinking' : 'yours';
  game.thinkFrom = t;
}

function playTable(t, table) {
  for (const what of table.taps.splice(0)) click(table, what, t);
  if (table.phase === 'moving') playMove(table, t);
  if (table.phase === 'thinking' && t - table.thinkFrom > THINK) {
    const move = shipMove(table.pieces, table.plies);
    if (move) begin(table, move, t);
    else settle(table, 1);
  }
  // The board is painted again only when what it shows has changed.
  const key = JSON.stringify([table.phase, table.moving?.side, table.result, table.selected, table.legal.map((entry) => entry.to), table.last]);
  if (key !== table.drawn) {
    table.drawn = key;
    paintBoard(table.boardCanvas.getContext('2d'), table.boardCanvas.width, table.boardCanvas.height, table);
    table.boardTexture.needsUpdate = true;
    paintBanner(table.bannerCanvas.getContext('2d'), table.bannerCanvas.width, table.bannerCanvas.height, table.result);
    table.bannerTexture.needsUpdate = true;
    table.banner.visible = !!table.result;
  }
  // The banner bobs a little over the board.
  if (table.banner.visible) table.banner.position.y = 1.12 + 0.015 * Math.sin(t * 2);
  // The holograms flicker a little, as projected light does; the chosen piece glows brighter.
  const flick = 0.8 + 0.06 * Math.sin(t * 23) + (Math.sin(t * 3.1) > 0.97 ? -0.25 : 0);
  table.pieces.forEach((entry, i) => {
    entry.hologram.opacity = flick;
    entry.hologram.emissiveIntensity = i === table.selected ? 0.95 + 0.25 * Math.sin(t * 8) : 0.55;
  });
  table.haze.material.opacity = 0.12 + 0.04 * Math.sin(t * 5.3);
}

// The remote drifts in slow loops and turns; worked, it fires a little red bolt at the owner's
// chest with a flash at its emitter.
// Where the remote waits in its `n`th stop: about its spot, a little up or down.
const stopAt = (n) => [REMOTE_AT[0] + 0.6 * (spin(n * 3.1) - 0.5) * 2, 1.35 + 0.35 * spin(n * 5.7), REMOTE_AT[1] + 0.6 * (spin(n * 7.3) - 0.5) * 2];
const spin = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const STOP = 1.7;                                   // seconds from one dart to the next
const DART = 0.22;                                  // seconds a dart takes

function playRemote(t, remote, drive, helmet) {
  const g = remote.group;
  const blind = !!helmet?.on;
  // Darts and stops: still for most of each STOP, then a quick dart to the next.
  const n = Math.floor(t / STOP);
  const into = t - n * STOP;
  const k = into < DART ? (into / DART) * (into / DART) * (3 - (2 * into) / DART) : 1;
  const [a, b] = [stopAt(n - 1), stopAt(n)];
  g.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 0.015 * Math.sin(t * 9), a[2] + (b[2] - a[2]) * k);
  const feet = drive.feet;
  // With the shield down it keeps its distance, so its bolts have a flight to be felt in.
  if (blind && feet) {
    const [dx, dz] = [g.position.x - feet.x, g.position.z - feet.z];
    const off = Math.hypot(dx, dz);
    if (off < BLIND.keep) {
      const [ux, uz] = off > 0.01 ? [dx / off, dz / off] : [Math.sin(DOOR), Math.cos(DOOR)];
      g.position.x = feet.x + ux * BLIND.keep;
      g.position.z = feet.z + uz * BLIND.keep;
    }
  }
  if (feet) g.rotation.y = Math.atan2(feet.x - g.position.x, feet.z - g.position.z) + 0.3 * Math.sin(t * 0.7);
  // It fires on its own at the owner when they come within reach, now and then while they stay;
  // with the helmet's shield down it fires at its own pace wherever they are in the hold.
  const near = !blind && !!feet && drive.zone === 'hold' && Math.hypot(feet.x - g.position.x, feet.z - g.position.z) < 3.2;
  if (near && (!remote.near || t - remote.firedAt > 2.6 + 1.5 * spin(n))) remote.asked = remote.shots + 1;
  remote.near = near;
  if (blind && helmet.live === null && t >= helmet.next) {
    remote.asked = remote.shots + 1;
    helmet.next = t + BLIND.flight + BLIND.gap + BLIND.more * spin(remote.shots * 2.3 + 0.7);
  }
  if (remote.asked !== remote.shots) {
    remote.shots = remote.asked;
    remote.firedAt = t;
    remote.flight = blind ? BLIND.flight : 0.4;
    if (blind) helmet.live = t;
    remote.from.copy(g.position);
    if (feet) remote.aim.set(feet.x, (feet.y ?? 0) + 1.15, feet.z);
    else remote.aim.copy(g.position).add(new THREE.Vector3(0, -1, 1));
  }
  const since = t - remote.firedAt;
  remote.flash.position.copy(g.position);
  remote.flash.material.opacity = since < 0.2 ? 1 - since / 0.2 : 0;
  remote.eye.material.color.set(since < 0.5 || Math.sin(t * 4) > 0.6 ? '#FF4A2A' : '#5A1A10');
  // The bolt: about 0.4 seconds from the remote to the owner, a short streak, unseen with the
  // shield down.
  if (since < 0.4 && !blind) {
    const s = since / 0.4;
    const head = remote.from.clone().lerp(remote.aim, s);
    const tail = remote.from.clone().lerp(remote.aim, Math.max(0, s - 0.12));
    remote.bolt.visible = true;
    remote.bolt.position.copy(head).add(tail).multiplyScalar(0.5);
    remote.bolt.scale.set(1, Math.max(0.01, head.distanceTo(tail)), 1);
    remote.bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), head.clone().sub(tail).normalize());
  } else {
    remote.bolt.visible = false;
  }
}

// The helmet: put on, its shield comes down over the eye; a click late in a bolt's flight turns
// the bolt aside with a pale blue flash, a bolt let through stings red, and a click with no bolt
// coming takes the helmet off, as leaving the hold does. The shell warms red as a bolt closes in,
// so it can be felt coming.
const SHADE = new THREE.Color('#060607');
const WARM = new THREE.Color('#8A1A0C');
const TURNED = new THREE.Color('#A8DCFF');
const STUNG = new THREE.Color('#FF3A1A');
function playHelmet(t, helmet, drive) {
  if (!helmet) return;
  for (const what of helmet.taps.splice(0)) {
    if (what === 'on' && !helmet.on) {
      Object.assign(helmet, { on: true, next: t + 1.4, live: null, turned: 0, stung: 0, flashAt: -10 });
    } else if (what === 'click' && helmet.on) {
      if (helmet.live === null) helmet.on = false;
      else if (t - helmet.live >= BLIND.flight * (1 - BLIND.ward)) {
        helmet.turned += 1;
        helmet.live = null;
        helmet.flashAt = t;
        helmet.burst.material.color.copy(TURNED);
      }
    }
  }
  if (helmet.on && drive.zone !== 'hold') helmet.on = false;
  if (!helmet.on) helmet.live = null;
  if (helmet.live !== null && t - helmet.live > BLIND.flight) {
    helmet.stung += 1;
    helmet.live = null;
    helmet.flashAt = t;
    helmet.burst.material.color.copy(STUNG);
  }
  helmet.shield.visible = helmet.on;
  helmet.bench.visible = !helmet.on;
  if (!helmet.on) return;
  const close = helmet.live === null ? 0 : Math.min(1, (t - helmet.live) / BLIND.flight);
  helmet.shade.color.copy(SHADE).lerp(WARM, close ** 1.5);
  const key = `${helmet.turned} ${helmet.stung}`;
  if (key !== helmet.tally.drawn) {
    helmet.tally.drawn = key;
    paintTally(helmet.tally.canvas.getContext('2d'), helmet.tally.canvas.width, helmet.tally.canvas.height, helmet.turned, helmet.stung);
    helmet.tally.texture.needsUpdate = true;
  }
  const since = t - helmet.flashAt;
  helmet.burst.material.opacity = since < 0.35 ? 1 - since / 0.35 : 0;
  helmet.burst.scale.setScalar(1 + since * 1.5);
}

export function idle(t, own, drive = {}) {
  if (!own?.table) return;
  own.lampFlicker(t);
  playTable(t, own.table);
  playRemote(t, own.remote, drive, own.helmet);
  playHelmet(t, own.helmet, drive);
  // The station's display: repainted only when the sessions change, and twice a second while one
  // waits on the owner, so its row blinks.
  const sessions = drive.sessions ?? [];
  const alarm = !!drive.cloister;
  const blink = alarm && Math.floor(t * 2) % 2 === 1;
  const key = JSON.stringify([!!drive.empty, blink, sessions.map((entry) => [entry.key, entry.name, entry.status])]);
  const station = own.station;
  if (key !== station.drawn) {
    station.drawn = key;
    const canvas = station.canvas;
    paintSessions(canvas.getContext('2d'), canvas.width, canvas.height, sessions, !!drive.empty, blink);
    station.texture.needsUpdate = true;
  }
  // The station's lamps flash red and the lamp over the door pulses while a session waits.
  const flash = Math.floor(t * 4) % 2 === 0;
  if (alarm || station.alarm !== alarm) {
    station.alarm = alarm;
    station.lamps.forEach(({ lamp, ink }, i) => lamp.material.color.copy(alarm ? ((i % 2 === 0) === flash ? ALARM : DARK) : ink));
    station.warning.material.color.copy(DARK).lerp(ALARM, alarm ? 0.5 + 0.5 * Math.sin(t * 2.4 * Math.PI * 2) : 0);
  }
}
