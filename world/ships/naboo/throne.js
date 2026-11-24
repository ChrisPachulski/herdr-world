// The throne room, the last room aft, where the Queen travels and greets her visitors, as The
// Phantom Menace shows it (frames 27 to 30): a warm cream room, softly lit, under a ceiling of
// broad curved ribs that sweep down into the walls, unevenly, one side steeper than the other, with
// three rectangular skylights in a line down the smooth spine between them. A long built-in bench
// runs along each long wall: a maroon cushion and a maroon back tufted in long channels, a cream
// panel over the back with three small slanted lamps on each of its sections, and over that a long
// lit strip under a cream hood. At the aft end, against a plain cream wall with a broad arch
// moulded in it, the Queen's silver high-backed seat with a big curved wing at each side stands on
// a low round dark dais. The floor is mid-grey with curved lines inlaid in it and a plain white
// disc at its middle, where the transmissions stand.
//
// The room is entered from the passage through a wide round-headed arch, three slanted lit slots
// on each of its jambs, and behind the arch a tall oval door in a dark surround, its two pale
// leaves sliding apart into the wall. They rest open, a click shuts them, and they open on their
// own for anyone who walks up to them. On the white disc a full-size, pale blue-white, scan-lined
// figure flickers up when the disc is worked: Governor Bibble's transmission, robed under a high
// stiff collar, bald over the crown with his hair to the sides and a full beard, his hands clasped;
// no face is modelled and no projector shows. While a session waits on the owner the disc's rim
// pulses as an incoming transmission. The throne can be sat on, looking down the room to the doors.
//
// The passage's side of the doorway (its end wall round the opening) is corridor.js's; this file
// builds the door's surround from there aft, the arch and the oval door's leaves.
//
// Everything is in the room's coordinates (plan.js): the main deck at y = 0. design.md
// (herdr-ships/naboo, "Throne room") is the record this was built to.
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { THRONE } from './plan.js';
import { bin, quad, block, cube, rod, mesh, hitBox, seatBlocks, hash, soften, roundHead, openWall, roundel, unit, fabric, TONE, GLOWS } from './kit.js';

const TAU = Math.PI * 2;
const rect = (at, half, extra = {}) => ({ kind: 'rect', at, half, ...extra });
const ease = (p) => p * p * (3 - 2 * p);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const W = THRONE.wall;                              // the side walls, either side of the middle
const AFT = THRONE.aft;                             // the aft wall, behind the throne
const CORNICE = THRONE.cornice;                     // where the swept ribs leave the walls
const CROWN = THRONE.crown;                         // the ceiling's height along its middle
const DOOR = THRONE.doors.at;                       // the doorway's middle, on the passage's face of the wall
const [OPEN_W, OPEN_H] = THRONE.doors.span;         // the oval door's width and height
const ARCH = THRONE.arch;                           // the round-headed arch in front of it
const SLAB = DOOR[2] - 0.3;                         // the door's surround, its face toward the room
const FACE = SLAB - 0.45;                           // the room's face of the forward wall, the arch's reveal behind it
const SPLAY = 0.3;                                  // how much wider the arch is at the room's face than at the door
const LEAF_Z = DOOR[2] - 0.16;                      // the leaves' middle, inside the surround
const LEAF_D = 0.05;                                // their thickness
const OVAL = { a: OPEN_W / 2, b: 1.72 };            // the oval's half width, and its half height
const OVAL_Y = OPEN_H - OVAL.b;                     // the oval's middle over the floor; the floor cuts its foot
const TRAVEL = OVAL.a + 0.08;                       // how far a leaf slides open, wholly into its pocket
const SLIDE = 0.9;                                  // seconds to slide when worked
const RUSH = 0.5;                                   // seconds to slide open for someone walking up
const NEAR = 2.2;                                   // how near the doorway the feet open the leaves
const HIGH = 3.7;                                   // the end walls' height, up past the ceiling
const SPINE = 0.9;                                  // the smooth spine down the middle the skylights are set in
const PITCH = 0.9;                                  // the ribs' spacing along their sweep
const SKY = CROWN + 0.22;                           // the skylights' glass, up in their wells
const B = THRONE.benches;
const LAMP_PANEL = [B.back, 1.42];                  // the cream panel over the bench's back, its three lamps on it (27)
const STRIP = [1.44, 1.65];                         // the lit strip over that (27, 30)
const HOOD = B.panel;                               // the top of the cream hood over the strip
const SECTIONS = 4;                                 // the bench's back panels along its length
const DAIS = THRONE.dais;
const QZ = THRONE.queen[1] + 0.1;                   // the throne's seat, its middle
const QY = DAIS.y;                                  // the throne stands on the dais
const DISC = THRONE.disc;
const FIGURE = 1.76;                                // the hologram's height as modelled
const SIZE = 1.08;                                  // and as shown: full size and a little over, as in 28
const TURN = Math.PI * 0.8;                         // which way it faces: toward the throne, three-quarters, so the doors see its back and side as 28 does
const OUTLINE = 0.018;                              // how far its outline stands off it
const HOLO_COLOR = new THREE.Color(GLOWS.holo);
const HOLO_LIGHT = 2.2;                             // the hologram's light at full
const STRIP_LIGHT = 2.6;                            // each bench strip's lamp

///////////////
// The plan
///////////////

export const AREAS = [
  {
    id: 'throne',
    name: 'Throne room',
    zone: 'throne',
    budget: 26000,
    lights: 3,
    spawn: { at: [0, 0, FACE - 0.7], facing: 0 },
    shapes: [
      // The floor, the feet kept off the walls; the sill through the arch and the oval door, which
      // overlaps the passage's floor; and the dais's top. The white disc is flush and walked over.
      rect([0, (AFT + FACE) / 2], [W - 0.3, (FACE - AFT) / 2 - 0.3], { y: 0, holes: [{ kind: 'circle', at: DAIS.at, r: DAIS.r - 0.002 }] }),
      rect([0, (FACE - 0.35 + DOOR[2] + 0.45) / 2], [0.55, (DOOR[2] + 0.45 - (FACE - 0.35)) / 2], { y: 0 }),
      { kind: 'ring', at: DAIS.at, r0: DAIS.r - 0.302, r1: DAIS.r - 0.002, y: 0.1 },   // the dais's lower tier, a step up from the floor
      { kind: 'circle', at: DAIS.at, r: DAIS.r - 0.302, y: DAIS.y },
    ],
    blocks: [
      ...seatBlocks([THRONE.queenSeat.eye[0], THRONE.queenSeat.eye[2]], 0.9, -1),
      { at: [0, QZ - 0.1], r: 0.95 },                                           // the throne's shell, seat and pedestal, all round
      rect([0, AFT - 0.3], [DAIS.r + 0.3, 0.45]),                                // the aft wall behind the dais, which the feet stop short of   // the throne's whole base, which the feet never stand in
      ...[1, -1].map((s) => rect([s * (W - 0.3), (B.from + B.to) / 2 - 0.1], [0.3, (B.to - B.from) / 2 + 0.1])),
    ],
    anchors: {
      throne: { at: [0, DAIS.y, THRONE.queenSeat.stand[2]], facing: Math.PI },
      holo: { at: [0, 0, DISC.at[1] + 1.6], facing: 0 },
    },
  },
];
export const DOORWAYS = [
  { id: 'throne-doors', between: ['passage', 'throne'], at: DOOR, span: THRONE.doors.span, facing: 0 },
];

///////////////
// Shapes
///////////////

// A surface turned round an upright axis at [x, y, z]: `profile` is [radius, height] pairs from
// the bottom up, each face looking outward.
function turned(into, [cx, cy, cz], profile, sides = 16) {
  for (let i = 0; i < profile.length - 1; i += 1) {
    const [r0, y0] = profile[i];
    const [r1, y1] = profile[i + 1];
    const l = Math.hypot(y1 - y0, r1 - r0) || 1;
    const [nr, ny] = [(y1 - y0) / l, -(r1 - r0) / l];
    const at = (r, y, a) => [cx + Math.sin(a) * r, cy + y, cz + Math.cos(a) * r];
    const n = (a) => [Math.sin(a) * nr, ny, Math.cos(a) * nr];
    for (let k = 0; k < sides; k += 1) {
      const [a, b] = [(k / sides) * TAU, ((k + 1) / sides) * TAU];
      quad(into, [at(r0, y0, a), at(r0, y0, b), at(r1, y1, b), at(r1, y1, a)], n((a + b) / 2), undefined, [n(a), n(b), n(b), n(a)]);
    }
  }
}

// One flat triangle, turned to face `facing`.
function tri(into, a, b, c, facing) {
  let n = unit(cross(sub(b, a), sub(c, a)));
  const flip = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] < 0;
  if (flip) n = n.map((v) => -v);
  for (const p of flip ? [a, c, b] : [a, b, c]) {
    into.position.push(...p);
    into.normal.push(...n);
    into.uv.push(0, 0);
  }
}

// A flat outline, one contour of [x, y] points, at z, facing along z by `facing` (+1 or -1).
function flat(into, contour, z, facing) {
  const points = contour.map(([x, y]) => new THREE.Vector2(x, y));
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(points, [])) tri(into, [points[a].x, points[a].y, z], [points[b].x, points[b].y, z], [points[c].x, points[c].y, z], [0, 0, facing]);
}

// A curved sheet through at(u, v), u and v each from 0 to 1, in nu by nv cells, smooth shaded:
// its faces look along the cross of the u and v directions, or against it for side -1.
function sheet(into, at, nu, nv, side = 1) {
  const e = 1e-3;
  const points = [];
  const normals = [];
  for (let i = 0; i <= nu; i += 1) {
    points.push([]);
    normals.push([]);
    for (let j = 0; j <= nv; j += 1) {
      const [u, v] = [i / nu, j / nv];
      points[i].push(at(u, v));
      const du = sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v));
      const dv = sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)));
      normals[i].push(unit(cross(du, dv)).map((c) => c * side));
    }
  }
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      const n = [normals[i][j], normals[i + 1][j], normals[i + 1][j + 1], normals[i][j + 1]];
      const facing = unit([0, 1, 2].map((d) => n[0][d] + n[1][d] + n[2][d] + n[3][d]));
      quad(into, [points[i][j], points[i + 1][j], points[i + 1][j + 1], points[i][j + 1]], facing, undefined, n);
    }
  }
}

// The edge of a sheet given thickness: its outline on the front and the same on the back, joined,
// each face looking away from `centre`.
function rim(into, front, back, centre) {
  for (let i = 0; i < front.length - 1; i += 1) {
    const mid = [0, 1, 2].map((d) => (front[i][d] + front[i + 1][d]) / 2 - centre[d]);
    quad(into, [front[i], front[i + 1], back[i + 1], back[i]], mid);
  }
}

// A straight run of a convex profile along z, from z0 to z1, closed at its ends: the profile is
// [d, y] pairs, d measured in from the wall on side s (+1 the port wall at x = W, -1 starboard).
function run(into, s, profile, z0, z1) {
  const at = ([d, y], z) => [s * (W - d), y, z];
  const area = profile.reduce((sum, p, i) => {
    const q = profile[(i + 1) % profile.length];
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0);
  const turn = area > 0 ? 1 : -1;
  for (let i = 0; i < profile.length; i += 1) {
    const [p, q] = [profile[i], profile[(i + 1) % profile.length]];
    const out = [(q[1] - p[1]) * turn, -(q[0] - p[0]) * turn];
    quad(into, [at(p, z0), at(q, z0), at(q, z1), at(p, z1)], [-s * out[0], out[1], 0]);
  }
  for (let i = 1; i < profile.length - 1; i += 1) {
    tri(into, at(profile[0], z0), at(profile[i], z0), at(profile[i + 1], z0), [0, 0, -1]);
    tri(into, at(profile[0], z1), at(profile[i], z1), at(profile[i + 1], z1), [0, 0, 1]);
  }
}

// A shape given depth, its edges rounded by `bevel`, laid from `c` on three axes: the shape's x
// along u, its y along v, its depth along w (u by v is w, so its faces keep facing out).
function shaped(into, outline, depth, c, [u, v, w], bevel = 0.02) {
  let geometry = new THREE.ExtrudeGeometry(outline, { depth: Math.max(0.002, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 2, curveSegments: 8 });
  if (geometry.index) geometry = geometry.toNonIndexed();
  soften(geometry);
  const p = geometry.attributes.position.array;
  const q = geometry.attributes.normal.array;
  for (let i = 0; i < p.length; i += 3) {
    const [x, y, z] = [p[i], p[i + 1], p[i + 2] + bevel];
    into.position.push(...[0, 1, 2].map((k) => c[k] + x * u[k] + y * v[k] + z * w[k]));
    into.normal.push(...[0, 1, 2].map((k) => q[i] * u[k] + q[i + 1] * v[k] + q[i + 2] * w[k]));
    into.uv.push(0, 0);
  }
  geometry.dispose();
}

// A rectangle from [x0, y0] to [x1, y1], its corners rounded by r.
function rounded(x0, y0, x1, y1, r) {
  const shape = new THREE.Shape();
  shape.moveTo(x0 + r, y0);
  shape.lineTo(x1 - r, y0);
  shape.quadraticCurveTo(x1, y0, x1, y0 + r);
  shape.lineTo(x1, y1 - r);
  shape.quadraticCurveTo(x1, y1, x1 - r, y1);
  shape.lineTo(x0 + r, y1);
  shape.quadraticCurveTo(x0, y1, x0, y1 - r);
  shape.lineTo(x0, y0 + r);
  shape.quadraticCurveTo(x0, y0, x0 + r, y0);
  return shape;
}

// Between keyed values, eased: `keys` are [t, value] pairs in order of t.

///////////////
// The local finishes
///////////////

// What the throne's silver gives back: the room round it, warm cream with the skylights' light
// over it and the dark dais under it, so the seat reads as polished silver in a cream room (28, 29).
let roomGlass = null;
function roomShine() {
  roomGlass ??= canvasTex(256, 128, (pen, w, h) => {
    const fall = pen.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, '#C9C4B9');
    fall.addColorStop(0.3, '#A8A398');
    fall.addColorStop(0.48, '#D8D0BF');
    fall.addColorStop(0.53, '#55575C');
    fall.addColorStop(0.8, '#6A6C71');
    fall.addColorStop(1, '#2E3034');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#FFFFFF';
    for (let i = 0; i < 3; i += 1) pen.fillRect(w * (0.2 + i * 0.25), h * 0.08, w * 0.08, h * 0.06);
    pen.fillStyle = 'rgba(255, 244, 220, 0.9)';
    pen.fillRect(0, h * 0.4, w, h * 0.025);
  });
  roomGlass.mapping = THREE.EquirectangularReflectionMapping;
  return roomGlass;
}
let looks = null;
function finishes() {
  if (looks) return looks;
  const silver = std(TONE.silver, { rough: 0.2, metal: 0.9, flat: false });
  silver.envMap = roomShine();
  silver.envMapIntensity = 1.0;
  looks = {
    silver,
    frame: std('#8E9298', { rough: 0.35, metal: 0.5, flat: false }),
    surround: std('#55585E', { rough: 0.5, metal: 0.3, flat: false }),
  };
  return looks;
}

///////////////
// The ceiling
///////////////

// The ceiling across the room: from the cornice at each wall it rounds up to the crown, steeper
// on the starboard side than the port (30), as half a superellipse.
const vaultAt = (x) => {
  const u = Math.min(1, Math.abs(x) / W);
  return CORNICE + (CROWN - CORNICE) * Math.sqrt(Math.max(0, 1 - u ** (x >= 0 ? 2.0 : 2.8)));
};
// The ribs sweep across it on the slant and bend as they go, more aft on the starboard side than the
// port, so they swoop down into the walls unevenly (27, 28, 30): `skew` is how far aft a rib runs
// at x from where it crosses the middle; `depth` is how deep a rib hangs under the vault at x,
// nothing on the spine, most at the walls.
const skew = (x) => {
  const u = x / W;
  return 0.9 * u + 1.5 * u * u + 0.2 * Math.sin(3 * u);
};
const depth = (x) => (x >= 0 ? 0.3 : 0.24) * clamp((Math.abs(x) - SPINE) / (W - SPINE), 0, 1) ** 1.1;
// The underside of rib b at (x, z): a rounded lip at its leading edge, rising quickly from the vault
// to its lowest, then easing back up to the vault behind it, where the next rib's lip begins.
const LIP = 0.08;                                   // how much of a rib its rounded lip takes
const ribAt = (x, z, b) => {
  const t = clamp((z - skew(x) - b * PITCH) / PITCH, 0, 1);
  const hang = t < LIP ? (1 - LIP) ** 2 * Math.sin((Math.PI / 2) * (t / LIP)) : (1 - t) ** 2;
  return vaultAt(x) - depth(x) * hang;
};
function ribNormal(x, z, b) {
  const h = 0.01;
  const dx = (ribAt(clamp(x + h, -W, W), z, b) - ribAt(clamp(x - h, -W, W), z, b)) / (Math.min(W, x + h) - Math.max(-W, x - h));
  const dz = (ribAt(x, z + h, b) - ribAt(x, z - h, b)) / (2 * h);
  return unit([dx, -1, dz]);
}
const SKYLIGHTS = THRONE.skylights.z.map((z) => ({ z, half: THRONE.skylights.half }));
const inSkylight = (x, z) => SKYLIGHTS.some((sky) => Math.abs(x) < sky.half[0] && Math.abs(z - sky.z) < sky.half[1]);

// The swept ribs either side of the spine, side s, in cells laid along the ribs' own sweep and cut
// off at the end walls, closer together over each rib's rounded lip.
const ROWS = [0, 0.025, 0.05, 0.08, 0.18, 0.36, 0.62, 1];
function ribs(into, s) {
  const cols = 12;
  const rows = ROWS.length - 1;
  const xs = Array.from({ length: cols + 1 }, (_, i) => s * (SPINE + (W - SPINE) * (1 - (1 - i / cols) ** 1.4)));
  const first = Math.floor((AFT - 2.6) / PITCH);
  const last = Math.ceil((FACE + 2.6) / PITCH);
  const point = (x, b, t) => {
    const raw = (b + t) * PITCH + skew(x);
    const z = clamp(raw, AFT, FACE);
    return { at: [x, ribAt(x, z, b), z], raw, n: ribNormal(x, z, b) };
  };
  const out = (cells) => cells.every((c) => c.raw >= FACE) || cells.every((c) => c.raw <= AFT);
  for (let b = first; b <= last; b += 1) {
    for (let j = 0; j < rows; j += 1) {
      for (let i = 0; i < cols; i += 1) {
        const cells = [point(xs[i], b, ROWS[j]), point(xs[i + 1], b, ROWS[j]), point(xs[i + 1], b, ROWS[j + 1]), point(xs[i], b, ROWS[j + 1])];
        if (out(cells)) continue;
        const facing = unit([0, 1, 2].map((d) => cells.reduce((sum, c) => sum + c.n[d], 0)));
        quad(into, cells.map((c) => c.at), facing, undefined, cells.map((c) => c.n));
      }
    }
  }
}

// The smooth spine down the middle, the skylights' wells cut in it and their glass up in the
// wells, a white lip round each.
function spine(into) {
  const xs = [-SPINE, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, SPINE];
  const marks = [AFT, FACE, ...SKYLIGHTS.flatMap((sky) => [sky.z - sky.half[1], sky.z + sky.half[1]])].sort((a, b) => a - b);
  const zs = [];
  for (let k = 0; k < marks.length - 1; k += 1) {
    const n = Math.max(1, Math.ceil((marks[k + 1] - marks[k]) / 0.6));
    for (let i = 0; i < n; i += 1) zs.push(marks[k] + ((marks[k + 1] - marks[k]) * i) / n);
  }
  zs.push(FACE);
  const normal = (x) => ribNormal(x, 0, 0);
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let k = 0; k < zs.length - 1; k += 1) {
      const [x0, x1, z0, z1] = [xs[i], xs[i + 1], zs[k], zs[k + 1]];
      if (inSkylight((x0 + x1) / 2, (z0 + z1) / 2)) continue;
      const corners = [[x0, vaultAt(x0), z0], [x1, vaultAt(x1), z0], [x1, vaultAt(x1), z1], [x0, vaultAt(x0), z1]];
      quad(into.ceiling, corners, [0, -1, 0], undefined, [normal(x0), normal(x1), normal(x1), normal(x0)]);
    }
  }
  for (const sky of SKYLIGHTS) {
    const [hx, hz] = sky.half;
    const [z0, z1] = [sky.z - hz, sky.z + hz];
    const across = xs.filter((x) => Math.abs(x) <= hx + 1e-6);
    for (const s of [-1, 1]) quad(into.white, [[s * hx, vaultAt(s * hx), z0], [s * hx, vaultAt(s * hx), z1], [s * hx, SKY, z1], [s * hx, SKY, z0]], [-s, 0, 0]);
    for (let i = 0; i < across.length - 1; i += 1) {
      const [x0, x1] = [across[i], across[i + 1]];
      for (const [z, f] of [[z0, 1], [z1, -1]]) quad(into.white, [[x0, vaultAt(x0), z], [x1, vaultAt(x1), z], [x1, SKY, z], [x0, SKY, z]], [0, 0, f]);
    }
    quad(into.lampWhite, [[-hx, SKY, z0], [hx, SKY, z0], [hx, SKY, z1], [-hx, SKY, z1]], [0, -1, 0]);
    const lip = Math.min(vaultAt(hx), vaultAt(-hx));
    for (const s of [-1, 1]) {
      cube(into.white, 0.07, 0.1, 2 * hz + 0.14, s * (hx + 0.035), lip, sky.z, ['+v']);
      cube(into.white, 2 * hx, 0.1, 0.07, 0, lip, sky.z + s * (hz + 0.035), ['+v']);
    }
  }
}

///////////////
// The walls and the floor
///////////////

// The side walls, plain cream from the floor up behind the ribs; the aft wall behind the throne,
// plain cream with a broad arch moulded in it round the throne's back (29); the forward wall round
// the doorway's arch, its reveal back to the oval door's surround.
function walls(into) {
  for (const s of [-1, 1]) quad(into.cream, [[s * W, 0, AFT], [s * W, 0, FACE], [s * W, CORNICE + 0.15, FACE], [s * W, CORNICE + 0.15, AFT]], [-s, 0, 0]);
  quad(into.cream, [[-W, 0, AFT], [W, 0, AFT], [W, HIGH, AFT], [-W, HIGH, AFT]], [0, 0, 1]);
  for (const [rx, ry, spring] of [[1.55, 1.0, 1.2], [1.95, 1.3, 1.2]]) {
    const n = 16;
    const along = [[rx, 0.05], ...Array.from({ length: n + 1 }, (_, k) => {
      const a = (Math.PI * k) / n;
      return [Math.cos(a) * rx, spring + Math.sin(a) * ry];
    }), [-rx, 0.05]];
    for (let k = 0; k < along.length - 1; k += 1) {
      const [[x0, y0], [x1, y1]] = [along[k], along[k + 1]];
      const tangent = [x1 - x0, y1 - y0, 0];
      const length = Math.hypot(...tangent);
      block(into.creamPlain, [(x0 + x1) / 2, (y0 + y1) / 2, AFT + 0.025], [tangent, [-(y1 - y0), x1 - x0, 0], [0, 0, 1]], [length / 2 + 0.03, 0.07, 0.025], ['-w']);
    }
  }
  // The arch splays out from the oval door's surround to the room's face, so its jambs face the
  // room, and a heavy moulded rim stands round it on the wall (27).
  const inner = roundHead(ARCH.half, ARCH.high, 16);
  const outer = roundHead(ARCH.half + SPLAY, ARCH.high + SPLAY, 16);
  openWall(into.cream, { at: [0, 0, FACE], along: [1, 0, 0], facing: [0, 0, -1], half: ARCH.half + SPLAY, high: ARCH.high + SPLAY, from: -W, to: W, top: HIGH, sides: 16 });
  const springAt = ARCH.high - ARCH.half;
  for (let k = 0; k < inner.length - 1; k += 1) {
    const corners = [[outer[k][0], outer[k][1], FACE], [outer[k + 1][0], outer[k + 1][1], FACE], [inner[k + 1][0], inner[k + 1][1], SLAB], [inner[k][0], inner[k][1], SLAB]];
    const mid = [(inner[k][0] + inner[k + 1][0]) / 2, (inner[k][1] + inner[k + 1][1]) / 2];
    quad(into.cream, corners, mid[1] > springAt + 1e-6 ? [-mid[0], springAt - mid[1], 0] : [-Math.sign(mid[0]), 0, 0]);
  }
  for (const [grow, r] of [[0.1, 0.1], [0.34, 0.06]]) {
    const edge = roundHead(ARCH.half + SPLAY + grow, ARCH.high + SPLAY + grow, 16);
    for (let k = 0; k < edge.length - 1; k += 1) rod(into.creamPlain, [edge[k][0], edge[k][1], FACE - r * 0.6], [edge[k + 1][0], edge[k + 1][1], FACE - r * 0.6], r, 8);
  }
  // Three slanted lit slots on each splayed jamb, curving like claw marks, their heads toward the
  // room (27, 30).
  const jamb = (s, z) => s * (ARCH.half + (SPLAY * (SLAB - z)) / (SLAB - FACE) - 0.006);
  for (const s of [-1, 1]) {
    for (let k = 0; k < ARCH.slots; k += 1) {
      const foot = SLAB - 0.07 - k * 0.1;
      const at = (v, w) => {
        const z = foot - v * 0.12 - 0.035 * Math.sin(Math.PI * v) + w;
        return [jamb(s, z), 0.62 + v * 0.95, z];
      };
      const facing = [-s, 0, -SPLAY / (SLAB - FACE)];
      for (let i = 0; i < 6; i += 1) {
        const [v0, v1] = [i / 6, (i + 1) / 6];
        quad(into.lampStrip, [at(v0, -0.018), at(v1, -0.018), at(v1, 0.018), at(v0, 0.018)], facing);
      }
    }
  }
}

// The floor: mid-grey with fine curved lines inlaid in it (fabric().stone), from the aft wall
// through the arch to the oval door; a plain white disc at its middle and a small one in the arch.
function floor(into) {
  quad(into.stone, [[-W, 0, AFT], [W, 0, AFT], [W, 0, FACE], [-W, 0, FACE]], [0, 1, 0]);
  quad(into.stone, [[-ARCH.half - SPLAY, 0, FACE], [ARCH.half + SPLAY, 0, FACE], [ARCH.half, 0, SLAB], [-ARCH.half, 0, SLAB]], [0, 1, 0]);
  quad(into.stone, [[-ARCH.half, 0, SLAB], [ARCH.half, 0, SLAB], [ARCH.half, 0, DOOR[2]], [-ARCH.half, 0, DOOR[2]]], [0, 1, 0]);
  roundel(into.white, [DISC.at[0], 0.004, DISC.at[1]], [0, 1, 0], DISC.r, 48);
  roundel(into.white, [0, 0.004, (FACE + SLAB) / 2], [0, 1, 0], 0.3, 24);
}

// The dais: a low round dark-grey platform in two tiers, matt (28), cut by the aft wall behind.
function dais(into) {
  const r = DAIS.r;
  turned(into.dais, [DAIS.at[0], 0, DAIS.at[1]], [[r, 0], [r, 0.09], [r - 0.03, 0.105], [r - 0.3, 0.105], [r - 0.3, DAIS.y], [0, DAIS.y]], 96);
  turned(into.frame, [DAIS.at[0], 0, DAIS.at[1]], [[r + 0.004, 0.075], [r + 0.004, 0.09]], 96);
}

///////////////
// The benches
///////////////

// A built-in bench along the wall on side s, from B.from to B.to (27, 28, 30): a cream plinth on a
// dark kick with a lit line at its foot, a cream seat with a maroon cushion, a maroon back tufted
// in long channels, the cream panels over it (each with three small slanted lamps), the long lit
// strip over those and the cream hood over that; a cream arm swept up from the floor at each end.
function bench(into, s) {
  const [z0, z1] = [B.from, B.to];
  const d = B.depth;
  run(into.dark, s, [[0, 0], [d - 0.1, 0], [d - 0.1, 0.06], [0, 0.06]], z0, z1);
  run(into.creamPlain, s, [[0, 0.06], [d - 0.06, 0.06], [d - 0.03, 0.12], [d - 0.03, 0.3], [0, 0.3]], z0, z1);
  run(into.lampStrip, s, [[d - 0.1, 0.008], [d - 0.07, 0.008], [d - 0.07, 0.04], [d - 0.1, 0.04]], z0 + 0.1, z1 - 0.1);
  run(into.creamPlain, s, [[0, 0.3], [d, 0.3], [d + 0.02, 0.33], [d, 0.36], [0, 0.36]], z0, z1);
  run(into.maroon, s, [[0.16, 0.36], [d - 0.02, 0.36], [d, 0.39], [d - 0.01, B.seat - 0.01], [d - 0.04, B.seat], [0.16, B.seat]], z0 + 0.02, z1 - 0.02);
  const channels = 4;
  const step = (B.back - B.seat) / channels;
  for (let k = 0; k < channels; k += 1) {
    const [y0, y1] = [B.seat + k * step, B.seat + (k + 1) * step];
    const lean = 0.015 * k;
    run(into.maroon, s, [[0.03, y0 + 0.008], [0.14 - lean, y0 + 0.02], [0.165 - lean, (y0 + y1) / 2], [0.14 - lean - 0.03, y1 - 0.01], [0.03, y1 - 0.004]], z0 + 0.02, z1 - 0.02);
  }
  const length = (z1 - z0) / SECTIONS;
  const [low, high] = LAMP_PANEL;
  const [out0, out1] = [0.15, 0.08];
  for (let k = 0; k < SECTIONS; k += 1) {
    const [a, b] = [z0 + k * length + 0.012, z0 + (k + 1) * length - 0.012];
    run(into.creamPlain, s, [[0, low], [out0, low], [out0 + 0.01, low + 0.04], [out1, high], [0, high]], a, b);
    // Its three lamps, small slanted slots on its face (27).
    const rise = unit([out1 - out0 - 0.01, high - low - 0.04]);
    const up = [-s * rise[0], rise[1], 0];
    let out = [up[1], -up[0], 0];
    if (out[0] * -s < 0) out = out.map((v) => -v);
    const mid = [s * (W - (out0 + 0.01 + out1) / 2), (low + 0.04 + high) / 2];
    const along = unit([up[0] * 0.82, up[1] * 0.82, 0.57]);
    const across = unit(cross(out, along));
    for (let i = -1; i <= 1; i += 1) {
      const c = [mid[0] + out[0] * 0.004, mid[1] + out[1] * 0.004, (a + b) / 2 + i * 0.065];
      const corner = (p, q) => [0, 1, 2].map((dd) => c[dd] + along[dd] * p * 0.045 + across[dd] * q * 0.008);
      quad(into.lampStrip, [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], out);
    }
  }
  run(into.lampStrip, s, [[0, STRIP[0]], [0.02, STRIP[0]], [0.02, STRIP[1]], [0, STRIP[1]]], z0 + 0.05, z1 - 0.05);
  run(into.creamPlain, s, [[0, STRIP[1]], [0.17, STRIP[1]], [0.18, STRIP[1] + 0.04], [0.1, HOOD], [0, HOOD]], z0 - 0.05, z1 + 0.05);
  // The arms swept up from the floor at each end, cream and rolled (28).
  const arm = new THREE.Shape();
  arm.moveTo(0, 0);
  arm.lineTo(d - 0.02, 0);
  arm.quadraticCurveTo(d + 0.04, 0.2, d - 0.02, 0.42);
  arm.quadraticCurveTo(d - 0.08, 0.62, 0.26, 0.74);
  arm.quadraticCurveTo(0.12, 0.84, 0.1, B.back + 0.02);
  arm.lineTo(0, B.back + 0.02);
  arm.lineTo(0, 0);
  const thick = 0.07;
  const u = [-s, 0, 0];
  const w = cross(u, [0, 1, 0]);
  for (const low of [z0 - thick, z1]) shaped(into.creamPlain, arm, thick, [s * W, 0, w[2] > 0 ? low : low + thick], [u, [0, 1, 0], w], 0.025);
}

///////////////
// The throne
///////////////

// The Queen's seat on the dais, facing the doors (28, 29): a round silver pedestal, a plain silver
// seat, and round it one broad silver shell, silver throughout: its middle the high back, rounded
// over the head, its two sides curving on round the sitter into the wings, which flare out and
// forward toward their heads and come down lower than the back. One sheet, drawn on both faces
// and edged all round, with a dark C-shaped groove cut in each wing's outer face.
const SEAT = { y: 0.42, top: 1.95, tips: 1.5, thick: 0.07, round: 2.05 };
// Round the seat's middle: the shell's half turn at height v (the back at 0, the wing tips at
// +-1), its radius, and its height at that turn.
const shellTurn = (v) => SEAT.round * (0.86 + 0.14 * v);
const shellR = (v) => 0.5 + 0.28 * v ** 1.4;
const shellTop = (a) => SEAT.top - (SEAT.top - SEAT.tips) * Math.abs(a) ** 1.6;
const shellAt = (u, v, off = 0) => {
  const a = 2 * u - 1;
  const turn = a * shellTurn(v);
  const r = shellR(v) + off;
  const y = SEAT.y + 0.02 + v * (shellTop(a) - SEAT.y - 0.02);
  return [r * Math.sin(turn), y, -0.06 - r * Math.cos(turn)];
};
function throne(into) {
  const place = (p) => [p[0], QY + p[1], QZ + p[2]];
  const level = [[1, 0, 0], [0, 0, -1], [0, 1, 0]];
  turned(into.silver, [0, QY, QZ - 0.05], [[0.5, 0], [0.52, 0.04], [0.47, 0.18], [0.36, 0.3], [0.34, 0.34], [0, 0.34]], 24);
  shaped(into.silver, rounded(-0.5, -0.32, 0.5, 0.3, 0.12), 0.08, [0, QY + 0.34, QZ], level, 0.03);
  shaped(into.silver, rounded(-0.42, -0.28, 0.42, 0.27, 0.1), 0.06, [0, QY + SEAT.y, QZ], level, 0.03);
  // The shell: its inner face, its outer face, and the edge between them all the way round.
  const [nu, nv] = [28, 14];
  const half = SEAT.thick / 2;
  sheet(into.silver, (u, v) => place(shellAt(u, v, -half)), nu, nv, 1);
  sheet(into.silver, (u, v) => place(shellAt(u, v, half)), nu, nv, -1);
  const loop = [...Array.from({ length: nv + 1 }, (_, j) => [0, j / nv]), ...Array.from({ length: nu }, (_, i) => [(i + 1) / nu, 1]), ...Array.from({ length: nv }, (_, j) => [1, 1 - (j + 1) / nv]), ...Array.from({ length: nu }, (_, i) => [1 - (i + 1) / nu, 0])];
  rim(into.silver, loop.map(([u, v]) => place(shellAt(u, v, -half))), loop.map(([u, v]) => place(shellAt(u, v, half))), place([0, 1.15, -0.06]));
  // The groove on each wing's outer face, a C opening forward.
  for (const sx of [-1, 1]) {
    const groove = Array.from({ length: 13 }, (_, k) => {
      const t = (50 + (260 * k) / 12) * (Math.PI / 180);
      const u = 0.5 + sx * (0.4 + 0.07 * Math.cos(t));
      return place(shellAt(u, 0.52 + 0.28 * Math.sin(t), half + 0.006));
    });
    for (let k = 0; k < groove.length - 1; k += 1) rod(into.dark, groove[k], groove[k + 1], 0.016, 6);
  }
}

///////////////
// The arch's oval door
///////////////

// The oval, cut by the floor at its foot: its half width at height y, and its outline from the
// floor on the port side over the top to the floor on the starboard side.
const ovalHalf = (y) => OVAL.a * Math.sqrt(Math.max(0, 1 - ((y - OVAL_Y) / OVAL.b) ** 2));
function ovalLine(grow = 0, n = 36) {
  const start = Math.asin(clamp(-OVAL_Y / (OVAL.b + grow), -1, 1));
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = start + ((Math.PI - 2 * start) * k) / n;
    return [Math.cos(a) * (OVAL.a + grow), OVAL_Y + Math.sin(a) * (OVAL.b + grow)];
  });
}

// The door's surround inside the arch: dark toward the room, a pale grey ring round the oval and
// pale ribs fanning out from it to the arch (27); white toward the passage (38); and the oval's
// lining through it, a dark slot down it where the leaves run into their pockets.
function surround(into) {
  const arch = roundHead(ARCH.half, ARCH.high, 16);
  const oval = ovalLine();
  const contour = [...arch, ...oval.slice().reverse()];   // round the arch, then back over the oval: the surround in one piece
  flat(into.surround, contour, SLAB, -1);
  flat(into.white, contour, DOOR[2] - 0.02, 1);
  for (let k = 0; k < oval.length - 1; k += 1) {
    const [[x0, y0], [x1, y1]] = [oval[k], oval[k + 1]];
    const inward = [-(x0 + x1) / 2, OVAL_Y - (y0 + y1) / 2, 0];
    quad(into.surround, [[x0, y0, DOOR[2] - 0.02], [x1, y1, DOOR[2] - 0.02], [x1, y1, LEAF_Z + 0.035], [x0, y0, LEAF_Z + 0.035]], inward);
    quad(into.surround, [[x0, y0, LEAF_Z - 0.035], [x1, y1, LEAF_Z - 0.035], [x1, y1, SLAB], [x0, y0, SLAB]], inward);
    quad(into.black, [[x0, y0, LEAF_Z + 0.035], [x1, y1, LEAF_Z + 0.035], [x1, y1, LEAF_Z - 0.035], [x0, y0, LEAF_Z - 0.035]], inward);
  }
  const ring = ovalLine(0.05, 36);
  for (let k = 0; k < ring.length - 1; k += 1) rod(into.frame, [ring[k][0], ring[k][1], SLAB - 0.03], [ring[k + 1][0], ring[k + 1][1], SLAB - 0.03], 0.05, 6);
  for (const a of [0.16, 0.34, 0.5, 0.66, 0.84].map((f) => f * Math.PI)) {
    const from = [Math.cos(a) * (OVAL.a + 0.1), OVAL_Y + Math.sin(a) * (OVAL.b + 0.1)];
    const reach = (t) => {
      const p = [Math.cos(a) * (OVAL.a + 0.1 + t), OVAL_Y + Math.sin(a) * (OVAL.b + 0.1 + t)];
      return Math.abs(p[0]) < ARCH.half - 0.04 && (p[1] < ARCH.high - ARCH.half || Math.hypot(p[0], p[1] - (ARCH.high - ARCH.half)) < ARCH.half - 0.04);
    };
    let t = 0;
    while (t < 1.2 && reach(t + 0.02)) t += 0.02;
    if (t < 0.06) continue;
    const to = [Math.cos(a) * (OVAL.a + 0.1 + t), OVAL_Y + Math.sin(a) * (OVAL.b + 0.1 + t)];
    rod(into.frame, [from[0], from[1], SLAB - 0.015], [to[0], to[1], SLAB - 0.015], 0.018, 5);
  }
}

// One leaf of the oval door, port (s = 1) or starboard (s = -1), built shut in a group that slides
// it toward s: pale, its top the oval's head, a grey edge down its meeting edge and round its head.
function leaf(zone, s) {
  const group = new THREE.Group();
  group.name = `naboo-throne-leaf-${s > 0 ? 'port' : 'starboard'}`;
  zone.add(group);
  const face = bin();
  const trim = bin();
  const top = (x) => OVAL_Y + OVAL.b * Math.sqrt(Math.max(0, 1 - (x / OVAL.a) ** 2)) - 0.006;
  const xs = Array.from({ length: 15 }, (_, i) => s * OVAL.a * Math.sin((Math.PI / 2) * (i / 14)));
  for (let i = 0; i < xs.length - 1; i += 1) {
    const [xa, xb] = [xs[i], xs[i + 1]];
    for (const side of [-1, 1]) {
      const z = LEAF_Z + (side * LEAF_D) / 2;
      quad(face, [[xa, 0.01, z], [xb, 0.01, z], [xb, top(xb), z], [xa, top(xa), z]], [0, 0, side]);
    }
    quad(trim, [[xa, top(xa), LEAF_Z - LEAF_D / 2], [xb, top(xb), LEAF_Z - LEAF_D / 2], [xb, top(xb), LEAF_Z + LEAF_D / 2], [xa, top(xa), LEAF_Z + LEAF_D / 2]], [(xa + xb) / 2, (top(xa) + top(xb)) / 2 - OVAL_Y, 0]);
  }
  cube(trim, 0.03, top(0) - 0.01, LEAF_D + 0.008, s * 0.015, (top(0) + 0.01) / 2, LEAF_Z);
  for (const y of [0.9, 1.9]) cube(trim, OVAL.a - 0.12, 0.02, LEAF_D + 0.006, s * (OVAL.a / 2 + 0.02), y, LEAF_Z);
  mesh(group, face, fabric().white, `naboo-throne-leaf-face-${s}`);
  mesh(group, trim, finishes().frame, `naboo-throne-leaf-trim-${s}`);
  return group;
}

///////////////
// The transmission
///////////////

// Scanlines that roll up the figure: bright bands over faint ones.
function scanlines(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 1) {
    const band = y % 8;
    const v = band < 5 ? 1 : 0.3;
    const shade = Math.round(255 * v * (0.85 + 0.15 * hash(y)));
    pen.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
    pen.fillRect(0, y, w, 1);
  }
}

// The light of the beam rising from the disc: bright at its foot, gone at its head.
function beamFade(pen, w, h) {
  const fade = pen.createLinearGradient(0, h, 0, 0);
  fade.addColorStop(0, 'rgba(255, 255, 255, 1)');
  fade.addColorStop(0.35, 'rgba(110, 110, 110, 1)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
}

// Many shapes as one, their uv's height taken from where each point stands, so the scanlines keep
// one spacing over the whole figure, and each point's colour and how solid it is by that height:
// the robe's hem faint, the head and shoulders brightest and near solid even in the scanlines'
// faint bands (their alpha is over one, so a faint band there still hides most of what is behind).
function joined(shapes, lift = 0) {
  const position = [];
  for (const shape of shapes) position.push(...(shape.index ? shape.toNonIndexed() : shape).attributes.position.array);
  const uv = [];
  const color = [];
  for (let i = 0; i < position.length; i += 3) {
    const y = position[i + 1] + lift;
    uv.push(0.5 + position[i] * 0.5, y / FIGURE);
    const k = clamp((y - 0.4) / 1.0, 0, 1);
    color.push(0.86 + 0.2 * k, 0.9 + 0.15 * k, 1, 0.55 + 1.1 * k * k);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 4));
  geometry.computeBoundingSphere();
  return geometry;
}

// The same shapes swollen a little along their normals: drawn from behind, round the figure, they
// make its outline.
function swollen(shapes, by) {
  return shapes.map((shape) => {
    const made = shape.clone();
    const { position, normal } = made.attributes;
    for (let i = 0; i < position.count; i += 1) position.setXYZ(i, position.getX(i) + normal.getX(i) * by, position.getY(i) + normal.getY(i) * by, position.getZ(i) + normal.getZ(i) * by);
    return made;
  });
}

// A shape laid from a to b: a cylinder or cone made standing along y, turned and moved there.
function laid(shape, a, b) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()));
  shape.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return shape;
}

// The transmission's figure, its front toward +z: Governor Bibble, long layered robes and a mantle
// over broad shoulders under a high stiff collar that stands up behind the head, a head bald over
// the crown with his hair puffed out at the sides, a full beard to the chest and a moustache, no
// face modelled; wide sleeves meeting at hands clasped before him. The arms are apart from the
// body, hung at the shoulders, so they can sway. Each part is drawn twice: first into the depth
// alone, then in light where it is nearest, so the figure reads as one translucent body and not as
// shapes laid over one another; then its outline, a deeper blue, round the outside of it, so its
// shape holds against the cream room behind it. `group` is what rises; `body` sizes it.
const SHOULDER = 1.42;
function figure(material, depthOnly, line) {
  const robe = new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.35, 0.05], [0.32, 0.35], [0.28, 0.75], [0.245, 1.02], [0.25, 1.18], [0.265, 1.3], [0.245, 1.41], [0.17, 1.48], [0.07, 1.515], [0, 1.52]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  robe.scale(1, 1, 0.74);
  const mantle = new THREE.LatheGeometry([[0.31, 1.08], [0.3, 1.2], [0.28, 1.36], [0.2, 1.46], [0.09, 1.5], [0.06, 1.53]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  mantle.scale(1, 1, 0.8);
  const head = new THREE.SphereGeometry(0.1, 14, 10);
  head.scale(0.92, 1.18, 1);
  head.translate(0, 1.645, 0);
  const hair = new THREE.SphereGeometry(0.108, 12, 6, 0, TAU, 0, Math.PI * 0.55);
  hair.scale(1, 1.1, 1.05);
  hair.translate(0, 1.66, -0.012);
  const beard = new THREE.ConeGeometry(0.11, 0.3, 12);
  beard.rotateX(Math.PI);
  beard.scale(1, 1, 0.7);
  beard.translate(0, 1.5, 0.075);
  const moustache = new THREE.CylinderGeometry(0.018, 0.018, 0.13, 6);
  moustache.rotateZ(Math.PI / 2);
  moustache.translate(0, 1.6, 0.095);
  const puffs = [-1, 1].map((s) => {
    const puff = new THREE.SphereGeometry(0.055, 8, 6);
    puff.scale(0.8, 1, 1.1);
    puff.translate(s * 0.1, 1.645, -0.02);
    return puff;
  });
  const collar = new THREE.LatheGeometry([[0.17, 1.44], [0.2, 1.56], [0.22, 1.7], [0.215, 1.72]].map(([r, y]) => new THREE.Vector2(r, y)), 16, Math.PI * 0.62, Math.PI * 0.76);
  collar.scale(1, 1, 0.8);
  const parts = [robe, mantle, head, hair, beard, moustache, ...puffs, collar];
  const shape = joined(parts);
  const sleeves = [-1, 1].map((s) => laid(new THREE.CylinderGeometry(0.065, 0.12, 0.5, 10), [s * 0.08, 1.02 - SHOULDER, 0.21], [s * 0.25, 0, 0]));
  const cuffs = [-1, 1].map((s) => laid(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 10), [s * 0.07, 1.0 - SHOULDER, 0.22], [s * 0.09, 1.04 - SHOULDER, 0.2]));
  const hands = new THREE.SphereGeometry(0.06, 10, 8);
  hands.scale(1.5, 1, 1);
  hands.translate(0, 0.99 - SHOULDER, 0.25);
  const limbs = [...sleeves, ...cuffs, hands];
  const arms = joined(limbs, SHOULDER);
  const group = new THREE.Group();
  const body = new THREE.Group();
  body.scale.setScalar(SIZE);
  group.add(body);
  const robed = new THREE.Mesh(shape, material);
  body.add(robed);
  const swing = new THREE.Group();
  swing.position.y = SHOULDER;
  const sleeved = new THREE.Mesh(arms, material);
  swing.add(sleeved);
  body.add(swing);
  for (const made of [robed, sleeved]) {
    made.name = 'naboo-throne-hologram';
    made.renderOrder = 2;
  }
  const masks = [[body, shape], [swing, arms]].map(([parent, geometry]) => {
    const mask = new THREE.Mesh(geometry, depthOnly);
    mask.renderOrder = 1;
    mask.name = 'naboo-throne-hologram-depth';
    parent.add(mask);
    return mask;
  });
  const outlines = [[body, joined(swollen(parts, OUTLINE))], [swing, joined(swollen(limbs, OUTLINE), SHOULDER)]].map(([parent, geometry]) => {
    const made = new THREE.Mesh(geometry, line);
    made.renderOrder = 3;
    made.name = 'naboo-throne-hologram-outline';
    parent.add(made);
    return made;
  });
  return { group, swing, robed, sleeved, masks, outlines };
}

// The transmission's set on the white disc: nothing of it shows until it is worked, no projector,
// only the disc's rim, which glows faintly while it plays and pulses while a call waits; a faint
// beam, the glow at its foot, the figure, and its light.
function projector(zone) {
  const [x, z] = DISC.at;
  const set = new THREE.Group();
  set.position.set(x, 0, z);
  zone.add(set);
  const rimRing = new THREE.Mesh(new THREE.RingGeometry(DISC.r - 0.02, DISC.r + 0.09, 48), basic(GLOWS.holo, { additive: true, opacity: 0 }));
  rimRing.rotation.x = -Math.PI / 2;
  rimRing.position.y = 0.01;
  rimRing.name = 'naboo-throne-rim';
  set.add(rimRing);
  const fade = canvasTex(8, 128, beamFade);
  const beamMaterial = basic(GLOWS.holo, { additive: true, opacity: 0, side: THREE.DoubleSide });
  beamMaterial.map = fade;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.2, 28, 1, true), beamMaterial);
  beam.position.y = 1.1;
  beam.name = 'naboo-throne-beam';
  beam.visible = false;
  set.add(beam);
  const scan = canvasTex(4, 64, scanlines);
  scan.wrapS = scan.wrapT = THREE.RepeatWrapping;
  scan.repeat.set(1, 22);
  // The figure: pale blue-white, translucent, its scanlines in how much of the room shows through
  // it, drawn where its depth pass left it nearest, so the cream room behind it stays cream.
  const ghost = basic(GLOWS.holo, { opacity: 0, depthWrite: false });
  ghost.alphaMap = scan;
  ghost.vertexColors = true;
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  const line = basic('#9CBDF2', { opacity: 0, depthWrite: false, side: THREE.BackSide });
  const man = figure(ghost, depthOnly, line);
  man.group.position.y = 0.01;
  man.group.rotation.y = TURN;
  man.group.visible = false;
  set.add(man.group);
  const halo = glow(set, GLOWS.holo, 1.6, 0, 0.1, 0, 0);
  const light = new THREE.PointLight(GLOWS.holo, 0, 6.5, 1.6);
  light.position.set(0, 1.3, 0);
  set.add(light);
  // Every part of the transmission is drawn once, at nothing, the first time the room is on screen
  // (a picture of it through a doorway is drawn with shaders of its own), so its shaders are made
  // with the room's own and the room does not stop the first time the disc is worked.
  const warm = new Set([rimRing, beam, halo, man.robed, man.sleeved, ...man.masks, ...man.outlines]);
  for (const part of warm) part.onAfterRender = (renderer) => { if (!renderer?.getRenderTarget()) warm.delete(part); };
  return { rim: rimRing, beam, ghost, line, scan, man, halo, light, warm };
}

///////////////
// Build
///////////////

export function build({ zones }) {
  const zone = zones.throne;
  const film = fabric();
  const own = finishes();
  const into = {
    stone: bin(), cream: bin(), ceiling: bin(), creamPlain: bin(), white: bin(), maroon: bin(), dark: bin(), black: bin(),
    silver: bin(), frame: bin(), surround: bin(), lampWhite: bin(), lampStrip: bin(), dais: bin(),
  };
  floor(into);
  walls(into);
  for (const s of [-1, 1]) ribs(into.ceiling, s);
  spine(into);
  dais(into);
  throne(into);
  for (const s of [-1, 1]) bench(into, s);
  surround(into);
  const holo = projector(zone);
  const material = {
    stone: film.stone, cream: film.cream, ceiling: film.creamPlain, creamPlain: film.creamPlain, white: film.white, maroon: film.maroon,
    dark: film.machinery, black: film.black, silver: own.silver, frame: own.frame, surround: own.surround, lampWhite: film.lampWhite, lampStrip: film.lampStrip,
    dais: new THREE.MeshStandardMaterial({ color: '#55585E', roughness: 0.78, metalness: 0.15 }),
  };
  for (const [name, heap] of Object.entries(into)) mesh(zone, heap, material[name], `naboo-throne-${name}`);
  const leaves = [1, -1].map((s) => ({ s, group: leaf(zone, s) }));
  // The benches' strips light the room's sides and the ceiling's ribs over them.
  const strips = [1, -1].map((s) => {
    const lamp = new THREE.PointLight(GLOWS.strip, STRIP_LIGHT, 7.5, 1.4);
    lamp.position.set(s * (W - 0.45), (STRIP[0] + STRIP[1]) / 2, (B.from + B.to) / 2);
    zone.add(lamp);
    return lamp;
  });
  hitBox(zone, 'naboo-throne-doors', OPEN_W, OPEN_H, 0.34, DOOR[0], OPEN_H / 2, LEAF_Z);
  hitBox(zone, 'naboo-throne-disc', 2 * DISC.r, 0.12, 2 * DISC.r, DISC.at[0], 0.06, DISC.at[1]);
  hitBox(zone, 'naboo-throne-seat', 1.2, 1.4, 0.9, 0, QY + 0.7, QZ - 0.05);
  return {
    strips,
    holo,
    leaves,
    doors: { open: 1, shut: false, rush: false, clicks: 0, from: 0, dist: Infinity },
    show: { level: 0, want: false, clicks: 0 },
    last: null,
  };
}

///////////////
// Controls, and every frame aboard
///////////////

// What the tips read: tip() is handed nothing, so the doors' and the transmission's state is kept here.
let shutting = false;
let playing = false;

export const controls = [
  {
    id: 'throne-doors', part: 'naboo-throne-doors', kind: 'door', label: 'Throne room doors', seconds: SLIDE,
    tip: () => (shutting ? 'Throne room doors: open' : 'Throne room doors: close'),
    move: (p, own, state) => {
      if (!own?.doors || state.count === own.doors.clicks) return;
      own.doors.clicks = state.count;
      // Never shut on someone standing in the doorway.
      if (!own.doors.shut && own.doors.dist < 0.7) return;
      own.doors.shut = !own.doors.shut;
      own.doors.rush = false;
      own.doors.from = own.doors.dist;
      shutting = own.doors.shut;
    },
  },
  {
    id: 'throne-holo', part: 'naboo-throne-disc', kind: 'switch', label: 'Holoprojector', seconds: 2.0,
    tip: () => (playing ? 'Holoprojector: end it' : 'Holoprojector: play the transmission'),
    move: (p, own, state) => {
      if (!own?.show || state.count === own.show.clicks) return;
      own.show.clicks = state.count;
      own.show.want = !own.show.want;
      playing = own.show.want;
    },
  },
  {
    id: 'throne-seat', part: 'naboo-throne-seat', kind: 'seat', act: 'sit', label: "The Queen's throne: sit",
    seat: { eye: THRONE.queenSeat.eye, look: THRONE.queenSeat.look, stand: THRONE.queenSeat.stand },
  },
];

// The doors: they slide toward where they were sent, and open on their own, quicker, for feet
// coming up to the doorway from either side within NEAR, or nearer than they stood when the doors
// were shut, so they can be shut from close by.
function doors(own, dt, drive) {
  const D = own.doors;
  const feet = drive.feet;
  D.dist = feet && Math.abs(feet.y ?? 0) < 1 ? Math.hypot(feet.x - DOOR[0], feet.z - DOOR[2]) : Infinity;
  if (D.shut) {
    D.from = Math.max(D.from, Math.min(D.dist, 20));
    if (D.dist < Math.min(NEAR, D.from - 0.3)) {
      D.shut = false;
      D.rush = true;
    }
  }
  shutting = D.shut;
  const rate = dt / (D.rush ? RUSH : SLIDE);
  D.open = D.shut ? Math.max(0, D.open - rate) : Math.min(1, D.open + rate);
  if (D.open >= 1) D.rush = false;
  for (const { s, group } of own.leaves) {
    group.position.x = s * TRAVEL * ease(D.open);
    group.visible = D.open < 1;                     // wholly in its pocket, nothing of it shows
  }
}

// The transmission: it rises from the feet up as it comes on and sinks back into the disc as it
// ends, over two seconds; while on it flickers irregularly, now and then breaking up and jumping
// sideways, its scanlines rolling up it and its hands swaying a little. The faint beam, the glow at
// its foot and its light rise and fall with it. While a session waits on the owner the disc's rim
// pulses, as an incoming transmission.
function transmission(own, t, dt, drive) {
  const S = own.show;
  const H = own.holo;
  S.level = S.want ? Math.min(1, S.level + dt / 2.0) : Math.max(0, S.level - dt / 2.0);
  const level = ease(S.level);
  const k = Math.floor(t * 14);
  const shake = drive.shake ?? 0;
  const broken = hash(k * 3.7 + 11) < 0.05 + 0.3 * (1 - level) + 0.2 * shake;
  const flicker = broken ? 0.25 + 0.35 * hash(k + 5) : 0.86 + 0.14 * hash(k + 1);
  const warming = H.warm.size > 0;
  const shown = S.level > 0.001 || warming;
  H.man.group.visible = shown;
  H.beam.visible = shown;
  H.man.group.scale.set(1, Math.max(0.001, level), 1);
  H.man.group.position.x = broken && shown ? (hash(k + 9) - 0.5) * 0.05 : 0;
  H.man.group.rotation.y = TURN + 0.04 * Math.sin(t * 0.37);
  H.man.swing.rotation.x = 0.05 * Math.sin(t * 0.9) + 0.02 * Math.sin(t * 2.3);
  H.ghost.opacity = 0.9 * flicker * Math.min(1, S.level * 1.5);
  H.line.opacity = 0.75 * flicker * Math.min(1, S.level * 1.5);
  H.scan.offset.y = -t * 0.45;
  H.beam.material.opacity = 0.015 * level * flicker;
  H.halo.material.opacity = 0.35 * level * flicker;
  H.light.intensity = HOLO_LIGHT * level * flicker;
  const calling = !!drive.cloister;
  const pulse = calling ? 0.5 + 0.5 * Math.sin(t * 5.2) : 0;
  H.rim.material.opacity = calling ? 0.12 + 0.5 * pulse : 0.12 * level;
  H.rim.visible = H.rim.material.opacity > 0.005 || warming;
  H.halo.visible = shown;
}

export function idle(t, own, drive = {}) {
  if (!own?.doors) return;
  const dt = own.last === null ? 0 : clamp(t - own.last, 0, 0.1);
  own.last = t;
  doors(own, dt, drive);
  transmission(own, t, dt, drive);
}

export function cockpit() {
  return {};
}
