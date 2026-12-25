// The greenhouse's walls and floors, over what greenhouse.js lays out: a shelf of pots and tools by the door
// and a lemon trained flat across the corner, a glass, a slate and a hose on the other side; the palms' ringed
// trunks; piers and arches down the hall's long wall; an iron grating let into the flags round the pool, for
// the warm to come up by; what stands on the far sill; and a label in the ground for everything that has a name.
import { THREE, canvasTex } from './kit.js';
import { dice } from './greenhouse-leaves.js';

const { sin, cos, PI, max, min, abs, floor, round } = Math, TAU = PI * 2, LOW = -5;
const clampTo = (v) => max(0, min(1, v)), V = (p) => new THREE.Vector3(...p), mix = (a, b, t) => a + (b - a) * t;
const lathe = (line, sides = 18) => new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const tube = (points, r, segs = 12, sides = 7, shut = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(V), shut), segs, r, sides, shut);
const FACE = '"Gill Sans", "Gill Sans MT", "Trebuchet MS", sans-serif', HAND = '"Bradley Hand", "Segoe Script", "Marker Felt", cursive';

// Fibre and scar of a palm's trunk, a tile of it.
const barkPicture = () => canvasTex(256, 256, (pen, w, h) => {
  const r = dice(401); pen.fillStyle = '#9A8468'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) { pen.fillStyle = ['rgba(60,42,24,0.28)', 'rgba(214,194,156,0.22)', 'rgba(104,84,56,0.3)'][k % 3]; pen.fillRect(r(0, w), r(0, h), r(1, 2.6), r(8, 46)); }
  for (let k = 0; k < 26; k += 1) { const [x, y, q] = [r(0, w), r(0, h), r(10, 40)], g = pen.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, k % 3 ? 'rgba(38,28,16,0.34)' : 'rgba(118,132,84,0.34)'); g.addColorStop(1, 'rgba(90,70,50,0)'); pen.fillStyle = g; pen.fillRect(x - q, y - q, 2 * q, 2 * q); }
});

// A trunk along `points`, r0 thick at its foot: ring on ring, each the scar of a leaf that has gone, its lip
// standing out over the one below, split here and there; swollen at the ground.
export function ringed(points, r0, r1, { rings, sides, seed = 1 }) {
  const curve = new THREE.CatmullRomCurve3(points.map(V)), rows = rings * 3, frames = curve.computeFrenetFrames(rows, false), long = curve.getLength(), r = dice(seed), position = [], uv = [], index = [], at = new THREE.Vector3();
  const lips = Array.from({ length: rings + 1 }, () => [r(0.75, 1.25), r(0, TAU), r(0.3, 1)]);
  for (let i = 0; i <= rows; i += 1) {
    const u = i / rows, ring = floor(i / 3), step = i % 3, [much, turn, split] = lips[ring], q = mix(r0, r1, u) * (1 + 0.55 * Math.exp(-u * long * 2.6));
    curve.getPointAt(min(1, u + (step === 2 ? 0.3 / rows : 0)), at);
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU, lip = [0, 0.03, 0.085][step] * much * (1 - 0.7 * split * Math.exp(-((Math.atan2(sin(a - turn), cos(a - turn)) / 0.3) ** 2))), k = q * (1 + lip + 0.018 * sin(a * 5 + ring) + 0.02 * sin(a * 2 + ring * 0.7)), [n, b] = [frames.normals[i], frames.binormals[i]];
      position.push(at.x + k * (cos(a) * n.x + sin(a) * b.x), at.y + k * (cos(a) * n.y + sin(a) * b.y) + 0.008 * much * sin(a + turn), at.z + k * (cos(a) * n.z + sin(a) * b.z)); uv.push((j / sides) * 3, u * long / 0.55);
    }
  }
  for (let i = 0; i < rows; i += 1) for (let j = 0; j < sides; j += 1) { const p = i * (sides + 1) + j, q = p + sides + 1; index.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); const flat = g.toNonIndexed(); flat.computeVertexNormals();
  // Smooth round it, sharp from ring to ring.
  const { position: p, normal: nn } = flat.attributes; const by = new Map(), keys = []; for (let i = 0; i < p.count; i += 1) { const f = floor(i / 6), row = floor(f / sides), key = row + ':' + [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4)).join(); const s = by.get(key) ?? new THREE.Vector3(); s.x += nn.getX(i); s.y += nn.getY(i); s.z += nn.getZ(i); by.set(key, s); keys.push(key); }
  for (let i = 0; i < p.count; i += 1) { const s = by.get(keys[i]), l = s.length() || 1; nn.setXYZ(i, s.x / l, s.y / l, s.z / l); }
  return flat;
}

// A box whose uv runs in metres from where it stands, so that brick keeps its courses on it.
const coursed = (g, [x, y, z]) => { const { position: p, normal: n, uv } = g.attributes; for (let i = 0; i < p.count; i += 1) { const [a, b, c] = [p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z]; uv.setXY(i, ...(abs(n.getX(i)) > 0.5 ? [-c, b] : abs(n.getY(i)) > 0.5 ? [a, c] : [a, b])); } return g; };

// Everything a label says, on one sheet of zinc.
const LABELS = [['MONSTERA', 'only a little'], ['ARUM', 'do not sniff'], ['BOSTON FERN', 'from Boston'], ['CALATHEA', 'sulks'], ['BANANA', 'always'], ['TREE FERN', 'older than you'], ['BEGONIA REX', 'Your Majesty'], ['ROSE', 'just a rose'], ['KRYNOID', 'REMOVED 1976'], ['CHEEM, CUTTING', 'say good morning'], ['FIG', 'I don’t either'], ['VARGA', 'NO. Never.'], ['MAIDENHAIR', 'thirsty'], ['LEMON', 'for the tea'], ['LILY', 'asleep till six'], ['UNKNOWN', 'it was here first']];
const labelPicture = () => canvasTex(1024, 512, (pen, w, h) => {
  const r = dice(77);
  LABELS.forEach(([name, note], k) => { const [x, y] = [(k % 4) * 256, floor(k / 4) * 128]; pen.fillStyle = '#A8ACA4'; pen.fillRect(x, y, 256, 128); for (let q = 0; q < 60; q += 1) { pen.fillStyle = q % 2 ? 'rgba(240,244,236,0.16)' : 'rgba(60,70,60,0.14)'; pen.fillRect(x + r(0, 256), y + r(0, 128), r(8, 60), r(1, 5)); } pen.strokeStyle = 'rgba(40,46,40,0.5)'; pen.lineWidth = 3; pen.strokeRect(x + 7, y + 7, 242, 114); pen.fillStyle = '#1C221C'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = '700 34px ' + FACE; pen.fillText(name, x + 128, y + 48, 220); pen.font = '700 28px ' + HAND; pen.fillText(note, x + 128, y + 90, 220); });
});

export function dressed({ room, put: place, lit, soft, tiling, growth, leafy, iron, brass, brick, stone, wood, earth, clays, plain }) {
  // The heap's own turn is about x, y and z in that order; a fourth word asks for another, and is worked out here.
  const put = (m, g, at, turn, size) => (turn?.[3] ? place(m, g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))), at) : place(m, g, at, turn, size));
  const r = dice(913), both = { side: THREE.DoubleSide }, beam = (m, at, size, turn) => put(m, m === brick || m === stone ? coursed(new THREE.BoxGeometry(...size), at) : new THREE.BoxGeometry(...size), at, turn);
  const steel = lit(soft('#A8ACAA', { rough: 0.32, metal: 0.75 })), ash = lit(soft('#B89468', { rough: 0.6 })), zinc = lit(soft('#7E8A86', { rough: 0.45, metal: 0.5 })), twine = lit(soft('#B89A5E', { rough: 0.95 })), enamel = lit(soft('#E8E4D4', { rough: 0.2 })), rubber = lit(soft('#3E6A3C', { rough: 0.55 })), fruit = lit(soft('#F0C020', { rough: 0.38, emissive: '#2A1C00' })), lime = lit(soft('#7A9A2C', { rough: 0.42, emissive: '#0A1000' })), copperish = lit(soft('#B8683C', { rough: 0.3, metal: 0.7, emissive: '#100602' }));
  ash.map = wood.map;
  // A wall's own measure: along it, up, and out from it.
  const DOOR = (x, y, out) => [x, y, -0.5 - out], S = Math.SQRT1_2, SLANT = (t, y, out) => [2.56 + t * S - out * S, y, -0.5 - t * S - out * S];
  const zinced = lit(soft('#FFFFFF', { rough: 0.45, metal: 0.25 })); zinced.map = labelPicture();
  const tag = (k, at, turn, w = 0.105) => { const g = new THREE.PlaneGeometry(w, w / 2), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, ((k % 4) + uv.getX(i)) / 4, 1 - (floor(k / 4) + 1 - uv.getY(i)) / 4); put(zinced, g, at, turn); };

  ///////////////
  // By the door, on the right
  ///////////////
  const potted = (at, w, h, k, how = 0) => { put(clays[k % 3], lathe([[w * 0.32, 0], [w * 0.44, h * 0.72], [w * 0.53, h * 0.75], [w * 0.54, h * 0.97], [w * 0.49, h], [w * 0.44, h * 0.86]], plain ? 9 : 14), at, [how, k * 2, 0]); if (!how) put(earth, new THREE.CircleGeometry(w * 0.45, 10).rotateX(-PI / 2), [at[0], at[1] + h * 0.88, at[2]]); };
  for (const [x0, x1, y] of [[0.86, 2.5, 0.98], [0.9, 1.98, 1.42]]) {
    beam(wood, [(x0 + x1) / 2, y, -0.557], [x1 - x0, 0.026, 0.112]);
    beam(ash, [(x0 + x1) / 2, y + 0.018, -0.611], [x1 - x0, 0.022, 0.008]);
    for (const x of [x0 + 0.14, x1 - 0.14]) { put(iron, tube([DOOR(x, y - 0.17, 0.008), DOOR(x, y - 0.12, 0.022), DOOR(x, y - 0.055, 0.062), DOOR(x, y - 0.018, 0.1)], 0.0075, 10, 6), [0, 0, 0]); put(iron, new THREE.TorusGeometry(0.024, 0.0055, 5, 16).rotateY(PI / 2), DOOR(x, y - 0.052, 0.03)); beam(iron, DOOR(x, y - 0.09, 0.004), [0.026, 0.18, 0.008]); }
  }
  const young = growth(room, leafy);
  // Along the lower shelf: thumb pots, a stack on its side, a seedling or two, a tin, a mister.
  [[0.94, 0.09, 0.085], [1.05, 0.1, 0.1], [1.6, 0.1, 0.1], [1.71, 0.085, 0.08], [2.12, 0.1, 0.095], [2.24, 0.095, 0.1]].forEach(([x, w, h], k) => { potted([x, 0.993, -0.558], w, h, k); if (k !== 3) for (let q = 0; q < 4; q += 1) young.leaf({ at: [x, 0.993 + h * 0.86, -0.558], yaw: q * 1.7 + k, rise: r(0.7, 1.3), bend: r(0.6, 1.4), long: r(0.07, 0.13), wide: r(0.04, 0.06), segs: 3, cell: ['ivyleaf', 'calathea', 'taro', 'caladium'][k % 4], tint: [1.2, 1.35, 1.0], fold: 0.25, foot: 0.8, stir: 0.5 }); });
  for (let k = 0; k < 5; k += 1) put(clays[(k + 1) % 3], lathe([[0.028, 0], [0.038, 0.065], [0.046, 0.068], [0.047, 0.088], [0.042, 0.09], [0.034, 0.01]], plain ? 9 : 14).rotateZ(-PI / 2), [1.19 + k * 0.024, 1.04, -0.556], [0.2 * k, 0, 0]);
  put(brass, lathe([[0, 0], [0.036, 0], [0.038, 0.006], [0.038, 0.07], [0.03, 0.088], [0.013, 0.1], [0.013, 0.118], [0.02, 0.122], [0.02, 0.13], [0, 0.134]], 18), [1.88, 0.993, -0.56]); put(brass, tube([[1.88, 1.118, -0.56], [1.915, 1.122, -0.56], [1.932, 1.116, -0.56]], 0.0055, 5, 6), [0, 0, 0]); put(brass, tube([[1.878, 1.12, -0.56], [1.855, 1.115, -0.56], [1.845, 1.075, -0.56]], 0.0035, 6, 5), [0, 0, 0]);
  put(zinc, new THREE.CylinderGeometry(0.045, 0.045, 0.12, 18), [2.0, 1.053, -0.559]); put(zinc, new THREE.TorusGeometry(0.045, 0.003, 5, 18).rotateX(PI / 2), [2.0, 1.112, -0.559]); tag(12, [2.0, 1.055, -0.6055], [0, PI, 0], 0.07);
  // On the upper, seeds in jars, every one its own.
  const jar = lit(soft('#B8C8B8', { rough: 0.08, opacity: 0.34 })); jar.depthWrite = false;
  ['#5A3A1E', '#C8A040', '#2A2A2A', '#A84A24', '#E0D0A0', '#6A7A2E', '#8A6AA8', '#B87A3A', '#3A5A6A'].forEach((ink, k) => { const x = 0.985 + k * 0.112, h = 0.095 + 0.028 * ((k * 5) % 3), full = 0.4 + 0.4 * ((k * 7) % 5) / 5; put(lit(soft(ink, { rough: 0.85 })), new THREE.CylinderGeometry(0.0335, 0.0335, h * full, 14), [x, 1.435 + (h * full) / 2, -0.56]); put(jar, lathe([[0, 0], [0.037, 0], [0.039, 0.006], [0.039, h * 0.8], [0.028, h * 0.95], [0.028, h]], 16), [x, 1.433, -0.56]); put(k % 3 ? wood : brass, lathe([[0.030, 0], [0.031, 0.004], [0.031, 0.018], [0, 0.021]], 14), [x, 1.433 + h, -0.56]); tag((k * 5 + 2) % 16, [x, 1.433 + h * 0.42, -0.6], [0, PI, 0], 0.052); });
  // Hooks beneath, and what hangs from them: fork, trowel, dibber, a sieve, twine, a hat with a hole in it.
  for (const x of [1.0, 1.13, 1.26, 1.5, 1.78, 1.92, 2.3]) put(iron, tube([DOOR(x, 0.9, 0.004), DOOR(x, 0.9, 0.032), DOOR(x, 0.885, 0.042), DOOR(x, 0.893, 0.054)], 0.0038, 8, 5), [0, 0, 0]);
  const haft = (x, y, l = 0.12) => put(ash, lathe([[0.008, 0], [0.0145, 0.012], [0.0125, l * 0.5], [0.0155, l * 0.85], [0.009, l]], 12), DOOR(x, y, 0.036));
  haft(1.0, 0.77); put(steel, new THREE.CylinderGeometry(0.0055, 0.0055, 0.07, 7), DOOR(1.0, 0.735, 0.036)); for (const u of [-0.026, 0, 0.026]) put(steel, tube([DOOR(1.0, 0.705, 0.036), DOOR(1.0 + u, 0.685, 0.036), DOOR(1.0 + u, 0.61, 0.044), DOOR(1.0 + u * 0.95, 0.575, 0.04)], 0.0038, 8, 5), [0, 0, 0]);
  haft(1.13, 0.77); put(steel, new THREE.CylinderGeometry(0.0055, 0.0055, 0.06, 7), DOOR(1.13, 0.74, 0.036)); { const g = new THREE.SphereGeometry(1, 14, 8, 0, PI).scale(0.034, 0.075, 0.016); put(steel, g, DOOR(1.13, 0.645, 0.034), [0, PI, 0]); }
  put(ash, lathe([[0, -0.2], [0.012, -0.16], [0.015, -0.05], [0.013, 0], [0.02, 0.012], [0.02, 0.03], [0.008, 0.045]], 14), DOOR(1.26, 0.83, 0.036));
  put(ash, new THREE.CylinderGeometry(0.125, 0.125, 0.062, 34, 1, true).rotateX(PI / 2), DOOR(1.5, 0.735, 0.036)); put(ash, new THREE.CylinderGeometry(0.1215, 0.1215, 0.062, 34, 1, true).rotateX(PI / 2).scale(-1, 1, 1), DOOR(1.5, 0.735, 0.036)); for (let k = -4; k <= 4; k += 1) { const l = 2 * Math.sqrt(0.12 ** 2 - (k * 0.026) ** 2); beam(steel, DOOR(1.5 + k * 0.026, 0.735, 0.03), [0.0016, l, 0.0016]); beam(steel, DOOR(1.5, 0.735 + k * 0.026, 0.0316), [l, 0.0016, 0.0016]); }
  put(twine, new THREE.SphereGeometry(0.044, 16, 10), DOOR(1.78, 0.8, 0.05)); for (let k = 0; k < 9; k += 1) put(twine, new THREE.TorusGeometry(0.0445, 0.0028, 4, 22), DOOR(1.78, 0.8, 0.05), [k * 0.7, k * 1.1, 0]); put(twine, tube([DOOR(1.8, 0.77, 0.08), DOOR(1.81, 0.68, 0.085), DOOR(1.795, 0.58, 0.07), DOOR(1.82, 0.5, 0.07)], 0.0024, 10, 4), [0, 0, 0]);
  for (const s of [-1, 1]) { put(lit(soft('#A82A1E', { rough: 0.4 })), tube([DOOR(1.92, 0.8, 0.034), DOOR(1.92 + s * 0.024, 0.75, 0.036), DOOR(1.92 + s * 0.018, 0.68, 0.036)], 0.007, 9, 6), [0, 0, 0]); put(steel, new THREE.SphereGeometry(1, 9, 5).scale(0.0125, 0.034, 0.005), DOOR(1.92 + s * 0.008, 0.835, 0.034 + s * 0.004), [0, 0, s * 0.3]); }
  { const straw = lit(soft('#CBA85A', { rough: 0.9, ...both })), hat = lathe([[0.205, 0.0], [0.17, 0.011], [0.115, 0.014], [0.1, 0.02], [0.098, 0.058], [0.075, 0.074], [0, 0.077]], 40), p = hat.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = Math.hypot(p.getX(i), p.getZ(i)); if (q > 0.12) p.setY(i, p.getY(i) + 0.012 * sin(a * 2 + 0.6) * (q / 0.2)); } hat.computeVertexNormals(); put(straw, hat, DOOR(2.3, 0.72, 0.01), [-PI / 2, 0, 0]); for (let k = 0; k < 5; k += 1) put(straw, new THREE.TorusGeometry(0.115 + k * 0.021, 0.0022, 3, 36), DOOR(2.3, 0.72, 0.024 - k * 0.002)); put(lit(soft('#7A1E2A', { rough: 0.8 })), new THREE.CylinderGeometry(0.1005, 0.102, 0.022, 36, 1, true).rotateX(-PI / 2), DOOR(2.3, 0.72, 0.034)); }
  // A sign, enamelled, chipped, ignored.
  const sign = lit(soft('#FFFFFF', { rough: 0.18 })); sign.map = canvasTex(512, 224, (pen, w, h) => { pen.fillStyle = '#16402E'; pen.fillRect(0, 0, w, h); pen.strokeStyle = '#EEE8D4'; pen.lineWidth = 6; pen.strokeRect(14, 14, w - 28, h - 28); pen.fillStyle = '#EEE8D4'; pen.textAlign = 'center'; pen.font = '700 46px ' + FACE; pen.fillText('KINDLY DO NOT', w / 2, 86, w - 60); pen.fillText('ANSWER THE PLANTS', w / 2, 142, w - 60); pen.font = '700 22px ' + FACE; pen.fillText('it only encourages them', w / 2, 186, w - 100); for (const [x, y, q] of [[22, 30, 15], [490, 200, 19], [250, 12, 9], [500, 60, 8]]) { pen.fillStyle = '#3A2214'; pen.beginPath(); for (let k = 0; k < 9; k += 1) pen.lineTo(x + cos(k * 0.7) * q * r(0.6, 1.2), y + sin(k * 0.7) * q * r(0.6, 1.2)); pen.fill(); } });
  put(sign, new THREE.PlaneGeometry(0.62, 0.27), DOOR(1.42, 1.86, 0.016), [0, PI, 0]); beam(enamel, DOOR(1.42, 1.86, 0.007), [0.632, 0.282, 0.014]);

  ///////////////
  // Across the corner
  ///////////////
  // A lemon, tied in year by year to wires, out of a lead trough; most of it in the light it can get.
  beam(zinc, SLANT(1.02, 0.15, 0.058), [1.34, 0.28, 0.108], [0, -PI / 4, 0]); beam(zinc, SLANT(1.02, 0.292, 0.06), [1.38, 0.022, 0.118], [0, -PI / 4, 0]); beam(earth, SLANT(1.02, 0.297, 0.058), [1.31, 0.016, 0.094], [0, -PI / 4, 0]);
  for (let k = 0; k < 5; k += 1) { const c = SLANT(0.5 + k * 0.26, 0.155, 0.114); put(zinc, new THREE.TorusGeometry(0.062, 0.006, 5, 22).rotateY(-PI / 4), c); put(zinc, new THREE.TorusGeometry(0.028, 0.005, 5, 14).rotateY(-PI / 4), [c[0], c[1] + 0.012 * (k % 2 ? 1 : -1), c[2]]); }
  for (let k = 0; k < 6; k += 1) { const y = 0.75 + k * 0.42; put(iron, tube([SLANT(0.08, y, 0.022), SLANT(1.0, y - 0.004, 0.022), SLANT(1.95, y, 0.022)], 0.0022, 3, 4), [0, 0, 0]); for (const t of [0.08, 0.7, 1.35, 1.95]) put(iron, new THREE.TorusGeometry(0.009, 0.0028, 4, 9), SLANT(t, y, 0.016), [0, PI / 4, 0]); }
  const grown = (points, r0, r1, segs) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(V)), segs, 1, 7), c = new THREE.CatmullRomCurve3(points.map(V)), { position: p, normal: n } = g.attributes, at = new THREE.Vector3(); for (let i = 0; i <= segs; i += 1) { c.getPointAt(i / segs, at); const q = mix(r0, r1, i / segs) * (1 + 0.12 * sin(i * 2.1)); for (let j = 0; j <= 7; j += 1) { const m = i * 8 + j; p.setXYZ(m, at.x + n.getX(m) * q, at.y + n.getY(m) * q, at.z + n.getZ(m) * q); } } put(bark, g, [0, 0, 0]); return c; };
  const bark = lit(soft('#D6C4A6', { rough: 0.85 })); bark.map = bark.bumpMap = tiling(barkPicture(), 1); bark.bumpScale = 2.5;
  grown([SLANT(1.02, 0.29, 0.05), SLANT(1.0, 0.8, 0.042), SLANT(1.04, 1.5, 0.04), SLANT(1.01, 2.3, 0.036), SLANT(1.02, 2.95, 0.03)], 0.026, 0.009, 18);
  for (let k = 0; k < 12; k += 1) {
    const s = k % 2 ? 1 : -1, y = 0.72 + floor(k / 2) * 0.42 + 0.03 * (s + 1), reach = [0.86, 0.9, 0.93, 0.86, 0.74, 0.5][floor(k / 2)];
    const c = grown([SLANT(1.02, y - 0.16, 0.042), SLANT(1.02 + s * 0.1, y - 0.03, 0.036), SLANT(1.02 + s * reach * 0.5, y + 0.012, 0.03), SLANT(1.02 + s * reach, y + 0.03, 0.03)], 0.0125, 0.004, 12);
    const n = plain ? 9 : 27, out = -PI * 0.75;
    for (let q = 0; q < n; q += 1) {
      const p = c.getPointAt(clampTo(0.1 + 0.9 * (q / (n - 1)) + r(-0.045, 0.045))), long = r(0.07, 0.165), hung = q % 3, side = q % 2 ? 1 : -1;
      const tint = q % 13 === 7 ? [1.7, 1.45, 0.5] : [r(0.7, 1.15), r(0.95, 1.4), r(0.5, 0.8)];
      if (hung) young.leaf({ at: [p.x, p.y, p.z], yaw: out + r(-0.7, 0.7), rise: r(-1.4, -0.85), bend: r(-0.3, 0.3), long, wide: long * 0.52, segs: 2, cell: 'taro', tint, fold: 0.3, foot: 0.85, stir: 0.3, loosed: true, roll: r(-0.5, 0.5) });
      else young.leaf({ at: [p.x, p.y, p.z], yaw: out + side * r(1.15, 1.45), rise: r(0.1, 1.1), bend: r(0.3, 0.9), long, wide: long * 0.52, segs: 2, cell: 'taro', tint, fold: 0.3, foot: 0.85, stir: 0.3, loosed: true, roll: side * r(0.8, 1.3) });
    }
    for (let q = floor(r(0.6, 4.2)) - (k > 9 ? 2 : 0); q > 0; q -= 1) {
      const p = c.getPointAt(r(0.22, 0.95)), size = r(0.78, 1.15), drop = r(0.045, 0.075), g = new THREE.SphereGeometry(0.03 * size, 11, 8), v = g.attributes.position;
      for (let i = 0; i < v.count; i += 1) { const t = v.getY(i) / (0.03 * size); v.setY(i, v.getY(i) * (1.2 + 0.28 * abs(t) ** 6)); }
      g.computeVertexNormals(); put(r(0, 1) < 0.2 ? lime : fruit, g, [p.x - 0.014, p.y - drop, p.z - 0.014], [r(-0.5, 0.5), 0, r(-0.5, 0.5)]); put(bark, new THREE.CylinderGeometry(0.0018, 0.0018, drop, 4), [p.x - 0.007, p.y - drop / 2, p.z - 0.007]);
    }
  }
  tag(13, SLANT(0.52, 0.42, 0.075), [0, PI * 1.25, 0.04], 0.13); put(iron, new THREE.CylinderGeometry(0.0028, 0.0028, 0.13, 5), SLANT(0.52, 0.345, 0.07));

  ///////////////
  // By the door, on the left
  ///////////////
  // How hot it is, in a case of brass; the week, on a slate; the hose, on its bracket.
  { const x = -1.86, y = 1.5; beam(wood, DOOR(x, y, 0.013), [0.1, 0.46, 0.024]); const face = lit(soft('#FFFFFF', { rough: 0.3 })); face.map = canvasTex(96, 400, (pen, w, h) => { pen.fillStyle = '#EFE8D2'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#20180E'; pen.textAlign = 'center'; pen.font = '700 13px ' + FACE; for (let k = 0; k <= 40; k += 1) { const q = 30 + k * 7.6; pen.fillRect(k % 5 ? 22 : 14, q, k % 5 ? 12 : 20, 1.4); pen.fillRect(w - (k % 5 ? 34 : 34), q, k % 5 ? 12 : 20, 1.4); if (k % 10 === 0) pen.fillText(String(120 - k * 2), 16, q - 5); } for (const [words, q] of [['GOBI', 62], ['TEA', 130], ['KEW', 196], ['LEEDS', 268], ['HOTH?', 326]]) pen.fillText(words, w - 24, q + 14, 44); pen.fillStyle = '#A8201A'; pen.fillRect(w / 2 - 2.5, 140, 5, 220); }); put(face, new THREE.PlaneGeometry(0.076, 0.36), DOOR(x, y + 0.02, 0.0262), [0, PI, 0]); put(jar, new THREE.CylinderGeometry(0.0055, 0.0055, 0.36, 9), DOOR(x, y + 0.02, 0.031)); put(lit(soft('#A8201A', { rough: 0.15 })), new THREE.SphereGeometry(0.0125, 12, 8), DOOR(x, y - 0.172, 0.033)); put(brass, tube([DOOR(x - 0.05, y + 0.23, 0.02), DOOR(x - 0.03, y + 0.27, 0.02), DOOR(x, y + 0.285, 0.02), DOOR(x + 0.03, y + 0.27, 0.02), DOOR(x + 0.05, y + 0.23, 0.02)], 0.0065, 14, 7), [0, 0, 0]); put(brass, new THREE.SphereGeometry(0.012, 10, 7), DOOR(x, y + 0.293, 0.02)); for (const s of [-1, 1]) beam(brass, DOOR(x, y + s * 0.222, 0.026), [0.106, 0.018, 0.008]); }
  { const x = -3.05, y = 1.46, slate = lit(soft('#FFFFFF', { rough: 0.75 })); slate.map = canvasTex(400, 512, (pen, w, h) => { pen.fillStyle = '#262C2C'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 40; k += 1) { pen.fillStyle = 'rgba(200,210,206,0.045)'; pen.fillRect(r(-40, w), r(0, h), r(60, 260), r(8, 40)); } pen.fillStyle = '#E4E8DE'; pen.textAlign = 'left'; pen.font = '700 40px ' + HAND; pen.fillText('WATERED', 92, 58); ['mon', 'tues', 'wed  (rained in)', 'thurs  (it moved)', 'fri', 'sat  (wrong sat)', 'sun  - both'].forEach((day, k) => { pen.font = '700 34px ' + HAND; pen.fillText(day, 74, 118 + k * 56, 300); pen.strokeStyle = '#E4E8DE'; pen.lineWidth = 4; pen.beginPath(); if (k !== 3) { pen.moveTo(28, 106 + k * 56); pen.lineTo(38, 118 + k * 56); pen.lineTo(58, 90 + k * 56); } else { pen.moveTo(30, 90 + k * 56); pen.lineTo(56, 116 + k * 56); pen.moveTo(56, 90 + k * 56); pen.lineTo(30, 116 + k * 56); } pen.stroke(); }); }); put(slate, new THREE.PlaneGeometry(0.39, 0.5), DOOR(x, y, 0.0175), [0, PI, 0.03]); for (const s of [-1, 1]) { beam(wood, DOOR(x + s * 0.21, y + s * 0.006, 0.013), [0.036, 0.58, 0.026], [0, 0, -0.03]); beam(wood, DOOR(x + s * 0.008, y + s * 0.265, 0.014), [0.45, 0.036, 0.027], [0, 0, -0.03]); } put(twine, tube([DOOR(x - 0.16, y + 0.28, 0.02), DOOR(x, y + 0.42, 0.012), DOOR(x + 0.16, y + 0.28, 0.02)], 0.003, 8, 4), [0, 0, 0]); put(iron, new THREE.CylinderGeometry(0.006, 0.008, 0.03, 8).rotateX(PI / 2), DOOR(x, y + 0.415, 0.012)); put(enamel, new THREE.CylinderGeometry(0.005, 0.005, 0.05, 7).rotateZ(1.3), DOOR(x + 0.1, y - 0.24, 0.036)); }
  { const x = -3.02, y = 0.72; for (let k = 0; k < 7; k += 1) put(rubber, new THREE.TorusGeometry(0.2 - 0.013 * (k % 3), 0.0125, 7, 34).scale(1, 1.12, 1), DOOR(x + 0.006 * sin(k * 2), y - 0.008 * k, 0.018 + 0.0135 * k), [0.03 * sin(k), 0.04 * cos(k * 2), k]); beam(iron, DOOR(x, y + 0.175, 0.056), [0.08, 0.022, 0.11]); beam(iron, DOOR(x, y + 0.2, 0.112), [0.08, 0.06, 0.008]); put(rubber, tube([DOOR(x + 0.19, y - 0.06, 0.07), DOOR(x + 0.24, y - 0.3, 0.075), DOOR(x + 0.2, y - 0.52, 0.06), DOOR(x + 0.23, y - 0.62, 0.05)], 0.0125, 14, 7), [0, 0, 0]); put(brass, lathe([[0.015, 0], [0.018, 0.012], [0.012, 0.022], [0.0075, 0.09], [0.0115, 0.096], [0.009, 0.1]], 12).rotateX(PI), DOOR(x + 0.23, y - 0.6, 0.05)); }

  ///////////////
  // Underfoot, up here
  ///////////////
  // Each plate bolted at its corners, a lip along the edges, and what has come down off the wisteria.
  if (!plain) for (let x = -3.75; x < 2.6; x += 0.5) for (const d of [0.75, 1.25, 1.75]) put(iron, new THREE.CylinderGeometry(0.013, 0.016, 0.008, 6), [x, 0.007, -d], [0, x * 7, 0]);
  beam(brass, [0, 0.0075, -0.56], [1.08, 0.009, 0.07]); for (let k = 0; k < 8; k += 1) beam(iron, [-0.48 + k * 0.137, 0.0125, -0.56], [0.1, 0.002, 0.006]);
  for (let k = 0; k < (plain ? 14 : 46); k += 1) young.leaf({ at: [r(-3.7, 2.7), 0.012, -r(0.62, 2.1)], yaw: r(0, TAU), rise: 0.04, bend: 0.25, long: r(0.03, 0.06), wide: r(0.025, 0.04), segs: 1, cell: k % 5 ? 'petal' : 'ivyleaf', tint: k % 5 ? [r(0.8, 1.1), r(0.5, 0.8), r(0.85, 1.1)] : [1.4, 0.9, 0.4], foot: 0.9, stir: 0, loosed: true });

  ///////////////
  // The hall's long wall
  ///////////////
  // Piers from the ground to the plate, a course of stone from one to the next, a blind arch in every bay with
  // iron trellis let into it; a lamp on two of them.
  const X = 5, TOP = -1.12, SPRING = LOW + 2.35;
  const piers = [0.72, 2.75, 4.75, 6.75, 8.75, 10.42];
  for (const d of piers) {
    const foot = LOW, high = (d > 5.6 ? -0.62 - 0.16 * (d - 5.5) : TOP) - 0.12;
    beam(brick, [X - 0.055, (foot + high) / 2, -d], [0.11, high - foot, 0.36]);
    beam(stone, [X - 0.075, LOW + 0.72, -d], [0.17, 0.08, 0.44]); beam(stone, [X - 0.075, SPRING - 0.05, -d], [0.17, 0.09, 0.44]); beam(stone, [X - 0.085, SPRING + 0.02, -d], [0.2, 0.045, 0.48]); beam(stone, [X - 0.075, high, -d], [0.18, 0.12, 0.46]);
  }
  for (let k = 0; k + 1 < piers.length; k += 1) {
    const [a, b] = [piers[k] + 0.2, piers[k + 1] - 0.2], mid = (a + b) / 2, half = (b - a) / 2;
    if (half < 0.5) continue;
    // Its bricks on edge round the arch, a keystone; the wall within it whitened once.
    const n = round((half * PI) / 0.085);
    for (let i = 0; i < n; i += 1) { const t = ((i + 0.5) / n) * PI, out = i % 2 ? 0.05 : 0.056; if (abs(i - (n - 1) / 2) < 1) continue; beam(brick, [X - out / 2, SPRING + 0.02 + sin(t) * (half - 0.02), -(mid + cos(t) * (half - 0.02))], [out, 0.19, 0.072], [PI / 2 - t, 0, 0]); }
    put(stone, (() => { const g = new THREE.BoxGeometry(0.1, 0.27, 0.15), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) if (p.getY(i) < 0) p.setZ(i, p.getZ(i) * 0.72); return g; })(), [X - 0.05, SPRING + half + 0.04, -mid]);
    const lattice = plain ? 4 : 7;
    for (let i = 1; i < lattice; i += 1) { const u = -half + (2 * half * i) / lattice, high = Math.sqrt(max(0, (half - 0.12) ** 2 - u * u)); beam(iron, [X - 0.02, (LOW + 0.76 + SPRING + high) / 2, -(mid + u)], [0.012, SPRING + high - LOW - 0.76, 0.014]); }
    for (let y = LOW + 1.0; y < SPRING + half - 0.2; y += 0.34) { const w = y < SPRING ? half - 0.02 : Math.sqrt(max(0, (half - 0.12) ** 2 - (y - SPRING) ** 2)); beam(iron, [X - 0.028, y, -mid], [0.01, 0.014, 2 * w]); }
    put(iron, new THREE.TorusGeometry(half * 0.42, 0.011, 5, 32).rotateY(PI / 2), [X - 0.032, SPRING + 0.1, -mid]); put(iron, new THREE.TorusGeometry(half * 0.17, 0.009, 5, 20).rotateY(PI / 2), [X - 0.034, SPRING + 0.1 + half * 0.2, -mid - half * 0.1]);
    // Something climbs it.
    for (let q = 0; q < (plain ? 8 : 26); q += 1) { const u = r(-1, 1) * half * 0.86, y = mix(LOW + 0.7, SPRING + half * 0.7, r(0, 1) ** 1.3); young.leaf({ at: [X - 0.05, y, -(mid + u)], yaw: -PI / 2 + r(-0.7, 0.7), rise: r(-0.9, 0.2), bend: 0.6, long: r(0.11, 0.2), wide: r(0.11, 0.19), segs: 2, cell: q % 3 ? 'ivyleaf' : 'monstera', tint: [r(0.7, 1), r(0.85, 1.2), r(0.55, 0.8)], fold: 0.2, foot: 0.8, stir: 0.3 }); }
  }
  for (const d of [2.75, 8.75]) { // a globe on a bracket, the ship's own amber in it
    const y = LOW + 2.62; put(brass, lathe([[0, 0.012], [0.03, 0.01], [0.055, 0]].reverse(), 18).rotateZ(PI / 2), [X - 0.11, y, -d]); put(brass, tube([[X - 0.11, y, -d], [X - 0.2, y - 0.03, -d], [X - 0.255, y + 0.05, -d], [X - 0.255, y + 0.1, -d]], 0.0095, 12, 8), [0, 0, 0]); put(brass, lathe([[0.012, 0], [0.05, 0.015], [0.058, 0.032], [0.05, 0.036]], 18), [X - 0.255, y + 0.09, -d]); const globe = lit(soft('#FFDFA8', { rough: 0.2, emissive: '#FFB04C', ei: 1.5 })); put(globe, new THREE.SphereGeometry(0.075, 20, 14), [X - 0.255, y + 0.185, -d]); put(brass, lathe([[0.022, 0], [0.026, 0.008], [0.008, 0.022], [0, 0.04]], 12), [X - 0.255, y + 0.252, -d]);
  }

  // What those two throw on the brick, worked out where it lies: the room's six lamps are all spoken for.
  { const glow = new THREE.MeshBasicMaterial({ map: brick.map, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), lamps = [[X - 0.255, LOW + 2.8, -2.75], [X - 0.255, LOW + 2.8, -8.75]];
    const washed = (x, d0, d1, y0, y1, nx, ny) => {
      const g = new THREE.PlaneGeometry(d1 - d0, y1 - y0, nx, ny).rotateY(-PI / 2).translate(x, (y0 + y1) / 2, -(d0 + d1) / 2), { position: p, uv } = g.attributes, ink = [];
      for (let i = 0; i < p.count; i += 1) { let much = 0; for (const l of lamps) { const [a, b, c] = [l[0] - p.getX(i), l[1] - p.getY(i), l[2] - p.getZ(i)], q = a * a + b * b + c * c; much += (1.5 * max(0.2, a)) / (0.28 + q); } const edge = min(1, (p.getY(i) - y0) * 1.5); ink.push(1.0 * much * edge, 0.56 * much * edge, 0.2 * much * edge); uv.setXY(i, -p.getZ(i), p.getY(i)); }
      g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3)); const m = new THREE.Mesh(g, glow); m.renderOrder = 1; m.userData.clear = true; room.add(m);
    };
    washed(X - 0.004, 0.55, 10.4, LOW + 0.3, -1.5, plain ? 24 : 60, plain ? 8 : 18); for (const d of piers) washed(X - 0.113, d - 0.18, d + 0.18, LOW + 0.76, SPRING - 0.1, 3, 14); }

  ///////////////
  // The hall's floor
  ///////////////
  // Where the warm comes up: iron gratings let into the flags in a ring about the pool, twelve of them, and a
  // run of them down the way to it.
  const dark = lit(soft('#020202', { rough: 1, emissive: '#3A1402', ei: 0.1 })), bar = lit(soft('#6E8276', { rough: 0.42, metal: 0.5 }));
  const [cx, cz] = [0.5, -10.7], [q0, q1] = [2.02, 2.3], UP = LOW + 0.004;
  put(dark, new THREE.RingGeometry(q0, q1, 72, 1).rotateX(-PI / 2), [cx, UP, cz]);
  for (const q of [q0, q1]) put(bar, new THREE.CylinderGeometry(q + 0.012, q + 0.016, 0.012, 72, 1, true), [cx, UP + 0.004, cz]); for (const q of [q0, (q0 + q1) / 2, q1]) put(bar, new THREE.RingGeometry(q - 0.012, q + 0.012, 72, 1).rotateX(-PI / 2), [cx, UP + 0.0095, cz]);
  for (let k = 0; k < 132; k += 1) { const a = (k / 132) * TAU, joint = k % 11 === 0; put(bar, new THREE.PlaneGeometry(joint ? 0.034 : 0.012, q1 - q0).rotateX(-PI / 2), [cx + sin(a) * (q0 + q1) / 2, UP + (joint ? 0.0105 : 0.0085), cz + cos(a) * (q0 + q1) / 2], [0, a, 0]); if (joint) for (const q of [q0 + 0.03, q1 - 0.03]) put(brass, new THREE.CylinderGeometry(0.008, 0.01, 0.006, 7), [cx + sin(a) * q, UP + 0.012, cz + cos(a) * q]); else if (k % 11 % 2 === 0) put(bar, new THREE.RingGeometry(0.022, 0.03, 12, 1).rotateX(-PI / 2), [cx + sin(a) * (q0 + q1) / 2, UP + 0.0102, cz + cos(a) * (q0 + q1) / 2]); }
  // Leaves down from the bananas and the ferns, curled where they lie.
  for (let k = 0; k < (plain ? 8 : 30); k += 1) { const [x, d] = [r(-2.2, 3.6), r(6.9, 13.4)]; if (Math.hypot(x - 0.5, d - 10.7) < 2.0) continue; young.leaf({ at: [x, LOW + 0.014, -d], yaw: r(0, TAU), rise: 0.1, bend: 0.5, long: r(0.07, 0.17), wide: r(0.04, 0.08), segs: 2, cell: ['taro', 'ivyleaf', 'boston'][k % 3], tint: [r(1.1, 1.7), r(0.7, 1.0), r(0.3, 0.5)], fold: 0.4, foot: 0.8, stir: 0, loosed: true }); }

  ///////////////
  // The far sill, and the labels
  ///////////////
  const cactus = lit(soft('#5A7E50', { rough: 0.7 })), spine = lit(soft('#E8DCB0', { rough: 0.7 }));
  const SILL = LOW + 0.925, back = -14.44;
  for (let k = 0; k < 23; k += 1) {
    const x = -3.5 + k * 0.365 + r(-0.05, 0.05); if (x > -0.35 && x < 1.35 || abs(x + 2.05) < 0.27 || abs(x - 2.32) < 0.27) continue;
    const w = r(0.11, 0.2), h = w * r(0.7, 1.05), kind = k % 5; potted([x, SILL, back], w, h, k); const y = SILL + h * 0.86;
    if (kind === 0 || kind === 3) { const [cw, ch] = kind ? [w * 0.3, r(0.14, 0.24)] : [w * 0.42, w * 0.7], ribs = kind ? 7 : 11, g = new THREE.SphereGeometry(1, ribs * 4, 10), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 - 0.16 * abs(sin(a * ribs / 2)); p.setXYZ(i, p.getX(i) * cw * q, (p.getY(i) * 0.5 + 0.46) * ch, p.getZ(i) * cw * q); } g.computeVertexNormals(); put(cactus, g, [x, y, back]); for (let q = 0; q < 26; q += 1) { const a = (floor(q / 4) + 0.5) * TAU / ribs * 1.0, t = 0.2 + 0.22 * (q % 4), o = cw * 0.86 * sin(t * PI); put(spine, new THREE.ConeGeometry(0.0022, 0.022, 3).rotateX(PI / 2), [x + sin(a) * o, y + ch * (0.46 - 0.5 * cos(t * PI)), back + cos(a) * o], [0, a, 0]); } if (kind) put(lit(soft('#E04A7A', { rough: 0.5 })), new THREE.ConeGeometry(0.02, 0.024, 9, 1, true).rotateX(PI), [x, y + ch * 0.98, back]); }
    else for (let q = 0; q < 7; q += 1) young.leaf({ at: [x, y, back], yaw: q * 2.4, rise: r(0.5, 1.4), bend: r(0.5, 1.5), long: r(0.1, 0.2), wide: r(0.035, 0.085), segs: 3, cell: ['taro', 'calathea', 'caladium', 'boston'][k % 4], tint: [r(0.9, 1.2), r(0.95, 1.25), r(0.8, 1)], fold: 0.25, foot: 0.8, stir: 0.4 });
    if (k % 3 === 1) tag((k * 7) % 16, [x, SILL + h * 0.45, back + w * 0.52], [-0.12, 0, 0], 0.06);
  }
  for (const [x, w] of [[-2.05, 0.34], [2.32, 0.36]]) { beam(wood, [x, SILL + 0.028, back + 0.012], [w, 0.05, 0.17]); beam(earth, [x, SILL + 0.048, back + 0.012], [w - 0.025, 0.014, 0.145]); for (let q = 0; q < 18; q += 1) young.leaf({ at: [x - w / 2 + 0.03 + (q % 6) * (w - 0.06) / 5, SILL + 0.052, back - 0.035 + floor(q / 6) * 0.045], yaw: r(0, TAU), rise: 1.1, bend: 0.7, long: r(0.025, 0.045), wide: 0.02, segs: 1, cell: 'ivyleaf', tint: [1.3, 1.7, 0.9], foot: 0.9, stir: 0.3 }); }
  // Two bell glasses with something coming on in them, and the can.
  for (const [x, w] of [[-0.72, 0.085], [3.62, 0.1]]) { put(jar, lathe([[w, 0], [w, w * 1.3], [w * 0.86, w * 1.9], [w * 0.4, w * 2.3], [0.012, w * 2.36]], 22), [x, SILL, back + 0.01]); put(brass, new THREE.SphereGeometry(0.014, 10, 7), [x, SILL + w * 2.48, back + 0.01]); put(earth, new THREE.CircleGeometry(w * 0.92, 16).rotateX(-PI / 2), [x, SILL + 0.012, back + 0.01]); for (let q = 0; q < 6; q += 1) young.leaf({ at: [x, SILL + 0.012, back + 0.01], yaw: q * 1.9, rise: r(0.9, 1.4), bend: 0.9, long: w * r(1.0, 1.5), wide: w * 0.5, segs: 2, cell: q % 2 ? 'calathea' : 'taro', tint: [1.1, 1.4, 1], fold: 0.3, foot: 0.8, stir: 0.2, loosed: true }); }
  { const x = 1.62; put(copperish, lathe([[0, 0], [0.062, 0], [0.066, 0.01], [0.06, 0.1], [0.064, 0.112], [0.05, 0.116]], 20), [x, SILL, back + 0.01]); put(copperish, tube([[x + 0.055, SILL + 0.03, back + 0.01], [x + 0.1, SILL + 0.07, back + 0.01], [x + 0.17, SILL + 0.15, back + 0.02]], 0.0085, 8, 7), [0, 0, 0]); put(copperish, lathe([[0.009, 0], [0.024, 0.024], [0, 0.03]], 12), [x + 0.168, SILL + 0.147, back + 0.02], [0, 0, -0.75]); put(copperish, tube([[x - 0.058, SILL + 0.02, back + 0.01], [x - 0.12, SILL + 0.07, back + 0.01], [x - 0.09, SILL + 0.16, back + 0.01], [x, SILL + 0.185, back + 0.01], [x + 0.045, SILL + 0.115, back + 0.01]], 0.0065, 14, 6), [0, 0, 0]); }

  ///////////////
  // Warmth and air
  ///////////////
  // Hot water in a pair of pipes, along the brick under the gallery's glass and the hall's far lights, on chairs
  // and flanged, a wheel to each to turn it down; and the gear that opens the lights over the gallery.
  const pipes = lit(soft('#46584E', { rough: 0.4, metal: 0.35 }));
  const heating = (from, to, y, wheel) => {
    const way = V(to).sub(V(from)), long = way.length(), turn = Math.atan2(way.x, way.z), at = (u, up) => [from[0] + way.x * u, y + up, from[2] + way.z * u];
    for (const up of [0, 0.125]) {
      put(pipes, new THREE.CylinderGeometry(0.042, 0.042, long, plain ? 8 : 14, 1, true).rotateX(PI / 2), at(0.5, up), [0, turn, 0]);
      for (let u = 0.12; u < 1; u += 0.38) { for (const e of [-0.013, 0.013]) put(pipes, new THREE.CylinderGeometry(0.061, 0.061, 0.018, plain ? 8 : 14).rotateX(PI / 2), at(u + e / long, up), [0, turn, 0]); if (!plain) for (let q = 0; q < 4; q += 1) { const a = q * PI / 2 + 0.78, c = at(u, up); put(brass, new THREE.CylinderGeometry(0.0065, 0.0065, 0.056, 6).rotateX(PI / 2), [c[0] + cos(turn) * cos(a) * 0.051, c[1] + sin(a) * 0.051, c[2] - sin(turn) * cos(a) * 0.051], [0, turn, 0]); } }
    }
    for (let u = 0.3; u < 1; u += 0.38) put(iron, new THREE.BoxGeometry(0.06, 0.24, 0.022), at(u, 0.05), [0, turn, 0]);
    const c = at(wheel, 0.125); put(brass, lathe([[0.02, 0.036], [0.026, 0.05], [0.012, 0.07], [0.012, 0.1]], 12), c); put(brass, new THREE.TorusGeometry(0.042, 0.006, 6, 20).rotateX(PI / 2), [c[0], c[1] + 0.1, c[2]]); for (const a of [0, PI / 2]) put(brass, new THREE.BoxGeometry(0.08, 0.005, 0.009), [c[0], c[1] + 0.1, c[2]], [0, a, 0]);
  };
  heating([-3.845, 0, -0.72], [-3.845, 0, -3.5], 0.062, 0.36);
  heating([-3.9, 0, -14.4], [-0.5, 0, -14.4], LOW + 0.56, 0.72); heating([1.5, 0, -14.4], [4.9, 0, -14.4], LOW + 0.56, 0.3);
  { const y = 2.3, x = -3.87; put(brass, new THREE.CylinderGeometry(0.013, 0.013, 4.5, 8).rotateX(PI / 2), [x, y, -3.0]);
    for (const d of [1.2, 2.41, 3.63, 4.83]) { put(brass, new THREE.TorusGeometry(0.1, 0.009, 5, 12, PI * 0.6).rotateY(PI / 2), [x, y, -d], [0.6, 0, 0]); for (let q = 0; q < 7; q += 1) { const a = 0.6 - 0.1 + q * 0.27; put(brass, new THREE.BoxGeometry(0.012, 0.012, 0.012), [x, y + sin(a) * 0.111, -d - cos(a) * 0.111], [-a, 0, 0]); } put(iron, new THREE.BoxGeometry(0.1, 0.03, 0.03), [x - 0.05, y, -d]); put(brass, lathe([[0.024, -0.02], [0.03, -0.01], [0.03, 0.01], [0.024, 0.02]], 12).rotateX(PI / 2), [x, y, -d]); }
    put(brass, new THREE.CylinderGeometry(0.009, 0.009, 0.98, 8), [x, y - 0.5, -0.78]); put(iron, new THREE.BoxGeometry(0.075, 0.1, 0.09), [x, y, -0.78]); put(iron, new THREE.BoxGeometry(0.075, 0.1, 0.09), [x, 1.28, -0.78]);
    put(brass, new THREE.TorusGeometry(0.085, 0.0085, 7, 26).rotateY(PI / 2), [x + 0.05, 1.28, -0.78]); for (const a of [0, 1.047, 2.094]) put(brass, new THREE.BoxGeometry(0.008, 0.165, 0.011), [x + 0.05, 1.28, -0.78], [a, 0, 0]); put(brass, new THREE.CylinderGeometry(0.012, 0.012, 0.05, 8).rotateZ(PI / 2), [x + 0.03, 1.28, -0.78]); put(ash, lathe([[0.007, 0], [0.012, 0.012], [0.011, 0.045], [0, 0.052]], 10).rotateZ(-PI / 2).scale(0.7, 1, 1), [x + 0.05, 1.355, -0.78]); }

  for (const [k, x, d, turn] of [[5, 0.36, 5.72, -PI / 2], [0, 0.36, 4.25, -PI / 2], [4, 0.9, 6.42, 0], [2, 2.05, 6.42, 0], [8, 3.6, 6.42, 0], [1, -3.16, 9.45, PI / 2], [6, -3.16, 7.6, PI / 2], [9, -3.16, 12.5, PI / 2], [3, 4.26, 7.55, -PI / 2], [11, 4.26, 9.35, -PI / 2], [10, -1.3, 14.24, PI * 0], [7, 2.9, 14.24, 0], [15, 2.86, 2.3, -PI / 2]]) { const a = turn + r(-0.18, 0.18), z = -d; tag(k, [x + 0.0045 * sin(a), LOW + 0.475, z + 0.0045 * cos(a)], [-0.22, a, 0, 'YXZ'], 0.135); put(zinc, new THREE.BoxGeometry(0.139, 0.0715, 0.0022), [x, LOW + 0.474, z], [-0.22, a, 0, 'YXZ']); put(iron, new THREE.CylinderGeometry(0.0034, 0.0026, 0.2, 5), [x, LOW + 0.36, z]); }
  young.done('dressed');
  return { bark };
}
