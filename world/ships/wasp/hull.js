// The Wasp's hull from outside (design.md, "The hull"): the pod with its nose, pitot and glazed chin
// window, the stern narrowing into the boom and its tail cone, the fin with its rudder and the small
// T tailplane, the cross beam swept forward to the nacelles with its root fillets, pylons and
// bracing struts, the two nacelles (a bare-metal intake lip, the fan, the petalled nozzle with its
// cold throat), the strakes, the three retracting legs with their wells and doors, the underside,
// and the lamps on their fittings. Every measure is read from plan.js. Four holes are left open for
// the other parts: the cockpit opening under the canopy, the avionics hatch (HATCH), the port
// nacelle's cowl (COWL) and the chin window, glazed here and filled behind by the bays part.
//
// The frames decide how each kind of part is built, never the Wasp's outline: the slim pod barely
// deeper than the shoulders and the long boom of 01 and 11, the outrigger engines of 02-04, the
// lifting bodies' chin window, pitot boom and hanging gear doors of 07, 10 and 19, the metal nozzles
// of 09. Static parts are joined into one mesh per material; what moves (the legs, the gear doors,
// the lamps) stays apart. It returns { lamps } for burn.js.
import { THREE, std, glow } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { BODY, NOSE, PITOT, NOSE_WINDOW, GLARE, OPENING, BOOM, FIN, BEAM, BRACE, POD, COWL, GEAR, LAMPS, STRAKE, HATCH } from './plan.js';
import { PAL, SQUARE, section, skin, bubbleAt, loft, bar, extra, lit, clamp, ease, smooth } from './kit.js';

const TAU = Math.PI * 2;
const AROUND = 20;                                                             // points round each ring of the pod and the boom
const ROUND = 16;                                                              // points round each ring of a nacelle's body
const PETALS = POD.petals * 2;                                                 // points round the nozzle: a ridge and a seam for each petal
const GROOVE = { deep: 0.008, half: 0.015 };                                   // a panel break: how far it is sunk, and half its width
const BLEND = 0.25;                                                            // how far past the opening's ends the raised shoulders ease back
const WAIST = BODY[8][0];                                                      // the panel break at the waist, behind the beam
const NOSE_WELL = { z0: 1.90, z1: GEAR.nose.into[2], half: 0.10 };             // the nose leg's well under the chin
const MAIN_WELL = { z0: GEAR.main.at[1] - 0.35, z1: GEAR.main.at[1] + 0.35 };  // the main legs' wells in the nacelles' bellies
const LOWEST = 2.6;                                                            // how far round from the top the chin window's lower edge stops, short of the keel
const FOLD = { nose: -1.35, main: -1.2 };                                      // how far each leg swings forward about its top as it goes up
const SPLAY = 0.2;                                                             // how far an open gear door hangs out from straight down
const STROBE_Z = -1.40;                                                        // the belly strobe, under the turtle deck

// Which column of the pod's rings is moved onto each edge: the opening's, the hatch's, the chin
// window's top and bottom, the nose well's. The rest stand evenly round the ring.
const COL = { opening: 3, hatch: 2, glassTop: 6, glassLow: 8, well: 9 };
const BELLY = [7, 13];  // the faces between these columns are the grey belly

///////////////
// Materials
///////////////

// The hull's paint and metals smooth-shaded, made once for each set shipkit hands out: the pod, the
// nacelles and the round parts read as one surface each, not facets.
const FINISH = new WeakMap();
function finish(m) {
  if (!FINISH.has(m)) {
    const more = extra(m);
    const soft = (material) => Object.assign(material.clone(), { flatShading: false });
    // Paint with a faint glow of its own colour, so a flank turned from the hangar's lights stays a
    // colour and never goes black.
    const lifted = (material, k) => Object.assign(soft(material), { emissive: material.color.clone().multiplyScalar(k) });
    FINISH.set(m, {
      white: lifted(m.hull, 0.16),
      plate: lifted(m.plate, 0.16),
      accent: lifted(m.accent, 0.12),
      dark: soft(m.dark),
      // The gear's parts joined into one mesh each leg, their colours on the vertices.
      gear: Object.assign(soft(m.dark), { color: new THREE.Color(1, 1, 1), vertexColors: true, roughness: 0.55, metalness: 0.25 }),
      // The steady lamps' lenses and the flashers' dull ones, joined into one mesh.
      lens: Object.assign(lit('#FFFFFF'), { vertexColors: true }),
      // Bare metal that still reads grey with no sky to mirror, and the heat-straw of the petals' ends.
      metal: Object.assign(soft(more.metal), { metalness: 0.3, roughness: 0.4 }),
      burnt: std(new THREE.Color(PAL.metal).lerp(new THREE.Color(PAL.burnt), 0.55), { rough: 0.45, metal: 0.35, flat: false }),
      rubber: soft(more.rubber),
      glass: more.tint,
      cavity: std(PAL.black, { rough: 0.95, side: THREE.BackSide }),               // inside the nose bay and the nacelles, seen through their holes
      blade: std(PAL.metal, { rough: 0.35, metal: 0.7, side: THREE.DoubleSide }),  // the fan's blades
    });
  }
  return FINISH.get(m);
}

///////////////
// Geometry
///////////////

const v3 = (p) => new THREE.Vector3(...p);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lerp = (a, b, k) => a + (b - a) * k;
const within = (z, a, b) => z >= a - 1e-6 && z <= b + 1e-6;

// Reverse the winding of every face of a geometry.
function flip(geometry) {
  if (geometry.index) {
    const list = geometry.index.array;
    for (let k = 0; k < list.length; k += 3) [list[k + 1], list[k + 2]] = [list[k + 2], list[k + 1]];
    geometry.index.needsUpdate = true;
    return;
  }
  for (const attribute of Object.values(geometry.attributes)) {
    const n = attribute.itemSize;
    const list = attribute.array;
    for (let k = 0; k < attribute.count; k += 3) {
      for (let c = 0; c < n; c += 1) [list[(k + 1) * n + c], list[(k + 2) * n + c]] = [list[(k + 2) * n + c], list[(k + 1) * n + c]];
    }
    attribute.needsUpdate = true;
  }
}

// Turn a skin built ring by ring (its faces all turn the same way) to face along out(p) at its
// first face: lofts and lathes face whichever way their points run, this makes it the right one.
function orient(mesh, out) {
  const geometry = mesh.geometry;
  const position = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const at = (k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(k) : k);
  for (let k = 0; k < count; k += 3) {
    const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (normal.lengthSq() < 1e-12) continue;
    const middle = a.add(b).add(c).multiplyScalar(1 / 3);
    if (normal.dot(v3(out([middle.x, middle.y, middle.z]))) < 0) {
      flip(geometry);
      geometry.computeVertexNormals();
    }
    return mesh;
  }
  return mesh;
}

// A skin through rings of points, faced along out(p). kit's loft: `open(i, j)` leaves faces out.
function sheet(parent, rings, material, out, open = null, closed = true) {
  const mesh = orient(loft(rings, material, open, closed), out);
  parent.add(mesh);
  return mesh;
}

// A round tube from a to b, its radius r0 at a and r1 at b, open at both ends unless `capped`.
function tube(parent, a, b, r0, material, sides = 8, r1 = r0, capped = false) {
  const from = v3(a);
  const to = v3(b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, Math.max(0.001, from.distanceTo(to)), sides, 1, !capped), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  parent.add(mesh);
  return mesh;
}

// A surface turned about an axis through `at` along x or z: `profile` is [[r, along], ...], `along`
// measured on the axis from `at`; faced away from the axis at its first face, or toward it.
function turned(parent, profile, material, at, axis = 'z', segments = 12, inward = false) {
  const geometry = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(Math.max(0.0005, r), h)), segments);
  if (axis === 'z') geometry.rotateX(Math.PI / 2);
  if (axis === 'x') geometry.rotateZ(-Math.PI / 2);
  geometry.translate(...at);
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  const k = axis === 'x' ? 0 : 2;
  return orient(mesh, (p) => {
    const d = [p[0] - at[0], p[1] - at[1], p[2] - at[2]];
    d[k] = 0;
    return inward ? d.map((v) => -v) : d;
  });
}

// How many triangles a group holds.
function triangles(group) {
  let count = 0;
  group.traverse((o) => {
    if (o.isMesh) count += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  return Math.round(count);
}

// Join every mesh under `staged` into one mesh per material, added to `into`: a few draw calls for
// the whole hull. Each piece keeps its own normals (smooth where it was smooth).
function join(into, staged, shared = null) {
  staged.updateMatrixWorld(true);
  const heaps = new Map();
  staged.traverse((o) => {
    if (!o.isMesh) return;
    const key = shared ?? o.material;
    if (!heaps.has(key)) heaps.set(key, []);
    heaps.get(key).push(o);
  });
  for (const [material, meshes] of heaps) {
    const pieces = meshes.map((mesh) => {
      if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
      const piece = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      piece.applyMatrix4(mesh.matrixWorld);
      if (mesh.matrixWorld.determinant() < 0) flip(piece);
      if (shared) {
        const c = mesh.material.color;
        const n = piece.attributes.position.count;
        piece.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
      }
      return piece;
    });
    const count = pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const color = shared ? new Float32Array(count * 3) : null;
    let at = 0;
    for (const piece of pieces) {
      position.set(piece.attributes.position.array, at * 3);
      normal.set(piece.attributes.normal.array, at * 3);
      if (color) color.set(piece.attributes.color.array, at * 3);
      at += piece.attributes.position.count;
      piece.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    if (color) geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    const solid = !material.transparent && material.side !== THREE.BackSide;
    mesh.castShadow = solid;
    mesh.receiveShadow = solid;
    into.add(mesh);
  }
  staged.traverse((o) => o.geometry?.dispose());
  staged.clear();
}

///////////////
// The pod's skin
///////////////

// The pod at z, `turn` radians round from the top (PI / 2 the port flank, +x): kit's skin with its
// shoulders raised to the canopy's sill along the opening, so the canopy's edge sits on the hull
// all round (the tub's walls standing up to the sill, frames 17, 42), eased back into the pod's own
// section within BLEND of the opening's ends. Other parts lay decals by flankAt, which follows it.
export function skinAt(z, turn) {
  const p = skin(z, turn);
  const f = z < OPENING.z0 ? ease(OPENING.z0 - BLEND, OPENING.z0, z) : 1 - ease(OPENING.z1, OPENING.z1 + BLEND, z);
  if (f <= 0 || Math.cos(turn) <= 0) return p;
  const s = section(z);
  const { hw, sill } = bubbleAt(clamp(z, OPENING.z0, OPENING.z1));
  const edge = Math.min(hw, s.hw * 0.999);
  const top = s.cy + s.up * (1 - (edge / s.hw) ** SQUARE) ** (1 / SQUARE);
  const out = Math.abs(p[0]);
  const raised = out <= edge ? Math.max(p[1], sill) : p[1] + Math.max(0, sill - top) * (1 - smooth(clamp((out - edge) / (s.hw - edge))));
  p[1] += f * (raised - p[1]);
  return p;
}

// How far out the pod's port skin stands at z and height y, raised shoulders included.
export function flankAt(z, y) {
  if (skinAt(z, 0)[1] < y || skinAt(z, Math.PI)[1] > y) return 0;
  let [lo, hi] = [0, Math.PI];
  for (let k = 0; k < 40; k += 1) {
    const mid = (lo + hi) / 2;
    if (skinAt(z, mid)[1] > y) lo = mid;
    else hi = mid;
  }
  return skinAt(z, (lo + hi) / 2)[0];
}

// The turn from the top at which the pod's upper skin stands x out, and the turn at which its lower
// skin is at height y.
const rise = (s, x) => Math.asin(clamp((x / s.hw) ** (SQUARE / 2)));
const fall = (s, y) => Math.PI - Math.acos(clamp((s.cy - y) / s.down) ** (SQUARE / 2));

// The turns of a ring of the pod at z: evenly round, with the columns that make an edge moved onto
// it where this ring meets that opening.
function turnsAt(z) {
  const turns = Array.from({ length: AROUND }, (_, j) => (j / AROUND) * TAU);
  const s = section(z);
  const set = (j, turn) => {
    turns[j] = turn;
    turns[AROUND - j] = TAU - turn;
  };
  if (within(z, OPENING.z0, OPENING.z1)) set(COL.opening, rise(s, Math.min(bubbleAt(z).hw, s.hw * 0.999)));
  if (within(z, HATCH.z0, HATCH.z1)) set(COL.hatch, rise(s, HATCH.half));
  if (within(z, NOSE_WINDOW.z0, NOSE_WINDOW.z1)) {
    set(COL.glassTop, fall(s, NOSE_WINDOW.y1));
    set(COL.glassLow, Math.min(LOWEST, fall(s, NOSE_WINDOW.y0)));
  }
  if (within(z, NOSE_WELL.z0, NOSE_WELL.z1)) set(COL.well, Math.PI - rise(s, NOSE_WELL.half));
  return turns;
}

// The boom aft of the pod: its middle's height and radius at z, and the tail cone's ogive behind it.
function boomAt(z) {
  const k = clamp((BOOM.z0 - z) / (BOOM.z0 - BOOM.z1));
  const cy = lerp(BOOM.y0, BOOM.y1, k);
  if (z >= BOOM.z1) return { cy, r: lerp(BOOM.r0, BOOM.r1, k) };
  const c = clamp((BOOM.z1 - z) / (BOOM.z1 - BOOM.cone));
  return { cy, r: BOOM.r1 * Math.sqrt(Math.max(0, 1 - c * c)) };
}
const boomTop = (z) => boomAt(z).cy + boomAt(z).r;

// The stations along the pod and boom, aft to fore, and the three panel breaks, each a narrow
// sunk ring between two of the skin's own (frames 07, 10: the lifting bodies' panel joints).
const GROOVES = [WAIST, OPENING.z0, OPENING.z1];
const STATIONS = (() => {
  const list = [BOOM.z1 - 0.13, BOOM.z1, FIN.outline[0][0], BOOM.z0, -2.05, -1.75, HATCH.z0, -1.25, HATCH.z1, -0.62,
    -0.20, 0.05, 0.30, 0.55, 0.80, 1.05, 1.25, 1.70, NOSE_WELL.z0, NOSE_WINDOW.z0, 2.22, NOSE_WELL.z1, GLARE.z1,
    NOSE_WINDOW.z1, 2.85, 2.97, NOSE];
  for (const z of GROOVES) list.push(z - GROOVE.half, z, z + GROOVE.half);
  return [...new Set(list.map((z) => Math.round(z * 1000) / 1000))].sort((a, b) => a - b);
})();

// One ring of the skin at z: the pod's section forward of the boom's root, the boom's circle aft of
// it, sunk at a panel break.
function ring(z) {
  const turns = turnsAt(z);
  const sunk = GROOVES.some((g) => Math.abs(g - z) < 1e-6) ? GROOVE.deep : 0;
  if (z >= BOOM.z0) {
    const cy = section(z).cy;
    return turns.map((turn) => {
      const p = skinAt(z, turn);
      const d = Math.hypot(p[0], p[1] - cy) || 1;
      return [p[0] * (1 - sunk / d), cy + (p[1] - cy) * (1 - sunk / d), z];
    });
  }
  const { cy, r } = boomAt(z);
  return turns.map((turn) => [r * Math.sin(turn), cy + r * Math.cos(turn), z]);
}

///////////////
// The pod, the nose and the boom
///////////////

// The pod and the boom in one skin from the tail cone to the nose: warm white above, the grey
// belly below a line along each flank, the cockpit opening, the hatch, the nose well and the chin
// window left open. Then the nose's collar and pitot.
function pod(part, mats) {
  const tail = Array.from({ length: AROUND }, () => [0, boomAt(BOOM.cone).cy, BOOM.cone]);
  const tip = Array.from({ length: AROUND }, () => [0, section(NOSE).cy, NOSE + 0.01]);
  const all = [tail, ...STATIONS.map(ring), tip];
  const zs = [BOOM.cone, ...STATIONS, NOSE + 0.01];
  const both = (i, a, b) => within(zs[i], a, b) && within(zs[i + 1], a, b);
  const side = (j, from, to) => (j >= from && j < to) || (j >= AROUND - to && j < AROUND - from);
  const cut = (i, j) => (both(i, OPENING.z0, OPENING.z1) && (j < COL.opening || j >= AROUND - COL.opening))
    || (both(i, HATCH.z0, HATCH.z1) && (j < COL.hatch || j >= AROUND - COL.hatch))
    || (both(i, NOSE_WELL.z0, NOSE_WELL.z1) && j >= COL.well && j < AROUND - COL.well)
    || (both(i, NOSE_WINDOW.z0, NOSE_WINDOW.z1) && side(j, COL.glassTop, COL.glassLow));
  const belly = (j) => j >= BELLY[0] && j < BELLY[1];
  const out = (p) => [p[0], p[1] - (p[2] >= BOOM.z0 ? section(p[2]).cy : boomAt(p[2]).cy), 0];
  sheet(part, all, mats.white, out, (i, j) => cut(i, j) || belly(j));
  sheet(part, all, mats.plate, out, (i, j) => cut(i, j) || !belly(j));

  // The collar at the nose's tip and the pitot boom on it, its head and two vanes (07, 08, 10, 12).
  const [x, y, z0] = PITOT.root;
  const reach = PITOT.tip[2] - z0;
  const r = PITOT.r;
  turned(part, [
    [PITOT.collar * 0.85, -0.08], [PITOT.collar, -0.04], [PITOT.collar * 0.92, 0.02], [PITOT.collar * 0.55, 0.07],
    [r * 1.1, 0.13], [r, 0.16], [r, reach - 0.11], [r * 1.25, reach - 0.09], [r * 1.25, reach - 0.03], [r * 0.5, reach], [0, reach],
  ], mats.metal, [x, y, z0], 'z', 8);
  const vane = PITOT.tip[2] - 0.2;
  bar(part, [x, y - r, vane], [x, y - r - 0.05, vane - 0.06], 0.004, mats.dark, 0.03);
  bar(part, [x + r, y, vane], [x + r + 0.05, y, vane - 0.06], 0.03, mats.dark, 0.004);
}

// The chin window, both sides of the chin (07, 10, 19, 20): the glass a little sunk in the hole the
// skin leaves, a raised frame round it, and behind it the nose bay's dark lining, which the bays
// part fills with the bay's works.
function chinWindow(part, mats) {
  const zs = STATIONS.filter((z) => within(z, NOSE_WINDOW.z0, NOSE_WINDOW.z1));
  for (const side of [1, -1]) {
    const cols = side > 0 ? [COL.glassTop, COL.glassTop + 1, COL.glassLow] : [AROUND - COL.glassLow, AROUND - COL.glassLow + 1, AROUND - COL.glassTop];
    const grid = zs.map((z) => {
      const rim = ring(z);
      const cy = section(z).cy;
      return cols.map((j) => {
        const p = rim[j];
        const d = Math.hypot(p[0], p[1] - cy);
        return { p, n: [p[0] / d, (p[1] - cy) / d, 0] };
      });
    });
    sheet(part, grid.map((row) => row.map(({ p, n }) => add(p, n, -0.006))), mats.glass, (p) => [p[0], p[1] - 1.1, 0], null, false);

    // The frame: round the window's edge, top aft to fore, down the front, bottom fore to aft, up the back.
    const last = grid.length - 1;
    const top = side > 0 ? 0 : 2;
    const low = 2 - top;
    const loop = [
      ...grid.map((row) => row[top]),
      grid[last][1], grid[last][low],
      ...grid.slice(0, last).reverse().map((row) => row[low]),
      grid[0][1],
    ];
    const middle = loop.reduce((sum, { p }) => add(sum, p, 1 / loop.length), [0, 0, 0]);
    const rows = [...loop, loop[0]].map(({ p, n }) => {
      const away = [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]];
      const off = away[0] * n[0] + away[1] * n[1];
      const d = [away[0] - off * n[0], away[1] - off * n[1], away[2]];
      const len = Math.hypot(...d) || 1;
      const u = d.map((c) => c / len);
      return [add(add(p, n, 0.007), u, -0.004), add(add(p, n, 0.007), u, 0.024), add(add(p, n, -0.002), u, 0.03)];
    });
    sheet(part, rows, mats.dark, () => [side, -0.4, 0], null, false);
  }

  // The nose bay's lining: a coarse shell inside the skin, seen only from within (its far wall and
  // ends dark through the glass and the nose well).
  const COARSE = 12;
  const bay = [NOSE_WELL.z0 - 0.04, 2.30, NOSE_WINDOW.z1, NOSE_WINDOW.z1 + 0.14];
  const lining = bay.map((z) => {
    const cy = section(z).cy;
    return Array.from({ length: COARSE }, (_, j) => {
      const p = skin(z, (j / COARSE) * TAU);
      return [p[0] * 0.93, cy + (p[1] - cy) * 0.93, z];
    });
  });
  const end = (z) => Array.from({ length: COARSE }, () => [0, section(z).cy, z]);
  sheet(part, [end(bay[0]), ...lining, end(bay[bay.length - 1])], mats.cavity, (p) => [p[0], p[1] - section(p[2]).cy, p[2] - 2.35]);
}

// The strakes along both flanks at the walk's height, from the waist to just aft of the ladder: a
// flat top (the wing walk on the port side), a rounded outer edge, a fillet under it into the flank,
// both ends faired into the skin.
function strakes(part, mats) {
  const zs = [STRAKE.z0 - 0.30, STRAKE.z0 - 0.12, STRAKE.z0, -0.70, -0.25, STRAKE.z1, STRAKE.z1 + 0.08, STRAKE.z1 + 0.22];
  const top = STRAKE.y;
  const th = STRAKE.thick;
  for (const side of [1, -1]) {
    const rings = zs.map((z) => {
      const w = z > STRAKE.z1 ? 1 - ease(STRAKE.z1, STRAKE.z1 + 0.22, z) : 1 - ease(STRAKE.z0, STRAKE.z0 - 0.30, z);
      const root = flankAt(z, top) - 0.03;
      const edge = root + (STRAKE.out - root) * w;
      const round = Math.max(root, edge - 0.03);
      return [
        [side * root, top, z],
        [side * round, top, z],
        [side * edge, top - th / 2, z],
        [side * round, top - th, z],
        [side * (flankAt(z, top - th - 0.12) - 0.02), top - th - 0.12, z],
      ];
    });
    sheet(part, rings, mats.white, () => [side, 0.3, 0], null, false);
  }
}

// The stern: the fin on the boom with a low dorsal fillet ahead of it, split by a 1 cm gap at the
// rudder's hinge line (09); the T tailplane across its top (01, 03) with a tip fairing that carries
// the beacon.
function tail(part, mats) {
  const [[lz0, ly0], [tz0], [tz1, ly1], [lz1]] = FIN.outline;
  const lead = (y) => lz0 + (lz1 - lz0) * (y - ly0) / (ly1 - ly0);
  const trail = (y) => tz0 + (tz1 - tz0) * (y - ly0) / (ly1 - ly0);
  const gap = 0.005;
  const levels = [ly0 - 0.08, (ly0 + ly1) / 2, ly1 - 0.01];
  const half = (y) => (FIN.thick / 2) * lerp(1, 0.7, clamp((y - ly0) / (ly1 - ly0)));
  const aerofoil = (from, to, y, shape) => {
    const h = half(y);
    const plus = shape.map(([s, t]) => [h * t, y, lerp(from, to, s)]);
    const minus = shape.map(([s, t]) => [-h * t, y, lerp(from, to, s)]);
    return [...plus.reverse(), ...minus.slice(1)];
  };
  const blade = [[0, 0], [0.04, 0.6], [0.15, 0.9], [0.4, 1], [0.7, 0.95], [1, 0.8]];
  const rudder = [[0, 0], [0.55, 0.45], [1, 0.75]];
  sheet(part, levels.map((y) => aerofoil(lead(y), FIN.rudder + gap, y, blade)), mats.accent, (p) => [p[0], 0, 0]);
  sheet(part, levels.map((y) => aerofoil(trail(y), FIN.rudder - gap, y, rudder)), mats.accent, (p) => [p[0], 0, 0]);
  const fillet = [lz0 + 0.55, lz0 + 0.25, lead(ly0 + 0.17) - 0.03].map((z, i) => {
    const w = [0, 0.03, 0.035][i];
    const b = boomTop(z);
    const up = [0, 0.06, ly0 + 0.17 - b][i];
    return [[w, b - 0.02, z], [0, b + up, z], [-w, b - 0.02, z]];
  });
  sheet(part, fillet, mats.accent, (p) => [p[0], 0.5, 0], null, false);

  // The tailplane: a thin symmetric section, its chord tapering from root to tip, the tips rounded.
  const { y, half: span, root, tip, thick } = FIN.plane;
  const chord = [[1, 0], [0.7, 0.6], [0.4, 0.94], [0.18, 1], [0.06, 0.78], [0.015, 0.42], [0, 0]];
  const plane = [-span - 0.012, -span, 0, span, span + 0.012].map((x) => {
    const k = clamp(Math.abs(x) / span);
    const [front, back] = [lerp(root[0], tip[0], k), lerp(root[1], tip[1], k)];
    const t = Math.abs(x) > span ? 0 : thick / 2;
    const upper = chord.map(([s, h]) => [x, y + t * h, lerp(front, back, s)]);
    const lower = chord.slice(0, -1).reverse().map(([s, h]) => [x, y - t * h, lerp(front, back, s)]);
    return [...upper, ...lower];
  });
  sheet(part, plane, mats.white, (p) => [0, p[1] - y, 0], null, false);
  turned(part, [
    [0, root[1] + 0.06], [0.014, root[1] + 0.1], [0.03, root[1] + 0.22], [0.034, lerp(root[0], root[1], 0.35)],
    [0.03, root[0] - 0.06], [0, root[0] - 0.02],
  ], mats.white, [0, y + thick / 2 + 0.004, 0], 'z', 8);
}

// The beam, swept forward from behind the cockpit to the nacelles (02-04): a real section with a
// round leading edge, a flat top (the walk on the port side) and a sharp trailing edge, white above
// and grey below, thinning from root to tip; under each end a fillet onto the nacelle (the pylon);
// and the bracing strut each side back to the pod's lower flank on its two end fittings.
function beam(part, mats) {
  const far = Math.max(...BEAM.plan.map(([x]) => x));
  const tipAt = BEAM.plan.findIndex(([x]) => x === far);
  const leading = BEAM.plan.slice(0, tipAt + 1);
  const trailing = BEAM.plan.slice(tipAt + 1).reverse();
  const along = (edge, x) => {
    if (x <= edge[0][0]) return edge[0][1];
    for (let i = 0; i < edge.length - 1; i += 1) {
      const [[x0, z0], [x1, z1]] = [edge[i], edge[i + 1]];
      if (x <= x1) return lerp(z0, z1, (x - x0) / (x1 - x0));
    }
    return edge[edge.length - 1][1];
  };
  const { root, tip } = BEAM;
  const k = (x) => clamp((x - root.x) / (tip.x - root.x));
  const thick = (x) => lerp(root.thick, tip.thick, k(x));
  const top = (x) => lerp(root.y + root.thick / 2, tip.y + tip.thick / 2, k(x)) - 0.01 * (1 - ease(STRAKE.out, STRAKE.out + 0.3, x));
  const yt = (s) => 5 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4);
  const CHORD = [1, 0.9, 0.75, 0.55, 0.35, 0.18, 0.08, 0.025, 0];
  const under = (x, s) => top(x) - thick(x) / 2 - thick(x) * 0.9 * yt(s);
  const profileAt = (x, side) => {
    const t = thick(x);
    const mid = top(x) - t / 2;
    const z = (s) => lerp(along(leading, x), along(trailing, x), s);
    const upper = CHORD.map((s) => [side * x, mid + t * Math.min(0.5, 1.3 * yt(s)), z(s)]);
    const lower = CHORD.slice(0, -1).reverse().map((s) => [side * x, under(x, s), z(s)]);
    return [...upper, ...lower];
  };
  const SPAN = [0.40, STRAKE.out, 1.10, 1.40, 2.20, tip.x + 0.06];
  const upperFaces = CHORD.length - 1;
  for (const side of [1, -1]) {
    const rings = SPAN.map((x) => profileAt(x, side));
    const mid = (p) => [0, p[1] - (top(Math.abs(p[0])) - thick(Math.abs(p[0])) / 2), 0];
    sheet(part, rings, mats.white, mid, (i, j) => j >= upperFaces, false);
    sheet(part, rings, mats.plate, mid, (i, j) => j < upperFaces, false);

    // The pylon: a fillet in the corner under the beam's end and the nacelle's inboard flank.
    const x0 = POD.x - POD.r - 0.12;
    const a = 2.05;
    const on = [POD.x - POD.r * Math.sin(a), POD.y + POD.r * Math.cos(a)];
    const fillet = [0.04, 0.2, 0.5, 0.8, 0.96].map((s, i, list) => {
      const z = lerp(along(leading, x0), along(trailing, x0), s);
      const from = [x0, under(x0, s) + 0.004];
      const corner = [POD.x - POD.r + 0.004, from[1]];
      const middle = [(from[0] + on[0]) / 2, (from[1] + on[1]) / 2];
      const bend = [lerp(middle[0], corner[0], 0.3), lerp(middle[1], corner[1], 0.3)];
      const grow = i === 0 || i === list.length - 1 ? 0.15 : 1;
      return [from, bend, on].map(([px, py]) => [side * lerp(corner[0], px, grow), lerp(corner[1], py, grow), z]);
    });
    sheet(part, fillet, mats.plate, () => [-side, -1, 0], null, false);

    // The bracing strut and its end fittings.
    const from = [side * BRACE.from[0], BRACE.from[1], BRACE.from[2]];
    const to = [side * BRACE.to[0], BRACE.to[1], BRACE.to[2]];
    tube(part, from, to, BRACE.r, mats.white, 8);
    for (const [p, q] of [[from, to], [to, from]]) {
      const d = v3(q).sub(v3(p)).normalize();
      tube(part, p, add(p, [d.x, d.y, d.z], 0.09), BRACE.r * 1.45, mats.metal, 8, BRACE.r * 1.1, true);
    }
  }
}

///////////////
// The nacelles
///////////////

// One nacelle (02-04 for where it sits, 07 and 09 for the metal of its ends): the yellow body with
// its cowl lines, the hollow bare-metal intake lip, the duct to the fan face and its spinner, the
// petalled nozzle with its straw-tinted ends and the dark throat (the cold engine, 05, 09), the
// main leg's well in its belly, and on the port one the cowl left open for the bays part. Its
// inside is lined dark, so the holes show a cavity, not the hangar through it.
function nacelle(part, mats, side) {
  const cx = side * POD.x;
  const at = (z, a, r) => [cx - side * r * Math.sin(a), POD.y + r * Math.cos(a), z];
  const out = (p) => [p[0] - cx, p[1] - POD.y, 0];
  const face = POD.z1 - POD.fan;
  // Fullest through the middle, easing in over the front third to the intake and aft to the nozzle:
  // head-on the engines stand a good deal smaller than the pod's shoulders (03).
  const radius = (z) => POD.r * (z >= 0 ? 1 - 0.16 * smooth(clamp((z - 0.55) / (POD.z1 - 0.55))) : lerp(1, 0.885, smooth(clamp(-z / 0.55))));
  const zs = [-0.55, -0.40, MAIN_WELL.z0, 0.10, MAIN_WELL.z1, 0.90, 1.70, POD.z1 - 0.10];
  for (const z of [COWL.z0, COWL.z1]) zs.push(z - GROOVE.half * 0.8, z, z + GROOVE.half * 0.8);
  zs.sort((p, q) => p - q);
  const rings = zs.map((z) => {
    const r = radius(z) - ([COWL.z0, COWL.z1].includes(z) ? GROOVE.deep : 0);
    return Array.from({ length: ROUND }, (_, j) => at(z, (j / ROUND) * TAU, r));
  });
  const step = TAU / ROUND;
  const [c0, c1] = [Math.round(COWL.from / step), Math.round(COWL.to / step)];
  const both = (i, a, b) => within(zs[i], a, b) && within(zs[i + 1], a, b);
  const cut = (i, j) => (side > 0 && both(i, COWL.z0, COWL.z1) && j >= c0 && j < c1)
    || (both(i, MAIN_WELL.z0, MAIN_WELL.z1) && j >= ROUND / 2 - 1 && j < ROUND / 2 + 1);
  sheet(part, rings, mats.accent, out, cut);

  // The intake: the lip rolled over from the body into the duct, the duct, the fan's face.
  const lip = POD.lip;
  const z1 = POD.z1;
  const axis = [cx, POD.y, 0];
  turned(part, [[radius(z1 - 0.10), z1 - 0.10], [radius(z1) * 0.99, z1 - 0.035], [(radius(z1) + lip) / 2 + 0.004, z1], [lip + 0.006, z1 - 0.015], [lip, z1 - 0.04], [lip, z1 - 0.07]], mats.metal, axis, 'z', ROUND);
  turned(part, [[lip, z1 - 0.07], [lip - 0.018, face + 0.01]], mats.dark, axis, 'z', ROUND, true);
  const back = new THREE.Mesh(new THREE.CircleGeometry(lip - 0.012, ROUND), mats.dark);
  back.position.set(cx, POD.y, face - 0.03);
  part.add(back);
  turned(part, [[0.075, face - 0.02], [0.075, face + 0.01], [0.06, face + 0.06], [0.035, face + 0.1], [0, face + 0.125]], mats.metal, axis, 'z', 10);
  const blades = [];
  const BLADES = 14;
  for (let b = 0; b < BLADES; b += 1) {
    const a = (b / BLADES) * TAU * side;
    const point = (r, turn, z) => [cx + r * Math.sin(a + turn), POD.y + r * Math.cos(a + turn), z];
    const [r0, r1] = [0.07, lip - 0.02];
    blades.push(point(r0, 0, face + 0.025), point(r0, 0.22 * side, face - 0.02), point(r1, 0.08 * side, face + 0.012));
    blades.push(point(r1, 0.08 * side, face + 0.012), point(r0, 0.22 * side, face - 0.02), point(r1, 0.24 * side, face - 0.008));
  }
  const fan = new THREE.BufferGeometry();
  fan.setAttribute('position', new THREE.Float32BufferAttribute(blades.flat(), 3));
  fan.computeVertexNormals();
  part.add(new THREE.Mesh(fan, mats.blade));

  // The nozzle: twelve petals (a ridge and a seam each) closing from the body to the exit, the last
  // of them heat-tinted, the exit's edge notched between the petals, and inside it the throat.
  const petal = (z, r, notch = 0, seam = 0.95) => Array.from({ length: PETALS }, (_, c) => at(z + (c % 2 ? notch : 0), (c / PETALS) * TAU, r * (c % 2 ? seam : 1)));
  const exit = POD.z0;
  const mouth = POD.throat + 0.025;
  const notch = 0.035;
  sheet(part, [petal(-0.53, radius(-0.55) - 0.004, 0, 1), petal(-0.66, POD.r * 0.84), petal(exit + 0.07, POD.r * 0.775)], mats.metal, out);
  sheet(part, [petal(exit + 0.07, POD.r * 0.775), petal(exit, POD.r * 0.74, notch), petal(exit, mouth, notch)], mats.burnt, out);
  sheet(part, [petal(exit, mouth, notch), petal(exit + 0.13, POD.throat, 0, 1)], mats.dark, (p) => [cx - p[0], POD.y - p[1], 0]);

  // Down the throat, so it reads as a cold engine and not a black disc: the exhaust cone pointing
  // aft and four stator vanes holding it, in front of burn.js's throat disc (exit + 0.12), which
  // stays the dark back wall parked and glows between the vanes with the master on (09).
  const root = exit + 0.115;
  turned(part, [[0.085, root], [0.07, exit + 0.07], [0, exit + 0.02]], mats.metal, axis, 'z', 8);
  for (let v = 0; v < 4; v += 1) {
    const a = (v + 0.5) * (TAU / 4);
    const spoke = (r) => [cx + r * Math.sin(a), POD.y + r * Math.cos(a), root - 0.012];
    bar(part, spoke(0.07), spoke(POD.throat + 0.004), 0.014, mats.burnt, 0.02);
  }

  // The lining inside the body.
  const COARSE = 8;
  const inner = [-0.56, 0.2, 1.0, face - 0.04].map((z) => Array.from({ length: COARSE }, (_, j) => at(z, (j / COARSE) * TAU, radius(z) * 0.9)));
  const end = (z) => Array.from({ length: COARSE }, () => [cx, POD.y, z]);
  sheet(part, [end(-0.56), ...inner, end(face - 0.04)], mats.cavity, (p) => [p[0] - cx, p[1] - POD.y, p[2] - 0.6]);
}

///////////////
// The gear
///////////////

// A wheel on an axle along x at `c`: the tyre, and the hub unless it is hidden in a spat.
function wheel(parent, mats, c, r, w, hub = true) {
  turned(parent, [[r * 0.62, -w * 0.46], [r * 0.9, -w / 2], [r, -w * 0.2], [r, w * 0.2], [r * 0.9, w / 2], [r * 0.62, w * 0.46]], mats.rubber, c, 'x', 12);
  if (hub) tube(parent, add(c, [-w * 0.47, 0, 0]), add(c, [w * 0.47, 0, 0]), r * 0.62, mats.metal, 10, r * 0.62, true);
}

// A gear door: a plate hung on a hinge along z at `hinge` [x, y], reaching to `end` [x, y] when
// shut, from z0 to z1, pitched to follow the skin. It hangs open on the berth and shuts as its leg
// folds away, read from the leg's group as the hangar folds it, in every picture it is drawn in.
function door(g, material, hinge, end, z0, z1, pitch, legGroup) {
  const outer = new THREE.Group();
  outer.position.set(hinge[0], hinge[1], (z0 + z1) / 2);
  outer.rotation.x = pitch;
  g.add(outer);
  const turn = new THREE.Group();
  outer.add(turn);
  const width = Math.hypot(end[0] - hinge[0], end[1] - hinge[1]);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(width, 0.006, (z1 - z0) / Math.cos(pitch)), material);
  plate.position.x = width / 2;
  plate.castShadow = true;
  turn.add(plate);
  const shut = Math.atan2(end[1] - hinge[1], end[0] - hinge[0]);
  let open = -Math.PI / 2 + (end[0] > hinge[0] ? -SPLAY : SPLAY);
  if (shut > Math.PI / 2) open += TAU;
  const swing = (k) => {
    turn.rotation.z = lerp(shut, open, k);
  };
  swing(1);
  plate.onBeforeRender = () => swing(legGroup.visible ? ease(0.2, 0.6, legGroup.scale.x) : 0);
  return plate;
}

// Swing a leg's frame forward about its top as the hangar folds the leg away (its group's scale
// running from 1, down, to 0, up), so it folds into its well rather than only shrinking.
function folding(mesh, legGroup, pivot, angle) {
  mesh.onBeforeRender = () => {
    pivot.rotation.x = angle * ease(1, 0.35, legGroup.visible ? legGroup.scale.x : 0);
  };
}

// The nose leg under the chin, raked forward (01, 02, 07): the strut and its chromed oleo, a torque
// link, the fork, the wheel, and the landing lamp on its bracket; the well's two doors.
function noseLeg(g, mats, lamps) {
  const { at: [x, z], top, r, w, rake, into } = GEAR.nose;
  const group = leg(g, into);
  const zTop = z - (top - r) * Math.tan(rake);
  const pivot = new THREE.Group();
  pivot.position.set(x, top, zTop);
  group.add(pivot);
  const staged = new THREE.Group();
  const down = [0, r - top, z - zTop];
  const length = Math.hypot(...down);
  const along = (k) => down.map((c) => c * k);
  const ahead = [0, down[2] / length, -down[1] / length];
  const fork = w / 2 + 0.018;
  tube(staged, along(-0.12), along(0.56), 0.034, mats.dark, 8);
  tube(staged, along(0.5), along(0.86), 0.023, mats.metal, 8);
  const knee = add(along(0.68), ahead, 0.075);
  bar(staged, add(along(0.5), ahead, 0.02), knee, 0.016, mats.dark, 0.012);
  bar(staged, knee, add(along(0.85), ahead, 0.02), 0.016, mats.dark, 0.012);
  for (const s of [-1, 1]) bar(staged, add(along(0.8), [s * fork, 0, 0]), add(along(1), [s * fork, 0, 0]), 0.012, mats.dark, 0.05);
  bar(staged, add(along(0.8), [-fork, 0, 0]), add(along(0.8), [fork, 0, 0]), 0.03, mats.dark, 0.03);
  tube(staged, add(along(1), [-fork - 0.012, 0, 0]), add(along(1), [fork + 0.012, 0, 0]), 0.013, mats.metal, 6);
  wheel(staged, mats, along(1), r, w);
  const lamp = LAMPS.landing.at.map((c, i) => c - pivot.position.getComponent(i));
  bar(staged, along((top - LAMPS.landing.at[1]) / (top - r)), add(lamp, [0, 0, -0.07]), 0.02, mats.dark, 0.02);
  tube(staged, add(lamp, [0, 0, -0.08]), add(lamp, [0, 0, -0.015]), 0.034, mats.dark, 8, 0.04, true);
  join(pivot, staged, mats.gear);
  folding(pivot.children[0], group, pivot, FOLD.nose);
  lamps.landing = bulb(pivot, lamp, LAMPS.landing.color, 0.5, 0.032);

  // The doors on the chin well, hinged along its sides.
  const [y0, y1] = [skinAt(NOSE_WELL.z0, Math.PI)[1], skinAt(NOSE_WELL.z1, Math.PI)[1]];
  const pitch = -Math.atan2(y1 - y0, NOSE_WELL.z1 - NOSE_WELL.z0);
  const keel = (y0 + y1) / 2;
  for (const s of [1, -1]) door(g, mats.plate, [s * NOSE_WELL.half, keel + 0.006], [0, keel - 0.004], NOSE_WELL.z0, NOSE_WELL.z1, pitch, group);
}

// A main leg under a nacelle (01-03, 10): the strut and oleo, the drag brace forward to the
// nacelle's belly, the wheel in its spat (the spats of 01-05, here the Wasp's yellow); the well's
// two doors hang open beside it.
function mainLeg(g, mats, side) {
  const { at: [ax, z], top, r, w, into } = GEAR.main;
  const x = side * ax;
  const group = leg(g, [side * into[0], into[1], into[2]]);
  const pivot = new THREE.Group();
  pivot.position.set(x, top, z);
  group.add(pivot);
  const staged = new THREE.Group();
  const drop = top - r;
  tube(staged, [0, 0.06, 0], [0, -drop * 0.55, 0], 0.036, mats.dark, 8);
  tube(staged, [0, -drop * 0.5, 0], [0, -drop + 0.2, 0], 0.025, mats.metal, 8);
  tube(staged, [0, -drop * 0.42, 0], [0, -0.01, 0.3], 0.014, mats.dark, 6);
  wheel(staged, mats, [0, -drop, 0], r, w, false);
  const spat = turned(staged, [[0, -0.36], [0.07, -0.31], [0.13, -0.17], [0.15, 0], [0.135, 0.16], [0.08, 0.3], [0, 0.37]], mats.accent, [0, -drop + 0.08, 0], 'z', 12);
  spat.geometry.scale(0.55, 1, 1);
  spat.geometry.computeVertexNormals();
  join(pivot, staged, mats.gear);
  folding(pivot.children[0], group, pivot, FOLD.main);

  // The doors along the well's two edges in the nacelle's belly.
  const step = TAU / ROUND;
  for (const s of [-1, 1]) {
    const hinge = [x + s * POD.r * Math.sin(step), POD.y - POD.r * Math.cos(step) + 0.004];
    door(g, mats.accent, hinge, [x, POD.y - POD.r - 0.002], MAIN_WELL.z0 + 0.01, MAIN_WELL.z1 - 0.01, 0, group);
  }
}

///////////////
// The underside and the lamps
///////////////

// The strobes: one on each nacelle's outboard flank aft of its navigation lamp, one under the belly.
const STROBES = [1, -1].map((side) => [side * (POD.x + POD.r + 0.018), POD.y, POD.z0 + 0.45]);
const bellyStrobe = () => [0, skinAt(STROBE_Z, Math.PI)[1] - 0.05, STROBE_Z];

// The belly: two access panels, an antenna blade and the belly strobe's base.
function underside(part, mats) {
  for (const [z, long, wide] of [[0.40, 0.42, 0.34], [-0.95, 0.36, 0.28]]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.008, long), mats.metal);
    panel.position.set(0, skinAt(z, Math.PI)[1] + 0.001, z);
    part.add(panel);
  }
  const zb = -1.75;
  const yb = skinAt(zb, Math.PI)[1];
  bar(part, [0, yb + 0.02, zb + 0.06], [0, yb - 0.12, zb - 0.04], 0.008, mats.dark, 0.07);
  const [, ys] = bellyStrobe();
  tube(part, [0, skinAt(STROBE_Z, Math.PI)[1] + 0.02, STROBE_Z], [0, ys + 0.012, STROBE_Z], 0.04, mats.dark, 10, 0.03, true);
}

// A lamp: its glow in a group of its own that burn.js shows and hides, small and kept close to the
// lens so a parked hull never shows a burn round it. The lens joins `stage` (the hull's one lens
// mesh) in its colour, dulled by `dim` for a lamp that flashes, or stays in the group when no stage
// is given (the landing lamp, which rides its leg).
function bulb(parent, at, color, size, r = 0.028, stage = null, dim = 1, halo = color) {
  const group = new THREE.Group();
  parent.add(group);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 4), lit(new THREE.Color(color).multiplyScalar(dim)));
  lens.position.set(...at);
  (stage ?? group).add(lens);
  glow(group, halo, size, ...at, 0.55);
  return group;
}

// The lamps' fittings on the hull: a faired blister under each lamp on a nacelle's flank.
function fittings(part, mats) {
  for (const [x, y, z] of [LAMPS.port.at, LAMPS.starboard.at, ...STROBES]) {
    const cx = Math.sign(x) * (POD.x + POD.r - 0.012);
    turned(part, [[0, z - 0.09], [0.022, z - 0.06], [0.03, z], [0.022, z + 0.06], [0, z + 0.09]], mats.white, [cx, y, 0], 'z', 6);
  }
}

///////////////
// The hull
///////////////

// Builds the hull into g. `tally`, when given, is filled with each area's triangles.
export function build(g, m, tally = null) {
  const mats = finish(m);
  const staged = new THREE.Group();
  const area = (name, make) => {
    const part = new THREE.Group();
    staged.add(part);
    make(part);
    if (tally) tally[name] = triangles(part);
  };
  area('pod, nose and boom', (part) => pod(part, mats));
  area('chin window and nose bay', (part) => chinWindow(part, mats));
  area('strakes', (part) => strakes(part, mats));
  area('fin, rudder and tailplane', (part) => tail(part, mats));
  area('beam, pylons and struts', (part) => beam(part, mats));
  area('nacelles', (part) => {
    nacelle(part, mats, 1);
    nacelle(part, mats, -1);
  });
  area('underside', (part) => underside(part, mats));
  area('lamp fittings', (part) => fittings(part, mats));
  join(g, staged);

  // The gear and its doors, and the lamps, each apart so they can move.
  const lamps = {};
  const before = triangles(g);
  noseLeg(g, mats, lamps);
  for (const side of [1, -1]) mainLeg(g, mats, side);
  if (tally) tally['gear and doors'] = triangles(g) - before - triangles(lamps.landing);
  const lensStage = new THREE.Group();
  const size = { port: 0.26, starboard: 0.26, tail: 0.24, beacon: 0.55 };
  const halo = { port: '#E01C14', starboard: '#2FE86C', tail: LAMPS.tail.color, beacon: '#E02A1C' };
  for (const name of ['port', 'starboard', 'tail', 'beacon']) lamps[name] = bulb(g, LAMPS[name].at, LAMPS[name].color, size[name], name === 'tail' ? 0.03 : 0.028, lensStage, name === 'beacon' ? 0.35 : 1, halo[name]);
  lamps.strobes = [...STROBES, bellyStrobe()].map((at) => bulb(g, at, PAL.lit.white, 0.4, 0.026, lensStage, 0.4));
  const lensTriangles = triangles(lensStage);
  join(g, lensStage, mats.lens);
  for (const lamp of [lamps.beacon, lamps.landing, ...lamps.strobes]) lamp.visible = false;
  if (tally) tally.lamps = [lamps.port, lamps.starboard, lamps.tail, lamps.beacon, lamps.landing, ...lamps.strobes].reduce((sum, lamp) => sum + triangles(lamp), 0) + lensTriangles;
  return { lamps };
}
