// What grows about the greenhouse's water and hangs by its glass: every leaf a leaf of its own, folded, cupped and
// turned to its own light, set on a stalk that carries it. Hart's tongue, ladder fern and maidenhair, begonia, ivy,
// wandering jew and paper flower; liverwort flat on the wet stone, moss along its edges and hanging under them.
import { THREE, canvasTex } from './kit.js';
import { dice, clamp } from './greenhouse-leaves.js';

const TAU = Math.PI * 2;
export const FRONDS = [2048, 1024];
// Cells are [x, y, w, h] in pixels, each leaf's foot at the bottom of its cell.
const CELL = {
  hart: [0, 0, 192, 1024], pinna: [192, 0, 128, 384], fanA: [192, 384, 192, 192], fanB: [192, 576, 192, 192], stem: [192, 768, 384, 64], flower: [192, 832, 192, 192],
  ivyA: [384, 0, 256, 256], ivyB: [384, 256, 256, 256], ivyC: [384, 512, 256, 256], bractA: [640, 0, 224, 256], bractB: [640, 256, 224, 256], bractC: [640, 512, 224, 256],
  jew: [864, 0, 160, 384], small: [864, 384, 160, 192], begonia: [1024, 0, 512, 512], wort: [1536, 0, 512, 512], fringe: [1024, 512, 512, 256], curtain: [1536, 512, 512, 512], budding: [576, 768, 448, 256], cushion: [1024, 768, 512, 256],
};

export function frondPicture() {
  return canvasTex(...FRONDS, (pen) => {
    const cell = (id, seed, draw) => {
      const [x, y, w, h] = CELL[id];
      pen.save();
      pen.beginPath();
      pen.rect(x + 1, y + 1, w - 2, h - 2);
      pen.clip();
      pen.translate(x, y);
      pen.lineCap = 'round';
      pen.lineJoin = 'round';
      draw(w, h, dice(seed));
      pen.restore();
    };
    const line = (points, width, ink) => { pen.strokeStyle = ink; pen.lineWidth = width; pen.beginPath(); points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); };
    const curve = (a, b, c, width, ink) => { pen.strokeStyle = ink; pen.lineWidth = width; pen.beginPath(); pen.moveTo(...a); pen.quadraticCurveTo(...b, ...c); pen.stroke(); };
    // Fills the outline just drawn, then lets draw work inside it only, and leaves its rim a little darker.
    const inside = (ink, draw, rim) => { pen.fillStyle = ink; pen.fill(); pen.save(); pen.clip(); draw(); pen.restore(); if (rim) { pen.strokeStyle = rim; pen.lineWidth = 3; pen.stroke(); } };
    const blotch = (w, h, r, n, inks, lo, hi) => { for (let k = 0; k < n; k += 1) { const [x, y, s] = [r(0, w), r(0, h), r(lo, hi)]; const g = pen.createRadialGradient(x, y, 0, x, y, s); const ink = inks[Math.floor(r(0, inks.length - 0.01))]; g.addColorStop(0, 'rgba(' + ink + ')'); g.addColorStop(1, 'rgba(' + ink.replace(/[\d.]+$/, '0') + ')'); pen.fillStyle = g; pen.fillRect(x - s, y - s, s * 2, s * 2); } };

    // Hart's tongue: a strap, waved at its edges, its veins combed out from a pale rib.
    cell('hart', 1, (w, h, r) => {
      const half = (s) => (s < 0.12 ? 7 + 60 * (s / 0.12) ** 4 : 76 * Math.sin(Math.PI * clamp(0.16 + s * 0.84)) ** 0.42) + 5 * Math.sin(s * 47) + 3 * Math.sin(s * 91);
      pen.beginPath();
      for (let k = 0; k <= 120; k += 1) pen.lineTo(w / 2 + Math.max(0, half(k / 120)), h - 4 - (h - 10) * (k / 120));
      for (let k = 120; k >= 0; k -= 1) pen.lineTo(w / 2 - Math.max(0, half(k / 120)), h - 4 - (h - 10) * (k / 120));
      pen.closePath();
      const g = pen.createLinearGradient(0, h, 0, 0);
      for (const [at, ink] of [[0, '#5A5A28'], [0.12, '#3F6E28'], [0.6, '#4C8230'], [1, '#86AE48']]) g.addColorStop(at, ink);
      inside(g, () => {
        for (let k = 0; k < 170; k += 1) { const y = h * (1 - k / 170); for (const s of [-1, 1]) curve([w / 2, y], [w / 2 + s * 36, y - 16], [w / 2 + s * 92, y - 34], k % 3 ? 1.1 : 2, k % 3 ? 'rgba(26,60,18,0.35)' : 'rgba(176,206,104,0.38)'); }
        blotch(w, h, r, 26, ['24,50,16,0.35', '170,186,80,0.3', '120,86,36,0.35'], 14, 46);
        for (const s of [-1, 1]) { const e = pen.createLinearGradient(w / 2 + s * 40, 0, w / 2 + s * 84, 0); e.addColorStop(0, 'rgba(190,216,120,0)'); e.addColorStop(1, 'rgba(190,216,120,0.45)'); pen.fillStyle = e; pen.fillRect(0, 0, w, h); }
      }, 'rgba(40,70,24,0.8)');
      line([[w / 2, h], [w / 2, h * 0.5], [w / 2 + 2, 14]], 7, '#B8C478');
      line([[w / 2, h], [w / 2, h * 0.72]], 9, '#6A5228');
      line([[w / 2 + 3, h * 0.9], [w / 2 + 4, h * 0.1]], 2, 'rgba(50,70,20,0.6)');
    });
    // One leaflet of a ladder fern: eared at its foot, its edge toothed.
    cell('pinna', 2, (w, h, r) => {
      const half = (s) => 42 * Math.sin(Math.PI * clamp(0.2 + s * 0.8)) ** 0.62 * (1 + 0.09 * Math.abs(Math.sin(s * 34)));
      pen.beginPath();
      for (let k = 0; k <= 70; k += 1) pen.lineTo(w / 2 + half(k / 70) + (k < 12 ? 16 * Math.sin((k / 12) * Math.PI) : 0), h - 6 - (h - 12) * (k / 70));
      for (let k = 70; k >= 0; k -= 1) pen.lineTo(w / 2 - half(k / 70), h - 6 - (h - 12) * (k / 70));
      pen.closePath();
      const g = pen.createLinearGradient(0, h, 0, 0);
      for (const [at, ink] of [[0, '#3E6C26'], [0.55, '#5A8C32'], [1, '#93B850']]) g.addColorStop(at, ink);
      inside(g, () => {
        for (let k = 0; k < 24; k += 1) { const y = h * (0.97 - k * 0.04); for (const s of [-1, 1]) { curve([w / 2, y], [w / 2 + s * 20, y - 14], [w / 2 + s * 50, y - 20], 1.8, 'rgba(188,212,116,0.5)'); curve([w / 2 + s * 16, y - 8], [w / 2 + s * 30, y - 20], [w / 2 + s * 46, y - 32], 1.2, 'rgba(188,212,116,0.35)'); } }
        blotch(w, h, r, 9, ['20,48,14,0.3', '200,204,110,0.3'], 10, 30);
        for (let k = 0; k < 9; k += 1) for (const s of [-1, 1]) { pen.fillStyle = 'rgba(112,72,34,0.5)'; pen.beginPath(); pen.arc(w / 2 + s * (31 - k), h * (0.82 - k * 0.075), 3.4, 0, TAU); pen.fill(); }
      }, 'rgba(44,80,26,0.7)');
      line([[w / 2, h], [w / 2, 12]], 3.4, '#C2D084');
    });
    // Maidenhair: a small fan, cut into lobes along its top, its veins forking to them.
    for (const [id, seed, lobes] of [['fanA', 3, 4], ['fanB', 4, 3]]) cell(id, seed, (w, h, r) => {
      const [cx, cy] = [w / 2, h - 16];
      pen.beginPath();
      pen.moveTo(cx, cy);
      const wide = 1.0;
      for (let k = 0; k <= 60; k += 1) {
        const u = k / 60;
        const a = -Math.PI / 2 + (u - 0.5) * 2 * wide;
        const lobe = Math.abs(Math.sin(u * Math.PI * lobes)) ** 0.38;
        const d = (h - 28) * (0.70 + 0.30 * lobe) * (0.90 + 0.10 * Math.sin(u * Math.PI));
        pen.lineTo(cx + Math.cos(a) * d, cy + Math.sin(a) * d);
      }
      pen.closePath();
      const g = pen.createRadialGradient(cx, cy, 4, cx, cy, h);
      for (const [at, ink] of [[0, '#4F8030'], [0.5, '#6FA440'], [1, '#A6CC66']]) g.addColorStop(at, ink);
      inside(g, () => {
        for (let k = 0; k < 22; k += 1) { const a = -Math.PI / 2 + ((k + 0.5) / 22 - 0.5) * 2 * wide; line([[cx, cy], [cx + Math.cos(a) * h * 0.5, cy + Math.sin(a) * h * 0.5], [cx + Math.cos(a + 0.03) * h, cy + Math.sin(a + 0.03) * h]], 1.5, 'rgba(210,232,150,0.45)'); }
        blotch(w, h, r, 6, ['40,80,24,0.25', '220,232,150,0.3'], 16, 40);
      }, 'rgba(70,110,40,0.55)');
      line([[cx, h], [cx, cy - 4]], 3, '#20140E');
    });
    // Ivy, three ages of it: five points, pale veins; the last one edged with cream.
    for (const [id, seed, deep, body, vein, cream] of [['ivyA', 5, '#2C5426', '#41702F', 'rgba(196,214,150,0.85)', 0], ['ivyB', 6, '#5C8A34', '#7DAA44', 'rgba(222,236,166,0.8)', 0], ['ivyC', 7, '#345E30', '#4F7C40', 'rgba(214,224,180,0.8)', 1]]) cell(id, seed, (w, h, r) => {
      const points = [[0, 0.30], [0.13, 0.42], [0.33, 0.34], [0.24, 0.16], [0.47, -0.03], [0.19, -0.11], [0, -0.47]];
      const all = [...points.map(([x, y]) => [x, y]), ...points.slice(1, -1).reverse().map(([x, y]) => [-x * r(0.94, 1.04), y + r(-0.02, 0.02)])];
      const X = ([x, y]) => [w / 2 + x * w * 0.98, h * 0.5 + y * h * 0.96];
      pen.beginPath();
      all.forEach((p, k) => { const q = all[(k + 1) % all.length]; const [ax, ay] = X(p); const [bx, by] = X(q); if (!k) pen.moveTo(ax, ay); const hollow = Math.hypot(q[0], q[1]) > Math.hypot(p[0], p[1]) ? 0.90 : 0.94; pen.quadraticCurveTo(w / 2 + ((ax + bx) / 2 - w / 2) * hollow, h * 0.5 + ((ay + by) / 2 - h * 0.5) * hollow, bx, by); });
      pen.closePath();
      const g = pen.createRadialGradient(w / 2, h * 0.7, 8, w / 2, h * 0.5, w * 0.55);
      g.addColorStop(0, body); g.addColorStop(1, deep);
      inside(cream ? '#D8D6A4' : g, () => {
        if (cream) { pen.save(); pen.translate(w / 2, h * 0.54); pen.scale(0.78, 0.80); pen.translate(-w / 2, -h * 0.52); pen.fillStyle = g; pen.beginPath(); all.forEach((p, k) => { const [ax, ay] = X([p[0] + r(-0.03, 0.03), p[1] + r(-0.03, 0.03)]); if (k) pen.lineTo(ax, ay); else pen.moveTo(ax, ay); }); pen.fill(); pen.restore(); }
        blotch(w, h, r, 16, ['16,40,14,0.28', '190,206,120,0.18'], 14, 50);
        const foot = X([0, 0.27]);
        for (const [x, y] of [[0, -0.44], [0.42, -0.02], [-0.42, -0.02], [0.29, 0.31], [-0.29, 0.31]]) {
          const tip = X([x, y]);
          line([foot, tip], 4, vein);
          for (let k = 1; k < 5; k += 1) { const u = k / 5.4; const at = [foot[0] + (tip[0] - foot[0]) * u, foot[1] + (tip[1] - foot[1]) * u]; const way = Math.atan2(tip[1] - foot[1], tip[0] - foot[0]); for (const s of [-1, 1]) line([at, [at[0] + Math.cos(way + s * 0.75) * 30 * (1.2 - u), at[1] + Math.sin(way + s * 0.75) * 30 * (1.2 - u)]], 1.5, vein); }
        }
      }, 'rgba(30,50,20,0.7)');
      line([[w / 2, h], X([0, 0.26])], 6, '#8E7A4A');
    });
    // Paper flower: one bract, thin as tissue, every vein of it showing.
    for (const [id, seed, a, b, vein] of [['bractA', 8, '#D41C64', '#F2589C', 'rgba(120,6,56,0.55)'], ['bractB', 9, '#E23A3C', '#FF8A78', 'rgba(140,16,22,0.5)'], ['bractC', 10, '#B4146E', '#E84CA8', 'rgba(90,4,60,0.55)']]) cell(id, seed, (w, h, r) => {
      const half = (s) => w * 0.47 * Math.sin(Math.PI * clamp(0.10 + s * 0.90) ** 0.82) ** 0.72;
      pen.beginPath();
      for (let k = 0; k <= 50; k += 1) pen.lineTo(w / 2 + half(k / 50) * (1 + 0.02 * Math.sin(k)), h - 5 - (h - 10) * (k / 50));
      for (let k = 50; k >= 0; k -= 1) pen.lineTo(w / 2 - half(k / 50) * (1 + 0.02 * Math.cos(k)), h - 5 - (h - 10) * (k / 50));
      pen.closePath();
      const g = pen.createLinearGradient(0, h, 0, 0);
      g.addColorStop(0, '#F6C8B8'); g.addColorStop(0.14, b); g.addColorStop(0.7, a); g.addColorStop(1, b);
      inside(g, () => {
        blotch(w, h, r, 12, ['255,220,230,0.22', '110,0,50,0.18'], 20, 60);
        for (let k = 0; k < 9; k += 1) { const y = h * (0.94 - k * 0.10); for (const s of [-1, 1]) { curve([w / 2, y], [w / 2 + s * 40, y - 22], [w / 2 + s * 100, y - 66], 2.2, vein); for (let q = 1; q < 4; q += 1) line([[w / 2 + s * q * 25, y - q * 15], [w / 2 + s * q * 25 + s * 4, y - q * 15 - 30]], 1.1, vein); } }
      }, 'rgba(120,10,50,0.4)');
      line([[w / 2, h], [w / 2, 12]], 3.4, vein);
    });
    // Its true flower: a small cream trumpet, five points.
    cell('flower', 11, (w, h) => {
      for (const [d, ink] of [[88, '#F0E6B8'], [70, '#FFFBE6']]) { pen.fillStyle = ink; pen.beginPath(); for (let k = 0; k <= 60; k += 1) { const a = (k / 60) * TAU; const e = d * (0.62 + 0.38 * Math.abs(Math.cos(a * 2.5)) ** 0.7); pen.lineTo(w / 2 + Math.sin(a) * e, h / 2 - Math.cos(a) * e); } pen.fill(); }
      const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, 30);
      g.addColorStop(0, '#6A8A2A'); g.addColorStop(0.5, '#E8C84A'); g.addColorStop(1, 'rgba(255,240,180,0)');
      pen.fillStyle = g; pen.fillRect(0, 0, w, h);
    });
    // Wandering jew: silver bands down a green leaf, purple between them.
    cell('jew', 12, (w, h, r) => {
      const half = (s) => w * 0.44 * Math.sin(Math.PI * clamp(0.13 + s * 0.87) ** 0.8) ** 0.8;
      pen.beginPath();
      for (let k = 0; k <= 50; k += 1) pen.lineTo(w / 2 + half(k / 50), h - 4 - (h - 8) * (k / 50));
      for (let k = 50; k >= 0; k -= 1) pen.lineTo(w / 2 - half(k / 50), h - 4 - (h - 8) * (k / 50));
      pen.closePath();
      inside('#4A2A52', () => {
        for (const s of [-1, 1]) for (const [x, wide, ink] of [[0.10, 17, '#3E6A44'], [0.24, 24, '#A8C4B4'], [0.40, 14, '#4A3A5A']]) { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); pen.moveTo(w / 2, h); pen.quadraticCurveTo(w / 2 + s * w * x * 1.7, h * 0.5, w / 2 + s * 3, 0); pen.stroke(); }
        for (let k = -9; k <= 9; k += 1) curve([w / 2 + k, h], [w / 2 + k * 13, h * 0.5], [w / 2, 0], 1.1, 'rgba(230,240,235,0.22)');
        blotch(w, h, r, 8, ['60,20,60,0.3', '220,235,225,0.25'], 14, 34);
      }, 'rgba(70,30,70,0.7)');
    });
    cell('small', 13, (w, h, r) => {
      pen.beginPath();
      pen.moveTo(w / 2, h - 14); pen.bezierCurveTo(w * 0.1, h, -w * 0.02, h * 0.45, w / 2, 6); pen.bezierCurveTo(w * 1.02, h * 0.45, w * 0.9, h, w / 2, h - 14);
      const g = pen.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#3C6A2A'); g.addColorStop(1, '#79A646');
      inside(g, () => { for (let k = 0; k < 7; k += 1) for (const s of [-1, 1]) curve([w / 2, h * (0.9 - k * 0.12)], [w / 2 + s * 30, h * (0.84 - k * 0.12)], [w / 2 + s * 74, h * (0.72 - k * 0.12)], 2, 'rgba(200,220,140,0.5)'); blotch(w, h, r, 7, ['30,60,20,0.3'], 12, 30); }, 'rgba(40,70,24,0.7)');
      line([[w / 2, h], [w / 2, 10]], 3, 'rgba(206,222,150,0.8)');
    });
    // Begonia: lopsided, its veins red from one point, silver between them, its edge toothed and flushed.
    cell('begonia', 14, (w, h, r) => {
      const foot = [w * 0.46, h * 0.80];
      const out = (a) => { const s = Math.sin(a / 2); return (0.20 + 0.60 * s ** 1.1) * (1 + 0.20 * Math.cos(a - 2.5)) * (1 + 0.018 * Math.sin(a * 31) + 0.03 * Math.sin(a * 9)); };
      const spot = (a, k = 1) => [foot[0] + Math.sin(a - Math.PI) * -out(a) * k * w * 0.62, foot[1] + Math.cos(a) * out(a) * k * h * 0.92];
      pen.beginPath();
      for (let k = 0; k <= 160; k += 1) pen.lineTo(...spot((k / 160) * TAU));
      pen.closePath();
      const g = pen.createRadialGradient(...foot, 10, w * 0.5, h * 0.45, w * 0.55);
      for (const [at, ink] of [[0, '#47602C'], [0.4, '#35602E'], [0.8, '#2A4C28'], [1, '#6A3A32']]) g.addColorStop(at, ink);
      const veins = [0.75, 1.45, 2.1, 2.7, 3.2, 3.75, 4.4, 5.15];
      inside(g, () => {
        blotch(w, h, r, 70, ['190,206,190,0.42', '210,220,205,0.36', '30,56,28,0.3'], 8, 30);
        for (const a of veins) {
          const tip = spot(a, 0.97);
          curve(foot, [(foot[0] + tip[0]) / 2 + r(-12, 12), (foot[1] + tip[1]) / 2 + r(-12, 12)], tip, 17, 'rgba(24,48,24,0.4)');
          curve(foot, [(foot[0] + tip[0]) / 2, (foot[1] + tip[1]) / 2], tip, 4.6, '#A84848');
          for (let k = 2; k < 6; k += 1) { const u = k / 6.2; const at = [foot[0] + (tip[0] - foot[0]) * u, foot[1] + (tip[1] - foot[1]) * u]; const way = Math.atan2(tip[1] - foot[1], tip[0] - foot[0]); for (const s of [-1, 1]) line([at, [at[0] + Math.cos(way + s * 0.6) * 64 * u, at[1] + Math.sin(way + s * 0.6) * 64 * u]], 2, 'rgba(176,88,80,0.8)'); }
        }
      }, '#7C3430');
      line([[foot[0], h], foot], 9, '#A2504A');
    });
    // Liverwort: flat ribbons forking and forking again, lapped over each other, dotted with pores, a few cups on them.
    cell('wort', 15, (w, h, r) => {
      const lobe = (x, y, a, long, wide, depth) => {
        const [x1, y1] = [x + Math.cos(a) * long, y + Math.sin(a) * long];
        const shade = ['#23461A', '#305A20', '#40702A', '#568634'][Math.min(3, depth)];
        curve([x, y], [(x + x1) / 2 + r(-6, 6), (y + y1) / 2 + r(-6, 6)], [x1, y1], wide + 7, 'rgba(14,30,10,0.55)');
        curve([x, y], [(x + x1) / 2, (y + y1) / 2], [x1, y1], wide, shade);
        curve([x, y], [(x + x1) / 2, (y + y1) / 2], [x1, y1], wide * 0.72, 'rgba(150,190,84,0.28)');
        curve([x, y], [(x + x1) / 2, (y + y1) / 2], [x1, y1], 3, 'rgba(24,54,16,0.55)');
        for (let k = 0; k < 16; k += 1) { const u = r(); const v = r(-0.4, 0.4) * wide; pen.fillStyle = k % 2 ? 'rgba(206,226,140,0.55)' : 'rgba(22,48,14,0.45)'; pen.beginPath(); pen.arc(x + (x1 - x) * u - Math.sin(a) * v, y + (y1 - y) * u + Math.cos(a) * v, 1.7, 0, TAU); pen.fill(); }
        if (depth < 3) for (const s of [-1, 1]) lobe(x1, y1, a + s * r(0.32, 0.62), long * r(0.62, 0.8), wide * 0.84, depth + 1);
      };
      for (let k = 0; k < 7; k += 1) lobe(w / 2 + r(-50, 50), h / 2 + r(-50, 50), (k / 7) * TAU + r(-0.45, 0.45), w * r(0.08, 0.155), w * r(0.075, 0.11), k % 3 ? 0 : 1);
      for (let k = 0; k < 7; k += 1) { const [x, y] = [w / 2 + r(-90, 90), h / 2 + r(-90, 90)]; for (const [d, ink] of [[13, 'rgba(18,40,12,0.8)'], [11, '#8AB850'], [7, '#2E5A1E'], [4, '#A6CC60']]) { pen.fillStyle = ink; pen.beginPath(); pen.arc(x, y, d, 0, TAU); pen.fill(); } }
    });
    // Moss as it stands along an edge: shoots, each feathered, some with a capsule on a wire.
    cell('fringe', 16, (w, h, r) => {
      for (let k = 0; k < 210; k += 1) {
        const x = r(-6, w + 6);
        const tall = h * r(0.32, 0.74) * (0.75 + 0.25 * Math.sin(x * 0.03) * Math.sin(x * 0.011 + 1));
        const lean = r(-16, 16);
        const ink = ['#2E4A16', '#44661E', '#5F8428', '#86A83A', '#A9C254'][Math.floor(clamp(k / 210 + r(-0.25, 0.25), 0, 0.99) * 5)];
        for (let q = 0; q < 11; q += 1) { const u = q / 11; const [px, py] = [x + lean * u * u, h - tall * u]; for (const s of [-1, 1]) line([[px, py], [px + s * (9 - u * 4), py - 10]], 2.6, ink); }
        if (k % 13 === 0) { curve([x + lean, h - tall], [x + lean, h - tall - 26], [x + lean + r(-10, 10), h - tall - r(30, 56)], 1.6, '#A2603A'); pen.fillStyle = '#C07A3C'; pen.beginPath(); pen.ellipse(x + lean + r(-8, 8), h - tall - 44, 3.6, 7, r(-0.6, 0.6), 0, TAU); pen.fill(); }
      }
    });
    cell('cushion', 17, (w, h, r) => {
      for (let k = 0; k < 900; k += 1) { const a = r(0, TAU); const d = Math.sqrt(r()); const [x, y] = [w / 2 + Math.cos(a) * d * w * 0.47, h / 2 + Math.sin(a) * d * h * 0.46]; const lit = clamp(1 - (y / h) * 0.9 + r(-0.25, 0.25)); for (let q = 0; q < 5; q += 1) line([[x, y], [x + Math.cos(q * 1.257 + k) * 8, y + Math.sin(q * 1.257 + k) * 8]], 2.6, ['#2A4414', '#3E601C', '#587E26', '#7DA036', '#A2BE50'][Math.floor(lit * 4.99)]); }
    });
    // Moss hung under a lip, its foot uppermost at the bottom of the cell: strands drawn out by the wet, a drop at the ends of some.
    cell('curtain', 18, (w, h, r) => {
      for (let k = 0; k < 120; k += 1) {
        const x0 = r(10, w - 10);
        const within = Math.sin((x0 / w) * Math.PI) ** 0.5;
        const long = h * r(0.25, 0.96) * within;
        const ink = ['#2A4418', '#3A5A20', '#50782A', '#6E9636', '#94B44A'][Math.floor(r(0, 4.99))];
        const wind = r(0.012, 0.03);
        for (let y = 0; y < long; y += 7) { const x = x0 + Math.sin(y * wind + k) * 9; const s = 1 - (y / long) * 0.7; for (const e of [-1, 1]) line([[x, h - y], [x + e * 10 * s, h - y - 9]], 3 * s + 0.8, ink); }
        if (k % 5 === 0) { pen.fillStyle = 'rgba(236,246,238,0.9)'; pen.beginPath(); pen.ellipse(x0 + Math.sin(long * wind + k) * 9, h - long - 4, 3, 5, 0, 0, TAU); pen.fill(); }
      }
    });
    cell('stem', 19, (w, h, r) => {
      pen.fillStyle = '#B8A88A'; pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 60; k += 1) line([[r(-40, w), r(0, h)], [r(0, w + 40), r(0, h)]].map(([x, y], q, all) => [x, all[0][1] + q * r(-3, 3)]), r(0.8, 2.4), k % 2 ? 'rgba(60,46,30,0.35)' : 'rgba(255,244,220,0.35)');
    });
    // Begonia's flowers: a loose head of them, pink going white.
    cell('budding', 20, (w, h, r) => {
      const heads = Array.from({ length: 17 }, () => [w / 2 + r(-0.42, 0.42) * w, h * r(0.10, 0.55)]);
      for (const [x, y] of heads) curve([w / 2, h], [w / 2 + (x - w / 2) * 0.3, h * 0.6], [x, y], 3, '#B45A54');
      heads.forEach(([x, y], k) => { const s = r(17, 27); for (let q = 0; q < 4; q += 1) { const a = q * 1.571 + k; const g = pen.createRadialGradient(x, y, 0, x, y, s * 1.4); g.addColorStop(0, '#FFF4F2'); g.addColorStop(1, k % 3 ? '#F0A0B0' : '#F8D0D0'); pen.fillStyle = g; pen.beginPath(); pen.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * (q % 2 ? 0.45 : 0.66), s * 0.42, a, 0, TAU); pen.fill(); } pen.fillStyle = '#F2C83C'; for (let q = 0; q < 6; q += 1) { pen.beginPath(); pen.arc(x + Math.cos(q) * 4, y + Math.sin(q) * 4, 2.6, 0, TAU); pen.fill(); } });
    });
  });
}

// Everything set out here in one mesh. giveWay keeps a leaf out of a walker's face.
export function plantings(room, material, { giveWay }) {
  const [position, normal, uv, color, loose, index] = [[], [], [], [], [], []];
  const r = dice(1871);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const down = V(0, -1, 0);
  const [T, S, N, P, Q] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  // A leaf from at, going out along way, its upper face toward up; it droops toward the ground along its length,
  // folds along its rib, cups, and twists. Its foot is a little darker than its tip.
  const blade = (at, way, up, { long, wide, segs = 1, cols = 2, droop = 0.4, fold = 0.3, cup = 0, twist = 0, cell, tint = [1, 1, 1], stir = 1, foot = 0.62, flip = false, sway0 = 0 }) => {
    const [cx, cy, cw, ch] = CELL[cell];
    const first = position.length / 3;
    const was = [position, normal, uv, color, loose, index].map((list) => list.length);
    let moved = 0;
    P.set(at.x ?? at[0], at.y ?? at[1], at.z ?? at[2]);
    T.set(way.x ?? way[0], way.y ?? way[1], way.z ?? way[2]).normalize();
    N.set(up.x ?? up[0], up.y ?? up[1], up.z ?? up[2]);
    S.crossVectors(T, N).normalize();
    if (S.lengthSq() < 0.5) S.set(1, 0, 0);
    N.crossVectors(S, T).normalize();
    for (let i = 0; i <= segs; i += 1) {
      const s = i / segs;
      if (i) {
        P.addScaledVector(T, long / segs);
        T.addScaledVector(down, droop / segs).normalize();
        S.addScaledVector(T, -S.dot(T)).normalize();
        if (twist) S.applyAxisAngle(T, twist / segs);
        N.crossVectors(S, T).normalize();
      }
      for (let j = 0; j <= cols; j += 1) {
        const q = (j / cols) * 2 - 1;
        const m = Math.abs(q);
        Q.copy(P).addScaledVector(S, q * wide * 0.5 * Math.cos(fold)).addScaledVector(N, (m * Math.sin(fold) - cup * m * m) * wide * 0.5);
        moved = Math.max(moved, giveWay(Q) ?? 0);
        position.push(Q.x, Q.y, Q.z);
        const tilt = -q * Math.sin(fold) * 0.8 + q * cup;
        normal.push(N.x + S.x * tilt, N.y + S.y * tilt, N.z + S.z * tilt);
        const u = flip ? 1 - j / cols : j / cols;
        uv.push((cx + 2 + u * (cw - 4)) / FRONDS[0], 1 - (cy + 2 + (1 - s) * (ch - 4)) / FRONDS[1]);
        const dim = foot + (1 - foot) * Math.min(1, s * 1.8);
        color.push(tint[0] * dim, tint[1] * dim, tint[2] * dim);
        loose.push(sway0 + stir * s * Math.min(1.4, long * 4));
        if (i < segs && j < cols) { const a = first + i * (cols + 1) + j; index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2); }
      }
    }
    // One that would have to go far out of a walker's way is not grown at all.
    if (moved > 0.03) [position, normal, uv, color, loose, index].forEach((list, k) => { list.length = was[k]; });
    return P.clone();
  };
  // A stalk through points, sides round (2: a flat one, seen from either face).
  const stalk = (points, r0, r1, tint, { sides = 3, segs = points.length * 2, sway = [0, 0] } = {}) => {
    const way = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : V(...p))));
    const [cx, cy, cw, ch] = CELL.stem;
    const first = position.length / 3;
    for (let i = 0; i <= segs; i += 1) {
      const s = i / segs;
      way.getPoint(s, P);
      way.getTangent(s, T);
      S.crossVectors(T, Math.abs(T.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0)).normalize();
      N.crossVectors(S, T);
      const wide = r0 + (r1 - r0) * s;
      for (let j = 0; j <= sides; j += 1) {
        const a = (j / sides) * (sides === 1 ? Math.PI : TAU);
        const [c, d] = [Math.cos(a), Math.sin(a)];
        Q.copy(P).addScaledVector(S, c * wide).addScaledVector(N, d * wide);
        giveWay(Q);
        position.push(Q.x, Q.y, Q.z);
        normal.push(S.x * c + N.x * d, S.y * c + N.y * d, S.z * c + N.z * d);
        uv.push((cx + 4 + (i % 2) * (cw - 8)) / FRONDS[0], 1 - (cy + 4 + (j / sides) * (ch - 8)) / FRONDS[1]);
        color.push(...tint);
        loose.push(sway[0] + (sway[1] - sway[0]) * s);
        if (i < segs && j < sides) { const b = first + i * (sides + 1) + j; index.push(b, b + sides + 1, b + 1, b + 1, b + sides + 1, b + sides + 2); }
      }
    }
    return way;
  };
  const tone = (k = 1, spread = 0.18) => { const v = r(1 - spread, 1 + spread) * k; return [v * r(0.88, 1.14), v, v * r(0.78, 1.05)]; };
  const dir = (yaw, pitch) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

  // A ladder fern's frond: leaflets either side of a wire, each hung a little off the last, longest a third along.
  const frond = (at, yaw, pitch, long, bend, k = 1, pairs = 17) => {
    const points = [];
    const p = V(...at);
    let a = pitch;
    for (let i = 0; i <= 6; i += 1) { points.push(p.clone()); p.addScaledVector(dir(yaw + (i / 6) * r(-0.12, 0.12), a), long / 6); a -= bend / 6; }
    const way = stalk(points, 0.0032, 0.0012, [0.62, 0.42, 0.24], { sides: 1, segs: 6, sway: [0, 0.9 * long] });
    const old = r() < 0.12;
    for (let i = 0; i < pairs; i += 1) {
      const u = 0.10 + 0.90 * (i / pairs);
      const c = way.getPoint(u);
      const t = way.getTangent(u);
      const side = V(0, 0, 0).crossVectors(t, V(0, 1, 0)).normalize();
      const up = V(0, 0, 0).crossVectors(side, t).normalize();
      const size = long * 0.17 * Math.sin(Math.PI * clamp(0.16 + u * 0.80)) ** 0.75;
      for (const s of [-1, 1]) {
        const out = side.clone().multiplyScalar(s).addScaledVector(t, 0.28 + u * 0.5).addScaledVector(up, r(-0.16, 0.10));
        blade(c, out, up, { long: size * r(0.9, 1.08), wide: size * 0.36, segs: 1, cols: 1, droop: 0, fold: 0, twist: 0, cell: 'pinna', tint: old ? [1.5, 1.0, 0.5] : tone(k * (0.86 + 0.3 * u), 0.10), foot: 0.8, stir: 0.6, flip: s < 0, sway0: 0.9 * long * u });
      }
    }
  };
  const ladder = (at, n, long, { k = 1, yaw = 0, arc = TAU, rise = [0.5, 1.2], bend = [1.3, 2.2], pairs = 17 } = {}) => { for (let q = 0; q < n; q += 1) frond(at, yaw + (arc === TAU ? q * 2.4 : (q / Math.max(1, n - 1) - 0.5) * arc) + r(-0.2, 0.2), r(...rise), long * r(0.72, 1.1), r(...bend), k, pairs); };
  // Hart's tongue: a shuttlecock of straps.
  const hart = (at, m, n, long, k = 1) => {
    const face = Math.atan2(m[0], m[2]);
    for (let q = 0; q < n; q += 1) { const yaw = face + ((q + r(0.2, 0.8)) / n - 0.5) * 3.4; blade(at, dir(yaw, r(0.45, 1.15)), dir(yaw + Math.PI, 0.9), { long: long * r(0.65, 1.1), wide: long * 0.19, segs: 6, droop: r(1.5, 2.5), fold: 0.22, twist: r(-0.5, 0.5), cell: 'hart', tint: tone(k), foot: 0.5, stir: 1.1, flip: q % 2 > 0 }); }
  };
  // Maidenhair: black wires, forking, each hung with small fans that never lie the same way.
  const maiden = (at, m, n, long, k = 1) => {
    const face = Math.atan2(m[0], m[2]);
    for (let q = 0; q < n; q += 1) {
      const yaw = face + r(-1.4, 1.4);
      const [a, b] = [r(0.5, 1.2), long * r(0.7, 1.15)];
      const p0 = V(...at);
      const p1 = p0.clone().addScaledVector(dir(yaw, a), b * 0.45);
      const p2 = p1.clone().addScaledVector(dir(yaw + r(-0.3, 0.3), a - 1.0), b * 0.38);
      const p3 = p2.clone().addScaledVector(dir(yaw, a - 2.0), b * 0.30);
      const way = stalk([p0, p1, p2, p3], 0.0027, 0.0014, [0.16, 0.10, 0.07], { sides: 1, segs: 5, sway: [0, long * 2.4] });
      for (let f = 0; f < 13; f += 1) {
        const u = 0.30 + 0.70 * (f / 12);
        const c = way.getPoint(u);
        const s = f % 2 ? 1 : -1;
        const wing = yaw + s * r(0.7, 1.7);
        const off = (f < 9 ? 0.012 : 0.004) * r(0.4, 1.3);
        c.addScaledVector(dir(wing, 0.1), off);
        blade(c, dir(wing, r(-0.5, 0.25)), dir(wing + Math.PI, r(0.7, 1.4)), { long: long * 0.105 * r(0.75, 1.2), wide: long * 0.115, segs: 1, cols: 1, droop: 0.2, fold: 0, cell: f % 3 ? 'fanA' : 'fanB', tint: tone(k * 1.05, 0.15), foot: 0.85, stir: 1.4, sway0: long * 2.4 * u });
      }
    }
  };
  const begonia = (at, n, size, { yaw = 0, arc = TAU, k = 1, bloom = 1 } = {}) => {
    for (let q = 0; q < n; q += 1) {
      const y = yaw + ((q + r(0.2, 0.8)) / n - 0.5) * arc;
      const end = V(...at).addScaledVector(dir(y, r(0.5, 1.2)), size * r(0.6, 1.25));
      stalk([V(...at), V(...at).lerp(end, 0.55).add(V(0, size * 0.12, 0)), end], 0.004, 0.003, [0.78, 0.30, 0.26], { sides: 3, segs: 3, sway: [0, 0.4] });
      const s = size * r(0.75, 1.15);
      blade(end.clone().addScaledVector(dir(y, 0), -s * 0.18), dir(y, r(-0.35, 0.2)), dir(y + Math.PI, 1.2), { long: s, wide: s * 0.95, segs: 3, cols: 2, droop: r(0.5, 1.0), fold: 0.24, cup: 0.12, cell: 'begonia', tint: tone(k), foot: 0.85, stir: 0.7, sway0: 0.4, flip: q % 2 > 0 });
    }
    for (let q = 0; q < bloom; q += 1) { const y = yaw + r(-0.8, 0.8); const s = size * r(0.8, 1.0); blade(V(...at).add(V(0, size * 0.35, 0)), dir(y, 1.15), dir(y + Math.PI, 0.4), { long: s, wide: s * 1.3, segs: 2, cols: 2, droop: 0.6, fold: 0.25, cell: 'budding', foot: 0.95, stir: 1 }); }
  };
  // A trail that hangs from at: leaves by turns down it, each on its own short stalk, smallest at the tip. One
  // that is only seen from "far" has its leaves flat.
  const trail = (at, long, { kind = 'ivy', yaw = 0, out = 0.08, size = 0.072, step = 0.05, k = 1, spread = 0.10, far = false } = {}) => {
    const points = [V(...at)];
    const lean = r(-0.5, 0.5);
    for (let i = 1; i <= 5; i += 1) { const u = i / 5; points.push(V(at[0] + Math.sin(yaw) * out * Math.min(1, u * 3) + Math.cos(yaw) * (spread * lean * u + r(-0.03, 0.03)), at[1] + 0.03 * Math.sin(Math.min(1, u * 3) * Math.PI) - long * u, at[2] + Math.cos(yaw) * out * Math.min(1, u * 3) - Math.sin(yaw) * (spread * lean * u + r(-0.03, 0.03)))); }
    const way = stalk(points, 0.0034, 0.0014, kind === 'jew' ? [0.62, 0.34, 0.48] : [0.52, 0.42, 0.28], { sides: 1, segs: far ? 5 : 8, sway: [0, Math.min(3.2, long * 2.4)] });
    const n = Math.round(long / step);
    const breed = r();
    for (let q = 0; q < n; q += 1) {
      const u = (q + 0.5) / n;
      const c = way.getPoint(u);
      const s = size * (1.05 - 0.62 * u ** 1.6) * r(0.78, 1.16);
      const wing = yaw + (q % 2 ? 1 : -1) * r(0.35, 1.25);
      const stem = kind === 'jew' ? 0 : s * 0.35;
      c.addScaledVector(dir(wing, 0.2), stem);
      const cell = kind === 'jew' ? 'jew' : kind === 'fig' ? 'small' : u > 0.72 ? 'ivyB' : breed < 0.3 ? 'ivyC' : q % 5 === 3 ? 'ivyB' : 'ivyA';
      blade(c, dir(wing, r(-1.15, -0.25)), dir(wing, r(0.5, 1.1)), { long: s * (kind === 'jew' ? 1.25 : 1), wide: s * (kind === 'jew' ? 0.55 : 0.98), segs: kind === 'jew' ? 2 : 1, cols: far ? 1 : 2, droop: 0.35, fold: far ? 0 : r(0.12, 0.4), cell, tint: tone(k, 0.2), foot: 0.8, stir: 1.2, sway0: Math.min(3.2, long * 2.4) * u, flip: q % 3 > 0 });
    }
  };
  // Paper flower: a cane that arches out and over, its flowers in threes toward its end.
  const paper = (at, yaw, long, { bracts = ['bractA', 'bractC'], n = 18, k = 1, rise = 0.5, bend = 1.7 } = {}) => {
    const points = [];
    const p = V(...at);
    let a = rise;
    for (let i = 0; i <= 6; i += 1) { points.push(p.clone()); p.addScaledVector(dir(yaw + 0.25 * Math.sin(i + long * 9), a), long / 6); a -= bend / 6; }
    const way = stalk(points, 0.007, 0.0022, [0.50, 0.42, 0.28], { sides: 3, segs: 8, sway: [0, long * 1.3] });
    for (let q = 0; q < n; q += 1) {
      const u = 0.22 + 0.78 * (q / (n - 1)) ** 0.85;
      const c = way.getPoint(u);
      const face = r(0, TAU);
      c.addScaledVector(dir(face, r(-0.4, 0.9)), r(0.015, 0.075));
      const axis = dir(face, r(-0.3, 0.8));
      const [a1, a2] = [V(0, 0, 0).crossVectors(axis, V(0.3, 1, 0.2)).normalize(), V(0, 0, 0)];
      a2.crossVectors(axis, a1);
      const size = r(0.044, 0.066);
      const cell = bracts[q % bracts.length];
      const paint = tone(k, 0.14);
      const spin = r(0, 2);
      for (let f = 0; f < 3; f += 1) { const t = spin + f * 2.094; const way2 = a1.clone().multiplyScalar(Math.cos(t)).addScaledVector(a2, Math.sin(t)).addScaledVector(axis, 0.62); blade(c, way2, axis.clone().negate(), { long: size, wide: size * 0.86, segs: 1, cols: 2, droop: 0.1, fold: 0.34, cell, tint: paint, foot: 0.9, stir: 1.2, sway0: long * 1.3 * u }); }
      if (q % 2) blade(c.clone().addScaledVector(axis, 0.012), a1, axis, { long: 0.016, wide: 0.016, cols: 1, droop: 0, fold: 0, cell: 'flower', foot: 1, stir: 0, sway0: long * 1.3 * u });
      if (q % 2 === 0) blade(way.getPoint(Math.max(0, u - 0.05)), dir(face + 2, r(-0.6, 0.4)), dir(face, 1.0), { long: r(0.05, 0.075), wide: 0.042, cols: 2, droop: 0.3, fold: 0.25, cell: 'small', tint: tone(0.95), stir: 1.2, sway0: long * 1.3 * u });
    }
  };

  // The rock's own: set where the stone suits them.
  const onRock = (crag, plain) => {
    const [P0, N0, L0] = ['position', 'normal', 'lore'].map((name) => crag.attributes[name].array);
    const count = P0.length / 3;
    const pick = (n, apart, test) => {
      const got = [];
      for (let tries = 0; got.length < n && tries < n * 260; tries += 1) {
        const q = Math.floor(r(0, count - 0.01));
        const p = [P0[q * 3], P0[q * 3 + 1], P0[q * 3 + 2]];
        const m = [N0[q * 3], N0[q * 3 + 1], N0[q * 3 + 2]];
        const [open, wet, damp] = [L0[q * 4], L0[q * 4 + 1], L0[q * 4 + 2]];
        if (!test(p, m, open, wet, damp) || got.some((g) => Math.hypot(g.p[0] - p[0], g.p[1] - p[1], g.p[2] - p[2]) < apart)) continue;
        got.push({ p, m, wet, damp });
      }
      return got;
    };
    const part = plain ? 0.35 : 0.84;
    const seen = (p) => p[0] < -3.6 && p[1] < 0 ? false : p[1] > -4.75;
    const flat = (m) => { const a = V(...m); const s = V(0, 0, 0).crossVectors(a, V(r(-1, 1), r(-1, 1), r(-1, 1))).normalize(); return [s, a]; };
    // Liverwort, flat on the wet.
    for (const { p, m } of pick(78 * part, 0.11, (q, n, open, wet, damp) => seen(q) && open > 0.35 && wet < 0.75 && damp > 0.45 && n[1] > -0.5)) { const [way, up] = flat(m); for (let q = 0; q < 2; q += 1) { const s = r(0.06, 0.13); const turn = way.clone().applyAxisAngle(up, r(0, TAU)); const at = V(...p).addScaledVector(up, 0.008 + q * 0.004).addScaledVector(turn, r(0.0, 0.05)); blade(at, turn, up, { long: s, wide: s * r(0.7, 1.05), segs: 1, cols: 2, droop: 0.15, fold: -0.16, cell: 'wort', tint: tone(0.72), foot: 1, stir: 0, flip: q > 1 }); } }
    // Moss: cushions on the ledges, a fringe at their lips, curtains under them.
    for (const { p, m } of pick(66 * part, 0.10, (q, n, open, wet, damp) => seen(q) && n[1] > 0.55 && wet < 0.5 && damp > 0.12)) { const [way, up] = flat(m); const s = r(0.10, 0.22); const at = V(...p).addScaledVector(up, 0.004).addScaledVector(way, -s / 2); blade(at, way, up, { long: s, wide: s * 0.9, segs: 2, cols: 2, droop: 0, fold: -0.36, cell: 'cushion', tint: tone(1.0), foot: 1, stir: 0 }); }
    for (const { p, m } of pick(170 * part, 0.07, (q, n, open, wet, damp) => seen(q) && n[1] > 0.12 && n[1] < 0.93 && open > 0.45 && wet < 0.55 && damp > 0.14)) { const out = V(...m); const s = r(0.07, 0.15); blade(V(...p).addScaledVector(out, -0.012), V(m[0], m[1] * 0.45, m[2]), V(-out.x * 0.4, 1, -out.z * 0.4), { long: s * 0.40, wide: s, segs: 2, cols: 1, droop: 1.1, fold: 0, cell: 'fringe', tint: tone(1.05), foot: 0.7, stir: 0.15, flip: r() < 0.5 }); }
    for (const { p, m } of pick(64 * part, 0.12, (q, n, open, wet, damp) => seen(q) && n[1] < -0.25 && n[1] > -0.95 && damp > 0.35 && q[1] > -4.2)) { const s = r(0.12, 0.34); const out = V(m[0], 0, m[2]).normalize(); blade(V(...p).addScaledVector(V(...m), -0.01), V(out.x * 0.15, -1, out.z * 0.15), out, { long: s, wide: s * r(0.5, 0.9), segs: 2, cols: 2, droop: 0.2, fold: -0.25, cell: 'curtain', tint: tone(0.72), foot: 0.6, stir: 0.5, flip: r() < 0.5 }); }
    // Ferns root in its pockets, close to the wet and out of the water's way.
    for (const { p, m } of pick(8 * part, 0.42, (q, n, open, wet, damp) => seen(q) && q[1] > -3.6 && n[1] > 0.3 && wet < 0.35 && damp > 0.2 && open < 0.9)) hart(p, m, 8, r(0.26, 0.40), 1.0);
    for (const { p, m } of pick(13 * part, 0.30, (q, n, open, wet, damp) => seen(q) && q[1] > -4.0 && Math.abs(n[1]) < 0.75 && wet < 0.4 && damp > 0.35)) maiden(p, m, 6, r(0.20, 0.32), 1.0);
    for (const { p, m } of pick(8 * part, 0.55, (q, n, open, wet, damp) => seen(q) && n[1] > 0.25 && wet < 0.2 && damp > 0.06 && q[1] > -4.4)) ladder(p, 7, r(0.42, 0.62), { yaw: Math.atan2(m[0], m[2]), arc: 3.0, k: 1.05, pairs: 14 });
    for (const { p, m } of pick(5 * part, 0.6, (q, n, open, wet, damp) => seen(q) && n[1] > 0.5 && wet < 0.25 && damp > 0.25)) begonia(p, 5, r(0.13, 0.18), { yaw: Math.atan2(m[0], m[2]), arc: 3.4 });
    for (const { p, m } of pick(17 * part, 0.16, (q, n, open, wet, damp) => q[1] > -1.1 && q[2] > -5.2 && n[1] > 0.0 && n[1] < 0.8 && open > 0.6 && wet < 0.12 && damp < 0.5)) trail(p, r(0.35, 0.95), { yaw: Math.atan2(m[0], m[2]), k: 1.0, kind: r() < 0.3 ? 'fig' : 'ivy', size: 0.062 });
    // On its dry side, over the hall, fig and ivy come down from the shelf.
    for (const { p, m } of pick(8 * part, 0.24, (q, n, open) => q[2] < -5.45 && q[1] > -2.2 && q[1] < -0.7 && n[2] < 0.1 && n[1] < 0.7 && open > 0.5)) trail(p, r(0.5, 1.7), { yaw: Math.atan2(m[0], m[2]), kind: r() < 0.6 ? 'fig' : 'ivy', size: 0.066, step: 0.05, out: 0.05 });
  };
  const done = (name) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.setAttribute('loose', new THREE.Float32BufferAttribute(loose, 1));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    room.add(mesh);
    return mesh;
  };
  return { ladder, hart, maiden, begonia, trail, paper, onRock, done, r };
}
