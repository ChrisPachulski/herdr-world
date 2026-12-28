// The Manta's hold: the long cargo box in the deep centre body between the inner engines, as a
// small freighter's hold is (frames 26 and 31 to 36). A grey plate deck with two roller tracks
// either side of the aisle, its yellow edge lines and tie-down rings on the half-metre grid; bare
// hoop frames with stringers along them and quilted grey lining pillowed between; a row of red web
// seats folded up against the port wall under their seat rail; the cargo held down along both
// walls with the aisle between kept clear: soft bags stacked on pallets under olive straps (34),
// crates and blue drums chained down with tensioners, three water bladders lying chained in a
// pyramid (33), a yellow case strapped by the seats (32); strip lamps along the roof's shoulders,
// lamps at the foot of the walls and cable trays overhead (31, 32). At the aft end the ramp's inner
// face on its hinge, with treads, roller tracks and hinge knuckles, a red hinge line on the deck
// (26), a yellow cargo net strung across the ramp's head so it reads as closed off (25), and a
// warning lamp over it. At the forward end the bulkhead round the airlock's outer hatch, with the
// ramp lever beside the hatch, a placard, an extinguisher and a lit sign.
//
// The ramp is not a way aboard: cabin.js has one way in from outside, the ladder. From inside its
// opening is a window (userData.outside = 'window') the hangar is seen through once the ramp is
// down; the pane is a box round the ramp's swing behind the opening, so the ramp itself is always
// drawn in front of what it shows, and it is hidden while the ramp is shut. The ramp lever's move
// runs the ramp down or up (own.ramp, 0 shut to 1 down), and manta.js lowers the hull's ramp with
// it while docked; off the berth the ramp is shut.
//
// Everything is in the hull's coordinates (plan.js), which are the room's.
import { THREE, sign, fitFont, std, basic, canvasTex } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { hinge } from '../stock.js';
import { AREAS as PLAN, DOORWAYS as WAYS, HOLD, RAMP, DECK, HATCH, rampTurn } from './plan.js';
import { LAMPS, STENCIL, roomSurfaces, painted, bin, quad, tri, block, cube, rod, bar, mesh, unit, hitBox } from './kit.js';
import { clampBand } from './quarters.js';

export const AREAS = [PLAN.hold];
export const DOORWAYS = [WAYS.outer];

const TAU = Math.PI * 2;
const [X0, X1] = HOLD.x;                            // the walls, starboard and port
const [Z0, Z1] = HOLD.z;                            // the aft end at the ramp's hinge, and the forward bulkhead
const ROOF = HOLD.roof;
const CORNER = 0.6;                                 // the radius of the roof's rounded shoulders
const WALL_TOP = ROOF - CORNER;                     // where the walls turn in to the roof
const HOOPS = [-2.2, -2.8, -3.4, -4.0, -4.6, -5.2, -5.8, -6.4];   // the hoop frames along the hold
const HOOP = { deep: 0.09, wide: 0.06, flange: 0.11 };            // a hoop's depth off the lining, its web and its inner flange
const PILLOW = 0.035;                               // how far the lining swells in between the hoops
const TRACK = 0.72;                                 // |x| of the middle of each roller track
const OUT = 1.08;                                   // how far out the cargo stands: just inside the hoops' flanges
const NET_Z = Z0 + 0.14;                            // the cargo net across the ramp's head
const SHUT = Math.tan(RAMP.shut);                   // how far aft the shut ramp's inner face leans for each metre up
const LEVER = { at: [0.92, DECK + 0.92, Z1 - 0.07], up: 0.55, down: -0.55 };   // the ramp lever's pivot, and its tilt shut and down
const PANE = { aft: -9.5, side: 1.13, top: 3.4, low: -0.1 };     // the window round the ramp's swing behind the opening
const LAMP = { power: 2.1, reach: 4.6 };            // each of the three roof lamps
const CASE_Z = -3.0;                                // the yellow case's middle, and the strap's over it
const STITCH = 2.5;                                 // quilted squares to the lining's metre: about 10 cm diamonds, as frame 32's
// What each surface here wears over its own colour (wear.js), the ship's fill and grime with a set of its own.
const USED = { ship: 'manta', room: 'room', ahead: 0, scale: 1.4, grime: 0.25, chips: 0, relief: 0.15, spread: 0.15, dirt: '#24201B', contrast: 1.2 };
const FINISH = {
  quilt: { set: 'canvas', setScale: 0.16, setStrength: [0.7, 1.2, 1], grime: 0.4, low: 0.3 },
  steel: { set: 'metal', setScale: 0.3, setStrength: [1.6, 1.8, 1.4], grime: 0.35, mirror: 0.4 },
  chain: { set: 'steel', setScale: 0.25, setStrength: [1, 1.5, 1], grime: 0.45, mirror: 0.5 },
  bag: { set: 'canvas', setScale: 0.2, setStrength: [1, 1.8, 1], grime: 0.4 },
  bladder: { set: 'canvas', setScale: 0.14, setStrength: [0.7, 0.9, 0.8], grime: 0.4 },
  web: { set: 'canvas', setScale: 0.12, setStrength: [1.2, 1.6, 1], grime: 0.5 },
  net: { set: 'canvas', setScale: 0.09, setStrength: [0.8, 0.8, 0.6], grime: 0.4, relief: 0 },
  placard: { set: 'plastic', setScale: 0.5, setStrength: [1, 1, 1.2], grime: 0.3 },
};

///////////////
// Small geometry
///////////////

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Two unit axes square to `axis` and to each other.
function across(axis) {
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  return [side, cross(side, axis)];
}

// A round tube from a to b, its radius ra at a and rb at b, smooth round its sides.
function tube(into, a, b, ra, rb, sides = 12) {
  const axis = unit(sub(b, a));
  const [side, up] = across(axis);
  for (let k = 0; k < sides; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [add(a, scale(ring[0], ra)), add(b, scale(ring[0], rb)), add(b, scale(ring[1], rb)), add(a, scale(ring[1], ra))];
    quad(into, corners, unit(add(ring[0], ring[1])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A flat round disc about c, facing `normal`.
function disc(into, c, r, normal, sides = 12) {
  const [side, up] = across(normal);
  const at = (i, radius) => {
    const t = (i / sides) * TAU;
    return add(c, add(scale(side, Math.cos(t) * radius), scale(up, Math.sin(t) * radius)));
  };
  for (let i = 0; i < sides; i += 1) tri(into, c, at(i, r), at(i + 1, r), normal);
}

// Everything in `geometry` moved to `at` and put in a heap, its normals kept.
function pour(into, geometry, at = [0, 0, 0]) {
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(position.getX(i) + at[0], position.getY(i) + at[1], position.getZ(i) + at[2]);
    into.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    into.uv.push(0, 0);
  }
}

// A solid turned about `axis` from `c`: `line` its outline as [radius, distance along the axis], run
// so that outside is on its left, shaded as one curve where the outline turns gently. With `flat` the
// outline's first point is rolled into a flat end facing back along the axis.
function turned(into, c, axis, line, sides, flat = false) {
  const [side, up] = across(axis);
  const legs = line.slice(1).map(([r, t], j) => unit([t - line[j][1], line[j][0] - r, 0]));
  const meet = (a, b) => (a[0] * b[0] + a[1] * b[1] > 0.4 ? unit(add(a, b)) : null);
  const ring = Array.from({ length: sides + 1 }, (_, i) => {
    const t = (i / sides) * TAU;
    return add(scale(side, Math.cos(t)), scale(up, Math.sin(t)));
  });
  legs.forEach((leg, j) => {
    const first = j > 0 ? meet(legs[j - 1], leg) : flat ? [0, -1, 0] : null;
    const last = j < legs.length - 1 ? meet(leg, legs[j + 1]) : null;
    const ends = [[line[j], first ?? leg], [line[j + 1], last ?? leg]];
    const at = (i, [[r, t]]) => add(c, add(scale(ring[i], r), scale(axis, t)));
    const lit = (i, [, n]) => add(scale(ring[i], n[0]), scale(axis, n[1]));
    for (let i = 0; i < sides; i += 1) {
      const facing = add(scale(add(ring[i], ring[i + 1]), leg[0] / 2), scale(axis, leg[1]));
      const round = [[i, ends[0]], [i, ends[1]], [i + 1, ends[1]], [i + 1, ends[0]]];
      quad(into, round.map((p) => at(...p)), facing, undefined, round.map((p) => lit(...p)));
    }
  });
}

// A soft bag: a box with its edges rounded to `round` and its faces swelled out between them, shaded
// as one skin. `skip` leaves faces off ('-y' the one it sits on); `bare` leaves off only their
// middles, where another bag lies against them.
const SOFT = [[-1, -1], [0, -1], [0, 0], [0, 1], [1, 1]];   // across a face: how far a line leans over the edge, and the side it is on
function sack(into, c, half, swell, round, skip = [], bare = []) {
  const position = [];
  for (let f = 0; f < 3; f += 1) {
    const [u, v] = [(f + 1) % 3, (f + 2) % 3];
    for (const s of [-1, 1]) {
      const name = `${s < 0 ? '-' : '+'}${'xyz'[f]}`;
      if (skip.includes(name)) continue;
      const at = ([tu, su], [tv, sv]) => {
        const p = scale(unit([1, tu, tv]), round);
        const flat = [su * (half[u] - round), sv * (half[v] - round)];
        const out = tu || tv ? 0 : swell * (1 - (flat[0] / half[u]) ** 2) * (1 - (flat[1] / half[v]) ** 2);
        const point = [0, 0, 0];
        point[f] = s * (half[f] - round + p[0] + out);
        point[u] = flat[0] + p[1];
        point[v] = flat[1] + p[2];
        return point;
      };
      for (let i = 0; i < 4; i += 1) {
        for (let j = 0; j < 4; j += 1) {
          if (bare.includes(name) && i % 3 && j % 3) continue;
          const [p, q, r, t] = [at(SOFT[i], SOFT[j]), at(SOFT[i + 1], SOFT[j]), at(SOFT[i + 1], SOFT[j + 1]), at(SOFT[i], SOFT[j + 1])];
          for (const k of s > 0 ? [p, q, r, p, r, t] : [p, r, q, p, t, r]) position.push(...k);
        }
      }
    }
  }
  pour(into, smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3)), 1.2), c);
}

// A chain from a to b through any points between: oval links of round wire, each a quarter turn from
// the last and hooked through it, both lying at 45 degrees to what the chain rests on.
const LINK = { long: 0.068, half: 0.017, wire: 0.0058, bends: 6, sides: 3 };
function chain(into, ...points) {
  const { long, half, wire, bends, sides } = LINK;
  for (let leg = 1; leg < points.length; leg += 1) {
    const [a, b] = [points[leg - 1], points[leg]];
    const way = sub(b, a);
    const axis = unit(way);
    const [one, two] = across(axis);
    const turns = [unit(add(one, two)), unit(sub(one, two))];
    const n = Math.max(1, Math.round(Math.hypot(...way) / (long - 2.4 * wire)));
    for (let i = 0; i < n; i += 1) {
      const c = add(a, scale(way, (i + 0.5) / n));
      const [w, f] = i % 2 ? turns : [turns[1], turns[0]];
      // Round the oval: its middle line, and the way out from it in the link's own plane.
      const rings = Array.from({ length: bends }, (_, k) => {
        const t = ((k + 0.5) / bends) * TAU;
        const out = add(scale(axis, Math.sin(t)), scale(w, Math.cos(t)));
        const at = add(c, add(scale(axis, Math.sign(Math.sin(t)) * (long / 2 - half) + Math.sin(t) * (half - wire)), scale(w, Math.cos(t) * (half - wire) * 1.1)));
        return Array.from({ length: sides }, (__, s) => {
          const u = ((s + 0.5) / sides) * TAU;
          const normal = add(scale(out, Math.cos(u)), scale(f, Math.sin(u)));
          return [add(at, scale(normal, wire)), normal];
        });
      });
      for (let k = 0; k < bends; k += 1) {
        for (let s = 0; s < sides; s += 1) {
          const four = [rings[k][s], rings[(k + 1) % bends][s], rings[(k + 1) % bends][(s + 1) % sides], rings[k][(s + 1) % sides]];
          quad(into, four.map(([p]) => p), four.reduce((sum, [, normal]) => add(sum, normal), [0, 0, 0]), undefined, four.map(([, normal]) => normal));
        }
      }
    }
  }
}

// A steel hook from `a` to `b`, the end of a chain or a strap: a short round bar, its ends domed.
const hook = (into, a, b, r = 0.008) => rod(into, a, b, r, 8, true);

// A round wire bent through the points, its last point drawn in to `tip` of its radius.
function wire(into, points, r, sides, tip = 1) {
  const last = points.length - 1;
  const flat = unit(cross(sub(points[1], points[0]), sub(points[last], points[1])));   // square to the bend
  const rings = points.map((p, i) => {
    const out = unit(cross(sub(points[Math.min(last, i + 1)], points[Math.max(0, i - 1)]), flat));
    return Array.from({ length: sides }, (_, k) => {
      const t = ((k + 0.5) / sides) * TAU;
      const normal = add(scale(out, Math.cos(t)), scale(flat, Math.sin(t)));
      return [add(p, scale(normal, i === last ? r * tip : r)), normal];
    });
  });
  for (let i = 0; i < last; i += 1) {
    for (let k = 0; k < sides; k += 1) {
      const four = [rings[i][k], rings[i + 1][k], rings[i + 1][(k + 1) % sides], rings[i][(k + 1) % sides]];
      quad(into, four.map(([p]) => p), four.reduce((sum, [, normal]) => add(sum, normal), [0, 0, 0]), undefined, four.map(([, normal]) => normal));
    }
  }
}

// A buckle or a plate w by h by d about `at`, its edges rounded, leaned over by `turn` toward +z.
const buckle = (into, w, h, d, at, r = 0.0055, turn = 0) => pour(into, roundedBox(w, h, d, r).rotateX(turn), at);

// A strap along the points, `wide` across, laid on faces with these outward normals (one for each
// leg), bent round its corners over `bend` metres: its face and its two edges, as its back is never seen.
function strap(into, points, normals, wide = 0.045, thick = 0.007, bend = 0.035) {
  const legs = points.slice(1).map((p, i) => sub(p, points[i]));
  const ways = legs.map(unit);
  const outs = normals.map((n, i) => unit(sub(n, scale(ways[i], n[0] * ways[i][0] + n[1] * ways[i][1] + n[2] * ways[i][2]))));
  // Across the strap on each leg, and where it turns from one leg to the next.
  const sides = ways.map((way, i) => unit(cross(way, outs[i])));
  const line = [[points[0], outs[0], sides[0]]];
  for (let i = 1; i < points.length - 1; i += 1) {
    if (!bend) {
      line.push([points[i], unit(add(outs[i - 1], outs[i])), unit(add(sides[i - 1], sides[i]))]);
      continue;
    }
    const d = Math.min(bend, Math.hypot(...legs[i - 1]) * 0.45, Math.hypot(...legs[i]) * 0.45);
    const a = sub(points[i], scale(ways[i - 1], d));
    const b = add(points[i], scale(ways[i], d));
    line.push([a, outs[i - 1], sides[i - 1]]);
    for (const t of [0.25, 0.5, 0.75]) line.push([lerp(lerp(a, points[i], t), lerp(points[i], b, t), t), unit(lerp(outs[i - 1], outs[i], t)), unit(lerp(sides[i - 1], sides[i], t))]);
    line.push([b, outs[i], sides[i]]);
  }
  line.push([points.at(-1), outs.at(-1), sides.at(-1)]);
  const at = ([p, n, side], s, up) => add(p, add(scale(side, (s * wide) / 2), scale(n, up * thick)));
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    quad(into, [at(a, -1, 1), at(a, 1, 1), at(b, 1, 1), at(b, -1, 1)], add(a[1], b[1]), undefined, [a[1], a[1], b[1], b[1]]);
    for (const s of [-1, 1]) quad(into, [at(a, s, -0.5), at(b, s, -0.5), at(b, s, 1), at(a, s, 1)], scale(a[2], s));
  }
}

// A small plate or a sewn label on a face toward the aisle on `side`, h high and w wide about [y, z]: its
// corners round, its edge rolled over `lift` out from the face, which lies `on(y, z)` out from x.
function tab(into, [x, y, z], side, h, w, r, lift, on) {
  const ring = (inset) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([up, along], n) => [0, 1, 2].map((k) => {
    const t = ((n + k / 2) * Math.PI) / 2;
    const [dy, dz] = [up * (h / 2 - r) + Math.cos(t) * (r - inset), along * (w / 2 - r) + Math.sin(t) * (r - inset)];
    return [dy, dz];
  }));
  const place = ([dy, dz], out) => [x - side * (on(dy, dz) + out), y + dy, z + dz];
  const [foot, top] = [ring(0), ring(Math.min(lift, r) * 0.6)];
  const ahead = [-side, 0, 0];
  const rim = foot.map((p, i) => unit([0, p[0] - top[i][0], p[1] - top[i][1]]));
  foot.forEach((p, i) => {
    const k = (i + 1) % foot.length;
    quad(into, [place(p, 0), place(foot[k], 0), place(top[k], lift), place(top[i], lift)], add(add(rim[i], rim[k]), ahead), undefined, [rim[i], rim[k], ahead, ahead]);
    if (i > 0 && k > 0) tri(into, place(top[0], lift), place(top[i], lift), place(top[k], lift), ahead);
  });
}

// A length of woven webbing from a to b, `wide` across and `thick` along `up`: its face crowned and
// rolled over at both edges, its back flat.
const WOVEN = [[-1, -0.5, [-1, 0]], [-0.9, 0.2, [-0.85, 0.53]], [-0.62, 0.5, [-0.22, 0.975]], [0.62, 0.5, [0.22, 0.975]], [0.9, 0.2, [0.85, 0.53]], [1, -0.5, [1, 0]]];
function webbing(into, a, b, wide, thick, up) {
  const side = unit(cross(sub(b, a), up));
  const at = (p, [s, t]) => add(p, add(scale(side, (s * wide) / 2), scale(up, t * thick)));
  const lit = ([, , [s, t]]) => add(scale(side, s), scale(up, t));
  for (let i = 1; i < WOVEN.length; i += 1) {
    const [p, q] = [WOVEN[i - 1], WOVEN[i]];
    quad(into, [at(a, p), at(b, p), at(b, q), at(a, q)], add(lit(p), lit(q)), undefined, [lit(p), lit(p), lit(q), lit(q)]);
  }
  quad(into, [at(a, WOVEN[0]), at(b, WOVEN[0]), at(b, WOVEN.at(-1)), at(a, WOVEN.at(-1))], scale(up, -1));
}

// A net of webbing over a rectangle: from `o`, `w` along u and `h` along v, diamonds `cell` across,
// each strap `wide` and `thick` along `normal`, the rising ones laid over the falling; the border
// straps `edge` wide over them all.
function net(into, o, u, v, w, h, cell, wide, thick, normal, edge = wide) {
  const at = (s, t) => add(o, add(scale(u, s), scale(v, t)));
  // Each strap a diagonal line s - t = k (rising) or s + t = k (falling), cut to the rectangle.
  const cut = (k, rising) => {
    const pts = [];
    for (const s of [0, w]) {
      const t = rising ? s - k : k - s;
      if (t >= 0 && t <= h) pts.push([s, t]);
    }
    for (const t of [0, h]) {
      const s = rising ? k + t : k - t;
      if (s > 0 && s < w) pts.push([s, t]);
    }
    return pts.length >= 2 ? pts.slice(0, 2) : null;
  };
  for (const rising of [true, false]) {
    const from = rising ? -h : 0;
    const to = rising ? w : w + h;
    for (let k = from + cell / 2; k < to; k += cell) {
      const line = cut(k, rising);
      const over = scale(normal, rising ? thick * 0.35 : -thick * 0.35);
      if (line) webbing(into, add(at(...line[0]), over), add(at(...line[1]), over), wide, thick, normal);
    }
  }
  const e = edge / 2;
  for (const [a, b, over] of [[[0, 0], [0, h], 0.5], [[w, 0], [w, h], 0.5], [[-e, 0], [w + e, 0], 0.8], [[-e, h], [w + e, h], 0.8]]) webbing(into, add(at(...a), scale(normal, thick * over)), add(at(...b), scale(normal, thick * over)), edge, thick * 1.6, normal);
}

// A folded seat's pan: a sling of webbing sewn in `rows` channels across, padded between the seams,
// facing -x from `x`, `half` its height and width off its middle.
function sling(into, [x, y, z], [high, wide], deep, rows = 4) {
  const [up, across_] = [rows * 5, 6];
  const out = (i, j) => {
    const v = i / up;
    const u = (2 * j) / across_ - 1;
    const pad = Math.sqrt(Math.abs(Math.sin(v * rows * Math.PI)));
    const edge = Math.sqrt(1 - Math.abs(u) ** 5 * 0.94);
    return deep * (0.25 + 0.75 * pad) * edge;
  };
  const at = (i, j) => [x - out(i, j), y + ((2 * i) / up - 1) * high, z + ((2 * j) / across_ - 1) * wide];
  const slope = (i, j) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(up, i + 1)];
    const [c, d] = [Math.max(0, j - 1), Math.min(across_, j + 1)];
    return unit([-1, -(out(b, j) - out(a, j)) / (((b - a) * 2 * high) / up), -(out(i, d) - out(i, c)) / (((d - c) * 2 * wide) / across_)]);
  };
  for (let i = 0; i < up; i += 1) {
    for (let j = 0; j < across_; j += 1) {
      const four = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      quad(into, four.map((p) => at(...p)), [-1, 0, 0], undefined, four.map((p) => slope(...p)));
    }
  }
}

///////////////
// The hold's section
///////////////

// The hold's section as a line of points round it from the starboard foot of the wall, up, over the
// roof and down to the port foot: [x, y] each, the inward normal of the stretch from each point to
// the next (legs), and the inward normal at each point. Straight walls, rounded shoulders, a flat
// roof. Points 0 to 3 are the starboard wall, 3 to 11 its shoulder, 12 the roof's middle, 13 to 21 the
// port shoulder and 21 to 24 the port wall.
function section() {
  const points = [];
  for (const y of [DECK, DECK + 0.5, DECK + 1.0]) points.push([X0, y]);
  const arc = (cx, a0, a1) => {
    for (let i = 0; i <= 8; i += 1) {
      const a = a0 + ((a1 - a0) * i) / 8;
      points.push([cx + CORNER * Math.cos(a), WALL_TOP + CORNER * Math.sin(a)]);
    }
  };
  arc(X0 + CORNER, Math.PI, Math.PI / 2);
  points.push([0, ROOF]);
  arc(X1 - CORNER, Math.PI / 2, 0);
  for (const y of [DECK + 1.0, DECK + 0.5, DECK]) points.push([X1, y]);
  const legs = points.slice(0, -1).map((p, i) => {
    const q = points[i + 1];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
  });
  const normals = points.map((_, i) => {
    const a = legs[Math.max(0, i - 1)];
    const b = legs[Math.min(legs.length - 1, i)];
    const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
    return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
  });
  return { points, legs, normals };
}
const SECTION = section();
const P = SECTION.points;
// The points the hoops are drawn between: the walls and the roof each in one stretch.
const DRAWN = P.map((_, i) => i).filter((i) => ![1, 2, 12, 22, 23].includes(i));
// The hoops turn round the shoulders in twice as many steps as the section: each stretch between two
// drawn points as its ends' [x, y] and inward normals.
const BENT = DRAWN.slice(1).flatMap((k, n) => {
  const i = DRAWN[n];
  const [from, to] = [i, k].map((at) => [P[at], SECTION.normals[at]]);
  const cx = P[i][0] < 0 ? X0 + CORNER : X1 - CORNER;
  if (k !== i + 1) return [[from, to]];
  const normal = unit([...add([...from[1], 0], [...to[1], 0])]).slice(0, 2);
  const mid = [[cx - normal[0] * CORNER, WALL_TOP - normal[1] * CORNER], normal];
  return [[from, mid], [mid, to]];
});
// How far round the section each point is, in metres, so the lining's stitching runs on over the shoulders.
const ROUND = P.reduce((far, p, i) => [...far, i ? far[i - 1] + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0], []);
// The points a stringer runs along, and the lining round the section: held flat behind each stringer and
// at the foot of the walls, and full between them, so a stringer stands straight off it. Each place is
// its [x, y], its inward normal, how far round it is and how much of the swell it takes (0 or 1).
const STRINGERS = [1, 2, 3, 7, 11, 13, 17, 21, 22, 23];
const LINED = P.flatMap((p, i) => {
  if (i === 12) return [];
  const here = { p, normal: SECTION.normals[i], far: ROUND[i], swell: STRINGERS.includes(i) || !P[i - 1] || !P[i + 1] ? 0 : 1 };
  const next = i === 11 ? 13 : i + 1;
  if (!P[next] || (i > 2 && i < 21 && i !== 11)) return [here];
  const inset = 0.1 / (ROUND[next] - ROUND[i]);
  return [here, ...[inset, 1 - inset].map((t) => ({ p: lerp([...p, 0], [...P[next], 0], t).slice(0, 2), normal: SECTION.legs[i], far: ROUND[i] + (ROUND[next] - ROUND[i]) * t, swell: 1 }))];
});
// A point of the section at z, set in by `inset` along its normal.
const onWall = (i, z, inset = 0, normal = SECTION.normals[i]) => [P[i][0] + normal[0] * inset, P[i][1] + normal[1] * inset, z];
// The shut ramp's inner face at height y: its z.
const shutZ = (y) => RAMP.hinge[2] + (y - RAMP.hinge[1]) * SHUT;

///////////////
// Painters
///////////////

// Lines of lettering fitted to a plate: [words, share of the height, colour], each kept inside
// `fill` of its width.
function plate(lines, o = {}) {
  return (pen, w, h) => {
    if (o.back) {
      pen.fillStyle = o.back;
      pen.fillRect(0, 0, w, h);
    }
    if (o.edge) {
      pen.strokeStyle = o.edge;
      pen.lineWidth = Math.max(2, h * 0.05);
      pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
    }
    const total = lines.reduce((sum, [, size]) => sum + size * 1.2, 0);
    let y = h * (0.5 - total / 2);
    for (const [words, size, color] of lines) {
      y += h * size * 0.6;
      pen.font = fitFont(pen, words, w * (o.fill ?? 0.84), Math.round(h * size), o.face ?? STENCIL, o.weight ?? 700);
      pen.fillStyle = color;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText(words, w / 2, y);
      y += h * size * 0.6;
    }
  };
}

// The lining's quilting, one repeat of it: grey cushions stitched in diamonds.
function quilting(pen, w, h) {
  pen.fillStyle = '#A2A8A7';
  pen.fillRect(0, 0, w, h);
  for (const [wide, dark] of [[0.045, 0.09], [0.013, 0.32]]) {
    pen.strokeStyle = `rgba(66, 72, 71, ${dark})`;
    pen.lineWidth = w * wide;
    for (let k = -w; k <= w * 2; k += w / 4) {
      pen.beginPath();
      pen.moveTo(k - w, -h);
      pen.lineTo(k + w, h);
      pen.moveTo(k - w, h * 2);
      pen.lineTo(k + w, 0);
      pen.stroke();
    }
  }
}

// The same repeat as a normal map: each diamond a cushion sinking to its stitches.
function cushions(size = 128) {
  const high = (x, y) => Math.sqrt(Math.abs(Math.sin(((x + y) / size) * 4 * Math.PI) * Math.sin(((x - y) / size) * 4 * Math.PI)) + 0.02);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const n = unit([(high(x - 1, y) - high(x + 1, y)) * 1.7, (high(x, y - 1) - high(x, y + 1)) * 1.7, 1]);
      data.set([...n.map((v) => Math.round(127.5 * (v + 1))), 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

// A strip lamp's lens: brightest along its middle, where the tube is, and falling off to its rim.
function lens(pen, w, h) {
  pen.fillStyle = '#C9BFA6';
  pen.fillRect(0, 0, w, h);
  for (const [inset, light] of [[0.08, '#DCD2BA'], [0.17, '#EDE4CE'], [0.27, '#FAF3E3'], [0.38, '#FFFDF6']]) {
    pen.fillStyle = light;
    pen.fillRect(w * inset * 0.22, h * inset, w * (1 - inset * 0.44), h * (1 - inset * 2));
  }
}

// A sign that is a painted plate, not a lamp: lit by the room, with a plate's worn enamel.
function plated(made) {
  const { map } = made.material;
  made.material.dispose();
  made.material = wear(Object.assign(std('#FFFFFF', { rough: 0.6, flat: false }), { map }), { ...USED, ...FINISH.placard });
  return made;
}

// A crate's stencils, dark on its boards: the registration, what is in it, and two arrows this
// way up.
function crateMarks(words) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = 'rgba(28, 24, 18, 0.85)';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = fitFont(pen, 'MT-18', w * 0.7, Math.round(h * 0.3), STENCIL, 700);
    pen.fillText('MT-18', w / 2, h * 0.3);
    pen.font = fitFont(pen, words, w * 0.8, Math.round(h * 0.13), STENCIL, 700);
    pen.fillText(words, w / 2, h * 0.58);
    for (const x of [0.25, 0.75]) {
      pen.beginPath();
      pen.moveTo(w * x, h * 0.7);
      pen.lineTo(w * (x + 0.07), h * 0.8);
      pen.lineTo(w * (x + 0.025), h * 0.8);
      pen.lineTo(w * (x + 0.025), h * 0.9);
      pen.lineTo(w * (x - 0.025), h * 0.9);
      pen.lineTo(w * (x - 0.025), h * 0.8);
      pen.lineTo(w * (x - 0.07), h * 0.8);
      pen.closePath();
      pen.fill();
    }
  };
}

// A water bladder's end: a blue ring round the hub and its contents lettered round it in blue.
function bladderEnd(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const r = Math.min(w, h) / 2;
  pen.strokeStyle = 'rgba(70, 110, 170, 0.9)';
  pen.lineWidth = r * 0.09;
  pen.beginPath();
  pen.arc(cx, cy, r * 0.6, 0, TAU);
  pen.stroke();
  pen.fillStyle = 'rgba(70, 110, 170, 0.9)';
  pen.font = `700 ${Math.round(r * 0.17)}px ${STENCIL}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const words = 'POTABLE WATER  -  MT-18  -  POTABLE WATER  -  ';
  for (let i = 0; i < words.length; i += 1) {
    const a = (i / words.length) * TAU - Math.PI / 2;
    pen.save();
    pen.translate(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    pen.rotate(a + Math.PI / 2);
    pen.fillText(words[i], 0, 0);
    pen.restore();
  }
}

// A drum's label: white, a red hazard diamond, its contents.
function drumLabel(words) {
  return (pen, w, h) => {
    pen.fillStyle = '#E9ECE6';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#C8261C';
    pen.save();
    pen.translate(w * 0.2, h * 0.5);
    pen.rotate(Math.PI / 4);
    pen.fillRect(-h * 0.24, -h * 0.24, h * 0.48, h * 0.48);
    pen.restore();
    pen.fillStyle = '#1E2226';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = fitFont(pen, words[0], w * 0.56, Math.round(h * 0.32), STENCIL, 700);
    pen.fillText(words[0], w * 0.64, h * 0.36);
    pen.font = fitFont(pen, words[1], w * 0.56, Math.round(h * 0.2), STENCIL, 700);
    pen.fillText(words[1], w * 0.64, h * 0.72);
  };
}

// The ramp lever's plate: CARGO RAMP, the slot the lever runs in, and UP over DOWN with arrows by
// its two stops.
function leverPlate(pen, w, h) {
  pen.fillStyle = '#20262B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#E8C21E';
  pen.lineWidth = h * 0.04;
  pen.strokeRect(pen.lineWidth / 2, pen.lineWidth / 2, w - pen.lineWidth, h - pen.lineWidth);
  pen.fillStyle = '#EEF2F4';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, 'CARGO RAMP', w * 0.84, Math.round(h * 0.17), STENCIL, 700);
  pen.fillText('CARGO RAMP', w / 2, h * 0.14);
  pen.textAlign = 'left';
  for (const [words, y, dir] of [['UP', 0.36, -1], ['DOWN', 0.86, 1]]) {
    pen.font = fitFont(pen, words, w * 0.3, Math.round(h * 0.13), STENCIL, 700);
    pen.fillText(words, w * 0.62, h * y);
    pen.beginPath();
    pen.moveTo(w * 0.56, h * (y - dir * 0.05));
    pen.lineTo(w * 0.5, h * (y + dir * 0.05));
    pen.lineTo(w * 0.44, h * (y - dir * 0.05));
    pen.closePath();
    pen.fill();
  }
  pen.fillStyle = '#0A0C0E';
  pen.fillRect(w * 0.16, h * 0.32, w * 0.12, h * 0.6);
}

// The floor stencil by the hatch: keep the aisle clear, in yellow.
function aisleStencil(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(227, 181, 34, 0.92)';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = fitFont(pen, 'KEEP AISLE CLEAR', w * 0.9, Math.round(h * 0.5), STENCIL, 700);
  pen.fillText('KEEP AISLE CLEAR', w / 2, h / 2);
}

///////////////
// The room
///////////////

// Everything below adds to the heaps of the room's materials, `b`, and the cargo's, `c`; each heap
// is made one mesh at the end.

// The shell: the deck, the lining pillowed between the hoops, the hoops and their flanges, the
// stringers, the kick strip at the foot of each wall, and the jamb round the ramp's opening back to
// where the shut ramp meets it, with a seal strip each side outside the ramp's edges.
function shell(b) {
  cube(b.deck, X1 - X0, 0.08, Z1 - Z0, 0, DECK - 0.04, (Z0 + Z1) / 2, ['-v']);
  const rows = [Z0, ...HOOPS.slice().reverse(), Z1];
  const zs = [];
  for (let i = 0; i < rows.length - 1; i += 1) zs.push([rows[i], 0], [(rows[i] + rows[i + 1]) / 2, PILLOW]);
  zs.push([Z1, 0]);
  for (let n = 1; n < LINED.length; n += 1) {
    const [one, two] = [LINED[n - 1], LINED[n]];
    const on = ({ p, normal, swell }, z, inset) => [p[0] + normal[0] * inset * swell, p[1] + normal[1] * inset * swell, z];
    for (let j = 0; j < zs.length - 1; j += 1) {
      const [za, ia] = zs[j];
      const [zb, ib] = zs[j + 1];
      quad(b.quilt, [on(one, za, ia), on(two, za, ia), on(two, zb, ib), on(one, zb, ib)], [...add([...one.normal, 0], [...two.normal, 0])], [[za, one.far], [za, two.far], [zb, two.far], [zb, one.far]]);
    }
  }
  // The hoops: a web standing off the lining and a wider flange on its inner edge, its rims rounded,
  // each run round the section in one piece. The aft one, at the ramp's opening, and the forward one,
  // at the bulkhead, are heavier. The flange's back faces the lining and is never seen, so it is left off.
  for (const [z, k] of [...HOOPS.map((z) => [z, 1]), [Z0 + 0.05, 1.5], [Z1 - 0.05, 1.3]]) {
    const d = HOOP.deep * k;
    const [web, rim, top, r] = [HOOP.wide / 2, (HOOP.flange * k) / 2, d + 0.016, 0.011];
    for (const ends of BENT) {
      const inward = ends.map(([, normal]) => [...normal, 0]);
      const on = (e, [dz, inset]) => [ends[e][0][0] + inward[e][0] * inset, ends[e][0][1] + inward[e][1] * inset, z + dz];
      const strip = (from, to, lean, normals) => {
        const corners = [on(0, from), on(1, from), on(1, to), on(0, to)];
        quad(b.frame, corners, add(scale(inward[0], lean[0]), [0, 0, lean[1]]), undefined, normals);
      };
      strip([-rim + r, top], [rim - r, top], [1, 0], [inward[0], inward[1], inward[1], inward[0]]);
      for (const s of z > Z1 - 0.1 ? [-1] : [-1, 1]) {      // the forward one's far side is against the bulkhead
        strip([s * web, 0], [s * web, d], [0, s]);
        strip([s * rim, d], [s * rim, top - r], [0, s]);
        strip([s * rim, top - r], [s * (rim - r), top], [1, s], [[0, 0, s], [0, 0, s], inward[1], inward[0]]);
      }
    }
  }
  for (const i of STRINGERS) bar(b.frame, onWall(i, Z0 + 0.02, 0.03), onWall(i, Z1 - 0.02, 0.03), 0.04, 0.05, [...SECTION.normals[i], 0]);
  for (const side of [-1, 1]) cube(b.dark, 0.04, 0.12, Z1 - Z0, side * (X1 - 0.02), DECK + 0.06, (Z0 + Z1) / 2);
  const back = (y) => Math.min(Z0, shutZ(y) + 0.01);
  for (let i = 0; i < P.length - 1; i += 1) {
    const leg = SECTION.legs[i];
    quad(b.seal, [onWall(i, Z0), onWall(i + 1, Z0), onWall(i + 1, back(P[i + 1][1])), onWall(i, back(P[i][1]))], [leg[0], leg[1], 0]);
  }
  for (const side of [-1, 1]) {
    const x0 = side * (RAMP.half + 0.005);
    const x1 = side * X1;
    const top = WALL_TOP + Math.sqrt(CORNER * CORNER - (RAMP.half - (X1 - CORNER)) ** 2);
    const z = (y) => shutZ(y) + 0.012;
    quad(b.seal, [[x0, DECK, z(DECK)], [x1, DECK, z(DECK)], [x1, top, z(top)], [x0, top, z(top)]], [0, 0, 1]);
  }
}

// Whether the deck at z on `side`, out past the aisle, lies under cargo that hides it: the rings and
// rollers there are left out.
const COVERED = { '-1': [[-3.12, -2.33], [-4.5, -3.45], [-6.42, -4.82]], 1: [[-6.74, -4.45]] };
const under = (side, z) => COVERED[side].some(([aft, fore]) => z > aft && z < fore);

// A tie-down ring in its round cup, flush in the deck.
function cupRing(b, x, z) {
  disc(b.dark, [x, DECK + 0.002, z], 0.06, [0, 1, 0], 12);
  turned(b.ring, [x, DECK, z], [0, 1, 0], [[0.047, 0.002], [0.041, 0.013], [0.032, 0.009]], 12);
}

// A strap's foot in the deck ring at [x, z]: the ring's bail pulled up toward `to`, where the strap comes
// from, a steel hook through it and the bar at the hook's head, `wide` across, that the strap is sewn
// round. The strap's face looks along `face`. Returns where the strap starts.
function strapFoot(b, [x, z], to, face, wide) {
  const c = [x, DECK + 0.004, z];
  const up = unit(sub(to, c));
  const across_ = unit(cross(up, face));
  const out = cross(across_, up);
  const at = (s, t, n) => add(c, add(add(scale(across_, s), scale(up, t)), scale(out, n)));
  wire(b.ring, Array.from({ length: 6 }, (_, i) => at(0.029 * Math.cos((i / 5) * Math.PI), 0.052 * Math.sin((i / 5) * Math.PI) ** 0.8, 0)), 0.0055, 4);
  wire(b.steel, [at(0, 0.104, 0), at(0, 0.066, 0.013), at(0, 0.042, 0.011), at(0, 0.036, -0.004), at(0, 0.054, -0.015)], 0.0062, 5, 0.4);
  rod(b.steel, at(-wide / 2 - 0.008, 0.106, 0), at(wide / 2 + 0.008, 0.106, 0), 0.0075, 8, true);
  return at(0, 0.1, 0.004);
}

// The deck's fittings: the two roller tracks, the tie-down rings on the half-metre grid in their
// round cups, the aisle's yellow edges, the red hinge line and corner marks at the ramp's foot,
// and the hinge's fixed knuckles along the deck's aft edge.
function deck(b) {
  const y = DECK;
  for (const side of [-1, 1]) {
    const x = side * TRACK;
    quad(b.channel, [[x - 0.065, y + 0.002, Z0 + 0.05], [x + 0.065, y + 0.002, Z0 + 0.05], [x + 0.065, y + 0.002, Z1 - 0.15], [x - 0.065, y + 0.002, Z1 - 0.15]], [0, 1, 0]);
    for (const dx of [-0.065, 0.065]) bar(b.steel, [x + dx, y + 0.017, Z0 + 0.05], [x + dx, y + 0.017, Z1 - 0.15], 0.018, 0.034);
    for (let z = Z0 + 0.15; z < Z1 - 0.2; z += 0.2) if (!under(side, z)) rod(b.steel, [x - 0.055, y + 0.022, z], [x + 0.055, y + 0.022, z], 0.021, 6);
  }
  for (const x of [-1.0, -0.5, 0, 0.5, 1.0]) {
    for (let z = -2.25; z > Z0 + 0.2; z -= 0.5) {
      if (Math.abs(x) === 1 && under(x, z)) continue;
      cupRing(b, x, z);
    }
  }
  cupRing(b, 0.5, CASE_Z);                          // one more between them, for the yellow case's strap
  for (const side of [-1, 1]) {
    const x = side * HOLD.aisle;
    quad(b.aisle, [[x - 0.02, y + 0.003, Z0 + 0.3], [x + 0.02, y + 0.003, Z0 + 0.3], [x + 0.02, y + 0.003, Z1 - 0.1], [x - 0.02, y + 0.003, Z1 - 0.1]], [0, 1, 0]);
  }
  quad(b.red, [[-RAMP.half, y + 0.003, Z0 + 0.02], [RAMP.half, y + 0.003, Z0 + 0.02], [RAMP.half, y + 0.003, Z0 + 0.08], [-RAMP.half, y + 0.003, Z0 + 0.08]], [0, 1, 0]);
  for (const side of [-1, 1]) {
    const x = side * 0.95;
    const inward = x - side * 0.25;
    quad(b.red, [[x - 0.03, y + 0.003, Z0 + 0.22], [x + 0.03, y + 0.003, Z0 + 0.22], [x + 0.03, y + 0.003, Z0 + 0.5], [x - 0.03, y + 0.003, Z0 + 0.5]], [0, 1, 0]);
    quad(b.red, [[Math.min(x, inward), y + 0.003, Z0 + 0.22], [Math.max(x, inward), y + 0.003, Z0 + 0.22], [Math.max(x, inward), y + 0.003, Z0 + 0.28], [Math.min(x, inward), y + 0.003, Z0 + 0.28]], [0, 1, 0]);
  }
  const [, hy, hz] = RAMP.hinge;
  for (const x of [-1.0, -0.4, 0.2, 0.8]) tube(b.steel, [x - 0.1, hy, hz], [x + 0.1, hy, hz], 0.045, 0.045, 10);
  cube(b.dark, RAMP.half * 2 + 0.1, 0.06, 0.06, 0, hy - 0.045, hz + 0.03);
}

// The roof: strip lamps in housings along both shoulders between the hoops, cable trays with their
// cable runs hung under the hoops either side of the middle, and lamps low at the foot of the walls where they are clear
// of the cargo.
function roof(b) {
  const bays = [Z1, ...HOOPS, Z0];
  for (let i = 0; i < bays.length - 1; i += 1) {
    const z = (bays[i] + bays[i + 1]) / 2;
    for (const at of [9, 15]) {
      const n = SECTION.normals[at];
      const up = [n[0], n[1], 0];
      bar(b.frame, onWall(at, z - 0.22, 0.04), onWall(at, z + 0.22, 0.04), 0.1, 0.05, up);
      bar(b.lamp, onWall(at, z - 0.2, 0.066), onWall(at, z + 0.2, 0.066), 0.065, 0.006, up);
    }
  }
  // Clear under the hoops' flanges, and between the heavier hoops at the two ends.
  const HUNG = ROOF - 0.15;
  const ends = [Z0 + 0.15, Z1 - 0.13];
  for (const x of [-0.3, 0.3]) {
    // A tray folded from sheet: its floor, a rounded bend each side and a lip standing up from it.
    const tray = [[-0.07, 0.03], [-0.07, 0], [-0.058, -0.01], [0.058, -0.01], [0.07, 0], [0.07, 0.03]];
    for (let i = 1; i < tray.length; i += 1) {
      const [[xa, ya], [xb, yb]] = [tray[i - 1], tray[i]];
      const at = ([dx, dy], z) => [x + dx, HUNG + dy, z];
      const [na, nb] = [i === 2 ? [-1, 0, 0] : [0, -1, 0], i === 4 ? [1, 0, 0] : [0, -1, 0]];
      quad(b.steel, [at([xa, ya], ends[0]), at([xb, yb], ends[0]), at([xb, yb], ends[1]), at([xa, ya], ends[1])], [yb - ya, xa - xb, 0], undefined, i === 2 || i === 4 ? [na, nb, nb, na] : null);
    }
    for (const dx of [-0.04, 0, 0.04]) rod(b.cable, [x + dx, HUNG + 0.012, ends[0]], [x + dx, HUNG + 0.012, ends[1]], 0.013, 5);
    // A saddle under it at each hoop, its two ends up against the hoop's flange.
    const saddle = [[-0.072, ROOF - 0.105], [-0.072, HUNG - 0.003], [-0.063, HUNG - 0.012], [0.063, HUNG - 0.012], [0.072, HUNG - 0.003], [0.072, ROOF - 0.105]];
    for (const z of HOOPS) strap(b.steel, saddle.map(([dx, y]) => [x + dx, y, z]), [[-1, 0, 0], [-1, -1, 0], [0, -1, 0], [1, -1, 0], [1, 0, 0]], 0.04, 0.005, 0);
  }
  for (const [x, z] of [[X1, -2.5], [X1, -3.7], [X0, -4.7], [X1, -6.85], [X0, -6.85]]) {
    const s = Math.sign(x);
    cube(b.frame, 0.06, 0.1, 0.34, x - s * 0.07, DECK + 0.2, z);
    quad(b.lamp, [[x - s * 0.101, DECK + 0.165, z - 0.15], [x - s * 0.101, DECK + 0.165, z + 0.15], [x - s * 0.101, DECK + 0.235, z + 0.15], [x - s * 0.101, DECK + 0.235, z - 0.15]], [-s, 0, 0]);
  }
}

// The red web seats folded up against the port wall from just aft of the bulkhead: the seat rail
// along the wall, the red web net of their backs, each seat's pan standing on edge before it with
// its tube frame and folded legs, and a lap belt hanging from it.
function seats(b) {
  const x = X1 - HOOP.deep - 0.03;                  // the seat rail and the back net, just inside the hoops
  const z0 = -4.35;
  const z1 = -2.35;
  const low = DECK + 0.42;
  const high = DECK + 0.98;
  rod(b.steel, [x, high, z0], [x, high, z1], 0.018, 8);
  rod(b.steel, [x, low, z0], [x, low, z1], 0.014, 8);
  net(b.web, [x + 0.004, low, z0], [0, 0, 1], [0, 1, 0], z1 - z0, high - low, 0.13, 0.026, 0.008, [-1, 0, 0], 0.04);
  const n = 4;
  const each = (z1 - z0) / n;
  for (let i = 0; i < n; i += 1) {
    const za = z0 + each * i + 0.03;
    const zb = za + each - 0.06;
    const px = x - 0.07;
    sling(b.web, [px + 0.006, low + 0.22, (za + zb) / 2], [0.2, (zb - za) / 2], 0.033);
    rod(b.steel, [px - 0.02, low + 0.42, za], [px - 0.02, low + 0.42, zb], 0.014, 6);
    for (const z of [za, zb]) {
      rod(b.steel, [px - 0.02, low + 0.02, z], [px - 0.02, low + 0.42, z], 0.014, 6);
      rod(b.steel, [px - 0.045, low + 0.06, z], [px - 0.045, low + 0.38, z], 0.01, 6, true);
    }
    const zc = (za + zb) / 2;
    strap(b.belt, [[px - 0.026, low + 0.41, zc - 0.08], [px - 0.031, low + 0.16, zc - 0.1]], [[-1, 0, 0]], 0.035, 0.005);
    buckle(b.steel, 0.012, 0.05, 0.045, [px - 0.035, low + 0.14, zc - 0.1], 0.005);
  }
  for (const z of [z0, z1]) bar(b.steel, [x, low - 0.02, z], [x, high + 0.02, z], 0.04, 0.03, [-1, 0, 0]);
}

// One stack of soft bags on a low pallet against the wall on `side` (-1 starboard, 1 port), from z0
// forward, `rows` along the hold and `high` deep: each bag with its own olive handle straps and a
// pale label pocket, the stack strapped down over its top, its back foot tucked in the pallet and its front on the deck.
function bags(b, c, side, z0, rows, high) {
  const half = [0.25, 0.2, 0.2];
  const xc = side * (OUT - half[0]);
  const zEnd = z0 + rows * 0.42;
  cube(c.pallet, half[0] * 2 + 0.04, 0.06, zEnd - z0 + 0.04, xc, DECK + 0.03, (z0 + zEnd) / 2);
  cube(c.pallet, 0.02, 0.03, zEnd - z0 + 0.06, xc - side * (half[0] + 0.03), DECK + 0.075, (z0 + zEnd) / 2);
  for (let r = 0; r < rows; r += 1) {
    for (let k = 0; k < high; k += 1) {
      const at = [xc, DECK + 0.06 + half[1] + k * 0.4, z0 + 0.21 + r * 0.42];
      const hidden = [k > 0 && '-y', k < high - 1 && '+y', r > 0 && '-z', r < rows - 1 && '+z'].filter(Boolean);
      sack(c.bag, at, half, 0.03, 0.05, [side < 0 ? '-x' : '+x', ...(k === 0 ? ['-y'] : [])], hidden);
      // The handle straps lie on the bag's swell, [across the face, out from the bag's middle].
      const lie = [[-0.199, 0.214], [-0.176, 0.25], [-0.14, 0.264], [0, 0.275], [0.14, 0.264], [0.176, 0.25], [0.199, 0.214]];
      // Where a side of the bag is open to view they run on round it and are tucked in behind.
      const round = [[0.2125, 0.185], [0.229, 0], [0.209, -0.235]];
      const handle = (low, high_, place, away) => {
        const line = [...(low ? round.map(([t, out]) => [-t, out]).reverse() : []), ...lie, ...(high_ ? round : [])];
        const facing = line.slice(1).map(([t, out], n) => (Math.min(out, line[n][1]) > 0.21 ? [-side, 0, 0] : away.map((v) => v * Math.sign(t))));
        strap(b.strap, line.map(([t, out]) => place(at[0] - side * out, t)), facing, 0.035, 0.006, 0);
      };
      handle(false, k === high - 1, (x, t) => [x, at[1] + t, at[2] + 0.06], [0, 1, 0]);
      handle(r === 0, r === rows - 1, (x, t) => [x, at[1] + 0.06, at[2] + t], [0, 0, 1]);
      // The label lies on the swell between the straps, the buckle over their crossing.
      const full = (t) => 1 - (Math.abs(t) / 0.15) * 0.5625;
      tab(b.label, [at[0], at[1] - 0.08, at[2] - 0.006], side, 0.08, 0.085, 0.012, 0.004, (y, z) => 0.251 + 0.03 * full(y - 0.08) * full(z - 0.006));
      tab(b.steel, [at[0], at[1] + 0.06, at[2] + 0.06], side, 0.044, 0.044, 0.01, 0.009, () => 0.279);
    }
  }
  const top = DECK + 0.06 + high * 0.4 + 0.035;
  const aisle = xc - side * (half[0] + 0.04);
  for (let r = 0; r < rows; r += 1) {
    const z = z0 + 0.21 + r * 0.42 - 0.08;
    // Down the aisle side to the next ring aft on the grid; at the back it ends behind the top bag, out of sight.
    const edge = [aisle, top, z];
    const start = strapFoot(b, [side * 0.5, -0.25 - 0.5 * Math.ceil((-0.25 - z) / 0.5)], edge, [-side, 0, 0], 0.05);
    strap(b.strap, [start, edge, [side * (OUT - 0.06), top - 0.018, z], [side * (OUT - 0.002), top - 0.05, z]], [[-side, 0, 0], [0, 1, 0], [side, 1, 0]], 0.05, 0.008);
    const [bx, by, bz] = lerp(start, edge, 0.38);
    buckle(b.steel, 0.022, 0.09, 0.07, [bx - side * 0.012, by, bz], 0.008, Math.atan2(z - start[2], top - start[1]));
  }
}

// A crate, w across the hold, h high, d along it, at [x, y, z] (y its foot): boards, a darker
// batten along every edge but the hidden one at the wall's foot, and its stencils on the aisle face.
function crate(b, c, zone, w, h, d, at, words, side) {
  const [x, y, z] = at;
  cube(c.crate, w, h, d, x, y + h / 2, z);
  const t = 0.035;
  const e = 0.006;
  for (const s of [-1, 1]) {
    for (const q of [-1, 1]) {
      cube(b.batten, w + 2 * e, t, t, x, y + h / 2 + q * (h / 2 - t / 2 + e), z + s * (d / 2 - t / 2 + e));
      cube(b.batten, t, h + 2 * e, t, x + s * (w / 2 - t / 2 + e), y + h / 2, z + q * (d / 2 - t / 2 + e));
      if (s === side && q < 0) continue;            // against the wall, where only the top one shows
      cube(b.batten, t, t, d + 2 * e, x + s * (w / 2 - t / 2 + e), y + h / 2 + q * (h / 2 - t / 2 + e), z);
    }
  }
  sign(zone, d * 0.8, h * 0.8, crateMarks(words), { x: x - side * (w / 2 + 0.008), y: y + h / 2, z, ry: -side * Math.PI / 2, ppm: 260, transparent: true });
}

// A blue drum standing at [x, z]: its body, two rolling hoops, the top's rim and bung, and a label
// on its aisle side.
function drum(b, c, zone, x, z, side, words) {
  const r = 0.27;
  const h = 0.88;
  tube(c.drum, [x, DECK, z], [x, DECK + h, z], r, r, 28);
  disc(c.drum, [x, DECK + h - 0.012, z], r - 0.01, [0, 1, 0], 28);
  for (const k of [0.33, 0.66]) turned(b.drumRim, [x, DECK + h * k, z], [0, 1, 0], [[r - 0.001, -0.02], [r + 0.012, 0], [r - 0.001, 0.02]], 28);
  turned(b.drumRim, [x, DECK + h, z], [0, 1, 0], [[r - 0.001, -0.022], [r + 0.007, -0.006], [r + 0.003, 0.01], [r - 0.012, -0.012]], 28);
  tube(b.steel, [x + 0.12, DECK + h - 0.012, z + 0.05], [x + 0.12, DECK + h + 0.008, z + 0.05], 0.031, 0.028, 16);
  disc(b.steel, [x + 0.12, DECK + h + 0.008, z + 0.05], 0.028, [0, 1, 0], 16);
  const label = plated(sign(zone, 0.22, 0.14, drumLabel(words), { x: x - side * (r + 0.004), y: DECK + h * 0.5, z, ry: -side * Math.PI / 2, ppm: 600 }));
  // The label bent round the drum it is stuck to.
  label.geometry.dispose();
  label.geometry = new THREE.CylinderGeometry(r + 0.002, r + 0.002, 0.14, 6, 1, true, -0.11 / r, 0.22 / r).translate(0, 0, -r - 0.002);
}

// A water bladder lying across the hold on the port side, its axis along x, at [y, z] of its
// middle: a fat soft cylinder with rounded ends, the aisle end's bronze hub plate and boss, and its
// lettering. Returns the boss, where its chains are shackled.
function bladder(b, c, zone, y, z) {
  const r = 0.36;
  const [xa, xb] = [OUT - 0.55, OUT];
  const long = xb - xa;
  disc(c.bladder, [xa, y, z], 0.29, [-1, 0, 0], 40);
  turned(c.bladder, [xa, y, z], [1, 0, 0], [[0.29, 0], [0.327, 0.012], [0.35, 0.036], [r, 0.08], [r, long - 0.07], [0.33, long]], 40, true);
  for (const x of [xa + 0.1, xb - 0.12]) tube(b.stain, [x, y, z], [x + 0.05, y, z], r + 0.004, r + 0.004, 40);
  disc(b.hub, [xa - 0.006, y, z], 0.17, [-1, 0, 0], 40);
  turned(b.hub, [xa - 0.05, y, z], [1, 0, 0], [[0.05, 0], [0.058, 0.008], [0.07, 0.044]], 20);
  disc(b.steel, [xa - 0.05, y, z], 0.05, [-1, 0, 0], 20);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    const bolt = [xa - 0.006, y + Math.cos(a) * 0.13, z + Math.sin(a) * 0.13];
    tube(b.steel, bolt, add(bolt, [-0.013, 0, 0]), 0.014, 0.012, 6);
    disc(b.steel, add(bolt, [-0.013, 0, 0]), 0.012, [-1, 0, 0], 6);
  }
  sign(zone, 0.62, 0.62, bladderEnd, { x: xa - 0.003, y, z, ry: -Math.PI / 2, ppm: 400, transparent: true });
  return [xa - 0.05, y, z];
}

// A tensioner on a chain at `at`, along the chain's way: a steel body with its lever and red grip.
function tensioner(b, at, way) {
  const axis = unit(way);
  const [one, two] = across(axis);
  block(b.steel, at, [axis, one, two], [0.08, 0.018, 0.018]);
  bar(b.steel, add(at, scale(one, 0.025)), add(add(at, scale(axis, 0.07)), scale(one, 0.08)), 0.015, 0.012, two);
  block(b.red, add(add(at, scale(axis, 0.07)), scale(one, 0.08)), [axis, one, two], [0.025, 0.012, 0.012]);
}

// A chain down to the floor ring at `ring` from the last of the points it is laid over, with its
// tensioner most of the way down and the hook into the ring.
function chainDown(b, ring, ...over) {
  const end = [ring[0], DECK + 0.02, ring[2]];
  const a = over.at(-1);
  chain(b.chain, ...over, lerp(a, end, 0.64));
  tensioner(b, lerp(a, end, 0.72), sub(end, a));
  chain(b.chain, lerp(a, end, 0.8), end);
  hook(b.steel, add(end, [0, -0.014, 0]), add(end, [0, 0.03, 0]));
}

// Every piece of cargo, held down along both walls with the aisle (|x| under HOLD.aisle) clear.
// Starboard, from forward: a stack of soft bags, two crates with a smaller one on top under
// chains, three blue drums banded and chained. Port: the yellow case by the folded seats, three
// water bladders chained in a pyramid, and a second stack of bags.
function cargo(b, c, zone) {
  const S = -1;
  bags(b, c, S, -3.15, 2, 3);
  const cx = S * (OUT - 0.29);
  crate(b, c, zone, 0.58, 0.55, 0.55, [cx, DECK, -3.68], 'SPARES - 84 KG', S);
  crate(b, c, zone, 0.58, 0.55, 0.55, [cx, DECK, -4.28], 'TOOLS - 61 KG', S);
  crate(b, c, zone, 0.5, 0.42, 0.62, [cx + S * 0.02, DECK + 0.55, -3.98], 'GALLEY STORES', S);
  for (const [z, ring] of [[-3.5, -3.25], [-4.46, -4.75]]) {
    const top = DECK + 0.568;
    chainDown(b, [S * 0.49, DECK, ring], [S * OUT, top, z], [S * 0.488, top, z]);
  }
  // Over the top crate's edge, then over the lower ones', to its ring.
  chainDown(b, [S * 0.49, DECK, -4.25], [S * OUT, DECK + 0.988, -3.98], [S * 0.548, DECK + 0.988, -3.98], [S * 0.488, DECK + 0.568, -4.1]);
  const dx = S * (OUT - 0.27);
  [-5.05, -5.62, -6.19].forEach((z, i) => drum(b, c, zone, dx, z, S, i === 1 ? ['COOLANT', 'MT-18  200 L'] : ['LUBE OIL', 'MT-18  200 L']));
  const band = DECK + 0.44;
  const front = dx - S * 0.285;
  strap(b.strap, [[S * X1, band, -4.78], [front, band, -4.78], [front, band, -6.46], [S * X1, band, -6.46]], [[0, 0, 1], [-S, 0, 0], [0, 0, -1]], 0.06, 0.008, 0.14);
  cube(b.steel, 0.02, 0.1, 0.08, dx - S * 0.3, band, -5.34);
  for (const [z, ring] of [[-5.05, -4.75], [-6.19, -6.25]]) {
    hook(b.steel, [dx - S * 0.25, DECK + 0.9, z], [S * 0.505, DECK + 0.9, z]);   // over the drum's rim
    chainDown(b, [S * 0.5, DECK, ring], [S * 0.507, DECK + 0.895, z]);
  }

  // The yellow case: a moulded base and lid with the seam between them.
  pour(c.kase, roundedBox(0.32, 0.198, 0.46, 0.028), [0.86, DECK + 0.099, -3.0]);
  pour(c.kase, roundedBox(0.32, 0.098, 0.46, 0.028), [0.86, DECK + 0.251, -3.0]);
  cube(b.dark, 0.29, 0.03, 0.43, 0.86, DECK + 0.2, -3.0, ['+v', '-v']);
  bar(b.dark, [0.69, DECK + 0.2, -3.12], [0.69, DECK + 0.2, -2.88], 0.03, 0.02, [-1, 0, 0]);
  for (const z of [-3.15, -2.85]) buckle(b.steel, 0.014, 0.04, 0.04, [0.699, DECK + 0.25, z]);
  const edge = [0.68, DECK + 0.304, CASE_Z];
  strap(b.strap, [strapFoot(b, [0.5, CASE_Z], edge, [-1, 1, 0], 0.045), edge, [1.02, DECK + 0.304, CASE_Z]], [[-1, 1, 0], [0, 1, 0]], 0.045, 0.006);
  const hubs = [bladder(b, c, zone, DECK + 0.36, -4.75), bladder(b, c, zone, DECK + 0.36, -5.5), bladder(b, c, zone, DECK + 0.36 + 0.615, -5.125)];
  chainDown(b, [0.5, DECK, -4.25], hubs[0]);
  chainDown(b, [0.5, DECK, -6.25], hubs[1]);
  chainDown(b, [0.5, DECK, -4.25], hubs[2]);
  chainDown(b, [0.5, DECK, -5.75], hubs[2]);
  chain(b.chain, hubs[0], hubs[2]);
  chain(b.chain, hubs[1], hubs[2]);
  bags(b, c, 1, -6.75, 2, 3);
}

// The forward bulkhead round the airlock's outer hatch: quilted, cut round the hatch's frame, with
// a stiffener either side of it; the ramp lever and its plate on the port side; a placard, the
// extinguisher in its bracket and a lit AIRLOCK sign on the starboard side; KEEP AISLE CLEAR on the
// deck before it.
function bulkhead(zone, b, r, lining, steel) {
  const half = HATCH.wide / 2 + HATCH.frame;
  const top = DECK + HATCH.tall + HATCH.frame - half;
  const shape = new THREE.Shape();
  shape.moveTo(-half, DECK);
  for (const [x, y] of P) shape.lineTo(x, y);
  shape.lineTo(half, DECK);
  shape.lineTo(half, top);
  shape.absarc(0, top, half, 0, Math.PI, false);
  shape.lineTo(-half, DECK);
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), lining);
  wall.rotation.y = Math.PI;
  wall.position.z = Z1 - 0.006;
  wall.name = 'hold-bulkhead';
  zone.add(wall);
  for (const side of [-1, 1]) bar(b.frame, [side * (half + 0.06), DECK, Z1 - 0.03], [side * (half + 0.06), DECK + 2.0, Z1 - 0.03], 0.05, 0.06, [0, 0, -1]);
  // The ramp lever: a striped backing plate, the lettered plate, the lamps by its stops (green
  // shut, amber down) and the lever itself on its pivot.
  const [lx, ly, lz] = LEVER.at;
  cube(b.stripes, 0.3, 0.42, 0.012, lx, ly + 0.02, Z1 - 0.018);
  cube(b.dark, 0.24, 0.36, 0.04, lx, ly + 0.02, Z1 - 0.04);
  plated(sign(zone, 0.22, 0.32, leverPlate, { x: lx, y: ly + 0.02, z: Z1 - 0.061, ry: Math.PI, ppm: 500 }));
  const lamps = {};
  for (const [name, color, dy] of [['shut', '#5BFF8E', 0.065], ['down', '#FFB22E', -0.095]]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.016), basic(color, { fog: false }));
    lens.position.set(lx + 0.03, ly + dy, Z1 - 0.068);
    zone.add(lens);
    lamps[name] = { lens, color: new THREE.Color(color), dark: new THREE.Color(color).multiplyScalar(0.18) };
  }
  const lever = hinge(zone, lx + 0.055, ly - 0.018, lz);
  const arm = bin();
  bar(arm, [0, 0, 0], [0, 0, -0.17], 0.02, 0.02);
  cube(arm, 0.05, 0.05, 0.03, 0, 0, 0);
  mesh(lever, arm, steel);
  const grip = bin();
  tube(grip, [-0.04, 0, -0.17], [0.04, 0, -0.17], 0.02, 0.02, 10);
  disc(grip, [-0.04, 0, -0.17], 0.02, [-1, 0, 0], 10);
  disc(grip, [0.04, 0, -0.17], 0.02, [1, 0, 0], 10);
  mesh(lever, grip, r.red);
  hitBox(zone, 'hold-ramp-lever', 0.32, 0.46, 0.3, lx, ly + 0.02, Z1 - 0.15);
  plated(sign(zone, 0.42, 0.26, plate([['CARGO HOLD', 0.26, '#1E2226'], ['MAX FLOOR LOAD 1200 KG/M2', 0.12, '#1E2226'], ['TIE DOWN ALL CARGO', 0.12, '#C8261C']], { back: '#E9ECE6', edge: '#1E2226' }), { x: -0.88, y: DECK + 1.62, z: Z1 - 0.012, ry: Math.PI, ppm: 500 }));
  const ex = -0.88;
  const ez = Z1 - 0.13;
  turned(b.red, [ex, DECK + 0.45, ez], [0, 1, 0], [[0.062, 0], [0.075, 0.016], [0.075, 0.53], [0.064, 0.565], [0.032, 0.592]], 18);
  tube(b.dark, [ex, DECK + 1.04, ez], [ex, DECK + 1.1, ez], 0.03, 0.03, 8);
  bar(b.dark, [ex, DECK + 1.1, ez], [ex + 0.1, DECK + 1.12, ez], 0.025, 0.012, [0, 0, -1]);
  rod(b.dark, [ex - 0.02, DECK + 1.06, ez], [ex - 0.12, DECK + 0.62, Z1 - 0.2], 0.012, 6);
  for (const y of [DECK + 0.6, DECK + 0.9]) clampBand(b.steel, [ex, y, ez], 0.075, Z1 - 0.006 - ez, 0.04);
  sign(zone, 0.3, 0.09, plate([['AIRLOCK', 0.62, '#E6FFF2']], { back: '#0E3B2A' }), { x: -0.88, y: DECK + 2.05, z: Z1 - 0.012, ry: Math.PI, ppm: 500 });
  sign(zone, 0.9, 0.22, aisleStencil, { x: 0, y: DECK + 0.004, z: Z1 - 0.55, rx: -Math.PI / 2, ppm: 300, transparent: true });
  return { lever, lamps };
}

// The ramp's inner face on its hinge: the deck plate, the treads across it between the roller
// tracks carried on from the deck's, the yellow kerbs along its sides, a red line at its hinge, the
// knuckles on the hinge line and the toe plates at its far end. Built along +y from the hinge, the
// inner face toward +z, as the hull's ramp is; turned by rampTurn.
function ramp(zone, r, metal, channel) {
  const turn = hinge(zone, ...RAMP.hinge);
  const leaf = bin();
  cube(leaf, RAMP.half * 2, RAMP.long, 0.1, 0, RAMP.long / 2, -0.05);
  mesh(turn, leaf, r.hdeck, 'hold-ramp-leaf');
  const steel = bin();
  const yellow = bin();
  const red = bin();
  const dark = bin();
  for (let y = 0.3; y < RAMP.long - 0.15; y += 0.2) {
    for (const [a, b] of [[-0.98, -TRACK - 0.09], [-TRACK + 0.09, TRACK - 0.09], [TRACK + 0.09, 0.98]]) bar(steel, [a, y, 0.014], [b, y, 0.014], 0.03, 0.028, [0, 0, 1]);
  }
  for (const side of [-1, 1]) {
    const x = side * TRACK;
    quad(dark, [[x - 0.065, 0.1, 0.002], [x + 0.065, 0.1, 0.002], [x + 0.065, RAMP.long - 0.1, 0.002], [x - 0.065, RAMP.long - 0.1, 0.002]], [0, 0, 1]);
    for (const dx of [-0.065, 0.065]) bar(steel, [x + dx, 0.1, 0.017], [x + dx, RAMP.long - 0.1, 0.017], 0.018, 0.034, [0, 0, 1]);
    for (let y = 0.2; y < RAMP.long - 0.1; y += 0.2) rod(steel, [x - 0.055, y, 0.022], [x + 0.055, y, 0.022], 0.021, 6);
    bar(yellow, [side * (RAMP.half - 0.04), 0.05, 0.03], [side * (RAMP.half - 0.04), RAMP.long - 0.02, 0.03], 0.08, 0.06, [0, 0, 1]);
  }
  quad(red, [[-RAMP.half + 0.1, 0.1, 0.003], [RAMP.half - 0.1, 0.1, 0.003], [RAMP.half - 0.1, 0.16, 0.003], [-RAMP.half + 0.1, 0.16, 0.003]], [0, 0, 1]);
  for (const x of [-0.7, -0.1, 0.5]) tube(steel, [x - 0.1, 0, 0], [x + 0.1, 0, 0], 0.045, 0.045, 10);
  for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) cube(steel, 0.36, 0.16, 0.025, x, RAMP.long - 0.06, 0.012);
  mesh(turn, steel, metal);
  mesh(turn, yellow, r.aisle);
  mesh(turn, red, r.red);
  mesh(turn, dark, channel);
  return turn;
}

// The cargo net across the ramp's head, tied off to the aft hoop at its sides, hooked to the deck
// along its foot, with ratchets on its top strap.
function cargoNet(b) {
  const w = RAMP.half * 2 + 0.06;
  const h = 1.72;
  net(b.net, [-w / 2, DECK + 0.04, NET_Z], [1, 0, 0], [0, 1, 0], w, h, 0.24, 0.03, 0.012, [0, 0, 1], 0.05);
  for (const x of [-w / 2, -w / 4, 0, w / 4, w / 2]) bar(b.steel, [x, DECK + 0.005, NET_Z], [x, DECK + 0.05, NET_Z], 0.025, 0.02, [0, 0, 1]);
  for (const side of [-1, 1]) {
    for (const y of [DECK + 0.6, DECK + 1.2, DECK + h]) bar(b.steel, [side * w / 2, y, NET_Z], [side * (X1 - 0.08), y, NET_Z + 0.02], 0.02, 0.015, [0, 0, 1]);
  }
  for (const x of [-0.5, 0.5]) cube(b.steel, 0.1, 0.05, 0.035, x, DECK + h + 0.04, NET_Z + 0.015);
  // The far end lit (frame 34): a lamp bar across the roof and a lit strip up each jamb, so the ramp's
  // face behind the net is washed pale and the yellow net reads against it.
  const zl = Z0 + 0.3;
  bar(b.frame, [-RAMP.half, ROOF - 0.05, zl], [RAMP.half, ROOF - 0.05, zl], 0.14, 0.05, [0, -1, 0]);
  bar(b.lamp, [-RAMP.half + 0.05, ROOF - 0.078, zl], [RAMP.half - 0.05, ROOF - 0.078, zl], 0.09, 0.006, [0, -1, 0]);
  for (const side of [-1, 1]) {
    const x = side * (RAMP.half + 0.03);
    bar(b.lamp, [x, DECK + 0.3, Z0 + 0.1], [x, DECK + h, Z0 + 0.1], 0.05, 0.006, [-side, 0, 0]);
  }
}

// The warning lamp over the ramp's opening: a dark collar, a dome of amber glass and two
// guard wires over it; lit while the ramp is down, blinking as it moves.
function beacon(zone, b) {
  const at = [0, ROOF, Z0 + 0.12];
  const down = [0, -1, 0];
  cube(b.dark, 0.16, 0.06, 0.12, 0, ROOF - 0.04, at[2]);
  turned(b.dark, at, down, [[0.066, 0.068], [0.066, 0.08], [0.061, 0.086], [0.05, 0.087]], 24);
  const dome = bin();
  const [foot, r] = [0.084, 0.053];
  const line = [[r, foot], [r, foot + 0.036]];
  for (const a of [0.26, 0.52, 0.79, 1.05, 1.31, Math.PI / 2]) line.push([r * Math.cos(a), foot + 0.036 + 0.04 * Math.sin(a)]);
  turned(dome, at, down, line, 20);
  for (const way of [[1, 0], [0, 1]]) {
    const wire = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 8) * Math.PI;
      return [at[0] + Math.cos(a) * 0.062 * way[0], at[1] - 0.084 - 0.09 * Math.sin(a) ** 0.6, at[2] + Math.cos(a) * 0.062 * way[1]];
    });
    for (let i = 1; i < wire.length; i += 1) rod(b.dark, wire[i - 1], wire[i], 0.004, 6);
  }
  const lens = mesh(zone, dome, std('#FFB22E', { rough: 0.22, metal: 0, flat: false }), 'hold-beacon');
  return { lens, color: new THREE.Color('#FFB22E'), dark: new THREE.Color('#B8701A'), black: new THREE.Color('#000000') };
}

// The window the hangar is seen through once the ramp is down: a box round the ramp's swing behind
// the opening, open toward the hold, so the ramp is always drawn in front of it.
function rampWindow(zone) {
  const into = bin();
  const { aft, side, top, low } = PANE;
  const z = Z0 + 0.01;
  quad(into, [[-side, low, aft], [side, low, aft], [side, top, aft], [-side, top, aft]], [0, 0, 1]);
  for (const s of [-1, 1]) quad(into, [[s * side, low, z], [s * side, low, aft], [s * side, top, aft], [s * side, top, z]], [-s, 0, 0]);
  quad(into, [[-side, top, z], [side, top, z], [side, top, aft], [-side, top, aft]], [0, -1, 0]);
  quad(into, [[-side, low, z], [side, low, z], [side, low, aft], [-side, low, aft]], [0, 1, 0]);
  const pane = mesh(zone, into, basic('#7E8C96', { side: THREE.DoubleSide }), 'hold-ramp-window');
  pane.userData.outside = 'window';
  pane.visible = false;
  return pane;
}

// The hold and everything in it, into its zone. Returns what idle moves, and `ramp`, how far the
// ramp is down, 0 to 1, which manta.js lowers the hull's ramp to.
export function build({ zones }) {
  const zone = zones.hold;
  const r = roomSurfaces();
  // Bright metal lit by the room's lamps rather than by reflections the room does not have.
  const steel = std('#A3ABB0', { rough: 0.45, metal: 0.35 });
  // The lining's quilting, its stitching sunk in the cloth, at its own scale round the section.
  const lining = painted(quilting, [256, 256], { rough: 0.95, metal: 0 });
  lining.map.repeat.set(STITCH, STITCH);
  // The strip lamps' faces: the lamps' own light, drawn as a tube behind a lens.
  const lamp = r.lit('#FFFFFF');
  lamp.map = canvasTex(128, 32, lens);
  const materials = {
    deck: r.hdeck, quilt: lining, frame: r.frame, dark: r.dark, steel, ring: r.ring, chain: std('#A89C7E', { rough: 0.5, metal: 0.35 }),
    strap: r.strap, web: r.web, aisle: r.aisle, red: r.red, lamp, stripes: r.stripes,
    seal: std('#2A2F33', { rough: 0.8, metal: 0.2 }),
    cable: std('#2E3236', { rough: 0.7, metal: 0.1 }),
    belt: std('#C9BFA4', { rough: 0.95, metal: 0 }),
    label: std('#DDE8F0', { rough: 0.8, metal: 0 }),
    batten: std('#5A4C35', { rough: 0.85, metal: 0 }),
    drumRim: std('#335A73', { rough: 0.45, metal: 0.45 }),
    hub: std('#A47A3C', { rough: 0.4, metal: 0.65 }),
    net: std('#D8B02A', { rough: 0.9, metal: 0 }),
    stain: std('#B89466', { rough: 0.95, metal: 0 }),
    channel: std('#3A4044', { rough: 0.7, metal: 0.3 }),
  };
  // The cargo's own bodies, each heap a mesh named hold-cargo-<name>.
  const loads = { pallet: steel, bag: std('#CFCABA', { rough: 0.95, metal: 0 }), crate: r.crate, drum: r.drum, bladder: std('#DCD5C2', { rough: 0.9, metal: 0 }), kase: r.yellow };
  for (const [name, material] of [['quilt', lining], ['steel', steel], ['chain', materials.chain], ['web', r.web], ['net', materials.net], ['bag', loads.bag], ['bladder', loads.bladder]]) wear(material, { ...USED, ...FINISH[name] });
  // Where the wear is left off (the lowest graphics level, and under Node) so is the stitching's relief.
  if (lining.userData.wear) {
    lining.normalMap = cushions();
    lining.normalMap.repeat.set(STITCH, STITCH);
  }
  const b = Object.fromEntries(Object.keys(materials).map((name) => [name, bin()]));
  const c = Object.fromEntries(Object.keys(loads).map((name) => [name, bin()]));
  shell(b);
  deck(b);
  roof(b);
  seats(b);
  cargo(b, c, zone);
  const fore = bulkhead(zone, b, r, lining, steel);
  cargoNet(b);
  const warn = beacon(zone, b);
  for (const [name, into] of Object.entries(c)) mesh(zone, into, loads[name], `hold-cargo-${name}`);
  for (const [name, into] of Object.entries(b)) mesh(zone, into, materials[name], `hold-${name}`);
  const turn = ramp(zone, r, steel, materials.channel);
  const glass = rampWindow(zone);
  for (const z of [-2.6, -4.5, -6.75]) {
    const lamp = new THREE.PointLight(LAMPS.hold, z < -6 ? LAMP.power * 1.7 : LAMP.power, LAMP.reach, 1.4);
    lamp.position.set(0, ROOF - 0.3, z);
    zone.add(lamp);
  }
  const own = { ramp: 0, turn, glass, lever: fore.lever, lamps: fore.lamps, warn, count: 0, p: 0, from: 0, to: 0, flying: false, t: 0 };
  pose(own, 0);
  return own;
}

// The hold's parts as the ramp stands: the ramp turned, the window shown only while it is open,
// the lever at its stop, the lever's lamps, and the warning lamp lit (blinking while it moves).
function pose(own, t) {
  const k = own.ramp;
  const open = k > 0.002;
  const lit = open && (k > 0.998 || (t * 2.5) % 1 < 0.6);
  own.turn.rotation.x = rampTurn(k);
  own.glass.visible = open;
  own.lever.rotation.x = LEVER.up + (LEVER.down - LEVER.up) * k;
  own.lamps.shut.lens.material.color.copy(open ? own.lamps.shut.dark : own.lamps.shut.color);
  own.lamps.down.lens.material.color.copy(lit ? own.lamps.down.color : own.lamps.down.dark);
  own.warn.lens.material.color.copy(lit ? own.warn.color : own.warn.dark);
  own.warn.lens.material.emissive.copy(lit ? own.warn.color : own.warn.black);
}

// The ramp lever: each pull runs the ramp from where it stands down, or up, over `seconds`; off
// the berth it stays shut. A pull that comes while the last is still running takes over from where
// the ramp has got to.
function pull(p, own, state) {
  if (!own?.turn) return;
  if (own.count !== state.count) {
    own.count = state.count;
    own.p = 0;
    own.from = own.ramp;
    own.to = own.flying ? 0 : state.on ? 1 : 0;
    if (!own.flying && Math.abs(own.to - own.from) < 1e-3) own.to = 1 - own.to;
  }
  if (p < own.p) return;
  own.p = p;
  const k = p * p * (3 - 2 * p);
  own.ramp = own.from + (own.to - own.from) * k;
  pose(own, own.t);
}

export const controls = [
  {
    id: 'hold-ramp',
    part: 'hold-ramp-lever',
    kind: 'lever',
    label: 'Cargo ramp lever: lower or raise the ramp',
    tip: (own) => (own?.flying ? 'Cargo ramp: locked shut off the berth' : (own?.to ?? 0) > 0.5 ? 'Cargo ramp lever: raise the ramp' : 'Cargo ramp lever: lower the ramp'),
    seconds: 4,
    move: pull,
  },
];

// Every frame: off the berth the ramp is shut; the lamps blink while it moves.
export function idle(t, own, drive = {}) {
  if (!own?.turn) return;
  own.t = t;
  own.flying = (drive.phase ?? 'docked') !== 'docked';
  if (own.flying) {
    own.ramp = 0;
    own.to = 0;
  }
  pose(own, t);
}

export function cockpit() {
  return {};
}
