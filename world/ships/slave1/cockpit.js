// Slave I's oval cockpit (frames 16, 26–28 and 30–35). The two stations and their eye points ride
// the same trunnion from the reclined berth pose to upright flight. The fixed deck, ladder and
// wraparound canopy keep the route in and the sightline out open throughout the swing.
import { THREE, std, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { relief, wear } from '../../../storyboard/shipkit.js';
import { AREAS as ALL_AREAS, DOORWAYS as ALL_DOORWAYS, DECK, LAYOUT, HELM, SECOND, LADDER, pitchOf } from './plan.js';
import { LAMP, FACE, lit, hash, surfaces, barReadout, bin, quad, block, cube, bar, lampRow, mesh, unit } from './kit.js';
import { reading, readout } from '../../hyperdrive.js';

export const AREAS = ALL_AREAS.cockpit;
export const DOORWAYS = ALL_DOORWAYS.cockpit;

export const STATION_PIVOT = [0, DECK + 1.04, 4.43];
const RECLINE = -1.19;
export const stationPitch = (swing) => RECLINE * (1 - pitchOf(swing));

function stationPoint([x, y, z], pitch = RECLINE) {
  const [, pivotY, pivotZ] = STATION_PIVOT;
  const c = Math.cos(pitch);
  const s = Math.sin(pitch);
  return [x, pivotY + (y - pivotY) * c - (z - pivotZ) * s, pivotZ + (y - pivotY) * s + (z - pivotZ) * c];
}

const seatLayout = { 'cockpit-seat': HELM, 'cockpit-rear': SECOND };

function seatAt(id, pitch) {
  const { eye, look, stand } = seatLayout[id];
  const at = stationPoint(eye, pitch);
  const ahead = new THREE.Vector3(...stationPoint(look, pitch)).sub(new THREE.Vector3(...at));
  ahead.applyAxisAngle(new THREE.Vector3(1, 0, 0), -pitch * 0.23);
  return { eye: at, look: ahead.add(new THREE.Vector3(...at)).toArray(), stand, helm: id === 'cockpit-seat' };
}

// The cabin keeps each occupied seat object while its station moves.
const makeSeats = () => Object.fromEntries(Object.keys(seatLayout).map((id) => [id, seatAt(id, RECLINE)]));

const TAU = Math.PI * 2;

///////////////
// Measurements
///////////////

// The pod's section, the same all along it: a superellipse POD.half across, its middle MID over the
// deck's level, rising UP to the roof and running DOWN below the deck, which cuts it.
const POD = {
  z: LAYOUT.pod.z,                                  // its aft wall and the arch's wall
  half: LAYOUT.pod.half,
  mid: 5.6,
  up: LAYOUT.pod.roof - 5.6,
  down: 2.0,
  power: 2.3,
};
const ARCH = { ...LAYOUT.arch, mid: (LAYOUT.arch.sill + LAYOUT.arch.top) / 2, tall: (LAYOUT.arch.top - LAYOUT.arch.sill) / 2, deep: 0.14 };
const CROWN = { from: 4.08, to: LAYOUT.arch.z, span: [16, 44] };
const RIBS = [3.08, 3.57, 4.08, 4.82, 5.5];
const CONSOLE = { kick: LAYOUT.console.z[0], ledge: 5.31, foot: DECK + 0.32, lip: DECK + 0.46, sill: ARCH.sill };
const FACE_PLATE = {
  r: 0.49,
  rect: 0.12,
  tilt: 0.40,
  at: [LAYOUT.pilot[0] + 0.05, CONSOLE.lip, CONSOLE.ledge],
};
const DISPLAY = { x: LAYOUT.display.x + 0.09, z: 4.84, y: [5.14, 6.08], wide: 0.31, turn: 0.25 };
const PORT = { ...LAYOUT.porthole };
const HATCH = { x: [LAYOUT.ladder.hatch.at[0] - LAYOUT.ladder.hatch.half[0], 1.06], z: [LAYOUT.ladder.hatch.at[1] - LAYOUT.ladder.hatch.half[1], LAYOUT.ladder.hatch.at[1] + LAYOUT.ladder.hatch.half[1]] };

// The pod's wall: its half-width at height y, and the point and inward normal round its section at
// angle a (0 to port at mid height, PI / 2 the roof), `inset` in from the lining.
function halfAt(y) {
  const k = Math.min(1, Math.abs(y - POD.mid) / (y >= POD.mid ? POD.up : POD.down));
  return POD.half * (1 - k ** POD.power) ** (1 / POD.power);
}
function rim(a, inset = 0) {
  const e = 2 / POD.power;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const x = POD.half * Math.sign(c) * Math.abs(c) ** e;
  const h = s >= 0 ? POD.up : POD.down;
  const y = POD.mid + h * Math.sign(s) * Math.abs(s) ** e;
  // The normal of a superellipse, from its gradient, turned inward.
  const gx = (Math.sign(x) * Math.abs(x / POD.half) ** (POD.power - 1)) / POD.half;
  const gy = (Math.sign(y - POD.mid) * Math.abs((y - POD.mid) / h) ** (POD.power - 1)) / h;
  const n = unit([-gx, -gy, 0]);
  return { x: x + n[0] * inset, y: y + n[1] * inset, n };
}
// The angle round the section at which the wall meets the deck to port (and PI less it to
// starboard), and the angles from the deck to starboard, over the roof, to the deck to port.
const FLOOR_A = -Math.asin(((POD.mid - DECK) / POD.down) ** (POD.power / 2));
const SIDES = 60;                                   // segments round the section, deck to deck
const around = (k) => Math.PI - FLOOR_A + ((2 * FLOOR_A - Math.PI) * k) / SIDES;

// The arch's outline, round from the middle of its sill: squarer below its middle, elliptic above;
// `grow` out from it.
function archAt(k, grow = 0) {
  const a = -Math.PI / 2 + k * TAU;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const e = s < 0 ? 2 / 3 : 1;
  return [(ARCH.half + grow) * Math.sign(c) * Math.abs(c) ** e, ARCH.mid + (ARCH.tall + grow) * Math.sign(s) * Math.abs(s) ** e];
}
const ARCH_STEPS = 80;

///////////////
// Building helpers
///////////////

// A frame of reference at `at`, turned rx about x then ry about y: `p` takes a point from it to the
// room, `v` a direction, `axes` its three axes in the room.
function frameOf(at, rx = 0, ry = 0) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(...at);
  const r = new THREE.Matrix4().extractRotation(m);
  const v = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(r).toArray();
  return {
    p: (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(m).toArray(),
    v,
    axes: [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)],
    quaternion: new THREE.Quaternion().setFromRotationMatrix(r),
  };
}

// One triangle, turned to face `facing`.
function tri(into, a, b, c, facing, uvs = [[0, 0], [1, 0], [0, 1]], normals = null) {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const n = unit([e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]);
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  const corners = [a, b, c];
  for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals?.[k] ?? (flip ? n.map((v) => -v) : n)));
    into.uv.push(...uvs[k]);
  }
}

// A flat piece with holes: its outline and holes in its own plane's [u, v], put in the room by
// `place(u, v)`, facing `facing`, its uvs from `uvOf(u, v)`.
function flat(into, outline, holes, place, facing, uvOf = (u, v) => [u, v]) {
  const contour = outline.map(([u, v]) => new THREE.Vector2(u, v));
  const cut = holes.map((hole) => hole.map(([u, v]) => new THREE.Vector2(u, v)));
  const all = [...contour, ...cut.flat()];
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, cut)) {
    const [a, b, c] = [all[i], all[j], all[k]];
    tri(into, place(a.x, a.y), place(b.x, b.y), place(c.x, c.y), facing, [uvOf(a.x, a.y), uvOf(b.x, b.y), uvOf(c.x, c.y)]);
  }
}

// A flat ring about `c` in the plane of axes u and v, facing n: r0 out to r1.
function ring(into, c, [u, v, n], r0, r1, steps = 24) {
  const at = (r, t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * u[d] + Math.sin(t) * v[d]));
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / steps) * TAU);
    quad(into, [at(r0, a), at(r1, a), at(r1, b), at(r0, b)], n);
  }
}
// A disc about `c` in the plane of axes u and v, facing n.
function disc(into, c, [u, v, n], r, steps = 24) {
  const at = (t) => [0, 1, 2].map((d) => c[d] + r * (Math.cos(t) * u[d] + Math.sin(t) * v[d]));
  for (let k = 0; k < steps; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / steps) * TAU);
    tri(into, c, at(a), at(b), n, [[0.5, 0.5], [0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a)], [0.5 + 0.5 * Math.cos(b), 0.5 + 0.5 * Math.sin(b)]]);
  }
}
// A short round drum standing `deep` out from `c` along n: its side, and its face if `front`.
function drum(into, c, axes, r, deep, steps = 20, front = true) {
  const end = [0, 1, 2].map((d) => c[d] + axes[2][d] * deep);
  bar(into, c, end, r, steps);
  if (front) disc(into, end, axes, r, steps);
}
// A dome on `c` in the plane of axes u and v, rising `rise` along n: a knob's cap, a rivet.
function dome(into, c, [u, v, n], r, rise, asked = 10, least = 3) {
  const [steps, rows] = [Math.max(asked, 12), Math.max(least, 2)];
  const at = (t, k) => {
    const phi = (k / rows) * (Math.PI / 2);
    return [0, 1, 2].map((d) => c[d] + r * Math.cos(phi) * (Math.cos(t) * u[d] + Math.sin(t) * v[d]) + rise * Math.sin(phi) * n[d]);
  };
  const normal = (t, k) => {
    const phi = (k / rows) * (Math.PI / 2);
    return unit([0, 1, 2].map((d) => (Math.cos(phi) * (Math.cos(t) * u[d] + Math.sin(t) * v[d])) / r + (Math.sin(phi) * n[d]) / rise));
  };
  for (let k = 0; k < rows; k += 1) {
    for (let i = 0; i < steps; i += 1) {
      const [a, b] = [i, i + 1].map((j) => (j / steps) * TAU);
      const facing = normal((a + b) / 2, k + 0.5);
      const lower = [normal(a, k), normal(b, k)];
      if (k + 1 === rows) {
        tri(into, at(a, k), at(b, k), at(b, k + 1), facing, undefined, [...lower, n]);
      } else {
        quad(into, [at(a, k), at(b, k), at(b, k + 1), at(a, k + 1)], facing, undefined,
          [...lower, normal(b, k + 1), normal(a, k + 1)]);
      }
    }
  }
}
// A line through `points` with each corner turned as a curve from `reach` before it to `reach` past it.
function bent(points, reach, steps = 3) {
  const off = (a, b, k) => a.map((v, d) => v + (b[d] - v) * k);
  const far = (a, b) => Math.hypot(...a.map((v, d) => b[d] - v));
  const line = [points[0]];
  for (let i = 1; i < points.length - 1; i += 1) {
    const [a, b, c] = points.slice(i - 1, i + 2);
    const most = Math.min(reach, far(a, b) * 0.45, far(b, c) * 0.45);
    const [p, q] = [off(b, a, most / far(a, b)), off(b, c, most / far(b, c))];
    for (let k = 0; k <= steps; k += 1) line.push(off(off(p, b, k / steps), off(b, q, k / steps), k / steps));
  }
  line.push(points.at(-1));
  return line;
}
// A moulding: `profile` run through `count` steps, `at(k, [out, up])` its point at step k. Where
// the profile rises it faces out, and where it runs inward it faces up. `into` is where it goes, or a choice by the profile's middle there.
function moulding(into, count, at, profile) {
  for (let i = 1; i < profile.length; i += 1) {
    const [p, q] = [profile[i - 1], profile[i]];
    const mid = p.map((v, d) => (v + q[d]) / 2);
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]) * 1e3;
    const over = [mid[0] + (q[1] - p[1]) / long, mid[1] - (q[0] - p[0]) / long];
    const made = typeof into === 'function' ? into(mid) : into;
    for (let k = 0; k < count; k += 1) {
      const [from, to] = [at(k, mid), at(k, over)];
      quad(made, [at(k, p), at(k + 1, p), at(k + 1, q), at(k, q)], from.map((v, d) => to[d] - v));
    }
  }
}
// The same turned round the axis at `c`, the profile as [radius, height].
function lathe(into, c, [u, v, n], profile, steps = 28) {
  moulding(into, steps, (k, [r, h]) => {
    const t = (k / steps) * TAU;
    return c.map((x, d) => x + r * (Math.cos(t) * u[d] + Math.sin(t) * v[d]) + h * n[d]);
  }, profile);
}

// A round bar bent along a list of points: each bend is a curve, its skin runs on round it, and its
// ends are closed.
function tube(into, points, r, sides = 6) {
  const path = bent(points, r * 2.5, 4);
  const round = Math.max(sides, 14);
  const ways = path.map((p, i) => unit([0, 1, 2].map((d) => (path[i + 1] ?? p)[d] - (path[i - 1] ?? p)[d])));
  let side = unit(new THREE.Vector3(...ways[0]).cross(new THREE.Vector3(...(Math.abs(ways[0][1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))).toArray());
  const rings = path.map((p, i) => {
    const way = ways[i];
    const lean = way[0] * side[0] + way[1] * side[1] + way[2] * side[2];
    side = unit(side.map((v, d) => v - way[d] * lean));
    const up = new THREE.Vector3(...way).cross(new THREE.Vector3(...side)).toArray();
    return Array.from({ length: round + 1 }, (_, k) => {
      const t = (k / round) * TAU;
      const n = side.map((v, d) => v * Math.cos(t) + up[d] * Math.sin(t));
      return { n, at: p.map((v, d) => v + n[d] * r) };
    });
  });
  for (let i = 1; i < rings.length; i += 1) {
    for (let k = 0; k < round; k += 1) {
      const four = [rings[i - 1][k], rings[i][k], rings[i][k + 1], rings[i - 1][k + 1]];
      quad(into, four.map(({ at }) => at), unit([0, 1, 2].map((d) => four[0].n[d] + four[2].n[d])), undefined, four.map(({ n }) => n));
    }
  }
  for (const [end, way] of [[0, ways[0].map((v) => -v)], [rings.length - 1, ways.at(-1)]]) {
    for (let k = 0; k < round; k += 1) tri(into, path[end], rings[end][k].at, rings[end][k + 1].at, way);
  }
}

// A lamp's lens, `r` across its half and domed by `rise`, its picture laid straight on.
function lensOf(r, rise) {
  const made = new THREE.SphereGeometry(r, 24, 5, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, rise / r);
  const { position, uv } = made.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + position.getX(i) / (2 * r), 0.5 + position.getY(i) / (2 * r));
  return made;
}

const LOCAL = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// A named group at [x, y, z], for a control to point at.
function part(parent, name, at = [0, 0, 0]) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  parent.add(group);
  return group;
}

// The outline of a plate w by h, its corners rounded to `r`, each in `steps`.
function rounded(w, h, r, steps = 4) {
  return [[1, -1, -1], [1, 1, 0], [-1, 1, 1], [-1, -1, 2]].flatMap(([sx, sy, quarter]) => Array.from({ length: steps + 1 }, (_, k) => {
    const a = (quarter + k / steps) * (Math.PI / 2);
    return [sx * (w / 2 - r) + r * Math.cos(a), sy * (h / 2 - r) + r * Math.sin(a)];
  }));
}

// A moulded housing: its side from `back` up to `lip`, a shoulder that rolls over from there to the
// face at `nose`, drawn in to `inset` of the outline, and the face. A cushion's face swells: its rim
// lies `swell` under `nose`.
function edged(into, bevel, outline, place, back, lip, nose, inset, front = true, swell = 0) {
  const inner = outline.map(([x, y]) => [x * inset, y * inset]);
  const count = outline.length;
  const faces = outline.map((a, i) => {
    const b = outline[(i + 1) % count];
    return unit([b[1] - a[1], a[0] - b[0], 0]);
  });
  // The way out at each end of side i: shared with the next side unless the outline turns a corner there.
  const outAt = (i, end) => {
    const other = faces[(i + (end ? 1 : count - 1)) % count];
    return faces[i][0] * other[0] + faces[i][1] * other[1] < 0.75 ? faces[i] : unit(faces[i].map((v, d) => v + other[d]));
  };
  const rows = nose - lip > 0.006 ? 4 : 2;
  const top = nose - swell;
  // Ring k of the shoulder, and past it the rings of a swelling face: how far in, how high, how the normal leans.
  const rings = Array.from({ length: rows + 1 }, (_, k) => {
    const a = (k / rows) * (Math.PI / 2);
    return { s: 1 - (1 - inset) * (1 - Math.cos(a)), z: lip + (top - lip) * Math.sin(a), out: Math.cos(a), up: Math.sin(a) };
  });
  const half = Math.min(...[0, 1].map((d) => Math.max(...outline.map((p) => p[d])))) * inset;
  const swelling = swell ? [1, 0.86, 0.66, 0.4, 0].map((t) => ({ s: inset * t, z: top + swell * (1 - t ** 4), out: (4 * swell * t ** 3) / half, up: 1 })) : [];
  if (swell) Object.assign(rings[rows], { out: swelling[0].out, up: 1 });
  const strip = (made, [low, high]) => {
    for (let i = 0; i < count; i += 1) {
      const [a, b] = [outline[i], outline[(i + 1) % count]];
      const at = ([x, y], { s, z }) => place.p(x * s, y * s, z);
      const n = (end, { out, up }) => { const o = outAt(i, end); return unit(place.v(o[0] * out, o[1] * out, up)); };
      quad(made, [at(a, low), at(b, low), at(b, high), at(a, high)], place.v(faces[i][0] * (low.out + 0.01), faces[i][1] * (low.out + 0.01), low.up + high.up), undefined,
        [n(0, low), n(1, low), n(1, high), n(0, high)]);
    }
  };
  strip(into, [{ s: 1, z: back, out: 1, up: 0 }, { s: 1, z: lip, out: 1, up: 0 }]);
  for (let k = 0; k < rows; k += 1) strip(bevel, [rings[k], rings[k + 1]]);
  flat(into, outline, [], (x, y) => place.p(x, y, back), place.axes[2].map((v) => -v));
  if (swell) for (let k = 1; k < swelling.length; k += 1) strip(into, [swelling[k - 1], swelling[k]]);
  else if (front) flat(into, inner, [], (x, y) => place.p(x, y, nose), place.axes[2]);
  return inner;
}

///////////////
// Canvas drawings
///////////////

// The pod's lining, a tile 1.2 m square: near-black plates with rounded corners set in darker seams,
// a bolt at each corner, louvres in some, and a scatter of wear. Its relief is read off it (relief).
function lining(pen, w, h, scuffed = true) {
  const s = w / 512;
  const plateAt = (x, y, wide, high, r) => {
    pen.beginPath();
    pen.moveTo(x + r, y);
    pen.lineTo(x + wide - r, y);
    pen.quadraticCurveTo(x + wide, y, x + wide, y + r);
    pen.lineTo(x + wide, y + high - r);
    pen.quadraticCurveTo(x + wide, y + high, x + wide - r, y + high);
    pen.lineTo(x + r, y + high);
    pen.quadraticCurveTo(x, y + high, x, y + high - r);
    pen.lineTo(x, y + r);
    pen.quadraticCurveTo(x, y, x + r, y);
    pen.closePath();
    pen.fill();
  };
  pen.fillStyle = '#090A0B';
  pen.fillRect(0, 0, w, h);
  const rows = [[0, 0.34], [0.34, 0.62], [0.62, 1]];
  rows.forEach(([y0, y1], r) => {
    const cols = r === 1 ? [0, 0.28, 0.72, 1] : [0, 0.5, 1];
    for (let c = 0; c < cols.length - 1; c += 1) {
      const [x0, x1] = [cols[c] * w + 3 * s, cols[c + 1] * w - 3 * s];
      const [t, b] = [y0 * h + 3 * s, y1 * h - 3 * s];
      const dark = hash(r * 7 + c, 3) < 0.5;
      // The plate's edge falls away in three steps, so its relief is a rolled edge and not a cut.
      [['#0E1012', '#121416'], ['#131619', '#181B1E'], ['#16191C', '#1D2024']].forEach((tone, k) => {
        pen.fillStyle = tone[dark ? 0 : 1];
        plateAt(x0 + k * 1.5 * s, t + k * 1.5 * s, x1 - x0 - k * 3 * s, b - t - k * 3 * s, (12 - k) * s);
      });
      for (const [bx, by] of [[x0 + 14 * s, t + 14 * s], [x1 - 14 * s, t + 14 * s], [x0 + 14 * s, b - 14 * s], [x1 - 14 * s, b - 14 * s]]) {
        for (const [size, tone] of [[4.6, '#0B0C0D'], [3.4, '#24282B'], [2, '#34393D']]) {
          pen.fillStyle = tone;
          pen.beginPath();
          pen.arc(bx, by, size * s, 0, TAU);
          pen.fill();
        }
      }
      if (hash(r, c + 11) < 0.45) {
        pen.fillStyle = '#070808';
        for (let k = 0; k < 5; k += 1) plateAt(x0 + (x1 - x0) * 0.15, t + (b - t) * (0.25 + k * 0.11), (x1 - x0) * 0.7, (b - t) * 0.045, 3 * s);
      }
    }
  });
  for (let i = 0; scuffed && i < 160; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(0, 0, 0, 0.2)' : 'rgba(140, 150, 160, 0.07)';
    pen.fillRect(w * hash(i, 61), h * hash(i, 62), (2 + 14 * hash(i, 63)) * s, 1.5 * s);
  }
}

// A key lit from behind: bright over its lamp, dimmer toward its moulded edge.
function backlit(pen, w, h) {
  pen.fillStyle = '#6E6859';
  pen.fillRect(0, 0, w, h);
  const glow = pen.createRadialGradient(w * 0.5, h * 0.52, w * 0.06, w * 0.5, h * 0.5, w * 0.62);
  glow.addColorStop(0, '#FFFFFF');
  glow.addColorStop(0.5, '#E4DDCF');
  glow.addColorStop(1, '#827B6B');
  pen.fillStyle = glow;
  pen.fillRect(w * 0.07, h * 0.07, w * 0.86, h * 0.86);
}

// A lamp strip's diffuser: bright down its middle, softer at its sides.
function diffuser(pen, w, h) {
  const glow = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, tone] of [[0, '#8F969E'], [0.22, '#DDE2E7'], [0.5, '#FFFFFF'], [0.78, '#DDE2E7'], [1, '#8F969E']]) glow.addColorStop(at, tone);
  pen.fillStyle = glow;
  pen.fillRect(0, 0, w, h);
}

// An instrument face's dark plate, brushed, a little lighter at the top.
function plate(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#23272A');
  g.addColorStop(1, '#131617');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 220; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(0, 0, 0, 0.18)' : 'rgba(170, 176, 184, 0.06)';
    pen.fillRect(w * hash(i, 31), h * hash(i, 32), 1 + 20 * hash(i, 33), 1);
  }
}

const SCOPE = { at: [0.088, 0.292], r: 0.137 };
const GAUGES = [
  { at: [-0.273, 0.337], r: 0.072, symbol: 'cross' },
  { at: [-0.251, 0.128], r: 0.077, symbol: 'target' },
  { at: [0.338, 0.282], r: 0.045, symbol: 'sweep' },
  { at: [0.352, 0.112], r: 0.043, symbol: 'ticks' },
];

function circleAt([x, y], r, steps) {
  return Array.from({ length: steps }, (_, i) => {
    const a = TAU * i / steps;
    return [x + r * Math.cos(a), y + r * Math.sin(a)];
  });
}

function gauge(pen, cx, cy, r, symbol) {
  const glass = pen.createRadialGradient(cx + r * 0.32, cy - r * 0.54, 0, cx, cy, r * 1.3);
  glass.addColorStop(0, '#531312');
  glass.addColorStop(0.5, '#280707');
  glass.addColorStop(1, '#110507');
  pen.fillStyle = glass;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#8C251C';
  pen.lineWidth = r * 0.025;
  for (const size of [0.48, 0.78, 0.92]) {
    pen.beginPath();
    pen.arc(cx, cy, r * size, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 48; i += 1) {
    const a = TAU * i / 48;
    const t = i % 6 ? 0.81 : 0.73;
    pen.beginPath();
    pen.moveTo(cx + r * t * Math.cos(a), cy + r * t * Math.sin(a));
    pen.lineTo(cx + r * 0.89 * Math.cos(a), cy + r * 0.89 * Math.sin(a));
    pen.stroke();
  }

  pen.save();
  pen.translate(cx, cy);
  pen.strokeStyle = symbol === 'cross' ? '#E9C354' : '#DB7A35';
  pen.fillStyle = pen.strokeStyle;
  pen.lineWidth = r * 0.045;
  if (symbol === 'cross') {
    pen.rotate(-0.46);
    pen.fillRect(-r * 0.6, -r * 0.053, r * 1.2, r * 0.106);
    for (const s of [-1, 1]) {
      pen.fillRect(s * r * 0.24 - r * 0.053, -r * 0.24, r * 0.106, r * 0.48);
    }
  } else if (symbol === 'target') {
    pen.beginPath();
    pen.arc(0, 0, r * 0.22, 0, TAU);
    pen.fill();
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i += 1) {
        const x = s * r * (0.22 + i * 0.073);
        const h = r * (0.12 + i * 0.026);
        pen.beginPath();
        pen.moveTo(x, -h);
        pen.lineTo(x, h);
        pen.stroke();
      }
    }
  } else {
    const count = symbol === 'sweep' ? 2 : 6;
    for (let i = 0; i < count; i += 1) pen.fillRect(r * (i - count / 2) * 0.14, -r * 0.19, r * 0.045, r * 0.38);
  }
  pen.strokeStyle = 'rgba(238, 200, 172, 0.21)';
  pen.lineWidth = r * 0.022;
  pen.beginPath();
  pen.arc(0, 0, r * 0.86, 4.12, 4.88);
  pen.stroke();
  pen.restore();
}

function drawFace(ppm) {
  return (pen, w, h) => {
    finishPlate(pen, w, h);
    const px = (x) => w / 2 + x * ppm;
    const py = (y) => h - y * ppm;
    for (const { at: [x, y], r, symbol } of GAUGES) gauge(pen, px(x), py(y), r * ppm, symbol);
    for (const [x, y, wide, tall, level] of [[-0.115, 0.522, 0.23, 0.041, 0.32], [0.007, 0.068, 0.175, 0.024, 0.55], [0.275, 0.07, 0.075, 0.019, 0.46]]) {
      barReadout(pen, px(x), py(y), wide * ppm, tall * ppm, level, 12);
    }
    for (const x of [-0.172, 0.263]) {
      pen.fillStyle = '#0B0D10';
      pen.fillRect(px(x), py(0.445), 2, 0.42 * ppm);
    }
    for (let i = 0; i < 6; i += 1) {
      pen.fillStyle = i % 4 === 0 ? '#ADAB57' : '#A92823';
      pen.fillRect(px(-0.375 + i * 0.026), py(0.034), 0.008 * ppm, 0.007 * ppm);
    }
  };
}

const HUE = { blocked: '#FFF06A', done: '#FFC8A8', unknown: '#FFA040', working: '#FFE0B8', idle: '#E8A090' };
const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNKNOWN', working: 'WORKING', idle: 'STANDING BY' };
const BLUE = new THREE.Color();                     // the light of hyperspace, as the shared hyperdrive gives it
const WARM = new THREE.Color('#FFAA6F');            // light rising from the berth during departure
const BANNER = 3;                                   // seconds a message stays on a screen
const SETTLED = 0.015;                              // how near lying or standing the swing reads as there

// Lines across a red screen, as on a tube.
function scan(pen, w, h) {
  pen.fillStyle = 'rgba(0, 0, 0, 0.18)';
  for (let y = 0; y < h; y += 4) pen.fillRect(0, y, w, 1);
}

// Slave I's outline from the side, lying (k 0) to standing on its tip (k 1), in yellow on the red
// display (frames 26, 31): the broad end's dish under the fuselage, and the fuselage out to its
// slanted tip.
function outline(pen, cx, cy, size, k, colour) {
  pen.save();
  pen.translate(cx, cy);
  pen.rotate((k * Math.PI) / 2);
  pen.scale(size, size);
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(-0.5, 0.02);
  pen.ellipse(-0.17, 0.02, 0.33, 0.27, 0, Math.PI, 0, true);
  pen.lineTo(0.47, 0.02);
  pen.lineTo(0.5, -0.06);
  pen.lineTo(0.44, -0.12);
  pen.lineTo(-0.38, -0.12);
  pen.closePath();
  pen.fill();
  pen.fillStyle = 'rgba(90, 0, 0, 0.6)';
  pen.fillRect(-0.24, -0.1, 0.14, 0.05);
  pen.restore();
}

// The tall red display on the starboard wall (frames 26, 31): the ship's outline as it swings, over
// a level line that never moves; under it the hyperdrive's readout, which every Star Wars ship
// shows alike (world/hyperdrive.js); then the space's sessions, each with its state and how much
// of its context it has used, or how to start a space; a course plotted, for a moment; bright
// across the top while a session waits on the owner.
function drawWall(pen, w, h, view) {
  const u = w / 384;
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#8A1008');
  g.addColorStop(0.3, '#5E0A05');
  g.addColorStop(1, '#3C0503');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = view.alarm ? '#FF3A22' : '#B01A10';
  pen.fillRect(0, 0, w, 18 * u);
  const top = 34 * u;
  const tall = 300 * u;
  pen.fillStyle = 'rgba(25, 0, 0, 0.5)';
  pen.fillRect(18 * u, top, w - 36 * u, tall);
  pen.strokeStyle = '#FF5A3A';
  pen.lineWidth = 3 * u;
  pen.strokeRect(18 * u, top, w - 36 * u, tall);
  pen.fillStyle = 'rgba(255, 160, 64, 0.65)';
  pen.fillRect(30 * u, top + tall / 2 - u, w - 60 * u, 2 * u);
  outline(pen, w / 2, top + tall / 2, 230 * u, view.k, LAMP.yellow);
  readout(pen, 24 * u, top + tall + 12 * u, w - 48 * u, 92 * u, view.now);
  const list = top + tall + 116 * u;
  pen.fillStyle = '#FF5A3A';
  pen.fillRect(18 * u, list - 8 * u, w - 36 * u, 3 * u);
  if (view.banner) {
    text(pen, 'COURSE PLOTTED', w / 2, list + 80 * u, { font: fitFont(pen, 'COURSE PLOTTED', w - 60 * u, Math.round(34 * u), FACE, 700, 2), color: '#FFD8A0', align: 'center', track: `${Math.round(2 * u)}px` });
    text(pen, view.banner, w / 2, list + 160 * u, { font: fitFont(pen, view.banner, w - 60 * u, Math.round(64 * u), FACE, 700, 6), color: LAMP.yellow, align: 'center', track: `${Math.round(6 * u)}px` });
  } else if (view.empty) {
    for (const [i, words] of ['No space yet:', 'press Shift N'].entries()) {
      text(pen, words, w / 2, list + (70 + 52 * i) * u, { font: fitFont(pen, words, w - 60 * u, Math.round(40 * u), FACE, 700, 0), color: '#FFE6C8', align: 'center' });
    }
  } else if (!view.sessions.length) {
    text(pen, 'NO SESSIONS', w / 2, list + 80 * u, { font: fitFont(pen, 'NO SESSIONS', w - 60 * u, Math.round(38 * u), FACE, 700, 2), color: '#FFC8A8', align: 'center', track: `${Math.round(2 * u)}px` });
  } else {
    const most = 6;
    const shown = view.sessions.slice(0, view.sessions.length > most ? most - 1 : most);
    const slot = (h - list - 20 * u) / most;
    shown.forEach((entry, i) => {
      const y = list + slot * i + 40 * u;
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = hue;
      pen.fillRect(22 * u, y - 22 * u, 16 * u, 16 * u);
      const name = `${i + 1}  ${entry.name ?? ''}`;
      text(pen, name, 48 * u, y - 6 * u, { font: fitFont(pen, name, w - 70 * u, Math.round(30 * u), FACE, 700, 0), color: '#FFEBD6' });
      const word = WORD[entry.status] ?? WORD.unknown;
      text(pen, word, 48 * u, y + 28 * u, { font: fitFont(pen, word, w - 150 * u, Math.round(22 * u), FACE, 600, 1), color: hue, track: `${Math.round(u)}px` });
      if (Number.isFinite(entry.ctx)) text(pen, `${Math.round(entry.ctx)}%`, w - 22 * u, y + 28 * u, { font: `600 ${Math.round(22 * u)}px ${FACE}`, color: '#FFB898', align: 'right' });
    });
    if (view.sessions.length > most) {
      const more = `+ ${view.sessions.length - shown.length} MORE`;
      text(pen, more, 48 * u, list + slot * (most - 1) + 40 * u, { font: `600 ${Math.round(24 * u)}px ${FACE}`, color: '#FFC8A8', track: `${Math.round(2 * u)}px` });
    }
  }
  scan(pen, w, h);
}

// The targeting scope (34): terrain returns, scan tracks and the charge's arming state.
function drawScope(pen, w, h, view) {
  const r = w * 0.48;
  const glass = pen.createRadialGradient(w * 0.7, h * 0.32, 0, w / 2, h / 2, r);
  glass.addColorStop(0, '#4A090B');
  glass.addColorStop(0.64, '#210508');
  glass.addColorStop(1, '#0C0305');
  pen.fillStyle = glass;
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.arc(w / 2, h / 2, r, 0, TAU);
  pen.clip();
  for (let i = 0; i < 35; i += 1) {
    const [x, y] = [w * (0.12 + hash(i, 5) * 0.76), h * (0.2 + hash(i, 6) * 0.6)];
    const size = r * (i < 10 ? 0.06 + hash(i, 13) * 0.19 : 0.015 + hash(i, 13) * 0.045);
    const contact = view.out && i === 4;
    pen.strokeStyle = contact ? '#E69935' : '#A52924';
    pen.fillStyle = contact ? '#5B1E10' : '#601318';
    pen.globalAlpha = view.out ? 1 : 0.63;
    pen.lineWidth = Math.max(1, size * 0.12);
    pen.beginPath();
    for (let j = 0; j <= 10; j += 1) {
      const a = TAU * j / 10;
      const edge = size * (0.55 + hash(i * 10 + j % 10, 21) * 0.45);
      const p = [x + Math.cos(a) * edge, y + Math.sin(a) * edge * 0.8];
      if (j === 0) pen.moveTo(...p);
      else pen.lineTo(...p);
    }
    pen.fill();
    pen.stroke();
  }
  pen.globalAlpha = 1;
  pen.strokeStyle = '#B53D26';
  pen.lineWidth = w * 0.004;
  for (let i = -2; i <= 2; i += 1) {
    const x = w * (0.5 + i * 0.018);
    pen.beginPath();
    pen.moveTo(x - w * 0.072, h * 0.21);
    pen.lineTo(x + w * 0.041, h * 0.79);
    pen.lineTo(w * (0.5 + i * 0.064), h * 0.85);
    pen.stroke();
  }
  barReadout(pen, w * 0.282, h * 0.092, w * 0.436, h * 0.135, view.out ? 0.81 : 0.43);
  barReadout(pen, w * 0.282, h * 0.794, w * 0.436, h * 0.115, view.out ? 0.63 : 0.27);
  pen.beginPath();
  pen.arc(w / 2, h / 2, r * 0.98, 0, TAU);
  pen.stroke();
  scan(pen, w, h);
  if (view.seismic) {
    const armed = view.seismic === 'armed';
    const word = armed ? 'ARMED' : 'SAFE';
    pen.fillStyle = 'rgba(22, 0, 0, 0.83)';
    pen.fillRect(w * 0.29, h * 0.62, w * 0.42, h * 0.13);
    text(pen, word, w / 2, h * 0.71, { font: fitFont(pen, word, w * 0.38, Math.round(r * 0.21), FACE, 700, 2), color: armed ? LAMP.yellow : '#FFC8A8', align: 'center', track: '2px' });
  }
  pen.restore();
}

function drawComms(pen, w, h, view) {
  pen.fillStyle = '#140708';
  pen.fillRect(0, 0, w, h);
  const status = view.open ? 'CHANNEL OPEN' : view.waiting ? 'WAITING  ' + view.waiting : '';
  if (status) {
    text(pen, status, w / 2, h * 0.72, { font: fitFont(pen, status, w * 0.88, Math.round(h * 0.63), FACE, 700, 1), color: LAMP.yellow, align: 'center' });
  } else {
    barReadout(pen, w * 0.075, h * 0.31, w * 0.32, h * 0.38, 0.31, 12);
    barReadout(pen, w * 0.47, h * 0.31, w * 0.44, h * 0.38, 0.54, 16);
  }
  scan(pen, w, h);
}

// A screen of its own canvas, `px` wide, drawn again when what it shows changes.
function display(geometry, w, h, px) {
  const texture = canvasTex(px, Math.round((px * h) / w), () => {});
  const screen = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  return { screen, texture, shown: null };
}

function repaint(item, key, paint, view) {
  if (!item || item.shown === key) return;
  item.shown = key;
  const canvas = item.texture.image;
  const pen = canvas?.width ? canvas.getContext('2d') : null;
  if (!pen) return;
  paint(pen, canvas.width, canvas.height, view);
  item.texture.needsUpdate = true;
}

// A clear pane that the world outside is seen through (world/outside.js replaces its material).
const pane = () => new THREE.MeshBasicMaterial({ color: '#9AB0C8', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });

///////////////
// The shell
///////////////

// The pod (frames 27-29): its lining round the section from the aft wall to the arch, its ribs and
// stringers, the aft wall with its raised panels and slats, the wall the arch is cut in with the
// arch's heavy frame and the glass, and the deck with the hatch the ladder comes up through.
function shell(g, own, into, M) {
  // The lining, mapped in metres round the section and along the pod.
  const wall = bin();
  const tile = 1.2;
  const arc = [0];
  for (let k = 1; k <= SIDES; k += 1) {
    const [a, b] = [rim(around(k - 1)), rim(around(k))];
    arc.push(arc[k - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const crown = bin();
  const bays = [POD.z[0], 3.57, CROWN.from, 4.82, 5.5, CROWN.to, POD.z[1]];
  for (let j = 0; j < bays.length - 1; j += 1) {
    const [z0, z1] = bays.slice(j, j + 2);
    for (let k = 0; k < SIDES; k += 1) {
      const [a, b] = [rim(around(k)), rim(around(k + 1))];
      const facing = unit([a.n[0] + b.n[0], a.n[1] + b.n[1], 0]);
      const glazed = z0 >= CROWN.from && z1 <= CROWN.to && k >= CROWN.span[0] && k < CROWN.span[1];
      quad(glazed ? crown : wall, [[a.x, a.y, z0], [b.x, b.y, z0], [b.x, b.y, z1], [a.x, a.y, z1]], facing,
        [[arc[k] / tile, z0 / tile], [arc[k + 1] / tile, z0 / tile], [arc[k + 1] / tile, z1 / tile], [arc[k] / tile, z1 / tile]], [a.n, b.n, b.n, a.n]);
    }
  }
  mesh(g, wall, M.lining, 'slave1-pod-lining');

  const crownGlass = mesh(g, crown, pane(), 'slave1-canopy-crown');
  crownGlass.userData.outside = 'window';
  crownGlass.userData.windowOptics = { tint: '#687787', density: 0.11 };
  crownGlass.userData.tightWindow = true;

  // The curved ribs and the two frames that follow the crown glazing down to the forward arch.
  for (const z of RIBS) {
    const profile = bent([[z + 0.035, 0], [z + 0.035, 0.05], [z - 0.035, 0.05], [z - 0.035, 0]], 0.019);
    const run = (from, to) => moulding(into.rib, to - from, (k, [along, inset]) => {
      const p = rim(around(from + k), inset);
      return [p.x, p.y, along];
    }, profile);
    if (z > CROWN.from) {
      run(0, CROWN.span[0]);
      run(CROWN.span[1], SIDES);
    } else {
      run(0, SIDES);
    }
  }
  for (const k of CROWN.span) {
    const p = rim(around(k), 0.035);
    const at = [p.x, p.y, (CROWN.from + CROWN.to) / 2];
    const across = [p.n[1], -p.n[0], 0];
    const axes = [across, [0, 0, 1], p.n];
    block(into.rib, at, axes, [0.065, (CROWN.to - CROWN.from) / 2, 0.026]);
    block(into.steel, [p.x + p.n[0] * 0.026, p.y + p.n[1] * 0.026, at[2]], axes, [0.023, (CROWN.to - CROWN.from) / 2, 0.007], ['-w']);
    for (let i = 0; i < 11; i += 1) {
      const z = CROWN.from + 0.1 + i * 0.045;
      block(into.recess, [p.x + p.n[0] * 0.034, p.y + p.n[1] * 0.034, z], axes, [0.039, 0.013, 0.004], ['-w']);
    }
  }

  // The aft wall, cut to the section, and its raised panels and slats (frame 28).
  const section = Array.from({ length: SIDES + 1 }, (_, k) => {
    const p = rim(around(k));
    return [p.x, p.y];
  });
  flat(into.panel, section, [], (u, v) => [u, v, POD.z[0]], [0, 0, 1]);
  const back = POD.z[0] + 0.02;
  for (const [x, y, w, h] of [[-0.42, 5.4, 0.62, 0.72], [0.36, 5.4, 0.5, 0.72], [-0.42, 4.78, 0.62, 0.36], [0.36, 4.78, 0.5, 0.36]]) {
    cube(into.gunmetal, [x, y, back + 0.025], [w, h, 0.05], ['-w']);
    cube(into.recess, [x, y, back + 0.052], [w - 0.08, h - 0.08, 0.004], ['-w']);
  }
  for (const [x, y, w, h] of [[-0.57, 5.51, 0.52, 0.59], [0.61, 5.68, 0.44, 0.34], [0.02, 6.17, 0.98, 0.33]]) {
    const face = frameOf([x, y, back + 0.03]);
    edged(into.gunmetal, into.rib, rounded(w, h, 0.044), face, 0, 0.024, 0.046, 0.92);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      dome(into.steel, face.p(sx * (w / 2 - 0.052), sy * (h / 2 - 0.041), 0.049), face.axes, 0.012, 0.008, 6, 1);
    }
    for (let i = 0; i < 4; i += 1) cube(into.recess, face.p(0, (i - 1.5) * 0.05, 0.049), [w - 0.13, 0.021, 0.008], ['-w']);
  }
  for (const x of [-0.97, -0.12, 0.13]) {
    tube(into.steel, [[x, 4.61, back + 0.09], [x, 5.76, back + 0.09], [x + 0.04, 5.85, back + 0.11], [x + 0.04, 6.45, back + 0.11]], 0.016, 8);
    for (const y of [4.81, 5.36, 6.01]) cube(into.gunmetal, [x, y, back + 0.07], [0.077, 0.038, 0.085]);
  }

  // The wall the arch is cut in, the arch's heavy frame and its reveal, its bolts, and the glass.
  const hole = Array.from({ length: ARCH_STEPS }, (_, k) => archAt(k / ARCH_STEPS));
  flat(into.panel, section, [hole], (u, v) => [u, v, POD.z[1]], [0, 0, -1]);
  const front = POD.z[1] - 0.05;
  const deep = POD.z[1] + ARCH.deep;
  moulding(([out]) => (out > 0.004 && out < 0.03 ? into.coaming : into.rib), ARCH_STEPS, (k, [out, up]) => [...archAt(k / ARCH_STEPS, out), -up],
    bent([[0.10, -POD.z[1]], [0.10, -front], [0.076, 0.017 - front], [0.028, 0.017 - front], [0, -front], [0, -deep]], 0.012));
  for (let k = 0; k < 18; k += 1) {
    const [x, y] = archAt((k + 0.5) / 18, 0.04);
    if (y < CONSOLE.sill + 0.12) continue;
    dome(into.steel, [x, y, front], [[1, 0, 0], [0, 1, 0], [0, 0, -1]], 0.014, 0.01, 6, 1);
  }
  const glass = bin();
  flat(glass, hole, [], (u, v) => [u, v, deep - 0.02], [0, 0, -1], (u, v) => [(u + ARCH.half) / (2 * ARCH.half), (v - ARCH.sill) / (2 * ARCH.tall)]);
  const bowGlass = mesh(g, glass, pane(), 'slave1-canopy-glass');
  bowGlass.userData.outside = 'window';
  bowGlass.userData.windowOptics = crownGlass.userData.windowOptics;
  bowGlass.userData.tightWindow = true;

  // The deck, cut round the hatch, and the hatch's well and coaming.
  const half = halfAt(DECK + 0.001);
  const deck = bin();
  const opening = [[HATCH.x[0], HATCH.z[0]], [HATCH.x[1], HATCH.z[0]], [HATCH.x[1], HATCH.z[1]], [HATCH.x[0], HATCH.z[1]]];
  flat(deck, [[-half, POD.z[0]], [half, POD.z[0]], [half, POD.z[1]], [-half, POD.z[1]]], [opening], (u, v) => [u, DECK, v], [0, 1, 0]);
  mesh(g, deck, M.deck, 'slave1-cockpit-deck');
  const [hx, hz] = [(HATCH.x[0] + HATCH.x[1]) / 2, (HATCH.z[0] + HATCH.z[1]) / 2];
  const [hw, hd] = [HATCH.x[1] - HATCH.x[0], HATCH.z[1] - HATCH.z[0]];
  for (let k = 0; k < 4; k += 1) {
    const [a, b] = [opening[k], opening[(k + 1) % 4]];
    const inward = unit([hx - (a[0] + b[0]) / 2, 0, hz - (a[1] + b[1]) / 2]);
    quad(into.steel, [[a[0], DECK, a[1]], [b[0], DECK, b[1]], [b[0], DECK - 0.3, b[1]], [a[0], DECK - 0.3, a[1]]], inward);
  }
  for (const s of [-1, 1]) {
    cube(into.coaming, [hx, DECK + 0.02, hz + s * (hd / 2 + 0.03)], [hw + 0.12, 0.04, 0.06], ['-v']);
    cube(into.coaming, [hx + s * (hw / 2 + 0.03), DECK + 0.02, hz], [0.06, 0.04, hd], ['-v']);
  }
}

// The roof (frame 27): the round fitting at its middle, over and between the seats, and the two
// white lamp strips either side, angled in toward the aft wall, each in its dark channel.
function roof(g, own, into) {
  const at = [0.02, LAYOUT.pod.roof - 0.02, 3.81];
  const down = [[1, 0, 0], [0, 0, 1], [0, -1, 0]];
  drum(into.gunmetal, at, down, 0.17, 0.12, 20, false);
  ring(into.rib, [at[0], at[1] - 0.12, at[2]], down, 0.11, 0.19, 20);
  bar(into.rib, [at[0], at[1] - 0.1, at[2]], [at[0], at[1] - 0.16, at[2]], 0.195, 20);
  disc(into.recess, [at[0], at[1] - 0.16, at[2]], down, 0.12, 20);
  dome(into.steel, [at[0], at[1] - 0.16, at[2]], down, 0.05, 0.03, 8, 2);
  const lamps = bin();
  for (const s of [-1, 1]) {
    const ends = [[s * 0.51, 3.18], [s * 0.99, 4.08]];
    const points = Array.from({ length: 10 }, (_, k) => {
      const t = k / 9;
      const x = ends[0][0] + (ends[1][0] - ends[0][0]) * t;
      const a = Math.acos((Math.abs(x) / POD.half) ** (POD.power / 2));
      const p = rim(s > 0 ? a : Math.PI - a, 0.015);
      return { at: [x, p.y, ends[0][1] + (ends[1][1] - ends[0][1]) * t], n: p.n };
    });
    const across = points.map(({ n }, k) => {
      const [a, b] = [points[Math.max(0, k - 1)].at, points[Math.min(points.length - 1, k + 1)].at];
      const along = [0, 1, 2].map((d) => b[d] - a[d]);
      return unit([along[1] * n[2] - along[2] * n[1], along[2] * n[0] - along[0] * n[2], along[0] * n[1] - along[1] * n[0]]);
    });
    const at = (k, [out, up]) => points[k].at.map((v, d) => v + across[k][d] * out + points[k].n[d] * up);
    const channel = (made, half, low, high, line) => {
      moulding(made, points.length - 1, at, line);
      for (const [k, next] of [[0, 1], [points.length - 1, points.length - 2]]) {
        quad(made, [[half, low], [half, high], [-half, high], [-half, low]].map((p) => at(k, p)), points[k].at.map((v, d) => v - points[next].at[d]));
      }
    };
    channel(into.gunmetal, 0.05, -0.02, 0.012, bent([[0.05, -0.02], [0.05, 0.02], [-0.05, 0.02], [-0.05, -0.02]], 0.01));
    channel(lamps, 0.022, 0.016, 0.028, [[0.022, 0.016], [0.022, 0.028], [-0.022, 0.028], [-0.022, 0.016]]);
  }
  own.strips = mesh(g, lamps, lit(LAMP.white), 'slave1-roof-strips');
  own.strips.material.map = canvasTex(4, 64, diffuser);
}

///////////////
// The seats and the yokes
///////////////

// Deck rails and bearing blocks. The fitted seat frame rotates on the transverse shaft.
function mount(at, into) {
  const [x, , z] = at;
  for (const s of [-1, 1]) {
    const side = x + s * 0.235;
    cube(into.gunmetal, [side, DECK + 0.038, z - 0.03], [0.107, 0.076, 0.84]);
    cube(into.steel, [side, DECK + 0.079, z - 0.03], [0.072, 0.028, 0.72]);
    for (const end of [-1, 1]) {
      cube(into.coaming, [side, DECK + 0.061, z + end * 0.35], [0.135, 0.112, 0.134]);
      dome(into.steel, [side, DECK + 0.119, z + end * 0.35], [[1, 0, 0], [0, 0, 1], [0, 1, 0]], 0.019, 0.01, 8, 1);
    }
    bar(into.gunmetal, [side, DECK + 0.1, z - 0.17], [side, STATION_PIVOT[1], STATION_PIVOT[2]], 0.052, 10);
    const axis = [[0, 0, -s], [0, 1, 0], [s, 0, 0]];
    const collar = [x + s * 0.21, STATION_PIVOT[1], STATION_PIVOT[2]];
    drum(into.gunmetal, collar, axis, 0.083, 0.106, 16);
    drum(into.steel, [x + s * 0.317, STATION_PIVOT[1], STATION_PIVOT[2]], axis, 0.064, 0.008, 16);
    dome(into.coaming, [x + s * 0.325, STATION_PIVOT[1], STATION_PIVOT[2]], axis, 0.025, 0.012, 12, 2);
  }
}

function chair(parent, name, at, M, pilot) {
  const seat = part(parent, name, at);
  const pad = bin();
  const frame = bin();
  const trim = bin();
  const sleeve = bin();
  const webbing = bin();
  const headrest = bin();
  const head = pilot ? 1.25 : 1.20;
  const width = pilot ? 0.55 : 0.50;
  const radius = pilot ? 0.285 : 0.255;
  const lean = 0.12;
  const face = frameOf([0, 0.83, -0.231], lean);
  const pan = frameOf([0, 0.42, 0.025], -Math.PI / 2);

  // A cushion, piped along the seam where its side meets its face.
  const cushion = (outline, place, back, lip, nose, inset, swell) => {
    edged(pad, pad, outline, place, back, lip, nose, inset, true, swell);
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length];
      bar(pad, place.p(...a, lip), place.p(...b, lip), 0.0045, 6);
    });
  };
  edged(frame, trim, rounded(width + 0.04, 0.59, 0.038), pan, -0.077, -0.032, -0.013, 0.96);
  cushion(rounded(width, 0.55, 0.07, 6), pan, -0.022, 0.064, 0.104, 0.88, 0.017);
  edged(frame, trim, rounded(width + 0.025, 0.69, 0.045), face, -0.055, -0.024, -0.012, 0.94);
  cushion(rounded(width - 0.03, 0.66, 0.08, 6), face, -0.02, 0.028, 0.071, 0.89, 0.015);
  for (const s of [-1, 1]) {
    const shoulder = frameOf([s * (width / 2 - 0.045), 0.82, -0.222], lean);
    cushion(rounded(0.064, 0.61, 0.03, 5), shoulder, 0, 0.066, 0.095, 0.6, 0.005);
    const rail = s * (width / 2 + 0.022);
    const top = s * (radius - 0.028);
    tube(frame, [[rail, 0.39, 0.21], [rail, 0.41, -0.24], [rail, 0.52, -0.31], [top, head + 0.13, -0.37]], 0.024, 12);
    const rodPoint = (y) => {
      const t = (y - 0.52) / (head + 0.13 - 0.52);
      return [rail + t * (top - rail), y, -0.31 - 0.06 * t];
    };
    bar(sleeve, rodPoint(head - 0.39), rodPoint(head - 0.13), 0.034, 12);
    for (const y of [head - 0.39, head - 0.15, 0.62]) bar(trim, rodPoint(y), rodPoint(y + 0.022), 0.036, 12);
    cube(frame, [s * (width / 2 - 0.03), 0.34, -0.12], [0.105, 0.115, 0.28]);
    tube(trim, [[s * 0.258, 0.46, 0.165], [s * 0.273, 0.76, 0.12], [s * 0.27, STATION_PIVOT[1] - DECK, STATION_PIVOT[2] - at[2]]], 0.029, 10);
  }
  for (const y of [0.59, 0.99]) {
    bar(frame, [-width / 2, y, -0.34], [width / 2, y, -0.34], 0.023, 10);
  }

  const cap = frameOf([0, head, -0.369], lean);
  const circle = Array.from({ length: 36 }, (_, i) => {
    const a = (i / 36) * TAU;
    return [radius * Math.cos(a), radius * Math.sin(a)];
  });
  edged(frame, trim, circle, cap, -0.055, 0.019, 0.032, 0.956);
  edged(headrest, headrest, circle, cap, 0.022, 0.036, 0.062, 0.90, true, 0.012);
  ring(trim, cap.p(0, 0, -0.057), [cap.axes[0], cap.axes[1], cap.v(0, 0, -1)], radius * 0.85, radius * 0.94, 30);
  for (const s of [-1, 1]) {
    const back = frameOf([s * 0.105, head - 0.06, -0.426], lean);
    edged(trim, frame, rounded(0.1, 0.138, 0.02), back, -0.012, -0.008, 0, 0.88);
  }

  // Woven shoulder and lap straps converge on a quick-release plate, with separate adjusters.
  const strap = (a, b, out, half) => {
    const along = unit(b.map((v, i) => v - a[i]));
    const across = unit([along[1] * out[2] - along[2] * out[1], along[2] * out[0] - along[0] * out[2], along[0] * out[1] - along[1] * out[0]]);
    const mid = a.map((v, i) => (v + b[i]) / 2);
    const axes = [along, across, out];
    block(webbing, mid, axes, [Math.hypot(...b.map((v, i) => v - a[i])) / 2, half, 0.003]);
    return { mid, axes };
  };
  const n = face.axes[2];
  for (const s of [-1, 1]) {
    const shoulder = face.p(s * 0.16, 0.293, 0.074);
    const lock = face.p(0.028 * s, -0.176, 0.111);
    strap(face.p(s * 0.16, 0.30, -0.027), shoulder, face.axes[1], 0.03);
    const adjust = strap(shoulder, lock, n, 0.030);
    block(trim, adjust.mid.map((v, i) => v + n[i] * 0.009), adjust.axes, [0.029, 0.036, 0.007]);
    block(webbing, adjust.mid.map((v, i) => v + n[i] * 0.017), adjust.axes, [0.015, 0.029, 0.003]);
    strap(lock, [s * 0.224, 0.521, -0.111], n, 0.029);
    strap([s * 0.24, 0.528, 0.075], [s * 0.015, 0.54, 0.10], [0, 1, 0], 0.025);
  }
  drum(trim, face.p(0, -0.171, 0.111), face.axes, 0.061, 0.016, 8);
  dome(frame, face.p(0, -0.171, 0.128), face.axes, 0.039, 0.009, 16, 2);
  edged(trim, frame, rounded(0.069, 0.062, 0.011), frameOf([0, 0.541, 0.10], -Math.PI / 2), 0, 0.009, 0.016, 0.84);

  mesh(seat, pad, M.seat, name + '-padding');
  mesh(seat, frame, M.gunmetal, name + '-frame');
  mesh(seat, trim, M.steel, name + '-trim');
  mesh(seat, sleeve, M.sleeve, name + '-sleeves');
  mesh(seat, webbing, M.harness, name + '-harness');
  mesh(seat, headrest, M.disc, name + '-headrest');
}

function yoke(parent, name, at, M, pilot) {
  const group = part(parent, name, at);
  const body = bin();
  const trim = bin();
  const grip = bin();
  const axes = [[1, 0, 0], [0, 0, 1], [0, 1, 0]];
  cube(body, [0, -0.169, 0.095], [0.16, 0.29, 0.28]);
  tube(trim, [[0, -0.155, 0.13], [0, -0.045, 0.012], [0, 0.029, -0.127]], 0.045, 12);
  edged(body, trim, rounded(0.135, 0.102, 0.019), frameOf([0, 0.025, -0.137], 0, Math.PI), -0.047, 0.01, 0.026, 0.87);
  for (const s of [-1, 1]) {
    tube(body, [[0, 0.02, -0.127], [s * 0.137, 0.016, -0.132], [s * 0.192, 0.035, -0.128], [s * 0.22, 0.073, -0.125], [s * 0.222, 0.118, -0.12], [s * 0.202, 0.171, -0.111]], 0.026, 12);
    bar(grip, [s * 0.222, 0.075, -0.125], [s * 0.202, 0.174, -0.111], 0.032, 12);
    dome(grip, [s * 0.202, 0.173, -0.111], axes, 0.032, 0.027, 12, 3);
    bar(trim, [s * 0.222, 0.066, -0.125], [s * 0.219, 0.088, -0.122], 0.031, 12);
  }
  if (pilot) {
    const cap = bin();
    bar(body, [0.04, 0.04, -0.116], [0.067, 0.216, -0.088], 0.022, 12);
    drum(trim, [0.067, 0.216, -0.088], axes, 0.037, 0.031, 20);
    dome(cap, [0.067, 0.246, -0.088], axes, 0.032, 0.014, 24, 5);
    mesh(group, cap, dressed(std('#C42F27', { rough: 0.42, emissive: '#C42F27', ei: 0.22 }), 'plastic', 0.2, [1, 2, 1.2], { mirror: 0.4 }), name + '-red-cap');
  }
  mesh(group, body, M.rib, name + '-body');
  mesh(group, trim, M.steel, name + '-hardware');
  mesh(group, grip, M.knob, name + '-grips');
  return group;
}

///////////////
// The console
///////////////

// One instrument arch flows into the sill. Its lenses sit behind the stepped metal bezels.
function panel(g, own, into, M) {
  const z0 = CONSOLE.kick;
  const reach = LAYOUT.console.half - 0.04;
  const y0 = CONSOLE.foot;
  const y1 = CONSOLE.lip;
  const z1 = CONSOLE.ledge;
  const slope = unit([0, y1 - y0, z1 - z0]);
  const out = unit([0, z1 - z0, -(y1 - y0)]);
  const onLedge = (x, t, rise = 0) => [x, y0 + (y1 - y0) * t + out[1] * rise, z0 + (z1 - z0) * t + out[2] * rise];
  const ledge = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(...slope), new THREE.Vector3(...out)));
  const axes = [[1, 0, 0], slope, out];
  block(into.gunmetal, onLedge(0, 0.5, -0.035), axes, [reach, 0.11, 0.035]);
  block(into.rib, onLedge(0, 0.03, 0.009), axes, [reach, 0.018, 0.019]);
  block(into.coaming, onLedge(0, 0.99, 0.003), axes, [reach, 0.015, 0.018]);

  const keys = bin();
  for (const [a, b, count] of [[-0.79, -0.44, 14], [-0.32, -0.13, 8], [0.16, 0.43, 11], [0.54, 0.86, 13]]) {
    block(into.recess, onLedge((a + b) / 2, 0.23, 0.004), axes, [(b - a) / 2 + 0.022, 0.038, 0.005]);
    for (const row of [0.13, 0.26, 0.39]) lampRow(keys, onLedge(a, row, 0.01), onLedge(b, row, 0.01), count, 0.016, out, 0.005);
  }
  own.keys = mesh(g, keys, lit(LAMP.key), 'slave1-key-strip');
  own.keys.material.map = canvasTex(64, 64, backlit);
  own.keys.material.toneMapped = false;
  own.keyColour = new THREE.Color('#FFF1D8');

  const f = frameOf(FACE_PLATE.at, -FACE_PLATE.tilt, Math.PI);
  const { r, rect } = FACE_PLATE;
  const outline = [[-r, 0], [r, 0]];
  for (let i = 0; i <= 32; i += 1) {
    const a = i * Math.PI / 32;
    outline.push([r * Math.cos(a), rect + r * Math.sin(a)]);
  }
  const shoulder = edged(into.gunmetal, into.coaming, outline, f, -0.12, -0.014, 0.011, 0.969, false);
  const holes = [
    ...GAUGES.map(({ at, r: radius }) => circleAt(at, radius * 1.05, 28)),
    circleAt(SCOPE.at, SCOPE.r * 1.11, 40),
  ];
  const tall = r + rect;
  const uv = (x, y) => [(x + r) / (2 * r), y / tall];
  const face = bin();
  const lenses = bin();
  flat(face, shoulder, holes, (x, y) => f.p(x, y, 0.01), f.axes[2], uv);
  for (let i = 0; i < GAUGES.length; i += 1) {
    const { at: [x, y], r: radius } = GAUGES[i];
    flat(lenses, holes[i], [], (u, v) => f.p(u, v, -0.013), f.axes[2], uv);
    lathe(into.bezel, f.p(x, y, 0.005), f.axes, bent([[radius * 1.20, 0], [radius * 1.20, 0.020], [radius * 1.01, 0.020], [radius * 1.01, -0.018]], 0.008), 40);
    drum(into.recess, f.p(x, y, -0.015), f.axes, radius * 1.008, 0.037, 28, false);
  }
  const ppm = 900;
  const map = canvasTex(Math.round(2 * r * ppm), Math.round(tall * ppm), drawFace(ppm));
  const enamel = std('#787772', { rough: 0.86, metal: 0.08, flat: false });
  enamel.map = map;
  mesh(g, face, enamel, 'slave1-face-pilot');
  mesh(g, lenses, new THREE.MeshBasicMaterial({ map, toneMapped: false, fog: false }), 'slave1-red-instruments');
  for (const [x, y] of [[-0.127, 0.225], [-0.127, 0.30], [-0.127, 0.37], [-0.145, 0.444], [0.28, 0.406], [0.235, 0.119], [-0.39, 0.188]]) {
    drum(into.bezel, f.p(x, y, 0.01), f.axes, 0.024, 0.017, 16, false);
    ring(into.coaming, f.p(x, y, 0.027), f.axes, 0.017, 0.024, 16);
    dome(into.knob, f.p(x, y, 0.025), f.axes, 0.018, 0.012, 16, 3);
    disc(into.steel, f.p(x, y, 0.038), f.axes, 0.007, 10);
  }
  for (const [x, y] of [[-0.438, 0.084], [-0.34, 0.44], [-0.213, 0.51], [0.216, 0.512], [0.378, 0.402], [0.445, 0.091]]) {
    dome(into.steel, f.p(x, y, 0.012), f.axes, 0.01, 0.006, 8, 1);
  }

  const radius = SCOPE.r;
  const scope = part(g, 'slave1-scope', f.p(...SCOPE.at, 0.009));
  scope.quaternion.copy(f.quaternion);
  own.scope = display(new THREE.CircleGeometry(radius, 48), 1, 1, 512);
  scope.add(own.scope.screen);
  const rim0 = bin();
  const bezelLip = 0.017;
  lathe(rim0, [0, 0, 0], LOCAL, bent([[radius * 1.19, -0.006], [radius * 1.19, bezelLip], [radius, bezelLip], [radius, 0]], 0.008), 56);
  mesh(scope, rim0, M.bezel, 'slave1-scope-bezel');
  const lip = bin();
  ring(lip, [0, 0, bezelLip + 0.001], LOCAL, radius * 1.163, radius * 1.184, 40);
  mesh(scope, lip, M.coaming, 'slave1-scope-machined-edge');
  own.sweep = new THREE.Mesh(new THREE.PlaneGeometry(radius * 0.87, radius * 0.012), new THREE.MeshBasicMaterial({ color: '#EA694B', transparent: true, opacity: 0.27, toneMapped: false, fog: false }));
  own.sweep.geometry.translate(radius * 0.435, 0, 0);
  own.sweep.position.z = 0.003;
  scope.add(own.sweep);
  own.pulse = new THREE.Mesh(new THREE.RingGeometry(radius * 0.8, radius * 0.87, 40), new THREE.MeshBasicMaterial({ color: LAMP.yellow, transparent: true, opacity: 0, toneMapped: false, fog: false, depthWrite: false }));
  own.pulse.position.z = 0.005;
  own.pulse.visible = false;
  scope.add(own.pulse);

  // The common brow is curved. The second station has a low bank within the same casting.
  for (let i = 0; i < 20; i += 1) {
    const sill = (j, front) => {
      const x = reach * (j / 10 - 1);
      const rise = x > 0 ? 0.03 : 0.13;               // lower to port, clear of the second station's bank
      return [x, y1 + 0.035 + x * x * rise + (front ? 0 : 0.13), z1 + 0.04 + (front ? 0 : 0.43 - x * x * 0.14)];
    };
    const [a, b] = [sill(i, true), sill(i + 1, true)];
    const [c, d] = [sill(i, false), sill(i + 1, false)];
    quad(into.gunmetal, [a, b, d, c], [0, 1, 0]);
    quad(into.rib, [c, d, [d[0], d[1] - 0.083, d[2]], [c[0], c[1] - 0.083, c[2]]], [0, 0, 1]);
    bar(into.coaming, c, d, 0.02, 6);
  }
  const second = frameOf([0.59, y1 + 0.083, z1 + 0.098], -0.74, Math.PI);
  edged(into.gunmetal, into.rib, rounded(0.74, 0.199, 0.048), second, -0.059, 0.016, 0.028, 0.95);
  for (const x of [-0.25, -0.13, -0.01, 0.11]) {
    drum(into.bezel, second.p(x, 0.027, 0.032), second.axes, 0.028, 0.013, 14);
    dome(into.knob, second.p(x, 0.027, 0.046), second.axes, 0.024, 0.009, 14, 2);
  }
  const run = bin();
  lampRow(run, second.p(-0.25, -0.046, 0.033), second.p(0.23, -0.046, 0.033), 18, 0.014, second.axes[2], 0.006);
  mesh(g, run, lit('#B04F35'), 'slave1-second-status');
  for (const x of [0.22, 0.285]) {
    block(into.recess, second.p(x, 0.028, 0.034), second.axes, [0.018, 0.024, 0.01]);
    block(into.steel, second.p(x, 0.028, 0.045), second.axes, [0.013, 0.015, 0.007], ['-w']);
  }

  // The warning lamp on its stalk beside the instrument arch (32).
  const mid = (LAYOUT.pilot[0] + LAYOUT.second[0]) / 2;
  const stalk = part(g, 'slave1-alarm-mount', [mid, CONSOLE.lip + 0.36, CONSOLE.ledge + 0.02]);
  const stem = bin();
  bar(stem, [0, -0.36, 0.12], [0, -0.04, 0.01], 0.016, 6);
  mesh(stalk, stem, M.gunmetal, 'slave1-alarm-stalk');
  const head = part(stalk, 'slave1-alarm');
  const toward = unit([LAYOUT.pilot[0] - mid, HELM.eye[1] - stalk.position.y, HELM.eye[2] - stalk.position.z]);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...toward));
  const housing = bin();
  lathe(housing, [0, 0, 0], LOCAL, bent([[0, -0.06], [0.05, -0.06], [0.05, -0.04], [0.056, -0.034], [0.056, -0.012], [0.05, -0.006], [0.05, 0.022], [0.036, 0.022], [0.036, 0.008]], 0.008), 24);
  mesh(head, housing, M.gunmetal, 'slave1-alarm-housing');
  own.alarm = new THREE.Mesh(lensOf(0.036, 0.011), lit('#3A0E0A'));
  own.alarm.material.map = canvasTex(64, 64, (pen, w, h) => {
    const lens = pen.createRadialGradient(w * 0.41, h * 0.37, 0, w / 2, h / 2, w / 2);
    lens.addColorStop(0, '#FFF2D8');
    lens.addColorStop(0.48, '#DD9D89');
    lens.addColorStop(0.83, '#684038');
    lens.addColorStop(1, '#241511');
    pen.fillStyle = lens;
    pen.fillRect(0, 0, w, h);
  });
  own.alarm.material.toneMapped = false;
  own.alarm.position.z = 0.019;
  head.add(own.alarm);

  // The nav keypad at the pilot's right, on the ledge (frame 33): its keys and three lamps.
  const nav = part(g, 'slave1-nav', onLedge(-0.955, 0.63, 0.017));
  nav.quaternion.copy(ledge);
  const body = bin();
  const navKeys = bin();
  cube(body, [0, 0, 0.012], [0.2, 0.16, 0.024], ['-w']);
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 3; j += 1) cube(navKeys, [-0.06 + i * 0.045, -0.05 + j * 0.04, 0.03], [0.032, 0.028, 0.014], ['-w']);
  mesh(nav, body, M.gunmetal, 'slave1-nav-body');
  mesh(nav, navKeys, M.coaming, 'slave1-nav-keys');
  own.navLamps = [];
  for (let i = 0; i < 3; i += 1) {
    const lamp = new THREE.Mesh(lensOf(0.011, 0.004), lit('#3A0E0A'));
    lamp.position.set(0.075, -0.05 + i * 0.04, 0.0255);
    nav.add(lamp);
    own.navLamps.push(lamp);
  }

  // The seismic charge, between the seats on the ledge: a toggle under a red guard, and its lamp.
  const seismic = part(g, 'slave1-seismic', onLedge(mid, 0.45));
  seismic.quaternion.copy(ledge);
  const base = bin();
  cube(base, [0, 0, 0.012], [0.1, 0.13, 0.024], ['-w']);
  mesh(seismic, base, M.gunmetal, 'slave1-seismic-base');
  own.toggle = new THREE.Group();
  own.toggle.position.set(0, -0.01, 0.024);
  seismic.add(own.toggle);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.06, 6), M.steel);
  lever.rotation.x = Math.PI / 2;
  lever.position.z = 0.03;
  own.toggle.add(lever);
  own.toggle.rotation.x = -0.5;
  own.guard = new THREE.Group();
  own.guard.position.set(0, -0.055, 0.024);
  seismic.add(own.guard);
  const cover = bin();
  const [outer, hollow] = [[0.036, 0.054, 0.016], [0.031, 0.049, 0.012]].map(([x, z, r]) => bent([[x, 0], [x, z], [-x, z], [-x, 0]], r, 4));
  const along = (k, [x, z]) => [x, k * 0.11, z];
  moulding(cover, 1, along, outer);
  moulding(cover, 1, along, [...hollow].reverse());
  for (const k of [0, 1]) for (let i = 1; i < outer.length; i += 1) quad(cover, [outer[i - 1], outer[i], hollow[i], hollow[i - 1]].map((p) => along(k, p)), [0, k ? 1 : -1, 0]);
  mesh(own.guard, cover, dressed(std('#B3271C', { rough: 0.45 }), 'plastic', 0.2, [1, 2, 1.2], { mirror: 0.3, chips: 0.012 }), 'slave1-seismic-guard');
  own.armLamp = new THREE.Mesh(lensOf(0.012, 0.004), lit('#3A0E0A'));
  own.armLamp.position.set(0.035, 0.045, 0.0255);
  seismic.add(own.armLamp);
}

///////////////
// The walls
///////////////

// The tall red display at the side of the pilot's station (26, 31).
function sideDisplay(g, own, into) {
  const [y0, y1] = DISPLAY.y;
  const tall = y1 - y0;
  const f = frameOf([DISPLAY.x, (y0 + y1) / 2, DISPLAY.z], 0, Math.PI / 2 + DISPLAY.turn);
  const { axes } = f;
  edged(into.gunmetal, into.gunmetal, rounded(DISPLAY.wide + 0.12, tall + 0.14, 0.04), f, -0.1, -0.016, 0, 0.95);
  // The screen's surround: a moulded frame that rolls down to the glass.
  const [glassEdge, frameEdge] = [rounded(DISPLAY.wide - 0.004, tall - 0.004, 0.006), rounded(DISPLAY.wide + 0.07, tall + 0.09, 0.035)];
  const wide = 0.04;
  moulding(into.rib, glassEdge.length, (k, [out, up]) => {
    const [a, b] = [glassEdge[k % glassEdge.length], frameEdge[k % glassEdge.length]];
    return f.p(a[0] + (b[0] - a[0]) * (out / wide), a[1] + (b[1] - a[1]) * (out / wide), up);
  }, bent([[wide, 0], [wide, 0.022], [0, 0.022], [0, 0.006]], 0.012));
  for (const s of [-1, 1]) for (const y of [-0.3, 0.3]) block(into.rib, f.p(s * (DISPLAY.wide / 2 + 0.05), y, 0.02), axes, [0.02, 0.1, 0.03]);
  const screen = part(g, 'slave1-sensor-screen', f.p(0, 0, 0.01));
  screen.quaternion.copy(f.quaternion);
  own.wall = display(new THREE.PlaneGeometry(DISPLAY.wide, tall), DISPLAY.wide, tall, 384);
  screen.add(own.wall.screen);
  const leds = { green: bin(), red: bin() };
  for (let k = 0; k < 8; k += 1) {
    const s = k % 2 ? 1 : -1;
    cube(leds[hash(k, 3) < 0.5 ? 'green' : 'red'], f.p(s * (DISPLAY.wide / 2 + 0.1), -0.5 + k * 0.14, 0.004), [0.014, 0.014, 0.014]);
  }
  mesh(g, leds.green, lit('#4AE06A'), 'slave1-wall-leds-green');
  mesh(g, leds.red, lit(LAMP.red), 'slave1-wall-leds-red');

  for (const side of [-1, 1]) {
    const z = DISPLAY.z + side * 0.24;
    tube(into.coaming, [[-1.10, 5.36, z], [-1.04, 5.15, z], [-0.99, 5.03, z + 0.14]], 0.017, 8);
  }
}

function finishPlate(pen, w, h) {
  plate(pen, w, h);
  pen.strokeStyle = '#454844';
  pen.lineWidth = w * 0.005;
  pen.strokeRect(w * 0.02, h * 0.025, w * 0.96, h * 0.95);
  for (let i = 0; i < 160; i += 1) {
    const t = hash(i, 11);
    const edge = hash(i, 14) * 0.045;
    const a = [[t, edge], [t, 1 - edge], [edge, t], [1 - edge, t]][i % 4];
    const size = (0.002 + hash(i, 15) ** 4 * 0.016) * w;
    pen.fillStyle = i % 5 ? '#595852' : '#928A7B';
    pen.beginPath();
    pen.moveTo(a[0] * w - size, a[1] * h);
    pen.lineTo(a[0] * w - size * 0.4, a[1] * h - size * 0.6);
    pen.lineTo(a[0] * w + size, a[1] * h - size * 0.2);
    pen.lineTo(a[0] * w + size * 0.5, a[1] * h + size);
    pen.closePath();
    pen.fill();
  }
}

// The second station's fold-out control (28, 30): machined lip, inset keys and a detachable keypad.
function keyPanel(g, own, M) {
  own.radio = part(g, 'slave1-comms', [0.972, 5.22, 4.78]);
  own.radio.rotation.set(-0.49, -1.89, 0, 'YXZ');
  const unit = own.radio;
  const housing = bin();
  const trim = bin();
  const dark = bin();
  const caps = bin();
  const face = bin();
  const f = frameOf([0, 0, 0]);
  const rim = edged(housing, trim, rounded(0.50, 0.40, 0.048), f, -0.072, -0.012, 0.008, 0.95, false);
  flat(face, rim, [], (x, y) => [x, y, 0.008], [0, 0, 1], (x, y) => [0.5 + x / 0.5, 0.5 + y / 0.4]);
  const material = std('#FFFFFF', { rough: 0.67, metal: 0.16 });
  material.map = canvasTex(640, 512, finishPlate);
  mesh(unit, face, material, 'slave1-key-panel-enamel');
  edged(housing, trim, rounded(0.305, 0.266, 0.024), frameOf([-0.062, 0.013, 0.012]), 0, 0.013, 0.022, 0.94);
  cube(dark, [-0.125, 0.019, 0.036], [0.125, 0.209, 0.008], ['-w']);
  for (let row = 0; row < 5; row += 1) for (const x of [-0.151, -0.099]) {
    const y = 0.1 - row * 0.041;
    cube(dark, [x, y, 0.041], [0.047, 0.037, 0.009], ['-w']);
    edged(caps, caps, rounded(0.036, 0.027, 0.0035), frameOf([x, y, 0.046]), 0, 0.002, 0.0055, 0.84, true, 0.001);
  }
  for (const x of [-0.034, 0.027]) for (const y of [0.071, 0.003]) {
    drum(dark, [x, y, 0.036], LOCAL, 0.024, 0.028, 14);
    disc(trim, [x, y, 0.065], LOCAL, 0.017, 14);
    cube(dark, [x, y + 0.007, 0.065], [0.003, 0.012, 0.002], ['-w']);
  }
  edged(dark, trim, rounded(0.101, 0.042, 0.008), frameOf([-0.002, -0.057, 0.036]), 0, 0.006, 0.01, 0.93);
  edged(dark, dark, rounded(0.084, 0.029, 0.004), frameOf([-0.002, -0.057, 0.047], -0.22), 0, 0.003, 0.008, 0.94);
  const tilt = frameOf([0.139, -0.008, 0.023], 0, -0.35);
  edged(dark, trim, rounded(0.094, 0.252, 0.019), tilt, -0.015, 0.008, 0.012, 0.92);
  for (let i = 0; i < 6; i += 1) for (const x of [-0.019, 0.019]) {
    block(caps, tilt.p(x, 0.087 - i * 0.031, 0.017), tilt.axes, [0.014, 0.011, 0.004], ['-w']);
  }
  block(caps, tilt.p(0, -0.105, 0.017), tilt.axes, [0.031, 0.012, 0.004], ['-w']);
  for (const x of [-0.212, 0.207]) for (const y of [-0.155, 0.156]) {
    dome(trim, [x, y, 0.01], LOCAL, 0.009, 0.005, 10, 1);
    cube(dark, [x, y, 0.015], [0.012, 0.003, 0.002], ['-w']);
  }
  for (const x of [-0.156, 0.135]) cube(housing, [x, 0.2, -0.051], [0.07, 0.04, 0.09]);
  tube(trim, [[-0.17, -0.18, -0.027], [-0.17, -0.23, -0.002], [-0.14, -0.246, 0.016],
    [0.151, -0.246, 0.016], [0.181, -0.228, -0.002], [0.181, -0.18, -0.027]], 0.014, 10);
  ring(trim, [0.036, -0.026, -0.074], [[-1, 0, 0], [0, 1, 0], [0, 0, -1]], 0.064, 0.075, 22);
  cube(housing, [0.052, -0.022, -0.096], [0.126, 0.12, 0.043]);
  mesh(unit, housing, M.gunmetal, 'slave1-key-panel-housing');
  mesh(unit, trim, M.coaming, 'slave1-key-panel-trim');
  mesh(unit, dark, M.knob, 'slave1-key-panel-mechanics');
  mesh(unit, caps, dressed(std('#D9C096', { rough: 0.5, emissive: '#F2D6A7', ei: 0.38 }), 'plastic', 0.2, [1, 2, 1], { mirror: 0.2, grime: 0.45 }), 'slave1-key-panel-keys');

  const arm = bin();
  tube(arm, [[0.88, 5.1, 4.84], [1.041, 5.04, 4.91], [1.104, 4.99, 4.93]], 0.029, 10);
  cube(arm, [1.084, 5.006, 4.935], [0.086, 0.112, 0.168]);
  mesh(g, arm, M.steel, 'slave1-comms-arm');
  own.comms = display(new THREE.PlaneGeometry(0.286, 0.031), 0.286, 0.031, 512);
  own.comms.screen.position.set(-0.032, 0.154, 0.011);
  unit.add(own.comms.screen);
  own.commsLamp = new THREE.Mesh(lensOf(0.008, 0.003), lit('#3A0E0A'));
  own.commsLamp.position.set(-0.19, 0.153, 0.012);
  unit.add(own.commsLamp);
}

function walls(g, into, M) {
  // The porthole: a heavy round frame on the port wall, its ring of bolts, and its glass.
  const p = rim(Math.asin(((PORT.y - POD.mid) / POD.up) ** (POD.power / 2)));
  const n = p.n;
  const pa = [[0, 0, 1], unit([n[1], -n[0], 0]), n];
  const pc = [p.x, p.y, PORT.z];
  const off = (k) => [0, 1, 2].map((d) => pc[d] + n[d] * k);
  lathe(into.gunmetal, pc, pa, bent([[PORT.r + 0.08, 0], [PORT.r + 0.08, 0.06], [PORT.r + 0.02, 0.06]], 0.018), 48);
  lathe(into.rib, pc, pa, bent([[PORT.r + 0.027, 0.055], [PORT.r + 0.027, 0.068], [PORT.r - 0.004, 0.068], [PORT.r - 0.004, 0.045]], 0.006), 48);
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * TAU;
    const c = [0, 1, 2].map((d) => pc[d] + n[d] * 0.06 + (PORT.r + 0.052) * (Math.cos(a) * pa[0][d] + Math.sin(a) * pa[1][d]));
    dome(into.steel, c, pa, 0.012, 0.01, 6, 1);
  }
  const lens = bin();
  dome(lens, off(0.047), pa, PORT.r, 0.018, 48, 5);
  mesh(g, lens, std('#0C0E12', { rough: 0.25, metal: 0.6 }), 'slave1-porthole-glass');     // a dark fitting, not a window (27, 30)

  // The head of the ladder, where it comes up through the hatch against the aft wall: its rails on
  // up to grab, joined over the top, and their brackets to the wall.
  const ladder = part(g, 'slave1-ladder-head', [LAYOUT.ladder.x - 0.05, DECK, POD.z[0] + 0.1]);
  const rails = bin();
  const half = LAYOUT.ladder.rails / 2;
  for (const s of [-1, 1]) tube(rails, [[s * half, -0.5, 0], [s * half, 0.95, 0], [s * half, 1.05, 0.06]], 0.022, 8);
  tube(rails, [[-half, 1.05, 0.06], [half, 1.05, 0.06]], 0.022, 8);
  for (let k = 0; k < 2; k += 1) bar(rails, [-half, -0.3 + k * 0.3, 0], [half, -0.3 + k * 0.3, 0], 0.016, 6);
  for (const s of [-1, 1]) cube(rails, [s * half, 0.5, -0.05], [0.05, 0.06, 0.1]);
  mesh(ladder, rails, M.steel, 'slave1-ladder-head-rails');
}

///////////////
// Building
///////////////

function woven(colour, tile) {
  const material = std('#FFFFFF', { rough: 0.93, flat: false });
  material.map = canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = colour;
    pen.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      for (let x = y % 8; x < w; x += 8) {
        pen.fillStyle = 'rgba(200, 191, 171, ' + (0.04 + hash(x, y) * 0.15) + ')';
        pen.fillRect(x, y, 6, 2);
        pen.fillStyle = 'rgba(14, 11, 10, 0.26)';
        pen.fillRect(x + 5, y + 2, 3, 2);
      }
    }
  });
  material.map.wrapS = material.map.wrapT = THREE.RepeatWrapping;
  material.userData.metres = tile;
  return material;
}

// How the pod's surfaces wear: photographed sets over the colours they have, under a working ship's
// grime. One named here is dressed before the kit's mesh() sees it, which leaves it so.
const WORN = { ship: 'slave1', room: 'room', ahead: 0, dirt: '#2A231C', scale: 1.3, grime: 0.32, chips: 0, relief: 0.15, spread: 0.2, contrast: 1.2, mirror: 0.2, bare: '#8A8A86' };
function dressed(material, set, setScale, setStrength, more = {}) {
  material.flatShading = false;
  return wear(material, { ...WORN, set, setScale, setStrength, ...more });
}

export function build({ zones }) {
  const g = zones.cockpit;
  const own = { now: 0, jumpAt: null, plotAt: -99, openAt: -99, seismicAt: -99, seismic: false, seats: makeSeats() };
  const liner = std('#FFFFFF', { rough: 0.76, metal: 0.12, flat: false });
  liner.map = canvasTex(1024, 1024, lining);
  liner.map.wrapS = liner.map.wrapT = THREE.RepeatWrapping;
  liner.normalMap = relief(canvasTex(512, 512, (pen, w, h) => lining(pen, w, h, false)).image, { strength: 6, wrap: true });   // the plates, not their scuffs
  if (liner.normalMap) liner.normalMap.wrapS = liner.normalMap.wrapT = THREE.RepeatWrapping;
  const M = {
    lining: dressed(liner, 'steel', 0.9, [0.5, 0.8, 1], { mirror: 0.35, fill: 2.4 }),
    deck: surfaces().deck,
    panel: dressed(std('#26282C', { rough: 0.72, metal: 0.2 }), 'steel', 1.0, [0.55, 0.9, 1], { mirror: 0.3, fill: 2.2 }),
    rib: dressed(std('#282A2B', { rough: 0.62, metal: 0.3 }), 'steel', 0.7, [0.6, 1, 1], { mirror: 0.4, chips: 0.005 }),
    gunmetal: dressed(std('#1B1C1D', { rough: 0.66, metal: 0.25 }), 'plastic', 0.4, [1, 2.4, 1.4], { mirror: 0.35, chips: 0.004 }),
    recess: std('#202123', { rough: 0.81, metal: 0.13 }),
    bezel: dressed(std('#222427', { rough: 0.5, metal: 0.45 }), 'metal', 0.25, [1, 1.4, 1], { mirror: 0.5 }),
    steel: dressed(std('#474B4C', { rough: 0.5, metal: 0.5 }), 'metal', 0.3, [1, 1.4, 1], { mirror: 0.55, chips: 0.004 }),
    seat: dressed(std('#36343A', { rough: 0.72 }), 'leather', 0.42, [0.8, 3.2, 1.6], { mirror: 0.35 }),
    sleeve: dressed(woven('#796044', 0.12), 'canvas', 0.14, [0.8, 2, 0.6], { mirror: 0 }),
    harness: dressed(woven('#57524D', 0.095), 'canvas', 0.1, [0.8, 2.2, 0.6], { mirror: 0 }),
    disc: dressed(std('#3E3C41', { rough: 0.72 }), 'leather', 0.36, [0.8, 3.2, 1.6], { mirror: 0.35 }),
    knob: dressed(std('#343536', { rough: 0.55, metal: 0.1 }), 'plastic', 0.2, [1, 2.4, 1.4], { mirror: 0.4 }),
    coaming: dressed(std('#303131', { rough: 0.5, metal: 0.5 }), 'metal', 0.3, [1, 1.4, 1], { mirror: 0.5 }),
  };
  const bins = () => Object.fromEntries(['rib', 'panel', 'gunmetal', 'recess', 'bezel', 'steel', 'knob', 'coaming'].map((key) => [key, bin()]));
  const fit = (group, into) => {
    for (const [key, gathered] of Object.entries(into)) mesh(group, gathered, M[key], group.name + '-' + key);
  };

  g.add(new THREE.HemisphereLight('#AABDCF', '#45404A', 1.04));
  own.lights = {};
  const pod = part(g, 'slave1-cockpit-pod');
  own.pivot = part(g, 'slave1-station-pivot', STATION_PIVOT);
  const station = part(own.pivot, 'slave1-station', STATION_PIVOT.map((v) => -v));
  const chairs = part(station, 'slave1-cockpit-seats');
  const dash = part(station, 'slave1-cockpit-instruments');
  for (const [parent, key, colour, power, reach, at] of [
    [pod, 'roof', '#E1E7F0', 4.2, 3.8, [0.11, 6.47, 4.8]],
    [station, 'wash', '#DA8577', 0.58, 2.55, [-0.53, 5.65, 4.96]],
  ]) {
    const lamp = new THREE.PointLight(colour, power, reach, 1.6);
    lamp.position.set(...at);
    parent.add(lamp);
    own.lights[key] = { lamp, power, colour: new THREE.Color(colour) };
  }

  const fixed = bins();
  shell(pod, own, fixed, M);
  roof(pod, own, fixed);
  walls(pod, fixed, M);
  fit(pod, fixed);

  const bearings = part(g, 'slave1-seat-bearings');
  const mounts = bins();
  for (const at of [LAYOUT.pilot, LAYOUT.second]) mount(at, mounts);
  fit(bearings, mounts);
  chair(chairs, 'slave1-pilot-seat', LAYOUT.pilot, M, true);
  chair(chairs, 'slave1-rear-seat', LAYOUT.second, M, false);

  const instruments = bins();
  panel(dash, own, instruments, M);
  sideDisplay(dash, own, instruments);
  fit(dash, instruments);
  keyPanel(dash, own, M);
  own.sticks = yoke(dash, 'slave1-flight-sticks', [LAYOUT.pilot[0], CONSOLE.lip - 0.015, 5.12], M, true);
  yoke(dash, 'slave1-second-yoke', [LAYOUT.second[0], CONSOLE.lip - 0.04, 5.065], M, false);
  own.pivot.rotation.x = RECLINE;
  return own;
}

///////////////
// Controls
///////////////

const there = (p) => Math.sin(Math.PI * Math.min(1, Math.max(0, p)));
const ease = (p) => {
  const k = Math.min(1, Math.max(0, p));
  return k * k * (3 - 2 * k);
};

export const controls = [
  {
    id: 'cockpit-seat',
    part: 'slave1-pilot-seat',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit",
    seat: seatAt('cockpit-seat', RECLINE),
  },
  {
    id: 'cockpit-rear',
    part: 'slave1-rear-seat',
    kind: 'seat',
    act: 'sit',
    label: 'Second seat: sit',
    seat: seatAt('cockpit-rear', RECLINE),
  },
  {
    id: 'cockpit-launch',
    part: 'slave1-flight-sticks',
    kind: 'lever',
    act: 'depart',
    label: 'Flight controls: lift off, swing upright and jump',
    seconds: 0.6,
    move: (p, own) => {
      if (own?.sticks) own.sticks.rotation.x = 0.3 * there(p);
    },
  },
  {
    id: 'cockpit-home',
    part: 'slave1-nav',
    kind: 'switch',
    act: 'home',
    label: 'Nav computer: plot the course home',
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.navLamps) return;
      if (p < 0.05) own.plotAt = own.now;
      own.navLamps.forEach((lamp, i) => lamp.material.color.set(p * 3 > i ? LAMP.key : '#3A0E0A'));
    },
  },
  { id: 'cockpit-sessions', part: 'slave1-sensor-screen', kind: 'screen', act: 'sessions', label: 'Red display: every session', seconds: 0.4 },
  {
    id: 'cockpit-reply',
    part: 'slave1-comms',
    kind: 'console',
    act: 'reply',
    label: 'Comms: answer the waiting session',
    seconds: 0.4,
    move: (p, own) => {
      if (!own?.commsLamp) return;
      if (p < 0.05) own.openAt = own.now;
      own.commsLamp.material.color.set(p < 1 ? LAMP.yellow : '#3A0E0A');
      own.radio.rotation.y = -1.89 + 0.15 * there(p);
    },
  },
  {
    id: 'cockpit-alarm',
    part: 'slave1-alarm',
    kind: 'button',
    act: 'sessions',
    label: 'Warning lamp: lit red while a session waits on you',
    seconds: 0.3,
    move: (p, own) => {
      if (own?.alarm) own.alarm.position.z = 0.012 - 0.012 * there(p);
    },
  },
  { id: 'cockpit-scanner', part: 'slave1-scope', kind: 'screen', act: 'scanner', label: 'Targeting scope: look outside', seconds: 0.4 },
  {
    id: 'cockpit-seismic',
    part: 'slave1-seismic',
    kind: 'switch',
    label: 'Seismic charge: arm or make safe',
    seconds: 0.8,
    move: (p, own, state) => {
      if (!own?.guard) return;
      const on = !!state?.on;
      if (p < 0.05 || own.seismic !== on) {
        own.seismic = on;
        own.seismicAt = own.now;
      }
      const lift = on ? ease(p * 1.6) : 1 - ease(p * 1.6 - 0.6);
      const flip = on ? ease(p * 2 - 0.8) : 1 - ease(p * 2);
      own.guard.rotation.x = -1.9 * lift;
      own.toggle.rotation.x = -0.5 + flip;
    },
  },
  { id: 'cockpit-ladder', part: 'slave1-ladder-head', kind: 'ladder', act: 'go', label: 'Ladder: down to the hold', to: { ...LADDER.down, seconds: 2.6, how: 'climb' } },
];

///////////////
// Every frame aboard
///////////////

// The displays are drawn again only when what they show changes: the wall display's outline as the
// hull swings, and its sessions; the scope's contacts and the seismic charge; the comms. The scope
// sweeps; the warning lamp flashes while a session waits; the key strip stands at a glow on the pad
// and comes up as the ship spools; the red wash pulses with the alarm; and the jump washes the pod
// with the shared hyperdrive's light.
export function idle(t, own, drive = {}, all = {}) {
  if (!own?.lights) return;
  own.now = t;
  const phase = drive.phase ?? 'docked';
  const alarm = !!drive.cloister;
  const flying = ['lift', 'jump', 'drop', 'land'].includes(phase);
  const k = all.stand ?? 0;
  const pitch = stationPitch(k);
  if (own.pivot.rotation.x !== pitch) {
    own.pivot.rotation.x = pitch;
    for (const [id, seat] of Object.entries(own.seats)) Object.assign(seat, seatAt(id, pitch));
  }

  // The hyperdrive: what it is doing, how far through the jump the ship is, and the jump's light.
  const now = reading(own, drive, t);

  // The scope sweeps, quicker in flight.
  if (own.sweep) own.sweep.rotation.z = -t * (flying ? 2.2 : 1.1);

  // The key strip: a standby glow on the pad, full as the ship spools.
  const spool = phase === 'docked' ? 0 : phase === 'lift' && (drive.outside ?? 'hangar') === 'hangar' ? Math.min(1, ((drive.flight ?? 0) * 5) / 1.5) : 1;
  const glow = 0.70 + 0.3 * spool;
  if (own.keys && own.keyLevel !== glow) {
    own.keyLevel = glow;
    own.keys.material.color.copy(own.keyColour).multiplyScalar(glow);
  }

  // The warning lamp, flashing while a session waits on the owner.
  const flash = alarm && (t * 2.4) % 1 < 0.55;
  own.alarm.material.color.set(flash ? '#FF3D24' : alarm ? '#67180F' : '#BA2418');

  // The seismic charge: its lamp, and a ring pulsing on the targeting scope while it is armed.
  const armed = own.seismic;
  own.armLamp.material.color.set(armed ? ((t * 3) % 1 < 0.5 ? '#FF3B2E' : '#7A1A10') : '#3A0E0A');
  if (own.pulse) {
    own.pulse.visible = armed;
    if (armed) {
      const swell = (t * 0.9) % 1;
      own.pulse.scale.setScalar(0.4 + 0.6 * swell);
      own.pulse.material.opacity = 0.9 * (1 - swell);
    }
  }

  // Light: the red wash brighter in flight and pulsing while a session waits; the jump lights the
  // pod from outside, in the shared hyperdrive's light.
  const sky = now.sky;
  BLUE.set(sky.color);
  const { roof, wash } = own.lights;
  const pulse = alarm ? 0.5 + 0.5 * Math.sin(t * 2.4 * TAU) : 0;
  const departure = phase === 'lift' && drive.outside === 'hangar' ? spool : 0;
  wash.lamp.intensity = wash.power * (0.8 + 0.3 * spool) * (1 + 0.7 * pulse) + 3 * sky.amount;
  wash.lamp.color.copy(wash.colour).lerp(BLUE, sky.amount);
  roof.lamp.intensity = roof.power + 4 * sky.amount + 1.6 * departure;
  roof.lamp.color.copy(roof.colour).lerp(BLUE, sky.amount);
  if (departure) roof.lamp.color.lerp(WARM, departure * 0.42);

  // The displays, drawn again only when what they show changes.
  const sessions = drive.sessions ?? [];
  const banner = t - own.plotAt < BANNER ? 'HOME' : '';
  const turning = k > SETTLED && k < 1 - SETTLED;
  const shownK = turning ? Math.round(k * 60) / 60 : k < 0.5 ? 0 : 1;
  const view = { now, sessions, empty: !!drive.empty, alarm, banner, k: shownK, out: phase !== 'docked', seismic: armed ? 'armed' : t - own.seismicAt < BANNER ? 'safe' : '' };
  repaint(own.wall, JSON.stringify([now.key, shownK, view.empty, alarm, banner, sessions.map((entry) => [entry.key, entry.name, entry.status, Number.isFinite(entry.ctx) ? Math.round(entry.ctx) : null])]), drawWall, view);
  repaint(own.scope, [view.seismic, view.out].join('|'), drawScope, view);
  const waiting = alarm ? (sessions.find((entry) => entry.status === 'blocked')?.name ?? '') : '';
  const open = t - own.openAt < BANNER;
  repaint(own.comms, [waiting, open].join('|'), drawComms, { waiting, open });
}

// What is built round the hull outside while boarding: nothing; hold.js builds the doorway's glow.
export function cockpit() {
  return {};
}