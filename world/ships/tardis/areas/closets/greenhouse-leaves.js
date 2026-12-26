// The leaves of the greenhouse, every one on one picture: each in its own cell, its stalk at the cell's
// foot and its tip at the top, clear outside its edge. greenhouse.js bends strips of it into plants.
import { canvasTex } from './kit.js';

const TAU = Math.PI * 2;
// Numbers from 0 to 1, always the same from the same start.
export const dice = (seed) => {
  let s = seed * 7919 + 17;
  return (lo = 0, hi = 1) => {
    s = (s * 16807 + 11) % 2147483647;
    return lo + (hi - lo) * (s / 2147483647);
  };
};
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

// Cells are [x, y, w, h] in pixels.
export const LEAVES = [2048, 2048];
export const CELL = {
  banana: [0, 0, 256, 1024], torn: [256, 0, 256, 1024], palm: [512, 0, 512, 1024], tree: [1024, 0, 512, 1024], monstera: [1536, 0, 512, 512], taro: [1536, 512, 512, 512],
  boston: [0, 1024, 256, 512], fibre: [256, 1024, 512, 64], bark: [256, 1088, 512, 64], ivy: [256, 1152, 128, 384], wisteria: [384, 1152, 128, 384], spill: [512, 1152, 512, 384],
  thicket: [1024, 1024, 512, 384], blooms: [1536, 1024, 512, 384], moss: [1024, 1408, 1024, 128],
  ivyleaf: [0, 1536, 256, 256], orchid: [256, 1536, 256, 256], calathea: [0, 1792, 256, 256], caladium: [256, 1792, 256, 256], maiden: [512, 1536, 512, 512],
  alien: [1024, 1536, 128, 512], glow: [1152, 1536, 128, 512], petal: [1280, 1536, 128, 192], bougain: [1408, 1536, 128, 512], pad: [1536, 1536, 512, 512],
};

export function leafPicture() {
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
    for (const [id, seed, pairs, lobes, inks] of [['boston', 5, 34, 5, ['#4E7A30', '#3E6828', '#7A9C44']]]) cell(id, seed, (w, h, r) => {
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
      ivy(w / 2, h * 0.5, w * 0.98, 0, '#6E8A46', '#3A622C', 'rgba(176,196,120,0.75)');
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
        const y = h - (1 - deep * 0.72) * (h - top) * r(0.75, 0.96) + 70 * (1 - deep * 0.4);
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
    // Paper flowers, crimson and magenta, three bracts to each, in a hanging spray.
    cell('bougain', 25, (w, h, r) => {
      pen.translate(0, h);
      pen.scale(1, -1);
      for (let k = 0; k < 330; k += 1) {
        const y = r(4, h - 8);
        const room = 0.44 * Math.sin(Math.PI * clamp(0.16 + (y / h) * 0.84)) ** 0.7;
        const x = w * (0.5 + r(-1, 1) * room);
        if (k % 4 === 0) { blade(x, y, r(14, 22), r(7, 10), r(-2.6, 2.6), inks[Math.floor(r(1, 4.9))], 'rgba(214,226,150,0.35)'); continue; }
        const s = r(6, 10);
        const ink = ['#D81E78', '#F0469A', '#B01464', '#E8325A', '#FF7AB4'][Math.floor(r(0, 4.99))];
        for (let q = 0; q < 3; q += 1) {
          const a = q * 2.094 + k;
          pen.fillStyle = ink;
          pen.beginPath();
          pen.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.78, s * 0.5, a, 0, TAU);
          pen.fill();
        }
        pen.fillStyle = '#FFF2C8';
        pen.beginPath();
        pen.arc(x, y, 1.6, 0, TAU);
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
        for (let y = (1 - within) * r(0, 60) + r(0, 1) ** 2 * 90; y < drop; y += r(7, 11)) {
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
    // Tree fern: a frond twice cut, each of its long quills a small frond of its own, paler to the tips.
    cell('tree', 61, (w, h, r) => {
      const quills = 27;
      for (let k = quills; k >= 0; k -= 1) {
        const u = 0.07 + 0.92 * (k / quills);
        for (const s of [-1, 1]) {
          const long = w * 0.485 * Math.sin(Math.PI * clamp(0.13 + u * 0.86)) ** 0.8 * r(0.9, 1.02);
          const lift = long * (0.16 + 0.42 * u);
          const y0 = h * (1 - u);
          const old = r() < 0.06;
          const n = Math.max(4, Math.round(long / 10));
          for (let q = n; q >= 0; q -= 1) {
            const v = (q + 0.6) / (n + 1);
            const x = w / 2 + s * long * v;
            const y = y0 - lift * v * v * 0.55 - lift * v * 0.45;
            const size = 22 * (1 - v * 0.72) * (0.55 + 0.45 * Math.sin(Math.PI * clamp(0.2 + u * 0.75)));
            for (const e of [-1, 1]) {
              pen.fillStyle = old ? ['#8A6A34', '#A07C3C'][q % 2] : v > 0.7 ? ['#6F9A3E', '#7FA848', '#5F8C38'][Math.floor(r(0, 2.99))] : ['#3C6A2A', '#477830', '#2F5A24', '#548436'][Math.floor(r(0, 3.99))];
              pen.beginPath();
              pen.ellipse(x + s * size * 0.12, y + e * size * 0.42, size * 0.24, size * 0.56, s * e * 0.5, 0, TAU);
              pen.fill();
            }
          }
          line(Array.from({ length: 7 }, (_, q) => { const v = q / 6; return [w / 2 + s * long * v, y0 - lift * v * v * 0.55 - lift * v * 0.45]; }), 1.7, old ? '#6E5428' : 'rgba(186,196,110,0.85)');
        }
      }
      line([[w / 2, h], [w / 2, h * 0.5]], 7, '#5A4424');
      line([[w / 2, h * 0.52], [w / 2, h * 0.01]], 4, '#8C8240');
    });
    // Elephant's ear: a great arrowhead, its ribs standing pale, the skin between them quilted.
    cell('taro', 62, (w, h, r) => {
      const ear = () => {
        pen.beginPath();
        pen.moveTo(w / 2, h * 0.74);
        pen.bezierCurveTo(w * 0.46, h * 0.98, w * 0.2, h * 1.04, w * 0.13, h * 0.84);
        pen.bezierCurveTo(w * 0.02, h * 0.62, w * 0.16, h * 0.3, w / 2, h * 0.01);
        pen.bezierCurveTo(w * 0.84, h * 0.3, w * 0.98, h * 0.62, w * 0.87, h * 0.84);
        pen.bezierCurveTo(w * 0.8, h * 1.04, w * 0.54, h * 0.98, w / 2, h * 0.74);
      };
      ear();
      const g = pen.createRadialGradient(w / 2, h * 0.7, 10, w / 2, h * 0.55, w * 0.62);
      for (const [at, ink] of [[0, '#6E9440'], [0.35, '#42702E'], [0.85, '#2E5826'], [1, '#527C34']]) g.addColorStop(at, ink);
      pen.fillStyle = g;
      pen.fill();
      pen.save();
      pen.clip();
      const ribs = [[-0.36, 0.95], [-0.42, 0.72], [-0.41, 0.54], [-0.35, 0.38], [-0.26, 0.25], [-0.15, 0.13]];
      for (const s of [-1, 1]) ribs.forEach(([x, y], k) => {
        const from = k < 2 ? 0.735 : 0.735 - (k - 1) * 0.125;
        const path = (dx, dy) => { pen.beginPath(); pen.moveTo(w / 2, h * from + dy * 0.4); pen.quadraticCurveTo(w / 2 + s * w * Math.abs(x) * 0.55, h * (from * 0.52 + y * 0.48) + dy, w / 2 - s * w * x * 1.05 + dx, h * y + dy); pen.stroke(); };
        pen.strokeStyle = 'rgba(16,40,14,0.3)';
        pen.lineWidth = 22;
        path(0, 13);
        pen.strokeStyle = 'rgba(134,170,84,0.25)';
        pen.lineWidth = 12;
        path(0, -9);
        pen.strokeStyle = '#AFC47A';
        pen.lineWidth = 4.4;
        path(0, 0);
        for (let q = 0; q < 7; q += 1) {
          const v = 0.24 + q * 0.11;
          const px = w / 2 - s * w * x * v;
          const py = h * (from + (y - from) * v);
          line([[px, py], [px - s * w * x * 0.05, py - 16], [px - s * w * x * 0.05 + r(-4, 4), py - 34]], 1.1, 'rgba(180,200,120,0.4)');
        }
      });
      pen.restore();
      line([[w / 2, h], [w / 2, h * 0.72]], 8, '#8AA050');
      line([[w / 2, h * 0.74], [w / 2, h * 0.02]], 7, '#BCCE88');
    });
    // The great water lily's pad: ribs forking out from the middle, a raised rim red without.
    cell('pad', 63, (w, h, r) => {
      const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
      for (const [at, ink] of [[0, '#8AA04C'], [0.12, '#5E8436'], [0.7, '#466E2C'], [0.86, '#5E8036'], [0.92, '#7C8A46'], [1, '#8A5644']]) g.addColorStop(at, ink);
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 22; k += 1) {
        const a = (k / 22) * TAU + r(-0.04, 0.04);
        const go = (a0, d0, d1, width, ink) => { line([[w / 2 + Math.cos(a0) * d0, h / 2 + Math.sin(a0) * d0], [w / 2 + Math.cos(a0) * d1, h / 2 + Math.sin(a0) * d1]], width, ink); };
        go(a, 0, w * 0.27, 3.4, 'rgba(178,190,110,0.85)');
        for (const f of [-1, 1]) {
          line([[w / 2 + Math.cos(a) * w * 0.25, h / 2 + Math.sin(a) * w * 0.25], [w / 2 + Math.cos(a + f * 0.07) * w * 0.36, h / 2 + Math.sin(a + f * 0.07) * w * 0.36], [w / 2 + Math.cos(a + f * 0.09) * w * 0.47, h / 2 + Math.sin(a + f * 0.09) * w * 0.47]], 2.2, 'rgba(170,184,104,0.7)');
        }
        for (let q = 1; q < 9; q += 1) { const d = w * 0.05 * q; pen.strokeStyle = 'rgba(28,50,18,0.28)'; pen.lineWidth = 1.6; pen.beginPath(); pen.arc(w / 2, h / 2, d + r(-3, 3), a, a + 0.29); pen.stroke(); }
      }
      for (let k = 0; k < 60; k += 1) { pen.fillStyle = k % 3 ? 'rgba(200,180,90,0.25)' : 'rgba(70,46,24,0.35)'; pen.beginPath(); pen.ellipse(r(20, w - 20), r(20, h - 20), r(2, 9), r(1, 6), r(0, 3), 0, TAU); pen.fill(); }
    });
    // A frond from no Earthly bed: indigo, beaded with lights down every quill (they glow).
    cell('glow', 64, (w, h, r) => {
      for (let k = 0; k < 26; k += 1) {
        const u = 0.06 + 0.92 * (k / 26);
        for (const s of [-1, 1]) {
          const long = w * 0.47 * Math.sin(Math.PI * clamp(0.18 + u * 0.8)) ** 0.7;
          const y = h * (1 - u);
          pen.fillStyle = k % 2 ? '#1C1440' : '#241A4E';
          pen.beginPath();
          pen.moveTo(w / 2, y + 8);
          pen.quadraticCurveTo(w / 2 + s * long * 0.7, y - 6, w / 2 + s * long, y - 26);
          pen.quadraticCurveTo(w / 2 + s * long * 0.4, y - 18, w / 2, y - 6);
          pen.fill();
          for (let q = 1; q <= 3; q += 1) {
            const v = q / 3.2;
            pen.fillStyle = q === 3 ? '#F0C8FF' : '#A070FF';
            pen.beginPath();
            pen.arc(w / 2 + s * long * v, y - 2 - 20 * v * v, 1.4 + q * 0.75, 0, TAU);
            pen.fill();
          }
        }
      }
      line([[w / 2, h], [w / 2, 4]], 3, '#6A48C8');
    });
    // A palm's trunk, ringed where old fronds fell, fibre between. Along it is across the picture.
    cell('bark', 65, (w, h, r) => {
      pen.fillStyle = '#7A6448';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 90; k += 1) { const y = r(0, h); const x = r(-20, w); line([[x, y], [x + r(30, 90), y + r(-5, 5)]], r(2, 5), r() < 0.55 ? 'rgba(44,30,18,0.16)' : 'rgba(196,168,126,0.13)'); }
      for (let x = 6; x < w; x = x > w - 5 ? w : Math.min(w - 4, x + r(52, 84))) {
        const lean = r(-6, 6);
        line([[x, 0], [x + lean, h / 2], [x, h]], 9, 'rgba(40,26,14,0.42)');
        line([[x + 9, 0], [x + 9 + lean, h / 2], [x + 9, h]], 6, 'rgba(206,180,140,0.30)');
      }
    });
    // A mat of moss and small wet things, ragged at its top and foot.
    cell('moss', 66, (w, h, r) => {
      for (let k = 0; k < 1500; k += 1) {
        const x = r(-4, w + 4);
        const edge = 14 + 12 * Math.sin(x * 0.05) * Math.sin(x * 0.017 + 2);
        const y = r(edge, h - edge * 0.8);
        pen.fillStyle = ['#2E4218', '#415C1E', '#587828', '#7C9834', '#243816'][Math.floor(r(0, 4.99))];
        pen.beginPath();
        pen.ellipse(x, y, r(2, 5.5), r(1.2, 3), r(0, 3), 0, TAU);
        pen.fill();
      }
    });
    // Time on all of them: leaves are never one green. Mottled, scarred, dulled toward the foot.
    const r = dice(97);
    for (const [id, dark] of [['banana', 0.3], ['torn', 0.34], ['palm', 0.3], ['tree', 0.12], ['monstera', 0.24], ['taro', 0.1], ['boston', 0.22], ['ivy', 0.24], ['ivyleaf', 0.22], ['thicket', 0.3], ['spill', 0.3], ['maiden', 0.22], ['calathea', 0.24], ['caladium', 0.12], ['blooms', 0.12]]) {
      const [x, y, w, h] = CELL[id];
      pen.save();
      pen.beginPath();
      pen.rect(x, y, w, h);
      pen.clip();
      pen.globalCompositeOperation = 'source-atop';
      pen.fillStyle = 'rgba(26,40,18,' + dark + ')';
      pen.fillRect(x, y, w, h);
      for (let k = 0; k < (w * h) / 900; k += 1) {
        const q = r();
        pen.fillStyle = q < 0.45 ? 'rgba(14,30,12,0.16)' : q < 0.85 ? 'rgba(196,206,120,0.10)' : q < 0.96 ? 'rgba(150,110,50,0.22)' : 'rgba(70,40,20,0.5)';
        pen.beginPath();
        const s = q > 0.96 ? r(1, 3) : r(3, 15);
        pen.ellipse(x + r(0, w), y + r(0, h), s, s * r(0.4, 1), r(0, 3), 0, TAU);
        pen.fill();
      }
      pen.restore();
    }
  });
}
