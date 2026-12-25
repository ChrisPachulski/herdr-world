// What has been left on the library's mantelshelf: candlesticks, a clock that runs backwards with
// letters behind it, a jar of jelly babies, a tin dog and a painted jug of what grows on the slopes of
// home. In the chimneypiece's own frame (fireside.js), the shelf's top at 'shelf' and its things about 'z'.
import { THREE, std, canvasTex } from '../../../../storyboard/rig.js';
import { TAU } from '../kit.js';
import { LOW } from './glowing.js';
import { turned, dice } from './library.js';
import { limb, moulding, shapeOf, worn, drawDial } from './fireside.js';
import { PICTURES, hand, shadeUnder } from './hearthfire.js';

const px = (n) => (LOW ? Math.round(n / 2) : n);
const SIDES = (n) => (LOW ? Math.round(n / 2) : n);

// Turned from a profile drawn through a few points in one sweep; 'breaks' starts a new sweep, so a bead
// or a fillet keeps its edge.
function spun(sweeps, sides, per = 4) {
  const profile = sweeps.flatMap((points, i) => {
    const line = points.length < 3 ? points : new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints((points.length - 1) * (LOW ? 2 : per)).map(({ x, y }) => [Math.max(0, x), y]);
    return i ? line.filter(([r, y], k) => k || Math.hypot(r - sweeps[i - 1].at(-1)[0], y - sweeps[i - 1].at(-1)[1]) > 1e-5) : line;
  });
  return turned(profile, SIDES(sides));
}

// A tin box lofted through sections up y: [y, half across, half deep, how far over, its corners' cut].
function pressed(sections) {
  const ring = ([y, a, b, over = 0, c = 0.003]) => [[a, b - c], [a - c, b], [c - a, b], [-a, b - c], [-a, c - b], [c - a, -b], [a - c, -b], [a, c - b]].map(([x, z]) => [x + over, y, z]);
  const rings = sections.map(ring);
  const position = [];
  for (let i = 0; i < rings.length - 1; i += 1) for (let k = 0; k < 8; k += 1) { const j = (k + 1) % 8; for (const p of [rings[i][k], rings[i + 1][j], rings[i + 1][k], rings[i][k], rings[i][j], rings[i + 1][j]]) position.push(...p); }
  for (const [r, up] of [[rings[0], false], [rings.at(-1), true]]) for (let k = 1; k < 7; k += 1) for (const p of up ? [r[0], r[k + 1], r[k]] : [r[0], r[k], r[k + 1]]) position.push(...p);
  // Turned the right way out, whichever way its corners were walked.
  const mid = new THREE.Vector3(sections[0][3] ?? 0, (sections[0][0] + sections.at(-1)[0]) / 2, 0);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.length; i += 9) {
    a.fromArray(position, i); b.fromArray(position, i + 3); c.fromArray(position, i + 6);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.dot(a.clone().add(b).add(c).divideScalar(3).sub(mid)) < 0) { b.toArray(position, i + 6); c.toArray(position, i + 3); }
  }
  const shape = shapeOf(position, new Array(position.length).fill(0), new Array((position.length / 3) * 2).fill(0));
  shape.computeVertexNormals();
  return shape;
}

// A picture laid on four corners, from its foot's left round.
function plate(corners, uv = [0, 0, 1, 1]) {
  const [a, b, c] = corners.map((p) => new THREE.Vector3(...p));
  const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize().toArray();
  const at = [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]];
  return shapeOf([0, 1, 2, 0, 2, 3].flatMap((i) => corners[i]), new Array(6).fill(n).flat(), [0, 1, 2, 0, 2, 3].flatMap((i) => at[i]));
}

///////////////
// Glass and flame
///////////////

// Clear glass: all but nothing face on, a little brighter at its edges, with the lamps' long lights faint down it, 'gleam' strong.
const clear = (gleam, tint = '#D8B48C') => new THREE.ShaderMaterial({
  uniforms: { tint: { value: new THREE.Color(tint) }, gleam: { value: gleam } },
  vertexShader: 'varying vec3 n; varying vec3 eye; varying vec3 own; void main() { n = normalize(normalMatrix * normal); own = normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); eye = -seen.xyz; gl_Position = projectionMatrix * seen; }',
  fragmentShader: `
    uniform vec3 tint;
    uniform float gleam;
    varying vec3 n;
    varying vec3 eye;
    varying vec3 own;
    void main() {
      float lean = abs(dot(normalize(n), normalize(eye)));
      float edge = pow(1.0 - lean, 2.6);
      vec3 r = reflect(-normalize(eye), normalize(n));
      float lamp = smoothstep(0.86, 0.93, dot(normalize(r.xz + 1e-4), normalize(vec2(-0.62, 0.78)))) * smoothstep(-0.5, 0.1, r.y) * 0.2 * gleam;
      float thin = smoothstep(0.93, 0.965, dot(normalize(r.xz + 1e-4), normalize(vec2(0.7, 0.71)))) * 0.1 * gleam;
      float fire = smoothstep(0.2, 0.9, -own.y) * 0.08 + pow(max(0.0, -r.y), 3.0) * edge * 0.25;
      vec3 c = tint * (edge * 0.2 + lamp + thin) + vec3(1.0, 0.42, 0.14) * fire;
      gl_FragColor = vec4(c, clamp(edge * 0.4 + (lamp + thin) * 0.8, 0.0, 1.0));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

// A candle's flame: blue where it leaves the wick, clear and dark about it, then gold to a soft tip.
const flaming = new THREE.ShaderMaterial({
  vertexShader: 'varying vec3 n; varying vec3 eye; varying float up; void main() { up = position.y / 0.046; n = normalize(normalMatrix * normal); vec4 seen = modelViewMatrix * vec4(position, 1.0); eye = -seen.xyz; gl_Position = projectionMatrix * seen; }',
  fragmentShader: `
    varying vec3 n;
    varying vec3 eye;
    varying float up;
    void main() {
      float thick = pow(max(0.0, dot(normalize(n), normalize(eye))), 0.8);
      vec3 c = mix(vec3(1.0, 0.36, 0.05), vec3(1.0, 0.78, 0.38), smoothstep(0.25, 0.8, thick)) * (0.5 + 3.4 * thick * smoothstep(0.08, 0.42, up));
      c = mix(vec3(0.08, 0.16, 0.8) * 0.9, c, smoothstep(0.02, 0.26, up));
      float a = smoothstep(0.0, 0.4, thick) * mix(0.5, 0.96, smoothstep(0.1, 0.35, up)) * (1.0 - 0.5 * smoothstep(0.75, 1.0, up));
      gl_FragColor = vec4(c * a, a * 0.8);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

///////////////
// Drawing
///////////////

// Wax, lit through from its flame: bright at the head and going down into its own colour.
function drawWax(pen, w, h) {
  const down = pen.createLinearGradient(0, 0, 0, h);
  for (const [at, c] of [[0, '#FFC070'], [0.1, '#E8924A'], [0.35, '#7A3E1A'], [1, '#2E160A']]) down.addColorStop(at, c);
  pen.fillStyle = down;
  pen.fillRect(0, 0, w, h);
}

// Jelly babies' six colours, sugared.
const SWEET = ['#C2182E', '#E58A12', '#E8C21A', '#3E9A34', '#7A2A86', '#D94A7A'];
function drawSugar(pen, w, h) {
  const rand = dice(17);
  const c = w / SWEET.length;
  SWEET.forEach((color, k) => {
    pen.fillStyle = color;
    pen.fillRect(k * c, 0, c + 1, h);
    for (let q = 0; q < 420; q += 1) { pen.fillStyle = 'rgba(255,246,232,' + (0.15 + rand() * 0.45) + ')'; pen.fillRect(k * c + rand() * c, rand() * h, 1 + rand(), 1 + rand()); }
  });
}
function drawHeaped(pen, w, h) {
  const rand = dice(18);
  pen.fillStyle = '#2A1010';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) {
    pen.save();
    pen.translate(rand() * w, rand() * h);
    pen.rotate(rand() * TAU);
    pen.fillStyle = 'rgba(0,0,0,0.35)';
    pen.fillRect(-w * 0.018, -h * 0.04, w * 0.042, h * 0.09);
    pen.fillStyle = SWEET[k % SWEET.length];
    pen.beginPath(); pen.ellipse(0, 0, w * 0.017, h * 0.036, 0, 0, TAU); pen.fill();
    pen.beginPath(); pen.arc(0, -h * 0.034, w * 0.013, 0, TAU); pen.fill();
    pen.restore();
  }
}
function drawLabel(pen, w, h) {
  pen.fillStyle = '#D9C79C';
  pen.fillRect(0, 0, w, h);
  const rand = dice(8);
  for (let k = 0; k < 500; k += 1) { pen.fillStyle = 'rgba(110,70,30,' + rand() * 0.14 + ')'; pen.fillRect(rand() * w, rand() * h, 1 + rand() * 4, 1 + rand() * 2); }
  pen.strokeStyle = '#7A1E16';
  pen.lineWidth = h * 0.022;
  pen.strokeRect(w * 0.04, h * 0.07, w * 0.92, h * 0.86);
  pen.lineWidth = h * 0.008;
  pen.strokeRect(w * 0.065, h * 0.12, w * 0.87, h * 0.76);
  pen.textAlign = 'center';
  pen.fillStyle = '#5A140E';
  pen.font = 'italic 700 ' + Math.round(h * 0.29) + 'px Georgia, serif';
  pen.fillText('Jelly', w / 2, h * 0.42);
  pen.fillText('Babies', w / 2, h * 0.7);
  pen.fillStyle = '#6A4A22';
  pen.font = Math.round(h * 0.1) + 'px Georgia, serif';
  pen.fillText('ONE QUARTER lb.', w / 2, h * 0.845);
}

// The dog's plates: its flank, with its name, vents and rivets; and the keys on its back.
function drawTin(pen, w, h) {
  const rand = dice(9);
  const s = w / 512;
  pen.save();
  pen.scale(s, s);
  pen.fillStyle = '#A6A398';
  pen.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 900; k += 1) { pen.fillStyle = 'rgba(' + (rand() < 0.5 ? '50,44,36' : '232,228,214') + ',' + rand() * 0.12 + ')'; pen.fillRect(rand() * 512, rand() * 256, 2 + rand() * 24, 1); }
  // Left, the flank.
  const sunk = (x, y, a, b, color) => { pen.fillStyle = '#4A463E'; pen.fillRect(x - 3, y - 3, a + 6, b + 6); pen.fillStyle = '#E2DECF'; pen.fillRect(x, y + b, a + 3, 3); pen.fillRect(x + a, y, 3, b + 3); pen.fillStyle = color; pen.fillRect(x, y, a, b); };
  sunk(28, 34, 268, 150, '#8A877C');
  pen.fillStyle = '#15130F';
  pen.font = '900 128px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  pen.textAlign = 'center';
  pen.fillText('K-9', 162, 155, 236);
  for (let k = 0; k < 7; k += 1) { pen.fillStyle = '#2A2620'; pen.fillRect(38 + k * 37, 204, 26, 8); pen.fillStyle = '#D8D4C6'; pen.fillRect(38 + k * 37, 212, 26, 2); }
  for (const [x, y] of [[12, 14], [312, 14], [12, 240], [312, 240], [162, 14], [162, 240]]) { pen.fillStyle = '#5A564C'; pen.beginPath(); pen.arc(x + 1, y + 1, 6, 0, TAU); pen.fill(); pen.fillStyle = '#D0CCBE'; pen.beginPath(); pen.arc(x, y, 5, 0, TAU); pen.fill(); }
  // Right, his back: three rows of keys and a little screen.
  sunk(338, 20, 160, 216, '#25221C');
  const lit = ['#D8331E', '#E8A020', '#F0E6C8', '#3E9A5A', '#3A7AC0'];
  for (let r = 0; r < 6; r += 1) for (let k = 0; k < 4; k += 1) { pen.fillStyle = lit[Math.floor(rand() * lit.length)]; pen.fillRect(350 + k * 37, 34 + r * 24, 26, 15); pen.fillStyle = 'rgba(255,255,255,0.4)'; pen.fillRect(350 + k * 37, 34 + r * 24, 26, 4); }
  pen.fillStyle = '#123A26';
  pen.fillRect(350, 184, 137, 40);
  pen.strokeStyle = '#6AE08A';
  pen.lineWidth = 3;
  pen.beginPath();
  for (let k = 0; k <= 20; k += 1) pen.lineTo(354 + k * 6.4, 204 + Math.sin(k * 1.3) * 12 * Math.sin(k * 0.16));
  pen.stroke();
  pen.restore();
}
// What of it is lit of itself: the keys and the screen.
function drawTinGlow(pen, w, h) {
  drawTin(pen, w, h);
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w * 0.665, h);
  pen.fillRect(w * 0.665, 0, w * 0.335, h * 0.1);
  pen.fillRect(w * 0.665, h * 0.9, w * 0.335, h * 0.1);
}
function drawCollar(pen, w, h) {
  pen.fillStyle = '#8E1A18';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += w / 8) for (const [at, wide, c] of [[0, 0.34, 'rgba(14,46,30,0.75)'], [0.48, 0.07, '#D8B44A'], [0.7, 0.12, 'rgba(12,20,60,0.8)']]) { pen.fillStyle = c; pen.fillRect(x + (at * w) / 8, 0, (wide * w) / 8, h); }
  for (const [y, b, c] of [[0.2, 0.2, 'rgba(14,46,30,0.6)'], [0.62, 0.08, 'rgba(216,180,74,0.8)']]) { pen.fillStyle = c; pen.fillRect(0, h * y, w, h * b); }
}

// The jug: three pictures by the hand that did the tiles, all in the one blue, between borders.
const BLUE = { ground: '#DDE0DA', line: '#17346E', wash: '#5F86BC', deep: '#0E2350', leaf: '#4A72AC', gold: '#7E9CC8', red: '#2C5298' };
function drawJug(pen, w, h) {
  pen.fillStyle = BLUE.ground;
  pen.fillRect(0, 0, w, h);
  const rand = dice(61);
  for (let k = 0; k < 40; k += 1) { const [x, y, r] = [rand() * w, rand() * h, h * (0.05 + rand() * 0.2)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(150,176,200,0.16)'); g.addColorStop(1, 'rgba(150,176,200,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  const r = h * 0.235;
  [4, 6, 10].forEach((picture, k) => {
    const x = w * ((k + 0.5) / 3);
    pen.save();
    pen.translate(x, h * 0.585);
    pen.strokeStyle = BLUE.line;
    pen.lineWidth = r * 0.05; pen.beginPath(); pen.arc(0, 0, r * 1.16, 0, TAU); pen.stroke();
    pen.lineWidth = r * 0.02; pen.beginPath(); pen.arc(0, 0, r * 1.09, 0, TAU); pen.stroke();
    pen.save();
    pen.beginPath(); pen.arc(0, 0, r * 1.07, 0, TAU); pen.clip();
    PICTURES[picture][1](hand(pen, r, BLUE, false, rand), rand);
    pen.restore();
    pen.restore();
    // Sprigs between them.
    pen.save();
    pen.translate(w * (k / 3), h * 0.585);
    const o = hand(pen, r, BLUE, false, rand);
    o.line([[0, 0.9], [0.05, 0.2], [0, -0.6]], 'line', 0.04);
    for (let q = 0; q < 5; q += 1) for (const e of [-1, 1]) o.leaf(0.02, 0.62 - q * 0.26, -Math.PI / 2 + e * 0.95, 0.4 - q * 0.04, 0.085, q % 2 ? 'wash' : 'red', { veins: 3 });
    o.leaf(0, -0.55, -Math.PI / 2, 0.3, 0.09, 'gold', { veins: 2 });
    pen.restore();
  });
  // Bands at neck and foot.
  for (const [y, b] of [[0.035, 0.03], [0.205, 0.012], [0.275, 0.02], [0.895, 0.02], [0.955, 0.035]]) { pen.fillStyle = BLUE.line; pen.fillRect(0, h * y, w, h * b); }
  const o = hand(pen, h * 0.05, BLUE, false, rand);
  const n = 30;
  for (let k = 0; k < n; k += 1) { pen.save(); pen.translate((w * (k + 0.5)) / n, h * 0.15); o.leaf(0, 0.6, -Math.PI / 2, 1.1, 0.34, k % 2 ? 'wash' : 'red', { veins: 2 }); pen.restore(); }
}

// Three things leant behind the clock: a photograph of Paris, an invitation, and a letter sealed.
function drawLetters(pen, w, h) {
  const c = w / 3;
  const rand = dice(33);
  const paper = (x, tone) => { pen.fillStyle = tone; pen.fillRect(x, 0, c, h); for (let k = 0; k < 260; k += 1) { pen.fillStyle = 'rgba(96,60,24,' + rand() * 0.1 + ')'; pen.fillRect(x + rand() * c, rand() * h, 1 + rand() * 5, 1 + rand() * 3); } };
  // The invitation.
  paper(0, '#E6DABC');
  pen.strokeStyle = '#A87A2C'; pen.lineWidth = h * 0.012; pen.strokeRect(c * 0.06, h * 0.04, c * 0.88, h * 0.92); pen.lineWidth = h * 0.004; pen.strokeRect(c * 0.09, h * 0.06, c * 0.82, h * 0.88);
  pen.textAlign = 'center'; pen.fillStyle = '#4A1810';
  for (const [line, y, size, style] of [['You are invited to', 0.23, 0.062, 'italic'], ['A PARTY', 0.38, 0.115, '700'], ['AT VERSAILLES', 0.5, 0.078, '700'], ['by the fireplace,', 0.62, 0.062, 'italic'], ['when the clock strikes', 0.7, 0.056, 'italic'], ['R. P.', 0.87, 0.085, 'italic 700']]) { pen.font = style + ' ' + Math.round(h * size) + 'px Georgia, serif'; pen.fillText(line, c / 2, h * y, c * 0.76); }
  // The letter's back, its flap and creases.
  paper(c, '#D8BE8C');
  pen.strokeStyle = 'rgba(96,58,20,0.75)'; pen.lineWidth = h * 0.007;
  pen.beginPath(); pen.moveTo(c, 0); pen.lineTo(c * 1.5, h * 0.52); pen.lineTo(c * 2, 0); pen.stroke();
  pen.strokeStyle = 'rgba(96,58,20,0.35)';
  pen.beginPath(); pen.moveTo(c, h); pen.lineTo(c * 1.44, h * 0.46); pen.moveTo(c * 2, h); pen.lineTo(c * 1.56, h * 0.46); pen.stroke();
  // The photograph: the tower over the river, in sepia.
  paper(c * 2, '#E4D8BC');
  const [x0, y0, a, b] = [c * 2 + c * 0.07, h * 0.05, c * 0.86, h * 0.9];
  const sky = pen.createLinearGradient(0, y0, 0, y0 + b);
  for (const [at, tone] of [[0, '#8A6E48'], [0.55, '#D2B480'], [0.72, '#C8A468'], [1, '#5A4024']]) sky.addColorStop(at, tone);
  pen.fillStyle = sky; pen.fillRect(x0, y0, a, b);
  for (let k = 0; k < 26; k += 1) { const [x, y, r] = [x0 + rand() * a, y0 + rand() * b * 0.45, a * (0.05 + rand() * 0.14)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(238,220,176,0.28)'); g.addColorStop(1, 'rgba(238,220,176,0)'); pen.fillStyle = g; pen.fillRect(Math.max(x0, x - r), Math.max(y0, y - r), Math.min(r * 2, x0 + a - Math.max(x0, x - r)), r * 2); }
  const [tx, foot, top] = [x0 + a * 0.5, y0 + b * 0.76, y0 + b * 0.1];
  const tall = foot - top;
  const half = (s) => a * (0.012 + 0.2 * (1 - s) ** 2.6);
  pen.strokeStyle = '#2E1D0E'; pen.lineCap = 'round';
  for (const e of [-1, 1]) for (const k of [1, 0.55]) { pen.lineWidth = a * 0.014 * k; pen.beginPath(); for (let i = 0; i <= 30; i += 1) { const s = i / 30; pen.lineTo(tx + e * half(s) * (k === 1 ? 1 : Math.max(0.1, 0.62 - s * 0.5)), foot - tall * s); } pen.stroke(); }
  pen.lineWidth = a * 0.006;
  for (let i = 0; i < 44; i += 1) { const [s, s2] = [i / 44, (i + 1) / 44]; if (s < 0.12) continue; pen.beginPath(); pen.moveTo(tx - half(s), foot - tall * s); pen.lineTo(tx + half(s2), foot - tall * s2); pen.moveTo(tx + half(s), foot - tall * s); pen.lineTo(tx - half(s2), foot - tall * s2); pen.stroke(); }
  pen.fillStyle = '#2E1D0E';
  for (const [s, k] of [[0.2, 1.3], [0.42, 1.5], [0.93, 2.2]]) pen.fillRect(tx - half(s) * k, foot - tall * s - a * 0.012, half(s) * 2 * k, a * 0.024);
  pen.lineWidth = a * 0.012; pen.beginPath(); pen.ellipse(tx, foot, half(0.02) * 0.62, tall * 0.13, 0, Math.PI, TAU); pen.stroke();
  for (let k = 0; k < 34; k += 1) { const x = x0 + (k / 34) * a; const up = b * (0.02 + rand() * 0.045); if (Math.abs(x - tx) > a * 0.2) { pen.fillStyle = 'rgba(70,46,22,' + (0.6 + rand() * 0.4) + ')'; pen.fillRect(x, foot - up, a / 34 + 1, up + b * 0.01); } }
  for (let k = 0; k < 46; k += 1) { pen.fillStyle = 'rgba(' + (rand() < 0.5 ? '232,206,150' : '50,32,14') + ',0.4)'; pen.fillRect(x0 + rand() * a * 0.9, foot + b * 0.02 + rand() * b * 0.2, a * (0.02 + rand() * 0.08), 1 + rand()); }
}

///////////////
// Laid out
///////////////

// One jelly baby, 24 mm tall, fat in the middle, arms folded, feet together; 'back' for one seen all round.
function baby(back) {
  const outline = [[0, 1], [0.32, 0.88], [0.34, 0.6], [0.24, 0.42], [0.5, 0.2], [0.46, -0.2], [0.42, -0.55], [0.46, -0.9], [0.14, -1], [0, -0.82]];
  const all = [...outline, ...outline.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
  const n = all.length;
  const put = (side) => (k, s) => { const [x, y] = all[k % n]; return [x * 0.0115 * s, y * 0.0122 * (s < 1 ? s * 1.1 : 1), side * (s < 1 ? 0.0052 : 0.0012)]; };
  const position = [];
  const normal = [];
  for (const side of back ? [1, -1] : [1]) {
    const at = put(side);
    for (let k = 0; k < n; k += 1) for (const tri of [[[k, 1], [k + 1, 1], [k + 1, 0.55]], [[k, 1], [k + 1, 0.55], [k, 0.55]], [[k, 0.55], [k + 1, 0.55], null]]) {
      for (const c of side * -1 > 0 ? tri : [tri[0], tri[2], tri[1]]) {
        const p = c ? at(...c) : [0, 0, side * 0.0058];
        const out = c ? [p[0] / 0.0115, p[1] / 0.0122, side * (c[1] < 1 ? 1.4 : 0.25)] : [0, 0, side];
        const long = Math.hypot(...out);
        position.push(...p);
        normal.push(...out.map((v) => v / long));
      }
    }
  }
  return { position, normal };
}

export function mantelpiece(group, pile, k, m, shelf, z) {
  const rand = dice(55);
  const y = shelf;
  // Candlesticks, near enough a pair: a stepped foot, a baluster, a pan for the drips.
  const stick = [[[0.056, 0], [0.057, 0.004], [0.055, 0.008]], [[0.051, 0.009], [0.049, 0.014], [0.03, 0.021], [0.016, 0.033], [0.0115, 0.048]], [[0.0115, 0.05], [0.019, 0.055], [0.0195, 0.06], [0.0115, 0.066]], [[0.0095, 0.069], [0.0125, 0.09], [0.0172, 0.12], [0.0165, 0.14], [0.009, 0.16]], [[0.0092, 0.162], [0.016, 0.167], [0.016, 0.171], [0.0092, 0.176]], [[0.01, 0.18], [0.0115, 0.192], [0.018, 0.202]], [[0.03, 0.205], [0.031, 0.209], [0.026, 0.211], [0.0165, 0.21]], [[0.0165, 0.21], [0.0162, 0.222], [0.0135, 0.2225], [0.0132, 0.216], [0, 0.216]]];
  const wax = std('#E9DCC0', { rough: 0.5, flat: false, emissive: '#FFFFFF', ei: 0.85 });
  wax.emissiveMap = canvasTex(8, 128, drawWax);
  worn(wax, { grime: 0.06, relief: 0.03, mirror: 0.1 });
  const lit = (shape, foot, tall) => { const [p, uv] = [shape.attributes.position, shape.attributes.uv]; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5, Math.min(0.999, Math.max(0.001, 1 - (foot + tall - p.getY(i)) / 0.16))); return shape; };
  const candles = [];
  for (const [x, zz, tall] of [[-0.99, z, 0.15], [-0.865, z + 0.045, 0.075], [1.0, z + 0.01, 0.11]]) {
    pile.put(m.polish, spun(stick, 20, 2), [x, y, zz]);
    const foot = 0.216;
    pile.put(wax, lit(spun([[[0.0128, foot], [0.0126, foot + tall * 0.5], [0.0122, foot + tall - 0.003], [0.0108, foot + tall + 0.001]], [[0.0098, foot + tall - 0.0005], [0.006, foot + tall - 0.004], [0, foot + tall - 0.0045]]], 14, 1), foot, tall), [x, y, zz]);
    for (let i = 0; i < 5; i += 1) {
      const a = rand() * TAU;
      const long = tall * (0.18 + rand() * 0.62);
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      pile.put(wax, lit(limb([[cx * 0.0112, foot + tall + 0.0005, cz * 0.0112], [cx * 0.0128, foot + tall - long * 0.45, cz * 0.0128], [cx * 0.0132, foot + tall - long, cz * 0.0132]], (s) => 0.0016 + 0.0014 * s ** 2 * (1 + 0.3 * Math.sin(s * 9)) - 0.0024 * Math.max(0, s - 0.94) * 16, 4, 5), foot, tall), [x, y, zz]);
    }
    pile.put(wax, lit(spun([[[0.0225, foot - 0.005], [0.019, foot - 0.001], [0.0125, foot + 0.004]]], 14, 1), foot, 0.4), [x, y, zz]);
    pile.put(m.soot, limb([[0, foot + tall - 0.005, 0], [0.0005, foot + tall + 0.004, 0], [0.002, foot + tall + 0.009, 0.0006]], 0.0009, 3, 5), [x, y, zz]);
    const flame = new THREE.Mesh(turned([[0, 0], [0.0036, 0.004], [0.0054, 0.010], [0.0056, 0.015], [0.0046, 0.024], [0.0028, 0.034], [0.001, 0.0425], [0, 0.046]], SIDES(18)), flaming);
    flame.position.set(x, y + foot + tall + 0.002, zz);
    flame.renderOrder = 4;
    group.add(flame);
    candles.push([x, y + foot + tall + 0.022, zz, flame]);
  }

  // The clock: ebony strung with brass, a pillar at each corner, its dial under a bowed glass.
  const c = [0.02, y, z - 0.005];
  const ebony = std('#1C120E', { rough: 0.2, flat: false, emissive: '#1C100A', ei: 0.4 });
  worn(ebony, { grime: 0.2, relief: 0.02, mirror: 0.8 });
  const [cw, cd] = [0.105, 0.062];
  const round = [[-cw, cd], [cw, cd], [cw, -cd], [-cw, -cd]];
  const cased = (section, material = ebony) => pile.put(material, moulding(section, round, true), c);
  cased([[0.02, 0.012], [0.022, 0.015], [0.022, 0.024], [0.018, 0.028], [0.017, 0.032], [0.012, 0.038], [0.005, 0.042], [0.004, 0.047], [0, 0.049], [0, 0.236], [0.004, 0.238], [0.006, 0.243], [0.012, 0.248], [0.018, 0.25], [0.021, 0.254], [0.021, 0.262], [0.014, 0.265], [0.006, 0.269], [-0.008, 0.277], [-0.018, 0.287], [-0.024, 0.298], [-0.03, 0.301], [-0.062, 0.305]]);
  for (const [out, at] of [[0.0222, 0.0195], [0.0008, 0.056], [0.0008, 0.229], [0.0212, 0.258]]) cased([[out - 0.001, at - 0.0016], [out + 0.0009, at - 0.001], [out + 0.0009, at + 0.001], [out - 0.001, at + 0.0016]], m.polish);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    pile.put(m.polish, spun([[[0.006, 0], [0.012, 0.003], [0.0135, 0.008], [0.009, 0.0135]]], 12, 1), [c[0] + a * (cw + 0.006), y, c[2] + b * (cd + 0.006)]);
    pile.put(m.polish, spun([[[0.0068, 0.049], [0.0072, 0.053], [0.0068, 0.057]], [[0.0046, 0.059], [0.005, 0.12], [0.0044, 0.222]], [[0.0066, 0.225], [0.0074, 0.23], [0.007, 0.236]]], 8, 1), [c[0] + a * (cw + 0.001), y, c[2] + b * (cd + 0.001)]);
    pile.put(m.polish, spun([[[0.0066, 0.264], [0.0045, 0.269], [0.0078, 0.277], [0.0066, 0.285], [0.002, 0.291], [0, 0.296]]], 10, 1), [c[0] + a * (cw + 0.006), y, c[2] + b * (cd + 0.006)]);
  }
  pile.put(m.polish, limb([[-0.036, 0.302, 0], [-0.042, 0.316, 0], [-0.034, 0.334, 0], [0, 0.345, 0], [0.034, 0.334, 0], [0.042, 0.316, 0], [0.036, 0.302, 0]], (s) => 0.0038 + 0.0026 * Math.sin(Math.PI * s), SIDES(16), 7), c);
  const dial = new THREE.MeshStandardMaterial({ map: canvasTex(px(768), px(768), drawDial), roughness: 0.4, emissive: '#FFE0B0', emissiveIntensity: 0.16 });
  dial.emissiveMap = dial.map;
  worn(dial, { grime: 0.2, relief: 0, mirror: 0.1 });
  const face = [c[0], y + 0.143, c[2] + cd];
  pile.put(dial, new THREE.CircleGeometry(0.076, SIDES(48)), [face[0], face[1], face[2] + 0.002]);
  pile.put(m.polish, spun([[[0.0905, 0], [0.0915, 0.004], [0.088, 0.0075]], [[0.086, 0.0078], [0.0845, 0.0115], [0.0815, 0.0118]], [[0.08, 0.0098], [0.0775, 0.006], [0.075, 0.002]]], 44, 1).rotateX(Math.PI / 2), face);
  // A spray of leaves cast in each corner of its front.
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const [turn, long] of [[0, 0.02], [0.75, 0.017], [-0.75, 0.017]]) {
    const way = Math.atan2(-b, -a) + turn;
    pile.put(m.polish, new THREE.SphereGeometry(1, 6, 4), [face[0] + a * 0.094 + Math.cos(way) * long * 0.55, face[1] + b * 0.08 + Math.sin(way) * long * 0.55, face[2] + 0.0005], [0, 0, way], [long * 0.55, 0.0036, 0.0022]);
  }
  const hands = [[0.034, 0.0052, 0.004], [0.056, 0.0036, 0.0055], [0.06, 0.0012, 0.007]].map(([long, wide, out]) => {
    const point = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([[-0.35, -0.2], [0.35, -0.2], [0.42, -0.02], [0.8, 0], [0.42, 0.05], [0.3, 0.5], [0.5, 0.58], [1, 0.7], [0.75, 0.8], [0.15, 0.88], [0, 1], [-0.15, 0.88], [-0.75, 0.8], [-1, 0.7], [-0.5, 0.58], [-0.3, 0.5], [-0.42, 0.05], [-0.8, 0], [-0.42, -0.02]].map(([a, b]) => new THREE.Vector2(a * wide, b * long)))), m.soot);
    point.position.set(face[0], face[1], face[2] + out);
    group.add(point);
    return point;
  });
  pile.put(m.polish, spun([[[0.0034, 0.007], [0.0034, 0.0085], [0, 0.0098]]], 12).rotateX(Math.PI / 2), face);
  const [glass, crystal] = [clear(1), clear(0.16)];
  const glazing = [];
  const vitreous = (shape, at, material = glass) => glazing.push([shape, at, material]);
  vitreous(new THREE.SphereGeometry(0.21, SIDES(28), 3, 0, TAU, 0, 0.378).rotateX(Math.PI / 2).translate(0, 0, -0.195 + 0.005), face, crystal);

  // The papers behind it, with a thickness of card, and the letter's seal in wax.
  const letters = new THREE.MeshStandardMaterial({ map: canvasTex(px(1200), px(560), drawLetters), roughness: 0.85, emissive: '#FFE0B8', emissiveIntensity: 0.1 });
  letters.emissiveMap = letters.map;
  worn(letters, { grime: 0.12, relief: 0, mirror: 0 });
  const sealing = std('#7E1210', { rough: 0.3, flat: false, emissive: '#3A0604', ei: 0.3 });
  worn(sealing, { grime: 0.1, relief: 0.05, mirror: 0.5 });
  [[0.19, 0.115, 0.17, 0.12], [0.275, 0.13, 0.09, -0.16], [-0.155, 0.1, 0.14, 0.06]].forEach(([x, wide, high, turn], i) => {
    const card = new THREE.BoxGeometry(wide, high, 0.0014).translate(0, high / 2, 0).toNonIndexed();
    for (let q = 0, { uv, normal: n } = card.attributes; q < uv.count; q += 1) uv.setXY(q, (i + (n.getZ(q) > 0.5 ? 0.004 + 0.992 * uv.getX(q) : 0.02)) / 3, n.getZ(q) > 0.5 ? uv.getY(q) : 0.02);
    const [at, lean] = [[x, y + 0.001, z - 0.175 + i * 0.012], [-0.16, turn, turn * 0.3]];
    pile.put(letters, card, at, lean);
    if (i === 1) for (const [r, h2, w2] of [[0.0125, 0.0022, 0.09], [0.0088, 0.0032, 0]]) {
      const blob = turned([[r, 0], [r * 1.02, h2 * 0.5], [r * 0.86, h2], [0, h2]], SIDES(20)).rotateX(Math.PI / 2);
      for (let q = 0, p = blob.attributes.position; q < p.count; q += 1) { const a = Math.atan2(p.getY(q), p.getX(q)); const k2 = 1 + w2 * Math.sin(a * 3 + 1) + w2 * 0.7 * Math.sin(a * 5); p.setXY(q, p.getX(q) * k2, p.getY(q) * k2); }
      pile.put(sealing, blob.translate(0, high * 0.49, 0.0007), at, lean);
    }
  });

  // The sweets, each a shape of its own, heaped in their jar.
  const sugar = new THREE.MeshStandardMaterial({ map: canvasTex(px(384), 64, drawSugar), roughness: 0.6, color: '#C8B8A4', emissive: '#FFB070', emissiveIntensity: 0.05 });
  sugar.emissiveMap = sugar.map;
  worn(sugar, { grime: 0, relief: 0, mirror: 0.12 });
  const jar = [-0.44, y, z];
  const [flat, whole] = [baby(false), baby(true)];
  const [position, normal, uv] = [[], [], []];
  const [spot, at, n] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  const drop = (one, a, r, up, tilt, roll, lie) => {
    const color = Math.floor(rand() * SWEET.length);
    spot.makeRotationFromEuler(new THREE.Euler(lie, Math.PI / 2 - a + tilt, roll, 'YXZ')).setPosition(Math.cos(a) * r, up, Math.sin(a) * r);
    for (let q = 0; q < one.position.length; q += 3) {
      position.push(...at.fromArray(one.position, q).applyMatrix4(spot).toArray());
      normal.push(...n.fromArray(one.normal, q).transformDirection(spot).toArray());
      uv.push((color + 0.2 + 0.6 * clampTo((one.position[q] / 0.0115 + 0.5))) / SWEET.length, clampTo(one.position[q + 1] / 0.026 + 0.5));
    }
  };
  const [rows, across] = LOW ? [5, 8] : [6, 12];
  for (let r = 0; r < rows; r += 1) for (let i = 0; i < across; i += 1) drop(flat, ((i + (r % 2) / 2 + (rand() - 0.5) * 0.4) / across) * TAU, 0.0425 - rand() * 0.003, 0.018 + r * (0.084 / rows) + rand() * 0.004, (rand() - 0.5) * 0.6, rand() * TAU, (rand() - 0.5) * 0.5);
  for (let i = 0; i < (LOW ? 5 : 12); i += 1) drop(whole, i * 2.4, 0.034 * Math.sqrt((i + 0.4) / 11), 0.101 + 0.008 * (1 - i / 11) + rand() * 0.004, rand() * 3, rand() * TAU, -1.2 + rand() * 0.7);
  pile.put(sugar, shapeOf(position, normal, uv), jar);
  const core = turned([[0, 0.009], [0.0385, 0.009], [0.039, 0.095], [0, 0.103]], 14);
  for (let i = 0, { uv: u, position: p } = core.attributes; i < u.count; i += 1) u.setXY(i, u.getX(i), clampTo(p.getY(i) / 0.105));
  // Those behind them, no more than their colours in the shade.
  const deep = new THREE.MeshStandardMaterial({ map: canvasTex(px(256), px(256), drawHeaped), roughness: 0.85, color: '#A08C78', emissive: '#FFB070', emissiveIntensity: 0.03 });
  deep.emissiveMap = deep.map;
  worn(deep, { grime: 0, relief: 0, mirror: 0 });
  pile.put(deep, core, jar);
  vitreous(spun([[[0, 0.001], [0.049, 0.001], [0.0535, 0.004], [0.0548, 0.01]], [[0.0548, 0.012], [0.0548, 0.06], [0.0546, 0.112]], [[0.0546, 0.114], [0.053, 0.125], [0.047, 0.134], [0.0455, 0.139]], [[0.0455, 0.14], [0.0485, 0.1425], [0.0485, 0.146], [0.0455, 0.148]]], 32, 2), jar);
  pile.put(m.polish, spun([[[0.0495, 0.146], [0.0505, 0.148], [0.0505, 0.159], [0.049, 0.1615]], [[0.047, 0.163], [0.036, 0.1695], [0.014, 0.1725], [0.0062, 0.1745]], [[0.0055, 0.177], [0.0095, 0.182], [0.0105, 0.188], [0.0075, 0.194], [0, 0.1965]]], 26, 1), jar);
  const label = new THREE.MeshStandardMaterial({ map: canvasTex(px(384), px(256), drawLabel), roughness: 0.8, emissive: '#FFE0B8', emissiveIntensity: 0.1 });
  label.emissiveMap = label.map;
  worn(label, { grime: 0.15, relief: 0, mirror: 0 });
  pile.put(label, new THREE.CylinderGeometry(0.0553, 0.0553, 0.046, SIDES(14), 1, true, -0.62, 1.24), [jar[0], y + 0.058, jar[2]], [0, 0.12, 0]);

  // A tin dog: ears up, tail up, collar on. A good one.
  const tin = std('#B4B0A4', { rough: 0.3, metal: 0.5, flat: false, emissive: '#5A5650', ei: 0.25 });
  worn(tin, { grime: 0.4, relief: 0.16, mirror: 0.75 });
  const plates = new THREE.MeshStandardMaterial({ map: canvasTex(px(1024), px(512), drawTin), roughness: 0.34, metalness: 0.35, emissiveMap: canvasTex(px(512), px(256), drawTinGlow), emissive: '#FFFFFF', emissiveIntensity: 0.55 });
  worn(plates, { grime: 0.25, relief: 0.06, mirror: 0.5 });
  const eye = std('#5A0806', { rough: 0.12, flat: false, emissive: '#FF1A08', ei: 0.9 });
  worn(eye, { grime: 0, relief: 0, mirror: 0.9 });
  const collar = new THREE.MeshStandardMaterial({ map: canvasTex(px(256), 32, drawCollar), roughness: 0.8 });
  worn(collar, { grime: 0.1, relief: 0.1, mirror: 0 });
  const [dog, turn] = [[0.5, y, z], [0, -0.42, 0]];
  const on = (material, shape) => pile.put(material, shape, dog, turn);
  on(ebony, pressed([[0.003, 0.064, 0.036, -0.003, 0.006], [0.0045, 0.0655, 0.0375, -0.003, 0.006], [0.0125, 0.0635, 0.0355, -0.003, 0.006], [0.014, 0.0615, 0.0335, -0.003, 0.006]]));
  on(tin, pressed([[0.0135, 0.0585, 0.031, -0.003, 0.005], [0.018, 0.058, 0.0305, -0.003, 0.005], [0.0195, 0.0555, 0.0285, -0.003, 0.005], [0.0625, 0.0385, 0.0205, -0.004, 0.004], [0.0665, 0.036, 0.0185, -0.004, 0.004]]));
  const flank = (s, t, side) => { const [x0, x1] = [-0.003, -0.004]; const v = t; const hx = 0.0555 + (0.0385 - 0.0555) * v; return [(x0 + (x1 - x0) * v) + (s * 2 - 1) * (hx - 0.0085), 0.0195 + 0.043 * v, side * (0.0285 + (0.0205 - 0.0285) * v + 0.0006)]; };
  for (const side of [1, -1]) { const q = [flank(0, 0.09, side), flank(1, 0.09, side), flank(1, 0.93, side), flank(0, 0.93, side)]; on(plates, plate(side > 0 ? q : [q[1], q[0], q[3], q[2]], [0, 0, 0.635, 1])); }
  on(plates, plate([[-0.0355, 0.0671, 0.0145], [-0.004, 0.0671, 0.0145], [-0.004, 0.0671, -0.0145], [-0.0355, 0.0671, -0.0145]], [0.65, 0.05, 0.985, 0.95]));
  // His neck, in a tartan collar with a disc on it.
  on(tin, limb([[0.02, 0.063, 0], [0.024, 0.076, 0], [0.03, 0.089, 0]], (s) => 0.0125 - 0.002 * s + 0.0009 * Math.sin(s * 40), LOW ? 5 : 10, SIDES(12)));
  const band = limb([[0.0215, 0.0685, 0], [0.0225, 0.0722, 0], [0.0236, 0.0758, 0]], 0.0141, 2, SIDES(20));
  for (let i = 0, { uv: u } = band.attributes; i < u.count; i += 1) u.setXY(i, u.getY(i), u.getX(i));
  on(collar, band);
  on(m.polish, turned([[0.0062, 0], [0.0064, 0.0008], [0.005, 0.0013], [0, 0.0013]], SIDES(18)).rotateZ(-Math.PI / 2 + 0.25).translate(0.0372, 0.0655, 0.0035));
  // His head: a long tin box, eyes a red band let into it, ears that turn, a nose with something up it.
  const headed = (sections) => pressed(sections.map(([x, a, b, up, cut]) => [x, a, b, -up, cut])).rotateZ(-Math.PI / 2);
  on(tin, headed([[0.0125, 0.0125, 0.0165, 0.1, 0.003], [0.015, 0.0145, 0.0185, 0.1, 0.004], [0.05, 0.0145, 0.0185, 0.1, 0.004], [0.066, 0.0105, 0.0155, 0.0955, 0.0035], [0.0925, 0.0075, 0.0115, 0.0915, 0.003], [0.095, 0.006, 0.0095, 0.0915, 0.003]]));
  on(eye, headed([[0.0445, 0.0042, 0.0192, 0.1045, 0.002], [0.05, 0.0044, 0.0193, 0.1045, 0.002], [0.0605, 0.0038, 0.0172, 0.1028, 0.002]]));
  on(ebony, headed([[0.0665, 0.0009, 0.01585, 0.088, 0.0005], [0.093, 0.0008, 0.0119, 0.0878, 0.0005]]));
  on(m.polish, turned([[0.0028, 0], [0.0028, 0.006], [0.0021, 0.0062], [0.0021, 0.011], [0.001, 0.0112], [0, 0.009]], 12).rotateZ(-Math.PI / 2).translate(0.0945, 0.093, 0));
  for (const e of [-1, 1]) {
    on(m.polish, new THREE.CylinderGeometry(0.0012, 0.0016, 0.01, 8).translate(0.026, 0.1185, e * 0.0105));
    on(tin, turned([[0, 0.0012], [0.004, 0.0018], [0.0078, 0.0052], [0.0084, 0.0056], [0.0078, 0.0042], [0.004, 0], [0, -0.0008]], SIDES(18)).rotateZ(-Math.PI / 2 + 0.25).rotateY(e * -0.35).translate(0.026, 0.1275, e * 0.0105));
    on(tin, turned([[0.0042, 0], [0.0042, 0.0016], [0.003, 0.0022], [0, 0.0022]], SIDES(14)).rotateX(e * Math.PI / 2).translate(0.0275, 0.099, e * 0.0184));
  }
  on(m.polish, limb([[-0.0395, 0.064, 0], [-0.0455, 0.08, 0], [-0.0555, 0.1, 0]], 0.0011, 5, 6));
  on(eye, new THREE.SphereGeometry(0.0024, 10, 7).translate(-0.056, 0.1012, 0));

  // The jug, and grass and silver leaves from the slopes in the painting.
  const china = new THREE.MeshStandardMaterial({ map: canvasTex(px(1200), px(560), drawJug), roughness: 0.14, emissive: '#FFE8D0', emissiveIntensity: 0.08 });
  china.emissiveMap = china.map;
  china.map.wrapS = THREE.RepeatWrapping;
  worn(china, { grime: 0.08, relief: 0, mirror: 0.75 });
  const jug = [0.76, y, z + 0.005];
  const body = spun([[[0.027, 0], [0.031, 0.001], [0.0315, 0.005]], [[0.03, 0.007], [0.0385, 0.02], [0.0475, 0.043], [0.0495, 0.062], [0.0445, 0.086], [0.0325, 0.107], [0.0265, 0.12], [0.0262, 0.13], [0.0295, 0.141], [0.0335, 0.147]], [[0.0335, 0.147], [0.0325, 0.1485], [0.0305, 0.147]], [[0.0305, 0.147], [0.0245, 0.132], [0.023, 0.118]]], 30, 2);
  for (let i = 0, { uv: u, position: p } = body.attributes; i < u.count; i += 1) {
    u.setY(i, clampTo(p.getY(i) / 0.1485));
    // Drawn out into a lip for pouring, across from the handle.
    const [a, up] = [Math.atan2(p.getZ(i), -p.getX(i)), clampTo((p.getY(i) - 0.122) / 0.027)];
    const lip = Math.exp(-((a / 0.42) ** 2)) * up * up * 0.012;
    p.setX(i, p.getX(i) - lip);
    p.setY(i, p.getY(i) + lip * 0.35);
  }
  pile.put(china, body, jug, [0, 0.5, 0]);
  const handle = limb([[0.027, 0.137, 0], [0.047, 0.1445, 0], [0.067, 0.134, 0], [0.0715, 0.108, 0], [0.062, 0.078, 0], [0.0465, 0.06, 0], [0.0475, 0.05, 0]], (s) => 0.0058 - 0.0016 * s, SIDES(16), 8, { flat: 1.25 });
  for (let i = 0, { uv: u } = handle.attributes; i < u.count; i += 1) u.setXY(i, 0.005 + 0.004 * u.getY(i), 0.24);
  pile.put(china, handle, jug, [0, 0.5, 0]);
  const blades = { grass: [[], []], silver: [[], []] };
  for (let i = 0; i < (LOW ? 18 : 34); i += 1) {
    const a = rand() * TAU;
    const [lean, long] = [0.025 + rand() * 0.1, 0.13 + rand() * 0.13];
    const leafy = i % 4 === 0;
    const stem = (s) => new THREE.Vector3(Math.cos(a) * (0.012 + lean * s ** 2), 0.11 + long * s * (1 - 0.18 * s), Math.sin(a) * (0.012 + lean * 0.6 * s ** 2));
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const [list, faces] = blades[leafy ? 'silver' : 'grass'];
    const quad = (p0, p1, w0, w1, way) => { const c4 = [p0.clone().addScaledVector(way, -w0), p0.clone().addScaledVector(way, w0), p1.clone().addScaledVector(way, w1), p1.clone().addScaledVector(way, -w1)]; const nn = c4[1].clone().sub(c4[0]).cross(c4[2].clone().sub(c4[0])).normalize(); for (const q of [0, 1, 2, 0, 2, 3]) { list.push(...c4[q].toArray()); faces.push(...nn.toArray()); } };
    const steps = leafy ? 4 : 5;
    const wide = (s) => (leafy ? 0.0009 : 0.0026 * (1 - s) ** 0.7 + 0.0002);
    for (let q = 0; q < steps; q += 1) quad(stem(q / steps), stem((q + 1) / steps), wide(q / steps), wide((q + 1) / steps), side);
    if (leafy) for (let q = 5; q < 14; q += 1) {
      const p = stem(q / 13);
      const t = q * 2.4 + a;
      const out = new THREE.Vector3(Math.cos(t), 0.5, Math.sin(t)).normalize();
      const flat = new THREE.Vector3(-Math.sin(t), 0.25, Math.cos(t)).normalize();
      const size = 0.02 * (1.1 - q / 20);
      const spine = (s) => p.clone().addScaledVector(out, s * size).add(new THREE.Vector3(0, -0.35 * size * s * s, 0));
      for (const [s0, s1, w0, w1] of [[0, 0.35, 0.0003, 0.0036], [0.35, 0.7, 0.0036, 0.0028], [0.7, 1, 0.0028, 0.0001]]) quad(spine(s0), spine(s1), w0, w1, flat);
    }
  }
  const grown = (color, glowing, extra) => std(color, { rough: 0.7, flat: false, side: THREE.DoubleSide, emissive: glowing, ei: 0.3, ...extra });
  for (const [name, material] of [['grass', grown('#8A2E18', '#4A1408')], ['silver', grown('#A0A498', '#3A3A34', { metal: 0.35, rough: 0.4 })]]) pile.put(material, shapeOf(...blades[name], new Array((blades[name][0].length / 3) * 2).fill(0)), jug);

  for (const [shape, [x, up, zz], material] of glazing) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, up, zz);
    mesh.name = 'tardis-library-mantel-glass';
    mesh.renderOrder = 3;
    group.add(mesh);
  }
  shadeUnder(group, y + 0.0008, [[-0.99, z, 0.095, 0.08, 0.8], [-0.865, z + 0.045, 0.09, 0.075, 0.8], [1.0, z + 0.01, 0.095, 0.08, 0.8], [c[0], c[2] + 0.01, 0.19, 0.12, 0.9], [jar[0], jar[2], 0.085, 0.08, 0.85], [dog[0], dog[2], 0.1, 0.075, 0.85], [jug[0], jug[2], 0.07, 0.065, 0.85], [0.2, z - 0.15, 0.13, 0.035, 0.6], [-0.155, z - 0.135, 0.08, 0.03, 0.6]]);
  return { hands, candles: candles.map(([x, yy, zz]) => [x, yy, zz]), flames: candles.map((spot2) => spot2[3]) };
}
const clampTo = (v) => Math.min(0.999, Math.max(0.001, v));
