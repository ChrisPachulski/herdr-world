// The Planet Express ship's own materials and fittings, shared by every file in this folder: the
// palette, the inside's surfaces, a batch that merges static parts by material, the bar helper,
// and the canvas drawings (the company's logo, the green doors, the console panels and faces, the
// package stamp, the diamond floor plate and the hazard stripes).
//
// The colours are the show's flat cartoon ones. The hull's green is "Electric Mucus" (Bender's
// Game), the fins a darker green and the bumper red-orange (Volpin Props' build of the ship); the
// engine burns blue and the logo is the roundel on the main fin ("The Problem with Popplers" and
// the opening titles). The bridge is taken from frames of "The Problem with Popplers" on the fan
// wiki: green walls and vault with yellow-green strip lamps in dark green housings, an olive frame
// round the window's panes, dark slate consoles with teal tops, blue keypads and rows of round
// buttons, tan padded chairs on dark pedestals, red twin tanks and grey pipes on the walls, and a
// dark grey-green deck. The corridor, the hold and the lounge are not shown in those frames; their
// colours are chosen to sit with the bridge's.
//
// The rebuild's colours (SOURCE below) are read off the reference frames in the ship's board
// (refs/planetexpress/board.md); design.md gives each frame. `cel` is the show's colours: outside,
// flat bands of light and shade with an emissive floor, so a face turned from every lamp is still its
// colour; aboard, the same colour in the grain of a real surface, lit by the room's lamps and fill.
// `ink` is a dark outline round a shape.
import { THREE, std, basic, place, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { palette, wear } from '../../../storyboard/shipkit.js';

export const PAL = {
  mucus: '#58D68A',                                 // the hull, a saturated mint (frames of the opening titles)
  fin: '#2F8C58',                                   // the fins, dark green trim
  bumper: '#D5432F',                                // the bumper, the accent, the fins' tips
  tan: '#C9B48A',                                   // the windscreen's surround, the porthole rims
  gray: '#8A8F94',                                  // the gear, the nozzles, the crane
  glassBlue: '#8DB4C6',                             // the hull's glass, seen from outside: pale, smoky
  wall: '#A9D3B6',                                  // the inside's walls
  panel: '#7FB495',                                 // wall panels
  trim: '#2F5E57',                                  // trim and rails
  deck: '#6B6F73',                                  // the corridor's floor
  bridgeWall: '#5FA882',                            // the bridge's walls and vault
  bridgeVault: '#3F7F63',                           // the vault's housings, the bridge's darker green
  bridgeDeck: '#4C5C57',                            // the bridge's floor, dark grey-green
  frame: '#8A8450',                                 // the olive frame round the window's panes
  console: '#2F4452',                               // the consoles' bodies, dark slate
  consoleTop: '#3E8C8E',                            // their teal tops
  face: '#18232B',                                  // their faces
  keypad: '#3C6FD0',                                // the blue keypads
  red: '#FF4B3E',
  yellow: '#FFD24A',
  green: '#6DFFA8',
  blue: '#6CC6FF',
  chair: '#A88A4C',                                 // the tan padded chairs
  chairSeam: '#6E5A30',                             // their seams and piping
  pedestal: '#3A4248',                              // the chairs' dark pedestals
  wheel: '#2A2E35',                                 // the helm's wheel
  grip: '#7A2230',                                  // its maroon grips
  tank: '#A8302C',                                  // the red tanks on the bridge's walls
  crew: '#9A7E46',                                  // the crew seats, the same tan
  couch: '#8E3B4A',
  wood: '#7A4E2C',
  cardboard: '#B98D5A',
  hazard: '#F2C230',
  ink: '#1A1A1A',
  cream: '#F2EBC4',                                 // the logo's band
  logoRed: '#C9302A',                               // the logo's disc
  darkMatter: '#E9DDFF',                            // the engine's flash
  burn: '#7FB2FF',                                  // the engine's burn, blue as in the show
  lamp: '#FFF1D6',                                  // warm white light
};
// The colours of the frames, for the rebuild.
export const SOURCE = {
  hull: '#5DE583',                                  // the hull lit, a bright mint (01, 05, 07, 09)
  hullShade: '#2F8D51',                             // its shade band, and the belly's cel band (01, 43)
  fin: '#10905E',                                   // the fins, teal green
  finFace: '#23B991',                               // the lower fins' lit faces
  cream: '#D7E6A9',                                 // the bell, the trim, the grille, the hatch panels, the root rings
  stripe: '#D33A2C',                                // the stripe, the fin tips, the spine's band
  glass: '#22303A',                                 // the portholes' dark glass
  rim: '#BFC6B4',                                   // their cream-grey rims
  nozzle: '#1B2BD7',                                // the nozzles' blue-white glow at full burn, its blue
  ink: '#14231C',                                   // the outlines and the stencils
  olive: '#6F7A35',                                 // the bridge's olive (21, 27) and the doors' frames
  oliveDeep: '#4D5A2B',                             // its shade
  teal: '#2F7F74',                                  // the bridge's teal walls (25)
  maroon: '#6A2630',                                // the hall's deck (16, 30)
  panelTan: '#C8B68A',                              // the hall's tan wall panels
  hullWall: '#8FB9A0',                              // the curved hull wall inside, riveted
  tube: '#DDF07A',                                  // the yellow-green tube lights
  ovalBlue: '#5FB3FF',                              // the blue oval strips over the window (21)
  magenta: '#E03AA8',                               // the triangle lamps (21)
  doorBlue: '#3D6FC4',                              // the bridge's arched double door (24)
  cushion: '#6B4528',                               // the captain's quilted brown cushion (27)
  holdGrey: '#7D8285',                              // the hold's ribs and walls (36, 37)
  plank: '#8A6A45',                                 // its planked floor
  crate: '#A77B47',                                 // the wooden crates
  gameBlue: '#3E5FBF',                              // the game room (38)
  keypad: '#D9D24A',                                // the doors' keypads
};
export const HULL_PAINT = { hull: PAL.mucus, plate: '#4FB57E', dark: '#34423B', rough: 0.45 };
export const LANDING = {
  tread: '#737B78',
  edge: '#36433E',
  skid: '#187B52',
  sleeve: '#C3C692',
  rod: '#444D4A',
  cradle: '#5A5671',
  bearing: '#30323E',
};
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Materials
///////////////

let shared = null;
// The surfaces the inside is lined and fitted with, made once and shared by every part.
export function surfaces() {
  if (shared) return shared;
  shared = {
    wall: finish(std(PAL.wall, { flat: false, side: THREE.DoubleSide }), 'plating'),
    panel: finish(std(PAL.panel), 'plating'),
    trim: finish(std(PAL.trim), 'enamel'),
    chrome: finish(std('#C8D0D4', { metal: 0.7 }), 'metal'),
    deck: finish(std(PAL.deck), 'tiles'),
    console: finish(std(PAL.console), 'enamel'),
    top: finish(std(PAL.consoleTop), 'enamel'),
    face: finish(std(PAL.face), 'enamel'),
    keypad: finish(std(PAL.keypad), 'enamel'),
    seat: finish(std(PAL.chair), 'hide'),
    crew: finish(std(PAL.crew), 'hide'),
    gray: finish(std(PAL.gray, { metal: 0.3 }), 'metal'),
    door: finish(std('#6E9483'), 'enamel'),
    glass: basic('#CFEFFF', { opacity: 0.12 }),
  };
  return shared;
}

const lamps = new Map();
// A lamp that glows in its own colour, unlit by the room.
export function lit(color) {
  if (!lamps.has(color)) lamps.set(color, basic(color, { fog: false }));
  return lamps.get(color);
}

///////////////
// Building
///////////////

// How a plain box's 36 loose corners give its middle and three half axes: the corners at +++, -++,
// +-+ and ++-, the one opposite the first, and the three others that tell a true box from a tapered one.
const BOX = { all: 0, x: 8, y: 1, z: 2, none: 7, checks: [[4, 1, -1, -1], [6, -1, 1, -1], [10, -1, -1, 1]] };

// A plain box, already placed, with its twelve edges and eight corners cut back inside its size. Each
// bevel carries the normals of the faces it joins, so the light rolls round the edge and the faces
// stay flat. With `joined`, only the four edges along its depth are eased and its two ends stay square,
// for a length that runs on into the next. A sliver, a stud or a box somebody has reshaped is returned as it was.
function eased(box, joined) {
  const at = box.attributes.position;
  if (at.count !== 36) return box;
  const point = (i) => new THREE.Vector3().fromBufferAttribute(at, i);
  const first = point(BOX.all);
  const middle = first.clone().add(point(BOX.none)).multiplyScalar(0.5);
  const axes = [BOX.x, BOX.y, BOX.z].map((i) => first.clone().sub(point(i)).multiplyScalar(0.5));
  const spot = (signs) => axes.reduce((sum, axis, k) => sum.addScaledVector(axis, signs[k]), middle.clone());
  if (BOX.checks.some(([i, ...signs]) => spot(signs).distanceTo(point(i)) > 1e-4)) return box;
  const half = axes.map((axis) => axis.length());
  const thin = Math.min(...half);
  if (thin < 0.007 || Math.max(...half) < 0.035) return box;
  const out = axes.map((axis, k) => axis.clone().divideScalar(half[k]));
  if (Math.abs(out[0].dot(out[1])) + Math.abs(out[1].dot(out[2])) + Math.abs(out[2].dot(out[0])) > 1e-3) return box;
  const ease = Math.min(0.022, thin * 0.36);
  const position = [];
  const normal = [];
  // The corner of face d nearest the box's corner `signs`, drawn in from the edges round the face.
  const corner = (d, signs) => spot(signs.map((s, k) => (k === d || (joined && k === 2) ? s : s * (1 - ease / half[k]))));
  const face = (d, s) => out[d].clone().multiplyScalar(s);
  const triangle = (points, normals) => {
    const turn = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0]));
    const order = turn.dot(normals[0].clone().add(normals[1]).add(normals[2])) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const i of order) {
      position.push(...points[i].toArray());
      normal.push(...normals[i].toArray());
    }
  };
  const quad = (points, normals) => {
    triangle([points[0], points[1], points[2]], [normals[0], normals[1], normals[2]]);
    triangle([points[0], points[2], points[3]], [normals[0], normals[2], normals[3]]);
  };
  for (const [d, e, f] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
    const signs = (a, b, c) => [0, 1, 2].map((k) => (k === d ? a : k === e ? b : c));
    for (const s of [-1, 1]) {
      const n = face(d, s);
      quad([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => corner(d, signs(s, b, c))), [n, n, n, n]);
      if (!joined || f === 2) for (const r of [-1, 1]) {
        const m = face(e, r);
        quad([corner(d, signs(s, r, -1)), corner(d, signs(s, r, 1)), corner(e, signs(s, r, 1)), corner(e, signs(s, r, -1))], [n, n, m, m]);
      }
    }
  }
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    triangle([0, 1, 2].map((d) => corner(d, [i, j, k])), joined ? [face(2, k), face(2, k), face(2, k)] : [face(0, i), face(1, j), face(2, k)]);
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
}

// A cylinder with more faces round it, laid where the given one lies, however that was turned or
// moved since it was made; a part turn, or one somebody has reshaped, is returned as it was. Few sides on
// a stout one are meant (a hexagon), and stay.
function rounder(given) {
  const { radiusTop, radiusBottom, height, radialSegments: sides, heightSegments, openEnded, thetaStart, thetaLength } = given.parameters;
  const r = Math.max(radiusTop, radiusBottom);
  const count = r >= 0.08 ? 20 : r >= 0.03 ? 14 : 10;
  if (sides >= count || sides < (r < 0.05 ? 5 : 8) || r < 0.008 || thetaLength < Math.PI * 2 - 1e-6) return given;
  const make = (n) => new THREE.CylinderGeometry(radiusTop, radiusBottom, height, n, heightSegments, openEnded, thetaStart, thetaLength);
  const plain = make(sides).attributes.position;
  const now = given.attributes.position;
  if (plain.count !== now.count) return given;
  // The move from the plain cylinder to the given one, read off its foot and top rings.
  const ends = (at) => {
    const point = (i) => new THREE.Vector3().fromBufferAttribute(at, i);
    const mean = (from) => Array.from({ length: sides }, (_, i) => point(from + i)).reduce((sum, p) => sum.add(p)).divideScalar(sides);
    const wide = radiusTop >= radiusBottom ? 0 : (sides + 1) * heightSegments;
    const [top, foot] = [mean(0), mean((sides + 1) * heightSegments)];
    const hub = wide ? foot : top;
    const quarter = Math.max(1, Math.round(sides / 4));
    const [a, b] = [point(wide).sub(hub), point(wide + quarter).sub(hub)];
    return new THREE.Matrix4().makeBasis(a, top.clone().sub(foot), b).setPosition(top);
  };
  const move = ends(now).multiply(ends(plain).invert());
  const probe = new THREE.Vector3();
  const seen = new THREE.Vector3();
  for (let i = 0; i < plain.count; i += 1) {
    if (probe.fromBufferAttribute(plain, i).applyMatrix4(move).distanceTo(seen.fromBufferAttribute(now, i)) > 1e-4) return given;
  }
  return make(count).applyMatrix4(move);
}

// Whether a part in this material is seen as a solid the light rolls round: not a lamp, not a face
// with a drawing on it, and not the hull outside, which keeps the show's flat bands.
const solid = (material) => material.isMeshStandardMaterial && !material.flatShading && !material.map;

// Static parts, gathered by material and merged into one mesh each when done: a room with many
// small parts stays at a few draw calls. Boxes and bars come out with eased edges, and cylinders round.
export function batch() {
  const lots = new Map();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  // Add a geometry, placed at x, y, z and turned (yaw ry, then pitch rx, then roll rz).
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    euler.set(rx, ry, rz, 'YXZ');
    return lay(geometry, material, matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler), one));
  }
  // Add a geometry already placed by a matrix. A box laid so is a length of a rib, a rail or a frame,
  // and keeps its ends square to meet the next.
  function put(geometry, material, placed) {
    return lay(geometry, material, placed, true);
  }
  function lay(geometry, material, placed, joined = false) {
    const round = solid(material);
    const from = round && geometry.type === 'CylinderGeometry' ? rounder(geometry) : geometry;
    let g = from.index ? from.toNonIndexed() : from;
    g.applyMatrix4(placed);
    if (round && geometry.type === 'BoxGeometry') g = eased(g, joined);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  }
  // A box of w by h running from a to b, longer by `grow` so that corners close.
  function bar(a, b, w, h, material, grow = 0) {
    put(new THREE.BoxGeometry(w, h, 1), material, barMatrix(a, b, grow));
  }
  // Merge everything added into `parent`, one mesh for each material. Returns the meshes.
  function done(parent, shadow = false) {
    const made = [];
    for (const [material, list] of lots) {
      const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
      const position = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      const uv = new Float32Array(count * 2);
      let k = 0;
      for (const g of list) {
        position.set(g.attributes.position.array, k * 3);
        normal.set(g.attributes.normal.array, k * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
        k += g.attributes.position.count;
        g.dispose();
      }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(position, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      merged.computeBoundingSphere();
      made.push(place(parent, new THREE.Mesh(merged, material), 0, 0, 0, shadow));
    }
    lots.clear();
    return made;
  }
  return { add, put, bar, done };
}

const ALONG = new THREE.Vector3(0, 0, 1);
// The matrix that stretches a unit-long box along z into a bar from a to b.
export function barMatrix(a, b, grow = 0) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const length = way.length() + grow;
  const at = from.clone().addScaledVector(way, 0.5);
  const turn = new THREE.Quaternion().setFromUnitVectors(ALONG, way.normalize());
  return new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, length));
}

// What of a zone lies behind its door: every part of it but the door's leaves and the lamps (which
// the cabin pools and lights by itself). A room hides these while its door is shut and the owner
// is outside it, so that from the corridor a shut door costs no more than its leaves.
export function behind(zone, leaves) {
  const keep = new Set(leaves.map(({ leaf }) => leaf));
  return zone.children.filter((child) => !keep.has(child) && !child.isPointLight);
}

// A padded block w wide, h tall and d deep, centred on the origin: a rounded rectangle of w by h
// with corners of radius r, its edges rounded over by `pad` front and back, as upholstery is.
export function cushion(w, h, d, r = 0.06, pad = Math.min(0.04, d / 3)) {
  const shape = new THREE.Shape();
  const hw = w / 2 - pad;
  const hh = h / 2 - pad;
  const c = Math.max(0.005, Math.min(r, hw, hh));
  shape.moveTo(-hw + c, -hh);
  shape.lineTo(hw - c, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + c);
  shape.lineTo(hw, hh - c);
  shape.quadraticCurveTo(hw, hh, hw - c, hh);
  shape.lineTo(-hw + c, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - c);
  shape.lineTo(-hw, -hh + c);
  shape.quadraticCurveTo(-hw, -hh, -hw + c, -hh);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - 2 * pad), bevelEnabled: true, bevelThickness: pad, bevelSize: pad, bevelSegments: 3, curveSegments: 4 });
  geometry.translate(0, 0, -(d - 2 * pad) / 2);
  return smoothNormals(geometry);
}

// Normals shaded smooth across the faces that meet at a point, but kept apart where faces meet at
// more than `crease` radians, so a padded shape reads soft and its flat faces stay flat.
export function smoothNormals(geometry, crease = 1.0) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  const at = g.attributes.position;
  const normal = g.attributes.normal;
  const faces = new Map();
  const key = (i) => `${Math.round(at.getX(i) * 1e4)},${Math.round(at.getY(i) * 1e4)},${Math.round(at.getZ(i) * 1e4)}`;
  for (let i = 0; i < at.count; i += 1) {
    const k = key(i);
    if (!faces.has(k)) faces.set(k, []);
    faces.get(k).push(i);
  }
  const own = new THREE.Vector3();
  const other = new THREE.Vector3();
  const sum = new THREE.Vector3();
  const out = new Float32Array(at.count * 3);
  const limit = Math.cos(crease);
  for (const list of faces.values()) {
    for (const i of list) {
      own.fromBufferAttribute(normal, i);
      sum.set(0, 0, 0);
      for (const j of list) {
        other.fromBufferAttribute(normal, j);
        if (own.dot(other) >= limit) sum.add(other);
      }
      sum.normalize();
      out.set([sum.x, sum.y, sum.z], i * 3);
    }
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}

// A bar of w by h running from a to b, as its own mesh.
export function bar(parent, a, b, w, h, material, grow = 0, shadow = false) {
  const mesh = place(parent, new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), material), 0, 0, 0, shadow);
  barMatrix(a, b, grow).decompose(mesh.position, mesh.quaternion, mesh.scale);
  return mesh;
}

// A padded chair, as on the show's bridge: tan upholstery on a dark pedestal, a seat cushion with
// a rolled front, a high rounded back wrapped by a bolster each side, a headrest, and padded arms
// on struts. `lamps` puts lit buttons on the arms. Built facing +z into a batch, at the origin;
// `back` and `low` take the parts above and below the seat, so the back can be left out of what
// the pointer picks.
export function paddedChair(low, back, s, lamps) {
  const pad = finish(std(PAL.chair, { flat: false }), 'hide');
  const seam = finish(std(PAL.chairSeam, { flat: false }), 'hide');
  const dark = finish(std(PAL.pedestal, { metal: 0.4, flat: false }), 'metal');
  // the pedestal: a round foot, the column and the swivel under the seat
  low.add(new THREE.CylinderGeometry(0.3, 0.36, 0.07, 20), dark, 0, 0.035, 0.03);
  low.add(new THREE.CylinderGeometry(0.075, 0.11, 0.34, 14), dark, 0, 0.24, 0.03);
  low.add(new THREE.CylinderGeometry(0.2, 0.16, 0.05, 18), dark, 0, 0.43, 0.03);
  // the seat, its rolled front and the piping round it
  low.add(cushion(0.62, 0.58, 0.15, 0.1, 0.05), pad, 0, 0.53, 0.06, 0, Math.PI / 2);
  low.add(new THREE.CylinderGeometry(0.075, 0.075, 0.58, 14).rotateZ(Math.PI / 2), pad, 0, 0.55, 0.33);
  low.add(new THREE.BoxGeometry(0.6, 0.02, 0.02), seam, 0, 0.47, 0.36);
  // the arms: a padded rest on a strut each side, a lit button panel at the front of each
  for (const side of [-1, 1]) {
    low.add(new THREE.BoxGeometry(0.05, 0.2, 0.05), dark, side * 0.36, 0.67, 0.18);
    low.add(new THREE.BoxGeometry(0.05, 0.2, 0.05), dark, side * 0.36, 0.67, -0.12);
    low.add(cushion(0.13, 0.11, 0.56, 0.04, 0.04), pad, side * 0.37, 0.8, 0.04);
    low.add(new THREE.BoxGeometry(0.1, 0.02, 0.15), s.trim, side * 0.37, 0.862, 0.22);
    if (lamps) for (let k = 0; k < 3; k += 1) low.add(new THREE.BoxGeometry(0.03, 0.016, 0.03), lit([PAL.green, PAL.yellow, PAL.red][(k + (side > 0 ? 0 : 1)) % 3]), side * 0.37, 0.874, 0.17 + k * 0.05);
  }
  // the back, leaning back a little: the main pad, a bolster up each side turned in, the
  // headrest over it, and on its rear the seam piping and the cross stitch the show draws there
  const lean = -0.14;
  back.add(cushion(0.6, 0.98, 0.17, 0.16, 0.05), pad, 0, 1.06, -0.24, 0, lean);
  for (const side of [-1, 1]) back.add(cushion(0.13, 0.86, 0.2, 0.06, 0.05), pad, side * 0.33, 1.0, -0.2, -side * 0.42, lean);
  back.add(cushion(0.46, 0.26, 0.16, 0.1, 0.05), pad, 0, 1.68, -0.33, 0, lean);
  back.add(cushion(0.5, 0.86, 0.02, 0.13, 0.008), seam, 0, 1.06, -0.338, 0, lean);
  for (const turn of [0.7, -0.7]) back.add(new THREE.BoxGeometry(0.018, 0.2, 0.012), seam, 0.16, 1.4, -0.4, 0, lean, turn);
}

///////////////
// Drawings
///////////////

// The Planet Express logo, the roundel the ship carries on its main fin: a black ring round a
// cream band with PLANET round its top and EXPRESS round its foot, and inside it a red disc with
// the company's ship in black silhouette flying up and to the right, three speed lines trailing
// behind it out past the band. It fills the smaller of the canvas's sides, centred.
export function peLogo(pen, w, h) {
  const r = Math.min(w, h) * 0.47;
  const cx = w / 2;
  const cy = h / 2;
  const disc = (radius, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(cx, cy, radius, 0, Math.PI * 2);
    pen.fill();
  };
  disc(r, PAL.ink);
  disc(r * 0.93, PAL.cream);
  disc(r * 0.6, PAL.ink);
  disc(r * 0.56, PAL.logoRed);
  // The name round the band: PLANET over the top reading left to right, EXPRESS under the foot.
  const size = Math.round(r * 0.26);
  pen.font = `900 ${size}px ${FACE}`;
  pen.fillStyle = PAL.ink;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const round = (word, middle, top) => {
    const ring = r * 0.765;
    const step = (top ? 0.215 : 0.2);
    [...word].forEach((letter, k) => {
      const a = middle + (top ? 1 : -1) * (k - (word.length - 1) / 2) * step;
      pen.save();
      pen.translate(cx + Math.cos(a) * ring, cy + Math.sin(a) * ring);
      pen.rotate(a + (top ? Math.PI / 2 : -Math.PI / 2));
      pen.fillText(letter, 0, 0);
      pen.restore();
    });
  };
  round('PLANET', -Math.PI / 2, true);
  round('EXPRESS', Math.PI / 2, false);
  pen.save();
  pen.translate(cx, cy);
  pen.rotate(-0.55);
  // The speed lines, from behind the ship out across the band and past the ring.
  pen.strokeStyle = PAL.ink;
  pen.lineCap = 'round';
  [-0.12, 0, 0.12].forEach((off, k) => {
    pen.lineWidth = r * (0.05 - k * 0.008);
    pen.beginPath();
    pen.moveTo(-r * 0.28, r * off);
    pen.lineTo(-r * (1.18 - Math.abs(off) * 1.2), r * off * 1.4);
    pen.stroke();
  });
  // The ship in silhouette: a fat bullet, fattest near the nose, tapering to the engine, its top
  // fin and two lower fins swept back.
  pen.fillStyle = PAL.ink;
  pen.beginPath();
  pen.moveTo(-r * 0.3, -r * 0.07);
  pen.quadraticCurveTo(r * 0.05, -r * 0.2, r * 0.32, -r * 0.12);
  pen.quadraticCurveTo(r * 0.47, -r * 0.05, r * 0.48, 0);
  pen.quadraticCurveTo(r * 0.47, r * 0.05, r * 0.32, r * 0.12);
  pen.quadraticCurveTo(r * 0.05, r * 0.2, -r * 0.3, r * 0.07);
  pen.closePath();
  pen.fill();
  for (const side of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(-r * 0.02, side * r * 0.12);
    pen.lineTo(-r * 0.36, side * r * 0.36);
    pen.lineTo(-r * 0.27, side * r * 0.06);
    pen.closePath();
    pen.fill();
  }
  // The window, picked out in the disc's red.
  pen.fillStyle = PAL.logoRed;
  pen.beginPath();
  pen.ellipse(r * 0.33, -r * 0.04, r * 0.06, r * 0.03, 0, 0, Math.PI * 2);
  pen.fill();
  pen.restore();
}

// A closed sliding door in a bulkhead: a pair of green leaves with a round window in each, a lit
// pad beside them and the door's name over it.
export function peDoor(label) {
  return (pen, w, h) => {
    pen.fillStyle = '#33433C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#6E9483';
    pen.fillRect(w * 0.08, h * 0.12, w * 0.84, h * 0.86);
    pen.strokeStyle = '#2B3530';
    pen.lineWidth = w * 0.02;
    pen.beginPath();
    pen.moveTo(w * 0.5, h * 0.12);
    pen.lineTo(w * 0.5, h);
    pen.stroke();
    pen.fillStyle = '#1C2A30';
    for (const x of [0.29, 0.71]) {
      pen.beginPath();
      pen.arc(w * x, h * 0.36, w * 0.09, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = '#7CE0B0';
    pen.fillRect(w * 0.8, h * 0.52, w * 0.07, h * 0.04);
    const font = fitFont(pen, label, w * 0.9, Math.round(h * 0.06), FACE, 800, 2);
    text(pen, label, w * 0.5, h * 0.08, { font, color: '#FFE1B4', align: 'center', track: '2px' });
  };
}

// One instrument panel on a console. `kind` picks what it shows: 'gauges', 'bars', 'scope', 'nav',
// 'keys', or 'quiet' for the plain ones at the lower left of the view, where the list of sessions
// is drawn.
export function dashPanel(kind) {
  return (pen, w, h) => {
    pen.fillStyle = kind === 'quiet' ? '#0C1311' : '#08110F';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#2E4A40';
    pen.lineWidth = h * 0.03;
    pen.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
    const gauge = (x, y, r, color, sweep) => {
      pen.lineWidth = r * 0.24;
      pen.strokeStyle = '#1F302A';
      pen.beginPath();
      pen.arc(x, y, r, Math.PI * 0.75, Math.PI * 2.25);
      pen.stroke();
      pen.strokeStyle = color;
      pen.beginPath();
      pen.arc(x, y, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * sweep));
      pen.stroke();
    };
    const label = (words, x, y, color = '#BFE8D2') => text(pen, words, x, y, { font: `700 ${Math.round(h * 0.11)}px ${FACE}`, color, align: 'center', track: '2px' });
    if (kind === 'gauges') {
      gauge(w * 0.2, h * 0.55, h * 0.22, '#FFB347', 0.7);
      gauge(w * 0.5, h * 0.55, h * 0.22, '#7CE0B0', 0.45);
      gauge(w * 0.8, h * 0.55, h * 0.22, '#FF6A4D', 0.85);
      label('FUEL', w * 0.2, h * 0.9);
      label('HULL', w * 0.5, h * 0.9);
      label('DARK MATTER', w * 0.8, h * 0.9, '#FF9C84');
    } else if (kind === 'bars') {
      const levels = [0.8, 0.55, 0.9, 0.35, 0.65, 0.75, 0.5];
      levels.forEach((level, i) => {
        pen.fillStyle = '#16251F';
        pen.fillRect(w * (0.1 + i * 0.115), h * 0.15, w * 0.07, h * 0.6);
        pen.fillStyle = i === 3 ? '#FF6A4D' : '#7CE0B0';
        pen.fillRect(w * (0.1 + i * 0.115), h * (0.75 - 0.6 * level), w * 0.07, h * 0.6 * level);
      });
      label('THRUST', w * 0.5, h * 0.92);
    } else if (kind === 'scope') {
      pen.strokeStyle = '#2F7A58';
      pen.lineWidth = h * 0.02;
      for (const r of [0.14, 0.26, 0.38]) {
        pen.beginPath();
        pen.arc(w * 0.5, h * 0.5, h * r, 0, Math.PI * 2);
        pen.stroke();
      }
      pen.strokeStyle = '#8CFFC4';
      pen.lineWidth = h * 0.03;
      pen.beginPath();
      pen.moveTo(w * 0.5, h * 0.5);
      pen.lineTo(w * 0.5 + h * 0.36, h * 0.3);
      pen.stroke();
      pen.fillStyle = '#FFD166';
      for (const [x, y] of [[0.36, 0.32], [0.62, 0.66], [0.44, 0.7]]) pen.fillRect(w * x, h * y, h * 0.05, h * 0.05);
    } else if (kind === 'nav') {
      pen.fillStyle = '#0B2620';
      pen.fillRect(w * 0.08, h * 0.24, w * 0.84, h * 0.6);
      pen.strokeStyle = '#7CE0B0';
      pen.lineWidth = h * 0.025;
      pen.beginPath();
      for (let i = 0; i <= 20; i += 1) pen.lineTo(w * (0.12 + i * 0.038), h * (0.62 - Math.sin(i * 0.32) * 0.2));
      pen.stroke();
      pen.fillStyle = '#FF6A4D';
      pen.beginPath();
      pen.arc(w * 0.88, h * 0.5, h * 0.05, 0, Math.PI * 2);
      pen.fill();
      label('PLANET EXPRESS  NAV', w * 0.5, h * 0.17, '#FFC9A8');
    } else if (kind === 'keys') {
      const tones = ['#2A4038', '#2A4038', '#7CE0B0', '#2A4038', '#FFB347', '#2A4038'];
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 6; c += 1) {
          pen.fillStyle = tones[(r * 2 + c) % tones.length];
          pen.fillRect(w * (0.1 + c * 0.14), h * (0.2 + r * 0.22), w * 0.1, h * 0.14);
        }
      }
    } else {
      // Quiet: a dim keypad and a dim dial, nothing lit, under the list of sessions.
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 5; c += 1) {
          pen.fillStyle = (r + c) % 4 ? '#1C2E3A' : '#243F52';
          pen.fillRect(w * (0.08 + c * 0.11), h * (0.22 + r * 0.22), w * 0.08, h * 0.15);
        }
      }
      pen.strokeStyle = '#2A4452';
      pen.lineWidth = h * 0.04;
      pen.beginPath();
      pen.arc(w * 0.8, h * 0.5, h * 0.24, 0, Math.PI * 2);
      pen.stroke();
    }
  };
}

// The upright face of a console section: toggle switches, knobs and a strip of lamps, or, for a
// quiet one, a plain plate with a few dim switches; 'stripes' is the helm's own, the purple panel
// banded in yellow that the show draws under Leela's screens.
export function dashFace(quiet) {
  if (quiet === 'stripes') return (pen, w, h) => {
    pen.fillStyle = '#16241F';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#6A3D8C';
    pen.fillRect(w * 0.06, h * 0.12, w * 0.88, h * 0.5);
    pen.fillStyle = '#F2C230';
    for (let k = 0; k < 9; k += 1) pen.fillRect(w * (0.1 + k * 0.095), h * 0.12, w * 0.03, h * 0.5);
    pen.strokeStyle = '#0B1310';
    pen.lineWidth = h * 0.03;
    pen.strokeRect(w * 0.06, h * 0.12, w * 0.88, h * 0.5);
    for (const [x, color] of [[0.25, '#FFB347'], [0.5, '#7CE0B0'], [0.75, '#FF6A4D']]) {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(w * x, h * 0.8, h * 0.07, 0, Math.PI * 2);
      pen.fill();
    }
  };
  return (pen, w, h) => {
    pen.fillStyle = quiet ? '#1A2621' : '#16241F';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#3A5248';
    pen.lineWidth = h * 0.03;
    pen.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h - h * 0.08);
    const count = quiet ? 3 : 7;
    for (let k = 0; k < count; k += 1) {
      const x = w * (0.5 + (k - (count - 1) / 2) * (quiet ? 0.22 : 0.12));
      pen.fillStyle = '#0B1310';
      pen.fillRect(x - w * 0.03, h * 0.22, w * 0.06, h * 0.26);
      pen.fillStyle = quiet ? '#5D6E66' : '#D9DED6';
      pen.fillRect(x - w * 0.012, h * (k % 2 ? 0.2 : 0.3), w * 0.024, h * 0.14);
    }
    if (quiet) return;
    for (const [x, color] of [[0.2, '#FFB347'], [0.5, '#7CE0B0'], [0.8, '#FF6A4D']]) {
      pen.fillStyle = '#2C3B35';
      pen.beginPath();
      pen.arc(w * x, h * 0.7, h * 0.11, 0, Math.PI * 2);
      pen.fill();
      pen.strokeStyle = color;
      pen.lineWidth = h * 0.03;
      pen.beginPath();
      pen.moveTo(w * x, h * 0.7);
      pen.lineTo(w * x + h * 0.08, h * 0.63);
      pen.stroke();
    }
  };
}

// A package's side: brown card, a band of tape across it, the company's stamp, and FRAGILE and
// THIS SIDE UP stencilled in red.
export function boxStamp(pen, w, h) {
  pen.fillStyle = PAL.cardboard;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9A271';
  pen.fillRect(0, h * 0.44, w, h * 0.12);
  const r = Math.min(w, h) * 0.16;
  pen.strokeStyle = '#3A2A1A';
  pen.lineWidth = r * 0.14;
  pen.beginPath();
  pen.arc(w * 0.26, h * 0.26, r, 0, Math.PI * 2);
  pen.stroke();
  text(pen, 'PE', w * 0.26, h * 0.3, { font: `800 ${Math.round(r)}px ${FACE}`, color: '#3A2A1A', align: 'center' });
  text(pen, 'FRAGILE', w * 0.66, h * 0.3, { font: `800 ${Math.round(h * 0.12)}px ${FACE}`, color: '#B8322A', align: 'center', track: '2px' });
  text(pen, 'THIS SIDE UP', w * 0.5, h * 0.82, { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color: '#B8322A', align: 'center', track: '2px' });
}

// Diamond floor plate: a grey field of raised diagonal lozenges.
export function diamond(pen, w, h) {
  pen.fillStyle = '#6E7377';
  pen.fillRect(0, 0, w, h);
  const step = Math.max(8, Math.round(w / 16));
  for (let y = 0; y < h + step; y += step) {
    for (let x = 0; x < w + step; x += step) {
      const turn = ((x + y) / step) % 2 ? 1 : -1;
      pen.save();
      pen.translate(x, y);
      pen.rotate((turn * Math.PI) / 4);
      pen.fillStyle = '#8A9094';
      pen.fillRect(-step * 0.3, -step * 0.06, step * 0.6, step * 0.12);
      pen.restore();
    }
  }
}

// Hazard stripes: yellow and black at forty-five degrees.
export function hazard(pen, w, h) {
  pen.fillStyle = PAL.hazard;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.ink;
  const band = Math.max(w, h) / 8;
  for (let x = -h; x < w + h; x += band * 2) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + band, h);
    pen.lineTo(x + band + h, 0);
    pen.lineTo(x + h, 0);
    pen.fill();
  }
}

// The ribbed lining of a wall: pale green panels between darker ribs, a seam along each panel.
export function ribbed(pen, w, h) {
  pen.fillStyle = PAL.panel;
  pen.fillRect(0, 0, w, h);
  const ribs = 4;
  for (let k = 0; k < ribs; k += 1) {
    const x = (w * (k + 0.5)) / ribs;
    pen.fillStyle = '#5E957A';
    pen.fillRect(x - w * 0.03, 0, w * 0.06, h);
    pen.fillStyle = '#A9D3B6';
    pen.fillRect(x - w * 0.03, 0, w * 0.01, h);
  }
  pen.fillStyle = '#6A9F84';
  pen.fillRect(0, h * 0.5 - 1, w, 2);
}

///////////////
// The rebuild's look and fittings
///////////////

const ramps = new Map();
// A gradient of `steps` flat bands, for a toon material: the light falls into bands, not a smooth
// roll-off.
function ramp(steps) {
  if (ramps.has(steps)) return ramps.get(steps);
  const data = new Uint8Array(steps * 4);
  for (let k = 0; k < steps; k += 1) data.fill(Math.round(255 * (0.35 + (0.65 * k) / (steps - 1))), k * 4, k * 4 + 3);
  for (let k = 0; k < steps; k += 1) data[k * 4 + 3] = 255;
  const texture = new THREE.DataTexture(data, steps, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  ramps.set(steps, texture);
  return texture;
}

// The colours of what stands outside, on the hull and the launch cradle (hull.js, flight.js): these
// keep the flat bands. A colour not listed is a surface aboard.
const OUTSIDE = new Set([
  ...Object.values(LANDING), SOURCE.cream, PAL.mucus,
  '#7B8F86', '#BE242D', '#821C2A', '#116C54', '#218761', '#195B51', '#BBB58A', '#BCC28F', '#ADB28D', '#295C48', '#21695F', '#223730',
  '#495951', '#514D38', '#393931', '#736754', '#343545', '#7FB495', '#8E9894', '#667573', '#C7A942', '#343336',
]);

// The light that fills the rooms between their lamps, in place of the glow the surfaces once had.
palette('planetexpress', {
  sky: new THREE.Color('#F3F6EC').multiplyScalar(1.15),
  ground: new THREE.Color('#D9DCCB').multiplyScalar(0.66),
  ahead: new THREE.Color('#000000'),
});

// The paint carries the colour. Fine grain breaks the reflection at arm's length. The
// projection runs in metres, across adjacent panels and the bars merged into one batch.
const WORN = {
  ship: 'planetexpress', room: 'room', ahead: 0, dirt: '#3B3A2C',
  scale: 1.4, grime: 0.22, chips: 0.006, relief: 0.21, spread: 0.24, mirror: 0,
};
const GRAINS = {
  enamel: { rough: 0.62, set: 'painted', setScale: 1.2, setStrength: [0.18, 0.24, 0.28] },
  plating: { rough: 0.72, set: 'plate', setScale: 1.6, setStrength: [0.26, 0.36, 0.35], low: 0.09, under: 0.45 },
  metal: { rough: 0.42, set: 'metal', setScale: 0.8, setStrength: [0.32, 0.47, 0.5], mirror: 0.25, chips: 0 },
  tread: { rough: 0.6, set: 'walkway', setScale: 1.1, setStrength: [0.25, 0.38, 0.4], grime: 0.36 },
  tiles: { rough: 0.75, set: 'panels', setScale: 1.5, setStrength: [0.18, 0.3, 0.35], grime: 0.32 },
  hide: { rough: 0.6, set: 'leather', setScale: 0.65, setStrength: [0.28, 0.55, 0.4], chips: 0 },
  cloth: { rough: 0.9, set: 'canvas', setScale: 0.5, setStrength: [0.35, 0.6, 0.35], chips: 0, relief: 0.08 },
  pile: { rough: 0.95, set: 'carpet', setScale: 1.3, setStrength: [0.35, 0.5, 0.3], chips: 0, relief: 0.07 },
  wood: { rough: 0.7, set: 'veneer', setScale: 1.3, setStrength: [0.34, 0.32, 0.4], chips: 0 },
};
const GRAIN_OF = new Map(Object.entries({
  plating: '#FFFFFF #466955 #52745E #425C4E #4C6959 #447561 #4A4566 #49464C #6D6A86 #54526A #70847F #4F635E #6A7B74 #395B58 #3D6451 #84795C #625B49 #63392F #403C31 #827465 #4C6477 #86846A #354352 #485A65',
  metal: '#68797B #555D5B #2F7F7A #708391 #A8B6B5 #9AA2A6 #717E77 #7F9489 #849496 #75888D #425960 #C8CEC4 #6E7072 #5E6168 #717E8C #53616A #657482 #7FA6B4',
  tread: '#8E959A #5A5F62',
  tiles: '#4E6159 #37292E',
  hide: '#6A4A28 #3C515A #729278 #594C3A #3E2A16',
  cloth: '#B98D5A #7A5C3A #C9A271 #887253 #786248 #997F52 #8C3E50 #B05C6C',
  pile: '#656765',
  wood: '#6E4C2A #96795D #715D4E #877455',
}).flatMap(([grain, colours]) => colours.split(' ').map((colour) => [colour, grain])));

// What a surface throws back between the walls of a room is steeped in its own colour: the fill's tint on
// it goes this far from white toward that colour at full brightness, so the show's blues and greens stay deep.
const STEEP = 0.6;
const steeped = (color) => {
  const own = new THREE.Color(color);
  own.multiplyScalar(1 / Math.max(own.r, own.g, own.b, 1e-3));
  return new THREE.Color(1, 1, 1).lerp(own, STEEP);
};

// Give a fitted piece the same finish as its neighbours. Use this on the actual material
// of a moving control, or a mapped surface whose seams are drawn on its own canvas.
export function finish(material, grain = 'enamel', options = {}) {
  const { rough, ...detail } = GRAINS[grain];
  material.roughness = rough;
  return wear(material, { ...WORN, ...detail, ...options });
}

// The helm has its own tints and labels. Keep the animation, maps and lamp levels on
// those pieces while their touched surfaces use the same grain as the room around them.
export function finishCabin(scene) {
  const done = new Set();
  function coat(material) {
    if (!material?.isMeshStandardMaterial || done.has(material)) return;
    done.add(material);
    const own = material.userData.wearWith;
    if (own?.set || material.transparent || material.emissive.getHex() !== 0) return;
    const colour = '#' + material.color.getHexString().toUpperCase();
    const grain = GRAIN_OF.get(colour) ?? (material.metalness > 0.2 ? 'metal' : 'enamel');
    finish(material, grain, { tint: own?.tint ?? steeped(colour), fill: own?.fill ?? 0.7 });
  }
  scene.traverse((mesh) => {
    if (!mesh.isMesh || mesh.userData.outside) return;
    if (Array.isArray(mesh.material)) mesh.material.forEach(coat);
    else coat(mesh.material);
  });
}

// A material in one of the show's colours. Outside, it is cel-shaded: `color` in `steps` bands of
// light, with an emissive floor of `floor` of its own colour so no face goes black. Aboard, it wears
// its grain and gives no light: `floor` is how much of the room's fill it takes; one of floor 0 is a
// drawing its room lights by itself, and takes little. `side` as std's.
export function cel(color, { steps = 3, floor = 0.22, side = THREE.FrontSide, grain } = {}) {
  if (!OUTSIDE.has(color) || grain) {
    return finish(std(color, { flat: false, side }), grain ?? GRAIN_OF.get(color) ?? 'enamel', { tint: steeped(color), fill: floor ? 0.4 + floor * 2 : 0.2 });
  }
  const base = new THREE.Color(color);
  return new THREE.MeshToonMaterial({
    color: base,
    gradientMap: ramp(steps),
    emissive: base.clone().multiplyScalar(floor),
    side,
  });
}

let inks = null;
// The show's outline round a mesh: a copy of it, grown `width` metres along its normals and drawn
// from its back faces only, in the ink colour. Added to the mesh, so it moves with it. A mesh whose
// geometry has no normals gets none.
export function ink(mesh, width = 0.03) {
  inks ??= new THREE.ShaderMaterial({
    uniforms: { color: { value: new THREE.Color(SOURCE.ink) }, width: { value: width } },
    vertexShader: 'uniform float width; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * width, 1.0); }',
    fragmentShader: 'uniform vec3 color; void main() { gl_FragColor = vec4(color, 1.0); }',
    side: THREE.BackSide,
  });
  if (!mesh.geometry?.attributes?.normal) return null;
  const material = width === inks.uniforms.width.value ? inks : inks.clone();
  material.uniforms.width.value = width;
  const shell = new THREE.Mesh(mesh.geometry, material);
  shell.userData.ink = true;
  mesh.add(shell);
  return shell;
}

const rivetTextures = new Map();
// A riveted plate: `color` with a seam round its edge and rivets along it, every `pitch` pixels
// of a 256 pixel tile. Repeat it over a surface with texture.repeat.
export function rivets(color, pitch = 32) {
  const key = `${color}:${pitch}`;
  if (rivetTextures.has(key)) return rivetTextures.get(key);
  const texture = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(0,0,0,0.28)';
    g.lineWidth = 3;
    g.strokeRect(2, 2, w - 4, h - 4);
    for (let k = pitch / 2; k < w; k += pitch) {
      for (const [x, y] of [[k, 10], [k, h - 10], [10, k], [w - 10, k]]) {
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.beginPath();
        g.arc(x + 1, y + 1, 3, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath();
        g.arc(x, y, 2.5, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  rivetTextures.set(key, texture);
  return texture;
}

// A round porthole seen from inside, facing +z: a rim ring and its glass. `kit` is a batch; the
// glass is returned apart so a part can mark it a window (userData.outside).
export function roundPort(kit, at, turn, r, rim, glass) {
  const ring = new THREE.TorusGeometry(r, r * 0.16, 6, 20);
  const pane = new THREE.CircleGeometry(r * 0.92, 20);
  const where = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)), new THREE.Vector3(1, 1, 1));
  kit.put(ring, rim, where);
  const mesh = new THREE.Mesh(pane, glass);
  mesh.position.set(...at);
  mesh.rotation.y = turn;
  return mesh;
}

// A door leaf with rounded corners and eased edges, `w` by `h`, `d` thick, its foot at y = 0 and its
// face toward +z: the single leaves of the main deck (16, 18, 19, 30).
export function roundLeaf(w, h, d = 0.06, r = 0.18) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, 0);
  shape.lineTo(w / 2 - r, 0);
  shape.quadraticCurveTo(w / 2, 0, w / 2, r);
  shape.lineTo(w / 2, h - r);
  shape.quadraticCurveTo(w / 2, h, w / 2 - r, h);
  shape.lineTo(-w / 2 + r, h);
  shape.quadraticCurveTo(-w / 2, h, -w / 2, h - r);
  shape.lineTo(-w / 2, r);
  shape.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
  const ease = Math.min(0.014, d * 0.3);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * ease, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 2, curveSegments: 5 });
  geometry.translate(0, 0, ease - d / 2);
  return smoothNormals(geometry);
}

// A fluorescent tube light along x, `long` metres: its glowing tube and the two end caps.
export function tube(kit, at, long, color = SOURCE.tube, cap = null) {
  const where = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), new THREE.Vector3(1, 1, 1));
  kit.put(new THREE.CylinderGeometry(0.03, 0.03, long, 12, 1, true), lit(color), where);
  if (!cap) return;
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.05, 0.07, 0.07), cap, at[0] + (side * long) / 2, at[1], at[2]);
}

// A wooden crate, `size` [w, h, d], its foot at `at`: planks and dark battens (36, 37).
export function crate(kit, at, size, wood, batten) {
  const [w, h, d] = size;
  kit.add(new THREE.BoxGeometry(w, h, d), wood, at[0], at[1] + h / 2, at[2]);
  for (const y of [0.06, h - 0.06]) {
    kit.add(new THREE.BoxGeometry(w + 0.02, 0.07, d + 0.02), batten, at[0], at[1] + y, at[2]);
  }
}

// A dome lamp hung from a ceiling at `at`: its shade and the lit bowl under it (36).
export function domeLamp(kit, at, r, shade, color = '#FFF0C8') {
  const dome = new THREE.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  kit.add(dome, shade, at[0], at[1] - r * 0.2, at[2]);
  const bowl = new THREE.CircleGeometry(r * 0.8, 24);
  bowl.rotateX(Math.PI / 2);
  kit.add(bowl, lit(color), at[0], at[1] - r * 0.21, at[2]);
}
