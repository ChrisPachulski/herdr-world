// The Trident's survey bay: the long room behind the airlock and the galley that the ship exists for,
// as the survey aircraft and the lab modules have it (frames 35 to 39). A white padded liner over a
// navy carpeted kick band, blue carpet with bare seat tracks down it, strip lamps in both ceiling
// corners. Along both walls an aluminium rack of three bays on floor rails, its end panels cut with
// round lightening holes, stacked with flat screens, scopes, power supplies, patch and switch panels,
// a laptop on a slide-out shelf; the sondes stowed by the launch tube. Forward, by the flank windows,
// the two operator stations: a desk with a monitor, a keyboard and a log pad, a seat on the tracks,
// a headset hung on a coiled cord, the round-cornered window beside it. The launch tube leans aft on
// its flanged floor mount with its valve and cap. At the forward end the bulkhead with the inner
// hatch and the galley opening left open in it, and the ladder up through the well to the dome deck,
// its TO DOME placard on the pole beside its foot and the hatch's red seal round the well overhead;
// at the aft end the hatch into the crew quarters in its blue surround, its leaf stowed open.
//
// The station monitors and one rack screen show the belly camera (userData.outside 'screen'), each
// taken afresh only RATE times a second (twinScreen, holdScreen), so the flight is seen on them; the
// windows are real openings (userData.outside 'window'). Everything that never moves is joined into
// one mesh for each material, and every drawn face (rack units, screens, placards) is drawn on one
// canvas, so the room is drawn in few calls. What the eye meets is not cut square: boxes, discs,
// frames and pulls have their edges rolled over (box, cyl, moulded, lip, pull), the liner is
// puffed and the drawn faces stand in relief, and every surface wears the grain of what it is made
// of (MADE).
//
// What this file gives:
//   AREAS and DOORWAYS     the bay; the aft hatch into the quarters' lobby
//   build, controls, idle, cockpit   as rooms() in stock.js wants them
import { THREE, std, basic, box as square, cyl as drum, ball as sphere, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { wear, relief, roundedBox, smoothed } from '../../../storyboard/shipkit.js';
import { between } from '../stock.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECK, CEILING, CLIMBS, STATIONS, PORTS, BLOCK } from './plan.js';
import { surfaces, frame, rail, bar, rounded, orient, switches, twinScreen, holdScreen, lamp, hitBox, lit, hash, FACE, LAMPS, COLOURS, SCREEN } from './kit.js';

export const AREAS = PLAN_AREAS.bay;
export const DOORWAYS = PLAN_DOORWAYS.bay;

const TAU = Math.PI * 2;
const MONO = '"Menlo", "Consolas", "DejaVu Sans Mono", monospace';

const B = LAYOUT.bay;
const W = LAYOUT.well;
const R = LAYOUT.racks;
const T = LAYOUT.tube;
const L = LAYOUT.ladder;
const H = LAYOUT.aftHatch;
const FLOOR = DECK.main;
const ROOF = CEILING.main;
const WALL = BLOCK.lining - 0.005;                  // the liner's face on both flanks
const FORE = B.z[0] - 0.025;                        // the forward bulkhead's face, just aft of the airlock's and galley's walls
const AFT = B.z[1] + 0.025;                         // the aft bulkhead's face, just forward of the lobby's wall
const KICK = 0.35;                                  // the carpeted band along the foot of the walls
const RATE = 8;                                     // takes a second of the belly camera on the bay's screens
const RACK = { base: FLOOR + 0.06, top: FLOOR + 1.8, back: WALL - 0.02 };  // the racks stand on their rails, 1.8 m tall to their caps
const PORT = PORTS.at.find(([z]) => z === LAYOUT.stations[0].z);           // the stations' window, [z, y]
const BLUE = { x: 1.15, band: 0.66, rim: 0.05 };    // the aft hatch's light blue panel, its dark blue band and its silver rim, half widths
const EDGE = 0.006;                                 // how far the rack units' edges are rolled over
const STOCK = 6;                                    // the sondes stowed in the starboard rack

///////////////
// Making and joining
///////////////

// A part that stays a mesh of its own: a window, a screen, a part that moves, a box to point at.
const keep = (thing) => {
  thing.userData.keep = true;
  return thing;
};

// One flank's own frame: the port side as built, the starboard side turned half round about z = zc,
// so each faces the aisle and is built once, in port coordinates (+x outboard).
function side(parent, s, zc) {
  const g = new THREE.Group();
  if (s < 0) {
    g.position.z = 2 * zc;
    g.rotation.y = Math.PI;
  }
  parent.add(g);
  return g;
}

const isUnder = (thing, above) => {
  for (let p = thing.parent; p; p = p.parent) if (p === above) return true;
  return false;
};

// The corners of `geometry` (loose triangles, set in the room) that can be seen: a triangle sunk in
// one of the boxes, or lying on or past the walls or the carpet, is left out.
function seen(geometry, own, boxes) {
  const { position, normal } = geometry.attributes;
  const p = [0, 1, 2].map(() => new THREE.Vector3());
  const q = new THREE.Vector3();
  const past = [(v) => v.x >= WALL - 1e-3, (v) => v.x <= 1e-3 - WALL, (v) => v.z >= FORE - 1e-3, (v) => v.z <= AFT + 1e-3, (v) => v.y <= FLOOR + 1e-3];
  const inside = ({ mesh, back, half }) => mesh !== own && p.every((v) => {
    q.copy(v).applyMatrix4(back);
    return Math.abs(q.x) <= half[0] + 1e-4 && Math.abs(q.y) <= half[1] + 1e-4 && Math.abs(q.z) <= half[2] + 1e-4;
  });
  const [at, way] = [[], []];
  const { half, back } = own.userData.solid;
  const out = back ? own.matrixWorld.clone().invert() : null;
  if (out) past.push((v) => q.copy(v).applyMatrix4(out).x > half[0] - EDGE - 1e-4);
  for (let i = 0; i < position.count; i += 3) {
    p.forEach((v, k) => v.fromBufferAttribute(position, i + k));
    if (past.some((test) => p.every(test)) || boxes.some(inside)) continue;
    at.push(...position.array.slice(i * 3, i * 3 + 9));
    way.push(...normal.array.slice(i * 3, i * 3 + 9));
  }
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(way, 3));
}

// Everything built into `heap` that is not kept, joined into one mesh for each material in `zone`;
// what is kept is moved into the zone where it stands.
function settle(zone, heap) {
  zone.updateWorldMatrix(true, false);
  heap.updateMatrixWorld(true);
  const kept = [];
  heap.traverse((thing) => {
    if (thing !== heap && thing.userData.keep && !kept.some((k) => isUnder(thing, k))) kept.push(thing);
  });
  for (const thing of kept) zone.attach(thing);
  heap.updateMatrixWorld(true);
  const by = new Map();
  const boxes = [];
  heap.traverse((thing) => {
    const half = thing.userData.solid?.half;
    if (half) boxes.push({ mesh: thing, back: thing.matrixWorld.clone().invert(), half });
  });
  heap.traverse((thing) => {
    if (!thing.isMesh) return;
    let geometry = (thing.geometry.index ? thing.geometry.toNonIndexed() : thing.geometry.clone()).applyMatrix4(thing.matrixWorld);
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    if (thing.userData.solid) geometry = seen(geometry, thing, boxes);
    if (!by.has(thing.material)) by.set(thing.material, []);
    by.get(thing.material).push(geometry);
  });
  for (const [material, list] of by) {
    const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const joined = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2) };
    let at = 0;
    for (const g of list) {
      joined.position.set(g.attributes.position.array, at * 3);
      joined.normal.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) joined.uv.set(g.attributes.uv.array, at * 2);
      at += g.attributes.position.count;
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(joined.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(joined.normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(joined.uv, 2));
    geometry.computeBoundingSphere();
    const made = new THREE.Mesh(geometry, material);
    made.name = 'trident-bay-fixed';
    zone.add(made);
  }
}

// A flat face w by h centred at `at`, facing `normal` with its own up toward `up`, its uv at each
// corner given by `uv(point)` from where that corner stands: a wall's liner laid on in metres.
function face(parent, material, at, normal, w, h, uv = () => [0, 0], up = [0, 1, 0]) {
  const geometry = new THREE.PlaneGeometry(w, h);
  const made = new THREE.Mesh(geometry, material);
  made.position.set(...at);
  orient(made, normal, up);
  made.updateMatrix();
  const p = new THREE.Vector3();
  const corners = geometry.attributes.position;
  for (let i = 0; i < corners.count; i += 1) {
    p.fromBufferAttribute(corners, i).applyMatrix4(made.matrix);
    geometry.attributes.uv.setXY(i, ...uv(p));
  }
  parent.add(made);
  return made;
}

// A wall on the plane `axis` = at, facing `normal`, from a0 to a1 along it and y0 to y1, left open
// where a hole says ({ a: [a0, a1], y: [y0, y1] }).
function wall(parent, material, { axis, at, normal, span: [a0, a1], y: [y0, y1], holes = [], uv }) {
  const cuts = [...new Set([a0, a1, ...holes.flatMap((hole) => hole.a)])].filter((v) => v >= a0 && v <= a1).sort((p, q) => p - q);
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const [l, r] = [cuts[i], cuts[i + 1]];
    if (r - l < 0.005) continue;
    const mid = (l + r) / 2;
    const open = holes.filter((hole) => hole.a[0] <= mid && hole.a[1] >= mid).map((hole) => hole.y).sort((p, q) => p[0] - q[0]);
    let from = y0;
    const piece = (b, t) => {
      if (t - b < 0.005) return;
      face(parent, material, axis === 'x' ? [at, (b + t) / 2, mid] : [mid, (b + t) / 2, at], normal, r - l, t - b, uv);
    };
    for (const [b, t] of open) {
      piece(from, Math.min(b, y1));
      from = Math.max(from, t);
    }
    piece(from, y1);
  }
}

// ExtrudeGeometry of a shape `deep` thick, its back on z = 0, facing +z.
const extrude = (shape, deep, segments = 4) => new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: false, curveSegments: segments });

// A ring between two rounded rectangles: outer [w, h, r] round the opening [w, h, r].
function ring(outer, inner) {
  const shape = rounded(...outer);
  shape.holes.push(rounded(...inner));
  return shape;
}

// A coiled cord along the points: a wire wound round a smooth line through them (frames 35, 36).
function coil(parent, points, material, { r = 0.011, pitch = 0.04, wire = 0.0028 } = {}) {
  const spine = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const turns = Math.max(4, Math.round(spine.getLength() / pitch));
  const n = turns * 5;
  const frames = spine.computeFrenetFrames(n, false);
  const wound = [];
  for (let i = 0; i <= n; i += 1) {
    const a = (i / 5) * TAU;
    const at = spine.getPointAt(i / n);
    at.addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r);
    wound.push(at);
  }
  const made = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wound), n, wire, 3, false), material);
  parent.add(made);
  return made;
}

///////////////
// Eased shapes
///////////////

// A part whose faces are left out where nothing can see them (settle): `half` its half sides where it
// is a box and hides what is inside it, `back` where its +x side stands shut away in a rack.
const solid = (thing, half = null, back = false) => {
  thing.userData.solid = { half, back };
  return thing;
};
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const shape = (parent, { position, normal }, material, x = 0, y = 0, z = 0) => {
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  const made = new THREE.Mesh(geometry, material);
  made.position.set(x, y, z);
  parent.add(made);
  return made;
};
// The flat face through the corners [point, normal], turned to face the way its normals do.
function facet(into, ...corners) {
  const [a, b, c] = corners.map(([p]) => new THREE.Vector3(...p));
  const turn = b.sub(a).cross(c.sub(a));
  const out = corners.reduce((sum, [, n]) => sum + turn.x * n[0] + turn.y * n[1] + turn.z * n[2], 0) >= 0;
  const round = out ? corners : [...corners].reverse();
  for (let i = 2; i < round.length; i += 1) {
    for (const [p, n] of [round[0], round[i - 1], round[i]]) {
      into.position.push(...p);
      into.normal.push(...n);
    }
  }
}

// A box w by h by d whose edges are rolled over by `ease` (a share of its thinnest side when not
// given): one face to an edge, lit from the flat either side of it, so the light rolls round it at
// less than half the triangles of roundedBox. One too thin for an edge to be seen stays square.
function box(parent, w, h, d, material, x, y, z, ease = 0) {
  const half = [w / 2, h / 2, d / 2];
  const r = ease || Math.min(Math.min(w, h, d) * 0.28, 0.012);
  if (r < 0.0025) return solid(square(parent, w, h, d, material, x, y, z, false), half);
  const into = { position: [], normal: [] };
  // The corner of the face across `axis` nearest the box's corner at the signs s.
  const corner = (axis, s) => [s.map((k, i) => k * (half[i] - (i === axis ? 0 : r))), s.map((k, i) => (i === axis ? k : 0))];
  const signs = [-1, 1];
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const at = (a, b, c) => {
      const s = [0, 0, 0];
      [s[axis], s[u], s[v]] = [a, b, c];
      return s;
    };
    for (const a of signs) {
      facet(into, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => corner(axis, at(a, b, c))));
      for (const b of signs) facet(into, corner(axis, at(a, b, -1)), corner(axis, at(a, b, 1)), corner(u, at(a, b, 1)), corner(u, at(a, b, -1)));
    }
  }
  for (const a of signs) for (const b of signs) for (const c of signs) facet(into, ...[0, 1, 2].map((axis) => corner(axis, [a, b, c])));
  return solid(shape(parent, into, material, x, y, z), half);
}

// A disc, a drum or a pipe standing along y, its rims rolled over by `ease`, in as many sides as its
// width asks for; `foot` false leaves off the lower end of one that stands on something.
function cyl(parent, rTop, rBottom, h, material, x, y, z, { ease = 0, foot = true } = {}) {
  const r = Math.max(rTop, rBottom);
  const sides = r > 0.06 ? 24 : r > 0.03 ? 16 : r > 0.02 ? 12 : r > 0.012 ? 9 : 6;
  const e = ease || Math.min(h * 0.3, r * 0.2, 0.008);
  const rings = [[rTop - e, h / 2, 0, 1], [rTop, h / 2 - e, 1, 0], ...(foot ? [[rBottom, e - h / 2, 1, 0], [rBottom - e, -h / 2, 0, -1]] : [[rBottom, -h / 2, 1, 0]])];
  const at = ([wide, up, out, over], i) => {
    const a = (i / sides) * TAU;
    return [[Math.cos(a) * wide, up, Math.sin(a) * wide], [Math.cos(a) * out, over, Math.sin(a) * out]];
  };
  const into = { position: [], normal: [] };
  for (let i = 0; i < sides; i += 1) for (let k = 1; k < rings.length; k += 1) facet(into, at(rings[k - 1], i), at(rings[k - 1], i + 1), at(rings[k], i + 1), at(rings[k], i));
  for (const end of foot ? [rings[0], rings[3]] : [rings[0]]) facet(into, ...Array.from({ length: sides }, (_, i) => at(end, i)));
  return solid(shape(parent, into, material, x, y, z));
}
// A round collar standing along +z off the face it is on, from r0 to r1 across and h proud, its lips
// rolled over: a port's bolted ring.
function collar(parent, r0, r1, h, material, x, y, z, sides = 24) {
  const e = Math.min(h, r1 - r0) * 0.3;
  const rows = [[r1, 0, 1, 0], [r1, h - e, 1, 0], [r1 - e, h, 0, 1], [r0 + e, h, 0, 1], [r0, h - e, -1, 0]];
  const at = ([wide, high, out, over], i) => {
    const a = (i / sides) * TAU;
    return [[Math.cos(a) * wide, Math.sin(a) * wide, high], [Math.cos(a) * out, Math.sin(a) * out, over]];
  };
  const into = { position: [], normal: [] };
  for (let i = 0; i < sides; i += 1) for (let k = 1; k < rows.length; k += 1) facet(into, at(rows[k - 1], i), at(rows[k - 1], i + 1), at(rows[k], i + 1), at(rows[k], i));
  return shape(parent, into, material, x, y, z);
}
const ball = (parent, r, material, x, y, z) => sphere(parent, r, material, x, y, z, r > 0.05 ? 24 : r > 0.02 ? 18 : 8, r > 0.02 ? 10 : 6, false);

// A cushion: a box rounded right over.
function cushion(parent, w, h, d, material, x, y, z) {
  const made = solid(new THREE.Mesh(roundedBox(w, h, d, 0.042, 2), material));
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// A flat shape `deep` thick with the edges of both its faces rolled over, its back on z = 0; the
// faces themselves are lit as flats right up to the roll.
function moulded(outline, deep, ease = 0.006, segments = 4) {
  const geometry = new THREE.ExtrudeGeometry(outline, { depth: deep - ease * 2, bevelEnabled: true, bevelThickness: ease, bevelSize: ease, bevelOffset: -ease, bevelSegments: 1, curveSegments: segments });
  const made = smoothed(geometry.translate(0, 0, ease), 0.9);
  const { position, normal } = made.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const z = position.getZ(i);
    if (z < 1e-5) normal.setXYZ(i, 0, 0, -1);
    else if (z > deep - 1e-5) normal.setXYZ(i, 0, 0, 1);
  }
  return made;
}

// A raised lip round an opening w by h, `band` wide and `rise` proud of the face it stands on,
// centred at `at` and facing `normal`: a screen's bezel, a lamp's tray. What it goes round lies
// sunk in it.
function lip(parent, w, h, band, rise, material, at, normal, up = [0, 1, 0]) {
  const into = { position: [], normal: [] };
  const e = Math.min(band, rise) * 0.4;
  for (const [ux, uy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const [half, side] = ux ? [w / 2, h / 2] : [h / 2, w / 2];
    // Along this side: how far out, how high, and which way it faces there.
    const rows = [[band, 0, 1, 0], [band, rise - e, 1, 0], [band - e, rise, 0, 1], [e, rise, 0, 1], [0, rise - e, -1, 0], [0, 0, -1, 0]];
    const corner = ([out, high, lean, over], s) => {
      const [a, b] = [half + out, s * (side + out)];
      return [[ux * a - uy * b, uy * a + ux * b, high], [ux * lean, uy * lean, over]];
    };
    for (let k = 1; k < rows.length; k += 1) facet(into, corner(rows[k - 1], -1), corner(rows[k - 1], 1), corner(rows[k], 1), corner(rows[k], -1));
  }
  return orient(shape(parent, into, material, ...at), normal, up);
}

// A pull bent out of round rod r thick: from a to b, standing `out` (a vector) off the face. Given its
// `sides` it is bent round at both corners; a small one is made plainer, with mitred corners.
function pull(parent, a, b, out, r, material, sides = 0) {
  const along = b.map((v, i) => v - a[i]);
  const long = Math.hypot(...along);
  const far = Math.hypot(...out);
  const [way, off] = [along.map((v) => v / long), out.map((v) => v / far)];
  const turn = Math.min(far * 0.6, long * 0.25);
  const across = new THREE.Vector3(...way).cross(new THREE.Vector3(...off)).toArray();
  const [c, d] = [add(a, out), add(b, out)];
  // Each stop with the way that lies outward of the bend there.
  const stops = [[a, way, -1], [add(c, off, -turn), way, -1], [add(c, way, turn), off, 1], [add(d, way, -turn), off, 1], [add(d, off, -turn), way, 1], [b, way, 1]];
  const elbow = add(way, off).map((v) => v / Math.SQRT2);
  if (!sides) stops.splice(1, 4, [c, elbow.map((v, i) => v - 2 * way[i] * elbow.reduce((sum, e, k) => sum + e * way[k], 0)), 1], [d, elbow, 1]);
  const count = sides || 5;
  const ring = ([p, w, s], i) => {
    const t = (i / count) * TAU;
    const n = add(across.map((v) => v * Math.sin(t)), w, s * Math.cos(t));
    return [add(p, n, r), n];
  };
  const into = { position: [], normal: [] };
  for (let k = 1; k < stops.length; k += 1) for (let i = 0; i < count; i += 1) facet(into, ring(stops[k - 1], i), ring(stops[k - 1], i + 1), ring(stops[k], i + 1), ring(stops[k], i));
  return shape(parent, into, material);
}

///////////////
// The drawn faces
///////////////

// One canvas for every face drawn in the bay; the faces are cards with their uv in a region of it,
// so they all share a few materials and are joined. `lit` is shaded by the lamps (rack units,
// placards), `glow` shines (screens, lamps), `holed` is cut through where the canvas is clear and
// seen from both sides (the racks' end panels), `cut` the same from the front only (the aft hatch's
// panel round its opening). Cards are asked for as the room is built; `finish` packs them, tallest
// first in rows, drawn smaller all together if they would not fit, then draws each and sets its uv.
const PAD = 4;
function atlas(size = 2048) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const pen = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const asked = [];
  const sheet = {
    texture,
    lit: worn(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, metalness: 0.15 }), 'drawn'),
    glow: new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }),
    holed: worn(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.5, metalness: 0.2, alphaTest: 0.5, side: THREE.DoubleSide }), 'brushed'),
    cut: worn(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, metalness: 0.1, alphaTest: 0.5 }), 'enamel'),
  };
  // A card w by h metres centred at `at`, facing `normal`, drawn by `draw` at `ppm` pixels a metre.
  sheet.card = (parent, w, h, draw, { at: where, normal = [0, 0, 1], up = [0, 1, 0], ppm = 300, material = sheet.lit } = {}) => {
    const geometry = new THREE.PlaneGeometry(w, h);
    asked.push({ pw: w * ppm, ph: h * ppm, draw, geometry });
    const made = new THREE.Mesh(geometry, material);
    made.position.set(...where);
    orient(made, normal, up);
    parent.add(made);
    return made;
  };
  // Where each card goes at `scale` of its asked size, in rows tallest first; null if they overflow.
  const pack = (scale) => {
    const placed = [];
    let [x, y, row] = [PAD, PAD, 0];
    for (const card of [...asked].sort((a, b) => b.ph - a.ph)) {
      const [pw, ph] = [Math.max(4, Math.round(card.pw * scale)), Math.max(4, Math.round(card.ph * scale))];
      if (x + pw + PAD > size) [x, y, row] = [PAD, y + row + PAD, 0];
      if (y + ph + PAD > size) return null;
      placed.push({ card, x, y, pw, ph });
      x += pw + PAD;
      row = Math.max(row, ph);
    }
    return placed;
  };
  sheet.finish = () => {
    let scale = 1;
    let placed = pack(scale);
    while (!placed) placed = pack((scale *= 0.92));
    for (const { card, x, y, pw, ph } of placed) {
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, pw, ph);
      pen.clip();
      card.draw(pen, pw, ph);
      pen.restore();
      const [u0, u1, v0, v1] = [x / size, (x + pw) / size, 1 - (y + ph) / size, 1 - y / size];
      const uv = card.geometry.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    texture.needsUpdate = true;
    // What is drawn stands off the faces: knobs, plates and labels up, vents and seams in.
    const bumps = relief(canvas, { strength: 1.1 });
    if (bumps) for (const material of [sheet.lit, sheet.holed, sheet.cut]) material.normalMap = bumps;
    sheet.scale = scale;
  };
  return sheet;
}

const fill = (pen, colour, x, y, w, h) => {
  pen.fillStyle = colour;
  pen.fillRect(x, y, w, h);
};
const dot = (pen, colour, x, y, r) => {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, Math.max(0.5, r), 0, TAU);
  pen.fill();
};
// Words fitted inside `width`, at most `size` pixels tall.
const words = (pen, string, x, y, size, colour, { align = 'left', width = 0, family = FACE, weight = 700 } = {}) => {
  const font = width ? fitFont(pen, string, width, Math.round(size), family, weight) : `${weight} ${Math.round(size)}px ${family}`;
  text(pen, string, x, y, { font, color: colour, align, base: 'middle' });
};
const pick = (list, k) => list[Math.floor(hash(k) * list.length) % list.length];

// Brushed metal or paint, its grain running across.
function brushed(pen, w, h, tone, seed = 1) {
  fill(pen, tone, 0, 0, w, h);
  for (let y = 0; y < h; y += 2) {
    pen.fillStyle = `rgba(255,255,255,${(hash(seed * 31 + y) * 0.07).toFixed(3)})`;
    pen.fillRect(0, y, w, 1);
  }
}

// A rack unit's ears: two screws each side, a dark edge round it.
function ears(pen, w, h) {
  for (const x of [w * 0.022, w * 0.978]) {
    for (const y of [h * 0.25, h * 0.75]) {
      dot(pen, '#2A2E33', x, y, Math.min(w, h) * 0.035);
      dot(pen, '#B5BAC0', x, y, Math.min(w, h) * 0.022);
    }
  }
  pen.strokeStyle = 'rgba(0,0,0,0.45)';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
}

// A white label strip with a unit's name.
function tag(pen, name, x, y, w, h, { ground = '#F1F1EA', ink = '#15181C' } = {}) {
  fill(pen, ground, x, y, w, h);
  words(pen, name, x + w / 2, y + h * 0.54, h * 0.7, ink, { align: 'center', width: w * 0.9 });
}

// A row of round connectors.
function connectors(pen, x, y, w, n, r, seed) {
  for (let i = 0; i < n; i += 1) {
    const cx = x + (i + 0.5) * (w / n);
    dot(pen, '#9DA3A9', cx, y, r);
    dot(pen, '#1B1E21', cx, y, r * 0.55);
    dot(pen, hash(seed + i) > 0.6 ? '#C9A227' : '#6E757C', cx, y, r * 0.2);
  }
}

// Slotted vents across a span.
function vents(pen, x, y, w, h, rows = 6) {
  for (let i = 0; i < rows; i += 1) fill(pen, '#121416', x, y + (i + 0.3) * (h / rows), w, (h / rows) * 0.45);
}

// The faces of the rack units: each gives what its face shows (`face`), the screens and readouts
// that shine on it as fractions of the face ([x0, y0, x1, y1] from its upper left, with their own
// drawing), the knobs that stand out of it ([x, y] as fractions, r in metres), and its case.
const NAMES = ['SAR CTRL', 'NAV / INS', 'DATA REC 2', 'LIDAR SEED', 'PWR DIST 28V', 'SCAN PROC', 'GPS TIME', 'SONAR IF', 'MAG FLUX', 'TELEMETRY', 'LASER HEAD', 'ALT RADAR', 'CAM CTRL', 'SPECTRO', 'GRAV METER', 'LINK 2'];
const UNITS = {
  // An oscilloscope: a light case, its screen at left, soft keys under it, knobs and inputs at right.
  scope: (seed) => ({
    case: 'light',
    face(pen, w, h) {
      brushed(pen, w, h, '#D9DAD5', seed);
      fill(pen, '#C3C5C0', w * 0.045, h * 0.08, w * 0.53, h * 0.8);
      for (let i = 0; i < 6; i += 1) fill(pen, '#5E646B', w * (0.06 + i * 0.085), h * 0.9, w * 0.06, h * 0.05);
      for (const [fx, fy] of [[0.68, 0.32], [0.82, 0.32], [0.68, 0.62], [0.82, 0.62]]) dot(pen, '#9CA2A8', fx * w, fy * h, h * 0.1);
      for (let i = 0; i < 4; i += 1) fill(pen, ['#D8C22A', '#4FBF5A', '#3FA0E0', '#D0508A'][i], w * (0.62 + i * 0.075), h * 0.12, w * 0.05, h * 0.06);
      connectors(pen, w * 0.6, h * 0.86, w * 0.36, 4, h * 0.05, seed);
      ears(pen, w, h);
    },
    glows: [[[0.06, 0.11, 0.565, 0.85], (pen, w, h) => trace(pen, w, h, seed)]],
    knobs: [[0.68, 0.32, 0.018], [0.82, 0.32, 0.018], [0.68, 0.62, 0.014], [0.82, 0.62, 0.014]],
  }),
  // A dark chassis with vents, a row of lamps and its name.
  vent: (seed) => ({
    case: 'dark',
    face(pen, w, h) {
      brushed(pen, w, h, '#3A3F45', seed);
      vents(pen, w * 0.06, h * 0.16, w * 0.4, h * 0.68, Math.max(3, Math.round(h / 12)));
      tag(pen, pick(NAMES, seed), w * 0.55, h * 0.18, w * 0.3, h * 0.2);
      ears(pen, w, h);
    },
    glows: [[[0.55, 0.58, 0.86, 0.72], (pen, w, h) => leds(pen, w, h, seed)]],
    knobs: [[0.92, 0.5, 0.012]],
  }),
  // A power supply: silver, two readouts, toggles and its name.
  psu: (seed) => ({
    case: 'alu',
    face(pen, w, h) {
      brushed(pen, w, h, '#C7CBCF', seed);
      fill(pen, '#202326', w * 0.08, h * 0.2, w * 0.24, h * 0.42);
      fill(pen, '#202326', w * 0.36, h * 0.2, w * 0.24, h * 0.42);
      for (let i = 0; i < 3; i += 1) {
        fill(pen, '#2A2E33', w * (0.66 + i * 0.08), h * 0.32, w * 0.04, h * 0.22);
        fill(pen, '#EDEDE6', w * (0.672 + i * 0.08), h * (hash(seed + i) > 0.5 ? 0.26 : 0.4), w * 0.016, h * 0.16);
      }
      words(pen, pick(NAMES, seed + 3), w * 0.08, h * 0.8, h * 0.13, '#2A2E33', { width: w * 0.5 });
      ears(pen, w, h);
    },
    glows: [
      [[0.09, 0.24, 0.31, 0.58], (pen, w, h) => digits(pen, w, h, (24 + hash(seed) * 6).toFixed(1), SCREEN.amber)],
      [[0.37, 0.24, 0.59, 0.58], (pen, w, h) => digits(pen, w, h, (2 + hash(seed + 1) * 9).toFixed(2), SCREEN.green)],
    ],
    knobs: [[0.93, 0.45, 0.016]],
  }),
  // A patch panel: two rows of connectors with their numbers between.
  patch: (seed) => ({
    case: 'dark',
    face(pen, w, h) {
      brushed(pen, w, h, '#24272B', seed);
      for (const fy of [0.3, 0.72]) connectors(pen, w * 0.06, h * fy, w * 0.88, 10, h * 0.1, seed + fy * 10);
      for (let i = 0; i < 10; i += 1) words(pen, `J${i + 1}`, w * (0.06 + (i + 0.5) * 0.088), h * 0.51, h * 0.11, '#D9D9D2', { align: 'center' });
      ears(pen, w, h);
    },
    glows: [],
    knobs: [],
  }),
  // A blue instrument panel: a small readout, connectors, toggles and a name plate (frame 36).
  blue: (seed) => ({
    case: 'blue',
    face(pen, w, h) {
      brushed(pen, w, h, '#2B5590', seed);
      fill(pen, '#18202A', w * 0.52, h * 0.16, w * 0.3, h * 0.36);
      tag(pen, pick(NAMES, seed + 7), w * 0.07, h * 0.14, w * 0.36, h * 0.16);
      connectors(pen, w * 0.06, h * 0.55, w * 0.4, 4, h * 0.07, seed);
      for (let i = 0; i < 4; i += 1) {
        fill(pen, '#1B2430', w * (0.52 + i * 0.075), h * 0.66, w * 0.035, h * 0.16);
        fill(pen, '#E4E4DC', w * (0.528 + i * 0.075), h * (hash(seed * 3 + i) > 0.5 ? 0.62 : 0.72), w * 0.018, h * 0.1);
      }
      ears(pen, w, h);
    },
    glows: [[[0.53, 0.18, 0.81, 0.5], (pen, w, h) => readout(pen, w, h, seed)]],
    knobs: [[0.9, 0.35, 0.02], [0.9, 0.78, 0.014]],
  }),
  // A chiller: black, two round fan grilles, a name and a vent.
  fan: (seed) => ({
    case: 'dark',
    face(pen, w, h) {
      brushed(pen, w, h, '#1E2124', seed);
      const r = h * 0.38;
      for (const cx of [w * 0.2, w * 0.45]) {
        dot(pen, '#0C0D0F', cx, h / 2, r);
        pen.strokeStyle = '#5A6068';
        pen.lineWidth = Math.max(1, h * 0.012);
        for (let k = 1; k <= 4; k += 1) {
          pen.beginPath();
          pen.arc(cx, h / 2, (r * k) / 4.2, 0, TAU);
          pen.stroke();
        }
        pen.beginPath();
        pen.moveTo(cx - r, h / 2);
        pen.lineTo(cx + r, h / 2);
        pen.moveTo(cx, h / 2 - r);
        pen.lineTo(cx, h / 2 + r);
        pen.stroke();
      }
      tag(pen, 'CHILLER', w * 0.64, h * 0.2, w * 0.26, h * 0.16);
      vents(pen, w * 0.64, h * 0.46, w * 0.26, h * 0.36, 4);
      ears(pen, w, h);
    },
    glows: [[[0.64, 0.86, 0.7, 0.94], (pen, w, h) => fill(pen, SCREEN.green, 0, 0, w, h)]],
    knobs: [],
  }),
  // A row of lit keys, as the operator's rack has (frame 35).
  keys: (seed) => ({
    case: 'alu',
    face(pen, w, h) {
      brushed(pen, w, h, '#C2C6CA', seed);
      fill(pen, '#2B2F34', w * 0.3, h * 0.25, w * 0.48, h * 0.5);
      words(pen, pick(NAMES, seed + 5), w * 0.05, h * 0.5, h * 0.36, '#2A2E33', { width: w * 0.22 });
      ears(pen, w, h);
    },
    glows: [[[0.31, 0.3, 0.77, 0.7], (pen, w, h) => {
      fill(pen, '#15181B', 0, 0, w, h);
      for (let i = 0; i < 10; i += 1) fill(pen, hash(seed + i * 7) > 0.55 ? '#F2E2A0' : '#7A8088', (i + 0.12) * (w / 10), h * 0.15, (w / 10) * 0.76, h * 0.7);
    }]],
    knobs: [],
  }),
  // A drawer: a grey front with a pull and a card holder.
  drawer: (seed) => ({
    case: 'alu',
    face(pen, w, h) {
      brushed(pen, w, h, '#A8AEB4', seed);
      fill(pen, '#6A7077', w * 0.38, h * 0.58, w * 0.24, h * 0.12);
      fill(pen, '#EFEFE8', w * 0.4, h * 0.16, w * 0.2, h * 0.26);
      words(pen, `SPARES ${1 + Math.floor(hash(seed) * 8)}`, w * 0.5, h * 0.29, h * 0.14, '#24272B', { align: 'center', width: w * 0.18 });
      ears(pen, w, h);
    },
    glows: [],
    knobs: [],
  }),
  // A blank filler with a perforated grille.
  blank: (seed) => ({
    case: 'alu',
    face(pen, w, h) {
      brushed(pen, w, h, '#B3B8BD', seed);
      const step = Math.max(5, h * 0.12);
      for (let y = h * 0.25; y < h * 0.8; y += step) for (let x = w * 0.08; x < w * 0.92; x += step) dot(pen, '#5C6268', x, y, Math.max(1, h * 0.025));
      ears(pen, w, h);
    },
    glows: [],
    knobs: [],
  }),
};

// What shines on the faces.
function trace(pen, w, h, seed) {
  fill(pen, '#061418', 0, 0, w, h);
  pen.strokeStyle = 'rgba(120,170,180,0.25)';
  pen.lineWidth = 1;
  for (let i = 1; i < 10; i += 1) {
    pen.beginPath();
    pen.moveTo((i * w) / 10, 0);
    pen.lineTo((i * w) / 10, h);
    pen.stroke();
  }
  for (let i = 1; i < 8; i += 1) {
    pen.beginPath();
    pen.moveTo(0, (i * h) / 8);
    pen.lineTo(w, (i * h) / 8);
    pen.stroke();
  }
  for (const [k, colour] of [[0, '#E8D84A'], [1, '#55E07A'], [2, '#4FB8F0']]) {
    pen.strokeStyle = colour;
    pen.lineWidth = Math.max(1.5, h * 0.012);
    pen.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const f = x / w;
      const swing = k === 1 ? (Math.sin(f * TAU * 4 + seed) > 0 ? -0.07 : 0.07) : Math.sin(f * TAU * (2 + k + hash(seed) * 3) + k) * 0.08;
      const y = h * (0.25 + k * 0.25 + swing);
      if (x === 0) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
    pen.stroke();
  }
}
function leds(pen, w, h, seed) {
  fill(pen, '#14171A', 0, 0, w, h);
  for (let i = 0; i < 5; i += 1) dot(pen, [LAMPS.green, LAMPS.green, LAMPS.amber, LAMPS.green, LAMPS.red][Math.floor(hash(seed + i) * 5)], (i + 0.5) * (w / 5), h / 2, Math.min(w / 12, h * 0.38));
}
function digits(pen, w, h, value, colour) {
  fill(pen, '#0A0C0D', 0, 0, w, h);
  words(pen, value, w * 0.92, h * 0.54, h * 0.8, colour, { align: 'right', family: MONO, width: w * 0.86 });
}
function readout(pen, w, h, seed) {
  fill(pen, '#0B1A12', 0, 0, w, h);
  for (let i = 0; i < 3; i += 1) words(pen, `${pick(['CH', 'RX', 'TX', 'LK'], seed + i)}${i + 1} ${(hash(seed * 7 + i) * 99).toFixed(1)}`, w * 0.06, h * (0.22 + i * 0.29), h * 0.22, SCREEN.green, { family: MONO, width: w * 0.88 });
}

// The screens' pictures, each a survey display of its own.
const PICTURES = {
  // The radar swath falling down the screen, blue to amber.
  radar(pen, w, h, seed) {
    fill(pen, SCREEN.glass, 0, 0, w, h);
    const top = h * 0.12;
    for (let y = top; y < h; y += 3) {
      for (let x = 0; x < w * 0.9; x += 4) {
        const v = hash(seed * 1000 + Math.floor(y / 3) * 97 + Math.floor(x / 4)) * 0.5 + 0.5 * Math.max(0, Math.sin((x / w) * 7 + (y / h) * 3 + seed));
        pen.fillStyle = v > 0.82 ? SCREEN.amber : v > 0.55 ? '#3E7FB8' : v > 0.35 ? '#1D4468' : '#0C2034';
        pen.fillRect(x, y, 4, 3);
      }
    }
    fill(pen, SCREEN.rule, 0, 0, w, top);
    words(pen, 'SAR SWATH  L-BAND  RNG 18 KM', w * 0.03, top / 2, top * 0.6, SCREEN.caption, { width: w * 0.7 });
    words(pen, 'REC', w * 0.97, top / 2, top * 0.6, SCREEN.red, { align: 'right' });
    for (let i = 0; i < 6; i += 1) words(pen, `${i * 3}`, w * 0.95, top + ((h - top) * (i + 0.5)) / 6, top * 0.45, SCREEN.dim, { align: 'center' });
  },
  // The survey grid: contours of the ground, the lines run and the line being run.
  map(pen, w, h, seed) {
    fill(pen, '#07140E', 0, 0, w, h);
    pen.lineWidth = Math.max(1, h * 0.006);
    for (let k = 0; k < 9; k += 1) {
      pen.strokeStyle = k % 3 ? 'rgba(80,170,120,0.35)' : 'rgba(110,210,150,0.6)';
      pen.beginPath();
      for (let a = 0; a <= 64; a += 1) {
        const t = (a / 64) * TAU;
        const r = (0.08 + k * 0.05) * (1 + 0.18 * Math.sin(t * 3 + seed + k));
        const x = w * (0.45 + r * Math.cos(t) * 1.3);
        const y = h * (0.55 + r * Math.sin(t) * 1.6);
        if (!a) pen.moveTo(x, y);
        else pen.lineTo(x, y);
      }
      pen.stroke();
    }
    pen.strokeStyle = SCREEN.amber;
    pen.lineWidth = Math.max(1.5, h * 0.01);
    pen.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const x = w * (0.12 + i * 0.11);
      pen.moveTo(x, h * (i % 2 ? 0.88 : 0.16));
      pen.lineTo(x, h * (i % 2 ? 0.16 : 0.88));
    }
    pen.stroke();
    dot(pen, SCREEN.blue, w * 0.78, h * 0.42, h * 0.025);
    words(pen, `SURVEY GRID ${10 + Math.floor(hash(seed) * 30)}  LINE 7 OF 12`, w * 0.03, h * 0.06, h * 0.06, SCREEN.caption, { width: w * 0.8 });
  },
  // A table of channels and values.
  table(pen, w, h, seed) {
    fill(pen, SCREEN.glass, 0, 0, w, h);
    fill(pen, SCREEN.rule, 0, 0, w, h * 0.12);
    words(pen, 'SENSOR STATUS', w * 0.03, h * 0.06, h * 0.07, SCREEN.caption, { width: w * 0.6 });
    for (let i = 0; i < 8; i += 1) {
      const y = h * (0.19 + i * 0.1);
      const ok = hash(seed + i * 3) > 0.15;
      words(pen, pick(NAMES, seed + i), w * 0.03, y, h * 0.06, SCREEN.caption, { width: w * 0.4, family: MONO, weight: 400 });
      words(pen, (hash(seed * 9 + i) * 999).toFixed(1), w * 0.62, y, h * 0.06, SCREEN.blue, { align: 'right', family: MONO, weight: 400 });
      words(pen, ok ? 'OK' : 'CHK', w * 0.95, y, h * 0.06, ok ? SCREEN.green : SCREEN.amber, { align: 'right', family: MONO });
    }
  },
  // A spectrum with its peaks.
  spectrum(pen, w, h, seed) {
    fill(pen, SCREEN.glass, 0, 0, w, h);
    pen.strokeStyle = SCREEN.rule;
    pen.lineWidth = 1;
    for (let i = 1; i < 8; i += 1) {
      pen.beginPath();
      pen.moveTo((i * w) / 8, h * 0.12);
      pen.lineTo((i * w) / 8, h * 0.92);
      pen.stroke();
    }
    pen.strokeStyle = SCREEN.blue;
    pen.lineWidth = Math.max(1.5, h * 0.008);
    pen.beginPath();
    for (let x = 0; x <= w; x += 2) {
      const f = x / w;
      const peaks = [0.22, 0.47, 0.71].reduce((sum, c, k) => sum + Math.exp(-(((f - c) / 0.02) ** 2)) * (0.5 + 0.2 * k), 0);
      const y = h * (0.88 - 0.12 * hash(seed + Math.floor(x / 6)) - peaks * 0.55);
      if (!x) pen.moveTo(x, y);
      else pen.lineTo(x, y);
    }
    pen.stroke();
    words(pen, 'SPECTRO  400-900 NM', w * 0.03, h * 0.06, h * 0.07, SCREEN.caption, { width: w * 0.7 });
  },
  // A log scrolling past.
  terminal(pen, w, h, seed) {
    fill(pen, '#050806', 0, 0, w, h);
    const lines = 11;
    for (let i = 0; i < lines; i += 1) {
      const k = Math.floor(hash(seed + i) * 4);
      const line = [`${String(12 + i).padStart(2, '0')}:4${i % 10}:0${(i * 3) % 10} fix ok sats 1${k}`, `rec frame ${4100 + i * 37} wr 2.${k}MB`, `swath ${i + 1} gain ${(hash(i) * 9).toFixed(2)} dB`, 'drop ctl idle  tube safe'][k];
      words(pen, line, w * 0.04, h * ((i + 0.6) / lines), h * 0.065, i === lines - 1 ? SCREEN.amber : '#7FE0A0', { family: MONO, weight: 400, width: w * 0.92 });
    }
  },
};

// A placard: words on a plate in a dark rule; an arrow pointing up before them if asked.
function placardFace(string, { ground = '#F3F3EE', ink = '#15181C', arrow = false } = {}) {
  return (pen, w, h) => {
    fill(pen, ground, 0, 0, w, h);
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(2, h * 0.06);
    pen.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84);
    const lead = arrow ? h * 0.75 : 0;
    if (arrow) {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.moveTo(h * 0.45, h * 0.2);
      pen.lineTo(h * 0.72, h * 0.58);
      pen.lineTo(h * 0.18, h * 0.58);
      pen.closePath();
      pen.fill();
      fill(pen, ink, h * 0.37, h * 0.56, h * 0.16, h * 0.24);
    }
    words(pen, string, lead + (w - lead) / 2, h * 0.54, h * 0.58, ink, { align: 'center', width: (w - lead) * 0.8 });
  };
}

// A strip lamp's moulded diffuser: brightest along the tube behind it, falling off to its edges and
// its ends, ribbed across.
function diffuser(pen, w, h) {
  fill(pen, LAMPS.strip, 0, 0, w, h);
  for (const [x1, y1] of [[0, h], [w, 0]]) {
    const fall = pen.createLinearGradient(0, 0, x1, y1);
    const ends = x1 ? 0.06 : 0.38;
    fall.addColorStop(0, 'rgba(120,138,176,0.36)');
    fall.addColorStop(ends, 'rgba(120,138,176,0)');
    fall.addColorStop(1 - ends, 'rgba(120,138,176,0)');
    fall.addColorStop(1, 'rgba(120,138,176,0.36)');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
  }
  for (let x = 0; x < w; x += 6) fill(pen, 'rgba(120,138,176,0.08)', x, 0, 2, h);
}

///////////////
// Materials
///////////////

// What the bay's surfaces are made of close to: a photographed set (storyboard/wear/sets) laid over
// the colour each has, under the same light handling dirt as the ship's shared surfaces (kit.js). None
// glows by itself: the fill stands in for what the white room throws back.
const KEPT = { ship: 'trident', room: 'room', ahead: 0, scale: 1.3, grime: 0.16, chips: 0, relief: 0.06, spread: 0.08, dirt: '#2C2B2A', mirror: 0.03 };
const MADE = {
  padding: { set: 'canvas', setScale: 0.3, setStrength: [0.5, 1.2, 0.7] },                 // the liner's cloth face
  carpet: { set: 'carpet', setScale: 0.5, setStrength: [0.9, 1.6, 0.6], grime: 0.28 },
  ceiling: { set: 'plastic', setScale: 0.6, setStrength: [0.6, 1.2, 1], mirror: 0.08, fill: 4.4, tint: '#FFF3E2' },  // faces the pale deck and the lit walls
  enamel: { set: 'plastic', setScale: 0.6, setStrength: [1.2, 2.6, 1.4], mirror: 0.2 },    // painted cases and surrounds
  drawn: { set: 'plastic', setScale: 0.35, setStrength: [1, 1.8, 1.4], mirror: 0.15 },     // the rack units' faces, the placards
  coated: { set: 'metal', setScale: 0.35, setStrength: [0.9, 1.6, 1.2], mirror: 0.25 },    // dark fittings
  brushed: { set: 'metal', setScale: 0.35, setStrength: [1.5, 2, 1.4], mirror: 0.45 },     // bare aluminium, brass
  rubber: { set: 'plastic', setScale: 0.15, setStrength: [0.8, 1.4, 1.2] },                // cable sheaths, ear cups
  cloth: { set: 'canvas', setScale: 0.2, setStrength: [0.9, 2, 0.8] },                     // the seats' cushions
};
const worn = (material, made) => wear(material, { ...KEPT, ...MADE[made] });

// The liner's padding as a normal map, one blanket panel of liner() below: two cushions one over the
// other, each full in the middle and drawn down to its seams, the cloth puckered along them. Null
// where there is no page to draw in.
function quilting(w = 256, h = 384) {
  if (typeof document.createElementNS !== 'function') return null;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const pen = canvas.getContext('2d');
  const pixels = pen.createImageData(w, h);
  const [wide, tall] = [0.6, 0.4625];
  const swell = (t) => 1 - (2 * t - 1) ** 6;
  const seam = (t, metres) => Math.exp(-Math.min(t, 1 - t) * metres / 0.035);
  const high = (x, y) => {
    const [fx, fy] = [((x / wide) % 1 + 1) % 1, ((y / tall) % 1 + 1) % 1];
    const pucker = seam(fy, tall) * Math.sin(fx * TAU * 13 + 1.7 * Math.sin(fx * TAU * 3)) + seam(fx, wide) * Math.sin(fy * TAU * 9 + 1.9 * Math.sin(fy * TAU * 2));
    return 0.017 * swell(fx) * swell(fy) + 0.0007 * pucker;
  };
  const step = 0.0012;
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const [x, y] = [((i + 0.5) / w) * wide, (1 - (j + 0.5) / h) * 2 * tall];
      const n = [high(x - step, y) - high(x + step, y), high(x, y - step) - high(x, y + step), 2 * step];
      const long = Math.hypot(...n);
      for (let k = 0; k < 3; k += 1) pixels.data[(j * w + i) * 4 + k] = 127.5 * (1 + n[k] / long);
      pixels.data[(j * w + i) * 4 + 3] = 255;
    }
  }
  pen.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// The liner, carpet, ceiling and track textures, made once.
let cloth = null;
function textures() {
  if (cloth) return cloth;
  const repeat = (texture) => {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  cloth = {
    // The padded liner: a blanket panel 0.6 by 0.925 m, puffed between its seams, a row of
    // fasteners along its top (frame 35).
    liner: repeat(canvasTex(256, 384, (pen, w, h) => {
      fill(pen, '#E6E5DF', 0, 0, w, h);
      const across = pen.createLinearGradient(0, 0, w, 0);
      across.addColorStop(0, 'rgba(120,118,108,0.14)');
      across.addColorStop(0.12, 'rgba(255,255,255,0.0)');
      across.addColorStop(0.5, 'rgba(255,255,255,0.09)');
      across.addColorStop(0.88, 'rgba(255,255,255,0.0)');
      across.addColorStop(1, 'rgba(120,118,108,0.14)');
      pen.fillStyle = across;
      pen.fillRect(0, 0, w, h);
      for (const y0 of [0, h * 0.5]) {
        const down = pen.createLinearGradient(0, y0, 0, y0 + h * 0.5);
        down.addColorStop(0, 'rgba(110,108,100,0.12)');
        down.addColorStop(0.15, 'rgba(255,255,255,0.0)');
        down.addColorStop(0.85, 'rgba(255,255,255,0.0)');
        down.addColorStop(1, 'rgba(110,108,100,0.1)');
        pen.fillStyle = down;
        pen.fillRect(0, y0, w, h * 0.5);
      }
      fill(pen, '#B4B2A8', 0, 0, w, 3);
      fill(pen, '#B4B2A8', 0, 0, 3, h);
      fill(pen, '#C6C4BB', 0, h * 0.5 - 1, w, 2);
      for (let i = 0; i < 3; i += 1) {
        dot(pen, '#9A9C9E', w * (0.2 + i * 0.3), 12, 5);
        dot(pen, '#D8DADC', w * (0.2 + i * 0.3) - 1, 11, 2);
      }
      for (let i = 0; i < 400; i += 1) fill(pen, `rgba(90,90,80,${(hash(i) * 0.05).toFixed(3)})`, hash(i * 3) * w, hash(i * 7) * h, 2, 2);
    })),
    // The deck carpet: navy with a small pale figure, 0.4 m to a tile (frame 37).
    carpet: repeat(canvasTex(256, 256, (pen, w, h) => {
      fill(pen, '#26365A', 0, 0, w, h);
      for (let i = 0; i < 2600; i += 1) fill(pen, hash(i) > 0.5 ? 'rgba(10,16,32,0.45)' : 'rgba(90,110,150,0.25)', hash(i * 3) * w, hash(i * 7) * h, 2, 2);
      pen.fillStyle = 'rgba(160,175,205,0.55)';
      for (let y = 0; y < 8; y += 1) {
        for (let x = 0; x < 8; x += 1) {
          const cx = (x + 0.25 + (y % 2) * 0.5) * (w / 8);
          const cy = (y + 0.5) * (h / 8);
          pen.beginPath();
          pen.moveTo(cx, cy - 4);
          pen.lineTo(cx + 4, cy);
          pen.lineTo(cx, cy + 4);
          pen.lineTo(cx - 4, cy);
          pen.closePath();
          pen.fill();
        }
      }
    })),
    // The ceiling: the slab's lined underside, panels 0.6 m square with fasteners at the corners.
    ceiling: repeat(canvasTex(256, 256, (pen, w, h) => {
      fill(pen, '#E9E9E5', 0, 0, w, h);
      fill(pen, '#BDBDB6', 0, 0, w, 3);
      fill(pen, '#BDBDB6', 0, 0, 3, h);
      fill(pen, 'rgba(255,255,255,0.5)', 5, 5, w - 10, 2);
      for (const [x, y] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) {
        dot(pen, '#8E9296', x, y, 5);
        dot(pen, '#D2D4D6', x - 1, y - 1, 2);
      }
    })),
    // A seat track's top: a slot with a round hole every 50 mm.
    track: repeat(canvasTex(32, 32, (pen, w, h) => {
      fill(pen, '#A9AFB5', 0, 0, w, h);
      fill(pen, '#D2D6DA', 0, 0, 3, h);
      fill(pen, '#D2D6DA', w - 3, 0, 3, h);
      fill(pen, '#24282C', w * 0.36, 0, w * 0.28, h);
      dot(pen, '#1A1D20', w / 2, h / 2, w * 0.3);
    })),
  };
  return cloth;
}

// The bay's own materials, with the ship's shared ones.
function materials() {
  const tex = textures();
  const made = (colour, as, o) => worn(std(colour, { flat: false, ...o }), as);
  const mapped = (map, as, o, bumps = null) => {
    const laid = made('#FFFFFF', as, o);
    laid.map = map;
    if (bumps) {
      bumps.wrapS = THREE.RepeatWrapping;
      bumps.wrapT = THREE.RepeatWrapping;
      laid.normalMap = bumps;
    }
    return laid;
  };
  const cut = (map, strength) => relief(map.image, { strength, wrap: true });
  return {
    ...surfaces(),
    liner: mapped(tex.liner, 'padding', { rough: 0.92 }, quilting()),
    carpet: mapped(tex.carpet, 'carpet', { rough: 0.97 }),
    ceiling: mapped(tex.ceiling, 'ceiling', { rough: 0.85 }, cut(tex.ceiling, 1.6)),
    trackTop: mapped(tex.track, 'brushed', { rough: 0.45, metal: 0.5 }, cut(tex.track, 1.2)),
    bezel: made('#EEEDE6', 'enamel', { rough: 0.55 }),
    brass: made('#B8924E', 'brushed', { rough: 0.45, metal: 0.6 }),
    alu: made('#C9CED3', 'brushed', { rough: 0.35, metal: 0.45 }),
    rackAlu: made(COLOURS.rack, 'brushed', { rough: 0.45, metal: 0.35 }),
    light: made('#D4D5D0', 'enamel', { rough: 0.55, metal: 0.1 }),
    dark: made('#30353B', 'coated', { rough: 0.5, metal: 0.3 }),
    black: made('#17191C', 'coated', { rough: 0.45, metal: 0.2 }),
    blue: made('#2B5590', 'enamel', { rough: 0.5, metal: 0.25 }),
    band: made('#2D5BA8', 'enamel', { rough: 0.45, metal: 0.25 }),
    cable: made('#1C1E20', 'rubber', { rough: 0.7 }),
    cableGrey: made('#8A9096', 'rubber', { rough: 0.7 }),
    cableBlue: made('#3C6FB8', 'rubber', { rough: 0.6 }),
    cup: made('#7E9C8A', 'rubber', { rough: 0.6 }),
    white: made('#F1F1EC', 'enamel', { rough: 0.45 }),
    orange: made('#E0662A', 'enamel', { rough: 0.5 }),
    tube: made('#B9BEC3', 'brushed', { rough: 0.35, metal: 0.5 }),
    extinguisher: made('#C42A22', 'enamel', { rough: 0.35, metal: 0.2 }),
    cushion: made(COLOURS.seat, 'cloth', { rough: 0.95 }),
    laminate: made('#A4AAB0', 'enamel', { rough: 0.6, metal: 0.05 }),
    green: lit(LAMPS.green),
    blink: basic(LAMPS.amber, { fog: false }),
  };
}

///////////////
// The room
///////////////

// The liner of both flanks with the stations' windows cut in it, the bulkheads at both ends with
// their openings, the carpet and its tracks, the ceiling round the well with the strip lamps in its
// corners, the well's sides and seal, overhead grab rails and vents.
function room(heap, A, m) {
  const liner = (p, along) => [along / 0.6, (p.y - FLOOR - KICK) / 0.925];
  const kick = (p, along) => [along / 0.4, p.y / 0.4];
  const [pz, py] = PORT;
  const opening = { a: [pz - 0.27, pz + 0.27], y: [py - 0.31, py + 0.31] };
  for (const s of [-1, 1]) {
    const flank = { axis: 'x', at: s * WALL, normal: [-s, 0, 0], span: [AFT, FORE] };
    wall(heap, m.liner, { ...flank, y: [FLOOR + KICK, ROOF], holes: [opening], uv: (p) => liner(p, p.z) });
    wall(heap, m.carpet, { ...flank, y: [FLOOR, FLOOR + KICK], uv: (p) => kick(p, p.z) });
    box(heap, 0.025, 0.03, FORE - AFT, m.band, s * (WALL - 0.012), FLOOR + KICK, (FORE + AFT) / 2);
  }

  // The forward bulkhead, open where the inner hatch and the galley's opening are (those files build
  // their surrounds); the aft one round the hatch's blue panel.
  const I = LAYOUT.inner;
  const D = LAYOUT.galleyDoor;
  const gaps = [{ a: [I.x - I.half, I.x + I.half], y: [0, FLOOR + I.high] }, { a: [D.x - D.half, D.x + D.half], y: [0, FLOOR + D.high] }];
  const fore = { axis: 'z', at: FORE, normal: [0, 0, -1], span: [-WALL, WALL], holes: gaps };
  wall(heap, m.liner, { ...fore, y: [FLOOR + KICK, ROOF], uv: (p) => liner(p, p.x) });
  wall(heap, m.carpet, { ...fore, y: [FLOOR, FLOOR + KICK], uv: (p) => kick(p, p.x) });
  const aft = { axis: 'z', at: AFT, normal: [0, 0, 1], span: [-WALL, WALL], holes: [{ a: [-BLUE.x, BLUE.x], y: [0, ROOF + 1] }] };
  wall(heap, m.liner, { ...aft, y: [FLOOR + KICK, ROOF], uv: (p) => liner(p, p.x) });
  wall(heap, m.carpet, { ...aft, y: [FLOOR, FLOOR + KICK], uv: (p) => kick(p, p.x) });
  for (const [a, b] of [[-WALL, D.x - D.half], [D.x + D.half, I.x - I.half], [I.x + I.half, WALL]]) box(heap, b - a, 0.03, 0.025, m.band, (a + b) / 2, FLOOR + KICK, FORE - 0.012);
  for (const s of [-1, 1]) box(heap, WALL - BLUE.x, 0.03, 0.025, m.band, s * (WALL + BLUE.x) / 2, FLOOR + KICK, AFT + 0.012);

  // The carpet, and the seat tracks bare along it (frame 37).
  face(heap, m.carpet, [0, FLOOR + 0.001, (FORE + AFT) / 2], [0, 1, 0], 2 * WALL, FORE - AFT, (p) => [p.x / 0.4, p.z / 0.4], [0, 0, -1]);
  for (const x of LAYOUT.tracks) track(heap, m, x, FORE - 0.02, AFT + 0.02);

  // The ceiling: the slab's underside, round the well; the well's sides up through the slab, and the
  // hatch's red seal round its rim overhead (frame 31).
  const ceil = (p) => [p.x / 0.6, p.z / 0.6];
  const down = [0, -1, 0];
  const along = [0, 0, 1];
  face(heap, m.ceiling, [0, ROOF, (FORE + W.z[0]) / 2], down, 2 * WALL, FORE - W.z[0], ceil, along);
  face(heap, m.ceiling, [0, ROOF, (W.z[1] + AFT) / 2], down, 2 * WALL, W.z[1] - AFT, ceil, along);
  for (const s of [-1, 1]) face(heap, m.ceiling, [s * (WALL + W.x[1]) / 2, ROOF, (W.z[0] + W.z[1]) / 2], down, WALL - W.x[1], W.z[0] - W.z[1], ceil, along);
  const mid = (W.z[0] + W.z[1]) / 2;
  const deep = DECK.dome - 0.01 - ROOF;
  for (const s of [-1, 1]) {
    face(heap, m.panel, [s * W.x[1], ROOF + deep / 2, mid], [-s, 0, 0], W.z[0] - W.z[1], deep);
    face(heap, m.panel, [0, ROOF + deep / 2, s > 0 ? W.z[0] : W.z[1]], [0, 0, -s], W.x[1] - W.x[0], deep);
  }
  const seal = frame(heap, W.x[1] - W.x[0] - 0.03, W.z[0] - W.z[1] - 0.03, 0.08, 0.022, 0.02, m.red, 0, ROOF + 0.004, mid, 9);
  seal.rotation.x = Math.PI / 2;
  const trim = frame(heap, W.x[1] - W.x[0] + 0.01, W.z[0] - W.z[1] + 0.01, 0.1, 0.05, 0.015, m.frame, 0, ROOF + 0.002, mid, 9);
  trim.rotation.x = Math.PI / 2;

  // The strip lamps along both ceiling corners, in a sloping cove from the liner to the ceiling (38).
  for (const s of [-1, 1]) {
    const [x0, y0, x1, y1] = [s * WALL, ROOF - 0.27, s * (WALL - 0.3), ROOF];
    const across = [x1 - x0, y1 - y0, 0];
    const span = Math.hypot(across[0], across[1]);
    const n = Math.hypot(y1 - y0, x1 - x0);
    const unit = [(-s * (y1 - y0)) / n, -Math.abs(x1 - x0) / n, 0];
    face(heap, m.bezel, [(x0 + x1) / 2, (y0 + y1) / 2, (FORE + AFT) / 2], unit, FORE - AFT, span, () => [0, 0], across);
    for (let z = FORE - 0.12; z - 0.62 > AFT; z -= 0.72) {
      const at = [(x0 + x1) / 2 + unit[0] * 0.006, (y0 + y1) / 2 + unit[1] * 0.006, z - 0.31];
      A.card(heap, 0.6, 0.075, diffuser, { at, normal: unit, up: across, material: A.glow, ppm: 240 });
      lip(heap, 0.6, 0.075, 0.018, 0.014, m.dark, [at[0] - unit[0] * 0.005, at[1] - unit[1] * 0.005, at[2]], unit, across);
    }
  }

  // Blue grab rails overhead, along the aisle aft of the ladder (frames 38, 39).
  for (const s of [-1, 1]) {
    const x = s * 0.95;
    rail(heap, [[x, ROOF - 0.12, -6.7], [x, ROOF - 0.12, -8.5]], 0.018, m.hatch);
    for (const z of [-6.7, -7.6, -8.5]) rail(heap, [[x, ROOF - 0.12, z], [x, ROOF, z]], 0.014, m.hatch);
  }

  // Vents in the ceiling along the aisle.
  for (const z of [-7.2, -8.4]) {
    A.card(heap, 0.36, 0.18, (pen, w, h) => {
      fill(pen, '#D9D9D4', 0, 0, w, h);
      for (let x = w * 0.08; x < w * 0.92; x += w * 0.06) fill(pen, '#6B7075', x, h * 0.15, w * 0.03, h * 0.7);
      pen.strokeStyle = '#9A9EA2';
      pen.lineWidth = 3;
      pen.strokeRect(2, 2, w - 4, h - 4);
    }, { at: [0, ROOF - 0.003, z], normal: down, up: along, ppm: 200 });
  }
}

// A seat track: a bare aluminium rail flush in the carpet, from z0 to z1 at x.
function track(parent, m, x, z0, z1) {
  box(parent, 0.054, 0.008, z0 - z1, m.track, x, FLOOR + 0.004, (z0 + z1) / 2);
  face(parent, m.trackTop, [x, FLOOR + 0.0085, (z0 + z1) / 2], [0, 1, 0], 0.05, z0 - z1, (p) => [(p.x - x) / 0.05 + 0.5, p.z / 0.05], [0, 0, -1]);
}

///////////////
// The racks
///////////////

// What each bay of each rack holds, bottom up: [kind, tall, picture]. Port, from its forward end: a
// bay of scopes and screens with the belly camera on top, a bay with the laptop's slide-out shelf, a
// bay of instruments with the survey grid; starboard, from its aft end by the launch tube: the
// sondes and the sensor table, scopes and spectra, the second laptop's shelf.
const STACKS = {
  port: [
    [['fan', 0.2], ['scope', 0.3], ['scope', 0.3], ['screen', 0.42, 'radar'], ['camera', 0.42]],
    [['psu', 0.24], ['vent', 0.2], ['keys', 0.1], ['shelf', 0.4, 'terminal'], ['patch', 0.22], ['blue', 0.3]],
    [['fan', 0.28], ['blue', 0.34], ['drawer', 0.18], ['screen', 0.42, 'map'], ['vent', 0.2]],
  ],
  starboard: [
    [['psu', 0.2], ['sondes', 0.52], ['blue', 0.3], ['screen', 0.42, 'table'], ['keys', 0.1]],
    [['fan', 0.24], ['scope', 0.3], ['screen', 0.42, 'spectrum'], ['screen', 0.42, 'radar'], ['vent', 0.2]],
    [['drawer', 0.24], ['vent', 0.2], ['shelf', 0.4, 'map'], ['patch', 0.22], ['psu', 0.24]],
  ],
};

// A rack along one flank (port coordinates in `g`): floor rails and brass feet, base and cap, posts
// at every bay, end panels with round lightening holes, three bays of units, cables over its top.
function rack(g, A, m, s, own) {
  const [z0, z1] = R.z;
  const step = (z0 - z1) / 3;
  const [x0, x1] = [R.face, RACK.back];
  const xm = (x0 + x1) / 2;
  const zm = (z0 + z1) / 2;
  const tall = RACK.top - RACK.base;
  for (const x of [x0 + 0.1, x1 - 0.07]) box(g, 0.05, 0.03, z0 - z1 + 0.12, m.track, x, FLOOR + 0.015, zm);
  for (let k = 0; k <= 3; k += 1) for (const x of [x0 + 0.1, x1 - 0.07]) solid(square(g, 0.1, 0.035, 0.1, m.brass, x, FLOOR + 0.045, z0 - k * step - (k === 0 ? 0.05 : k === 3 ? -0.05 : 0), false));
  box(g, x1 - x0, 0.04, z0 - z1, m.rackAlu, xm, RACK.base + 0.02, zm);
  box(g, x1 - x0, 0.03, z0 - z1, m.rackAlu, xm, RACK.top - 0.015, zm);
  for (let k = 0; k <= 3; k += 1) {
    const z = z0 - k * step + (k === 0 ? -0.022 : k === 3 ? 0.022 : 0);
    for (const x of [x0 + 0.022, x1 - 0.022]) box(g, 0.044, tall, 0.044, m.rackAlu, x, (RACK.base + RACK.top) / 2, z);
  }
  for (const [z, n] of [[z0 + 0.002, 1], [z1 - 0.002, -1]]) A.card(g, x1 - x0, tall, holes(s + n * 3), { at: [xm, (RACK.base + RACK.top) / 2, z], normal: [0, 0, n], material: A.holed, ppm: 240 });
  const stacks = STACKS[s > 0 ? 'port' : 'starboard'];
  for (let b = 0; b < 3; b += 1) {
    const zc = z0 - (b + 0.5) * step;
    let y = RACK.base + 0.04;
    const top = RACK.top - 0.03;
    for (const [i, [kind, h, picture]] of stacks[b].entries()) {
      unit(g, A, m, { kind, h, picture, y, zc, w: step - 0.06, seed: (s > 0 ? 11 : 37) + b * 7 + i }, own);
      y += h;
    }
    if (top - y > 0.02) unit(g, A, m, { kind: 'blank', h: top - y, y, zc, w: step - 0.06, seed: b + 3 }, own);
  }
  // Cables run along the top of the rack, and a coiled cord hangs off its forward end.
  for (const [k, mat] of [[0, m.cable], [1, m.cableGrey], [2, m.cableBlue]]) rail(g, [[x0 + 0.15 + k * 0.08, RACK.top + 0.018, z0 + 0.05], [x0 + 0.16 + k * 0.08, RACK.top + 0.02, zm], [x0 + 0.15 + k * 0.08, RACK.top + 0.018, z1 - 0.05]], 0.012, mat);
  coil(g, [[x0 + 0.15, RACK.top + 0.02, z0 + 0.04], [x0 + 0.1, RACK.top - 0.25, z0 + 0.06], [x0 + 0.14, RACK.top - 0.55, z0 + 0.05], [x0 + 0.3, RACK.top - 0.62, z0 + 0.04]], m.cable, { r: 0.012, pitch: 0.042 });
}

// A rack's end panel: aluminium with rivet rows round it and two rows of round lightening holes,
// cut clear (frame 36).
const holes = (seed) => (pen, w, h) => {
  brushed(pen, w, h, '#BDC2C7', seed + 40);
  for (let x = w * 0.04; x < w; x += w * 0.06) for (const y of [h * 0.012, h * 0.988]) dot(pen, '#8A9096', x, y, 2);
  for (let y = h * 0.02; y < h; y += h * 0.025) for (const x of [w * 0.03, w * 0.97]) dot(pen, '#8A9096', x, y, 2);
  const r = w * 0.12;
  pen.save();
  pen.globalCompositeOperation = 'destination-out';
  for (let row = 0; row < 7; row += 1) for (const fx of [0.3, 0.7]) dot(pen, '#000', w * fx, h * (0.09 + row * 0.135), r);
  pen.restore();
  pen.strokeStyle = 'rgba(70,76,82,0.6)';
  pen.lineWidth = 2;
  for (let row = 0; row < 7; row += 1) {
    for (const fx of [0.3, 0.7]) {
      pen.beginPath();
      pen.arc(w * fx, h * (0.09 + row * 0.135), r + 1, 0, TAU);
      pen.stroke();
    }
  }
};

// One unit of a rack, w along z by h tall from y, centred at zc, its face toward the aisle (-x).
function unit(g, A, m, { kind, h, picture, y, zc, w, seed }, own) {
  const x0 = R.face;
  const front = x0 + 0.03;
  const back = RACK.back - 0.035;
  const yc = y + h / 2;
  const fh = h - 0.008;
  // The face lies inside the rolled edge of its case.
  const [cw, ch] = [w - EDGE * 2, fh - EDGE * 2];
  const at = (fx, fy) => [front - 0.002, yc + ch / 2 - fy * ch, zc - cw / 2 + fx * cw];
  if (kind === 'screen' || kind === 'camera') {
    // A flat screen in a black bezel, set into the rack (frame 36).
    solid(square(g, back - front, fh, w, m.dark, (front + back) / 2, yc, zc, false), [(back - front) / 2, fh / 2, w / 2]);
    box(g, 0.04, fh, w, m.black, front - 0.01, yc, zc);
    const [sw, sh] = [w - 0.1, Math.min(fh - 0.06, (w - 0.1) * (9 / 16))];
    const sy = yc + 0.01;
    lip(g, sw, sh, 0.012, 0.009, m.black, [front - 0.03, sy, zc], [-1, 0, 0]);
    A.card(g, 0.14, 0.018, (pen, pw, ph) => {
      fill(pen, '#17191C', 0, 0, pw, ph);
      for (let i = 0; i < 5; i += 1) fill(pen, '#5B6168', pw * (0.1 + i * 0.17), ph * 0.3, pw * 0.1, ph * 0.4);
    }, { at: [front - 0.031, y + 0.022, zc + w / 2 - 0.12], normal: [-1, 0, 0], ppm: 600 });
    box(g, 0.004, 0.008, 0.008, m.green, front - 0.031, y + 0.02, zc - w / 2 + 0.06);
    if (kind === 'camera') {
      const screen = keep(new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), m.screen));
      screen.position.set(front - 0.031, sy, zc);
      orient(screen, [-1, 0, 0]);
      screen.name = 'trident-bay-screen-rack';
      screen.userData.outside = 'screen';
      g.add(screen);
      own.screens.push(screen);
    } else {
      A.card(g, sw, sh, (pen, pw, ph) => PICTURES[picture](pen, pw, ph, seed), { at: [front - 0.031, sy, zc], normal: [-1, 0, 0], material: A.glow, ppm: 420 });
    }
    return;
  }
  if (kind === 'shelf') {
    // An open bay with its slide-out shelf drawn out, a laptop open on it (frame 35).
    box(g, 0.02, fh, w, m.dark, back, yc, zc);
    box(g, back - front, 0.02, w, m.dark, (front + back) / 2, y + h - 0.01, zc);
    const ty = y + 0.04;
    box(g, 0.5, 0.018, w - 0.05, m.alu, x0 - 0.02, ty, zc);
    for (const k of [-1, 1]) box(g, 0.56, 0.035, 0.018, m.rackAlu, x0 + 0.01, ty - 0.012, zc + k * (w / 2 - 0.03));
    box(g, 0.02, 0.05, w - 0.08, m.rackAlu, x0 - 0.26, ty + 0.01, zc);
    const lx = x0 - 0.1;
    box(g, 0.24, 0.022, 0.34, m.light, lx, ty + 0.02, zc);
    A.card(g, 0.32, 0.21, (pen, pw, ph) => {
      fill(pen, '#C9CCCF', 0, 0, pw, ph);
      fill(pen, '#24272B', pw * 0.05, ph * 0.06, pw * 0.9, ph * 0.56);
      for (let r = 0; r < 5; r += 1) for (let c = 0; c < 14; c += 1) fill(pen, '#3B3F44', pw * (0.06 + c * 0.063), ph * (0.08 + r * 0.105), pw * 0.055, ph * 0.09);
      fill(pen, '#B3B7BB', pw * 0.36, ph * 0.7, pw * 0.28, ph * 0.24);
    }, { at: [lx, ty + 0.0315, zc], normal: [0, 1, 0], up: [1, 0, 0], ppm: 500 });
    const lid = new THREE.Group();
    lid.position.set(lx + 0.12, ty + 0.031, zc);
    lid.rotation.z = -0.26;
    g.add(lid);
    box(lid, 0.012, 0.23, 0.34, m.light, 0.006, 0.115, 0);
    lip(lid, 0.3, 0.19, 0.012, 0.004, m.black, [0, 0.12, 0], [-1, 0, 0]);
    A.card(lid, 0.3, 0.19, (pen, pw, ph) => PICTURES[picture](pen, pw, ph, seed), { at: [-0.0005, 0.12, 0], normal: [-1, 0, 0], material: A.glow, ppm: 600 });
    return;
  }
  if (kind === 'sondes') {
    // The sondes stowed upright in a strapped holder, ready for the tube (frame 37).
    box(g, 0.02, fh, w, m.dark, back, yc, zc);
    box(g, back - front, 0.02, w, m.rackAlu, (front + back) / 2, y + 0.01, zc);
    box(g, 0.02, 0.05, w - 0.02, m.blue, front - 0.02, y + h * 0.62, zc);
    A.card(g, 0.2, 0.04, placardFace('SONDES'), { at: [front - 0.031, y + h * 0.62, zc], normal: [-1, 0, 0], ppm: 700 });
    for (let k = 0; k < STOCK; k += 1) {
      const sonde = keep(new THREE.Group());
      sonde.position.set(front + 0.08, y + 0.02, zc - w / 2 + 0.08 + k * ((w - 0.16) / (STOCK - 1)));
      cyl(sonde, 0.035, 0.035, 0.36, m.white, 0, 0.18, 0, { foot: false });
      cyl(sonde, 0.036, 0.03, 0.07, m.orange, 0, 0.395, 0, { ease: 0.014, foot: false });
      g.add(sonde);
      own.stock.push(sonde);
    }
    return;
  }
  // A unit with a drawn face: its case behind, its face, what shines on it, its knobs and handles.
  const spec = UNITS[kind](seed);
  const body = { light: m.light, dark: m.dark, alu: m.rackAlu, blue: m.blue }[spec.case];
  solid(box(g, back - front, fh, w, body, (front + back) / 2, yc, zc, EDGE), [(back - front) / 2, fh / 2, w / 2], true);
  A.card(g, cw, ch, spec.face, { at: [front - 0.001, yc, zc], normal: [-1, 0, 0], ppm: 300 });
  for (const [[fx0, fy0, fx1, fy1], draw] of spec.glows) {
    const c = at((fx0 + fx1) / 2, (fy0 + fy1) / 2);
    A.card(g, (fx1 - fx0) * cw, (fy1 - fy0) * ch, draw, { at: [c[0] - 0.001, c[1], c[2]], normal: [-1, 0, 0], material: A.glow, ppm: 420 });
  }
  for (const [fx, fy, r] of spec.knobs) {
    const knob = cyl(g, r, r * 1.1, 0.022, m.black, ...at(fx, fy), { ease: 0.004, foot: false });
    knob.rotation.z = Math.PI / 2;
    knob.position.x -= 0.011;
  }
  if (h >= 0.15) {
    for (const k of [-1, 1]) {
      const z = zc + k * (w / 2 - 0.03);
      const hh = Math.min(0.12, h * 0.5);
      pull(g, [front, yc - hh / 2 + 0.007, z], [front, yc + hh / 2 - 0.007, z], [-0.03, 0, 0], 0.0075, m.alu);
    }
  }
  if (kind === 'vent' || kind === 'blue') box(g, 0.004, 0.012, 0.012, m.blink, front - 0.004, y + fh * 0.3, zc + w / 2 - 0.05);
}

///////////////
// The operator stations
///////////////

// An operator station by its window (port coordinates in `g`, centred on z = zc): the window in its
// white bezel and black reveal, the desk with its cabinet, the monitor on the belly camera, the
// keyboard, trackball and log pad, the seat on the tracks, the headset on its hook and its coiled
// cord, the station's name over the window (frame 35).
function station(g, A, m, i, own) {
  const { s, z: zc, desk } = LAYOUT.stations[i];
  const [, py] = PORT;
  const top = FLOOR + 0.74;
  const name = s > 0 ? 'port' : 'starboard';

  // The window: a black reveal through the wall to the hull, a white bezel on the liner, the pane.
  const reveal = new THREE.Mesh(extrude(ring([PORTS.w + 0.05, PORTS.h + 0.05, PORTS.corner + 0.025], [PORTS.w, PORTS.h, PORTS.corner]), BLOCK.half - WALL - 0.02, 11), m.frame);
  reveal.geometry = smoothed(reveal.geometry, 0.5);
  reveal.position.set(WALL - 0.002, py, zc);
  orient(reveal, [1, 0, 0]);
  g.add(reveal);
  const bezel = new THREE.Mesh(moulded(ring([0.62, 0.7, 0.05], [PORTS.w + 0.05, PORTS.h + 0.05, PORTS.corner + 0.025]), 0.042, 0.01, 11), m.bezel);
  bezel.position.set(WALL + 0.013, py, zc);
  orient(bezel, [-1, 0, 0]);
  g.add(bezel);
  const pane = keep(new THREE.Mesh(new THREE.ShapeGeometry(rounded(PORTS.w, PORTS.h, PORTS.corner), 11), m.glass));
  pane.position.set(BLOCK.half - 0.04, py, zc);
  orient(pane, [-1, 0, 0]);
  pane.name = `trident-bay-window-${name}`;
  pane.userData.outside = 'window';
  g.add(pane);
  A.card(g, 0.34, 0.06, placardFace(`STATION ${i + 1}  ${s > 0 ? 'PORT' : 'STBD'}`, { ground: '#2B5590', ink: '#F3F3EE' }), { at: [WALL - 0.003, py + 0.44, zc], normal: [-1, 0, 0], ppm: 700 });

  // The desk: its top with an aluminium edge, its cabinet aft with a switch panel, a side panel forward.
  const dw = WALL - desk;
  box(g, dw, 0.035, 1.12, m.laminate, (desk + WALL) / 2, top - 0.0175, zc - 0.03);
  box(g, 0.02, 0.045, 1.12, m.alu, desk - 0.005, top - 0.02, zc - 0.03);
  box(g, dw - 0.02, top - 0.035 - FLOOR, 0.34, m.panel, (desk + WALL) / 2 + 0.01, (FLOOR + top - 0.035) / 2, zc - 0.42);
  A.card(g, 0.3, 0.6, (pen, w, h) => switches(pen, w, h, { seed: 5 + i * 3, title: `STN ${i + 1}` }), { at: [desk + 0.019, FLOOR + 0.36, zc - 0.42], normal: [-1, 0, 0], ppm: 360 });
  box(g, dw - 0.04, top - 0.035 - FLOOR, 0.03, m.panel, (desk + WALL) / 2, (FLOOR + top - 0.035) / 2, zc + 0.51);
  box(g, 0.02, 0.5, 0.74, m.panelDark, WALL - 0.03, FLOOR + 0.45, zc + 0.12);

  // The keyboard, the trackball and the log pad.
  box(g, 0.17, 0.02, 0.44, m.dark, desk + 0.13, top + 0.01, zc + 0.02);
  A.card(g, 0.42, 0.15, (pen, w, h) => {
    fill(pen, '#2A2E33', 0, 0, w, h);
    for (let r = 0; r < 5; r += 1) for (let c = 0; c < 16; c += 1) fill(pen, '#4A5057', w * (0.02 + c * 0.061), h * (0.06 + r * 0.185), w * 0.052, h * 0.15);
  }, { at: [desk + 0.13, top + 0.0205, zc + 0.02], normal: [0, 1, 0], up: [1, 0, 0], ppm: 500 });
  box(g, 0.12, 0.03, 0.12, m.dark, desk + 0.12, top + 0.015, zc + 0.36);
  ball(g, 0.03, m.cableBlue, desk + 0.12, top + 0.035, zc + 0.36);
  A.card(g, 0.2, 0.27, (pen, w, h) => {
    fill(pen, '#F4F2E8', 0, 0, w, h);
    fill(pen, '#2C2F33', w * 0.3, 0, w * 0.4, h * 0.07);
    words(pen, 'SURVEY LOG', w * 0.5, h * 0.13, h * 0.06, '#1D2024', { align: 'center', width: w * 0.8 });
    pen.strokeStyle = '#9DB2D0';
    pen.lineWidth = 1;
    for (let k = 0; k < 12; k += 1) {
      pen.beginPath();
      pen.moveTo(w * 0.08, h * (0.22 + k * 0.064));
      pen.lineTo(w * 0.92, h * (0.22 + k * 0.064));
      pen.stroke();
      if (k < 8) words(pen, `L${k + 1}  ${(hash(i * 50 + k) * 360).toFixed(0).padStart(3, '0')}  ${(hash(i * 70 + k) * 9).toFixed(1)}`, w * 0.1, h * (0.2 + k * 0.064), h * 0.045, '#2A3F8A', { family: MONO, weight: 400, width: w * 0.8 });
    }
  }, { at: [desk + 0.38, top + 0.002, zc + 0.3], normal: [0, 1, 0], up: [1, 0, 0], ppm: 500 });

  // The monitor on the belly camera, on its stand at the cabinet, turned to the seat.
  const eye = STATIONS[i].eye;
  const mon = new THREE.Group();
  mon.position.set(WALL - 0.27, top + 0.3, zc - 0.4);
  orient(mon, [s * eye[0] - mon.position.x, eye[1] - mon.position.y, zc - mon.position.z]);
  g.add(mon);
  box(mon, 0.5, 0.31, 0.035, m.black, 0, 0, -0.019);
  lip(mon, 0.44, 0.2475, 0.014, 0.009, m.black, [0, 0.01, -0.0015], [0, 0, 1]);
  box(mon, 0.32, 0.2, 0.05, m.dark, 0, 0, -0.06);
  box(mon, 0.006, 0.006, 0.004, m.green, 0.22, -0.14, 0.001);
  const screen = keep(new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.2475), m.screen));
  screen.position.set(0, 0.01, 0.0015);
  screen.name = i ? 'trident-bay-screen-starboard' : 'trident-bay-screen';
  screen.userData.outside = 'screen';
  mon.add(screen);
  own.screens.push(screen);
  box(g, 0.05, 0.17, 0.05, m.dark, WALL - 0.24, top + 0.085, zc - 0.42);
  box(g, 0.2, 0.012, 0.16, m.dark, WALL - 0.24, top + 0.006, zc - 0.42);

  // The seat: on the main track and a spur under the desk, a padded pan and back with a headrest,
  // armrests; it faces the window.
  const cz = zc;
  track(g, m, 2.33, zc + 0.5, zc - 0.5);
  const sx = Math.abs(eye[0]) - 0.05;
  const tx = Math.abs(LAYOUT.tracks[0]);
  for (const k of [-1, 1]) {
    const z = cz + k * 0.19;
    box(g, 0.07, 0.03, 0.12, m.dark, tx, FLOOR + 0.02, z);
    box(g, 0.07, 0.03, 0.12, m.dark, 2.33, FLOOR + 0.02, z);
    bar(g, [tx, FLOOR + 0.03, z], [sx - 0.2, FLOOR + 0.34, z], 0.035, m.dark);
    bar(g, [2.33, FLOOR + 0.03, z], [sx + 0.18, FLOOR + 0.34, z], 0.035, m.dark);
  }
  box(g, 0.48, 0.05, 0.46, m.dark, sx, FLOOR + 0.355, cz);
  cushion(g, 0.48, 0.09, 0.48, m.cushion, sx + 0.01, FLOOR + 0.42, cz);
  const back = new THREE.Group();
  back.position.set(sx - 0.25, FLOOR + 0.42, cz);
  back.rotation.z = 0.16;
  g.add(back);
  cushion(back, 0.1, 0.66, 0.48, m.cushion, 0, 0.36, 0);
  const pan = new THREE.Mesh(moulded(rounded(0.5, 0.68, 0.07), 0.04, 0.012, 3), m.dark);
  pan.position.set(-0.045, 0.36, 0);
  back.add(orient(pan, [-1, 0, 0]));
  cushion(back, 0.09, 0.2, 0.3, m.cushion, -0.005, 0.8, 0);
  for (const k of [-1, 1]) {
    box(g, 0.34, 0.045, 0.07, m.dark, sx - 0.06, FLOOR + 0.66, cz + k * 0.28);
    box(g, 0.03, 0.22, 0.03, m.dark, sx - 0.18, FLOOR + 0.54, cz + k * 0.28);
  }
  keep(hitBox(g, `trident-station-${name}`, 0.6, 1.2, 0.6, Math.abs(eye[0]), FLOOR + 0.6, cz));

  // The headset on its hook forward of the window, its coiled cord up to the jack by the ceiling.
  const hz = zc + 0.44;
  box(g, 0.05, 0.015, 0.02, m.alu, WALL - 0.025, py + 0.1, hz);
  const head = new THREE.Group();
  head.position.set(WALL - 0.06, py + 0.02, hz);
  g.add(head);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.009, 6, 18, Math.PI), m.black);
  band.rotation.y = Math.PI / 2;
  head.add(band);
  for (const k of [-1, 1]) {
    cyl(head, 0.045, 0.045, 0.035, m.cup, 0, -0.01, k * 0.09, { ease: 0.01, foot: false }).rotation.x = (k * Math.PI) / 2;
    cyl(head, 0.04, 0.04, 0.02, m.black, 0, -0.01, k * 0.067, { foot: false }).rotation.x = (-k * Math.PI) / 2;
  }
  rail(head, [[0, -0.03, 0.105], [-0.06, -0.07, 0.09], [-0.12, -0.065, 0.04]], 0.004, m.black);
  ball(head, 0.013, m.black, -0.12, -0.065, 0.04);
  box(g, 0.03, 0.08, 0.06, m.dark, WALL - 0.015, ROOF - 0.34, hz + 0.2);
  coil(g, [[WALL - 0.06, py - 0.03, hz + 0.11], [WALL - 0.07, py - 0.28, hz + 0.16], [WALL - 0.05, py - 0.2, hz + 0.24], [WALL - 0.035, py + 0.25, hz + 0.24], [WALL - 0.02, ROOF - 0.38, hz + 0.2]], m.cable);
  rail(g, [[WALL - 0.02, ROOF - 0.3, hz + 0.2], [WALL - 0.025, ROOF - 0.29, hz + 0.32]], 0.006, m.cable);
}

///////////////
// The launch tube
///////////////

// The sensor launch tube on its flanged floor mount, leaning aft (frame 37): a round floor plate
// with its bolts and a brace clamped to the seat track; the tube in two lengths either side of the
// square valve flange with its lever; a flanged mouth and a hinged cap. The cap, the lever, the
// valve's lamp and the sonde dropped through it move; the rest is fixed.
function tube(heap, m, own) {
  const [x, z] = T.at;
  cyl(heap, 0.2, 0.22, 0.02, m.dark, x, FLOOR + 0.01, z);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    cyl(heap, 0.012, 0.012, 0.03, m.alu, x + Math.cos(a) * 0.17, FLOOR + 0.02, z + Math.sin(a) * 0.17, { foot: false });
  }
  const tx = LAYOUT.tracks[1];
  rail(heap, [[tx, FLOOR + 0.03, z + 0.12], [x + 0.25, FLOOR + 0.03, z + 0.12]], 0.02, m.alu);
  for (const cx of [tx, x + 0.25]) box(heap, 0.07, 0.05, 0.09, m.brass, cx, FLOOR + 0.025, z + 0.12);

  const fixed = new THREE.Group();
  fixed.position.set(x, FLOOR, z);
  fixed.rotation.x = -T.lean;
  heap.add(fixed);
  cyl(fixed, 0.1, 0.11, 0.12, m.alu, 0, 0.04, 0);
  cyl(fixed, 0.074, 0.074, 0.56, m.tube, 0, 0.3, 0, { foot: false });
  cyl(fixed, 0.11, 0.11, 0.025, m.alu, 0, 0.57, 0);
  box(fixed, 0.34, 0.03, 0.34, m.black, 0, 0.6, 0);
  for (let k = 0; k < 16; k += 1) {
    const t = (k / 16) * 4;
    const edge = Math.floor(t);
    const f = t - edge - 0.5;
    const [bx, bz] = [[f * 0.3, 0.155], [0.155, -f * 0.3], [-f * 0.3, -0.155], [-0.155, f * 0.3]][edge];
    drum(fixed, 0.009, 0.009, 0.045, m.alu, bx, 0.6, bz, 6, false);
  }
  cyl(fixed, 0.11, 0.11, 0.025, m.alu, 0, 0.627, 0);
  // The breech clamp round the joint: a dark band with its two lugs and the bolt through them.
  cyl(fixed, 0.125, 0.125, 0.07, m.dark, 0, 0.66, 0);
  for (const dz of [0.11, 0.15]) box(fixed, 0.05, 0.06, 0.03, m.dark, 0.13, 0.66, dz);
  cyl(fixed, 0.01, 0.01, 0.12, m.brass, 0.13, 0.66, 0.13).rotation.x = Math.PI / 2;
  cyl(fixed, 0.08, 0.08, 0.62, m.tube, 0, 0.95, 0, { foot: false });
  cyl(fixed, 0.096, 0.096, 0.04, m.alu, 0, 1.26, 0);
  cyl(fixed, 0.066, 0.066, 0.01, m.black, 0, 1.276, 0, { foot: false });

  // What moves, in a frame of the same lean.
  const live = keep(new THREE.Group());
  live.position.set(x, FLOOR, z);
  live.rotation.x = -T.lean;
  heap.add(live);
  const hinge = new THREE.Group();
  hinge.position.set(0, 1.28, 0.095);
  live.add(hinge);
  cyl(hinge, 0.094, 0.094, 0.022, m.alu, 0, 0.011, -0.095);
  cyl(hinge, 0.012, 0.012, 0.05, m.dark, 0, 0.005, 0).rotation.z = Math.PI / 2;
  const pull = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 16), m.alu);
  pull.position.set(0, 0.026, -0.17);
  pull.rotation.x = Math.PI / 2;
  hinge.add(pull);
  const lever = new THREE.Group();
  lever.position.set(0.14, 0.62, 0.12);
  live.add(lever);
  rail(lever, [[0, 0, 0], [0.2, 0.01, -0.02], [0.32, 0.01, -0.1]], 0.008, m.alu);
  ball(lever, 0.018, m.black, 0.32, 0.01, -0.1);
  const light = box(live, 0.025, 0.012, 0.025, m.green, -0.12, 0.62, 0.17);
  const sonde = new THREE.Group();
  live.add(sonde);
  cyl(sonde, 0.05, 0.05, 0.36, m.white, 0, 0, 0);
  cyl(sonde, 0.051, 0.044, 0.07, m.orange, 0, 0.215, 0, { ease: 0.016, foot: false });
  sonde.visible = false;
  hitBox(live, 'trident-tube', 0.32, 1.4, 0.32, 0, 0.7, 0);
  own.tube = { cap: hinge, lever, light, sonde, safe: m.green, armed: m.blink };
}

// The tube worked: the cap swings open, the valve lever comes round, a sonde from the rack drops
// down the tube and away through the floor port, the lever and the cap go home. One sonde leaves
// the rack each time; the rack is filled again once it is empty.
function launch(p, own, state) {
  const t = own?.tube;
  if (!t) return;
  const open = between(p, 0, 0.22) * (1 - between(p, 0.8, 1));
  t.cap.rotation.x = 1.95 * open;
  t.lever.rotation.y = -1.1 * between(p, 0.15, 0.3) * (1 - between(p, 0.66, 0.8));
  t.light.material = p > 0.12 && p < 0.9 ? t.armed : t.safe;
  t.sonde.visible = p > 0.24 && p < 0.6;
  t.sonde.position.y = 1.42 - between(p, 0.3, 0.6) * 1.1;
  const used = state?.count ? ((state.count - 1) % STOCK) + 1 : 0;
  own.used = used;
  own.stock.forEach((stowed, k) => {
    stowed.visible = k >= used;
  });
}

///////////////
// The ladder, the bulkheads' fittings and the aft hatch
///////////////

// The ladder up through the well: blue rails from the deck to the slab, round rungs about 0.28
// apart, its feet and brackets; the blue pole beside it with the TO DOME placard (frame 31).
function ladder(heap, A, m) {
  const z = L.rungs + 0.05;
  for (const x of [W.x[0] + 0.08, W.x[1] - 0.08]) {
    rail(heap, [[x, FLOOR, z], [x, DECK.dome, z]], 0.024, m.hatch);
    box(heap, 0.07, 0.02, 0.1, m.dark, x, FLOOR + 0.01, z);
    box(heap, 0.04, 0.04, 0.06, m.dark, x, ROOF - 0.04, z - 0.03);
  }
  for (let k = 1; k * 0.28 < DECK.dome - FLOOR; k += 1) rail(heap, [[W.x[0] + 0.08, FLOOR + k * 0.28, z], [W.x[1] - 0.08, FLOOR + k * 0.28, z]], 0.016, m.alu);
  const px = W.x[1] + 0.2;
  rail(heap, [[px, FLOOR, z], [px, ROOF, z]], 0.02, m.hatch);
  for (const y of [FLOOR + 0.01, ROOF - 0.01]) cyl(heap, 0.04, 0.04, 0.02, m.dark, px, y, z);
  box(heap, 0.05, 0.12, 0.02, m.dark, px, FLOOR + 1.3, z + 0.012);
  A.card(heap, 0.3, 0.1, placardFace('TO DOME', { arrow: true }), { at: [px, FLOOR + 1.3, z + 0.024], normal: [0, 0, 1], ppm: 700 });
  keep(hitBox(heap, 'trident-ladder-up', 0.9, 2.0, 0.4, 0, FLOOR + 1.0, L.rungs + 0.05));
}

// What hangs on the forward bulkhead: the fire extinguisher in its bracket and the bay's lighting
// and intercom panel.
function bulkhead(heap, A, m) {
  const ex = [-0.85, FLOOR + 0.55, FORE - 0.08];
  cyl(heap, 0.065, 0.065, 0.42, m.extinguisher, ...ex);
  ball(heap, 0.065, m.extinguisher, ex[0], ex[1] + 0.21, ex[2]);
  cyl(heap, 0.02, 0.025, 0.06, m.black, ex[0], ex[1] + 0.29, ex[2]);
  rail(heap, [[ex[0], ex[1] + 0.3, ex[2]], [ex[0] + 0.08, ex[1] + 0.27, ex[2]], [ex[0] + 0.1, ex[1] + 0.05, ex[2] - 0.03]], 0.007, m.black);
  for (const dy of [-0.1, 0.12]) box(heap, 0.16, 0.025, 0.09, m.dark, ex[0], ex[1] + dy, FORE - 0.045);
  A.card(heap, 0.18, 0.06, placardFace('FIRE', { ground: '#C42A22', ink: '#F3F3EE' }), { at: [ex[0], ex[1] + 0.42, FORE - 0.004], normal: [0, 0, -1], ppm: 700 });
  box(heap, 0.24, 0.32, 0.03, m.panel, 0.4, FLOOR + 1.35, FORE - 0.015);
  A.card(heap, 0.22, 0.3, (pen, w, h) => switches(pen, w, h, { seed: 41, title: 'BAY LTS / ICS' }), { at: [0.4, FLOOR + 1.35, FORE - 0.031], normal: [0, 0, -1], ppm: 500 });
}

// The aft hatch into the crew quarters (frames 38, 39): a light blue panel on the bulkhead, cut
// round the opening; a dark blue band round it; a silver rim through the bulkhead, seen from both
// rooms; the leaf stowed open flat against the bulkhead; EXIT, OVHD, DECK and TO QTRS placards and
// the hatch's status card; a blue frame round the rim on the lobby side.
function aftHatch(heap, A, m) {
  const [hx, half, high] = [H.x, H.half, H.high];
  const cut = { half: half + BLUE.rim - 0.025, high: high + BLUE.rim - 0.025 };
  const paint = (pen, w, h) => {
    fill(pen, '#8DB3DD', 0, 0, w, h);
    pen.strokeStyle = 'rgba(40,70,110,0.35)';
    pen.lineWidth = 2;
    for (const fx of [0.02, 0.98]) {
      pen.beginPath();
      pen.moveTo(w * fx, 0);
      pen.lineTo(w * fx, h);
      pen.stroke();
    }
    pen.beginPath();
    pen.moveTo(0, h * 0.06);
    pen.lineTo(w, h * 0.06);
    pen.stroke();
    for (let k = 0; k < 14; k += 1) dot(pen, '#5F7FA6', w * (0.04 + (k % 7) * 0.153), k < 7 ? h * 0.035 : h * 0.975, 3);
  };

  // The panel is cut in three cards round the opening (a beside it each way, one over it), not one card
  // with the opening cleared in its paint: a face drawn across the opening shows to a ray through it.
  const [full, tall, edge, over] = [BLUE.x * 2, ROOF - FLOOR, hx - cut.half, FLOOR + cut.high];
  const piece = (x0, x1, y0, y1) => A.card(heap, x1 - x0, y1 - y0, (pen, w, h) => {
    const k = w / (x1 - x0);
    pen.save();
    pen.beginPath();
    pen.rect(0, 0, w, h);
    pen.clip();
    pen.translate(-(x0 + BLUE.x) * k, -(ROOF - y1) * k);
    paint(pen, full * k, tall * k);
    pen.restore();
  }, { at: [(x0 + x1) / 2, (y0 + y1) / 2, AFT + 0.001], normal: [0, 0, 1], material: A.cut, ppm: 260 });
  piece(-BLUE.x, edge, FLOOR, ROOF);
  piece(hx + cut.half, BLUE.x, FLOOR, ROOF);
  piece(edge, hx + cut.half, over, ROOF);

  // The dark blue band, square at the deck, chamfered over the top (frame 39).
  const [bo, bi, top, chamfer] = [BLUE.band, half + BLUE.rim, high + 0.17, 0.2];
  const band = new THREE.Shape();
  band.moveTo(-bo, 0);
  band.lineTo(-bo, top - chamfer);
  band.lineTo(-bo + chamfer, top);
  band.lineTo(bo - chamfer, top);
  band.lineTo(bo, top - chamfer);
  band.lineTo(bo, 0);
  band.lineTo(bi, 0);
  // Round the rim's own corners.
  const [sill, bend] = [high + BLUE.rim - 0.01, 0.2];
  band.lineTo(bi, sill - bend);
  band.quadraticCurveTo(bi, sill, bi - bend, sill);
  band.lineTo(bend - bi, sill);
  band.quadraticCurveTo(-bi, sill, -bi, sill - bend);
  band.lineTo(-bi, 0);
  band.closePath();
  const blue = new THREE.Mesh(moulded(band, 0.05, 0.008, 12), m.band);
  blue.position.set(hx, FLOOR, AFT - 0.01);
  heap.add(blue);

  // The sill: a plate across the bulkhead's thickness, flush with the carpet either side.
  square(heap, half * 2, 0.03, 0.2, m.alu, hx, FLOOR - 0.015, AFT - 0.02, false);
  // The silver rim through the bulkhead, and the lobby side's blue frame round it.
  frame(heap, half * 2, high + 0.1, 0.16, BLUE.rim, 0.2, m.alu, hx, FLOOR + (high - 0.1) / 2, AFT - 0.13, 12);
  const lobby = frame(heap, half * 2 + BLUE.rim * 2, high + 0.2, 0.2, 0.09, 0.02, m.band, hx, FLOOR + (high - 0.2) / 2 + BLUE.rim, LAYOUT.lobby.z[0] - 0.035, 12);
  lobby.rotation.y = Math.PI;

  // The leaf, swung open on its starboard hinge and stowed flat against the bulkhead: its rounded
  // slab, the round viewport, latch arms, yellow grab handles, its hinge knuckles (frame 38).
  const lx = hx - half - BLUE.rim - 0.42;
  const ly = FLOOR + 0.04 + high / 2;
  const lz = AFT + 0.045;
  const leaf = new THREE.Mesh(moulded(rounded(half * 2 - 0.02, high - 0.04, 0.16), 0.05, 0.012, 10), m.light);
  leaf.position.set(lx, ly, lz);
  heap.add(leaf);
  // The rib pressed into its face a hand's width in from the edge, which stiffens it.
  const rib = new THREE.Mesh(moulded(ring([half * 2 - 0.13, high - 0.15, 0.12], [half * 2 - 0.18, high - 0.2, 0.095]), 0.009, 0.004, 6), m.light);
  rib.position.set(lx, ly, lz + 0.049);
  heap.add(rib);
  collar(heap, 0.098, 0.135, 0.02, m.dark, lx, ly + 0.25, lz + 0.05, 40);
  cyl(heap, 0.1, 0.1, 0.01, m.glass, lx, ly + 0.25, lz + 0.055, { foot: false }).rotation.x = Math.PI / 2;
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + Math.PI / 4;
    cyl(heap, 0.0125, 0.0125, 0.16, m.alu, lx + Math.sin(a) * 0.21, ly + 0.25 + Math.cos(a) * 0.21, lz + 0.064).rotation.z = -a;
    box(heap, 0.05, 0.034, 0.026, m.dark, lx + Math.sin(a) * 0.29, ly + 0.25 + Math.cos(a) * 0.29, lz + 0.062).rotation.z = -a;
  }
  for (const dy of [0.72, -0.62]) {
    pull(heap, [lx - 0.107, ly + dy, lz + 0.05], [lx + 0.107, ly + dy, lz + 0.05], [0, 0, 0.042], 0.0135, m.handle, 12);
  }
  for (const dy of [-0.6, 0, 0.6]) cyl(heap, 0.025, 0.025, 0.16, m.alu, hx - half - BLUE.rim - 0.01, ly + dy, AFT + 0.04);
  A.card(heap, 0.3, 0.08, placardFace('HATCH'), { at: [lx, ly - 0.3, lz + 0.051], normal: [0, 0, 1], ppm: 700 });

  // The placards on the panel, to port of the opening (frame 39).
  const px = (BLUE.band + BLUE.x) / 2 + hx;
  const card = (string, y, o = {}) => A.card(heap, 0.4, 0.085, placardFace(string, o), { at: [px, y, AFT + 0.004], normal: [0, 0, 1], ppm: 700 });
  card('EXIT', FLOOR + 1.74);
  card('OVHD', FLOOR + 1.62);
  card('DECK', FLOOR + 0.62);
  card('TO QTRS', FLOOR + 0.5, { arrow: true });
  A.card(heap, 0.36, 0.2, (pen, w, h) => {
    fill(pen, '#F3F3EE', 0, 0, w, h);
    fill(pen, '#C8322A', 0, 0, w, h * 0.26);
    words(pen, 'HATCH STATUS', w / 2, h * 0.14, h * 0.17, '#F3F3EE', { align: 'center', width: w * 0.9 });
    for (let k = 0; k < 3; k += 1) words(pen, ['PRESS EQ  OK', 'LATCH  OPEN', 'SEAL  CHECKED'][k], w * 0.08, h * (0.42 + k * 0.2), h * 0.13, '#1D2024', { width: w * 0.86 });
  }, { at: [px, FLOOR + 1.25, AFT + 0.004], normal: [0, 0, 1], ppm: 700 });
  cyl(heap, 0.05, 0.05, 0.03, m.black, px, FLOOR + 0.95, AFT + 0.015).rotation.x = Math.PI / 2;
  cyl(heap, 0.018, 0.018, 0.05, m.alu, px, FLOOR + 0.95, AFT + 0.035).rotation.x = Math.PI / 2;
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const zone = zones.bay;
  const m = materials();
  const A = atlas();
  const heap = new THREE.Group();
  const own = { screens: [], stock: [], used: 0, blink: m.blink };
  room(heap, A, m);
  for (const s of [1, -1]) rack(side(heap, s, (R.z[0] + R.z[1]) / 2), A, m, s, own);
  for (const [i, { s, z }] of LAYOUT.stations.entries()) station(side(heap, s, z), A, m, i, own);
  tube(heap, m, own);
  ladder(heap, A, m);
  bulkhead(heap, A, m);
  aftHatch(heap, A, m);
  A.finish();
  settle(zone, heap);
  own.held = own.screens.map((screen) => twinScreen(screen));
  own.screen = own.screens[0];
  for (const at of LAYOUT.lamps.bay) lamp(zone, at, LAMPS.strip, { power: 5, distance: 7, lens: false });
  return own;
}

export const controls = [
  { id: 'trident-ladder-up', part: 'trident-ladder-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the dome', to: CLIMBS.up },
  ...STATIONS.map((seat, i) => ({ id: `trident-station-${i ? 'starboard' : 'port'}`, part: `trident-station-${i ? 'starboard' : 'port'}`, kind: 'seat', act: 'sit', label: 'Operator station: sit', seat: { eye: seat.eye, look: seat.look, stand: seat.stand } })),
  {
    id: 'trident-tube',
    part: 'trident-tube',
    kind: 'tube',
    label: 'Launch tube: drop a sonde',
    tip: (own) => `Launch tube: drop a sonde (${STOCK - (own?.used ?? 0)} in the rack)`,
    seconds: 2.6,
    move: (p, own, state) => launch(p, own, state),
  },
];

// The screens retaken at RATE, all on the same frames, so one picture serves the three; the racks'
// lamps blink.
export function idle(t, own) {
  if (!own?.screens) return;
  own.screens.forEach((screen, i) => holdScreen(screen, own.held?.[i], t, RATE));
  own.blink?.color.set(Math.floor(t * 1.4) % 2 ? LAMPS.amber : '#5A4310');
}

export function cockpit() {
  return {};
}
