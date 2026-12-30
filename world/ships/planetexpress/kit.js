// The Planet Express ship's own materials and fittings, for the hull (hull.js), the burn and the few
// things aboard that are not in the rooms' models: the palette, a batch that merges static parts by
// material, and the shapes and paints the hull is made of. The rooms are drawn by model.js.
//
// The colours are the show's flat cartoon ones. The hull's green is "Electric Mucus" (Bender's
// Game), the fins a darker green and the bumper red-orange (Volpin Props' build of the ship); the
// engine burns blue and the logo is the roundel on the main fin ("The Problem with Popplers" and
// the opening titles).
//
// The rebuild's colours (SOURCE below) are read off the reference frames in the ship's board
// (refs/planetexpress/board.md); design.md gives each frame. `cel` is the show's colours: outside,
// flat bands of light and shade with an emissive floor, so a face turned from every lamp is still its
// colour; aboard, the same colour in the grain of a real surface, lit by the room's lamps and fill.
// `ink` is a dark outline round a shape.
import { THREE, std, basic, place } from '../../../storyboard/rig.js';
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

///////////////
// Drawings
///////////////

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
