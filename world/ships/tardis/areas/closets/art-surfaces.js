// What the art gallery is made of (art.js): its silk, walnut, oak, plaster, gilding, velvet, marble,
// the brush's own relief and the night over its lantern, each drawn once on a canvas. A surface's
// relief comes from the same drawing: light stands up, dark lies in.
import { THREE, basic, canvasTex } from './kit.js';
import { TAU, disc, gallifreyan } from '../../kit.js';
import { relief } from '../../../../../storyboard/shipkit.js';
import { cover, cloud, bloom, dice, ramp, rgb, blend, lit as shade, ink, clamp } from './art-paintings.js';

// A drawing and its relief, both tiled: [map, normal map or null]. later(task) puts the drawing off
// till there is time for it; until then the map is one flat colour, ground, and the relief none.
export function pressed(w, h, draw, strength = 2, later = null, ground = '#808080') {
  const plain = (color) => (pen) => { pen.fillStyle = color; pen.fillRect(0, 0, w, h); };
  const map = canvasTex(w, h, later ? plain(ground) : draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const raised = () => (strength ? relief(map.image, { strength, wrap: true }) : null);
  let normal = later && strength ? canvasTex(w, h, plain('#8080FF')) : raised();
  if (normal) {
    normal.colorSpace = THREE.NoColorSpace;
    normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  }
  later?.(() => {
    draw(map.image.getContext('2d'), w, h);
    map.needsUpdate = true;
    const made = normal && raised();
    if (!made) return;
    normal.image.getContext('2d').drawImage(made.image, 0, 0);
    normal.needsUpdate = true;
  });
  return [map, normal];
}

// Four strips of carving, gilded: dark red bole in the hollows, bright leaf on what stands up.
// 0 leaves, 1 eggs and darts, 2 linked rings, 3 plain leaf rubbed at its edges.
export function gilding(pen, W, H) {
  const roll = dice(7);
  const gilt = ramp([[0, '#3A180A'], [0.25, '#7E4A1C'], [0.5, '#B07A2C'], [0.75, '#D8A648'], [1, '#FFE29A']]);
  const tone = (k, a = 1) => ink(gilt(k), a);
  const h = H / 4;
  pen.fillStyle = tone(0.55);
  pen.fillRect(0, 0, W, H);
  // Palmettes, each a fan of seven ribbed lobes on a scroll, a bud between.
  pen.fillStyle = tone(0.06);
  pen.fillRect(0, 0, W, h);
  const lobe = (x, y, a, l, w, k) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(a);
    for (let j = 7; j >= 0; j -= 1) {
      pen.fillStyle = tone(0.24 + k * (0.76 - j * 0.10));
      pen.beginPath();
      pen.ellipse(0, -l * 0.56, w * (0.30 + j * 0.10), l * (0.30 + j * 0.026), 0, 0, TAU);
      pen.fill();
    }
    pen.strokeStyle = tone(0.2, 0.7);
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(0, -l * 0.1);
    pen.lineTo(0, -l * 0.86);
    pen.stroke();
    pen.restore();
  };
  for (let k = 0; k < 6; k += 1) {
    const x = ((k + 0.5) * W) / 6;
    const y = h * 0.92;
    for (const o of [3, 2, 1]) for (const s of [-1, 1]) lobe(x, y - 4, s * o * 0.42, h * (0.98 - o * 0.09), W / 78, 1 - o * 0.08);
    lobe(x, y, 0, h * 0.90, W / 66, 1);
    for (const s of [-1, 1]) for (const [width, c] of [[11, 0.2], [8, 0.7], [3, 1]]) { pen.strokeStyle = tone(c); pen.lineWidth = width; pen.beginPath(); pen.arc(x + s * W / 21, y - 13, 12, 0, TAU); pen.stroke(); }
    lobe(((k + 1) * W) / 6 % W, y, 0, h * 0.62, W / 120, 0.9);
  }
  pen.fillStyle = tone(0.85);
  pen.fillRect(0, h * 0.93, W, h * 0.04);
  // Eggs and darts.
  pen.fillStyle = tone(0.06);
  pen.fillRect(0, h, W, h);
  for (let k = 0; k < 16; k += 1) {
    const x = ((k + 0.5) * W) / 16;
    for (let j = 9; j >= 0; j -= 1) { pen.fillStyle = tone(0.30 + 0.70 * (1 - (j / 9) ** 1.6)); pen.beginPath(); pen.ellipse(x, h * 1.48 - (9 - j) * 0.8, (W / 42) * (0.2 + 0.8 * (j / 9)), h * 0.38 * (0.2 + 0.8 * (j / 9)), 0, 0, TAU); pen.fill(); }
    pen.fillStyle = tone(0.8);
    pen.fillRect(x + W / 32 - 2, h * 1.10, 4, h * 0.78);
  }
  // Rings linked in a chain, a small one inside every other, as this ship's builders wrote.
  pen.fillStyle = tone(0.16);
  pen.fillRect(0, h * 2, W, h);
  for (let k = -1; k < 9; k += 1) {
    const x = (k * W) / 8 + W / 16;
    for (const [width, c, d] of [[15, 0.06, 2], [11, 0.55, 0], [7, 0.85, -0.5], [3, 1, -1]]) {
      pen.strokeStyle = tone(c);
      pen.lineWidth = width;
      pen.beginPath();
      pen.arc(x + d, h * 2.5 + d, h * 0.32, 0, TAU);
      pen.stroke();
    }
    pen.fillStyle = tone(0.95);
    disc(pen, x + (k % 2 ? 8 : -6), h * 2.5 + (k % 3) * 4 - 4, k % 2 ? 8 : 5);
    pen.strokeStyle = tone(0.8);
    pen.lineWidth = 3;
    if (k % 2) { pen.beginPath(); pen.arc(x - 6, h * 2.5 + 4, 9, 0, TAU); pen.stroke(); }
  }
  // Plain leaf: squares laid and burnished, their laps showing.
  pen.fillStyle = tone(0.74);
  pen.fillRect(0, h * 3, W, h);
  for (let k = 0; k < 9; k += 1) { pen.fillStyle = tone(0.66 + roll() * 0.18, 0.8); pen.fillRect((k * W) / 9, h * 3, W / 9 - 1, h); }
  for (let k = 0; k < 420; k += 1) {
    pen.strokeStyle = tone(0.55 + roll() * 0.4, 0.25);
    pen.lineWidth = 0.6 + roll() * 1.4;
    const [x, y] = [roll() * W, h * (3 + roll())];
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 20 + roll() * 50, y + (roll() - 0.5) * 3);
    pen.stroke();
  }
  // Knocks, rubbings and dust all over.
  for (let k = 0; k < 520; k += 1) {
    pen.fillStyle = tone(roll() * 0.5, 0.3);
    const r = roll() ** 5 * 4 + 0.5;
    pen.beginPath();
    pen.ellipse(roll() * W, roll() * H, r * 2.4, r, 0, 0, TAU);
    pen.fill();
  }
}

// Silk damask, in greys the room dyes: one figure in satin on a ribbed ground and nothing else, a
// pomegranate under a crown of leaves in a net of stems. Which of the two is the brighter is the
// light's doing (art.js SILK), not the drawing's.
export function damask(pen, W, H) {
  const [ground, figure] = ['#8A8A8A', '#D2D2D2'];
  pen.fillStyle = ground;
  pen.fillRect(0, 0, W, H);
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  // A leaf l long and w wide from (x, y), bending by bend: lobed, its ribs let in.
  const leaf = (x, y, a, l, w, bend = 0, lobes = 5) => {
    const spine = (t) => { const b = a + bend * t; return [x + Math.cos(a + bend * t * 0.5) * l * t, y + Math.sin(a + bend * t * 0.5) * l * t, b]; };
    const edge = (s) => Array.from({ length: 31 }, (_, i) => { const t = i / 30; const [px, py, b] = spine(t); const o = s * w * Math.sin(Math.PI * t ** 0.72) ** 0.8 * (0.76 + 0.30 * Math.abs(Math.sin(t * lobes * Math.PI)) ** 0.7); const back = -l * 0.05 * Math.abs(Math.sin(t * lobes * Math.PI)); return [px - Math.sin(b) * o - Math.cos(b) * back, py + Math.cos(b) * o - Math.sin(b) * back]; });
    pen.fillStyle = figure;
    pen.beginPath();
    [...edge(1), ...edge(-1).reverse()].forEach(([p, q], i) => (i ? pen.lineTo(p, q) : pen.moveTo(p, q)));
    pen.fill();
    pen.strokeStyle = ground;
    pen.lineWidth = Math.max(1.1, w * 0.06);
    pen.beginPath();
    for (let i = 1; i < 9; i += 1) { const [p, q] = spine(i / 10); if (i > 1) pen.lineTo(p, q); else pen.moveTo(p, q); }
    for (let k = 1; k < lobes; k += 1) for (const s of [-1, 1]) { const [p, q, b] = spine((k - 0.25) / lobes); const v = w * 0.50 * Math.sin(Math.PI * (k / lobes) ** 0.72); pen.moveTo(p, q); pen.quadraticCurveTo(p + Math.cos(b) * v * 0.9 - Math.sin(b) * s * v * 0.4, q + Math.sin(b) * v * 0.9 + Math.cos(b) * s * v * 0.4, p + Math.cos(b) * v * 1.3 - Math.sin(b) * s * v, q + Math.sin(b) * v * 1.3 + Math.cos(b) * s * v); }
    pen.stroke();
  };
  const sprig = (cx, cy) => {
    const X = (v) => cx + v * W;
    const Y = (v) => cy + v * W;
    for (const s of [-1, 1]) {
      const flip = (a) => (s > 0 ? a : Math.PI - a);
      // The net: a pair of stems that part, swell and meet again, leaves breaking from them.
      for (const [w, c] of [[15, figure], [5, ground]]) {
        pen.strokeStyle = c;
        pen.lineWidth = w;
        pen.beginPath();
        pen.moveTo(X(0), Y(-0.86));
        pen.bezierCurveTo(X(s * 0.05), Y(-0.62), X(s * 0.45), Y(-0.50), X(s * 0.445), Y(-0.08));
        pen.bezierCurveTo(X(s * 0.44), Y(0.34), X(s * 0.07), Y(0.46), X(0), Y(0.70));
        pen.stroke();
      }
      for (const [x, y, a, l, w, b] of [[0.19, -0.60, -0.9, 0.17, 0.042, 0.9], [0.36, -0.42, 0.75, 0.13, 0.034, -0.9], [0.445, -0.16, -1.9, 0.18, 0.042, -0.8], [0.43, 0.10, 2.6, 0.17, 0.042, 0.8], [0.28, 0.35, 0.35, 0.17, 0.040, -0.8], [0.16, 0.48, 2.7, 0.12, 0.032, 0.9]]) leaf(X(s * x), Y(y), flip(a), l * W, w * W, s * b, 4);
      // Two great leaves cupping the fruit, and a pair turned down below them.
      leaf(X(s * 0.012), Y(0.36), flip(-0.18), 0.40 * W, 0.082 * W, -s * 1.9, 6);
      leaf(X(s * 0.010), Y(0.40), flip(0.55), 0.24 * W, 0.052 * W, s * 1.0, 5);
      // The crown over it.
      for (const [a, l, w] of [[0.28, 0.27, 0.046], [0.66, 0.25, 0.042], [1.06, 0.21, 0.036]]) leaf(X(s * 0.02), Y(-0.17), -Math.PI / 2 + s * a, l * W, w * W, s * 0.5, 4);
    }
    leaf(X(0), Y(-0.16), -Math.PI / 2, 0.34 * W, 0.052 * W, 0, 5);
    // The fruit, scaled like a cone, with a ring of the ship's own writing at its heart.
    pen.fillStyle = figure;
    pen.beginPath();
    pen.ellipse(X(0), Y(0.05), 0.145 * W, 0.215 * W, 0, 0, TAU);
    pen.fill();
    pen.strokeStyle = ground;
    pen.lineWidth = 3;
    for (let r = 0; r < 6; r += 1) for (let k = -3; k <= 3; k += 1) {
      const y = -0.13 + r * 0.062;
      const x = (k + (r % 2) * 0.5) * 0.058;
      if ((x / 0.135) ** 2 + ((y - 0.05) / 0.20) ** 2 > 0.86 || Math.hypot(x, y - 0.05) < 0.075) continue;
      pen.beginPath();
      pen.arc(X(x), Y(y), 0.028 * W, 0.15, Math.PI - 0.15);
      pen.stroke();
    }
    pen.fillStyle = ground;
    disc(pen, X(0), Y(0.05), 0.070 * W);
    gallifreyan(pen, X(0), Y(0.05), 0.058 * W, figure, 3);
    pen.fillStyle = figure;
    disc(pen, X(0), Y(-0.90), 0.026 * W);
  };
  for (const y of [-H * 0.75, H * 0.25, H * 1.25]) sprig(W / 2, y);
  for (const x of [0, W]) for (const y of [-H * 0.25, H * 0.75, H * 1.75]) sprig(x, y);
  // The weave: the ground's ribs across, and slubs where a thread ran thick.
  pen.lineWidth = 1;
  pen.strokeStyle = 'rgba(40,40,40,0.16)';
  pen.beginPath();
  for (let y = 0; y < H; y += 4) { pen.moveTo(0, y + 0.5); pen.lineTo(W, y + 0.5); }
  pen.stroke();
  const roll = dice(17);
  for (let k = 0; k < 420; k += 1) { pen.fillStyle = roll() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)'; pen.fillRect(roll() * W, roll() * H, 14 + roll() * 80, 1.6); }
}

// Walnut, cut to show its figure: grain that runs up and folds round itself in cathedrals and eyes.
export function walnut(pen, W, H) {
  const roll = dice(27);
  pen.fillStyle = '#6E4226';
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 40; k += 1) bloom(pen, roll() * W, roll() * H, 30 + roll() * 90, roll() > 0.5 ? [156, 98, 56] : [58, 30, 16], 0.42, 2.2);
  const eyes = Array.from({ length: 5 }, () => [roll() * W, roll() * H, 16 + roll() * 34]);
  for (let k = 0; k < 330; k += 1) {
    const x0 = roll() * W;
    pen.strokeStyle = ink(blend(rgb('#2C1408'), rgb('#C48A56'), roll() ** 1.3), 0.14 + roll() * 0.26);
    pen.lineWidth = 0.6 + roll() ** 3 * 6;
    for (const d of [0, W, -W]) {
      pen.beginPath();
      for (let y = 0; y <= H; y += H / 64) {
        let x = x0 + d + Math.sin((y / H) * TAU + x0 * 0.02) * 9 + Math.sin((y / H) * TAU * 3 + x0 * 0.05) * 3;
        for (const [ex, ey, er] of eyes) for (const w of [-W, 0, W]) for (const u of [-H, 0, H]) { const off = x - ex - w; x += Math.sign(off || 1) * er * Math.exp(-((y - ey - u) ** 2) / (er * er * 3) - (off * off) / (er * er * 7)); }
        pen.lineTo(x, y);
      }
      pen.stroke();
    }
  }
  for (let k = 0; k < 1500; k += 1) { pen.fillStyle = 'rgba(24,10,4,0.42)'; pen.fillRect(roll() * W, roll() * H, 1, 4 + roll() * 14); }
}

// Oak blocks laid herringbone, sixteen blocks' width to the sheet, waxed and walked on. tilt draws
// how each lies instead: no two quite level, so each gives the room back at its own slant.
export const blocks = (tilt) => (pen, W, H) => {
  const roll = dice(37);
  const u = W / 16;
  const cut = (x, y, w, h) => {
    const c = shade(blend(rgb('#7E4E28'), rgb('#C28C52'), roll()), 0.74 + roll() * 0.36);
    const lean = [roll() - 0.5, roll() - 0.5];
    const grains = Array.from({ length: 17 }, () => [roll(), roll(), roll()]);
    for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
      const [px, py] = [x + dx, y + dy];
      if (px > W || py > H || px + w < 0 || py + h < 0) continue;
      if (tilt) {
        const n = (a, b) => 'rgb(' + (127.5 + a * 127).toFixed(0) + ',' + (127.5 + b * 127).toFixed(0) + ',255)';
        pen.fillStyle = n(lean[0] * 0.030, lean[1] * 0.030);
        pen.fillRect(px, py, w, h);
        for (const [ex, ey, ew, eh, a, b] of [[0, 0, 2, h, -0.07, 0], [w - 2, 0, 2, h, 0.07, 0], [0, 0, w, 2, 0, 0.07], [0, h - 2, w, 2, 0, -0.07]]) { pen.fillStyle = n(a, b); pen.fillRect(px + ex, py + ey, ew, eh); }
        continue;
      }
      pen.fillStyle = ink(c);
      pen.fillRect(px, py, w, h);
      for (const [a, b, k] of grains) {
        pen.fillStyle = k > 0.4 ? 'rgba(58,28,10,0.20)' : 'rgba(236,190,126,0.16)';
        if (w > h) pen.fillRect(px + a * w * 0.4, py + b * h, w * (0.3 + k * 0.6) * 0.6, 0.8 + k * 1.3);
        else pen.fillRect(px + b * w, py + a * h * 0.4, 0.8 + k * 1.3, h * (0.3 + k * 0.6) * 0.6);
      }
      pen.strokeStyle = 'rgba(20,8,2,0.85)';
      pen.lineWidth = 1.8;
      pen.strokeRect(px + 0.5, py + 0.5, w - 1, h - 1);
    }
  };
  for (let i = 0; i < 16; i += 1) for (let j = 0; j < 2; j += 1) {
    cut(((i + j * 8) % 16) * u, i * u, u * 4, u);
    cut(((i + j * 8 + 4) % 16) * u, (i - 3) * u, u, u * 4);
  }
};

// Green marble, pale veins wandering through cloud, breaking and healing.
export function veined(pen, W, H) {
  const roll = dice(87);
  pen.fillStyle = '#32523E';
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 240; k += 1) bloom(pen, roll() * W, roll() * H, 10 + roll() * 46, roll() > 0.5 ? [20, 36, 26] : [112, 140, 112], 0.36);
  for (let k = 0; k < 64; k += 1) {
    let [x, y, b] = [roll() * W, roll() * H, 0.6 + roll() * 0.8];
    pen.strokeStyle = 'rgba(' + (k % 3 ? '214,228,208' : '8,18,14') + ',' + (0.12 + roll() * 0.5).toFixed(2) + ')';
    for (let j = 0; j < 24; j += 1) { b += (roll() - 0.5) * 1.3; pen.lineWidth = 0.4 + roll() ** 3 * 3; pen.beginPath(); pen.moveTo(x, y); x += Math.cos(b) * 12; y += Math.sin(b) * 12; pen.lineTo(x, y); pen.stroke(); }
  }
}

// The catalogue's open pages: a plate and its lines of print, in no language from here.
export function leaves(pen, W, H) {
  const roll = dice(67);
  pen.fillStyle = '#E6DABC';
  pen.fillRect(0, 0, W, H);
  const g = pen.createLinearGradient(W * 0.38, 0, W * 0.62, 0);
  g.addColorStop(0, 'rgba(90,60,30,0)');
  g.addColorStop(0.5, 'rgba(60,36,16,0.6)');
  g.addColorStop(1, 'rgba(90,60,30,0)');
  pen.fillStyle = g;
  pen.fillRect(0, 0, W, H);
  cover(pen, W, H, (u, v) => blend(rgb('#C8602A'), rgb('#3A1A2A'), clamp(cloud(u * 9, v * 9, 3) * 0.7 + v * 0.5 - 0.1)), { n: 260, l: 9, w: 5, seed: 68, box: [0.07, 0.12, 0.42, 0.52] });
  gallifreyan(pen, W * 0.75, H * 0.36, 34, '#4A2A1A', 5);
  pen.fillStyle = 'rgba(50,34,22,0.7)';
  for (const x of [0.07, 0.58]) for (let k = 0; k < 7; k += 1) for (let u = 0; u < 0.33; u += 0.03 + roll() * 0.03) pen.fillRect((x + u) * W, H * (0.62 + k * 0.045), W * (0.012 + roll() * 0.02), 2);
}

// A line of plaster, modelled: its shade under it, its face, the light along its top.
const modelled = (pen) => (width, draw, face = '#D8D0BC') => {
  for (const [w, c, d] of [[width + 6, 'rgba(70,58,46,0.55)', 2.5], [width + 2, 'rgba(120,108,90,0.9)', 1], [width, face, 0], [width * 0.55, '#ECE4D0', -0.8], [width * 0.22, '#FFFAEC', -1.4]]) {
    pen.strokeStyle = c;
    pen.lineWidth = w;
    pen.save();
    pen.translate(d, d);
    pen.beginPath();
    draw();
    pen.stroke();
    pen.restore();
  }
};
// The cove's stucco: a rib, then a panel with a shell and long leaves scrolled either side of it, picked out in gold.
export function stucco(pen, W, H) {
  const roll = dice(57);
  pen.fillStyle = '#B4AC9A';
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 500; k += 1) bloom(pen, roll() * W, roll() * H, 6 + roll() * 22, roll() > 0.5 ? [198, 190, 174] : [152, 142, 126], 0.16);
  const relieve = modelled(pen);
  pen.lineCap = 'round';
  for (const x of [0, W]) { relieve(22, () => { pen.moveTo(x, 0); pen.lineTo(x, H); }); relieve(5, () => { pen.moveTo(x, 0); pen.lineTo(x, H); }, '#C89840'); }
  relieve(7, () => pen.rect(34, 22, W - 68, H - 44));
  relieve(3, () => pen.rect(48, 36, W - 96, H - 72), '#C89840');
  const m = W / 2;
  for (let k = -4; k <= 4; k += 1) relieve(9, () => { pen.moveTo(m, H * 0.72); pen.quadraticCurveTo(m + k * 9, H * 0.52, m + k * 15, H * (0.30 + 0.012 * k * k)); });
  relieve(7, () => pen.arc(m, H * 0.74, 9, 0, TAU), '#C89840');
  for (const s of [-1, 1]) {
    relieve(8, () => { pen.moveTo(m + s * 24, H * 0.76); pen.bezierCurveTo(m + s * 80, H * 0.88, m + s * 96, H * 0.40, m + s * 140, H * 0.46); pen.bezierCurveTo(m + s * 178, H * 0.52, m + s * 168, H * 0.76, m + s * 146, H * 0.70); pen.bezierCurveTo(m + s * 132, H * 0.64, m + s * 144, H * 0.58, m + s * 152, H * 0.62); });
    for (const [x, y, x1, y1] of [[62, 0.76, 74, 0.56], [84, 0.62, 66, 0.44], [104, 0.48, 98, 0.30], [128, 0.44, 146, 0.28], [92, 0.56, 120, 0.68], [70, 0.74, 98, 0.80]]) relieve(6, () => { pen.moveTo(m + s * x, H * y); pen.quadraticCurveTo(m + s * (x + 4), H * (y + y1) * 0.5, m + s * x1, H * y1); });
  }
}
// One coffer of the flat: a rose of eight leaves in it, gold at the heart.
export function rose(pen, W, H) {
  const roll = dice(58);
  pen.fillStyle = '#8E8678';
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 160; k += 1) bloom(pen, roll() * W, roll() * H, 6 + roll() * 26, roll() > 0.5 ? [160, 152, 138] : [112, 104, 92], 0.2);
  const relieve = modelled(pen);
  pen.lineCap = 'round';
  for (const [n, r, w, o] of [[8, 0.36, 15, 0], [8, 0.27, 13, 0.39], [8, 0.15, 8, 0]]) for (let k = 0; k < n; k += 1) {
    const a = (k / n) * TAU + o;
    relieve(w, () => { pen.moveTo(W / 2 + Math.cos(a) * W * 0.06, H / 2 + Math.sin(a) * H * 0.06); pen.quadraticCurveTo(W / 2 + Math.cos(a + 0.14) * W * r * 0.7, H / 2 + Math.sin(a + 0.14) * H * r * 0.7, W / 2 + Math.cos(a) * W * r, H / 2 + Math.sin(a) * H * r); });
  }
  for (const [r, c] of [[18, '#6E4A1C'], [15, '#C89840'], [8, '#FFE0A0']]) { pen.fillStyle = c; disc(pen, W / 2, H / 2, r); }
  relieve(6, () => pen.arc(W / 2, H / 2, W * 0.43, 0, TAU));
}

// The brush's own relief, too fine for a picture's canvas: ridges the hairs left, laid every way, over the weave.
export function bristles(pen, W, H) {
  const roll = dice(97);
  pen.fillStyle = '#808080';
  pen.fillRect(0, 0, W, H);
  pen.lineCap = 'round';
  for (let k = 0; k < 520; k += 1) {
    const [x, y, a, l, w] = [roll() * W, roll() * H, cloud(k * 0.013, 3, 2) * 9, 26 + roll() * 60, 7 + roll() * 12];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
      if (x + dx < -90 || x + dx > W + 90 || y + dy < -90 || y + dy > H + 90) continue;
      for (let j = 0; j < 7; j += 1) {
        const o = (j / 6 - 0.5) * w;
        const g = j === 0 || j === 6 ? 200 : 96 + ((j * 53 + k * 31) % 84);
        pen.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',0.75)';
        pen.lineWidth = w / 6;
        pen.beginPath();
        pen.moveTo(x + dx - c * l * 0.5 - s * o, y + dy - s * l * 0.5 + c * o);
        pen.quadraticCurveTo(x + dx - s * (o + 4), y + dy + c * (o + 4), x + dx + c * l * 0.5 - s * o, y + dy + s * l * 0.5 + c * o);
        pen.stroke();
      }
    }
  }
}

// The moon close to, its seas and its one bright crater. Clear round it.
export function moon(pen, W, H) {
  const roll = dice(107);
  pen.clearRect(0, 0, W, H);
  pen.save();
  pen.beginPath();
  pen.arc(W / 2, H / 2, W * 0.47, 0, TAU);
  pen.clip();
  pen.fillStyle = '#F2EEDF';
  pen.fillRect(0, 0, W, H);
  for (const [x, y, r] of [[0.36, 0.34, 0.17], [0.52, 0.30, 0.12], [0.30, 0.52, 0.16], [0.60, 0.44, 0.13], [0.44, 0.62, 0.11], [0.70, 0.56, 0.10]]) for (let k = 0; k < 9; k += 1) bloom(pen, (x + (roll() - 0.5) * r) * W, (y + (roll() - 0.5) * r) * H, r * W * (0.5 + roll() * 0.5), [150, 152, 160], 0.34);
  for (let k = 0; k < 90; k += 1) { const [x, y, r] = [roll() * W, roll() * H, 1 + roll() ** 4 * 10]; bloom(pen, x, y, r * 1.6, [140, 140, 146], 0.5); bloom(pen, x - r * 0.3, y - r * 0.3, r * 0.8, [255, 252, 240], 0.6); }
  for (let k = 0; k < 26; k += 1) { const a = roll() * TAU; pen.strokeStyle = 'rgba(255,253,244,0.22)'; pen.lineWidth = 1 + roll() * 2; pen.beginPath(); pen.moveTo(W * 0.52, H * 0.80); pen.lineTo(W * 0.52 + Math.cos(a) * W * (0.1 + roll() * 0.4), H * 0.80 + Math.sin(a) * H * (0.1 + roll() * 0.4)); pen.stroke(); }
  bloom(pen, W * 0.52, H * 0.80, W * 0.05, [255, 255, 250], 1);
  pen.restore();
}

// The soft shade a frame throws on the wall.
export function soft() {
  const material = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  material.map = canvasTex(64, 64, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let k = 0; k < 14; k += 1) {
      pen.fillStyle = 'rgba(4,4,6,0.085)';
      const o = k * 0.75;
      pen.fillRect(o, o, w - o * 2, h - o * 2);
    }
  });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -1;
  return material;
}
