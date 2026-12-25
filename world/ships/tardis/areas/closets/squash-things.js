// The squash club's things, each laid out in a place of its own: x to the right as one faces it, y up, z out toward
// whoever looks. `F` draws them there (squash.js maker), `m` are the room's stuffs.
import { THREE, scatter } from './kit.js';
import { TAU } from '../../kit.js';

const quarter = [Math.PI / 2, 0, 0];                   // a turned thing laid down to point at the eye
const screw = (F, m, x, y, z, r = 0.006) => F.turned(m, [[r, 0], [r * 0.8, r * 0.4], [0, r * 0.5]], [x, y, z], quarter, 8);

///////////////
// Rackets
///////////////

// One racket, its throat at the origin, its head up along y, its face toward z. `k`: a, b half its head's width and
// height, shaft its length, wood, gut, grip what it is made of, fork how far its throat is split, bound whether it is whipped with thread.
export function racketOf(F, m, k) {
  const n = k.sides ?? 40, up = 0.035 + k.b;
  const rim = (grow, z, from = 0, to = TAU, count = n) => Array.from({ length: count }, (_, j) => { const a = from + ((to - from) * j) / (to - from >= TAU ? count : count - 1); return [Math.cos(a) * k.a * grow * (1 + (k.skew ?? 0) * Math.sin(a)), up + Math.sin(a) * k.b * grow, z]; });
  F.bent(m[k.wood], rim(1, 0), k.r, n, true, 8);
  if (!k.fork) {
    // Bent of three woods, one inside another, and whipped at its shoulders and its crown.
    F.bent(m[k.wood === 'ash' ? 'oakDark' : 'ash'], rim(1 - (k.r * 0.55) / k.a, k.r * 0.7), k.r * 0.36, n, true, 5);
    for (const [a, w] of [[-2.35, 0.34], [-0.79, 0.34], [Math.PI / 2, 0.42]]) F.bent(m[k.whip ?? 'gut'], rim(1, 0, a - w / 2, a + w / 2, 7), k.r * 1.13, 7, false, 8);
    F.put(m[k.wood], new THREE.CylinderGeometry(0.03, 0.0105, 0.075, 12, 1).scale(1, 1, 0.42), [0, 0.012, 0]);
    F.turned(m.brass, [[0.0112, 0], [0.0125, 0.004], [0.0112, 0.012]], [0, -0.036, 0]);
  } else {
    for (const s of [-1, 1]) F.bent(m[k.wood], [[s * k.a * 0.64, 0.052, 0], [s * k.a * 0.3, 0.0, 0], [s * 0.012, -0.05, 0], [s * 0.0065, -k.fork, 0]], k.r * 0.96, 14, false, 8);
    F.turned(m.black, [[0.013, 0], [0.0145, 0.01], [0.013, 0.034]], [0, -k.fork - 0.012, 0]);
    for (const y of [0.3, 0.5, 0.7]) F.bent(m.black, rim(1, 0, Math.PI * (0.5 - y * 0.3), Math.PI * (0.5 - y * 0.3) + 0.12, 4), k.r * 1.06, 4, false, 7);
  }
  F.put(m[k.gut], new THREE.CircleGeometry(1, 30), [0, up, 0], [0, 0, 0], [k.a * 0.97, k.b * 0.97, 1]);
  const foot = -k.shaft;
  F.bar(m[k.wood], [0, k.fork ? -k.fork : 0.0, 0], [0, foot, 0], k.fork ? 0.0086 : 0.0098);
  // Its grip: a strip of leather wound up it from the butt, tucked under a collar.
  F.turned(m[k.grip], [[0, -0.21], [0.0175, -0.209], [0.0195, -0.202], [0.0185, -0.192], [0.0148, -0.186], [0.0142, -0.05], [0.0125, 0]], [0, foot + 0.02, 0]);
  const turns = 9;
  if (n > 30) F.bent(m[k.grip], Array.from({ length: turns * 7 + 1 }, (_, j) => { const a = (j / 7) * TAU; return [Math.cos(a) * 0.0143, foot - 0.164 + (j / (turns * 7)) * 0.168, Math.sin(a) * 0.0143]; }), 0.0021, turns * 8, false, 3);
  F.turned(m[k.collar ?? 'black'], [[0.0138, 0], [0.0152, 0.003], [0.0152, 0.01], [0.012, 0.014]], [0, foot + 0.016, 0]);
}

///////////////
// The honours board
///////////////

// `face` its lettered material: the lower part the names, the top the word over them. W by H the names' own size.
export function honours(F, m, face, W = 2.3, H = 1.36, frieze = 0.2) {
  const at = (w, h, v0, v1) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setY(i, v0 + (v1 - v0) * uv.getY(i)); return g; };
  const base = 0.17, top = base + H, split = H / (H + frieze);
  F.box(m.oakDark, W + 0.3, top + frieze + 0.05, 0.03, [0, (top + frieze) / 2 + 0.03, 0.015]);
  F.put(face, at(W, H, 0, split), [0, base + H / 2, 0.034]);
  F.put(face, at(W, frieze, split, 1), [0, top + 0.05 + frieze / 2, 0.052]);
  // Its foot: a plinth, a shelf on brackets where cups have stood.
  F.box(m.oakRed, W + 0.36, 0.1, 0.075, [0, 0.05, 0.0375], undefined, 0.012);
  F.box(m.oakRed, W + 0.46, 0.028, 0.15, [0, 0.114, 0.075], undefined, 0.01);
  F.box(m.oak, W + 0.3, 0.03, 0.05, [0, 0.146, 0.045], undefined, 0.01);
  for (const x of [-1.08, -0.36, 0.36, 1.08]) F.put(m.oakRed, bracketShape(0.1, 0.1, 0.03), [x, 0.098, 0.072]);
  // Pilasters, fluted, a gilt collar and a block over each.
  for (const s of [-1, 1]) {
    const x = s * (W / 2 + 0.075);
    F.box(m.oakRed, 0.15, H + 0.03, 0.05, [x, base + H / 2, 0.035], undefined, 0.008);
    for (const u of [-0.042, -0.014, 0.014, 0.042]) F.bar(m.oakRed, [x + u, base + 0.09, 0.058], [x + u, top - 0.1, 0.058], 0.0125);
    for (const [y, h, w, z] of [[base + 0.03, 0.06, 0.17, 0.08], [base + 0.072, 0.02, 0.16, 0.076], [top - 0.02, 0.06, 0.17, 0.084], [top - 0.062, 0.018, 0.158, 0.078]]) F.box(h < 0.03 ? m.brass : m.oakRed, w, h, z, [x, y, z / 2 + 0.006], undefined, 0.006);
    F.box(m.oakRed, 0.17, frieze + 0.02, 0.08, [x, top + 0.05 + frieze / 2, 0.046], undefined, 0.01);
    F.turned(m.brass, [[0.05, 0], [0.052, 0.006], [0.042, 0.012], [0.036, 0.007], [0.022, 0.012], [0, 0.02]], [x, top + 0.05 + frieze / 2, 0.086], quarter);
  }
  F.box(m.oakRed, W, 0.045, 0.07, [0, top + 0.024, 0.04], undefined, 0.014);
  F.bar(m.brass, [-W / 2, top - 0.006, 0.05], [W / 2, top - 0.006, 0.05], 0.007);
  F.bar(m.brass, [-W / 2, base + 0.004, 0.044], [W / 2, base + 0.004, 0.044], 0.006);
  // The cornice in its steps, dentils under it.
  const c = top + 0.05 + frieze;
  for (const [y, h, w, z] of [[c + 0.02, 0.04, W + 0.34, 0.1], [c + 0.075, 0.035, W + 0.42, 0.155], [c + 0.106, 0.028, W + 0.5, 0.19]]) F.box(m.oakRed, w, h, z, [0, y, z / 2], undefined, 0.01);
  for (let k = 0; k < 34; k += 1) F.box(m.oak, 0.034, 0.024, 0.03, [(k - 16.5) * ((W + 0.32) / 34), c + 0.048, 0.112], undefined, 0.003);
  // Over it a broken pediment, and in the break two gilt rackets crossed behind a ball.
  const p = c + 0.12, rise = 0.24, half = W / 2 + 0.22, inner = 0.2, lean = Math.atan(rise / half);
  for (const s of [-1, 1]) {
    const long = (half - inner) / Math.cos(lean), mx = s * (half + inner) / 2, my = p + ((half - inner) / 2) * Math.tan(lean);
    const wedge = new THREE.Shape([[half - 0.03, 0], [inner, 0], [inner, (half - inner) * Math.tan(lean)]].map(([x, y]) => new THREE.Vector2(s * x, y)));
    F.put(m.oak, new THREE.ExtrudeGeometry(wedge, { depth: 0.05, bevelEnabled: false }), [0, p, 0]);
    for (const [off, h, z] of [[0.016, 0.034, 0.13], [0.044, 0.024, 0.165]]) F.box(m.oakRed, long, h, z, [mx - s * Math.sin(lean) * -off, my + off, z / 2], [0, 0, -s * lean], 0.009);
    F.turned(m.brass, [[0.034, 0], [0.046, 0.008], [0.038, 0.02], [0.02, 0.026], [0, 0.03]], [s * (inner + 0.01), p + (half - inner) * Math.tan(lean) + 0.03, 0.14], quarter);
  }
  F.box(m.oakRed, 0.2, 0.07, 0.12, [0, p + 0.03, 0.06], undefined, 0.012);
}
const bracketShape = (out, high, wide) => {
  const side = new THREE.Shape();
  side.moveTo(0, 0);
  side.lineTo(out * 0.9, 0);
  side.quadraticCurveTo(out * 0.86, -high * 0.45, out * 0.42, -high * 0.5);
  side.quadraticCurveTo(out * 0.12, -high * 0.58, 0, -high);
  side.lineTo(0, 0);
  return new THREE.ExtrudeGeometry(side, { depth: wide - 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, 0.004 - wide / 2).rotateY(-Math.PI / 2);
};

// A lamp on a swan's neck to light what hangs under it.
export function pictureLamp(F, m, bulb, x, y, z, out = 0.26) {
  F.turned(m.brass, [[0.026, 0], [0.028, 0.005], [0.014, 0.012], [0.009, 0.02]], [x, y, z], quarter);
  F.bent(m.brass, [[x, y, z + 0.01], [x, y + 0.05, z + 0.07], [x, y + 0.075, z + out * 0.62], [x, y + 0.03, z + out]], 0.0065, 18);
  F.put(m.brass, new THREE.CylinderGeometry(0.034, 0.034, 0.34, 22, 1, true, Math.PI * 1.03, Math.PI * 1.1).rotateZ(Math.PI / 2).rotateX(-0.5), [x, y + 0.012, z + out]);
  for (const s of [-1, 1]) F.put(m.brass, new THREE.SphereGeometry(0.034, 16, 10), [x + s * 0.17, y + 0.012, z + out], [0, 0, 0], [0.2, 1, 1]);
  F.put(bulb, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10).rotateZ(Math.PI / 2), [x, y + 0.006, z + out - 0.004]);
}

///////////////
// Heat
///////////////

// A column radiator, `n` sections of three columns each, on feet, with its valve and its pipe; painted a dozen times.
export function radiator(F, m, n = 11, high = 0.68) {
  const step = 0.074, long = n * step, deep = 0.17, foot = 0.1, z0 = deep / 2 + 0.055;
  const slot = (h) => { const s = new THREE.Shape(), a = deep / 2, r = 0.034; s.moveTo(-a + r, -h / 2); s.lineTo(a - r, -h / 2); s.absarc(a - r, 0, h / 2, -Math.PI / 2, Math.PI / 2); s.lineTo(-a + r, h / 2); s.absarc(-a + r, 0, h / 2, Math.PI / 2, Math.PI * 1.5); return s; };
  const cap = new THREE.ExtrudeGeometry(slot(0.05), { depth: 0.026, bevelEnabled: true, bevelSize: 0.017, bevelThickness: 0.0215, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -0.013).rotateY(Math.PI / 2);
  for (let k = 0; k < n; k += 1) {
    const x = (k - (n - 1) / 2) * step, end = k === 0 || k === n - 1;
    for (const y of [foot + 0.045, foot + high - 0.045]) F.put(m.cream, cap, [x, y, z0]);
    for (const z of end ? [-0.055, 0, 0.055] : [-0.055, 0.055]) F.turned(m.cream, [[0.027, 0], [0.0205, 0.04], [0.0205, high - 0.19], [0.027, high - 0.15]], [x, foot + 0.075, z0 + z], undefined, 10);
    // A leaf of ornament cast on each face, half lost under paint.
    F.put(m.cream, new THREE.SphereGeometry(1, 8, 6), [x, foot + high * 0.52, z0 + 0.074], [0, 0, 0], [0.008, 0.05, 0.006]);
    if (end) { F.turned(m.cream, [[0.027, 0], [0.018, 0.02], [0.016, 0.07], [0.022, 0.1]], [x, 0, z0 - 0.045], undefined, 14); F.turned(m.cream, [[0.027, 0], [0.018, 0.02], [0.016, 0.07], [0.022, 0.1]], [x, 0, z0 + 0.045], undefined, 14); }
  }
  // Nipples between the sections, the plug and the bleed key, the wheel valve, its pipe down through a brass collar.
  for (const y of [foot + 0.045, foot + high - 0.045]) F.bar(m.cream, [-long / 2 - 0.012, y, z0], [long / 2 + 0.012, y, z0], 0.02);
  F.turned(m.brass, [[0.017, 0], [0.017, 0.012], [0.007, 0.016], [0.007, 0.03], [0, 0.03]], [-long / 2 - 0.012, foot + high - 0.045, z0], [0, 0, Math.PI / 2], 6);
  const vx = long / 2 + 0.075, vy = foot + 0.045;
  F.bar(m.brass, [long / 2 + 0.01, vy, z0], [vx, vy, z0], 0.014);
  F.turned(m.brass, [[0.022, 0], [0.022, 0.018], [0.016, 0.022]], [long / 2 + 0.03, vy, z0], [0, 0, -Math.PI / 2], 6);
  F.turned(m.brass, [[0.013, -0.15], [0.013, -0.04], [0.021, -0.03], [0.021, 0.012], [0.013, 0.026], [0.009, 0.05], [0.009, 0.07]], [vx, vy, z0]);
  F.turned(m.brass, [[0.034, 0], [0.036, 0.004], [0.018, 0.012]], [vx, 0, z0]);
  F.put(m.red, new THREE.TorusGeometry(0.036, 0.0062, 8, 26).rotateX(Math.PI / 2), [vx, vy + 0.068, z0]);
  for (let k = 0; k < 4; k += 1) F.box(m.red, 0.066, 0.005, 0.007, [vx, vy + 0.068, z0], [0, (k * Math.PI) / 4, 0]);
  F.turned(m.brass, [[0.009, 0], [0.007, 0.008], [0, 0.01]], [vx, vy + 0.068, z0]);
}

///////////////
// The stringer's bench
///////////////

// A cabinetmaker's bench `long` wide with its top at `T`, drawers and all, and what he left on it.
export function bench(F, m, bulb, long, T, racket) {
  const z0 = 0.27, deep = 0.5;
  F.box(m.oak, long, 0.055, deep, [0, T - 0.0275, z0], undefined, 0.012);
  F.box(m.oakRed, long - 0.02, 0.09, 0.02, [0, T + 0.045, 0.03], undefined, 0.006);
  // Let into it a mat of green baize, worn through at its middle.
  F.box(m.baize, long - 0.24, 0.004, deep - 0.14, [0.06, T + 0.002, z0 + 0.02], undefined, 0.0015);
  F.box(m.oakDark, long - 0.1, 0.15, deep - 0.08, [0, T - 0.13, z0], undefined, 0.006);
  for (const x of [-1, 1]) for (const z of [-1, 1]) F.turned(m.oakRed, [[0.02, 0], [0.028, 0.012], [0.022, 0.05], [0.036, 0.1], [0.04, 0.2], [0.028, 0.36], [0.026, 0.4], [0.042, 0.42], [0.042, 0.45], [0.03, 0.47], [0.04, 0.5], [0.04, T - 0.2]], [x * (long / 2 - 0.085), 0, z0 + z * 0.17]);
  F.box(m.oakDark, long - 0.12, 0.03, 0.36, [0, 0.2, z0], undefined, 0.008);
  for (const z of [-0.17, 0.17]) F.box(m.oakRed, long - 0.2, 0.045, 0.03, [0, 0.18, z0 + z], undefined, 0.006);
  // Three drawers, each its own front with a beaded edge, a ring pull and a card in a brass frame; one not quite shut.
  [-0.345, 0, 0.345].forEach((x, k) => {
    const z = z0 + deep / 2 - 0.036 + [0, 0.045, 0.004][k];
    F.box(m.oakRed, 0.315, 0.115, 0.02, [x, T - 0.13, z], undefined, 0.005);
    F.box(m.oakDark, 0.29, 0.092, 0.05, [x, T - 0.13, z - 0.03]);
    for (const [w, h, dx, dy] of [[0.285, 0.005, 0, 0.044], [0.285, 0.005, 0, -0.044], [0.005, 0.088, -0.14, 0], [0.005, 0.088, 0.14, 0]]) F.box(m.oak, w, h, 0.005, [x + dx, T - 0.13 + dy, z + 0.011]);
    F.box(m.brass, 0.066, 0.034, 0.003, [x, T - 0.108, z + 0.011], undefined, 0.001);
    F.box(m.white, 0.056, 0.024, 0.0036, [x, T - 0.108, z + 0.0118]);
    F.turned(m.brass, [[0.011, 0], [0.012, 0.003], [0.005, 0.008], [0.005, 0.014], [0, 0.016]], [x, T - 0.145, z + 0.01], quarter);
    F.put(m.brass, new THREE.TorusGeometry(0.017, 0.0026, 7, 22), [x, T - 0.162, z + 0.022], [0.25, 0, 0]);
  });
  // His stringing engine: an iron foot, a turntable with six horned posts, the racket on it half strung, and the
  // beam that pulls each string tight, a brass weight run out along its notches.
  const ex = -0.27, ez = z0 + 0.03;
  F.turned(m.iron, [[0.105, 0], [0.108, 0.008], [0.09, 0.018], [0.034, 0.028], [0.026, 0.05], [0.03, 0.062]], [ex, T + 0.003, ez]);
  F.turned(m.iron, [[0.03, 0.062], [0.15, 0.066], [0.153, 0.072], [0.15, 0.078], [0.03, 0.08]], [ex, T + 0.003, ez]);
  F.put(m.brass, new THREE.TorusGeometry(0.128, 0.003, 6, 44).rotateX(Math.PI / 2), [ex, T + 0.083, ez]);
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU + 0.52, x = ex + Math.cos(a) * 0.118, z = ez + Math.sin(a) * 0.098;
    F.turned(m.steel, [[0.013, 0], [0.013, 0.006], [0.0075, 0.012], [0.0075, 0.03], [0.012, 0.036], [0.006, 0.046], [0, 0.047]], [x, T + 0.08, z]);
  }
  racket(ex, T + 0.108, ez);
  F.box(m.steel, 0.42, 0.014, 0.009, [ex + 0.1, T + 0.09, z0 - 0.165], [0, 0, 0.16], 0.002);
  for (let k = 0; k < 13; k += 1) F.box(m.iron, 0.003, 0.004, 0.0096, [ex - 0.05 + k * 0.026, T + 0.074 + k * 0.0042, z0 - 0.165], [0, 0, 0.16]);
  F.turned(m.brass, [[0, -0.034], [0.024, -0.03], [0.03, -0.014], [0.03, 0.014], [0.024, 0.03], [0, 0.034]], [ex + 0.235, T + 0.112, z0 - 0.165], [0, 0, Math.PI / 2 + 0.16]);
  F.turned(m.iron, [[0.026, 0], [0.012, 0.01], [0.009, 0.075], [0.014, 0.08], [0, 0.084]], [ex - 0.08, T, z0 - 0.165]);
  // Loose ends of gut from it across the baize.
  for (let k = 0; k < 4; k += 1) F.bent(m.string, [[ex + 0.09, T + 0.108, ez - 0.05 + k * 0.03], [ex + 0.17, T + 0.09 + 0.02 * k, ez - 0.03 + k * 0.03], [ex + 0.27, T + 0.012, ez + 0.02 * Math.sin(k * 2.3)], [ex + 0.33 + 0.03 * k, T + 0.006, ez + 0.06 * Math.sin(k * 1.7)]], 0.0009, 16, false, 4);
  // Reels of gut on a rod along the back, each its own colour, one run half off.
  const rack = T + 0.137, rz = 0.062;
  F.bar(m.brass, [0.05, rack, rz], [0.43, rack, rz], 0.005);
  for (const x of [0.052, 0.426]) F.box(m.oakRed, 0.014, 0.08, rz + 0.012, [x, rack, (rz + 0.012) / 2], undefined, 0.004);
  ['string', 'red', 'blue', 'white'].forEach((ink, k) => {
    const x = 0.108 + k * 0.086, r = [0.036, 0.03, 0.038, 0.022][k];
    F.turned(m.ash, [[0.042, 0], [0.043, 0.004], [0.042, 0.008], [0.016, 0.009], [0.016, 0.049], [0.042, 0.05], [0.043, 0.054], [0.042, 0.058]], [x + 0.029, rack, rz], [0, 0, Math.PI / 2]);
    F.turned(m[ink], Array.from({ length: 9 }, (_, j) => [r + (j % 2 ? 0.0012 : 0), 0.009 + j * 0.005]), [x + 0.029, rack, rz], [0, 0, Math.PI / 2]);
  });
  // A little iron vice at the bench's end, a glue pot with its brush, a jar of awls and pencils, a cake of wax, his spectacles.
  const vx = long / 2 - 0.11, vz = z0 + 0.13;
  F.box(m.iron, 0.07, 0.03, 0.07, [vx, T + 0.018, vz], undefined, 0.006);
  for (const [z, d] of [[-0.016, 0.02], [0.022, 0.018]]) F.box(m.iron, 0.075, 0.055, d, [vx, T + 0.062, vz + z], undefined, 0.005);
  F.bar(m.steel, [vx, T + 0.05, vz + 0.03], [vx, T + 0.05, vz + 0.085], 0.006);
  F.bar(m.steel, [vx - 0.045, T + 0.05, vz + 0.08], [vx + 0.045, T + 0.05, vz + 0.08], 0.0036);
  for (const s of [-1, 1]) F.put(m.steel, new THREE.SphereGeometry(0.0065, 10, 8), [vx + s * 0.045, T + 0.05, vz + 0.08]);
  const px = 0.37, pz = 0.19;
  F.turned(m.enamel, [[0, 0], [0.036, 0.002], [0.043, 0.02], [0.043, 0.06], [0.04, 0.068], [0.044, 0.072], [0.041, 0.074], [0.037, 0.066], [0.037, 0.05], [0, 0.049]], [px, T + 0.004, pz]);
  F.bent(m.steel, [[px - 0.043, T + 0.068, pz], [px - 0.03, T + 0.06, pz + 0.04], [px + 0.03, T + 0.06, pz + 0.04], [px + 0.043, T + 0.068, pz]], 0.0018, 14, false, 5);
  F.bar(m.ash, [px + 0.012, T + 0.05, pz], [px + 0.05, T + 0.17, pz + 0.07], 0.0052);
  F.turned(m.white, [[0, 0], [0.034, 0.002], [0.036, 0.078], [0.038, 0.082], [0.034, 0.082], [0.032, 0.012]], [px + 0.115, T + 0.004, pz - 0.035]);
  for (let j = 0; j < 7; j += 1) { const a = 0.6 + j * 2.4, x = px + 0.115 + Math.cos(a) * 0.017, z = pz - 0.035 + Math.sin(a) * 0.017, tip = [x + Math.cos(a) * 0.022, T + 0.13 + 0.05 * scatter(j * 3.1), z + Math.sin(a) * 0.022]; F.bar(m[['oak', 'steel', 'red', 'oakRed', 'blue', 'ash', 'steel'][j]], [x, T + 0.016, z], tip, 0.0038); if (j % 3 === 1) F.turned(m.oakRed, [[0.006, 0], [0.0105, 0.012], [0.008, 0.03], [0, 0.036]], tip); }
  F.turned(m.wax, [[0, 0.018], [0.026, 0.017], [0.03, 0.01], [0.03, 0.003], [0.028, 0]].reverse(), [0.05, T + 0.004, z0 + 0.15]);
  for (const s of [-1, 1]) F.put(m.brass, new THREE.TorusGeometry(0.017, 0.0014, 6, 24).rotateX(Math.PI / 2 - 0.2), [0.29 + s * 0.02, T + 0.012, z0 + 0.15]);
  F.bent(m.brass, [[0.274, T + 0.014, z0 + 0.142], [0.29, T + 0.018, z0 + 0.138], [0.306, T + 0.014, z0 + 0.142]], 0.0013, 8, false, 4);
  for (const s of [-1, 1]) F.bent(m.brass, [[0.29 + s * 0.037, T + 0.013, z0 + 0.15], [0.29 + s * 0.03, T + 0.008, z0 + 0.1], [0.29 - s * 0.03, T + 0.006, z0 + 0.075]], 0.0012, 10, false, 4);
  // On the wall over it a rack of his tools, each in its own outline: shears, pliers, a hammer, awls, a rasp.
  const ry = 1.26;
  F.box(m.oakRed, 0.44, 0.42, 0.016, [0, ry, 0.008], undefined, 0.005);
  F.box(m.baize, 0.41, 0.39, 0.004, [0, ry, 0.017]);
  const hang = (x, y) => F.turned(m.brass, [[0.006, 0], [0.003, 0.004], [0.003, 0.022], [0.006, 0.026], [0, 0.028]], [x, y, 0.018], quarter, 10);
  for (const s of [-1, 1]) {                           // shears
    F.box(m.steel, 0.014, 0.13, 0.004, [-0.14 + s * 0.012, ry - 0.06, 0.028 + s * 0.002], [0, 0, s * 0.13], 0.0015);
    F.put(m.black, new THREE.TorusGeometry(0.019, 0.0045, 7, 20), [-0.14 + s * 0.02, ry + 0.1, 0.03], [0, 0, 0], [0.8, 1.25, 1]);
    F.bar(m.black, [-0.14 + s * 0.012, ry + 0.078, 0.03], [-0.14 - s * 0.004, ry + 0.01, 0.03], 0.0045);
    F.bent(m.red, [[-0.05 + s * 0.006, ry + 0.02, 0.028], [-0.05 + s * 0.022, ry - 0.03, 0.028], [-0.05 + s * 0.016, ry - 0.11, 0.028]], 0.0058, 12, false, 8);   // pliers
    F.box(m.steel, 0.012, 0.048, 0.01, [-0.05 + s * 0.0065, ry + 0.046, 0.028], [0, 0, -s * 0.08], 0.003);
  }
  screw(F, m.steel, -0.14, ry + 0.01, 0.034, 0.008);
  screw(F, m.steel, -0.05, ry + 0.02, 0.034, 0.008);
  F.turned(m.ash, [[0.009, 0], [0.011, 0.04], [0.007, 0.12], [0.006, 0.19]], [0.04, ry - 0.13, 0.03]);
  F.turned(m.steel, [[0.011, 0], [0.012, 0.014], [0.008, 0.022], [0.009, 0.05], [0.003, 0.074]], [0.012, ry + 0.066, 0.03], [0, 0, -Math.PI / 2]);
  [0.1, 0.135, 0.17].forEach((x, k) => { F.turned(m[['oakDark', 'ash', 'oakRed'][k]], [[0.004, 0], [0.012, 0.012], [0.014, 0.034], [0.008, 0.056], [0, 0.06]], [x, ry + 0.03 - k * 0.012, 0.03]); F.bar(m.steel, [x, ry + 0.034 - k * 0.012, 0.03], [x, ry - 0.04 - k * 0.03, 0.03], 0.0022); });
  for (const [x, y] of [[-0.14, ry + 0.13], [-0.05, ry + 0.075], [0.04, ry + 0.04], [0.1, ry + 0.1], [0.135, ry + 0.09], [0.17, ry + 0.08]]) hang(x, y);
}

///////////////
// Lockers, a stool, what hangs on pegs
///////////////

// A locker's door `w` by `h`: stiles and rails about two sunk panels, seven slats over and under, hinges, a catch.
export function lockerDoor(F, m, w, h, number, seed) {
  const s = 0.06, t = 0.024;
  for (const x of [-1, 1]) F.box(m.oak, s, h, t, [x * (w - s) / 2, h / 2, 0], undefined, 0.005);
  for (const [y, b] of [[0.045, 0.09], [0.4, 0.06], [h - 0.42, 0.075], [h - 0.045, 0.09]]) F.box(m.oak, w - s * 2 + 0.004, b, t - 0.002, [0, y, 0], undefined, 0.004);
  F.box(m.oakDark, w - s * 2, h - 0.1, 0.005, [0, h / 2, -0.009]);
  for (const [y0, y1] of [[0.105, 0.37], [h - 0.375, h - 0.1]]) {
    const n = 7;
    for (let k = 0; k < n; k += 1) F.box(m.oakRed, w - s * 2 + 0.004, 0.036, 0.006, [0, y0 + ((k + 0.5) / n) * (y1 - y0), -0.001], [0.66, 0, 0], 0.002);
  }
  F.fielded(m.oakRed, w - s * 2 - 0.004, h - 0.42 - 0.0375 - 0.43 - 0.004, [0, (h - 0.4575 + 0.43) / 2, -0.004], undefined, 0.034, 0.013);
  number([0, h - 0.42, t / 2]);
  for (const y of [0.2, h - 0.2]) { F.turned(m.brass, [[0.0065, -0.034], [0.0065, 0.034]], [-w / 2 + 0.002, y, t / 2]); for (const e of [-0.037, 0.037]) F.put(m.brass, new THREE.SphereGeometry(0.0075, 8, 6), [-w / 2 + 0.002, y + e, t / 2]); F.box(m.brass, 0.036, 0.055, 0.003, [-w / 2 + 0.022, y, t / 2 + 0.001], undefined, 0.001); }
  // A turning catch, its plate rubbed bright; a scrap of card under one, somebody's name on none.
  F.box(m.brass, 0.034, 0.1, 0.004, [w / 2 - 0.032, 0.98, t / 2 + 0.002], undefined, 0.0015);
  F.turned(m.brass, [[0.011, 0], [0.012, 0.004], [0.006, 0.01], [0.006, 0.02], [0.014, 0.028], [0.012, 0.036], [0, 0.038]], [w / 2 - 0.032, 1.0, t / 2 + 0.002], quarter);
  F.turned(m.black, [[0.0045, 0], [0, 0.001]], [w / 2 - 0.032, 0.955, t / 2 + 0.0042], quarter, 10);
  if (seed % 2) F.box(m.brass, 0.075, 0.034, 0.003, [0, 1.12, t / 2 - 0.0005], [0, 0, 0.02], 0.001);
}

// An umbrella hung by its handle, which asks a question: rolled, its cloth in eight folds under a strap.
export function umbrella(F, m) {
  const folds = 8, rows = [[0.006, -0.86], [0.013, -0.8], [0.024, -0.66], [0.031, -0.5], [0.034, -0.34], [0.027, -0.22], [0.03, -0.16], [0.012, -0.12]], sides = 48, pos = [], index = [], uv = [];
  rows.forEach(([r, y], i) => { for (let j = 0; j <= sides; j += 1) { const a = (j / sides) * TAU, twist = a + y * 1.9, q = ((((twist * folds) / TAU) % 1) + 1) % 1, d = r * (0.74 + 0.34 * q ** 0.7); pos.push(Math.cos(a) * d, y, Math.sin(a) * d); uv.push(j / sides, i); } });
  for (let i = 0; i + 1 < rows.length; i += 1) for (let j = 0; j < sides; j += 1) { const a = i * (sides + 1) + j, b = a + sides + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  F.put(m.brolly, g, [0, 0, 0]);
  F.turned(m.brolly, [[0.0315, -0.24], [0.033, -0.236], [0.033, -0.218], [0.0315, -0.214]], [0, 0, 0]);
  F.turned(m.brass, [[0.0065, 0], [0.0065, 0.004], [0, 0.006]], [0, -0.227, 0.033], quarter, 12);
  F.turned(m.steel, [[0, -0.95], [0.0035, -0.945], [0.005, -0.86], [0.008, -0.85]], [0, 0, 0]);
  for (let k = 0; k < folds; k += 1) { const a = (k / folds) * TAU; F.bar(m.steel, [Math.cos(a) * 0.013, -0.128, Math.sin(a) * 0.013], [Math.cos(a) * 0.018, -0.106, Math.sin(a) * 0.018], 0.0014); }
  F.bar(m.steel, [0, -0.14, 0], [0, 0.0, 0], 0.0052);
  F.turned(m.brass, [[0.012, 0], [0.0135, 0.006], [0.012, 0.018]], [0, -0.07, 0]);
  F.bent(m.red, [[0, -0.052, 0], [0, 0.0, 0], [0.012, 0.03, 0], [0.05, 0.056, 0], [0.066, 0.1, 0], [0.045, 0.145, 0], [0, 0.158, 0], [-0.045, 0.142, 0], [-0.062, 0.104, 0]], 0.0115, 40, false, 14);
  F.put(m.red, new THREE.SphereGeometry(0.0125, 14, 10), [-0.062, 0.104, 0]);
}

// A string bag of balls, by its drawn neck: a net of cords over them, each ball seen through it.
export function ballBag(F, m) {
  const shape = (v) => { const y = -0.36 + 0.36 * v; return [y, v < 0.72 ? 0.092 * Math.sqrt(Math.max(0.02, 1 - ((v - 0.34) / 0.4) ** 2 * (v < 0.34 ? 1.3 : 0.86))) : 0.034 * (1 - v) / 0.28 + 0.006]; };
  for (let k = 0; k < 11; k += 1) for (const s of [-1, 1]) F.bent(m.straw, Array.from({ length: 13 }, (_, j) => { const v = j / 12, [y, r] = shape(v), a = (k / 11) * TAU + s * v * 2.1; return [Math.cos(a) * r, y, Math.sin(a) * r]; }), 0.0014, 20, false, 4);
  const at = [[0, -0.31, 0], [0.045, -0.27, 0.02], [-0.04, -0.27, 0.028], [0.0, -0.265, -0.045], [0.02, -0.215, 0.034], [-0.042, -0.21, -0.012], [0.038, -0.2, -0.026], [0.0, -0.165, 0.004]];
  at.forEach(([x, y, z], k) => F.put(m[['rubber', 'white', 'red', 'rubber', 'wax', 'blue', 'white', 'rubber'][k]], new THREE.SphereGeometry(0.0315, 18, 12), [x, y, z]));
  F.bent(m.straw, [[0, 0.004, 0], [0.012, 0.06, 0.004], [0.006, 0.13, 0], [-0.008, 0.06, -0.004], [0, 0, 0]], 0.0028, 22, false, 6);
  F.turned(m.straw, [[0.008, -0.012], [0.011, -0.006], [0.011, 0.004], [0.007, 0.01]], [0, 0, 0]);
}

// A canvas holdall slumped where it was dropped, its mouth open: leather ends and straps, brass buckles, a name nobody can read on
// its tag. Its length along x.
export function holdall(F, m) {
  const long = 0.56, rows = 13, ring = 26, pos = [], uv = [], index = [];
  for (let i = 0; i <= rows; i += 1) {
    const u = i / rows, end = Math.min(1, Math.min(u, 1 - u) * 9), sag = 0.018 * Math.sin(u * 9.4 + 0.6);
    for (let j = 0; j <= ring; j += 1) {
      const a = (j / ring) * TAU, s = Math.sin(a), c = Math.cos(a), top = s > 0.55 ? (s - 0.55) * 0.16 * Math.sin(u * Math.PI) : 0;
      const crease = 0.006 * Math.sin(u * 31 + a * 3) + 0.004 * Math.sin(u * 17 - a * 5);
      pos.push((u - 0.5) * long, Math.max(0.004, 0.125 + s * (0.13 + sag - top + crease) * (0.72 + 0.28 * end)), c * (0.125 + crease) * (0.72 + 0.28 * end));
      uv.push(u * long * 3, (j / ring) * 2.4);
    }
  }
  for (let i = 0; i < rows; i += 1) for (let j = 0; j < ring; j += 1) { const a = i * (ring + 1) + j, b = a + ring + 1; index.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  F.put(m.duck, g, [0, 0, 0]);
  for (const s of [-1, 1]) {
    F.put(m.hide, new THREE.SphereGeometry(1, 22, 12), [s * (long / 2 - 0.006), 0.115, 0], [0, 0, 0], [0.022, 0.104, 0.098]);
    F.bent(m.oakDark, Array.from({ length: 20 }, (_, k) => { const a = (k / 20) * TAU; return [s * (long / 2 - 0.004), 0.115 + Math.sin(a) * 0.099, Math.cos(a) * 0.093]; }), 0.0045, 30, true, 6);
    // Two straps right round it, a buckle on each, and the handles they run up into.
    const x = s * 0.135;
    for (let k = 0; k < 15; k += 1) { const a = -0.75 + (k / 14) * (Math.PI + 1.5); F.box(m.hide, 0.03, 0.038, 0.005, [x, 0.125 + Math.sin(a) * 0.136, Math.cos(a) * 0.131], [-a, 0, 0]); }
    F.box(m.brass, 0.042, 0.03, 0.006, [x, 0.17, 0.128], [-0.36, 0, 0], 0.004);
    F.box(m.black, 0.027, 0.016, 0.0066, [x, 0.17, 0.1285], [-0.36, 0, 0]);
    F.bent(m.hide, [[-0.135, 0.2, s * 0.116], [-0.12, 0.27, s * 0.12], [-0.04, 0.3 - (s > 0 ? 0.05 : 0), s * 0.14], [0.04, 0.3 - (s > 0 ? 0.055 : 0), s * 0.145], [0.12, 0.26, s * 0.12], [0.135, 0.2, s * 0.116]], 0.0085, 24, false, 8);
  }
  // Its mouth, unlaced, dark inside, eyelets down both lips.
  F.put(m.black, new THREE.SphereGeometry(1, 22, 8), [0.02, 0.236, 0], [0, 0, 0], [0.17, 0.012, 0.05]);
  for (const s of [-1, 1]) {
    F.bent(m.duck, Array.from({ length: 9 }, (_, k) => { const u = k / 8 - 0.5; return [0.02 + u * 0.36, 0.238 + 0.012 * Math.sin(k * 2.1), s * 0.056 * Math.sqrt(Math.max(0, 1 - 3.9 * u * u))]; }), 0.0075, 20, false, 7);
    for (let k = -2; k <= 2; k += 1) F.turned(m.brass, [[0.0055, 0], [0.0065, 0.002], [0.003, 0.003]], [0.02 + k * 0.06, 0.247, s * 0.056], [0, 0, 0], 8);
  }
  F.box(m.hide, 0.05, 0.075, 0.003, [0.2, 0.12, 0.137], [0.12, 0, 0.2], 0.001);
  F.box(m.white, 0.036, 0.05, 0.0036, [0.2, 0.118, 0.1385], [0.12, 0, 0.2]);
}

///////////////
// The vine
///////////////

// A vine along `points`, its stem and its leaves, silver over and dark under, hanging where nothing holds them. Three stuffs
// share the leaves between them. `every` how far from leaf to leaf, `hang` how far each lolls, `size` a leaf's length.
export function vine(F, m, points, { every = 0.035, size = 0.09, thick = 0.007, seed = 1, spread = 0.07 } = {}) {
  const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), long = line.getLength(), n = Math.round(long / every), r = (k) => scatter(seed * 17.3 + k);
  F.bent(m.stem, line.getSpacedPoints(Math.max(4, Math.round(long / 0.09))).map((p, k) => [p.x + 0.012 * Math.sin(k * 1.7 + seed), p.y, p.z + 0.012 * Math.cos(k * 2.1 + seed)]), thick, Math.max(8, Math.round(long / 0.05)), false, 5);
  const inks = ['leaf', 'leafPale', 'leafRust'], heaps = inks.map(() => []), at = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  for (let k = 0; k < n; k += 1) {
    line.getPointAt((k + r(k) * 0.8) / n, at);
    const a = r(k * 3.1) * TAU, l = size * (0.55 + 0.75 * r(k * 5.3)), w = l * (0.17 + 0.05 * r(k * 2.7));
    // Each points out and down, its blade folded along its rib and bowed under its own weight.
    way.set(Math.cos(a), -0.35 - 1.2 * r(k * 7.1), Math.sin(a)).normalize();
    side.set(-Math.sin(a), 0.5 * (r(k * 9.7) - 0.5), Math.cos(a)).normalize();
    up.crossVectors(side, way).normalize();
    at.x += Math.cos(a) * spread * r(k * 11.3) * 0.5;
    at.z += Math.sin(a) * spread * r(k * 11.3) * 0.5;
    const spot = (u, s, h) => [0, 1, 2].map((i) => at.getComponent(i) + way.getComponent(i) * u * l + side.getComponent(i) * s * w + up.getComponent(i) * h * w - (i === 1 ? 0.22 * u * u * l : 0));
    const [b, l1, r1, c1, l2, r2, c2, t] = [spot(0, 0, 0), spot(0.32, -0.92, 0.5), spot(0.32, 0.92, 0.5), spot(0.32, 0, 0), spot(0.68, -0.72, 0.4), spot(0.68, 0.72, 0.4), spot(0.68, 0, 0), spot(1, 0, 0.1)];
    const pick = r(k * 13.7);
    heaps[pick > 0.9 ? 2 : pick > 0.45 ? 1 : 0].push(b, c1, l1, b, r1, c1, l1, c1, c2, l1, c2, l2, c1, r1, r2, c1, r2, c2, l2, c2, t, c2, r2, t);
  }
  heaps.forEach((list, k) => {
    if (!list.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(list.length * 2), 2));
    g.computeVertexNormals();
    g.userData.both = true;
    F.put(m[inks[k]], g, [0, 0, 0]);
  });
}

///////////////
// Stone, cloth
///////////////

// The stones about an arch of radius `r` sprung at y0 over (x0): `count` of them, every other one longer, a carved key.
export function voussoirs(F, m, x0, y0, r, count, depth = 0.05) {
  for (let k = 0; k < count; k += 1) {
    const gap = 0.006, key = k === (count - 1) / 2, a0 = (k / count) * Math.PI + gap / r, a1 = ((k + 1) / count) * Math.PI - gap / r, out = r + (key ? 0.42 : k % 2 ? 0.27 : 0.33), s = new THREE.Shape();
    const p = (a, d) => new THREE.Vector2(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d);
    s.moveTo(...p(a0, r).toArray());
    s.lineTo(...p(a0, out).toArray());
    for (let j = 1; j <= 3; j += 1) s.lineTo(...p(a0 + ((a1 - a0) * j) / 3, out).toArray());
    for (let j = 3; j >= 0; j -= 1) s.lineTo(...p(a0 + ((a1 - a0) * j) / 3, r).toArray());
    const deep = depth * (key ? 2 : 0.85 + 0.3 * scatter(k * 3.7));
    F.put(m.stone, new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: -0.009, bevelThickness: 0.012, bevelSegments: 1 }), [0, 0, 0]);
    if (key) { const c = p(Math.PI / 2, r + 0.22); F.turned(m.stone, [[0.12, 0], [0.12, 0.014], [0.1, 0.02], [0.092, 0.01], [0.05, 0.01], [0.044, 0.024], [0, 0.03]], [c.x, c.y, deep + 0.012], quarter, 36); for (let j = 0; j < 5; j += 1) { const a = j * 1.257 + 0.4; F.put(m.stone, new THREE.TorusGeometry(0.017, 0.0045, 6, 16), [c.x + Math.cos(a) * 0.071, c.y + Math.sin(a) * 0.071, deep + 0.024]); } }
  }
}
// A side of the opening from y0 up to y1 in stones long and short by turns, its inner edge at `x`, running out toward `s`.
export function quoins(F, m, x, y0, y1, s, depth = 0.05) {
  const n = Math.round((y1 - y0) / 0.29), h = (y1 - y0) / n;
  for (let k = 0; k < n; k += 1) { const w = k % 2 ? 0.25 : 0.36, d = depth * (0.85 + 0.3 * scatter(k * 2.9 + x)); F.box(m.stone, w, h - 0.011, d, [x + (s * w) / 2, y0 + (k + 0.5) * h, d / 2], undefined, 0.012); }
}

// A banner `w` by `h` hung from a brass pole, its cloth in soft folds, its foot cut to two points and weighted with tassels.
export function banner(F, m, cloth, w, h) {
  const nx = 18, ny = 14, g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) / w, v = 0.5 - p.getY(i) / h, foot = Math.max(0, v - 0.86) / 0.14;
    p.setXYZ(i, u * w * (1 - 0.05 * Math.sin(v * 2.6)), -v * h + foot * 0.17 * h * (0.5 - Math.abs(Math.abs(u) - 0.25) * 2) * -1, 0.034 + (0.35 + v) * 0.017 * Math.sin(u * 17 + v * 1.6) + 0.008 * Math.sin(u * 31 + v * 4));
  }
  g.computeVertexNormals();
  F.put(cloth, g, [0, 0, 0]);
  F.bar(m.brass, [-w / 2 - 0.07, 0.008, 0.034], [w / 2 + 0.07, 0.008, 0.034], 0.013);
  for (const s of [-1, 1]) {
    F.turned(m.brass, [[0.013, 0], [0.022, 0.008], [0.014, 0.018], [0.026, 0.036], [0.018, 0.058], [0, 0.07]], [s * (w / 2 + 0.07), 0.008, 0.034], [0, 0, (-s * Math.PI) / 2]);
    F.bent(m.rope, [[s * (w / 2 + 0.04), 0.01, 0.036], [s * w * 0.27, 0.15, 0.022], [0, 0.27, 0.014]], 0.006, 16, false, 6);
    const y = -h - 0.17 * h * 0.5;
    F.turned(m.rope, [[0.004, 0.03], [0.012, 0.018], [0.013, 0.004], [0.007, -0.004], [0.014, -0.014], [0.02, -0.075], [0, -0.076]].reverse(), [s * w * 0.25, y, 0.04]);
  }
  F.turned(m.brass, [[0.018, 0], [0.012, 0.01], [0.008, 0.02], [0.012, 0.026], [0, 0.03]], [0, 0.27, 0], quarter);
}
