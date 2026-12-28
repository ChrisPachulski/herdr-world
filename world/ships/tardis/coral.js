// The six console room struts. A broad fluted stem forks into unequal limbs, with the
// two over the walkway passing one behind the other. The roots, the dark hollow and
// the fingers sunk in the dome are part of the same cast. The room lights it in flight.
import { THREE, basic } from '../../../storyboard/rig.js';
import { PIT, STRUTS, WALL, CANOPY, BAY, domeY } from './plan.js';
import { cast } from './areas/halls/shapes.js';
import { gathering, frame, lean, walked } from './shell.js';
import { dressed } from './shell-light.js';

const TAU = Math.PI * 2;
const SPLIT = 0.62;                                 // where a limb starts, inside its trunk
const HELD = 0.85;                                  // up to this height every vertex of a trunk stays within its strut's girth of the middle
const BY_LADDER = 4;                                // the paler stem that bends out under the stair
const HOLLOW = 3;                                   // the strut whose foot has the dark hollow
const WELL_AT = 4.2;                                // the bearing the hollow looks toward: the stairs' mouth, where the owner comes up

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];

// Keep the shell's live lighting uniforms, but give the struts their own colour and relief.
// One turn around a limb is one tile. The shallow channels drift apart and back together
// along it. Red carries the fine grain, green the light left in a channel.
let finish;
function fluted() {
  if (finish) return finish;
  const shell = dressed().coral;
  const w = 256, h = 512;
  const wear = new Uint8Array(w * h * 4);
  const slope = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    const v = TAU * y / h;
    for (let x = 0; x < w; x += 1) {
      const i = y * w + x;
      const a = TAU * x / w;
      const t = 3 * a + 0.36 * Math.sin(a + v) + 0.21 * Math.sin(2 * a - v) + 0.062 * Math.sin(7 * a + 3 * v);
      const flow = 0.5 + 0.5 * Math.sin(2 * v + 3 * a + Math.cos(4 * v - a));
      const deep = Math.exp((22 + 24 * flow) * (Math.cos(t) - 1));
      const lip = Math.exp(20 * (Math.cos(t - 0.34) - 1));
      const companion = t + 0.68 + 0.24 * Math.sin(v + a);
      const fine = Math.exp(32 * (Math.cos(companion) - 1));
      const fibre = Math.sin(12 * t + Math.sin(7 * a - v)) * Math.cos(5 * a + 3 * v);
      const grain = hash(i) - 0.5;
      const relief = 1.7 * Math.sin(t) * deep + 1.1 * Math.sin(companion) * fine;
      // Rust collects along one bank of a flute and trails off into fine strands.
      const stain = (0.3 + 0.7 * flow) * (0.5 + 0.5 * Math.cos(t + 0.43)) ** 6;
      const burnish = (42 + 48 * flow) * lip;
      wear.set([128 + 36 * grain + 14 * fibre + burnish, 255 - (85 + 105 * flow) * deep - 46 * fine, 48 * flow + (158 + 35 * fibre) * stain, 255], i * 4);
      slope.set([128 - 128 * relief + 17 * grain + 5 * fibre, 128 + 17 * (hash(i + w * h) - 0.5), 255, 255], i * 4);
    }
  }
  const tile = (data) => {
    const map = new THREE.DataTexture(data, w, h);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.needsUpdate = true;
    return { value: map };
  };
  finish = new THREE.ShaderMaterial({
    name: 'tardis-struts', defines: shell.defines,
    vertexShader: shell.vertexShader, fragmentShader: shell.fragmentShader,
    uniforms: {
      ...shell.uniforms, per: { value: 1 }, wear: tile(wear), slope: tile(slope),
      worn: { value: 1 }, leant: { value: 1 },
    },
  });
  return finish;
}

const ochre = new THREE.Color('#8E785C');
const honey = new THREE.Color('#A18360');
const rust = new THREE.Color('#693D29');
const moss = new THREE.Color('#7D9082');
const clay = { ink: ochre.toArray(), metal: 0, gloss: 0.23, glass: 0 };
// Broad streaks in the direction of growth, with an occasional patch of green on the ridges.
function pigment(p, t, blush) {
  // The two sides of a fork share the same stains, even where their grain parts.
  const along = 9 * p.x + 5 * p.z + 1.3 * Math.sin(2.7 * p.y);
  const across = 8 * p.z - 4 * p.x + Math.cos(4 * p.y);
  const red = Math.sin(along) + 0.6 * Math.cos(across + 0.6 * along) + 0.3 * Math.cos(3 * t);
  const green = Math.cos(1.7 * across) + 0.7 * Math.sin(8 * p.y + along) + 0.35 * Math.cos(2.8 * along + across);
  const c = ochre.clone().lerp(honey, blush);
  c.lerp(rust, 0.59 * Math.max(0, red - 0.49));
  c.lerp(moss, 0.58 * Math.max(0, green - 0.98));
  // Lighter at hand height, darkening under the canopy where the tips are backlit.
  const rise = Math.max(0, Math.min(1, (p.y - 1.4) / (CANOPY.y - 1.4)));
  c.multiplyScalar((1.26 - 0.63 * rise) * (1 + 0.1 * Math.sin(across + p.y) + 0.075 * Math.cos(2 * along - across)));
  return { ...clay, ink: c.toArray() };
}

// Each limb's line as [r, y, sway] where sway is how far toward the neighbour, 1 being half way
// to it: steep and twisting all the way up, leaning in only a little, parting from its pair, and
// where it meets the dome running on up under it toward the canopy, half sunk in it, so it grows
// into the ceiling rather than stopping short of it (19, 20, 44). FROM marks where it meets it.
const LIMB = [
  [4.05, SPLIT, 0], [4.09, 1.3, 0.09], [4.06, 2.0, 0.24], [3.95, 2.6, 0.37], [3.84, 3.1, 0.43],
  [3.72, 3.5, 0.49], [3.57, 3.8, 0.54], [3.36, 4.25, 0.59], [3.07, 4.7, 0.65], [2.75, 5.0, 0.7],
];
const FROM = 7;

// The two limbs over the walkway, strut 0's toward strut 5 and 5's toward 0, lean on past half
// way and cross in a big X over it, above head height, then run on into the dome (44, 19). They
// rise steeply at first, so they lean out over the walkway only above the eye of one walking it
// at its edge (plan.js WIDE).
// The nearer limb sweeps inward as it climbs, leaving space for the other behind it.
const INNER = [
  [4.05, SPLIT, 0], [4.02, 1.3, 0.07], [3.87, 2, 0.19], [3.44, 2.6, 0.43], [3.13, 3.1, 0.62],
  [3.01, 3.5, 0.74], [2.87, 3.82, 0.87], [2.72, 4.05, 1.01], [2.49, 4.22, 1.23], [2.22, 4.4, 1.48],
];
const OUTER = [
  [4.05, SPLIT, 0], [4.14, 1.3, 0.07], [4.21, 2, 0.18], [4.22, 2.6, 0.52], [4.13, 3.1, 0.85],
  [4.04, 3.5, 0.98], [3.86, 3.8, 1.03], [3.57, 4.0, 1.07], [3.18, 4.2, 1.13], [2.75, 4.42, 1.21],
];
// The upright limb beside the doors turns back over its foot before reaching the dome.
const UPRIGHT = [0, 0.05, 0.04, -0.02, -0.1, -0.17, -0.21, -0.23, -0.22, -0.17];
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
// limbs[1] toward the next. The tips disappear into the dome. room.js hangs its drapes from these.
export function strutPaths() {
  return STRUTS.map(({ a, r }, i) => {
    const [prev, next] = gaps(i);
    // The trunk at the ladder leans toward the stair and bends back under the landing.
    const leanOut = i === BY_LADDER ? 0.17 : 0;
    const limb = (side) => {
      const half = (side < 0 ? prev : next) / 2;
      const arch = crossing(i, side);
      const path = arch ? (side > 0 ? INNER : OUTER) : LIMB;
      return path.map(([lr, ly, ls], j, all) => {
        const bow = Math.sin((j / (all.length - 1)) * TAU);
        const s = arch ? ls : (i === 0 ? UPRIGHT[j] : ls + 0.1 * bow * Math.sin(i * 3.7 + side));
        const sweep = arch ? 0 : 0.15 * bow * Math.cos(i * 1.7 + side);
        const bend = leanOut * Math.max(0, 1 - j / 3);
        const rr = lr * (r / 4.05) + sweep + bend;
        const thick = 0.26 - (0.14 * j) / (all.length - 1);
        const b = a + side * s * half + bend / r;
        const last = j === all.length - 1;
        const top = ceiling(b, rr);
        // Bend progressively into the ceiling, then bury the tip.
        const inset = j < FROM ? thick + 0.06 : (j === FROM ? 0.13 : 0.03);
        const cap = last ? top + 0.06 : top - inset;
        return polar(b, rr, Math.min(ly, cap));
      });
    };
    return {
      a,
      trunk: TRUNK.map(([tr, ty, ts]) => {
        const bend = leanOut * Math.max(0, (ty + 0.7) / 1.6);
        return polar(a + ts * (i % 2 ? 1 : -1) + bend / r, tr * (r / 4.05) + bend, ty);
      }),
      limbs: [limb(-1), limb(1)],
      spur: null,
    };
  });
}

// A bough along a smooth curve through 'points': a flattened section, 'girth(u)' its half width and half
// thickness, drawn in long tendons that wind 'twist' turns along it, thicker where
// it roots by 'root'. 'hold' eases every point below HELD back inside 'hold.r' of the upright through 'hold.at',
// so a trunk never reaches past its strut's girth where the owner walks, and never shows where it was held.
function bough(c, points, girth, { segs, sides, seed, twist, root = 0, hold = null, end = 0, bearing = 0, blush = 0 }) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const long = curve.getLength();
  const rows = [];
  const [at, way, side, up] = Array.from({ length: 4 }, () => new THREE.Vector3());
  side.set(Math.cos(bearing), 0, -Math.sin(bearing));
  const place = [];
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, at);
    curve.getTangentAt(u, way);
    side.addScaledVector(way, -side.dot(way)).normalize();     // carried along, so it never spins at a bend
    up.crossVectors(way, side);
    const d = u * long;
    const [w, h] = girth(u);
    const swell = 1 + root * Math.exp(-d / 0.28) + end * Math.exp(-(long - d) / 0.25) + 0.035 * Math.sin(3 * d + seed);
    const turn = seed + twist * TAU * u + 0.19 * Math.sin(1.8 * d + seed) + 0.035 * Math.sin(d * 5 + seed);
    const row = [];
    const spots = [];
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const t = a + turn;
      const groove = (0.5 + 0.5 * Math.cos(3 * t)) ** 3;
      const k = swell * (1.035 - 0.145 * groove + 0.045 * Math.sin(2 * t + d) + 0.018 * Math.sin(5 * t - 4 * d));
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
      row.push({ open: 0.87 - 0.16 * groove + 0.045 * Math.sin(5 * t + 3 * d), uv: [t / TAU, d / 3 + seed], m: pigment(p, t, blush) });
    }
    place.push(spots);
    rows.push(row);
  }
  const ids = rows.map((row, i) => row.map(({ open, uv, m }, j) => {
    const g = place[i][(j + 1) % sides].clone().sub(place[i][(j + sides - 1) % sides]);
    const l = place[Math.min(segs, i + 1)][j].clone().sub(place[Math.max(0, i - 1)][j]);
    const n = g.cross(l).normalize();
    // Darker where it stands on the floor, and where it goes into the ceiling.
    const d = (i / segs) * long;
    const low = root ? 0.45 + 0.55 * Math.min(1, d / 0.4) : 1;
    const high = end ? 0.6 + 0.4 * Math.min(1, (long - d) / 0.45) : 1;
    return c.vertex(place[i][j].toArray(), n.toArray(), uv, m, open * low * high);
  }));
  for (let i = 0; i < segs; i += 1) for (let j = 0; j < sides; j += 1) {
    c.tri(ids[i][j], ids[i][j + 1], ids[i + 1][j + 1]);
    c.tri(ids[i][j], ids[i + 1][j + 1], ids[i + 1][j]);
  }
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
  c.pipe(ring, (u) => 0.052 + 0.014 * Math.sin(u * TAU * 5) + 0.008 * Math.sin(u * TAU * 11), clay, lean() ? 6 : 10, lean() ? 24 : 60);
  all.put(c.done(false), frame([at[0] + reach * Math.sin(face), y, at[1] + reach * Math.cos(face)], [0, 1, 0], [Math.sin(face), 0, Math.cos(face)]), { kind: 'coral' });
}

// How far 'p' stands out of a skin of points, and which way that is, by the points of it nearest: what each says
// of its own side of itself, the nearer the more.
const BY = 0.075;                                     // about how far a point's word carries
function outOf(skin, [x, y, z]) {
  let [sum, far, nx, ny, nz] = [0, 0, 0, 0, 0];
  for (let i = 0; i < skin.length; i += 6) {
    const [dx, dy, dz] = [x - skin[i], y - skin[i + 1], z - skin[i + 2]];
    const d = dx * dx + dy * dy + dz * dz;
    if (d > 9 * BY * BY) continue;
    const w = Math.exp(-d / (BY * BY));
    sum += w;
    far += w * (dx * skin[i + 3] + dy * skin[i + 4] + dz * skin[i + 5]);
    nx += w * skin[i + 3]; ny += w * skin[i + 4]; nz += w * skin[i + 5];
  }
  return sum < 1e-5 ? null : { far: far / sum, n: [nx / sum, ny / sum, nz / sum] };
}
// Blend the two skins at a fork, filling the angle between them.
function meld(a, b, at, reach, fill) {
  const skins = [a, b].map((g) => {
    const [p, n] = [g.attributes.position.array, g.attributes.normal.array];
    const skin = [];
    for (let i = 0; i < p.length; i += 3) if (Math.hypot(p[i] - at[0], p[i + 1] - at[1], p[i + 2] - at[2]) < reach + 0.25) skin.push(p[i], p[i + 1], p[i + 2], n[i], n[i + 1], n[i + 2]);
    return skin;
  });
  [a, b].forEach((g, own) => {
    const [position, normal] = [g.attributes.position.array, g.attributes.normal.array];
    for (let i = 0; i < position.length; i += 3) {
      const was = [position[i], position[i + 1], position[i + 2]];
      if (Math.hypot(...was.map((v, k) => v - at[k])) > reach) continue;
      const other = outOf(skins[1 - own], was);
      const deep = other?.far ?? fill;
      if (deep >= fill) continue;
      if (deep < -0.55 * fill) continue;                // well inside the other: never seen
      let p = [...was];
      let n = [normal[i], normal[i + 1], normal[i + 2]];
      for (let step = 0; step < 4; step += 1) {
        const [m, o] = [outOf(skins[own], p), outOf(skins[1 - own], p)];
        if (!m) break;
        const [s, t] = [m.far, o?.far ?? 9];
        const h = Math.max(fill - Math.abs(s - t), 0) / fill;
        const skinny = Math.min(s, t) - (h * h * fill) / 4;
        const k = Math.min(1, Math.max(0, 0.5 + (0.5 * (t - s)) / fill));
        n = [0, 1, 2].map((c) => m.n[c] * k + (o?.n[c] ?? 0) * (1 - k));
        const l = Math.hypot(...n) || 1;
        n = n.map((v) => v / l);
        const go = Math.max(-0.12, Math.min(0.12, skinny)) * 0.9;
        p = p.map((v, c) => v - n[c] * go);
      }
      // Let go of by degrees toward the inside of the other, and toward the edge of the join.
      const hold = Math.min(1, (deep + 0.55 * fill) / (0.45 * fill)) * Math.min(1, (reach - Math.hypot(...was.map((v, c) => v - at[c]))) / 0.15);
      const mixed = n.map((v, c) => normal[i + c] + (v - normal[i + c]) * hold);
      const l = Math.hypot(...mixed) || 1;
      for (let c = 0; c < 3; c += 1) {
        position[i + c] = was[c] + (p[c] - was[c]) * hold;
        normal[i + c] = mixed[c] / l;
      }
    }
  });
}

// Build into the console room's zone.
export function build({ zones }) {
  const room = zones.console;
  const all = gathering('coral');
  all.twice(() => grown(all));
  hollow(room, all, STRUTS[HOLLOW]);
  const near = walked(all.done({ wall: room }, { coral: fluted() }));
  near(null);
  return { near };
}
function grown(all) {
  const cut = lean() ? 0.5 : 1;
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
      bough(c, [out(0.26, PIT + 0.42 + 0.14 * hash(k + i)), out(0.34, PIT + 0.22), out(0.41, PIT + 0.09), out(0.46, PIT - 0.02)], (u) => [0.1 - 0.03 * u, 0.08 - 0.02 * u], { segs: Math.round(10 * cut), sides: lean() ? 6 : 10, seed: s + k, twist: 0.1 });
    }
    const grownLimbs = [];
    limbs.forEach((own, side) => {
      const seed = i * 2.3 + side * 0.85;
      // The broader limb continues the trunk. Its companion begins inside it.
      const main = side === (i === BY_LADDER ? 1 : i % 2);
      const limb = main ? [...trunk, ...own.slice(1)] : own;
      const arch = crossing(i, side ? 1 : -1);
      const width = arch ? (side ? 0.34 : 0.22) : (main ? 0.365 : 0.265);
      const girth = (u) => {
        const v = main ? Math.max(0, (u - 0.3) / 0.7) : u;
        const foot = main ? Math.max(0, 1 - u / 0.36) : 0;
        const taper = (1 - 0.49 * v ** 2) * (main ? 1 : 1 - 0.5 * Math.max(0, 1 - u / 0.15) ** 2);
        // The inner arch spreads into a ribbon above head height.
        const flare = arch && side ? 0.195 * Math.exp(-(((v - 0.62) / 0.21) ** 2)) : 0;
        return [(width + 0.055 * foot + flare) * taper, (width * 0.65 + 0.1 * foot) * taper];
      };
      const castLimb = cast(99, false);
      bough(castLimb, limb, girth, {
        segs: Math.round((main ? 86 : 60) * cut), sides: lean() ? 16 : 28, seed,
        bearing: strut.a, twist: side ? 0.16 : -0.16, blush: i === BY_LADDER ? 1 : 0.14 * hash(i),
        root: main ? 0.35 : 0, end: 0.35, hold,
      });
      grownLimbs.push(castLimb.done(false));
      // Where it goes into the ceiling it runs on over the plates in thin fingers, half sunk in them.
      const end = limb.at(-2);
      const r = Math.hypot(end[0], end[2]);
      const b = Math.atan2(end[0], end[2]);
      const on = (rr, bb, under) => polar(bb, rr, ceiling(bb, rr) - under);
      for (let k = 0; k < 4; k += 1) {
        const turn = (k - 1.5) * 0.085 + 0.04 * hash(seed + k);
        const from = r - 0.02;
        bough(c, [on(from, b + turn * 0.15, 0.03), on(from - 0.13, b + turn * 0.7, 0.012), on(from - 0.28, b + turn * 1.2, 0.004), on(from - 0.42 + 0.14 * hash(seed * 3 + k), b + turn * 1.7, -0.03)], (u) => [0.062 * (1 - 0.75 * u), 0.05 * (1 - 0.75 * u)], { segs: Math.round(14 * cut), sides: lean() ? 5 : 8, seed: seed + k, twist: 0.12 });
      }
    });
    const [x, y, z] = trunk.at(-1);
    meld(...grownLimbs, [x, y + 0.45, z], 1.1, 0.2);
    for (const g of [...grownLimbs, c.done(false)]) all.put(g, still, { kind: 'coral', seed: 0, toward: strut.a, within: 3.6 });
  });
}

// Which cast each is drawn in, as one walks; the light on them is the room's idle's (shell-light.js tone).
export function idle(t, parts, drive = {}) {
  if (!drive.zone || drive.zone === 'console') parts?.near?.(drive.feet ?? null);
}
