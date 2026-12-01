// The Invisible Jet's hull: the jet Wonder Woman 1984 (2020) takes out of the museum, as frames 01
// to 12 of the reference board show it. A Panavia Tornado airframe with the wings spread, in
// polished dark grey: the bulky, squared fuselage; the long drooping dark radome with its probe;
// the boxy raked intakes on the shoulders; the high wings, the fixed glove and the outer panel
// swept at 25 degrees, each with a finned drop tank on a pylon, and two small pods under the
// belly; the tall swept fin, pale grey and patched, with its fairing; the big drooping
// tailerons; the two round nozzles side by side, each with its ring of petals, that glow orange
// and white with a crew aboard. It stands tall on its gear, a twin-wheel nose leg with a lamp and
// two single-wheel main legs with their doors, yellow chocks under every wheel; the red stencil
// serial 0889 is on both sides under the cockpit, the green lamp on the starboard flank and the
// red one on the port flank (as the film's taxi and take-off frames show them), a red lamp under
// the belly and a white landing light. The cockpit is the film's: one long, low canopy over two
// seats side by side, hinged at its back, its panes glass, with the fixed windscreen ahead of it.
// The boarding ladder folds out of the port flank under the cockpit.
//
// The airframe itself is modelled in Blender (blender/ beside this file writes hull.glb, read here
// through ../hullglb.js): every surface, the canopy on its hinge, the gear legs that fold, the
// chocks, the nozzles' pipes, petals and flame holders, and the shell the shimmer is drawn on.
// What is drawn on it stays this file's: the worked paint (the panel tile, the fin's patches, the
// night's fill and edge sheen), the glass, the serial, the lamps' lenses and glows, the glints,
// the burners' cores, flames and plume, the ladder, the placard and the vanish over all of it.
//
// It is invisible: built gone, the hull and its canopy's glass broken up into nothing
// (kit.dissolve), so that on its berth all that shows of it is a faint rippling, blue-violet,
// rainbow-fringed edge where its surfaces turn away (kit.ghost) and a few thin glints along its
// spine and leading edges; the chocks under its wheels and the museum's placard stand on the
// berth. Boarding, the outline flickers into view in full and the ladder folds out; seated, the
// owner is in mid-air: the seats, the column between them and the hoods are never dissolved, and
// show (with the lamps) whenever someone is aboard or the jet is there to be seen. Made solid
// with the switch, the hull comes back from its patches.
//
// What this file gives (invisiblejet.js puts it together):
//   build(g, m)                               the hull; returns the parts the rest move
//   doors(ajar, parts)                        the canopy swings up on its rear hinge and the ladder unfolds
//   outline(parts, drive, at, t, back, look)  the vanish, the outline and the glints, from when it started to go and to come back
//   engines(parts, drive)                     the afterburners, lit only with someone aboard
//   cockpit(g)                                the plain seats, column and hoods seen through the canopy
import { THREE, std, basic, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { between, ground } from '../stock.js';
import { read, hull as model, legs, grounded } from '../hullglb.js';
import { NOSE, BODY, INTAKE, WING, TAIL, FIN, NOZZLES, GEAR, LAMPS, SERIAL } from './plan.js';
import { SILL, CANOPY, SEATS } from './plan.js';
import { LADDER, LANDING, TIMING, GLOW, OUTLINE } from './plan.js';
import { PAL, FACE, metal, paint, lit, veil, dissolve, ghost, refract, gone, sparkle, aboard, seat, seatMats, column, hoods, stencil } from './kit.js';

// The model, read once as this module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));
// A stand-in for each of the model's paint names, see-through so that hullglb keeps it as it is
// and makes no paint of its own: each mesh is then painted by the name its stand-in carries.
const PAINT_NAMES = ['hull', 'seam', 'store', 'radome', 'fin', 'seam_fin', 'frame', 'glass', 'tub', 'wall', 'dark', 'burnt', 'petal', 'leg', 'bright', 'metal', 'tyre', 'tag', 'chock', 'shell', 'other'];
const STAND_INS = Object.fromEntries(PAINT_NAMES.map((name) => [name, new THREE.MeshBasicMaterial({ name, transparent: true })]));

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const spline = (p0, p1, p2, p3, s) => 0.5 * (2 * p1 + (p2 - p0) * s + (2 * p0 - 5 * p1 + 4 * p2 - p3) * s * s + (3 * p1 - p0 - 3 * p2 + p3) * s * s * s);

const TILE = 2;                                     // metres of hull one tile of the panel seams covers
const IDLE = 0.45;                                  // the afterburners' glow on the berth with a crew aboard
const END = -6.85;                                  // where the fuselage's skin ends round the nozzles
const TAPER = [-5.0, 1.06, 0.52, 3.0];              // where the boat-tail starts; its half-width, half-height and squareness at END
const HOLDER = -6.35;                               // the modelled flame holders' rearmost face, deep in each nozzle
// The night's fill on the polished hull: the hangar's and the apron's cool light from above and
// the dark ground below, and the sheen along its edges where its surfaces turn away (01 to 06).
const SKY = [0.3, 0.4, 0.41];                       // from above, teal-grey
const EARTH = [0.05, 0.06, 0.06];                   // from below
const SHEEN = [0.16, 0.21, 0.22];                   // along the turning edges
const SPINE = [0.1, 0.12, 0.13];                    // the pale band where the polished top faces the floodlights (05, 06)

///////////////
// Shapes
///////////////

// A geometry from flat lists of points, texture coordinates and triangle corners.
function made(points, uvs, index) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Turn every face of a geometry round when most of them face away from `out(centre)`, the way
// out at a face's middle, so that each surface is seen from the side it is meant to be.
function outward(geometry, out) {
  const p = geometry.attributes.position;
  const index = geometry.index.array;
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let vote = 0;
  for (let i = 0; i < index.length; i += 3) {
    a.fromBufferAttribute(p, index[i]);
    b.fromBufferAttribute(p, index[i + 1]);
    c.fromBufferAttribute(p, index[i + 2]);
    n.subVectors(b, a).cross(c.clone().sub(a));
    const centre = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    vote += Math.sign(n.dot(out(centre)));
  }
  if (vote < 0) {
    for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
    geometry.index.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return geometry;
}

// A surface through rows of points ([x, y, z]), every row as long; `wrap` closes each row into a
// loop; `uv(point, row, col)` gives its texture coordinates; `skip(row, col)` leaves a face out.
function sheet(rows, { wrap = false, uv = null, skip = null } = {}) {
  const cols = rows[0].length;
  const points = [];
  const uvs = [];
  const index = [];
  rows.forEach((row, r) => row.forEach((p, c) => {
    points.push(...p);
    uvs.push(...(uv ? uv(p, r, c) : [c / (cols - 1), r / Math.max(1, rows.length - 1)]));
  }));
  const across = wrap ? cols : cols - 1;
  for (let r = 0; r < rows.length - 1; r += 1) {
    for (let c = 0; c < across; c += 1) {
      if (skip?.(r, c)) continue;
      const a = r * cols + c;
      const d = r * cols + ((c + 1) % cols);
      index.push(a, d, a + cols, d, d + cols, a + cols);
    }
  }
  return made(points, uvs, index);
}

// A box w by h by d with its middle at [x, y, z], turned by [rx, ry, rz].
function cube(w, h, d, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  return placed(new THREE.BoxGeometry(w, h, d), [x, y, z], [rx, ry, rz]);
}
function placed(geometry, [x, y, z], [rx, ry, rz] = [0, 0, 0]) {
  geometry.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return geometry;
}

// Every geometry in `pieces` made one, so that each material is drawn once.
function merge(pieces) {
  const points = [];
  const normals = [];
  const uvs = [];
  const index = [];
  let base = 0;
  for (const piece of pieces) {
    const p = piece.attributes.position;
    if (!piece.attributes.normal) piece.computeVertexNormals();
    const n = piece.attributes.normal;
    const t = piece.attributes.uv;
    for (let i = 0; i < p.count; i += 1) {
      points.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      uvs.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
    if (piece.index) for (let i = 0; i < piece.index.count; i += 1) index.push(base + piece.index.getX(i));
    else for (let i = 0; i < p.count; i += 1) index.push(base + i);
    base += p.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}


///////////////
// The fuselage
///////////////

// BODY smoothed: the fuselage's middle, half-width, half-height and squareness at z.
function station(z) {
  const n = BODY.length;
  let i = 0;
  while (i < n - 2 && BODY[i + 1][0] > z) i += 1;
  const s = clamp((BODY[i][0] - z) / (BODY[i][0] - BODY[i + 1][0]));
  const rows = [BODY[Math.max(0, i - 1)], BODY[i], BODY[i + 1], BODY[Math.min(n - 1, i + 2)]];
  const v = (c) => spline(rows[0][c], rows[1][c], rows[2][c], rows[3][c], s);
  const st = { cy: v(1), a: Math.max(0.012, v(2)), b: Math.max(0.012, v(3)), n: Math.max(2, v(4)) };
  // Aft of the tailerons' roots the engine box closes in round the two nozzles, its corners
  // rounding off, so that from astern the jet ends in the pair of pipes (09, 10), not a slab.
  const k = clamp((TAPER[0] - z) / (TAPER[0] - END));
  if (k <= 0) return st;
  const e = k * k * (3 - 2 * k);
  return { cy: lerp(st.cy, NOZZLES.y, e), a: lerp(st.a, TAPER[1], e), b: lerp(st.b, TAPER[2], e), n: lerp(st.n, TAPER[3], e) };
}
// The skin's height over the top at x, and its half-width at height y, at z.
function skinY(z, x) {
  const st = station(z);
  return st.cy + st.b * Math.max(0, 1 - Math.abs(x / st.a) ** st.n) ** (1 / st.n);
}
function skinX(z, y) {
  const st = station(z);
  return st.a * Math.max(0, 1 - Math.abs((y - st.cy) / st.b) ** st.n) ** (1 / st.n);
}


///////////////
// Textures
///////////////

// One 2 m tile of the polished skin: panels a shade apart, their rivet rows, and their seams drawn
// only faintly, since the model has its own hairline seams.
function panelling() {
  const texture = canvasTex(512, 512, (pen, w, h) => {
    const xs = [0, 0.27, 0.58, 0.81, 1];
    const ys = [0, 0.36, 0.7, 1];
    for (let i = 0; i < xs.length - 1; i += 1) {
      for (let j = 0; j < ys.length - 1; j += 1) {
        const shade = [236, 224, 242, 229, 246, 232][(i * 2 + j * 3) % 6];
        pen.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 3})`;
        pen.fillRect(xs[i] * w, ys[j] * h, (xs[i + 1] - xs[i]) * w, (ys[j + 1] - ys[j]) * h);
      }
    }
    pen.fillStyle = 'rgba(48, 54, 58, 0.4)';
    for (const x of xs) pen.fillRect(x * w - 0.5, 0, 1, h);
    for (const y of ys) pen.fillRect(0, y * h - 0.5, w, 1);
    pen.fillStyle = 'rgba(70, 76, 80, 0.2)';
    for (const x of xs) for (let y = 6; y < h; y += 14) pen.fillRect(x * w + 4, y, 2, 2);
    for (const y of ys) for (let x = 6; x < w; x += 14) pen.fillRect(x, y * h + 4, 2, 2);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// The fin's paint, pale grey with the darker patches frame 02 shows, its panel seams and the
// rudder's hinge line; laid over the fin from z FIN_UV[0] to [1] and y FIN_UV[2] to [3].
const FIN_UV = [-7.7, -2.5, 3.0, 6.1];
function finPaint() {
  return canvasTex(512, 320, (pen, w, h) => {
    pen.fillStyle = PAL.fin;
    pen.fillRect(0, 0, w, h);
    const u = (z) => ((z - FIN_UV[0]) / (FIN_UV[1] - FIN_UV[0])) * w;
    const v = (y) => (1 - (y - FIN_UV[2]) / (FIN_UV[3] - FIN_UV[2])) * h;
    // The patches are worn, soft-edged and only a shade darker, as the lit fin in 02 shows them.
    pen.fillStyle = PAL.patch;
    pen.globalAlpha = 0.4;
    pen.filter = 'blur(6px)';
    for (const [z0, z1, y0, y1] of [[-5.3, -4.5, 3.5, 4.1], [-6.6, -5.9, 4.4, 4.9], [-7.2, -6.7, 3.6, 4.3], [-6.2, -5.6, 3.55, 3.9]]) pen.fillRect(u(z0), v(y1), u(z1) - u(z0), v(y0) - v(y1));
    pen.globalAlpha = 1;
    pen.filter = 'none';
    pen.strokeStyle = 'rgba(52, 58, 62, 0.45)';
    pen.lineWidth = 2;
    pen.beginPath();
    for (const y of [3.9, 4.6, 5.3]) {
      pen.moveTo(0, v(y));
      pen.lineTo(w, v(y));
    }
    pen.moveTo(u(-7.0), v(3.45));
    pen.lineTo(u(-6.95), v(5.95));
    pen.stroke();
  });
}

// The lit afterburner seen down a nozzle (09, 10): white at the middle, orange rings, a violet
// edge.
function burnerCore() {
  return canvasTex(128, 128, (pen, w) => {
    const c = w / 2;
    const r = pen.createRadialGradient(c, c, 0, c, c, c);
    r.addColorStop(0, '#FFFFFF');
    r.addColorStop(0.22, PAL.core);
    r.addColorStop(0.55, PAL.burn);
    r.addColorStop(0.85, '#B4508E');
    r.addColorStop(1, 'rgba(60, 20, 60, 0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = 'rgba(255, 236, 190, 0.85)';
    pen.lineWidth = 3;
    for (const k of [0.38, 0.62, 0.84]) {
      pen.beginPath();
      pen.arc(c, c, k * c, 0, TAU);
      pen.stroke();
    }
  });
}

// The plume along its length: bright at the nozzle, fading to nothing, with the shock diamonds.
function plumeFade() {
  return canvasTex(32, 256, (pen, w, h) => {
    const g = pen.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.25, 'rgba(255, 200, 140, 0.8)');
    g.addColorStop(0.7, 'rgba(255, 140, 60, 0.3)');
    g.addColorStop(1, 'rgba(255, 120, 40, 0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (const k of [0.82, 0.62, 0.44]) pen.fillRect(0, k * h, w, h * 0.04);
  });
}

// Light a dissolving material of the hull with the night's fill (SKY over EARTH by which way its
// surface faces, in its own colour) and the cool sheen along its turning edges, so that with no
// environment map the polished metal still reads round and shaded, and its outline holds against
// the night, from whichever side it is seen. The dissolve stays as kit.dissolve made it.
const vec = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
function fill(material) {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  vec3 ijUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  float ijSky = 0.5 + 0.5 * dot(normal, ijUp);
  float ijTurn = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
  float ijTop = pow(max(dot(normal, ijUp), 0.0), 6.0);
  totalEmissiveRadiance += diffuseColor.rgb * mix(${vec(EARTH)}, ${vec(SKY)}, ijSky) + ${vec(SHEEN)} * ijTurn * ijSky + ${vec(SPINE)} * ijTop;`);
  };
  material.customProgramCacheKey = () => 'ij-dissolve-fill';
  return material;
}

export function build(g, m) {
  const v = veil();
  const spent = {};
  const tally = (area, geometry) => {
    spent[area] = (spent[area] ?? 0) + (geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3;
    return geometry;
  };
  // Every lit material of the jet breaks up with its veil; the seats, the column and the hoods,
  // the lamps, the ladder and what stands on the berth do not.
  const veiled = new Set();
  const own = (material) => {
    veiled.add(dissolve(material, v));
    return material;
  };
  // The model's paints carry the shade Blender baked onto its vertices.
  const baked = (material) => Object.assign(material, { vertexColors: true });
  const tile = panelling();
  tile.repeat.set(1 / TILE, 1 / TILE);              // the model's uv is in metres
  const shade = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
  const mat = {
    hull: fill(own(baked(Object.assign(metal(PAL.hull, 0.3), { map: tile })))),
    seam: fill(own(baked(metal(shade(PAL.hull, 0.6), 0.45)))),
    belly: fill(own(baked(Object.assign(metal(PAL.belly, 0.34), { map: tile })))),
    radome: fill(own(baked(metal(PAL.radome, 0.24)))),
    fin: fill(own(baked(Object.assign(metal('#FFFFFF', 0.36), { map: finPaint() })))),
    seamFin: fill(own(baked(metal(shade(PAL.fin, 0.6), 0.5)))),
    frame: fill(own(baked(metal(PAL.frame, 0.4)))),
    dark: own(baked(Object.assign(paint('#0D0F11', 0.95), { side: THREE.DoubleSide }))),
    burnt: fill(own(baked(metal('#3A3E42', 0.42)))),
    petal: fill(own(baked(Object.assign(metal('#7E8489', 0.34), { side: THREE.DoubleSide })))),
    gear: fill(own(baked(std(PAL.gear, { rough: 0.5, metal: 0.35, flat: false })))),
    bright: fill(own(baked(std('#CCD0D4', { rough: 0.18, metal: 0.8, flat: false })))),
    steel: fill(own(baked(std('#6B7075', { rough: 0.4, metal: 0.6, flat: false })))),
    tyre: own(baked(std(PAL.tyre, { rough: 0.85, flat: false }))),
    tag: own(baked(std(PAL.tag, { rough: 0.7, side: THREE.DoubleSide }))),
    tub: own(baked(paint(PAL.tub, 0.85))),
    wall: own(baked(paint(PAL.wall, 0.8))),
    chock: baked(paint(PAL.chock, 0.7)),
  };
  // The canopy's glass catches the light pale green, strongest where it turns away from the eye,
  // so the bubble reads as glazed over the seats from any side (01, 03, 04).
  const glass = std(PAL.glass, { rough: 0.05, metal: 0.6, opacity: 0.3, flat: false });
  glass.depthWrite = false;
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float ijRim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
  totalEmissiveRadiance += vec3(0.26, 0.40, 0.33) * (0.07 + 0.8 * ijRim);
  diffuseColor.a = mix(diffuseColor.a, 0.7, ijRim);`);
  };
  // It breaks up with the hull, so the invisible jet has no bubble over its seats.
  const glaze = glass.onBeforeCompile;
  own(glass);
  const patches = glass.onBeforeCompile;
  glass.onBeforeCompile = (shader, renderer) => {
    glaze(shader, renderer);
    patches(shader, renderer);
  };
  glass.customProgramCacheKey = () => 'ij-glass-dissolve';
  const shell = ghost(v);
  Object.assign(shell, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

  // Each of the model's paint names, as this jet draws it. 'shell' is never drawn as paint: its
  // meshes are the shimmer's.
  const PAINTS = {
    hull: mat.hull, seam: mat.seam, store: mat.belly, radome: mat.radome, fin: mat.fin, seam_fin: mat.seamFin,
    frame: mat.frame, glass, tub: mat.tub, wall: mat.wall, dark: mat.dark, burnt: mat.burnt, petal: mat.petal,
    leg: mat.gear, bright: mat.bright, metal: mat.steel, tyre: mat.tyre, tag: mat.tag, chock: mat.chock, shell,
  };

  const casters = [];
  const meshes = [];
  const put = (parent, geometry, material, { cast = false, area = null } = {}) => {
    if (area) tally(area, geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = cast;
    parent.add(mesh);
    meshes.push(mesh);
    if (cast) casters.push(mesh);
    return mesh;
  };
  // What each material is made of, gathered and drawn as one mesh at the end.
  const heap = new Map();
  const add = (material, area, ...pieces) => {
    for (const piece of pieces.flat()) {
      tally(area, piece);
      heap.set(material, [...(heap.get(material) ?? []), piece]);
    }
  };

  // ---- the airframe, as Blender models it (01 to 12) ----
  // Drawn first with the stand-ins, then each mesh painted by the name its stand-in carries.
  const made = model(g, BYTES, STAND_INS);
  made.root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(made.root.matrixWorld).invert();
  const shells = [];
  let panes = null;
  let petalRing = null;
  const within = (child, node) => child === node || child.parent === node;
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    const name = child.material.name;
    child.material = PAINTS[name] ?? mat.hull;
    tally('hull', child.geometry);
    meshes.push(child);
    if (name === 'shell') {
      shells.push(child);
      child.castShadow = child.receiveShadow = false;
      return;
    }
    const solid = name !== 'glass';
    child.castShadow = child.receiveShadow = solid;
    if (solid && name !== 'chock') casters.push(child);
    if (name === 'glass' && within(child, made.nodes.canopy)) panes = child;
    if (name === 'petal' && within(child, made.nodes.burners)) petalRing = child;
    // The fin's patched paint lies flat over its side, as FIN_UV places it.
    if (name === 'fin' && !child.geometry.userData.finUV) {
      const p = child.geometry.attributes.position;
      const uv = child.geometry.attributes.uv;
      const at = new THREE.Matrix4().multiplyMatrices(toRoot, child.matrixWorld);
      const q = new THREE.Vector3();
      for (let i = 0; i < p.count; i += 1) {
        q.fromBufferAttribute(p, i).applyMatrix4(at);
        uv.setXY(i, (q.z - FIN_UV[0]) / (FIN_UV[1] - FIN_UV[0]), (q.y - FIN_UV[2]) / (FIN_UV[3] - FIN_UV[2]));
      }
      uv.needsUpdate = true;
      child.geometry.userData.finUV = true;
    }
  });
  const gear = legs(made, { gear_nose: [0, 1.95, 5.95], gear_left: [1.2, 1.82, -0.4], gear_right: [-1.2, 1.82, -0.4] });
  grounded(made, ['chocks']);
  const canopy = made.nodes.canopy;

  // ---- the shell: what is left of the hull once it is invisible, and the glass under it that
  // bends what lies behind it; the canopy's own on the canopy, so it swings up with it ----
  const glassHull = new THREE.Mesh(shells[0].geometry, refract(v));
  glassHull.position.copy(shells[0].position);
  glassHull.quaternion.copy(shells[0].quaternion);
  shells[0].parent.add(glassHull);
  meshes.push(glassHull);
  const ghostCanopy = new THREE.Mesh(panes.geometry, shell);
  ghostCanopy.position.copy(panes.position);
  ghostCanopy.quaternion.copy(panes.quaternion);
  panes.parent.add(ghostCanopy);
  meshes.push(ghostCanopy);
  tally('shell', panes.geometry);
  for (const mesh of [...shells, ghostCanopy, glassHull]) mesh.visible = false;

  // ---- the afterburners (09, 10): the petals glow with the burn; the lit cores just aft of the
  // flame holders, unseen until the engines burn, and the plume behind each ----
  // Each pipe is closed by the engine's face just forward of its flame holders, dark and solid, so
  // that from astern nothing is seen through the nozzles; it breaks up with the hull.
  put(g, merge([-1, 1].map((side) => placed(new THREE.CircleGeometry(NOZZLES.r, 24), [side * NOZZLES.x, NOZZLES.y, HOLDER + 0.12], [0, Math.PI, 0]))), mat.dark, { area: 'nozzles' });
  const coreMat = basic('#FFFFFF', { additive: true, opacity: 0, fog: false });
  coreMat.map = burnerCore();
  const cores = put(g, merge([-1, 1].map((side) => placed(new THREE.CircleGeometry(NOZZLES.r - 0.04, 24), [side * NOZZLES.x, NOZZLES.y, HOLDER - 0.02], [0, Math.PI, 0]))), coreMat, { area: 'nozzles' });
  cores.visible = false;
  const plumeMat = basic(PAL.burn, { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  plumeMat.map = plumeFade();
  const cone = (side) => {
    const geometry = new THREE.CylinderGeometry(0.1, NOZZLES.r - 0.06, 1, 14, 1, true);
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(side * NOZZLES.x, 0, -0.5);
    return geometry;
  };
  const plume = put(g, merge([cone(-1), cone(1)]), plumeMat, { area: 'nozzles' });
  plume.position.set(0, NOZZLES.y, NOZZLES.exit);
  plume.visible = false;
  const flames = [-1, 1].map((side) => glow(g, PAL.burn, 1.4, side * NOZZLES.x, NOZZLES.y, NOZZLES.exit - 0.15, 0));
  for (const flame of flames) flame.visible = false;

  // ---- the boarding ladder: it folds out of the port flank under the cockpit, from its head on
  // the rail to its foot on the deck; its treads come into view as it reaches them ----
  const mid = (LADDER.z0 + LADDER.z1) / 2;
  const reach = Math.hypot(LADDER.foot - LADDER.head, SILL);
  const stile = paint(PAL.gear, 0.5);
  const step = paint('#33393D', 0.8);
  const head = new THREE.Group();
  head.position.set(LANDING.x1, SILL, mid);
  head.rotation.z = Math.atan2(LADDER.foot - LADDER.head, SILL);
  g.add(head);
  const rails = [LADDER.z0, LADDER.z1].map((z) => {
    const bar = new THREE.BoxGeometry(0.06, reach, 0.035);
    bar.translate(0, -reach / 2, z - mid);
    const mesh = put(head, tally('ladder', bar), stile);
    return mesh;
  });
  rails.push(put(head, tally('ladder', cube(0.1, 0.05, LADDER.z1 - LADDER.z0 + 0.04, [-0.02, 0.0, 0])), stile));
  const treads = [];
  for (let i = 1; i <= LADDER.risers; i += 1) {
    const y = i * LADDER.rise;
    const x = i < LADDER.risers ? LADDER.foot - (i + 0.25) * LADDER.tread : (LANDING.x0 + LANDING.x1) / 2 + 0.05;
    const rung = put(g, tally('ladder', cube(LADDER.tread - 0.02, 0.035, LADDER.z1 - LADDER.z0 - 0.04, [x, y - 0.0175, mid])), step);
    rung.visible = false;
    treads.push({ rung, at: (SILL - y) / SILL });
  }

  // The rail plate: the canopy's port sill, a flat metal plate over the intake's shoulder from the
  // ladder's landing in to the rail's inner strip, level with the top tread, so the sill strip and
  // the landing the plan lays at SILL are a drawn surface the whole way across.
  put(g, tally('ladder', cube(0.52, 0.05, 0.84, [0.86, SILL - 0.027, 3.05])), step);

  // ---- the lamps (03, 04, 11, 12): lenses and glows in the model's bezels, always lit; green on
  // the starboard flank and red on the port flank as the taxi frames (nose right, green) and the
  // take-off frame (nose left, red) show them; the nose leg's folds away with its leg ----
  const lamps = [
    [LAMPS.starboard, PAL.green, 0.55, g],
    [LAMPS.port, PAL.red, 0.55, g],
    [LAMPS.belly, PAL.red, 0.6, g],
    [LAMPS.landing, PAL.white, 1.3, g],
    [GEAR.nose.lamp, PAL.white, 0.9, gear.gear_nose],
  ];
  const lights = [];
  for (const [[x, y, z], color, size, parent] of lamps) {
    lights.push(put(parent, tally('lamps', placed(new THREE.SphereGeometry(0.045, 10, 6), [x, y, z])), lit(color)));
    lights.push(glow(parent, color, size, x, y, z + (parent === gear.gear_nose ? 0.08 : 0), 0.9));
  }

  // ---- the serial, 0889 in red stencil on both sides under the cockpit (05) ----
  const serialMat = own(Object.assign(std('#FFFFFF', { rough: 0.35, metal: 0.2, opacity: 1 }), { emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.35 }));
  Object.assign(serialMat, { map: canvasTex(400, 140, stencil(SERIAL.text, PAL.serial)), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  serialMat.emissiveMap = serialMat.map;
  const decal = (side) => {
    const wide = SERIAL.high * 2.9;
    const high = SERIAL.high * 1.25;
    const rows = [];
    for (let j = 0; j <= 2; j += 1) {
      const y = SERIAL.y + lerp(-high / 2, high / 2, j / 2);
      const row = [];
      for (let i = 0; i <= 6; i += 1) {
        const z = SERIAL.z - side * lerp(-wide / 2, wide / 2, i / 6);
        row.push([side * (skinX(z, y) + 0.006), y, z]);
      }
      rows.push(row);
    }
    return outward(sheet(rows, { uv: (p, r, c) => [c / 6, r / 2] }), () => new THREE.Vector3(side, 0, 0));
  };
  add(serialMat, 'lamps', decal(1), decal(-1));

  // ---- the berth: the museum's placard by the nose (05, 18), the jet's name and particulars ----
  const stand = ground(g);
  stand.position.set(-3.7, 0, 8.6);
  stand.rotation.y = 0.45;
  const bronze = std('#2A2622', { rough: 0.5, metal: 0.4 });
  put(stand, merge([cube(0.07, 0.9, 0.07, [0, 0.45, -0.12]), cube(0.42, 0.04, 0.32, [0, 0.02, -0.1])]), bronze, { area: 'placard' });
  const board = new THREE.Group();
  board.position.set(0, 0.98, 0);
  board.rotation.x = -0.62;
  stand.add(board);
  put(board, cube(1.08, 0.7, 0.04, [0, 0, -0.025]), bronze, { area: 'placard' });
  sign(board, 1.02, 0.64, placard, { z: 0.0, ppm: 520 });

  // ---- the glints: thin lines of light along the spine and the leading edges, faint on the solid
  // jet, flaring as it breaks up, and all that shows of its edges in the clouds (17) ----
  const glints = [];
  const line = (points, base) => {
    const material = new THREE.LineBasicMaterial({ color: PAL.glint, transparent: true, opacity: base * GLOW.rest, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
    const geometry = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(...p)));
    g.add(new THREE.Line(geometry, material));
    glints.push({ material, base });
  };
  const top = (z0, z1, count) => Array.from({ length: count + 1 }, (_, i) => {
    const z = lerp(z0, z1, i / count);
    return [0, skinY(z, 0) + 0.012, z];
  });
  line(top(CANOPY.rear - 0.05, FIN.edge[0][0], 10), 0.42);                             // the spine, from the canopy back to the fin
  line(top(NOSE.tip - 0.02, CANOPY.foot + 0.02, 12), 0.38);                            // the radome and the nose
  for (const side of [-1, 1]) {
    line([WING.glove[0], WING.glove[1], WING.outer[1]].map(([x, z]) => [side * x, WING.y[0] + 0.006, z + 0.006]), 0.36);   // the glove's and the wing's leading edge
    line([TAIL.plane[0], TAIL.plane[1]].map(([x, z], i) => [side * x, TAIL.y[i] + 0.005, z + 0.004]), 0.28);               // the taileron's
    line([[side * (INTAKE.outer - 0.03), INTAKE.top + 0.006, INTAKE.lip], [side * (INTAKE.outer - 0.03), INTAKE.top + 0.006, INTAKE.lip - 2.4]], 0.24);  // the intake's top edge
  }
  line(FIN.edge.slice(0, 3).map(([z, y]) => [0, y, z + 0.01]), 0.34);                  // the fin's leading edge

  // ---- everything gathered, one mesh to a material ----
  for (const [material, pieces] of heap) put(g, merge(pieces), material);

  // ---- the cockpit seen through the canopy ----
  const crew = cockpit(g);

  // The dissolve reads each point in the hull's own coordinates, wherever the jet is; the ripple
  // runs on the clock, so the outline shimmers on its berth whether or not anyone is boarding.
  const sync = () => {
    if (v.uGone.value > 0) v.uHull.value.copy(g.matrixWorld).invert();
    v.uTime.value = performance.now() / 1000;
  };
  for (const mesh of meshes) if (veiled.has(mesh.material) || mesh.material === shell || mesh === glassHull) mesh.onBeforeRender = sync;

  const parts = {
    canopy, treads, rails, lines: glints, skin: mat.hull, plume, crew, lights, veil: v, spent,
    state: { ajar: -1, burn: 0, gone: 0, shown: '', seen: '' },
    burners: { cores, petals: petalRing, flames, plume },
    shell: { material: shell, meshes: [...shells, ghostCanopy], glass: glassHull },
    casters,
  };
  doors(0, parts);
  outline(parts, {}, LONG_AGO, 0, null, AT_REST);
  return parts;
}

// The museum's placard: dark, its lettering white, the jet's name, a line drawing of it from
// above, and its particulars.
function placard(pen, w, h) {
  pen.fillStyle = '#14202B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#C49A3A';
  pen.lineWidth = Math.max(2, w * 0.004);
  pen.strokeRect(w * 0.02, h * 0.03, w * 0.96, h * 0.94);
  const left = w * 0.06;
  const words = (string, y, size, weight, color, room = w * 0.55) => text(pen, string, left, y, { font: fitFont(pen, string, room, Math.round(h * size), FACE, weight, 1), color, base: 'middle' });
  words('ON DISPLAY', h * 0.12, 0.06, 600, '#C49A3A');
  words('INVISIBLE JET', h * 0.25, 0.14, 700, '#F2F2EE');
  words('Swing-wing strike jet, two seats side by side', h * 0.38, 0.055, 500, '#D8DCE0');
  pen.fillStyle = '#C49A3A';
  pen.fillRect(left, h * 0.45, w * 0.55, Math.max(2, h * 0.006));
  const facts = ['Serial 0889', 'Span 13.9 m, wings spread', 'Length 16.7 m with the probe', 'Two afterburning engines', 'Please do not touch the aircraft'];
  facts.forEach((fact, i) => words(fact, h * (0.53 + i * 0.085), 0.05, 500, i === facts.length - 1 ? '#E8C21E' : '#E9ECE4'));
  // The jet from above, nose up, from plan.js: the fuselage's width down its length, the wings,
  // the tailerons and the fin's line.
  const cx = w * 0.805;
  const scale = Math.min((h * 0.8) / (NOSE.probe - NOZZLES.exit), (w * 0.3) / (2 * WING.outer[1][0]));
  const at = (x, z) => [cx + x * scale, (h - (NOSE.probe - NOZZLES.exit) * scale) / 2 + (NOSE.probe - z) * scale];
  pen.strokeStyle = '#E9ECE4';
  pen.lineWidth = Math.max(1.5, w * 0.003);
  const outline = (points) => {
    pen.beginPath();
    points.forEach(([x, z], i) => (i ? pen.lineTo(...at(x, z)) : pen.moveTo(...at(x, z))));
    pen.closePath();
    pen.stroke();
  };
  const sides = BODY.map(([z, , a]) => [Math.max(a, z < INTAKE.lip && z > INTAKE.end ? INTAKE.outer * 0.95 : 0), z]);
  outline([...sides, ...sides.slice().reverse().map(([x, z]) => [-x, z])]);
  for (const s of [1, -1]) {
    outline([...WING.glove, ...WING.outer.slice(1, 3)].map(([x, z]) => [s * x, z]));
    outline(TAIL.plane.map(([x, z]) => [s * x, z]));
  }
  pen.beginPath();
  pen.moveTo(...at(0, NOSE.probe));
  pen.lineTo(...at(0, NOSE.tip));
  pen.stroke();
}

///////////////
// What moves
///////////////

// The canopy swings up about its back hinge, and the ladder unfolds from its head on the rail
// down to the deck, its treads coming into view as it reaches each (ajar 0 shut to 1 open).
export function doors(ajar, parts) {
  if (!parts?.state) return;
  if (ajar === parts.state.ajar) return;
  parts.state.ajar = ajar;
  parts.canopy.rotation.x = -CANOPY.open * between(ajar, ...TIMING.canopy);
  const out = between(ajar, ...TIMING.ladder);
  for (const rail of parts.rails) {
    rail.scale.y = Math.max(0.001, out);
    rail.visible = out > 0;
  }
  for (const tread of parts.treads) tread.rung.visible = out > 0 && out >= tread.at - 1e-6;
}

// How the jet is at rest on its berth with no one near: gone since long ago, its outline faint,
// nothing of its cockpit or its lamps showing.
export const LONG_AGO = -1e9;
export const AT_REST = { show: OUTLINE.rest, near: 0, flare: 0, crew: false, dip: 1 };

// How the jet is seen at t: solid, breaking up from `vanishAt` (null: never made to vanish),
// invisible, or coming back from `backAt`. `look` (invisiblejet.js's visibility()) says the rest:
// `show`, how strong the outline is, 0 to 1; `near`, how close to the eye it still shows, 0 not
// within 4 m to 1 within half a metre; `flare`, how far the glints flare besides the vanish's own
// flare; `crew`, whether the cockpit and the lamps show while the hull is gone; `dip`, how much of
// the vanish is left at this flicker of boarding. Without it the outline is at full and the
// cockpit always shows. The glints sit at GLOW.rest of their brightness (or GLOW.seated with the
// owner in a seat) and flare to full; the hull's skin and shadow go with it, the shell comes up
// as it goes, and the afterburners fade.
export function outline(parts, drive = {}, vanishAt = null, t = drive.t ?? 0, backAt = null, look = {}) {
  const s = parts?.state;
  if (!s) return;
  const { show = 1, near = 0, flare = 0, crew = true, dip = 1 } = look;
  const level = drive.seated ? GLOW.seated : GLOW.rest;
  const glare = Math.max(sparkle(t, vanishAt, backAt), flare);
  for (const line of parts.lines) line.material.opacity = line.base * (level + (1 - level) * glare);
  const k = gone(t, vanishAt, backAt) * dip;
  const seen = `${k}|${show}|${near}|${crew}`;
  if (seen === s.seen) return;
  s.seen = seen;
  const shown = crew || k < 0.999;
  parts.crew.visible = shown;
  for (const light of parts.lights) light.visible = shown;
  parts.shell.material.uniforms.uShow.value = k * show;
  parts.shell.material.uniforms.uNear.value = near;
  for (const mesh of parts.shell.meshes) mesh.visible = k * show > 0.002;
  parts.shell.glass.material.opacity = 0.42 * k * show;
  parts.shell.glass.visible = k * show > 0.002;
  if (k === s.gone) return;
  s.gone = k;
  parts.veil.uGone.value = k;
  parts.skin.opacity = 1 - k;
  for (const mesh of parts.casters) mesh.castShadow = k < 0.3;
  if (s.shown) burn(parts);                         // the afterburners, once they have been lit
}

// The afterburners: dark on the berth, a glow with a crew aboard, growing through the lift into a
// plume, full in flight, easing back as it lands. Only with someone aboard (kit.aboard).
export function engines(parts, drive = {}) {
  const s = parts?.state;
  if (!s) return;
  let level = 0;
  if (aboard(drive)) {
    const phase = drive.phase ?? 'docked';
    const flight = drive.flight ?? 0;
    level = phase === 'docked' ? IDLE : phase === 'lift' || phase === 'land' ? IDLE + (1 - IDLE) * flight : 1;
  }
  if (level === s.burn) return;
  s.burn = level;
  burn(parts);
}

// Paint the burners from the state: how hard they burn, and how far gone the jet is.
function burn(parts) {
  const s = parts.state;
  const shown = s.burn * (1 - 0.92 * s.gone);
  const key = shown.toFixed(3);
  if (key === s.shown) return;
  s.shown = key;
  const { cores, petals, flames, plume } = parts.burners;
  cores.material.opacity = Math.min(1, shown * 1.3);
  cores.visible = shown > 0.003;
  petals.material.emissive.set(PAL.burn).multiplyScalar(0.55 * shown);
  for (const flame of flames) {
    flame.material.opacity = 0.8 * shown;
    flame.visible = shown > 0.003;
  }
  const push = clamp((s.burn - IDLE) / (1 - IDLE));
  plume.material.opacity = 0.75 * shown;
  plume.scale.set(1, 1, 0.35 + 2.6 * push);
  plume.visible = shown > 0.003;
}

///////////////
// The cockpit, from outside
///////////////

// The cockpit as the hull shows it through its canopy and once it is invisible (15, 21): the two
// grey seats with their red headrests, the centre column between them with its lit panels and
// pipes, and the two hoods over the panel, plainly built. They are never dissolved. Returns the
// group.
export function cockpit(g) {
  const crew = new THREE.Group();
  g.add(crew);
  const mats = seatMats();
  for (const x of [SEATS.x, -SEATS.x]) seat(crew, x, mats, false);
  column(crew, mats, false);
  hoods(crew, Object.assign(paint(PAL.hood, 0.75), { side: THREE.DoubleSide }));
  return crew;
}
