// The six coral struts of the console room (frames 15, 16, 18, 19, 39, 44): fat, twisting,
// crusted tan-brown trunks rising from the pit just outside the platform's edge, at STRUTS in
// plan.js, flaring at the foot, splitting about two metres up into two limbs that lean toward
// the trunk's neighbours, cross theirs in a thick X at eye height to three metres, make diamonds
// above and end round the canopy's rim just under the dome. The two either side of the walkway
// arch over it. One has a dark hollow in its foot (16). In flight the coral washes teal.
// They are cast as the corridors' coral is (areas/halls/shapes.js) and lit with the walls (shell-light.js):
// gold from the wall behind them, green on the side the rotor sees.
import { THREE, basic } from '../../../storyboard/rig.js';
import { PIT, STRUTS, WALL, CANOPY, BAY, domeY } from './plan.js';
import { cast, M } from './areas/halls/shapes.js';
import { gathering, frame } from './shell.js';
import { dressed } from './shell-light.js';
import { plain } from './worn.js';

const TAU = Math.PI * 2;
const SPLIT = 0.62;                                 // where a limb starts, inside its trunk
const HELD = 0.85;                                  // up to this height every vertex of a trunk stays within its strut's girth of the middle
const HOLLOW = 3;                                   // the strut whose foot has the dark hollow
const WELL_AT = 4.2;                                // the bearing the hollow looks toward: the stairs' mouth, where the owner comes up

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
// Each limb's line as [r, y, sway] where sway is how far toward the neighbour, 1 being half way
// to it: steep and twisting all the way up, leaning in only a little, parting from its pair, and
// where it meets the dome running on up under it toward the canopy, half sunk in it, so it grows
// into the ceiling rather than stopping short of it (19, 20, 44). FROM marks where it meets it.
const LIMB = [
  [4.05, SPLIT, 0], [4.04, 1.3, 0.1], [4.0, 2.0, 0.2], [3.95, 2.6, 0.3], [3.88, 3.1, 0.39],
  [3.8, 3.5, 0.47], [3.71, 3.85, 0.54], [3.6, 4.25, 0.6], [3.2, 4.7, 0.66], [2.75, 5.0, 0.7],
];
const FROM = 7;
// The two limbs over the walkway, strut 0's toward strut 5 and 5's toward 0, lean on past half
// way and cross in a big X over it, above head height, then run on into the dome (44, 19). They
// rise steeply at first, so they lean out over the walkway only above the eye of one walking it
// at its edge (plan.js WIDE).
const CROSS = [0, 0.1, 0.28, 0.6, 0.96, 1.2, 1.34, 1.42, 1.48, 1.52];
const crossing = (i, side) => (i === 0 && side < 0) || (i === STRUTS.length - 1 && side > 0);
// The ceiling over a point: the dome's, or over the stair the bay's roof, which leans in from the
// wall's top to the canopy's rim (room.js), so a limb in the bay runs on into the roof too.
const LINTEL = CANOPY.r + 0.05;
const inBay = (a) => {
  const w = Math.atan2(Math.sin(a), Math.cos(a));
  return w >= BAY.a0 && w <= BAY.a1;
};
const ceiling = (a, r) => (inBay(a) ? BAY.top + ((BAY.crown - BAY.top) * (WALL - r)) / (WALL - LINTEL) : domeY(r));
const TRUNK = [[4.05, PIT - 0.08, 0], [4.04, -0.55, 0.012], [4.06, 0.1, -0.012], [4.05, 0.9, 0.006]];

// The gap round to the next strut and the one before, in radians.
const gaps = (i) => {
  const n = STRUTS.length;
  const next = (((STRUTS[(i + 1) % n].a - STRUTS[i].a) % TAU) + TAU) % TAU;
  const prev = (((STRUTS[i].a - STRUTS[(i + n - 1) % n].a) % TAU) + TAU) % TAU;
  return [prev, next];
};

// The six struts' lines, [x, y, z] points: the trunk, and limbs[0] toward the strut before and
// limbs[1] toward the next. Limbs end under the dome (domeY less 0.2, less their own thickness)
// and each is a little different from the others. room.js hangs its drapes from these.
export function strutPaths() {
  return STRUTS.map(({ a, r }, i) => {
    const [prev, next] = gaps(i);
    const limb = (side) => {
      const half = (side < 0 ? prev : next) / 2;
      return LIMB.map(([lr, ly, ls], j, all) => {
        const inner = j > 0 && j < all.length - 1;
        const wob = (n) => hash(i * 7.1 + side * 3.3 + j * n) - 0.5;
        const s = (crossing(i, side) ? CROSS[j] : ls) * (1 + (inner ? 0.14 * wob(1.7) : 0));
        const rr = lr * (r / 4.05) + (inner ? 0.14 * wob(2.9) : 0);
        const thick = 0.26 - (0.14 * j) / (all.length - 1);
        const b = a + side * s * half;
        const last = j === all.length - 1;
        const top = ceiling(b, rr);
        const cap = last ? top + 0.06 : j >= FROM ? top - 0.03 : top - thick - 0.06;  // under the ceiling, then half sunk in it, the end into it
        const y = Math.min(ly + (inner ? 0.12 * wob(4.3) : 0), cap);
        return polar(b, rr, y);
      });
    };
    return {
      a,
      trunk: TRUNK.map(([tr, ty, ts]) => polar(a + ts * (i % 2 ? 1 : -1), tr * (r / 4.05), ty)),
      limbs: [limb(-1), limb(1)],
      spur: null,
    };
  });
}

// A bough along a smooth curve through 'points': a flattened section, 'girth(u)' its half width and half
// thickness, drawn in long tendons that wind 'twist' turns along it, lumped, knotted and scarred, thicker where
// it roots by 'root'. 'hold' eases every point below HELD back inside 'hold.r' of the upright through 'hold.at',
// so a trunk never reaches past its strut's girth where the owner walks, and never shows where it was held.
function bough(c, points, girth, { segs, sides, seed, twist = 0.5, root = 0.2, rough = 1, m = M.coral, hold = null, end = 0 }) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const long = curve.getLength();
  const round = Math.max(1, Math.round(((girth(0.3)[0] + girth(0.3)[1]) * Math.PI) / 0.9));   // whole tiles round it, the same all along
  const rows = [];
  const [at, way, side, up] = Array.from({ length: 4 }, () => new THREE.Vector3());
  side.set(1, 0, 0);
  const place = [];
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, at);
    curve.getTangentAt(u, way);
    side.addScaledVector(way, -side.dot(way)).normalize();     // carried along, so it never spins at a bend
    up.crossVectors(way, side);
    const d = u * long;
    const [w, h] = girth(u);
    const swell = (1 + root * (Math.exp(-d / 0.1) + 0.5 * Math.exp(-d / 0.4)) + end * Math.exp(-(long - d) / 0.16)) * (1 + rough * (0.07 * Math.sin(d * 4.1 + seed) + 0.05 * Math.sin(d * 9.7 + seed * 2.3)));
    const row = [];
    const spots = [];
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const t = a + seed + twist * TAU * u;
      const ridge = (v) => 1 - 2 * Math.abs(Math.sin(v)) ** 0.8;                    // a round back, and a sharp groove between it and the next
      const tendons = -0.1 * ridge(t * 1.5 + 0.35 * Math.sin(d * 2.1 + seed)) + 0.05 * Math.sin(t * 5 - d * 1.9 + seed * 2) - 0.055 * ridge(t * 3.5 + d * 1.1 + seed * 3) + 0.02 * Math.sin(t * 11 - d * 5.1);
      const knot = 0.2 * Math.max(0, Math.sin(d * 3.1 + seed * 1.7) - 0.5) * Math.max(0, Math.cos(a - seed * 2.1 - d));
      const scar = -0.13 * Math.exp(-(((d * 0.9 + seed * 0.37) % 1 - 0.5) ** 2) / 0.006) * Math.max(0, Math.cos(a - seed * 4.7)) ** 4;
      const k = swell * (1 + rough * (tendons + knot + scar));
      const p = at.clone().addScaledVector(side, Math.cos(a) * w * k).addScaledVector(up, Math.sin(a) * h * k);
      if (hold) {
        const [dx, dz] = [p.x - hold.at[0], p.z - hold.at[1]];
        const far = Math.hypot(dx, dz) || 1;
        const ease = Math.min(1, Math.max(0, (HELD + 0.35 - p.y) / 0.35));
        const back = 1 / (1 + (far / hold.r) ** 10) ** 0.1;
        p.x = hold.at[0] + dx * (1 + (back - 1) * ease);
        p.z = hold.at[1] + dz * (1 + (back - 1) * ease);
      }
      spots.push(p);
      row.push({ open: 0.78 + 1.5 * (tendons + scar) + 0.3 * knot, uv: [(j / sides) * round, d / 0.9 + seed] });
    }
    place.push(spots);
    rows.push(row);
  }
  const ids = rows.map((row, i) => row.map(({ open, uv }, j) => {
    const g = place[i][(j + 1) % sides].clone().sub(place[i][(j + sides - 1) % sides]);
    const l = place[Math.min(segs, i + 1)][j].clone().sub(place[Math.max(0, i - 1)][j]);
    const n = g.cross(l).normalize();
    // Darker where it stands on the floor, and where it goes into the ceiling.
    const d = (i / segs) * long;
    const low = root ? 0.45 + 0.55 * Math.min(1, d / 0.4) : 1;
    return c.vertex(place[i][j].toArray(), n.toArray(), uv, m, Math.min(1, Math.max(0.12, open)) * low);
  }));
  for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) {
    c.tri(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1]);
    c.tri(ids[i][j], ids[i + 1][j + 1], ids[i + 1][j]);
  }
  return curve;
}

// The dark hollow in one strut's foot (39): a black cave in the coral behind a thick uneven lip, on the side
// that looks toward the stairs' mouth.
function hollow(room, all, strut) {
  const at = [strut.r * Math.sin(strut.a), strut.r * Math.cos(strut.a)];
  const mouth = [4.7 * Math.sin(WELL_AT) - at[0], 4.7 * Math.cos(WELL_AT) - at[1]];
  const face = Math.atan2(mouth[0], mouth[1]);
  const reach = 0.31;
  const y = PIT + 0.6;
  const cave = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), basic('#030100'));
  cave.position.set(at[0] + reach * Math.sin(face), y, at[1] + reach * Math.cos(face));
  cave.scale.set(0.17, 0.4, 0.13);
  cave.rotation.y = face;
  room.add(cave);
  const c = cast(99, false);
  const ring = Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU; return [Math.cos(a) * (0.19 + 0.018 * Math.sin(a * 3 + 1)), Math.sin(a) * (0.42 + 0.03 * Math.sin(a * 2)), 0.06 + 0.02 * Math.sin(a * 4)]; });
  c.pipe(ring, (u) => 0.052 + 0.014 * Math.sin(u * TAU * 5) + 0.008 * Math.sin(u * TAU * 11), M.root, plain ? 6 : 10, plain ? 24 : 60);
  all.put(c.done(false), frame([at[0] + reach * Math.sin(face), y, at[1] + reach * Math.cos(face)], [0, 1, 0], [Math.sin(face), 0, Math.cos(face)]), { kind: 'coral' });
}

// Build into the console room's zone.
export function build({ zones }) {
  const room = zones.console;
  const all = gathering();
  const cut = plain ? 0.5 : 1;
  const still = new THREE.Matrix4();
  strutPaths().forEach(({ trunk, limbs }, i) => {
    const strut = STRUTS[i];
    const hold = { at: [strut.r * Math.sin(strut.a), strut.r * Math.cos(strut.a)], r: strut.girth - 0.02 };
    const c = cast(99, false);
    const s = i * 1.7;
    // Its roots, thick toes over the pit's floor.
    for (let k = 0; k < 7; k += 1) {
      const a = (k / 7) * TAU + 0.6 * hash(i * 5 + k);
      const out = (d, y) => [hold.at[0] + Math.sin(a + d * 0.5) * d, y, hold.at[1] + Math.cos(a + d * 0.5) * d];
      bough(c, [out(0.26, PIT + 0.42 + 0.14 * hash(k + i)), out(0.34, PIT + 0.22), out(0.41, PIT + 0.09), out(0.46, PIT - 0.02)], (u) => [0.1 - 0.03 * u, 0.08 - 0.02 * u], { segs: Math.round(10 * cut), sides: plain ? 6 : 10, seed: s + k, twist: 0.2, root: 0, rough: 0.6 });
    }
    limbs.forEach((own, side) => {
      const seed = i * 2.3 + side * 0.9;
      const thick = crossing(i, side ? 1 : -1) ? 0.245 : 0.29 + 0.03 * hash(i + side * 5);   // slimmer over the walkway, clear of whoever walks its edge
      // One limb is the trunk itself running on; the other springs from its side, its foot sunk inside.
      const main = side === i % 2;
      const limb = main ? [...trunk, ...own.slice(1)] : own;
      const foot = 2.1 / 7;                          // how much of the whole the trunk is
      const line = bough(c, limb, main
        ? (u) => { const v = Math.max(0, (u - foot) / (1 - foot)); const k = 1 - 0.5 * v ** 1.3; const t = Math.max(0, 1 - u / foot); return [(thick + 0.05 * t) * k, (thick - 0.03 + 0.05 * t) * k]; }
        : (u) => { const k = (1 - 0.5 * u ** 1.3) * (1 - 0.45 * Math.max(0, 1 - u / 0.11) ** 2); return [thick * k, (thick - 0.03) * k]; }, { segs: Math.round((main ? 92 : 64) * cut), sides: plain ? 12 : 24, seed, twist: side ? 0.7 : -0.7, root: main ? 0.42 : 0, end: 0.4, hold: main ? hold : null });
      // Where it goes into the ceiling it runs on over the plates in thin fingers, half sunk in them.
      const end = limb.at(-2);
      const r = Math.hypot(end[0], end[2]);
      const b = Math.atan2(end[0], end[2]);
      const on = (rr, bb, under) => { const p = polar(bb, rr, ceiling(bb, rr) - under); return p; };
      for (let k = 0; k < 4; k += 1) {
        const turn = (k - 1.5) * 0.085 + 0.04 * hash(seed + k);
        const from = r - 0.02;
        bough(c, [on(from, b + turn * 0.15, 0.03), on(from - 0.13, b + turn * 0.7, 0.012), on(from - 0.28, b + turn * 1.2, 0.004), on(from - 0.42 + 0.14 * hash(seed * 3 + k), b + turn * 1.7, -0.03)], (u) => [0.062 * (1 - 0.75 * u), 0.05 * (1 - 0.75 * u)], { segs: Math.round(14 * cut), sides: plain ? 5 : 8, seed: seed + k, twist: 0.3, root: 0 });
      }
      // Shoots off it, over every head: broken short, or curling up after the light.
      for (let k = 0; k < 4; k += 1) {
        const u = (main ? 0.56 : 0.42) + (main ? 0.1 : 0.13) * k + 0.05 * hash(seed * 5 + k);
        const [p, t] = [line.getPointAt(u), line.getTangentAt(u)];
        const a = hash(seed * 7 + k * 3) * TAU;
        const off = new THREE.Vector3(Math.cos(a), 0.3, Math.sin(a)).addScaledVector(t, -0.3).normalize();
        const reach = (d, lift) => p.clone().addScaledVector(off, d).add(new THREE.Vector3(0, lift, 0)).toArray();
        const long = thick * 0.8 + 0.14 + 0.24 * hash(seed + k * 9);
        bough(c, [reach(0.08, 0), reach(long * 0.5, 0.02), reach(long * 0.8, 0.1), reach(long, 0.22)], (v) => [0.06 * (1 - 0.75 * v), 0.052 * (1 - 0.75 * v)], { segs: Math.round(12 * cut), sides: plain ? 5 : 8, seed: seed + k * 2, twist: 0.4, root: 0.5 });
      }
    });
    all.put(c.done(false), still, { kind: 'coral', seed: 0, toward: strut.a });
  });
  hollow(room, all, STRUTS[HOLLOW]);
  all.done({ wall: room }, dressed());
  return {};
}

// The room's idle turns the light that falls on them (shell-light.js tone).
export function idle() {}
