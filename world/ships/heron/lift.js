// The way aboard: outside, the two lattice booms that swing out from beside the crew hatch on their
// hinge brackets, a diagonal stay under each, the spreader beam across their tips and the winch drum
// at their roots; the four falls, a rope at each end of the cage down from one boom's sheave block,
// round under the cage's grooved sheave and back up to the other's; the cage, a white frame with
// chest-high mesh sides panelled in flat bars, a grating floor, an overhead beam raised on knee
// braces with a sheave at each end and a mesh gate on its outboard end that swings in, which folds
// flat and goes into the hull's recess under the hatch, flush with the face, while the booms roll
// their lattices flat and swing down against the face; the crew hatch, a pressure door in a dark
// gasketed frame that drops on its sill hinges into a gangway with two handrails on stanchions and two
// stays back up to the face, the hull's own lit airlock seen through it; the fallback ladders up the
// port fin and the face, and the grab rails beside the hatch (frames 17 to 24). A hull shown with no
// berth under it, as one built afresh for orbit is, stows its lift by itself.
// Inside, in the room: the cage, which rides up the side with the owner, its call box, its lamp and
// its own falls; the window planes round its column and the gangway, so the hull and the hangar are
// seen all round; the gangway with its rails and stays; the hatch's frame with its bolts and lugs;
// and the airlock, white and quilted, with its two empty suits hung from their racks by the
// shoulders, backpack frames to the room, their helmets on shelves of their own, straps and
// umbilicals, the grab bars either side of the crew hatch, the keypad and display on a white panel
// with its shelf, the vent grilles, the light strip and the inner hatch to the mid deck, which slides
// shut in flight (design.md, "The way aboard").
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the lift and the airlock; the crew hatch and the inner hatch
//   build({ zones })       builds into zones.lift and zones.airlock and returns what idle moves
//   controls               UP and DOWN on the call box, the hatch and gate switch, the airlock's cycle
//   idle(t, own, drive)    the room's cage with the owner, the hatches, the call box, the lock's
//                          display and lamps, STATE.afloat
//   cockpit(g, m, parts)   the lamp over the gate, outside, while boarding
// and, as a hull part (body.js):
//   outside(g, m, view)    the hull's booms, falls, cage, hatch and gangway, recess, ladders and rails
//   stow(t, own, drive, instant)  lets the hull's lift down or stows it, writes STATE.deployed
//   doors(ajar, own, room) the cage's gate, on the hull and in the room (heron.js calls it)
//
// The hull's pieces are in hull metres and the room's in room metres (plan.js); one maker builds the
// cage, the hatch door and the hatch's frame for both, at the scale it is handed.
import { THREE, std, basic, sign, text, fitFont, glow, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { bin, quad, block, cube, rod, pipe, plate, mesh, meshes, hitBox, surfaces, lamps, hullMaterials, watched, unit, wall, FACE as FONT, INK, LAMPS } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, HALF, CORNER, LIFT, RIDE, STATE, GROW, CAGE, GATE, BOOM, RECESS, SHEAVE, RUNGS, SILL, HATCH, SECTIONS, FINS, GLASS, halfAt, inCrew } from './plan.js';

export const AREAS = PLAN_AREAS.lift;
export const DOORWAYS = PLAN_DOORWAYS.lift;

const PI = Math.PI;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);
const ease = (a, b, x) => smooth(clamp((x - a) / (b - a)));
const lerp = (a, b, k) => a + (b - a) * k;

///////////////
// Measures
///////////////

const M = DECKS.mid;
const S = LAYOUT.shaft;
const C = LAYOUT.cage;
const H = LAYOUT.hatch;
const CALL = LAYOUT.callBox;
const INNER = LAYOUT.inner;
const TOP = M - DECKS.cage;                                     // how far the room's cage rides, room metres
const LEAN = Math.atan((halfAt(SECTIONS.crew[0]) - halfAt(SECTIONS.crew[1])) / (SECTIONS.crew[1] - SECTIONS.crew[0]));  // how far the crew section's faces lean in from upright
const faceX = (y) => -halfAt(y);                               // the -x face's x at a height, hull metres
const LONG = CAGE.x1 - CAGE.x0;                                 // the cage's length along x
const OPEN = 1.62;                                              // radians the gate swings in, onto the cage's +z side
const SECONDS = 8;                                              // seconds to stow the hull's lift, or to let it down
const CYCLE = 6;                                                // seconds for the airlock's cycle, down and back up
const KPA = 101;                                                // a full atmosphere on the berth
const SWING = 2.2;                                              // seconds for the crew hatch or the inner hatch to shut or open
const DOOR = { thick: HATCH.thick, long: HATCH.high, wide: HATCH.wide, corner: HATCH.corner };  // the hatch door, hull metres
const SEEN = HATCH.high - HATCH.thick;                          // the opening's height over the sill that the door closes, hull metres
const STAY_AT = 1.85;                                           // the gangway stays' anchors over the sill, hull metres
const ROOT = 0.14;                                              // how far the booms' hinge pins stand off the face
const PIN_X = faceX(BOOM.y) - ROOT;                             // the booms' hinge pins
const SPAN = PIN_X - CAGE.x0 + 0.15;                            // the booms' length, from the pin out past the cage's outboard sheave
const DEPTH = [0.32, 0.14];                                     // the booms' lattice depth at the root and the tip
const WHEEL = { r: 0.13, w: 0.1, off: 0, up: 0.18 };            // the cage's two sheaves: radius, width, beyond each end, over the top frame (19)
const ENDS_X = [CAGE.x0 - WHEEL.off, CAGE.x1 + WHEEL.off];      // the falls' runs along x, over the cage's two sheaves, hull metres
const STOW = { y: RECESS.y[0] + 0.2, d: 0.094 };                // the folded cage's hinge in the recess: its height, and how far in from the face

///////////////
// Small makers
///////////////

// A rounded rectangle w by h about [cu, cv], corners r, n steps a corner, as [u, v] going round
// anticlockwise from the right side.
function rrect(w, h, r, n = 3, cu = 0, cv = 0) {
  const out = [];
  const corners = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, PI / 2], [-w / 2 + r, -h / 2 + r, PI], [w / 2 - r, -h / 2 + r, (3 * PI) / 2]];
  for (const [x, y, a0] of corners) {
    for (let k = 0; k <= n; k += 1) {
      const a = a0 + (k / n) * (PI / 2);
      out.push([cu + x + r * Math.cos(a), cv + y + r * Math.sin(a)]);
    }
  }
  return out;
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = unit([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]);
  const out = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] >= 0;
  const order = out ? [a, b, c] : [a, c, b];
  const normal = out ? n : n.map((v) => -v);
  for (const p of order) {
    into.position.push(...p);
    into.normal.push(...normal);
    into.uv.push(p[0] + p[2], p[1]);
  }
}

// A flat face over a convex outline of [u, v], laid through `at(u, v)`, facing `facing`.
function fan(into, outline, at, facing) {
  const cu = outline.reduce((s, p) => s + p[0], 0) / outline.length;
  const cv = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  const c = at(cu, cv);
  for (let i = 0; i < outline.length; i += 1) tri(into, c, at(...outline[i]), at(...outline[(i + 1) % outline.length]), facing);
}

// A flat ring between two outlines of as many points, laid through `at`, facing `facing`.
function band(into, outer, inner, at, facing) {
  for (let i = 0; i < outer.length; i += 1) {
    const j = (i + 1) % outer.length;
    quad(into, [at(...outer[i]), at(...outer[j]), at(...inner[j]), at(...inner[i])], facing);
  }
}

// The sides of an outline swept from depth d0 to d1 (`at(u, v, d)`), facing out of the outline
// (sign 1) or into it (sign -1).
function sides(into, outline, at, d0, d1, sign = 1) {
  const cu = outline.reduce((s, p) => s + p[0], 0) / outline.length;
  const cv = outline.reduce((s, p) => s + p[1], 0) / outline.length;
  const c = at(cu, cv, d0);
  for (let i = 0; i < outline.length; i += 1) {
    const [a, b] = [outline[i], outline[(i + 1) % outline.length]];
    const mid = at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d0);
    const facing = [0, 1, 2].map((k) => sign * (mid[k] - c[k]));
    quad(into, [at(...a, d0), at(...b, d0), at(...b, d1), at(...a, d1)], facing);
  }
}

// A shape made by three.js or by round.js, laid into a heap as it is with its own normals, stood by `matrix`.
function pour(into, geometry, matrix) {
  const piece = geometry.index ? geometry.toNonIndexed() : geometry;
  piece.applyMatrix4(matrix);
  const { position, normal, uv } = piece.attributes;
  const from = into.position.length;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i), position.getY(i), position.getZ(i));
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
  }
  into.parts.push({ from, to: into.position.length, eased: () => false });
  piece.dispose();
}
// Where a poured shape stands: about `at`, turned by [x, y, z] radians, stretched by `scale`.
const stand = (at, turn = [0, 0, 0], scale = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...scale));
// The same with its own x and y laid along two directions square to each other.
function along(at, x, y) {
  const [u, v] = [x, y].map((a) => new THREE.Vector3(...a).normalize());
  return new THREE.Matrix4().makeBasis(u, v, new THREE.Vector3().crossVectors(u, v)).setPosition(...at);
}
// A box square to the room with rounded edges.
const soft = (into, w, h, d, r, x, y, z, steps = 2) => pour(into, roundedBox(w, h, d, r, steps), stand([x, y, z]));

// A quarter turn in a moulding's section about [out, d], radius r, from angle a (0 out, PI / 2 off the face).
const turn = (out, d, r, a, n = 4) => Array.from({ length: n + 1 }, (_, i) => [out + r * Math.cos(a + (i / n) * (PI / 2)), d + r * Math.sin(a + (i / n) * (PI / 2))]);

// A frame moulded round a rounded opening w by h, its middle at height cv, laid through `at(u, v, d)`:
// the section, a run of [how far out from the opening's edge, how far off the face] from its outer
// foot over its crown to the opening, swept round it; `tall` is how much of the way out it goes over
// and under the opening. The joints between its faces are smoothed by the heap (kit.js easedHeap).
function moulding(into, w, h, r, at, section, { cv = h / 2, tall = 1, n = 6 } = {}) {
  const ring = (out, d) => rrect(w + 2 * out, h + 2 * out * tall, Math.max(0.001, r + out), n, 0, cv).map(([u, v]) => at(u, v, d));
  for (let i = 0; i < section.length - 1; i += 1) {
    const [[o0, d0], [o1, d1]] = [section[i], section[i + 1]];
    const [near, far] = [ring(o0, d0), ring(o1, d1)];
    const lifted = ring(o0 + (d1 - d0), d0 - (o1 - o0));       // the near ring moved square off this face
    for (let j = 0; j < near.length; j += 1) {
      const k = (j + 1) % near.length;
      const four = [near[j], near[k], far[k], far[j]];
      quad(into, four, [0, 1, 2].map((c) => lifted[j][c] + lifted[k][c] - near[j][c] - near[k][c]), four.map((p) => [p[0] + p[2], p[1]]));
    }
  }
}

// A slack line through a few points, for a hose or a strap.
const slack = (points, n = 9) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))).getPoints(n).map((p) => p.toArray());

// A canvas laid a tile to `size` pixels, repeated.
function tiled(size, draw) {
  const map = canvasTex(size, size, draw);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

// A sign's canvas drawn again, for a screen whose numbers change.
function redraw(made, draw) {
  const map = made?.material?.map;
  const canvas = map?.image;
  const pen = canvas?.getContext?.('2d');
  if (!pen || !canvas.width) return;
  draw(pen, canvas.width, canvas.height);
  map.needsUpdate = true;
}

// A rod as a mesh of its own, from a to b, moved every frame (a fall, a stay).
const UNIT_ROD = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
const ROUND_ROD = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);   // the room's, seen from arm's length
const Y_UP = new THREE.Vector3(0, 1, 0);
const AB = new THREE.Vector3();
function line(parent, material, radius, shape = UNIT_ROD) {
  const made = new THREE.Mesh(shape, material);
  made.userData.radius = radius;
  parent.add(made);
  return made;
}
function stretch(made, a, b) {
  AB.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const long = AB.length();
  made.visible = long > 0.01;
  if (!made.visible) return;
  made.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  made.quaternion.setFromUnitVectors(Y_UP, AB.divideScalar(long));
  made.scale.set(made.userData.radius, long, made.userData.radius);
}

// A square beam as a mesh of its own, stretched from a to b like a rod (the spreader).
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
function beam(parent, material, wide) {
  const made = new THREE.Mesh(UNIT_BOX, material);
  made.userData.radius = wide;
  parent.add(made);
  return made;
}

// A grooved sheave, its axle along y: three rims and two V grooves between them, round a bore (19).
// Made once for each size and kept.
const SHEAVES = new Map();
function sheaveGeometry(r, w, radial) {
  const key = `${r}|${w}|${radial}`;
  if (!SHEAVES.has(key)) {
    const h = w / 2;
    const groove = r * 0.7;
    const profile = [[r * 0.22, -h], [r, -h], [r, -h * 0.82], [groove, -h / 2], [r * 0.96, -h * 0.08], [r * 0.96, h * 0.08], [groove, h / 2], [r, h * 0.82], [r, h], [r * 0.22, h]];
    const turned = new THREE.LatheGeometry(profile.map(([u, v]) => new THREE.Vector2(u, v)), radial);
    SHEAVES.set(key, radial > 20 ? smoothed(turned, 0.5) : turned);
  }
  return SHEAVES.get(key);
}

// A point of `child`'s own frame in the frame of `frame`, an ancestor.
function within(child, frame, p) {
  const back = new THREE.Matrix4().copy(frame.matrixWorld).invert();
  return new THREE.Vector3(...p).applyMatrix4(child.matrixWorld).applyMatrix4(back).toArray();
}

///////////////
// Surfaces
///////////////

// The cage's mesh: white wire in a 6 cm square weave, see-through, laid two tiles to a metre.
function wireWeave(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#FFFFFF';
  pen.lineWidth = w / 40;
  for (let i = 0; i <= 8; i += 1) {
    const k = (i * w) / 8;
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k, h);
    pen.moveTo(0, k);
    pen.lineTo(w, k);
    pen.stroke();
  }
}

// The cage's floor: bar grating, bearing bars 2 cm apart and cross rods every 7 cm, see-through.
function gratingBars(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = '#D8DBDC';
  for (let i = 0; i < 16; i += 1) pen.fillRect((i * w) / 16, 0, w / 34, h);
  pen.fillStyle = '#B9BEC2';
  for (let j = 0; j < 5; j += 1) pen.fillRect(0, (j * h) / 5, w, h / 40);
}

// The hatch door's padded cover, inside: dark quilted cloth stitched in diamonds, a tuft at each crossing (22).
function padCover(pen, w, h) {
  pen.fillStyle = '#2E3135';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#464B52';
  pen.lineWidth = w * 0.012;
  for (let k = -8; k <= 8; k += 1) {
    pen.beginPath();
    pen.moveTo((k / 8) * w, 0);
    pen.lineTo((k / 8) * w + h, h);
    pen.moveTo((k / 8) * w + h, 0);
    pen.lineTo((k / 8) * w, h);
    pen.stroke();
  }
  pen.fillStyle = '#1A1C1F';
  tufts(pen, w, h, 0.011);
}
function tufts(pen, w, h, r) {
  for (let i = 0; i <= 16; i += 1) {
    for (let j = i % 2; j <= 16; j += 2) {
      pen.beginPath();
      pen.arc((i / 16) * w, (j / 16) * h, w * r, 0, 2 * PI);
      pen.fill();
    }
  }
}

// How high the same cover stands, light over dark: pads full between their stitches, drawn down at
// the tufts; and the airlock's white panels, a sunk seam round each and its fasteners let in.
function padHeight(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  for (const [tone, wide] of [['#EEEEEE', 0.07], ['#D4D4D4', 0.052], ['#B0B0B0', 0.036], ['#828282', 0.022], ['#505050', 0.009]]) {
    pen.strokeStyle = tone;
    pen.lineWidth = w * wide;
    pen.beginPath();
    for (let k = -8; k <= 16; k += 1) {
      pen.moveTo((k / 8) * w, 0);
      pen.lineTo((k / 8) * w + h, h);
      pen.moveTo((k / 8) * w, 0);
      pen.lineTo((k / 8) * w - h, h);
    }
    pen.stroke();
  }
  pen.fillStyle = '#202020';
  tufts(pen, w, h, 0.011);
}
function panelHeight(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  for (const [tone, wide] of [['#E4E4E4', 0.034], ['#B4B4B4', 0.026], ['#6E6E6E', 0.018], ['#404040', 0.01]]) {
    pen.strokeStyle = tone;
    pen.lineWidth = w * wide;
    pen.strokeRect(0, 0, w, h);
  }
  for (const [tone, r] of [['#C0C0C0', 0.012], ['#707070', 0.009]]) {
    pen.fillStyle = tone;
    for (const x of [0.05, 0.95]) {
      for (let k = 0; k < 16; k += 1) {
        pen.beginPath();
        pen.arc(w * x, h * (0.04 + (k * 0.92) / 15), w * r, 0, 2 * PI);
        pen.fill();
      }
    }
  }
}
// The round of the cage's wires, light over dark.
function wireHeight(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  for (const [tone, wide] of [['#707070', 1 / 38], ['#B8B8B8', 1 / 60], ['#FFFFFF', 1 / 130]]) {
    pen.strokeStyle = tone;
    pen.lineWidth = w * wide;
    pen.beginPath();
    for (let i = 0; i <= 8; i += 1) {
      pen.moveTo((i * w) / 8, 0);
      pen.lineTo((i * w) / 8, h);
      pen.moveTo(0, (i * h) / 8);
      pen.lineTo(w, (i * h) / 8);
    }
    pen.stroke();
  }
}
// A drawn height made into a normal map that tiles, or null where canvases cannot be read (Node).
function raised(size, draw, strength) {
  const map = relief(canvasTex(size, size, draw).image, { strength, wrap: true });
  if (map) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

// The airlock's inner wall: white panels with seams and rows of fastener holes (22).
function whitePanel(pen, w, h) {
  pen.fillStyle = '#F4F4F1';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#C3C7C8';
  pen.lineWidth = w * 0.008;
  pen.strokeRect(w * 0.01, h * 0.01, w * 0.98, h * 0.98);
  pen.fillStyle = '#8F959A';
  for (const x of [0.05, 0.95]) {
    for (let k = 0; k < 16; k += 1) {
      pen.beginPath();
      pen.arc(w * x, h * (0.04 + (k * 0.92) / 15), w * 0.008, 0, 2 * PI);
      pen.fill();
    }
  }
}

// What both the hull's and the room's lift are built in, from a white for the cage and a paint for
// the door's outside.
function liftSurfaces(base, size = 128) {
  const weave = tiled(size, wireWeave);
  const bars = tiled(size, gratingBars);
  return {
    ...base,
    boom: std('#7D858E', { rough: 0.55, metal: 0.25 }),
    cable: std('#26282C', { rough: 0.5, metal: 0.6 }),
    sheave: std('#B4BBC1', { rough: 0.4, metal: 0.3, side: THREE.DoubleSide }),
    gasket: std('#1C1E21', { rough: 0.95 }),
    yellow: std('#E3B11E', { rough: 0.6, metal: 0.1 }),
    mesh: Object.assign(std('#F2F2EE', { rough: 0.5, metal: 0.2, side: THREE.DoubleSide, opacity: 1 }), { map: weave, alphaTest: 0.02, depthWrite: false }),
    grating: Object.assign(std('#D8DBDC', { rough: 0.6, metal: 0.4, side: THREE.DoubleSide, opacity: 1 }), { map: bars, alphaTest: 0.3 }),
  };
}

// The hull's own lift materials, made once from its paint.
let hullKit = null;
function hullSurfaces(m) {
  if (hullKit?.m === m) return hullKit.made;
  const live = hullMaterials(m);
  const made = liftSurfaces({
    white: std('#ECEDEA', { rough: 0.45, metal: 0.25 }),
    steel: std('#9AA1A8', { rough: 0.35, metal: 0.75 }),
    dark: std('#34373C', { rough: 0.7, metal: 0.3 }),
    accent: live.accent,
    paint: live.white,
    glass: live.glass,
    rung: std('#C9CED3', { rough: 0.4, metal: 0.3 }),
  });
  hullKit = { m, made };
  return made;
}

// The grain the lift's own surfaces wear over their colours, as the kit's do (kit.js GRAIN): moulded
// enamel on what is painted, brushed metal on what is bare, woven cloth on the door's pad, diamond
// plate on the sill.
const WORN = { ship: 'heron', room: 'room', ahead: 0, grime: 0.22, chips: 0, relief: 0.1, spread: 0.12, dirt: '#2A2621' };
const ENAMEL = { set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], mirror: 0.25 };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.3, 1.8, 1.2], mirror: 0.5 };
const RUBBER = { set: 'plastic', setScale: 0.25, setStrength: [0.6, 1.6, 0.8] };
const GRAIN = {
  boom: { ...ENAMEL, grime: 0.35 },
  cable: { ...BRUSHED, setScale: 0.12 },
  sheave: BRUSHED,
  gasket: RUBBER,
  yellow: { ...ENAMEL, grime: 0.35 },
  mesh: { ...BRUSHED, mirror: 0.2 },
  grating: { ...BRUSHED, mirror: 0.3, grime: 0.3 },
  paint: ENAMEL,
  cover: { set: 'canvas', setScale: 0.3, setStrength: [0.45, 1.2, 0.8] },
  plate: { ...ENAMEL, setStrength: [0.8, 2, 1.2] },
  bars: { ...RUBBER, mirror: 0.2 },
  visor: { grime: 0.06, relief: 0.03, mirror: 1 },
  tread: { set: 'plate', setScale: 0.45, setStrength: [0.7, 1.4, 1], mirror: 0.4 },
  orange: RUBBER,
  green: RUBBER,
};

// The room's own: the shared surfaces of kit.js and the lift's own on top.
let roomKit = null;
function roomSurfaces() {
  if (roomKit) return roomKit;
  const s = surfaces();
  roomKit = liftSurfaces({
    ...s,
    accent: s.trim,
    paint: std('#E9E8E2', { rough: 0.55, metal: 0.1 }),
    cover: Object.assign(std('#2E3135', { rough: 0.95 }), { map: tiled(512, padCover), normalMap: raised(512, padHeight, 3) }),
    plate: Object.assign(std('#F4F4F1', { rough: 0.6 }), { map: tiled(512, whitePanel), normalMap: raised(512, panelHeight, 2) }),
    bars: std('#2B2E33', { rough: 0.5, metal: 0.5 }),
    visor: std('#C9962E', { rough: 0.15, metal: 0.85 }),
    tread: std('#8E969E', { rough: 0.45, metal: 0.6 }),
    orange: std('#D9772E', { rough: 0.6 }),
    green: std('#4E9A6B', { rough: 0.6 }),
  }, 512);
  roomKit.mesh.normalMap = raised(512, wireHeight, 1.5);
  for (const [name, grain] of Object.entries(GRAIN)) {
    roomKit[name].flatShading = false;
    wear(roomKit[name], { ...WORN, ...grain });
  }
  return roomKit;
}

///////////////
// The cage, hull or room
///////////////

// The cage at scale `s` (1 in the hull, GROW in the room). `carrier` is hinged on the floor's
// inboard (+x) edge, so the hull's cage can be swung up into its recess; `body` has its origin at
// the floor's top in its middle, its gate end toward -x; `walls` holds everything that folds flat
// onto the floor; the gate hangs on its +z post and swings in. `corners` are the four lifting eyes
// the falls take hold of: outboard +z, outboard -z, inboard +z, inboard -z. `room` is the zone the
// room's cage stands in, which it is hung in first so that its parts are given their eased shapes.
function cage(mats, s, { room = null } = {}) {
  const L = LONG * s;
  const Z = CAGE.z * s;
  const T = CAGE.high * s;
  const K = CAGE.mesh * s;
  const G = GATE.half * s;
  const GH = GATE.high * s;
  const post = 0.05 * s;
  const carrier = new THREE.Group();
  room?.add(carrier);
  const body = new THREE.Group();
  body.position.x = -L / 2;
  carrier.add(body);
  const walls = new THREE.Group();
  body.add(walls);
  const ends = [[-L / 2, Z], [-L / 2, -Z], [L / 2, Z], [L / 2, -Z]];

  // The floor: a channel frame round the grating, cross members under it, the purple stripe.
  const floor = { white: bin(), dark: bin(), accent: bin() };
  const ch = 0.08 * s;
  const fy = -ch / 2 - 0.004 * s;
  cube(floor.white, L, ch, 0.05 * s, 0, fy, Z - 0.025 * s);
  cube(floor.white, L, ch, 0.05 * s, 0, fy, -Z + 0.025 * s);
  cube(floor.white, 0.05 * s, ch, 2 * Z - 0.1 * s, L / 2 - 0.025 * s, fy, 0);
  cube(floor.white, 0.05 * s, ch, 2 * Z - 0.1 * s, -L / 2 + 0.025 * s, fy, 0);
  for (const x of [-L / 4, 0, L / 4]) cube(floor.dark, 0.03 * s, ch * 0.8, 2 * Z - 0.1 * s, x, fy, 0, ['+v']);
  cube(floor.accent, L - 0.1 * s, 0.03 * s, 0.006 * s, 0, -0.03 * s, Z + 0.003 * s, ['-w']);
  cube(floor.accent, L - 0.1 * s, 0.03 * s, 0.006 * s, 0, -0.03 * s, -Z - 0.003 * s, ['+w']);
  meshes(body, floor, mats, 'cage-floor');
  const grate = bin();
  const gx = L / 2 - 0.05 * s;
  const gz = Z - 0.05 * s;
  quad(grate, [[-gx, -0.006 * s, -gz], [gx, -0.006 * s, -gz], [gx, -0.006 * s, gz], [-gx, -0.006 * s, gz]], [0, 1, 0], [[0, 0], [2 * gx, 0], [2 * gx, 2 * gz], [0, 2 * gz]].map(([u, v]) => [(u * 3) / s, (v * 3) / s]));
  mesh(body, grate, mats.grating, 'hn-cage-grating');

  // The frame (19): four corner posts, two gate posts, the top frame, the rail at the mesh's height on
  // the closed sides, the header over the gate, and the overhead beam along the middle, raised on a
  // short post and two knee braces at each end, running out past the ends to carry the sheaves. The
  // long sides are open over the rail, as the full-size basket's are.
  const frame = { white: bin(), steel: bin() };
  for (const [x, z] of ends) cube(frame.white, post, T, post, x - Math.sign(x) * post / 2, T / 2, z - Math.sign(z) * post / 2, ['-v']);
  for (const z of [G + post / 2, -G - post / 2]) cube(frame.white, post, GH, post * 0.8, -L / 2 + post / 2, GH / 2, z, ['-v', '+v']);
  const beam = 0.06 * s;
  cube(frame.white, L, beam, beam, 0, T - beam / 2, Z - beam / 2, ['-u', '+u']);
  cube(frame.white, L, beam, beam, 0, T - beam / 2, -Z + beam / 2, ['-u', '+u']);
  cube(frame.white, beam, beam, 2 * Z - 2 * beam, L / 2 - beam / 2, T - beam / 2, 0, ['-w', '+w']);
  cube(frame.white, beam, beam, 2 * Z - 2 * beam, -L / 2 + beam / 2, T - beam / 2, 0, ['-w', '+w']);
  const wy = T + WHEEL.up * s;                                    // the sheaves' axle, and the overhead beam's middle
  const wx = L / 2 + WHEEL.off * s;                               // the sheaves' middles along the beam
  cube(frame.white, 2 * wx - WHEEL.w * s, beam * 0.9, beam * 0.9, 0, wy, 0);
  for (const x of [-1, 1]) {
    cube(frame.white, beam * 0.8, wy - T, beam * 0.8, x * (L / 2 - beam / 2), T + (wy - T) / 2 - beam * 0.4, 0, ['-v', '+v']);
    for (const z of [-1, 1]) rod(frame.white, [x * (L / 2 - beam / 2), T, z * Z * 0.55], [x * (L / 2 - beam * 1.6), wy - beam * 0.3, 0], 0.016 * s, room ? 8 : 4);
  }
  cube(frame.white, beam, beam * 0.8, 2 * G + 2 * post, -L / 2 + beam / 2, GH + beam * 0.4, 0, ['-w', '+w']);
  const rail = 0.04 * s;
  cube(frame.white, L, rail, rail, 0, K, Z - rail / 2, ['-u', '+u']);
  cube(frame.white, L, rail, rail, 0, K, -Z + rail / 2, ['-u', '+u']);
  for (const z of [1, -1]) cube(frame.white, rail, rail, Z - G - post, -L / 2 + rail / 2, K, z * (G + post + (Z - G - post) / 2), ['-w', '+w']);
  // The flat bars that panel the mesh on each long side: three uprights and a middle rail (19).
  for (const z of [Z - post / 2, -Z + post / 2]) {
    for (const x of [-L / 4, 0, L / 4]) cube(frame.white, 0.035 * s, K, 0.016 * s, x, K / 2, z, ['-v', '+v']);
    cube(frame.white, L - 2 * post, 0.03 * s, 0.016 * s, 0, K / 2, z, ['-u', '+u']);
  }
  // The sheaves' axles through the beam's ends.
  for (const x of [-1, 1]) rod(frame.steel, [x * (L / 2 - beam), wy, 0], [x * (wx + WHEEL.w * s * 0.6), wy, 0], 0.018 * s, 5);
  if (room) {
    // The handrail inside each long side, at the mesh's top: one tube bent back to the side at its
    // ends, on stand-offs between.
    for (const z of [Z - 0.09 * s, -Z + 0.09 * s]) {
      const [y, back, end] = [K - 0.03 * s, z + Math.sign(z) * 0.07 * s, L / 2 - 0.12 * s];
      pipe(frame.steel, [[-end, y, back], [-end, y, z], [end, y, z], [end, y, back]], 0.016 * s, 12);
      for (const x of [-L / 4, 0, L / 4]) rod(frame.steel, [x, y, z], [x, y, back], 0.01 * s, 8);
    }
  }
  meshes(walls, frame, mats, 'cage-frame');

  // The mesh: both long sides and the outboard end either side of the gate, to the rail.
  const weave = bin();
  const panel = (a, b, y0, y1) => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    quad(weave, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [0, 0, 1], [[0, 0], [(long * 2) / s, 0], [(long * 2) / s, ((y1 - y0) * 2) / s], [0, ((y1 - y0) * 2) / s]]);
  };
  panel([-L / 2, Z - post / 2], [L / 2, Z - post / 2], 0, K);
  panel([-L / 2, -Z + post / 2], [L / 2, -Z + post / 2], 0, K);
  panel([-L / 2 + post / 2, G + post], [-L / 2 + post / 2, Z], 0, K);
  panel([-L / 2 + post / 2, -Z], [-L / 2 + post / 2, -G - post], 0, K);
  mesh(walls, weave, mats.mesh, 'hn-cage-mesh');

  // The gate: a frame with mesh to the rail's height, a diagonal brace and a latch at its free end,
  // on its +z post.
  const gate = new THREE.Group();
  gate.position.set(-L / 2 + post / 2, 0, G);
  walls.add(gate);
  const leaf = { white: bin(), yellow: bin() };
  const gw = 2 * G - 0.02 * s;
  const gr = 0.035 * s;
  cube(leaf.white, gr, K, gr, 0, K / 2 + 0.03 * s, -gr / 2);
  cube(leaf.white, gr, K, gr, 0, K / 2 + 0.03 * s, -gw + gr / 2);
  cube(leaf.white, gr, gr, gw, 0, 0.03 * s + gr / 2, -gw / 2);
  cube(leaf.white, gr, gr, gw, 0, K + 0.03 * s - gr / 2, -gw / 2);
  rod(leaf.white, [0, 0.06 * s, -gr], [0, K, -gw + gr], 0.012 * s, room ? 8 : 4);
  cube(leaf.yellow, 0.05 * s, 0.12 * s, 0.05 * s, -0.02 * s, K * 0.7, -gw + 0.01 * s);
  cube(leaf.yellow, 0.012 * s, 0.03 * s, gw - 0.08 * s, -gr / 2 - 0.006 * s, K + 0.03 * s - gr / 2, -gw / 2, ['+u']);
  meshes(gate, leaf, mats, 'cage-gate');
  const gmesh = bin();
  quad(gmesh, [[0, 0.05 * s, -gr], [0, 0.05 * s, -gw + gr], [0, K, -gw + gr], [0, K, -gr]], [1, 0, 0], [[0, 0], [(gw * 2) / s, 0], [(gw * 2) / s, (K * 2) / s], [0, (K * 2) / s]]);
  mesh(gate, gmesh, mats.mesh, 'hn-cage-gate-mesh');

  // A grooved sheave at each end of the overhead beam, its axle along the beam (19). Each end's rope
  // comes down from one boom, round under its sheave and back up to the other: the four falls.
  // `corners` are where the falls leave the sheaves' rims: outboard +z, outboard -z, inboard +z,
  // inboard -z.
  const wheel = sheaveGeometry(WHEEL.r * s, WHEEL.w * s, room ? 32 : 8);
  for (const x of [-wx, wx]) {
    const made = new THREE.Mesh(wheel, mats.sheave);
    made.rotation.z = PI / 2;
    made.position.set(x, wy, 0);
    made.name = 'hn-cage-sheave';
    walls.add(made);
  }
  const corners = [[-wx, 1], [-wx, -1], [wx, 1], [wx, -1]].map(([x, z]) => [x, wy, z * WHEEL.r * s * 0.85]);
  return { carrier, body, walls, gate, corners };
}

// Which of the cage's lifting eyes hangs under a sheave at x (outboard or inboard) and on side z.
const eyeOf = (outboard, z) => (outboard ? 0 : 2) + (z > 0 ? 0 : 1);

///////////////
// The crew hatch's door, hull or room
///////////////

// The pressure door at scale `s`, built on its hinge: the hinge line along z at the origin, the door
// standing up the local +y from it (shut), its outer face toward local -x and its padded inner face
// toward +x. Turned PI / 2 about z it lies flat as the gangway, the padded face up. Its two handrails
// stand on the inner face's edges and fold flat onto it as it shuts.
function hatchDoor(mats, s, { room = null } = {}) {
  const T = DOOR.thick * s;
  const L = DOOR.long * s;
  const W = DOOR.wide * s - 0.02 * s;
  const r = DOOR.corner * s;
  const hinge = new THREE.Group();
  room?.add(hinge);
  const outline = rrect(W, L - 0.01 * s, r, 3, 0, L / 2);
  const at = (d) => (u, v) => [d, v, u];
  const slab = { paint: bin(), dark: bin(), steel: bin() };
  const cover = bin();
  if (room) {
    // The slab with its edges rolled, and on its inner face a cushion with a rolled edge in a rim.
    const high = L - 0.01 * s;
    const off = (u, v, d) => [d, v, u];
    const e = 0.014 * s;
    fan(slab.paint, rrect(W - 2 * e, high - 2 * e, r - e, 8, 0, L / 2), at(0), [-1, 0, 0]);
    moulding(slab.dark, W, high, r, off, [...turn(-e, e, e, -PI / 2), ...turn(-e, T - e, e, 0), [-0.055 * s, T]], { cv: L / 2, n: 8 });
    const [pw, ph, roll] = [W - 0.08 * s, L - 0.12 * s, 0.022 * s];
    moulding(cover, pw, ph, r * 0.7, off, [[0, T - 0.002], [0, T + 0.003 * s], ...turn(-roll, T + 0.003 * s, roll, 0, 5)], { cv: L / 2, n: 8 });
    fan(cover, rrect(pw - 2 * roll, ph - 2 * roll, r * 0.7 - roll, 8, 0, L / 2), at(T + 0.025 * s), [1, 0, 0]);
  } else {
    fan(slab.paint, outline, at(0), [-1, 0, 0]);
    sides(slab.dark, outline, (u, v, d) => [d, v, u], 0, T);
    // The padded cover on the inner face, inset in a rim.
    const pad = rrect(W - 0.08 * s, L - 0.12 * s, r * 0.7, 3, 0, L / 2);
    band(slab.dark, outline, pad, at(T), [1, 0, 0]);
    sides(slab.dark, pad, (u, v, d) => [d, v, u], T, T + 0.025 * s);
    fan(cover, pad, at(T + 0.025 * s), [1, 0, 0]);
  }
  if (room) pipe(slab.steel, [[T + 0.03 * s, L * 0.42, -0.12 * s], [T + 0.1 * s, L * 0.42, -0.12 * s], [T + 0.1 * s, L * 0.42, 0.12 * s], [T + 0.03 * s, L * 0.42, 0.12 * s]], 0.012 * s, 6);
  const up = ((GLASS.hatch.y - M) / GROW + DOOR.thick) * s;        // the port's height up the door
  const pr = (GLASS.hatch.r / GROW) * s;
  const sidesOf = room ? 32 : 12;
  if (room) for (const x of [-0.012 * s, T + 0.022 * s]) pour(slab.steel, new THREE.TorusGeometry(pr + 0.012 * s, 0.011 * s, 8, 32), stand([x, up, 0], [0, PI / 2, 0]));
  meshes(hinge, slab, mats, 'hatch-door');
  mesh(hinge, cover, room ? mats.cover : mats.gasket, 'hn-hatch-cover');
  // The hinge knuckles on the sill, and the port: a ring through the door, glass in it.
  for (const z of [-W / 3, W / 3]) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.16 * s, room ? 24 : 8), mats.steel);
    k.rotation.x = PI / 2;
    k.position.set(0.02 * s, 0.02 * s, z);
    hinge.add(k);
  }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(pr + 0.025 * s, pr + 0.025 * s, T + 0.05 * s, sidesOf, 1, true), mats.steel);
  ring.rotation.z = PI / 2;
  ring.position.set(T / 2, up, 0);
  hinge.add(ring);
  for (const [x, turn] of [[-0.004 * s, -PI / 2], [T + 0.03 * s, PI / 2]]) {
    const pane = new THREE.Mesh(new THREE.CircleGeometry(pr, sidesOf), mats.glass);
    pane.rotation.y = turn;
    pane.position.set(x, up, 0);
    hinge.add(pane);
  }
  // The handrails: each on its own hinge along the door's edge, two stanchions, a top rail and a knee
  // rail, standing off the inner face.
  const rails = [];
  for (const side of [1, -1]) {
    const fold = new THREE.Group();
    fold.position.set(T, 0, side * (W / 2 - 0.035 * s));
    fold.userData.side = side;
    hinge.add(fold);
    const into = { steel: bin(), yellow: bin() };
    const high = 0.9 * s;
    const ends = [0.16 * s, L - 0.12 * s];
    if (room) {
      // One tube, up from the door's edge, along and down again.
      pipe(into.steel, [[0, ends[0], 0], [high, ends[0], 0], [high, ends[1], 0], [0, ends[1], 0]], 0.019 * s, 14);
    } else {
      for (const b of ends) rod(into.steel, [0, b, 0], [high, b, 0], 0.016 * s, 5);
      rod(into.steel, [high, ends[0], 0], [high, ends[1], 0], 0.02 * s, 6);
    }
    rod(into.steel, [high * 0.5, ends[0], 0], [high * 0.5, ends[1], 0], 0.013 * s, 5);
    for (const b of ends) cube(into.yellow, 0.04 * s, 0.06 * s, 0.04 * s, 0.02 * s, b, 0);
    meshes(fold, into, mats, 'gangway-rail');
    rails.push(fold);
  }
  return { hinge, rails, L, T, W };
}

// Lay a door open by `k` (0 shut to 1 down as the gangway); `shut` is the angle it stands at shut.
function swingDoor(door, k, shut = 0) {
  door.hinge.rotation.z = lerp(shut, PI / 2 - 0.0015, smooth(clamp(k)));
  const fold = ease(0.55, 0.95, k);
  for (const rail of door.rails) rail.rotation.y = rail.userData.side * (PI / 2) * (1 - fold);
}

// The outer corners of a door's free end, in its parent's frame: where the stays take hold.
const doorEnds = (door) => [-1, 1].map((side) => within(door.hinge, door.hinge.parent, [0, door.L, side * (door.W / 2 - 0.02)]));

///////////////
// The hatch's frame, hull or room
///////////////

// The dark gasketed frame round the opening, in the face's own terms: `at(u, v, d)`, u across (z), v
// up from the sill, d out from the face. A band `wide` round the opening standing `proud`, its
// sides, its reveal back into the face, and the rubber seal inside it.
function hatchFrame(into, s, at, { proud, wide, room = false }) {
  const W = DOOR.wide * s;
  const h = SEEN * s;
  if (room) {
    // A cast frame with rolled edges and the seal a round bead of rubber seated in its inner edge.
    const [e, bead, foot] = [0.026, 0.02, proud - 0.012];
    moulding(into.dark, W, h, DOOR.corner * s, at, [[wide, 0], ...turn(wide - e, proud - e, e, 0), ...turn(2 * bead + 0.012, foot, 0.012, PI / 2, 3), [2 * bead - 0.004, foot]]);
    moulding(into.gasket, W, h, DOOR.corner * s, at, [...turn(bead, foot, bead, 0), ...turn(bead, foot, bead, PI / 2), [0, -0.04 * s]]);
    return;
  }
  const out = at(0, 0, 1).map((v, k) => v - at(0, 0, 0)[k]);
  const inner = rrect(W, h, DOOR.corner * s, 3, 0, h / 2);
  const outer = rrect(W + 2 * wide, h + 2 * wide, DOOR.corner * s + wide, 3, 0, h / 2);
  band(into.dark, outer, inner, (u, v) => at(u, v, proud), out);
  sides(into.dark, outer, at, 0, proud);
  sides(into.dark, inner, at, -0.04 * s, proud, -1);
  const seal = rrect(W + 0.05 * s, h + 0.05 * s, DOOR.corner * s + 0.025 * s, 3, 0, h / 2);
  band(into.gasket, seal, inner, (u, v) => at(u, v, proud + 0.006 * s), out);
}

///////////////
// Outside: the hull's lift
///////////////

// The face's own frame at the sill, leaning as the crew section's faces lean: u across (z), v up the
// face from the sill, d out from it.
const UP_FACE = [Math.sin(LEAN), Math.cos(LEAN), 0];
const OUT_FACE = [-Math.cos(LEAN), Math.sin(LEAN), 0];
const ACROSS = [0, 0, 1];
const onFace = (u, v, d = 0) => [faceX(SILL) + v * UP_FACE[0] + d * OUT_FACE[0], SILL + v * UP_FACE[1] + d * OUT_FACE[1], u];

// Where the hull's lift is seen from inside: the cage's column and the gangway's run, and the decks.
// Pictures taken from there leave out the hull's own cage, falls and gangway, which the room has.
const inShaft = ([x, y, z]) => x > CAGE.x0 - 0.02 && x < faceX(SILL) + 0.15 && Math.abs(z) < CAGE.z + 0.35 && y > -0.5 && y < SILL + CAGE.high + 0.6;
const aboard = (e) => inShaft(e) || inCrew(e);

// The booms: each a lattice on a hinge pin standing off the face, a chord top and bottom, the bottom
// one running on out over the cage, the lacing between, a sheave block hanging under the chord over
// each end of the cage, its cheeks either side of the rope, and the running line along the top chord
// back to the winch. To stow, each rolls on its pin's knuckle so its lattice lies in the face's
// plane, outboard of the hatch, and swings down flat against the face (pose: the roll about the
// boom's own x first, then the swing about the pin's z, so the Euler order is ZYX).
function booms(lift, mats) {
  return [-1, 1].map((side) => {
    const boom = new THREE.Group();
    boom.position.set(PIN_X, BOOM.y, side * BOOM.z);
    boom.rotation.order = 'ZYX';
    boom.userData.side = side;
    lift.add(boom);
    const into = { boom: bin(), steel: bin(), yellow: bin() };
    const depth = (d) => lerp(DEPTH[0], DEPTH[1], d / SPAN);
    cube(into.boom, SPAN, 0.08, 0.08, -SPAN / 2, 0, 0);
    rod(into.boom, [0, DEPTH[0], 0], [-SPAN + 0.05, DEPTH[1], 0], 0.035, 4);
    const bays = 6;
    for (let i = 0; i <= bays; i += 1) {
      const d = (i / bays) * (SPAN - 0.05);
      rod(into.boom, [-d, 0.04, 0], [-d, depth(d), 0], 0.02, 3);
      if (i < bays) {
        const d2 = ((i + 1) / bays) * (SPAN - 0.05);
        rod(into.boom, [-d, 0.04, 0], [-d2, depth(d2), 0], 0.016, 3);
      }
    }
    for (const x of ENDS_X) {
      const d = PIN_X - x;
      for (const dx of [0.045, -0.045]) cube(into.yellow, 0.012, 0.18, 0.2, -d + dx, -0.07, 0, ['+v']);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 8), mats.sheave);
      wheel.rotation.z = PI / 2;
      wheel.position.set(-d, SHEAVE + 0.075 - BOOM.y, 0);
      boom.add(wheel);
    }
    rod(into.steel, [0.02, DEPTH[0] + 0.05, 0], [-SPAN + 0.1, DEPTH[1] + 0.05, 0], 0.01, 3);
    meshes(boom, into, mats, 'boom');
    return boom;
  });
}

// The hinge brackets at the booms' roots, two cheeks round each pin on a base plate; the winch
// between them, its drum, flanges, motor and wire; and the stays' feet.
function boomRoots(lift, mats) {
  const into = { accent: bin(), dark: bin(), steel: bin() };
  const axes = [OUT_FACE, UP_FACE, ACROSS];
  for (const side of [-1, 1]) {
    const z = side * BOOM.z;
    block(into.dark, [faceX(BOOM.y) - 0.015, BOOM.y + 0.05, z], axes, [0.015, 0.3, 0.12]);
    for (const dz of [-0.065, 0.065]) block(into.accent, [faceX(BOOM.y) - ROOT / 2 - 0.02, BOOM.y + 0.03, z + dz], axes, [ROOT / 2 + 0.03, 0.12, 0.012]);
    rod(into.steel, [PIN_X, BOOM.y, z - 0.09], [PIN_X, BOOM.y, z + 0.09], 0.025, 8);
    block(into.dark, [faceX(BOOM.y - 1.5) - 0.03, BOOM.y - 1.5, z], axes, [0.03, 0.1, 0.07]);
  }
  const drumY = BOOM.y + 0.32;
  const drumX = faceX(drumY) - 0.2;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.62, 12), mats.dark);
  drum.rotation.x = PI / 2;
  drum.position.set(drumX, drumY, 0);
  lift.add(drum);
  for (const z of [-0.33, 0.33]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12), mats.yellow);
    flange.rotation.x = PI / 2;
    flange.position.set(drumX, drumY, z);
    lift.add(flange);
    block(into.dark, [faceX(drumY) - 0.1, drumY - 0.04, z * 1.12], axes, [0.1, 0.17, 0.02]);
  }
  block(into.dark, [drumX - 0.02, drumY, 0.48], [[1, 0, 0], [0, 1, 0], ACROSS], [0.13, 0.13, 0.1]);
  for (let k = -0.25; k <= 0.26; k += 0.1) rod(into.steel, [drumX - 0.124, drumY - 0.08, k], [drumX - 0.124, drumY + 0.08, k + 0.05], 0.006, 3);
  meshes(lift, into, mats, 'boom-root');
}

// What stands in the recess under the hatch the cage folds into. The hull cuts the recess, its lip,
// sides and back, RECESS.deep into the face (hull.js recessIn); in it, on its back, are the guide
// rails the folded cage runs up on, the stops at their tops and the yellow latches that hold it.
// Returns the rails, which also watch for the hull being shown with no berth under it (outside).
function recess(lift, mats) {
  const into = { dark: bin(), yellow: bin() };
  const rails = bin();
  const [r0, r1] = RECESS.y;
  const back = -RECESS.deep;                                      // the recess's back, out from the face
  const at = (y, z, d) => [faceX(y) + d * OUT_FACE[0], y + d * OUT_FACE[1], z];
  const axes = [OUT_FACE, UP_FACE, ACROSS];
  const ym = (r0 + r1) / 2;
  for (const z of [-0.5, 0.5]) {
    block(rails, at(ym, z, back + 0.025), axes, [0.025, (r1 - r0) / 2 - 0.05, 0.02], ['-u']);
    block(into.dark, at(r1 - 0.08, z, back + 0.05), axes, [0.05, 0.04, 0.045], ['-u']);
    block(into.yellow, at(r0 + 0.1, z * 1.3, back + 0.04), axes, [0.04, 0.05, 0.04], ['-u']);
  }
  meshes(lift, into, mats, 'recess');
  return mesh(lift, rails, mats.steel, 'hn-recess-rails');
}

// The crew hatch on the face: its gasketed frame, the lifting lugs over it and the stays' lugs. The
// lit airlock seen through the opening is the hull's own (hull.js hatchIn), so nothing is laid over it.
function hatchOutside(lift, mats) {
  const into = { dark: bin(), gasket: bin(), steel: bin() };
  hatchFrame(into, 1, onFace, { proud: 0.05, wide: 0.09 });
  const axes = [OUT_FACE, UP_FACE, ACROSS];
  for (const u of [-0.32, 0.32]) {
    block(into.steel, onFace(u, SEEN + 0.18, 0.03), axes, [0.03, 0.05, 0.02]);
    rod(into.steel, onFace(u, SEEN + 0.2, 0.06), onFace(u, SEEN + 0.26, 0.06), 0.012, 4);
  }
  for (const side of [-1, 1]) block(into.dark, onFace(side * 0.55, STAY_AT, 0.02), axes, [0.02, 0.04, 0.025]);
  meshes(lift, into, mats, 'hatch-frame');
}

// The fallback ladders: up the side of the -60 degree fin from its strut's top to its root, and up
// the -x face beside the recess to the sill, each two rails with round rungs on stand-offs, as on a
// lander's leg (24); two step bars on the fin's strut; and the grab rails beside the hatch.
function ladders(lift, mats) {
  const into = { rung: bin(), steel: bin(), yellow: bin() };
  const a = RUNGS.fin;
  const radial = [Math.sin(a), 0, Math.cos(a)];
  const side = [-Math.cos(a), 0, Math.sin(a)];                 // the fin's side toward the hatch
  const half = (r) => lerp(FINS.thick[0], FINS.thick[1], (r - FINS.root.r) / (FINS.tip.r - FINS.root.r)) / 2;
  const finAt = (r, y, off) => [0, 1, 2].map((k) => radial[k] * r + side[k] * (half(r) + off) + (k === 1 ? y : 0));
  const faceAt = (z, y, off) => [faceX(y) - off, y, z];
  const run = (at, from, to, across, stand, wide) => {
    const steps = Math.floor((to[1] - from[1]) / RUNGS.pitch);
    const p = (k, off, s) => {
      const f = k / steps;
      const base = at(lerp(from[0], to[0], f), lerp(from[1], to[1], f), off);
      return [0, 1, 2].map((i) => base[i] + across[i] * s * wide);
    };
    for (const s of [-1, 1]) {
      rod(into.rung, p(0, stand, s), p(steps, stand, s), 0.016, 4);
      for (const k of [0, steps]) rod(into.steel, p(k, 0, s), p(k, stand, s), 0.012, 3);
    }
    for (let k = 0; k <= steps; k += 1) rod(into.rung, p(k, stand, -1), p(k, stand, 1), 0.014, 3);
  };
  run(finAt, [4.15, 1.2], [2.1, 7.3], radial, 0.09, 0.17);
  run(faceAt, [1.05, 7.8], [1.05, SILL - 0.25], ACROSS, 0.1, 0.16);
  for (const y of [0.35, 0.65]) {
    const at = [0, 1, 2].map((k) => radial[k] * FINS.strut.r + side[k] * 0.09 + (k === 1 ? y : 0));
    block(into.yellow, at, [radial, [0, 1, 0], side], [0.1, 0.015, 0.03]);
  }
  for (const sgn of [-1, 1]) {
    const z = sgn * 0.78;
    rod(into.steel, onFace(z, 0.25, 0.08), onFace(z, SEEN - 0.1, 0.08), 0.016, 5);
    for (const v of [0.25, SEEN - 0.1]) rod(into.steel, onFace(z, v, 0), onFace(z, v, 0.08), 0.012, 3);
  }
  meshes(lift, into, mats, 'rungs');
}

export function outside(g, m, view) {
  const mats = hullSurfaces(m);
  const lift = new THREE.Group();
  lift.name = 'hn-lift';
  g.add(lift);
  const own = { lift, k: 1, ajar: 0, last: null, posed: null, lamp: null };

  own.booms = booms(lift, mats);
  own.spreader = beam(lift, mats.boom, 0.1);
  own.spreader.name = 'hn-boom-spreader';
  boomRoots(lift, mats);
  own.stays = [-1, 1].map(() => line(lift, mats.boom, 0.03));
  own.stayFoot = [-1, 1].map((side) => [faceX(BOOM.y - 1.5) - 0.06, BOOM.y - 1.5, side * BOOM.z]);

  // The cage on its four falls.
  own.cage = cage(mats, 1);
  lift.add(own.cage.carrier);
  own.falls = [];
  for (const boom of own.booms) {
    for (const x of ENDS_X) own.falls.push({ boom, at: [x - PIN_X, SHEAVE - BOOM.y, 0], eye: eyeOf(x < (CAGE.x0 + CAGE.x1) / 2, boom.position.z), made: line(lift, mats.cable, 0.012) });
  }

  // The recess's rails watch, each picture, for the hull shown with no berth under it: a hull built
  // afresh for orbit (voyage.js cross) or a picture of one, which no idle drives and whose ground
  // equipment is put out of sight (index.js hideGround). Its lift is stowed there, all at once.
  own.ground = g.children.filter((child) => child.userData.ground);
  const rails = recess(lift, mats);
  rails.frustumCulled = false;
  rails.onBeforeRender = () => {
    if (own.k !== 0 && offBerth(own)) stow(0, own, {}, true, 0);
  };
  hatchOutside(lift, mats);
  own.door = hatchDoor(mats, 1);
  own.door.hinge.position.set(...onFace(0, -DOOR.thick, 0.008));
  lift.add(own.door.hinge);
  own.gangStays = [-1, 1].map(() => line(lift, mats.steel, 0.01));
  own.gangAnchor = [-1, 1].map((side) => onFace(side * 0.55, STAY_AT, 0.04));
  ladders(lift, mats);

  lift.traverse((part) => {
    if (part.isMesh && part.material !== mats.mesh && !part.material.transparent) part.castShadow = true;
  });
  // What the room has of its own is left out of pictures taken from inside it.
  if (view) for (const part of [own.cage.carrier, own.door.hinge, ...own.falls.map((fall) => fall.made), ...own.gangStays]) watched(part, view, aboard);
  stow(0, own, {}, true, 1);
  return own;
}

// Whether the hull is shown with no berth under it: it has ground equipment and all of it is out of
// sight. On the berth it stands round the hull, and in flight it is left standing on the berth.
const offBerth = (own) => own.ground.length > 0 && own.ground.every((item) => !item.visible);

// The hull's lift at `k` (0 stowed, 1 down on the deck), and its gate open by `own.ajar` once down.
// Letting it down: the hatch drops into the gangway, the booms swing out, the cage comes out of its
// recess under the boom heads and unfolds, and it is lowered to the deck. Stowing is the same the
// other way.
function pose(own, k) {
  const opened = ease(0, 0.22, k);
  swingDoor(own.door, opened, -LEAN);
  // The booms roll their lattices out of the face's plane while they hang, then swing out level.
  const roll = ease(0.12, 0.2, k);
  const out = ease(0.18, 0.4, k);
  for (const boom of own.booms) {
    boom.rotation.x = boom.userData.side * (PI / 2) * (1 - roll);
    boom.rotation.z = lerp(PI / 2 - LEAN, 0, out);
  }
  const box = own.cage;
  const come = ease(0.4, 0.55, k);
  const unfold = ease(0.55, 0.65, k);
  const lower = ease(0.65, 1, k);
  const high = SHEAVE - CAGE.high - 0.18;
  // Stowed, the cage stands on its inboard end in the recess, its floor's underside flush with the
  // face and its folded sides and sheaves toward the recess's back.
  const stowAt = [faceX(STOW.y) - STOW.d * OUT_FACE[0], STOW.y - STOW.d * OUT_FACE[1]];
  box.carrier.position.set(lerp(stowAt[0], CAGE.x1, come), lerp(stowAt[1], lerp(high, CAGE.floor, lower), come), 0);
  box.carrier.rotation.z = lerp(-PI / 2 - LEAN, 0, come);
  box.walls.scale.y = lerp(0.05, 1, unfold);
  box.gate.rotation.y = -OPEN * smooth(clamp(own.ajar)) * ease(0.97, 1, k);
  own.lift.updateMatrixWorld(true);
  // The stays under the booms, the falls from the sheaves to the cage's lifting eyes, and the
  // gangway's stays from its outer corners up to the face.
  own.booms.forEach((boom, i) => stretch(own.stays[i], own.stayFoot[i], within(boom, own.lift, [-SPAN * 0.55, 0, 0])));
  const tips = own.booms.map((boom) => within(boom, own.lift, [-SPAN + 0.06, 0, 0]));
  const across = unit(tips[1].map((v, i) => v - tips[0][i]));
  stretch(own.spreader, tips[0].map((v, i) => v - across[i] * 0.08), tips[1].map((v, i) => v + across[i] * 0.08));
  for (const fall of own.falls) {
    stretch(fall.made, within(fall.boom, own.lift, fall.at), within(box.body, own.lift, box.corners[fall.eye]));
    fall.made.visible = fall.made.visible && k > 0.47;
  }
  doorEnds(own.door).forEach((end, i) => stretch(own.gangStays[i], end, own.gangAnchor[i]));
  if (own.lamp) own.lamp.visible = k >= 0.999;
}

// Stowed while the owner is up in the crew decks or the ship is off its berth; let down while it is
// on its berth and the owner is in the airlock, in the lift or out on the porch. The flying hull
// (instant) is put straight into its pose, `at`, and never writes STATE.deployed.
export function stow(t, own, drive = {}, instant = false, at = 0) {
  if (!own?.cage) {
    if (!instant) STATE.deployed = 1;
    return;
  }
  if (instant) {
    own.k = at;
    own.last = null;
    pose(own, at);
    own.posed = at;
    return;
  }
  const phase = drive.phase ?? 'docked';
  const crew = ['mid', 'bay', 'flight'].includes(drive.zone);
  const want = phase !== 'docked' || crew ? 0 : 1;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  own.k = clamp(own.k + (want ? 1 : -1) * (dt / SECONDS));
  if (own.posed !== own.k) {
    pose(own, own.k);
    own.posed = own.k;
  }
  STATE.deployed = own.k;
}

// The cage's gate, on the hull (once the lift is down) and in the room (with the cage at the deck).
export function doors(ajar, own, room) {
  if (own?.cage) {
    own.ajar = ajar;
    own.cage.gate.rotation.y = -OPEN * smooth(clamp(ajar)) * ease(0.97, 1, own.k);
  }
  if (room?.cage) {
    room.ajar = ajar;
    roomGate(room);
  }
}

///////////////
// The room: the lift
///////////////

// The room's gate opens only with the cage at the deck.
function roomGate(own) {
  const low = 1 - smooth(clamp((own.cage.carrier.position.y - DECKS.cage) / 0.3));
  own.cage.gate.rotation.y = -OPEN * smooth(clamp(own.ajar)) * low;
}

// A window plane through four corners, which shows the world outside (world/outside.js).
let paneGlass = null;
function pane(zone, corners) {
  paneGlass ??= basic('#9FC3D8', { opacity: 0.12, fog: false, side: THREE.DoubleSide });
  const into = bin();
  quad(into, corners, [0, 0, 1]);
  const made = mesh(zone, into, paneGlass, 'hn-shaft-glass');
  made.userData.outside = 'window';
  return made;
}

// The window planes round the cage's column and the gangway's run, so the hull and the hangar are
// seen all round as the cage rides and from the gangway: the column's outboard side, its two long
// sides and its inboard side under the gangway, its floor under the cage at the deck; the gangway's
// sides, floor and roof over both; and the hull's face round the hatch, cut where the hatch is.
function shaftGlass(zone) {
  const [x0, x1] = S.x;
  const xf = H.x + 0.004;
  const z = S.z;
  const top = S.top;
  const low = M - 0.5;
  const hw = H.wide / 2;
  const hh = M + SEEN * GROW + 0.08;
  pane(zone, [[x0, 0, -z], [x0, 0, z], [x0, top, z], [x0, top, -z]]);
  for (const s of [-1, 1]) {
    pane(zone, [[x0, 0, s * z], [x1, 0, s * z], [x1, top, s * z], [x0, top, s * z]]);
    pane(zone, [[x1, low, s * z], [xf, low, s * z], [xf, top, s * z], [x1, top, s * z]]);
  }
  pane(zone, [[x1, 0, -z], [x1, 0, z], [x1, low, z], [x1, low, -z]]);
  pane(zone, [[x0, 0, -z], [x1, 0, -z], [x1, 0, z], [x0, 0, z]]);
  pane(zone, [[x1, low, -z], [xf, low, -z], [xf, low, z], [x1, low, z]]);
  pane(zone, [[x0, top, -z], [xf, top, -z], [xf, top, z], [x0, top, z]]);
  pane(zone, [[xf, low, -z], [xf, low, z], [xf, M, z], [xf, M, -z]]);
  pane(zone, [[xf, hh, -z], [xf, hh, z], [xf, top, z], [xf, top, -z]]);
  pane(zone, [[xf, M, hw], [xf, M, z], [xf, hh, z], [xf, hh, hw]]);
  pane(zone, [[xf, M, -z], [xf, M, -hw], [xf, hh, -hw], [xf, hh, -z]]);
}

// The call box on the cage's inboard +z post, facing the owner: UP and DOWN, each lit when it can be
// worked, and its plate.
function callBox(body, mats, own) {
  const Z = CAGE.z * GROW;
  const [cx, cy, cz] = [CALL[0] - C.mid, CALL[1] - DECKS.cage, CALL[2]];
  const into = { dark: bin(), steel: bin() };
  soft(into.dark, 0.08, 0.3, 0.17, 0.012, cx + 0.04, cy, cz, 3);
  for (const dy of [-0.08, 0.1]) rod(into.steel, [cx + 0.06, cy + dy, cz + 0.085], [cx + 0.06, cy + dy, Z - 0.03], 0.012, 10);
  for (const y of [0.34, 0.64]) pour(into.steel, new THREE.TorusGeometry(0.031, 0.006, 10, 28), stand([cx - 0.002, cy + 0.135 - 0.27 * y, cz], [0, PI / 2, 0]));
  meshes(body, into, mats, 'call-box');
  sign(body, 0.15, 0.27, (pen, w, h) => {
    pen.fillStyle = '#2B3036';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#59616B';
    pen.lineWidth = w * 0.03;
    pen.strokeRect(w * 0.04, h * 0.03, w * 0.92, h * 0.94);
    text(pen, 'LIFT', w / 2, h * 0.11, { font: fitFont(pen, 'LIFT', w * 0.7, Math.round(h * 0.09), FONT, 800, 2), color: '#E6E8E4', align: 'center', base: 'middle', track: '2px' });
    for (const [word, y] of [['UP', 0.34], ['DOWN', 0.64]]) {
      pen.fillStyle = '#14171A';
      pen.beginPath();
      pen.arc(w / 2, h * y, w * 0.27, 0, 2 * PI);
      pen.fill();
      text(pen, word, w / 2, h * (y + 0.14), { font: fitFont(pen, word, w * 0.8, Math.round(h * 0.055), FONT, 700), color: '#B9C2CB', align: 'center', base: 'middle' });
    }
    text(pen, 'HN-7', w / 2, h * 0.92, { font: fitFont(pen, 'HN-7', w * 0.6, Math.round(h * 0.05), FONT, 700), color: '#8F99A3', align: 'center', base: 'middle' });
  }, { x: cx - 0.0005, y: cy, z: cz, ry: -PI / 2, ppm: 900 });
  own.buttons = {};
  for (const [name, colour, y] of [['up', LAMPS.green, 0.34], ['down', LAMPS.amber, 0.64]]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.027, 0.016, 28), basic(colour, { fog: false }));
    cap.rotation.z = PI / 2;
    cap.position.set(cx - 0.008, cy + 0.135 - 0.27 * y, cz);
    cap.userData.lit = new THREE.Color(colour);
    body.add(cap);
    own.buttons[name] = cap;
  }
}

// The lamp in the cage's overhead, a caged bulkhead fitting beside the beam, with its light.
function cageLamp(body, mats) {
  const y = CAGE.high * GROW - 0.03;
  const into = { dark: bin(), steel: bin() };
  soft(into.dark, 0.3, 0.06, 0.16, 0.02, 0, y, 0.16, 3);
  for (const dx of [-0.1, 0, 0.1]) pipe(into.steel, [[dx, y - 0.02, 0.08], [dx, y - 0.045, 0.08], [dx, y - 0.045, 0.24], [dx, y - 0.02, 0.24]], 0.005, 8);
  meshes(body, into, mats, 'cage-lamp');
  const lens = new THREE.Mesh(roundedBox(0.24, 0.02, 0.1, 0.01, 2), mats.lamp);
  lens.position.set(0, y - 0.026, 0.16);
  body.add(lens);
  const light = new THREE.PointLight(LAMPS.white, 4.5, 7, 1.5);
  light.position.set(0, y - 0.25, 0.1);
  body.add(light);
}

// The booms' heads over the column, their sheave blocks, and the spreader across their tips, as the
// hull has them: the room's falls run up to them.
function roomBooms(zone, mats) {
  const into = { boom: bin(), yellow: bin(), steel: bin() };
  const sheaves = [];
  const y = BOOM.y * GROW;
  const r = 0.075 * GROW;
  const wheel = sheaveGeometry(r, 0.06 * GROW, 28);
  for (const sgn of [-1, 1]) {
    const z = sgn * BOOM.z * GROW;
    cube(into.boom, C.x[1] - C.x[0] + 0.45, 0.108, 0.108, C.mid, y, z);
    for (const x of ENDS_X.map((v) => v * GROW)) {
      // The sheave block: two cheeks either side of the rope, the axle through them, the sheave.
      for (const dx of [0.06, -0.06]) cube(into.yellow, 0.016, 0.24, 0.27, x + dx, y - 0.095, z, ['+v']);
      rod(into.steel, [x - 0.075, SHEAVE * GROW + r, z], [x + 0.075, SHEAVE * GROW + r, z], 0.02, 6);
      const made = new THREE.Mesh(wheel, mats.sheave);
      made.rotation.z = PI / 2;
      made.position.set(x, SHEAVE * GROW + r, z);
      made.name = 'hn-lift-boom-sheave';
      zone.add(made);
      sheaves.push([x, SHEAVE * GROW, z]);
    }
  }
  cube(into.boom, 0.135, 0.135, 2 * BOOM.z * GROW + 0.2, ENDS_X[0] * GROW - 0.12, y, 0);
  meshes(zone, into, mats, 'lift-booms');
  return sheaves;
}

// The gangway's run: the door down as the gangway, its stays to the face, the sill plate, the hatch's
// frame on the face with its bolts and lifting lugs, and the flood lamp over it.
function gangway(zone, mats, own) {
  const s = GROW;
  const door = hatchDoor(mats, s, { room: zone });
  door.hinge.position.set(H.x, M - door.T, 0);
  own.door = door;
  swingDoor(door, 1);
  own.stays = [-1, 1].map(() => line(zone, mats.steel, 0.013, ROUND_ROD));
  own.anchors = [-1, 1].map((side) => [H.x - 0.05, M + STAY_AT * s, side * 0.55 * s]);
  const at = (u, v, d) => [H.x - d, M + v, u];
  const into = { dark: bin(), gasket: bin(), steel: bin(), tread: bin() };
  hatchFrame(into, s, at, { proud: 0.07, wide: 0.13, room: true });
  // Bolts all round the frame, the lifting lugs over it and the stays' anchor lugs.
  const h = SEEN * s;
  const ring = rrect(H.wide + 0.13, h + 0.13, DOOR.corner * s + 0.065, 6, 0, h / 2);
  for (const [u, v] of ring) rod(into.steel, at(u, v, 0.068), at(u, v, 0.086), 0.015, 10);
  for (const u of [-0.42, 0.42]) {
    cube(into.steel, 0.05, 0.09, 0.03, H.x - 0.025, M + h + 0.3, u);
    rod(into.steel, [H.x - 0.07, M + h + 0.33, u - 0.03], [H.x - 0.07, M + h + 0.33, u + 0.03], 0.018, 6);
  }
  for (const a of own.anchors) cube(into.dark, 0.05, 0.06, 0.04, H.x - 0.025, a[1], a[2]);
  // The sill plate, from the door's hinge across the passage and the inner seal to the airlock's floor.
  const x0 = H.x - door.T;
  const x1 = -HALF.mid + 0.085;
  cube(into.tread, x1 - x0, 0.02, H.wide - 0.04, (x0 + x1) / 2, M - 0.007, 0);
  meshes(zone, into, mats, 'hatch-outside');
  // The flood lamp on the face over the hatch, lighting the gangway.
  const lampAt = LAYOUT.lamps.lift[1];
  const fit = bin();
  soft(fit, 0.12, 0.1, 0.4, 0.025, H.x - 0.06, lampAt[1] + 0.1, 0, 3);
  mesh(zone, fit, mats.dark, 'hn-flood');
  const lens = new THREE.Mesh(roundedBox(0.34, 0.02, 0.07, 0.01, 2), mats.lamp);
  lens.rotation.y = PI / 2;
  lens.position.set(H.x - 0.06, lampAt[1] + 0.046, 0);
  zone.add(lens);
  glow(zone, '#FFE6B0', 0.5, H.x - 0.1, lampAt[1] + 0.02, 0, 0.5);
  const light = new THREE.PointLight(LAMPS.white, 4, 6, 1.5);
  light.position.set(...lampAt);
  zone.add(light);
}

///////////////
// The room: the airlock
///////////////

const WALL = LAYOUT.airlock.wall;
const RING = [[WALL[0], -HALF.mid], [WALL[0], HALF.mid], [-HALF.mid + CORNER, HALF.mid], [-HALF.mid, HALF.mid - CORNER], [-HALF.mid, -HALF.mid + CORNER], [-HALF.mid + CORNER, -HALF.mid]];
const MIDDLE = [(-HALF.mid + WALL[0]) / 2, 0];                  // the airlock's middle, [x, z]

// The airlock's walls round from the +z wall to the -z wall (RING's sides 1 to 5, the hull's), each
// as [a, b, its inward facing].
const SIDES = [1, 2, 3, 4, 5].map((i) => {
  const [a, b] = [RING[i], RING[(i + 1) % RING.length]];
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return { i, a, b, n: unit([MIDDLE[0] - mid[0], 0, MIDDLE[1] - mid[1]]) };
});

// The walls, the floor, the ceiling, the skirting and the light strip; the crew hatch's passage and
// its rounded white bezel with the dark seal (22); the inner wall's white panels round the inner
// hatch, and the hatch's reveal.
function lockShell(zone, mats) {
  const R = CEILING.mid;
  const into = { padding: bin(), floor: bin(), ceiling: bin(), white: bin(), gasket: bin(), rib: bin() };
  const hw = H.wide / 2;
  const h = SEEN * GROW;
  const across = HALF.mid - CORNER;
  for (const { i, a, b } of SIDES) wall(into.padding, a, b, M, R, i === 3 ? [[across - hw - 0.03, across + hw + 0.03, M - 0.05, M + h + 0.1]] : []);
  plate(into.floor, RING, M, 1);
  plate(into.ceiling, RING, R, -1);
  for (const { i, a, b, n } of SIDES) {
    if (i === 3) continue;
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    block(into.rib, [mid[0] + n[0] * 0.02, M + 0.04, mid[1] + n[2] * 0.02], [[b[0] - a[0], 0, b[1] - a[1]], [0, 1, 0], n], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, 0.04, 0.02], ['-w']);
  }
  // The crew hatch's passage through the hull, from the face to the wall, and its bezel.
  const open = rrect(H.wide, h, DOOR.corner * GROW, 6, 0, h / 2);
  sides(into.white, open, (u, v, d) => [d, M + v, u], H.x + 0.04 * GROW, -HALF.mid + 0.008, -1);   // from the outer seal's inner lip to the inner one's
  const at = (u, v, d) => [-HALF.mid + d, M + v, u];
  // The bezel moulded with rolled edges, the seal a round bead seated in a step of its inner edge and
  // standing 18 mm proud of it.
  moulding(into.white, H.wide, h, DOOR.corner * GROW, at, [[0.18, 0], ...turn(0.152, 0.032, 0.028, 0), ...turn(0.05, 0.048, 0.012, PI / 2, 3), [0.034, 0.044]], { tall: 0.15 / 0.18 });
  moulding(into.gasket, H.wide, h, DOOR.corner * GROW, at, [[0.038, 0.04], ...turn(0.019, 0.059, 0.019, 0), ...turn(0.019, 0.059, 0.019, PI / 2), [0, 0.008]]);
  meshes(zone, into, mats, 'lock-shell');
  // The inner wall: its white panels round the inner hatch, the hatch's reveal and its trim.
  const panels = bin();
  const [w0, w1] = WALL;
  const iz = INNER.wide / 2;
  const ih = M + INNER.high;
  const face = (z0, z1, y0, y1) => quad(panels, [[w0, y0, z0], [w0, y0, z1], [w0, y1, z1], [w0, y1, z0]], [-1, 0, 0], [[z0, y0], [z1, y0], [z1, y1], [z0, y1]].map(([u, v]) => [u / 0.75, (v - M) / 1.25]));
  face(-HALF.mid, -iz, M, R);
  face(iz, HALF.mid, M, R);
  face(-iz, iz, ih, R);
  mesh(zone, panels, mats.plate, 'hn-lock-panels');
  const reveal = { rib: bin(), dark: bin() };
  quad(reveal.rib, [[w0, M, iz], [w1, M, iz], [w1, ih, iz], [w0, ih, iz]], [0, 0, -1]);
  quad(reveal.rib, [[w0, M, -iz], [w1, M, -iz], [w1, ih, -iz], [w0, ih, -iz]], [0, 0, 1]);
  quad(reveal.rib, [[w0, ih, -iz], [w1, ih, -iz], [w1, ih, iz], [w0, ih, iz]], [0, -1, 0]);
  for (const z of [-iz - 0.04, iz + 0.04]) cube(reveal.dark, 0.03, INNER.high + 0.04, 0.08, w0 - 0.015, M + INNER.high / 2, z);
  cube(reveal.dark, 0.03, 0.08, INNER.wide + 0.16, w0 - 0.015, ih + 0.02, 0);
  cube(reveal.dark, w1 - w0, 0.012, INNER.wide, (w0 + w1) / 2, M + 0.006, 0);
  meshes(zone, reveal, mats, 'inner-reveal');
  // The light strip along the top of the walls, in the decks' shared strip material.
  const strip = bin();
  const lips = bin();                                             // the channel it sits in, over and under it
  const y = R - 0.06;
  for (const side of [-1, 1]) {
    for (const { a, b, n } of SIDES) block(lips, [(a[0] + b[0]) / 2 + n[0] * 0.014, y + side * 0.036, (a[1] + b[1]) / 2 + n[2] * 0.014], [[b[0] - a[0], 0, b[1] - a[1]], [0, 1, 0], n], [Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, 0.006, 0.014], ['-w', '+u', '-u']);
    cube(lips, 0.028, 0.012, 2 * HALF.mid, w0 - 0.014, y + side * 0.036, 0, ['+u', '+w', '-w']);
  }
  mesh(zone, lips, mats.rib, 'hn-lock-strip-lips');
  for (const { a, b, n } of SIDES) {
    const off = (p) => [p[0] + n[0] * 0.012, p[1] + n[2] * 0.012];
    const [p, q] = [off(a), off(b)];
    quad(strip, [[p[0], y - 0.03, p[1]], [q[0], y - 0.03, q[1]], [q[0], y + 0.03, q[1]], [p[0], y + 0.03, p[1]]], n);
  }
  quad(strip, [[w0 - 0.012, y - 0.03, -HALF.mid], [w0 - 0.012, y - 0.03, HALF.mid], [w0 - 0.012, y + 0.03, HALF.mid], [w0 - 0.012, y + 0.03, -HALF.mid]], [-1, 0, 0]);
  mesh(zone, strip, lamps().strip, 'hn-lock-strip');
}

// An empty suit hung on its rack at one end of the airlock (`back` +1 the +z end), as suits are
// stowed (21): it faces the end wall with its backpack frame to the room, hangs from a hanger yoke in
// its open neck ring on a rod down from the ceiling rail, its arms limp and its legs slack, the boots
// well clear of the floor. Its helmet sits on a shelf of its own on the end wall beside it; straps
// hang from the rail and two umbilicals run from the wall to the backpack. In the suit's own terms
// (P): x across it, y up from the deck, z toward the end wall.
function suitRack(zone, mats, [sx, sz], back) {
  const into = { suit: bin(), white: bin(), dark: bin(), steel: bin(), gasket: bin(), accent: bin() };
  const P = (x, y, z) => [sx + x, M + y, sz + back * z];
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, back]];
  const top = CEILING.mid - M;
  // The rack: a rail along x under the ceiling on two drops, the hanger rod down from it, and the yoke
  // across the shoulders inside the neck ring.
  rod(into.steel, P(-0.42, top - 0.12, 0), P(0.42, top - 0.12, 0), 0.022, 6);
  for (const x of [-0.42, 0.42]) rod(into.steel, P(x, top, 0), P(x, top - 0.12, 0), 0.016, 10);
  rod(into.steel, P(0, top - 0.12, 0), P(0, 1.6, 0), 0.012, 10);
  pipe(into.steel, [P(-0.2, 1.47, 0), P(-0.08, 1.56, 0), P(0, 1.6, 0), P(0.08, 1.56, 0), P(0.2, 1.47, 0)], 0.016, 5);
  // The hard upper torso, the open neck ring on it, the waist and the purple stripe at the chest.
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.18, 4, 22), mats.suit);
  torso.scale.set(1.12, 1, 0.66);
  torso.position.set(...P(0, 1.22, 0.02));
  zone.add(torso);
  pour(into.steel, new THREE.TorusGeometry(0.12, 0.022, 7, 22), stand(P(0, 1.52, 0.02), [PI / 2, 0, 0], [1, 1, 0.75]));
  soft(into.suit, 0.36, 0.17, 0.22, 0.075, ...P(0, 0.9, 0.02));
  pour(into.accent, new THREE.CylinderGeometry(0.194, 0.194, 0.04, 24, 1, true), stand(P(0, 1.29, 0.02), [0, 0, 0], [1.12, 1, 0.66]));
  // The arms, limp from the shoulder bearings: a little forward and in, the elbows a touch bent, the
  // gloves hanging open.
  for (const x of [-1, 1]) {
    rod(into.gasket, P(x * 0.2, 1.45, 0.02), P(x * 0.25, 1.4, 0.02), 0.075, 8);
    pipe(into.suit, [P(x * 0.25, 1.4, 0.03), P(x * 0.28, 1.1, 0.07), P(x * 0.24, 0.84, 0.13)], 0.06, 6);
    pour(into.accent, new THREE.CylinderGeometry(0.063, 0.063, 0.044, 28, 1, true), along(P(x * 0.2655, 1.24, 0.0513), [1, 0, 0], [-x * 0.03, 0.3, -back * 0.04]));
    pour(into.steel, new THREE.TorusGeometry(0.056, 0.012, 6, 14), stand(P(x * 0.24, 0.835, 0.13), [PI / 2, 0, 0]));
    pour(into.gasket, roundedBox(0.075, 0.15, 0.1, 0.035, 2), along(P(x * 0.235, 0.76, 0.14), [1, 0, 0], [0, 1, 0.25 * back]));
  }
  // The legs, slack: hanging from the hips with the knees folded toward the wall, the lower legs
  // swinging back under, the boots toes down and clear of the deck.
  for (const x of [-1, 1]) {
    pipe(into.suit, [P(x * 0.1, 0.86, 0.02), P(x * 0.12, 0.6, 0.1), P(x * 0.11, 0.36, 0.01)], 0.075, 6);
    pour(into.white, roundedBox(0.135, 0.13, 0.245, 0.055, 2), along(P(x * 0.11, 0.28, 0.04), [1, 0, 0], [0, 1, -0.45 * back]));
  }
  // The backpack frame to the room (21): a white frame round a white plate, a dark lightening hole
  // in each corner of the plate, the dark unit in its middle with its two connectors, and a grab
  // handle along its top.
  const bz = -0.2;
  for (const x of [-0.23, 0.23]) block(into.white, P(x, 1.26, bz), axes, [0.025, 0.33, 0.06]);
  for (const y of [0.95, 1.57]) block(into.white, P(0, y, bz), axes, [0.25, 0.025, 0.06]);
  block(into.white, P(0, 1.26, bz + 0.03), axes, [0.21, 0.3, 0.012]);
  soft(into.dark, 0.16, 0.24, 0.05, 0.016, ...P(0, 1.27, bz + 0.005));
  const hole = (x, y, sx, sy) => tri(into.dark, P(x, y, bz + 0.016), P(x + sx * 0.11, y, bz + 0.016), P(x, y + sy * 0.11, bz + 0.016), [0, 0, -back]);
  for (const [x, y, gx, gy] of [[-0.19, 0.99, 1, 1], [0.19, 0.99, -1, 1], [-0.19, 1.53, 1, -1], [0.19, 1.53, -1, -1]]) hole(x, y, gx, gy);
  for (const x of [-0.13, 0.13]) rod(into.steel, P(x, 1.06, bz - 0.05), P(x, 1.06, bz + 0.03), 0.03, 16);
  pipe(into.steel, [P(-0.15, 1.59, bz), P(-0.15, 1.635, bz), P(0.15, 1.635, bz), P(0.15, 1.59, bz)], 0.013, 12);
  // The straps, hanging in loops from the rail either side.
  for (const x of [-0.36, 0.36]) pipe(into.gasket, slack([P(x, top - 0.12, 0), P(x * 1.05, 1.75, -0.04), P(x * 0.98, 1.45, -0.05), P(x * 0.92, 1.72, 0.02), P(x * 0.97, top - 0.12, 0)], 10), 0.01, 8);
  // The helmet's shelf on the end wall beside the suit, on two brackets, and the helmet on it, its
  // gold visor to the room.
  const wall = HALF.mid - Math.abs(sz);                          // the end wall, in the suit's z
  const shelf = [0.5, 1.95, wall - 0.13];
  block(into.white, P(...shelf), axes, [0.17, 0.015, 0.13]);
  for (const x of [-0.12, 0.12]) rod(into.steel, P(shelf[0] + x, shelf[1] - 0.015, wall - 0.01), P(shelf[0] + x, shelf[1] - 0.17, wall - 0.01), 0.012, 10);
  for (const x of [-0.12, 0.12]) rod(into.steel, P(shelf[0] + x, shelf[1] - 0.015, wall - 0.2), P(shelf[0] + x, shelf[1] - 0.17, wall - 0.01), 0.01, 10);
  pour(into.steel, new THREE.TorusGeometry(0.092, 0.018, 6, 24), stand(P(shelf[0], shelf[1] + 0.032, shelf[2]), [PI / 2, 0, 0]));
  meshes(zone, into, mats, 'suit');
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 12), mats.white);
  helmet.position.set(...P(shelf[0], shelf[1] + 0.16, shelf[2]));
  zone.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.153, 20, 9, PI * 0.15, PI * 0.7, PI * 0.25, PI * 0.42), mats.visor);
  visor.position.copy(helmet.position);
  visor.rotation.y = back > 0 ? PI : 0;
  zone.add(visor);
  // The umbilicals from the hull wall low down, up to the backpack's connectors.
  for (const [colour, dx] of [['orange', -0.13], ['green', 0.13]]) {
    const hose = bin();
    pipe(hose, slack([P(-0.45, 0.5, -0.1 + dx * 0.3), P(-0.4, 0.24, -0.3), P(-0.1 + dx * 0.4, 0.3, -0.42), P(dx, 0.75, -0.35), P(dx, 0.98, -0.32), P(dx, 1.06, bz - 0.045)]), 0.022, 12);
    mesh(zone, hose, mats[colour], 'hn-umbilical');
  }
}

// The grab bars either side of the crew hatch and beside the inner hatch, dark, on stand-offs (22).
function grabBars(zone, mats) {
  const into = bin();
  const bar = (a, b, off) => {
    pipe(into, [a, [a[0] + off, a[1], a[2]], [b[0] + off, b[1], b[2]], b], 0.02, 12);
    for (const p of [a, b]) rod(into, p, [p[0] + Math.sign(off) * 0.012, p[1], p[2]], 0.036, 12);
  };
  for (const z of [-0.95, 0.95]) bar([-HALF.mid + 0.02, M + 0.6, z], [-HALF.mid + 0.02, M + 1.85, z], 0.08);
  for (const z of [-0.62, 0.62]) bar([WALL[0], M + 0.7, z], [WALL[0], M + 1.75, z], -0.08);
  mesh(zone, into, mats.bars, 'hn-grab-bars');
}

// The cycle's display: the pressure on a dial, the state of both hatches, the lock's word and the
// ship's heron, drawn again when any of it changes.
function lockScreen(s) {
  return (pen, w, h) => {
    pen.fillStyle = INK.glass;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#10202C';
    pen.fillRect(0, 0, w, h * 0.17);
    text(pen, 'AIRLOCK  HN-7', w * 0.05, h * 0.09, { font: fitFont(pen, 'AIRLOCK  HN-7', w * 0.6, Math.round(h * 0.1), FONT, 800, 1), color: INK.caption, base: 'middle', track: '1px' });
    const tint = { green: INK.green, amber: INK.amber, red: INK.red }[s.lamp];
    pen.fillStyle = tint;
    pen.beginPath();
    pen.arc(w * 0.92, h * 0.085, h * 0.04, 0, 2 * PI);
    pen.fill();
    const cx = w * 0.24;
    const cy = h * 0.6;
    const r = h * 0.24;
    pen.lineWidth = h * 0.06;
    pen.strokeStyle = INK.rule;
    pen.beginPath();
    pen.arc(cx, cy, r, PI * 0.75, PI * 2.25);
    pen.stroke();
    pen.strokeStyle = tint;
    pen.beginPath();
    pen.arc(cx, cy, r, PI * 0.75, PI * (0.75 + 1.5 * Math.max(0.01, s.kpa / KPA)));
    pen.stroke();
    text(pen, String(s.kpa), cx, cy - h * 0.01, { font: `700 ${Math.round(h * 0.15)}px ${FONT}`, color: INK.caption, align: 'center', base: 'middle' });
    text(pen, 'kPa', cx, cy + h * 0.13, { font: `600 ${Math.round(h * 0.07)}px ${FONT}`, color: INK.dim, align: 'center', base: 'middle' });
    [['OUTER', s.outer], ['INNER', s.inner]].forEach(([name, open], i) => {
      const y = h * (0.33 + i * 0.15);
      text(pen, name, w * 0.5, y, { font: `600 ${Math.round(h * 0.08)}px ${FONT}`, color: '#B9D4E6', base: 'middle' });
      const word = open ? 'OPEN' : 'SHUT';
      text(pen, word, w * 0.95, y, { font: fitFont(pen, word, w * 0.18, Math.round(h * 0.08), FONT, 700), color: open ? INK.amber : INK.green, align: 'right', base: 'middle' });
    });
    pen.fillStyle = tint;
    pen.fillRect(w * 0.5, h * 0.64, w * 0.45, h * 0.15);
    text(pen, s.word, w * 0.725, h * 0.715, { font: fitFont(pen, s.word, w * 0.41, Math.round(h * 0.09), FONT, 800), color: '#0B1218', align: 'center', base: 'middle' });
    // The heron: a wading bird standing on one leg, the ship's own emblem.
    pen.strokeStyle = INK.violet;
    pen.fillStyle = INK.violet;
    pen.lineWidth = h * 0.014;
    const bx = w * 0.86;
    const by = h * 0.95;
    const u = h * 0.045;
    pen.beginPath();
    pen.ellipse(bx, by - u * 1.3, u * 0.75, u * 0.35, -0.3, 0, 2 * PI);
    pen.fill();
    pen.beginPath();
    pen.moveTo(bx + u * 0.45, by - u * 1.5);
    pen.quadraticCurveTo(bx + u * 1.0, by - u * 2.6, bx + u * 0.55, by - u * 2.9);
    pen.lineTo(bx + u * 1.4, by - u * 2.8);
    pen.moveTo(bx, by - u * 1.0);
    pen.lineTo(bx, by);
    pen.stroke();
  };
}

// The middle of key i of the pad, as shares of its width and height.
const keyAt = (i) => [0.2 + (i % 3) * 0.3, 0.13 + Math.floor(i / 3) * 0.245];

// The white panel on the inner wall: the display, the keypad, the recessed shelf, the vent and press
// lamps, and a low vent grille under it (22).
function keypadPanel(zone, mats, own) {
  const [kx, ky, kz] = LAYOUT.keypad;
  const x = WALL[0];
  const into = { white: bin(), dark: bin(), rib: bin() };
  soft(into.white, 0.04, 0.95, 0.56, 0.014, x - 0.02, ky - 0.05, kz);
  // The display's moulded surround, and the keys, each a cap of its own.
  moulding(into.dark, 0.434, 0.264, 0.014, (u, v, d) => [x - 0.04 - d, ky + 0.24 + v, kz + u], [[0.022, 0], ...turn(0.014, 0.008, 0.008, 0), ...turn(0.006, 0.01, 0.006, PI / 2, 3), [0, 0]], { cv: 0, n: 4 });
  into.desk = bin();
  for (let i = 0; i < 12; i += 1) {
    const [u, v] = keyAt(i);
    soft(into.desk, 0.02, 0.04, 0.07, 0.006, x - 0.043, ky - 0.08 + 0.22 * (0.5 - v), kz + 0.08 + 0.3 * (u - 0.5), 1);
  }
  into.steel = bin();
  for (const dy of [0.03, -0.06]) pour(into.steel, new THREE.TorusGeometry(0.024, 0.005, 8, 20), stand([x - 0.041, ky - 0.08 + dy, kz - 0.17], [0, PI / 2, 0]));
  // The shelf: its dark back let into the panel and its lip.
  const sy = ky - 0.38;
  quad(into.dark, [[x - 0.0405, sy - 0.06, kz - 0.21], [x - 0.0405, sy - 0.06, kz + 0.21], [x - 0.0405, sy + 0.06, kz + 0.21], [x - 0.0405, sy + 0.06, kz - 0.21]], [-1, 0, 0]);
  cube(into.rib, 0.07, 0.015, 0.44, x - 0.075, sy - 0.065, kz);
  cube(into.rib, 0.03, 0.02, 0.44, x - 0.1, sy - 0.05, kz);
  // The low vent grille's louvres on their dark backing.
  for (let k = 0; k < 6; k += 1) block(into.rib, [x - 0.014, M + 0.16 + k * 0.035, kz], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.012, 0.006, 0.2]);
  cube(into.dark, 0.004, 0.24, 0.44, x - 0.002, M + 0.24, kz);
  meshes(zone, into, mats, 'keypad');
  own.screen = sign(zone, 0.44, 0.27, lockScreen({ kpa: KPA, outer: true, inner: true, word: 'DOCKED', lamp: 'amber' }), { x: x - 0.041, y: ky + 0.24, z: kz, ry: -PI / 2, ppm: 700 });
  sign(zone, 0.3, 0.22, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ENT'].forEach((key, i) => {
      const [cx, cy] = keyAt(i).map((k, axis) => k * [w, h][axis]);
      text(pen, key, cx, cy + h * 0.01, { font: fitFont(pen, key, w * 0.2, Math.round(h * 0.11), FONT, 700), color: key === 'ENT' ? INK.green : '#DCE3EA', align: 'center', base: 'middle' });
    });
  }, { x: x - 0.0535, y: ky - 0.08, z: kz + 0.08, ry: -PI / 2, ppm: 1000, transparent: true });
  sign(zone, 0.12, 0.2, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (const [word, y] of [['VENT', 0.15], ['PRESS', 0.6]]) text(pen, word, w / 2, h * y, { font: fitFont(pen, word, w * 0.86, Math.round(h * 0.1), FONT, 700), color: '#3A3F45', align: 'center', base: 'middle' });
  }, { x: x - 0.041, y: ky - 0.08, z: kz - 0.17, ry: -PI / 2, ppm: 700, transparent: true });
  for (const [name, dy] of [['vent', 0.03], ['press', -0.06]]) {
    const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.01, 24), basic(LAMPS.green, { fog: false }));
    bulb.rotation.z = PI / 2;
    bulb.position.set(x - 0.043, ky - 0.08 + dy, kz - 0.17);
    zone.add(bulb);
    own[name] = bulb;
  }
  hitBox(zone, 'hn-lock-cycle', 0.12, 0.6, 0.56, kx, ky, kz);
}

// The hatch and gate switch on the inner wall's other side: a white plate, a guarded lever and its
// legend.
function hatchPanel(zone, mats, own) {
  const x = WALL[0];
  const [y, z] = [M + 1.3, -0.95];
  const into = { white: bin(), steel: bin(), dark: bin() };
  soft(into.white, 0.03, 0.42, 0.3, 0.012, x - 0.015, y, z);
  cube(into.dark, 0.04, 0.08, 0.05, x - 0.05, y - 0.06, z);
  for (const dz of [-0.075, 0.075]) pipe(into.steel, [[x - 0.028, y - 0.13, z + dz], [x - 0.085, y - 0.11, z + dz], [x - 0.085, y - 0.01, z + dz], [x - 0.028, y + 0.01, z + dz]], 0.006, 10);
  meshes(zone, into, mats, 'hatch-panel');
  // The lever on its boss, thrown toward OPEN (-z) or SHUT (+z) about the boss's axis.
  const lever = new THREE.Group();
  lever.position.set(x - 0.06, y - 0.06, z);
  const arm = { steel: bin(), dark: bin() };
  rod(arm.steel, [0, 0, 0], [-0.1, 0.08, 0], 0.01, 12);
  soft(arm.dark, 0.04, 0.04, 0.04, 0.02, -0.105, 0.085, 0);
  zone.add(lever);
  meshes(lever, arm, mats, 'hatch-lever');
  lever.rotation.x = -LEVER;
  own.lever = lever;
  sign(zone, 0.26, 0.16, (pen, w, h) => {
    pen.fillStyle = '#E7E8E5';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#C8352B';
    pen.fillRect(0, 0, w, h * 0.24);
    text(pen, 'HATCH + GATE', w / 2, h * 0.12, { font: fitFont(pen, 'HATCH + GATE', w * 0.88, Math.round(h * 0.15), FONT, 800), color: '#FFFFFF', align: 'center', base: 'middle' });
    text(pen, 'OPEN', w * 0.25, h * 0.46, { font: fitFont(pen, 'OPEN', w * 0.38, Math.round(h * 0.16), FONT, 700), color: '#2B3036', align: 'center', base: 'middle' });
    text(pen, 'SHUT', w * 0.75, h * 0.46, { font: fitFont(pen, 'SHUT', w * 0.38, Math.round(h * 0.16), FONT, 700), color: '#2B3036', align: 'center', base: 'middle' });
    text(pen, 'GATE AT DECK ONLY', w / 2, h * 0.8, { font: fitFont(pen, 'GATE AT DECK ONLY', w * 0.88, Math.round(h * 0.11), FONT, 600), color: '#5A6068', align: 'center', base: 'middle' });
  }, { x: x - 0.031, y: y + 0.12, z, ry: -PI / 2, ppm: 800 });
  hitBox(zone, 'hn-hatch-panel', 0.3, 0.45, 0.34, x - 0.12, y, z);
}

// The vent grille in the ceiling, with its louvres, and the airlock's lamp beside it.
function ceilingVent(zone, mats) {
  const y = CEILING.mid;
  const into = { rib: bin(), dark: bin() };
  cube(into.dark, 0.5, 0.004, 0.36, -1.5, y - 0.002, -0.7);
  for (let k = 0; k < 8; k += 1) block(into.rib, [-1.5, y - 0.02, -0.85 + k * 0.043], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.24, 0.018, 0.004]);
  cube(into.rib, 0.56, 0.03, 0.03, -1.5, y - 0.015, -0.52);
  cube(into.rib, 0.56, 0.03, 0.03, -1.5, y - 0.015, -0.88);
  const at = LAYOUT.lamps.airlock[0];
  // The lamp's moulded surround.
  into.white = bin();
  moulding(into.white, 0.67, 0.21, 0.03, (u, v, d) => [at[0] + u, y - d, 0.35 + v], [[0.045, 0], ...turn(0.033, 0.018, 0.012, 0), ...turn(0.01, 0.02, 0.01, PI / 2, 3), [0, 0.004]], { cv: 0, n: 4 });
  meshes(zone, into, mats, 'vent');
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.24), mats.lamp);
  lens.rotation.x = PI / 2;
  lens.position.set(at[0], y - 0.012, 0.35);
  zone.add(lens);
  const light = new THREE.PointLight(LAMPS.lock, 5, 6, 1.5);
  light.position.set(...at);
  zone.add(light);
}

// The inner hatch's door, sliding along -z into the wall to open, shut in flight.
function innerDoor(zone, mats, own) {
  const [w0, w1] = WALL;
  const door = new THREE.Group();
  zone.add(door);
  const into = { white: bin(), dark: bin(), steel: bin() };
  const x = (w0 + w1) / 2;
  cube(into.white, 0.05, INNER.high - 0.02, INNER.wide, x, M + INNER.high / 2, 0);
  for (const s of [-1, 1]) cube(into.dark, 0.004, 0.1, INNER.wide - 0.08, x + s * 0.027, M + 1.05, 0);
  for (const s of [-1, 1]) pipe(into.steel, [0.02, 0.047, 0.047, 0.02].map((off, i) => [x + s * off, M + [0.95, 0.95, 1.2, 1.2][i], INNER.wide / 2 - 0.12]), 0.012, 12);
  meshes(door, into, mats, 'inner-door');
  own.inner = door;
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const mats = roomSurfaces();
  const lift = zones.lift;
  const lock = zones.airlock;
  const own = { last: null, trip: null, ajar: 0, shut: 0, slid: 0, held: false, cycling: false, kpa: KPA, lamp: 'amber', word: 'DOCKED', shown: '' };

  // The lift: the window planes, the cage with its call box and lamp, the booms' heads and the falls
  // up to them, and the gangway's run.
  shaftGlass(lift);
  own.cage = cage(mats, GROW, { room: lift });
  own.cage.carrier.position.set(C.x[1], DECKS.cage, 0);
  callBox(own.cage.body, mats, own);
  cageLamp(own.cage.body, mats);
  own.sheaves = roomBooms(lift, mats);
  own.falls = own.sheaves.map(([x, , z]) => ({ at: [x, SHEAVE * GROW, z], eye: eyeOf(x < C.mid, z), made: line(lift, mats.cable, 0.016, ROUND_ROD) }));
  gangway(lift, mats, own);
  // UP where the call box is at the deck and DOWN where it is at the top: each is in reach only
  // where the cage stands.
  hitBox(lift, 'hn-lift-up', 0.16, 0.3, 0.2, CALL[0], CALL[1], CALL[2]);
  hitBox(lift, 'hn-lift-down', 0.16, 0.3, 0.2, CALL[0], TOP + CALL[1], CALL[2]);

  // The airlock.
  lockShell(lock, mats);
  LAYOUT.suits.forEach((at, i) => suitRack(lock, mats, at, i === 0 ? 1 : -1));
  grabBars(lock, mats);
  keypadPanel(lock, mats, own);
  hatchPanel(lock, mats, own);
  ceilingVent(lock, mats);
  innerDoor(lock, mats, own);
  ride(own, DECKS.cage);
  return own;
}

// The room's cage with its floor at `y`, its falls taken up or paid out to it.
function ride(own, y) {
  own.cage.carrier.position.y = clamp(y, DECKS.cage, M);
  const lift = own.cage.carrier.parent;
  lift.updateMatrixWorld(true);
  for (const fall of own.falls) stretch(fall.made, fall.at, within(own.cage.body, lift, own.cage.corners[fall.eye]));
}

///////////////
// The controls
///////////////

// The ride: the cage is under the owner's feet while they are carried (idle); the trip is stamped
// with the frame it was last moved in, so a ride cut short is let go.
const STALE = 0.5;
const riding = (up) => (p, own) => {
  if (!own?.cage) return;
  own.trip = p < 1 ? { up, at: own.last } : null;
  if (own.last === null) ride(own, DECKS.cage + TOP * (up ? p : 1 - p));
};

// The cycle: the pressure drawn down and back up, the vent lamp amber while it vents and the press
// lamp while it fills.
function cycling(p, own) {
  if (!own?.screen || STATE.afloat) return;
  own.cycling = p < 1;
  own.kpa = Math.round(KPA * (p < 0.5 ? 1 - smooth(p * 2) * 0.92 : 0.08 + 0.92 * smooth((p - 0.5) * 2)));
  own.lamp = p < 1 ? 'amber' : 'green';
  own.word = p < 1 ? (p < 0.5 ? 'VENTING' : 'FILLING') : 'PRESS OK';
}

// The hatch switch: the lever thrown, and the crew hatch held shut while it is at SHUT (idle swings
// it); the lift's gate is the cabin's doors, worked by the same switch (act 'doors').
const LEVER = 0.5;                                               // the lever's throw either side of upright, radians
function hatchSwitch(p, own, state) {
  if (!own?.lever) return;
  own.held = !!state?.on;
  const [from, to] = own.held ? [-LEVER, LEVER] : [LEVER, -LEVER];
  own.lever.rotation.x = from + (to - from) * smooth(p);
}

export const controls = [
  { id: 'lift-up', part: 'hn-lift-up', kind: 'button', act: 'go', label: 'Lift: up to the hatch', seconds: RIDE, to: LIFT.up, move: riding(true) },
  { id: 'lift-down', part: 'hn-lift-down', kind: 'button', act: 'go', label: 'Lift: down to the hangar deck', seconds: RIDE, to: LIFT.down, move: riding(false) },
  { id: 'hatch', part: 'hn-hatch-panel', kind: 'switch', act: 'doors', label: 'Crew hatch and lift gate: open or shut', tip: (own) => `Crew hatch and lift gate: ${own?.held ? 'shut' : 'open'}`, seconds: 0.4, move: hatchSwitch },
  { id: 'lock-cycle', part: 'hn-lock-cycle', kind: 'button', label: 'Airlock: cycle', seconds: CYCLE, move: cycling, tip: (own) => `Airlock: cycle (${own?.kpa ?? KPA} kPa, ${(own?.word ?? 'docked').toLowerCase()})` },
];

///////////////
// Every frame aboard
///////////////

const TINT = { green: LAMPS.green, amber: LAMPS.amber, red: LAMPS.red };

// The room's cage with the owner; the crew hatch up and the inner hatch slid shut once the ship is off
// its berth; STATE.afloat; the airlock's display and lamps; the call box's buttons.
export function idle(t, own, drive = {}) {
  STATE.afloat = (drive.phase ?? 'docked') !== 'docked';
  if (!own?.cage) return;
  const first = own.last === null;
  const dt = first ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  const f = drive.feet;
  // The cage: under the feet while they ride; otherwise at the deck while the owner is down there or
  // out on the porch, and at the top while they are up in the ship.
  if (own.trip && own.trip.at !== null && t - own.trip.at > STALE) own.trip = null;
  if (own.trip && own.trip.at === null) own.trip.at = t;
  let y = own.cage.carrier.position.y;
  if (f && Number.isFinite(f.y)) y = own.trip ? f.y : f.y > M / 2 ? M : DECKS.cage;
  if (first || Math.abs(clamp(y, DECKS.cage, M) - own.cage.carrier.position.y) > 1e-4) ride(own, y);
  own.ajar = drive.ajar ?? own.ajar;
  roomGate(own);
  // The crew hatch with the gangway's stays: shut off the berth, while the switch holds it and
  // through a cycle. The inner hatch: shut off the berth and through a cycle. Their strips have no
  // floor until they are open again (plan.js STATE.hatch, STATE.inner).
  const [was, wasSlid] = [own.shut, own.slid];
  const crewShut = STATE.afloat || own.held || own.cycling;
  const innerShut = STATE.afloat || own.cycling;
  own.shut = first ? (crewShut ? 1 : 0) : clamp(own.shut + ((crewShut ? 1 : -1) * dt) / SWING);
  own.slid = first ? (innerShut ? 1 : 0) : clamp(own.slid + ((innerShut ? 1 : -1) * dt) / SWING);
  if (first || own.shut !== was) {
    swingDoor(own.door, 1 - own.shut);
    own.door.hinge.parent.updateMatrixWorld(true);
    doorEnds(own.door).forEach((end, i) => stretch(own.stays[i], end, own.anchors[i]));
  }
  if (first || own.slid !== wasSlid) own.inner.position.z = -(INNER.wide + 0.02) * (1 - smooth(own.slid));
  STATE.hatch = own.shut;
  STATE.inner = own.slid;
  // The display: off its berth the lock is held shut, red; on its berth with both hatches open it is
  // docked through to the lift, amber, until a cycle is run.
  const [outer, inner] = [own.shut < 0.95, own.slid < 0.95];
  const lamp = STATE.afloat ? 'red' : own.lamp;
  const word = STATE.afloat ? 'LOCKED' : own.word;
  const key = `${own.kpa}|${outer}|${inner}|${word}|${lamp}`;
  if (key !== own.shown) {
    own.shown = key;
    redraw(own.screen, lockScreen({ kpa: own.kpa, outer, inner, word, lamp }));
    own.vent.material.color.set(TINT[lamp === 'red' ? 'red' : own.word === 'VENTING' ? 'amber' : 'green']);
    own.press.material.color.set(TINT[lamp === 'red' ? 'red' : own.word === 'FILLING' ? 'amber' : 'green']);
  }
  // The call box: the button worked blinks while the cage rides; at rest the one that can be worked
  // is lit and the other dim.
  const blink = Math.sin(t * 9) > 0;
  const low = own.cage.carrier.position.y < M / 2;
  for (const [name, cap] of Object.entries(own.buttons)) {
    const lit = own.trip ? own.trip.up === (name === 'up') && blink : (name === 'up') === low;
    cap.material.color.copy(cap.userData.lit).multiplyScalar(lit ? 1 : 0.25);
  }
}

///////////////
// Outside, while boarding
///////////////

// Round the hull while boarding, in its coordinates: a caged lamp on the cage's head beam over the
// gate, lit warm, with its glow; shown only once the lift is down (stow).
export function cockpit(g, m, parts) {
  const y = CAGE.floor + CAGE.high + 0.09;
  const x = CAGE.x0 - 0.05;
  const group = new THREE.Group();
  g.add(group);
  const into = { dark: bin(), steel: bin() };
  cube(into.dark, 0.1, 0.12, 0.28, x + 0.02, y, 0);
  for (const dz of [-0.09, 0, 0.09]) rod(into.steel, [x - 0.06, y - 0.05, dz], [x - 0.06, y + 0.05, dz], 0.006, 3);
  rod(into.steel, [x - 0.06, y, -0.11], [x - 0.06, y, 0.11], 0.006, 3);
  meshes(group, into, { dark: std('#34373C', { rough: 0.7, metal: 0.3 }), steel: std('#9AA1A8', { rough: 0.35, metal: 0.75 }) }, 'gate-lamp');
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), basic('#FFE8B0', { fog: false }));
  lens.rotation.y = -PI / 2;
  lens.position.set(x - 0.035, y, 0);
  group.add(lens);
  glow(group, '#FFD98A', 0.9, x - 0.12, y, 0, 0.55);
  if (parts?.lift) {
    parts.lift.lamp = group;
    group.visible = parts.lift.k >= 0.999;
  }
  return {};
}
