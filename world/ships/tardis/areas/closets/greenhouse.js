// The greenhouse, behind its sonic door (kit.js has the room's coordinates): a small Victorian
// conservatory late on a warm afternoon. White iron ribs carry a glazed vault over a mossed brick
// path; raised beds and staging crowd it with plants, some from nowhere on Earth; and water drips
// into a lily basin under the great ring of the gable, whose ironwork is written in circles.
// The garden outside is one long picture bent round the house, seen through every pane, and the
// sun comes in through the same panes: each lit thing works out for itself whether a bar, a sill
// or a leaf stands between it and the sun, so the light lies across the room in windows.
import { THREE, FRONT, FLOOR_UP, std, basic, canvasTex, heap, lighting, panel, shadows, shell, tiling } from './kit.js';
import { metal, bone } from '../../worn.js';
import { coral, roundel } from '../../kit.js';

const TAU = Math.PI * 2;
const SPRING = 2.2;                                   // where the vault springs from the walls
const SILL = 0.56;                                    // the top of the dwarf walls under the glass
const EDGE = 1.13;                                    // how near the middle a leaf may hang beside the path
const SUN = new THREE.Vector3(0.36, 0.58, -0.73).normalize();   // toward the sun: low, beyond the back wall, to the right
const ROUND = { r: 9, low: -1.6, high: 8, span: 4.7 }; // the garden's picture: its wall's radius, foot and top, and how much of the way round it goes

// Numbers from 0 to 1, always the same from the same start.
const dice = (seed) => {
  let s = seed * 7919 + 17;
  return (lo = 0, hi = 1) => {
    s = (s * 16807 + 11) % 2147483647;
    return lo + (hi - lo) * (s / 2147483647);
  };
};
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (a, b, v) => { const p = clamp((v - a) / (b - a)); return p * p * (3 - 2 * p); };

///////////////
// Pictures
///////////////

// A small round of leaves seen from far off, darker beneath: trees and shrubs are stamped from these.
function clump(dark, mid, lit, seed, flowers = null) {
  const r = dice(seed);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const pen = canvas.getContext('2d');
  for (let k = 0; k < 420; k += 1) {
    const a = r(0, TAU);
    const d = Math.sqrt(r()) * 54 * (0.86 + 0.14 * Math.sin(a * 5 + seed));
    const x = 64 + Math.cos(a) * d;
    const y = 64 + Math.sin(a) * d * 0.86;
    const high = (64 - y) / 54 + 0.35 * Math.sin(x * 0.12 + seed) + r(-0.6, 0.6);
    pen.fillStyle = flowers && r() < 0.16 ? flowers : high > 0.55 ? lit : high > -0.25 ? mid : dark;
    pen.beginPath();
    pen.ellipse(x, y, r(1.6, 4.4), r(1.1, 2.3), r(0, 3), 0, TAU);
    pen.fill();
  }
  return canvas;
}

// The garden all round the house, painted flat: its middle is straight out from the back wall.
function gardenPicture() {
  return canvasTex(2048, 640, (pen, w, h) => {
    const r = dice(5);
    const X = (a) => w * (0.5 + a / ROUND.span);
    const Y = (y) => h * (1 - (y - ROUND.low) / (ROUND.high - ROUND.low));
    const sky = pen.createLinearGradient(0, 0, 0, Y(1.5));
    for (const [at, ink] of [[0, '#7FA6C4'], [0.3, '#9DBAC4'], [0.55, '#D2C8A4'], [0.8, '#EDBE78'], [1, '#F2B066']]) sky.addColorStop(at, ink);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    const sun = [X(0.3), Y(4.0)];
    const blaze = (radius, stops) => {
      const g = pen.createRadialGradient(sun[0], sun[1], 0, sun[0], sun[1], radius);
      for (const [at, ink] of stops) g.addColorStop(at, ink);
      pen.fillStyle = g;
      pen.fillRect(sun[0] - radius, sun[1] - radius, radius * 2, radius * 2);
    };
    blaze(430, [[0, 'rgba(255,226,150,0.95)'], [0.25, 'rgba(255,200,110,0.5)'], [1, 'rgba(255,184,100,0)']]);
    // Two moons, pale in the day.
    for (const [a, y, s, ink] of [[-0.62, 6.1, 15, 'rgba(255,250,236,0.5)'], [-0.5, 6.9, 6, 'rgba(255,238,214,0.55)']]) {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.ellipse(X(a), Y(y), s * 0.8, s, 0, 0.5, 0.5 + Math.PI * 1.25);
      pen.fill();
    }
    // Long clouds, gold on the sun's side.
    for (let k = 0; k < 90; k += 1) {
      const band = Math.floor(k / 9);
      const x = X(-2.2 + band * 0.47 + r(-0.2, 0.2));
      const y = Y(4.4 + (band * 1.7) % 3 + r(-0.16, 0.16));
      const s = r(26, 90);
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, s);
      const near = 1 - clamp(Math.abs(x - sun[0]) / 700);
      g.addColorStop(0, near > 0.4 ? 'rgba(255,240,196,0.5)' : 'rgba(255,226,200,0.42)');
      g.addColorStop(1, 'rgba(255,230,200,0)');
      pen.save();
      pen.translate(x, y);
      pen.scale(1.5, 0.2);
      pen.fillStyle = g;
      pen.fillRect(-s, -s, s * 2, s * 2);
      pen.restore();
    }
    // Hills, each nearer one darker out of the haze.
    for (const [ink, base, high, k] of [['#D9C692', 2.75, 0.5, 1.1], ['#BDB682', 2.35, 0.42, 2.3], ['#98A068', 1.95, 0.3, 4.1]]) {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) pen.lineTo(x, Y(base + high * (Math.sin(x * 0.0041 * k + k) * 0.6 + Math.sin(x * 0.011 * k) * 0.4)));
      pen.lineTo(w, h);
      pen.fill();
    }
    const far = [clump('#7C8650', '#939A5C', '#C2B66E', 11), clump('#6E7C48', '#8A9556', '#B9B268', 12)];
    const near = [clump('#26401C', '#476628', '#A3A845', 13), clump('#2C4A22', '#55752E', '#C0B650', 14), clump('#1E3A20', '#3A5C2C', '#869A44', 15)];
    const bloom = [clump('#28441E', '#4C6C2C', '#9AA848', 16, '#F0A0A8'), clump('#2A4820', '#507030', '#A4AE50', 17, '#FFF0DC'), clump('#263F1E', '#46662A', '#94A246', 18, '#C890DC')];
    const stamp = (set, a, y, s) => {
      const size = 48 * s;
      pen.drawImage(set[Math.floor(r(0, set.length - 0.001))], X(a) - size * 0.75, Y(y) - size, size * 1.5, size * 2);
    };
    // The far wood along the lawn's end.
    for (let a = -2.4; a < 2.4; a += 0.035) stamp(far, a, 1.95 + r(-0.12, 0.3) + 0.2 * Math.sin(a * 9), r(0.55, 0.95));
    // The lawn, bright where the sun runs over it, mown in stripes toward the house.
    const lawn = pen.createLinearGradient(0, Y(1.55), 0, h);
    for (const [at, ink] of [[0, '#D8C868'], [0.18, '#AFB04C'], [0.55, '#6E8634'], [1, '#3E5A22']]) lawn.addColorStop(at, ink);
    pen.fillStyle = lawn;
    pen.fillRect(0, Y(1.55), w, h);
    for (let k = -30; k <= 30; k += 1) {
      pen.fillStyle = k % 2 ? 'rgba(255,240,130,0.08)' : 'rgba(20,50,10,0.10)';
      pen.beginPath();
      pen.moveTo(X(0) + k * 10, Y(1.55));
      pen.lineTo(X(0) + (k + 1) * 10, Y(1.55));
      pen.lineTo(X(0) + (k + 1) * 110, h);
      pen.lineTo(X(0) + k * 110, h);
      pen.fill();
    }
    // The gravel walk to a little domed temple at the end of the lawn.
    const walk = (y) => 0.012 + 0.15 * clamp((1.56 - y) / 3.1) ** 1.15;
    for (let y = Y(1.56); y < h; y += 2) {
      const at = ROUND.high - (y / h) * (ROUND.high - ROUND.low);
      const wide = (walk(at) * w) / ROUND.span;
      const near = clamp((1.56 - at) / 3);
      pen.fillStyle = 'rgb(' + Math.round(222 - near * 40) + ',' + Math.round(192 - near * 44) + ',' + Math.round(138 - near * 34) + ')';
      pen.fillRect(X(0) - wide, y, wide * 2, 2);
      for (let q = 0; q < 5 + near * 14; q += 1) {
        pen.fillStyle = q % 2 ? 'rgba(90,64,40,0.35)' : 'rgba(255,236,196,0.4)';
        pen.fillRect(X(0) + r(-1, 1) * wide, y + r(0, 2), 1 + near * 3, 1 + near * 1.5);
      }
      for (const s of [-1, 1]) for (let q = 0; q < 3; q += 1) {
        const tall = 3 + near * 26;
        pen.fillStyle = ['#5E7A34', '#8C78B8', '#7A64A8', '#3E5C28', '#A892CC'][Math.floor(r(0, 4.99))];
        pen.fillRect(X(0) + s * (wide + r(-0.1, 1) * (3 + near * 26)), y - r(0.2, 1) * tall, 1 + near * 2, 2 + near * 6);
      }
    }
    const tx = X(0);
    pen.fillStyle = '#C9B48C';
    pen.fillRect(tx - 25, Y(1.68), 50, 9);
    for (let k = -2; k <= 2; k += 1) {
      const g = pen.createLinearGradient(tx + k * 9 - 3, 0, tx + k * 9 + 3, 0);
      g.addColorStop(0, '#A89270');
      g.addColorStop(1, '#FFF0CC');
      pen.fillStyle = g;
      pen.fillRect(tx + k * 9 - 2.5, Y(2.42), 5, Y(1.68) - Y(2.42));
    }
    pen.fillStyle = '#EBD8AE';
    pen.fillRect(tx - 25, Y(2.52), 50, 8);
    pen.beginPath();
    pen.ellipse(tx, Y(2.5), 20, 26, 0, Math.PI, TAU);
    pen.fill();
    pen.fillRect(tx - 1.5, Y(3.12), 3, 18);
    // Cypresses either side of the walk, each with its shadow down the lawn toward the house.
    for (const s of [-1, 1]) for (let k = 0; k < 5; k += 1) {
      const a = s * (0.075 + k * k * 0.017 + k * 0.03);
      const foot = 1.5 - k * 0.12 - k * k * 0.03;
      const tall = 1.0 + k * 0.42;
      const wide = 7 + k * 4.6;
      const x = X(a);
      pen.fillStyle = 'rgba(28,48,16,0.16)';
      pen.beginPath();
      pen.moveTo(x - wide * 0.6, Y(foot));
      pen.lineTo(x + wide * 0.6, Y(foot));
      pen.lineTo(x + (x - sun[0]) * 0.5 + wide * 1.6, Y(foot - 0.7 - k * 0.3));
      pen.lineTo(x + (x - sun[0]) * 0.5 - wide * 1.6, Y(foot - 0.7 - k * 0.3));
      pen.fill();
      for (let q = 0; q < 120 + k * 150; q += 1) {
        const u = Math.sqrt(r());
        const half = wide * Math.sin(Math.PI * Math.min(1, 0.12 + (1 - u) * 0.88)) ** 0.7;
        const dx = r(-1, 1) * half;
        pen.fillStyle = dx * (sun[0] - x) > half * Math.abs(sun[0] - x) * 0.25 ? (r() < 0.6 ? '#A5A044' : '#6E8034') : (r() < 0.5 ? '#2C4622' : '#3F5C2A');
        pen.beginPath();
        pen.ellipse(x + dx, Y(foot + tall * u), 1.2 + k * 0.22, 2.4 + k * 0.4, 0, 0, TAU);
        pen.fill();
      }
    }
    // A blue box someone has left under the trees.
    const bx = X(-0.262);
    pen.fillStyle = '#22406E';
    pen.fillRect(bx - 11, Y(2.15), 22, Y(1.18) - Y(2.15));
    pen.fillStyle = '#17305A';
    pen.fillRect(bx - 13, Y(2.2), 26, 5);
    pen.fillRect(bx - 0.6, Y(2.1), 1.2, Y(1.2) - Y(2.1));
    pen.fillStyle = '#F4E6B4';
    for (const k of [-1, 1]) pen.fillRect(bx + k * 5.5 - 3.4, Y(2.06), 6.8, 8);
    pen.fillRect(bx - 1.5, Y(2.3), 3, 6);
    // The great trees, trunk and crown, that stand round the house.
    const tree = (a, foot, tall, wide) => {
      pen.fillStyle = '#4A3A22';
      pen.beginPath();
      pen.moveTo(X(a) - 13, Y(foot));
      pen.quadraticCurveTo(X(a) - 6, Y(foot + tall * 0.3), X(a) - 9, Y(foot + tall * 0.65));
      pen.lineTo(X(a) + 9, Y(foot + tall * 0.65));
      pen.quadraticCurveTo(X(a) + 6, Y(foot + tall * 0.3), X(a) + 13, Y(foot));
      pen.fill();
      for (let k = 0; k < 60; k += 1) {
        const q = r(0, TAU);
        const d = Math.sqrt(r());
        stamp(near, a + Math.cos(q) * d * wide, foot + tall * (0.72 + 0.34 * Math.sin(q) * d), r(0.7, 1.25));
      }
    };
    for (const [a, foot, tall, wide] of [[-0.62, 1.05, 4.2, 0.24], [0.74, 1.0, 5.0, 0.27], [-1.15, 0.8, 5.6, 0.32], [1.3, 0.8, 5.2, 0.32], [-1.75, 0.8, 5.2, 0.34], [1.9, 0.8, 5.6, 0.34], [2.25, 0.8, 5, 0.2], [-2.25, 0.8, 5, 0.2]]) tree(a, foot, tall, wide);
    // Borders in flower under them, and the shrubs against the house.
    for (let a = -2.35; a < 2.35; a += 0.03) if (Math.abs(a) > 0.24) stamp(r() < 0.55 ? bloom : near, a, 0.75 + r(-0.25, 0.3) - 0.35 / (1 + Math.abs(a) * 3), r(0.6, 1.0));
    for (let a = -2.35; a < 2.35; a += 0.024) if (Math.abs(a) > 0.19) stamp(r() < 0.5 ? bloom : near, a, -0.55 + r(-0.5, 0.5), r(0.9, 1.4));
    for (let a = -2.35; a < 2.35; a += 0.022) if (Math.abs(a) > 0.2) stamp(r() < 0.35 ? bloom : near, a, -1.3 + r(-0.25, 0.25), r(0.8, 1.2));
    // Haze lit by the sun, over it all.
    pen.globalCompositeOperation = 'screen';
    blaze(360, [[0, '#FFFFFF'], [0.075, '#FFFBE8'], [0.11, 'rgba(255,226,150,0.7)'], [0.4, 'rgba(255,180,80,0.2)'], [1, 'rgba(255,170,80,0)']]);
    pen.globalCompositeOperation = 'source-over';
  });
}

// The sky overhead with the ends of boughs across it.
function skyPicture() {
  return canvasTex(512, 512, (pen, w, h) => {
    const r = dice(8);
    pen.fillStyle = '#86A9C2';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 110; k += 1) {
      const x = r(0, w);
      const y = ((k % 7) / 7) * h + r(-26, 26);
      const s = r(20, 70);
      const g = pen.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, k % 3 ? 'rgba(255,238,212,0.34)' : 'rgba(255,214,160,0.3)');
      g.addColorStop(1, 'rgba(255,232,205,0)');
      pen.fillStyle = g;
      pen.fillRect(x - s, y - s, s * 2, s * 2);
    }
    const leaves = [clump('#2C4420', '#47622A', '#8C9A44', 21), clump('#34502A', '#5A7632', '#AAA850', 22)];
    for (const [x0, y0, a0, long] of [[0, 90, 0.35, 190], [0, 360, -0.2, 150], [w, 200, 2.9, 170], [w, 430, 3.4, 140], [150, 0, 1.3, 110]]) {
      let [x, y, a] = [x0, y0, a0];
      pen.strokeStyle = '#4A3C26';
      for (let k = 0; k < 12; k += 1) {
        const nx = x + (Math.cos(a) * long) / 12;
        const ny = y + (Math.sin(a) * long) / 12;
        pen.lineWidth = 7 - k * 0.5;
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(nx, ny);
        pen.stroke();
        for (let q = 0; q < 3; q += 1) {
          const s = r(22, 48);
          pen.drawImage(leaves[q % 2], nx + r(-24, 24) - s / 2, ny + r(-24, 24) - s / 2, s, s);
        }
        a += r(-0.2, 0.2);
        [x, y] = [nx, ny];
      }
    }
  });
}

// What the leaves outside and in take out of the sunlight: white where it comes through.
function dapplePicture() {
  return canvasTex(256, 256, (pen, w, h) => {
    const r = dice(31);
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 74; k += 1) {
      const x = r(0, w);
      const y = r(0, h);
      const s = r(9, 26);
      const a = r(0, 3);
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        pen.fillStyle = 'rgba(0,0,0,0.34)';
        pen.beginPath();
        pen.ellipse(x + dx, y + dy, s, s * 0.32, a, 0, TAU);
        pen.fill();
      }
    }
  });
}

// Every leaf in the room, on one picture: each in its own cell, its stalk at the cell's foot and its
// tip at the top, clear outside its edge. Cells are [x, y, w, h] in pixels.
const LEAVES = [2048, 1280];
const CELL = {
  banana: [0, 0, 256, 1024], torn: [256, 0, 256, 1024], palm: [512, 0, 512, 1024],
  fern: [1024, 0, 256, 576], boston: [1280, 0, 256, 576], fibre: [1024, 576, 512, 64],
  ivy: [1024, 640, 128, 384], wisteria: [1152, 640, 128, 384], sword: [1280, 640, 128, 384], petal: [1408, 640, 128, 192], alien: [1408, 832, 128, 192],
  monstera: [1536, 0, 512, 512], ivyleaf: [1536, 512, 256, 256], orchid: [1792, 512, 256, 256],
  thicket: [0, 1024, 512, 256], blooms: [512, 1024, 512, 256], spill: [1024, 1024, 512, 256], maiden: [1536, 1024, 512, 256], calathea: [1536, 768, 256, 256], caladium: [1792, 768, 256, 256],
};

function leafPicture() {
  return canvasTex(...LEAVES, (pen) => {
    const cell = (id, seed, draw) => {
      const [x, y, w, h] = CELL[id];
      pen.save();
      pen.beginPath();
      pen.rect(x + 1, y + 1, w - 2, h - 2);
      pen.clip();
      pen.translate(x, y);
      pen.lineCap = 'round';
      draw(w, h, dice(seed));
      pen.restore();
    };
    // The outline of a leaf whose half width at s (0 the foot, 1 the tip) is half(s).
    const outline = (w, h, half, steps = 40) => {
      pen.beginPath();
      for (let k = 0; k <= steps; k += 1) pen.lineTo(w / 2 + half(k / steps) * w, h * (1 - k / steps));
      for (let k = steps; k >= 0; k -= 1) pen.lineTo(w / 2 - half(k / steps) * w, h * (1 - k / steps));
      pen.closePath();
    };
    const line = (points, width, ink) => {
      pen.strokeStyle = ink;
      pen.lineWidth = width;
      pen.beginPath();
      points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.stroke();
    };
    const across = (w, stops) => {
      const g = pen.createLinearGradient(0, 0, w, 0);
      for (const [at, ink] of stops) g.addColorStop(at, ink);
      return g;
    };

    // Banana: a long paddle, ribbed out from a thick pale midrib, brown at its edge and torn along its ribs.
    for (const [id, seed, tears] of [['banana', 1, 7], ['torn', 2, 19]]) cell(id, seed, (w, h, r) => {
      const half = (s) => (s < 0.1 ? 0.028 : 0.028 + 0.44 * Math.sin(Math.PI * clamp((s - 0.1) / 0.9) ** 0.72) ** 0.55 * (s > 0.99 ? 0 : 1));
      outline(w, h, half, 70);
      pen.fillStyle = across(w, [[0, '#5C7E2E'], [0.25, '#4F7A2C'], [0.49, '#7C9C40'], [0.51, '#5E8432'], [0.75, '#45702A'], [1, '#64842F']]);
      pen.fill();
      pen.save();
      pen.clip();
      for (let k = 0; k < 150; k += 1) {
        const y = h * (0.92 - k * 0.0062);
        for (const s of [-1, 1]) line([[w / 2, y], [w / 2 + s * w * 0.25, y - 26], [w / 2 + s * w * 0.5, y - 62]], r(0.8, 2.6), k % 3 ? 'rgba(40,70,20,' + r(0.12, 0.3).toFixed(2) + ')' : 'rgba(190,210,110,' + r(0.15, 0.34).toFixed(2) + ')');
      }
      for (let k = 0; k < 30; k += 1) {
        const s = r() < 0.5 ? -1 : 1;
        const u = r(0.16, 0.97);
        const g = pen.createRadialGradient(0, 0, 0, 0, 0, 22);
        g.addColorStop(0, r() < 0.6 ? 'rgba(150,120,40,0.55)' : 'rgba(110,72,30,0.6)');
        g.addColorStop(1, 'rgba(150,130,50,0)');
        pen.save();
        pen.translate(w / 2 + s * half(u) * w, h * (1 - u));
        pen.scale(0.5, 1.2);
        pen.fillStyle = g;
        pen.fillRect(-22, -22, 44, 44);
        pen.restore();
      }
      pen.restore();
      pen.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < tears; k += 1) {
        const s = k % 2 ? -1 : 1;
        const u = 0.2 + (0.72 * (k + r(0, 0.8))) / tears;
        const y = h * (1 - u);
        const deep = r(0.12, tears > 10 ? 0.42 : 0.3);
        const gape = r(4, 15);
        const x1 = w / 2 + s * w * (0.5 - deep);
        const y1 = y + deep * 150;
        pen.fillStyle = '#000000';
        pen.beginPath();
        pen.moveTo(x1, y1);
        pen.quadraticCurveTo(w / 2 + s * w * (0.5 - deep * 0.4), y + 26 - gape * 0.2, w / 2 + s * w * 0.52, y - gape);
        pen.lineTo(w / 2 + s * w * 0.52, y + gape * 0.5);
        pen.closePath();
        pen.fill();
      }
      pen.globalCompositeOperation = 'source-over';
      line([[w / 2, h], [w / 2, h * 0.5]], 11, '#A8B45C');
      line([[w / 2, h * 0.6], [w / 2, h * 0.03]], 5, '#B4C06A');
      line([[w / 2 + 3, h], [w / 2 + 2, h * 0.2]], 2.5, 'rgba(70,90,30,0.7)');
    });

    // Palm: narrow leaflets in two ranks up a stalk, no two quite alike.
    cell('palm', 3, (w, h, r) => {
      const pairs = 46;
      for (let k = 0; k < pairs; k += 1) {
        const u = 0.12 + 0.86 * (k / pairs);
        const y = h * (1 - u);
        for (const s of [-1, 1]) {
          const long = w * 0.49 * Math.sin(Math.PI * clamp(0.16 + u * 0.8)) ** 0.6 * r(0.88, 1);
          const lift = h * (0.035 + 0.11 * u) + r(-8, 8);
          const tip = [w / 2 + s * long, y - lift + long * 0.05];
          const thick = 7.4 * (1 - u * 0.45);
          const g = pen.createLinearGradient(w / 2, 0, tip[0], 0);
          const hue = r();
          g.addColorStop(0, '#5E7E34');
          g.addColorStop(0.5, hue < 0.33 ? '#3F6A2C' : hue < 0.66 ? '#547C30' : '#6C8E38');
          g.addColorStop(1, r() < 0.2 ? '#A08A3E' : '#7E9A40');
          pen.fillStyle = g;
          pen.beginPath();
          pen.moveTo(w / 2, y + thick * 0.6);
          pen.quadraticCurveTo(w / 2 + s * long * 0.4, y - lift * 0.72 + thick * 1.1, ...tip);
          pen.quadraticCurveTo(w / 2 + s * long * 0.38, y - lift * 0.8 - thick, w / 2, y - thick * 0.6);
          pen.fill();
          pen.strokeStyle = 'rgba(196,212,120,0.5)';
          pen.lineWidth = 1.3;
          pen.beginPath();
          pen.moveTo(w / 2, y);
          pen.quadraticCurveTo(w / 2 + s * long * 0.39, y - lift * 0.76, ...tip);
          pen.stroke();
        }
      }
      line([[w / 2, h], [w / 2, h * 0.5]], 9, '#93A050');
      line([[w / 2, h * 0.55], [w / 2, h * 0.02]], 5, '#A2AE5A');
    });

    // Ferns: each leaflet itself cut into lobes, so the frond is lace at its edge.
    for (const [id, seed, pairs, lobes, inks] of [['fern', 4, 24, 9, ['#4C7A2E', '#3C6828', '#6E9A3C']], ['boston', 5, 38, 4, ['#6A9238', '#55802F', '#8CAE48']]]) cell(id, seed, (w, h, r) => {
      for (let k = 0; k < pairs; k += 1) {
        const u = 0.08 + 0.9 * (k / pairs);
        for (const s of [-1, 1]) {
          const long = w * 0.47 * Math.sin(Math.PI * clamp(0.2 + u * 0.79)) ** 0.75 * r(0.9, 1);
          const wide = ((h * 0.9) / pairs) * 0.5;
          for (let q = lobes; q >= 0; q -= 1) {
            const v = (q + 0.5) / (lobes + 1);
            pen.fillStyle = inks[Math.floor(r(0, 2.99))];
            pen.beginPath();
            pen.ellipse(w / 2 + s * long * v, h * (1 - u) - long * v * 0.34, (long / lobes) * 0.75, wide * (1.12 - v * 0.75), s * -0.5, 0, TAU);
            pen.fill();
          }
          line([[w / 2, h * (1 - u)], [w / 2 + s * long * 0.92, h * (1 - u) - long * 0.31]], 1.5, 'rgba(188,206,110,0.7)');
        }
      }
      line([[w / 2, h], [w / 2, h * 0.02]], 3.6, '#8A7C3A');
    });

    // Bark and stalk: pale fibres along it, to be tinted.
    cell('fibre', 6, (w, h, r) => {
      pen.fillStyle = '#C4B898';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 90; k += 1) {
        const y = r(0, h);
        line([[r(-60, w), y], [r(0, w + 60), y + r(-3, 3)]], r(0.6, 2.2), r() < 0.5 ? 'rgba(80,64,40,0.35)' : 'rgba(255,246,220,0.35)');
      }
      for (let x = 0; x < w; x += r(70, 150)) line([[x, 0], [x + r(-3, 3), h]], r(1.5, 3), 'rgba(70,54,34,0.3)');
    });

    // One ivy leaf, five points and pale veins.
    const ivy = (x, y, s, turn, rim, body, vein) => {
      pen.save();
      pen.translate(x, y);
      pen.rotate(turn);
      pen.scale(s, s);
      const points = [[0, 0.46], [0.18, 0.5], [0.42, 0.3], [0.27, 0.12], [0.46, -0.1], [0.2, -0.12], [0, -0.5]];
      const path = (k) => {
        pen.beginPath();
        pen.moveTo(0, points[0][1] * k);
        const side = [...points.slice(1), ...points.slice(1, -1).reverse().map(([px, py]) => [-px, py]), [0, points[0][1]]];
        let last = points[0];
        for (const p of side) {
          pen.quadraticCurveTo(((last[0] + p[0]) / 2) * k * 1.08, ((last[1] + p[1]) / 2) * k, p[0] * k, p[1] * k);
          last = p;
        }
        pen.fill();
      };
      pen.fillStyle = rim;
      path(1);
      pen.fillStyle = body;
      path(0.84);
      pen.strokeStyle = vein;
      pen.lineWidth = 0.022;
      for (const p of [[0, -0.42], [0.36, -0.06], [-0.36, -0.06], [0.32, 0.27], [-0.32, 0.27]]) {
        pen.beginPath();
        pen.moveTo(0, 0.36);
        pen.lineTo(...p);
        pen.stroke();
      }
      pen.restore();
    };
    cell('ivyleaf', 7, (w, h) => {
      line([[w / 2, h], [w / 2, h * 0.8]], 7, '#8A9A50');
      ivy(w / 2, h * 0.5, w * 0.98, 0, '#A9B468', '#3F6A30', 'rgba(210,222,160,0.8)');
    });
    // A trail of it, hung with its foot at the top of the drop.
    cell('ivy', 8, (w, h, r) => {
      const wind = (u) => w / 2 + Math.sin(u * 9) * 8;
      line(Array.from({ length: 24 }, (_, k) => [wind(k / 23), h * (1 - k / 23)]), 3, '#6E6A38');
      for (let k = 0; k < 24; k += 1) {
        const u = (k + 0.4) / 24.5;
        const s = k % 2 ? 1 : -1;
        const g = r();
        ivy(wind(u) + s * 26 * (1 - u * 0.5), h * (1 - u) + 6, (54 - 30 * u) * r(0.85, 1.1), Math.PI + s * r(-0.9, -0.2), g < 0.5 ? '#8FA456' : '#C6C88A', g < 0.35 ? '#40662E' : g < 0.7 ? '#55803A' : '#6C9440', 'rgba(214,226,164,0.75)');
      }
    });
    // Wisteria: one long tassel, open and pale at its top, still in bud at its tip.
    cell('wisteria', 9, (w, h, r) => {
      line([[w / 2, h], [w / 2, h * 0.02]], 2.5, '#7E8648');
      for (let k = 0; k < 230; k += 1) {
        const u = 1 - Math.sqrt(1 - (k / 230) * 0.98);
        const half = 50 * (1 - u) ** 0.65 + 5;
        const x = w / 2 + r(-1, 1) * half;
        const y = h * (0.965 - u * 0.94) + r(-5, 5);
        const s = 11 * (1 - u * 0.62);
        pen.fillStyle = ['#B79AE0', '#9C7CD0', '#D4C0F0', '#8462BC', '#C8AEEA'][Math.floor(r(0, 4.99))];
        pen.beginPath();
        pen.ellipse(x, y, s, s * 0.62, r(-0.6, 0.6), 0, TAU);
        pen.fill();
        pen.fillStyle = u < 0.6 ? '#F6ECFF' : '#7452AC';
        pen.beginPath();
        pen.ellipse(x + 1, y + s * 0.18, s * 0.34, s * 0.26, 0, 0, TAU);
        pen.fill();
      }
    });
    // Mother-in-law's tongue: banded, gold at its edges.
    cell('sword', 10, (w, h, r) => {
      const half = (s) => 0.34 + 0.12 * Math.sin(s * 3) - 0.46 * clamp((s - 0.7) / 0.3) ** 2;
      outline(w, h, (s) => Math.max(0, half(s)));
      pen.fillStyle = '#C8BE62';
      pen.fill();
      outline(w, h, (s) => Math.max(0, half(s) - 0.075));
      pen.fillStyle = '#4C6E3E';
      pen.fill();
      pen.save();
      pen.clip();
      for (let y = 0; y < h; y += 9) line(Array.from({ length: 9 }, (_, k) => [(k / 8) * w, y + r(-5, 5)]), r(2, 6), r() < 0.5 ? 'rgba(158,180,128,0.55)' : 'rgba(30,52,30,0.4)');
      pen.restore();
    });
    // One petal, veined from its foot.
    cell('petal', 11, (w, h) => {
      outline(w, h, (s) => 0.07 + 0.41 * Math.sin(Math.PI * clamp(s) ** 1.25) ** 0.7);
      const g = pen.createLinearGradient(0, h, 0, 0);
      for (const [at, ink] of [[0, '#F0E08A'], [0.22, '#FFF4DE'], [0.7, '#FFFFFF'], [1, '#F2D8E4']]) g.addColorStop(at, ink);
      pen.fillStyle = g;
      pen.fill();
      pen.save();
      pen.clip();
      for (let k = -5; k <= 5; k += 1) {
        pen.strokeStyle = 'rgba(190,120,150,0.4)';
        pen.lineWidth = 1.5;
        pen.beginPath();
        pen.moveTo(w / 2 + k, h);
        pen.quadraticCurveTo(w / 2 + k * 15, h * 0.5, w / 2 + k * 8, 0);
        pen.stroke();
      }
      pen.restore();
    });
    // A blade from no Earthly bed: near black, its veins alight (the leaf's material makes them glow).
    cell('alien', 12, (w, h) => {
      outline(w, h, (s) => 0.05 + 0.4 * Math.abs(Math.sin(Math.PI * s ** 0.8)) ** 0.8 * (0.8 + 0.2 * Math.cos(s * 44)));
      pen.fillStyle = '#16302E';
      pen.fill();
      pen.save();
      pen.clip();
      line([[w / 2, h], [w / 2, 0]], 5, '#48E8C8');
      for (let k = 0; k < 9; k += 1) for (const s of [-1, 1]) {
        const y = h * (0.93 - k * 0.1);
        line([[w / 2, y], [w / 2 + s * w * 0.2, y - 15], [w / 2 + s * w * 0.33, y - 36]], 2.6, '#38D0C0');
        pen.fillStyle = '#A8FFE8';
        pen.beginPath();
        pen.arc(w / 2 + s * w * 0.33, y - 37, 3.4, 0, TAU);
        pen.fill();
      }
      pen.restore();
    });
    // Whole drifts at once, their tops ragged, for the depth of the beds: mixed leaves with ferns in
    // them; busy lizzies in flower; a curtain that spills over an edge, its foot uppermost; and
    // maidenhair, all small fans on black wires.
    const blade = (x, y, long, wide, turn, ink, vein) => {
      pen.save();
      pen.translate(x, y);
      pen.rotate(turn);
      pen.fillStyle = ink;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.quadraticCurveTo(-wide, -long * 0.45, 0, -long);
      pen.quadraticCurveTo(wide, -long * 0.45, 0, 0);
      pen.fill();
      pen.strokeStyle = vein;
      pen.lineWidth = 1.2;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(0, -long * 0.94);
      pen.stroke();
      pen.restore();
    };
    const inks = ['#1E3A1C', '#2C5226', '#3E6A2C', '#56823A', '#74983E', '#96AE50'];
    cell('thicket', 21, (w, h, r) => {
      for (let k = 0; k < 330; k += 1) {
        const deep = k / 330;
        const x = r(-10, w + 10);
        const top = 26 + 60 * (0.5 + 0.5 * Math.sin(x * 0.031) * Math.sin(x * 0.013 + 1));
        const y = h - (1 - deep * 0.72) * (h - top) * r(0.75, 0.96) + 44;
        const ink = inks[Math.min(5, Math.floor(deep * 4.4 + r(0, 1.6)))];
        if (k % 9 === 0) {
          const lean = r(-0.7, 0.7);
          for (let q = 0; q < 11; q += 1) for (const s of [-1, 1]) blade(x + Math.sin(lean) * q * 9, y - Math.cos(lean) * q * 9, 30 - q * 2.2, 5, lean + s * 1.15, ink, 'rgba(200,214,130,0.4)');
        } else blade(x, y, r(34, 74), r(8, 22), r(-1.1, 1.1), ink, 'rgba(206,220,140,0.45)');
      }
    });
    cell('blooms', 22, (w, h, r) => {
      for (let k = 0; k < 420; k += 1) {
        const x = r(-6, w + 6);
        const y = h - Math.sqrt(r()) * 0 - r(0, 1) * (h - 46 - 26 * Math.sin(x * 0.022) ** 2) + 20;
        blade(x, y, r(18, 34), r(8, 14), r(-1.5, 1.5), inks[Math.floor(r(0.4, 4.9))], 'rgba(190,208,130,0.4)');
      }
      for (let k = 0; k < 92; k += 1) {
        const x = r(12, w - 12);
        const y = 40 + 26 * Math.sin(x * 0.022) ** 2 + r(0, 1) ** 1.4 * (h - 70);
        const s = r(8, 13);
        const pick = k % 5;
        for (let q = 0; q < 5; q += 1) {
          const a = q * 1.257 + k;
          pen.fillStyle = ['#E8628E', '#F6A8C0', '#FFE9E4', '#D83C6C', '#F2866E'][pick];
          pen.beginPath();
          pen.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.52, s * 0.62, s * 0.5, a, 0, TAU);
          pen.fill();
        }
        pen.fillStyle = pick === 2 ? '#D8486C' : '#FFF0C0';
        pen.beginPath();
        pen.arc(x, y, s * 0.2, 0, TAU);
        pen.fill();
      }
    });
    cell('spill', 23, (w, h, r) => {
      pen.translate(0, h);
      pen.scale(1, -1);
      for (let k = 0; k < 46; k += 1) {
        const x0 = (k + r(0, 1)) * (w / 46);
        const within = Math.sin(Math.PI * clamp((x0 / w) * 0.94 + 0.03)) ** 0.6;
        const drop = h * r(0.4, 0.97) * (0.25 + 0.75 * within);
        const wind = r(0.02, 0.05);
        for (let y = (1 - within) * r(0, 60); y < drop; y += r(7, 11)) {
          const x = x0 + Math.sin(y * wind + k) * 9;
          const s = 1 - (y / h) * 0.45;
          for (const v of [-1, 1]) blade(x, y, r(13, 21) * s, r(6, 9) * s, Math.PI + v * r(0.5, 1.3), inks[Math.floor(r(1, 5.99))], 'rgba(214,226,150,0.45)');
        }
      }
    });
    cell('maiden', 24, (w, h, r) => {
      for (let k = 0; k < 40; k += 1) {
        const x0 = w / 2 + r(-1, 1) * w * 0.34;
        const x1 = x0 + (x0 - w / 2) * r(0.2, 0.5) + r(-40, 40);
        const y1 = r(16, h * 0.62);
        const mx = (x0 + x1) / 2 - 10;
        pen.strokeStyle = '#2A1C14';
        pen.lineWidth = 1.6;
        pen.beginPath();
        pen.moveTo(x0, h);
        pen.quadraticCurveTo(mx, (h + y1) / 2, x1, y1);
        pen.stroke();
        for (let q = 0; q < 26; q += 1) {
          const u = 0.3 + (q / 26) * 0.7;
          const x = (1 - u) ** 2 * x0 + 2 * u * (1 - u) * mx + u * u * x1 + r(-24, 24) * (1.2 - u * 0.6);
          const y = (1 - u) ** 2 * h + 2 * u * (1 - u) * ((h + y1) / 2) + u * u * y1 + r(-9, 9);
          pen.fillStyle = ['#5E8C3C', '#7CA848', '#92BA58', '#4C7834'][Math.floor(r(0, 3.99))];
          pen.beginPath();
          pen.moveTo(x, y + 6);
          pen.arc(x, y, r(5, 8.5), Math.PI * 1.05, Math.PI * 1.95);
          pen.fill();
        }
      }
    });
    // Swiss cheese plant: a broad heart cut in between its ribs, with holes beside the midrib.
    cell('monstera', 13, (w, h, r) => {
      const heart = () => {
        pen.beginPath();
        pen.moveTo(w / 2, h * 0.86);
        pen.bezierCurveTo(w * 0.36, h * 1.06, w * -0.06, h * 0.86, w * 0.05, h * 0.5);
        pen.bezierCurveTo(w * 0.13, h * 0.22, w * 0.36, h * 0.12, w / 2, h * 0.02);
        pen.bezierCurveTo(w * 0.64, h * 0.12, w * 0.87, h * 0.22, w * 0.95, h * 0.5);
        pen.bezierCurveTo(w * 1.06, h * 0.86, w * 0.64, h * 1.06, w / 2, h * 0.86);
      };
      heart();
      const g = pen.createRadialGradient(w / 2, h * 0.6, 20, w / 2, h * 0.55, w * 0.55);
      for (const [at, ink] of [[0, '#5E8C34'], [0.5, '#386628'], [1, '#2C5624']]) g.addColorStop(at, ink);
      pen.fillStyle = g;
      pen.fill();
      const ribs = [];
      for (let k = 0; k < 7; k += 1) for (const s of [-1, 1]) {
        const y = h * (0.84 - k * 0.112);
        const long = w * [0.4, 0.45, 0.45, 0.42, 0.36, 0.27, 0.16][k];
        ribs.push([s, y, long, k]);
      }
      pen.save();
      pen.clip();
      for (const [s, y, long, k] of ribs) {
        for (const [off, width, ink] of [[9, 26, 'rgba(24,48,18,0.35)'], [0, 4.5, '#A6BC66'], [-14, 12, 'rgba(120,160,70,0.28)']]) {
          pen.strokeStyle = ink;
          pen.lineWidth = width;
          pen.beginPath();
          pen.moveTo(w / 2, y + off);
          pen.quadraticCurveTo(w / 2 + s * long * 0.6, y + off - 18 + (3 - k) * 7, w / 2 + s * long * 1.15, y + off - 44 + (4 - k) * 20);
          pen.stroke();
        }
      }
      pen.restore();
      line([[w / 2, h], [w / 2, h * 0.05]], 8, '#B2C474');
      pen.globalCompositeOperation = 'destination-out';
      pen.fillStyle = '#000000';
      for (const [s, y, long, k] of ribs) {
        if (k > 5) continue;
        const cy = y - 30;
        pen.save();
        pen.translate(w / 2 + s * long * 1.2, cy - 46 + (4 - k) * 20);
        pen.rotate(s * (-0.36 + (4 - k) * 0.13));
        pen.beginPath();
        pen.ellipse(0, 0, long * r(0.5, 0.74), 10 + r(0, 8), 0, 0, TAU);
        pen.fill();
        pen.restore();
        if (k > 0 && k < 5) {
          pen.beginPath();
          pen.ellipse(w / 2 + s * long * 0.24, cy - 4, 17, 7, s * -0.3, 0, TAU);
          pen.fill();
        }
      }
      pen.globalCompositeOperation = 'source-over';
    });
    // A moth orchid's face: three sepals, two broad petals, a crimson lip.
    cell('orchid', 14, (w, h) => {
      const lobe = (turn, long, wide, ink, vein) => {
        pen.save();
        pen.translate(w / 2, h / 2);
        pen.rotate(turn);
        const g = pen.createLinearGradient(0, 0, 0, -long);
        g.addColorStop(0, '#D45A9A');
        g.addColorStop(0.35, ink);
        g.addColorStop(1, '#FFF6FA');
        pen.fillStyle = g;
        pen.beginPath();
        pen.moveTo(0, 6);
        pen.bezierCurveTo(-wide, -long * 0.15, -wide * 1.05, -long, 0, -long);
        pen.bezierCurveTo(wide * 1.05, -long, wide, -long * 0.15, 0, 6);
        pen.fill();
        pen.strokeStyle = vein;
        pen.lineWidth = 1.6;
        for (let k = -3; k <= 3; k += 1) {
          pen.beginPath();
          pen.moveTo(0, 0);
          pen.quadraticCurveTo(k * wide * 0.27, -long * 0.5, k * wide * 0.17, -long * 0.9);
          pen.stroke();
        }
        pen.restore();
      };
      for (const a of [0, 2.2, -2.2]) lobe(a, 118, 44, '#F6C8E0', 'rgba(196,70,140,0.4)');
      for (const a of [1.32, -1.32]) lobe(a, 122, 84, '#FBDCEB', 'rgba(206,80,150,0.42)');
      pen.fillStyle = '#A81C5A';
      for (const [dx, dy, rx, ry, a] of [[0, 30, 16, 28, 0], [-15, 12, 9, 16, 0.6], [15, 12, 9, 16, -0.6]]) {
        pen.beginPath();
        pen.ellipse(w / 2 + dx, h / 2 + dy, rx, ry, a, 0, TAU);
        pen.fill();
      }
      pen.fillStyle = '#FFD45C';
      pen.beginPath();
      pen.arc(w / 2, h / 2 + 3, 9, 0, TAU);
      pen.fill();
    });
    // Prayer plant: dark leaf feathered pale along its ribs.
    cell('calathea', 15, (w, h) => {
      outline(w, h, (s) => (s < 0.08 ? 0.02 : 0.02 + 0.4 * Math.sin(Math.PI * clamp((s - 0.08) / 0.92) ** 0.85) ** 0.7));
      pen.fillStyle = '#2C5632';
      pen.fill();
      pen.save();
      pen.clip();
      for (let k = 0; k < 13; k += 1) for (const s of [-1, 1]) {
        const y = h * (0.9 - k * 0.068);
        pen.fillStyle = k % 2 ? '#A8C48A' : '#D8A8B4';
        pen.beginPath();
        pen.moveTo(w / 2, y + 4);
        pen.quadraticCurveTo(w / 2 + s * 50, y - 16, w / 2 + s * 86, y - 48);
        pen.quadraticCurveTo(w / 2 + s * 44, y - 26, w / 2, y - 4);
        pen.fill();
      }
      line([[w / 2, h], [w / 2, 4]], 5, '#C4CC90');
      pen.restore();
    });
    // Angel wings: a thin heart, rose at its middle, veined red, green only at its rim.
    cell('caladium', 16, (w, h, r) => {
      const heart = (k) => {
        pen.save();
        pen.translate(w / 2, h * 0.52);
        pen.scale(k, k);
        pen.beginPath();
        pen.moveTo(0, h * 0.2);
        pen.bezierCurveTo(-w * 0.12, h * 0.52, -w * 0.5, h * 0.44, -w * 0.4, h * 0.08);
        pen.bezierCurveTo(-w * 0.34, -h * 0.2, -w * 0.14, -h * 0.32, 0, -h * 0.5);
        pen.bezierCurveTo(w * 0.14, -h * 0.32, w * 0.34, -h * 0.2, w * 0.4, h * 0.08);
        pen.bezierCurveTo(w * 0.5, h * 0.44, w * 0.12, h * 0.52, 0, h * 0.2);
        pen.fill();
        pen.restore();
      };
      pen.fillStyle = '#4E7E3A';
      heart(1);
      const g = pen.createRadialGradient(w / 2, h * 0.6, 8, w / 2, h * 0.55, w * 0.42);
      g.addColorStop(0, '#E06A84');
      g.addColorStop(0.6, '#F4B4BC');
      g.addColorStop(1, '#C8D4A4');
      pen.fillStyle = g;
      heart(0.88);
      for (let k = 0; k < 40; k += 1) {
        const a = r(0, TAU);
        const d = r(20, 92);
        pen.fillStyle = 'rgba(78,126,58,0.5)';
        pen.fillRect(w / 2 + Math.cos(a) * d * 0.8, h * 0.52 + Math.sin(a) * d, r(1, 4), r(1, 4));
      }
      for (const [x, y] of [[0, -0.46], [0.3, -0.14], [-0.3, -0.14], [0.36, 0.12], [-0.36, 0.12], [0.22, 0.34], [-0.22, 0.34]]) line([[w / 2, h * 0.68], [w / 2 + x * w, h * (0.53 + y)]], 3, '#B82A50');
      line([[w / 2, h], [w / 2, h * 0.68]], 5, '#A85A5A');
    });
  });
}

// Old brick, laid in courses four long by twelve high to a tile, as colour or as height.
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

// The path: worn bricks in a herringbone, sixteen brick widths to a tile, moss in the joints.
function pathPicture(size, height) {
  return canvasTex(size, size, (pen, w, h) => {
    const r = dice(43);
    const n = 16;
    const c = w / n;
    const joint = c * 0.06;
    pen.fillStyle = height ? '#505050' : '#4C5228';
    pen.fillRect(0, 0, w, h);
    if (!height) for (let k = 0; k < 900; k += 1) {
      pen.fillStyle = ['#5E6A2C', '#3C4420', '#74803A'][k % 3];
      pen.fillRect(r(0, w), r(0, h), 4, 4);
    }
    const inks = ['#80604E', '#705044', '#8E6C54', '#644A40', '#947864', '#785848', '#6C5A50'];
    for (let b = 0; b < n; b += 1) for (let a = 0; a < n; a += 1) {
      const kind = (a - b + n) % 4;
      if (kind !== 0 && kind !== 3) continue;
      const [bw, bh] = kind ? [c, c * 2] : [c * 2, c];
      const ink = inks[Math.floor(r(0, 6.99))];
      const level = Math.floor(r(150, 220));
      const marks = Array.from({ length: 7 }, () => [r(0.1, 0.9), r(0.1, 0.9), r(0.03, 0.13), r()]);
      for (const dx of [0, -w]) for (const dy of [0, -h]) {
        const [x, y] = [a * c + dx, b * c + dy];
        if (x + bw < 0 || y + bh < 0) continue;
        const g = pen.createRadialGradient(x + bw / 2, y + bh / 2, 0, x + bw / 2, y + bh / 2, c * 1.15);
        if (height) {
          g.addColorStop(0, 'rgb(' + (level - 26) + ',' + (level - 26) + ',' + (level - 26) + ')');
          g.addColorStop(1, 'rgb(' + level + ',' + level + ',' + level + ')');
        } else {
          g.addColorStop(0, ink);
          g.addColorStop(0.75, ink);
          g.addColorStop(1, '#5A3E30');
        }
        pen.fillStyle = g;
        pen.beginPath();
        pen.roundRect(x + joint, y + joint, bw - joint * 2, bh - joint * 2, c * 0.13);
        pen.fill();
        for (const [mx, my, s, q] of marks) {
          pen.fillStyle = height ? 'rgba(90,90,90,0.35)' : q < 0.4 ? 'rgba(44,26,20,0.3)' : q < 0.7 ? 'rgba(216,180,140,0.22)' : 'rgba(104,116,52,0.42)';
          pen.beginPath();
          pen.ellipse(x + bw * mx, y + bh * my, c * s * 1.7, c * s, q * 6, 0, TAU);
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

///////////////
// Sun, glass and water
///////////////

// The look out: where a line from p toward way meets the garden's round wall, and what is there.
const OUTSIDE = `
uniform sampler2D garden;
uniform sampler2D heaven;
vec3 outside(vec3 p, vec3 way, float blur) {
  vec2 o = p.xz - vec2(0.0, -2.65);
  float a = max(dot(way.xz, way.xz), 1e-5);
  float b = dot(o, way.xz);
  float t = (-b + sqrt(max(b * b - a * (dot(o, o) - ${(ROUND.r ** 2).toFixed(1)}), 0.0))) / a;
  vec3 q = p + way * t;
  float up = (q.y - ${ROUND.low.toFixed(2)}) / ${(ROUND.high - ROUND.low).toFixed(2)};
  up = abs(up);   // below the picture's foot, the borders over again
  float turn = atan(q.x, -(q.z + 2.65)) / ${ROUND.span.toFixed(2)};
  turn = abs(turn) > 0.497 ? sign(turn) * (0.994 - abs(turn)) : turn;
  vec2 uv = vec2(0.5 + turn, clamp(up, 0.003, 0.997));
  vec3 seen = textureLod(garden, uv, blur).rgb;
  float over = smoothstep(0.6, 1.0, up);
  if (over > 0.0) {
    vec2 high = (p + way * (11.0 / max(way.y, 0.05))).xz / 17.0;
    seen = mix(seen, textureLod(heaven, high, blur * 0.8 + 0.6).rgb, over);
  }
  return seen;
}`;
const SPECK = `
float speck(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float cloudy(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(speck(i), speck(i + vec2(1.0, 0.0)), f.x), mix(speck(i + vec2(0.0, 1.0)), speck(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const BAR = 0.33;                                     // between the back window's bars
const BAY = 1.045;                                    // between the ribs
const RIBS = [0, 1, 2, 3, 4].map((k) => -FRONT - 0.06 - k * BAY);

// The day outside, shared by every material of the room: its pictures, the sun's colour and the
// breeze. sunlit() lays the sun on a material before the room's own lamps are; glass() is a pane.
function daylight(ctx) {
  const shared = {
    garden: { value: gardenPicture() },
    heaven: { value: skyPicture() },
    dapple: { value: dapplePicture() },
    sunWay: { value: SUN },
    sunTint: { value: new THREE.Color('#FFB45A').multiplyScalar(3.9) },
    breeze: { value: 0 },
    pulse: { value: 1 },
    drop: { value: 0 },
  };
  for (const name of ['heaven', 'dapple']) shared[name].value.wrapS = shared[name].value.wrapT = THREE.RepeatWrapping;
  // How much sun reaches p: back along its way to the window it came in by, past the sill, the bars
  // and the leaves outside, all softer the farther off they stand.
  const SUNLIGHT = `
uniform sampler2D dapple;
uniform vec3 sunWay;
uniform vec3 sunTint;
uniform float breeze;
uniform float pulse;
float barred(float at, float every, float half_, float soft) {
  float d = abs(fract(at / every + 0.5) - 0.5) * every;
  return 1.0 - (1.0 - smoothstep(half_, half_ + soft, d)) * min(1.0, 1.6 * half_ / soft + 0.15);
}
float sunAt(vec3 p) {
  float back = (p.z + ${ctx.deep.toFixed(2)}) / -sunWay.z;
  float side = (${ctx.half.toFixed(2)} - p.x) / sunWay.x;
  float t = max(min(back, side), 0.0);
  vec3 q = p + sunWay * t;
  vec2 at = side < back ? vec2(q.z + 0.56, q.y) : vec2(q.x, q.y);
  float soft = 0.006 + 0.014 * t;
  float lit = smoothstep(${SILL.toFixed(2)} - soft, ${SILL.toFixed(2)} + soft * 2.0, q.y);
  lit *= side < back ? barred(at.x, 0.3483, 0.012, soft) * barred(at.x, ${BAY.toFixed(3)}, 0.04, soft) : barred(at.x, ${BAR.toFixed(2)}, 0.013, soft);
  lit *= barred(q.y - ${SILL.toFixed(2)}, 0.547, 0.014, soft);
  vec2 wind = vec2(sin(breeze * 0.7), cos(breeze * 0.53)) * 0.012;
  float leaf = texture2D(dapple, at * 0.42 + wind, 1.5).r * texture2D(dapple, at.yx * 0.23 - wind * 0.6, 1.0).r;
  return lit * mix(0.16, 1.0, smoothstep(0.22, 0.7, leaf));
}`;
  // through: how much of it comes out of a leaf's far side. sway: the leaves stir. wet: a floor that
  // shows the windows in its damp. alien: the glowing veins in the leaves' picture.
  const sunlit = (material, { through = 0, sway = false, wet = false, alien = false } = {}) => {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared);
      if (sway) {
        shader.vertexShader = 'uniform float breeze;\nattribute float loose;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed += loose * vec3(sin(breeze * 1.1 + position.x * 2.3 + position.y * 1.7), 0.4 * sin(breeze * 1.7 + position.z * 3.1), cos(breeze * 0.9 + position.z * 2.1 + position.y)) * 0.016;`);
        // The picture is clear outside a leaf's edge: give the edge its own colour back, and keep
        // thin leaves from vanishing far off.
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          diffuseColor.rgb /= max(diffuseColor.a, 0.25);
          vec2 texels = fwidth(vMapUv) * vec2(${LEAVES.map((v) => v.toFixed(1)).join(', ')});
          diffuseColor.a *= 1.0 + 0.3 * max(0.0, log2(max(texels.x, texels.y)));`);
      }
      let body = `{
        vec3 face = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
        vec3 look = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);
        vec3 sun = sunTint * sunAt(vInRoom);
        float toward = dot(face, sunWay);
        float keen = clamp(1.0 - roughnessFactor, 0.0, 1.0);
        vec3 shine = mix(vec3(0.05), diffuseColor.rgb, metalnessFactor);
        outgoingLight += sun * diffuseColor.rgb * (1.0 - 0.7 * metalnessFactor) * max(toward, 0.0);
        outgoingLight += sun * shine * pow(max(dot(face, normalize(sunWay + look)), 0.0), exp2(2.0 + 8.0 * keen)) * (0.1 + 2.0 * keen * keen) * step(0.0, toward);`;
      if (through) body += `
        outgoingLight += (sun * 1.15 + vec3(0.20, 0.19, 0.10)) * diffuseColor.rgb * vec3(1.0, 1.12, 0.38) * max(-toward, 0.0) * ${through.toFixed(2)};`;
      if (wet) body += `
        float damp = damped(vInRoom) * smoothstep(0.9, 0.2, abs(face.x) + abs(face.z));
        outgoingLight += outside(vInRoom, reflect(-look, face), 3.2) * damp * (0.08 + 1.3 * pow(1.0 - max(dot(look, face), 0.0), 3.0));`;
      if (alien) body += `
        if (vMapUv.x > ${(CELL.alien[0] / LEAVES[0]).toFixed(5)} && vMapUv.x < ${((CELL.alien[0] + 128) / LEAVES[0]).toFixed(5)} && vMapUv.y < ${(1 - CELL.alien[1] / LEAVES[1]).toFixed(5)}) outgoingLight += diffuseColor.rgb * smoothstep(0.1, 0.5, diffuseColor.g) * 1.5 * pulse;`;
      body += '}\n#include <opaque_fragment>';
      const pars = SUNLIGHT + (wet ? OUTSIDE + SPECK + `
float damped(vec3 p) { return smoothstep(0.42, 0.75, cloudy(p.xz * 1.9) * 0.7 + cloudy(p.xz * 5.3) * 0.3); }` : '');
      if (wet) shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        float mossy = smoothstep(0.5, 0.95, smoothstep(0.55, 1.25, abs(vInRoom.x)) * 0.75 + cloudy(vInRoom.xz * 6.0) * 0.45 + cloudy(vInRoom.xz * 23.0) * 0.2);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.05, 0.075, 0.012), vec3(0.16, 0.19, 0.03), cloudy(vInRoom.xz * 60.0)), mossy * 0.85);`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.24, damped(vInRoom) * (1.0 - mossy));
        diffuseColor.rgb *= 1.0 - 0.3 * damped(vInRoom);`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + pars).replace('#include <opaque_fragment>', body);
    };
    material.customProgramCacheKey = () => ['greenhouse', through, sway, wet, alien, key].join(' ');
    return material;
  };
  const seen = 'uniform mat4 toRoom; varying vec3 vAt; varying vec3 vEye; varying vec2 vPane; void main() { vPane = uv; vAt = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; vEye = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const drawn = (body, uniforms = {}) => new THREE.ShaderMaterial({
    uniforms: { ...shared, toRoom: { value: ctx.toRoom }, ...uniforms },
    vertexShader: seen,
    fragmentShader: 'varying vec3 vAt; varying vec3 vEye; varying vec2 vPane;\n' + OUTSIDE + SPECK + body + '\n',
    toneMapped: false,
    side: THREE.DoubleSide,
  });
  // Old glass: each pane set a little out of true, breathed on from its foot and corners, run with
  // drops, green where it meets the iron. Its uv counts panes.
  const glass = drawn(`
void main() {
  vec3 way = normalize(vAt - vEye);
  vec2 cell = floor(vPane);
  vec2 f = fract(vPane);
  vec3 tilt = vec3(speck(cell), speck(cell + 7.1), speck(cell + 3.7)) - 0.5;
  tilt += (vec3(cloudy(vPane * 3.0), cloudy(vPane * 3.0 + 9.0), 0.5) - 0.5) * 0.8;
  float rim = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float breath = cloudy(vPane * 2.3 + 4.0) * 0.6 + cloudy(vPane * 7.0) * 0.25;
  float mist = smoothstep(0.7, 1.3, breath + 0.5 * pow(1.0 - f.y, 3.0) + 0.42 * pow(1.0 - 2.0 * rim, 6.0) + 0.4 * step(0.84, speck(cell + 1.3)));
  float run = cloudy(vec2(vPane.x * 26.0, vPane.y * 1.4 + cell.x));
  mist *= 1.0 - 0.8 * smoothstep(0.72, 0.8, run) * smoothstep(0.0, 0.3, mist);
  vec3 seen = outside(vAt, normalize(way + tilt * 0.016), 3.6 * mist);
  seen = mix(seen, seen * 0.85 + vec3(0.12, 0.10, 0.06), mist * 0.8);
  float moss = smoothstep(0.07, 0.0, rim - 0.05 * cloudy(vPane * 19.0));
  bool over = vAt.y > ${SPRING.toFixed(2)} && vAt.z > ${(-ctx.deep).toFixed(2)};
  seen *= mix(vec3(1.0), vec3(0.46, 0.46, 0.28), moss * (over ? 0.35 : 1.0));
  // The thin glazing bars, on every pane's edge: painted here, the light down one side of each.
  float along = over ? vPane.y : vPane.x;
  float off = (fract(along + 0.5) - 0.5) * 0.34;
  float fine = fwidth(along) * 0.34;
  float bar = 1.0 - smoothstep(0.0095 - fine * 0.5, 0.0095 + fine * 0.5, abs(off));
  vec3 paint = mix(vec3(0.34, 0.33, 0.27), vec3(0.80, 0.72, 0.55), smoothstep(-0.004, 0.006, over ? off : -off * sign(vAt.x + 0.001)));
  seen = mix(seen, paint, bar);
  gl_FragColor = vec4(seen, 1.0);
  #include <colorspace_fragment>
}`);
  // The basin's water: the windows and the sky in it, broken by the drop that falls from the spout.
  const water = drawn(`
uniform float breeze;
uniform float drop;
uniform vec2 falls;
void main() {
  vec3 way = normalize(vAt - vEye);
  vec2 from = vAt.xz - falls;
  float d = length(from);
  float ring = sin((d - drop * 0.42) * 74.0) * exp(-abs(d - drop * 0.42) * 15.0) * exp(-drop * 1.5);
  vec2 slope = from / max(d, 0.01) * ring * 0.34;
  slope += vec2(cloudy(vAt.xz * 9.0 + breeze * 0.35) - 0.5, cloudy(vAt.zx * 9.0 - breeze * 0.3) - 0.5) * 0.07;
  vec3 n = normalize(vec3(slope.x, 1.0, slope.y));
  float edge = pow(1.0 - max(dot(-way, n), 0.0), 3.0);
  vec3 deep = mix(vec3(0.016, 0.034, 0.02), vec3(0.05, 0.075, 0.03), cloudy(vAt.xz * 7.0));
  vec3 seen = deep + outside(vAt, reflect(way, n), 0.6) * (0.10 + 0.8 * edge) + vec3(1.0, 0.8, 0.5) * max(ring, 0.0) * 0.12;
  gl_FragColor = vec4(seen, 1.0);
  #include <colorspace_fragment>
}`, { falls: { value: new THREE.Vector2(0, -4.36) } });
  return { shared, sunlit, glass, water };
}

///////////////
// Shapes
///////////////

// The vault's height over x.
const vault = (x, half) => SPRING + 1.44 * Math.sqrt(Math.max(0, 1 - (x / half) ** 2));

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
const V = (x, y, z) => new THREE.Vector3(x, y, z);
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

// Everything that grows, in one mesh: leaves bent from strips of the leaves' picture, and stalks.
// Leaves keep out of the way of whoever walks the path, and under the glass.
function growth(parent, material, { half = 2.3, free = false } = {}) {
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
  const keep = (v, side) => {
    if (free) return;
    v.x = clamp(v.x, -half + 0.03, half - 0.03);
    v.z = Math.max(v.z, -4.74);
    v.y = Math.min(v.y, vault(v.x, half) - 0.05);
    if (v.y < 0.4 || v.y > 2.25) return;
    const edge = EDGE * clamp((v.z + 4.1) / 0.4) * clamp((2.25 - v.y) / 0.2) * clamp((v.y - 0.36) / 0.08);
    const d = v.x * side;
    if (d < edge + 0.12) v.x = side * (edge + 0.12 * Math.exp((d - edge - 0.12) / 0.12));
  };
  // Lay a grid of points (rows of cols + 1) as faces, its normals worked out from its neighbours.
  const lay = (rows, cols, spot) => {
    const from = position.length / 3;
    for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) spot(i, j);
    const at = (i, j, v) => v.fromArray(position, (from + i * (cols + 1) + j) * 3);
    for (let i = 0; i <= rows; i += 1) for (let j = 0; j <= cols; j += 1) {
      at(Math.min(rows, i + 1), j, e1).sub(at(Math.max(0, i - 1), j, n0));
      at(i, Math.min(cols, j + 1), e2).sub(at(i, Math.max(0, j - 1), n0));
      n0.crossVectors(e1, e2).normalize();
      normal.push(n0.x, n0.y, n0.z);
      if (i < rows && j < cols) {
        const a = from + i * (cols + 1) + j;
        index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  };
  // One leaf from at, out toward yaw, its foot rising at rise (radians) and bending over by bend
  // along its length; fold lifts its halves like a book, curl drops its edges, wave ripples them.
  const leaf = ({ at, loosed = false, yaw = 0, rise = 0.8, bend = 1, long = 0.5, wide = 0.15, segs = 5, cols = 2, cell = 'banana', tint = [1, 1, 1], foot = 0.6, fold = 0.25, curl = 0, wave = 0, roll = 0, swerve = 0, side = 0, stir = 1, seed = 0, flip = false }) => {
    const [cx, cy, cw, ch] = CELL[cell];
    const out = side || Math.sign(at[0]) || 1;
    p.set(...at);
    const step = long / segs;
    lay(segs, cols, (i, j) => {
      const s = i / segs;
      if (j === 0) {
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
      }
      const q = (j / cols) * 2 - 1;
      const m = Math.abs(q);
      const v = p.clone().addScaledVector(S, q * wide * 0.5 * Math.cos(fold)).addScaledVector(N, (m * Math.sin(fold) - curl * m * m + wave * m * Math.sin(s * 15 + q * 2 + seed)) * wide * 0.5);
      if (!loosed) keep(v, out);
      position.push(v.x, v.y, v.z);
      const u = flip ? 1 - j / cols : j / cols;
      uv.push((cx + 1.5 + u * (cw - 3)) / LEAVES[0], 1 - (cy + 1.5 + (1 - s) * (ch - 3)) / LEAVES[1]);
      const dim = foot + (1 - foot) * smooth(0, 0.6, s);
      color.push(tint[0] * dim, tint[1] * dim, tint[2] * dim);
      loose.push(stir * s * s * Math.min(1.6, long * 1.6));
    });
  };
  // A stalk along points, thinning from r0 to r1, tinted over pale fibres.
  const stalk = (points, r0, r1, tint, sides = 5, segs = points.length * 2, side = 0) => {
    const curve = new THREE.CatmullRomCurve3(points.map((q) => V(...q)));
    const out = side || Math.sign(points[0][0]) || 1;
    const [cx, cy, cw, ch] = CELL.fibre;
    const c = V(0, 0, 0);
    lay(segs, sides, (i, j) => {
      const s = i / segs;
      if (j === 0) {
        curve.getPoint(s, c);
        curve.getTangent(s, T);
        S.crossVectors(T, Math.abs(T.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0)).normalize();
        N.crossVectors(S, T);
      }
      const a = (j / sides) * (sides === 2 ? Math.PI : TAU);   // two sides: a half round, seen from either
      const r = r0 + (r1 - r0) * s;
      const v = c.clone().addScaledVector(S, Math.cos(a) * r).addScaledVector(N, Math.sin(a) * r);
      keep(v, out);
      position.push(v.x, v.y, v.z);
      uv.push((cx + 2 + ((s * 2.99) % 1) * (cw - 4)) / LEAVES[0], 1 - (cy + 2 + (j / sides) * (ch - 4)) / LEAVES[1]);
      color.push(...tint);
      loose.push(0);
    });
    return curve;
  };
  const done = () => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('loose', new THREE.Float32BufferAttribute(loose, 1));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  };
  return { leaf, stalk, done };
}

///////////////
// The room
///////////////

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

export function build(ctx) {
  const { room, half, deep, tall, c, mats, plain } = ctx;
  const r = dice(77);
  const day = daylight(ctx);
  const light = lighting(ctx, {
    lamps: [
      { at: [0.5, 2.4, -4.2], color: '#FFC27C', power: 1.0, reach: 2.4 },
      { at: [0, 2.55, -2.65], color: '#FFA850', power: 1.0, reach: 1.1 },
      { at: [0, 2.2, -1.0], color: '#FF9A48', power: 0.45, reach: 1.2 },
      { at: [-1.62, 1.15, -2.75], color: '#38E0C6', power: 0.9, reach: 0.4 },
    ],
    sky: '#74868C',
    bounce: '#332C1A',
  });
  const lit = (material, how) => light(day.sunlit(material, how));
  const soft = (color, o = {}) => std(color, { flat: false, ...o });

  // What it is made of.
  const iron = lit(metal(soft('#F6F5F0', { rough: 0.38, side: THREE.DoubleSide, emissive: '#1C2022' }), { grime: 0.42, chips: 0.04, bare: '#7A4426', bareMetal: 0.1, bareRough: 0.9, dirt: '#5C5C3A' }));
  const lace = lit(soft('#F2F0E8', { rough: 0.5, emissive: '#1C2022', side: THREE.DoubleSide }));
  lace.map = tiling(lacePicture(), 0.64, 0.16);
  lace.alphaTest = 0.5;
  const brick = lit(soft('#DCD2CA', { rough: 0.88 }));
  brick.map = tiling(brickPicture(512, false), 0.92);
  brick.bumpMap = tiling(brickPicture(plain ? 64 : 512, true), 0.92);
  brick.bumpScale = 2.4;
  const path = lit(soft('#FFFFFF', { rough: 0.72 }), { wet: true });
  path.map = tiling(pathPicture(768, false), 1.7);
  path.bumpMap = tiling(pathPicture(plain ? 64 : 512, true), 1.7);
  path.bumpScale = 4;
  const clayMap = clayPicture();
  const clays = ['#FFFFFF', '#E8C8B0', '#C8A08C'].map((tint) => {
    const clay = lit(soft(tint, { rough: 0.8 }));
    clay.map = clayMap;
    clay.bumpMap = clayMap;
    clay.bumpScale = 1.2;
    return clay;
  });
  const glazed = lit(soft('#1E6E72', { rough: 0.16 }));
  const stone = lit(bone(soft('#B4A98C', { rough: 0.85 }), { scale: 5, relief: 0.7, grime: 0.85, dirt: '#3A4020' }));
  const earth = lit(soft('#FFFFFF', { rough: 0.95 }));
  earth.map = tiling(earthPicture(), 0.5);
  earth.bumpMap = earth.map;
  earth.bumpScale = 6;
  const lead = lit(metal(soft('#A8B0B0', { rough: 0.5, metal: 0.25, emissive: '#1C2224' }), { grime: 0.5 }));
  const wood = lit(soft('#FFFFFF', { rough: 0.7 }));
  wood.map = tiling(woodPicture(), 0.7);
  const copper = lit(metal(soft('#C87848', { rough: 0.3, metal: 0.85 }), { grime: 0.5, dirt: '#2E5A4A' }));
  const brass = lit(metal(soft('#D0A050', { rough: 0.3, metal: 0.85 })));
  const jar = lit(soft('#E8F2EA', { rough: 0.06, opacity: 0.12, side: THREE.DoubleSide }));
  jar.depthWrite = false;
  const leafMap = leafPicture();
  const leafy = lit(soft('#FFFFFF', { rough: 0.46, side: THREE.DoubleSide }), { through: 1, sway: true, alien: true });
  leafy.map = leafMap;
  leafy.vertexColors = true;
  leafy.alphaTest = 0.5;
  const coralSkin = lit(bone(soft('#8C7058', { rough: 0.8 })));

  const pile = heap(room);
  const dark = shadows(room);

  // The floor and the wall the door is in; everything else is glass over low brick.
  shell(ctx, { floor: path, ceiling: null, sides: null, back: null, front: brick, throat: iron });
  const long = deep - FRONT;
  const mid = -(FRONT + deep) / 2;
  // The panes: the back wall, the two sides and the vault, their uv counting panes.
  const pane = (geometry, map) => {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i += 1) uv.setXY(i, ...map(position.getX(i), position.getY(i), position.getZ(i)));
    return geometry;
  };
  const glazing = heap(room);
  for (const [y0, y1, from, step] of [[0, 2.748, -SILL / 0.547 + 8, 0.547], [2.748, tall, 12, 1.2]]) glazing.put(day.glass, pane(new THREE.PlaneGeometry(half * 2, y1 - y0).translate(0, (y0 + y1) / 2, -deep - 0.01), (x, y) => [x / BAR + 20, from + (y - y0) / step]), [0, 0, 0]);
  for (const s of [-1, 1]) for (const [y0, y1, from, step] of [[0, 1.654, 8 - SILL / 1.094, 1.094], [1.654, SPRING, 9, 0.547]]) glazing.put(day.glass, pane(new THREE.PlaneGeometry(long, y1 - y0).rotateY((-s * Math.PI) / 2).translate(s * (half + 0.01), (y0 + y1) / 2, mid), (x, y, z) => [(z + 0.56) / 0.34833 + 40 + s * 20, from + (y - y0) / step]), [0, 0, 0]);
  const bow = 18;
  const over = Array.from({ length: bow + 1 }, (_, k) => { const a = Math.PI * (1 - k / bow); const x = Math.cos(a) * half; return [x, vault(x, half)]; });
  const roof = new THREE.PlaneGeometry(1, 1, bow, 1);
  for (let i = 0; i < roof.attributes.position.count; i += 1) {
    const k = i % (bow + 1);
    const z = i > bow ? -deep : -FRONT;
    roof.attributes.position.setXYZ(i, over[k][0], over[k][1] + 0.01, z);
    roof.attributes.uv.setXY(i, (k / bow) * 6 + 60, (z + 0.56) / 0.34833 + 30);
  }
  glazing.put(day.glass, roof, [0, 0, 0]);
  glazing.done();

  // Low brick walls under the glass, capped in stone.
  block(pile, brick, [0, SILL / 2 - 0.03, -deep + 0.07], [half * 2, SILL - 0.06, 0.14], 'blrt');
  pile.put(stone, coping(half * 2, 0.2, 0.07), [0, SILL - 0.065, -deep + 0.08], [0, Math.PI / 2, 0]);
  for (const s of [-1, 1]) {
    block(pile, brick, [s * (half - 0.05), SILL / 2 - 0.03, mid], [0.1, SILL - 0.06, long], 'fbt' + (s > 0 ? 'r' : 'l'));
    pile.put(stone, coping(long, 0.16, 0.07), [s * (half - 0.06), SILL - 0.065, mid]);
  }

  ///////////////
  // Ironwork
  ///////////////
  const rib = (z, drop, steps = 14) => Array.from({ length: steps + 1 }, (_, k) => {
    const a = Math.PI * (1 - k / steps);
    return V(Math.cos(a) * (half - drop), SPRING + Math.sin(a) * (1.44 - drop), z);
  });
  const bend = (points, wide, thick, faces) => pile.put(iron, strap(points, ACROSS, wide, thick, faces), [0, 0, 0]);
  const beam = (at, size) => pile.put(iron, new THREE.BoxGeometry(...size), at);
  const upright = (at, size) => block(pile, iron, at, size, 'tb');
  RIBS.forEach((z) => {
    bend(rib(z, 0.05), 0.035, 0.1, 3);
    bend(rib(z, 0.11), 0.085, 0.016, 3);
  });
  // The ridge and the long bars of the vault, on the pane lines.
  beam([0, SPRING + 1.4, mid], [0.06, 0.08, long]);
  for (const k of [1, 2]) for (const s of [-1, 1]) {
    const a = (k * Math.PI) / 6;
    beam([s * Math.sin(a) * (half - 0.03), SPRING + Math.cos(a) * 1.41, mid], k === 1 ? [0.045, 0.045, long] : [0.035, 0.05, long]);
  }
  for (const s of [-1, 1]) {
    const x = s * (half - 0.05);
    // The eaves: a gutter beam, its lace hung beneath.
    beam([x, SPRING, mid], [0.12, 0.05, long]);
    beam([x - s * 0.02, SPRING - 0.045, mid], [0.07, 0.04, long]);
    pile.put(lace, panel(long, 0.16).rotateY((-s * Math.PI) / 2), [x - s * 0.02, SPRING - 0.145, mid]);
    beam([s * (half - 0.015), 1.654, mid], [0.03, 0.028, long]);
    // Turned columns under the ribs, a scrolled bracket from each to its rib.
    for (const k of [0, 1, 2, 3, 4]) {
      const whole = k > 0 && k < 4;
      if (!whole) {
        beam([s * (half - 0.05), (SILL + SPRING) / 2, RIBS[k]], [0.08, SPRING - SILL, 0.07]);
        continue;
      }
      const shaft = [[0.062, 0], [0.06, 0.06], [0.032, 0.12], [0.027, 0.78], [0.044, 0.82], [0.027, 0.86], [0.026, 1.42], [0.07, 1.6]];
      pile.put(iron, turned(shaft, 6), [s * (half - 0.09), SILL, RIBS[k]]);
      const hand = (points) => (s > 0 ? points.map((p) => V(-p.x, p.y, p.z)) : points);
      const x0 = -(half - 0.12);
      bend(hand([V(x0, 1.72, RIBS[k]), V(x0 + 0.05, 1.98, RIBS[k]), V(x0 + 0.17, 2.24, RIBS[k]), V(x0 + 0.36, 2.52, RIBS[k]), V(x0 + 0.58, 2.8, RIBS[k])]), 0.026, 0.02, 4);
      bend(hand(scroll(x0 + 0.15, 2.52, RIBS[k], 0.15, -0.5, 1.5, 13)), 0.022, 0.015, 3);
      if (s > 0) bend(hand(scroll(x0 + 0.36, 2.83, RIBS[k], 0.09, -0.9, 1.2, 9)), 0.022, 0.013, 3);
    }
  }
  // The gable: bars, a heavy transom with lace on it, and over it the great ring.
  const back = -deep + 0.03;
  for (let k = -6; k <= 6; k += 1) {
    const x = k * BAR;
    const heavy = Math.abs(k) === 2 || Math.abs(k) === 5;
    const top = Math.abs(k) < 2 ? SPRING : vault(x, half) - 0.05;
    if (!heavy) continue;
    upright([x, (SILL + top) / 2, back + (heavy ? 0.015 : 0)], [heavy ? 0.055 : 0.02, top - SILL, heavy ? 0.07 : 0.03]);
  }
  for (const y of [SILL + 0.547, SILL + 1.094]) beam([0, y, back], [half * 2, 0.022, 0.03]);
  beam([0, SPRING, back + 0.03], [half * 2, 0.07, 0.09]);
  beam([0, SPRING - 0.05, back + 0.045], [half * 2, 0.02, 0.05]);
  pile.put(lace, panel(half * 2, 0.16), [0, SPRING - 0.14, back + 0.04]);
  beam([0, SPRING + 0.547, back], [half * 2 - 0.3, 0.02, 0.03]);
  // Its circles are a word, for whoever reads such things; coloured glass in the small ones.
  const ringAt = [0, SPRING + 0.7];
  const hoop = (x, y, radius, thick, steps, sides = 3) => pile.put(iron, new THREE.TorusGeometry(radius, thick, sides, steps), [ringAt[0] + x, ringAt[1] + y, back + 0.03]);
  hoop(0, 0, 0.6, 0.032, 30, 4);
  hoop(0, 0, 0.5, 0.013, 22);
  const words = [[-0.2, 0.17, 0.2, '#F2A238'], [0.24, 0.12, 0.14, '#2E9C94'], [0.05, -0.24, 0.17, '#E88A2C'], [-0.32, -0.14, 0.1, '#3AA89E'], [0.3, -0.15, 0.085, '#F6C25A'], [0.04, 0.02, 0.07, '#D8502E']];
  for (const [x, y, radius, ink] of words) {
    hoop(x, y, radius, 0.015, 13);
    if (radius > 0.12) hoop(x + radius * 0.25, y + radius * 0.2, radius * 0.42, 0.009, 9);
    const stained = basic(ink, { opacity: 0.72, depthWrite: false });
    pile.put(stained, new THREE.CircleGeometry(radius, 18), [ringAt[0] + x, ringAt[1] + y, back + 0.015]);
  }
  for (const [x0, y0, x1, y1] of [[-0.6, 0, -0.41, -0.08], [0.6, 0, 0.375, -0.12], [0, 0.6, -0.1, 0.35], [0.1, 0.05, 0.13, 0.05], [0.2, -0.3, 0.42, -0.43], [-0.42, -0.25, -0.46, -0.38]]) bend([V(x0, ringAt[1] + y0, back + 0.03), V(x1, ringAt[1] + y1, back + 0.03)], 0.016, 0.016, 4);
  for (const s of [-1, 1]) bend(scroll(s * 0.95, SPRING + 0.27, back + 0.03, 0.2, s > 0 ? 0.6 : Math.PI - 0.6, s * 1.6, 15), 0.022, 0.016, 3);

  ///////////////
  // Beds, basin, staging, bench
  ///////////////
  const BED = 0.42;
  const bed = (s, z0, z1) => {
    const [zm, zl] = [(z0 + z1) / 2, z0 - z1];
    block(pile, brick, [s * 1.27, BED / 2 - 0.03, zm], [0.18, BED - 0.06, zl], 'fbt');
    block(pile, brick, [s * 1.73, BED / 2 - 0.03, z0 - 0.08], [1.1, BED - 0.06, 0.16], 'blrt');
    pile.put(stone, coping(zl + 0.05, 0.24, 0.065), [s * 1.27, BED - 0.065, zm]);
    pile.put(stone, coping(0.95, 0.22, 0.065), [s * 1.84, BED - 0.066, z0 - 0.08], [0, Math.PI / 2, 0]);
    const soil = new THREE.PlaneGeometry(0.96, zl - 0.1, 3, 5).rotateX(-Math.PI / 2);
    const { position, uv } = soil.attributes;
    for (let i = 0; i < position.count; i += 1) {
      uv.setXY(i, position.getX(i), position.getZ(i));
      position.setY(i, 0.03 * Math.sin(i * 2.7) + 0.04 * (1 - Math.abs(position.getX(i)) / 0.5));
    }
    soil.computeVertexNormals();
    pile.put(earth, soil, [s * 1.82, BED - 0.055, zm - 0.05]);
    dark.put(s * 1.12, zm, 0.34, zl + 0.3);
    dark.put(s * 1.7, z0 + 0.06, 1.3, 0.3);
  };
  bed(-1, -1.42, -deep);
  bed(1, -3.5, -deep);

  // A clay pot, its rim rolled and its earth in it, turned to its own height and width.
  const pot = (x, y, z, wide, high, skin = clays[Math.floor(r(0, 2.99))], sides = 8) => {
    const w = wide / 2;
    pile.put(skin, turned([[w * 0.66, 0], [w * 0.9, high * 0.74], [w * 1.05, high * 0.76], [w * 1.08, high], [w * 0.88, high * 0.88]], sides), [x, y, z], [0, r(0, TAU), 0]);
    pile.put(earth, new THREE.CircleGeometry(w * 0.9, 7).rotateX(-Math.PI / 2), [x, y + high * 0.88, z]);
    if (y < 0.1) dark.put(x, z, wide * 1.9, wide * 1.9);
    return [x, y + high * 0.86, z];
  };

  // The basin: a turned stone bowl on its foot, against a carved stone with a spout in it.
  const POOL = [0, -4.2];
  pile.put(stone, turned([[0.34, 0], [0.34, 0.06], [0.24, 0.1], [0.21, 0.2], [0.31, 0.27], [0.44, 0.37], [0.47, 0.47], [0.5, 0.49], [0.5, 0.54], [0.415, 0.545], [0.405, 0.46]], 24), [POOL[0], 0, POOL[1]]);
  dark.put(POOL[0], POOL[1], 1.35, 1.25);
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.41, 26).rotateX(-Math.PI / 2), day.water);
  water.position.set(POOL[0], 0.5, POOL[1]);
  day.water.uniforms.falls.value.set(0, -4.4);
  room.add(water);
  block(pile, stone, [0, 0.52, -deep + 0.13], [0.74, 1.04, 0.2], 'bt');
  pile.put(stone, coping(0.86, 0.28, 0.075), [0, 1.04, -deep + 0.13], [0, Math.PI / 2, 0]);
  const seal = -deep + 0.235;
  pile.put(stone, new THREE.TorusGeometry(0.21, 0.022, 4, 22), [0, 0.8, seal]);
  for (const [x, y, q] of [[-0.09, 0.08, 0.07], [0.1, 0.05, 0.05], [0.06, -0.12, 0.06], [-0.1, -0.09, 0.04]]) pile.put(stone, new THREE.TorusGeometry(q, 0.012, 3, 11), [x, 0.8 + y, seal]);
  pile.put(brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.8, seal), V(0, 0.815, seal + 0.08), V(0, 0.8, -4.44), V(0, 0.755, -4.4)]), 8, 0.017, 7), [0, 0, 0]);
  pile.put(brass, turned([[0.05, 0], [0.045, 0.015], [0.02, 0.03]], 10), [0, 0.8, seal], [Math.PI / 2, 0, 0]);
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.009, 5, 3).scale(1, 1.7, 1), basic('#FFF0D0'));
  drop.position.set(0, 0.74, -4.4);
  room.add(drop);

  // Staging along the right wall: three steps of slats on iron.
  const STEPS = [[1.36, 0.44], [1.72, 0.8], [2.06, 1.16]];
  const [st0, st1] = [-1.36, -3.36];
  for (const [x, y] of STEPS) {
    for (const k of [-1, 0, 1]) pile.put(wood, pane(new THREE.BoxGeometry(0.088, 0.026, st0 - st1), (px, py, pz) => [pz, px + py + k * 0.21]), [x + k * 0.103, y - 0.013, (st0 + st1) / 2]);
    beam([x - 0.16, y - 0.045, (st0 + st1) / 2], [0.018, 0.04, st0 - st1]);
  }
  for (const z of [-1.5, -2.36, -3.22]) {
    for (const [x, y] of STEPS) beam([x - 0.15, y / 2, z], [0.024, y, 0.024]);
    for (const [k, [x, y]] of STEPS.entries()) if (k && z !== -2.36) bend(scroll(x - 0.27, y - 0.12, z, 0.1, Math.PI * 0.5, -1.3, 9), 0.016, 0.012, 3);
  }
  dark.put(1.72, (st0 + st1) / 2, 1.3, 2.5);

  // The potting bench beside the door, and a shelf over it.
  const top = 0.88;
  const bz = -0.86;
  for (const k of [-1, 0, 1]) pile.put(wood, pane(new THREE.BoxGeometry(1.06, 0.04, 0.165), (px, py, pz) => [px, pz + py + k * 0.17]), [1.72, top - 0.02, bz + k * 0.17]);
  pile.put(wood, pane(new THREE.BoxGeometry(1.0, 0.09, 0.03), (px, py) => [px, py]), [1.72, top - 0.085, bz - 0.22]);
  pile.put(wood, pane(new THREE.BoxGeometry(1.0, 0.025, 0.42), (px, py, pz) => [px, pz]), [1.72, 0.24, bz]);
  for (const x of [1.25, 2.19]) for (const z of [bz - 0.2, bz + 0.2]) pile.put(wood, turned([[0.03, 0], [0.034, 0.12], [0.022, 0.15], [0.036, 0.52], [0.022, 0.6], [0.036, 0.63], [0.036, 0.85]], 5), [x, 0, z]);
  pile.put(wood, pane(new THREE.BoxGeometry(0.98, 0.028, 0.18), (px, py, pz) => [px, pz]), [1.72, 1.5, -FRONT - 0.1]);
  for (const x of [1.36, 2.08]) pile.put(iron, strap(scroll(0, 0, 0, 0.075, Math.PI * 0.5, 1.3, 8), ACROSS, 0.016, 0.012, 3), [x, 1.41, -FRONT - 0.09], [0, Math.PI / 2, 0]);
  dark.put(1.72, bz, 1.4, 0.8);

  // The watering can: a copper body, its long spout and rose, its two handles.
  const can = [1.42, top, bz + 0.02];
  pile.put(copper, turned([[0.085, 0], [0.09, 0.01], [0.088, 0.02], [0.082, 0.15], [0.087, 0.155], [0.05, 0.185], [0.05, 0.2]], 12), can);
  pile.put(copper, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.07, 0.04, 0), V(-0.16, 0.09, 0), V(-0.25, 0.22, 0)]), 5, 0.013, 5), can, [0, 0.5, 0]);
  pile.put(copper, turned([[0.012, 0], [0.036, 0.04], [0.03, 0.048], [0, 0.052]], 10), [can[0] - 0.25 * Math.cos(0.5), can[1] + 0.215, can[2] + 0.25 * Math.sin(0.5)], [0, 0.5, 0.75]);
  pile.put(copper, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0.08, 0.03, 0), V(0.16, 0.08, 0), V(0.13, 0.24, 0), V(0, 0.27, 0), V(-0.04, 0.19, 0)]), 9, 0.009, 4), can, [0, 0.5, 0]);
  // A jar of jelly babies, for whoever is working.
  const sweets = [1.95, top, bz + 0.03];
  pile.put(jar, turned([[0.055, 0], [0.06, 0.01], [0.06, 0.12], [0.045, 0.145], [0.045, 0.16]], 9), sweets);
  pile.put(brass, turned([[0.048, 0], [0.05, 0.022], [0.0, 0.028]], 9), [sweets[0], top + 0.155, sweets[2]]);
  const sugars = ['#D8323C', '#E8A020', '#4C9A3C', '#D86AA0', '#5A3A8C'].map((ink) => lit(soft(ink, { rough: 0.5, emissive: ink, ei: 0.08 })));
  for (let k = 0; k < 14; k += 1) {
    const a = k * 2.4;
    pile.put(sugars[k % 5], new THREE.OctahedronGeometry(0.017, 0), [sweets[0] + Math.cos(a) * 0.036 * ((k % 3) / 2 + 0.2), top + 0.018 + Math.floor(k / 3) * 0.02, sweets[2] + Math.sin(a) * 0.036 * ((k % 3) / 2 + 0.2)], [k, k * 2, 0], [0.9, 1.4, 0.8]);
  }
  // Spare pots in a leaning stack, a trowel, a ball of twine.
  for (let k = 0; k < 4; k += 1) pile.put(clays[k % 3], turned(k < 3 ? [[0.055, 0.076], [0.06, 0.1], [0.05, 0.102]] : [[0.05, 0.075], [0.058, 0.076], [0.06, 0.1], [0.05, 0.102], [0.036, 0.02]], 9), [1.72 + k * 0.004, top + k * 0.028, bz - 0.1], [0.02 * k, k, 0.03]);
  pile.put(copper, new THREE.SphereGeometry(0.05, 8, 5, 0, TAU, 0, Math.PI / 2).scale(0.75, 0.3, 1.5), [1.74, top + 0.004, bz + 0.13], [0, 1.1, 0]);
  pile.put(wood, new THREE.CylinderGeometry(0.012, 0.015, 0.11, 7).rotateX(Math.PI / 2), [1.74 - 0.13, top + 0.016, bz + 0.06], [0, 1.1, 0]);
  pile.put(wood, new THREE.SphereGeometry(0.036, 7, 5), [1.86, top + 0.034, bz - 0.12]);

  // The ship shows through at the door's end: her roundels in the brick, her coral up the corner.
  for (const [x, y, d] of [[-1.42, 2.5, 0.34], [1.42, 2.5, 0.34], [0, 3.1, 0.3], [-1.06, 1.72, 0.26]]) {
    const { frame, lens } = roundel(d);
    pile.put(mats.fins, frame, [x, y, -FRONT - 0.002], [0, Math.PI, 0]);
    pile.put(mats.lens, lens, [x, y, -FRONT - 0.002], [0, Math.PI, 0]);
  }
  coral(room, [[-2.0, -0.05, -0.98], [-1.98, 0.7, -0.86], [-2.08, 1.5, -0.74], [-1.9, 2.25, -0.68], [-1.3, 2.86, -0.64], [-0.5, 3.24, -0.6]], 0.15, 0.045, coralSkin, 15, 8, 3);
  coral(room, [[-2.05, 1.35, -0.78], [-2.12, 1.9, -1.0], [-2.02, 2.5, -1.3], [-1.75, 2.86, -1.62]], 0.075, 0.025, coralSkin, 8, 6, 8);
  dark.put(-1.98, -0.95, 0.8, 0.8);
  // The door's surround.
  for (const s of [-1, 1]) {
    beam([s * (c.w / 2 + 0.065), c.t / 2, -FRONT - 0.02], [0.13, c.t, 0.04]);
    beam([s * (c.w / 2 + 0.02), c.t / 2, -FRONT - 0.035], [0.03, c.t, 0.06]);
  }
  beam([0, c.t + 0.07, -FRONT - 0.025], [c.w + 0.3, 0.14, 0.05]);
  beam([0, c.t + 0.155, -FRONT - 0.045], [c.w + 0.4, 0.035, 0.1]);

  ///////////////
  // What grows
  ///////////////
  const green = growth(room, leafy, { half });
  const { leaf, stalk } = green;
  const hue = (k = 1) => { const v = r(0.78, 1.12) * k; return [v * r(0.88, 1.16), v, v * r(0.8, 1.05)]; };
  const fern = (at, n, long, cell = 'fern', k = 1, side = 0) => {
    for (let q = 0; q < n; q += 1) leaf({ at, side, yaw: (q / n) * TAU + r(-0.3, 0.3), rise: q % 3 === 2 ? r(1.2, 1.45) : r(0.5, 1.1), bend: r(1.3, 2.1), long: long * r(0.72, 1.1), wide: long * r(0.32, 0.42), segs: long > 0.45 ? 5 : 3, cell, tint: hue(k), fold: 0.12, curl: 0.22, swerve: r(-0.5, 0.5), roll: r(-0.25, 0.25), foot: 0.35, flip: q % 2 > 0 });
  };
  // Leaves on stalks of their own from one crown: angel wings, prayer plants, Swiss cheese plant.
  const crown = (at, n, { reach, high, long, wide, cell, tint = 1, stem = [0.42, 0.5, 0.24], segs = 3, cols = 2, side = 0, arc = [0, TAU], sag = 0.95 }) => {
    for (let q = 0; q < n; q += 1) {
      const yaw = arc[0] + ((q + r(0.1, 0.9)) / n) * (arc[1] - arc[0]);
      const out = reach * r(0.45, 1.1);
      const up = high * r(0.55, 1.1);
      const end = [at[0] + Math.sin(yaw) * out, at[1] + up, at[2] + Math.cos(yaw) * out];
      stalk([at, [at[0] + Math.sin(yaw) * out * 0.35, at[1] + up * 0.66, at[2] + Math.cos(yaw) * out * 0.35], end], 0.007 + long * 0.012, 0.005 + long * 0.006, stem, 2, 2, side);
      leaf({ at: end, side, yaw: yaw + r(-0.3, 0.3), rise: r(-0.1, 0.45), bend: sag * r(0.7, 1.3), long: long * r(0.75, 1.1), wide: wide * r(0.8, 1.1), segs, cols, cell, tint: hue(tint), fold: 0.2, curl: 0.18, roll: r(-0.3, 0.3), wave: 0.06, seed: q, foot: 0.7 });
    }
  };

  // Left. The banana: a sheathed stem, its great leaves torn by a hundred summers, and its fruit.
  const trunk = [-1.86, 0.36, -3.55];
  stalk([trunk, [-1.84, 1.0, -3.52], [-1.78, 1.75, -3.46]], 0.1, 0.055, [0.28, 0.33, 0.14], 8, 5);
  for (const [yaw, rise, bow_, len] of [[0.5, 1.12, 1.95, 1.6], [1.8, 1.02, 1.75, 1.5], [2.75, 1.2, 1.7, 1.25], [-0.25, 1.15, 1.7, 1.45], [3.9, 1.2, 1.6, 1.0], [1.2, 1.38, 1.5, 1.5], [5.0, 1.25, 1.9, 0.95], [1.05, 0.62, 1.6, 1.15]]) leaf({ at: [-1.78, 1.7, -3.46], yaw, rise, bend: bow_, long: len, wide: 0.4, segs: 7, cols: 4, cell: r() < 0.4 ? 'banana' : 'torn', tint: hue(0.95), fold: 0.42, curl: 0.5, wave: 0.07, seed: yaw, roll: r(-0.25, 0.25), swerve: r(-0.25, 0.25), foot: 0.6, flip: r() < 0.5, side: -1 });
  stalk([[-1.76, 1.72, -3.44], [-1.62, 1.86, -3.3], [-1.5, 1.74, -3.2], [-1.48, 1.42, -3.17]], 0.022, 0.016, [0.4, 0.5, 0.2], 4, 6);
  const ripe = lit(soft('#E8BC34', { rough: 0.45, emissive: '#6A4A08', ei: 0.35 }));
  for (let k = 0; k < 11; k += 1) {
    const a = k * 1.27 + Math.floor(k / 5) * 0.5;
    const y = 1.67 - Math.floor(k / 5) * 0.06;
    const o = 0.042;
    const hand = [-1.485, y, -3.185];
    pile.put(ripe, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(Math.sin(a) * 0.015, -0.01, Math.cos(a) * 0.015), V(Math.sin(a) * o * 1.7, 0.0, Math.cos(a) * o * 1.7), V(Math.sin(a) * o * 1.35, 0.1, Math.cos(a) * o * 1.35)), 3, 0.016, 4), hand);
  }
  leaf({ at: [-1.48, 1.44, -3.17], yaw: 0.7, rise: -1.45, bend: 0, long: 0.17, wide: 0.12, segs: 3, cell: 'petal', tint: [0.5, 0.1, 0.2], fold: -0.7, foot: 1 });
  leaf({ at: [-1.48, 1.44, -3.17], yaw: 3.8, rise: -1.45, bend: 0, long: 0.17, wide: 0.12, segs: 3, cell: 'petal', tint: [0.4, 0.08, 0.2], fold: -0.7, foot: 1 });
  leaf({ at: [-1.62, 0.36, -3.95], yaw: 0.6, rise: 1.35, bend: 0.8, long: 1.0, wide: 0.3, segs: 7, cols: 4, cell: 'banana', tint: hue(1.15), fold: 0.3, curl: 0.2 });
  leaf({ at: [-1.62, 0.36, -3.95], yaw: 2.2, rise: 1.3, bend: 1.0, long: 0.85, wide: 0.27, segs: 7, cols: 4, cell: 'torn', tint: hue(1.15), fold: 0.3, curl: 0.2 });
  // The Swiss cheese plant up the first column, ferns at the bed's end, angel wings along its edge.
  stalk([[-2.02, 0.36, -1.98], [-2.08, 1.0, -1.72], [-2.06, 1.75, -1.62]], 0.022, 0.014, [0.34, 0.36, 0.2], 4, 5);
  crown([-2.05, 0.95, -1.75], 5, { reach: 0.42, high: 0.3, long: 0.42, wide: 0.44, cell: 'monstera', segs: 4, cols: 4, arc: [0.1, 2.9], sag: 1.1 });
  crown([-2.06, 1.55, -1.65], 5, { reach: 0.4, high: 0.32, long: 0.4, wide: 0.42, cell: 'monstera', segs: 4, cols: 4, arc: [-0.2, 2.8], sag: 1.1, tint: 1.1 });
  fern([-1.6, 0.42, -1.82], 11, 0.62, 'boston');
  crown([-1.52, 0.38, -2.42], 9, { reach: 0.2, high: 0.36, long: 0.26, wide: 0.24, cell: 'caladium', tint: 0.74, stem: [0.42, 0.2, 0.18] });
  crown([-1.45, 0.38, -3.12], 8, { reach: 0.14, high: 0.2, long: 0.26, wide: 0.17, cell: 'calathea', tint: 1.05 });
  fern([-1.52, 0.4, -4.35], 9, 0.6, 'fern', 0.95);

  // In the shade behind the angel wings, something from a darker world: near-black blades, and
  // bells that breathe with light.
  const bells = lit(soft('#0E4A4C', { rough: 0.25, emissive: '#FFFFFF', side: THREE.DoubleSide }));
  bells.emissiveMap = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, ink] of [[0, '#0A4A58'], [0.45, '#0E8C8C'], [0.8, '#4CE8CC'], [1, '#E4FFF2']]) g.addColorStop(at, ink);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(4,50,64,0.5)';
    for (let k = 0; k < 6; k += 1) pen.fillRect((k * w) / 6, 0, 2.5, h * 0.92);
  });
  const night = [-1.86, 0.38, -2.72];
  for (let q = 0; q < 9; q += 1) leaf({ at: night, yaw: q * 0.72 + 0.2, rise: r(1.0, 1.35), bend: r(0.9, 1.7), long: r(0.6, 0.95), wide: 0.13, segs: 6, cell: 'alien', fold: 0.3, foot: 1 });
  const bell = turned([[0.036, 0], [0.025, 0.02], [0.02, 0.043], [0.003, 0.052]], 6);
  for (const [dx, y, dz] of [[0.52, 1.16, 0.12], [0.3, 1.34, -0.26], [0.42, 0.98, 0.42], [0.06, 1.42, 0.2]]) {
    const curve = stalk([night, [night[0] + dx * 0.25, 0.38 + (y - 0.38) * 0.75, night[2] + dz * 0.25], [night[0] + dx * 0.7, y, night[2] + dz * 0.7], [night[0] + dx, y - 0.14, night[2] + dz]], 0.008, 0.003, [0.12, 0.3, 0.3], 3, 6);
    for (const u of [0.74, 1]) {
      const p = curve.getPoint(u);
      pile.put(bells, bell, [p.x, p.y - 0.055, p.z], [r(-0.2, 0.2), r(0, 3), r(-0.2, 0.2)], [1.75 - u * 0.4, 1.75 - u * 0.4, 1.75 - u * 0.4]);
    }
  }

  // Right, behind the basin's corner: a palm on a ringed trunk, ferns under it.
  stalk([[1.92, 0.34, -4.3], [1.9, 0.8, -4.28], [1.84, 1.3, -4.2]], 0.075, 0.05, [0.36, 0.27, 0.17], 7, 6);
  for (let q = 0; q < 10; q += 1) leaf({ at: [1.84, 1.28, -4.2], side: 1, yaw: q * 2.4 - 0.9, rise: r(0.95, 1.45), bend: r(1.2, 1.9), long: r(1.15, 1.5), wide: r(0.56, 0.7), segs: 6, cols: 4, cell: 'palm', tint: hue(0.92), fold: 0.36, curl: 0.42, roll: r(-0.3, 0.3), swerve: r(-0.2, 0.2), foot: 0.7, flip: q % 2 > 0 });
  fern([1.5, 0.4, -4.45], 10, 0.6, 'boston', 1.05);
  crown([1.98, 0.38, -3.72], 7, { reach: 0.26, high: 0.55, long: 0.3, wide: 0.27, cell: 'caladium', tint: 0.74, stem: [0.42, 0.2, 0.18] });
  fern([1.42, 0.38, -3.66], 7, 0.4, 'fern', 0.9);

  // On the staging, a pot of everything.
  const [low, middle, high] = STEPS;
  const orchids = (at, turns, k) => {
    for (let q = 0; q < 4; q += 1) leaf({ at, yaw: q * 1.6 + 0.4, rise: 0.75, bend: 1.3, long: 0.2, wide: 0.075, segs: 3, cell: 'banana', tint: [0.8, 0.95, 0.8], fold: 0.3 });
    for (const turn of turns) {
      const out = [Math.sin(turn), Math.cos(turn)];
      const curve = stalk([at, [at[0] + out[0] * 0.03, at[1] + 0.26, at[2] + out[1] * 0.03], [at[0] + out[0] * 0.15, at[1] + 0.42, at[2] + out[1] * 0.15], [at[0] + out[0] * 0.32, at[1] + 0.36, at[2] + out[1] * 0.32]], 0.005, 0.003, [0.42, 0.42, 0.22], 3, 6);
      for (let q = 0; q < 6; q += 1) {
        const p = curve.getPoint(0.55 + q * 0.09);
        const yaw = -Math.PI / 2 + r(-0.7, 0.9);
        const s = 0.115 - q * 0.007;
        leaf({ at: [p.x + Math.sin(yaw) * 0.015, p.y - s * 0.55, p.z + Math.cos(yaw) * 0.015 + (q % 2 ? 0.02 : -0.02)], yaw: yaw + Math.PI, rise: 1.45, bend: 0.25, long: s, wide: s, segs: 2, cell: 'orchid', tint: k, fold: 0.25, foot: 1, stir: 2 });
      }
    }
  };
  orchids(pot(high[0], high[1], -2.05, 0.16, 0.15, glazed), [-1.2, -2.0], [1, 1, 1]);
  orchids(pot(middle[0], middle[1], -2.72, 0.15, 0.14), [-1.0], [1.05, 0.95, 0.62]);
  orchids(pot(high[0], high[1], -2.98, 0.16, 0.15, clays[1]), [-1.9, -1.0], [0.92, 0.74, 1.05]);
  const swords = (at, n, long) => { for (let q = 0; q < n; q += 1) leaf({ at: [at[0] + r(-0.04, 0.04), at[1], at[2] + r(-0.04, 0.04)], yaw: q * 1.9, rise: r(1.3, 1.52), bend: r(-0.1, 0.25), long: long * r(0.6, 1.1), wide: 0.062, segs: 3, cell: 'sword', tint: hue(1.05), fold: 0.35, swerve: r(-0.9, 0.9), foot: 0.6 }); };
  swords(pot(middle[0], middle[1], -1.52, 0.19, 0.19), 8, 0.5);
  fern(pot(high[0], high[1], -1.55, 0.19, 0.18), 9, 0.42, 'boston', 1.05);
  crown(pot(low[0], low[1], -2.92, 0.2, 0.18, glazed), 6, { reach: 0.1, high: 0.18, long: 0.17, wide: 0.16, cell: 'caladium', tint: 0.74, stem: [0.42, 0.2, 0.18] });
  fern(pot(high[0], high[1], -2.5, 0.17, 0.16), 8, 0.36, 'boston', 0.95);
  crown(pot(middle[0], middle[1], -3.18, 0.2, 0.18, clays[1]), 6, { reach: 0.14, high: 0.26, long: 0.22, wide: 0.23, cell: 'monstera', segs: 4 });
  // A stick of celery, coming on nicely.
  const stick = pot(low[0], low[1], -2.02, 0.15, 0.14, clays[1]);
  for (let q = 0; q < 5; q += 1) {
    const a = q * 1.26;
    const end = [stick[0] + Math.sin(a) * 0.05, stick[1] + r(0.2, 0.27), stick[2] + Math.cos(a) * 0.05];
    stalk([[stick[0] + Math.sin(a) * 0.012, stick[1], stick[2] + Math.cos(a) * 0.012], [stick[0] + Math.sin(a) * 0.024, stick[1] + 0.1, stick[2] + Math.cos(a) * 0.024], end], 0.012, 0.006, [0.86, 1.05, 0.55], 3, 2);
    for (let k = 0; k < 3; k += 1) leaf({ at: end, yaw: a + k * 2.1, rise: r(0.4, 1.2), bend: 0.9, long: 0.085, wide: 0.085, segs: 1, cell: 'ivyleaf', tint: [1.5, 1.5, 1.1], foot: 0.9 });
  }
  // Two seed pods kept under glass, and wisely.
  const pods = [low[0], low[1], -2.46];
  pile.put(wood, new THREE.CylinderGeometry(0.12, 0.125, 0.02, 14), [pods[0], pods[1] + 0.01, pods[2]]);
  pile.put(jar, turned([[0.105, 0], [0.105, 0.15], [0.09, 0.2], [0.05, 0.235], [0.012, 0.245], [0.012, 0.255], [0.022, 0.27], [0, 0.285]], 9), [pods[0], pods[1] + 0.02, pods[2]]);
  const husk = lit(soft('#5C6A34', { rough: 0.7 }));
  for (const s of [-1, 1]) {
    const at = [pods[0] + s * 0.012, pods[1] + 0.062, pods[2] + s * 0.045];
    pile.put(husk, new THREE.SphereGeometry(0.036, 7, 5).scale(1, 1.25, 1), at, [0.3 * s, s, 0.2]);
    for (let q = 0; q < 12; q += 1) {
      const y = 1 - (2 * (q + 0.5)) / 12;
      const a = q * 2.4;
      const d = Math.sqrt(1 - y * y);
      pile.put(husk, new THREE.ConeGeometry(0.007, 0.022, 3, 1, true), [at[0] + Math.cos(a) * d * 0.038, at[1] + y * 0.046, at[2] + Math.sin(a) * d * 0.038], [Math.sin(a) * d * 1.5, 0, -Math.cos(a) * d * 1.5 + (y < 0 ? Math.PI : 0)]);
    }
  }
  // Seedlings on the bench's shelf, a fern in the urn by the coral, pots by the basin.
  crown(pot(1.4, 1.514, -0.6, 0.12, 0.11, clays[0]), 5, { reach: 0.06, high: 0.1, long: 0.12, wide: 0.09, cell: 'calathea' });
  fern(pot(1.72, 1.514, -0.6, 0.13, 0.12, clays[2]), 9, 0.26, 'fern', 1.1);
  swords(pot(2.04, 1.514, -0.6, 0.12, 0.12, glazed), 6, 0.26);
  pile.put(stone, turned([[0.13, 0], [0.13, 0.04], [0.06, 0.08], [0.05, 0.13], [0.12, 0.2], [0.19, 0.34], [0.2, 0.44], [0.235, 0.47], [0.225, 0.5], [0.18, 0.48], [0.0, 0.45]], 9), [-1.5, 0, -0.95]);
  dark.put(-1.5, -0.95, 0.6, 0.6);
  fern([-1.5, 0.46, -0.95], 11, 0.52, 'fern', 1.05);
  fern(pot(-0.74, 0, -4.42, 0.26, 0.26), 11, 0.42, 'boston', 1);
  swords(pot(0.88, 0, -4.48, 0.26, 0.25, clays[1]), 9, 0.62);
  for (const x of [-0.27, 0.27]) for (let q = 0; q < 5; q += 1) leaf({ at: [x + r(-0.06, 0.06), 1.1, -4.62], yaw: x * 3 + r(-1.2, 1.2), rise: 0.6, bend: 2.2, long: r(0.24, 0.42), wide: 0.12, segs: 4, cell: 'ivy', tint: hue(1.05), fold: 0.2 });

  // Lead troughs on the staging, planted close.
  const trough = (x, y, z, long, cells) => {
    pile.put(lead, new THREE.CylinderGeometry(0.098, 0.078, 0.13, 4, 1, true).rotateY(Math.PI / 4).scale(1, 1, long / 0.139), [x, y + 0.065, z]);
    pile.put(earth, panel(0.13, long).rotateX(-Math.PI / 2), [x, y + 0.115, z]);
    cells.forEach(([cell, high, k], q) => leaf({ at: [x + 0.03 - q * 0.05, y + 0.1, z], yaw: -Math.PI / 2 + r(-0.12, 0.12), rise: 1.45 - q * 0.45, bend: 0.4 + q * 0.7, long: high, wide: long * 1.12, segs: 3, cols: 4, cell, tint: hue(k), curl: 0.15, wave: 0.12, seed: z, foot: 0.4, stir: 0.6 }));
  };
  trough(low[0], low[1], -1.66, 0.46, [['thicket', 0.24, 0.9], ['blooms', 0.2, 1]]);
  trough(middle[0], middle[1], -2.14, 0.5, [['maiden', 0.36, 1.05], ['maiden', 0.3, 1], ['spill', 0.24, 1]]);
  trough(low[0], low[1], -3.2, 0.28, [['maiden', 0.22, 1.1], ['blooms', 0.17, 1]]);
  // Drifts that fill the beds: tall and dark against the glass, flowers at the front, and curtains
  // that hang over the copings; more in the dark under the staging and down from the iron.
  const drift = (cell, x, y, z, yaw, wide, high, how = {}) => leaf({ at: [x, y, z], yaw, rise: 1.35, bend: 0.5, long: high, wide, segs: 2, cols: 4, cell, tint: hue(how.k ?? 0.9), fold: 0.12, curl: 0.2, wave: 0.1, seed: z * 9, foot: 0.3, stir: 0.5, flip: r() < 0.5, ...how });
  for (let q = 0; q < 5; q += 1) {
    drift('thicket', -2.16, 0.36, -1.72 - q * 0.68, Math.PI / 2, 0.9, r(0.7, 1.1), { k: 0.95, segs: 3, foot: 0.4 });
    drift(q % 2 ? 'maiden' : 'thicket', -1.78 + r(-0.08, 0.08), 0.37, -1.95 - q * 0.62, Math.PI / 2 + r(-0.4, 0.4), 0.7, r(0.34, 0.5), { k: q % 2 ? 1 : 0.85 });
    drift('blooms', -1.44, 0.38, -1.75 - q * 0.64, Math.PI / 2 + r(-0.2, 0.2), 0.62, r(0.2, 0.3), { k: 1, foot: 0.45 });
    if (q !== 1) drift('spill', -1.37, 0.43, -1.78 - q * 0.66, Math.PI / 2, 0.66, r(0.36, 0.52), { rise: 0.3, bend: 2.1, segs: 4, k: 1.02, foot: 0.75 });
  }
  for (let q = 0; q < 7; q += 1) leaf({ at: [-2.1, 0.4 + q * 0.03, -4.5], yaw: 0.2 + q * 0.42, rise: r(1.2, 1.5), bend: r(0.7, 1.5), long: r(1.3, 2.0), wide: 0.62, segs: 5, cols: 4, cell: 'palm', tint: hue(0.8), fold: 0.36, curl: 0.42, roll: r(-0.3, 0.3), foot: 0.45, flip: q % 2 > 0 });
  for (let q = 0; q < 2; q += 1) {
    drift('thicket', 2.16, 0.36, -3.82 - q * 0.62, -Math.PI / 2, 0.8, r(0.5, 0.7), { k: 0.72 });
    drift(q ? 'maiden' : 'thicket', 1.78, 0.37, -3.86 - q * 0.6, -Math.PI / 2 + 0.3, 0.7, 0.42);
    drift('blooms', 1.44, 0.38, -3.92 - q * 0.56, -Math.PI / 2 + r(-0.2, 0.2), 0.6, 0.25, { k: 1, foot: 0.45 });
    drift('spill', 1.37, 0.43, -3.86 - q * 0.62, -Math.PI / 2, 0.64, r(0.36, 0.5), { rise: 0.3, bend: 2.1, segs: 4, k: 1.02, foot: 0.75 });
  }
  drift('spill', -1.75, 0.43, -1.42, 0, 0.8, 0.42, { rise: 0.3, bend: 2.1, segs: 4, k: 1.05, foot: 0.75 });
  for (let q = 0; q < 4; q += 1) drift(q % 2 ? 'maiden' : 'thicket', 1.62 + r(-0.1, 0.1), 0, -1.6 - q * 0.52, -Math.PI / 2 + r(-0.3, 0.3), 0.7, r(0.34, 0.42), { k: 0.8 });
  for (const s of [-1, 1]) for (let q = 0; q < 2; q += 1) drift(q ? 'maiden' : 'thicket', s * (0.82 + q * 0.12), 0, -4.68 + q * 0.12, s * -0.2, 0.62, 0.6 - q * 0.2, { k: 0.85 });
  // From the iron overhead.
  for (const [x, z, yaw, wide, high] of [[-1.62, -3.0, 1.2, 0.8, 0.44], [-1.95, -1.5, 1.4, 0.8, 0.5], [1.75, -4.3, -1.2, 0.8, 0.5], [2.0, -2.5, -1.5, 0.9, 0.42], [-1.6, -4.62, 0.2, 0.8, 0.42], [1.55, -4.62, -0.2, 0.7, 0.36], [0.72, -1.6, 0.4, 0.9, 0.42], [-0.35, -2.7, 0, 0.8, 0.3], [1.35, -1.6, -1, 0.9, 0.5]]) drift('spill', x, vault(x, half) - 0.06, z, yaw, wide, high, { rise: -0.9, bend: 0.65, segs: 3, k: 1.05, foot: 0.8, stir: 1 });

  // The lilies: notched pads turned up at the rim, two open flowers.
  const pad = lit(soft('#5C7E34', { rough: 0.35, side: THREE.DoubleSide }));
  for (const [x, z, q, turn] of [[-0.2, -4.12, 0.095, 0.4], [0.18, -4.02, 0.08, 2.2], [0.24, -4.24, 0.1, 4], [-0.05, -3.92, 0.07, 5.2], [-0.27, -4.3, 0.062, 1.2], [0.02, -4.12, 0.055, 3]]) {
    const disc = new THREE.RingGeometry(q * 0.02, q, 11, 1, 0.24, TAU - 0.48).rotateX(-Math.PI / 2);
    const { position } = disc.attributes;
    for (let i = 0; i < position.count; i += 1) position.setY(i, 0.009 * (Math.hypot(position.getX(i), position.getZ(i)) / q) ** 3 + 0.003 * Math.sin(i));
    disc.computeVertexNormals();
    pile.put(pad, disc, [x, 0.504, z], [0, turn, 0]);
  }
  for (const [x, z, tint] of [[-0.16, -4.02, [1.05, 0.72, 0.86]], [0.2, -4.14, [1.05, 1.02, 0.94]]]) for (const [n, rise, len] of [[7, 0.3, 0.078], [6, 0.85, 0.066]]) for (let q = 0; q < n; q += 1) leaf({ at: [x, 0.515, z], yaw: (q / n) * TAU + rise, rise: rise - 0.25, bend: -0.7, long: len, wide: 0.036, segs: 1, cell: 'petal', tint, fold: 0.5, foot: 0.8, stir: 0, loosed: true });

  // Wisteria: up the second column, over its rib and on down the vault toward the gable.
  const runner = stalk([[-2.14, 0.4, -2.72], [-2.2, 1.0, -2.6], [-2.1, 1.6, -2.72], [-2.17, 2.15, -2.6], [-1.93, 2.86, -2.68], [-1.35, 3.24, -2.72], [-1.12, 3.32, -3.3], [-0.98, 3.4, -3.95], [-1.05, 3.34, -4.6]], 0.036, 0.012, [0.27, 0.22, 0.17], 5, 30);
  const spray = stalk([[-1.35, 3.24, -2.7], [-0.7, 3.44, -2.62], [0.05, 3.5, -2.7], [0.75, 3.42, -2.62], [1.4, 3.2, -2.68]], 0.016, 0.006, [0.32, 0.25, 0.18], 3, 12);
  const tassel = (p, k) => {
    leaf({ at: [p.x + r(-0.05, 0.05), p.y - 0.02, p.z + r(-0.06, 0.06)], yaw: r(0, TAU), rise: -1.4, bend: 0.12, long: k, wide: k * r(0.36, 0.44), segs: 3, cell: 'wisteria', tint: [r(0.9, 1.1), r(0.88, 1.02), r(0.95, 1.1)], fold: 0.75, foot: 0.85, stir: 1.8 });
    if (r() < 0.45) leaf({ at: [p.x, p.y, p.z], yaw: r(0, TAU), rise: r(-0.5, 0.4), bend: 0.9, long: r(0.24, 0.38), wide: 0.17, segs: 3, cell: 'boston', tint: hue(1.25), fold: 0.2, foot: 0.8 });
  };
  for (let q = 0; q < 22; q += 1) tassel(runner.getPoint(0.5 + (q / 22) * 0.5), r(0.28, 0.54));
  for (let q = 0; q < 14; q += 1) tassel(spray.getPoint(0.04 + q * 0.07), r(0.22, 0.4));
  // Ivy over the brick by the door, up the coral and along the eaves on the right.
  const creep = (points, n, spread, out) => {
    const curve = stalk(points, 0.008, 0.004, [0.3, 0.24, 0.16], 2, points.length * 2);
    for (let q = 0; q < n; q += 1) {
      const p = curve.getPoint(q / n);
      const s = r(0.06, 0.105);
      leaf({ at: [p.x + r(-1, 1) * spread * (out[2] ? 1 : 0.3), p.y + r(-1, 1) * spread, p.z + r(-1, 1) * spread * (out[0] ? 1 : 0.3)], yaw: Math.atan2(out[0], out[2]) + r(-0.8, 0.8), rise: r(-0.7, 0.5), bend: 0.8, long: s, wide: s, segs: 1, cell: 'ivyleaf', tint: hue(1.05), fold: 0.2, foot: 0.9, side: Math.sign(points[0][0]) });
    }
  };
  creep([[-2.22, 0.0, -0.6], [-1.8, 0.8, -0.55], [-1.6, 1.5, -0.54], [-1.72, 2.1, -0.54], [-1.2, 2.55, -0.54], [-0.72, 2.75, -0.54]], 22, 0.12, [0, 0, -1]);
  creep([[2.24, 1.0, -0.6], [2.0, 1.75, -0.54], [1.75, 2.15, -0.54], [1.9, 2.6, -0.54], [1.3, 2.95, -0.54], [0.5, 2.62, -0.56]], 18, 0.11, [0, 0, -1]);
  creep([[2.2, 1.2, -3.72], [2.22, 1.7, -3.68], [2.18, 2.2, -3.6], [2.15, 2.28, -2.9], [2.16, 2.24, -2.2], [2.15, 2.3, -1.5]], 16, 0.09, [-1, 0, 0]);
  for (const [x, y, wide, high, lean] of [[-2.0, 2.62, 0.75, 0.62, 0.15], [-1.62, 2.98, 0.8, 0.5, -0.1], [-1.0, 3.18, 0.8, 0.42, 0.1], [-1.75, 2.05, 0.8, 0.7, 0.1], [-1.45, 1.5, 0.75, 0.62, -0.1], [-1.95, 1.32, 0.7, 0.66, 0], [2.0, 2.7, 0.75, 0.55, -0.15], [1.55, 3.05, 0.8, 0.44, 0.1], [0.85, 3.3, 0.8, 0.34, 0], [2.02, 2.2, 0.5, 0.6, 0]]) leaf({ at: [x, y, -0.58 - r(0, 0.03)], yaw: Math.PI, rise: -1.42, bend: r(-0.1, 0.15), roll: 0, swerve: lean, long: high, wide, segs: 2, cols: 4, cell: 'spill', tint: hue(0.85), fold: -0.18, wave: 0.1, seed: x, foot: 0.85, stir: 0.4, flip: r() < 0.5 });
  for (let q = 0; q < 6; q += 1) leaf({ at: [2.12, 2.24, -1.4 - q * 0.38], yaw: -Math.PI / 2 + r(-0.6, 0.6), rise: 0.2, bend: 1.9, long: r(0.3, 0.62), wide: 0.15, segs: 4, cell: 'ivy', tint: hue(1.05), fold: 0.2 });
  green.done();

  // The one that watches: a stem from the right bed, and a flower with a roundel at its heart that
  // turns to whoever comes in.
  const stemTop = [1.36, 1.36, -3.62];
  const keeper = growth(room, leafy, { half });
  keeper.stalk([[1.66, 0.36, -3.9], [1.62, 0.8, -3.96], [1.42, 1.14, -3.84], stemTop], 0.026, 0.017, [0.3, 0.18, 0.28], 5, 7);
  for (const [y, yaw] of [[0.62, -1.4], [0.86, 0.6], [1.06, -2.6]]) keeper.leaf({ at: [1.6 - (y - 0.62) * 0.3, y, -3.93], yaw, rise: 0.7, bend: 1.4, long: 0.34, wide: 0.17, segs: 5, cell: 'calathea', tint: [0.9, 0.62, 1.1], fold: 0.3, curl: 0.2 });
  keeper.done();
  const head = new THREE.Group();
  head.position.set(...stemTop);
  room.add(head);
  const petals = growth(head, leafy, { free: true });
  for (const [n, len, rise, tint] of [[11, 0.17, 0.34, [0.5, 0.045, 0.05]], [9, 0.125, 0.75, [0.62, 0.17, 0.03]]]) for (let q = 0; q < n; q += 1) petals.leaf({ at: [0, 0, 0], yaw: (q / n) * TAU + rise, rise, bend: 0.7, long: len, wide: 0.08, segs: 2, cell: 'petal', tint, fold: 0.35, curl: 0.2, foot: 0.75, stir: 0.4 });
  for (let q = 0; q < 6; q += 1) petals.leaf({ at: [0, -0.02, 0], yaw: q * 1.05, rise: -0.1, bend: 0.8, long: 0.12, wide: 0.06, segs: 2, cell: 'calathea', tint: [0.8, 0.7, 1], foot: 1, stir: 0 });
  petals.done().rotation.x = Math.PI / 2;
  const eye = roundel(0.095, 0.02);
  const heart = heap(head);
  heart.put(mats.lens, eye.lens, [0, 0, 0.032]);
  heart.put(mats.fins, eye.frame, [0, 0, 0.022], [0, 0, 0], [0.78, 0.78, 0.6]);
  heart.done();

  // Hanging baskets of wire and moss, and the lantern.
  const swing = [];
  const hang = (x, z, y, fill) => {
    const group = new THREE.Group();
    const up = vault(x, half) - 0.1;
    group.position.set(x, up, z);
    room.add(group);
    const own = heap(group);
    fill(group, own, y - up);
    own.done();
    swing.push([group, r(0, 6), r(0.6, 0.9)]);
  };
  const moss = lit(soft('#7E7440', { rough: 0.95, emissive: '#2C2A12' }));
  moss.bumpMap = earth.map;
  moss.bumpScale = 10;
  for (const [x, z, y, cell, tint] of [[-0.92, -1.72, 2.52, 'boston', 1.1], [0.98, -3.05, 2.5, 'fern', 1.05]]) hang(x, z, y, (group, own, at) => {
    own.put(moss, turned([[0.02, -0.14], [0.1, -0.11], [0.155, -0.04], [0.165, 0.01]], 9), [0, at, 0]);
    own.put(iron, new THREE.TorusGeometry(0.168, 0.007, 3, 12).rotateX(Math.PI / 2), [0, at + 0.01, 0]);
    for (let q = 0; q < 3; q += 1) {
      const a = (q / 3) * TAU;
      own.put(iron, strap([V(Math.cos(a) * 0.168, at + 0.01, Math.sin(a) * 0.168), V(0, -0.02, 0)], V(-Math.sin(a), 0, Math.cos(a)), 0.006, 0.006, 4), [0, 0, 0]);
    }
    const plants = growth(group, leafy, { free: true });
    for (let q = 0; q < 11; q += 1) plants.leaf({ at: [Math.sin(q * 0.9) * 0.05, at + 0.02, Math.cos(q * 0.9) * 0.05], yaw: q * 0.9, rise: r(0.4, 1.2), bend: r(1.5, 2.3), long: r(0.26, 0.42), wide: 0.14, segs: 4, cell, tint: hue(tint), fold: 0.12, curl: 0.2, foot: 0.5 });
    for (let q = 0; q < 5; q += 1) plants.leaf({ at: [Math.sin(q * 1.26) * 0.12, at + 0.01, Math.cos(q * 1.26) * 0.12], yaw: q * 1.26, rise: 0.2, bend: 2.0, long: r(0.28, 0.42), wide: 0.24, segs: 4, cell: q % 2 ? 'spill' : 'blooms', tint: hue(1.1), fold: -0.25, foot: 0.8 });
    plants.done();
  });
  const flame = basic('#FFD890');
  hang(0, -2.18, 2.72, (group, own, at) => {
    const six = (radius, y) => Array.from({ length: 7 }, (_, k) => V(Math.cos((k / 6) * TAU) * radius, y, Math.sin((k / 6) * TAU) * radius));
    own.put(brass, turned([[0.012, 0.42], [0.03, 0.36], [0.02, 0.33], [0.05, 0.3], [0.13, 0.2], [0.14, 0.185], [0.118, 0.18]], 6), [0, at - 0.12, 0]);
    own.put(brass, turned([[0.0, -0.06], [0.018, -0.045], [0.012, -0.03], [0.06, -0.01], [0.095, 0.0], [0.095, 0.015], [0.0, 0.02]], 6), [0, at - 0.12, 0]);
    const [low_, up_] = [six(0.088, at - 0.105), six(0.118, at + 0.065)];
    for (let k = 0; k < 6; k += 1) own.put(brass, strap([low_[k], up_[k]], V(-Math.sin((k / 6) * TAU), 0, Math.cos((k / 6) * TAU)), 0.01, 0.01, 4), [0, 0, 0]);
    own.put(jar, new THREE.CylinderGeometry(0.114, 0.084, 0.17, 6, 1, true), [0, at - 0.02, 0], [0, Math.PI / 6 + Math.PI / 2 - Math.PI / 6, 0]);
    own.put(brass, new THREE.CylinderGeometry(0.004, 0.004, -at - 0.28, 5), [0, (at + 0.28) / 2, 0]);
    own.put(flame, new THREE.SphereGeometry(0.03, 7, 5).scale(1, 1.5, 1), [0, at - 0.03, 0]);
  });

  // A very long scarf, left over the end of the bench's shelf.
  const knit = lit(soft('#FFFFFF', { rough: 0.95, side: THREE.DoubleSide }));
  knit.map = canvasTex(32, 256, (pen, w, h) => {
    const inks = ['#7A2E22', '#B88A3A', '#5E6A3A', '#A8653A', '#4A3A4E', '#C8B07A', '#8C4A2C'];
    let y = 0;
    for (let k = 0; y < h; k += 1) {
      const band = 8 + ((k * 37) % 23);
      pen.fillStyle = inks[(k * 3) % 7];
      pen.fillRect(0, y, w, band);
      y += band;
    }
    for (let q = 0; q < h; q += 3) {
      pen.fillStyle = q % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
      pen.fillRect(0, q, w, 1);
    }
  });
  const fall = strap([V(2.26, 0.5, -0.7), V(2.255, 0.85, -0.69), V(2.24, 1.3, -0.7), V(2.215, 1.5, -0.68), V(2.19, 1.545, -0.62), V(2.15, 1.535, -0.58), V(2.13, 1.545, -0.66), V(2.12, 1.5, -0.715), V(2.115, 1.2, -0.72), V(2.12, 0.98, -0.72)], V(0.35, 0, 0.94).normalize(), 0.14, 0.012, 4);
  for (let i = 0; i < fall.attributes.uv.count; i += 1) fall.attributes.uv.setXY(i, fall.attributes.uv.getY(i), fall.attributes.uv.getX(i) / 2.2);
  pile.put(knit, fall, [0, 0, 0]);

  pile.done();
  dark.done();

  // Butterflies about the flowers, and pollen in the sun.
  const flies = plain ? [] : [[[1.55, 1.62, -2.35], [1.2, 0.5, 0.2]], [[-1.5, 2.55, -3.1], [0.36, 0.62, 1.25]], [[-1.45, 1.05, -2.2], [1.25, 0.95, 0.5]]].map(([home, tint], k) => {
    const group = new THREE.Group();
    group.position.set(...home);
    room.add(group);
    const wings = [-1, 1].map((s) => {
      const wing = growth(group, leafy, { free: true });
      wing.leaf({ at: [0, 0, 0.004], yaw: s * 1.15, rise: 0, bend: 0, long: 0.042, wide: 0.034, segs: 1, cell: 'petal', tint, foot: 0.4, stir: 0 });
      wing.leaf({ at: [0, 0, -0.004], yaw: s * 2.1, rise: 0, bend: 0, long: 0.032, wide: 0.03, segs: 1, cell: 'petal', tint: tint.map((v) => v * 0.8), foot: 0.4, stir: 0 });
      return wing.done();
    });
    return { group, wings, home, k };
  });
  let pollen = null;
  if (!plain) {
    const n = 60;
    const spots = new Float32Array(n * 3);
    for (let k = 0; k < n; k += 1) spots.set([r(-1.9, 1.9), r(0.5, 3.0), r(-4.5, -1.0)], k * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
    pollen = new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#FFE0A0', size: 0.007, transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false }));
    pollen.raycast = () => {};
    room.add(pollen);
  }

  const spot = V(0, 0, 0);
  const glowing = light.lamps[3].clone();
  const candle = light.lamps[1].clone();
  const PERIOD = 2.3;
  return {
    idle(t, { feet } = {}) {
      day.shared.breeze.value = t;
      // The drop swells on the spout's lip, falls, and rings the water.
      const p = t % PERIOD;
      const down = p - (PERIOD - 0.21);
      drop.position.y = down > 0 ? 0.742 - 4.9 * down * down : 0.742;
      drop.scale.setScalar(down > 0 ? 1 : clamp((p - 0.3) / 1.5, 0.01, 1));
      day.shared.drop.value = p;
      const breath = 0.72 + 0.28 * Math.sin(t * 0.9) + 0.06 * Math.sin(t * 2.3);
      day.shared.pulse.value = breath;
      bells.emissiveIntensity = 1.9 * breath;
      light.lamps[3].copy(glowing).multiplyScalar(breath);
      const flicker = 1 + 0.05 * Math.sin(t * 7.3) + 0.04 * Math.sin(t * 11.9);
      light.lamps[1].copy(candle).multiplyScalar(flicker);
      for (const [group, k, rate] of swing) group.rotation.set(Math.sin(t * rate + k) * 0.012, 0, Math.sin(t * rate * 0.83 + k * 2) * 0.016);
      for (const { group, wings, home, k } of flies) {
        const a = t * (0.32 + k * 0.05) + k * 2;
        group.position.set(home[0] + Math.sin(a) * 0.12, home[1] + Math.sin(a * 2.3) * 0.09, home[2] + Math.cos(a * 0.8) * 0.3);
        group.rotation.set(-0.3, a + Math.PI / 2, 0);
        const beat = Math.sin(t * 17 + k) * 0.9 * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.6 + k)));
        wings[0].rotation.z = -beat - 0.3;
        wings[1].rotation.z = beat + 0.3;
      }
      if (pollen) pollen.position.set(Math.sin(t * 0.11) * 0.15, Math.sin(t * 0.17) * 0.1, Math.cos(t * 0.13) * 0.15);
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
