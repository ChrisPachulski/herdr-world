// What the finds behind the sonic doors share beside the common kit: the metals, woods and glass they are
// made of, small fittings (screws, keys, hinges, feet), lettering, and a shader of one's own that
// keeps its place in the hand.
import { THREE, canvasTex } from '../../../../../storyboard/rig.js';
import { TAU, hash, turned, join, rope, slab, heightTex, clamp, smooth, lerp } from '../kit.js';

export { THREE, canvasTex, TAU, hash, clamp, smooth, lerp };
export const FACE = '"Gill Sans", "Gill Sans MT", "Trebuchet MS", "Helvetica Neue", Arial, sans-serif';
export const SERIF = 'Baskerville, "Hoefler Text", Georgia, "Times New Roman", serif';

///////////////
// What they are made of
///////////////

export const brass = (f, o = {}) => f.finish({ ink: '#D2A04C', metal: 1, rough: 0.24, worn: 0.42, dirt: '#2A1A0A', ...o });
export const gold = (f, o = {}) => f.finish({ ink: '#F2C25C', metal: 1, rough: 0.2, worn: 0.25, dirt: '#3A2208', ...o });
export const copper = (f, o = {}) => f.finish({ ink: '#D0764A', metal: 1, rough: 0.26, worn: 0.45, dirt: '#1E3A30', ...o });
export const silver = (f, o = {}) => f.finish({ ink: '#DCDDE0', metal: 1, rough: 0.2, worn: 0.35, dirt: '#1A1814', ...o });
export const steel = (f, o = {}) => f.finish({ ink: '#9EA4AA', metal: 1, rough: 0.34, worn: 0.4, dirt: '#1A1410', ...o });
export const iron = (f, o = {}) => f.finish({ ink: '#4A4A4C', metal: 0.85, rough: 0.55, worn: 0.6, dirt: '#3A1E10', ...o });
export const enamel = (f, ink, o = {}) => f.finish({ ink, rough: 0.35, coat: 0.9, worn: 0.25, ...o });
export const stone = (f, o = {}) => f.finish({ ink: '#A9A69C', rough: 0.9, worn: 0.8, dirt: '#3A3C30', ...o });
export const glass = (f, ink = '#DCEBE6', o = {}) => f.finish({ ink, glass: true, alpha: 0.1, rough: 0.05, worn: 0.05, side: THREE.DoubleSide, ...o });
export const cloth = (f, ink, o = {}) => f.finish({ ink, rough: 0.95, soft: 0.5, worn: 0.25, side: THREE.DoubleSide, ...o });
export const wax = (f, ink, o = {}) => f.finish({ ink, rough: 0.42, coat: 0.35, soft: 0.55, worn: 0.12, ...o });

// Wood: long grain with its dark lines and a few knots, as a picture; made once for each tone.
const woods = new Map();
function woodMap(pale, dark, seed) {
  const key = pale + dark + seed;
  if (!woods.has(key)) woods.set(key, canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = pale;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 150; k += 1) {
      const y = hash(seed + k * 1.7) * h;
      pen.strokeStyle = dark;
      pen.globalAlpha = 0.06 + 0.26 * hash(seed + k * 3.3) ** 2;
      pen.lineWidth = 0.6 + 2.6 * hash(seed + k * 5.1) ** 3;
      pen.beginPath();
      for (let x = -8; x <= w + 8; x += 16) pen.lineTo(x, y + Math.sin(x * 0.009 + seed + y * 0.02) * 9 + Math.sin(x * 0.031 + k) * 1.4);
      pen.stroke();
    }
    pen.globalAlpha = 0.35;
    pen.fillStyle = dark;
    for (let k = 0; k < 500; k += 1) pen.fillRect(hash(seed + k * 7.7) * w, hash(seed + k * 9.1) * h, 5 + 9 * hash(k), 0.8);
    pen.globalAlpha = 1;
  }));
  return woods.get(key);
}
export const wood = (f, tone = 'walnut', o = {}) => {
  const [pale, dark] = { walnut: ['#7A4A28', '#2A1408'], mahogany: ['#7E3418', '#2A0C04'], beech: ['#D2A469', '#8A5A2A'], ebony: ['#33261E', '#0C0806'], oak: ['#A87A44', '#4A2C10'], rosewood: ['#5E2416', '#1C0804'] }[tone];
  return f.finish({ map: woodMap(pale, dark, tone.length), rough: 0.42, coat: 0.45, worn: 0.4, ...o });
};

///////////////
// Small fittings
///////////////

// A slotted screw's head, lying in the ground plane, its slot turned.
export const screw = (r = 0.0022, turn = 0.6) => join([
  [turned([[0, 0.0009], [r * 0.6, 0.00085], [r * 0.92, 0.0005], [r, 0]], { sides: 18 })],
  [new THREE.BoxGeometry(r * 1.7, 0.0004, r * 0.26), [0, 0.00075, 0], [0, turn, 0]],
]);
// A bun foot.
export const foot = (r = 0.008, h = 0.008) => turned([[0, 0], [r * 0.6, 0], [r * 0.95, h * 0.25], [r, h * 0.5], [r * 0.8, h * 0.85], [r * 0.62, h]], { sides: 20 });
// A clock key: a bow of two loops on a stem, its middle on the stem's axis, the stem along -z from the origin.
export const windingKey = (size = 0.016) => join([
  [new THREE.TorusGeometry(size * 0.42, size * 0.11, 10, 26), [-size * 0.5, 0, size * 0.55], [0, 0, 0], [1, 0.8, 0.8]],
  [new THREE.TorusGeometry(size * 0.42, size * 0.11, 10, 26), [size * 0.5, 0, size * 0.55], [0, 0, 0], [1, 0.8, 0.8]],
  [turned([[0, 0], [size * 0.15, 0], [size * 0.15, size * 0.5], [size * 0.21, size * 0.56], [size * 0.21, size * 0.72], [0, size * 0.74]], { sides: 16 }), [0, 0, -size * 0.12], [Math.PI / 2, 0, 0]],
]);
// A knurled knob standing on the ground plane.
export const knob = (r = 0.006, h = 0.006, teeth = 28) => turned([[0, h], [r * 0.7, h], [r * 0.94, h * 0.9], [r, h * 0.78, true], [r, h * 0.2, true], [r * 0.86, 0]], { sides: teeth * 2, wave: (a, i) => (i >= 3 ? 1 + 0.045 * Math.sign(Math.sin(a * teeth)) : 1) });
// A gear lying in the ground plane, h thick.
export function gear(r, teeth, h = 0.0012, hole = 0.2, spokes = 5) {
  const shape = new THREE.Shape();
  for (let k = 0; k < teeth; k += 1) {
    const a = (k / teeth) * TAU, s = TAU / teeth;
    for (const [q, out] of [[0, 0.9], [0.22, 1], [0.48, 1], [0.7, 0.9]]) shape[k || q ? 'lineTo' : 'moveTo'](Math.cos(a + q * s) * r * out, Math.sin(a + q * s) * r * out);
  }
  shape.closePath();
  if (spokes) for (let k = 0; k < spokes; k += 1) {
    const [a, b] = [((k + 0.14) / spokes) * TAU, ((k + 0.86) / spokes) * TAU];
    const cut = new THREE.Path();
    cut.absarc(0, 0, r * 0.74, a, b, false);
    cut.absarc(0, 0, r * (hole + 0.12), b - 0.1, a + 0.1, true);
    cut.closePath();
    shape.holes.push(cut);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: h * 0.6, bevelEnabled: true, bevelSize: h * 0.2, bevelThickness: h * 0.2, bevelSegments: 1, curveSegments: 8 });
  return g.rotateX(-Math.PI / 2).translate(0, h * 0.2, 0);
}
// A small chain of links along points.
export function chain(points, link = 0.004, thick = 0.0007) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const n = Math.max(2, Math.round(curve.getLength() / (link * 0.72)));
  const one = new THREE.TorusGeometry(link * 0.42, thick, 6, 14).scale(1.25, 0.8, 1);
  const m = new THREE.Object3D();
  return join(Array.from({ length: n + 1 }, (_, i) => {
    const at = curve.getPointAt(i / n), way = curve.getTangentAt(i / n);
    m.position.set(0, 0, 0);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), way);
    m.rotateX(i % 2 ? Math.PI / 2 - 0.3 : 0.3);
    m.updateMatrix();
    return [one.clone().applyMatrix4(m.matrix), at.toArray()];
  }));
}
// A braided cord's height, along its length.
export const braid = () => heightTex(64, 256, (pen, w, h) => {
  pen.lineWidth = 7;
  for (let k = -2; k < 14; k += 1) for (const s of [-1, 1]) {
    pen.strokeStyle = s > 0 ? 'rgba(235,235,235,0.75)' : 'rgba(40,40,40,0.55)';
    pen.beginPath();
    pen.moveTo(s > 0 ? 0 : w, k * 24);
    pen.lineTo(s > 0 ? w : 0, k * 24 + 34);
    pen.stroke();
  }
});

// Turned, but lobed or folded as wave(angle, along) says, and smooth over all of its skin: rows of
// [radius, height], the profile drawn through them in n steps.
export function folded(rows, wave, { sides = 72, n = 26, round = true } = {}) {
  const curve = new THREE.SplineCurve(rows.map(([r, y]) => new THREE.Vector2(r, y)));
  const profile = round ? curve.getPoints(n) : rows.map(([r, y]) => new THREE.Vector2(r, y));
  const m = profile.length - 1;
  const position = [], uv = [], index = [];
  profile.forEach((p, i) => { for (let j = 0; j <= sides; j += 1) { const a = (j / sides) * TAU, r = Math.max(0, p.x) * wave(a, i / m); position.push(Math.sin(a) * r, p.y, Math.cos(a) * r); uv.push(j / sides, i / m); } });
  for (let i = 0; i < m; i += 1) for (let j = 0; j < sides; j += 1) { const a = i * (sides + 1) + j, b = a + sides + 1; index.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const normal = g.attributes.normal;
  for (let i = 0; i <= m; i += 1) { const [a, b] = [i * (sides + 1), i * (sides + 1) + sides]; const v = new THREE.Vector3(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize(); normal.setXYZ(a, v.x, v.y, v.z); normal.setXYZ(b, v.x, v.y, v.z); }
  return g;
}

///////////////
// Lettering
///////////////

// Words in the middle of a box, drawn as small as they must be to fit it.
export function words(pen, text, x, y, size, { width = Infinity, font = SERIF, style = '600', color = '#1A120A', align = 'center', spread = 0, turn = 0 } = {}) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.fillStyle = color;
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  if ('letterSpacing' in pen) pen.letterSpacing = spread * size + 'px';
  let s = size;
  pen.font = style + ' ' + s + 'px ' + font;
  while (s > 6 && pen.measureText(text).width > width) { s -= 1; pen.font = style + ' ' + s + 'px ' + font; }
  pen.fillText(text, 0, 0);
  pen.restore();
}
// Words bent round a circle, their middle at the angle at (0 at the top), read from outside, or from
// inside with inward.
export function round(pen, text, x, y, r, size, { at = 0, font = SERIF, style = '600', color = '#1A120A', spread = 1.12, inward = false } = {}) {
  pen.save();
  pen.fillStyle = color;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = style + ' ' + size + 'px ' + font;
  const widths = [...text].map((c) => pen.measureText(c).width * spread);
  const all = widths.reduce((a, b) => a + b, 0) / r;
  let a = at - (inward ? -1 : 1) * (all / 2);
  [...text].forEach((c, i) => {
    const half = widths[i] / r / 2;
    a += (inward ? -1 : 1) * half;
    pen.save();
    pen.translate(x + Math.sin(a) * r, y - Math.cos(a) * r);
    pen.rotate(a + (inward ? Math.PI : 0));
    pen.fillText(c, 0, 0);
    pen.restore();
    a += (inward ? -1 : 1) * half;
  });
  pen.restore();
}

///////////////
// Light of its own
///////////////

// A surface drawn by its own fragment shader, which sets vec4 out_ from vUvs, vOwn (the point of the
// thing), eyeOwn (the eye, in the thing's own coordinates), nOwn and uTime. add: laid over what is behind
// as light. It is held before the eye as every finish is.
export function own(f, fragment, { uniforms = {}, side = THREE.FrontSide, clear = false, add = false, head = '', raw = false } = {}) {
  return new THREE.ShaderMaterial({
    name: 'tardis-find-own',
    vertexShader: `uniform float uFront; varying vec2 vUvs; varying vec3 vOwn; varying vec3 eyeOwn; varying vec3 nOwn;
void main() { vUvs = uv; vOwn = position; nOwn = normal; eyeOwn = (inverse(modelViewMatrix) * vec4(0.0, 0.0, 0.0, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
gl_Position.z = mix(gl_Position.z, -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.04, uFront); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUvs; varying vec3 vOwn; varying vec3 eyeOwn; varying vec3 nOwn;
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n21(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n21(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
${Object.entries(uniforms).map(([name, u]) => `uniform ${u.value?.isTexture || u.kind === 'map' ? 'sampler2D' : u.value?.isColor || u.value?.isVector3 ? 'vec3' : u.value?.isVector2 ? 'vec2' : 'float'} ${name};`).join('\n')}
${head}
void main() { vec4 out_ = vec4(0.0, 0.0, 0.0, 1.0); ${fragment}
gl_FragColor = ${add ? 'vec4(out_.rgb * out_.a, 0.0)' : clear ? 'vec4(out_.rgb * out_.a, out_.a)' : 'vec4(out_.rgb, 1.0)'};
${raw ? '' : '#include <tonemapping_fragment>'}
#include <colorspace_fragment>
}`,
    uniforms: { uFront: f.look.uFront, uTime: f.look.uTime, ...uniforms },
    side,
    transparent: clear || add,
    depthWrite: !(clear || add),
    premultipliedAlpha: true,
    blending: add ? THREE.CustomBlending : THREE.NormalBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
  });
}

// Nothing to point at: light, steam, what is only seen.
export const unpointed = (object) => {
  object.traverse((child) => { child.userData.unpointed = true; });
  return object;
};
export const group = (f, at = [0, 0, 0], turn = [0, 0, 0], parent = f.body) => {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.set(...turn);
  parent.add(g);
  return g;
};
export { rope, slab, turned, join, heightTex };
