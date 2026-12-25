// A cut-glass scent atomiser on its mirror tray: violet scent, a gilt collar, a silk bulb in a gold net.
// The first click squeezes the bulb and the mist catches a rainbow. The second squeezes twice, and the
// mist hangs and draws a very thin, very pleased face. At the third she looks down at the tassel, up at
// the owner, mouths one word and is blown away. The flask is full again for the next round.
import { THREE, canvasTex, clamp, mix, ease, bump, out, clockwork, spring, sounds, metals, mat, glass, lathe, crew, group, put, shade, halo, motes, hash, TAU } from './craft.js';

const X = -0.017;                                   // where the flask stands on its tray
const JET = [X - 0.0145, 0.0988, 0.0109];
const AIM = [-0.8, 0.12, 0.6];
const HOME = [-0.022, 0.162, 0.03];                 // where her face hangs
const FULL = [1, 0.86, 0.72, 0.58];
const RAINBOW = ['#FF6A5E', '#FFC04E', '#7CF08A', '#5EB8FF', '#B47CFF'];
const FLASK = [[0.0205, 0], [0.0222, 0.002], [0.0205, 0.0055], [0.0282, 0.0135], [0.031, 0.0205], [0.0312, 0.027], [0.029, 0.0345], [0.0245, 0.0425], [0.0186, 0.051], [0.0132, 0.059], [0.0118, 0.064], [0.0118, 0.071]];
const wall = (y) => { const k = Math.max(1, FLASK.findIndex((p) => p[1] >= y)); const [a, b] = [FLASK[k - 1], FLASK[k]]; return mix(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1]))); };

// Cut glass: a plain pinched foot, five rows of pointed diamonds round the belly, long flutes to the neck.
const cutFlask = (sides) => {
  const at = [];
  const lines = [];                                 // where the wheel ran
  const p = (r, y, k) => [Math.sin((k / sides) * TAU) * r, y, Math.cos((k / sides) * TAU) * r];
  const face = (...three) => { for (const v of three) at.push(...v); };
  const band = (r0, y0, r1, y1) => { for (let k = 0; k < sides; k += 1) { const [a, b, c, d] = [p(r0, y0, k), p(r0, y0, k + 1), p(r1, y1, k + 1), p(r1, y1, k)]; face(a, b, c); face(a, c, d); } };
  for (let k = 0; k < sides; k += 1) face([0, 0.0012, 0], p(0.0205, 0, k + 1), p(0.0205, 0, k));
  band(0.0205, 0, 0.0222, 0.002);
  band(0.0222, 0.002, 0.0205, 0.0055);
  const [low, high, rows] = [0.0055, 0.0445, 6];
  const y = (j) => mix(low, high, j / rows);
  for (let j = 0; j <= rows; j += 1) for (let k = 0; k < sides; k += 1) {
    const c = k + (j % 2) / 2;
    const tip = p(wall(y(j)) + (j === 0 || j === rows ? 0 : 0.0018), y(j), c);
    const [l, r] = [p(wall(y(j)), y(j), c - 0.5), p(wall(y(j)), y(j), c + 0.5)];
    if (j < rows) { const up = p(wall(y(j + 1)), y(j + 1), c); face(tip, r, up); face(l, tip, up); lines.push(...r, ...up, ...up, ...l); }
    if (j > 0) { const down = p(wall(y(j - 1)), y(j - 1), c); face(tip, down, r); face(l, down, tip); }
  }
  for (let k = 0; k < sides; k += 1) lines.push(...p(wall(high), high, k), ...p(0.0132, 0.0595, k), ...p(0.0132, 0.0595, k), ...p(0.0118, 0.071, k));
  band(wall(high), high, 0.0132, 0.0595);
  band(0.0132, 0.0595, 0.0118, 0.071);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return { solid: g, lines: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)) };
};
// The scent as deep as it is: its rows of points are laid afresh along the flask's own wall.
const LIQUID = { sides: 40, rows: 12, floor: 0.0075, deep: 0.037 };
const pour = (geometry, level, tilt) => {
  const { sides, rows, floor, deep } = LIQUID;
  const [at, nor] = [geometry.attributes.position, geometry.attributes.normal];
  for (let j = 0; j <= rows + 2; j += 1) for (let k = 0; k <= sides; k += 1) {
    const f = Math.min(1, j / rows);
    const y = floor + deep * level * f;
    const r = j > rows + 1 ? 0 : Math.max(0, wall(y) - 0.0013) * Math.min(1, 0.72 + f * 2.2);
    const [sin, cos] = [Math.sin((k / sides) * TAU), Math.cos((k / sides) * TAU)];
    at.setXYZ(j * (sides + 1) + k, sin * r, y + tilt * sin * r * f, cos * r);
    nor.setXYZ(j * (sides + 1) + k, j > rows ? 0 : sin, j > rows ? 1 : (0.5 - f) * -0.7, j > rows ? 0 : cos);
  }
  at.needsUpdate = nor.needsUpdate = true;
};
const liquid = () => {
  const { sides, rows } = LIQUID;
  const g = new THREE.BufferGeometry();
  const [uv, index] = [[], []];
  for (let j = 0; j <= rows + 2; j += 1) for (let k = 0; k <= sides; k += 1) {
    uv.push(k / sides, j > rows ? 0.96 : (j / rows) * 0.9);
    if (j !== rows && j < rows + 2 && k < sides) { const a = j * (sides + 1) + k; index.push(a, a + 1, a + sides + 2, a, a + sides + 2, a + sides + 1); }
  }
  for (const [name, n] of [['position', 3], ['normal', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(new Float32Array((rows + 3) * (sides + 1) * n), n));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  pour(g, 1, 0);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.03, 0), 0.05);
  return g;
};
const drawScent = (pen, w, h) => {
  const g = pen.createLinearGradient(0, h, 0, 0);
  for (const [t, ink] of [[0, '#C46CFF'], [0.12, '#8A34E0'], [0.4, '#5A18A8'], [0.72, '#6E26C4'], [0.86, '#A45CF0'], [0.895, '#E0B4FF'], [0.92, '#8A48D8'], [1, '#7A3CC8']]) g.addColorStop(t, ink);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
};
// The looking glass: silvered, a wheel-cut line and sprigs at its edge, violet light let fall by the flask.
const drawMirror = (pen, w) => {
  pen.fillStyle = '#7C8890';
  pen.fillRect(0, 0, w, w);
  const pool = (x, y, r, ink) => { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, ink + '0.95)'); g.addColorStop(0.45, ink + '0.55)'); g.addColorStop(1, ink + '0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); };
  pool(w * 0.36, w * 0.52, w * 0.3, 'rgba(84,30,150,');
  pool(w * 0.77, w * 0.6, w * 0.17, 'rgba(110,30,76,');
  pen.strokeStyle = 'rgba(250,252,255,0.9)';
  pen.lineWidth = w * 0.005;
  for (const r of [0.455, 0.435]) { pen.beginPath(); pen.arc(w / 2, w / 2, w * r, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 28; k += 1) {
    const a = (k / 28) * TAU;
    pen.beginPath(); pen.moveTo(w / 2 + Math.cos(a - 0.08) * w * 0.43, w / 2 + Math.sin(a - 0.08) * w * 0.43);
    pen.quadraticCurveTo(w / 2 + Math.cos(a) * w * 0.355, w / 2 + Math.sin(a) * w * 0.355, w / 2 + Math.cos(a + 0.08) * w * 0.43, w / 2 + Math.sin(a + 0.08) * w * 0.43); pen.stroke();
  }
};
// Bruised silk under a net of gold thread, knotted where the threads cross.
const drawSilk = (pen, w, h) => {
  pen.fillStyle = '#86305F';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) { pen.fillStyle = k % 2 ? 'rgba(255,190,225,0.07)' : 'rgba(40,0,30,0.1)'; pen.fillRect(hash(k) * w, 0, 1 + 5 * hash(k * 3), h); }
  for (const [ink, wide, off] of [['rgba(40,8,24,0.6)', 4, 1.5], ['#E8C070', 2.2, 0]]) {
    pen.strokeStyle = ink;
    pen.lineWidth = wide;
    for (let k = -8; k < 16; k += 1) for (const way of [-1, 1]) {
      pen.beginPath();
      pen.moveTo((k * w) / 8, off);
      pen.lineTo(((k + way * 4) * w) / 8, h + off);
      pen.stroke();
    }
  }
  for (let n = 0; n <= 8; n += 1) for (let k = -8; k < 16; k += 1) {
    const [x, y] = [((n + 2 * k) / 16) * w, (n / 8) * h];
    pen.fillStyle = 'rgba(40,8,24,0.55)'; pen.beginPath(); pen.arc(x + 1, y + 2, 4.6, 0, TAU); pen.fill();
    pen.fillStyle = '#F6D88E'; pen.beginPath(); pen.arc(x, y, 3.6, 0, TAU); pen.fill();
  }
};
// Her skin: mist pulled thin toward four corners, soft at its rim, a little rouge. Drawn once.
const drawSkin = (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  for (let k = 0; k < 16; k += 1) {
    const d = k / 15;
    const [l, r, t, b] = [w * (0.02 + 0.15 * d), w * (0.98 - 0.15 * d), h * (0.05 + 0.13 * d), h * (0.95 - 0.13 * d)];
    pen.beginPath();
    pen.moveTo(l, t);
    pen.quadraticCurveTo(w / 2, h * (0.2 + 0.02 * d), r, t);
    pen.quadraticCurveTo(w * (0.86 - 0.05 * d), h * 0.5, r, b);
    pen.quadraticCurveTo(w / 2, h * (0.88 - 0.03 * d), l, b);
    pen.quadraticCurveTo(w * (0.14 + 0.05 * d), h * 0.5, l, t);
    pen.fillStyle = k < 6 ? 'rgba(206,176,255,0.06)' : 'rgba(255,214,206,0.115)';
    pen.fill();
  }
  // Drawn so tight that it shows the strain.
  pen.lineWidth = 1;
  for (let k = 0; k < 44; k += 1) {
    const [sx, sy, u] = [k % 2 ? 1 : 0, k % 4 < 2 ? 0.07 : 0.93, hash(k * 3.3)];
    pen.strokeStyle = 'rgba(255,244,255,' + (0.06 + 0.16 * hash(k)) + ')';
    pen.beginPath(); pen.moveTo(w * (0.03 + 0.94 * sx), h * sy); pen.quadraticCurveTo(w * (0.16 + 0.68 * sx), h * (sy + (0.5 - sy) * u * 0.6), w * (0.3 + 0.4 * sx), h * (sy + (0.5 - sy) * u)); pen.stroke();
  }
  for (const [x, y, r, ink] of [[0.25, 0.63, 0.1, 'rgba(238,84,120,'], [0.75, 0.63, 0.1, 'rgba(238,84,120,'], [0.5, 0.33, 0.13, 'rgba(255,246,240,'], [0.5, 0.56, 0.03, 'rgba(255,250,246,']]) {
    const g = pen.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r);
    g.addColorStop(0, ink + '0.55)'); g.addColorStop(1, ink + '0)');
    pen.fillStyle = g; pen.fillRect(w * (x - r), h * y - w * r, w * r * 2, w * r * 2);
  }
};
// What moves on it: brows, eyes and their lids, lips; and the wind that takes it from right to left.
const drawFace = (pen, w, h, skin, { look, lid, brow, round, wide, gone }) => {
  pen.globalCompositeOperation = 'source-over';
  pen.clearRect(0, 0, w, h);
  if (skin) pen.drawImage(skin, 0, 0, w, h);
  pen.lineCap = pen.lineJoin = 'round';
  for (const s of [-1, 1]) {
    const [x, y] = [w * (0.5 + s * 0.175), h * 0.45];
    const [a, b] = [w * 0.078, h * 0.075];
    const top = mix(-2.1, 0.75, lid) * b;
    const eye = () => { pen.beginPath(); pen.moveTo(x - s * a, y + b * 0.2); pen.quadraticCurveTo(x, y + top, x + s * a, y - b * 0.25); pen.quadraticCurveTo(x, y + b * 1.6, x - s * a, y + b * 0.2); };
    // Violet on the lid, like the scent.
    pen.fillStyle = 'rgba(150,84,196,0.62)';
    pen.beginPath(); pen.moveTo(x - s * a * 1.02, y + b * 0.2); pen.quadraticCurveTo(x - s * a * 0.1, y - b * 3.1, x + s * a * 1.25, y - b * 0.75); pen.quadraticCurveTo(x, y + top, x - s * a * 1.02, y + b * 0.2); pen.fill();
    pen.save();
    eye(); pen.clip();
    pen.fillStyle = '#FFFBF6'; pen.fillRect(x - a, y - b * 2, a * 2, b * 4);
    const [ix, iy, r] = [x + look[0] * a * 0.42, y - b * 0.08 - look[1] * b * 0.5, b * 0.86];
    for (const [k, ink] of [[1, '#1E4C6C'], [0.86, '#4CA8D0'], [0.62, '#8ADCF0'], [0.42, '#0C1A26']]) { pen.fillStyle = ink; pen.beginPath(); pen.arc(ix, iy, r * k, 0, TAU); pen.fill(); }
    pen.fillStyle = '#FFFFFF'; pen.beginPath(); pen.arc(ix - r * 0.3, iy - r * 0.35, r * 0.24, 0, TAU); pen.fill();
    pen.strokeStyle = 'rgba(70,30,70,0.35)'; pen.lineWidth = h * 0.022;
    pen.beginPath(); pen.moveTo(x - s * a, y + b * 0.2); pen.quadraticCurveTo(x, y + top + b * 0.25, x + s * a, y - b * 0.25); pen.stroke();
    pen.restore();
    pen.strokeStyle = '#3A1434'; pen.lineWidth = h * 0.013;
    pen.beginPath(); pen.moveTo(x - s * a, y + b * 0.2); pen.quadraticCurveTo(x, y + top, x + s * a * 1.12, y - b * 0.45); pen.stroke();
    pen.lineWidth = h * 0.007;
    for (let k = 0; k < 6; k += 1) { const u = 0.45 + k * 0.1; const [lx, ly] = [x + s * a * (2 * u - 1), y + mix(b * 0.2, -b * 0.25, u) + 2 * u * (1 - u) * top * 0.98]; pen.beginPath(); pen.moveTo(lx, ly); pen.quadraticCurveTo(lx + s * a * 0.12, ly + b * mix(-0.4, 0.5, lid), lx + s * a * 0.3, ly + b * mix(-0.85, 0.6, lid)); pen.stroke(); }
    pen.strokeStyle = 'rgba(96,40,60,0.9)'; pen.lineWidth = h * 0.014;
    const up = h * 0.035 * brow;
    pen.beginPath(); pen.moveTo(w * (0.5 + s * 0.092), h * 0.315 - up); pen.quadraticCurveTo(w * (0.5 + s * 0.2), h * 0.215 - up * 1.8, w * (0.5 + s * 0.285), h * 0.325 - up * 0.6); pen.stroke();
    pen.strokeStyle = 'rgba(150,70,96,0.8)'; pen.lineWidth = h * 0.01;
    pen.beginPath(); pen.arc(w * (0.5 + s * 0.014), h * 0.605, h * 0.012, s > 0 ? -0.6 : 2.2, s > 0 ? 1 : 3.7); pen.stroke();
  }
  pen.strokeStyle = 'rgba(160,80,104,0.4)'; pen.lineWidth = h * 0.009;
  pen.beginPath(); pen.moveTo(w * 0.478, h * 0.42); pen.quadraticCurveTo(w * 0.488, h * 0.53, w * 0.482, h * 0.59); pen.stroke();
  // The lips: a painted bow, corners turned up, parted by the word she says.
  const [x, y, a, gap] = [w / 2, h * 0.735, w * (0.078 - 0.027 * round + 0.02 * wide), h * (0.03 * round + 0.022 * wide)];
  const lift = h * (0.022 - 0.02 * round + 0.012 * wide);
  const [bow, full] = [h * (0.05 + 0.012 * round), h * (0.075 + 0.01 * round)];
  if (gap > 0.5) { pen.fillStyle = '#4A0820'; pen.beginPath(); pen.ellipse(x, y, a * 0.86, gap + h * 0.01, 0, 0, TAU); pen.fill(); }
  pen.fillStyle = '#D21446';
  pen.beginPath(); pen.moveTo(x - a, y - lift); pen.quadraticCurveTo(x - a * 0.42, y - bow - gap, x - a * 0.2, y - bow - gap); pen.quadraticCurveTo(x, y - bow * 0.5 - gap, x + a * 0.2, y - bow - gap); pen.quadraticCurveTo(x + a * 0.42, y - bow - gap, x + a, y - lift); pen.quadraticCurveTo(x, y + h * 0.012 - gap * 1.7, x - a, y - lift); pen.fill();
  pen.fillStyle = '#E8265A';
  pen.beginPath(); pen.moveTo(x - a, y - lift); pen.quadraticCurveTo(x, y + h * 0.02 + gap * 1.8, x + a, y - lift); pen.quadraticCurveTo(x + a * 0.4, y + full + gap, x, y + full * 0.92 + gap); pen.quadraticCurveTo(x - a * 0.4, y + full + gap, x - a, y - lift); pen.fill();
  pen.fillStyle = 'rgba(255,226,236,0.75)';
  pen.beginPath(); pen.ellipse(x - a * 0.18, y + full * 0.52 + gap, a * 0.2, h * 0.008, 0, 0, TAU); pen.fill();
  if (gone > 0) {
    pen.globalCompositeOperation = 'destination-out';
    const front = w * (1.25 - 1.6 * gone);
    const wipe = pen.createLinearGradient(front, 0, front + w * 0.3, 0);
    wipe.addColorStop(0, 'rgba(0,0,0,0)'); wipe.addColorStop(1, 'rgba(0,0,0,1)');
    pen.fillStyle = wipe; pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k += 1) {
      const [cx, cy] = [hash(k * 1.7) * w, hash(k * 3.9) * h];
      const near = clamp((cx - front + w * 0.12) / (w * 0.2));
      if (near <= 0) continue;
      const r = w * (0.06 + 0.07 * hash(k));
      const g = pen.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, 'rgba(0,0,0,' + 0.6 * near + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = g; pen.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
    pen.globalCompositeOperation = 'source-over';
  }
};

export default {
  id: 'atomiser',
  area: 'pool',
  place: 'on the ledge of the bath mosaic',
  line: 'Scent. Apply sparingly. Moisturise',
  build() {
    const g = new THREE.Group();
    shade(g, 0.062, 0.045, 0.6);
    const play = clockwork();
    const still = crew(g);
    const gold = metals.gold();
    const oval = [1, 1, 0.68];
    // The tray: a looking glass in a beaded gilt rim, on three feet.
    still.put(gold, lathe([[0, 0.002], [0.06, 0.002, 1], [0.064, 0.004], [0.065, 0.0068], [0.063, 0.0082], [0.0608, 0.006, 1], [0, 0.0056]], 48, 2), [0, 0, 0], [0, 0, 0], oval);
    for (let k = 0; k < 44; k += 1) { const a = (k / 44) * TAU; still.put(gold, new THREE.SphereGeometry(0.0015, 8, 6), [Math.sin(a) * 0.0637, 0.0082, Math.cos(a) * 0.0637 * 0.68]); }
    for (const a of [0.5, 2.6, 4.7]) still.put(gold, new THREE.SphereGeometry(0.003, 12, 8), [Math.sin(a) * 0.055, 0.0025, Math.cos(a) * 0.055 * 0.68]);
    still.put(mat('#FFFFFF', { map: canvasTex(512, 512, drawMirror), rough: 0.14, metal: 0.95, shine: 0.3 }), new THREE.CircleGeometry(0.0606, 56).rotateX(-Math.PI / 2), [0, 0.0063, 0], [0, 0, 0], oval);
    // The collar, its cap and finial, the jet and the arm to the hose.
    still.put(gold, lathe([[0.0125, 0.071, 1], [0.0135, 0.0725], [0.0125, 0.075], [0.0112, 0.076], [0.0112, 0.0815], [0.0125, 0.083], [0.0125, 0.085, 1], [0.0085, 0.087], [0.0065, 0.091], [0.0065, 0.095], [0.0035, 0.098], [0.0026, 0.1], [0.0044, 0.1035], [0.0036, 0.107], [0, 0.109]], 32, 2), [X, 0.006, 0]);
    const way = Math.atan2(AIM[0], AIM[2]);
    still.put(gold, new THREE.CylinderGeometry(0.0015, 0.0028, 0.012, 20).rotateX(Math.PI / 2).translate(0, 0, 0.0105), [X, 0.0985, 0], [0, way, 0]);
    still.put(gold, lathe([[0.0014, -0.0016], [0.0024, -0.0012], [0.0027, 0.0004], [0.0021, 0.0016], [0.0008, 0.0014], [0.0005, 0.0005]], 20, 2).rotateX(Math.PI / 2).translate(0, 0, 0.0168), [X, 0.0985, 0], [0, way, 0]);
    for (let k = 0; k < 30; k += 1) { const a = (k / 30) * TAU; still.put(gold, new THREE.SphereGeometry(0.0011, 6, 5), [X + Math.sin(a) * 0.0113, 0.0848, Math.cos(a) * 0.0113], [0, a, 0], [0.85, 2.1, 0.7]); }
    still.put(gold, new THREE.CylinderGeometry(0.0024, 0.0024, 0.01, 16).rotateZ(Math.PI / 2), [X + 0.01, 0.0985, 0]);
    still.put(gold, new THREE.CylinderGeometry(0.0007, 0.0007, 0.06, 8), [X, 0.045, 0]);
    // The hose in its silk sleeve.
    const hose = new THREE.CatmullRomCurve3([[X + 0.014, 0.0985, 0], [0.012, 0.099, 0.002], [0.026, 0.084, 0.006], [0.031, 0.06, 0.009], [0.033, 0.047, 0.01]].map((p) => new THREE.Vector3(...p)));
    const silk = mat('#FFFFFF', { map: canvasTex(256, 256, drawSilk), rough: 0.38, shine: 1.5 });
    still.put(silk, new THREE.TubeGeometry(hose, 24, 0.0023, 10));
    still.done();
    // The scent, and the cut glass round it.
    const wine = canvasTex(8, 128, drawScent);
    const violet = mat('#FFFFFF', { map: wine, rough: 0.34, shine: 0.32, glow: '#FFFFFF', power: 0.42, opacity: 0.93 });
    violet.emissiveMap = wine;
    const scent = put(g, liquid(), violet, [X, 0.0064, 0]);
    scent.renderOrder = 1;
    const cutting = cutFlask(16);
    const flask = put(g, cutting.solid, glass('#F4EEFF', { body: 0.07, edge: 0.62, shine: 1.9 }), [X, 0.0064, 0]);
    flask.renderOrder = 2;
    const edges = new THREE.LineSegments(cutting.lines, new THREE.LineBasicMaterial({ color: '#F6ECFF', transparent: true, opacity: 0.42, depthWrite: false }));
    edges.position.copy(flask.position);
    edges.renderOrder = 3;
    edges.raycast = () => {};
    g.add(edges);
    // The bulb in its net, its gilt ferrule and its tassel, hung from the hose.
    const bulb = group(g, [0.033, 0.048, 0.01]);
    const bag = put(bulb, lathe([[0.003, 0], [0.008, -0.002], [0.0155, -0.009], [0.0178, -0.017], [0.015, -0.026], [0.007, -0.0325], [0.002, -0.034]], 36, 3), silk);
    bag.material.side = THREE.DoubleSide;
    put(bulb, lathe([[0.0068, -0.0026], [0.0078, -0.0022], [0.0072, -0.0008], [0.0042, 0.0016], [0.0032, 0.0036], [0.0031, 0.0064], [0.0022, 0.0068]], 32, 3), gold);
    const tassel = group(bulb, [0, -0.0345, 0.006], [0.16, 0, 0]);
    const thread = crew(tassel);
    const floss = mat('#E0B860', { rough: 0.5, metal: 0.3, shine: 1.4 });
    thread.put(gold, new THREE.SphereGeometry(0.0028, 16, 12));
    thread.put(gold, new THREE.TorusGeometry(0.0019, 0.0005, 8, 20), [0, 0, 0.0035]);
    for (let k = 0; k < 40; k += 1) { const a = k * 2.4; const r = 0.0024 * Math.sqrt(k / 40); thread.put(floss, new THREE.CylinderGeometry(0.0007, 0.0005, 0.018, 5, 1, true), [Math.sin(a) * r * 1.7, Math.cos(a) * r * 0.6, 0.0105], [Math.PI / 2, 0, -Math.sin(a) * 0.14]); }
    thread.done();
    // The mist: white, and five colours of it.
    const white = motes(g, 170, '#E9E0FF', { additive: false });
    const colours = RAINBOW.map((c) => motes(g, 34, c));
    const gleam = halo(g, '#FFE8FF', 0.03, JET, 0);
    // Her face: one sheet of mist, billowing, its picture drawn afresh while she is there.
    const face = group(g, HOME);
    let skin = null;
    let pen = null;
    canvasTex(512, 320, (p, w, h) => { drawSkin(p, w, h); skin = p.canvas ?? null; });
    const picture = canvasTex(512, 320, (p) => { pen = p; });
    // No smaller copies of it: they would bleed black into her thin edges.
    picture.generateMipmaps = false;
    picture.minFilter = THREE.LinearFilter;
    const veil = put(face, new THREE.PlaneGeometry(0.142, 0.089, 20, 10), new THREE.MeshBasicMaterial({ map: picture, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    veil.renderOrder = 6;
    veil.raycast = () => {};
    const flat = veil.geometry.attributes.position.clone();
    face.visible = false;

    const state = { count: 0, level: 1, want: 1, wet: false, age: 9, show: 0, wantShow: 0, blow: 0, stay: 0, drawn: 0, round: 0, wide: 0, brow: 0, look: [0, 0] };
    const swing = spring(0, 13, 0.14);
    const slosh = spring(0, 17, 0.09);
    const squeeze = (wait) => {
      play.go(0.42, (p) => { const k = bump(p) ** 0.7; bag.scale.set(1 + 0.12 * k, 1 - 0.06 * k, 1 - 0.5 * k); if (p === 1) { swing.push(2.4); slosh.push(1.6); } }, wait);
      play.at(wait + 0.12, () => { state.age = 0; });
      play.go(0.5, (p) => { gleam.material.opacity = 0.4 * bump(p); }, wait + 0.1);
      sounds.air(2400, { at: wait, to: 1500, len: 0.09, level: 0.03 });
      sounds.air(5200, { at: wait + 0.11, to: 7600, len: 0.34, level: 0.08, q: 0.8 });
      sounds.air(700, { at: wait + 0.42, to: 1300, len: 0.2, level: 0.02 });
    };
    return {
      group: g,
      line: () => ['Scent. Apply sparingly. Moisturise', 'One squeeze is never enough', 'She has something to say'][state.count % 3],
      click() {
        if (play.busy) return;
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) { state.want = FULL[1]; squeeze(0); play.go(2.2, () => {}); sounds.tune([0, 4, 7, 11, 14], 0.07, 1568, { at: 0.3, level: 0.014, of: 'glass' }); }
        if (n === 1) {
          state.want = FULL[2];
          squeeze(0);
          squeeze(0.55);
          play.at(0.95, () => { state.wantShow = 1; state.stay = 0; });
          play.go(1.6, () => {}, 1);
          sounds.tone(392, { at: 1.1, to: 587, len: 0.9, level: 0.03, attack: 0.3, vib: [5, 6] });
        }
        if (n === 2) {
          state.want = FULL[3];
          // Gone meanwhile? One small puff brings her back.
          const wait = state.show > 0.6 ? 0 : 1.1;
          if (wait) squeeze(0);
          state.wantShow = 1;
          state.stay = 0;
          // Down at the tassel, brows up; then slowly up at the owner.
          play.go(1.5, (p) => { const k = ease(clamp(p * 4)) * (1 - ease(clamp((p - 0.72) / 0.28))); state.look = [0.9 * k, -k]; state.brow = k; }, wait);
          // One word, in three soft tones: lips round, lips parted, lips wide.
          [[523, 1, 0], [659, 0.6, 0.2], [494, 0, 1]].forEach(([f, o, e], k) => {
            const from = wait + 1.65 + k * 0.42;
            play.go(k === 2 ? 0.6 : 0.4, (p) => { state.round = o * bump(p); state.wide = e * bump(p); }, from);
            sounds.tone(f, { at: from, to: f * 0.94, len: k === 2 ? 0.6 : 0.36, level: 0.045, attack: 0.07, wave: 'triangle', band: 1400, vib: [6, 7] });
          });
          play.go(1.9, (p) => { state.blow = p; if (p === 1) { state.wantShow = state.show = state.blow = 0; state.want = 1; } }, wait + 3.3);
          play.at(wait + 3.7, () => { swing.push(3); });
          sounds.air(500, { at: wait + 3.25, to: 1500, len: 1.6, level: 0.06, attack: 0.4, q: 0.7 });
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = Math.min(dt, 0.1);
        // It sways a little with the ship when she is under way.
        const sway = ctx?.phase === 'launch' ? 0.07 : ctx?.phase === 'flight' ? 0.018 : 0;
        const tilt = slosh.tick(dt) * 0.12 + sway * Math.sin(t * 2.3);
        if (Math.abs(state.want - state.level) > 0.0005 || Math.abs(tilt) > 0.0004 || state.wet) {
          state.level += (state.want - state.level) * (1 - Math.exp(-step * 3));
          state.wet = Math.abs(tilt) > 0.0004;      // once more when it has come to rest
          pour(scent.geometry, state.level, tilt);
        }
        tassel.rotation.z = swing.tick(dt) * 0.25 + 0.03 * Math.sin(t * 1.1);
        bulb.rotation.z = swing.value * 0.05;
        // The mist leaves the jet in a cone, slows, hangs and thins.
        state.age = Math.min(9, state.age + step);
        const a = state.age;
        const eye = ctx?.eye;
        const yaw = eye ? clamp(Math.atan2(eye.x - HOME[0], eye.z - HOME[2]), -1.1, 1.1) : 0;
        const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
        const thin = a < 8.9 ? clamp(a * 9) * Math.exp(-a * 1.05) : 0;
        const away = 1 - Math.exp(-a * 3.2);
        state.show += (state.wantShow - state.show) * (1 - Math.exp(-step * 2.4));
        if (state.wantShow && !play.busy) { state.stay += step; if (state.stay > 16) state.wantShow = 0; }
        const gather = ease(clamp(state.show * 1.05));
        for (let k = 0; k < white.n; k += 1) {
          const [u, v, w] = [hash(k + 1), hash(k * 2.3 + 1), hash(k * 4.1 + 2)];
          const reach = 0.095 * away * (0.12 + 0.88 * u);
          const wide = reach * 0.42 * Math.sqrt(v);
          const [c, s] = [Math.cos(w * TAU) * wide, Math.sin(w * TAU) * wide];
          let x = JET[0] + AIM[0] * reach + 0.6 * c;
          let y = JET[1] + AIM[1] * reach + s + reach * 0.12 * Math.min(a, 3);
          let z = JET[2] + AIM[2] * reach + 0.8 * c;
          let size = 0.0035 + reach * (0.17 + 0.15 * w);
          let power = thin * 0.24;
          if (gather > 0.01) {
            // Gathered to the rim of her, and blown off from the right.
            const angle = w * TAU;
            const rim = 0.72 + 0.4 * u;
            const [hx, hy] = [Math.cos(angle) * 0.068 * rim, Math.sin(angle) * 0.04 * rim];
            const p = ease(clamp(state.blow * 1.75 - (0.5 - hx / 0.142) * 0.75));
            const fx = hx - p * (0.05 + 0.13 * v) + 0.0015 * Math.sin(t * 0.9 + k);
            const fy = hy + p * (0.012 + 0.05 * (u - 0.3)) + 0.008 * p * Math.sin(p * 5 + k);
            x = mix(x, HOME[0] + fx * cos, gather);
            y = mix(y, HOME[1] + fy, gather);
            z = mix(z, HOME[2] + 0.002 - fx * sin - 0.03 * p * v, gather);
            size = mix(size, 0.011 + 0.014 * v + 0.006 * p, gather);
            power = mix(power, (0.05 + 0.26 * bump(p)) * (1 - ease(clamp(state.blow * 2.5 - 1.5))), gather);
          }
          white.set(k, x, y, z, size, power);
        }
        white.done();
        // The rainbow is made of drops, and like any rainbow it stands square to whoever looks.
        const lightUp = ease(clamp((a - 0.12) * 3)) * Math.exp(-Math.max(0, a - 0.5) * 1.1) * (a < 8.9 ? 1 : 0) * (1 - gather);
        colours.forEach((set, c) => {
          for (let k = 0; k < set.n; k += 1) {
            const seed = k + c * 40;
            const turn = mix(0.12, 3.02, (k + 0.8 * hash(seed)) / set.n);
            const r = (0.056 - c * 0.0042 + 0.0034 * (hash(seed * 1.9) - 0.5)) * (0.55 + 0.45 * away);
            const x = Math.cos(turn) * r;
            const fine = hash(seed * 2.7);
            set.set(k, HOME[0] - 0.022 + x * cos, 0.103 + Math.sin(turn) * r + 0.004 * Math.min(a, 3) * fine, HOME[2] + 0.02 - x * sin, 0.0034 + 0.0088 * fine, lightUp * Math.sin(turn) ** 0.5 * ([0.42, 0.42, 0.46, 0.66, 0.72][c] + 0.3 * Math.sin(t * (3 + 5 * fine) + seed)));
          }
          set.done();
        });
        // She draws herself wide and thin, turns to the owner, blinks, and is pleased.
        const seen = ease(clamp(state.show));
        face.visible = seen > 0.01;
        if (!face.visible) return;
        veil.material.opacity = seen * 0.96;
        const lift = eye ? -0.6 * clamp(Math.atan2(eye.y - HOME[1], Math.hypot(eye.x - HOME[0], eye.z - HOME[2])), -0.6, 0.9) : 0;
        face.rotation.set(lift + 0.3 * state.brow, yaw + 0.22 * state.brow, -0.1 * state.brow);
        face.position.y = HOME[1] + 0.0015 * Math.sin(t * 1.3);
        face.scale.set(mix(0.35, 1, seen) + 0.012 * Math.sin(t * 1.9), mix(1.25, 1, seen), 1);
        const gust = ease(state.blow);
        const place = veil.geometry.attributes.position;
        for (let k = 0; k < place.count; k += 1) {
          const [x, y] = [flat.getX(k), flat.getY(k)];
          const free = gust * (0.5 + x / 0.142);
          place.setXYZ(k, x - free * 0.045, y + free * 0.012 * Math.sin(x * 60 + t * 7), -2.2 * x * x + 0.0012 * Math.sin(x * 55 + t * 1.7) + free * 0.02 * Math.sin(x * 70 - t * 8));
        }
        place.needsUpdate = true;
        if (Math.abs(t - state.drawn) < 0.03) return;
        state.drawn = t;
        const beat = t % 3.7;
        const blink = beat < 0.24 && state.round + state.wide + state.brow + state.blow < 0.05 ? bump(beat / 0.24) : 0;
        drawFace(pen, 512, 320, skin, { look: state.look, lid: Math.max(0.12 + 0.28 * Math.max(0, -state.look[1]) + 0.12 * state.wide, blink), brow: state.brow, round: state.round, wide: state.wide, gone: state.blow });
        picture.needsUpdate = true;
      },
    };
  },
};
