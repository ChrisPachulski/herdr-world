// The turbolift and the corridors: the curved corridors round decks 5 and 6 as the series shows
// them (pale blue-grey walls between darker ribs, an arch across the corridor every twelfth of the
// way round, a red rule under the cove, a lit strip down the ceiling, red crew doors with the names
// of who lives behind them, pools of violet and green light on the walls, deck and section plates,
// and a ladder in an alcove between the two decks; between each pair of arches one thing in turn on
// the outer wall: a window, an orange lattice grille over a lit recess, an intercom panel, a run of
// pipes under the cove, or a striped plate pointing the way to the lift and the rooms), and the lift
// car that carries the owner between the bridge, decks 5 and 6 and engineering: round inside, in
// blue-grey, its lit map of the decks running past as it goes. While a session of the space is
// waiting on the owner the alert panels flash and the lamps go red.
//
// Each deck's corridor is a ring round the saucer's middle, with a short straight corridor off it
// to each room LAYOUT puts on that deck: the captain's quarters and the briefing room on deck 5,
// the transporter room and sickbay on deck 6. This file builds the opening in the corridor's wall
// at each of those rooms and the floor up to its wall; the room's own file builds the doorway and
// its doors. A straight corridor runs in from the ring to the lift on each deck.
//
// The lift car stands at every stop: one area of the plan in the zone of the deck it stops at, its
// doors facing out of the car, a handle on its side wall and a panel of the other stops beside it.
// Working a stop on the panel (act 'go', how 'dip') carries the owner to the car at that stop.
// The car's doors, like every door here, slide apart as the owner comes up to them facing them,
// and shut behind; while shut, a block in the doorway stops the feet.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the areas of the floor plan it builds and the doorways into them
//   build({ zones, mats, parts })   builds into zones[<zone>] and returns what idle moves
//   controls               the controls in it
//   idle(t, own, drive, all)        every frame aboard
import { THREE, std, basic, box, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { DECKS, LAYOUT, MIDDLE } from './plan.js';
import { alarm, alertPanel, flash, hitBox } from './kit.js';

const [SX, SZ] = LAYOUT.lift.shaft;
const CAR = LAYOUT.lift.car[0];                     // half the car's width and depth, to its walls
const HALF = LAYOUT.corridors.half;                 // half a corridor's width, wall to wall
const R = LAYOUT.corridors.r;                       // the ring's radius: inside every room LAYOUT puts on the deck
const IN = R - HALF;                                // the ring's inner wall
const OUT = R + HALF;                               // the ring's outer wall
const TALL = 2.7;                                   // floor to ceiling in the corridors
const COVE = 0.32;                                  // how far the cove at the top of a wall leans in
const LINE = 2.08;                                  // the top of a wall's upright panels, under the red rule
const KEEP = 0.3;                                   // how far the feet keep from a wall
const SPUR = LAYOUT.corridors.spur;                 // a straight corridor's middle, either side of the ship's middle line
const DOOR = 1.3;                                   // the width of a doorway
const FACE = '"Eurostile", "Microgramma", "Arial Black", "Helvetica Neue", Arial, sans-serif';
const TAU = Math.PI * 2;
const ARCHES = 12;                                  // arches across each ring, evenly round it
const LADDER = Math.PI / 2;                         // the bearing of the ladder's alcove in the inner wall
const ROUND = 1.08;                                 // the radius of the car's round wall
const BITE = 0.8;                                   // how far forward of its middle the round wall stops, at the doors

// A point of a deck at bearing `b` (atan2(x, z) about the saucer's middle), `r` out, height y.
const round = (b, r, y) => [r * Math.sin(b), y, MIDDLE + r * Math.cos(b)];

// The straight corridors off each deck's ring, one to each room on it: which side of the ship
// (`side`, the sign of x), whether forward or aft of the middle (`end`, the sign of z less the
// middle's), where the room's doorway is along it, and whether this file builds that room.
const ROOMS = {
  5: [
    { to: 'quarters', name: "Captain's quarters", plate: "CAPTAIN'S QUARTERS", mine: true },
    { to: 'briefing', name: 'Briefing room', plate: 'BRIEFING ROOM', mine: true },
  ],
  6: [
    { to: 'transporter', name: 'Transporter room', plate: 'TRANSPORTER ROOM', mine: false },
    { to: 'sickbay', name: 'Sickbay', plate: 'SICKBAY', mine: false },
  ],
};
const spurs = (deck) => ROOMS[deck].map((room) => {
  const [x, , z] = LAYOUT[room.to].at;
  const side = Math.sign(x);
  const end = Math.sign(z - MIDDLE);
  const door = (LAYOUT[room.to].door ?? z) - MIDDLE;   // the doorway's distance along z from the middle
  return { ...room, side, end, door, x: side * SPUR, far: door + end * 2.3 };
});

// Where a straight corridor's walls meet the ring's outer wall: the bearings of its gap in it.
const gapOf = (spur) => {
  const near = Math.asin((SPUR - HALF) / OUT);
  const wide = Math.asin((SPUR + HALF) / OUT);
  const [a, b] = spur.end > 0 ? [near, wide] : [Math.PI - wide, Math.PI - near];
  return spur.side > 0 ? [a, b] : [-b, -a];
};
// The lift's corridor leaves the ring's inner wall straight aft, at bearing PI.
const LOBBY = Math.asin(CAR / IN);
const LOBBY_GAPS = [[Math.PI - LOBBY, Math.PI], [-Math.PI, -Math.PI + LOBBY]];

// The bearings round a ring left once the gaps are cut out of it, as [from, to] spans.
function spans(gaps) {
  const cuts = [...gaps].sort((a, b) => a[0] - b[0]);
  const out = [];
  let from = -Math.PI;
  for (const [a, b] of cuts) {
    if (a > from) out.push([from, a]);
    from = Math.max(from, b);
  }
  if (from < Math.PI) out.push([from, Math.PI]);
  return out;
}

// The lift's stops: the car's middle on its floor, which way it is turned (its doors are on the
// side toward -z before turning), and the zone it is drawn in. At the bridge and in engineering a
// short floor runs out of its doors to meet the room's. In engineering the car stands against the
// room's forward wall, 6 m forward of its middle (engineering.js), its doors just inside the wall's.
const E = LAYOUT.engineering.at;
const STOPS = [
  { id: 'lift-1', deck: 1, name: 'Bridge', plate: 'BRIDGE', zone: 'bridge', at: [SX, DECKS[1], SZ], turn: Math.PI, apron: true },
  { id: 'lift-5', deck: 5, name: 'Deck 5', plate: 'DECK 5', zone: 'deck5', at: [SX, DECKS[5], SZ], turn: 0, apron: false },
  { id: 'lift-6', deck: 6, name: 'Deck 6', plate: 'DECK 6', zone: 'deck6', at: [SX, DECKS[6], SZ], turn: 0, apron: false },
  { id: 'lift-e', deck: 'engineering', name: 'Engineering', plate: 'ENGINEERING', zone: 'engineering', at: [E[0], E[1], E[2] + 7.4], turn: 0, apron: true },
];
// A point of a car, from its own coordinates (doors toward -z) to the room's.
const carPoint = (stop, x, y, z) => {
  const c = Math.cos(stop.turn);
  const s = Math.sin(stop.turn);
  return [stop.at[0] + x * c + z * s, stop.at[1] + y, stop.at[2] - x * s + z * c];
};

// Every door that slides: where its middle is on the floor, and the block that stops the feet
// while it is shut. A block starts open, so that the plan as written can be walked through; the
// doors shut it once the owner is aboard.
const blockAt = (at) => ({ at: [at[0], at[2]], half: [DOOR / 2 + 0.1, 0.12], low: Infinity });
const CAR_DOORS = Object.fromEntries(STOPS.map((stop) => {
  const at = carPoint(stop, 0, 0, -CAR);
  return [stop.id, { at, block: blockAt(at) }];
}));

///////////////
// The plan
///////////////

function corridorArea(deck) {
  const y = DECKS[deck];
  const zone = `deck${deck}`;
  const from = MIDDLE - IN - 0.4;                   // the lift's corridor, from inside the ring
  const to = SZ - CAR + 0.4;                        // to just inside the car's doors
  const shapes = [
    { kind: 'ring', at: [0, MIDDLE], r0: IN + KEEP, r1: OUT - KEEP, y },
    { kind: 'rect', at: [SX, (from + to) / 2], half: [CAR - KEEP, (to - from) / 2], y },
  ];
  for (const spur of spurs(deck)) {
    shapes.push({ kind: 'path', points: [[spur.x, MIDDLE + spur.end * 8], [spur.x, MIDDLE + spur.far - spur.end * (KEEP + 1.0)]], half: HALF - KEEP, y });
    // The floor into the opening to a room this file does not build, as far as the room's wall,
    // where that room's own floor comes out to meet it.
    if (!spur.mine) shapes.push({ kind: 'rect', at: [spur.side * (SPUR + HALF - 0.15), MIDDLE + spur.door], half: [0.3, DOOR / 2 - 0.15], y });
  }
  return {
    id: zone,
    name: `Deck ${deck} corridor`,
    zone,
    origin: [0, y, MIDDLE],
    budget: 13000,
    lights: 8,
    spawn: { at: [0, y, MIDDLE - R], facing: Math.PI / 2 },
    shapes,
    // The lift's doors stand where the corridor's floor and the car's meet: the block is on both.
    blocks: [CAR_DOORS[`lift-${deck}`].block],
    anchors: Object.fromEntries(spurs(deck).map((spur) => [spur.to, { at: [spur.x, y, MIDDLE + spur.door], facing: -spur.side * Math.PI / 2 }])),
  };
}

function carArea(stop) {
  const shapes = [{ kind: 'rect', at: [stop.at[0], stop.at[2]], half: [CAR - KEEP, CAR - 0.25], y: stop.at[1] }];
  if (stop.apron) {
    const at = carPoint(stop, 0, 0, -CAR - 0.2);   // from 0.1 inside the car's floor to 0.75 out of its doors
    shapes.push({ kind: 'rect', at: [at[0], at[2]], half: [DOOR / 2 - 0.15, 0.55], y: stop.at[1] });
  }
  return {
    id: stop.id,
    name: `Turbolift, ${stop.name.toLowerCase() === 'bridge' ? 'the bridge' : stop.name}`,
    zone: stop.zone,
    origin: stop.at,
    budget: 2600,
    lights: stop.apron ? 0 : 1,
    spawn: { at: stop.at, facing: stop.turn },
    shapes,
    blocks: [CAR_DOORS[stop.id].block],
  };
}

export const AREAS = [corridorArea(5), corridorArea(6), ...STOPS.map(carArea)];
// The car at each stop is drawn in that stop's zone, so it needs no doorway of its own; the
// doorways into the rooms off the corridors are their files'.
export const DOORWAYS = [];

///////////////
// Building
///////////////

// Shapes of one material gathered and drawn as one mesh each: quads given by their corners, and
// any three.js shape moved, turned and sized.
const dummy = new THREE.Object3D();
function pile() {
  const by = new Map();
  const add = (material, array) => {
    if (!by.has(material)) by.set(material, []);
    by.get(material).push(array);
  };
  return {
    quad(material, a, b, c, d) {
      add(material, [...a, ...b, ...c, ...a, ...c, ...d]);
    },
    put(material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      dummy.position.set(...at);
      dummy.rotation.set(...turn);
      dummy.scale.set(...size);
      dummy.updateMatrix();
      const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      piece.applyMatrix4(dummy.matrix);
      add(material, piece.attributes.position.array);
      piece.dispose();
    },
    done(parent) {
      for (const [material, arrays] of by) {
        const count = arrays.reduce((sum, array) => sum + array.length, 0);
        const position = new Float32Array(count);
        let at = 0;
        for (const array of arrays) {
          position.set(array, at);
          at += array.length;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.computeVertexNormals();
        parent.add(new THREE.Mesh(geometry, material));
      }
      by.clear();
    },
  };
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const ROD = new THREE.CylinderGeometry(1, 1, 1, 10);
const DISC = new THREE.CylinderGeometry(1, 1, 1, 32);

// The series lit its sets flat and bright; a little of each colour glows of itself so that no wall
// falls to black between the lamps.
const lit = (color, o = {}) => std(color, { rough: o.rough ?? 0.75, metal: o.metal ?? 0, emissive: color, ei: o.ei ?? 0.2, side: THREE.DoubleSide });

function materials() {
  return {
    carpet: lit('#4A4D57', { rough: 1, ei: 0.16 }),
    wall: lit('#97A2AF'),
    rib: lit('#6E7784'),
    base: lit('#3C3D43', { ei: 0.1 }),
    trim: lit('#C63A2E', { ei: 0.35 }),
    cove: lit('#ADB6C1'),
    ceiling: lit('#A1A6AD'),
    strip: basic('#FFF3DC', { side: THREE.DoubleSide }),
    bar: lit('#55555A', { ei: 0.1 }),
    frame: lit('#2C2D32', { ei: 0.1 }),
    red: lit('#B9322A', { ei: 0.3 }),
    seam: lit('#141416', { ei: 0 }),
    gold: lit('#C9A24A'),
    blue: lit('#4D71A6'),
    grey: lit('#8D9198'),
    teal: lit('#2E8C84'),
    car: lit('#8C97A4'),
    round: lit('#7E8A9A', { ei: 0.18 }),
    arch: lit('#7F8894'),
    yellow: lit('#E8B830', { ei: 0.3 }),
    carSeam: lit('#4F5966', { ei: 0.1 }),
    steel: lit('#9EA3A8', { metal: 0.5, rough: 0.4, ei: 0.12 }),
    black: lit('#18191C', { ei: 0 }),
    lamp: basic('#FFB23A'),
    dim: basic('#3A2410'),
    button: basic('#FFE7A8'),
  };
}

// A wall's face from the floor up: the dark skirting, the pale upright panels, the red rule, and the
// cove leaning in to the ceiling. Each piece is [from, to, material], a point being [lean, height]
// with lean measured in toward the corridor.
const PROFILE = [
  [[0, 0], [0, 0.14], 'base'],
  [[0, 0.14], [0, LINE], 'wall'],
  [[0, LINE], [0, LINE + 0.09], 'trim'],
  [[0, LINE + 0.09], [COVE, TALL], 'cove'],
];
const LOW = 2;                                      // the pieces a doorway is cut through

// A ring's wall: radius `r`, `inward` the way into the corridor from it along the radius (-1 for
// the outer wall, +1 for the inner wall), between the bearings of each span.
function ringWall(p, m, y, r, inward, list, pieces = PROFILE) {
  for (const [a0, a1] of list) {
    const n = Math.max(1, Math.ceil((a1 - a0) / (TAU / 160)));
    for (let i = 0; i < n; i += 1) {
      const b0 = a0 + ((a1 - a0) * i) / n;
      const b1 = a0 + ((a1 - a0) * (i + 1)) / n;
      for (const [[l0, h0], [l1, h1], key] of pieces) {
        const ra = r + inward * l0;
        const rb = r + inward * l1;
        p.quad(m[key], round(b0, ra, y + h0), round(b1, ra, y + h0), round(b1, rb, y + h1), round(b0, rb, y + h1));
      }
    }
  }
}

// A flat wall from (ax, az) to (bx, bz) whose face looks along `normal` [nx, nz], with doorways
// cut through its lower pieces at the distances `cuts` along it ([from, to]).
function flatWall(p, m, y, a, b, normal, cuts = []) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const at = (s, lean, h) => [a[0] + along[0] * s + normal[0] * lean, y + h, a[1] + along[1] * s + normal[1] * lean];
  const open = [];
  let from = 0;
  for (const [c0, c1] of [...cuts].sort((u, v) => u[0] - v[0])) {
    open.push([from, c0]);
    from = c1;
  }
  open.push([from, length]);
  PROFILE.forEach(([[l0, h0], [l1, h1], key], i) => {
    const runs = i < LOW ? open : [[0, length]];
    for (const [s0, s1] of runs) if (s1 - s0 > 0.01) p.quad(m[key], at(s0, l0, h0), at(s1, l0, h0), at(s1, l1, h1), at(s0, l1, h1));
  });
  // Above each doorway, the panel runs on over its head.
  for (const [c0, c1] of cuts) p.quad(m.wall, at(c0, 0, DOOR_HEAD), at(c1, 0, DOOR_HEAD), at(c1, 0, LINE), at(c0, 0, LINE));
}
const DOOR_HEAD = 2.0;                              // the top of a doorway in a corridor wall

// The ribs that stand proud of the panels at intervals, as the series' corridors have them.
function rib(p, m, at, facing) {
  p.put(m.rib, BOX, [at[0], at[1] + 1.05, at[2]], [0, facing, 0], [0.13, 1.9, 0.07]);
  p.put(m.base, BOX, [at[0], at[1] + 0.07, at[2]], [0, facing, 0], [0.17, 0.14, 0.1]);
}

// A doorway's frame on a wall: the dark posts and head, edged in red.
function frame(p, m, at, facing, wide = DOOR, head = DOOR_HEAD) {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const side = (dx, dy, out) => [at[0] + dx * c + out * s, at[1] + dy, at[2] - dx * s + out * c];
  for (const k of [-1, 1]) {
    p.put(m.frame, BOX, side(k * (wide / 2 + 0.07), head / 2, 0.04), [0, facing, 0], [0.14, head, 0.1]);
    p.put(m.trim, BOX, side(k * (wide / 2 + 0.005), head / 2, 0.04), [0, facing, 0], [0.025, head, 0.11]);
  }
  p.put(m.frame, BOX, side(0, head + 0.08, 0.04), [0, facing, 0], [wide + 0.28, 0.16, 0.1]);
  p.put(m.trim, BOX, side(0, head + 0.005, 0.04), [0, facing, 0], [wide + 0.01, 0.025, 0.11]);
}

// A shut crew door on a ring wall: two leaves meeting in the middle, in one of the series' door
// colours, in a dark frame, with its number on a plate beside it.
function crewDoor(p, m, zone, y, b, r, inward, color, number, name) {
  const facing = inward < 0 ? b + Math.PI : b;      // the way its face looks, toward the corridor
  const at = round(b, r + inward * 0.035, y);
  p.put(m[color], BOX, [at[0], y + DOOR_HEAD / 2, at[2]], [0, facing, 0], [DOOR, DOOR_HEAD, 0.05]);
  const seam = round(b, r + inward * 0.065, y);
  p.put(m.seam, BOX, [seam[0], y + DOOR_HEAD / 2, seam[2]], [0, facing, 0], [0.02, DOOR_HEAD, 0.01]);
  frame(p, m, round(b, r, y), facing);
  const off = (DOOR / 2 + 0.42) / r;
  plate(zone, number, round(b + off, r + inward * 0.02, y + 1.45), facing, 0.32, 0.12, 'number');
  if (name) plate(zone, name, round(b + off, r + inward * 0.02, y + 1.29), facing, 0.5, 0.11);
}

// The bearings of the arches round a ring, a twelfth of the way apart, each moved off any gap in
// the walls it would stand in.
function archBearings(list) {
  const gaps = [...list.map(gapOf), ...LOBBY_GAPS];
  const out = [];
  for (let i = 0; i < ARCHES; i += 1) {
    let b = -Math.PI + (i + 0.5) * (TAU / ARCHES);
    for (const [a0, a1] of gaps) if (b > a0 - 0.12 && b < a1 + 0.12) b = b - a0 < a1 - b ? a0 - 0.12 : a1 + 0.12;
    if (Math.abs(Math.atan2(Math.sin(b - LADDER), Math.cos(b - LADDER))) < 0.14) b += 0.16;
    out.push(b);
  }
  return out;
}

// An arch across the ring at bearing b: a broad upright on each wall, a fin following each cove
// up to the ceiling, and a beam across the ceiling between them.
function arch(p, m, y, b) {
  const half = 0.11;                                // half the arch's width along the corridor
  for (const [r, inward] of [[OUT, -1], [IN, 1]]) {
    const at = round(b, r + inward * 0.05, y);
    p.put(m.arch, BOX, [at[0], y + (LINE + 0.09) / 2, at[2]], [0, b, 0], [half * 2, LINE + 0.09, 0.1]);
    // The fin up the cove: its two faces and its front edge.
    const fin = (side, lean, h) => round(b + (side * half) / r, r + inward * lean, y + h);
    for (const side of [-1, 1]) p.quad(m.arch, fin(side, 0, LINE + 0.09), fin(side, COVE, TALL), fin(side, COVE + 0.12, TALL), fin(side, 0.1, LINE + 0.09));
    p.quad(m.arch, fin(-1, 0.1, LINE + 0.09), fin(1, 0.1, LINE + 0.09), fin(1, COVE + 0.12, TALL), fin(-1, COVE + 0.12, TALL));
  }
  const mid = round(b, R, y + TALL - 0.04);
  p.put(m.arch, BOX, mid, [0, b, 0], [half * 2, 0.08, OUT - IN - 2 * COVE + 0.3]);
}

// Flat pictures on the walls, several to a mesh: each quad given by its middle, the way its face
// looks, its size, and which part of the canvas it shows.
function decals(zone, material, quads) {
  const position = [];
  const uv = [];
  for (const { at, facing, w, h } of quads) {
    const c = Math.cos(facing);
    const s = Math.sin(facing);
    const corner = (dx, dy) => [at[0] + dx * c, at[1] + dy, at[2] - dx * s];
    const [a, b, cc, d] = [corner(-w / 2, -h / 2), corner(w / 2, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)];
    position.push(...a, ...b, ...cc, ...a, ...cc, ...d);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 1;
  zone.add(mesh);
  return mesh;
}

// A lattice grille as the series' corridors have them: a recess lit warm from behind, a diamond
// lattice of orange bars over it, in a dark frame.
function lattice(pen, w, h) {
  pen.fillStyle = '#2C2D32';
  pen.fillRect(0, 0, w, h);
  const back = pen.createLinearGradient(0, h * 0.04, 0, h * 0.96);
  back.addColorStop(0, '#5A3418');
  back.addColorStop(0.5, '#F2B860');
  back.addColorStop(1, '#5A3418');
  pen.fillStyle = back;
  pen.fillRect(w * 0.07, h * 0.04, w * 0.86, h * 0.92);
  pen.strokeStyle = '#D0661E';
  pen.lineWidth = w * 0.03;
  const step = w * 0.22;
  pen.save();
  pen.beginPath();
  pen.rect(w * 0.07, h * 0.04, w * 0.86, h * 0.92);
  pen.clip();
  for (let k = -h; k < w + h; k += step) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h * 0.5, h);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(k, h);
    pen.lineTo(k + h * 0.5, 0);
    pen.stroke();
  }
  pen.restore();
}

// A soft pool of coloured light on a wall, brightest at its middle.
const pool = (color) => (pen, w, h) => {
  const glowing = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  glowing.addColorStop(0, color);
  glowing.addColorStop(1, 'rgba(0, 0, 0, 0)');
  pen.fillStyle = glowing;
  pen.fillRect(0, 0, w, h);
};
let looks = null;
function dressingLooks() {
  if (looks) return looks;
  const glowLook = (color) => new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, pool(color)), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  looks = {
    lattice: new THREE.MeshBasicMaterial({ map: canvasTex(96, 192, lattice), side: THREE.DoubleSide }),
    violet: glowLook('rgba(165, 70, 235, 0.85)'),
    green: glowLook('rgba(50, 205, 120, 0.75)'),
  };
  return looks;
}

// The bays between the arches round a ring: the bearing of each one's middle, and whether its
// outer and inner walls are clear there of the gaps, the doors and the ladder.
const turnOf = (b) => Math.atan2(Math.sin(b), Math.cos(b));
function baysOf(list, doors, arches) {
  const gaps = [...list.map(gapOf), ...LOBBY_GAPS];
  const away = (b, r, from, room) => Math.abs(turnOf(b - from)) * r > room;
  const sorted = [...arches].sort((u, v) => u - v);
  return sorted.map((a, i) => {
    const next = sorted[(i + 1) % sorted.length] + (i + 1 === sorted.length ? TAU : 0);
    const b = turnOf((a + next) / 2);
    const clearOf = (r) => gaps.every(([a0, a1]) => b < a0 - 0.8 / r || b > a1 + 0.8 / r) && doors.every((door) => door.r !== r || away(b, r, door.b, DOOR / 2 + 0.9)) && (r !== IN || away(b, r, LADDER, 1.4));
    const roomy = doors.every((door) => door.r !== OUT || away(b, OUT, door.b, DOOR / 2 + PORT.w / 2 + 0.75));
    return { b, i, out: clearOf(OUT), in: clearOf(IN), roomy };
  });
}

// Which of a ring's clear outer bays hold a window: WINDOWS of them, spread evenly round it, in the
// bays with room either side of the glass if there are enough of them.
const WINDOWS = 3;
function windowBays(bays) {
  const roomy = bays.filter((bay) => bay.out && bay.roomy);
  const clear = roomy.length >= WINDOWS ? roomy : bays.filter((bay) => bay.out);
  const picked = new Set();
  for (let k = 0; k < Math.min(WINDOWS, clear.length); k += 1) picked.add(clear[Math.floor(((k + 0.5) * clear.length) / WINDOWS)]);
  return picked;
}

// A window in a wall, framed as the hull's lit ports are seen from inside: the glass, which shows
// what lies outside the ship (world/outside.js: the hangar on the berth, the warp, the system in
// orbit), a dark frame standing proud of the wall round it, a steel bezel inside the frame, and a
// sill under it. `at` is the middle of the glass, `facing` the way its face looks into the room.
export const PORT = { w: 1.2, h: 0.6, at: 1.55 };   // the glass's width and height, and the height of its middle
export function port(p, m, zone, at, facing, name, w = PORT.w, h = PORT.h) {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const out = (dx, dy, o) => [at[0] + dx * c + o * s, at[1] + dy, at[2] - dx * s + o * c];
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m.black);
  glass.position.set(...at);
  glass.rotation.y = facing;
  glass.name = name;
  glass.userData.outside = 'window';
  zone.add(glass);
  const rim = 0.11;                                 // the frame's width round the glass
  for (const k of [-1, 1]) {
    p.put(m.frame, BOX, out(k * (w / 2 + rim / 2), 0, 0.05), [0, facing, 0], [rim, h + rim * 2, 0.1]);
    p.put(m.frame, BOX, out(0, k * (h / 2 + rim / 2), 0.05), [0, facing, 0], [w, rim, 0.1]);
    p.put(m.steel, BOX, out(k * (w / 2 + 0.012), 0, 0.03), [0, facing, 0], [0.024, h, 0.06]);
    p.put(m.steel, BOX, out(0, k * (h / 2 + 0.012), 0.03), [0, facing, 0], [w + 0.048, 0.024, 0.06]);
  }
  p.put(m.frame, BOX, out(0, -h / 2 - rim - 0.02, 0.1), [0, facing, 0], [w + rim * 2 + 0.1, 0.04, 0.2]);
  return glass;
}

// A run of pipes along a bay of the outer wall, under the cove: three pipes in short straight
// lengths following the curve, on dark brackets.
const PIPES = [[1.93, 0.03, 'steel'], [1.85, 0.024, 'blue'], [1.78, 0.02, 'yellow']];
function pipes(p, m, y, from, to) {
  const n = Math.max(2, Math.ceil(((to - from) * OUT) / 0.6));
  const step = (to - from) / n;
  for (const [h, r, key] of PIPES) {
    for (let k = 0; k < n; k += 1) {
      const a = round(from + step * k, OUT - 0.1, y + h);
      const b = round(from + step * (k + 1), OUT - 0.1, y + h);
      // A length lies along the ring's tangent at its middle: laid flat, then turned to it.
      p.put(m[key], ROD, [(a[0] + b[0]) / 2, y + h, (a[2] + b[2]) / 2], [Math.PI / 2, from + step * (k + 0.5) + Math.PI / 2, 0, 'YXZ'], [r, Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.01, r]);
    }
  }
  for (let k = 0; k < 4; k += 1) {
    const c = from + ((to - from) * (k + 0.5)) / 4;
    p.put(m.frame, BOX, round(c, OUT - 0.06, y + 1.855), [0, c, 0], [0.05, 0.22, 0.1]);
  }
}

// A plate pointing the way: a dark plate striped in the series' colours down its left edge, each
// row a place on the deck and an arrow toward it round the ring, as the owner stands facing the
// wall at bearing `b`.
function wayPlate(zone, deck, list, y, b) {
  const places = [{ name: 'TURBOLIFT', at: Math.PI }, ...list.map((spur) => ({ name: spur.plate, at: Math.atan2(spur.x, spur.end * Math.sqrt(OUT * OUT - SPUR * SPUR)) }))];
  const stripes = ['#C63A2E', '#F2C14E', '#4D71A6'];
  const at = round(b, OUT - 0.06, y + 1.45);         // in front of the bay's pool of light
  return sign(zone, 0.92, 0.5, (pen, w, h) => {
    pen.fillStyle = '#121316';
    pen.fillRect(0, 0, w, h);
    places.forEach((place, i) => {
      const top = h * (0.06 + i * 0.3);
      const tall = h * 0.26;
      pen.fillStyle = stripes[i % stripes.length];
      pen.fillRect(w * 0.03, top, w * 0.05, tall);
      text(pen, place.name, w * 0.12, top + tall / 2, { font: fitFont(pen, place.name, w * 0.66, Math.round(tall * 0.62), FACE, 700, 1), color: '#F4F1EA', base: 'middle', track: '1px' });
      // Round the ring toward a greater bearing is to the left as one faces the outer wall.
      const left = turnOf(place.at - b) > 0;
      const cx = w * 0.88;
      const cy = top + tall / 2;
      const r = tall * 0.38;
      pen.fillStyle = '#F2C14E';
      pen.beginPath();
      pen.moveTo(cx + (left ? -r : r), cy);
      pen.lineTo(cx + (left ? r : -r) * 0.7, cy - r);
      pen.lineTo(cx + (left ? r : -r) * 0.7, cy + r);
      pen.closePath();
      pen.fill();
    });
  }, { x: at[0], y: at[1], z: at[2], ry: b + Math.PI, ppm: 360 });
}

// In the bays between the arches: a window in some of the outer wall's clear bays, and in the rest
// one thing in turn, a grille, an intercom, a run of pipes or a plate pointing the way; pools of
// violet and green light up the walls between, each bay its own colour.
const FEATURES = ['grille', 'intercom', 'pipes', 'plate'];
function dressing(p, m, zone, y, deck, list, bays, windows) {
  const look = dressingLooks();
  const grilles = [];
  const violet = [];
  const green = [];
  let count = 0;
  let turn = 0;
  const half = TAU / ARCHES / 2;
  for (const bay of bays) {
    const { b, i } = bay;
    if (windows.has(bay)) {
      count += 1;
      port(p, m, zone, round(b, OUT - 0.02, y + PORT.at), b + Math.PI, `deck${deck}-window-${count}`);
    } else if (bay.out) {
      const feature = FEATURES[turn % FEATURES.length];
      turn += 1;
      if (feature === 'grille') grilles.push({ at: round(b, OUT - 0.02, y + 1.15), facing: b + Math.PI, w: 0.62, h: 1.25 });
      if (feature === 'intercom') intercom(p, m, zone, round(b, OUT - 0.005, y + 1.3), b + Math.PI, `deck${deck}-bay-intercom-${i}`);
      if (feature === 'pipes') pipes(p, m, y, b - half * 0.62, b + half * 0.62);
      if (feature === 'plate') wayPlate(zone, deck, list, y, b);
      (i % 2 ? violet : green).push({ at: round(b, OUT - 0.04, y + 1.5), facing: b + Math.PI, w: 2.6, h: 2.6 });
    }
    if (bay.in) (i % 2 ? green : violet).push({ at: round(b, IN + 0.04, y + 1.5), facing: b, w: 2.4, h: 2.4 });
  }
  if (grilles.length) decals(zone, look.lattice, grilles);
  if (violet.length) decals(zone, look.violet, violet);
  if (green.length) decals(zone, look.green, green);
}

// The ladder between decks 5 and 6, in an alcove in the inner wall: two side walls standing out of
// it, a dark back, the yellow rails and rungs, and the hatch it goes through, in the floor on deck
// 5 and in the ceiling on deck 6, edged in yellow and black.
const LADDER_AT = (y) => round(LADDER, IN + 0.6, y);
function ladder(p, m, zone, y, deck) {
  const b = LADDER;
  const at = (side, lean, h) => round(b + side / IN, IN + lean, y + h);
  for (const side of [-0.55, 0.55]) {
    const c = at(side, 0.25, 0);
    p.put(m.wall, BOX, [c[0], y + (TALL - 0.2) / 2, c[2]], [0, b, 0], [0.08, TALL - 0.2, 0.5]);
    p.put(m.trim, BOX, [c[0], y + LINE + 0.045, c[2]], [0, b, 0], [0.09, 0.09, 0.51]);
  }
  const head = at(0, 0.25, TALL - 0.3);
  p.put(m.wall, BOX, head, [0, b, 0], [1.18, 0.2, 0.5]);
  const back = at(0, 0.02, 0);
  p.put(m.bar, BOX, [back[0], y + LINE / 2 + 0.1, back[2]], [0, b, 0], [1.02, LINE, 0.02]);
  for (const side of [-0.22, 0.22]) {
    const rail = at(side, 0.16, 0);
    p.put(m.yellow, BOX, [rail[0], y + TALL / 2 - (deck === 5 ? 0.5 : -0.5), rail[2]], [0, b, 0], [0.04, TALL + 1, 0.04]);
  }
  for (let h = deck === 5 ? -0.6 : 0.3; h < TALL + (deck === 5 ? -0.2 : 0.4); h += 0.3) {
    const rung = at(0, 0.16, h);
    p.put(m.yellow, BOX, rung, [0, b, 0], [0.44, 0.03, 0.03]);
  }
  // The hatch.
  const hatch = at(0, 0.25, deck === 5 ? -0.005 : TALL + 0.06);
  p.put(m.black, BOX, hatch, [0, b, 0], [0.86, 0.02, 0.44]);
  for (const side of [-1, 1]) {
    const edge = at(side * 0.45, 0.25, deck === 5 ? 0 : TALL + 0.05);
    p.put(m.yellow, BOX, edge, [0, b, 0], [0.05, 0.025, 0.5]);
  }
  plate(zone, deck === 5 ? 'LADDER  ·  DECK 6 BELOW' : 'LADDER  ·  DECK 5 ABOVE', at(0, 0.36, TALL - 0.3), b, 0.9, 0.12);
  const reach = at(0, 0.25, 1.1);
  hitBox(zone, `deck${deck}-ladder`, 0.6, 1.6, 0.4, reach[0], reach[1], reach[2], b);
}

// A plate of lettering: dark, edged in red, white capitals; or a door's number, smaller.
const plates = new Map();
function plate(zone, words, at, facing, w, h, kind = 'name') {
  const key = `${kind}|${words}|${w}|${h}`;
  let material = plates.get(key);
  if (!material) {
    const made = sign(new THREE.Group(), w, h, (pen, pw, ph) => {
      pen.fillStyle = '#121316';
      pen.fillRect(0, 0, pw, ph);
      pen.fillStyle = '#C63A2E';
      pen.fillRect(0, 0, pw, ph * 0.1);
      pen.fillRect(0, ph * 0.9, pw, ph * 0.1);
      const size = Math.round(ph * (kind === 'number' ? 0.5 : 0.52));
      text(pen, words, pw / 2, ph * 0.53, { font: fitFont(pen, words, pw * 0.88, size, FACE, 700, Math.round(ph * 0.04)), color: kind === 'number' ? '#F2C14E' : '#F4F1EA', align: 'center', base: 'middle', track: `${Math.round(ph * 0.04)}px` });
    }, { ppm: 360 });
    material = made.material;
    plates.set(key, material);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(...at);
  mesh.rotation.y = facing;
  zone.add(mesh);
  return mesh;
}

// An intercom panel: a grey box on the wall with its speaker grille, its button and its lamp.
let grilleMaterial = null;
function intercom(p, m, zone, at, facing, name) {
  const c = Math.cos(facing);
  const s = Math.sin(facing);
  const out = (dx, dy, o) => [at[0] + dx * c + o * s, at[1] + dy, at[2] - dx * s + o * c];
  p.put(m.grey, BOX, out(0, 0, 0.03), [0, facing, 0], [0.26, 0.36, 0.06]);
  if (!grilleMaterial) {
    grilleMaterial = sign(new THREE.Group(), 0.2, 0.16, (pen, w, h) => {
      pen.fillStyle = '#2A2B2F';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#0B0B0D';
      for (let i = 0; i < 7; i += 1) pen.fillRect(w * 0.08, h * (0.1 + i * 0.12), w * 0.84, h * 0.06);
    }, { ppm: 300 }).material;
  }
  const grille = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.16), grilleMaterial);
  grille.position.set(...out(0, 0.06, 0.062));
  grille.rotation.y = facing;
  zone.add(grille);
  const button = box(zone, 0.07, 0.05, 0.03, m.red, ...out(-0.05, -0.12, 0.07), false);
  button.rotation.y = facing;
  button.name = name;
  const off = m.dim;
  const lamp = box(zone, 0.035, 0.035, 0.02, off, ...out(0.06, -0.12, 0.065), false);
  lamp.rotation.y = facing;
  return { button, lamp, off };
}

// One deck's corridor: the ring, the lift's corridor and the straight corridors to its rooms.
function corridor(zone, m, deck) {
  const y = DECKS[deck];
  const p = pile();
  const own = { intercoms: [] };
  const list = spurs(deck);
  const outer = spans(list.map(gapOf));
  const inner = spans(LOBBY_GAPS);
  const full = [[-Math.PI, Math.PI]];
  // Floor, walls and ceiling of the ring: the carpet, the two walls, the ceiling either side of
  // the lit strip, and the strip with its cross bars.
  ringWall(p, m, y, IN, 1, full, [[[0, 0], [OUT - IN, 0], 'carpet']]);
  ringWall(p, m, y, OUT, -1, outer);
  ringWall(p, m, y, IN, 1, inner);
  ringWall(p, m, y, IN + COVE, 1, full, [[[0, TALL], [R - 0.38 - IN - COVE, TALL], 'ceiling']]);
  ringWall(p, m, y, R + 0.38, 1, full, [[[0, TALL], [OUT - COVE - R - 0.38, TALL], 'ceiling']]);
  ringWall(p, m, y, R - 0.38, 1, full, [[[0, TALL + 0.05], [0.76, TALL + 0.05], 'strip']]);
  for (const s of [-1, 1]) ringWall(p, m, y, R + s * 0.38, 1, full, [[[0, TALL], [0, TALL + 0.05], 'bar']]);
  for (let i = 0; i < 64; i += 1) {
    const b = (i / 64) * TAU;
    const at = round(b, R, y + TALL + 0.02);
    p.put(m.bar, BOX, at, [0, b, 0], [0.82, 0.04, 0.07]);
  }
  // Ribs round both walls, leaving the gaps, the doors and the arches clear.
  const doors = DOORS[deck];
  const arches = archBearings(list);
  const bays = baysOf(list, doors, arches);
  const windows = windowBays(bays);
  const clear = (b, r) => [...list.map(gapOf), ...LOBBY_GAPS].every(([a0, a1]) => b < a0 - 0.6 / r || b > a1 + 0.6 / r)
    && doors.every((door) => door.r !== r || Math.abs(Math.atan2(Math.sin(b - door.b), Math.cos(b - door.b))) * r > DOOR / 2 + 0.75)
    && (r !== IN || Math.abs(Math.atan2(Math.sin(b - LADDER), Math.cos(b - LADDER))) * r > 1.0)
    && arches.every((a) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * r > 0.5)
    && (r !== OUT || [...windows].every((bay) => Math.abs(turnOf(b - bay.b)) * r > PORT.w / 2 + 0.25));
  for (const [r, inward, count] of [[OUT, -1, 44], [IN, 1, 36]]) {
    for (let i = 0; i < count; i += 1) {
      const b = -Math.PI + ((i + 0.5) / count) * TAU;
      if (!clear(b, r)) continue;
      rib(p, m, round(b, r + inward * 0.03, y), inward < 0 ? b + Math.PI : b);
    }
  }
  // The arches across the ring, the windows, lattice grilles and pools of light between them, and
  // the ladder's alcove.
  for (const b of arches) arch(p, m, y, b);
  dressing(p, m, zone, y, deck, list, bays, windows);
  ladder(p, m, zone, y, deck);
  // The shut crew doors round the ring, each with its number and who lives there.
  for (const door of doors) crewDoor(p, m, zone, y, door.b, door.r, door.r === OUT ? -1 : 1, door.color, door.number, door.name);
  // The deck's plates on the ring: its number either side of the lift's corridor, and at each
  // straight corridor, where it goes.
  for (const k of [-1, 1]) {
    const b = Math.PI + k * (LOBBY + 0.07);
    plate(zone, `DECK ${deck}`, round(b, IN + 0.02, y + 1.62), b, 0.46, 0.15);
  }
  // The lift's corridor: its two walls, its floor and its ceiling, and the plate over the doors.
  const lobbyEnd = SZ - CAR - 0.15;                 // the face of the shaft round the car's doors
  const lobbyStart = MIDDLE - Math.sqrt(IN * IN - CAR * CAR);
  const under = MIDDLE - IN - COVE - 0.1;           // inside the ring, under its ceiling
  for (const k of [-1, 1]) flatWall(p, m, y, [k * CAR, lobbyStart], [k * CAR, lobbyEnd], [-k, 0]);
  p.put(m.carpet, BOX, [SX, y - 0.016, (under + lobbyEnd) / 2], [0, 0, 0], [CAR * 2, 0.02, lobbyEnd - under]);
  p.put(m.ceiling, BOX, [SX, y + TALL + 0.07, (under + lobbyEnd) / 2], [0, 0, 0], [CAR * 2, 0.02, lobbyEnd - under]);
  p.put(m.strip, BOX, [SX, y + TALL + 0.05, (lobbyStart + lobbyEnd) / 2], [0, 0, 0], [0.6, 0.02, lobbyEnd - lobbyStart - 0.4]);
  plate(zone, 'TURBOLIFT', [SX, y + 2.42, lobbyEnd - 0.03], Math.PI, 0.9, 0.2);
  own.intercoms.push(intercom(p, m, zone, [SX - CAR + 0.005, y + 1.3, lobbyEnd - 0.75], Math.PI / 2, `deck${deck}-intercom`));
  // The straight corridors, each to its room's doorway.
  for (const spur of list) {
    const { side, end } = spur;
    const z = (dz) => MIDDLE + dz;
    const nearWall = Math.sqrt(OUT * OUT - (SPUR - HALF) ** 2);
    const farWall = Math.sqrt(OUT * OUT - (SPUR + HALF) ** 2);
    // The wall toward the middle line, and the wall toward the room with its doorway.
    flatWall(p, m, y, [side * (SPUR - HALF), z(end * nearWall)], [side * (SPUR - HALF), z(spur.far)], [side, 0]);
    const wallFrom = end * farWall;
    const cut = [Math.abs(spur.door - wallFrom) - DOOR / 2, Math.abs(spur.door - wallFrom) + DOOR / 2];
    flatWall(p, m, y, [side * (SPUR + HALF), z(wallFrom)], [side * (SPUR + HALF), z(spur.far)], [-side, 0], [cut]);
    // Where each of its walls meets the ring's outer wall, the two coves lean different ways: a
    // panel closes the gap between them.
    for (const [x, z0, lean] of [[side * (SPUR - HALF), end * nearWall, side], [side * (SPUR + HALF), wallFrom, -side]]) {
      const b = Math.atan2(x, z0);
      p.quad(m.cove, round(b, OUT, y + LINE + 0.09), round(b, OUT - COVE, y + TALL), [x + lean * COVE, y + TALL, z(z0)], [x + lean * COVE, y + TALL, z(z0)]);
    }
    // The end wall, with its intercom and the deck and section plate.
    flatWall(p, m, y, [side * (SPUR - HALF), z(spur.far)], [side * (SPUR + HALF), z(spur.far)], [0, -end]);
    const facing = end > 0 ? Math.PI : 0;
    plate(zone, `DECK ${deck}  ·  SECTION ${deck}${spur.side > 0 ? 'P' : 'S'}${end > 0 ? 'F' : 'A'}`, [spur.x, y + 1.6, z(spur.far - end * 0.02)], facing, 1.4, 0.16);
    own.intercoms.push(intercom(p, m, zone, [spur.x + side * 0.7, y + 1.3, z(spur.far - end * 0.005)], facing, `deck${deck}-${spur.to}-intercom`));
    // Floor and ceiling from inside the ring to the end, and the lit strip.
    const from = end * 6.2;                         // inside the ring, under its ceiling
    const length = Math.abs(spur.far - from);
    const mid = z((from + spur.far) / 2);
    p.put(m.carpet, BOX, [spur.x, y - 0.016, mid], [0, 0, 0], [HALF * 2, 0.02, length]);
    p.put(m.ceiling, BOX, [spur.x, y + TALL + 0.07, mid], [0, 0, 0], [HALF * 2, 0.02, length]);
    p.put(m.strip, BOX, [spur.x, y + TALL + 0.05, z((end * (OUT + 0.2) + spur.far) / 2)], [0, 0, 0], [0.7, 0.02, Math.abs(spur.far - end * (OUT + 0.2)) - 0.4]);
    // The opening to the room: its frame on the corridor side, the plate beside it, and the
    // floor through it. The room's own file builds the doors.
    const open = [side * (SPUR + HALF), y, z(spur.door)];
    frame(p, m, open, -side * Math.PI / 2);
    plate(zone, spur.plate, [open[0] - side * 0.02, y + 1.55, z(spur.door + end * (DOOR / 2 + 0.55))], -side * Math.PI / 2, 0.62, 0.17);
    p.put(m.carpet, BOX, [side * (SPUR + HALF + 0.3), y - 0.016, z(spur.door)], [0, 0, 0], [0.62, 0.02, DOOR]);
    // Over the way in from the ring, which room lies along it.
    const entry = Math.sqrt(OUT * OUT - SPUR * SPUR) + 0.1;
    plate(zone, `${spur.plate}  ${end > 0 ? 'FORWARD' : 'AFT'}`, [spur.x, y + TALL - 0.1, z(end * entry)], facing, 1.5, 0.15);
  }
  p.done(zone);
  // The lamps down the ring and one in each straight corridor.
  const lamps = [];
  for (let i = 0; i < 6; i += 1) {
    const b = Math.PI / 6 + (i / 6) * TAU;
    const lamp = new THREE.PointLight('#FFF1DE', 6, 12, 1.2);
    lamp.position.set(...round(b, R, y + TALL - 0.4));
    zone.add(lamp);
    lamps.push(lamp);
  }
  for (const spur of list) {
    const lamp = new THREE.PointLight('#FFF1DE', 5, 9, 1.2);
    lamp.position.set(spur.x, y + TALL - 0.4, MIDDLE + spur.door);
    zone.add(lamp);
    lamps.push(lamp);
  }
  // Red alert: an alert panel on every other arch's beam, one over the lift's doors and one at the
  // end of each straight corridor; the lamps go red with them.
  own.alert = alarm(lamps);
  arches.forEach((b, i) => {
    if (i % 2) return;
    const at = round(b, R, y + TALL - 0.13);
    alertPanel(zone, own.alert, 0.5, 0.08, at[0], at[1], at[2], b + Math.PI / 2);
  });
  alertPanel(zone, own.alert, 0.6, 0.08, SX, y + 2.62, lobbyEnd - 0.04, Math.PI);
  for (const spur of list) alertPanel(zone, own.alert, 0.6, 0.08, spur.x, y + 1.85, MIDDLE + spur.far - spur.end * 0.04, spur.end > 0 ? Math.PI : 0);
  return own;
}

// The shut crew doors round each deck: the bearing, which wall, the colour and the number.
const DOORS = {
  5: [
    { b: 0.15, r: OUT, color: 'red', number: '5-12', name: 'MR. SPOCK' },
    { b: 1.55, r: OUT, color: 'red', number: '5-17', name: 'DR. McCOY' },
    { b: 2.05, r: OUT, color: 'grey', number: '5-19', name: 'STORES' },
    { b: -1.45, r: OUT, color: 'red', number: '5-41', name: 'MR. SCOTT' },
    { b: -0.55, r: OUT, color: 'red', number: '5-46', name: 'MR. SULU' },
    { b: 0.5, r: IN, color: 'red', number: '5-03', name: 'LT. UHURA' },
    { b: -1.9, r: IN, color: 'red', number: '5-31', name: 'ENS. CHEKOV' },
  ],
  6: [
    { b: 0.3, r: OUT, color: 'red', number: '6-11', name: 'YEOMAN RAND' },
    { b: 1.4, r: OUT, color: 'red', number: '6-15', name: 'NURSE CHAPEL' },
    { b: -1.6, r: OUT, color: 'red', number: '6-42', name: 'LT. RILEY' },
    { b: -2.1, r: OUT, color: 'grey', number: '6-38', name: 'LAUNDRY' },
    { b: -0.25, r: IN, color: 'red', number: '6-02', name: 'LT. KYLE' },
    { b: 1.9, r: IN, color: 'red', number: '6-24', name: 'DR. MBENGA' },
  ],
};

// The lift car at one stop, in its own coordinates (its doors toward -z): a round blue-grey wall in
// panels with dark seams between them, a steel handrail round it at the waist, a lit disc in the
// ceiling and a ring set in the floor under it, the red doors that slide into the front wall, the
// handle on the right-hand wall and the panel of the other stops above it.
function car(zone, m, stop, alerts) {
  const g = new THREE.Group();
  g.position.set(...stop.at);
  g.rotation.y = stop.turn;
  zone.add(g);
  const p = pile();
  const W = CAR;
  const H = 2.55;
  p.put(m.carpet, BOX, [0, -0.015, 0], [0, 0, 0], [W * 2, 0.03, W * 2]);
  p.put(m.car, BOX, [0, H + 0.02, 0], [0, 0, 0], [W * 2, 0.04, W * 2]);
  // The lit disc in the ceiling in its dark rim, and the ring in the floor under it.
  p.put(m.frame, DISC, [0, H - 0.01, 0], [0, 0, 0], [0.82, 0.02, 0.82]);
  p.put(m.strip, DISC, [0, H - 0.025, 0], [0, 0, 0], [0.72, 0.02, 0.72]);
  p.put(m.steel, DISC, [0, 0.002, 0], [0, 0, 0], [0.86, 0.008, 0.86]);
  p.put(m.frame, DISC, [0, 0.006, 0], [0, 0, 0], [0.8, 0.008, 0.8]);
  p.put(m.carpet, DISC, [0, 0.01, 0], [0, 0, 0], [0.66, 0.008, 0.66]);
  // The round wall, sixteen-sided, open at the front to the doors; its dark foot; and the two
  // short walls that join it to the front wall either side of the doors.
  const open = Math.acos(BITE / ROUND);
  const sides = Math.round((16 * (TAU - 2 * open)) / TAU);  // the sides of a sixteen-sided round that the opening leaves
  const roundWall = (radius, from, to, material) => p.put(material, new THREE.CylinderGeometry(1, 1, 1, sides, 1, true, Math.PI + open, TAU - 2 * open), [0, (from + to) / 2, 0], [0, 0, 0], [radius, to - from, radius]);
  roundWall(ROUND, 0.18, H, m.round);
  roundWall(ROUND - 0.01, 0, 0.18, m.base);
  const jamb = ROUND * Math.sin(open);
  for (const k of [-1, 1]) p.put(m.round, BOX, [k * jamb, H / 2, -(BITE + W - 0.06) / 2], [0, 0, 0], [0.03, H, W - 0.06 - BITE]);
  // The seams between the wall's panels: upright ones either side of the lit slot at the back and
  // round the sides, and one round the wall over the doors' height.
  for (const a of [-2.25, -1.6, -0.95, -0.3, 0.3, 0.95, 1.6, 2.25]) p.put(m.carSeam, BOX, [Math.sin(a) * (ROUND - 0.012), (0.18 + H) / 2, Math.cos(a) * (ROUND - 0.012)], [0, a, 0], [0.016, H - 0.18, 0.012]);
  roundWall(ROUND - 0.012, 2.1, 2.116, m.carSeam);
  // The handrail round the wall at the waist, steel on dark brackets, broken at the lit slot.
  for (const [from, to] of [[Math.PI + open + 0.08, TAU - 0.17], [0.17, Math.PI - open - 0.08]]) {
    p.put(m.steel, new THREE.CylinderGeometry(1, 1, 1, 24, 1, true, from, to - from), [0, 0.92, 0], [0, 0, 0], [ROUND - 0.07, 0.06, ROUND - 0.07]);
    p.put(m.steel, new THREE.RingGeometry(ROUND - 0.07, ROUND, 24, 1, from - Math.PI / 2, to - from), [0, 0.95, 0], [-Math.PI / 2, 0, 0], [1, 1, 1]);  // its top: a ring's bearings run a quarter turn behind a cylinder's
    for (const k of [0.2, 0.5, 0.8]) {
      const a = from + (to - from) * k;
      p.put(m.frame, BOX, [Math.sin(a) * (ROUND - 0.035), 0.92, Math.cos(a) * (ROUND - 0.035)], [0, a, 0], [0.03, 0.05, 0.07]);
    }
  }
  // The front wall, two skins either side of the doors, which slide between them.
  for (const skin of [-W + 0.06, -W - 0.12]) {
    for (const k of [-1, 1]) p.put(m.car, BOX, [k * (DOOR / 2 + 0.38), H / 2, skin], [0, 0, 0], [0.76, H, 0.04]);
    p.put(m.car, BOX, [0, (2.1 + H) / 2, skin], [0, 0, 0], [DOOR, H - 2.1, 0.04]);
  }
  // Outside, round the doors: the red frame of the series' turbolift doors on the dark wall, up
  // past the corridor's ceiling so that no gap shows over it.
  const OUTSIDE = TALL + 0.1;
  for (const k of [-1, 1]) p.put(m.wall, BOX, [k * (DOOR / 2 + 0.38), OUTSIDE / 2, -W - 0.15], [0, 0, 0], [0.76, OUTSIDE, 0.02]);
  p.put(m.wall, BOX, [0, (2.2 + OUTSIDE) / 2, -W - 0.15], [0, 0, 0], [DOOR, OUTSIDE - 2.2, 0.02]);
  for (const k of [-1, 1]) p.put(m.trim, BOX, [k * (DOOR / 2 + 0.05), 1.07, -W - 0.17], [0, 0, 0], [0.1, 2.14, 0.03]);
  p.put(m.trim, BOX, [0, 2.15, -W - 0.17], [0, 0, 0], [DOOR + 0.2, 0.1, 0.03]);
  // The handle: a post on a bracket on the right-hand wall, its grip across the top.
  const SIDE = ROUND - 0.02;                        // the right-hand wall, where the handle and the panel are
  const handle = new THREE.Group();
  handle.position.set(SIDE - 0.13, 1.12, 0.05);
  g.add(handle);
  p.put(m.steel, BOX, [SIDE - 0.04, 1.0, 0.05], [0, 0, 0], [0.08, 0.06, 0.06]);
  p.put(m.steel, BOX, [SIDE - 0.04, 1.3, 0.05], [0, 0, 0], [0.08, 0.06, 0.06]);
  const hp = pile();
  hp.put(m.steel, ROD, [0, 0, 0], [0, 0, 0], [0.022, 0.42, 0.022]);
  hp.put(m.black, ROD, [0, 0.25, 0], [Math.PI / 2, 0, 0], [0.026, 0.2, 0.026]);
  hp.put(m.steel, ROD, [0, 0.25, 0], [Math.PI / 2, 0, 0], [0.018, 0.26, 0.018]);
  hp.done(handle);
  // The panel of stops over the handle, and a button beside each of the others.
  sign(g, 0.34, 0.36, (pen, w, h) => {
    pen.fillStyle = '#16171A';
    pen.fillRect(0, 0, w, h);
    STOPS.forEach((entry, i) => {
      const yy = h * (0.13 + i * 0.235);
      const here = entry.id === stop.id;
      pen.fillStyle = here ? '#6A1A14' : '#2A2C31';
      pen.fillRect(w * 0.05, yy - h * 0.085, w * 0.9, h * 0.17);
      text(pen, entry.plate, w * 0.08, yy, { font: fitFont(pen, entry.plate, w * 0.62, Math.round(h * 0.085), FACE, 700, 1), color: here ? '#FFB2A0' : '#F2EEE4', base: 'middle', track: '1px' });
    });
  }, { x: SIDE - 0.03, y: 1.75, z: 0.05, ry: -Math.PI / 2, ppm: 600 });
  const buttons = {};
  STOPS.forEach((entry, i) => {
    const yy = 1.75 + 0.18 - 0.36 * (0.13 + i * 0.235);
    const here = entry.id === stop.id;
    const button = box(g, 0.03, 0.055, 0.06, here ? m.lamp : m.button, SIDE - 0.045, yy, 0.05 + 0.115, false);
    if (!here) {
      button.name = `${stop.id}-to-${entry.id}`;
      buttons[entry.id] = button;
      // A larger box no one sees round it, the height of its row on the panel, to point at.
      hitBox(button, '', 0.08, 0.08, 0.42, 0, 0, -0.11);
    }
  });
  // The lit slot in the back wall: a map of the decks in bands of light, running past as the car
  // goes.
  const slot = sign(g, 0.14, 1.7, (pen, w, h) => {
    pen.fillStyle = '#0D1018';
    pen.fillRect(0, 0, w, h);
    const colors = ['#F2C14E', '#E2412F', '#86CBFF', '#8BE39A', '#EFE3A6'];
    for (let i = 0; i < 18; i += 1) {
      pen.fillStyle = colors[i % colors.length];
      pen.fillRect(w * 0.15, h * (i / 18) + h * 0.012, w * 0.7, h * 0.026);
      pen.fillStyle = 'rgba(255, 255, 255, 0.25)';
      pen.fillRect(w * 0.4, h * (i / 18) + h * 0.045, w * 0.2, h * 0.006);
    }
  }, { y: 1.3, z: ROUND - 0.035, ry: Math.PI, ppm: 300 });
  slot.material.map.wrapT = THREE.RepeatWrapping;
  p.put(m.frame, BOX, [0, 1.3, ROUND - 0.02], [0, 0, 0], [0.22, 1.8, 0.02]);
  // Over the doors inside, the stop the car stands at.
  sign(g, 0.5, 0.12, (pen, w, h) => {
    pen.fillStyle = '#121316';
    pen.fillRect(0, 0, w, h);
    text(pen, stop.plate, w / 2, h * 0.55, { font: fitFont(pen, stop.plate, w * 0.86, Math.round(h * 0.6), FACE, 700, 2), color: '#F2C14E', align: 'center', base: 'middle', track: '2px' });
  }, { y: 2.3, z: -W + 0.09, ppm: 400 });
  const alertAt = carPoint(stop, 0, 2.45, -W + 0.09);
  const inside = alertPanel(zone, alerts[stop.zone] ?? alerts.none, 0.5, 0.05, alertAt[0], alertAt[1], alertAt[2], stop.turn);
  inside.visible = !!alerts[stop.zone];
  // The doors.
  const leaves = [-1, 1].map((k) => {
    const leaf = box(g, DOOR / 2, 2.1, 0.05, m.red, k * DOOR / 4, 1.05, -W - 0.03, false);
    box(leaf, 0.012, 2.1, 0.052, m.seam, -k * (DOOR / 4 - 0.006), 0, 0, false);
    return { leaf, k };
  });
  p.done(g);
  let lamp = null;
  if (!stop.apron) {
    lamp = new THREE.PointLight('#FFF0DA', 3, 4, 1.2);
    lamp.position.set(0, 2.2, 0.1);
    g.add(lamp);
  }
  return { group: g, handle, buttons, leaves, lamp, slot, door: { ...CAR_DOORS[stop.id], ajar: 0 } };
}

export function build({ zones }) {
  const m = materials();
  const own = { decks: {}, cars: {}, doors: [], last: null };
  for (const deck of [5, 6]) own.decks[deck] = corridor(zones[`deck${deck}`], m, deck);
  const alerts = { deck5: own.decks[5].alert, deck6: own.decks[6].alert, none: alarm([]) };
  for (const stop of STOPS) {
    const made = car(zones[stop.zone], m, stop, alerts);
    if (made.lamp && alerts[stop.zone]) alerts[stop.zone].lamps.push({ light: made.lamp, white: made.lamp.color.clone(), power: made.lamp.intensity });
    own.cars[stop.id] = made;
    own.doors.push({ ...made.door, leaves: made.leaves, wide: DOOR / 2 });
  }
  own.lit = m.lamp;
  return own;
}

///////////////
// Controls
///////////////

// From every stop, one button to each of the others. Working one twists the handle and carries
// the owner to the car at that stop, through a dip to dark. They come out of the dark facing the lit
// slot in the back wall, its map of the decks running past, and the doors behind them stay shut
// until it stops.
export const controls = STOPS.flatMap((stop) => STOPS.filter((other) => other.id !== stop.id).map((other) => ({
  id: `${stop.id}-to-${other.id}`,
  part: `${stop.id}-to-${other.id}`,
  kind: 'button',
  act: 'go',
  label: `Turbolift: ${other.name}`,
  seconds: 0.8,
  to: { at: other.at, facing: other.turn + Math.PI, seconds: 1.6, how: 'dip' },
  move(p, own) {
    const handle = own?.cars?.[stop.id]?.handle;
    if (handle) handle.rotation.y = 0.9 * Math.sin(Math.PI * Math.min(1, p * 1.6));
    // The ride: the map in the slot runs up or down as the car goes.
    if (own && p >= 1) own.ride = { way: STOPS.indexOf(other) > STOPS.indexOf(stop) ? 1 : -1, from: null };
  },
}))).concat([5, 6].map((deck) => ({
  id: `deck${deck}-ladder`,
  part: `deck${deck}-ladder`,
  kind: 'ladder',
  act: 'go',
  label: deck === 5 ? 'Ladder: climb down to deck 6' : 'Ladder: climb up to deck 5',
  seconds: 0.3,
  to: { at: LADDER_AT(DECKS[deck === 5 ? 6 : 5]), facing: LADDER + Math.PI, seconds: 2.4, how: 'climb' },
}))).concat([5, 6].map((deck) => ({
  id: `deck${deck}-intercom`,
  part: `deck${deck}-intercom`,
  kind: 'button',
  label: 'Intercom',
  seconds: 0.4,
  move(p, own, state) {
    const unit = own?.decks?.[deck]?.intercoms?.[0];
    if (unit) unit.lamp.material = state?.on ? own.lit : unit.off;
  },
})));

///////////////
// Every frame
///////////////

// Slide each door toward open while the owner comes up to it facing it, or stands in its doorway
// while it is open, and shut otherwise; its block stops the feet until it is more than half open,
// so a shut door is walked into but not through.
const OPEN = 0.45;                                  // seconds a door takes to open or shut
export function slideDoors(doors, feet, dt) {
  for (const door of doors) {
    let want = 0;
    if (feet && Math.abs(feet.y - door.at[1]) < 1.4) {
      const dx = door.at[0] - feet.x;
      const dz = door.at[2] - feet.z;
      const far = Math.hypot(dx, dz);
      const toward = far > 0.01 ? (-Math.sin(feet.yaw) * dx - Math.cos(feet.yaw) * dz) / far : 1;
      const within = Math.abs(dx) <= door.block.half[0] + 0.2 && Math.abs(dz) <= door.block.half[1] + 0.2;
      want = (within && door.ajar > 0) || (far < 2.4 && toward > 0.3) ? 1 : 0;
    }
    door.ajar = Math.max(0, Math.min(1, door.ajar + Math.sign(want - door.ajar) * (dt / OPEN)));
    door.block.low = door.ajar > 0.6 ? Infinity : -Infinity;
    const k = door.ajar * door.ajar * (3 - 2 * door.ajar);
    for (const { leaf, k: side } of door.leaves) leaf.position.x = side * (door.wide / 2 + k * (door.wide - 0.04));
  }
}

const RIDE = 2.2;                                   // seconds the map in the slot runs after the owner arrives, the doors shut
export function idle(t, own, drive) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slideDoors(own.doors, own.ride ? null : drive?.feet, dt);
  if (own.ride) {
    if (own.ride.from === null) own.ride.from = t;
    const p = Math.min(1, (t - own.ride.from) / RIDE);
    const pace = Math.sin(Math.PI * p);
    own.slide = (own.slide ?? 0) + own.ride.way * pace * dt * 1.6;
    for (const made of Object.values(own.cars)) made.slot.material.map.offset.y = own.slide;
    if (p >= 1) own.ride = null;
  }
  for (const deck of [5, 6]) flash(own.decks[deck]?.alert, t, !!drive?.cloister);
}
