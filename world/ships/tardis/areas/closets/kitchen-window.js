// The boot cupboard's great window (kitchen.js builds the hall round it): old leaded panes in the rain.
// The drops are real ones: they land, grow, join, run when they are too heavy to hang, wander, take what
// they meet along and leave a wet path that closes. Beyond the glass a valley at dusk, painted once by
// the graphics card as it is first seen, with how far off each part of it is, so it slides as one walks.
import { THREE, std, canvasTex, scatter } from './kit.js';
import { TAU } from '../../kit.js';

const f = (n) => Number(n).toFixed(5);
const LEAD = [0.19, 0.232];                            // the panes' width and height
const BARS = [4.72, 5.9];                              // the transoms
const BAY = 0.95;                                      // from one mullion to the next
const EYE = 4.7;                                       // the height the valley is painted from
const AZ = 1.32, MID = -0.06, KEEN = 0.105, WIDE = 2.95;   // how the valley is laid on its picture: to either side, and up and down, keenest about the skyline
const COTTAGE = [0.3, 33, 0.35];

///////////////
// The rain on the glass
///////////////

const wave = (x) => { const i = Math.floor(x), t = x - i, u = t * t * (3 - 2 * t); return scatter(i * 1.37 + 0.5) * (1 - u) + scatter((i + 1) * 1.37 + 0.5) * u; };
const patchy = (x, y) => {
  const at = (a, b) => scatter(a * 12.9 + b * 78.2 + 3), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
};

// The drops on a window whose middle is x = 0, half its width, y0 its sill, crown(x) its head; step(dt)
// moves them on, write(from, how) lays them out for drawing: a round-ended stroke each, from one
// point to another, how thick at either end, how wet, and whether it stands or is only a path.
export function rainfall({ half, y0, crown, most }) {
  const CELL = 0.04, wide = Math.ceil((2 * half) / CELL) + 2, high = Math.ceil((7.1 - y0) / CELL) + 2;
  const near = Array.from({ length: wide * high }, () => []);
  const cell = (x, y) => Math.min(high - 1, Math.max(0, Math.floor((y - y0) / CELL))) * wide + Math.min(wide - 1, Math.max(0, Math.floor((x + half) / CELL)));
  const beads = new Set(), running = [], paths = [];
  let now = 0, dice = 0, owed = 0, more = 0;
  const luck = () => scatter((dice = (dice + 1) % 99991) * 1.713 + 0.37);
  const put = (b) => { b.cell = cell(b.x, b.y); near[b.cell].push(b); beads.add(b); };
  const take = (b) => { const list = near[b.cell]; list.splice(list.indexOf(b), 1); beads.delete(b); };
  // Which leads or timbers a drop lies between: left, right, and the one below it.
  const between = (x, y) => {
    const k = Math.floor(x / LEAD[0]), edge = (n) => (n % 5 ? 0.0062 : 0.04), row = Math.floor((y - y0) / LEAD[1]), low = y0 + row * LEAD[1];
    const bar = BARS.find((at) => at < y && at + 0.05 > low);
    return { left: k * LEAD[0] + edge(k), right: (k + 1) * LEAD[0] - edge(k + 1), below: bar ? bar + 0.05 : row ? low + 0.0062 : y0 + 0.052, shut: !!bar || !row };
  };
  const inside = (x, y, r) => {
    const { left, right, below } = between(x, y);
    return x - r > left && x + r < right && y - r > below && y + r < crown(x) - 0.05 && !BARS.some((at) => Math.abs(y - at) < 0.05 + r) && (Math.ceil((y - y0) / LEAD[1]) * LEAD[1] + y0 - y > r + 0.006);
  };
  const touching = (x, y, r, but) => {
    const i = Math.floor((x + half) / CELL), j = Math.floor((y - y0) / CELL);
    for (let b = Math.max(0, j - 1); b <= Math.min(high - 1, j + 1); b += 1) for (let a = Math.max(0, i - 1); a <= Math.min(wide - 1, i + 1); a += 1) for (const o of near[b * wide + a]) if (o !== but && Math.hypot((o.x - x), (o.y - y) * 0.9) < (o.r + r) * 0.86) return o;
    return null;
  };
  const go = (b) => { running.push({ x: b.x, y: b.y, r: Math.max(b.r, 0.0052), seed: luck() * 97, hold: 0, v: 0, path: null, left: 0.02 }); };
  // A drop out of the sky: it makes a bead, or feeds the one it falls on until that lets go.
  const land = (r) => {
    const x = (luck() * 2 - 1) * half, y = y0 + luck() * 3.4;
    if (luck() > 0.08 + 1.5 * Math.max(0, patchy(x * 5 + 3, y * 5) * 0.6 + patchy(x * 17, y * 15 + 9) * 0.4 - 0.36)) return;
    const met = touching(x, y, r, null);
    if (met) {
      const all = Math.cbrt(met.to ** 3 + r ** 3), part = (r / all) ** 3;
      take(met);
      met.x += (x - met.x) * part;
      met.y += (y - met.y) * part;
      met.to = all;
      if (all > met.brim && inside(met.x, met.y, all * 0.7)) go({ ...met, r: all });
      else put(met);
    } else if (inside(x, y, r)) put({ x, y, r: 0, to: r, seed: luck(), brim: 0.0070 + 0.0026 * luck(), born: now });
  };
  const size = () => { const n = luck(); return n < 0.56 ? 0.0017 + 0.0014 * luck() : n < 0.86 ? 0.0030 + 0.0020 * luck() : 0.0050 + 0.0028 * luck(); };
  function step(dt) {
    now += dt;
    const gust = 0.55 + 0.9 * wave(now * 0.13);
    owed += dt * gust * (beads.size < most * 0.7 ? 1300 : 300) * (most / 3000);
    for (; owed > 1; owed -= 1) land(size());
    // What gathers under a transom lets go of it and starts down the panes below.
    more += dt * gust * 2.6;
    for (; more > 1; more -= 1) {
      const y = [...BARS, 7.4][Math.floor(luck() * 3)], x = (luck() * 2 - 1) * (half - 0.06), at = Math.min(y - 0.062, crown(x) - 0.07);
      if (inside(x, at, 0.004)) go({ x, y: at, r: 0.0058 + 0.0028 * luck() });
    }
    let over = beads.size - most;
    for (const b of beads) {
      if (over > 0 && !b.dry && b.to < 0.0034 && luck() < 0.02) { b.dry = true; over -= 1; }
      b.r += (b.dry ? -0.0011 : (b.to - b.r) * 14) * dt;
      if (b.r <= 0 && b.dry) take(b);
    }
    for (let k = running.length - 1; k >= 0; k -= 1) {
      const d = running[k];
      if (d.hold > 0) { d.hold -= dt; if (d.hold > 0) continue; if (d.over) { d.y = d.over; d.over = 0; d.path = null; } }
      const stick = wave(d.y * 58 + d.seed), want = (0.012 + 26 * Math.max(0, d.r - 0.0044)) * (0.08 + 2.1 * stick * stick);
      d.v += (want - d.v) * Math.min(1, dt * 9);
      if (luck() < dt * 0.25) d.hold = 0.2 + 1.3 * luck();
      const fall = Math.min(d.v * dt, 0.012), { left, right, below, shut } = between(d.x, d.y);
      // It leans toward the nearest bead under it, and wanders where there is none.
      let steer = (wave(d.y * 27 + d.seed * 7) - 0.5) * 2.3 + (wave(d.y * 7 + d.seed * 3) - 0.5) * 0.9, best = 0.032;
      const i = Math.floor((d.x + half) / CELL), j = Math.floor((d.y - y0) / CELL);
      for (let b = Math.max(0, j - 1); b <= j; b += 1) for (let a = Math.max(0, i - 1); a <= Math.min(wide - 1, i + 1); a += 1) for (const o of near[b * wide + a] ?? []) {
        const away = Math.hypot(o.x - d.x, o.y - d.y);
        if (o.y < d.y - 0.002 && away < best && Math.abs(o.x - d.x) < (d.y - o.y) * 1.3 + 0.004) { best = away; steer = Math.max(-1.5, Math.min(1.5, (o.x - d.x) / Math.max(0.006, d.y - o.y))); }
      }
      d.lean = (d.lean ?? 0) + (steer - (d.lean ?? 0)) * Math.min(1, fall / 0.007);
      d.x = Math.min(right - d.r * 0.75, Math.max(left + d.r * 0.75, d.x + d.lean * fall));
      d.y -= fall;
      for (let met = touching(d.x, d.y, d.r, null); met; met = touching(d.x, d.y, d.r, null)) { take(met); d.r = Math.min(0.0125, Math.cbrt(d.r ** 3 + met.r ** 3)); }
      // Its path, and the small beads it leaves standing in it.
      const last = d.path?.points.at(-1);
      if (!last || Math.hypot(last.x - d.x, last.y - d.y) > 0.0065) {
        if (!d.path) { d.path = { points: [], life: 6 + 8 * luck() }; paths.push(d.path); }
        d.path.points.push({ x: d.x, y: d.y, r: d.r, at: now });
      }
      d.left -= fall;
      d.r = Math.cbrt(Math.max(1e-9, d.r ** 3 - fall * 1.15e-6));
      if (d.left < 0) { d.left = 0.006 + 0.034 * luck() ** 2; const r = 0.0007 + 0.0017 * luck() ** 2, y = d.y + d.r * 1.5 + r; if (inside(d.x, y, r)) put({ x: d.x + (luck() - 0.5) * d.r * 0.7, y, r, to: r, seed: luck(), brim: 0.0075, born: now }); }
      if (d.y - d.r * 0.8 < below) {
        if (shut) running.splice(k, 1);                  // onto the timber
        else if (luck() < 0.3 || d.r < 0.005) { running.splice(k, 1); if (d.r < 0.0085) put({ x: d.x, y: below + d.r * 0.9, r: d.r, to: d.r, seed: luck(), brim: d.r + 0.0012, born: now }); }
        else { d.hold = 0.15 + 1.6 * luck() ** 2; d.over = below - 0.0125 - d.r * 0.7; }
      } else if (d.r < 0.0045) { running.splice(k, 1); put({ x: d.x, y: d.y, r: d.r, to: d.r, seed: luck(), brim: 0.0066 + 0.002 * luck(), born: now }); }
    }
    for (let k = paths.length - 1; k >= 0; k -= 1) { const p = paths[k]; while (p.points.length && now - p.points[0].at > p.life) p.points.shift(); if (!p.points.length && !running.some((d) => d.path === p)) paths.splice(k, 1); }
  }
  function write(from, how) {
    const room = from.length / 4;
    let n = 0;
    const stroke = (ax, ay, bx, by, ra, rb, wet, kind) => { if (n >= room) return; const i = n * 4; from[i] = ax; from[i + 1] = ay; from[i + 2] = bx; from[i + 3] = by; how[i] = ra; how[i + 1] = rb; how[i + 2] = wet; how[i + 3] = kind; n += 1; };
    for (const p of paths) for (let k = 1; k < p.points.length; k += 1) {
      const a = p.points[k - 1], b = p.points[k], wa = 1 - (now - a.at) / p.life, wb = 1 - (now - b.at) / p.life;
      const slim = (q, w, i) => q.r * 0.74 * (0.3 + 0.7 * Math.sqrt(Math.max(0, w))) * Math.min(1, 0.25 + i * 0.16) * Math.min(0.95, Math.max(0.06, 1.5 * wave(q.y * 92 + q.x * 31) + 1.3 * w - 0.62));
      stroke(a.x, a.y, b.x, b.y, slim(a, wa, k - 1), slim(b, wb, k), (Math.max(0, wa) + wb) / 2, -1);
    }
    for (const b of beads) if (b.r > 0.0004) { const sag = Math.max(0, b.r - 0.003) * 0.55; stroke(b.x, b.y + sag, b.x, b.y - sag * 0.4, b.r * 0.88, b.r, 0, b.seed); }
    for (const d of running) { const long = d.r * (0.5 + Math.min(1.7, d.v * 13)); stroke(d.x - (d.lean ?? 0) * long * 0.6, d.y + long, d.x, d.y, d.r * 0.62, d.r, 0, d.seed % 1); }
    return n;
  }
  return { step, write, count: () => [beads.size, running.length, paths.length] };
}

///////////////
// Trees
///////////////

// A bare tree in white on nothing, grown from its foot at the middle of the bottom edge of a square.
function bare(pen, x0, y0, S, seed, { lean = 0, spread = 1, thick = 0.03, droop = 0 } = {}) {
  let n = seed * 31;
  const any = () => scatter((n += 1) * 1.93 + seed);
  pen.strokeStyle = '#FFFFFF';
  pen.lineCap = 'round';
  const limb = (x, y, a, l, t, deep) => {
    if (t < 0.0011 * S || deep > 11) return;
    const bend = (any() - 0.5) * 0.7, mx = x + Math.cos(a + bend * 0.4) * l * 0.5, my = y + Math.sin(a + bend * 0.4) * l * 0.5;
    const b = a + bend, nx = mx + Math.cos(b) * l * 0.5, ny = my + Math.sin(b) * l * 0.5;
    if (nx < x0 + 4 || nx > x0 + S - 4 || ny < y0 + 4) return;
    for (const [q, w] of [[0, t], [0.5, t * 0.86]]) { pen.lineWidth = w; pen.beginPath(); if (q) { pen.moveTo(mx, my); pen.lineTo(nx, ny); } else { pen.moveTo(x, y); pen.lineTo(mx, my); } pen.stroke(); }
    const forks = deep < 2 ? 3 : 2 + (any() > 0.72 ? 1 : 0);
    for (let k = 0; k < forks; k += 1) {
      const to = b + (k - (forks - 1) / 2) * (0.62 + 0.35 * any()) * spread + (any() - 0.5) * 0.3 + droop * Math.cos(b) * 0.12;
      limb(nx, ny, to * 0.94 + -Math.PI / 2 * 0.06, l * (0.68 + 0.22 * any()), t * (k === (forks >> 1) ? 0.74 : 0.56), deep + 1);
    }
    if (deep > 1 && any() > 0.35) limb(mx, my, b + (any() > 0.5 ? 1 : -1) * (0.6 + 0.5 * any()), l * 0.6, t * 0.4, deep + 2);
  };
  limb(x0 + S / 2, y0 + S, -Math.PI / 2 + lean, S * 0.2, S * thick, 0);
}
const wood = (S) => canvasTex(S, S, (pen) => { pen.clearRect(0, 0, S, S); [[1, 0.03, 1, 0.034], [2, -0.06, 1.15, 0.028], [3, 0.1, 0.85, 0.026], [4, -0.02, 1.3, 0.036]].forEach(([seed, lean, spread, thick], k) => bare(pen, (k % 2) * (S / 2), (k >> 1) * (S / 2), S / 2, seed, { lean, spread, thick })); });
const thorn = (S) => canvasTex(S, S, (pen) => { pen.clearRect(0, 0, S, S); bare(pen, 0, 0, S, 7, { lean: -0.24, spread: 1.12, thick: 0.034, droop: 0.6 }); });

///////////////
// The valley
///////////////

const GRAIN = `
float grain(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * u * (u * (u * 6.0 - 15.0) + 10.0); return mix(mix(grain(i), grain(i + vec2(1, 0)), u.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), u.x), u.y); }
float cloudy(vec2 p) { float s = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { s += a * noise(p); p = mat2(0.8, 0.6, -0.6, 0.8) * p * 2.03 + 11.7; a *= 0.5; } return s / 0.97; }
const vec3 MOONWAY = vec3(-0.187, 0.475, 0.86);
`;
// x to the right, y up from the eye's own height's nought, z away from the glass.
const VALLEY = GRAIN + `
uniform sampler2D trees;
varying vec2 vUv;
const vec3 HOUSE = vec3(${f(COTTAGE[0])}, -2.88, ${f(COTTAGE[1])});
float lane(float z) {
  float x = mix(0.9, 12.6, smoothstep(9.0, 26.0, z));
  x = mix(x, 13.2, smoothstep(40.0, 78.0, z));
  x = mix(x, -7.0, smoothstep(78.0, 112.0, z));
  return mix(x, 16.0, smoothstep(112.0, 168.0, z));
}
// Fields: how far from the nearest wall between two of them, and which field.
vec3 field(vec2 p) {
  vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p / vec2(37.0, 29.0) + 0.28 * vec2(noise(p * 0.021), noise(p * 0.021 + 7.0));
  vec2 e = abs(fract(q) - 0.5);
  return vec3(min((0.5 - e.x) * 37.0, (0.5 - e.y) * 29.0), floor(q));
}
float ground(vec2 p) {
  float y = -1.3 - 2.6 * smoothstep(4.0, 38.0, p.y);
  vec2 h = p - HOUSE.xz;
  y += 0.9 * exp(-dot(h, h) / 170.0) - 1.3 * exp(-pow((p.y - 63.0 - 6.0 * sin(p.x * 0.03)) / 9.0, 2.0));
  y += 21.0 * smoothstep(62.0, 205.0, p.y + 26.0 * sin(p.x * 0.019 + 0.9)) + 7.0 * (noise(p * 0.017) - 0.5) * smoothstep(60.0, 120.0, p.y);
  y += 40.0 * smoothstep(205.0, 440.0, p.y + 70.0 * sin(p.x * 0.0075 + 2.0));
  return y + 0.12 * (noise(p * 0.6) - 0.5);
}
float woods(vec2 p) { return smoothstep(0.56, 0.66, noise(p * 0.021 + 4.3)) * smoothstep(85.0, 130.0, p.y) * smoothstep(5.0, 12.0, abs(p.x - lane(p.y))); }
vec3 indoors(vec3 p) { vec3 q = p - HOUSE; float c = cos(${f(COTTAGE[2])}), s = sin(${f(COTTAGE[2])}); return vec3(c * q.x - s * q.z, q.y, s * q.x + c * q.z); }
// How far from the wall round the cottage's garden, a gap left in it before the door.
float garden(vec3 q) { return max(abs(max(abs(q.x - 0.4) - 7.8, abs(q.z + 1.6) - 6.4)), 1.35 - length(q.xz - vec2(-0.4, -8.0))); }
float land(vec2 p) {
  float y = ground(p), way = abs(p.x - lane(p.y));
  y += 5.0 * woods(p) * (0.45 + 0.55 * noise(p * 0.42)) * (0.8 + 0.4 * noise(p * 1.3));
  vec3 q = indoors(vec3(p.x, 0.0, p.y));
  y += 0.85 * smoothstep(0.42, 0.22, garden(q)) * (0.85 + 0.3 * noise(p * 2.1));
  float wall = field(p).x, off = smoothstep(2.6, 3.6, way) * smoothstep(10.0, 13.0, length(p - HOUSE.xz)) * smoothstep(15.0, 20.0, p.y);
  y += (0.65 + 0.4 * noise(p * 0.9)) * smoothstep(0.60, 0.3, wall) * off;
  return y - 0.12 * smoothstep(1.7, 1.0, way);
}
vec3 haze(vec3 d) { float side = max(0.0, dot(normalize(d.xz), normalize(MOONWAY.xz))); return mix(vec3(0.062, 0.105, 0.195), vec3(0.215, 0.295, 0.415), pow(side, 2.5)); }
float slab(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float gable(vec3 q, float half1, float eaves, float ridge, float deep) { float k = (ridge - eaves) / deep; return max(max((q.y - ridge + abs(q.z) * k) / sqrt(1.0 + k * k), abs(q.x) - half1), eaves - 0.12 - q.y); }
// The cottage: x its walls' distance, y its roof's, z the chimneys'.
vec3 house(vec3 q) {
  float walls = min(slab(q - vec3(0.0, 1.0, 0.0), vec3(4.6, 1.7, 2.4)), slab(q - vec3(5.7, 0.6, 0.35), vec3(1.3, 1.3, 1.75)));
  walls = min(walls, max(gable(q, 4.6, 2.7, 4.85, 2.4), 2.6 - q.y));
  walls = min(walls, slab(q - vec3(-0.4, 0.9, -2.75), vec3(0.85, 1.35, 0.5)));
  float roof = gable(q, 4.85, 2.72, 5.05, 2.62);
  vec3 lean = q - vec3(5.75, 0.0, 0.35);
  roof = min(roof, max(max(abs(lean.y - 2.55 + 0.42 * lean.x) - 0.09, abs(lean.x) - 1.45), abs(lean.z) - 1.9));
  vec3 porch = vec3(q.z + 2.85, q.y, q.x + 0.4);
  roof = min(roof, gable(porch, 0.75, 2.12, 2.95, 1.05));
  float stack = min(slab(q - vec3(-4.15, 4.9, 0.0), vec3(0.42, 1.25, 0.36)), slab(q - vec3(4.1, 4.8, 0.0), vec3(0.36, 1.05, 0.32)));
  stack = min(stack, min(slab(q - vec3(-4.15, 6.1, 0.0), vec3(0.5, 0.07, 0.44)), slab(q - vec3(4.1, 5.8, 0.0), vec3(0.44, 0.06, 0.4))));
  for (int k = 0; k < 2; k++) stack = min(stack, max(length(q.xz - vec2(-4.33 + 0.36 * float(k), 0.0)) - 0.12, abs(q.y - 6.35) - 0.22));
  return vec3(walls, roof, stack);
}
// A lit window of a by b about c on the front: how bright, with its bars and its curtains.
float pane(vec2 q, vec2 c, vec2 b) {
  vec2 e = (q - c) / b;
  if (max(abs(e.x), abs(e.y)) > 1.0) return 0.0;
  float bars = smoothstep(0.03, 0.07, abs(e.x)) * smoothstep(0.03, 0.08, abs(e.y - 0.1)) * smoothstep(1.0, 0.93, abs(e.x)) * smoothstep(1.0, 0.92, abs(e.y));
  float drawn = smoothstep(0.55, 0.75, abs(e.x) + 0.05 * sin(e.y * 9.0));
  return bars * mix(1.0 - 0.28 * abs(e.y - 0.3), 0.42 + 0.1 * sin(e.x * 40.0), drawn);
}
float glow(vec3 q) {                                   // what its windows, door and lantern throw on the ground before it
  float s = 0.0;
  for (int k = 0; k < 4; k++) { vec3 to = q - (k == 0 ? vec3(-2.9, 1.5, -2.4) : k == 1 ? vec3(2.3, 1.5, -2.4) : k == 2 ? vec3(-0.4, 1.9, -3.5) : vec3(3.6, 1.4, -2.4)); s += (k == 2 ? 1.5 : 1.0) * smoothstep(0.4, -1.2, to.z) / (1.0 + 0.55 * dot(to, to)); }
  return s;
}
void main() {
  float az = (vUv.x * 2.0 - 1.0) * ${f(AZ)}, el = ${f(MID)} + ${f(KEEN)} * sinh((vUv.y * 2.0 - 1.0) * ${f(WIDE)});
  vec3 d = vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el)), o = vec3(0.0, ${f(EYE)}, 0.0);
  vec3 air = haze(d), seen = air;
  float far = 0.0, t = 3.0;
  // The mountains first, two lines of them, the farther the paler.
  for (float k = 0.0; k < 2.0; k++) {
    float line = mix(0.158, 0.118, k) + mix(0.075, 0.055, k) * (cloudy(vec2(az * mix(2.3, 3.4, k) + 3.0 + 9.0 * k, 2.0 + k)) - 0.5) + 0.006 * noise(vec2(az * 60.0, k));
    float in1 = smoothstep(0.0012, -0.0012, el - line), steep = cloudy(vec2(az * 26.0 + (line - el) * 30.0, (line - el) * 24.0 + k));
    seen = mix(seen, mix(air * mix(0.80, 0.62, k) + vec3(0.02, 0.03, 0.045) * (steep - 0.5), air, smoothstep(0.02, 0.11, line - el) * 0.55), k < 0.5 ? smoothstep(0.022, 0.014, el - line) : in1);   // the farthest one's colour runs on over its edge, so none of the sky's shows round it
    far = max(far, in1 * 1800.0);
  }
  // Out over the ground until it is met, and then back and forth across it, closer each time.
  bool hit = false;
  float over1 = t, under1 = t;
  if (el < 0.2) for (int k = 0; k < 200; k++) {
    vec3 p = o + d * t;
    float over = p.y - land(p.xz);
    if (hit) {
      if (over < 0.0) under1 = t; else over1 = t;
      t = 0.5 * (over1 + under1);
      if (under1 - over1 < 0.0002 * t) break;
    } else if (over < 0.0) {
      hit = true;
      under1 = t;
      t = 0.5 * (over1 + under1);
    } else {
      over1 = t;
      t += max(0.03 + t * 0.0022, over * 0.42);
      if (t > 640.0) break;
    }
  }
  t = hit ? under1 : 1e4;
  // The cottage, traced for itself where the look passes near it.
  vec3 q0 = indoors(o), qd = indoors(o + d) - q0;
  float along = dot(vec3(0.5, 2.8, 0.0) - q0, qd), miss = length(q0 + qd * along - vec3(0.5, 2.8, 0.0));
  bool home = false;
  float s = along - 8.0;
  if (miss < 7.6 && d.z > 0.0) for (int k = 0; k < 90; k++) { vec3 w = house(q0 + qd * s); float r = min(w.x, min(w.y, w.z)); if (r < 0.004) { home = s < t; break; } s += r * 0.85; if (s > along + 8.0) break; }
  vec3 warm = vec3(1.0, 0.50, 0.17);
  if (home) {
    vec3 q = q0 + qd * s, w = house(q);
    vec3 n = vec3(0.0);
    for (int k = 0; k < 4; k++) { vec3 e = k == 0 ? vec3(1.0, -1.0, -1.0) : k == 1 ? vec3(-1.0, -1.0, 1.0) : k == 2 ? vec3(-1.0, 1.0, -1.0) : vec3(1.0); vec3 h = house(q + e * 0.008); n += e * min(h.x, min(h.y, h.z)); }
    n = normalize(n);
    vec3 moon = indoors(MOONWAY + HOUSE), body;
    float wet = 0.0;
    if (w.y <= min(w.x, w.z)) {                        // slates, in courses, moss at their feet
      float row = q.y * 5.2, k = floor(row), x = q.x * 3.1 + 0.5 * mod(k, 2.0) + 0.2 * grain(vec2(k, 3.0));
      body = vec3(0.075, 0.085, 0.10) * (0.65 + 0.7 * grain(vec2(floor(x), k))) * (0.55 + 0.45 * smoothstep(0.0, 0.3, fract(row))) * (0.7 + 0.3 * smoothstep(0.0, 0.1, abs(fract(x) - 0.5)));
      body = mix(body, vec3(0.05, 0.07, 0.03), 0.6 * smoothstep(0.5, 0.75, noise(q.xy * 1.7)));
      wet = 0.9;
    } else {                                           // old limewash over rubble, green at the foot, streaked under the eaves
      vec2 c = abs(n.z) > 0.5 ? q.xy : q.zy;
      body = vec3(0.62, 0.61, 0.57) * (0.62 + 0.38 * noise(c * vec2(4.0, 7.0)) + 0.18 * (noise(c * 17.0) - 0.5));
      body *= mix(vec3(0.42, 0.47, 0.36), vec3(1.0), smoothstep(0.0, 1.1, q.y + 0.5 * noise(c * 2.0))) * (0.72 + 0.28 * noise(vec2(c.x * 7.0, c.y * 0.6)));
      if (w.z < w.x) body *= vec3(0.62, 0.52, 0.45);
    }
    float shut = smoothstep(3.0, 2.45, q.y) * step(-3.4, q.z) * 0.0 + smoothstep(0.0, 0.5, 2.72 - q.y + 0.25) ;
    seen = body * (vec3(0.150, 0.215, 0.340) * (0.75 + 0.25 * n.y) * (0.55 + 0.45 * shut) + vec3(0.42, 0.55, 0.80) * max(dot(n, normalize(moon)), 0.0) + warm * 0.10 * smoothstep(4.0, 0.0, q.y) * smoothstep(0.2, -0.6, n.z));
    seen += wet * vec3(0.30, 0.40, 0.56) * pow(max(0.0, 1.0 + dot(n, qd)), 3.0) * 0.55;
    if (n.z < -0.5 && w.x <= min(w.y, w.z)) {
      float lit = pane(q.xy, vec2(-2.9, 1.45), vec2(0.62, 0.55)) + pane(q.xy, vec2(2.3, 1.45), vec2(0.66, 0.55)) + 0.75 * pane(q.xy, vec2(5.75, 1.2), vec2(0.34, 0.32));
      float door = step(abs(q.x + 0.4), 0.43) * step(q.y, 1.9);
      seen = mix(seen, vec3(0.05, 0.022, 0.014), door);
      lit += 0.9 * pane(q.xy, vec2(-0.4, 1.5), vec2(0.2, 0.24)) * door;
      seen += warm * lit * 1.75 + vec3(0.7, 0.36, 0.1) * lit * lit * 0.9;
      seen += warm * 0.16 * (exp(-3.0 * length((q.xy - vec2(-2.9, 1.45)) * vec2(0.8, 1.0))) + exp(-3.0 * length((q.xy - vec2(2.3, 1.45)) * vec2(0.8, 1.0))) + 2.0 * exp(-3.4 * length(q.xy - vec2(0.62, 1.95))));
      seen += vec3(2.0, 1.25, 0.55) * smoothstep(0.1, 0.05, length(q.xy - vec2(0.62, 1.95)));
    }
    if (n.x < -0.5) seen += warm * 1.5 * pane(vec2(q.z, q.y), vec2(0.0, 3.35), vec2(0.36, 0.42));
    t = s;
  } else if (hit) {
    vec3 p = o + d * t;
    float e = 0.02 + t * 0.0016;
    vec3 y = vec3(0.0);
    for (int k = 0; k < 3; k++) { float h = land(p.xz + (k == 1 ? vec2(e, 0.0) : k == 2 ? vec2(0.0, e) : vec2(0.0))); y += k == 0 ? vec3(h, 0.0, 0.0) : k == 1 ? vec3(0.0, h, 0.0) : vec3(0.0, 0.0, h); }
    vec3 n = normalize(vec3(y.x - y.y, e, y.x - y.z));
    vec3 plot = field(p.xz);
    float kind = grain(plot.yz + 3.0), fine = exp(-t * 0.02), way = abs(p.x - lane(p.z)), track = smoothstep(1.75, 1.25, way + 0.35 * (noise(p.xz * 1.3) - 0.5));
    vec3 body = kind < 0.35 ? vec3(0.070, 0.088, 0.054) : kind < 0.7 ? vec3(0.105, 0.110, 0.066) : vec3(0.130, 0.112, 0.076);
    if (kind > 0.8) body *= 0.8 + 0.3 * sin(dot(p.xz, vec2(0.94, 0.34)) * 4.2) * exp(-t * 0.012);     // plough
    body *= 0.50 + 0.55 * noise(p.xz * 0.35) + 0.35 * noise(p.xz * 1.1) + fine * 0.7 * (noise(p.xz * vec2(9.0, 3.0)) - 0.5) + fine * 0.5 * (noise(p.xz * 27.0) - 0.5);
    float wall = smoothstep(0.8, 0.45, plot.x) * smoothstep(15.0, 20.0, p.z) * smoothstep(2.4, 3.2, way);
    float stones = noise(vec2((p.x + p.z) * 1.9 + 0.6 * floor(p.y * 5.5), p.y * 5.5)), joints = noise(vec2((p.x - p.z) * 5.3, p.y * 13.0));   // courses laid along the wall and up it
    body = mix(body, vec3(0.088, 0.098, 0.098) * (0.35 + 0.9 * stones) * (0.7 + 0.5 * joints), wall);
    vec3 home1 = indoors(p);
    body = mix(body, vec3(0.120, 0.126, 0.124) * (0.35 + 0.9 * stones) * (0.7 + 0.5 * joints), smoothstep(0.50, 0.30, garden(home1)));
    body = mix(body, vec3(0.160, 0.155, 0.145) * (0.6 + 0.6 * noise(p.xz * 3.3)), smoothstep(0.62, 0.45, abs(home1.x + 0.4 + 0.2 * sin(home1.z))) * step(-8.6, home1.z) * step(home1.z, -3.0));
    body = mix(body, vec3(0.030, 0.042, 0.040) * (0.5 + noise(p.xz * 1.1)), woods(p.xz));
    body = mix(body, vec3(0.115, 0.098, 0.082) * (0.7 + 0.5 * noise(p.xz * 2.4)), track);
    // Water lies in the ruts and has the sky in it.
    float rut = smoothstep(0.34, 0.12, abs(way - 0.72)), pool = track * smoothstep(0.55, 0.66, noise(p.xz * vec2(1.9, 1.1) + 5.0) * 0.75 + 0.25 * noise(p.xz * 5.3) + 0.10 * rut) * mix(0.45, 0.85, smoothstep(9.0, 24.0, t));
    float beck = 0.7 * smoothstep(0.8, 0.4, abs(p.z - 63.0 - 6.0 * sin(p.x * 0.03) - 1.4 * sin(p.x * 0.31)));
    pool = max(pool, beck);
    n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pool));
    seen = body * (vec3(0.120, 0.190, 0.340) * (0.6 + 0.4 * n.y) + vec3(0.40, 0.56, 0.90) * max(dot(n, MOONWAY), 0.0));
    vec3 back = reflect(d, n);
    seen += vec3(0.32, 0.41, 0.56) * pow(max(dot(back, MOONWAY), 0.0), 9.0) * (0.035 + 0.16 * track);
    seen = mix(seen, haze(back) * (0.46 + 0.9 * pow(max(dot(back, MOONWAY), 0.0), 7.0)), pool * (0.45 + 0.5 * pow(1.0 - max(dot(-d, n), 0.0), 3.0)));
    vec3 q = indoors(p);
    float g = glow(q);
    g *= clamp(dot(n, normalize(HOUSE + vec3(0.0, 2.6, 0.0) - p)) * 1.9 + 0.12, 0.0, 1.0);
    seen += warm * g * (body * 5.5 + 0.10 * pool + 0.03);
    if (woods(p.xz) < 0.1) seen *= 1.0 - 0.45 * exp(-max(0.0, max(abs(q.x - 0.5) - 5.0, abs(q.z) - 2.4)) * 1.6);
  }
  if (t < 9e3) {
    vec3 p = o + d * t;
    float thick = 1.0 - exp(-t * 0.0028 - 0.5 * smoothstep(-1.0, -4.2, p.y) * smoothstep(38.0, 110.0, t));
    seen = mix(seen, air * 0.92, thick * (home ? 0.7 : 1.0));
  }
  // Bare trees, from the farthest to the nearest. A crown keeps one distance all over, what shows between its twigs too, so it slides as one thing.
  float reach = min(t, 1e4);
  float nearer = 0.0;
  for (int k = 0; k < 17; k++) {
    vec4 w = k == 0 ? vec4(-62., 150., 13., 1.) : k == 1 ? vec4(31., 140., 12., 2.) : k == 2 ? vec4(52., 128., 14., 3.) : k == 3 ? vec4(-34., 118., 12., 0.) : k == 4 ? vec4(14., 104., 11., 1.) : k == 5 ? vec4(-48., 92., 13., 2.) : k == 6 ? vec4(38., 86., 12., 0.) : k == 7 ? vec4(1.5, 80., 10., 3.) : k == 8 ? vec4(-27., 70., 13., 3.) : k == 9 ? vec4(22., 66., 11., 1.) : k == 10 ? vec4(-8.4, 42., 14., 0.) : k == 11 ? vec4(6.0, 43., 11.5, 2.) : k == 12 ? vec4(47., 50., 13., 1.) : k == 13 ? vec4(-46., 44., 13., 3.) : k == 14 ? vec4(17.5, 39., 10., 2.) : k == 15 ? vec4(-27., 30., 11., 1.) : vec4(26., 27., 12., 0.);
    if (d.z < 0.05) break;
    float at = w.y / d.z;
    if (at > reach) continue;
    vec2 p = o.xy + d.xy * at, uv = vec2((p.x - w.x) / w.z + 0.5, (p.y - ground(w.xy) + 0.3) / w.z);
    if (uv.x < 0.005 || uv.x > 0.995 || uv.y < 0.005 || uv.y > 0.995) continue;
    if (mod(float(k), 2.0) > 0.5) uv.x = 1.0 - uv.x;
    float lod = log2(max(1.0, at * 0.00065 / w.z * ${f(384)}));
    float bark = textureLod(trees, (uv + vec2(mod(w.w, 2.0), floor(w.w * 0.5))) * 0.5, lod).a;
    vec3 ink = vec3(0.020, 0.028, 0.040) + vec3(0.25, 0.12, 0.035) * 0.22 * glow(indoors(vec3(p.x, p.y, w.y)) * vec3(0.7, 0.5, 0.7));
    seen = mix(seen, mix(ink, air, 1.0 - exp(-at * 0.0030)), bark);
    float mass = t < 9e3 ? smoothstep(0.05, 0.42, textureLod(trees, (uv + vec2(mod(w.w, 2.0), floor(w.w * 0.5))) * 0.5, 4.5).a) : step(0.5, bark);
    nearer = max(nearer, mix(t < 9e3 ? 1.0 / t : 0.0, 1.0 / at, mass));
  }
  // A few sheep, in the lee of the wall.
  for (int k = 0; k < 6; k++) {
    vec2 w = k == 0 ? vec2(16.4, 27.0) : k == 1 ? vec2(18.3, 28.6) : k == 2 ? vec2(19.8, 26.4) : k == 3 ? vec2(20.5, 34.0) : k == 4 ? vec2(-19.0, 24.0) : vec2(-21.2, 25.4);
    float turn = float(k) * 1.9, y = ground(w);
    for (int j = 0; j < 2; j++) {
      vec3 size = j == 0 ? vec3(0.62, 0.36, 0.32) : vec3(0.20, 0.13, 0.12), c = vec3(w.x, y + (j == 0 ? 0.66 : 0.62), w.y) + (j == 0 ? vec3(0.0) : vec3(0.72 * cos(turn), -0.12, -0.25 * abs(sin(turn))));
      vec3 oc = (o - c) / size, dd = d / size;
      float b = dot(oc, dd), a = dot(dd, dd), h = b * b - a * (dot(oc, oc) - 1.0);
      if (h < 0.0) continue;
      float at = (-b - sqrt(h)) / a;
      if (at > t) continue;
      vec3 n = normalize((oc + dd * at) / size);
      seen = (j == 0 ? vec3(0.33, 0.34, 0.33) * (0.7 + 0.5 * noise((o + d * at).xy * 9.0)) : vec3(0.05)) * (vec3(0.13, 0.20, 0.34) * (0.6 + 0.4 * n.y) + vec3(0.40, 0.56, 0.90) * max(dot(n, MOONWAY), 0.0));
      t = at;
    }
  }
  float seenAt = nearer > 0.0 ? 1.0 / nearer : 1e6;
  if (t < 9e3) far = min(seenAt, t);
  far = min(far > 0.0 ? far : 1e6, seenAt);
  seen += (grain(gl_FragCoord.xy) - 0.5) * 0.006 * sqrt(max(seen, 0.0));
  gl_FragColor = vec4(sqrt(max(seen, 0.0) / 3.0), far > 5e3 ? 0.0 : 1.0 / (1.0 + far / 20.0));
}`;

// What stands near, eight metres and a half out: a dry stone wall with its gate, long grass, a leaning thorn.
const NEAR = [8.5, 26, 13, -3.6];                      // how far, how wide, how high, its lower edge
const HEDGE = GRAIN + `
uniform sampler2D tree;
varying vec2 vUv;
vec3 stones(vec2 p) {                                  // how far in from its joint, whose, and which way it leans
  vec2 c = floor(p), u = fract(p);
  float a = 9.0, b = 9.0, who = 0.0, up = 0.0;
  for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 g = vec2(float(i), float(j)), to = g + 0.5 + 0.62 * (vec2(grain(c + g), grain(c + g + 31.0)) - 0.5) - u; float l = max(abs(to.x) * 0.95, abs(to.y)) * 0.65 + 0.35 * length(to); if (l < a) { b = a; a = l; who = grain(c + g + 5.0); up = -to.y; } else b = min(b, l); }
  return vec3(b - a, who, up);
}
float bar(vec2 p, vec2 a, vec2 b, float r) { vec2 q = p - a, c = b - a; return length(q - c * clamp(dot(q, c) / dot(c, c), 0.0, 1.0)) - r; }
void main() {
  vec2 p = vec2((vUv.x - 0.5) * ${f(NEAR[1])}, vUv.y * ${f(NEAR[2])} + ${f(NEAR[3])});
  vec3 seen = vec3(0.02, 0.03, 0.045);
  float solid = 0.0, foot = -1.52 + 0.1 * noise(vec2(p.x * 0.4, 1.0));
  vec2 q = (p - vec2(4.9, foot - 0.25)) / 7.4 + vec2(0.5, 0.0);
  if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { float w = texture2D(tree, q).a, side = texture2D(tree, q + vec2(0.004, -0.002)).a; solid = w; seen = mix(vec3(0.016, 0.021, 0.027), vec3(0.10, 0.135, 0.19), clamp((w - side) * 0.7, 0.0, 1.0)) * (0.75 + 0.5 * noise(p * 14.0)); }
  float gap = abs(p.x - 0.9), top = foot + 1.22 + 0.10 * (noise(vec2(p.x * 0.8, 4.0)) - 0.5) - 0.32 * smoothstep(0.5, 1.0, noise(vec2(p.x * 0.33, 9.0)));
  // The wall: courses of rough stone, and on edge along its top the coping.
  float crest = top + 0.24 * (0.72 + 0.4 * grain(vec2(floor(p.x * 6.4 + 0.25 * noise(p * 5.0)), 2.0)));
  if (gap > 1.72 && p.y < crest) {
    bool cope = p.y > top;
    vec3 s = cope ? stones(vec2(p.x * 6.4 + 0.25 * noise(p * 5.0), 0.5)) : stones(p * vec2(2.7, 5.6) + 0.25 * noise(p * 3.0));
    float round1 = smoothstep(0.03, 0.34, s.x);
    vec3 rock = mix(vec3(0.050, 0.060, 0.070), vec3(0.105, 0.112, 0.112), s.y) * (0.6 + 0.8 * noise(p * 22.0)) * (0.8 + 0.4 * noise(p * 61.0));
    rock = mix(rock, vec3(0.045, 0.062, 0.028), 0.75 * smoothstep(0.52, 0.72, noise(p * 2.6 + 3.0)) * smoothstep(-0.2, 0.3, s.z));
    float light = 0.22 + 1.25 * smoothstep(-0.25, 0.42, cope ? (p.y - top) / 0.24 - 0.15 : s.z + 0.12) + (cope ? 0.5 : 0.0);
    float damp = pow(noise(p * vec2(30.0, 44.0)), 5.0) * smoothstep(0.0, 0.3, s.z);
    vec3 wall = rock * light * round1 * vec3(0.78, 0.98, 1.30) + vec3(0.14, 0.19, 0.27) * damp * round1;
    solid = 1.0;
    seen = wall * (0.5 + 0.5 * smoothstep(foot - 0.2, foot + 0.7, p.y));
  }
  // The gate, not quite shut, its posts, a chain.
  float wood = 9.0;
  for (int k = 0; k < 5; k++) { float y = foot + 0.18 + 0.245 * float(k) + 0.02 * float(k); wood = min(wood, bar(p, vec2(-0.55, y), vec2(2.28, y - 0.10), 0.036)); }
  wood = min(wood, bar(p, vec2(-0.5, foot + 0.2), vec2(2.22, foot + 1.12), 0.032));
  for (int k = 0; k < 2; k++) wood = min(wood, bar(p, vec2(k == 0 ? -0.55 : 2.28, foot + 0.1), vec2(k == 0 ? -0.55 : 2.28, foot + 1.26), 0.045));
  float posts = min(bar(p, vec2(-0.82, foot - 0.3), vec2(-0.80, foot + 1.5), 0.095), bar(p, vec2(2.60, foot - 0.3), vec2(2.63, foot + 1.46), 0.10));
  wood = min(wood, posts);
  float in1 = smoothstep(0.008, -0.008, wood);
  seen = mix(seen, vec3(0.034, 0.042, 0.052) * (0.55 + 0.7 * noise(p * vec2(4.0, 38.0))) * (0.8 + 2.4 * smoothstep(-0.022, -0.004, wood) * smoothstep(0.0, 0.03, noise(p * 3.0) - 0.3)), in1);
  solid = max(solid, in1);
  // Grass along its foot, blade by blade, and the bank it stands on.
  for (float k = 0.0; k < 3.0; k++) {
    float x = p.x * (15.0 + 5.0 * k) + 0.9 * (p.y - foot) * (noise(vec2(p.x * 2.0, k)) - 0.3) * 10.0 + k * 7.7, c = floor(x), tall = (0.10 + 0.42 * pow(grain(vec2(c, k)), 2.0)) * (0.35 + 0.65 * smoothstep(1.0, 2.2, gap));
    float up = (p.y - foot + 0.10 + 0.05 * k) / tall, blade = smoothstep(0.46, 0.30, abs(fract(x) - 0.5) + 0.42 * clamp(up, 0.0, 1.0)) * step(up, 1.0);
    if (up < 0.0) blade = 1.0;
    seen = mix(seen, mix(vec3(0.018, 0.028, 0.022), vec3(0.075, 0.105, 0.085), clamp(up, 0.0, 1.0) * grain(vec2(c, k + 4.0))), blade);
    solid = max(solid, blade);
  }
  solid *= smoothstep(foot - 0.95, foot - 0.30, p.y + 0.3 * noise(p * vec2(1.6, 3.0)));
  gl_FragColor = vec4(sqrt(max(seen, 0.0) / 3.0), solid);
}`;

///////////////
// The glass
///////////////

const PASS = 'varying vec2 vUv; uniform vec4 part; void main() { vUv = part.xy + uv * part.zw; gl_Position = vec4(vUv * 2.0 - 1.0, 0.0, 1.0); }';
// One stroke of water (a path is a film that soon lies flat, a drop stands): high in its middle, and below nothing a little way out from its edge, so that where two meet the higher stands.
const DROPS = {
  vertexShader: 'attribute vec4 from; attribute vec4 how; uniform vec4 frame; varying vec2 vAt; varying vec4 vFrom; varying vec4 vHow; void main() { float r = max(how.x, how.y) * 1.5 + 0.0012; vec2 lo = min(from.xy, from.zw) - r, hi = max(from.xy, from.zw) + r; vAt = mix(lo, hi, position.xy); vFrom = from; vHow = how; gl_Position = vec4((vAt - frame.xy) / frame.zw * 2.0 - 1.0, 0.0, 1.0); }',
  fragmentShader: `varying vec2 vAt; varying vec4 vFrom; varying vec4 vHow;
void main() {
  vec2 q = vAt - vFrom.xy, c = vFrom.zw - vFrom.xy;
  float k = clamp(dot(q, c) / max(dot(c, c), 1e-9), 0.0, 1.0), r = mix(vHow.x, vHow.y, k);
  vec2 off = q - c * k;
  float d = length(off);
  if (vHow.w >= 0.0) { float a = atan(off.y, off.x); r *= 1.0 + 0.085 * sin(2.0 * a + vHow.w * 41.0) + 0.06 * sin(3.0 * a + vHow.w * 97.0); }
  float e = d / max(r, 1e-5), h = r * (1.0 - e * e);
  if (vHow.w < 0.0) { float w = vHow.z; gl_FragColor = vec4(0.003 + max(-0.003, h * 0.17 * w * w - 0.0004 * (1.0 - w)), w * smoothstep(1.45, 0.75, e), 0.0, 1.0); }
  else gl_FragColor = vec4(0.003 + max(-0.003, h * 0.8), 0.0, 0.0, 1.0);
}`,
};

const PANES = (PANE, lamps) => GRAIN + `
uniform sampler2D valley; uniform sampler2D close; uniform sampler2D water; uniform float ready; uniform float time; uniform float flash; uniform vec4 frame; uniform vec2 grid;
uniform vec3 lampA; uniform vec3 lampB; uniform vec3 lampC;
varying vec3 vAt; varying vec3 vEye;
vec2 place(vec3 q) { float el = atan(q.y, length(q.xz)); return vec2(atan(q.x, q.z) / ${f(2 * AZ)} + 0.5, 0.5 + 0.5 * asinh((el - ${f(MID)}) / ${f(KEEN)}) / ${f(WIDE)}); }
vec3 sky(vec3 d) {
  float up = max(d.y, 0.0), side = max(0.0, dot(normalize(d.xz + 1e-5), normalize(MOONWAY.xz)));
  vec3 low = mix(vec3(0.062, 0.105, 0.195), vec3(0.215, 0.295, 0.415), pow(side, 2.5)), high = vec3(0.009, 0.020, 0.058);
  vec3 c = mix(low, high, smoothstep(0.0, 0.62, up) * 0.75 + 0.25 * smoothstep(0.0, 0.2, up));
  float moon = max(dot(d, normalize(MOONWAY)), 0.0);
  vec2 q = d.xz / (up + 0.22);
  // Cloud going over, torn, two depths of it, silver where the moon is behind.
  float a = cloudy(q * vec2(0.85, 1.25) + vec2(time * 0.018, -time * 0.006)), b = cloudy(q * vec2(1.9, 2.7) + vec2(time * 0.034, 3.0 + a * 1.4));
  float body = smoothstep(0.34, 0.72, a * 0.62 + b * 0.42);
  vec3 lit = mix(vec3(0.050, 0.075, 0.125), vec3(0.20, 0.265, 0.37), smoothstep(0.30, 0.75, b) * (0.4 + 0.6 * exp(-up * 2.2)));
  lit += vec3(0.62, 0.74, 0.94) * pow(moon, 26.0) * (0.35 + 1.1 * smoothstep(0.72, 0.30, a)) + vec3(0.16, 0.21, 0.30) * pow(moon, 5.0) * (1.0 - 0.6 * body);
  c = mix(c, lit, body * (0.55 + 0.4 * smoothstep(0.02, 0.3, up)));
  return c + vec3(0.75, 0.85, 1.0) * smoothstep(0.9990, 0.9996, moon) * (1.0 - body) * 2.0 + vec3(0.30, 0.38, 0.52) * pow(moon, 60.0) * (1.0 - 0.7 * body);
}
// Everything beyond the glass along a look that leaves it at p, leaning by slope (across, up, for each metre out).
vec3 outdoors(vec2 p, vec2 slope) {
  vec3 o = vec3(p.x, p.y - ${f(EYE)}, 0.0), d = normalize(vec3(slope, 1.0));
  float t = d.y < -0.02 ? min(60.0, -6.6 / d.y) : 60.0;
  for (int k = 0; k < 3; k++) { float a = textureLod(valley, place(o + d * t), 1.0).a; t = mix(400.0, clamp(20.0 / max(a, 1e-3) - 20.0, 3.0, 400.0), ready); }
  vec4 far = texture2D(valley, place(o + d * t));
  float away = 20.0 / max(far.a, 1e-3) - 20.0, solid = smoothstep(0.0055, 0.0100, far.a) * ready;
  vec3 land = far.rgb * far.rgb * 3.0;
  // The lamps in the cottage are of fire.
  land *= mix(1.0, 0.86 + 0.28 * noise(vec2(time * 3.1, p.x * 0.3)), smoothstep(0.25, 0.8, land.r - land.b * 1.6));
  vec3 seen = mix(sky(d), land, solid);
  // Weather between: curtains of rain crossing the valley, and mist lying along its floor and moving.
  float az = atan(d.x, d.z), curtain = noise(vec2(az * 4.5 - time * 0.05 + d.y * 1.1, time * 0.021)) * noise(vec2(az * 11.0 - time * 0.09 + d.y * 3.0, 5.0 + time * 0.03));
  vec3 air = mix(vec3(0.062, 0.105, 0.195), vec3(0.215, 0.295, 0.415), pow(max(0.0, dot(normalize(d.xz), normalize(MOONWAY.xz))), 2.5));
  seen = mix(seen, air, 0.85 * smoothstep(0.16, 0.62, curtain) * smoothstep(35.0, 210.0, solid > 0.5 ? away : 400.0) * smoothstep(0.55, 0.05, d.y));
  float level = p.y + d.y * away, lying = smoothstep(1.5, -4.5, level) * smoothstep(26.0, 60.0, away) * smoothstep(260.0, 90.0, away) * solid;
  seen = mix(seen, air * 0.95, 0.72 * lying * smoothstep(0.36, 0.74, noise(vec2((p.x + d.x * away) * 0.045 - time * 0.035, away * 0.07)) * 0.6 + 0.4 * noise(vec2((p.x + d.x * away) * 0.14 - time * 0.07, level * 0.6))));
  // Smoke from the kitchen chimney, leaning off down the wind.
  vec2 s = p + slope * 34.4 - vec2(-3.7, 3.62);
  if (s.y > -0.2 && s.y < 9.0) {
    float drift = 0.10 * s.y * s.y + 0.5 * s.y + 0.55 * (noise(vec2(s.y * 0.7 - time * 0.7, 2.0)) - 0.5) * (0.3 + s.y), wide = 0.22 + 0.24 * s.y;
    float body = exp(-pow((s.x - drift) / wide, 2.0)) * smoothstep(9.0, 2.0, s.y) * smoothstep(-0.2, 0.15, s.y) * (0.35 + 1.0 * noise(vec2(s.x * 1.1 - drift, s.y * 1.0 - time * 0.9)));
    seen = mix(seen, vec3(0.27, 0.32, 0.40), clamp(body * 0.62, 0.0, 0.7));
  }
  // The wall and the thorn, its boughs stirring.
  vec2 b = p + slope * ${f(NEAR[0])};
  b.x += 0.045 * smoothstep(0.0, 5.5, b.y) * (sin(time * 1.3 + b.y * 0.9) + 0.6 * sin(time * 2.9 + b.x * 1.7)) * (0.5 + noise(vec2(time * 0.3, 1.0)));
  vec2 at = vec2(b.x / ${f(NEAR[1])} + 0.5, (b.y - (${f(NEAR[3])})) / ${f(NEAR[2])});
  vec4 wall = texture2D(close, at) * step(at.y, 0.995) * step(0.0, at.y) * ready;
  seen = mix(seen, wall.rgb * wall.rgb * 3.0, wall.a);
  // Rain falling between, at three depths, aslant with the gusts.
  float gust = 0.16 + 0.10 * noise(vec2(time * 0.21, 8.0));
  for (float k = 0.0; k < 3.0; k++) {
    vec2 r = p + slope * (1.6 + 2.6 * k);
    r = vec2((r.x + r.y * gust) * (38.0 - 9.0 * k), r.y);
    float line = floor(r.x), who = grain(vec2(line, k + 2.0)), y = r.y * (3.3 + 0.7 * k) + time * (21.0 - 3.0 * k) + who * 17.0, fade = fwidth(r.x);
    float drop = step(0.86, grain(vec2(line, floor(y) + 7.0 * k))) * smoothstep(0.0, 0.7, fract(y)) * smoothstep(1.0, 0.85, fract(y));
    seen += vec3(0.023, 0.030, 0.043) * drop * smoothstep(0.30, 0.0, abs(fract(r.x) - 0.5)) * smoothstep(0.9, 0.25, fade) * (1.0 + 4.0 * flash);
  }
  return seen * (1.0 + flash * vec3(2.6, 3.0, 3.8));
}
// The fine beads no drop has wiped away yet, each whole within its own cell: how much of the pixel it covers, and its slope.
vec3 mizzle(vec2 p, float wiped, float px) {
  vec3 got = vec3(0.0);
  for (int k = 0; k < 2; k++) {
    float size = k == 0 ? 0.0068 : 0.0037;
    vec2 g = mat2(0.8, 0.6, -0.6, 0.8) * p / size + float(k) * 17.3, c = floor(g);
    float who = grain(c + 4.0), thick = noise(p * 21.0 + 3.0 * float(k)) * 0.65 + 0.35 * noise(p * 6.0 + 8.0);
    if (who > smoothstep(0.42, 0.9, thick) * 0.6 || wiped > 0.05 + 0.5 * grain(c + 9.0)) continue;
    vec2 to = fract(g) - 0.5 - (vec2(grain(c + 1.0), grain(c + 2.0)) - 0.5) * 0.4;
    float r = 0.10 + 0.19 * grain(c + 3.0), e = dot(to, to) / (r * r);
    if (e < 1.0) got = vec3(clamp((1.0 - sqrt(e)) * r * size / px * 1.3, 0.0, 1.0) * smoothstep(px * 0.8, px * 2.2, r * size), transpose(mat2(0.8, 0.6, -0.6, 0.8)) * (-2.0 * to / r) * 0.8);
  }
  return got;
}
void main() {
  vec2 p = vAt.xy;
  vec3 way = normalize(vAt - vEye);
  float px = max(length(dFdx(p)), length(dFdy(p)));
  vec2 pane = floor(vec2(p.x / ${f(LEAD[0])}, (p.y - ${f(PANE.y0)}) / ${f(LEAD[1])}));
  vec2 inPane = vec2(p.x - (pane.x + 0.5) * ${f(LEAD[0])}, p.y - ${f(PANE.y0)} - (pane.y + 0.5) * ${f(LEAD[1])});
  // Each pane cut from another part of another sheet: its own lean, its own slow ripple, here and there a ream or a seed in it.
  float who = grain(pane + 2.0);
  vec2 sheet = p * mix(7.0, 17.0, grain(pane + 3.0)) + pane * 13.7, tug = vec2(noise(sheet), noise(sheet + 41.0)) - 0.5;
  vec2 lean = (vec2(grain(pane + 1.0), grain(pane + 5.0)) - 0.5) * 0.018 + tug * mix(0.007, 0.024, who * who);
  float ream = noise(vec2(dot(p, vec2(0.96, 0.28)) * 46.0, dot(p, vec2(-0.28, 0.96)) * 3.0 + pane.x * 5.0));
  lean.x += (ream - 0.5) * 0.011 * step(0.62, grain(pane + 6.0));
  if (who > 0.965) { float r = length(inPane); lean += inPane / max(r, 0.004) * 0.17 * sin(min(r, 0.075) * 84.0) * smoothstep(0.085, 0.03, r); }   // a bull's eye
  // A thin film sliding down all of it.
  lean += (vec2(noise(vec2(p.x * 30.0 + 2.0 * noise(p * 5.0), p.y * 5.0 + time * 0.55)), noise(vec2(p.x * 23.0, p.y * 7.0 + time * 0.7))) - 0.5) * vec2(0.010, 0.006);
  // The drops.
  vec2 uv = (p - frame.xy) / frame.zw;
  vec4 wet = texture2D(water, uv);
  vec2 e = max(grid, vec2(px * 0.6) / frame.zw);
  vec2 slope = vec2(texture2D(water, uv + vec2(e.x, 0.0)).r - texture2D(water, uv - vec2(e.x, 0.0)).r, texture2D(water, uv + vec2(0.0, e.y)).r - texture2D(water, uv - vec2(0.0, e.y)).r) / (2.0 * e * frame.zw);
  float h = wet.r - 0.003, soft = 0.00012 + 0.35 * px, body = smoothstep(-soft, soft, h) * smoothstep(0.009, 0.0022, px), path = wet.g;
  vec3 fine = mizzle(p, max(path * 1.6, body), px);
  float speck = fine.x * (1.0 - body), film = path * smoothstep(0.0024, 0.0012, h);   // where the water is only a path, not a drop
  slope = slope * body + fine.yz * speck;
  float steep = length(slope), drop = max(body * smoothstep(0.10, 0.45, steep + smoothstep(0.0009, 0.0018, h)) * (1.0 - 0.88 * film), speck);
  vec2 look = way.xy / max(-way.z, 0.16);
  // Through a drop the world stands on its head, small and whole; through a path it only swims a little.
  look = mix(look + lean, look * 0.6 + slope * 0.95, drop) + slope * mix(0.34, 0.15, film) * (1.0 - drop);
  vec3 seen = outdoors(p, look);
  // Unwiped glass is dull with wet too fine to see; a path through it is clear, dark down one side and bright down the other.
  seen = mix(seen, vec3(0.120, 0.165, 0.235) * (0.5 + 0.9 * smoothstep(-0.5, 0.6, look.y)) + 0.35 * seen, 0.22 * (1.0 - path) * (1.0 - drop) * smoothstep(0.25, 0.7, noise(p * 5.0) * 0.6 + 0.4 * noise(p * 19.0)));
  seen *= 1.0 + path * (1.0 - drop) * clamp(dot(slope, vec2(-1.1, 0.7)), -0.24, 0.3);
  float rim = smoothstep(0.95, 1.75, steep);
  seen = mix(seen, seen * 1.22 + vec3(0.006, 0.009, 0.013), drop);
  seen *= 1.0 - drop * rim * 0.80;
  vec3 n = normalize(vec3(-(lean * 1.2 + slope * (0.25 + 0.75 * drop)), 1.0));
  // The cloud's bright place in the upper shoulder of each, and the far side it gathers to.
  seen += drop * vec3(0.55, 0.68, 0.88) * (1.0 + 2.0 * flash) * pow(max(0.0, dot(normalize(vec3(-slope, 0.9)), normalize(vec3(-0.42, 0.62, 0.66)))), 42.0) * 0.9;
  seen += drop * vec3(0.20, 0.25, 0.32) * smoothstep(0.55, 1.25, slope.y) * (1.0 - rim) * 0.35;
  // Breath on the inside, low down and in the corners the leads make, wiped once with a sleeve and written in; it runs in its own drops.
  float low = p.y - ${f(PANE.y0)};
  float mist = smoothstep(0.85, 0.02, low + 0.42 * (cloudy(p * 2.7) - 0.4)) * 0.82;
  mist = max(mist, 0.42 * smoothstep(0.115, 0.17, length(inPane + vec2(0.0, 0.018))) * smoothstep(2.3, 0.4, low + 0.6 * noise(p * 4.0)));
  mist *= smoothstep(0.15, 0.36, length((p - vec2(-0.52, ${f(PANE.y0 + 0.72)})) * vec2(0.85, 1.3)) + 0.09 * noise(p * 11.0) + 0.05 * noise(vec2(p.x * 3.0 + p.y * 9.0, p.y * 40.0 - p.x * 14.0)));
  vec2 m = p - vec2(0.72, ${f(PANE.y0 + 0.66)});
  float drawn = min(abs(length(m) - 0.15), min(abs(length(m - vec2(0.045, 0.04)) - 0.058), abs(length(m + vec2(0.065, 0.04)) - 0.04)));
  drawn = min(drawn, abs(length(m - vec2(-0.04, 0.078)) - 0.026));
  float weep = smoothstep(0.0035, 0.0012, abs(m.x + 0.045 + 0.004 * noise(vec2(p.y * 30.0, 1.0)))) * step(m.y, -0.14) * step(-0.36 + 0.05 * sin(time * 0.07), m.y) + smoothstep(0.003, 0.001, abs(m.x - 0.062 - 0.004 * noise(vec2(p.y * 26.0, 7.0)))) * step(m.y, -0.13) * step(-0.27, m.y);
  mist = max(mist, 0.5 * smoothstep(0.31, 0.20, length(m))) * smoothstep(0.0055, 0.0105, drawn + 0.0016 * noise(p * 90.0)) * (1.0 - 0.8 * clamp(weep, 0.0, 1.0));
  mist *= (0.86 + 0.28 * noise(p * 160.0) * smoothstep(0.004, 0.001, px)) * (1.0 - 0.35 * path);
  vec3 dim = vec3(0.075, 0.098, 0.135) * (0.7 + 0.5 * noise(p * 1.2)) + seen * 0.34 + textureLod(valley, place(vec3(p.x, p.y - ${f(EYE)}, 0.0) + vec3(way.xy / max(-way.z, 0.16), 1.0) * 45.0), 5.5).rgb * 0.03;
  seen = mix(seen, dim * (1.0 + 2.0 * flash), mist);
  // Green at heart, a little unevenly; seeds in it.
  seen *= mix(vec3(0.83, 0.95, 0.90), vec3(1.0, 0.995, 0.97), grain(pane + 7.0)) * (0.95 + 0.07 * ream);
  // Dirt where the putty is, thickest in the lower corners; what the leads and the timber stand off the glass shades it.
  vec2 rim2 = vec2(${f(LEAD[0] / 2)}, ${f(LEAD[1] / 2)}) - abs(inPane);
  float bay = abs(fract(p.x / ${f(BAY)} + 0.5) - 0.5) * ${f(BAY)} - 0.0375, rail = min(low - 0.05, min(abs(p.y - ${f(BARS[0])}), abs(p.y - ${f(BARS[1])})) - 0.045);
  float by = min(min(rim2.x, rim2.y) - 0.0052, min(bay, rail)), corner = smoothstep(0.045, 0.0, length(rim2)) * step(inPane.y, 0.0);
  float scurf = noise(p * 70.0) * 0.6 + 0.4 * noise(p * 230.0);
  float dirt = smoothstep(0.004 + 0.018 * corner + 0.007 * smoothstep(0.4, 0.8, noise(p * 9.0)), 0.0, by + 0.007 * (scurf - 0.35)) * (0.55 + 0.3 * corner);
  seen = mix(seen, vec3(0.013, 0.015, 0.012) + seen * 0.10, dirt);
  seen *= 0.6 + 0.4 * smoothstep(0.0, 0.004, by + 0.001);
  // The room's own lamps in it, each pane holding them at its own angle.
  vec3 back = reflect(way, n), here = vAt;
  float fres = 0.045 + 0.955 * pow(1.0 - max(dot(-way, normalize(vec3(-lean, 1.0))), 0.0), 5.0);
  vec3 plain = normalize(vec3(-lean * 1.6, 1.0)), mirror = reflect(way, plain);
  // The room's fire and its wheel of lanterns, small and whole.
  float hold = 0.05 + fres;
  if (mirror.z > 0.02) {
    vec3 fire = ${lamps[0]}, wheel = ${lamps[1]};
    vec2 h = (here + mirror * ((fire.z - here.z) / mirror.z) - fire).xy + vec2(0.0, 0.06), b = abs(h) - vec2(0.13, 0.17);
    seen += lampA * vec3(1.0, 0.62, 0.42) * hold * (0.13 * smoothstep(0.08, -0.12, length(max(b + 0.08, 0.0)) - 0.08) * smoothstep(0.25, 0.75, noise(vec2(h.x * 13.0, h.y * 7.0 - time * 2.6)) + 0.35 - h.y * 2.0) + 0.022 * exp(-dot(h, h) * 7.0));
    h = (here + mirror * ((wheel.z - here.z) / mirror.z) - wheel).xy;
    for (int k = 0; k < 6; k++) { float a = float(k) * 1.0472 + 0.3; vec2 l = (h - vec2(0.62 * cos(a), 0.05 * sin(a))) * vec2(1.6, 1.0); seen += lampB * hold * (0.8 * smoothstep(0.052, 0.018, length(l)) + 0.03 * exp(-dot(l, l) * 60.0)); }
  }
  seen += lampC * pow(max(dot(mirror, normalize(${lamps[2]} - here)), 0.0), 30000.0) * hold * 1.6;
  seen += vec3(0.060, 0.037, 0.020) * fres * (1.0 - 0.7 * dirt) + vec3(0.02, 0.012, 0.006) * fres;
  gl_FragColor = vec4(seen, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// The glass itself, in the hall's own coordinates: PANE { x its middle, half, y0, z }, crown(x) its
// head, "lamps" where the hall's three brightest stand from the glass's middle, in the shader's words.
// Returns the mesh and tick(t), which moves the water on and paints what the glass needs.
export function glazing({ PANE, crown, own, lamps, tints, plain }) {
  const { x: mid, half, y0, z } = PANE, head = (x) => crown(mid + x);
  const outline = new THREE.Shape();
  outline.moveTo(-half, y0);
  outline.lineTo(half, y0);
  for (let k = 0; k <= 24; k += 1) { const x = half - (k / 24) * 2 * half; outline.lineTo(x, head(x)); }
  const frame = [-half - 0.02, y0 - 0.02, 2 * half + 0.04, 3.5];
  const target = (w, h, how) => new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, ...how });
  const drops = target(plain ? 1024 : 2048, plain ? 928 : 1856, { type: THREE.HalfFloatType, generateMipmaps: true });
  const valley = target(plain ? 2048 : 4096, plain ? 512 : 1024, { generateMipmaps: false, anisotropy: 4 });
  const close = target(plain ? 1024 : 2048, plain ? 512 : 1024, { generateMipmaps: false, anisotropy: 4, wrapS: THREE.MirroredRepeatWrapping });
  const most = plain ? 1300 : 3000, room = plain ? 4500 : 9000;
  const box = { value: new THREE.Vector4(...frame) };
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(outline), new THREE.ShaderMaterial({
    uniforms: { valley: { value: valley.texture }, close: { value: close.texture }, water: { value: drops.texture }, ready: { value: 0 }, frame: box, grid: { value: new THREE.Vector2(1 / drops.width, 1 / drops.height) }, lampA: { value: tints[0] }, lampB: { value: tints[1] }, lampC: { value: tints[2] }, ...own },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: PANES(PANE, lamps),
  }));
  mesh.position.set(mid, 0, z);
  mesh.name = 'boot window';
  mesh.frustumCulled = false;                           // until its pictures are painted it is asked for wherever one looks, so they are ready before one is at the glass
  // What paints the pictures: a sheet drawn a part at a time, and the drops, the higher standing where two meet.
  const eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), flat = new THREE.PlaneGeometry(2, 2);
  const sheet = (fragmentShader, uniforms) => { const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({ uniforms: { part: { value: new THREE.Vector4(0, 0, 1, 1) }, ...uniforms }, vertexShader: PASS, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false })); m.frustumCulled = false; const scene = new THREE.Scene(); scene.add(m); return { scene, part: m.material.uniforms.part.value }; };
  const from = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage), how = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage);
  const strokes = new THREE.InstancedBufferGeometry();
  strokes.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 1, 0], 3));
  strokes.setAttribute('from', from);
  strokes.setAttribute('how', how);
  const falling = new THREE.Scene(), many = new THREE.Mesh(strokes, new THREE.ShaderMaterial({ uniforms: { frame: box }, ...DROPS, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, toneMapped: false }));
  many.frustumCulled = false;
  falling.add(many);
  let by = null, looked = false, state = 0, warm = 0, tile = 0, was = 0, rain = null, jobs = null;
  mesh.onBeforeRender = (renderer) => { by = renderer; looked = true; };
  const black = new THREE.Color(0), held = new THREE.Color();
  const paint = (renderer, scene, to, clear) => {
    const before = renderer.getRenderTarget(), xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate, auto = renderer.autoClear, alpha = renderer.getClearAlpha();
    renderer.getClearColor(held);
    renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(to);
    if (clear) { renderer.setClearColor(black, 0); renderer.clear(); }
    renderer.render(scene, eye);
    renderer.setRenderTarget(before);
    renderer.setClearColor(held, alpha);
    renderer.autoClear = auto;
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
  };
  const tick = (t) => {
    const dt = Math.min(0.05, Math.max(0, t - was));
    was = t;
    if (!looked || !by) return;
    looked = false;
    if (state === 0) {                                  // seen for the first time: its programs are made off the page's own thread where they can be
      state = 1;
      const S = plain ? 512 : 768;
      jobs = [[sheet(VALLEY, { trees: { value: wood(S) } }), valley, plain ? 8 : 24], [sheet(HEDGE, { tree: { value: thorn(S) } }), close, 2]];
      rain = rainfall({ half, y0, crown: head, most });
      const before = by.getRenderTarget();
      by.setRenderTarget(drops);                        // as they will be used: a program is made for where it draws
      Promise.all([...jobs.map(([{ scene }]) => scene), falling].map((scene) => by.compileAsync(scene, eye).catch(() => {}))).then(() => { state = 2; });
      by.setRenderTarget(before);
      return;
    }
    // It has been raining a good while already: that is caught up with a little at a time.
    for (let k = 0; k < 18 && warm < 420; k += 1, warm += 1) rain.step(0.05);
    if (state < 2 || warm < 420) return;
    if (jobs.length) {
      const [{ scene, part }, to, parts] = jobs[0];
      part.set(tile / parts, 0, 1 / parts, 1);
      to.texture.generateMipmaps = tile === parts - 1;
      paint(by, scene, to, tile === 0);
      tile += 1;
      if (tile === parts) { tile = 0; jobs.shift(); mesh.frustumCulled = !jobs.length; }
    } else mesh.material.uniforms.ready.value = Math.min(1, mesh.material.uniforms.ready.value + dt * 2.5);
    rain.step(dt);
    strokes.instanceCount = rain.write(from.array, how.array);
    from.needsUpdate = how.needsUpdate = true;
    paint(by, falling, drops, true);
  };
  return { mesh, tick };
}

///////////////
// Its timber and its leads
///////////////

// A length swept along points with a moulded section, [across, out] from one side round to the other;
// "up" is the way out. Its faces are smooth where the section turns gently. uv in metres: round it, and along.
let cut = 0;
export function moulded(points, section, up = [0, 0, 1], { ends = false } = {}) {
  cut += 1;
  const at = points.map((p) => new THREE.Vector3(...p)), out = new THREE.Vector3(...up), position = [], normal = [], uv = [];
  const from = [scatter(cut * 3.7 + 9) * 3, scatter(cut * 5.1 + 4) * 3];
  const frames = at.map((p, i) => { const dir = (at[i + 1] ?? p).clone().sub(at[i - 1] ?? p).normalize(); return { p, side: dir.clone().cross(out).normalize() }; });
  const faces = section.slice(1).map((b, k) => { const a = section[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l, l]; });
  const bend = (k, end) => { const o = faces[end ? k + 1 : k - 1], m = faces[k]; if (!o || o[0] * m[0] + o[1] * m[1] < 0.72) return m; const x = o[0] + m[0], y = o[1] + m[1], l = Math.hypot(x, y); return [x / l, y / l]; };
  const spot = (i, [x, y]) => frames[i].p.clone().addScaledVector(frames[i].side, x).addScaledVector(out, y);
  const facing = (i, [x, y]) => frames[i].side.clone().multiplyScalar(x).addScaledVector(out, y);
  let v = from[1];
  for (let i = 0; i < at.length - 1; i += 1) {
    const run = at[i].distanceTo(at[i + 1]);
    let u = from[0];
    faces.forEach((face, k) => {
      const a = section[k], b = section[k + 1], na = bend(k, false), nb = bend(k, true);
      const c = [[i, a, na, u, v], [i, b, nb, u + face[2], v], [i + 1, b, nb, u + face[2], v + run], [i + 1, a, na, u, v + run]];
      const [p, q, r] = [spot(i, a), spot(i, b), spot(i + 1, b)], turn = q.clone().sub(p).cross(r.sub(p)).dot(facing(i, face)) > 0;
      for (const m of turn ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const [j, w, n, uu, vv] = c[m]; position.push(...spot(j, w).toArray()); normal.push(...facing(j, n).toArray()); uv.push(uu, vv); }
      u += face[2];
    });
    v += run;
  }
  if (ends) for (const i of [0, at.length - 1]) {
    const face = (i ? at[i].clone().sub(at[i - 1]) : at[0].clone().sub(at[1])).normalize();
    for (let k = 1; k < section.length - 1; k += 1) {
      const tri = [spot(i, section[0]), spot(i, section[k]), spot(i, section[k + 1])], good = tri[1].clone().sub(tri[0]).cross(tri[2].clone().sub(tri[0])).dot(face) > 0;
      (good ? [0, 1, 2] : [0, 2, 1]).forEach((m) => { position.push(...tri[m].toArray()); normal.push(...face.toArray()); uv.push(from[0] + section[[0, k, k + 1][m]][0], from[1] + section[[0, k, k + 1][m]][1]); });
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

const RELIEF = `
vec3 pressed(vec3 n, float h) {                        // a face's normal once h metres of relief are on it
  vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition), u = cross(b, n), v = cross(n, a);
  float k = dot(a, u);
  return normalize(abs(k) * n - sign(k) * (dFdx(h) * u + dFdy(h) * v));
}
`;
// Oak and rubble made as they are drawn, so no knot and no stone comes twice. "g" runs in metres, y along the grain.
const SURFACE = `
float oakGrain(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float oakNoise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(oakGrain(i), oakGrain(i + vec2(1, 0)), u.x), mix(oakGrain(i + vec2(0, 1)), oakGrain(i + vec2(1, 1)), u.x), u.y); }
float oakAny(vec3 p) { return oakNoise(p.xy + p.z * 17.3); }                         // the third says which of many such fields
// How bright the wood is at g against its mean, 1 or so; deep its relief in metres; broad its slow changes, for others to use.
float oakAt(vec2 g, float px, out float deep, out float broad) {
  float near = smoothstep(0.0021, 0.0004, px), mid = smoothstep(0.006, 0.0012, px);
  // A knot now and then, the grain parting round it.
  vec2 cell = vec2(floor(g.x / 0.31), floor(g.y / 1.7)), at = (cell + 0.25 + 0.5 * vec2(oakGrain(cell + 3.0), oakGrain(cell + 8.0))) * vec2(0.31, 1.7), to = g - at;
  float r = step(0.68, oakGrain(cell + 21.0)) * (0.006 + 0.012 * oakGrain(cell + 13.0)), knot = r > 0.0 ? length(to * vec2(1.0, 0.62)) / r : 99.0;
  float bent = r > 0.0 ? sign(to.x) * r * 1.5 * exp(-abs(to.x) / (r * 2.6)) * exp(-pow(to.y / (r * 5.5), 2.0)) : 0.0;
  float x = g.x - bent + oakNoise(vec2(g.x * 5.0, g.y * 0.9)) * 0.05 + oakNoise(vec2(g.x * 19.0, g.y * 3.1)) * 0.012;
  // Its rings at four widths, each let go as it grows too fine for the eye.
  float year = 0.5 + 0.22 * (oakNoise(vec2(x * 19.0, g.y * 0.35 + 60.0)) - 0.5) * smoothstep(0.030, 0.012, px) + 0.62 * (oakNoise(vec2(x * 46.0, g.y * 0.5)) - 0.5) * smoothstep(0.013, 0.005, px) + 0.36 * (oakNoise(vec2(x * 118.0, g.y * 1.1 + 40.0)) - 0.5) * smoothstep(0.005, 0.002, px) + 0.20 * (oakNoise(vec2(x * 300.0, g.y * 2.6 + 80.0)) - 0.5) * smoothstep(0.002, 0.0008, px);
  float late = smoothstep(0.38, 0.66, year);
  float pore = near > 0.0 ? smoothstep(0.66, 0.86, oakNoise(vec2(x * 390.0, g.y * 24.0))) * (1.0 - 0.6 * late) : 0.12, fibre = near > 0.0 ? oakNoise(vec2(x * 560.0, g.y * 11.0)) : 0.5;
  broad = oakNoise(vec2(g.x * 9.0 + 20.0, g.y * 1.6));
  float crack = smoothstep(0.80, 0.86, oakNoise(vec2(x * 120.0, g.y * 2.6 + 9.0))) * smoothstep(0.5, 0.75, broad) * smoothstep(0.0030, 0.0010, px);
  float w = (0.80 + 0.42 * broad) * (1.03 - 0.32 * late - near * (0.50 * pore + 0.30 * (fibre - 0.5)) - 0.05 * (1.0 - near)) * (1.0 - 0.8 * crack);
  deep = 0.00016 * (0.5 - late) * mid * mid - 0.00022 * pore * near - 0.0012 * crack + 0.0012 * (broad - 0.5);
  if (knot < 1.6) { float in1 = smoothstep(1.35, 0.85, knot), eye1 = 0.75 + 0.25 * sin(knot * 17.0 + 3.0 * oakNoise(to * 260.0)); w *= mix(1.0, 0.42 * eye1, in1); deep -= 0.0006 * in1 * (1.0 - knot * 0.5); }
  return w;
}
`;
const relief = (deep, wet = '') => `#include <normal_fragment_maps>\n  normal = pressed(normal, ${deep}${wet});`;
const metred = (shader) => { shader.vertexShader = 'varying vec2 vGrain;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vGrain = uv;'); };
// Any other timber of the hall, in the colour given: squared, or laid as boards ("laid") a hand and a half wide, nailed at their ends.
export function oaken(color, { rough = 0.7, laid = false } = {}) {
  const m = std(color, { flat: false, rough });
  m.onBeforeCompile = (shader) => {
    metred(shader);
    shader.uniforms.oakLaid = { value: laid ? 1 : 0 };
    shader.fragmentShader = 'varying vec2 vGrain;\nuniform float oakLaid;\n' + shader.fragmentShader
      .replace('void main() {', RELIEF + SURFACE + 'float oakDeep = 0.0, oakRub = 0.5;\nvoid main() {')
      .replace('#include <map_fragment>', `{
    vec2 g = vGrain;
    float px = max(length(dFdx(g)), length(dFdy(g))), broad;
    float side = 0.09, end = 1.0, piece = 0.5, soft = max(px, 0.0008);
    if (oakLaid > 0.5) {
      float b = g.x / 0.18, who = floor(b), any = oakGrain(vec2(who, 3.0)), reach = mix(1.9, 2.9, oakGrain(vec2(who, 5.0))), run = (g.y + any * 9.0) / reach;
      side = (0.5 - abs(fract(b) - 0.5)) * 0.18;
      end = (0.5 - abs(fract(run) - 0.5)) * reach;
      piece = oakGrain(vec2(who, floor(run) + 17.0));
      g += vec2(piece * 5.3, piece * 11.0);
    }
    float w = oakAt(g, px, oakDeep, broad);
    vec3 hue = mix(vec3(1.06, 0.98, 0.86), vec3(0.96, 1.02, 1.08), oakNoise(g * vec2(3.0, 0.7) + 5.0));
    if (oakLaid > 0.5) {
      float edge = min(side, end), nail = length(vec2(side - 0.032, end - 0.028));
      w *= (0.72 + 0.56 * piece) * (1.0 - 0.75 * smoothstep(0.0046 + soft, 0.0036, nail) - 0.25 * smoothstep(0.016, 0.004, nail));
      w *= mix(0.10, 1.0, smoothstep(0.0016 - soft * 0.5, 0.0022 + soft, edge)) * (0.80 + 0.20 * smoothstep(0.0, 0.016, edge));
      oakDeep += 0.0030 * smoothstep(0.0, 0.007, edge) + 0.0011 * side / 0.09 - 0.0012 * smoothstep(0.006, 0.003, nail);
    }
    diffuseColor.rgb *= max(w, 0.02) * hue;
    oakRub = clamp(w * 0.7, 0.0, 1.0);
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor * (1.22 - 0.36 * oakRub), 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', relief('oakDeep'));
  };
  m.customProgramCacheKey = () => 'boot-hall-oak';
  return m;
}
// The hall's walls: rubble roughly squared and coursed, bedded in lime, whitewashed once and mostly worn off,
// sooty over the lamps, green at the foot; "dressed" for the window's arch, cut blocks with the chisel's marks on them.
export function rubble(color, { dressed = false } = {}) {
  const m = std(color, { flat: false, rough: 0.92 });
  m.onBeforeCompile = (shader) => {
    metred(shader);
    shader.uniforms.stoneDressed = { value: dressed ? 1 : 0 };
    shader.fragmentShader = 'varying vec2 vGrain;\nuniform float stoneDressed;\n' + shader.fragmentShader
      .replace('void main() {', RELIEF + SURFACE + `float stoneDeep = 0.0;
float rowAt(float r) { return r + 0.42 * (oakGrain(vec2(r, 71.0)) - 0.5); }
float endAt(float c, float r) { return c + 0.52 * (oakGrain(vec2(c, r + 31.0)) - 0.5); }
void main() {`)
      .replace('#include <map_fragment>', `{
    vec2 p = vGrain;
    float px = max(length(dFdx(p)), length(dFdy(p))), near = smoothstep(0.005, 0.0010, px);
    float in1, who, more, bed = 0.0075, wide = 0.020;
    if (stoneDressed > 0.5) {
      float c = p.x / 0.36, i = floor(c);
      if (c < endAt(i, 0.0)) i -= 1.0; else if (c > endAt(i + 1.0, 0.0)) i += 1.0;
      who = oakGrain(vec2(i, 5.0));
      more = oakGrain(vec2(i, 9.0));
      in1 = min(min(c - endAt(i, 0.0), endAt(i + 1.0, 0.0) - c) * 0.36, min(p.y + 0.02, 0.32 - p.y)) + 0.004 * (oakNoise(p * 60.0) - 0.5);
      bed = 0.003;
      wide = 0.012;
    } else {
      p += 0.030 * (vec2(oakNoise(p * 4.3), oakNoise(p * 4.3 + 19.0)) - 0.5) + 0.009 * (vec2(oakNoise(p * 21.0), oakNoise(p * 21.0 + 7.0)) - 0.5);
      float y = p.y / 0.185, r = floor(y);
      if (y < rowAt(r)) r -= 1.0; else if (y > rowAt(r + 1.0)) r += 1.0;
      float reach = mix(0.25, 0.47, oakGrain(vec2(r, 3.0))), c = p.x / reach + 9.0 * oakGrain(vec2(r, 7.0)), i = floor(c);
      if (c < endAt(i, r)) i -= 1.0; else if (c > endAt(i + 1.0, r)) i += 1.0;
      who = oakGrain(vec2(i, r * 1.7 + 5.0));
      more = oakGrain(vec2(i + 40.0, r * 2.3));
      vec2 e = vec2(min(c - endAt(i, r), endAt(i + 1.0, r) - c) * reach, min(y - rowAt(r), rowAt(r + 1.0) - y) * 0.185);
      // Its corners knocked off, each by its own amount.
      float cut = mix(0.022, 0.050, more);
      in1 = min(cut - length(max(cut - e, 0.0)), min(e.x, e.y));
    }
    float soft = max(px, 0.0010), face = smoothstep(bed - soft, bed + 0.004 + soft, in1), crown1 = smoothstep(0.0, wide * 2.4, in1);
    float broad = oakNoise(p * 7.0), rough1 = oakNoise(p * 31.0), pit = oakNoise(p * 110.0), fleck = oakNoise(p * 260.0);
    vec3 rock = mix(mix(vec3(0.86, 0.80, 0.70), vec3(1.10, 1.02, 0.90), who), mix(vec3(0.74, 0.76, 0.78), vec3(1.16, 0.96, 0.74), more), 0.55);
    rock *= 0.66 + 0.34 * broad + 0.30 * rough1 + near * (0.34 * (pit - 0.5) + 0.26 * (fleck - 0.5));
    rock *= 1.0 - near * 0.40 * smoothstep(0.74, 0.86, pit) * (1.0 - fleck);
    float tool = 0.0;                                  // the chisel's marks, left here and there
    if (stoneDressed > 0.5) tool = sin((vGrain.x * 0.8 + vGrain.y * (who > 0.5 ? 1.0 : -1.0)) * 430.0 + 9.0 * rough1 + 6.0 * broad) * smoothstep(0.35, 0.7, oakNoise(p * vec2(13.0, 9.0) + who * 40.0)) * smoothstep(0.0032, 0.0012, px);
    rock *= 1.0 + 0.06 * tool;
    vec3 lime = vec3(0.98, 0.92, 0.80) * (0.62 + 0.28 * rough1 + 0.22 * near * (fleck - 0.5));
    vec3 seen = mix(lime * (0.42 + 0.58 * smoothstep(0.0, bed, in1)) * 0.80, rock * (0.72 + 0.28 * crown1), face);
    // What is left of the whitewash, thick in the hollows.
    float wash = smoothstep(0.50, 0.68, oakNoise(p * 1.9 + 3.0) * 0.55 + 0.30 * broad + 0.22 * rough1 - 0.10 * crown1);
    seen = mix(seen, vec3(1.36, 1.27, 1.10) * (0.72 + 0.34 * rough1), wash * 0.62);
    float foot = vInRoom.y;
    seen = mix(seen, seen * vec3(0.50, 0.53, 0.42), smoothstep(0.75, 0.05, foot + 0.55 * oakNoise(p * 2.6)) * (0.6 + 0.4 * broad));
    seen *= 1.0 - 0.34 * smoothstep(0.42, 0.80, oakNoise(p * vec2(1.7, 0.5) + 30.0));
    stoneDeep = 0.0100 * crown1 * face * (stoneDressed > 0.5 ? 0.45 : 1.0) + 0.0040 * (broad - 0.5) * face + near * (0.0022 * rough1 + 0.0011 * pit + 0.0003 * tool) * mix(0.6, 1.0, face);
    stoneDeep *= 1.0 - 0.35 * wash;
    diffuseColor.rgb *= max(seen, vec3(0.02));
  }`)
      .replace('#include <normal_fragment_maps>', relief('stoneDeep'));
  };
  m.customProgramCacheKey = () => 'boot-hall-stone';
  return m;
}
// Oak a few hundred years by a wet window, made as it is drawn: rings and open grain along each piece,
// silver where the day has had it, black where water has stood, with the light of the panes on its reveals.
export const oakOf = (PANE, kind) => {
  const m = std('#FFFFFF', { flat: false, rough: 0.7 });
  m.onBeforeCompile = (shader) => {
    metred(shader);
    shader.uniforms.piece = { value: ['upright', 'rail', 'sill'].indexOf(kind) };
    shader.fragmentShader = 'varying vec2 vGrain;\nuniform float piece;\n' + shader.fragmentShader
      .replace('void main() {', RELIEF + SURFACE + `float oakDeep = 0.0, oakWet = 0.0;
void main() {`)
      .replace('#include <map_fragment>', `{
    vec2 g = vGrain;
    float px = max(length(dFdx(g)), length(dFdy(g)));
    float broad, w = oakAt(g, px, oakDeep, broad);
    vec3 wood = mix(vec3(0.128, 0.110, 0.077), vec3(0.176, 0.152, 0.108), broad) * w;
    vec3 p = vInRoom;
    float x = p.x - (${f(PANE.x)}), off = p.z - (${f(PANE.z)}), low = p.y - ${f(PANE.y0)};
    // Silvered on what faces the glass and the day; damp stands at every foot of it.
    bool flatDown = piece > 1.5, across = piece > 0.5;
    if (flatDown) wood *= vec3(0.56, 0.46, 0.35);
    float day = flatDown ? 0.6 * smoothstep(0.42, 0.05, off) : smoothstep(0.10, 0.01, off);
    wood = mix(wood, vec3(dot(wood, vec3(0.34, 0.40, 0.26))) * vec3(1.05, 1.04, 1.0) * 1.22, 0.62 * day * (0.6 + 0.6 * broad));
    if (flatDown) {
      float foot = off + 0.030 * (oakAny(vec3(x * 7.0, 1.0, 2.0)) - 0.5) + 0.022 * (oakAny(vec3(x * 31.0, 3.0, 2.0)) - 0.5);
      float bay = abs(fract(x / 0.95 + 0.5) - 0.5) * 0.95;
      foot -= 0.055 * smoothstep(0.17, 0.0, bay) * oakAny(vec3(x * 2.3, 9.0, 1.0));
      float stood = smoothstep(0.125, 0.085, foot), tide = smoothstep(0.012, 0.0, abs(foot - 0.118)) + 0.6 * smoothstep(0.008, 0.0, abs(foot - 0.155));
      wood = mix(wood, wood * vec3(0.36, 0.35, 0.37), 0.85 * stood);
      wood = mix(wood, wood * 0.55, 0.55 * tide);
      // Water off the panes lies along the back of it, and a ring where a mug has stood.
      oakWet = smoothstep(0.078, 0.060, foot + 0.018 * oakAny(vec3(x * 11.0, 5.0, 5.0))) * smoothstep(0.35, 0.6, oakAny(vec3(x * 1.7, 2.0, 8.0)) + 0.25);
      float mug = min(abs(length(vec2(x - 0.46, off - 0.235)) - 0.041), abs(length(vec2(x - 0.515, off - 0.215)) - 0.040));
      wood = mix(wood, wood * 0.42, 0.75 * smoothstep(0.0034, 0.0014, mug) * smoothstep(0.25, 0.55, oakAny(vec3(x * 34.0, off * 34.0, 3.0))));
      // Worn hollow and pale where elbows go.
      wood = mix(wood, wood * 1.34, 0.55 * smoothstep(0.27, 0.33, off) * (0.4 + 0.6 * oakAny(vec3(x * 1.4, 0.0, 6.0))));
    } else {
      float stain = smoothstep(0.42, 0.0, low + 0.22 * oakAny(vec3(x * 26.0, 0.0, 1.0)) + 0.2 * oakAny(vec3(x * 60.0, p.y * 3.0, 2.0)));
      stain = max(stain, 0.75 * smoothstep(0.050, 0.012, off) * oakAny(vec3(x * 40.0, p.y * 5.0, 4.0)));
      for (int k = 0; k < 2; k++) { float under = (k == 0 ? ${f(BARS[0])} : ${f(BARS[1])}) - 0.05 - p.y; stain = max(stain, smoothstep(0.0, 0.03, under) * smoothstep(0.34, 0.0, under) * smoothstep(0.45, 0.8, oakAny(vec3(x * 90.0, p.y * 2.0, 5.0)))); }
      wood = mix(wood, wood * vec3(0.37, 0.35, 0.36), 0.78 * stain);
      // Dark in the joints: where a rail's shoulder meets an upright, where the frame sits down on the sill.
      float post = abs(fract(x / 0.95 + 0.5) - 0.5) * 0.95 - mix(0.0375, 0.0205, smoothstep(0.041, 0.072, off));
      if (across) wood *= 1.0 - 0.85 * min(1.0, 0.8 * smoothstep(0.0020, 0.0004, post) + 0.4 * smoothstep(0.018, 0.0, post));
      else wood *= 1.0 - 0.55 * smoothstep(0.03, 0.0, abs(min(abs(p.y - ${f(BARS[0])}), abs(p.y - ${f(BARS[1])})) - 0.05)) * smoothstep(0.03, 0.036, abs(post + 0.0375));
      wood *= 1.0 - 0.6 * smoothstep(0.026, 0.0, low);
      // Dirt in the quirks of the moulding, its edges rubbed pale.
      float quirk = max(smoothstep(0.0032, 0.0008, abs(off - (across ? 0.0395 : 0.0420))), smoothstep(0.0030, 0.0008, abs(off - (across ? 0.0680 : 0.0725))));
      wood *= 1.0 - 0.62 * quirk * (0.6 + 0.5 * broad);
      wood *= 1.0 + 0.55 * smoothstep(0.0040, 0.0008, abs(off - (across ? 0.0905 : 0.0965))) * (0.3 + 0.9 * broad);
      // Handled where a hand goes to look out.
      wood *= 1.0 + 0.30 * smoothstep(0.085, 0.10, off) * smoothstep(0.6, 0.0, abs(p.y - 4.35)) * broad;
    }
    diffuseColor.rgb = max(wood, vec3(0.004));
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.66, 0.09, oakWet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = pressed(normal, oakDeep * (1.0 - oakWet));');
  };
  m.customProgramCacheKey = () => 'boot-window-oak';
  return m;
};
// Milled lead gone dull, bright and lumpy at each soldered joint, black where the putty shows at its edge.
export const leadOf = (PANE) => {
  const m = std('#FFFFFF', { flat: false, rough: 0.5, metal: 0.25 });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', RELIEF + SURFACE + 'float leadDeep = 0.0, leadBright = 0.0;\nvoid main() {')
      .replace('#include <map_fragment>', `{
    vec3 p = vInRoom;
    vec2 g = vec2(p.x - (${f(PANE.x)}), p.y - ${f(PANE.y0)}), to = (abs(fract(g / vec2(${f(LEAD[0])}, ${f(LEAD[1])}) + 0.5) - 0.5)) * vec2(${f(LEAD[0])}, ${f(LEAD[1])});
    float px = max(length(dFdx(g)), length(dFdy(g))), near = smoothstep(0.004, 0.0008, px);
    float joint = length(to) + 0.0028 * (oakAny(vec3(g * 170.0, 1.0)) - 0.5);
    leadBright = smoothstep(0.0125, 0.0095, joint);
    float dull = oakAny(vec3(g * 38.0, 2.0)), bloom = smoothstep(0.52, 0.78, oakAny(vec3(g * vec2(21.0, 13.0), 3.0)));
    vec3 lead = mix(vec3(0.036, 0.041, 0.043), vec3(0.074, 0.080, 0.080), dull * near + 0.5 * (1.0 - near));
    lead = mix(lead, vec3(0.150, 0.160, 0.150), 0.40 * bloom);
    lead = mix(lead, vec3(0.115, 0.122, 0.114) * (0.7 + 0.4 * oakAny(vec3(g * 300.0, 4.0))), leadBright * 0.8);
    float edge = smoothstep(0.0036, 0.0060, min(to.x, to.y));
    lead *= 1.0 - 0.72 * edge * (1.0 - leadBright);
    leadDeep = near * (0.0009 * oakAny(vec3(g * 95.0, 5.0)) + 0.0004 * leadBright * oakAny(vec3(g * 300.0, 6.0)) + 0.0012 * smoothstep(0.0125, 0.004, joint));
    diffuseColor.rgb = lead;
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(0.52, 0.30, leadBright);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = pressed(normal, leadDeep);');
  };
  m.customProgramCacheKey = () => 'boot-window-lead';
  return m;
};

const mirrored = (halfOf) => [...halfOf.map(([x, y]) => [-x, y]), ...[...halfOf].reverse()];
const MULLION = mirrored([[0.0375, -0.004], [0.0375, 0.040], [0.0335, 0.043], [0.0325, 0.054], [0.0290, 0.064], [0.0235, 0.071], [0.0205, 0.073], [0.0205, 0.095], [0.0165, 0.099]]);
const RAIL = MULLION.map(([x, y]) => [x + Math.sign(x) * 0.011, y * 0.94]);
const ARCH = mirrored([[0.052, -0.004], [0.052, 0.050], [0.043, 0.062], [0.028, 0.088], [0.022, 0.092]]);
const CAME = [[-0.0056, 0], [-0.0044, 0.0034], [0, 0.0052], [0.0044, 0.0034], [0.0056, 0]];

// The frame about the glass, put on the pile: "glass" the outline's points from the left of the sill round to the right.
export function framing({ pile, lit, PANE, crown, glass, half, plain }) {
  const { x: mid, y0, z } = PANE, none = [0, 0, 0], put = (m, g) => pile.put(m, g, none);
  const upright = lit(oakOf(PANE, 'upright'), 'pane'), rail = lit(oakOf(PANE, 'rail'), 'pane'), sill = lit(oakOf(PANE, 'sill'), 'pane'), lead = lit(leadOf(PANE), 'pane');
  // Uprights whole from sill to head; the rails let in between them, a pair of pegs through every joint.
  for (const x of [-1.9, -0.95, 0, 0.95, 1.9]) put(upright, moulded([[mid + x, y0 - 0.03, z], [mid + x, crown(mid + x), z]], MULLION));
  for (const y of [y0 + 0.012, ...BARS]) for (let k = -2; k < 2; k += 1) put(rail, moulded([[mid + k * BAY + 0.017, y, z], [mid + (k + 1) * BAY - 0.017, y, z]], RAIL));
  put(rail, moulded(glass.slice(1, -1).filter((_, k) => k % 2 === 0).map(([x, y]) => [x, y - 0.02, z]), ARCH));
  for (const y of BARS) for (let k = -2; k <= 2; k += 1) for (const s of [-1, 1]) {
    const peg = new THREE.ConeGeometry(0.0068, 0.0022, plain ? 6 : 8, 1, true).rotateX(Math.PI / 2);
    pile.put(upright, peg, [mid + k * BAY + s * 0.0045, y + s * 0.022, z + 0.0998], [0, 0, 0.7 * k + s]);
  }
  // The sill: one plank, its nose rounded by a great many elbows, a cove under it.
  const nose = [[-0.17, -0.052], [-0.17, 0.045], [0.150, 0.039], [0.168, 0.034], [0.180, 0.022], [0.184, 0.004], [0.180, -0.014], [0.166, -0.026], [0.146, -0.030], [0.140, -0.052], [0.124, -0.075], [0.10, -0.085]];
  put(sill, moulded([[mid + half + 0.08, y0 - 0.05, -13.79], [mid - half - 0.08, y0 - 0.05, -13.79]], nose, [0, 1, 0], { ends: true }));
  // The leads, the uprights whole and the others let in between; a lump of solder where they cross.
  const came = plain ? [[-0.0056, 0], [0, 0.0052], [0.0056, 0]] : CAME;
  for (let k = -9; k <= 9; k += 1) if (k % 5) { const x = mid + k * LEAD[0]; put(lead, moulded([[x, y0, z], [x, crown(x) - 0.03, z]], came)); }
  for (let j = 1; y0 + j * LEAD[1] < 6.95; j += 1) {
    const y = y0 + j * LEAD[1], reach = PANE.half * Math.min(1, Math.max(0, (7.0 - y) / 0.95) ** (1 / 2.4));
    if (reach < 0.1 || BARS.some((at) => Math.abs(at - y) < 0.045)) continue;
    put(lead, moulded([[mid - reach, y, z], [mid + reach, y, z]], came));
    if (!plain && y < 6) for (let k = -9; k <= 9; k += 1) if (k % 5 && y < crown(mid + k * LEAD[0]) - 0.06) {
      const lump = new THREE.ConeGeometry(0.0090, 0.0066, 5, 1, true).rotateX(Math.PI / 2), n = lump.attributes.normal, p = lump.attributes.position;
      for (let i = 0; i < n.count; i += 1) { const top = p.getZ(i) > 0; n.setXYZ(i, top ? 0 : p.getX(i) * 80, top ? 0 : p.getY(i) * 80, 0.6); }
      pile.put(lead, lump, [mid + k * LEAD[0], y, z + 0.0036], [0, 0, scatter(j * 31 + k) * TAU], [0.9 + 0.35 * scatter(k * 7 + j), 0.85 + 0.35 * scatter(k * 3 + j * 5), 1]);
    }
  }
}
