// What dresses the pool hall within reach of the hand, all of it in the round: the fluted pilasters with their
// shells and their opal lamps, the amber glass let into the frieze, sixteen pictures in small tesserae for
// the blind arches, the great seal's gilt, the springboard, the bench, the clock, and what stands about the deck.
// Every shape here is made in metres, its back on z = 0 and facing +z, so that pool.js can set it on any wall.
import { THREE, canvasTex, text } from '../../../../storyboard/rig.js';
import { TAU, FACE } from '../kit.js';
import { dice } from './library.js';
import { sheet, turned, bar, block, moulding, weld, bead } from '../props/bedroom-kit.js';

const { cos, sin, PI, hypot, max, min, round, floor, sqrt, abs } = Math;
const smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

///////////////
// Stone
///////////////

// A moulding run round the front and the two sides of something w wide and d deep against a wall: section
// [[how far out, how high], ...] from its foot up.
export function wrapped(section, w, d) {
  const rows = section.length - 1;
  const at = (v) => section[round(v * rows)];
  const long = [0];
  for (let k = 1; k <= rows; k += 1) long.push(long[k - 1] + hypot(section[k][0] - section[k - 1][0], section[k][1] - section[k - 1][1]));
  const uv = (off) => (u, v) => [off + u * w, long[round(v * rows)]];
  return weld([
    sheet(1, rows, (u, v) => { const [o, y] = at(v); return [-w / 2 - o, y, u * (d + o)]; }, uv(0)),
    sheet(1, rows, (u, v) => { const [o, y] = at(v); return [(u - 0.5) * (w + 2 * o), y, d + o]; }, uv(1)),
    sheet(1, rows, (u, v) => { const [o, y] = at(v); return [w / 2 + o, y, (1 - u) * (d + o)]; }, uv(2)),
  ]);
}
const roll = (r, y, tall, n = 5) => Array.from({ length: n + 1 }, (_, k) => { const a = -PI / 2 + (k / n) * PI; return [r + cos(a) * tall * 0.5, y + tall / 2 + sin(a) * tall * 0.5]; });
const hollow = (r0, r1, y, tall, n = 4) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n; return [r0 + (r1 - r0) * t - 0.4 * tall * sin(t * PI), y + tall * t]; });

// A shaft w wide and d deep, five flutes cut in its face and one in each side, from y0 to y1.
export function fluted(w, d, y0, y1, plain) {
  const out = [];
  const sunk = [];
  const [flutes, wide, fillet] = [5, 0.052, 0.012];
  const n = plain ? 2 : 6;
  const cut = (from, along, into, count, length) => {
    const margin = (length - count * wide - (count - 1) * fillet) / 2;
    const put = (s, deep) => sunk.push(deep > 0.008) && out.push([from[0] + along[0] * s + into[0] * deep, from[1] + along[1] * s + into[1] * deep]);
    put(0, 0);
    for (let i = 0; i < count; i += 1) {
      const s0 = margin + i * (wide + fillet);
      put(s0, 0);
      for (let k = 0; k <= n; k += 1) { const a = (k / n) * PI; put(s0 + wide / 2 - cos(a) * wide / 2, sin(a) * 0.021); }
      put(s0 + wide, 0);
    }
    put(length, 0);
  };
  cut([-w / 2, 0], [0, 1], [1, 0], 1, d);
  cut([-w / 2, d], [1, 0], [0, -1], flutes, w);
  cut([w / 2, d], [0, -1], [-1, 0], 1, d);
  const long = [0];
  for (let k = 1; k < out.length; k += 1) long.push(long[k - 1] + hypot(out[k][0] - out[k - 1][0], out[k][1] - out[k - 1][1]));
  const whole = sheet(out.length - 1, 1, (u, v) => { const [x, z] = out[round(u * (out.length - 1))]; return [x, y0 + (y1 - y0) * v, z]; }, (u, v) => [long[round(u * (out.length - 1))], y0 + (y1 - y0) * v]);
  // The deep of each hollow, two steps in from its arrises, is let go to a darker piece of the same stone.
  const [face, deep] = [[], []];
  const { index } = whole;
  for (let k = 0; k < out.length - 1; k += 1) for (let i = k * 6; i < k * 6 + 6; i += 1) (sunk[k] && sunk[k + 1] ? deep : face).push(index.getX(i));
  return [face, deep].map((list) => { const g = whole.clone(); g.setIndex(list); return g.toNonIndexed(); });
}
export const PLINTH = [[0.075, 0], [0.075, 0.088], [0.068, 0.096], ...roll(0.052, 0.098, 0.052), ...hollow(0.05, 0.026, 0.156, 0.05), ...roll(0.022, 0.21, 0.034, 4), [0.012, 0.25], [0.004, 0.27], [-0.002, 0.3]];
export const HEAD = [[0, 0], [0.004, 0.02], ...roll(0.004, 0.02, 0.026, 4), [0.004, 0.05], [0.004, 0.15], ...roll(0.008, 0.152, 0.03, 4), [0.02, 0.19], [0.042, 0.222], [0.066, 0.238], [0.074, 0.24], [0.074, 0.292], [0.082, 0.296], [0.086, 0.31], [0.086, 0.34], [-0.1, 0.342]];

// A scallop, its hinge at the foot, w wide.
export function shell(w, plain) {
  const ribs = 9;
  const r = w / 1.72;
  return sheet(plain ? 9 : ribs * 3, plain ? 2 : 4, (u, v) => {
    const a = (u - 0.5) * 2.1;
    const rib = 0.5 + 0.5 * cos(u * ribs * TAU + PI);
    const k = r * (0.1 + 0.9 * v) * (1 + 0.05 * rib * v * v);
    return [sin(a) * k, cos(a) * k * 0.98, w * (0.05 + 0.20 * sin(min(1, v * 1.12) * PI * 0.72) * cos(a * 0.7) + 0.055 * rib * v)];
  }, (u, v) => [u * w, v * w]);
}

// The voussoirs over a round opening of half width "half", each stone its own size, laid about [0, 0].
export function voussoirs(half, wide, deep, count, put) {
  const roll2 = dice(77);
  const joints = Array.from({ length: count + 1 }, (_, k) => (k === 0 || k === count ? k : k + (roll2() - 0.5) * 0.22));
  for (let k = 0; k < count; k += 1) {
    const [a, b] = [joints[k], joints[k + 1]].map((t) => PI * (1 - t / count));
    const key = k === (count - 1) / 2;
    const [r0, r1, d] = [half - 0.004, half + wide * (key ? 1.16 : 0.94 + roll2() * 0.1), deep * (key ? 1.3 : 0.92 + roll2() * 0.16)];
    const gap = 0.004 / half;
    const e = 0.011;
    // Its face eased all round, and its sides back to the wall.
    const ring = (inset, z) => [[a - gap, r0], [b + gap, r0], [b + gap, r1], [a - gap, r1]].map(([t, r], q) => { const t2 = t + (q === 0 || q === 3 ? -inset : inset) / r; const r2 = r + (q < 2 ? inset : -inset); return [cos(t2) * r2, sin(t2) * r2, z]; });
    const [back, mid, front] = [ring(0, 0), ring(0, d - e), ring(e, d)];
    const position = [];
    const uv = [];
    const quad = (p, q, s, t) => { for (const v of [p, q, s, p, s, t]) { position.push(...v); uv.push(v[0] * 1.1 + k * 0.37, v[1] * 1.1 + v[2] + k * 0.21); } };
    // (across the stone its angle falls as x rises, so each face is wound the way it looks)
    quad(front[0], front[1], front[2], front[3]);
    for (let q = 0; q < 4; q += 1) { const s = (q + 1) % 4; quad(mid[q], mid[s], front[s], front[q]); quad(back[q], back[s], mid[s], mid[q]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    put(g, key ? [r1, d] : null);
  }
}

// Cream marble, veined, a metre and a quarter to the picture.
export function drawMarble(pen, w, h) {
  const r = dice(311);
  pen.fillStyle = '#E9E1D2';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) {
    const [x, y, s] = [r() * w, r() * h, w * (0.05 + 0.18 * r())];
    for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s);
      g.addColorStop(0, k % 3 ? 'rgba(206,190,164,0.16)' : 'rgba(255,252,244,0.22)');
      g.addColorStop(1, 'rgba(230,220,200,0)');
      pen.fillStyle = g;
      pen.fillRect(x + dx - s, y + dy - s, 2 * s, 2 * s);
    }
  }
  pen.lineCap = 'round';
  for (let k = 0; k < 26; k += 1) {
    let [x, y, a] = [r() * w, r() * h, 0.9 + (r() - 0.5) * 0.7];
    const ink = k % 4 === 0 ? '118,92,70' : k % 4 === 1 ? '164,136,104' : '132,130,122';
    const fat = 0.5 + 2.2 * r() ** 2;
    for (let i = 0; i < 46; i += 1) {
      const [x2, y2] = [x + cos(a) * w * 0.014, y + sin(a) * w * 0.014];
      pen.strokeStyle = 'rgba(' + ink + ',' + (0.10 + 0.24 * r()).toFixed(2) + ')';
      pen.lineWidth = fat * (0.5 + r());
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { pen.beginPath(); pen.moveTo(x + dx, y + dy); pen.lineTo(x2 + dx, y2 + dy); pen.stroke(); }
      [x, y] = [(x2 + w) % w, (y2 + h) % h];
      a += (r() - 0.5) * 0.55;
    }
  }
}

///////////////
// Light
///////////////

// A lamp for a pilaster: a rose of brass on the stone, an arm that dips and rises out of it, a cup of leaves
// and the opal ball in it, "high" up and "out" from the wall; its stone stands d proud.
export function lamp(put, brass, opal, { d, high, out, r }, plain) {
  const k = plain ? 0.5 : 1;
  const few = (n) => max(6, round(n * k));
  put(brass, turned([[0.0, 0.034], [0.012, 0.033], [0.02, 0.026], [0.024, 0.017], [0.04, 0.014], [0.049, 0.008], [0.052, 0]].reverse(), few(18)), [0, high - 0.24, d], [PI / 2, 0, 0]);
  put(brass, bar([[0, high - 0.24, d + 0.02], [0, high - 0.275, d + 0.055], [0, high - 0.29, d + 0.10], [0, high - 0.265, out - 0.015], [0, high - 0.2, out]], (t) => 0.0125 - 0.003 * t, few(12), few(8)));
  put(brass, turned([[0.0, -0.012], [0.012, -0.008], [0.016, 0.002], [0.010, 0.012], [0.018, 0.018], [0.024, 0.026], [0.020, 0.034], [0.044, 0.044], [0.078, 0.060], [0.098, 0.082], [0.106, 0.100], [0.101, 0.103], [0.09, 0.09]], few(20)), [0, high - r - 0.068, out]);
  // Leaves of brass lying up the ball.
  if (!plain) for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; put(brass, sheet(3, 4, (u, v) => { const b = -1.12 + v * 0.62; const q = r + 0.0035 + 0.004 * sin(v * PI) + 0.011 * v ** 6; const w = (u - 0.5) * 0.085 * sin(PI * (0.22 + 0.74 * v)) / r; return [sin(a + w * 1.3) * cos(b) * q, sin(b) * q, cos(a + w * 1.3) * cos(b) * q]; }), [0, high, out]); }
  put(opal, sheet(few(22), few(14), (u, v) => { const [a, b] = [u * TAU, (v - 0.5) * PI]; return [sin(a) * cos(b) * r, sin(b) * r, cos(a) * cos(b) * r]; }, (u, v) => [u, v], true), [0, high, out]);
  put(brass, turned([[0.034, -0.006], [0.034, 0.004], [0.022, 0.010], [0.010, 0.014], [0.009, 0.022], [0.0145, 0.031], [0.0145, 0.038], [0.006, 0.048], [0, 0.056]], few(12)), [0, high + r, out]);
}
// Opal glass lit from within: brightest where one looks through most of it to the flame, honey toward its edge.
export const opal = () => new THREE.ShaderMaterial({
  vertexShader: 'varying vec3 vN; varying vec3 vE; varying vec3 vP; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vN = mat3(modelMatrix) * normal; vE = cameraPosition - p.xyz; vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: [
    'varying vec3 vN; varying vec3 vE; varying vec3 vP;',
    'void main() {',
    '  float f = abs(dot(normalize(vN), normalize(vE)));',
    '  float swirl = 0.5 + 0.5 * sin(vP.y * 46.0 + 2.6 * sin(vP.x * 21.0 + vP.y * 9.0) + 2.1 * sin(vP.z * 24.0));',
    '  vec3 c = mix(vec3(0.70, 0.36, 0.11), vec3(1.0, 0.74, 0.40), smoothstep(0.0, 0.42, f));',
    '  c = mix(c, vec3(1.0, 0.95, 0.80), smoothstep(0.35, 0.98, f) * (0.86 + 0.14 * swirl));',
    '  c *= 0.94 + 0.06 * swirl + 0.05 * normalize(vN).y;',
    '  gl_FragColor = vec4(c, 1.0);',
    '  #include <colorspace_fragment>',
    '}'].join('\n'),
  toneMapped: false,
});

///////////////
// The frieze's glass
///////////////

export const BOSS = 0.105;                          // the glass's radius with its ring
// One boss of amber glass and the gilt ring it is set in; "which" of eight glasses.
export function boss(which, plain) {
  const n = plain ? 8 : 18;
  const dome = plain ? [[0.082, 0.010], [0.05, 0.042], [0, 0.05]] : [[0.084, 0.010], [0.0775, 0.030], [0.052, 0.049], [0, 0.0565]];
  const on = (rows) => (u, v) => { const [r, z] = rows[round(v * (rows.length - 1))]; const a = u * TAU; return [cos(a) * r, sin(a) * r, z]; };
  const [cx, cy] = [(which % 4 + 0.5) / 4, 1 - (floor(which / 4) + 0.5) / 2];
  const ring = plain ? [[0.108, 0], [0.1, 0.02], [0.083, 0.012]] : [[0.110, 0], [0.108, 0.012], [0.098, 0.021], [0.084, 0.008]];
  return {
    glass: sheet(n, dome.length - 1, on(dome), (u, v) => { const r = dome[round(v * (dome.length - 1))][0] / 0.084; const a = u * TAU; return [cx + cos(a) * r * 0.121, cy + sin(a) * r * 0.242]; }, true),
    ring: sheet(n, ring.length - 1, on(ring), (u, v) => [u * 0.6, v * 0.05], true),
  };
}
// Eight glasses, 4 by 2: poured amber with its seeds, folds and the light behind it, two burnt darker, one nearly clear.
export function drawGlass(pen, w, h) {
  const r = dice(907);
  const s = w / 4;
  for (let k = 0; k < 8; k += 1) {
    const [x, y] = [(k % 4 + 0.5) * s, (floor(k / 4) + 0.5) * s];
    const tone = [['#FFE2A6', '#EE9E40', '#8E430F'], ['#FFD48A', '#E08A2E', '#7A360C'], ['#FFEBC0', '#F2AE54', '#9A5418'], ['#F8BE6C', '#C86C1E', '#5E2608'], ['#FFDFA0', '#E8963A', '#86400F'], ['#FFF0CE', '#F6C478', '#A8662A'], ['#FFD890', '#EA9A3C', '#7E3C10'], ['#F0A850', '#B85A18', '#521F06']][k];
    const g = pen.createRadialGradient(x - s * 0.05, y + s * 0.05, 0, x, y, s * 0.5);
    g.addColorStop(0, tone[0]); g.addColorStop(0.5, tone[1]); g.addColorStop(0.9, tone[2]); g.addColorStop(1, tone[2]);
    pen.fillStyle = g;
    pen.fillRect(x - s / 2, y - s / 2, s, s);
    pen.save();
    pen.beginPath(); pen.rect(x - s / 2, y - s / 2, s, s); pen.clip();
    for (let i = 0; i < 7; i += 1) {
      const [a, q] = [r() * TAU, s * (0.08 + 0.34 * r())];
      pen.strokeStyle = i % 2 ? 'rgba(255,240,200,0.20)' : 'rgba(110,46,8,0.22)';
      pen.lineWidth = s * (0.01 + 0.03 * r());
      pen.beginPath(); pen.arc(x + cos(a) * s * 0.06, y + sin(a) * s * 0.06, q, a, a + 1.2 + 2 * r()); pen.stroke();
    }
    for (let i = 0; i < 26; i += 1) { const [a, q, e] = [r() * TAU, s * 0.44 * sqrt(r()), s * (0.004 + 0.012 * r())]; pen.fillStyle = 'rgba(255,248,220,0.55)'; pen.beginPath(); pen.arc(x + cos(a) * q, y + sin(a) * q, e, 0, TAU); pen.fill(); pen.fillStyle = 'rgba(90,36,6,0.35)'; pen.beginPath(); pen.arc(x + cos(a) * q + e * 0.5, y + sin(a) * q + e * 0.7, e * 0.6, 0, TAU); pen.fill(); }
    pen.restore();
  }
}
// The band the glass is set in, five to the picture: cream faience, crazed, with a teal lozenge between and a dark seat round each ring.
export function drawFaience(pen, w, h) {
  const r = dice(43);
  pen.fillStyle = '#E8DCC0'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k += 1) { const [x, y, q] = [r() * w, r() * h, h * (0.1 + 0.4 * r())]; const g = pen.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, k % 2 ? 'rgba(196,168,120,0.18)' : 'rgba(255,250,236,0.3)'); g.addColorStop(1, 'rgba(232,220,192,0)'); pen.fillStyle = g; pen.fillRect(x - q, y - q, 2 * q, 2 * q); }
  pen.strokeStyle = 'rgba(120,88,50,0.20)'; pen.lineWidth = 0.8;
  for (let k = 0; k < 130; k += 1) { let [x, y, a] = [r() * w, r() * h, r() * TAU]; pen.beginPath(); pen.moveTo(x, y); for (let i = 0; i < 4; i += 1) { a += (r() - 0.5) * 1.8; x += cos(a) * h * 0.09; y += sin(a) * h * 0.09; pen.lineTo(x, y); } pen.stroke(); }
  for (const [y, tall, ink] of [[0, 0.085, '#1E5A50'], [0.915, 0.085, '#1E5A50'], [0.085, 0.018, '#C89A4A'], [0.897, 0.018, '#C89A4A']]) { pen.fillStyle = ink; pen.fillRect(0, h * y, w, h * tall); }
  for (let k = 0; k < 5; k += 1) {
    const x = (k + 0.5) * (w / 5);
    const g = pen.createRadialGradient(x + h * 0.012, h * 0.52, h * 0.34, x + h * 0.012, h * 0.52, h * 0.50);
    g.addColorStop(0, 'rgba(58,34,12,0.85)'); g.addColorStop(0.4, 'rgba(90,60,28,0.34)'); g.addColorStop(1, 'rgba(120,90,50,0)');
    pen.fillStyle = g; pen.fillRect(x - h * 0.52, h * 0.1, h * 1.04, h * 0.8);
    // Joints either side of each tile, and the lozenge on the joint.
    const j = k * (w / 5);
    pen.fillStyle = 'rgba(80,58,34,0.55)'; pen.fillRect(j - 1, h * 0.1, 2.5, h * 0.8);
    for (const [q, ink] of [[0.150, '#7A5A26'], [0.132, '#D8B060'], [0.108, '#16504E'], [0.082, '#2F8684']]) for (const dx of [0, w]) { pen.fillStyle = ink; pen.beginPath(); for (const [a, b] of [[1, 0], [0, 1.25], [-1, 0], [0, -1.25]]) pen.lineTo(j + dx + a * q * h, h / 2 + b * q * h); pen.fill(); }
  }
}

///////////////
// Sixteen pictures in small tesserae
///////////////

const [ACROSS, DOWN] = [62, 78];                    // tesserae to each
export const TESSERAE = [ACROSS, DOWN];
const GOLD = '#DDA63E'; const CREAM = '#F4E8CC'; const CORAL = '#DC6338'; const DARK = '#0B2C44'; const ROSE = '#CC5C70'; const LEAF = '#5C9A58'; const STONE = '#8A8478'; const SAIL = '#EFE0BC'; const VIOLET = '#7A68B0'; const PALE = '#9ED4CC';
const star = (cx, cy, r, inner, n = 5, turn = -PI / 2) => 'M' + Array.from({ length: n * 2 }, (_, k) => { const [a, q] = [turn + (k / (n * 2)) * TAU, k % 2 ? inner : r]; return (cx + cos(a) * q).toFixed(1) + ' ' + (cy + sin(a) * q).toFixed(1); }).join('L') + 'Z';
const oval = (x, y, a, b = a) => 'M' + (x - a) + ' ' + y + 'a' + a + ' ' + b + ' 0 1 0 ' + 2 * a + ' 0a' + a + ' ' + b + ' 0 1 0 ' + -2 * a + ' 0Z';
// Each a ground ('sea', or 'night' over a water line at a row) and what is laid on it: [colour, path] filled, [colour, path, width] drawn.
const PICTURES = [
  ['sea', [GOLD, 'M33 15q6-3 10 3q8 1 11 5q-6 3-12 2q-1 4-3 6q8 7 5 17q-3 8-8 12q-2 6 3 7q5 0 4-4q0-2-3-2q4-4 7 2q1 9-8 9q-10-1-9-13q1-8 3-12q-9-9-4-20q2-4 3-6q-3-3 1-6Z'], ['#B4772A', 'M28 37q-9 1-9 9q6 3 10 0Z'], ['#B4772A', 'M34 14q-1-5 3-6q0 4 3 6Z'], [CREAM, 'M35 38q4 6 1 14', 2], [DARK, oval(41, 21, 1.4)]],
  ['sea', [CORAL, 'M24 38q-11 5-13 16q0 7 7 5M28 41q-8 9-5 19q3 7 8 2M34 41q8 9 5 19q-3 7-8 2M38 38q11 5 13 16q0 7-7 5M23 34q-11-2-15 6M39 34q11-2 15 6', 3.6], [CORAL, 'M19 28q0-15 12-15q12 0 12 15q0 13-12 14q-12-1-12-14Z'], ['#F0905A', 'M23 24q1-8 8-8q-5 3-5 9Z'], [CREAM, oval(26, 32, 2.6)], [CREAM, oval(36, 32, 2.6)], [DARK, oval(26.4, 32.4, 1.2)], [DARK, oval(35.6, 32.4, 1.2)]],
  ['sea', [ROSE, 'M20 48q-9 2-11 10M23 50q-6 5-5 13M26 52q-3 6 1 11', 2.4], [CREAM, oval(33, 36, 16)], ['#B8623A', 'M33 20q14 1 15 14q-8-6-15-4ZM48 40q-1 9-9 11q0-8-5-13ZM20 26q4-5 9-6q0 6 4 10Z'], ['#7A3A22', 'M33 36q6-1 6 5q-2 7-9 5q-8-4-4-13q6-8 15-2', 1.6], [DARK, oval(22, 44, 1.6)]],
  ['sea', [GOLD, 'M12 40q16-17 34 0q-18 17-34 0Z'], ['#C07A2A', 'M24 30q8-16 21-14q-7 8-6 18ZM24 50q8 16 21 14q-7-8-6-18Z'], [GOLD, 'M44 40l12-10q-4 10 0 20Z'], [DARK, 'M22 32q3 8 0 16M31 29q4 11 0 22M39 33q2 7 0 14', 2.2], [CREAM, oval(17, 38, 2.2)], [DARK, oval(17, 38, 1)]],
  ['sea', ['#E8B4C4', 'M20 38q-4 9 0 16q3 7-1 13M26 39q3 9-1 17q-2 8 2 14M32 39q-3 10 1 18q3 7-1 14M38 39q4 9 0 16q-3 8 2 13M43 37q4 8 1 14', 1.8], [ROSE, 'M15 36q0-22 16-22q16 0 16 22q-4 5-8 0q-4 5-8 0q-4 5-8 0q-4 5-8 0Z'], ['#F0B8B0', 'M20 32q1-13 10-14q-5 6-5 15Z'], [CREAM, 'M31 18v12M38 20q3 5 2 12', 1.4]],
  ['sea', ['#3E7E52', 'M20 32q-13-7-16 4q7 5 15 3ZM42 32q13-7 16 4q-7 5-15 3ZM22 54q-8 3-7 10q7-1 11-6ZM40 54q8 3 7 10q-7-1-11-6Z'], ['#6FA862', oval(31, 21, 5, 6)], [LEAF, oval(31, 43, 14, 16)], [GOLD, 'M31 30l7 5v9l-7 5l-7-5v-9ZM31 30v-4M38 35l6-3M38 44l6 4M31 49v9M24 44l-6 4M24 35l-6-3', 1.3], [DARK, oval(28.6, 19, 1)], [DARK, oval(33.4, 19, 1)]],
  ['sea', ['#8FB4C4', 'M8 44q3-19 27-17q13 1 15 14q6-2 8-10q3 14-8 18q-9 11-27 7q-13-3-15-12Z'], [CREAM, 'M10 48q12 6 30 2q-6 8-18 6q-9-2-12-8Z'], [PALE, 'M27 25q-1-8-7-9M28 25q0-9 7-10', 1.8], [DARK, oval(17, 42, 1.4)], ['#5C8AA2', 'M28 48q2 8 9 9q0-6-4-10Z']],
  ['night 52', [LEAF, 'M12 70q2-20-2-34M17 70q0-14 5-26M50 70q-2-18 3-32M46 70q1-12-3-22', 1.6], [CREAM, 'M28 47q-11-9-2-18q7-6 1-13', 4], [CREAM, 'M21 45q8-9 20-3q8 5 10 15q-20 4-30-12Z'], ['#9CB4BC', 'M30 46q10-1 19 9q-13 1-19-9Z'], [GOLD, 'M27 14l-15 4l15 2Z'], [GOLD, 'M32 56v14M37 56v14', 1.4], [DARK, 'M26 13q5-2 9 1', 1.6], [DARK, oval(27, 15.6, 0.9)]],
  ['sea', [ROSE, 'M12 70q2-8-3-13M12 63q4-4 4-9M50 70q-2-8 4-14M50 62q-5-4-4-10', 2.6], [CORAL, star(31, 38, 23, 10)], ['#F2A66A', star(31, 38, 14, 5)], [GOLD, oval(31, 38, 2.6)], [CREAM, 'M31 20v10M45 33l-9 3M40 51l-6-8M22 51l6-8M17 33l9 3', 1.2]],
  ['night 56', ['#F6EBC0', oval(45, 19, 5)], ['#1A3A58', oval(47.4, 17.6, 4.4)], ['#E8D488', 'M29 29L5 20v9ZM33 29L58 34v-8Z'], [STONE, 'M10 66q6-12 14-9l3-3h9q12 0 16 12Z'], [CREAM, 'M26 56l2-24h7l2 24Z'], [CORAL, 'M27.4 41h8l.6 6h-9.2ZM26.4 52h10.2l.4 5h-11Z'], [GOLD, 'M28 26h7v6h-7Z'], [DARK, 'M26 26l5.500-6l5.500 6ZM27 32h9', 1.2]],
  ['sea', ['#C8A878', 'M31 16q12 4 7 14q-10 8-14 18q-2 12 9 14q12 0 15 8', 2.2], [GOLD, 'M31 22V62M20 31H42M13 47q3 15 18 15q15 0 18-15', 4], [GOLD, 'M9 50l4-9l6 8ZM53 50l-4-9l-6 8Z'], [GOLD, oval(31, 18, 4), 2.6]],
  ['night 50', ['#F6EBC0', oval(17, 22, 5)], ['#2C5A4E', 'M20 57q-1-24 11-33q13-6 17 1q0 4-6 4q-8 0-10 8q-2 9 1 20Z'], ['#2C5A4E', 'M36 57q6-13 13 0ZM50 57q3-7 7 0Z'], [PALE, 'M14 58h30M20 62h34M8 66h28', 1.4], [CREAM, oval(43, 25, 1)], ['#5A8A70', 'M26 52q-1-14 7-21', 1.4]],
  ['sea', [CORAL, 'M20 44q-12-4-11-14M42 44q12-4 11-14', 3.4], [CORAL, 'M4 30q1-10 9-10l-3 6l6 1q-1 7-7 7ZM58 30q-1-10-9-10l3 6l-6 1q1 7 7 7Z'], [CORAL, 'M20 50q-10 1-12 8M22 53q-7 3-8 10M42 50q10 1 12 8M40 53q7 3 8 10', 2.4], ['#E87A48', oval(31, 46, 14, 9)], ['#B4482A', 'M22 46q9 6 18 0M27 41q4 2 8 0', 1.4], [CORAL, 'M27 38v-5M35 38v-5', 1.4], [DARK, oval(27, 32, 1.6)], [DARK, oval(35, 32, 1.6)]],
  ['night 58', ['#5E92AC', 'M10 52q5-27 29-28q8-2 12 5q-4 3-9 3q-11 2-14 15q-1 8-9 13q-1-6 2-11q-5 1-11 3Z'], [CREAM, 'M42 32q-11 3-14 15q-2 5-5 8q-2-14 8-20q5-3 11-3Z'], ['#4A7A96', 'M27 28q-1-7-7-9q0 7 2 13Z'], [PALE, 'M8 60q6-5 11 0q6 5 11 0q6-5 11 0q6 5 11 0', 2], [CREAM, 'M14 55l-3-5M22 57l1-6M9 57l-4-3', 1.4], [DARK, oval(43, 28, 1)]],
  ['night 58', ['#7A4A26', 'M10 50h40q-3 13-10 13h-20q-7 0-10-13Z'], [GOLD, 'M10 51h40', 1.6], ['#5A3418', 'M24 50V16M38 50V20', 1.8], [SAIL, 'M15 28q9-4 18 0v9q-9-4-18 0ZM16 40q8-3 16 0v8q-8-3-16 0ZM17 18q7-3 14 0v7q-7-3-14 0Z'], ['#E8CFA0', 'M33 30q7-3 13 0v8q-6-3-13 0ZM34 41q6-2 11 0v7q-5-2-11 0ZM34 22q5-2 10 0v6q-5-2-10 0Z'], [CORAL, 'M24 16l8-3l-8-2ZM38 20l6-2l-6-2Z']],
  ['sea', ['#E8743A', 'M22 18q13 4 11 20q-1 10-8 15q-10-10-8-22q1-8 5-13Z'], [CREAM, 'M23 26q6 4 4 13q-6-3-4-13ZM21 42q5 0 6 6l-3 4Z'], ['#F09A60', 'M24 52q-7 5-3 12q5-3 6-8q4 3 8 1q-3-6-9-7Z'], [CREAM, 'M42 66q-12-5-9-20q2-9 10-13q8 10 5 22q-2 7-6 11Z'], ['#E8743A', 'M40 56q-5-5-2-12q5 4 2 12ZM43 36q4 5 3 10q-5-3-3-10Z'], [PALE, 'M42 33q7-4 4-11q-5 2-6 7q-4-3-8-1q3 5 9 6Z'], [DARK, oval(24, 21, 1)], [DARK, oval(40, 63, 1)]],
];
// The picture of all sixteen, four across: each cell one tessera of its ground or of what is on it, a little its own
// shade and set a hair out of true, in a border of scales between two gilt lines that follows the arch.
export function drawPictures(pen, w, h) {
  const [cw, ch] = [w / 4, h / 4];
  const [s, t] = [cw / ACROSS, ch / DOWN];
  pen.fillStyle = '#0E2C30';
  pen.fillRect(0, 0, w, h);
  if (typeof Path2D === 'undefined' || typeof document === 'undefined') return;
  const small = document.createElement('canvas');
  [small.width, small.height] = [ACROSS, DOWN];
  const ink = small.getContext?.('2d', { willReadFrequently: true });
  if (!ink?.getImageData) return;
  const r = dice(1963);
  const RIM = 7.4;                                  // tesserae from the edge to the picture
  PICTURES.forEach(([ground, ...laid], k) => {
    ink.clearRect(0, 0, ACROSS, DOWN);
    ink.lineCap = ink.lineJoin = 'round';
    ink.save();
    ink.translate(ACROSS / 2, DOWN / 2 + 1.5); ink.scale(0.80, 0.86); ink.translate(-31, -41);
    for (const [colour, path, wide] of laid) { const p = new Path2D(path); if (wide) { ink.strokeStyle = colour; ink.lineWidth = wide; ink.stroke(p); } else { ink.fillStyle = colour; ink.fill(p); } }
    ink.restore();
    const seen = ink.getImageData(0, 0, ACROSS, DOWN)?.data;
    if (!seen) return;
    const [kind, line] = ground.split(' ');
    const water = line ? +line : -1;
    const [ox, oy] = [(k % 4) * cw, floor(k / 4) * ch];
    for (let y = 0; y < DOWN; y += 1) for (let x = 0; x < ACROSS; x += 1) {
      const [px, py] = [x + 0.5, y + 0.5];
      const from = py < 31 ? 31 - hypot(px - 31, py - 31) : min(px, ACROSS - px);
      const inside = min(from, DOWN - py);
      if (from < -1.2) continue;
      const own = r();
      let c;
      const run = y + 1.6 * sin(x * 0.21 + k) + 0.8 * sin(x * 0.47 + k * 2);
      const i = (y * ACROSS + x) * 4;
      if (inside < 1) c = [196, 146, 58];
      else if (inside < 6) {
        // Scales, a row and a half of them, their bellies to the picture.
        const along = py < 31 && from < DOWN - py ? Math.atan2(px - 31, 31 - py) * 28 : DOWN - py < from ? px : py + 13;
        const u = ((along % 6) + 6) % 6 - 3;
        const v = inside - 1;
        const e = hypot(u, v - 0.2);
        c = e < 1.3 ? [226, 176, 86] : e < 2.4 ? [118, 206, 190] : e < 3.4 ? [38, 142, 136] : [18, 88, 98];
      } else if (inside < RIM) c = [206, 156, 66];
      else if (kind === 'night' && y < water) {
        const up = y / water;
        c = [18 + 34 * up, 44 + 62 * up, 86 + 58 * up];
        if (own > 0.985) c = [250, 236, 190];
        else if ((floor(run) % 5) === 0) c = c.map((q) => q * 1.18);
      } else {
        const deep = (y - max(0, water)) / (DOWN - max(0, water));
        const wave = floor(run / 1.6) % 4;
        c = [22 - 8 * deep + (wave === 0 ? 34 : 0), 148 - 78 * deep + (wave === 0 ? 34 : wave === 2 ? -14 : 0), 156 - 44 * deep + (wave === 0 ? 22 : 0)];
        if (water < 0 && y > DOWN - RIM - 6 + 2 * sin(x * 0.4 + k)) c = [206 + 20 * (own - 0.5), 176, 122];
      }
      if (inside >= RIM) { const a = seen[i + 3] / 255; if (a > 0.35) { const d = max(a, 0.01); c = [seen[i], seen[i + 1], seen[i + 2]]; if (d < 0.7) c = c.map((q) => q * 0.72); } }
      const shade = 0.80 + 0.36 * own;
      const [ix, iy] = [ox + x * s + (r() - 0.5) * 0.9, oy + y * t + (r() - 0.5) * 0.9];
      pen.fillStyle = 'rgb(' + c.map((q) => min(255, round(q * shade))).join(',') + ')';
      pen.fillRect(ix + 0.7, iy + 0.7, s - 1.5, t - 1.5);
      if (own > 0.72) { pen.fillStyle = 'rgba(255,255,255,0.20)'; pen.fillRect(ix + 1, iy + 1, s - 3, 1.6); }
    }
  });
}
// A picture's panel in an arch, half wide and springing at spring: number k of them.
export function panel(k, half, spring) {
  const outline = new THREE.Shape();
  outline.moveTo(-half, 0);
  outline.lineTo(half, 0);
  outline.lineTo(half, spring);
  outline.absarc(0, spring, half, 0, PI, false);
  outline.closePath();
  const g = new THREE.ShapeGeometry(outline, 28);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (k % 4 + (uv.getX(i) + half) / (2 * half)) / 4, 1 - (floor(k / 4) + 1 - uv.getY(i) / (spring + half)) / 4);
  return g;
}
// The frame round it: section [[out from the opening, proud], ...] swept up one side, over the head and down.
export function hoop(section, half, spring, plain) {
  const n = plain ? 12 : 24;
  const line = [[-1, 0, 0], ...Array.from({ length: n + 1 }, (_, k) => [-cos((k / n) * PI), sin((k / n) * PI), spring]), [1, 0, 0]];
  const [cols, rows] = [section.length - 1, line.length - 1];
  return sheet(cols, rows, (u, v) => { const [o, z] = section[round((1 - u) * cols)]; const [c, s, y] = line[round(v * rows)]; return [c * (half + o), y + s * (half + o), z]; }, (u, v) => [u * 0.3, v * 4]);
}

///////////////
// The seal
///////////////

// Its ground: rows of blue tesserae laid round its middle and round each circle of the writing, deepening outward.
export const WORDS = [[0.02, 0.46, 0.215], [0.42, 0.16, 0.25], [0.27, -0.38, 0.19], [-0.25, -0.40, 0.255], [-0.45, 0.12, 0.20]];   // [x, y, r] on a seal of 1
export function drawSealGround(pen, w, h) {
  const r = dice(31);
  const R = w / 2;
  pen.fillStyle = '#061C38';
  pen.fillRect(0, 0, w, h);
  const size = w / 74;
  const laid = (cx, cy, from, to, tone, start = 0) => {
    for (let q = from; q < to; q += size) {
      const n = max(4, round((TAU * q) / size));
      const off = r();
      for (let k = 0; k < n; k += 1) {
        const a = ((k + off) / n) * TAU;
        const [x, y] = [cx + cos(a) * q, cy + sin(a) * q];
        if (hypot(x - R, y - R) > R * 0.985) continue;
        if (!start && WORDS.some(([wx, wy, wr]) => hypot(x - R - wx * R * 0.86, y - R + wy * R * 0.86) < wr * R * 0.86)) continue;
        const c = tone(q / R, r(), a);
        pen.fillStyle = 'rgb(' + c.map((v) => round(min(255, max(0, v)))).join(',') + ')';
        pen.save(); pen.translate(x, y); pen.rotate(a);
        pen.fillRect(-size * 0.43, -size * 0.43, size * 0.86, size * 0.86);
        pen.fillStyle = 'rgba(255,255,255,0.12)'; pen.fillRect(-size * 0.36, -size * 0.36, size * 0.72, size * 0.16);
        pen.restore();
      }
    }
  };
  laid(R, R, size * 0.6, R, (d, v, a) => { const ray = 0.5 + 0.5 * cos(a * 24); return d > 0.88 ? (floor(a / TAU * 48) % 2 ? [204 + 40 * v, 150 + 34 * v, 58 + 20 * v] : [16 + 14 * v, 92 + 30 * v, 104 + 30 * v]) : [12 + 26 * v + 34 * (1 - d) * ray, 46 + 30 * v + 92 * (1 - d) * (0.5 + 0.5 * ray), 104 + 46 * v + 60 * (1 - d)]; });
  for (const [x, y, q] of WORDS) laid(R + x * R * 0.86, R - y * R * 0.86, size * 0.5, q * R * 0.86, (d, v) => { const k = d / (q * 0.86); return k < 0.34 ? [214 + 30 * v, 168 + 30 * v, 84 + 20 * v] : [10 + 20 * v + 20 * (1 - k), 88 + 34 * v + 40 * (1 - k), 120 + 40 * v + 30 * (1 - k)]; }, 1);
}
// Its writing in gilt, standing off it, and its frame; R its radius.
export function sealWork(put, gilt, brass, R, plain) {
  const [n, m] = plain ? [18, 4] : [38, 5];
  const S = R * 0.86;
  const arc = (x, y, r, from, to, thick) => put(gilt, bar(Array.from({ length: 13 }, (_, k) => { const a = from + ((to - from) * k) / 12; return [x + cos(a) * r, y + sin(a) * r, 0.006]; }), thick, max(4, round((n * (to - from)) / TAU)), m, {}));
  const ring = (x, y, r, thick) => put(gilt, new THREE.TorusGeometry(r, thick, m, n), [x, y, 0.006]);
  ring(0, 0, S * 0.985, 0.017);
  ring(0, 0, S * 0.90, 0.009);
  ring(0, 0, S * 0.13, 0.011);
  ring(0, 0, S * 0.075, 0.006);
  put(gilt, turned([[0.03, 0], [0.028, 0.012], [0.016, 0.022], [0, 0.026]], plain ? 8 : 16), [0, 0, 0], [PI / 2, 0, 0]);
  WORDS.forEach(([x, y, r], k) => {
    const [cx, cy, q] = [x * S, y * S, r * S];
    const a = Math.atan2(y, x);
    if (k % 2) ring(cx, cy, q, 0.0125); else arc(cx, cy, q, a + 0.55, a + TAU - 0.55, 0.0125);
    ring(cx, cy, q * 0.66, 0.007);
    if (k !== 2) ring(cx, cy, q * 0.30, 0.0085);
    // The small signs on each: beads within, a bite out of its edge, strokes to the outer ring.
    for (let i = 0; i <= k % 3; i += 1) { const b = a + 1.9 + i * 0.5; put(gilt, turned([[0.021, 0], [0.019, 0.011], [0.010, 0.018], [0, 0.021]], plain ? 6 : 12), [cx + cos(b) * q * 0.83, cy + sin(b) * q * 0.83, 0], [PI / 2, 0, 0]); }
    if (k % 2 === 0) arc(cx + cos(a) * q * 1.02, cy + sin(a) * q * 1.02, q * 0.36, a + PI * 0.55, a + PI * 1.45, 0.010);
    for (const off of k % 2 ? [-0.12, 0.12] : [0.42]) {
      const from = [cx + cos(a + off) * q, cy + sin(a + off) * q];
      const l = hypot(...from);
      const to = [(from[0] / l) * S * 0.90, (from[1] / l) * S * 0.90];
      put(gilt, bar([[...from, 0.006], [...to, 0.006]], 0.007, 1, m));
    }
    const next = WORDS[(k + 1) % 5];
    const mid = [((x + next[0]) / 2) * S * 0.62, ((y + next[1]) / 2) * S * 0.62];
    put(gilt, bar([[...mid, 0.006], [mid[0] * 1.55, mid[1] * 1.55, 0.006]], 0.0055, 1, m));
    put(gilt, turned([[0.016, 0], [0.013, 0.01], [0, 0.015]], plain ? 6 : 10), [...mid, 0], [PI / 2, 0, 0]);
  });
  // The frame: a cavetto between two rolls, a rope laid in it, a boss at every twelfth.
  const rows = [[R * 1.09, 0], [R * 1.09, 0.022], [R * 1.075, 0.044], [R * 1.055, 0.052], [R * 1.037, 0.046], [R * 1.028, 0.032], [R * 1.012, 0.027], [R * 0.997, 0.034], [R * 0.985, 0.042], [R * 0.972, 0.036], [R * 0.965, 0.004]];
  const sides = plain ? 32 : 80;
  put(brass, sheet(sides, rows.length - 1, (u, v) => { const [r, z] = rows[round(v * (rows.length - 1))]; return [cos(u * TAU) * r, sin(u * TAU) * r, z]; }, (u, v) => [u * 9, v * 0.2], true));
  for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; put(gilt, turned([[0.036, 0], [0.036, 0.008], [0.028, 0.016], [0.024, 0.026], [0.012, 0.034], [0, 0.036]], plain ? 8 : 16), [cos(a) * R * 1.028, sin(a) * R * 1.028, 0.026], [PI / 2, 0, 0]); }
}

///////////////
// Wood, iron and cloth
///////////////

// Varnished teak, its grain up the picture, half a metre to it.
export function drawTeak(pen, w, h) {
  const r = dice(419);
  pen.fillStyle = '#8E5A2C'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 150; k += 1) {
    const [x, wide] = [r() * w, 0.6 + 4 * r() ** 2];
    pen.strokeStyle = ['rgba(60,30,10,', 'rgba(190,126,66,', 'rgba(110,64,28,', 'rgba(214,156,92,'][k % 4] + (0.10 + 0.26 * r()).toFixed(2) + ')';
    pen.lineWidth = wide;
    const [a, p] = [w * 0.012 * r(), r() * TAU];
    for (const dx of [0, -w, w]) { pen.beginPath(); for (let y = 0; y <= h; y += h / 24) pen.lineTo(x + dx + sin((y / h) * TAU + p) * a, y); pen.stroke(); }
  }
  for (let k = 0; k < 700; k += 1) { pen.fillStyle = 'rgba(48,22,8,0.30)'; pen.fillRect(r() * w, r() * h, 1, 3 + r() * 9); }
}
// The springboard's tread: ribs of teal rubber across it, trodden pale down the middle.
export function drawTread(pen, w, h) {
  const r = dice(88);
  pen.fillStyle = '#1C6464'; pen.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += h / 32) { const g = pen.createLinearGradient(0, y, 0, y + h / 32); g.addColorStop(0, '#0E3C3E'); g.addColorStop(0.25, '#3C9C98'); g.addColorStop(0.6, '#237472'); g.addColorStop(1, '#0C3436'); pen.fillStyle = g; pen.fillRect(0, y, w, h / 32); }
  const worn = pen.createLinearGradient(0, 0, w, 0); worn.addColorStop(0, 'rgba(180,200,190,0)'); worn.addColorStop(0.5, 'rgba(180,200,190,0.20)'); worn.addColorStop(1, 'rgba(180,200,190,0)');
  pen.fillStyle = worn; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 300; k += 1) { pen.fillStyle = r() < 0.5 ? 'rgba(6,30,32,0.25)' : 'rgba(190,220,210,0.10)'; pen.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2); }
}
// Towelling: white loops with bands of blue, a metre to the picture along it.
export function drawTowel(base, band) {
  return (pen, w, h) => {
    const r = dice(base.length * 7 + band.charCodeAt(2));
    pen.fillStyle = base; pen.fillRect(0, 0, w, h);
    for (const [y, t] of [[0.06, 0.05], [0.14, 0.012], [0.17, 0.012], [0.5, 0.05], [0.58, 0.012], [0.61, 0.012]]) { pen.fillStyle = band; pen.fillRect(0, y * h, w, t * h); }
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const v = r(); pen.fillStyle = v < 0.5 ? 'rgba(40,30,20,' + (0.05 + v * 0.22).toFixed(2) + ')' : 'rgba(255,255,255,' + ((v - 0.5) * 0.5).toFixed(2) + ')'; pen.fillRect(x, y, 2, 2); }
  };
}
// A cloth laid by at(u, v), u across it and v along it, a rolled hem at each end.
function hemmed(at, cols, rows, uv, plain) {
  const line = (f, n) => Array.from({ length: n + 1 }, (_, k) => f(k / n));
  const ends = plain ? [] : [bar(line((u) => at(u, 0), cols), 0.0052, cols, 5), bar(line((u) => at(u, 1), cols), 0.0062, cols, 5)];
  // The hems are of the towel's own ground, a strip of it between its bands.
  for (const g of ends) { const c = g.attributes.uv; for (let i = 0; i < c.count; i += 1) c.setXY(i, c.getX(i), 0.30 + 0.1 * (c.getY(i) % 1)); }
  return weld([sheet(cols, rows, at, uv), ...ends]);
}
// A towel over a rail, hanging straight by its weight: along path ([out, up] pairs, from the hem in front over to the one behind), wide
// across, with two or three slow folds that deepen toward its hems.
export function draped(path, wide, seed, plain) {
  const curve = new THREE.CatmullRomCurve3(path.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal');
  const long = curve.getLength();
  const [cols, rows] = plain ? [6, 10] : [16, 15];
  return hemmed((u, v) => {
    const [p, d] = [curve.getPointAt(v), curve.getTangentAt(v)];
    const loose = smooth(0.12, 0.5, abs(v - 0.55));
    const f = 0.0085 * loose * (sin(u * 1.7 * TAU + seed) + 0.35 * sin(u * 3.1 * TAU + seed * 2.3));
    return [(u - 0.5) * wide * (1 - 0.025 * loose) + 0.012 * loose * sin(seed * 5) * (v < 0.55 ? 1 : -1), p.y - d.z * f + 0.004 * loose * sin(u * PI), p.z + d.y * f];
  }, cols, rows, (u, v) => [u * wide, v * long], plain);
}
// A towel folded in three and laid down, w by d: its folds round at the front, each layer slumped a little its own way.
export function folded(w, d, tall, seed = 0) {
  const r = dice(seed * 31 + 5);
  const list = [];
  const layers = 3;
  const th = tall / layers;
  for (let k = 0; k < layers; k += 1) {
    const [dx, dz, y] = [(r() - 0.5) * 0.02, (r() - 0.5) * 0.02, k * th];
    list.push(sheet(9, 12, (u, v) => {
      // Round the layer: back edge, over the top, round the fold in front and under.
      const x = (u - 0.5) * (w - 0.012 * k);
      const sag = 0.006 * sin(u * 5 + seed + k) + 0.002 * sin(u * 9 + seed * 2);
      const t = v;
      const [half, e] = [d / 2, th / 2];
      let [z, yy] = t < 0.4 ? [-half + (t / 0.4) * (d - e), th] : t < 0.75 ? (() => { const a = ((t - 0.4) / 0.35) * PI; return [half - e + sin(a) * e, e + cos(a) * e]; })() : [half - e - ((t - 0.75) / 0.25) * (d - e), 0];
      const edge = smooth(0.0, 0.05, min(u, 1 - u));
      yy = e + (yy - e) * (0.72 + 0.28 * edge) + (yy > e ? sag : sag * 0.6) * (z + half) / d;
      return [x + dx + 0.004 * sin(z * 30 + k), y + yy, z + dz];
    }, (u, v) => [u * w * 1.6, v * d * 2 + k * 0.31]));
  }
  return weld(list);
}

// The bench under the seal, its back to the wall, 3.2 m: a seat of bowed slats and a leaning back on three frames
// of cast iron, scrolled, on bolted feet. seat is its height.
export function bench(put, m, plain, seat = 0.536) {
  const n = plain ? 5 : 11;
  const s = plain ? 4 : 7;
  const frame = (x) => {
    const iron = (points, r) => put(m.iron, bar(points.map(([z, y]) => [x, y, z]), r, n, s));
    iron([[0.665, 0.012], [0.63, 0.10], [0.575, 0.22], [0.60, 0.36], [0.655, 0.46], [0.63, seat - 0.026]], (t) => 0.019 - 0.005 * sin(t * PI));
    iron([[0.10, 0.012], [0.15, 0.10], [0.235, 0.22], [0.225, 0.38], [0.20, 0.50], [0.155, 0.68], [0.105, 0.90], [0.07, 0.985], [0.045, 1.0]], (t) => 0.019 - 0.004 * t);
    iron([[0.205, seat - 0.034], [0.42, seat - 0.044], [0.64, seat - 0.034]], 0.014);
    if (!plain) {
      const curl = (z, y, r0, turnsBy, from, to) => iron(Array.from({ length: 11 }, (_, k) => { const t = k / 10; const a = from + turnsBy * t; const r = r0 * (1 - 0.72 * t); return [z + cos(a) * r, y + sin(a) * r]; }), (t) => to * (1 - 0.35 * t));
      curl(0.335, 0.375, 0.105, 7.0, 2.6, 0.011);
      curl(0.505, 0.365, 0.105, -7.0, 0.54, 0.011);
      curl(0.42, 0.155, 0.075, 6.6, 3.6, 0.010);
      iron([[0.255, 0.22], [0.42, 0.262], [0.585, 0.22]], 0.010);
    }
    for (const z of [0.105, 0.66]) put(m.iron, turned([[0.04, 0], [0.04, 0.007], [0.03, 0.012], [0.024, 0.026], [0.018, 0.034]], plain ? 8 : 16), [x, 0.004, z]);
    // The arm at each end of it.
    if (abs(x) > 1) { iron([[0.135, 0.74], [0.30, 0.77], [0.50, 0.755], [0.63, 0.73], [0.675, 0.69], [0.655, 0.655], [0.625, 0.665]], (t) => 0.015 - 0.005 * t); iron([[0.63, seat], [0.60, 0.62], [0.61, 0.735]], 0.013); }
    for (let k = 0; k < 6; k += 1) put(m.brass, turned([[0.0075, 0], [0.0065, 0.003], [0, 0.005]], plain ? 5 : 8), [x, seat - 0.002 - 0.014 * sin(((k + 0.5) / 6) * PI) * 0.9 + 0.0135, 0.235 + k * 0.078]);
  };
  for (const x of [-1.46, 0, 1.46]) frame(x);
  for (let k = 0; k < 6; k += 1) put(m.teak, block(3.24, 0.026, 0.066, 0.007, k + 1), [0.004 * sin(k * 5), seat - 0.013 - 0.012 * sin(((k + 0.5) / 6) * PI) * 0.6, 0.235 + k * 0.078], [k === 5 ? 0.18 : 0, 0, 0]);
  for (let k = 0; k < 4; k += 1) { const y = 0.64 + k * 0.097; put(m.teak, block(3.24, 0.074, 0.022, 0.007, k + 9), [0.003 * sin(k * 7 + 1), y, 0.187 - (y - 0.64) * 0.27], [-0.24, 0, 0]); }
}

// The springboard's plank, from its back end at x = 0 out to -long: five laminations of teak eased at their edges, a ribbed tread,
// brass at its tip and bolts through it over the roller and the hinge.
export function plank(put, m, long, half, plain) {
  put(m.teak, block(long, 0.036, half * 2 - 0.012, 0.012, 3), [-long / 2, 0.016, 0]);
  put(m.dark, block(long - 0.01, 0.010, half * 2 - 0.022, 0.003, 4), [-long / 2, -0.006, 0]);
  put(m.teak, block(long - 0.004, 0.022, half * 2 - 0.016, 0.008, 5), [-long / 2, -0.022, 0]);
  put(m.tread, sheet(4, plain ? 2 : 24, (u, v) => [-long + 0.07 + v * 2.55, 0.0355 + 0.0035 * smooth(0, 0.06, min(u, 1 - u)) * smooth(0, 0.01, min(v, 1 - v)), (u - 0.5) * (half * 2 - 0.06)], (u, v) => [u, v * 5]));
  put(m.brass, block(0.046, 0.074, half * 2 + 0.012, 0.011, 1), [-long + 0.016, 0.001, 0]);
  for (const x of [-long + 0.016]) for (const z of [-0.17, 0, 0.17]) put(m.dark, turned([[0.008, 0], [0.007, 0.002], [0, 0.003]], 8), [x, 0.038, z]);
  for (const x of [-0.12, -0.24, -0.72]) for (const z of [-0.17, 0.17]) { put(m.brass, turned([[0.026, 0], [0.026, 0.004], [0.022, 0.006]], plain ? 8 : 18), [x, 0.034, z]); put(m.brass, turned([[0.014, 0], [0.014, 0.010], [0.011, 0.012], [0, 0.0125]], 6), [x, 0.038, z]); }
}
// What it lies on, x from the plank's back end, y from the deck; top is the plank's underside there.
export function boardStand(put, m, { roller, top, half, rail }, plain) {
  const few = (n) => max(6, round(n * (plain ? 0.4 : 0.72)));
  // The roller, on an axle between two cast cheeks, with a hand wheel to run it along.
  const y = top - 0.066;
  put(m.brass, turned([[0.02, -0.26], [0.058, -0.26], [0.066, -0.25], [0.066, -0.09], [0.058, -0.08], [0.058, 0.08], [0.066, 0.09], [0.066, 0.25], [0.058, 0.26], [0.02, 0.26]], few(24)), [roller, y, 0], [PI / 2, 0, 0]);
  put(m.iron, turned([[0.016, -0.40], [0.016, 0.40]], 10), [roller, y, 0], [PI / 2, 0, 0]);
  for (const z of [-0.305, 0.305]) {
    const cheek = new THREE.Shape();
    cheek.moveTo(-0.24, 0); cheek.lineTo(0.24, 0); cheek.lineTo(0.24, 0.045); cheek.quadraticCurveTo(0.08, 0.10, 0.062, y); cheek.absarc(0, y, 0.062, 0, PI, false); cheek.quadraticCurveTo(-0.08, 0.10, -0.24, 0.045); cheek.closePath();
    const hole = new THREE.Path(); hole.moveTo(-0.045, 0.07); hole.lineTo(0.045, 0.07); hole.quadraticCurveTo(0.02, 0.14, 0.018, y - 0.075); hole.lineTo(-0.018, y - 0.075); hole.quadraticCurveTo(-0.02, 0.14, -0.045, 0.07); cheek.holes.push(hole);
    put(m.green, new THREE.ExtrudeGeometry(cheek, { depth: 0.030, bevelEnabled: !plain, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2, curveSegments: few(8) }), [roller, 0.006, z - 0.015]);
    for (const x of [-0.2, 0.2]) put(m.brass, turned([[0.016, 0], [0.016, 0.012], [0.012, 0.016], [0, 0.017]], 6), [roller + x, 0.05, z]);
  }
  put(m.iron, new THREE.TorusGeometry(0.10, 0.010, few(8), few(28)), [roller, y, 0.392]);
  for (let k = 0; k < 5; k += 1) put(m.iron, bar([[roller, y, 0.392], [roller + cos((k / 5) * TAU) * 0.10, y + sin((k / 5) * TAU) * 0.10, 0.392]], 0.006, 1, 6));
  put(m.brass, turned([[0.02, 0], [0.022, 0.012], [0.012, 0.022], [0, 0.024]], few(14)), [roller, y, 0.394], [PI / 2, 0, 0]);
  // The rails: one pipe a side, up from the deck, round and along, and down again by the roller.
  for (const side of [-1, 1]) {
    const [x0, x1] = rail;
    put(m.polished, bar([[x0, 0.02, side * 0.47], [x0, 0.40, side * 0.435], [x0 - 0.004, 0.78, side * 0.40], [x0 - 0.05, 0.94, side * 0.382], [x0 - 0.17, 1.005, side * 0.372], [(x0 + x1) / 2, 1.005, side * 0.36], [x1 + 0.17, 1.0, side * 0.36], [x1 + 0.05, 0.935, side * 0.366], [x1 + 0.004, 0.78, side * 0.38], [x1, 0.40, side * 0.415], [x1, 0.02, side * 0.45]], 0.0185, few(56), few(12)));
    for (const [x, z] of [[x0, 0.47], [x1, 0.45]]) { put(m.polished, turned([[0.056, 0], [0.056, 0.006], [0.046, 0.012], [0.030, 0.016], [0.026, 0.034], [0.020, 0.040]], few(22)), [x, 0.004, side * z]); }
    put(m.polished, bar([[x0 - 0.003, 0.70, side * 0.408], [x1 + 0.003, 0.70, side * 0.39]], 0.012, 1, few(10)));
  }
}

// The clock: a turned case of brass round an enamelled dial. Its hands are pool.js's.
export function clockCase(put, m, r, plain) {
  const rows = [[r + 0.075, 0], [r + 0.078, 0.016], [r + 0.070, 0.034], [r + 0.056, 0.040], [r + 0.050, 0.050], [r + 0.040, 0.066], [r + 0.022, 0.072], [r + 0.006, 0.066], [r - 0.004, 0.050], [r - 0.012, 0.030]];
  put(m.polished, sheet(plain ? 24 : 56, rows.length - 1, (u, v) => { const [q, z] = rows[round(v * (rows.length - 1))]; return [cos(u * TAU) * q, sin(u * TAU) * q, z]; }, (u, v) => [u * 4, v * 0.2], true));
  put(m.polished, turned([[0.024, 0], [0.022, 0.012], [0.012, 0.02], [0, 0.022]], plain ? 8 : 18), [0, r + 0.085, 0.022]);
  for (const s of [-1, 1]) put(m.polished, bar([[s * 0.02, r + 0.075, 0.02], [s * 0.13, r + 0.085, 0.02], [s * 0.2, r + 0.03, 0.02], [s * 0.25, r + 0.055, 0.02], [s * 0.235, r + 0.02, 0.02]], (t) => 0.014 - 0.008 * t, plain ? 6 : 16, plain ? 4 : 8));
}
export function drawDial(pen, w, h) {
  const r = w / 2;
  pen.fillStyle = '#F6F0E0'; pen.fillRect(0, 0, w, h);
  const g = pen.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, 'rgba(255,255,250,0.9)'); g.addColorStop(0.72, 'rgba(240,228,200,0.2)'); g.addColorStop(1, 'rgba(150,120,72,0.55)'); pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  const rand = dice(12);
  pen.strokeStyle = 'rgba(110,84,50,0.22)'; pen.lineWidth = 0.8;
  for (let k = 0; k < 16; k += 1) { let [x, y, a] = [rand() * w, rand() * h, rand() * TAU]; pen.beginPath(); pen.moveTo(x, y); for (let i = 0; i < 7; i += 1) { a += (rand() - 0.5); x += cos(a) * w * 0.03; y += sin(a) * w * 0.03; pen.lineTo(x, y); } pen.stroke(); }
  pen.strokeStyle = '#1C1408';
  for (const [q, l] of [[0.945, 0.010], [0.875, 0.006], [0.52, 0.004]]) { pen.lineWidth = r * l; pen.beginPath(); pen.arc(r, r, r * q, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 60; k += 1) { const a = (k / 60) * TAU; pen.save(); pen.translate(r, r); pen.rotate(a); pen.fillStyle = '#1C1408'; const long = k % 5 ? 0.045 : 0.066; pen.fillRect(-r * (k % 5 ? 0.005 : 0.013), -r * 0.942, r * (k % 5 ? 0.010 : 0.026), r * long); pen.restore(); }
  ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((word, k) => { pen.save(); pen.translate(r, r); pen.rotate((k / 12) * TAU); text(pen, word, 0, -r * 0.605, { font: '700 ' + round(r * 0.225) + 'px ' + FACE, color: '#1C1408', align: 'center' }); pen.restore(); });
  text(pen, 'RASSILON & SONS', r, r * 0.80, { font: '600 ' + round(r * 0.052) + 'px ' + FACE, color: '#4A3418', align: 'center' });
  text(pen, 'Kasterborous', r, r * 1.27, { font: 'italic 500 ' + round(r * 0.06) + 'px ' + FACE, color: '#4A3418', align: 'center' });
}
// A hand of blued steel, long, its boss at the pivot and its tail behind it.
export function hand(long, wide, kind) {
  const s = new THREE.Shape();
  if (kind === 'second') { s.moveTo(-0.003, -long * 0.28); s.lineTo(0.003, -long * 0.28); s.lineTo(0.0012, long); s.lineTo(-0.0012, long); } else {
    s.moveTo(-wide * 0.3, -long * 0.16); s.lineTo(wide * 0.3, -long * 0.16); s.lineTo(wide * 0.24, long * 0.5); s.quadraticCurveTo(wide * 1.25, long * 0.62, wide * 0.2, long * 0.8); s.lineTo(0, long); s.lineTo(-wide * 0.2, long * 0.8); s.quadraticCurveTo(-wide * 1.25, long * 0.62, -wide * 0.24, long * 0.5);
  }
  s.closePath();
  return weld([new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1, curveSegments: 6 }), new THREE.CylinderGeometry(wide * 0.8 + 0.004, wide * 0.8 + 0.004, 0.006, 18).rotateX(PI / 2)]);
}

///////////////
// What stands about the deck
///////////////

// A steamer chair of teak, its head to the wall and its foot toward +z, let down two notches; k gives it its own cushion.
export function lounger(put, m, k, plain) {
  const w = 0.62;
  const seat = 0.36;
  const [head, knee, foot] = [0.10, 0.80, 1.78];
  const tilt = 0.62;
  for (const s of [-1, 1]) {
    put(m.teak, block(0.030, 0.052, foot - 0.36, 0.008, k + s), [s * (w / 2), seat - 0.03, (foot + 0.42) / 2]);
    for (const [z, lean] of [[0.62, 0.16], [1.55, -0.14]]) put(m.teak, block(0.030, seat, 0.052, 0.008, k * 3 + z * 7 + s), [s * (w / 2 + 0.031), seat / 2, z], [lean, 0, 0]);
    // The back's rail, its prop, and the arm.
    put(m.teak, block(0.028, 0.80, 0.046, 0.008, k + 5 + s), [s * (w / 2 - 0.034), seat + sin(tilt) * 0.40, knee - cos(tilt) * 0.40], [-(PI / 2 - tilt), 0, 0]);
    put(m.teak, block(0.022, 0.44, 0.032, 0.006, k + 7 + s), [s * (w / 2 - 0.004), seat + 0.10, 0.33], [0.32, 0, 0]);
    put(m.teak, block(0.066, 0.022, 0.62, 0.010, k + 8 + s), [s * (w / 2 + 0.03), seat + 0.225, 0.80], [-0.05, 0, 0]);
    put(m.teak, block(0.026, 0.235, 0.044, 0.008, k + 9 + s), [s * (w / 2 + 0.03), seat + 0.10, 1.05], [0.1, 0, 0]);
    put(m.teak, block(0.026, 0.235, 0.044, 0.008, k + 10 + s), [s * (w / 2 + 0.03), seat + 0.10, 0.58], [-0.1, 0, 0]);
    for (const [y, z] of [[seat - 0.03, 0.80], [seat + 0.21, 1.06], [0.06, 1.55]]) put(m.brass, turned([[0.010, 0], [0.010, 0.003], [0.006, 0.006], [0, 0.007]], 8), [s * (w / 2 + 0.046), y, z], [0, 0, -s * PI / 2]);
  }
  for (const z of [0.60, 1.60]) put(m.teak, block(w + 0.06, 0.036, 0.026, 0.006, k + z * 3), [0, 0.12, z]);
  for (let i = 0; i < 11; i += 1) put(m.teak, block(w - 0.012, 0.016, 0.062, 0.005, k * 11 + i), [0, seat + 0.002, knee + 0.05 + i * 0.090]);
  for (let i = 0; i < 9; i += 1) { const t = 0.06 + i * 0.088; put(m.teak, block(w - 0.10, 0.014, 0.060, 0.005, k * 13 + i + 20), [0, seat + 0.02 + sin(tilt) * t, knee - cos(tilt) * t], [tilt, 0, 0]); }
  // The cushion: quilted rolls from the head down to the foot, sat in.
  const cloth = k % 2 ? m.canvasB : m.canvasA;
  const path = (v) => { const t = v * 1.72; return t < 0.76 ? [seat + 0.03 + sin(tilt) * (0.76 - t), knee - cos(tilt) * (0.76 - t), [cos(tilt), sin(tilt)]] : [seat + 0.03, knee + (t - 0.76), [1, 0]]; };
  put(cloth, sheet(plain ? 6 : 12, plain ? 16 : 42, (u, v) => {
    const [y, z, n] = path(min(0.995, max(0.005, v)));
    const e = sqrt(max(0, min(1, min(u, 1 - u) * 9)));
    const f = sqrt(max(0, min(1, min(v, 1 - v) * 24)));
    const quilt = 0.72 + 0.28 * abs(sin(v * PI * 9));
    const sat = 1 - 0.35 * Math.exp(-(((v - 0.5) / 0.09) ** 2)) * sin(u * PI);
    const thick = 0.075 * e * f * quilt * sat;
    return [(u - 0.5) * (w - 0.075) * (0.985 + 0.015 * quilt), y + n[0] * thick, z + n[1] * thick];
  }, (u, v) => [u * 0.55, v * 1.72]));
  put(cloth, sheet(12, 10, (u, v) => { const [a, b] = [u * TAU, (v - 0.5) * PI]; const q = 0.062 * (0.8 + 0.2 * cos(b)); return [(v - 0.5) * (w - 0.13), seat + 0.17 + sin(tilt) * 0.55 + sin(a) * q * cos(b) ** 0.3, knee - cos(tilt) * 0.55 + 0.02 + cos(a) * q * cos(b) ** 0.3]; }, (u, v) => [u * 0.4, v * 0.5], true));
}

// A towel rail of hot brass pipe against the wall, w wide, what hangs on it hung each its own way.
export function towelRail(put, m, w, plain) {
  const few = (n) => max(6, round(n * (plain ? 0.4 : 0.72)));
  for (const s of [-1, 1]) {
    put(m.polished, bar([[s * w / 2, 0.02, 0.15], [s * w / 2, 1.18, 0.15]], 0.021, 1, few(14)));
    put(m.polished, turned([[0.058, 0], [0.058, 0.006], [0.046, 0.014], [0.028, 0.020], [0.026, 0.04]], few(20)), [s * w / 2, 0.004, 0.15]);
    put(m.polished, turned([[0.021, 0], ...bead(0.021, 0.004, 0.012, 0.006), [0.014, 0.024], [0.030, 0.040], [0.036, 0.058], [0.030, 0.076], [0.010, 0.088], [0, 0.090]], few(18)), [s * w / 2, 1.17, 0.15]);
    put(m.polished, bar([[s * w / 2, 1.02, 0.15], [s * w / 2, 1.02, 0.0]], 0.012, 1, few(10)));
    put(m.polished, turned([[0.034, 0], [0.032, 0.008], [0.014, 0.014]], few(16)), [s * w / 2, 1.02, 0], [PI / 2, 0, 0]);
  }
  const ys = [0.22, 0.46, 0.70, 0.94, 1.12];
  for (const y of ys) { put(m.polished, bar([[-w / 2, y, 0.15], [w / 2, y, 0.15]], 0.0145, 1, few(12))); for (const s of [-1, 1]) put(m.polished, new THREE.SphereGeometry(0.030, few(16), few(10)), [s * w / 2, y, 0.15]); }
  // [which cloth, middle, rail, width, how far down before, how far behind]
  [[m.towelA, -0.34, 1.12, 0.46, 0.60, 0.42], [m.towelB, 0.26, 1.12, 0.52, 0.50, 0.62], [m.towelC, -0.18, 0.46, 0.62, 0.24, 0.20]].forEach(([cloth, x, y, wide, down, behind], k) => {
    put(cloth, draped([[0.030, y - down], [0.028, y - down * 0.5], [0.024, y - 0.03], [0.018, y + 0.010], [0.0, y + 0.0225], [-0.018, y + 0.010], [-0.024, y - 0.03], [-0.027, y - behind * 0.5], [-0.028, y - behind]], wide, k * 2.3 + 1, plain), [x, 0, 0.15]);
  });
}

// A diver's sea chest with his helmet on it: copper and brass, three lights and a valve, a boot's worth of dents in it.
export function seaChest(put, m, plain) {
  const few = (n) => max(6, round(n * (plain ? 0.4 : 0.72)));
  const [w, d, tall] = [0.92, 0.46, 0.38];
  for (let i = 0; i < 3; i += 1) for (const [z, ry] of [[d, 0], [0.012, 0]]) put(m.teak, block(w - 0.02, tall / 3 - 0.004, 0.024, 0.006, i * 3 + z * 9), [0, 0.03 + (i + 0.5) * (tall / 3), z - 0.012], [0, ry, 0]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) put(m.teak, block(0.024, tall / 3 - 0.004, d - 0.01, 0.006, i * 5 + s), [s * (w / 2 - 0.012), 0.03 + (i + 0.5) * (tall / 3), d / 2]);
  put(m.teak, block(w + 0.02, 0.030, d + 0.02, 0.008, 2), [0, 0.018, d / 2]);
  // Its lid, a little domed, in five staves.
  for (let i = 0; i < 5; i += 1) { const a = (i - 2) * 0.19; put(m.teak, block(w + 0.016, 0.022, 0.100, 0.007, i + 30), [0, 0.03 + tall + 0.004 + 0.05 * cos(a * 1.6), d / 2 + sin(a) * 0.52], [a, 0, 0]); }
  const lid = (x) => put(m.dark, sheet(1, 12, (u, v) => { const a = (v - 0.5) * 0.98; return [x + (u - 0.5) * 0.045, 0.03 + tall + 0.018 + 0.05 * cos(a * 1.6), d / 2 - sin(a) * 0.525]; }, (u, v) => [u * 0.05, v * 0.5]));
  for (const x of [-0.33, 0, 0.33]) { lid(x); put(m.dark, block(0.045, tall, 0.006, 0.002), [x, 0.03 + tall / 2, d + 0.002]); for (const y of [0.08, 0.2, 0.32]) put(m.brass, turned([[0.008, 0], [0.007, 0.003], [0, 0.005]], 8), [x, y + 0.02, d + 0.005], [PI / 2, 0, 0]); }
  put(m.brass, block(0.11, 0.10, 0.010, 0.004), [0, 0.03 + tall - 0.055, d + 0.008]);
  put(m.brass, new THREE.TorusGeometry(0.026, 0.006, few(8), few(18)), [0, 0.03 + tall - 0.085, d + 0.018]);
  for (const s of [-1, 1]) { put(m.dark, block(0.012, 0.05, 0.14, 0.004), [s * (w / 2 + 0.004), 0.25, d / 2]); put(m.rope, bar([[s * (w / 2 + 0.012), 0.25, d / 2 - 0.06], [s * (w / 2 + 0.028), 0.17, d / 2 - 0.05], [s * (w / 2 + 0.034), 0.13, d / 2], [s * (w / 2 + 0.028), 0.17, d / 2 + 0.05], [s * (w / 2 + 0.012), 0.25, d / 2 + 0.06]], 0.011, few(20), few(9), { strands: 3, twist: 12 })); }
  // The helmet.
  const at = [-0.12, 0.03 + tall + 0.055, d / 2 + 0.01];
  const turn = 0.32;
  const on = (material, geometry, p = [0, 0, 0], t = [0, 0, 0]) => { const q = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...t)).setPosition(...p); put(material, geometry.clone().applyMatrix4(q), at, [0, turn, 0]); };
  on(m.copper, sheet(few(36), 8, (u, v) => { const a = u * TAU; const [r, y] = [[0.196, 0], [0.200, 0.012], [0.192, 0.034], [0.176, 0.060], [0.156, 0.078], [0.140, 0.086], [0.136, 0.098], [0.140, 0.108], [0.134, 0.114]][round(v * 8)]; const wide = 1 + 0.16 * cos(2 * a) * (1 - v); return [cos(a) * r * wide, y + 0.012 * (1 - v) * cos(2 * a), sin(a) * r * wide]; }, (u, v) => [u, v * 0.2], true));
  on(m.brass, turned([[0.134, 0.110], [0.148, 0.112], [0.150, 0.122], [0.146, 0.130], [0.150, 0.138], [0.146, 0.146], [0.136, 0.148]], few(36)));
  on(m.copper, sheet(few(36), few(18), (u, v) => { const a = u * TAU; const b = -0.72 + v * (PI / 2 + 0.72); const dent = 1 - 0.035 * Math.exp(-((((a - 4.1) ** 2) + (b - 0.7) ** 2) / 0.05)); const r = 0.158 * dent; return [cos(a) * cos(b) * r, 0.248 + sin(b) * r * 1.02, sin(a) * cos(b) * r]; }, (u, v) => [u, v * 0.4], true));
  const light = (a, up, size) => {
    const n = [sin(a) * cos(up), sin(up), cos(a) * cos(up)];
    const p = n.map((v, i) => v * 0.142 + (i === 1 ? 0.248 : 0));
    const t = [-up, a, 0, 'YXZ'];
    on(m.brass, turned([[size + 0.020, 0], [size + 0.020, 0.022], [size + 0.012, 0.030], [size + 0.002, 0.032], [size - 0.004, 0.026], [size - 0.004, 0.014]], few(24)).rotateX(PI / 2), p, t);
    on(m.glass, new THREE.CircleGeometry(size, few(24)).translate(0, 0, 0.018), p, t);
    if (!plain) { for (const x of [-0.5, 0, 0.5]) on(m.brass, bar([[x * size * 1.1, -size * 0.86, 0.036], [x * size * 1.1, 0, 0.044], [x * size * 1.1, size * 0.86, 0.036]], 0.0035, 4, 6), p, t); for (let i = 0; i < 6; i += 1) { const b = ((i + 0.5) / 6) * TAU; on(m.brass, turned([[0.005, 0], [0.004, 0.004], [0, 0.005]], 6).rotateX(PI / 2), [p[0] + 0, p[1], p[2]].map((v, q2) => v + [cos(b) * (size + 0.015) * cos(a), sin(b) * (size + 0.015), -cos(b) * (size + 0.015) * sin(a)][q2] + n[q2] * 0.024), t); } }
  };
  light(0, 0.06, 0.052);
  light(1.35, 0.06, 0.044);
  light(-1.35, 0.06, 0.044);
  light(0, 0.86, 0.036);
  on(m.brass, turned([[0.022, 0], [0.022, 0.018], [0.015, 0.024], [0.015, 0.05], [0.022, 0.054], [0.022, 0.066], [0, 0.068]], few(16)).rotateX(-PI / 2), [0.045, 0.28, -0.15]);
  on(m.brass, bar([[-0.06, 0.24, -0.145], [-0.075, 0.25, -0.18], [-0.09, 0.30, -0.20]], 0.013, 8, 10));
  for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU + 0.3; const wide = 1 + 0.16 * cos(2 * a) * 0.8; on(m.brass, turned([[0.010, 0], [0.010, 0.008], [0.006, 0.011], [0.006, 0.022], [0.012, 0.024], [0.012, 0.030], [0, 0.032]], 8), [cos(a) * 0.186 * wide, 0.034, sin(a) * 0.186 * wide]); }
  // A coil of line beside it.
  for (let i = 0; i < 4; i += 1) put(m.rope, bar(Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * TAU; const r = 0.105 + 0.010 * sin(i * 2.1 + a) - i * 0.006; return [0.29 + cos(a) * r, 0.03 + tall + 0.066 + i * 0.019 - 0.012 * sin(a) ** 2, d / 2 + sin(a) * r * 1.02]; }), 0.0105, plain ? 16 : 32, plain ? 5 : 6, { closed: true, strands: 3, twist: 10 }));
}

// Along a wall: a brass rail of hooks, and what hangs on them; and over it the pole with its crook that fetches people out.
export function hooks(put, m, plain) {
  const few = (n) => max(6, round(n * (plain ? 0.4 : 0.72)));
  put(m.teak, block(1.86, 0.11, 0.024, 0.008, 6), [0, 1.86, 0.012]);
  for (let i = 0; i < 6; i += 1) {
    const x = -0.80 + i * 0.32;
    put(m.polished, turned([[0.022, 0], [0.020, 0.005], [0.009, 0.009]], few(14)), [x, 1.86, 0.024], [PI / 2, 0, 0]);
    put(m.polished, bar([[x, 1.86, 0.026], [x, 1.852, 0.060], [x, 1.868, 0.088], [x, 1.90, 0.094]], (t) => 0.0065 - 0.0015 * t, few(12), few(8)));
    put(m.polished, bar([[x, 1.842, 0.026], [x, 1.805, 0.036], [x, 1.792, 0.058], [x, 1.81, 0.07]], 0.005, few(12), few(8)));
    put(m.polished, new THREE.SphereGeometry(0.0105, 10, 8), [x, 1.902, 0.094]);
  }
  // Hung by a loop: gathered at the hook, falling open in deep folds.
  const hung = (cloth, x, wide, long, seed) => put(cloth, hemmed((u, v) => {
    const open = 0.15 + 0.47 * smooth(0, 0.8, v);                          // it hangs by one point, and never opens to its width
    const f = sin(u * 2.5 * TAU + seed + 0.4 * sin(v * 3));
    const deep = 0.015 * (0.30 + 0.70 * smooth(0, 0.3, v)) * (1 - 0.55 * smooth(0.55, 1, v));   // shallow, and nearly flat at the hem
    return [x + (u - 0.5) * wide * open + 0.003 * v * cos(u * 2.5 * TAU + seed), 1.862 - long * v * (0.96 + 0.07 * abs(u - 0.42)) - 0.10 * (1 - open) * abs(u - 0.5) ** 1.5, 0.102 + deep * f + 0.012 * sin(u * PI) * (1 - v)];
  }, plain ? 14 : 30, plain ? 6 : 11, (u, v) => [u * 1.1, v * long], plain));
  hung(m.towelA, -0.80, 0.34, 1.02, 0.4);
  hung(m.towelC, -0.16, 0.40, 1.18, 2.2);
  hung(m.towelB, 0.48, 0.36, 0.94, 4.1);
  // Goggles by their strap, and a whistle on a lanyard.
  put(m.dark, bar([[-0.48, 1.80, 0.066], [-0.517, 1.70, 0.055], [-0.537, 1.63, 0.045], [-0.517, 1.605, 0.045]], 0.005, few(12), 5));
  put(m.dark, bar([[-0.48, 1.80, 0.066], [-0.442, 1.70, 0.055], [-0.424, 1.63, 0.045], [-0.442, 1.605, 0.045]], 0.005, few(12), 5));
  for (const s of [-1, 1]) { put(m.brass, new THREE.TorusGeometry(0.030, 0.007, few(8), few(20)), [-0.48 + s * 0.037, 1.60, 0.050], [0.1, s * 0.18, 0]); put(m.glass, new THREE.CircleGeometry(0.029, few(18)), [-0.48 + s * 0.037, 1.60, 0.051], [0.1, s * 0.18, 0]); }
  put(m.brass, bar([[-0.488, 1.603, 0.052], [-0.48, 1.608, 0.056], [-0.472, 1.603, 0.052]], 0.004, 4, 6));
  put(m.rope, bar([[0.16, 1.80, 0.066], [0.142, 1.66, 0.05], [0.152, 1.52, 0.045], [0.16, 1.49, 0.045], [0.168, 1.52, 0.045], [0.178, 1.66, 0.05], [0.16, 1.80, 0.066]], 0.0035, few(24), 5));
  put(m.brass, turned([[0.013, -0.011], [0.013, 0.011]], few(14)), [0.164, 1.468, 0.045], [PI / 2, 0, 0]);
  put(m.brass, block(0.034, 0.011, 0.016, 0.003), [0.144, 1.478, 0.045]);
  // The crook, on two brackets.
  for (const x of [-0.62, 0.42]) { put(m.polished, turned([[0.026, 0], [0.024, 0.006], [0.010, 0.010]], few(14)), [x, 2.09, 0], [PI / 2, 0, 0]); put(m.polished, bar([[x, 2.09, 0.006], [x, 2.075, 0.05], [x, 2.088, 0.078], [x, 2.115, 0.084]], 0.007, few(10), few(8))); }
  put(m.teak, bar([[-1.0, 2.112, 0.055], [0.62, 2.112, 0.055]], 0.0155, 2, few(12)));
  put(m.polished, bar([[0.60, 2.112, 0.055], [0.76, 2.112, 0.055], [0.88, 2.13, 0.055], [0.945, 2.19, 0.055], [0.935, 2.27, 0.055], [0.855, 2.305, 0.055], [0.775, 2.28, 0.055], [0.75, 2.235, 0.055]], 0.012, few(36), few(10)));
  put(m.polished, new THREE.SphereGeometry(0.018, 12, 8), [0.748, 2.231, 0.055]);
}

// A cork ring in canvas, bound with rope: r its middle, facing +z.
export function lifeRing(put, m, r, thick, plain) {
  const [n, s] = plain ? [4, 6] : [6, 12];
  for (let k = 0; k < 8; k += 1) { const a0 = (k / 8) * TAU + (k % 2 ? -0.10 : 0.10); const a1 = ((k + 1) / 8) * TAU + (k % 2 ? 0.10 : -0.10); put(k % 2 ? m.red : m.canvasW, sheet(s, n, (u, v) => { const [a, b] = [a0 + (a1 - a0) * v, u * TAU]; const q = thick * (1 + (k % 2 ? 0.02 : 0)); return [cos(a) * (r + cos(b) * q), sin(a) * (r + cos(b) * q), thick + sin(b) * q * 0.86]; }, (u, v) => [u * 0.4, v * 0.3], true), [0, 0, 0]); }
  const line = Array.from({ length: 32 }, (_, k) => { const a = (k / 32) * TAU + TAU / 16; const out = abs(sin(a * 2 - TAU / 8)); return [cos(a) * (r + thick * 0.92 + 0.028 * out), sin(a) * (r + thick * 0.92 + 0.028 * out) - 0.012 * out, thick * (1.1 + 0.2 * out)]; });
  put(m.rope, bar(line, 0.0075, plain ? 32 : 72, plain ? 5 : 6, { closed: true, strands: 3, twist: 11 }));
  for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU + TAU / 16; for (const o of [-0.022, 0, 0.022]) put(m.rope, new THREE.TorusGeometry(thick * 1.04, 0.0065, 4, plain ? 8 : 14), [cos(a + o / r) * r, sin(a + o / r) * r, thick], [PI / 2, a, 0, 'ZXY']); }
}

// Mouldings for the walls' whole length, foot up.
export const SKIRT = [[0.034, 0], [0.034, 0.13], [0.030, 0.142], [0.030, 0.150], [0.022, 0.158], [0.026, 0.172], [0.022, 0.186], [0.008, 0.196], [0.0, 0.2]];
export const BEAD = [[0, 0], [0.016, 0.001], [0.030, 0.006], [0.038, 0.015], [0.030, 0.024], [0.016, 0.029], [0, 0.03]];
export const CORNICE = [[0.0, 0], [0.018, 0.004], [0.022, 0.018], [0.016, 0.030], [0.020, 0.040], [0.040, 0.062], [0.072, 0.082], [0.094, 0.092], [0.100, 0.100], [0.100, 0.128], [0.108, 0.134], [0.108, 0.160], [0, 0.161]];
export { block, bar, turned, moulding, sheet };

// The slotted brass of the drain round the deck, half a metre to the picture along it.
export function drawGrate(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#6E5526'); g.addColorStop(0.12, '#E2BE70'); g.addColorStop(0.5, '#B48E46'); g.addColorStop(0.88, '#D8B264'); g.addColorStop(1, '#5A4420');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  const r = dice(5);
  for (let k = 0; k < 20; k += 1) { const x = (k + 0.5) * (w / 20); pen.fillStyle = '#0A0D0C'; pen.beginPath(); pen.roundRect?.(x - w * 0.012, h * 0.22, w * 0.024, h * 0.56, w * 0.012); pen.fill(); pen.fillStyle = 'rgba(255,232,170,0.55)'; pen.fillRect(x + w * 0.012, h * 0.26, 1.2, h * 0.48); }
  for (const x of [0.0, 0.5]) { pen.fillStyle = '#5A4420'; pen.beginPath(); pen.arc(x * w, h * 0.5, h * 0.09, 0, TAU); pen.fill(); }
  for (let k = 0; k < 60; k += 1) { pen.fillStyle = r() < 0.5 ? 'rgba(60,90,70,0.22)' : 'rgba(255,240,200,0.14)'; pen.fillRect(r() * w, r() * h, 1 + r() * 7, 1 + r() * 2); }
}
