// How the glass way (glass.js) stands and what a hand meets in it: each blade's foot and shoulder, the drop
// at its crown, a rail either side with the names of what hangs out there, the floor's own joints, the
// bench's legs. All of it is slender and keeps to the frame: the glass itself stays clear.
import { THREE, canvasTex } from './kit.js';
import { TAU, steps, cast, turned, vine, tube, hoop, ball, bare, block } from './glass-cast.js';
import { WAY, PATH } from './glass-light.js';

const { cos, sin, PI } = Math;
const FACE = '"Gill Sans", "Gill Sans MT", "Trebuchet MS", sans-serif';
const RAIL = { x: WAY.half - 0.12, y: 1.02 };
const ribAt = (k) => WAY.from - k * WAY.bay;

// What lies that way, more or less: right of the walk and left of it, bay by bay.
const NAMES = [['SOL', 'third one out. be kind'], ['KASTERBOROUS', 'was here'], ['THE MEDUSA CASCADE', 'shut the door after you'], ['MUTTER’S SPIRAL', 'home of the chip'], ['THE EYE OF ORION', 'restful']]
  .flatMap((right, k) => [right, [['VORTIS', 'mind the residents'], ['ANDROMEDA', 'two million years, or lunch'], ['METEBELIS', 'bring a stone. leave a stone'], ['POOSH', 'moon mislaid'], ['THE END OF IT ALL', 'very good chips']][k]]);
const PLATES = `
  vec4 cut = texture2D(words, vUvG);
  gl_FragColor = vec4(cut.rgb * G_LINE * (0.20 + 0.20 * vUvG.y) * (1.0 + 0.35 * gBeat(vAt.xz)) + cut.rgb * gSun(vAt) * 0.5, 1.0);
`;

// On low only what the rest hangs by is there: the feet, the rails with their names, the bench.
export function fitted(put, way, { iron, silver, gold, thread }, { plain }) {
  const words = canvasTex(1024, 1280, (pen, w, h) => {
    NAMES.forEach(([name, note], k) => {
      const [x, y] = [0, k * 128];
      pen.fillStyle = '#B08A4E'; pen.fillRect(x, y, w, 128);
      for (let q = 0; q < 120; q += 1) { pen.fillStyle = q % 2 ? 'rgba(255,244,214,0.12)' : 'rgba(50,28,8,0.12)'; pen.fillRect((q * 379) % w, y + ((q * 47) % 128), 60 + ((q * 31) % 120), 1.5); }
      pen.fillStyle = '#1E1206'; for (let q = 0; q <= 60; q += 1) pen.fillRect(14 + q * 16.6, y + 4, q % 5 ? 1.5 : 3, q % 5 ? 12 : 22);
      pen.textBaseline = 'middle'; pen.textAlign = 'left'; pen.font = '700 58px ' + FACE; pen.letterSpacing = '7px'; pen.fillText(name, 30, y + 76, 600); pen.letterSpacing = '0px';
      pen.textAlign = 'right'; pen.font = 'italic 400 38px Didot, "Times New Roman", serif'; pen.fillText(note, w - 28, y + 80, 370);
    });
  });
  const named = way.seen(PLATES, { head: 'uniform sampler2D words;\n', uniforms: { words: { value: words } } });
  // What is cut in the floor holds the light that runs through the slab.
  const cutIn = way.seen(`
  float beat = gBeat(vAt.xz);
  gl_FragColor = vec4(G_LINE * (0.13 + 0.10 * beat) + gSun(vAt) * 0.35, 1.0);
`, { more: { side: THREE.DoubleSide } });
  const glows = (g) => { g.attributes.uv.array.fill(1); return g; };
  const n = (full, low) => (plain ? low : full);

  ///////////////
  // Each blade
  ///////////////
  for (let k = 0; k <= WAY.bays; k += 1) for (const s of [-1, 1]) {
    const z = ribAt(k), x = s * WAY.half, inward = (o) => x - s * o;
    // Its foot: a stepped shoe, a scroll let down before and behind it, a pin through it.
    put(iron, block(0.13, 0.05, 0.10, 0.008), [inward(0.045), 0.004, z]);
    if (!plain) { put(silver, block(0.105, 0.035, 0.074, 0.007), [inward(0.04), 0.052, z]); }
    if (!plain) { put(iron, block(0.09, 0.15, 0.05, 0.01), [inward(0.036), 0.085, z]); }
    if (!plain) { put(gold, hoop(0.030, 0.0055, n(14, 8), 4), [inward(0.083), 0.155, z], [0, PI / 2, 0]); }
    if (!plain) { put(silver, ball(0.0145, 8, 4), [inward(0.085), 0.155, z]); }
    for (const e of [-1, 1]) if (!plain && !(k === 0 && e > 0) && !(k === WAY.bays && e < 0)) {
      const coil = Array.from({ length: 9 }, (_, i) => { const t = i / 8, a = -0.4 + t * 5.2, r = 0.052 * (1 - t * 0.72); return [inward(0.03), 0.068 + r * sin(a), z + e * (0.245 + r * cos(a)), 0.0085 - 0.0035 * t]; });
      put(silver, vine([[inward(0.03), 0.42, z + e * 0.016, 0.005], [inward(0.03), 0.27, z + e * 0.03, 0.0085], [inward(0.03), 0.13, z + e * 0.12, 0.010], ...coil], n(22, 10), n(5, 3)), [0, 0, 0]);
      put(gold, ball(0.0125, 6, 4), [inward(0.03), 0.075, z + e * 0.243]);
    }
    // Its shoulder, where the vault springs: a collar, and two leaves of iron that open along the glass.
    if (!plain) { put(silver, block(0.082, 0.03, 0.046, 0.006), [inward(0.034), WAY.spring - 0.05, z]); put(iron, block(0.092, 0.05, 0.054, 0.008), [inward(0.036), WAY.spring - 0.02, z]); put(silver, block(0.082, 0.03, 0.046, 0.006), [inward(0.034), WAY.spring + 0.03, z]); }
    for (const e of [-1, 1]) if (!plain && !(k === 0 && e > 0) && !(k === WAY.bays && e < 0)) {
      put(iron, vine([[inward(0.03), WAY.spring, z, 0.009], [inward(0.03), WAY.spring + 0.11, z + e * 0.12, 0.0075], [inward(0.045), WAY.spring + 0.17, z + e * 0.3, 0.0055], [inward(0.05), WAY.spring + 0.12, z + e * 0.42, 0.004], [inward(0.045), WAY.spring + 0.06, z + e * 0.38, 0.0035], [inward(0.045), WAY.spring + 0.085, z + e * 0.335, 0.003]], n(12, 7), n(4, 3)), [0, 0, 0]);
      put(gold, ball(0.010, 6, 4), [inward(0.045), WAY.spring + 0.088, z + e * 0.345]);
    }
  }
  // The crown of each: a drop turned like a plumb bob, a point of light at its tip; and one slim bar that ties them all.
  const top = WAY.spring + WAY.half;
  for (let k = 0; k <= WAY.bays; k += 1) {
    if (!plain) { put(silver, turned([[0, -0.30], [0.007, -0.27], [0.012, -0.245], [0.007, -0.225], [0.019, -0.19], [0.031, -0.14], [0.022, -0.098], [0.033, -0.085], [0.036, -0.062], [0.05, -0.05], [0.05, -0.03]], n(20, 10)), [0, top, ribAt(k)]); }
    if (!plain) { put(thread, glows(ball(0.009, 10, 7)), [0, top - 0.308, ribAt(k)]); }
  }
  const along = (section, x, y, out, side, z0 = WAY.from, z1 = WAY.to) => cast(section, [z0, z1].map((z) => ({ at: [x, y, z], out, side })));
  put(iron, along([[0, -0.007], [0.030, -0.006], [0.034, 0], [0.030, 0.006], [0, 0.007]], 0, top, [0, -1, 0], [1, 0, 0]), [0, 0, 0]);
  for (const s of [-1, 1]) put(iron, along([[0, -0.006], [0.024, -0.005], [0.027, 0], [0.024, 0.005], [0, 0.006]], s * WAY.half, WAY.spring, [-s, 0, 0], [0, 1, 0]), [0, 0, 0]);

  ///////////////
  // The rails
  ///////////////
  const oval = Array.from({ length: n(15, 9) }, (_, i, all) => { const a = -PI + (i / (n(15, 9) - 1)) * TAU; return [0.024 * cos(a), 0.0165 * sin(a)]; });
  for (let k = 0; k < WAY.bays; k += 1) for (const s of [-1, 1]) {
    const x = s * RAIL.x, z0 = ribAt(k) - (s < 0 && k === 4 ? 0.46 : 0), z1 = ribAt(k + 1), mid = (z0 + z1) / 2;
    put(silver, along(oval, x, RAIL.y, [-s, 0, 0], [0, 1, 0], z0 - 0.05, z1 + 0.05), [0, 0, 0]);
    put(thread, glows(along([[0.004, -0.0022], [0.004, 0.0022]], x, RAIL.y - 0.0145, [0, -1, 0], [0, 0, 1].map((v, i) => (i ? 0 : 1)), z0 - 0.12, z1 + 0.12)), [0, 0, 0]);
    for (const [z, e] of [[z0, -1], [z1, 1]]) {
      put(silver, vine([[s * (WAY.half - 0.05), RAIL.y - 0.12, z + e * 0.004, 0.006], [s * (WAY.half - 0.09), RAIL.y - 0.11, z + e * 0.03, 0.0075], [x, RAIL.y - 0.065, z + e * 0.075, 0.0075], [x, RAIL.y - 0.012, z + e * 0.085, 0.0065]], n(8, 3), n(5, 3)), [0, 0, 0]);
      if (!plain) { put(gold, turned([[0.0, 0], [0.012, 0.004], [0.019, 0.014], [0.0205, 0.026], [0.027, 0.032], [0.0275, 0.04], [0.02, 0.046]], n(11, 6)).applyMatrix4(new THREE.Matrix4().makeRotationX((e * PI) / 2)), [x, RAIL.y, z + e * 0.012]); }
    }
    // A slim stand under its middle.
    if (!plain) { put(iron, turned([[0.045, 0], [0.047, 0.007], [0.04, 0.014], [0.02, 0.026], [0.0105, 0.05], [0.0085, 0.4], [0.014, 0.43], [0.0085, 0.46], [0.0075, 0.88], [0.0135, 0.93], [0.018, 0.975], [0.012, 1.0]], n(9, 6)), [x, 0.004, mid]); }
    if (!plain) { put(gold, hoop(0.014, 0.0035, n(14, 8), 4), [x, 0.434, mid], [PI / 2, 0, 0]); }
    // What is out there, cut in brass and lit by the rail.
    const plate = new THREE.PlaneGeometry(0.62, 0.0775), uv = plate.attributes.uv, row = k * 2 + (s < 0 ? 1 : 0), lie = new THREE.Matrix4().makeRotationY(-s * PI / 2).multiply(new THREE.Matrix4().makeRotationX(-0.72));
    for (let i = 0; i < 4; i += 1) uv.setXY(i, uv.getX(i), 1 - (row + 1 - uv.getY(i)) / 10);
    const at = [x - s * 0.052, RAIL.y - 0.004, mid - 0.62];
    put(named, plate.applyMatrix4(lie), at);
    put(silver, bare(new THREE.BoxGeometry(0.64, 0.094, 0.005)).applyMatrix4(lie), [at[0] + s * 0.003, at[1] - 0.0034, at[2]]);
  }

  ///////////////
  // The floor
  ///////////////
  // A flat bar over every blade, screwed down, a wheel let into the glass at the middle of each bay: the ways a
  // ship can turn; and a lip of metal either side of the light the walk runs between.
  if (plain) return;
  const UP = 0.0046, flat = (g) => bare(g).rotateX(-PI / 2);
  for (let k = 0; k <= WAY.bays; k += 1) {
    put(iron, cast([[0, -0.017], [0.0035, -0.013], [0.0035, 0.013], [0, 0.017]], [-WAY.half, WAY.half].map((x) => ({ at: [x, UP, ribAt(k)], out: [0, 1, 0], side: [0, 0, 1] }))), [0, 0, 0]);
    for (const x of [-2.2, -PATH.half, -0.9, 0, 0.9, PATH.half, 2.2]) { put(silver, turned([[0.0, 0.0046], [0.0075, 0.0046], [0.0095, 0.0035], [0.0095, 0.0]].reverse(), n(7, 5)), [x, UP + 0.003, ribAt(k)]); if (Math.abs(x) === PATH.half) { put(silver, flat(new THREE.RingGeometry(0.036, 0.046, n(28, 14), 1)), [x, UP + 0.004, ribAt(k)]); put(gold, flat(new THREE.CircleGeometry(0.030, n(20, 10))), [x, UP + 0.0036, ribAt(k)]); } }
  }
  for (const s of [-1, 1]) for (const o of [-0.021, 0.021]) put(silver, cast([[0, -0.0045], [0.003, -0.003], [0.003, 0.003], [0, 0.0045]], [WAY.from, WAY.to].map((z) => ({ at: [s * PATH.half + o, UP, z], out: [0, 1, 0], side: [1, 0, 0] }))), [0, 0, 0]);
  for (let k = 0; k < WAY.bays; k += 1) {
    const z = ribAt(k + 0.5), ring = (r, w, [dx, dz] = [0, 0]) => put(cutIn, flat(new THREE.RingGeometry(r - w / 2, r + w / 2, n(r > 0.2 ? 56 : 18, 14), 1)), [dx, UP + 0.001, z + dz]);
    ring(0.52, 0.006); ring(0.49, 0.0025); ring(0.17, 0.004);
    for (let i = 0; i < 3 + k; i += 1) { const a = k * 1.1 + (i / (3 + k)) * TAU, r = 0.055 + 0.035 * ((i * 5 + k * 3) % 4) / 3, d = 0.49 - r * (i % 2 ? 1 : 0.4); ring(r, 0.0032, [sin(a) * d, cos(a) * d]); if (i % 2) put(cutIn, flat(new THREE.CircleGeometry(r * 0.24, 12)), [sin(a) * d, UP + 0.001, z + cos(a) * d]); }
    for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU, long = i % 6 ? (i % 2 ? 0.022 : 0.04) : 0.085; put(cutIn, flat(new THREE.PlaneGeometry(0.0032, long)).rotateY(a), [sin(a) * (0.525 + long / 2), UP + 0.001, z + cos(a) * (0.525 + long / 2)]); }
  }
}

// The bench: two swans of iron back to back under each end of its glass, a stretcher between them.
export function benched(put, { iron, silver, gold }, [x, z], { plain }) {
  for (const e of [-0.52, 0.52]) {
    for (const s of [-1, 1]) {
      put(iron, vine([[x + s * 0.015, 0.09, z + e, 0.012], [x + s * 0.05, 0.05, z + e, 0.014], [x + s * 0.12, 0.09, z + e, 0.017], [x + s * 0.135, 0.19, z + e, 0.016], [x + s * 0.06, 0.27, z + e, 0.013], [x + s * 0.045, 0.35, z + e, 0.0115], [x + s * 0.1, 0.4, z + e, 0.011], [x + s * 0.15, 0.375, z + e, 0.009], [x + s * 0.155, 0.335, z + e, 0.0065], [x + s * 0.13, 0.325, z + e, 0.005]], plain ? 16 : 28, plain ? 4 : 7), [0, 0, 0]);
      if (!plain) { put(silver, turned([[0.030, 0], [0.032, 0.006], [0.028, 0.012], [0.014, 0.022], [0.012, 0.05]], 18), [x + s * 0.085, 0.004, z + e]); }
      if (!plain) { put(gold, ball(0.012, 10, 7), [x + s * 0.127, 0.327, z + e]); }
      if (!plain) { for (const f of [-1, 1]) put(silver, vine([[x + s * 0.13, 0.17, z + e, 0.006], [x + s * 0.115, 0.23, z + e + f * 0.05, 0.006], [x + s * 0.085, 0.27, z + e + f * 0.095, 0.004], [x + s * 0.07, 0.255, z + e + f * 0.12, 0.002]], 10, 5), [0, 0, 0]); }
    }
    if (!plain) { put(gold, hoop(0.030, 0.006, 20, 6), [x, 0.225, z + e]); }
    if (!plain) { put(silver, block(0.33, 0.016, 0.05, 0.005), [x, 0.412, z + e]); }
  }
  if (!plain) { put(silver, turned([[0.007, -0.5], [0.0105, -0.4], [0.0075, -0.2], [0.014, -0.05], [0.019, 0], [0.014, 0.05], [0.0075, 0.2], [0.0105, 0.4], [0.007, 0.5]], 12).applyMatrix4(new THREE.Matrix4().makeRotationX(PI / 2)), [x, 0.225, z]); }
}

// Under the spyglass: three feet, the circle it is turned by, a screw to hold it, its cap on a chain.
export function mounted(put, { iron, silver, gold }, at, { plain }) {
  if (plain) return;
  for (let k = 0; k < 3; k += 1) { const a = 0.6 + (k / 3) * TAU, p = (r, y, w) => [at[0] + sin(a) * r, y, at[2] + cos(a) * r, w]; put(iron, vine([p(0.03, 0.30, 0.012), p(0.085, 0.24, 0.014), p(0.13, 0.12, 0.013), p(0.155, 0.035, 0.012), p(0.19, 0.022, 0.011), p(0.205, 0.045, 0.008), p(0.188, 0.06, 0.005)], 16, 6), [0, 0, 0]); put(silver, ball(0.016, 10, 7), p(0.158, 0.018, 0).slice(0, 3), [0, 0, 0], [1.3, 0.8, 1.3]); }
  put(gold, turned([[0.05, 1.182], [0.098, 1.184], [0.102, 1.188], [0.102, 1.196], [0.098, 1.2], [0.05, 1.202]], 32), at);
  for (let k = 0; k < 36; k += 1) { const a = (k / 36) * TAU, l = k % 3 ? 0.009 : 0.018; put(iron, bare(new THREE.BoxGeometry(0.0016, 0.0012, l)).rotateY(a), [at[0] + sin(a) * (0.096 - l / 2), 1.2015, at[2] + cos(a) * (0.096 - l / 2)]); }
  put(silver, tube([[at[0] - 0.05, 1.235, at[2]], [at[0] - 0.085, 1.235, at[2]]], 0.0045, 2, 7), [0, 0, 0]); put(gold, turned([[0.014, 0], [0.017, 0.003], [0.017, 0.012], [0.014, 0.015], [0, 0.015]], 14).applyMatrix4(new THREE.Matrix4().makeRotationZ(PI / 2)), [at[0] - 0.083, 1.235, at[2]]);
  for (let k = 0; k < 15; k += 1) { const t = k / 14; if (plain) break; put(silver, hoop(0.0062, 0.0016, 8, 4), [at[0] - 0.05 - 0.05 * sin(t * PI), 1.16 - 0.32 * t, at[2] + 0.05 + 0.02 * t], [0, k % 2 ? PI / 2 : 0, 0]); }
  put(gold, turned([[0, 0], [0.056, 0], [0.058, 0.004], [0.058, 0.02], [0.054, 0.02], [0.054, 0.006]], 26).applyMatrix4(new THREE.Matrix4().makeRotationX(PI / 2)), [at[0] - 0.05, 0.775, at[2] + 0.066], [0, 0, 0.1]);
}
