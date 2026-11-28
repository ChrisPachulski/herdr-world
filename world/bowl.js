// The hangar as a bowl (layout F of storyboard/hangar-plans.js, "Bowl, two tiers"): a round
// hall with the ship podium in the middle of a clear plaza, and the fleet round it, nose in.
// Each machine has a wedge of the ring; its shorter ships stand on the floor tier and its taller
// ones on a terrace 7 m up behind them, so from the plaza nothing stands behind anything. A
// lane is kept clear from the ship stores' door, in the wall behind the plaza, to the plaza,
// and ships fly out through a mouth in the far wall.
//
// Nothing here touches the page: the layout, the floor the owner walks, and the ways a towed
// ship and a ship taking off go, as plain numbers. deck.js builds the hall, fleet.js stands the
// ships on their berths, walker.js walks the floor, tow.js and sorties.js move ships, and
// bowl.test.mjs checks the layout for every docked set.
//
// Angles round the bowl are bearings from its middle, atan2(x, z - CZ): 0 toward the stores
// door (+z), growing toward +x.

export const NEAR = 40;                             // z of the stores door, in the hall's wall behind the plaza
export const HALL = 128;                            // the radius the whole pool of 32 ships fits in: the stores door and the flight paths are set by it
export const SKIN = 3;                              // metres from the back of the fleet to the glass wall, which stands only as far out as the fleet needs
export const CZ = NEAR - HALL;                      // z of the hall's middle, where the podium stands
export const HIGH = 50;                             // the hall's height: a working deck, with room for the tallest ship to fly out over the tallest on the terrace
export const EYE = 2.3;                             // the walker's eye over the floor
export const TIERS = 2;
export const RISE = 7;                              // metres between the floor tier and the terrace
export const GAP = 2;                               // metres between ships in a wedge: wing to wing
export const MACHINE_GAP = 2.5;                       // metres of floor between machines' wedges, at the floor tier's noses
export const TIER_GAP = 3.5;                          // metres from the floor tier's longest ship to the terrace tier's noses
export const PLAZA = 22;                            // metres from the podium's middle to the nearest ship, at the least
export const LANE = 22;                             // metres of the ring left to the stores lane, at the floor tier's noses
export const EMPTY = 12;                            // metres of the ring a machine with no ship docked keeps, for its board
export const MIN_DEPTH = 14;                        // the least a tier is deep, so a near-empty hall keeps its terrace back
export const LIP = 2.5;                             // metres of terrace in front of the terrace tier's noses
export const DAIS = 10.6;                           // the podium's radius at the floor
export const KEEP = 11.3;                           // metres from the middle the feet keep off the dais
export const START = { x: 6, z: CZ + 19 };          // where the owner arrives, in the plaza facing the podium
export const DOOR = { w: 26, h: 23, deep: 34 };     // the stores' doorway and how far the stores go back
export const STREET = DOOR.w / 2;                   // half the stores lane's width, as wide as the doorway
// The order of the wedges round the bowl from the right of the lane, seen from the plaza
// looking at the door: the slots fleet.json gives the machines, as the storyboard has them.
export const ORDER = ['near-left', 'far-left', 'hub', 'far-right', 'near-right'];
// The hangar mouth in the far wall (bearing pi), that ships fly out through: half its width, and
// how high its sill and its lintel are.
export const MOUTH = { half: 30, low: 18, high: HIGH - 1.5 };
export const RAMP = { half: 3, run: 30, aisle: 0.8 };   // each bay's grand ramp up to its terrace: half its width, its longest run, and the floor kept clear either side of it
export const CLIMB = 0.7;                           // the highest step the feet take on the hangar floor
export const HALO = { y: HIGH - 7, r: 13, tube: 0.55 };   // the truss hung over the podium
export const CLEAR = 1.5;                           // metres a flying hull keeps over anything it passes

const TAU = Math.PI * 2;
const AISLE = 2 * (RAMP.half + RAMP.aisle);       // the floor kept clear up a bay's middle for its ramp, at the floor tier's noses
export const bearing = (x, z) => {
  const a = Math.atan2(x, z - CZ);
  return a < 0 ? a + TAU : a;
};
export const at = (phi, r) => [Math.sin(phi) * r, CZ + Math.cos(phi) * r];
export const radius = (x, z) => Math.hypot(x, z - CZ);

// A ship's footprint at rest, nose toward +z, from its built hull: { minX, maxX, minZ, maxZ, top }.
export const widthOf = (f) => f.maxX - f.minX;
export const lengthOf = (f) => f.maxZ - f.minZ;

// Where every docked ship stands. `machines` lists each machine with its slot and the ships it
// holds: [{ id, slot, ships: [shipId, ...] }]. Every machine of ORDER that is listed keeps a
// wedge; an empty one only wide enough for its board. `footprint(shipId)` gives the hull's
// footprint at rest.
//
// For the ships the storyboard places this is its bowl({ tiers: 2 }): the ships of a wedge
// sorted by height, the shorter half on the floor tier; each tier as deep as its longest ship;
// the ring's inner radius the least, from PLAZA up in quarter metres, that seats every wedge,
// the gaps between them and the lane; the wedges running round from the right of the lane.
// One change: the slack is shared so that the gap between machines nearest the far wall is
// centred on the mouth, as far as the slack allows, so a ship taking off climbs out over a gap.
export function planBowl(machines, footprint) {
  const slots = new Map(machines.map((m) => [m.slot, m]));
  const groups = ORDER.filter((slot) => slots.has(slot)).map((slot) => {
    const machine = slots.get(slot);
    const sorted = [...machine.ships].sort((a, b) => footprint(a).top - footprint(b).top || a.localeCompare(b));
    const n = sorted.length;
    const per = Array.from({ length: TIERS }, (_, t) => Math.floor(n / TIERS) + (t < n % TIERS ? 1 : 0));
    const rows = [];
    let k = 0;
    for (const c of per) {
      rows.push(sorted.slice(k, k + c));
      k += c;
    }
    return { machine: machine.id, slot, rows, empty: n === 0 };
  });
  const depth = Array.from({ length: TIERS }, (_, t) => Math.max(MIN_DEPTH, ...groups.flatMap((g) => g.rows[t].map((id) => lengthOf(footprint(id))))));
  // How far past its noses a tier reaches at radius `at`: its longest hull, measured to the
  // corners, which stand out past the hull's length as the bay turns about the hall's middle.
  const reachOf = (t, at) => Math.max(depth[t], ...groups.flatMap((g) => g.rows[t].map((id) => {
    const f = footprint(id);
    return Math.hypot(at + lengthOf(f), widthOf(f) / 2) - at;
  })));
  const radii = (r0) => {
    const r = [r0];
    for (let t = 1; t < TIERS; t += 1) r.push(r[t - 1] + reachOf(t - 1, r[t - 1]) + TIER_GAP);
    return r;
  };
  const rowSpan = (row, r) => row.reduce((a, id) => a + widthOf(footprint(id)) + GAP, 0) / r;
  // A bay with ships keeps the middle of its floor tier clear for its grand ramp.
  const tierSpan = (g, row, t, r) => rowSpan(row, r[t]) + (t === 0 && !g.empty ? AISLE / r[0] : 0);
  const wedge = (g, r) => (g.empty ? EMPTY / r[0] : Math.max(...g.rows.map((row, t) => tierSpan(g, row, t, r))));
  const need = (r0) => {
    const r = radii(r0);
    return groups.reduce((a, g) => a + wedge(g, r), 0) + (groups.length - 1) * MACHINE_GAP / r0 + LANE / r0;
  };
  let r0 = PLAZA;
  while (need(r0) > TAU) r0 += 0.25;
  const r = radii(r0);
  const fleet = r[TIERS - 1] + reachOf(TIERS - 1, r[TIERS - 1]);
  const lane = LANE / r0 / 2;
  const gap = MACHINE_GAP / r0;
  const spans = groups.map((g) => wedge(g, r));
  // The slack, shared out: evenly, but with the gap nearest the far wall moved onto it as far
  // as the slack allows.
  const total = TAU - need(r0);
  const shares = groups.map(() => total / Math.max(1, groups.length));
  if (groups.length > 1) {
    let best = null;
    for (let k = 0; k < groups.length - 1; k += 1) {
      const before = spans.slice(0, k + 1).reduce((a, s) => a + s, 0) + k * gap;
      const even = lane + before + ((k + 1) * total) / groups.length + gap / 2;
      if (!best || Math.abs(even - Math.PI) < Math.abs(best.even - Math.PI)) best = { k, before, even };
    }
    const want = Math.min(total, Math.max(0, Math.PI - lane - best.before - gap / 2));
    for (let i = 0; i < groups.length; i += 1) shares[i] = i <= best.k ? want / (best.k + 1) : (total - want) / (groups.length - best.k - 1);
  }
  const berths = [];
  const wedges = [];
  let phi = lane;
  for (const [i, g] of groups.entries()) {
    const span = spans[i] + shares[i];
    // The floor tier stands either side of the ramp, its ships shared out so the two sides are
    // as near the same width as can be; the terrace tier stands across the bay above it.
    const halves = [[], []];
    const width = (part) => part.reduce((a, id) => a + widthOf(footprint(id)), 0);
    for (const id of [...g.rows[0]].sort((a, b) => widthOf(footprint(b)) - widthOf(footprint(a)) || a.localeCompare(b))) halves[width(halves[0]) <= width(halves[1]) ? 0 : 1].push(id);
    const aisle = phi + (span - tierSpan(g, g.rows[0], 0, r)) / 2 + rowSpan(halves[0], r[0]) + AISLE / (2 * r[0]);
    for (const [t, row] of g.rows.entries()) {
      const sides = t === 0 && !g.empty
        ? [[halves[0], (part) => aisle - AISLE / (2 * r[0]) - rowSpan(part, r[0])], [halves[1], () => aisle + AISLE / (2 * r[0])]]
        : [[row, (part) => phi + (span - rowSpan(part, r[t])) / 2]];
      for (const [part, from] of sides) {
      let a = from(part);
      for (const id of part) {
        const f = footprint(id);
        const w = (widthOf(f) + GAP) / r[t];
        const mid = a + w / 2;
        // The hull's middle on the bearing, so one that is wider on one side than the other
        // keeps the gap to both its neighbours (the storyboard puts its origin there instead).
        const [px, pz] = at(mid, r[t] + f.maxZ);
        const off = (f.minX + f.maxX) / 2;
        const yaw = mid + Math.PI;
        const x = px - off * Math.cos(yaw);
        const z = pz + off * Math.sin(yaw);
        berths.push({ machine: g.machine, slot: g.slot, id, x, z, y: t * RISE, yaw, tier: t, phi: mid, nose: r[t], foot: f });
        a += w;
      }
      }
    }
    const tallest = Math.max(0, ...g.rows.flatMap((row, t) => row.map((id) => t * RISE + footprint(id).top)));
    wedges.push({ machine: g.machine, slot: g.slot, arc: [phi, phi + span], top: tallest, empty: g.empty, aisle: g.empty ? phi + span / 2 : aisle });
    phi += span + gap;
  }
  // The glass wall, just behind the fleet, and one terrace round the hall from just in front of
  // the terrace tier to it, broken only by the stores lane.
  const wall = Math.min(HALL - 2, fleet + SKIN);
  const terrace = { r0: r[1] - LIP, r1: wall - 0.5, y: RISE };
  // Each bay with ships has its own grand ramp, up the middle of its floor tier from the plaza
  // to the terrace's edge, under its name board. A hall with no ship docked keeps one, up the
  // widest bay, so the terrace can still be reached.
  const run = Math.min(RAMP.run, terrace.r0 - (r0 + 2));
  const rampAt = (w) => ({ phi: w.aisle, from: terrace.r0 - run, to: terrace.r0, half: RAMP.half, machine: w.machine });
  const full = wedges.filter((w) => !w.empty);
  const widest = wedges.reduce((a, w) => (!a || w.arc[1] - w.arc[0] > a.arc[1] - a.arc[0] ? w : a), null);
  const ramps = full.length ? full.map(rampAt) : widest ? [rampAt(widest)] : [];
  return { r0, r, depth, fleet, wall, berths, wedges, terrace, ramps, lane };
}

// The crew gallery: one walk under the terrace all the way round behind its face, from one side
// of the stores lane to the other, so its loop is closed through the lane. Its face to the plaza
// is one-way glass, clear from inside and a dark mirror from the plaza, solid only where a ramp
// leans on it. Each machine has its own stretch of it, its crew bay: a door in from the plaza
// beside its ramp (where the floor before the door is clear of ships), and its console, benches,
// racks and a thruster in a cradle either side of the door. A door at each end opens onto the lane.
export const BAY = { door: 2.4, d: 9, h: RISE - 0.35 };   // a door's width; the gallery's depth and height
const turnOf = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
// Its radii, the bearing at which its glass meets the lane's wall, and that wall's x.
export function galleryOf(plan) {
  const r0 = plan.terrace.r0;
  return { r0, r1: r0 + BAY.d, ends: Math.asin(Math.min(1, (STREET + 0.6) / r0)), wall: STREET + 0.3 };
}
// The door at one end, in the lane's wall (`side` -1 the left, 1 the right): its middle, halfway
// through the gallery's depth, and the turn that faces it into the gallery.
export function laneDoorOf(plan, side) {
  const x = side * (STREET + 0.3);
  const r = plan.terrace.r0 + BAY.d / 2;
  return { x, z: CZ + Math.sqrt(r * r - x * x), turn: (side * Math.PI) / 2 };
}
// A gallery doorway's name: a bay's door by its machine, a lane end's by its side (-1, 1). The
// walk plan marks each doorway's floor with it and bays.js keeps each door's leaves under it.
export const doorId = (machine, side = 0) => (machine ? `bay:${machine}` : `lane:${side}`);
// Each machine's bay: where its door stands, as near its ramp as it can, and what stands in it
// (`parts`, from BAY_PARTS), less anything that would reach into the lane, onto a neighbour's
// things or into the way in from another bay's door.
export function baysOf(plan) {
  const { terrace, ramps, wedges, berths } = plan;
  const r0 = terrace.r0;
  const half = (BAY.door / 2 + 0.6) / r0;          // the doorway and its jambs, as a bearing
  const lane = Math.asin(Math.min(1, (STREET + 1.5) / r0));
  const ships = berths.filter((berth) => !berth.tier).map((berth) => rectOf(berth, 0.6));
  const bays = [];
  for (const wedge of wedges) {
    const ramp = ramps.find((item) => item.machine === wedge.machine);
    const fits = (phi) => {
      if (phi - half < wedge.arc[0] || phi + half > wedge.arc[1]) return false;
      const norm = ((phi % TAU) + TAU) % TAU;
      if (norm - half < lane || norm + half > TAU - lane) return false;
      if (ramps.some((item) => Math.abs(turnOf(phi, item.phi)) < half + (item.half + 1.6) / r0)) return false;
      const before = { kind: 'rect', at: at(phi, r0 - 2.5), half: [BAY.door / 2 + 0.6, 2.5], turn: phi };
      return !ships.some((ship) => overlaps(ship, before));
    };
    const from = ramp ? ramp.phi : (wedge.arc[0] + wedge.arc[1]) / 2;
    const reach = wedge.arc[1] - wedge.arc[0];
    let phi = null;
    for (let step = 0; step <= reach / 0.004 && phi === null; step += 1) {
      for (const side of step ? [1, -1] : [1]) {
        const at0 = from + side * step * 0.004;
        if (fits(at0)) {
          phi = at0;
          break;
        }
      }
    }
    if (phi !== null) bays.push({ machine: wedge.machine, phi, front: r0, d: BAY.d, h: BAY.h, parts: [] });
  }
  const kept = [];
  for (const bay of bays) {
    for (const part of BAY_PARTS) {
      const rect = bayRect(bay, part.u, part.v, part.hu, part.hv);
      if (cornersOf(rect).some(([x, z]) => Math.abs(x) < STREET + 1 && z > CZ)) continue;
      if (kept.some((other) => other.bay !== bay && overlaps(other.rect, rect, 0.6))) continue;
      if (bays.some((other) => other !== bay && overlaps(bayRect(other, 0, 1.5, BAY.door / 2 + 0.6, 1.5), rect))) continue;
      kept.push({ bay, rect });
      bay.parts.push(part);
    }
  }
  return bays;
}
// A point in a bay, `u` along the gallery from its door (round its curve, toward a greater
// bearing) and `v` in from the glass, in the world.
export function inBay(bay, u, v) {
  const r = bay.front + v;
  return at(bay.phi + u / r, r);
}
// A rectangle in a bay's own frame, turned with the gallery's curve where it stands, as a
// floorplan.js rect in the world.
export const bayRect = (bay, u, v, hu, hv) => ({ kind: 'rect', at: inBay(bay, u, v), half: [hu, hv], turn: bay.phi + u / (bay.front + v) });
// What stands in a bay, in its own frame: the console by the glass beside the door, which shows
// the machine's sessions; a bench at each end of the back wall with the racks of parts between
// them; and a cradle in the middle holding a thruster that is being worked on. `h` is each one's
// height; `along` marks a bench that runs along the back wall.
export const BAY_PARTS = [
  { name: 'console', u: -3.4, v: 1.9, hu: 1.4, hv: 0.5, h: 1.05 },
  { name: 'bench-left', u: -5.2, v: 8.0, hu: 1.3, hv: 0.5, h: 0.95, along: true },
  { name: 'rack-left', u: -1.9, v: 8.45, hu: 1.6, hv: 0.35, h: 3.4 },
  { name: 'rack-right', u: 1.7, v: 8.45, hu: 1.6, hv: 0.35, h: 3.4 },
  { name: 'bench-right', u: 5.0, v: 8.0, hu: 1.3, hv: 0.5, h: 0.95, along: true },
  { name: 'cradle', u: 2.2, v: 5.0, hu: 1.5, hv: 1.0, h: 1.9 },
];
// Where a droid stands to work in a bay, and what it faces, in the bay's own frame.
export const BAY_WORK = [
  { u: 0.1, v: 5.0, lu: 2.2, lv: 5.0 },
  { u: -5.2, v: 6.6, lu: -5.2, lv: 8.0 },
  { u: 5.0, v: 6.6, lu: 5.0, lv: 8.0 },
];

// Where a berth's sign stands: in front of a floor-tier nose, leaning back on a low plinth like
// a placard, so the eye looks over it at the ship; for a terrace-tier one, hung upright on the
// terrace's face below its edge, so the walk along the edge stays open. Its width suits the ship.
// In the world: the middle of its lower edge (x, z), the floor of its berth (y), its lower edge's
// height (low), how far it leans back (tilt), the bearing its face looks along (toward the
// middle), whether it is hung, and the floor it takes (foot: middle and half sizes).
export const SIGN_H = 1.25;                         // a sign's height, along its face
export const SIGN_FOOT = 0.25;                      // how high a floor sign's lower edge stands off its floor
export const SIGN_TILT = 0.85;                      // radians a floor sign leans back from upright
export const SIGN_HANG = 0.3;                       // how far a hung sign's top is under the terrace's edge
export function signOf(berth) {
  const w = Math.min(8.4, Math.max(4.6, widthOf(berth.foot) * 0.72));
  const hung = berth.tier > 0;
  const tilt = hung ? 0 : SIGN_TILT;
  const r = hung ? berth.nose - LIP - 0.3 : berth.nose - 2.4;
  const [x, z] = at(berth.phi, r);
  const low = hung ? berth.y - SIGN_HANG - SIGN_H : berth.y + SIGN_FOOT;
  const deep = SIGN_H * Math.sin(tilt);
  const foot = { at: at(berth.phi, r + deep / 2), half: [w / 2 + 0.2, deep / 2 + 0.45] };
  return { x, z, y: berth.y, low, tilt, w, h: SIGN_H, face: berth.phi + Math.PI, r, hung, foot };
}

// Where a waiting session's projection hangs over a berth: just in front of the nose, over its
// sign, facing the middle; its emitter stands on the floor below.
export const HOLO = { y: 5.9, w: 6.4, h: 3.7 };
export function holoOf(berth) {
  const r = berth.tier ? berth.nose - 0.3 : berth.nose - 0.8;
  const [x, z] = at(berth.phi, r);
  return { x, z, y: berth.y + HOLO.y, r, face: berth.phi + Math.PI, floor: berth.y };
}

// A berth's footprint as a rectangle in the world: its middle, its half sizes along its own
// x and z, and its turn (a floorplan.js rect).
export function rectOf(berth, grow = 0) {
  const f = berth.foot;
  const cx = (f.minX + f.maxX) / 2;
  const cz = (f.minZ + f.maxZ) / 2;
  const c = Math.cos(berth.yaw);
  const s = Math.sin(berth.yaw);
  return { kind: 'rect', at: [berth.x + cx * c + cz * s, berth.z - cx * s + cz * c], half: [widthOf(f) / 2 + grow, lengthOf(f) / 2 + grow], turn: berth.yaw };
}

// The corners of a rect, in the world.
export function cornersOf(rect) {
  const c = Math.cos(rect.turn ?? 0);
  const s = Math.sin(rect.turn ?? 0);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
    const lx = u * rect.half[0];
    const lz = v * rect.half[1];
    return [rect.at[0] + lx * c + lz * s, rect.at[1] - lx * s + lz * c];
  });
}

// Whether two rects overlap, by separating axes; less than `margin` metres apart counts.
export function overlaps(a, b, margin = 0) {
  const pa = cornersOf(a);
  const pb = cornersOf(b);
  for (const rect of [a, b]) {
    const c = Math.cos(rect.turn ?? 0);
    const s = Math.sin(rect.turn ?? 0);
    for (const [ax, az] of [[c, -s], [s, c]]) {
      const ra = pa.map(([x, z]) => x * ax + z * az);
      const rb = pb.map(([x, z]) => x * ax + z * az);
      if (Math.max(...ra) + margin <= Math.min(...rb) || Math.max(...rb) + margin <= Math.min(...ra)) return false;
    }
  }
  return true;
}

// A ramp as a rect, and the height of its tread at a point.
export function rampRect(ramp, extra = 0) {
  const mid = (ramp.from + ramp.to + extra) / 2;
  const [x, z] = at(ramp.phi, mid);
  return { kind: 'rect', at: [x, z], half: [ramp.half, (ramp.to + extra - ramp.from) / 2], turn: ramp.phi };
}
export function rampHeight(ramp, x, z) {
  const along = (x * Math.sin(ramp.phi) + (z - CZ) * Math.cos(ramp.phi) - ramp.from) / (ramp.to - ramp.from);
  return RISE * Math.min(1, Math.max(0, along));
}

// The stores lane as a rect, from z `from` to the doorway.
export const laneRect = (from, to = NEAR - 0.5, half = STREET) => ({ kind: 'rect', at: [0, (from + to) / 2], half: [half, (to - from) / 2], turn: 0 });

// The floor the owner walks, as a floorplan.js plan: the floor tier, the stores lane through
// the terrace, the terrace, the ramps between them, and what the feet keep off (the dais, every
// docked hull on its own tier, the berths' signs). `extra` adds blocks.
export function walkPlan(plan, extra = []) {
  const { terrace, ramps } = plan;
  const centre = [0, CZ];
  // Under a ramp the floor is cut away where the tread is more than 0.2 m over it, so the feet
  // go up it and not under it.
  const under = ramps.map((ramp) => rampRect({ ...ramp, from: ramp.from + (ramp.to - ramp.from) * (0.2 / RISE) }));
  const floor = { kind: 'circle', at: centre, r: terrace.r0, y: 0, holes: under };
  const street = { ...laneRect(CZ + terrace.r0 - 4), y: 0 };
  const top = { kind: 'ring', at: centre, r0: terrace.r0, r1: terrace.r1, y: RISE, holes: [laneRect(CZ, NEAR + 2, STREET + 0.3)] };
  const treads = ramps.map((ramp) => ({ ...rampRect(ramp, 0.6), floor: (x, z) => rampHeight(ramp, x, z) }));
  const blocks = [
    { kind: 'circle', at: centre, r: KEEP, low: -1, high: 3 },
    ...plan.berths.map((berth) => ({ ...rectOf(berth, 0.6), low: berth.y - 1, high: berth.y + 3 })),
    ...plan.berths.filter((berth) => !berth.tier).map((berth) => {
      const sign = signOf(berth);
      return { kind: 'rect', at: sign.foot.at, half: sign.foot.half, turn: sign.face, low: berth.y - 1, high: berth.y + 3 };
    }),
    // Each ramp's parapets, either side of its deck, from the floor to over the terrace.
    ...ramps.flatMap((ramp) => {
      const deck = rampRect(ramp, 0.6);
      const c = Math.cos(deck.turn);
      const s = Math.sin(deck.turn);
      return [-1, 1].map((side) => ({ kind: 'rect', at: [deck.at[0] + side * (ramp.half + 0.25) * c, deck.at[1] - side * (ramp.half + 0.25) * s], half: [0.3, deck.half[1]], turn: deck.turn, low: -1, high: RISE + 2 }));
    }),
    ...extra,
  ];
  // The crew gallery: its floor all the way round under the terrace, the doorways into it from
  // the plaza and from the lane (marked `door` with the doorway's name, doorId, so the walker
  // goes through only while bays.js has its doors open), and what stands in each bay.
  const gallery = galleryOf(plan);
  const bays = baysOf(plan);
  const rooms = [
    { kind: 'ring', at: centre, r0: gallery.r0 + 0.7, r1: gallery.r1 - 0.4, y: 0, holes: [laneRect(CZ, NEAR + 2, STREET + 0.9)] },
    ...bays.map((bay) => ({ ...bayRect(bay, 0, 0, BAY.door / 2 - 0.4, 0.9), y: 0, door: doorId(bay.machine) })),
    ...[-1, 1].map((side) => {
      const door = laneDoorOf(plan, side);
      return { kind: 'rect', at: [door.x, door.z], half: [1.3, BAY.door / 2 - 0.4], turn: 0, y: 0, door: doorId(null, side) };
    }),
  ];
  blocks.push(...bays.flatMap((bay) => bay.parts.map((part) => ({ ...bayRect(bay, part.u, part.v, part.hu + 0.25, part.hv + 0.25), low: -1, high: 3 }))));
  return { climb: CLIMB, eye: EYE, areas: [{ id: 'hangar', zone: 'hangar', shapes: [floor, street, top, ...treads, ...rooms], blocks }], doorways: [] };
}

// Where to stand to look at a berth on foot: in front of its nose, on its own tier.
export function frontOf(berth, out = 2.5) {
  const [x, z] = at(berth.phi, berth.nose - (berth.tier ? Math.min(out, LIP - 0.4) : out));
  return { x, z, y: berth.y };
}

// Where to stand to visit a session at a berth, looking at its projection: in the plaza in
// front of it, nearer for one that is asking. A terrace berth is looked up at from the
// plaza's edge.
export function visitOf(plan, berth, asking) {
  const r = berth.tier ? plan.r0 - (asking ? 5 : 9) : Math.max(KEEP + 2.5, plan.r0 - (asking ? 11 : 15));
  const [x, z] = at(berth.phi, r);
  return { x, z, y: 0 };
}

// Where to look at a machine's ships from: in the plaza toward its wedge, a little raised.
// `wide` is the tangent of half the view's width: the view stands back far enough that the
// wedge's floor tier fills the screen's width, at least 12 m before its noses and no further
// back than the plaza's edge round the dais.
export function lookout(plan, wedge, wide = 1) {
  const mid = (wedge.arc[0] + wedge.arc[1]) / 2;
  const half = plan.r0 * Math.sin(Math.min(Math.PI / 2, (wedge.arc[1] - wedge.arc[0]) / 2));
  const back = Math.max(12, half / (wide * 0.9));
  const [sx, sz] = at(mid, Math.max(KEEP + 3, plan.r0 - back));
  const [lx, lz] = at(mid, plan.r[1]);
  return { stand: [sx, sz], look: [lx, 8, lz], lift: 3 };
}

// What the ships of each tier reach up to, at the most, over the floor.
export function topsOf(plan) {
  const tops = [0, RISE];
  for (const berth of plan.berths) tops[berth.tier] = Math.max(tops[berth.tier], berth.y + berth.foot.top);
  return tops;
}

///////////////
// A towed ship's way between the stores and its berth
///////////////

// The way a towed ship goes between the stores and its berth, from the stores outward, as
// stops: { x, z, y (its keel), yaw, leg }. Out of the stores it comes nose first down the lane
// on its hover, nose in as it will stand; at the plaza's edge the lifters raise it over the
// floor tier, carry it round the ring with its nose on the floor tier's noses (or further in, so
// a hull longer than the floor tier is deep keeps its tail off the terrace tier) and always
// toward the middle, out over the floor tier for a terrace berth, and let it down onto the berth.
// `size` is { fore, aft, half, tall, below }; `berth` a berth of the plan.
export const HOVER = 0.35;                          // metres a towed ship rides off the deck
export function carryOf(plan, size) {
  return Math.max(topsOf(plan)[0], RISE) + 1.2 + (size?.below ?? 0);
}
export function ringOf(plan, size) {
  return Math.max(DAIS + 3 + size.fore, Math.min(plan.r0 + size.fore, plan.r0 + plan.depth[0] + 1 - size.aft));
}
export function towWay(plan, berth, size) {
  const carry = carryOf(plan, size);
  const ring = ringOf(plan, size);
  const stops = [];
  // Its origin, put so the middle of its hull's width runs along the bearing (`off` is how far
  // that middle is from the origin, along the hull's own x).
  const off = size.off ?? 0;
  const add = (phi, r, y, leg) => {
    const [x, z] = at(phi, r);
    const yaw = phi + Math.PI;
    stops.push({ x: x - off * Math.cos(yaw), z: z + off * Math.sin(yaw), y, yaw, leg });
  };
  stops.push({ x: off, z: NEAR + size.fore + 1.5, y: HOVER, yaw: Math.PI, leg: 'stores' });
  add(0, ring, HOVER, 'lane');
  add(0, ring, carry, 'lift');
  // Round the ring the short way.
  const to = berth.phi > Math.PI ? berth.phi - TAU : berth.phi;
  const n = Math.max(1, Math.ceil(Math.abs(to) / 0.1));
  for (let i = 1; i <= n; i += 1) add((to * i) / n, ring, carry, 'round');
  // Out over its berth, the yaw kept as it came round (so a yaw is never a whole turn off the last).
  const last = stops[stops.length - 1];
  if (Math.hypot(berth.x - last.x, berth.z - last.z) > 0.05) stops.push({ x: berth.x, z: berth.z, y: carry, yaw: to + Math.PI, leg: 'out' });
  stops.push({ x: berth.x, z: berth.z, y: berth.y, yaw: to + Math.PI, leg: 'down' });
  return stops;
}

///////////////
// A ship's way out of the hangar
///////////////

// How a hull takes up the air as it flies: how far it reaches along the way and to either side,
// and below and above its origin. A ship that stands upright flies tipped onto its back, nose
// first, so its height runs along the way.
export function flightSize(size, upright) {
  return upright
    ? { along: size.tall, side: size.half, below: Math.max(size.fore, size.aft), above: Math.max(size.fore, size.aft) }
    : { along: Math.max(size.fore, size.aft), side: size.half, below: size.below ?? 0, above: size.tall };
}

// The least height for a hull's origin at (x, z), flying along `heading`, to keep CLEAR over
// every docked ship but its own (`own`) and over the terrace.
function needAt(plan, own, fly, x, z, heading) {
  const body = { kind: 'rect', at: [x, z], half: [fly.side + 0.5, fly.along + 0.5], turn: heading };
  let need = 0;
  for (const berth of plan.berths) {
    if (berth === own) continue;
    if (overlaps(body, rectOf(berth))) need = Math.max(need, berth.y + berth.foot.top);
  }
  const reach = Math.hypot(fly.side, fly.along) + 0.5;
  if (radius(x, z) + reach > plan.terrace.r0 && Math.abs(x) + reach > STREET) need = Math.max(need, RISE);
  return need + CLEAR + fly.below;
}

// The way a ship takes off: straight up off its berth, in toward the plaza and round it above
// the floor tier's ships and outside the truss over the podium, then out over the far side and
// through the mouth, climbing to keep clear of whatever is under it, and away. Gives
// { points: [[x, y, z]] for its origin, the first straight over its berth; lift, how high it
// rises off its berth before it moves off }. `home` is { x, y, z }, `own` its berth in the plan
// and `fly` flightSize().
export function flightWay(plan, home, own, fly) {
  const phi = bearing(home.x, home.z);
  const far = Math.PI;
  const reach = Math.hypot(fly.side, fly.along);
  const ring = Math.max(HALO.r + HALO.tube + reach + 1, plan.r0 - 4);
  const flat = [[home.x, home.z]];
  const r = radius(home.x, home.z);
  if (r - ring > 2) flat.push(at(phi, ring));
  const turn = far - phi;
  const n = Math.ceil(Math.abs(turn) / 0.22);
  for (let i = 1; i <= n; i += 1) flat.push(at(phi + (turn * i) / n, ring));
  for (let rr = ring + 12; rr < HALL - 4; rr += 12) flat.push(at(far, rr));
  flat.push(at(far, HALL - 2), at(far, HALL + 12), at(far, HALL + 150));
  // The height over each point: what it must clear on the legs either side of it, never lower
  // than the point before (it climbs as it goes), and over the mouth's sill once it is near it.
  const heights = [];
  let alt = home.y + 3;
  for (let i = 0; i < flat.length; i += 1) {
    const [x, z] = flat[i];
    const prev = flat[Math.max(0, i - 1)];
    const next = flat[Math.min(flat.length - 1, i + 1)];
    let need = 0;
    for (const [ax, az, bx, bz] of [[prev[0], prev[1], x, z], [x, z, next[0], next[1]]]) {
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
      const heading = Math.atan2(bx - ax, bz - az) || 0;
      for (let k = 0; k <= steps; k += 1) need = Math.max(need, needAt(plan, own, fly, ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps, heading));
    }
    if (radius(x, z) > HALL - reach - 4) need = Math.max(need, MOUTH.low + CLEAR + fly.below);
    alt = Math.max(alt, need);
    heights.push(alt);
  }
  // It rises straight off its berth to the height it first flies at.
  if (heights.length > 1) heights[0] = heights[1];
  const points = flat.map(([x, z], i) => [x, heights[i], z]);
  return { points, lift: heights[0] - home.y };
}
