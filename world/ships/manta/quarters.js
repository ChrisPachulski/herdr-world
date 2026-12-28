// The Manta's quarters and airlock, under the hump between the cockpit and the hold (design.md,
// "Quarters and airlock"; plan.js COMPANION, QUARTERS, AIRLOCK, HATCH, PORTS.bunk).
//
// The companion: a steep ladder-stair of four open treads, each with a striped nosing, down from
// the hatch at the back of the cockpit's bay, on two stringers with a handrail each side, in a
// trunk lined up under the hump, with a bag and a water can stowed under it.
//
// The quarters, after the orbiter's middeck and a sleeper cab (frames 37, 38 and 40): white walls
// with blue fastener patches, under a lining of square panels held by white grommet tabs with a
// lit strip down its middle. Along the starboard wall the bunk: a black upholstered mattress in two
// pads on a dark frame, drawers at its head and a box and a bag stowed under its foot, a quilted
// back, a pillow and a folded blanket, a reading lamp on an arm, a curtain on a rail, and the small
// barred window above it in a well up through the lining to the hump's flank. Along the port wall
// a grid of white lockers, each with its code, its contents and its fastener patches, cables
// draped over them, and aft of them the galley: drawers, a steel counter, the water dispenser and
// its cup, the oven, a rack of meal trays and a table that folds down. A shelf and a small mirror
// at the bunk's head, an extinguisher by the companion. The curtain draws, the lamp switches, one
// locker opens, the table folds, the dispenser fills the cup, the oven heats, and the bunk can be
// sat on.
//
// The airlock, after the orbiter's hatch (frame 39): a short chamber between two pressure hatches,
// each a stadium leaf in a ring frame with a seal, a hand wheel, latch dogs and their linkage, two
// grab handles, a viewport and a small gauge, both standing open (the plan's doorways are always
// open): the inner folded back flat against the quarters' aft bulkhead at the foot of the bunk, its
// edge in a pocket in the wall; the outer swung back against the airlock's port wall. On the
// starboard wall two suit lockers and a recessed shelf of helmets strapped in (no suits, no
// figures); beside the inner hatch a panel with the pressure gauge and the status lamp, green on
// the berth, amber in flight, blinking red while a session waits on the owner; an equalizing valve
// by the outer hatch. The wheel turns, and the gauge reads out the pressure.
//
// Everything is in the hull's coordinates (plan.js), which are the room's.
import { THREE, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN, DOORWAYS as WAYS, COMPANION, QUARTERS, AIRLOCK, DECK, WELL, HATCH, PORTS, skinTop } from './plan.js';
import { LAMPS, QUARTERS as TONE, STENCIL, FACE, roomSurfaces, painted, lockerFace, hash, blink, bin, quad, tri, block, cube, rod, bar, mesh, sheet, hitBox, unit } from './kit.js';

export const AREAS = [PLAN.companion, PLAN.quarters, PLAN.airlock];
export const DOORWAYS = [WAYS.hatch, WAYS.companion, WAYS.inner];

const TAU = Math.PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const ease = (p) => p * p * (3 - 2 * p);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

///////////////
// Measures
///////////////

const TOP = QUARTERS.ceiling;                       // the lining over the quarters
const CY = DECK + HATCH.tall / 2;                   // the middle of each hatch's opening
const OPEN = { a: HATCH.wide / 2, h: (HATCH.tall - HATCH.wide) / 2 };   // the opening: its round ends' radius, half its straight
const RIM = OPEN.a + HATCH.frame;                   // the ring frame's outer edge, as a radius
const LEAF = { a: OPEN.a + 0.04, h: OPEN.h, t: 0.06, y: CY + 0.05 };   // a leaf laps the opening 4 cm all round
const BULK = 0.1;                                   // each bulkhead's thickness
const INNER = AIRLOCK.z[1] - BULK / 2;              // the middle of the inner hatch's bulkhead
const OUTER = AIRLOCK.z[0] + BULK / 2;              // and of the outer's
const LOCK = { x: 0.78, top: 3.3, z: [AIRLOCK.z[0] + BULK, AIRLOCK.z[1] - BULK] };   // the airlock's walls, a little past where the feet go
const NICHE = { y: [2.44, 2.98], back: -1.08 };     // the helmet shelf, recessed in the airlock's starboard wall
const TRUNK = 0.48;                                 // the companion trunk's half width
const FOOT = COMPANION.z[0];                        // the companion's foot, the quarters' forward bulkhead
const HEAD = COMPANION.z[1] - 0.05;                 // the trunk's forward end, just aft of the cockpit's bay
const RISE = (WELL - DECK) / (COMPANION.treads + 1);
const POCKET = -1.52;                               // the slot in the starboard wall the inner leaf's edge stands in
const HOLE = { x: [-1.25, -0.85], z: [0.3, 0.9] };  // the light well up through the lining to the bunk's window
const PANE = { x: [PORTS.bunk[0] - 0.18, PORTS.bunk[0] + 0.18], z: [PORTS.bunk[2] - 0.25, PORTS.bunk[2] + 0.25] };
const roofOver = (z) => skinTop(0, z) - 0.05;       // the trunk's lining, just under the hump
const slopeY = (z) => DECK + ((WELL - DECK) * (z - COMPANION.z[0])) / (COMPANION.z[1] - COMPANION.z[0]);

// The galley's fittings on its front (x = QUARTERS.galley.x[0]) and in the recess over the counter.
const G = QUARTERS.galley;
const DISP = { x: [1.0, 1.13], z: [-0.77, -0.49], y: [2.06, 2.62] };  // the water dispenser
const OVEN = { x: [0.86, 1.13], z: [-0.46, -0.13], y: [2.12, 2.62] };
const RACK = { x: [0.95, 1.13], z: [-0.77, -0.13], y: [2.7, 3.06] };  // the meal tray rack
const CUP = [1.04, G.top, -0.63];
// The lockers: a grid of doors on the port wall, and the one that opens.
const LK = { face: QUARTERS.lockers.x[0], cols: 4, rows: 5, y0: DECK + 0.02, door: [0.38, 0.42], pitch: [0.4, 0.44], opens: [1, 3] };
// The airlock's panel beside the inner hatch, on its starboard side: plate, gauge and lamp.
const PANEL = { x: -0.665, y: [2.02, 2.82], z: LOCK.z[1] - 0.003, gauge: 0.62, lamp: 0.3 };
const PSI = { rest: 14.7, flight: 10.2, most: 16 };  // the cabin's pressure on the berth and in flight, the gauge's full scale
const READING = 0.9;                                // the reading lamp's light, on

// Directions a face is laid out in: its right and its up as seen by someone facing it.
const FACES = {
  '-x': [[0, 0, 1], [0, 1, 0]],                     // on the port side, seen from inboard
  '+x': [[0, 0, -1], [0, 1, 0]],                    // on the starboard side
  '+z': [[1, 0, 0], [0, 1, 0]],                     // facing forward, seen from ahead
  '-z': [[-1, 0, 0], [0, 1, 0]],                    // facing aft, seen from behind
};

///////////////
// Shapes
///////////////

// A stadium standing upright about its middle: round ends of radius a, the straight 2h long, as
// [x, y] points anticlockwise from the right end of the top arc.
const ARC = 30;                                     // the faces round each of a hatch's round ends
const MARKS = 20;                                   // and the steps its latches are set out by
function stadium(a, h, n = 12) {
  const points = [];
  for (const [from, y] of [[0, h], [Math.PI, -h]]) {
    for (let i = 0; i <= n; i += 1) {
      const t = from + (Math.PI * i) / n;
      points.push([a * Math.cos(t), y + a * Math.sin(t)]);
    }
  }
  return points;
}
// The way in toward a stadium's axis from a point on it.
const inward = ([x, y], h) => unit([-x, -(y - clamp(y, -h, h)), 0]);

// One triangle with its own uvs, facing `facing`.
function triUV(into, points, uvs, facing) {
  const n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  const keep = dot(n, facing) >= 0;
  const out = keep ? n : n.map((v) => -v);
  for (const k of keep ? [0, 1, 2] : [0, 2, 1]) {
    into.position.push(...points[k]);
    into.normal.push(...out);
    into.uv.push(...uvs[k]);
  }
}

// A flat piece about `c`, `w` along `right` and `h` along `up`, facing right x up, its uvs the rect
// [u0, v0, u1, v1] (v0 the bottom).
function plate(into, c, right, up, w, h, uv = [0, 0, 1, 1]) {
  const [u0, v0, u1, v1] = uv;
  const at = (i, j) => [0, 1, 2].map((k) => c[k] + (right[k] * i * w) / 2 + (up[k] * j * h) / 2);
  quad(into, [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], cross(right, up), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A round flat piece about `c`, its uvs a circle inscribed in the rect `uv`.
function disc(into, c, right, up, r, uv = [0, 0, 1, 1], n = 16) {
  const [u0, v0, u1, v1] = uv;
  const um = (u0 + u1) / 2;
  const vm = (v0 + v1) / 2;
  const at = (t) => [0, 1, 2].map((k) => c[k] + (right[k] * Math.cos(t) + up[k] * Math.sin(t)) * r);
  const uvAt = (t) => [um + (Math.cos(t) * (u1 - u0)) / 2, vm + (Math.sin(t) * (v1 - v0)) / 2];
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [(i / n) * TAU, ((i + 1) / n) * TAU];
    triUV(into, [c, at(a), at(b)], [[um, vm], uvAt(a), uvAt(b)], cross(right, up));
  }
}

// A box [w, h, d] about `at` with its edges rounded to `r`. `hide` ('+x', '-y' ...) is a side nobody
// sees, left off; `only` keeps nothing but the side facing it and half the turn of its edges.
function soft(into, size, at, r, hide = '', steps = 1, only = false) {
  const { position: p, normal: n } = roundedBox(...size, r, steps).attributes;
  const axis = 'xyz'.indexOf(hide[1] ?? 'x');
  const side = (hide ? (hide[0] === '-' ? -1 : 1) : 0) * (only ? -1 : 1);
  for (let i = 0; i < p.count; i += 3) {
    if (side && [0, 1, 2].every((k) => n.getComponent(i + k, axis) * side > 0.57) !== only) continue;
    for (let k = i; k < i + 3; k += 1) {
      into.position.push(p.getX(k) + at[0], p.getY(k) + at[1], p.getZ(k) + at[2]);
      into.normal.push(n.getX(k), n.getY(k), n.getZ(k));
      into.uv.push(0, 0);
    }
  }
}

// A cushion or a pad: x, y and z are [low, high], its edges rounded by `b`, its underside left off.
const cushion = (into, xs, ys, zs, b, steps = 2) => soft(into, [xs, ys, zs].map(([a, z]) => z - a), [xs, ys, zs].map(([a, z]) => (a + z) / 2), b, '-y', steps);

// A stuffed bag filling the box x, y, z ([low, high] each): full in the middle of every side and
// drawn in at its corners. `hide` is the side against the wall or the deck, left off.
const PUFF = [-1, -0.88, -0.7, -0.36, 0.36, 0.7, 0.88, 1];
function sack(into, xs, ys, zs, hide = '-y', power = 5) {
  const mid = [xs, ys, zs].map(([a, b]) => (a + b) / 2);
  const half = [xs, ys, zs].map(([a, b]) => (b - a) / 2);
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const side of [-1, 1]) {
      if (hide === (side < 0 ? '-' : '+') + 'xyz'[axis]) continue;
      const corner = (i, j) => {
        const p = [0, 0, 0];
        p[axis] = side;
        p[u] = PUFF[i];
        p[v] = PUFF[j];
        const pull = p.reduce((sum, value) => sum + Math.abs(value) ** power, 0) ** (-1 / power);
        const at = p.map((value) => value * pull);
        return [at.map((value, k) => mid[k] + value * half[k]), unit(at.map((value, k) => (Math.sign(value) * Math.abs(value) ** (power - 1)) / half[k]))];
      };
      for (let i = 1; i < PUFF.length; i += 1) {
        for (let j = 1; j < PUFF.length; j += 1) {
          const four = [corner(i - 1, j - 1), corner(i, j - 1), corner(i, j), corner(i - 1, j)];
          const facing = [0, 0, 0];
          facing[axis] = side;
          quad(into, four.map(([p]) => p), unit(four.reduce((sum, [, n]) => sum.map((value, k) => value + n[k]), facing)), undefined, four.map(([, n]) => n));
        }
      }
    }
  }
}

// A line of points with each corner between its ends turned in a curve that starts `turn` short of it.
function bent(points, turn, n = 5) {
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const toward = (p) => {
      const way = sub(p, b);
      const reach = Math.min(turn, Math.hypot(...way) / 2);
      return unit(way).map((value, k) => b[k] + value * reach);
    };
    const [from, to] = [toward(a), toward(c)];
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      out.push([0, 1, 2].map((d) => (1 - t) ** 2 * from[d] + 2 * t * (1 - t) * b[d] + t * t * to[d]));
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

// A round pipe along a line of points, shaded as one curve: a handrail, a grab handle, a cable, its
// ends domed over. `closed` joins its end to its start.
function pipe(into, points, r, sides = 8, closed = false) {
  const n = points.length;
  let side = null;
  const rings = points.map((p, i) => {
    const along = unit(sub(points[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], points[closed ? (i + n - 1) % n : Math.max(0, i - 1)]));
    side ??= cross(along, Math.abs(along[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
    side = unit(side.map((value, k) => value - along[k] * dot(side, along)));
    const up = cross(side, along);
    return Array.from({ length: sides }, (_, k) => {
      const t = (k / sides) * TAU;
      const out = side.map((value, d) => value * Math.cos(t) + up[d] * Math.sin(t));
      return [out.map((value, d) => p[d] + value * r), out];
    });
  });
  for (let i = 0; i < (closed ? n : n - 1); i += 1) {
    const next = rings[(i + 1) % n];
    for (let k = 0; k < sides; k += 1) {
      const l = (k + 1) % sides;
      const four = [rings[i][k], next[k], next[l], rings[i][l]];
      quad(into, four.map(([p]) => p), unit(rings[i][k][1].map((value, d) => value + rings[i][l][1][d])), undefined, four.map(([, out]) => out));
    }
  }
  if (closed) return;
  for (const [end, before] of [[0, 1], [n - 1, n - 2]]) {
    const way = unit(sub(points[end], points[before]));
    const tip = points[end].map((value, d) => value + way[d] * r * 0.5);
    for (let k = 0; k < sides; k += 1) {
      const [[p, out], [p2, out2]] = [rings[end][k], rings[end][(k + 1) % sides]];
      tri(into, tip, p, p2, way, [way, out, out2]);
    }
  }
}

// A turned part standing on `at`: `profile` is [radius, height] from its foot up.
const turned = (into, profile, at, sides = 16) => copyInto(into, new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), sides), at);
// A cup: its wall, a rounded lip and the inside down to its floor.
const mug = (into, at, r, tall) => turned(into, [[0, 0], [r * 0.8, 0], [r * 0.88, 0.006], [r, tall - 0.004], [r - 0.002, tall], [r - 0.005, tall - 0.003], [r * 0.8, 0.01], [0, 0.008]], at);

// A band between two stadium rings (stadium's points) at the depths za and zb, its normals turning
// from `na` to `nb` (each given a ring's point), so a frame's edge rolls the light. `at` places a point.
function band(into, at, [a, za, na], [b, zb, nb]) {
  for (let i = 0; i < a.length; i += 1) {
    const j = (i + 1) % a.length;
    const normals = [na(a[i]), na(a[j]), nb(b[j]), nb(b[i])];
    quad(into, [at(a[i], za), at(a[j], za), at(b[j], zb), at(b[i], zb)], unit([0, 1, 2].map((k) => normals.reduce((sum, n) => sum + n[k], 0))), undefined, normals);
  }
}
// Woven webbing through a line of places, each [point, the way its face looks], `wide` across `up` and
// `thick`: a flat middle between two raised selvedges, rolled over at its edges, its back never seen;
// the furrow inside each selvedge is woven in a darker thread, `thread`.
const WEAVE = [[-1, -0.5, [-1, 0]], [-0.94, 0.3, [-0.7, 0.7]], [-0.8, 0.5, [0.1, 1]], [-0.62, 0.15, [0.35, 0.94]], [0.62, 0.15, [-0.35, 0.94]], [0.8, 0.5, [-0.1, 1]], [0.94, 0.3, [0.7, 0.7]], [1, -0.5, [1, 0]]];
function webbing(into, thread, line, up, wide, thick) {
  const mix = (a, b, s, t) => a.map((value, k) => value * s + b[k] * t);
  for (let i = 1; i < line.length; i += 1) {
    for (let j = 1; j < WEAVE.length; j += 1) {
      const four = [[i - 1, j - 1], [i, j - 1], [i, j], [i - 1, j]].map(([at, k]) => {
        const [p, out] = line[at];
        const [s, t, [ns, nt]] = WEAVE[k];
        return [mix(p, mix(up, out, (s * wide) / 2, t * thick), 1, 1), unit(mix(up, out, ns, nt))];
      });
      quad(j === 3 || j === 5 ? thread : into, four.map(([p]) => p), unit(four.reduce((sum, [, n]) => mix(sum, n, 1, 1), [0, 0, 0])), undefined, four.map(([, n]) => n));
    }
  }
}
// A flat moulding laid round a stadium, from radius r0 to r1 and `lift` proud of the face at z on
// the side `s`, its two edges sloped.
function moulding(into, at, [r0, r1], h, z, s, lift) {
  const face = () => [0, 0, s];
  const [a, b, c, d] = [r0, r0 + lift, r1 - lift, r1].map((r) => stadium(r, h, ARC));
  const top = z + s * lift;
  band(into, at, [a, z, (p) => inward(p, h)], [b, top, face]);
  band(into, at, [b, top, face], [c, top, face]);
  band(into, at, [c, top, face], [d, z, (p) => inward(p, h).map((value) => -value)]);
}

// The band that clamps a round bottle to a wall behind it (toward +z): a strip of sheet `high` tall about
// `at`, the bottle's middle, screwed to the wall `back` behind that by a foot either side and bent
// round the front of the bottle, `r` its radius; its upper and lower edges are rolled.
const ROLL = [[-1, 0, [-0.9, 0.44]], [-0.7, 1, [-0.3, 0.95]], [0.7, 1, [0.3, 0.95]], [1, 0, [0.9, 0.44]]];
export function clampBand(into, [x, y, z], r, back, high) {
  const gap = 0.004;                                // how far the band stands off the bottle
  const side = [[r + 0.042, back - 0.004, 0, 1], [r + 0.013, back - 0.005, 0.3, 0.95], [r + gap, back - 0.016, 0.95, 0.3]];
  const front = Array.from({ length: 9 }, (_, i) => [Math.cos((i / 8) * Math.PI), -Math.sin((i / 8) * Math.PI)]).map(([c, s]) => [c * (r + gap), s * (r + gap), c, -s]);
  const line = [...side, ...front, ...side.map(([a, b, n, o]) => [-a, b, -n, o]).reverse()];
  const at = ([a, b, n, o], [s, lift, [up, out]]) => [[x + a + n * lift * 0.003, y + (s * high) / 2, z + b - o * lift * 0.003], [n * out, up, -o * out]];
  for (let i = 1; i < line.length; i += 1) {
    for (let j = 1; j < ROLL.length; j += 1) {
      const four = [at(line[i - 1], ROLL[j - 1]), at(line[i], ROLL[j - 1]), at(line[i], ROLL[j]), at(line[i - 1], ROLL[j])];
      quad(into, four.map(([p]) => p), unit(four.reduce((sum, [, n]) => sum.map((v, k) => v + n[k]), [0, 0, 0])), undefined, four.map(([, n]) => unit(n)));
    }
  }
}

// The lining's panels, moulded, with a gap between them: over the rect u by v of a wall or a ceiling
// square to `axis` (0 x, 1 y, 2 z) whose face is at `plane` and looks to `side`, cut on the
// half-metre grid its picture is painted on, over a dark backing two centimetres behind that runs
// on past the rect by the two laps, so nothing shows through at its edges.
function panels(h, name, axis, side, plane, [u0, u1], [v0, v1], [lapU, lapV] = [0, 0.03]) {
  const [u, v] = [[2, 1], [0, 2], [0, 1]][axis];
  const deep = 0.024;
  const cuts = (a, b) => {
    const at = [a];
    for (let k = Math.ceil(a / 0.5 + 0.12) * 0.5; k < b - 0.06; k += 0.5) at.push(k);
    return [...at, b];
  };
  const place = (d, p, q) => {
    const out = [0, 0, 0];
    out[axis] = d;
    out[u] = p;
    out[v] = q;
    return out;
  };
  const facing = place(side, 0, 0);
  quad(h.of('grey'), [[u0 - lapU, v0 - lapV], [u1 + lapU, v0 - lapV], [u1 + lapU, v1 + lapV], [u0 - lapU, v1 + lapV]].map(([p, q]) => place(plane - side * 0.02, p, q)), facing);
  const [us, vs] = [cuts(u0, u1), cuts(v0, v1)];
  for (let i = 1; i < us.length; i += 1) {
    for (let j = 1; j < vs.length; j += 1) {
      soft(h.of(name), place(deep, us[i] - us[i - 1] - 0.005, vs[j] - vs[j - 1] - 0.005), place(plane - (side * deep) / 2, (us[i] + us[i - 1]) / 2, (vs[j] + vs[j - 1]) / 2), 0.011, (side > 0 ? '-' : '+') + 'xyz'[axis], 1, true);
    }
  }
}

// The part of a plate's picture left when `m` metres are trimmed off each edge of a w by h face, so
// a moulded door keeps its lettering where it was and shows its own rounded edge.
const trim = ([u0, v0, u1, v1], w, h, m) => [u0 + ((u1 - u0) * m) / w, v0 + ((v1 - v0) * m) / h, u1 - ((u1 - u0) * m) / w, v1 - ((v1 - v0) * m) / h];

// A three.js geometry's triangles copied into a heap, moved by `at`.
function copyInto(into, geometry, at) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = flat.attributes.position;
  const n = flat.attributes.normal;
  for (let i = 0; i < p.count; i += 1) {
    into.position.push(p.getX(i) + at[0], p.getY(i) + at[1], p.getZ(i) + at[2]);
    into.normal.push(n.getX(i), n.getY(i), n.getZ(i));
    into.uv.push(0, 0);
  }
}

// A wall with a stadium cut in it for a hatch's ring frame: the rect x0..x1, y0..y1 about the
// hatch's middle at height CY, in the plane z, facing +z (or -z when `back`).
function bulkhead(parent, material, [x0, x1], [y0, y1], z, back = false) {
  const shape = new THREE.Shape();
  shape.moveTo(x0, y0);
  shape.lineTo(x1, y0);
  shape.lineTo(x1, y1);
  shape.lineTo(x0, y1);
  shape.lineTo(x0, y0);
  const cut = new THREE.Path();
  const ring = stadium(RIM - 0.005, OPEN.h, ARC).map(([x, y]) => [x, y + CY]);
  cut.moveTo(...ring[0]);
  for (const point of ring.slice(1)) cut.lineTo(...point);
  cut.lineTo(...ring[0]);
  shape.holes.push(cut);
  const made = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
  if (back) made.rotation.y = Math.PI;
  made.position.z = z;
  parent.add(made);
  return made;
}

// Plain colours that draw from swatches on the plate atlas, so every prop in one of them is the
// same material and the same mesh as the lettered plates: name -> [colour, swatch x on the atlas].
const SWATCH = Object.fromEntries(Object.entries({
  white: TONE.locker, edge: TONE.lockerEdge, tape: '#E8ECEF', cup: '#D9DEE0', tray: '#C9CED0', food: '#C9A46A',
  pillow: '#8E979D', blanket: '#4E5D6C', olive: '#5E6B3A', cardboard: '#B08A5A', blue: '#2F5D8C', book: '#7A3B2E',
  grey: '#5E676E', carcase: '#7F888C', frameDark: '#2A2E31', drawer: '#353A3E', rubber: '#1B1D1F', cable: '#2E3236',
  red: '#C8261C', yellow: '#E8C21E', helmet: '#E8EBEA', dark: '#14191D', link: '#D8DCDA', web: '#B3291F',
  velcro: TONE.velcro, leather: TONE.bunk, mirror: '#C4D2D8', port: '#24343C', visor: '#C9A24A', seal: TONE.hatchRing,
  hatch: TONE.hatch, khaki: '#8A7F5A', orange: '#D9772B', navy: '#2C3E55', sand: '#CDBF9E', brass: '#B89B52', linen: '#E8ECEF', denim: '#2F5D8C', selvedge: '#7A1D16', tagGrey: '#B2BBC2',
}).map(([name, color], i) => [name, { color, at: [i * 20 + 4, 1004] }]));
// What each swatch is made of, where it is not the plates' enamel: each finish is a material of its
// own on the same atlas (surfaces).
const FINISH = {
  pillow: 'cloth', blanket: 'cloth', olive: 'cloth', khaki: 'cloth', navy: 'cloth', orange: 'cloth', sand: 'cloth', linen: 'cloth', denim: 'cloth', web: 'cloth', selvedge: 'cloth', cardboard: 'cloth',
  leather: 'hide', link: 'metal', brass: 'metal', rubber: 'gum', cable: 'gum', mirror: 'gloss', port: 'gloss', visor: 'gloss',
};
const swatchUV = (name) => [SWATCH[name].at[0] / 1024, 1 - SWATCH[name].at[1] / 1024];

// A heap for each material, gathered into one mesh each at the end. A swatch name's heap is the
// heap of its finish with its uvs pinned on the swatch.
function heaps() {
  const into = {};
  const own = (name) => (into[name] ??= bin());
  const views = {};
  const view = (name) => {
    const t = own(FINISH[name] ?? 'plates');
    const [u, v] = swatchUV(name);
    return { position: t.position, normal: t.normal, ends: t.ends, uv: { push: (...rest) => { for (let i = 0; i < rest.length; i += 2) t.uv.push(u, v); } } };
  };
  return {
    of: (name) => (name in SWATCH ? (views[name] ??= view(name)) : own(name)),
    lay: (parent, m) => Object.entries(into).forEach(([name, b]) => mesh(parent, b, m[name])),
  };
}

///////////////
// Painters
///////////////

// Words set in a box `wide` px across, shrunk until they fit.
function words(pen, text, x, y, wide, size, color, o = {}) {
  let px = Math.round(size);
  const set = () => {
    pen.font = `${o.weight ?? 700} ${px}px ${o.face ?? STENCIL}`;
  };
  set();
  while (px > 6 && pen.measureText(text).width > wide) {
    px -= 1;
    set();
  }
  pen.fillStyle = color;
  pen.textAlign = o.align ?? 'center';
  pen.textBaseline = 'middle';
  pen.fillText(text, x, y);
}

// One metre of the quarters' wall lining: white panels half a metre wide, their seams and
// fasteners, and the blue fastener patches the crew stick things to (frames 37 and 38).
function lining(pen, w, h) {
  pen.fillStyle = '#DCDFDB';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#E6E8E4';
  pen.fillRect(4, 4, w / 2 - 8, h - 8);
  pen.strokeStyle = '#B4B9B6';
  pen.lineWidth = 2;
  for (const x of [1, w / 2]) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(0, h / 2);
  pen.lineTo(w, h / 2);
  pen.stroke();
  pen.fillStyle = '#9DA3A1';
  for (let i = 0; i < 8; i += 1) {
    for (const x of [6, w / 2 + 6]) pen.fillRect(x, (i + 0.5) * (h / 8), 3, 3);
  }
  pen.fillStyle = TONE.velcro;
  for (let i = 0; i < 4; i += 1) {
    const x = (0.08 + 0.8 * hash(i + 21)) * w;
    const y = (0.08 + 0.8 * hash(i + 37)) * h;
    pen.fillRect(x, y, w * 0.07, h * 0.045);
  }
  pen.fillStyle = 'rgba(120, 128, 126, 0.12)';
  pen.fillRect(w * 0.6, h * 0.62, w * 0.3, h * 0.2);
}

// One metre of the lining overhead: square panels half a metre across, silver-beige, with white
// grommet tabs along their seams (frame 37).
function ceiling(pen, w, h) {
  pen.fillStyle = '#CFCBC0';
  pen.fillRect(0, 0, w, h);
  for (const [x, y] of [[0, 0], [w / 2, 0], [0, h / 2], [w / 2, h / 2]]) {
    const shade = pen.createLinearGradient ? pen.createLinearGradient(x, y, x + w / 2, y + h / 2) : null;
    if (shade) {
      shade.addColorStop(0, '#D9D5CB');
      shade.addColorStop(1, '#C3BFB4');
      pen.fillStyle = shade;
    } else pen.fillStyle = '#CFCBC0';
    pen.fillRect(x + 2, y + 2, w / 2 - 4, h / 2 - 4);
  }
  pen.strokeStyle = '#9E9A90';
  pen.lineWidth = 3;
  pen.strokeRect(1, 1, w - 2, h - 2);
  pen.beginPath();
  pen.moveTo(w / 2, 0);
  pen.lineTo(w / 2, h);
  pen.moveTo(0, h / 2);
  pen.lineTo(w, h / 2);
  pen.stroke();
  for (const [x, y] of [[0.25, 0.02], [0.75, 0.48], [0.02, 0.27], [0.52, 0.77], [0.25, 0.52], [0.98, 0.73]]) {
    pen.fillStyle = '#F4F3EF';
    pen.fillRect(x * w - 7, y * h - 5, 14, 10);
    pen.fillStyle = '#8D8A82';
    pen.beginPath();
    pen.arc(x * w, y * h, 2.2, 0, TAU);
    pen.fill();
  }
}

// One metre of the bunk's quilted back: black upholstery stitched in diamonds with a button at
// each crossing.
function darkQuilt(pen, w, h) {
  pen.fillStyle = '#2C3034';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#17191C';
  pen.lineWidth = 2;
  for (let k = -w; k <= w * 2; k += w / 5) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
  pen.fillStyle = '#41474D';
  for (let x = 0; x < 5; x += 1) for (let y = 0; y < 5; y += 1) pen.fillRect(((x + 0.5) * w) / 5 - 2, ((y + 0.5) * h) / 5 - 2, 4, 4);
}

// A pressure hatch's face (frame 39): white, its edge, the yellow arc of latch markings round the
// wheel, the opening placard, a striped emergency placard, fastener patches and its number. Drawn
// for a leaf 2a wide and 2(a + h) tall, the wheel at `wheel` and the viewport at `port` metres over
// its middle.
function hatchFace(pen, w, h) {
  const tall = 2 * (LEAF.a + LEAF.h);
  const px = w / (2 * LEAF.a);
  const yAt = (y) => h * (0.5 - y / tall);
  pen.fillStyle = TONE.hatch;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#B9BEBB';
  pen.lineWidth = 5;
  pen.beginPath();
  pen.arc(w / 2, yAt(LEAF.h), w / 2 - 6, Math.PI, TAU);
  pen.lineTo(w - 6, yAt(-LEAF.h));
  pen.arc(w / 2, yAt(-LEAF.h), w / 2 - 6, 0, Math.PI);
  pen.closePath();
  pen.stroke();
  // The latch arc round the wheel, with its arrow and words.
  const [wx, wy] = [w / 2, yAt(0.1)];
  pen.strokeStyle = TONE.hatchRing;
  pen.lineWidth = 9;
  pen.beginPath();
  pen.arc(wx, wy, 0.21 * px, Math.PI * 1.08, Math.PI * 1.92);
  pen.stroke();
  pen.fillStyle = TONE.hatchRing;
  pen.beginPath();
  pen.moveTo(wx + 0.21 * px * Math.cos(Math.PI * 1.92) + 10, wy + 0.21 * px * Math.sin(Math.PI * 1.92));
  pen.lineTo(wx + 0.21 * px * Math.cos(Math.PI * 1.92) - 10, wy + 0.21 * px * Math.sin(Math.PI * 1.92) - 8);
  pen.lineTo(wx + 0.21 * px * Math.cos(Math.PI * 1.92) - 4, wy + 0.21 * px * Math.sin(Math.PI * 1.92) + 12);
  pen.closePath();
  pen.fill();
  words(pen, 'LATCHED', wx - 0.2 * px, wy - 0.27 * px, 0.2 * px, 13, '#1C1F21');
  words(pen, 'UNLATCHED', wx + 0.2 * px, wy - 0.27 * px, 0.22 * px, 13, '#1C1F21');
  // The opening placard.
  const [bx, by, bw, bh] = [w * 0.08, yAt(0.48), w * 0.34, 0.17 * px];
  pen.fillStyle = '#FAFAF7';
  pen.fillRect(bx, by, bw, bh);
  pen.strokeStyle = '#1C1F21';
  pen.lineWidth = 2;
  pen.strokeRect(bx, by, bw, bh);
  words(pen, 'HATCH OPENING', bx + bw / 2, by + bh * 0.16, bw * 0.9, 12, '#1C1F21');
  ['1 EQUALIZE', '2 UNLOCK', '3 TURN WHEEL', '4 SWING OPEN'].forEach((line, i) => words(pen, line, bx + bw * 0.06, by + bh * (0.36 + i * 0.17), bw * 0.88, 10, '#30363A', { align: 'left', weight: 600, face: FACE }));
  // The emergency placard, red and white stripes round it.
  const [ex, ey, ew, eh] = [w * 0.58, yAt(-0.25), w * 0.32, 0.12 * px];
  pen.fillStyle = '#C8261C';
  pen.fillRect(ex, ey, ew, eh);
  pen.fillStyle = '#FAFAF7';
  pen.fillRect(ex + 5, ey + 5, ew - 10, eh - 10);
  words(pen, 'EMERGENCY', ex + ew / 2, ey + eh * 0.35, ew * 0.8, 12, '#C8261C');
  words(pen, 'PULL PIN, PUSH', ex + ew / 2, ey + eh * 0.68, ew * 0.8, 10, '#30363A', { face: FACE });
  // Fastener patches, the hatch's number, the viewport's ring.
  pen.fillStyle = TONE.velcro;
  pen.fillRect(w * 0.16, yAt(-0.42), w * 0.12, w * 0.1);
  pen.fillRect(w * 0.7, yAt(0.75), w * 0.1, w * 0.1);
  words(pen, 'MT-18  PRESSURE HATCH', w / 2, yAt(-0.6), w * 0.8, 13, '#40464A');
  words(pen, 'KEEP CLEAR OF SEAL', w / 2, yAt(-0.68), w * 0.6, 10, '#40464A', { face: FACE });
  pen.strokeStyle = '#A9AFAD';
  pen.lineWidth = 6;
  pen.beginPath();
  pen.arc(w / 2, yAt(0.62), 0.1 * px, 0, TAU);
  pen.stroke();
}

///////////////
// The plate atlas
///////////////

// Every lettered plate of these rooms on one canvas, so they all draw as one: each rect is
// [x, y, w, h] in px of a 1024 x 1024 canvas, and its painter.
const LOCKERS = [
  'FRESH FOOD', 'MEALS 1-4', 'MEALS 5-8', 'SNACKS', 'DRINKS', 'FILTERS', 'MED KIT', 'CLOTHING', 'LINENS', 'HYGIENE',
  'TOOLS', 'FUSES', 'CHARTS', 'MANIFESTS', 'TORCHES', 'BATTERIES', 'CABLES', 'SEALANT', 'GLOVES', 'PERSONAL',
];
// A locker door: lockerFace, its code on a black tag and what is in it on its label.
const lockerDoor = (i) => (pen, w, h) => {
  lockerFace(pen, w, h);
  pen.fillStyle = '#1E2224';
  pen.fillRect(w * 0.06, h * 0.06, w * 0.34, h * 0.11);
  const row = Math.floor(i / LK.cols);
  words(pen, `MT${14 + row}${'ABCD'[i % LK.cols]}`, w * 0.23, h * 0.115, w * 0.3, h * 0.08, '#F2F4F2');
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(w * 0.18, h * 0.41, w * 0.64, h * 0.16);
  pen.strokeStyle = '#9AA2A4';
  pen.lineWidth = 1;
  pen.strokeRect(w * 0.18, h * 0.41, w * 0.64, h * 0.16);
  words(pen, LOCKERS[i], w * 0.5, h * 0.49, w * 0.58, h * 0.085, '#2A2F33');
};

// The dispenser's face: its name, the readout, three buttons' legends and the dark bay the
// nozzle fills a cup in. BUTTONS are where its lit buttons sit, as shares of its width and height.
const BUTTONS = { y: 0.6, x: [0.22, 0.5, 0.78], words: ['HOT', 'AMB', 'CHILL'] };
function dispenser(pen, w, h) {
  pen.fillStyle = '#E3E6E4';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#A3AAAC';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  words(pen, 'POTABLE WATER', w / 2, h * 0.07, w * 0.86, h * 0.05, '#1F4E8C');
  pen.fillStyle = '#16201C';
  pen.fillRect(w * 0.16, h * 0.13, w * 0.68, h * 0.11);
  words(pen, '120 ML', w / 2, h * 0.185, w * 0.6, h * 0.07, '#7CFFB2', { face: FACE });
  BUTTONS.x.forEach((x, i) => words(pen, BUTTONS.words[i], w * x, h * (1 - BUTTONS.y + 0.075), w * 0.26, h * 0.035, '#30363A'));
  words(pen, 'PRESS TO FILL', w / 2, h * 0.5, w * 0.8, h * 0.035, '#5A6266', { face: FACE });
  pen.fillStyle = '#25292C';
  pen.fillRect(w * 0.12, h * 0.72, w * 0.76, h * 0.26);
  pen.fillStyle = '#3A4045';
  for (let i = 0; i < 6; i += 1) pen.fillRect(w * 0.16, h * (0.74 + i * 0.04), w * 0.68, 2);
}

// The oven's face: a steel frame, a door with its window (lit when it heats), its name and the
// temperature readout. WINDOW is the window's rect as shares of the face.
const WINDOW = { x: [0.12, 0.88], y: [0.3, 0.68] };
function ovenFace(pen, w, h) {
  pen.fillStyle = '#A7AFB3';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C4CACD';
  pen.fillRect(w * 0.05, h * 0.2, w * 0.9, h * 0.75);
  pen.strokeStyle = '#7C8488';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.05, h * 0.2, w * 0.9, h * 0.75);
  pen.fillStyle = '#1C2023';
  pen.fillRect(w * WINDOW.x[0], h * WINDOW.y[0], w * (WINDOW.x[1] - WINDOW.x[0]), h * (WINDOW.y[1] - WINDOW.y[0]));
  words(pen, 'FOOD WARMER', w * 0.34, h * 0.1, w * 0.56, h * 0.07, '#22282C');
  pen.fillStyle = '#16201C';
  pen.fillRect(w * 0.66, h * 0.04, w * 0.28, h * 0.11);
  words(pen, '82 C', w * 0.8, h * 0.095, w * 0.24, h * 0.07, '#FFB22E', { face: FACE });
  words(pen, 'HOT SURFACE', w / 2, h * 0.8, w * 0.7, h * 0.05, '#C8261C');
  words(pen, 'LATCH BEFORE FLIGHT', w / 2, h * 0.88, w * 0.8, h * 0.04, '#40464A', { face: FACE });
}

// The pressure gauge's dial: 0 to 16 psi round 270 degrees, the red band past 15.
function dial(pen, w, h) {
  const [cx, cy, r] = [w / 2, h / 2, w * 0.47];
  pen.fillStyle = '#F4F4EF';
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  const at = (psi) => -Math.PI / 2 + ((-135 + (270 * psi) / PSI.most) * Math.PI) / 180;
  pen.strokeStyle = '#C8261C';
  pen.lineWidth = 6;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.82, at(15), at(16));
  pen.stroke();
  pen.strokeStyle = '#1C1F21';
  for (let psi = 0; psi <= PSI.most; psi += 1) {
    const a = at(psi);
    const long = psi % 4 === 0;
    pen.lineWidth = long ? 3 : 1.5;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * (long ? 0.7 : 0.78), cy + Math.sin(a) * r * (long ? 0.7 : 0.78));
    pen.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
    pen.stroke();
    if (long) words(pen, String(psi), cx + Math.cos(a) * r * 0.52, cy + Math.sin(a) * r * 0.52, r * 0.3, r * 0.2, '#1C1F21', { face: FACE });
  }
  words(pen, 'PSI', cx, cy + r * 0.42, r * 0.5, r * 0.18, '#40464A');
}

// The airlock's panel: its name, the gauge's legend, the status lamp's legend and what each
// colour says, and the order to equalize. The gauge and the lamp sit at PANEL.gauge and PANEL.lamp.
function airlockPanel(pen, w, h) {
  pen.fillStyle = '#3A4147';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5E676E';
  pen.lineWidth = 3;
  pen.strokeRect(2, 2, w - 4, h - 4);
  words(pen, 'AIRLOCK', w / 2, h * 0.05, w * 0.84, h * 0.04, '#EEF2F4');
  words(pen, 'CABIN PRESS', w / 2, h * (1 - PANEL.gauge - 0.15), w * 0.84, h * 0.028, '#EEF2F4');
  words(pen, 'STATUS', w / 2, h * (1 - PANEL.lamp - 0.07), w * 0.84, h * 0.03, '#EEF2F4');
  words(pen, 'GRN  PRESS OK', w / 2, h * (1 - PANEL.lamp + 0.07), w * 0.86, h * 0.024, '#5BFF8E', { face: FACE });
  words(pen, 'AMB  IN FLIGHT', w / 2, h * (1 - PANEL.lamp + 0.105), w * 0.86, h * 0.024, '#FFB22E', { face: FACE });
  words(pen, 'RED  CALL', w / 2, h * (1 - PANEL.lamp + 0.14), w * 0.86, h * 0.024, '#FF6B5A', { face: FACE });
  pen.fillStyle = '#E8C21E';
  pen.fillRect(w * 0.1, h * 0.92, w * 0.8, h * 0.05);
  words(pen, 'EQUALIZE FIRST', w / 2, h * 0.945, w * 0.76, h * 0.03, '#141414');
}

// A suit locker's tall door: white, its name, a vent grille and fastener patches.
const suitDoor = (n) => (pen, w, h) => {
  pen.fillStyle = TONE.locker;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = TONE.lockerEdge;
  pen.lineWidth = 4;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.fillStyle = '#1E2224';
  pen.fillRect(w * 0.12, h * 0.05, w * 0.76, h * 0.05);
  words(pen, `EVA SUIT ${n}`, w / 2, h * 0.075, w * 0.7, h * 0.035, '#F2F4F2');
  words(pen, 'LIFE SUPPORT', w / 2, h * 0.14, w * 0.8, h * 0.025, '#30363A', { face: FACE });
  pen.fillStyle = '#9AA2A4';
  for (let i = 0; i < 8; i += 1) pen.fillRect(w * 0.2, h * (0.8 + i * 0.018), w * 0.6, 3);
  pen.fillStyle = TONE.velcro;
  pen.fillRect(w * 0.14, h * 0.4, w * 0.2, w * 0.14);
  pen.fillRect(w * 0.66, h * 0.55, w * 0.2, w * 0.14);
};

// A strip of words on a plate: dark on white, or the given colours.
const strip = (text, o = {}) => (pen, w, h) => {
  pen.fillStyle = o.back ?? '#F2F3F0';
  pen.fillRect(0, 0, w, h);
  if (o.edge) {
    pen.strokeStyle = o.edge;
    pen.lineWidth = 3;
    pen.strokeRect(1.5, 1.5, w - 3, h - 3);
  }
  words(pen, text, w / 2, h / 2, w * 0.92, h * 0.62, o.color ?? '#22282C');
};

// A checklist card: a title bar, then lines each with a tick box and a few words.
const card = (title, lines) => (pen, w, h) => {
  pen.fillStyle = '#F4F1E6';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8C8F8A';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
  pen.fillStyle = '#1E2224';
  pen.fillRect(4, 4, w - 8, h * 0.14);
  words(pen, title, w / 2, h * 0.11, w * 0.84, h * 0.09, '#F2F4F2');
  lines.forEach((line, i) => {
    const y = h * (0.26 + i * 0.125);
    pen.strokeStyle = '#30363A';
    pen.lineWidth = 1.5;
    pen.strokeRect(w * 0.07, y - h * 0.03, h * 0.06, h * 0.06);
    words(pen, line, w * 0.62, y, w * 0.6, h * 0.075, '#2A2F33', { face: FACE, weight: 600 });
  });
};

// A first aid box lid: white with a red cross and its word.
function medBox(pen, w, h) {
  pen.fillStyle = '#F2F3F0';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C8261C';
  pen.fillRect(w * 0.4, h * 0.14, w * 0.2, h * 0.52);
  pen.fillRect(w * 0.18, h * 0.3, w * 0.64, h * 0.2);
  words(pen, 'FIRST AID', w / 2, h * 0.82, w * 0.8, h * 0.14, '#22282C');
}

// A small mirror's glass: pale, with two glare streaks.
function glass(pen, w, h) {
  const fill = pen.createLinearGradient ? pen.createLinearGradient(0, 0, w, h) : null;
  fill?.addColorStop(0, '#DCE7EC');
  fill?.addColorStop(1, '#9FB3BC');
  pen.fillStyle = fill ?? '#C4D2D8';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255,255,255,0.6)';
  pen.beginPath();
  pen.moveTo(w * 0.15, h);
  pen.lineTo(w * 0.35, h);
  pen.lineTo(w * 0.9, 0);
  pen.lineTo(w * 0.7, 0);
  pen.fill();
}

const ATLAS = { w: 1024, h: 1024 };
const CELLS = {
  ...Object.fromEntries(LOCKERS.map((_, i) => [`locker${i}`, [(i % 8) * 128, Math.floor(i / 8) * 144, 128, 144, lockerDoor(i)]])),
  dispenser: [512, 288, 150, 320, dispenser],
  oven: [662, 288, 204, 300, ovenFace],
  dial: [866, 288, 128, 128, dial],
  suit1: [0, 432, 100, 360, suitDoor(1)],
  suit2: [100, 432, 100, 360, suitDoor(2)],
  panel: [200, 432, 100, 390, airlockPanel],
  galley: [300, 608, 360, 48, strip('GALLEY', { back: '#2A3036', color: '#EEF2F4' })],
  trays: [300, 656, 400, 32, strip('MEAL TRAYS  1-12  ROTATE STOCK')],
  helmets: [300, 688, 400, 32, strip('HELMETS  STOW VISOR DOWN  STRAP IN')],
  step: [300, 720, 400, 48, strip('WATCH YOUR STEP  FACE THE TREADS', { back: '#E8C21E', color: '#141414' })],
  equalize: [700, 608, 150, 40, strip('EQUALIZE', { edge: '#C8261C', color: '#C8261C' })],
  check: [300, 770, 128, 160, card('PRE-BURN', ['STRAP LOOSE GEAR', 'LOCKERS SHUT', 'TABLE UP', 'LAMP OFF', 'CURTAIN DRAWN', 'BELT ON'])],
  watch: [430, 770, 128, 160, card('WATCH BILL', ['0-6  HELM', '6-12  SLEEP', '12-18  CARGO', '18-24  GALLEY', 'LOG IN BOOK'])],
  med: [560, 770, 100, 100, medBox],
  glass: [670, 770, 100, 100, glass],
  emerg: [700, 692, 300, 40, strip('EMERGENCY  MASKS  AND  O2', { back: '#C8261C', color: '#F6F2EA' })],
  bunkrule: [700, 734, 300, 34, strip('BUNK  ONE SLEEPER  LAMP OFF IN BURN')],
  stow: [780, 812, 240, 40, strip('STOW  AND  STRAP  BEFORE  BURN', { back: '#E8C21E', color: '#141414' })],
  hatch: [700, 648, 300, 40, strip('AIRLOCK  PRESSURE HATCH', { back: '#2A3036', color: '#EEF2F4' })],
};
Object.entries(SWATCH).forEach(([name, o]) => {
  CELLS[`sw-${name}`] = [o.at[0] - 4, o.at[1] - 4, 8, 8, (pen, w, h) => {
    pen.fillStyle = o.color;
    pen.fillRect(0, 0, w, h);
  }];
});
const uvOf = ([x, y, w, h]) => [(x + 0.5) / ATLAS.w, 1 - (y + h - 0.5) / ATLAS.h, (x + w - 0.5) / ATLAS.w, 1 - (y + 0.5) / ATLAS.h];

function atlasTexture() {
  return canvasTex(ATLAS.w, ATLAS.h, (pen) => {
    pen.fillStyle = '#DDE0DD';
    pen.fillRect(0, 0, ATLAS.w, ATLAS.h);
    for (const [x, y, w, h, draw] of Object.values(CELLS)) {
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      draw(pen, w, h);
      pen.restore();
    }
  });
}

///////////////
// Materials
///////////////

// The finishes the kit does not give by itself: the ship's own wear, and the bunk's leather.
const HANDLED = { ship: 'manta', room: 'room', ahead: 0, scale: 1.4, grime: 0.2, chips: 0, relief: 0.15, spread: 0.15, dirt: '#24201B', contrast: 1.2 };
const HIDE = { set: 'leather', setScale: 0.35, setStrength: [0.8, 5, 2], mirror: 0.3 };

function surfaces() {
  const r = roomSurfaces();
  const plates = std('#FFFFFF', { rough: 0.7, metal: 0.05 });
  plates.map = atlasTexture();
  const face = std('#FFFFFF', { rough: 0.55, metal: 0.08 });
  face.map = canvasTex(256, 560, hatchFace);
  const fabric = std('#56626E', { rough: 0.95, metal: 0, side: THREE.DoubleSide });
  const finish = (rough, metal, how) => {
    const made = std('#FFFFFF', { rough, metal });
    made.map = plates.map;
    return wear(made, { ...HANDLED, ...how });
  };
  return {
    lit: r.lit,
    lining: painted(lining, [256, 256], { rough: 0.85, metal: 0.04, metre: true }),
    ceiling: painted(ceiling, [256, 256], { rough: 0.6, metal: 0.25, metre: true }),
    quilt: wear(painted(darkQuilt, [128, 128], { rough: 0.7, metal: 0, metre: true }), { ...HANDLED, ...HIDE }),
    deck: r.qdeck,
    steel: r.steel,
    face,
    plates,
    cloth: finish(0.95, 0, { set: 'canvas', setScale: 0.2, setStrength: [1.1, 2.4, 1] }),
    hide: finish(0.6, 0, HIDE),
    metal: finish(0.38, 0.65, { set: 'metal', setScale: 0.3, setStrength: [1.4, 1.8, 1.4], mirror: 0.6 }),
    gum: finish(0.8, 0, { set: 'suede', setScale: 0.15, setStrength: [0.2, 1, 0.6] }),
    gloss: finish(0.16, 0.45, { relief: 0, grime: 0.08, mirror: 1 }),
    fabric,
    stripes: r.stripes,
    buttons: r.lit('#CFE9F2'),
    warm: r.lit(LAMPS.cabin),
    cool: r.lit(LAMPS.airlock),
  };
}

///////////////
// The hatches
///////////////

// A pressure hatch's ring frame about its bulkhead's middle `zc`: the frame's face either side,
// standing proud of the bulkhead, its bore, its outer lip, a seal ring on each face, and the latch
// receivers round it.
function ringFrame(h, zc) {
  const inner = stadium(OPEN.a, OPEN.h, ARC);
  const outer = stadium(RIM, OPEN.h, ARC);
  const at = ([x, y], z) => [x, CY + y, z];
  const face = BULK / 2 + 0.02;
  const ease = 0.012;                               // its edges are rolled by this much
  const [lipIn, lipOut] = [stadium(OPEN.a + ease, OPEN.h, ARC), stadium(RIM - ease, OPEN.h, ARC)];
  const toAxis = (p) => inward(p, OPEN.h);
  const fromAxis = (p) => toAxis(p).map((v) => -v);
  const steel = h.of('steel');
  for (const s of [1, -1]) {
    const z = zc + s * face;
    const ahead = () => [0, 0, s];
    band(steel, at, [lipIn, z, ahead], [lipOut, z, ahead]);
    band(steel, at, [inner, z - s * ease, toAxis], [lipIn, z, ahead]);
    band(steel, at, [lipOut, z, ahead], [outer, z - s * ease, fromAxis]);
    band(steel, at, [outer, z - s * ease, fromAxis], [outer, zc + (s * BULK) / 2, fromAxis]);
    moulding(h.of('seal'), at, [OPEN.a + 0.022, OPEN.a + 0.058], OPEN.h, z, s, 0.008);
  }
  band(steel, at, [inner, zc - face + ease, toAxis], [inner, zc + face - ease, toAxis]);
  // Latch receivers round the frame, both faces.
  const [out, bore] = [stadium(RIM, OPEN.h, MARKS), stadium(OPEN.a, OPEN.h, MARKS)];
  const n = out.length;
  for (let k = 0; k < 8; k += 1) {
    const p = out[Math.round((k * (n - 1)) / 8 + n / 16) % n];
    const q = bore[Math.round((k * (n - 1)) / 8 + n / 16) % n];
    const c = [(p[0] + q[0]) / 2, CY + (p[1] + q[1]) / 2];
    for (const s of [1, -1]) cube(h.of('steel'), 0.05, 0.05, 0.025, c[0], c[1], zc + s * (face + 0.012));
  }
}

// A hatch leaf standing open on its hinge: the stadium plate, its painted face and plain back, its
// rim, and on its face a doubler ring, the hand wheel (a group of its own, so it turns), the
// viewport, eight latch dogs and the linkage between them, two grab handles and a small gauge.
// Built about its hinge, the leaf running toward `side` x from it; the face that shows is its -z.
function leaf(parent, m, side, dialUV) {
  const g = new THREE.Group();
  parent.add(g);
  const h = heaps();
  const cx = side * (LEAF.a + 0.03);
  const t = LEAF.t / 2;
  const tall = 2 * (LEAF.a + LEAF.h);
  const ease = 0.014;                               // its edge is rolled by this much
  const [ring, rim] = [stadium(LEAF.a - ease, LEAF.h, ARC), stadium(LEAF.a, LEAF.h, ARC)];
  const n = ring.length;
  const at = ([x, y], z) => [cx + x, y, z];
  const uvAt = ([x, y]) => [0.5 - x / (2 * LEAF.a), 0.5 + y / tall];
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    triUV(h.of('face'), [[cx, 0, -t], at(ring[i], -t), at(ring[j], -t)], [[0.5, 0.5], uvAt(ring[i]), uvAt(ring[j])], [0, 0, -1]);
    triUV(h.of('hatch'), [[cx, 0, t], at(ring[i], t), at(ring[j], t)], [[0.5, 0.5], [0, 0], [0, 0]], [0, 0, 1]);
  }
  const fromAxis = (p) => inward(p, LEAF.h).map((v) => -v);
  for (const s of [-1, 1]) band(h.of('hatch'), at, [ring, s * t, () => [0, 0, s]], [rim, s * (t - ease), fromAxis]);
  band(h.of('hatch'), at, [rim, ease - t, fromAxis], [rim, t - ease, fromAxis]);
  // The doubler ring round the face's edge.
  moulding(h.of('steel'), at, [LEAF.a - 0.052, LEAF.a - 0.018], LEAF.h, -t, -1, 0.008);
  // Latch dogs round the rim and the linkage that throws them together.
  const path = stadium(LEAF.a - 0.08, LEAF.h, ARC);
  const marks = stadium(LEAF.a - 0.08, LEAF.h, MARKS);
  for (let k = 0; k < 8; k += 1) {
    const p = marks[Math.round((k * marks.length) / 8 + 4.75) % marks.length];
    const out = inward(p, LEAF.h).map((v) => -v);
    const c = [cx + p[0], p[1], -t - 0.022];
    block(h.of('steel'), c, [out, [-out[1], out[0], 0], [0, 0, 1]], [0.035, 0.026, 0.02]);
  }
  pipe(h.of('link'), path.map((p) => at(p, -t - 0.03)), 0.009, 8, true);
  // The viewport, its ring and dark glass.
  const vy = 0.62;
  copyInto(h.of('steel'), new THREE.TorusGeometry(0.085, 0.014, 10, 40), [cx, vy, -t - 0.01]);
  disc(h.of('port'), [cx, vy, -t - 0.004], [-1, 0, 0], [0, 1, 0], 0.076, [0, 0, 1, 1], 40);
  // A small gauge beside the viewport, as frame 39 has.
  const gx = cx + 0.24;
  rod(h.of('grey'), [gx, vy, -t], [gx, vy, -t - 0.03], 0.048, 24);
  disc(h.of('plates'), [gx, vy, -t - 0.031], [-1, 0, 0], [0, 1, 0], 0.042, dialUV, 24);
  copyInto(h.of('grey'), new THREE.TorusGeometry(0.044, 0.005, 8, 24), [gx, vy, -t - 0.03]);
  // Two grab handles, bent out from the face, either side of the wheel.
  for (const s of [-1, 1]) {
    const x = cx + s * 0.27;
    const lift = -t - 0.07;
    pipe(h.of('steel'), bent([[x, -0.28, -t], [x, -0.28, lift], [x, 0.5, lift], [x, 0.5, -t]], 0.045), 0.015, 10);
  }
  // The hinge's knuckles.
  for (const y of [-0.6, 0.6]) rod(h.of('steel'), [0, y - 0.1, 0], [0, y + 0.1, 0], 0.028, 18, true);
  h.lay(g, m);
  // The wheel: a rim on three spokes and a hub, with a spinner knob, turning about its hub.
  const wheel = new THREE.Group();
  wheel.position.set(cx, 0.1, -t - 0.075);
  g.add(wheel);
  const w = heaps();
  const R = 0.15;
  copyInto(w.of('rubber'), new THREE.TorusGeometry(R, 0.014, 10, 40), [0, 0, 0]);
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + Math.PI / 2;
    bar(w.of('steel'), [0.03 * Math.cos(a), 0.03 * Math.sin(a), 0.02], [R * Math.cos(a), R * Math.sin(a), 0], 0.022, 0.016, [0, 0, -1]);
  }
  rod(w.of('steel'), [0, 0, 0.075], [0, 0, -0.015], 0.036, 20, true);
  rod(w.of('red'), [R, 0, 0], [R, 0, -0.06], 0.013, 12, true);
  w.lay(wheel, m);
  return { group: g, wheel };
}

///////////////
// The companion
///////////////

// Four open treads with striped nosings on the slope, two stringers, a handrail each side on three
// posts with a newel at the foot, the trunk's walls and lining up under the hump, the closing faces
// at its head and over its foot, and what is stowed under it.
function companion(h) {
  const [z0, z1] = COMPANION.z;
  const up = unit([0, z1 - z0, -(WELL - DECK)]);
  for (let k = 1; k <= COMPANION.treads; k += 1) {
    const y = DECK + RISE * k;
    const z = z0 + ((y - DECK) / (WELL - DECK)) * (z1 - z0);
    soft(h.of('steel'), [0.72, 0.035, 0.32], [0, y - 0.0175, z], 0.009);   // each tread laps the next by 2 cm
    cube(h.of('stripes'), 0.7, 0.008, 0.045, 0, y + 0.004, z - 0.095);
    for (const dz of [-0.03, 0.03, 0.09]) cube(h.of('rubber'), 0.66, 0.006, 0.018, 0, y + 0.003, z + dz);
  }
  // The plate on the stringers under the treads, set down below their backs so the feet stand on
  // the treads themselves.
  quad(h.of('steel'), [[-0.36, DECK - 0.17, z0], [0.36, DECK - 0.17, z0], [0.36, WELL - 0.19, z1], [-0.36, WELL - 0.19, z1]], [0, 1, 0]);
  // The landing at the head: a plate at the well's level over the last stretch before the hatch's rim.
  soft(h.of('steel'), [0.72, 0.035, 0.22], [0, WELL - 0.0175, z1 - 0.05], 0.009);   // back over where the top tread ends
  const line = (x, z, lift = 0) => [x, slopeY(z) + lift, z];
  for (const s of [-1, 1]) {
    const x = s * 0.39;
    bar(h.of('frameDark'), line(x, z0 - 0.06, -0.04), line(x, z1 + 0.0, -0.04), 0.04, 0.26, up);
    // The handrail, 0.9 m over the slope, its posts, its newel at the foot and its grab at the head.
    const rx = s * 0.43;
    const rail = [[rx, DECK + 0.8, z0 - 0.12], [rx, DECK + 0.95, z0 - 0.12], line(rx, z0 + 0.08, 0.9), line(rx, z1 - 0.1, 0.9), [rx, WELL + 1.05, z1 - 0.06]];
    pipe(h.of('steel'), bent(rail, 0.07), 0.019, 12);
    rod(h.of('steel'), [rx, DECK, z0 - 0.12], [rx, DECK + 0.85, z0 - 0.12], 0.024, 12);
    for (const z of [z0 + 0.35, (z0 + z1) / 2 + 0.1, z1 - 0.25]) rod(h.of('steel'), line(s * 0.4, z, 0.08), line(rx, z, 0.9), 0.012, 5);
    // The trunk's wall each side: moulded panels, plain in the strip where the roof slopes.
    panels(h, 'lining', 0, -s, s * TRUNK, [FOOT, HEAD], [DECK, roofOver(FOOT)]);
    quad(h.of('grey'), [[s * (TRUNK + 0.02), TOP + 0.03, FOOT - 0.03], [s * (TRUNK + 0.02), TOP + 0.03, FOOT], [s * (TRUNK + 0.02), roofOver(FOOT), FOOT], [s * (TRUNK + 0.02), roofOver(FOOT), FOOT - 0.03]], [-s, 0, 0]);   // its backing, on round the corner
    for (let i = 0; i < 5; i += 1) {
      const [za, zb] = [FOOT + ((HEAD - FOOT) * i) / 5, FOOT + ((HEAD - FOOT) * (i + 1)) / 5];
      const x = s * TRUNK;
      quad(h.of('lining'), [[x, roofOver(FOOT), za], [x, roofOver(FOOT), zb], [x, roofOver(zb), zb], [x, roofOver(za), za]], [-s, 0, 0]);
    }
    // The faces seen from the cockpit's bay either side of the hatch, set just aft of its edge.
    const edge = 0.82;
    const top = (x) => skinTop(x, HEAD) - 0.05;
    quad(h.of('lining'), [[s * TRUNK, WELL, HEAD], [s * edge, WELL, HEAD], [s * edge, top(edge), HEAD], [s * TRUNK, top(TRUNK), HEAD]], [0, 0, 1]);
  }
  // The trunk's lining overhead, under the hump.
  for (let i = 0; i < 5; i += 1) {
    const [za, zb] = [FOOT + ((HEAD - FOOT) * i) / 5, FOOT + ((HEAD - FOOT) * (i + 1)) / 5];
    quad(h.of('ceiling'), [[-TRUNK, roofOver(za), za], [TRUNK, roofOver(za), za], [TRUNK, roofOver(zb), zb], [-TRUNK, roofOver(zb), zb]], [0, -1, 0]);
  }
  // Under the head of the stair, the closing face, and over its foot the step up of the lining.
  quad(h.of('lining'), [[-TRUNK, DECK, HEAD], [TRUNK, DECK, HEAD], [TRUNK, WELL, HEAD], [-TRUNK, WELL, HEAD]], [0, 0, -1]);
  panels(h, 'lining', 2, 1, FOOT, [-TRUNK, TRUNK], [TOP, roofOver(FOOT)], [0.03, 0]);
  quad(h.of('deck'), [[-TRUNK, DECK, FOOT], [TRUNK, DECK, FOOT], [TRUNK, DECK, HEAD], [-TRUNK, DECK, HEAD]], [0, 1, 0]);
  // Stowed under it: a kit bag and a water can.
  sack(h.of('olive'), [-0.34, 0.02], [DECK, DECK + 0.24], [2.42, 2.86]);
  soft(h.of('blue'), [0.18, 0.38, 0.3], [0.2, DECK + 0.19, 2.72], 0.035, '-y', 2);
  pipe(h.of('dark'), bent([[0.2, DECK + 0.36, 2.64], [0.2, DECK + 0.4, 2.64], [0.2, DECK + 0.4, 2.8], [0.2, DECK + 0.36, 2.8]], 0.03), 0.014, 10);
  // The warning on the port wall of the trunk, at the head of the stair.
  plate(h.of('plates'), [TRUNK - 0.004, slopeY(2.5) + 1.55, 2.5], ...FACES['-x'], 0.56, 0.067, uvOf(CELLS.step));
}

///////////////
// The quarters
///////////////

// The deck, the walls, the lining with the light well cut in it, the lit strip, the aft bulkhead
// round the inner hatch, the forward bulkhead either side of the companion.
function shellOfQuarters(parent, h, m) {
  const [x0, x1] = QUARTERS.x;
  const [z0, z1] = QUARTERS.z;
  quad(h.of('deck'), [[x0, DECK, z0], [x1, DECK, z0], [x1, DECK, z1], [x0, DECK, z1]], [0, 1, 0]);
  for (const [xa, xb, za, zb] of [[x0, x1, z0, HOLE.z[0]], [x0, x1, HOLE.z[1], z1], [HOLE.x[1], x1, HOLE.z[0], HOLE.z[1]]]) {
    panels(h, 'ceiling', 1, -1, TOP, [xa, xb], [za, zb], [0, 0]);
  }
  // The lit strip down the middle of the lining, in a steel bezel.
  soft(h.of('warm'), [0.1, 0.012, 1.7], [0.15, TOP - 0.006, 0.35], 0.005);
  for (const s of [-1, 1]) cube(h.of('steel'), 0.02, 0.025, 1.74, 0.15 + s * 0.06, TOP - 0.0125, 0.35);
  // The walls: starboard behind the bunk (stopping short of the pocket the inner leaf stands in),
  // port behind the lockers and galley, the forward bulkhead either side of the companion.
  panels(h, 'lining', 0, 1, x0, [z0 + 0.09, z1], [DECK, TOP]);
  quad(h.of('lining'), [[x1, DECK, z0], [x1, DECK, z1], [x1, TOP, z1], [x1, TOP, z0]], [-1, 0, 0]);
  for (const across of [[x0, -TRUNK], [TRUNK, x1]]) panels(h, 'lining', 2, -1, z1, across, [DECK, TOP]);
  // The pocket: its back and its forward side, dark.
  quad(h.of('dark'), [[POCKET, DECK, z0], [POCKET, DECK, z0 + 0.1], [POCKET, 3.05, z0 + 0.1], [POCKET, 3.05, z0]], [1, 0, 0]);
  quad(h.of('dark'), [[POCKET, DECK, z0 + 0.1], [x0, DECK, z0 + 0.1], [x0, 3.05, z0 + 0.1], [POCKET, 3.05, z0 + 0.1]], [0, 0, -1]);
  quad(h.of('lining'), [[POCKET, 3.05, z0], [x0, 3.05, z0], [x0, 3.05, z0 + 0.1], [POCKET, 3.05, z0 + 0.1]], [0, -1, 0]);
  // The wall on over the pocket's head, a moulded panel as its neighbours are, and a round steel edging
  // up the pocket's mouth and across its head.
  quad(h.of('grey'), [[x0 - 0.02, 3.05, z0], [x0 - 0.02, 3.05, z0 + 0.1], [x0 - 0.02, TOP + 0.03, z0 + 0.1], [x0 - 0.02, TOP + 0.03, z0]], [1, 0, 0]);
  soft(h.of('lining'), [0.024, TOP - 3.055, 0.085], [x0 - 0.012, (TOP + 3.055) / 2, z0 + 0.0425], 0.011, '-x', 1, true);
  rod(h.of('steel'), [x0, DECK, z0 + 0.1], [x0, 3.05, z0 + 0.1], 0.011, 10);
  rod(h.of('steel'), [x0, 3.05, z0 + 0.1], [x0, 3.05, z0], 0.011, 10);
  // The aft bulkhead, the inner hatch's frame cut through it.
  bulkhead(parent, m.lining, [POCKET, x1], [DECK - 0.15, TOP], z0);
  // The extinguisher on its bracket by the companion's foot, port side.
  const bottle = [0.72, DECK + 0.32, z1 - 0.08];
  turned(h.of('red'), [[0.05, 0], [0.058, 0.008], [0.06, 0.02], [0.06, 0.4], [0.055, 0.425], [0.04, 0.447], [0.024, 0.46]], bottle);
  turned(h.of('steel'), [[0.024, 0.455], [0.024, 0.5], [0.016, 0.505], [0.016, 0.54], [0, 0.54]], bottle, 14);
  pipe(h.of('rubber'), bent([[0.72, DECK + 0.84, z1 - 0.08], [0.65, DECK + 0.84, z1 - 0.08], [0.645, DECK + 0.6, z1 - 0.08]], 0.03), 0.008);
  soft(h.of('red'), [0.024, 0.014, 0.1], [0.72, DECK + 0.865, z1 - 0.1], 0.005);
  for (const y of [0.405, 0.68]) clampBand(h.of('steel'), [bottle[0], DECK + y, bottle[2]], 0.06, 0.08, 0.034);
}

// The bunk's window: a well up through the lining to the pane in the hump's flank, its sides
// lined, a rubber seal round the pane, three bars across the well's mouth, and the pane itself,
// glazed so the hangar or space shows through it.
function window_(parent, h, m) {
  const y = (x, z) => skinTop(x, z) - 0.035;
  const rows = [0, 1, 2].map((i) => {
    const z = PANE.z[0] + ((PANE.z[1] - PANE.z[0]) * i) / 2;
    return [0, 1, 2].map((j) => {
      const x = PANE.x[0] + ((PANE.x[1] - PANE.x[0]) * j) / 2;
      return [x, y(x, z), z];
    });
  });
  const glass = bin();
  sheet(glass, rows, (mid) => [mid[0] - 0.5, mid[1] + 1, mid[2]]);
  const pane = mesh(parent, glass, basic('#9FC9C0', { opacity: 0.12, side: THREE.DoubleSide, fog: false }), 'quarters-window');
  pane.userData.outside = 'window';
  const corner = (x, z) => [x, y(x, z), z];
  const mouth = [[HOLE.x[0], TOP, HOLE.z[0]], [HOLE.x[1], TOP, HOLE.z[0]], [HOLE.x[1], TOP, HOLE.z[1]], [HOLE.x[0], TOP, HOLE.z[1]]];
  const lip = [corner(PANE.x[0], PANE.z[0]), corner(PANE.x[1], PANE.z[0]), corner(PANE.x[1], PANE.z[1]), corner(PANE.x[0], PANE.z[1])];
  const axis = [(HOLE.x[0] + HOLE.x[1]) / 2, TOP + 0.2, (HOLE.z[0] + HOLE.z[1]) / 2];
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    const mid = [0, 1, 2].map((k) => (mouth[i][k] + mouth[j][k] + lip[i][k] + lip[j][k]) / 4);
    quad(h.of('lining'), [mouth[i], mouth[j], lip[j], lip[i]], unit(sub(axis, mid)));
    bar(h.of('rubber'), lip[i], lip[j], 0.03, 0.02, unit([0.5, -1, 0]));
  }
  for (const z of [0.45, 0.6, 0.75]) rod(h.of('frameDark'), [HOLE.x[0], TOP - 0.03, z], [HOLE.x[1], TOP - 0.03, z], 0.011, 8);
  bar(h.of('frameDark'), [HOLE.x[1], TOP - 0.03, HOLE.z[0]], [HOLE.x[1], TOP - 0.03, HOLE.z[1]], 0.03, 0.03);
}

// The bunk (frame 40): a dark frame with a rail along its front, two black upholstered pads, a
// pillow and a folded blanket, a quilted back with a rail over it, a headboard and a low footboard;
// under it two drawers at the head, a leg, a bag and a cardboard box; at its head a shelf with a
// cup and a book, a small mirror; the reading lamp on its arm; the curtain's rail and the curtain.
function bunk(parent, h, m, own) {
  const B = QUARTERS.bunk;
  const [x0, x1] = B.x;
  const [z0, z1] = B.z;
  const xm = (x0 + x1) / 2;
  const zm = (z0 + z1) / 2;
  const deck = B.top - 0.1;
  cube(h.of('frameDark'), x1 - x0, 0.06, z1 - z0, xm, deck - 0.03, zm);
  soft(h.of('frameDark'), [0.03, 0.14, z1 - z0], [x1 - 0.015, deck - 0.07, zm], 0.01);
  cube(h.of('frameDark'), 0.05, 0.05, z1 - z0 - 0.04, x0 + 0.025, deck + 0.025, zm);   // closes the joint between the pads and the back
  cushion(h.of('leather'), [x0 + 0.02, x1 - 0.02], [deck, B.top], [z0 + 0.02, 0.22], 0.028);
  cushion(h.of('leather'), [x0 + 0.02, x1 - 0.02], [deck, B.top], [0.24, z1 - 0.02], 0.028);
  sack(h.of('pillow'), [x0 + 0.07, x1 - 0.11], [B.top - 0.02, B.top + 0.09], [z1 - 0.3, z1 - 0.05], '-y', 3.2);
  for (const k of [0, 1, 2]) cushion(h.of('blanket'), [x0 + 0.05, x1 - 0.07 - k * 0.006], [B.top + k * 0.02 - 0.002, B.top + (k + 1) * 0.02], [z0 + 0.06, z0 + 0.42 - k * 0.008], 0.0095, 1);   // folded in three
  const pad = (z1 - z0 - 0.04) / 5;
  plate(h.of('dark'), [x0 + 0.006, B.top + 0.36, zm], ...FACES['+x'], z1 - z0 - 0.04, 0.92);   // dark behind the joints
  for (let k = 0; k < 5; k += 1) for (const row of [0, 1]) soft(h.of('quilt'), [0.04, 0.41, pad], [x0 + 0.02, B.top + 0.205 + row * 0.41, z0 + 0.02 + pad * (k + 0.5)], 0.02, '-x');
  cube(h.of('steel'), 0.05, 0.03, z1 - z0, x0 + 0.025, B.top + 0.835, zm);
  soft(h.of('frameDark'), [x1 - x0, 0.66, 0.03], [xm, deck + 0.27, z1 - 0.015], 0.011, '+z');
  soft(h.of('frameDark'), [x1 - x0, 0.26, 0.03], [xm, deck + 0.09, z0 + 0.015], 0.011);
  // Under it: the drawer unit at the head, the leg, the bag and the box (frame 40).
  cube(h.of('frameDark'), x1 - x0 - 0.04, deck - 0.06 - DECK, 0.62, xm, (DECK + deck - 0.06) / 2, z1 - 0.33);
  for (const z of [z1 - 0.48, z1 - 0.18]) {
    soft(h.of('drawer'), [0.02, 0.34, 0.28], [x1 + 0.005, (DECK + deck) / 2 - 0.02, z], 0.009, '-x');
    pull(h, [x1 + 0.015, deck - 0.12, z], 0.015);
  }
  cube(h.of('frameDark'), 0.04, deck - 0.06 - DECK, 0.04, x1 - 0.03, (DECK + deck - 0.06) / 2, 0.1);
  sack(h.of('olive'), [x0 + 0.1, x1 - 0.12], [DECK, DECK + 0.26], [-0.12, 0.42]);
  cube(h.of('cardboard'), 0.42, 0.34, 0.44, xm - 0.03, DECK + 0.17, z0 + 0.32);
  cube(h.of('tape'), 0.43, 0.006, 0.07, xm - 0.03, DECK + 0.343, z0 + 0.32);
  cube(h.of('tape'), 0.006, 0.34, 0.07, xm + 0.185, DECK + 0.17, z0 + 0.32);
  // The shelf, cup, book and mirror at the head, on the forward bulkhead.
  const fwd = QUARTERS.z[1];
  soft(h.of('frameDark'), [0.6, 0.025, 0.14], [xm, B.top + 0.13, fwd - 0.07], 0.012, '+z', 2);
  mug(h.of('cup'), [xm + 0.15, B.top + 0.142, fwd - 0.07], 0.035, 0.098);
  soft(h.of('book'), [0.17, 0.035, 0.12], [xm - 0.12, B.top + 0.16, fwd - 0.07], 0.006);
  soft(h.of('frameDark'), [0.3, 0.36, 0.02], [xm, B.top + 0.62, fwd - 0.01], 0.008, '+z');
  plate(h.of('mirror'), [xm, B.top + 0.62, fwd - 0.021], ...FACES['-z'], 0.26, 0.32);
  // The reading lamp: its base on the quilt rail, the arm, the shade and the lamp's face.
  const lampAt = [-1.0, B.top + 0.95, 0.95];
  cube(h.of('steel'), 0.03, 0.1, 0.07, x0 + 0.05, B.top + 0.9, 0.98);
  pipe(h.of('steel'), bent([[x0 + 0.06, B.top + 0.92, 0.98], [x0 + 0.09, B.top + 1.0, 0.975], [lampAt[0] - 0.02, lampAt[1] + 0.03, lampAt[2]]], 0.06), 0.009);
  copyInto(h.of('frameDark'), roundedBox(0.14, 0.07, 0.1, 0.018, 2).rotateZ(-0.337), [lampAt[0] + 0.03, lampAt[1] + 0.01, lampAt[2]]);
  const face = bin();
  plate(face, [lampAt[0] + 0.04, lampAt[1] - 0.03, lampAt[2]], [0, 0, 1], [-1, 0, 0], 0.09, 0.1);
  own.lamp = { lit: true, click: 0, face: mesh(parent, face, basic(LAMPS.reading, { fog: false }), 'quarters-lamp-face') };
  cube(h.of('red'), 0.012, 0.02, 0.02, x0 + 0.072, B.top + 0.86, 0.98);
  hitBox(parent, 'quarters-lamp', 0.24, 0.16, 0.2, lampAt[0], lampAt[1], lampAt[2]);
  // The curtain's rail under the lining, its brackets, and the curtain gathered at the head.
  rod(h.of('steel'), [x1 + 0.02, TOP - 0.06, z0 - 0.03], [x1 + 0.02, TOP - 0.06, z1 + 0.03], 0.012, 10, true);
  for (const z of [z0 - 0.02, z1 + 0.02]) cube(h.of('steel'), 0.02, 0.06, 0.02, x1 + 0.02, TOP - 0.03, z);
  const curtain = new THREE.Group();
  curtain.position.set(x1 + 0.02, 0, z1);
  parent.add(curtain);
  const cloth = bin();
  const long = z1 - z0;
  // The cloth hangs in soft folds, a wave with its own normals.
  const folds = 9;
  const steps = folds * 10;
  const wave = (i) => (i / steps) * folds * TAU;
  const hang = (i, y) => [-0.028 * Math.cos(wave(i)), y, (-long * i) / steps];
  const out = (i) => unit([1, 0, (0.028 * Math.sin(wave(i)) * folds * TAU) / long]);
  for (let i = 0; i < steps; i += 1) {
    quad(cloth, [hang(i, B.top + 0.08), hang(i + 1, B.top + 0.08), hang(i + 1, TOP - 0.08), hang(i, TOP - 0.08)], unit([1, 0, (out(i)[2] + out(i + 1)[2]) / 2]), undefined, [out(i), out(i + 1), out(i + 1), out(i)]);
  }
  mesh(curtain, cloth, m.fabric, 'quarters-curtain');
  own.curtain = { group: curtain, long, open: 0, target: false, click: 0 };
  drawCurtain(own);
  hitBox(parent, 'quarters-bunk', 0.6, 0.2, 1.2, xm, B.top + 0.05, zm - 0.1);
}
const drawCurtain = (own) => {
  const c = own.curtain;
  c.group.scale.z = (0.3 + (c.long - 0.3) * ease(c.open)) / c.long;
};

// The lockers on the port wall (frames 37 and 38): a grey carcase, a grid of white doors standing
// proud of it, each with its plate and its latch, and the one that opens on its hinge, a dark
// cavity behind it with two soft bags; two cables draped across the top.
// A moulded door on the port side, `w` along z and `t` tall, 2 cm thick, its outer face at x: its slab with
// a rounded edge, its picture and its paddle latch.
function lockerFront(h, i, x, y, z, w, t) {
  soft(h.of('white'), [0.02, t, w], [x + 0.01, y, z], 0.009, '+x');
  plate(h.of('plates'), [x - 0.0006, y, z], ...FACES['-x'], w - 0.024, t - 0.024, trim(uvOf(CELLS[`locker${i}`]), w, t, 0.012));
  const latch = [x - 0.001, y + t / 2 - 0.04, z];
  pill(h.of('frameDark'), latch, 0.018, 0.019, 0.002, 0.001);   // the dished plate behind it
  pill(h.of('steel'), latch, 0.0145, 0.0165, 0.012, 0.005);
}
// A round-ended paddle lying along z on the port side, facing -x from `at`: `a` its ends' radius, 2`h`
// its straight, `lift` how far it stands out, its rim rolled by `r`.
function pill(into, at, a, h, lift, r) {
  const n = 7;
  const place = ([p, q], out) => [at[0] - out, at[1] + p, at[2] + q];
  const way = (p) => { const [i, j] = inward(p, h); return [0, -i, -j]; };
  const [rim, top] = [stadium(a, h, n), stadium(a - r, h, n)];
  const front = () => [-1, 0, 0];
  for (const [p, up, one, q, high, other] of [[rim, 0, way, rim, lift - r, way], [rim, lift - r, way, top, lift, front]]) {
    if (p === q && high - up < 0.002) continue;
    for (let i = 0; i < p.length; i += 1) {
      const j = (i + 1) % p.length;
      const normals = [one(p[i]), one(p[j]), other(q[j]), other(q[i])];
      quad(into, [place(p[i], up), place(p[j], up), place(q[j], high), place(q[i], high)], unit([0, 1, 2].map((k) => normals.reduce((sum, m) => sum + m[k], 0))), undefined, normals);
    }
  }
  for (let i = 1; i < top.length - 1; i += 1) tri(into, place(top[0], lift), place(top[i], lift), place(top[i + 1], lift), [-1, 0, 0]);
}
// A drawer's pull across the way: a bent bar standing `out` from its front (below 0 toward -x).
const pull = (h, [x, y, z], out) => pipe(h.of('steel'), bent([[x, y, z - 0.07], [x + out, y, z - 0.07], [x + out, y, z + 0.07], [x, y, z + 0.07]], 0.014, 4), 0.006);

function lockers(parent, h, m, own) {
  const L = QUARTERS.lockers;
  const x = LK.face;
  const [dw, dh] = LK.door;
  // The carcase's face, round the opening of the locker that opens.
  const oz = [L.z[0] + LK.pitch[0] * LK.opens[0] + 0.01, L.z[0] + LK.pitch[0] * (LK.opens[0] + 1) - 0.01];
  const oy = [LK.y0 + LK.pitch[1] * LK.opens[1] + 0.01, LK.y0 + LK.pitch[1] * (LK.opens[1] + 1) - 0.01];
  const cx = x + 0.002;
  for (const [za, zb, ya, yb] of [[L.z[0], oz[0], DECK, TOP], [oz[1], L.z[1], DECK, TOP], [oz[0], oz[1], DECK, oy[0]], [oz[0], oz[1], oy[1], TOP]]) {
    quad(h.of('carcase'), [[cx, ya, za], [cx, ya, zb], [cx, yb, zb], [cx, yb, za]], [-1, 0, 0]);
  }
  for (let r = 0; r < LK.rows; r += 1) {
    for (let c = 0; c < LK.cols; c += 1) {
      const i = r * LK.cols + c;
      const zc = L.z[0] + LK.pitch[0] * (c + 0.5);
      const yc = LK.y0 + LK.pitch[1] * (r + 0.5);
      const opens = c === LK.opens[0] && r === LK.opens[1];
      if (opens) {
        const hinge = new THREE.Group();
        hinge.position.set(x - 0.01, yc, zc - dw / 2);
        parent.add(hinge);
        const door = heaps();
        lockerFront(door, i, -0.01, 0, dw / 2, dw, dh);
        door.lay(hinge, m);
        hinge.children.forEach((child) => {
          child.name = 'quarters-locker';
        });
        own.locker = { hinge, open: 0, target: false, click: 0 };
        // The cavity behind it, lined dark, and what is in it.
        const [y0, y1, z0, z1] = [yc - dh / 2, yc + dh / 2, zc - dw / 2, zc + dw / 2];
        const back = 1.22;
        quad(h.of('dark'), [[back, y0, z0], [back, y0, z1], [back, y1, z1], [back, y1, z0]], [-1, 0, 0]);
        quad(h.of('dark'), [[x, y0, z0], [back, y0, z0], [back, y0, z1], [x, y0, z1]], [0, 1, 0]);
        quad(h.of('dark'), [[x, y1, z0], [back, y1, z0], [back, y1, z1], [x, y1, z1]], [0, -1, 0]);
        quad(h.of('dark'), [[x, y0, z0], [back, y0, z0], [back, y1, z0], [x, y1, z0]], [0, 0, 1]);
        quad(h.of('dark'), [[x, y0, z1], [back, y0, z1], [back, y1, z1], [x, y1, z1]], [0, 0, -1]);
        sack(h.of('linen'), [x + 0.04, back - 0.02], [y0, y0 + 0.2], [z0 + 0.02, zc + 0.02]);
        sack(h.of('denim'), [x + 0.05, back - 0.04], [y0, y0 + 0.16], [zc + 0.03, z1 - 0.02]);
        continue;
      }
      lockerFront(h, i, x - 0.02, yc, zc, dw, dh);
    }
  }
  // The cables draped over the top row, held up at the ends and in the middle.
  for (const [lift, sag, x] of [[0.03, 0.1, 0.915], [0.0, 0.16, 0.905]]) {
    const pts = [];
    for (let i = 0; i <= 32; i += 1) {
      const z = L.z[0] - 0.05 + ((L.z[1] - L.z[0]) * i) / 32;
      pts.push([x, TOP - 0.09 + lift - sag * Math.sin((Math.PI * i) / 16) ** 2, z]);
    }
    pipe(h.of('cable'), pts, 0.009);
  }
  hitBox(parent, 'quarters-locker', 0.06, dh, dw, x - 0.02, LK.y0 + LK.pitch[1] * (LK.opens[1] + 0.5), L.z[0] + LK.pitch[0] * (LK.opens[0] + 0.5));
}

// The galley (frame 38): its sides and header, drawers in the cabinet under a steel counter, the
// backsplash, the water dispenser with its buttons, nozzle, drip tray and cup, the oven with its
// window and handle, the rack of meal trays, and the table that folds down off the counter's edge.
function galley(parent, h, m, own) {
  const [x0, x1] = G.x;
  const [z0, z1] = G.z;
  const zm = (z0 + z1) / 2;
  const back = 1.14;
  for (const z of [z0 + 0.01, z1 - 0.01]) soft(h.of('white'), [x1 - x0, TOP - 0.03 - DECK, 0.02], [(x0 + x1) / 2, (DECK + TOP - 0.03) / 2, z], 0.008);
  cube(h.of('dark'), 0.02, 0.08, z1 - z0 - 0.04, x0 + 0.05, DECK + 0.04, zm);
  cube(h.of('white'), 0.02, G.top - 0.04 - DECK - 0.08, z1 - z0 - 0.04, x0 + 0.03, (DECK + 0.08 + G.top - 0.04) / 2, zm);
  for (const z of [z0 + 0.19, z1 - 0.19]) {
    for (const y of [DECK + 0.3, DECK + 0.68]) {
      soft(h.of('edge'), [0.02, 0.34, 0.3], [x0 + 0.01, y, z], 0.009, '+x');
      pull(h, [x0, y + 0.12, z], -0.013);
    }
  }
  soft(h.of('steel'), [x1 - x0 + 0.03, 0.04, z1 - z0 - 0.04], [(x0 - 0.03 + x1) / 2, G.top - 0.02, zm], 0.014, '', 2);
  cube(h.of('steel'), 0.02, TOP - 0.03 - G.top, z1 - z0 - 0.04, back, (G.top + TOP - 0.03) / 2, zm);
  soft(h.of('white'), [0.02, 0.1, z1 - z0], [x0 + 0.01, TOP - 0.08, zm], 0.008);
  plate(h.of('plates'), [x0 - 0.001, TOP - 0.08, zm], ...FACES['-x'], 0.5, 0.067, uvOf(CELLS.galley));
  // The water dispenser, its buttons and its status, the nozzle, the drip tray, the cup.
  const dz = (DISP.z[0] + DISP.z[1]) / 2;
  const dy = (DISP.y[0] + DISP.y[1]) / 2;
  const [dw, dh] = [DISP.z[1] - DISP.z[0], DISP.y[1] - DISP.y[0]];
  soft(h.of('white'), [DISP.x[1] - DISP.x[0], dh, dw], [(DISP.x[0] + DISP.x[1]) / 2, dy, dz], 0.016, '+x', 2);
  plate(h.of('plates'), [DISP.x[0] - 0.001, dy, dz], ...FACES['-x'], dw - 0.034, dh - 0.034, trim(uvOf(CELLS.dispenser), dw, dh, 0.017));
  for (const f of BUTTONS.x) soft(h.of('buttons'), [0.012, 0.03, 0.045], [DISP.x[0] - 0.006, DISP.y[0] + dh * BUTTONS.y, DISP.z[0] + dw * f], 0.005, '+x');
  const led = bin();
  cube(led, 0.01, 0.018, 0.018, DISP.x[0] - 0.005, DISP.y[0] + dh * 0.815, DISP.z[0] + dw * 0.92);
  const lit = mesh(parent, led, basic('#1E3A4A', { fog: false }));
  rod(h.of('steel'), [CUP[0], DISP.y[0] + 0.05, CUP[2]], [CUP[0], DISP.y[0] - 0.05, CUP[2]], 0.011, 10);
  cube(h.of('dark'), 0.14, 0.015, 0.18, CUP[0] + 0.01, G.top + 0.0075, CUP[2]);
  mug(h.of('cup'), [CUP[0], G.top + 0.015, CUP[2]], 0.036, 0.085);
  const flow = bin();
  rod(flow, [CUP[0], DISP.y[0] - 0.05, CUP[2]], [CUP[0], G.top + 0.09, CUP[2]], 0.004, 5);
  const stream = mesh(parent, flow, basic('#BFE6FF', { opacity: 0.75, fog: false }));
  stream.visible = false;
  own.water = { stream, led: lit };
  hitBox(parent, 'quarters-water', 0.16, dh + 0.1, dw, DISP.x[0] - 0.04, dy - 0.05, dz);
  // The oven: its body, its face, the window over the face's painted one, the handle.
  const oz = (OVEN.z[0] + OVEN.z[1]) / 2;
  const oy = (OVEN.y[0] + OVEN.y[1]) / 2;
  const [ow, oh] = [OVEN.z[1] - OVEN.z[0], OVEN.y[1] - OVEN.y[0]];
  soft(h.of('steel'), [OVEN.x[1] - OVEN.x[0], oh, ow], [(OVEN.x[0] + OVEN.x[1]) / 2, oy, oz], 0.014, '+x', 2);
  plate(h.of('plates'), [OVEN.x[0] - 0.001, oy, oz], ...FACES['-x'], ow - 0.03, oh - 0.03, trim(uvOf(CELLS.oven), ow, oh, 0.015));
  const pane = bin();
  const [wx, wy] = [(WINDOW.x[0] + WINDOW.x[1]) / 2, 1 - (WINDOW.y[0] + WINDOW.y[1]) / 2];
  plate(pane, [OVEN.x[0] - 0.003, OVEN.y[0] + oh * wy, OVEN.z[0] + ow * wx], ...FACES['-x'], ow * (WINDOW.x[1] - WINDOW.x[0]) - 0.01, oh * (WINDOW.y[1] - WINDOW.y[0]) - 0.01);
  const glow = mesh(parent, pane, basic('#1C2023', { fog: false }), 'quarters-oven');
  own.oven = { glow, open: 0, target: false, click: 0 };
  const [hy, hx] = [OVEN.y[0] + oh * 0.76, OVEN.x[0] - 0.03];
  pipe(h.of('steel'), bent([[OVEN.x[0], hy, OVEN.z[0] + 0.04], [hx, hy, OVEN.z[0] + 0.04], [hx, hy, OVEN.z[1] - 0.04], [OVEN.x[0], hy, OVEN.z[1] - 0.04]], 0.022), 0.0095, 10);
  // The tray rack: its sides and shelves, three trays on each, a meal packet on each tray, the label.
  const rz = (RACK.z[0] + RACK.z[1]) / 2;
  const rw = RACK.z[1] - RACK.z[0];
  for (const z of [RACK.z[0], RACK.z[1]]) soft(h.of('white'), [RACK.x[1] - RACK.x[0], RACK.y[1] - RACK.y[0], 0.02], [(RACK.x[0] + RACK.x[1]) / 2, (RACK.y[0] + RACK.y[1]) / 2, z], 0.008);
  for (let s = 0; s < 3; s += 1) {
    const y = RACK.y[0] + 0.02 + s * 0.12;
    cube(h.of('steel'), RACK.x[1] - RACK.x[0], 0.008, rw, (RACK.x[0] + RACK.x[1]) / 2, y, rz);
    rod(h.of('steel'), [RACK.x[0], y, RACK.z[0]], [RACK.x[0], y, RACK.z[1]], 0.0075, 12);   // its front edge rolled over
    for (let k = 0; k < 3; k += 1) {
      const z = RACK.z[0] + rw * ((k + 0.5) / 3);
      const out = 0.02 * hash(s * 3 + k + 50);
      soft(h.of('tray'), [0.17, 0.02, rw / 3 - 0.03], [RACK.x[0] + 0.07 - out, y + 0.014, z], 0.008, '-y');
      soft(h.of('food'), [0.1, 0.035, rw / 3 - 0.09], [RACK.x[0] + 0.08 - out, y + 0.04, z], 0.012, '-y');
    }
  }
  plate(h.of('plates'), [RACK.x[0] - 0.0135, RACK.y[0] - 0.02, rz], ...FACES['-x'], rw - 0.04, 0.04, uvOf(CELLS.trays));
  soft(h.of('white'), [0.02, 0.05, rw], [RACK.x[0] - 0.002, RACK.y[0] - 0.02, rz], 0.005);
  // The table, folding down off the counter's front edge: up, it is a shelf to eat at with a tray
  // on it; down, it hangs flat against the drawers.
  const hinge = new THREE.Group();
  hinge.position.set(x0 - 0.03, G.top - 0.045, zm);
  parent.add(hinge);
  const t = heaps();
  soft(t.of('tray'), [0.42, 0.028, 0.6], [-0.21, -0.014, 0], 0.012, '', 2);
  for (const s of [-1, 1]) rod(t.of('steel'), [-0.28, -0.028, s * 0.25], [0.0, -0.34, s * 0.25], 0.009, 8, true);
  t.lay(hinge, m);
  const items = new THREE.Group();
  hinge.add(items);
  const set = heaps();
  soft(set.of('white'), [0.24, 0.018, 0.3], [-0.2, 0.009, 0.04], 0.008, '-y');
  cushion(set.of('food'), [-0.29, -0.11], [0.018, 0.05], [-0.05, 0.13], 0.01);
  mug(set.of('cup'), [-0.33, 0, -0.18], 0.035, 0.08);
  set.lay(items, m);
  hinge.traverse((child) => {
    if (child.isMesh) child.name = 'quarters-table';
  });
  own.table = { hinge, items, open: 1, target: true, click: 0 };
}

///////////////
// The walls' stowage
///////////////

// The walls of a crew space are stowage (frame 38): nets of bags under bungees, cords, clipped
// cables, placards, checklist cards, a handrail, a mirror. Each wall is a frame: a point `u` along
// it, `y` up and `d` proud of it.
const WALL = {
  starboard: { axis: 'x', at: QUARTERS.x[0], dir: 1, face: '+x' },
  forward: { axis: 'z', at: QUARTERS.z[1], dir: -1, face: '-z' },
  aft: { axis: 'z', at: QUARTERS.z[0], dir: 1, face: '+z' },
};
const onWall = (w, u, y, d = 0) => (w.axis === 'x' ? [w.at + w.dir * d, y, u] : [u, y, w.at + w.dir * d]);
const BAGS = ['olive', 'khaki', 'navy', 'linen', 'orange', 'cardboard', 'denim', 'sand'];

// A sewn tag on the face of a stuffed bag (sack) against a wall, about [u, y]: `wide` by `tall`, its corners round,
// its edge rolled over and its face lying on the bag's swell. The bag is `depth` deep, its half sizes `half`
// along the wall and up it, its middle at `mid`.
function tag(into, w, [u, y], wide, tall, depth, mid, half) {
  const [r, lift] = [0.011, 0.005];
  const ring = (inset) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], n) => [0, 1, 2].map((k) => {
    const t = ((n + k / 2) * Math.PI) / 2;
    return [a * (wide / 2 - r) + Math.cos(t) * (r - inset), b * (tall / 2 - r) + Math.sin(t) * (r - inset)];
  }));
  const place = ([a, b], out) => {
    const off = Math.abs((u + a - mid[0]) / half[0]) ** 5 + Math.abs((y + b - mid[1]) / half[1]) ** 5;
    return onWall(w, u + a, y + b, (depth / 2) * (1 + (1 - off) ** 0.2) + out);
  };
  const way = (a, b, out) => sub(onWall(w, a, b, out), onWall(w, 0, 0));
  const [foot, top] = [ring(0), ring(0.004)];
  const ahead = way(0, 0, 1);
  const rim = foot.map((p, i) => unit(way(p[0] - top[i][0], p[1] - top[i][1], 0.001)));
  foot.forEach((p, i) => {
    const k = (i + 1) % foot.length;
    quad(into, [place(p, -0.001), place(foot[k], -0.001), place(top[k], lift), place(top[i], lift)], unit(rim[i].map((v, d) => v + rim[k][d] + ahead[d])), undefined, [rim[i], rim[k], ahead, ahead]);
    if (i > 0 && k > 0) tri(into, place(top[0], lift), place(top[i], lift), place(top[k], lift), ahead);
  });
}

// A net of bags in `cols` by `rows` over the rect [u0, u1] x [y0, y1], each bag its own depth and
// colour, with bungee cords crossed over them from hook to hook.
function net(h, w, [u0, u1], [y0, y1], cols, rows, seed, cord = 'cable') {
  const cw = (u1 - u0) / cols;
  const ch = (y1 - y0) / rows;
  let top = 0;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const k = seed + r * cols + c;
      const depth = 0.08 + 0.05 * hash(k);
      const [ua, ub] = [u0 + c * cw + 0.015, u0 + (c + 1) * cw - 0.015];
      const [ya, yb] = [y0 + r * ch + 0.01, y0 + (r + 1) * ch - 0.012 - 0.03 * hash(k + 40)];
      const span = w.dir > 0 ? [w.at, w.at + depth] : [w.at - depth, w.at];
      const box = w.axis === 'x' ? [span, [ya, yb], [ua, ub]] : [[ua, ub], [ya, yb], span];
      const cloth = BAGS[k % BAGS.length];
      sack(h.of(cloth), ...box, (w.dir > 0 ? '-' : '+') + w.axis);
      // A tag on it, white, or pale grey where the bag itself is white.
      const mid = [(ua + ub) / 2, (ya + yb) / 2];
      tag(h.of(cloth === 'linen' ? 'tagGrey' : 'tape'), w, [mid[0], mid[1] - 0.02], 0.07, 0.04, depth, mid, [(ub - ua) / 2, (yb - ya) / 2]);
      top = Math.max(top, depth);
    }
  }
  const at = (u, y) => onWall(w, u, y, top + 0.012);
  for (let r = 0; r <= rows; r += 1) rod(h.of(cord), at(u0 - 0.02, y0 + r * ch), at(u1 + 0.02, y0 + r * ch), 0.007, 4);
  rod(h.of(cord), at(u0, y0), at(u1, y1), 0.006, 4);
  rod(h.of(cord), at(u0, y1), at(u1, y0), 0.006, 4);
  const behind = (w.dir > 0 ? '-' : '+') + (w.axis === 'x' ? 'u' : 'w');    // a hook's side toward the wall, never seen
  for (const u of [u0 - 0.02, u1 + 0.02]) {
    for (let r = 0; r <= rows; r += 1) cube(h.of('steel'), 0.03, 0.03, 0.03, ...onWall(w, u, y0 + r * ch, top + 0.012), [behind]);
  }
}

// A rail along a wall from [u0, y0] to [u1, y1] on standoffs.
function rail(h, w, [u0, y0], [u1, y1], d = 0.065) {
  pipe(h.of('steel'), bent([onWall(w, u0, y0), onWall(w, u0, y0, d), onWall(w, u1, y1, d), onWall(w, u1, y1)], 0.05), 0.016, 12);
  for (const f of [0.5]) {
    const [u, y] = [u0 + (u1 - u0) * f, y0 + (y1 - y0) * f];
    cube(h.of('steel'), 0.03, 0.03, 0.03, ...onWall(w, u, y, d / 2));
  }
}

// A cable looped along the wall between clips at each `u`, sagging between them.
function loom(h, w, us, y, sag, radius = 0.009) {
  const pts = [];
  for (let i = 0; i < us.length - 1; i += 1) {
    for (let k = 0; k < 9; k += 1) {
      const f = k / 9;
      pts.push(onWall(w, us[i] + (us[i + 1] - us[i]) * f, y - sag * (1 - Math.abs(2 * f - 1) ** 1.9) * Math.sin(Math.PI * f) ** 0.6, 0.03));
    }
  }
  pts.push(onWall(w, us[us.length - 1], y, 0.03));
  pipe(h.of('cable'), pts, radius);
  for (const u of us) cube(h.of('tape'), 0.02, 0.03, 0.02, ...onWall(w, u, y, 0.02));
}

// A placard or card flat on the wall, `wide` along it, centred at [u, y].
const placard = (h, w, name, u, y, wide, tall) => plate(h.of('plates'), onWall(w, u, y, 0.004), ...FACES[w.face], wide, tall, uvOf(CELLS[name]));

// A clipboard: its board, its clip and the card on it.
function clipboard(h, w, name, u, y, wide, tall) {
  soft(h.of('frameDark'), w.axis === 'x' ? [0.014, tall + 0.03, wide + 0.03] : [wide + 0.03, tall + 0.03, 0.014], onWall(w, u, y, 0.007), 0.006);
  soft(h.of('steel'), w.axis === 'x' ? [0.02, 0.03, 0.07] : [0.07, 0.03, 0.02], onWall(w, u, y + tall / 2 + 0.012, 0.012), 0.008);
  plate(h.of('plates'), onWall(w, u, y - 0.01, 0.0155), ...FACES[w.face], wide, tall - 0.02, uvOf(CELLS[name]));
}

// A small mirror in a dark frame.
function glassOn(h, w, u, y, wide, tall) {
  soft(h.of('frameDark'), w.axis === 'x' ? [0.02, tall + 0.03, wide + 0.03] : [wide + 0.03, tall + 0.03, 0.02], onWall(w, u, y, 0.01), 0.007);
  plate(h.of('plates'), onWall(w, u, y, 0.0215), ...FACES[w.face], wide, tall, uvOf(CELLS.glass));
}

function dressing(h) {
  const S = WALL.starboard;
  const F = WALL.forward;
  const A = WALL.aft;
  // Over the bunk: two nets either side of the reading lamp, a handrail under them, cards and
  // placards between, a mirror, a cable looped along the top.
  net(h, S, [-0.66, 0.0], [2.5, 3.08], 3, 2, 3);
  net(h, S, [0.86, 1.46], [2.62, 3.08], 2, 2, 9, 'orange');
  rail(h, S, [-0.7, 2.42], [1.5, 2.42]);
  clipboard(h, S, 'check', 0.2, 2.88, 0.15, 0.19);
  clipboard(h, S, 'watch', 0.43, 2.88, 0.15, 0.19);
  placard(h, S, 'bunkrule', 0.31, 2.6, 0.38, 0.05);
  glassOn(h, S, 0.69, 2.88, 0.16, 0.2);
  loom(h, S, [-0.7, -0.2, 0.3, 0.8, 1.3], 3.13, 0.07);
  // The forward bulkhead, bunk side: a net over the mirror, a card by it, a cable run down.
  net(h, F, [-1.2, -0.6], [2.45, 3.08], 2, 2, 17);
  clipboard(h, F, 'check', -0.66, 2.08, 0.13, 0.17);
  rod(h.of('cable'), onWall(F, -0.52, 1.66, 0.03), onWall(F, -0.52, 3.1, 0.03), 0.009, 4);
  for (const y of [1.8, 2.2, 2.6, 3.0]) cube(h.of('tape'), 0.02, 0.03, 0.02, ...onWall(F, -0.52, y, 0.022));
  // The forward bulkhead by the companion's foot: a handrail up it, a net over the extinguisher,
  // the emergency placard, a card, and a first aid box under.
  rail(h, F, [0.54, 1.15], [0.54, 2.3], 0.06);
  net(h, F, [0.64, 1.2], [2.0, 2.72], 3, 2, 25);
  placard(h, F, 'emerg', 0.84, 2.86, 0.4, 0.045);
  placard(h, F, 'stow', 0.84, 2.97, 0.4, 0.045);
  clipboard(h, F, 'watch', 1.12, 2.9, 0.13, 0.17);
  soft(h.of('white'), [0.22, 0.17, 0.06], [0.88, DECK + 0.52, F.at - 0.03], 0.014, '+z', 2);
  cube(h.of('steel'), 0.22, 0.012, 0.064, 0.88, DECK + 0.52 + 0.085, F.at - 0.03);
  plate(h.of('plates'), [0.88, DECK + 0.52, F.at - 0.0615], ...FACES['-z'], 0.19, 0.14, uvOf(CELLS.med));
  // The aft bulkhead beside the inner hatch: a narrow net, and the cable run.
  net(h, A, [0.6, 0.74], [1.9, 2.7], 1, 3, 33);
  loom(h, A, [0.58, 0.66, 0.74], 2.95, 0.04);
}

///////////////
// The airlock
///////////////

// The chamber: deck, lining overhead with its lit strip, the port wall the outer leaf stands
// against, the starboard wall round the helmet niche, the faces of both bulkheads round the
// hatches' frames; the suit lockers and the helmets; the panel with its gauge and lamp; the
// equalizing valve; grab handles.
function chamber(parent, h, m, own) {
  const [za, zb] = LOCK.z;
  const zm = (za + zb) / 2;
  const x = LOCK.x;
  quad(h.of('deck'), [[-x, DECK, AIRLOCK.z[0]], [x, DECK, AIRLOCK.z[0]], [x, DECK, AIRLOCK.z[1]], [-x, DECK, AIRLOCK.z[1]]], [0, 1, 0]);
  panels(h, 'ceiling', 1, -1, LOCK.top, [-x, x], [za, zb], [0.03, 0.03]);
  soft(h.of('cool'), [0.12, 0.012, 0.56], [0, LOCK.top - 0.006, zm], 0.005);
  for (const s of [-1, 1]) cube(h.of('steel'), 0.02, 0.025, 0.6, s * 0.07, LOCK.top - 0.0125, zm);
  panels(h, 'lining', 0, -1, x, [za, zb], [DECK, LOCK.top], [0.03, 0.03]);
  const lip = 0.04;                                 // how far the lower edge of the panel over the helmets is rolled under
  for (const [y0, y1] of [[DECK, NICHE.y[0]], [NICHE.y[1] + lip, LOCK.top]]) quad(h.of('lining'), [[-x, y0, za], [-x, y0, zb], [-x, y1, zb], [-x, y1, za]], [1, 0, 0]);
  // The helmet niche: its back, shelf, top and ends, the lip with its label, the strap.
  const [ny0, ny1] = NICHE.y;
  const nb = NICHE.back;
  quad(h.of('grey'), [[nb, ny0, za], [nb, ny0, zb], [nb, ny1, zb], [nb, ny1, za]], [1, 0, 0]);
  quad(h.of('lining'), [[nb, ny0, za], [-x, ny0, za], [-x, ny0, zb], [nb, ny0, zb]], [0, 1, 0]);
  quad(h.of('lining'), [[nb, ny0, za], [-x, ny0, za], [-x, ny1 + lip, za], [nb, ny1 + lip, za]], [0, 0, 1]);
  quad(h.of('lining'), [[nb, ny0, zb], [-x, ny0, zb], [-x, ny1 + lip, zb], [nb, ny1 + lip, zb]], [0, 0, -1]);
  // The panel over the helmets, from its rolled lower edge back and down to the niche's back in a shallow
  // cove, so its underside looks out toward the chamber's lamp. Each step is [the turn of its face down
  // from level, in degrees, x, y]; the lining's picture changes from wall to overhead at 45, so that step is there twice.
  const under = [[0, 0], [22, 22], [44.9, 45], [45.1, 45], [66, 66]].map(([a, t]) => [a, -x - lip * (1 - Math.cos((t * Math.PI) / 180)), ny1 + lip * (1 - Math.sin((t * Math.PI) / 180))]);
  for (const a of [61, 56, 51]) {
    const [was, px, py] = under.at(-1);
    const run = (-x - lip * (1 - Math.cos((66 * Math.PI) / 180)) - nb) / 3;
    under.push([a, px - run, py - run / Math.tan((((a + was) / 2) * Math.PI) / 180)]);
  }
  for (let i = 1; i < under.length; i += 1) {
    if (i === 3) continue;                          // the step that is there twice
    const [[a, ax, ay], [b, bx, by]] = [under[i - 1], under[i]];
    const [na, nb_] = [a, b].map((t) => [Math.cos((t * Math.PI) / 180), -Math.sin((t * Math.PI) / 180), 0]);
    quad(h.of('lining'), [[ax, ay, za], [ax, ay, zb], [bx, by, zb], [bx, by, za]], unit([na[0] + nb_[0], na[1] + nb_[1], 0]), undefined, [na, na, nb_, nb_]);
  }
  cube(h.of('steel'), 0.03, 0.045, zb - za, -x + 0.0, ny0 + 0.0225, zm);
  plate(h.of('plates'), [-x + 0.0155, ny0 + 0.0225, zm], ...FACES['+x'], zb - za - 0.06, 0.038, uvOf(CELLS.helmets));
  // The strap: webbing drawn round the front of both helmets between two anchors on the niche's ends,
  // through a buckle between them, its loose end hanging.
  const sy = ny0 + 0.2;
  const mid = nb + 0.15;                            // the helmets' middles, and how far out from them it lies
  const lie = 0.1425;
  const half = [[[-0.83, sy, za + 0.012], unit([0.2, 0, -0.1])], ...[-0.24, -0.12, 0].map((a) => [[mid + lie * Math.cos(a), sy, za + 0.2 + lie * Math.sin(a)], [Math.cos(a), 0, Math.sin(a)]])];
  const other = half.map(([[px, py, pz], [nx, ny, nz]]) => [[px, py, za + zb - pz], [nx, ny, -nz]]).reverse();
  webbing(h.of('web'), h.of('selvedge'), [...half, ...other], [0, 1, 0], 0.045, 0.007);
  for (const [z, s] of [[za, 1], [zb, -1]]) cube(h.of('steel'), 0.03, 0.066, 0.022, -0.836, sy, z + s * 0.01);
  const front = mid + lie;
  cube(h.of('steel'), 0.02, 0.064, 0.05, front + 0.003, sy, zm);
  rod(h.of('frameDark'), [front + 0.012, sy - 0.024, zm - 0.008], [front + 0.012, sy + 0.024, zm - 0.008], 0.006, 8, true);
  webbing(h.of('web'), h.of('selvedge'), [[[front + 0.009, sy - 0.02, zm + 0.012], [1, 0, 0]], [[front + 0.01, sy - 0.05, zm + 0.014], [0.98, 0.2, 0]], [[front + 0.002, sy - 0.12, zm + 0.02], [0.99, -0.1, 0]]], [0, 0, 1], 0.036, 0.006);
  for (const z of [za + 0.2, zb - 0.2]) {
    const at = [nb + 0.15, ny0 + 0.165, z];
    copyInto(h.of('helmet'), new THREE.SphereGeometry(0.135, 28, 18), at);
    copyInto(h.of('visor'), new THREE.SphereGeometry(0.139, 18, 10, Math.PI - 0.85, 1.7, 0.95, 0.85), at);
    copyInto(h.of('grey'), new THREE.LatheGeometry([[0.112, 0], [0.112, 0.036], [0.108, 0.044], [0.1, 0.05], [0, 0.05]].map((p) => new THREE.Vector2(...p)), 28), [at[0], ny0, z]);
  }
  // The suit lockers under it, with their handles.
  [za + 0.01, zm + 0.01].forEach((z0, i) => {
    const w = (zb - za) / 2 - 0.02;
    const zc = z0 + w / 2;
    const [y0, y1] = [DECK + 0.04, ny0 - 0.08];
    soft(h.of('white'), [0.016, y1 - y0, w], [-x + 0.008, (y0 + y1) / 2, zc], 0.0075, '-x');
    plate(h.of('plates'), [-x + 0.0165, (y0 + y1) / 2, zc], ...FACES['+x'], w - 0.02, y1 - y0 - 0.02, trim(uvOf(CELLS[`suit${i + 1}`]), w, y1 - y0, 0.01));
    const hz = i === 0 ? zc + w / 2 - 0.05 : zc - w / 2 + 0.05;
    const [ha, hb] = [(y0 + y1) / 2 - 0.15, (y0 + y1) / 2 + 0.15];
    pipe(h.of('steel'), bent([[-x + 0.014, ha, hz], [-x + 0.04, ha, hz], [-x + 0.04, hb, hz], [-x + 0.014, hb, hz]], 0.02), 0.009, 10);
  });
  // The inner bulkhead's face toward the airlock, and the outer's.
  bulkhead(parent, m.lining, [-x, x], [DECK - 0.15, LOCK.top], zb, true);
  bulkhead(parent, m.lining, [-x, x], [DECK - 0.15, LOCK.top], za);
  // The panel beside the inner hatch: its plate on a backing, the gauge's bezel, dial and needle,
  // and the status lamp in its guard.
  const [py0, py1] = PANEL.y;
  const pc = [PANEL.x, (py0 + py1) / 2, PANEL.z];
  soft(h.of('grey'), [0.21, py1 - py0 + 0.02, 0.012], [pc[0], pc[1], zb - 0.006], 0.005, '+z');
  plate(h.of('plates'), [pc[0], pc[1], zb - 0.0125], ...FACES['-z'], 0.2, py1 - py0, uvOf(CELLS.panel));
  const gy = py0 + (py1 - py0) * PANEL.gauge;
  rod(h.of('frameDark'), [pc[0], gy, zb - 0.012], [pc[0], gy, zb - 0.05], 0.072, 28);
  disc(h.of('plates'), [pc[0], gy, zb - 0.051], ...FACES['-z'], 0.064, uvOf(CELLS.dial), 28);
  copyInto(h.of('steel'), new THREE.TorusGeometry(0.068, 0.006, 8, 28), [pc[0], gy, zb - 0.05]);
  const needle = new THREE.Group();
  needle.position.set(pc[0], gy, zb - 0.056);
  needle.rotation.y = Math.PI;
  parent.add(needle);
  const n = bin();
  block(n, [0, 0.022, 0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.0035, 0.032, 0.002]);
  block(n, [0, 0, 0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.008, 0.008, 0.003]);
  mesh(needle, n, std('#C8261C', { rough: 0.5 }));
  const ly = py0 + (py1 - py0) * PANEL.lamp;
  cube(h.of('frameDark'), 0.07, 0.07, 0.02, pc[0], ly, zb - 0.02);
  const lamp = bin();
  soft(lamp, [0.045, 0.045, 0.012], [pc[0], ly, zb - 0.034], 0.005, '+z', 2);
  const status = mesh(parent, lamp, basic('#5BFF8E', { fog: false }));
  own.status = status;
  own.needle = needle;
  hitBox(parent, 'airlock-gauge', 0.22, py1 - py0, 0.1, pc[0], pc[1], zb - 0.04);
  // The equalizing valve on the outer bulkhead, starboard of the hatch, and its placard.
  const vx = -0.665;
  rod(h.of('steel'), [vx, DECK + 0.72, za + 0.001], [vx, DECK + 0.72, za + 0.06], 0.035, 18, true);
  rod(h.of('red'), [vx - 0.07, DECK + 0.72, za + 0.07], [vx + 0.07, DECK + 0.72, za + 0.07], 0.012, 12, true);
  plate(h.of('plates'), [vx, DECK + 0.88, za + 0.002], ...FACES['+z'], 0.18, 0.048, uvOf(CELLS.equalize));
  // Grab handles beside each hatch.
  for (const [gx, z, s] of [[0.63, zb, -1], [-0.63, za, 1]]) {
    pipe(h.of('yellow'), bent([[gx, DECK + 1.1, z], [gx, DECK + 1.1, z + s * 0.06], [gx, DECK + 1.75, z + s * 0.06], [gx, DECK + 1.75, z]], 0.045), 0.013, 12);
  }
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const m = surfaces();
  const own = { psi: PSI.rest, wheelTurn: 0 };
  const dialUV = uvOf(CELLS.dial);
  // The companion and the quarters share the quarters' zone, and one heap per material.
  const room = new THREE.Group();
  room.name = 'quarters-room';
  zones.quarters.add(room);
  const q = heaps();
  companion(q);
  shellOfQuarters(room, q, m);
  window_(room, q, m);
  bunk(room, q, m, own);
  lockers(room, q, m, own);
  galley(room, q, m, own);
  dressing(q);
  // The aft bulkhead's placard over the inner hatch's frame.
  plate(q.of('plates'), [0, TOP - 0.09, AIRLOCK.z[1] + 0.002], ...FACES['+z'], 0.42, 0.056, uvOf(CELLS.hatch));
  q.lay(room, m);
  // The inner leaf, folded back flat against the aft bulkhead at the foot of the bunk.
  const inner = leaf(room, m, 1, dialUV);
  inner.group.position.set(-RIM + 0.015, LEAF.y, AIRLOCK.z[1] + 0.04);
  inner.group.rotation.y = -Math.PI;
  // The airlock, its two ring frames, and the outer leaf swung back against its port wall.
  const a = heaps();
  chamber(zones.airlock, a, m, own);
  ringFrame(a, INNER);
  ringFrame(a, OUTER);
  a.lay(zones.airlock, m);
  const outer = leaf(zones.airlock, m, -1, dialUV);
  outer.group.position.set(LOCK.x - 0.035, LEAF.y, AIRLOCK.z[0] + 0.05);
  outer.group.rotation.y = Math.PI / 2;
  own.wheel = outer.wheel;
  own.inner = inner.group;
  own.outer = outer.group;
  zones.airlock.updateMatrixWorld(true);
  const hub = zones.airlock.worldToLocal(outer.wheel.getWorldPosition(new THREE.Vector3()));
  hitBox(zones.airlock, 'airlock-wheel', 0.14, 0.38, 0.38, hub.x, hub.y, hub.z);
  // The lamps: the cabin's under the lit strip, the reading lamp at the bunk's head, the airlock's.
  const cabin = new THREE.PointLight(LAMPS.cabin, 1.6, 6.5, 2);
  cabin.position.set(0.15, TOP - 0.25, 0.45);
  zones.quarters.add(cabin);
  const reading = new THREE.PointLight(LAMPS.reading, READING, 2.6, 2);
  reading.position.set(-0.95, QUARTERS.bunk.top + 0.8, 0.92);
  zones.quarters.add(reading);
  own.reading = reading;
  const cold = new THREE.PointLight(LAMPS.airlock, 1.2, 4.2, 2);
  cold.position.set(0, LOCK.top - 0.25, -1.35);
  zones.airlock.add(cold);
  return own;
}

///////////////
// Controls
///////////////

// A click flips what a part is heading for; `open` eases toward it as p runs 0 to 1.
function toggle(state, part, p) {
  if (state.count !== part.click) {
    part.click = state.count;
    part.target = !part.target;
  }
  const e = ease(p);
  part.open = part.target ? Math.max(part.open, e) : Math.min(part.open, 1 - e);
}

export const controls = [
  {
    id: 'quarters-curtain', part: 'quarters-curtain', kind: 'curtain', label: 'Bunk curtain: draw or open', seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.curtain) return;
      toggle(state, own.curtain, p);
      drawCurtain(own);
    },
  },
  {
    id: 'quarters-lamp', part: 'quarters-lamp', kind: 'switch', label: 'Reading lamp: on or off', seconds: 0.2,
    move: (p, own, state) => {
      const lamp = own?.lamp;
      if (!lamp || state.count === lamp.click) return;
      lamp.click = state.count;
      lamp.lit = !lamp.lit;
      lamp.face.material.color.set(lamp.lit ? LAMPS.reading : '#3A332A');
      own.reading.intensity = lamp.lit ? READING : 0;
    },
  },
  {
    id: 'quarters-bunk', part: 'quarters-bunk', kind: 'seat', act: 'sit', label: 'Bunk: sit on its edge',
    seat: { eye: [QUARTERS.bunk.x[1] + 0.24, DECK + 1.25, 0.25], look: [1.2, DECK + 1.05, -0.35], stand: [QUARTERS.bunk.x[1] + 0.25, DECK, 0.25] },
  },
  {
    id: 'quarters-locker', part: 'quarters-locker', kind: 'door', label: 'Locker: open or shut', seconds: 0.8,
    move: (p, own, state) => {
      if (!own?.locker) return;
      toggle(state, own.locker, p);
      own.locker.hinge.rotation.y = -1.9 * ease(own.locker.open);
    },
  },
  {
    id: 'quarters-table', part: 'quarters-table', kind: 'door', label: 'Galley table: fold down or up', seconds: 1.0,
    move: (p, own, state) => {
      if (!own?.table) return;
      toggle(state, own.table, p);
      own.table.hinge.rotation.z = (Math.PI / 2) * (1 - ease(own.table.open));
      own.table.items.visible = own.table.open > 0.97;
    },
  },
  {
    id: 'quarters-water', part: 'quarters-water', kind: 'switch', label: 'Water dispenser: fill the cup', seconds: 2.2,
    move: (p, own) => {
      if (!own?.water) return;
      own.water.stream.visible = p > 0.08 && p < 0.92;
      own.water.led.material.color.set(p < 1 ? '#7CCBFF' : '#1E3A4A');
    },
  },
  {
    id: 'quarters-oven', part: 'quarters-oven', kind: 'switch', label: 'Food warmer: on or off', seconds: 1.2,
    move: (p, own, state) => {
      if (!own?.oven) return;
      toggle(state, own.oven, p);
      own.oven.glow.material.color.set('#1C2023').lerp(new THREE.Color('#FF8A2A'), own.oven.open);
    },
  },
  {
    id: 'airlock-wheel', part: 'airlock-wheel', kind: 'wheel', label: 'Hatch wheel: turn', seconds: 1.4,
    move: (p, own, state) => {
      if (!own?.wheel) return;
      own.wheel.rotation.z = -((state.count - 1 + ease(p)) * Math.PI * 1.5);
    },
  },
  {
    id: 'airlock-gauge', part: 'airlock-gauge', kind: 'gauge', label: 'Airlock pressure',
    tip: (own) => `Airlock ${(own?.psi ?? PSI.rest).toFixed(1)} psi, ${own?.word ?? 'pressed, hatches open'}`,
  },
];

///////////////
// Every frame
///////////////

// The status lamp: green on the berth, amber in flight, blinking red while a session waits on the
// owner. The gauge: full pressure on the berth, the cabin let down to its flight pressure as the
// ship climbs, with a flicker.
export function idle(t, own, drive = {}) {
  if (!own?.status) return;
  const flying = (drive.phase ?? 'docked') !== 'docked';
  const call = !!drive.cloister;
  own.status.material.color.set(call ? (blink(t, true) ? '#FF3B2C' : '#3A0E0A') : flying ? '#FFB22E' : '#5BFF8E');
  own.word = call ? 'a session needs you' : flying ? 'in flight, hatches open' : 'pressed, hatches open';
  own.psi = PSI.rest + (PSI.flight - PSI.rest) * clamp(drive.flight ?? (flying ? 1 : 0)) + 0.04 * Math.sin(t * 1.7);
  own.needle.rotation.z = -((-135 + (270 * own.psi) / PSI.most) * Math.PI) / 180;
}

export function cockpit() {
  return {};
}
