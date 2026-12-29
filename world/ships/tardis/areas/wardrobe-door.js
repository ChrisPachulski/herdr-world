// The wardrobe's doors, hung by a tailor: across the pair of them one great coat on a gilt hanger, its front the
// crack they part at, in bottle green with claret facings and gold stitches; a needle on each to pull it by, its
// thread run off into the cloth; shears on one, reels on the other, and a tape measure along the foot of both. In
// the room they stand between columns of cotton reels, under an arch set with buttons no two alike. Seen from the
// corridor the coat is the same.
import { THREE, std, canvasTex } from '../../../../storyboard/rig.js';
import { LOW } from './glowing.js';
import { TAU, hash, sheet, block, bar, crew, turned, skinned, drawWalnut } from '../props/bedroom-kit.js';
import { strips, ringOf, border, plain, coralled } from './zero-walls.js';
import { archLine } from './doorlining.js';
import { standing } from './corridors.js';
import { LEVEL, WARDROBE, ARCH } from '../plan.js';

const [CX, CZ] = WARDROBE.at;
const R = WARDROBE.r;
const W = WARDROBE.door / 2;                         // each leaf's width
const T = ARCH.tall;
const SPRING = T - W;
const X = CX + R - 0.27;                             // the board the doors are let into
const HALF = 1.93;                                   // half that board: past the edge of the hole in the round wall, so nothing shows round it
const HEAD = T + 0.2;
const DOOR = Math.PI / 2;
const at = (a, r, y) => [CX + r * Math.sin(a), y, CZ + r * Math.cos(a)];
const few = (low, fine) => (LOW ? low : fine);

///////////////
// What it is made of
///////////////

// Herringbone, its ribs a shade apart.
function drawCloth(pen, w, h, what) {
  const tall = what === 'height';
  pen.fillStyle = tall ? '#707070' : '#1E4034';
  pen.fillRect(0, 0, w, h);
  const n = 8, step = w / n;
  pen.lineWidth = w / 110;
  for (let k = 0; k < n; k += 1) for (let j = -n; j < n * 6; j += 1) {
    const y = (j * h) / (n * 5), up = k % 2 ? 1 : -1;
    pen.strokeStyle = tall ? (j % 2 ? '#B8B8B8' : '#404040') : j % 2 ? 'rgba(92,132,104,0.75)' : 'rgba(12,30,24,0.7)';
    pen.beginPath(); pen.moveTo(k * step, y); pen.lineTo((k + 1) * step, y + up * step * 0.8); pen.stroke();
  }
  if (!tall) for (let k = 0; k < 160; k += 1) { pen.fillStyle = ['rgba(196,150,70,0.5)', 'rgba(140,40,40,0.5)', 'rgba(200,200,170,0.35)'][k % 3]; pen.fillRect(hash(k * 1.7) * w, hash(k * 2.9) * h, w / 160, w / 70); }
}
// A tape measure in two lengths, one to a leaf: inches along the top, their halves and quarters ticked.
const INCH = 0.0254, TAPE = [1.28, 0.066];
function drawTape(pen, w, h) {
  for (const row of [0, 1]) {
    const y = (row * h) / 2, t = h / 2;
    pen.fillStyle = '#D8C084'; pen.fillRect(0, y, w, t);
    pen.fillStyle = '#2A1A10';
    const px = w / TAPE[0];
    pen.font = '700 ' + Math.round(t * 0.5) + 'px Georgia, serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    for (let k = 0; k * INCH * 0.25 < TAPE[0]; k += 1) { const x = k * INCH * 0.25 * px; const long = k % 4 ? (k % 2 ? 0.14 : 0.22) : 0.34; pen.fillRect(x, y, t * 0.025, t * long); if (k % 4 === 0 && k) { pen.fillStyle = (k / 4 + row * 50) % 12 ? '#2A1A10' : '#8A1C14'; pen.fillText(String(k / 4 + row * 50), x, y + t * 0.64); pen.fillStyle = '#2A1A10'; } }
    for (let k = 0; k < 24; k += 1) { pen.fillStyle = 'rgba(96,60,24,0.12)'; pen.beginPath(); pen.ellipse(hash(k * 3 + row) * w, y + hash(k * 5) * t, t * 0.4 * hash(k), t * 0.2, 0, 0, TAU); pen.fill(); }
    pen.strokeStyle = 'rgba(90,56,20,0.8)'; pen.lineWidth = t * 0.03; pen.strokeRect(0, y + t * 0.03, w, t * 0.94);
  }
}
export function tailored() {
  const metal = LOW ? 0.25 : 0.75;
  const wood = skinned(512, 512, drawWalnut, { rough: 0.38, strength: 1.2, gloss: true, tile: 0.7, bump: 0.5, color: '#DCB48E' });
  const dark = wood.clone(); dark.color.set('#6E4A36');
  const tape = std('#FFFFFF', { rough: 0.6, flat: false }); tape.map = canvasTex(few(1536, 3072), few(128, 256), drawTape); tape.map.anisotropy = 8;
  return {
    wood, dark, tape,
    cloth: skinned(256, 256, drawCloth, { rough: 0.95, strength: 1.6, tile: 0.16 }),
    velvet: std('#52101C', { rough: 0.85, flat: false }),
    linen: std('#CDBE9E', { rough: 0.85, flat: false }),
    gilt: std('#C8923E', { rough: 0.36, metal, flat: false }),
    plate: std('#7A5628', { rough: 0.52, metal, flat: false }),
    steel: std('#85888A', { rough: 0.3, metal, flat: false }),
    thread: Object.assign(std('#FFFFFF', { rough: 0.7, flat: false }), { vertexColors: true }),
  };
}
// The light either side of them, worked out in what they are made of, for no lamp of the room's comes near: in the
// corridor its ceiling lamp and the roundels by the door, in the room the lanterns on the two piers. "tint" reddens it.
// The side of the leaves the corridor sees is lit in the corridor's own pale grey-green, and what they are made of is
// toned toward it, so shut they stand in its wall as old wood does; swung into the room they warm in its light.
export const tint = { value: new THREE.Color(1, 1, 1) };
export function lanternLit(materials) {
  const v = (p) => 'vec3(' + p.map((n) => n.toFixed(3)).join(', ') + ')';
  const hallward = `float hallward = smoothstep(${(X - 0.052).toFixed(3)}, ${(X - 0.037).toFixed(3)}, vLantern.x) * step(length(vec2(vLantern.z - ${CZ.toFixed(3)}, max(0.0, vLantern.y - ${(LEVEL + SPRING).toFixed(3)}))), ${(W + 0.001).toFixed(3)});`;
  const lamps = [[[CX + R + 1.75, LEVEL + 2.85, CZ], 5.0], ...[-1, 1].map((k) => [[CX + R + 0.95, LEVEL + 1.3, CZ + k * 1.5], 0.7]), ...[-1, 1].map((k) => [at(DOOR + (k * Math.PI) / 8, R - 1.5, LEVEL + 2.5), 3.4])];
  for (const material of materials) {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey;
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      shader.uniforms.lanternTint = tint;
      shader.vertexShader = shader.vertexShader.replace('#include <common>', (c) => c + '\nvarying vec3 vLantern;').replace('#include <project_vertex>', (c) => c + '\nvLantern = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', (c) => c + '\nvarying vec3 vLantern;\nuniform vec3 lanternTint;')
        .replace('#include <color_fragment>', (c) => c + '\n' + hallward + '\ndiffuseColor.rgb = mix(diffuseColor.rgb, 0.62 * mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15)) * vec3(0.84, 1.04, 0.86), 0.5), hallward);')
        .replace('#include <aomap_fragment>', (c) => c + '\n{ vec3 eye = normalize(cameraPosition - vLantern);\nvec3 way = inverseTransformDirection(normal, viewMatrix);\nfloat keen = exp2(2.0 + 7.0 * (1.0 - material.roughness));\nvec3 hue = mix(vec3(1.0, 0.72, 0.44), vec3(0.60, 0.70, 0.58), hallward);\nvec3 lit = mix(vec3(0.34, 0.24, 0.15), vec3(0.17, 0.20, 0.16), hallward) * (0.55 + 0.45 * way.y); vec3 shone = vec3(0.0); vec3 to; float d2; float on; float fall;\n' +
          lamps.map(([p, strong]) => 'to = ' + v(p) + ' - vLantern; d2 = dot(to, to); to /= sqrt(d2); on = max(0.0, dot(way, to)); fall = ' + strong.toFixed(2) + ' / (0.6 + d2);\nlit += hue * fall * on; shone += hue * fall * pow(max(0.0, dot(way, normalize(to + eye))), keen) * step(0.001, on);\n').join('') +
          'reflectedLight.indirectDiffuse += lit * lanternTint * material.diffuseColor;\nreflectedLight.indirectSpecular += shone * lanternTint * material.specularColor * 1.15 * (1.0 - 0.7 * material.roughness); }');
    };
    material.customProgramCacheKey = () => key.call(material) + '-lantern';
  }
}
// The room's piers are cast like the ship's coral and wear its skin, gold as they were: pits and pores to their own
// size however the pier flares, and a little light of their own that keeps out of the hollows.
export function coralSkin(material) {
  coralled(material);
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => { was.call(material, shader, renderer); shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', (c) => c + '\ntotalEmissiveRadiance *= diffuseColor.rgb;'); };
  material.customProgramCacheKey = () => key.call(material) + '-gold';
}

///////////////
// Shapes
///////////////

// Half of the round-headed opening, on the side "h": in from the arch by "o", from the middle by "m", from the floor by "b".
function halfArch(h, o, m, b) {
  const r = W - o, n = few(8, 24), end = Math.acos(Math.min(1, m / r));
  return side(h, [[m, b], [r, b], ...Array.from({ length: n + 1 }, (_, k) => { const a = (end * k) / n; return [Math.cos(a) * r, SPRING + Math.sin(a) * r]; })]);
}
const side = (h, points) => { const list = points.map(([x, y]) => new THREE.Vector2(x * h, y)); return THREE.ShapeUtils.isClockWise(list) ? list.reverse() : list; };
const cut = (outer, inner, depth, bevel) => {
  const shape = new THREE.Shape(outer);
  if (inner) shape.holes.push(new THREE.Path(inner));
  return grained(new THREE.ExtrudeGeometry(shape, { depth: depth - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: few(1, 3), curveSegments: 1 }));
};
// What is cut from a board shows its grain running up its edges as up its face.
function grained(geometry) {
  const { position: p, normal: n, uv } = geometry.attributes;
  for (let i = 0; i < p.count; i += 1) if (Math.abs(n.getZ(i)) < 0.5) uv.setXY(i, p.getZ(i) + p.getX(i), p.getY(i));
  return geometry;
}
// A line drawn through runs of points: smooth along each, a corner where one ends and the next starts.
const drawn = (runs) => runs.flatMap((run, i) => { const pts = run.length < 3 ? run : new THREE.CatmullRomCurve3(run.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints((run.length - 1) * few(2, 6)).map((p) => [p.x, p.y]); return i ? pts.slice(1) : pts; });

// The coat's half, x out from the crack, y up from the floor: each part between two edges, each edge from its foot up.
const edge = (points) => { const line = drawn([points]); return (y) => { let i = 1; while (i < line.length - 1 && line[i][1] < y) i += 1; const [a, b] = [line[i - 1], line[i]]; return a[0] + (b[0] - a[0]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1] || 1))); }; };
const bell = (y, at, wide) => Math.exp(-(((y - at) / wide) ** 2));
const puff = (q, y, y0, y1, thick) => thick * Math.sqrt(Math.max(0, 1 - Math.abs(2 * q - 1) ** 5)) * Math.sqrt(Math.min(1, Math.max(0, (y1 - y) / 0.05))) * Math.sqrt(Math.min(1, Math.max(0, (y - y0) / 0.02)));
const BODY = {
  y0: 0.42, y1: 2.42,
  inner: edge([[0.035, 0.42], [0.035, 1.0], [0.035, 1.66], [0.06, 2.1], [0.115, 2.42]]),
  outer: edge([[0.7, 0.42], [0.6, 0.95], [0.51, 1.4], [0.525, 1.58], [0.6, 1.85], [0.645, 2.04], [0.69, 2.18], [0.6, 2.285], [0.36, 2.385], [0.116, 2.42]]),
  hem: (q) => -0.035 * Math.sin(q * Math.PI) + 0.04 * q * q,
  // Full in the chest, drawn in at the waist, and falling from there in folds that deepen to the hem.
  deep(q, y) {
    const skirt = Math.min(1, Math.max(0, (1.42 - y) / 0.9)) ** 1.3;
    const rest = Math.sin(q * Math.PI) ** 0.5 || 0;
    return puff(q, y, this.y0, this.y1, 0.015) + rest * (0.011 * bell(y, 1.95, 0.26) + skirt * 0.0085 * (1 + Math.cos(q * 15.5 + 0.9 + 0.5 * y)) + 0.0028 * bell(y, 1.42, 0.17) * (1 + Math.sin(58 * (y - 1.42) + 5 * q)));
  },
};
const SLEEVE = {
  y0: 1.12, y1: 2.285,
  inner: edge([[0.805, 1.12], [0.76, 1.5], [0.665, 1.88], [0.6, 2.06], [0.619, 2.285]]),
  outer: edge([[0.985, 1.12], [0.93, 1.6], [0.85, 2.02], [0.76, 2.2], [0.62, 2.285]]),
  hem: () => 0,
  // Round, and creased where the elbow bends.
  deep(q, y) { return puff(q, y, this.y0, this.y1, 0.023) + (Math.sin(q * Math.PI) || 0) * 0.0032 * (bell(y, 1.66, 0.15) + 0.6 * bell(y, 2.08, 0.1)) * Math.sin(62 * y + 7 * q); },
};
// How far the cloth stands off at a place on it.
const lies = (part, x, y) => { const [a, b] = [part.inner(y), part.outer(y)]; return part.deep(Math.min(1, Math.max(0, (x - a) / (b - a || 1))), y); };
function sewn(h, part, cols, rows) {
  const place = (u, v) => { const q = h > 0 ? u : 1 - u; const y = part.y0 + (part.y1 - part.y0) * v; const [a, b] = [part.inner(y), part.outer(y)]; return [(a + (b - a) * q) * h, y + part.hem(q) * Math.max(0, 1 - v * 3), part.deep(q, y)]; };
  // Its shade is worked out as if the folds were deeper than they are: the lamps stand square before it and would flatten them.
  const KEEN = LOW ? 1 : 2.4;
  const geometry = sheet(cols, rows, (u, v) => { const [x, y, z] = place(u, v); return [x, y, z * KEEN]; }, (u, v) => { const [x, y] = place(u, v); return [x, y]; });
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) p.setZ(i, p.getZ(i) / KEEN);
  return geometry;
}
const outline = (part, foot, head, d, n = 40) => { const up = Array.from({ length: n + 1 }, (_, i) => { const y = foot + ((head - foot) * i) / n; return [part.outer(y) - d, y]; }); return up; };
const LAPEL = drawn([[[0.05, 1.66], [0.2, 1.8], [0.335, 2.06]], [[0.335, 2.06], [0.245, 2.115]], [[0.245, 2.115], [0.31, 2.2]], [[0.31, 2.2], [0.235, 2.33], [0.13, 2.45]], [[0.13, 2.45], [0.08, 2.2], [0.05, 1.66]]]).slice(0, -1);

///////////////
// A leaf
///////////////

const FLAT = 0.025;
const BUTTONS = ['#D8C8A0', '#7A3A20', '#C8923E', '#2A2A34', '#8A1C24', '#B8C4B8', '#4A6A5A'];
// A button r in radius: a raised rim, a sunk middle, two or four holes, and the thread through them.
function button(put, m, x, y, z, r, k, color = BUTTONS[k % BUTTONS.length]) {
  const c = new THREE.Color(color), holes = k % 3 ? 4 : 2, n = few(10, r > 0.05 ? 36 : 16);
  put(m.thread, ringOf([[0, 0.42 * r], [0.52 * r, 0.42 * r], [0.66 * r, 0.6 * r], [0.84 * r, 0.62 * r], [0.97 * r, 0.42 * r], [r, 0]], n), x, y, z, c);
  for (let i = 0; i < holes; i += 1) { const a = (i / holes) * TAU + k; put(m.dark, ringOf([[0, 0.44 * r], [0.11 * r, 0.43 * r]], 7), x + Math.cos(a) * r * 0.26, y + Math.sin(a) * r * 0.26, z); }
  put(m.gilt, new THREE.BoxGeometry(r * 0.56, r * 0.09, r * 0.08), x, y, z + 0.47 * r, null, k + (holes === 4 ? Math.PI / 4 : 0));
}
const stitched = (put, m, h, line, z, closed = true) => {
  const lie = typeof z === 'function' ? z : () => z;
  let left = 0;
  const all = closed ? [...line, line[0]] : line;
  for (let i = 1; i < all.length; i += 1) {
    const [a, b] = [all[i - 1], all[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), turn = Math.atan2(b[1] - a[1], (b[0] - a[0]) * h);
    for (; left < long; left += few(0.12, 0.052)) { const q = left / long; const [x, y] = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; put(m.gilt, new THREE.BoxGeometry(0.026, 0.004, 0.005), x * h, y, lie(x, y), null, turn); }
    left -= long;
  }
};
// The same outline drawn in by d, for a line of stitches inside its edge.
const inset = (points, d) => {
  const way = Math.sign(points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0)) * d;
  return points.map((p, i) => { const [a, b] = [points[(i + points.length - 1) % points.length], points[(i + 1) % points.length]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - ((b[1] - a[1]) / l) * way, p[1] + ((b[0] - a[0]) / l) * way]; });
};

// One face of one leaf as whoever stands before it sees it, "h" which side of the crack it is.
function face(put, m, h) {
  const own = (list) => side(h, list);
  const px = (x) => x * h;
  put(m.dark, new THREE.ShapeGeometry(new THREE.Shape(halfArch(h, 0.1, 0.05, 0.3)), 1), 0, 0, FLAT + 0.002);
  put(m.wood, cut(halfArch(h, 0.012, 0.012, 0.014), halfArch(h, 0.13, 0.03, 0.4), 0.022, 0.006), 0, 0, FLAT);
  put(m.gilt, cut(halfArch(h, 0.128, 0.014, 0.396), halfArch(h, 0.15, 0.03, 0.416), 0.028, 0.008), 0, 0, FLAT);
  // The foot: a brass plate against shoes, and the tape measure pinned over it.
  put(m.plate, block(1.3, 0.15, 0.006, 0.002), px(0.72), 0.115, FLAT + 0.024);
  for (const edge of border(1.24, 0.09, [[-0.006, 0.027], [-0.004, 0.03], [0.001, 0.03], [0.003, 0.027]])) put(m.gilt, edge, px(0.72), 0.115, FLAT);
  for (const x of [0.12, 0.5, 0.94, 1.32]) for (const y of [0.06, 0.17]) put(m.gilt, new THREE.SphereGeometry(0.007, 8, 5), px(x), y, FLAT + 0.027);
  const tape = new THREE.PlaneGeometry(...TAPE);
  for (let i = 0, uv = tape.attributes.uv; i < uv.count; i += 1) uv.setY(i, (uv.getY(i) + (h < 0 ? 1 : 0)) / 2);
  put(m.tape, tape, px(0.72), 0.28, FLAT + 0.0245);
  for (const x of [0.09, 1.35]) put(m.gilt, block(0.022, 0.082, 0.01, 0.003), px(x), 0.28, FLAT + 0.026);
  // The hanger, over the coat's shoulders: gilt, its hook on one leaf only.
  const z = FLAT + 0.003;
  put(m.gilt, bar([[px(0.02), 2.545, z + 0.012], [px(0.2), 2.52, z + 0.014], [px(0.44), 2.435, z + 0.014], [px(0.66), 2.325, z + 0.012], [px(0.735), 2.25, z + 0.006]], (t) => 0.024 - 0.008 * t, few(8, 20), few(6, 10)));
  if (h > 0) put(m.gilt, bar([[0.03, 2.54, z + 0.014], [0.03, 2.62, z + 0.014], [0.05, 2.675, z + 0.014], [0.115, 2.72, z + 0.014], [0.14, 2.79, z + 0.014], [0.1, 2.855, z + 0.014], [0.034, 2.862, z + 0.014]], 0.0095, few(14, 34), few(5, 8)));
  // The shirt and the bow tie, a wing of it to a leaf; then the coat.
  put(m.linen, cut(own([[0.034, 1.62], [0.09, 1.95], [0.17, 2.3], [0.13, 2.455], [0.034, 2.44]]), null, 0.008, 0.004), 0, 0, z);
  for (const y of [1.78, 1.94, 2.1]) button(put, m, px(0.05), y, z + 0.007, 0.008, 1, '#F0E8D8');
  put(m.velvet, sheet(few(4, 12), few(3, 10), (u, v) => { const q = h > 0 ? u : 1 - u; const wide = 0.017 + 0.036 * Math.sin(Math.min(1, q * 1.25) * Math.PI * 0.5) ** 1.6; return [(0.034 + 0.125 * q) * h, 2.345 + (v * 2 - 1) * wide, 0.03 * Math.sqrt(Math.max(0, 1 - (v * 2 - 1) ** 4)) * Math.sqrt(Math.max(0, 1 - q ** 6)) * (1 - 0.35 * Math.exp(-(((v - 0.5) / 0.12) ** 2)) * (1 - q))]; }), 0, 0, z + 0.008);
  const cloth = z + 0.003;
  const body = (x, y) => cloth + lies(BODY, x, y);
  const arm = (x, y) => z + lies(SLEEVE, x, y);
  put(m.cloth, sewn(h, SLEEVE, few(6, 16), few(14, 52)), 0, 0, z);
  put(m.cloth, sewn(h, BODY, few(10, 32), few(18, 60)), 0, 0, cloth);
  stitched(put, m, h, outline(BODY, 0.5, 2.14, 0.024), body, false);
  stitched(put, m, h, outline(SLEEVE, 1.27, 2.1, 0.03), arm, false);
  // Its lapels turn back over it, their edge rolled.
  put(m.velvet, cut(own(LAPEL), null, 0.03, 0.007), 0, 0, z + 0.014);
  stitched(put, m, h, inset(LAPEL, 0.016), z + 0.0445);
  put(m.velvet, cut(own([[0.792, 1.2], [0.8, 1.115], [0.895, 1.095], [0.995, 1.135], [0.982, 1.225], [0.885, 1.185]]), null, 0.029, 0.006), 0, 0, z);
  for (const k of [0, 1, 2]) button(put, m, px(0.918 - k * 0.006), 1.27 + k * 0.05, arm(0.918 - k * 0.006, 1.27 + k * 0.05), 0.015, 1, '#C8923E');
  // Its pocket, and in the breast of one side a handkerchief.
  const flap = body(0.39, 1.06);
  put(m.cloth, cut(own([[0.27, 1.12], [0.5, 1.1], [0.515, 1.01], [0.49, 0.99], [0.29, 1.01], [0.265, 1.03]]), null, flap - z + 0.006, 0.006), 0, 0, z);
  stitched(put, m, h, [[0.285, 1.028], [0.5, 1.008]], flap + 0.0065, false);
  if (h > 0) {
    const breast = body(0.46, 1.8);
    for (const [k, list] of [[0, [[0.4, 1.8], [0.44, 1.93], [0.49, 1.8]]], [1, [[0.44, 1.8], [0.505, 1.9], [0.535, 1.805]]]]) put(m.linen, cut(own(list), null, breast - z - 0.004 + k * 0.004, 0.003), 0, 0, z + 0.004);
    put(m.cloth, cut(own([[0.385, 1.765], [0.55, 1.785], [0.55, 1.815], [0.385, 1.8]]), null, breast - z + 0.006, 0.004), 0, 0, z);
  }
  for (const [k, y] of [1.5, 1.2, 0.9, 0.6].entries()) {
    if (h > 0) button(put, m, 0.082, y, body(0.082, y) - 0.002, 0.026, k * 2 + 1, '#C8923E');
    else put(m.velvet, block(0.052, 0.012, 0.006, 0.002), px(0.085), y, body(0.085, y));
  }
  // The needle one pulls it by, on two posts, and its thread run off through the pocket.
  const [nx, nz] = [px(0.175), FLAT + 0.054];
  put(m.steel, bar([[nx, 0.7, nz], [nx, 0.95, nz], [nx, 1.3, nz], [nx, 1.52, nz]], (t) => 0.0035 + 0.007 * Math.min(1, t * 1.8), few(8, 22), few(6, 12)));
  put(m.steel, new THREE.TorusGeometry(0.0125, 0.005, few(5, 8), few(10, 22)).scale(1, 2.4, 1), nx, 1.545, nz);
  for (const y of [0.92, 1.42]) put(m.gilt, turned([[0.022, 0], [0.02, 0.012], [0.009, 0.02], [0.009, 0.036]], few(8, 16)).rotateX(Math.PI / 2), nx, y, z + 0.016);
  const thread = [[0.21, 1.61], [0.27, 1.62], [0.34, 1.55], [0.37, 1.42], [0.31, 1.32], [0.35, 1.2], [0.38, 1.12]];
  put(m.gilt, bar([[nx, 1.56, nz], ...thread.map(([x, y]) => [px(x), y, body(x, y) + 0.004])], 0.0028, few(16, 48), 5));
  // Beside the coat: shears on the one, reels of thread on pegs on the other.
  if (h > 0) {
    const blade = [[-0.012, 0], [0.016, 0.02], [0.022, 0.2], [0.012, 0.36], [0, 0.4], [-0.014, 0.2]];
    for (const [k, turn] of [[1, 0.13], [-1, -0.13]]) {
      put(m.steel, cut(side(k, blade), null, 0.008, 0.003), 1.16, 1.42, z + (k > 0 ? 0 : 0.008), null, Math.PI + turn);
      put(m.gilt, bar([[0, 0, 0], [k * 0.02, 0.08, 0], [k * 0.05, 0.15, 0]], 0.011, 8, 7), 1.16, 1.42, z + 0.01, null, turn * 0.5);
      put(m.gilt, new THREE.TorusGeometry(0.05, 0.0105, few(5, 9), few(14, 30)).scale(0.8, 1.25, 1), 1.16 + k * 0.066, 1.63, z + 0.012, null, -k * 0.2);
    }
    button(put, m, 1.16, 1.42, z + 0.014, 0.017, 0, '#C8923E');
  } else for (const [k, y] of [1.62, 1.36, 1.1].entries()) reel(put, m, px(1.16), y, z, 0.052, 0.15, ['#6E1A20', '#A87E30', '#2A4A62'][k], true);
}
// A reel of thread, r in radius and "tall", standing up at (x, y, z), or lying half in what it is on.
function reel(put, m, x, y, z, r, tall, color, half = false) {
  const n = few(10, half ? 14 : 20), f = half ? 0.55 : 1;
  const flat = (g) => (half ? g.scale(1, 1, f) : g);
  for (const s of [0, 1]) put(m.wood, flat(turned([[0.001, 0], [r * 0.97, 0], [r, tall * 0.03], [r, tall * 0.1], [r * 0.9, tall * 0.15], [r * 0.66, tall * 0.18]].map(([a, b]) => [a, s ? tall - b : b])[s ? 'reverse' : 'slice'](), n)), x, y, z);
  const wound = [];
  const turns = few(5, 9);
  for (let k = 0; k <= turns; k += 1) { const t = k / turns; const swell = r * (0.74 + 0.12 * Math.sin(t * Math.PI)); wound.push([swell, tall * (0.16 + 0.68 * t)]); if (k < turns && !LOW) wound.push([swell - r * 0.045, tall * (0.16 + 0.68 * (t + 0.5 / turns))]); }
  put(m.thread, flat(turned(wound, n)), x, y, z, new THREE.Color(color));
}

function leaf(room, m, k) {
  const hinge = new THREE.Group();
  hinge.matrixAutoUpdate = false;
  hinge.userData.base = standing([X - 0.06, LEVEL, CZ], [-1, 0]).multiply(new THREE.Matrix4().makeTranslation(k * W, 0, 0));
  hinge.matrix.copy(hinge.userData.base);
  const pile = crew(hinge);
  const home = new THREE.Matrix4().makeTranslation(-k * W, 0, 0);
  const slab = halfArch(k, 0, 0, 0);
  pile.lay(m.wood, grained(new THREE.ExtrudeGeometry(new THREE.Shape(slab), { depth: 0.05, bevelEnabled: false, curveSegments: 1 })).translate(0, 0, -0.025), home);
  // The latch in its meeting edge, and three bolts' plates.
  for (const [y, tall] of [[1.05, 0.24], [0.2, 0.12], [2.2, 0.12]]) pile.lay(m.gilt, block(0.004, tall, 0.026, 0.001), home.clone().multiply(new THREE.Matrix4().makeTranslation(k * 0.001, y, 0)));
  for (const way of [1, -1]) {
    const turn = home.clone().multiply(new THREE.Matrix4().makeRotationY(way > 0 ? 0 : Math.PI));
    face((material, geometry, x = 0, y = 0, z = 0, tone = null, spin = 0) => pile.lay(material, geometry, turn.clone().multiply(new THREE.Matrix4().makeRotationZ(spin).setPosition(x, y, z)), tone), m, k * way);
  }
  pile.done();
  room.add(hinge);
  return { hinge, k };
}

///////////////
// Round them, in the room
///////////////

function casing(room, m) {
  const group = new THREE.Group();
  room.add(group);
  const pile = crew(group);
  const place = standing([X, LEVEL, CZ], [-1, 0]);
  const put = (material, geometry, x = 0, y = 0, z = 0, tone = null, spin = 0) => pile.lay(material, geometry, place.clone().multiply(new THREE.Matrix4().makeRotationZ(spin).setPosition(x, y, z)), tone);
  // The board they are let into, wider than the hole in the round wall behind it.
  const arch = archLine(WARDROBE.door, T, 0, 1).map(({ p }) => new THREE.Vector2(p[0], p[1]));
  put(m.dark, new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(HALF, 0), new THREE.Vector2(HALF, HEAD), new THREE.Vector2(-HALF, HEAD), new THREE.Vector2(-HALF, 0), ...arch]), 1));
  // The arch: a bead at its edge, a band set with buttons, an ogee.
  const line = (grow = 0, n) => archLine(WARDROBE.door, T, 0, 1, grow, n);
  put(m.gilt, strips([[0, 0], [0.002, 0.016], [0.012, 0.026], [0.024, 0.024], [0.032, 0.01]], line()));
  put(m.wood, strips([[0.03, 0.01], [0.036, 0.02], [0.05, 0.022], [0.056, 0.014], [0.128, 0.014], [0.134, 0.022], [0.146, 0.03], [0.16, 0.044], [0.176, 0.046], [0.184, 0.034], [0.188, 0]], line()));
  const run = line(0.092, 96), long = run.at(-1).s, many = few(15, 37);
  for (let k = 0; k <= many; k += 1) {
    const s = 0.2 + ((long - 0.4) * k) / many;
    let i = 1; while (i < run.length - 1 && run[i].s < s) i += 1;
    const [a, b] = [run[i - 1], run[i]], q = (s - a.s) / (b.s - a.s || 1);
    button(put, m, a.p[0] + (b.p[0] - a.p[0]) * q, a.p[1] + (b.p[1] - a.p[1]) * q, 0.014, 0.026 + 0.009 * hash(k * 3.3), k * 5 + 1);
  }
  const colors = ['#6E1A20', '#22443A', '#A87E30', '#2A3E62', '#94562A', '#4A2648', '#B8A884', '#35584F'];
  for (const s of [-1, 1]) {
    put(m.wood, block(0.24, 0.16, 0.17, 0.01, s), s * 1.79, 0.08, 0.06);
    put(m.gilt, block(0.25, 0.02, 0.18, 0.006, s), s * 1.79, 0.165, 0.06);
    for (let k = 0; k < 8; k += 1) reel(put, m, s * 1.79, 0.176 + k * 0.2, 0.045, 0.082, 0.196, colors[(k * 3 + (s > 0 ? 0 : 4)) % 8]);
    put(m.gilt, block(0.25, 0.02, 0.18, 0.006, s), s * 1.79, 1.79, 0.06);
    put(m.wood, block(0.24, 0.07, 0.17, 0.01, s), s * 1.79, 1.832, 0.06);
    // Over each a great button with a needle through it.
    const [x, y] = [s * 1.62, 2.98];
    button(put, m, x, y, 0.004, 0.13, s > 0 ? 4 : 5, s > 0 ? '#D8C8A0' : '#8A5A34');
    put(m.steel, bar([[x - s * 0.19, y - 0.2, 0.05], [x, y, 0.085], [x + s * 0.2, y + 0.24, 0.05]], (t) => 0.003 + 0.006 * Math.min(1, t * 1.6), few(8, 20), few(5, 9)));
    put(m.wood, ringOf([[0.142, 0], [0.146, 0.014], [0.158, 0.018], [0.17, 0.012], [0.176, 0]], few(16, 44)), x, y, 0);
    for (const edge of border(0.2, 0.92, [[-0.02, 0], [-0.016, 0.016], [-0.006, 0.02], [0, 0.012], [0.002, 0]])) put(m.wood, edge, s * 1.81, 2.38);
  }
  // The head: a moulding across, a thimble for its keystone.
  const across = [-HALF, 0, HALF].map((x) => ({ p: [x, HEAD - 0.1, 0], e: [0, 1, 0], f: [0, 0, 1], s: x }));
  put(m.wood, strips([[0, 0], [0.008, 0.03], [0.022, 0.036], [0.034, 0.03], [0.044, 0.05], [0.062, 0.078], [0.078, 0.086], [0.1, 0.086], [0.1, 0]], across));
  put(m.gilt, strips([[0.03, 0.03], [0.034, 0.038], [0.04, 0.038], [0.044, 0.03]], across));
  put(m.gilt, turned([[0.001, 0.155], [0.03, 0.152], [0.048, 0.138], [0.056, 0.11], [0.064, 0.03], [0.07, 0.022], [0.07, 0.006], [0.066, 0]], few(12, 36)), 0, T + 0.008, 0.07);
  for (let j = 0; j < few(0, 4); j += 1) for (let i = 0; i < 14; i += 1) { const a = ((i + (j % 2) / 2) / 14) * Math.PI - Math.PI / 2; const r = 0.0585 - j * 0.0012 + 0.002; put(m.dark, new THREE.SphereGeometry(0.0042, 5, 4), Math.sin(a) * r, T + 0.055 + j * 0.018, 0.07 + Math.cos(a) * r); }
  put(m.wood, block(0.17, 0.02, 0.16, 0.006, 3), 0, T - 0.002, 0.07);
  // On the round wall either side, between the board and the pier: a panel with a hook, and an empty hanger on it.
  for (const s of [-1, 1]) {
    const a = DOOR + s * 0.303;
    const wall = new THREE.Matrix4().makeRotationY(a + Math.PI).setPosition(...at(a, R - 0.008, LEVEL));
    const on = (material, geometry, x = 0, y = 0, z = 0, spin = 0) => pile.lay(material, geometry, wall.clone().multiply(new THREE.Matrix4().makeRotationZ(spin).setPosition(x, y, z)));
    on(m.dark, plain(0.4, 3.2, 0.006), 0, 1.62);
    for (const [y, h] of [[0.55, 0.78], [1.98, 1.7]]) {
      for (const edge of border(0.3, h, [[-0.03, 0.006], [-0.026, 0.026], [-0.014, 0.036], [-0.002, 0.03], [0.004, 0.018], [0.008, 0.006]])) on(m.wood, edge, 0, y);
      for (const edge of border(0.3, h, [[-0.042, 0.006], [-0.04, 0.014], [-0.036, 0.014], [-0.034, 0.006]])) on(m.gilt, edge, 0, y);
    }
    on(m.gilt, ringOf([[0, 0.022], [0.016, 0.02], [0.026, 0.012], [0.032, 0]], few(10, 24)), 0, 2.36, 0.006);
    on(m.gilt, bar([[0, 2.36, 0.02], [0, 2.352, 0.06], [0, 2.366, 0.085], [0, 2.392, 0.09]], 0.007, few(6, 14), few(5, 8)));
    on(m.steel, bar([[0, 2.24, 0.058], [0, 2.29, 0.058], [0.022, 2.32, 0.058], [0.02, 2.36, 0.058], [-0.006, 2.372, 0.058], [-0.022, 2.35, 0.058]], 0.0032, few(10, 26), 6), 0, 0, 0, 0);
    on(m.wood, bar([[-0.135, 2.165, 0.05], [-0.07, 2.215, 0.058], [0, 2.24, 0.06], [0.07, 2.215, 0.058], [0.135, 2.165, 0.05]], (t) => 0.009 + 0.006 * Math.sin(t * Math.PI), few(8, 22), few(6, 9)));
    on(m.wood, bar([[-0.128, 2.158, 0.05], [0, 2.156, 0.052], [0.128, 2.158, 0.05]], 0.005, 6, 6));
  }
  pile.done();
  return group;
}

// Hang them. Returns the leaves, each turning about its outer edge, and what stands round them.
export function hangWardrobe(room, m) {
  const round = casing(room, m);
  return { leaves: [-1, 1].map((k) => leaf(room, m, k)), round };
}
