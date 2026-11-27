// The station's crew: service droids that roam the deck. They are scenery and nothing
// more. None of them is an agent, none can be opened, and none wears a state colour, so
// nothing about them says an agent needs the owner.
//
// There are two kinds, both designs of this project's own. A roller is a squat utility
// droid: a six-sided hull on a three-wheeled skirt, under a flat-topped cap that turns.
// An attendant is a slim upright droid with a visor bar for a face and a slate in one
// hand. Neither copies a droid from a film: no domed head, no three-legged stance, no
// blue-and-white livery, no gold plating, no face.
//
// They find their way on a grid laid over the hall. They keep to the floor tier: the plaza
// round the podium, the floor between the floor tier's ships, the lane to the stores and the
// crew gallery under the terrace, in and out through its doors from the plaza and the lane;
// never the ramps or the terrace.
// Stopped beside a ship or at a bay's bench or thruster, they work on it: a roller puts out an
// arm with a spark at its tip, an attendant reaches up with a spark in its hand. fleet.js says which floor is taken (ships, their signs) and where
// it is worth stopping.
import { THREE, std, basic, box, cyl, ball } from '../storyboard/rig.js';
import { NEAR, HALL, CZ as HUB_Z, STREET, START, KEEP, at as onRing, rampRect, baysOf, bayRect, inBay, galleryOf, laneDoorOf, BAY_WORK } from './bowl.js';
import { within } from './floorplan.js';

const CELL = 1.5;                                   // metres to a grid square
const X0 = -HALL + 8;
const Z0 = HUB_Z - HALL + 8;
const COLS = Math.floor((HALL * 2 - 16) / CELL);
const ROWS = Math.floor((NEAR - 6 - Z0) / CELL);
const SIZE = COLS * ROWS;
const MARGIN = 0.9;                                 // room kept from anything standing on the floor
const BODY = 0.3;                                   // the owner's half width, kept from a droid's shadow by the walker
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
const WORK = [15, 35];                              // seconds spent at a job, a ship or a bay's bench
const LAMP = '#EAF4FF';                             // the one light they carry: plain white, never a state colour
const SPARK = new THREE.SphereGeometry(0.07, 8, 6);  // a working spark: cold white, like a welder's, never a state colour
const HALO = new THREE.SphereGeometry(0.3, 12, 8);   // the glare round it
const SPARK_LIT = new THREE.MeshBasicMaterial({ color: '#F2FAFF', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
const HALO_LIT = new THREE.MeshBasicMaterial({ color: '#7FC4FF', blending: THREE.AdditiveBlending, transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false });
const KINDS = {
  roller: { scale: 1.3, pace: 2.5, turn: 2.6, stay: [3, 9], shade: 0.62 },
  attendant: { scale: 1.2, pace: 1.25, turn: 1.9, stay: [6, 14], shade: 0.5 },
};
const CAST = [
  ['attendant', '#C9CFD8', '#7A4E9E'],
  ['roller', '#D9DEE6', '#C9A227'],
  ['roller', '#D9DEE6', '#7A4E9E'],
  ['roller', '#3B4048', '#D9DEE6'],
  ['roller', '#D9DEE6', '#2C8C99'],
  ['roller', '#B9A77F', '#3B4048'],
  ['roller', '#D9DEE6', '#B5683C'],
  ['roller', '#8C939E', '#E8E0CC'],
  ['attendant', '#8C939E', '#2C8C99'],
  ['attendant', '#A9B4C4', '#B5683C'],
  ['attendant', '#C9CFD8', '#51607A'],
  ['attendant', '#B9A77F', '#3B4048'],
];

const blocked = new Uint8Array(SIZE);
const cost = new Float32Array(SIZE);
const rank = new Float32Array(SIZE);
const came = new Int32Array(SIZE);
const seen = new Uint32Array(SIZE);
const shut = new Uint32Array(SIZE);
let stamp = 0;

function cellAt(x, z) {
  const col = Math.floor((x - X0) / CELL);
  const row = Math.floor((z - Z0) / CELL);
  return col < 0 || row < 0 || col >= COLS || row >= ROWS ? -1 : col + row * COLS;
}

function centreOf(cell) {
  const col = cell % COLS;
  return { x: X0 + (col + 0.5) * CELL, z: Z0 + ((cell - col) / COLS + 0.5) * CELL };
}

function open(x, z) {
  const cell = cellAt(x, z);
  return cell >= 0 && !blocked[cell];
}

// Nothing stands between two points, with a hand's width to spare on either side. A droid
// does not keep exactly to the line it was given, so a line that only just clears a corner
// is one it would catch on.
function clear(a, b) {
  const far = Math.hypot(b.x - a.x, b.z - a.z);
  if (!far) return true;
  const parts = Math.max(1, Math.ceil(far / 0.3));
  const sx = ((b.z - a.z) / far) * 0.4;
  const sz = (-(b.x - a.x) / far) * 0.4;
  for (let i = 1; i <= parts; i += 1) {
    const x = a.x + ((b.x - a.x) * i) / parts;
    const z = a.z + ((b.z - a.z) * i) / parts;
    if (!open(x, z) || !open(x + sx, z + sz) || !open(x - sx, z - sz)) return false;
  }
  return true;
}

function push(heap, cell) {
  let at = heap.length;
  heap.push(cell);
  while (at > 0) {
    const up = (at - 1) >> 1;
    if (rank[heap[up]] <= rank[cell]) break;
    heap[at] = heap[up];
    at = up;
  }
  heap[at] = cell;
}

function pop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    let at = 0;
    for (;;) {
      let down = at * 2 + 1;
      if (down >= heap.length) break;
      if (down + 1 < heap.length && rank[heap[down + 1]] < rank[heap[down]]) down += 1;
      if (rank[last] <= rank[heap[down]]) break;
      heap[at] = heap[down];
      at = down;
    }
    heap[at] = last;
  }
  return top;
}

// The way from one point to another round whatever is on the floor, as a few straight
// legs, or null when there is none. The search is A* over the grid; the legs are what is
// left once every corner that can be cut has been.
export function route(from, to) {
  const start = cellAt(from.x, from.z);
  const goal = cellAt(to.x, to.z);
  if (start < 0 || goal < 0 || blocked[goal]) return null;
  if (start === goal) return [{ x: to.x, z: to.z }];  // the same square of floor: one short leg, never none
  stamp += 1;
  const goalCol = goal % COLS;
  const goalRow = (goal - goalCol) / COLS;
  const heap = [];
  cost[start] = 0;
  rank[start] = 0;
  came[start] = -1;
  seen[start] = stamp;
  push(heap, start);
  let tried = 0;
  while (heap.length && tried < 9000) {
    const here = pop(heap);
    if (here === goal) break;
    if (shut[here] === stamp) continue;
    shut[here] = stamp;
    tried += 1;
    const col = here % COLS;
    const row = (here - col) / COLS;
    for (const [dc, dr, step] of STEPS) {
      const nc = col + dc;
      const nr = row + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      const next = nc + nr * COLS;
      if (blocked[next] || shut[next] === stamp) continue;
      if (dc && dr && (blocked[nc + row * COLS] || blocked[col + nr * COLS])) continue;
      const g = cost[here] + step;
      if (seen[next] === stamp && g >= cost[next]) continue;
      seen[next] = stamp;
      cost[next] = g;
      came[next] = here;
      const dx = Math.abs(nc - goalCol);
      const dz = Math.abs(nr - goalRow);
      rank[next] = g + Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
      push(heap, next);
    }
  }
  if (seen[goal] !== stamp || (goal !== start && came[goal] === -1)) return null;
  const cells = [];
  for (let cell = goal; cell !== -1; cell = came[cell]) cells.push(cell);
  const points = cells.reverse().map(centreOf);
  points[0] = { x: from.x, z: from.z };
  points[points.length - 1] = { x: to.x, z: to.z };
  const legs = [];
  let at = 0;
  while (at < points.length - 1) {
    let reach = points.length - 1;
    while (reach > at + 1 && !clear(points[at], points[reach])) reach -= 1;
    legs.push(points[reach]);
    at = reach;
  }
  return legs;
}

// The nearest free square to a point, for a droid that something has been set down on.
function nearestOpen(x, z) {
  const col = Math.min(COLS - 1, Math.max(0, Math.floor((x - X0) / CELL)));
  const row = Math.min(ROWS - 1, Math.max(0, Math.floor((z - Z0) / CELL)));
  for (let ring = 0; ring < 30; ring += 1) {
    for (let dc = -ring; dc <= ring; dc += 1) {
      for (let dr = -ring; dr <= ring; dr += 1) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue;
        const c = col + dc;
        const r = row + dr;
        if (c >= 0 && r >= 0 && c < COLS && r < ROWS && !blocked[c + r * COLS]) return centreOf(c + r * COLS);
      }
    }
  }
  return null;
}

// Paint for a droid. A little of its own colour is added as light, because the middle of
// the deck is dim and a droid that crosses it should not sink into the floor.
function paint(color, rough) {
  return std(color, { rough, emissive: color, ei: 0.16 });
}

function turnTo(now, want, most) {
  const gap = Math.atan2(Math.sin(want - now), Math.cos(want - now));
  return now + Math.max(-most, Math.min(most, gap));
}

// A soft dark disc under a droid. The deck's real shadows are drawn only when a bay
// changes, so anything that moves carries its own.
function shade(root, radius) {
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 18), basic('#000000', { opacity: 0.34, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  root.add(disc);
}

// The roller. Front is +z. It stands 1.2 before scaling.
function buildRoller(hullColor, accentColor) {
  const root = new THREE.Group();
  const frame = new THREE.Group();
  root.add(frame);
  const hull = paint(hullColor, 0.55);
  const accent = paint(accentColor, 0.6);
  const dark = paint('#2A2E35', 0.7);
  const flat = Math.PI / 6;                         // turns a six-sided part so a flat side faces front
  cyl(frame, 0.5, 0.56, 0.16, dark, 0, 0.17, 0, 6, false).rotation.y = flat;
  for (let i = 0; i < 3; i += 1) {
    const a = Math.PI + (i * Math.PI * 2) / 3;
    box(frame, 0.2, 0.2, 0.3, dark, Math.sin(a) * 0.5, 0.1, Math.cos(a) * 0.5, false).rotation.y = a;
  }
  cyl(frame, 0.45, 0.51, 0.62, hull, 0, 0.56, 0, 6, false).rotation.y = flat;
  box(frame, 0.26, 0.4, 0.03, accent, 0, 0.56, 0.425, false);
  box(frame, 0.16, 0.05, 0.03, dark, 0, 0.44, 0.445, false);
  box(frame, 0.08, 0.3, 0.09, dark, 0.47, 0.52, 0.06, false);
  box(frame, 0.36, 0.05, 0.05, dark, 0, 0.8, -0.44, false);
  cyl(frame, 0.47, 0.47, 0.06, accent, 0, 0.9, 0, 6, false).rotation.y = flat;
  const head = new THREE.Group();
  head.position.y = 0.93;
  frame.add(head);
  cyl(head, 0.24, 0.45, 0.26, hull, 0, 0.13, 0, 6, false).rotation.y = flat;
  box(head, 0.3, 0.07, 0.03, basic(LAMP, { fog: false }), 0, 0.12, 0.305, false).rotation.x = -0.61;
  cyl(head, 0.05, 0.05, 0.05, dark, 0.1, 0.285, -0.05, 8, false);
  ball(head, 0.045, basic(LAMP, { fog: false }), 0.1, 0.33, -0.05, 8, 6, false);
  cyl(head, 0.012, 0.012, 0.34, dark, -0.12, 0.43, -0.08, 5, false);
  shade(root, KINDS.roller.shade);
  return { root, frame, head };
}

// The attendant. Front is +z. It stands 1.93 before scaling. Legs and arms hang from
// groups at the hip, knee, shoulder and elbow, so turning a group swings the limb.
function buildAttendant(plateColor, accentColor) {
  const root = new THREE.Group();
  const frame = new THREE.Group();
  root.add(frame);
  const plate = paint(plateColor, 0.5);
  const accent = paint(accentColor, 0.6);
  const dark = paint('#3D424C', 0.7);
  const joint = paint('#262A31', 0.8);
  const legs = [];
  const arms = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, 0.9, 0);
    frame.add(hip);
    box(hip, 0.12, 0.42, 0.13, plate, 0, -0.21, 0, false);
    const knee = new THREE.Group();
    knee.position.y = -0.42;
    hip.add(knee);
    box(knee, 0.1, 0.4, 0.11, dark, 0, -0.2, 0, false);
    box(knee, 0.12, 0.07, 0.24, plate, 0, -0.435, 0.05, false);
    legs.push({ hip, knee });
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 1.5, 0);
    frame.add(shoulder);
    box(shoulder, 0.085, 0.3, 0.09, plate, 0, -0.15, 0, false);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    elbow.rotation.x = -1.15;
    shoulder.add(elbow);
    box(elbow, 0.075, 0.28, 0.08, dark, 0, -0.14, 0, false);
    box(elbow, 0.08, 0.09, 0.09, plate, 0, -0.31, 0, false);
    if (side < 0) {
      box(elbow, 0.2, 0.15, 0.015, joint, 0.03, -0.37, 0.05, false);
      box(elbow, 0.17, 0.12, 0.004, basic('#5E7896'), 0.03, -0.37, 0.06, false);
    }
    arms.push({ shoulder, elbow });
  }
  box(frame, 0.34, 0.14, 0.2, dark, 0, 0.97, 0, false);
  cyl(frame, 0.2, 0.15, 0.46, plate, 0, 1.27, 0, 8, false).scale.z = 0.72;
  box(frame, 0.22, 0.2, 0.03, accent, 0, 1.33, 0.125, false);
  box(frame, 0.46, 0.08, 0.2, dark, 0, 1.52, 0, false);
  cyl(frame, 0.045, 0.045, 0.08, joint, 0, 1.6, 0, 6, false);
  const head = new THREE.Group();
  head.position.y = 1.64;
  frame.add(head);
  cyl(head, 0.1, 0.12, 0.24, plate, 0, 0.12, 0, 8, false).scale.z = 0.9;
  box(head, 0.17, 0.045, 0.03, basic(LAMP, { fog: false }), 0, 0.14, 0.1, false);
  for (const side of [-1, 1]) box(head, 0.03, 0.1, 0.1, accent, side * 0.115, 0.12, 0, false);
  cyl(head, 0.03, 0.03, 0.05, dark, 0, 0.265, 0, 6, false);
  shade(root, KINDS.attendant.shade);
  return { root, frame, head, legs, arms };
}

export function createCrew(scene, fleet, camera) {
  const crew = [];
  let spots = [];
  let roll = 20261115;
  const chance = () => {
    roll = (Math.imul(roll, 1664525) + 1013904223) >>> 0;
    return roll / 4294967296;
  };
  const between = ([low, high]) => low + chance() * (high - low);

  // Mark the floor that is taken and list the places worth stopping at.
  function survey() {
    blocked.fill(0);
    const layout = fleet.plan();
    const edge = layout.terrace.r0 - 0.6 - MARGIN;  // the terrace's face, and the ramps up it, are not theirs
    const ramps = layout.ramps.map((ramp) => ({ ...rampRect(ramp), half: [ramp.half + MARGIN, (ramp.to - ramp.from) / 2 + MARGIN] }));
    // A rectangle, turned as it stands, grown by the margin; every square whose middle is in it is taken.
    const take = (rect) => {
      const grown = { ...rect, half: [rect.half[0] + MARGIN, rect.half[1] + MARGIN] };
      const reach = Math.hypot(...grown.half);
      const c0 = Math.max(0, Math.floor((rect.at[0] - reach - X0) / CELL));
      const c1 = Math.min(COLS - 1, Math.floor((rect.at[0] + reach - X0) / CELL));
      const r0 = Math.max(0, Math.floor((rect.at[1] - reach - Z0) / CELL));
      const r1 = Math.min(ROWS - 1, Math.floor((rect.at[1] + reach - Z0) / CELL));
      for (let r = r0; r <= r1; r += 1) {
        for (let c = c0; c <= c1; c += 1) {
          const { x, z } = centreOf(c + r * COLS);
          if (within(grown, x, z)) blocked[c + r * COLS] = 1;
        }
      }
    };
    for (let cell = 0; cell < SIZE; cell += 1) {
      const { x, z } = centreOf(cell);
      const r = Math.hypot(x, z - HUB_Z);
      const lane = Math.abs(x) < STREET - 1 - MARGIN && z > HUB_Z;
      if (r < KEEP + 0.3 + MARGIN || (r > edge && !lane) || ramps.some((ramp) => within(ramp, x, z))) blocked[cell] = 1;
    }
    // The crew gallery under the terrace and its doors, from the plaza and from the lane, are open
    // to them, less what stands in each bay.
    const bays = baysOf(layout);
    const gallery = galleryOf(layout);
    const doors = [
      ...bays.map((bay) => bayRect(bay, 0, -0.6, 1.2, 2.6)),
      ...[-1, 1].map((side) => {
        const door = laneDoorOf(layout, side);
        return { kind: 'rect', at: [door.x, door.z], half: [2.6, 1.2], turn: 0 };
      }),
    ];
    const parts = bays.flatMap((bay) => bay.parts.map((part) => bayRect(bay, part.u, part.v, part.hu + 0.5, part.hv + 0.5)));
    for (let cell = 0; cell < SIZE; cell += 1) {
      const { x, z } = centreOf(cell);
      const r = Math.hypot(x, z - HUB_Z);
      const under = r > gallery.r0 + 0.9 && r < gallery.r1 - 0.9 && !(Math.abs(x) < gallery.wall + 0.9 && z > HUB_Z);
      if (parts.some((part) => within(part, x, z))) blocked[cell] = 1;
      else if (under || doors.some((door) => within(door, x, z))) blocked[cell] = 0;
    }
    const found = [];
    const add = (x, z, lx, lz, tag) => {
      if (open(x, z)) found.push({ x, z, look: { x: lx, z: lz }, tag });
    };
    for (const rect of fleet.blocks()) {
      take(rect);
      if (!rect.ship) continue;
      // Beside the hull, either side, and before its nose.
      const c = Math.cos(rect.turn);
      const s = Math.sin(rect.turn);
      const world = (u, v) => [rect.at[0] + u * c + v * s, rect.at[1] - u * s + v * c];
      found.push({ pending: [world(-rect.half[0] - 2.2, 0), world(rect.half[0] + 2.2, 0), world(0, rect.half[1] + 2.2)], look: { x: rect.at[0], z: rect.at[1] }, tag: 'ship' });
    }
    // Ships are surveyed before the places beside them, so a place inside the next ship is dropped.
    const ships = found.splice(0);
    for (const ship of ships) for (const [x, z] of ship.pending) add(x, z, ship.look.x, ship.look.z, 'ship');
    for (const haunt of fleet.haunts()) add(haunt.at.x, haunt.at.z, haunt.look.x, haunt.look.z, 'console');
    for (const bay of bays) {
      for (const work of BAY_WORK) {
        const [x, z] = inBay(bay, work.u, work.v);
        const [lx, lz] = inBay(bay, work.lu, work.lv);
        add(x, z, lx, lz, 'bench');
      }
    }
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      add(Math.sin(a) * 14.2, HUB_Z + Math.cos(a) * 14.2, 0, HUB_Z, 'dais');
    }
    // Round the plaza's edge, looking out at the ships, and down the lane.
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      const [x, z] = onRing(a, layout.r0 - 4);
      const [lx, lz] = onRing(a, layout.r0 + 20);
      add(x, z, lx, lz, 'plaza');
    }
    for (let z = NEAR - 12; z > HUB_Z + layout.r0; z -= 16) for (const x of [-7, 7]) add(x, z, x, z - 30, 'aisle');
    spots = found;
  }

  function place(member) {
    member.root.position.set(member.x, 0, member.z);
    member.root.rotation.y = member.heading;
  }

  // Choose somewhere to go and the way there. A follower trails its leader instead.
  function plan(member, seconds, alone = false) {
    member.held = 0;
    member.stuck = 0;
    member.path = null;
    member.aim = null;
    if (member.leader && !alone) {
      const lead = member.leader;
      const behind = { x: lead.x - Math.sin(lead.heading) * 2.4 + Math.cos(lead.heading) * 1.1, z: lead.z - Math.cos(lead.heading) * 2.4 - Math.sin(lead.heading) * 1.1 };
      const goal = open(behind.x, behind.z) ? behind : nearestOpen(behind.x, behind.z);
      const legs = goal && route(member, goal);
      if (legs) {
        member.path = legs;
        member.leg = 0;
        member.look = null;
        member.aim = { x: lead.x, z: lead.z };
        member.state = 'go';
        return;
      }
    }
    const taken = new Set(crew.filter((other) => other !== member && other.spot).map((other) => other.spot));
    const free = spots.filter((spot) => !taken.has(spot) && spot !== member.spot);
    const near = free.filter((spot) => Math.hypot(spot.x - member.x, spot.z - member.z) < 80);
    const pool = near.length > 2 ? near : free;
    // Most often to a job: a ship to work on or a bay's bench.
    const jobs = pool.filter((spot) => spot.tag === 'ship' || spot.tag === 'bench');
    const from = jobs.length && chance() < 0.6 ? jobs : pool;
    for (let tries = 0; tries < 4 && from.length; tries += 1) {
      const spot = from[Math.floor(chance() * from.length)];
      const legs = route(member, spot);
      if (!legs) continue;
      member.path = legs;
      member.leg = 0;
      member.spot = spot;
      member.look = spot.look;
      member.state = 'go';
      return;
    }
    member.state = 'stay';
    member.until = seconds + 2;
  }

  function spawn() {
    survey();
    const start = spots.filter((spot) => spot.tag !== 'ship');
    CAST.forEach(([kind, hull, accent], i) => {
      const parts = kind === 'roller' ? buildRoller(hull, accent) : buildAttendant(hull, accent);
      parts.root.scale.setScalar(KINDS[kind].scale);
      // What it works with: a spark, at the tip of a roller's arm or in an attendant's free hand.
      parts.spark = new THREE.Mesh(SPARK, SPARK_LIT);
      parts.spark.add(new THREE.Mesh(HALO, HALO_LIT));
      parts.spark.visible = false;
      if (kind === 'roller') {
        parts.tool = box(parts.frame, 0.06, 0.06, 0.95, paint('#3B4048', 0.5), 0.3, 0.66, 0.66, false);
        parts.tool.rotation.x = -0.12;
        parts.tool.visible = false;
        parts.spark.position.set(0.3, 0.72, 1.14);
        parts.frame.add(parts.spark);
      } else {
        parts.spark.position.set(0, -0.42, 0.03);
        parts.arms[1].elbow.add(parts.spark);
      }
      scene.add(parts.root);
      // The first few start near the entrance, where the owner comes in.
      const close = start.filter((spot) => Math.abs(Math.hypot(spot.x - START.x, spot.z - START.z) - 22) < 12 && !crew.some((other) => other.spot === spot));
      const pool = i < 4 && close.length ? close : start.filter((spot) => !crew.some((other) => other.spot === spot));
      const spot = pool[Math.floor(chance() * pool.length)] ?? { x: (i - 6) * 3, z: NEAR - 14, look: { x: 0, z: 0 } };
      const member = {
        kind, ...parts, ...KINDS[kind], id: i, x: spot.x, z: spot.z, heading: Math.atan2(spot.look.x - spot.x, spot.look.z - spot.z),
        speed: 0, state: 'stay', until: 1 + chance() * 6, spot, look: spot.look, path: null, leg: 0, held: 0, stuck: 0, leader: null, aim: null,
        stride: chance() * 6, gaze: 0, nod: 0, greeted: -99, greet: 0, whim: chance() * 20, lean: 0,
      };
      place(member);
      crew.push(member);
    });
    crew[1].leader = crew[0];                       // one roller keeps an attendant company
  }

  // How the droid carries itself this instant: the walk, the turn of the head, the little
  // things it does while it waits, and what it does when the owner comes close.
  function pose(member, dt, seconds, moving, owner) {
    const working = !moving && member.state === 'stay' && (member.spot?.tag === 'ship' || member.spot?.tag === 'bench');
    const flash = Math.sin(seconds * 31 + member.whim * 7) + Math.sin(seconds * 53 + member.id) > -0.7;
    member.spark.visible = working && flash;
    if (member.spark.visible) member.spark.scale.setScalar(0.6 + Math.random() * 0.9);
    if (member.tool) member.tool.visible = working;
    const toOwner = Math.atan2(owner.x - member.x, owner.z - member.z);
    const near = owner.y > 5 ? Infinity : Math.hypot(owner.x - member.x, owner.z - member.z);  // an owner up on a lookout is out of their way
    const noticed = near < 6;
    if (near < 3.4 && seconds - member.greeted > 14) {
      member.greeted = seconds;
      member.greet = 1;
    }
    member.greet = Math.max(0, member.greet - dt / (member.kind === 'roller' ? 0.9 : 1.2));
    const greeting = Math.sin(member.greet * Math.PI);
    const idle = Math.sin(seconds * 0.55 + member.whim) * (member.kind === 'roller' ? 0.9 : 0.5);
    const lead = member.leader && !moving ? Math.atan2(member.leader.x - member.x, member.leader.z - member.z) - member.heading : null;
    const wish = noticed ? toOwner - member.heading : lead ?? (moving ? 0 : idle);
    const reach = member.kind === 'roller' ? Math.PI : 1.25;
    const want = Math.max(-reach, Math.min(reach, Math.atan2(Math.sin(wish), Math.cos(wish))));
    member.gaze += (want - member.gaze) * Math.min(1, dt * 4);
    if (member.kind === 'roller') {
      member.head.rotation.y = member.gaze + member.greet * Math.PI * 2;
      member.lean += ((moving ? 0.07 : 0) - member.lean) * Math.min(1, dt * 3);
      member.frame.rotation.x = member.lean;
      member.frame.rotation.z = moving ? Math.sin(seconds * 9 + member.whim) * 0.012 : 0;
      member.frame.position.y = Math.abs(Math.sin(member.greet * Math.PI * 2)) * 0.09;
      return;
    }
    if (moving) member.stride += (member.speed * dt * Math.PI) / (0.62 * member.scale);
    const swing = moving ? 1 : 0;
    member.nod += (swing - member.nod) * Math.min(1, dt * 6);
    const step = Math.sin(member.stride) * member.nod;
    const lift = Math.cos(member.stride) * member.nod;
    member.legs[0].hip.rotation.x = -step * 0.42;
    member.legs[1].hip.rotation.x = step * 0.42;
    member.legs[0].knee.rotation.x = Math.max(0, lift) * 0.55;
    member.legs[1].knee.rotation.x = Math.max(0, -lift) * 0.55;
    member.arms[0].shoulder.rotation.x = step * 0.2;
    member.reach = (member.reach ?? 0) + ((working ? 1 : 0) - (member.reach ?? 0)) * Math.min(1, dt * 3);
    member.arms[1].shoulder.rotation.x = -step * 0.2 - greeting * 0.5 - member.reach * 1.35;
    // Standing still, it now and then lifts the slate to read it.
    const reading = !moving && !noticed && Math.sin(seconds * 0.23 + member.whim) > 0.55 ? 1 : 0;
    member.arms[0].elbow.rotation.x += (-1.15 - reading * 0.45 - member.arms[0].elbow.rotation.x) * Math.min(1, dt * 3);
    member.frame.position.y = Math.abs(step) * 0.025;
    member.frame.rotation.z = step * 0.02;
    member.frame.rotation.x = greeting * 0.22;
    member.head.rotation.y = member.gaze;
    member.head.rotation.x += ((reading ? 0.3 : 0) - member.head.rotation.x) * Math.min(1, dt * 3);
  }

  function advance(member, dt, seconds, owner) {
    if (member.state === 'stay') {
      if (member.look) member.heading = turnTo(member.heading, Math.atan2(member.look.x - member.x, member.look.z - member.z), member.turn * dt);
      member.speed = 0;
      // A follower stays for as long as its leader is near, and looks again every second.
      const lead = member.leader;
      if (seconds > member.until && (!lead || Math.hypot(lead.x - member.x, lead.z - member.z) > 4.5)) plan(member, seconds);
      else if (lead && seconds > member.until) member.until = seconds + 1;
      return false;
    }
    // A follower's goal moves with its leader.
    if (member.leader && member.aim && member.path && Math.hypot(member.leader.x - member.aim.x, member.leader.z - member.aim.z) > 2.5) {
      plan(member, seconds);
      if (member.state !== 'go') return false;
    }
    // Nothing left to walk: it has arrived. This comes after the follower's new plan, so
    // that whatever way was just worked out is checked before a leg is taken from it.
    if (!member.path || member.leg >= member.path.length) {
      member.state = 'stay';
      const job = member.spot?.tag === 'ship' || member.spot?.tag === 'bench';
      member.until = seconds + (member.leader ? 1 : between(job ? WORK : member.stay));
      if (member.leader) member.look = { x: member.leader.x, z: member.leader.z };
      return false;
    }
    const target = member.path[member.leg];
    const dx = target.x - member.x;
    const dz = target.z - member.z;
    const far = Math.hypot(dx, dz);
    if (far < 0.35) {
      member.leg += 1;
      return member.speed > 0.05;
    }
    const want = Math.atan2(dx, dz);
    member.heading = turnTo(member.heading, want, member.turn * dt);
    const off = Math.abs(Math.atan2(Math.sin(want - member.heading), Math.cos(want - member.heading)));
    // Give way to the owner, and to another of the crew that is in the way.
    const ahead = (x, z) => (Math.sin(member.heading) * (x - member.x) + Math.cos(member.heading) * (z - member.z)) / (Math.hypot(x - member.x, z - member.z) || 1);
    let hold = owner.y < 5 && Math.hypot(owner.x - member.x, owner.z - member.z) < 2.8 && ahead(owner.x, owner.z) > 0.2;
    for (const other of crew) {
      if (other === member || other === member.leader || hold) continue;
      const gap = Math.hypot(other.x - member.x, other.z - member.z);
      if (gap < 1.9 && ahead(other.x, other.z) > 0.45 && (other.id < member.id || other.speed < 0.1)) hold = true;
    }
    member.held = hold ? member.held + dt : 0;
    if (member.held > 3) {
      plan(member, seconds);
      return false;
    }
    const last = member.leg === member.path.length - 1;
    const top = hold ? 0 : member.pace * Math.max(0.12, Math.cos(Math.min(off, 1.4))) * (last && far < 2 ? Math.max(0.35, far / 2) : 1);
    member.speed += (top - member.speed) * Math.min(1, dt * 3.5);
    const move = Math.min(far, member.speed * dt);
    const nx = member.x + Math.sin(member.heading) * move;
    const nz = member.z + Math.cos(member.heading) * move;
    if (open(nx, nz) || !open(member.x, member.z)) {
      member.x = nx;
      member.z = nz;
      member.stuck = Math.max(0, member.stuck - dt);
    } else {
      // It has drifted against something while turning. Slide along it if it can, square
      // up if it cannot, and if neither frees it, work out a way again from where it
      // stands: to somewhere else, since the way to this place is what caught it.
      if (open(nx, member.z)) member.x = nx;
      else if (open(member.x, nz)) member.z = nz;
      else member.speed = 0;
      member.heading = turnTo(member.heading, want, member.turn * dt * 2);
      member.stuck += dt * 2;
      if (member.stuck > 1.6) plan(member, seconds, true);
    }
    return member.speed > 0.08;
  }

  spawn();

  return {
    // The floor has changed: a bay was rebuilt or a ship list changed. Look again, move
    // anyone something was set down on, and send anyone whose way is now shut round.
    refresh() {
      survey();
      for (const member of crew) {
        if (member.spot && !spots.some((spot) => spot.x === member.spot.x && spot.z === member.spot.z)) member.spot = null;
        if (!open(member.x, member.z)) {
          const out = nearestOpen(member.x, member.z);
          member.path = out ? [out] : null;
          member.leg = 0;
          member.state = out ? 'go' : 'stay';
          member.spot = null;
          continue;
        }
        if (member.state !== 'go' || !member.path) continue;
        let from = member;
        for (let i = member.leg; i < member.path.length; i += 1) {
          if (!clear(from, member.path[i])) {
            member.path = null;
            member.state = 'stay';
            member.until = 0;
            break;
          }
          from = member.path[i];
        }
      }
    },
    tick(dt, seconds) {
      if (!dt) return;
      const owner = camera.position;
      for (const member of crew) {
        const moving = advance(member, dt, seconds, owner);
        place(member);
        pose(member, dt, seconds, moving, owner);
      }
    },
    // Where each of them stands, for the crew bays' doors.
    where: () => crew,
    // The floor each of them takes, for the walker (walker.js `bodies`): a disc as wide as its
    // shadow and the owner's half width more, so the owner walks round a droid and never through it.
    bodies: () => crew.map((member) => ({ kind: 'circle', at: [member.x, member.z], r: KINDS[member.kind].shade + BODY, low: -1, high: 3 })),
    // What each of them is doing, for a check from outside.
    report() {
      return crew.map((member) => ({ id: member.id, kind: member.kind, state: member.state, x: Number(member.x.toFixed(1)), z: Number(member.z.toFixed(1)), speed: Number(member.speed.toFixed(2)), heading: Number(member.heading.toFixed(2)), on: open(member.x, member.z), held: Number(member.held.toFixed(1)), stuck: Number(member.stuck.toFixed(1)), legs: member.path ? member.path.length - member.leg : 0 }));
    },
  };
}
