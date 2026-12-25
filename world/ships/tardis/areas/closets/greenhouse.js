// The greenhouse, behind its sonic door (kit.js has the room's coordinates): a great palm house, come
// into half way up. The door gives on an iron gallery among the crowns; five metres down an iron
// stair lies the hall, with its lily pool, its beds and its bench under a long lean-to roof, a rock
// whose water falls the whole height of the house, and under the gallery a grotto where things
// grow that never saw this sun. All of it is lit by one low sun and the sky. Where the sun
// falls is drawn once, from the sun's own side, as the room is first seen (sunMap): every leaf, bar
// and grating throws its true shadow. How much sky and sun reach the air itself is worked out as the
// room is built, on a grid of cells (air): the dark under the leaves and the light in the mist.
import { THREE, FRONT, FLOOR_UP, std, basic, canvasTex, heap, lighting, panel, shell, tiling } from './kit.js';
import { metal } from '../../worn.js';
import { roundel } from '../../kit.js';
import { CLEAR } from '../../plan.js';
import { LEAVES, CELL, leafPicture, dice, clamp } from './greenhouse-leaves.js';

const TAU = Math.PI * 2;
const LOW = -5;                                       // the hall's floor
const NAVE = 5.5;                                     // how far in the open height goes, to its great window
const END = 14.5;                                     // the hall's far wall
const SPRING = 2.6;                                   // where the vault springs from the walls
const RISE = 3.6;
const STAIR = { x: 3.13, half: 0.73, from: 2.2, to: 7.65, steps: 26 };
const EDGE = { front: 2.24, wing: -2.56, end: 3.94 }; // the gallery's railings: along its front, down its wing, across the wing's end
const CUT = 2.06;                                     // a corridor's round wall stands in the gallery's near right corner: a wall goes across it there, along x - d = CUT
const POOL = { at: [0.5, 10.7], r: 1.63, y: LOW + 0.4 };
const ROCK = { at: [-2.75, 5.12] };
const EYE = { y: 2.35, r: 1.75 };                     // the great window's ring over the hall's girder, and the circles in it: x, y from its middle, radius, glass
const WORDS = [[-0.62, 0.52, 0.62, '#FFB040'], [0.74, 0.44, 0.44, '#3CC8C0'], [0.16, -0.78, 0.55, '#FF8A3A'], [-0.98, -0.44, 0.3, '#48D0B8'], [0.94, -0.44, 0.26, '#FFD060'], [0.1, 0.08, 0.2, '#FF5A40'], [0.1, 1.12, 0.2, '#48D0B8']];
const SUN = new THREE.Vector3(0.40, 0.70, -0.59).normalize();
const leanY = (d) => -0.62 - 0.16 * (d - NAVE);       // the lean-to roof over the hall
const vault = (x) => SPRING + RISE * Math.sqrt(Math.max(0, 1 - (x / 4) ** 2));
const stairY = (d) => LOW * clamp((d - STAIR.from) / (STAIR.to - STAIR.from));
const smooth = (a, b, v) => { const p = clamp((v - a) / (b - a)); return p * p * (3 - 2 * p); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

///////////////
// Where the feet go
///////////////

// The floors, as plan.js has them, for the leaves to keep out of the way of.
const box = (x, d, cx, cd, a, b) => { const p = Math.abs(x - cx) - a; const q = Math.abs(d - cd) - b; return p > 0 && q > 0 ? Math.sqrt(p * p + q * q) : Math.max(p, q); };
const STANDS = [[-2.75, 4.75, 1.25, 1.85], [2.55, 4.95, 2.45, 1.75], [3.8, 1.85, 1.2, 1.35], [-0.7, 0.8, 3.3, 0.35], [-3.45, 10.55, 0.55, 3.95], [4.5, 8.45, 0.5, 1.75], [4.6, 12.05, 0.4, 1.85], [0.5, 14.25, 4.5, 0.25]];
const hallWalk = (x, d) => {
  const off = x - POOL.at[0];
  const on = d - POOL.at[1];
  let s = Math.max(box(x, d, 0.5, 7.5, 4.14, 6.6), 1.9 + CLEAR - Math.sqrt(off * off + on * on));
  for (const [cx, cd, a, b] of STANDS) s = Math.max(s, CLEAR - box(x, d, cx, cd, a, b));
  return s;
};
const slantWalk = (x, d) => (x - d - CUT) / Math.SQRT2 + CLEAR;
// The gallery's two inner corners, rounded about the railing's posts.
const cornerWalk = (x, d, at, on, r) => Math.max(box(x, d, at + Math.sign(at) * 0.2, 2.01, 0.21, 0.22), r + CLEAR - Math.hypot(x - at, d - on));
const galleryWalk = (x, d) => Math.min(Math.max(box(x, d, 0, 1.344, 3.5, 0.476), slantWalk(x, d)), box(x, d, -3.23, 2.6, 0.27, 0.94), cornerWalk(x, d, 2.41, 2.2, 0.02), cornerWalk(x, d, -2.55, 2.23, 0.05));
const stairWalk = (x, d) => Math.max(box(x, d, STAIR.x - 0.01, 4.675, 0.33, 2.975), slantWalk(x, d));
const NEED = 0.43;
// Moves a point of a leaf out of the walker's way, and says how far it had to go.
const FLOORS = [[hallWalk, () => LOW], [galleryWalk, () => 0], [stairWalk, stairY]];
function giveWay(v) {
  let moved = 0;
  for (const [walk, floor] of FLOORS) {
    for (let k = 0; k < 5; k += 1) {
      const up = v.y - floor(-v.z);
      if (up < 0.4 || up > 2.12) break;
      const s = walk(v.x, -v.z);
      if (s >= NEED) break;
      const gx = walk(v.x + 0.02, -v.z) - walk(v.x - 0.02, -v.z);
      const gd = walk(v.x, -v.z + 0.02) - walk(v.x, -v.z - 0.02);
      const g = Math.hypot(gx, gd) || 1;
      const by = NEED + 0.01 - s;
      v.x += (gx / g) * by;
      v.z -= (gd / g) * by;
      moved += by;
    }
  }
  return moved;
}

///////////////
// Pictures
///////////////

function brickPicture(size, height) {
  return canvasTex(size, size, (pen, w, h) => {
    const r = dice(41);
    pen.fillStyle = height ? '#4A4A4A' : '#9A8E76';
    pen.fillRect(0, 0, w, h);
    const bw = w / 4;
    const bh = h / 12;
    const joint = size * 0.009;
    const inks = ['#8A5C48', '#7A4E40', '#96684E', '#6E4A40', '#9C785C', '#84584A', '#5E443C', '#8E6A56'];
    for (let j = 0; j < 12; j += 1) for (let i = 0; i < 4; i += 1) {
      const ink = inks[Math.floor(r(0, 7.99))];
      const level = Math.floor(r(150, 215));
      const [x0, y0] = [i * bw + (j % 2 ? bw / 2 : 0), j * bh];
      const chips = Array.from({ length: 9 }, () => [r(0, bw), r(0, bh), r(1, 5) * (size / 512), r()]);
      for (const x of x0 + bw > w ? [x0, x0 - w] : [x0]) {
        pen.fillStyle = height ? 'rgb(' + level + ',' + level + ',' + level + ')' : ink;
        pen.beginPath();
        pen.roundRect(x + joint, y0 + joint, bw - joint * 2, bh - joint * 2, joint * 1.6);
        pen.fill();
        for (const [cx, cy, s, q] of chips) {
          pen.fillStyle = height ? 'rgba(80,80,80,0.3)' : q < 0.35 ? 'rgba(60,34,26,0.28)' : q < 0.8 ? 'rgba(232,212,186,0.3)' : 'rgba(92,104,50,0.4)';
          pen.beginPath();
          pen.ellipse(x + clamp(cx, joint * 2, bw - joint * 2), y0 + clamp(cy, joint * 2, bh - joint * 2), s * 1.6, s, q * 3, 0, TAU);
          pen.fill();
        }
      }
    }
  });
}
// Fired clay with lime bloomed out of it and green at its foot; dark crumbs of earth.
function clayPicture() {
  return canvasTex(256, 256, (pen, w, h) => {
    const r = dice(47);
    const g = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, ink] of [[0, '#C98058'], [0.3, '#B96C46'], [0.75, '#A85E3C'], [1, '#7A5636']]) g.addColorStop(at, ink);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 46; k += 1) {
      const [x, y, s] = [r(0, w), r(0, h), r(8, 34)];
      const b = pen.createRadialGradient(x, y, 0, x, y, s);
      b.addColorStop(0, y > h * 0.62 && r() < 0.6 ? 'rgba(84,96,48,0.42)' : 'rgba(238,220,196,0.4)');
      b.addColorStop(1, 'rgba(230,214,190,0)');
      pen.fillStyle = b;
      pen.fillRect(x - s, y - s, s * 2, s * 2);
    }
    for (let y = 0; y < h; y += 7) {
      pen.fillStyle = y % 2 ? 'rgba(70,30,16,0.10)' : 'rgba(255,220,190,0.08)';
      pen.fillRect(0, y, w, 2);
    }
  });
}
function earthPicture() {
  return canvasTex(256, 256, (pen, w, h) => {
    const r = dice(53);
    pen.fillStyle = '#33241A';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 900; k += 1) {
      pen.fillStyle = ['#4A3626', '#241810', '#5A4430', '#3C4A20', '#6A5238'][Math.floor(r(0, 4.99))];
      pen.beginPath();
      pen.ellipse(r(0, w), r(0, h), r(1, 6), r(1, 4), r(0, 3), 0, TAU);
      pen.fill();
    }
  });
}
// Silvered bench wood, its grain along the boards.
function woodPicture() {
  return canvasTex(256, 256, (pen, w, h) => {
    const r = dice(59);
    pen.fillStyle = '#8A6E4E';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 160; k += 1) {
      pen.fillStyle = r() < 0.5 ? 'rgba(52,34,20,0.24)' : 'rgba(206,180,140,0.2)';
      pen.fillRect(r(-60, w), r(0, h), r(60, 300), r(0.8, 3));
    }
    for (let k = 0; k < 14; k += 1) {
      pen.fillStyle = 'rgba(44,28,18,0.4)';
      pen.beginPath();
      pen.ellipse(r(0, w), r(0, h), r(3, 12), r(2, 5), 0, 0, TAU);
      pen.fill();
    }
  });
}

// The hall's floor: old flags of every size, dished with walking, moss in the joints. Three metres to a tile.
function flagPicture(size, height) {
  return canvasTex(size, size, (pen, w, h) => {
    const r = dice(43);
    pen.fillStyle = height ? '#3C3C3C' : '#2E3218';
    pen.fillRect(0, 0, w, h);
    if (!height) for (let k = 0; k < 2600; k += 1) { pen.fillStyle = ['#4A5722', '#2C3614', '#66742E', '#3A2E20'][k % 4]; pen.fillRect(r(0, w), r(0, h), 5, 4); }
    const rows = [0.2, 0.16, 0.23, 0.18, 0.23];
    let y = 0;
    for (const [j, tall] of rows.entries()) {
      const bh = tall * h;
      const cuts = [0.22, 0.3, 0.2, 0.28].map((v, k) => v * (0.8 + 0.4 * Math.abs(Math.sin(j * 7.3 + k * 2.9))));
      const sum = cuts.reduce((a, b) => a + b, 0);
      let x = (j * 0.37 % 1) * w;
      for (const [k, cut] of cuts.entries()) {
        const bw = (cut / sum) * w;
        const tone = r(-1, 1);
        const level = Math.floor(r(150, 205));
        const seed = Math.floor(r(1, 900));
        for (const dx of [-w, 0]) {
          if (x + dx + bw < 0 || x + dx > w) continue;
          const q = dice(seed);
          const joint = size * 0.0058;
          pen.save();
          pen.beginPath();
          const [x0, y0, x1, y1] = [x + dx + joint, y + joint, x + dx + bw - joint, y + bh - joint];
          pen.moveTo(x0 + q(2, 14), y0);
          for (const [ax, ay, bx, by] of [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]]) for (let s = 1; s <= 8; s += 1) {
            const u = s / 8.6;
            const wob = q(-1, 1) * size * 0.003;
            pen.lineTo(ax + (bx - ax) * u + (ay === by ? 0 : wob), ay + (by - ay) * u + (ay === by ? wob : 0));
          }
          pen.closePath();
          pen.clip();
          const g = pen.createRadialGradient(x + dx + bw / 2, y + bh / 2, 0, x + dx + bw / 2, y + bh / 2, Math.max(bw, bh) * 0.62);
          if (height) {
            g.addColorStop(0, 'rgb(' + (level - 34) + ',' + (level - 34) + ',' + (level - 34) + ')');
            g.addColorStop(0.8, 'rgb(' + level + ',' + level + ',' + level + ')');
            g.addColorStop(1, 'rgb(' + (level - 40) + ',' + (level - 40) + ',' + (level - 40) + ')');
          } else {
            const base = tone > 0.4 ? [142, 128, 104] : tone > -0.2 ? [122, 114, 98] : tone > -0.7 ? [104, 102, 94] : [132, 108, 84];
            g.addColorStop(0, 'rgb(' + base.map((v) => Math.round(v * 1.06)).join(',') + ')');
            g.addColorStop(0.75, 'rgb(' + base.join(',') + ')');
            g.addColorStop(1, 'rgb(' + base.map((v) => Math.round(v * 0.6)).join(',') + ')');
          }
          pen.fillStyle = g;
          pen.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
          for (let c = 0; c < 16; c += 1) {
            const s = q(18, 60) * (size / 1024);
            const v = q();
            pen.fillStyle = height ? (v < 0.5 ? 'rgba(90,90,90,0.12)' : 'rgba(220,220,220,0.07)') : v < 0.45 ? 'rgba(44,36,26,0.10)' : v < 0.8 ? 'rgba(214,198,166,0.08)' : 'rgba(88,100,44,0.12)';
            pen.beginPath();
            pen.ellipse(q(x0, x1), q(y0, y1), s * q(1, 2.4), s, q(0, 3), 0, TAU);
            pen.fill();
          }
          if (k % 2 === j % 2) {
            pen.strokeStyle = height ? 'rgba(40,40,40,0.8)' : 'rgba(40,36,20,0.75)';
            pen.lineWidth = size * 0.002;
            pen.beginPath();
            let [cx, cy] = [q(x0, x1), y0];
            pen.moveTo(cx, cy);
            while (cy < y1) { cx += q(-16, 16); cy += q(8, 26); pen.lineTo(cx, cy); }
            pen.stroke();
          }
          pen.restore();
        }
        x += bw;
        if (x > w) x -= w;
      }
      y += bh;
    }
  });
}

// The gallery's floor and the stair's treads: cast plates, each with a pierced ring in it and studs round it, half a metre to the tile.
function gratingPicture() {
  return canvasTex(512, 512, (pen, w) => {
    pen.fillStyle = '#E4E4E4';
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = '#6A6A6A';
    pen.lineWidth = 7;
    pen.strokeRect(0, 0, w, w);
    const m = w / 2;
    for (const [d, wide, ink] of [[214, 10, '#FFFFFF'], [206, 5, '#8A8A8A'], [96, 8, '#FFFFFF'], [104, 4, '#8A8A8A']]) { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); pen.arc(m, m, d, 0, TAU); pen.stroke(); }
    for (const x of [44, w - 44]) for (const y of [44, w - 44]) { pen.fillStyle = '#8A8A8A'; pen.beginPath(); pen.arc(x + 2, y + 3, 17, 0, TAU); pen.fill(); pen.fillStyle = '#FFFFFF'; pen.beginPath(); pen.arc(x, y, 15, 0, TAU); pen.fill(); }
    pen.globalCompositeOperation = 'destination-out';
    pen.lineCap = 'round';
    pen.lineWidth = 26;
    for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; pen.beginPath(); pen.moveTo(m + Math.cos(a) * 130, m + Math.sin(a) * 130); pen.lineTo(m + Math.cos(a) * 178, m + Math.sin(a) * 178); pen.stroke(); }
    for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + 0.26; pen.beginPath(); pen.arc(m + Math.cos(a) * 58, m + Math.sin(a) * 58, 17, 0, TAU); pen.fill(); }
    pen.globalCompositeOperation = 'source-over';
  });
}

///////////////
// Light and air
///////////////

const CELLS = { from: [-4.05, -5.1, -14.6], n: [26, 33, 41], size: 0.35 };
const MAP = 2048;                                     // the sun's picture of the room, across

// Shared by every shader of the room, all in the room's own coordinates.
const AIR = `
uniform sampler3D air;
uniform sampler2D grain;
uniform sampler2DShadow sunMap;
uniform mat4 sunAtlas;
uniform float sunReady;
uniform vec3 sunWay;
uniform vec3 sunTint;
uniform vec3 skyTint;
uniform vec3 bounceTint;
uniform float breeze;
uniform float pulse;
uniform vec3 words[${WORDS.length}];
uniform vec3 wordInk[${WORDS.length}];
vec4 airAt(vec3 p) { return texture(air, (p - vec3(${CELLS.from.map((v) => v.toFixed(3)).join(', ')})) / vec3(${CELLS.n.map((v) => (v * CELLS.size).toFixed(3)).join(', ')})); }
float noise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 g = textureLod(grain, (i.xy + vec2(37.0, 17.0) * i.z + f.xy + 0.5) / 256.0, 0.0).rg;
  return mix(g.x, g.y, f.z);
}
// The same, its steps worked out in full: for relief, where the picture's own steps would show as lines.
float relief(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec2 at = ivec2(i.xy + vec2(37.0, 17.0) * i.z);
  vec2 a = texelFetch(grain, at & 255, 0).rg;
  vec2 b = texelFetch(grain, (at + ivec2(1, 0)) & 255, 0).rg;
  vec2 c = texelFetch(grain, (at + ivec2(0, 1)) & 255, 0).rg;
  vec2 d = texelFetch(grain, (at + 1) & 255, 0).rg;
  vec2 g = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  return mix(g.x, g.y, f.z);
}
// How much of the sun reaches p: the room's own things in its picture, then the boughs outside stirring over the glass.
vec3 sunAt(vec3 p, vec3 n) {
  vec3 q = (sunAtlas * vec4(p + n * 0.02 + sunWay * 0.045, 1.0)).xyz;
  float s = 0.0;
  if (sunReady < 0.5) s = airAt(p + n * 0.2).g;
  else {
    float r = 1.7 / ${MAP.toFixed(1)};
    s = texture(sunMap, q) * 0.28;
    s += texture(sunMap, vec3(q.xy + vec2(r, r * 0.4), q.z)) * 0.18;
    s += texture(sunMap, vec3(q.xy + vec2(-r * 0.4, r), q.z)) * 0.18;
    s += texture(sunMap, vec3(q.xy + vec2(-r, -r * 0.4), q.z)) * 0.18;
    s += texture(sunMap, vec3(q.xy + vec2(r * 0.4, -r), q.z)) * 0.18;
  }
  vec2 w = vec2(sin(breeze * 0.6), cos(breeze * 0.47)) * 0.16;
  float bough = noise(vec3(q.xy * 13.0 + w, 1.0)) * 0.6 + noise(vec3(q.xy * 31.0 - w * 2.0, 5.0)) * 0.4;
  s *= mix(0.03, 1.0, smoothstep(0.42, 0.60, bough));
  // Through the great window's coloured panes it comes coloured.
  vec3 tint = vec3(1.0);
  float t = (-${NAVE.toFixed(1)} - p.z) / sunWay.z;
  if (t > 0.05) {
    vec2 at = p.xy + sunWay.xy * t - vec2(0.0, ${EYE.y.toFixed(2)});
    if (dot(at, at) < ${(EYE.r ** 2).toFixed(2)}) for (int i = 0; i < ${WORDS.length}; i++) tint = mix(tint, wordInk[i], smoothstep(0.02, -0.02, distance(at, words[i].xy) - words[i].z));
  }
  return s * tint;
}
vec3 heaven(vec3 d) {
  float s = max(dot(d, sunWay), 0.0);
  vec3 c = mix(vec3(1.50, 1.02, 0.56), vec3(0.38, 0.56, 0.64), smoothstep(-0.02, 0.40, d.y));
  c = mix(c, vec3(0.17, 0.36, 0.52), smoothstep(0.35, 1.0, d.y));
  c += vec3(1.0, 0.66, 0.34) * (pow(s, 5.0) * 0.55 + pow(s, 40.0) * 1.8);
  return c;
}
// What a polished thing sees along r from p: the sky where the way there is clear, else the green dark. The roof's bars show only in what is smooth as water (sharp).
vec3 seenFrom(vec3 p, vec3 r, float sharp) {
  vec4 a = airAt(p + r * 0.5);
  vec4 b = airAt(p + r * 1.3);
  vec4 c = airAt(p + r * 2.8);
  float open = (1.0 - 0.75 * a.a) * (1.0 - 0.75 * b.a) * (1.0 - 0.75 * c.a) * smoothstep(0.02, 0.5, c.r);
  if (sharp > 0.0 && r.y > 0.12 && p.z < -4.0) {
    float t = (-1.35 - p.y) / r.y;
    vec2 at = p.xz + r.xz * t;
    float soft = 0.012 + 0.012 * t;
    float bars = 1.0 - (1.0 - smoothstep(0.012, 0.012 + soft * 2.0, abs(fract((at.x + 4.0) / 0.6 + 0.5) - 0.5) * 0.6)) * 0.8;
    bars *= 1.0 - (1.0 - smoothstep(0.03, 0.03 + soft * 2.0, abs(fract((at.y + 8.6) / 1.6 + 0.5) - 0.5) * 1.6)) * 0.8;
    open *= mix(1.0, bars * (0.45 + 0.55 * smoothstep(0.62, 0.5, noise(vec3(at * 1.1, 11.0)) * 0.6 + noise(vec3(at * 4.0, 13.0)) * 0.4)), sharp * smoothstep(0.12, 0.30, r.y));
  }
  vec3 near = vec3(0.10, 0.13, 0.06) * (a.r + b.r) * 0.5 + bounceTint * (a.b + b.b) * 0.5;
  return mix(near, heaven(r), open);
}
// The shafts the boughs let in, the same all down the sun's way.
float shaft(vec3 p) {
  vec2 q = (sunAtlas * vec4(p, 1.0)).xy;
  return smoothstep(0.62, 0.80, noise(vec3(q * 10.0 + vec2(sin(breeze * 0.05), 0.0) * 0.3, 3.0)) * 0.72 + noise(vec3(q * 27.0, 9.0)) * 0.28);
}
// The air between the eye and p: clear, but for a skin of mist on the hall's floor and water, and the few shafts.
vec3 through(vec3 c, vec3 eye, vec3 p) {
  float far = distance(eye, p);
  vec2 got = vec2(0.0);
  float thick = 0.0;
  float beams = 0.0;
  const int STEPS = AIR_STEPS;
  float off = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < STEPS; i++) {
    vec3 q = mix(eye, p, (float(i) + 0.42 + 0.16 * off) / float(STEPS));
    vec4 a = airAt(q);
    float d = 0.10 + 1.3 * exp(-max(q.y - ${LOW.toFixed(1)}, 0.0) / 0.5) * smoothstep(0.30, 0.80, noise(q * 0.8 + vec3(breeze * 0.05, 0.0, breeze * 0.04)));
    got += a.gr * d;
    thick += d;
    beams += a.g * shaft(q);
  }
  vec2 mean = got / max(thick, 1e-3);
  float f = 1.0 - exp(-0.012 * far * thick / float(STEPS));
  float to = max(dot(normalize(p - eye), sunWay), 0.0);
  vec3 glow = sunTint * mean.x * (0.07 + 0.30 * to * to) + skyTint * mean.y * 0.5;
  return c * (1.0 - f) + glow * f + sunTint * beams / float(STEPS) * (1.0 - exp(-0.05 * far)) * (0.035 + 0.22 * to * to);
}
`;

// What a surface is made of, worked out where it is: each sets diffuseColor, roughnessFactor,
// metalnessFactor and normal, from the place P, the face's way up (rise) and the step between pixels.
const DENT = `
vec3 dented(vec3 n, float h) {
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2));
}`;
const KIND = {
  // Paint over iron, thick and dark: rust where water sits, at the foot of a post and where bar crosses bar, and stained below.
  iron: `
    float slow = noise(P * 1.9) * 0.6 + noise(P * 5.3) * 0.4;
    float mid = noise(P * 13.0);
    float drip = noise(vec3(P.x * 17.0, P.y * 1.3, P.z * 17.0));
    float up = fract(P.y / 0.82 + 0.5) - 0.5;
    float bars = max(smoothstep(-5.30, -5.42, P.z), smoothstep(3.72, 3.86, abs(P.x))) * step(-0.75, P.y);
    float joint = bars * max(exp(-pow(up * 0.82 / 0.035, 2.0)), 0.55 * exp(-max(-up, 0.0) * 0.82 / 0.10) * step(up, 0.0) * drip * 1.6);
    joint = max(joint, exp(-pow(P.y / 0.05, 2.0)) * step(abs(rise), 0.6));
    joint = max(joint, exp(-(P.y - ${LOW.toFixed(1)}) / 0.10) * step(P.y, -4.0));
    joint = max(joint, exp(-pow((P.y - ${SPRING.toFixed(1)}) / 0.07, 2.0)));
    float eaten = joint * 0.62 + slow * 0.62 + mid * 0.16;
    float stain = smoothstep(0.62, 1.05, eaten);
    float gone = smoothstep(0.92, 1.20, eaten);
    vec3 rust = mix(vec3(0.060, 0.024, 0.012), vec3(0.150, 0.066, 0.026), mid);
    vec3 paint = diffuseColor.rgb * (0.78 + 0.34 * slow);
    paint = mix(paint, vec3(0.040, 0.056, 0.022), smoothstep(0.5, 0.9, rise) * 0.35 * smoothstep(0.45, 0.75, slow));
    diffuseColor.rgb = mix(mix(paint, paint * vec3(0.95, 0.62, 0.40), stain * 0.8), rust, gone);
    // Level iron holds the wet.
    float pooled = smoothstep(0.7, 0.95, rise) * smoothstep(0.40, 0.62, noise(P * 1.5 + 4.0) * 0.7 + noise(P * 4.1) * 0.3);
    diffuseColor.rgb *= 1.0 - 0.45 * pooled;
    roughnessFactor = mix(mix(roughnessFactor + 0.25 * stain, 0.90, gone), 0.10, pooled);`,
  // Tufa: laid in broad lips and bands by the water that made it; moss where it is damp and level, dark and shining where it is wet.
  rock: `
    float near = clamp(1.3 - step_ * 40.0, 0.0, 1.0);
    float big = relief(P * vec3(0.9, 1.5, 0.9));
    float mid = relief(P * vec3(2.7, 5.0, 2.7));
    float fine = relief(P * vec3(7.0, 12.0, 7.0));
    float grit = relief(P * 27.0);
    float band = relief(vec3(P.y * 5.2 + big * 3.0 + mid * 0.8, P.x * 0.7, P.z * 0.7));
    float hollow = smoothstep(0.52, 0.12, mid * 0.65 + fine * 0.35);
    vec3 stone = mix(vec3(0.085, 0.080, 0.066), vec3(0.235, 0.215, 0.168), smoothstep(0.22, 0.80, mid * 0.45 + band * 0.55));
    stone = mix(stone, vec3(0.190, 0.128, 0.074), smoothstep(0.50, 0.80, big) * 0.55);
    float layer = relief(vec3(P.y * 19.0 + mid * 5.0 + big * 4.0, P.x * 1.4, P.z * 1.4));
    stone *= (0.72 + 0.34 * fine + 0.16 * grit) * (1.0 - 0.45 * hollow) * (0.80 + 0.40 * smoothstep(0.2, 0.8, layer));
    float fall = exp(-pow(length(P.xz - vec2(${(ROCK.at[0] + 0.25).toFixed(2)}, ${(-ROCK.at[1] + 0.9).toFixed(2)})) / 0.74, 2.0));
    float weep = smoothstep(0.42, 0.86, relief(vec3(P.x * 2.6, P.y * 0.30, P.z * 2.6)) * 0.85 + fine * 0.15) * (1.0 - smoothstep(0.55, 0.85, rise));
    float wet = clamp(fall * 1.2 + weep * 0.75 + smoothstep(${(LOW + 0.7).toFixed(2)}, ${(LOW + 0.1).toFixed(2)}, P.y), 0.0, 1.0);
    float green = smoothstep(0.40, 0.72, rise * 0.72 + big * 0.55 + 0.22 * mid - 0.02) * (1.0 - fall * 0.7);
    vec3 moss = mix(vec3(0.022, 0.042, 0.007), vec3(0.078, 0.118, 0.020), fine * 0.6 + mid * 0.4);
    stone *= mix(1.0, 0.38, wet);
    diffuseColor.rgb = mix(stone, moss, green * 0.92) * diffuseColor.rgb;
    roughnessFactor = mix(mix(0.86, 0.30, wet), 0.96, green);
    normal = dented(normal, (big * 0.080 + mid * 0.052 + band * 0.022 + (fine * 0.014 + layer * 0.007 + grit * 0.0028 * near) * (1.0 - 0.7 * wet) - hollow * 0.018 + green * fine * 0.008) * (0.4 + 0.6 * near));
    // Small lights live in the grotto's dark: discs of them in rings, breathing.
    float dim = smoothstep(-1.75, -1.35, P.z) * smoothstep(-1.2, -2.0, P.y) * (1.0 - smoothstep(0.02, 0.22, airAt(P + vec3(0.0, 0.0, -0.3)).g * sunAt(P, vec3(0.0)).g));
    if (dim > 0.01) {
      vec3 cell = floor(P * 7.0);
      vec3 own = vec3(noise(cell * 1.7 + 0.5), noise(cell * 2.3 + 9.5), noise(cell * 3.1 + 4.5));
      float d = length((fract(P * 7.0) - 0.12 - 0.76 * own) / 7.0);
      float size = 0.006 + 0.020 * own.y * own.y;
      float disc = smoothstep(size, size * 0.72, d) * (0.35 + 0.65 * smoothstep(size * 0.45, size * 0.8, d)) + 0.10 * exp(-d * 34.0);
      float herd = smoothstep(0.50, 0.68, noise(P * 1.5 + 21.0));
      vec3 ink = mix(vec3(0.10, 0.95, 0.80), vec3(0.55, 0.22, 1.0), smoothstep(-0.6, 0.9, P.x + 1.6 * (own.z - 0.5)));
      totalEmissiveRadiance += ink * disc * herd * step(0.42, own.x) * dim * (0.55 + 0.45 * sin(breeze * 0.8 + own.x * 40.0)) * 1.5;
    }`,
  // Flags: worn smooth, water standing where they are dished, moss in the joints and against the beds.
  flag: `
    float a = noise(P * 0.9) * 0.65 + noise(P * 2.9) * 0.35;
    float fine = noise(P * 21.0);
    float dark = dot(diffuseColor.rgb, vec3(0.33));
    float seam = smoothstep(0.075, 0.035, dark);
    float green = smoothstep(0.62, 0.86, a * 0.95 + 0.14 * noise(P * 11.0) + 0.30 * seam - 0.06);
    float wet = smoothstep(0.36, 0.58, noise(P * 0.7 + 7.0) * 0.65 + noise(P * 2.3 + 3.0) * 0.35 + 0.12 * exp(-length(P.xz - vec2(-1.6, -4.6)) * 0.7)) * (1.0 - green * 0.8);
    vec3 moss = mix(vec3(0.018, 0.036, 0.006), vec3(0.070, 0.102, 0.018), fine);
    diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.92, 0.42, wet), moss, max(green, seam * 0.7) * 0.9);
    roughnessFactor = mix(mix(0.66, 0.07, wet), 0.96, green);
    normal = normalize(mix(normal, normalize(vNormal), wet * 0.90));`,
  // Brick and coping: lime bloomed out of it, green up from the foot and down from the leaks.
  brick: `
    float a = noise(P * vec3(1.7, 0.8, 1.7));
    float b = noise(P * vec3(9.0, 2.0, 9.0));
    float fine = noise(P * 49.0);
    float foot = exp(-(P.y - ${LOW.toFixed(1)}) / 1.1);
    float green = smoothstep(0.52, 0.92, foot * 0.45 + a * 0.42 + b * 0.36 + 0.22 * max(rise, 0.0));
    diffuseColor.rgb *= 0.55 + 0.7 * a;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.33) * (0.7 + 0.5 * fine), smoothstep(0.68, 0.92, b * 0.6 + a * 0.5) * 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.026, 0.045, 0.008), vec3(0.095, 0.125, 0.026), fine), green * 0.85);
    roughnessFactor = mix(roughnessFactor, 0.97, green);
    float near = clamp(1.4 - step_ * 90.0, 0.0, 1.0);
    float grit = noise(P * 137.0) * near + 0.5 * (1.0 - near);
    diffuseColor.rgb *= 0.80 + 0.40 * grit;
    vec2 from = P.xz - vec2(${POOL.at[0].toFixed(1)}, ${(-POOL.at[1]).toFixed(1)});
    float cut = 0.0;
    if (dot(from, from) < 3.7 && P.z < -8.0) {
      float r = length(from);
      float a = atan(from.y, from.x) / 6.2832 * 20.0;
      float k = floor(a);
      vec2 q = vec2((fract(a) - 0.5) * 6.2832 / 20.0 * 1.77, r - 1.77);
      float own = noise(vec3(k * 3.7, 1.0, 5.0));
      cut = smoothstep(0.009, 0.003, abs(fract(a) - 0.0 - step(0.5, fract(a))) * 0.58);
      float word = min(abs(length(q) - 0.045 - 0.030 * own), abs(length(q - vec2(0.05 * (own - 0.5), 0.02)) - 0.022));
      word = min(word, abs(abs(r - 1.77) - 0.085));
      cut = max(cut, smoothstep(0.007, 0.002, word) * smoothstep(0.6, 0.9, rise) * 0.8);
      diffuseColor.rgb *= 1.0 - 0.65 * cut * near;
    }
    normal = dented(normal, (green * fine * 0.006 + grit * 0.0010 - cut * 0.006) * near);
    // Small lights live in the grotto's dark: discs of them in rings, breathing.
    float dim = smoothstep(-4.2, -2.6, P.z) * smoothstep(-1.4, -2.4, P.y) * smoothstep(2.4, 3.0, P.x) * (1.0 - smoothstep(0.02, 0.22, airAt(P + vec3(0.0, 0.0, -0.3)).g * sunAt(P, vec3(0.0)).g));
    if (dim > 0.01) {
      vec3 cell = floor(P * 7.0);
      vec3 own = vec3(noise(cell * 1.7 + 0.5), noise(cell * 2.3 + 9.5), noise(cell * 3.1 + 4.5));
      float d = length((fract(P * 7.0) - 0.12 - 0.76 * own) / 7.0);
      float size = 0.006 + 0.020 * own.y * own.y;
      float disc = smoothstep(size, size * 0.72, d) * (0.35 + 0.65 * smoothstep(size * 0.45, size * 0.8, d)) + 0.10 * exp(-d * 34.0);
      float herd = smoothstep(0.50, 0.68, noise(P * 1.5 + 21.0));
      vec3 ink = mix(vec3(0.10, 0.95, 0.80), vec3(0.55, 0.22, 1.0), smoothstep(-0.6, 0.9, P.x + 1.6 * (own.z - 0.5)));
      totalEmissiveRadiance += ink * disc * herd * step(0.42, own.x) * dim * (0.55 + 0.45 * sin(breeze * 0.8 + own.x * 40.0)) * 1.5;
    }`,
  plain: '',
};
const FOOT = `
{
  vec3 P = vInRoom;
  float step_ = length(fwidth(P));
  float rise = (mat3(toRoom) * inverseTransformDirection(normal, viewMatrix)).y;
  KIND_BODY
}`;

function daylight(ctx, picture) {
  const n = 256;
  const r = dice(3);
  const red = Uint8Array.from({ length: n * n }, () => Math.floor(r(0, 255.99)));
  const specks = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) {
    const k = (y * n + x) * 4;
    specks[k] = red[y * n + x];
    specks[k + 1] = red[((y + 17) % n) * n + ((x + 37) % n)];
    specks[k + 3] = 255;
  }
  const grain = new THREE.DataTexture(specks, n, n);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = grain.minFilter = THREE.LinearFilter;
  grain.needsUpdate = true;
  const [nx, ny, nz] = CELLS.n;
  const air = new THREE.Data3DTexture(new Uint8Array(nx * ny * nz * 4).fill(120), nx, ny, nz);
  air.magFilter = air.minFilter = THREE.LinearFilter;
  air.unpackAlignment = 1;
  air.needsUpdate = true;
  // The sun's own eye: square on to its way, wide enough for the whole room.
  const eye = new THREE.OrthographicCamera();
  eye.position.set(0.5, -0.5, -6).addScaledVector(SUN, 24);
  eye.lookAt(0.5, -0.5, -6);
  eye.updateMatrixWorld();
  const view = eye.matrixWorld.clone().invert();
  const around = new THREE.Box3();
  for (const x of [-4.1, 5.1]) for (const y of [LOW - 0.1, -0.4]) for (const d of [0.4, END + 0.1]) around.expandByPoint(V(x, y, -d).applyMatrix4(view));
  for (const x of [-4.1, 4.1]) for (const y of [0, SPRING + RISE + 0.1]) for (const d of [0.4, NAVE + 0.1]) around.expandByPoint(V(x, y, -d).applyMatrix4(view));
  Object.assign(eye, { left: around.min.x, right: around.max.x, bottom: around.min.y, top: around.max.y, near: -around.max.z - 0.5, far: -around.min.z + 0.5 });
  eye.updateProjectionMatrix();
  const sunAtlas = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(view);
  const shared = {
    air: { value: air },
    grain: { value: grain },
    sunMap: { value: null },
    sunAtlas: { value: sunAtlas },
    sunReady: { value: 0 },
    sunWay: { value: SUN },
    sunTint: { value: new THREE.Color('#FFC27A').multiplyScalar(7.6) },
    skyTint: { value: new THREE.Color('#9CBCC8').multiplyScalar(0.74) },
    bounceTint: { value: new THREE.Color('#D8B870').multiplyScalar(0.55) },
    breeze: { value: 0 },
    pulse: { value: 1 },
    words: { value: WORDS.map(([x, y, radius]) => V(x, y, radius)) },
    wordInk: { value: WORDS.map(([, , , ink]) => new THREE.Color(ink)) },
  };
  const defines = { AIR_STEPS: ctx.plain ? 4 : 9 };
  // How the day falls on a material. kind: what it is made of (KIND). through: how much comes out of
  // a leaf's far side. sway: the leaves stir.
  const sunlit = (material, { kind = 'plain', through = 0, sway = false } = {}) => {
    material.defines = { ...material.defines, ...defines };
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared);
      if (sway) {
        shader.vertexShader = 'uniform float breeze;\nattribute float loose;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed += loose * vec3(sin(breeze * 1.1 + position.x * 2.3 + position.y * 1.7), 0.4 * sin(breeze * 1.7 + position.z * 3.1), cos(breeze * 0.9 + position.z * 2.1 + position.y)) * 0.014;`);
        // The picture is clear outside a leaf's edge: give the edge its own colour back, and keep
        // thin leaves from vanishing far off.
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          diffuseColor.rgb /= max(diffuseColor.a, 0.25);
          vec2 texels = fwidth(vMapUv) * vec2(${LEAVES.map((v) => v.toFixed(1)).join(', ')});
          diffuseColor.a *= 1.0 + 0.3 * max(0.0, log2(max(texels.x, texels.y)));`);
      }
      const glows = sway ? `
        if (vMapUv.x > 0.5 && vMapUv.x < 0.625 && vMapUv.y < 0.25) outgoingLight += diffuseColor.rgb * smoothstep(0.16, 0.55, max(diffuseColor.g, diffuseColor.b)) * 3.4 * pulse;` : '';
      const body = `{
        vec3 N = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
        vec3 E = (toRoom * vec4(cameraPosition, 1.0)).xyz;
        vec3 look = normalize(E - vInRoom);
        N = normalize(N + look * max(0.0, 0.15 - dot(N, look)));   // no relief turns a face away from the eye that sees it
        vec3 sun = sunAt(vInRoom, N);
        ${kind === 'rock' ? 'sun *= smoothstep(0.0, 0.26, dot(normalize(mat3(toRoom) * inverseTransformDirection(normalize(vNormal) * faceDirection, viewMatrix)), sunWay));' : ''}
        vec4 a = airAt(vInRoom + N * 0.24);
        float toward = dot(N, sunWay);
        float keen = clamp(1.0 - roughnessFactor, 0.0, 1.0);
        vec3 body = diffuseColor.rgb * (1.0 - 0.85 * metalnessFactor);
        vec3 gloss = mix(vec3(0.045), diffuseColor.rgb, metalnessFactor);
        vec3 got = body * (skyTint * a.r * (0.35 + 0.65 * a.r) * (0.28 + 0.77 * pow(0.5 + 0.5 * N.y, 1.6)) + bounceTint * a.b + sunTint * sun * max(toward, 0.0));
        float power = exp2(2.0 + 8.5 * keen);
        got += sunTint * sun * gloss * pow(max(dot(N, normalize(sunWay + look)), 0.0), power) * (power + 8.0) * 0.028 * smoothstep(0.0, 0.1, toward);
        ${through ? `vec3 lit = vec3(1.25, 1.18, 0.42) * diffuseColor.rgb;
        got += lit * (sunTint * sun * (0.62 * max(-toward, 0.0) + 0.10) + skyTint * airAt(vInRoom - N * 0.24).r * 0.36) * ${through.toFixed(2)};` : ''}
        float edge = pow(1.0 - max(dot(N, look), 0.0), 5.0);
        got += seenFrom(vInRoom, reflect(-look, N), smoothstep(0.80, 0.92, keen)) * (gloss + (1.0 - gloss) * edge * keen) * keen${through ? ' * 0.4' : ''} * mix(1.0, 0.85, metalnessFactor);
        outgoingLight += got;
        ${glows}
        outgoingLight = through(outgoingLight, E, vInRoom);
      }
      #include <opaque_fragment>`;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + AIR)
        .replace('void main() {', DENT + '\nvoid main() {')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (KIND[kind] ? FOOT.replace('KIND_BODY', KIND[kind]) : ''))
        .replace('#include <opaque_fragment>', body);
    };
    material.customProgramCacheKey = () => ['palmhouse', kind, through, sway, key].join(' ');
    return material;
  };
  const vertexShader = 'uniform mat4 toRoom; varying vec3 vAt; varying vec3 vEye; varying vec2 vPane; varying vec3 vFace; void main() { vPane = uv; vFace = mat3(toRoom) * mat3(modelMatrix) * normal; vAt = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const drawn = (body, uniforms = {}, more = {}) => new THREE.ShaderMaterial({
    uniforms: { ...shared, toRoom: { value: ctx.toRoom }, ...uniforms },
    defines,
    vertexShader,
    fragmentShader: 'varying vec3 vAt; varying vec3 vEye; varying vec2 vPane; varying vec3 vFace;\n' + AIR + body + '\n',
    side: THREE.DoubleSide,
    ...more,
  });
  // The far day outside, painted once, all the way round: misty trees about a lake, one line behind another,
  // softly out of focus. Across it goes round; up it is height, finest at the horizon. Its alpha: the boughs over the roof.
  const FAR = [2048, 768];
  const far = new THREE.WebGLRenderTarget(...FAR, { type: THREE.HalfFloatType, depthBuffer: false });
  far.texture.wrapS = THREE.RepeatWrapping;
  const farPaint = new THREE.ShaderMaterial({
    uniforms: { ...shared },
    defines,
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 vPane; void main() { vPane = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 vPane;\n' + AIR + `
float crowns(float x, float e, float seed, float blur) {
  float c = smoothstep(blur, -blur, e - 0.30);
  float n0 = floor(x);
  for (int j = -1; j <= 1; j++) {
    float n = n0 + float(j);
    float a = noise(vec3(n * 7.3 + 0.5, seed, 1.5));
    float b = noise(vec3(n * 3.1 + 0.5, seed, 6.5));
    float tall = 0.45 + 0.62 * a;
    vec2 p = vec2((x - n - 0.5 - (b - 0.5) * 0.7) / (0.42 + 0.42 * b), (e - tall * 0.58) / (tall * 0.44));
    c = max(c, smoothstep(-blur, blur, 1.0 - length(p) + (noise(vec3(x * 4.0, e * 5.0, seed)) - 0.5) * 0.80 + (noise(vec3(x * 9.0, e * 11.0, seed)) - 0.5) * 0.22));
  }
  return c;
}
void main() {
  float az = (vPane.x - 0.5) * 6.2831853;
  float s = vPane.y * 2.0 - 1.0;
  float up_ = clamp(s * (0.35 + 0.65 * abs(s)), -0.9999, 0.9999);
  vec3 d = vec3(sin(az) * sqrt(1.0 - up_ * up_), up_, -cos(az) * sqrt(1.0 - up_ * up_));
  float e = d.y / max(length(d.xz), 0.05);
  float toward = 0.5 + 0.5 * cos(az - atan(sunWay.x, -sunWay.z));     // toward the sun, along the ground
  vec3 seen = heaven(normalize(vec3(d.x, max(d.y, 0.0), d.z))) * mix(vec3(0.92, 0.80, 0.74), vec3(0.95), smoothstep(0.05, 0.75, d.y));
  float puff = noise(vec3(d.xz / max(d.y + 0.35, 0.2) * 1.3, 2.0)) * 0.65 + noise(vec3(d.xz / max(d.y + 0.35, 0.2) * 3.1, 8.0)) * 0.35;
  seen = mix(seen, vec3(1.20, 0.84, 0.52), smoothstep(0.48, 0.86, puff) * 0.5 * smoothstep(0.02, 0.3, d.y));
  // The far side of the lake, the lake, and the meadow this side of it.
  vec3 mist = mix(vec3(0.20, 0.27, 0.26), vec3(1.05, 0.64, 0.28), pow(toward, 4.0));
  if (e < 0.02) {
    float near = clamp(-e * 1.5, 0.0, 1.0);
    vec2 land = d.xz / max(-d.y, 0.02);
    vec3 grass = mix(vec3(0.075, 0.095, 0.030), vec3(0.018, 0.032, 0.012), sqrt(near)) * (0.35 + 0.8 * noise(vec3(land * 0.55, 5.0)) + 0.5 * noise(vec3(land * 2.3, 6.0)));
    grass += vec3(0.42, 0.25, 0.05) * toward * smoothstep(0.50, 0.85, noise(vec3(land * vec2(1.6, 0.5), 9.0)) * 0.7 + noise(vec3(land * 3.1, 2.0)) * 0.3) * (1.0 - near * 0.8);
    float shore = smoothstep(-0.20, -0.15, e + 0.05 * (noise(vec3(az * 3.0, 1.0, 2.0)) - 0.5));
    vec3 lake = heaven(normalize(vec3(d.x, 0.10 - e * 0.6, d.z))) * vec3(0.44, 0.36, 0.32);
    seen = mix(mix(grass, lake, shore), mist, smoothstep(-0.16, 0.0, e) * 0.6);
  }
  for (int k = 3; k >= 0; k--) {
    float n = float(k);
    float high = 0.60 - 0.11 * n;
    float foot = -0.15 + 0.040 * n;
    float up = (e - foot) / high;
    if (up > 1.25 || up < -0.35) continue;
    float cover = 0.94 * crowns(az * (2.9 + 1.5 * n) + n * 5.3, up, n * 3.0 + 2.0, 0.17 + 0.02 * n);
    cover *= smoothstep(0.30, 0.44, noise(vec3(az * (1.5 + 0.3 * n), n * 4.0 + 0.5, 8.0)) + 0.13 * n) * smoothstep(-0.16, 0.02, up);
    float lump = noise(vec3(az * 7.0, e * 9.0, n * 6.0)) * 0.6 + noise(vec3(az * 17.0, e * 21.0, n * 6.0 + 3.0)) * 0.4;
    vec3 leaf = mix(vec3(0.016, 0.028, 0.012), vec3(0.085, 0.105, 0.030), smoothstep(0.35, 0.9, lump * 0.6 + up * 0.5));
    leaf += vec3(0.80, 0.44, 0.07) * pow(toward, 4.0) * smoothstep(0.45, 0.90, lump) * 0.40;
    leaf = mix(leaf, mist * 0.72, 0.07 + 0.17 * n);
    leaf = mix(leaf, mist, smoothstep(0.36, -0.10, up) * 0.45);
    seen = mix(seen, leaf, cover);
  }
  float high = noise(vec3(d.xz / max(d.y, 0.15) * 1.9, 11.0)) * 0.7 + noise(vec3(d.xz / max(d.y, 0.15) * 5.5, 13.0)) * 0.3;
  gl_FragColor = vec4(seen, high);
}`,
  });
  // Old glass, each pane a little out of true and green at its foot, the far day soft through it. Its uv counts panes.
  const glass = drawn(`
uniform sampler2D farDay;
void main() {
  vec3 way = normalize(vAt - vEye);
  vec2 cell = floor(vPane);
  vec2 f = fract(vPane);
  float own = noise(vec3(cell * 1.71 + 0.5, 2.0));
  vec3 bend = vec3(noise(vec3(vPane * 1.7, 1.0)), noise(vec3(vPane * 1.7, 4.0)), own) - 0.5;
  float rim = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  vec3 d = normalize(way + bend * 0.016);
  float az = atan(d.x, -d.z);
  float to = max(dot(d, sunWay), 0.0);
  float toward = 0.5 + 0.5 * cos(az - atan(sunWay.x, -sunWay.z));
  vec3 mist = mix(vec3(0.20, 0.27, 0.26), vec3(1.05, 0.64, 0.28), pow(toward, 4.0));
  vec4 day = textureLod(farDay, vec2(az / 6.2831853 + 0.5, 0.5 + 0.5 * sign(d.y) * (sqrt(0.1225 + 2.6 * abs(d.y)) - 0.35) / 1.3), 0.0);
  vec3 seen = day.rgb;
  // A pale world, ringed and banded, hanging in the day over the great window.
  vec3 moon = normalize(vec3(-0.16, 0.62, -0.77));
  vec3 side = normalize(cross(moon, vec3(0.25, 1.0, 0.1)));
  vec3 over = cross(side, moon);
  vec2 m = vec2(dot(d, side), dot(d, over)) / 0.12;
  float front = step(0.0, dot(d, moon));
  float disc = smoothstep(1.02, 0.96, length(m)) * front;
  float ring = length(m * vec2(1.0, 3.4));
  float hoop = smoothstep(1.35, 1.42, ring) * smoothstep(2.25, 2.12, ring) * front * (1.0 - disc * step(0.0, m.y)) * (0.45 + 0.55 * smoothstep(-0.2, 0.3, sin(ring * 23.0)));
  vec3 world = mix(vec3(0.10, 0.12, 0.24), vec3(0.92, 0.52, 0.29), smoothstep(-0.7, 0.8, -m.x * 0.7 + m.y * 0.5)) * (0.86 + 0.14 * sin(m.y * 13.0 + sin(m.x * 3.0)));
  seen = mix(seen, world, disc * 0.94);
  seen = mix(seen, vec3(0.62, 0.40, 0.28), hoop * 0.8);
  // Boughs reach over the roof, far out of focus, the low sun in their edges.
  float high = day.a;
  float bough = smoothstep(0.52, 0.70, high) * smoothstep(0.34, 0.66, d.y);
  seen = mix(seen, mix(vec3(0.030, 0.050, 0.018), vec3(0.60, 0.42, 0.08), to * to * smoothstep(0.75, 0.55, high)), bough * 0.88);
  // Leaves lie on the roof, and dirt in the corners of every pane.
  seen *= 1.0 - 0.7 * smoothstep(0.70, 0.76, noise(vec3(vPane * 13.0, 21.0))) * smoothstep(0.55, 0.0, f.y) * step(0.3, abs(vFace.y));
  seen *= 0.90 + 0.16 * own;
  float breath = smoothstep(0.30, 0.0, f.y + 0.16 * (noise(vec3(vPane * vec2(3.0, 1.0), 3.0)) - 0.5)) * 0.5;
  seen = mix(seen, mist * 0.42, breath * (1.0 - step(0.3, abs(vFace.y))) * 0.6);
  float moss = smoothstep(0.10, 0.0, f.y - 0.07 * noise(vec3(vPane.x * 9.0, 1.0, own * 9.0))) + 0.8 * smoothstep(0.05, 0.0, rim - 0.02 * noise(vec3(vPane * 9.0, 5.0)));
  seen *= mix(vec3(1.0), vec3(0.26, 0.32, 0.14), clamp(moss, 0.0, 1.0) * 0.8);
  // A cracked pane or two.
  if (own > 0.86) { float c = abs(f.x - 0.3 - f.y * 0.42 + 0.05 * sin(f.y * 23.0)); seen *= 1.0 - 0.45 * smoothstep(0.012, 0.003, c); }
  seen = through(seen, vEye, vAt);
  gl_FragColor = vec4(seen, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, { farDay: { value: far.texture } });
  // Still water with things falling in it: rings spread from `falls`, the sky and the leaves lie in it broken.
  const water = (falls, power, deep) => drawn(`
uniform vec2 falls;
uniform float power;
uniform vec3 deep;
void main() {
  vec3 way = normalize(vAt - vEye);
  vec2 from = vAt.xz - falls;
  float d = length(from);
  float t = breeze;
  vec2 slope = vec2(0.0);
  slope += from / max(d, 0.05) * cos(d * 21.0 - t * 5.2) * exp(-d * 1.15) * 0.22 * power;
  slope += (vec2(noise(vec3(vAt.xz * 7.0, t * 0.6)), noise(vec3(vAt.zx * 7.0 + 5.0, t * 0.6))) - 0.5) * (0.05 + 0.5 * power * exp(-d * 1.6));
  // Drops from the roof, each in its own place and time.
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float age = fract(t * 0.19 + k * 0.27);
    float turn = floor(t * 0.19 + k * 0.27);
    vec2 at = falls + (vec2(noise(vec3(turn * 3.1, k, 1.5)), noise(vec3(turn * 1.7, k, 8.5))) - 0.5) * 3.4;
    vec2 to = vAt.xz - at;
    float e = length(to);
    slope += to / max(e, 0.03) * sin((e - age * 1.5) * 42.0) * exp(-pow((e - age * 1.5) * 9.0, 2.0)) * (1.0 - age) * 0.16;
  }
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  float edge = 0.03 + 0.97 * pow(1.0 - max(dot(-way, n), 0.0), 5.0);
  vec4 a = airAt(vAt + vec3(0.0, 0.3, 0.0));
  vec3 sun = sunAt(vAt, vec3(0.0, 1.0, 0.0));
  // Down into it: silt, weed, and the net of light the ripples throw on the bottom.
  vec2 q = vAt.xz + way.xz * 0.22 + slope * 0.2;
  float net = pow(1.0 - abs(noise(vec3(q * 6.0, t * 0.35)) * 2.0 - 1.0), 5.0) + pow(1.0 - abs(noise(vec3(q.yx * 7.3, t * 0.3 + 4.0)) * 2.0 - 1.0), 6.0);
  float weed = noise(vec3(q * 3.1, 2.0));
  vec3 seen = mix(deep, deep * vec3(1.7, 1.9, 0.9) + vec3(0.012, 0.018, 0.0), weed) * (skyTint * a.r + sunTint * sun * (0.45 + 0.55 * net));
  vec3 back = reflect(way, n);
  seen += seenFrom(vAt, normalize(back + vec3(0.0, 0.05, 0.0)), 1.0) * edge * 1.25;
  seen += sunTint * sun * pow(max(dot(back, sunWay), 0.0), 380.0) * 5.0;
  float foam = power * smoothstep(0.55, 0.88, noise(vec3(from * 13.0, t * 1.9)) * 0.6 + noise(vec3(from * 31.0, t * 2.7)) * 0.4 + 0.40 * exp(-d * 2.6) - 0.12 * d);
  seen = mix(seen, vec3(0.72, 0.78, 0.74) * (skyTint * a.r * 0.8 + sunTint * sun * 0.4), clamp(foam, 0.0, 0.8));
  seen = through(seen, vEye, vAt);
  gl_FragColor = vec4(seen, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, { falls: { value: new THREE.Vector2(...falls) }, power: { value: power }, deep: { value: new THREE.Color(...deep) } });
  // Water falling: threads and beads of it running down, thinner to its sides, breaking up as it drops.
  // Its uv: across it, and metres down from the lip.
  const fall = drawn(`
uniform float seed;
uniform float drop;
void main() {
  float t = breeze;
  float v = vPane.y;
  float speed = 2.2 + 1.5 * sqrt(max(v, 0.0));
  float x = vPane.x;
  float bent = x + 0.05 * noise(vec3(v * 1.1 - t * 1.5, 3.0, seed));
  float thread = noise(vec3(bent * 13.0, v * 0.22 - t * speed * 0.22, seed)) * 0.6 + noise(vec3(bent * 31.0, v * 0.45 - t * speed * 0.45, seed + 6.0)) * 0.4;
  float bead = noise(vec3(bent * 63.0, v * 0.9 - t * speed * 0.9, seed + 3.0));
  
  float broke = smoothstep(0.2, drop, v);
  float sway = 0.22 * (thread - 0.5) * (0.4 + broke);
  float sheet = smoothstep(0.02, 0.34, x + sway) * smoothstep(0.98, 0.66, x + sway);
  float body = smoothstep(0.24 + 0.10 * broke, 0.74, thread * 0.84 + bead * 0.16 + 0.10 * (1.0 - broke)) * sheet;
  vec3 way = normalize(vAt - vEye);
  vec4 a = airAt(vAt);
  vec3 sun = sunAt(vAt, vec3(0.0));
  float behind = pow(max(dot(way, sunWay), 0.0), 3.0);
  vec3 c = vec3(1.25, 0.96, 0.84) * (skyTint * (0.3 + a.r) + bounceTint * a.b * 0.4) + sunTint * sun * (0.16 + 0.6 * behind) * (0.4 + 0.9 * bead);
  c = through(c, vEye, vAt);
  gl_FragColor = vec4(c, body * (0.55 + 0.5 * bead) * smoothstep(0.0, 0.12, v + 0.06));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`, { seed: { value: 1 }, drop: { value: 4 } }, { transparent: true, depthWrite: false });
  return { shared, sunlit, glass, water, fall, eye, defines, far, farPaint };
}

// Once everything stands: the grid of the air is worked out from what is in it, and what the sun's
// picture is to be drawn from is gathered. Returns the function that draws it, once.
function settle(room, day) {
  const [nx, ny, nz] = CELLS.n;
  const { from, size } = CELLS;
  const full = new Float32Array(nx * ny * nz);
  const scene = new THREE.Scene();
  const masks = new Map();
  const mask = (m) => {
    const key = m.alphaTest ? m.map : null;
    if (!masks.has(key)) masks.set(key, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false, ...(key ? { map: key, alphaTest: 0.5 } : {}) }));
    return masks.get(key);
  };
  const [a, b, c, e, f] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  room.traverse((o) => {
    if (!o.isMesh || o.userData.clear || o.material.transparent) return;
    const at = new THREE.Matrix4();
    for (let p = o; p !== room; p = p.parent) {
      if (p.matrixAutoUpdate) p.updateMatrix();
      at.premultiply(p.matrix);
    }
    const cast = new THREE.Mesh(o.geometry, mask(o.material));
    cast.matrixAutoUpdate = false;
    cast.matrix.copy(at);
    cast.frustumCulled = false;
    if (!o.userData.still) scene.add(cast);
    if (o.userData.thin) return;
    const thick = o.material.alphaTest ? 0.62 : 2.6;
    const { position } = o.geometry.attributes;
    const index = o.geometry.index;
    const count = index ? index.count : position.count;
    for (let k = 0; k < count; k += 3) {
      const id = (q) => (index ? index.getX(k + q) : k + q);
      a.fromBufferAttribute(position, id(0)).applyMatrix4(at);
      b.fromBufferAttribute(position, id(1)).applyMatrix4(at).sub(a);
      c.fromBufferAttribute(position, id(2)).applyMatrix4(at).sub(a);
      const area = e.crossVectors(b, c).length() / 2;
      const long = Math.max(b.length(), c.length(), f.copy(b).sub(c).length());
      const n = Math.min(60, Math.ceil(long / 0.3));
      const share = (area * thick) / ((n * (n + 1)) / 2) / (size * size);
      for (let i = 0; i < n; i += 1) for (let j = 0; j < n - i; j += 1) {
        const [u, v] = [(i + 0.33) / n, (j + 0.33) / n];
        const x = Math.floor((a.x + b.x * u + c.x * v - from[0]) / size);
        const y = Math.floor((a.y + b.y * u + c.y * v - from[1]) / size);
        const z = Math.floor((a.z + b.z * u + c.z * v - from[2]) / size);
        if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz) full[(z * ny + y) * nx + x] += share;
      }
    }
  });
  // Outside the room: how bright the way out of it there is; below nothing where it is still inside.
  const beyond = (x, y, d) => {
    if (y < LOW || d < FRONT) return 0;
    if (d < NAVE && y > -0.62) {
      if (Math.abs(x) > 4) return y > -0.4 ? 0.7 : 0;
      return y > vault(x) ? 1 : -1;
    }
    if (x < -4) return 0;
    if (x > 5) return y > -0.9 ? 1 : 0;
    if (d > END) return y > -4.1 ? 0.8 : 0;
    if (d < NAVE) return x > 4 && y > -0.62 - 0.4 * (x - 4) ? 1 : -1;
    return y > leanY(d) ? 1 : -1;
  };
  const edge = new Float32Array(full.length);
  for (let z = 0; z < nz; z += 1) for (let y = 0; y < ny; y += 1) for (let x = 0; x < nx; x += 1) {
    const rim = x === 0 || y === 0 || z === 0 || x === nx - 1 || y === ny - 1 || z === nz - 1;
    const out = beyond(from[0] + (x + 0.5) * size, from[1] + (y + 0.5) * size, -(from[2] + (z + 0.5) * size));
    edge[(z * ny + y) * nx + x] = rim ? Math.max(0, out) : out;
  }
  // How much of the light from one way off reaches every cell: slice by slice away from it, each
  // cell seeing what the four before it on the light's way see, through what stands in them.
  const step = [1, nx, nx * ny];
  const size3 = [nx, ny, nz];
  const passed = new Float32Array(full.length);
  const cast = (way) => {
    const main = [0, 1, 2].reduce((a, k) => (Math.abs(way[k]) > Math.abs(way[a]) ? k : a), 0);
    const [p, q] = [0, 1, 2].filter((k) => k !== main);
    const sign = Math.sign(way[main]);
    const long = 1 / Math.abs(way[main]);
    const [dp, dq] = [way[p] * long, way[q] * long];
    const [ip, iq] = [Math.floor(dp), Math.floor(dq)];
    const [fp, fq] = [dp - ip, dq - iq];
    const near = [[0, 0, (1 - fp) * (1 - fq)], [1, 0, fp * (1 - fq)], [0, 1, (1 - fp) * fq], [1, 1, fp * fq]].map(([a, b, share]) => [sign * step[main] + (ip + a) * step[p] + (iq + b) * step[q], share]);
    passed.fill(0);
    for (let s = 0; s < size3[main]; s += 1) {
      const m = sign > 0 ? size3[main] - 1 - s : s;
      for (let v = 0; v < size3[q]; v += 1) for (let u = 0; u < size3[p]; u += 1) {
        const k = m * step[main] + u * step[p] + v * step[q];
        if (edge[k] >= 0) { passed[k] = edge[k]; continue; }
        let sum = 0;
        for (const [off, share] of near) sum += passed[k + off] * share;
        passed[k] = sum;
      }
      // What stands in this slice dims it for the next.
      for (let v = 0; v < size3[q]; v += 1) for (let u = 0; u < size3[p]; u += 1) {
        const k = m * step[main] + u * step[p] + v * step[q];
        if (edge[k] < 0 && full[k] > 0) { seen[k] = passed[k]; passed[k] *= Math.exp(-full[k] * long); } else seen[k] = passed[k];
      }
    }
  };
  const seen = new Float32Array(full.length);
  const sky = new Float32Array(full.length);
  const add = (way, share, into) => { cast(way); for (let k = 0; k < full.length; k += 1) into[k] += seen[k] * share; };
  add([0.02, 1, 0.01], 0.26, sky);
  for (let k = 0; k < 4; k += 1) { const t = k * 1.571 + 0.5; add([Math.sin(t) * 0.68, 0.73, Math.cos(t) * 0.68], 0.135, sky); }
  for (let k = 0; k < 4; k += 1) { const t = k * 1.571 + 1.28; add([Math.sin(t) * 0.95, 0.31, Math.cos(t) * 0.95], 0.075, sky); }
  const sun = new Float32Array(full.length);
  add(SUN.toArray(), 1.2, sun);
  for (let k = 0; k < full.length; k += 1) if (sun[k] > 1) sun[k] = 1;
  let glow = new Float32Array(full.length);
  const given = glow.map((_, k) => Math.min(1, full[k]) * (sun[k] * 0.95 + sky[k] * 0.12));
  for (let pass = 0; pass < 6; pass += 1) {
    const next = new Float32Array(full.length);
    for (let z = 1; z < nz - 1; z += 1) for (let y = 1; y < ny - 1; y += 1) for (let x = 1; x < nx - 1; x += 1) {
      const k = (z * ny + y) * nx + x;
      const sum = glow[k - 1] + glow[k + 1] + glow[k - nx] + glow[k + nx] + glow[k - step[2]] + glow[k + step[2]];
      next[k] = given[k] * 0.5 + sum * 0.155;
    }
    glow = next;
  }
  const { data } = day.shared.air.value.image;
  for (let k = 0; k < full.length; k += 1) {
    data[k * 4] = 255 * clamp(sky[k]);
    data[k * 4 + 1] = 255 * clamp(sun[k]);
    data[k * 4 + 2] = 255 * clamp(glow[k]);
    data[k * 4 + 3] = 255 * clamp(full[k] * 0.8);
  }
  day.shared.air.value.needsUpdate = true;
  let done = false;
  return (renderer) => {
    if (done) return;
    done = true;
    const depth = new THREE.DepthTexture(MAP, MAP, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare;
    depth.magFilter = depth.minFilter = THREE.LinearFilter;
    const target = new THREE.WebGLRenderTarget(MAP, MAP, { depthTexture: depth });
    const before = renderer.getRenderTarget();
    const [xr, shadows] = [renderer.xr.enabled, renderer.shadowMap.autoUpdate];
    renderer.xr.enabled = renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.state.buffers.depth.setMask(true);
    if (renderer.autoClear === false) renderer.clear();
    renderer.render(scene, day.eye);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), day.farPaint);
    sheet.frustumCulled = false;
    renderer.setRenderTarget(day.far);
    renderer.render(new THREE.Scene().add(sheet), day.eye);
    day.farPaint.dispose();
    sheet.geometry.dispose();
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(before);
    day.shared.sunMap.value = depth;
    day.shared.sunReady.value = 1;
    scene.clear();
  };
}

///////////////
// Shapes
///////////////

// A flat bar bent along points, wide along across and thick in the plane it is bent in: ironwork.
// Three of its faces, or all four.
function strap(points, across, wide, thick, faces = 4) {
  const n = points.length;
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  const t = new THREE.Vector3();
  const side = new THREE.Vector3();
  const w = across.clone().multiplyScalar(wide / 2);
  const corner = new THREE.Vector3();
  let along = 0;
  for (let i = 0; i < n; i += 1) {
    t.copy(points[Math.min(n - 1, i + 1)]).sub(points[Math.max(0, i - 1)]).normalize();
    side.crossVectors(t, across).normalize();
    if (i) along += points[i].distanceTo(points[i - 1]);
    const k = thick / 2;
    // Each face: its two edges as [along across, along side], and its normal the same way.
    for (const [a, b, m] of [[[-1, 1], [1, 1], [0, 1]], [[1, 1], [1, -1], [1, 0]], [[-1, -1], [-1, 1], [-1, 0]], [[1, -1], [-1, -1], [0, -1]]].slice(0, faces)) {
      for (const e of [a, b]) {
        corner.copy(points[i]).addScaledVector(w, e[0]).addScaledVector(side, e[1] * k);
        position.push(corner.x, corner.y, corner.z);
        normal.push(across.x * m[0] + side.x * m[1], across.y * m[0] + side.y * m[1], across.z * m[0] + side.z * m[1]);
        uv.push(along, e === a ? 0 : 1);
      }
    }
  }
  const row = faces * 2;
  for (let i = 0; i < n - 1; i += 1) for (let f = 0; f < faces; f += 1) {
    const a = i * row + f * 2;
    index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

const ACROSS = V(0, 0, 1);
// A scroll in the plane of a rib: from the outside of a coil of radius r in to its eye.
const scroll = (cx, cy, z, r, from, turns, steps) => Array.from({ length: steps + 1 }, (_, k) => {
  const u = k / steps;
  const a = from + turns * TAU * u;
  const d = r * (1 - u * 0.8);
  return V(cx + Math.cos(a) * d, cy + Math.sin(a) * d, z);
});

// A box of brick or stone with its uv in metres on every face; faces left out by name.
function block(pile, material, [x, y, z], [w, h, d], skip = '') {
  if (!skip.includes('t')) pile.put(material, panel(w, d).rotateX(-Math.PI / 2), [x, y + h / 2, z]);
  if (!skip.includes('f')) pile.put(material, panel(w, h), [x, y, z + d / 2]);
  if (!skip.includes('b')) pile.put(material, panel(w, h).rotateY(Math.PI), [x, y, z - d / 2]);
  if (!skip.includes('r')) pile.put(material, panel(d, h).rotateY(Math.PI / 2), [x + w / 2, y, z]);
  if (!skip.includes('l')) pile.put(material, panel(d, h).rotateY(-Math.PI / 2), [x - w / 2, y, z]);
}

// A coping stone's length, its top rounded over and its edges out past the wall it caps.
function coping(long, wide, high) {
  const c = high * 0.45;
  const w = wide / 2;
  const line = [[-w, 0], [-w, high - c], [-w + c * 0.4, high - c * 0.25], [-w + c * 1.4, high], [w - c * 1.4, high], [w - c * 0.4, high - c * 0.25], [w, high - c], [w, 0]];
  return strapProfile(line, long);
}
// An open profile in x and y drawn out along z, each face flat, uv in metres.
function strapProfile(line, long) {
  const position = [];
  const uv = [];
  let run = 0;
  for (let k = 0; k < line.length - 1; k += 1) {
    const [a, b] = [line[k], line[k + 1]];
    const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const [p, z, v] of [[a, -1, run], [a, 1, run], [b, 1, run + step], [a, -1, run], [b, 1, run + step], [b, -1, run + step]]) {
      position.push(p[0], p[1], (z * long) / 2);
      uv.push((z * long) / 2, v);
    }
    run += step;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}
const turned = (line, sides) => new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)), sides);
// A plate cut to an outline in metres, its uv in metres too, holes and all; facing +z.
const plate = (points, holes = []) => {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes = holes.map((hole) => new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  return new THREE.ShapeGeometry(shape);
};

// Everything that grows, in one mesh: leaves bent from strips of the leaves' picture, and stalks.
// Leaves keep out of the walker's way: one that would have to go far is not grown at all.
function growth(parent, material, { free = false } = {}) {
  const position = [];
  const normal = [];
  const uv = [];
  const color = [];
  const loose = [];
  const index = [];
  const p = V(0, 0, 0);
  const T = V(0, 0, 0);
  const S = V(0, 0, 0);
  const N = V(0, 0, 0);
  const [e1, e2, n0] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  // A grid of points (rows of cols + 1) as faces, its normals worked out from its neighbours.
  const lay = (rows, cols, spots, skin) => {
    const from = position.length / 3;
    for (const v of spots) position.push(v.x, v.y, v.z);
    const at = (i, j) => spots[i * (cols + 1) + j];
    for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
      e1.copy(at(Math.min(rows, i + 1), j)).sub(at(Math.max(0, i - 1), j));
      e2.copy(at(i, Math.min(cols, j + 1))).sub(at(i, Math.max(0, j - 1)));
      n0.crossVectors(e1, e2).normalize();
      normal.push(n0.x, n0.y, n0.z);
      skin(i, j);
      if (i < rows && j < cols) {
        const a = from + i * (cols + 1) + j;
        index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  };
  // One leaf from at, out toward yaw, its foot rising at rise (radians) and bending over by bend
  // along its length; fold lifts its halves like a book, curl drops its edges, wave ripples them.
  const leaf = ({ at, yaw = 0, rise = 0.8, bend = 1, long = 0.5, wide = 0.15, segs = 5, cols = 2, cell = 'banana', tint = [1, 1, 1], foot = 0.6, fold = 0.25, curl = 0, wave = 0, roll = 0, swerve = 0, stir = 1, seed = 0, flip = false, loosed = free }) => {
    const [cx, cy, cw, ch] = CELL[cell];
    p.set(...at);
    const step = long / segs;
    const spots = [];
    let moved = 0;
    for (let i = 0; i <= segs; i += 1) {
      const s = i / segs;
      const pitch = rise - bend * s ** 1.25;
      const turn = yaw + swerve * s;
      if (i) p.addScaledVector(T, step);
      T.set(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch), Math.cos(turn) * Math.cos(pitch));
      S.set(Math.cos(turn), 0, -Math.sin(turn));
      N.crossVectors(T, S);
      if (roll) {
        S.applyAxisAngle(T, roll);
        N.applyAxisAngle(T, roll);
      }
      for (let j = 0; j <= cols; j += 1) {
        const q = (j / cols) * 2 - 1;
        const m = Math.abs(q);
        const v = p.clone().addScaledVector(S, q * wide * 0.5 * Math.cos(fold)).addScaledVector(N, (m * Math.sin(fold) - curl * m * m + wave * m * Math.sin(s * 15 + q * 2 + seed)) * wide * 0.5);
        if (!loosed) moved = Math.max(moved, giveWay(v));
        spots.push(v);
      }
    }
    if (moved > 0.34) return false;
    lay(segs, cols, spots, (i, j) => {
      const s = i / segs;
      const u = flip ? 1 - j / cols : j / cols;
      uv.push((cx + 1.5 + u * (cw - 3)) / LEAVES[0], 1 - (cy + 1.5 + (1 - s) * (ch - 3)) / LEAVES[1]);
      const dim = foot + (1 - foot) * smooth(0, 0.6, s);
      color.push(tint[0] * dim, tint[1] * dim, tint[2] * dim);
      loose.push(stir * s * s * Math.min(1.6, long * 1.6));
    });
    return true;
  };
  // A stalk along points, thinning from r0 to r1, tinted over pale fibres, or ringed bark.
  const stalk = (points, r0, r1, tint, sides = 5, segs = points.length * 2, { cell = 'fibre' } = {}) => {
    const curve = new THREE.CatmullRomCurve3(points.map((q) => V(...q)));
    const [cx, cy, cw, ch] = CELL[cell];
    const c = V(0, 0, 0);
    const spots = [];
    for (let i = 0; i <= segs; i += 1) {
      const s = i / segs;
      curve.getPoint(s, c);
      curve.getTangent(s, T);
      S.crossVectors(T, Math.abs(T.z) > 0.9 ? V(1, 0, 0) : V(0, 0, 1)).normalize();
      N.crossVectors(S, T);
      const r = r0 + (r1 - r0) * s;
      for (let j = 0; j <= sides; j += 1) {
        const a = (j / sides) * (sides === 2 ? Math.PI : TAU);   // two sides: a half round, seen from either
        const v = c.clone().addScaledVector(S, Math.cos(a) * r).addScaledVector(N, Math.sin(a) * r);
        if (!free) giveWay(v);
        spots.push(v);
      }
    }
    lay(segs, sides, spots, (i, j) => {
      const u = i % 2;                                          // there and back along the picture, so it never jumps
      uv.push((cx + 3 + u * (cw - 6)) / LEAVES[0], 1 - (cy + 3 + (Math.abs(((j / sides) * 2) % 2 - 1)) * (ch - 6)) / LEAVES[1]);
      color.push(...tint);
      loose.push(0);
    });
    return curve;
  };
  const done = (name = '') => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('loose', new THREE.Float32BufferAttribute(loose, 1));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  };
  // A round pad lying on the water at at, its rim turned up.
  const pad = (at, radius, rim, tint, turn) => {
    const [cx, cy, cw, ch] = CELL.pad;
    const rings = [[0.02, 0], [0.93, 0], [1, 0.35], [1.03, 1]];
    const spots = [];
    const round = 24;
    for (const [d, up] of rings) for (let j = 0; j <= round; j += 1) {
      const a = turn + 0.05 + (j / round) * (TAU - 0.1);
      const wob = 1 + 0.02 * Math.sin(a * 5 + turn);
      spots.push(V(at[0] + Math.cos(a) * d * radius * wob, at[1] + up * rim * (0.85 + 0.15 * Math.sin(a * 7)) + 0.004 * Math.sin(a * 11) * d, at[2] + Math.sin(a) * d * radius * wob));
    }
    lay(rings.length - 1, round, spots, (i, j) => {
      const a = 0.05 + (j / round) * (TAU - 0.1);
      const d = Math.min(0.97, rings[i][0] * 0.93 + (i === 3 ? 0.02 : 0)) / 2;
      uv.push((cx + (0.5 + Math.cos(a) * d) * cw) / LEAVES[0], 1 - (cy + (0.5 + Math.sin(a) * d) * ch) / LEAVES[1]);
      color.push(...tint);
      loose.push(0);
    });
  };
  return { leaf, stalk, pad, done, count: () => index.length / 3 };
}

// Scrolled ironwork cut in a thin band, clear between: a run of paired coils and rings.
function lacePicture() {
  return canvasTex(512, 128, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    pen.strokeStyle = '#FFFFFF';
    pen.fillStyle = '#FFFFFF';
    pen.lineCap = 'round';
    for (const y of [5, h - 5]) pen.fillRect(0, y - 5, w, 10);
    for (let k = 0; k < 4; k += 1) {
      const x = k * 128 + 64;
      pen.lineWidth = 7;
      pen.beginPath();
      pen.arc(x, h / 2, 30, 0, TAU);
      pen.stroke();
      pen.beginPath();
      pen.arc(x + 7, h / 2 - 6, 12, 0, TAU);
      pen.stroke();
      for (const s of [-1, 1]) for (const v of [-1, 1]) {
        pen.beginPath();
        for (let q = 0; q <= 26; q += 1) {
          const u = q / 26;
          const a = v * (0.4 + u * 5.2);
          const d = 24 * (1 - u * 0.72);
          pen.lineTo(x + s * (64 - 14 - 12 * u + Math.cos(a) * d * 0.62), h / 2 + v * 28 + Math.sin(a) * d);
        }
        pen.stroke();
      }
    }
  });
}

// A lump of rock, no two alike: a ball pushed in and out, its foot flattened.
function boulder(seed, detail, [w, h, d]) {
  const ball = new THREE.IcosahedronGeometry(1, detail);
  const { position } = ball.attributes;
  const p = V(0, 0, 0);
  const s = seed * 3.7;
  for (let i = 0; i < position.count; i += 1) {
    p.fromBufferAttribute(position, i);
    const k = 1 + 0.16 * Math.sin(p.x * 3.1 + s) * Math.cos(p.z * 2.7 + s * 1.3) + 0.12 * Math.sin(p.y * 5.3 + s * 0.7 + p.x * 2) + 0.05 * Math.sin(p.z * 9 + s) * Math.sin(p.x * 8);
    p.multiplyScalar(k);
    if (p.y < -0.3) p.y = -0.3 + (p.y + 0.3) * 0.2;
    position.setXYZ(i, (p.x * w) / 2, p.y * h, (p.z * d) / 2);
  }
  ball.deleteAttribute('uv');
  // Rounded: every corner's normal is the mean of its faces'.
  const sums = new Map();
  const key = (i) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(4)).join();
  const [a, b, c] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    b.cross(c);
    for (let q = 0; q < 3; q += 1) { const id = key(i + q); sums.set(id, (sums.get(id) ?? V(0, 0, 0)).add(b)); }
  }
  for (let i = 0; i < position.count; i += 1) { a.copy(sums.get(key(i))).normalize(); ball.attributes.normal.setXYZ(i, a.x, a.y, a.z); }
  return ball;
}

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, c, mats, plain } = ctx;
  const r = dice(77);
  const picture = leafPicture();
  const day = daylight(ctx, picture);
  const light = lighting(ctx, {
    lamps: [
      { at: [1.42, 2.4, -0.98], color: '#FFB468', power: 1.6, reach: 0.9 },
      { at: [4.42, LOW + 1.72, -12.1], color: '#FFAE5C', power: 2.6, reach: 1.0 },
      { at: [-1.9, LOW + 0.75, -1.25], color: '#38E0C6', power: 1.7, reach: 0.75 },
      { at: [1.2, LOW + 0.85, -1.15], color: '#9A62FF', power: 1.9, reach: 0.75 },
      { at: [-3.35, LOW + 0.9, -12.9], color: '#58E8C0', power: 1.2, reach: 0.6 },
      { at: [-0.9, LOW + 2.55, -1.5], color: '#FF9A48', power: 1.0, reach: 1.1 },
    ],
    sky: '#0C0E0E',
    bounce: '#080704',
    low: [-4, LOW, -END],
    high: [5, 9, -FRONT],
  });
  const lit = (material, how) => day.sunlit(light(material), how);
  const soft = (color, o = {}) => std(color, { flat: false, ...o });
  const both = THREE.DoubleSide;

  // What it is made of.
  const iron = lit(soft('#4F7262', { rough: 0.42, side: both }), { kind: 'iron' });
  const pierced = (picture, w, h) => {
    const material = lit(soft('#4F7262', { rough: 0.5, side: both }), { kind: 'iron' });
    material.map = tiling(picture, w, h);
    material.alphaTest = 0.5;
    return material;
  };
  const lace = pierced(lacePicture(), 0.64, 0.16);
  const grating = pierced(gratingPicture(), 0.5);
  const brick = lit(soft('#968E86', { rough: 0.9 }), { kind: 'brick' });
  brick.map = tiling(brickPicture(512, false), 0.92);
  brick.bumpMap = tiling(brickPicture(512, true), 0.92);
  brick.bumpScale = 3;
  const flags = lit(soft('#C4CCCC', { rough: 0.8 }), { kind: 'flag' });
  flags.map = tiling(flagPicture(1024, false), 3.1);
  flags.bumpMap = tiling(flagPicture(plain ? 256 : 1024, true), 3.1);
  flags.bumpScale = 3.5;
  const stone = lit(soft('#A89C84', { rough: 0.85 }), { kind: 'brick' });
  const tufa = lit(soft('#FFFFFF', { rough: 0.9, side: both }), { kind: 'rock' });
  const earth = lit(soft('#B8A890', { rough: 0.97 }), { kind: 'brick' });
  earth.map = tiling(earthPicture(), 0.5);
  earth.bumpMap = earth.map;
  earth.bumpScale = 8;
  const clayMap = clayPicture();
  const clays = ['#F0D8C8', '#D8B8A0', '#C09A88'].map((tint) => {
    const clay = lit(soft(tint, { rough: 0.85 }));
    clay.map = clayMap;
    clay.bumpMap = clayMap;
    clay.bumpScale = 1.6;
    return clay;
  });
  const glazed = lit(soft('#1A6A70', { rough: 0.12 }));
  const wood = lit(soft('#D8C8B0', { rough: 0.72 }));
  wood.map = tiling(woodPicture(), 0.7);
  wood.bumpMap = wood.map;
  wood.bumpScale = 1.5;
  const brass = lit(metal(soft('#D0A050', { rough: 0.24, metal: 0.9 }), { grime: 0.5 }));
  const copper = lit(metal(soft('#C87848', { rough: 0.28, metal: 0.88 }), { grime: 0.5, dirt: '#2E5A4A' }));
  const jar = lit(soft('#E8F2EA', { rough: 0.05, opacity: 0.16, side: both }));
  jar.depthWrite = false;
  const leafy = lit(soft('#FFFFFF', { rough: 0.52, side: both }), { through: 1, sway: true });
  leafy.map = picture;
  leafy.bumpMap = leafy.map;
  leafy.bumpScale = 3.4;
  leafy.vertexColors = true;
  leafy.alphaTest = 0.5;

  const pile = heap(room);
  const put = (material, geometry, at = [0, 0, 0], turn, size) => pile.put(material, geometry, at, turn, size);
  const beam = (at, size, material = iron, turn = [0, 0, 0]) => put(material, new THREE.BoxGeometry(...size), at, turn);
  // A bar from a to b, square or flat: wide across, thick the other way.
  const bar = (a, b, wide, thick, across = null, material = iron) => put(material, strap([a, b], across ?? V(0, 0, 1), wide, thick, 4));
  const bend = (points, wide, thick, faces = 4, across = ACROSS, material = iron) => put(material, strap(points, across, wide, thick, faces));
  const rail = (a, b, radius, material = brass, sides = 10) => {
    const way = b.clone().sub(a);
    const rod = new THREE.CylinderGeometry(radius, radius, way.length(), sides, 1, true);
    rod.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), way.clone().normalize()));
    put(material, rod, a.clone().add(b).multiplyScalar(0.5).toArray());
  };

  ///////////////
  // Glass
  ///////////////
  shell(ctx, { floor: null, ceiling: null, sides: null, back: null, front: null, throat: brick });
  put(stone, panel(c.w, FRONT + 0.1).rotateX(-Math.PI / 2), [0, FLOOR_UP, -FRONT / 2 + 0.05]);
  const glazing = heap(room);
  const pane = (geometry, map) => {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) uv.setXY(i, ...map(position.getX(i), position.getY(i), position.getZ(i)));
    glazing.put(day.glass, geometry, [0, 0, 0]);
  };
  const bow = 26;
  const arch = Array.from({ length: bow + 1 }, (_, k) => { const t = Math.PI * (1 - k / bow); return [Math.cos(t) * 4, SPRING + Math.sin(t) * RISE]; });
  pane(plate([[-4, -0.6], [4, -0.6], ...[...arch].reverse()]).translate(0, 0, -NAVE - 0.01), (x, y) => [x / 0.5 + 40, y / 0.82 + 20]);
  for (const s of [-1, 1]) {
    const foot = s < 0 ? 0.3 : -0.55;
    const near = s < 0 ? FRONT : 4 - CUT;
    pane(new THREE.PlaneGeometry(NAVE - near, SPRING - foot).rotateY((-s * Math.PI) / 2).translate(s * 4.01, (SPRING + foot) / 2, -(NAVE + near) / 2), (x, y, z) => [(z - 0.5) / 0.4167 + 80 + s * 20, y / 0.82 + 20]);
  }
  let run = 0;
  const along = arch.map((p, k) => { if (k) run += Math.hypot(p[0] - arch[k - 1][0], p[1] - arch[k - 1][1]); return run; });
  const roof = new THREE.PlaneGeometry(1, 1, bow, 1);
  for (let i = 0; i < roof.attributes.position.count; i += 1) {
    const k = i % (bow + 1);
    const d = i > bow ? NAVE : Math.max(FRONT, arch[k][0] - CUT);
    roof.attributes.position.setXYZ(i, arch[k][0], arch[k][1] + 0.01, -d);
    roof.attributes.uv.setXY(i, -d / 0.4167 + 120.8, (along[k] / run) * 16);
  }
  glazing.put(day.glass, roof, [0, 0, 0]);
  const slope = Math.atan(0.16);
  const leanTo = new THREE.PlaneGeometry(9, (END - NAVE) / Math.cos(slope)).rotateX(Math.PI / 2);
  leanTo.rotateX(-slope).translate(0.5, leanY((END + NAVE) / 2) + 0.01, -(END + NAVE) / 2);
  pane(leanTo, (x, y, z) => [(x + 4) / 0.6 + 160, (z + NAVE) / 0.82 + 60]);
  const strip = new THREE.PlaneGeometry(Math.hypot(1, 0.4), NAVE - FRONT).rotateX(Math.PI / 2).rotateZ(-Math.atan(0.4)).translate(4.5, -0.81, -3);
  pane(strip, (x, y, z) => [(z + 0.5) / 0.5 + 200, x + 0.5]);
  put(iron, plate([[4, -0.62], [4, -0.66], [5, -1.06], [5, -0.62]]), [0, 0, -NAVE + 0.01]);
  pane(new THREE.PlaneGeometry(9, 2.1).translate(0.5, LOW + 0.85 + 1.05, -END - 0.01), (x, y) => [(x + 4) / 0.5 + 220, (y - LOW - 0.85) / 0.72 + 30]);
  glazing.done();

  ///////////////
  // Walls and floor
  ///////////////
  const door = [[-c.w / 2, 0], [-c.w / 2, c.t], [c.w / 2, c.t], [c.w / 2, 0]];
  const mirrored = (points) => points.map(([x, y]) => [-x, y]);
  const shut = CUT + FRONT;
  put(brick, plate(mirrored([[-4, LOW], [5, LOW], [5, -1], [4, -0.6], [4, -0.05], [shut, -0.05], [shut, vault(shut)], ...[...arch].reverse().filter(([x]) => x < shut - 0.05)]), [mirrored(door)]).rotateY(Math.PI), [0, 0, -FRONT]);
  // Across the near right corner, a wall on the slant, and brick under the gallery beside it.
  const slant = (4 - shut) * Math.SQRT2;
  put(brick, plate([[0, -0.05], [slant, -0.05], ...Array.from({ length: 7 }, (_, k) => [slant * (1 - k / 6), vault(shut + ((4 - shut) * k) / 6)])]).rotateY(Math.PI * 1.25), [4, 0, -(4 - CUT)]);
  const flank = (x, s, points) => put(brick, plate(points.map(([d, y]) => [-s * d, y])).rotateY((-s * Math.PI) / 2), [x, 0, 0]);
  flank(-4, -1, [[FRONT, LOW], [END, LOW], [END, leanY(END)], [NAVE, leanY(NAVE)], [NAVE, 0.3], [FRONT, 0.3]]);
  flank(5, 1, [[FRONT, LOW], [END, LOW], [END, leanY(END)], [NAVE, leanY(NAVE)], [NAVE, -1.02], [FRONT, -1.02]]);
  flank(4, 1, [[FRONT, -0.7], [4 - CUT, -0.7], [4 - CUT, -0.05], [FRONT, -0.05]]);
  put(brick, panel(9, 0.85), [0.5, LOW + 0.425, -END]);
  put(stone, coping(9, 0.26, 0.08), [0.5, LOW + 0.84, -END + 0.08], [0, Math.PI / 2, 0]);
  put(stone, coping(NAVE - FRONT, 0.24, 0.08), [-3.95, 0.28, -3]);
  put(flags, panel(9, END - FRONT).rotateX(-Math.PI / 2), [0.5, LOW, -(END + FRONT) / 2]);

  ///////////////
  // The iron house
  ///////////////
  const rib = (z, drop, steps = 20) => Array.from({ length: steps + 1 }, (_, k) => {
    const t = Math.PI * (1 - k / steps);
    return V(Math.cos(t) * (4 - drop), SPRING + Math.sin(t) * (RISE - drop), z);
  });
  const RIBS = [0.58, 1.8, 3.02, 4.24, 5.42].map((d) => -d);
  for (const [k, z] of RIBS.entries()) {
    const clear = (points) => (k ? points : points.filter((p) => p.x < CUT + FRONT));
    bend(clear(rib(z, 0.08)), 0.03, 0.15, 3);
    bend(clear(rib(z, 0.165)), 0.10, 0.018, 3);
    for (const s of k ? [-1, 1] : [-1]) {
      beam([s * 3.94, SPRING / 2 - 0.15, z], [0.10, SPRING + 0.7, 0.06]);
      beam([s * 3.885, SPRING / 2 - 0.15, z], [0.018, SPRING + 0.7, 0.11]);
      // A ring in each haunch, a small one in it.
      if (k > 0 && k < 4) {
        put(iron, new THREE.TorusGeometry(0.2, 0.018, 3, 12), [s * 3.6, 3.32, z]);
        bend([V(s * 3.88, 2.5, z), V(s * 3.8, 2.95, z), V(s * 3.62, 3.12, z)], 0.024, 0.02);
      }
    }
  }
  // Between the ribs, the glazing bars; along the vault, its purlins.
  for (let k = 0; k < 4; k += 1) for (const u of [1 / 3, 2 / 3]) { const z = RIBS[k] + (RIBS[k + 1] - RIBS[k]) * u; bend(rib(z, 0.012, 12).filter((p) => p.x + z < CUT - 0.05 || -z > 4 - CUT), 0.016, 0.03, 3); }
  for (let k = 1; k < 8; k += 1) {
    const t = (Math.PI * k) / 8;
    const heavy = k === 4;
    const near = Math.max(FRONT, Math.cos(t) * 4 - CUT);
    beam([Math.cos(t) * (4 - 0.05), SPRING + Math.sin(t) * (RISE - 0.05), -(NAVE + near) / 2], heavy ? [0.07, 0.12, NAVE - near] : [0.045, 0.045, NAVE - near], iron, [0, 0, heavy ? 0 : t]);
  }
  for (const s of [-1, 1]) {
    const near = s < 0 ? FRONT : 4 - CUT;
    const [long, at] = [NAVE - near, -(NAVE + near) / 2];
    beam([s * 3.93, SPRING, at], [0.16, 0.07, long]);
    put(lace, panel(long, 0.16).rotateY((-s * Math.PI) / 2), [s * 3.86, SPRING - 0.12, at]);
    for (const y of [0.82, 1.64]) beam([s * 3.985, y, at], [0.03, 0.026, long]);
    for (let k = s < 0 ? 1 : 3; k < 12; k += 1) if (k % 3) { const foot = s < 0 ? 0.3 : -0.55; beam([s * 3.985, (SPRING + foot) / 2, -0.5 - k * 0.4167], [0.03, SPRING - foot, 0.018]); }
  }
  beam([4.0, -0.62, -3], [0.12, 0.16, 5]);
  // The great window: its ring is a word, for whoever reads such things.
  const face = -NAVE + 0.03;
  const eye = [0, EYE.y];
  const great = EYE.r;
  for (let k = -7; k <= 7; k += 1) {
    const x = k * 0.5;
    const top = vault(x) - 0.06;
    const heavy = Math.abs(k) === 4;
    const size = heavy ? [0.06, 0.1] : [0.022, 0.045];
    const cut = Math.abs(x) < great ? Math.sqrt(great ** 2 - x ** 2) : 0;
    for (const [y0, y1] of cut ? [[-0.6, eye[1] - cut], [eye[1] + cut, top]] : [[-0.6, top]]) if (y1 > y0) beam([x, (y0 + y1) / 2, face], [size[0], y1 - y0, size[1]]);
  }
  for (const y of [0.0, 0.82, 1.64, 2.46, 3.28, 4.1, 4.92]) {
    const wide = Math.min(3.97, y < SPRING ? 3.97 : 4 * Math.sqrt(Math.max(0, 1 - ((y - SPRING) / RISE) ** 2)));
    const cut = Math.abs(y - eye[1]) < great ? Math.sqrt(great ** 2 - (y - eye[1]) ** 2) : 0;
    if (cut) for (const s of [-1, 1]) beam([(s * (wide + cut)) / 2, y, face], [wide - cut, 0.026, 0.04]);
    else beam([0, y, face], [wide * 2, 0.026, 0.04]);
  }
  const hoop = (x, y, radius, thick, steps, sides = 5) => put(iron, new THREE.TorusGeometry(radius, thick, sides, steps), [eye[0] + x, eye[1] + y, face + 0.03]);
  hoop(0, 0, great, 0.07, 56, 4);
  hoop(0, 0, great - 0.17, 0.022, 44, 3);
  for (const [x, y, radius, ink] of WORDS) {
    hoop(x, y, radius, 0.028, radius > 0.4 ? 28 : 18, 4);
    if (radius > 0.25) hoop(x + radius * 0.25, y + radius * 0.2, radius * 0.46, 0.015, 15, 3);
    const stained = basic(ink, { opacity: 1, depthWrite: false, toneMapped: false });
    Object.assign(stained, { blending: THREE.MultiplyBlending, premultipliedAlpha: true });
    put(stained, new THREE.CircleGeometry(radius, 28), [eye[0] + x, eye[1] + y, face]);
  }
  for (const [x0, y0, x1, y1] of [[-1.58, 0, -1.2, -0.25], [1.58, 0.1, 1.17, 0.36], [0.05, -1.58, 0.1, -1.32], [0.1, 1.58, 0.1, 1.31], [0.29, 0.13, 0.4, 0.2], [-0.02, 0.24, -0.16, 0.36], [0.5, -1.28, 0.44, -1.2], [-0.77, -0.6, -0.33, -0.72], [1.1, -0.64, 1.28, -0.94]]) bar(V(eye[0] + x0, eye[1] + y0, face + 0.03), V(eye[0] + x1, eye[1] + y1, face + 0.03), 0.03, 0.03);
  // Under it, the girder that carries that wall over the hall, on two turned columns.
  beam([0.5, -0.66, -NAVE], [9, 0.12, 0.14]);
  put(lace, panel(6.3, 0.16), [-0.85, -0.79, -NAVE]);
  const column = (x, d, top) => {
    const h = top - LOW;
    put(iron, turned([[0.17, 0], [0.17, 0.08], [0.13, 0.12], [0.12, 0.34], [0.14, 0.38], [0.085, 0.46], [0.07, h * 0.5], [0.066, h - 0.52], [0.1, h - 0.47], [0.07, h - 0.42], [0.15, h - 0.06], [0.17, h]], 8), [x, LOW, -d]);
  };
  column(-1.64, NAVE, -0.72);
  column(1.95, NAVE, -0.72);
  for (const [x, d] of [[-3.55, 8.6], [-3.55, 11.8], [4.62, 8.6]]) column(x, d, leanY(d) - 0.14);
  for (const x of [-1.64, 1.95]) for (const s of [-1, 1]) {
    bend([V(x + s * 0.08, -1.42, -NAVE), V(x + s * 0.13, -1.08, -NAVE), V(x + s * 0.34, -0.82, -NAVE), V(x + s * 0.62, -0.74, -NAVE)], 0.03, 0.026);
    put(iron, new THREE.TorusGeometry(0.1, 0.013, 3, 12), [x + s * 0.2, -0.88, -NAVE]);
  }
  // The lean-to: rafters down its slope, purlins across them on ringed trusses.
  const middle = (NAVE + END) / 2;
  const reach = (END - NAVE) / Math.cos(slope);
  for (let k = 0; k <= 15; k += 1) {
    const heavy = k % 5 === 0;
    beam([-4 + k * 0.6, leanY(middle) - (heavy ? 0.07 : 0.03), -middle], heavy ? [0.05, 0.15, reach] : [0.022, 0.06, reach], iron, [-slope, 0, 0]);
  }
  for (const d of [8.6, 11.8]) {
    const y = leanY(d) - 0.14;
    beam([0.5, y, -d], [9, 0.05, 0.09]);
    beam([0.5, y - 0.3, -d], [9, 0.03, 0.05]);
    put(lace, panel(9, 0.27).scale(1, 1, 1), [0.5, y - 0.155, -d]);
    put(lace, panel(9, 0.27), [0.5, y - 0.155, -d - 0.02]);
  }
  for (const d of [7.05, 10.2, 13.2]) beam([0.5, leanY(d) - 0.05, -d], [9, 0.04, 0.03]);
  // The end lights: arched bars between brick and roof.
  for (let k = 0; k <= 18; k += 1) beam([-4 + k * 0.5, LOW + 1.85, -END + 0.03], [k % 3 ? 0.022 : 0.06, 2.1, k % 3 ? 0.04 : 0.08]);
  for (const y of [LOW + 0.85 + 0.72, LOW + 0.85 + 1.44]) beam([0.5, y, -END + 0.03], [9, 0.024, 0.035]);
  for (let k = 0; k < 6; k += 1) bend(Array.from({ length: 10 }, (_, q) => { const t = Math.PI * (1 - q / 9); return V(-3.25 + k * 1.5 + Math.cos(t) * 0.73, LOW + 2.1 + Math.sin(t) * 0.62, -END + 0.05); }), 0.04, 0.03);
  beam([0.5, leanY(END) - 0.05, -END + 0.05], [9, 0.12, 0.1]);

  ///////////////
  // The gallery and the stair
  ///////////////
  const deck = (x0, x1, d0, d1) => {
    for (const y of [FLOOR_UP, -0.045]) put(grating, panel(x1 - x0, d1 - d0).rotateX(-Math.PI / 2), [(x0 + x1) / 2, y, -(d0 + d1) / 2]);
    for (const d of [d0, d1]) beam([(x0 + x1) / 2, -0.06, -d], [x1 - x0, 0.12, 0.035]);
    for (let x = x0; x <= x1 + 1e-6; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 0.9))) beam([x, -0.075, -(d0 + d1) / 2], [0.03, 0.1, d1 - d0]);
  };
  const [side0, side1] = [STAIR.x - STAIR.half, STAIR.x + STAIR.half];
  deck(-4, side0, FRONT, EDGE.front + 0.04);
  for (const y of [FLOOR_UP, -0.045]) put(grating, plate([[side0, FRONT], [CUT + FRONT, FRONT], [4, 4 - CUT], [4, STAIR.from], [side0, STAIR.from]]).rotateX(-Math.PI / 2), [0, y, 0]);
  beam([(side0 + 4) / 2, -0.06, -STAIR.from], [4 - side0, 0.12, 0.035]);
  for (const x of [side0, STAIR.x]) beam([x, -0.09, -(FRONT + STAIR.from) / 2], [0.03, 0.08, STAIR.from - FRONT]);
  deck(-4, EDGE.wing + 0.04, EDGE.front + 0.04, EDGE.end + 0.04);
  put(lace, panel(side0 - EDGE.wing, 0.16), [(side0 + EDGE.wing) / 2, -0.19, -EDGE.front - 0.05]);
  put(lace, panel(EDGE.end - EDGE.front, 0.16).rotateY(Math.PI / 2), [EDGE.wing + 0.05, -0.19, -(EDGE.end + EDGE.front) / 2]);
  // Brackets from the wall under it, a ring in each.
  for (const x of [-3.7, -2.2, -0.7, 0.8, 2.36, 3.8]) {
    const arm = Array.from({ length: 11 }, (_, k) => { const t = (k / 10) * (Math.PI / 2); return V(x, -1.5 + Math.sin(t) * 1.36, -FRONT - 0.02 - (1 - Math.cos(t)) * 1.5); });
    bend(arm, 0.05, 0.035, 4, V(1, 0, 0));
    beam([x, -0.82, -FRONT - 0.03], [0.05, 1.5, 0.04]);
    beam([x, -0.13, -FRONT - 0.85], [0.05, 0.05, 1.7]);
    put(iron, new THREE.TorusGeometry(0.26, 0.02, 3, 10).rotateY(Math.PI / 2), [x, -0.47, -FRONT - 0.36]);
  }
  // Railings: spindles between posts, a ring in every bay, a brass rail worn bright.
  const post = turned([[0.045, 0], [0.045, 0.05], [0.025, 0.08], [0.036, 0.5], [0.024, 0.95], [0.046, 1.07], [0.034, 1.13], [0, 1.155]], 8);
  const spindle = turned([[0.012, 0], [0.02, 0.45], [0.009, 0.7], [0.011, 0.93]], 3);
  const balustrade = (a, b, bays, rings = true) => {
    const at = (u) => a.clone().lerp(b, u);
    const way = b.clone().sub(a);
    const flat = Math.hypot(way.x, way.z);
    const yaw = Math.atan2(way.x, way.z);
    for (let k = 0; k <= bays; k += 1) put(iron, post, at(k / bays).toArray());
    rail(at(0).add(V(0, 1.0, 0)), at(1).add(V(0, 1.0, 0)), 0.026);
    for (const y of [0.09, 0.9]) bar(at(0).add(V(0, y, 0)), at(1).add(V(0, y, 0)), 0.022, 0.018, V(way.z, 0, -way.x).normalize());
    for (let k = 0; k < bays; k += 1) {
      const wide = flat / bays;
      if (rings) {
        const mid = at((k + 0.5) / bays).add(V(0, 0.5, 0)).toArray();
        put(iron, new THREE.TorusGeometry(0.3, 0.015, 3, 24), mid, [0, yaw + Math.PI / 2, 0]);
        const off = (dx, dy) => at((k + 0.5 + dx / wide) / bays).add(V(0, 0.5 + dy, 0)).toArray();
        put(iron, new THREE.TorusGeometry(0.13, 0.011, 3, 13), off(-0.08, 0.07), [0, yaw + Math.PI / 2, 0]);
        put(iron, new THREE.TorusGeometry(0.075, 0.01, 3, 10), off(0.13, -0.1), [0, yaw + Math.PI / 2, 0]);
      }
      const n = Math.max(2, Math.round(wide / 0.135));
      for (let q = 1; q < n; q += 1) {
        const u = q / n;
        if (rings && Math.abs(u - 0.5) * wide < 0.31) continue;
        put(iron, spindle, at((k + u) / bays).toArray(), [0, 0, 0], [1, 0.97, 1]);
      }
    }
  };
  balustrade(V(EDGE.wing, 0, -EDGE.front), V(side0, 0, -EDGE.front), 5);
  balustrade(V(EDGE.wing, 0, -EDGE.front), V(EDGE.wing, 0, -EDGE.end), 2);
  balustrade(V(EDGE.wing, 0, -EDGE.end), V(-3.96, 0, -EDGE.end), 1);
  // The stair: pierced treads with rolled edges between scrolled strings.
  const rise = -LOW / STAIR.steps;
  const going = (STAIR.to - STAIR.from) / STAIR.steps;
  for (let k = 0; k < STAIR.steps; k += 1) {
    const y = -(k + 0.5) * rise;
    const d = STAIR.from + (k + 0.5) * going;
    put(grating, panel(STAIR.half * 2, going + 0.03).rotateX(-Math.PI / 2), [STAIR.x, y, -d]);
    beam([STAIR.x, y - 0.014, -d - going / 2], [STAIR.half * 2, 0.03, 0.028]);
    put(lace, panel(STAIR.half * 2, rise - 0.03), [STAIR.x, y + rise / 2, -d + going / 2 + 0.005]);
    for (const x of k % 2 ? [side0] : [side0, side1]) put(iron, spindle, [x, y, -d], [0, 0, 0], [1, 1.02, 1]);
  }
  for (const [q, x] of [side0, side1].entries()) {
    const at = (d, up) => V(x, stairY(d) + up, -d);
    bar(at(STAIR.from - 0.08, -0.1), at(STAIR.to, -0.1), 0.035, 0.3, V(1, 0, 0));
    for (const up of [-0.24, 0.05]) bar(at(STAIR.from - 0.08, up), at(STAIR.to, up), 0.075, 0.022, V(1, 0, 0));
    rail(at(STAIR.from, 1.0), at(STAIR.to - 0.05, 1.0), 0.026);
    put(iron, post, [x, LOW, -STAIR.to + 0.04], [0, 0, 0], [1.45, 1.02, 1.45]);
    put(brass, new THREE.SphereGeometry(0.065, 12, 7), [x, LOW + 1.24, -STAIR.to + 0.04]);
    if (q) put(iron, post, [x, 0, -STAIR.from + 0.02], [0, 0, 0], [1.4, 1, 1.4]);
    if (q === 0) for (let k = 0; k < 4; k += 1) { const d = 2.6 + k * 1.3; put(iron, new THREE.TorusGeometry(0.1, 0.012, 3, 12).rotateY(Math.PI / 2), [x - 0.022, stairY(d) - 0.1, -d]); }
  }
  beam([3.93, 0.5, -STAIR.from], [0.14, 1.0, 0.03]);

  ///////////////
  // Rock and water
  ///////////////
  // Smooth noise for shapes, -1 to 1.
  const knot = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  const rough = (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
    const mix = (a, b, t) => a + (b - a) * t;
    const slab = (q) => mix(mix(knot(i, j, q), knot(i + 1, j, q), u), mix(knot(i, j + 1, q), knot(i + 1, j + 1, q), u), v);
    return mix(slab(k), slab(k + 1), w);
  };
  const table = (list, y) => { for (let k = 1; k < list.length; k += 1) if (y <= list[k][0]) { const [a, b] = [list[k - 1], list[k]]; const t = clamp((y - a[0]) / (b[0] - a[0])); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); } return list.at(-1)[1]; };
  const sheet = (nu, nv, spot, material) => {
    const g = new THREE.PlaneGeometry(1, 1, nu, nv);
    const { position } = g.attributes;
    for (let i = 0; i < position.count; i += 1) position.setXYZ(i, ...spot((i % (nu + 1)) / nu, Math.floor(i / (nu + 1)) / nv));
    g.computeVertexNormals();
    put(material, g);
    return g;
  };
  // The rock: a stack of tufa grown up from the pool, a shelf at half its height, a spring at its head.
  const girth = [[LOW - 0.1, 1.0], [LOW + 0.7, 0.80], [-2.6, 0.68], [-1.45, 0.94], [-0.98, 1.10], [-0.72, 0.72], [0.8, 0.50], [2.0, 0.62], [2.6, 0.66], [2.95, 0.2]];
  const rockAt = (turn, y) => {
    const [sx, sz] = [Math.sin(turn), Math.cos(turn)];
    const front = Math.exp(-(((turn - 0.22) / 0.42) ** 2));    // worn back where the water runs
    let d = table(girth, y);
    d += 0.17 * rough(sx * 1.7 + 5, y * 0.8, sz * 1.7) + 0.10 * rough(sx * 4 + 1, y * 2.3, sz * 4) * (1 - front * 0.6) + 0.04 * rough(sx * 9, y * 6, sz * 9);
    const lip = (((y * 1.35 + 0.55 * rough(sx * 1.6, y * 0.6, sz * 1.6 + 4)) % 1) + 1) % 1;
    d += 0.15 * smooth(0, 0.75, lip) * smooth(1, 0.8, lip) * (1 - front * 0.6) + 0.07 * Math.abs(rough(sx * 5, y * 1.2, sz * 5 + 9)) - 0.12 * front;
    const x = Math.min(-1.56, Math.max(-3.98, ROCK.at[0] + sx * d));
    let z = -ROCK.at[1] + sz * d;
    if (y > -0.7) z = Math.max(z, -NAVE + 0.06);
    return [x, y, z];
  };
  sheet(40, 38, (u, v) => rockAt(u * TAU - Math.PI, 2.95 - v * (2.95 - LOW + 0.1)), tufa);
  const falls = [[0.02, 2.62, 3.62, 0.72, 0.30, 1], [0.06, 2.60, 3.55, 0.5, 0.36, 5], [0.0, -0.98, 3.8, 0.95, 0.34, 9], [0.05, -1.0, 3.72, 0.62, 0.42, 14]];
  const spill = [];
  for (const [ahead, top, drop, wide, out, seed] of falls) {
    const from = rockAt(0.22, top - 0.1);
    const g = new THREE.PlaneGeometry(1, 1, 4, 14);
    const { position, uv } = g.attributes;
    for (let i = 0; i < position.count; i += 1) {
      const [u, v] = [(i % 5) / 4, Math.floor(i / 5) / 14];
      const fallen = v * drop;
      const spread = wide * (0.72 + 0.36 * v);
      const bowed = 0.10 * (1 - (2 * u - 1) ** 2);
      position.setXYZ(i, from[0] + (u - 0.5) * spread + 0.03, top - fallen, from[2] + 0.03 + ahead + bowed + out * Math.sqrt(v) * 0.8);
      uv.setXY(i, u, fallen);
    }
    g.computeVertexNormals();
    const material = seed === 1 ? day.fall : day.fall.clone();
    material.uniforms = { ...day.fall.uniforms, seed: { value: seed }, drop: { value: drop } };
    const mesh = new THREE.Mesh(g, material);
    mesh.renderOrder = 3;
    mesh.userData.clear = true;
    room.add(mesh);
    spill.push(mesh);
  }
  const pool = { at: [-2.68, LOW + 0.17, -4.42], r: [1.04, 1.36] };
  const basin = new THREE.Mesh(new THREE.CircleGeometry(1, 44).scale(pool.r[0], pool.r[1], 1).rotateX(-Math.PI / 2), day.water([-2.48, -3.66], 1, [0.020, 0.042, 0.030]));
  basin.position.set(...pool.at);
  room.add(basin);
  for (let k = 0; k < 13; k += 1) {
    const t = (k / 13) * TAU + r(-0.08, 0.08);
    const size = r(0.36, 0.56);
    const at = [Math.min(-1.5 - size * 0.56, pool.at[0] + Math.sin(t) * (pool.r[0] + 0.05)), LOW + r(0.0, 0.06), Math.min(-2.92 - size * 0.5, pool.at[2] + Math.cos(t) * (pool.r[1] + 0.05))];
    put(tufa, boulder(k + 1, 1, [size * r(0.9, 1.15), size * r(0.42, 0.62), size]), at, [0, r(0, TAU), 0]);
  }
  // The lily pool: a turned stone ring with the water standing near its brim.
  put(stone, turned([[1.871, 0], [1.871, 0.05], [1.833, 0.08], [1.833, 0.34], [1.9, 0.38], [1.871, 0.47], [1.672, 0.475], [1.634, 0.2]], 52), [POOL.at[0], LOW, -POOL.at[1]]);
  const lilies = new THREE.Mesh(new THREE.CircleGeometry(POOL.r + 0.01, 56).rotateX(-Math.PI / 2), day.water([POOL.at[0], -POOL.at[1]], 0.0, [0.016, 0.034, 0.026]));
  lilies.position.set(POOL.at[0], POOL.y, -POOL.at[1]);
  room.add(lilies);

  // The grotto's back: rock laid up the wall under the gallery, thick at its foot.
  sheet(24, 12, (u, v) => {
    const x = -4 + u * 6.65;
    const y = LOW - 0.05 + (1 - v) * (3.2 + 0.7 * rough(x * 0.9, 1, 3));
    const up = clamp((y - LOW) / 3.6);
    const out = 0.44 * (1 - up) ** 0.8 + 0.16 * rough(x * 1.3, y * 1.6, 2) * (1 - up * 0.5) + 0.08 * rough(x * 4, y * 4.5, 6) + 0.05 * Math.abs(Math.sin(y * 5 + x));
    return [Math.min(x, 2.6), y, -FRONT + 0.04 - clamp(out, v === 0 ? 0 : 0.03, 0.62)];
  }, tufa);

  ///////////////
  // Beds
  ///////////////
  const kerb = (x0, d0, x1, d1) => {
    const long = Math.hypot(x1 - x0, d1 - d0);
    const flat = Math.abs(d1 - d0) < 1e-3;
    const at = [(x0 + x1) / 2, 0, -(d0 + d1) / 2];
    block(pile, brick, [at[0], LOW + 0.13, at[2]], flat ? [long, 0.26, 0.16] : [0.16, 0.26, long], 't');
    put(stone, coping(long + 0.02, 0.2, 0.075), [at[0], LOW + 0.255, at[2]], [0, flat ? Math.PI / 2 : 0, 0]);
  };
  const soil = (x0, x1, d0, d1) => {
    const [nx, nz] = [Math.ceil((x1 - x0) / 0.5), Math.ceil((d1 - d0) / 0.5)];
    const g = new THREE.PlaneGeometry(x1 - x0, d1 - d0, nx, nz).rotateX(-Math.PI / 2);
    const { position, uv } = g.attributes;
    const [mx, mz] = [(x0 + x1) / 2, -(d0 + d1) / 2];
    for (let i = 0; i < position.count; i += 1) {
      const [x, z] = [position.getX(i) + mx, position.getZ(i) + mz];
      const rim = Math.min(x - x0, x1 - x, -z - d0, d1 + z);
      position.setXYZ(i, x, LOW + 0.2 + Math.min(0.16, rim * 0.3) + 0.05 * rough(x * 2, 0, z * 2), z);
      uv.setXY(i, x, z);
    }
    g.computeVertexNormals();
    put(earth, g);
  };
  soil(0.1, 5, 3.2, 6.7);
  kerb(0.2, 3.2, 0.2, 6.7);
  kerb(0.2, 3.3, 2.7, 3.3);
  kerb(0.2, 6.6, 5, 6.6);
  soil(2.6, 5, 0.5, 3.2);
  kerb(2.7, 0.5, 2.7, 3.3);
  soil(-4, -2.9, 6.6, END);
  kerb(-3.0, 6.6, -3.0, 14.1);
  kerb(-4, 6.7, -3.0, 6.7);
  soil(4, 5, 6.7, 10.2);
  kerb(4.1, 6.7, 4.1, 10.2);
  kerb(4.1, 10.1, 5, 10.1);
  soil(-3, -0.45, 14, END);
  soil(1.45, 4.2, 14, END);
  kerb(-3.0, 14.1, -0.45, 14.1);
  kerb(1.45, 14.1, 4.2, 14.1);

  ///////////////
  // What grows
  ///////////////
  const green = growth(room, leafy);
  const { leaf, stalk, pad } = green;
  const hue = (k = 1) => { const v = r(0.74, 1.14) * k; return [v * r(0.84, 1.18), v, v * r(0.76, 1.05)]; };
  const wall = () => { const v = r(0.5, 0.8); return [v * 0.68, v * 0.95, v * 0.62]; };
  const dead = () => { const v = r(0.7, 1); return [v * 1.5, v * 0.9, v * 0.5]; };
  const ground = LOW + 0.3;
  // A shuttlecock of fronds from one crown.
  const fern = (at, n, long, { cell = 'tree', k = 1, wide = 0.42, segs = 6, cols = 2, rise = [0.55, 1.2], bend: over = [1.3, 2.0] } = {}) => {
    for (let q = 0; q < n; q += 1) leaf({ at, yaw: (q / n) * TAU * 1.618 * 2 + r(-0.2, 0.2), rise: r(...rise), bend: r(...over), long: long * r(0.78, 1.1), wide: long * wide * r(0.85, 1.1), segs, cols, cell, tint: hue(k), fold: r(0.08, 0.25), curl: 0.3, swerve: r(-0.45, 0.45), roll: r(-0.25, 0.25), foot: 0.4, flip: q % 2 > 0 });
  };
  // Leaves on stalks of their own from one crown.
  const crown = (at, n, { reach: out = 0.4, high = 0.5, long = 0.4, wide = 0.36, cell = 'taro', k = 1, stem = [0.42, 0.5, 0.24], segs = 4, cols = 4, arc = [0, TAU], sag = 1.2, face: tip = 0.15 } = {}) => {
    for (let q = 0; q < n; q += 1) {
      const yaw = arc[0] + ((q + r(0.1, 0.9)) / n) * (arc[1] - arc[0]);
      const o = out * r(0.4, 1.1);
      const up = high * r(0.5, 1.15);
      const end = [at[0] + Math.sin(yaw) * o, at[1] + up, at[2] + Math.cos(yaw) * o];
      const size = r(0.72, 1.12);
      if (leaf({ at: end, yaw: yaw + r(-0.35, 0.35), rise: r(-0.15, 0.4) - tip, bend: sag * r(0.6, 1.2), long: long * size, wide: wide * size, segs, cols: at[1] < -4 ? 2 : cols, cell, tint: hue(k), fold: 0.28, curl: 0.3, roll: r(-0.35, 0.35), wave: 0.08, seed: q, foot: 0.75 })) stalk([at, [at[0] + Math.sin(yaw) * o * 0.35, at[1] + up * 0.66, at[2] + Math.cos(yaw) * o * 0.35], end], 0.006 + long * 0.014, 0.004 + long * 0.007, stem, 2, 3);
    }
  };
  const drift = (cell, x, y, d, yaw, wide, high, how = {}) => leaf({ at: [x, y, -d], yaw, rise: 1.35, bend: 0.5, long: high, wide, segs: 3, cols: 2, cell, tint: hue(how.k ?? 0.9), fold: 0.15, curl: 0.25, wave: 0.14, seed: d * 9 + x, foot: 0.32, stir: 0.5, flip: r() < 0.5, ...how });
  const hang = (cell, x, y, d, yaw, wide, long, how = {}) => leaf({ at: [x, y, -d], yaw, rise: 0.2, bend: 1.72, long, wide, segs: 5, cols: 4, cell, tint: hue(how.k ?? 1), fold: -0.1, wave: 0.16, seed: d * 7 + x, foot: 0.8, stir: 0.8, flip: r() < 0.5, ...how });

  // The great palm: eight metres of ringed trunk past the gallery's rail, its crown under the glass.
  const heart = [1.28, 3.3, -3.94];
  stalk([[1.12, LOW + 0.1, -4.2], [1.1, LOW + 0.6, -4.18], [1.06, -2.4, -4.1], [1.2, 0, -4.02], [1.3, 2, -3.96], heart], 0.21, 0.125, [0.92, 0.86, 0.78], 10, 16, { cell: 'bark' });
  put(tufa, boulder(33, 1, [0.74, 0.34, 0.74]), [1.12, LOW + 0.26, -4.2]);
  for (let q = 0; q < 19; q += 1) {
    const old_ = q > 14;
    leaf({ at: [heart[0], heart[1] + (old_ ? -0.1 : 0.05), heart[2]], yaw: q * 2.4 + 0.3, rise: old_ ? r(0.0, 0.3) : r(0.55, 1.45), bend: old_ ? r(1.3, 1.6) : r(1.2, 1.9), long: old_ ? r(1.5, 1.9) : r(2.1, 2.7), wide: r(0.95, 1.15), segs: 7, cols: 4, cell: 'palm', tint: old_ ? dead() : hue(1.0), fold: 0.42, curl: 0.5, roll: r(-0.3, 0.3), swerve: r(-0.25, 0.25), foot: 0.7, flip: q % 2 > 0, stir: 1.4 });
  }
  for (let q = 0; q < 9; q += 1) { const t = q * 0.7; stalk([[heart[0], 3.28, heart[2]], [heart[0] + Math.sin(t) * 0.16, 3.42, heart[2] + Math.cos(t) * 0.16], [heart[0] + Math.sin(t) * 0.24, 3.0, heart[2] + Math.cos(t) * 0.24]], 0.035, 0.012, [0.7, 0.5, 0.3], 4, 4); }

  // Swiss cheese plant up it, its leaves out over the drop toward the rail.
  for (let q = 0; q < 9; q += 1) {
    const y = -0.5 + q * 0.34;
    const t = 0.1 + ((q * 1.9) % 2.6) - 1.3;
    crown([1.2 + 0.05 * y + Math.sin(t) * 0.17, y, -3.99 + Math.cos(t) * 0.17], 1, { reach: 0.36, high: 0.16, long: 0.52, wide: 0.54, cell: 'monstera', segs: 5, arc: [t - 0.2, t + 0.2], sag: 1.1, k: 1.05 });
  }
  // A young palm by the stair, its crown at the height of the walker's eyes.
  const young = [2.0, 0.78, -3.5];
  stalk([[1.96, LOW + 0.1, -3.75], [1.92, -2.4, -3.7], [1.97, -0.4, -3.58], young], 0.10, 0.07, [0.86, 0.80, 0.72], 8, 9, { cell: 'bark' });
  for (let q = 0; q < 13; q += 1) leaf({ at: young, yaw: q * 2.4 + 0.9, rise: r(0.5, 1.4), bend: r(1.2, 1.9), long: r(1.2, 1.65), wide: r(0.6, 0.75), segs: 6, cols: 4, cell: 'palm', tint: hue(1.05), fold: 0.42, curl: 0.45, roll: r(-0.3, 0.3), swerve: r(-0.25, 0.25), foot: 0.7, flip: q % 2 > 0, stir: 1.3 });

  // Tree ferns: seen from above, great wheels; from below, umbrellas with the light in them.
  for (const [x, d, top, long, n] of [[0.62, 5.95, -2.55, 1.65, 15], [-3.62, 3.35, -2.35, 1.45, 13], [-3.5, 8.0, -2.75, 1.45, 13], [4.55, 9.5, -2.95, 1.25, 11]]) {
    const lean = r(-0.12, 0.12);
    stalk([[x, LOW + 0.15, -d], [x + lean * 0.4, (LOW + top) / 2, -d + 0.05], [x + lean, top, -d]], 0.115, 0.085, [0.42, 0.34, 0.28], 7, 6, { cell: 'bark' });
    const at = [x + lean, top - 0.02, -d];
    fern(at, n, long, { k: 1.05, segs: 7, cols: 2, rise: [0.35, 0.95], bend: [1.0, 1.6], wide: 0.4 });
    fern(at, 4, long * 0.6, { k: 1.25, segs: 6, cols: 2, rise: [1.2, 1.5], bend: [0.6, 2.4], wide: 0.36 });
    for (let q = 0; q < 4; q += 1) leaf({ at, yaw: q * 1.7, rise: -0.6, bend: 0.9, long: long * 0.6, wide: 0.4, segs: 4, cell: 'tree', tint: dead(), foot: 0.7 });
  }

  // Bananas, their leaves torn by a hundred summers.
  const banana = (x, d, tall, long, n, k = 1) => {
    const lean = r(-0.15, 0.15);
    const top = [x + lean, LOW + tall, -d + r(-0.1, 0.1)];
    stalk([[x, LOW + 0.15, -d], [x + lean * 0.3, LOW + tall * 0.5, -d], top], 0.12, 0.06, [0.27, 0.33, 0.17], 7, 5);
    for (let q = 0; q < n; q += 1) leaf({ at: [top[0], top[1] - 0.06, top[2]], yaw: q * 2.4 + d, rise: r(0.85, 1.35), bend: r(1.3, 2.1), long: long * r(0.7, 1.1), wide: long * 0.27, segs: 7, cols: 4, cell: r() < 0.35 ? 'banana' : 'torn', tint: hue(k), fold: 0.45, curl: 0.55, wave: 0.12, seed: q, roll: r(-0.3, 0.3), swerve: r(-0.3, 0.3), foot: 0.65, flip: r() < 0.5, stir: 1.2 });
    return top;
  };
  const fruiting = banana(0.55, 3.75, 4.75, 1.8, 9, 1.25);
  banana(1.75, 4.85, 3.7, 1.5, 6, 1.1);
  banana(-3.45, 13.75, 1.9, 1.35, 7);
  banana(3.75, 14.25, 1.7, 1.2, 6, 1.1);

  // Up the columns and the walls: Swiss cheese plant and ivy.
  for (const [x, d, y0, y1, n, arc] of [[1.95, 5.42, LOW + 0.8, -1.4, 9, [0, TAU]], [-3.55, 8.6, LOW + 0.7, -1.9, 6, [0.2, 2.9]], [-3.55, 11.8, LOW + 0.6, -2.4, 5, [0.2, 2.9]]]) {
    stalk([[x + 0.12, LOW + 0.2, -d + 0.08], [x + 0.10, (y0 + y1) / 2, -d + 0.12], [x + 0.08, y1, -d + 0.08]], 0.024, 0.014, [0.26, 0.28, 0.16], 5, 6);
    for (let q = 0; q < n; q += 1) crown([x + 0.08, y0 + ((y1 - y0) * q) / n, -d + 0.08], 1, { reach: 0.34, high: 0.2, long: 0.44, wide: 0.46, cell: 'monstera', segs: 5, arc: [arc[0] + ((q * 2.4) % (arc[1] - arc[0])), arc[0] + ((q * 2.4) % (arc[1] - arc[0])) + 0.5], sag: 1.2, k: 1.05 });
  }

  // The floor of the beds: elephant's ears and ferns before, thickets behind, moss and small flowers at the kerbs.
  for (const [x, d, n, long, high, k] of [[0.55, 6.25, 6, 0.55, 0.75, 1], [1.5, 6.2, 5, 0.5, 0.65, 1.1], [2.35, 3.7, 5, 0.42, 0.55, 1], [4.55, 7.2, 7, 0.6, 0.95, 1], [-3.45, 9.9, 7, 0.62, 0.9, 1.05], [-3.4, 12.4, 5, 0.5, 0.7, 1], [4.62, 5.9, 5, 0.5, 0.75, 1], [2.3, 14.3, 4, 0.34, 0.5, 1], [3.6, 2.4, 6, 0.55, 0.8, 0.95]]) crown([x, ground, -d], n - 1, { reach: 0.42, high, long: long * 1.08, wide: long * 0.86, k });
  for (const [x, d, n, long, k] of [[0.5, 4.7, 9, 0.62, 1], [1.9, 3.75, 8, 0.6, 1], [1.35, 5.4, 9, 0.7, 0.95], [3.3, 3.5, 9, 0.75, 0.9], [-3.4, 7.05, 9, 0.6, 1], [-3.3, 9.0, 8, 0.55, 1.05], [-3.35, 10.9, 9, 0.65, 1], [-3.3, 13.1, 8, 0.55, 1], [4.55, 8.3, 9, 0.62, 1], [-1.7, 14.3, 8, 0.5, 1.05], [3.0, 14.3, 7, 0.46, 1], [3.1, 1.2, 9, 0.7, 0.9], [-3.55, 6.2, 8, 0.6, 1], [-1.75, 6.25, 7, 0.42, 1.05], [-3.7, 4.3, 8, 0.6, 1], [-1.72, 3.2, 6, 0.36, 1.1]]) fern([x, ground, -d], n - 2, long, { cell: r() < 0.55 ? 'boston' : 'tree', k, wide: 0.38, segs: 4 });
  for (const [x, d, n, cell, long] of [[0.42, 5.4, 6, 'calathea', 0.27], [2.4, 6.35, 6, 'caladium', 0.26], [-3.2, 8.35, 6, 'caladium', 0.28], [4.3, 9.0, 6, 'calathea', 0.28], [-3.2, 11.5, 6, 'calathea', 0.27], [0.45, 4.15, 5, 'caladium', 0.25], [-2.4, 14.25, 5, 'calathea', 0.25]]) crown([x, ground - 0.03, -d], n, { reach: 0.2, high: 0.3, long, wide: long * 0.82, cell, k: 0.95, segs: 3, cols: 2, stem: [0.45, 0.3, 0.2] });
  for (let q = 0; q < 9; q += 1) {
    const d = 6.95 + q * 0.86;
    drift(q % 3 ? 'thicket' : 'maiden', -3.8, ground, d, Math.PI / 2 + r(-0.3, 0.3), 1.0, r(0.8, 1.3), { segs: 4 });
    drift(q % 2 ? 'blooms' : 'thicket', -3.22 + r(-0.06, 0.06), ground - 0.04, d + 0.3, Math.PI / 2 + r(-0.4, 0.4), 0.72, r(0.24, 0.36), { k: 1 });
    leaf({ at: [-2.99, LOW + 0.33, -d - 0.1], yaw: Math.PI / 2, rise: 0.2, bend: 1.9, long: r(0.2, 0.34), wide: 0.9, segs: 3, cols: 2, cell: q % 3 ? 'moss' : 'spill', tint: hue(1.1), foot: 0.9, stir: 0.2 });
  }
  for (let q = 0; q < 6; q += 1) {
    drift(q % 2 ? 'thicket' : 'maiden', 4.85, ground, 6.95 + q * 0.58, -Math.PI / 2 + r(-0.3, 0.3), 0.9, r(0.7, 1.1), { segs: 4 });
    drift(q % 2 ? 'blooms' : 'thicket', 0.7 + q * 0.62, ground - 0.02, 6.42, Math.PI + r(-0.3, 0.3), 0.7, r(0.22, 0.32), { k: 1 });
    drift('thicket', 0.42, ground, 3.7 + q * 0.48, -Math.PI / 2 + r(-0.3, 0.3), 0.6, r(0.26, 0.4), { k: 0.95 });
    drift(q % 2 ? 'thicket' : 'maiden', 2.95, ground, 0.8 + q * 0.42, -Math.PI / 2 + r(-0.4, 0.4), 0.7, r(0.4, 0.7), { k: 0.85 });
    drift('thicket', 4.7, ground, 1.0 + q * 0.95, -Math.PI / 2 + r(-0.3, 0.3), 1.1, r(1.0, 1.5), { k: 0.8, segs: 4 });
  }
  for (const [x, d, n, long] of [[-2.3, 14.28, 8, 0.8], [-1.05, 14.3, 7, 0.62], [2.1, 14.3, 8, 0.7], [3.3, 14.25, 8, 0.85]]) fern([x, ground, -d], n, long, { cell: 'tree', k: 1.1, wide: 0.38, segs: 4, rise: [0.8, 1.4] });
  for (const [x, wide] of [[-2.6, 0.9], [-1.7, 0.8], [-0.95, 0.7], [1.9, 0.8], [2.7, 0.9], [3.5, 0.8]]) {
    drift('thicket', x, ground, 14.4, 0, wide, r(0.6, 0.95), { segs: 4 });
    drift('blooms', x + 0.2, ground - 0.03, 14.2, r(-0.2, 0.2), wide * 0.8, r(0.24, 0.32), { k: 1.05 });
  }
  // Fig and ivy have the walls: great ragged mats of it, hung close.
  for (let q = 0; q < 13; q += 1) {
    const d = 6.6 + (q % 7) * 1.22 + r(-0.2, 0.2);
    const y = q < 7 ? leanY(d) - r(0.05, 0.3) : LOW + r(1.7, 2.2);
    for (const s of [-1, 1]) if (s < 0 || d < 10.3 || q % 3) leaf({ at: [s < 0 ? -3.95 : 4.95, y, -d], yaw: (-s * Math.PI) / 2, rise: -1.3, bend: 0.25, long: r(1.0, 1.5), wide: r(1.2, 1.6), segs: 3, cols: 2, cell: 'spill', tint: wall(), fold: -0.1, wave: 0.14, seed: q * 3 + s, foot: 0.7, stir: 0.3, flip: r() < 0.5 });
  }
  for (const [d, y, s] of [[1.2, -1.4, -1], [2.4, -0.4, -1], [3.6, -0.9, -1], [1.0, -1.6, 1], [2.2, -1.3, 1], [3.6, -1.5, 1], [5.0, -1.4, 1]]) leaf({ at: [s < 0 ? -3.94 : 4.94, y, -d], yaw: (-s * Math.PI) / 2, rise: -1.35, bend: 0.2, long: r(1.3, 1.9), wide: 1.5, segs: 3, cols: 2, cell: 'spill', tint: wall(), wave: 0.14, seed: d, foot: 0.7, stir: 0.3 });
  // Along the kerbs moss creeps over the coping.
  for (let q = 0; q < 4; q += 1) leaf({ at: [0.18, LOW + 0.33, -3.7 - q * 0.85], yaw: -Math.PI / 2, rise: 0.2, bend: 1.9, long: r(0.2, 0.3), wide: 0.85, segs: 3, cols: 2, cell: q % 2 ? 'moss' : 'spill', tint: hue(1.05), foot: 0.9, stir: 0.2 });
  for (let q = 0; q < 5; q += 1) leaf({ at: [0.7 + q * 0.9, LOW + 0.33, -6.62], yaw: Math.PI, rise: 0.2, bend: 1.9, long: r(0.2, 0.3), wide: 0.9, segs: 3, cols: 2, cell: q % 2 ? 'moss' : 'spill', tint: hue(1.05), foot: 0.9, stir: 0.2 });

  // On the rock: ferns in its pockets, curtains from its shelf and its head.
  for (const [turn, y, long, n] of [[-0.9, 2.55, 0.55, 8], [1.35, 2.5, 0.6, 8], [2.6, 2.6, 0.5, 6], [-1.2, -0.75, 0.55, 8], [1.25, -0.8, 0.55, 8], [-0.75, 0.9, 0.4, 6], [1.5, 0.7, 0.42, 6], [-1.0, -2.9, 0.5, 7], [1.2, -3.3, 0.5, 7], [2.4, -1.0, 0.55, 7], [2.9, -3.0, 0.5, 6]]) {
    const at = rockAt(turn, y);
    fern([at[0] - Math.sin(turn) * 0.06, at[1] + 0.03, at[2] - Math.cos(turn) * 0.06], n, long, { cell: n % 2 ? 'boston' : 'tree', k: 1.1, wide: 0.36, segs: 4 });
  }
  for (const [turn, y, long, wide] of [[-0.6, 2.35, 1.0, 0.8], [1.1, 2.3, 1.2, 0.8], [1.9, 2.4, 0.9, 0.7], [-1.3, 2.3, 1.1, 0.7], [-0.7, -1.0, 1.0, 0.8], [1.15, -1.0, 1.2, 0.9], [2.2, -1.0, 1.0, 0.9], [-1.5, -1.05, 1.0, 0.8]]) { const at = rockAt(turn, y); hang('spill', at[0], at[1], -at[2], turn, wide, long, { k: 1.05 }); }

  // From the gallery: curtains over its edge, troughs of flowers hung outside the rail.
  for (const [x, wide, long, cell] of [[-2.1, 0.8, 0.9, 'spill'], [-1.35, 0.7, 0.55, 'blooms'], [0.1, 0.9, 1.1, 'spill'], [1.9, 0.8, 0.8, 'spill']]) hang(cell, x, 0.0, EDGE.front + 0.08, Math.PI, wide, long);
  for (const [d, long] of [[2.7, 0.9], [3.4, 1.1]]) hang('spill', EDGE.wing + 0.08, 0.0, d, Math.PI / 2, 0.8, long);
  const lead = lit(metal(soft('#5E6A66', { rough: 0.55, metal: 0.3 }), { grime: 0.6 }));
  for (const [x, wide, big] of [[-2.02, 0.7, null], [-1.0, 0.62, 'taro'], [0.92, 0.62, 'calathea'], [1.9, 0.7, null]]) {
    put(lead, new THREE.CylinderGeometry(0.14, 0.105, 0.17, 4, 1, true).rotateY(Math.PI / 4).scale(wide / 0.198, 1, 1), [x, 0.72, -EDGE.front - 0.16]);
    put(earth, panel(wide, 0.18).rotateX(-Math.PI / 2), [x, 0.78, -EDGE.front - 0.16]);
    if (big) {
      crown([x - 0.06, 0.76, -EDGE.front - 0.18], 6, big === 'taro' ? { reach: 0.36, high: 0.5, long: 0.5, wide: 0.42, k: 1.05, arc: [1.2, 5.1] } : { reach: 0.24, high: 0.34, long: 0.36, wide: 0.24, cell: 'calathea', k: 1, cols: 2, stem: [0.45, 0.3, 0.2] });
      crown([x + 0.1, 0.76, -EDGE.front - 0.14], 5, { reach: 0.2, high: 0.2, long: 0.25, wide: 0.2, cell: 'caladium', k: 1.1, segs: 3, cols: 2, stem: [0.45, 0.3, 0.2] });
      hang('bougain', x + 0.18, 0.78, EDGE.front + 0.24, Math.PI, 0.34, 0.95, { k: 1.1, cols: 2 });
    } else for (let q = 0; q < 2; q += 1) drift(q ? 'maiden' : 'blooms', x, 0.76, EDGE.front + 0.2 - q * 0.06, Math.PI, wide * 1.1, 0.3 + q * 0.06, { k: 1.1, bend: 0.9 });
    hang('spill', x, 0.78, EDGE.front + 0.22, Math.PI, wide, 0.6);
    for (let q = 0; q < 6; q += 1) leaf({ at: [x + r(-0.35, 0.35), 0.78, -EDGE.front - 0.16], yaw: Math.PI + r(-1.0, 1.0), rise: r(0.5, 1.0), bend: 2.0, long: r(0.4, 0.62), wide: 0.13, segs: 5, cell: 'ivy', tint: hue(1.1), fold: 0.2, stir: 1.4 });
  }
  // Paper flowers down from the ribs and the eaves, either side of the great window.
  for (const [x, y, d, wide, long] of [[-3.5, 3.0, 2.7, 0.42, 1.3], [-3.72, 2.5, 3.4, 0.4, 1.2], [-3.2, 3.6, 3.1, 0.44, 1.2], [3.72, 2.5, 3.1, 0.42, 1.5], [3.6, 2.9, 3.7, 0.46, 1.6], [3.3, 3.5, 4.3, 0.44, 1.4], [3.74, 2.45, 4.4, 0.4, 1.3], [2.7, 4.3, 4.24, 0.46, 1.3], [-2.6, 4.3, 4.24, 0.42, 1.0]]) for (let q = 0; q < 2; q += 1) hang('bougain', x + r(-0.14, 0.14), y, d + r(-0.12, 0.12), q * 1.4 + d, wide, long * r(0.75, 1.05), { k: 1.05, cols: 2 });
  // Wisteria along the vault from the wing's corner, its tassels over the gallery.
  const runner = stalk([[-3.86, LOW + 5.1, -0.62], [-3.9, 1.2, -0.7], [-3.84, 2.4, -0.62], [-3.62, 3.6, -0.72], [-2.9, 4.8, -0.85], [-1.7, 5.7, -1.1], [-0.2, 5.98, -1.7], [1.2, 5.78, -1.9], [2.5, 5.2, -1.8], [3.3, 4.4, -1.85]], 0.05, 0.012, [0.42, 0.34, 0.26], 5, 26);
  for (let q = 0; q < 34; q += 1) {
    const at = runner.getPoint(0.36 + (q / 34) * 0.62);
    const k = r(0.4, 0.78);
    leaf({ at: [at.x + r(-0.12, 0.12), at.y - 0.03, at.z + r(-0.14, 0.14)], yaw: r(0, TAU), rise: -1.45, bend: 0.1, long: k, wide: k * r(0.34, 0.42), segs: 3, cell: 'wisteria', tint: [r(0.9, 1.1), r(0.86, 1.0), r(0.95, 1.12)], fold: 0.8, foot: 0.85, stir: 2 });
    if (q % 2) leaf({ at: [at.x, at.y, at.z], yaw: r(0, TAU), rise: r(-0.4, 0.4), bend: 1.0, long: r(0.4, 0.6), wide: 0.24, segs: 4, cell: 'boston', tint: hue(1.25), fold: 0.2, foot: 0.8 });
  }
  // Ivy over the brick about the door.
  const creep = (points, n, spread) => {
    const curve = stalk(points, 0.012, 0.004, [0.45, 0.36, 0.24], 3, points.length * 3);
    for (let q = 0; q < n; q += 1) {
      const p = curve.getPoint(q / n);
      const s = r(0.08, 0.15);
      leaf({ at: [p.x + r(-1, 1) * spread, p.y + r(-1, 1) * spread, -FRONT - r(0.015, 0.05)], yaw: Math.PI + r(-0.5, 0.5), rise: r(-1.35, -0.7), bend: 0.4, long: s, wide: s, segs: 1, cell: 'ivyleaf', tint: hue(1), fold: 0.25, foot: 0.85, stir: 0.3 });
    }
  };
  creep([[-3.7, 0.0, -0.52], [-3.1, 1.1, -0.52], [-2.5, 2.0, -0.52], [-1.7, 2.6, -0.52], [-0.9, 2.75, -0.52], [0.1, 2.95, -0.52], [0.9, 3.3, -0.52]], 58, 0.24);
  creep([[-2.9, 1.4, -0.52], [-2.7, 2.6, -0.52], [-2.0, 3.6, -0.52], [-0.9, 4.3, -0.52]], 34, 0.24);
  creep([[2.72, 0.1, -0.52], [2.6, 1.3, -0.52], [2.3, 2.5, -0.52], [1.9, 3.5, -0.52], [1.2, 4.2, -0.52]], 44, 0.2);
  for (const [x, y, wide, long] of [[-3.3, 3.2, 1.0, 1.2], [-2.2, 4.3, 1.1, 1.1], [2.2, 3.6, 1.0, 1.2], [1.5, 4.7, 1.1, 1.0], [-3.6, -0.2, 0.9, 1.6], [0.6, -0.25, 1.0, 1.2], [-1.4, -0.25, 1.1, 1.5], [2.1, -0.25, 1.0, 1.7]]) leaf({ at: [x, y, -FRONT - 0.03], yaw: Math.PI, rise: -1.4, bend: 0.16, long, wide, segs: 4, cols: 4, cell: 'spill', tint: hue(0.95), fold: -0.12, wave: 0.14, seed: x, foot: 0.85, stir: 0.4, flip: r() < 0.5 });

  // Creepers down the iron and the glass of the open height.
  for (const [x, y, d, wide, long] of [[3.9, 2.42, 2.35, 1.0, 1.4], [3.9, 2.42, 3.5, 1.1, 1.9], [3.9, 2.42, 4.7, 1.2, 2.3], [-3.9, 2.42, 1.5, 0.9, 1.0], [-3.9, 2.42, 4.9, 1.1, 1.9]]) leaf({ at: [x, y, -d], yaw: (-Math.sign(x) * Math.PI) / 2, rise: -1.42, bend: 0.12, long, wide, segs: 5, cols: 3, cell: 'spill', tint: hue(0.95), fold: -0.08, wave: 0.10, seed: d, foot: 0.85, stir: 0.8, flip: r() < 0.5 });
  for (const [x, y, long] of [[3.62, 3.6, 1.9], [3.3, 4.2, 1.5], [-3.5, 3.9, 1.6], [2.1, 1.6, 1.3]]) for (let q = 0; q < 3; q += 1) leaf({ at: [x + r(-0.1, 0.1), y, -5.36], yaw: r(-0.8, 0.8), rise: -1.35, bend: 0.22, long: long * r(0.7, 1.1), wide: 0.24, segs: 5, cell: 'ivy', tint: hue(1), fold: 0.25, foot: 0.8, stir: 1.2, swerve: r(-0.3, 0.3) });
  // The great lily: pads one could stand a child on, a flower open and one in bud.
  for (const [x, z, q, turn] of [[-0.78, 0.55, 0.56, 0.4], [0.62, 0.72, 0.5, 2.2], [0.84, -0.42, 0.46, 4], [-0.42, -0.72, 0.6, 5.2], [0.12, 0.05, 0.33, 1.2], [-1.2, -0.28, 0.3, 3], [0.42, -1.18, 0.3, 0.9], [0.0, 1.32, 0.27, 5.6]]) pad([POOL.at[0] + x, POOL.y + 0.012, -POOL.at[1] + z], q, 0.075 + q * 0.05, [r(0.85, 1.05), r(0.9, 1.05), 0.85], turn);
  const flower = (at, size, tint) => { for (const [n, rise_, len] of [[9, 0.25, 1], [8, 0.62, 0.92], [6, 1.0, 0.76]]) for (let q = 0; q < n; q += 1) leaf({ at, yaw: (q / n) * TAU + rise_ * 2, rise: rise_ - 0.2, bend: -0.8, long: size * len, wide: size * 0.42, segs: 2, cell: 'petal', tint, fold: 0.5, foot: 0.8, stir: 0, loosed: true }); };
  flower([POOL.at[0] + 0.16, POOL.y + 0.05, -POOL.at[1] + 0.66], 0.2, [1.05, 0.7, 0.84]);
  flower([POOL.at[0] - 0.92, POOL.y + 0.04, -POOL.at[1] - 0.95], 0.13, [1.05, 1.0, 0.92]);

  // Under the gallery, out of the sun: fronds and bells from darker worlds, that make their own light.
  const night = (x, d, n, long, cell) => { for (let q = 0; q < n; q += 1) leaf({ at: [x, ground - 0.1, -d], yaw: q * 2.4, rise: r(0.8, 1.4), bend: r(0.9, 1.8), long: long * r(0.7, 1.15), wide: long * (cell === 'glow' ? 0.30 : 0.28), segs: 4, cols: 2, cell, tint: [1, 1, 1], fold: 0.35, curl: 0.2, foot: 1, swerve: r(-0.4, 0.4) }); };
  for (const [x, d, n, long, cell] of [[-3.3, 1.08, 9, 0.85, 'alien'], [-2.5, 1.08, 7, 0.6, 'alien'], [1.5, 1.08, 7, 0.7, 'glow'], [2.35, 1.0, 7, 0.6, 'glow'], [3.0, 2.6, 9, 0.85, 'glow'], [3.1, 1.6, 8, 0.75, 'glow'], [3.9, 2.0, 7, 0.9, 'alien'], [-3.35, 12.85, 8, 0.75, 'alien'], [-3.3, 3.0, 5, 0.6, 'alien']]) night(x, d, n, long, cell);
  const bells = lit(soft('#0E4A4C', { rough: 0.25, emissive: '#FFFFFF', side: both }));
  bells.emissiveMap = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, ink] of [[0, '#0A4A58'], [0.45, '#0E8C8C'], [0.8, '#4CE8CC'], [1, '#E4FFF2']]) g.addColorStop(at, ink);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(4,50,64,0.5)';
    for (let k = 0; k < 6; k += 1) pen.fillRect((k * w) / 6, 0, 2.5, h * 0.92);
  });
  const bell = turned([[0.052, 0], [0.043, 0.012], [0.034, 0.034], [0.004, 0.072]], 8);
  for (const [x, d, n] of [[-3.1, 0.92, 4], [3.05, 2.1, 4], [-3.35, 12.75, 3]]) for (let q = 0; q < n; q += 1) {
    const t = q * 1.3 + 0.6;
    const [dx, dz, y] = [Math.sin(t) * r(0.2, 0.4), Math.cos(t) * r(0.02, 0.14), LOW + r(1.0, 1.55)];
    const curve = stalk([[x, ground, -d], [x + dx * 0.25, LOW + (y - LOW) * 0.75, -d + dz * 0.25], [x + dx * 0.7, y, -d + dz * 0.7], [x + dx, y - 0.16, -d + dz]], 0.009, 0.004, [0.2, 0.5, 0.5], 3, 5);
    for (const u of q % 2 ? [1] : [0.76, 1]) { const p = curve.getPoint(u); put(bells, bell, [p.x, p.y - 0.075, p.z], [r(-0.2, 0.2), r(0, 3), r(-0.2, 0.2)], [1.5 - u * 0.4, 1.5 - u * 0.4, 1.5 - u * 0.4]); }
  }
  // Lamp-caps on the wet rock, each lit from within.
  const caps = lit(soft('#241848', { rough: 0.3, emissive: '#8A50F0', ei: 1.5, side: both }));
  const cap = turned([[0.0, 0.05], [0.034, 0.043], [0.062, 0.004], [0.01, 0.012], [0.009, -0.07]], 10);
  for (const [x, y, d, s] of [[0.35, 0.95, 0.72, 1.2], [0.5, 0.8, 0.8, 0.8], [0.22, 0.72, 0.84, 1], [1.45, 1.3, 0.72, 1.3], [1.6, 1.12, 0.78, 0.9], [1.3, 1.08, 0.82, 0.7], [2.2, 0.9, 0.8, 1.1], [-0.6, 0.62, 0.9, 1.0], [-0.44, 0.52, 0.94, 0.7]]) put(caps, cap, [x, LOW + y, -d], [0.25, 0, r(-0.15, 0.15)], [s, s, s]);

  // The one that watches: a flower with a roundel at its heart, leaning in at the wing's rail, that turns to whoever comes.
  const watch = [-2.18, 0.72, -4.02];
  stalk([[-2.02, -1.15, -4.5], [-1.80, -0.95, -4.3], [-1.80, -0.4, -4.2], [-1.98, 0.35, -4.14], watch], 0.021, 0.013, [0.17, 0.24, 0.12], 5, 10);
  for (const [y, yaw] of [[-0.95, 2.6], [-0.9, 0.7], [-0.6, 1.4], [-0.15, 2.0], [0.2, 0.9]]) leaf({ at: [-1.86 - Math.max(0, y) * 0.9, y, -4.18], yaw, rise: 0.6, bend: 1.5, long: 0.42, wide: 0.2, segs: 5, cols: 4, cell: 'calathea', tint: [0.9, 0.66, 1.1], fold: 0.3, curl: 0.2 });
  const leaves = green.done('leaves');

  const head = new THREE.Group();
  head.position.set(...watch);
  room.add(head);
  const petals = growth(head, leafy, { free: true });
  for (const [n, len, up, tint] of [[13, 0.2, 0.3, [0.5, 0.045, 0.05]], [11, 0.15, 0.7, [0.66, 0.19, 0.03]]]) for (let q = 0; q < n; q += 1) petals.leaf({ at: [0, 0, 0], yaw: (q / n) * TAU + up, rise: up, bend: 0.8, long: len, wide: 0.085, segs: 4, cell: 'petal', tint, fold: 0.4, curl: 0.25, foot: 0.75, stir: 0.4 });
  for (let q = 0; q < 6; q += 1) petals.leaf({ at: [0, -0.02, 0], yaw: q * 1.05, rise: -0.1, bend: 0.8, long: 0.14, wide: 0.07, segs: 3, cell: 'calathea', tint: [0.8, 0.7, 1], foot: 1, stir: 0 });
  petals.done().rotation.x = Math.PI / 2;
  const pupil = roundel(0.105, 0.02);
  const core = heap(head);
  core.put(mats.lens, pupil.lens, [0, 0, 0.034]);
  core.put(mats.fins, pupil.frame, [0, 0, 0.022], [0, 0, 0], [0.78, 0.78, 0.6]);
  core.done();

  // Hanging baskets, wire and moss, swinging a little from the vault and the lean-to.
  const swing = [];
  const moss = lit(soft('#B4C478', { rough: 1.0 }));
  moss.color.setRGB(2.6, 2.9, 1.5);                   // over the earth's dark picture
  moss.map = earth.map.clone();
  moss.map.repeat.set(5, 2);
  moss.bumpMap = moss.map;
  moss.bumpScale = 9;
  for (const [x, d, y, top, cell, k] of [[-1.2, 3.12, 2.42, 5.98, 'boston', 1.1], [2.72, 3.0, 2.62, 5.2, 'boston', 1.05], [1.25, 9.6, -2.5, leanY(9.6), 'boston', 1.1], [-0.35, 11.4, -2.72, leanY(11.4), 'boston', 1.05]]) {
    const group = new THREE.Group();
    group.position.set(x, top, -d);
    room.add(group);
    const own = heap(group);
    const at = y - top;
    own.put(moss, turned([[0.0, -0.2], [0.09, -0.18], [0.17, -0.1], [0.21, 0.0], [0.215, 0.02], [0.17, 0.03], [0, 0.02]], 16), [0, at, 0]);
    own.put(iron, new THREE.TorusGeometry(0.22, 0.008, 5, 22).rotateX(Math.PI / 2), [0, at + 0.015, 0]);
    for (let q = 0; q < 3; q += 1) { const t = (q / 3) * TAU; own.put(iron, strap([V(Math.cos(t) * 0.22, at + 0.015, Math.sin(t) * 0.22), V(0, at + 0.75, 0)], V(-Math.sin(t), 0, Math.cos(t)), 0.007, 0.007, 4), [0, 0, 0]); }
    own.put(iron, new THREE.CylinderGeometry(0.005, 0.005, -at - 0.75, 5, 1, true), [0, (at + 0.75) / 2, 0]);
    own.done();
    const plants = growth(group, leafy, { free: true });
    for (let q = 0; q < 11; q += 1) plants.leaf({ at: [Math.sin(q * 2.4) * 0.08, at + 0.03, Math.cos(q * 2.4) * 0.08], yaw: q * 2.4, rise: r(0.3, 1.2), bend: r(1.5, 2.3), long: r(0.42, 0.66), wide: 0.2, segs: 5, cell, tint: hue(k), fold: 0.15, curl: 0.25, foot: 0.5 });
    for (let q = 0; q < 6; q += 1) plants.leaf({ at: [Math.sin(q * 1.05) * 0.16, at + 0.02, Math.cos(q * 1.05) * 0.16], yaw: q * 1.05, rise: 0.2, bend: 1.9, long: r(0.45, 0.8), wide: 0.34, segs: 5, cols: 3, cell: q % 2 ? 'spill' : y > 0 ? 'bougain' : 'blooms', tint: hue(1.1), fold: -0.2, foot: 0.8 });
    plants.done();
    swing.push([group, r(0, 6), r(0.5, 0.8)]);
  }

  ///////////////
  // What people left
  ///////////////
  // Lanterns: a six-sided brass cage with a candle in it.
  const flame = basic('#FFE2A0', { toneMapped: false });
  const pan = lit(soft('#F0E2C0', { rough: 0.6, emissive: '#FF9A40', ei: 0.7 }));
  const lantern = (parent, [x, y, z], drop) => {
    const own = heap(parent);
    const six = (radius, up) => Array.from({ length: 6 }, (_, k) => V(x + Math.cos((k / 6) * TAU) * radius, y + up, z + Math.sin((k / 6) * TAU) * radius));
    own.put(brass, turned([[0.0, 0.33], [0.014, 0.33], [0.03, 0.29], [0.02, 0.26], [0.06, 0.235], [0.12, 0.155], [0.128, 0.145], [0.108, 0.14]], 8), [x, y, z]);
    own.put(brass, turned([[0.0, -0.13], [0.02, -0.118], [0.014, -0.1], [0.07, -0.085], [0.09, -0.06], [0.0, -0.055]], 8), [x, y, z]);
    const [lo, hi] = [six(0.083, -0.065), six(0.105, 0.145)];
    for (let k = 0; k < 6; k += 1) own.put(brass, strap([lo[k], hi[k]], V(-Math.sin((k / 6) * TAU), 0, Math.cos((k / 6) * TAU)), 0.01, 0.01, 4), [0, 0, 0]);
    own.put(pan, new THREE.CylinderGeometry(0.022, 0.024, 0.09, 12), [x, y - 0.012, z]);
    own.put(flame, new THREE.SphereGeometry(0.014, 8, 8).scale(1, 2.3, 1), [x, y + 0.065, z]);
    own.put(brass, new THREE.TorusGeometry(0.03, 0.005, 5, 14), [x, y + 0.355, z]);
    if (drop) own.put(iron, new THREE.CylinderGeometry(0.005, 0.005, drop, 5, 1, true), [x, y + 0.38 + drop / 2, z]);
    own.done();
  };
  // By the door on a bracket, over the bench, and in the mouth of the grotto.
  lantern(room, [1.42, 2.36, -0.72], 0);
  bend([V(1.42, 2.62, -0.51), V(1.42, 2.88, -0.58), V(1.42, 2.88, -0.72), V(1.42, 2.72, -0.72)], 0.016, 0.014, 4, V(1, 0, 0));
  beam([1.42, 2.62, -0.51], [0.07, 0.24, 0.02]);
  lantern(room, [4.5, LOW + 1.72, -12.1], 0.46);
  lantern(room, [-0.9, LOW + 2.62, -1.5], 1.95);

  // The potting bench down the hall's right side: boards on turned legs, a shelf over it, all of it in use.
  const top = LOW + 0.9;
  const plank = (w, h, d, at, turn) => { const g = new THREE.BoxGeometry(w, h, d); const { position, uv } = g.attributes; for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getZ(i) + at[0], position.getX(i) + position.getY(i) + at[1]); put(wood, g, at, turn); };
  for (let k = 0; k < 4; k += 1) plank(0.148, 0.045, 2.3, [4.42 + k * 0.155, top - 0.022, -12.05]);
  plank(0.03, 0.12, 2.16, [4.4, top - 0.1, -12.05]);
  plank(0.03, 0.28, 2.3, [4.97, top + 0.14, -12.05]);
  for (let k = 0; k < 3; k += 1) plank(0.17, 0.03, 2.16, [4.5 + k * 0.18, LOW + 0.24, -12.05]);
  for (const x of [4.43, 4.88]) for (const d of [11.0, 13.1]) put(wood, turned([[0.036, 0], [0.04, 0.14], [0.026, 0.18], [0.045, 0.5], [0.026, 0.62], [0.044, 0.66], [0.044, 0.88]], 6), [x, LOW, -d]);
  plank(0.24, 0.034, 1.9, [4.87, top + 0.62, -12.05]);
  for (const d of [11.3, 12.8]) put(iron, strap(scroll(0, 0, 0, 0.12, Math.PI * 0.5, 1.4, 12), ACROSS, 0.02, 0.014, 4), [4.9, top + 0.47, -d]);
  const pot = (x, y, z, wide, high, skin = clays[Math.floor(r(0, 2.99))], full = true) => {
    const w = wide / 2;
    put(skin, turned([[w * 0.64, 0], [w * 0.88, high * 0.72], [w * 1.06, high * 0.75], [w * 1.08, high * 0.97], [w * 0.98, high], [w * 0.88, high * 0.86]], 12), [x, y, z], [0, r(0, TAU), 0]);
    if (full) put(earth, new THREE.CircleGeometry(w * 0.9, 14).rotateX(-Math.PI / 2), [x, y + high * 0.88, z]);
    return [x, y + high * 0.86, z];
  };
  const more = growth(room, leafy, { free: true });
  const potted = (at, n, long, cell, k = 1) => { for (let q = 0; q < n; q += 1) more.leaf({ at, yaw: q * 2.4, rise: r(0.6, 1.35), bend: r(0.9, 1.9), long: long * r(0.7, 1.1), wide: long * 0.4, segs: 4, cell, tint: hue(k), fold: 0.25, curl: 0.2, foot: 0.5 }); };
  potted(pot(4.86, top + 0.638, -11.35, 0.15, 0.14, glazed), 8, 0.24, 'calathea');
  potted(pot(4.86, top + 0.638, -11.72, 0.13, 0.12), 9, 0.3, 'boston', 1.1);
  potted(pot(4.72, top, -11.12, 0.24, 0.22), 11, 0.5, 'boston', 1.05);
  // Orchids, a stick of celery coming on nicely, and two seed pods kept under glass, and wisely.
  const orchid = (at, turns, tint, face = -Math.PI / 2, size = 1) => {
    for (let q = 0; q < 5; q += 1) more.leaf({ at, yaw: q * 1.6 + 0.4, rise: 0.75, bend: 1.4, long: 0.24, wide: 0.085, segs: 3, cell: 'taro', tint: [0.8, 0.95, 0.8], fold: 0.3 });
    for (const turn of turns) {
      const out = [Math.sin(turn), Math.cos(turn)];
      const curve = more.stalk([at, [at[0] + out[0] * 0.03, at[1] + 0.26 * size, at[2] + out[1] * 0.03], [at[0] + out[0] * 0.12, at[1] + 0.42 * size, at[2] + out[1] * 0.12], [at[0] + out[0] * 0.27, at[1] + 0.36 * size, at[2] + out[1] * 0.27]], 0.005, 0.003, [0.6, 0.6, 0.32], 3, 7);
      for (let q = 0; q < 6; q += 1) {
        const p = curve.getPoint(0.55 + q * 0.09);
        const yaw = face + r(-0.7, 0.9);
        const s = (0.115 - q * 0.007) * size;
        more.leaf({ at: [p.x + Math.sin(yaw) * 0.015, p.y - s * 0.55, p.z + Math.cos(yaw) * 0.015 + (q % 2 ? 0.02 : -0.02)], yaw: yaw + Math.PI, rise: 1.45, bend: 0.25, long: s, wide: s, segs: 2, cols: 2, cell: 'orchid', tint, fold: 0.3, foot: 1, stir: 2 });
      }
    }
  };
  orchid(pot(4.66, top, -12.95, 0.17, 0.16, glazed), [-1.2, 0.3], [1, 1, 1]);
  orchid(pot(4.86, top + 0.638, -12.12, 0.14, 0.13), [-1.4], [1.05, 0.95, 0.62]);
  for (const [x, turns, tint] of [[-2.2, [-1.7, 1.2], [1.02, 1.2, 1.1]], [-1.2, [-2.1], [1.0, 0.42, 0.74]], [0.72, [-1.9, 1.5], [1.0, 0.40, 0.70]], [1.12, [2.0], [1.05, 0.88, 0.40]], [1.78, [-1.8, 1.4], [1.02, 1.2, 1.1]]]) orchid([x, 0.78, -EDGE.front - 0.2], turns, tint, 0, 1.3);
  const stick = pot(4.8, top, -12.6, 0.15, 0.14, clays[1]);
  for (let q = 0; q < 6; q += 1) {
    const t = q * 1.05;
    const end = [stick[0] + Math.sin(t) * 0.055, stick[1] + r(0.2, 0.28), stick[2] + Math.cos(t) * 0.055];
    more.stalk([[stick[0] + Math.sin(t) * 0.014, stick[1], stick[2] + Math.cos(t) * 0.014], [stick[0] + Math.sin(t) * 0.026, stick[1] + 0.1, stick[2] + Math.cos(t) * 0.026], end], 0.013, 0.006, [0.9, 1.1, 0.6], 5, 4);
    for (let k = 0; k < 3; k += 1) more.leaf({ at: end, yaw: t + k * 2.1, rise: r(0.4, 1.2), bend: 0.9, long: 0.085, wide: 0.085, segs: 2, cell: 'ivyleaf', tint: [1.7, 1.7, 1.2], foot: 0.9 });
  }
  more.done('potted');
  const pods = [4.62, top, -11.62];
  put(wood, new THREE.CylinderGeometry(0.125, 0.13, 0.022, 24), [pods[0], pods[1] + 0.011, pods[2]]);
  put(jar, turned([[0.108, 0], [0.108, 0.15], [0.096, 0.2], [0.055, 0.238], [0.012, 0.25], [0.022, 0.272], [0, 0.29]], 18), [pods[0], pods[1] + 0.022, pods[2]]);
  const husk = lit(soft('#5C6A34', { rough: 0.7 }));
  for (const s of [-1, 1]) {
    const at = [pods[0] + s * 0.012, pods[1] + 0.068, pods[2] + s * 0.046];
    put(husk, new THREE.SphereGeometry(0.036, 8, 6).scale(1, 1.25, 1), at, [0.3 * s, s, 0.2]);
    for (let q = 0; q < 14; q += 1) {
      const y = 1 - (2 * (q + 0.5)) / 14;
      const t = q * 2.4;
      const w = Math.sqrt(1 - y * y);
      put(husk, new THREE.ConeGeometry(0.007, 0.022, 4, 1, true), [at[0] + Math.cos(t) * w * 0.038, at[1] + y * 0.046, at[2] + Math.sin(t) * w * 0.038], [Math.sin(t) * w * 1.5, 0, -Math.cos(t) * w * 1.5 + (y < 0 ? Math.PI : 0)]);
    }
  }
  // The watering can: a copper body, its long spout and rose, its two handles.
  const can = [4.6, top, -12.24];
  const tubed = (points, radius, segs, material, at, turn) => put(material, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segs, radius, 6), at, turn);
  put(copper, turned([[0, 0.004], [0.088, 0], [0.092, 0.01], [0.09, 0.022], [0.084, 0.15], [0.09, 0.158], [0.05, 0.188], [0.05, 0.205]], 18), can);
  tubed([V(-0.07, 0.04, 0), V(-0.16, 0.09, 0), V(-0.25, 0.22, 0)], 0.013, 10, copper, can, [0, -1.1, 0]);
  put(copper, turned([[0.012, 0], [0.036, 0.04], [0.03, 0.048], [0, 0.052]], 16), [can[0] - 0.25 * Math.cos(-1.1), can[1] + 0.215, can[2] + 0.25 * Math.sin(-1.1)], [0, -1.1, 0.75]);
  tubed([V(0.08, 0.03, 0), V(0.16, 0.08, 0), V(0.13, 0.24, 0), V(0, 0.28, 0), V(-0.04, 0.19, 0)], 0.009, 11, copper, can, [0, -1.1, 0]);
  // A jar of jelly babies, for whoever is working.
  const sweets = [4.56, top, -11.36];
  put(jar, turned([[0, 0.002], [0.055, 0], [0.06, 0.01], [0.06, 0.12], [0.045, 0.145], [0.045, 0.16]], 20), sweets);
  put(brass, turned([[0.048, 0], [0.05, 0.004], [0.05, 0.022], [0.044, 0.028], [0, 0.03]], 20), [sweets[0], top + 0.155, sweets[2]]);
  const sugars = ['#D8323C', '#E8A020', '#4C9A3C', '#D86AA0', '#5A3A8C'].map((ink) => lit(soft(ink, { rough: 0.5, emissive: ink, ei: 0.06 })));
  for (let k = 0; k < 18; k += 1) { const t = k * 2.4; put(sugars[k % 5], new THREE.SphereGeometry(0.016, 4, 3), [sweets[0] + Math.cos(t) * 0.036 * ((k % 3) / 2 + 0.2), top + 0.02 + Math.floor(k / 4) * 0.021, sweets[2] + Math.sin(t) * 0.036 * ((k % 3) / 2 + 0.2)], [k, k * 2, 0], [0.8, 1.35, 0.7]); }
  // Spare pots, stacked and leaning; more under the bench, one broken; a sack of leaf mould; a trowel and twine.
  for (let k = 0; k < 4; k += 1) pot(4.5 + k * 0.004, top + k * 0.03, -12.5, 0.12, 0.11, clays[k % 3], false);
  for (const [x, d, w, h] of [[4.55, 11.3, 0.26, 0.25], [4.6, 11.8, 0.18, 0.17]]) pot(x, LOW + 0.256, -d, w, h, undefined, false);
  pot(4.55, LOW + 0.256, -12.95, 0.2, 0.18, clays[2], false);
  put(clays[1], turned([[0.075, 0], [0.1, 0.13], [0.115, 0.135], [0.115, 0.17], [0.1, 0.168]], 20), [4.66, LOW + 0.36, -12.35], [1.5, 0.4, 0]);
  const sacking = lit(soft('#9A8258', { rough: 0.98 }));
  sacking.bumpMap = earth.map;
  sacking.bumpScale = 3;
  const sack = boulder(71, 1, [0.42, 0.52, 0.36]);
  put(sacking, sack, [4.62, LOW + 0.14, -10.62], [0, 0.4, 0.06]);
  put(copper, new THREE.SphereGeometry(0.05, 14, 8, 0, TAU, 0, Math.PI / 2).scale(0.75, 0.3, 1.5), [4.52, top + 0.004, -11.86], [0, 0.4, 0]);
  put(wood, new THREE.CylinderGeometry(0.012, 0.015, 0.12, 10).rotateX(Math.PI / 2), [4.57, top + 0.018, -11.74], [0.1, 0.4, 0]);
  put(sacking, new THREE.SphereGeometry(0.038, 12, 8), [4.7, top + 0.036, -11.92]);
  // A very long scarf, left over the bench's end.
  const knit = lit(soft('#FFFFFF', { rough: 0.97, side: both }));
  knit.map = canvasTex(32, 256, (pen, w, h) => {
    const inks = ['#7A2E22', '#B88A3A', '#5E6A3A', '#A8653A', '#4A3A4E', '#C8B07A', '#8C4A2C'];
    let y = 0;
    for (let k = 0; y < h; k += 1) { const band = 8 + ((k * 37) % 23); pen.fillStyle = inks[(k * 3) % 7]; pen.fillRect(0, y, w, band); y += band; }
    for (let q = 0; q < h; q += 3) { pen.fillStyle = q % 2 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.10)'; pen.fillRect(0, q, w, 1); }
  });
  knit.bumpMap = knit.map;
  knit.bumpScale = 2;
  const hung = strap([V(4.32, LOW + 0.3, -13.0), V(4.33, LOW + 0.6, -13.02), V(4.33, top - 0.02, -13.0), V(4.36, top + 0.02, -12.99), V(4.5, top + 0.025, -13.04), V(4.6, top + 0.03, -13.1), V(4.66, top + 0.02, -13.18), V(4.67, top - 0.15, -13.22), V(4.66, LOW + 0.42, -13.24)], V(0, 0, 1), 0.2, 0.014, 4);
  for (let i = 0; i < hung.attributes.uv.count; i += 1) hung.attributes.uv.setXY(i, hung.attributes.uv.getY(i), hung.attributes.uv.getX(i) / 1.7);
  put(knit, hung);

  // The seat at the hall's end: iron ends cast in curls, slats gone silver.
  for (let k = 0; k < 5; k += 1) { const g = new THREE.BoxGeometry(1.62, 0.028, 0.072); const { position, uv } = g.attributes; for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i), position.getZ(i) + position.getY(i) + k * 0.23); put(wood, g, [0.5, LOW + 0.45 - 0.004 * (k - 2) ** 2, -14.06 - k * 0.083]); }
  for (let k = 0; k < 4; k += 1) { const g = new THREE.BoxGeometry(1.62, 0.072, 0.026); const { position, uv } = g.attributes; for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i), position.getY(i) + position.getZ(i) + k * 0.31 + 0.1); put(wood, g, [0.5, LOW + 0.58 + k * 0.095, -14.41 - k * 0.012], [-0.14, 0, 0]); }
  for (const x of [-0.3, 1.3]) {
    bend([V(x, LOW, -14.05), V(x, LOW + 0.22, -14.1), V(x, LOW + 0.43, -14.07), V(x, LOW + 0.6, -14.04), V(x, LOW + 0.67, -14.1), V(x, LOW + 0.66, -14.32), V(x, LOW + 0.7, -14.42)], 0.045, 0.03, 4, V(1, 0, 0));
    bend([V(x, LOW, -14.44), V(x, LOW + 0.24, -14.38), V(x, LOW + 0.44, -14.4), V(x, LOW + 0.95, -14.46)], 0.045, 0.03, 4, V(1, 0, 0));
    beam([x, LOW + 0.42, -14.23], [0.045, 0.03, 0.36]);
    put(iron, new THREE.TorusGeometry(0.085, 0.013, 3, 14).rotateY(Math.PI / 2), [x, LOW + 0.55, -14.2]);
  }

  // The ship shows through at the door: her roundels in the brick, her light on it.
  for (const [x, y, d] of [[-1.42, 1.62, 0.3], [-2.35, 1.2, 0.24], [2.2, 1.75, 0.3], [0, 3.5, 0.42], [-1.3, 3.55, 0.3], [1.25, 3.2, 0.3], [-0.55, 4.6, 0.3], [0.75, 4.55, 0.26], [2.1, 2.95, 0.24]]) {
    const { frame, lens } = roundel(d);
    put(mats.fins, frame, [x, y, -FRONT - 0.002], [0, Math.PI, 0]);
    put(mats.lens, lens, [x, y, -FRONT - 0.002], [0, Math.PI, 0]);
  }
  // The door's surround, cut stone.
  for (const s of [-1, 1]) {
    beam([s * (c.w / 2 + 0.08), c.t / 2, -FRONT + 0.015], [0.16, c.t, 0.05], stone);
    beam([s * (c.w / 2 + 0.02), c.t / 2, -FRONT + 0.01], [0.035, c.t, 0.06], stone);
  }
  beam([0, c.t + 0.09, -FRONT - 0.03], [c.w + 0.36, 0.18, 0.07], stone);
  put(stone, coping(c.w + 0.5, 0.2, 0.06), [0, c.t + 0.18, -FRONT - 0.02], [0, Math.PI / 2, 0]);

  pile.done();

  ///////////////
  // What moves
  ///////////////
  // Butterflies about the flowers.
  const flies = plain ? [] : [[[0.4, 1.35, -3.0], [1.25, 0.5, 0.2]], [[-1.5, 2.2, -2.9], [0.36, 0.62, 1.3]], [[-3.35, -3.5, -9.4], [1.3, 0.95, 0.5]], [[0.7, -3.9, -10.4], [0.4, 0.8, 1.3]]].map(([home, tint], k) => {
    const group = new THREE.Group();
    group.position.set(...home);
    group.scale.setScalar(1.35);
    room.add(group);
    const wings = [-1, 1].map((s) => {
      const wing = growth(group, leafy, { free: true });
      wing.leaf({ at: [0, 0, 0.004], yaw: s * 1.15, rise: 0, bend: 0, long: 0.042, wide: 0.034, segs: 2, cell: 'petal', tint, foot: 0.4, stir: 0 });
      wing.leaf({ at: [0, 0, -0.004], yaw: s * 2.1, rise: 0, bend: 0, long: 0.032, wide: 0.03, segs: 2, cell: 'petal', tint: tint.map((v) => v * 0.8), foot: 0.4, stir: 0 });
      const mesh = wing.done();
      mesh.userData.still = mesh.userData.thin = true;
      return mesh;
    });
    return { group, wings, home, k };
  });
  // Spray thrown up where the falls strike, and motes in the sun.
  const drops = plain ? 90 : 320;
  const dots = new THREE.BufferGeometry();
  const seeds = new Float32Array(drops * 3);
  for (let k = 0; k < drops * 3; k += 1) seeds[k] = r();
  dots.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
  dots.boundingSphere = new THREE.Sphere(V(0, -1, -6), 14);
  const shelf = rockAt(0.22, -1.05);
  const spray = new THREE.Points(dots, new THREE.ShaderMaterial({
    uniforms: { ...day.shared, toRoom: { value: ctx.toRoom }, one: { value: V(shelf[0] + 0.05, -0.94, shelf[2] + 0.2) }, two: { value: V(-2.48, LOW + 0.2, -3.66) } },
    defines: day.defines,
    vertexShader: `uniform float breeze; uniform vec3 one; uniform vec3 two; varying vec3 vAt; varying float vLit;
      void main() {
        vec3 s = position;
        float mote = step(0.62, s.z);
        float life = 0.45 + 0.5 * s.x;
        float t = fract(breeze / life * 0.6 + s.y * 7.0) * life;
        float a = s.x * 40.0;
        vec3 p = (s.y > 0.45 ? two : one) + vec3(cos(a) * (0.12 + 0.5 * s.y), 0.0, sin(a) * 0.16) + vec3(cos(a) * 0.55 * t, (1.7 * s.x + 0.7) * t - 4.4 * t * t, (0.25 + 0.6 * s.z) * t);
        vec3 m = vec3(mix(-3.6, 4.0, s.x), mix(-4.4, 4.4, fract(s.y * 3.7)), -mix(0.8, 13.6, fract(s.z * 9.1)));
        m += vec3(sin(breeze * 0.13 + a), sin(breeze * 0.17 + a * 1.7), cos(breeze * 0.11 + a * 2.1)) * 0.5;
        if (m.y > -0.9) m.z = -mix(1.0, 5.2, fract(s.z * 9.1));
        p = mix(p, m, mote);
        vAt = p;
        vLit = mix(1.0 - t / life, 0.55, mote);
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * v;
        gl_PointSize = clamp(mix(13.0, 7.0, mote) / -v.z, 1.0, 9.0);
      }`,
    fragmentShader: 'varying vec3 vAt; varying float vLit;\n' + AIR + `
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        vec3 c = skyTint * airAt(vAt).r * 0.5 + sunTint * sunAt(vAt, vec3(0.0)) * 0.55;
        gl_FragColor = vec4(c, (1.0 - d) * 0.6 * vLit);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
  }));
  spray.raycast = () => {};
  room.add(spray);

  room.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material === day.glass || o.material.isShaderMaterial) o.userData.clear = true;
    if (o.material === iron || o.material === brass) o.userData.thin = true;
  });
  const first = settle(room, day);
  room.traverse((o) => { if (o.isMesh) o.onBeforeRender = first; });

  const spot = V(0, 0, 0);
  const own = light.lamps.map((lamp) => lamp.clone());
  return {
    idle(t, { feet } = {}) {
      day.shared.breeze.value = t;
      const breath = 0.74 + 0.26 * Math.sin(t * 0.9) + 0.05 * Math.sin(t * 2.3);
      day.shared.pulse.value = breath;
      bells.emissiveIntensity = 1.9 * breath;
      caps.emissiveIntensity = 1.5 * (0.7 + 0.3 * Math.sin(t * 0.7 + 1));
      for (const k of [2, 3, 4]) light.lamps[k].copy(own[k]).multiplyScalar(breath);
      for (const k of [0, 1, 5]) light.lamps[k].copy(own[k]).multiplyScalar(1 + 0.05 * Math.sin(t * 7.3 + k) + 0.04 * Math.sin(t * 11.9 + k * 3));
      for (const [group, k, rate] of swing) group.rotation.set(Math.sin(t * rate + k) * 0.010, 0, Math.sin(t * rate * 0.83 + k * 2) * 0.013);
      for (const { group, wings, home, k } of flies) {
        const a = t * (0.32 + k * 0.05) + k * 2;
        group.position.set(home[0] + Math.sin(a) * 0.3, home[1] + Math.sin(a * 2.3) * 0.16, home[2] + Math.cos(a * 0.8) * 0.3);
        group.rotation.set(-0.3, a + Math.PI / 2, 0);
        const beat = Math.sin(t * 17 + k) * 0.9 * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.6 + k)));
        wings[0].rotation.z = -beat - 0.3;
        wings[1].rotation.z = beat + 0.3;
      }
      if (feet) {
        spot.set(feet.x, feet.y + 1.55, feet.z).applyMatrix4(ctx.toRoom).sub(head.position);
        const yaw = Math.atan2(spot.x, spot.z);
        const pitch = -Math.atan2(spot.y, Math.hypot(spot.x, spot.z));
        const turn = ((((yaw - head.rotation.y + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
        head.rotation.order = 'YXZ';
        head.rotation.y += turn * 0.03;
        head.rotation.x += (pitch - head.rotation.x) * 0.03;
        head.rotation.z = Math.sin(t * 0.7) * 0.06;
      }
    },
  };
}
