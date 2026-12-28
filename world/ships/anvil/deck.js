// The flight deck: up the stair through the hatch, the raised cabin in the nose under its blister of
// glass, as a tactical transport's flight deck is fitted (refs/anvil/board.md, frames 24 and 31 to
// 38). Two deep bucket seats side by side with grey cushions, the pilot's to port (the owner's) and
// the co-pilot's to starboard, each with a stick rising between the knees, a pair of pedals in the
// well under the panel and a thrust lever at the left hand: the pilot's on the side console, the
// co-pilot's on the pedestal. The main panel under its flat black glare shield: two square displays
// before each pilot, the centre display that lists the sessions, the beam camera's screen and three
// round standby gauges; the strips of knobs and radio windows along the glare shield and the
// autopilot's box in its middle; two keypads on the pedestal's sloping face under the centre display,
// and on its top the home key, the ramp switch under its striped guard and the gear handle, each with
// a label of its own. The overhead panel on the roof between the seats, the side consoles outboard,
// breakers either side of the hatch, a REMOVE BEFORE FLIGHT streamer on the window frame by the
// pilot's left hand. Round it all the glazing: the room's panes laid on the hull's own (kit.js
// glazing), each in a bolted frame, the windscreen's centre post with the standby compass on it, the
// lining of the nose between the panes, and the chin panes past the pedals.
//
// Its areas and doorways are plan.js's AREAS.deck and DOORWAYS.deck. Everything is in the room's
// coordinates (plan.js): the bay's floor at y = 0, the flight deck's at UP, the nose toward +z, port
// toward +x. The many small parts are heaped by material and joined zone by zone (anvil.js); what is
// drawn on canvases shares one sheet, so the whole deck draws in a few dozen calls.
import { THREE, basic, canvasTex, fitFont, std } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, HELM, COPILOT, LAYOUT, UP, DECK, BULKHEAD, GLAZING, INSET, paneCorners, toRoom, onFacet, sectionAt, corners, halfAt } from './plan.js';
import { bin, quad, block, cube, rod, pipe, mesh, hitBox, glazing, fill, gate, plate, hazardEdge, surfaces, sessionList, sessionKey, blink, unit, hash, COLOURS, LAMPS, FACE, MONO } from './kit.js';

export const AREAS = PLAN_AREAS.deck;
export const DOORWAYS = PLAN_DOORWAYS.deck;

const PI = Math.PI;
const TAU = PI * 2;
const L = LAYOUT;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => {
  const q = clamp(k);
  return q * q * (3 - 2 * q);
};

///////////////
// Vectors and frames
///////////////

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const mid = (a, b) => mul(add(a, b), 0.5);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// A frame laid on a surface: its origin, `r` to the right and `u` up as the viewer sees it, `n`
// out toward the viewer; at(a, b, c) is the point a along r, b along u and c out.
function frameOf(o, right, up) {
  const r = unit(right);
  const u = unit(up);
  const n = cross(r, u);
  return { o, r, u, n, at: (a, b, c = 0) => [0, 1, 2].map((k) => o[k] + a * r[k] + b * u[k] + c * n[k]) };
}

// A box in a frame, from u0 to u1, v0 to v1 and d0 to d1.
function slab(into, F, u0, u1, v0, v1, d0, d1) {
  block(into, F.at((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2), [F.r, F.u, F.n], [Math.abs(u1 - u0) / 2, Math.abs(v1 - v0) / 2, Math.abs(d1 - d0) / 2]);
}

// A flat mesh (a plane facing +z) set on a frame at (u, v, d), facing out of it.
function place(made, F, u, v, d) {
  made.position.set(...F.at(u, v, d));
  made.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...F.r), new THREE.Vector3(...F.u), new THREE.Vector3(...F.n)));
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  const n = unit(cross(sub(b, a), sub(c, a)));
  const flip = dot(n, facing) < 0;
  for (const p of flip ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...(flip ? mul(n, -1) : n));
    into.uv.push(p[2], p[1]);
  }
}

// A geometry of loose triangles laid into a heap, each point put in its place by `put` and each
// normal turned by `turn`.
function lay(into, geometry, put, turn = put) {
  const { position, normal } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    into.position.push(...put([position.getX(i), position.getY(i), position.getZ(i)]));
    into.normal.push(...turn([normal.getX(i), normal.getY(i), normal.getZ(i)]));
    into.uv.push(0.5, 0.5);
  }
  geometry.dispose();
}

// A box with well rounded edges, about `c` with its three axes and half sizes along them, as block.
function soft(into, c, axes, half, radius, steps = 1) {
  const d = axes.map(unit);
  if (dot(cross(d[0], d[1]), d[2]) < 0) d[0] = mul(d[0], -1);
  const turn = (p) => [0, 1, 2].map((k) => p[0] * d[0][k] + p[1] * d[1][k] + p[2] * d[2][k]);
  lay(into, roundedBox(half[0] * 2, half[1] * 2, half[2] * 2, radius, steps), (p) => add(c, turn(p)), turn);
}
const SQUARE = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const softCube = (into, w, h, d, x, y, z, radius, steps = 1) => soft(into, [x, y, z], SQUARE, [w / 2, h / 2, d / 2], radius, steps);

// A part turned on a lathe about the line from `a` toward `b`: its outline [[metres along, radius], ...],
// closed where the radius is nought.
function turned(into, a, b, outline, sides = 16, crease = 0.7) {
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(axis, side);
  const at = ([t, r], k) => {
    const q = ((k % sides) / sides) * TAU;
    return [0, 1, 2].map((d) => a[d] + axis[d] * t + r * (Math.cos(q) * side[d] + Math.sin(q) * up[d]));
  };
  const points = [];
  for (let i = 1; i < outline.length; i += 1) {
    const [p, q] = [outline[i - 1], outline[i]];
    for (let k = 0; k < sides; k += 1) {
      if (p[1] > 0) points.push(...at(p, k), ...at(p, k + 1), ...at(q, k + 1));
      if (q[1] > 0) points.push(...at(p, k), ...at(q, k + 1), ...at(q, k));
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  lay(into, smoothed(geometry, crease), (v) => v);
}

// A knob, a button or a bolt's head: a short round post from a to b with an eased, closed top.
function stud(into, a, b, r, sides = 14) {
  const long = Math.hypot(...sub(b, a));
  const e = Math.min(r * 0.4, long * 0.45, 0.005);
  // A small one has no room for a second turn at its edge.
  turned(into, a, b, r < 0.01 ? [[0, r], [long - e, r], [long, r - e], [long, 0]] : [[0, r], [long - e, r], [long - e * 0.3, r - e * 0.3], [long, r - e], [long, 0]], sides, 0.9);
}

// A bolt's or a screw's low head from a to b: sides that lean in to a top, rolled together by their
// normals.
function head(into, a, b, r, sides = 8) {
  const long = Math.hypot(...sub(b, a));
  turned(into, a, b, [[0, r], [long, r * 0.7], [long, 0]], sides, 1.3);
}

// A moulded key on a frame: a low cap, its sides sloping in to a flat top.
function keycap(into, F, u0, u1, v0, v1, d0, d1, slope = 0.0014) {
  const ring = (x, d) => [[u0 + x, v0 + x], [u1 - x, v0 + x], [u1 - x, v1 - x], [u0 + x, v1 - x]].map(([u, v]) => F.at(u, v, d));
  const [low, high] = [ring(0, d0), ring(slope, d1)];
  const out = [mul(F.u, -1), F.r, F.u, mul(F.r, -1)];
  out.forEach((n, i) => {
    const j = (i + 1) % 4;
    const top = unit(add(n, F.n));
    quad(into, [low[i], low[j], high[j], high[i]], add(n, mul(F.n, 0.3)), undefined, [n, n, top, top]);
  });
  quad(into, high, F.n);
}

// A screw's head in each corner of a plate laid on a frame.
function fixings(into, F, u0, u1, v0, v1, d, inset = 0.014, r = 0.0042) {
  for (const u of [u0 + inset, u1 - inset]) for (const v of [v0 + inset, v1 - inset]) head(into, F.at(u, v, d), F.at(u, v, d + 0.0028), r);
}

// A stuffed cushion about `c`: `axes` across, along and out of its face, half sizes along them; its
// edges rolled over, its face crowned, a sewn seam sunk across it at each of `seams` (metres along); its
// four corners cut round to `corner` metres, where it is given.
function cushion(into, c, axes, half, seams = [], welts = [], corner = 0) {
  const [a, b, d] = half;
  const cuts = (long, at) => {
    // Close together where the edge rolls over and in the seams, far apart on the flat.
    const marks = [-1, -0.985, -0.95, -0.89, -0.8, -0.66, -0.4, 0, 0.4, 0.66, 0.8, 0.89, 0.95, 0.985, 1].map((k) => k * long).filter((m) => !at.some((o) => Math.abs(o - m) < 0.019));
    for (const m of at) marks.push(...[-0.018, -0.008, 0, 0.008, 0.018].map((o) => m + o));
    return marks.sort((p, q) => p - q);
  };
  const [us, vs] = [cuts(a, welts), cuts(b, seams)];
  const edge = (k) => Math.max(0, 1 - Math.abs(k) ** 7) ** 0.42;
  const sunk = (m, at) => at.reduce((sum, o) => sum + Math.exp(-(((m - o) / 0.0075) ** 2)), 0);
  const point = (u, v) => {
    const [x, y] = [u / a, v / b];
    const crown = 0.84 + 0.16 * (1 - x * x) * (1 - y ** 4);
    const w = 2 * d * edge(x) * edge(y) * crown - 0.013 * Math.min(1, sunk(v, seams) + sunk(u, welts)) * edge(x) * edge(y);
    if (!corner) return [u * (1 - 0.05 * y ** 8), v * (1 - 0.05 * x ** 8), Math.max(0, w) - d];
    const past = Math.max(0, Math.abs(v) - (b - corner));
    return [x * (a - corner + Math.sqrt(Math.max(0, corner ** 2 - past ** 2))), v, Math.max(0, w) - d];
  };
  const points = [];
  for (let i = 1; i < us.length; i += 1) {
    for (let j = 1; j < vs.length; j += 1) {
      const [p, q, r, o] = [point(us[i - 1], vs[j - 1]), point(us[i], vs[j - 1]), point(us[i], vs[j]), point(us[i - 1], vs[j])];
      points.push(...p, ...q, ...r, ...p, ...r, ...o);
    }
  }
  const e = axes.map(unit);
  if (dot(cross(e[0], e[1]), e[2]) < 0) e[0] = mul(e[0], -1);
  const turn = (p) => [0, 1, 2].map((k) => p[0] * e[0][k] + p[1] * e[1][k] + p[2] * e[2][k]);
  lay(into, smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)), 1.3), (p) => add(c, turn(p)), turn);
}

// A plate about `c`, as soft's, its four corners cut round to `corner` as seen from the front and the edge all
// round it rolled to `round`.
function shell(into, c, axes, [a, b, d], corner, round) {
  const [x, y, z] = axes.map(unit);
  const turn = (p) => [0, 1, 2].map((k) => p[0] * x[k] + p[1] * y[k] + p[2] * z[k]);
  const outline = Array.from({ length: 32 }, (_, i) => {
    const q = (Math.floor(i / 8) + (i % 8) / 7) * (PI / 2);
    const s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][Math.floor(i / 8)];
    return { centre: [s[0] * (a - corner), s[1] * (b - corner)], out: [Math.cos(q), Math.sin(q)] };
  });
  const rows = [-90, -67.5, -45, -22.5, 0, 0, 22.5, 45, 67.5, 90].map((deg, i) => {
    const [flat, deep] = [Math.cos((deg * PI) / 180), Math.sin((deg * PI) / 180)];
    return outline.map(({ centre, out }) => ({
      at: add(c, turn([...[0, 1].map((k) => centre[k] + out[k] * (corner - round + round * flat)), (i < 5 ? -1 : 1) * (d - round) + round * deep])),
      n: turn([out[0] * flat, out[1] * flat, deep]),
    }));
  });
  for (let i = 1; i < rows.length; i += 1) {
    for (let k = 0; k < 32; k += 1) {
      const four = [rows[i - 1][k], rows[i - 1][(k + 1) % 32], rows[i][(k + 1) % 32], rows[i][k]];
      quad(into, four.map((p) => p.at), add(four[0].n, four[2].n), undefined, four.map((p) => p.n));
    }
  }
  for (const [row, s] of [[rows[0], -1], [rows[9], 1]]) for (let k = 2; k < 32; k += 1) tri(into, row[0].at, row[k - 1].at, row[k].at, mul(z, s));
}

// A solid made by sweeping a side profile [[z, y], ...] across from x0 to x1, its corners rounded to
// `round` and the edges of its two ends eased to `ease`; a corner that turns inward stays sharp.
function prism(into, profile, x0, x1, round = 0.022, eased = 0.01) {
  const n = profile.length;
  const area = profile.reduce((sum, [z, y], i) => sum + z * profile[(i + 1) % n][1] - y * profile[(i + 1) % n][0], 0);
  const flat = [];
  profile.forEach((p, i) => {
    const [to, from] = [profile[(i + 1) % n], profile[(i + n - 1) % n]].map((q) => [q[0] - p[0], q[1] - p[1]]);
    const [lt, lf] = [Math.hypot(...to), Math.hypot(...from)];
    const bend = (-from[0] * to[1] + from[1] * to[0]) * Math.sign(area);
    if (bend <= 0) {
      flat.push(p);
      return;
    }
    const inner = Math.acos(clamp((to[0] * from[0] + to[1] * from[1]) / (lt * lf), -1, 1));
    const cut = Math.min(round / Math.tan(inner / 2), lt * 0.4, lf * 0.4);
    const [f, t] = [[p[0] + (from[0] / lf) * cut, p[1] + (from[1] / lf) * cut], [p[0] + (to[0] / lt) * cut, p[1] + (to[1] / lt) * cut]];
    const count = inner > 2.6 ? 2 : round > 0.03 ? 4 : 3;
    for (let k = 0; k <= count; k += 1) {
      const q = k / count;
      flat.push([0, 1].map((d) => (1 - q) ** 2 * f[d] + 2 * q * (1 - q) * p[d] + q * q * t[d]));
    }
  });
  if (area < 0) flat.reverse();
  const shape = new THREE.Shape(flat.map(([z, y]) => new THREE.Vector2(z, y)));
  const solid = new THREE.ExtrudeGeometry(shape, { depth: x1 - x0 - 2 * eased, bevelEnabled: true, bevelThickness: eased, bevelSize: eased, bevelOffset: -eased, bevelSegments: 2, curveSegments: 1 });
  // The sweep runs along the shape's own z; in the room that is x turned about, so the whole is a turn
  // and no mirror: [z, y, s] to [x1 - s, y, z].
  lay(into, smoothed(solid, 0.65), ([z, y, q]) => [x1 - eased - q, y, z], ([z, y, q]) => [-q, y, z]);
}

// A flat face in the plane z, facing `facing` along z, from an outline [[x, y], ...].
function wall(into, outline, z, facing) {
  const faces = THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []);
  for (const [i, j, k] of faces) tri(into, [...outline[i], z], [...outline[j], z], [...outline[k], z], [0, 0, facing]);
}

// A bar from a to b: `wide` across, `deep` along `out`, running on `past` beyond each end; `skip` as
// block's ('-w' its back).
function beam(into, a, b, out, wide, deep, past = 0, skip = []) {
  const along = unit(sub(b, a));
  const o = unit(sub(out, mul(along, dot(out, along))));
  const across = cross(o, along);
  block(into, mid(a, b), [along, across, o], [Math.hypot(...sub(b, a)) / 2 + past, wide / 2, deep / 2], skip);
}

///////////////
// What the deck's own surfaces are made of
///////////////

// As kit.js wears its materials: worked hard and kept running, over the colour each has.
const WORN = { ship: 'anvil', room: 'room', ahead: 0, scale: 1.2, grime: 0.4, chips: 0.004, relief: 0.25, spread: 0.2, dirt: '#24231C', bare: '#8E938C' };
const finish = (colour, rough, metal, how) => {
  const material = wear(std(colour, { rough, metal, flat: false }), { ...WORN, ...how });
  material.userData.grained = true;
  return material;
};

// Made once: the walls' painted plate, the floor's dark tread plate, the seats' grey woven cloth
// (frame 31), the moulded enamel of the panels, consoles and seat shells, and the black rubber the
// windows are bedded in.
let kept = null;
function deckSurfaces() {
  kept ??= {
    deckWall: finish('#444A47', 0.66, 0.2, { set: 'painted', setScale: 1.1, setStrength: [0.03, 0.45, 0.2], chips: 0.007 }),
    floor: finish('#434845', 0.75, 0.3, { set: 'plate', setScale: 0.6, setStrength: [0.7, 1.5, 0.9], mirror: 0.15, chips: 0.01 }),
    cushion: finish('#6B6B64', 0.95, 0, { set: 'canvas', setScale: 0.24, setStrength: [0.9, 2.2, 0.8], chips: 0, relief: 0.1, grime: 0.35 }),
    panel: finish(COLOURS.panel, 0.55, 0.3, { set: 'plastic', setScale: 0.5, setStrength: [1, 1.8, 1.4], mirror: 0.2, chips: 0.008 }),
    // The glare shield: the shared shield's black a step lighter and moulded, so its rolled lip catches the lamps.
    hood: finish('#1F2322', 0.58, 0, { set: 'suede', setScale: 0.35, setStrength: [0.12, 0.9, 0.5], mirror: 0.3, fill: 1.5, chips: 0, relief: 0.1, grime: 0.3 }),
    // The gear handle's knob, moulded in white.
    knob: finish('#B2B4A9', 0.42, 0, { set: 'plastic', setScale: 0.2, setStrength: [0.6, 1, 1], mirror: 0.15, chips: 0, relief: 0.1, grime: 0.3 }),
    seal: finish('#17191A', 0.85, 0, { set: 'rubber', setScale: 0.8, setStrength: [0.4, 0.4, 0.6], chips: 0, grime: 0.3 }),
  };
  return kept;
}

// The panels' painted faces: moulded enamel, worn like the panels, that gives no light of its own but
// through its pale legends, which are lit from behind as an aircraft's are.
function backlit(material) {
  wear(material, { ...WORN, set: 'plastic', setScale: 0.5, setStrength: [1, 1.8, 1.4], mirror: 0.2, chips: 0 });
  const [compile, key] = [material.onBeforeCompile, material.customProgramCacheKey];
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', () => `#include <emissivemap_fragment>
  totalEmissiveRadiance *= smoothstep(0.28, 0.6, dot(emissiveColor.rgb, vec3(0.3333)));`);
  };
  material.customProgramCacheKey = () => `${key.call(material)}-backlit`;
  return material;
}

///////////////
// The sheet everything drawn on a canvas shares
///////////////

// One canvas for every face drawn on the deck: regions are packed onto it in rows as they are asked
// for, and the faces mapped to them are made into two meshes at the end, `lit` (moulded enamel lit by the
// deck's lamps, only its pale legends lit from behind) and `glow` (a display, lit from within). A face hung on a
// moving part is a mesh of that part.
function sheet(wide = 2048) {
  const regions = [];
  const faces = [];
  let [x, y, row] = [0, 0, 0];
  const S = {
    add(w, h, draw) {
      const [rw, rh] = [Math.ceil(w), Math.ceil(h)];
      if (x + rw > wide) [x, y, row] = [0, y + row + 2, 0];
      const region = { x, y, w: rw, h: rh, draw };
      regions.push(region);
      x += rw + 2;
      row = Math.max(row, rh);
      return region;
    },
    // A region of w by h metres at `ppm` pixels a metre.
    plate: (w, h, ppm, draw) => S.add(w * ppm, h * ppm, draw),
    // A face: its corners lower left, lower right, upper right, upper left as its viewer sees them.
    // `spots` are the corners' places on the region, as shares of it from its lower left.
    face(region, points, facing, kind = 'lit', parent = null, spots = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      faces.push({ region, points, facing, kind, parent, spots });
    },
    // A face kept `by` metres short of its own edges, where the part under it is rounded.
    within(region, points, facing, by, kind = 'lit') {
      const [x, y] = [by / Math.hypot(...sub(points[1], points[0])), by / Math.hypot(...sub(points[3], points[0]))];
      const spots = [[x, y], [1 - x, y], [1 - x, 1 - y], [x, 1 - y]];
      const at = ([p, q]) => add(points[0], add(mul(sub(points[1], points[0]), p), mul(sub(points[3], points[0]), q)));
      S.face(region, spots.map(at), facing, kind, null, spots);
    },
    // A round face in a frame about (u, v), `r` across the half.
    round(F, region, u, v, r, d, kind = 'lit') {
      const rim = (k) => [Math.cos((k / 24) * TAU), Math.sin((k / 24) * TAU)];
      for (let k = 0; k < 24; k += 2) {
        const spots = [[0, 0], rim(k), rim(k + 1), rim(k + 2)];
        S.face(region, spots.map(([x, y]) => F.at(u + x * r, v + y * r, d)), F.n, kind, null, spots.map(([x, y]) => [0.5 + x / 2, 0.5 + y / 2]));
      }
    },
    // A face in a frame, from u0 to u1 and v0 to v1, `d` out.
    on(F, region, u0, u1, v0, v1, d, kind = 'lit', parent = null) {
      S.face(region, [F.at(u0, v0, d), F.at(u1, v0, d), F.at(u1, v1, d), F.at(u0, v1, d)], F.n, kind, parent);
    },
    finish(zone) {
      const high = 2 ** Math.ceil(Math.log2(Math.max(64, y + row)));
      const texture = canvasTex(wide, high, (pen) => {
        for (const r of regions) {
          pen.save();
          pen.translate(r.x, r.y);
          pen.beginPath();
          pen.rect(0, 0, r.w, r.h);
          pen.clip();
          r.draw(pen, r.w, r.h);
          pen.restore();
        }
      });
      const materials = {
        lit: backlit(new THREE.MeshStandardMaterial({ map: texture, emissiveMap: texture, emissive: '#FFFFFF', emissiveIntensity: 0.34, roughness: 0.62, metalness: 0.15 })),
        glow: new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
      };
      const heaps = new Map();
      for (const f of faces) {
        const { x: rx, y: ry, w, h } = f.region;
        const [u0, u1] = [(rx + 0.5) / wide, (rx + w - 0.5) / wide];
        const [v0, v1] = [1 - (ry + h - 0.5) / high, 1 - (ry + 0.5) / high];
        const parent = f.parent ?? zone;
        if (!heaps.has(parent)) heaps.set(parent, {});
        const kinds = heaps.get(parent);
        kinds[f.kind] ??= bin();
        quad(kinds[f.kind], f.points, f.facing, f.spots.map(([a, b]) => [lerp(u0, u1, a), lerp(v0, v1, b)]));
      }
      for (const [parent, kinds] of heaps) for (const [kind, heap] of Object.entries(kinds)) mesh(parent, heap, materials[kind], `anvil-deck-${kind}`);
      return { texture, materials };
    },
  };
  return S;
}

///////////////
// What is drawn on the panels
///////////////

const INK = '#E6E4D8';     // legends
const DIM = '#8E948C';     // small print
const GREEN = '#7CF29A';   // display text
const CYAN = '#86D8EE';
const AMBER = '#FFB547';
const SKY = '#2B6FAD';
const EARTH = '#6E4A2A';
const PLATE = '#2B2F2F';   // COLOURS.panel, as the panels' faces are painted

// Words centred on [x, y] in the largest size up to `size` that keeps them inside `wide`.
function legend(pen, words, x, y, wide, size, colour = INK, align = 'center', family = FACE) {
  pen.font = fitFont(pen, words, wide, Math.max(8, Math.round(size)), family, 700);
  pen.fillStyle = colour;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.fillText(words, x, y);
}

function disc(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

function line(pen, points, colour, width) {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
}

// A panel's face plate: its paint and a darker edge. Its screws are parts of their own (fixings) and
// its wear the material's.
function plateFace(pen, w, h, base = PLATE) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  pen.lineWidth = Math.max(1.5, Math.min(w, h) * 0.012);
  pen.strokeRect(1, 1, w - 2, h - 2);
}

// A window of green figures: a radio's frequency, an autopilot's setting.
function readout(pen, x, y, w, h, words) {
  pen.fillStyle = '#030805';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  pen.lineWidth = 2;
  pen.strokeRect(x, y, w, h);
  legend(pen, words, x + w / 2, y + h / 2, w * 0.9, h * 0.7, GREEN, 'center', MONO);
}

// What each display shows, drawn in its screen [x, y, w, h].
const PAGES = {
  // The flight display: the horizon, the pitch ladder, the speed and height tapes, the heading.
  flight(pen, x, y, w, h) {
    const [cx, cy] = [x + w / 2, y + h * 0.46];
    pen.save();
    pen.translate(cx, cy);
    pen.rotate(-0.05);
    const sky = pen.createLinearGradient(0, -h, 0, 0);
    sky.addColorStop(0, '#174A7C');
    sky.addColorStop(1, SKY);
    pen.fillStyle = sky;
    pen.fillRect(-w, -h * 1.2, w * 2, h * 1.2);
    pen.fillStyle = EARTH;
    pen.fillRect(-w, 0, w * 2, h * 1.2);
    line(pen, [[-w, 0], [w, 0]], '#FFFFFF', Math.max(1, w * 0.012));
    for (const k of [-2, -1, 1, 2]) {
      const half = w * (k % 2 ? 0.07 : 0.13);
      line(pen, [[-half, -k * h * 0.11], [half, -k * h * 0.11]], '#FFFFFF', Math.max(1, w * 0.008));
    }
    pen.restore();
    line(pen, [[cx - w * 0.22, cy], [cx - w * 0.08, cy], [cx - w * 0.05, cy + h * 0.04]], '#FFD23A', Math.max(1.5, w * 0.018));
    line(pen, [[cx + w * 0.22, cy], [cx + w * 0.08, cy], [cx + w * 0.05, cy + h * 0.04]], '#FFD23A', Math.max(1.5, w * 0.018));
    disc(pen, cx, cy, w * 0.012, '#FFD23A');
    pen.fillStyle = 'rgba(8, 10, 12, 0.78)';
    pen.fillRect(x, y + h * 0.1, w * 0.17, h * 0.68);
    pen.fillRect(x + w * 0.83, y + h * 0.1, w * 0.17, h * 0.68);
    pen.fillRect(x, y + h * 0.84, w, h * 0.16);
    for (let i = -2; i <= 2; i += 1) {
      legend(pen, String(Math.max(0, 20 - i * 10)), x + w * 0.085, y + h * (0.44 + i * 0.12), w * 0.15, h * 0.065, '#FFFFFF', 'center', MONO);
      legend(pen, String(Math.max(0, 40 - i * 100)), x + w * 0.915, y + h * (0.44 + i * 0.12), w * 0.15, h * 0.065, '#FFFFFF', 'center', MONO);
    }
    for (let i = -3; i <= 3; i += 1) line(pen, [[cx + i * w * 0.12, y + h * 0.84], [cx + i * w * 0.12, y + h * 0.88]], '#FFFFFF', 1.5);
    legend(pen, '012', cx, y + h * 0.93, w * 0.2, h * 0.08, GREEN, 'center', MONO);
  },
  // The map: range rings round the ship, the route in green, the waypoints.
  map(pen, x, y, w, h) {
    pen.fillStyle = '#040D08';
    pen.fillRect(x, y, w, h);
    const [cx, cy] = [x + w / 2, y + h * 0.82];
    for (const r of [0.3, 0.6, 0.9]) {
      pen.strokeStyle = 'rgba(124, 242, 154, 0.35)';
      pen.lineWidth = 1;
      pen.beginPath();
      pen.arc(cx, cy, h * r, PI * 1.05, PI * 1.95);
      pen.stroke();
    }
    const route = [[cx, cy], [cx + w * 0.08, cy - h * 0.3], [cx - w * 0.12, cy - h * 0.55], [cx + w * 0.18, cy - h * 0.78]];
    line(pen, route, CYAN, Math.max(1.5, w * 0.012));
    for (const [px, py] of route.slice(1)) {
      line(pen, [[px, py - h * 0.03], [px + w * 0.025, py + h * 0.02], [px - w * 0.025, py + h * 0.02], [px, py - h * 0.03]], GREEN, 1.5);
    }
    line(pen, [[cx, cy - h * 0.05], [cx + w * 0.04, cy + h * 0.04], [cx - w * 0.04, cy + h * 0.04], [cx, cy - h * 0.05]], '#FFFFFF', 2);
    legend(pen, 'HDG 012', x + w * 0.04, y + h * 0.07, w * 0.4, h * 0.07, GREEN, 'left', MONO);
    legend(pen, 'MAP 5', x + w * 0.96, y + h * 0.07, w * 0.3, h * 0.07, GREEN, 'right', MONO);
    legend(pen, 'GS 0', x + w * 0.04, y + h * 0.16, w * 0.3, h * 0.06, CYAN, 'left', MONO);
  },
  // The engines: each pod's tilt on an arc, the fuel in bars.
  engines(pen, x, y, w, h) {
    pen.fillStyle = '#050A08';
    pen.fillRect(x, y, w, h);
    for (const [i, name] of [[0, 'NAC 1'], [1, 'NAC 2']]) {
      const [cx, cy, r] = [x + w * (0.27 + i * 0.46), y + h * 0.32, w * 0.17];
      pen.strokeStyle = 'rgba(230, 228, 216, 0.6)';
      pen.lineWidth = Math.max(1.5, w * 0.012);
      pen.beginPath();
      pen.arc(cx, cy, r, PI * 0.8, PI * 2.2);
      pen.stroke();
      line(pen, [[cx, cy], [cx, cy - r]], GREEN, Math.max(2, w * 0.016));
      legend(pen, name, cx, cy + r * 0.75, w * 0.3, h * 0.06, INK, 'center', MONO);
      legend(pen, '90', cx, cy + r * 0.3, w * 0.2, h * 0.08, GREEN, 'center', MONO);
    }
    [0.72, 0.7, 0.55, 0.9, 0.86].forEach((v, i) => {
      const bx = x + w * (0.12 + i * 0.17);
      pen.strokeStyle = 'rgba(230, 228, 216, 0.5)';
      pen.lineWidth = 1;
      pen.strokeRect(bx, y + h * 0.58, w * 0.08, h * 0.28);
      pen.fillStyle = i === 2 ? AMBER : GREEN;
      pen.fillRect(bx + 1, y + h * (0.86 - 0.28 * v), w * 0.08 - 2, h * 0.28 * v);
    });
    legend(pen, 'FUEL  4820', x + w * 0.5, y + h * 0.93, w * 0.8, h * 0.06, GREEN, 'center', MONO);
  },
  // The ship from above in green line: the body, the beam and its pods, the tail.
  systems(pen, x, y, w, h) {
    pen.fillStyle = '#040D08';
    pen.fillRect(x, y, w, h);
    const [cx, top] = [x + w / 2, y + h * 0.14];
    const s = h * 0.7;
    const at = (px, pz) => [cx + px * s * 0.045, top + (1 - (pz + 12.4) / 20.4) * s];
    const width = Math.max(1.5, w * 0.012);
    line(pen, [at(-1.9, 7.9), at(1.9, 7.9), at(1.9, -8), at(1.0, -12), at(-1.0, -12), at(-1.9, -8), at(-1.9, 7.9)], GREEN, width);
    line(pen, [at(-8, 0.7), at(8, 0.7), at(8, -1.9), at(-8, -1.9), at(-8, 0.7)], GREEN, width);
    for (const side of [-1, 1]) {
      line(pen, [at(side * 7.7, 0.9), at(side * 9.6, 0.9), at(side * 9.6, -3.3), at(side * 7.7, -3.3), at(side * 7.7, 0.9)], CYAN, width);
      line(pen, [at(side * 3, -10.4), at(side * 3, -12.4)], GREEN, width);
    }
    line(pen, [at(-3, -11.2), at(3, -11.2)], GREEN, width);
    legend(pen, 'AV-04', x + w * 0.05, y + h * 0.07, w * 0.4, h * 0.07, GREEN, 'left', MONO);
    legend(pen, 'HYD 3000', x + w * 0.95, y + h * 0.07, w * 0.5, h * 0.06, CYAN, 'right', MONO);
    legend(pen, 'GEAR DN', x + w * 0.95, y + h * 0.93, w * 0.5, h * 0.06, GREEN, 'right', MONO);
  },
};

// A square display's bezel, painted: its legends round a black well, the screen's place on it (shares
// of the bezel from its lower left) and the picture drawn in that place. Its buttons and the rim
// round its screen are parts of their own (panel).
const SCREEN_ON = { x: [0.15, 0.85], y: [0.2, 0.85] };
function bezelFace(pen, w, h) {
  plateFace(pen, w, h, '#1C1F1E');
  pen.fillStyle = '#000000';
  pen.fillRect(w * 0.13, h * 0.13, w * 0.74, h * 0.69);
  legend(pen, 'C/A', w * 0.27, h * 0.91, w * 0.14, h * 0.05, DIM);
  legend(pen, 'ACK', w * 0.73, h * 0.91, w * 0.14, h * 0.05, DIM);
  legend(pen, 'BRT', w * 0.075, h * 0.91, w * 0.1, h * 0.035, DIM);
  legend(pen, 'CON', w * 0.925, h * 0.91, w * 0.1, h * 0.035, DIM);
}
function display(page) {
  return (pen, w, h) => {
    PAGES[page](pen, 0, 0, w, h);
    const sheen = pen.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.07)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = sheen;
    pen.fillRect(0, 0, w, h);
  };
}

// A round standby gauge's face in its turned bezel: black, ticks, its word and the needle; or the attitude
// ball.
function gauge(kind) {
  return (pen, w, h) => {
    pen.fillStyle = PLATE;
    pen.fillRect(0, 0, w, h);
    const [cx, cy, r] = [w / 2, h / 2, w * 0.46];
    disc(pen, cx, cy, r, '#3A3E3C');
    disc(pen, cx, cy, r * 0.88, '#070808');
    if (kind === 'attitude') {
      pen.save();
      pen.beginPath();
      pen.arc(cx, cy, r * 0.86, 0, TAU);
      pen.clip();
      pen.fillStyle = SKY;
      pen.fillRect(0, 0, w, cy + r * 0.05);
      pen.fillStyle = EARTH;
      pen.fillRect(0, cy + r * 0.05, w, h);
      line(pen, [[0, cy + r * 0.05], [w, cy + r * 0.05]], '#FFFFFF', Math.max(1, w * 0.02));
      pen.restore();
      line(pen, [[cx - r * 0.5, cy], [cx - r * 0.15, cy]], AMBER, Math.max(2, w * 0.035));
      line(pen, [[cx + r * 0.15, cy], [cx + r * 0.5, cy]], AMBER, Math.max(2, w * 0.035));
      disc(pen, cx, cy, w * 0.025, AMBER);
      return;
    }
    for (let i = 0; i < 20; i += 1) {
      const a = PI * 0.75 + (i / 20) * PI * 1.5;
      const long = i % 5 === 0;
      line(pen, [[cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84], [cx + Math.cos(a) * r * (long ? 0.66 : 0.74), cy + Math.sin(a) * r * (long ? 0.66 : 0.74)]], INK, Math.max(1, w * (long ? 0.025 : 0.012)));
    }
    legend(pen, kind === 'speed' ? 'KNOTS' : 'ALT', cx, cy + r * 0.38, r * 0.9, r * 0.2, INK);
    const a = kind === 'speed' ? PI * 0.8 : PI * 1.9;
    line(pen, [[cx, cy], [cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7]], '#FFFFFF', Math.max(1.5, w * 0.03));
    disc(pen, cx, cy, w * 0.04, '#2A2C2B');
  };
}

// A keypad: rows of wide function keys over a block of letter and figure keys. KEYPAD holds each
// key's word and its place on the pad (shares of it: left, foot, wide, high); the sheet holds the
// tops of them all, laid on the moulded caps (pedestal).
const KEYPAD = (() => {
  const keys = ['COMM', 'NAV', 'IFF', 'WPT', 'TIMER', 'MARK', 'EMER', 'DEL', 'CLR', 'ENTER'];
  const cols = 5;
  const wide = 0.88 / cols;
  const place = (words, i, top, high, size) => {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    return { words, size, x: 0.06 + c * wide + wide * 0.06, y: 1 - (top + (r + 1) * high) + high * 0.07, w: wide * 0.88, h: high * 0.86 };
  };
  return [
    ...keys.map((words, i) => place(words, i, 0.05, 0.09, 0.5)),
    ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map((words, i) => place(words, i, 0.26, 0.7 / 8, 0.62)),
  ];
})();
function keypad(pen, w, h) {
  pen.fillStyle = '#1E2120';
  pen.fillRect(0, 0, w, h);
  for (const k of KEYPAD) {
    const [x, y, kw, kh] = [k.x * w, (1 - k.y - k.h) * h, k.w * w, k.h * h];
    pen.fillStyle = k.words.length > 1 ? '#343936' : '#2C312F';
    pen.fillRect(x, y, kw, kh);
    legend(pen, k.words, x + kw / 2, y + kh / 2, kw * 0.84, kh * k.size, INK, 'center', k.words.length > 1 ? FACE : MONO);
  }
}

///////////////
// Measurements
///////////////

// The main panel's face: from its foot up, leaning back as it rises to the glare shield; `u` runs to
// the pilot's right (toward -x), `v` up the face, `d` out toward the seats.
const LEAN = 0.16;
const P = frameOf([0, L.panel.bottom, L.panel.z[0] + 0.04], [-1, 0, 0], [0, 1, LEAN]);
const TOP = (L.panel.top - L.panel.bottom) / P.u[1];  // v of the panel's top edge

// Everything on the panel's face, [u0, u1] by [v0, v1] in metres: two displays before each pilot,
// the centre display over the pedestal, the beam camera's screen, three standby gauges. Each has a
// space of its own, inside the face and under the glare shield's lip.
export const PANEL = {
  half: L.panel.half,
  top: TOP,
  lip: 0.735,
  items: [
    { id: 'display-pilot-outer', page: 'flight', u: [-0.795, -0.565], v: [0.42, 0.69] },
    { id: 'display-pilot-inner', page: 'map', u: [-0.545, -0.315], v: [0.42, 0.69] },
    { id: 'display-copilot-inner', page: 'engines', u: [0.315, 0.545], v: [0.42, 0.69] },
    { id: 'display-copilot-outer', page: 'systems', u: [0.565, 0.795], v: [0.42, 0.69] },
    { id: 'display-centre', u: [-0.26, 0.02], v: [0.49, 0.7] },
    { id: 'camera', u: [0.06, 0.26], v: [0.595, 0.705] },
    { id: 'gauge-attitude', gauge: 'attitude', u: [0.061, 0.129], v: [0.505, 0.573] },
    { id: 'gauge-speed', gauge: 'speed', u: [0.136, 0.204], v: [0.505, 0.573] },
    { id: 'gauge-height', gauge: 'height', u: [0.211, 0.279], v: [0.505, 0.573] },
  ],
};
const ITEM = Object.fromEntries(PANEL.items.map((item) => [item.id, item]));

// The pedestal between the seats: its top runs from `aft` to `front`, rising from `low` to `high`;
// its sloping face climbs from there to the panel at `top`. Things on the top, [x, z] and half sizes,
// each with its label in a space of its own: the home key, the ramp switch under its guard and the
// gear handle on the pilot's side; the co-pilot's thrust lever in its slot on the other, the radio
// head aft of it.
const PED = { half: L.pedestal.half[0], aft: L.pedestal.at[1] - L.pedestal.half[1], front: 5.0, low: 1.68, high: 1.76, top: L.pedestal.top - 0.02 };
const pedY = (z) => lerp(PED.low, PED.high, (z - PED.aft) / (PED.front - PED.aft));
export const PEDESTAL = {
  half: PED.half,
  z: [PED.aft, PED.front],
  items: [
    { id: 'home', at: [0.095, 4.56], half: [0.035, 0.03] },
    { id: 'label-home', words: 'NAV HOME', at: [0.095, 4.505], half: [0.06, 0.016] },
    { id: 'ramp', at: [0.095, 4.72], half: [0.042, 0.05] },
    { id: 'label-ramp', words: 'RAMP', at: [0.095, 4.632], half: [0.05, 0.016] },
    { id: 'gear', at: [0.095, 4.9], half: [0.035, 0.04] },
    { id: 'label-gear', words: 'GEAR', at: [0.095, 4.82], half: [0.05, 0.016] },
    { id: 'thrust', at: [-0.085, 4.72], half: [0.014, 0.14] },
    { id: 'label-thrust', words: 'THRUST', at: [-0.085, 4.54], half: [0.065, 0.016] },
    { id: 'label-max', words: 'MAX', at: [-0.14, 4.84], half: [0.028, 0.013] },
    { id: 'label-idle', words: 'IDLE', at: [-0.14, 4.6], half: [0.028, 0.013] },
    { id: 'radio-head', words: '7700', at: [-0.08, 4.474], half: [0.06, 0.015] },
  ],
};
const PED_AT = Object.fromEntries(PEDESTAL.items.map((item) => [item.id, item]));

// The glare shield's top, a frame running forward from its lip at the pilots' side to the panel's
// top edge: `u` to the pilot's right, `v` forward, `d` up.
const HOOD_DEEP = 0.17;
const HOOD_FRONT = P.at(0, PANEL.lip + 0.025, HOOD_DEEP);
const HOOD_BACK = P.at(0, TOP + 0.04, 0);
const HOOD = frameOf(HOOD_FRONT, [-1, 0, 0], sub(HOOD_BACK, HOOD_FRONT));
const HOOD_LONG = Math.hypot(...sub(HOOD_BACK, HOOD_FRONT));

// Along the glare shield, each pilot's strip: a radio's window, the master caution lamp, two knobs
// and two buttons, at u (outward from the middle) in metres; the autopilot's box between them.
const STRIP = [
  { kind: 'window', u: [0.62, 0.8] },
  { kind: 'caution', u: [0.49, 0.58] },
  { kind: 'knob', u: 0.44 },
  { kind: 'knob', u: 0.36 },
  { kind: 'button', u: 0.31 },
  { kind: 'button', u: 0.27 },
];
const AUTO = { half: 0.22, high: 0.055, knobs: [-0.16, -0.08, 0, 0.08, 0.16], words: ['CRS', 'HDG', 'SPEED', 'ALT', 'HVR ALT'], set: ['179', '012', '050', '0040', '50'] };

// The side consoles outboard of the seats, port and starboard: across from `inner` to `outer`, from
// `aft` to `fore`, their tops rising from `low` to `high`. The pilot's thrust lever stands in its
// slot on the port one.
const CONSOLE = { inner: 1.02, outer: 1.42, aft: 3.95, fore: 5.05, low: 1.72, high: 1.8 };
const conY = (z) => lerp(CONSOLE.low, CONSOLE.high, (z - CONSOLE.aft) / (CONSOLE.fore - CONSOLE.aft));
const THRUST = { x: 1.1, z: 4.7, slot: [4.52, 4.88] };

// The overhead panel: a box hung from the roof between the seats; its face under it from `faceAft`
// to `faceFore`, a lamp bay aft of that with the dome lamp's lens; its switches in rows; the row of
// lighting switches the overhead control throws; the fire handles at its fore end.
const OH = { half: L.overhead.x[1], low: L.overhead.low, aft: L.overhead.z[0], fore: L.overhead.z[1] - 0.05, faceAft: 4.13, faceFore: 4.86, roof: 3.52 };
const OH_ROWS = [4.36, 4.5, 4.64];
const OH_COLS = [-0.21, -0.14, -0.07, 0.07, 0.14, 0.21];
const OH_THROW = { z: 4.2, xs: [-0.2, -0.12, -0.04, 0.04, 0.12, 0.2] };
const OH_FIRE = [4.73, 4.84];

// The seats, by the seated eye's [x, z]; the seat's base is under it, its back behind.
const SEATS = [
  { at: L.pilot, part: 'anvil-pilot-seat' },
  { at: L.copilot, part: 'anvil-copilot-seat' },
];
const BACK_TILT = 0.21;

// The hatch in the bulkhead, from DOORWAYS: its half width and the height of its head.
const HATCH = { half: DOORWAYS[0].span[0] / 2, top: DOORWAYS[0].at[1] + DOORWAYS[0].span[1] };

// How far the floor runs into the nose, past the pedals, before the chin panes.
const FLOOR_FORE = 6.4;

///////////////
// The shell: lining, floor, bulkhead, coaming
///////////////

// The glazing's panes on one facet of the nose.
const panesOn = (facet, side) => GLAZING.filter((pane) => pane.facet === facet && (facet === 'roof' || pane.side === side));

// A corner of the lining on a facet at z and t (across the facet), INSET inside the skin. A corner on
// a pane's long edge lies on that edge's straight line, so the lining meets the flat pane with no gap.
function liningAt(facet, side, z, t) {
  for (const pane of panesOn(facet, side)) {
    for (const edge of pane.t) {
      if (Math.abs(t - edge) < 1e-9 && z >= pane.z[0] - 1e-9 && z <= pane.z[1] + 1e-9) {
        const [a, b] = [onFacet(pane.z[0], facet, side, edge, INSET), onFacet(pane.z[1], facet, side, edge, INSET)];
        const k = (z - pane.z[0]) / (pane.z[1] - pane.z[0]);
        return toRoom([lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]);
      }
    }
  }
  return toRoom(onFacet(z, facet, side, t, INSET));
}

// Breakpoints from a to b: the given ones between them, and more so no step is longer than `most`.
function steps(a, b, given, most) {
  const marks = [...new Set([a, b, ...given.filter((v) => v > a && v < b)].map((v) => Math.round(v * 1e4) / 1e4))].sort((p, q) => p - q);
  const out = [marks[0]];
  for (let i = 1; i < marks.length; i += 1) {
    const n = Math.ceil((marks[i] - marks[i - 1]) / most - 1e-9);
    for (let k = 1; k <= n; k += 1) out.push(lerp(marks[i - 1], marks[i], k / n));
  }
  return out;
}

// The lining of the flight deck and the nose from inside, from the bulkhead to the nose's last
// station: every facet in cells between the panes' edges, the panes left open; under the floor only
// where the nose runs on past it.
function lining(into) {
  const facets = [['roof', 1], ['belly', 1], ...[1, -1].flatMap((side) => [['upper', side], ['side', side], ['lower', side]])];
  const zs = steps(BULKHEAD, 7.85, [...GLAZING.flatMap((pane) => pane.z), 4.9, 5.5, 6.45, 7.05, 7.55, FLOOR_FORE], 0.32);
  for (const [facet, side] of facets) {
    const panes = panesOn(facet, side);
    const ts = steps(0, 1, panes.flatMap((pane) => pane.t), 0.26);
    for (let i = 0; i < zs.length - 1; i += 1) {
      const [z0, z1] = [zs[i], zs[i + 1]];
      for (let j = 0; j < ts.length - 1; j += 1) {
        const [t0, t1] = [ts[j], ts[j + 1]];
        const [zc, tc] = [(z0 + z1) / 2, (t0 + t1) / 2];
        if (panes.some((pane) => zc > pane.z[0] && zc < pane.z[1] && tc > pane.t[0] && tc < pane.t[1])) continue;
        const points = [liningAt(facet, side, z0, t0), liningAt(facet, side, z1, t0), liningAt(facet, side, z1, t1), liningAt(facet, side, z0, t1)];
        if (z1 <= FLOOR_FORE + 1e-6 && points.every(([, y]) => y < UP - 0.04)) continue;
        const s = sectionAt(zc);
        const middle = (s.keel[0] + s.roof[0]) / 2 - DECK;
        const c = points.reduce((sum, p) => add(sum, mul(p, 0.25)), [0, 0, 0]);
        quad(into, points, unit([-c[0], middle - c[1], 0.2]));
      }
    }
  }
  // The nose closed at its last station.
  wall(into, corners(sectionAt(7.85), INSET).map(([x, y]) => [x, y - DECK]), 7.85, -1);
}

// The straps the lining's sheets are joined under, across the walls and roof at each station and
// broken at the windows, with the rivets down both their edges and along the folds between facets.
function straps(into) {
  const near = (facet, side, z, t, m) => panesOn(facet, side).some((pane) => z > pane.z[0] - m && z < pane.z[1] + m && t > pane.t[0] - m && t < pane.t[1] + m);
  const facets = [['roof', 1], ...[1, -1].flatMap((side) => [['upper', side], ['side', side]])];
  for (const [facet, side] of facets) {
    const at = (z, t) => toRoom(onFacet(z, facet, side, t, INSET));
    const facing = (z, t) => {
      const n = unit(cross(sub(at(z + 0.01, t), at(z, t)), sub(at(z, t + 0.02), at(z, t))));
      return dot(n, sub([0, UP + 1, z], at(z, t))) < 0 ? mul(n, -1) : n;
    };
    const rivet = (z, t) => {
      const p = at(z, t);
      if (p[1] < UP + 0.03 || near(facet, side, z, t, 0.05)) return;
      const n = facing(z, t);
      turned(into, sub(p, mul(n, 0.001)), add(p, n), [[0, 0.0075], [0.0045, 0.005], [0.006, 0]], 7, 1.3);
    };
    const long = Math.hypot(...sub(at(4.3, 1), at(4.3, 0)));
    const count = Math.round(long / 0.09);
    for (const z of [3.98, 4.62, 5.26]) {
      // Each strap in as few lengths as the facet's twist allows, its back against the lining left out.
      let run = null;
      const close = () => {
        if (run) beam(into, at(z, run.from), at(z, run.to), facing(z, (run.from + run.to) / 2), 0.07, 0.007, 0, ['-w']);
        run = null;
      };
      for (let k = 0; k < count; k += 1) {
        const [t0, t1] = [k / count, (k + 1) / count];
        if (near(facet, side, z, t0, 0.04) || near(facet, side, z, t1, 0.04) || at(z, t0)[1] < UP - 0.05) {
          close();
          continue;
        }
        if (run && dot(facing(z, run.from), facing(z, t1)) < 0.9998) close();
        run ??= { from: t0 };
        run.to = t1;
        for (const dz of [-0.05, 0.05]) rivet(z + dz, (t0 + t1) / 2);
      }
      close();
    }
    for (const t of [0.045 / long, 1 - 0.045 / long]) for (let z = BULKHEAD + 0.1; z < 5.45; z += 0.09) if (![3.98, 4.62, 5.26].some((s) => Math.abs(s - z) < 0.075)) rivet(z, t);
  }
}

// The floor, from the bulkhead into the nose as far as the pedals' well, out to the lining.
function floor(into) {
  const zs = [BULKHEAD, 4.3, 4.9, 5.3, 5.62, 6.0, FLOOR_FORE];
  const reach = (z) => halfAt(z, DECK + UP, INSET) + 0.01;
  plate(into, [...zs.map((z) => [reach(z), z]), ...zs.slice().reverse().map((z) => [-reach(z), z])], UP);
}

// The bulkhead's face toward the flight deck, from the floor to the roof, the hatch cut from it.
function bulkhead(into) {
  const z = BULKHEAD + 0.02;
  const ring = corners(sectionAt(z), INSET).map(([x, y]) => [x, y - DECK]);
  const [chine, shoulder, roof] = [ring[1], ring[2], ring[3]];
  const xr = lerp(chine[0], shoulder[0], (UP - chine[1]) / (shoulder[1] - chine[1]));
  const outline = [[xr, UP], shoulder, roof, [-roof[0], roof[1]], [-shoulder[0], shoulder[1]], [-xr, UP], [-HATCH.half, UP], [-HATCH.half, HATCH.top], [HATCH.half, HATCH.top], [HATCH.half, UP]];
  wall(into, outline, z, 1);
}

// The anti-glare deck from the glare shield's back edge forward to the windscreen's foot, flat
// black, as wide as the glare shield; past its ends the nose is open down to the chin panes.
function coaming(into) {
  const foot = [0, 2.125, 6.4];
  const cuts = 4;
  const row = (k) => {
    const [y, z] = [lerp(HOOD_BACK[1], foot[1], k), lerp(HOOD_BACK[2], foot[2], k)];
    const x = Math.min(halfAt(z, y + DECK, INSET + 0.02), PANEL.half + 0.06);
    return [[x, y, z], [-x, y, z]];
  };
  for (let i = 0; i < cuts; i += 1) {
    const [a, b] = [row(i / cuts), row((i + 1) / cuts)];
    quad(into, [a[0], b[0], b[1], a[1]], [0, 1, -0.1]);
  }
}

///////////////
// The glazing's frames
///////////////

// A pane's corners in the room, its middle, and the way into the room from it.
function paneOf(id) {
  const pane = GLAZING.find((entry) => entry.id === id);
  const points = paneCorners(pane, INSET).map((p) => toRoom(p));
  const c = points.reduce((sum, p) => add(sum, mul(p, 0.25)), [0, 0, 0]);
  let n = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  if (dot(n, sub([0, 2.4, 4.6], c)) < 0) n = mul(n, -1);
  return { points, c, n };
}

// A frame round every pane, standing in from the glass and bolted along its length; the
// windscreen's centre post with the standby compass on its head; the strip down the roof between the
// eyebrow panes.
function frames(bins, S) {
  const WIDE = 0.07;
  const DEEP = 0.05;
  for (const pane of GLAZING) {
    const { points, c, n } = paneOf(pane.id);
    for (let i = 0; i < 4; i += 1) {
      const [a, b] = [points[i], points[(i + 1) % 4]];
      beam(bins.frame, add(a, mul(n, DEEP / 2)), add(b, mul(n, DEEP / 2)), n, WIDE, DEEP, WIDE / 2, ['-w']);
      const count = Math.max(2, Math.floor(Math.hypot(...sub(b, a)) / 0.13));
      for (let k = 1; k < count; k += 1) {
        const seat = add(a, mul(sub(b, a), k / count));
        head(bins.bolt, add(seat, mul(n, DEEP - 0.001)), add(seat, mul(n, DEEP + 0.006)), 0.0085);
      }
      // The rubber the pane is bedded in, sloping from the frame down onto the glass: wide at the side
      // windows, where the cut edge of the hull would show past the frame, and narrow at the quarter
      // panes, whose edge lies close by the pilot's line to the horizon.
      const lip = { side: 0.045, lower: 0.045, upper: 0.01 }[pane.facet] ?? 0.015;
      const corner = (at, wide, d) => {
        const [e, f] = [1, 3].map((step) => unit(sub(points[(at + step) % 4], points[at])));
        return add(points[at], add(mul(add(e, f), wide / Math.hypot(...cross(e, f))), mul(n, d)));
      };
      const next = (i + 1) % 4;
      const inner = WIDE / 2 - 0.002;
      quad(bins.seal, [corner(i, inner, DEEP * 0.6), corner(next, inner, DEEP * 0.6), corner(next, inner + lip, 0.004), corner(i, inner + lip, 0.004)], add(n, unit(sub(c, mid(a, b)))));
    }
  }
  const port = paneOf('screen-port');
  const mirror = (p) => mid(p, [-p[0], p[1], p[2]]);
  const top = mirror(port.points[0]);
  const foot = mirror(port.points[1]);
  beam(bins.frame, add(top, mul(port.n, 0.05)), add(foot, mul(port.n, 0.05)), port.n, 0.12, 0.1, 0.04);
  // The standby compass on the post's head, its card toward the seats.
  const compass = add(add(top, mul(port.n, 0.13)), [0, -0.07, 0.02]);
  softCube(bins.shield, 0.09, 0.075, 0.07, ...compass, 0.016, 2);
  const card = S.plate(0.07, 0.05, 900, (pen, w, h) => {
    pen.fillStyle = '#0A0B0A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#E8E2C8';
    pen.fillRect(w * 0.08, h * 0.2, w * 0.84, h * 0.6);
    for (let i = 0; i < 9; i += 1) line(pen, [[w * (0.12 + i * 0.095), h * 0.2], [w * (0.12 + i * 0.095), h * (i % 2 ? 0.34 : 0.42)]], '#141414', 1.5);
    legend(pen, 'N   3   6', w / 2, h * 0.62, w * 0.76, h * 0.26, '#141414', 'center', MONO);
    line(pen, [[w / 2, h * 0.12], [w / 2, h * 0.88]], '#D83020', 2);
  });
  S.face(card, [add(compass, [0.035, -0.025, -0.036]), add(compass, [-0.035, -0.025, -0.036]), add(compass, [-0.035, 0.025, -0.036]), add(compass, [0.035, 0.025, -0.036])], [0, 0, -1]);
  const brow = paneOf('eyebrow-port');
  beam(bins.frame, add(mirror(brow.points[0]), mul(brow.n, 0.04)), add(top, mul(brow.n, 0.04)), brow.n, 0.14, 0.08, 0.03);
}

///////////////
// The main panel and the glare shield
///////////////

function panel(bins, S, own, zone) {
  const half = L.panel.half;
  // The body: the upper panel across the cabin, the centre column down to the floor, and recessed
  // knee panels either side of it over the pedals' well.
  slab(bins.panel, P, -half, half, 0.4, TOP, -0.16, 0);
  slab(bins.panel, P, -0.3, 0.3, 0, 0.4, -0.16, 0);
  S.on(P, S.plate(half * 2, TOP - 0.4, 300, panelFace), -half, half, 0.4, TOP, 0.001);
  const fix = (...at) => fixings(bins.bolt, ...at);
  fix(P, -half, half, 0.4, TOP, 0.001);
  for (const s of [-1, 1]) {
    slab(bins.panel, P, s * 0.3, s * half, 0.04, 0.4, -0.22, -0.06);
    const [u0, u1] = s < 0 ? [-0.8, -0.34] : [0.34, 0.8];
    boss(bins.panel, P, u0 - 0.004, u1 + 0.004, 0.056, 0.364, -0.066, -0.054, 0.005);
    S.on(P, S.plate(0.46, 0.3, 500, (pen, w, h) => kneePanel(pen, w, h, s)), u0, u1, 0.06, 0.36, -0.0535);
    fix(P, u0, u1, 0.06, 0.36, -0.0535);
    // The clock's turned rim, and the switches' guards and toggles beside their names.
    const clock = [s < 0 ? u0 + 0.46 * 0.8 : u0 + 0.46 * 0.2, 0.06 + 0.3 * 0.58];
    ring(bins.frame, P, ...clock, 0.061, 0.05, -0.0535, 0.009);
    for (let i = 0; i < 3; i += 1) {
      const [u, v] = [u0 + 0.46 * ((s < 0 ? 0.06 : 0.42) + 0.06), 0.06 + 0.3 * (0.8 - i * 0.27)];
      ring(bins.frame, P, u, v, 0.014, 0.007, -0.0535, 0.005, 12);
      stud(bins.tube, P.at(u, v, -0.054), P.at(u, v + 0.012, -0.026), 0.0055, 8);
    }
    // Cable runs from under the panel down into the well, as the frames show them.
    for (const k of [0, 1]) {
      const u = s * (0.42 + k * 0.2);
      pipe(bins.shield, [P.at(u, 0.05, -0.1), P.at(u + s * 0.04, -0.06, -0.06), [-u - s * 0.05, UP + 0.08, 5.55 + 0.08 * k]], 0.012, 6);
    }
  }
  // Each display and the beam camera's screen in its raised bezel; the gauges in round ones.
  for (const item of PANEL.items) {
    const [u0, u1] = item.u;
    const [v0, v1] = item.v;
    if (item.gauge) {
      const [u, v, r] = [(u0 + u1) / 2, (v0 + v1) / 2, (u1 - u0) / 2];
      ring(bins.frame, P, u, v, r, r * 0.86, 0, 0.022);
      S.round(P, S.plate(u1 - u0, v1 - v0, 1600, gauge(item.gauge)), u, v, r * 0.92, 0.0165);
      continue;
    }
    boss(bins.panel, P, u0, u1, v0, v1, -0.004, 0.022, 0.007);
    if (!item.page) continue;
    // A display: its painted bezel, the screen sunk in a raised rim, a moulded button at each place
    // down its sides and along its top.
    const [w, h] = [u1 - u0, v1 - v0];
    S.within(S.plate(w, h, 700, bezelFace), [P.at(u0, v0, 0.0223), P.at(u1, v0, 0.0223), P.at(u1, v1, 0.0223), P.at(u0, v1, 0.0223)], P.n, 0.006);
    const [x0, x1, y0, y1] = [u0 + w * SCREEN_ON.x[0], u0 + w * SCREEN_ON.x[1], v0 + h * SCREEN_ON.y[0], v0 + h * SCREEN_ON.y[1]];
    S.on(P, S.plate(x1 - x0, y1 - y0, 950, display(item.page)), x0, x1, y0, y1, 0.0228, 'glow');
    rim(bins.panel, P, x0, x1, y0, y1, 0.02, 0.028, 0.006);
    const key = w * 0.032;
    for (let i = 0; i < 6; i += 1) for (const x of [0.06, 0.94]) push(bins, S, u0 + w * x, lerp(y1, y0, (i + 0.5) / 6), key);
    for (let i = 0; i < 5; i += 1) push(bins, S, lerp(x0, x1, (i + 0.5) / 5), v1 - h * 0.062, key);
  }
  // The centre display, where the sessions are listed, in its bezel; redrawn by idle.
  const centre = ITEM['display-centre'];
  S.on(P, S.plate(centre.u[1] - centre.u[0], centre.v[1] - centre.v[0], 600, (pen, w, h) => {
    plateFace(pen, w, h, '#1C1F1E');
  }), centre.u[0] + 0.006, centre.u[1] - 0.006, centre.v[0] + 0.006, centre.v[1] - 0.006, 0.0225);
  const [cu, cv] = [(centre.u[0] + centre.u[1]) / 2, (centre.v[0] + centre.v[1]) / 2];
  rim(bins.panel, P, cu - 0.12, cu + 0.12, cv - 0.09, cv + 0.09, 0.02, 0.03, 0.005);
  for (let i = 0; i < 5; i += 1) for (const x of [-0.1295, 0.1295]) push(bins, S, cu + x, cv + 0.06 - i * 0.03, 0.0038);
  const texture = canvasTex(384, 288, (pen, w, h) => sessionList(pen, w, h));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.18), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  screen.name = 'anvil-centre-display';
  place(screen, P, (centre.u[0] + centre.u[1]) / 2, (centre.v[0] + centre.v[1]) / 2, 0.024);
  zone.add(screen);
  own.screen = screen;
  own.texture = texture;
  // The beam camera's screen: the port pod and its plume (interior.flight.screen).
  const cam = ITEM.camera;
  S.on(P, S.plate(cam.u[1] - cam.u[0], cam.v[1] - cam.v[0], 600, (pen, w, h) => {
    plateFace(pen, w, h, '#1C1F1E');
    legend(pen, 'BEAM CAM  PORT', w / 2, h * 0.93, w * 0.6, h * 0.08, DIM);
  }), cam.u[0] + 0.005, cam.u[1] - 0.005, cam.v[0] + 0.003, cam.v[1] - 0.005, 0.0225);
  rim(bins.panel, P, (cam.u[0] + cam.u[1]) / 2 - 0.08, (cam.u[0] + cam.u[1]) / 2 + 0.08, (cam.v[0] + cam.v[1]) / 2 - 0.041, (cam.v[0] + cam.v[1]) / 2 + 0.049, 0.02, 0.029, 0.004);
  const camera = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), basic('#0A1014'));
  camera.name = 'anvil-beam-camera';
  camera.userData.outside = 'screen';
  place(camera, P, (cam.u[0] + cam.u[1]) / 2, (cam.v[0] + cam.v[1]) / 2 + 0.004, 0.024);
  zone.add(camera);
  own.camera = camera;
  // The glare shield: its top running back to the panel, the lip at its front edge, the cheeks
  // wrapping down at its ends.
  softSlab(bins.hood, HOOD, -half - 0.04, half + 0.04, 0, HOOD_LONG + 0.02, -0.025, 0, 0.01);
  softSlab(bins.hood, P, -half - 0.045, half + 0.045, PANEL.lip - 0.004, PANEL.lip + 0.031, HOOD_DEEP - 0.026, HOOD_DEEP + 0.009, 0.016, 2);
  for (const s of [-1, 1]) softSlab(bins.hood, P, s * (half + 0.005), s * (half + 0.045), 0.38, TOP + 0.03, 0, HOOD_DEEP, 0.018, 2);
  // The strips along its top before each pilot, their knobs and buttons; the master caution lamps.
  const caution = cautionLamp();
  for (const s of [-1, 1]) {
    const [u0, u1] = s < 0 ? [-0.84, -0.25] : [0.25, 0.84];
    S.on(HOOD, S.plate(0.59, 0.15, 700, (pen, w, h) => strip(pen, w, h, s)), u0, u1, 0.012, 0.16, 0.001);
    fix(HOOD, u0, u1, 0.012, 0.16, 0.001, 0.009, 0.0035);
    for (const item of STRIP) {
      if (item.kind === 'knob') {
        knob(bins, HOOD, s * item.u, 0.075, 0, 0.014, 0.024);
      } else if (item.kind === 'button') {
        boss(bins.shield, HOOD, s * item.u - 0.012, s * item.u + 0.012, 0.05, 0.08, 0, 0.012, 0.004);
      } else if (item.kind === 'caution') {
        const [a, b] = s < 0 ? [-item.u[1], -item.u[0]] : item.u;
        boss(bins.frame, HOOD, a, b, 0.045, 0.105, -0.004, 0.012, 0.004);
        quad(caution.heap, [HOOD.at(a + 0.005, 0.05, 0.0125), HOOD.at(b - 0.005, 0.05, 0.0125), HOOD.at(b - 0.005, 0.1, 0.0125), HOOD.at(a + 0.005, 0.1, 0.0125)], HOOD.n, [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
    }
  }
  mesh(zone, caution.heap, caution.material, 'anvil-master-caution');
  own.caution = caution.material;
  // The autopilot's box in the middle: its face of windows, knobs and hold buttons.
  const deep = HOOD_LONG - 0.01;
  softSlab(bins.panel, HOOD, -AUTO.half, AUTO.half, 0.005, HOOD_LONG - 0.005, -0.012, AUTO.high, 0.012);
  const top = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([x, y]) => HOOD.at(x * AUTO.half, 0.005 + y * deep, AUTO.high + 0.0006));
  S.within(S.plate(AUTO.half * 2, deep, 900, autopilot), top, HOOD.n, 0.012);
  AUTO.knobs.forEach((u, i) => {
    knob(bins, HOOD, u, 0.005 + deep * 0.56, AUTO.high, 0.0125, 0.02);
    const [w, h] = [AUTO.half * 2 * 0.07, deep * 0.1];
    const v = 0.005 + deep * 0.28;
    S.on(HOOD, S.plate(w * 2, h * 2, 1400, (pen, pw, ph) => readout(pen, 0, 0, pw, ph, AUTO.set[i])), u - w, u + w, v - h, v + h, AUTO.high + 0.0012, 'glow');
    boss(bins.shield, HOOD, u - 0.016, u + 0.016, 0.005 + deep * 0.78, 0.005 + deep * 0.88, AUTO.high - 0.002, AUTO.high + 0.006, 0.003);
  });
}

// A low part standing on a frame, its edges eased by `radius`: its back, against what it stands on, is
// left out.
function boss(into, F, u0, u1, v0, v1, d0, d1, radius) {
  block(into, F.at((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2), [F.r, F.u, F.n], [Math.abs(u1 - u0) / 2, Math.abs(v1 - v0) / 2, Math.abs(d1 - d0) / 2], ['-w'], radius);
}

// A box in a frame as slab's, its edges rounded to `radius`.
function softSlab(into, F, u0, u1, v0, v1, d0, d1, radius, steps = 1) {
  soft(into, F.at((u0 + u1) / 2, (v0 + v1) / 2, (d0 + d1) / 2), [F.r, F.u, F.n], [Math.abs(u1 - u0) / 2, Math.abs(v1 - v0) / 2, Math.abs(d1 - d0) / 2], radius, steps);
}

// A turned ring round a dial on a frame, from `r` in to `bore`, standing `high` out from `d`.
function ring(into, F, u, v, r, bore, d, high, sides = 24) {
  const e = Math.min(high * 0.4, (r - bore) * 0.4);
  turned(into, F.at(u, v, d), F.at(u, v, d + 1), [[0, r], [high - e, r], [high, r - e], [high, bore + e], [0, bore]], sides, 0.9);
}

// The raised rim round a screen, `wide` across, from d0 to d1.
function rim(into, F, x0, x1, y0, y1, d0, d1, wide) {
  for (const x of [x0 - wide, x1]) boss(into, F, x, x + wide, y0 - wide, y1 + wide, d0, d1, wide * 0.45);
  for (const y of [y0 - wide, y1]) boss(into, F, x0, x1, y, y + wide, d0, d1, wide * 0.45);
}

// A display's push button: a moulded cap about (u, v), `half` across the half, with a pale tick.
function push(bins, S, u, v, half) {
  keycap(bins.key, P, u - half, u + half, v - half, v + half, 0.021, 0.0275, half * 0.22);
  S.tick ??= S.plate(0.02, 0.005, 700, (pen, w, h) => {
    pen.fillStyle = 'rgba(200, 200, 190, 1)';
    pen.fillRect(0, 0, w, h);
  });
  S.on(P, S.tick, u - half * 0.4, u + half * 0.4, v - half * 0.09, v + half * 0.09, 0.0277);
}

// A knob on a frame: a skirt, a gripped barrel and a bright cap, standing `high` out from `d`.
function knob(bins, F, u, v, d, r, high) {
  turned(bins.shield, F.at(u, v, d), F.at(u, v, d + 1), [[0, r], [high * 0.18, r], [high * 0.26, r * 0.82], [high * 0.86, r * 0.74], [high, r * 0.62], [high, 0]], 14, 0.6);
  head(bins.frame, F.at(u, v, high + d - 0.001), F.at(u, v, high + d + 0.0025), r * 0.42, 10);
}

// The upper panel's face round its displays: seams between the modules, screws, small placards.
function panelFace(pen, w, h) {
  plateFace(pen, w, h);
  const half = L.panel.half;
  const x = (u) => ((u + half) / (half * 2)) * w;
  for (const u of [-0.555, -0.3, 0.3, 0.555]) line(pen, [[x(u), 0], [x(u), h]], 'rgba(0, 0, 0, 0.55)', 2);
  for (const u of [-0.68, -0.43, 0.43, 0.68]) {
    legend(pen, 'DIM', x(u) - w * 0.03, h * 0.93, w * 0.03, h * 0.06, DIM);
    disc(pen, x(u) + w * 0.01, h * 0.93, h * 0.025, '#151716');
  }
}

// The master caution lamps' face: one material for both, tinted dark until a session waits on the
// owner (idle).
function cautionLamp() {
  const texture = canvasTex(128, 80, (pen, w, h) => {
    pen.fillStyle = '#FF9A2A';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
    pen.fillRect(0, h * 0.48, w, 3);
    legend(pen, 'MASTER', w / 2, h * 0.27, w * 0.86, h * 0.34, '#2A0C00');
    legend(pen, 'CAUTION', w / 2, h * 0.72, w * 0.86, h * 0.34, '#2A0C00');
  });
  return { heap: bin(), material: new THREE.MeshBasicMaterial({ map: texture, color: '#4A3626', toneMapped: false }) };
}

// A pilot's strip along the glare shield: the radio's window, the knobs' and buttons' legends.
// `s` is -1 for the pilot's (to the left), 1 for the co-pilot's.
function strip(pen, w, h, s) {
  plateFace(pen, w, h, '#202423');
  const x = (u) => (s < 0 ? (0.84 - u) / 0.59 : (u - 0.25) / 0.59) * w;
  for (const item of STRIP) {
    if (item.kind === 'window') {
      const [a, b] = [x(item.u[0]), x(item.u[1])].sort((p, q) => p - q);
      readout(pen, a, h * 0.3, b - a, h * 0.36, s < 0 ? '121.50  243.00' : '251.30  118.10');
      legend(pen, 'ACTIVE      STBY', (a + b) / 2, h * 0.16, b - a, h * 0.12, DIM);
    } else if (item.kind === 'knob') {
      disc(pen, x(item.u), h * 0.5, h * 0.16, '#151716');
      legend(pen, item.u > 0.4 ? 'VOL' : 'BRT', x(item.u), h * 0.86, w * 0.08, h * 0.13, INK);
    } else if (item.kind === 'button') {
      legend(pen, item.u > 0.3 ? 'XFR' : 'TST', x(item.u), h * 0.86, w * 0.06, h * 0.12, INK);
    }
  }
}

// The autopilot's face: what each knob sets in its window over it, the knob, and HOLD under it.
function autopilot(pen, w, h) {
  plateFace(pen, w, h, '#1E2221');
  const x = (u) => ((u + AUTO.half) / (AUTO.half * 2)) * w;
  AUTO.knobs.forEach((u, i) => {
    const cx = x(u);
    legend(pen, AUTO.words[i], cx, h * 0.9, w * 0.15, h * 0.11, INK);
    disc(pen, cx, h * 0.44, h * 0.13, '#121413');
    legend(pen, 'HOLD', cx, h * 0.27, w * 0.12, h * 0.07, DIM);
  });
  for (const cx of [w * 0.015, w * 0.985]) legend(pen, 'CPLD', cx, h * 0.5, w * 0.05, h * 0.09, AMBER);
}

// A knee panel under the displays: a clock, the brake, pedal and wiper switches. `s` -1 for the
// pilot's.
function kneePanel(pen, w, h, s) {
  plateFace(pen, w, h, '#252928');
  const cx = s < 0 ? w * 0.8 : w * 0.2;
  disc(pen, cx, h * 0.42, h * 0.19, '#070808');
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    line(pen, [[cx + Math.cos(a) * h * 0.13, h * 0.42 + Math.sin(a) * h * 0.13], [cx + Math.cos(a) * h * 0.16, h * 0.42 + Math.sin(a) * h * 0.16]], INK, 2);
  }
  line(pen, [[cx, h * 0.42], [cx + h * 0.08, h * 0.34]], '#FFFFFF', 2.5);
  const x0 = s < 0 ? w * 0.06 : w * 0.42;
  ['PARK BRAKE', 'PEDAL ADJ', 'WIPER'].forEach((words, i) => {
    const y = h * (0.2 + i * 0.27);
    pen.fillStyle = '#1A1D1C';
    pen.fillRect(x0, y - h * 0.09, w * 0.5, h * 0.18);
    disc(pen, x0 + w * 0.06, y, h * 0.045, '#0E1010');
    legend(pen, words, x0 + w * 0.3, y, w * 0.36, h * 0.1, INK);
  });
}

///////////////
// The pedestal
///////////////

// The pedestal's slope from its top up to the panel: `u` to the pilot's right, `v` up the slope.
const JOINT = P.at(0, (PED.top - L.panel.bottom) / P.u[1], 0)[2];
const SLOPE = frameOf([0, PED.high, PED.front], [-1, 0, 0], [0, PED.top - PED.high, JOINT - PED.front]);
const SLOPE_LONG = Math.hypot(PED.top - PED.high, JOINT - PED.front);

// A point on the pedestal's top.
const pedTop = (x, z) => [x, pedY(z) + 0.001, z];

function pedestal(bins, S, own, zone) {
  const shared = surfaces();
  const [h, aft, front] = [PED.half, PED.aft, PED.front];
  prism(bins.panel, [[aft, UP], [JOINT + 0.02, UP], [JOINT + 0.02, PED.top], [front, PED.high], [aft, PED.low]], -h, h, 0.012, 0.008);
  // Its top as the pilot sees it looking down, forward up the picture: every label in its own
  // space, the slot of the co-pilot's thrust lever and its marks, the radio head.
  const top = S.plate(h * 2, front - aft, 600, (pen, w, hh) => {
    plateFace(pen, w, hh);
    const px = (x) => ((h - x) / (h * 2)) * w;
    const py = (z) => ((front - z) / (front - aft)) * hh;
    const box = (item) => [px(item.at[0] + item.half[0]), py(item.at[1] + item.half[1]), (item.half[0] * 2 * w) / (h * 2), (item.half[1] * 2 * hh) / (front - aft)];
    for (const item of PEDESTAL.items) {
      const [bx, by, bw, bh] = box(item);
      if (item.id === 'radio-head') readout(pen, bx, by, bw, bh, item.words);
      else if (item.words) legend(pen, item.words, bx + bw / 2, by + bh / 2, bw, bh * 1.1, item.id === 'label-ramp' ? AMBER : INK);
      else if (item.id === 'thrust') {
        pen.fillStyle = '#050606';
        pen.fillRect(bx, by, bw, bh);
        for (let k = 0; k <= 4; k += 1) line(pen, [[bx + bw + 2, by + (k * bh) / 4], [bx + bw + 8, by + (k * bh) / 4]], INK, 1.5);
      } else {
        pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
        pen.fillRect(bx, by, bw, bh);
      }
    }
  });
  S.within(top, [pedTop(h, aft), pedTop(-h, aft), pedTop(-h, front), pedTop(h, front)], [0, 1, 0], 0.0095);
  // The slope: the radio's display, the two keypads, the radio call plate.
  const pad = S.plate(0.15, 0.2, 1100, keypad);
  for (const [u0, u1] of [[-0.165, -0.012], [0.012, 0.165]]) {
    boss(bins.panel, SLOPE, u0, u1, 0.085, 0.29, -0.004, 0.012, 0.005);
    for (const k of KEYPAD) {
      const [a, b, c, d] = [lerp(u0, u1, k.x), lerp(u0, u1, k.x + k.w), lerp(0.085, 0.29, k.y), lerp(0.085, 0.29, k.y + k.h)];
      keycap(bins.key, SLOPE, a, b, c, d, 0.0115, 0.0165);
      const [mx, my] = [(k.w * 0.0014) / (b - a), (k.h * 0.0014) / (d - c)];
      const [l, r, f, t] = [k.x + mx, k.x + k.w - mx, k.y + my, k.y + k.h - my];
      S.face(pad, [SLOPE.at(a + 0.0014, c + 0.0014, 0.0167), SLOPE.at(b - 0.0014, c + 0.0014, 0.0167), SLOPE.at(b - 0.0014, d - 0.0014, 0.0167), SLOPE.at(a + 0.0014, d - 0.0014, 0.0167)], SLOPE.n, 'lit', null, [[l, f], [r, f], [r, t], [l, t]]);
    }
  }
  S.on(SLOPE, S.plate(0.34, 0.05, 700, (pen, w, hh) => {
    plateFace(pen, w, hh, '#1E2120');
    pen.fillStyle = '#D9D4BE';
    pen.fillRect(w * 0.2, hh * 0.18, w * 0.6, hh * 0.64);
    legend(pen, 'RADIO CALL  AV-04', w / 2, hh / 2, w * 0.56, hh * 0.46, '#151515');
  }), -0.17, 0.17, 0.3, Math.min(SLOPE_LONG - 0.005, 0.35), 0.002);
  const radio = canvasTex(256, 40, (pen, w, hh) => radioFace(pen, w, hh, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.047), new THREE.MeshBasicMaterial({ map: radio, toneMapped: false }));
  face.name = 'anvil-radio-readout';
  place(face, SLOPE, 0, 0.045, 0.003);
  zone.add(face);
  own.radio = { texture: radio, shown: 0 };
  const keys = hitBox(zone, 'anvil-pedestal', 0.36, 0.08, 0.3, 0, ...SLOPE.at(0, 0.17, 0.03).slice(1));
  keys.rotation.x = -Math.atan2(SLOPE.u[1], SLOPE.u[2]);
  // The co-pilot's thrust lever in its slot, its grip at the left hand.
  const base = pedTop(PED_AT.thrust.at[0], 4.66);
  softCube(bins.frame, 0.022, 0.12, 0.03, base[0], base[1] + 0.06, base[2] + 0.01, 0.008);
  thrustGrip(bins, add(base, [0, 0.13, 0.03]), -1);
  // The gear handle: its lever, the collar at its head and its wheel-shaped knob, a groove moulded round
  // the tread and a dished hub either side.
  const gb = pedTop(PED_AT.gear.at[0], PED_AT.gear.at[1] + 0.02);
  softCube(bins.frame, 0.06, 0.012, 0.06, gb[0], gb[1] + 0.006, gb[2], 0.005);
  rod(bins.frame, [gb[0], gb[1] + 0.01, gb[2]], [gb[0], gb[1] + 0.08, gb[2]], 0.007, 12);
  turned(bins.frame, [gb[0], gb[1] + 0.054, gb[2]], [gb[0], gb[1] + 0.08, gb[2]], [[0, 0.007], [0.003, 0.0105], [0.013, 0.0115], [0.02, 0.0115]], 16);
  const wheel = [[0.004, 0], [0.004, 0.008], [0.001, 0.0115], [0, 0.0145], [0.002, 0.018], [0.0065, 0.0208], [0.0145, 0.022], [0.0165, 0.0212]];
  turned(bins.knob, [gb[0] - 0.018, gb[1] + 0.09, gb[2]], [gb[0] + 0.018, gb[1] + 0.09, gb[2]], [...wheel, ...wheel.map(([t, r]) => [0.036 - t, r]).reverse()], 24, 0.9);
  // The home key: a lit push button the owner presses to take her home.
  const key = new THREE.Group();
  key.name = 'anvil-home-key';
  key.position.set(...pedTop(...PED_AT.home.at));
  zone.add(key);
  const cap = bin();
  softCube(cap, 0.058, 0.022, 0.05, 0, 0.011, 0, 0.006);
  mesh(key, cap, shared.frame, 'anvil-home-key-cap');
  const lens = S.plate(0.05, 0.042, 1200, (pen, w, hh) => {
    pen.fillStyle = '#0B1F12';
    pen.fillRect(0, 0, w, hh);
    legend(pen, 'HOME', w / 2, hh / 2, w * 0.8, hh * 0.5, GREEN);
  });
  S.face(lens, [[0.022, 0.0225, -0.018], [-0.022, 0.0225, -0.018], [-0.022, 0.0225, 0.018], [0.022, 0.0225, 0.018]], [0, 1, 0], 'glow', key);
  hitBox(key, 'anvil-home-key-reach', 0.1, 0.07, 0.08, 0, 0.03, 0);
  own.key = key;
  // The ramp switch under its striped guard, the guard hinged at its aft edge.
  const sw = new THREE.Group();
  sw.name = 'anvil-ramp-switch';
  sw.position.set(...pedTop(...PED_AT.ramp.at));
  zone.add(sw);
  const parts = { base: bin(), yellow: bin(), red: bin(), flap: bin() };
  softCube(parts.base, 0.07, 0.012, 0.09, 0, 0.006, 0, 0.004);
  for (const x of [-0.033, 0.033]) cube(parts.yellow, 0.006, 0.03, 0.08, x, 0.027, 0);
  mesh(sw, parts.base, shared.shield, 'anvil-ramp-switch-base');
  mesh(sw, parts.yellow, shared.yellow, 'anvil-ramp-switch-cheeks');
  const toggle = new THREE.Group();
  toggle.position.set(0, 0.012, 0);
  sw.add(toggle);
  rod(parts.red, [0, 0, 0], [0, 0.03, 0], 0.005, 12);
  turned(parts.red, [0, 0.026, 0], [0, 1, 0], [[0, 0.005], [0.003, 0.009], [0.008, 0.009], [0.01, 0.007], [0.01, 0]], 16);
  mesh(toggle, parts.red, shared.red, 'anvil-ramp-switch-toggle');
  const guard = new THREE.Group();
  guard.position.set(0, 0.046, -0.045);
  sw.add(guard);
  cube(parts.flap, 0.074, 0.006, 0.092, 0, 0, 0.046);
  mesh(guard, parts.flap, shared.yellow, 'anvil-ramp-guard');
  const stripes = S.plate(0.074, 0.092, 1000, (pen, w, hh) => {
    pen.fillStyle = COLOURS.yellow;
    pen.fillRect(0, 0, w, hh);
    pen.fillStyle = '#15130F';
    for (let x = -hh; x < w + hh; x += w * 0.5) {
      pen.beginPath();
      pen.moveTo(x, hh);
      pen.lineTo(x + hh, 0);
      pen.lineTo(x + hh + w * 0.25, 0);
      pen.lineTo(x + w * 0.25, hh);
      pen.fill();
    }
    pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    pen.lineWidth = 3;
    pen.strokeRect(1, 1, w - 2, hh - 2);
  });
  S.face(stripes, [[0.037, 0.0031, 0], [-0.037, 0.0031, 0], [-0.037, 0.0031, 0.092], [0.037, 0.0031, 0.092]], [0, 1, 0], 'lit', guard);
  hitBox(sw, 'anvil-ramp-switch-reach', 0.11, 0.09, 0.13, 0, 0.04, 0);
  own.ramp = { group: sw, toggle, guard };
}

// The radio's display on the pedestal: the frequency the keypad last set.
const FREQS = ['121.50', '243.00', '251.30', '118.10', '134.75'];
function radioFace(pen, w, h, n) {
  pen.fillStyle = '#030805';
  pen.fillRect(0, 0, w, h);
  legend(pen, `COM 1  ${FREQS[n % FREQS.length]}`, w * 0.04, h / 2, w * 0.56, h * 0.62, GREEN, 'left', MONO);
  legend(pen, 'STBY 243.00', w * 0.96, h / 2, w * 0.34, h * 0.5, CYAN, 'right', MONO);
}

// A thrust lever's grip at `at`: a fist-sized head, its thumb rest toward the hand on side `s`
// (1 port, -1 starboard), red buttons on its top.
function thrustGrip(bins, at, s) {
  softCube(bins.shield, 0.05, 0.06, 0.1, ...at, 0.02, 2);
  softCube(bins.shield, 0.045, 0.03, 0.04, at[0] + s * 0.012, at[1] + 0.04, at[2] + 0.03, 0.011);
  for (const [dx, dz] of [[-0.012, -0.004], [0.012, -0.004], [0, -0.024]]) stud(bins.red, add(at, [dx, 0.028, dz]), add(at, [dx, 0.037, dz]), 0.0065, 10);
}

///////////////
// The seats, sticks and pedals
///////////////

// A bucket seat facing forward, its eye at [x, z]: rails and a base, a shell under the pan, high
// sides, a tall back leaning aft, the grey cushions, an arm each side, the belt.
function seat(bins, [x, z]) {
  const zb = z - 0.05;
  const at = (lx, ly, lz) => [x + lx, UP + ly, zb + lz];
  const [c, s] = [Math.cos(BACK_TILT), Math.sin(BACK_TILT)];
  const up = [0, c, -s];
  const fwd = [0, s, c];
  const axes = [[1, 0, 0], up, fwd];
  for (const lx of [-0.16, 0.16]) cube(bins.stringer, 0.04, 0.035, 0.72, ...at(lx, 0.018, 0), ['-v']);
  softCube(bins.panel, 0.34, 0.28, 0.36, ...at(0, 0.18, 0.02), 0.035);
  softCube(bins.panel, 0.52, 0.06, 0.52, ...at(0, 0.36, 0.1), 0.024, 2);
  cushion(bins.cushion, at(0, 0.43, 0.12), [[1, 0, 0], [0, 0, 1], [0, 1, 0]], [0.22, 0.23, 0.04], [-0.08, 0.07]);
  const base = at(0, 0.38, -0.15);
  shell(bins.panel, add(base, mul(up, 0.55)), axes, [0.26, 0.55, 0.035], 0.085, 0.032);
  cushion(bins.cushion, add(add(base, mul(up, 0.47)), mul(fwd, 0.06)), axes, [0.205, 0.4, 0.03], [-0.2, 0, 0.2], [], 0.05);
  cushion(bins.cushion, add(add(base, mul(up, 0.98)), mul(fwd, 0.065)), axes, [0.15, 0.085, 0.035], [], [], 0.045);
  // The bucket's high sides, rising toward the back; an arm each side.
  for (const side of [-1, 1]) {
    prism(bins.panel, [[zb - 0.24, UP + 0.33], [zb + 0.36, UP + 0.33], [zb + 0.36, UP + 0.5], [zb - 0.12, UP + 0.86], [zb - 0.27, UP + 0.86]], Math.min(x + side * 0.26, x + side * 0.3), Math.max(x + side * 0.26, x + side * 0.3), 0.045, 0.014);
    softCube(bins.shield, 0.06, 0.05, 0.3, ...at(side * 0.32, 0.64, 0.08), 0.021, 2);
    rod(bins.frame, at(side * 0.32, 0.4, 0.16), at(side * 0.32, 0.62, 0.16), 0.012, 5);
  }
  // The belt: its buckle lying on the pan, the lap straps, the shoulder straps down the back.
  softCube(bins.yellow, 0.05, 0.014, 0.035, ...at(0, 0.477, 0.22), 0.006);
  for (const lx of [-0.12, 0.12]) beam(bins.strap, at(lx, 0.478, 0.2), at(lx * 0.6, 0.478, -0.05), [0, 1, 0], 0.045, 0.006);
  for (const lx of [-0.09, 0.09]) {
    // Out from under the headrest, over the head of the back cushion and down it.
    const run = [[0.9, 0.066, 1], [0.835, 0.0885, 1.04], [0.42, 0.0885, 1.3]].map(([y, out, wide]) => add(add(base, mul(up, y)), add(mul(fwd, out), [lx * wide, 0, 0])));
    beam(bins.strap, run[0], run[1], fwd, 0.045, 0.005);
    beam(bins.strap, run[1], run[2], fwd, 0.045, 0.005);
  }
}

// A stick from its foot at `at`: the boot, the column curving back to the grip, the grip with its
// hat switch and trigger.
function stickInto(into, at) {
  const p = (x, y, z) => [at[0] + x, at[1] + y, at[2] + z];
  // The boot, in rubber folds narrowing to the column.
  turned(into.shield, p(0, 0, 0), p(0, 1, 0), [[0, 0.066], [0.008, 0.066], [0.014, 0.052], [0.026, 0.058], [0.038, 0.047], [0.05, 0.052], [0.062, 0.041], [0.074, 0.046], [0.088, 0.035], [0.1, 0.038], [0.114, 0.028], [0.13, 0.03], [0.142, 0.021], [0.142, 0]], 18, 1.6);
  pipe(into.tube, [p(0, 0.12, 0), p(0, 0.34, -0.01), p(0, 0.5, -0.06), p(0, 0.58, -0.1)], 0.02, 8);
  soft(into.tube, p(0, 0.65, -0.115), [[1, 0, 0], unit([0, 1, -0.25]), unit([0, 0.25, 1])], [0.03, 0.075, 0.035], 0.026, 2);
  stud(into.frame, p(0, 0.718, -0.13), p(0, 0.738, -0.13), 0.011, 14);
  stud(into.red, p(0, 0.708, -0.1), p(0, 0.722, -0.084), 0.0075, 14);
  softCube(into.frame, 0.012, 0.03, 0.014, ...p(0, 0.62, -0.08), 0.005);
}

// The pedals under the panel before a seat at x: their box, the two pedals with their treads, and
// their arms.
function pedals(bins, x) {
  const axes = [[1, 0, 0], unit([0, 1, 0.45]), unit([0, -0.45, 1])];
  softCube(bins.frame, 0.46, 0.12, 0.14, x, UP + 0.06, 5.86, 0.02);
  for (const dx of [-0.13, 0.13]) {
    const c = [x + dx, UP + 0.17, 5.74];
    soft(bins.panel, c, axes, [0.05, 0.09, 0.012], 0.01);
    for (let k = -2; k <= 2; k += 1) block(bins.frame, add(c, [0, k * 0.032, -k * 0.014 - 0.014]), axes, [0.045, 0.006, 0.004]);
    rod(bins.frame, [x + dx, UP + 0.1, 5.82], add(c, [0, -0.02, 0.02]), 0.012, 6);
  }
}

///////////////
// The side consoles and the overhead panel
///////////////

function consoles(bins, S, own, zone) {
  for (const side of [1, -1]) {
    const [x0, x1] = [side * CONSOLE.inner, side * CONSOLE.outer].sort((a, b) => a - b);
    prism(bins.panel, [[CONSOLE.aft, UP], [CONSOLE.fore, UP], [CONSOLE.fore, CONSOLE.high], [CONSOLE.aft, CONSOLE.low]], x0, x1, 0.022, 0.012);
    const face = S.plate(CONSOLE.outer - CONSOLE.inner, CONSOLE.fore - CONSOLE.aft, 420, (pen, w, h) => consoleFace(pen, w, h, side));
    const [a, b] = side > 0 ? [CONSOLE.outer, CONSOLE.inner] : [-CONSOLE.inner, -CONSOLE.outer];
    const y = (z) => conY(z) + 0.001;
    S.within(face, [[a, y(CONSOLE.aft), CONSOLE.aft], [b, y(CONSOLE.aft), CONSOLE.aft], [b, y(CONSOLE.fore), CONSOLE.fore], [a, y(CONSOLE.fore), CONSOLE.fore]], [0, 1, 0], 0.016);
    const topOf = frameOf([side * (CONSOLE.inner + CONSOLE.outer) / 2, conY(CONSOLE.aft), CONSOLE.aft], [-1, 0, 0], [0, CONSOLE.high - CONSOLE.low, CONSOLE.fore - CONSOLE.aft]);
    for (const [za, zb] of [[3.98, 4.38], [4.42, 4.6], [4.93, 5.04]]) fixings(bins.bolt, topOf, -0.18, 0.18, za - CONSOLE.aft, zb - CONSOLE.aft, 0.001, 0.011, 0.0045);
    // The radio panels' knobs aft, the nacelle toggles forward.
    for (const [dx, z] of [[0.08, 4.12], [0.2, 4.12], [0.32, 4.12], [0.08, 4.3], [0.2, 4.3]]) {
      const px = side * (CONSOLE.inner + dx);
      knob(bins, frameOf([px, conY(z), z], [-1, 0, 0], [0, 0, 1]), 0, 0, 0, 0.0165, 0.022);
    }
    for (const dx of [0.14, 0.2, 0.26, 0.32]) stud(bins.tube, [side * (CONSOLE.inner + dx), conY(4.99), 4.99], [side * (CONSOLE.inner + dx), conY(4.99) + 0.025, 5.005], 0.0045, 10);
  }
  // The pilot's thrust lever on the port console: pushed forward to lift off and held forward while
  // she flies (idle); its grip at the left hand.
  const lever = new THREE.Group();
  lever.name = 'anvil-thrust';
  lever.position.set(THRUST.x, conY(THRUST.z) - 0.01, THRUST.z);
  zone.add(lever);
  const heap = { frame: bin(), shield: bin(), red: bin() };
  softCube(heap.frame, 0.024, 0.14, 0.032, 0, 0.07, 0, 0.009);
  thrustGrip(heap, [0, 0.16, 0.03], 1);
  for (const [name, into] of Object.entries(heap)) mesh(lever, into, surfaces()[name], `anvil-thrust-${name}`);
  hitBox(lever, 'anvil-thrust-reach', 0.14, 0.14, 0.18, 0, 0.15, 0.03);
  own.thrust = lever;
}

// A side console's top, as its pilot sees it, forward up the picture: radio and lamp panels, the
// nacelle switches; on the pilot's, the thrust lever's slot and its marks.
function consoleFace(pen, w, h, side) {
  plateFace(pen, w, h);
  const span = CONSOLE.outer - CONSOLE.inner;
  const px = (dx) => (side > 0 ? 1 - dx / span : dx / span) * w;
  const py = (z) => ((CONSOLE.fore - z) / (CONSOLE.fore - CONSOLE.aft)) * h;
  for (const [za, zb, title] of [[3.98, 4.38, 'ICS   RADIO'], [4.42, 4.6, side > 0 ? 'EXT LT' : 'WIPERS'], [4.93, 5.04, 'NAC']]) {
    pen.fillStyle = '#212524';
    pen.fillRect(w * 0.04, py(zb), w * 0.92, py(za) - py(zb));
    pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.04, py(zb), w * 0.92, py(za) - py(zb));
    legend(pen, title, w / 2, py(zb) + h * 0.022, w * 0.8, h * 0.03, INK);
  }
  if (side > 0) {
    const sx = px(THRUST.x - CONSOLE.inner);
    pen.fillStyle = '#050606';
    pen.fillRect(sx - w * 0.04, py(THRUST.slot[1]), w * 0.08, py(THRUST.slot[0]) - py(THRUST.slot[1]));
    for (const [z, words] of [[THRUST.slot[1] - 0.02, 'MAX'], [THRUST.z, 'FLY'], [THRUST.slot[0] + 0.02, 'IDLE']]) {
      line(pen, [[sx - w * 0.09, py(z)], [sx - w * 0.06, py(z)]], INK, 2);
      legend(pen, words, sx - w * 0.2, py(z), w * 0.16, h * 0.028, INK);
    }
    legend(pen, 'THRUST', px(0.3), py(THRUST.z), w * 0.36, h * 0.034, INK);
  } else {
    readout(pen, w * 0.15, py(4.85), w * 0.7, h * 0.05, 'IFF 4000');
    legend(pen, 'CABIN PRESS', w / 2, py(4.72), w * 0.7, h * 0.03, INK);
  }
}

function overhead(bins, S, own, zone) {
  prism(bins.panel, [[OH.aft - 0.04, OH.roof], [OH.aft + 0.06, OH.low + 0.02], [OH.faceFore, OH.low], [OH.fore, OH.roof - 0.1], [OH.fore, OH.roof]], -OH.half, OH.half, 0.012, 0.008);
  // The underside climbs a little aft of the face, so the face hangs just clear of it.
  const y = OH.low - 0.001;
  S.face(S.plate(OH.half * 2, OH.faceFore - OH.faceAft, 520, overheadFace), [[OH.half - 0.01, y, OH.faceFore], [-OH.half + 0.01, y, OH.faceFore], [-OH.half + 0.01, y, OH.faceAft], [OH.half - 0.01, y, OH.faceAft]], [0, -1, 0]);
  for (const z of OH_ROWS) for (const x of OH_COLS) toggleAt(bins.frame, bins.tube, [x, OH.low, z], [x, OH.low - 0.028, z + 0.006]);
  for (const x of [-OH.half + 0.026, OH.half - 0.026]) for (const z of [OH.faceAft + 0.012, 4.29, 4.43, 4.57]) stud(bins.bolt, [x, y, z], [x, y - 0.003, z], 0.0055, 12);
  for (const x of [-0.08, 0.08]) {
    const z = (OH_FIRE[0] + OH_FIRE[1]) / 2;
    rod(bins.red, [x, OH.low, z], [x, OH.low - 0.035, z], 0.006, 12);
    softCube(bins.red, 0.06, 0.016, 0.022, x, OH.low - 0.04, z, 0.0075);
  }
  // The dome lamp's lens in the lamp bay aft of the face.
  // In a turned well, under a guard of bent rod.
  turned(bins.bulb, [0, OH.low + 0.012, 4.04], [0, 0, 4.04], [[0, 0.04], [0.008, 0.04], [0.013, 0.034], [0.017, 0.02], [0.018, 0]], 32);
  turned(bins.shade, [0, OH.low + 0.016, 4.04], [0, 0, 4.04], [[0, 0.082], [0.018, 0.082], [0.024, 0.077], [0.024, 0.069], [0.02, 0.064], [0.004, 0.042]], 32);
  for (const [x, z] of [[1, 0], [0.5, 0.866], [-0.5, 0.866]]) {
    const at = (r, y) => [x * r, OH.low - y, 4.04 + z * r];
    rod(bins.tube, at(-0.074, 0.0085), at(0.074, 0.0085), 0.0026, 8);
  }
  // The row of lighting switches the overhead control throws, all on one hinge line.
  const group = new THREE.Group();
  group.name = 'anvil-overhead';
  zone.add(group);
  const row = new THREE.Group();
  row.position.set(0, OH.low, OH_THROW.z);
  group.add(row);
  const heap = { frame: bin(), red: bin() };
  for (const x of OH_THROW.xs) {
    rod(heap.frame, [x, 0, 0], [x, -0.03, 0], 0.005, 12);
    turned(heap.red, [x, -0.026, 0], [x, -1, 0], [[0, 0.005], [0.002, 0.008], [0.009, 0.008], [0.012, 0.0055], [0.012, 0]], 12);
  }
  for (const [name, into] of Object.entries(heap)) mesh(row, into, surfaces()[name], `anvil-overhead-${name}`);
  row.rotation.x = 0.45;
  hitBox(group, 'anvil-overhead-reach', OH.half * 2, 0.1, OH.faceFore - OH.aft, 0, OH.low - 0.02, (OH.aft + OH.faceFore) / 2);
  own.overhead = row;
}

// A toggle switch from its nut on the panel to its rounded end.
function toggleAt(nut, bat, a, b) {
  const way = unit(sub(b, a));
  stud(nut, a, add(a, mul(way, 0.006)), 0.0095, 6);
  turned(bat, a, b, [[0.004, 0.0034], [0.025, 0.005], [0.03, 0.0036], [0.031, 0]], 10);
}

// The overhead panel's face, seen looking up from the seats with the head tipped back, aft up the
// picture and port to the left: the lighting
// switches the overhead control throws, a panel for each system with its switches' places and
// legends, the fire handles' panel in black and yellow.
function overheadFace(pen, w, h) {
  plateFace(pen, w, h, '#262A29');
  const px = (x) => ((OH.half - x) / (OH.half * 2)) * w;
  const py = (z) => ((z - OH.faceAft) / (OH.faceFore - OH.faceAft)) * h;
  const metre = h / (OH.faceFore - OH.faceAft);
  legend(pen, 'CABIN LIGHTING', w / 2, py(OH_THROW.z + 0.05), w * 0.7, metre * 0.028, AMBER);
  for (const x of OH_THROW.xs) disc(pen, px(x), py(OH_THROW.z), metre * 0.01, '#111312');
  legend(pen, 'DAY', px(0.255), py(OH_THROW.z + 0.018), w * 0.08, metre * 0.016, INK);
  legend(pen, 'NIGHT', px(0.255), py(OH_THROW.z - 0.018), w * 0.08, metre * 0.016, INK);
  [['ELEC', 'FUEL'], ['NAC', 'ANTI ICE'], ['ENG START', 'APU']].forEach(([left, right], r) => {
    const z = OH_ROWS[r];
    const [top, bottom] = [py(z + 0.062), py(z - 0.062)];
    pen.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.03, top, w * 0.94, bottom - top);
    line(pen, [[w / 2, top], [w / 2, bottom]], 'rgba(0, 0, 0, 0.6)', 2);
    legend(pen, left, px(0.14), py(z + 0.04), w * 0.4, metre * 0.022, INK);
    legend(pen, right, px(-0.14), py(z + 0.04), w * 0.4, metre * 0.022, INK);
    for (const x of OH_COLS) {
      disc(pen, px(x), py(z), metre * 0.011, '#121413');
      legend(pen, 'ON', px(x), py(z - 0.028), w * 0.06, metre * 0.014, DIM);
    }
  });
  const [f0, f1] = [py(OH_FIRE[0]), py(OH_FIRE[1])];
  pen.fillStyle = COLOURS.yellow;
  pen.fillRect(w * 0.12, f0, w * 0.76, f1 - f0);
  pen.fillStyle = '#15130F';
  for (let x = w * 0.12; x < w * 0.88; x += (f1 - f0) * 1.2) {
    pen.beginPath();
    pen.moveTo(x, f1);
    pen.lineTo(x + (f1 - f0) * 0.6, f0);
    pen.lineTo(x + (f1 - f0) * 0.9, f0);
    pen.lineTo(x + (f1 - f0) * 0.3, f1);
    pen.fill();
  }
  pen.fillStyle = '#15130F';
  pen.fillRect(w * 0.38, f0 + (f1 - f0) * 0.2, w * 0.24, (f1 - f0) * 0.6);
  legend(pen, 'FIRE', w / 2, (f0 + f1) / 2, w * 0.2, (f1 - f0) * 0.5, COLOURS.yellow);
}

///////////////
// The bulkhead's side, the streamer and the lamps
///////////////

// A grab handle on a wall at `z`, upright from y0 to y1 and `out` from it: one tube, bent back to the wall at
// either end into the socket bolted there.
function grab(bins, x, y0, y1, z, out) {
  const [r, bend] = [0.014, 0.035];
  const path = [{ at: [y0, 0.008], way: 0 }];
  for (const [y, from] of [[y0 + bend, 0], [y1 - bend, 1]]) {
    for (let k = 0; k <= 6; k += 1) {
      const way = (from + k / 6) * (PI / 2);
      path.push({ at: [y - bend * Math.cos(way), out - bend + bend * Math.sin(way)], way });
    }
  }
  path.push({ at: [y1, 0.008], way: PI });
  // `way` turns from straight out of the wall, through up, to straight back in.
  const rings = path.map(({ at, way }) => Array.from({ length: 17 }, (_, k) => {
    const [c, s] = [Math.cos((k / 16) * TAU), Math.sin((k / 16) * TAU)];
    const n = [c, -s * Math.cos(way), s * Math.sin(way)];
    return { at: [x + n[0] * r, at[0] + n[1] * r, z + at[1] + n[2] * r], n };
  }));
  for (let i = 1; i < rings.length; i += 1) {
    for (let k = 0; k < 16; k += 1) {
      const four = [rings[i - 1][k], rings[i][k], rings[i][k + 1], rings[i - 1][k + 1]];
      quad(bins.yellow, four.map((p) => p.at), add(four[0].n, four[2].n), undefined, four.map((p) => p.n));
    }
  }
  for (const y of [y0, y1]) turned(bins.frame, [x, y, z - 0.004], [x, y, 9], [[0, 0.028], [0.007, 0.028], [0.01, 0.025], [0.012, 0.0205], [0.022, 0.0185], [0.025, 0.0165], [0.0255, 0.013]], 18, 0.9);
}

function bulkheadKit(bins, S) {
  const z = BULKHEAD + 0.02;
  // The hatch's frame on this side, and a grab handle beside each post.
  for (const s of [-1, 1]) {
    cube(bins.frame, 0.06, HATCH.top - UP, 0.06, s * (HATCH.half + 0.03), (UP + HATCH.top) / 2, z + 0.03);
    grab(bins, s * (HATCH.half + 0.1), UP + 0.95, UP + 1.45, z, 0.07);
  }
  cube(bins.frame, HATCH.half * 2 + 0.12, 0.06, 0.06, 0, HATCH.top + 0.03, z + 0.03);
  // The code over the hatch.
  const code = S.plate(0.5, 0.12, 500, (pen, w, h) => {
    plateFace(pen, w, h, '#30353A');
    legend(pen, 'AV-04', w / 2, h / 2, w * 0.7, h * 0.7, INK);
  });
  S.face(code, [[-0.25, HATCH.top + 0.08, z + 0.001], [0.25, HATCH.top + 0.08, z + 0.001], [0.25, HATCH.top + 0.2, z + 0.001], [-0.25, HATCH.top + 0.2, z + 0.001]], [0, 0, 1]);
  // Breaker panels either side of the hatch, their breakers standing out in rows.
  const wide = 0.56;
  const breakers = S.plate(wide, 0.5, 420, breakerFace);
  for (const s of [-1, 1]) {
    const [xa, xb] = [s * 0.66, s * (0.66 + wide)].sort((a, b) => a - b);
    softCube(bins.panel, wide, 0.5, 0.03, (xa + xb) / 2, UP + 1.05, z + 0.005, 0.009);
    S.within(breakers, [[xa, UP + 0.8, z + 0.021], [xb, UP + 0.8, z + 0.021], [xb, UP + 1.3, z + 0.021], [xa, UP + 1.3, z + 0.021]], [0, 0, 1], 0.009);
    fixings(bins.bolt, frameOf([xa, UP + 0.8, z], [1, 0, 0], [0, 1, 0]), 0, wide, 0, 0.5, 0.021, 0.022, 0.006);
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const [x, y] = [xa + wide * (0.1 + c * 0.13), UP + 0.8 + 0.5 * (0.16 + r * 0.16)];
        turned(bins.shield, [x, y, z + 0.02], [x, y, 9], [[0, 0.007], [0.0095, 0.009], [0.016, 0.009], [0.018, 0.007], [0.018, 0]], 9);
      }
    }
  }
  // The extinguisher in its bracket in the starboard corner, an oxygen bottle in the port one, both
  // outboard of where the feet go.
  turned(bins.red, [-1.45, UP + 0.12, z + 0.09], [-1.45, 9, z + 0.09], [[0, 0], [0, 0.046], [0.012, 0.055], [0.34, 0.055], [0.37, 0.048], [0.39, 0.034], [0.4, 0.022], [0.4, 0]], 28, 0.9);
  rod(bins.shield, [-1.45, UP + 0.52, z + 0.09], [-1.45, UP + 0.6, z + 0.09], 0.022, 8);
  cube(bins.shield, 0.1, 0.02, 0.025, -1.42, UP + 0.6, z + 0.09);
  for (const y of [UP + 0.2, UP + 0.42]) cube(bins.frame, 0.13, 0.025, 0.12, -1.45, y, z + 0.08);
  turned(bins.locker, [1.45, UP + 0.05, z + 0.2], [1.45, 9, z + 0.2], [[0, 0], [0, 0.06], [0.018, 0.075], [0.56, 0.075], [0.6, 0.066], [0.63, 0.045], [0.65, 0.025], [0.65, 0]], 28, 0.9);
  for (const y of [UP + 0.2, UP + 0.55]) cube(bins.frame, 0.17, 0.025, 0.2, 1.45, y, z + 0.17);
}

// A breaker panel: rows of breakers, each a ring round its place, and the circuits' names.
const CIRCUITS = ['NAV', 'COMM', 'IFF', 'MFD', 'LT', 'FUEL', 'HYD'];
function breakerFace(pen, w, h) {
  plateFace(pen, w, h, '#2A2E2D');
  for (let r = 0; r < 5; r += 1) {
    for (let c = 0; c < 7; c += 1) {
      const [x, y] = [w * (0.1 + c * 0.13), h * (1 - (0.16 + r * 0.16))];
      disc(pen, x, y, w * 0.025, '#C9CCC4');
      disc(pen, x, y, w * 0.017, '#151716');
      legend(pen, `${CIRCUITS[c]} ${r + 1}`, x, y - h * 0.065, w * 0.12, h * 0.03, INK);
    }
  }
}

// The REMOVE BEFORE FLIGHT streamer hung from the window frame at the pilot's left hand, the words
// on both its faces running down it.
function streamer(bins, S) {
  const side = paneOf('side-port');
  const hook = add(side.points[2], add(mul(side.n, 0.07), [0, -0.02, 0.03]));
  const toward = unit([-1, 0, -0.6]);
  const right = unit(cross(toward, [0, 1, 0]));
  const [wide, long] = [0.05, 0.3];
  const region = S.plate(long, wide, 900, (pen, w, h) => {
    pen.fillStyle = '#C21E1E';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(0, 0, 0, 0.2)';
    pen.fillRect(0, h * 0.86, w, h * 0.14);
    legend(pen, 'REMOVE BEFORE FLIGHT', w * 0.5, h * 0.48, w * 0.88, h * 0.62, '#FFFFFF');
  });
  const at = (a, b) => add(hook, add(mul(right, a), [0, -b, 0]));
  S.face(region, [at(-wide / 2, long), at(-wide / 2, 0.02), at(wide / 2, 0.02), at(wide / 2, long)], toward);
  S.face(region, [at(wide / 2, long), at(wide / 2, 0.02), at(-wide / 2, 0.02), at(-wide / 2, long)], mul(toward, -1));
  cube(bins.frame, 0.03, 0.025, 0.03, ...add(hook, [0, -0.005, 0]));
}

// The deck's three lamps: the dome lamp in the overhead panel, the panel's back-light, the map lamp
// on its arm off the upper wall over the pilot's left shoulder. Returns the lights by name.
function lamps(bins, zone) {
  const [dome, back, map] = L.deckLamps;
  const lights = {
    dome: new THREE.PointLight(LAMPS.deck, 2.2, 5.5, 1.5),
    panel: new THREE.PointLight(LAMPS.panel, 2.1, 3.0, 1.4),
    map: new THREE.PointLight('#FFF0D8', 1.0, 3.2, 1.6),
  };
  lights.dome.position.set(...dome);
  lights.panel.position.set(...back);
  lights.map.position.set(...map);
  for (const light of Object.values(lights)) zone.add(light);
  const root = [1.32, 3.27, map[2]];
  const head = [map[0] + 0.2, map[1] + 0.27, map[2] + 0.02];
  pipe(bins.frame, [root, [1.2, 3.25, map[2] + 0.01], head], 0.011, 6);
  const aim = add(head, [-0.05, -0.06, 0.03]);
  turned(bins.shade, head, aim, [[-0.012, 0], [-0.012, 0.012], [-0.004, 0.022], [0.016, 0.028], [0.083, 0.031], [0.085, 0.029], [0.083, 0.027], [0.066, 0.026]], 24);
  turned(bins.bulb, head, aim, [[0.066, 0.026], [0.074, 0.018], [0.077, 0]], 24, 1.2);
  cube(bins.frame, 0.06, 0.06, 0.04, ...root);
  return lights;
}

///////////////
// Building the deck
///////////////

export function build({ zones }) {
  const zone = zones.deck;
  const shared = surfaces();
  const S = sheet();
  const own = { shown: '', night: false, nudge: 0 };
  const bins = Object.fromEntries(['deckWall', 'panel', 'shield', 'frame', 'cushion', 'bulb', 'shade', 'red', 'yellow', 'stringer', 'strap', 'locker', 'hazard', 'tube', 'seal', 'key', 'hood', 'knob'].map((name) => [name, bin()]));
  bins.bolt = bins.shield;
  const ground = bin();
  lining(bins.deckWall);
  straps(bins.deckWall);
  bulkhead(bins.deckWall);
  floor(ground);
  coaming(bins.hood);
  hazardEdge(bins.hazard, [-HATCH.half, BULKHEAD + 0.09], [HATCH.half, BULKHEAD + 0.09], UP + 0.002, 0.12);
  own.panes = glazing(zone);
  frames(bins, S);
  panel(bins, S, own, zone);
  pedestal(bins, S, own, zone);
  consoles(bins, S, own, zone);
  overhead(bins, S, own, zone);
  bulkheadKit(bins, S);
  streamer(bins, S);
  own.lights = lamps(bins, zone);
  own.fill = fill(zone, 0.62, '#C9CEC8', '#2A2D2B');
  for (const s of SEATS) {
    seat(bins, s.at);
    pedals(bins, s.at[0]);
  }
  // The co-pilot's stick, fixed; the pilot's on its own pivot (deck-stick).
  stickInto(bins, [COPILOT.eye[0], UP, 5.08]);
  const stick = new THREE.Group();
  stick.name = 'anvil-stick';
  stick.position.set(HELM.eye[0], UP, 5.08);
  zone.add(stick);
  const grip = { shield: bin(), frame: bin(), red: bin(), tube: bin() };
  stickInto(grip, [0, 0, 0]);
  for (const [name, into] of Object.entries(grip)) mesh(stick, into, shared[name], `anvil-stick-${name}`);
  hitBox(stick, 'anvil-stick-reach', 0.12, 0.2, 0.14, 0, 0.64, -0.1);
  own.stick = stick;
  // The seats' reach, to sit in: the pan and the back, not the space over the pan the eye looks
  // down through at the stick.
  for (const s of SEATS) {
    const group = new THREE.Group();
    group.name = s.part;
    group.position.set(s.at[0], UP + 0.5, s.at[1] - 0.1);
    zone.add(group);
    hitBox(group, `${s.part}-pan`, 0.56, 0.5, 0.56, 0, -0.2, 0.08);
    hitBox(group, `${s.part}-back`, 0.56, 0.95, 0.14, 0, 0.42, -0.2);
  }
  const surface = { ...shared, ...deckSurfaces(), key: shared.shade };
  mesh(zone, ground, surface.floor, 'anvil-deck-floor');
  for (const [name, heap] of Object.entries(bins)) if (name !== 'bolt') mesh(zone, heap, surface[name], `anvil-deck-${name}`);
  S.finish(zone);
  return own;
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'deck-pilot',
    part: 'anvil-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: take the helm",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: HELM.stand },
  },
  {
    id: 'deck-copilot',
    part: 'anvil-copilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Co-pilot's seat: sit",
    seat: { eye: COPILOT.eye, look: COPILOT.look, stand: COPILOT.stand },
  },
  {
    id: 'deck-takeoff',
    part: 'anvil-thrust',
    kind: 'lever',
    act: 'depart',
    label: 'Thrust lever: lift off',
    seconds: 0.6,
    move: (p, own) => {
      if (own) own.nudge = Math.sin(PI * p);
    },
  },
  {
    id: 'deck-home',
    part: 'anvil-home-key',
    kind: 'button',
    act: 'home',
    label: 'Nav key: take her home',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.key) own.key.position.y = pedY(PED_AT.home.at[1]) + 0.001 - 0.008 * Math.sin(PI * p);
    },
  },
  {
    id: 'deck-sessions',
    part: 'anvil-centre-display',
    kind: 'screen',
    act: 'sessions',
    label: 'Centre display: every session',
    seconds: 0.3,
  },
  {
    id: 'deck-overhead',
    part: 'anvil-overhead',
    kind: 'switch',
    label: 'Overhead panel: cabin lighting, day or night',
    tip: (own) => (own?.night ? 'Overhead panel: night lighting (click for day)' : 'Overhead panel: day lighting (click for night)'),
    seconds: 0.4,
    move: (p, own, state) => {
      if (!own?.overhead) return;
      own.night = !!state?.on;
      const [from, to] = own.night ? [0.45, -0.45] : [-0.45, 0.45];
      own.overhead.rotation.x = lerp(from, to, ease(p));
    },
  },
  {
    id: 'deck-pedestal',
    part: 'anvil-pedestal',
    kind: 'button',
    label: 'Pedestal keypad: tune the radio',
    tip: (own) => `Pedestal keypad: the radio on ${FREQS[(own?.radio?.shown ?? 0) % FREQS.length]}`,
    seconds: 0.3,
    move: (p, own, state) => {
      const radio = own?.radio;
      const count = state?.count ?? 0;
      if (!radio || p < 0.5 || radio.shown === count) return;
      radio.shown = count;
      const { image } = radio.texture;
      radioFace(image.getContext('2d'), image.width, image.height, count);
      radio.texture.needsUpdate = true;
    },
  },
  {
    id: 'deck-rampswitch',
    part: 'anvil-ramp-switch',
    kind: 'switch',
    // No act: the doors swing shut again behind an owner further than 7 m from the doorway
    // (cabin.js), so the flight deck's switch only lifts its guard; the ramp is worked at the crew
    // chief's lever aft.
    label: "Ramp switch, under its guard: lift the guard (the crew chief's lever works the ramp)",
    seconds: 1.2,
    move: (p, own) => {
      if (own?.ramp) own.ramp.guard.rotation.x = -1.9 * (p < 0.3 ? ease(p / 0.3) : p > 0.7 ? 1 - ease((p - 0.7) / 0.3) : 1);
    },
  },
  {
    id: 'deck-stick',
    part: 'anvil-stick',
    kind: 'lever',
    label: 'Stick: the flight controls',
    seconds: 1.0,
    move: (p, own) => {
      if (!own?.stick) return;
      own.stick.rotation.x = 0.16 * Math.sin(TAU * p);
      own.stick.rotation.z = 0.12 * Math.sin(TAU * p * 2);
    },
  },
];

///////////////
// Every frame aboard
///////////////

const DOME = new THREE.Color(LAMPS.deck);
const BURN = new THREE.Color(LAMPS.burn);
const CAUTION_OFF = new THREE.Color('#4A3626');
const CAUTION_ON = new THREE.Color('#FFFFFF');

// The centre display redrawn when the sessions change; the master caution lamps blinking while a
// session waits on the owner; the thrust lever forward while she flies, the ramp switch thrown
// while the ramp is open; the dome lamp dimmed for night and warmed by the boost; the fill on only
// while the owner is on the deck.
export function idle(t, own, drive = {}) {
  if (!own?.texture) return;
  gate({ deck: own.fill }, drive);
  const key = sessionKey(drive);
  if (key !== own.shown) {
    own.shown = key;
    const { image } = own.texture;
    sessionList(image.getContext('2d'), image.width, image.height, drive);
    own.texture.needsUpdate = true;
  }
  own.caution.color.copy(blink(t, drive.cloister) ? CAUTION_ON : CAUTION_OFF);
  const flying = drive.phase && drive.phase !== 'docked' ? clamp(drive.flight ?? 1) : 0;
  own.thrust.rotation.x = 0.5 * Math.max(flying, 0.6 * (own.nudge ?? 0));
  own.ramp.toggle.rotation.x = lerp(-0.5, 0.5, ease(drive.ajar ?? 0));
  own.lights.dome.color.copy(DOME).lerp(BURN, drive.phase === 'jump' ? 0.6 : 0);
  own.lights.dome.intensity = own.night ? 0.25 : 2.2;
  own.lights.map.intensity = own.night ? 0.35 : 1.0;
}

// Nothing is hung round the hull while boarding: the flight deck is seen through the hull's glass.
export function cockpit() {
  return {};
}