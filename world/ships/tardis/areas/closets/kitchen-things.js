// What stands and hangs about the boot cupboard's hall (kitchen.js builds the hall and its light, and
// hands both over): the stove, the boot no shelf will take, the coats, the cobbler's corner, the lamps.
import { THREE, std, basic, canvasTex, heap, scatter, FLOOR_UP } from './kit.js';
import { metal } from '../../worn.js';
import { TAU } from '../../kit.js';
import { loadProp, placed } from '../../props/props.js';
import { stock } from '../../books.js';
import { NOISE, paintUpper, shaped, skin } from './kitchen-boots.js';
import { benchTop, creased, fittings, sewn, tools } from './kitchen-fittings.js';

const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgb = (r, g, b, a = 1) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
const V3 = (p) => new THREE.Vector3(...p);
export const turned = (profile, sides = 32, inner = false) => {
  const up = profile[0][1] <= profile.at(-1)[1];
  const g = new THREE.LatheGeometry((up !== inner ? profile : [...profile].reverse()).map(([r, y]) => new THREE.Vector2(r, y)), sides);
  // Where it closes to a point half the last ring's faces have no size: they are left out.
  const { position } = g.attributes, was = g.index.array, kept = [], axis = (i) => Math.hypot(position.getX(i), position.getZ(i)) < 1e-9;
  for (let i = 0; i < was.length; i += 3) if ([0, 1, 2].filter((k) => axis(was[i + k])).length < 2) kept.push(was[i], was[i + 1], was[i + 2]);
  g.setIndex(kept);
  return g;
};
export const bent = (points, r, segs = 16, sides = 8, shut = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(V3), shut), segs, r, sides, shut);
// A sheet of points, rows by columns, as one smooth skin; round where its columns meet.
export function sheet(rows, cols, at, uvAt = (i, j) => [j / cols, i / rows], round = false) {
  const position = [], uv = [], index = [];
  for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) { position.push(...at(i / rows, j / cols)); uv.push(...uvAt(i, j)); }
  for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) { const a = i * (cols + 1) + j, c = a + cols + 1; index.push(a, c, a + 1, a + 1, c, c + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  if (round) {
    const n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i <= rows; i += 1) { const p = i * (cols + 1), q = p + cols; a.fromBufferAttribute(n, p).add(b.fromBufferAttribute(n, q)).normalize(); n.setXYZ(p, a.x, a.y, a.z); n.setXYZ(q, a.x, a.y, a.z); }
  }
  return g;
}

///////////////
// The stove
///////////////

const MOUTH = { half: 0.2, y0: 0.54, y1: 1.04 };      // the hole its doors shut
// The fire seen through the open doors: coals on the grate, and flames in four sheets one behind
// another, so they part and cross as one walks past.
const burning = (own) => new THREE.ShaderMaterial({
  uniforms: { ...own },
  vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float time; varying vec3 vAt; varying vec3 vEye;
${NOISE}
float swirl(vec3 p) { return 0.55 * bootNoise(p) + 0.3 * bootNoise(p * 2.1 + 7.0) + 0.15 * bootNoise(p * 4.3 + 3.0); }
void main() {
  vec3 way = normalize(vAt - vEye);
  float into = max(-way.z, 0.05);
  // The back of the firebox, soot over red heat.
  vec3 back = vAt + way * (0.42 / into);
  vec3 seen = mix(vec3(0.5, 0.075, 0.008), vec3(0.05, 0.012, 0.004), smoothstep(0.0, 0.4, back.y + 0.15 + 0.12 * swirl(back * 9.0)));
  seen *= smoothstep(0.34, 0.14, abs(back.x)) + 0.15;
  // The coals: lumps, dark crusted, bright in the cracks between, their heat moving through them.
  if (way.y < -0.01) {
    float t = (-0.155 - vAt.y) / way.y;
    vec3 on = vAt + way * t;
    if (t > 0.0 && on.z > -0.3 && abs(on.x) < 0.22) {
      vec2 g = on.xz * 17.0, cell = floor(g);
      float near = 9.0, next = 9.0, who = 0.0;
      for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 c = cell + vec2(float(i), float(j)); vec2 at = c + 0.2 + 0.6 * vec2(bootGrain(vec3(c, 1.0)), bootGrain(vec3(c, 2.0))); float d = length(g - at); if (d < near) { next = near; near = d; who = bootGrain(vec3(c, 5.0)); } else next = min(next, d); }
      float heat = smoothstep(0.2, 0.72, swirl(vec3(on.xz * 7.0, time * 0.3 + who * 3.0)) + 0.35 * (who - 0.5)), ash = bootNoise(vec3(on.xz * 60.0, who * 9.0));
      seen = mix(vec3(0.16, 0.02, 0.006), vec3(2.7, 0.72, 0.09), heat) * (1.0 - 0.55 * smoothstep(0.05, 0.6, near));
      seen = mix(seen, vec3(0.2, 0.15, 0.12) * (0.4 + heat), 0.55 * smoothstep(0.55, 0.75, ash) * (1.0 - 0.6 * heat));
      seen *= mix(0.16, 1.0, smoothstep(0.0, 0.22, next - near));
    }
  }
  for (float k = 3.0; k >= 0.0; k--) {
    vec3 p = vAt + way * ((0.05 + 0.09 * k) / into);
    float h = (p.y + 0.17) / 0.4, s = k * 13.7;
    float x = p.x + 0.05 * (swirl(vec3(p.x * 6.0 + s, p.y * 5.0 - time * 1.5, time * 0.4)) - 0.5) * (0.4 + 2.2 * h);
    float tongues = swirl(vec3(x * 11.0 + s, p.y * 5.2 - time * (2.3 + 0.2 * k), time * 0.55 + s));
    float body = tongues * 1.55 - 0.5 - h * 0.74 - 2.2 * max(0.0, abs(x) - 0.13 + 0.05 * h);
    float flame = smoothstep(0.0, 0.34, body);
    vec3 hue = mix(vec3(1.5, 0.22, 0.02), vec3(3.4, 1.35, 0.28), smoothstep(0.1, 0.62, body));
    hue = mix(hue, vec3(4.2, 2.7, 1.1), smoothstep(0.5, 0.95, body) * smoothstep(0.7, 0.1, h));
    seen = mix(seen, hue * (1.0 - 0.13 * k), flame * 0.72 * smoothstep(0.0, 0.2, h + 0.1 * tongues));
  }
  // Sparks going up.
  vec2 g = vec2(vAt.x * 22.0 + 1.5 * sin(vAt.y * 9.0 + time), vAt.y * 9.0 - time * 2.6), c = floor(g);
  if (bootGrain(vec3(c, 3.0)) > 0.93) seen += vec3(3.6, 1.7, 0.4) * smoothstep(0.13, 0.0, length((fract(g) - 0.5) * vec2(1.0, 0.45)));
  gl_FragColor = vec4(seen, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
});

function stove({ room, lit, own, blot, brass, slate, boots, plain }, at, out) {
  const group = new THREE.Group(), turn = Math.atan2(out[0], out[1]);
  group.position.set(at[0], 0, at[1]);
  group.rotation.y = turn;
  room.add(group);
  const pile = heap(group), H = 0.1;
  const black = lit(metal(std('#1D1B1A', { flat: false, rough: 0.66, metal: 0.1, emissive: '#050302' }), { scale: 3, relief: 0.06, chips: 0 }), 'iron');
  const cast = lit(metal(std('#35312E', { flat: false, rough: 0.44, metal: 0.45, emissive: '#060403' }), { scale: 4, relief: 0.08, chips: 0 }));
  cast.bumpMap = canvasTex(256, 256, (pen, S) => {
    pen.fillStyle = '#707070';
    pen.fillRect(0, 0, S, S);
    const line = (points, wide, ink) => { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x * S, y * S) : pen.moveTo(x * S, y * S))); pen.closePath(); pen.stroke(); };
    for (const [wide, ink] of [[13, '#A0A0A0'], [6, '#E8E8E8']]) { line([[0.5, 0.08], [0.9, 0.5], [0.5, 0.92], [0.1, 0.5]], wide, ink); pen.strokeStyle = ink; pen.lineWidth = wide; for (const r of [0.2, 0.11]) { pen.beginPath(); pen.arc(S / 2, S / 2, r * S, 0, TAU); pen.stroke(); } }
    for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]]) { const g = pen.createRadialGradient(x * S, y * S, 0, x * S, y * S, 0.08 * S); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#707070'); pen.fillStyle = g; pen.beginPath(); pen.arc(x * S, y * S, 0.08 * S, 0, TAU); pen.fill(); }
    for (let k = 0; k < 900; k += 1) { pen.fillStyle = rgb(k % 2 ? 0 : 255, k % 2 ? 0 : 255, k % 2 ? 0 : 255, 0.08); pen.fillRect(scatter(k * 3) * S, scatter(k * 7) * S, 2, 2); }
  });
  cast.bumpMap.wrapS = cast.bumpMap.wrapT = THREE.RepeatWrapping;
  cast.bumpScale = 5;
  const warmed = lit(std('#38302B', { flat: false, rough: 0.5, metal: 0.3, emissive: '#160702' }));
  const hot = std('#40302A', { flat: false, rough: 0.6, metal: 0.4, emissive: '#2A0802' });
  lit(hot);
  // The hearth: one round stone, worn, its edge turned.
  const slab = turned([[1.05, 0], [1.1, 0.02], [1.1, 0.07], [1.07, 0.095], [1.0, H], [0.0, H + 0.001]], 38);
  const uv = slab.attributes.uv, p = slab.attributes.position;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, p.getX(i) + p.getY(i), p.getZ(i));
  pile.put(slate, slab, [0, 0, 0]);
  blot.put(at[0], at[1], 3.0, 3.0);
  // Its belly, with the hole for the doors left in it.
  const belly = [[0.2, 0.3], [0.33, 0.32], [0.36, 0.35], [0.35, 0.385], [0.4, 0.42], [0.455, 0.54], [0.485, 0.7], [0.487, 0.86], [0.465, 1.04], [0.41, 1.18], [0.37, 1.24], [0.4, 1.262], [0.47, 1.275], [0.485, 1.292], [0.48, 1.312], [0.2, 1.318]];
  const sides = 40, position = [], uvs = [], index = [];
  belly.forEach(([r, y], i) => { for (let j = 0; j <= sides; j += 1) { const a = (j / sides) * TAU; position.push(r * Math.sin(a), y, r * Math.cos(a)); uvs.push(j / 5, y / 0.34); } });
  for (let i = 0; i < belly.length - 1; i += 1) for (let j = 0; j < sides; j += 1) {
    const a = ((j + 0.5) / sides) * TAU, off = Math.min(a, TAU - a);
    if (off < 0.42 && belly[i][1] >= 0.53 && belly[i + 1][1] <= 1.05) continue;
    const q = i * (sides + 1) + j, s = q + sides + 1;
    index.push(q, q + 1, s, q + 1, s + 1, s);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  pile.put(cast, g, [0, 0, 0]);
  // Raised bands, and studs along them.
  for (const [r, y, t] of [[0.446, 0.5, 0.013], [0.446, 1.09, 0.013], [0.372, 1.235, 0.012]]) pile.put(black, turned([[r - 0.006, -t], [r + t * 0.9, -t * 0.7], [r + t * 0.9, t * 0.7], [r - 0.006, t]], 34), [0, y, 0]);
  for (let k = 0; k < 10; k += 1) { const a = 0.62 + (k / 9) * (TAU - 1.24); pile.put(brass, new THREE.SphereGeometry(0.015, 6, 2, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), [0.492 * Math.sin(a), 0.78, 0.492 * Math.cos(a)], [0, a, 0]); }
  // The doors' frame, the doors swung back, the fire between them.
  const arch = (half, y0, y1, r = half) => { const s = new THREE.Shape(); s.moveTo(-half, y0); s.lineTo(half, y0); s.lineTo(half, y1 - r * 0.75); s.quadraticCurveTo(half, y1, 0, y1); s.quadraticCurveTo(-half, y1, -half, y1 - r * 0.75); s.closePath(); return s; };
  const bevel = { bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 7 };
  const frame = arch(MOUTH.half + 0.045, MOUTH.y0 - 0.045, MOUTH.y1 + 0.05);
  frame.holes.push(arch(MOUTH.half, MOUTH.y0, MOUTH.y1));
  pile.put(black, new THREE.ExtrudeGeometry(frame, { depth: 0.12, ...bevel }), [0, 0, 0.37]);
  for (const s of [-1, 1]) {
    const leaf = new THREE.Shape([[0, MOUTH.y0], [MOUTH.half, MOUTH.y0], [MOUTH.half, MOUTH.y1 + 0.005], [MOUTH.half * 0.55, MOUTH.y1 - 0.03], [0, MOUTH.y1 - 0.13]].map(([x, y]) => new THREE.Vector2(x - 0, y)));
    for (let k = 0; k < 3; k += 1) { const x = 0.045 + k * 0.05; leaf.holes.push(new THREE.Path([[x, MOUTH.y0 + 0.13], [x + 0.024, MOUTH.y0 + 0.13], [x + 0.024, MOUTH.y0 + 0.27], [x + 0.012, MOUTH.y0 + 0.29], [x, MOUTH.y0 + 0.27]].map((q) => new THREE.Vector2(...q)))); }
    const door = new THREE.ExtrudeGeometry(leaf, { depth: 0.018, ...bevel });
    if (s > 0) door.rotateY(Math.PI).translate(0, 0, 0.018);
    // Hinged at the mouth's own edge and folded right back.
    pile.put(warmed, door, [s * (MOUTH.half + 0.03), 0, 0.5], [0, s * 2.35, 0]);
    for (const y of [MOUTH.y0 + 0.07, MOUTH.y1 - 0.18]) pile.put(brass, new THREE.CylinderGeometry(0.013, 0.013, 0.06, 10), [s * (MOUTH.half + 0.032), y, 0.505]);
  }
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(MOUTH.half * 2 + 0.02, MOUTH.y1 - MOUTH.y0 + 0.02), burning(own));
  fire.position.set(0, (MOUTH.y0 + MOUTH.y1) / 2, 0.385);
  group.add(fire);
  for (let k = -2; k <= 2; k += 1) pile.put(hot, new THREE.CylinderGeometry(0.009, 0.009, 0.4, 6, 1, true).rotateZ(Math.PI / 2), [0, MOUTH.y0 + 0.02 + (k + 2) * 0.026, 0.41 + 0.004 * k]);
  // Below, the ash drawer, its knob, and four bowed feet.
  pile.put(black, new THREE.BoxGeometry(0.34, 0.1, 0.06), [0, 0.415, 0.39]);
  pile.put(brass, turned([[0.006, 0], [0.007, 0.02], [0.018, 0.026], [0.022, 0.036], [0.016, 0.048], [0, 0.052]], 14), [0, 0.415, 0.42], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 4; k += 1) { const a = Math.PI / 4 + (k * Math.PI) / 2, foot = (r, y) => [r * Math.sin(a), y, r * Math.cos(a)]; pile.put(black, bent([foot(0.28, 0.36), foot(0.36, 0.3), foot(0.36, 0.2), foot(0.33, 0.14), foot(0.38, H + 0.02), foot(0.43, H + 0.022)], 0.028, 8, 7), [0, 0, 0]); pile.put(black, turned([[0.05, 0], [0.048, 0.03], [0.02, 0.052], [0, 0.054]], 9), [0.42 * Math.sin(a), H - 0.002, 0.42 * Math.cos(a)]); }
  // Above, the warming drum with its rail, the damper, and the flue up through the roof.
  pile.put(black, turned([[0.24, 1.31], [0.245, 1.34], [0.22, 1.36], [0.225, 1.7], [0.25, 1.72], [0.25, 1.745], [0.15, 1.83], [0.118, 1.86]], 28), [0, 0, 0]);
  pile.put(brass, new THREE.TorusGeometry(0.29, 0.01, 5, 28).rotateX(Math.PI / 2), [0, 1.62, 0]);
  for (let k = 0; k < 5; k += 1) { const a = 0.3 + (k / 5) * TAU; pile.put(brass, new THREE.CylinderGeometry(0.006, 0.006, 0.07, 5).rotateZ(Math.PI / 2), [0.255 * Math.sin(a), 1.62, 0.255 * Math.cos(a)], [0, a + Math.PI / 2, 0]); }
  pile.put(black, new THREE.CylinderGeometry(0.115, 0.115, 6.3, 18, 1, true), [0, 5.0, 0]);
  for (const y of [1.95, 3.1, 4.6, 6.2]) pile.put(black, turned([[0.115, -0.03], [0.131, 0], [0.115, 0.03]], 18), [0, y, 0]);
  pile.put(brass, bent([[0.11, 2.2, 0], [0.19, 2.2, 0], [0.2, 2.2, 0.03], [0.2, 2.2, 0.09]], 0.007, 8, 6), [0, 0, 0]);
  // The kettle, always just off the boil.
  const enamel = lit(std('#31598C', { flat: false, rough: 0.16, emissive: '#060C16' }));
  const kx = 0.33, kz = 0.17, ky = 1.316;
  pile.put(enamel, turned([[0.085, 0], [0.1, 0.01], [0.112, 0.05], [0.104, 0.095], [0.07, 0.125], [0.05, 0.13], [0.045, 0.138], [0.02, 0.146]], 22), [kx, ky, kz]);
  pile.put(brass, turned([[0.008, 0], [0.014, 0.012], [0.01, 0.026], [0, 0.028]], 12), [kx, ky + 0.144, kz]);
  pile.put(enamel, bent([[kx + 0.085, ky + 0.045, kz], [kx + 0.135, ky + 0.07, kz], [kx + 0.155, ky + 0.115, kz], [kx + 0.18, ky + 0.128, kz]], 0.014, 8, 8), [0, 0, 0]);
  pile.put(black, bent([[kx - 0.07, ky + 0.115, kz], [kx - 0.06, ky + 0.2, kz], [kx, ky + 0.235, kz], [kx + 0.06, ky + 0.2, kz], [kx + 0.07, ky + 0.115, kz]], 0.007, 10, 5), [0, 0, 0]);
  // A brass rail on posts round the back of the hearth, for wet boots and wet socks.
  const from = 0.75, to = TAU - 0.75, R = 0.98, bow = (a, y) => [R * Math.sin(a), y, R * Math.cos(a)];
  pile.put(brass, bent(Array.from({ length: 24 }, (_, k) => bow(mix(from, to, k / 23), 0.66)), 0.014, 34, 7), [0, 0, 0]);
  pile.put(brass, bent(Array.from({ length: 24 }, (_, k) => bow(mix(from, to, k / 23), 0.24)), 0.009, 26, 4), [0, 0, 0]);
  for (let k = 0; k < 7; k += 1) { const a = mix(from, to, k / 6); pile.put(brass, turned([[0.03, 0], [0.013, 0.025], [0.012, 0.55], [0.025, 0.57], [0, 0.596]], 8), [R * Math.sin(a), H, R * Math.cos(a)]); }
  // Socks over the rail.
  const wool = canvasTex(128, 128, (pen, w, h) => {
    [['#C8BCA0', '#8E2A20'], ['#2C4060', '#C8A05A']].forEach(([a, b], n) => {
      pen.fillStyle = a; pen.fillRect(n * 64, 0, 64, h); pen.fillStyle = b;
      for (let y = 6; y < h; y += 22 + n * 8) pen.fillRect(n * 64, y, 64, 9);
      pen.fillStyle = rgb(16, 8, 4, 0.2);
      for (let x = 0; x < 64; x += 4) pen.fillRect(n * 64 + x, 0, 1.6, h);
    });
  });
  const knit = std('#FFFFFF', { flat: false, rough: 0.95, side: THREE.DoubleSide });
  knit.map = knit.bumpMap = wool;
  knit.bumpScale = 2;
  lit(knit);
  [1.25, 1.55, 4.6, 4.85, 5.2].forEach((a, n) => {
    const local = (u, y, off) => [R * Math.sin(a) + Math.cos(a) * u + Math.sin(a) * off, y, R * Math.cos(a) - Math.sin(a) * u + Math.cos(a) * off];
    pile.put(knit, sheet(9, 3, (t, s) => { const drop = t * 0.42, over = Math.min(1, t * 6), fold = 0.006 * Math.sin(s * 9 + n), kick = t > 0.62 ? (t - 0.62) * 0.36 : 0; return local((s - 0.5) * (0.085 - 0.02 * Math.sin(t * 3)) + kick, 0.676 - drop + 0.012 * (1 - over) + kick * 0.5, 0.018 * over + fold); }, (i, j) => [((n % 2) + 0.05 + 0.9 * (j / 3)) / 2, i / 9]), [0, 0, 0]);
  });
  const pegs = [];
  // Boots at the fire: some on the hearth with their toes to it, a pair upside down on the rail, one that fell over.
  const world = (x, y, z) => { const v = new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn); return [v.x + at[0], v.y, v.z + at[1]]; };
  const by = (a, r, make, extra = {}) => { for (const s of [-1, 1]) { const x = r * Math.sin(a) + s * 0.065 * Math.cos(a), z = r * Math.cos(a) - s * 0.065 * Math.sin(a); boots.put({ make, right: s < 0, at: world(x, H, z), yaw: turn + a + Math.PI + (scatter(a * 9 + s) - 0.5) * 0.4, mud: 0.09, lean: [(scatter(a * 5 + s) - 0.5) * 0.05, 0], ...extra }); } };
  by(0.62, 0.86, 'army', { dye: '#3C2718' });
  by(-0.68, 0.86, 'welly', { dye: '#3A5630', mud: 0.14 });
  by(1.0, 0.8, 'walking', { mud: 0.05, lace: '#B4382C' });
  by(-1.12, 0.78, 'suede', { mud: 0.02 });
  for (const s of [-1, 1]) { const a = 2.2 + s * 0.09; pegs.push(a); boots.put({ make: 'strapped', right: s < 0, at: world(R * Math.sin(a), 1.02, R * Math.cos(a)), yaw: turn + a, pitch: Math.PI - 0.12, roll: 0.05 * s, mud: 0.05, dye: '#54301E' }); }
  boots.put({ make: 'riding', at: world(-0.42, H + 0.055, 0.78), yaw: turn + 1.2, roll: 1.5, pitch: 0.02, mud: 0.06 });
  for (const a of pegs) pile.put(brass, turned([[0.012, 0], [0.009, 0.02], [0.009, 0.28], [0.02, 0.3], [0, 0.31]], 7), [R * Math.sin(a), 0.68, R * Math.cos(a)]);   // the rail has pegs for the wettest
  pile.done();
  // Steam off the kettle, coming and going.
  if (!plain) {
    const count = 10, geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute('born', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, (_, k) => k / count)), 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.7);
    const steam = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: own, transparent: true, depthWrite: false,
      vertexShader: 'attribute float born; uniform float time; varying float vAge; void main() { vAge = fract(time * 0.2 + born); vec3 p = vec3(0.05 * vAge + 0.04 * sin(vAge * 7.0 + born * 20.0) * vAge, 0.5 * vAge, 0.04 * vAge * cos(born * 30.0 + vAge * 4.0)); vec4 seen = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = (0.03 + 0.12 * vAge) * 800.0 / max(-seen.z, 0.4); }',
      fragmentShader: 'varying float vAge; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(0.5, 0.44, 0.38, 0.1 * smoothstep(1.0, 0.0, d) * smoothstep(0.0, 0.15, vAge) * (1.0 - vAge)); }',
    }));
    steam.raycast = () => {};                           // nothing to point at
    steam.position.set(kx + 0.18, ky + 0.13, kz);
    group.add(steam);
  }
}

///////////////
// The boot no shelf will take
///////////////

function great({ room, lit, own, timber, blot, brass, iron, oak, pale, plain }, { x, z, turn, size }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = turn;
  room.add(group);
  const sheets = [], colour = canvasTex(1024, 1024, (pen) => sheets.push(pen)), how = canvasTex(512, 512, (pen) => sheets.push(pen));
  how.colorSpace = THREE.NoColorSpace;
  paintUpper('army', sheets[0], sheets[1], 1024, 512, true);
  const { position, normal, uv, part, index } = shaped('army', 0, false, plain ? { rows: 40, around: 40, creased } : { rows: 72, around: 48, creased });
  // Half of it has been polished; whoever it was gave up for the day at the ankle.
  const finish = (material, body) => {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 vIn;\nvarying vec3 vFace;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = position; vFace = normal;');
      shader.fragmentShader = 'varying vec3 vIn;\nvarying vec3 vFace;\n' + NOISE + shader.fragmentShader.replace('#include <map_fragment>', 'float polish = 0.4;\n{ float n = 0.55 * bootNoise(vIn * 5.0) + 0.3 * bootNoise(vIn * 16.0) + 0.15 * bootNoise(vIn * 61.0), fine = bootNoise(vIn * 190.0);\n' + body + '}').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(1.0 - polish, 0.14, 1.0);').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb *= mix(0.45, 1.0, smoothstep(0.0, 0.3, vIn.y));');
    };
    material.customProgramCacheKey = () => 'great-boot ' + body.length;
    return lit(material);
  };
  const MUD = `
    float high = 0.34 + 0.62 * (n - 0.35) + 0.16 * sin(vIn.z * 2.3);
    float clean = smoothstep(-0.12, 0.12, vIn.z * 0.8 - 0.55 + 0.9 * (n - 0.5) - (vIn.y - 0.6) * 0.9) * smoothstep(-0.5, -0.1, vIn.x);
    float mud = smoothstep(-0.03, 0.05, high - vIn.y) * (1.0 - clean);
    mud = max(mud, smoothstep(0.66, 0.7, bootNoise(vIn * 13.0)) * smoothstep(1.3, 0.5, vIn.y) * (1.0 - clean));
    float crack = smoothstep(0.05, 0.0, abs(bootNoise(vIn * 24.0) - 0.5)) * mud;
    vec3 earth = mix(vec3(0.09, 0.052, 0.026), vec3(0.26, 0.175, 0.1), smoothstep(0.35, 0.7, n)) * (0.8 + 0.4 * fine) * (1.0 - 0.6 * crack);
`;
  const leather = finish(new THREE.MeshStandardMaterial({ map: colour, bumpMap: how, bumpScale: 9 }), `
    vec3 skinned = texture2D(map, vMapUv).rgb, was = texture2D(bumpMap, vBumpMapUv).rgb;
    vec3 hide = mix(vec3(0.17, 0.075, 0.032), vec3(0.3, 0.15, 0.07), smoothstep(0.3, 0.7, n));
    diffuseColor.rgb = skinned * mix(vec3(1.0), hide * 1.3, was.g) * (0.88 + 0.24 * fine);
    ${MUD}
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.25, 0.19) * 0.7, 0.35 * (1.0 - clean) * smoothstep(0.0, 0.9, vFace.y));
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(1.0, 0.72, clean), earth, mud * 0.95);
    polish = mix(mix(0.36, 0.84, clean), 0.18, mud) * (0.85 + 0.2 * was.b);`);
  const sole = finish(new THREE.MeshStandardMaterial({ color: '#FFFFFF' }), `
    diffuseColor.rgb = vec3(0.075, 0.045, 0.026) * (0.7 + 0.7 * n) * (0.8 + 0.2 * sin(vIn.y * 260.0));
    ${MUD}
    diffuseColor.rgb = mix(diffuseColor.rgb, earth, mud);
    polish = 0.25;`);
  const lining = finish(new THREE.MeshStandardMaterial({ color: '#FFFFFF' }), 'diffuseColor.rgb = vec3(0.19, 0.11, 0.055) * (0.6 + 0.7 * n) * smoothstep(0.7, 1.95, vIn.y);\npolish = 0.15;');
  [leather, sole, lining].forEach((material, kind) => {
    const at = [], face = [], on = [];
    for (const i of index) if (part[i] === kind) { for (let k = 0; k < 3; k += 1) { at.push(position[i * 3 + k] * size); face.push(normal[i * 3 + k]); } on.push(uv[i * 2], uv[i * 2 + 1]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(face, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(on, 2));
    group.add(new THREE.Mesh(g, material));
  });
  // Laces as thick as rope, through brass eyes, and the bow somebody very large tied.
  const pile = heap(group), on = (s, u, grow) => skin('army', s, u, grow / size).map((v) => v * size);
  const rope = std('#B49A6A', { flat: false, rough: 0.92, emissive: '#0A0703' });
  rope.map = rope.bumpMap = canvasTex(64, 64, (pen, w, h) => { pen.fillStyle = '#E8DCC0'; pen.fillRect(0, 0, w, h); for (let k = -2; k < 6; k += 1) { pen.strokeStyle = rgb(60, 40, 18, 0.75); pen.lineWidth = 5; pen.beginPath(); pen.moveTo(k * 16, h); pen.lineTo(k * 16 + 32, 0); pen.stroke(); } });
  rope.map.wrapS = rope.map.wrapT = THREE.RepeatWrapping;
  rope.map.repeat.set(9, 1);
  rope.bumpScale = 4;
  lit(rope);
  const s0 = 3.5, s1 = 7.75, count = 7;
  for (let n = 0; n <= count; n += 1) for (const g of [-1, 1]) {
    const s = mix(s0, s1, n / count), a = on(s, 0.5 + g * 0.074, 0.004), b = on(s, 0.5 + g * 0.074, 0.05), dir = V3(b).sub(V3(a)).normalize();
    const eye = turned([[0.018, 0.004], [0.02, 0.013], [0.027, 0.017], [0.034, 0.013], [0.041, 0]], 16);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    pile.put(brass, eye, a, [e.x, e.y, e.z], [1.15, 1.2, 1.15]);
    if (n === count) continue;
    const to = mix(s0, s1, (n + 1) / count), over = g > 0 ? 0.052 : 0.026;
    pile.put(rope, bent([on(s, 0.5 - g * 0.074, 0.0), on(mix(s, to, 0.12), 0.5 - g * 0.06, 0.024), on(mix(s, to, 0.5), 0.5, over), on(mix(s, to, 0.88), 0.5 + g * 0.06, 0.024), on(to, 0.5 + g * 0.074, 0.0)], 0.0165, 6, 5), [0, 0, 0]);
  }
  const knot = on(s1, 0.5, 0.05), by = ([a, b, c]) => [knot[0] + a, knot[1] + b, knot[2] + c];
  for (const g of [-1, 1]) {
    pile.put(rope, bent([[0, 0, 0], [g * 0.1, 0.07, 0.03], [g * 0.23, 0.05, 0.05], [g * 0.25, -0.05, 0.07], [g * 0.14, -0.08, 0.05], [0, 0, 0.01]].map(by), 0.0165, 14, 6), [0, 0, 0]);
    pile.put(rope, bent([[0, 0, 0.01], [g * 0.07, -0.1, 0.07], [g * 0.1, -0.27, 0.15], [g * 0.17, -0.42, 0.27]].map(by), 0.0165, 7, 6), [0, 0, 0]);
  }
  pile.put(rope, new THREE.SphereGeometry(0.034, 10, 6), knot, [0, 0, 0], [1.3, 0.9, 1]);
  for (const g of [-1, 1]) pile.put(rope, bent([on(s1, 0.5 + g * 0.074, 0.0), on(s1, 0.5 + g * 0.045, 0.034), knot], 0.0165, 4, 5), [0, 0, 0]);
  sewn({ pile, lit, size, brass });
  // The ladder up its side, and what it was being cleaned with.
  const rails = [-0.19, 0.19];
  const lean = (t, s) => [-1.0 + 0.55 * t, 2.3 * t, -0.18 + s];
  for (const s of rails) pile.put(pale, timber([lean(0, s), lean(1, s)], 0.045, 0.07, { c: 0.01, ends: true }), [0, 0, 0]);
  for (let k = 1; k < 8; k += 1) { const c = lean(k / 8, 0); pile.put(pale, new THREE.CylinderGeometry(0.016, 0.016, 0.38, 7, 1, true).rotateX(Math.PI / 2), c); }
  const tin = turned([[0.0, 0], [0.13, 0], [0.135, 0.01], [0.135, 0.09], [0.128, 0.094], [0.12, 0.075], [0, 0.072]], 18), wax = lit(std('#5A2A10', { flat: false, rough: 0.3 })), paint = lit(std('#8E2A1E', { flat: false, rough: 0.35, metal: 0.3 }));
  pile.put(paint, tin, [0.62, 0.0, 1.05]);
  pile.put(wax, new THREE.CylinderGeometry(0.12, 0.12, 0.01, 24), [0.62, 0.078, 1.05]);
  pile.put(paint, turned([[0.14, 0], [0.142, 0.03], [0.135, 0.036], [0, 0.034]], 18), [0.76, 0.1, 1.17], [0.2, 0, 1.15]);
  // A yard broom does for a brush.
  pile.put(pale, new THREE.CylinderGeometry(0.014, 0.016, 1.5, 10), [0.5, 0.79, 0.2], [0.18, 0, 0.09]);
  pile.put(oak, timber([[0.38, 0.09, 0.05], [0.72, 0.09, 0.05]], 0.09, 0.05, { c: 0.012, ends: true }), [0, 0, 0]);
  const bristle = lit(std('#3A2A1A', { flat: false, rough: 0.95 }));
  for (let k = 0; k < 9; k += 1) pile.put(bristle, new THREE.CylinderGeometry(0.013, 0.021, 0.08, 6, 1, true), [0.4 + k * 0.0375, 0.035, 0.05 + 0.012 * Math.sin(k * 7)], [0.12 * Math.sin(k * 5), 0, 0.1 * Math.cos(k * 3)]);
  // Down inside, where only the balcony looks: a cushion, a rug, a book left open. Somebody reads here.
  const down = lit(std('#7A2A34', { flat: false, rough: 0.85 }));
  pile.put(down, new THREE.SphereGeometry(0.27, 14, 7), [0, 1.28, 0.0], [0, 0, 0], [1.0, 0.34, 1.18]);
  const read = stock('kitchen');
  read.open({ at: [0.03, 1.366, 0.04], turn: 0.5, wide: 0.27, high: 0.19, thick: 0.022 });
  read.done(group, { light: lit, glow: 0.05 });
  pile.done();
  const on2 = (a, b) => { const v = new THREE.Vector3(a, 0, b).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn); return [v.x + x, v.z + z]; };
  blot.put(...on2(0, 0.45), 1.25, 2.9, turn);
  blot.put(...on2(0, 0.45), 0.95, 2.6, turn);
}

///////////////
// Coats
///////////////

// A coat hung by its neck from a peg on a wall behind it, the peg at the origin and its front to +z:
// all its weight hangs from one place, so it drops in folds that open toward the hem.
function coat(k, { long, shoulder, hem, deep, loose = 1, sleeve = 0.62 }) {
  const wave = (a, t) => loose * step(0.02, 0.7, t) * (0.16 * Math.abs(Math.sin(a * 4 + k * 2 + 0.7 * t)) + 0.09 * Math.sin(a * 7 - k + 2.2 * t) - 0.12);
  const body = sheet(10, 28, (v, u) => {
    const t = v ** 1.25, a = Math.PI + u * TAU, c = Math.cos(a), s = Math.sin(a);
    const neck = step(-0.02, 0.085, t), wide = mix(0.05, shoulder, neck) + (hem - shoulder) * step(0.12, 1, t), thick = mix(0.05, 0.1, neck) + (deep - 0.1) * step(0.12, 1, t);
    const f = 1 + wave(a, t), drop = 0.075 * Math.abs(s) ** 1.6 * neck * (1 - 0.6 * t);
    const fold = loose * 0.055 * step(0.05, 0.75, t) * (Math.abs(Math.sin(a * 5.5 + k + 0.6 * t)) ** 0.7 - 0.6);
    const lap = c > 0.9 ? 0.012 : 0;                                                            // one front laid over the other
    return [wide * s * f, -t * long - drop + 0.02 * Math.sin(a * 4 + k) * t, 0.045 + thick * (c < 0 ? 0.42 * c * f : 0.9 * c * f) + lap * (s > 0 ? 1 : 0) + Math.max(0, c) * fold];
  }, (i, j) => [(j / 28) * (hem + deep) * 3, (i / 10) * long], true);
  const arms = [-1, 1].map((s) => sheet(6, 8, (t, u) => {
    const a = Math.PI + u * TAU, r = (0.08 - 0.022 * t) * (0.62 + 0.38 * step(0, 0.16, t)) * (1 + 0.16 * Math.sin(a * 2 + t * 13 + s * 2 + k) * Math.sin(t * 3.1) + 0.07 * Math.sin(t * 31 + a) * step(0.25, 0.5, t));
    const out = shoulder * (0.8 + 0.24 * Math.sin(t * 2.0)) + 0.012 * t;
    return [s * out + r * Math.sin(a) * 0.82, -0.075 - t * sleeve - 0.05 * Math.sin(t * 1.6), 0.07 + 0.06 * Math.sin(t * 2.4 + 0.4 * s) + r * Math.cos(a)];
  }, (i, j) => [(j / 8) * 0.45, (i / 6) * sleeve], true));
  const collar = sheet(3, 12, (t, u) => { const a = Math.PI + u * TAU, r = 0.07 + 0.05 * Math.sin(t * 2.6); return [r * Math.sin(a) * 1.15, 0.03 - 0.1 * t ** 1.5 + 0.018 * Math.cos(a), 0.05 + r * Math.cos(a) * 0.85]; }, (i, j) => [j / 40, i / 40], true);
  return { body, arms, collar };
}
const twill = () => canvasTex(256, 256, (pen, w, h) => {
  pen.fillStyle = '#D8D2C8';
  pen.fillRect(0, 0, w, h);
  for (let k = -64; k < 64; k += 1) { pen.strokeStyle = k % 2 ? rgb(30, 22, 14, 0.24) : rgb(255, 250, 240, 0.2); pen.lineWidth = 2; pen.beginPath(); pen.moveTo(k * 4, h); pen.lineTo(k * 4 + h, 0); pen.stroke(); }
  for (let k = 0; k < 500; k += 1) { pen.fillStyle = k % 2 ? rgb(30, 20, 10, 0.12) : rgb(255, 250, 240, 0.12); pen.fillRect(scatter(k * 3) * w, scatter(k * 5) * h, 2 + 5 * scatter(k), 1.4); }
});

function coats({ room, lit, timber, pile, blot, brass, oak, pale, dark, boots, plain }) {
  const z = -13.9, y = 1.98, cloth = twill();
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  cloth.repeat.set(5, 5);
  const woven = (color, rough = 0.94, bump = 1.2) => { const m = std(color, { flat: false, rough, side: THREE.DoubleSide }); m.map = m.bumpMap = cloth; m.bumpScale = bump; return lit(m); };
  pile.put(oak, timber([[-7.5, y, z - 0.04], [-0.9, y, z - 0.04]], 0.05, 0.16, { c: 0.012 }), [0, 0, 0]);
  pile.put(pale, timber([[-7.5, y + 0.3, z + 0.1], [-0.9, y + 0.3, z + 0.1]], 0.34, 0.032, { c: 0.008 }), [0, 0, 0]);
  for (const x of [-7.3, -5.4, -3.6, -1.9, -1.1]) pile.put(brass, bent([[x, y + 0.02, z - 0.01], [x, y + 0.1, z + 0.12], [x, y + 0.27, z + 0.24]], 0.009, 4, 4), [0, 0, 0]);
  const pegs = [-7.1, -6.35, -5.55, -4.75, -3.95, -3.15, -2.35, -1.55];
  for (const x of pegs) pile.put(brass, bent([[x, y, z - 0.02], [x, y - 0.01, z + 0.07], [x, y + 0.03, z + 0.1], [x, y + 0.055, z + 0.095]], 0.0095, 4, 5), [0, 0, 0]);
  for (const x of [-2.8, -2.42]) pile.put(brass, bent([[x, y, z - 0.02], [x, y - 0.015, z + 0.09], [x, y - 0.005, z + 0.17], [x, y + 0.045, z + 0.19]], 0.0095, 4, 5), [0, 0, 0]);   // two longer ones, for the scarf
  // Two made here: a fisherman's oilskin, still wet, and a long one with a cape.
  const wet = std('#D9A21E', { flat: false, rough: 0.26, side: THREE.DoubleSide, emissive: '#140C00' });
  lit(wet);
  const hang = (k, x, material, trim, how) => {
    const { body, arms, collar } = coat(k, how), at = [x, y - 0.01, z + 0.03], tilt = [0, 0.1 * Math.sin(k * 3), 0.02 * Math.sin(k * 5)];
    for (const g of [body, ...arms]) pile.put(material, g, at, tilt);
    pile.put(trim, collar, at, tilt);
    blot.put(x, -13.75, 0.9, 0.6);
    return (px, py, pz) => new THREE.Vector3(px, py, pz).applyEuler(new THREE.Euler(...tilt)).add(V3(at)).toArray();
  };
  {
    const at = hang(1, pegs[1], wet, woven('#4E3420'), { long: 1.32, shoulder: 0.23, hem: 0.36, deep: 0.17, loose: 0.8 });
    for (let k = 0; k < 4; k += 1) { pile.put(brass, new THREE.BoxGeometry(0.075, 0.02, 0.012), at(0.02, -0.32 - k * 0.2, [0.163, 0.17, 0.182, 0.202][k])); }
    const tweed = woven('#5C5648'), cape = hang(7, pegs[7], tweed, tweed, { long: 1.46, shoulder: 0.24, hem: 0.4, deep: 0.2, loose: 1.15 });
    pile.put(tweed, sheet(4, 24, (t, u) => { const a = Math.PI + u * TAU, f = 1 + t * 0.09 * Math.sin(a * 7 + 1), r = 0.1 + 0.27 * Math.sin(Math.min(1, t * 1.25) * 1.5); return cape(r * Math.sin(a) * f, -0.03 - 0.42 * t ** 1.3 - 0.05 * Math.abs(Math.sin(a)), 0.05 + (0.08 + 0.17 * t) * Math.cos(a) * (Math.cos(a) < 0 ? 0.4 : 1) * f); }, (i, j) => [j / 14, i / 14], true), [0, 0, 0]);
  }
  // The rest are the wardrobe's own, or at the lowest level more of these.
  const rest = [['duster', 0, '#FFFFFF'], ['greatcoat', 2, '#5E6650'], ['smoking', 3, '#FFFFFF'], ['tailcoat', 5, '#56688A'], ['brocade', 6, '#8E9AB8'], ['hussar', 4, '#FFFFFF']];
  if (plain) rest.filter(([, n]) => n !== 3 && n !== 5 && n !== 0).forEach(([, n, color], k) => hang(n * 3 + 2, pegs[n], woven(color === '#FFFFFF' ? ['#6E4A2C', '#7A3A34', '#3E4A3A'][k % 3] : color), woven('#3A2A1E'), { long: 1.1 + 0.3 * scatter(k), shoulder: 0.23, hem: 0.34, deep: 0.17 }));
  else for (const [name, n, color] of rest) {
    loadProp(name).then((prop) => {
      const material = prop.material.clone();
      material.color.set(color);
      lit(material);
      const mesh = placed(prop, [new THREE.Matrix4().compose(new THREE.Vector3(pegs[n], y + 0.05, z + 0.13), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.12 * Math.sin(n * 4), 0.015 * Math.sin(n * 7))), new THREE.Vector3(1, 1, 1))], material);
      room.add(mesh);
    }).catch(() => {});                                 // a peg may stand empty
    blot.put(pegs[n], -13.75, 0.9, 0.6);
  }
  // A long scarf over two pegs, hats on the shelf, and a settle to pull boots on by.
  const stripes = canvasTex(64, 512, (pen, w, h) => { let q = 0, k = 0; const inks = ['#6E2A4A', '#C8A05A', '#8E4A20', '#6A6A66', '#A82E1E', '#5E5A2E', '#D8B878', '#4A2432', '#B0682A']; while (q < h) { const b = 8 + 30 * scatter(k * 3.7); pen.fillStyle = inks[(k * 4 + Math.floor(scatter(k) * 2)) % 9]; pen.fillRect(0, q, w, b + 1); q += b; k += 1; } pen.fillStyle = rgb(16, 8, 4, 0.2); for (let r = 0; r < h; r += 3) pen.fillRect(0, r, w, 1); for (let c = 0; c < w; c += 4) pen.fillRect(c, 0, 1.4, h); });
  const scarf = std('#E8E0D8', { flat: false, rough: 0.96, side: THREE.DoubleSide });
  scarf.map = scarf.bumpMap = stripes;
  scarf.bumpScale = 2;
  lit(scarf);
  const line = new THREE.CatmullRomCurve3([[-2.86, 0.95, 0.2], [-2.82, 1.6, 0.2], [-2.8, 1.99, 0.13], [-2.6, 1.84, 0.17], [-2.42, 1.99, 0.16], [-2.38, 1.5, 0.27], [-2.42, 0.62, 0.26]].map(([a, b, c]) => new THREE.Vector3(a, b, z + c)));
  pile.put(scarf, sheet(30, 4, (t, u) => { const p = line.getPoint(t), d = line.getTangent(t), w = 0.19 - 0.07 * Math.exp(-(((t - 0.48) / 0.16) ** 2)); return [p.x + d.y * (u - 0.5) * w, p.y - d.x * (u - 0.5) * w, p.z + 0.028 * Math.sin(u * 5.5 + t * 6) * (0.4 + t) + 0.02 * Math.cos((u - 0.5) * 3)]; }, (i, j) => [j / 4, i / 30]), [0, 0, 0]);
  const felt = (color, rough = 0.85) => lit(std(color, { flat: false, rough, side: THREE.DoubleSide }));
  const hat = (material, band, x, [crown, tall, brim, curl]) => {
    const top = y + 0.316;
    pile.put(material, turned([[brim, 0.012 + curl], [brim * 0.8, 0.004], [crown * 1.03, 0.008], [crown * 0.99, tall * 0.5], [crown * 0.93, tall * 0.9], [crown * 0.8, tall], [crown * 0.4, tall * 0.97], [0, tall * 0.93]], 16), [x, top, z + 0.13], [0, 0, 0], [0.92, 1, 1.08]);
    pile.put(band, turned([[crown * 1.045, 0.012], [crown * 1.02, 0.05]], 18), [x, top, z + 0.13], [0, 0, 0], [0.92, 1, 1.08]);
  };
  hat(felt('#4A3022'), felt('#1E1410'), -6.7, [0.095, 0.12, 0.165, 0.012]);
  hat(felt('#D8BE84'), felt('#8E2A20'), -5.1, [0.095, 0.085, 0.15, 0]);
  hat(felt('#A02A1C', 0.7), felt('#A02A1C', 0.7), -3.3, [0.088, 0.14, 0.089, 0]);
  hat(felt('#201C1C', 0.4), felt('#100C0C'), -1.45, [0.095, 0.17, 0.15, 0.014]);
  for (const [a, b] of [[-6.0, -3.0]]) {
    pile.put(pale, timber([[a, 0.44, -13.42], [(a + b) / 2, 0.434, -13.42], [b, 0.44, -13.42]], 0.36, 0.05, { c: 0.014, ends: true }), [0, 0, 0]);
    for (const x of [a + 0.2, (a + b) / 2, b - 0.2]) pile.put(oak, timber([[x, 0, -13.42], [x, 0.42, -13.42]], 0.05, 0.32, { c: 0.01 }), [0, 0, 0]);
    blot.put((a + b) / 2, -13.4, 3.5, 0.9);
  }
}

///////////////
// The cobbler's corner, the lamps, and things about the floor
///////////////

function cobbler({ lit, timber, pile, blot, oak, pale, dark, iron, brass, boots, lampAt, glow }) {
  const X = -7.3, D = 5.5, top = 0.82, put = (m, g, p, turn, size) => pile.put(m, g, p, turn, size);
  put(pale, timber([[X, top - 0.035, -D - 1.15], [X, top - 0.04, -D], [X, top - 0.035, -D + 1.15]], 0.64, 0.07, { c: 0.014, ends: true }), [0, 0, 0]);
  for (const d of [-1.02, 1.02]) for (const x of [-0.25, 0.25]) put(oak, timber([[X + x, 0, -D - d], [X + x, top - 0.07, -D - d]], 0.075, 0.075, { c: 0.012 }), [0, 0, 0]);
  put(oak, timber([[X, 0.22, -D - 1.02], [X, 0.22, -D + 1.02]], 0.52, 0.035, { c: 0 }), [0, 0, 0]);
  put(oak, timber([[X + 0.28, 0.67, -D - 1.0], [X + 0.28, 0.67, -D + 1.0]], 0.03, 0.15, { c: 0.006 }), [0, 0, 0]);
  for (const d of [-0.6, 0, 0.6]) put(brass, turned([[0.008, 0], [0.019, 0.02], [0, 0.034]], 10), [X + 0.295, 0.67, -D - d], [0, 0, -Math.PI / 2]);
  blot.put(X, -D, 1.2, 2.8);
  // The wall behind: a board of tools, and a shelf of wooden feet.
  put(dark, timber([[-7.96, 1.45, -D - 1.1], [-7.96, 1.45, -D + 1.1]], 0.04, 0.72, { c: 0.01 }), [0, 0, 0]);
  const steel = lit(metal(std('#9A9A9E', { flat: false, rough: 0.3, metal: 0.8, emissive: '#0C0C0E' })));
  const hung = Array.from({ length: 9 }, (_, k) => ({ d: D - 0.92 + k * 0.17 + (k > 4 ? 0.42 : 0), y: 1.7 - 0.05 * (k % 2), l: 0.15 + 0.09 * scatter(k * 3), hammer: k === 2 || k === 7 }));
  const drawn = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  drawn.map = canvasTex(512, 160, (pen, w, h) => {                                              // each tool's place drawn round in white, for whoever puts it back
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = rgb(170, 150, 118, 0.5);
    pen.lineWidth = 2.4;
    const X2 = (d) => (0.5 + (d - D) / 2.2) * w, Y2 = (y) => (0.5 - (y - 1.45) / 0.72) * h;
    pen.beginPath(); pen.ellipse(X2(D + 0.02), Y2(1.6), 26, 16, 0, 0, TAU); pen.stroke();         // one has not been put back in a long while
  });
  put(drawn, new THREE.PlaneGeometry(2.2, 0.72).rotateY(Math.PI / 2), [-7.937, 1.45, -D]);
  tools({ pile, steel, pale, oak, brass, dark }, -7.94, hung);
  benchTop({ pile, lit, pale, oak, iron, brass, steel }, X, D, top);
  // The top itself: knife cuts, wax, dye, rings where tins have stood, a pattern half cut out.
  const used = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  used.map = canvasTex(1024, 288, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let k = 0; k < 90; k += 1) { const x = scatter(k * 3) * w, y = scatter(k * 5) * h, l = 20 + 90 * scatter(k * 7), a = scatter(k * 11) * 3; pen.strokeStyle = k % 3 ? rgb(16, 9, 5, 0.3) : rgb(150, 120, 84, 0.16); pen.lineWidth = 1.3; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); pen.stroke(); }
    for (let k = 0; k < 16; k += 1) { const x = scatter(k * 13) * w, y = scatter(k * 17) * h, r = 14 + 50 * scatter(k * 19), g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, [rgb(20, 10, 5, 0.5), rgb(46, 14, 8, 0.4), rgb(10, 12, 20, 0.45)][k % 3]); g.addColorStop(1, rgb(10, 6, 4, 0)); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let k = 0; k < 7; k += 1) { pen.strokeStyle = rgb(24, 12, 6, 0.45); pen.lineWidth = 2.5; pen.beginPath(); pen.arc(scatter(k * 23) * w, scatter(k * 29) * h, 17, scatter(k) * 6, scatter(k) * 6 + 4.6); pen.stroke(); }
    pen.translate(690, 170);
    pen.rotate(0.35);
    for (const [ink, s] of [['#1A0D06', 1.06], ['#5E3216', 1]]) { pen.fillStyle = ink; pen.beginPath(); pen.moveTo(-92 * s, -26 * s); pen.bezierCurveTo(-30 * s, -52 * s, 50 * s, -48 * s, 86 * s, -18 * s); pen.bezierCurveTo(98 * s, 8 * s, 80 * s, 34 * s, 40 * s, 36 * s); pen.bezierCurveTo(-10 * s, 34 * s, -60 * s, 12 * s, -92 * s, 22 * s); pen.fill(); }
    pen.strokeStyle = rgb(214, 184, 140, 0.8);
    pen.lineWidth = 1.4;
    pen.setLineDash([5, 4]);
    pen.beginPath(); pen.moveTo(-80, -18); pen.bezierCurveTo(-30, -42, 46, -38, 76, -14); pen.stroke();
    pen.setLineDash([]);
  });
  put(used, new THREE.PlaneGeometry(2.24, 0.62).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), [X, top + 0.0015, -D]);
  put(oak, timber([[-7.84, 1.93, -D - 1.1], [-7.84, 1.93, -D + 1.1]], 0.3, 0.03, { c: 0.006 }), [0, 0, 0]);
  const last = lit(std('#A5835A', { flat: false, rough: 0.66 }));
  const wooden = (() => { const { position, index, part } = shaped('brogue', 2, false), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2)); g.setIndex(index.filter((_, i) => part[index[Math.floor(i / 3) * 3]] === 0)); g.computeVertexNormals(); return g; })();
  for (let k = 0; k < 6; k += 1) { const d = D - 0.95 + k * 0.33 + 0.05 * scatter(k); for (const s of [-1, 1]) if (scatter(k * 7 + s) > 0.18) put(last, wooden, [-7.86, 1.945, -d - s * 0.06], [0, Math.PI / 2 + 0.2 * Math.sin(k * 5 + s), 0], [s * 0.94, 0.94, 0.94].map(Math.abs)); }
  // On the bench: an iron foot with a boot on it, one half made, threads, tins, a hide half unrolled, tea gone cold.
  put(iron, bent([[X + 0.12, top, -D], [X + 0.12, top + 0.3, -D], [X + 0.125, top + 0.4, -D]], 0.018, 5, 8), [0, 0, 0]);
  put(iron, turned([[0.09, 0], [0.085, 0.014], [0.03, 0.03], [0.02, 0.045]], 20), [X + 0.12, top, -D]);
  boots.put({ make: 'army', at: [X + 0.12, top + 0.52, -D + 0.01], yaw: 0.5, pitch: Math.PI, dye: '#4C3A27', shade: 1 });
  boots.put({ make: 'riding', at: [X - 0.08, top, -D + 0.55], yaw: 1.1, dye: '#2C1B11', gloss: 1.2 });
  boots.put({ make: 'riding', right: 1, at: [X + 0.2, top + 0.055, -D + 0.98], yaw: 1.75, roll: -1.52, dye: '#2C1B11', gloss: 1.2 });
  ['#8E2A20', '#2A4A6E', '#D8C89A', '#2A2A26', '#C88A2A'].forEach((ink, k) => {
    const at = [X - 0.2 + 0.03 * Math.sin(k * 5), top, -D - 0.28 - k * 0.075];
    put(pale, turned([[0.026, 0], [0.026, 0.007], [0.01, 0.011], [0.026, 0.053], [0.026, 0.06], [0, 0.06]], 9), at);
    put(lit(std(ink, { flat: false, rough: 0.8 })), turned([[0.018, 0.008], [0.024, 0.03], [0.018, 0.052]], 10), at);
  });
  const hide = lit(std('#8A5228', { flat: false, rough: 0.5, side: THREE.DoubleSide }));
  put(hide, sheet(18, 3, (t, u) => { const roll = t < 0.45 ? null : (t - 0.45) * 17; const w = (u - 0.5) * 0.34; return roll === null ? [X - 0.12 + 0.36 * (t / 0.45) - 0.02, top + 0.005 + 0.004 * Math.sin(t * 30), -D - 0.92 + w] : [X + 0.22 + (0.036 - 0.0018 * roll) * Math.sin(roll), top + 0.041 - (0.036 - 0.0018 * roll) * Math.cos(roll), -D - 0.92 + w]; }), [0, 0, 0]);
  const cup = lit(std('#E8E2D2', { flat: false, rough: 0.2 })), tea = lit(std('#4A2410', { flat: false, rough: 0.12 }));
  put(cup, turned([[0.024, 0], [0.036, 0.01], [0.042, 0.075], [0.038, 0.075], [0.034, 0.014], [0, 0.012]], 24), [X + 0.2, top, -D + 0.28]);
  put(tea, new THREE.CircleGeometry(0.037, 20).rotateX(-Math.PI / 2), [X + 0.2, top + 0.058, -D + 0.28]);
  put(cup, bent([[X + 0.2, top + 0.062, -D + 0.32], [X + 0.2, top + 0.055, -D + 0.35], [X + 0.2, top + 0.025, -D + 0.345], [X + 0.2, top + 0.02, -D + 0.316]], 0.005, 8, 6), [0, 0, 0]);
  // The stool pushed back from it.
  const sx = -6.72, sd = 5.75;
  put(hide, turned([[0.0, 0.57], [0.14, 0.565], [0.17, 0.545], [0.17, 0.53], [0.14, 0.52]].reverse(), 24), [sx, 0, -sd]);
  for (let k = 0; k < 3; k += 1) { const a = 0.4 + (k * TAU) / 3; put(oak, new THREE.CylinderGeometry(0.014, 0.02, 0.54, 10), [sx + 0.13 * Math.sin(a), 0.265, -sd + 0.13 * Math.cos(a)], [0.16 * Math.cos(a), 0, -0.16 * Math.sin(a)]); }
  blot.put(sx, -sd, 0.55, 0.55);
  lantern({ lit, pile, brass, iron, glow }, lampAt, { hook: 2.86 });
}

// A storm lantern about its flame at (x, y, z), hung by its bail from a chain or hook at height hook.
let glass = null;
function lantern({ lit, pile, brass, iron, glow }, [x, y, z], { hook, plainly = false } = {}) {
  glass ??= new WeakMap();
  if (!glass.has(lit)) { const m = std('#FFE8C0', { flat: false, rough: 0.05, opacity: 0.3, side: THREE.DoubleSide, emissive: '#FF9A3C', ei: 0.55 }); m.depthWrite = false; glass.set(lit, lit(m)); }
  const at = [x, y, z], sides = plainly ? 8 : 12, part = (m, full, less) => pile.put(m, turned(plainly ? less : full, sides), at);
  part(brass, [[0.04, -0.15], [0.085, -0.146], [0.092, -0.13], [0.086, -0.1], [0.06, -0.085], [0.04, -0.075]], [[0.0, -0.15], [0.09, -0.14], [0.08, -0.1], [0.04, -0.075]]);
  part(glass.get(lit), [[0.038, -0.075], [0.06, -0.035], [0.066, 0.005], [0.056, 0.05], [0.042, 0.085]], [[0.038, -0.075], [0.066, 0.0], [0.042, 0.085]]);
  part(brass, [[0.044, 0.083], [0.062, 0.095], [0.04, 0.115], [0.042, 0.14], [0.05, 0.146], [0.03, 0.168], [0, 0.172]], [[0.062, 0.085], [0.04, 0.12], [0.046, 0.146], [0, 0.172]]);
  pile.put(glow, new THREE.SphereGeometry(0.014, plainly ? 5 : 10, plainly ? 3 : 7), [x, y - 0.018, z], [0, 0, 0], [1.1, 2.7, 0.8]);
  if (!plainly) for (const s of [-1, 1]) pile.put(brass, bent([[s * 0.078, -0.12, 0], [s * 0.1, -0.05, 0], [s * 0.098, 0.06, 0], [s * 0.05, 0.13, 0]].map(([a, b, c]) => [x + a, y + b, z + c]), 0.0065, 8, 5), [0, 0, 0]);
  pile.put(brass, new THREE.CylinderGeometry(0.008, 0.045, 0.03, plainly ? 4 : 8, 1, true), [x, y - 0.066, z]);   // the burner the flame stands on
  if (hook === undefined) return;
  pile.put(iron, new THREE.TorusGeometry(0.085, 0.0035, 3, plainly ? 7 : 12, Math.PI), [x, y + 0.1, z]);
  if (hook - y > 0.2) pile.put(iron, new THREE.CylinderGeometry(0.004, 0.004, hook - y - 0.18, 5), [x, (hook + y + 0.18) / 2, z]);
}

// Everything, set about. Returns what moves: idle(t).
export function furnish(kit) {
  const { room, lit, own, timber, pile, blot, boots, places, iron, brass, oak, pale, plain } = kit;
  const glow = basic('#FFD48A');
  glow.color.multiplyScalar(2.2);
  const all = { ...kit, glow };
  stove(all, places.stove, places.out);
  great(all, places.great);
  coats(all);
  cobbler({ ...all, lampAt: places.bench });
  lantern(all, places.passage, { hook: 2.36 });
  lantern(all, places.pegs, { hook: 2.86 });
  lantern(all, places.upper, { hook: 5.24 });
  pile.put(brass, turned([[0.05, -0.01], [0.045, 0.004], [0.02, 0.012]], 16), [places.upper[0], 5.23, places.upper[2]]);

  // Six lanterns on a cartwheel, hung on chains over the hall; it turns a very little.
  const wheel = new THREE.Group(), [wx, wy, wz] = places.wheel;
  wheel.position.set(wx, 0, wz);
  room.add(wheel);
  {
    const hung = heap(wheel), kit2 = { ...all, pile: hung }, rim = Array.from({ length: 25 }, (_, k) => [0.78 * Math.cos((k / 24) * TAU), wy + 0.3, 0.78 * Math.sin((k / 24) * TAU)]);
    hung.put(oak, timber(rim, 0.09, 0.075, { c: 0 }), [0, 0, 0]);
    hung.put(iron, new THREE.CylinderGeometry(0.828, 0.828, 0.045, 32, 1, true), [0, wy + 0.3, 0]);
    hung.put(oak, turned([[0.05, -0.11], [0.1, -0.08], [0.115, 0], [0.1, 0.08], [0.05, 0.11], [0, 0.115]], 12), [0, wy + 0.3, 0]);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * TAU, c = Math.cos(a), s = Math.sin(a);
      hung.put(oak, timber([[0.09 * c, wy + 0.3, 0.09 * s], [0.75 * c, wy + 0.3, 0.75 * s]], 0.045, 0.045, { c: 0 }), [0, 0, 0]);
      lantern(kit2, [0.78 * c, wy, 0.78 * s], { hook: wy + 0.26, plainly: true });
      if (k % 2) hung.put(iron, bent([[0.76 * c, wy + 0.34, 0.76 * s], [0.38 * c, wy + 0.86, 0.38 * s], [0, wy + 1.42, 0]], 0.008, 4, 4), [0, 0, 0]);
    }
    hung.put(iron, new THREE.CylinderGeometry(0.011, 0.011, 1.8, 6), [0, wy + 2.3, 0]);              // up to a beam laid across for it
    hung.done();
    pile.put(oak, timber([[-4.75, wy + 2.71, wz], [-1.25, wy + 2.71, wz]], 0.14, 0.15, { c: 0.015 }), [0, 0, 0]);
  }

  // The ladder on the tall rack by the way in, hooked over a brass rail that runs its length.
  {
    const foot = [-2.6, 0, -4.12], head = [-2.6, 5.0, -3.5], at = (t, s) => [foot[0] + s, 5.0 * t, mix(foot[2], head[2], t)];
    for (const s of [-0.21, 0.21]) pile.put(pale, timber([at(0, s), at(1, s)], 0.045, 0.075, { c: 0.012, ends: true }), [0, 0, 0]);
    for (let k = 1; k < 17; k += 1) pile.put(pale, new THREE.CylinderGeometry(0.0165, 0.0165, 0.42, 5, 1, true).rotateZ(Math.PI / 2), at(k / 17, 0));
    pile.put(brass, new THREE.CylinderGeometry(0.014, 0.014, 7.1, 10).rotateZ(Math.PI / 2), [-2.6, 4.9, -3.46]);
    for (const x of [-6.0, -4.2, -1.4, 0.8]) pile.put(brass, new THREE.CylinderGeometry(0.009, 0.009, 0.12, 8).rotateX(Math.PI / 2), [x, 4.9, -3.41]);
    blot.put(-2.6, -4.0, 0.8, 0.8);
  }

  // By the way in: a drainpipe of umbrellas and sticks, and skis nobody has claimed.
  {
    const x = 1.5, z = -3.28, clay = lit(std('#8E5A38', { flat: false, rough: 0.55 }));
    pile.put(clay, turned([[0.15, 0], [0.155, 0.02], [0.14, 0.04], [0.14, 0.46], [0.165, 0.48], [0.165, 0.56], [0.145, 0.565], [0.128, 0.52], [0.125, 0.06]], 20), [x, 0, z]);
    blot.put(x, z, 0.65, 0.65);
    [['#201E22', -0.05, 0.02, 0.1, -0.05], ['#A81E1C', 0.05, 0.04, -0.09, 0.08], ['#5E6A3A', 0.0, -0.06, 0.04, 0.13]].forEach(([ink, dx, dz, lean, back], k) => {
      const silk = lit(std(ink, { flat: false, rough: 0.55 })), turn = new THREE.Euler(back, k * 2, lean), m = new THREE.Matrix4().makeRotationFromEuler(turn).setPosition(x + dx, 0.06, z + dz), on = (a, b, c = 0) => new THREE.Vector3(a, b, c).applyMatrix4(m).toArray();
      pile.put(silk, sheet(4, 16, (t, u) => { const a = u * TAU, r = (0.008 + 0.036 * Math.sin(Math.min(1, t * 1.15) * 2.75) ** 0.8) * (1 + 0.24 * Math.cos(a * 8 + t * 4)); return on(r * Math.sin(a), 0.74 - 0.68 * t, r * Math.cos(a)); }, undefined, true), [0, 0, 0]);
      pile.put(oak, bent([on(0, 0.72), on(0, 0.86), on(0, 0.92), on(0.03, 0.965), on(0.07, 0.96), on(0.085, 0.91)], 0.011, 8, 5), [0, 0, 0]);
    });
    for (const [a, lean] of [[1.86, 0.02], [1.74, -0.03]]) pile.put(pale, timber([[a, 0, -3.16], [a + lean * 0.5, 0.9, -3.12], [a + lean, 1.9, -3.1], [a + lean, 2.02, -3.16], [a + lean, 2.1, -3.26]], 0.085, 0.018, { c: 0.004, ends: true }), [0, 0, 0]);
  }

  // Under a leak in the roof, a bucket; the drop falls, and the rings go out.
  const [bx, bz] = places.bucket;
  const zinc = lit(metal(std('#8E979C', { flat: false, rough: 0.34, metal: 0.7, emissive: '#0A0C0E' })));
  pile.put(zinc, turned([[0.103, 0], [0.112, 0.003], [0.113, 0.016], [0.108, 0.02], [0.12, 0.085], [0.126, 0.09], [0.123, 0.098], [0.135, 0.17], [0.141, 0.175], [0.138, 0.183], [0.146, 0.25], [0.154, 0.258], [0.155, 0.266], [0.147, 0.268], [0.138, 0.25], [0.104, 0.012]], 40), [bx, 0, bz]);
  for (const s of [-1, 1]) { pile.put(zinc, new THREE.CylinderGeometry(0.022, 0.022, 0.008, 14).rotateZ(Math.PI / 2), [bx + s * 0.147, 0.235, bz]); }
  pile.put(pale, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 10).rotateZ(Math.PI / 2), [bx, 0.15, bz + 0.17]);
  pile.put(zinc, bent([[bx - 0.146, 0.235, bz], [bx - 0.12, 0.18, bz + 0.12], [bx, 0.15, bz + 0.17], [bx + 0.12, 0.18, bz + 0.12], [bx + 0.146, 0.235, bz]], 0.004, 14, 6), [0, 0, 0]);
  blot.put(bx, bz, 0.5, 0.5);
  const drip = { value: 0 };
  const pool = lit(std('#10181C', { flat: false, rough: 0.06, emissive: '#04080A' }));
  const pooled = pool.onBeforeCompile;
  pool.onBeforeCompile = (shader, renderer) => { pooled.call(pool, shader, renderer); shader.uniforms.drip = drip; shader.fragmentShader = 'uniform float drip;\n' + shader.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec2 q = vInRoom.xz - vec2(' + bx.toFixed(3) + ', ' + bz.toFixed(3) + '); float d = length(q), w = sin(d * 190.0 - drip * 26.0) * exp(-drip * 2.2) * smoothstep(drip * 0.5, drip * 0.5 - 0.03, d); normal = normalize(normal + (viewMatrix * vec4(inverse(mat3(toRoom)) * vec3(q.x, 0.0, q.y) / max(d, 0.01) * w * 0.5, 0.0)).xyz); }'); };
  const key = pool.customProgramCacheKey();
  pool.customProgramCacheKey = () => key + ' drip';
  pile.put(pool, new THREE.CircleGeometry(0.13, 28).rotateX(-Math.PI / 2), [bx, 0.19, bz]);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), basic('#9FB8D0'));
  drop.scale.y = 1.7;
  room.add(drop);

  fittings({ ...kit, ...places.measures });

  // Bootprints, wet from the door to the fire and to the great boot.
  {
    const print = basic('#160E07', { opacity: 1, depthWrite: false });
    print.map = canvasTex(64, 128, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      pen.fillStyle = rgb(20, 12, 6, 0.78);
      pen.beginPath(); pen.ellipse(w * 0.5, h * 0.32, w * 0.34, h * 0.27, 0, 0, TAU); pen.fill();
      pen.fillRect(w * 0.3, h * 0.5, w * 0.36, h * 0.1);
      pen.beginPath(); pen.ellipse(w * 0.5, h * 0.8, w * 0.26, h * 0.14, 0, 0, TAU); pen.fill();
      pen.globalCompositeOperation = 'destination-out';
      for (let y = 6; y < h; y += 9) pen.fillRect(0, y, w, 3.4);
      for (let n = 0; n < 60; n += 1) { pen.beginPath(); pen.arc(scatter(n * 3) * w, scatter(n * 7) * h, 1 + 4 * scatter(n), 0, TAU); pen.fill(); }
      pen.globalCompositeOperation = 'source-over';
    });
    print.polygonOffset = true;
    print.polygonOffsetFactor = -2;
    print.polygonOffsetUnits = -2;
    for (const [route, start] of [[[[0.1, 0.7], [0.05, 2.6], [-0.6, 5.0], [-1.3, 6.8]], 0], [[[-0.1, 2.9], [-1.4, 4.0], [-2.9, 4.4]], 3]]) {
      const line = new THREE.CatmullRomCurve3(route.map(([x, d]) => new THREE.Vector3(x, 0, -d))), n = Math.round(line.getLength() / 0.36);
      for (let k = 0; k < n; k += 1) { const p = line.getPointAt(k / n), d = line.getTangentAt(k / n), s = k % 2 ? 1 : -1; pile.put(print, new THREE.PlaneGeometry(0.115, 0.31).rotateX(-Math.PI / 2), [p.x + d.z * s * 0.09, FLOOR_UP + 0.003, p.z - d.x * s * 0.09], [0, Math.atan2(d.x, d.z) + Math.PI + s * 0.12 + 0.1 * (scatter(k + start) - 0.5), 0]); }
    }
  }

  // A winged settle drawn up to the fire, a cushion, a rug thrown over its back.
  {
    const [cx, cz] = places.settle, L = 0.62, at = (out, y, along) => [cx + out, y, cz + along];
    const plank = (a, b, w, h, m = pale) => pile.put(m, timber([a, b], w, h, { c: 0.01, ends: true }), [0, 0, 0]);
    plank(at(0.05, 0.43, -L), at(0.05, 0.43, L), 0.48, 0.045);
    plank(at(0.26, 0.33, -L), at(0.26, 0.33, L), 0.03, 0.15, oak);
    for (let k = 0; k < 6; k += 1) plank(at(-0.2 - 0.012 * k, 0.5 + k * 0.145, -L), at(-0.2 - 0.012 * k, 0.5 + k * 0.145, L), 0.03, 0.137, k % 2 ? pale : oak);
    for (const s of [-1, 1]) {
      plank(at(-0.21, 0, s * (L + 0.02)), at(-0.29, 1.42, s * (L + 0.02)), 0.05, 0.07, oak);
      plank(at(0.24, 0, s * (L + 0.02)), at(0.22, 0.72, s * (L + 0.02)), 0.05, 0.06, oak);
      plank(at(-0.24, 0.71, s * (L + 0.02)), at(0.28, 0.69, s * (L + 0.02)), 0.075, 0.035);
      pile.put(oak, timber([at(-0.25, 0.8, s * (L + 0.02)), at(-0.1, 1.06, s * (L + 0.02)), at(-0.14, 1.36, s * (L + 0.02))], 0.2, 0.026, { c: 0, ends: true }), [0, 0, 0]);
    }
    const plush = lit(std('#6E2A30', { flat: false, rough: 0.9 }));
    // Its corners drawn out, buttoned in the middle, piped round its seam.
    const [px, pz] = [cx + 0.06, cz + 0.27], e = (v) => Math.sign(v) * Math.abs(v) ** 0.62, wide = (a) => 1 + 0.07 * Math.abs(Math.sin(2 * a)) ** 3;
    const stuffed = (t, u) => { const a = u * TAU, h = Math.sin((t - 0.5) * Math.PI), r = Math.max(0, Math.cos((t - 0.5) * Math.PI)) ** 0.62, dip = 0.045 * Math.exp(-((r / 0.16) ** 2)), ruck = 0.005 * Math.sin(a * 9 + 1) * r * (1 - r) * 4; return [px + 0.2 * e(Math.sin(a)) * r * wide(a), 0.535 - (0.072 - dip) * h + ruck, pz + 0.22 * e(Math.cos(a)) * r * wide(a)]; };
    pile.put(plush, sheet(14, 32, stuffed, undefined, true), [0, 0, 0]);
    pile.put(brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 32 }, (_, k) => new THREE.Vector3(...stuffed(0.5, k / 32))), true), 64, 0.0065, 6, true), [0, 0, 0]);
    pile.put(brass, new THREE.SphereGeometry(0.016, 12, 6), [px, 0.562, pz], [0, 0, 0], [1, 0.6, 1]);
    const tartan = std('#FFFFFF', { flat: false, rough: 0.96, side: THREE.DoubleSide });
    tartan.map = canvasTex(128, 128, (pen, S) => { pen.fillStyle = '#7A2420'; pen.fillRect(0, 0, S, S); for (const [p, w, ink] of [[14, 22, 'rgba(24,52,40,0.62)'], [50, 6, 'rgba(228,190,90,0.7)'], [70, 26, 'rgba(24,44,74,0.55)'], [110, 4, 'rgba(236,226,204,0.75)']]) { pen.fillStyle = ink; pen.fillRect(p, 0, w, S); pen.fillRect(0, p, S, w); } pen.fillStyle = rgb(10, 6, 4, 0.16); for (let k = 0; k < S; k += 3) pen.fillRect(0, k, S, 1.2); });
    tartan.map.wrapS = tartan.map.wrapT = THREE.RepeatWrapping;
    lit(tartan);
    const over = new THREE.CatmullRomCurve3([[-0.36, 0.55], [-0.34, 1.0], [-0.31, 1.31], [-0.255, 1.375], [-0.2, 1.28], [-0.165, 0.86], [-0.14, 0.56], [0.06, 0.475], [0.27, 0.465], [0.3, 0.3]].map(([a, b]) => new THREE.Vector3(a, b, 0)));
    pile.put(tartan, sheet(20, 6, (t, u) => { const p = over.getPoint(t); return [cx + p.x + 0.012 * Math.sin(u * 11 + t * 5), p.y + 0.008 * Math.sin(u * 8), cz - 0.42 + u * 0.5 + 0.03 * Math.sin(t * 6)]; }, (i, j) => [j / 5, i / 9]), [0, 0, 0]);
    blot.put(cx, cz, 0.95, 1.7);
    for (const s of [-1, 1]) boots.put({ make: 'canvas', right: s < 0, at: [cx + 0.42, 0.004, cz - 0.1 - s * 0.09], yaw: Math.PI / 2 + 0.2 * s, dye: '#EADFC6', mud: 0.01 });                                     // sandshoes that have done a great deal of running
  }

  // Pairs stood about, kicked off and forgotten.
  const loose = (make, x, d, yaw, extra = {}) => { for (const s of [-1, 1]) boots.put({ make, right: s < 0, at: [x + s * 0.07 * Math.cos(yaw), 0.004, -d - s * 0.07 * Math.sin(yaw)], yaw: yaw + 0.3 * (scatter(x * 9 + s) - 0.5), ...extra }); };
  for (let k = 0; k < 17; k += 1) loose(['welly', 'army', 'strapped', 'riding', 'welly', 'walking', 'cowboy'][k % 7], -7.2 + k * 0.415 + 0.05 * scatter(k), 13.62, 0.1 * Math.sin(k * 3), { mud: 0.02 + 0.09 * scatter(k * 5) });
  for (const [k, make] of ['welly', 'walking', 'brogue', 'army', 'suede'].entries()) loose(make, -5.7 + k * 0.58, 13.32, 0.15 * Math.sin(k * 7), { mud: 0.03, ...(k ? {} : { dye: '#B42A1C', size: 0.66 }) });   // the small red ones were waited in, all night
  return {
    idle(t) {
      own.time.value = t % 3600;
      wheel.rotation.set(0.006 * Math.sin(t * 0.9), 0.05 * Math.sin(t * 0.13), 0.008 * Math.sin(t * 0.8 + 1));
      const fall = (t % 2.7) / 0.95;                                                              // near enough 4.4 m of falling
      drip.value = fall > 1 ? (fall - 1) * 0.95 : 9;
      drop.visible = fall < 1;
      drop.position.set(bx, 5.0 - 4.81 * Math.min(1, fall) ** 2, bz);
    },
  };
}
