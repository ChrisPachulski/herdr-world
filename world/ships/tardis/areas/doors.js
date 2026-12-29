// The doors let into the corridors (corridors.js hangs them): heavy leaves of real planks bound in
// riveted bronze, each in a cast round-headed frame, with a roundel of pressed glass that lights the
// timber under it, the frame round it and the floor before it, and a lock whose small light turns to
// the sonic. No two are alike: LOOKS says what each is made and painted of, and SIGNS what stands on
// it that tells its room. Everything here is in the door's own coordinates, as it hangs shut: x
// across it, to the right as seen from the corridor, y up from the floor, z out toward the corridor
// from its hinge line. Its light is worked out as it is drawn from there too, so it swings with it.
import { THREE, std, canvasTex, text, fitFont } from '../../../../storyboard/rig.js';
import { relief, cheaperLamps } from '../../../../storyboard/shipkit.js';
import { TAU, FACE, gallifreyan, hash } from '../kit.js';

const FRONT = 0.04;                                   // the leaf's face; its back lies on the hinge line
const FACED = 0.1;                                    // the wall's face, out from the hinge line
const STEPS = 32;                                     // sides to a doorway's round head

///////////////
// Shapes
///////////////

// Parts of one material gathered into one mesh. Every point carries its colour and how rubbed it is
// (ink: red, green, blue, and 0 deep in a hollow, 0.5 plain, 1 rubbed bright), and what it is made of
// (make: how metal, how rough). A face is turned to look the way its points say.
function bench() {
  const [position, normal, ink, make, uv] = [[], [], [], [], []];
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3());
  const point = (v, look) => {
    position.push(...v.p);
    const l = Math.hypot(...v.n) || 1;
    normal.push(v.n[0] / l, v.n[1] / l, v.n[2] / l);
    ink.push(...(v.ink ?? look.ink), v.rub ?? look.rub ?? 0.5);
    make.push(look.metal ?? 1, look.rough ?? 0.42);
    uv.push(...(v.uv ?? [0, 0]));
  };
  const made = {
    tri(p, q, r, look) {
      a.set(...p.p); b.set(...q.p); c.set(...r.p);
      const face = b.sub(a).cross(c.sub(a));
      if (face.lengthSq() < 1e-18) return;            // at a dome's crown two corners are one
      const way = [0, 1, 2].map((k) => p.n[k] + q.n[k] + r.n[k]);
      const back = face.x * way[0] + face.y * way[1] + face.z * way[2] < 0;
      for (const v of back ? [p, r, q] : [p, q, r]) point(v, look);
    },
    quad(p, q, r, s, look) {
      made.tri(p, q, r, look);
      made.tri(p, r, s, look);
    },
    // A geometry of three's, moved by 'matrix'.
    add(geometry, matrix, look) {
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      if (matrix) flat.applyMatrix4(matrix);
      const [p, n] = [flat.attributes.position, flat.attributes.normal];
      for (let i = 0; i < p.count; i += 1) point({ p: [p.getX(i), p.getY(i), p.getZ(i)], n: [n.getX(i), n.getY(i), n.getZ(i)] }, look);
      geometry.dispose();
    },
    get count() { return position.length / 9; },
    done(parent, material) {
      if (!position.length) return null;
      const geometry = new THREE.BufferGeometry();
      for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['ink', ink, 4], ['make', make, 2], ['uv', uv, 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    },
  };
  return made;
}

// The way round a doorway, up one side, over its head and down the other: each point and the way out
// from the opening there.
function doorway(w, t) {
  const r = w / 2;
  const path = [{ p: [-r, 0], out: [-1, 0] }];
  for (let j = 0; j <= STEPS; j += 1) {
    const a = Math.PI - (Math.PI * j) / STEPS;
    path.push({ p: [r * Math.cos(a), t - r + r * Math.sin(a)], out: [Math.cos(a), Math.sin(a)] });
  }
  path.push({ p: [r, 0], out: [1, 0] });
  return path;
}
const circle = (x, y, sides, r = 0, from = 0, to = TAU) => Array.from({ length: sides + 1 }, (_, j) => {
  const a = from + ((to - from) * j) / sides;
  return { p: [x + r * Math.cos(a), y + r * Math.sin(a)], out: [Math.cos(a), Math.sin(a)] };
});

// A moulding: 'section' ([out from the path, z, rubbed]) drawn along 'path'. Listed from the opening's
// side outward, its face looks toward +z; its corners are softened where they turn less than a right angle.
function moulding(into, path, section, look) {
  const spans = section.slice(1).map((q, k) => {
    const p = section[k];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
  });
  const facing = (k, end) => {
    const own = spans[k];
    const other = spans[k + (end ? 1 : -1)];
    if (!other || own[0] * other[0] + own[1] * other[1] < 0.35) return own;
    return [own[0] + other[0], own[1] + other[1]];
  };
  const at = (st, k, end) => {
    const [wide, high, rub = 0.5] = section[k + end];
    const o = wide * (st.k ?? 1);                     // where a piece thins to nothing
    const z = st.k === undefined ? high : FRONT + (high - FRONT) * st.k;
    const n = facing(k, end);
    return { p: [st.p[0] + st.out[0] * o, st.p[1] + st.out[1] * o, z], n: [st.out[0] * n[0], st.out[1] * n[0], n[1]], rub };
  };
  for (let i = 0; i < path.length - 1; i += 1) for (let k = 0; k < spans.length; k += 1) into.quad(at(path[i], k, 0), at(path[i + 1], k, 0), at(path[i + 1], k, 1), at(path[i], k, 1), look);
}
// The same turned about a point: a ring, a boss, a dome (its last radius 0).
const turned = (into, x, y, sides, section, look) => moulding(into, circle(x, y, sides), section.slice().reverse().map(([r, z, rub]) => [r, z, rub]), look);

// A flat piece cut to 'points' (round it either way), its face at z1, its edge bevelled 'c' down.
function plaque(into, points, z0, z1, c, look) {
  const area = points.reduce((sum, p, i) => { const q = points[(i + 1) % points.length]; return sum + p[0] * q[1] - q[0] * p[1]; }, 0);
  const ring = area < 0 ? points.slice().reverse() : points;
  const n = ring.length;
  const outs = ring.map((p, i) => {
    const [a, b] = [ring[(i + n - 1) % n], ring[(i + 1) % n]];
    const [u, v] = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]].map((d) => { const l = Math.hypot(...d) || 1; return [d[1] / l, -d[0] / l]; });
    const m = [u[0] + v[0], u[1] + v[1]];
    const k = Math.max(0.35, m[0] * u[0] + m[1] * u[1]);
    return { m: [m[0] / k, m[1] / k], u, v };
  });
  const inner = ring.map((p, i) => [p[0] - outs[i].m[0] * c, p[1] - outs[i].m[1] * c]);
  const face = (p, rub) => ({ p: [p[0], p[1], z1], n: [0, 0, 1], rub });
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(inner.map((p) => new THREE.Vector2(...p)), [])) into.tri(face(inner[i]), face(inner[j]), face(inner[k]), look);
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const way = outs[i].v;
    const slant = (p, z, rub) => ({ p: [p[0], p[1], z], n: [way[0], way[1], 1], rub });
    into.quad(slant(inner[i], z1, 0.95), slant(inner[j], z1, 0.95), slant(ring[j], z1 - c, 0.7), slant(ring[i], z1 - c, 0.7), look);
    if (z1 - c - z0 < 0.002) continue;
    const side = (p, z, rub) => ({ p: [p[0], p[1], z], n: [way[0], way[1], 0], rub });
    into.quad(side(ring[i], z1 - c, 0.5), side(ring[j], z1 - c, 0.5), side(ring[j], z0, 0.1), side(ring[i], z0, 0.1), look);
  }
}
const oblong = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

// A rivet's domed head: a fan whose edge looks outward and whose middle looks at the eye.
function rivet(into, x, y, z, r, look, sides = 7) {
  const top = { p: [x, y, z + r * 0.62], n: [0, 0, 1], rub: 0.95 };
  const rim = (j) => { const a = (j / sides) * TAU; return { p: [x + r * Math.cos(a), y + r * Math.sin(a), z], n: [Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.5], rub: 0.25 }; };
  for (let j = 0; j < sides; j += 1) into.tri(top, rim(j), rim(j + 1), look);
}

// A round bar through 'points', in the door's coordinates.
function bar(into, points, r, look, segs = 12, sides = 8, shut = false) {
  into.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), shut), segs, r, sides, shut), null, look);
}

///////////////
// Metals and paints
///////////////

const ink = (color) => { const c = new THREE.Color(color); return [c.r, c.g, c.b]; };
const METAL = {
  bronze: { ink: ink('#80603E'), metal: 1, rough: 0.4 },
  brass: { ink: ink('#C49A4C'), metal: 1, rough: 0.3 },
  copper: { ink: ink('#B0643C'), metal: 1, rough: 0.36 },
  iron: { ink: ink('#57504A'), metal: 0.85, rough: 0.5 },
  nickel: { ink: ink('#B8B4A8'), metal: 1, rough: 0.26 },
  gilt: { ink: ink('#E0AC48'), metal: 1, rough: 0.28 },
  // What the doorways are cast in: the corridors' own grey-green metal, so a frame belongs to its wall and the leaf
  // in it is what stands out.
  cast: { ink: ink('#6C8272'), metal: 0.8, rough: 0.48 },
};
const paint = (color, rough = 0.35) => ({ ink: ink(color), metal: 0, rough });
const oak = (color) => ({ ink: ink(color), metal: -1, rough: 0.55 });   // carved wood: the grain is laid on it

///////////////
// The light on a door
///////////////

// The grain of old timber and the pitting of cast metal, as pictures every door shares: how light or
// dark, and which way each point leans.
let shared = null;
function grounds() {
  if (shared) return shared;
  const plainly = (texture) => {
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  const wood = plainly(canvasTex(512, 1024, (pen, w, h) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    const line = (x, y, long, wide, shade, sway, seed) => {
      pen.strokeStyle = shade;
      pen.lineWidth = wide;
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        if (x + dx < -30 || x + dx > w + 30 || y + dy > h || y + dy + long < 0) continue;
        pen.beginPath();
        for (let k = 0; k <= 8; k += 1) pen.lineTo(x + dx + Math.sin(k * 0.6 + seed) * sway, y + dy + (long * k) / 8);
        pen.stroke();
      }
    };
    for (let i = 0; i < 90; i += 1) line(hash(i) * w, hash(i + 0.3) * h, 500 + 500 * hash(i + 0.6), 6 + 26 * hash(i + 0.8), i % 2 ? 'rgba(40,40,40,0.09)' : 'rgba(215,215,215,0.07)', 5, i);
    for (let i = 0; i < 1500; i += 1) line(hash(i * 1.7 + 9) * w, hash(i * 2.3 + 5) * h, 60 + 320 * hash(i * 3.1), 0.7 + 1.5 * hash(i * 4.3), hash(i * 5.9) > 0.42 ? 'rgba(20,20,20,' + (0.12 + 0.3 * hash(i * 6.1)).toFixed(2) + ')' : 'rgba(235,235,235,' + (0.06 + 0.16 * hash(i * 7.3)).toFixed(2) + ')', 3.5, i * 0.7);
    // Checks where it has dried and split, and a few knots the grain runs round.
    for (let i = 0; i < 26; i += 1) line(hash(i * 11.3) * w, hash(i * 13.7) * h, 50 + 170 * hash(i * 17.1), 1.6 + 1.4 * hash(i * 3.3), 'rgba(0,0,0,0.75)', 2, i);
    for (let i = 0; i < 3; i += 1) {
      const [x, y, r] = [60 + hash(i * 23.1) * (w - 120), 90 + hash(i * 29.3) * (h - 180), 7 + 8 * hash(i * 31.7)];
      for (let k = 0; k < 22; k += 1) {
        const off = (hash(k * 3.9 + i) - 0.5) * r * 7;
        pen.strokeStyle = 'rgba(25,25,25,' + (0.1 + 0.16 * hash(k * 5.3)).toFixed(2) + ')';
        pen.lineWidth = 1.2;
        pen.beginPath();
        pen.moveTo(x + off * 0.5, y - r * 9);
        pen.bezierCurveTo(x + off * 0.5, y - r * 3, x + off + Math.sign(off) * r, y - r * 1.5, x + off + Math.sign(off) * r, y);
        pen.bezierCurveTo(x + off + Math.sign(off) * r, y + r * 1.5, x + off * 0.5, y + r * 3, x + off * 0.5, y + r * 9);
        pen.stroke();
      }
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, r);
      g.addColorStop(0, 'rgba(5,5,5,0.75)');
      g.addColorStop(0.55, 'rgba(20,20,20,0.5)');
      g.addColorStop(1, 'rgba(20,20,20,0)');
      pen.save();
      pen.translate(x, y);
      pen.scale(0.8, 1.35);
      pen.fillStyle = g;
      pen.fillRect(-r, -r, 2 * r, 2 * r);
      pen.restore();
    }
  }));
  const cast = plainly(canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i += 1) {
      const small = i > 160;
      const [x, y, r] = [hash(i * 1.9 + 2) * w, hash(i * 2.7 + 3) * h, small ? 1 + 3.5 * hash(i * 3.9) : 10 + 26 * hash(i * 3.9)];
      const shade = hash(i * 5.3) > 0.5 ? '255,255,255' : '0,0,0';
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue;
        const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, 'rgba(' + shade + ',' + (small ? 0.3 : 0.14) + ')');
        g.addColorStop(1, 'rgba(' + shade + ',0)');
        pen.fillStyle = g;
        pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }));
  const lean = (texture, strength) => {
    const slopes = relief(texture.image, { strength, wrap: true });
    if (slopes) slopes.wrapS = slopes.wrapT = THREE.RepeatWrapping;
    return slopes;
  };
  shared = { wood, cast, woodLean: lean(wood, 2.6), castLean: lean(cast, 1.6) };
  return shared;
}

const VARY = 'varying vec3 vAt;\nvarying vec3 vWay;\nvarying vec3 vEye;\nvarying vec4 vInk;\nvarying vec2 vMake;\nvarying vec2 vOn;\n';
const PARS = VARY + `
uniform mat4 modelMatrix;
uniform sampler2D wood;
uniform sampler2D pitted;
uniform sampler2D woodLean;
uniform sampler2D castLean;
uniform sampler2D leaf;
uniform vec4 size;                                  // half its width, its height, how far open, how far from the console
uniform vec3 tint;
uniform vec3 within;
uniform vec3 lampAt[2];
uniform float lampOn[2];
uniform vec3 eyeAt;
uniform vec3 eyeTint;
uniform vec3 lockAt;
uniform vec3 lockTint;
uniform vec3 beat;                                  // the corridors' clock, swell and bell
#ifdef DOOR_TURNS
uniform mat4 carried;
#endif
vec3 doorN;
vec3 doorBody;
vec3 doorGloss;
float doorRough;
float doorMetal;
float doorShade;
// How far inside the doorway's edge a point stands.
float inward(vec2 p) {
  float up = p.y - (size.y - size.x);
  return size.x - (up > 0.0 ? length(vec2(p.x, up)) : abs(p.x));
}`;

// What a point of the door is made of, and how it lies.
const BODY = `
{
  doorN = normalize(vWay);
  vec3 across = abs(doorN.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : normalize(vec3(doorN.z, 0.0, -doorN.x) + vec3(1e-4, 0.0, 0.0));
  vec3 upward = cross(doorN, across);
  float back = step(doorN.z, -0.5);
  #ifdef DOOR_WOOD
    vec2 grain = vec2((vAt.x + vAt.z) / 0.5 + vInk.a * 7.31, vAt.y / 1.0 + vInk.a * 3.77);
    float tone = texture2D(wood, grain).r;
    vec4 laid = texture2D(leaf, vec2(vAt.x / (2.0 * size.x) + 0.5, vAt.y / size.y));
    // Its back was never painted: bare timber gone dark.
    vec3 base = mix(laid.rgb, vec3(0.085, 0.048, 0.026), back);
    doorBody = base * vInk.rgb * (0.4 + 1.2 * tone);
    doorRough = mix(0.42, 0.75, smoothstep(0.62, 0.36, tone));
    doorMetal = 0.0;
    #ifdef DOOR_LEAN
      vec2 slope = texture2D(woodLean, grain).xy * 2.0 - 1.0;
      doorN = normalize(doorN + (across * slope.x + upward * slope.y) * 0.9);
    #endif
    // Shade under the frame's lip, and where it nears the floor.
    doorShade = (1.0 - 0.72 * exp(-max(inward(vAt.xy) - 0.012, 0.0) / 0.03) * (1.0 - size.z)) * (1.0 - 0.45 * exp(-max(vAt.y, 0.0) / 0.1));
  #else
    vec2 spot = (abs(vWay.z) > 0.6 ? vAt.xy : vec2(vAt.x + vAt.z, vAt.y - vAt.z)) / 0.34;
    float tone = texture2D(pitted, spot).r;
    float broad = texture2D(pitted, spot * 0.31 + 0.37).r;
    float deep = smoothstep(0.5, 0.02, vInk.a);
    float rubbed = smoothstep(0.52, 1.0, vInk.a + (tone - 0.5) * 0.28);
    doorShade = 1.0 - 0.55 * deep;
    if (vMake.x < 0.0) {
      vec2 grain = vec2(vAt.x / 0.5 + 0.13, vAt.y / 1.0);
      float line = texture2D(wood, grain).r;
      doorBody = vInk.rgb * (0.35 + 1.3 * line) * (1.0 + 0.7 * rubbed) * (1.0 - 0.5 * deep);
      doorRough = vMake.y;
      doorMetal = 0.0;
      #ifdef DOOR_LEAN
        vec2 slope = texture2D(woodLean, grain).xy * 2.0 - 1.0;
        doorN = normalize(doorN + (across * slope.x + upward * slope.y) * 0.6);
      #endif
    } else {
      doorMetal = vMake.x;
      vec3 base = vInk.rgb * (0.45 + 1.1 * tone);
      // Metal goes brown, then green where nobody rubs it; paint only gathers dirt.
      vec3 old = mix(base * vec3(0.4, 0.36, 0.33), vec3(0.09, 0.19, 0.15), smoothstep(0.47, 0.62, broad) * 0.75);
      doorBody = mix(base, mix(base * 0.35, old, doorMetal), clamp(deep * 0.9 + (0.5 - vInk.a) * 0.4 + smoothstep(0.52, 0.66, broad) * 0.35, 0.0, 0.95));
      doorBody = mix(doorBody, vInk.rgb * mix(1.12, 1.55, doorMetal) + 0.03 * doorMetal, rubbed * 0.8);
      doorRough = clamp(vMake.y + 0.24 * deep + 0.3 * (0.5 - tone) - 0.12 * rubbed, 0.14, 0.9);
      #ifdef DOOR_LEAN
        vec2 slope = texture2D(castLean, spot).xy * 2.0 - 1.0;
        doorN = normalize(doorN + (across * slope.x + upward * slope.y) * mix(0.12, 0.24, doorMetal) * (1.0 - 0.6 * rubbed));
      #endif
    }
    #ifdef DOOR_SIGN
      vec3 drawn = texture2D(leaf, vOn).rgb;
      doorBody = drawn * (0.8 + 0.4 * tone);
    #endif
  #endif
  doorGloss = mix(vec3(0.045), doorBody, doorMetal);
}
diffuseColor.rgb = doorBody;`;

// The light that finds it: the corridor's own, from all round and from the lamps that hang nearest;
// its roundel's; its lock's; and the corridor's other wall in whatever is polished.
const LIGHT = `
{
  vec3 v = normalize(vEye - vAt);
  float sharp = 1.0 - doorRough;
  float power = exp2(2.0 + 8.0 * sharp);
  vec3 body = doorBody * (1.0 - 0.85 * doorMetal);
  float bell = beat.z * exp(-mod(beat.x - size.w * 0.06, 2.6) * 2.2);
  float swell = pow(0.5 + 0.5 * sin(size.w * 0.5 - beat.x * 1.6), 6.0);
  vec3 here = mix(tint, vec3(0.9, 0.08, 0.04) * (0.4 + max(tint.r, max(tint.g, tint.b))), bell) * (1.0 + 0.4 * beat.y * swell);
  // Turned into its room as it opens, it takes that room's light.
  float inside = max(size.z * 0.75, step(doorN.z, -0.35) * step(vAt.z, 0.02));
  vec3 round = mix(here, within, inside);
  // Lit less evenly than the walls: it stands back in its frame, and the light that is on it is its own.
  vec3 pale = mix(round, vec3(dot(round, vec3(0.3, 0.55, 0.15))) * vec3(1.06, 1.0, 0.9), 0.58);
  vec3 got = pale * body * doorShade * (0.27 + 0.18 * doorN.y + 0.2 * inside);
  for (int i = 0; i < 2; i++) {
    vec3 way = lampAt[i] - vAt;
    float far = length(way);
    way /= far;
    float on = max(dot(doorN, way), 0.0);
    float glint = pow(max(dot(doorN, normalize(way + v)), 0.0), power) * (0.12 + 1.8 * sharp * sharp);
    got += mix(here, pale, 0.75) * lampOn[i] * (1.0 - inside) * (body * on * 1.25 + doorGloss * glint * 5.0 * step(0.001, on)) * mix(doorShade, 1.0, 0.25) / (1.0 + 0.035 * far * far);
  }
  vec3 way = eyeAt - vAt;
  float far = length(way);
  way /= max(far, 1e-3);
  float on = clamp((dot(doorN, way) + 0.22) / 1.22, 0.0, 1.0);
  float fall = 1.0 / (1.0 + pow(far / 0.3, 2.6));
  float glint = pow(max(dot(doorN, normalize(way + v)), 0.0), power * 0.6) * (0.1 + 1.2 * sharp * sharp);
  got += eyeTint * fall * (body * on * 4.6 + doorGloss * glint * 3.0) * doorShade * EYE_ON;
  way = lockAt - vAt;
  far = length(way);
  got += lockTint * (body + 0.35 * doorGloss + 0.012) * clamp((dot(doorN, way / max(far, 1e-3)) + 0.3) / 1.3, 0.0, 1.0) / (1.0 + pow(far / 0.1, 2.2)) * EYE_ON;
  // The other wall, its roundels burning, seen in the polish: they slide over it as one walks by.
  vec3 seen = reflect(-v, doorN);
  vec3 mirrored = round * mix(0.16, 0.5, smoothstep(-0.7, 0.8, seen.y));
  if (seen.z > 0.03 && inside < 0.7) {
    vec2 hit = vAt.xy + seen.xy * ((3.3 - vAt.z) / seen.z);
    vec2 cell = fract(hit * vec2(0.72, 0.8) + vec2(0.31, 0.12)) - 0.5;
    float spread = mix(9.0, 46.0, sharp);
    mirrored += here * vec3(1.5, 1.2, 0.8) * exp(-dot(cell, cell) * spread) * 2.6 * smoothstep(-0.1, 0.3, hit.y) * smoothstep(3.3, 2.6, hit.y);
    mirrored += here * 2.2 * exp(-pow((hit.y - 3.0) / 0.5, 2.0)) * 0.6;
  }
  float edge = pow(1.0 - max(dot(doorN, v), 0.0), 4.0);
  got += mirrored * mix(doorGloss * (0.4 + 2.2 * edge) * sharp * sharp * 2.0, doorGloss * (0.75 + edge), doorMetal) * doorShade;
  #ifdef DOOR_SIGN
    got += doorBody * (0.16 + 0.2 * max(here.r, max(here.g, here.b)));   // a name reads away from a lamp
  #endif
  outgoingLight += got;
}
#include <opaque_fragment>`;

// One material of a door, lit by 'light' (the uniforms its parts share): 'kind' 'wood' its planks,
// 'cast' everything put on them, 'sign' what is painted on a plate. 'fixed' for its frame, which
// stays where it is while the leaf swings away with its roundel; 'carried' how a part that turns on
// the leaf lies on it now.
function lit(light, kind, picture = null, fixed = false, carried = null) {
  const g = grounds();
  const material = std('#FFFFFF', { rough: 0.5, metal: 0, flat: false });
  cheaperLamps(material);
  const [cheaper, base] = [material.onBeforeCompile, material.customProgramCacheKey()];
  const lean = !!(g.woodLean && g.castLean);
  material.defines = { ...material.defines, ...(kind === 'wood' ? { DOOR_WOOD: '' } : kind === 'sign' ? { DOOR_SIGN: '' } : {}), ...(lean ? { DOOR_LEAN: '' } : {}), ...(carried ? { DOOR_TURNS: '' } : {}), EYE_ON: fixed ? '(1.0 - size.z)' : '1.0' };
  material.onBeforeCompile = (shader, renderer) => {
    cheaper.call(material, shader, renderer);
    Object.assign(shader.uniforms, light, { wood: { value: g.wood }, pitted: { value: g.cast }, woodLean: { value: g.woodLean }, castLean: { value: g.castLean }, leaf: { value: picture } }, carried ? { carried: { value: carried } } : {});
    shader.vertexShader = 'attribute vec4 ink;\nattribute vec2 make;\n#ifdef DOOR_TURNS\nuniform mat4 carried;\n#endif\n' + VARY + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvAt = position;\nvWay = normal;\nvInk = ink;\nvMake = make;\nvOn = uv;\nvEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;\n#ifdef DOOR_TURNS\nvAt = (carried * vec4(vAt, 1.0)).xyz;\nvWay = mat3(carried) * vWay;\nvEye = (carried * vec4(vEye, 1.0)).xyz;\n#endif');
    shader.fragmentShader = PARS + '\n' + shader.fragmentShader
      .replace('#include <map_fragment>', BODY)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = doorRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = doorMetal;')
      .replace('#include <normal_fragment_maps>', '#ifdef DOOR_TURNS\nnormal = normalize(mat3(viewMatrix) * (mat3(modelMatrix) * (doorN * mat3(carried))));\n#else\nnormal = normalize(mat3(viewMatrix) * (mat3(modelMatrix) * doorN));\n#endif')
      .replace('#include <opaque_fragment>', LIGHT);
  };
  material.customProgramCacheKey = () => 'tardis-door ' + base;
  return material;
}

///////////////
// The roundel
///////////////

// Glass pressed in rings over a burning lamp: the eye sees through it, bent at every ring, to what
// lies behind (its room's own picture), which slides as one walks past. 'spin' turns that picture.
function roundelGlass(light, look, picture) {
  const c = new THREE.Color(look.glow);
  return new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      picture: { value: picture },
      hub: { value: new THREE.Vector3(0, look.eye, look.r) },
      deep: { value: c.clone().multiply(new THREE.Color(look.rim ?? '#8A5A30')) },
      core: { value: c.clone().lerp(new THREE.Color('#FFFFFF'), look.white ?? 0.6) },
      own: { value: c },
      spin: { value: 0 },
      burn: { value: 1 },
    },
    defines: { RINGS: (look.rings ?? 5).toFixed(1), ...(look.suds ? { SUDS: '' } : {}) },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; varying vec3 vWay; void main() { vAt = position; vWay = normal; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vAt; varying vec3 vEye; varying vec3 vWay;
      uniform sampler2D picture; uniform vec3 hub; uniform vec3 deep; uniform vec3 core; uniform vec3 own; uniform float spin; uniform float burn; uniform vec3 beat; uniform vec4 size; uniform vec3 lampAt[2];
      void main() {
        float back = step(vWay.z, 0.0);
        vec2 p = (vAt.xy - hub.xy) / hub.z;
        float d = length(p);
        vec2 out_ = d > 1e-3 ? p / d : vec2(0.0);
        vec3 v = normalize(vEye - vAt);
        float turn = 6.28318 * RINGS * d;
        float slope = cos(turn) * smoothstep(0.06, 0.2, d) * (1.0 - smoothstep(0.86, 0.92, d));
        vec2 bent = p * 0.97 - v.xy / max(abs(v.z), 0.5) * 0.2 + out_ * slope * 0.026 * abs(v.z);
        float b = length(bent);
        vec2 on = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * bent;
        vec3 shown = texture2D(picture, on * 0.5 + 0.5).rgb;
        #ifdef SUDS
          // Water turning behind it, and suds riding on it.
          float level = -0.12 + 0.05 * sin(bent.x * 5.0 + beat.x * 1.7) + 0.03 * sin(bent.x * 9.0 - beat.x * 2.6);
          float under = smoothstep(0.015, -0.015, bent.y - level);
          shown *= mix(vec3(1.0), vec3(0.42, 0.72, 0.9), under);
          for (int k = 0; k < 2; k++) {
            float s = k == 0 ? 6.0 : 9.0;
            vec2 q = bent * s + vec2(sin(beat.x * 0.5 + float(k)) * 0.5, -beat.x * (0.35 + 0.3 * float(k)));
            vec2 cell = floor(q);
            float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
            float r = 0.12 + 0.26 * h;
            float ring = length(fract(q) - 0.5 - 0.12 * vec2(cos(h * 40.0), sin(h * 40.0)));
            float there = step(0.35, h) * smoothstep(0.42, -0.1, bent.y - level);
            shown += there * (0.5 * smoothstep(0.05, 0.0, abs(ring - r)) + 0.1 * step(ring, r));
          }
        #endif
        vec3 col = mix(deep, own, smoothstep(1.05, 0.2, b));
        col = mix(col, core, exp(-b * b * 3.4) * 0.85) * shown;
        col *= 0.93 + 0.13 * slope * dot(out_, normalize(vec2(-0.4, 1.0))) + 0.06 * slope;
        // Its edge is thick: dark where it turns away, then one bright line where the light gets out.
        col *= 1.0 - 0.6 * smoothstep(0.8, 1.0, d);
        col += own * 0.45 * exp(-pow((d - 0.93) / 0.022, 2.0));
        vec3 n = normalize(vec3(out_ * (0.42 * d + 0.2 * slope), 1.0 - 2.0 * back));
        for (int i = 0; i < 2; i++) col += vec3(1.0, 0.92, 0.8) * pow(max(dot(n, normalize(normalize(lampAt[i] - vAt) + v)), 0.0), 220.0) * 0.8 * (1.0 - size.z);
        float bell = beat.z * exp(-mod(beat.x - size.w * 0.06, 2.6) * 2.2);
        col = mix(col, vec3(1.0, 0.16, 0.1) * dot(col, vec3(0.4)), 0.7 * bell);
        gl_FragColor = vec4(col * burn, 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
}

// What lies behind each door's glass, drawn over white: only what holds the light back.
const GLASSES = {
  clear() {},
  // Leaves pressed against it from inside.
  leaves(pen, w) {
    for (let i = 0; i < 13; i += 1) {
      const a = (i / 13) * TAU + hash(i) * 0.5;
      const d = w * (0.3 + 0.17 * hash(i * 3.1));
      leafOn(pen, w / 2 + Math.cos(a) * d, w / 2 + Math.sin(a) * d, w * (0.13 + 0.09 * hash(i * 5.3)), a + Math.PI + (hash(i * 7.7) - 0.5) * 1.2, i % 3 ? '#2E6A24' : '#4E8A34');
    }
  },
  // Stars, and a great soft nebula.
  stars(pen, w) {
    const g = pen.createRadialGradient(w * 0.42, w * 0.56, 0, w / 2, w / 2, w * 0.6);
    g.addColorStop(0, '#A8C0FF');
    g.addColorStop(0.4, '#4458B0');
    g.addColorStop(1, '#0A1234');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, w);
    for (let i = 0; i < 90; i += 1) {
      pen.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * hash(i * 2.1)).toFixed(2) + ')';
      pen.beginPath();
      pen.arc(hash(i * 3.3) * w, hash(i * 5.7) * w, i % 9 ? 0.8 + 1.3 * hash(i * 7.9) : 3.2, 0, TAU);
      pen.fill();
    }
  },
  // Steamed over, with the runs of drops down it.
  steam(pen, w) {
    pen.fillStyle = '#C8DCDC';
    pen.fillRect(0, 0, w, w);
    for (let i = 0; i < 34; i += 1) {
      const [x, y] = [hash(i * 2.9) * w, hash(i * 4.1) * w];
      const long = 14 + 90 * hash(i * 6.7) ** 2;
      pen.strokeStyle = 'rgba(120,170,176,0.55)';
      pen.lineWidth = 2 + 2 * hash(i * 8.3);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + 3 * Math.sin(i), y + long);
      pen.stroke();
      pen.fillStyle = '#FFFFFF';
      pen.beginPath();
      pen.arc(x + 3 * Math.sin(i), y + long, 3, 0, TAU);
      pen.fill();
    }
  },
  // Leaded pieces of coloured glass.
  leaded(pen, w) {
    const colours = ['#F06A3A', '#F4C04A', '#4AA0C8', '#C83A4A', '#6AB06A', '#E89A3A', '#7A6AC0', '#F0E0B0'];
    for (let ring = 2; ring >= 0; ring -= 1) for (let i = 0; i < 8; i += 1) {
      const [a0, a1] = [i, i + 1].map((k) => ((k + ring * 0.5) / 8) * TAU);
      pen.fillStyle = colours[(i * 3 + ring * 5) % colours.length];
      pen.beginPath();
      pen.moveTo(w / 2, w / 2);
      pen.arc(w / 2, w / 2, w * (0.18 + ring * 0.17), a0, a1);
      pen.closePath();
      pen.fill();
      pen.strokeStyle = '#1C1612';
      pen.lineWidth = 5;
      pen.stroke();
    }
    pen.fillStyle = '#FFF2D0';
    pen.beginPath();
    pen.arc(w / 2, w / 2, w * 0.1, 0, TAU);
    pen.fill();
    pen.stroke();
  },
  // The ship's own writing.
  writing(pen, w) {
    pen.fillStyle = '#E8FFF8';
    pen.fillRect(0, 0, w, w);
    gallifreyan(pen, w / 2, w / 2, w * 0.4, '#0E6A60', 5);
  },
  // Orbits about a sun.
  orbits(pen, w) {
    pen.fillStyle = '#3A4A90';
    pen.fillRect(0, 0, w, w);
    const sun = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * 0.2);
    sun.addColorStop(0, '#FFFFFF');
    sun.addColorStop(0.5, '#FFE08A');
    sun.addColorStop(1, 'rgba(58,74,144,0)');
    pen.fillStyle = sun;
    pen.fillRect(0, 0, w, w);
    for (let k = 1; k < 5; k += 1) {
      pen.strokeStyle = '#E8C87A';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(w / 2, w / 2, w * (0.1 + 0.085 * k), 0, TAU);
      pen.stroke();
      const a = k * 2.1;
      pen.fillStyle = ['#F0A060', '#A0E0F0', '#F0E0B0', '#E07080'][k - 1];
      pen.beginPath();
      pen.arc(w / 2 + Math.cos(a) * w * (0.1 + 0.085 * k), w / 2 + Math.sin(a) * w * (0.1 + 0.085 * k), 4 + 2 * (k % 3), 0, TAU);
      pen.fill();
    }
  },
};
function leafOn(pen, x, y, r, turn, color) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.fillStyle = color;
  pen.beginPath();
  pen.moveTo(-r, 0);
  pen.quadraticCurveTo(-r * 0.2, -r * 0.75, r, 0);
  pen.quadraticCurveTo(-r * 0.2, r * 0.75, -r, 0);
  pen.fill();
  pen.strokeStyle = 'rgba(210,240,160,0.6)';
  pen.lineWidth = 1.5;
  pen.beginPath();
  pen.moveTo(-r, 0);
  pen.lineTo(r, 0);
  pen.stroke();
  pen.restore();
}

///////////////
// What each door is
///////////////

// Each door's timber ('wood', and the 'coat' of paint left on it, how 'worn'), how many planks, its
// metal, its frame's, its bands ([height, how far across it runs, how wide, its end]), its light and
// what lies behind the glass, its handle, its name plate, the light of the room behind it, and its sign.
const LOOKS = {
  art: { wood: '#5C3A26', planks: 6, metal: METAL.gilt, frame: METAL.cast, bands: [[1.6, 2, 0.085], [0.24, 2, 0.1]], glow: '#FFC67A', glass: 'leaded', rings: 3, white: 0.5, handle: 'ring', plate: { back: '#D8AC50', ink: '#2A1606', shape: 'ribbon' }, within: '#B8905C', sign: picture },
  sickbay: { wood: '#7A5A40', coat: '#B4B59E', worn: 0.8, planks: 5, metal: METAL.nickel, frame: METAL.cast, bands: [[1.6, 2, 0.075], [0.26, 0.74, 0.07, 'disc']], glow: '#C4FFE2', rim: '#4A9A80', handle: 'pull', plate: { back: '#F2F0E4', ink: '#0E6A48', shape: 'oval' }, within: '#A8C8B8', sign: crescent },
  observatory: { wood: '#5E4636', coat: '#1E2E54', worn: 0.6, planks: 6, metal: METAL.brass, frame: METAL.cast, bands: [[1.6, 2, 0.08], [0.2, 0.68, 0.07, 'spear']], glow: '#A8C4FF', rim: '#2A3A8A', glass: 'stars', rings: 4, handle: 'knob', plate: { back: '#C49A4C', ink: '#141C38', shape: 'oblong' }, within: '#5A6A9A', sign: constellation },
  bathroom: { wood: '#8A6A4C', coat: '#4F837B', worn: 0.95, planks: 5, metal: METAL.copper, frame: METAL.cast, bands: [[1.6, 2, 0.08]], glow: '#C8F4F0', rim: '#4A8A90', glass: 'steam', rings: 6, handle: 'tap', plate: { back: '#F4F4EE', ink: '#1C4A7A', shape: 'oval' }, within: '#B8C0A8', sign: waves },
  reconfiguration: { wood: '#4E3E36', planks: 9, metal: METAL.nickel, frame: METAL.cast, bands: [[1.6, 2, 0.06], [1.42, 2, 0.02], [0.2, 2, 0.06]], glow: '#7CF4DC', rim: '#1A6A60', glass: 'writing', rings: 4, handle: 'pull', plate: { back: '#A8AAA4', ink: '#0E2A28', shape: 'oblong' }, within: '#6AA8A0', sign: writing },
  squash: { wood: '#86603C', planks: 7, metal: METAL.iron, frame: METAL.cast, bands: [[1.6, 2, 0.07], [0.2, 2, 0.12]], glow: '#FFDC94', rings: 5, white: 0.4, handle: 'pull', plate: { back: '#1E4A34', ink: '#F0E8D0', shape: 'oblong' }, within: '#C8B48C', sign: rackets },
  laundry: { wood: '#80644C', coat: '#4C7288', worn: 0.85, planks: 5, metal: METAL.nickel, frame: METAL.cast, bands: [[0.22, 0.66, 0.075, 'disc']], glow: '#D4F2FF', rim: '#5A90A8', suds: true, rings: 2, handle: 'knob', plate: { back: '#234E86', ink: '#F4F4EA', shape: 'oblong' }, within: '#A8B0B0', sign: washing },
  greenhouse: { wood: '#7A5E40', coat: '#345636', worn: 1.1, planks: 6, metal: METAL.copper, frame: METAL.cast, bands: [[1.6, 0.36, 0.07, null], [0.3, 0.7, 0.07, 'leaf']], glow: '#D4F48A', rim: '#4A7A20', glass: 'leaves', rings: 5, handle: 'ring', plate: { back: '#B4B8AE', ink: '#1E3018', shape: 'tag' }, within: '#90B870', sign: ivy },
  kitchen: { wood: '#5E4632', planks: 4, metal: METAL.iron, frame: METAL.cast, bands: [[1.86, 0.62, 0.07, 'fork'], [0.24, 0.78, 0.08, 'fork']], glow: '#FFA234', rim: '#7A3008', rings: 2, white: 0.07, handle: 'latch', plate: { back: '#8A2E22', ink: '#F2E2B8', shape: 'oblong' }, within: '#C09060', sign: boots },
  starcharts: { wood: '#5A4038', coat: '#2E2044', worn: 0.65, planks: 6, metal: METAL.gilt, frame: METAL.cast, bands: [[1.6, 2, 0.08], [0.2, 2, 0.07]], glow: '#FFDFA0', rim: '#6A3A80', glass: 'orbits', rings: 4, handle: 'ring', plate: { back: '#1C1634', ink: '#F0C868', shape: 'ribbon' }, within: '#8A78B0', sign: orrery },
  // The two of wood alone, pegged and carved, no metal in them for the sonic to work.
  secondary: { wood: '#7A5636', planks: 5, metal: oak('#7C5430'), frame: oak('#6A4426'), bands: [], glow: '#FFF6E4', rim: '#C8A070', rings: 5, handle: 'bolt', plate: { back: '#C49A62', ink: '#3A2010', shape: 'oblong' }, within: '#C8B090', sign: honeycomb, wooden: true, bolt: oak('#A87C4A') },
  cloister: { wood: '#543A2C', planks: 6, metal: oak('#6E4630'), frame: oak('#5E3C28'), bands: [], glow: '#FF3420', rim: '#6A0A0A', rings: 5, white: 0.03, handle: 'bolt', plate: { back: '#8A5E3E', ink: '#200C06', shape: 'oblong' }, within: '#905040', sign: bell, wooden: true, bolt: oak('#8A6242') },
  glass: { wood: '#5E4434', planks: 8, metal: METAL.bronze, frame: METAL.cast, bands: [], glow: '#A8F0E0', rim: '#1E7068', rings: 4, handle: 'pull', within: '#6A78B8', sign: null },
};
const LINES = { reconfiguration: ['ARCHITECTURAL', 'RECONFIGURATION'], secondary: ['SECONDARY', 'CONSOLE ROOM'] };

///////////////
// What stands on each
///////////////

// Each is given 'b': its parts' bench and look, 'dark(points)' for the shade it throws on the timber,
// 'signs' for what is painted, and 'turning(x, y)' for a bench of its own that turns about there.

// The art gallery's: a small picture in a mitred gilt frame.
function picture(b) {
  const [x, y, hw, hh] = [-0.07, 0.72, 0.21, 0.165];
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const section = [[-0.052, 0.04, 0.1], [-0.046, 0.06, 0.8], [-0.026, 0.056, 0.2], [-0.014, 0.068, 0.95], [0, 0.05, 0.3]];
  for (let i = 0; i < 4; i += 1) {
    const [a, c] = [corners[i], corners[(i + 1) % 4]];
    const out = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
    for (let k = 0; k < section.length - 1; k += 1) {
      const at = (s, q, rub) => ({ p: [x + s[0] * (hw - section[q][0]), y + s[1] * (hh - section[q][0]), section[q][1]], n: [out[0] * (section[k + 1][1] - section[k][1]), out[1] * (section[k + 1][1] - section[k][1]), section[k + 1][0] - section[k][0]], rub: section[q][2] });
      b.cast.quad(at(a, k), at(c, k), at(c, k + 1), at(a, k + 1), METAL.gilt);
    }
  }
  b.dark(oblong(x - hw - 0.05, x + hw + 0.05, y - hh - 0.05, y + hh + 0.05));
  b.signs.draw([x - hw, x + hw, y - hh, y + hh], 0.0505, 384, 300, (pen, w, h) => {
    // A night sky, all of it moving, and something small and blue in it.
    pen.fillStyle = '#16305E';
    pen.fillRect(0, 0, w, h);
    const swirl = (cx, cy, r, ink1, ink2, turns = 5) => {
      const halo = pen.createRadialGradient(cx, cy, 0, cx, cy, r * 1.5);
      halo.addColorStop(0, 'rgba(255,240,170,0.9)');
      halo.addColorStop(1, 'rgba(120,170,210,0)');
      pen.fillStyle = halo;
      pen.fillRect(cx - r * 1.5, cy - r * 1.5, r * 3, r * 3);
      pen.globalAlpha = 0.6;
      for (let k = 0; k < 90; k += 1) {
        const a = k * 0.7;
        const d = (r * k) / 90;
        pen.strokeStyle = k % 3 ? ink1 : ink2;
        pen.lineWidth = 3 + 2 * hash(k * 3.1 + cx);
        pen.beginPath();
        pen.arc(cx, cy, d, a, a + turns / 5);
        pen.stroke();
      }
      pen.globalAlpha = 1;
    };
    for (let k = 0; k < 260; k += 1) {
      const [px, py] = [hash(k * 1.3) * w, hash(k * 2.9) * h * 0.8];
      pen.strokeStyle = ['#2A5AA0', '#4A80C0', '#1C3C78', '#7AA8D0'][k % 4];
      pen.lineWidth = 3;
      pen.beginPath();
      pen.moveTo(px, py);
      pen.quadraticCurveTo(px + 14, py - 8 * Math.sin(px * 0.03), px + 30, py + 5 * Math.sin(py * 0.05));
      pen.stroke();
    }
    for (const [cx, cy, r] of [[90, 80, 30], [246, 74, 44], [334, 140, 20], [36, 176, 15], [160, 40, 12], [318, 40, 14]]) swirl(cx, cy, r, '#E8C860', '#7AA8D0');
    pen.fillStyle = '#122218';
    pen.beginPath();
    pen.moveTo(0, h);
    for (let k = 0; k <= 12; k += 1) pen.lineTo((k / 12) * w, h * (0.8 + 0.06 * Math.sin(k * 1.4)));
    pen.lineTo(w, h);
    pen.fill();
    pen.fillStyle = '#2A68C8';
    pen.fillRect(180, 178, 34, 56);
    pen.fillStyle = '#F4E8A0';
    for (const dx of [5, 19]) pen.fillRect(180 + dx, 186, 10, 12);
    pen.fillRect(194, 170, 6, 8);
    pen.strokeStyle = '#0C1C40';
    pen.lineWidth = 3;
    pen.strokeRect(180, 178, 34, 56);
  });
}

// The sick bay's: a green crescent moon, which is what a hospital flies.
function crescent(b) {
  const [x, y, r] = [-0.09, 0.76, 0.185];
  const points = [];
  for (let j = 0; j <= 14; j += 1) { const a = 0.75 + ((TAU - 1.5) * j) / 14; points.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
  for (let j = 1; j < 11; j += 1) { const a = TAU - 0.98 - ((TAU - 1.96) * j) / 11; points.push([x + 0.052 + r * 0.79 * Math.cos(a) * 0.995, y + r * 0.83 * Math.sin(a)]); }
  plaque(b.cast, points, 0.04, 0.056, 0.006, paint('#1E9A62', 0.2));
  b.dark(points);
}

// The observatory's: a constellation nobody on Earth would know, its stars inlaid and joined with brass.
function constellation(b) {
  const stars = [[-0.33, 0.93, 0.03], [-0.2, 1.05, 0.022], [-0.05, 0.86, 0.04], [0.13, 0.98, 0.024], [0.2, 0.72, 0.03], [0.02, 0.55, 0.026], [-0.18, 0.47, 0.034], [-0.35, 0.62, 0.02]];
  for (const [i, j] of [[0, 1], [1, 2], [2, 3], [2, 5], [5, 4], [5, 6], [6, 7]]) {
    const [[ax, ay], [bx, by]] = [stars[i], stars[j]];
    const l = Math.hypot(bx - ax, by - ay);
    const [ux, uy] = [(-(by - ay) / l) * 0.0028, ((bx - ax) / l) * 0.0028];
    const at = (x, y, s) => ({ p: [x + ux * s, y + uy * s, 0.0465], n: [ux * s * 200, uy * s * 200, 1], rub: 0.9 });
    b.cast.quad(at(ax, ay, -1), at(bx, by, -1), at(bx, by, 1), at(ax, ay, 1), METAL.brass);
  }
  for (const [x, y, r] of stars) {
    const points = Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU + Math.PI / 2; const d = k % 2 ? r * 0.36 : r * (k % 4 ? 0.8 : 1.25); return [x + d * Math.cos(a), y + d * Math.sin(a)]; });
    // Each point of a star is two faces that meet along its ridge.
    for (let k = 0; k < 8; k += 1) {
      const [p, q] = [points[k], points[(k + 1) % 8]];
      const n = [p[1] - q[1], q[0] - p[0]].map((v) => -v / Math.hypot(p[0] - q[0], p[1] - q[1]));
      b.cast.tri({ p: [x, y, 0.062], n: [n[0], n[1], 1.2], rub: 1 }, { p: [...p, 0.043], n: [n[0], n[1], 1.2], rub: 0.8 }, { p: [...q, 0.043], n: [n[0], n[1], 1.2], rub: 0.6 }, METAL.brass);
    }
    b.dark(points);
  }
}

// The bathroom's: three waves of beaten copper, one behind another.
function waves(b) {
  for (const [k, y] of [0.78, 0.56, 0.34].entries()) {
    const path = Array.from({ length: 21 }, (_, j) => {
      const u = j / 20;
      const x = -0.5 + u * (k === 0 ? 0.72 : 1);
      const a = u * TAU * (k === 0 ? 1.6 : 2.2) + k * 1.9;
      const slope = Math.cos(a) * 0.55;
      return { k: Math.min(1, 0.12 + 5 * Math.min(u, 1 - u)), p: [x, y + 0.045 * Math.sin(a)], out: [-slope / Math.hypot(1, slope), 1 / Math.hypot(1, slope)] };
    });
    moulding(b.cast, path, [[-0.024, 0.04, 0.05], [0.004, 0.064, 0.95], [0.02, 0.04, 0.3]], METAL.copper);
    b.dark([...path.map((s) => [s.p[0], s.p[1] + 0.012]), ...path.slice().reverse().map((s) => [s.p[0], s.p[1] - 0.012])]);
  }
}

// Architectural reconfiguration's: circles in circles, the ship's writing, two of them turning.
function writing(b) {
  const [x, y] = [-0.05, 0.78];
  turned(b.cast, x, y, 36, [[0.262, 0.04, 0.1], [0.256, 0.056, 0.9], [0.24, 0.056, 0.7], [0.234, 0.04, 0.1]], METAL.nickel);
  b.dark(circle(x, y, 24, 0.262).map((s) => s.p), 0.22);
  for (const [r, wide, others, rate] of [[0.2, 0.012, [[0.62, 0.058], [2.7, 0.036], [4.5, 0.074]], 0.16], [0.095, 0.01, [[1.2, 0.03], [3.9, 0.042]], -0.31]]) {
    const own = b.turning(x, y, rate);
    turned(own, x, y, 32, [[r, 0.044, 0.2], [r - wide / 2, 0.062, 1], [r - wide, 0.044, 0.2]], METAL.nickel);
    for (const [a, s] of others) turned(own, x + Math.cos(a) * (r - s * 0.72), y + Math.sin(a) * (r - s * 0.72), 12, [[s, 0.044, 0.2], [s - 0.005, 0.066, 1], [s - 0.01, 0.044, 0.2]], METAL.brass);
  }
}

// The squash court's: two old rackets crossed, and the ball.
function rackets(b) {
  for (const s of [-1, 1]) {
    const [cx, cy, lean] = [-0.05 + s * 0.12, 0.93, -s * 0.5];
    const z = s < 0 ? 0 : 0.011;
    const turn = (u, v) => [cx + u * Math.cos(lean) - v * Math.sin(lean), cy + u * Math.sin(lean) + v * Math.cos(lean)];
    const head = Array.from({ length: 25 }, (_, j) => {
      const a = (j / 24) * TAU;
      const out = [Math.cos(a) / 0.1, Math.sin(a) / 0.125];
      const l = Math.hypot(...out);
      const o = turn(out[0] / l, out[1] / l);
      return { p: turn(0.1 * Math.cos(a), 0.125 * Math.sin(a)), out: [o[0] - cx, o[1] - cy] };
    });
    moulding(b.cast, head, [[-0.007, 0.042 + z, 0.2], [-0.003, 0.054 + z, 0.7], [0.005, 0.054 + z, 0.9], [0.009, 0.042 + z, 0.3]], paint('#C88A4C', 0.32));
    b.dark(head.map((h) => h.p), 0.1);
    plaque(b.cast, [[-0.03, -0.12], [0.03, -0.12], [0.008, -0.2], [0.008, -0.33], [-0.008, -0.33], [-0.008, -0.2]].map(([u, v]) => turn(u, v)), 0.042 + z, 0.053 + z, 0.004, paint('#C88A4C', 0.32));
    plaque(b.cast, oblong(-0.013, 0.013, -0.5, -0.32).map(([u, v]) => turn(u, v)), 0.042 + z, 0.06 + z, 0.006, paint(s < 0 ? '#7A2A20' : '#26406A', 0.8));
    // Its strings, each a sliver that catches the light.
    for (let k = -4; k <= 4; k += 1) for (const up of [0, 1]) {
      const [c, long] = up ? [k * 0.021, 0.125 * Math.sqrt(1 - (k * 0.21) ** 2)] : [k * 0.026, 0.1 * Math.sqrt(1 - (k * 0.208) ** 2)];
      const [p, q] = up ? [turn(c, -long), turn(c, long)] : [turn(-long, c), turn(long, c)];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const o = [-(q[1] - p[1]) / l * 0.0011, (q[0] - p[0]) / l * 0.0011];
      const at = (v, m) => ({ p: [v[0] + o[0] * m, v[1] + o[1] * m, 0.048 + z + up * 0.001], n: [0, 0, 1], rub: 0.6 });
      b.cast.quad(at(p, -1), at(q, -1), at(q, 1), at(p, 1), paint('#E8DCC0', 0.4));
    }
  }
  turned(b.cast, -0.05, 0.52, 14, [[0.024, 0.042, 0.2], [0.021, 0.056, 0.5], [0.012, 0.064, 0.6], [0, 0.066, 0.6]], paint('#22242A', 0.7));
  // A cage over its light, for the ball.
  const { eye, r } = b;
  for (const k of [-1, 0, 1]) bar(b.cast, [[k * 0.075, eye - r * 1.12, 0.066], [k * 0.08, eye - r * 0.5, 0.079], [k * 0.08, eye + r * 0.5, 0.079], [k * 0.075, eye + r * 1.12, 0.066]], 0.004, METAL.iron, 5, 5);
}

// The laundry's: a line pegged with a striped sock, a handkerchief and the other sock's place.
function washing(b) {
  const line = (x) => 1.02 - 0.045 * Math.cos((x + 0.08) * 3.4);
  bar(b.cast, Array.from({ length: 7 }, (_, k) => { const x = -0.42 + k * 0.115; return [x, line(x), 0.056]; }), 0.0042, paint('#E8E0C8', 0.8), 12, 5);
  for (const x of [-0.42, 0.27]) turned(b.cast, x, line(x), 14, [[0.022, 0.04, 0.1], [0.018, 0.056, 0.9], [0, 0.066, 0.9]], METAL.nickel);
  const peg = (x) => plaque(b.cast, oblong(x - 0.006, x + 0.006, line(x) - 0.03, line(x) + 0.02), 0.05, 0.068, 0.002, paint('#D0A060', 0.7));
  // The handkerchief, hanging in folds from its two corners.
  const cloth = (x0, x1, long, colour, fold) => {
    const n = 7;
    const at = (i, j) => {
      const u = i / n;
      const x = x0 + (x1 - x0) * u;
      const z = 0.05 + 0.011 * Math.sin(u * fold) * (0.4 + 0.6 * j);
      const lean = -0.011 * Math.cos(u * fold) * fold * (0.4 + 0.6 * j) / (x1 - x0);
      return { p: [x + 0.006 * j * Math.sin(u * 9), line(x) - 0.004 - 0.02 * Math.sin(u * Math.PI) * (1 - j) - long * j * (1 + 0.03 * Math.sin(u * 7)), z], n: [lean, 0.1, 1], rub: 0.35 + 0.3 * Math.sin(u * fold) };
    };
    for (let i = 0; i < n; i += 1) b.cast.quad(at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), paint(colour, 0.9));
    b.dark([[x0, line(x0)], [x1, line(x1)], [x1, line(x1) - long], [x0, line(x0) - long]]);
  };
  cloth(-0.33, -0.1, 0.24, '#C84A3A', 13);
  for (const x of [-0.325, -0.105]) peg(x);
  // The sock, in stripes, its toe to the right.
  const [sx, sy] = [0.05, line(0.05)];
  const rows = [[0, 0.036, 0], [0.05, 0.034, 0], [0.1, 0.033, 0], [0.15, 0.034, 0.002], [0.19, 0.04, 0.008]];
  for (let k = 0; k < rows.length - 1; k += 1) {
    const at = (q, s, m) => ({ p: [sx + rows[q][2] + s * rows[q][1], sy - rows[q][0], m ? 0.066 : 0.046], n: [m ? 0 : s, 0, m ? 1 : 0.6], rub: m ? 0.6 : 0.3 });
    const look = paint(k % 2 ? '#F0E6C8' : '#2E7A5A', 0.9);
    b.cast.quad(at(k, -1, 0), at(k + 1, -1, 0), at(k + 1, 0, 1), at(k, 0, 1), look);
    b.cast.quad(at(k, 1, 0), at(k + 1, 1, 0), at(k + 1, 0, 1), at(k, 0, 1), look);
  }
  const foot = [[-0.036, -0.17], [0.045, -0.178], [0.105, -0.205], [0.12, -0.232], [0.1, -0.252], [0.02, -0.25], [-0.03, -0.225]].map(([u, v]) => [sx + u, sy + v]);
  plaque(b.cast, foot, 0.044, 0.064, 0.012, paint('#2E7A5A', 0.9));
  b.dark([...foot, [sx - 0.036, sy]]);
  peg(sx);
}

// The greenhouse's: ivy, come out under the door and gone up it.
function ivy(b) {
  const stems = [[[-0.5, 0.02], [-0.42, 0.3], [-0.45, 0.6], [-0.33, 0.9], [-0.42, 1.2], [-0.34, 1.5], [-0.4, 1.76]], [[-0.44, 0.38], [-0.24, 0.52], [-0.05, 0.62], [0.1, 0.88], [0.04, 1.04]], [[-0.34, 1.5], [-0.2, 1.86], [0.02, 1.96], [0.2, 1.93]], [[0.46, 0.02], [0.36, 0.2], [0.2, 0.3], [0.12, 0.5]]];
  let k = 0;
  for (const stem of stems) {
    bar(b.cast, stem.map(([x, y], i) => [x, y, 0.046 + 0.006 * Math.sin(i * 2.1)]), 0.006, paint('#5A4A2A', 0.8), stem.length * 2, 5);
    const curve = new THREE.CatmullRomCurve3(stem.map(([x, y]) => new THREE.Vector3(x, y, 0.05)));
    const count = Math.round(curve.getLength() / 0.07);
    for (let i = 1; i <= count; i += 1) {
      k += 1;
      const p = curve.getPoint(i / count);
      const side = i % 2 ? 1 : -1;
      const along = curve.getTangent(i / count);
      const a = Math.atan2(along.y, along.x) + side * (0.9 + 0.5 * hash(k * 1.3)) - 0.25;
      const r = 0.02 + 0.026 * hash(k * 2.7);
      const [u, v] = [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]];
      const tilt = (hash(k * 4.1) - 0.5) * 0.7;
      const at = (d, s, z, n) => ({ p: [p.x + u[0] * d + v[0] * s, p.y + u[1] * d + v[1] * s, 0.052 + z], n: [n * v[0] - tilt * u[0], n * v[1] - tilt * u[1] + 0.3, 1], rub: 0.5 + 0.3 * n });
      const look = paint(['#3C6E2A', '#2C5826', '#587F34', '#244A22'][k % 4], 0.36);
      // Five-lobed, creased down its middle.
      const [stalk, tip] = [at(0.006, 0, 0.004, 0), at(r * 1.9, 0, 0.002, 0)];
      for (const s of [-1, 1]) {
        const edge = [[-0.12, 0.42, 0.011], [0.12, 0.92, 0.013], [0.62, 0.6, 0.011], [1.0, 1.0, 0.016], [1.22, 0.42, 0.01]].map(([d, v, z]) => at(r * d, s * r * v, z, s * -0.55));
        for (let j = 0; j < 4; j += 1) if (j !== 2) b.cast.tri(stalk, edge[j], edge[j + 1], look);
        b.cast.tri(stalk, edge[2], edge[4], look);
        b.cast.tri(edge[2], edge[3], edge[4], look);
        b.cast.tri(stalk, edge[4], tip, look);
      }
      b.dark(Array.from({ length: 6 }, (_, j) => [p.x + u[0] * r + r * Math.cos(j), p.y + u[1] * r + r * Math.sin(j)]));
    }
  }
}

// The boot cupboard's: a pair of boots cast in iron, hung a little crooked.
function boots(b) {
  const boot = [[-0.058, 0.3], [0.052, 0.29], [0.046, 0.2], [0.036, 0.11], [0.044, 0.07], [0.078, 0.052], [0.118, 0.04], [0.142, 0.018], [0.146, -0.012], [-0.052, -0.012], [-0.06, 0.02], [-0.052, 0.07], [-0.044, 0.12], [-0.056, 0.2]];
  for (const [x, y, lean, tint] of [[-0.25, 0.63, 0.05, '#2E4A2C'], [0.04, 0.6, -0.09, '#34502E']]) {
    const turn = ([u, v]) => [x + 1.15 * (u * Math.cos(lean) - v * Math.sin(lean)), y + 1.15 * (u * Math.sin(lean) + v * Math.cos(lean))];
    plaque(b.cast, boot.map(turn), 0.04, 0.068, 0.017, paint(tint, 0.2));
    // The top turned over, the strap and its buckle, the sole and its heel, caked.
    plaque(b.cast, [[-0.061, 0.268], [0.054, 0.26], [0.055, 0.296], [-0.061, 0.306]].map(turn), 0.05, 0.074, 0.005, paint('#6E7A50', 0.4));
    plaque(b.cast, [[-0.05, 0.215], [0.045, 0.232], [0.046, 0.246], [-0.052, 0.229]].map(turn), 0.05, 0.071, 0.003, paint('#1E1812', 0.5));
    plaque(b.cast, oblong(0.0, 0.022, 0.218, 0.244).map(turn), 0.05, 0.076, 0.004, METAL.brass);
    plaque(b.cast, [[-0.062, -0.012], [0.15, -0.012], [0.146, -0.03], [0.02, -0.028], [0.012, -0.046], [-0.06, -0.046]].map(turn), 0.04, 0.073, 0.004, paint('#3A2A1C', 0.85));
    b.dark(boot.map(turn));
  }
}

// Star charts': the worlds of somewhere on their rings, going round.
function orrery(b) {
  const [x, y] = [-0.05, 0.76];
  turned(b.cast, x, y, 16, [[0.05, 0.04, 0.1], [0.045, 0.058, 0.8], [0.026, 0.072, 1], [0, 0.076, 1]], METAL.gilt);
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * TAU;
    const at = (d, s, rub) => ({ p: [x + Math.cos(a) * d - Math.sin(a) * s, y + Math.sin(a) * d + Math.cos(a) * s, 0.05], n: [-Math.sin(a) * s * 40, Math.cos(a) * s * 40, 1], rub });
    b.cast.tri(at(0.048, -0.008, 0.6), at(0.048, 0.008, 0.6), at(k % 2 ? 0.07 : 0.085, 0, 1), METAL.gilt);
  }
  for (const [r, size, colour, start, rate, moon] of [[0.125, 0.017, '#D88A50', 0.4, 0.42, 0], [0.185, 0.024, '#5AA8C0', 2.6, 0.25, 1], [0.252, 0.03, '#D8C890', 4.4, 0.14, 0]]) {
    turned(b.cast, x, y, 34, [[r + 0.005, 0.041, 0.2], [r, 0.049, 1], [r - 0.005, 0.041, 0.2]], METAL.gilt);
    const own = b.turning(x, y, rate);
    const [px, py] = [x + r * Math.cos(start), y + r * Math.sin(start)];
    turned(own, px, py, 12, [[size, 0.052, 0.3], [size * 0.72, 0.052 + size * 0.6, 0.5], [0, 0.052 + size * 0.85, 0.6]], paint(colour, 0.25));
    if (!moon) continue;
    turned(own, px, py, 12, [[size + 0.014, 0.056, 0.4], [size + 0.005, 0.058, 0.9]], METAL.gilt);
  }
  b.dark(circle(x, y, 24, 0.252).map((s) => s.p), 0.1);
  b.dark(circle(x, y, 14, 0.05).map((s) => s.p));
}

// The other console room's: the old roundels, as its walls had them, turned in the wood.
function honeycomb(b) {
  const look = oak('#94683A');
  for (const y of [0.96, 0.7, 0.44]) for (const x of [-0.47, -0.21, 0.05]) {
    turned(b.cast, x, y, 20, [[0.12, 0.04, 0.05], [0.112, 0.06, 0.95], [0.092, 0.05, 0.3], [0.084, 0.0405, 0]], look);
    turned(b.cast, x, y, 16, [[0.085, 0.0408, 0], [0.05, 0.0425, 0.5], [0, 0.0432, 0.8]], oak('#C8A878'));
    b.dark(circle(x, y, 20, 0.12).map((s) => s.p));
  }
}

// The cloister room's: its bell, and the ring of stones it hangs over, carved.
function bell(b) {
  const [x, y] = [-0.02, 0.34];
  const half = [[0.0, 0.36], [0.03, 0.355], [0.05, 0.325], [0.075, 0.27], [0.088, 0.18], [0.112, 0.1], [0.158, 0.045], [0.165, 0.015], [0.15, 0]];
  const points = [...half.map(([u, v]) => [x + u, y + v]), ...half.slice(1).reverse().map(([u, v]) => [x - u, y + v])];
  plaque(b.cast, points, 0.04, 0.066, 0.02, oak('#8A5A38'));
  b.dark(points);
  for (const v of [0.06, 0.24]) plaque(b.cast, oblong(x - (v < 0.1 ? 0.13 : 0.075), x + (v < 0.1 ? 0.13 : 0.075), y + v, y + v + 0.014), 0.05, 0.0715, 0.003, oak('#A06E46'));
  turned(b.cast, x, y - 0.018, 14, [[0.026, 0.04, 0.2], [0.02, 0.058, 0.7], [0, 0.064, 0.8]], oak('#8A5A38'));
  // An arcade of pointed arches, the middle one its own, standing on a carved string.
  plaque(b.cast, oblong(x - 0.56, x + 0.56, 0.175, 0.2), FRONT, 0.06, 0.007, oak('#7A4E32'));
  for (const [cx, foot, r, tall] of [[x, 0.2, 0.2, 0.42], [x - 0.38, 0.2, 0.155, 0.4], [x + 0.38, 0.2, 0.155, 0.4]]) {
    const path = [{ p: [cx - r, foot], out: [-1, 0] }];
    for (const s of [-1, 1]) for (let j = 0; j <= 6; j += 1) {
      const a = (s < 0 ? j / 6 : 1 - j / 6) * 1.047;
      path.push({ p: [cx + s * (r - 2 * r * (1 - Math.cos(a))), foot + tall + 2 * r * Math.sin(a) * 0.62], out: [s * Math.cos(a), Math.sin(a)] });
    }
    path.push({ p: [cx + r, foot], out: [1, 0] });
    moulding(b.cast, path, [[-0.03, 0.04, 0.02], [-0.012, 0.05, 0.4], [-0.004, 0.064, 0.95], [0.016, 0.04, 0.1]], oak('#7A4E32'));
  }
}

///////////////
// The leaf
///////////////

// The same parts put on the leaf's other side.
const behind = (into) => {
  const turn = (v) => ({ ...v, p: [v.p[0], v.p[1], FRONT - v.p[2]], n: [v.n[0], v.n[1], -v.n[2]] });
  return { tri: (p, q, r, look) => into.tri(turn(p), turn(q), turn(r), look), quad: (p, q, r, s, look) => into.quad(turn(p), turn(q), turn(r), turn(s), look) };
};

// Upright planks from edge to edge, no two one width or one tone, each bevelled down to its
// neighbours, up to the height 'top(x)'. Returns where they meet.
function planking(into, w, count, top, seed) {
  const r = w / 2 - 0.004;
  const widths = Array.from({ length: count }, (_, i) => 0.72 + 0.56 * hash(seed * 3.1 + i * 1.7));
  const all = widths.reduce((a, b) => a + b, 0);
  const joins = [-r];
  for (const one of widths) joins.push(joins.at(-1) + (one / all) * 2 * r);
  joins[count] = r;
  const c = 0.0075;
  for (let i = 0; i < count; i += 1) {
    const [x0, x1] = [joins[i], joins[i + 1]];
    const tone = 0.8 + 0.42 * hash(seed + i * 5.3);
    const own = [tone, tone * (0.96 + 0.08 * hash(i * 9.1 + seed)), tone * (0.94 + 0.1 * hash(i * 3.7 + seed))];
    const worn = own.map((v) => v * 1.55);
    const rub = hash(seed * 7.7 + i * 2.9);
    const proud = FRONT - 0.0025 * hash(seed + i * 8.9);
    const cols = Math.max(2, Math.ceil((x1 - x0) / 0.05));
    const xs = Array.from({ length: cols + 1 }, (_, k) => x0 + c + ((x1 - x0 - 2 * c) * k) / cols);
    for (let k = 0; k < cols; k += 1) {
      const at = (x, y, z, n) => ({ p: [x, y, z], n: [0, 0, n], ink: own, rub });
      into.quad(at(xs[k], 0.016, proud, 1), at(xs[k + 1], 0.016, proud, 1), at(xs[k + 1], top(xs[k + 1]), proud, 1), at(xs[k], top(xs[k]), proud, 1), {});
      if (k % 2) continue;                            // its back in fewer pieces
      const m = Math.min(cols, k + 2);
      into.quad(at(xs[k], 0.016, 0, -1), at(xs[m], 0.016, 0, -1), at(xs[m], top(xs[m]), 0, -1), at(xs[k], top(xs[k]), 0, -1), {});
    }
    for (const [x, s] of [[x0, -1], [x1, 1]]) {
      for (const [z0, z1, n] of [[proud, FRONT - 0.01, 0.8], [0, 0.007, -0.8]]) {
        const at = (px, y, z) => ({ p: [px, y, z], n: [s * 0.75, 0, n], ink: n > 0 ? worn : own.map((v) => v * 0.3), rub });
        into.quad(at(x - s * c, 0.016, z0), at(x, 0.016, z1), at(x, top(x), z1), at(x - s * c, top(x - s * c), z0), {});
      }
    }
  }
  return joins;
}

// How the ends of a band are cut: half of each, out from where it ends, for a band 1 wide.
const ENDS = {
  spear: [[0.12, 1.05], [0.5, 0.62], [1.5, 0]],
  disc: [[0.05, 0.42], [0.3, 0.8], [0.7, 0.95], [1.1, 0.8], [1.35, 0.42], [1.42, 0]],
  fork: [[0.4, 1.0], [1.3, 1.25], [0.95, 0.66], [0.8, 0.22], [1.25, 0]],
  leaf: [[0.08, 0.3], [0.5, 0.95], [0.95, 0.72], [1.1, 0.36], [1.9, 0]],
};
function banded(b, [y, reach, high, end = null], look, seed) {
  const r = b.w / 2;
  const [x0, x1] = [-r + 0.004, reach > 1.5 ? r - 0.004 : -r + reach * 2 * r - (end ? high * 1.2 : 0)];
  const h = high / 2;
  const tip = reach > 1.5 ? h : h * 0.72;
  const upper = [[x0, h], [x1, tip], ...(ENDS[end] ?? []).map(([u, v]) => [x1 + u * high, v * h])];
  const points = [...upper, ...upper.slice().reverse().filter(([, v]) => v !== 0).map(([x, v]) => [x, -v])].map(([x, v]) => [x, y + v]);
  plaque(b.cast, points, FRONT - 0.001, FRONT + 0.013, 0.004, look);
  b.dark(points);
  const long = x1 - x0;
  const count = Math.max(3, Math.round(long / 0.13));
  for (let i = 0; i < count; i += 1) {
    const x = x0 + 0.055 + ((long - 0.085) * i) / (count - 1);
    if (Math.hypot(x, y - b.eye) < b.r + 0.085) continue;
    rivet(b.cast, x, y + (high > 0.09 ? (i % 2 ? 1 : -1) * high * 0.24 : 0), FRONT + 0.0125, 0.0105 + 0.0015 * hash(seed + i), look);
  }
}

// The picture on a leaf's timber: its paint and where the paint has gone, dirt, stains, and the shade
// of everything that stands on it.
function timberTex(look, w, t, joins, darks, seed) {
  const px = 330;
  return canvasTex(Math.round(w * px), Math.round(t * px), (pen, W, H) => {
    const X = (x) => (x / w + 0.5) * W;
    const Y = (y) => (1 - y / t) * H;
    const rand = (i) => hash(seed * 13.7 + i);
    pen.fillStyle = look.wood;
    pen.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i += 1) {
      const [x, y, r] = [rand(i * 1.1) * W, rand(i * 2.3) * H, 20 + 90 * rand(i * 3.9)];
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      const pale = rand(i * 5.1) > 0.55;
      g.addColorStop(0, pale ? 'rgba(255,214,160,0.13)' : 'rgba(20,8,2,0.24)');
      g.addColorStop(1, pale ? 'rgba(255,214,160,0)' : 'rgba(20,8,2,0)');
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const blotch = (x, y, r, key) => {
      pen.beginPath();
      const long = 0.9 + 1.5 * rand(key + 0.7);
      for (let k = 0; k < 15; k += 1) {
        const a = (k / 15) * TAU;
        const d = r * (0.3 + 0.95 * rand(key + k * 1.9));
        pen.lineTo(x + Math.cos(a) * d * 0.75, y + Math.sin(a) * d * long);
      }
      pen.closePath();
      pen.fill();
    };
    if (look.coat) {
      // The paint, laid on another picture and worn through there, so the timber shows where it has gone.
      const over = document.createElement('canvas');
      over.width = W;
      over.height = H;
      const brush = pen;
      const top = over.getContext('2d');
      if (top) {
        pen = top;
        pen.fillStyle = look.coat;
        pen.fillRect(0, 0, W, H);
        for (let i = 0; i < 40; i += 1) {
          const [y0, long] = [rand(i * 3.3) * H - 60, 160 + 340 * rand(i * 2.7)];
          const stroke = pen.createLinearGradient(0, y0, 0, y0 + long);
          for (const [stop, much] of [[0, 0], [0.5, 1], [1, 0]]) stroke.addColorStop(stop, i % 2 ? 'rgba(255,255,240,' + 0.07 * much + ')' : 'rgba(0,0,0,' + 0.09 * much + ')');
          pen.fillStyle = stroke;
          pen.fillRect(rand(i * 4.7) * W, y0, 2 + 9 * rand(i * 6.1), long);
        }
        pen.globalCompositeOperation = 'destination-out';
        pen.fillStyle = '#000000';
        for (const [n, x] of joins.entries()) for (let i = 0; i < 90; i += 1) {
          const y = rand(n * 31 + i * 1.7);
          if (rand(n * 17 + i * 2.9) > look.worn * (0.35 + 0.9 * y * y)) continue;
          blotch(X(x) + (rand(n * 7 + i) - 0.5) * 11, y * H, 2 + 12 * rand(n * 3 + i * 5.9) * look.worn, n * 91 + i * 11);
        }
        for (let i = 0; i < 240; i += 1) if (rand(i * 8.3) < look.worn) blotch(rand(i * 5.9) * W, (1 - rand(i * 7.1) ** 2 * 0.9) * H, 1.5 + 8 * rand(i * 9.7) ** 2, i * 17 + 5000);
        // And round the lock, where hands have been.
        for (let i = 0; i < 26; i += 1) blotch(X(w / 2 - 0.13 + (rand(i * 2.1) - 0.5) * 0.17), Y(0.94 + (rand(i * 3.7) - 0.5) * 0.34), 2 + 7 * rand(i * 4.9), i * 23 + 9000);
        pen = brush;
        pen.drawImage(over, 1.5, 2);                  // its edge, in shade
        pen.globalCompositeOperation = 'source-atop';
        pen.drawImage(over, 0, 0);
        pen.globalCompositeOperation = 'source-over';
      }
    }
    look.marks?.(pen, X, Y, rand);
    for (const x of joins.slice(1, -1)) {
      const g = pen.createLinearGradient(X(x) - 7, 0, X(x) + 7, 0);
      g.addColorStop(0, 'rgba(8,4,2,0)');
      g.addColorStop(0.5, 'rgba(8,4,2,0.85)');
      g.addColorStop(1, 'rgba(8,4,2,0)');
      pen.fillStyle = g;
      pen.fillRect(X(x) - 7, 0, 14, H);
    }
    // Kicked, splashed and swept at the foot; smoke and dust under the head.
    for (const [y0, y1, dirt] of [[0.42, 0, 'rgba(24,14,6,0.62)'], [t - 0.35, t, 'rgba(14,8,4,0.4)']]) {
      const g = pen.createLinearGradient(0, Y(y0), 0, Y(y1));
      g.addColorStop(0, 'rgba(24,14,6,0)');
      g.addColorStop(1, dirt);
      pen.fillStyle = g;
      pen.fillRect(0, Math.min(Y(y0), Y(y1)), W, Math.abs(Y(y0) - Y(y1)));
    }
    for (let i = 0; i < 46; i += 1) {
      pen.strokeStyle = i % 3 ? 'rgba(12,7,3,0.2)' : 'rgba(255,226,180,0.12)';
      pen.lineWidth = 0.8 + 1.2 * rand(i * 3.1);
      const [x, y] = [rand(i * 6.7) * W, Y(0.02 + 0.5 * rand(i * 1.9) ** 1.6)];
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + (rand(i * 8.7) - 0.5) * 80, y + (rand(i * 4.3) - 0.5) * 26);
      pen.stroke();
    }
    // The shade of what stands on it, thrown down from the lamps, and what has run from under it.
    pen.save();
    for (const [points, deep] of darks) {
      pen.beginPath();
      points.forEach(([x, y], i) => (i ? pen.lineTo(X(x), Y(y)) : pen.moveTo(X(x), Y(y))));
      pen.closePath();
      pen.shadowColor = 'rgba(4,2,1,0.95)';
      pen.shadowBlur = 11;
      pen.shadowOffsetY = 6;
      pen.fillStyle = 'rgba(6,3,1,' + deep + ')';
      pen.fill();
    }
    pen.restore();
  });
}

// What is painted: every plate and picture of a door on one canvas, one under another.
function painted() {
  const items = [];
  return {
    draw: (at, z, wide, high, paintIt) => items.push({ at, z, wide, high, paintIt }),
    done(parent, light) {
      if (!items.length) return;
      const W = Math.max(...items.map((i) => i.wide));
      const H = items.reduce((sum, i) => sum + i.high, 0);
      const map = canvasTex(W, H, (pen) => {
        let y = 0;
        for (const item of items) {
          pen.save();
          pen.translate(0, y);
          pen.beginPath();
          pen.rect(0, 0, item.wide, item.high);
          pen.clip();
          item.paintIt(pen, item.wide, item.high);
          pen.restore();
          item.top = y;
          y += item.high;
        }
      });
      const into = bench();
      let y = 0;
      for (const { at: [x0, x1, y0, y1], z, wide, high } of items) {
        const at = (x, h, u, v) => ({ p: [x, h, z], n: [0, 0, 1], uv: [(u * wide) / W, 1 - (y + (1 - v) * high) / H], ink: [1, 1, 1] });
        into.quad(at(x0, y0, 0, 0), at(x1, y0, 1, 0), at(x1, y1, 1, 1), at(x0, y1, 0, 1), { metal: 0, rough: 0.3 });
        y += high;
      }
      into.done(parent, lit(light, 'sign', map));
    },
  };
}

// A name on its plate, screwed to the timber under the light; a long one in two lines.
function named(b, id, name, look) {
  const lines = LINES[id] ?? [name];
  const [hw, hh, y] = [0.262, lines.length > 1 ? 0.062 : 0.05, 1.225];
  const { back, ink: words, shape } = look.plate;
  const outline = {
    oval: () => Array.from({ length: 28 }, (_, k) => { const a = (k / 28) * TAU; const p = 5; return [(hw + 0.034) * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** (2 / p), y + (hh + 0.018) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** (2 / p)]; }),
    ribbon: () => [[-hw - 0.05, y], [-hw - 0.014, y - hh - 0.014], [hw + 0.014, y - hh - 0.014], [hw + 0.05, y], [hw + 0.014, y + hh + 0.014], [-hw - 0.014, y + hh + 0.014]],
    tag: () => [[-hw - 0.05, y - 0.02], [-hw - 0.014, y - hh - 0.012], [hw + 0.014, y - hh - 0.012], [hw + 0.014, y + hh + 0.012], [-hw - 0.014, y + hh + 0.012], [-hw - 0.05, y + 0.02]],
    oblong: () => [[-hw - 0.026, y - hh], [-hw - 0.014, y - hh - 0.012], [hw + 0.014, y - hh - 0.012], [hw + 0.026, y - hh], [hw + 0.026, y + hh], [hw + 0.014, y + hh + 0.012], [-hw - 0.014, y + hh + 0.012], [-hw - 0.026, y + hh]],
  }[shape]();
  plaque(b.cast, outline, FRONT - 0.001, FRONT + 0.013, 0.005, look.metal);
  b.dark(outline);
  if (shape !== 'ribbon' && shape !== 'tag') for (const s of [-1, 1]) rivet(b.cast, s * (hw + 0.013), y, FRONT + 0.0125, 0.0065, look.metal, 6);
  b.signs.draw([-hw, hw, y - hh, y + hh], FRONT + 0.0136, 1024, Math.round((1024 * hh) / hw), (pen, W, H) => {
    pen.fillStyle = back;
    pen.fillRect(0, 0, W, H);
    const wash = pen.createLinearGradient(0, 0, 0, H);
    wash.addColorStop(0, 'rgba(255,255,255,0.16)');
    wash.addColorStop(1, 'rgba(0,0,0,0.2)');
    pen.fillStyle = wash;
    pen.fillRect(0, 0, W, H);
    for (let i = 0; i < 70; i += 1) {               // rubbed, spotted, chipped at the corners
      pen.fillStyle = i % 3 ? 'rgba(30,18,8,0.13)' : 'rgba(255,255,255,0.1)';
      pen.beginPath();
      pen.ellipse(hash(i * 3.7) * W, hash(i * 5.1) * H, 2 + 26 * hash(i * 2.3) ** 3, 1.5 + 9 * hash(i * 7.9) ** 3, i, 0, TAU);
      pen.fill();
    }
    pen.strokeStyle = words;
    pen.lineWidth = 5;
    pen.strokeRect(14, 14, W - 28, H - 28);
    const size = lines.length > 1 ? H * 0.36 : H * 0.56;
    lines.forEach((line, i) => text(pen, line, W / 2, lines.length > 1 ? H * (0.45 + i * 0.36) : H * 0.69, { font: fitFont(pen, line, W * 0.86, Math.round(size), FACE, 700, 4), color: words, align: 'center', track: '4px' }));
  });
}

// The roundel's ring, its glass, and both again on the leaf's other side.
function roundelOf(b, leaf, light, look) {
  const { eye, r } = b;
  const metalled = look.wooden ? look.metal : look.ring ?? look.metal;
  turned(b.cast, 0, eye, 36, [[r + 0.066, FRONT, 0.05], [r + 0.052, 0.054, 0.85], [r + 0.032, 0.055, 0.3], [r + 0.014, 0.077, 1], [r - 0.007, 0.056, 0.15]], metalled);
  b.dark(circle(0, eye, 32, r + 0.066).map((s) => s.p));
  for (let k = 0; k < 8; k += 1) { const a = ((k + 0.5) / 8) * TAU; rivet(b.cast, (r + 0.041) * Math.cos(a), eye + (r + 0.041) * Math.sin(a), 0.054, 0.009, metalled, 6); }
  const other = behind(b.cast);
  turned(other, 0, eye, 22, [[r + 0.026, FRONT, 0.2], [r - 0.006, 0.05, 0.9]], metalled);
  const glass = bench();
  const dome = [[r, 0.05], [r * 0.66, 0.064]];
  for (const [into, flat] of [[glass, 0], [behind(glass), 1]]) {
    const sides = flat ? 22 : 36;
    const at = (a, [q, z]) => ({ p: [q * Math.cos(a), eye + q * Math.sin(a), flat ? 0.0435 : z], n: [0, 0, 1], ink: [1, 1, 1] });
    const rows = flat ? [dome[0]] : dome;
    for (let i = 0; i < sides; i += 1) {
      const [a, c] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
      for (let k = 0; k < rows.length - 1; k += 1) into.quad(at(a, rows[k]), at(c, rows[k]), at(c, rows[k + 1]), at(a, rows[k + 1]), {});
      into.tri(at(a, rows.at(-1)), at(c, rows.at(-1)), { p: [0, eye, flat ? 0.0435 : 0.07], n: [0, 0, 1], ink: [1, 1, 1] }, {});
    }
  }
  const map = canvasTex(256, 256, (pen, w) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, w);
    GLASSES[look.glass ?? 'clear'](pen, w);
  });
  const material = roundelGlass(light, { ...look, eye, r }, map);
  glass.done(leaf, material);
  return material;
}

// The lock: a boss with a small light let into it that stands still until the sonic is near it. A
// wooden door has only a wooden bolt, with nothing in it for a sonic to turn.
function lockOf(b, leaf, light, look) {
  const [x, y] = b.lock;
  if (look.wooden) {
    for (const h of [y - 0.052, y + 0.052]) plaque(b.cast, oblong(x - 0.2 + (h > y ? 0.02 : 0), x - 0.12, h - 0.014, h + 0.014), FRONT, 0.074, 0.006, look.metal);
    plaque(b.cast, oblong(x - 0.27, x + 0.07, y - 0.034, y + 0.034), FRONT, 0.062, 0.008, look.bolt);
    turned(b.cast, x - 0.045, y, 14, [[0.022, 0.06, 0.2], [0.02, 0.072, 0.9], [0.012, 0.078, 1], [0, 0.079, 1]], look.metal);
    for (const s of [-1, 1]) plaque(b.cast, oblong(x - 0.2 - 0.02, x - 0.1, y + s * 0.045 - 0.014, y + s * 0.045 + 0.014), 0.055, 0.074, 0.005, look.metal);
    b.dark(oblong(x - 0.27, x + 0.07, y - 0.06, y + 0.06));
    return null;
  }
  const plate = [[-0.036, 0.09], [0.036, 0.09], [0.056, 0.05], [0.056, -0.05], [0.036, -0.09], [0.026, -0.15], [0, -0.172], [-0.026, -0.15], [-0.036, -0.09], [-0.056, -0.05], [-0.056, 0.05]].map(([u, v]) => [x + u, y + v]);
  plaque(b.cast, plate, FRONT - 0.001, FRONT + 0.009, 0.004, look.metal);
  b.dark(plate);
  turned(b.cast, x, y, 20, [[0.049, 0.048, 0.05], [0.045, 0.066, 0.95], [0.036, 0.068, 0.6], [0.031, 0.056, 0.05]], look.metal);
  const hole = [[-0.005, -0.128], [0.005, -0.128], [0.0035, -0.112], [0.0075, -0.104], [0.004, -0.096], [-0.004, -0.096], [-0.0075, -0.104], [-0.0035, -0.112]].map(([u, v]) => [x + u, y + v]);
  plaque(b.cast, hole, FRONT, FRONT + 0.0096, 0.0004, paint('#050302', 0.9));
  const dial = new THREE.ShaderMaterial({
    uniforms: { turn: { value: 0 }, lamp: { value: new THREE.Color() }, tint: light.tint },
    vertexShader: 'varying vec2 on; void main() { on = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 on; uniform float turn; uniform vec3 lamp; uniform vec3 tint;
      void main() {
        float d = length(on);
        float a = atan(on.y, on.x) + turn;
        float comb = smoothstep(0.35, 0.5, abs(fract(a * 24.0 / 6.28318) - 0.5) * 2.0);
        vec3 col = tint * mix(0.05, 0.12, comb) * smoothstep(1.0, 0.7, d);
        float ring = exp(-pow((d - 0.62) / 0.11, 2.0));
        // One bright segment and its tail, going round; two small ones across from it.
        float gone = fract(a / 6.28318);
        float arc = pow(gone, 5.0) + 0.35 * smoothstep(0.03, 0.0, abs(fract(gone * 2.0 + 0.5) - 0.5) - 0.02);
        col += lamp * ring * (0.1 + 1.5 * arc);
        col += lamp * exp(-d * d * 16.0) * 0.9;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.0325, 20), dial);
  face.position.set(x, y, 0.0575);
  leaf.add(face);
  return dial;
}

// What each door is pulled by, under its lock.
function handleOf(b, look) {
  const [x, y] = [b.lock[0], b.lock[1] - 0.26];
  const m = look.metal;
  const rose = (u, v, r = 0.021) => { turned(b.cast, u, v, 12, [[r, FRONT, 0.1], [r * 0.8, 0.052, 0.8], [0, 0.056, 0.6]], m); b.dark(circle(u, v, 10, r).map((s) => s.p)); };
  if (look.handle === 'pull') {
    for (const v of [0.05, -0.17]) rose(x, y + v);
    bar(b.cast, [[x, y + 0.05, 0.045], [x, y + 0.052, 0.066], [x, y + 0.035, 0.074], [x, y - 0.06, 0.075], [x, y - 0.155, 0.074], [x, y - 0.172, 0.066], [x, y - 0.17, 0.045]], 0.0085, { ...m, rub: 0.95 }, 12, 7);
  } else if (look.handle === 'ring') {
    rose(x, y + 0.03, 0.026);
    b.cast.add(new THREE.TorusGeometry(0.052, 0.0075, 7, 22), new THREE.Matrix4().makeTranslation(x, y - 0.022, 0.06), { ...m, rub: 0.9 });
    b.dark(circle(x, y - 0.028, 16, 0.06).map((s) => s.p), 0.12);
  } else if (look.handle === 'knob') {
    turned(b.cast, x, y, 20, [[0.036, FRONT, 0.05], [0.03, 0.048, 0.7], [0.014, 0.05, 0.1], [0.032, 0.066, 0.95], [0.022, 0.079, 1], [0, 0.0815, 1]], look.coat && m === METAL.nickel ? paint('#EDE8D8', 0.14) : m);
    b.dark(circle(x, y, 14, 0.036).map((s) => s.p));
  } else if (look.handle === 'tap') {
    // A bath tap's cross, H in its middle: hot, of course.
    turned(b.cast, x, y, 16, [[0.034, FRONT, 0.05], [0.028, 0.05, 0.7], [0.014, 0.053, 0.2], [0.014, 0.062, 0.4]], m);
    for (const a of [0.2, 0.2 + TAU / 4]) bar(b.cast, [[x - 0.05 * Math.cos(a), y - 0.05 * Math.sin(a), 0.066], [x + 0.05 * Math.cos(a), y + 0.05 * Math.sin(a), 0.066]], 0.0065, { ...m, rub: 0.9 }, 1, 6);
    for (let k = 0; k < 4; k += 1) { const a = 0.2 + (k * TAU) / 4; turned(b.cast, x + 0.052 * Math.cos(a), y + 0.052 * Math.sin(a), 9, [[0.011, 0.062, 0.4], [0.008, 0.073, 1], [0, 0.077, 1]], m); }
    turned(b.cast, x, y, 14, [[0.018, 0.066, 0.6], [0.015, 0.076, 0.5], [0, 0.078, 0.5]], paint('#F2EEE2', 0.14));
    b.dark(circle(x, y, 14, 0.05).map((s) => s.p));
  } else if (look.handle === 'latch') {
    // A blacksmith's thumb latch.
    plaque(b.cast, [[-0.03, 0.05], [0, 0.085], [0.03, 0.05], [0.02, 0], [0.02, -0.14], [0.034, -0.18], [0, -0.215], [-0.034, -0.18], [-0.02, -0.14], [-0.02, 0]].map(([u, v]) => [x + u, y + v]), FRONT, 0.05, 0.004, m);
    bar(b.cast, [[x, y + 0.01, 0.047], [x, y - 0.01, 0.07], [x, y - 0.075, 0.077], [x, y - 0.14, 0.07], [x, y - 0.16, 0.047]], 0.008, { ...m, rub: 0.95 }, 9, 6);
    plaque(b.cast, oblong(x - 0.016, x + 0.016, y + 0.02, y + 0.045), 0.05, 0.076, 0.005, m);
    b.dark(oblong(x - 0.03, x + 0.03, y - 0.2, y + 0.08));
  }
}

// The glass door's leaf: a stout timber edge, planks at its foot, and all the rest glass between
// bronze bars that spread like a fan from its roundel.
function glazed(b, leaf, light, look, wood) {
  const { w, t } = b;
  const r = w / 2;
  const spring = t - r;
  const edge = oak('#4E3424');
  const joins = planking(wood, w, look.planks, () => 0.5, 3.3);
  for (const into of [b.cast, behind(b.cast)]) {
    moulding(into, doorway(w - 0.008, t - 0.004), [[-0.17, 0.02, 0.1], [-0.168, 0.042, 0.4], [-0.154, 0.053, 0.9], [0, 0.052, 0.5]], edge);
    plaque(into, oblong(-r + 0.01, r - 0.01, 0.44, 0.56), 0.02, 0.052, 0.008, edge);
    plaque(into, oblong(-0.045, 0.045, 0.55, spring - 0.12), 0.02, 0.05, 0.01, edge);
    for (const s of [-1, 1]) {
      plaque(into, oblong(s > 0 ? 0.14 : -r + 0.15, s > 0 ? r - 0.15 : -0.14, spring - 0.03, spring + 0.03), 0.02, 0.05, 0.008, edge);
      plaque(into, oblong(s > 0 ? 0.044 : -r + 0.15, s > 0 ? r - 0.15 : -0.044, 1.035, 1.05), 0.02, 0.036, 0.004, look.metal);
    }
    for (let k = 1; k < 8; k += 1) {
      if (k === 4) continue;
      const a = (k / 8) * Math.PI;
      const [u, v] = [Math.cos(a), Math.sin(a)];
      const strip = [[0.16, -0.006], [r - 0.16, -0.009], [r - 0.16, 0.009], [0.16, 0.006]].map(([d, s]) => [u * d - v * s, spring + v * d + u * s]);
      plaque(into, strip, 0.02, 0.037, 0.004, look.metal);
    }
    plaque(into, oblong(-0.009, 0.009, spring + 0.15, t - 0.16), 0.02, 0.037, 0.004, look.metal);
    moulding(into, circle(0, spring, 16, 0.47, 0.04, Math.PI - 0.04), [[-0.009, 0.022, 0.2], [-0.004, 0.039, 0.95], [0.004, 0.039, 0.95], [0.009, 0.022, 0.2]], look.metal);
  }
  for (const [x, y] of [[-0.6, 0.5], [-0.3, 0.5], [0.3, 0.5], [0.6, 0.5]]) rivet(b.cast, x, y, 0.0515, 0.012, look.metal);
  const etched = canvasTex(512, 512, (pen, W) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, W, W);
    gallifreyan(pen, W * 0.27, W * 0.6, W * 0.17, '#B0B0B0', 4);
    gallifreyan(pen, W * 0.73, W * 0.6, W * 0.17, '#B0B0B0', 7);
  });
  const shape = new THREE.Shape([[-r + 0.16, 0.54], ...doorway(w - 0.32, t - 0.16).slice(1, -1).map((s) => s.p), [r - 0.16, 0.54]].map((p) => new THREE.Vector2(...p)));
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.ShaderMaterial({
    uniforms: { ...light, etched: { value: etched } },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vAt; varying vec3 vEye; uniform sampler2D etched; uniform vec3 tint; uniform vec3 eyeAt; uniform vec3 eyeTint; uniform vec4 size;
      void main() {
        vec3 v = normalize(vEye - vAt);
        // Old glass, never quite flat.
        vec3 n = normalize(vec3(0.02 * sin(vAt.x * 17.0 + 3.0 * sin(vAt.y * 5.0)), 0.02 * sin(vAt.y * 13.0 + 2.0 * sin(vAt.x * 7.0)), v.z < 0.0 ? -1.0 : 1.0));
        float edge = 0.05 + 0.95 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
        vec3 seen = reflect(-v, n);
        vec2 hit = vAt.xy + seen.xy * (3.3 / max(abs(seen.z), 0.05));
        vec2 cell = fract(hit * vec2(0.72, 0.8) + vec2(0.31, 0.12)) - 0.5;
        vec3 back = tint * (0.35 + vec3(1.5, 1.2, 0.8) * exp(-dot(cell, cell) * 30.0) * 2.4 * smoothstep(-0.1, 0.3, hit.y) * smoothstep(3.3, 2.6, hit.y));
        float cut = texture2D(etched, vec2(vAt.x / 1.5 + 0.5, (vAt.y - 0.3) / 1.5)).r;
        float near = exp(-distance(vAt, eyeAt) / 0.3);
        float dust = 0.05 + 0.05 * exp(-(vAt.y - 0.54) / 0.1);
        gl_FragColor = vec4(mix(back, tint * 0.8 + eyeTint * near * 0.6, clamp((cut + dust) * 1.4, 0.0, 1.0)), clamp(edge + cut * 0.34 + dust + near * 0.12, 0.0, 0.95));
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  }));
  pane.position.z = 0.02;
  leaf.add(pane);
  return joins;
}

///////////////
// The doorway
///////////////

// The cast frame round a doorway: a lip that hides the leaf's edge, a hollow, a bead, and a band
// riveted to the wall, on two plinths, with a keystone at its crown; and a worn threshold.
export function framed(into, w, t, look, z = 0, own = true) {
  const path = doorway(w, t);
  const section = [[-0.014, 0, 0.4], [-0.012, 0.056, 0.85], [0.004, 0.064, 0.7], [0.042, 0.068, 0.02], [0.054, 0.104, 0.75], [0.07, 0.109, 1], [0.084, 0.103, 0.1], [0.134, 0.1015, 0.6]];
  moulding(into, path, section.map(([o, h, rub]) => [o, h + z, rub]), look);
  const r = w / 2 + 0.105;
  const spring = t - w / 2;
  for (const y of [0.3, 0.62, 0.94, 1.26, 1.58].filter((v) => v < spring - 0.05)) for (const s of [-1, 1]) rivet(into, s * r, y, 0.1022 + z, 0.0125, look, 6);
  const count = Math.round((r * Math.PI) / 0.24);
  for (let k = 0; k <= count; k += 1) { const a = (k / count) * Math.PI; if (Math.abs(a - Math.PI / 2) > 0.14) rivet(into, r * Math.cos(a), spring + r * Math.sin(a), 0.1022 + z, 0.0125, look, 6); }
  for (const s of [-1, 1]) {
    const [x0, x1] = [w / 2 - 0.012, w / 2 + 0.146].map((v) => v * s);
    plaque(into, oblong(Math.min(x0, x1), Math.max(x0, x1), 0, 0.17), z, 0.12 + z, 0.012, look);
    if (own) plaque(into, oblong(Math.min(x0, x1) - 0.004, Math.max(x0, x1) + 0.004, 0, 0.055), z, 0.134 + z, 0.01, look);
  }
  plaque(into, [[-0.045, t - 0.022], [0.045, t - 0.022], [0.066, t + 0.152], [-0.066, t + 0.152]], z, 0.13 + z, 0.012, look);
  if (own) turned(into, 0, t + 0.07, 10, [[0.032, 0.129 + z, 0.1], [0.026, 0.142 + z, 0.95], [0, 0.149 + z, 1]], look);
}

// The doorway's head as its room sees it: the corners over the arch filled in.
function lintelled(into, w, t, look) {
  const r = w / 2;
  const path = doorway(w - 0.024, t - 0.012).slice(1, -1).map((st) => st.p);
  const at = ([x, y]) => ({ p: [x, y, -0.002], n: [0, 0, -1], rub: 0.45 });
  for (const s of [-1, 1]) {
    const corner = at([s * (r + 0.01), t + 0.01]);
    const side = path.filter(([x]) => x * s >= -1e-6).sort((p, q) => p[1] - q[1]);
    into.tri(corner, at([s * (r + 0.01), side[0][1]]), at(side[0]), look);
    for (let i = 0; i < side.length - 1; i += 1) into.tri(corner, at(side[i]), at(side[i + 1]), look);
    into.tri(corner, at(side.at(-1)), at([0, t + 0.01]), look);
  }
}

// The threshold: bronze, dished and rubbed bright by nine hundred years of feet.
function threshold(into, w, look, deep = 0) {
  const n = 8;
  const x = (i) => -w / 2 - 0.012 + ((w + 0.024) * i) / n;
  const rub = (i) => 0.45 + 0.55 * Math.exp(-(((i / n - 0.5) / 0.26) ** 2));
  const rows = [[-0.1 - deep, 0.012, 1], [0.0, 0.019, 1], [0.13, 0.019, 1], [0.165, 0.006, 0.4]];
  for (let i = 0; i < n; i += 1) for (let k = 0; k < rows.length - 1; k += 1) {
    const at = (j, q) => ({ p: [x(j), rows[q][1], rows[q][0]], n: [0, 1, k === 2 ? 1.6 : 0.04], rub: rub(j) * (k === 2 ? 0.9 : 1) });
    into.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), look);
  }
}

// The bronze edges of a door's face where it is let into a corridor's side: up both corners, along its
// head, and on up the leaning wall to the ceiling.
function edged(into, { half, lintel, roof }, look) {
  for (const s of [-1, 1]) {
    const at = (a, y, z) => { const n = [Math.sin(a) * s, 0, Math.cos(a)]; return { p: [s * (half - 0.012) + 0.02 * n[0], y, z + 0.014 * n[2]], n, rub: 0.35 + 0.6 * Math.max(0, Math.cos(a - 0.8)) }; };
    for (let k = 0; k < 4; k += 1) {
      const [a, c] = [-0.5 + k * 0.55, -0.5 + (k + 1) * 0.55];
      into.quad(at(a, 0, 0.095), at(c, 0, 0.095), at(c, lintel, 0.095), at(a, lintel, 0.095), look);
    }
    const lean = [roof[1] - lintel, roof[0]];
    const l = Math.hypot(...lean);
    const n = [0, -lean[1] / l, lean[0] / l];
    const up = (x, y, z, m) => ({ p: [s * x, y + n[1] * m, FACED + z + n[2] * m], n: [n[0], n[1], n[2]], rub: 0.75 });
    into.quad(up(half - 0.035, lintel, 0, 0.012), up(half + 0.02, lintel, 0, 0.012), up(half + 0.02, roof[1], roof[0], 0.012), up(half - 0.035, roof[1], roof[0], 0.012), look);
  }
  const row = [[lintel - 0.05, 0.1, 0.1], [lintel - 0.042, 0.122, 0.95], [lintel - 0.012, 0.128, 0.6], [lintel + 0.012, 0.104, 0.3]];
  for (let k = 0; k < 3; k += 1) {
    const [p, q] = [row[k], row[k + 1]];
    const n = [0, -(q[1] - p[1]) + (k === 2 ? 0.02 : 0), q[0] - p[0]];
    const at = (x, m) => ({ p: [x, m[0], m[1]], n, rub: m[2] });
    into.quad(at(-half - 0.01, p), at(half + 0.01, p), at(half + 0.01, q), at(-half - 0.01, q), look);
  }
}

// The light a door's roundel throws on the floor before it, and, as the door opens, the light of its
// room let out over the threshold: added to the floor's own worn surface ('ground', its picture and
// how many metres that covers), so it falls on the scuffs that are there.
function fallen(light, w, own, inside, ground) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...light, own: { value: own }, inside: { value: inside }, floorMap: { value: ground?.map ?? null }, burn: { value: 1 } },
    defines: ground?.map ? { FLOORED: ground.per.toFixed(2) } : {},
    vertexShader: 'varying vec3 vAt; varying vec2 vPlace; void main() { vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xz; vAt = position; gl_Position = projectionMatrix * viewMatrix * world; }',
    fragmentShader: `varying vec3 vAt; varying vec2 vPlace; uniform vec3 own; uniform vec3 inside; uniform vec3 eyeAt; uniform vec4 size; uniform sampler2D floorMap; uniform float burn;
      void main() {
        vec3 ground = vec3(0.13, 0.115, 0.095);
        #ifdef FLOORED
          ground = texture2D(floorMap, vPlace / FLOORED).rgb * 1.2 + 0.012;
        #endif
        vec3 way = vAt - vec3(eyeAt.xy, 0.07);
        float far = length(way);
        // The glass sends it out forward and down; the middle of the pool lies a stride before the door.
        float out_ = max(way.z / far, 0.0);
        float pool = pow(out_, 0.8) * (-way.y / far) / (far * far) * exp(-way.x * way.x / 0.2) * 5.2;
        pool *= smoothstep(-0.05, 0.4, way.z) * smoothstep(1.7, 0.55, way.z) * smoothstep(1.0, 0.45, abs(way.x));
        // The room's comes low through the doorway, spreading, soft at its edges.
        float wide = size.x * 0.92 + 0.34 * max(vAt.z, 0.0);
        float spill = smoothstep(wide + 0.2, wide - 0.35, abs(vAt.x)) * pow(smoothstep(1.75, 0.0, vAt.z), 1.5) * 1.3;
        gl_FragColor = vec4(ground * (own * 3.3 * (1.0 - exp(-1.15 * pool)) * (1.0 - size.z) * burn + inside * spill * size.z), 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -3,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w + 1.7, 1.75).rotateX(-Math.PI / 2).translate(0, 0.016, FACED + 0.02 + 0.875), material);
  mesh.renderOrder = 3;
  return mesh;
}

// The frame alone, round a way through with leaves of its room's own or none, `deep` through the wall.
export function surround(parent, { w, t, base, tint, lamps, far, deep = 0.32 }) {
  const into = bench();
  framed(into, w, t, METAL.cast, 0, false);
  // Its reveal, lined with timber as far back as the leaves hang.
  moulding(into, doorway(w, t), [[-0.012, FACED - deep, 0.3], [-0.012, 0.004, 0.55]], oak('#5E4030'));
  const light = {
    size: { value: new THREE.Vector4(w / 2, t, 0, far) }, tint: { value: tint.clone() }, within: { value: tint.clone() },
    lampAt: { value: [0, 1].map((k) => new THREE.Vector3(...(lamps[k] ?? [0, 2.7, 2.2]))) }, lampOn: { value: [1, lamps[1] ? 0.7 : 0] },
    eyeAt: { value: new THREE.Vector3(0, 1.6, 0.13) }, eyeTint: { value: new THREE.Color(0) }, lockAt: { value: new THREE.Vector3() }, lockTint: { value: new THREE.Color(0) }, beat,
  };
  const mesh = into.done(parent, lit(light, 'cast', null, true));
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(base);
  return mesh;
}

// The corridors' clock, swell and bell, for every door at once.
const beat = { value: new THREE.Vector3(0, 0.2, 0) };
export function pulse(t, surge, alarm) {
  beat.value.set(t, surge, alarm);
}

// Hang a door in 'parent'. 'base' stands its coordinates in the ship; 'tint' is the corridor's light
// there and 'lamps' the lamps that hang nearest, in the door's coordinates; 'far' how far it is from
// the console; 'side' the measures of the face it is let into, if it stands in a corridor's side;
// 'ground' the floor's picture. Returns what moves: the leaf, and what tend() needs.
export function hang(parent, { id, name, w, t, base, tint, lamps, far, side = null, ground = null }) {
  const look = LOOKS[id];
  const seed = Object.keys(LOOKS).indexOf(id) * 7.3 + 1.7;
  const glassy = id === 'glass';
  const r = glassy ? 0.125 : 0.185;
  const eye = glassy ? t - w / 2 : 1.6;
  const glow = new THREE.Color(look.glow);
  const spots = [0, 1].map((k) => new THREE.Vector3(...(lamps[k] ?? [0, 2.7, 2.2])));
  const lock = glassy ? [w / 2 - 0.086, 1.05] : [w / 2 - 0.108, 0.985];
  const light = {
    size: { value: new THREE.Vector4(w / 2, t, 0, far) },
    tint: { value: tint.clone() },
    within: { value: new THREE.Color(look.within).multiplyScalar(0.8) },
    lampAt: { value: spots },
    lampOn: { value: [lamps[0] ? 1 : 0.6, lamps[1] ? 0.7 : 0] },
    eyeAt: { value: new THREE.Vector3(0, eye, 0.13) },
    eyeTint: { value: glow.clone() },
    lockAt: { value: new THREE.Vector3(lock[0], lock[1], 0.1) },
    lockTint: { value: new THREE.Color() },
    beat,
  };
  const still = new THREE.Group();
  const leaf = new THREE.Group();
  for (const group of [still, leaf]) {
    group.matrixAutoUpdate = false;
    group.matrix.copy(base);
    parent.add(group);
  }
  leaf.userData.base = base;

  const frame = bench();
  framed(frame, w, t, look.frame);
  threshold(frame, w, look.wooden ? look.frame : { ...METAL.cast, rough: 0.4 });
  lintelled(frame, w, t, look.frame);
  if (side) edged(frame, side, look.frame);
  frame.done(still, lit(light, 'cast', null, true));
  const pool = fallen(light, w, glow, new THREE.Color(look.within), ground);
  still.add(pool);

  const [wood, cast] = [bench(), bench()];
  const darks = [];
  const movers = [];
  const b = {
    w, t, eye, r, lock, cast,
    dark: (points, deep = 0.55) => darks.push([points, deep]),
    signs: painted(),
    turning(x, y, rate) {
      const own = bench();
      movers.push({ own, x, y, rate, carried: new THREE.Matrix4() });
      return own;
    },
  };
  let joins;
  if (glassy) joins = glazed(b, leaf, light, look, wood);
  else {
    const R = w / 2 - 0.004;
    const top = (x) => t - w / 2 + Math.sqrt(Math.max(0, R * R - x * x));
    joins = planking(wood, w, look.planks, top, seed);
    // The leaf's own edge, seen when it stands open.
    const path = doorway(2 * R, t - 0.004);
    const worn = [0.8, 0.8, 0.8];
    for (let i = 0; i < path.length - 1; i += 1) {
      const at = (st, z) => ({ p: [st.p[0], Math.max(st.p[1], 0.016), z], n: [st.out[0], st.out[1], 0], ink: worn, rub: 0.3 });
      wood.quad(at(path[i], 0), at(path[i + 1], 0), at(path[i + 1], FRONT - 0.002), at(path[i], FRONT - 0.002), {});
    }
    // Its back: ledged and braced.
    const back = behind(cast);
    const plank = oak('#5A3C26');
    for (const y of [0.2, 1.1]) {
      plaque(back, oblong(-R + 0.02, R - 0.02, y, y + 0.15), FRONT, 0.053, 0.006, plank);
      for (const x of [-0.36, 0.36]) rivet(back, x * w / 1.1, y + 0.075, 0.0528, 0.01, look.wooden ? plank : METAL.iron, 6);
    }
    plaque(back, [[-R + 0.04, 0.35], [-R + 0.2, 0.35], [R - 0.04, 1.1], [R - 0.2, 1.1]], FRONT, 0.0515, 0.006, plank);
    for (const band of look.bands) banded(b, band, look.metal, seed);
    if (name) named(b, id, name, look);
    look.sign?.(b);
  }
  const lens = roundelOf(b, leaf, light, look);
  const dial = lockOf(b, leaf, light, look);
  handleOf(b, look);
  wood.done(leaf, lit(light, 'wood', timberTex(look, w, t, joins, darks, seed)));
  cast.done(leaf, lit(light, 'cast'));
  b.signs.done(leaf, light);
  for (const m of movers) {
    const mesh = m.own.done(leaf, lit(light, 'cast', null, false, m.carried));
    mesh.matrixAutoUpdate = false;
    m.mesh = mesh;
  }
  return { leaf, light, lens, dial, movers, pool, look, glow, wake: 0, turn: 0, was: null, sonicAt: -99, refusedAt: -99, open: 0 };
}

// How far a door stands open, for its light; 'why' 'sonic' when the sonic has just thrown its lock, or
// 'refused' when it was tried and did not give.
export function stirred(door, open, t, why = null) {
  door.open = open;
  door.light.size.value.z = open;
  if (why === 'sonic') door.sonicAt = t;
  if (why === 'refused') door.refusedAt = t;
}

// Keep a door's small lights and turning parts going: 'near' how far off the feet are, 'tool' whether
// the sonic is in the hand. The lock wakes to the sonic from a few steps off, turning and blue; thrown,
// it spins and floods the timber round it; tried without, it blinks amber and stays as it was.
const [AMBER, BLUE, DENIED] = ['#FFA040', '#5AB0FF', '#FF3A10'].map((c) => new THREE.Color(c));
const LAMP = new THREE.Color();
export function tend(door, t, near, tool) {
  const dt = Math.min(0.1, Math.max(0, t - (door.was ?? t)));
  door.was = t;
  if (near > 14) return;
  for (const m of door.movers) {
    const a = t * m.rate;
    m.carried.makeTranslation(m.x, m.y, 0).multiply(new THREE.Matrix4().makeRotationZ(a)).multiply(new THREE.Matrix4().makeTranslation(-m.x, -m.y, 0));
    m.mesh.matrix.copy(m.carried);
    m.mesh.matrixWorldNeedsUpdate = true;
  }
  if (door.look.glass === 'writing' || door.look.glass === 'orbits') door.lens.uniforms.spin.value = t * 0.12;
  const thrown = Math.exp(-Math.max(0, t - door.sonicAt) / 0.8);
  // Its lamp never burns quite evenly, and dips as the lock is thrown.
  const burn = 0.97 + 0.03 * Math.sin(t * 2.1 + door.light.size.value.w) + 0.02 * Math.sin(t * 7.3) - 0.35 * thrown * (0.5 + 0.5 * Math.sin(t * 46));
  door.lens.uniforms.burn.value = burn;
  door.pool.material.uniforms.burn.value = burn;
  door.light.eyeTint.value.copy(door.glow).multiplyScalar(burn);
  if (!door.dial) return;
  door.wake += ((tool && near < 3.6 && !door.look.wooden ? 1 : 0) - door.wake) * Math.min(1, dt * 5);
  const refused = Math.max(0, 1 - (t - door.refusedAt) / 0.7);
  door.turn += dt * (0.12 + 2.6 * door.wake + 22 * thrown);
  door.dial.uniforms.turn.value = door.turn;
  const awake = Math.max(door.wake, door.open * 0.6);
  LAMP.copy(AMBER).multiplyScalar(0.55).lerp(BLUE, awake).multiplyScalar(1 + door.wake * (0.35 + 0.35 * Math.sin(t * 5)));
  LAMP.lerp(DENIED, refused > 0 ? (Math.sin(refused * 22) > 0 ? 0.9 : 0.2) : 0);
  LAMP.lerp(BLUE, Math.min(1, thrown * 2)).multiplyScalar(1 + 2.4 * thrown * (0.8 + 0.2 * Math.sin(t * 60)));
  door.dial.uniforms.lamp.value.copy(LAMP);
  door.light.lockTint.value.copy(LAMP).multiplyScalar(0.25 + 0.75 * door.wake + 3.2 * thrown + 0.8 * refused);
}
