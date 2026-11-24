// The forward corridor, the communications room and the cockpit, as Knights of the Old Republic
// shows them (19 to 24, 29, 38; the deck plan 17, rooms 1 and 2).
//
// The forward corridor runs straight forward from the main hold's round doorway, then doglegs to the
// centre line and the cockpit's round doorway: dark plated walls leaning in to a narrow roof, a rib
// frame in each straight run, white bar lamps down its roof, pipes along the lean, a cyan panel of
// two linked circles and a small wall console with a purple screen (29).
//
// The communications room opens off its starboard side through a plain doorway (38): walls packed
// with switchgear, the raked desk along the aft wall with its big blue screen and a seat before it,
// a counter on the outboard wall and a flat desk on the forward wall, each with blue screens, a
// lamp and a ribbed duct overhead.
//
// The cockpit at the bow (22): the glazed band round the front and sides, a long front window in a
// six-sided frame (a transom across its middle, struts from it out to the corners above and
// below, so the angled panes either side), an angled window in each cut corner of the bow and a big
// window down each side; under the glass the wrap-round console with blue screens; the two front
// seats with their dark red-brown backs at the consoles, the tall dark pedestal between them with
// three amber bars on its back (19) and screens on its nose; two seats behind facing outboard, each
// at a small desk; the galaxy map's wall bank to port as you come in, its screen the yellow-orange
// spiral (23, 24); the free-standing console starboard aft (21); the overhead console over the
// front window; ceiling coves with dark grilles either side of the flat roof.
//
// Working: the pilot's seat is the helm; the co-pilot's seat is sat in too; the hyperdrive levers on
// the pilot's console take off and make the jump; the galaxy map plots the course home; the
// pilot's inboard screen lists the sessions. In the jump the cockpit is washed in the tunnel's
// blue-white.
//
// Everything is in the room's coordinates (plan.js): the deck at y = 0, the nose toward +z, port
// (the pilot's left) toward +x. Small parts are gathered into heaps of kit.js's shared materials,
// which ebonhawk.js joins into a few meshes; the screens and panels are one texture each, so all
// of them draw in two calls.
//
//   AREAS and DOORWAYS     the areas of the floor plan it builds, and their doorways
//   build({ zones })       builds into zones.cockpit and zones.comms and returns what idle moves
//   controls               both front seats, the levers, the galaxy map, the sessions display
//   idle(t, own, drive)    every frame aboard
import { THREE, basic, std, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { SECONDS as JUMP, shine } from '../falcon/lightspeed.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HELM, LAYOUT } from './plan.js';
import {
  LAMPS, DISPLAY, FACE, STATE, WORD, EMPTY, WORLDS, WORLD_INK, ranked, sessionKey, blink, hash, unit,
  bin, quad, block, cube, rod, drum, mesh, meshes, hitBox, surfaces, ringDoor, ringShape, ringCut, circlePanel, barLamp,
} from './kit.js';

const P = Math.PI;
const TAU = P * 2;
const X = [1, 0, 0];
const Y = [0, 1, 0];
const Z = [0, 0, 1];
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (v) => {
  const k = clamp(v);
  return k * k * (3 - 2 * k);
};
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

///////////////
// Measures
///////////////

const { corridor: HALL, comms: COMMS, cockpit: COCK, pedestal: PED, consoles: CON, navmap: MAP, afterConsole: AFTER, lamps: LAMP_AT } = LAYOUT;
const DOOR = Object.fromEntries(PLAN_DOORWAYS.cockpit.map((doorway) => [doorway.id, doorway]));
const RING = DOOR['d-corridor'].span;
const { c: RING_C, r: RING_R } = ringShape(RING);
const CUT = ringCut(RING);
const DEEP = 0.22;                                  // half a round doorway's depth through its wall (kit.js)
const PPM = 600;                                    // pixels a metre on the screens that change

// The forward corridor: its path from the hold's round doorway to the cockpit's, each end at the
// face of its ring; its section, the walls leaning in above the knee to a narrow roof.
const HALL_FROM = DOOR['d-corridor'].at[2] + DEEP;
const HALL_TO = DOOR['d-cockpit'].at[2] - DEEP;
const HALL_PATH = [[HALL.points[0][0], HALL_FROM], HALL.points[1], HALL.points[2], [HALL.points[3][0], HALL_TO]];
const KNEE = 2.25;                                  // where the walls start to lean in
const LEAN = 0.2;                                   // how far they lean in to the roof
const HALL_PROFILE = [[-HALL.half, 0], [-HALL.half, KNEE], [-HALL.half + LEAN, HALL.roof], [HALL.half - LEAN, HALL.roof], [HALL.half, KNEE], [HALL.half, 0]];

// The communications room's doorway: a short passage from the corridor's starboard wall to the
// room's, its opening and height.
const PASS = { x: [COMMS.x[1], HALL.points[0][0] - HALL.half], z: [DOOR['d-comms'].at[2] - DOOR['d-comms'].span[0] / 2, DOOR['d-comms'].at[2] + DOOR['d-comms'].span[0] / 2], high: DOOR['d-comms'].span[1] };

// The cockpit: its side walls, the front, the rear wall at the face of the doorway's collar; the
// bow's two corners cut back at 45 degrees; the roof flat in the middle and falling in a cove to
// each side wall over the side windows.
const HALF = COCK.x[1];
const FRONT = COCK.z[1];
const REAR = DOOR['d-cockpit'].at[2] + DEEP - 0.06;
const ROOF = COCK.roof;
const { sill: SILL, header: HEAD } = COCK.glass;
const BOW = { x: 1.6, z: FRONT - (HALF - 1.6) };    // the front wall's half width, and where the side walls end
const COVE = { x: 1.3, y: 2.0 };                    // the flat roof's half width, and the cove's foot on the side walls
const roofAt = (x) => (Math.abs(x) <= COVE.x ? ROOF : ROOF - ((ROOF - COVE.y) * (Math.abs(x) - COVE.x)) / (HALF - COVE.x));
// The glass: down each side, in each cut corner (inset from its ends), and across the front.
const SIDE_GLASS = [COCK.glass.side[0], BOW.z - 0.15];
const CORNER_INSET = 0.1;
const FRONT_GLASS = BOW.x - 0.1;
// The front window's frame (22): the transom across its middle, and the struts from its ends up to
// the header and down to the sill's corners.
const TRANSOM = { y: SILL + 0.535 * (HEAD - SILL), x: 0.62 * FRONT_GLASS, top: 0.77 * FRONT_GLASS };

// The wrap-round console under the glass: its front edge from the port side wall, round the cut
// corner, across the front and back along the starboard side; its section, a kick, the upright
// front, a raked face for the screens, and the flat top back to the wall.
const SIDE_FRONT = 1.88;                            // the side runs' front edge, off the centre line
const CORNER_DEEP = 0.33;                           // the corner run's depth from its wall
const CORNER_LINE = HALF + BOW.z - CORNER_DEEP * Math.SQRT2;
const CON_FROM = 9.55;                              // where the side runs start
const CON_PATH = [
  [SIDE_FRONT, CON_FROM], [SIDE_FRONT, CORNER_LINE - SIDE_FRONT], [CORNER_LINE - CON.z[0], CON.z[0]],
  [-(CORNER_LINE - CON.z[0]), CON.z[0]], [-SIDE_FRONT, CORNER_LINE - SIDE_FRONT], [-SIDE_FRONT, CON_FROM],
];
const RAKE = [[0.03, 0.64], [0.26, 0.86]];          // the raked face, [depth, height] at its foot and head
const CON_PROFILE = [[0.07, 0], [0.07, 0.1], [0, 0.12], [0, 0.6], RAKE[0], RAKE[1], [0.3, CON.top], [0.75, CON.top]];

// The pedestal between the front seats: the tall tower, and its nose on to the console, low at the
// tower and raked up toward the glass, its screens facing the seats.
const PED_Z = [PED.at[1] - PED.half[1] + 0.02, PED.at[1] + PED.half[1]];
const TOWER = { half: PED.half[0] - 0.02, z: [PED_Z[0], 10.15], high: PED.high };
const NOSE = { half: 0.24, low: 0.95, high: 1.3 };

// The hyperdrive levers, on the pilot's console by the pedestal.
const PIVOT = [0.56, CON.top, 11.15];
const LEVER = { long: 0.2, apart: 0.04, rest: -0.35, thrown: 0.6, give: 0.25, swing: 0.9 };
const GIVE = LEVER.rest + (LEVER.thrown - LEVER.rest) * LEVER.give;

// The galaxy map's wall bank: its cabinet, the face its screens are set in, and the screens, two by
// two, the spiral the lower forward one.
const BANK = { front: MAP.at[0] - MAP.half[0], face: MAP.at[0] - MAP.half[0] + 0.1, z: [MAP.at[1] - MAP.half[1], MAP.at[1] + MAP.half[1]], ledge: 0.88, top: MAP.screens[1] };
const BANK_SCREENS = { z: [[7.27, 7.72], [7.78, 8.23]], y: [[0.98, 1.43], [1.55, 2.0]] };

const PHASE = { docked: 'DOCKED', lift: 'SUBLIGHT', jump: 'HYPERSPACE', drop: 'REVERSION', orbit: 'ORBIT', land: 'LANDING', vortex: 'HYPERSPACE' };
const BLUE = new THREE.Color('#B8D2FF');

// The comms room's furniture, and the blocks that keep the feet off it: the raked desk along the
// aft wall, the counter on the outboard wall, the flat desk on the forward wall, the seat.
const DESK = { x: [COMMS.x[0], -0.6], z: [COMMS.z[0], COMMS.z[0] + 0.48], top: 0.76 };
const COUNTER = { x: [COMMS.x[0], COMMS.x[0] + 0.28], z: [4.65, 5.55], top: 0.85 };
const FLAT = { x: [-2.0, -1.35], z: [COMMS.z[1] - 0.4, COMMS.z[1]], top: 0.82 };
const CHAIR = [-1.6, 4.2];
const COMMS_BLOCKS = [
  { at: [(DESK.x[0] + DESK.x[1]) / 2, (DESK.z[0] + DESK.z[1]) / 2], half: [(DESK.x[1] - DESK.x[0]) / 2, (DESK.z[1] - DESK.z[0]) / 2 + 0.02] },
  { at: [(FLAT.x[0] + FLAT.x[1]) / 2, (FLAT.z[0] + FLAT.z[1]) / 2], half: [(FLAT.x[1] - FLAT.x[0]) / 2 + 0.05, (FLAT.z[1] - FLAT.z[0]) / 2 + 0.02] },
  { at: CHAIR, r: 0.42 },
];

// The rear wall either side of the cockpit doorway: its ring frame stands out into the room, so the
// feet are kept off the corners beside it.
const REAR_BLOCKS = [1, -1].map((s) => ({ at: [s * 1.3, 7.2], half: [0.55, 0.3] }));
const EXTRA = { comms: COMMS_BLOCKS, cockpit: REAR_BLOCKS };

export const AREAS = PLAN_AREAS.cockpit.map((area) => (EXTRA[area.id] ? { ...area, blocks: [...(area.blocks ?? []), ...EXTRA[area.id]] } : area));
export const DOORWAYS = PLAN_DOORWAYS.cockpit;

///////////////
// Pieces
///////////////

// A triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot3(n, facing) < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) into.position.push(...p);
  for (let i = 0; i < 3; i += 1) into.normal.push(...(flip ? n.map((v) => -v) : n));
  into.uv.push(0, 0, 1, 0, 1, 1);
}

// A flat convex piece through its corners in order, turned to face `facing`.
function poly(into, corners, facing) {
  for (let i = 1; i < corners.length - 1; i += 1) tri(into, corners[0], corners[i], corners[i + 1], facing);
}

// A bar from a to b, `w` across and `d` deep, its depth along `hint` and set back that way by half.
function bar(into, a, b, w, d, hint, skip = []) {
  const along = sub(b, a);
  const u = unit(along);
  const h = unit(sub(hint, u.map((v) => v * dot3(hint, u))));
  const v = cross(h, u);
  block(into, add(add(a, along, 0.5), h, d / 2), [v, u, h], [w / 2, Math.hypot(...along) / 2, d / 2], skip);
}

// An upright wall between two points of the plan, [x, z], from y0 to y1.
function wall(into, a, b, y0, y1, facing) {
  quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], facing);
}

// The side of a path [x, z] -> [x, z] that is to port of someone walking along it.
function portward(a, b) {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dz) || 1;
  return [dz / l, -dx / l];
}

// A path of points [x, z] moved `o` to port, mitred at its bends.
function offsetPath(points, o) {
  return points.map((p, i) => {
    const na = i > 0 ? portward(points[i - 1], p) : null;
    const nb = i < points.length - 1 ? portward(p, points[i + 1]) : null;
    if (!na) return [p[0] + nb[0] * o, p[1] + nb[1] * o];
    if (!nb) return [p[0] + na[0] * o, p[1] + na[1] * o];
    const k = 1 + na[0] * nb[0] + na[1] * nb[1];
    return [p[0] + ((na[0] + nb[0]) / k) * o, p[1] + ((na[1] + nb[1]) / k) * o];
  });
}

// A section, [offset to port, height] at each corner, swept along a path: a face between each two
// corners down each length. `s` 1 faces the faces to the inside of a section drawn starboard foot
// up and over to port foot (a corridor), -1 to the outside (a console's front, up to its top);
// `skip(length, corner)` leaves a face out.
function sweep(into, path, profile, s = 1, skip = () => false) {
  const lines = profile.map(([o]) => offsetPath(path, o));
  for (let j = 0; j < profile.length - 1; j += 1) {
    const [[o0, y0], [o1, y1]] = [profile[j], profile[j + 1]];
    for (let i = 0; i < path.length - 1; i += 1) {
      if (skip(i, j)) continue;
      const [a, b, c, d] = [lines[j][i], lines[j][i + 1], lines[j + 1][i + 1], lines[j + 1][i]];
      const [nx, nz] = portward(path[i], path[i + 1]);
      const [fo, fy] = [(y1 - y0) * s, -(o1 - o0) * s];
      quad(into, [[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], [nx * fo, fy, nz * fo]);
    }
  }
}

// A rib frame round a corridor's section at a point of its path, `along` its way: a bar inside each
// face of the section.
function rib(into, at, along, profile, thick = 0.08, deep = 0.05) {
  const [nx, nz] = portward([0, 0], along);
  const point = ([o, y]) => [at[0] + nx * o, y, at[1] + nz * o];
  for (let j = 0; j < profile.length - 1; j += 1) {
    const [[o0, y0], [o1, y1]] = [profile[j], profile[j + 1]];
    const [fo, fy] = [y1 - y0, -(o1 - o0)];
    bar(into, point(profile[j]), point(profile[j + 1]), thick, deep, unit([nx * fo, fy, nz * fo]));
  }
}

// The two pieces of a doorway's wall inside a round doorway's bore and outside a corridor's walls,
// either side, so nothing beyond the corridor shows through the ring: `x0` the doorway's middle,
// `z` the plane, `facing` toward the room that looks through it.
function lunes(into, x0, z, facing) {
  const steps = 8;
  const span = (d) => Math.sqrt(Math.max(0, RING_R * RING_R - d * d));
  const at = (k) => HALL.half + (RING_R - 0.002 - HALL.half) * Math.sin((k / steps) * (P / 2));
  for (const side of [-1, 1]) {
    for (let k = 0; k < steps; k += 1) {
      const [d0, d1] = [at(k), at(k + 1)];
      const lo = (d) => Math.max(0, RING_C - span(d));
      const hi = (d) => RING_C + span(d);
      quad(into, [[x0 + side * d0, lo(d0), z], [x0 + side * d1, lo(d1), z], [x0 + side * d1, hi(d1), z], [x0 + side * d0, hi(d0), z]], facing);
    }
  }
}

// A plain doorway's lining, through a wall from `x0` to `x1` across the ship, between z0 and z1 and
// up to `high`: a plain dark rib frame round it on each face, no lit strips and no coloured trim
// (the ship's doorways are its rings or plain dark hatches).
function plainDoor(b, x0, x1, z0, z1, high) {
  for (const [x, out] of [[x0, -1], [x1, 1]]) {
    for (const z of [z0 - 0.045, z1 + 0.045]) cube(b.rib, 0.04, high + 0.06, 0.09, x + out * 0.02, (high + 0.06) / 2, z);
    cube(b.rib, 0.04, 0.07, z1 - z0 + 0.18, x + out * 0.02, high + 0.035, (z0 + z1) / 2);
  }
}

// Turn an object so its x runs along `right` and its y along `up`.
const BASIS = new THREE.Matrix4();
function orient(object, right, up) {
  BASIS.makeBasis(new THREE.Vector3(...right), new THREE.Vector3(...up), new THREE.Vector3(...cross(right, up)));
  object.quaternion.setFromRotationMatrix(BASIS);
}

// A group named for pointing at, at a point.
function part(parent, name, x, y, z) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// A screen drawn on a canvas of its own (sign), w by h metres about c, its canvas's right along
// `right` and its top along `up`, lifted off its surface by `lift`.
function face(parent, w, h, draw, c, right, up, o = {}) {
  const made = sign(parent, w, h, draw, { ppm: o.ppm ?? PPM, fog: false });
  made.position.set(...add(c, cross(right, up), o.lift ?? 0.004));
  orient(made, right, up);
  if (o.name) made.name = o.name;
  return made;
}

// A canvas painted again only when what it shows changes.
function repaint(item, key, paint, view) {
  if (item.shown === key) return;
  item.shown = key;
  const map = item.mesh.material.map;
  const canvas = map?.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  map.needsUpdate = true;
}

///////////////
// The atlases
///////////////

// Many small pictures on one canvas, each in its own place with a margin round it, so a heap of
// quads mapped to them draws in one call. `list` is [[name, w, h, draw]] in pixels.
function atlas(width, height, list) {
  const PAD = 4;
  const at = {};
  let [x, y, row] = [PAD, PAD, 0];
  for (const [name, w, h] of list) {
    if (x + w + PAD > width) {
      x = PAD;
      y += row + 2 * PAD;
      row = 0;
    }
    at[name] = { x, y, w, h };
    x += w + 2 * PAD;
    row = Math.max(row, h);
  }
  const map = canvasTex(width, height, (pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, width, height);
    for (const [name, w, h, draw] of list) {
      const r = at[name];
      pen.save();
      pen.translate(r.x, r.y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
    }
  });
  const uv = (name) => {
    const r = at[name];
    const [u0, u1] = [(r.x + 1) / width, (r.x + r.w - 1) / width];
    const [v0, v1] = [1 - (r.y + r.h - 1) / height, 1 - (r.y + 1) / height];
    return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  };
  return { map, uv, at };
}

// A picture from an atlas on a flat piece w by h about c, its right along `right`, its top along
// `up`, lifted toward its front by `lift`.
function paste(into, sheet, name, c, right, up, w, h, lift = 0.003) {
  const n = unit(cross(right, up));
  const m = add(c, n, lift);
  const corner = (u, v) => add(add(m, right, u * w / 2), up, v * h / 2);
  quad(into, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], n, sheet.uv(name));
}

///////////////
// Painting the screens and panels
///////////////

// A lamp: a lit dot with its halo, or a dark one.
function dot(pen, x, y, r, color, lit = true) {
  if (lit) {
    const halo = pen.createRadialGradient(x, y, 0, x, y, r * 2.4);
    halo.addColorStop(0, color);
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pen.fillStyle = halo;
    pen.fillRect(x - r * 2.4, y - r * 2.4, r * 4.8, r * 4.8);
  }
  pen.fillStyle = lit ? color : '#1A1C1E';
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

// Rows of short strokes standing for small print, `n` to a row.
function scrawl(pen, x, y, w, rows, gap, color, seed) {
  pen.fillStyle = color;
  for (let r = 0; r < rows; r += 1) {
    let cx = x;
    for (let k = 0; cx < x + w * (0.55 + 0.45 * hash(seed + r * 7)); k += 1) {
      const long = gap * (0.5 + 1.4 * hash(seed + r * 13 + k * 3));
      pen.fillRect(cx, y + r * gap, Math.min(long, x + w - cx), Math.max(1, gap * 0.38));
      cx += long + gap * 0.45;
    }
  }
}

// A screen's glass: near-black blue, its edge lit, scan lines over it.
function glass(pen, w, h, back = DISPLAY.back, edge = 'rgba(111, 200, 255, 0.55)') {
  pen.fillStyle = back;
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
  bloom.addColorStop(0, 'rgba(40, 120, 220, 0.22)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = edge;
  pen.lineWidth = Math.max(2, w * 0.012);
  pen.strokeRect(pen.lineWidth, pen.lineWidth, w - 2 * pen.lineWidth, h - 2 * pen.lineWidth);
}
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.2)';
  for (let y = 0; y < h; y += 3) pen.fillRect(0, y, w, 1);
}

// The blue screens aboard (K1): a wireframe schematic with callouts; a plotting grid with a route;
// level bars; lines of print; a waveform.
function blueScreen(kind, seed) {
  return (pen, w, h) => {
    glass(pen, w, h);
    const ink = 'rgba(120, 210, 255, 0.95)';
    const dim = 'rgba(90, 170, 240, 0.55)';
    pen.strokeStyle = ink;
    pen.lineWidth = Math.max(1.5, w * 0.008);
    if (kind === 'schematic') {
      const [cx, cy, r] = [w * (0.36 + 0.1 * hash(seed)), h * 0.52, h * 0.3];
      pen.beginPath();
      pen.arc(cx, cy, r, 0, TAU);
      pen.stroke();
      pen.beginPath();
      pen.arc(cx, cy, r * 0.55, 0, TAU);
      pen.stroke();
      pen.strokeRect(cx - r * 1.5, cy - r * 0.25, r * 3, r * 0.5);
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * TAU + 0.4 + hash(seed + k);
        const [ex, ey] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        const lx = ex > cx ? w * 0.9 : w * 0.06;
        pen.strokeStyle = dim;
        pen.beginPath();
        pen.moveTo(ex, ey);
        pen.lineTo(lx, ey);
        pen.stroke();
        scrawl(pen, ex > cx ? w * 0.74 : w * 0.06, ey - h * 0.07, w * 0.18, 1, h * 0.05, ink, seed + k * 5);
      }
      scrawl(pen, w * 0.06, h * 0.08, w * 0.5, 1, h * 0.06, '#CFEFFF', seed + 9);
    } else if (kind === 'grid') {
      pen.strokeStyle = dim;
      pen.lineWidth = 1;
      for (let i = 1; i < 8; i += 1) {
        pen.beginPath();
        pen.moveTo((i / 8) * w, 0);
        pen.lineTo((i / 8) * w, h);
        pen.moveTo(0, (i / 8) * h);
        pen.lineTo(w, (i / 8) * h);
        pen.stroke();
      }
      pen.strokeStyle = '#9FFFD8';
      pen.lineWidth = Math.max(2, w * 0.01);
      pen.beginPath();
      for (let i = 0; i <= 6; i += 1) {
        const [x, y] = [w * (0.1 + i * 0.13), h * (0.75 - 0.5 * hash(seed + i))];
        i ? pen.lineTo(x, y) : pen.moveTo(x, y);
      }
      pen.stroke();
      for (let i = 0; i < 5; i += 1) dot(pen, w * (0.15 + 0.7 * hash(seed + i * 3)), h * (0.2 + 0.6 * hash(seed + i * 5)), Math.max(2, w * 0.012), i ? '#7CC8FF' : '#FF6A4A');
    } else if (kind === 'bars') {
      const n = 7;
      for (let i = 0; i < n; i += 1) {
        const level = 0.25 + 0.7 * hash(seed + i);
        const bx = w * (0.08 + (i * 0.84) / n);
        const bw = (w * 0.84) / n - w * 0.025;
        pen.fillStyle = 'rgba(70, 150, 230, 0.25)';
        pen.fillRect(bx, h * 0.2, bw, h * 0.65);
        pen.fillStyle = level > 0.8 ? '#FFB347' : '#5FC2FF';
        pen.fillRect(bx, h * (0.85 - 0.65 * level), bw, h * 0.65 * level);
      }
      scrawl(pen, w * 0.08, h * 0.07, w * 0.6, 1, h * 0.07, '#CFEFFF', seed);
    } else if (kind === 'wave') {
      pen.beginPath();
      for (let i = 0; i <= 60; i += 1) {
        const x = w * (0.05 + i * 0.015);
        const y = h * (0.5 + 0.3 * Math.sin(i * 0.5 + seed) * Math.sin(i * 0.13 + seed * 2));
        i ? pen.lineTo(x, y) : pen.moveTo(x, y);
      }
      pen.stroke();
      scrawl(pen, w * 0.06, h * 0.08, w * 0.4, 1, h * 0.07, '#CFEFFF', seed);
      scrawl(pen, w * 0.06, h * 0.84, w * 0.88, 1, h * 0.06, dim, seed + 3);
    } else {
      scrawl(pen, w * 0.07, h * 0.12, w * 0.86, 7, h * 0.11, ink, seed);
      pen.fillStyle = 'rgba(120, 210, 255, 0.25)';
      pen.fillRect(w * 0.05, h * (0.1 + 0.11 * Math.floor(hash(seed) * 6)), w * 0.9, h * 0.09);
    }
    scan(pen, w, h);
  };
}

// The purple screens of the side consoles (22): violet rings round a lit core, blue print beside.
function violet(seed) {
  return (pen, w, h) => {
    glass(pen, w, h, '#0E0820', 'rgba(170, 130, 255, 0.6)');
    const [cx, cy, r] = [w * 0.33, h * 0.52, h * 0.32];
    const core = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
    core.addColorStop(0, 'rgba(255, 150, 255, 0.95)');
    core.addColorStop(0.45, 'rgba(170, 70, 230, 0.7)');
    core.addColorStop(1, 'rgba(60, 20, 120, 0)');
    pen.fillStyle = core;
    pen.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    pen.strokeStyle = 'rgba(210, 170, 255, 0.9)';
    pen.lineWidth = Math.max(1.5, w * 0.012);
    for (const k of [0.6, 1]) {
      pen.beginPath();
      pen.arc(cx, cy, r * k, 0, TAU);
      pen.stroke();
    }
    scrawl(pen, w * 0.6, h * 0.25, w * 0.34, 4, h * 0.13, '#9FD0FF', seed);
    scan(pen, w, h);
  };
}

// Red readouts and lamps under dark glass (21): figures in red, a row of lamps.
function readouts(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#120404';
    pen.fillRect(0, 0, w, h);
    const cells = 3;
    for (let i = 0; i < cells; i += 1) {
      const [x, cw] = [w * (0.04 + i * 0.32), w * 0.28];
      pen.fillStyle = '#240808';
      pen.fillRect(x, h * 0.12, cw, h * 0.5);
      const words = String(Math.floor(100 + hash(seed + i) * 899));
      text(pen, words, x + cw / 2, h * 0.53, { font: fitFont(pen, words, cw * 0.86, Math.round(h * 0.4), FACE, 700, 2), color: '#FF4A30', align: 'center', track: '2px' });
    }
    for (let i = 0; i < 10; i += 1) dot(pen, w * (0.06 + i * 0.096), h * 0.8, Math.max(2, h * 0.055), hash(seed + i * 3) > 0.45 ? '#FF3A24' : '#FFB347', hash(seed + i * 7) > 0.25);
  };
}

// Keys lit in blocks, as on the consoles' tops (19, 20).
function keypad(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#0A0D10';
    pen.fillRect(0, 0, w, h);
    const palette = ['#5FC2FF', '#FF5A3D', '#FFB347', '#6DFFA8', '#E8F4FF'];
    const [cols, rows] = [Math.round(w / 22), Math.round(h / 22)];
    const [cw, ch] = [w / cols, h / rows];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const k = seed + r * 31 + c;
        const on = hash(k) < 0.5;
        pen.fillStyle = on ? palette[Math.floor(hash(k * 3.3) * palette.length)] : '#22282E';
        pen.fillRect(c * cw + cw * 0.14, r * ch + ch * 0.18, cw * 0.72, ch * 0.64);
      }
    }
  };
}

// The overhead console's face (22): two small blue screens either side of a block of red and white
// lamps.
function overhead(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#10161C';
    pen.fillRect(0, 0, w, h);
    for (const [x0, x1] of [[0.05, 0.3], [0.7, 0.95]]) {
      pen.save();
      pen.translate(w * x0, h * 0.18);
      blueScreen('lines', seed + x0 * 10)(pen, w * (x1 - x0), h * 0.64);
      pen.restore();
    }
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const k = seed + r * 11 + c;
        pen.fillStyle = hash(k) > 0.55 ? '#FF4A36' : hash(k) > 0.3 ? '#F2F6FA' : '#30363C';
        pen.fillRect(w * (0.34 + c * 0.042), h * (0.2 + r * 0.22), w * 0.03, h * 0.14);
      }
    }
  };
}

// The galaxy map (23, 24): the spiral in yellow and orange round a white core in a teal haze, the
// voyage's worlds as small bodies, a ring round the one plotted and its name in a yellow bar; once
// the course home is plotted, the ring on the hangar's world and HOME in the bar, the course drawn.
function drawGalaxy(pen, w, h, view = {}) {
  pen.fillStyle = '#020306';
  pen.fillRect(0, 0, w, h);
  const [cx, cy] = [w * 0.5, h * 0.42];
  const tilt = -0.45;
  const at = (a, d, flat = 0.55) => {
    const [px, py] = [Math.cos(a) * d, Math.sin(a) * d * flat];
    return [cx + px * Math.cos(tilt) - py * Math.sin(tilt), cy + px * Math.sin(tilt) + py * Math.cos(tilt)];
  };
  const haze = pen.createRadialGradient(cx + w * 0.12, cy, 0, cx + w * 0.12, cy, w * 0.55);
  haze.addColorStop(0, 'rgba(60, 150, 140, 0.45)');
  haze.addColorStop(1, 'rgba(10, 40, 50, 0)');
  pen.fillStyle = haze;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'lighter';
  const R = w * 0.46;
  for (let arm = 0; arm < 2; arm += 1) {
    for (let i = 0; i < 260; i += 1) {
      const t = i / 260;
      const a = arm * P + t * 3.4 * P + (hash(i + arm * 977) - 0.5) * 0.5;
      const d = R * (0.08 + 0.9 * t) * (0.85 + 0.3 * hash(i * 3 + arm));
      const [x, y] = at(a, d);
      const size = w * (0.05 - 0.035 * t) * (0.6 + 0.6 * hash(i * 7 + arm));
      const blob = pen.createRadialGradient(x, y, 0, x, y, size);
      const warm = t < 0.35 ? '255, 226, 150' : t < 0.7 ? '255, 176, 70' : '220, 120, 50';
      blob.addColorStop(0, `rgba(${warm}, ${0.22 - 0.1 * t})`);
      blob.addColorStop(1, `rgba(${warm}, 0)`);
      pen.fillStyle = blob;
      pen.fillRect(x - size, y - size, 2 * size, 2 * size);
    }
  }
  const core = pen.createRadialGradient(cx, cy, 0, cx, cy, w * 0.14);
  core.addColorStop(0, 'rgba(255, 255, 240, 1)');
  core.addColorStop(0.35, 'rgba(255, 236, 170, 0.75)');
  core.addColorStop(1, 'rgba(255, 190, 90, 0)');
  pen.fillStyle = core;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
  // Dust lanes along the arms.
  pen.strokeStyle = 'rgba(60, 30, 10, 0.35)';
  pen.lineWidth = Math.max(1.5, w * 0.008);
  for (let arm = 0; arm < 2; arm += 1) {
    pen.beginPath();
    for (let i = 0; i <= 40; i += 1) {
      const t = 0.12 + (i / 40) * 0.7;
      const [x, y] = at(arm * P + t * 3.4 * P + 0.25, R * (0.08 + 0.9 * t));
      i ? pen.lineTo(x, y) : pen.moveTo(x, y);
    }
    pen.stroke();
  }
  // The worlds, the plotted one ringed; the hangar's world, and the course, once home is plotted.
  const tones = ['#D8743E', '#9AA39C', '#7A86C8', '#C8A070', '#B0B6BA'];
  const placed = WORLDS.map(([name, u, v, kind], i) => [name, w * (0.08 + 0.84 * u), h * (0.08 + 0.66 * v), kind, i]);
  for (const [, x, y, kind, i] of placed) dot(pen, x, y, Math.max(2.5, w * 0.012), kind === 'forge' ? '#FF7A4A' : tones[i % tones.length]);
  const home = [w * 0.86, h * 0.14];
  const plotted = view.home ? home : placed.find(([name]) => name === 'DANTOOINE')?.slice(1, 3) ?? home;
  if (view.home) {
    pen.strokeStyle = '#FFD27A';
    pen.setLineDash([w * 0.02, w * 0.014]);
    pen.lineWidth = Math.max(2, w * 0.008);
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(...home);
    pen.stroke();
    pen.setLineDash([]);
    dot(pen, ...home, Math.max(3, w * 0.015), '#FFE6B0');
  }
  pen.strokeStyle = 'rgba(200, 230, 255, 0.9)';
  pen.lineWidth = Math.max(2, w * 0.008);
  pen.beginPath();
  pen.arc(plotted[0], plotted[1], w * 0.06, 0, TAU);
  pen.stroke();
  // The bar under the map with the name in it.
  const [bx, by, bw, bh] = [w * 0.06, h * 0.8, w * 0.88, h * 0.12];
  pen.fillStyle = '#0A1428';
  pen.strokeStyle = '#F2D23A';
  pen.lineWidth = Math.max(2, h * 0.012);
  pen.beginPath();
  pen.moveTo(bx + bh / 2, by);
  pen.lineTo(bx + bw - bh / 2, by);
  pen.arc(bx + bw - bh / 2, by + bh / 2, bh / 2, -P / 2, P / 2);
  pen.lineTo(bx + bh / 2, by + bh);
  pen.arc(bx + bh / 2, by + bh / 2, bh / 2, P / 2, 1.5 * P);
  pen.fill();
  pen.stroke();
  const word = view.home ? 'HOME' : 'DANTOOINE';
  text(pen, word, w / 2, by + bh * 0.72, { font: fitFont(pen, word, bw - bh * 1.4, Math.round(bh * 0.62), FACE, 700, 2), color: '#F2D23A', align: 'center', track: '2px' });
}

// The sessions, as the pilot's inboard screen lists them: across its top what the ship is doing;
// each session in its state's colour, whoever needs the owner first.
function drawSessions(pen, w, h, view) {
  const jump = view.phase === 'jump' || view.phase === 'vortex';
  glass(pen, w, h);
  const bh = h * 0.2;
  pen.fillStyle = jump ? 'rgba(170, 205, 255, 0.3)' : 'rgba(79, 168, 255, 0.18)';
  pen.fillRect(0, 0, w, bh);
  text(pen, 'SESSIONS', w * 0.04, bh * 0.72, { font: fitFont(pen, 'SESSIONS', w * 0.42, Math.round(bh * 0.6), FACE, 700, 1), color: DISPLAY.ink, track: '1px' });
  const word = PHASE[view.phase] ?? 'DOCKED';
  text(pen, word, w * 0.96, bh * 0.72, { font: fitFont(pen, word, w * 0.48, Math.round(bh * 0.6), FACE, 700, 1), color: jump ? '#E2EEFF' : DISPLAY.amber, align: 'right', track: '1px' });
  const list = ranked(view.sessions);
  const [x0, room, top] = [w * 0.06, w * 0.88, bh + h * 0.04];
  if (view.empty) {
    EMPTY.forEach((line, i) => text(pen, line, x0, top + (h - top) * (0.35 + i * 0.35), { font: fitFont(pen, line, room, Math.round(h * 0.13), FACE, 700, 0), color: '#E8F6FF' }));
  } else if (!list.length) {
    text(pen, 'NO SESSIONS', x0, top + (h - top) * 0.5, { font: fitFont(pen, 'NO SESSIONS', room, Math.round(h * 0.13), FACE, 700, 0), color: DISPLAY.ink });
  } else {
    const most = 4;
    const rows = Math.min(most, Math.max(2, list.length));
    const shown = list.slice(0, list.length > most ? most - 1 : most);
    const slot = (h - top - h * 0.03) / rows;
    shown.forEach((entry, i) => {
      const y = top + slot * i;
      const hue = STATE[entry.status] ?? STATE.unknown;
      pen.fillStyle = hue;
      pen.fillRect(x0, y + slot * 0.14, Math.max(3, w * 0.01), slot * 0.72);
      const name = entry.name ?? '';
      const word2 = WORD[entry.status] ?? WORD.unknown;
      text(pen, name, x0 + w * 0.03, y + slot * 0.62, { font: fitFont(pen, name, room * 0.6, Math.round(slot * 0.5), FACE, 700, 0), color: '#E8F6FF' });
      text(pen, word2, x0 + room, y + slot * 0.62, { font: fitFont(pen, word2, room * 0.34, Math.round(slot * 0.4), FACE, 600, 0), color: hue, align: 'right' });
    });
    if (list.length > most) text(pen, `+ ${list.length - shown.length} MORE`, x0 + w * 0.03, top + slot * (most - 0.3), { font: fitFont(pen, '+ 99 MORE', room * 0.5, Math.round(slot * 0.4), FACE, 600, 0), color: DISPLAY.ink });
  }
  scan(pen, w, h);
}

// The co-pilot's flight display: what the ship is doing, large, an attitude line and the engines'
// levels.
function drawFlight(pen, w, h, view) {
  const flying = view.phase !== 'docked';
  const jump = view.phase === 'jump' || view.phase === 'vortex';
  glass(pen, w, h);
  const word = PHASE[view.phase] ?? 'DOCKED';
  text(pen, 'FLIGHT', w * 0.05, h * 0.18, { font: fitFont(pen, 'FLIGHT', w * 0.4, Math.round(h * 0.13), FACE, 700, 1), color: DISPLAY.ink, track: '1px' });
  text(pen, word, w * 0.05, h * 0.46, { font: fitFont(pen, word, w * 0.56, Math.round(h * 0.22), FACE, 700, 1), color: jump ? '#E2EEFF' : DISPLAY.amber, track: '1px' });
  const [ax, ay, r] = [w * 0.8, h * 0.36, h * 0.24];
  pen.strokeStyle = 'rgba(120, 210, 255, 0.9)';
  pen.lineWidth = Math.max(1.5, w * 0.008);
  pen.beginPath();
  pen.arc(ax, ay, r, 0, TAU);
  pen.moveTo(ax - r, ay + (flying ? r * 0.15 : 0));
  pen.lineTo(ax + r, ay - (flying ? r * 0.15 : 0));
  pen.stroke();
  for (let i = 0; i < 6; i += 1) {
    const level = flying ? 0.75 + 0.2 * hash(i + 3) : 0.15 + 0.15 * hash(i + 3);
    pen.fillStyle = 'rgba(70, 150, 230, 0.25)';
    pen.fillRect(w * (0.06 + i * 0.1), h * 0.62, w * 0.07, h * 0.3);
    pen.fillStyle = level > 0.85 ? '#FFB347' : '#5FC2FF';
    pen.fillRect(w * (0.06 + i * 0.1), h * (0.92 - 0.3 * level), w * 0.07, h * 0.3 * level);
  }
  scan(pen, w, h);
}

// A panel of switchgear (38): a grey plate in boxes of varied tone, each with toggles, knobs,
// small dark windows, grilles and labels; and the darker plate of a console's switches.
function switchgear(seed, base = '#4A5254') {
  return (pen, w, h) => {
    pen.fillStyle = '#1C2022';
    pen.fillRect(0, 0, w, h);
    let y = 0;
    let row = 0;
    while (y < h - 4) {
      const tall = Math.min(h - y, h * (0.16 + 0.2 * hash(seed + row * 7)));
      let x = 0;
      let col = 0;
      while (x < w - 4) {
        const wide = Math.min(w - x, w * (0.12 + 0.22 * hash(seed + row * 13 + col * 5)));
        const k = seed + row * 37 + col * 11;
        const c = new THREE.Color(base).multiplyScalar(0.75 + 0.45 * hash(k));
        pen.fillStyle = `#${c.getHexString()}`;
        pen.fillRect(x + 2, y + 2, wide - 4, tall - 4);
        pen.fillStyle = 'rgba(255, 255, 255, 0.1)';
        pen.fillRect(x + 2, y + 2, wide - 4, 2);
        const kind = Math.floor(hash(k * 1.7) * 5);
        if (kind === 0) {
          for (let i = 0; i < Math.floor(wide / 14); i += 1) {
            pen.fillStyle = '#15181A';
            pen.fillRect(x + 8 + i * 14, y + tall * 0.35, 6, tall * 0.4);
            pen.fillStyle = '#C9CED2';
            pen.fillRect(x + 9 + i * 14, y + tall * (hash(k + i) > 0.5 ? 0.35 : 0.55), 4, tall * 0.2);
          }
        } else if (kind === 1) {
          for (let i = 0; i < Math.floor(wide / 22); i += 1) {
            pen.fillStyle = '#16191B';
            pen.beginPath();
            pen.arc(x + 14 + i * 22, y + tall / 2, Math.min(8, tall * 0.25), 0, TAU);
            pen.fill();
          }
        } else if (kind === 2) {
          pen.fillStyle = '#0B0E10';
          pen.fillRect(x + wide * 0.15, y + tall * 0.2, wide * 0.7, tall * 0.6);
          pen.fillStyle = 'rgba(120, 200, 255, 0.35)';
          pen.fillRect(x + wide * 0.2, y + tall * 0.3, wide * 0.4 * hash(k + 3) + 6, 3);
        } else if (kind === 3) {
          pen.fillStyle = '#202426';
          for (let i = 0; i < Math.floor(tall / 7); i += 1) pen.fillRect(x + 6, y + 6 + i * 7, wide - 12, 3);
        } else {
          pen.fillStyle = '#D9D2B8';
          pen.fillRect(x + 6, y + 6, wide * 0.5, 6);
          for (let i = 0; i < 4; i += 1) {
            pen.fillStyle = ['#7A2A20', '#2A6A3A', '#8A6A20', '#2A4A7A'][Math.floor(hash(k + i * 3) * 4)];
            pen.fillRect(x + 8 + i * 14, y + tall * 0.55, 9, 9);
          }
        }
        x += wide;
        col += 1;
      }
      y += tall;
      row += 1;
    }
  };
}

// A dark grille of slots in a frame.
function grille(pen, w, h) {
  pen.fillStyle = '#2A2F31';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#0C0E0F';
  const n = Math.floor(w / 12);
  for (let i = 0; i < n; i += 1) pen.fillRect(6 + i * 12, 6, 6, h - 12);
  pen.strokeStyle = '#4A5052';
  pen.lineWidth = 3;
  pen.strokeRect(1.5, 1.5, w - 3, h - 3);
}

// The galaxy map bank's face (23): a grey-blue frame round four screens, rows of small lamps under
// each, a strip of red figures across the top.
function bankFace(pen, w, h) {
  pen.fillStyle = '#3A4650';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.08)';
  pen.fillRect(0, 0, w, 3);
  pen.fillStyle = '#1C2328';
  pen.fillRect(w * 0.48, 0, w * 0.04, h);
  pen.fillRect(0, h * 0.49, w, h * 0.04);
  for (const [fx, fy] of [[0.07, 0.565], [0.53, 0.565], [0.07, 0.085], [0.53, 0.085]]) {
    pen.fillStyle = '#12181C';
    pen.fillRect(w * (fx - 0.02), h * (fy - 0.015), w * 0.44, h * 0.42);
    for (let i = 0; i < 9; i += 1) {
      const lit = hash(fx * 31 + fy * 17 + i) > 0.35;
      pen.fillStyle = lit ? (hash(i * 3 + fx * 7) > 0.6 ? '#FF4A30' : '#5FB8FF') : '#20262A';
      pen.fillRect(w * (fx + 0.02 + i * 0.042), h * (fy + 0.375), w * 0.025, h * 0.012);
    }
  }
}

///////////////
// The seats
///////////////

// A seat on a post, its back tall and dark red-brown in a grey frame (22): `at` [x, z] the floor
// under the seated eye, `dir` the way it faces, `tall` the top of its back. The back's front face is
// 0.2 m behind the eye at the cushion and leans back from there.
function chair(b, at, dir, tall = 1.42) {
  const r = cross(dir, Y);
  const axes = [r, Y, dir];
  const o = [at[0], 0, at[1]];
  const p = (u, v, w) => add(add(add(o, r, u), Y, v), dir, w);
  block(b.rib, p(0, 0.012, 0.02), axes, [0.22, 0.012, 0.24]);
  rod(b.pipe, p(0, 0.02, 0.02), p(0, 0.37, 0.02), 0.055, 10);
  const post = p(0, 0, 0.02);
  drum(b.chrome, post[0], post[2], 0.09, 0.33, 0.37, 10);
  block(b.door, p(0, 0.385, 0.05), axes, [0.25, 0.012, 0.24]);
  block(b.leather, p(0, 0.44, 0.05), axes, [0.24, 0.045, 0.23]);
  rod(b.leather, p(-0.24, 0.45, 0.28), p(0.24, 0.45, 0.28), 0.04, 8);
  // The back, leaning back from its foot behind the cushion: the padding, the grey shell behind it,
  // the red-brown panel on the shell's back, the side rails and the headrest.
  const lean = 0.1;
  const up = [Y[0] * Math.cos(lean) - dir[0] * Math.sin(lean), Math.cos(lean), Y[2] * Math.cos(lean) - dir[2] * Math.sin(lean)];
  const fwd = unit(cross(up, r)).map((v) => -v);
  const bx = [r, up, fwd];
  const foot = p(0, 0.47, -0.2);
  const long = tall - 0.47;
  const on = (u, along, w) => add(add(add(foot, r, u), up, along), fwd, w);
  block(b.leather, on(0, (long - 0.14) / 2, -0.055), bx, [0.23, (long - 0.14) / 2, 0.055]);
  for (let k = 1; k < 4; k += 1) block(b.trim, on(0, (k * (long - 0.14)) / 4, -0.002), bx, [0.21, 0.008, 0.004]);
  block(b.door, on(0, long / 2 - 0.02, -0.15), bx, [0.26, long / 2 - 0.02, 0.045]);
  block(b.leather, on(0, long / 2 - 0.04, -0.198), bx, [0.2, long / 2 - 0.12, 0.005]);
  for (const side of [-1, 1]) block(b.door, on(side * 0.255, (long - 0.1) / 2, -0.07), bx, [0.025, (long - 0.1) / 2, 0.075]);
  block(b.leather, on(0, long - 0.07, -0.07), bx, [0.16, 0.07, 0.07]);
  // The arms, each on a strut from the seat's pan.
  for (const side of [-1, 1]) {
    block(b.door, p(side * 0.3, 0.64, 0.02), axes, [0.032, 0.022, 0.19]);
    block(b.leather, p(side * 0.3, 0.668, 0.02), axes, [0.03, 0.008, 0.17]);
    block(b.rib, p(side * 0.3, 0.52, -0.08), axes, [0.015, 0.11, 0.015]);
    block(b.rib, p(side * 0.3, 0.52, 0.12), axes, [0.015, 0.11, 0.015]);
  }
}

///////////////
// build
///////////////

// The forward corridor, into the heaps `c`, the glow screens `g` and the panels `pl`.
function buildCorridor(c, g, pl, zone, sheets) {
  const [x0] = HALL_PATH[0];
  const stbd = x0 - HALL.half;
  // The deck, along the path and under the hold's ring from the hold's round wall.
  sweep(c.deck, HALL_PATH, [[-HALL.half, 0], [HALL.half, 0]], -1);
  const { at: holdAt, r: holdR } = LAYOUT.hold;
  const arc = (x) => holdAt[1] + Math.sqrt(holdR * holdR - (x - holdAt[0]) ** 2);
  for (let k = 0; k < 6; k += 1) {
    const [xa, xb] = [stbd + (2 * HALL.half * k) / 6, stbd + (2 * HALL.half * (k + 1)) / 6];
    quad(c.deck, [[xa, 0, arc(xa)], [xb, 0, arc(xb)], [xb, 0, HALL_FROM], [xa, 0, HALL_FROM]], Y);
  }
  // The walls, the lean and the roof, the starboard wall left open for the comms room's doorway.
  sweep(c.wall, HALL_PATH, HALL_PROFILE.slice(0, 2), 1, (i) => i === 0);
  sweep(c.wall, HALL_PATH, HALL_PROFILE.slice(4), 1);
  sweep(c.panel, HALL_PATH, HALL_PROFILE.slice(1, 3), 1);
  sweep(c.panel, HALL_PATH, HALL_PROFILE.slice(3, 5), 1);
  sweep(c.ceiling, HALL_PATH, HALL_PROFILE.slice(2, 4), 1);
  const stbdEnd = offsetPath(HALL_PATH, -HALL.half)[1][1];
  const inward = [1, 0, 0];
  wall(c.wall, [stbd, HALL_FROM], [stbd, PASS.z[0]], 0, KNEE, inward);
  wall(c.wall, [stbd, PASS.z[1]], [stbd, stbdEnd], 0, KNEE, inward);
  wall(c.wall, [stbd, PASS.z[0]], [stbd, PASS.z[1]], PASS.high, KNEE, inward);
  // A dark kick along the foot of each wall, and pipes along the lean.
  sweep(c.rib, HALL_PATH, [[-HALL.half + 0.012, 0], [-HALL.half + 0.012, 0.12]], 1, (i) => i === 0);
  sweep(c.rib, HALL_PATH, [[HALL.half - 0.012, 0.12], [HALL.half - 0.012, 0]], 1);
  cube(c.rib, 0.024, 0.12, PASS.z[0] - 0.05 - HALL_FROM, stbd + 0.012, 0.06, (HALL_FROM + PASS.z[0] - 0.05) / 2, ['-u']);
  for (const side of [-1, 1]) {
    const line = offsetPath(HALL_PATH, side * (HALL.half - 0.09));
    for (let i = 0; i < line.length - 1; i += 1) rod(c.pipe, [line[i][0], 2.34, line[i][1]], [line[i + 1][0], 2.34, line[i + 1][1]], 0.028, 8);
    const low = offsetPath(HALL_PATH, side * (HALL.half - 0.05));
    for (let i = 0; i < low.length - 1; i += 1) rod(c.chrome, [low[i][0], 2.27, low[i][1]], [low[i + 1][0], 2.27, low[i + 1][1]], 0.014, 6);
  }
  // A rib frame in each straight run clear of the doorway, and round the hold's ring and the
  // cockpit's, the walls' ends.
  const ribAt = [[[x0, HALL_FROM + 0.35], Z], [[(HALL_PATH[1][0] + HALL_PATH[2][0]) / 2, (HALL_PATH[1][1] + HALL_PATH[2][1]) / 2], [-1, 0, 1]]];
  for (const [at, along] of ribAt) rib(c.rib, at, [along[0], along[2]], HALL_PROFILE);
  // White bar lamps down the roof.
  const lampY = HALL.roof - 0.085;
  barLamp(c, [x0, lampY, 3.75], Z, 0.8);
  barLamp(c, [x0, lampY, 4.85], Z, 0.8);
  barLamp(c, [(HALL_PATH[1][0] + HALL_PATH[2][0]) / 2, lampY, (HALL_PATH[1][1] + HALL_PATH[2][1]) / 2 + 0.05], [-1, 0, 1], 0.7);
  // What closes the round doorways round the corridor: the hold's, seen from the hold; the
  // cockpit's, seen from the cockpit.
  lunes(c.wall, x0, HALL_FROM, [0, 0, -1]);
  lunes(c.wall, HALL_PATH[3][0], HALL_TO, Z);
  // The cyan panel of two linked circles on the port wall opposite the comms room's doorway, and a
  // three-circle panel on the dogleg's port wall (29).
  const port = x0 + HALL.half;
  circlePanel(zone, 2, { vertical: true, x: port - 0.012, y: 1.38, z: DOOR['d-comms'].at[2], ry: -P / 2, name: 'ebonhawk-corridor-circles' });
  const bend = offsetPath(HALL_PATH, HALL.half);
  const mid = [(bend[1][0] + bend[2][0]) / 2, (bend[1][1] + bend[2][1]) / 2];
  circlePanel(zone, 3, { x: mid[0] - 0.009, y: 1.5, z: mid[1] - 0.009, ry: (-3 * P) / 4, size: 0.26, name: 'ebonhawk-corridor-circles' });
  // The small wall console near the hold (29): a box, its purple screen and keys.
  const box = { z: HALL_FROM + 0.75, y: 1.36 };
  cube(c.console, 0.07, 0.26, 0.3, port - 0.035, box.y, box.z, ['+u']);
  cube(c.rib, 0.09, 0.03, 0.32, port - 0.045, box.y - 0.145, box.z);
  paste(g, sheets.glow, 'tiny', [port - 0.071, box.y + 0.03, box.z], [0, 0, 1], Y, 0.2, 0.15);
  paste(g, sheets.glow, 'keys2', [port - 0.071, box.y - 0.085, box.z], [0, 0, 1], Y, 0.22, 0.05);
  // Beside the comms room's doorway, its panel; switchgear along the dogleg's starboard wall.
  cube(c.console, 0.05, 0.3, 0.16, stbd + 0.025, 1.3, PASS.z[0] - 0.24, ['-u']);
  paste(g, sheets.glow, 'redout', [stbd + 0.052, 1.36, PASS.z[0] - 0.24], [0, 0, -1], Y, 0.13, 0.06);
  paste(g, sheets.glow, 'keys', [stbd + 0.052, 1.24, PASS.z[0] - 0.24], [0, 0, -1], Y, 0.12, 0.09);
  const sb = offsetPath(HALL_PATH, -HALL.half);
  const sdir = unit([sb[2][0] - sb[1][0], 0, sb[2][1] - sb[1][1]]);
  const smid = [(sb[1][0] + sb[2][0]) / 2, (sb[1][1] + sb[2][1]) / 2];
  paste(pl, sheets.plate, 'gear2', [smid[0] + 0.006, 1.35, smid[1] - 0.006], sdir.map((v) => -v), Y, 1.0, 0.8);
}

// The communications room, into the heaps `m`.
function buildComms(m, g, pl, sheets) {
  const [x0, x1] = COMMS.x;
  const [z0, z1] = COMMS.z;
  const roof = COMMS.roof;
  // The corner the corridor's dogleg cuts off, on the line of its starboard wall.
  const sb = offsetPath(HALL_PATH, -HALL.half);
  const cut = sb[1][0] + sb[1][1];
  const ne = [[x1, cut - x1], [cut - z1, z1]];
  // Deck, ceiling and walls.
  for (const [into, y, facing] of [[m.deck, 0, Y], [m.ceiling, roof, [0, -1, 0]]]) {
    quad(into, [[x0, y, z0], [x1, y, z0], [x1, y, ne[0][1]], [x0, y, ne[0][1]]], facing);
    poly(into, [[x0, y, ne[0][1]], [x1, y, ne[0][1]], [ne[1][0], y, z1], [x0, y, z1]], facing);
  }
  wall(m.wall, [x0, z0], [x0, z1], 0, roof, X);
  wall(m.wall, [x0, z0], [x1, z0], 0, roof, Z);
  wall(m.wall, [x0, z1], ne[1], 0, roof, [0, 0, -1]);
  wall(m.wall, ne[0], ne[1], 0, roof, [-1, 0, -1]);
  wall(m.wall, [x1, z0], [x1, PASS.z[0]], 0, roof, [-1, 0, 0]);
  wall(m.wall, [x1, PASS.z[1]], ne[0], 0, roof, [-1, 0, 0]);
  wall(m.wall, [x1, PASS.z[0]], [x1, PASS.z[1]], PASS.high, roof, [-1, 0, 0]);
  // The doorway through to the corridor: its passage and its lining.
  quad(m.deck, [[PASS.x[0], 0, PASS.z[0]], [PASS.x[1], 0, PASS.z[0]], [PASS.x[1], 0, PASS.z[1]], [PASS.x[0], 0, PASS.z[1]]], Y);
  quad(m.ceiling, [[PASS.x[0], PASS.high, PASS.z[0]], [PASS.x[1], PASS.high, PASS.z[0]], [PASS.x[1], PASS.high, PASS.z[1]], [PASS.x[0], PASS.high, PASS.z[1]]], [0, -1, 0]);
  wall(m.rib, [PASS.x[0], PASS.z[0]], [PASS.x[1], PASS.z[0]], 0, PASS.high, Z);
  wall(m.rib, [PASS.x[0], PASS.z[1]], [PASS.x[1], PASS.z[1]], 0, PASS.high, [0, 0, -1]);
  plainDoor(m, PASS.x[0], PASS.x[1], PASS.z[0], PASS.z[1], PASS.high);
  cube(m.hazard, PASS.x[1] - PASS.x[0], 0.006, 0.08, (PASS.x[0] + PASS.x[1]) / 2, 0.003, DOOR['d-comms'].at[2], ['-v']);
  // Ribs across the ceiling, a ribbed duct along its forward edge, the lamp under it (38).
  for (const z of [3.95, 4.65, 5.35]) cube(m.rib, x1 - x0, 0.05, 0.08, (x0 + x1) / 2, roof - 0.025, z, ['+v']);
  rod(m.pipe, [x0, 2.2, z1 - 0.2], [-1.25, 2.2, z1 - 0.2], 0.11, 10);
  for (let k = 0; k < 6; k += 1) {
    const x = x0 + 0.15 + k * 0.26;
    rod(m.rib, [x - 0.025, 2.2, z1 - 0.2], [x + 0.025, 2.2, z1 - 0.2], 0.125, 10);
  }
  barLamp(m, [-1.25, roof - 0.085, 5.05], X, 0.7, 0.16);
  // The raked desk along the aft wall: its cabinet, top, the raked board with the big blue screen
  // and switch panels either side, keys on the top (38).
  const [dx0, dx1] = DESK.x;
  const dmid = (dx0 + dx1) / 2;
  const dw = dx1 - dx0;
  cube(m.panel, dw, DESK.top - 0.04, DESK.z[1] - z0 - 0.06, dmid, (DESK.top - 0.04) / 2, z0 + (DESK.z[1] - z0 - 0.06) / 2, ['-w', '-v']);
  cube(m.rib, dw, 0.08, 0.02, dmid, 0.04, DESK.z[1] - 0.07, ['-w']);
  cube(m.console, dw, 0.04, DESK.z[1] - z0, dmid, DESK.top - 0.02, (z0 + DESK.z[1]) / 2, ['-w']);
  const rake = 0.3;
  const up = [0, Math.cos(rake), -Math.sin(rake)];
  const out = [0, Math.sin(rake), Math.cos(rake)];
  const board = [dmid, DESK.top + 0.42, z0 + 0.2];
  block(m.console, board, [X, up, out], [dw / 2, 0.42, 0.03], ['-w']);
  const boardFace = add(board, out, 0.03);
  paste(g, sheets.glow, 'big', add(boardFace, X, -0.08), X, up, 0.72, 0.42);
  paste(pl, sheets.plate, 'sw1', add(add(boardFace, X, 0.53), up, 0.0), X, up, 0.4, 0.7);
  paste(pl, sheets.plate, 'sw2', add(add(boardFace, X, -0.62), up, 0.0), X, up, 0.24, 0.7);
  paste(g, sheets.glow, 'redout', add(add(boardFace, X, -0.08), up, -0.3), X, up, 0.4, 0.1);
  paste(g, sheets.glow, 'keys', [dmid - 0.1, DESK.top + 0.001, DESK.z[1] - 0.12], X, [0, 0, -1], 0.55, 0.12, 0.002);
  paste(pl, sheets.plate, 'sw3', [dmid + 0.5, DESK.top + 0.001, DESK.z[1] - 0.14], X, [0, 0, -1], 0.4, 0.16, 0.002);
  // The switchgear over it, and on the outboard and forward walls.
  paste(pl, sheets.plate, 'gear1', [dmid, 1.98, z0 + 0.004], X, Y, dw, 0.62);
  paste(pl, sheets.plate, 'gear2', [x0 + 0.004, 1.95, 4.25], [0, 0, -1], Y, 1.0, 0.75);
  // The counter on the outboard wall, two blue screens over it.
  const [cx0, cx1] = COUNTER.x;
  const [cz0, cz1] = COUNTER.z;
  cube(m.panel, cx1 - cx0, COUNTER.top, cz1 - cz0, (cx0 + cx1) / 2, COUNTER.top / 2, (cz0 + cz1) / 2, ['-u', '-v']);
  cube(m.console, cx1 - cx0 + 0.03, 0.03, cz1 - cz0 + 0.03, (cx0 + cx1) / 2 + 0.015, COUNTER.top + 0.015, (cz0 + cz1) / 2, ['-u']);
  paste(pl, sheets.plate, 'sw3', [cx1 + 0.002, COUNTER.top * 0.55, (cz0 + cz1) / 2], [0, 0, -1], Y, cz1 - cz0 - 0.1, 0.5);
  cube(m.rib, 0.04, 0.55, cz1 - cz0, x0 + 0.02, 1.4, (cz0 + cz1) / 2, ['-u']);
  for (const [z, name] of [[cz0 + 0.24, 'sch3'], [cz1 - 0.24, 'lines2']]) paste(g, sheets.glow, name, [x0 + 0.042, 1.42, z], [0, 0, -1], Y, 0.4, 0.3);
  paste(pl, sheets.plate, 'gear1', [x0 + 0.004, 2.0, (cz0 + cz1) / 2], [0, 0, -1], Y, cz1 - cz0, 0.6);
  // The flat desk on the forward wall: two screens lying in its top, two upright on the wall.
  const [fx0, fx1] = FLAT.x;
  const fmid = (fx0 + fx1) / 2;
  cube(m.panel, fx1 - fx0, FLAT.top, FLAT.z[1] - FLAT.z[0], fmid, FLAT.top / 2, (FLAT.z[0] + FLAT.z[1]) / 2, ['+w', '-v']);
  cube(m.console, fx1 - fx0 + 0.02, 0.03, FLAT.z[1] - FLAT.z[0] + 0.02, fmid, FLAT.top + 0.015, (FLAT.z[0] + FLAT.z[1]) / 2 - 0.01, ['+w']);
  const tilt = unit([0, 0.25, 1]);
  for (const [x, name] of [[fmid - 0.33, 'flat1'], [fmid + 0.3, 'flat2']]) paste(g, sheets.glow, name, [x, FLAT.top + 0.06, FLAT.z[0] + 0.2], [-1, 0, 0], tilt, 0.5, 0.26, 0.004);
  for (const x of [fmid - 0.33, fmid + 0.3]) {
    const board2 = [x, FLAT.top + 0.06, FLAT.z[0] + 0.2];
    block(m.console, add(board2, cross([-1, 0, 0], tilt), -0.015), [[-1, 0, 0], tilt, cross([-1, 0, 0], tilt)], [0.27, 0.15, 0.012]);
  }
  cube(m.rib, fx1 - fx0, 0.5, 0.04, fmid, 1.45, z1 - 0.02, ['+w']);
  for (const [x, name] of [[fmid - 0.32, 'sch1'], [fmid + 0.32, 'scope']]) paste(g, sheets.glow, name, [x, 1.45, z1 - 0.042], [-1, 0, 0], Y, 0.5, 0.36);
  paste(pl, sheets.plate, 'gear2', [fmid - 0.05, 2.0, z1 - 0.004], [-1, 0, 0], Y, fx1 - fx0 + 0.1, 0.48);
  // The seat at the raked desk, facing it.
  chair(m, CHAIR, [0, 0, -1], 1.15);
}

// The cockpit's shell: deck, walls round the glazed band, ceiling and coves, into `b`.
function buildShell(b, g, pl, sheets) {
  const down = [0, -1, 0];
  // The deck: from the doorway's ring to the bow, its corners cut; a dark grating down the middle.
  quad(b.deck, [[-HALL.half, 0, HALL_TO], [HALL.half, 0, HALL_TO], [HALL.half, 0, REAR], [-HALL.half, 0, REAR]], Y);
  quad(b.deck, [[-HALF, 0, REAR], [HALF, 0, REAR], [HALF, 0, BOW.z], [-HALF, 0, BOW.z]], Y);
  poly(b.deck, [[-HALF, 0, BOW.z], [HALF, 0, BOW.z], [BOW.x, 0, FRONT], [-BOW.x, 0, FRONT]], Y);
  cube(b.console, 0.56, 0.006, PED_Z[0] - REAR - 0.1, 0, 0.003, (REAR + PED_Z[0] - 0.1) / 2, ['-v']);
  for (let k = 0; k < 10; k += 1) cube(b.rib, 0.5, 0.008, 0.035, 0, 0.006, REAR + 0.15 + k * 0.22, ['-v']);
  for (const side of [-1, 1]) cube(b.rib, 0.02, 0.008, PED_Z[0] - REAR - 0.1, side * 0.29, 0.006, (REAR + PED_Z[0] - 0.1) / 2, ['-v']);
  // The side walls round their windows.
  for (const side of [-1, 1]) {
    const x = side * HALF;
    const inward = [-side, 0, 0];
    wall(b.wall, [x, REAR], [x, BOW.z], 0, SILL, inward);
    wall(b.wall, [x, REAR], [x, BOW.z], HEAD, COVE.y, inward);
    wall(b.wall, [x, REAR], [x, SIDE_GLASS[0]], SILL, HEAD, inward);
    wall(b.wall, [x, SIDE_GLASS[1]], [x, BOW.z], SILL, HEAD, inward);
    // The cut corner: below the sill, over the header up to the cove, and either side of its glass.
    const [ca, cb] = [[x, BOW.z], [side * BOW.x, FRONT]];
    const cin = [-side, 0, -1];
    wall(b.wall, ca, cb, 0, SILL, cin);
    quad(b.wall, [[ca[0], HEAD, ca[1]], [cb[0], HEAD, cb[1]], [cb[0], roofAt(BOW.x), cb[1]], [ca[0], COVE.y, ca[1]]], cin);
    const along = (k) => [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k];
    const inset = CORNER_INSET / Math.hypot(cb[0] - ca[0], cb[1] - ca[1]);
    wall(b.wall, ca, along(inset), SILL, HEAD, cin);
    wall(b.wall, along(1 - inset), cb, SILL, HEAD, cin);
    // The rear wall either side of the doorway's collar.
    quad(b.wall, [[side * CUT.half, 0, REAR], [x, 0, REAR], [x, COVE.y, REAR], [side * CUT.half, roofAt(CUT.half), REAR]], Z);
  }
  // The front wall under the sill, over the header and either side of the glass.
  wall(b.wall, [-BOW.x, FRONT], [BOW.x, FRONT], 0, SILL, [0, 0, -1]);
  poly(b.wall, [[-BOW.x, HEAD, FRONT], [BOW.x, HEAD, FRONT], [BOW.x, roofAt(BOW.x), FRONT], [COVE.x, ROOF, FRONT], [-COVE.x, ROOF, FRONT], [-BOW.x, roofAt(BOW.x), FRONT]], [0, 0, -1]);
  for (const side of [-1, 1]) wall(b.wall, [side * FRONT_GLASS, FRONT], [side * BOW.x, FRONT], SILL, HEAD, [0, 0, -1]);
  // The ceiling: flat in the middle, a cove down to each side wall, cut round the bow's corners.
  quad(b.ceiling, [[-COVE.x, ROOF, REAR], [COVE.x, ROOF, REAR], [COVE.x, ROOF, FRONT], [-COVE.x, ROOF, FRONT]], down);
  for (const side of [-1, 1]) {
    const cove = unit([-side * (ROOF - COVE.y), -(HALF - COVE.x), 0]);
    quad(b.panel, [[side * COVE.x, ROOF, REAR], [side * HALF, COVE.y, REAR], [side * HALF, COVE.y, BOW.z], [side * COVE.x, ROOF, BOW.z]], cove);
    poly(b.panel, [[side * COVE.x, ROOF, BOW.z], [side * HALF, COVE.y, BOW.z], [side * BOW.x, roofAt(BOW.x), FRONT], [side * COVE.x, ROOF, FRONT]], cove);
    // Dark grilles in the cove, ribs across it, and the seam where it meets the roof.
    const slope = unit([side * (HALF - COVE.x), -(ROOF - COVE.y), 0]);
    const coveMid = [side * (COVE.x + HALF) / 2, (ROOF + COVE.y) / 2];
    const coveLong = Math.hypot(HALF - COVE.x, ROOF - COVE.y);
    for (const [z0, z1] of [[REAR + 0.25, 8.4], [8.7, 10.3]]) {
      paste(pl, sheets.plate, 'grille', [coveMid[0], coveMid[1], (z0 + z1) / 2], [0, 0, side], slope.map((v) => -v), z1 - z0, coveLong * 0.6, 0.004);
    }
    for (const z of [REAR + 0.1, 8.55, 10.45]) bar(b.rib, [side * COVE.x, ROOF, z], [side * HALF, COVE.y, z], 0.08, 0.04, cove);
    rod(b.rib, [side * COVE.x, ROOF - 0.012, REAR], [side * COVE.x, ROOF - 0.012, FRONT], 0.02, 6);
  }
  // Plates let into the flat roof and a dark vent at its after end (22); no lamps hang in it.
  for (const [z0, z1] of [[REAR + 0.05, 8.1], [8.2, 9.6], [9.7, 10.9]]) cube(b.panel, 2 * COVE.x - 0.3, 0.01, z1 - z0, 0, ROOF - 0.005, (z0 + z1) / 2, ['+v']);
  paste(pl, sheets.plate, 'grille', [0, ROOF - 0.011, REAR + 0.55], X, Z, 0.9, 0.8, 0.002);
}

// The glazed band: the panes, open to what lies outside, and the frames round them, into `b`; the
// panes into `panes`.
function buildGlass(b, zone, panes, shades) {
  const glassMaterial = basic('#BFE3F2', { opacity: 0.1, side: THREE.DoubleSide, fog: false });
  const shadeMaterial = basic('#0B1014', { fog: false });
  const pane = (name, corners, facing) => {
    const into = bin();
    quad(into, corners, facing);
    const made = mesh(zone, into, glassMaterial, `ebonhawk-window-${name}`);
    made.userData.outside = 'window';
    panes.push(made);
    // The same glass, dark, shown in its place while the windows are put away.
    const shade = mesh(zone, into, shadeMaterial, `ebonhawk-window-${name}-shade`);
    shade.visible = false;
    shades.push(shade);
  };
  const back = [0, 0, -1];
  pane('front', [[FRONT_GLASS, SILL, FRONT], [-FRONT_GLASS, SILL, FRONT], [-FRONT_GLASS, HEAD, FRONT], [FRONT_GLASS, HEAD, FRONT]], back);
  for (const side of [-1, 1]) {
    const tag = side > 0 ? 'port' : 'starboard';
    const x = side * HALF;
    pane(`side-${tag}`, [[x, SILL, SIDE_GLASS[0]], [x, SILL, SIDE_GLASS[1]], [x, HEAD, SIDE_GLASS[1]], [x, HEAD, SIDE_GLASS[0]]], [-side, 0, 0]);
    const [ca, cb] = [[x, BOW.z], [side * BOW.x, FRONT]];
    const inset = CORNER_INSET / Math.hypot(cb[0] - ca[0], cb[1] - ca[1]);
    const along = (k) => [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k];
    const [p0, p1] = [along(inset), along(1 - inset)];
    pane(`corner-${tag}`, [[p0[0], SILL, p0[1]], [p1[0], SILL, p1[1]], [p1[0], HEAD, p1[1]], [p0[0], HEAD, p0[1]]], [-side, 0, -1]);
  }
  // The frame (22): a sill ledge and a header beam round the whole band; the corner pillars; the
  // front window's transom and its four struts; the side windows' end posts.
  const W = 0.08;
  const fz = FRONT - 0.001;
  for (const [a, bb, hint] of [
    [[-FRONT_GLASS, SILL, fz], [FRONT_GLASS, SILL, fz], back],
    [[-FRONT_GLASS, HEAD, fz], [FRONT_GLASS, HEAD, fz], back],
    [[-TRANSOM.x, TRANSOM.y, fz], [TRANSOM.x, TRANSOM.y, fz], back],
  ]) bar(b.rib, a, bb, W, 0.07, hint);
  for (const side of [-1, 1]) {
    bar(b.rib, [side * TRANSOM.x, TRANSOM.y, fz], [side * TRANSOM.top, HEAD, fz], W, 0.06, back);
    bar(b.rib, [side * TRANSOM.x, TRANSOM.y, fz], [side * FRONT_GLASS, SILL, fz], W, 0.06, back);
    bar(b.rib, [side * (FRONT_GLASS + 0.05), SILL - 0.04, fz], [side * (FRONT_GLASS + 0.05), HEAD + 0.04, fz], 0.12, 0.1, back);
    const x = side * HALF;
    const inward = [-side, 0, 0];
    for (const y of [SILL, HEAD]) bar(b.rib, [x, y, SIDE_GLASS[0] - 0.04], [x, y, SIDE_GLASS[1] + 0.04], W, 0.07, inward);
    for (const z of [SIDE_GLASS[0], SIDE_GLASS[1]]) bar(b.rib, [x, SILL - 0.04, z], [x, HEAD + 0.04, z], 0.12, 0.09, inward);
    const [ca, cb] = [[x, BOW.z], [side * BOW.x, FRONT]];
    const cin = unit([-side, 0, -1]);
    for (const y of [SILL, HEAD]) bar(b.rib, [ca[0], y, ca[1]], [cb[0], y, cb[1]], W, 0.07, cin);
    for (const [px, pz] of [ca, cb]) bar(b.rib, [px, SILL - 0.04, pz], [px, HEAD + 0.04, pz], 0.16, 0.11, unit(add(cin, inward)));
  }
  // The trim inside the glass along the sill: a dark ledge the consoles stand under.
  for (const side of [-1, 1]) cube(b.console, 0.04, 0.03, SIDE_GLASS[1] - SIDE_GLASS[0], side * (HALF - 0.02), SILL - 0.05, (SIDE_GLASS[0] + SIDE_GLASS[1]) / 2, [side > 0 ? '+u' : '-u']);
}

// The wrap-round console, the pedestal, the overhead console and the levers, into `b`.
function buildConsoles(b, g, pl, zone, sheets) {
  sweep(b.console, CON_PATH, CON_PROFILE, -1);
  // The lip along the top of the upright front, and a lit seam under the raked face.
  const lip = offsetPath(CON_PATH, 0.015);
  for (let i = 0; i < lip.length - 1; i += 1) rod(b.rib, [lip[i][0], 0.615, lip[i][1]], [lip[i + 1][0], 0.615, lip[i + 1][1]], 0.018, 6);
  const seam = offsetPath(CON_PATH, -0.004);
  for (let i = 0; i < seam.length - 1; i += 1) {
    const [a, c] = [seam[i], seam[i + 1]];
    const long = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (long < 0.3) continue;
    const t = unit([c[0] - a[0], 0, c[1] - a[1]]);
    const n = portward(a, c);
    const mid = [(a[0] + c[0]) / 2, 0.56, (a[1] + c[1]) / 2];
    block(b.blue, mid, [t, Y, [n[0], 0, n[1]]], [long / 2 - 0.12, 0.006, 0.003]);
  }
  // On the raked face: a run's position along it, `s` metres from its start, and the face there.
  const runs = CON_PATH.slice(0, -1).map((a, i) => {
    const c = CON_PATH[i + 1];
    const t = unit([c[0] - a[0], 0, c[1] - a[1]]);
    const n = portward(a, c);
    return { a, t, n: [n[0], 0, n[1]] };
  });
  const rakeUp = (run) => unit(add(scale(run.n, RAKE[1][0] - RAKE[0][0]), Y, RAKE[1][1] - RAKE[0][1]));
  const onRake = (run, s, k) => {
    const [d, y] = [RAKE[0][0] + (RAKE[1][0] - RAKE[0][0]) * k, RAKE[0][1] + (RAKE[1][1] - RAKE[0][1]) * k];
    return add(add([run.a[0], y, run.a[1]], run.t, s), run.n, d);
  };
  const onTop = (run, s, d) => add(add([run.a[0], CON.top, run.a[1]], run.t, s), run.n, d);
  const front = runs[2];
  const xAt = (x) => front.a[0] - x;
  // The screens: two before each front seat, the pilot's inboard one the sessions, the co-pilot's
  // the flight; two on each side run, violet; dim and few at the pilot's outboard end.
  const screens = [
    [front, xAt(1.33), 'sch2', 0.36], [front, xAt(-1.33), 'bars', 0.36], [front, xAt(-0.78), null, 0.4],
    [runs[0], 0.32, 'violet1', 0.28], [runs[0], 0.78, 'violet2', 0.28], [runs[4], 0.3, 'violet2', 0.28], [runs[4], 0.76, 'violet1', 0.28],
  ];
  for (const [run, s, name, w] of screens) {
    if (!name) continue;
    paste(g, sheets.glow, name, onRake(run, s, 0.5), run.t, rakeUp(run), w, 0.25, 0.004);
  }
  const view = { phase: 'docked', sessions: [], empty: false };
  const sessionsAt = onRake(front, xAt(0.78), 0.5);
  const display = part(zone, 'ebonhawk-display', ...sessionsAt);
  const sessions = face(display, 0.4, 0.25, (pen, w, h) => drawSessions(pen, w, h, view), [0, 0, 0], front.t, rakeUp(front), { lift: 0.005 });
  hitBox(display, '', 0.44, 0.3, 0.06, 0, 0, 0);
  const flight = face(zone, 0.4, 0.25, (pen, w, h) => drawFlight(pen, w, h, view), onRake(front, xAt(-0.78), 0.5), front.t, rakeUp(front), { lift: 0.005 });
  // Bezels round the front screens, keys and lamps under them and on the top.
  for (const x of [1.33, 0.78, -0.78, -1.33]) {
    for (const k of [0.06, 0.94]) block(b.rib, add(onRake(front, xAt(x), k), cross(front.t, rakeUp(front)), 0.004), [front.t, rakeUp(front), cross(front.t, rakeUp(front))], [0.22, 0.012, 0.006]);
    const calm = x > 1;
    paste(calm ? pl : g, calm ? sheets.plate : sheets.glow, calm ? 'sw3' : 'keys', onTop(front, xAt(x), 0.12), front.t, front.n, 0.36, 0.08, 0.002);
  }
  // Lamps along the top toward the glass, few and dim at the pilot's outboard end.
  const heaps = [b.amber, b.lampGreen, b.red, b.blinkA, b.blinkB, b.blue];
  for (let i = 0; i < 30; i += 1) {
    const x = 1.65 - i * 0.115;
    if (Math.abs(x) < 0.4) continue;
    const k = hash(i * 7 + 3);
    const into = x > 1.0 ? (k > 0.7 ? b.amber : b.rib) : heaps[Math.floor(k * heaps.length)];
    block(into, onTop(front, xAt(x), 0.5), [front.t, Y, front.n], [0.02, 0.006, 0.014]);
  }
  for (const run of [runs[0], runs[4]]) for (let i = 0; i < 7; i += 1) block(heaps[Math.floor(hash(i * 5 + run.a[0]) * heaps.length)], onTop(run, 0.15 + i * 0.13, 0.42), [run.t, Y, run.n], [0.018, 0.006, 0.012]);
  block(b.caution, onTop(front, xAt(0.95), 0.36), [front.t, Y, front.n], [0.035, 0.008, 0.02]);
  // Switch panels lying in the top toward the glass.
  for (const [x, name] of [[1.15, 'sw2'], [0.62, 'sw1'], [-0.62, 'sw2'], [-1.15, 'sw1']]) paste(pl, sheets.plate, name, onTop(front, xAt(x), 0.52), front.t, front.n, 0.42, 0.2, 0.002);
  // Grilles in the upright front, either side of the pedestal.
  for (const x of [1.2, -1.2]) paste(pl, sheets.plate, 'grille', [x, 0.34, CON.z[0] - 0.001], [-1, 0, 0], Y, 0.5, 0.3, 0.001);

  // ---- The pedestal ----
  const [pz0, pz1] = PED_Z;
  const th = TOWER.half;
  const tower = [[TOWER.z[0], 0], [TOWER.z[1], 0], [TOWER.z[1], TOWER.high - 0.08], [TOWER.z[1] - 0.08, TOWER.high], [pz0 + 0.1, TOWER.high], [pz0, TOWER.high - 0.1]];
  for (const side of [-1, 1]) poly(b.console, tower.map(([z, y]) => [side * th, y, z]), [side, 0, 0]);
  for (let i = 0; i < tower.length; i += 1) {
    const [[za, ya], [zb, yb]] = [tower[i], tower[(i + 1) % tower.length]];
    if (ya === 0 && yb === 0) continue;
    quad(b.console, [[-th, ya, za], [th, ya, za], [th, yb, zb], [-th, yb, zb]], [0, -(zb - za), yb - ya]);
  }
  // Three amber bars across its back (19), a grille under them, panels down its sides.
  for (let k = 0; k < 3; k += 1) cube(b.amber, 0.24, 0.035, 0.012, 0, 0.94 + k * 0.075, pz0 - 0.006);
  paste(pl, sheets.plate, 'grille', [0, 0.45, pz0 - 0.002], [-1, 0, 0], Y, 0.4, 0.5, 0.001);
  for (const side of [-1, 1]) {
    paste(pl, sheets.plate, side > 0 ? 'ped1' : 'ped2', [side * (th + 0.002), 0.95, (TOWER.z[0] + TOWER.z[1]) / 2], [0, 0, -side], Y, TOWER.z[1] - TOWER.z[0] - 0.12, 0.6);
    cube(b.rib, 0.012, 0.04, TOWER.z[1] - TOWER.z[0], side * (th + 0.006), 0.2, (TOWER.z[0] + TOWER.z[1]) / 2);
  }
  // Its nose on to the console: low at the tower, raked up toward the glass, screens on the rake
  // facing the seats.
  const nh = NOSE.half;
  const noseZ = [TOWER.z[1], pz1];
  const nose = [[noseZ[0], 0], [noseZ[1], 0], [noseZ[1], NOSE.high], [noseZ[0], NOSE.low]];
  for (const side of [-1, 1]) poly(b.console, nose.map(([z, y]) => [side * nh, y, z]), [side, 0, 0]);
  const noseUp = unit([0, NOSE.high - NOSE.low, noseZ[1] - noseZ[0]]);
  const noseOut = [0, noseUp[2], -noseUp[1]];
  quad(b.console, [[-nh, NOSE.low, noseZ[0]], [nh, NOSE.low, noseZ[0]], [nh, NOSE.high, noseZ[1]], [-nh, NOSE.high, noseZ[1]]], noseOut);
  const noseMid = [0, (NOSE.low + NOSE.high) / 2, (noseZ[0] + noseZ[1]) / 2];
  const noseLong = Math.hypot(NOSE.high - NOSE.low, noseZ[1] - noseZ[0]);
  for (const side of [-1, 1]) paste(g, sheets.glow, side > 0 ? 'lines1' : 'sch1', add(noseMid, X, side * 0.11), [-1, 0, 0], noseUp, 0.2, noseLong * 0.7, 0.004);
  bar(b.rib, [0, NOSE.low, noseZ[0]], [0, NOSE.high, noseZ[1]], 0.02, 0.012, noseOut.map((v) => -v));
  paste(g, sheets.glow, 'keys2', [0, TOWER.high - 0.04, TOWER.z[1] - 0.012], [-1, 0, 0], Y, 0.3, 0.05, 0.001);

  // ---- The overhead console over the front window (22) ----
  const over = { half: 0.6, z: [10.95, 11.35], low: 2.12 };
  const overUp = unit([0, ROOF - over.low, 0.12]);
  const overOut = [0, -overUp[2], overUp[1]].map((v) => -v);
  quad(b.console, [[over.half, over.low, over.z[0]], [-over.half, over.low, over.z[0]], [-over.half, ROOF, over.z[0] + 0.12], [over.half, ROOF, over.z[0] + 0.12]], overOut);
  quad(b.console, [[-over.half, over.low, over.z[0]], [over.half, over.low, over.z[0]], [over.half, over.low, over.z[1]], [-over.half, over.low, over.z[1]]], [0, -1, 0]);
  for (const side of [-1, 1]) poly(b.console, [[side * over.half, over.low, over.z[0]], [side * over.half, over.low, over.z[1]], [side * over.half, ROOF, over.z[1]], [side * over.half, ROOF, over.z[0] + 0.12]], [side, 0, 0]);
  const overMid = [0, (over.low + ROOF) / 2, over.z[0] + 0.06];
  for (const side of [-1, 1]) paste(g, sheets.glow, side > 0 ? 'over1' : 'over2', add(overMid, X, side * 0.29), [-1, 0, 0], overUp, 0.52, 0.2, 0.004);
  bar(b.rib, [-over.half - 0.02, over.low, over.z[0]], [over.half + 0.02, over.low, over.z[0]], 0.03, 0.03, [0, 0, 1]);

  // ---- The hyperdrive levers, on the pilot's console by the pedestal ----
  const levers = part(zone, 'ebonhawk-levers', ...PIVOT);
  const metal = bin();
  const grip = bin();
  const tip = bin();
  for (const side of [-1, 1]) {
    const x = side * LEVER.apart;
    rod(metal, [x, 0, 0], [x, LEVER.long - 0.06, 0], 0.008, 8);
    rod(grip, [x, LEVER.long - 0.07, 0], [x, LEVER.long - 0.005, 0], 0.016, 10);
    rod(tip, [x, LEVER.long - 0.005, 0], [x, LEVER.long + 0.006, 0], 0.016, 10);
    cube(metal, 0.022, 0.03, 0.03, x, 0.015, 0);
  }
  rod(metal, [-LEVER.apart, LEVER.long - 0.1, 0], [LEVER.apart, LEVER.long - 0.1, 0], 0.007, 8);
  const s = surfaces();
  mesh(levers, metal, s.chrome);
  mesh(levers, grip, s.console);
  mesh(levers, tip, s.rust);
  hitBox(levers, '', 0.2, 0.32, 0.16, 0, LEVER.long / 2, 0);
  // Their gate in the top, and a plate round it.
  cube(b.rib, 0.16, 0.008, 0.2, PIVOT[0], CON.top + 0.004, PIVOT[2], ['-v']);
  for (const side of [-1, 1]) cube(b.console, 0.012, 0.01, 0.16, PIVOT[0] + side * LEVER.apart, CON.top + 0.009, PIVOT[2]);
  levers.rotation.x = LEVER.rest;
  return { levers, sessions, flight, view };
}

// The galaxy map's wall bank, to port as you come in, into `b`; its spiral screen in a group of its
// own.
function buildBank(b, g, pl, zone, sheets) {
  const [z0, z1] = BANK.z;
  const zm = (z0 + z1) / 2;
  const long = z1 - z0;
  // The cabinet under the ledge, the ledge, the face the screens are set in.
  cube(b.panel, HALF - BANK.front, BANK.ledge - 0.04, long, (HALF + BANK.front) / 2, (BANK.ledge - 0.04) / 2, zm, ['+u', '-v']);
  cube(b.rib, 0.02, 0.1, long, BANK.front + 0.01, 0.05, zm, ['+u']);
  paste(pl, sheets.plate, 'sw2', [BANK.front - 0.002, 0.5, zm], [0, 0, 1], Y, long - 0.12, 0.55);
  cube(b.console, HALF - BANK.front + 0.03, 0.04, long + 0.04, (HALF + BANK.front) / 2 - 0.015, BANK.ledge - 0.02, zm, ['+u']);
  cube(b.panel, HALF - BANK.face, BANK.top - BANK.ledge, long, (HALF + BANK.face) / 2, (BANK.top + BANK.ledge) / 2, zm, ['+u', '-v']);
  paste(pl, sheets.plate, 'bank', [BANK.face - 0.002, (BANK.top + BANK.ledge) / 2, zm], [0, 0, 1], Y, long, BANK.top - BANK.ledge);
  cube(b.rib, 0.05, 0.05, long + 0.06, BANK.face - 0.01, BANK.top + 0.025, zm);
  for (const z of [z0 - 0.02, z1 + 0.02]) cube(b.rib, 0.06, BANK.top, 0.04, BANK.face - 0.0, BANK.top / 2, z);
  // The screens: three blue, the lower forward one the spiral.
  const names = [['navA', 'navB'], ['navC', null]];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 2; col += 1) {
      const name = names[1 - row][col];
      const [zs0, zs1] = BANK_SCREENS.z[col];
      const [ys0, ys1] = BANK_SCREENS.y[row];
      if (name) paste(g, sheets.glow, name, [BANK.face - 0.004, (ys0 + ys1) / 2, (zs0 + zs1) / 2], [0, 0, 1], Y, zs1 - zs0, ys1 - ys0);
    }
  }
  paste(g, sheets.glow, 'redout', [BANK.face - 0.004, BANK.top - 0.035, zm], [0, 0, 1], Y, long * 0.6, 0.05);
  const [gz0, gz1] = BANK_SCREENS.z[1];
  const [gy0, gy1] = BANK_SCREENS.y[0];
  const navmap = part(zone, 'ebonhawk-navmap', BANK.face - 0.006, (gy0 + gy1) / 2, (gz0 + gz1) / 2);
  const view = { home: false };
  const galaxy = face(navmap, gz1 - gz0, gy1 - gy0, (pen, w, h) => drawGalaxy(pen, w, h, view), [0, 0, 0], [0, 0, 1], Y, { ppm: 720, lift: 0.0 });
  hitBox(navmap, '', 0.06, gy1 - gy0 + 0.1, gz1 - gz0 + 0.1, 0.02, 0, 0);
  // The narrow column of switches forward of it, to the side window.
  const col = { x: HALF - 0.1, z: [z1 + 0.04, SIDE_GLASS[0] - 0.02] };
  cube(b.panel, 0.1, BANK.top - 0.3, col.z[1] - col.z[0], col.x + 0.05, 0.3 + (BANK.top - 0.3) / 2, (col.z[0] + col.z[1]) / 2, ['+u']);
  paste(pl, sheets.plate, 'ped2', [col.x - 0.002, 1.25, (col.z[0] + col.z[1]) / 2], [0, 0, 1], Y, col.z[1] - col.z[0] - 0.04, 1.2);
  paste(g, sheets.glow, 'tiny', [col.x - 0.004, 1.62, (col.z[0] + col.z[1]) / 2], [0, 0, 1], Y, col.z[1] - col.z[0] - 0.08, 0.16);
  return { galaxy, view };
}

// The two seats behind the front ones, each facing a small desk on its side wall; the equipment
// rack on the starboard wall aft; the free-standing console starboard aft (21); into `b`.
function buildAft(b, g, pl, sheets) {
  for (const [x, z, facing] of LAYOUT.rearSeats) {
    const dir = [-Math.sin(facing), 0, -Math.cos(facing)];
    chair(b, [x, z], dir, 1.3);
    const side = Math.sign(x);
    const desk = { x: side * (HALF - 0.14), z: [z - 0.32, z + 0.32], top: 0.78 };
    cube(b.panel, 0.28, desk.top, desk.z[1] - desk.z[0], desk.x, desk.top / 2, z, [side > 0 ? '+u' : '-u', '-v']);
    cube(b.console, 0.3, 0.03, desk.z[1] - desk.z[0] + 0.02, desk.x - side * 0.01, desk.top + 0.015, z, [side > 0 ? '+u' : '-u']);
    paste(pl, sheets.plate, 'sw1', [desk.x - side * 0.142, desk.top * 0.55, z], [0, 0, side], Y, desk.z[1] - desk.z[0] - 0.1, 0.5);
    const tilt = unit([-side * 0.6, 1, 0]);
    const right = [0, 0, side];
    const board = [desk.x + side * 0.02, desk.top + 0.13, z];
    block(b.console, board, [right, tilt, cross(right, tilt)], [0.26, 0.11, 0.012]);
    paste(g, sheets.glow, side > 0 ? 'sch3' : 'grid', add(board, cross(right, tilt), 0.013), right, tilt, 0.42, 0.18, 0.002);
  }
  // The starboard rack aft: switch panels from the deck to the cove, lamps among them.
  const rack = { x: -HALF + 0.06, z: [REAR + 0.08, SIDE_GLASS[0] - 0.05] };
  const rz = (rack.z[0] + rack.z[1]) / 2;
  const rl = rack.z[1] - rack.z[0];
  cube(b.panel, 0.12, COVE.y - 0.04, rl, rack.x, (COVE.y - 0.04) / 2, rz, ['-u']);
  paste(pl, sheets.plate, 'gear1', [rack.x + 0.062, 1.45, rz], [0, 0, -1], Y, rl - 0.06, 0.95);
  paste(pl, sheets.plate, 'sw3', [rack.x + 0.062, 0.55, rz], [0, 0, -1], Y, rl - 0.06, 0.7);
  paste(g, sheets.glow, 'redout', [rack.x + 0.064, 1.04, rz], [0, 0, -1], Y, 0.5, 0.08);
  // The free-standing console: a box, its upper part raked toward the room with the big blue screen,
  // red readouts and keys on the upright face under it (21).
  const [ax, az] = AFTER.at;
  const [hx, hz] = AFTER.half;
  const box = { x: [ax - hx, ax + hx], z: [az - hz, az + hz], low: 0.72, high: 1.12, back: ax - hx + 0.22 };
  cube(b.console, 2 * hx, box.low, 2 * hz, ax, box.low / 2, az, ['-v']);
  cube(b.rib, 2 * hx + 0.02, 0.06, 2 * hz + 0.02, ax, 0.03, az);
  const side = [[box.x[1], box.low], [box.back, box.high], [box.x[0], box.high], [box.x[0], box.low]];
  for (const z of box.z) poly(b.console, side.map(([x, y]) => [x, y, z]), [0, 0, z > az ? 1 : -1]);
  quad(b.console, [[box.x[0], box.high, box.z[0]], [box.back, box.high, box.z[0]], [box.back, box.high, box.z[1]], [box.x[0], box.high, box.z[1]]], Y);
  const up = unit([box.back - box.x[1], box.high - box.low, 0]);
  const out = [up[1], -up[0], 0];
  quad(b.console, [[box.x[1], box.low, box.z[0]], [box.x[1], box.low, box.z[1]], [box.back, box.high, box.z[1]], [box.back, box.high, box.z[0]]], out);
  const rakeMid = [(box.x[1] + box.back) / 2, (box.low + box.high) / 2, az];
  const rakeLong = Math.hypot(box.x[1] - box.back, box.high - box.low);
  paste(g, sheets.glow, 'scope', rakeMid, [0, 0, -1], up, 2 * hz - 0.1, rakeLong - 0.08, 0.004);
  block(b.rib, add(rakeMid, out, 0.006), [[0, 0, -1], up, out], [hz - 0.02, rakeLong / 2 - 0.02, 0.004]);
  paste(g, sheets.glow, 'redout', [box.x[1] + 0.002, box.low - 0.12, az], [0, 0, -1], Y, 2 * hz - 0.12, 0.12);
  paste(g, sheets.glow, 'keys', [box.x[1] + 0.002, box.low - 0.3, az], [0, 0, -1], Y, 2 * hz - 0.12, 0.16);
  paste(pl, sheets.plate, 'grille', [box.x[1] + 0.002, 0.2, az], [0, 0, -1], Y, 2 * hz - 0.14, 0.18);
}

export function build({ zones }) {
  const zone = zones.cockpit;
  const commsZone = zones.comms;
  const heaps = () => Object.fromEntries(['wall', 'deck', 'hazard', 'panel', 'rib', 'ceiling', 'rust', 'trim', 'leather', 'console', 'pipe', 'chrome', 'door', 'gunmetal', 'amber', 'red', 'blue', 'strip', 'lampGreen', 'blinkA', 'blinkB', 'caution'].map((name) => [name, bin()]));
  const c = heaps();
  const b = heaps();
  const m = heaps();
  // The screens and the panels: one picture each, many places on it.
  const sheets = {
    glow: atlas(2048, 1024, [
      ['sch1', 256, 180, blueScreen('schematic', 3)], ['sch2', 256, 180, blueScreen('schematic', 17)], ['sch3', 256, 180, blueScreen('schematic', 29)],
      ['grid', 256, 180, blueScreen('grid', 5)], ['scope', 256, 180, blueScreen('grid', 41)], ['bars', 256, 180, blueScreen('bars', 7)],
      ['lines1', 256, 180, blueScreen('lines', 11)], ['lines2', 256, 180, blueScreen('lines', 23)],
      ['navA', 256, 256, blueScreen('schematic', 51)], ['navB', 256, 256, blueScreen('grid', 61)], ['navC', 256, 256, blueScreen('wave', 71)],
      ['violet1', 224, 200, violet(13)], ['violet2', 224, 200, violet(31)],
      ['big', 512, 300, blueScreen('schematic', 83)], ['flat1', 384, 200, blueScreen('grid', 91)], ['flat2', 384, 200, blueScreen('bars', 97)],
      ['redout', 320, 96, readouts(5)], ['keys', 256, 96, keypad(9)], ['keys2', 320, 64, keypad(21)], ['tiny', 192, 144, violet(47)],
      ['over1', 416, 160, overhead(3)], ['over2', 416, 160, overhead(19)],
    ]),
    plate: atlas(2048, 1024, [
      ['sw1', 256, 256, switchgear(101, '#3E4548')], ['sw2', 256, 256, switchgear(131, '#3A4144')], ['sw3', 256, 256, switchgear(151, '#363C3F')],
      ['ped1', 256, 256, switchgear(171, '#2E3436')], ['ped2', 256, 320, switchgear(191, '#30373A')],
      ['gear1', 512, 320, switchgear(211)], ['gear2', 512, 320, switchgear(241)],
      ['grille', 256, 128, grille], ['bank', 384, 400, bankFace],
    ]),
  };
  const glowMaterial = new THREE.MeshBasicMaterial({ map: sheets.glow.map, toneMapped: false, fog: false });
  const plateMaterial = std('#FFFFFF', { rough: 0.62, metal: 0.25 });
  plateMaterial.map = sheets.plate.map;
  plateMaterial.needsUpdate = true;
  const [cg, cpl, bg, bpl, mg, mpl] = [bin(), bin(), bin(), bin(), bin(), bin()];

  // ---- The forward corridor and its round doorways ----
  ringDoor(c, DOOR['d-corridor'].at, DOOR['d-corridor'].facing, RING);
  ringDoor(c, DOOR['d-cockpit'].at, DOOR['d-cockpit'].facing, RING);
  buildCorridor(c, cg, cpl, zone, sheets);
  // The comms doorway's lining on the corridor's side.
  plainDoor(c, PASS.x[1], PASS.x[1], PASS.z[0], PASS.z[1], PASS.high);

  // ---- The communications room ----
  buildComms(m, mg, mpl, sheets);

  // ---- The cockpit ----
  const panes = [];
  const shades = [];
  buildShell(b, bg, bpl, sheets);
  buildGlass(b, zone, panes, shades);
  const fitted = buildConsoles(b, bg, bpl, zone, sheets);
  const bank = buildBank(b, bg, bpl, zone, sheets);
  buildAft(b, bg, bpl, sheets);
  for (const [x, z] of [LAYOUT.pilot, LAYOUT.copilot]) chair(b, [x, z], Z, 1.42);
  const pilot = part(zone, 'ebonhawk-seat-pilot', LAYOUT.pilot[0], 0, LAYOUT.pilot[1]);
  hitBox(pilot, '', 0.62, 1.42, 0.8, 0, 0.71, -0.05);
  const copilot = part(zone, 'ebonhawk-seat-copilot', LAYOUT.copilot[0], 0, LAYOUT.copilot[1]);
  hitBox(copilot, '', 0.62, 1.42, 0.8, 0, 0.71, -0.05);

  // ---- Into meshes ----
  meshes(zone, c, 'ebonhawk-corridor');
  meshes(zone, b, 'ebonhawk-cockpit');
  meshes(commsZone, m, 'ebonhawk-comms');
  const lamps = { lampGreen: basic(LAMPS.green), blinkA: basic('#FF5A36'), blinkB: basic('#E8A33A'), caution: basic('#3A0E0A') };
  for (const [name, material] of Object.entries(lamps)) {
    mesh(zone, b[name], material, `ebonhawk-cockpit-${name}`);
    mesh(commsZone, m[name], material, `ebonhawk-comms-${name}`);
  }
  for (const [into, sheet, material, at, name] of [[cg, 'glow', glowMaterial, zone, 'corridor'], [bg, 'glow', glowMaterial, zone, 'cockpit'], [mg, 'glow', glowMaterial, commsZone, 'comms'], [cpl, 'plate', plateMaterial, zone, 'corridor'], [bpl, 'plate', plateMaterial, zone, 'cockpit'], [mpl, 'plate', plateMaterial, commsZone, 'comms']]) {
    mesh(at, into, material, `ebonhawk-${name}-${sheet}`);
  }

  // ---- Light ----
  // The corridor's white bar lamps; the cockpit's cool light from over the seats and the blue of its
  // screens off the console; the comms room's lamp.
  const lamp = (group, colour, power, reach, at) => {
    const made = new THREE.PointLight(colour, power, reach, 1.5);
    made.position.set(...at);
    group.add(made);
    return { lamp: made, colour: new THREE.Color(colour), power };
  };
  lamp(zone, LAMPS.white, 2.4, 5.5, LAMP_AT.corridor);
  const seat = lamp(zone, LAMPS.seat, 3.2, 7.5, LAMP_AT.cockpit);
  const wash = lamp(zone, '#86C2F0', 1.3, 3.2, LAMP_AT.panel);
  lamp(commsZone, LAMPS.white, 2.2, 4.8, LAMP_AT.comms);
  zone.add(new THREE.HemisphereLight('#C6CDD3', '#34363A', 0.5));
  commsZone.add(new THREE.HemisphereLight('#C6CDD3', '#34363A', 0.4));

  return {
    panes, shades,
    levers: fitted.levers,
    sessions: { mesh: fitted.sessions, shown: '' },
    flight: { mesh: fitted.flight, shown: 'docked' },
    galaxy: { mesh: bank.galaxy, shown: 'away' },
    views: { sessions: fitted.view, galaxy: bank.view },
    lamps,
    lights: { seat, wash },
    last: null, now: 0, jumpAt: null, throwing: false, heldTill: -Infinity, angle: LEVER.rest,
    plot: { at: null, away: false, count: 0 },
  };
}

///////////////
// The controls
///////////////

const COPILOT = { eye: [LAYOUT.copilot[0], HELM.eye[1], LAYOUT.copilot[1]], look: [LAYOUT.copilot[0], HELM.look[1], HELM.look[2]], stand: [LAYOUT.copilot[0], 0, HELM.stand[2]] };

export const controls = [
  { id: 'cockpit-pilot', part: 'ebonhawk-seat-pilot', kind: 'seat', act: 'sit', label: "Pilot's seat: sit down", seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand } },
  { id: 'cockpit-copilot', part: 'ebonhawk-seat-copilot', kind: 'seat', act: 'sit', label: "Co-pilot's seat: sit down", seat: COPILOT },
  {
    id: 'cockpit-hyperdrive',
    part: 'ebonhawk-levers',
    kind: 'lever',
    act: 'depart',
    label: 'Hyperdrive levers: take off and make the jump',
    seconds: 0.4,
    // The push gives a quarter of their throw: the rest comes as the ship jumps (idle).
    move: (p, own) => {
      if (!own?.levers) return;
      own.throwing = p < 1;
      own.heldTill = own.now + 4;
      own.angle = LEVER.rest + (GIVE - LEVER.rest) * (1 - (1 - p) ** 2);
      own.levers.rotation.x = own.angle;
    },
  },
  {
    id: 'cockpit-navmap',
    part: 'ebonhawk-navmap',
    kind: 'screen',
    act: 'home',
    label: 'Galaxy map: plot the course home',
    seconds: 0.8,
    // The course home is drawn on the map until the ship is home, or a while has gone (idle).
    move: (p, own, state) => {
      const plot = own?.plot;
      if (!plot || !state || state.count === plot.count) return;
      plot.count = state.count;
      plot.at = own.now;
      plot.away = false;
    },
  },
  { id: 'cockpit-display', part: 'ebonhawk-display', kind: 'screen', act: 'sessions', label: 'Sessions display: every session', seconds: 0.4 },
];

///////////////
// Every frame aboard
///////////////

export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);

  // From the main hold the windows are put away, their dark glass shown in their place: the
  // dogleg hides all but a glimpse of them, and the world outside is not drawn for it.
  const away = (drive.feet?.z ?? Infinity) < DOOR['d-corridor'].at[2] - 0.3;
  for (const pane of own.panes) pane.visible = !away;
  for (const shade of own.shades) shade.visible = away;

  // The jump: when it began, and how far through it the ship is.
  if (phase === 'jump' && own.jumpAt === null) own.jumpAt = t;
  if (phase !== 'jump') own.jumpAt = null;
  const p = own.jumpAt === null ? 0 : Math.min(1, (t - own.jumpAt) / JUMP);

  // The hyperdrive levers: given while the ship spools up or lifts, thrown to the stop as the jump
  // begins, held there until it drops out, and eased back to rest after.
  if (phase === 'jump') {
    own.angle = GIVE + (LEVER.thrown - GIVE) * smooth((t - own.jumpAt) / LEVER.swing);
    own.throwing = false;
  } else if (!own.throwing) {
    const want = phase === 'drop' ? LEVER.thrown : phase === 'lift' || t < own.heldTill ? GIVE : LEVER.rest;
    own.angle += (want - own.angle) * Math.min(1, dt * (phase === 'lift' ? 6 : 1.6));
  }
  own.levers.rotation.x = own.angle;

  // The course home stays drawn on the galaxy map until the ship is home, or a while has gone.
  const plot = own.plot;
  if (plot.at !== null) {
    if (phase !== 'docked' && phase !== 'orbit') plot.away = true;
    if (plot.away ? phase === 'docked' : t - plot.at > 9) plot.at = null;
  }
  own.views.galaxy.home = plot.at !== null;
  repaint(own.galaxy, own.views.galaxy.home ? 'home' : 'away', drawGalaxy, own.views.galaxy);

  // The sessions display when the sessions or the phase change, the flight display when the phase
  // does.
  const view = own.views.sessions;
  view.phase = phase;
  view.sessions = drive.sessions ?? [];
  view.empty = !!drive.empty;
  repaint(own.sessions, `${phase}|${sessionKey(drive)}`, drawSessions, view);
  repaint(own.flight, phase, drawFlight, view);

  // Lamps: two sets blinking in turn, quicker in flight; the master caution blinking while a
  // session waits on the owner.
  const beat = Math.floor(t * (flight > 0 ? 3 : 1.2)) % 2;
  own.lamps.blinkA.color.set(beat ? '#FF5A36' : '#3A1410');
  own.lamps.blinkB.color.set(beat ? '#2E2410' : '#E8A33A');
  own.lamps.caution.color.set(blink(t, !!drive.cloister) ? '#FF2A1A' : drive.cloister ? '#5A120C' : '#3A0E0A');

  // Light: the jump washes the cockpit with the tunnel's blue-white; the screens' blue glows a
  // little brighter in flight.
  const sky = phase === 'jump' ? shine(p) : { amount: 0, color: '#B8D2FF' };
  const { seat, wash } = own.lights;
  seat.lamp.color.copy(seat.colour).lerp(BLUE.set(sky.color), sky.amount);
  seat.lamp.intensity = seat.power * (1 + 1.2 * sky.amount);
  wash.lamp.intensity = wash.power * (1 + 0.5 * flight);
}
