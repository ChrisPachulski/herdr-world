// The pictures of the art gallery (art.js), each painted on its canvas with a brush: hundreds of
// strokes laid big to small along the way the thing runs, each taking its colour from the scene
// under it, then the drawing, the lights, and an old one's varnish and cracks. No two in one manner.
const TAU = Math.PI * 2;
const { sin, cos, abs, min, max, sqrt, floor, exp, atan2, hypot, PI } = Math;

///////////////
// Colour, chance and noise
///////////////

const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
const blend = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const lit = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const add = (c, d, k = 1) => [c[0] + d[0] * k, c[1] + d[1] * k, c[2] + d[2] * k];
// A run of colours: ramp([[0, '#..'], [1, '#..']])(t).
const ramp = (stops) => {
  const all = stops.map(([at, hex]) => [at, rgb(hex)]);
  return (t) => {
    if (t <= all[0][0]) return all[0][1];
    for (let i = 1; i < all.length; i += 1) if (t <= all[i][0]) return blend(all[i - 1][1], all[i][1], (t - all[i - 1][0]) / (all[i][0] - all[i - 1][0]));
    return all[all.length - 1][1];
  };
};
const ink = (c, a = 1) => 'rgba(' + clamp(c[0], 0, 255).toFixed(0) + ',' + clamp(c[1], 0, 255).toFixed(0) + ',' + clamp(c[2], 0, 255).toFixed(0) + ',' + a.toFixed(2) + ')';
const dice = (seed) => {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const TABLE = (() => {
  const roll = dice(77);
  return Float32Array.from({ length: 4096 }, roll);
})();
const cell = (x, y) => TABLE[((x * 57 + y * 131) ^ (y * 7)) & 4095];
const noise = (x, y) => {
  const i = floor(x);
  const j = floor(y);
  const u = x - i;
  const v = y - j;
  const p = u * u * (3 - 2 * u);
  const q = v * v * (3 - 2 * v);
  return mix(mix(cell(i, j), cell(i + 1, j), p), mix(cell(i, j + 1), cell(i + 1, j + 1), p), q);
};
const cloud = (x, y, n = 4) => {
  let sum = 0;
  let k = 0.5;
  for (let i = 0; i < n; i += 1) {
    sum += k * noise(x, y);
    x = x * 2.03 + 17.1;
    y = y * 2.01 + 9.7;
    k *= 0.5;
  }
  return sum / (1 - 0.5 ** n);
};

///////////////
// The brush
///////////////

// One stroke through (x, y) at angle a, l long and w wide, bent by bend; with bristles, the
// ridges the hairs leave run along it, one light and one dark.
function dab(pen, x, y, a, l, w, c, bend = 0, alpha = 1, bristle = 0) {
  const dx = (cos(a) * l) / 2;
  const dy = (sin(a) * l) / 2;
  const nx = -sin(a);
  const ny = cos(a);
  const b = bend * l;
  const line = (off, wide, col, al) => {
    pen.strokeStyle = ink(col, al);
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(x - dx + nx * off, y - dy + ny * off);
    pen.quadraticCurveTo(x + nx * (b + off), y + ny * (b + off), x + dx + nx * off, y + dy + ny * off);
    pen.stroke();
  };
  line(0, w, c, alpha);
  if (bristle) {
    line(-w * 0.27, w * 0.2, lit(c, 1 + bristle), alpha * 0.8);
    line(w * 0.3, w * 0.2, lit(c, 1 - bristle), alpha * 0.7);
  }
}

// Strokes over the whole picture, or where at() gives a colour: n of them, spread evenly and in no
// order; at(u, v) the colour there, way(u, v) the angle; l and w in canvas pixels, a number or f(u, v).
function cover(pen, W, H, at, { n, l, w, way = () => 0, sway = 0.25, bend = 0.08, tone = 0.08, alpha = 1, bristle = 0.12, seed = 1, box = [0, 0, 1, 1] }) {
  const roll = dice(seed);
  const [u0, v0, u1, v1] = box;
  const across = max(1, Math.round(sqrt((n * (u1 - u0) * W) / ((v1 - v0) * H))));
  const down = max(1, Math.round(n / across));
  const all = across * down;
  let step = floor(all * 0.618) | 1;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  while (gcd(step, all) > 1) step += 2;
  pen.lineCap = 'round';
  for (let k = 0, i = 0; k < all; k += 1, i = (i + step) % all) {
    const u = u0 + ((i % across) + 0.5 + (roll() - 0.5) * 1.3) / across * (u1 - u0);
    const v = v0 + (floor(i / across) + 0.5 + (roll() - 0.5) * 1.3) / down * (v1 - v0);
    const c = at(u, v);
    if (!c) continue;
    const t = 1 + (roll() - 0.5) * 2 * tone;
    const warm = (roll() - 0.5) * tone * 60;
    const long = (typeof l === 'function' ? l(u, v) : l) * (0.7 + roll() * 0.6);
    const wide = (typeof w === 'function' ? w(u, v) : w) * (0.7 + roll() * 0.6);
    dab(pen, u * W, v * H, way(u, v) + (roll() - 0.5) * 2 * sway, long, wide, [c[0] * t + warm, c[1] * t, c[2] * t - warm], (roll() - 0.5) * 2 * bend, alpha, bristle);
  }
}

const poly = (pen, points, fill) => {
  pen.fillStyle = fill;
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.fill();
};
const trail = (pen, points, width, stroke) => {
  pen.strokeStyle = stroke;
  pen.lineWidth = width;
  pen.beginPath();
  points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.stroke();
};
// A soft round of light or shade.
const bloom = (pen, x, y, r, c, a, squash = 1) => {
  const g = pen.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, ink(c, a));
  g.addColorStop(0.35, ink(c, a * 0.55));
  g.addColorStop(1, ink(c, 0));
  pen.save();
  pen.translate(x, y);
  pen.scale(1, squash);
  pen.fillStyle = g;
  pen.fillRect(-r, -r, r * 2, r * 2);
  pen.restore();
};

// What years do to it: a brown glaze gone deeper to the edges, the weave showing, and a net of
// fine cracks in the thick paint.
function age(pen, W, H, { glaze = 0.12, cracks = 0, weave = 0.035, edge = 0.35, seed = 5 } = {}) {
  const roll = dice(seed);
  pen.fillStyle = 'rgba(96,60,16,' + glaze + ')';
  pen.fillRect(0, 0, W, H);
  const g = pen.createRadialGradient(W / 2, H / 2, min(W, H) * 0.35, W / 2, H / 2, hypot(W, H) * 0.56);
  g.addColorStop(0, 'rgba(20,10,2,0)');
  g.addColorStop(1, 'rgba(20,10,2,' + edge + ')');
  pen.fillStyle = g;
  pen.fillRect(0, 0, W, H);
  if (weave) {
    pen.lineWidth = 1;
    pen.strokeStyle = 'rgba(0,0,0,' + weave + ')';
    pen.beginPath();
    for (let x = 0; x < W; x += 3) { pen.moveTo(x + 0.5, 0); pen.lineTo(x + 0.5, H); }
    for (let y = 0; y < H; y += 3) { pen.moveTo(0, y + 0.5); pen.lineTo(W, y + 0.5); }
    pen.stroke();
  }
  // Cracks: a net of short breaks, most of them off one already there.
  const net = [];
  for (let k = 0; k < cracks * 3; k += 1) {
    const off = net.length > 12 && roll() > 0.25 ? net[floor(roll() * net.length)] : null;
    let x = off ? off[0] : roll() * W;
    let y = off ? off[1] : roll() * H;
    let a = off ? off[2] + (roll() > 0.5 ? 1.5 : -1.5) : roll() * TAU;
    const points = [[x, y]];
    for (let j = 0; j < 4; j += 1) {
      a += (roll() - 0.5) * 0.7;
      x += cos(a) * (3 + roll() * 6);
      y += sin(a) * (3 + roll() * 6);
      points.push([x, y]);
      net.push([x, y, a]);
    }
    trail(pen, points, 0.6, 'rgba(12,6,2,0.26)');
    trail(pen, points.map(([p, q]) => [p + 0.9, q + 0.9]), 0.5, 'rgba(255,236,200,0.07)');
  }
}

///////////////
// The great landscape: three canvases, one behind another
///////////////

// The three paintings use the same 1000 by 570 drawing, with room to look past its edges.
// The nearest sheet only needs the lower part, from the broken chimneys down.
function layer(pen, W, H, width, height, top) {
  pen.clearRect(0, 0, W, H);
  pen.scale(W / width, H / height);
  pen.translate((width - 1000) / 2, -top);
}

function wash(pen, x, y, w, h, colors, across = false) {
  const g = pen.createLinearGradient(x, y, across ? x + w : x, across ? y : y + h);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  pen.fillStyle = g;
  pen.fillRect(x, y, w, h);
}

// Scumble across the masonry without carrying any new paint into the gaps.
function scuff(pen, x, y, w, h, seed, angle, strength) {
  const roll = dice(seed);
  pen.save();
  pen.globalCompositeOperation = 'source-atop';
  pen.globalAlpha = strength;
  pen.lineCap = 'round';
  for (let i = 0; i < 2600; i += 1) {
    const u = x + roll() * w, v = y + roll() * h;
    const dry = noise(u / 43, v / 33) + roll() * 0.5;
    const paint = dry > 0.91 ? [210, 159, 98] : [42, 29, 30];
    dab(pen, u, v, angle + roll() - 0.5, 5 + roll() * 32, 1 + roll() * 9, paint, 0.13, 0.04 + roll() * 0.11);
  }
  pen.restore();
}

// The first flash under the smoke on the left, the second breaking out of it on the right.
export function farSky(pen, W, H) {
  layer(pen, W, H, 1440, 800, -115);
  pen.fillStyle = '#673e35';
  pen.fillRect(-220, -115, 1440, 800);
  const roll = dice(2013);
  const fire = ramp([[0, '#39272b'], [0.28, '#663e37'], [0.50, '#b26742'], [0.70, '#e6a85d'], [0.88, '#ffdc86'], [1, '#fffbd5']]);
  const soot = rgb('#37252a');
  const bank = (x, y) => exp(-x * x - y * y);
  const sky = (u, v) => {
    const x = u * 1440 - 220, y = v * 800 - 115;
    const haze = cloud(x / 90, y / 70);
    const ash = cloud(x / 36 + haze * 2, y / 34 + haze * 2);
    const blast = bank((x - 785 + 0.37 * (y - 100)) / 72, (y - 122) / 114);
    const flare = bank((x - 190) / 106, (y - 41) / 71);
    const light = bank((x - 425) / 520, (y - 205) / 270);
    const glow = 0.10 + light * 0.50 + flare * 0.33 + blast * (0.39 + ash * 0.53);
    const c = fire(glow + (haze - 0.5) * 0.37 + (ash - 0.5) * 0.24);
    // A bent column rises behind the ruins and spreads into an anvil.
    const smoke = max(bank((x - 95) / 222, (y - 120 - 0.23 * (x - 100)) / 49),
      bank((x - 207) / 92, (y - 122) / 69), bank((x - 164 - 0.36 * (y - 260)) / 16, (y - 260) / 88) * 0.53,
      bank((x - 983) / 147, (y - 88) / 144), bank((x - 395) / 67, y / 151) * 0.75);
    return blend(c, lit(soot, 0.85 + haze * 0.78), smooth(0.16, 0.58, smoke + (ash + haze - 1) * 0.34) * 0.77);
  };
  pen.save();
  pen.translate(-220, -115);
  const way = (u, v) => 0.4 - 1.15 * smooth(0.42, 0.66, u) + noise(u * 11, v * 10) - 0.5;
  for (const [n, l, w] of [[2200, 66, 32], [6200, 29, 14], [5100, 14, 6]]) {
    cover(pen, 1440, 800, sky, { n, l, w, way, seed: n, sway: 0.9, tone: 0.045, bristle: 0, box: [0, 0, 1, 0.78] });
  }
  pen.restore();
  bloom(pen, 123, 264, 290, [233, 158, 90], 0.48, 0.5);
  for (let i = 0; i < 62; i += 1) {
    const f = i / 61;
    const x = 183 - f * f * 96 + 7 * noise(f * 18, 4);
    bloom(pen, x, 344 - f * 185, 8 + f * 19, soot, 0.13 + 0.09 * f);
    bloom(pen, x - 48, 360 - f * 106, 6 + f * 10, soot, 0.05);
  }
  bloom(pen, 755, 135, 115, [255, 126, 61], 0.39, 1.3);
  for (let i = 0; i < 194; i += 1) {
    const t = roll();
    const x = 689 + t * 150 + (roll() - 0.5) * 110, y = 183 - t * 174 + (roll() - 0.5) * 62;
    bloom(pen, x, y, 4 + roll() ** 2 * 32, roll() > 0.60 ? [255, 226, 149] : [150, 55, 34], 0.24 + roll() * 0.61);
  }
  for (const [x, y, r] of [[790, 102, 31], [771, 131, 29], [759, 152, 22], [786, 75, 11], [409, 138, 12], [232, 61, 5], [259, 77, 8], [178, 52, 6], [-8, 154, 7]]) {
    bloom(pen, x, y, r * 1.9, [255, 201, 78], 0.6);
    bloom(pen, x, y, r, [255, 255, 197], 1);
    dab(pen, x, y, 0.49, r * 0.85, r * 0.37, [255, 255, 197], 0, 0.98);
  }
  bloom(pen, 788, 119, 40, [255, 255, 181], 0.94, 1.4);
  for (let i = 0; i < 46; i += 1) {
    const x = 748 + roll() * 71, y = 104 + (779 - x) * 1.5 + (roll() - 0.5) * 65;
    bloom(pen, x, y, 4 + roll() * 14, i % 3 ? [255, 255, 174] : [216, 92, 44], 0.76);
  }
  bloom(pen, 891, 259, 19, [255, 180, 110], 0.67, 1.2);
  wash(pen, -220, 305, 1440, 380, ['#713d3200', '#573332', '#321f25', '#332327']);
}

// The drum of the Citadel. The high storeys disappear into the smoke above the frame.
export function city(pen, W, H) {
  layer(pen, W, H, 1280, 708, -69);
  const roll = dice(21);
  const rect = (x, y, w, h, color) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };
  const gold = [255, 194, 94], white = [255, 251, 183];
  const center = 547;
  // Distant blocks, just visible through the dust.
  for (let i = 0; i < 90; i += 1) {
    const x = roll() * 1280 - 140;
    const y = 316 + roll() * 106;
    const w = roll() * 30 + 4;
    rect(x, y, w, 510 - y, ink([58, 37, 40], 0.18 + roll() * 0.28));
    rect(x, y, 2, 460 - y, '#f7ba7435');
  }
  wash(pen, -140, 382, 1280, 257, ['#623d3900', '#4b3030', '#30252a']);
  // The great belts bow down very slightly between their ends.
  const belt = (radius, y, h, light) => {
    const bow = (t) => 10 * (1 - t * t);
    for (let i = 0; i < 80; i += 1) {
      const t = i / 40 - 1;
      const x = center + radius * t;
      const shine = 0.55 + 0.22 * cos(t * 5 + 2) + roll() * 0.20;
      const top = y + bow(t);
      rect(x, top, radius / 40 + 1, h, ink(lit([132, 75, 54], shine)));
      rect(x, top, radius / 40 + 1, 2, ink(gold, shine * light));
      rect(x, top + h - 3, radius / 40 + 1, 5, '#311f25aa');
    }
  };
  const tier = (r, top, bottom, bright) => {
    wash(pen, center - r, top, r * 2, bottom - top, ['#6c433b', '#3b2729', '#603832', '#4d3031', '#261f24', '#96523b'], true);
    for (let i = -10; i < 10; i += 1) {
      const t = sin(i * PI / 20);
      const x = center + t * r;
      const w = r * (sin((i + 1) * PI / 20) - t);
      const y = top + roll() * 13;
      rect(x, y, w * 0.75, bottom - y, ink([30, 21, 27], roll() * 0.52));
      rect(x, y, 1 + w * 0.12, bottom - y, ink(gold, 0.08 + roll() * 0.23));
      if (bright) {
        const hot = i === 4 || i === 5 || i === -7;
        for (let j = 0; j < 3; j += 1) {
          const height = (bottom - top) / 4;
          rect(x + 2, y + height * (j + 0.52), w * 0.80, height * 0.82, ink(hot ? white : gold, hot ? 0.24 + roll() * 0.38 : roll() * 0.16));
        }
      }
    }
  };
  tier(90, -69, 102, false);
  for (const [x, y, w] of [[451, 23, 13], [477, -27, 12], [577, 17, 33], [634, 34, 9]]) {
    wash(pen, x, y, w, 95 - y, ['#452728', '#723d34', '#39242a'], true);
  }
  belt(90, 68, 12, 0.33);
  tier(106, 86, 164, false);
  belt(113, 131, 15, 0.49);
  tier(110, 152, 304, true);
  belt(125, 144, 20, 0.72);
  for (const [x, y, r] of [[409, 237, 95], [658, 218, 89], [532, 250, 43]]) {
    bloom(pen, x, y, r, gold, 0.64, 1.06);
    bloom(pen, x, y, r * 0.47, white, 0.71, 1.1);
  }
  // A palisade of uneven fins, some in silhouette and some catching the fire edge-on.
  for (let i = 0; i < 65; i += 1) {
    const x = 298 + roll() * 489;
    if (x > 467 && x < 654 && roll() < 0.7) continue;
    const y = 131 + roll() * 129 - (i % 6 === 0 ? 55 : 0);
    const w = 2 + roll() * 9;
    const foot = 312 + roll() * 19;
    const shade = roll();
    poly(pen, [[x, foot], [x + w * 0.25, y], [x + w * 0.55, y - 6], [x + w, foot]], ink([54, 32, 33], 0.38 + shade * 0.59));
    rect(x + w * 0.23, y, 0.8 + roll() * 1.7, foot - y, ink(gold, 0.17 + roll() * 0.54));
    if (shade < 0.27) {
      rect(x + w * 0.5, y + 9, 2, (foot - y) * 0.73, ink(white));
      bloom(pen, x + w * 0.5, y + (foot - y) * 0.54, 10, white, 0.78, 5.5);
    }
  }
  // Windows blazing through the struts, each carrying a narrow reflection.
  for (const [x, y, w, h] of [[371, 200, 6, 63], [397, 217, 12, 51], [420, 204, 8, 44], [513, 228, 4, 36], [600, 207, 31, 25], [634, 219, 5, 56], [666, 211, 9, 55]]) {
    bloom(pen, x + w / 2, y + h / 2, 16 + w, gold, 0.64, 1.6);
    wash(pen, x, y, w, h, ['#ffe9a888', '#fffbc5', '#fff2ae95']);
    rect(x - 3, y - 27, 1.7, h + 44, '#ffe69cc9');
  }
  for (const [x, y, w] of [[318, 161, 23], [353, 172, 7], [386, 191, 5], [407, 161, 4], [436, 207, 8], [466, 174, 15], [533, 113, 5], [568, 148, 6], [582, 84, 3], [631, 130, 7], [682, 176, 5], [731, 215, 9]]) {
    poly(pen, [[x - 3, 302], [x, y], [x + w, y - 4], [x + w + 3, 302]], '#462925bd');
    rect(x + w, y, 1.5, 277 - y, '#ffdf88a1');
  }
  // The low terraces are lost in shadow, with only the broken edges lit.
  tier(222, 288, 375, false);
  belt(227, 280, 17, 0.32);
  tier(255, 337, 435, false);
  belt(260, 327, 10, 0.35);
  for (let i = 0; i < 19; i += 1) {
    const x = 282 + i * 29;
    const y = 318 + roll() * 42;
    const s = (x - center) * 0.11;
    poly(pen, [[x + s, 423], [x, y], [x + 13, y], [x + s + 23, 423]], '#40282a');
    trail(pen, [[x, y + 34], [x, y], [x + 13, y], [x + s + 21, 408]], 2.5, '#d5936b30');
  }
  belt(290, 400, 46, 0.32);
  for (let i = 0; i < 65; i += 1) {
    const x = 254 + roll() * 570, y = 387 + roll() * 87;
    rect(x, y, 6 + roll() * 60, 2 + roll() * 20, ink([40, 29, 33], roll() * 0.54));
  }
  // The fractured west ramp and the recessed gate beneath the drum.
  poly(pen, [[239, 403], [283, 324], [368, 326], [306, 402]], '#633834');
  poly(pen, [[281, 392], [324, 353], [356, 353], [307, 392]], '#ffd08b70');
  poly(pen, [[467, 402], [468, 344], [501, 315], [544, 315], [544, 406]], '#42292a');
  trail(pen, [[481, 384], [481, 345], [504, 319], [532, 319]], 5, '#dda76f50');
  rect(511, 343, 19, 77, '#301e22');
  bloom(pen, 533, 21, 218, [74, 49, 44], 0.88, 0.78);
  for (const [x, y, w] of [[450, 16, 13], [479, 53, 24], [523, 84, 12], [607, -12, 19], [631, 35, 8]]) {
    wash(pen, x, y, w, 136 - y, ['#291e248c', '#a8634373', '#3d2729ad'], true);
  }
  bloom(pen, 695, 80, 115, [199, 91, 54], 0.27, 1.4);
  bloom(pen, 386, 240, 65, white, 0.34, 0.8);
  bloom(pen, 644, 210, 73, gold, 0.51, 1.2);
  bloom(pen, 540, 177, 141, [235, 121, 54], 0.28, 0.87);
  bloom(pen, 704, 230, 57, white, 0.33, 1.3);
  bloom(pen, 357, 392, 275, [173, 124, 84], 0.41, 0.43);
  bloom(pen, 721, 373, 220, [147, 116, 92], 0.49, 0.47);
  scuff(pen, 254, 0, 568, 455, 67, PI / 2, 0.28);
}

// Broken piers and fallen plates in front of the ring wall.
export function wreckage(pen, W, H) {
  layer(pen, W, H, 1104, 420, 180);
  const roll = dice(31);
  const stone = rgb('#432f31');
  const glint = rgb('#dda874');
  const ruin = (x, y, w, base) => {
    const h = base - y;
    const side = w * 0.29;
    wash(pen, x, y, w, h, ['#301f26', '#412a2c', '#372429', '#533737'], true);
    poly(pen, [[x + w, y], [x + w + side, y + 4], [x + w + side, base], [x + w, base]], '#291f26');
    for (let i = 0; i < 6; i += 1) {
      const d = roll() * w;
      const top = y - roll() ** 3 * w * 0.74;
      pen.fillStyle = ink(stone, 0.85);
      pen.fillRect(x + d, top, w * 0.13, base - top);
      pen.fillStyle = ink(glint, roll() * 0.24);
      pen.fillRect(x + d, top, 1.4, h * 0.81);
    }
    trail(pen, [[x, base], [x, y], [x + w, y]], 1.4, '#d5a07432');
  };
  for (const [x, y, w] of [[-31, 356, 36], [22, 287, 24], [47, 372, 28], [79, 311, 13], [98, 309, 42], [148, 397, 21], [207, 346, 32], [413, 350, 21], [600, 345, 25], [776, 367, 18], [815, 388, 19], [889, 301, 23], [912, 207, 12], [931, 267, 11], [969, 337, 31]]) {
    ruin(x, y, w, 498);
  }
  pen.fillStyle = '#372327';
  pen.fillRect(904, 200, 36, 14);
  wash(pen, -52, 403, 1104, 197, ['#422b2d00', '#3b292b', '#2a2027']);
  for (let i = 0; i < 57; i += 1) {
    const x = roll() * 1104 - 52;
    const y = 430 + roll() * 79;
    ruin(x, y - roll() * 43, 5 + roll() * 32, y + 13);
  }
  const slab = (x, y, w, rise, bright) => {
    const h = w * (0.06 + roll() * 0.13);
    const edge = [[x, y], [x + w, y + rise]];
    poly(pen, [...edge, [x + w - 9, y + rise + h], [x - 15, y + h * 0.7]], ink(blend(stone, glint, bright)));
    poly(pen, [[x - 15, y + h * 0.7], [x + w - 9, y + rise + h], [x + w - 9, y + rise + h + 4], [x - 15, y + h + 3]], '#211c22a8');
    trail(pen, edge, 0.8 + roll() * 2.2, ink(glint, bright + 0.15));
  };
  for (let i = 0; i < 190; i += 1) {
    const x = roll() * 1104 - 52, y = 443 + roll() * 157;
    const w = 8 + roll() * 91;
    slab(x, y, w, (roll() - 0.5) * w * 0.48, roll() ** 4 * 0.39);
  }
  slab(393, 473, 74, 18, 0.57);
  slab(461, 493, 83, -24, 0.45);
  slab(514, 509, 66, -31, 0.98);
  slab(589, 482, 96, 5, 0.34);
  slab(769, 463, 21, 7, 0.83);
  dab(pen, 537, 501, -0.46, 51, 8, [255, 230, 183], 0.03, 0.72);
  bloom(pen, 529, 503, 81, [236, 192, 124], 0.24, 0.48);
  bloom(pen, 131, 438, 232, [143, 77, 56], 0.40, 0.69);
  bloom(pen, 868, 452, 160, [157, 92, 55], 0.32, 0.9);
  wash(pen, -52, 516, 1104, 84, ['#24192000', '#291921bf']);
  scuff(pen, 0, 382, 1000, 198, 124, 0, 0.55);
}

///////////////
// The rest, one manner each
///////////////

// A stormy sea: a green wave with the light through it, a ship laid over by the wind.
function storm(pen, W, H) {
  const line = 0.46;
  const sun = [0.60, 0.30];
  const crests = [[0.50, 0.018, 17, 0.4], [0.555, 0.03, 11, 2.1], [0.63, 0.05, 7.4, 4.4], [0.76, 0.10, 4.4, 1.05], [0.93, 0.07, 6.1, 3.6]];
  const crest = (k, u) => { const [y, high, often, off] = crests[k]; const s = 0.5 + 0.5 * sin(u * often + off + 0.35 * sin(u * often * 2 + off)); return y - high * s ** 1.7 - 0.012 * noise(u * 30, k); };
  const at = (u, v) => {
    const d = hypot((u - sun[0]) * 1.5, v - sun[1]);
    if (v < crest(0, u)) {
      const roil = cloud(u * 4.5 + 2 * cloud(u * 3, v * 4, 2), v * 7 - u * 2.2, 5);
      const dark = blend(rgb('#141C24'), rgb('#6E7470'), smooth(0.32, 0.72, roil));
      const glow = blend(rgb('#C88A40'), rgb('#FFF0C0'), smooth(0.28, 0.03, d));
      return blend(dark, glow, clamp(exp(-d * 4.6) * 1.35 * (0.45 + roil)) );
    }
    let k = crests.length - 1;
    while (k > 0 && v < crest(k, u)) k -= 1;
    const top = crest(k, u);
    const next = k < crests.length - 1 ? crest(k + 1, u) : 1.05;
    const t = clamp((v - top) / max(0.02, next - top));
    const high = clamp((crests[k][0] - top) / crests[k][1]);
    const grain = cloud(u * 26 + v * 9, v * 44 - u * 12, 3);
    let c = blend(rgb('#12303A'), rgb('#040E14'), t);
    c = blend(c, rgb(k > 1 ? '#3FA488' : '#5E968A'), smooth(0.55, 0.0, t) * high * (0.55 + 0.6 * grain));
    c = blend(c, rgb('#CFF0B8'), smooth(0.16, 0.0, t) * high ** 2 * 0.7);
    c = blend(c, rgb('#FFE0A0'), exp(-abs(u - sun[0]) * 8) * smooth(0.62, 0.9, grain + 0.3 - t * 0.3) * (1 - k * 0.17));
    return add(c, [30, 34, 34], (grain - 0.5) * 1.6);
  };
  const way = (u, v) => {
    if (v < line) return -0.35 + (cloud(u * 5, v * 6, 2) - 0.5) * 3.2;
    let k = crests.length - 1;
    while (k > 0 && v < crest(k, u)) k -= 1;
    return atan2((crest(k, u + 0.01) - crest(k, u - 0.01)) * H, 0.02 * W);
  };
  cover(pen, W, H, at, { n: 700, l: 80, w: 24, way, seed: 11 });
  cover(pen, W, H, at, { n: 2700, l: 34, w: 8, way, seed: 12 });
  cover(pen, W, H, at, { n: 2400, l: 16, w: 4, way, seed: 13, box: [0, 0.4, 1, 1] });
  const roll = dice(14);
  bloom(pen, sun[0] * W, sun[1] * H, H * 0.42, [255, 226, 150], 0.5);
  // The rays, and rain driven across the dark side.
  for (let k = 0; k < 26; k += 1) {
    const a = 0.5 + roll() * 2.2;
    dab(pen, sun[0] * W + cos(a) * H * 0.2, sun[1] * H + sin(a) * H * 0.12, a, H * 0.24, 8, [255, 230, 170], 0, 0.07);
  }
  for (let k = 0; k < 150; k += 1) dab(pen, roll() * W * 0.42, roll() * H * 0.5, 1.95, 30 + roll() * 40, 1, [170, 184, 190], 0, 0.13);
  // The ship: a heeled hull, three masts, what is left of her canvas.
  pen.save();
  pen.translate(0.665 * W, 0.492 * H);
  pen.rotate(-0.30);
  const s = H * 0.0042;
  pen.scale(s, s);
  poly(pen, [[-30, -4], [-25, 6], [-18, 11], [20, 12], [30, 6], [37, -7], [26, -3], [-14, -2], [-22, -8], [-30, -10]], '#160E0A');
  trail(pen, [[-28, 0], [-10, 3], [20, 3], [32, -2]], 1.3, 'rgba(230,180,100,0.75)');
  trail(pen, [[33, -6], [52, -15]], 1.3, '#1C120C');
  for (const [x, h] of [[-17, 40], [2, 54], [20, 46]]) {
    trail(pen, [[x, 0], [x + 1, -h]], 1.6, '#1A110B');
    for (const f of [0.38, 0.64, 0.88]) trail(pen, [[x - 11 * (1.25 - f), -h * f], [x + 12 * (1.25 - f), -h * f - 1]], 0.9, '#1A110B');
    trail(pen, [[x, -h], [x - 15, -2]], 0.35, 'rgba(20,14,10,0.8)');
    trail(pen, [[x, -h], [x + 16, -2]], 0.35, 'rgba(20,14,10,0.8)');
  }
  for (const [x, y, w, h, c] of [[2, -47, 13, 12, '#F4DCA6'], [20, -41, 11, 12, '#D8B47A'], [2, -33, 17, 13, '#C89A62'], [-17, -34, 12, 10, '#A87A4C'], [20, -27, 15, 11, '#8E6844']]) {
    poly(pen, [[x - w * 0.5, y], [x + w * 0.5, y - 1], [x + w * 0.72, y + h * 0.5], [x + w * 0.5, y + h], [x + w * 0.1, y + h * 0.86], [x - w * 0.42, y + h]], c);
    trail(pen, [[x - w * 0.2, y + 1], [x - w * 0.05, y + h * 0.5], [x - w * 0.2, y + h * 0.9]], 1.4, 'rgba(60,34,18,0.4)');
  }
  poly(pen, [[36, -8], [51, -15], [22, -39]], '#B08656');
  trail(pen, [[2, -54], [8, -57], [14, -55], [19, -58]], 1.7, '#A02A1C');
  pen.restore();
  for (let k = 0; k < 90; k += 1) { const u = 0.575 + roll() * 0.18; dab(pen, u * W, (0.508 + roll() * 0.035 - (u - 0.66) * 0.10) * H, 0.05, 16, 4, blend(rgb('#2E5A5A'), rgb(roll() > 0.7 ? '#F4ECD0' : '#0C1E26'), roll()), 0.05, 0.9, 0.1); }
  // Foam: along each crest and torn off it down the wind, thick on the great wave, with its lace behind.
  for (let k = 0; k < crests.length; k += 1) {
    const many = [200, 320, 560, 1300, 760][k];
    for (let j = 0; j < many; j += 1) {
      const u = roll();
      const high = clamp((crests[k][0] - crest(k, u)) / crests[k][1]);
      if (roll() > high ** 1.4 + 0.10) continue;
      const lace = roll() ** 2.4 * crests[k][1] * 1.3;
      const c = blend(rgb('#FFF8E4'), rgb('#8FC4B6'), clamp(lace / crests[k][1] * 0.8 + roll() * 0.25));
      dab(pen, u * W, (crest(k, u) + lace - 0.004) * H, way(u, crest(k, u) + 0.01) + (roll() - 0.5) * 1.2, 3 + roll() ** 2 * (4 + k * 5), 1 + roll() * (0.8 + k * 0.45), c, (roll() - 0.45) * 0.3, 0.92, 0.1);
      if (roll() > 0.78) dab(pen, u * W + 20 * roll() + 6, (crest(k, u) - roll() * 0.05 * (1 + k * 0.3)) * H, -0.5, 6, 1.3, [255, 250, 236], 0, 0.5);
    }
  }
  age(pen, W, H, { glaze: 0.07, cracks: 90, edge: 0.42, seed: 15 });
}

// An old man in an old dark manner: long white hair, a stiff collar, a face come up out of the brown.
function portrait(pen, W, H) {
  const [fx, fy] = [0.405, 0.405];
  // The face as a height over the canvas, in canvas heights about the middle of the nose.
  const bumps = [
    [0.014, -0.045, -0.047, 0.03, 0.011], [0.014, 0.050, -0.047, 0.036, 0.011],       // brows
    [-0.026, -0.043, -0.018, 0.022, 0.016], [-0.028, 0.052, -0.018, 0.027, 0.017],     // sockets
    [0.012, -0.043, -0.014, 0.014, 0.009], [0.013, 0.052, -0.014, 0.017, 0.009],       // eyes in them
    [0.034, -0.005, -0.004, 0.011, 0.036], [0.046, -0.011, 0.042, 0.015, 0.016],       // the nose and its tip
    [0.014, -0.028, 0.051, 0.008, 0.008], [0.016, 0.013, 0.051, 0.010, 0.009],
    [-0.010, -0.006, 0.071, 0.012, 0.010],
    [0.011, -0.006, 0.084, 0.030, 0.006], [-0.016, -0.005, 0.0945, 0.034, 0.0032], [0.012, -0.005, 0.105, 0.022, 0.008],  // the mouth
    [-0.012, -0.004, 0.121, 0.024, 0.007], [0.022, -0.003, 0.147, 0.030, 0.018],       // the chin
    [0.014, -0.066, 0.022, 0.022, 0.022], [0.016, 0.082, 0.022, 0.030, 0.024],         // cheekbones
    [-0.012, -0.060, 0.078, 0.016, 0.030], [-0.018, 0.080, 0.080, 0.022, 0.034],
    [-0.010, -0.040, 0.066, 0.006, 0.026], [-0.011, 0.034, 0.066, 0.007, 0.028],       // folds from the nose
    [-0.006, -0.043, 0.004, 0.018, 0.004], [-0.007, 0.052, 0.005, 0.022, 0.004],       // bags under the eyes
    [-0.0018, 0, -0.088, 0.05, 0.0035], [-0.0016, 0.004, -0.106, 0.045, 0.0035], [-0.005, 0.0, -0.058, 0.004, 0.012],
  ];
  const height = (x, y) => {
    const q = 1 - ((x - 0.012) / 0.128) ** 2 - ((y + 0.006) / (y > 0 ? 0.190 : 0.172)) ** 2;
    if (q <= 0) return -1;
    let z = 0.115 * sqrt(q);
    for (const [k, bx, by, sx, sy] of bumps) {
      const p = ((x - bx) / sx) ** 2 + ((y - by) / sy) ** 2;
      if (p < 9) z += k * exp(-p * 0.5);
    }
    return z;
  };
  const flesh = ramp([[0, '#170B06'], [0.2, '#3E1D10'], [0.4, '#7E4426'], [0.58, '#B87648'], [0.76, '#E0AE7C'], [0.92, '#F6D9B0'], [1, '#FFF0D4']]);
  const grade = (x, y) => {
    const e = 0.0022;
    const z = height(x, y);
    const zx = (height(x + e, y) - z) / e;
    const zy = (height(x, y + e) - z) / e;
    return [zx, zy];
  };
  const face = (u, v) => {
    const x = (u * W) / H - fx;
    const y = v - fy;
    if (height(x, y) < 0) return null;
    const [zx, zy] = grade(x, y);
    const m = 1 / sqrt(1 + zx * zx + zy * zy);
    const lamp = clamp(((zx * 0.56 + zy * 0.46 + 0.69) * m + 0.16) / 1.16);
    const back = clamp((-zx * 0.8 + 0.1) * m) * 0.13;
    let c = flesh(0.06 + 0.90 * lamp + back);
    const near = (bx, by, s) => exp(-((x - bx) ** 2 + (y - by) ** 2) / (s * s));
    c = blend(c, rgb('#A8382A'), 0.30 * near(-0.066, 0.04, 0.032) + 0.28 * near(0.075, 0.04, 0.036) + 0.32 * near(-0.012, 0.05, 0.02));
    if (abs(y - 0.095) < 0.018 && abs(x + 0.005) < 0.042) c = blend(c, rgb('#8A2E24'), 0.45 * smooth(0.018, 0.006, abs(y - 0.095)));
    if (y > 0.07 && abs(y - 0.095) > 0.014) c = blend(c, rgb('#8A8478'), 0.16);
    return c;
  };
  const dark = (u, v) => {
    const d = hypot((u - 0.40) * 0.8, v - 0.36);
    const n = cloud(u * 6, v * 6, 3);
    return blend(blend(rgb('#6A4A26'), rgb('#120A06'), smooth(0.08, 0.62, d + (u - 0.4) * 0.35)), rgb('#2A2A18'), n * 0.4);
  };
  const roll = dice(41);
  cover(pen, W, H, dark, { n: 420, l: 70, w: 34, way: (u, v) => atan2(v - 0.4, u - 0.5) + PI / 2, seed: 42, bristle: 0.1 });
  // The coat: black, a little blue where the window finds the shoulder and the lapel.
  const coat = (u, v) => {
    const x = (u * W) / H - 0.40;
    const top = 0.655 + 0.62 * abs(x) ** 1.45 + 0.03 * smooth(0.12, 0.3, abs(x));
    if (v < top) return null;
    const edge = smooth(0.09, 0, v - top);
    const fold = cloud(x * 14 + v * 7, v * 9 - x * 5, 3);
    return blend(blend(rgb('#0E0C10'), rgb('#4A4856'), (x < 0 ? 0.75 : 0.22) * edge + smooth(0.55, 0.8, fold) * (x < 0.05 ? 0.35 : 0.10)), rgb('#2A1408'), 0.25);
  };
  const drape = (u, v) => { const x = (u * W) / H - 0.40; return Math.sign(x || 1) * (0.9 - v * 0.2); };
  cover(pen, W, H, coat, { n: 900, l: 46, w: 13, way: drape, seed: 43, box: [0, 0.6, 1, 1.02] });
  const P = (x, y) => [(x + fx) * H, (y + fy) * H];
  // Lapels, a dark waistcoat, the cravat and the stiff points of the collar.
  poly(pen, [P(-0.07, 0.235), P(0.012, 0.45), P(0.10, 0.235)], '#2A1C14');
  for (let k = 0; k < 130; k += 1) {
    const t = roll();
    const s = roll() * 2 - 1;
    const [x, y] = P(s * 0.062 * (1 - t) + 0.013, 0.25 + t * 0.20);
    dab(pen, x, y, 1.5 + s * 0.4, 16, 4, blend(rgb('#5A3A22'), rgb('#1A100C'), clamp(0.5 + s * 0.5 + roll() * 0.3)), 0, 0.9, 0.15);
  }
  for (const s of [-1, 1]) {
    poly(pen, [P(s * 0.075 + 0.01, 0.215), P(s * 0.135 + 0.01, 0.25), P(s * 0.165 + 0.01, 0.31), P(s * 0.125 + 0.01, 0.33), P(s * 0.13 + 0.01, 0.37), P(0.012, 0.55), P(s * 0.06 + 0.01, 0.33)], s < 0 ? '#2C2A34' : '#121016');
    for (let k = 0; k < 150; k += 1) {
      const t = roll();
      const r = roll();
      const [x, y] = P(s * mix(0.066 * (1 - t), 0.148 * (1 - t) + 0.012, r) + 0.012, 0.235 + t * 0.29);
      dab(pen, x, y, PI / 2 + s * 0.38, 20, 4.4, blend(rgb(s < 0 ? '#6E6C80' : '#34323E'), rgb('#0C0A0E'), clamp(r * 0.55 + t * 0.35 + (roll() - 0.5) * 0.5)), 0, 0.85, 0.12);
    }
  }
  // The neck, in the head's shadow, then the linen.
  for (let k = 0; k < 90; k += 1) { const [x, y] = P(-0.05 + roll() * 0.12, 0.165 + roll() * 0.05); dab(pen, x, y, 1.5, 14, 6, blend(rgb('#6A3A20'), rgb('#1E0E08'), roll()), 0, 0.95); }
  for (let k = 0; k < 340; k += 1) {
    const t = roll() * 2 - 1;
    const r = roll();
    const [x, y] = P(t * 0.082 + 0.008, 0.205 + r * 0.045 + 0.02 * (1 - t * t));
    dab(pen, x, y, t * 0.5 + (roll() - 0.5) * 0.3, 14, 4.2, blend(rgb('#FFF6E0'), rgb('#6E6250'), clamp(0.12 + (t + 0.6) * 0.42 + r * 0.25 + (roll() - 0.5) * 0.25)), 0.1, 0.95, 0.12);
  }
  for (const s of [-1, 1]) poly(pen, [P(s * 0.03 + 0.008, 0.222), P(s * 0.088 + 0.006, 0.185), P(s * 0.09 + 0.008, 0.245), P(s * 0.045 + 0.008, 0.262)], s < 0 ? '#F4E8CC' : '#A89880');
  for (let k = 0; k < 150; k += 1) {
    const t = roll() * 2 - 1;
    const [x, y] = P(t * 0.052 + 0.010, 0.262 + roll() * 0.026);
    dab(pen, x, y, t * 0.9, 13, 5, blend(rgb('#7E88A0'), rgb('#141420'), clamp(0.25 + t * 0.5 + roll() * 0.4)), 0.1, 0.95, 0.2);
  }
  bloom(pen, ...P(0.010, 0.278), 5, [255, 220, 140], 1);
  // The hair behind the head, then the face, then the locks that fall over it.
  const crown = (a, out) => P(0.012 + cos(a) * 0.140 * out, -0.030 + sin(a) * 0.175 * out);
  const lock = (n, from, to, low, high, seedy) => {
    for (let k = 0; k < n; k += 1) {
      const a = from + (to - from) * roll();
      const out = low + (high - low) * roll();
      const [x, y] = crown(a, out);
      const side = cos(a);
      const light = clamp(0.62 - side * 0.55 - (sin(a) > 0 ? 0.12 : 0) + (roll() - 0.5) * 0.7);
      dab(pen, x, y, a + PI / 2 + (side < 0 ? 0.25 : -0.25) * (sin(a) > -0.4 ? 1 : 0.2) + (roll() - 0.5) * 0.3, 26 + roll() * 20, 1.2 + roll() * 2.6, blend(rgb('#3A2A1C'), rgb(seedy), light), side < 0 ? -0.16 : 0.16, 0.92, 0.15);
    }
  };
  lock(900, PI - 0.62, TAU + 0.62, 0.86, 1.2, '#F4EAD2');
  cover(pen, W, H, face, { n: 1300, l: 15, w: 9, way: (u, v) => { const [p, q] = grade((u * W) / H - fx, v - fy); return atan2(q, p) + PI / 2; }, seed: 44, bristle: 0, sway: 0.5, tone: 0.05, box: [0.3, 0.2, 0.72, 0.63] });
  cover(pen, W, H, face, { n: 6400, l: 6, w: 3, way: (u, v) => { const [p, q] = grade((u * W) / H - fx, v - fy); return atan2(q, p) + PI / 2; }, seed: 45, bristle: 0, sway: 0.4, tone: 0.025, alpha: 0.8, box: [0.32, 0.21, 0.70, 0.62] });
  // The eyes: lids, wet whites in shade, a dark iris and the window's light in each.
  for (const [ex, wide, dim] of [[-0.043, 0.0175, 1], [0.052, 0.0205, 0.72]]) {
    const [x, y] = P(ex, -0.0135);
    const w = wide * H;
    pen.save();
    pen.beginPath();
    pen.moveTo(x - w, y + 1);
    pen.quadraticCurveTo(x - w * 0.1, y - w * 0.72, x + w, y + 1.5);
    pen.quadraticCurveTo(x, y + w * 0.52, x - w, y + 1);
    pen.closePath();
    pen.fillStyle = ink(lit(rgb('#C8B49C'), dim));
    pen.fill();
    pen.clip();
    pen.fillStyle = '#1E2A38';
    pen.beginPath();
    pen.arc(x - w * 0.12, y - 0.6, w * 0.54, 0, TAU);
    pen.fill();
    pen.fillStyle = '#080606';
    pen.beginPath();
    pen.arc(x - w * 0.12, y - 0.6, w * 0.26, 0, TAU);
    pen.fill();
    trail(pen, [[x - w, y - w * 0.18], [x - w * 0.1, y - w * 0.46], [x + w, y - w * 0.1]], 5, 'rgba(30,14,8,0.6)');
    pen.restore();
    pen.fillStyle = 'rgba(255,252,240,0.95)';
    pen.beginPath();
    pen.arc(x - w * 0.27, y - w * 0.17, 1.35, 0, TAU);
    pen.fill();
    pen.lineCap = 'round';
    pen.strokeStyle = 'rgba(34,16,10,0.92)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(x - w * 1.05, y + 1);
    pen.quadraticCurveTo(x - w * 0.1, y - w * 0.8, x + w * 1.1, y + 2);
    pen.stroke();
    pen.strokeStyle = 'rgba(70,32,18,0.6)';
    pen.lineWidth = 1.3;
    pen.beginPath();
    pen.moveTo(x - w * 1.05, y - w * 0.34);
    pen.quadraticCurveTo(x - w * 0.1, y - w * 1.2, x + w * 1.15, y - w * 0.2);
    pen.moveTo(x - w * 0.9, y + w * 0.62);
    pen.quadraticCurveTo(x, y + w * 1.05, x + w, y + w * 0.5);
    pen.stroke();
    for (let k = 0; k < 44; k += 1) {
      const t = roll() * 2 - 1;
      const inner = ex < 0 ? t : -t;
      dab(pen, x + t * w * 1.35, y - w * (1.5 - 0.28 * inner) - (1 - t * t) * 3 + (roll() - 0.5) * 5, (ex < 0 ? PI : 0) - (ex < 0 ? -0.35 : 0.35) * (0.4 - inner), 9, 1.5, blend(rgb('#5A4634'), rgb('#EDE2CC'), clamp(roll() * dim + 0.1)), 0.1, 0.9);
    }
  }
  trail(pen, [P(-0.037, 0.0945), P(-0.02, 0.0925), P(-0.005, 0.0945), P(0.012, 0.0925), P(0.032, 0.0955)], 1.8, 'rgba(52,16,12,0.85)');
  for (const x of [-0.021, 0.004]) bloom(pen, ...P(x, 0.0585), 5, [40, 14, 8], 0.9, 0.55);
  bloom(pen, ...P(-0.016, 0.037), 6, [255, 246, 226], 0.75);
  bloom(pen, ...P(-0.045, -0.095), 26, [255, 236, 206], 0.35, 0.6);
  lock(260, PI + 0.28, TAU - 0.5, 0.88, 1.05, '#FFF8E6');
  for (let k = 0; k < 150; k += 1) { const s = roll() > 0.4 ? -1 : 1; const [x, y] = P(0.012 + s * (0.118 + roll() * 0.05), 0.06 + roll() * 0.115); dab(pen, x, y, PI / 2 + s * (roll() - 0.25) * 0.9, 20 + roll() * 16, 0.9 + roll(), blend(rgb(s < 0 ? '#F4EAD2' : '#A09078'), rgb('#4A3A28'), roll() * 0.8), (roll() - 0.5) * 0.5, 0.85); }
  lock(170, PI - 0.55, PI + 0.3, 0.90, 1.12, '#FFFAEA');
  lock(150, -0.35, 0.55, 0.92, 1.12, '#9A8A70');
  age(pen, W, H, { glaze: 0.14, cracks: 210, edge: 0.6, seed: 46 });
}

// Fruit, bread-table silver and glass out of the dark, each thing rounded by one low light; and what
// a traveller has in his pockets.
function still(pen, W, H) {
  const A = W / H;
  const L = (() => { const v = [-0.62, -0.55, 0.56]; const m = hypot(...v); return v.map((x) => x / m); })();
  const things = [];
  const ball = (x, y, r, base, o = {}) => things.push({ x, y, r, sy: 1, base: rgb(base), gloss: 0.5, ...o });
  const table = 0.70;
  // Grapes, back to front, spilling off the plate's right.
  const roll = dice(51);
  for (let k = 0; k < 34; k += 1) {
    const t = k / 33;
    ball(0.92 + 0.13 * sin(k * 2.4) * (1 - t * 0.35) + t * 0.10, 0.52 + 0.20 * t + 0.045 * cos(k * 1.9), 0.030 + 0.004 * roll(), roll() > 0.35 ? '#4A1E3A' : '#6E2A44', { gloss: 1, bloomy: 1 });
  }
  ball(0.60, 0.555, 0.088, '#B8281A', { gloss: 0.8, streak: '#E0A040' });
  ball(0.76, 0.60, 0.082, '#C8A032', { gloss: 0.45, streak: '#A85A20', sy: 1.04 });
  ball(0.695, 0.475, 0.078, '#D8701E', { gloss: 0.5, pores: 1 });
  const plate = [0.70, 0.695, 0.27, 0.045];
  const hit = (x, y) => {
    for (let k = things.length - 1; k >= 0; k -= 1) {
      const o = things[k];
      const dx = (x - o.x) / o.r;
      const dy = (y - o.y) / (o.r * o.sy);
      const q = dx * dx + dy * dy;
      if (q < 1) return [o, dx, dy, sqrt(1 - q)];
    }
    return null;
  };
  // The banana: how far along its arc, and across it.
  const bend = (x, y) => {
    const cx = 0.43;
    const cy = 0.47;
    const a = atan2(y - cy, x - cx);
    const d = hypot(x - cx, y - cy);
    const t = (a - 0.10) / (2.42 - 0.10);
    const wide = 0.034 * sqrt(clamp(sin(clamp(t) * PI) * 3.2, 0, 1)) + 0.006;
    return [t, (d - 0.235) / wide, a];
  };
  const at = (u, v) => {
    const x = u * A;
    const y = v;
    const [t, s, a] = bend(x, y);
    if (t > -0.02 && t < 1.02 && abs(s) < 1) {
      const nz = sqrt(1 - s * s);
      const k = max(0, cos(a) * s * L[0] + sin(a) * s * L[1] + nz * L[2]);
      let c = blend(rgb('#3A2408'), rgb('#F2C832'), clamp(0.12 + k * 1.05));
      if (abs(s + 0.15) < 0.12) c = lit(c, 1.12);
      c = blend(c, rgb('#5A3A12'), smooth(0.56, 0.72, cloud(x * 60, y * 60, 2)) * 0.6);
      if (t < 0.05 || t > 0.95) c = blend(c, rgb('#2E1C0A'), 0.8);
      return c;
    }
    const got = hit(x, y);
    if (got) {
      const [o, nx, ny, nz] = got;
      const k = max(0, nx * L[0] + ny * L[1] + nz * L[2]);
      let base = o.base;
      if (o.streak) base = blend(base, rgb(o.streak), smooth(0.45, 0.7, cloud(atan2(ny, nx) * 5 + 9, nz * 3, 3)) * 0.75);
      if (o.pores) base = lit(base, 0.86 + 0.28 * noise(x * 150, y * 150));
      let c = lit(base, 0.10 + 1.22 * k);
      c = add(c, [46, 26, 12], max(0, nx * 0.6 + ny * 0.7) * 0.9);                    // the table's light come back up into the shade
      if (o.bloomy) c = blend(c, rgb('#A8A0C0'), 0.26 * k);
      const g = max(0, 2 * k * nz - L[2]);
      return add(c, [255, 240, 214], o.gloss * (g ** 14) * 0.95);
    }
    const px = (x - plate[0]) / plate[2];
    const py = (y - plate[1]) / plate[3];
    const pd = hypot(px, py);
    if (pd < 1) {
      const rim = pd > 0.80;
      return blend(rgb('#231F1C'), rgb('#D8D2C4'), clamp((rim ? 0.62 : 0.26) - px * 0.42 + (rim ? -py * 0.35 : 0.1 * py) + (noise(x * 40, y * 90) - 0.5) * 0.18));
    }
    if (y > table) {
      if (y > 0.905) return lit(rgb('#2A1408'), 0.7 + 0.5 * noise(x * 6, y * 50));
      const grain = cloud(x * 3, y * 60, 3);
      const under = exp(-(((x - 0.76) / 0.30) ** 2) - ((y - 0.755) / 0.04) ** 2) + 0.8 * exp(-(((x - 0.40) / 0.2) ** 2) - ((y - 0.735) / 0.026) ** 2) + 0.7 * exp(-(((x - 1.17) / 0.1) ** 2) - ((y - 0.80) / 0.03) ** 2);
      return lit(blend(rgb('#8A5228'), rgb('#4E2810'), grain), clamp(1.3 - x * 0.62, 0.22, 1.3) * (1 - 0.8 * clamp(under)));
    }
    const wall = blend(rgb('#4A3A20'), rgb('#0C0806'), smooth(0.0, 1.0, x * 0.85 + (0.6 - y) * 0.35 + (cloud(x * 4, y * 4, 3) - 0.5) * 0.4));
    return wall;
  };
  const way = (u, v) => {
    const x = u * A;
    const [t, s, a] = bend(x, v);
    if (t > 0 && t < 1 && abs(s) < 1) return a + PI / 2;
    const got = hit(x, v);
    if (got) return atan2(got[2], got[1]) + PI / 2;
    return v > table ? 0 : -0.8;
  };
  cover(pen, W, H, at, { n: 600, l: 46, w: 20, way, seed: 52, bristle: 0.08 });
  cover(pen, W, H, at, { n: 2400, l: 16, w: 6.5, way, seed: 53, bristle: 0.06, tone: 0.05 });
  cover(pen, W, H, at, { n: 9000, l: 4.6, w: 3, way, seed: 54, bristle: 0, sway: 0.15, tone: 0.03, box: [0.12, 0.36, 0.88, 0.76] });
  // Each fruit rounded once more under a thin glaze: its light, and its shade.
  for (const o of things) {
    const [x, y, r] = [o.x * H, o.y * H, o.r * H];
    const g = pen.createRadialGradient(x - r * 0.36, y - r * 0.36, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,236,190,0.20)');
    g.addColorStop(0.5, 'rgba(60,20,10,0)');
    g.addColorStop(1, 'rgba(12,4,4,0.62)');
    pen.fillStyle = g;
    pen.beginPath();
    pen.ellipse(x, y, r, r * o.sy, 0, 0, TAU);
    pen.fill();
  }
  cover(pen, W, H, (u, v) => { const [t, s] = bend(u * A, v); return t > 0 && t < 1 && abs(s) < 0.97 ? at(u, v) : null; }, { n: 5200, l: 6, w: 3.2, way, seed: 56, bristle: 0, sway: 0.12, tone: 0.03, box: [0.15, 0.48, 0.55, 0.78] });
  const X = (x) => x * H;
  // Stalks and a leaf of the vine.
  trail(pen, [[X(0.60), X(0.475)], [X(0.606), X(0.452)], [X(0.618), X(0.44)]], 3, '#2A180A');
  trail(pen, [[X(0.94), X(0.50)], [X(0.90), X(0.44)], [X(0.845), X(0.40)]], 3.2, '#5A3C1A');
  trail(pen, [[X(0.937), X(0.498)], [X(0.898), X(0.438)], [X(0.843), X(0.398)]], 1, '#C89A58');
  for (let k = 0; k < 90; k += 1) {
    const a = (k / 90) * TAU;
    const r = X(0.066) * (0.62 + 0.38 * abs(cos(a * 2.5)));
    dab(pen, X(0.985) + cos(a) * r * 0.55, X(0.445) + sin(a) * r * 0.5, a, r * 0.9, 5, blend(rgb('#8A9A3A'), rgb('#1C2A10'), clamp(0.5 + cos(a - 0.6) * 0.5 + roll() * 0.2)), 0.1, 0.95, 0.15);
  }
  for (let k = 0; k < 5; k += 1) { const a = -2.6 + k * 0.63 * 2; trail(pen, [[X(0.985), X(0.445)], [X(0.985) + cos(a) * X(0.05), X(0.445) + sin(a) * X(0.045)]], 1.1, 'rgba(210,210,130,0.7)'); }
  // The tall glass, half full of white wine: what it takes from the dark, its two windows, its rim.
  const gx = X(1.17);
  const [gt, gm] = [X(0.27), X(0.56)];
  const wide = X(0.076);
  const wine = pen.createLinearGradient(gx - wide, 0, gx + wide, 0);
  wine.addColorStop(0, 'rgba(214,190,96,0.75)');
  wine.addColorStop(0.3, 'rgba(120,96,30,0.55)');
  wine.addColorStop(0.75, 'rgba(70,56,18,0.55)');
  wine.addColorStop(1, 'rgba(232,206,110,0.8)');
  const bowl = (from) => {
    pen.beginPath();
    for (let i = 0; i <= 20; i += 1) { const t = i / 20; const y = mix(from, gm, t); const f = (y - gt) / (gm - gt); pen.lineTo(gx - wide * (0.82 + 0.4 * sin(f * 2.2)) * sqrt(max(0, 1 - max(0, f - 0.55) ** 2 / 0.2025)), y); }
    for (let i = 20; i >= 0; i -= 1) { const t = i / 20; const y = mix(from, gm, t); const f = (y - gt) / (gm - gt); pen.lineTo(gx + wide * (0.82 + 0.4 * sin(f * 2.2)) * sqrt(max(0, 1 - max(0, f - 0.55) ** 2 / 0.2025)), y); }
    pen.closePath();
  };
  bowl(gt);
  pen.fillStyle = 'rgba(150,160,130,0.13)';
  pen.fill();
  pen.strokeStyle = 'rgba(214,220,196,0.5)';
  pen.lineWidth = 1.4;
  pen.stroke();
  bowl(mix(gt, gm, 0.42));
  pen.fillStyle = wine;
  pen.fill();
  pen.lineWidth = 1.4;
  for (const [y, w, c] of [[gt, 0.82, 'rgba(240,244,226,0.8)'], [mix(gt, gm, 0.42), 1.13, 'rgba(250,230,150,0.75)']]) { pen.strokeStyle = c; pen.beginPath(); pen.ellipse(gx, y, wide * w, wide * 0.17, 0, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 40; k += 1) {
    const t = k / 40;
    const w = 6 + 26 * smooth(0.75, 1, t) + 5 * (k % 7 < 3 ? 1 : 0) * (1 - t);
    trail(pen, [[gx - w, gm + t * X(0.215)], [gx, gm + t * X(0.215) + w * 0.12], [gx + w, gm + t * X(0.215)]], 3.2, ink(blend(rgb('#8E9A62'), rgb('#20280F'), 0.35 + 0.5 * sin(k * 1.7) ** 2), 0.75));
  }
  trail(pen, [[gx - wide * 0.72, gt + 14], [gx - wide * 0.9, mix(gt, gm, 0.45)], [gx - wide * 0.82, mix(gt, gm, 0.72)]], 5, 'rgba(255,252,236,0.75)');
  trail(pen, [[gx + wide * 0.78, mix(gt, gm, 0.5)], [gx + wide * 0.7, mix(gt, gm, 0.8)]], 2.4, 'rgba(255,240,190,0.6)');
  pen.fillStyle = 'rgba(255,253,240,0.92)';
  pen.fillRect(gx - wide * 0.6, mix(gt, gm, 0.5), 5, 15);
  // A paper bag, open, and the sweets tipped out of it.
  const bag = [[0.13, 0.80], [0.115, 0.625], [0.14, 0.60], [0.175, 0.622], [0.205, 0.598], [0.245, 0.618], [0.275, 0.606], [0.268, 0.80]].map(([x, y]) => [X(x), X(y)]);
  poly(pen, bag, '#8A8272');
  for (let k = 0; k < 420; k += 1) {
    const t = roll();
    const s = roll();
    const crease = noise(t * 7 + s * 1.5, s * 2.4);
    dab(pen, X(0.13 + 0.134 * t), X(0.64 + 0.145 * s), 1.52 + (crease - 0.5) * 0.7, 15, 4.4, blend(rgb('#F0E8D2'), rgb('#5A5040'), clamp(t * 0.8 + (crease - 0.5) * 0.9)), 0.04, 0.8);
  }
  poly(pen, [[0.135, 0.624], [0.165, 0.636], [0.205, 0.622], [0.262, 0.626], [0.24, 0.612], [0.205, 0.606], [0.172, 0.622], [0.142, 0.608]].map(([x, y]) => [X(x), X(y)]), '#2A2018');
  for (const [x, y, c, a] of [[0.325, 0.80, '#D8341E', 0.3], [0.365, 0.835, '#3E9A3A', 1.7], [0.42, 0.812, '#F0A21E', -0.4], [0.30, 0.85, '#8A3A9A', 0.9], [0.475, 0.842, '#E0506A', 0.1], [0.19, 0.616, '#D8341E', 1.3], [0.225, 0.614, '#F0C41E', 1.5]]) {
    pen.save();
    pen.translate(X(x), X(y));
    pen.rotate(a);
    const r = X(0.0125);
    if (y > 0.7) { pen.fillStyle = 'rgba(20,8,2,0.55)'; pen.beginPath(); pen.ellipse(3, 5, r * 1.9, r * 1.1, 0, 0, TAU); pen.fill(); }
    for (const [dx, dy, k] of [[-1.15, 0, 0.72], [0, 0, 1], [0.95, 0.55, 0.45], [0.95, -0.55, 0.45], [0.1, 0.95, 0.4], [0.1, -0.95, 0.4]]) {
      pen.fillStyle = ink(lit(rgb(c), 0.8));
      pen.beginPath();
      pen.arc(dx * r, dy * r, k * r, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = ink(blend(rgb(c), [255, 255, 255], 0.35), 0.8);
    pen.beginPath();
    pen.ellipse(-r * 0.2, -r * 0.35, r * 0.75, r * 0.4, 0, 0, TAU);
    pen.fill();
    pen.restore();
    bloom(pen, X(x) - 3, X(y) - 4, 4, [255, 255, 246], 0.9);
  }
  // A half-peeled lemon on the table's edge, its rind hanging in a curl.
  const [lx, ly] = [X(0.93), X(0.795)];
  bloom(pen, lx + 10, ly + 20, 54, [10, 4, 0], 0.75, 0.35);
  for (let k = 0; k < 150; k += 1) { const a = roll() * TAU; const r = sqrt(roll()); dab(pen, lx + cos(a) * r * 34, ly + sin(a) * r * 25, a + PI / 2, 11, 5, blend(rgb('#FFE24A'), rgb('#6A4208'), clamp(0.35 + r * (cos(a - 0.7)) * 0.75)), 0.1, 0.95, 0.08); }
  pen.fillStyle = '#F6EFC8';
  pen.beginPath();
  pen.ellipse(lx - 7, ly - 2, 22, 20, 0.2, 0, TAU);
  pen.fill();
  for (let k = 0; k < 10; k += 1) { const a = (k / 10) * TAU; poly(pen, [[lx - 7, ly - 2], [lx - 7 + cos(a - 0.24) * 17, ly - 2 + sin(a - 0.24) * 16], [lx - 7 + cos(a + 0.24) * 17, ly - 2 + sin(a + 0.24) * 16]], k % 3 ? '#E8C848' : '#FFE98A'); }
  const curl = Array.from({ length: 40 }, (_, i) => { const t = i / 39; return [lx - 22 - 16 * sin(t * 7) * (1 - t * 0.3) - 6 * t, ly + 10 + t * X(0.13)]; });
  trail(pen, curl, 11, '#A87A18');
  trail(pen, curl.map(([x, y]) => [x - 1.5, y - 1]), 7, '#F0CC3A');
  trail(pen, curl.map(([x, y], i) => [x + 3 * cos(i * 0.4), y]), 2, 'rgba(255,248,210,0.8)');
  bloom(pen, lx - 14, ly - 9, 9, [255, 255, 240], 0.7);
  age(pen, W, H, { glaze: 0.08, cracks: 150, edge: 0.55, seed: 55 });
}

// Drag flecks of the wet paint across its edges. Take the colours once, before
// dragging them, so a long stroke never picks up the end of the previous one.
function dragPaint(pen, W, H, seed, length, bottom = 1) {
  const { width, height } = pen.canvas ?? {};
  if (!width || !height) return;
  const pixels = pen.getImageData?.(0, 0, width, height)?.data;
  if (!pixels) return;
  const roll = dice(seed);
  const green = (x, y) => pixels[(y * width + x) * 4 + 1];
  pen.save();
  pen.lineCap = 'butt';
  for (let k = 0; k < width * height * bottom / 52; k += 1) {
    const x = 3 + floor(roll() * (width - 6)), y = 3 + floor(roll() * (height * bottom - 6));
    const i = (y * width + x) * 4;
    const c = [pixels[i], pixels[i + 1], pixels[i + 2]];
    const dx = green(x + 3, y) - green(x - 3, y);
    const dy = green(x, y + 3) - green(x, y - 3);
    const angle = atan2(dx, -dy) + (roll() - 0.5) * 0.85;
    dab(pen, x * W / width, y * H / height, angle, length * (0.25 + roll()), 1.3 + roll() * 3.7,
      lit(c, 0.78 + roll() * 0.44), (roll() - 0.5) * 0.39, 0.68, 0.32);
  }
  pen.restore();
}

// Pull a loaded brush through a series of bends. The bristles follow the same curve,
// running dry at different places and picking up some of the colour underneath.
function sweep(pen, roll, knots, width, palette) {
  const colors = palette.map(rgb);
  const path = [];
  for (let i = 1; i < knots.length; i += 1) {
    const a = knots[max(0, i - 2)], b = knots[i - 1], c = knots[i], d = knots[min(i + 1, knots.length - 1)];
    const steps = Math.ceil(hypot(c[0] - b[0], c[1] - b[1]) / 6);
    for (let j = 0; j < steps; j += 1) {
      const t = j / steps;
      path.push(b.map((v, k) => mix(v, c[k], t * t * (3 - 2 * t))
        + t * (1 - t) * ((1 - t) * (c[k] - a[k]) - t * (d[k] - v)) / 2));
    }
  }
  path.push(knots.at(-1));
  const spine = path.map(([x, y], i) => {
    const [x0, y0] = path[max(i - 1, 0)], [x1, y1] = path[min(path.length - 1, i + 1)];
    const angle = atan2(y1 - y0, x1 - x0);
    const w = width * (0.94 + 0.21 * sin(i * 0.18)) * min(1, (i + 2) / 7, (path.length + 1 - i) / 7);
    return [x, y, -sin(angle) * w, cos(angle) * w];
  });
  pen.lineJoin = 'round';
  for (let k = 0; k < width * 0.72; k += 1) {
    const offset = roll() - 0.5;
    const thin = k > width * 0.42;
    for (let i = 0; i < path.length - 1;) {
      const length = 3 + floor(roll() * 7);
      const points = spine.slice(i, i + length).map(([x, y, dx, dy], j) => {
        const s = offset + 0.09 * sin(j * 0.6 + k) + 0.11 * (roll() - 0.5);
        return [x + dx * s, y + dy * s];
      });
      const c = colors[floor(roll() * colors.length)];
      trail(pen, points, thin ? 0.8 + roll() * 2 : 4 + roll() * 5, ink(lit(c, 0.8 + roll() * 0.4), thin ? 0.72 : 0.87));
      i += length - 1 + floor(roll() * 3);
    }
  }
}

// The Pandorica Opens. Four pieces of the box around a single point of light.
function burst(pen, W, H) {
  const roll = dice(63);
  const [cx, cy] = [280, 397];
  const deep = rgb('#100B19'), blue = rgb('#414269');
  const gold = ['#9D5825', '#D69A45', '#DBAD67', '#FFD68A', '#C78A3C', '#8C5223', '#502919'];
  const light = ['#FFECB4', '#EAB15A', '#FFD17E', '#FFDF97'];
  const storm = ['#221C35', '#343358', '#585275', '#151025', '#896539'];
  const way = (u, v) => atan2(v * H - cy, u * W - cx) + 1.3 * smooth(0.18, 0.55, abs(v - 0.56));
  cover(pen, W, H, (u, v) => blend(deep, blue, cloud(u * 6, v * 9) ** 2),
    { n: 2400, l: 42, w: 10, way, seed: 61, tone: 0.32, bend: 0.17, bristle: 0.38 });
  // The outer turn runs on into a long stream of paint between the fragments.
  const coil = (x, y, r, end, hand, tail, colors = gold) => {
    const knots = Array.from({ length: 31 }, (_, i) => {
      const t = i / 30;
      const a = end + hand * (t - 1) * 8.8;
      const d = r * (0.1 + t * 0.9) * (0.97 + 0.05 * sin(a * 3));
      return [x + d * cos(a), y + d * sin(a)];
    });
    sweep(pen, roll, knots.concat(tail), r * 0.46, colors);
  };
  coil(61, 166, 89, -0.5, 1, [[177, 185], [215, 296]]);
  coil(200, 65, 98, 2.75, -1, [[105, -9]]);
  coil(338, 121, 73, 0.7, 1, [[352, 210], [302, 293], [286, 367]]);
  coil(451, 150, 57, 2.8, 1, [[390, 188], [347, 221]]);
  coil(445, 284, 67, 2.95, 1, [[364, 233], [332, 250], [294, 355]]);
  coil(560, 214, 76, 3.0, -1, [[521, 330], [513, 392], [467, 429], [385, 436], [311, 410]]);
  coil(85, 566, 96, 0.9, -1, [[207, 571], [261, 449]], storm);
  coil(458, 601, 116, 2.65, 1, [[311, 561], [300, 471]], storm);
  sweep(pen, roll, [[632, 418], [522, 464], [438, 471], [348, 431]], 43, gold);
  sweep(pen, roll, [[-22, 319], [76, 337], [147, 373], [263, 390]], 34, gold);
  sweep(pen, roll, [[171, 728], [134, 657], [156, 580], [242, 479]], 24, gold);
  // Bits of blue timber and ochre flung beyond the long rays.
  for (let i = 0; i < 86; i += 1) {
    const a = roll() * 3.3, r = 153 + roll() * 190;
    const tint = i % 4 ? storm[i % storm.length] : gold[i % gold.length];
    dab(pen, cx + cos(a) * r, cy + sin(a) * r, a + roll() * 0.25, 13 + roll() * 41,
      2 + roll() * 11, rgb(tint), 0.12, 0.8, 0.35);
  }

  // Broken planks, ridged along the grain, with torn ends facing the blast.
  pen.lineCap = 'butt';
  const plank = (x, y, w, h, angle, detail) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(angle);
    const l = -w / 2, r = w / 2, top = -h / 2;
    poly(pen, [[l, top], [r, top], [r, 0.31 * h], [0.3 * w, 0.23 * h], [0.21 * w, 0.54 * h],
      [0, 0.42 * h], [l * 0.6, 0.63 * h], [l, 0.36 * h]], '#17132C');
    for (let k = 0; k < w; k += 1) {
      const u = roll() - 0.5;
      dab(pen, u * w, (roll() - 0.55) * h * 0.74, PI / 2 + 0.09 * sin(k), h * 0.29, 4.8,
        blend(deep, blue, roll()), 0.06, 1, 0.32);
    }
    for (const side of [l, r]) {
      dab(pen, side, -h * 0.07, PI / 2, h * 0.86, 12, blue, 0.02, 1, 0.48);
      dab(pen, side - 3, -h * 0.13, PI / 2, h * 0.73, 2, rgb('#878099'), 0.03);
    }
    dab(pen, 0, top, 0, w + 9, 11, blue, 0.03, 1, 0.44);
    dab(pen, 0, top - 4, -0.02, w, 2, rgb('#C0A782'), 0.06);
    detail();
    pen.restore();
  };
  const windows = (w, h) => {
    for (const s of [-1, 1]) {
      const x = s * w * 0.25;
      pen.fillStyle = '#0D0916';
      pen.fillRect(x - w * 0.215, -h * 0.59, w * 0.43, h * 1.2);
      for (let i = -1; i <= 1; i += 1) for (const j of [-1, 1]) {
        dab(pen, x + i * w * 0.13 + roll() * 2, j * h * 0.25, PI / 2 + (roll() - 0.5) * 0.18,
          h * 0.39, w * 0.096, lit(rgb('#FFE09B'), 0.74 + roll() * 0.3), 0.05, 1, 0.22);
      }
      dab(pen, x, h * 0.62, 0, w * 0.42, 6, blue, 0.02, 1, 0.39);
    }
  };
  plank(249, 304, 132, 146, -0.06, () => {
    dab(pen, 0, -88, PI / 2, 16, 16, rgb('#EED89F'), 0, 1, 0.4);
    for (const [y, w, col] of [[-99, 22, blue], [-79, 99, blue], [-69, 146, blue], [-56, 135, deep]]) {
      dab(pen, 0, y, 0.025, w, 13, col, 0.03, 1, 0.38);
    }
    dab(pen, 0, -71, 0, 130, 4, rgb('#B79B74'), 0.02);
    windows(118, 42);
  });
  plank(106, 285, 79, 151, -0.69, () => {
    pen.fillStyle = '#D9AB69';
    pen.fillRect(-23, -48, 46, 55);
    for (let k = 0; k < 6; k += 1) for (const x of [-8, 7]) {
      dab(pen, x + roll() * 4 - 2, -40 + k * 7, roll() * 0.1, 7 + roll() * 9, 4, rgb('#533024'), 0.1, 0.9, 0.35);
    }
    dab(pen, 0, 28, 0, 56, 9, blue, 0.04, 1, 0.4);
  });
  plank(373, 370, 117, 107, 0.94, () => windows(105, 38));
  plank(244, 520, 146, 161, PI + 0.36, () => {
    for (const x of [-37, 37]) {
      trail(pen, [[x - 26, 26], [x - 26, -45], [x + 26, -45], [x + 26, 25]], 9, '#0E0B20');
      dab(pen, x, -9, 1.58, 60, 33, blue, 0.05, 0.8, 0.33);
    }
  });

  // Splinters of light in straight sheaves, brightest where they cross.
  for (const [a, reach, spread] of [[-2.94, 283, 0.16], [-2.43, 121, 0.07], [-1.09, 218, 0.13],
    [0.33, 259, 0.11], [0.84, 266, 0.08], [1.57, 104, 0.15], [2.04, 352, 0.13], [2.69, 180, 0.12], [3.08, 158, 0.09]]) {
    for (let k = 0; k < 75; k += 1) {
      const angle = a + (roll() - 0.5) * spread * 2;
      const d = roll() ** 1.4 * reach * 0.86;
      const length = 8 + roll() * min(65, d * 1.6);
      const colors = d < 58 || roll() > 0.6 ? light : gold;
      dab(pen, cx + d * cos(angle), cy + d * sin(angle), angle + 0.22 * (roll() - 0.5),
        length, 1.3 + roll() * 5, lit(rgb(colors[k % colors.length]), 0.74 + roll() * 0.39), 0.07, 0.92, 0.37);
    }
  }
  // A few heavy ridges carry the light all the way out from the centre.
  for (const [angle, reach] of [[-2.96, 186], [-1.09, 184], [0.33, 142], [2.04, 210]]) {
    for (let k = 0; k < 26; k += 1) {
      const a = angle + (roll() - 0.5) * 0.15;
      const d = (0.16 + roll() * 0.57) * reach;
      dab(pen, cx + d * cos(a), cy + d * sin(a), a + (roll() - 0.5) * 0.1,
        21 + roll() * 56, 1 + roll() * 4, rgb(light[k % 4]), 0.04, 0.76, 0.32);
    }
  }
  for (let k = 0; k < 160; k += 1) {
    const a = roll() * TAU, d = roll() ** 2 * 61;
    dab(pen, cx + cos(a) * d, cy + sin(a) * d, a, 13 + roll() * 31, 2 + roll() * 5,
      rgb(light[k % 4]), 0.08, 0.86, 0.34);
  }
  dragPaint(pen, W, H, 67, 16);
  age(pen, W, H, { glaze: 0.07, cracks: 64, edge: 0.34 });
}

// A night of stars over a sleeping valley, the wind drawn in the sky.
function stars(pen, W, H) {
  const A = W / H;
  const hills = (u) => 0.69 - 0.036 * sin(u * 8 + 0.4) - 0.015 * sin(u * 22) - 0.13 * smooth(0.64, 1, u);
  const slope = (u) => atan2(hills(u + 0.005) - hills(u - 0.005), A * 0.01);
  const moon = [620, 76, 68];
  const lamps = [[51, 79, 36], [163, 48, 27], [41, 221, 21], [159, 164, 21],
    [440, 44, 35], [523, 131, 29], [563, 245, 17], moon];
  const whirls = [[275, 154, 141, 1], [425, 261, 99, -1]];
  const way = (u, v) => {
    const x = u * W, y = v * H;
    const [wx, wy, radius, turn] = whirls[x < 366 ? 0 : 1];
    const dx = x - wx, dy = y - wy;
    if (hypot(dx, dy) < radius) return atan2(dy, dx) + turn * 1.4;
    return slope(u) * smooth(0.45, 0.7, v) + 0.33 * sin(u * 9 - v * 12);
  };
  const sky = (u, v) => {
    const rise = hills(u) - v;
    if (rise < -0.03) return null;
    const band = 0.5 + 0.5 * sin(v * 55 + 6 * cloud(u * 5, v * 4, 2) + 3 * sin(u * 8));
    const blue = blend(rgb('#203868'), rgb('#7396B4'), 0.55 * band + 0.45 * cloud(u * 6, v * 4, 3));
    const haze = blend(rgb('#C3C6B0'), rgb('#FFDF88'), 0.27 + band * 0.7);
    return blend(blue, haze, smooth(0.187, 0.063, rise));
  };
  cover(pen, W, H, sky, { n: 950, l: 54, w: 16, way, sway: 0.1, seed: 71, bristle: 0.22 });
  cover(pen, W, H, sky, { n: 4200, l: 25, w: 5.8, way, sway: 0.14, bend: 0.13, seed: 72, bristle: 0.26, tone: 0.13 });
  const wind = dice(75);
  const silver = ['#DDD5B4', '#A7B9BA', '#6889B3', '#B3C9D3', '#EBD7A0', '#92ABC3', '#596C94'];
  const shadow = ['#304572', '#233358', '#465E85', '#5D7D9B'];
  // One continuous ribbon turns back on itself, reversing direction in the second curl.
  const ribbon = [[274, 152], [285, 134], [314, 149], [311, 187], [265, 208], [219, 185], [207, 126],
    [258, 78], [325, 80], [369, 131], [372, 196], [350, 253], [366, 306], [415, 328], [471, 311],
    [488, 263], [465, 222], [421, 216], [392, 246], [404, 278], [435, 282], [449, 259], [432, 249]];
  sweep(pen, wind, ribbon, 79, shadow);
  sweep(pen, wind, ribbon, 46, silver);
  sweep(pen, wind, [[-20, 176], [71, 143], [145, 230], [219, 273], [293, 260], [343, 213]], 28, silver);
  sweep(pen, wind, [[181, 255], [241, 294], [309, 267], [386, 198], [456, 169], [524, 193], [614, 146]], 17, silver);
  sweep(pen, wind, [[-19, 331], [98, 283], [217, 316], [321, 332], [415, 367], [518, 321], [633, 246], [723, 209]], 26,
    ['#D6BD78', '#FAE8AB', '#DFDABE', '#9FB3BF']);
  // Wide soft haloes, with the paint laid tangentially around the hot centres.
  for (const [x, y, r] of lamps) {
    bloom(pen, x, y, r * 2.16, [255, 224, 134], 0.76);
    for (let k = 0; k < 150; k += 1) {
      const t = (1 - k / 150) ** 0.75;
      const a = wind() * TAU;
      const d = r * t * (0.82 + wind() * 0.55);
      const c = blend(rgb('#FFE190'), rgb('#DA9428'), 0.85 * (1 - t) + wind() * 0.12);
      dab(pen, x + cos(a) * d, y + sin(a) * d, a + 1.5, r * (0.17 + t * 0.4), 3.5 + r * 0.071,
        blend(c, rgb('#FDF3CC'), wind() * 0.47), -0.16, (1 - t) ** 1.8, 0.19);
    }
    bloom(pen, x, y, r * 0.43, [255, 248, 190], 0.64);
  }
  for (let k = 0; k < 60; k += 1) {
    const t = k / 59, a = -1.9 + t * 3.7;
    dab(pen, moon[0] + cos(a) * 26, moon[1] + sin(a) * 34, a + PI / 2, 14, 3 + 14 * sin(t * PI),
      blend(rgb('#FFDE74'), rgb('#DB8F31'), 0.25 + 0.55 * wind()), -0.1, 1, 0.2);
  }
  // The land: hills in long blue-green furrows, orchards in dabs, and the village.
  const land = (u, v) => {
    if (v < hills(u)) return null;
    const t = v - hills(u);
    const furrow = 0.5 + 0.5 * sin(t * 120 + 7 * sin(u * 7));
    const bush = cloud(u * 15, v * 19, 3);
    let c = blend(rgb('#0E2450'), rgb('#3E7A9A'), furrow * 0.7);
    c = blend(c, rgb(bush > 0.5 ? '#4A6A2E' : '#122414'), smooth(0.05, 0.14, t) * 0.85);
    return blend(c, rgb('#0A1630'), smooth(0.2, 0.36, t) * 0.4);
  };
  cover(pen, W, H, land, { n: 2100, l: 22, w: 6, way: slope, seed: 73, bristle: 0.25, tone: 0.16, box: [0, 0.52, 1, 1.02] });
  const roll = dice(74);
  const house = (x, y, w, h, tint) => {
    poly(pen, [[x, y], [x, y - h], [x + w, y - h], [x + w, y]], tint);
    for (let k = 0; k < 6; k += 1) dab(pen, x + roll() * w, y - roll() * h, PI / 2, h * 0.6, 3, lit(rgb('#4A78A8'), 0.5 + roll() * 0.8), 0, 0.9, 0.2);
    poly(pen, [[x - 3, y - h + 1], [x + w * 0.5, y - h * 1.65], [x + w + 3, y - h + 1]], roll() > 0.5 ? '#8A3A22' : '#2A4A78');
    trail(pen, [[x - 3, y - h + 1], [x + w * 0.5, y - h * 1.65], [x + w + 3, y - h + 1]], 1.8, '#0A1430');
    if (roll() > 0.22) { pen.fillStyle = '#FFD848'; pen.fillRect(x + w * 0.3, y - h * 0.7, w * 0.2, h * 0.3); bloom(pen, x + w * 0.4, y - h * 0.55, 13, [255, 210, 70], 0.55); }
  };
  for (let k = 0; k < 26; k += 1) house(W * (0.33 + 0.60 * roll()), H * (0.795 + 0.012 * k * 0.55), 20 + roll() * 14, 13 + roll() * 8, k % 2 ? '#1E3A6A' : '#34588A');
  const [sx, sy] = [W * 0.615, H * 0.85];
  house(sx - 14, sy, 48, 20, '#2A4A7A');
  poly(pen, [[sx - 2, sy - 16], [sx - 2, sy - 46], [sx + 5, sy - H * 0.225], [sx + 12, sy - 46], [sx + 12, sy - 16]], '#1A2F62');
  trail(pen, [[sx - 2, sy - 16], [sx - 2, sy - 46], [sx + 5, sy - H * 0.225]], 2.4, '#8AB4D8');
  // The cypress, a dark flame up the left side.
  const flame = (t) => W * (0.135 + 0.018 * sin(t * 9));
  for (let k = 0; k < 900; k += 1) {
    const t = roll() ** 1.15;
    const half = W * 0.082 * (1 - t) ** 0.8 * (0.8 + 0.35 * sin(t * 26 + 2));
    const s = roll() * 2 - 1;
    const x = flame(t) + s * half;
    const y = H * (1.02 - t * 0.93);
    dab(pen, x, y, -PI / 2 + s * 0.32 + 0.4 * sin(t * 22 + s * 2), 34 * (1 - t * 0.5), 4.6, blend(rgb(roll() > 0.8 ? '#6A6A2A' : '#1C3A24'), rgb('#070C10'), clamp(0.3 + s * 0.35 + roll() * 0.4)), 0.24, 1, 0.3);
  }
  dragPaint(pen, W, H, 76, 19);
  age(pen, W, H, { glaze: 0.035, weave: 0.02, edge: 0.18 });
}

// A walker on a crag over a sea of fog, seen from behind, his scarf longer than he is.
function walker(pen, W, H) {
  const ridge = (u, k) => [0.40, 0.50, 0.60][k] - [0.17, 0.10, 0.085][k] * (0.2 + abs(sin(u * [4.1, 6.3, 5.1][k] + [0.4, 2.2, 3.9][k]))) - 0.03 * cloud(u * 14 + k * 9, 2, 3);
  const at = (u, v) => {
    const sky = blend(blend(rgb('#6A86A8'), rgb('#E8D4C0'), smooth(0.02, 0.36, v)), rgb('#F6EDE0'), smooth(0.48, 0.75, cloud(u * 3.2, v * 8, 4)) * 0.6);
    let c = sky;
    for (let k = 0; k < 3; k += 1) {
      const top = ridge(u, k);
      if (v > top) c = blend(lit(blend(rgb('#7E94B4'), rgb('#38485E'), k / 2), 0.86 + 0.32 * cloud(u * 30, v * 30, 2)), rgb('#EDE8E2'), smooth(top + 0.025, top + 0.15, v + (cloud(u * 7, v * 12, 3) - 0.5) * 0.05));
    }
    if (v > 0.58) c = blend(c, blend(rgb('#C4CCD4'), rgb('#FBF6EE'), cloud(u * 5 + v * 3, v * 15, 4)), smooth(0.58, 0.68, v) * 0.85);
    return c;
  };
  cover(pen, W, H, at, { n: 700, l: 60, w: 26, way: () => 0, sway: 0.18, seed: 81, bristle: 0.03, tone: 0.03 });
  cover(pen, W, H, at, { n: 3200, l: 26, w: 9, way: (u, v) => (cloud(u * 6, v * 6, 2) - 0.5) * 0.9, seed: 82, bristle: 0.03, tone: 0.03, alpha: 0.75 });
  const roll = dice(83);
  // The crag, faceted, catching the pale light on its left faces.
  const crag = (u) => 0.755 + 0.52 * max(0, abs(u - 0.52) - 0.05) ** 0.95 + 0.11 * (noise(u * 11, 4) - 0.55) * smooth(0.05, 0.22, abs(u - 0.52));
  const stone = (u, v) => {
    if (v < crag(u)) return null;
    const n = cloud(u * 9 + v * 5, v * 12 - u * 4, 3);
    const facet = floor(n * 9) / 9;
    return blend(rgb('#0E0C0E'), rgb('#6E6258'), clamp((facet - 0.38) * 1.9 * (1.25 - u) + smooth(0.02, 0, v - crag(u)) * 0.5));
  };
  cover(pen, W, H, stone, { n: 2300, l: 22, w: 7, way: (u, v) => (noise(u * 9, v * 9) > 0.5 ? 1.1 : -0.5) + (u - 0.5), seed: 84, box: [0, 0.70, 1, 1.02], tone: 0.1 });
  for (let k = 0; k < 160; k += 1) { const u = 0.2 + roll() * 0.66; dab(pen, u * W, crag(u) * H + roll() * 8, -PI / 2 + (roll() - 0.5), 9, 1.4, rgb(roll() > 0.5 ? '#6A6A3A' : '#2E2E1C'), 0, 0.9); }
  // The walker: long coat blown to the right, wide hat, a stick.
  const [x, y] = [0.505 * W, 0.768 * H];
  const m = H * 0.0036;
  const P = (px, py) => [x + px * m, y - py * m];
  poly(pen, [P(-6.5, 0), P(-5.5, 36), P(-1, 36), P(-1.5, 0)], '#14100E');
  poly(pen, [P(3, 1), P(0, 36), P(5.4, 36), P(8, 1)], '#14100E');
  poly(pen, [P(-10, 0), P(-7, 3.6), P(-1.2, 3.2), P(-1, 0)], '#0A0807');
  poly(pen, [P(2.4, 1), P(3, 4), P(9, 4), P(11.5, 1)], '#0A0807');
  poly(pen, [P(-8.5, 78), P(-10.5, 60), P(-9.5, 40), P(-11, 16), P(-4, 13), P(4, 15), P(13, 20), P(24, 17), P(17, 34), P(10, 52), P(9.4, 66), P(8.5, 78), P(3, 82), P(-3, 82)], '#2A1D16');
  for (let k = 0; k < 170; k += 1) {
    const t = roll();
    const s = roll();
    const px = mix(-9.6, 8.5 + (1 - t) ** 2 * 13, s);
    dab(pen, ...P(px, 17 + t * 60), PI / 2 - (1 - t) * (s - 0.2) * 0.8, 30, 3, blend(rgb('#8A6648'), rgb('#120C0A'), clamp(s * 1.5 + (roll() - 0.4) * 0.6)), 0.05, 0.75, 0.15);
  }
  trail(pen, [P(-8, 74), P(-14, 60), P(-15, 47)], 6 * m * 0.62, '#2E2018');
  trail(pen, [P(-15, 48), P(-17.5, 0)], 1.7, '#1A100A');
  bloom(pen, ...P(-15, 47), 4, [206, 160, 124], 1);
  bloom(pen, ...P(-2, 90), 11 * m * 0.7, [40, 24, 16], 1);
  poly(pen, [P(-6, 84), P(-6.5, 92), P(-3, 97), P(3, 97), P(6, 92), P(5.4, 84)], '#3A2416');
  for (let k = 0; k < 70; k += 1) dab(pen, ...P((roll() - 0.5) * 14, 84 + roll() * 10), roll() * TAU, 7, 1.8, blend(rgb('#7A4E2A'), rgb('#1C100A'), roll()), 0.5, 0.95);
  poly(pen, [P(-14, 95.5), P(-5, 98), P(-5.4, 107), P(0, 105.6), P(5.6, 107), P(5, 98), P(13.5, 94.5), P(0, 93.4)], '#1C1410');
  trail(pen, [P(-13, 95.6), P(-4, 97), P(5, 96.6), P(12.6, 94.8)], 1.4, 'rgba(150,120,96,0.8)');
  // The scarf: round the neck and away on the wind in its many stripes.
  const wool = ['#8A2A1E', '#D8A23A', '#5A4632', '#C8602A', '#6A7A4A', '#7A3A56', '#E0C48A'];
  const way = (t) => P(-5 + t * 62 + 2 * sin(t * 11), 82 + 7 * sin(t * 7.2) * t + 11 * t);
  for (let k = 0; k < 96; k += 1) {
    const t = k / 95;
    const [ax, ay] = way(t);
    const [bx, by] = way(t + 0.012);
    const a = atan2(by - ay, bx - ax);
    dab(pen, ax, ay, a + PI / 2, 5.6 * m, 3.4 * m * 0.62, lit(rgb(wool[floor(k / 5) % wool.length]), 0.8 + 0.45 * sin(t * 13) ** 2), 0.05, 1, 0.12);
  }
  for (let k = 0; k < 9; k += 1) dab(pen, way(1.0)[0] + 4, way(1.0)[1] - 7 + k * 1.9, (roll() - 0.5) * 0.8, 9, 1.1, rgb('#C8602A'), 0.2, 0.95);
  for (let k = 0; k < 80; k += 1) { const u = roll(); dab(pen, u * W, (0.86 + 0.1 * roll()) * H, 0, 80, 12, [240, 236, 230], 0, 0.05); }
  age(pen, W, H, { glaze: 0.05, cracks: 70, weave: 0.03, edge: 0.3, seed: 85 });
}

// A tree of gold leaf and small stones, its boughs all spirals.
function gold(pen, W, H) {
  const roll = dice(91);
  pen.fillStyle = '#B07A22';
  pen.fillRect(0, 0, W, H);
  // Squares of leaf, laid a little crooked, rubbed to red at their seams.
  const s = W / 9;
  for (let j = 0; j * s < H + s; j += 1) for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = ink(lit(rgb('#D8A236'), 0.92 + roll() * 0.18));
    pen.fillRect(i * s - 3 + roll() * 4, j * s - 3 + roll() * 4, s - 1, s - 1);
    trail(pen, [[i * s, j * s], [i * s + roll() * 3, j * s + s]], 1, 'rgba(120,40,16,0.4)');
  }
  for (let k = 0; k < 900; k += 1) dab(pen, roll() * W, roll() * H, roll() * TAU, 5 + roll() * 12, 1.2, roll() > 0.5 ? [255, 226, 140] : [120, 72, 18], 0.3, 0.35);
  pen.lineCap = 'round';
  // The ground: a meadow of small flowers in tiles.
  for (let k = 0; k < 1500; k += 1) {
    const u = roll();
    const y = H * (0.84 + 0.03 * sin(u * 9)) + roll() ** 0.8 * H * 0.18;
    const c = rgb(['#2E5A34', '#1E4430', '#4A7A3A', '#C8402A', '#F0E6C8', '#3A5AA8', '#E8B83A', '#7A3A7A'][floor(roll() * 8)]);
    pen.fillStyle = ink(lit(c, 0.7 + roll() * 0.5));
    pen.fillRect(u * W, y, 4 + roll() * 6, 4 + roll() * 6);
  }
  // Boughs: each curls in on itself; smaller ones leave it on the outer side.
  const curls = [];
  const bough = (x, y, a, l, w, turn, n) => {
    const points = [];
    let [px, py, b] = [x, y, a];
    const steps = 46;
    for (let i = 0; i < steps; i += 1) {
      const t = i / steps;
      points.push([px, py, w * (1 - t * 0.72)]);
      b += turn * (0.028 + 0.62 * t ** 2.7);
      px += cos(b) * l * (1 - t * 0.74) / 22;
      py += sin(b) * l * (1 - t * 0.74) / 22;
      if (n > 0 && (i === 9 || i === 16 || i === 22)) curls.push([px, py, b - turn * 0.85, l * (0.62 - i * 0.004), w * (1 - t * 0.7) * 0.72, i === 16 ? turn : -turn, n - 1]);
    }
    for (const [off, width, c] of [[0, 1.0, '#2A160A'], [-0.10, 0.72, '#8A4A1C'], [-0.2, 0.3, '#F0C058']]) for (let i = 1; i < points.length; i += 1) trail(pen, [[points[i - 1][0] + off * w, points[i - 1][1] + off * w], [points[i][0] + off * w, points[i][1] + off * w]], points[i][2] * width, c);
  };
  const root = [W * 0.47, H * 0.90];
  for (let k = 0; k < 10; k += 1) { const f = (k / 9 - 0.5) * 2; trail(pen, [[root[0] + f * W * 0.13, root[1] + 14], [root[0] + f * W * 0.052, root[1] - H * 0.07], [root[0] + f * W * 0.032, H * 0.55]], 9, k % 3 ? '#5A2E12' : '#D09038'); }
  bough(root[0] - 8, H * 0.60, -PI / 2 - 0.42, H * 0.42, 22, -1, 2);
  bough(root[0] + 8, H * 0.60, -PI / 2 + 0.36, H * 0.44, 22, 1, 2);
  bough(root[0], H * 0.56, -PI / 2 + 0.02, H * 0.33, 18, 1, 2);
  while (curls.length) bough(...curls.shift());
  // The trunk's stones: eyes, squares and rings; and rings hung in the boughs like a writing.
  for (let k = 0; k < 120; k += 1) {
    const t = roll();
    const x = root[0] + (roll() - 0.5) * W * 0.07 * (1 + (1 - t) * 0.6);
    pen.fillStyle = ['#F6EAC8', '#1A1410', '#B8341E', '#2A5AA0', '#E8B83A', '#2E7A6A'][floor(roll() * 6)];
    pen.fillRect(x, mix(H * 0.90, H * 0.56, t), 3 + roll() * 6, 3 + roll() * 9);
  }
  for (let k = 0; k < 30; k += 1) {
    const x = roll() * W;
    const y = roll() * H * 0.74;
    const r = 5 + roll() ** 2 * 17;
    for (const [f, c] of [[1.25, '#4A2A10'], [1, ['#C8402A', '#1E4A8A', '#1A1410', '#2E7A6A'][k % 4]], [0.62, '#F4E2B0'], [0.34, '#1A1410']]) { pen.fillStyle = c; pen.beginPath(); pen.arc(x, y, r * f, 0, TAU); pen.fill(); }
    if (k % 3 === 0) { pen.strokeStyle = '#2A160A'; pen.lineWidth = 1.4; pen.beginPath(); pen.arc(x + r * 1.5, y + r * 0.6, r * 0.8, 0, TAU); pen.stroke(); }
  }
  age(pen, W, H, { glaze: 0.03, weave: 0, edge: 0.32 });
}

// A river at dawn in dots of pure colour that mix only in the eye.
function dots(pen, W, H) {
  const A = W / H;
  const roll = dice(101);
  const sun = [0.36, 0.40];
  const bank = (u) => 0.47 - 0.10 * smooth(0.55, 1, u) - 0.03 * sin(u * 17) * smooth(0.5, 0.7, u) - 0.025 * noise(u * 24, 1);
  const boats = [[0.22, 0.60, 0.21], [0.55, 0.55, 0.13], [0.70, 0.70, 0.27]];
  const at = (u, v) => {
    const d = hypot((u - sun[0]) * A, v - sun[1]);
    for (const [x, y, h] of boats) {
      const t = (y - v) / h;
      const s = ((u - x) * A) / h;
      if (t > 0.10 && t < 1 && s > -0.02 - 0.42 * (1 - t) && s < 0) return rgb(roll() > 0.4 ? '#FFF0D0' : '#F0A878');
      if (t > 0.10 && t < 0.86 && s >= 0.01 && s < 0.30 * (0.9 - t)) return rgb(roll() > 0.5 ? '#E8906A' : '#8A5A9A');
      if (t > 0 && t < 0.09 && abs(s) < 0.34 - (0.09 - t)) return rgb(roll() > 0.3 ? '#2A2A6A' : '#B0402A');
      if (t < 0 && t > -0.7 && abs(s + 0.08 + 0.05 * sin(t * 60)) < 0.18 * (1 + t)) return rgb(roll() > 0.5 ? '#FFDCA8' : '#5A7AB8');
    }
    const near = 0.10 + 0.075 * sin(u * 5 + 0.4) + 0.10 * smooth(0.25, 0, u);
    if (v > 1 - near) return rgb(['#2E7A3A', '#8AB83A', '#1E4A5A', '#F0C83A', '#E85A7A', '#3A9A5A'][floor(roll() * 6)]);
    if (v < bank(u)) {
      if (d < 0.052) return rgb('#FFF6C0');
      const c = blend(blend(rgb('#6A8AD8'), rgb('#FFC48A'), smooth(0.0, 0.42, v)), rgb('#FFE88A'), exp(-d * 6));
      return blend(c, rgb(['#F090A8', '#7AC0E8', '#FFE0B0', '#A888D8'][floor(roll() * 4)]), 0.36);
    }
    if (v < 0.475) return rgb(['#4A5AA0', '#3A8A6A', '#7A5AA0', '#2A6A7A', '#D88A5A'][floor(roll() * 5)]);
    const glit = exp(-abs(u - sun[0]) * (13 - 9 * v)) * (0.5 + 0.5 * sin(v * 150));
    if (roll() < glit * 0.9) return rgb(roll() > 0.4 ? '#FFD45A' : '#FF9A5A');
    return blend(blend(rgb('#F0B088'), rgb('#2A5AA8'), smooth(0.46, 0.86, v)), rgb(['#5AC0D8', '#8A6AC8', '#F0A0A8', '#2E8A8A'][floor(roll() * 4)]), 0.42);
  };
  cover(pen, W, H, at, { n: 700, l: 14, w: 14, seed: 102, bristle: 0 });
  cover(pen, W, H, at, { n: 7600, l: 0.6, w: 4.6, sway: 3, seed: 103, bristle: 0, tone: 0.14 });
  for (const [x, y, h] of boats) trail(pen, [[x * W, y * H], [x * W, (y - h) * H]], 1.6, 'rgba(60,40,80,0.8)');
  // Its own border of dots, dark against the light.
  for (let k = 0; k < 900; k += 1) { const e = roll() * 9; const along = roll(); const [x, y] = k % 2 ? [along * W, k % 4 > 1 ? e : H - e] : [k % 4 ? e : W - e, along * H]; dab(pen, x, y, 0, 0.6, 4, rgb(roll() > 0.4 ? '#2A2A6A' : '#C8502A'), 0, 1); }
}

// Deep winter: a village on its frozen pond, and small people out on the ice.
function winter(pen, W, H) {
  const roll = dice(111);
  const hill = (u) => 0.36 - 0.10 * sin(u * 3.2 + 0.4) - 0.03 * noise(u * 8, 1);
  const at = (u, v) => {
    if (v < hill(u)) return blend(blend(rgb('#5E7470'), rgb('#C8BE94'), smooth(0, 0.38, v)), rgb('#A8AC98'), cloud(u * 4, v * 9, 3) * 0.6);
    const ice = ((u - 0.60) / 0.36) ** 2 + ((v - 0.66) / 0.17) ** 2 + (noise(u * 9, v * 9) - 0.5) * 0.25;
    if (ice < 1) return blend(rgb('#6E8A84'), rgb('#A8B8A4'), cloud(u * 7, v * 26, 3) + (ice > 0.9 ? 0.4 : 0));
    const drift = cloud(u * 6 + v * 3, v * 14, 4);
    return blend(blend(rgb('#8E9CA8'), rgb('#F8F2DE'), smooth(0.30, 0.66, drift)), rgb('#D8C8A0'), smooth(0.5, 0.3, v) * 0.3);
  };
  cover(pen, W, H, at, { n: 600, l: 44, w: 16, way: (u) => 0.25 * cos(u * 5), seed: 112, bristle: 0.05, tone: 0.04 });
  cover(pen, W, H, at, { n: 2400, l: 18, w: 6, way: (u) => 0.25 * cos(u * 5), seed: 113, bristle: 0.06, tone: 0.05 });
  const tree = (x, y, a, l, w, n) => {
    const [tx, ty] = [x + cos(a) * l, y + sin(a) * l];
    trail(pen, [[x, y], [(x + tx) / 2 + (roll() - 0.5) * l * 0.12, (y + ty) / 2], [tx, ty]], w, '#1E1712');
    if (w > 1.6) trail(pen, [[x - w * 0.35, y], [tx - w * 0.3, ty]], w * 0.22, 'rgba(240,232,210,0.7)');
    if (n) for (let j = 0; j < (n > 2 ? 3 : 4); j += 1) tree(mix(x, tx, 0.65 + 0.35 * roll()), mix(y, ty, 0.65 + 0.35 * roll()), a + (roll() - 0.5) * 1.55, l * (0.58 + 0.16 * roll()), max(0.6, w * 0.55), n - 1);
  };
  for (let k = 0; k < 16; k += 1) tree(W * roll(), H * (hill(k / 16) + 0.05), -PI / 2, 14 + roll() * 8, 1.4, 1);
  const house = (x, y, w, h) => {
    poly(pen, [[x, y], [x, y - h], [x + w * 0.3, y - h * 1.85], [x + w * 0.6, y - h], [x + w * 0.6, y]], '#6A3E26');
    poly(pen, [[x + w * 0.6, y], [x + w * 0.6, y - h], [x + w * 1.35, y - h], [x + w * 1.35, y]], '#4A2C1E');
    poly(pen, [[x + w * 0.26, y - h * 1.95], [x + w * 1.05, y - h * 1.95], [x + w * 1.42, y - h * 0.95], [x + w * 0.62, y - h * 0.95]], '#F2ECD8');
    trail(pen, [[x - 3, y - h * 0.93], [x + w * 0.29, y - h * 1.95], [x + w * 0.63, y - h * 0.93]], 3.4, '#FBF6E6');
    for (let k = 0; k < 14; k += 1) dab(pen, x + w * (0.35 + roll() * 0.9), y - h * (1.05 + roll() * 0.8), 0.9, 9, 2.4, lit(rgb('#E8E2D0'), 0.78 + roll() * 0.3), 0, 0.8);
    for (let k = 0; k < 8; k += 1) dab(pen, x + roll() * w * 1.3, y - roll() * h * 0.9, PI / 2, h * 0.5, 1.6, rgb('#2A1810'), 0, 0.6);
    for (const f of [0.18, 0.8, 1.08]) { pen.fillStyle = '#FFC65A'; pen.fillRect(x + w * f, y - h * 0.62, 5, 6); bloom(pen, x + w * f + 2, y - h * 0.6, 10, [255, 180, 70], 0.4); }
    pen.fillStyle = '#4A2A1E';
    pen.fillRect(x + w * 0.85, y - h * 2.3, 6, h * 0.5);
    for (let k = 0; k < 9; k += 1) bloom(pen, x + w * 0.88 + k * 5, y - h * 2.35 - k * 6, 6 + k * 1.6, [196, 190, 176], 0.24);
  };
  for (const [x, y, w, h] of [[0.72, 0.42, 34, 15], [0.52, 0.40, 28, 13], [0.86, 0.47, 42, 19], [0.34, 0.45, 38, 18], [0.60, 0.46, 40, 18]]) house(x * W, y * H, w, h);
  // A church, far up the hill.
  poly(pen, [[W * 0.465, H * 0.36], [W * 0.465, H * 0.24], [W * 0.477, H * 0.15], [W * 0.489, H * 0.24], [W * 0.489, H * 0.36]], '#4A4640');
  trail(pen, [[W * 0.465, H * 0.24], [W * 0.477, H * 0.15]], 1.6, '#EDE8D8');
  // The people: a dab of coat, a head, two legs, long thin shades on the ice; one box that was not there yesterday.
  for (let k = 0; k < 44; k += 1) {
    const u = 0.30 + roll() * 0.6;
    const v = 0.54 + roll() * 0.25;
    const m = 5 + 9 * (v - 0.5) * 3;
    const [x, y] = [u * W, v * H];
    const lean = (roll() - 0.5) * 0.7;
    trail(pen, [[x, y], [x + m * 1.3, y + m * 0.22]], 1.8, 'rgba(40,50,50,0.4)');
    trail(pen, [[x - m * 0.2, y], [x + lean * 2, y - m * 0.55], [x + m * 0.3, y - (roll() > 0.5 ? m * 0.25 : 0)]], 1.4, '#17120F');
    dab(pen, x + lean * 3, y - m * 0.85, PI / 2 + lean * 0.5, m * 0.55, m * 0.42, rgb(['#8A2A1E', '#1E2A3A', '#3A2A1C', '#B8762A', '#2E4A34', '#14100E'][floor(roll() * 6)]), 0, 1, 0.15);
    bloom(pen, x + lean * 5, y - m * 1.38, m * 0.24, [226, 178, 140], 1);
    dab(pen, x + lean * 5, y - m * 1.5, 0, m * 0.2, m * 0.16, rgb('#1C1410'), 0, 1);
  }
  const [bx, by] = [W * 0.265, H * 0.625];
  pen.fillStyle = '#1E3F8A';
  pen.fillRect(bx, by - 21, 11, 21);
  pen.fillStyle = '#0E2458';
  pen.fillRect(bx + 11, by - 20, 4, 19);
  pen.fillStyle = '#FFE8A0';
  pen.fillRect(bx + 1.6, by - 17, 3, 3);
  pen.fillRect(bx + 6.2, by - 17, 3, 3);
  pen.fillStyle = '#F6F0DE';
  pen.fillRect(bx - 1, by - 23, 17, 2.6);
  bloom(pen, bx + 6, by - 25, 7, [255, 246, 200], 0.95);
  // Hunters' trees, close and black, with rooks in them.
  tree(W * 0.09, H * 0.99, -PI / 2 + 0.05, H * 0.36, 13, 4);
  tree(W * 0.20, H * 0.93, -PI / 2 - 0.03, H * 0.29, 9, 4);
  for (const [x, y] of [[0.14, 0.17], [0.27, 0.13], [0.06, 0.29], [0.42, 0.10], [0.62, 0.09]]) trail(pen, [[x * W - 6, y * H - 2], [x * W - 2, y * H + 1], [x * W + 1, y * H - 1], [x * W + 7, y * H - 3]], 2.4, '#14100E');
  for (let k = 0; k < 330; k += 1) dab(pen, roll() * W, roll() * H, 0, 0.6, 1 + roll() * 1.8, [250, 248, 240], 0, 0.75);
  age(pen, W, H, { glaze: 0.10, cracks: 110, edge: 0.32, seed: 115 });
}

// A round panel in egg and gold: a lord in profile, in the great collar of his people.
function profile(pen, W, H) {
  const roll = dice(121);
  const at = (u, v) => blend(rgb('#2A6A78'), rgb('#A8D0C4'), smooth(0.25, 0.95, v) * 0.9);
  cover(pen, W, H, at, { n: 1800, l: 18, w: 4, way: () => 0.8, sway: 0.1, seed: 122, bristle: 0.05, tone: 0.05 });
  // Far hills, small and clear, either side of him.
  for (let k = 0; k < 2; k += 1) for (let x = 0; x < W; x += 3) { const y = H * (0.70 + 0.05 * k - 0.05 * sin(x * 0.03 + k * 2) - 0.03 * noise(x * 0.06, k)); trail(pen, [[x, y], [x, H]], 3.4, ink(blend(rgb(k ? '#5A7A4A' : '#5E8E96'), rgb('#C8D0A0'), noise(x * 0.09, k + 3) * 0.6))); }
  const S = H;
  // The collar: a high scalloped shell behind the head, crimson and gold.
  const cx = 0.53 * S;
  const cy = 0.63 * S;
  const shell = (f) => { const pts = []; for (let k = 0; k <= 40; k += 1) { const a = PI * 1.02 + (k / 40) * PI * 0.96; const r = S * f * (0.40 + 0.045 * abs(sin((k / 40) * PI * 2.5)) ); pts.push([cx + cos(a) * r * 1.02, cy + sin(a) * r * 1.22]); } return pts; };
  poly(pen, shell(1.05), '#5A3408');
  poly(pen, shell(1.02), '#E0B040');
  poly(pen, shell(0.95), '#7A1414');
  for (let k = 0; k < 60; k += 1) {
    const a = PI * 1.05 + (k / 60) * PI * 0.9;
    trail(pen, [[cx + cos(a) * S * 0.12, cy + sin(a) * S * 0.14], [cx + cos(a) * S * 0.385, cy + sin(a) * S * 0.47]], k % 5 ? 2.2 : 4, k % 5 ? (k % 2 ? '#A82420' : '#5E0E10') : '#D8A236');
  }
  for (let k = 0; k < 11; k += 1) { const a = PI * 1.07 + (k / 10) * PI * 0.86; for (const [r, c] of [[0.021, '#5A3408'], [0.017, '#F0C860'], [0.008, '#1E5A8A']]) { pen.fillStyle = c; pen.beginPath(); pen.arc(cx + cos(a) * S * 0.345, cy + sin(a) * S * 0.42, S * r, 0, TAU); pen.fill(); } }
  // The robe.
  poly(pen, [[S * 0.10, S * 1.02], [S * 0.20, S * 0.80], [S * 0.42, S * 0.68], [S * 0.64, S * 0.68], [S * 0.86, S * 0.79], [S * 0.95, S * 1.02]], '#8A1A16');
  for (let k = 0; k < 300; k += 1) { const t = roll(); const s = roll(); dab(pen, S * (0.18 + 0.68 * t), S * (0.76 + 0.24 * s) + S * 0.10 * abs(t - 0.5), PI / 2 + (t - 0.5) * -1.3, 26, 3, blend(rgb('#D84030'), rgb('#3A0808'), clamp(0.5 + 0.5 * sin(t * 34) + (roll() - 0.5) * 0.4)), 0.05, 0.8, 0.1); }
  for (let k = 0; k < 46; k += 1) { const t = k / 45; const [x, y] = [S * (0.24 + 0.56 * t), S * (0.80 - 0.085 * sin(t * PI))]; pen.fillStyle = k % 2 ? '#F0C860' : '#8A5A14'; pen.beginPath(); pen.arc(x, y, 6, 0, TAU); pen.fill(); }
  // The head, looking left: neck, face, close cap.
  const P = (x, y) => [S * (0.53 + x), S * (0.43 + y)];
  const skin = [[0.10, 0.27], [0.105, 0.12], [0.12, 0.02], [0.09, -0.13], [0.0, -0.175], [-0.085, -0.145], [-0.112, -0.085], [-0.118, -0.045], [-0.112, -0.028], [-0.125, -0.002], [-0.158, 0.036], [-0.152, 0.048], [-0.128, 0.052], [-0.128, 0.064], [-0.139, 0.078], [-0.130, 0.088], [-0.136, 0.104], [-0.120, 0.112], [-0.124, 0.128], [-0.120, 0.150], [-0.088, 0.166], [-0.03, 0.155], [-0.01, 0.20], [-0.015, 0.28]].map(([x, y]) => P(x, y));
  poly(pen, skin, '#D8A47A');
  pen.save();
  pen.beginPath();
  skin.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.clip();
  for (let k = 0; k < 1500; k += 1) {
    const x = -0.16 + roll() * 0.28;
    const y = -0.18 + roll() * 0.45;
    const shade = clamp(0.30 + (x + 0.06) * 3.4 + 0.5 * exp(-(((x + 0.03) / 0.03) ** 2) - ((y - 0.09) / 0.05) ** 2) + 0.5 * exp(-(((x + 0.088) / 0.02) ** 2) - ((y + 0.012) / 0.016) ** 2) + 0.9 * smooth(0.15, 0.19, y) + (roll() - 0.5) * 0.25);
    dab(pen, ...P(x, y), 1.1 + x * 3, 9, 1.7, blend(rgb('#F8DCB4'), rgb('#9A6444'), shade), 0.1, 0.5);
  }
  bloom(pen, ...P(-0.075, 0.045), 20, [206, 90, 66], 0.4);
  pen.restore();
  trail(pen, skin.slice(6, 22), 1.6, 'rgba(90,40,24,0.75)');
  trail(pen, [P(-0.128, 0.0885), P(-0.108, 0.088), P(-0.098, 0.093)], 2, '#7A2A20');
  trail(pen, [P(-0.112, -0.034), P(-0.088, -0.044), P(-0.062, -0.034)], 3, '#4A2E1C');
  poly(pen, [P(-0.108, -0.010), P(-0.092, -0.020), P(-0.070, -0.010), P(-0.090, -0.004)], '#F2E6D0');
  pen.fillStyle = '#2A1A12';
  pen.beginPath();
  pen.arc(...P(-0.097, -0.012), 3.4, 0, TAU);
  pen.fill();
  trail(pen, [P(-0.111, -0.012), P(-0.092, -0.022), P(-0.066, -0.010)], 2, '#3A1E12');
  poly(pen, [[0.125, 0.10], [0.135, -0.02], [0.10, -0.15], [0.0, -0.195], [-0.098, -0.158], [-0.120, -0.100], [-0.06, -0.082], [0.022, -0.075], [0.035, -0.02], [0.030, 0.045], [0.058, 0.10]].map(([x, y]) => P(x, y)), '#6A1210');
  for (let k = 0; k < 240; k += 1) { const a = roll() * PI * 1.2 + PI * 0.92; const r = 0.10 + roll() * 0.07; const q = P(cos(a) * r * 0.92 + 0.012, sin(a) * r * 1.1 + 0.0); if (q[1] < P(0, -0.075)[1] || q[0] > P(0.045, 0)[0]) dab(pen, ...q, a + PI / 2, 13, 2.2, blend(rgb('#C83A2A'), rgb('#3A0808'), clamp(0.5 + cos(a) * 0.5 + (roll() - 0.5) * 0.3)), 0.1, 0.85); }
  trail(pen, [P(-0.120, -0.098), P(-0.06, -0.080), P(0.022, -0.073), P(0.036, -0.02), P(0.031, 0.047), P(0.058, 0.10)], 5, '#E0B040');
  trail(pen, [P(-0.120, -0.098), P(-0.06, -0.080), P(0.022, -0.073), P(0.036, -0.02), P(0.031, 0.047), P(0.058, 0.10)], 1.5, '#7A4E10');
  age(pen, W, H, { glaze: 0.08, cracks: 260, weave: 0, edge: 0.4, seed: 125 });
}

// A canal between palaces, wide and bright and exact, the boats going about their work.
function canal(pen, W, H) {
  const roll = dice(131);
  const line = 0.60;
  const at = (u, v) => {
    if (v < line) return blend(blend(rgb('#5A8CC0'), rgb('#F4DCB4'), smooth(0, line, v)), rgb('#FFF6E6'), smooth(0.5, 0.75, cloud(u * 8, v * 5, 4)) * 0.85);
    return blend(blend(rgb('#8AB0A0'), rgb('#1E5058'), smooth(line, 1, v)), rgb('#E8E0B8'), smooth(0.62, 0.8, cloud(u * 16, v * 44, 3)) * 0.55);
  };
  cover(pen, W, H, at, { n: 420, l: 46, w: 16, seed: 132, bristle: 0.05, tone: 0.03, sway: 0.12 });
  cover(pen, W, H, at, { n: 1700, l: 18, w: 4.4, seed: 133, bristle: 0.06, tone: 0.05, sway: 0.1 });
  const y0 = line * H;
  // Palaces either hand, shrinking to the middle distance; lit on the right bank, shaded on the left.
  const palace = (x, w, h, c, shade) => {
    const base = lit(rgb(c), shade);
    poly(pen, [[x, y0], [x, y0 - h], [x + w, y0 - h], [x + w, y0]], ink(base));
    for (let k = 0; k < w * h * 0.03; k += 1) dab(pen, x + roll() * w, y0 - roll() * h, PI / 2, 7, 2, lit(base, 0.84 + roll() * 0.34), 0, 0.6);
    trail(pen, [[x - 1, y0 - h], [x + w + 1, y0 - h]], 2.6, ink(lit(rgb('#F4E6C8'), shade)));
    const floors = max(2, Math.round(h / 17));
    const bays = max(2, Math.round(w / 9));
    for (let j = 0; j < floors; j += 1) {
      trail(pen, [[x, y0 - (j * h) / floors], [x + w, y0 - (j * h) / floors]], 0.8, ink(lit(rgb('#FFF2D8'), shade), 0.6));
      for (let i = 0; i < bays; i += 1) {
        const [wx, wy] = [x + ((i + 0.5) * w) / bays, y0 - ((j + 0.28) * h) / floors];
        trail(pen, [[wx, wy], [wx, wy - (h / floors) * 0.42]], 2.6, 'rgba(34,26,24,0.85)');
        trail(pen, [[wx + 1.8, wy + 0.5], [wx + 1.8, wy - (h / floors) * 0.42]], 0.8, 'rgba(255,244,220,0.7)');
      }
    }
    poly(pen, [[x - 2, y0 - h], [x + w * 0.12, y0 - h - 5], [x + w * 0.88, y0 - h - 5], [x + w + 2, y0 - h]], ink(lit(rgb('#A85A38'), shade)));
    for (let k = 0; k < w * 0.7; k += 1) { const px = x + roll() * w; dab(pen, px + (roll() - 0.5) * 3, y0 + roll() ** 1.4 * h * 0.62, 0, 7, 1.6, lit(base, 0.75), 0, 0.5); }
  };
  let x = -6;
  for (const [w, h, c] of [[62, 104, '#C88A68'], [54, 88, '#D8C09A'], [46, 94, '#B86A4E'], [42, 74, '#E0CCA8'], [36, 78, '#CC9A78'], [32, 62, '#D8B890'], [28, 56, '#B8785A']]) { palace(x, w, h * H / 288 * 1.15, c, 0.62); x += w; }
  x = W + 6;
  for (const [w, h, c] of [[74, 118, '#F0D4A4'], [58, 96, '#E8A07A'], [50, 104, '#F6E4C4'], [44, 80, '#E8BC8C'], [38, 84, '#F0CCA8'], [32, 64, '#E49A74']]) { x -= w; palace(x, w, h * H / 288 * 1.15, c, 1.06); }
  // The great church at the water's end: two domes and a tower.
  const dome = (dx, r, tall) => {
    poly(pen, [[dx - r, y0], [dx - r, y0 - tall], [dx + r, y0 - tall], [dx + r, y0]], '#D8D0C0');
    for (let k = 0; k <= 18; k += 1) { const t = k / 9 - 1; const top = y0 - tall - r * 1.15 * sqrt(max(0, 1 - t * t)); trail(pen, [[dx + t * r, y0 - tall], [dx + t * r * 0.98, top]], r * 0.16, ink(blend(rgb('#F0F0E8'), rgb('#5E7482'), smooth(-0.7, 0.8, t)))); }
    trail(pen, [[dx, y0 - tall - r * 1.1], [dx, y0 - tall - r * 1.9]], r * 0.2, '#C8C4B4');
    trail(pen, [[dx - r * 1.05, y0 - tall], [dx + r * 1.05, y0 - tall]], 3, '#FFFAEC');
    for (let k = 0; k < 6; k += 1) trail(pen, [[dx - r * 0.8 + (k * r * 1.6) / 5, y0 - 3], [dx - r * 0.8 + (k * r * 1.6) / 5, y0 - tall * 0.8]], 1.6, 'rgba(70,64,70,0.6)');
    for (let k = 0; k < 40; k += 1) dab(pen, dx + (roll() - 0.5) * r * 1.8, y0 + roll() * tall * 1.5, 0, 9, 1.6, [226, 224, 208], 0, 0.45);
  };
  dome(W * 0.535, 24, 26);
  dome(W * 0.585, 13, 34);
  poly(pen, [[W * 0.488, y0], [W * 0.488, y0 - 84], [W * 0.4945, y0 - 104], [W * 0.501, y0 - 84], [W * 0.501, y0]], '#B8705A');
  trail(pen, [[W * 0.489, y0 - 70], [W * 0.50, y0 - 70]], 3, '#F4E8D0');
  // Boats: black, high at the ends, a man at the oar of each, and their long broken reflections.
  for (const [u, v, m] of [[0.42, 0.68, 0.7], [0.60, 0.72, 0.9], [0.30, 0.80, 1.35], [0.74, 0.86, 1.6], [0.51, 0.64, 0.45], [0.66, 0.65, 0.5]]) {
    const [bx, by] = [u * W, v * H];
    for (let k = 0; k < 18; k += 1) dab(pen, bx + (roll() - 0.5) * 50 * m, by + (3 + roll() * 11) * m, 0, 13 * m, 1.7, rgb('#16282A'), 0, 0.5);
    pen.fillStyle = '#120E10';
    pen.beginPath();
    pen.moveTo(bx - 33 * m, by - 9 * m);
    pen.quadraticCurveTo(bx - 20 * m, by + 6 * m, bx, by + 5 * m);
    pen.quadraticCurveTo(bx + 22 * m, by + 6 * m, bx + 32 * m, by - 11 * m);
    pen.quadraticCurveTo(bx + 18 * m, by + 0.5 * m, bx, by);
    pen.quadraticCurveTo(bx - 18 * m, by + 0.5 * m, bx - 33 * m, by - 9 * m);
    pen.fill();
    trail(pen, [[bx + 18 * m, by], [bx + 17 * m, by - 13 * m]], 3 * m, '#2A1A14');
    trail(pen, [[bx + 17.5 * m, by - 8 * m], [bx + 17 * m, by - 14 * m]], 3.6 * m, u > 0.5 ? '#C83A2A' : '#F0E8D8');
    bloom(pen, bx + 17 * m, by - 17 * m, 3 * m, [216, 160, 120], 1);
    trail(pen, [[bx + 24 * m, by - 14 * m], [bx + 6 * m, by + 9 * m]], 1.1 * m, '#4A3220');
    if (m > 0.8) { pen.fillStyle = '#A8322A'; pen.fillRect(bx - 9 * m, by - 7 * m, 13 * m, 7 * m); trail(pen, [[bx - 9 * m, by - 7 * m], [bx + 4 * m, by - 7 * m]], 1.6 * m, '#F0C868'); }
  }
  for (let k = 0; k < 200; k += 1) dab(pen, roll() * W, (line + 0.02 + roll() * 0.38) * H, 0, 5 + roll() * 8, 1.1, [255, 250, 226], 0, 0.55);
  age(pen, W, H, { glaze: 0.07, cracks: 80, edge: 0.25, seed: 135 });
}

///////////////
// The later rooms' pictures
///////////////

// A pond, wide as a wall, nothing in it but water, sky and lilies; and something blue on the far bank, upside down.
function lilies(pen, W, H) {
  const roll = dice(211);
  const deep = ramp([[0, '#1E3A4A'], [0.3, '#2E5A5E'], [0.5, '#4A6E8E'], [0.68, '#8A8CC0'], [0.84, '#C8A8C8'], [1, '#F0D0C0']]);
  const at = (u, v) => {
    const drop = cloud(u * 9 + 2, v * 1.6 + 5, 4);
    const sky = exp(-(((u - 0.46) / 0.22) ** 2)) * (0.55 + 0.5 * v) + 0.45 * exp(-(((u - 0.90) / 0.10) ** 2));
    const willow = smooth(0.50, 0.68, cloud(u * 15, v * 1.1 + 1, 3)) * (1 - v * 0.6);
    const c = deep(clamp(sky * 0.95 + (drop - 0.5) * 0.75 + 0.12));
    return blend(c, rgb(drop > 0.5 ? '#5E8A3E' : '#1E4A34'), willow * (1 - sky * 0.7) * 0.9);
  };
  cover(pen, W, H, at, { n: 520, l: 70, w: 26, way: () => PI / 2, sway: 0.2, seed: 212 });
  cover(pen, W, H, at, { n: 2600, l: 34, w: 7, way: (u, v) => (cloud(u * 7, v * 7, 2) > 0.5 ? PI / 2 : 0.05), sway: 0.25, seed: 213, tone: 0.14, bristle: 0.2 });
  for (let k = 0; k < 120; k += 1) { const y = roll() ** 0.8; dab(pen, W * (0.705 + (roll() - 0.5) * 0.030), H * (0.02 + y * 0.36), PI / 2, 15, 5, blend(rgb('#2450A8'), rgb('#16306E'), roll()), 0.1, 0.55 * (1 - y * 0.7), 0.2); }
  for (const x of [0.697, 0.712]) dab(pen, W * x, H * 0.27, PI / 2, 14, 5, [250, 236, 170], 0, 0.6);
  bloom(pen, W * 0.705, H * 0.40, 15, [255, 250, 220], 0.7);
  const rafts = [[0.08, 0.16, 0.9], [0.27, 0.10, 0.6], [0.50, 0.14, 0.6], [0.86, 0.12, 0.8], [0.18, 0.40, 1.3], [0.60, 0.33, 1.0], [0.95, 0.36, 1.1], [0.42, 0.56, 1.4], [0.76, 0.58, 1.6], [0.06, 0.72, 1.8], [0.33, 0.86, 2.1], [0.62, 0.88, 2.0], [0.93, 0.82, 2.0]];
  for (const [u, v, m] of rafts) {
    for (let k = 0; k < 13 + m * 5; k += 1) {
      const x = W * u + (roll() + roll() - 1) * 78 * m;
      const y = H * v + (roll() + roll() - 1) * 19 * m;
      const l = (17 + roll() * 15) * m;
      const c = blend(rgb('#3E7A4E'), rgb('#A8C878'), roll());
      dab(pen, x + 2, y + 3.6 * m, 0, l, 5.4 * m, [22, 50, 60], 0.02, 0.6);
      dab(pen, x, y, 0, l, 5.2 * m, c, 0.02, 0.95, 0.2);
      dab(pen, x - l * 0.1, y - 1.7 * m, 0, l * 0.6, 1.5 * m, lit(c, 1.35), 0.02, 0.8);
      if (roll() > 0.7) dab(pen, x, y, 0, l * 0.5, 2 * m, rgb('#B87A9A'), 0.02, 0.6);
    }
    for (let k = 0; k < 4 + roll() * 4; k += 1) {
      const x = W * u + (roll() + roll() - 1) * 62 * m;
      const y = H * v + (roll() - 0.7) * 17 * m;
      const pink = roll();
      for (let j = 0; j < 7; j += 1) { const a = -PI * (0.08 + 0.84 * (j / 6)); dab(pen, x + cos(a) * 3.6 * m, y + sin(a) * 3.2 * m, a, 6 * m, 2.3 * m, blend(rgb('#FFF6F0'), rgb('#E880A0'), clamp(pink * 0.8 + (roll() - 0.3) * 0.5)), 0.1, 0.95, 0.12); }
      dab(pen, x, y - 1.4 * m, 0, 2 * m, 2.2 * m, rgb('#FFD040'), 0, 1);
    }
  }
  age(pen, W, H, { glaze: 0.02, cracks: 0, edge: 0.16, seed: 215 });
}

// The sun going down behind the last of the great sailing ships, towed home by something small, black and sooty.
function sunset(pen, W, H) {
  const roll = dice(221);
  const [sx, sy, line] = [0.70, 0.47, 0.60];
  const fire = ramp([[0, '#FFFBE4'], [0.10, '#FFE89A'], [0.25, '#FFBE4A'], [0.42, '#EC7A2A'], [0.60, '#B84A34'], [0.78, '#6A4A66'], [1, '#2E3E5E']]);
  const at = (u, v) => {
    const r = hypot((u - sx) * 1.35, (v - sy) * 1.5);
    if (v < line) {
      const swirl = cloud(u * 5 + sin(v * 6) * 0.6, v * 11 + u * 3, 5);
      return blend(fire(clamp(r * 1.12 + (swirl - 0.5) * 0.62)), rgb('#7A3A3A'), smooth(0.56, 0.72, swirl) * 0.45 * smooth(0.12, 0.4, r));
    }
    const f = (v - line) / (1 - line);
    const path = exp(-(((u - sx) / (0.035 + f * 0.09)) ** 2));
    const swell = cloud(u * 14, v * 46, 3);
    const c = blend(rgb('#C8784A'), rgb('#1E3444'), clamp(f * 1.35 + (1 - exp(-abs(u - sx) * 2.4)) * 0.55 + (swell - 0.5) * 0.8));
    return blend(c, rgb('#FFE08A'), clamp(path * (0.95 - f * 0.4) + (swell - 0.62) * 1.2 * path));
  };
  const way = (u, v) => (v > line ? 0 : atan2(v - sy, (u - sx) * 1.5) + 1.15 + (cloud(u * 4, v * 4, 2) - 0.5) * 1.6);
  cover(pen, W, H, at, { n: 420, l: 120, w: 40, way, seed: 222, bristle: 0.06 });
  cover(pen, W, H, at, { n: 2600, l: 46, w: 10, way, seed: 223, bristle: 0.16, tone: 0.07 });
  cover(pen, W, H, at, { n: 2600, l: 24, w: 4.6, way, seed: 224, bristle: 0.2, tone: 0.09 });
  bloom(pen, sx * W, sy * H, 200, [255, 226, 130], 0.55);
  bloom(pen, sx * W, sy * H, 52, [255, 255, 236], 1);
  // The old ship: tall, pale, hardly there.
  const x0 = W * 0.27;
  const y0 = H * 0.635;
  const ghost = (points, w, a) => { trail(pen, points, w + 1.6, 'rgba(120,84,70,' + (a * 0.5).toFixed(2) + ')'); trail(pen, points, w, 'rgba(250,232,196,' + a.toFixed(2) + ')'); };
  for (let k = 0; k < 90; k += 1) { const t = roll(); dab(pen, x0 - 86 + t * 172, y0 - 24 + roll() * 28 - 12 * abs(t - 0.5), 0.02, 20, 5, blend(rgb('#F2DCB4'), rgb('#9A6A54'), roll() * 0.8), 0.05, 0.75, 0.2); }
  for (const dy of [-19, -9]) trail(pen, [[x0 - 84, y0 + dy - 3], [x0, y0 + dy + 1], [x0 + 86, y0 + dy - 5]], 2, 'rgba(90,60,54,0.55)');
  for (const [mx, tall] of [[-54, 150], [-4, 190], [46, 164]]) {
    ghost([[x0 + mx, y0 - 20], [x0 + mx + 2, y0 - 20 - tall]], 3, 0.8);
    for (const [f, w] of [[0.38, 34], [0.62, 27], [0.84, 17]]) { ghost([[x0 + mx - w, y0 - 20 - tall * f + 2], [x0 + mx + w, y0 - 20 - tall * f - 2]], 2, 0.7); for (let k = 0; k < 11; k += 1) dab(pen, x0 + mx + (roll() - 0.5) * w * 1.7, y0 - 20 - tall * f + 5 + roll() * 6, 0, 13, 5, [248, 226, 188], 0.1, 0.4, 0.1); }
    for (const s of [-1, 1]) trail(pen, [[x0 + mx + s * 24, y0 - 20], [x0 + mx + 2, y0 - 20 - tall * 0.93]], 0.9, 'rgba(120,84,70,0.4)');
  }
  ghost([[x0 + 84, y0 - 30], [x0 + 128, y0 - 54]], 2.4, 0.7);
  for (let k = 0; k < 90; k += 1) dab(pen, x0 + (roll() - 0.5) * 170, y0 + 6 + roll() ** 1.5 * 92, 0, 16, 3, [244, 220, 178], 0, 0.28);
  // The tug before it, its smoke blown back across the masts.
  const tx = W * 0.445;
  const ty = H * 0.675;
  for (let k = 0; k < 150; k += 1) { const t = roll(); dab(pen, tx + 6 - t * 165 + (roll() - 0.5) * 24 * t, ty - 58 - t ** 0.7 * 74 + (roll() - 0.5) * (9 + 46 * t), roll() * 3, 14 + t * 18, 6 + t * 7, blend(rgb('#2A1A16'), rgb('#C8743E'), t * 0.9 + (roll() - 0.5) * 0.3), 0.3, 0.42, 0.15); }
  poly(pen, [[tx - 46, ty - 10], [tx + 50, ty - 13], [tx + 40, ty + 6], [tx - 38, ty + 6]], '#1A1212');
  trail(pen, [[tx + 4, ty - 10], [tx + 5, ty - 56]], 8, '#1E1414');
  trail(pen, [[tx + 1, ty - 50], [tx + 9, ty - 50]], 4, '#E88A3A');
  poly(pen, [[tx - 25, ty - 10], [tx - 25, ty - 22], [tx - 7, ty - 22], [tx - 7, ty - 10]], '#2E1C18');
  for (let k = 0; k < 26; k += 1) dab(pen, tx - 44 + roll() * 100, ty + 6 + roll() * 6, 0, 15, 2.6, [255, 232, 186], 0.1, 0.65);
  for (let k = 0; k < 70; k += 1) dab(pen, tx + (roll() - 0.5) * 80, ty + 12 + roll() * 46, 0, 13, 2.6, [40, 26, 26], 0, 0.3);
  age(pen, W, H, { glaze: 0.07, cracks: 130, edge: 0.32, seed: 225 });
}

// Sunflowers in a jar. The heavy heads turn away or bow under their own weight.
function sunflowers(pen, W, H) {
  const roll = dice(231);
  const table = 488;
  const wall = (u, v) => blend(rgb('#71BBBC'), rgb('#CCF3E5'), cloud(u * 4, v * 4, 3));
  cover(pen, W, H, wall, { n: 430, l: 54, w: 24, seed: 232, way: () => 1.4 });
  cover(pen, W, H, wall, { n: 1900, l: 19, w: 6, seed: 233, way: (u, v) => noise(u * 25, v * 22) > 0.5 ? PI / 2 : 0, tone: 0.06, bristle: 0.14, box: [0, 0, 1, 0.83] });
  const edge = [[0, table], [125, table + 3], [278, table], [422, table - 3], [W, table]];
  pen.save();
  poly(pen, [...edge, [W, H], [0, H]], '#CEA758');
  pen.clip();
  cover(pen, W, H, (u, v) => blend(rgb('#AD8645'), rgb('#EACC7C'), cloud(u * 5, v * 9, 3)),
    { n: 600, l: 24, w: 7, seed: 236, tone: 0.05, box: [0, 0.8, 1, 1] });
  pen.restore();
  trail(pen, edge, 3, '#51412F');
  const stem = (x, y, bend, high) => {
    for (const [w, color] of [[10, '#5A4825'], [6, '#898538'], [2, '#CBC163']]) {
      pen.strokeStyle = color;
      pen.lineWidth = w;
      pen.beginPath();
      pen.moveTo(261, 390);
      pen.quadraticCurveTo(bend, high, x, y);
      pen.stroke();
    }
  };
  for (const [x, y] of [[136, 116], [230, 73], [320, 48], [446, 123], [92, 218], [392, 214]]) stem(x, y, (x + 260) / 2, 264);
  stem(403, 390, 391, 199);
  bloom(pen, 270, 570, 162, [91, 52, 30], 0.55, 0.14);

  // Yellow slip over a buff foot. A vertical reflection breaks across the rounded shoulder.
  const jar = [[193, 352], [333, 352], [331, 374], [351, 413], [357, 448], [349, 489],
    [317, 573], [298, 580], [265, 582], [228, 575], [210, 563], [185, 503], [167, 451], [172, 419], [198, 374]];
  poly(pen, jar, '#CFAA62');
  pen.save();
  pen.clip();
  const seam = (x) => 485 - 0.002 * (x - 264) ** 2;
  for (let k = 0; k < 2250; k += 1) {
    const x = 165 + roll() * 195, y = 350 + roll() * 236;
    const s = (x - 262) / 96;
    const upper = y < seam(x);
    const c = upper ? blend(rgb('#FFFAAB'), rgb('#D1A84D'), clamp(s * s * 0.8 + roll() * 0.3))
      : blend(rgb('#E5D6B2'), rgb('#977963'), clamp(0.3 + 0.4 * s + (roll() - 0.5) * 0.55));
    const shine = exp(-(((x - 276 + sin(y * 0.04) * 4) / 15) ** 2));
    dab(pen, x, y, shine > 0.45 ? 1.5 : -s * 0.38, 8 + roll() * 13, 4.2,
      blend(c, rgb('#FFFAE5'), upper ? shine : 0), 0.12, 0.95, 0.16);
  }
  trail(pen, Array.from({ length: 25 }, (_, k) => [165 + 8 * k, seam(165 + 8 * k) + sin(k) * 1.5]), 1.8, '#876438');
  pen.restore();
  trail(pen, [...jar, jar[0]], 2.8, '#57402B');
  pen.save();
  pen.translate(194, 470);
  pen.rotate(0.19);
  pen.font = 'italic 600 19px "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive';
  pen.fillStyle = '#372016';
  pen.fillText('for Amy', 0, 0);
  pen.translate(-4, 15);
  pen.rotate(0.33);
  pen.font = 'italic 600 16px "Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive';
  pen.fillText('Vincent', 0, 0);
  pen.restore();

  // Long, twisted petals, or the points of the green calyx seen from behind.
  const ochre = ['#A96E31', '#D5A23B', '#E8C654', '#FFE490'];
  const straw = ['#AE713C', '#C4985A', '#E4B568', '#F7D589'];
  const olive = ['#253624', '#48502F', '#707C44', '#918942'];
  const maroon = ['#29162C', '#401C32', '#56283A', '#734436'];
  const seeds = ['#926044', '#B07E4E', '#C79858', '#E3B968'];
  const fringe = (r, length, colors, count) => {
    for (let k = 0; k < count; k += 1) {
      const a = k / count * TAU + roll() * 0.19;
      const reach = length * (0.67 + roll() * 0.7);
      const bend = reach * (roll() - 0.5) * 0.46;
      const w = min(length * 0.38, 7 + roll() * 9);
      pen.save();
      pen.rotate(a);
      const base = r * (0.76 + roll() * 0.22);
      const mid = base + reach * 0.64;
      const tip = [base + reach, bend * 0.75 + cos(a) * reach * 0.23];
      const tint = colors[1 + floor(roll() * 3)];
      poly(pen, [[base, -w], [mid, bend - w * 0.82], tip, [mid, bend + w * 0.72], [base, w]], tint);
      trail(pen, [[base, -w], [mid, bend - w * 0.82], tip], 1.1, colors[0]);
      trail(pen, [[base, 0], [mid, bend], tip], 1 + roll() * 1.6, colors[3]);
      dab(pen, (base + mid) / 2, bend / 2, atan2(bend, mid - base), reach * 0.54, w * 0.72,
        lit(rgb(tint), 0.85 + roll() * 0.35), 0.18, 1, 0.3);
      pen.restore();
    }
  };
  // On the bowed heads the green points curl back beyond the remaining petals.
  const sepals = dice(237);
  const calyx = (r, length) => {
    for (let k = 0; k < 17; k += 1) {
      pen.save();
      pen.rotate(k * TAU / 17 + 0.15 * sepals());
      const l = length * (0.75 + 0.8 * sepals());
      const bend = l * (sepals() - 0.5) * 0.86;
      const tip = [r + l, bend * 0.4];
      pen.beginPath();
      pen.moveTo(r * 0.72, -7);
      pen.quadraticCurveTo(r + l * 0.45, bend - 9, ...tip);
      pen.quadraticCurveTo(r + l * 0.45, bend + 4, r * 0.72, 9);
      pen.fillStyle = olive[k % 3];
      pen.fill();
      dab(pen, r, bend * 0.24, atan2(bend, l), l * 0.82, 4, rgb(olive[3]), 0.17, 0.9, 0.32);
      pen.restore();
    }
  };
  // Work from the rim inward, with broken concentric rows of seeds.
  const disc = (r, colors, heart) => {
    for (let ring = r; ring > -3; ring -= 3.5) {
      const n = max(4, floor(ring * 1.5));
      for (let k = 0; k < n; k += 1) {
        const a = (k + roll()) / n * TAU;
        const d = ring + sin(5 * a) * 1.6 + roll() * 3;
        const tone = clamp(0.48 - sin(a) * 0.18 + (roll() - 0.5) * 0.87 + 0.12 * sin(ring * 0.47), 0, 0.99);
        const c = ring < r * 0.32 && heart ? heart : colors[floor(tone * 4)];
        dab(pen, cos(a) * d, sin(a) * d, a + 1.22 + roll() * 0.85, 4 + roll() * 5, 4.5,
          lit(rgb(c), 0.85 + roll() * 0.35), 0.16, 1, 0.3);
      }
    }
  };
  const head = (x, y, tilt, aspect, r, length, petals, face, heart) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(tilt);
    pen.scale(1, aspect);
    if (petals === olive) calyx(r, length);
    else fringe(r, length * 1.13, olive, 8);
    fringe(r, petals === olive ? length * 0.58 : length, petals, petals === olive ? 21 : 43);
    disc(r, face, heart);
    pen.restore();
  };
  head(431, 121, -1.23, 0.48, 44, 41, olive, seeds);
  head(333, 54, 0.81, 0.56, 39, 64, ochre, maroon);
  head(253, 101, -1.1, 0.52, 35, 69, ochre, maroon);
  head(136, 125, -0.96, 0.91, 39, 65, straw, seeds, '#948443');
  const spent = ['#392527', '#59432D', '#76623D', '#8A803E'];
  head(108, 220, 0.68, 0.73, 43, 33, olive, spent);
  head(93, 282, 0.51, 0.89, 46, 44, olive, spent, '#512D25');
  head(403, 389, -0.33, 0.66, 31, 25, olive, seeds, '#72723D');
  head(389, 211, -0.52, 1.08, 24, 56, ochre, maroon, '#311624');
  for (let k = 0; k < 20; k += 1) {
    const a = k * TAU / 20;
    dab(pen, 389 + cos(a) * 12, 211 + sin(a) * 14, a + 1.37, 4, 2, rgb('#E0B964'), 0.12, 0.67);
  }
  head(224, 270, -0.65, 0.78, 83, 24, straw, seeds, '#C7A348');
  head(238, 260, 0.28, 0.55, 15, 11, ochre, olive);
  head(287, 194, 0.04, 0.91, 33, 40, straw, seeds, '#F0CA6F');
  head(285, 336, -0.54, 0.6, 77, 17, straw, ['#A46731', '#BA8846', '#D6A85A', '#F9D683'], '#976431');
  head(145, 369, 0.23, 0.61, 70, 23, straw, seeds, '#BD905A');
  dragPaint(pen, W, H, 234, 13, 0.74);
  age(pen, W, H, { glaze: 0.045, cracks: 70, weave: 0.03, edge: 0.17, seed: 235 });
}

// Several circles on the dark, by someone who had been told what they spell.
function circles(pen, W, H) {
  const roll = dice(241);
  cover(pen, W, H, (u, v) => blend(rgb('#07070C'), rgb('#1C1A26'), cloud(u * 5, v * 6, 4)), { n: 800, l: 40, w: 18, way: (u, v) => cloud(u * 3, v * 3, 2) * 7, seed: 242, bristle: 0.1 });
  const wash = (x, y, r, c, a, halo = 0) => {
    if (halo) bloom(pen, x, y, r * 1.55, halo, 0.75);
    pen.save();
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.clip();
    pen.fillStyle = ink(rgb(c), a);
    pen.fillRect(x - r, y - r, r * 2, r * 2);
    for (let k = 0; k < r * 3; k += 1) { const q = roll() * TAU; const d = sqrt(roll()) * r; dab(pen, x + cos(q) * d, y + sin(q) * d, q + 1.5, 13, 5, lit(rgb(c), 0.75 + roll() * 0.5), 0.1, a * 0.3); }
    pen.restore();
    pen.strokeStyle = ink(lit(rgb(c), 1.3), a * 0.7);
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.stroke();
  };
  const [cx, cy, R] = [W * 0.44, H * 0.36, W * 0.30];
  wash(cx, cy, R, '#2A62B0', 1, [120, 170, 230]);
  wash(cx + R * 0.16, cy - R * 0.12, R * 0.62, '#0C0C16', 0.96);
  const all = [[0.74, 0.55, 0.155, '#E8B83A', 0.85, [240, 200, 110]], [0.25, 0.63, 0.125, '#C83A3A', 0.85, [220, 110, 90]], [0.585, 0.73, 0.095, '#5AB0A0', 0.8, 0], [0.80, 0.20, 0.075, '#E88AA0', 0.9, [230, 150, 170]], [0.15, 0.13, 0.06, '#F2E6C0', 0.95, [230, 220, 180]], [0.38, 0.85, 0.085, '#7A4AA8', 0.85, [150, 110, 200]], [0.84, 0.84, 0.07, '#E0662A', 0.9, 0], [0.10, 0.44, 0.04, '#5AB0A0', 0.9, 0], [0.66, 0.90, 0.035, '#F2E6C0', 0.9, 0], [0.90, 0.38, 0.03, '#C83A3A', 0.95, 0], [0.14, 0.82, 0.035, '#E8B83A', 0.9, 0], [0.52, 0.10, 0.025, '#E0662A', 0.95, 0], [0.33, 0.52, 0.045, '#F2E6C0', 0.75, 0], [0.63, 0.44, 0.05, '#C83A3A', 0.7, 0], [0.70, 0.66, 0.045, '#2A62B0', 0.75, 0]];
  for (const [u, v, r, c, a, halo] of all) wash(u * W, v * H, r * W, c, a, halo);
  // The writing: rings let into rings, bites out of their edges, and the lines that carry a name from one to the next.
  pen.lineCap = 'round';
  const line = (x, y, r, from, to, w, c) => { pen.strokeStyle = c; pen.lineWidth = w; pen.beginPath(); pen.arc(x, y, r, from, to); pen.stroke(); };
  const gold = 'rgba(246,222,160,0.92)';
  for (let k = 0; k < 7; k += 1) {
    const a = k * 0.9 + 0.3;
    const [x, y, r] = [cx + cos(a) * R * 0.86, cy + sin(a) * R * 0.86, R * (0.10 + 0.05 * (k % 3))];
    line(x, y, r, a + 1.7, a + 4.6, 2.4, gold);
    if (k % 2) line(x, y, r * 0.55, 0, TAU, 1.4, gold);
    for (let j = 0; j < k % 4; j += 1) { pen.fillStyle = gold; pen.beginPath(); pen.arc(x + cos(a + 2.6 + j * 0.4) * r * 0.72, y + sin(a + 2.6 + j * 0.4) * r * 0.72, 2.6, 0, TAU); pen.fill(); }
  }
  line(cx, cy, R * 0.94, 0.5, 5.9, 2.4, gold);
  line(cx, cy, R * 1.12, 0, TAU, 1.3, gold);
  for (const [a, b] of [[[cx + R * 0.8, cy + R * 0.5], [0.74 * W, 0.44 * H]], [[cx - R * 0.6, cy + R * 0.78], [0.25 * W, 0.55 * H]], [[0.33 * W, 0.70 * H], [0.38 * W, 0.79 * H]], [[0.70 * W, 0.62 * H], [0.60 * W, 0.68 * H]]]) trail(pen, [a, b], 1.6, gold);
  for (const [u, v, r] of [[0.74, 0.55, 0.12], [0.25, 0.63, 0.09], [0.38, 0.85, 0.06]]) { line(u * W, v * H, r * W, u * 9, u * 9 + 4.4, 1.8, 'rgba(20,14,20,0.85)'); line(u * W + r * 30, v * H - r * 40, r * W * 0.4, 0, TAU, 1.4, 'rgba(20,14,20,0.8)'); }
  age(pen, W, H, { glaze: 0.02, cracks: 30, weave: 0.05, edge: 0.15, seed: 245 });
}

// A print from three blocks: the great wave, its claws out, a small white mountain, and what it has got hold of.
function wave(pen, W, H) {
  const roll = dice(251);
  const [dark, mid, pale, foam, line] = ['#16335E', '#2E659A', '#9CC0CC', '#F2EAD6', '#12264A'];
  const g = pen.createLinearGradient(0, 0, 0, H * 0.75);
  g.addColorStop(0, '#C8B898');
  g.addColorStop(0.45, '#E8D8B4');
  g.addColorStop(1, '#B8AA98');
  pen.fillStyle = g;
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 26; k += 1) bloom(pen, roll() * W, roll() * H * 0.45, 40 + roll() * 90, [250, 236, 206], 0.22, 0.5);
  const P = (u, v) => [u * W, v * H];
  const bez = (a, b, c, d, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const q = 1 - t; return [0, 1].map((k) => (q * q * q * a[k] + 3 * q * q * t * b[k] + 3 * q * t * t * c[k] + t * t * t * d[k]) * (k ? H : W)); });
  // The mountain, far and small.
  poly(pen, [P(0.50, 0.70), P(0.595, 0.555), P(0.625, 0.535), P(0.655, 0.555), P(0.76, 0.70)], '#5A7A98');
  poly(pen, [P(0.560, 0.61), P(0.595, 0.555), P(0.625, 0.535), P(0.655, 0.555), P(0.692, 0.615), P(0.665, 0.60), P(0.645, 0.63), P(0.625, 0.60), P(0.605, 0.635), P(0.585, 0.60)], foam);
  // A swell: its body, then the paler bands that run with it, each curve a step on from the last.
  const banded = (outer, inner, stripes, seed) => {
    poly(pen, [...outer, ...inner], dark);
    const n = min(outer.length, inner.length);
    const back = [...inner].reverse();
    for (let k = 0; k < stripes; k += 1) {
      const f = (k + 0.6) / stripes;
      const w = 0.30 / stripes;
      const run = (s) => Array.from({ length: n }, (_, i) => { const e = f + s * w * sin((i / (n - 1)) * PI) ** 0.7; return [mix(outer[i][0], back[i][0], e), mix(outer[i][1], back[i][1], e)]; });
      poly(pen, [...run(-1), ...run(1).reverse()], (k + seed) % 3 ? mid : pale);
    }
  };
  // One finger of foam: a hook that thins as it bends, splitting twice.
  const claw = (x, y, a, l, turn, depth = 0) => {
    const points = [[x, y]];
    let b = a;
    for (let j = 0; j < 7; j += 1) { b += turn * 0.27; x += cos(b) * l * 0.16; y += sin(b) * l * 0.16; points.push([x, y]); }
    for (const [extra, c] of [[3.4, line], [0, foam]]) points.slice(1).forEach((p, j) => trail(pen, [points[j], p], max(0.8, l * 0.25 * (1 - j / 7.5)) + extra, c));
    if (depth < 2) for (const j of [2, 4]) claw(points[j][0], points[j][1], b - turn * (1.9 - j * 0.24), l * 0.60, turn, depth + 1);
  };
  const froth = (points, r, seed) => {
    const spin = dice(seed);
    const blobs = points.flatMap(([x, y]) => [0, 1, 2].map(() => [x + (spin() - 0.5) * r * 1.5, y + (spin() - 0.5) * r * 1.5, r * (0.45 + spin() * 0.55)]));
    for (const [extra, c] of [[2, line], [0, foam]]) for (const [x, y, q] of blobs) { pen.fillStyle = c; pen.beginPath(); pen.arc(x, y, q + extra, 0, TAU); pen.fill(); }
    for (const [x, y, q] of blobs) { pen.strokeStyle = 'rgba(46,101,154,0.55)'; pen.lineWidth = 1.2; pen.beginPath(); pen.arc(x, y, q * 0.55, 0.4, 2.8); pen.stroke(); }
  };
  const far = bez([1.02, 0.44], [0.90, 0.50], [0.80, 0.66], [0.62, 0.74]);
  banded(far, bez([0.60, 0.99], [0.76, 0.98], [0.92, 0.96], [1.02, 0.94]), 7, 1);
  froth(far.slice(0, 11), 8, 252);
  for (const i of [1, 4, 7, 10]) claw(far[i][0], far[i][1], PI * 0.95, 26, -1);
  // The great one: up its back from the left, over the top and down the inside of the curl.
  const back = [...bez([-0.02, 0.50], [0.05, 0.22], [0.16, 0.06], [0.31, 0.07], 15), ...bez([0.31, 0.07], [0.43, 0.08], [0.50, 0.17], [0.525, 0.30], 11).slice(1)];
  const face = [...bez([0.525, 0.30], [0.47, 0.22], [0.40, 0.21], [0.345, 0.27], 8), ...bez([0.345, 0.27], [0.25, 0.40], [0.29, 0.70], [0.54, 0.83], 18).slice(1)];
  poly(pen, [P(-0.02, 1.02), P(-0.02, 0.5), ...back, ...face, P(0.54, 1.02)], dark);
  const inner = bez([0.345, 0.27], [0.25, 0.40], [0.29, 0.70], [0.54, 0.83], 26);
  const outer = bez([0.20, 0.15], [0.02, 0.32], [0.02, 0.76], [0.22, 0.98], 26);
  for (let k = 0; k < 8; k += 1) {
    const f = (k + 0.45) / 8;
    const run = (s) => inner.map((p, i) => { const e = f + s * 0.034 * sin((i / 26) * PI) ** 0.6; return [mix(p[0], outer[i][0], e), mix(p[1], outer[i][1], e)]; });
    poly(pen, [...run(-1), ...run(1).reverse()], k % 3 === 1 ? pale : mid);
  }
  froth([...back.slice(9), ...face.slice(0, 7)], 15, 253);
  froth(back.slice(4, 14), 9, 254);
  for (const [i, l] of [[13, 36], [15, 42], [17, 50], [19, 56], [21, 62], [23, 62], [25, 58]]) claw(back[i][0], back[i][1], -0.1 + (i - 13) * 0.115, l, 1);
  for (const [i, l] of [[1, 44], [3, 42], [5, 38], [7, 32]]) claw(face[i][0], face[i][1], PI * 0.42, l, 0.9);
  // The box, going over in the trough.
  pen.save();
  pen.translate(W * 0.655, H * 0.745);
  pen.rotate(0.62);
  const b = W * 0.030;
  pen.lineJoin = 'round';
  for (const [x, y, w, h, c] of [[-b, -b * 2.1, b * 2, b * 4.2, '#2A57A8'], [-b * 1.14, -b * 2.4, b * 2.28, b * 0.42, '#1C3E80'], [-b * 1.14, b * 1.95, b * 2.28, b * 0.30, '#1C3E80'], [-b * 0.2, -b * 2.8, b * 0.4, b * 0.4, '#F2EAD6']]) { pen.fillStyle = c; pen.strokeStyle = line; pen.lineWidth = 2.2; pen.fillRect(x, y, w, h); pen.strokeRect(x, y, w, h); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k += 1) { pen.fillStyle = k ? '#1C3E80' : '#F6E6A8'; pen.fillRect(s * b * 0.47 - b * 0.33, -b * 1.72 + k * b * 0.93, b * 0.66, b * 0.68); pen.strokeRect(s * b * 0.47 - b * 0.33, -b * 1.72 + k * b * 0.93, b * 0.66, b * 0.68); }
  trail(pen, [[0, -b * 1.9], [0, b * 1.95]], 2, line);
  pen.restore();
  // The sea in front, one long swell with its own small claws.
  const near = [...bez([0.20, 0.99], [0.34, 0.74], [0.46, 0.80], [0.60, 0.87], 14), ...bez([0.60, 0.87], [0.74, 0.92], [0.88, 0.84], [1.02, 0.76], 13).slice(1)];
  poly(pen, [...near, P(1.02, 1.02), P(0.2, 1.02)], dark);
  for (let k = 0; k < 4; k += 1) { const lift = 0.045 + k * 0.045; poly(pen, [...near.map(([x, y], i) => [x, y + H * (lift - 0.012 * sin(i * 0.5 + k))]), ...near.map(([x, y], i) => [x, y + H * (lift + 0.012 + 0.008 * sin(i * 0.8 + k * 2))]).reverse()], k % 2 ? pale : mid); }
  froth(near.slice(3, 13), 8, 255);
  for (const i of [4, 6, 8, 10, 12]) claw(near[i][0], near[i][1], -PI * 0.42, 24, 1);
  for (let k = 0; k < 150; k += 1) { const t = roll(); pen.fillStyle = foam; pen.beginPath(); pen.arc(W * (0.36 + 0.28 * t + (roll() - 0.5) * 0.12), H * (0.28 + 0.34 * t * roll() + roll() * 0.12), 0.8 + roll() ** 2 * 2.6, 0, TAU); pen.fill(); }
  // A name down a red-edged slip, and the paper's own grain through it all.
  pen.fillStyle = '#EADCB8';
  pen.fillRect(W * 0.925, H * 0.05, W * 0.035, H * 0.20);
  pen.strokeStyle = '#A83A2A';
  pen.lineWidth = 2;
  pen.strokeRect(W * 0.925, H * 0.05, W * 0.035, H * 0.20);
  for (let k = 0; k < 5; k += 1) { pen.strokeStyle = '#2A2420'; pen.lineWidth = 2; pen.beginPath(); pen.arc(W * 0.9425, H * (0.075 + k * 0.037), W * 0.009, k, k + 4.6); pen.stroke(); if (k % 2) { pen.beginPath(); pen.arc(W * 0.9425, H * (0.075 + k * 0.037), W * 0.004, 0, TAU); pen.stroke(); } }
  for (let k = 0; k < 2400; k += 1) { pen.fillStyle = roll() > 0.5 ? 'rgba(255,250,230,0.10)' : 'rgba(40,30,20,0.08)'; pen.fillRect(roll() * W, roll() * H, 5 + roll() * 22, 1); }
  age(pen, W, H, { glaze: 0.06, cracks: 0, weave: 0, edge: 0.12, seed: 256 });
}

// Four leaves out of a schoolmaster's journal, things he dreamt: each a quarter of the sheet.
function dreams(pen, W, H) {
  const roll = dice(261);
  const [w, h] = [W / 2, H / 2];
  const sketch = (points, width = 1.6, times = 3, a = 0.7) => { for (let k = 0; k < times; k += 1) trail(pen, points.map(([x, y]) => [x + (roll() - 0.5) * 3.2, y + (roll() - 0.5) * 3.2]), width * (0.5 + roll() * 0.7), 'rgba(34,22,20,' + a + ')'); };
  const loop = (x, y, r, squash = 1, times = 3) => sketch(Array.from({ length: 34 }, (_, k) => [x + cos((k / 32) * TAU) * r, y + sin((k / 32) * TAU) * r * squash]), 1.5, times);
  const hatch = (x, y, bw, bh, n, a = 0.32) => { for (let k = 0; k < n; k += 1) { const t = roll() * bw; const s = roll() * bh; trail(pen, [[x + t, y + s], [x + t - 13, y + s + 17]], 0.9, 'rgba(34,22,20,' + a + ')'); } };
  const words = (x, y, bw, rows) => { for (let r = 0; r < rows; r += 1) for (let u = 0; u < bw * (r === rows - 1 ? 0.6 : 1); u += 10 + roll() * 6) { const l = 8 + roll() * 15; sketch(Array.from({ length: 7 }, (_, k) => [x + u + (k / 6) * l, y + r * 14 + sin(k * 2.4 + u) * 3.2]), 1.2, 1, 0.75); u += l; } };
  const cells = [
    (x, y) => { // The box.
      sketch([[x + 142, y + 60], [x + 142, y + 272], [x + 262, y + 272], [x + 262, y + 60], [x + 142, y + 60]], 2.4, 5);
      sketch([[x + 132, y + 62], [x + 272, y + 62], [x + 266, y + 46], [x + 138, y + 46], [x + 132, y + 62]], 2, 4);
      sketch([[x + 194, y + 45], [x + 195, y + 28], [x + 210, y + 28], [x + 210, y + 45]], 2, 3);
      sketch([[x + 202, y + 64], [x + 202, y + 270]], 2, 3);
      for (const s of [0, 1]) for (let k = 0; k < 4; k += 1) sketch([[x + 152 + s * 56, y + 74 + k * 48], [x + 194 + s * 56, y + 74 + k * 48], [x + 194 + s * 56, y + 112 + k * 48], [x + 152 + s * 56, y + 112 + k * 48], [x + 152 + s * 56, y + 74 + k * 48]], 1.4, 2);
      hatch(x + 146, y + 62, 114, 196, 330, 0.36);
      for (let k = 0; k < 26; k += 1) { const a = -PI * (0.12 + 0.76 * (k / 25)); trail(pen, [[x + 202 + cos(a) * 24, y + 30 + sin(a) * 12], [x + 202 + cos(a) * 54, y + 30 + sin(a) * 26]], 1, 'rgba(34,22,20,0.45)'); }
      hatch(x + 80, y + 262, 260, 14, 90);
      words(x + 26, y + 96, 88, 9);
      words(x + 292, y + 150, 80, 8);
    },
    (x, y) => { // The watch, open, and what is written in it.
      loop(x + 202, y + 176, 96, 1, 5);
      loop(x + 202, y + 176, 84, 1, 3);
      gallifrey(x + 202, y + 176, 66);
      sketch([[x + 192, y + 80], [x + 194, y + 60], [x + 212, y + 60], [x + 212, y + 80]], 2, 4);
      loop(x + 203, y + 44, 17, 1, 4);
      for (let k = 0; k < 11; k += 1) loop(x + 224 + k * 13, y + 42 - 15 * sin(k * 0.34), 7, 0.62, 2);
      for (let k = 0; k < 70; k += 1) { const a = roll() * TAU; const r = 88 + roll() * 7; trail(pen, [[x + 202 + cos(a) * r, y + 176 + sin(a) * r], [x + 202 + cos(a + 0.12) * r, y + 176 + sin(a + 0.12) * r]], 1.4, 'rgba(34,22,20,0.5)'); }
      words(x + 24, y + 250, 88, 4);
      words(x + 300, y + 104, 74, 6);
    },
    (x, y) => { // A dog, of a kind.
      sketch([[x + 92, y + 232], [x + 74, y + 162], [x + 236, y + 156], [x + 262, y + 230], [x + 92, y + 232]], 2.4, 5);
      sketch([[x + 74, y + 162], [x + 112, y + 140], [x + 262, y + 138], [x + 236, y + 156]], 2, 4);
      sketch([[x + 262, y + 138], [x + 284, y + 214], [x + 262, y + 230]], 2, 4);
      sketch([[x + 226, y + 142], [x + 236, y + 116]], 6, 5);
      sketch([[x + 206, y + 116], [x + 200, y + 74], [x + 258, y + 70], [x + 322, y + 92], [x + 324, y + 112], [x + 262, y + 120], [x + 206, y + 116]], 2.2, 5);
      sketch([[x + 244, y + 82], [x + 296, y + 90], [x + 292, y + 102], [x + 246, y + 99], [x + 244, y + 82]], 2, 3);
      hatch(x + 252, y + 82, 38, 6, 40, 0.5);
      for (const s of [0, 1]) { sketch([[x + 214 + s * 25, y + 74], [x + 210 + s * 25, y + 46]], 1.4, 3); loop(x + 210 + s * 25, y + 40, 8, 0.7, 3); }
      sketch([[x + 78, y + 164], [x + 48, y + 130], [x + 40, y + 122]], 1.6, 3);
      for (let k = 0; k < 6; k += 1) loop(x + 112 + k * 17, y + 176 + (k % 2) * 13, 4.5, 1, 2);
      sketch([[x + 122, y + 204], [x + 210, y + 201], [x + 213, y + 218], [x + 124, y + 220], [x + 122, y + 204]], 1.4, 2);
      hatch(x + 100, y + 160, 158, 56, 170);
      hatch(x + 72, y + 230, 220, 10, 100);
      words(x + 40, y + 266, 310, 3);
    },
    (x, y) => { // The thing on the stairs, with one eye.
      sketch([[x + 138, y + 268], [x + 164, y + 146], [x + 252, y + 146], [x + 288, y + 268], [x + 138, y + 268]], 2.4, 5);
      sketch([[x + 164, y + 146], [x + 170, y + 106], [x + 246, y + 106], [x + 252, y + 146]], 2, 4);
      for (const k of [0, 1, 2]) sketch([[x + 168, y + 116 + k * 10], [x + 248, y + 116 + k * 10]], 1.4, 2);
      sketch([[x + 176, y + 106], [x + 180, y + 82], [x + 208, y + 68], [x + 236, y + 82], [x + 240, y + 106]], 2.2, 4);
      sketch([[x + 200, y + 84], [x + 128, y + 80]], 2.6, 4);
      loop(x + 122, y + 80, 11, 1, 4);
      loop(x + 122, y + 80, 4, 1, 4);
      sketch([[x + 178, y + 140], [x + 104, y + 148]], 2.4, 4);
      loop(x + 98, y + 149, 8, 1, 3);
      sketch([[x + 200, y + 142], [x + 126, y + 164]], 2, 3);
      for (const s of [0, 1]) sketch([[x + 188 + s * 38, y + 76], [x + 184 + s * 42, y + 62]], 4, 4);
      for (let r = 0; r < 4; r += 1) for (let k = 0; k < 5; k += 1) { const t = (r + 0.6) / 4; loop(x + 213 + (k - 2) * (18 + t * 8), y + 146 + t * 118, 7, 1, 2); }
      hatch(x + 236, y + 100, 40, 160, 180, 0.42);
      hatch(x + 120, y + 266, 210, 10, 100);
      words(x + 24, y + 200, 88, 5);
      words(x + 304, y + 66, 74, 8);
    },
  ];
  const gallifrey = (x, y, r) => { for (const [dx, dy, q] of [[0, 0, 1], [0, 0, 0.86], [0.42, -0.2, 0.30], [-0.36, 0.34, 0.36], [-0.30, -0.44, 0.22], [0.26, 0.50, 0.20], [0.42, -0.2, 0.14], [-0.36, 0.34, 0.18]]) loop(x + dx * r, y + dy * r, q * r, 1, 2); for (const a of [0.3, 1.9, 3.6, 5.2]) sketch([[x + cos(a) * r * 0.3, y + sin(a) * r * 0.3], [x + cos(a) * r * 0.86, y + sin(a) * r * 0.86]], 1.2, 2); };
  cells.forEach((draw, k) => {
    const [x, y] = [(k % 2) * w, floor(k / 2) * h];
    pen.save();
    pen.beginPath();
    pen.rect(x, y, w, h);
    pen.clip();
    pen.fillStyle = ['#C8AE7E', '#BFA474', '#CDB588', '#C2A878'][k];
    pen.fillRect(x, y, w, h);
    for (let j = 0; j < 46; j += 1) bloom(pen, x + roll() * w, y + roll() * h, 20 + roll() * 60, roll() > 0.5 ? [226, 204, 158] : [140, 104, 62], 0.22);
    bloom(pen, x + w * roll(), y + h * roll(), 44, [90, 56, 26], 0.35);
    draw(x, y);
    const edge = pen.createRadialGradient(x + w / 2, y + h / 2, h * 0.35, x + w / 2, y + h / 2, w * 0.62);
    edge.addColorStop(0, 'rgba(70,40,14,0)');
    edge.addColorStop(1, 'rgba(70,40,14,0.55)');
    pen.fillStyle = edge;
    pen.fillRect(x, y, w, h);
    pen.restore();
  });
}

// A corner late at night, one lit window in the whole street, and something parked across the road from it.
function late(pen, W, H) {
  const roll = dice(271);
  const P = (points) => points.map(([u, v]) => [u * W, v * H]);
  // Paint laid inside an outline: n strokes of c, going from one colour to the other across it.
  const fill = (points, c0, c1, n, l, w, a = 0, down = true) => {
    const q = P(points);
    poly(pen, q, c0);
    pen.save();
    pen.beginPath();
    q.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.clip();
    const [xs, ys] = [q.map((p) => p[0]), q.map((p) => p[1])];
    const [x0, x1, y0, y1] = [min(...xs), max(...xs), min(...ys), max(...ys)];
    for (let k = 0; k < n; k += 1) { const [s, t] = [roll(), roll()]; dab(pen, mix(x0, x1, s), mix(y0, y1, t), a, l, w, lit(blend(rgb(c0), rgb(c1), clamp((down ? t : s) + (roll() - 0.5) * 0.35)), 0.88 + roll() * 0.24), 0.05, 0.8, 0.14); }
    pen.restore();
  };
  pen.lineCap = 'round';
  fill([[0, 0], [1, 0], [1, 1], [0, 1]], '#0E1A1A', '#16221E', 500, 40, 12);
  // Across the street: shut shops, and blinds half down over them.
  fill([[0, 0], [0.66, 0], [0.66, 0.24], [0.36, 0.30], [0.36, 0.60], [0, 0.66]], '#3E2A22', '#5A3426', 900, 16, 5);
  for (const [u, k] of [[0.045, 0], [0.150, 1], [0.250, 0], [0.345, 1], [0.44, 0], [0.54, 1]]) {
    const v = 0.02;
    fill([[u, v], [u + 0.062, v], [u + 0.062, v + 0.22 - u * 0.04], [u, v + 0.22 - u * 0.04]], '#0C1414', '#14201E', 50, 14, 5);
    fill([[u, v], [u + 0.062, v], [u + 0.062, v + 0.08 + k * 0.05], [u, v + 0.08 + k * 0.05]], '#5E7A4E', '#46603E', 40, 14, 4);
    trail(pen, P([[u - 0.004, v + 0.226 - u * 0.04], [u + 0.068, v + 0.224 - u * 0.04]]), 4, '#8A6248');
  }
  fill([[0, 0.31], [0.36, 0.30], [0.36, 0.35], [0, 0.37]], '#2E4A3A', '#1E362C', 120, 20, 5);
  for (const u of [0.02, 0.13, 0.24]) fill([[u, 0.40], [u + 0.09, 0.395], [u + 0.09, 0.60], [u, 0.61]], '#0A1412', '#24342A', 90, 14, 5, PI / 2);
  // The box, under no lamp but its own.
  const bx = 0.115;
  fill([[bx, 0.345], [bx + 0.105, 0.345], [bx + 0.105, 0.705], [bx, 0.705]], '#1E3F8A', '#122A62', 260, 13, 4.5, PI / 2, false);
  fill([[bx - 0.008, 0.325], [bx + 0.113, 0.325], [bx + 0.113, 0.355], [bx - 0.008, 0.355]], '#16306E', '#1E3F8A', 40, 12, 4);
  fill([[bx + 0.012, 0.298], [bx + 0.093, 0.298], [bx + 0.100, 0.326], [bx + 0.005, 0.326]], '#16306E', '#122A62', 26, 12, 4);
  fill([[bx - 0.010, 0.700], [bx + 0.115, 0.700], [bx + 0.115, 0.720], [bx - 0.010, 0.720]], '#122A62', '#0E2050', 26, 12, 4);
  for (const s of [0, 1]) for (let k = 0; k < 4; k += 1) { const [x, y] = [bx + 0.011 + s * 0.046, 0.375 + k * 0.080]; if (k) { trail(pen, P([[x, y], [x + 0.037, y], [x + 0.037, y + 0.062], [x, y + 0.062], [x, y]]), 2, '#0E2050'); } else { fill([[x, y], [x + 0.037, y], [x + 0.037, y + 0.058], [x, y + 0.058]], '#F4E8B0', '#E8C870', 18, 7, 4); trail(pen, P([[x + 0.0185, y], [x + 0.0185, y + 0.058]]), 2, '#1E3F8A'); trail(pen, P([[x, y + 0.029], [x + 0.037, y + 0.029]]), 2, '#1E3F8A'); } }
  pen.fillStyle = '#FFF8DC';
  pen.fillRect((bx + 0.046) * W, 0.272 * H, 0.013 * W, 0.030 * H);
  bloom(pen, (bx + 0.052) * W, 0.285 * H, 26, [220, 232, 255], 0.55);
  fill([[0, 0.66], [0.36, 0.60], [0.36, 0.66], [0, 0.73]], '#2A3A34', '#3A4A40', 120, 22, 5, -0.12);
  // The pavement, with the window's light across it.
  fill([[0, 0.73], [0.36, 0.655], [1, 0.90], [1, 1], [0, 1]], '#26362E', '#18241E', 420, 34, 8, 0.12);
  fill([[0.10, 1], [0.26, 0.78], [0.36, 0.70], [0.72, 0.86], [1, 0.93], [1, 1]], '#8A9A6A', '#5E7450', 380, 30, 7, 0.10);
  fill([[0.14, 1], [0.29, 0.78], [0.365, 0.715], [0.60, 0.82], [0.70, 1]], '#B4BA84', '#7E9062', 220, 26, 6, 0.10);
  // The window: a wedge of light with the whole inside in it.
  fill([[0.36, 0.33], [1, 0.27], [1, 0.90], [0.36, 0.68]], '#F2E4A2', '#E4CC7C', 700, 24, 8);
  fill([[0.36, 0.33], [0.40, 0.325], [0.40, 0.69], [0.36, 0.68]], '#C8C488', '#A8A870', 60, 16, 6, PI / 2);
  fill([[0.80, 0.33], [0.868, 0.325], [0.868, 0.73], [0.80, 0.70]], '#C87A2E', '#9A5420', 110, 16, 5, PI / 2);
  // The counter, cherry red, running off to the point; urns behind it.
  fill([[0.42, 0.625], [0.80, 0.56], [1, 0.61], [1, 0.655], [0.50, 0.665]], '#A84A26', '#C8683A', 160, 24, 5, -0.03);
  fill([[0.42, 0.63], [0.50, 0.668], [1, 0.66], [1, 0.83], [0.60, 0.74], [0.42, 0.68]], '#5A2414', '#3A160E', 190, 22, 6, 0.06);
  for (const x of [0.905, 0.955]) { fill([[x, 0.36], [x + 0.036, 0.355], [x + 0.036, 0.55], [x, 0.55]], '#D8DCD4', '#7E8A84', 60, 12, 5, PI / 2, false); trail(pen, P([[x + 0.006, 0.37], [x + 0.006, 0.54]]), 3, '#FFFFF4'); }
  // Who is in: a man by himself with his back to us, a couple who do not look at each other, and the boy in white.
  const who = (x, y, s, coat, hat, skin = '#C8906A') => {
    fill([[x - 0.030 * s, y + 0.165 * s], [x - 0.036 * s, y + 0.075 * s], [x - 0.018 * s, y + 0.045 * s], [x + 0.018 * s, y + 0.045 * s], [x + 0.036 * s, y + 0.075 * s], [x + 0.030 * s, y + 0.165 * s]], coat[0], coat[1], 60, 12, 4, PI / 2, false);
    bloom(pen, x * W, (y + 0.020 * s) * H, 14 * s, rgb(skin), 1);
    fill([[x - 0.012 * s, y], [x + 0.012 * s, y], [x + 0.010 * s, y + 0.045 * s], [x - 0.010 * s, y + 0.045 * s]], skin, '#8A5A40', 20, 6, 4);
    if (hat) { fill([[x - 0.015 * s, y - 0.026 * s], [x + 0.015 * s, y - 0.026 * s], [x + 0.016 * s, y + 0.004 * s], [x - 0.016 * s, y + 0.004 * s]], hat, '#14181A', 18, 8, 4); trail(pen, P([[x - 0.026 * s, y + 0.006 * s], [x + 0.026 * s, y + 0.004 * s]]), 5 * s, '#1E2426'); }
  };
  who(0.545, 0.475, 1.0, ['#2A3440', '#141C24'], '#3A4650');
  who(0.700, 0.420, 1.0, ['#26323E', '#121A22'], '#3E4A54');
  who(0.755, 0.425, 0.95, ['#C83A2A', '#7E1E18'], null, '#E0A880');
  for (let k = 0; k < 40; k += 1) dab(pen, W * (0.755 + (roll() - 0.5) * 0.026), H * (0.424 + (roll() - 0.5) * 0.035), roll() * 3, 7, 3, blend(rgb('#A83A1A'), rgb('#6A2010'), roll()), 0.2, 0.9);
  who(0.845, 0.440, 0.95, ['#F6F4E6', '#C4C8B8'], null);
  fill([[0.826, 0.424], [0.862, 0.418], [0.864, 0.440], [0.828, 0.444]], '#FFFFF4', '#D8DACA', 16, 7, 4);
  for (const x of [0.62, 0.665, 0.79]) { fill([[x, 0.575], [x + 0.011, 0.574], [x + 0.010, 0.602], [x + 0.001, 0.603]], '#F6F2E2', '#B8B4A4', 8, 6, 3, PI / 2); }
  for (const x of [0.49, 0.585, 0.635]) { trail(pen, P([[x, 0.70], [x, 0.80]]), 4, '#5A3A22'); trail(pen, P([[x - 0.013, 0.695], [x + 0.013, 0.697]]), 7, '#8A4A2A'); }
  // The glass, one long curve of it, and the band over it with its name in lights.
  pen.fillStyle = 'rgba(190,220,190,0.10)';
  poly(pen, P([[0.36, 0.33], [0.80, 0.29], [0.80, 0.80], [0.36, 0.68]]), 'rgba(200,226,196,0.10)');
  for (const [a, b] of [[[0.36, 0.33], [0.36, 0.685]], [[0.40, 0.325], [0.40, 0.70]]]) trail(pen, P([a, b]), 5, '#3E5A46');
  trail(pen, P([[0.36, 0.685], [0.62, 0.775], [1, 0.905]]), 9, '#2E4A3A');
  fill([[0.345, 0.225], [1, 0.115], [1, 0.275], [0.345, 0.335]], '#2E3A2A', '#1A241C', 260, 30, 7, -0.12);
  trail(pen, P([[0.345, 0.336], [1, 0.277]]), 5, '#A8B07A');
  for (let k = 0; k < 9; k += 1) { const [x, y, r] = [W * (0.52 + k * 0.047), H * (0.252 - k * 0.0062), 13 + (k % 3) * 2]; pen.strokeStyle = '#E8D48A'; pen.lineWidth = 2.4; pen.beginPath(); pen.arc(x, y, r, k * 1.3, k * 1.3 + 4.9); pen.stroke(); pen.beginPath(); pen.arc(x + (k % 2 ? 4 : -4), y + 2, r * 0.4, 0, TAU); pen.stroke(); }
  bloom(pen, W * 0.66, H * 0.52, 230, [255, 238, 170], 0.16);
  age(pen, W, H, { glaze: 0.05, cracks: 60, edge: 0.30, seed: 275 });
}

// The gallery's picture of itself, before it has been sat for (art-itself.js paints it from the room): its ground
// laid in, umber and a cold grey, as a painter blocks a room in before anybody is in it.
function itself(pen, W, H) {
  cover(pen, W, H, (u, v) => { const k = cloud(u * 3.1 + 7, v * 2.3 + 3); return [mix(48, 96, k) + 22 * v, mix(38, 76, k) + 12 * v, mix(34, 70, k) - 6 * v]; }, { n: 520, l: 74, w: 34, way: (u, v) => -0.5 + 1.4 * cloud(u * 2 + 1, v * 2 + 9), sway: 0.5, tone: 0.1, bristle: 0.14, seed: 61 });
  age(pen, W, H, { glaze: 0.05, weave: 0.04, edge: 0.3, seed: 63 });
}

// Every picture hung flat: its canvas in pixels, the ground it is primed with and its painter.
export const PICTURES = {
  storm: { px: [768, 502], ground: '#22323A', paint: storm },
  portrait: { px: [512, 640], ground: '#2A1A0E', paint: portrait },
  still: { px: [640, 480], ground: '#160D07', paint: still },
  burst: { px: [608, 704], ground: '#100B19', paint: burst },
  stars: { px: [704, 560], ground: '#394E72', paint: stars },
  walker: { px: [448, 576], ground: '#B8C0C8', paint: walker },
  gold: { px: [448, 640], ground: '#B07A22', paint: gold },
  dots: { px: [512, 384], ground: '#E8B8A0', paint: dots },
  winter: { px: [576, 416], ground: '#B0B8B8', paint: winter },
  profile: { px: [320, 320], ground: '#4A8A90', paint: profile },
  canal: { px: [768, 288], ground: '#7AA0A8', paint: canal },
  lilies: { px: [1024, 372], ground: '#4A6E8E', paint: lilies },
  sunset: { px: [900, 600], ground: '#4A3438', paint: sunset },
  sunflowers: { px: [480, 600], ground: '#8CC8B4', paint: sunflowers },
  circles: { px: [540, 720], ground: '#0C0C16', paint: circles },
  wave: { px: [960, 656], ground: '#E8D8B4', paint: wave },
  late: { px: [860, 480], ground: '#14201E', paint: late },
  dreams: { px: [800, 640], ground: '#C8AE7E', paint: dreams },
  itself: { px: [800, 600], ground: '#3A2C20', paint: itself },
};

export { cover, age, bloom, cloud, dice, ramp, rgb, blend, lit, ink, clamp, mix, smooth };
