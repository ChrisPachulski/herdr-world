// The mid deck and the equipment bay, and the ladder that joins all three decks (design.md, "The mid
// deck and the equipment bay", "The decks: floor plan").
//
// The mid deck is the living deck at the crew hatch, white and quilted like the HLS cabin (frames 22,
// 31): the bench along the +z wall under its two portholes, its top in wood slats as the HLS crew
// deck's are; the galley lockers aft with the water dispenser and the food warmer; the round docking
// hatch in the +x wall, a dark padded door in a heavy bolted frame with its handwheel, latch dogs,
// equalising valve and gauge (frames 12, 21, 22); a stowage net of soft bags in the +x+z corner; the
// cabin's environment panel and the extinguisher in the +x-z corner; the light strip round the top
// of the walls (31), and the ladder well aft with its guard rails, hazard-striped coaming and the
// floor hatch's lid standing open.
//
// The equipment bay under it is the LM's grey equipment room (frame 26): two bunks on the +x side,
// the lower one to lie on; three avionics racks aft, their units with handles and blinking status
// lamps under a cable tray; the batteries and the air plant forward, the CO2 canisters behind round
// lidded ports with lever handles as the LM's are; the back of the lift's recess standing in from the
// -x wall with cargo bags strapped to it; the breaker panel, the oxygen bottles, the crew lockers and
// the tool board in the corners; and the round engine access cover in the floor in a hazard ring.
//
// The ladder is one column aft at LAYOUT.well: rails and rungs on its aft face from the bay's floor
// to the flight deck's, a hatch through each upper floor with its lid standing open and guard rails
// on its open sides, and its head on the flight deck (zones.flight).
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS     the mid deck and the bay; the two floor hatches
//   build({ zones })       builds into zones.mid, zones.bay and the ladder's head into zones.flight
//   controls               the ladder up and down at each hatch, the bunk, the engine cover, the galley
//   idle(t, own, drive)    the strip lights, red in a burn; the racks' status lamps
//
// Everything is in the room's coordinates (plan.js). What scatters is placed by kit.hash.
import { THREE, std, basic, canvasTex, fitFont, text } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { bin, quad, block, cube, rod, pipe, plate, circle, mesh, hitBox, wall, grabRail, lamp, unit, hash, surfaces, lamps, LAMPS, INK, COLOURS, FACE, MONO } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, HALF, CORNER, GLASS, STATE, LADDER, BUNK, octagon } from './plan.js';

export const AREAS = PLAN_AREAS.deck;
export const DOORWAYS = PLAN_DOORWAYS.deck;

const PI = Math.PI;
const TAU = PI * 2;
const UP = [0, 1, 0];
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);

const B = DECKS.bay;
const M = DECKS.mid;
const F = DECKS.flight;
const L = LAYOUT.ladder;
const W = LAYOUT.well;
const CLIP = LAYOUT.airlock.wall[1];                // the mid deck starts at the airlock's wall
const UP_MID = LADDER(DECKS.bay, DECKS.mid);
const UP_FLIGHT = LADDER(DECKS.mid, DECKS.flight);

// The docking hatch's latch dogs: how many, how far out on the frame each pivots, and how far the
// wheel lifts them (radians). The flight log on the bench: where it lies, its size and its turn.
const DOG = { count: 8, pivot: 0.06, lift: 0.85 };
const LOG = { at: [0.8, 1.66], size: [0.23, 0.3], turn: 0.22, open: -3.25 };
// The bay's ceiling: where its ribs cross it (clear of the lamp, the vent and the well) and how deep
// they are; its two cable trays, the aft one dropping its cables to the racks' top; and the duct's
// run, [x, z], from inside the air plant's riser to the diffuser.
const RIBS = [-0.55, 0.05, 0.95, 1.6];
const RIB = { deep: 0.11, flange: 0.08 };
const TRAYS = [{ x: -1.35, z: [-1.6, 1.4], drop: DECKS.bay + 2.0 }, { x: 1.0, z: [-0.75, 1.4] }];
const DUCT = [[-0.065, 2.0], [-0.065, 1.35], [-0.5, 0.9], [-0.5, -1.15]];
const DUCT_R = 0.1;

///////////////
// Shapes
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const neg = (a) => [-a[0], -a[1], -a[2]];

// A frame to build in: `c` its origin, `t` across (to the right of one facing it), `u` up and `n`
// out toward the one facing it. `at(f, a, b, d)` is the point a along t, b along u and d along n.
const frameOf = (c, t, u, n) => ({ c, t: unit(t), u: unit(u), n: unit(n) });
const at = (f, a, b, d = 0) => [0, 1, 2].map((k) => f.c[k] + f.t[k] * a + f.u[k] * b + f.n[k] * d);
const dir = (f, a, b, d = 0) => [0, 1, 2].map((k) => f.t[k] * a + f.u[k] * b + f.n[k] * d);
// A wall's frame: its origin on the wall at [x, z] at height y, facing in along the level `n`.
const onWall = (x, z, y, n) => {
  const nn = unit(n);
  return frameOf([x, y, z], [nn[2], 0, -nn[0]], UP, nn);
};
// The ceiling's frame looking down, and the floor's looking up.
const onCeiling = (x, y, z) => frameOf([x, y, z], [1, 0, 0], [0, 0, 1], [0, -1, 0]);
const onFloor = (x, y, z) => frameOf([x, y, z], [1, 0, 0], [0, 0, -1], [0, 1, 0]);

// One triangle, turned to face `facing`.
function tri(into, p, facing, uvs = [[0, 0], [0, 0], [0, 0]]) {
  const n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
  const out = dot(n, facing) >= 0;
  for (const k of out ? [0, 1, 2] : [0, 2, 1]) {
    into.position.push(...p[k]);
    into.normal.push(...(out ? n : neg(n)));
    into.uv.push(...uvs[k]);
  }
}

// A box in a frame, centred at (a, b, d), `w` across, `h` high and `deep` along n.
const boxF = (into, f, a, b, d, w, h, deep, skip = []) => block(into, at(f, a, b, d), [f.t, f.u, f.n], [w / 2, h / 2, deep / 2], skip);

// A point on a circle of radius r round (a, b) in a frame's t-u plane, at depth d.
const round = (f, a, b, d, r, angle) => at(f, a + r * Math.cos(angle), b + r * Math.sin(angle), d);

// A round disc facing n.
function disc(into, f, a, b, d, r, sides = 24) {
  const c = at(f, a, b, d);
  for (let k = 0; k < sides; k += 1) tri(into, [c, round(f, a, b, d, r, (k / sides) * TAU), round(f, a, b, d, r, ((k + 1) / sides) * TAU)], f.n);
}

// A flat ring from r0 to r1 facing n.
function annulus(into, f, a, b, d, r0, r1, sides = 24) {
  for (let k = 0; k < sides; k += 1) {
    const [p, q] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    quad(into, [round(f, a, b, d, r0, p), round(f, a, b, d, r0, q), round(f, a, b, d, r1, q), round(f, a, b, d, r1, p)], f.n);
  }
}

// A round tube along n from depth d0 to d1, seen from inside it (`inward`) or from outside.
function tube(into, f, a, b, d0, d1, r, sides = 24, inward = false) {
  for (let k = 0; k < sides; k += 1) {
    const [p, q] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
    const m = (p + q) / 2;
    const out = dir(f, Math.cos(m), Math.sin(m));
    quad(into, [round(f, a, b, d0, r, p), round(f, a, b, d0, r, q), round(f, a, b, d1, r, q), round(f, a, b, d1, r, p)], inward ? neg(out) : out);
  }
}

// The flat piece between a square hole of half width `half` and a round opening of radius r in it,
// facing n: how a round port sits in a wall built in rectangles. Each step round the circle meets
// the square's edge along its own ray; the square's corners are filled by a triangle each. `uvAt`
// lays the wall's own texture on it, from a point to the wall's [u, v].
function collar(into, f, a, b, d, half, r, sides = 32, uvAt = () => [0, 0]) {
  const edge = (angle) => {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    const k = half / Math.max(Math.abs(c), Math.abs(s));
    return at(f, a + c * k, b + s * k, d);
  };
  const step = TAU / sides;
  for (let k = 0; k < sides; k += 1) {
    const [p, q] = [k * step + step / 2, (k + 1) * step + step / 2];
    const ring = [round(f, a, b, d, r, p), round(f, a, b, d, r, q), edge(q), edge(p)];
    quad(into, ring, f.n, ring.map(uvAt));
    // Where this step crosses a corner of the square, the corner itself.
    for (const corner of [PI / 4, (3 * PI) / 4, (5 * PI) / 4, (7 * PI) / 4]) {
      const c = ((corner - p) % TAU + TAU) % TAU;
      const three = [edge(p), at(f, a + Math.sign(Math.cos(corner)) * half, b + Math.sign(Math.sin(corner)) * half, d), edge(q)];
      if (c > 1e-6 && c < step - 1e-6) tri(into, three, f.n, three.map(uvAt));
    }
  }
}

// A curved surface through a grid of points, `rows` of { p, n, uv }, its normals kept as they are given
// (kit.js mesh turns those of loose faces itself).
function skin(into, rows) {
  const from = into.position.length;
  for (let i = 1; i < rows.length; i += 1) {
    for (let k = 1; k < rows[i].length; k += 1) {
      const four = [rows[i - 1][k - 1], rows[i][k - 1], rows[i][k], rows[i - 1][k]];
      for (const three of [[0, 1, 2], [0, 2, 3]]) {
        const [p, q, r] = three.map((j) => four[j]);
        const way = cross(sub(q.p, p.p), sub(r.p, p.p));
        if (Math.hypot(...way) < 1e-9) continue;
        const facing = [0, 1, 2].map((d) => p.n[d] + q.n[d] + r.n[d]);
        for (const v of dot(way, facing) >= 0 ? [p, q, r] : [p, r, q]) {
          into.position.push(...v.p);
          into.normal.push(...v.n);
          into.uv.push(...(v.uv ?? [0, 0]));
        }
      }
    }
  }
  into.parts.push({ from, to: into.position.length, eased: () => false });
}

// A turned part standing on a frame's face at (a, b): `profile` is its outline as [radius, depth], run
// from its foot out and over to its middle, each corner of it rounded off over `ease` metres.
function turned(into, f, a, b, profile, ease = 0, sides = 48) {
  const line = profile.flatMap((q, i) => {
    if (!ease || !i || i === profile.length - 1) return [q];
    const toward = (o) => {
      const long = Math.hypot(o[0] - q[0], o[1] - q[1]);
      const k = Math.min(ease, long * 0.45) / long;
      return [q[0] + (o[0] - q[0]) * k, q[1] + (o[1] - q[1]) * k];
    };
    const [p, o] = [toward(profile[i - 1]), toward(profile[i + 1])];
    return [0, 1 / 3, 2 / 3, 1].map((t) => [0, 1].map((d) => (1 - t) ** 2 * p[d] + 2 * t * (1 - t) * q[d] + t * t * o[d]));
  });
  const faces = line.slice(1).map(([r, d], i) => [d - line[i][1], line[i][0] - r]);
  // The normal at one end of a face: turned with its neighbour's over a shallow bend, the longer of the two counting for more.
  const normal = (i, j) => {
    const [own, other] = [faces[i], faces[j]];
    const flat = other && own[0] * other[0] + own[1] * other[1] > 0.62 * Math.hypot(...own) * Math.hypot(...other);
    return flat ? [own[0] + other[0], own[1] + other[1]] : own;
  };
  const ring = ([r, d], [nr, nd]) => Array.from({ length: sides + 1 }, (_, k) => {
    const [c, s] = [Math.cos((k / sides) * TAU), Math.sin((k / sides) * TAU)];
    return { p: at(f, a + r * c, b + r * s, d), n: unit(dir(f, nr * c, nr * s, nd)) };
  });
  faces.forEach((_, i) => skin(into, [ring(line[i], normal(i, i - 1)), ring(line[i + 1], normal(i, i + 1))]));
}

// A frame at `p` looking along `n`, whichever way round.
const facing = (p, n) => {
  const t = unit(cross(Math.abs(unit(n)[1]) > 0.9 ? [1, 0, 0] : UP, n));
  return frameOf(p, t, cross(unit(n), t), n);
};
// A bolt's head or a button standing `high` on a face at `p`, domed.
const bolt = (into, p, n, r = 0.012, high = 0.01) => turned(into, facing(p, n), 0, 0, [[r, 0], [r * 0.92, high * 0.65], [r * 0.55, high], [0, high]], 0, 10);
// A solid round bar from p to q with its ends rounded over: a tool's grip, a bottle, a knob.
const stub = (into, p, q, r, ease = r * 0.5, sides = 16) => {
  const long = Math.hypot(...sub(q, p));
  turned(into, facing(p, sub(q, p)), 0, 0, [[0, 0], [r, 0], [r, long], [0, long]], ease, sides);
};
// A strap or a joint's band `wide` across round a pipe at `p`, from its skin at `r0` out to `r1`.
const band = (into, p, axis, r0, r1, wide, sides = 28) => turned(into, facing(p, axis), 0, 0, [[r0, -wide / 2], [r1, -wide / 2], [r1, wide / 2], [r0, wide / 2]], (r1 - r0) * 0.5, sides);
// A drawer's or a door's pull: a bar standing off the face at depth d0 to d1, its ends turned in.
const pull = (into, f, a, b0, b1, d0, d1, r) => pipe(into, [at(f, a, b0, d0), at(f, a, b0, d1), at(f, a, b1, d1), at(f, a, b1, d0)], r, 8);

// A ring round (a, b) in a frame's t-u plane, round in its section: a handwheel's rim, a gasket.
function hoop(into, f, a, b, d, r, thick, segments = 56, around = 12) {
  skin(into, Array.from({ length: segments + 1 }, (_, k) => Array.from({ length: around + 1 }, (_, j) => {
    const [t, u] = [(k / segments) * TAU, (j / around) * TAU];
    const n = dir(f, Math.cos(u) * Math.cos(t), Math.cos(u) * Math.sin(t), Math.sin(u));
    return { p: round(f, a, b, d, r, t).map((v, i) => v + n[i] * thick), n };
  })));
}

// A box in a frame as boxF has it, moulded: its edges and corners rounded to `r`.
function soft(into, f, a, b, d, w, h, deep, r = 0.02, steps = 2) {
  const from = into.position.length;
  const { position, normal } = roundedBox(w, h, deep, r, steps).attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(...at(f, a + position.getX(i), b + position.getY(i), d + position.getZ(i)));
    into.normal.push(...dir(f, normal.getX(i), normal.getY(i), normal.getZ(i)));
    into.uv.push(0, 0);
  }
  into.parts.push({ from, to: into.position.length, eased: () => false });
}

// A stuffed face: the point and normal at [a, b] of a surface standing `depth(a, b)` out from a frame.
const swollen = (f, depth) => (a, b) => {
  const e = 0.002;
  return { p: at(f, a, b, depth(a, b)), n: unit(dir(f, (depth(a - e, b) - depth(a + e, b)) / (2 * e), (depth(a, b - e) - depth(a, b + e)) / (2 * e), 1)) };
};
const steps = (n, from, to) => Array.from({ length: n + 1 }, (_, k) => from + ((to - from) * k) / n);
// How far a pad has risen `d` in from its seam, 0 to 1 over `wide`: steep at the seam, flat on top.
const stuffed = (d, wide) => {
  const s = clamp(d / wide);
  return s * (2 - s);
};

// A soft shape: a bag, a pillow, a sleeping bag. Its middle `c`, its three radii along the frame's
// axes; `end` and `plan` how square it is, seen from the side and from along u (1 an egg, toward 0 a
// box with round corners).
const bent = (v, power) => Math.sign(v) * Math.abs(v) ** power;
function blob(into, f, c, radii, { end = 1, plan = 1, seg = 28, rings = 12 } = {}) {
  skin(into, steps(rings, -PI / 2, PI / 2).map((ph) => steps(seg, 0, TAU).map((th) => {
    const [cp, sp, ct, st] = [Math.max(0, Math.cos(ph)), Math.sin(ph), Math.cos(th), Math.sin(th)];
    const q = [bent(cp, end) * bent(ct, plan), bent(sp, end), bent(cp, end) * bent(st, plan)];
    const n = [bent(cp, 2 - end) * bent(ct, 2 - plan), bent(sp, 2 - end), bent(cp, 2 - end) * bent(st, 2 - plan)];
    return { p: c.map((v, k) => v + dir(f, q[0] * radii[0], q[1] * radii[1], q[2] * radii[2])[k]), n: unit(dir(f, n[0] / radii[0], n[1] / radii[1], n[2] / radii[2])) };
  })));
}

// A slab standing on a footprint of [x, z] corners, from y0 to y1, every edge of it rounded to `r`: a
// mattress, a bunk's frame.
function prism(into, points, y0, y1, r) {
  const n = points.length;
  const mid = points.reduce((s, [x, z]) => [s[0] + x / n, s[1] + z / n], [0, 0]);
  const outward = (i) => {
    const [a, b] = [points[i % n], points[(i + 1) % n]];
    const way = unit([b[1] - a[1], 0, a[0] - b[0]]);
    return (a[0] - mid[0]) * way[0] + (a[1] - mid[1]) * way[2] > 0 ? way : neg(way);
  };
  // Each corner's middle, `r` in from both its sides, and the ways round it from one side to the next.
  const ring = points.flatMap((p, i) => {
    const [m, o] = [outward(i + n - 1), outward(i)];
    const k = r / (1 + dot(m, o));
    const c = [p[0] - (m[0] + o[0]) * k, p[1] - (m[2] + o[2]) * k];
    return steps(4, 0, 1).map((t) => ({ c, way: unit([0, 1, 2].map((d) => m[d] * (1 - t) + o[d] * t)) }));
  });
  ring.push(ring[0]);
  const rows = [[y0 + r, [-1, -2 / 3, -1 / 3, 0]], [y1 - r, [0, 1 / 3, 2 / 3, 1]]].flatMap(([y, turns]) => turns.map((t) => {
    const [out, up] = [Math.max(0, Math.cos((t * PI) / 2)), Math.sin((t * PI) / 2)];
    return ring.map(({ c, way }) => ({ p: [c[0] + way[0] * r * out, y + r * up, c[1] + way[2] * r * out], n: [way[0] * out, up, way[2] * out] }));
  }));
  skin(into, rows);
  const inner = points.map((_, i) => ring[i * 5].c);
  plate(into, inner, y1, 1);
  plate(into, inner, y0, -1);
}

// The deck's octagon `inset` in from its walls, as its sides { i, a, b }, those kept where x >= clip,
// cut at the clip.
function sides(deck, inset = 0, clip = -Infinity) {
  const ring = octagon(HALF[deck] - inset, CORNER);
  const out = [];
  for (let i = 0; i < ring.length; i += 1) {
    let [a, b] = [ring[i], ring[(i + 1) % ring.length]];
    if (a[0] < clip && b[0] < clip) continue;
    const cut = (p, q) => [clip, p[1] + ((q[1] - p[1]) * (clip - p[0])) / (q[0] - p[0])];
    if (a[0] < clip) a = cut(a, b);
    if (b[0] < clip) b = cut(b, a);
    out.push({ i, a, b });
  }
  return out;
}

// A polygon of [x, z] corners cut to x >= clip.
function clipped(points, clip) {
  const out = [];
  for (let i = 0; i < points.length; i += 1) {
    const [a, b] = [points[i], points[(i + 1) % points.length]];
    const [ina, inb] = [a[0] >= clip, b[0] >= clip];
    if (ina) out.push(a);
    if (ina !== inb) out.push([clip, a[1] + ((b[1] - a[1]) * (clip - a[0])) / (b[0] - a[0])]);
  }
  return out;
}

const rectPoints = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const WELL_HOLE = rectPoints(W.x[0], W.x[1], W.z[0], W.z[1]);

///////////////
// Materials, and the placards' sheet
///////////////

// The wood of the bench's slats (frame 31): one plank, its grain running down the picture, so laid on
// a slat's top it runs the slat's length. Each slat takes the whole picture.
function woodGrain(pen, w, h) {
  const fill = pen.createLinearGradient(0, 0, w, 0);
  fill.addColorStop(0, '#7E5D3D');
  fill.addColorStop(0.5, '#9A7651');
  fill.addColorStop(1, '#84623F');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  pen.lineWidth = 1.4;
  for (let g = 0; g < 26; g += 1) {
    const x0 = ((g + 0.5) / 26) * w;
    pen.strokeStyle = g % 3 ? 'rgba(62, 40, 22, 0.32)' : 'rgba(176, 136, 92, 0.45)';
    pen.beginPath();
    for (let y = 0; y <= h; y += 12) pen.lineTo(x0 + 3.2 * Math.sin(y * 0.018 + hash(g) * 6) + 1.6 * Math.sin(y * 0.07 + g), y);
    pen.stroke();
  }
  // Two knots, each with its grain bending round it.
  for (const [kx, ky] of [[0.32, 0.27], [0.7, 0.71]]) {
    pen.strokeStyle = 'rgba(58, 36, 20, 0.55)';
    for (let r = 3; r < 16; r += 4) {
      pen.beginPath();
      pen.ellipse(kx * w, ky * h, r * 0.7, r * 1.8, 0, 0, TAU);
      pen.stroke();
    }
  }
}

// Every placard, label and printed face of both decks, drawn on one sheet so they are drawn in one
// call a deck: name, size in pixels, and how it is drawn.
const PLATE = '#ECEDEA';
const DARK = '#23272C';
function legend(lines, { bg = PLATE, ink = DARK, rule = true } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = bg;
    pen.fillRect(0, 0, w, h);
    if (rule) {
      pen.strokeStyle = ink;
      pen.lineWidth = Math.max(2, h * 0.05);
      pen.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    }
    const lh = (h * 0.78) / lines.length;
    lines.forEach((line, i) => {
      const font = fitFont(pen, line, w * 0.84, Math.floor(lh * (i === 0 ? 0.72 : 0.58)), FACE, 700);
      text(pen, line, w / 2, h * 0.11 + lh * (i + 0.5), { font, color: ink, align: 'center', base: 'middle' });
    });
  };
}
function hazard(pen, w, h) {
  pen.fillStyle = '#E8B020';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1E1F22';
  for (let x = -h; x < w + h; x += h * 1.4) {
    pen.beginPath();
    pen.moveTo(x, h);
    pen.lineTo(x + h * 0.7, h);
    pen.lineTo(x + h * 1.4, 0);
    pen.lineTo(x + h * 0.7, 0);
    pen.closePath();
    pen.fill();
  }
}
function gauge(label) {
  return (pen, w, h) => {
    pen.fillStyle = '#16191C';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#F1F2EE';
    pen.beginPath();
    pen.arc(w / 2, h / 2, w * 0.46, 0, TAU);
    pen.fill();
    pen.strokeStyle = DARK;
    pen.lineWidth = 2;
    for (let k = 0; k <= 10; k += 1) {
      const a = PI * 0.75 + (k / 10) * PI * 1.5;
      const [r0, r1] = [w * (k % 5 ? 0.36 : 0.32), w * 0.42];
      pen.beginPath();
      pen.moveTo(w / 2 + r0 * Math.cos(a), h / 2 + r0 * Math.sin(a));
      pen.lineTo(w / 2 + r1 * Math.cos(a), h / 2 + r1 * Math.sin(a));
      pen.stroke();
    }
    pen.strokeStyle = '#C8362A';
    pen.lineWidth = 3;
    const a = PI * 0.75 + 0.62 * PI * 1.5;
    pen.beginPath();
    pen.moveTo(w / 2, h / 2);
    pen.lineTo(w / 2 + w * 0.36 * Math.cos(a), h / 2 + w * 0.36 * Math.sin(a));
    pen.stroke();
    text(pen, label, w / 2, h * 0.74, { font: fitFont(pen, label, w * 0.4, Math.floor(h * 0.12), FACE, 700), color: DARK, align: 'center', base: 'middle' });
  };
}
// A panel face: a dark grey plate with a title strip, readouts and legends, each placed in fractions
// of the plate.
function panelFace(title, readouts, legends, { bg = '#3C4248', strip = '#D9DBD8' } = {}) {
  return (pen, w, h) => {
    pen.fillStyle = bg;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = strip;
    pen.fillRect(0, 0, w, h * 0.16);
    text(pen, title, w / 2, h * 0.085, { font: fitFont(pen, title, w * 0.9, Math.floor(h * 0.1), FACE, 700), color: DARK, align: 'center', base: 'middle' });
    pen.strokeStyle = '#7C858D';
    pen.lineWidth = 2;
    pen.strokeRect(3, 3, w - 6, h - 6);
    for (const [words, x, y, ww, hh, colour] of readouts) {
      pen.fillStyle = INK.glass;
      pen.fillRect(x * w, y * h, ww * w, hh * h);
      pen.strokeStyle = '#8D969E';
      pen.strokeRect(x * w, y * h, ww * w, hh * h);
      text(pen, words, (x + ww / 2) * w, (y + hh / 2) * h, { font: fitFont(pen, words, ww * w * 0.76, Math.floor(hh * h * 0.6), MONO, 700), color: colour, align: 'center', base: 'middle' });
    }
    for (const [words, x, y, ww] of legends) {
      text(pen, words, x * w, y * h, { font: fitFont(pen, words, ww * w, Math.floor(h * 0.07), FACE, 700), color: '#E6E8E4', align: 'center', base: 'middle' });
    }
  };
}
// The face of an avionics unit: its name on a white strip, connectors, a vent and a bar code.
function unitFace(name, kind) {
  return (pen, w, h) => {
    pen.fillStyle = kind % 2 ? '#4C535B' : '#596169';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#272B30';
    pen.lineWidth = 3;
    pen.strokeRect(1.5, 1.5, w - 3, h - 3);
    pen.fillStyle = '#E8EAE6';
    pen.fillRect(w * 0.08, h * 0.1, w * 0.46, h * 0.2);
    text(pen, name, w * 0.31, h * 0.2, { font: fitFont(pen, name, w * 0.42, Math.floor(h * 0.15), FACE, 700), color: DARK, align: 'center', base: 'middle' });
    // Round connectors with their pins.
    const plugs = 2 + (kind % 2);
    for (let k = 0; k < plugs; k += 1) {
      const [x, y, r] = [w * (0.16 + k * 0.2), h * 0.62, h * 0.12];
      pen.fillStyle = '#9AA1A8';
      pen.beginPath();
      pen.arc(x, y, r, 0, TAU);
      pen.fill();
      pen.fillStyle = '#23272B';
      pen.beginPath();
      pen.arc(x, y, r * 0.7, 0, TAU);
      pen.fill();
      pen.fillStyle = '#C9A24A';
      for (let p = 0; p < 6; p += 1) pen.fillRect(x + r * 0.4 * Math.cos(p) - 1.5, y + r * 0.4 * Math.sin(p) - 1.5, 3, 3);
    }
    // The vent slots and the bar code.
    pen.fillStyle = '#2B3035';
    for (let k = 0; k < 6; k += 1) pen.fillRect(w * 0.66, h * (0.14 + k * 0.07), w * 0.26, h * 0.03);
    pen.fillStyle = '#E8EAE6';
    pen.fillRect(w * 0.66, h * 0.62, w * 0.26, h * 0.2);
    pen.fillStyle = DARK;
    for (let k = 0; k < 18; k += 1) if (hash(kind * 40 + k) > 0.4) pen.fillRect(w * (0.68 + k * 0.012), h * 0.64, w * 0.008, h * 0.12);
  };
}
// The breaker panel: rows of breakers, each with its legend under it (BREAKERS places the knobs).
const BREAKERS = { rows: 4, cols: 6, top: 0.27, pitch: 0.19, left: 0.16, step: 0.136 };
const BREAKER_NAMES = ['ECS FAN 1', 'ECS FAN 2', 'GLYCOL', 'CO2 SENS', 'H2O PUMP', 'HEATER', 'FCC 1', 'FCC 2', 'IMU', 'RADAR', 'COMM S', 'COMM VHF', 'LIGHTS M', 'LIGHTS B', 'STRIP', 'GALLEY', 'LIFT', 'HATCH', 'RCS A', 'RCS B', 'GIMBAL', 'IGN', 'BATT CHG', 'BUS TIE'];
function breakerFace(pen, w, h) {
  pen.fillStyle = '#3A4046';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#D9DBD8';
  pen.fillRect(0, 0, w, h * 0.12);
  const title = 'CIRCUIT BREAKERS  BUS A / B';
  text(pen, title, w / 2, h * 0.065, { font: fitFont(pen, title, w * 0.9, Math.floor(h * 0.06), FACE, 700), color: DARK, align: 'center', base: 'middle' });
  for (let r = 0; r < BREAKERS.rows; r += 1) {
    pen.fillStyle = '#596067';
    pen.fillRect(w * 0.05, h * (BREAKERS.top + r * BREAKERS.pitch - 0.06), w * 0.9, h * 0.14);
    for (let c = 0; c < BREAKERS.cols; c += 1) {
      const name = BREAKER_NAMES[r * BREAKERS.cols + c];
      const x = w * (BREAKERS.left + c * BREAKERS.step);
      pen.fillStyle = '#1B1E21';
      pen.beginPath();
      pen.arc(x, h * (BREAKERS.top + r * BREAKERS.pitch), w * 0.032, 0, TAU);
      pen.fill();
      text(pen, name, x, h * (BREAKERS.top + r * BREAKERS.pitch + 0.055), { font: fitFont(pen, name, w * BREAKERS.step * 0.9, Math.floor(h * 0.032), FACE, 700), color: '#F0F1EE', align: 'center', base: 'middle' });
    }
  }
}
function medical(pen, w, h) {
  pen.fillStyle = '#F2F2EF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2E8B57';
  pen.fillRect(w * 0.08, h * 0.08, w * 0.84, h * 0.6);
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(w * 0.42, h * 0.16, w * 0.16, h * 0.44);
  pen.fillRect(w * 0.28, h * 0.3, w * 0.44, h * 0.16);
  text(pen, 'MEDICAL', w / 2, h * 0.84, { font: fitFont(pen, 'MEDICAL', w * 0.8, Math.floor(h * 0.18), FACE, 700), color: DARK, align: 'center', base: 'middle' });
}
// The flight log's cover: its title on a white label, the ship's number, a band of the accent.
function logCover(pen, w, h) {
  pen.fillStyle = '#26365A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#B58CFF';
  pen.fillRect(0, h * 0.84, w, h * 0.06);
  pen.fillStyle = '#F1F0EA';
  pen.fillRect(w * 0.14, h * 0.16, w * 0.72, h * 0.34);
  pen.strokeStyle = DARK;
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.17, h * 0.19, w * 0.66, h * 0.28);
  for (const [words, y, size] of [['FLIGHT LOG', 0.28, 0.1], ['HN-7  HERON', 0.4, 0.07]]) {
    text(pen, words, w / 2, h * y, { font: fitFont(pen, words, w * 0.58, Math.floor(h * size), FACE, 700), color: DARK, align: 'center', base: 'middle' });
  }
  const vol = 'VOL 3';
  text(pen, vol, w / 2, h * 0.68, { font: fitFont(pen, vol, w * 0.5, Math.floor(h * 0.07), FACE, 700), color: '#E6E8E4', align: 'center', base: 'middle' });
}
// Its open page: ruled, a printed head and the entries written in.
const LOG_LINES = ['FLT 006  LIFT OUT, CLIMB, PITCH OVER  NOMINAL', 'FLIP AT 0.48, BRAKE 0.68 TO 0.92  FUEL 31%', 'ORBIT  RADAR LOCK ON TARGET  GOOD', 'HOME  SETTLED ON THE BERTH  LEGS OK', 'LIFT FALL 3 CHAFED AT SHEAVE  TAPED', 'GALLEY WARMER RUNS HOT  SET TO 2', 'NET 1 RESTOWED  FILTERS 2 LEFT'];
function logPage(pen, w, h) {
  pen.fillStyle = '#F3EFE2';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#26365A';
  pen.fillRect(0, 0, w, h * 0.1);
  const head = 'HN-7  FLIGHT LOG  DECK 2';
  text(pen, head, w / 2, h * 0.05, { font: fitFont(pen, head, w * 0.84, Math.floor(h * 0.06), FACE, 700), color: '#F3EFE2', align: 'center', base: 'middle' });
  const pitch = 0.82 / LOG_LINES.length;
  pen.strokeStyle = 'rgba(70, 110, 170, 0.45)';
  pen.lineWidth = 1;
  for (let k = 0; k <= LOG_LINES.length; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.06, h * (0.15 + k * pitch));
    pen.lineTo(w * 0.94, h * (0.15 + k * pitch));
    pen.stroke();
  }
  pen.strokeStyle = 'rgba(200, 54, 42, 0.5)';
  pen.beginPath();
  pen.moveTo(w * 0.12, h * 0.11);
  pen.lineTo(w * 0.12, h * 0.98);
  pen.stroke();
  LOG_LINES.forEach((line, k) => {
    text(pen, line, w * 0.14, h * (0.15 + (k + 0.62) * pitch), { font: fitFont(pen, line, w * 0.79, Math.floor(h * pitch * 0.5), MONO, 400), color: '#1E2C4E', align: 'left', base: 'middle' });
  });
}

const PLATES = [
  ['dock', 512, 96, legend(['DOCKING HATCH', 'EQUALIZE PRESSURE BEFORE OPENING'], { bg: '#2E3338', ink: '#F2F2EE' })],
  ['gauge', 128, 128, gauge('PSI')],
  ['galley', 256, 56, legend(['GALLEY'], { bg: '#F4F4F1', rule: false })],
  ['food1', 160, 44, legend(['FOOD  1'])],
  ['food2', 160, 44, legend(['FOOD  2'])],
  ['drink', 160, 44, legend(['DRINKS'])],
  ['wipes', 160, 44, legend(['WIPES / UTENSILS'])],
  ['warmer', 160, 44, legend(['FOOD WARMER'])],
  ['dispense', 192, 144, panelFace('WATER', [['82 C', 0.1, 0.28, 0.8, 0.26, INK.green]], [['HOT', 0.2, 0.86, 0.26], ['AMB', 0.5, 0.86, 0.26], ['COLD', 0.8, 0.86, 0.26]])],
  ['env', 384, 288, panelFace('MID DECK  ENVIRONMENT', [['21.4 C', 0.07, 0.24, 0.4, 0.18, INK.green], ['PPO2 21.2', 0.53, 0.24, 0.4, 0.18, INK.green], ['FAN 2', 0.07, 0.48, 0.4, 0.14, INK.amber], ['RH 41%', 0.53, 0.48, 0.4, 0.14, INK.blue]], [['LIGHTS', 0.27, 0.92, 0.2], ['FAN', 0.5, 0.92, 0.16], ['HEAT', 0.73, 0.92, 0.18]])],
  ['hazard', 512, 48, hazard],
  ['airlock', 320, 72, legend(['AIRLOCK', 'INNER HATCH'], { bg: '#2E3338', ink: '#F2F2EE' })],
  ['midname', 320, 72,legend(['MID DECK', 'HN-7  DECK 2'], { bg: '#2E3338', ink: '#F2F2EE' })],
  ['lid', 352, 72, legend(['FLOOR HATCH', 'LATCH SHUT BEFORE BURN'], { bg: '#E8B020' })],
  ['net', 224, 48, legend(['STOWAGE NET 1'], { bg: '#2E3338', ink: '#F2F2EE' })],
  ['netbag', 192, 80, legend(['CREW PREF KIT', 'BAG 2 OF 2'])],
  ['filters', 192, 96, legend(['SPARE FILTERS', 'ECS  QTY 2'], { bg: '#F4F4F1' })],
  ['tunnel', 224, 144, panelFace('TUNNEL', [['NO VESSEL', 0.1, 0.27, 0.8, 0.3, INK.red]], [['DOCK PRESS  0.0', 0.5, 0.78, 0.84]])],
  ['logcover', 256, 320, logCover],
  ['logpage', 512, 384, logPage],
  ['medkit', 128, 128, medical],
  ['fire', 128, 44, legend(['FIRE'], { bg: '#C8362A', ink: '#FFFFFF' })],
  ['bayname', 320, 72, legend(['EQUIPMENT BAY', 'HN-7  DECK 1'], { bg: '#2E3338', ink: '#F2F2EE' })],
  ['bunkA', 176, 48, legend(['BUNK  A'])],
  ['bunkB', 176, 48, legend(['BUNK  B'])],
  ['batt1', 176, 60, legend(['BATT 1', '28 V  400 AH'], { bg: '#E8B020' })],
  ['batt2', 176, 60, legend(['BATT 2', '28 V  400 AH'], { bg: '#E8B020' })],
  ['batt3', 176, 60, legend(['BATT 3', '28 V  400 AH'], { bg: '#E8B020' })],
  ['batt4', 176, 60, legend(['BATT 4', '28 V  400 AH'], { bg: '#E8B020' })],
  ['ecs', 576, 272, panelFace('ENVIRONMENTAL CONTROL  AIR PLANT', [['CO2 0.31 KPA', 0.06, 0.26, 0.42, 0.2, INK.green], ['FLOW 2.4 KG/H', 0.52, 0.26, 0.42, 0.2, INK.green]], [['FAN 1', 0.16, 0.62, 0.2], ['FAN 2', 0.38, 0.62, 0.2], ['WATER SEP SEL', 0.76, 0.62, 0.34], ['CO2 CANISTERS BELOW', 0.5, 0.86, 0.6]], { bg: '#6E777F' })],
  ['canA', 192, 44, legend(['CO2  PRIM'])],
  ['canB', 192, 44, legend(['CO2  SEC'])],
  ['cb', 336, 464, breakerFace],
  ['ctb', 192, 96, legend(['CARGO BAG 04', 'SPARES  RCS'])],
  ['recess', 416, 72, legend(['LIFT RECESS', 'NO STOWAGE BEHIND PANEL'], { bg: '#2E3338', ink: '#F2F2EE' })],
  ['engine', 416, 96, legend(['ENGINE ACCESS', 'DO NOT OPEN IN FLIGHT'], { bg: '#E8B020' })],
  ['o2', 160, 44, legend(['OXYGEN'], { bg: '#2E8B57', ink: '#FFFFFF' })],
  ['tools', 224, 48, legend(['TOOLS'])],
  ['lockers', 256, 48, legend(['CREW LOCKERS'])],
  ...['FCC 1', 'IMU', 'COMM S-BAND', 'PWR DIST', 'DATA REC', 'RADAR PROC'].map((name, k) => [`lru${k}`, 256, 160, unitFace(name, k)]),
];

// The sheet: the plates packed in shelves, and where each lies on it in uv.
let sheet = null;
function placards() {
  if (sheet) return sheet;
  const width = 2048;
  const where = {};
  let [x, y, row] = [0, 0, 0];
  for (const [name, w, h] of [...PLATES].sort((p, q) => q[2] - p[2])) {
    if (x + w > width) [x, y, row] = [0, y + row + 4, 0];
    where[name] = [x, y, w, h];
    x += w + 4;
    row = Math.max(row, h);
  }
  let height = 256;
  while (height < y + row) height *= 2;
  const draw = (pen) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, width, height);
    for (const [name, , , paint] of PLATES) {
      const [px, py, w, h] = where[name];
      pen.save();
      pen.translate(px, py);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      paint(pen, w, h);
      pen.restore();
    }
  };
  const map = canvasTex(width, height, draw);
  const uv = {};
  for (const [name, [px, py, w, h]] of Object.entries(where)) uv[name] = [(px + 1) / width, 1 - (py + h - 1) / height, (px + w - 1) / width, 1 - (py + 1) / height];
  sheet = { material: Object.assign(std('#FFFFFF', { rough: 0.65 }), { map }), uv };
  return sheet;
}

// A placard `name`, w by h, on a frame's face at (a, b), d out from it.
function placard(into, f, a, b, d, w, h, name) {
  const [u0, v0, u1, v1] = placards().uv[name];
  quad(into, [at(f, a - w / 2, b - h / 2, d), at(f, a + w / 2, b - h / 2, d), at(f, a + w / 2, b + h / 2, d), at(f, a - w / 2, b + h / 2, d)], f.n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A round dial's face cut from the middle of the placard `name`, and a label wrapped round an upright
// bottle of radius r whose axis stands at (a, d).
function dial(into, f, a, b, d, r, name, sides = 40) {
  const [u0, v0, u1, v1] = placards().uv[name];
  const uv = (t, k) => [u0 + (u1 - u0) * (0.5 + 0.5 * k * Math.cos(t)), v0 + (v1 - v0) * (0.5 + 0.5 * k * Math.sin(t))];
  skin(into, [0, 1].map((k) => steps(sides, 0, TAU).map((t) => ({ p: round(f, a, b, d, r * k, t), n: f.n, uv: uv(t, k) }))));
}
function wrapped(into, f, a, b, d, r, w, h, name) {
  const [u0, v0, u1, v1] = placards().uv[name];
  skin(into, [0, 1].map((k) => steps(10, 0, 1).map((s) => {
    const t = ((s - 0.5) * w) / r;
    return { p: at(f, a + r * Math.sin(t), b + (k - 0.5) * h, d + r * Math.cos(t)), n: dir(f, Math.sin(t), 0, Math.cos(t)), uv: [u0 + (u1 - u0) * s, v0 + (v1 - v0) * k] };
  })));
}

// The photographed grain of the deck's own materials (wear.js), as kit.js wears the shared ones: the
// paints a moulded enamel, the covers and the curtain woven, the bench's slats an open wood grain, and
// the engine cover a diamond deck plate.
const WORN = { ship: 'heron', room: 'room', ahead: 0, grime: 0.22, chips: 0, relief: 0.1, spread: 0.12, dirt: '#2A2621' };
const ENAMEL = { ...WORN, set: 'plastic', setScale: 0.5, setStrength: [1, 3, 1.4], mirror: 0.25 };
const WOVEN = { ...WORN, set: 'canvas', setScale: 0.3, setStrength: [0.45, 1.6, 0.8] };
const GRAIN = {
  wood: { ...WORN, set: 'veneer', setScale: 0.6, setStrength: [1, 1.6, 1.5], mirror: 0.15 },
  label: { ...ENAMEL, setStrength: [0.3, 1, 1], grime: 0.12, mirror: 0.12 },
  tread: { ...WORN, set: 'plate', setScale: 0.5, setStrength: [0.7, 1.6, 1.2], mirror: 0.5 },
  cloth: WOVEN,
  khaki: WOVEN,
  curtain: { ...WOVEN, setScale: 0.22 },
  paper: { ...WOVEN, setStrength: [0.1, 0.4, 0.4] },
  binder: { ...WORN, set: 'leather', setScale: 0.3, setStrength: [0.4, 1.5, 1] },
  red: ENAMEL,
  yellow: ENAMEL,
  orange: ENAMEL,
  green: ENAMEL,
};

// The deck's own materials besides kit.js's shared ones: the bench's wood, the sheet of placards,
// cloth, cargo bags, red, yellow and green paint, and the batteries' orange terminals.
let local = null;
function materials() {
  if (local) return local;
  local = {
    ...surfaces(),
    ring: lamps().ring,
    strip: lamps().strip,
    amber: lamps().amber,
    wood: Object.assign(std('#FFFFFF', { rough: 0.6 }), { map: canvasTex(256, 512, woodGrain) }),
    label: placards().material,
    cloth: std('#5E6C80', { rough: 0.95 }),
    khaki: std('#A8996F', { rough: 0.95 }),
    red: std('#B3342B', { rough: 0.45, metal: 0.2 }),
    yellow: std('#E3AE22', { rough: 0.6 }),
    orange: std('#D3762A', { rough: 0.5 }),
    green: std('#3F8F5E', { rough: 0.5, metal: 0.2 }),
    curtain: std('#34435E', { rough: 0.95 }),
    binder: std('#26365A', { rough: 0.7 }),
    paper: std('#F3EFE2', { rough: 0.9 }),
    tread: std(COLOURS.steel, { rough: 0.4, metal: 0.65 }),
  };
  for (const [name, grain] of Object.entries(GRAIN)) wear(local[name], grain);
  return local;
}

// Heaps for one zone, one for each material, made into meshes at the end.
function heaps() {
  const made = {};
  return { h: (name) => (made[name] ??= bin()), made };
}
function finish(parent, made, prefix) {
  const mats = materials();
  for (const [name, into] of Object.entries(made)) mesh(parent, into, mats[name], `hn-deck-${prefix}-${name}`);
}

///////////////
// A deck's shell
///////////////

// The walls (in `skin`, with `holes` by side), floor and ceiling of a deck cut at `clip`; the dark
// kick band at the floor, the light strip in its cove under the ceiling, and the ribs at the
// octagon's corners.
function shellOf(h, deck, { y, top, skin, holes = {}, clip = -Infinity, floorHoles = [], ceilingHoles = [] }) {
  for (const { i, a, b } of sides(deck, 0, clip)) wall(h(skin), a, b, y, top, holes[i] ?? []);
  const outline = clip > -Infinity ? clipped(octagon(HALF[deck], CORNER), clip) : octagon(HALF[deck], CORNER);
  plate(h('floor'), outline, y, 1, floorHoles);
  plate(h('ceiling'), outline, top, -1, ceilingHoles);
  for (const { a, b } of sides(deck, 0.012, clip)) {
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const along = [b[0] - a[0], 0, b[1] - a[1]];
    const long = Math.hypot(along[0], along[2]) / 2;
    const inward = [-mid[0], 0, -mid[1]];
    block(h('desk'), [mid[0], y + 0.05, mid[1]], [along, UP, inward], [long, 0.05, 0.012], ['-w']);          // kick band
    block(h('white'), [mid[0], top - 0.105, mid[1]], [along, UP, inward], [long, 0.012, 0.035], ['-w']);      // the cove's lip under the strip
    block(h('rib'), [mid[0], top - 0.02, mid[1]], [along, UP, inward], [long, 0.02, 0.02], ['-w']);           // the cornice over it
  }
  for (const { a, b } of sides(deck, 0.015, clip)) {
    const inward = unit([-(a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2]);
    quad(h('strip'), [[a[0], top - 0.088, a[1]], [b[0], top - 0.088, b[1]], [b[0], top - 0.045, b[1]], [a[0], top - 0.045, a[1]]], inward);
  }
  for (const [x, z] of octagon(HALF[deck] - 0.015, CORNER).filter(([cx]) => cx >= clip + 0.05)) {
    const inward = unit([-x, 0, -z]);
    block(h('rib'), [x, (y + top) / 2, z], [[inward[2], 0, -inward[0]], UP, inward], [0.035, (top - y) / 2 - 0.12, 0.018], ['-w']);
  }
}

// A round lamp let into the ceiling at [x, z], its lens lit.
function downlight(h, x, y, z, r = 0.12) {
  const f = onCeiling(x, y, z);
  turned(h('rib'), f, 0, 0, [[r + 0.025, 0], [r + 0.025, 0.035], [r, 0.035], [r, 0.02]], 0.01);
  disc(h('ring'), f, 0, 0, 0.028, r + 0.001, 48);
}

// A grille in the ceiling: a frame and its slots.
function grille(h, x, y, z, w, d) {
  const f = onCeiling(x, y, z);
  boxF(h('rib'), f, 0, 0, 0.012, w, d, 0.024, ['-w']);
  for (let k = 0; k < 6; k += 1) boxF(h('dark'), f, 0, -d / 2 + 0.06 + (k * (d - 0.12)) / 5, 0.025, w - 0.08, 0.018, 0.004, ['-w']);
}

///////////////
// The ladder and its hatches
///////////////

// The ladder's rails and rungs on the well's aft face from y0 to y1, and stand-offs to the aft wall
// at `back` at the heights in `stays`.
function ladder(h, y0, y1, back, stays) {
  const z = L.rungs;
  for (const x of L.rails) {
    rod(h('rail'), [x, y0, z], [x, y1, z], 0.025, 8);
    for (const y of stays) {
      rod(h('steel'), [x, y, z], [x, y, back], 0.012, 5);
      cube(h('steel'), 0.07, 0.07, 0.012, x, y, back + 0.006, ['-w']);
    }
  }
  for (let y = y0 + 0.3; y < y1 - 0.05; y += 0.3) {
    rod(h('rail'), [L.rails[0], y, z + 0.01], [L.rails[1], y, z + 0.01], 0.019, 6);
    cube(h('dark'), L.rails[1] - L.rails[0] - 0.08, 0.008, 0.03, L.x, y + 0.019, z + 0.01, ['-v']);   // the tread on each rung
  }
}

// The hatch through the floor at y over the well: its sides down through the slab to the ceiling
// under it at `lo`, a raised coaming with hazard stripes, guard rails along its two x sides back to
// the aft wall with mid rails and toe boards in the trim, the lid hinged on its +x edge and standing
// open, and, at the top deck, the ladder's rails carried on up as grab handles.
function hatch(h, y, lo, deck, { grabs = false } = {}) {
  const [x0, x1] = W.x;
  const [z0, z1] = W.z;
  quad(h('rib'), [[x0, lo, z0], [x0, y, z0], [x0, y, z1], [x0, lo, z1]], [1, 0, 0]);
  quad(h('rib'), [[x1, lo, z0], [x1, y, z0], [x1, y, z1], [x1, lo, z1]], [-1, 0, 0]);
  quad(h('rib'), [[x0, lo, z1], [x1, lo, z1], [x1, y, z1], [x0, y, z1]], [0, 0, -1]);
  quad(h('rib'), [[x0, lo, z0], [x1, lo, z0], [x1, y, z0], [x0, y, z0]], [0, 0, 1]);
  // The coaming: a lip 3 cm high and 5 cm wide round the opening, striped on top.
  const lip = 0.03;
  const [u0, v0, u1, v1] = placards().uv.hazard;
  for (const [ax, az, bx, bz] of [[x0 - 0.05, z0 - 0.05, x1 + 0.05, z0], [x0 - 0.05, z1, x1 + 0.05, z1 + 0.05], [x0 - 0.05, z0, x0, z1], [x1, z0, x1 + 0.05, z1]]) {
    quad(h('label'), [[ax, y + lip, az], [bx, y + lip, az], [bx, y + lip, bz], [ax, y + lip, bz]], UP, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
    cube(h('desk'), bx - ax, lip, bz - az, (ax + bx) / 2, y + lip / 2, (az + bz) / 2, ['+v', '-v']);
  }
  // The guard rails, with a mid rail and a purple toe board.
  const back = -HALF[deck] + 0.06;
  for (const x of [x0 - 0.06, x1 + 0.06]) {
    pipe(h('rail'), [[x, y, z1 + 0.04], [x, y + 1.0, z1 + 0.04], [x, y + 1.0, back], [x, y, back]], 0.022, 8);
    rod(h('rail'), [x, y + 0.52, z1 + 0.04], [x, y + 0.52, back], 0.016, 6);
    cube(h('trim'), 0.012, 0.1, z1 + 0.02 - back, x, y + 0.05 + lip, (z1 + 0.04 + back) / 2);
    for (const z of [z1 + 0.04, back]) cube(h('steel'), 0.07, 0.012, 0.07, x, y + 0.006, z, ['-v']);   // the posts' feet
  }
  if (grabs) for (const x of L.rails) rod(h('rail'), [x, y, L.rungs], [x, y + 1.05, L.rungs], 0.025, 8);
  // The lid, hinged on the +x edge and standing open between the well and the guard rail: its upper
  // face to the wall, its underside, padded and sealed, to the well, with its latch handle and a
  // placard.
  const f = frameOf([x1 + 0.02, y + lip, (z0 + z1) / 2], [0, 0, -1], UP, [-1, 0, 0]);
  const lw = z1 - z0;
  boxF(h('rib'), f, 0, 0.42, 0, lw - 0.02, 0.8, 0.026);
  boxF(h('seat'), f, 0, 0.42, 0.016, lw - 0.14, 0.66, 0.008, ['-w']);
  for (const [a, b, w, hh] of [[0, 0.06, lw - 0.06, 0.03], [0, 0.78, lw - 0.06, 0.03], [-lw / 2 + 0.04, 0.42, 0.03, 0.72], [lw / 2 - 0.04, 0.42, 0.03, 0.72]]) boxF(h('dark'), f, a, b, 0.016, w, hh, 0.01, ['-w']);
  pipe(h('steel'), [at(f, -0.12, 0.64, 0.02), at(f, -0.12, 0.64, 0.06), at(f, 0.12, 0.64, 0.06), at(f, 0.12, 0.64, 0.02)], 0.01, 5);
  placard(h('label'), f, 0, 0.38, 0.021, 0.42, 0.086, 'lid');
  for (const a of [-0.3, 0, 0.3]) rod(h('steel'), at(f, a - 0.08, 0.005, -0.01), at(f, a + 0.08, 0.005, -0.01), 0.016, 6);   // the hinge's knuckles
}

///////////////
// The mid deck
///////////////

function midDeck(zone, own) {
  const { h, made } = heaps();
  const top = CEILING.mid;
  const HM = HALF.mid;
  const S = HM - CORNER;                            // where each straight wall ends and its chamfers begin
  const dock = LAYOUT.docking;
  const ports = GLASS.ports;
  const PH = 0.22;                                  // the half width of the square cut for a port
  const DH = dock.r + 0.02;                         // and for the docking hatch
  shellOf(h, 'mid', {
    y: M,
    top,
    skin: 'padding',
    clip: CLIP,
    holes: {
      0: [[S - DH, S + DH, dock.y - DH, dock.y + DH]],
      2: ports.x.map((x) => [S - x - PH, S - x + PH, ports.y - PH, ports.y + PH]),
    },
    floorHoles: [WELL_HOLE],
    ceilingHoles: [WELL_HOLE],
  });
  // The light grey apron round the hatch in the floor, as the HLS deck has round its hatch (31).
  plate(h('rib'), rectPoints(W.x[0] - 0.3, W.x[1] + 0.26, -HM + 0.06, W.z[1] + 0.3), M + 0.003, 1, [rectPoints(W.x[0] - 0.05, W.x[1] + 0.05, W.z[0] - 0.05, W.z[1] + 0.05)]);

  // The mid deck's face of the airlock's wall (LAYOUT.airlock.wall), round the inner hatch: lift.js
  // builds the wall's airlock face, the reveal and the sliding door; this is the face the deck sees,
  // with the hatch's dark gasketed frame (22), its grab bars and placard, and the kick band, cove and
  // strip carried across it.
  const IN = LAYOUT.inner;
  const iz = IN.wide / 2;
  const ih = M + IN.high;
  wall(h('padding'), [CLIP, -HM], [CLIP, HM], M, top, [[HM - iz, HM + iz, M - 0.05, ih]]);
  const fi = onWall(CLIP, 0, M, [1, 0, 0]);
  for (const a of [-1, 1]) {
    boxF(h('desk'), fi, (a * (iz + 0.1 + HM)) / 2, 0.05, 0.012, HM - iz - 0.1, 0.1, 0.024, ['-w']);   // kick band
    boxF(h('dark'), fi, a * (iz + 0.05), IN.high / 2 + 0.02, 0.018, 0.1, IN.high + 0.04, 0.036, ['-w']);
    boxF(h('rib'), fi, a * (iz + 0.05), IN.high / 2 + 0.02, 0.037, 0.04, IN.high - 0.1, 0.004, ['-w']);
    grabRail(h('rail'), at(fi, a * (iz + 0.24), 0.8, 0), at(fi, a * (iz + 0.24), 1.7, 0), dir(fi, 0, 0, 0.065));
  }
  boxF(h('dark'), fi, 0, IN.high + 0.06, 0.018, IN.wide + 0.2, 0.12, 0.036, ['-w']);
  for (let k = 0; k < 8; k += 1) {
    const a = -iz - 0.05 + ((k + 0.5) / 8) * (IN.wide + 0.1);
    bolt(h('steel'), at(fi, a, IN.high + 0.06, 0.036), fi.n);
  }
  placard(h('label'), fi, 0, IN.high + 0.26, 0.004, 0.4, 0.09, 'airlock');
  block(h('white'), [CLIP + 0.035, top - 0.105, 0], [[0, 0, 1], UP, [1, 0, 0]], [HM - 0.02, 0.012, 0.035], ['-w']);
  block(h('rib'), [CLIP + 0.02, top - 0.02, 0], [[0, 0, 1], UP, [1, 0, 0]], [HM - 0.02, 0.02, 0.02], ['-w']);
  quad(h('strip'), [[CLIP + 0.015, top - 0.088, -HM], [CLIP + 0.015, top - 0.088, HM], [CLIP + 0.015, top - 0.045, HM], [CLIP + 0.015, top - 0.045, -HM]], [1, 0, 0]);

  // The bench along the +z wall: a white plinth with drawers, its seat in wood slats edged in the
  // trim, three back cushions under the ports, two lap belts and a grab rail over the ports.
  const BN = LAYOUT.bench;
  const bw = BN.x[1] - BN.x[0];
  const fb = onWall((BN.x[0] + BN.x[1]) / 2, HM, M, [0, 0, -1]);
  const deep = HM - BN.z[0];
  const seat = BN.top - M;
  boxF(h('white'), fb, 0, (seat - 0.05 + 0.06) / 2, deep / 2, bw - 0.02, seat - 0.05 - 0.06, deep - 0.06);
  boxF(h('desk'), fb, 0, 0.03, deep / 2 - 0.02, bw - 0.06, 0.06, deep - 0.12);
  for (const a of [-bw / 3, 0, bw / 3]) {
    boxF(h('rib'), fb, a, 0.22, deep - 0.03, bw / 3 - 0.05, 0.2, 0.014, ['-w']);
    pipe(h('steel'), [at(fb, a - 0.12, 0.25, deep - 0.023), at(fb, a - 0.12, 0.25, deep - 0.002), at(fb, a + 0.12, 0.25, deep - 0.002), at(fb, a + 0.12, 0.25, deep - 0.023)], 0.008, 5);
  }
  // The seat: five wood slats along the bench on a dark bed that shows in the gaps between them.
  boxF(h('dark'), fb, 0, seat - 0.035, deep / 2, bw - 0.01, 0.03, deep - 0.01);
  const slats = 5;
  for (let k = 0; k < slats; k += 1) boxF(h('wood'), fb, 0, seat - 0.018, (k + 0.5) * (deep / slats), bw, 0.036, deep / slats - 0.014, ['-v']);
  rod(h('trim'),at(fb, -bw / 2, seat - 0.025, deep + 0.012), at(fb, bw / 2, seat - 0.025, deep + 0.012), 0.016, 6);
  for (const a of [-bw / 3, 0, bw / 3]) {
    const [cw, ch] = [bw / 3 - 0.03, 0.5];
    soft(h('cloth'), fb, a, 0.8, 0.035, cw, ch, 0.07, 0.024);
    // Its stuffed face, drawn in at four buttons.
    const tufts = [-1, 1].flatMap((s) => [-1, 1].map((t) => [a + s * 0.12, 0.8 + t * 0.11]));
    const depth = (x, y) => 0.064 + 0.028 * stuffed(Math.min(cw / 2 - 0.02 - Math.abs(x - a), ch / 2 - 0.02 - Math.abs(y - 0.8)), 0.08) - tufts.reduce((sum, [p, q]) => sum + 0.015 * Math.exp(-(((x - p) ** 2 + (y - q) ** 2) / 0.0011)), 0);
    const face = swollen(fb, depth);
    skin(h('cloth'), steps(16, 0.8 - ch / 2 + 0.02, 0.8 + ch / 2 - 0.02).map((y) => steps(20, a - cw / 2 + 0.02, a + cw / 2 - 0.02).map((x) => face(x, y))));
    for (const [p, q] of tufts) bolt(h('dark'), at(fb, p, q, depth(p, q) - 0.001), fb.n, 0.011, 0.006);
  }
  for (const a of [-bw / 4, bw / 4]) {
    boxF(h('seat'), fb, a, seat + 0.004, deep * 0.52, 0.05, 0.008, deep * 0.8);
    boxF(h('steel'), fb, a, seat + 0.01, deep * 0.62, 0.07, 0.012, 0.055);
  }
  grabRail(h('rail'), at(fb, -bw / 2 + 0.06, 1.93, 0), at(fb, bw / 2 - 0.06, 1.93, 0), dir(fb, 0, 0, 0.07));

  // The two portholes over the bench (GLASS.ports): a round tube through the wall to the pane, a
  // bolted bezel and its gasket.
  ports.x.forEach((x, k) => {
    const f = onWall(x, HM, M, [0, 0, -1]);
    const b = ports.y - M;
    const r = ports.r;
    collar(h('padding'), f, 0, b, 0, PH, r, 64, (q) => [S - q[0], q[1]]);
    tube(h('dark'), f, 0, b, 0, -0.14, r, 64, true);
    turned(h('rib'), f, 0, b, [[r + 0.09, 0], [r + 0.09, 0.016], [r, 0.016], [r, 0]], 0.007, 64);
    hoop(h('dark'), f, 0, b, 0.012, r + 0.01, 0.011, 48, 8);
    for (let j = 0; j < 8; j += 1) {
      const p = round(f, 0, b, 0.016, r + 0.058, (j / 8) * TAU + PI / 8);
      bolt(h('steel'), p, f.n);
    }
    const pane = new THREE.Mesh(new THREE.CircleGeometry(r + 0.005, 64), basic('#A8C6D8', { opacity: 0.12, fog: false }));
    pane.position.set(...at(f, 0, b, -0.1));
    pane.rotation.y = PI;
    pane.userData.outside = 'window';
    pane.name = `hn-deck-port-${k + 1}`;
    zone.add(pane);
  });

  // The docking hatch, round in the +x wall (frames 12, 21, 22): its tunnel, the dark padded door
  // with its boss and seams, the heavy white frame with bolts and latch dogs, the handwheel, and
  // beside it the equalising valve, its gauge, two grab bars and the placard.
  const fd = onWall(HM, 0, M, [-1, 0, 0]);
  const db = dock.y - M;
  const R = dock.r;
  collar(h('padding'), fd, 0, db, 0, DH, R, 80, (q) => [q[2] + S, q[1]]);
  tube(h('rib'), fd, 0, db, 0, -0.11, R, 80, true);
  disc(h('seat'), fd, 0, db, -0.1, R, 80);
  annulus(h('dark'), fd, 0, db, -0.096, R - 0.06, R, 80);
  // The door's four stuffed pads, a dark seam between each two and the boss in their middle.
  const [padIn, padOut] = [0.175, R - 0.062];
  const pad = swollen(fd, (x, y) => {
    const [p, q] = [x, y - db];
    const seam = Math.min(Math.abs(p + q), Math.abs(p - q)) * Math.SQRT1_2 - 0.006;
    return -0.1 + 0.032 * stuffed(Math.min(Math.hypot(p, q) - padIn, padOut - Math.hypot(p, q), seam), 0.07);
  });
  skin(h('seat'), steps(8, padIn, padOut).map((r) => steps(96, 0, TAU).map((t) => pad(r * Math.cos(t), db + r * Math.sin(t)))));
  turned(h('seat'), fd, 0, db, [[0.17, -0.1], [0.17, -0.05], [0, -0.05]], 0.022, 56);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + PI / 4;
    rod(h('dark'), round(fd, 0, db, -0.094, 0.19, a), round(fd, 0, db, -0.094, R - 0.07, a), 0.008, 4);
  }
  turned(h('white'), fd, 0, db, [[R + 0.17, 0], [R + 0.17, 0.035], [R, 0.035], [R, -0.004]], 0.016, 80);           // the frame white, as frame 22 rounds it
  for (let k = 0; k < 16; k += 1) bolt(h('steel'), round(fd, 0, db, 0.035, R + 0.11, (k / 16) * TAU), fd.n, 0.014, 0.012);
  // The frame's outer edge, a dark gasket between its white and the white wall, so it does not
  // vanish against the padding.
  hoop(h('dark'), fd, 0, db, 0.016, R + 0.178, 0.014, 80, 8);
  // The latch dogs: eight levers round the door's edge, each pivoted on a block on the frame, its
  // nose over the door's rim. Each is its own piece: the handwheel lifts them off the rim (DOG).
  own.dogs = [];
  for (let k = 0; k < DOG.count; k += 1) {
    const a = (k / DOG.count) * TAU + PI / DOG.count;
    const [radial, tangent] = [dir(fd, Math.cos(a), Math.sin(a)), dir(fd, -Math.sin(a), Math.cos(a))];
    const pivot = round(fd, 0, db, 0.05, R + DOG.pivot, a);
    // Its block on the frame.
    block(h('steel'), round(fd, 0, db, 0.035, R + DOG.pivot + 0.01, a), [radial, tangent, fd.n], [0.03, 0.035, 0.015]);
    const dog = new THREE.Group();
    dog.position.set(...pivot);
    dog.userData.axis = new THREE.Vector3(...tangent);
    const into = bin();
    block(into, radial.map((v) => -v * 0.045), [radial, tangent, fd.n], [0.055, 0.022, 0.014]);
    // Its pin.
    rod(into, tangent.map((v) => -v * 0.03), tangent.map((v) => v * 0.03), 0.012, 6);
    mesh(dog, into, materials().steel, `hn-deck-dog-${k + 1}`);
    zone.add(dog);
    own.dogs.push(dog);
  }
  // The handwheel, on its own so it turns: the hub, the rim and three spokes, and a spinner knob.
  own.wheel = new THREE.Group();
  own.wheel.name = 'hn-deck-wheel';
  own.wheel.position.set(...at(fd, 0, db, 0));
  zone.add(own.wheel);
  const wheel = heaps();
  const fw = frameOf([0, 0, 0], fd.t, fd.u, fd.n);
  turned(wheel.h('steel'), fw, 0, 0, [[0.045, -0.05], [0.045, 0.13], [0, 0.13]], 0.014, 32);
  hoop(wheel.h('rail'), fw, 0, 0, 0.12, 0.3, 0.018, 52, 12);
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * TAU + PI / 2;
    rod(wheel.h('rail'), round(fw, 0, 0, 0.12, 0.045, a), round(fw, 0, 0, 0.12, 0.3, a), 0.014, 5);
  }
  stub(wheel.h('red'), round(fw, 0, 0, 0.12, 0.3, PI / 6), round(fw, 0, 0, 0.2, 0.3, PI / 6), 0.016, 0.01, 20);
  finish(own.wheel, wheel.made, 'wheel');
  // What the tunnel holds: nothing docked, so the hatch stays shut however the wheel is turned.
  boxF(h('desk'), fd, 1.28, 1.42, 0.02, 0.24, 0.17, 0.04, ['-w']);
  placard(h('label'), fd, 1.28, 1.42, 0.041, 0.22, 0.14, 'tunnel');
  for (const a of [-0.98, 0.98]) grabRail(h('rail'), at(fd, a, 0.75, 0), at(fd, a, 1.85, 0), dir(fd, 0, 0, 0.065));
  const va = -1.28;
  boxF(h('desk'), fd, va, 1.12, 0.03, 0.16, 0.22, 0.06, ['-w']);
  turned(h('steel'), fd, va, 1.1, [[0.03, 0.06], [0.03, 0.122], [0, 0.122]], 0.006, 24);
  soft(h('red'), fd, va + 0.05, 1.1, 0.13, 0.13, 0.025, 0.02, 0.009);
  turned(h('desk'), fd, va, 1.45, [[0.085, 0], [0.085, 0.04], [0.066, 0.04]], 0.008, 48);
  hoop(h('steel'), fd, va, 1.45, 0.041, 0.074, 0.007, 48, 10);
  dial(h('label'), fd, va, 1.45, 0.0415, 0.07, 'gauge');
  placard(h('label'), fd, 0, db + R + 0.3, 0.004, 0.56, 0.105, 'dock');

  // The galley lockers aft on the -x side: lower cupboards, the counter, the water dispenser and
  // the food warmer in the open bay over it, the upper lockers with latches and labels, and its
  // name on the trim fascia.
  const G = LAYOUT.galley;
  const gw = G.x[1] - G.x[0];
  const gd = G.z[1] - G.z[0];
  const fg = onWall((G.x[0] + G.x[1]) / 2, G.z[0], M, [0, 0, 1]);
  for (const a of [-gw / 2 + 0.01, gw / 2 - 0.01]) boxF(h('rib'), fg, a, 1.05, gd / 2, 0.02, 2.1, gd);
  boxF(h('rib'), fg, 0, 2.115, 0.2, gw, 0.03, 0.4);
  boxF(h('desk'), fg, 0, 0.05, gd - 0.03, gw - 0.04, 0.1, 0.02);
  boxF(h('desk'), fg, 0, 0.47, gd - 0.06, gw - 0.04, 0.74, 0.01);
  for (const a of [-gw / 4, gw / 4]) {
    soft(h('white'), fg, a, 0.47, gd - 0.035, gw / 2 - 0.035, 0.72, 0.02, 0.009);
    const ha = a + (a < 0 ? 0.12 : -0.12);
    pull(h('steel'), fg, ha, 0.6, 0.78, gd - 0.03, gd - 0.004, 0.008);
  }
  boxF(h('steel'), fg, 0, 0.87, gd / 2 + 0.015, gw, 0.04, gd + 0.03);
  boxF(h('desk'), fg, 0, 1.11, 0.02, gw - 0.04, 0.44, 0.04, ['-w']);
  // The water dispenser: its white case, lit face, nozzle and three buttons, and a drink pouch.
  const wa = -gw / 4 + 0.02;
  soft(h('white'), fg, wa, 1.07, 0.19, 0.27, 0.36, 0.3, 0.016, 3);
  placard(h('label'), fg, wa, 1.15, 0.342, 0.24, 0.18, 'dispense');
  rod(h('steel'), at(fg, wa, 0.98, 0.28), at(fg, wa, 0.94, 0.28), 0.012, 6);
  own.tap = basic(INK.green, { fog: false });
  const taps = bin();
  for (const k of [-1, 0, 1]) block(taps, at(fg, wa + k * 0.072, 1.075, 0.344), [fg.t, fg.u, fg.n], [0.017, 0.009, 0.003]);
  mesh(zone, taps, own.tap, 'hn-deck-tap');
  blob(h('white'), fg, at(fg, wa, 0.93, 0.25), [0.04, 0.03, 0.025], { end: 0.7, plan: 0.7, seg: 16, rings: 8 });
  // The food warmer: a dark oven with its window and handle.
  const fa = gw / 4 - 0.01;
  soft(h('desk'), fg, fa, 1.03, 0.19, 0.28, 0.28, 0.3, 0.014);
  boxF(h('rib'), fg, fa, 1.03, 0.345, 0.26, 0.25, 0.012);
  quad(h('screen'), [at(fg, fa - 0.09, 0.95, 0.352), at(fg, fa + 0.09, 0.95, 0.352), at(fg, fa + 0.09, 1.09, 0.352), at(fg, fa - 0.09, 1.09, 0.352)], fg.n);
  pipe(h('steel'), [at(fg, fa - 0.09, 1.13, 0.35), at(fg, fa - 0.09, 1.13, 0.37), at(fg, fa + 0.09, 1.13, 0.37), at(fg, fa + 0.09, 1.13, 0.35)], 0.008, 8);
  placard(h('label'), fg, fa, 1.21, 0.302, 0.18, 0.05, 'warmer');
  // The upper lockers, two by two, each with a latch and its label.
  boxF(h('rib'), fg, 0, 1.72, 0.18, gw - 0.04, 0.76, 0.36);
  const names = ['food1', 'food2', 'drink', 'wipes'];
  [[-gw / 4, 1.91], [gw / 4, 1.91], [-gw / 4, 1.53], [gw / 4, 1.53]].forEach(([a, b], k) => {
    soft(h('white'), fg, a, b, 0.37, gw / 2 - 0.035, 0.36, 0.02, 0.009);
    soft(h('dark'), fg, a, b - 0.08, 0.385, 0.08, 0.035, 0.014, 0.006);
    placard(h('label'), fg, a, b + 0.1, 0.381, 0.17, 0.047, names[k]);
  });
  boxF(h('trim'), fg, 0, 2.17, 0.37, gw, 0.08, 0.02);
  placard(h('label'), fg, 0, 2.17, 0.381, 0.3, 0.065, 'galley');

  // The thermos at the galley, standing on the counter's front corner: a steel flask with a dark
  // grip band and its red cup for a cap. On its own, so it can be picked up.
  own.thermos = new THREE.Group();
  own.thermos.name = 'hn-deck-flask';
  const ta = gw / 2 - 0.075;
  own.thermos.position.set(...at(fg, ta, 0.89, 0.49));
  zone.add(own.thermos);
  const flask = heaps();
  const fz = frameOf([0, 0, 0], [1, 0, 0], [0, 0, -1], UP);
  turned(flask.h('steel'), fz, 0, 0, [[0, 0], [0.04, 0], [0.04, 0.19], [0.032, 0.202], [0.032, 0.22]], 0.006, 36);
  turned(flask.h('dark'), fz, 0, 0, [[0.038, 0.07], [0.043, 0.07], [0.043, 0.13], [0.038, 0.13]], 0.003, 36);
  turned(flask.h('red'), fz, 0, 0, [[0.031, 0.215], [0.044, 0.215], [0.044, 0.285], [0, 0.285]], 0.009, 36);
  finish(own.thermos, flask.made, 'flask');

  // The stowage net in the +x+z corner, held to the wall in a strap frame, with what is stowed in it
  // on its own so it settles when the net is pulled: the crew's kit bag with its tag, a rolled
  // sleeping mat in two straps, and a pack of spare filters.
  const fn = onWall(HM - CORNER / 2, HM - CORNER / 2, M, [-1, 0, -1]);
  const half = (CORNER * Math.SQRT2) / 2 - 0.06;
  own.load = new THREE.Group();
  own.load.name = 'hn-deck-load';
  zone.add(own.load);
  const load = heaps();
  blob(load.h('khaki'), fn, at(fn, -0.15, 1.0, 0.045), [0.17, 0.26, 0.04], { end: 0.6, plan: 0.75 });
  placard(load.h('label'), fn, -0.15, 1.02, 0.0875, 0.13, 0.054, 'netbag');
  // Its drawstring.
  pipe(load.h('dark'), [at(fn, -0.22, 1.25, 0.06), at(fn, -0.15, 1.31, 0.06), at(fn, -0.08, 1.25, 0.06)], 0.008, 8);
  soft(load.h('orange'), fn, 0.17, 0.92, 0.045, 0.2, 0.26, 0.07, 0.014, 3);
  placard(load.h('label'), fn, 0.17, 0.95, 0.0805, 0.17, 0.085, 'filters');
  blob(load.h('cloth'), { ...fn, t: fn.u, u: fn.t }, at(fn, 0, 1.56, 0.045), [0.075, 0.3, 0.04], { end: 0.25, plan: 0.9, rings: 16 });
  for (const a of [-0.16, 0.16]) blob(load.h('dark'), { ...fn, t: fn.u, u: fn.t }, at(fn, a, 1.56, 0.045), [0.079, 0.0125, 0.044], { end: 0.3, plan: 0.9, rings: 6 });
  finish(own.load, load.made, 'load');
  for (let a = -half + 0.06; a <= half - 0.05; a += 0.1) rod(h('seat'), at(fn, a, 0.62, 0.09), at(fn, a, 1.78, 0.09), 0.005, 6);
  for (let b = 0.7; b <= 1.74; b += 0.1) rod(h('seat'), at(fn, -half + 0.02, b, 0.09), at(fn, half - 0.02, b, 0.09), 0.005, 6);
  for (const [a, b, w, hh] of [[0, 0.6, half * 2, 0.035], [0, 1.8, half * 2, 0.035], [-half, 1.2, 0.035, 1.23], [half, 1.2, 0.035, 1.23]]) boxF(h('cloth'), fn, a, b, 0.088, w, hh, 0.008);
  for (const a of [-half, half]) for (const b of [0.6, 1.8]) boxF(h('steel'), fn, a, b, 0.05, 0.04, 0.04, 0.09);
  placard(h('label'), fn, 0, 1.9, 0.004, 0.22, 0.048, 'net');

  // The environment panel and the extinguisher in the +x-z corner.
  const fe = onWall(HM - CORNER / 2, -HM + CORNER / 2, M, [-1, 0, 1]);
  boxF(h('desk'), fe, 0, 1.42, 0.025, 0.5, 0.4, 0.05, ['-w']);
  placard(h('label'), fe, 0, 1.42, 0.051, 0.46, 0.345, 'env');
  for (const a of [-0.115, 0, 0.115]) {
    boxF(h('steel'), fe, a, 1.33, 0.056, 0.04, 0.04, 0.012);
    rod(h('rail'), at(fe, a, 1.33, 0.06), at(fe, a, 1.35, 0.09), 0.006, 5);
  }
  for (const b of [0.32, 0.62]) boxF(h('steel'), fe, 0, b, 0.012, 0.18, 0.05, 0.024);
  stub(h('red'), at(fe, 0, 0.2, 0.08), at(fe, 0, 0.72, 0.08), 0.065, 0.03, 36);
  rod(h('dark'), at(fe, 0, 0.72, 0.08), at(fe, 0, 0.8, 0.08), 0.022, 8);
  stub(h('dark'), at(fe, 0, 0.8, 0.08), at(fe, 0.09, 0.82, 0.08), 0.01);
  wrapped(h('label'), fe, 0, 0.5, 0.08, 0.066, 0.11, 0.04, 'fire');

  // The medical kit and the deck's name on the aft wall between the galley and the ladder.
  const fm = onWall((G.x[1] + W.x[0] - 0.14) / 2, -HM, M, [0, 0, 1]);
  soft(h('white'), fm, 0, 1.45, 0.04, 0.24, 0.24, 0.08, 0.018, 3);
  placard(h('label'), fm, 0, 1.45, 0.081, 0.2, 0.2, 'medkit');
  placard(h('label'), fm, 0, 1.8, 0.004, 0.4, 0.09, 'midname');

  // The light strip round the deck under the portholes (31): a grey channel on the walls at the
  // ports' sill with its lit face, run round every wall but where the docking hatch's frame and the
  // galley stand, and across the airlock's wall either side of the inner hatch.
  const BELT = M + 1.11;
  const belt = (a, b, n) => {
    const along = [b[0] - a[0], 0, b[1] - a[1]];
    const long = Math.hypot(along[0], along[2]);
    if (long < 0.05) return;
    const c = [(a[0] + b[0]) / 2 + n[0] * 0.011, BELT, (a[1] + b[1]) / 2 + n[2] * 0.011];
    block(h('rib'), c, [along, UP, n], [long / 2, 0.03, 0.011], ['-w']);
    const lit = (p, y) => [p[0] + n[0] * 0.0225, y, p[1] + n[2] * 0.0225];
    quad(h('strip'), [lit(a, BELT - 0.012), lit(b, BELT - 0.012), lit(b, BELT + 0.012), lit(a, BELT + 0.012)], n);
  };
  const gap = ([x, z]) => (x > HM - 0.2 && Math.abs(z) < 0.95) || (z < -HM + 0.2 && x < 0.02);
  for (const { a, b } of sides('mid', 0, CLIP)) {
    const n = unit([-(a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2]);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.round(long / 0.05));
    const point = (k) => [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps];
    let from = null;
    for (let k = 0; k <= steps; k += 1) {
      const open = k < steps && !gap(point(k + 0.5));
      if (open && from === null) from = k;
      if (!open && from !== null) {
        belt(point(from), point(k), n);
        from = null;
      }
    }
  }
  for (const [z0, z1] of [[-1.5, -iz - 0.14], [iz + 0.14, HM]]) belt([CLIP, z0], [CLIP, z1], [1, 0, 0]);

  // The flight log on the bench (the audit's finds): a blue binder lying on the slats, its cover on
  // a hinge along its spine so it opens to its page of entries.
  const [lw, ld] = LOG.size;
  own.log = new THREE.Group();
  own.log.name = 'hn-deck-logbook';
  own.log.position.set(LOG.at[0], BN.top, LOG.at[1]);
  own.log.rotation.y = LOG.turn;
  zone.add(own.log);
  const book = heaps();
  // Lying face up, read from the room.
  const flat = frameOf([0, 0, 0], [-1, 0, 0], [0, 0, 1], UP);
  cube(book.h('binder'), lw, 0.006, ld, 0, 0.003, 0);
  cube(book.h('paper'), lw - 0.025, 0.022, ld - 0.016, -0.006, 0.017, 0);
  placard(book.h('label'), flat, 0.006, 0, 0.0285, lw - 0.04, ld - 0.03, 'logpage');
  // The spine.
  cube(book.h('binder'), 0.026, 0.034, ld, lw / 2 - 0.013, 0.017, 0);
  // Its rings.
  for (const z of [-ld / 4, ld / 4]) rod(book.h('steel'), [lw / 2 - 0.035, 0.012, z], [lw / 2 - 0.035, 0.03, z], 0.009, 6);
  finish(own.log, book.made, 'log');
  own.logCover = new THREE.Group();
  own.logCover.position.set(lw / 2, 0.034, 0);
  own.log.add(own.logCover);
  const lid = heaps();
  cube(lid.h('binder'), lw, 0.006, ld, -lw / 2, 0.003, 0);
  placard(lid.h('label'), flat, lw / 2, 0, 0.0062, lw - 0.012, ld - 0.012, 'logcover');
  finish(own.logCover, lid.made, 'logcover');

  // What is worked on this deck besides the ladder: the docking hatch's wheel, the galley's water,
  // the thermos, the net and the log.
  hitBox(zone, 'hn-deck-dock', 0.3, 0.9, 0.9, HM - 0.15, dock.y, 0);
  hitBox(zone, 'hn-deck-galley', 0.34, 0.45, 0.3, (G.x[0] + G.x[1]) / 2 + wa, M + 1.1, G.z[1] - 0.15);
  hitBox(zone, 'hn-deck-thermos', 0.14, 0.34, 0.14, (G.x[0] + G.x[1]) / 2 + ta, M + 1.04, G.z[0] + 0.49);
  hitBox(zone, 'hn-deck-net', 0.2, 1.2, 0.75, HM - CORNER / 2 - 0.12, M + 1.2, HM - CORNER / 2 - 0.12, -PI / 4);
  hitBox(zone, 'hn-deck-log', lw + 0.08, 0.12, ld + 0.08, LOG.at[0], BN.top + 0.04, LOG.at[1], LOG.turn);

  // The ceiling's lamps and the vent over the bench.
  for (const [x, , z] of LAYOUT.lamps.mid) downlight(h, x, top, z);
  grille(h, 0.3, top, 1.2, 0.5, 0.36);

  // The ladder from this floor to the flight deck's, and the hatch it rises through.
  ladder(h, M, F, -HM, [M + 0.6, M + 1.9]);
  hatch(h, M, CEILING.bay, 'mid');
  // Grab poles at the well's open side (31): the guard rails' front posts carried on up to the
  // ceiling, each with a striped grip where a hand takes it to swing onto the ladder.
  for (const x of [W.x[0] - 0.06, W.x[1] + 0.06]) {
    const z = W.z[1] + 0.04;
    rod(h('rail'), [x, M + 1.0, z], [x, top, z], 0.022, 8);
    cube(h('steel'), 0.08, 0.014, 0.08, x, top - 0.007, z, ['+v']);
    rod(h('yellow'), [x, M + 1.3, z], [x, M + 1.72, z], 0.027, 8);
    for (const y of [M + 1.3, M + 1.51, M + 1.72]) rod(h('dark'), [x, y - 0.012, z], [x, y + 0.012, z], 0.029, 8);
  }
  finish(zone, made, 'mid');
}

///////////////
// The equipment bay
///////////////

function bay(zone, own) {
  const { h, made } = heaps();
  const top = CEILING.bay;
  const HB = HALF.bay;
  const EC = LAYOUT.engineCover;
  shellOf(h, 'bay', {
    y: B,
    top,
    skin: 'panel',
    floorHoles: [circle(EC.r + 0.1, 72).map(([x, z]) => [x + EC.at[0], z + EC.at[1]])],
    ceilingHoles: [WELL_HOLE],
  });

  // The two bunks on the +x side, one over the other: a white base with drawers, mattresses,
  // sleeping bags and pillows, the posts, the upper bunk's lee rail and curtain, the end board with
  // their names, reading lamps and wall pockets.
  const BK = LAYOUT.bunks;
  const cut = HB + (HB - CORNER) - 0.04;            // the +x+z chamfer's line x + z, a little in
  const foot = [[BK.x[0], BK.z[0]], [HB - 0.04, BK.z[0]], [HB - 0.04, cut - (HB - 0.04)], [cut - BK.z[1], BK.z[1]], [BK.x[0], BK.z[1]]];
  const [lower, upper] = BK.tops;
  prism(h('white'), foot, B, lower - 0.13, 0.008);
  prism(h('seat'), foot, lower - 0.13, lower, 0.035);
  prism(h('rib'), foot, upper - 0.17, upper - 0.09, 0.012);
  prism(h('seat'), foot, upper - 0.09, upper, 0.032);
  for (const z of [0.2, 0.6, 1.0, 1.4]) cube(h('desk'), BK.x[1] - BK.x[0] - 0.12, 0.012, 0.035, (BK.x[0] + BK.x[1]) / 2, upper - 0.176, z, ['+v']);
  const fk = onWall(BK.x[0], 0, B, [-1, 0, 0]);
  for (const a of [0.32, 1.34]) {
    boxF(h('rib'), fk, a, 0.22, 0.008, 0.84, 0.27, 0.016, ['-w']);
    pipe(h('steel'), [at(fk, a - 0.14, 0.27, 0.014), at(fk, a - 0.14, 0.27, 0.034), at(fk, a + 0.14, 0.27, 0.034), at(fk, a + 0.14, 0.27, 0.014)], 0.008, 8);
  }
  const level = frameOf([0, 0, 0], [0, 0, 1], UP, [1, 0, 0]);
  const bx = (BK.x[0] + HB) / 2;
  blob(h('cloth'), level, [bx, lower + 0.06, 0.72], [0.74, 0.075, 0.34], { end: 0.75, plan: 0.35, seg: 32 });
  blob(h('white'), level, [bx + 0.05, lower + 0.05, 1.62], [0.13, 0.05, 0.25], { end: 0.95, plan: 0.45, seg: 36 });
  blob(h('khaki'), level, [bx, upper + 0.06, 0.72], [0.74, 0.075, 0.33], { end: 0.75, plan: 0.35, seg: 32 });
  blob(h('white'), level, [bx + 0.05, upper + 0.05, 1.62], [0.13, 0.05, 0.25], { end: 0.95, plan: 0.45, seg: 36 });
  for (const z of [BK.z[0] + 0.03, BK.z[1] - 0.03]) rod(h('rail'), [BK.x[0] + 0.02, B, z], [BK.x[0] + 0.02, top, z], 0.025, 8);
  pipe(h('rail'), [[BK.x[0] + 0.03, upper, 0.05], [BK.x[0] + 0.03, upper + 0.26, 0.05], [BK.x[0] + 0.03, upper + 0.26, 1.55], [BK.x[0] + 0.03, upper, 1.55]], 0.017, 6);
  rod(h('rail'), [BK.x[0] + 0.02, top - 0.16, BK.z[0] + 0.03], [BK.x[0] + 0.02, top - 0.16, BK.z[1] - 0.03], 0.012, 5);
  // The curtain drawn back in one cloth, its folds opening toward the hem, inside the lee rail.
  for (const side of [1, -1]) {
    skin(h('curtain'), steps(3, 0, 1).map((v) => steps(54, 0, 1).map((u) => {
      const [deep, turn] = [0.028 - 0.012 * v, u * TAU * 4.5];
      const slope = (deep * Math.cos(turn) * TAU * 4.5) / 0.32;
      return { p: [BK.x[0] + 0.08 - 0.03 * v + deep * Math.sin(turn) + side * 0.003, upper + 0.04 + (top - 0.2 - upper) * v, BK.z[0] + 0.045 + 0.32 * u], n: unit([side, 0, -side * slope]) };
    })));
  }
  const fbA = onWall(bx, BK.z[0], B, [0, 0, -1]);
  boxF(h('white'), fbA, 0, 0.88, 0.015, HB - BK.x[0] - 0.02, 1.76, 0.03);
  placard(h('label'), fbA, 0, lower - 0.2, 0.031, 0.2, 0.055, 'bunkA');
  placard(h('label'), fbA, 0, upper - 0.25, 0.031, 0.2, 0.055, 'bunkB');
  const fw = onWall(HB, 0, B, [-1, 0, 0]);
  for (const b of [lower + 0.62, upper + 0.62]) {
    soft(h('desk'), fw, 1.45, b, 0.035, 0.16, 0.08, 0.07, 0.014);
    quad(h('amber'), [at(fw, 1.39, b - 0.041, 0.01), at(fw, 1.51, b - 0.041, 0.01), at(fw, 1.51, b - 0.041, 0.06), at(fw, 1.39, b - 0.041, 0.06)], [0, -1, 0]);
  }
  for (const b of [lower + 0.32, upper + 0.32]) {
    soft(h('cloth'), fw, 0.25, b, 0.018, 0.42, 0.24, 0.035, 0.015);
    boxF(h('trim'), fw, 0.25, b + 0.12, 0.038, 0.42, 0.02, 0.008);
  }

  // The avionics racks aft: three cabinets, each with five units with handles, their status lamps
  // in three blinking sets; a cable tray over them and the bundle up into the ceiling.
  const AV = LAYOUT.avionics;
  const racks = 3;
  const rw = (AV.x[1] - AV.x[0]) / racks;
  const rd = AV.z[1] - AV.z[0];
  const blinks = [bin(), bin(), bin()];
  const stacks = [[0.42, 0.3, 0.36, 0.3, 0.38], [0.3, 0.42, 0.3, 0.42, 0.32], [0.36, 0.36, 0.3, 0.42, 0.32]];
  for (let k = 0; k < racks; k += 1) {
    const fr = onWall(AV.x[0] + rw * (k + 0.5), -HB, B, [0, 0, 1]);
    for (const a of [-rw / 2 + 0.012, rw / 2 - 0.012]) boxF(h('desk'), fr, a, 0.975, rd / 2, 0.024, 1.95, rd);
    boxF(h('desk'), fr, 0, 1.965, rd / 2, rw, 0.03, rd);
    boxF(h('dark'), fr, 0, 0.04, rd / 2, rw - 0.05, 0.08, rd - 0.04);
    for (const a of [-rw / 2 + 0.035, rw / 2 - 0.035]) rod(h('steel'), at(fr, a, 0.08, rd - 0.01), at(fr, a, 1.95, rd - 0.01), 0.012, 4);
    let b = 0.1;
    stacks[k].forEach((tall, j) => {
      const bc = b + tall / 2;
      const front = rd + 0.012 + 0.02 * hash(k * 7 + j);
      boxF(h('desk'), fr, 0, bc, front - 0.03, rw - 0.08, tall - 0.012, 0.06);
      placard(h('label'), fr, 0, bc, front + 0.001, rw - 0.09, tall - 0.024, `lru${(k * 5 + j) % 6}`);
      for (const a of [-rw / 2 + 0.065, rw / 2 - 0.065]) pipe(h('steel'), [at(fr, a, bc - 0.07, front), at(fr, a, bc - 0.07, front + 0.035), at(fr, a, bc + 0.07, front + 0.035), at(fr, a, bc + 0.07, front)], 0.007, 8);
      for (let l = 0; l < 3; l += 1) {
        const set = Math.floor(hash(k * 31 + j * 5 + l) * 3);
        const [la, lb] = [-rw / 2 + 0.11 + l * 0.032, bc + tall / 2 - 0.04];
        quad(blinks[set], [at(fr, la - 0.008, lb - 0.006, front + 0.003), at(fr, la + 0.008, lb - 0.006, front + 0.003), at(fr, la + 0.008, lb + 0.006, front + 0.003), at(fr, la - 0.008, lb + 0.006, front + 0.003)], fr.n);
      }
      b += tall;
    });
  }
  own.blink = [LAMPS.green, LAMPS.amber, LAMPS.green].map((colour, k) => {
    const material = basic(colour, { fog: false });
    mesh(zone, blinks[k], material, `hn-deck-status-${k + 1}`);
    return { material, on: new THREE.Color(colour), off: new THREE.Color(colour).multiplyScalar(0.12) };
  });
  const ft = onWall((AV.x[0] + AV.x[1]) / 2, -HB, B, [0, 0, 1]);
  const span = AV.x[1] - AV.x[0];
  boxF(h('steel'), ft, 0, 2.08, 0.13, span, 0.025, 0.26);
  for (const a of [-span / 2 + 0.05, span / 2 - 0.05]) boxF(h('steel'), ft, a, 2.12, 0.13, 0.012, 0.07, 0.26);
  for (const [d, r] of [[0.06, 0.028], [0.13, 0.022], [0.2, 0.03]]) {
    pipe(h('dark'), [at(ft, -span / 2 + 0.06, 2.12 + r, d), at(ft, span / 2 - 0.12, 2.12 + r, d), at(ft, span / 2 - 0.02, 2.2, d), at(ft, span / 2 - 0.02, top - B, d)], r, 6);
  }

  // The batteries forward: four modules on a two-tier rack, held down by straps, their terminals
  // and cables up to the bus box over them, and their labels.
  const BT = LAYOUT.batteries;
  const split = -0.35;                              // the batteries to -x of this, the air plant to +x
  const fbt = onWall((BT.x[0] + split) / 2, HB, B, [0, 0, -1]);
  const btw = split - BT.x[0];
  const btd = HB - BT.z[0];
  boxF(h('dark'), fbt, 0, 0.05, btd / 2, btw, 0.1, btd - 0.04);
  boxF(h('steel'), fbt, 0, 0.6, btd / 2, btw, 0.03, btd - 0.02);
  for (const a of [-btw / 2 + 0.015, btw / 2 - 0.015]) boxF(h('steel'), fbt, a, 0.6, btd / 2, 0.03, 1.2, btd - 0.02);
  let n = 1;
  for (const bc of [0.86, 0.34]) {
    for (const a of [-btw / 4, btw / 4]) {
      boxF(h('rib'), fbt, a, bc, btd / 2, btw / 2 - 0.05, 0.44, btd - 0.1);
      boxF(h('dark'), fbt, a, bc + 0.226, btd / 2, btw / 2 - 0.06, 0.012, btd - 0.12);
      boxF(h('steel'), fbt, a, bc + 0.235, btd / 2, 0.035, 0.006, btd - 0.08);
      boxF(h('steel'), fbt, a, bc, btd - 0.046, 0.035, 0.46, 0.006);
      placard(h('label'), fbt, a + 0.06, bc + 0.08, btd - 0.049, 0.16, 0.055, `batt${n}`);
      for (const s of [-1, 1]) {
        const tp = at(fbt, a + s * 0.1, bc + 0.22, btd - 0.12);
        stub(h('orange'), tp, [tp[0], tp[1] + 0.04, tp[2]], 0.018, 0.006);
        pipe(h(s < 0 ? 'dark' : 'red'), [[tp[0], tp[1] + 0.04, tp[2]], at(fbt, a + s * 0.1, bc + 0.3, btd - 0.02), at(fbt, a + s * 0.1, 1.16, btd - 0.02), at(fbt, a + s * 0.1, 1.16, 0.22)], 0.011, 5);
      }
      n += 1;
    }
  }
  boxF(h('rib'), fbt, 0, 1.17, 0.12, btw - 0.04, 0.12, 0.2);
  // The air plant: its white cabinet and printed panel, the two CO2 canister ports with lever lids
  // (frame 26), the water separator's selector, the fan on top and its duct up the wall.
  const fa = onWall((split + BT.x[1]) / 2, HB, B, [0, 0, -1]);
  const aw = BT.x[1] - split;
  const ad = btd - 0.04;
  boxF(h('white'), fa, 0, 0.6, ad / 2, aw, 1.2, ad, ['-w']);
  boxF(h('desk'), fa, 0, 0.04, ad + 0.005, aw - 0.04, 0.08, 0.01);
  placard(h('label'), fa, 0, 0.88, ad + 0.001, aw - 0.06, 0.42, 'ecs');
  for (const [a, name] of [[-aw / 4, 'canA'], [aw / 4, 'canB']]) {
    turned(h('steel'), fa, a, 0.34, [[0.15, ad], [0.15, ad + 0.035], [0.125, ad + 0.035], [0.125, ad + 0.02]], 0.01, 56);
    disc(h('rib'), fa, a, 0.34, ad + 0.026, 0.126, 56);
    soft(h('dark'), fa, a, 0.34, ad + 0.05, 0.22, 0.035, 0.03, 0.013, 3);
    turned(h('dark'), fa, a, 0.34, [[0.03, ad + 0.026], [0.03, ad + 0.072], [0, ad + 0.072]], 0.008, 28);
    placard(h('label'), fa, a, 0.56, ad + 0.001, 0.18, 0.042, name);
  }
  turned(h('desk'), fa, aw * 0.38, 0.76, [[0.04, ad], [0.04, ad + 0.04], [0, ad + 0.04]], 0.008, 32);
  soft(h('steel'), fa, aw * 0.38, 0.76, ad + 0.045, 0.015, 0.07, 0.012, 0.005);
  const fan = frameOf(at(fa, -aw * 0.22, 1.2, ad / 2), [1, 0, 0], [0, 0, 1], UP);
  turned(h('rib'), fan, 0, 0, [[0.17, 0], [0.17, 0.16], [0.155, 0.16], [0.155, 0.12]], 0.008, 56);
  disc(h('dark'), fan, 0, 0, 0.125, 0.156, 56);
  for (let k = 0; k < 4; k += 1) rod(h('steel'), round(fan, 0, 0, 0.15, 0.16, (k / 4) * PI), round(fan, 0, 0, 0.15, 0.16, (k / 4) * PI + PI), 0.007, 8);
  boxF(h('rib'), fa, aw * 0.2, 1.85, 0.12, 0.24, 1.3, 0.22, ['-w']);
  for (const b of [1.4, 1.75, 2.1]) boxF(h('steel'), fa, aw * 0.2, b, 0.125, 0.26, 0.03, 0.235, ['-w']);

  // The back of the lift's recess, standing in from the -x wall: a grey box with stiffeners, an
  // access panel, two cargo bags strapped to it and its placard.
  const ST = LAYOUT.stowage;
  const sd = ST.x[1] - ST.x[0];
  const fs = onWall(ST.x[0], 0, B, [1, 0, 0]);
  boxF(h('rib'), fs, 0, (top - B) / 2, sd / 2, ST.z * 2, top - B, sd, ['-w', '+v', '-v']);
  for (const b of [0.62, 1.32, 2.02]) boxF(h('steel'), fs, 0, b, sd + 0.012, ST.z * 2 - 0.02, 0.05, 0.024);
  for (const a of [-ST.z + 0.04, ST.z - 0.04]) boxF(h('steel'), fs, a, (top - B) / 2, sd + 0.012, 0.05, top - B - 0.02, 0.024);
  boxF(h('steel'), fs, -0.48, 0.97, sd + 0.006, 0.7, 0.5, 0.012);
  for (const [a, b, w, hh] of [[-0.48, 0.73, 0.7, 0.025], [-0.48, 1.21, 0.7, 0.025], [-0.82, 0.97, 0.025, 0.5], [-0.14, 0.97, 0.025, 0.5]]) boxF(h('dark'), fs, a, b, sd + 0.014, w, hh, 0.006, ['-w']);
  for (const [a, b] of [[-0.78, 0.77], [-0.48, 0.77], [-0.18, 0.77], [-0.78, 1.17], [-0.48, 1.17], [-0.18, 1.17]]) bolt(h('dark'), at(fs, a, b, sd + 0.012), fs.n);
  pipe(h('dark'), [at(fs, -0.58, 0.97, sd + 0.012), at(fs, -0.58, 0.97, sd + 0.045), at(fs, -0.38, 0.97, sd + 0.045), at(fs, -0.38, 0.97, sd + 0.012)], 0.01, 5);
  placard(h('label'), fs, -0.48, 1.6, sd + 0.025, 0.6, 0.104, 'recess');
  for (const b of [0.97, 1.72]) {
    soft(h('suit'), fs, 0.48, b, sd + 0.05, 0.62, 0.5, 0.07, 0.032, 3);
    pipe(h('dark'), [at(fs, 0.38, b + 0.25, sd + 0.07), at(fs, 0.38, b + 0.29, sd + 0.07), at(fs, 0.58, b + 0.29, sd + 0.07), at(fs, 0.58, b + 0.24, sd + 0.07)], 0.008, 8);
    placard(h('label'), fs, 0.48, b - 0.05, sd + 0.086, 0.2, 0.1, 'ctb');
    // Its two straps, over the front and back to the wall above and below.
    for (const a of [0.24, 0.72]) {
      boxF(h('cloth'), fs, a, b, sd + 0.088, 0.04, 0.52, 0.006);
      for (const s of [-1, 1]) boxF(h('cloth'), fs, a, b + s * 0.257, sd + 0.046, 0.04, 0.006, 0.09);
    }
  }
  rod(h('rail'), at(fs, -ST.z + 0.1, 0.3, sd + 0.05), at(fs, ST.z - 0.1, 0.3, sd + 0.05), 0.015, 6);

  // The breaker panel in the -x-z corner.
  const fc = onWall(-HB + CORNER / 2, -HB + CORNER / 2, B, [1, 0, 1]);
  const [cw, ch] = [0.48, 0.66];
  boxF(h('rib'), fc, 0, 1.4, 0.025, cw + 0.04, ch + 0.04, 0.05, ['-w']);
  placard(h('label'), fc, 0, 1.4, 0.051, cw, ch, 'cb');
  for (let r = 0; r < BREAKERS.rows; r += 1) {
    for (let c = 0; c < BREAKERS.cols; c += 1) {
      const a = -cw / 2 + cw * (BREAKERS.left + c * BREAKERS.step);
      const b = 1.4 + ch / 2 - ch * (BREAKERS.top + r * BREAKERS.pitch);
      const out = hash(r * 11 + c) > 0.85 ? 0.04 : 0.024;                               // a few pulled
      bolt(h('dark'), at(fc, a, b, 0.051), fc.n, 0.011, out);
    }
  }

  // Two oxygen bottles in the -x+z corner, on their brackets.
  const fo = onWall(-HB + CORNER / 2, HB - CORNER / 2, B, [1, 0, -1]);
  for (const a of [-0.13, 0.13]) {
    stub(h('green'), at(fo, a, 0.25, 0.1), at(fo, a, 1.15, 0.1), 0.09, 0.06, 32);
    rod(h('steel'), at(fo, a, 1.15, 0.1), at(fo, a, 1.24, 0.1), 0.03, 8);
    stub(h('dark'), at(fo, a, 1.225, 0.1), at(fo, a, 1.225, 0.17), 0.012);
    for (const b of [0.45, 0.95]) {
      band(h('steel'), at(fo, a, b, 0.1), UP, 0.088, 0.097, 0.035, 32);
      boxF(h('steel'), fo, a, b, 0.012, 0.2, 0.05, 0.024, ['-w']);
    }
  }
  placard(h('label'), fo, 0, 1.45, 0.004, 0.16, 0.044, 'o2');

  // The tool board in the +x-z corner: a wrench, a torque wrench, screwdrivers, pliers.
  const fx = onWall(HB - CORNER / 2, -HB + CORNER / 2, B, [-1, 0, 1]);
  boxF(h('desk'), fx, 0, 1.3, 0.012, 0.52, 0.64, 0.024, ['-w']);
  // A spanner, open at one end and ringed at the other.
  rod(h('steel'), at(fx, -0.18, 1.1, 0.035), at(fx, -0.18, 1.42, 0.035), 0.009, 6);
  hoop(h('steel'), fx, -0.18, 1.46, 0.035, 0.032, 0.008, 28, 10);
  for (const s of [-1, 1]) rod(h('steel'), at(fx, -0.18 + s * 0.012, 1.07, 0.035), at(fx, -0.18 + s * 0.03, 1.02, 0.035), 0.008, 8);
  // A torque wrench, its head and its grip.
  rod(h('steel'), at(fx, -0.08, 1.04, 0.035), at(fx, -0.08, 1.5, 0.035), 0.012, 8);
  turned(h('dark'), fx, -0.08, 1.52, [[0.026, 0.02], [0.026, 0.05], [0, 0.05]], 0.006, 28);
  stub(h('dark'), at(fx, -0.08, 1.04, 0.035), at(fx, -0.08, 1.16, 0.035), 0.017);
  // Two screwdrivers, red and yellow handled.
  for (const [a, colour] of [[0.03, 'red'], [0.09, 'yellow']]) {
    stub(h(colour), at(fx, a, 1.38, 0.035), at(fx, a, 1.5, 0.035), 0.014);
    rod(h('steel'), at(fx, a, 1.2, 0.035), at(fx, a, 1.38, 0.035), 0.004, 5);
  }
  // Pliers, their jaws up and their red grips spread.
  for (const s of [-1, 1]) {
    rod(h('steel'), at(fx, 0.18, 1.52, 0.035), at(fx, 0.18 + s * 0.012, 1.44, 0.035), 0.006, 4);
    stub(h('red'), at(fx, 0.18 + s * 0.012, 1.44, 0.035), at(fx, 0.18 + s * 0.04, 1.24, 0.035), 0.011);
  }
  // The hooks they hang on.
  for (const a of [-0.18, -0.08, 0.03, 0.09, 0.18]) rod(h('steel'), at(fx, a, 1.55, 0.024), at(fx, a, 1.55, 0.05), 0.005, 4);
  placard(h('label'), fx, 0, 1.69, 0.025, 0.22, 0.048, 'tools');
  placard(h('label'), fx, 0, 1.92, 0.004, 0.4, 0.09, 'bayname');

  // The crew lockers on the +x wall aft of the bunks.
  const fl = onWall(HB, (-(HB - CORNER) + BK.z[0]) / 2, B, [-1, 0, 0]);
  const lw = BK.z[0] + (HB - CORNER) - 0.12;
  boxF(h('desk'), fl, 0, 1.25, 0.03, lw, 1.3, 0.06, ['-w']);
  for (const a of [-lw / 4, lw / 4]) {
    soft(h('white'), fl, a, 1.25, 0.061, lw / 2 - 0.02, 1.26, 0.02, 0.009);
    const ha = a + (a < 0 ? lw / 4 - 0.06 : -lw / 4 + 0.06);
    pull(h('steel'), fl, ha, 1.15, 1.35, 0.068, 0.092, 0.008);
  }
  placard(h('label'), fl, 0, 2.02, 0.004, 0.38, 0.071, 'lockers');

  // The engine access cover in the floor (LAYOUT.engineCover): a ring of hazard stripes painted
  // round it, its steel frame and the dark well under it; the cover itself, on its own, lifts on
  // its handle.
  const fe = onFloor(EC.at[0], B, EC.at[1]);
  for (let k = 0; k < 72; k += 1) {
    const [p, q] = [(k / 72) * TAU, ((k + 1) / 72) * TAU];
    quad(h(Math.floor(k / 3) % 2 ? 'dark' : 'yellow'), [round(fe, 0, 0, 0.002, EC.r + 0.1, p), round(fe, 0, 0, 0.002, EC.r + 0.1, q), round(fe, 0, 0, 0.002, EC.r + 0.2, q), round(fe, 0, 0, 0.002, EC.r + 0.2, p)], UP);
  }
  annulus(h('steel'), fe, 0, 0, 0.004, EC.r + 0.005, EC.r + 0.1, 72);
  tube(h('steel'), fe, 0, 0, -0.02, 0.004, EC.r + 0.005, 72, true);
  tube(h('dark'), fe, 0, 0, -0.08, -0.02, EC.r + 0.005, 72, true);
  disc(h('dark'), fe, 0, 0, -0.08, EC.r + 0.005, 72);
  for (let k = 0; k < 12; k += 1) {
    const p = round(fe, 0, 0, 0.004, EC.r + 0.055, (k / 12) * TAU);
    bolt(h('rail'), p, UP, 0.012, 0.008);
  }
  own.cover = new THREE.Group();
  own.cover.name = 'hn-deck-engine-cover';
  own.cover.position.set(EC.at[0], B, EC.at[1]);
  zone.add(own.cover);
  const lid = heaps();
  const fl0 = onFloor(0, 0, 0);
  disc(lid.h('tread'), fl0, 0, 0, -0.004, EC.r - 0.02, 72);
  annulus(lid.h('steel'), fl0, 0, 0, -0.004, EC.r - 0.02, EC.r + 0.012, 72);
  tube(lid.h('steel'), fl0, 0, 0, -0.03, -0.004, EC.r + 0.012, 72);
  for (const a of [0, PI / 2]) block(lid.h('rib'), [0, -0.001, 0], [[Math.cos(a), 0, Math.sin(a)], UP, [-Math.sin(a), 0, Math.cos(a)]], [EC.r - 0.06, 0.003, 0.018], ['-v']);
  for (let k = 0; k < 10; k += 1) {
    const p = round(fl0, 0, 0, -0.004, EC.r - 0.05, (k / 10) * TAU + 0.3);
    bolt(lid.h('dark'), p, UP, 0.011, 0.008);
  }
  placard(lid.h('label'), frameOf([0, 0, 0], [-1, 0, 0], [0, 0, 1], UP), 0, -0.27, 0.003, 0.4, 0.092, 'engine');   // read from the bay's spawn, aft of it
  finish(own.cover, lid.made, 'cover');
  own.handle = new THREE.Group();
  own.handle.position.set(0, 0.006, 0.1);
  own.cover.add(own.handle);
  const grip = heaps();
  cube(grip.h('dark'), 0.2, 0.012, 0.03, 0, 0.002, 0);
  pipe(grip.h('rail'), [[-0.08, 0.01, 0], [-0.08, 0.01, -0.13], [0.08, 0.01, -0.13], [0.08, 0.01, 0]], 0.012, 6);
  finish(own.handle, grip.made, 'handle');

  // The ceiling's lamps: a round one forward, a bar beside the well aft; and the air plant's vent.
  downlight(h, LAYOUT.lamps.bay[0][0], top, LAYOUT.lamps.bay[0][2]);
  const bar = onCeiling(W.x[0] - 0.24, top, LAYOUT.lamps.bay[1][2]);
  boxF(h('rib'), bar, 0, 0, 0.02, 0.18, 0.7, 0.04, ['-w']);
  quad(h('ring'), [at(bar, -0.06, -0.31, 0.041), at(bar, 0.06, -0.31, 0.041), at(bar, 0.06, 0.31, 0.041), at(bar, -0.06, 0.31, 0.041)], bar.n);
  grille(h, -0.9, top, 0.5, 0.4, 0.4);

  // The ceiling's structure, as the LM's equipment walls and ribbed dome have it (26): deep ribs
  // across it, their webs pierced with lightening holes, between them the lamp and the vent; two
  // cable trays hung under the ribs, the aft one dropping its bundle into the racks; and the air
  // plant's round duct, wrapped white, out of the top of its riser and aft along the ceiling to a
  // diffuser over the racks.
  // The walls' half width at z.
  const reach = (z) => HB - Math.max(0, Math.abs(z) - (HB - CORNER)) - 0.02;
  for (const z of RIBS) {
    const hx = reach(z);
    cube(h('rib'), 2 * hx, RIB.deep, 0.03, 0, top - RIB.deep / 2, z, ['+v']);
    cube(h('rib'), 2 * hx, 0.014, RIB.flange, 0, top - RIB.deep - 0.007, z);
    for (const s of [-1, 1]) {
      const fr = frameOf([0, top - RIB.deep / 2 + 0.006, z + s * 0.0152], [s, 0, 0], UP, [0, 0, s]);
      for (let x = -hx + 0.3; x < hx - 0.2; x += 0.42) disc(h('dark'), fr, s * x, 0, 0, 0.028, 20);
    }
  }
  // The trays: two side rails and their rungs, the cables laid on them, and the hangers up to the
  // ceiling.
  for (const { x, z: [z0, z1], drop } of TRAYS) {
    const y = top - 0.2;
    // A ladder tray, open between its rungs: hung under the lamps, a solid floor would show only its
    // unlit underside, a dark slab; open, the cables show through it.
    for (const s of [-1, 1]) cube(h('rib'), 0.012, 0.05, z1 - z0, x + s * 0.11, y + 0.025, (z0 + z1) / 2);
    for (let z = z0 + 0.04; z < z1; z += 0.2) rod(h('rib'), [x - 0.11, y, z], [x + 0.11, y, z], 0.007, 8);
    [-0.07, -0.035, 0, 0.035, 0.07].forEach((dx, k) => {
      const colour = k === 1 ? 'red' : k === 3 ? 'yellow' : 'dark';
      const ends = drop ? [[x + dx, y + 0.016, z1], [x + dx, y + 0.016, z0 + 0.06], [x + dx, y - 0.02, z0], [x + dx, drop, z0]] : [[x + dx, y + 0.016, z1], [x + dx, y + 0.016, z0]];
      pipe(h(colour), ends, 0.013, 5);
    });
    for (let z = z0 + 0.15; z < z1; z += 0.75) for (const s of [-1, 1]) rod(h('steel'), [x + s * 0.115, y, z], [x + s * 0.115, top, z], 0.006, 8);
  }
  // The duct: straight runs of white wrap, a steel band at each joint and a strap up to the ceiling
  // at each rib it passes, then the diffuser with its slots facing down.
  const yd = top - 0.25;
  const run = DUCT.map(([x, z]) => [x, yd, z]);
  pipe(h('white'), run, DUCT_R, 28);
  for (const [i, p] of run.entries()) {
    const next = run[i + 1] ?? run[i - 1];
    const axis = unit([next[0] - p[0], 0, next[2] - p[2]]);
    band(h('steel'), p, axis, DUCT_R - 0.004, DUCT_R + 0.012, 0.06);
  }
  for (const z of RIBS) {
    const along = run.findIndex((p, i) => i > 0 && (run[i - 1][2] - z) * (p[2] - z) <= 0);
    if (along < 1) continue;
    const [a, b] = [run[along - 1], run[along]];
    const x = a[0] + ((b[0] - a[0]) * (z - a[2])) / (b[2] - a[2] || 1);
    band(h('steel'), [x, yd, z + 0.06], sub(b, a), DUCT_R - 0.004, DUCT_R + 0.01, 0.022);
    rod(h('steel'), [x, yd + DUCT_R, z + 0.06], [x, top, z + 0.06], 0.008, 8);
  }
  const [ex, , ez] = run[run.length - 1];
  cube(h('rib'), 0.32, 0.22, 0.32, ex, yd - 0.01, ez - 0.12);
  for (let k = 0; k < 5; k += 1) cube(h('dark'), 0.26, 0.004, 0.022, ex, yd - 0.122, ez - 0.24 + k * 0.06, ['+v']);

  // The ladder from the bay's floor up through the mid deck's, on its feet.
  ladder(h, B, M, -HB, [B + 0.5, B + 1.6]);
  for (const x of L.rails) cube(h('steel'), 0.07, 0.016, 0.07, x, B + 0.008, L.rungs, ['-v']);
  finish(zone, made, 'bay');
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const own = { lights: [] };
  midDeck(zones.mid, own);
  bay(zones.bay, own);
  // The ladder's head on the flight deck: the hatch through its floor, its lid and its guard rails.
  const head = heaps();
  hatch(head.h, F, CEILING.mid, 'flight', { grabs: true });
  finish(zones.flight, head.made, 'head');
  // Two lamps to each deck, at LAYOUT.lamps; the bay's centre lamp white, so its grey walls read
  // grey as frame 26 has them, and the one over the racks warm.
  for (const [deck, colours, power] of [['mid', [LAMPS.white, LAMPS.white], 5.5], ['bay', [LAMPS.white, LAMPS.warm], 5]]) {
    for (const [k, spot] of LAYOUT.lamps[deck].entries()) {
      const colour = colours[k];
      const light = lamp(zones[deck], spot, colour, { power, distance: 6.5, decay: 1.5, lens: false });
      own.lights.push({ light, colour: new THREE.Color(colour) });
    }
  }
  // The ladder's controls: up where its rungs rise from each deck, down at the hatch's open side;
  // the bunk and the engine cover. The mid deck's own are built with it.
  hitBox(zones.bay, 'hn-ladder-bay-up', 0.8, 0.5, 0.2, L.x, DECKS.bay + 1.3, L.rungs + 0.1);
  hitBox(zones.mid, 'hn-ladder-mid-down', 0.8, 0.3, 0.3, L.x, DECKS.mid + 0.9, L.head - 0.15);
  hitBox(zones.mid, 'hn-ladder-mid-up', 0.8, 0.5, 0.2, L.x, DECKS.mid + 1.3, L.rungs + 0.1);
  hitBox(zones.flight, 'hn-ladder-flight-down', 0.8, 0.3, 0.3, L.x, DECKS.flight + 0.9, L.head - 0.15);
  hitBox(zones.bay, 'hn-bunk', 0.8, 0.5, 1.6, (LAYOUT.bunks.x[0] + LAYOUT.bunks.x[1]) / 2, LAYOUT.bunks.tops[0] + 0.1, 0.85);
  hitBox(zones.bay, 'hn-deck-cover', 1.1, 0.2, 1.1, LAYOUT.engineCover.at[0], DECKS.bay + 0.08, LAYOUT.engineCover.at[1]);
  return own;
}

///////////////
// What can be worked
///////////////

export const controls = [
  { id: 'ladder-bay-up', part: 'hn-ladder-bay-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the mid deck', seconds: UP_MID.up.seconds, to: UP_MID.up },
  { id: 'ladder-mid-down', part: 'hn-ladder-mid-down', kind: 'ladder', act: 'go', label: 'Ladder: down to the equipment bay', seconds: UP_MID.down.seconds, to: UP_MID.down },
  { id: 'ladder-mid-up', part: 'hn-ladder-mid-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the flight deck', seconds: UP_FLIGHT.up.seconds, to: UP_FLIGHT.up },
  { id: 'ladder-flight-down', part: 'hn-ladder-flight-down', kind: 'ladder', act: 'go', label: 'Ladder: down to the mid deck', seconds: UP_FLIGHT.down.seconds, to: UP_FLIGHT.down },
  { id: 'bunk', part: 'hn-bunk', kind: 'seat', act: 'sit', label: 'Bunk: lie down', seat: { eye: BUNK.eye, look: BUNK.look, stand: BUNK.stand } },
  {
    id: 'engine-cover',
    part: 'hn-deck-cover',
    kind: 'find',
    label: 'Engine access cover',
    tip: () => (STATE.afloat ? 'Engine access cover: locked while the ship flies' : 'Engine access cover: lift the handle'),
    seconds: 2.4,
    // The handle comes up, the cover lifts on it and turns a little in its seat, then settles; in
    // flight it is locked and only the handle moves.
    move: (p, own) => {
      if (!own?.cover) return;
      const k = Math.sin(PI * clamp(p));
      own.handle.rotation.x = -1.25 * smooth(clamp(p * 3)) * (1 - smooth(clamp(p * 3 - 2)));
      own.cover.position.y = B + (STATE.afloat ? 0 : 0.03 * k);
      own.cover.rotation.y = STATE.afloat ? 0 : 0.14 * k;
    },
  },
  {
    id: 'galley',
    part: 'hn-deck-galley',
    kind: 'find',
    label: 'Galley: draw a pouch of hot water',
    seconds: 1.6,
    // The dispenser's buttons light amber while it runs.
    move: (p, own) => {
      if (!own?.tap) return;
      own.tap.color.set(p < 1 ? LAMPS.amber : INK.green);
    },
  },
  {
    id: 'docking-hatch',
    part: 'hn-deck-dock',
    kind: 'hatch',
    label: 'Docking hatch: turn the wheel',
    tip: () => 'Docking hatch: nothing docked, it stays shut',
    seconds: 3.6,
    // The wheel turns a turn and a half and lifts the dogs off the door's rim; the tunnel reads no
    // vessel, so the wheel goes back and the dogs drop home again. The door never moves.
    move: (p, own) => {
      if (!own?.wheel) return;
      const k = smooth(clamp(p / 0.4)) * (1 - smooth(clamp((p - 0.6) / 0.4)));
      own.wheel.rotation.x = -1.5 * TAU * k;
      for (const dog of own.dogs) dog.quaternion.setFromAxisAngle(dog.userData.axis, DOG.lift * smooth(clamp(k * 1.6 - 0.3)));
    },
  },
  {
    id: 'flight-log',
    part: 'hn-deck-log',
    kind: 'find',
    label: 'Flight log: HN-7, volume 3',
    seconds: 3.0,
    // The cover swings open on its spine to the page of entries, stays a moment, and closes.
    move: (p, own) => {
      if (!own?.logCover) return;
      own.logCover.rotation.z = LOG.open * smooth(clamp(p / 0.3)) * (1 - smooth(clamp((p - 0.75) / 0.25)));
    },
  },
  {
    id: 'thermos',
    part: 'hn-deck-thermos',
    kind: 'find',
    label: 'Thermos: still warm',
    seconds: 1.8,
    // Picked up, tipped out toward the room as if to pour, and stood back on the counter.
    move: (p, own) => {
      if (!own?.thermos) return;
      own.thermos.position.y = M + 0.89 + 0.09 * Math.sin(PI * clamp(p));
      own.thermos.rotation.x = 0.5 * smooth(clamp(p * 2.2 - 0.4)) * (1 - smooth(clamp(p * 2.2 - 1.2)));
    },
  },
  {
    id: 'stowage-net',
    part: 'hn-deck-net',
    kind: 'find',
    label: 'Stowage net: a kit bag, a sleeping mat and spare filters',
    seconds: 1.4,
    // Tugged at, the load in it shifts and settles.
    move: (p, own) => {
      if (!own?.load) return;
      own.load.position.y = 0.025 * Math.sin(TAU * 1.5 * p) * (1 - p);
    },
  },
];

// The strip lights go red with the main engine's burn (STATE.now.main) and the lamps take a little
// of the red; the racks' status lamps blink, each set on its own beat.
const STRIP = new THREE.Color(LAMPS.strip);
const NIGHT = new THREE.Color(LAMPS.night);
export function idle(t, own) {
  if (!own?.lights) return;
  const burn = smooth(clamp((STATE.now?.main ?? 0) / 0.3));
  lamps().strip.color.copy(STRIP).lerp(NIGHT, burn);
  for (const { light, colour } of own.lights) light.color.copy(colour).lerp(NIGHT, 0.55 * burn);
  if (!own.blink) return;
  const lit = [(t % 1.3) < 0.75, ((t * 0.55 + 0.3) % 1) < 0.85, hash(Math.floor(t * 2.6)) > 0.35];
  own.blink.forEach(({ material, on, off }, k) => material.color.copy(lit[k] ? on : off));
}

export function cockpit() {
  return {};
}
