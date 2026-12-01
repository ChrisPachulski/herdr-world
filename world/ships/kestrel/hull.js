// The Kestrel's hull, from outside (design.md section 2; frames 01-03, 05-11, 14, 16, 17, 19, 21,
// 23-25, 39): the oval body lofted through plan.js's stations with a crease along the nose's chine
// and a flat belly under the hold, the drooping nose cone and its pitot probe; the canopy, a fixed
// windscreen with a centre post and the side-hinged section with one bow, tinted glass in a dark
// frame, hinge arms, a stay, a seal and two latches; straight tapered wings of a real section, cut
// for the flap and the elevon, tip tanks in the operator's orange with a lamp recess and static
// wicks; the root gloves with the intake mouths (lip, splitter, a dark duct) carried aft as trunks
// under the cargo door into the nacelles, nozzles of twelve petals; four grilled lift ports and the
// nose's attitude ports; two canted fins faired into the hump, the spine hatch's outline; dark heat
// shield tiles under the body and the inner wings; panel lines, access panels, antennas, the kick
// step recesses; the landing gear in its wells, and the cargo door on the +x side.
//
//   airframe(g, m, look)   the ship alone, for build() and for the flight (burn.js), which shows it
//                          round the canopy. Returns { canopy, cargo, engine, doors, stay, strut }:
//                            canopy   the canopy's hinge group along the -x rail (rotation.z)
//                            cargo    the cargo door's hinge group along its head (rotation.z)
//                            engine   { cores, flames, plumes, lifts, rcs }: what burn.js engines() lights
//                            doors    the gear doors, each a hinge group (gear())
//                            stay     the canopy's stay rod, set by canopy()
//                            strut    the cargo door's gas strut, set by cargo()
//   build(g, m, made)      the airframe, the landing gear and the lift jets' blast on the deck; with
//                          `made` (the Blender hull, hullglb.js) only the tub, the seats and the
//                          engines' lit parts, the moving parts and legs being the model's nodes
//                          (engine.blast, in a ground() group); returns the parts, with
//                          legs { nose, mains }: the leg() groups, which fold
//   canopy(parts)          the canopy at the turn kit.js motion gives it
//   cargo(parts, open)     the cargo door, 0 shut to 1 up
//   gear(parts, drive)     the gear doors, open on the berth and shut as the gear folds away
//
// Everything is placed by plan.js's numbers. What is this file's own (the wing's section, the
// gloves' and trunks' rings, the tip tanks, the smoothing of the nose cone) is derived from them
// below and says so.
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge, leg, ground } from '../stock.js';
import { legs } from '../hullglb.js';
import { PAL, batch, canopyTurn, smooth, clamp, pool, hash } from './kit.js';
import {
  BODY, NOSE, TAIL, PITOT, sectionAt, WING, leAt, teAt, wingTop, wingThick, GLOVE, INTAKE, TRUNK, NACELLE, NOZZLE,
  LIFTS, RCS, FIN, SPINE, RAIL, BUBBLE, WINDSCREEN, BOW, HINGE, CARGO, GEAR, COCKPIT, SEATS, HOLD, LADDER, KICK,
} from './plan.js';

///////////////
// Shapes
///////////////

const lerp = (a, b, k) => a + (b - a) * k;
const spow = (v, p) => Math.sign(v) * Math.abs(v) ** p;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => {
  const l = Math.hypot(...a);
  return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 1, 0];
};
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
const mirror = (side, at) => (u, v) => {
  const p = at(u, v);
  return [side * p[0], p[1], p[2]];
};

// The normal of a surface at(u, v), from the surface itself, one-sided at the edges of
// [u0, u1] x [v0, v1], so that two skins meeting along an edge keep a crease there.
function normalOf(at, u, v, [u0, u1], [v0, v1]) {
  for (const k of [1e-4, 3e-3, 3e-2]) {
    const du = (u1 - u0) * k;
    const dv = (v1 - v0) * k;
    const pu = sub(at(Math.min(u1, u + du), v), at(Math.max(u0, u - du), v));
    const pv = sub(at(u, Math.min(v1, v + dv)), at(u, Math.max(v0, v - dv)));
    const n = cross(pu, pv);
    if (Math.hypot(...n) > 1e-14) return unit(n);
  }
  return [0, 1, 0];
}

// A smooth skin over a grid of parameters: at(u, v) is a point [x, y, z] for each u of `us` and v
// of `vs` (both rising). Its normals come from the surface and face the way want(p) points at the
// grid's middle (or at `probe`, [u, v]); skip(ua, ub, va, vb) leaves a cell out; uv(u, v, p) maps
// a texture.
function grid(at, us, vs, { want, probe, skip, uv } = {}) {
  const ur = [us[0], us[us.length - 1]];
  const vr = [vs[0], vs[vs.length - 1]];
  const [pu, pv] = probe ?? [us[us.length >> 1], vs[vs.length >> 1]];
  const face = want && dot(normalOf(at, pu, pv, ur, vr), want(at(pu, pv))) < 0 ? -1 : 1;
  const position = [];
  const normal = [];
  const tex = [];
  for (const v of vs) {
    for (const u of us) {
      const p = at(u, v);
      const n = normalOf(at, u, v, ur, vr);
      position.push(...p);
      normal.push(n[0] * face, n[1] * face, n[2] * face);
      tex.push(...(uv ? uv(u, v, p) : [0, 0]));
    }
  }
  const index = [];
  const w = us.length;
  for (let j = 0; j + 1 < vs.length; j += 1) {
    for (let i = 0; i + 1 < w; i += 1) {
      if (skip?.(us[i], us[i + 1], vs[j], vs[j + 1])) continue;
      const a = j * w + i;
      const [b, c, d] = [a + 1, a + w, a + w + 1];
      if (face > 0) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2));
  geometry.setIndex(index);
  return geometry;
}

// The same surface moved `lift` out along its own normal (want(p) says which way is out): a patch
// or a decal laid just proud of the skin, never coplanar with it.
function lifted(at, lift, want, ur, vr) {
  return (u, v) => {
    const p = at(u, v);
    let n = normalOf(at, u, v, ur, vr);
    if (dot(n, want(p)) < 0) n = [-n[0], -n[1], -n[2]];
    return add(p, n, lift);
  };
}

// A fan of triangles closing a ring of points round its middle, facing the way want points.
function fan(points, want, middle) {
  const mid = middle ?? [0, 1, 2].map((c) => points.reduce((s, p) => s + p[c], 0) / points.length);
  const n = cross(sub(points[0], mid), sub(points[1], mid));
  const flip = dot(n, want) < 0;
  const position = [];
  points.forEach((p, k) => {
    const q = points[(k + 1) % points.length];
    position.push(...mid, ...(flip ? q : p), ...(flip ? p : q));
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A thin line w wide along `points` (each with its normal), `lift` proud of the surface.
function ribbon(points, normals, w, lift = 0.003) {
  const position = [];
  const normal = [];
  const index = [];
  points.forEach((p, i) => {
    const t = sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]);
    const n = normals[i];
    const side = unit(cross(n, t));
    const o = add(p, n, lift);
    position.push(...add(o, side, -w / 2), ...add(o, side, w / 2));
    normal.push(...n, ...n);
    if (i > 0) {
      const a = 2 * (i - 1);
      index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

// A bar of w by d along a path of points, its d side kept toward `across`: a frame round an arch,
// a rail along a sill.
function tube(path, w, d, across) {
  const position = [];
  const normal = [];
  const index = [];
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  path.forEach((p, i) => {
    const t = unit(sub(path[Math.min(path.length - 1, i + 1)], path[Math.max(0, i - 1)]));
    const side = unit(cross(across, t));
    const deep = unit(cross(t, side));
    for (let k = 0; k < 4; k += 1) {
      const [a, b] = corners[k];
      const [c, e] = corners[(k + 1) % 4];
      const n = unit(add(add([0, 0, 0], side, a + c), deep, b + e));
      position.push(...add(add(p, side, (a * w) / 2), deep, (b * d) / 2), ...add(add(p, side, (c * w) / 2), deep, (e * d) / 2));
      normal.push(...n, ...n);
    }
    if (i > 0) {
      for (let k = 0; k < 4; k += 1) {
        const a = (i - 1) * 8 + 2 * k;
        const b = i * 8 + 2 * k;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setIndex(index);
  return geometry;
}

// The matrix that sets a part made facing +z (its top toward +y) at `at`, facing `normal`.
function facingMatrix(at, normal, up = [0, 1, 0]) {
  const z = new THREE.Vector3(...normal).normalize();
  let y = new THREE.Vector3(...up).addScaledVector(z, -new THREE.Vector3(...up).dot(z));
  if (y.lengthSq() < 1e-8) y = new THREE.Vector3(0, 0, 1).addScaledVector(z, -z.z);
  y.normalize();
  const x = y.clone().cross(z);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at);
}

// A canvas texture, or none where there is no canvas to draw on (the checks, the tests).
function painted(w, h, draw, repeat = false) {
  if (typeof document === 'undefined') return null;
  const texture = canvasTex(w, h, draw);
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

// A lit, smooth surface with a picture on it; plain `color` where there is no canvas.
function decorated(color, texture, o = {}) {
  const material = std(texture ? '#FFFFFF' : color, { flat: false, ...o });
  if (texture) material.map = texture;
  return material;
}

// The same solid turned inside out: faces wound the other way, normals reversed (for a lining that
// is seen from inside, so it needs no material of its own).
function inward(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of ['position', 'normal', 'uv']) {
    const a = g.attributes[name];
    if (!a) continue;
    for (let i = 0; i + 2 < a.count; i += 3) {
      for (let c = 0; c < a.itemSize; c += 1) {
        const t = a.array[(i + 1) * a.itemSize + c];
        a.array[(i + 1) * a.itemSize + c] = a.array[(i + 2) * a.itemSize + c];
        a.array[(i + 2) * a.itemSize + c] = t;
      }
    }
  }
  const n = g.attributes.normal;
  for (let i = 0; i < n.array.length; i += 1) n.array[i] = -n.array[i];
  return g;
}

// Several geometries as one (each made non-indexed).
function join(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const size = flat[0].attributes[name].itemSize;
    const array = new Float32Array(flat.reduce((n, g) => n + g.attributes[name].array.length, 0));
    let k = 0;
    for (const g of flat) {
      array.set(g.attributes[name].array, k);
      k += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, size));
  }
  return out;
}

// A material drawn a little nearer than the skin it lies on, so the two never fight.
function proud(material) {
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  material.polygonOffsetUnits = -2;
  return material;
}

///////////////
// The body
///////////////

const N = 32;                                       // points round the body
const STEP = (2 * Math.PI) / N;
const ROWS = BODY.map((row) => row[0]);
const LAST = BODY.length - 1;
const NOSE_FROM = ROWS.findIndex((z) => z >= WINDSCREEN.base[0] - 1e-6);   // the cone is smoothed from the windscreen's base
const TAIL_TO = ROWS.findIndex((z) => z > HOLD.aft);                       // and the tail aft of the hold's end
const OPEN = [BUBBLE[0][0], WINDSCREEN.arch[0]];    // the body is open over the cockpit between these
const TILE = 0.6;                                   // metres a repeat of the heat-shield texture covers

// A station's parameter j smoothed between rows i0 and i1 by a cubic through them.
function hermite(z, j, i0, i1) {
  let i = i0;
  while (i + 1 < i1 && z > ROWS[i + 1]) i += 1;
  const slope = (k) => {
    const a = Math.max(i0, k - 1);
    const b = Math.min(i1, k + 1);
    return (BODY[b][j] - BODY[a][j]) / (ROWS[b] - ROWS[a]);
  };
  const h = ROWS[i + 1] - ROWS[i];
  const t = (z - ROWS[i]) / h;
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * BODY[i][j] + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * BODY[i + 1][j] + (t3 - t2) * h * slope(i + 1);
}

// The body's section at z: plan.js's stations, straight between them along the cabin, smoothed
// into the nose cone and the tail (never inside the plan's own line aft, where the hold's walls
// follow it), and the nose's tip rounded.
function section(z) {
  const s = sectionAt(z);
  if (z > ROWS[LAST - 1]) {
    const [a, b] = [BODY[LAST - 1], BODY[LAST]];
    const u = (z - a[0]) / (b[0] - a[0]);
    const k = Math.sqrt(Math.max(0, 1 - u * u));
    const mid = lerp(a[2], b[2], u);
    const up = b[3] - b[2] + (a[3] - a[2] - (b[3] - b[2])) * k;
    const down = b[2] - b[4] + (a[2] - a[4] - (b[2] - b[4])) * k;
    return { ...s, hw: b[1] + (a[1] - b[1]) * k, mid, top: mid + up, belly: mid - down };
  }
  if (z >= ROWS[NOSE_FROM]) {
    const h = (j) => hermite(z, j, NOSE_FROM, LAST - 1);
    return { ...s, hw: h(1), mid: h(2), top: h(3), belly: h(4) };
  }
  if (z <= ROWS[TAIL_TO]) {
    const h = (j) => hermite(z, j, 0, TAIL_TO);
    return { ...s, hw: Math.max(s.hw, h(1)), top: Math.max(s.top, h(3)), belly: Math.min(s.belly, h(4)) };
  }
  return s;
}

// The chine: a crease along the widest line of the nose, from the windscreen forward, fading out
// on the cone's tip (frames 11, 14).
const chine = (z) => 0.07 * smooth((z - WINDSCREEN.base[0]) / 0.9) * (1 - smooth((z - 6.5) / 0.8));

// A point of the body's skin at station z, `a` radians round from the widest line on +x.
function bodyPoint(z, a) {
  const s = section(z);
  const c = Math.cos(a);
  const v = Math.sin(a);
  const p = v >= 0 ? s.pa : s.pb;
  const ry = v >= 0 ? s.top - s.mid : s.mid - s.belly;
  const ridge = 1 + chine(z) * (1 - Math.abs(v)) ** 3;
  return [s.hw * ridge * spow(c, 2 / p), s.mid + ry * spow(v, 2 / p), z];
}

// The angle round the section at z where the skin is at height y (on +x).
function angleAt(z, y) {
  const s = section(z);
  if (y >= s.mid) return Math.asin(clamp((y - s.mid) / (s.top - s.mid)) ** (s.pa / 2));
  return -Math.asin(clamp((s.mid - y) / (s.mid - s.belly)) ** (s.pb / 2));
}

// The skin's x on +x at height y and station z; its height over |x| on top and under it below.
const sideAt = (z, y) => bodyPoint(z, angleAt(z, y))[0];
function topAt(z, x) {
  const s = section(z);
  return s.mid + (s.top - s.mid) * clamp(1 - Math.min(1, Math.abs(x) / s.hw) ** s.pa) ** (1 / s.pa);
}
function bellyAt(z, x) {
  const s = section(z);
  return s.mid - (s.mid - s.belly) * clamp(1 - Math.min(1, Math.abs(x) / s.hw) ** s.pb) ** (1 / s.pb);
}

// The columns round the body: evenly spaced, but where the cargo door is, the two on its +x side
// are drawn onto its head and its sill, so the skin is cut exactly round it.
const HEAD = 3;
const SILLCOL = N - 3;
function doorShare(z) {
  const [a, b] = CARGO.z;
  return clamp(1 - (z < a ? a - z : z > b ? z - b : 0) / 0.6);
}
function column(k, z) {
  const f = doorShare(z);
  if (k === HEAD && f > 0) return lerp(k * STEP, angleAt(z, CARGO.head), f);
  if (k === SILLCOL && f > 0) return lerp(k * STEP, 2 * Math.PI + angleAt(z, CARGO.sill), f);
  return k * STEP;
}
function bodyAngle(u, z) {
  const k = Math.floor(u);
  const t = u - k;
  return t > 1e-9 ? lerp(column(k, z), column(k + 1, z), t) : column(k, z);
}
const bodyAt = (u, z) => bodyPoint(z, bodyAngle(u, z));
const outOfBody = (p) => [p[0], p[1] - section(p[2]).mid, 0];
const bodyNormal = (u, z) => unit(outOfBody(bodyAt(u, z)));

// The rings the body is lofted through: every station along the cabin, and more where the nose,
// the tail, the canopy's edges and the cargo door's edges need them.
const BODY_Z = [...new Set([
  TAIL, -6.75, -6.40, -5.40, -4.90, -4.40, CARGO.z[0], -2.60, CARGO.z[1], -1.40, -0.50, 1.25, OPEN[0], 2.20,
  2.90, 3.40, OPEN[1], 3.95, 4.30, 4.75, 5.20, 5.70, 6.20, 6.60, 7.00, 7.20, 7.33, NOSE,
])].sort((a, b) => a - b);

// The heat-shield texture's u: the length along the skin round the section from the belly's middle.
function arcFrom(u, z) {
  const k0 = N * 0.75;
  let s = 0;
  const steps = Math.max(1, Math.ceil(Math.abs(u - k0) * 2));
  for (let i = 0; i < steps; i += 1) s += Math.hypot(...sub(bodyAt(lerp(k0, u, (i + 1) / steps), z), bodyAt(lerp(k0, u, i / steps), z)));
  return Math.sign(u - k0) * s;
}

///////////////
// The wing
///////////////

// The wing's section (this file's own, inside the plan's planform and thicknesses): the top at
// wingTop on a plateau from the blunt leading edge back to a third of the chord, so the walkway
// lies on it; the leading edge round, the trailing edge sharp; 58% of the thickness over the chord.
const ABOVE = 0.58;
const PLATEAU = 0.32;
const blunt = (x) => lerp(0.06, 0.14, clamp((Math.abs(x) - 3.4) / (WING.tip - 3.4)));
// A point on the wing at |x|, chord share f from the leading edge, on its upper or lower face.
function wingPoint(x, f, lower, side = 1) {
  const t = wingThick(x);
  const yc = wingTop(x) - ABOVE * t;
  const fp = blunt(x);
  const e = f >= fp ? 1 : Math.sqrt(Math.max(0, 1 - (1 - f / fp) ** 2));
  const d = f <= PLATEAU ? 1 : 1 - 0.97 * ((f - PLATEAU) / (1 - PLATEAU)) ** 1.7;
  const y = lower ? yc - (1 - ABOVE) * t * e * d : yc + ABOVE * t * e * d;
  return [side * x, y, leAt(x) - f * (leAt(x) - teAt(x))];
}
// The wing as a surface of s, -1 at the upper trailing edge through 0 at the leading edge to 1 at
// the lower trailing edge, and x out along the span.
const wingAt = (side) => (s, x) => wingPoint(x, s * s, s > 0, side);
const chordAt = (x, z) => (leAt(x) - z) / (leAt(x) - teAt(x));
const SECTION_S = [0, 0.1, 0.2, 0.32, 0.45, Math.sqrt(0.36), 0.71, Math.sqrt(1 - WING.hinge), 0.93, 1];
const FLAP = WING.flap.map((k) => WING.root + k * (WING.tip - WING.root));
const ELEVON = WING.elevon.map((k) => WING.root + k * (WING.tip - WING.root));
const BAY = [LADDER.x - LADDER.half - 0.04, LADDER.x + LADDER.half + 0.04];
const MID_SPAN = (WING.root + WING.tip) / 2;
// The tip tanks (this file's own): bodies of revolution on the tips, out to WING.fairing, the wing
// running on into them.
const TANK = { x: (WING.tip + WING.fairing) / 2, r: (WING.fairing - WING.tip) / 2 };
TANK.y = wingTop(WING.tip) - ABOVE * wingThick(WING.tip);
TANK.nose = leAt(WING.tip) + 0.34;
TANK.tail = teAt(WING.tip) - 0.14;
const tankR = (k) => TANK.r * (k < 0.35 ? Math.sin((k / 0.35) * (Math.PI / 2)) : k > 0.8 ? Math.cos(((k - 0.8) / 0.2) * (Math.PI / 2)) ** 0.6 : 1);
const WING_X = [WING.root, FLAP[0], 2.0, BAY[0], BAY[1], MID_SPAN, 4.6, 5.4, ELEVON[1], TANK.x];
// Where each tip tank's lamp recess is (markings.js lays the lens in it): on its nose, outboard.
export const LAMP = { k: 0.15 };
LAMP.at = [TANK.x + tankR(LAMP.k), TANK.y, lerp(TANK.nose, TANK.tail, LAMP.k)];

///////////////
// The gloves, the trunks and the nacelles
///////////////

// Each side's glove, trunk and nacelle are one skin, lofted from the engine face at the duct's end
// forward to the intake's lip, round it, then back along the body side under the wing, under the
// cargo door and up into the nacelle. Its rings (this file's own, from the plan's numbers): z,
// inner and outer x, bottom and top, squareness, and how far the ring is slanted back to the
// glove's front line (from the body at GLOVE.fore to the wing's leading edge at GLOVE.x).
const SLANT = (GLOVE.fore - leAt(GLOVE.x)) / (GLOVE.x - WING.root);
const MOUTH = (INTAKE.x[0] + INTAKE.x[1]) / 2;
const LIP = GLOVE.fore - (MOUTH - WING.root) * SLANT;   // the lip's front at the mouth's middle
const [IX0, IX1] = INTAKE.x;
const [IY0, IY1] = INTAKE.y;
const LP = Math.min(INTAKE.lip, 0.03);              // the lip stands no more than 3 cm proud of the glove
const MY1 = IY1 - 0.04;                             // the mouth's top, dropped so the lip rides on the wing root's top
const UNDER = CARGO.sill - 0.04;                    // the trunk keeps under the cargo door's sill
const NAC = (z, r) => [z, NACELLE.x - r, NACELLE.x + r, NACELLE.y - r, NACELLE.y + r, 2, 0];
const POD = [
  [LIP - 0.24, IX0 + 0.08, IX1 - 0.08, IY0 + 0.05, MY1 - 0.04, 3, 1],      // the duct's end, at the engine face, ahead of the wing's edge
  [LIP - 0.13, IX0 + 0.02, IX1 - 0.02, IY0 + 0.015, MY1 - 0.015, 2.8, 1],
  [LIP - 0.03, IX0, IX1, IY0, MY1, 2.4, 1],                                // the lip's inside
  [LIP, IX0 - LP / 2, IX1 + LP / 2, IY0 - LP / 2, MY1 + LP / 2, 2.4, 1],   // its front
  [LIP - 0.05, IX0 - LP, IX1 + LP, IY0 - LP, MY1 + LP, 2.4, 1],            // its outside
  [LIP - 0.42, IX0 - LP - 0.08, IX1 + LP + 0.06, GLOVE.low + 0.04, MY1 + LP - 0.01, 2.6, 1],
  [1.60, 0.85, GLOVE.x, GLOVE.low, WING.top - 0.02, 3, 0.5],
  [0.0, 0.75, GLOVE.x + 0.03, GLOVE.low, WING.top - 0.04, 3, 0],
  [TRUNK.z[0], TRUNK.x - TRUNK.half, TRUNK.x + TRUNK.half, GLOVE.low - 0.01, UNDER, 3, 0],
  [-3.40, TRUNK.x - TRUNK.half - 0.04, TRUNK.x + TRUNK.half - 0.02, GLOVE.low + 0.06, UNDER + 0.01, 3, 0],
  [CARGO.z[0] - 0.1, TRUNK.x - TRUNK.half - 0.06, TRUNK.x + TRUNK.half + 0.02, GLOVE.low + 0.12, UNDER + 0.05, 2.8, 0],
  [-4.55, NACELLE.x - 0.46, NACELLE.x + 0.46, NACELLE.y - 0.5, NACELLE.y + 0.36, 2.3, 0],
  NAC(-5.20, NACELLE.r),
  NAC(NACELLE.z1 + NOZZLE.long, NOZZLE.r + 0.035),
];
const POD_LIP = [2, 4];                             // the rings the lip runs between
const POD_AFT = 6;                                  // the first ring not slanted to the glove's front
const POD_B = range(0, 2 * Math.PI, 20);            // 20 points a ring: a smooth oval mouth, no octagon

// The pod's ring at v (0 to POD.length - 1), between its rings.
function podRing(v) {
  const i = Math.min(POD.length - 2, Math.floor(v));
  return POD[i].map((value, j) => lerp(value, POD[i + 1][j], v - i));
}
// A point of the pod on `side` at angle b round its ring v.
const podAt = (side) => (b, v) => {
  const [z, xi, xo, yb, yt, q, skew] = podRing(v);
  const x = (xi + xo) / 2 + ((xo - xi) / 2) * spow(Math.cos(b), 2 / q);
  const y = (yb + yt) / 2 + ((yt - yb) / 2) * spow(Math.sin(b), 2 / q);
  return [side * x, y, z - skew * (x - MOUTH) * SLANT];
};
// The ring at an unslanted station z, and the pod's bottom there at |x|.
function podRingAt(z) {
  for (let i = POD_AFT; i + 1 < POD.length; i += 1) {
    if (z <= POD[i][0] && z >= POD[i + 1][0]) return podRing(i + (POD[i][0] - z) / (POD[i][0] - POD[i + 1][0]));
  }
  return podRing(z > POD[POD_AFT][0] ? POD_AFT : POD.length - 1);
}
function podBottom(z, x) {
  const [, xi, xo, yb, yt, q] = podRingAt(z);
  const u = clamp(Math.abs((x - (xi + xo) / 2) / ((xo - xi) / 2)));
  return (yb + yt) / 2 - ((yt - yb) / 2) * (1 - u ** q) ** (1 / q);
}

///////////////
// The fins
///////////////

// A fin's own frame: x across its thickness, y up its span from the root, z along the ship; it
// stands at FIN.at canted out FIN.cant. Its section is a symmetric aerofoil, s -1 on its inner
// face at the trailing edge through 0 at the leading edge to 1 on its outer face.
const [FL0, FT0, FT1, FL1] = FIN.outline;
const finLe = (h) => lerp(FL0[0], FL1[0], h / FL1[1]);
const finTe = (h) => lerp(FT0[0], FT1[0], h / FT1[1]);
const finThick = (h) => lerp(FIN.thick, FIN.thick * 0.55, clamp(h / FL1[1]));
function finAt(s, h) {
  const f = s * s;
  const yt = 5 * finThick(h) * (0.2969 * Math.sqrt(f) - 0.126 * f - 0.3516 * f * f + 0.2843 * f ** 3 - 0.1036 * f ** 4);
  return [s >= 0 ? yt : -yt, h, finLe(h) - f * (finLe(h) - finTe(h))];
}
// A point of a fin's frame in the hull's coordinates.
function finToHull(side, [x, y, z]) {
  const a = -side * FIN.cant;
  return [side * FIN.at[0] + x * Math.cos(a) - y * Math.sin(a), FIN.at[1] + x * Math.sin(a) + y * Math.cos(a), z];
}
// How far down the fin's own plane its root must reach at z to meet the body or a nacelle.
function finReach(side, z) {
  for (let d = 0; d <= 1.3; d += 0.02) {
    const [x, y] = finToHull(side, [0, -d, z]);
    const s = section(z);
    const inBody = y < s.top && y > s.belly && Math.abs(x) < sideAt(z, y) - 0.03;
    const inNacelle = z < NACELLE.z0 && Math.hypot(Math.abs(x) - NACELLE.x, y - NACELLE.y) < NACELLE.r - 0.05;
    if (inBody || inNacelle) return d + 0.05;
  }
  return 1.3;
}

///////////////
// The ship
///////////////

// The heat-shield tiles: a grid of dark tiles, each a shade of its own, in dark seams with a worn
// light edge on each tile, so the underside reads as tiles and never as a void even with only the
// deck's light under it (frames 14, 10). `repeat` is the picture's repeats a uv unit: 1 for the
// code-built skin (its uv already in TILE), 1 / TILE for the Blender hull's uv in metres.
export function tiling(repeat = 1) {
  const tiles = decorated(PAL.shield, painted(256, 256, (pen) => {
    pen.fillStyle = PAL.tile;
    pen.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        const k = 34 + Math.round(16 * hash(i * 7 + j * 13 + 3));
        pen.fillStyle = 'rgb(66,71,78)';
        pen.fillRect(i * 64 + 3, j * 64 + 3, 58, 58);
        pen.fillStyle = `rgb(${k},${k + 3},${k + 7})`;
        pen.fillRect(i * 64 + 5, j * 64 + 5, 56, 56);
      }
    }
  }, true), { rough: 0.8, metal: 0.05 });
  if (tiles.map) {                                  // the deck's light thrown back up onto the tiles
    tiles.emissive.set('#FFFFFF');
    tiles.emissiveMap = tiles.map;
    tiles.emissiveIntensity = 0.5;
  }
  if (tiles.map && repeat !== 1) {
    tiles.map = tiles.map.clone();
    tiles.map.repeat.set(repeat, repeat);
    tiles.map.needsUpdate = true;
    tiles.emissiveMap = tiles.map;
  }
  return tiles;
}

// look.model: the Blender hull (hull.glb) draws the skin, so only the tub and the seats seen
// through the canopy, and the engines' lit parts, are built here.
export function airframe(g, m, look = {}) {
  const smoothed = (material) => {
    const copy = material.clone();
    copy.flatShading = false;
    return copy;
  };
  const skin = smoothed(m.hull);
  const accent = smoothed(m.accent);
  const plate = smoothed(m.plate);
  const dark = std(PAL.dark, { rough: 0.6, metal: 0.2, flat: false });
  const frame = std('#1E2226', { rough: 0.5, metal: 0.4, flat: false });
  const duct = std('#060708', { rough: 1, flat: false });
  const metal = std(PAL.metal, { rough: 0.35, metal: 0.65 });
  const bare = metal;
  const struct = std(PAL.structure, { rough: 0.75, metal: 0.2, flat: false });
  const line = proud(std('#2A2F35', { rough: 0.7, flat: false }));
  const sunk = proud(std('#1C2024', { rough: 0.9, flat: false }));
  const glass = look.glass ?? std('#41697D', { rough: 0.03, metal: 0.55, opacity: 0.46, flat: false });
  const tiles = tiling();
  // An access panel: its outline and a row of fasteners round it.
  const panelTex = painted(128, 128, (pen) => {
    pen.clearRect(0, 0, 128, 128);
    pen.strokeStyle = 'rgba(48,54,60,0.9)';
    pen.lineWidth = 3;
    pen.strokeRect(4, 4, 120, 120);
    pen.fillStyle = 'rgba(80,86,92,0.95)';
    for (let i = 0; i < 9; i += 1) {
      const k = 12 + i * 13;
      for (const [x, y] of [[k, 12], [k, 116], [12, k], [116, k]]) {
        pen.beginPath();
        pen.arc(x, y, 2, 0, Math.PI * 2);
        pen.fill();
      }
    }
  });
  const panel = proud(new THREE.MeshStandardMaterial({ map: panelTex, color: '#FFFFFF', transparent: true, opacity: panelTex ? 1 : 0, depthWrite: false, roughness: 0.5 }));
  // A lift port's grille: bars across a dark well.
  const grille = decorated('#1A1D20', painted(128, 128, (pen) => {
    pen.fillStyle = '#0E1012';
    pen.fillRect(0, 0, 128, 128);
    pen.fillStyle = '#6A7178';
    for (let i = 0; i < 9; i += 1) pen.fillRect(6 + i * 13.5, 0, 4, 128);
    pen.fillRect(0, 61, 128, 6);
  }), { rough: 0.6, metal: 0.4 });
  // A gear door: its outer face hull white (the left half of the picture), its inner face dark (the
  // right half); each face's uv sits in the middle of its half, so one mesh and one material do both.
  const doorSkin = decorated(PAL.plate, painted(128, 64, (pen) => {
    pen.fillStyle = PAL.plate;
    pen.fillRect(0, 0, 64, 64);
    pen.strokeStyle = '#8A9097';
    pen.lineWidth = 2;
    pen.strokeRect(5, 5, 54, 54);
    pen.fillStyle = '#7A8087';
    for (const [x, y] of [[9, 9], [55, 9], [9, 55], [55, 55], [32, 9], [32, 55]]) pen.fillRect(x - 1, y - 1, 3, 3);
    pen.fillStyle = '#1B1E21';
    pen.fillRect(64, 0, 64, 64);
    pen.strokeStyle = '#3A4046';
    pen.strokeRect(69, 5, 54, 54);
  }), { rough: 0.55, metal: 0.05 });
  const kit = batch();
  let shown = !look.model;                          // false: what kit gets is the model's, and is not drawn
  if (look.model) {
    const { add, put, bar } = kit;
    kit.add = (...a) => (shown ? add(...a) : undefined);
    kit.put = (...a) => (shown ? put(...a) : undefined);
    kit.bar = (...a) => (shown ? bar(...a) : undefined);
  }

  // The body: the upper skin in three bands, so the chine is a crease, and the heat-shield
  // underside below a line just under the widest one. Open over the cockpit and at the cargo door.
  const [Z0, Z1] = OPEN;
  const inDoor = (va, vb) => va >= CARGO.z[0] - 1e-6 && vb <= CARGO.z[1] + 1e-6;
  for (const [a, b] of [[-1, 0], [0, N / 2], [N / 2, N / 2 + 1]]) {
    kit.add(grid(bodyAt, range(a, b, b - a), BODY_Z, {
      want: outOfBody,
      skip: (ua, ub, va, vb) => (a === 0 && va >= Z0 - 1e-6 && vb <= Z1 + 1e-6) || (inDoor(va, vb) && ub <= HEAD + 1e-6),
    }), skin);
  }
  kit.add(grid(bodyAt, range(N / 2 + 1, N - 1, N / 2 - 2), BODY_Z, {
    want: outOfBody,
    skip: (ua, ub, va, vb) => inDoor(va, vb) && ua >= SILLCOL - 1e-6,
    uv: (u, v) => [arcFrom(u, v) / TILE, v / TILE],
  }), tiles);
  // The tail cap between the nozzles, and the nose's tip.
  for (const [z, to, material] of [[TAIL, TAIL - 0.09, plate], [NOSE, NOSE + 0.004, skin]]) {
    kit.add(fan(range(0, N - 1, N - 1).map((k) => bodyPoint(z, k * STEP)), [0, 0, to - z], [0, section(z).mid, to]), material);
  }

  // The coaming either side of the open cockpit: the skin up from the widest line to the rail,
  // the sill's flat top in to the tub, and the tub's lip down inside it.
  const coaming = (u, z) => {
    const top = angleAt(z, RAIL);
    const row = [bodyPoint(z, 0), bodyPoint(z, top / 2), bodyPoint(z, top), [COCKPIT.wall, RAIL, z], [COCKPIT.wall, RAIL - 0.12, z]];
    const i = Math.min(3, Math.floor(u));
    return row[i].map((c, j) => lerp(c, row[i + 1][j], u - i));
  };
  const openZ = BODY_Z.filter((z) => z >= Z0 - 1e-6 && z <= Z1 + 1e-6);
  for (const side of [-1, 1]) {
    const at = mirror(side, coaming);
    kit.add(grid(at, [0, 1, 2], openZ, { want: () => [side, 0.3, 0] }), skin);
    kit.add(grid(at, [2, 3], openZ, { want: () => [0, 1, 0] }), plate);
    kit.add(grid(at, [3, 4], openZ, { want: () => [-side, 0, 0] }), dark);
  }
  // The hump's front face over the rail behind the canopy (the bulkhead's outside), and the body's
  // edge over the rail under the windscreen's arch.
  for (const [z, turn, material] of [[Z0, 0, struct], [Z1, Math.PI, dark]]) {
    const a0 = angleAt(z, RAIL - 0.005);
    const inner = range(0, N / 2, N / 2).map((k) => k * STEP).filter((a) => a > a0 + 0.01 && a < Math.PI - a0 - 0.01);
    const pts = [a0, ...inner, Math.PI - a0].map((a) => bodyPoint(z, a));
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    kit.add(new THREE.ShapeGeometry(shape).rotateY(turn), material, 0, 0, z + (turn ? -0.002 : 0.002));
  }

  shown = true;
  // The tub, so the hull is never seen through from outside: its floor and walls, the panel's
  // back under the black glare shield, and the two seats with their cushions, headboxes, straps
  // and firing handles, which read through the glass (frames 26, 28, 29). All of it a little
  // inside the cockpit's own (cockpit.js), which covers it from within.
  const tubLong = Z1 - Z0;
  kit.add(new THREE.BoxGeometry(2 * COCKPIT.wall, 0.04, tubLong), dark, 0, COCKPIT.floor - 0.03, (Z0 + Z1) / 2);
  for (const side of [-1, 1]) kit.add(new THREE.BoxGeometry(0.03, RAIL - COCKPIT.floor, tubLong), struct, side * (COCKPIT.wall + 0.02), (RAIL + COCKPIT.floor) / 2, (Z0 + Z1) / 2);
  const { panel: pn, shield } = COCKPIT;
  kit.add(new THREE.BoxGeometry(2 * pn.half - 0.06, pn.high - pn.low, 0.3), frame, 0, (pn.low + pn.high) / 2, pn.z + 0.2, 0, -pn.lean);
  kit.add(new THREE.BoxGeometry(2 * pn.half - 0.06, 0.04, shield.z[1] - shield.z[0] - 0.06), frame, 0, shield.y - 0.04, (shield.z[0] + shield.z[1]) / 2 + 0.03);
  const cushions = [std(PAL.cushion, { rough: 0.95, flat: false }), std(PAL.cushion2, { rough: 0.95, flat: false })];
  const strapping = struct;
  const zc = (SEATS.z[0] + SEATS.z[1]) / 2;
  const wide = SEATS.wide - 0.06;
  [SEATS.x, -SEATS.x].forEach((x, i) => {
    const cushion = cushions[i];
    kit.add(new THREE.BoxGeometry(wide, 0.16, SEATS.z[1] - SEATS.z[0] - 0.04), frame, x, SEATS.pan - 0.1, zc);
    kit.add(new THREE.BoxGeometry(wide - 0.06, 0.08, SEATS.z[1] - SEATS.z[0] - 0.08), cushion, x, SEATS.pan + 0.0, zc);
    kit.add(new THREE.BoxGeometry(wide, SEATS.head - 0.32 - SEATS.pan, 0.1), frame, x, (SEATS.head - 0.32 + SEATS.pan) / 2, SEATS.back + 0.02);
    kit.add(new THREE.BoxGeometry(wide - 0.08, SEATS.head - 0.44 - SEATS.pan, 0.05), cushion, x, (SEATS.head - 0.38 + SEATS.pan) / 2, SEATS.back + 0.09);
    kit.add(new THREE.BoxGeometry(0.36, 0.28, 0.18), struct, x, SEATS.head - 0.17, SEATS.back + 0.0);
    for (const dx of [-0.1, 0.1]) kit.add(new THREE.BoxGeometry(0.05, 0.5, 0.012), strapping, x + dx, SEATS.head - 0.56, SEATS.back + 0.125, 0, 0.08);
    kit.add(new THREE.BoxGeometry(0.05, 0.1, 0.03), struct, x, SEATS.pan + 0.04, SEATS.z[1] - 0.04);
  });

  shown = !look.model;

  // The pitot on the nose's tip: its stepped base and the 0.42 m probe, not a gun (frames 07, 09).
  const [pr, pl] = PITOT.base;
  const [qr, ql] = PITOT.probe;
  const py = section(NOSE).mid;
  const p0 = NOSE - 0.06;
  kit.add(new THREE.CylinderGeometry(pr, pr * 1.6, pl, 10).rotateX(Math.PI / 2), metal, 0, py, p0 + pl / 2);
  kit.add(new THREE.CylinderGeometry(qr * 1.6, pr * 0.8, 0.04, 8).rotateX(Math.PI / 2), metal, 0, py, p0 + pl + 0.02);
  kit.add(new THREE.CylinderGeometry(qr, qr, ql, 8).rotateX(Math.PI / 2), metal, 0, py, p0 + pl + 0.04 + ql / 2);
  kit.add(new THREE.CylinderGeometry(qr * 0.6, qr, 0.03, 8).rotateX(Math.PI / 2), metal, 0, py, p0 + pl + 0.04 + ql + 0.015);

  // The windscreen, fixed: from its base at the glare shield up to the arch the canopy closes on,
  // its sides on the coaming; the arch, the side frames and the centre post (frames 07, 09).
  const [bz, bhw, by] = WINDSCREEN.base;
  const [az, ahw, ay] = WINDSCREEN.arch;
  const ARCH = 2.3;                                 // the canopy's section: a little fuller than an ellipse
  const edgeY = (v) => lerp(RAIL, topAt(bz, bhw) - 0.01, v);
  const screenAt = (u, v) => {
    const e = lerp(ahw, bhw, v);
    const crown = lerp(ay, by, v);
    const y0 = edgeY(v);
    return [e * spow(Math.cos(u), 2 / ARCH), y0 + (crown - y0) * spow(Math.sin(u), 2 / ARCH), lerp(az, bz, v)];
  };
  const screen = new THREE.Mesh(grid(screenAt, range(0, Math.PI, 14), range(0, 1, 3), { want: () => [0, 1, 0.6] }), glass);
  screen.castShadow = false;
  if (!look.model) g.add(screen);                  // the model has its own windscreen
  kit.add(tube(range(0, Math.PI, 10).map((u) => add(screenAt(u, 0), [0, 0, 0.025])), 0.06, 0.05, [0, 0, 1]), frame);
  kit.add(tube(range(0, Math.PI, 10).map((u) => add(screenAt(u, 1), [0, 0.006, -0.01])), 0.035, 0.03, [0, 0.8, 0.6]), frame);
  for (const u of [0, Math.PI]) kit.add(tube(range(0, 1, 3).map((v) => screenAt(u, v)), 0.05, 0.05, [0, 1, 0]), frame);
  kit.bar(screenAt(Math.PI / 2, 1), screenAt(Math.PI / 2, 0), WINDSCREEN.post, WINDSCREEN.post, frame);

  // The canopy on its hinge along the -x rail (frames 23, 28): tinted glass from its aft edge to
  // the arch, the aft frame, the one bow behind the headboxes and the front frame, the rails; on
  // its +x rail the rubber seal and two latches, on the -x rail the hinge arms.
  const hood = hinge(g, HINGE[0], HINGE[1], 0);
  hood.name = 'kestrel-hull-canopy';
  const bubble = (z) => {
    let i = 0;
    while (i + 2 < BUBBLE.length && z > BUBBLE[i + 1][0]) i += 1;
    const [a, b] = [BUBBLE[i], BUBBLE[i + 1]];
    const k = smooth((z - a[0]) / (b[0] - a[0]));
    return [lerp(a[1], b[1], k), lerp(a[3], b[3], k)];
  };
  const canopyAt = (u, z) => {
    const [hw, crown] = bubble(z);
    return [hw * spow(Math.cos(u), 2 / ARCH) - HINGE[0], (crown - RAIL) * spow(Math.sin(u), 2 / ARCH), z];
  };
  const [cz0, cz1] = [BUBBLE[0][0], BUBBLE[BUBBLE.length - 1][0]];
  const pane = new THREE.Mesh(grid(canopyAt, range(0, Math.PI, 14), range(cz0, cz1, 9), { want: () => [0, 1, 0] }), glass);
  pane.castShadow = false;
  hood.add(pane);
  const hk = batch();
  for (const [z, w] of [[cz0 + 0.02, 0.06], [BOW, 0.05], [cz1 - 0.025, 0.05]]) hk.add(tube(range(0, Math.PI, 10).map((u) => canopyAt(u, z)), w, 0.045, [0, 0, 1]), frame);
  for (const u of [0, Math.PI]) hk.add(tube(range(cz0, cz1, 6).map((z) => add(canopyAt(u, z), [0, 0.012, 0])), 0.06, 0.04, [0, 1, 0]), frame);
  hk.add(tube(range(cz0 + 0.05, cz1 - 0.05, 6).map((z) => add(canopyAt(0, z), [-0.012, -0.012, 0])), 0.035, 0.016, [0, 1, 0]), frame);
  for (const z of [1.95, 3.05]) hk.add(new THREE.BoxGeometry(0.035, 0.06, 0.07), metal, canopyAt(0, z)[0] - 0.04, -0.03, z);
  for (const z of [1.75, 3.15]) hk.add(new THREE.BoxGeometry(0.06, 0.05, 0.12), metal, canopyAt(Math.PI, z)[0] + 0.01, 0, z);
  hk.done(hood, false);
  // The fixed half of each hinge on the -x coaming, and the stay that props the canopy open.
  for (const z of [1.75, 3.15]) {
    kit.add(new THREE.BoxGeometry(0.06, 0.05, 0.16), metal, HINGE[0] - 0.03, RAIL - 0.02, z);
    kit.add(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 8).rotateX(Math.PI / 2), metal, HINGE[0], RAIL, z);
  }
  const stay = new THREE.Group();
  stay.name = 'kestrel-canopy-stay';
  stay.add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), metal));
  stay.add(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), bare));
  stay.userData = { from: [HINGE[0] - 0.08, RAIL + 0.03, cz0 + 0.12], to: canopyAt(2.25, cz0 + 0.05) };
  g.add(stay);

  // The wings: a real section root to tip, the flap's and the elevon's cut lines, the ladder's bay
  // left open under the +x leading edge, heat-shield tiles under the inner half (frames 06, 01, 05).
  const BAY_S = Math.sqrt(0.36);
  const upperS = SECTION_S.map((s) => -s).reverse();
  const inner = WING_X.filter((x) => x <= MID_SPAN + 1e-6);
  const outer = WING_X.filter((x) => x >= MID_SPAN - 1e-6);
  for (const side of [-1, 1]) {
    const at = wingAt(side);
    kit.add(grid(at, upperS, WING_X, { want: () => [0, 1, 0] }), skin);
    kit.add(grid(at, SECTION_S, inner, {
      want: () => [0, -1, 0],
      skip: (sa, sb, xa, xb) => side > 0 && xa >= BAY[0] - 1e-6 && xb <= BAY[1] + 1e-6 && sb <= BAY_S + 1e-6,
      uv: (s, x, p) => [p[0] / TILE, p[2] / TILE],
    }), tiles);
    kit.add(grid(at, SECTION_S, outer, { want: () => [0, -1, 0] }), skin);
    kit.add(grid((k, x) => sub(wingPoint(x, 1, false, side), sub(wingPoint(x, 1, false, side), wingPoint(x, 1, true, side)).map((c) => c * k)), [0, 1], WING_X, { want: () => [0, 0, -1] }), skin);
    // The cut lines, along the hinge line and down each end of the surface.
    const onWing = (x, f, lower) => {
      const s = (lower ? 1 : -1) * Math.sqrt(f);
      const n = normalOf(at, s, x, [-1, 1], [WING.root, TANK.x]);
      return { p: at(s, x), n: dot(n, [0, lower ? -1 : 1, 0]) < 0 ? n.map((c) => -c) : n };
    };
    const lineOf = (pts) => kit.add(ribbon(pts.map((q) => q.p), pts.map((q) => q.n), 0.012), line);
    const f = 1 - WING.hinge;
    for (const [x0, x1] of [FLAP, ELEVON]) {
      for (const lower of x0 === ELEVON[0] ? [false, true] : [false]) {
        const xs = [x0, ...WING_X.filter((x) => x > x0 + 0.01 && x < x1 - 0.01), x1];
        lineOf(xs.map((x) => onWing(x, f, lower)));
        for (const x of [x0, x1]) lineOf(range(f, 0.995, 3).map((ff) => onWing(x, ff, lower)));
      }
    }
    // The tip tank in the operator's orange, with its lamp recess; the static wicks.
    const tank = new THREE.LatheGeometry([1, 0.93, 0.82, 0.6, 0.35, 0.2, 0.09, 0.02, 0].map((k) => new THREE.Vector2(Math.max(0.003, tankR(k)), lerp(TANK.nose, TANK.tail, k))), 10).rotateX(Math.PI / 2);
    kit.add(tank, accent, side * TANK.x, TANK.y, 0);
    const lamp = [side * LAMP.at[0], LAMP.at[1], LAMP.at[2]];
    kit.put(new THREE.CircleGeometry(0.05, 14), sunk, facingMatrix(add(lamp, [side * 0.004, 0, 0.001]), [side, 0, 0.27]));
    for (const x of [5.7, 6.05]) {
      const [tx, ty, tz] = wingPoint(x, 0.99, false, side);
      kit.bar([tx, ty - 0.006, tz + 0.02], [tx, ty - 0.014, tz - 0.17], 0.008, 0.008, frame);
    }
    kit.bar([side * TANK.x, TANK.y, TANK.tail + 0.03], [side * TANK.x, TANK.y - 0.01, TANK.tail - 0.15], 0.008, 0.008, frame);
  }
  // The ladder's bay under the +x leading edge: a dark recess the ladder stows in (boarding.js
  // builds the ladder, the bay's lining and its door).
  {
    const zb = [Math.max(LADDER.bay[0], wingPoint(BAY[1], 0.36, true)[2]) - 0.02, leAt(BAY[0]) - 0.02];
    const yb = wingPoint(LADDER.x, 0.3, true)[1];
    kit.add(inward(new THREE.BoxGeometry(BAY[1] - BAY[0] - 0.01, 0.16, zb[1] - zb[0])), duct, LADDER.x, yb + 0.07, (zb[0] + zb[1]) / 2);
  }

  // The gloves with the intakes in them, the trunks aft under the cargo door, and the nacelles
  // (frames 06, 07, 09, 02): one skin each side, a dark duct inside the lip, the engine face at its
  // end, a splitter plate standing off the body by the mouth; tiles on the underside.
  const iv = POD.map((_, i) => i);
  for (const side of [-1, 1]) {
    const at = podAt(side);
    const axis = (p) => {
      const [, xi, xo, yb, yt] = podRingAt(p[2]);
      return [p[0] - side * (xi + xo) / 2, p[1] - (yb + yt) / 2, 0];
    };
    kit.add(grid(at, POD_B, iv.filter((i) => i <= POD_LIP[0]), { want: (p) => [side * MOUTH - p[0], (IY0 + MY1) / 2 - p[1], 0] }), duct);
    kit.add(grid(at, POD_B, range(POD_LIP[0], POD_LIP[1], 4), { probe: [Math.PI / 2, POD_LIP[1]], want: () => [0, 1, 0] }), plate);
    const aft = iv.filter((i) => i >= POD_LIP[1]);
    kit.add(grid(at, POD_B.filter((b) => b <= Math.PI + 1e-9), aft, { want: axis }), skin);
    kit.add(grid(at, POD_B.filter((b) => b >= Math.PI - 1e-9), aft, { want: axis, uv: (b, v, p) => [p[0] / TILE, p[2] / TILE] }), tiles);
    kit.add(fan(POD_B.slice(0, -1).map((b) => at(b, 0)), [0, 0, 1], [side * MOUTH, (IY0 + MY1) / 2, POD[0][0] - 0.03]), duct);
    // A dark shelf in the gap between the mouth and the body side.
    const sx = IX0 - LP - INTAKE.splitter;
    const sz = GLOVE.fore - (sx - WING.root) * SLANT + 0.04;
    const bx = sideAt(sz - 0.4, (IY0 + MY1) / 2);
    kit.add(new THREE.BoxGeometry(sx - bx + 0.04, 0.03, 0.4), dark, side * (sx + bx) / 2, (IY0 + MY1) / 2, sz - 0.4);
    // The web from the tail cone out to the nacelle where it stands clear of the body.
    const web = (u, z) => {
      const y = NACELLE.y + 0.2;
      const p = [sideAt(z, y) - 0.03, y, z];
      const q = [NACELLE.x - NACELLE.r * 0.8, NACELLE.y + NACELLE.r * 0.55, z];
      return [side * lerp(p[0], q[0], u), lerp(p[1], q[1], u), z];
    };
    const wz = range(-5.6, NACELLE.z1 + NOZZLE.long + 0.05, 3);
    kit.add(grid(web, [0, 1], wz, { want: () => [0, 1, 0] }), skin);
    kit.add(grid(web, [0, 1], wz, { want: () => [0, -1, 0] }), tiles);
  }

  // The nozzles (frames 02, 10): a bell of twelve bare-metal petals on an actuator ring, a dark
  // throat inside, and the core disc in the throat, cold at rest (burn.js engines); the flame at
  // the mouth and the plume behind it.
  const cores = [];
  const flames = [];
  const plumes = [];
  const petalA = std('#A7ACB1', { rough: 0.45, metal: 0.25, flat: false });
  const petalB = std('#82888E', { rough: 0.45, metal: 0.25, flat: false });
  const za = NACELLE.z1 + NOZZLE.long;
  const zb = NACELLE.z1;
  const deep = NOZZLE.long * 0.8;
  const n = NOZZLE.petals;
  for (const side of [-1, 1]) {
    const x = side * NACELLE.x;
    const y = NACELLE.y;
    const ring = (r, z) => (u) => [x + r(u) * Math.cos((u * 2 * Math.PI) / n), y + r(u) * Math.sin((u * 2 * Math.PI) / n), z];
    const bell = (u, v) => ring(() => lerp(NOZZLE.r + 0.03, NOZZLE.r, v), lerp(za, zb, v))(u);
    // Twelve flat petals, two tones in turn, so each one and its seam reads from astern.
    for (let k = 0; k < n; k += 1) {
      kit.add(grid(bell, [k, k + 1], [0, 0.5, 1], { want: (p) => [p[0] - x, p[1] - y, 0] }), k % 2 ? petalB : petalA);
      const out = unit([Math.cos(((k + 1) * 2 * Math.PI) / n), Math.sin(((k + 1) * 2 * Math.PI) / n), 0]);
      kit.add(ribbon([bell(k + 1, 0.06), bell(k + 1, 1)], [out, out], 0.008, 0.002), line);
    }
    // The throat inside, dark, from behind a lighter lip ring round the mouth.
    const inside = (u, v) => ring(() => lerp(NOZZLE.r - 0.05, NOZZLE.throat, v), lerp(zb, zb + deep, v))(u * n);
    kit.add(grid(inside, range(0, 1, 24), [0, 1], { want: (p) => [x - p[0], y - p[1], 0] }), dark);
    const lip = (u, v) => ring(() => lerp(NOZZLE.r + 0.012, NOZZLE.r - 0.05, v), zb)(u * n);
    kit.add(grid(lip, range(0, 1, 24), [0, 1], { want: () => [0, 0, -1] }), plate);
    kit.add(new THREE.CylinderGeometry(NOZZLE.r + 0.05, NOZZLE.r + 0.05, 0.07, 16, 1, true).rotateX(Math.PI / 2), frame, x, y, za + 0.02);
    const core = basic(PAL.burn, { fog: false });
    core.color.set('#0E1014');
    const disc = new THREE.Mesh(new THREE.CircleGeometry(NOZZLE.throat + 0.005, 16).rotateY(Math.PI), core);
    disc.position.set(x, y, zb + deep - 0.01);
    g.add(disc);
    cores.push(core);
    const flame = glow(g, PAL.burn, NOZZLE.r * 3.2, x, y, zb - 0.2, 0);
    flame.scale.setScalar(0.001);                   // grown with the engines' level (burn.js engines)
    flames.push(flame);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(NOZZLE.r * 0.85, 3.2, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -1.6), basic(PAL.plume, { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide }));
    plume.position.set(x, y, zb);                   // its wide end at the nozzle's mouth, narrowing aft
    plume.visible = false;
    plume.scale.set(1, 1, 0.001);                   // lengthened with the engines' level
    g.add(plume);
    plumes.push(plume);
  }

  // The lift ports: four round grilled ports in the belly under the hold, dark at rest; and the
  // attitude thrusters' square ports either side of the nose.
  const lifts = LIFTS.map(([x, z]) => {
    const y = bellyAt(z, x);
    kit.put(new THREE.CircleGeometry(0.2, 18), grille, facingMatrix([x, y - 0.004, z], [0, -1, 0], [0, 0, 1]));
    kit.put(new THREE.RingGeometry(0.2, 0.24, 18), frame, facingMatrix([x, y - 0.006, z], [0, -1, 0], [0, 0, 1]));
    return glow(g, PAL.burn, 1.1, x, y - 0.04, z, 0);
  });
  const rcs = RCS.map(([, y, z, side]) => {
    const p = bodyPoint(z, angleAt(z, y));
    const out = unit([side * outOfBody(p)[0], outOfBody(p)[1], 0]);
    const at = [side * p[0], y, z];
    kit.put(new THREE.PlaneGeometry(0.13, 0.11), frame, facingMatrix(add(at, out, 0.004), out));
    kit.put(new THREE.PlaneGeometry(0.08, 0.06), duct, facingMatrix(add(at, out, 0.007), out));
    return glow(g, '#E8F2FF', 0.5, side * (p[0] + 0.06), y, z, 0);
  });

  // The fins, canted out on the hump's shoulders in the operator's orange: a real section, the
  // rudder's cut line, and a root fairing that carries each down into the hump and the nacelle.
  for (const side of [-1, 1]) {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(side * FIN.at[0], FIN.at[1], 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -side * FIN.cant)), new THREE.Vector3(1, 1, 1));
    const fk = { add: (geometry, material) => kit.put(geometry, material, place) };
    const hs = [-0.1, 0, FL1[1] * 0.5, FL1[1]];
    const ss = [-1, -0.93, -0.83, -0.6, -0.42, -0.26, -0.12, 0, 0.12, 0.26, 0.42, 0.6, 0.83, 0.93, 1];
    fk.add(grid(finAt, ss, hs, { probe: [0.5, 0.9], want: () => [1, 0, 0] }), accent);
    fk.add(fan(ss.slice(0, -1).map((s) => finAt(s, FL1[1])), [0, 1, 0]), accent);
    const fr = 1 - FIN.rudder;
    for (const face of [-1, 1]) {
      const onFin = (s, h) => {
        const nn = normalOf(finAt, s, h, [-1, 1], [-0.1, FL1[1]]);
        return { p: finAt(s, h), n: dot(nn, [face, 0, 0]) < 0 ? nn.map((c) => -c) : nn };
      };
      const sr = face * Math.sqrt(fr);
      const hinged = range(0.14, FL1[1] - 0.06, 4).map((h) => onFin(sr, h));
      fk.add(ribbon(hinged.map((q) => q.p), hinged.map((q) => q.n), 0.012), line);
      const foot = range(Math.sqrt(fr), 0.99, 3).map((s) => onFin(face * s, 0.14));
      fk.add(ribbon(foot.map((q) => q.p), foot.map((q) => q.n), 0.012), line);
    }
    // The root fairing, down the fin's plane to where the hump or the nacelle meets it.
    const fz = range(FL0[0] + 0.35, FT0[0] - 0.12, 8);
    const reach = fz.map((z) => finReach(side, z));
    const w0 = finThick(0) / 2 + 0.012;
    const fairing = (u, j) => {
      const i = Math.min(fz.length - 2, Math.floor(j));
      const k = j - i;
      const z = lerp(fz[i], fz[i + 1], k);
      const d = lerp(reach[i], reach[i + 1], k);
      const end = smooth(Math.min(j, fz.length - 1 - j) / 1.2);
      const prof = [[-w0, 0.02], [-(w0 + 0.1), -d * 0.55], [-0.05, -d], [0.05, -d], [w0 + 0.1, -d * 0.55], [w0, 0.02]];
      const a = Math.min(prof.length - 2, Math.floor(u));
      const p = prof[a].map((c, q) => lerp(c, prof[a + 1][q], u - a));
      return [p[0] * end, 0.02 + (p[1] - 0.02) * end, z];
    };
    fk.add(grid(fairing, range(0, 5, 5), range(0, fz.length - 1, fz.length - 1), { probe: [0.5, 3], want: () => [-1, 0, 0] }), skin);
  }

  // The hump's spine hatch (frame 39): two doors along the top hinged at the sides, shut; their
  // outline, the seam between them, and the hinge knuckles.
  const onTop = (x, z) => {
    const s = section(z);
    const u = Math.min(0.999, Math.abs(x) / s.hw);
    const slope = u < 1e-6 ? 0 : ((s.top - s.mid) * u ** (s.pa - 1) * (1 - u ** s.pa) ** (1 / s.pa - 1)) / s.hw;
    return { p: [x, topAt(z, x), z], n: unit([Math.sign(x) * slope, 1, 0]) };
  };
  const along = (pts, w) => kit.add(ribbon(pts.map((q) => q.p), pts.map((q) => q.n), w), line);
  for (const x of [-SPINE.half, 0, SPINE.half]) along(range(SPINE.z[0], SPINE.z[1], 8).map((z) => onTop(x, z)), x === 0 ? 0.01 : 0.014);
  for (const z of SPINE.z) along(range(-SPINE.half, SPINE.half, 8).map((x) => onTop(x, z)), 0.014);
  for (const x of [-SPINE.half, SPINE.half]) {
    for (const z of [SPINE.z[0] + 0.5, SPINE.z[1] - 0.5]) {
      const { p, n: nn } = onTop(x, z);
      kit.put(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 6, 1, true).rotateX(Math.PI / 2), metal, facingMatrix(add(p, nn, 0.008), [0, 0, 1], nn));
    }
  }

  // Panel lines round the upper body and along it, access panels with their fasteners by the nose,
  // on the hump and on the nacelles, a refuelling cap on the hump, antenna blades top and belly.
  const ringLine = (z) => {
    const us = range(-1, N / 2 + 1, N / 2 + 2);
    kit.add(ribbon(us.map((u) => bodyAt(u, z)), us.map((u) => bodyNormal(u, z)), 0.01), line);
  };
  for (const z of [6.15, 5.05, 1.18, -0.45, -1.95, -4.45, -5.95]) ringLine(z);
  const longLine = (u, z0, z1) => {
    const zs = [z0, ...BODY_Z.filter((z) => z > z0 + 0.05 && z < z1 - 0.05), z1];
    kit.add(ribbon(zs.map((z) => bodyAt(u, z)), zs.map((z) => bodyNormal(u, z)), 0.01), line);
  };
  for (const u of [N * 0.14, N * 0.36]) longLine(u, -6.6, 1.2);
  for (const u of [N * 0.05, N * 0.45]) longLine(u, WINDSCREEN.base[0] + 0.05, 6.1);
  const access = (side, z, y, w, h) => {
    const a = angleAt(z, y);
    const per = Math.hypot(...sub(bodyPoint(z, a + 0.01), bodyPoint(z, a - 0.01))) / 0.02;
    const du = w / 2 / per;
    const at = lifted((u, v) => bodyPoint(z + v, a + u), 0.004, outOfBody, [-du, du], [-h / 2, h / 2]);
    kit.add(grid(mirror(side, at), range(-du, du, 2), range(-h / 2, h / 2, 2), { want: (p) => [Math.sign(p[0]), 0, 0], uv: (u, v) => [(u + du) / (2 * du), (v + h / 2) / h] }), panel);
  };
  for (const side of [-1, 1]) {
    access(side, 5.55, 2.62, 0.34, 0.42);
    access(side, 4.75, 2.55, 0.26, 0.3);
    access(side, -1.2, 3.05, 0.4, 0.55);
    const nac = podAt(side);
    const out = (p) => [p[0] - side * NACELLE.x, p[1] - NACELLE.y, 0];
    const du = 0.13 / NACELLE.r;
    const at = lifted((u, v) => nac(0.55 + u, v), 0.004, out, [-du, du], [12, 13]);
    kit.add(grid(at, range(-du, du, 2), range(12.15, 12.55, 2), { want: out, uv: (u, v) => [(u + du) / (2 * du), (v - 12.15) / 0.4] }), panel);
  }
  {
    const { p, n: nn } = onTop(0.42, -4.7);
    kit.put(new THREE.CylinderGeometry(0.065, 0.065, 0.02, 10).rotateX(Math.PI / 2), metal, facingMatrix(add(p, nn, 0.004), nn, [0, 0, 1]));
    kit.put(new THREE.RingGeometry(0.065, 0.085, 10), line, facingMatrix(add(p, nn, 0.003), nn, [0, 0, 1]));
  }
  const blade = new THREE.Shape([[0, 0], [-0.2, 0], [-0.14, 0.17], [-0.08, 0.17]].map(([z, y]) => new THREE.Vector2(z, y)));
  const bladeOf = () => new THREE.ExtrudeGeometry(blade, { depth: 0.012, bevelEnabled: false }).translate(0, 0, -0.006).rotateY(-Math.PI / 2);
  kit.add(bladeOf(), frame, 0, topAt(0.2, 0) - 0.01, 0.2);
  kit.add(bladeOf().rotateZ(Math.PI), frame, 0, section(3.2).belly + 0.01, 3.2);

  // The kick steps' recesses in the +x body side, where boarding.js's plates fold flush.
  for (const step of KICK) {
    const zr = [step.z[0] + 0.01, step.z[1] - 0.01];
    const yr = [step.y - 0.02, step.y + (step.x[1] - step.x[0]) + 0.02];
    kit.add(grid((y, z) => [sideAt(z, y) + 0.005, y, z], range(yr[0], yr[1], 2), range(zr[0], zr[1], 1), { want: () => [1, 0, 0] }), sunk);
  }

  // The cargo door on the +x side aft of the wing (frames 16, 25), on its hinge along its head:
  // the skin cut out exactly round it, a frame round the opening and a jamb inside it, the door's
  // skin, inner face and ribs, its handle, two hinge arms and the gas strut; and, seen through it
  // open, the hold.
  const [dz0, dz1] = CARGO.z;
  const dzm = (dz0 + dz1) / 2;
  const doorAt = (u, z) => bodyPoint(z, lerp(angleAt(z, CARGO.sill), angleAt(z, CARGO.head), u));
  const doorN = (u, z) => unit(outOfBody(doorAt(u, z)));
  const hx = sideAt(dzm, CARGO.head);
  const hatch = hinge(g, hx, CARGO.head, dzm);
  hatch.name = 'kestrel-hull-cargo';
  const local = (p) => [p[0] - hx, p[1] - CARGO.head, p[2] - dzm];
  const shell = (inset) => (u, z) => local(add(doorAt(u, z), doorN(u, z), -inset));
  const dk = batch();
  const us = range(0, 1, 6);
  const zs = BODY_Z.filter((z) => z >= dz0 - 1e-6 && z <= dz1 + 1e-6);
  const split = clamp((-STEP - angleAt(dzm, CARGO.sill)) / (angleAt(dzm, CARGO.head) - angleAt(dzm, CARGO.sill)), 0.05, 0.95);
  dk.add(grid(shell(0), [split, ...us.filter((u) => u > split + 0.02)], zs, { want: () => [1, 0, 0] }), skin);
  dk.add(grid(shell(0), [...us.filter((u) => u < split - 0.02), split], zs, { want: () => [1, 0, 0], uv: (u, z, p) => [(p[2] + dzm) / TILE, (p[1] + CARGO.head) / TILE] }), tiles);
  dk.add(grid(shell(0.035), us, zs, { want: () => [-1, 0, 0] }), struct);
  for (const u of [0, 1]) dk.add(grid((k, z) => shell(k * 0.035)(u, z), [0, 1], zs, { want: () => [0, u ? 1 : -1, 0] }), frame);
  for (const z of [dz0, dz1]) dk.add(grid((u, k) => shell(k * 0.035)(u, z), us, [0, 1], { want: () => [0, 0, z === dz0 ? -1 : 1] }), frame);
  for (const z of [dz0 + 0.45, dz1 - 0.45]) dk.add(tube(us.map((u) => add(shell(0.035)(u, z), [-0.03, 0, 0])), 0.05, 0.06, [0, 0, 1]), struct);
  const hp = doorAt(0.2, dzm);
  const hn = doorN(0.2, dzm);
  dk.put(new THREE.PlaneGeometry(0.36, 0.11), frame, facingMatrix(local(add(hp, hn, 0.008)), hn));
  dk.put(new THREE.BoxGeometry(0.28, 0.04, 0.03), struct, facingMatrix(local(add(hp, hn, 0.02)), hn));
  for (const z of [dz0 + 0.25, dz1 - 0.25]) dk.add(new THREE.BoxGeometry(0.05, 0.16, 0.05), frame, -0.03, -0.06, z - dzm);
  dk.done(hatch);
  for (const z of [dz0 + 0.25, dz1 - 0.25]) kit.add(new THREE.BoxGeometry(0.06, 0.05, 0.08), metal, hx + 0.01, CARGO.head + 0.03, z);
  {
    const edge = (pts) => kit.add(ribbon(pts, pts.map((p) => unit(outOfBody(p))), 0.03, 0.004), frame);
    edge(zs.map((z) => doorAt(-0.025, z)));
    edge(zs.map((z) => doorAt(1.02, z)));
    for (const z of [dz0 - 0.015, dz1 + 0.015]) edge(range(-0.03, 1.03, 6).map((u) => doorAt(u, z)));
    const jamb = (u, z, k) => add(doorAt(u, z), doorN(u, z), -0.07 * k);
    for (const u of [0, 1]) kit.add(grid((k, z) => jamb(u, z, k), [0, 1], zs, { want: () => [0, u ? -1 : 1, 0] }), struct);
    for (const z of [dz0, dz1]) kit.add(grid((u, k) => jamb(u, z, k), us, [0, 1], { want: () => [0, 0, z === dz0 ? 1 : -1] }), struct);
  }
  const gas = new THREE.Group();
  gas.name = 'kestrel-cargo-strut';
  gas.add(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), metal));
  gas.add(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 6).rotateX(Math.PI / 2).translate(0, 0, -0.5), bare));
  gas.userData = { from: add(doorAt(0.6, dz0 - 0.06), [0.02, 0, 0]), to: local(add(doorAt(0.45, dz0 + 0.1), [-0.04, 0, 0])) };
  gas.visible = false;
  g.add(gas);
  // The hold seen through the open door: its floor, far wall, ceiling and ends, structure grey.
  {
    const wall = dark;
    const [hz0, hz1] = [dz0 - 0.12, dz1 + 0.12];
    const roof = 3.4;
    const near = sideAt(dzm, HOLD.floor) - 0.03;
    const xm = (near - HOLD.walk) / 2;
    const wide = near + HOLD.walk;
    kit.add(new THREE.PlaneGeometry(wide, hz1 - hz0).rotateX(-Math.PI / 2), wall, xm, HOLD.floor - 0.02, (hz0 + hz1) / 2);
    kit.add(new THREE.PlaneGeometry(wide, hz1 - hz0).rotateX(Math.PI / 2), wall, xm, roof, (hz0 + hz1) / 2);
    kit.add(new THREE.PlaneGeometry(hz1 - hz0, roof - HOLD.floor).rotateY(Math.PI / 2), wall, -HOLD.walk, (HOLD.floor + roof) / 2, (hz0 + hz1) / 2);
    for (const [z, turn] of [[hz0, 0], [hz1, Math.PI]]) kit.add(new THREE.PlaneGeometry(wide, roof - HOLD.floor).rotateY(turn), wall, xm, (HOLD.floor + roof) / 2, z);
  }

  // The gear wells: dark openings in the belly and under the gloves and wings, each with its door
  // on a hinge (shut in flight, gear()).
  const doors = [];
  const well = sunk;
  const nz = [GEAR.nose.at[1] - 0.48, GEAR.nose.at[1] + 0.3];
  const nw = 0.17;
  kit.add(grid((x, z) => [x, bellyAt(z, x) - 0.004, z], range(-nw, nw, 2), range(nz[0], nz[1], 3), { want: () => [0, -1, 0] }), well);
  const mz = [GEAR.main.at[1] - 0.38, GEAR.main.at[1] + 0.38];
  const mx = [1.38, 1.92];
  const sx = [GEAR.main.at[0] - GEAR.main.w / 2 - 0.2, GEAR.main.at[0] - GEAR.main.w / 2 + 0.02];
  // A gear door: a shell the skin's own curve, hinged on the well's outboard edge, its leaf running
  // in from there; x(u) is the leaf's x at u (0 at the hinge, 1 at its free edge) and `skinY` the
  // skin's height under it. Outside hull white, inside dark (doorSkin), a rim round the edge.
  const doorLeaf = (side, [z0, z1], x0, x1, skinY, thick) => {
    const hx = side * x1;
    const zc = (z0 + z1) / 2;
    const hy = skinY(zc, x1) - 0.006;
    const outer = (u, z) => [side * lerp(x1, x0, u) - hx, skinY(z, lerp(x1, x0, u)) - 0.006 - hy, z - zc];
    const inner = (u, z) => add(outer(u, z), [0, 1, 0], thick);
    const us3 = range(0, 1, 3);
    const zs3 = range(z0, z1, 4);
    const tex = (v) => () => [v, 0.5];
    const face = (half) => (u, z) => [half * 0.5 + 0.5 * (0.03 + 0.94 * u), 0.03 + 0.94 * ((z - z0) / (z1 - z0))];
    const parts = [
      grid(outer, us3, zs3, { want: () => [0, -1, 0], uv: (u, z) => face(0)(u, z) }),
      grid(inner, us3, zs3, { want: () => [0, 1, 0], uv: (u, z) => face(1)(u, z) }),
      grid((k, z) => add(outer(0, z), [0, 1, 0], thick * k), [0, 1], zs3, { want: () => [side, 0, 0], uv: tex(0.25) }),
      grid((k, z) => add(outer(1, z), [0, 1, 0], thick * k), [0, 1], zs3, { want: () => [-side, 0, 0], uv: tex(0.25) }),
    ];
    for (const z of [z0, z1]) parts.push(grid((u, k) => add(outer(u, z), [0, 1, 0], thick * k), us3, [0, 1], { want: () => [0, 0, z === z0 ? -1 : 1], uv: tex(0.25) }));
    return { at: [hx, hy, zc], geometry: join(parts) };
  };
  for (const side of [-1, 1]) {
    const nose = doorLeaf(side, nz, 0, nw, (z, x) => bellyAt(z, x), 0.02);
    const door = hinge(g, ...nose.at);
    door.name = 'kestrel-gear-door';
    door.userData.open = side * Math.PI * 0.47;
    door.add(new THREE.Mesh(nose.geometry, doorSkin));
    doors.push(door);
    kit.add(grid((x, z) => [side * x, podBottom(z, x) - 0.004, z], range(mx[0], mx[1], 3), range(mz[0], mz[1], 2), { want: () => [0, -1, 0] }), well);
    kit.add(grid((x, z) => [side * x, wingPoint(x, chordAt(x, z), true)[1] - 0.004, z], range(sx[0], sx[1], 1), range(mz[0] + 0.1, mz[1], 2), { want: () => [0, -1, 0] }), well);
    const main = doorLeaf(side, mz, mx[0], mx[1], (z, x) => podBottom(z, x), 0.025);
    const flap = hinge(g, ...main.at);
    flap.name = 'kestrel-gear-door';
    flap.userData.open = side * Math.PI * 0.48;
    flap.add(new THREE.Mesh(main.geometry, doorSkin));
    doors.push(flap);
  }

  kit.done(g);
  const parts = { canopy: hood, cargo: hatch, engine: { cores, flames, plumes, lifts, rcs }, doors, stay, strut: gas };
  canopy(parts);
  return parts;
}

///////////////
// The landing gear
///////////////

// A leg (frames 01, 05, 19): the oleo strut from where it meets the hull, its chromed slider, a
// torque link on its front, a drag brace back to the hull, and the wheel, tyre and hub, on its
// axle beside the strut (the mains) or in a fork (the nose). It folds into its well.
function strut(g, m, spec, side) {
  const nose = side === 0;
  const [ax, az] = spec.at;
  const x = side * ax;
  const foot = leg(g, [side * spec.well[0], spec.well[1], spec.well[2]]);
  foot.name = nose ? 'kestrel-leg-nose' : 'kestrel-leg-main';
  const kit = batch();
  const white = m.plate;
  const chrome = std('#E2E6EA', { rough: 0.3, metal: 0.45 });
  const steel = chrome;
  const tyre = std('#1A1C1E', { rough: 0.92, flat: false });
  const hub = chrome;
  const sx = nose ? 0 : x - side * (spec.w / 2 + 0.07);
  const sz = nose ? az + 0.02 : az + 0.12;
  const wx = Math.abs(sx);
  const top = nose ? spec.top + 0.06 : Math.max(spec.top, wingPoint(wx, chordAt(wx, sz), true)[1] + 0.06);
  const knee = spec.r + (nose ? 0.34 : 0.42);
  const low = nose ? spec.r + 0.3 : spec.r + 0.06;
  kit.add(new THREE.CylinderGeometry(0.088, 0.088, top - knee, 12), white, sx, (top + knee) / 2, sz);
  kit.add(new THREE.CylinderGeometry(0.104, 0.104, 0.07, 12), steel, sx, knee + 0.02, sz);
  kit.add(new THREE.CylinderGeometry(0.058, 0.058, knee - low, 10), chrome, sx, (knee + low) / 2, sz);
  // The torque link: two arms meeting at an elbow ahead of the strut.
  const elbow = [sx, (knee + low) / 2, sz + 0.11];
  kit.bar([sx, knee - 0.01, sz + 0.04], elbow, 0.03, 0.02, steel);
  kit.bar(elbow, [sx, low + 0.03, sz + 0.04], 0.03, 0.02, steel);
  // The drag brace, back up to the hull behind the leg.
  const brace = nose ? [0, bellyAt(az - 0.4, 0) + 0.02, az - 0.42] : [sx, top - 0.03, az - 0.45];
  kit.bar([sx, top - (top - knee) * 0.45, sz], brace, 0.035, 0.035, white);
  // The wheel on its axle: a fork either side of the nose wheel, a trailing arm and a stub axle
  // out from each main leg.
  if (nose) {
    kit.add(new THREE.BoxGeometry(spec.w + 0.1, 0.04, 0.08), steel, 0, low, az);
    for (const s of [-1, 1]) kit.bar([s * (spec.w / 2 + 0.035), low, az], [s * (spec.w / 2 + 0.035), spec.r, az], 0.03, 0.05, steel);
  } else {
    kit.bar([sx, low, sz], [sx, spec.r, sz - 0.1], 0.05, 0.05, steel);
    kit.bar([sx, spec.r, sz - 0.12], [x, spec.r, az], 0.05, 0.05, steel);
  }
  const profile = [[0.62, -0.5], [0.92, -0.5], [1, -0.2], [1, 0.2], [0.92, 0.5], [0.62, 0.5]].map(([r, y]) => new THREE.Vector2(spec.r * r, spec.w * y));
  kit.add(new THREE.LatheGeometry(profile, 12).rotateZ(Math.PI / 2), tyre, x, spec.r, az);
  kit.add(new THREE.CylinderGeometry(spec.r * 0.6, spec.r * 0.6, spec.w * 0.86, 10, 1, true).rotateZ(Math.PI / 2), hub, x, spec.r, az);
  kit.add(new THREE.CylinderGeometry(spec.r * 0.18, spec.r * 0.18, spec.w + 0.04, 8).rotateZ(Math.PI / 2), steel, x, spec.r, az);
  kit.done(foot);
  return foot;
}

// The hull drawn from the Blender model (`made`, hullglb.js hull()): the code builds only the tub,
// the seats and the engines' lit parts; the canopy, the cargo door and the gear doors are the
// model's nodes on their pivots, and its legs fold into their wells (hullglb.js legs()).
const DOOR_OPEN = { door_nose_l: 0.47, door_nose_r: -0.47, door_main_l: 0.48, door_main_r: -0.48 };
function modelled(g, m, made) {
  const parts = airframe(g, m, { model: true });
  for (const built of [parts.canopy, parts.cargo, ...parts.doors]) g.remove(built);
  parts.canopy = made.nodes.canopy;
  parts.cargo = made.nodes.cargo;
  parts.doors = Object.entries(DOOR_OPEN).map(([name, k]) => {
    const door = made.nodes[name];
    door.userData.open = Math.PI * k;
    return door;
  });
  const [wx, wy, wz] = GEAR.main.well;
  const feet = legs(made, { gear_nose: GEAR.nose.well, gear_left: [wx, wy, wz], gear_right: [-wx, wy, wz] });
  parts.legs = { nose: feet.gear_nose, mains: [feet.gear_right, feet.gear_left] };
  return parts;
}

export function build(g, m, made = null) {
  const parts = made ? modelled(g, m, made) : airframe(g, m);
  // The lift jets' blast on the deck under the hold, which stays on the berth as the ship lifts.
  parts.engine.blast = pool(ground(g), PAL.plume, 3.2, 0, 0.03, -2.5);
  parts.legs ??= { nose: strut(g, m, GEAR.nose, 0), mains: [-1, 1].map((side) => strut(g, m, GEAR.main, side)) };
  canopy(parts);
  cargo(parts, 0);
  gear(parts, { phase: 'docked' });
  return parts;
}

///////////////
// Moved
///////////////

const ALONG = new THREE.Vector3(0, 0, 1);
const spot = new THREE.Vector3();
const base = new THREE.Vector3();

// A telescoping strut from a fixed point to a point carried by a hinge group: its sleeve out from
// the fixed end, its rod back from the moving one. Hidden while the hinge is shut, but always set
// in place, so it never stands at the ship's origin.
function reach(rig, carrier, shown) {
  if (!rig) return;
  rig.visible = shown;
  carrier.updateMatrix();
  spot.set(...rig.userData.to).applyMatrix4(carrier.matrix);
  base.set(...rig.userData.from);
  const long = spot.distanceTo(base);
  rig.position.copy(base);
  rig.quaternion.setFromUnitVectors(ALONG, spot.sub(base).normalize());
  const [sleeve, rod] = rig.children;
  sleeve.scale.set(1, 1, long * 0.6);
  rod.position.set(0, 0, long);
  rod.scale.set(1, 1, long * 0.6);
}

export function canopy(parts) {
  if (!parts?.canopy) return;
  parts.canopy.rotation.z = canopyTurn();
  reach(parts.stay, parts.canopy, parts.canopy.rotation.z > 0.25);
}

export function cargo(parts, open) {
  if (!parts?.cargo) return;
  parts.cargo.rotation.x = 0;
  parts.cargo.rotation.z = CARGO.open * smooth(open);
  reach(parts.strut, parts.cargo, open > 0.08);
}

// The gear doors: open on the berth, shut as the legs fold away (drive.flight), and shut whenever
// the ship is off its berth in flight.
export function gear(parts, drive = {}) {
  if (!parts?.doors) return;
  const down = (drive.phase ?? 'docked') === 'docked' ? 1 : 1 - smooth(clamp((drive.flight ?? 1) / 0.6));
  for (const door of parts.doors) door.rotation.z = door.userData.open * down;
}
