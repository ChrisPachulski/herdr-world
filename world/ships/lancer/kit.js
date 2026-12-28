// The Lancer's own materials and fittings, shared by every file in this folder: the palette and the
// hull's paint, the smooth skin materials, lamps, a batch that merges static parts by material, bars
// and rods between two points, the loft the skin is built with and the ring it is lofted through,
// a patch that lies on the skin, the canopy's and windscreen's glass and frame (built once for the
// hull outside and once for the room inside, from one plan), stencils and hazard stripes.
//
// The Lancer is an original design: no emblem, roundel, code or logo of a real air arm or of any
// film's craft is drawn anywhere. Its own marks are its code LN-03, its lance badge and its red.
import { THREE, std, basic, place, sign, text } from '../../../storyboard/rig.js';
import { palette, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { BODY, section, topAt, SILL, CANOPY, WINDSCREEN, BUBBLE, HINGE } from './plan.js';

// The colours: a light grey skin and a slightly darker radome and panels; the Lancer's red on the
// fin, the cannon pods and the trim; the dark of the intakes, the wells and the cockpit tub; the
// burnt metal of the nozzle; the yellow ladder; the stencil ink and the rescue orange; the lamps,
// the screens and the HUD green.
export const PAL = {
  hull: '#B7BDC3',
  plate: '#9EA5AC',
  radome: '#A4AAB0',
  dark: '#3A4047',
  accent: '#D5312B',
  duct: '#5B6168',
  well: '#B4B9B6',
  gear: '#C3C8CB',
  metal: '#7B8087',
  burnt: '#6E665F',
  soot: '#2A2726',
  tyre: '#1B1C1E',
  ladder: '#E3B521',
  rubber: '#161719',
  pad: '#B8312A',
  ink: '#2B2F34',
  rescue: '#E8562A',
  white: '#E9ECEE',
  tub: '#2E3338',
  panel: '#24282C',
  frame: '#2A2F35',
  seal: '#C8552E',
  glass: '#A9C2D2',
  cushion: '#5A6142',
  harness: '#6E6A4C',
  hazard: '#E8C21E',
  red: '#FF4B3E',
  green: '#52FF8A',
  amber: '#FFB627',
  blue: '#7CCBFF',
  hud: '#7CFFA0',
  burner: '#FFB347',
  core: '#FFE6B0',
  screen: '#05100B',
};
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const STENCIL = '"DIN Condensed", "Arial Narrow", sans-serif';
// The hull's paint, as lancer.js hands it to the ship kit (m.hull, m.plate, m.dark).
export const PAINT = { hull: PAL.hull, plate: PAL.plate, dark: PAL.dark, rough: 0.62, metal: 0.05 };
export const CODE = 'LN-03';

const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
export const smooth = (k) => {
  const c = clamp(k);
  return c * c * (3 - 2 * c);
};
// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Materials
///////////////

// The dim light between the lamps, on what is worn: the hangar's cool sky, the deck's grey below.
// Kept low, for the hull outside wears the same surfaces.
palette('lancer', {
  sky: new THREE.Color('#B8C4D2').multiplyScalar(0.3),
  ground: new THREE.Color('#5E656D').multiplyScalar(0.25),
  ahead: new THREE.Color('#000000'),
});

// The photographed grain each surface wears (wear.js) over the colour it has: a fighter in service,
// kept in good order, so a little grime and no rust.
const KEPT = { ship: 'lancer', room: 'room', ahead: 0, scale: 1.2, grime: 0.15, chips: 0, relief: 0.1, spread: 0.12, dirt: '#1B1F26' };
const ENAMEL = { set: 'plastic', setScale: 0.45, setStrength: [1.2, 3, 1.6], fill: 0.4 };
const BRUSHED = { set: 'metal', setScale: 0.3, setStrength: [1.4, 1.8, 1.2], mirror: 0.6 };
const GRAIN = {
  skin: ENAMEL,
  plate: ENAMEL,
  radome: ENAMEL,
  accent: ENAMEL,
  dark: ENAMEL,
  gear: { ...ENAMEL, fill: 2 },                    // in the hull's own shade: the fill stands for the bounce off the deck
  metal: BRUSHED,
  ladder: { ...ENAMEL, grime: 0.3, chips: 0.01 },
  rubber: { set: 'grit', setScale: 0.5, setStrength: [1.2, 2.4, 1] },
  pad: { set: 'leather', setScale: 0.3, setStrength: [1, 6, 2] },
  frame: { ...ENAMEL, mirror: 0.3 },
  tub: ENAMEL,
};

// The skin and the surfaces every part shares, made once, smooth-shaded throughout so a rounded
// edge rolls the light. Shared between every Lancer built.
let shared = null;
export function mats() {
  if (shared) return shared;
  shared = {
    skin: std(PAL.hull, { rough: 0.62, metal: 0.05, flat: false }),
    plate: std(PAL.plate, { rough: 0.66, metal: 0.05, flat: false }),
    radome: std(PAL.radome, { rough: 0.55, metal: 0.02, flat: false }),
    accent: std(PAL.accent, { rough: 0.5, flat: false }),
    dark: std(PAL.dark, { rough: 0.7, metal: 0.1, flat: false }),
    duct: std(PAL.duct, { rough: 0.8, flat: false, side: THREE.DoubleSide }),
    // The wells: pale, as real wells are painted, with a little light of their own for the bounce
    // off the deck, since the hull shades them from every lamp in the hangar.
    well: std(PAL.well, { rough: 0.85, side: THREE.BackSide, emissive: '#3C4146', ei: 1 }),
    gear: std(PAL.gear, { rough: 0.5, metal: 0.25, flat: false }),
    metal: std(PAL.metal, { rough: 0.35, metal: 0.7, flat: false }),
    burnt: std(PAL.burnt, { rough: 0.38, metal: 0.75, flat: false }),
    tyre: std(PAL.tyre, { rough: 0.95, flat: false }),
    ladder: std(PAL.ladder, { rough: 0.5, metal: 0.15, flat: false }),
    rubber: std(PAL.rubber, { rough: 0.95, flat: false }),
    pad: std(PAL.pad, { rough: 0.85, flat: false }),
    frame: std(PAL.frame, { rough: 0.5, metal: 0.4, flat: false }),
    seal: std(PAL.seal, { rough: 0.8, flat: false }),
    // The canopy and windscreen from outside: clear, a faint cool tint, so the seat's headbox, the
    // glare shield and the HUD read through it from the deck.
    glass: std(PAL.glass, { rough: 0.04, metal: 0.5, opacity: 0.2, flat: false, side: THREE.DoubleSide }),
    tub: std(PAL.tub, { rough: 0.8, flat: false }),
  };
  shared.glass.depthWrite = false;
  for (const [name, grain] of Object.entries(GRAIN)) wear(shared[name], { ...KEPT, ...grain });
  for (const name of ['skin', 'plate', 'radome', 'accent', 'metal']) underlit(shared[name]);
  return shared;
}

// The light thrown up off the hangar deck onto the belly: every lamp in the hangar is overhead, so
// a surface facing down is lit by nothing else. It grows with how far the surface faces down, and
// fill() sets its strength (1 over the deck, 0 in orbit, where there is no deck under the ship).
export const BOUNCE = { color: new THREE.Color('#545A60'), strength: { value: 1 } };
function underlit(material) {
  const { onBeforeCompile: worn, customProgramCacheKey: key } = material;
  material.onBeforeCompile = (shader, renderer) => {
    worn.call(material, shader, renderer);
    shader.uniforms.bounceColor = { value: BOUNCE.color };
    shader.uniforms.bounceStrength = BOUNCE.strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vDown;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvDown = -normalize(mat3(modelMatrix) * objectNormal).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vDown;\nuniform vec3 bounceColor;\nuniform float bounceStrength;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * bounceColor * bounceStrength * smoothstep(0.05, 0.9, vDown);');
  };
  material.customProgramCacheKey = () => `${key.call(material)}-lancer-underlit`;
}
export function fill(strength) {
  BOUNCE.strength.value = strength;
}

const lamps = new Map();
// A lamp that glows in its own colour, unlit by the room or the hangar.
export function lit(color) {
  if (!lamps.has(color)) lamps.set(color, basic(color, { fog: false }));
  return lamps.get(color);
}

///////////////
// Building
///////////////

// Whether `parent` is part of the room (stock.js zones), not of the hull or of what stands by it.
function aboard(parent) {
  for (let at = parent; at; at = at.parent) if (at.userData.zone) return true;
  return false;
}

// A placed box (BoxGeometry's corners, un-indexed) with its edges eased, the same size in the same
// place. Slivers, and anything longer than the cockpit, are returned as they were.
function eased(box) {
  const at = box.attributes.position;
  const [all, low, back, across, over] = [0, 1, 2, 4, 8].map((i) => new THREE.Vector3().fromBufferAttribute(at, i));
  const sides = [over, low, back].map((other) => all.clone().sub(other));
  const size = sides.map((side) => side.length());
  const thin = Math.min(...size);
  if (thin < 0.006 || Math.max(...size) > 3) return box;
  const placed = new THREE.Matrix4().makeBasis(...sides.map((side) => side.normalize())).setPosition(across.add(over).multiplyScalar(0.5));
  return roundedBox(...size, Math.min(0.012, thin * 0.3)).applyMatrix4(placed);
}

// The outline of a bar w by h with its corners rounded, anticlockwise from +x: [x, y, nx, ny].
function rounded(w, h, most = 0.012) {
  const r = Math.min(most, Math.min(w, h) * 0.3);
  return [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([sx, sy], quarter) => [0, 1, 2].map((step) => {
    const angle = (quarter + step / 2) * (Math.PI / 2);
    const [nx, ny] = [Math.cos(angle), Math.sin(angle)];
    return [sx * (w / 2 - r) + r * nx, sy * (h / 2 - r) + r * ny, nx, ny];
  }));
}

// A bar w by h swept through `stations`, each { at, u, v }: a point and the two ways the bar's
// width and height lie there. Its long edges are rounded and its ends square, so one length runs
// into the next with no notch.
function swept(stations, w, h, most) {
  const outline = rounded(w, h, most);
  const positions = [];
  const normals = [];
  const point = ({ at, u, v }, [x, y]) => at.map((c, i) => c + x * u[i] + y * v[i]);
  const normal = ({ u, v }, [, , x, y]) => u.map((c, i) => x * c + y * v[i]);
  const face = (...corners) => {
    for (const [p, n] of corners) {
      positions.push(...p);
      normals.push(...n);
    }
  };
  for (let k = 0; k + 1 < stations.length; k += 1) {
    const [near, far] = [stations[k], stations[k + 1]];
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length];
      const [p, q, r, s] = [[near, a], [near, b], [far, b], [far, a]].map(([station, o]) => [point(station, o), normal(station, o)]);
      face(p, q, r, p, r, s);
    });
  }
  for (const [station, way] of [[stations[0], -1], [stations[stations.length - 1], 1]]) {
    const n = new THREE.Vector3(...station.u).cross(new THREE.Vector3(...station.v)).multiplyScalar(way).toArray();
    const ring = outline.map((o) => [point(station, o), n]);
    for (let i = 1; i + 1 < ring.length; i += 1) face(ring[0], ...(way > 0 ? [ring[i], ring[i + 1]] : [ring[i + 1], ring[i]]));
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

// A bar w by h and one metre long, along z about the middle: what barMatrix() stretches.
const unitBar = (w, h, most) => swept([-0.5, 0.5].map((z) => ({ at: [0, 0, z], u: [1, 0, 0], v: [0, 1, 0] })), w, h, most);

// Every material that came to a batch in the room flat-shaded, and is smooth-shaded since.
const eases = new WeakSet();

// A plain colour the room laid in a batch, given the grain of what its finish says it is: brushed
// metal, woven webbing (matt and pale), a hide (matt and dark) or moulded enamel. One already worn,
// one with a picture on it and one polished like a visor are left as they are.
const LAID = {
  metal: { ...BRUSHED, fill: 1 },
  cloth: { set: 'canvas', setScale: 0.15, setStrength: [0.8, 2, 1] },
  hide: { set: 'leather', setScale: 0.3, setStrength: [0.8, 4, 1.2] },
  paint: { ...ENAMEL, setStrength: [0.8, 2, 1.2], fill: 1 },
};
function dressed(material) {
  const { color, map, metalness, roughness, transparent, userData } = material;
  if (userData.wear || map || transparent || roughness < 0.2) return;
  const matt = color.r + color.g + color.b > 0.25 ? 'cloth' : 'hide';
  wear(material, { ...KEPT, ...LAID[metalness >= 0.6 ? 'metal' : roughness >= 0.85 ? matt : 'paint'] });
}

// Static parts, gathered by material and merged into one mesh each when done, so the many small
// parts of a fighter stay at a few draw calls. In the room, boxes come out with eased edges, curved
// parts smooth, and plain colours take a photographed grain; the hull's, seen from metres off, stay
// as they are, and so does a box that takes no light or carries a picture.
export function batch() {
  const lots = new Map();
  const boxes = new WeakSet();
  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const keep = (g, material, box) => {
    if (!g.attributes.normal) smoothed(g);
    if (box) boxes.add(g);
    if (!lots.has(material)) lots.set(material, []);
    lots.get(material).push(g);
    return g;
  };
  // Add a geometry, placed at x, y, z and turned (yaw ry, then pitch rx, then roll rz).
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    euler.set(rx, ry, rz, 'YXZ');
    g.applyMatrix4(matrix.compose(spot.set(x, y, z), turn.setFromEuler(euler), one));
    return keep(g, material, geometry.type === 'BoxGeometry');
  }
  // Add a geometry already placed by a matrix.
  function put(geometry, material, placed) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.applyMatrix4(placed);
    return keep(g, material, geometry.type === 'BoxGeometry');
  }
  // A bar of w by h running from a to b, its long edges rounded, longer by `grow` so that corners close.
  function bar(a, b, w, h, material, grow = 0) {
    put(unitBar(w, h), material, barMatrix(a, b, grow));
  }
  // A round rod of radius r from a to b, `sides` round and never fewer than ten.
  function tube(a, b, r, material, sides = 6) {
    const g = new THREE.CylinderGeometry(r, r, 1, Math.max(10, sides), 1, true);
    g.rotateX(Math.PI / 2);
    put(g, material, barMatrix(a, b));
  }
  // Merge everything added into `parent`, one mesh for each material. Returns the meshes.
  function done(parent, shadow = true) {
    const made = [];
    const near = aboard(parent);
    for (const [material, laid] of lots) {
      const takes = near && material.isMeshStandardMaterial;
      if (takes) dressed(material);
      if (takes && material.flatShading) {
        eases.add(material);
        material.flatShading = false;
        material.needsUpdate = true;
      }
      const list = laid.map((g) => {
        if (!takes) return g;
        if (boxes.has(g)) return material.map ? g : eased(g);
        return eases.has(material) ? smoothed(g, 0.8) : g;
      });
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
  return { add, put, bar, tube, done };
}

const UP = new THREE.Vector3(0, 1, 0);
const ACROSS = new THREE.Vector3(1, 0, 0);
const AHEAD = new THREE.Vector3(0, 0, 1);
// The matrix that stretches a unit-long shape along z into one from a to b, square to its run
// however that slopes: its width stays level and its height leans only with the run. A shape that
// runs straight up or down has its width along x.
export function barMatrix(a, b, grow = 0) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const length = Math.max(1e-4, way.length() + grow);
  const at = from.clone().addScaledVector(way, 0.5);
  const along = way.lengthSq() > 0 ? way.normalize() : AHEAD;
  const width = new THREE.Vector3().crossVectors(UP, along);
  if (width.lengthSq() < 1e-8) width.copy(ACROSS);
  const height = new THREE.Vector3().crossVectors(along, width.normalize());
  return new THREE.Matrix4().makeBasis(width, height, along.clone().multiplyScalar(length)).setPosition(at);
}

// A bar of w by h running from a to b, its long edges rounded, as its own mesh.
export function bar(parent, a, b, w, h, material, grow = 0, shadow = false) {
  const mesh = place(parent, new THREE.Mesh(unitBar(w, h), material), 0, 0, 0, shadow);
  barMatrix(a, b, grow).decompose(mesh.position, mesh.quaternion, mesh.scale);
  return mesh;
}

// Put an existing bar (made by bar()) from a to b again, for a part that moves (a strut, a stay).
export function rebar(mesh, a, b, grow = 0) {
  barMatrix(a, b, grow).decompose(mesh.position, mesh.quaternion, mesh.scale);
}

// A round rod of radius r from a to b, ten sides or more, as its own mesh.
export function rod(parent, a, b, r, material, sides = 6, shadow = false) {
  const g = new THREE.CylinderGeometry(r, r, 1, Math.max(10, sides), 1, false);
  g.rotateX(Math.PI / 2);
  const mesh = place(parent, new THREE.Mesh(g, material), 0, 0, 0, shadow);
  barMatrix(a, b).decompose(mesh.position, mesh.quaternion, mesh.scale);
  return mesh;
}

///////////////
// The skin
///////////////

// One ring of the body at z: `n` points round the section from the top (turn 0) through the port
// side (+x) and the belly and back, as [x, y], anticlockwise seen from the nose.
export function bodyRing(z, n = 28) {
  const s = section(z);
  return {
    z: s.z,
    pts: Array.from({ length: n }, (_, j) => {
      const turn = (j / n) * Math.PI * 2;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const top = cos >= 0;
      const e = 2 / (top ? s.nUp : s.nDown);
      return [s.a * Math.sign(sin) * Math.abs(sin) ** e, s.cy + (top ? s.up : s.down) * Math.sign(cos) * Math.abs(cos) ** e];
    }),
  };
}

// The z of every ring the body is lofted through, from tail to nose: every row of BODY and `extra`
// more between each pair (a curve, not a polygon, at the radome and the tail).
export function bodyStations(extra = 1) {
  const out = [];
  for (let i = 0; i < BODY.length - 1; i += 1) {
    for (let k = 0; k <= extra; k += 1) out.push(BODY[i][0] + ((BODY[i + 1][0] - BODY[i][0]) * k) / (extra + 1));
  }
  out.push(BODY[BODY.length - 1][0]);
  return out;
}

// The geometry of a skin stretched through rings from tail to nose, each { z, pts }. open(x, z) left
// true at a face's middle leaves that face out (the cockpit opening, a well, an intake). `caps`
// closes the first and last ring.
export function loftShape(rings, open = () => false, caps = false) {
  const points = [];
  const face = (a, b, c) => points.push(...a, ...b, ...c);
  const at = (r, j) => [r.pts[j % r.pts.length][0], r.pts[j % r.pts.length][1], r.z];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    const n = rings[i].pts.length;
    for (let j = 0; j < n; j += 1) {
      const [a, b, c, d] = [at(rings[i], j), at(rings[i], j + 1), at(rings[i + 1], j), at(rings[i + 1], j + 1)];
      const mid = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + c[2]) / 2];
      if (open(mid[0], mid[2], mid[1])) continue;
      face(a, c, b);
      face(b, c, d);
    }
  }
  if (caps) {
    for (const [r, aft] of [[rings[0], true], [rings[rings.length - 1], false]]) {
      const n = r.pts.length;
      const mid = [r.pts.reduce((s, p) => s + p[0], 0) / n, r.pts.reduce((s, p) => s + p[1], 0) / n, r.z];
      for (let j = 0; j < n; j += 1) {
        if (aft) face(mid, at(r, j), at(r, j + 1));
        else face(mid, at(r, j + 1), at(r, j));
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// The same skin as a mesh in `parent`.
export function loft(parent, rings, material, open, caps = false, shadow = true) {
  return place(parent, new THREE.Mesh(loftShape(rings, open, caps), material), 0, 0, 0, shadow);
}

// A thin patch lying on the skin of one flank (side 1 port, -1 starboard), from z0 to z1 and y0 to
// y1, stood `out` off it: a door, a panel, a stencil's backing. `steps` across each way.
export function patchShape(side, z0, z1, y0, y1, out = 0.004, steps = [3, 4]) {
  const [nz, ny] = steps;
  const points = [];
  const p = (i, k) => {
    const z = z0 + ((z1 - z0) * i) / nz;
    const y = y0 + ((y1 - y0) * k) / ny;
    const s = section(z);
    const q = y >= s.cy ? (y - s.cy) / s.up : (s.cy - y) / s.down;
    const n = y >= s.cy ? s.nUp : s.nDown;
    const x = q >= 1 ? 0 : s.a * (1 - q ** n) ** (1 / n);
    return [side * (x + out), y, z];
  };
  for (let i = 0; i < nz; i += 1) {
    for (let k = 0; k < ny; k += 1) {
      const [a, b, c, d] = [p(i, k), p(i + 1, k), p(i, k + 1), p(i + 1, k + 1)];
      if (side > 0) points.push(...a, ...c, ...b, ...b, ...c, ...d);
      else points.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

///////////////
// The canopy and the windscreen
///////////////

// The glass's section at one row: from the starboard sill over the crown to the port sill, `n` + 1
// points on a superellipse (BUBBLE) of half-width `half` over the base at `base`, up to `crown`.
export function arc(half, base, crown, n = 10) {
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = -Math.PI / 2 + (k * Math.PI) / n;
    const [sin, cos] = [Math.sin(t), Math.cos(t)];
    return [half * Math.sign(sin) * Math.abs(sin) ** (2 / BUBBLE), base + (crown - base) * Math.abs(cos) ** (2 / BUBBLE)];
  });
}

// The rows of the hinged bubble and of the windscreen, `between` more rows added between each pair
// so the glass is curved, each as { z, half, base, crown }. The bubble's base is the sill; the
// windscreen's lies on the skin under its edge. `grow` swells each section about its base's middle
// (just over 1 stands outside the hull's glass, just under inside it).
function rows(list, base, between, grow) {
  const out = [];
  for (let i = 0; i < list.length - 1; i += 1) {
    for (let k = 0; k <= between; k += 1) {
      const s = k / (between + 1);
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * s);
      const [a, b] = [list[i], list[i + 1]];
      const z = a[0] + (b[0] - a[0]) * s;
      const half = a[1] + (b[1] - a[1]) * s;
      const crown = a[2] + (b[2] - a[2]) * (b[2] > a[2] ? Math.sin((Math.PI / 2) * s) : ease);
      out.push({ z, half: half * grow, base: base(z, half), crown: base(z, half) + (crown - base(z, half)) * grow });
    }
  }
  const last = list[list.length - 1];
  out.push({ z: last[0], half: last[1] * grow, base: base(last[0], last[1]), crown: base(last[0], last[1]) + (last[2] - base(last[0], last[1])) * grow });
  return out;
}
export const canopyRows = (between = 2, grow = 1) => rows(CANOPY, () => SILL, between, grow);
export const screenRows = (between = 2, grow = 1) => rows(WINDSCREEN, (z, half) => Math.min(SILL, topAt(z, half) ?? SILL), between, grow);

// A glass surface through rows, offset by `shift` ([x, y, z] taken off every point: the hinge, for
// the canopy). Open at its ends: the arches close them.
export function glassShape(list, shift = [0, 0, 0], n = 10) {
  const rings = list.map((row) => ({ z: row.z - shift[2], pts: arc(row.half, row.base, row.crown, n).map(([x, y]) => [x - shift[0], y - shift[1]]) }));
  const points = [];
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const a = [...rings[i].pts[j], rings[i].z];
      const b = [...rings[i].pts[j + 1], rings[i].z];
      const c = [...rings[i + 1].pts[j], rings[i + 1].z];
      const d = [...rings[i + 1].pts[j + 1], rings[i + 1].z];
      points.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// An arch of the glass at one row into a batch: the frame over the crown from sill to sill in one
// smooth sweep, w along the ship and d deep, shifted as glassShape is, its feet w / 2 past the sills.
function arch(b, row, w, d, material, shift, n = 20) {
  const pts = arc(row.half, row.base, row.crown, n);
  const stations = pts.map(([x, y], k) => {
    const [from, to] = [pts[Math.max(0, k - 1)], pts[Math.min(n, k + 1)]];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [tx, ty] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const past = k === 0 ? -w / 2 : k === n ? w / 2 : 0;
    return { at: [x + tx * past - shift[0], y + ty * past - shift[1], row.z - shift[2]], u: [0, 0, 1], v: [-ty, tx, 0] };
  });
  b.add(swept(stations, w, d), material);
}

// The canopy's frame, in the hinge's own coordinates, into a batch: the rear arch on the spine, the
// front arch that closes on the windscreen's, and the base rail along each sill. `thick` adds to
// every bar: the room's frame is a little thicker than the hull's, so from the seat it covers the
// hull's seen through the glass and the two never show as a double frame.
export function canopyFrame(b, material, thick = 0) {
  const list = canopyRows(0);
  const w = 0.05 + thick;
  arch(b, list[0], 0.09 + thick, w, material, HINGE);
  arch(b, list[list.length - 1], 0.06 + thick, w, material, HINGE);
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < list.length; i += 1) {
      const [a, c] = [list[i], list[i + 1]];
      const ends = [a, c].map((row) => [side * row.half - HINGE[0], SILL + 0.02 - HINGE[1], row.z]);
      b.put(unitBar(0.05 + thick, 0.05 + thick, 0.005), material, barMatrix(...ends, 0.05));   // hardly eased: it hides the hull's seal
    }
  }
}

// The windscreen's frame, in the ship's coordinates, into a batch: the arch, the posts along its
// two edges down to the foot, and the foot.
export function screenFrame(b, material, thick = 0) {
  const list = screenRows(0);
  arch(b, list[0], 0.07 + thick, 0.06 + thick, material, [0, 0, 0]);
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < list.length; i += 1) {
      const [a, c] = [list[i], list[i + 1]];
      b.bar([side * a.half, a.base + 0.015, a.z], [side * c.half, c.base + 0.015, c.z], 0.05 + thick, 0.04 + thick, material, 0.04);
    }
  }
  const foot = list[list.length - 1];
  b.bar([-foot.half, foot.base + 0.01, foot.z], [foot.half, foot.base + 0.01, foot.z], 0.04 + thick, 0.035 + thick, material);
}

///////////////
// Markings
///////////////

// A stencil: lettering or a mark drawn on a clear panel w by h metres, laid on the skin. It is
// pushed toward the eye in depth so it never fights the skin under it.
export function stencil(parent, w, h, draw, o = {}) {
  const mesh = sign(parent, w, h, draw, { ppm: 240, transparent: true, ...o });
  mesh.material.polygonOffset = true;
  mesh.material.polygonOffsetFactor = -2;
  mesh.material.polygonOffsetUnits = -2;
  mesh.renderOrder = 1;
  return mesh;
}

// Lines of stencil lettering, centred, in `color`, filling a panel w by h pixels.
export function lettering(lines, color = PAL.ink, weight = 700) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const size = Math.floor((h / lines.length) * 0.78);
    lines.forEach((line, i) => {
      text(pen, line, w / 2, (h * (i + 0.5)) / lines.length, { font: `${weight} ${size}px ${STENCIL}`, color, align: 'center', base: 'middle', track: '1px' });
    });
  };
}

// Yellow and black hazard stripes on a canvas, `count` across, leaning at 45 degrees.
export function hazard(pen, x, y, w, h, count = 6) {
  pen.save();
  pen.beginPath();
  pen.rect(x, y, w, h);
  pen.clip();
  pen.fillStyle = PAL.hazard;
  pen.fillRect(x, y, w, h);
  pen.fillStyle = '#16181B';
  const step = Math.max(w, h) / count;
  for (let k = -count; k < count * 2; k += 2) {
    pen.beginPath();
    pen.moveTo(x + k * step, y + h);
    pen.lineTo(x + (k + 1) * step, y + h);
    pen.lineTo(x + (k + 1) * step + h, y);
    pen.lineTo(x + k * step + h, y);
    pen.fill();
  }
  pen.restore();
}

// The Lancer's own badge: a lance crossing a ring, in the Lancer's red and the ink, on clear.
export function badge(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const r = Math.min(w, h) * 0.42;
  pen.lineWidth = r * 0.16;
  pen.strokeStyle = PAL.ink;
  pen.beginPath();
  pen.arc(w / 2, h / 2, r, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = PAL.accent;
  pen.beginPath();
  pen.moveTo(w / 2 - r * 0.95, h / 2 + r * 0.95);
  pen.lineTo(w / 2 + r * 1.05, h / 2 - r * 1.05);
  pen.lineTo(w / 2 + r * 0.62, h / 2 - r * 0.84);
  pen.lineTo(w / 2 - r * 0.84, h / 2 + r * 0.62);
  pen.closePath();
  pen.fill();
}
