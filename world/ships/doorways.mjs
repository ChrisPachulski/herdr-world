// Walking a ship's doorways without a browser: the porch outside, the room inside and the step
// between them, taken a frame at a time as world/cabin.js takes it (its stroll, cross and
// crossSide), with the doors open and the ship docked. The contract check walks every doorway
// with it at every stride a frame can take, and a ship's own tests can too.
import { standAt, walkStep, walkThrough, porchAt, grownAt, hullMap, doorwayOf, onStorey, walkedHalf, WALK, STROLL, FRAME, STRIDE } from '../floorplan.js';

// The frames walked: the slowest the world moves by, then quicker ones, down to a stride of a few
// millimetres. Each is tried from several starts, so its strides fall differently on the doorway.
export const FRAMES = [FRAME, 1 / 30, 1 / 60, 1 / 144, 1 / 1000];
const STARTS = 6;
const BACK = [0.3, 0.15, 0.06, 0.02];               // hull metres before the doorway that a walk at it starts, the furthest with a floor
const ACROSS = 12;                                  // the walks at a doorway are spread over this many steps across its width

// The feet about a ship walked into: { where: 'porch' or 'room', x, y, z, yaw }, walking the way
// they face (yaw as cabin.js has it: 0 looks toward -z). `parts` is what the room's build
// returned, for a ship whose airlock says where the feet may go, and `walked` the plan the feet
// walk when the room's build gives its own (userData.floorplan); the doorway is the ship's.
export function footing(interior, parts = null, walked = interior.plan) {
  const plan = interior.plan;
  const { threshold } = plan;
  const map = hullMap(plan);
  const side = plan.sideEntry ?? null;
  const outShip = threshold.out ?? 0;
  const outRoom = outShip + map.turn;
  const open = side ? () => true : true;
  const atDoorway = (y) => onStorey(threshold, y, map.scale);

  function standingIn(where, x, z, y) {
    if (where === 'porch') return porchAt(walked, x, z, y, true, 1, walked.porch.body ? undefined : side?.floor(x, z, 1));
    const at = standAt(walked, x, z, y, open);
    if (!at) return null;
    if (interior.airlock && parts && !interior.airlock.allows(parts, x, at.y, z)) return null;
    return at;
  }

  // Metres a second from where the feet are: the room's pace, the porch's, and near the doorway
  // of a room grown from its hull the porch's in the room's measure.
  function pace(feet) {
    if (feet.where === 'porch') return STROLL;
    const grown = grownAt(threshold, map, outRoom, feet.x, feet.y, feet.z);
    if (grown === 1) return WALK;
    return STROLL * map.scale + (WALK - STROLL * map.scale) * ((grown - map.scale) / (1 - map.scale));
  }

  // The two ways through: the doors, and the way in at the side of a ship that has one.
  const ways = [{ name: 'doors', ship: threshold.ship, room: threshold.room, out: outShip, half: walkedHalf(threshold) }];
  if (side) ways.push({ name: 'side', ship: side.ship, room: side.room, out: side.out, half: side.half, side: true });

  // The doorways a stride could take the feet through from where they stand, for walkThrough.
  function doorsFrom(feet) {
    const inside = feet.where === 'room';
    const doors = [];
    if (side && Math.abs(feet.y - (inside ? side.room : side.ship)[1]) <= side.storey) {
      doors.push({
        at: inside ? side.room : side.ship,
        bearing: side.out + (inside ? map.turn : 0),
        half: side.half * (inside ? map.scale : 1),
        way: inside ? 1 : -1,
        lands: (at) => {
          if (inside) {
            const [x, y, z] = map.toShip([at.x, at.y, at.z]);
            return !!standingIn('porch', x, z, side.floor(x, z, 1) ?? y);
          }
          const [x, y, z] = map.toRoom([at.x, at.y, at.z]);
          return !!standAt(plan, x, z, y, open);
        },
      });
    }
    if (!inside || atDoorway(feet.y)) {
      doors.push({
        at: inside ? threshold.room : threshold.ship,
        bearing: inside ? outRoom : outShip,
        half: walkedHalf(threshold) * (inside ? map.scale : 1),
        way: inside ? 1 : -1,
        lands: (at) => {
          if (inside) {
            const [x, y, z] = map.toShip([at.x, at.y, at.z]);
            return !!standingIn('porch', x, z, y);
          }
          const [x, y, z] = map.toRoom([at.x, at.y, at.z]);
          return !!standAt(plan, x, z, y, true);
        },
      });
    }
    return doors;
  }

  // Stepping across a doorway changes which floor the feet are on: cabin.js's crossSide, then its
  // cross. True when they changed.
  function cross(feet, was) {
    const inside = feet.where === 'room';
    const put = (where, [x, y, z], turn) => Object.assign(feet, { where, x, y, z, yaw: feet.yaw + turn });
    if (side) {
      const at = inside ? side.room : side.ship;
      const bearing = side.out + (inside ? map.turn : 0);
      const before = doorwayOf(at, bearing, was.x, was.z);
      const after = doorwayOf(at, bearing, feet.x, feet.z);
      if (Math.abs(after.across) < side.half * (inside ? map.scale : 1) && Math.abs(feet.y - at[1]) <= side.storey) {
        if (inside && before.out <= 0 && after.out > 0) {
          const [x, y, z] = map.toShip([feet.x, feet.y, feet.z]);
          put('porch', [x, side.floor(x, z, 1) ?? y, z], -map.turn);
          return true;
        }
        if (!inside && before.out >= 0 && after.out < 0) {
          const [x, y, z] = map.toRoom([feet.x, feet.y, feet.z]);
          const floor = standAt(plan, x, z, y, open);
          if (!floor) {
            Object.assign(feet, { x: was.x, y: was.y, z: was.z });
            return false;
          }
          put('room', [x, floor.y, z], map.turn);
          return true;
        }
      }
    }
    if (!inside) {
      const before = doorwayOf(threshold.ship, outShip, was.x, was.z);
      const after = doorwayOf(threshold.ship, outShip, feet.x, feet.z);
      if (!(before.out >= 0 && after.out < 0 && Math.abs(after.across) < walkedHalf(threshold))) return false;
      const to = map.toRoom([feet.x, feet.y, feet.z]);
      if (!standAt(plan, to[0], to[2], to[1], true)) {
        Object.assign(feet, { x: was.x, y: was.y, z: was.z });
        return false;
      }
      put('room', to, map.turn);
      return true;
    }
    const before = doorwayOf(threshold.room, outRoom, was.x, was.z);
    const after = doorwayOf(threshold.room, outRoom, feet.x, feet.z);
    if (!(before.out <= 0 && after.out > 0 && Math.abs(after.across) < walkedHalf(threshold) * map.scale && atDoorway(feet.y))) return false;
    put('porch', map.toShip([feet.x, feet.y, feet.z]), -map.turn);
    return true;
  }

  // A frame of `seconds` walking the way the feet face: { moved, crossed }. With `whole` the
  // frame is one stride with no doorway in mind, as the walk was before strides were cut.
  function frame(feet, seconds, whole = false) {
    const first = { where: feet.where, x: feet.x, z: feet.z };
    let crossed = false;
    for (let left = seconds, strides = 0; left > 1e-9 && strides < 32; strides += 1) {
      const from = { where: feet.where, x: feet.x, y: feet.y, z: feet.z };
      const speed = pace(feet);
      const part = whole ? left : Math.min(left, STRIDE / speed);
      const dx = -Math.sin(feet.yaw) * speed * part;
      const dz = -Math.cos(feet.yaw) * speed * part;
      const standing = (x, z) => standingIn(feet.where, x, z, feet.y);
      const floor = feet.where === 'room' ? walked : null;
      const step = whole ? walkStep(feet, dx, dz, standing, floor) : walkThrough(feet, dx, dz, standing, floor, doorsFrom(feet));
      if (!step) break;
      Object.assign(feet, { x: step.x, y: step.y, z: step.z });
      left -= part * (step.cut ?? 1);
      if (cross(feet, from)) crossed = true;
      if (feet.where === from.where && feet.x === from.x && feet.z === from.z) break;
    }
    return { moved: feet.where !== first.where || Math.hypot(feet.x - first.x, feet.z - first.z) > 1e-9, crossed };
  }

  // Whether the feet can take a step at all from where they stand.
  function free(feet) {
    const standing = (x, z) => standingIn(feet.where, x, z, feet.y);
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      if (walkStep(feet, Math.sin(a) * 0.02, Math.cos(a) * 0.02, standing, feet.where === 'room' ? walked : null)) return true;
    }
    return false;
  }

  // Feet set down `back` hull metres before a way through, `across` hull metres off its middle,
  // facing it: going 'out' from the room or 'in' from the porch. Null where there is no floor.
  function before(way, going, across, back) {
    const inside = going === 'out';
    const at = inside ? way.room : way.ship;
    const bearing = way.out + (inside ? map.turn : 0);
    const unit = inside ? map.scale : 1;
    const sign = inside ? -1 : 1;
    const x = at[0] + sign * back * unit * Math.sin(bearing) + across * unit * Math.cos(bearing);
    const z = at[2] + sign * back * unit * Math.cos(bearing) - across * unit * Math.sin(bearing);
    const where = inside ? 'room' : 'porch';
    // The floor nearest the doorway's own; a doorway set down below the floor the feet cross it on
    // is come at from the height of the porch's floor at its sill.
    const heights = [at[1]];
    const sill = plan.porch.floor?.(threshold.ship[0], threshold.ship[2], 1);
    if (Number.isFinite(sill)) heights.push(inside ? map.toRoom([0, sill, 0])[1] : sill);
    const here = way.side ? side.floor(x, z, 1) : undefined;
    if (!inside && Number.isFinite(here ?? plan.porch.floor?.(x, z, 1))) heights.push(here ?? plan.porch.floor(x, z, 1));
    for (const y of heights) {
      const floor = standingIn(where, x, z, y);
      if (floor && Number.isFinite(floor.y)) return { where, x, y: floor.y, z, yaw: inside ? bearing + Math.PI : bearing };
    }
    return null;
  }

  // Walk at a way through until the feet are past it or stop: 'through', 'refused', or 'stranded'
  // when they went through onto a place they cannot take a step from.
  function walk(feet, seconds, whole = false) {
    for (let frames = 0; frames < 240; frames += 1) {
      const { moved, crossed } = frame(feet, seconds, whole);
      if (crossed) return free(feet) ? 'through' : 'stranded';
      if (!moved) return 'refused';
    }
    return 'refused';
  }

  return { plan, map, ways, standingIn, pace, doorsFrom, cross, frame, free, before, walk };
}

// Every way through a ship's doors, out and in, walked at every frame in FRAMES from places spread
// across its width. Each row is { way, going, across, through, refused, stranded, first }: how many
// places across it were walked, how many walks went through, how many were refused where another
// walk from the same place went through, how many left the owner where no step can be taken, and
// the first walk that went wrong. `whole` walks as the world did before strides were cut, and
// `walked` is the plan the feet walk, as footing has it.
export function doorStrides(interior, parts = null, whole = false, walked = interior.plan) {
  const feet = footing(interior, parts, walked);
  const rows = [];
  for (const way of feet.ways) {
    for (const going of ['out', 'in']) {
      const row = { way: way.name, going, across: 0, walks: 0, through: 0, refused: 0, stranded: 0, first: null };
      for (let i = 0; i <= ACROSS; i += 1) {
        const across = (-1 + (2 * i) / ACROSS) * (way.half - 0.01);
        const back = BACK.find((far) => feet.before(way, going, across, far));
        if (back === undefined) continue;
        const walks = [];
        for (const seconds of FRAMES) {
          for (let k = 0; k < STARTS; k += 1) {
            const start = feet.before(way, going, across, back - (k / STARTS) * Math.min(STROLL * seconds, back * 0.9));
            if (start) walks.push({ seconds, back, across, got: feet.walk(start, seconds, whole) });
          }
        }
        const through = walks.filter((walk) => walk.got === 'through');
        const stranded = walks.filter((walk) => walk.got === 'stranded');
        const refused = through.length ? walks.filter((walk) => walk.got === 'refused') : [];
        row.across += 1;
        row.walks += walks.length;
        row.through += through.length;
        row.refused += refused.length;
        row.stranded += stranded.length;
        const wrong = stranded[0] ?? refused[0];
        if (wrong && !row.first) row.first = { got: wrong.got, stride: +(STROLL * wrong.seconds).toFixed(3), across: +across.toFixed(2) };
      }
      rows.push(row);
    }
  }
  return rows;
}
