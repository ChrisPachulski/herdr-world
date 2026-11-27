// Pieces any ship's boarding scene and cockpit can use, and the plain scene and cockpit a
// ship gets until it has ones of its own. Everything here works in a ship's own
// coordinates: nose toward +z, deck floor at y = 0, centred on x = 0.
import { THREE, std, basic, box, cyl } from '../../storyboard/rig.js';

const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low, high) => Math.min(high, Math.max(low, v));

// How far t has got from `start` to `end`, eased, as a number from 0 to 1.
export function between(t, start, end) {
  return smooth(clamp((t - start) / (end - start), 0, 1));
}

// A dip to black and back: 0 before `start`, 1 at `peak`, 0 again after `end`.
export function fade(t, start, peak, end) {
  if (t <= start || t >= end) return 0;
  return t < peak ? smooth((t - start) / (peak - start)) : smooth((end - t) / (end - peak));
}

// A curve through the points (ts[i], ys[i]): it passes through each one, starts and ends
// at rest, never overshoots, and has no sudden change of slope anywhere (a monotone cubic,
// by Fritsch and Carlson). `shot` times its moves with it.
export function timing(ts, ys) {
  const last = ts.length - 1;
  const lean = ts.slice(0, last).map((t, i) => (ys[i + 1] - ys[i]) / (ts[i + 1] - t));
  const slope = ts.map((t, i) => {
    if (i === 0 || i === last || lean[i - 1] * lean[i] <= 0) return 0;
    const before = t - ts[i - 1];
    const after = ts[i + 1] - t;
    const a = 2 * after + before;
    const b = after + 2 * before;
    return (a + b) / (a / lean[i - 1] + b / lean[i]);
  });
  for (let i = 0; i < last; i += 1) {
    if (lean[i] === 0) {
      slope[i] = 0;
      slope[i + 1] = 0;
      continue;
    }
    const a = slope[i] / lean[i];
    const b = slope[i + 1] / lean[i];
    if (a * a + b * b > 9) {
      const k = 3 / Math.hypot(a, b);
      slope[i] = k * a * lean[i];
      slope[i + 1] = k * b * lean[i];
    }
  }
  return (t) => {
    if (t <= ts[0]) return ys[0];
    if (t >= ts[last]) return ys[last];
    let i = 0;
    while (i < last - 1 && t >= ts[i + 1]) i += 1;
    const h = ts[i + 1] - ts[i];
    const p = (t - ts[i]) / h;
    const p2 = p * p;
    const p3 = p2 * p;
    return (2 * p3 - 3 * p2 + 1) * ys[i] + (p3 - 2 * p2 + p) * h * slope[i] + (3 * p2 - 2 * p3) * ys[i + 1] + (p3 - p2) * h * slope[i + 1];
  };
}

// A camera move through timed stops. `stops` is a list of { t, at: [x, y, z], look: [x, y, z],
// fov? } in time order. It gives back frame(t): where the eye is, what it looks at and
// the field of view. The eye follows a smooth curve through the stops and is at each stop
// at its time. It sets off and arrives gently, and its speed never jumps: through a stop
// it carries on at a pace between the pace before and the pace after. Two stops at the
// same place make a pause.
export function shot(stops) {
  const last = stops.length - 1;
  const eyes = new THREE.CatmullRomCurve3(stops.map((stop) => new THREE.Vector3(...stop.at)), false, 'centripetal');
  const aims = new THREE.CatmullRomCurve3(stops.map((stop) => new THREE.Vector3(...stop.look)), false, 'centripetal');
  const STEPS = 160;                                 // samples a stretch, for measuring the path
  eyes.arcLengthDivisions = STEPS * last;
  const lengths = eyes.getLengths(STEPS * last);
  const total = lengths[lengths.length - 1];
  const ts = stops.map((stop) => stop.t);
  const along = timing(ts, stops.map((stop, i) => lengths[i * STEPS]));
  const aim = timing(ts, stops.map((stop, i) => i / last));
  const wide = timing(ts, stops.map((stop) => stop.fov ?? 62));
  return (t) => {
    const at = total > 1e-6 ? eyes.getPointAt(clamp(along(t) / total, 0, 1)) : eyes.getPoint(0);
    const look = aims.getPoint(clamp(aim(t), 0, 1));
    return { at: [at.x, at.y, at.z], look: [look.x, look.y, look.z], fov: wide(t) };
  };
}

// Turn or move one part of the ship as the scene runs: from `from` to `to` between the
// times `start` and `end`. `turn` works on part.rotation, `slide` on part.position.
export function turn(part, axis, from, to, t, start, end) {
  if (part) part.rotation[axis] = from + (to - from) * between(t, start, end);
}

export function slide(part, axis, from, to, t, start, end) {
  if (part) part.position[axis] = from + (to - from) * between(t, start, end);
}

// A group for one landing leg, skid or wheel. What is built in it folds up into the hull as
// the ship lifts off and comes down again as it settles. It shrinks toward the middle of its
// own top, or toward `into`, a point [x, y, z] in the ship's coordinates, if that is given.
export function leg(parent, into) {
  const group = new THREE.Group();
  group.userData.gear = into ? { into } : true;
  parent.add(group);
  return group;
}

// A group for what stays on the berth when the ship leaves: a cradle, a gantry, a stand,
// chocks, a ladder left leaning on the hull.
export function ground(parent) {
  const group = new THREE.Group();
  group.userData.ground = true;
  parent.add(group);
  return group;
}

// A group that turns about a hinge line: add the door, ramp or canopy to the group in
// coordinates measured from the hinge, then turn the group.
export function hinge(parent, x, y, z) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  parent.add(pivot);
  return pivot;
}

// The plain seat, scene and cockpit, worked out from a hull's size. `size` is the hull's
// bounding box: { min: [x, y, z], max: [x, y, z] }.
export function stockSeat(size) {
  const eye = [0, Math.min(size.max[1] - 0.9, Math.max(1.6, size.max[1] * 0.62)), size.max[2] * 0.45];
  return { eye, look: [0, eye[1], eye[2] + 20] };
}

export function stockBoarding(size, seat) {
  const side = size.max[0] + 6;
  const frame = shot([
    { t: 0, at: [side, 2.3, size.max[2] * 0.2 + 7], look: [0, size.max[1] * 0.5, 0] },
    { t: 2.2, at: [size.max[0] + 1.2, 2.1, size.max[2] * 0.3], look: [0, seat.eye[1], seat.eye[2]] },
    { t: 3.4, at: [1.2, seat.eye[1] + 0.3, seat.eye[2] - 1.4], look: [0, seat.eye[1], seat.eye[2] + 6] },
    { t: 5, at: seat.eye, look: seat.look },
  ]);
  return {
    seconds: 5,
    frame(t) {
      return { ...frame(t), fade: fade(t, 1.8, 2.5, 3.2), inside: t > 2.5 };
    },
  };
}

export function stockCockpit(g, m, seat) {
  const [x, y, z] = seat.eye;
  box(g, 2.6, 0.12, 3.4, m.dark, x, y - 1.25, z + 0.4, false);                       // floor
  box(g, 2.4, 0.5, 0.7, m.plate, x, y - 0.62, z + 1.45, false);                      // console
  box(g, 2.2, 0.05, 0.5, basic('#0C1A26', { fog: false }), x, y - 0.36, z + 1.4, false);
  for (const [dx, color] of [[-0.7, '#7CCBFF'], [0, '#6DFFA8'], [0.7, '#FFB627']]) box(g, 0.42, 0.02, 0.22, basic(color, { fog: false }), x + dx, y - 0.33, z + 1.38, false);
  for (const side of [-1.25, 1.25]) {
    box(g, 0.1, 1.5, 0.12, m.dark, x + side, y + 0.1, z + 1.9, false);               // windscreen posts
    box(g, 0.12, 2.2, 3.2, m.plate, x + side * 1.04, y - 0.2, z + 0.3, false);       // side walls
  }
  box(g, 2.6, 0.12, 0.14, m.dark, x, y + 0.85, z + 1.9, false);
  box(g, 2.6, 0.12, 3.2, m.plate, x, y + 0.92, z + 0.3, false);                      // roof
  cyl(g, 0.05, 0.05, 0.5, m.dark, x, y - 0.55, z + 0.95, 6, false);
  box(g, 0.5, 0.06, 0.06, std('#20252C'), x, y - 0.3, z + 0.95, false);              // yoke
}

// A room built from pieces, for a ship whose inside has a floor plan (contract.md, "A room with
// a floor plan"). Each piece is a file of the ship's own folder that builds one part of the
// inside and gives the areas of the plan it builds, so that no two files share anything but the
// ship's plan.js:
//
//   export const AREAS = [ ... ];                 // its areas of the floor plan
//   export const DOORWAYS = [ ... ];              // the doorways it builds
//   export function build({ scene, zones, mats, parts }) { return own; }   // into zones[zone]
//   export const controls = [ ... ];              // move(p, own, state) is handed its own parts
//   export function idle(t, own, drive, all) {}   // every frame aboard
//   export function cockpit(g, m, parts) {}       // what it adds round the hull while boarding
//
// `pieces` is [[name, module], ...] in the order they are built; `base` is the rest of the plan
// (climb, eye, threshold or hull, porch, pads, budget). Returns { plan, inside, controls, idle,
// cockpit } for the ship's file to hand on. `mats` is what the hull was painted with.
export function rooms(pieces, base) {
  const plan = { ...base, areas: pieces.flatMap(([, piece]) => piece.AREAS ?? []), doorways: pieces.flatMap(([, piece]) => piece.DOORWAYS ?? []) };
  const triangles = (root) => {
    let count = 0;
    root.traverse((child) => {
      if (child.isMesh) count += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
    });
    return Math.round(count);
  };
  // A group for each zone of the plan, named zone:<id>, and every piece built into them. What
  // each piece adds is counted, for the check.
  function inside(scene, mats) {
    const zones = {};
    for (const area of plan.areas) {
      const zone = area.zone ?? area.id;
      if (zones[zone]) continue;
      const group = new THREE.Group();
      group.name = `zone:${zone}`;
      group.userData.zone = zone;
      scene.add(group);
      zones[zone] = group;
    }
    const parts = {};
    const spent = {};
    for (const [name, piece] of pieces) {
      const before = triangles(scene);
      parts[name] = piece.build?.({ scene, zones, mats, parts }) ?? {};
      spent[name] = triangles(scene) - before;
    }
    scene.userData.spent = spent;
    return parts;
  }
  const controls = pieces.flatMap(([name, piece]) => (piece.controls ?? []).map((control) => ({
    ...control,
    move: control.move ? (p, all, state) => control.move(p, all[name], state) : undefined,
    tip: control.tip ? (all, drive) => control.tip(all?.[name], drive) : undefined,
  })));
  function idle(t, inner, drive) {
    if (!inner) return;
    for (const [name, piece] of pieces) piece.idle?.(t, inner[name], drive, inner);
  }
  function cockpit(g, m, parts) {
    const fittings = {};
    for (const [name, piece] of pieces) fittings[name] = piece.cockpit?.(g, m, parts) ?? {};
    return fittings;
  }
  return { plan, inside, controls, idle, cockpit };
}
