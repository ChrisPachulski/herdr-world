// The six console room struts, in rough pitted plaster. A broad stem forks into unequal limbs,
// which part and rejoin in a web, run on beneath the canopy and meet there in arches; the two over
// the walkway pass one behind the other. The roots and the dark hollow are part of the same cast.
// The room lights it in flight.
import { THREE, basic } from '../../../storyboard/rig.js';
import { PIT, STRUTS, WALL, CANOPY, BAY, domeY } from './plan.js';
import { cast } from './areas/halls/shapes.js';
import { CROWNED, gathering, frame, lean, walked } from './shell.js';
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

// Smooth noise over a lattice of 'nx' by 'ny' cells that repeats, for a tile 'w' by 'h'.
const smooth = (t) => t * t * (3 - 2 * t);
const step = (a, b, v) => smooth(Math.min(1, Math.max(0, (v - a) / (b - a))));
function mottle(w, h, nx, ny, seed) {
  const grid = Float32Array.from({ length: nx * ny }, (_, i) => hash(i + seed * 917));
  return (x, y) => {
    const [u, v] = [(((x / w) % 1) + 1) % 1 * nx, (((y / h) % 1) + 1) % 1 * ny];
    const [i, j] = [Math.floor(u) % nx, Math.floor(v) % ny];
    const [a, b] = [smooth(u - Math.floor(u)), smooth(v - Math.floor(v))];
    const [i1, j1] = [(i + 1) % nx, (j + 1) % ny];
    return (grid[j * nx + i] * (1 - a) + grid[j * nx + i1] * a) * (1 - b) + (grid[j1 * nx + i] * (1 - a) + grid[j1 * nx + i1] * a) * b;
  };
}

// Keep the shell's live lighting uniforms, but give the struts their own colour and relief: plaster laid
// on by hand, lumped and pitted, with a slit or two where it has split. One turn around a limb is one
// tile. Red carries the grain, green the light left in a pit, blue the brown stain.
let finish;
function pitted() {
  if (finish) return finish;
  const shell = dressed().coral;
  const w = 512, h = 1024;
  const wear = new Uint8ClampedArray(w * h * 4);
  const slope = new Uint8ClampedArray(w * h * 4);
  const height = new Float32Array(w * h);
  const pit = new Float32Array(w * h);
  const [lump, trowel, grit, stain, fray] = [[7, 13], [26, 46], [92, 160], [6, 10], [31, 54]].map(([nx, ny], k) => mottle(w, h, nx, ny, k + 1));
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) {
    height[i] = 4 * lump(x, y) + 2 * trowel(x + 6 * lump(y, x), y) + 1.8 * grit(x, y) + 0.6 * hash(i);
  }
  const sink = (x, y, deep) => {
    const i = (((Math.round(y) % h) + h) % h) * w + (((Math.round(x) % w) + w) % w);
    pit[i] = Math.max(pit[i], deep);
  };
  // The pits, most of them pinholes, in drifts.
  for (let k = 0; k < 5000; k += 1) {
    const [x, y] = [hash(k * 1.31 + 3) * w, hash(k * 2.17 + 9) * h];
    if (stain(y / 2, x * 2) < 0.62 * hash(k * 3.3)) continue;
    const r = 1.1 + 2.6 * hash(k * 4.7) ** 6;
    const deep = 0.2 + 0.4 * hash(k * 5.9) ** 2;
    for (let b = -Math.ceil(r); b <= r; b += 1) for (let a = -Math.ceil(r); a <= r; a += 1) {
      const d = Math.hypot(a, b) / r;
      if (d < 1) sink(x + a, y + b, deep * (1 - d ** 3));
    }
  }
  // The slits, along the growth, each opening and closing again.
  for (let k = 0; k < 3; k += 1) {
    const [x, y, long] = [hash(k * 7.7 + 1) * w, hash(k * 3.9 + 2) * h, 130 + 90 * hash(k * 6.1)];
    for (let j = 0; j < long; j += 0.5) {
      const wide = 2.8 * Math.sin((j / long) * Math.PI) * (0.55 + 0.45 * Math.sin(j * 0.13 + k));
      const at = x + 9 * Math.sin(j / 45 + k) + 1.5 * Math.sin(j / 7);
      for (let a = -3; a <= 3; a += 0.5) if (Math.abs(a) < wide) sink(at + a, y + j, 0.72 - 0.4 * (a / wide) ** 2);
    }
  }
  for (let i = 0; i < height.length; i += 1) height[i] -= 2.6 * pit[i];
  for (let y = 0, i = 0; y < h; y += 1) for (let x = 0; x < w; x += 1, i += 1) {
    const row = y * w;
    const [l, r] = [height[row + ((x + w - 1) % w)], height[row + ((x + 1) % w)]];
    const [u, d] = [height[((y + h - 1) % h) * w + x], height[((y + 1) % h) * w + x]];
    const spread = stain(x, y) + 0.5 * (fray(x, y) - 0.5) + 0.2 * (grit(x, y) - 0.5);
    const raised = (height[i] - 4.2) / 4;
    wear.set([132 + 40 * raised + 30 * (hash(i + 7) - 0.5) + 26 * (grit(x, y) - 0.5), 250 - 190 * pit[i] - 26 * step(0.52, 0.2, trowel(x, y)), 130 * step(0.46, 0.86, spread), 255], i * 4);
    slope.set([128 + 50 * (l - r), 128 + 50 * (u - d), 255, 255], i * 4);
  }
  const tile = (data) => {
    const map = new THREE.DataTexture(new Uint8Array(data.buffer), w, h);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.magFilter = THREE.LinearFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    map.anisotropy = 4;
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

const [ochre, gold, brown, moss] = ['#A58D70', '#BC975B', '#6F4A34', '#808972'].map((ink) => new THREE.Color(ink));
const clay = { ink: ochre.toArray(), metal: 0, gloss: 0.16, glass: 0 };
// Smooth noise in the room's own space, so the two sides of a join share the same stains.
const cell = (i, j, k) => hash(i * 1.37 + j * 57.31 + k * 113.7);
function cloud(x, y, z) {
  const [i, j, k] = [x, y, z].map(Math.floor);
  const [a, b, c] = [smooth(x - i), smooth(y - j), smooth(z - k)];
  const edge = (m, n) => cell(i, m, n) * (1 - a) + cell(i + 1, m, n) * a;
  return (edge(j, k) * (1 - b) + edge(j + 1, k) * b) * (1 - c) + (edge(j, k + 1) * (1 - b) + edge(j + 1, k + 1) * b) * c;
}
const drift = (p, every, off) => 0.66 * cloud(p.x * every + off, p.y * every * 0.5, p.z * every) + 0.34 * cloud(p.x * every * 2.7, p.y * every * 2.1 + off, p.z * every * 2.7);
// Blotches of gold, brown and grey-green, a hand or two across, drawn out a little along the growth.
function pigment(p, blush) {
  const c = ochre.clone().lerp(gold, 0.2 * blush + 0.8 * step(0.38, 0.66, drift(p, 2.1, 11)));
  c.lerp(brown, 0.8 * step(0.4, 0.7, drift(p, 2.3, 47)));
  c.lerp(moss, 0.68 * step(0.51, 0.72, drift(p, 2.2, 83)));
  // Lighter at hand height, darkening on the way up, and paler again close under the canopy's leaves.
  const rise = Math.max(0, Math.min(1, (p.y - 1.4) / (CANOPY.y - 1.4)));
  const pale = step(3.5, 2.3, Math.hypot(p.x, p.z)) * step(3.3, 3.8, p.y);
  c.multiplyScalar((1.24 - 0.36 * rise + 0.75 * pale) * (0.88 + 0.24 * cloud(p.x * 6, p.y * 5, p.z * 6)));
  return { ...clay, ink: c.toArray() };
}

// Each limb's line as [r, y, sway] where sway is how far toward the neighbour, 1 being half way
// to it: steep and twisting all the way up, leaning in only a little, parting from its pair, then
// running on beneath the canopy, clear of it, to the collar round the rotor (19, 20, 44).
const STEM = [
  [4.05, SPLIT, 0], [4.09, 1.3, 0.09], [4.06, 2.0, 0.24], [3.95, 2.6, 0.37], [3.84, 3.1, 0.43],
  [3.72, 3.5, 0.49], [3.57, 3.8, 0.54],
];
const LIMB = [...STEM, [3.3, 4.6, 0.62], [2.9, 5, 0.71], [2.4, 5, 0.78], [1.85, 5, 0.83], [1.28, 5, 0.86]];
// One that swings across under the canopy instead, and dies into its neighbour's limb there.
const JOINS = [...STEM, [3.36, 4.6, 0.7], [3.1, 5, 0.95], [2.8, 5, 1.27]];
const joins = (i, side) => side < 0 && i > 1;         // strut 1's neighbour stands upright, too far off to reach

// The two limbs over the walkway, strut 0's toward strut 5 and 5's toward 0, lean on past half
// way and cross in a big X over it, above head height, then run on under the canopy (44, 19). They
// rise steeply at first, so they lean out over the walkway only above the eye of one walking it
// at its edge (plan.js WIDE).
// The nearer limb sweeps inward as it climbs, leaving space for the other behind it.
const INNER = [
  [4.05, SPLIT, 0], [4.02, 1.3, 0.07], [3.87, 2, 0.19], [3.44, 2.6, 0.43], [3.13, 3.1, 0.62],
  [3.01, 3.5, 0.74], [2.87, 3.82, 0.87], [2.72, 4.05, 1.01], [2.49, 4.22, 1.23], [2.22, 4.4, 1.48], [1.78, 5, 1.62], [1.28, 5, 1.7],
];
const OUTER = [
  [4.05, SPLIT, 0], [4.14, 1.3, 0.07], [4.21, 2, 0.18], [4.22, 2.6, 0.52], [4.13, 3.1, 0.85],
  [4.04, 3.5, 0.98], [3.86, 3.8, 1.03], [3.57, 4.0, 1.07], [3.18, 4.2, 1.13], [2.75, 4.42, 1.21], [2.2, 5, 1.27], [1.7, 5, 1.31], [1.28, 5, 1.34],
];
// The upright limb beside the doors turns back over its foot before reaching the canopy.
const UPRIGHT = [0, 0.05, 0.04, -0.02, -0.1, -0.17, -0.21, -0.18, -0.08, 0.02, 0.07, 0.1];
const crossing = (i, side) => (i === 0 && side < 0) || (i === STRUTS.length - 1 && side > 0);
// The ceiling over a point: the dome's, or over the stair the bay's roof, which leans in from the
// wall's top to the canopy's rim (room.js), down to where the canopy's leaves begin.
const LINTEL = CANOPY.r + 0.05;
const inBay = (a) => {
  const w = Math.atan2(Math.sin(a), Math.cos(a));
  return w >= BAY.a0 && w <= BAY.a1;
};
const ceiling = (a, r) => (inBay(a) && r > CROWNED + 0.3 ? BAY.top + ((BAY.crown - BAY.top) * (WALL - r)) / (WALL - LINTEL) : domeY(r));
const TRUNK = [[4.05, PIT - 0.08, 0], [4.04, -0.55, 0.012], [4.06, 0.1, -0.012], [4.05, 0.9, 0.006]];

// The gap round to the next strut and the one before, in radians.
const gaps = (i) => {
  const n = STRUTS.length;
  const next = (((STRUTS[(i + 1) % n].a - STRUTS[i].a) % TAU) + TAU) % TAU;
  const prev = (((STRUTS[i].a - STRUTS[(i + n - 1) % n].a) % TAU) + TAU) % TAU;
  return [prev, next];
};

const along = (points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
// The six struts' lines, [x, y, z] points: the trunk, and limbs[0] toward the strut before and
// limbs[1] toward the next. The tips disappear into the canopy's collar, or into a neighbour's limb.
// room.js hangs its drapes from these.
export function strutPaths() {
  const all = STRUTS.map(({ a, r }, i) => {
    const [prev, next] = gaps(i);
    // The trunk at the ladder leans toward the stair and bends back under the landing.
    const leanOut = i === BY_LADDER ? 0.17 : 0;
    const limb = (side) => {
      const half = (side < 0 ? prev : next) / 2;
      const arch = crossing(i, side);
      const path = arch ? (side > 0 ? INNER : OUTER) : (joins(i, side) ? JOINS : LIMB);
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
        // Under the ceiling by its own thickness and a hand more, till the tip goes up into it.
        const cap = last ? top + 0.01 : top - thick - 0.07;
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
  // Where two meet under the canopy the one ends in the very middle of the other.
  all.forEach(({ limbs }, i) => {
    if (!joins(i, -1)) return;
    const end = limbs[0].at(-1);
    limbs[0][limbs[0].length - 1] = along(all[i - 1].limbs[1]).getSpacedPoints(60)
      .filter((p) => Math.hypot(p.x, p.z) < 3.1)
      .reduce((best, p) => (Math.hypot(p.x - end[0], p.z - end[2]) < Math.hypot(best.x - end[0], best.z - end[2]) ? p : best)).toArray();
  });
  return all;
}

// A bough along a smooth curve through 'points': a flattened section, 'girth(u)' its half width and half
// thickness, lumped as if laid on by hand, its grain winding 'twist' turns along it, thicker where
// it roots by 'root' and where it ends by 'end', and darker there unless it is a 'web' between limbs.
// 'hold' eases every point below HELD back inside 'hold.r' of the upright through 'hold.at',
// so a trunk never reaches past its strut's girth where the owner walks, and never shows where it was held.
function bough(c, points, girth, { segs, sides, seed, twist, root = 0, hold = null, end = 0, bearing = 0, blush = 0, web = false }) {
  const curve = along(points);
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
    const swell = 1 + root * Math.exp(-d / (web ? 0.2 : 0.28)) + end * Math.exp(-(long - d) / (web ? 0.2 : 0.25)) + 0.035 * Math.sin(3 * d + seed);
    const turn = seed + twist * TAU * u + 0.19 * Math.sin(1.8 * d + seed) + 0.035 * Math.sin(d * 5 + seed);
    const row = [];
    const spots = [];
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const t = a + turn;
      const [x, z] = [Math.cos(a) * w * swell, Math.sin(a) * h * swell];
      const p = at.clone().addScaledVector(side, x).addScaledVector(up, z);
      const k = 0.08 * (cloud(p.x * 4.2, p.y * 3.2, p.z * 4.2) - 0.5) + 0.03 * (cloud(p.x * 11 + 5, p.y * 9, p.z * 11) - 0.5) + 0.05 * Math.sin(2 * t + d) + 0.028 * Math.cos(3 * t - d);
      p.addScaledVector(side, x * k).addScaledVector(up, z * k);
      if (hold) {
        const [dx, dz] = [p.x - hold.at[0], p.z - hold.at[1]];
        const far = Math.hypot(dx, dz) || 1;
        const ease = Math.min(1, Math.max(0, (HELD + 0.35 - p.y) / 0.35));
        const back = 1 / (1 + (far / hold.r) ** 10) ** 0.1;
        p.x = hold.at[0] + dx * (1 + (back - 1) * ease);
        p.z = hold.at[1] + dz * (1 + (back - 1) * ease);
      }
      spots.push(p);
      row.push({ open: 0.84 + 0.7 * k, uv: [t / TAU, d / (web ? 1.4 : 3) + seed], m: pigment(p, blush) });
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
    const low = root && !web ? 0.45 + 0.55 * Math.min(1, d / 0.4) : 1;
    const high = end && !web ? 0.8 + 0.2 * Math.min(1, (long - d) / 0.45) : 1;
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

// The branches that close a fork into a web, all of them over head height: one arching across from limb to
// limb, one leaving the broader limb on the wall's side and growing back into it further up. Each is its
// 'points', how 'wide', and which limb it 'ends' in at either end.
function webbed(limbs, i) {
  const lines = limbs.map((points) => along(points).getSpacedPoints(80));
  const at = (side, y) => lines[side].find((p) => p.y >= y) ?? lines[side].at(-1);
  const low = i % 2;
  const [p, q] = [at(low, 2.45), at(1 - low, 3.2)];
  const over = (u, up) => { const m = p.clone().lerp(q, u); m.y += up; return m.toArray(); };
  const own = i === BY_LADDER ? 1 : i % 2;
  const [from, to] = [at(own, 2.2), at(own, 3.55)];
  const away = Math.sign(own - 0.5);
  const beside = (u, out) => {
    const m = from.clone().lerp(to, u);
    const r = Math.hypot(m.x, m.z);
    return polar(Math.atan2(m.x, m.z) + (away * out * 0.8) / r, r + out * 0.75, m.y);
  };
  return [
    { points: [p.toArray(), over(0.3, 0.2), over(0.68, 0.24), q.toArray()], wide: 0.13, ends: [low, 1 - low] },
    { points: [from.toArray(), beside(0.28, 0.42), beside(0.68, 0.5), to.toArray()], wide: 0.105, ends: [own, own] },
  ];
}

// Build into the console room's zone.
export function build({ zones }) {
  const room = zones.console;
  const all = gathering('coral');
  all.twice(() => grown(all));
  hollow(room, all, STRUTS[HOLLOW]);
  const near = walked(all.done({ wall: room }, { coral: pitted() }));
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
        const taper = (1 - 0.68 * v ** 1.8) * (main ? 1 : 1 - 0.5 * Math.max(0, 1 - u / 0.15) ** 2);
        // The inner arch spreads into a ribbon above head height.
        const flare = arch && side ? 0.195 * Math.exp(-(((v - 0.62) / 0.21) ** 2)) : 0;
        return [(width + 0.055 * foot + flare) * taper, (width * 0.65 + 0.1 * foot) * taper];
      };
      const castLimb = cast(99, false);
      bough(castLimb, limb, girth, {
        segs: Math.round((main ? 100 : 74) * cut), sides: lean() ? 16 : 28, seed,
        bearing: strut.a, twist: side ? 0.16 : -0.16, blush: i === BY_LADDER ? 1 : 0.14 * hash(i),
        root: main ? 0.35 : 0, end: 0.35, hold,
      });
      grownLimbs.push(castLimb.done(false));
    });
    const [x, y, z] = trunk.at(-1);
    meld(...grownLimbs, [x, y + 0.45, z], 1.1, 0.2);
    const webs = webbed(limbs, i).map(({ points, wide, ends }, k) => {
      const w = cast(99, false);
      bough(w, points, (u) => [wide * (1 - 0.16 * Math.sin(u * Math.PI)), wide * 0.78], { segs: Math.round(30 * cut), sides: lean() ? 8 : 16, seed: s + 4 + k, twist: 0.12, root: 0.85, end: 0.85, bearing: strut.a, web: true });
      const web = w.done(false);
      ends.forEach((side, e) => meld(web, grownLimbs[side], points.at(e ? -1 : 0), 0.62, 0.15));
      return web;
    });
    for (const g of [...grownLimbs, ...webs, c.done(false)]) all.put(g, still, { kind: 'coral', seed: 0, toward: strut.a, within: 3.6 });
  });
}

// Which cast each is drawn in, as one walks; the light on them is the room's idle's (shell-light.js tone).
export function idle(t, parts, drive = {}) {
  if (!drive.zone || drive.zone === 'console') parts?.near?.(drive.feet ?? null);
}
