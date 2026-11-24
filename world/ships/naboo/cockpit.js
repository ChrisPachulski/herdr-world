// The cockpit, and the lift that carries the owner up to it from the main hold, as The Phantom Menace
// shows them (frames 18 to 26 and 32 of refs/naboo; design.md, "Cockpit and lift").
//
// The lift's car is the lit white cylindrical closet in the hold's forward wall to port of the ramp's
// well (32): a white-lit cylinder with a round lamp in its ceiling, entered through the round-headed
// doorway the hold builds, its door leaf curved like its wall and sliding round inside it. It rises
// CAB_FLOOR to the cockpit's deck and there opens forward through the big round-headed arch in the
// cockpit's back wall, so the arch shows the car's white-lit inside behind the pilots (18, 19, 20).
//
// The cockpit is lit deep red (18 to 23): a red wash on the back wall and the ceiling, a low red fill,
// and white only from the slot lamps on the starboard wall, the car beyond the arch and the day
// through the panes. Its walls are smooth white bulkheads curving over into the ceiling, crossed by
// broad white ribs. Ahead, six tall narrow panes slant up and back overhead between broad white
// frames ruled with panel lines, a light strip at their foot (24, 25); under them the dash carries a
// row of orange-lit round and oval displays (25), and before the pilot the round orange-ringed scope
// with its cyan line art, which also lists the space's sessions, green keys in white panels beside it
// (26). The two forward seats are black, padded and high-backed with harness straps (18, 23), between
// big white rounded console housings (18, 22); the pilot holds a half-round yoke (23); the two
// hyperdrive levers stand on the centre console between the seats. Behind them a side station each
// side, a white console with a black seat of its own (22). On the starboard wall a fan of white slot
// lamps under a round orange gauge (18, 21); on the back wall, beside the arch, its curved leaf slid
// aside with two slanted windows in it, and to starboard the deep red alcove under its stepped soffit,
// its instrument counter over white drawers, small red and white lamps round it (18, 19, 20).
//
// The car is built twice, once in the hold's zone and once in the cockpit's, and both are moved
// together: a climb keeps the zone it set off in until it arrives, so the owner rides up in the
// hold's car and steps out of the cockpit's. Its inside is drawn already lit, unlit by the lamps of
// either zone, so the two cars look the same wherever they are drawn.
//
// Everything is in the room's coordinates (plan.js): the main deck at y = 0, the cockpit's floor at
// CAB_FLOOR, +x port, +z the nose.
import { THREE, std, basic, canvasTex, sign, text, fitFont } from '../../../storyboard/rig.js';
import { SECONDS as JUMP, shine } from '../falcon/lightspeed.js';
import { COCKPIT, HOLD, HELM, CAB_FLOOR } from './plan.js';
import { bin, block, quad, rod, cube, mesh, hitBox, seatBlocks, surfaces, fabric, painted, unit, soften, roundHead, GLOWS, TONE, FACE, STATE, WORD, EMPTY, ranked, sessionKey, blink } from './kit.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const FLOOR = CAB_FLOOR;
const rect = (at, half, extra = {}) => ({ kind: 'rect', at, half, ...extra });
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const lerp = (a, b, k) => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const spread = (from, to, count) => Array.from({ length: count }, (_, i) => from + ((to - from) * i) / (count - 1));
const UP = [0, 1, 0];

///////////////
// Measurements
///////////////

// The lift car: its middle over the deck, its outer and inner radius, the half width and height of
// its two doorways (aft onto the hold, forward onto the cockpit), how tall it is inside and out. Each
// doorway has one leaf curved like the wall, riding round just inside the car's wall, so an open leaf
// stands in view beside the doorway as the film's does (18, 32): `fore` and `aft` are the radii the
// two leaves ride at, `swing` how far round each slides to open, the aft one to port and the forward
// one to starboard. The shaft
// round the car, from a pit under the main deck to over the car at the cockpit, kept just inside the
// hold's forward wall and the cockpit's back wall so it never stands proud of either.
const CAR = { x: HOLD.closet.at[0], z: HOLD.closet.at[1], r: HOLD.closet.r, inner: HOLD.closet.r - 0.06, door: 0.45, high: 2.25, tall: 2.4, top: 2.5 };
const LEAF = { fore: 0.645, aft: 0.65, swing: 92 * DEG, over: 2 * DEG };
const SHAFT = { half: 0.74, low: -0.3, high: FLOOR + 2.6 };
const CALL = [3.1, 1.2, 6.15];                      // the call panel in the hold, on its forward wall to port of the closet
const PART = 0.7;                                   // seconds the far leaf takes to open
const SHUT = 0.6;                                   // and the near one to close once the owner is in
const TRIP = 3.0;                                   // seconds the ride takes, the climb's own
const RIDE = TRIP + PART;                           // seconds the lift's controls move for

// The cockpit: its back wall, its half width along z (flared aft round the arch, narrowing toward
// the panes), the height its walls turn into the curved ceiling and the ceiling's crown. The panes
// lie in one plane raked back RAKE from the sill, so the room's front, wherever a wall or the ceiling
// meets it, is at windZ of its height; under the sill the front is upright at SILL.z.
const AFT = COCKPIT.aft;
const WIDTH = [[AFT, 3.1], [9.4, 2.6], [10.6, 2.6], [COCKPIT.fore, 1.95]];
const SHOULDER = FLOOR + 1.75;
const CROWN = FLOOR + 3.0;
const SILL = { y: FLOOR + 0.95, z: 13.2 };
const RAKE = Math.tan(48 * DEG);
const SLANT = Math.sin(48 * DEG);
const windZ = (y) => SILL.z - (y - SILL.y) / RAKE;
const endZ = (y) => (y > SILL.y ? windZ(y) : SILL.z);
const IN = unit([0, -1 / RAKE, -1]);                // the panes' plane, its face toward the room
function halfAt(z) {
  if (z <= WIDTH[0][0]) return WIDTH[0][1];
  for (let i = 1; i < WIDTH.length; i += 1) {
    const [[z0, h0], [z1, h1]] = [WIDTH[i - 1], WIDTH[i]];
    if (z <= z1) return h0 + ((h1 - h0) * (z - z0)) / (z1 - z0);
  }
  return WIDTH.at(-1)[1];
}

// The room's section, [share of the half width, height], from the port foot of the wall up over the
// crown to the starboard foot: upright walls to the shoulder, then a half ellipse over the top.
const VAULT = 20;
const ARC = Array.from({ length: VAULT + 1 }, (_, k) => {
  const a = (Math.PI * k) / VAULT;
  return [Math.cos(a), SHOULDER + (CROWN - SHOULDER) * Math.sin(a)];
});
const PROFILE = [[1, FLOOR], [1, SILL.y], ...ARC, [-1, SILL.y], [-1, FLOOR]];
const onSection = ([cx, y], z) => [cx * halfAt(z), y, z];

// How far out the wall is at z and height y, and its face toward the room there.
function wallX(z, y) {
  const h = halfAt(z);
  if (y <= SHOULDER) return h;
  const k = clamp((y - SHOULDER) / (CROWN - SHOULDER));
  return h * Math.sqrt(1 - k * k);
}
function wallIn(side, z, y) {
  if (y <= SHOULDER) return [-side, 0, 0];
  const h = halfAt(z);
  const R = CROWN - SHOULDER;
  return scale(unit([(side * wallX(z, y)) / (h * h), (y - SHOULDER) / (R * R), 0]), -1);
}

// The windscreen's face, in the plane of the panes as [x, y]: its edge where the walls and the
// ceiling meet it, closed along the sill. How high that edge is over x.
const FACE_EDGE = PROFILE.filter(([, y]) => y >= SILL.y).map(([cx, y]) => [cx * halfAt(endZ(y)), y]);
function edgeY(x) {
  let best = SILL.y;
  for (let i = 0; i < FACE_EDGE.length - 1; i += 1) {
    const [[x0, y0], [x1, y1]] = [FACE_EDGE[i], FACE_EDGE[i + 1]];
    if ((x - x0) * (x - x1) > 0 || x0 === x1) continue;
    best = Math.max(best, y0 + ((y1 - y0) * (x - x0)) / (x1 - x0));
  }
  return best;
}
const windAt = (x, y, lift = 0) => add([x, y, windZ(y)], scale(IN, lift));

// The six panes, tall and narrow between broad frames, from just over the sill (a light strip at
// their foot) up to a hand under the face's edge.
const PANE = { wide: 0.36, bar: 0.22, low: SILL.y + 0.07, head: 0.1, proud: 0.035 };
const PANES = Array.from({ length: COCKPIT.panes }, (_, i) => {
  const left = -(COCKPIT.panes * PANE.wide + (COCKPIT.panes - 1) * PANE.bar) / 2 + i * (PANE.wide + PANE.bar);
  const x = [left, left + PANE.wide];
  return { x, top: Math.min(edgeY(x[0]), edgeY(x[1])) - PANE.head };
});

// The dash under the panes: its deck slopes down from the coaming under the sill toward the seats.
// `deckAt(x, t)` is on the deck's top, t from its front edge (0) to the coaming (1).
const DECK = { front: [FLOOR + 0.74, 12.15], back: [FLOOR + 0.92, 13.15], thick: 0.08 };
const DECK_N = unit([0, DECK.back[1] - DECK.front[1], -(DECK.back[0] - DECK.front[0])]);
const deckAt = (x, t, lift = 0) => add([x, DECK.front[0] + (DECK.back[0] - DECK.front[0]) * t, DECK.front[1] + (DECK.back[1] - DECK.front[1]) * t], scale(DECK_N, DECK.thick / 2 + lift));
const DECK_ALONG = unit([0, DECK.back[0] - DECK.front[0], DECK.back[1] - DECK.front[1]]);

// The big round-headed arch in the back wall (COCKPIT.arch), its broad white frame, and how deep its
// reveal runs back to the car.
const ARCH = { ...COCKPIT.arch, frame: 0.24, proud: 0.1, back: 7.25 };

// The red-lit alcove in the back wall to starboard of the arch (18, 19, 20): open from its counter
// up to a top that falls toward the arch under the stepped soffit, `deep` back into the wall.
const ALCOVE = { x: [-2.6, -0.62], low: FLOOR + 0.86, high: [FLOOR + 2.3, FLOOR + 1.95], deep: 0.55 };
const alcoveTop = (x) => ALCOVE.high[0] + ((ALCOVE.high[1] - ALCOVE.high[0]) * (x - ALCOVE.x[0])) / (ALCOVE.x[1] - ALCOVE.x[0]);

// The arch's curved leaf, slid aside and standing beside it on the back wall (19): round-headed,
// bowed toward the room, two slanted windows in it.
const DOOR = { x: 0.22, half: 0.5, high: 2.3, off: 0.04, bow: 0.07 };

// The seats: the seated eye's [x, z] and how high it is over the floor.
const SEATED = HELM.eye[1] - FLOOR;
const SEATS = [
  { at: COCKPIT.pilot, name: 'naboo-pilot-seat' },
  { at: COCKPIT.copilot, name: 'naboo-copilot-seat' },
];

// The console between the seats, running forward to the dash, and the hyperdrive levers on it:
// leaning back toward the pilot at rest, pushed forward to the stop for the jump. The press gives a
// third of the throw; the rest runs over `swing` seconds as the jump begins.
const PED = { at: [COCKPIT.levers[0], 11.5], half: [0.19, 0.65], top: FLOOR + 0.72 };
const LEVER = { rest: -0.4, thrown: 0.55, give: 1 / 3, swing: 0.9, at: [COCKPIT.levers[0], PED.top + 0.02, COCKPIT.levers[1]] };

// The pilot's half-round yoke on its column out of the dash, and the scope beyond it.
const YOKE = { at: [COCKPIT.pilot[0], FLOOR + 0.72, 11.62], r: 0.26, tube: 0.036 };
const SCOPE = { x: 0.9, t: 0.3, r: 0.2, rim: 0.255, raise: 0.11, lean: 0.35 };

// The big white housings either side of the forward seats, outboard of them.
const HOUSING = { x: 1.45, z: [10.8, 12.4], wide: 0.6, high: 0.92 };

///////////////
// The plan
///////////////

export const AREAS = [
  {
    id: 'lift',
    name: 'The lift',
    zone: 'hold',
    budget: 3000,
    lights: 0,
    spawn: { at: [CAR.x, 0, CAR.z], facing: Math.PI },
    shapes: [
      // The car's floor at the main deck, and its sill through the doorway out over the hold's deck.
      { kind: 'circle', at: [CAR.x, CAR.z], r: 0.45, y: 0 },
      rect([CAR.x, CAR.z - CAR.r - 0.03], [0.3, 0.36], { y: 0 }),
    ],
    anchors: {
      car: { at: [CAR.x, 0, CAR.z], facing: Math.PI },
    },
  },
  {
    id: 'cockpit',
    name: 'Cockpit',
    zone: 'cockpit',
    budget: 29000,
    lights: 4,
    spawn: { at: [1.5, FLOOR, 8.2], facing: Math.PI },
    shapes: [
      // The car's floor at the cockpit's deck and the way out of it through the arch, as wide as
      // the car's doorway less a hand each side; the deck between the side stations, kept 0.3 off
      // the back wall (its leaf, the arch's frame and the alcove's counter stand proud of it) and
      // off the side walls; the narrower deck forward between the housings, round the seats and
      // the centre console.
      { kind: 'circle', at: [CAR.x, CAR.z], r: 0.45, y: FLOOR },
      rect([CAR.x, 7.675], [0.25, 0.375], { y: FLOOR }),
      rect([0, 9.0], [2.35, 1.0], { y: FLOOR }),
      rect([0, 10.6], [1.1, 0.7], { y: FLOOR }),
    ],
    blocks: [
      ...SEATS.flatMap((seat) => seatBlocks(seat.at, 0.6, -1)),
      ...SEATS.flatMap(({ at: [x, z] }) => [-1, 1].map((s) => rect([x + s * 0.07, z], [0.05, 0.05]))),   // the gap round each seated eye closed to a sliver 4 cm across, off the seat's column
      rect(PED.at, PED.half),
      ...COCKPIT.stations.map(([x, z]) => rect([x + Math.sign(x) * 0.17, z], [0.47, 0.65])),
      ...COCKPIT.stations.map(([x, z]) => ({ at: [x - Math.sign(x) * 0.62, z], r: 0.44 })),
    ],
    anchors: {
      helm: { at: HELM.stand, facing: Math.PI },
      car: { at: [CAR.x, FLOOR, AFT - 0.3], facing: 0 },
      navigator: { at: [1.0, FLOOR, 9.2], facing: -Math.PI / 2 },
    },
  },
];
export const DOORWAYS = [];

///////////////
// Pieces
///////////////

// A strip of quads between two rows of points, each facing `facing(i)`.
function ribbon(into, a, b, facing, uvs = null) {
  for (let i = 0; i < a.length - 1; i += 1) quad(into, [a[i], a[i + 1], b[i + 1], b[i]], facing(i), uvs ? uvs(i) : undefined);
}

// A surface through rows of points, rows[j][i], shaded smooth: each corner's normal is worked out
// from its neighbours and turned toward `toward(point)`.
function sheet(into, rows, toward) {
  const at = (j, i) => rows[Math.min(rows.length - 1, Math.max(0, j))][Math.min(rows[0].length - 1, Math.max(0, i))];
  const normal = (j, i) => {
    const n = unit(cross(sub(at(j, i + 1), at(j, i - 1)), sub(at(j + 1, i), at(j - 1, i))));
    return dot(n, toward(at(j, i))) >= 0 ? n : scale(n, -1);
  };
  for (let j = 0; j < rows.length - 1; j += 1) {
    for (let i = 0; i < rows[0].length - 1; i += 1) {
      const corners = [at(j, i), at(j, i + 1), at(j + 1, i + 1), at(j + 1, i)];
      const normals = [normal(j, i), normal(j, i + 1), normal(j + 1, i + 1), normal(j + 1, i)];
      quad(into, corners, add(add(normals[0], normals[1]), add(normals[2], normals[3])), undefined, normals);
    }
  }
}

// A flat piece through an outline with holes, both as [u, v] in its own plane; `place(u, v)` sets
// each corner in the room, `uv([u, v])` its picture's coordinates.
function flat(into, outline, holes, place, facing, uv = (p) => p) {
  const contour = outline.map(([u, v]) => new THREE.Vector2(u, v));
  const cut = holes.map((hole) => hole.map(([u, v]) => new THREE.Vector2(u, v)));
  const tris = THREE.ShapeUtils.triangulateShape(contour, cut);
  const all = [...contour, ...cut.flat()];
  for (const tri of tris) {
    const corners = tri.map((i) => place(all[i].x, all[i].y));
    const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
    for (const k of dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1]) {
      into.position.push(...corners[k]);
      into.normal.push(...facing);
      into.uv.push(...uv([all[tri[k]].x, all[tri[k]].y]));
    }
  }
}

// A padded piece: a rounded slab w by h, d thick, about `c`, laid on the axes given (across, up,
// and the way its face looks), its edges rolled.
function padded(into, c, axes, w, h, d, r) {
  const shape = new THREE.Shape();
  const [x0, y0, x1, y1] = [-w / 2, -h / 2, w / 2, h / 2];
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x1 - r, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r);
  shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0 + r, y1);
  shape.quadraticCurveTo(x0, y1, x0, y1 - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);
  const bevel = Math.min(r, d / 2) * 0.8;
  let geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, d - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 2, curveSegments: 4 });
  if (geometry.index) geometry = geometry.toNonIndexed();
  soften(geometry);
  const [u, v, n] = axes.map(unit);
  const p = geometry.attributes.position.array;
  const q = geometry.attributes.normal.array;
  const middle = Math.max(0.001, d - 2 * bevel) / 2;
  // Laid on axes turning the other way round, each triangle's corners are taken in the other
  // order, so its face still looks out of the slab.
  const order = dot(cross(u, v), n) >= 0 ? [0, 1, 2] : [0, 2, 1];
  for (let t = 0; t < p.length; t += 9) {
    for (const k of order) {
      const i = t + k * 3;
      into.position.push(...[0, 1, 2].map((j) => c[j] + p[i] * u[j] + p[i + 1] * v[j] + (p[i + 2] - middle) * n[j]));
      into.normal.push(...[0, 1, 2].map((j) => q[i] * u[j] + q[i + 1] * v[j] + q[i + 2] * n[j]));
      into.uv.push(0, 0);
    }
  }
  geometry.dispose();
}

// A flat ring from r0 to r1 about `c`, looking along `n`; and a whole disc, its picture from `uvAt`.
function frame3(n) {
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  return [side, cross(n, side)];
}
function ring(into, c, normal, r0, r1, sides = 24) {
  const n = unit(normal);
  const [s, u] = frame3(n);
  const at = (t, r) => add(c, add(scale(s, Math.cos(t) * r), scale(u, Math.sin(t) * r)));
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * TAU);
    quad(into, [at(a, r0), at(a, r1), at(b, r1), at(b, r0)], n);
  }
}
function disc(into, c, across, up, rx, ry, sides, uvAt) {
  const n = unit(cross(across, up));
  const at = (t) => add(c, add(scale(across, Math.cos(t) * rx), scale(up, Math.sin(t) * ry)));
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * TAU);
    const corners = [[c, uvAt(0.5, 0.5)], [at(a), uvAt(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a))], [at(b), uvAt(0.5 + 0.5 * Math.cos(b), 0.5 + 0.5 * Math.sin(b))]];
    const face = unit(cross(sub(corners[1][0], c), sub(corners[2][0], c)));
    for (const [p, uv] of dot(face, n) >= 0 ? corners : [corners[0], corners[2], corners[1]]) {
      into.position.push(...p);
      into.normal.push(...n);
      into.uv.push(...uv);
    }
  }
}

///////////////
// Painted already lit
///////////////

// The car is lit by its own lamp and nothing else, so its faces are painted as they look under it:
// brighter up toward the lamp in the ceiling, falling off toward the floor and the edges.
function lamplight(pen, w, h, strength = 0.22) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
  fall.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  fall.addColorStop(1, `rgba(70, 78, 86, ${strength})`);
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
}

// The closet's wall inside (32): white upright panels, each with a moulded inset above and below a
// rail at hand height.
function carWall(pen, w, h) {
  pen.fillStyle = '#EEF0F0';
  pen.fillRect(0, 0, w, h);
  const panels = 4;
  for (let i = 0; i < panels; i += 1) {
    const x = (w / panels) * i;
    pen.fillStyle = 'rgba(120, 128, 136, 0.45)';
    pen.fillRect(x, 0, Math.max(1, w * 0.008), h);
    for (const [y0, y1] of [[0.07, 0.52], [0.6, 0.92]]) {
      pen.strokeStyle = 'rgba(150, 158, 166, 0.55)';
      pen.lineWidth = Math.max(1, w * 0.008);
      pen.strokeRect(x + w * 0.04, h * y0, w / panels - w * 0.08, h * (y1 - y0));
      pen.fillStyle = 'rgba(255, 255, 255, 0.5)';
      pen.fillRect(x + w * 0.04, h * y1, w / panels - w * 0.08, 2);
    }
  }
  pen.fillStyle = 'rgba(150, 158, 166, 0.6)';
  pen.fillRect(0, h * 0.555, w, h * 0.012);
  lamplight(pen, w, h);
}

// A leaf's face: white, a seam and a long moulded inset.
function carLeaf(pen, w, h) {
  pen.fillStyle = '#EDEFEF';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(140, 148, 156, 0.6)';
  pen.lineWidth = Math.max(1, w * 0.02);
  pen.strokeRect(w * 0.18, h * 0.08, w * 0.64, h * 0.4);
  pen.strokeRect(w * 0.18, h * 0.56, w * 0.64, h * 0.34);
  pen.fillStyle = 'rgba(110, 118, 126, 0.55)';
  pen.fillRect(w * 0.97, 0, w * 0.03, h);
  lamplight(pen, w, h);
}

// The car's outside, as the lamp through its doors and the hold's light leave it: plain white.
function carOuter(pen, w, h) {
  pen.fillStyle = '#E4E6E6';
  pen.fillRect(0, 0, w, h);
  lamplight(pen, w, h, 0.3);
}

// The ceiling: pale, the big round lamp in its middle with the dark notch the film's has (18).
function carCeiling(pen, w, h) {
  pen.fillStyle = '#DADDDE';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B8BDC1';
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.4, 0, TAU);
  pen.fill();
  const lamp = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.36);
  lamp.addColorStop(0, '#FFFFFF');
  lamp.addColorStop(0.85, '#F4F8FF');
  lamp.addColorStop(1, '#DCE4EC');
  pen.fillStyle = lamp;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.36, 0, TAU);
  pen.fill();
  pen.fillStyle = '#8C9298';
  pen.beginPath();
  pen.moveTo(w / 2, h / 2);
  pen.arc(w / 2, h / 2, w * 0.36, -0.35, 0.35);
  pen.closePath();
  pen.fill();
}

// The floor: pale grey, a ring inlaid round the middle, darker toward the wall.
function carFloor(pen, w, h) {
  pen.fillStyle = '#C6CACD';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#EEF0F1';
  pen.lineWidth = Math.max(2, w * 0.02);
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.3, 0, TAU);
  pen.stroke();
  const edge = pen.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.6);
  edge.addColorStop(0, 'rgba(50, 54, 60, 0)');
  edge.addColorStop(1, 'rgba(50, 54, 60, 0.4)');
  pen.fillStyle = edge;
  pen.fillRect(0, 0, w, h);
}

// An orange-lit display (25): a warm glow, a fine grid, a schematic in dark line, small blocks of
// colour, and the darker rim of its oval.
const DARK_LINE = 'rgba(92, 26, 4, 0.85)';
function orange(kind) {
  return (pen, w, h) => {
    const glow = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.6);
    glow.addColorStop(0, '#FFB872');
    glow.addColorStop(0.7, '#FF8A2A');
    glow.addColorStop(1, '#D9581A');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(140, 50, 10, 0.3)';
    pen.lineWidth = 1;
    for (let i = 1; i < 12; i += 1) {
      pen.beginPath();
      pen.moveTo((w * i) / 12, 0);
      pen.lineTo((w * i) / 12, h);
      pen.moveTo(0, (h * i) / 6);
      pen.lineTo(w, (h * i) / 6);
      pen.stroke();
    }
    pen.strokeStyle = DARK_LINE;
    pen.lineWidth = Math.max(2, h * 0.025);
    if (kind === 'ship') {
      // The ship from above: the needle, the wings and the two pods.
      const [cx, cy, l] = [w * 0.5, h * 0.5, w * 0.36];
      pen.beginPath();
      pen.moveTo(cx - l, cy);
      pen.lineTo(cx + l * 0.35, cy - h * 0.12);
      pen.lineTo(cx + l * 0.7, cy);
      pen.lineTo(cx + l * 0.35, cy + h * 0.12);
      pen.closePath();
      pen.stroke();
      for (const s of [-1, 1]) {
        pen.beginPath();
        pen.ellipse(cx + l * 0.45, cy + s * h * 0.3, l * 0.3, h * 0.07, 0, 0, TAU);
        pen.stroke();
        pen.beginPath();
        pen.moveTo(cx + l * 0.1, cy + s * h * 0.1);
        pen.lineTo(cx + l * 0.35, cy + s * h * 0.25);
        pen.stroke();
      }
    } else if (kind === 'graph') {
      for (const [k, a] of [[0.35, 0.18], [0.6, 0.12]]) {
        pen.beginPath();
        for (let i = 0; i <= 30; i += 1) pen.lineTo(w * (0.12 + i * 0.025), h * (k + Math.sin(i * 0.45 + k * 7) * a));
        pen.stroke();
      }
    } else if (kind === 'radar') {
      for (const k of [0.38, 0.26, 0.14]) {
        pen.beginPath();
        pen.arc(w / 2, h / 2, w * k, 0, TAU);
        pen.stroke();
      }
      pen.beginPath();
      pen.moveTo(w * 0.1, h / 2);
      pen.lineTo(w * 0.9, h / 2);
      pen.moveTo(w / 2, h * 0.1);
      pen.lineTo(w / 2, h * 0.9);
      pen.stroke();
    } else {
      for (let i = 0; i < 6; i += 1) {
        pen.fillStyle = DARK_LINE;
        pen.fillRect(w * (0.2 + i * 0.1), h * (0.75 - 0.08 * ((i * 3) % 5)), w * 0.06, h * (0.08 * ((i * 3) % 5) + 0.05));
      }
    }
    for (const [x, y, colour] of [[0.18, 0.3, '#3FD7E8'], [0.78, 0.62, '#4FE07A'], [0.7, 0.28, '#3FD7E8']]) {
      pen.fillStyle = colour;
      pen.fillRect(w * x, h * y, w * 0.07, h * 0.1);
    }
    pen.strokeStyle = '#7A2A08';
    pen.lineWidth = Math.max(3, h * 0.05);
    pen.beginPath();
    pen.ellipse(w / 2, h / 2, w / 2 - pen.lineWidth / 2, h / 2 - pen.lineWidth / 2, 0, 0, TAU);
    pen.stroke();
  };
}

// The round orange gauge on the starboard wall (18, 21): rings of red, orange and yellow round a
// bright middle, ticks round its rim.
function gauge(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w / 2];
  for (const [k, colour] of [[1, '#3A1410'], [0.9, '#C8361E'], [0.72, '#FF8A2A'], [0.52, '#FFC24A'], [0.3, '#FFE9A8'], [0.12, '#C8361E']]) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = '#3A1410';
  pen.lineWidth = Math.max(2, w * 0.02);
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * TAU;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.74, cy + Math.sin(a) * r * 0.74);
    pen.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86);
    pen.stroke();
  }
}

// The grille on the instrument shelf (19): rows of round ports, each crossed.
function grille(pen, w, h) {
  pen.fillStyle = '#2A2C30';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#B9BDC2';
  pen.lineWidth = Math.max(2, h * 0.04);
  const r = h * 0.3;
  for (let i = 0; i < 3; i += 1) {
    const cx = w * (0.2 + i * 0.3);
    pen.beginPath();
    pen.arc(cx, h / 2, r, 0, TAU);
    pen.moveTo(cx - r * 0.7, h / 2 - r * 0.7);
    pen.lineTo(cx + r * 0.7, h / 2 + r * 0.7);
    pen.moveTo(cx + r * 0.7, h / 2 - r * 0.7);
    pen.lineTo(cx - r * 0.7, h / 2 + r * 0.7);
    pen.stroke();
  }
}

// The small screens on the shelf: dark, with red and green readings.
function readings(pen, w, h) {
  pen.fillStyle = '#0E1114';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i += 1) {
    pen.fillStyle = i % 2 ? '#FF4436' : '#5BEA7A';
    pen.fillRect(w * (0.1 + i * 0.17), h * (0.25 + (i % 3) * 0.18), w * 0.1, h * 0.12);
  }
  pen.strokeStyle = '#5BEA7A';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let i = 0; i <= 20; i += 1) pen.lineTo(w * (0.05 + i * 0.045), h * (0.82 - 0.1 * Math.abs(Math.sin(i * 0.9))));
  pen.stroke();
}

// One metre of the windscreen's frames (24, 25): white, ruled with fine panel lines, small fittings.
function framePanel(pen, w, h) {
  pen.fillStyle = '#E2E1DC';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(96, 100, 108, 0.65)';
  pen.lineWidth = Math.max(1.5, w * 0.006);
  pen.beginPath();
  for (const [x0, y0, x1, y1] of [[0.12, 0, 0.12, 0.62], [0.12, 0.62, 0.3, 0.8], [0.3, 0.8, 0.3, 1], [0.62, 0, 0.62, 0.35], [0.62, 0.35, 0.82, 0.5], [0.82, 0.5, 0.82, 1], [0, 0.42, 0.12, 0.42], [0.62, 0.72, 0.82, 0.72]]) {
    pen.moveTo(x0 * w, y0 * h);
    pen.lineTo(x1 * w, y1 * h);
  }
  pen.stroke();
  for (const [x, y, iw, ih] of [[0.36, 0.14, 0.14, 0.08], [0.4, 0.5, 0.06, 0.16], [0.88, 0.2, 0.07, 0.05]]) {
    pen.fillStyle = 'rgba(80, 84, 92, 0.5)';
    pen.fillRect(x * w, y * h, iw * w, ih * h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.6)';
    pen.fillRect(x * w, (y + ih) * h, iw * w, 1.5);
  }
}

// The lit word over the navigator's rotary.
function readout(pen, w, h) {
  pen.fillStyle = '#0B1A14';
  pen.fillRect(0, 0, w, h);
  text(pen, 'HOME', w / 2, h * 0.74, { font: fitFont(pen, 'HOME', w * 0.84, Math.round(h * 0.7), FACE, 700, 2), color: '#9CFFB8', align: 'center', track: '2px' });
}

// One picture holds everything drawn already lit: the car, the displays, the gauge, the shelf's
// fittings and the colours of the lit keys, so all of it draws as a few meshes. Where each part lies
// on it, [x, y, w, h] in its pixels.
const ATLAS = 1024;
const AT = {
  wall: [0, 0, 256, 512],
  leaf: [256, 0, 128, 512],
  ceiling: [384, 0, 256, 256],
  floor: [640, 0, 256, 256],
  outer: [384, 264, 256, 248],
  ovalShip: [0, 520, 256, 128],
  ovalGraph: [256, 520, 320, 144],
  ovalBars: [576, 520, 256, 128],
  radar: [832, 520, 160, 160],
  gauge: [0, 680, 160, 160],
  grille: [160, 680, 192, 96],
  readings: [352, 680, 192, 96],
};
// The red of the wash, deeper than the pink a white wall takes from the fill (18, 20), and the pale
// day through the panes that keeps the consoles before them white (18, 21, 25).
const WASH = '#B80A14';
const DARK_METAL = new THREE.MeshStandardMaterial({ color: '#2A2D32', roughness: 0.35, metalness: 0.7 });
const DAY = '#F6F0EC';
const SOLID = { white: '#ECEEEE', dark: '#2A2D31', green: GLOWS.green, red: GLOWS.red, amber: '#FFB627', glow: '#F4F6FF', pink: '#FF6A88' };
Object.keys(SOLID).forEach((key, i) => {
  AT[key] = [896 + (i % 4) * 32, 264 + Math.floor(i / 4) * 32, 28, 28];
});

function atlas(pen) {
  const paint = (key, draw) => {
    const [x, y, w, h] = AT[key];
    pen.save();
    pen.translate(x, y);
    pen.beginPath();
    pen.rect(0, 0, w, h);
    pen.clip();
    draw(pen, w, h);
    pen.restore();
  };
  for (const [key, colour] of Object.entries(SOLID)) {
    paint(key, (p, w, h) => {
      p.fillStyle = colour;
      p.fillRect(0, 0, w, h);
    });
  }
  for (const [key, draw] of [['wall', carWall], ['leaf', carLeaf], ['ceiling', carCeiling], ['floor', carFloor], ['outer', carOuter], ['ovalShip', orange('ship')], ['ovalGraph', orange('graph')], ['ovalBars', orange('bars')], ['radar', orange('radar')], ['gauge', gauge], ['grille', grille], ['readings', readings]]) paint(key, draw);
}

// The uv of a point of one part of the atlas, u across and v up it; of the four corners of a quad
// laid over [u0, v0, u1, v1] of it, in the order quad() takes them.
const uvOf = (key, u, v) => {
  const [x, y, w, h] = AT[key];
  return [(x + u * w) / ATLAS, 1 - (y + (1 - v) * h) / ATLAS];
};
const uvRect = (key, [u0, v0, u1, v1] = [0, 0, 1, 1]) => [uvOf(key, u0, v0), uvOf(key, u1, v0), uvOf(key, u1, v1), uvOf(key, u0, v1)];

// Every corner put in `into` since `from` takes the middle of a plain part: one solid colour.
function solid(into, from, key) {
  const [u, v] = uvOf(key, 0.5, 0.5);
  for (let i = from; i < into.uv.length; i += 2) {
    into.uv[i] = u;
    into.uv[i + 1] = v;
  }
}

// A flat picture of the atlas, w by h, about `c`, `across` its way right as it is read.
function picture(into, key, c, across, up, w, h) {
  const at = (i, j) => add(c, add(scale(across, (i * w) / 2), scale(up, (j * h) / 2)));
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(across, up), uvRect(key));
}

let made = null;
function own() {
  if (made) return made;
  // The frames between the panes catch the day through them, so they glow a little of their own and
  // read pale and ruled against the glass (24, 25), not as dark bars in the room's red.
  const frame = painted(framePanel, [256, 256], { rough: 0.45, metal: 0.05 });
  frame.emissive = new THREE.Color('#8A8784');
  frame.emissiveMap = frame.map;
  frame.emissiveIntensity = 0.55;
  // The alcove in the back wall is the reddest place aboard (18, 20): pale, and glowing red of its own
  // so it stays red however far the room's lamps reach into it.
  const alcove = std('#D8D0CC', { rough: 0.6, metal: 0.02 });
  alcove.emissive = new THREE.Color('#8E0C14');
  alcove.emissiveIntensity = 0.7;
  made = {
    seat: std('#2C2D32', { rough: 0.36, metal: 0.18, flat: false }),
    atlas: new THREE.MeshBasicMaterial({ map: canvasTex(ATLAS, ATLAS, atlas), toneMapped: false, fog: false }),
    shaft: basic('#2A2E33', { fog: false, side: THREE.DoubleSide }),
    frame,
    strip: basic('#B8F2F4', { fog: false }),
    tell: basic('#FFB627', { fog: false }),
    alcove,
    pane: basic('#A9A2A6', { fog: false }),
  };
  return made;
}

///////////////
// The pilot's scope, and the sessions on it
///////////////

const PHASE = { docked: 'DOCKED', lift: 'LIFTING OFF', jump: 'HYPERSPACE', drop: 'REALSPACE', land: 'LANDING', orbit: 'IN ORBIT' };
const ORANGE = '#FF8A2A';
const CYAN = '#6FF0FF';

// The round scope (26): a dark face in an orange ring with tick marks round it, a cyan wire-frame of
// a ship in its upper part, the space's sessions across its middle, whoever needs the owner first,
// and in the lower sector the speed and what the ship is doing. Every line is kept inside the ring.
function scopeView(pen, w, h, view) {
  const [cx, cy, R] = [w / 2, h / 2, w / 2];
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#E6E4DF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#081619';
  pen.beginPath();
  pen.arc(cx, cy, R * 0.97, 0, TAU);
  pen.fill();
  pen.strokeStyle = ORANGE;
  pen.lineWidth = R * 0.06;
  pen.beginPath();
  pen.arc(cx, cy, R * 0.93, 0, TAU);
  pen.stroke();
  pen.lineWidth = Math.max(2, R * 0.014);
  pen.beginPath();
  pen.arc(cx, cy, R * 0.85, 0, TAU);
  pen.stroke();
  // Ticks round the rim, none over the lower sector; three bright blocks over the top.
  for (let k = 0; k < 72; k += 1) {
    const a = (k / 72) * TAU;
    if (a > 55 * DEG && a < 125 * DEG) continue;
    const long = k % 6 === 0 ? 0.09 : 0.045;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * R * 0.85, cy + Math.sin(a) * R * 0.85);
    pen.lineTo(cx + Math.cos(a) * R * (0.85 - long), cy + Math.sin(a) * R * (0.85 - long));
    pen.stroke();
  }
  pen.strokeStyle = '#FFB37A';
  pen.lineWidth = R * 0.07;
  for (const a of [-118, -90, -62]) {
    pen.beginPath();
    pen.arc(cx, cy, R * 0.89, (a - 5) * DEG, (a + 5) * DEG);
    pen.stroke();
  }
  // Inside the ring from here on.
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, R * 0.83, 0, TAU);
  pen.clip();
  // The cyan wire-frame: a ring ship with its middle sphere, seen from a little above.
  pen.strokeStyle = CYAN;
  pen.globalAlpha = 0.85;
  pen.lineWidth = Math.max(2, R * 0.012);
  const [sx, sy] = [cx, cy - R * 0.52];
  for (const [rx, ry] of [[0.5, 0.13], [0.3, 0.07]]) {
    pen.beginPath();
    pen.ellipse(sx, sy, R * rx, R * ry, 0, 0.3, TAU - 0.3);
    pen.stroke();
  }
  pen.beginPath();
  pen.arc(sx, sy - R * 0.02, R * 0.09, 0, TAU);
  pen.stroke();
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * TAU;
    pen.beginPath();
    pen.moveTo(sx + Math.cos(a) * R * 0.3, sy + Math.sin(a) * R * 0.07);
    pen.lineTo(sx + Math.cos(a) * R * 0.5, sy + Math.sin(a) * R * 0.13);
    pen.stroke();
  }
  pen.globalAlpha = 1;
  pen.strokeStyle = 'rgba(255, 138, 42, 0.7)';
  pen.lineWidth = 1.5;
  pen.beginPath();
  pen.moveTo(cx - R * 0.8, cy - R * 0.24);
  pen.lineTo(cx + R * 0.8, cy - R * 0.24);
  pen.stroke();
  text(pen, 'SESSIONS', cx, cy - R * 0.29, { font: fitFont(pen, 'SESSIONS', R * 0.6, Math.round(R * 0.085), FACE, 700, 2), color: ORANGE, align: 'center', track: '2px' });
  // The sessions, each on its own row, clipped to the chord of the ring at that row.
  const line = R * 0.14;
  const rowAt = (i) => cy - R * 0.08 + i * line;
  const chord = (y) => Math.sqrt(Math.max(0, (R * 0.8) ** 2 - (y - cy) ** 2));
  const row = (i, draw) => {
    const y = rowAt(i);
    const half = chord(y + line * 0.3) - R * 0.04;
    pen.save();
    pen.beginPath();
    pen.rect(cx - half, y - line * 0.8, 2 * half, line);
    pen.clip();
    draw(y, cx - half, cx + half);
    pen.restore();
  };
  if (view.empty) {
    EMPTY.forEach((words, i) => row(i, (y, left, right) => text(pen, words, cx, y, { font: fitFont(pen, words, right - left, Math.round(R * 0.1), FACE, 700, 0), color: '#DCEFF8', align: 'center' })));
  } else {
    const shown = ranked(view.sessions).slice(0, 4);
    if (!shown.length) row(0, (y, left, right) => text(pen, 'NO SESSIONS', cx, y, { font: fitFont(pen, 'NO SESSIONS', right - left, Math.round(R * 0.09), FACE, 700, 0), color: CYAN, align: 'center' }));
    shown.forEach((entry, i) => row(i, (y, left, right) => {
      const hue = STATE[entry.status] ?? STATE.unknown;
      const word = WORD[entry.status] ?? WORD.unknown;
      pen.fillStyle = hue;
      pen.beginPath();
      pen.arc(left + R * 0.035, y - R * 0.032, R * 0.028, 0, TAU);
      pen.fill();
      const wordFont = fitFont(pen, word, (right - left) * 0.42, Math.round(R * 0.075), FACE, 700, 0);
      pen.font = wordFont;
      const room = right - left - R * 0.09 - pen.measureText(word).width - R * 0.04;
      const name = entry.name ?? '';
      text(pen, name, left + R * 0.085, y, { font: fitFont(pen, name, Math.max(10, room), Math.round(R * 0.09), FACE, 600, 0), color: '#E6F4FA' });
      text(pen, word, right, y, { font: wordFont, color: entry.status === 'blocked' ? '#FF4B3E' : hue, align: 'right' });
    }));
    if (view.sessions.length > shown.length) text(pen, `+ ${view.sessions.length - shown.length} MORE`, cx, rowAt(3) + line * 0.55, { font: fitFont(pen, `+ ${view.sessions.length - shown.length} MORE`, R * 0.5, Math.round(R * 0.06), FACE, 600, 0), color: CYAN, align: 'center' });
  }
  // The lower sector: a band of bars, the speed and the phase in it.
  pen.fillStyle = '#1C2628';
  pen.beginPath();
  pen.arc(cx, cy, R * 0.83, 58 * DEG, 122 * DEG);
  pen.arc(cx, cy, R * 0.56, 122 * DEG, 58 * DEG, true);
  pen.closePath();
  pen.fill();
  pen.strokeStyle = ORANGE;
  pen.lineWidth = Math.max(2, R * 0.014);
  pen.stroke();
  pen.fillStyle = '#9FB4B8';
  // The bars along the sector's inner edge, the speed and the phase in the clear band under them.
  for (let i = 0; i < 13; i += 1) {
    const a = (64 + i * 4.3) * DEG;
    pen.fillRect(cx + Math.cos(a) * R * 0.6 - 1.5, cy + Math.sin(a) * R * 0.6, 3, R * 0.05);
  }
  const speed = `SUB ${view.speed.toFixed(2)}`;
  text(pen, speed, cx, cy + R * 0.72, { font: fitFont(pen, speed, R * 0.44, Math.round(R * 0.07), FACE, 700, 1), color: ORANGE, align: 'center', track: '1px' });
  const phase = PHASE[view.phase] ?? 'DOCKED';
  text(pen, phase, cx, cy + R * 0.8, { font: fitFont(pen, phase, R * 0.34, Math.round(R * 0.055), FACE, 600, 1), color: '#DCEFF8', align: 'center', track: '1px' });
  pen.restore();
}

function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

///////////////
// The lift car
///////////////

// One skin of the car's cylinder, radius r, from y0 to y1, round from angle a0 to a1 (0 is forward,
// +x is a quarter turn round), facing in (inside) or out.
function skin(into, r, y0, y1, a0, a1, steps, inward, key) {
  const at = (a, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  for (let i = 0; i < steps; i += 1) {
    const [a, b] = [a0 + ((a1 - a0) * i) / steps, a0 + ((a1 - a0) * (i + 1)) / steps];
    const n = [0, 1].map((k) => scale([Math.sin(k ? b : a), 0, Math.cos(k ? b : a)], inward ? -1 : 1));
    const [ua, ub] = [((a % TAU) + TAU) % TAU, ((b % TAU) + TAU) % TAU].map((v) => (v / TAU) * 4 % 1);
    const v0 = y0 / CAR.tall;
    const v1 = Math.min(1, y1 / CAR.tall);
    quad(into, [at(a, y0), at(b, y0), at(b, y1), at(a, y1)], scale(add(n[0], n[1]), 0.5), [uvOf(key, ua, v0), uvOf(key, ub || 1, v0), uvOf(key, ub || 1, v1), uvOf(key, ua, v1)], [n[0], n[1], n[1], n[0]]);
  }
}

// The car, its floor at the group's origin, its middle over CAR: the two skins of its cylinder,
// cut by the aft and forward doorways, its floor and its ceiling with the round lamp, painted as lit;
// and the two curved leaves, each a group of its own that rides round between the skins.
function car(parent, level, lamp) {
  const o = own();
  const group = new THREE.Group();
  group.name = `naboo-lift-car-${level ? 'deck' : 'hold'}`;
  group.position.set(CAR.x, level, CAR.z);
  parent.add(group);
  const body = bin();
  const [R, I, D, Y, T] = [CAR.r, CAR.inner, CAR.door, CAR.high, CAR.tall];
  for (const [r, inward, key, y0, y1] of [[I, true, 'wall', 0, T], [R, false, 'outer', -0.1, CAR.top]]) {
    const edge = Math.asin(D / r);
    // The wall either side, between the doorways, full height; over each doorway, above its head.
    skin(body, r, y0, y1, edge, Math.PI - edge, 10, inward, key);
    skin(body, r, y0, y1, Math.PI + edge, TAU - edge, 10, inward, key);
    skin(body, r, Y, y1, -edge, edge, 4, inward, key);
    skin(body, r, Y, y1, Math.PI - edge, Math.PI + edge, 4, inward, key);
  }
  // The jambs between the skins, and the head of each doorway.
  for (const end of [1, -1]) {
    for (const side of [-1, 1]) {
      const zi = end * Math.sqrt(I * I - D * D);
      const zo = end * Math.sqrt(R * R - D * D);
      quad(body, [[side * D, 0, zi], [side * D, 0, zo], [side * D, Y, zo], [side * D, Y, zi]], [-side, 0, 0], uvRect('white'));
    }
    const round = spread(-Math.asin(D / R), Math.asin(D / R), 5);
    const head = round.map((a) => [R * Math.sin(a), Y, end * R * Math.cos(a)]);
    const back = round.map((a) => {
      const x = R * Math.sin(a);
      return [x, Y, end * Math.sqrt(I * I - x * x)];
    });
    ribbon(body, head, back, () => [0, -1, 0], () => uvRect('white'));
  }
  // The floor inside, the ceiling with its lamp, the top over it, and the floor's underside.
  disc(body, [0, 0.002, 0], [1, 0, 0], [0, 0, -1], I, I, 28, (u, v) => uvOf('floor', u, v));
  disc(body, [0, T, 0], [1, 0, 0], [0, 0, 1], I, I, 28, (u, v) => uvOf('ceiling', u, v));
  let from = body.uv.length;
  disc(body, [0, CAR.top, 0], [1, 0, 0], [0, 0, -1], R, R, 20, () => [0, 0]);
  disc(body, [0, -0.1, 0], [1, 0, 0], [0, 0, 1], R, R, 20, () => [0, 0]);
  solid(body, from, 'white');
  // The call keys inside, on the wall by the forward doorway to starboard: a white plate, two lit keys.
  const keyAt = (a, y, lift) => [(I - lift) * Math.sin(a), y, (I - lift) * Math.cos(a)];
  const plateA = -58 * DEG;
  from = body.uv.length;
  block(body, keyAt(plateA, 1.2, 0.012), [[Math.cos(plateA), 0, -Math.sin(plateA)], UP, [-Math.sin(plateA), 0, -Math.cos(plateA)]], [0.07, 0.12, 0.012]);
  solid(body, from, 'white');
  for (const [dy, key] of [[0.05, 'green'], [-0.05, 'amber']]) {
    from = body.uv.length;
    block(body, keyAt(plateA, 1.2 + dy, 0.03), [[Math.cos(plateA), 0, -Math.sin(plateA)], UP, [-Math.sin(plateA), 0, -Math.cos(plateA)]], [0.035, 0.022, 0.008]);
    solid(body, from, key);
  }
  mesh(group, body, o.atlas, 'naboo-car-inside');
  // The leaves: one in each doorway, a curve of the wall a little wider than the doorway, its two
  // faces and its edges, built about its own middle so the group can ride round the axis.
  const leaves = { aft: [], fore: [] };
  for (const [end, r] of [[1, LEAF.fore], [-1, LEAF.aft]]) {
    const leaf = new THREE.Group();
    leaf.position.set(0, 0, end * r);
    leaf.userData.end = end;
    leaf.userData.r = r;
    group.add(leaf);
    const faces = bin();
    const span = Math.asin(D / r) + LEAF.over;
    const base = end > 0 ? 0 : Math.PI;
    const round = spread(base - span, base + span, 9);
    const point = (a, rr, y) => [rr * Math.sin(a), y, rr * Math.cos(a) - end * r];
    for (const [rr, out, key] of [[r - 0.005, false, 'leaf'], [r + 0.005, true, 'outer']]) {
      for (let i = 0; i < round.length - 1; i += 1) {
        const [a, b] = [round[i], round[i + 1]];
        const n = scale([Math.sin((a + b) / 2), 0, Math.cos((a + b) / 2)], out ? 1 : -1);
        const [u0, u1] = [i / (round.length - 1), (i + 1) / (round.length - 1)];
        quad(faces, [point(a, rr, 0.01), point(b, rr, 0.01), point(b, rr, Y + 0.04), point(a, rr, Y + 0.04)], n, uvRect(key, [u0, 0, u1, (Y + 0.04) / T]));
      }
    }
    mesh(leaf, faces, o.atlas, 'naboo-car-leaf');
    leaves[end > 0 ? 'fore' : 'aft'].push(leaf);
  }
  let light = null;
  if (lamp) {
    light = new THREE.PointLight('#F2F6FF', 2.2, 4.5, 1.4);
    light.position.set(0, T - 0.2, 0);
    group.add(light);
  }
  return { group, leaves, level, light };
}

// Set a car: how high its floor is, and how far open its aft and forward leaves are, 0 to 1. Each
// leaf rides round the car's axis, the aft one toward port and the forward one toward starboard:
// its middle at its radius, turned with it.
function setCar(entry, y, aft, fore) {
  entry.group.position.y = y;
  for (const [list, open] of [[entry.leaves.aft, aft], [entry.leaves.fore, fore]]) {
    for (const leaf of list) {
      const { end, r } = leaf.userData;
      const swing = LEAF.swing * clamp(open);
      leaf.position.set(-end * r * Math.sin(swing), 0, end * r * Math.cos(swing));
      leaf.rotation.y = -swing;
    }
  }
}

// The shaft the car runs in, from the pit to over the cockpit, open where the decks meet it: the
// hold's landing aft, the cockpit's forward. Dark, seen only past the car's doors while it moves. In
// the cockpit its sides stop at the arch's reveal, so they never stand in what the arch shows.
function shaft(into, deck) {
  const [x0, z0, S, lo, hi] = [CAR.x, CAR.z, SHAFT.half, SHAFT.low, SHAFT.high];
  const front = deck ? ARCH.back - z0 : S;
  const wall = (sx, a, b, y0, y1) => quad(into, [[x0 + sx * S, y0, z0 + a], [x0 + sx * S, y0, z0 + b], [x0 + sx * S, y1, z0 + b], [x0 + sx * S, y1, z0 + a]], [-sx, 0, 0]);
  const end = (sz, y0, y1) => quad(into, [[x0 - S, y0, z0 + sz * S], [x0 + S, y0, z0 + sz * S], [x0 + S, y1, z0 + sz * S], [x0 - S, y1, z0 + sz * S]], [0, 0, -sz]);
  for (const sx of [-1, 1]) wall(sx, -S, front, lo, hi);
  end(-1, lo, -0.15);
  end(-1, CAR.top + 0.05, hi);
  end(1, lo, FLOOR - 0.15);
  quad(into, [[x0 - S, lo, z0 - S], [x0 + S, lo, z0 - S], [x0 + S, lo, z0 + S], [x0 - S, lo, z0 + S]], [0, 1, 0]);
  quad(into, [[x0 - S, hi, z0 - S], [x0 + S, hi, z0 - S], [x0 + S, hi, z0 + S], [x0 - S, hi, z0 + S]], [0, -1, 0]);
}

// A lift's call panel at `at`, its face toward `out`: a white plate with its two lit keys, and the
// unseen box that is pointed at to work it, named `name`.
function callPanel(zone, heaps, name, at, out) {
  const across = unit(cross(UP, out));
  const axes = [across, UP, out];
  block(heaps.white, add(at, scale(out, 0.012)), axes, [0.08, 0.14, 0.012]);
  block(heaps.machinery, add(at, scale(out, 0.004)), axes, [0.095, 0.155, 0.004]);
  block(heaps.green, add(at, add([0, 0.055, 0], scale(out, 0.03))), axes, [0.03, 0.025, 0.006]);
  block(heaps.amber, add(at, add([0, -0.055, 0], scale(out, 0.03))), axes, [0.03, 0.025, 0.006]);
  return hitBox(zone, name, Math.abs(out[0]) > 0.5 ? 0.12 : 0.3, 0.42, Math.abs(out[0]) > 0.5 ? 0.3 : 0.12, ...add(at, scale(out, 0.04)));
}

///////////////
// The room
///////////////

// The shell: the floor, the walls curving over into the ceiling as far forward as the panes' plane,
// the upright front under the sill, and the back wall round the arch.
function shell(heaps) {
  const rows = spread(AFT, SILL.z, 20);
  ribbon(heaps.floor, rows.map((z) => [halfAt(z), FLOOR, z]), rows.map((z) => [-halfAt(z), FLOOR, z]), () => UP);
  const NZ = 16;
  const grid = Array.from({ length: NZ + 1 }, (_, j) => PROFILE.map((p) => onSection(p, AFT + ((endZ(p[1]) - AFT) * j) / NZ)));
  sheet(heaps.wall, grid, (q) => [-q[0], FLOOR + 1.2 - q[1], 0]);
  const h = halfAt(SILL.z);
  quad(heaps.white, [[-h, FLOOR, SILL.z], [h, FLOOR, SILL.z], [h, SILL.y, SILL.z], [-h, SILL.y, SILL.z]], [0, 0, -1]);
  // The back wall, its outline the section at AFT with the arch cut up into it from the floor.
  const outline = [
    ...PROFILE.map(([cx, y]) => [cx * halfAt(AFT), y]),
    ...roundHead(ARCH.half, ARCH.high, 16).slice().reverse().map(([u, v]) => [ARCH.x + u, FLOOR + v]),
  ];
  const [a0, a1] = ALCOVE.x;
  const hole = [[a0, ALCOVE.low], [a1, ALCOVE.low], [a1, alcoveTop(a1)], [a0, alcoveTop(a0)]];
  flat(heaps.wall, outline, [hole], (u, v) => [u, v, AFT], [0, 0, 1]);
}

// The arch: its broad white frame standing proud of the back wall, its reveal running back to the
// car, the floor of the reveal, and the panel that closes the reveal where the car does not fill it.
function arch(heaps) {
  const inner = roundHead(ARCH.half, ARCH.high, 16);
  const outer = roundHead(ARCH.half + ARCH.frame, ARCH.high + ARCH.frame, 16);
  const at = ([u, v], z) => [ARCH.x + u, FLOOR + v, z];
  const front = AFT + ARCH.proud;
  ribbon(heaps.white, outer.map((p) => at(p, front)), inner.map((p) => at(p, front)), () => [0, 0, 1]);
  for (let i = 0; i < outer.length - 1; i += 1) {
    const mid = [(outer[i][0] + outer[i + 1][0]) / 2, (outer[i][1] + outer[i + 1][1]) / 2];
    const out = mid[1] > ARCH.high - ARCH.half + 1e-6 ? unit([mid[0], mid[1] - (ARCH.high - ARCH.half), 0]) : [Math.sign(mid[0]), 0, 0];
    quad(heaps.white, [at(outer[i], AFT), at(outer[i + 1], AFT), at(outer[i + 1], front), at(outer[i], front)], out);
    const midIn = [(inner[i][0] + inner[i + 1][0]) / 2, (inner[i][1] + inner[i + 1][1]) / 2];
    const toward = midIn[1] > ARCH.high - ARCH.half + 1e-6 ? unit([-midIn[0], ARCH.high - ARCH.half - midIn[1], 0]) : [-Math.sign(midIn[0]), 0, 0];
    quad(heaps.reveal, [at(inner[i], front), at(inner[i + 1], front), at(inner[i + 1], ARCH.back), at(inner[i], ARCH.back)], toward);
  }
  quad(heaps.reveal, [[ARCH.x - ARCH.half, FLOOR - 0.004, ARCH.back], [ARCH.x + ARCH.half, FLOOR - 0.004, ARCH.back], [ARCH.x + ARCH.half, FLOOR - 0.004, front], [ARCH.x - ARCH.half, FLOOR - 0.004, front]], UP);
  // Where the car's curve leaves the reveal open at the back, to starboard: a panel at its back.
  const edge = CAR.x - Math.sqrt(CAR.r * CAR.r - (ARCH.back - CAR.z) ** 2) + 0.01;
  const head = inner.filter(([u]) => ARCH.x + u <= edge && u < 0).map(([u, v]) => [ARCH.x + u, FLOOR + v]);
  const spring = FLOOR + ARCH.high - ARCH.half;
  const topAt = spring + Math.sqrt(Math.max(0, ARCH.half ** 2 - (edge - ARCH.x) ** 2));
  flat(heaps.reveal, [[ARCH.x - ARCH.half, FLOOR], [edge, FLOOR], [edge, topAt], ...head.reverse()], [], (u, v) => [u, v, ARCH.back], [0, 0, 1]);
}

// The windscreen: its face in the panes' plane, white and ruled, with the six panes cut out of it,
// each a window to the view out; broad frames standing proud between and over them; and the light
// strip along the foot of each pane.
function windscreen(zone, heaps) {
  const s = surfaces();
  const holes = PANES.map(({ x, top }) => [[x[0], PANE.low], [x[1], PANE.low], [x[1], top], [x[0], top]]);
  const outline = FACE_EDGE.slice();
  flat(heaps.frame, outline, holes, (x, y) => windAt(x, y), IN, ([x, y]) => [x, (y - SILL.y) / SLANT]);
  const panes = PANES.map(({ x, top }, i) => {
    const pane = bin();
    quad(pane, [windAt(x[0], PANE.low), windAt(x[1], PANE.low), windAt(x[1], top), windAt(x[0], top)], IN);
    const glass = mesh(zone, pane, s.glass, `naboo-windscreen-${i}`);
    glass.userData.outside = 'window';
    return glass;
  });
  // A frame bar: from x0 to x1, from y0 to y1 in the plane, standing `proud` toward the room.
  const bar = (x0, x1, y0, y1) => {
    const corners = (lift) => [windAt(x0, y0, lift), windAt(x1, y0, lift), windAt(x1, y1, lift), windAt(x0, y1, lift)];
    const [b, f] = [corners(0), corners(PANE.proud)];
    const len = (y1 - y0) / SLANT;
    quad(heaps.frame, f, IN, [[x0, 0], [x1, 0], [x1, len], [x0, len]]);
    const along = unit(sub(f[3], f[0]));
    quad(heaps.frame, [b[0], b[3], f[3], f[0]], [-1, 0, 0], [[0, 0], [len, 0], [len, 0.03], [0, 0.03]]);
    quad(heaps.frame, [b[1], f[1], f[2], b[2]], [1, 0, 0], [[0, 0], [0.03, 0], [0.03, len], [0, len]]);
    quad(heaps.frame, [b[0], f[0], f[1], b[1]], scale(along, -1), [[0, 0], [0.03, 0], [0.03, 0.2], [0, 0.2]]);
    quad(heaps.frame, [b[3], b[2], f[2], f[3]], along, [[0, 0], [0.2, 0], [0.2, 0.03], [0, 0.03]]);
  };
  for (let i = 0; i < PANES.length - 1; i += 1) bar(PANES[i].x[1], PANES[i + 1].x[0], SILL.y, Math.min(PANES[i].top, PANES[i + 1].top) + PANE.head * 0.6);
  for (const end of [0, PANES.length - 1]) {
    const { x, top } = PANES[end];
    const outside = end ? [x[1], x[1] + PANE.bar * 0.6] : [x[0] - PANE.bar * 0.6, x[0]];
    bar(outside[0], outside[1], SILL.y, top + PANE.head * 0.6);
  }
  for (const { x, top } of PANES) {
    bar(x[0], x[1], top, top + PANE.head * 0.6);
    quad(heaps.strip, [windAt(x[0], SILL.y + 0.014, 0.004), windAt(x[1], SILL.y + 0.014, 0.004), windAt(x[1], PANE.low - 0.012, 0.004), windAt(x[0], PANE.low - 0.012, 0.004)], IN);
  }
  return panes;
}

// The side walls either side of the panes, from the sill up into the curve of the ceiling: the same
// broad white frames ruled with panel lines as round the panes (24, 25), so the windscreen's frame
// runs on round its ends.
function cheeks(heaps) {
  for (const side of [-1, 1]) {
    const heights = spread(SILL.y - 0.04, SHOULDER + 0.75, 4);
    const grid = heights.map((y) => spread(0, 1, 4).map((k) => {
      const z = 11.75 + (endZ(y) - 0.006 - 11.75) * k;
      return { at: add([side * wallX(z, y), y, z], scale(wallIn(side, z, y), 0.012)), n: wallIn(side, z, y), uv: [z - 11.75, y - SILL.y] };
    }));
    // Mapped a metre of the frames' picture to a metre of wall, as the frames round the panes are.
    for (let j = 0; j < grid.length - 1; j += 1) {
      for (let i = 0; i < grid[0].length - 1; i += 1) {
        const cell = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
        quad(heaps.frame, cell.map((c) => c.at), cell.reduce((sum, c) => add(sum, c.n), [0, 0, 0]), cell.map((c) => c.uv), cell.map((c) => c.n));
      }
    }
  }
}

// The broad white ribs across the ceiling (18, 19): a flat band following the section from low on
// each wall over the crown, standing in from the shell; on the broad one by the back wall, long dark
// slots set in its face at `slots` (points of its section, counted from the port foot).
function rib(heaps, z, width = 0.16, depth = 0.07, slots = []) {
  const profile = [[1, FLOOR + 0.55], [1, SILL.y], ...ARC, [-1, SILL.y], [-1, FLOOR + 0.55]];
  const outer = profile.map((p) => onSection(p, z));
  const normals = outer.map((p, i) => {
    const [a, b] = [outer[Math.max(0, i - 1)], outer[Math.min(outer.length - 1, i + 1)]];
    const t = sub(b, a);
    const n = unit([t[1], -t[0], 0]);
    return dot(n, [-p[0], FLOOR + 1.2 - p[1], 0]) >= 0 ? n : scale(n, -1);
  });
  const inner = outer.map((p, i) => add(p, scale(normals[i], depth)));
  const shift = (list, dz) => list.map((p) => add(p, [0, 0, dz]));
  const [w] = [width / 2];
  for (let i = 0; i < outer.length - 1; i += 1) {
    quad(heaps.white, [shift(inner, -w)[i], shift(inner, w)[i], shift(inner, w)[i + 1], shift(inner, -w)[i + 1]], normals[i], undefined, [normals[i], normals[i], normals[i + 1], normals[i + 1]]);
    for (const side of [-1, 1]) quad(heaps.white, [shift(outer, side * w)[i], shift(outer, side * w)[i + 1], shift(inner, side * w)[i + 1], shift(inner, side * w)[i]], [0, 0, side]);
  }
  for (const i of slots) {
    const along = unit(sub(inner[i + 1], inner[i]));
    const n = unit(add(normals[i], normals[i + 1]));
    block(heaps.machinery, add(lerp(inner[i], inner[i + 1], 0.5), scale(n, 0.003)), [along, [0, 0, 1], n], [Math.hypot(...sub(inner[i + 1], inner[i])) * 0.42, width * 0.18, 0.004]);
  }
}

// A seat as the film's are (18, 22, 23): black, padded and high-backed, on a dark pedestal; the
// cushion, the back leaning a little, the headrest, a side bolster each side of the back, a grey
// shell behind it, and two harness straps down its face with silver buckles. [x, z] is under the
// seated eye; `ahead` is the way the seated owner faces.
function seat(heaps, x, z, ahead = [0, 0, 1]) {
  const f = unit(ahead);
  const side = [f[2], 0, -f[0]];
  const at = (l, y, s) => [x + f[0] * l + side[0] * s, FLOOR + y, z + f[2] * l + side[2] * s];
  const axes = [side, UP, f];
  block(heaps.machinery, at(0.02, 0.02, 0), axes, [0.21, 0.02, 0.21]);
  rod(heaps.machinery, at(0.02, 0.04, 0), at(0.02, 0.37, 0), 0.055, 8);
  block(heaps.machinery, at(0.06, 0.37, 0), axes, [0.22, 0.025, 0.2]);
  padded(heaps.black, at(0.1, 0.45, 0), [side, f, UP], 0.54, 0.5, 0.12, 0.07);
  const lean = 12 * DEG;
  const n = unit(add(f, scale(UP, Math.tan(lean))));
  const rise = unit(add(UP, scale(f, -Math.tan(lean))));
  const foot = at(-0.2, 0.5, 0);
  const back = add(foot, scale(rise, 0.42));
  padded(heaps.black, back, [side, rise, n], 0.54, 0.84, 0.13, 0.08);
  padded(heaps.black, add(foot, add(scale(rise, 0.98), scale(n, -0.01))), [side, rise, n], 0.36, 0.22, 0.12, 0.07);
  for (const s of [-1, 1]) padded(heaps.black, add(back, add(scale(side, s * 0.27), scale(n, 0.05))), [n, rise, side], 0.16, 0.74, 0.08, 0.04);
  block(heaps.machinery, add(back, scale(n, -0.075)), [side, rise, n], [0.22, 0.36, 0.01]);
  for (const s of [-1, 1]) {
    const head = add(back, add(add(scale(rise, 0.36), scale(side, s * 0.1)), scale(n, 0.068)));
    const toe = add(at(0.12, 0.52, s * 0.06), [0, 0, 0]);
    const along = unit(sub(head, toe));
    const normal = unit(cross(side, along));
    const face = dot(normal, f) > 0 ? normal : scale(normal, -1);
    block(heaps.machinery, lerp(head, toe, 0.5), [side, along, face], [0.026, Math.hypot(...sub(head, toe)) / 2, 0.006]);
    block(heaps.rail, add(lerp(head, toe, 0.35), scale(face, 0.006)), [side, along, face], [0.034, 0.025, 0.006]);
  }
}

// The dash under the panes, from the coaming down to the seats and the floor; the big white housings
// outboard of the forward seats; the centre console between them; the row of orange displays, the
// scope's white bezel, the green keys in their white panels, the tell-tales along the coaming.
function dash(zone, heaps) {
  const width = 2 * halfAt(DECK.front[1]) + 0.2;
  padded(heaps.white, deckAt(0, 0.5, -DECK.thick / 2), [[1, 0, 0], DECK_ALONG, DECK_N], width, Math.hypot(DECK.back[0] - DECK.front[0], DECK.back[1] - DECK.front[1]) + 0.04, DECK.thick, 0.04);
  padded(heaps.white, [0, FLOOR + 0.36, DECK.front[1] + 0.05], [[1, 0, 0], UP, [0, 0, -1]], width - 0.3, 0.74, 0.1, 0.05);
  // The housings: big rounded white pods outboard of the seats, a lower roll at their aft end.
  for (const s of [-1, 1]) {
    const [z0, z1] = HOUSING.z;
    padded(heaps.white, [s * HOUSING.x, FLOOR + HOUSING.high / 2, (z0 + z1) / 2], [[0, 0, 1], UP, [s, 0, 0]], z1 - z0, HOUSING.high, HOUSING.wide, 0.28);
    padded(heaps.white, [s * (HOUSING.x + 0.05), FLOOR + 0.3, z0 - 0.12], [[0, 0, 1], UP, [s, 0, 0]], 0.36, 0.6, HOUSING.wide - 0.1, 0.16);
    // Keys along the housing's top: white wedges, some lit.
    for (let i = 0; i < 4; i += 1) {
      const c = [s * (HOUSING.x - 0.05), FLOOR + HOUSING.high + 0.01, z0 + 0.45 + i * 0.22];
      block(heaps.white, c, [[1, 0, 0], UP, [0, 0, 1]], [0.09, 0.02, 0.06]);
      block(heaps[['green', 'red', 'lampWhite', 'green'][i]], add(c, [0, 0.022, -0.02]), [[1, 0, 0], UP, [0, 0, 1]], [0.05, 0.004, 0.018]);
    }
  }
  // The centre console between the seats.
  const [px, pz] = PED.at;
  padded(heaps.white, [px, (PED.top + FLOOR) / 2, pz], [[0, 0, 1], UP, [1, 0, 0]], 2 * PED.half[1], PED.top - FLOOR, 2 * PED.half[0], 0.07);
  cube(heaps.machinery, 0.22, 0.012, 0.16, px, PED.top + 0.004, LEVER.at[2]);
  // The displays, a row of orange ovals and a round one under the panes (25), each in a white
  // bezel standing on the deck: [x, along the deck, width, height, the part of the atlas].
  const tilt = (x, t, w, h, key, raise = 0.025) => {
    const c = deckAt(x, t, raise);
    const across = [-1, 0, 0];
    const up = DECK_ALONG;
    padded(heaps.white, deckAt(x, t, raise / 2), [across, up, DECK_N], w + 0.06, h + 0.06, raise + 0.01, Math.min(w, h) / 2 + 0.02);
    disc(heaps.lit, add(c, scale(DECK_N, 0.016)), across, up, w / 2, h / 2, 24, (u, v) => uvOf(key, u, v));
  };
  tilt(1.45, 0.72, 0.3, 0.15, 'ovalShip');
  tilt(0.3, 0.7, 0.42, 0.19, 'ovalGraph');
  tilt(-0.35, 0.72, 0.3, 0.15, 'ovalBars');
  tilt(-0.9, 0.6, 0.24, 0.24, 'radar', 0.05);
  tilt(-1.45, 0.72, 0.28, 0.14, 'ovalShip');
  // The scope's bezel (26): a thick white drum standing up out of the deck, its face leaning a little
  // toward the pilot, a broad white ring round the glass.
  const base = deckAt(SCOPE.x, SCOPE.t);
  const face = deckAt(SCOPE.x, SCOPE.t, SCOPE.raise);
  const toward = unit(sub(HELM.eye, face));
  const n = unit(add(scale(DECK_N, 1 - SCOPE.lean), scale(toward, SCOPE.lean)));
  const top = add(face, scale(n, 0.012));
  rod(heaps.white, add(base, scale(n, -0.06)), top, SCOPE.rim, 28);
  ring(heaps.white, top, n, SCOPE.r - 0.003, SCOPE.rim, 28);
  ring(heaps.machinery, add(top, scale(n, -0.006)), n, SCOPE.r - 0.012, SCOPE.r - 0.002, 28);
  // The green keys in their white panels, either side of the scope (26).
  for (const [x, t] of [[0.52, 0.32], [1.3, 0.18]]) {
    const c = deckAt(x, t, 0.035);
    block(heaps.white, c, [[1, 0, 0], DECK_ALONG, DECK_N], [0.09, 0.07, 0.035]);
    for (const dx of [-0.04, 0.04]) block(heaps.green, add(c, add([dx, 0, 0], scale(DECK_N, 0.037))), [[1, 0, 0], DECK_ALONG, DECK_N], [0.022, 0.04, 0.004]);
  }
  // Small keys across the copilot's side of the deck, and the red and amber lamps of the coaming.
  for (let i = 0; i < 12; i += 1) {
    const c = deckAt(-0.35 - (i % 6) * 0.17, 0.32 + Math.floor(i / 6) * 0.14, 0.012);
    block(heaps[(i * 5) % 7 === 0 ? 'red' : (i * 3) % 4 === 0 ? 'green' : 'white'], c, [[1, 0, 0], DECK_ALONG, DECK_N], [0.045, 0.03, 0.012]);
  }
  for (let i = 0; i < 15; i += 1) {
    const x = -1.4 + i * 0.2;
    if (Math.abs(x - SCOPE.x) < 0.25) continue;
    block(heaps.tell, deckAt(x, 0.94, 0.006), [[1, 0, 0], DECK_ALONG, DECK_N], [0.022, 0.014, 0.006]);
  }
  // The scope itself, painted again as the sessions and the flight change.
  const texture = canvasTex(512, 512, () => {});
  const screen = new THREE.Mesh(new THREE.CircleGeometry(SCOPE.r, 48), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  screen.name = 'naboo-scope';
  screen.position.set(...face);
  screen.lookAt(new THREE.Vector3(...add(face, n)));
  zone.add(screen);
  return { screen, texture, shown: '' };
}

// The pilot's half-round yoke (23): its column out of the dash, and on a group the controls rock
// the half wheel, its hub filling the lower part of it, and the two grips at its ends.
function yoke(zone, heaps) {
  const f = fabric();
  const at = YOKE.at;
  rod(heaps.machinery, [at[0], FLOOR + 0.6, DECK.front[1]], add(at, [0, 0, 0.03]), 0.035, 8);
  const group = new THREE.Group();
  group.name = 'naboo-yoke-pilot';
  group.position.set(...at);
  zone.add(group);
  const bar = bin();
  const grips = bin();
  const round = spread(0, Math.PI, 15).map((a) => [Math.cos(a) * YOKE.r, Math.sin(a) * YOKE.r, 0]);
  // The half wheel: one smooth bent tube.
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(YOKE.r, YOKE.tube, 10, 40, Math.PI), DARK_METAL);
  wheel.name = 'naboo-yoke-pilot-wheel';
  group.add(wheel);
  // The hub: a flat half disc, front and back, inside the wheel.
  for (const side of [-1, 1]) {
    for (let i = 0; i < round.length - 1; i += 1) {
      const [a, b] = [scale(round[i], 0.82), scale(round[i + 1], 0.82)];
      const zz = side * 0.016;
      const corners = [[0, 0, zz], [a[0], a[1], zz], [b[0], b[1], zz]];
      const n = [0, 0, -side];
      const order = dot(unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0]))), n) >= 0 ? [0, 1, 2] : [0, 2, 1];
      for (const k of order) {
        bar.position.push(...corners[k]);
        bar.normal.push(...n);
        bar.uv.push(0, 0);
      }
    }
  }
  const span = new THREE.Mesh(new THREE.CylinderGeometry(YOKE.tube, YOKE.tube, 2 * YOKE.r, 12), DARK_METAL);
  span.rotation.z = Math.PI / 2;
  group.add(span);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.07, 20), DARK_METAL);
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0, 0, 0.05);
  group.add(hub);
  for (const s of [-1, 1]) rod(grips, [s * YOKE.r, 0, 0], [s * (YOKE.r + 0.015), -0.12, -0.02], YOKE.tube, 8);
  // The half wheel and its hub are dark metal (23); the grips are black.
  mesh(group, bar, DARK_METAL, 'naboo-yoke-pilot-bar');
  mesh(group, grips, f.black, 'naboo-yoke-pilot-grips');
  hitBox(group, 'naboo-yoke-pilot-reach', 2 * YOKE.r + 0.08, YOKE.r + 0.06, 0.08, 0, YOKE.r / 2, 0);
  for (const s of [-1, 1]) hitBox(group, 'naboo-yoke-pilot-grip', 0.08, 0.16, 0.08, s * (YOKE.r + 0.01), -0.05, -0.01);
  return group;
}

// The hyperdrive levers on the centre console, the two throttles forward of them that creep as the
// ship flies, and the navigator's rotary on the console's aft face under its readout.
function levers(zone, heaps) {
  const s = surfaces();
  const f = fabric();
  const [px, pz] = PED.at;
  const back = pz - PED.half[1];
  const throttles = [-1, 1].map((side) => {
    const lever = new THREE.Group();
    lever.position.set(px + side * 0.08, PED.top + 0.01, 11.35);
    zone.add(lever);
    const arm = bin();
    rod(arm, [0, 0, 0], [0, 0.14, 0], 0.012, 6);
    cube(arm, 0.045, 0.035, 0.06, 0, 0.15, 0);
    mesh(lever, arm, f.black, 'naboo-throttle');
    cube(heaps.machinery, 0.03, 0.01, 0.26, px + side * 0.08, PED.top + 0.006, 11.85);
    return lever;
  });
  const group = new THREE.Group();
  group.name = 'naboo-hyperdrive-levers';
  group.position.set(...LEVER.at);
  group.rotation.x = LEVER.rest;
  zone.add(group);
  const arms = bin();
  const knobs = bin();
  for (const dx of [-0.05, 0.05]) {
    rod(arms, [dx, 0, 0], [dx, 0.2, 0], 0.012, 10);
    rod(knobs, [dx, 0.19, 0], [dx, 0.26, 0], 0.022, 14);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 10), f.black);
    ball.position.set(dx, 0.265, 0);
    group.add(ball);
  }
  rod(arms, [-0.08, 0, 0], [0.08, 0, 0], 0.02, 8);
  mesh(group, arms, s.chrome, 'naboo-hyperdrive-arms');
  mesh(group, knobs, f.black, 'naboo-hyperdrive-knobs');
  hitBox(group, 'naboo-hyperdrive-reach', 0.3, 0.36, 0.24, 0, 0.16, 0);
  const rotary = new THREE.Group();
  rotary.name = 'naboo-nav-rotary';
  rotary.position.set(px, FLOOR + 0.45, back - 0.03);
  zone.add(rotary);
  const dial = bin();
  rod(dial, [0, 0, 0], [0, 0, -0.03], 0.06, 16);
  cube(dial, 0.016, 0.08, 0.012, 0, 0, -0.036);
  mesh(rotary, dial, s.chrome, 'naboo-nav-dial');
  hitBox(rotary, 'naboo-nav-reach', 0.24, 0.24, 0.14, 0, 0, -0.03);
  const home = sign(zone, 0.18, 0.06, readout, { x: px, y: FLOOR + 0.6, z: back - 0.035, ry: Math.PI, ppm: 400, fog: false });
  home.name = 'naboo-nav-readout';
  home.material.color.set('#2E3A33');
  return { throttles, levers: group, rotary, home };
}

// The side stations behind the forward seats (22): a white console against the wall with a desk
// sloping up toward it set with white keys and lit ones, a rounded white housing at each end of it,
// and a black seat facing it. To port an orange display in the desk.
function stations(heaps) {
  for (const [x, z] of COCKPIT.stations) {
    const s = Math.sign(x);
    const wall = wallX(z, FLOOR + 0.5);
    const inner = Math.abs(x) - 0.27;
    padded(heaps.white, [s * (wall + inner) / 2, FLOOR + 0.39, z], [[0, 0, 1], UP, [s, 0, 0]], 1.2, 0.78, wall - inner + 0.1, 0.08);
    const along = unit([s, 0.32, 0]);
    const n = unit([-s * 0.32, 1, 0]);
    const deskAt = (u, v, lift = 0) => add(add([s * inner, FLOOR + 0.8, z], scale(along, u)), add([0, 0, v], scale(n, lift)));
    padded(heaps.white, deskAt(0.3, 0, 0.0), [[0, 0, 1], along, n], 1.16, 0.62, 0.05, 0.03);
    for (let i = 0; i < 3; i += 1) {
      for (let j = 0; j < 7; j += 1) {
        if (s > 0 && i === 1 && j > 1 && j < 5) continue;
        const kind = (i * 7 + j * 3) % 9 === 0 ? 'green' : (i + j * 2) % 7 === 0 ? 'red' : 'white';
        block(heaps[kind], deskAt(0.14 + i * 0.13, -0.36 + j * 0.12, 0.03), [[0, 0, 1], along, n], [0.035, 0.035, 0.012]);
      }
    }
    if (s > 0) disc(heaps.lit, deskAt(0.27, 0, 0.032), [0, 0, -1], along, 0.17, 0.065, 20, (u, v) => uvOf('ovalGraph', u, v));
    for (const end of [-1, 1]) padded(heaps.white, [s * (wall - 0.2), FLOOR + 0.55, z + end * 0.53], [[0, 0, 1], UP, [s, 0, 0]], 0.18, 1.1, 0.4, 0.09);
    seat(heaps, x - s * 0.62, z, [s, 0, 0]);
  }
}

// The starboard wall's props (18, 21): a raised white panel with the fan of white slot lamps set in
// it, the round orange gauge over them, and the spot lamp on its stalk forward of them.
function starboardWall(heaps) {
  const { z: [z0, z1], low, high, count } = COCKPIT.slots;
  const panelAt = (z, y, lift) => {
    const p = [-wallX(z, y), y, z];
    return add(p, scale(wallIn(-1, z, y), lift));
  };
  const rows = spread(FLOOR + low - 0.18, FLOOR + high + 0.2, 6).map((y) => spread(z0 - 0.15, z1 + 0.15, 6).map((z) => panelAt(z, y, 0.05)));
  sheet(heaps.white, rows, (p) => wallIn(-1, p[2], p[1]));
  for (const [ya, yb] of [[0, rows.length - 1]]) {
    ribbon(heaps.white, rows[ya].map((p) => add(p, scale(wallIn(-1, p[2], p[1]), -0.05))), rows[ya], () => [0, -1, 0]);
    ribbon(heaps.white, rows[yb], rows[yb].map((p) => add(p, scale(wallIn(-1, p[2], p[1]), -0.05))), () => UP);
  }
  // The slots: a fan, each a dark recess with the lit slot in it, shorter toward the top.
  const pivot = [z0 - 0.5, FLOOR + (low + high) / 2];
  for (let i = 0; i < count; i += 1) {
    const k = i / (count - 1);
    const y = FLOOR + low + (high - low) * k;
    const angle = (k - 0.5) * 10 * DEG;
    const from = pivot[0] + 0.55 + 0.06 * Math.abs(k - 0.5);
    const length = 0.4 - 0.18 * k;
    const za = from;
    const zb = from + length * Math.cos(angle);
    const yb = y + length * Math.sin(angle) * 0.4;
    const a = panelAt(za, y, 0.052);
    const b = panelAt(zb, yb, 0.052);
    const n = wallIn(-1, (za + zb) / 2, y);
    const along = unit(sub(b, a));
    const up = unit(cross(n, along));
    const mid = lerp(a, b, 0.5);
    block(heaps.machinery, mid, [along, up, n], [Math.hypot(...sub(b, a)) / 2 + 0.02, 0.028, 0.006]);
    block(heaps.lampWhite, add(mid, scale(n, 0.007)), [along, up, n], [Math.hypot(...sub(b, a)) / 2, 0.016, 0.004]);
  }
  // The gauge, in a dark bezel.
  const [, gy, gz] = COCKPIT.gauge.at;
  const n = wallIn(-1, gz, gy);
  const c = add([-wallX(gz, gy), gy, gz], scale(n, 0.05));
  const across = unit(cross(UP, n));
  const up = unit(cross(n, across));
  rod(heaps.machinery, add(c, scale(n, -0.05)), c, COCKPIT.gauge.r + 0.025, 20);
  ring(heaps.machinery, add(c, scale(n, 0.001)), n, COCKPIT.gauge.r - 0.002, COCKPIT.gauge.r + 0.025, 20);
  disc(heaps.lit, add(c, scale(n, 0.002)), across, up, COCKPIT.gauge.r, COCKPIT.gauge.r, 24, (u, v) => uvOf('gauge', u, v));
  // The spot lamp, a chrome can on a stalk, aimed down at the station.
  const root = [-wallX(10.25, FLOOR + 2.35), FLOOR + 2.35, 10.25];
  const can = add(root, [0.22, -0.05, -0.02]);
  rod(heaps.rail, root, can, 0.015, 6);
  const aim = unit([0.35, -1, -0.2]);
  rod(heaps.chrome, add(can, scale(aim, -0.09)), add(can, scale(aim, 0.08)), 0.045, 12);
  ring(heaps.lampWhite, add(can, scale(aim, 0.081)), aim, 0, 0.04, 12);
}

// The back wall beside the arch (18, 19, 20): the curved leaf slid aside, standing on the wall with
// its two slanted windows; to starboard the deep red alcove, its stepped soffit falling toward the
// arch, its counter over white drawers, the instruments on its back wall (a grille, small screens,
// a pink-red lamp, small cases and lamps); small red and white lamps on the panels between.
function backWall(heaps) {
  // The leaf: round-headed, bowed out toward the room, standing a hand off the wall.
  const spring = DOOR.high - DOOR.half;
  const topOf = (u) => spring + Math.sqrt(Math.max(0, DOOR.half ** 2 - u ** 2));
  const zOf = (u) => AFT + DOOR.off + DOOR.bow * (1 - (u / DOOR.half) ** 2);
  const onLeaf = (u, v, lift = 0) => [DOOR.x + u, FLOOR + v, zOf(u) + lift];
  const us = spread(-DOOR.half, DOOR.half, 11);
  const rows = spread(0, 1, 10).map((k) => us.map((u) => onLeaf(u, topOf(u) * k)));
  sheet(heaps.white, rows, () => [0, 0, 1]);
  const edge = roundHead(DOOR.half, DOOR.high, 12);
  ribbon(heaps.white, edge.map(([u, v]) => [DOOR.x + u, FLOOR + v, AFT]), edge.map(([u, v]) => onLeaf(u, v)), (i) => {
    const [u, v] = [(edge[i][0] + edge[i + 1][0]) / 2, (edge[i][1] + edge[i + 1][1]) / 2];
    return v > spring ? unit([u, v - spring, 0]) : [Math.sign(u), 0, 0];
  });
  // Its two narrow windows, slanting apart toward the top, pale with the light behind them, and the
  // two seams rising from its foot to meet under its head.
  for (const s of [-1, 1]) {
    const pane = [[0.18, 1.1], [0.3, 1.1], [0.41, 1.88], [0.29, 1.88]].map(([u, v]) => onLeaf(s * u, v, 0.008));
    quad(heaps.pane, pane, [0, 0, 1]);
    const [foot, head] = [[s * 0.33, 0.06], [s * 0.012, 2.12]];
    const across = [0.006, 0];
    quad(heaps.machinery, [onLeaf(foot[0] - across[0], foot[1], 0.004), onLeaf(foot[0] + across[0], foot[1], 0.004), onLeaf(head[0] + across[0], head[1], 0.004), onLeaf(head[0] - across[0], head[1], 0.004)], [0, 0, 1]);
  }
  cube(heaps.machinery, 0.05, 0.07, 0.02, DOOR.x, FLOOR + 2.16, zOf(0) + 0.01);

  // The alcove: its back, its sides and its sloping soffit, washed red; its counter.
  const [a0, a1] = ALCOVE.x;
  const back = AFT - ALCOVE.deep;
  const [t0, t1] = [alcoveTop(a0), alcoveTop(a1)];
  quad(heaps.alcove, [[a0, ALCOVE.low, back], [a1, ALCOVE.low, back], [a1, t1, back], [a0, t0, back]], [0, 0, 1]);
  quad(heaps.alcove, [[a0, ALCOVE.low, back], [a0, ALCOVE.low, AFT], [a0, t0, AFT], [a0, t0, back]], [1, 0, 0]);
  quad(heaps.alcove, [[a1, ALCOVE.low, AFT], [a1, ALCOVE.low, back], [a1, t1, back], [a1, t1, AFT]], [-1, 0, 0]);
  const down = unit([t1 - t0, -(a1 - a0), 0]);              // the soffit's face, down into the alcove
  quad(heaps.alcove, [[a0, t0, AFT], [a1, t1, AFT], [a1, t1, back], [a0, t0, back]], down);
  // The soffit's steps: white slats across it, front to back, each hanging under it.
  const slope = unit([a1 - a0, t1 - t0, 0]);
  for (let i = 1; i < 7; i += 1) {
    const x = a0 + ((a1 - a0) * i) / 7;
    const c = [x, alcoveTop(x) - 0.04, AFT - ALCOVE.deep / 2];
    block(heaps.white, c, [slope, cross([0, 0, 1], slope), [0, 0, 1]], [0.025, 0.04, ALCOVE.deep / 2 - 0.01]);
  }
  // The counter, standing out a little into the room, and white drawers under it.
  cube(heaps.white, a1 - a0 + 0.1, 0.05, ALCOVE.deep + 0.12, (a0 + a1) / 2, ALCOVE.low - 0.02, AFT - ALCOVE.deep / 2 + 0.06);
  for (let i = 0; i < 4; i += 1) {
    for (const [y, h] of [[0.22, 0.34], [0.6, 0.3]]) {
      const x = a0 + 0.04 + ((a1 - a0 - 0.08) * (i + 0.5)) / 4;
      cube(heaps.white, (a1 - a0 - 0.08) / 4 - 0.03, h, 0.03, x, FLOOR + y, AFT + 0.015);
      cube(heaps.machinery, 0.12, 0.018, 0.012, x, FLOOR + y + h / 2 - 0.05, AFT + 0.034);
    }
  }
  // On the counter and the alcove's back: the grille and the small screens in white cases, the
  // pink-red lamp, a row of green and red lamps, small white cases.
  const z = back + 0.005;
  const cy = ALCOVE.low + 0.55;
  cube(heaps.white, 0.46, 0.26, 0.1, -2.12, cy + 0.18, back + 0.05);
  picture(heaps.lit, 'grille', [-2.12, cy + 0.18, back + 0.101], [1, 0, 0], UP, 0.42, 0.21);
  cube(heaps.white, 0.34, 0.2, 0.12, -1.45, cy + 0.12, back + 0.06);
  picture(heaps.lit, 'readings', [-1.45, cy + 0.12, back + 0.121], [1, 0, 0], UP, 0.3, 0.15);
  cube(heaps.white, 0.2, 0.18, 0.14, -0.92, ALCOVE.low + 0.09, back + 0.12);
  ring(heaps.pink, [-0.92, ALCOVE.low + 0.11, back + 0.191], [0, 0, 1], 0, 0.05, 14);
  for (let i = 0; i < 5; i += 1) ring(heaps[i % 2 ? 'red' : 'green'], [-1.65 + i * 0.07, ALCOVE.low + 0.25, z + 0.001], [0, 0, 1], 0, 0.013, 8);
  for (let i = 0; i < 3; i += 1) cube(heaps.white, 0.13, 0.1 + 0.04 * i, 0.16, -2.45 + i * 0.17, ALCOVE.low + 0.05 + 0.02 * i, back + 0.2);
  cube(heaps.machinery, a1 - a0 - 0.1, 0.02, 0.24, (a0 + a1) / 2, cy - 0.12, back + 0.12);
  // Small red and white lamps on the wall's panels, round the alcove and the leaf.
  for (const [x, y, kind] of [[-0.45, 1.55, 'red'], [-0.45, 1.72, 'lampWhite'], [-2.78, 1.3, 'red'], [-2.78, 1.95, 'lampWhite'], [-0.45, 2.3, 'red'], [-1.6, 2.42, 'lampWhite']]) ring(heaps[kind], [x, FLOOR + y, AFT + 0.004], [0, 0, 1], 0, 0.025, 10);
}

export function build({ zones }) {
  const s = surfaces();
  const f = fabric();
  const o = own();
  const zone = zones.cockpit;
  const hold = zones.hold;
  const heaps = { floor: bin(), wall: bin(), white: bin(), reveal: bin(), frame: bin(), black: bin(), machinery: bin(), rail: bin(), chrome: bin(), lampWhite: bin(), red: bin(), green: bin(), pink: bin(), amber: bin(), strip: bin(), lit: bin(), tell: bin(), alcove: bin(), pane: bin() };
  shell(heaps);
  arch(heaps);
  const panes = windscreen(zone, heaps);
  rib(heaps, 8.25, 0.34, 0.1, [5, 7, 9, 15, 17, 19]);
  rib(heaps, 10.35, 0.18, 0.07);
  cheeks(heaps);
  const scope = dash(zone, heaps);
  for (const at of SEATS) seat(heaps, at.at[0], at.at[1]);
  const pilotYoke = yoke(zone, heaps);
  const centre = levers(zone, heaps);
  stations(heaps);
  starboardWall(heaps);
  backWall(heaps);
  // The cockpit's own lift panel, on the starboard face of the arch's reveal, facing the car.
  callPanel(zone, heaps, 'naboo-lift-call-deck', [ARCH.x - ARCH.half + 0.002, FLOOR + 1.2, 7.48], [1, 0, 0]);
  // The master caution lamp on the coaming before the pilot.
  const caution = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.02), basic('#3A0E0A', { fog: false }));
  caution.position.set(...deckAt(COCKPIT.pilot[0], 0.95, 0.02));
  caution.lookAt(new THREE.Vector3(...HELM.eye));
  caution.name = 'naboo-caution';
  zone.add(caution);
  // Each seat is pointed at by its cushion and arms, under the seated eye and clear of it, so from
  // the seat the yoke, the scope and the levers before it are pointed at and not the seat itself.
  for (const at of SEATS) hitBox(zone, at.name, 0.7, 0.75, 0.6, at.at[0], FLOOR + 0.375, at.at[1] - 0.05);

  // The lift: the car in each zone, the shaft round each, and on the hold's side the call panel and
  // a threshold plate from the hold's forward wall to the car.
  const cars = [car(hold, 0, false), car(zone, FLOOR, true)];
  const pit = { hold: bin(), deck: bin() };
  shaft(pit.hold, false);
  shaft(pit.deck, true);
  mesh(hold, pit.hold, o.shaft, 'naboo-lift-shaft');
  mesh(zone, pit.deck, o.shaft, 'naboo-lift-shaft');
  const below = { white: bin(), machinery: bin(), green: bin(), amber: bin() };
  callPanel(hold, below, 'naboo-lift-call', CALL, [0, 0, -1]);
  const [sill0, sill1] = [HOLD.fore, CAR.z - Math.sqrt(CAR.r * CAR.r - CAR.door * CAR.door) + 0.02];
  block(below.white, [CAR.x, 0.004, (sill0 + sill1) / 2], [[1, 0, 0], UP, [0, 0, 1]], [CAR.door + 0.05, 0.004, (sill1 - sill0) / 2]);
  const lamps = { lampWhite: f.lampWhite, red: f.lampRed, green: f.lampGreen, pink: basic(SOLID.pink, { fog: false }), amber: basic(SOLID.amber, { fog: false }) };
  for (const [name, heap] of Object.entries(below)) mesh(hold, heap, lamps[name] ?? f[name], `naboo-lift-landing-${name}`);
  for (const entry of cars) setCar(entry, entry.level, entry.level ? 0 : 1, entry.level ? 1 : 0);

  const material = { floor: f.slate, wall: f.bulkheadPlain, white: f.white, reveal: f.white, frame: o.frame, black: o.seat, machinery: f.machinery, rail: s.rail, chrome: s.chrome, strip: o.strip, lit: o.atlas, alcove: o.alcove, pane: o.pane, ...lamps };
  for (const [name, heap] of Object.entries(heaps)) if (name !== 'tell') mesh(zone, heap, material[name], `naboo-cockpit-${name}`);
  const tell = o.tell.clone();
  mesh(zone, heaps.tell, tell, 'naboo-cockpit-telltales');

  // The lamps: the red wash high on the back wall and the ceiling, the slot lamps' own white on
  // the starboard wall and the station under them, the car's white through the arch, and the day's
  // pale light over the dash from the panes.
  const wash = new THREE.PointLight(WASH, 4.2, 5.5, 1.8);
  wash.position.set(-0.2, FLOOR + 1.9, 8.1);
  zone.add(wash);
  const low = new THREE.PointLight('#F4F1EC', 0.7, 2.2, 1.8);
  low.position.set(-1.75, FLOOR + 1.45, 9.3);
  zone.add(low);
  const day = new THREE.PointLight(DAY, 1.3, 3.0, 1.8);
  day.position.set(0, FLOOR + 2.2, 12.2);
  zone.add(day);

  return {
    cars,
    trip: null,
    panes,
    scope,
    yokes: [pilotYoke],
    ...centre,
    caution,
    tell,
    lights: {
      wash: { lamp: wash, power: wash.intensity, colour: new THREE.Color(WASH) },
      low: { lamp: low, power: low.intensity, colour: new THREE.Color('#F4F1EC') },
      day: { lamp: day, power: day.intensity, colour: new THREE.Color(DAY) },
      car: { lamp: cars[1].light, power: cars[1].light.intensity, colour: new THREE.Color('#F2F6FF') },
    },
    angle: LEVER.rest,
    throwing: false,
    heldTill: -Infinity,
    jumpAt: null,
    homeAt: -Infinity,
    departAt: -Infinity,
    phase: 'docked',
    rock: 0,
    last: null,
    now: 0,
  };
}

///////////////
// Controls
///////////////

const CAR_LOW = [CAR.x, 0, CAR.z];
const CAR_HIGH = [CAR.x, FLOOR, CAR.z];
const GREEN = new THREE.Color('#6DFF9A');
const AMBER = new THREE.Color('#FFB627');
const HOME_LIT = new THREE.Color('#FFFFFF');
const HOME_DARK = new THREE.Color('#2E3A33');
const CAUTION = { lit: new THREE.Color('#FF2A1A'), low: new THREE.Color('#5A120C'), off: new THREE.Color('#3A0E0A') };
const SKY_REST = new THREE.Color('#B8D2FF');
const sky = new THREE.Color();

// A ride: idle moves the cars while it lasts (see `ride` below). It is a climb, the car carrying the
// owner up or down its shaft with the view held, the body coming round to the far doorway on the way
// (`turn`). Not a dip: the black veil a dip draws over the page stopped the browser drawing for
// seconds at a time on the way down.
const riding = (up) => (p, own) => {
  if (!own?.cars) return;
  own.trip = p < 1 ? { up, p, inAt: own.trip?.inAt ?? null } : null;
};

export const controls = [
  {
    id: 'hold-lift-up',
    part: 'naboo-lift-call',
    kind: 'button',
    act: 'go',
    label: 'Lift: up to the cockpit',
    seconds: RIDE,
    to: { at: CAR_HIGH, from: CAR_LOW, facing: Math.PI, seconds: TRIP, how: 'climb', turn: true, pitch: 0 },
    move: riding(true),
  },
  {
    id: 'cockpit-lift-down',
    part: 'naboo-lift-call-deck',
    kind: 'button',
    act: 'go',
    label: 'Lift: down to the main hold',
    seconds: RIDE,
    to: { at: CAR_LOW, from: CAR_HIGH, facing: 0, seconds: TRIP, how: 'climb', turn: true, pitch: 0 },
    move: riding(false),
  },
  {
    id: 'cockpit-helm',
    part: 'naboo-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit at the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'cockpit-copilot',
    part: 'naboo-copilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Co-pilot's seat: sit down",
    seat: { eye: [COCKPIT.copilot[0], FLOOR + SEATED, COCKPIT.copilot[1]], look: [COCKPIT.copilot[0], HELM.look[1], HELM.look[2]], stand: [COCKPIT.copilot[0], FLOOR, HELM.stand[2]] },
  },
  {
    id: 'cockpit-hyperdrive',
    part: 'naboo-hyperdrive-levers',
    kind: 'lever',
    act: 'depart',
    label: 'Hyperdrive levers: take off and jump to hyperspace',
    seconds: 0.4,
    // The push only gives: the rest of the throw comes as the ship jumps (idle).
    move: (p, own) => {
      if (!own?.levers) return;
      own.throwing = p < 1;
      own.heldTill = own.now + 4;
      own.angle = LEVER.rest + (LEVER.thrown - LEVER.rest) * LEVER.give * (1 - (1 - p) ** 2);
      own.levers.rotation.x = own.angle;
    },
  },
  {
    id: 'cockpit-home',
    part: 'naboo-nav-rotary',
    kind: 'switch',
    act: 'home',
    label: "Navigator's rotary: set course for home",
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.rotary) return;
      if (p < 0.05) own.homeAt = own.now;
      own.rotary.rotation.z = -1.2 * smooth(p);
    },
  },
  {
    id: 'cockpit-scope',
    part: 'naboo-scope',
    kind: 'screen',
    act: 'sessions',
    label: "Pilot's scope: every session",
    seconds: 0.4,
  },
  {
    id: 'cockpit-yoke',
    part: 'naboo-yoke-pilot',
    kind: 'yoke',
    label: "Pilot's yoke: take hold",
    seconds: 0.6,
    move: (p, own) => {
      if (own?.yokes) own.rock = 0.22 * Math.sin(TAU * p) * (1 - p);
    },
  },
];

///////////////
// Every frame aboard
///////////////

// The two cars through a ride. Before the owner is in the car it waits at the deck they set off from
// with its near leaf open; once in, its floor stays under their feet as the climb carries them, and
// the leaf they came in by closes behind them over the first of the rise. Once it has arrived the far
// leaf opens. At rest each car stands at its own deck, its own leaf open.
const inCar = (feet) => Math.hypot(feet.x - CAR.x, feet.z - CAR.z) < CAR.inner;
function ride(own, feet) {
  const trip = own.trip;
  if (trip && trip.inAt === null && (!feet || inCar(feet))) trip.inAt = trip.p * RIDE;
  for (const entry of own.cars) {
    if (!trip) {
      setCar(entry, entry.level, entry.level ? 0 : 1, entry.level ? 1 : 0);
      continue;
    }
    const [from, to] = trip.up ? [0, FLOOR] : [FLOOR, 0];
    const gone = trip.p * RIDE;
    const carried = feet ? clamp(feet.y, 0, FLOOR) : from + (to - from) * smooth(gone / TRIP);
    const y = gone < TRIP ? carried : to;           // the floor under the owner's feet
    const near = trip.inAt === null ? 1 : 1 - smooth((gone - trip.inAt) / SHUT);
    const far = smooth((gone - TRIP) / PART);
    setCar(entry, y, trip.up ? near : far, trip.up ? far : near);
  }
}

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  ride(own, drive.feet);

  // The jump: when it began and how far through it the ship is.
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / JUMP);

  // The hyperdrive levers: given a third by the push and held there through the take-off, run
  // forward to the stop as the jump begins, held there through it, and eased back once out.
  if (phase === 'jump') {
    const k = smooth(Math.min(1, (t - own.jumpAt) / LEVER.swing));
    own.angle = LEVER.rest + (LEVER.thrown - LEVER.rest) * (LEVER.give + (1 - LEVER.give) * k);
    own.throwing = false;
  } else if (!own.throwing) {
    const given = LEVER.rest + (LEVER.thrown - LEVER.rest) * LEVER.give;
    const want = phase === 'drop' ? LEVER.thrown : phase === 'lift' || t < own.heldTill ? given : LEVER.rest;
    own.angle += (want - own.angle) * Math.min(1, dt * (phase === 'drop' ? 1.2 : 2.5));
  }
  own.levers.rotation.x = own.angle;

  // The throttles creep forward as the ship lifts; the yoke trembles as it shakes.
  for (const lever of own.throttles) lever.rotation.x = -0.35 + 0.8 * flight;
  const shake = drive.shake ?? 0;
  for (const group of own.yokes) {
    group.rotation.z = own.rock + shake * 0.05 * Math.sin(t * 29);
    group.rotation.x = shake * 0.03 * Math.sin(t * 23);
  }

  // The scope is painted again when the sessions, the phase or the speed change.
  const speed = phase === 'docked' ? 0 : phase === 'jump' ? 9.99 : 0.92 * flight;
  const view = { sessions: drive.sessions ?? [], empty: !!drive.empty, phase, speed };
  repaint(own.scope, [sessionKey(drive), phase, Math.round(speed * 20)].join('|'), scopeView, view);

  // The tell-tales: amber at rest, green in flight.
  own.tell.color.copy(AMBER).lerp(GREEN, phase === 'orbit' ? 1 : flying ? flight : 0);

  // The navigator's readout: HOME lit once the rotary is turned, through the flight home, and out a
  // few seconds after; dark again once the ship next sets off.
  if (own.phase === 'docked' && phase === 'lift') own.departAt = t;
  own.phase = phase;
  const homing = own.homeAt > own.departAt && (t - own.homeAt < 5 || !['orbit', 'docked'].includes(phase));
  own.home.material.color.copy(homing ? HOME_LIT : HOME_DARK);

  // The master caution, flashing red while a session waits on the owner.
  own.caution.material.color.copy(blink(t, drive.cloister) ? CAUTION.lit : drive.cloister ? CAUTION.low : CAUTION.off);

  // Light: the jump washes the cockpit toward its own blue-white through the panes, the red wash
  // and the day over the dash with it, and a faint share reaches the car's lamp.
  const wash = phase === 'jump' ? shine(p) : null;
  const amount = wash?.amount ?? 0;
  if (wash) sky.set(wash.color);
  else sky.copy(SKY_REST);
  const { wash: red, low, day, car: lamp } = own.lights;
  // The red wash holds through the lift, the jump and orbit, as every red frame is taken in flight.
  red.lamp.intensity = red.power * (flying || phase === 'orbit' ? 1.15 : 1) + 1.5 * amount;
  red.lamp.color.copy(red.colour).lerp(sky, amount * 0.15);
  low.lamp.color.copy(low.colour).lerp(sky, amount * 0.3);
  day.lamp.intensity = day.power + 0.8 * amount;
  day.lamp.color.copy(day.colour).lerp(sky, amount * 0.5);
  lamp.lamp.intensity = lamp.power * (1 + 0.3 * amount);
  lamp.lamp.color.copy(lamp.colour).lerp(sky, amount * 0.25);
}

export function cockpit() {
  return {};
}
