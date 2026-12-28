// The Walker's port boarding stand and the Great Fox service bay (frames 08, 18, 21–22).
// The scissor chassis supports the cantilever from outboard. Only the portal shroud
// and the padded sill shoe hang from its inner end. All of it stays on the deck.
import { THREE, std, place, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { palette, wear, smoothed } from '../../../storyboard/shipkit.js';
import { ground, hinge } from '../stock.js';
import { FACE, PAL, barMatrix, batch, hash, lit } from './kit.js';
import { DECK, STAND, STAIR, LIFT, DRESS, SKIN, THRESHOLD, WALKER_FEET, WALKER_RISE } from './plan.js';

// Ground equipment kept in good order: a little grime, the paint worn at a few edges, and a
// photographed set for the grain. The hangar's own lamps light it, so it takes none of the ship's fill.
const KEPT = { ship: 'arwing', ahead: 0, fill: 0, dirt: '#1B1F26', scale: 0.9, grime: 0.3, chips: 0.004, relief: 0.15, spread: 0.2 };
const ENAMEL = { ...KEPT, set: 'plastic', setScale: 0.5, setStrength: [0.8, 2.5, 1.4] };
const PAINTED = { ...KEPT, set: 'plastic', setScale: 0.6, setStrength: [0.3, 1.6, 1], grime: 0.05 };
const STEEL = { ...KEPT, set: 'steel', setScale: 0.9, setStrength: [0.4, 1.3, 0.9], grime: 0.18 };
const BRUSHED = { ...KEPT, set: 'metal', setScale: 0.35, setStrength: [0.8, 1.4, 1.2], grime: 0.12 };
const TREAD = { ...KEPT, set: 'plate', setScale: 0.8, setStrength: [0.7, 1.8, 1], grime: 0.2 };
const TILES = { ...KEPT, set: 'rubber', setScale: 0.6, setStrength: [0.8, 1.4, 0.8], chips: 0 };
const PLATES = { ...KEPT, set: 'steel', setScale: 1.4, setStrength: [0.16, 0.8, 0.7], grime: 0.07 };
const GRIT = { ...KEPT, set: 'grit', setScale: 1.3, setStrength: [0.45, 1, 0.8], chips: 0 };
const fitted = (color, look, how) => wear(std(color, { flat: false, ...look }), how);
// What faces the deck is lit by the light the deck throws back up, which no lamp in the hangar gives:
// a fill from below alone, for the undersides of the stair, the platform, the gantry and its crane (`beneath`).
palette('arwing-berth', { sky: new THREE.Color('#000000'), ground: new THREE.Color('#B9BCBE').multiplyScalar(1.5), ahead: new THREE.Color('#000000') });
const OVER_DECK = { ship: 'arwing-berth', fill: 1 };

const materials = () => ({
  green: fitted(PAL.liftGreen, { rough: 0.7 }, PAINTED),
  arm: fitted('#254E2D', { rough: 0.68 }, PAINTED),
  silver: fitted('#B3BEC9', { rough: 0.61, metal: 0.14 }, BRUSHED),
  wall: fitted('#A3B5C5', { rough: 0.74 }, PLATES),
  grey: fitted('#667584', { rough: 0.78 }, STEEL),
  tread: fitted('#667584', { rough: 0.78 }, TREAD),
  dark: fitted('#303B49', { rough: 0.85 }, ENAMEL),
  rubber: fitted('#20262F', { rough: 0.94 }, TILES),
  warn: fitted('#E9C433', { rough: 0.7 }, ENAMEL),
  ivory: fitted('#D5DEE4', { rough: 0.55, metal: 0.1 }, ENAMEL),
  gold: fitted('#BE9645', { rough: 0.55, metal: 0.17 }, BRUSHED),
  bronze: fitted('#8C754C', { rough: 0.68 }, BRUSHED),
  lens: lit('#D6F1FF'),
  under: {
    green: fitted(PAL.liftGreen, { rough: 0.7 }, { ...PAINTED, ...OVER_DECK }),
    arm: fitted('#254E2D', { rough: 0.68 }, { ...PAINTED, ...OVER_DECK }),
    grey: fitted('#667584', { rough: 0.78 }, { ...STEEL, ...OVER_DECK }),
    gold: fitted('#BE9645', { rough: 0.55, metal: 0.17 }, { ...BRUSHED, ...OVER_DECK }),
  },
});

// Convex faces gathered into one geometry, each given by its corners in order and their normals (one
// normal for a flat face), and turned to look the way its normals point.
function facets() {
  const positions = [];
  const normals = [];
  const face = (points, facing) => {
    const out = new THREE.Vector3(...facing.reduce((sum, n) => sum.map((value, k) => value + n[k])));
    for (let i = 2; i < points.length; i += 1) {
      const [a, b, c] = [0, i - 1, i].map((k) => new THREE.Vector3(...points[k]));
      const turned = b.sub(a).cross(c.sub(a)).dot(out) < 0;
      for (const k of turned ? [0, i, i - 1] : [0, i - 1, i]) {
        positions.push(...points[k]);
        normals.push(...facing[k % facing.length]);
      }
    }
  };
  const done = () => new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return { face, done };
}

// A box with its edges eased by r, one narrow face to an edge whose normals roll the light round it.
// The faces named in `open` lie against another part and are left out; those in `square` are drawn
// with hard edges. The deck's gear is held to few triangles: a rail let into its posts takes 16.
const SIDES = [['left', 'right'], ['bottom', 'top'], ['back', 'front']];
function soft(size, r, open = '', square = '') {
  const half = size.map((length) => length / 2);
  const ease = Math.min(r, ...half.map((length) => length * 0.6));
  const kind = (axis, side) => {
    const name = SIDES[axis][side > 0 ? 1 : 0];
    if (open.includes(name)) return 0;
    return ease <= 0 || square.includes(name) ? 1 : 2;
  };
  const { face, done } = facets();
  const way = (axis, side) => [0, 1, 2].map((k) => (k === axis ? side : 0));
  // Where the face across `axis` ends at the corner `signs`.
  const at = (signs, axis) => half.map((length, k) => {
    const eased = k !== axis && kind(axis, signs[axis]) === 2 && kind(k, signs[k]) === 2;
    return signs[k] * (length - (eased ? ease : 0));
  });
  const trim = (signs, axis, u, v) => {
    if (kind(axis, signs[axis]) === 2 || kind(u, signs[u]) < 2 || kind(v, signs[v]) < 2) return [at(signs, axis)];
    return signs[u] * signs[v] > 0 ? [at(signs, u), at(signs, v)] : [at(signs, v), at(signs, u)];
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const signed = (a, b, c) => { const s = []; s[axis] = a; s[u] = b; s[v] = c; return s; };
    for (const side of [-1, 1]) {
      if (!kind(axis, side)) continue;
      face([[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([b, c]) => trim(signed(side, b, c), axis, u, v)), [way(axis, side)]);
      for (const next of [-1, 1]) {
        if (kind(axis, side) < 2 || kind(u, next) < 2) continue;
        const ends = [signed(side, next, -1), signed(side, next, 1)];
        const [n, m] = [way(axis, side), way(u, next)];
        face([at(ends[0], axis), at(ends[1], axis), at(ends[1], u), at(ends[0], u)], [n, n, m, m]);
        for (const signs of axis ? [] : ends) if (kind(v, signs[v]) === 2) face([at(signs, 0), at(signs, 1), at(signs, 2)], [n, m, way(2, signs[2])]);
      }
    }
  }
  return done();
}
// The triangles of a part that face straight down, and the rest of it.
function parted(geometry) {
  const { position, normal } = geometry.attributes;
  const down = (i) => [0, 1, 2].every((k) => normal.getY(i + k) < -0.99);
  return [true, false].map((wanted) => {
    const kept = [];
    for (let i = 0; i < position.count; i += 3) if (down(i) === wanted) kept.push(i, i + 1, i + 2);
    const pick = (from) => new THREE.Float32BufferAttribute(kept.flatMap((i) => [from.getX(i), from.getY(i), from.getZ(i)]), 3);
    return new THREE.BufferGeometry().setAttribute('position', pick(position)).setAttribute('normal', pick(normal));
  });
}
const block = (kit, material, size, at, { r = 0.012, open, square, yaw = 0, pitch = 0, beneath } = {}) => {
  const part = soft(size, r, open, square);
  if (!beneath) return kit.add(part, material, ...at, yaw, pitch);
  const [low, rest] = parted(part);
  kit.add(low, beneath, ...at, yaw, pitch);
  return kit.add(rest, material, ...at, yaw, pitch);
};
// A bar from a to b with its long edges eased, open at the ends that are let into another part:
// a strut whose ends show is given `open: ''`.
const rail = (kit, material, a, b, w, h, { grow = 0, r = 0.01, open = 'back front' } = {}) =>
  kit.put(soft([w, h, 1], r, open, 'back front'), material, barMatrix(a, b, grow));
// A flat disc facing +z, with no point at its middle. With `dome` its normals lean out toward the
// rim, so it is lit as a shallow dome; with `half` only its upper half (1) or lower half (-1) is drawn.
function disc(r, sides, dome = 0, half = 0) {
  const flat = new THREE.ShapeGeometry(new THREE.Shape(Array.from({ length: half ? sides / 2 + 1 : sides }, (_, i) =>
    new THREE.Vector2(r * Math.cos((i * 2 * Math.PI) / sides + (half < 0 ? Math.PI : 0)), r * Math.sin((i * 2 * Math.PI) / sides + (half < 0 ? Math.PI : 0))))));
  const { position, normal } = flat.attributes;
  for (let i = 0; dome && i < position.count; i += 1) normal.setXYZ(i, dome * position.getX(i) / r, dome * position.getY(i) / r, 1);
  flat.normalizeNormals();
  return flat;
}

const ROUND = 46;                                   // the most degrees of an arm's end in one face
// A lift's arm between the pins a and b, both at one z: w through, h across, its long edges eased by r
// and its ends rounded about the pins. The side facing `out` (1 or -1 along z) shows all round.
// An end is given as how much of its half turn shows: { from: 1 } from the arm's upper edge or
// { from: -1 } from its lower, through `turn` degrees, the rest sunk in what the arm stands on or
// carries; `met` where the next arm covers its inner side, which is then left flat (`cap`) or open.
function arm(kit, material, a, b, w, h, { r, out, ends }) {
  const { face, done } = facets();
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const run = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const up = run[0] > 0 ? [-run[1], run[0]] : [run[1], -run[0]];
  const R = h / 2;
  // The arm's skin at a pin, facing (x, y): its side at the eased edge, or its flat face `side`.
  const rim = (pin, [x, y], side) => [pin[0] + x * R, pin[1] + y * R, pin[2] + side * (w / 2 - r)];
  const flat = (pin, [x, y], side) => [pin[0] + x * (R - r), pin[1] + y * (R - r), pin[2] + side * w / 2];
  const lean = (d) => [...d, 0];
  const strip = (p, d, q, e, sides) => {
    face([rim(p, d, -1), rim(p, d, 1), rim(q, e, 1), rim(q, e, -1)], [lean(d), lean(d), lean(e), lean(e)]);
    for (const side of sides) face([rim(p, d, side), rim(q, e, side), flat(q, e, side), flat(p, d, side)], [lean(d), lean(e), [0, 0, side], [0, 0, side]]);
  };
  const down = up.map((v) => -v);
  for (const d of [up, down]) strip(a, d, b, d, [-1, 1]);
  for (const side of [-1, 1]) face([flat(a, up, side), flat(b, up, side), flat(b, down, side), flat(a, down, side)], [[0, 0, side]]);
  [a, b].forEach((pin, i) => {
    const { from = 1, turn = 180, met = false, cap = false } = ends[i];
    if (!turn) return;
    const steps = Math.ceil(turn / ROUND);
    const arc = Array.from({ length: steps + 1 }, (_, k) => {
      const [c, s] = [from * Math.cos((k / steps) * turn * Math.PI / 180), (i ? 1 : -1) * Math.sin((k / steps) * turn * Math.PI / 180)];
      return [up[0] * c + run[0] * s, up[1] * c + run[1] * s];
    });
    for (let k = 1; k <= steps; k += 1) strip(pin, arc[k - 1], pin, arc[k], met ? [out] : [-1, 1]);
    const edge = turn < 180 ? [...arc, from > 0 ? down : up] : arc;
    for (const side of met ? [out] : [-1, 1]) face(edge.map((d) => flat(pin, d, side)), [[0, 0, side]]);
    if (met && cap) face(edge.map((d) => rim(pin, d, -out)), [[0, 0, -out]]);
  });
  kit.add(done(), material);
}

// A six-sided hoop round z, its front at z = 0 with the outer edge eased by `ease`, and its back.
function hoop(r0, r1, deep, ease) {
  const profile = [[r0, 0], [r1 - ease, 0], ...(ease ? [[r1, -ease]] : []), [r1, -deep], [r0, -deep]];
  const positions = [];
  for (let k = 0; k < 6; k += 1) {
    const [a, b] = [k, k + 1].map((i) => [Math.cos((i * Math.PI) / 3), Math.sin((i * Math.PI) / 3)]);
    for (let i = 1; i < profile.length; i += 1) {
      const [p, q, s, t] = [[a, i - 1], [a, i], [b, i], [b, i - 1]].map(([[c, d], j]) => [c * profile[j][0], d * profile[j][0], profile[j][1]]);
      positions.push(...p, ...q, ...s, ...p, ...s, ...t);
    }
  }
  return smoothed(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)), 0.9);
}

// A caster under a chassis whose underside is at `roof`: the wheel below that, and a steel fork
// whose legs come down either side of it to the axle, narrowing. The `bolt` side (1 or -1 along the axle)
// faces out: only its leg has a flat side and a bolt head.
function caster(kit, m, [x, y, z], { r, deep, roof, bolt }, yaw = 0) {
  const hidden = Math.acos((roof - y) / r);
  const [from, turn] = [Math.PI / 2 + hidden, 2 * (Math.PI - hidden)];
  const aside = (along) => [x + Math.cos(yaw) * along, y, z - Math.sin(yaw) * along];
  kit.add(new THREE.CylinderGeometry(r, r, deep, 6, 1, true, from, turn), m.rubber, x, y, z, yaw, 0, Math.PI / 2);
  const rim = Array.from({ length: 7 }, (_, i) => new THREE.Vector2(r * Math.cos(from + turn * i / 6), r * Math.sin(from + turn * i / 6)));
  for (const side of [-1, 1]) kit.add(new THREE.ShapeGeometry(new THREE.Shape(rim)), m.rubber, ...aside(side * deep / 2), yaw + side * Math.PI / 2);
  const legs = [];
  const quad = (a, b, c, d) => legs.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const side of [-1, 1]) {
    const [near, out] = [side * (deep / 2 + 0.002), side * (deep / 2 + 0.022)];
    // Each corner of a leg as (across, up, along), its foot rounding the axle.
    const at = (across, high, end) => [across, high ? roof - y + 0.004 : -0.36 * r, end * r * (high ? 0.88 : 0.56)];
    if (side === bolt) quad(...[[1, 1], [0, 1], [0, -1], [1, -1]].map(([high, end]) => at(out, high, end * side)));
    for (const end of [-1, 1]) {
      const [a, b] = end * side > 0 ? [near, out] : [out, near];
      quad(at(a, 1, end), at(a, 0, end), at(b, 0, end), at(b, 1, end));
    }
  }
  kit.add(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(legs, 3)), m.silver, x, y, z, yaw);
  kit.add(disc(0.26 * r, 6), m.dark, ...aside(bolt * (deep / 2 + 0.0235)), yaw + bolt * Math.PI / 2);
}
const mid = (a, b) => (a + b) / 2;

// A part turned about the line from a toward b, its outline [radius, metres along] from a on.
const UP = new THREE.Vector3(0, 1, 0);
function turned(kit, material, a, b, outline, sides, crease) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from).normalize();
  const lathe = new THREE.LatheGeometry(outline.map(([r, along]) => new THREE.Vector2(r, along)), sides);
  const placed = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, way)).setPosition(from);
  return kit.put(smoothed(lathe, crease), material, placed);
}
// Where a hose is let into a part's side at a: a collar against the side, then a sleeve that closes on
// the hose at b.
const coupling = (kit, material, a, b) => {
  const long = Math.hypot(...a.map((v, i) => b[i] - v));
  turned(kit, material, a, b, [[0.064, 0], [0.064, long * 0.42], [0.05, long * 0.56], [0.038, long]], 8, 0.9);
};

export function podY(x, z) {
  const end = SKIN.length - 1;
  const atZ = Math.min(SKIN[end][0], Math.max(SKIN[0][0], z));
  const i = Math.max(1, SKIN.findIndex((row) => row[0] >= atZ));
  const [a, b] = [SKIN[i - 1], SKIN[i]];
  const k = (atZ - a[0]) / (b[0] - a[0]);
  const at = (j) => a[j] + (b[j] - a[j]) * k;
  const [sx, sy, tx, ty] = [at(5), at(6), at(7), at(8)];
  return WALKER_RISE + (x <= tx ? ty : ty + ((x - tx) * (sy - ty)) / (sx - tx));
}

function cartPoint({ at, turn }, [x, y, z]) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [at[0] + x * c + z * s, y, at[1] - x * s + z * c];
}
export const onCart = (at) => cartPoint(DRESS.cart, at);
export const PORT = { from: [0.55, 0.30, -0.24], to: [0.66, 0.30, -0.24] };

// Paired scissor arms, cross pins, saddle and hydraulic ram. The same chassis carries
// the two low work stands, with their saddles parked at different heights.
function scissors(kit, m, { x0, x1, z0, z1, chassis, under, stages }, casters) {
  const [cx, cz] = [mid(x0, x1), mid(z0, z1)];
  const [width, depth] = [x1 - x0, z1 - z0];
  block(kit, m.dark, [width, chassis - 0.10, depth], [cx, mid(chassis, 0.10), cz], { r: casters ? 0.035 : 0, open: 'top bottom' });
  block(kit, m.green, [width + 0.06, 0.065, depth + 0.06], [cx, chassis, cz], { r: 0.016, open: 'bottom' });
  const [xa, xb] = [x0 + 0.11, x1 - 0.11];
  if (casters) {
    for (const x of [xa, xb]) for (const z of [z0 + 0.09, z1 - 0.09]) caster(kit, m, [x, 0.073, z], { r: 0.073, deep: 0.034, roof: 0.10, bolt: x === xa ? -1 : 1 });
  }
  const low = chassis + 0.045;
  const step = (under - low) / stages;
  // Each pin's domed heads stand just proud of the arms it holds. A pin half sunk in the chassis or
  // the platform is given which half shows: 1 the upper, -1 the lower.
  const pin = (x, y, half = 0) => {
    const long = depth + 0.045;
    const shaft = new THREE.CylinderGeometry(0.036, 0.036, long, half ? 5 : 10, 1, true, half > 0 ? Math.PI / 2 : -Math.PI / 2, half ? Math.PI : 2 * Math.PI);
    kit.add(shaft, m.silver, x, y, cz, 0, Math.PI / 2);
    for (const side of [-1, 1]) kit.add(disc(0.036, 10, 0.7, half), m.silver, x, y, cz + side * long / 2, side > 0 ? 0 : Math.PI);
  };
  // The lowest arms stand in the chassis's top. The topmost end half inside the platform, or, on a
  // work stand, wholly inside its top.
  const slope = Math.atan2(step, xb - xa) * 180 / Math.PI;
  const foot = { from: 1, turn: Math.min(92, 118 - slope) };
  const head = casters ? { from: -1, turn: 92 - slope } : { turn: 0 };
  for (let i = 0; i < stages; i += 1) {
    const [ya, yb] = [low + i * step, low + (i + 1) * step];
    const ends = (cap) => [i ? { met: true, cap } : foot, i < stages - 1 ? { met: true, cap } : head];
    for (const z of [z0 + 0.035, z1 - 0.035]) {
      arm(kit, m.green, [xa, ya, z - 0.015], [xb, yb, z - 0.015], 0.065, 0.086, { r: 0.015, out: -1, ends: ends(true) });
      arm(kit, m.arm, [xb, ya, z + 0.015], [xa, yb, z + 0.015], 0.055, 0.081, { r: 0.015, out: 1, ends: ends(false) });
    }
    pin(cx, mid(ya, yb));
  }
  if (casters) {
    pin(xa, low, 1);
    pin(xb, under, -1);
    const piston = [mid(xa, cx), low + step * 0.34, cz];
    rail(kit, m.grey, [xa, low, cz], piston, 0.11, 0.09, { r: 0.022, open: 'back' });
    rail(kit, m.silver, piston, [cx, low + step * 0.51, cz], 0.042, 0.048, { grow: 0.03, r: 0 });
  }
}

function platform(kit, m) {
  const { lip, inner, gate, outer, z0, z1, rail: high } = STAND;
  const [z, depth] = [mid(z0, z1), z1 - z0];
  const tray = LIFT.x0 - 0.10;
  const top = DECK - 0.078;
  scissors(kit, m, LIFT, true);
  block(kit, m.arm, [outer - tray, top - LIFT.under, depth], [mid(tray, outer), mid(top, LIFT.under), z], { r: 0.022, open: 'top', beneath: m.under.arm });
  block(kit, m.green, [outer - inner, 0.078, depth], [mid(inner, outer), DECK - 0.039, z], { r: 0.016, square: 'bottom', beneath: m.under.green });
  block(kit, m.tread, [outer - inner - 0.14, 0.006, depth - 0.12], [mid(inner, outer), DECK + 0.003, z], { r: 0, open: 'bottom' });
  block(kit, m.silver, [0.028, 0.008, depth - 0.04], [tray, DECK + 0.004, z], { r: 0, open: 'bottom back front' });

  // A plated top chord and two tapered truss webs carry the extension back to the lift tray.
  for (const edge of [z0 + 0.026, z1 - 0.026]) {
    const heel = [tray + 0.025, LIFT.under + 0.065, edge];
    const toe = [gate + 0.14, top - 0.105, edge];
    rail(kit, m.green, [inner, top - 0.045, edge], [tray + 0.02, top - 0.045, edge], 0.065, 0.09, { r: 0, open: 'front' });
    rail(kit, m.arm, toe, heel, 0.062, 0.07, { r: 0.014 });
    for (const k of [0, 1, 2]) {
      const span = heel[0] - toe[0];
      const [a, b] = [toe[0] + span * k / 3, toe[0] + span * (k + 1) / 3];
      const y = toe[1] + (heel[1] - toe[1]) * k / 3;
      rail(kit, m.silver, [a, y, edge], [b, top - 0.045, edge], 0.047, 0.054, { r: 0 });
    }
    for (const x of [gate, tray, outer - 0.045]) block(kit, m.green, [0.055, high, 0.055], [x, DECK + high / 2, edge], { r: 0.014, open: x === gate ? 'top bottom' : 'bottom' });
    block(kit, m.warn, [0.068, 0.045, 0.068], [gate, DECK + high, edge], { r: 0.014, open: 'bottom' });
    for (const h of [0.48, high - 0.045]) rail(kit, m.green, [gate, DECK + h, edge], [outer - 0.025, DECK + h, edge], 0.045, 0.045, { r: 0.014 });
    block(kit, m.green, [outer - gate, 0.10, 0.025], [mid(gate, outer), DECK + 0.045, edge], { r: 0, open: 'bottom left' });
  }

  block(kit, m.rubber, [inner - lip, 0.09, depth - 0.065], [mid(inner, lip), DECK - 0.045, z], { r: 0.022, open: 'right' });
  const foot = (z) => Math.min(DECK - 0.11, Math.max(DECK - 0.64, (STAND.contact ?? podY)(lip + 0.03, z) + 0.005));
  const [za, zb] = [z0 + 0.04, z1 - 0.04];
  const pad = new THREE.Shape([[za, top], [za, foot(za)], [zb, foot(zb)], [zb, top]].map(([z, y]) => new THREE.Vector2(z, y)));
  kit.add(new THREE.ExtrudeGeometry(pad, { depth: 0.055, bevelEnabled: false }), m.dark, lip + 0.057, 0, 0, -Math.PI / 2);
  block(kit, m.warn, [0.035, 0.008, depth - 0.08], [lip + 0.066, DECK + 0.004, z], { r: 0, open: 'bottom' });

  const lampAt = [outer - 0.045, DECK + high + 0.055, z0 + 0.055];
  block(kit, m.dark, [0.16, 0.12, 0.14], lampAt, { r: 0.022 });
  block(kit, m.lens, [0.12, 0.07, 0.012], [lampAt[0], lampAt[1], lampAt[2] + 0.074], { r: 0, open: 'back' });
  return lampAt;
}

function joins(kit, m, base) {
  const { foot, head, z0, z1, risers, tread, rise } = STAIR;
  const edge = mid(z0, z1);
  for (let i = 1; i < risers; i += 1) {
    const x = foot - i * tread;
    const y = i * rise;
    const nosing = z1 - z0 - 0.016;
    block(kit, m.tread, [tread, 0.045, z1 - z0], [x - tread / 2, y - 0.0225, edge], { r: 0, open: 'back front', beneath: m.under.grey });
    kit.add(new THREE.PlaneGeometry(0.04, nosing), m.warn, x - 0.02, y + 0.002, edge, 0, -Math.PI / 2);
    kit.add(new THREE.PlaneGeometry(nosing, 0.038), m.warn, x + 0.002, y - 0.018, edge, Math.PI / 2);
  }
  for (const z of [z0 - 0.035, z1 + 0.035]) {
    rail(kit, m.arm, [foot - 0.06, 0.09, z], [head, DECK - 0.10, z], 0.075, 0.15, { grow: 0.06, r: 0.018, open: '' });
    rail(kit, m.green, [foot, 0.92, z], [head, DECK + STAND.rail - 0.045, z], 0.047, 0.047, { grow: 0.09, r: 0.014, open: 'front' });
    for (const k of [0, 0.36, 0.72]) {
      const x = foot - (foot - head) * k;
      block(kit, m.green, [0.048, 0.94, 0.048], [x, DECK * k + 0.47, z], { r: 0.014, open: 'top bottom' });
    }
  }

  // A thin enclosed shroud follows the portal volume, independent of the support.
  const { ship: [gx, bottom, gz], half, high, hollow } = THRESHOLD;
  const deep = Math.max(0.5, hollow?.deep ?? 0);
  const tall = Math.max(high, hollow?.high ?? 0);
  const wide = Math.max(2 * half, hollow?.wide ?? 0);
  const [mx, my] = [gx - deep / 2, bottom + tall / 2];
  block(kit, m.grey, [deep + 0.022, tall + 0.018, wide + 0.014], [mx, my, gz], { r: 0.02, open: 'top', beneath: m.under.grey });
  const coverX = gx + 0.012;
  const coverW = wide - 0.12;
  block(kit, m.dark, [0.012, tall * 0.66, coverW], [coverX, my, gz], { r: 0, open: 'left' });
  block(kit, m.silver, [0.012, tall * 0.66 - 0.038, coverW - 0.045], [coverX + 0.008, my, gz], { r: 0, open: 'left' });
  for (const k of [-0.16, 0, 0.16]) block(kit, m.grey, [0.01, 0.025, coverW * 0.6], [coverX + 0.016, my + tall * k, gz], { r: 0, open: 'left back front' });
  block(kit, m.warn, [0.05, 0.008, STAND.z1 - STAND.z0 - 0.13], [gx, DECK + 0.005, gz], { r: 0, open: 'bottom' });

  const leaf = hinge(base, gx, DECK, STAND.z1 - 0.026);
  leaf.name = 'arwing-boarding-gate';
  const gate = batch();
  const span = STAND.z1 - STAND.z0 - 0.052;
  for (const y of [0.48, STAND.rail - 0.045]) rail(gate, m.green, [0, y, -0.015], [0, y, -span], 0.043, 0.044, { r: 0.014, open: 'front' });
  block(gate, m.green, [0.055, STAND.rail - 0.12, 0.053], [0, STAND.rail / 2, -span], { r: 0.014, open: 'top', square: 'bottom' });
  block(gate, m.warn, [0.075, 0.095, 0.063], [0, STAND.rail - 0.045, -span], { r: 0.016, square: 'bottom' });
  gate.done(leaf, false);
  return leaf;
}

function deck(base) {
  const { patch, mark, stripe } = DRESS;
  const [x, z] = patch.at;
  const w = patch.half[0] * 2;
  const z0 = z - patch.half[1];
  const d = stripe.z + stripe.wide / 2 + 0.17 - z0;
  const wide = stripe.half * 2;
  const map = canvasTex(1536, Math.round(1536 * d / wide), (pen, pw, ph) => {
    const ppm = pw / wide;
    const u = (x) => (x + wide / 2) * ppm;
    const v = (z) => (z - z0) * ppm;
    const panelW = w * ppm / 4;
    const panelH = patch.half[1] * ppm / 3;
    const left = u(x - w / 2);
    pen.clearRect(0, 0, pw, ph);
    for (let row = 0; row < 6; row += 1) for (let col = 0; col < 4; col += 1) {
      const i = row * 4 + col;
      const [px, py] = [left + col * panelW, row * panelH];
      pen.fillStyle = '#193751';
      pen.fillRect(px, py, panelW, panelH);
      pen.fillStyle = ['#365D89', '#345881', '#3A6392', '#315478'][i % 4];
      pen.fillRect(px + 1.5, py + 1.5, panelW - 3, panelH - 3);
      pen.fillStyle = 'rgba(173,206,222,0.30)';
      pen.fillRect(px + 3, py + 3, panelW - 6, 1.5);
    }
    for (let i = 0; i < 3200; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(217,234,245,0.12)' : 'rgba(7,26,40,0.25)';
      pen.fillRect(left + w * ppm * hash(i * 3), patch.half[1] * 2 * ppm * hash(i * 3 + 1), 1 + 3 * hash(i * 3 + 2), 1.5);
    }

    // Original maintenance chevrons and green stencilled bay lettering.
    pen.save();
    pen.translate(u(mark.at[0]), v(mark.at[1]));
    pen.scale(mark.r * ppm, mark.r * ppm);
    pen.fillStyle = '#A42F3A';
    for (const y of [-0.40, 0.27]) {
      pen.beginPath();
      for (const [x, z] of [[-0.91, 0.23], [0, -0.25], [0.91, 0.23], [0.50, 0.23], [0, -0.03], [-0.50, 0.23]]) pen.lineTo(x, z + y);
      pen.closePath();
      pen.fill();
    }
    pen.restore();
    for (const [x, z] of WALKER_FEET) {
      pen.save();
      pen.translate(u(x), v(z + 0.13));
      pen.scale(0.53, 1);
      const shadow = pen.createRadialGradient(0, 0, 0, 0, 0, 0.87 * ppm);
      shadow.addColorStop(0, 'rgba(4,13,26,0.56)');
      shadow.addColorStop(1, 'rgba(4,13,26,0)');
      pen.fillStyle = shadow;
      pen.fillRect(-ppm, -ppm, ppm * 2, ppm * 2);
      pen.restore();
    }
    const label = 'WALKER SERVICE';
    const font = fitFont(pen, label, w * ppm * 0.63, Math.round(ppm * 0.54), FACE, 800, 2);
    text(pen, label, u(x - 0.38), v(5.2), { font, color: '#9AC77E', align: 'center', track: '2px' });

    const py = v(stripe.z - stripe.wide / 2);
    const height = stripe.wide * ppm;
    pen.fillStyle = '#1B222B';
    pen.fillRect(0, py, pw, height);
    pen.save();
    pen.beginPath();
    pen.rect(0, py, pw, height);
    pen.clip();
    pen.fillStyle = '#E2BA35';
    for (let px = -ppm; px < pw; px += ppm * 0.56) {
      pen.beginPath();
      pen.moveTo(px + height * 0.61, py);
      pen.lineTo(px + height * 0.61 + ppm * 0.28, py);
      pen.lineTo(px + ppm * 0.28, py + height);
      pen.lineTo(px, py + height);
      pen.closePath();
      pen.fill();
    }
    pen.restore();
    pen.fillStyle = '#CAD7DC';
    pen.fillRect(0, py + height + ppm * 0.06, pw, ppm * 0.045);
  });
  const mat = fitted('#FFFFFF', { rough: 0.93 }, GRIT);
  mat.map = map;
  mat.alphaTest = 0.35;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  const surface = place(base, new THREE.Mesh(new THREE.PlaneGeometry(wide, d), mat), 0, 0.012, z0 + d / 2, false);
  surface.name = 'arwing-service-deck';
  surface.receiveShadow = true;
  surface.rotation.x = -Math.PI / 2;
}

function tanks(kit, m) {
  const { at: [x, z], r, long } = DRESS.tanks;
  const apothem = r * Math.cos(Math.PI / 6);
  for (const row of [0, 1]) for (const col of [-1, 1]) {
    const zz = z + col * (r + 0.045);
    const y = (2 * row + 1) * apothem + 0.055;
    const cyl = (r0, r1, depth, segments, mat, dx, open = false) =>
      kit.add(new THREE.CylinderGeometry(r0, r1, depth, segments, 1, open), mat, x + dx, y, zz, 0, 0, Math.PI / 2);
    cyl(r * 0.82, r * 0.82, long - 0.15, 14, m.ivory, 0, true);
    for (const side of [-1, 1]) {
      const far = side * (long / 2 - 0.055);
      const yaw = side * Math.PI / 2;
      kit.add(disc(r * 0.822, 14), m.bronze, x + far, y, zz, yaw);
      kit.add(disc(r * 0.44, side > 0 ? 12 : 8), m.dark, x + far + side * 0.023, y, zz, yaw);
      if (side > 0) {
        kit.add(disc(r * 0.39, 12), m.silver, x + far + 0.033, y, zz, yaw);
        kit.add(disc(r * 0.30, 12), m.dark, x + far + 0.036, y, zz, yaw);
      }
      kit.add(hoop(r * 0.88, r, 0.066, side > 0 ? 0.018 : 0), m.gold, x + far + side * 0.063, y, zz, yaw);
    }
    // The rails run hoop to hoop, let into them. The upper frames stand on the lower ones' top rails, drawn once.
    const reach = long / 2 - 0.03;
    for (let k = 0; k < (row ? 4 : 6); k += 1) {
      const a = k * Math.PI / 3;
      const shared = !row && (k === 1 || k === 2);
      const [yy, zzz] = [shared ? y + apothem : y + r * Math.sin(a) * 0.93, zz + r * Math.cos(a) * 0.93];
      rail(kit, m.gold, [x - reach, yy, zzz], [x + reach, yy, zzz], 0.076, shared ? 0.128 : 0.076, { r: 0.016 });
    }
  }
  block(kit, m.arm, [0.13, 0.06, 3.8 * r], [x, 4 * apothem + 0.05, z], { r: 0, open: 'bottom' });
  for (const offset of [-0.68, 0.68]) block(kit, m.dark, [0.18, 0.07, 3.6 * r], [x + offset, 0.035, z], { r: 0, open: 'bottom' });
}

// Both cart faces have their own heading, instrument plot and physical controls.
// With `lamps` only what shines is drawn, the screen and the keys, on black.
function cartFace(pen, w, h, diagnostic, lamps = false) {
  pen.fillStyle = '#333F4B';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#95A4AD';
  pen.fillRect(w * 0.027, h * 0.038, w * 0.946, h * 0.924);
  pen.fillStyle = '#202B32';
  pen.fillRect(w * 0.065, h * 0.09, w * 0.87, h * 0.82);
  const title = diagnostic ? 'FLIGHT CHECK' : 'GROUND POWER';
  const font = fitFont(pen, title, w * 0.82, Math.round(h * 0.13), FACE, 800, 1);
  text(pen, title, w * 0.10, h * 0.24, { font, color: '#D8EAE4', track: '1px' });
  if (lamps) {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
  }
  const screen = pen.createLinearGradient(0, h * 0.31, 0, h * 0.68);
  screen.addColorStop(0, '#245C39');
  screen.addColorStop(1, '#123A28');
  pen.fillStyle = screen;
  pen.fillRect(w * 0.102, h * 0.30, w * 0.796, h * 0.39);
  pen.fillStyle = '#387658';
  for (let i = 1; i < 8; i += 1) pen.fillRect(w * (0.10 + i * 0.1), h * 0.31, 1, h * 0.365);
  for (let i = 1; i < 4; i += 1) pen.fillRect(w * 0.105, h * (0.30 + i * 0.097), w * 0.79, 1);
  pen.strokeStyle = '#88F49C';
  pen.lineWidth = h * 0.022;
  pen.beginPath();
  const values = diagnostic ? [0.66, 0.59, 0.22, 0.46, 0.31, 0.62, 0.39, 0.48] : [0.61, 0.61, 0.38, 0.38, 0.32, 0.32, 0.41, 0.41];
  values.forEach((v, i) => pen.lineTo(w * (0.115 + i * 0.11), h * (0.31 + v * 0.37)));
  pen.stroke();
  for (let i = 0; i < 7; i += 1) {
    pen.fillStyle = ['#7EC587', '#C2CCD0', '#C2CCD0', '#C2CCD0', '#C2CCD0', '#E9B64F', '#64B5CD'][i];
    pen.fillRect(w * (0.112 + i * 0.111), h * 0.76, w * 0.077, h * 0.075);
  }
}

function cart(base, kit, m, layout, diagnostic) {
  const { half: [hw, hd], high, turn } = layout;
  const on = (p) => cartPoint(layout, p);
  const panel = (material, size, at, how) => block(kit, material, size, on(at), { yaw: turn, ...how });
  panel(m.grey, [hw * 2, high - 0.33, hd * 2], [0, (high + 0.015) / 2, 0], { r: 0.03, open: 'top bottom' });
  panel(m.dark, [hw * 2 + 0.04, 0.07, hd * 2 + 0.035], [0, 0.165, 0], { r: 0.014, open: 'bottom' });
  panel(m.silver, [hw * 2 + 0.04, 0.09, hd * 2 + 0.03], [0, high - 0.15, 0], { r: 0.024, open: 'bottom' });
  const pitch = diagnostic ? -0.52 : -0.19;
  const shoulder = [0, high - 0.26, hd + (diagnostic ? 0.080 : 0.025)];
  panel(m.dark, [hw * 1.83, 0.53, 0.10], shoulder, { r: 0.022, open: 'back', pitch });
  const offset = 0.052;
  const onFace = [0, shoulder[1] - Math.sin(pitch) * offset, shoulder[2] + Math.cos(pitch) * offset];
  // A painted fascia the hangar lights, whose screen and keys shine of themselves.
  const [across, tall] = [hw * 1.71, 0.49];
  const drawn = (lamps) => canvasTex(Math.round(across * 310), Math.round(tall * 310), (pen, w, h) => cartFace(pen, w, h, diagnostic, lamps));
  const fascia = fitted('#FFFFFF', { rough: 0.5, emissive: '#FFFFFF', ei: 0.7 }, { ...ENAMEL, chips: 0, grime: 0.1 });
  fascia.map = drawn(false);
  fascia.emissiveMap = drawn(true);
  const face = place(base, new THREE.Mesh(new THREE.PlaneGeometry(across, tall), fascia), 0, 0, 0, false);
  face.name = diagnostic ? 'arwing-diagnostics' : 'arwing-power';
  face.position.set(...on(onFace));
  face.rotation.set(pitch, turn, 0, 'YXZ');

  for (const side of [-1, 1]) {
    const inward = side > 0 ? 'left bottom back' : 'right bottom back';
    panel(m.warn, [0.012, 0.09, hd * 1.32], [side * (hw + 0.006), high * 0.59, 0], { r: 0, open: inward });
    panel(m.dark, [0.012, 0.13, hd * 1.38], [side * (hw + 0.006), high * 0.38, 0], { r: 0, open: inward });
    for (const end of [-1, 1]) caster(kit, m, on([side * (hw - 0.075), 0.077, end * (hd - 0.065)]), { r: 0.077, deep: 0.034, roof: 0.13, bolt: side }, turn);
    rail(kit, m.dark, on([side * hw * 0.81, high - 0.29, -hd]), on([side * hw * 0.81, high + 0.04, -hd - 0.09]), 0.035, 0.035, { r: 0 });
  }
  rail(kit, m.silver, on([-hw * 0.81, high + 0.04, -hd - 0.09]), on([hw * 0.81, high + 0.04, -hd - 0.09]), 0.037, 0.037, { grow: 0.03, open: '' });
}

function leads(kit, m, second) {
  const [ex, ez] = DRESS.hose.at(-1);
  const [px, , pz] = onCart(PORT.to);
  // The pale line stays on the outboard apron, curving around the fighter's nose and
  // the front of the stair. The diagnostic lead loops back on the carts' side.
  // A lead is drawn in `steps` lengths, each turning about as much as the next, so the tight bends
  // are as round as the long runs; past the share `near` of the way its lengths are twice as close.
  const tube = (points, radius, steps, sides, mat, near = 1) => {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const fine = 1600;
    const turns = [0];
    for (let i = 1; i <= fine; i += 1) {
      const [a, b] = [i - 1, i].map((k) => path.getPoint(k / fine));
      const bend = path.getTangent((i - 1) / fine).angleTo(path.getTangent(i / fine));
      turns.push(turns[i - 1] + (bend + 0.04 * a.distanceTo(b)) * (i / fine > near ? 2 : 1));
    }
    const along = Array.from({ length: steps + 1 }, (_, k) => turns.findIndex((turn) => turn >= (turns[fine] * k) / steps - 1e-9) / fine);
    path.getUtoTmapping = (u) => along[Math.round(u * (along.length - 1))];
    const hose = new THREE.TubeGeometry(path, along.length - 1, radius, sides);
    const p = hose.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setY(i, Math.max(p.getY(i), 0.014));
    // What lies on the deck faces only the deck, and is left out.
    const index = hose.index.array;
    const seen = [];
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i], index[i + 1], index[i + 2]];
      if (corners.some((k) => p.getY(k) > 0.03)) seen.push(...corners);
    }
    kit.add(hose.setIndex(seen), mat);
  };
  // At each end the hose runs straight out of its coupling before it bends down to the deck.
  const out = ([x, y, z], along) => [x, y, z + along];
  const plug = [ex, 0.25, ez - 0.03];
  coupling(kit, m.silver, onCart(PORT.from), onCart(PORT.to));
  coupling(kit, m.silver, plug, out(plug, 0.12));
  tube([onCart([PORT.to[0] - 0.03, PORT.to[1], PORT.to[2]]), onCart([PORT.to[0] + 0.07, PORT.to[1] - 0.02, PORT.to[2]]), [px + 0.14, 0.085, pz - 0.21], [-3.0, 0.058, 8.1], [-0.65, 0.056, 8.64],
    [2.25, 0.058, 7.78], [2.82, 0.056, 5.1], [ex - 0.24, 0.056, ez + 1.3], [ex - 0.1, 0.1, ez + 0.64], [ex - 0.02, 0.2, ez + 0.27], out(plug, 0.09)], 0.040, 35, 7, m.ivory, 0.66);
  const [x, z] = second.at;
  tube([[x - 0.03, 0.24, z + 0.40], [x + 0.18, 0.047, z + 0.67], [x + 0.20, 0.043, z + 1.06],
    [x - 0.23, 0.042, z + 1.32], [px - 0.22, 0.044, pz + 0.8], [px - 0.07, 0.17, pz + 0.32]], 0.025, 17, 6, m.dark);
}

function workStands(kit, m) {
  for (const [x, z, top] of [[-3.65, -2.85, 0.58], [3.88, 1.46, 1.25]]) {
    const lift = { x0: x - 0.53, x1: x + 0.53, z0: z - 0.36, z1: z + 0.36, chassis: 0.16, under: top - 0.08, stages: 1 };
    scissors(kit, m, lift, false);
    // Two rubber skids, from the deck up into the chassis.
    for (const side of [-1, 1]) block(kit, m.rubber, [0.12, 0.108, 0.68], [x + side * 0.42, 0.054, z], { r: 0.022, open: 'top bottom' });
    block(kit, m.green, [1.14, 0.10, 0.80], [x, top - 0.05, z], { r: 0.02, open: 'bottom' });
    block(kit, m.tread, [0.94, 0.013, 0.58], [x, top + 0.006, z], { r: 0, open: 'bottom' });
    for (const sx of [-1, 1]) block(kit, m.green, [0.044, 0.28, 0.043], [x + sx * 0.48, top + 0.14, z - 0.33], { r: 0.012, open: 'top bottom' });
    rail(kit, m.green, [x - 0.502, top + 0.27, z - 0.33], [x + 0.502, top + 0.27, z - 0.33], 0.043, 0.043, { r: 0.012, open: '' });
  }
  for (const [x, z, turn] of [[-3.5, 3.8, -0.4], [1.76, -3.65, 0.3], [4.1, -0.85, -0.4]]) {
    block(kit, m.dark, [0.45, 0.06, 0.30], [x, 0.04, z], { r: 0.03, open: 'bottom', square: 'top', yaw: turn });
    block(kit, m.grey, [0.31, 0.19, 0.17], [x, 0.17, z], { r: 0.026, open: 'bottom', yaw: turn, pitch: -0.45 });
    kit.add(new THREE.PlaneGeometry(0.26, 0.09), m.lens, x + Math.sin(turn) * 0.079, 0.208, z + Math.cos(turn) * 0.079, turn, -0.45);
  }
  // Portable hose reel: two turns of the pale hose between steel flanges with eased rims, a darker
  // recessed hub in the near one, on a plate.
  const [x, y, z] = [-4.08, 0.225, 8.29];
  block(kit, m.grey, [0.42, 0.045, 0.34], [x, 0.025, z], { r: 0.014, open: 'bottom' });
  turned(kit, m.ivory, [x - 0.096, y, z], [x, y, z], [[0.145, 0], [0.178, 0.048], [0.145, 0.096], [0.178, 0.144], [0.145, 0.192]], 14, Math.PI);
  for (const side of [-1, 1]) {
    turned(kit, m.grey, [x + side * 0.094, y, z], [x + side, y, z], [[0.14, 0], [0.2, 0.006], [0.184, 0.026]], 20);
    kit.add(disc(0.184, 20), m.grey, x + side * 0.12, y, z, side * Math.PI / 2);
  }
  kit.add(disc(0.123, 20), m.dark, x + 0.122, y, z, Math.PI / 2);
  kit.add(disc(0.073, 16), m.bronze, x + 0.124, y, z, Math.PI / 2);
}

// A partial bulkhead leaves the hangar opening visible off the port side. The ceiling rail
// has its own practicals and the crane hook hangs from a compact trolley on twin cables.
function bulkhead(kit, m) {
  const z = -7.45;
  block(kit, m.dark, [8.8, 7.72, 0.19], [-0.3, 3.865, z], { r: 0, open: 'bottom' });
  for (const x of [-3.2, -0.32, 2.56]) {
    // Three painted plates to a bay, a dark seam between them; the columns cover their ends.
    for (const row of [0, 1, 2]) block(kit, m.wall, [2.70, 2.473, 0.16], [x, 1.3665 + row * 2.5035, z + 0.12], { r: 0.022, open: 'back left right' });
    block(kit, m.silver, [1.64, 1.52, 0.066], [x, 1.02, z + 0.205], { r: 0.014, open: 'back' });
    for (const i of [0, 1, 2]) kit.add(new THREE.PlaneGeometry(0.34, 0.026), m.dark, x - 0.49, 0.48 + i * 0.074, z + 0.24);
  }
  for (const x of [-4.66, -1.80, 1.08, 3.97]) {
    const lower = [x, 1.15, z + 0.24];
    const upper = [x, 6.19, z + 0.24];
    rail(kit, m.silver, [x, 0.16, z + 0.68], lower, 0.26, 0.31, { grow: 0.16, r: 0.03, open: '' });
    rail(kit, m.silver, lower, upper, 0.25, 0.27, { grow: 0.14, r: 0.03, open: 'top back front' });
    rail(kit, m.wall, upper, [x, 7.72, z + 0.61], 0.26, 0.27, { grow: 0.14, r: 0.03, open: 'front' });
    for (const dx of [-0.23, -0.12]) {
      // The two flats toward the wall are never seen, and are left out.
      kit.add(new THREE.CylinderGeometry(0.043, 0.043, 6.86, 4, 1, true, -Math.PI * 2 / 3, Math.PI * 4 / 3), m.grey, x + dx, 3.80, z + 0.32);
    }
  }
  block(kit, m.dark, [0.18, 5.86, 2.9], [4.04, 2.93, -6.08], { r: 0, open: 'bottom' });
  block(kit, m.wall, [0.06, 5.52, 2.72], [3.93, 2.95, -6.10], { r: 0.02, open: 'right' });

  block(kit, m.grey, [11.45, 0.22, 0.48], [-1.13, 7.66, -6.7], { r: 0.035, beneath: m.under.grey });
  for (const x of [-5.77, -3.74, -1.71, 0.32, 2.35, 4.12]) {
    block(kit, m.dark, [1.54, 0.15, 0.33], [x, 7.54, -6.65], { r: 0, open: 'top back' });
    kit.add(new THREE.PlaneGeometry(1.32, 0.25), m.lens, x, 7.464, -6.65, 0, Math.PI / 2);
  }
  const [x, hookZ] = [-5.74, -6.60];
  block(kit, m.gold, [0.60, 0.27, 0.40], [x, 7.35, hookZ], { r: 0.045, open: 'top', beneath: m.under.gold });
  for (const dx of [-0.105, 0.105]) rail(kit, m.grey, [x + dx, 7.26, hookZ], [x + dx, 5.16, hookZ], 0.041, 0.041, { r: 0 });
  block(kit, m.gold, [0.38, 0.25, 0.22], [x, 5.12, hookZ], { r: 0.045, beneath: m.under.gold });
  const hook = new THREE.Shape([[-0.11, 0.05], [0.08, 0.05], [0.10, -0.18], [0.23, -0.20], [0.32, -0.08],
    [0.38, -0.15], [0.34, -0.30], [0.23, -0.40], [0.05, -0.39], [-0.08, -0.28]].map(([x, y]) => new THREE.Vector2(x, y)));
  kit.add(smoothed(new THREE.ExtrudeGeometry(hook, { depth: 0.11, bevelEnabled: false }), 1), m.silver, x, 4.98, hookZ - 0.055);
}

export function berth(g) {
  const base = ground(g);
  const kit = batch();
  const mat = materials();
  const lamp = platform(kit, mat);
  const leaf = joins(kit, mat, base);
  deck(base);

  const dressing = new THREE.Group();
  dressing.name = 'arwing-service-dressing';
  base.add(dressing);
  const second = { at: [-3.03, 6.61], half: [0.43, 0.32], high: 0.97, turn: -0.26 };
  tanks(kit, mat);
  cart(dressing, kit, mat, DRESS.cart, false);
  cart(dressing, kit, mat, second, true);
  workStands(kit, mat);
  leads(kit, mat, second);
  bulkhead(kit, mat);
  kit.done(base);
  glow(base, '#D1EDFF', 0.44, lamp[0], lamp[1], lamp[2] + 0.08, 0.38);
  return { base, leaf };
}
