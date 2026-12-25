// The pictures the squash court is drawn with: its plaster and the marks on it, its boards, its
// boards of names, what is seen through its great window, and the cloths and strings of the kit.
import { THREE, canvasTex, tiling, scatter } from './kit.js';
import { TAU, gallifreyan } from '../../kit.js';

// A picture drawn in w by h, on a canvas `k` times that.
const scaled = (w, h, k, draw) => canvasTex(w * k, h * k, (pen) => { pen.scale(k, k); draw(pen, w, h); });
export const rgb = (r, g, b, a = 1) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
const soft = (pen, x, y, r, stops) => {
  const g = pen.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, ink] of stops) g.addColorStop(at, ink);
  pen.fillStyle = g;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
};

// Lime plaster rolled white over and over, `px` to the metre, its foot at the picture's own: trowel
// sweeps, damp stains, the edges of old patches, hair cracks, and what the ball and rackets leave.
// `ball(a, b)` gives where a mark lands, [across, up] in metres; `cracks` start at [x, y, bearing, long].
export function plaster(pen, w, h, seed, { px, ball, marks = 0, cracks = [], foot = true, ground = false }) {
  const r = (k) => scatter(seed * 31.7 + k);
  pen.fillStyle = '#E4DBC6';
  pen.fillRect(0, 0, w, h);
  const area = (w * h) / (px * px);
  for (let k = 0; k < area * 1.6; k += 1) soft(pen, r(k * 3.1) * w, r(k * 5.3 + 1) * h, (0.25 + r(k * 7.7 + 2) * 0.9) * px, [[0, [rgb(255, 250, 236, 0.3), rgb(168, 142, 100, 0.17), rgb(150, 146, 140, 0.15)][k % 3]], [1, rgb(190, 170, 140, 0)]]);
  // A ground alone: the grain, the marks and the cracks are laid over it as it is drawn (squash-surfaces.js).
  if (ground) { cracks = []; marks = Math.round(marks * 0.4); }
  // Patches made good at one time and another, each its own white, its edge just showing.
  for (let k = 0; k < (ground ? 0 : area * 0.16); k += 1) {
    const x = r(k * 13.1 + 3) * w, y = r(k * 17.3 + 5) * h, s = (0.12 + 0.4 * r(k * 3.7)) * px;
    pen.beginPath();
    for (let j = 0; j <= 22; j += 1) pen.lineTo(x + Math.cos((j / 22) * TAU) * s * (0.8 + 0.4 * r(k * 9 + (j % 22))), y + Math.sin((j / 22) * TAU) * s * (0.6 + 0.3 * r(k * 5 + (j % 22) * 1.7)));
    pen.fillStyle = k % 2 ? rgb(244, 238, 222, 0.5) : rgb(206, 192, 164, 0.4);
    pen.fill();
    pen.strokeStyle = rgb(120, 98, 68, 0.2);
    pen.lineWidth = 1;
    pen.stroke();
  }
  pen.lineCap = 'round';
  for (let k = 0; k < (ground ? 0 : area * 6); k += 1) {
    const a = r(k * 6.1) * TAU;
    pen.strokeStyle = k % 2 ? rgb(255, 252, 240, 0.07) : rgb(140, 120, 90, 0.04);
    pen.lineWidth = 2 + r(k * 8.3) * 8;
    pen.beginPath();
    pen.arc(r(k * 1.7 + 9) * w, r(k * 2.9 + 4) * h, (0.15 + r(k * 4.1) * 0.5) * px, a, a + 0.6 + r(k) * 0.9);
    pen.stroke();
  }
  // Runs of damp from high up.
  for (let k = 0; k < (ground ? 0 : area * 0.3); k += 1) {
    const x = r(k * 19.1) * w, long = (0.4 + 1.6 * r(k * 2.3)) * px, y = r(k * 23.7) * h * 0.5, t = (0.01 + 0.03 * r(k * 5)) * px;
    const g = pen.createLinearGradient(0, y, 0, y + long);
    g.addColorStop(0, rgb(122, 92, 52, 0.16));
    g.addColorStop(1, rgb(122, 92, 52, 0));
    pen.fillStyle = g;
    pen.fillRect(x, y, t, long);
  }
  pen.lineCap = 'butt';
  for (const [x0, y0, bearing, long] of cracks) {
    const run = (x, y, a, n, wide, seed2) => {
      for (let j = 0; j < n; j += 1) {
        const nx = x + Math.cos(a) * 0.035 * px, ny = y - Math.sin(a) * 0.035 * px;
        pen.strokeStyle = rgb(74, 54, 34, 0.62 * (1 - j / (n + 1)));
        pen.lineWidth = Math.max(0.6, wide * (1 - j / n));
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(nx, ny);
        pen.stroke();
        pen.strokeStyle = rgb(255, 250, 236, 0.35 * (1 - j / (n + 1)));
        pen.beginPath();
        pen.moveTo(x + 1.4, y + 1.2);
        pen.lineTo(nx + 1.4, ny + 1.2);
        pen.stroke();
        [x, y] = [nx, ny];
        a += (r(seed2 + j * 3.3) - 0.5) * 1.1;
        if (n > 9 && r(seed2 + j * 7.7) > 0.86) run(x, y, a + (r(j + seed2) > 0.5 ? 0.8 : -0.8), Math.floor(n * 0.4), wide * 0.6, seed2 + 40 + j);
      }
    };
    run(x0 * px, h - y0 * px, bearing, Math.round(long / 0.035), 2.2, x0 * 91 + y0 * 37);
  }
  // The ball's marks: grey smudges the size of the ball, faint and overlaid, thickest where a drive
  // lands, a few dragged by a glancing one; and the scrapes rackets make low down.
  for (let k = 0; k < marks * 0.03; k += 1) {
    // Where most have landed the white has gone grey.
    const [mx, my] = ball(r(k * 3.7 + 0.1), r(k * 2.9 + 0.6), r(k * 5.7 + 0.3), r(k * 4.1 + 0.8));
    soft(pen, mx * px, h - my * px, (0.22 + 0.3 * r(k * 6.3)) * px, [[0, rgb(74, 70, 70, ground ? 0.12 : 0.085)], [1, rgb(96, 88, 80, 0)]]);
  }
  for (let k = 0; k < (ground ? 0 : marks); k += 1) {
    const [mx, my] = ball(r(k * 2.3 + 0.7), r(k * 3.9 + 0.2), r(k * 4.7 + 0.4), r(k * 6.7 + 0.9));
    const s = px * (0.012 + 0.013 * r(k * 9.1) ** 2), drag = r(k * 7.9) > 0.93 ? 3.4 : 1.08;
    const dark = 0.07 + 0.36 * r(k * 8.9) ** 2.4;
    pen.save();
    pen.translate(mx * px, h - my * px);
    pen.rotate((r(k * 5.9) - 0.5) * (drag > 2 ? 0.9 : 6));
    pen.scale(drag, 1);
    soft(pen, 0, 0, s, [[0, rgb(62, 58, 58, dark * 0.8)], [0.45, rgb(62, 58, 58, dark)], [1, rgb(66, 62, 60, 0)]]);
    pen.restore();
  }
  for (let k = 0; k < (ground ? 0 : marks * 0.08); k += 1) {
    const x = r(k * 29.3) * w, y = h - (0.1 + 0.7 * r(k * 31.1) ** 1.6) * px, a = (r(k * 3.3) - 0.5) * 1.6;
    pen.strokeStyle = [rgb(120, 40, 26, 0.42), rgb(40, 34, 32, 0.42), rgb(250, 244, 228, 0.55)][k % 3];
    pen.lineWidth = 0.8 + 1.0 * r(k);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + Math.cos(a) * px * 0.08, y + Math.sin(a) * px * 0.08, x + Math.cos(a + 0.5) * px * (0.08 + 0.14 * r(k * 7.1)), y + Math.sin(a + 0.5) * px * (0.08 + 0.14 * r(k * 7.1)));
    pen.stroke();
  }
  if (!foot) return;
  // Grime along the floor, where shoes and mops have been.
  const low = pen.createLinearGradient(0, h - 0.6 * px, 0, h);
  low.addColorStop(0, rgb(120, 92, 58, 0));
  low.addColorStop(0.75, rgb(108, 78, 44, 0.24));
  low.addColorStop(1, rgb(70, 46, 24, 0.6));
  pen.fillStyle = low;
  pen.fillRect(0, h - 0.6 * px, w, 0.6 * px);
}

// The wall it plays to, `wide` by `high` metres, its foot at the court's floor; it runs on up past the gallery to the roof.
export const frontPicture = (wide, high, cracks, ground) => canvasTex(ground ? 640 : 1040, Math.round(((ground ? 640 : 1040) * high) / wide), (pen, w, h) => {
  const px = w / wide;
  plaster(pen, w, h, 1, {
    px, cracks, ground, marks: 2100,
    ball: (a, b, c, d) => [1.35 + 6 * (0.5 + (a + b - 1) * 0.49), 0.46 + (d > 0.93 ? 3.6 * c : 2.3 * ((c + d) / 2) ** 1.5)],
  });
});
// A side wall, its far end (the wall it plays to) at the picture's left, or at its right where flipped.
export const sidePicture = (wide, high, flip, seed, { cracks = [], ground = false } = {}) => canvasTex(ground ? 600 : 1000, Math.round(((ground ? 600 : 1000) * high) / wide), (pen, w, h) => {
  const px = w / wide;
  plaster(pen, w, h, seed, { px, cracks, ground, marks: 1200, ball: (a, b, c, d) => { const u = (a * b) ** 0.8 * 0.97; return [(flip ? 1 - u : u) * wide, 0.15 + 2.1 * c * (0.5 + 0.5 * d)]; } });
});
// Somebody's reckoning in pencil, on nothing, by the door.
export const tallyPicture = () => canvasTex(512, 200, (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = rgb(44, 40, 46, 0.82);
  pen.fillStyle = rgb(44, 40, 46, 0.86);
  pen.lineCap = 'round';
  pen.font = 'italic 52px "Bradley Hand", "Snell Roundhand", Georgia, serif';
  pen.fillText('me', 18, 70);
  pen.fillText('K9', 18, 156);
  const strokes = (x, y, count) => {
    for (let k = 0; k < count; k += 1) {
      const g = Math.floor(k / 5), i = k % 5, j = scatter(k * 3.7 + y);
      pen.lineWidth = 2.4 + 1.6 * j;
      pen.beginPath();
      if (i === 4) { pen.moveTo(x + g * 74 - 11, y + 38 + 6 * j); pen.lineTo(x + g * 74 + 50, y - 2 + 8 * j); } else { pen.moveTo(x + g * 74 + i * 13 + 3 * j, y + j * 6); pen.lineTo(x + g * 74 + i * 13 - 2 + 5 * j, y + 40 + 4 * j); }
      pen.stroke();
    }
  };
  strokes(116, 32, 3);
  strokes(116, 118, 23);
});
// Plain old plaster to tile, for the walls no ball reaches.
export const plainPicture = (plain) => canvasTex(plain ? 768 : 384, plain ? 768 : 384, (pen, w, h) => plaster(pen, w, h, 9, { px: w / 3, foot: false, marks: 0 }));

// Soft shade worked into a picture already drawn: `shapes` are triangles [u, v, u, v, u, v], from its upper
// left corner, laid down together as one, blurred `blur` of its dots and `dark` at their middle.
export const castOn = (texture, shapes, blur, dark) => {
  const { image } = texture, pen = image.getContext('2d'), { width: w, height: h } = image, aside = 4 * w;
  pen.save();
  pen.shadowColor = rgb(44, 24, 10, dark);
  pen.shadowBlur = blur;
  pen.shadowOffsetX = aside;                           // the shapes themselves fall outside the picture, their shade on it
  pen.fillStyle = '#000';
  pen.beginPath();
  for (const [a, b, c, d, e, f] of shapes) {
    const over = (c - a) * w * (f - b) * h - (e - a) * w * (d - b) * h;
    pen.moveTo(a * w - aside, b * h);
    for (const [u, v] of over > 0 ? [[c, d], [e, f]] : [[e, f], [c, d]]) pen.lineTo(u * w - aside, v * h);
    pen.closePath();
  }
  pen.fill();
  pen.restore();
  texture.needsUpdate = true;
};

// Boughs of long silver leaves, seen from under: their colour, and how much light they stop.
export const leafPicture = (plain) => canvasTex(512, 512, (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  pen.scale(w / 1024, h / 1024);
  pen.lineCap = 'round';
  const leaf = (x, y, a, l, k) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(a);
    const t = scatter(k * 1.3);
    pen.fillStyle = t > 0.72 ? '#F2E6D2' : t > 0.4 ? '#A89C94' : '#5C4E4C';
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.quadraticCurveTo(l * 0.45, l * 0.24, l, 0);
    pen.quadraticCurveTo(l * 0.45, -l * 0.24, 0, 0);
    pen.fill();
    pen.strokeStyle = rgb(50, 30, 26, 0.5);
    pen.lineWidth = 1;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.lineTo(l * 0.9, 0);
    pen.stroke();
    pen.restore();
  };
  let n = 0;
  const bough = (x, y, a, long, thick, deep) => {
    const steps = Math.round(long / 26);
    for (let j = 0; j < steps; j += 1) {
      const nx = x + Math.cos(a) * 26, ny = y + Math.sin(a) * 26;
      pen.strokeStyle = '#2E1C18';
      pen.lineWidth = Math.max(1.5, thick * (1 - j / steps));
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(nx, ny);
      pen.stroke();
      [x, y] = [nx, ny];
      a += (scatter(n * 3.7) - 0.5) * 0.5;
      n += 1;
      if (deep && j > 2 && j % 3 === 0) bough(x, y, a + (n % 2 ? 1 : -1) * (0.6 + 0.4 * scatter(n)), long * 0.42, thick * 0.5, deep - 1);
      if (!deep || j > steps * 0.4) for (const s of [-1, 1]) leaf(x, y, a + s * (0.5 + 0.7 * scatter(n * 7 + s)), 30 + 32 * scatter(n * 5 + s), n * 2 + s);
    }
  };
  bough(-10, 330, 0.12, 640, 22, 2);
  bough(-10, 800, -0.35, 560, 18, 2);
  bough(560, -10, 1.35, 330, 14, 1);
  bough(1034, 560, 2.9, 380, 14, 2);
  bough(760, 1034, -1.9, 300, 12, 1);
});

export const stringsPicture = () => canvasTex(512, 512, (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  const n = 17;
  // Mains and crosses woven over and under, each round in the light.
  for (const up of [0, 1]) for (let k = 0; k <= n; k += 1) {
    const at = (k / n) * (w - 8) + 4;
    for (const [t, ink, off] of [[5, 'rgba(150,140,120,1)', 0], [2.6, 'rgba(255,255,255,1)', -0.7]]) {
      pen.fillStyle = ink;
      if (up) pen.fillRect(at - t / 2 + off, 0, t, h); else pen.fillRect(0, at - t / 2 + off, w, t);
    }
  }
  for (let j = 0; j <= n; j += 1) for (let k = 0; k <= n; k += 1) if ((j + k) % 2) {
    const x = (k / n) * (w - 8) + 4, y = (j / n) * (w - 8) + 4;
    pen.fillStyle = 'rgba(150,140,120,1)';
    pen.fillRect(x - 7, y - 2.5, 14, 5);
    pen.fillStyle = 'rgba(255,255,255,1)';
    pen.fillRect(x - 7, y - 2, 14, 2.6);
  }
});

// Red paint on a wooden batten, a metre of it: brushed on along the grain, layer over layer, chipped by balls down to the
// white under it and the wood under that.
export const redPicture = () => canvasTex(1024, 256, (pen, w, h) => {
  pen.fillStyle = '#9C1F16';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 420; k += 1) {
    const x = scatter(k * 1.7) * w, y = scatter(k * 3.3) * h, l = 60 + 260 * scatter(k * 2.9);
    pen.strokeStyle = [rgb(190, 58, 38, 0.2), rgb(84, 12, 8, 0.22), rgb(222, 104, 74, 0.1)][k % 3];
    pen.lineWidth = 1 + 3 * scatter(k * 5.1);
    for (const dx of [0, -w]) { pen.beginPath(); pen.moveTo(x + dx, y); pen.lineTo(x + dx + l, y + 3 * (scatter(k) - 0.5)); pen.stroke(); }
  }
  for (let k = 0; k < 90; k += 1) {
    const x = 20 + scatter(k * 7.9) * (w - 40), y = scatter(k * 9.1) * h, s = 1.5 + 14 * scatter(k * 4.1) ** 5;
    for (const [grow, ink] of [[1.25, rgb(60, 10, 6, 0.7)], [1, '#D8CDB6'], [0.62, '#8A6440']]) {
      pen.fillStyle = ink;
      pen.beginPath();
      for (let j = 0; j < 11; j += 1) { const a = (j / 11) * TAU, d = s * grow * (0.6 + 0.7 * scatter(k * 13 + j)); pen.lineTo(x + Math.cos(a) * d * 0.85, y + Math.sin(a) * d); }
      pen.fill();
    }
  }
  for (let k = 0; k < 60; k += 1) soft(pen, scatter(k * 2.3) * w, scatter(k * 6.1) * h, 8 + 16 * scatter(k), [[0, rgb(24, 18, 20, 0.5)], [0.6, rgb(24, 18, 20, 0.28)], [1, rgb(24, 18, 20, 0)]]);
});
// Three sheets of the tin, 0.69 m of it each: oxblood paint, knocked through to primer and bright metal along the seams and
// wherever a ball has struck, rust run down from the screws, wax and grime along the foot.
export const tinPicture = () => {
  const texture = scaled(1536, 288, 0.7, (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, ink] of [[0, '#8E2A1C'], [0.5, '#7C2218'], [1, '#54170F']]) g.addColorStop(at, ink);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k += 1) soft(pen, scatter(k * 3.3) * w, scatter(k * 5.9) * h, 20 + 70 * scatter(k * 2.1), [[0, k % 2 ? rgb(170, 62, 40, 0.24) : rgb(40, 10, 8, 0.26)], [1, rgb(80, 20, 14, 0)]]);
    for (let k = 0; k < 330; k += 1) {
      // Thickest along the top, where the low ones catch it, and in clusters.
      const x = (scatter(Math.floor(k / 6) * 3.1) + 0.05 * (scatter(k * 9.7) - 0.5) * (1 + (k % 6))) * w, y = scatter(k * 5.3) ** 1.8 * h, s = 0.7 + 10 * scatter(k * 7) ** 6, bare = k % 4 === 0;
      for (const [grow, ink] of [[1.5, rgb(34, 10, 6, 0.6)], [1, bare ? '#B9AE9E' : '#C8734C'], [bare ? 0.5 : 0, '#7E7A76']]) {
        pen.fillStyle = ink;
        pen.beginPath();
        for (let j = 0; j < 8; j += 1) { const a = (j / 8) * TAU, d = s * grow * (0.6 + 0.8 * scatter(k * 11 + j)); pen.lineTo(x + Math.cos(a) * d * 1.5, y + Math.sin(a) * d); }
        pen.fill();
      }
    }
    for (let k = 0; k < 190; k += 1) {                 // the ball, black on red
      const x = scatter(k * 8.7 + 1) * w, y = scatter(k * 4.9 + 2) * h, l = 9 + 16 * scatter(k * 3);
      for (let j = 0; j < 7; j += 1) { pen.strokeStyle = rgb(18, 10, 10, 0.16 + 0.2 * scatter(k + j)); pen.lineWidth = 1 + 2 * scatter(j * k); pen.beginPath(); pen.moveTo(x, y + j * 2.2); pen.lineTo(x + l * (0.5 + 0.6 * scatter(j + k)), y + j * 2.2 + 4 * (scatter(k) - 0.5)); pen.stroke(); }
    }
    for (let k = 0; k < 6; k += 1) for (const u of [0.05, 0.95]) {
      const x = ((Math.floor(k / 2) + u) / 3) * w, long = 60 + 130 * scatter(k * 3 + u), y = k % 2 ? 34 : h - 40, r = pen.createLinearGradient(0, y, 0, y + long);
      r.addColorStop(0, rgb(156, 78, 30, 0.7));
      r.addColorStop(1, rgb(120, 56, 20, 0));
      pen.fillStyle = r;
      pen.fillRect(x - 3, y, 5 + 4 * scatter(k), long);
    }
    for (let k = 0; k < 3; k += 1) { pen.fillStyle = rgb(16, 6, 4, 0.75); pen.fillRect((k / 3) * w, 0, 3, h); pen.fillStyle = rgb(214, 178, 150, 0.5); pen.fillRect((k / 3) * w + 3, 0, 2, h); }
    const low = pen.createLinearGradient(0, h * 0.72, 0, h);
    low.addColorStop(0, rgb(20, 10, 6, 0));
    low.addColorStop(1, rgb(20, 10, 6, 0.75));
    pen.fillStyle = low;
    pen.fillRect(0, h * 0.72, w, h * 0.28);
  });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
};

// Towelling, with its three stripes: loop beside loop, row on row.
export const towelPicture = () => canvasTex(512, 512, (pen, w, h) => {
  pen.fillStyle = '#D9CEBB';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8E2A20';
  for (const [y, t] of [[40, 16], [64, 7], [h - 56, 16], [h - 71, 7]]) pen.fillRect(0, y, w, t);
  for (let row = 0; row < h / 5; row += 1) for (let k = 0; k < w / 5; k += 1) {
    const n = row * 103 + k, x = k * 5 + (row % 2) * 2.5 + 1.6 * (scatter(n) - 0.5), y = row * 5 + 1.6 * (scatter(n * 1.7) - 0.5);
    pen.fillStyle = rgb(40, 24, 14, 0.34);
    pen.fillRect(x, y + 2.6, 4, 2);
    pen.fillStyle = rgb(255, 252, 240, 0.16 + 0.34 * scatter(n * 2.3));
    pen.fillRect(x + 0.4, y, 3, 2.4);
  }
});

export const bumpPicture = () => {
  const texture = canvasTex(512, 512, (pen, w, h) => {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k += 1) {
      const x = scatter(k * 1.9) * w, y = scatter(k * 3.1 + 4) * h, s = 1.5 + 9 * scatter(k * 5.7) ** 3;
      pen.fillStyle = k % 2 ? rgb(190, 190, 190, 0.16) : rgb(50, 50, 50, 0.16);
      pen.beginPath();
      pen.ellipse(x, y, s * 2, s, scatter(k) * 3, 0, TAU);
      pen.fill();
    }
  });
  texture.colorSpace = THREE.NoColorSpace;
  return tiling(texture, 0.75);
};


// Past winners in gold leaf on japanned green, large enough to be read from across the well. The top eighth is the word that
// goes over them, the rest the names, a dotted rule from each to what was said of it.
const HONOURS = [['1599', 'W. Shakespeare', 'on appeal'], ['1666', 'not played', 'fire'], ['1889', 'V. van Gogh', 'by starlight'], ['1926', 'Mrs. A. Christie', 'then lost'], ['1936', 'walk over', 'nobody came'], ['1969', 'walk over', 'all were out'], ['2005', 'R. Tyler', ''], ['2007', 'Dr. M. Jones', ''], ['2008', 'D. Noble', 'and how'], ['5000', 'K9', 'kept the ball'], ['51st C.', 'Capt. Harkness', 'struck off']];
export const honoursPicture = () => scaled(1792, 1216, 0.58, (pen, w, h) => {
  const top = 156;
  pen.fillStyle = '#0C1F19';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 200; k += 1) {
    pen.strokeStyle = k % 2 ? rgb(60, 110, 84, 0.05) : rgb(0, 6, 4, 0.12);
    pen.lineWidth = 2 + 16 * scatter(k * 3.3);
    const y = scatter(k * 5.1) * h;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y + 12 * (scatter(k) - 0.5));
    pen.stroke();
  }
  // Leaf laid on size: each stroke uneven in its gold, a dark edge under it and a light one over.
  const gold = pen.createLinearGradient(0, 0, w, h);
  for (let k = 0; k <= 24; k += 1) gold.addColorStop(k / 24, ['#F4D486', '#C99640', '#FFEBB0', '#D9A850', '#B98434'][Math.floor(scatter(k * 3.7) * 5)]);
  const words = (text, x, y, font, align = 'left', most) => {
    pen.font = font;
    pen.textAlign = align;
    for (const [dx, dy, ink] of [[3, 3.5, 'rgba(0,0,0,0.75)'], [-1, -1.2, '#FFF4CC'], [0, 0, gold]]) { pen.fillStyle = ink; pen.fillText(text, x + dx, y + dy, most); }
  };
  words('HONOURS', w / 2, 122, '700 124px Georgia, serif', 'center');
  for (const s of [-1, 1]) {
    pen.strokeStyle = gold;
    pen.fillStyle = gold;
    pen.lineWidth = 4;
    pen.beginPath();
    pen.moveTo(w / 2 + s * 420, 78);
    pen.lineTo(w / 2 + s * 790, 78);
    pen.stroke();
    for (const u of [440, 610, 780]) { pen.beginPath(); pen.arc(w / 2 + s * u, 78, u === 610 ? 17 : 8, 0, TAU); if (u === 610) pen.stroke(); else pen.fill(); }
    gallifreyan(pen, w / 2 + s * 840, 78, 44, '#E2B65A', s > 0 ? 7 : 4);
  }
  pen.strokeStyle = gold;
  pen.lineWidth = 6;
  pen.strokeRect(20, top + 18, w - 40, h - top - 38);
  pen.lineWidth = 2;
  pen.strokeRect(34, top + 32, w - 68, h - top - 66);
  const step = (h - top - 90) / HONOURS.length;
  HONOURS.forEach(([year, name, note], k) => {
    const y = top + 45 + (k + 0.74) * step;
    words(year, 316, y, '600 72px Georgia, serif', 'right', 250);
    words(name, 374, y, '600 76px Georgia, serif');
    const from = 374 + pen.measureText(name).width + 26;
    pen.font = 'italic 56px Georgia, serif';
    const to = w - 70 - (note ? pen.measureText(note).width + 24 : 0);
    pen.fillStyle = 'rgba(226,182,90,0.75)';
    for (let x = from; x < to; x += 21) { pen.beginPath(); pen.arc(x, y - 6, 2.8, 0, TAU); pen.fill(); }
    if (note) words(note, w - 70, y - 2, 'italic 56px Georgia, serif', 'right');
  });
  // Rubbed where a hand has pointed, and here and there the leaf gone from a letter.
  for (let k = 0; k < 900; k += 1) { pen.fillStyle = rgb(12, 31, 25, 0.5); const s = 0.8 + 2.6 * scatter(k * 7.3) ** 3; pen.fillRect(scatter(k * 1.9) * w, scatter(k * 3.1) * h, s * 2, s); }
});

// The club's arms on a shield: quartered teal and gold, crossed by a bend of the ship's own writing.
export const armsPicture = () => canvasTex(512, 600, (pen, w, h) => {
  for (const [x, y, ink] of [[0, 0, '#0F4A46'], [1, 0, '#D8A640'], [0, 1, '#D8A640'], [1, 1, '#0F4A46']]) { pen.fillStyle = ink; pen.fillRect((x * w) / 2, (y * h) / 2, w / 2, h / 2); }
  gallifreyan(pen, w * 0.25, h * 0.25, 92, '#F0CC74', 5);
  gallifreyan(pen, w * 0.73, h * 0.68, 84, '#F0CC74', 8);
  pen.lineCap = 'round';
  for (const [x, y] of [[0.75, 0.24], [0.27, 0.68]]) for (const s of [-1, 1]) {
    pen.save();
    pen.translate(w * x, h * y);
    pen.rotate(s * 0.55);
    pen.strokeStyle = '#3A1E10';
    pen.lineWidth = 9;
    pen.beginPath();
    pen.ellipse(0, -46, 26, 34, 0, 0, TAU);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(0, -12);
    pen.lineTo(0, 76);
    pen.stroke();
    pen.lineWidth = 1.6;
    for (let k = -3; k <= 3; k += 1) { pen.beginPath(); pen.moveTo(k * 7, -74 + Math.abs(k) * 3); pen.lineTo(k * 7, -18 - Math.abs(k) * 3); pen.moveTo(-22, -46 + k * 8); pen.lineTo(22, -46 + k * 8); pen.stroke(); }
    pen.restore();
  }
  pen.fillStyle = '#7A1C14';
  pen.fillRect(0, h / 2 - 34, w, 62);
  pen.fillStyle = '#F0CC74';
  pen.fillRect(0, h / 2 - 38, w, 5);
  pen.fillRect(0, h / 2 + 27, w, 5);
  pen.textAlign = 'center';
  pen.font = '700 40px Georgia, serif';
  pen.fillText('SEMEL ITERUM', w / 2, h / 2 + 11, w * 0.86);      // once, and again
  for (let k = 0; k < 500; k += 1) { pen.fillStyle = k % 2 ? rgb(255, 240, 200, 0.07) : rgb(20, 8, 2, 0.14); pen.fillRect(scatter(k * 1.7) * w, scatter(k * 2.9) * h, 3 + 22 * scatter(k), 1.4); }
  for (let k = 0; k < 60; k += 1) { pen.fillStyle = '#8A6A44'; pen.beginPath(); pen.ellipse(scatter(k * 5.1) * w, scatter(k * 7.7) * h, 1 + 5 * scatter(k * 3) ** 3, 1 + 3 * scatter(k), 0, 0, TAU); pen.fill(); }
});

// The club's banner: teal cloth woven with circles, gold down both sides, a ball and two rackets at its middle.
export const bannerPicture = () => scaled(512, 1536, 0.42, (pen, w, h) => {
  pen.fillStyle = '#0D3A3A';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k += 1) { const x = ((k % 4) + 0.5 + (Math.floor(k / 4) % 2) * 0.5) * (w / 4), y = (Math.floor(k / 4) + 0.5) * (h / 10); pen.strokeStyle = rgb(60, 130, 120, 0.32); pen.lineWidth = 3; for (const r of [44, 26, 8]) { pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); } }
  pen.fillStyle = '#C99A3C';
  for (const x of [22, w - 40]) pen.fillRect(x, 0, 18, h);
  for (const x of [50, w - 55]) pen.fillRect(x, 0, 5, h);
  pen.fillRect(0, h - 44, w, 30);
  gallifreyan(pen, w / 2, h * 0.27, 168, '#E4BC62', 5);
  gallifreyan(pen, w / 2, h * 0.27, 92, '#E4BC62', 2);
  pen.fillStyle = '#E4BC62';
  pen.textAlign = 'center';
  pen.font = '700 62px Georgia, serif';
  ['T', '&', 'R', 'S C'].forEach((word, k) => pen.fillText(word, w / 2, h * 0.5 + k * 92));
  for (let y = 0; y < h; y += 4) { pen.fillStyle = rgb(0, 0, 0, 0.1 + 0.08 * scatter(y)); pen.fillRect(0, y, w, 1.5); }
  for (let x = 0; x < w; x += 4) { pen.fillStyle = rgb(255, 240, 200, 0.045); pen.fillRect(x, 0, 1.5, h); }
});

// The mat at the steps' foot, lettered in its own pile.
// The plate over a dog's bed.
export const houndPicture = () => canvasTex(320, 160, (pen, w, h) => {
  pen.fillStyle = '#EDE3CC';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1D4A38';
  pen.lineWidth = 7;
  pen.strokeRect(9, 9, w - 18, h - 18);
  pen.fillStyle = '#1D4A38';
  pen.textAlign = 'center';
  pen.font = 'bold 84px Georgia, serif';
  pen.fillText('K9', w / 2, 88);
  pen.fillStyle = '#8E2A1C';
  pen.font = 'bold 27px Georgia, serif';
  pen.fillText('HE KEEPS THE BALL', w / 2, 131);
  // Struck off at two corners, and rust run down from its screws.
  for (const [x, y, r] of [[8, 150, 15], [312, 12, 11], [170, 158, 7]]) { pen.fillStyle = '#4A2C18'; pen.beginPath(); for (let k = 0; k < 9; k += 1) { const a = (k / 9) * TAU, d = r * (0.7 + 0.5 * scatter(k * 3.1 + x)); pen.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } pen.fill(); }
  for (const x of [24, w - 24]) { const g = pen.createLinearGradient(0, 22, 0, 76); g.addColorStop(0, 'rgba(120,64,24,0.6)'); g.addColorStop(1, 'rgba(120,64,24,0)'); pen.fillStyle = g; pen.fillRect(x - 3, 24, 6, 52); pen.fillStyle = '#5C4630'; pen.beginPath(); pen.arc(x, 24, 5, 0, TAU); pen.fill(); }
});
export const matPicture = () => canvasTex(880, 336, (pen, w, h) => {
  pen.fillStyle = '#6E5232';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1E140E';
  pen.lineWidth = 16;
  pen.strokeRect(28, 28, w - 56, h - 56);
  pen.fillStyle = '#1E140E';
  pen.textAlign = 'center';
  pen.font = '700 104px "Gill Sans", "Trebuchet MS", Arial, sans-serif';
  pen.fillText('WHITE SOLES', w / 2, 152, w - 150);
  pen.fillText('ONLY', w / 2, 262);
  for (let k = 0; k < 9000; k += 1) { pen.fillStyle = k % 2 ? rgb(214, 172, 112, 0.2) : rgb(20, 10, 4, 0.22); pen.fillRect(scatter(k * 1.3) * w, scatter(k * 2.7) * h, 2, 4); }
  for (let k = 0; k < 8; k += 1) soft(pen, w * (0.2 + 0.09 * k), h * (0.4 + 0.3 * scatter(k)), 110, [[0, rgb(170, 140, 100, 0.16)], [1, rgb(170, 140, 100, 0)]]);
});

// The marker's board, seen from the court: two names over their numbers; and its brass numerals in a strip.
export const boardPicture = () => scaled(1024, 384, 0.7, (pen, w, h) => {
  pen.fillStyle = '#14211A';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k += 1) {
    pen.strokeStyle = rgb(220, 230, 220, 0.03);
    pen.lineWidth = 16;
    pen.beginPath();
    pen.arc(scatter(k) * w, scatter(k * 3) * h, 40 + 80 * scatter(k * 5), k, k + 1.4);
    pen.stroke();
  }
  pen.strokeStyle = pen.fillStyle = '#D9B25C';
  pen.lineWidth = 3;
  pen.strokeRect(12, 12, w - 24, h - 24);
  pen.textAlign = 'center';
  pen.font = '600 50px "Gill Sans", "Trebuchet MS", Arial, sans-serif';
  pen.fillText('THE DOCTOR', 262, 84);
  pen.fillText('THE BALL', 762, 84);
  pen.fillRect(w / 2 - 1.5, 34, 3, h - 68);
});
export const numeralPicture = () => canvasTex(1000, 150, (pen, w, h) => {
  pen.fillStyle = '#0E0B08';
  pen.fillRect(0, 0, w, h);
  pen.textAlign = 'center';
  for (let k = 0; k < 10; k += 1) {
    const x = (k + 0.5) * (w / 10);
    const brass = pen.createLinearGradient(0, 14, 0, 136);
    for (const [at, ink] of [[0, '#FFF6D0'], [0.4, '#F2D084'], [1, '#C08E3C']]) brass.addColorStop(at, ink);
    pen.fillStyle = rgb(40, 32, 22);
    pen.fillRect(k * (w / 10) + 3, 3, w / 10 - 6, h - 6);
    pen.font = '700 138px Georgia, serif';
    pen.fillStyle = brass;
    pen.fillText(String(k), x, 122);
    pen.fillStyle = rgb(0, 0, 0, 0.55);                // where the card is hinged
    pen.fillRect(k * (w / 10), h / 2 - 1.5, w / 10, 3);
  }
});

// What lies beyond the great window. The upper half, to stand far off: mountains under snow, and
// before them a city in its globe of glass on a red plain. The lower half, nearer: a slope of red
// grass, and trees with silver leaves. The far part is worked out point by point, small, and drawn up.
const farOff = (across, down) => {
  const small = document.createElement('canvas');
  small.width = across;
  small.height = down;
  const pen = small.getContext('2d'), image = pen.createImageData?.(across, down);
  if (!image?.data) return small;
  const lattice = Float32Array.from({ length: 4096 }, (_, k) => scatter(k * 1.37 + 5));
  const at = (x, y) => lattice[((x & 63) + (y & 63) * 64)];
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    let u = x - i, v = y - j;
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  const ridged = (x, y) => { let sum = 0, k = 0.55; for (let o = 0; o < 4; o += 1) { sum += (1 - Math.abs(2 * noise(x * 2 ** o + o * 9.1, y * 2 ** o + o * 5.3) - 1)) * k; k *= 0.5; } return sum; };
  const mix = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
  const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const haze = [236, 142, 78], level = 0.645;
  // Three ranges, the furthest palest: [foot, height, across, seed, dark, lit, haze, snowline].
  const RANGES = [[level, 0.46, 5.2, 3, [150, 84, 84], [232, 142, 92], 0.62, 0.34], [level, 0.3, 8.5, 21, [104, 48, 54], [214, 104, 60], 0.4, 0.4], [level + 0.012, 0.13, 15, 47, [84, 32, 30], [178, 70, 40], 0.24, 9]];
  for (let i = 0; i < across; i += 1) {
    const u = i / across;
    const crest = RANGES.map(([foot, tall, wide, seed]) => foot - tall * Math.max(0, ridged(u * wide + seed, seed) - 0.28) * 1.15 * (0.75 + 0.5 * noise(u * 3 + seed, 2)));
    for (let j = 0; j < down; j += 1) {
      const v = j / down, k = (i + j * across) * 4;
      let ink = null;
      for (let n = 0; n < 3; n += 1) {
        const [foot, tall, wide, seed, dark, lit, far, snow] = RANGES[n];
        if (v < crest[n] || v > foot) continue;
        const deep = (v - crest[n]) / tall;
        // The faces: spurs running down and aside from the crest, bright toward the low sun on the left.
        const a = ridged(u * wide * 2.2 + deep * 0.9 + seed, deep * 2.4 + seed), b = ridged(u * wide * 2.2 + deep * 0.9 + seed + 0.05, deep * 2.4 + seed);
        const face = step(-0.035, 0.035, a - b);
        ink = mix(dark, lit, face * 0.85 + 0.15 * a);
        const cover = step(snow + 0.16, snow - 0.16, deep + 0.3 * (ridged(u * wide * 3.1 + seed, deep * 1.6) - 0.55)) * step(tall * 0.3, tall * 0.52, foot - crest[n]);
        ink = mix(ink, mix([190, 128, 128], [255, 224, 184], face), cover * 0.85);
        ink = mix(ink, haze, Math.min(1, far + 0.5 * step(0.2, 1, deep)));
      }
      if (v >= level) {
        // The plain: red grass in long swells, hazed where it meets the hills, darker toward the eye.
        const t = (v - level) / (1 - level), z = 1 / (t + 0.05);
        const swell = noise(u * 7 * (0.4 + z * 0.35) + 3, z * 2.2), fine = noise(u * 70 * (0.3 + 0.12 * z), z * 9);
        ink = mix([150, 40, 20], [74, 14, 10], step(0, 1, t));
        ink = mix(ink, [214, 92, 44], 0.55 * step(0.42, 0.8, swell) * (1 - t * 0.6) + 0.16 * fine);
        ink = mix(ink, [52, 12, 14], 0.4 * step(0.6, 0.25, swell));
        ink = mix(ink, haze, 0.86 * (1 - step(0, 0.3, t)));
      }
      if (!ink) continue;
      image.data[k] = ink[0];
      image.data[k + 1] = ink[1];
      image.data[k + 2] = ink[2];
      image.data[k + 3] = 255;
    }
  }
  pen.putImageData(image, 0, 0);
  return small;
};
export const farPicture = () => scaled(2048, 1024, 0.65, (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  const H = 512, level = 330;
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(farOff(640, 160), 0, 0, w, H);
  // The city: towers close together under a great globe of glass, on its own hill.
  const cx = 1040, base = level - 14, R = 132, cy = base - 78;
  soft(pen, cx, cy, R * 2.3, [[0, rgb(255, 214, 140, 0.75)], [0.45, rgb(255, 190, 110, 0.24)], [1, rgb(255, 170, 80, 0)]]);
  const hill = pen.createLinearGradient(0, base - 6, 0, level + 14);
  hill.addColorStop(0, '#7A3428');
  hill.addColorStop(1, '#B4562E');
  pen.fillStyle = hill;
  pen.beginPath();
  pen.moveTo(cx - 260, level + 12);
  pen.bezierCurveTo(cx - 170, level + 4, cx - 130, base - 2, cx - 96, base - 4);
  pen.lineTo(cx + 100, base - 5);
  pen.bezierCurveTo(cx + 140, base, cx + 190, level + 4, cx + 280, level + 12);
  pen.fill();
  const towers = Array.from({ length: 30 }, (_, k) => {
    const u = scatter(k * 3.7 + 1) * 2 - 1, near = k / 29;
    return { x: cx + u * R * 0.72, tall: (0.5 + 1.0 * (1 - Math.abs(u)) ** 1.3 * (0.6 + 0.6 * scatter(k * 5.3))) * R * (1 - 0.45 * near), t: 5 + 5.5 * scatter(k * 7.7), near, k };
  });
  towers.push({ x: cx + 5, tall: R * 1.5, t: 10, near: 0.35, k: 99 });
  towers.sort((a, b) => a.near - b.near).forEach(({ x, tall, t, near, k }) => {
    const g = pen.createLinearGradient(x - t, 0, x + t, 0), pale = 1 - near;
    g.addColorStop(0, 'hsl(38,92%,' + (74 + 8 * pale) + '%)');
    g.addColorStop(0.3, 'hsl(29,74%,' + (54 + 14 * pale) + '%)');
    g.addColorStop(1, 'hsl(14,46%,' + (26 + 26 * pale) + '%)');
    pen.fillStyle = g;
    pen.beginPath();
    pen.moveTo(x - t, base);
    pen.lineTo(x - t * 0.72, base - tall * 0.6);
    pen.lineTo(x - t * 1.15, base - tall * 0.64);
    pen.quadraticCurveTo(x - t * 0.5, base - tall * 0.74, x - 1, base - tall);
    pen.lineTo(x + 1, base - tall);
    pen.quadraticCurveTo(x + t * 0.5, base - tall * 0.74, x + t * 1.15, base - tall * 0.64);
    pen.lineTo(x + t * 0.72, base - tall * 0.6);
    pen.lineTo(x + t, base);
    pen.fill();
    pen.fillStyle = rgb(255, 244, 206, 0.85);
    for (let j = 0; j < 7; j += 1) if (scatter(k * 3 + j) > 0.45) pen.fillRect(x - t * 0.4 + scatter(j + k) * t * 0.7, base - tall * (0.08 + 0.07 * j), 1.6, 2.4);
  });
  pen.save();
  pen.beginPath();
  pen.rect(0, 0, w, base);
  pen.clip();
  const globe = pen.createRadialGradient(cx - 52, cy - 58, 10, cx, cy, R);
  for (const [at, ink] of [[0, rgb(255, 252, 232, 0.7)], [0.16, rgb(255, 230, 170, 0.2)], [0.6, rgb(255, 196, 120, 0.05)], [0.88, rgb(255, 204, 136, 0.2)], [0.975, rgb(255, 238, 200, 0.75)], [1, rgb(255, 230, 180, 0)]]) globe.addColorStop(at, ink);
  pen.fillStyle = globe;
  pen.beginPath();
  pen.arc(cx, cy, R, 0, TAU);
  pen.fill();
  pen.strokeStyle = rgb(255, 238, 200, 0.3);
  pen.lineWidth = 1.2;
  for (const k of [0.34, 0.7]) { pen.beginPath(); pen.ellipse(cx, cy, R * k, R * 0.985, 0, 0, TAU); pen.stroke(); }
  for (const k of [-0.42, 0.1, 0.52]) { pen.beginPath(); pen.ellipse(cx, cy - R * k, R * Math.sqrt(1 - k * k), R * 0.1, 0, 0, TAU); pen.stroke(); }
  pen.restore();
  // A river across the plain with the sky in it, its near bank in shadow; tufts and swells of the grass.
  const bend = (v) => 1240 + 250 * Math.sin(v * 3.1 + 0.3) * (0.25 + v) + 60 * Math.sin(v * 9), wideAt = (v) => 1.5 + 34 * v * v;
  const reach = (off, more) => {
    pen.beginPath();
    for (let k = 0; k <= 60; k += 1) pen.lineTo(bend(k / 60) - wideAt(k / 60) - more, level + 9 + (k / 60) ** 1.25 * 176 + off);
    for (let k = 60; k >= 0; k -= 1) pen.lineTo(bend(k / 60) + wideAt(k / 60) + more, level + 9 + (k / 60) ** 1.25 * 176 + off);
    pen.closePath();
  };
  pen.fillStyle = rgb(50, 12, 10, 0.6);
  reach(-1.5, 1.6);
  pen.fill();
  const sky = pen.createLinearGradient(0, level, 0, H);
  for (const [at, ink] of [[0, '#FFD09A'], [0.35, '#EE9A5C'], [1, '#9A3E22']]) sky.addColorStop(at, ink);
  pen.fillStyle = sky;
  reach(0, 0);
  pen.fill();
  for (let k = 0; k < 2600; k += 1) {
    const v = scatter(k * 5.9 + 2) ** 1.5, x = scatter(k * 3.1 + 4) * w, y = level + 6 + v * 176, l = 1 + 7 * v;
    const t = Math.min(1, Math.max(0, (y - level - 9) / 176)) ** 0.8;
    if (Math.abs(x - bend(t)) < wideAt(t) + 3) continue;
    pen.strokeStyle = [rgb(250, 150, 88, 0.3), rgb(60, 12, 12, 0.34), rgb(214, 84, 44, 0.34)][k % 3];
    pen.lineWidth = 0.7 + 1.1 * v;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (scatter(k) - 0.2) * l, y - l);
    pen.stroke();
  }
  // Nearer: a slope of grass with trees standing on it.
  const slope = (x) => H + 330 + 46 * Math.sin(x * 0.0031 + 1) + 22 * Math.sin(x * 0.0083);
  const grass = pen.createLinearGradient(0, H + 280, 0, h);
  grass.addColorStop(0, '#B43A1A');
  grass.addColorStop(0.4, '#7E1E10');
  grass.addColorStop(1, '#380C08');
  const tree = (x, s, k) => {
    const y = slope(x) + 6;
    pen.strokeStyle = '#3A1A16';
    pen.lineCap = 'round';
    const limb = (ax, ay, a, l, t, deep) => {
      const bx = ax + Math.cos(a) * l, by = ay - Math.sin(a) * l;
      pen.lineWidth = t;
      pen.beginPath();
      pen.moveTo(ax, ay);
      pen.lineTo(bx, by);
      pen.stroke();
      if (deep === 0) return leaves.push([bx, by]);
      for (const s2 of [-1, 1]) limb(bx, by, a + s2 * (0.28 + 0.35 * scatter(k + deep * 3 + s2 + ax)), l * 0.74, t * 0.62, deep - 1);
      return null;
    };
    const leaves = [];
    limb(x, y, Math.PI / 2 + (scatter(k) - 0.5) * 0.2, 74 * s, 11 * s, 4);
    // Each spray a cloud of small leaves, dark within and beneath, silver where the sun strikes.
    for (const pass of [0, 1]) leaves.forEach(([lx, ly], i) => {
      for (let j = 0; j < (pass ? 34 : 14); j += 1) {
        const a = scatter(i * 7 + j * 3.1 + k + pass * 31) * TAU, d = 27 * s * Math.sqrt(scatter(i * 5 + j * 1.7 + k + pass * 17)), light = Math.cos(a - 2.4) + (scatter(i + j * 5) - 0.5) * 0.9;
        pen.fillStyle = !pass ? 'rgba(84,58,60,0.75)' : light > 0.35 ? '#FFF0D6' : light > -0.35 ? '#CDB6A8' : '#8A6E6C';
        pen.beginPath();
        pen.ellipse(lx + Math.cos(a) * d, ly - Math.sin(a) * d * 0.8 + (pass ? 0 : 5 * s), (pass ? 3.4 : 8) * s, (pass ? 1.2 : 5) * s, scatter(i + j * 9) * 3, 0, TAU);
        pen.fill();
      }
    });
  };
  for (const [x, s] of [[180, 0.8], [420, 0.92], [590, 1.02], [716, 0.62], [1330, 0.55], [1452, 0.98], [1610, 0.74], [1880, 0.95]]) tree(x, s, x);
  pen.fillStyle = grass;
  pen.beginPath();
  pen.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) pen.lineTo(x, slope(x) - 5 * scatter(x * 3.1));
  pen.lineTo(w, h);
  pen.fill();
  for (let k = 0; k < 2600; k += 1) {
    const x = scatter(k * 2.3) * w, y = slope(x) + scatter(k * 4.7) ** 1.5 * 190, l = 5 + (y - H - 280) * 0.09;
    pen.strokeStyle = k % 3 ? rgb(214, 84, 40, 0.42) : rgb(255, 176, 96, 0.4);
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (scatter(k) - 0.3) * l * 0.6, y - l);
    pen.stroke();
  }
});

// Somebody standing at (x, y) their waist, `s` large: limbs with a lit side and a shaded one, whites, a blazer or a pullover,
// a face turned a little; `hat` a cap, `seed` how they stand.
const personIn = (pen) => (x, y, s, tone, hat, seed = x) => {
  const r = (k) => scatter(seed * 3.3 + k), lean = (r(1) - 0.5) * 3 * s;
  const form = (points, lit, dark) => {
    const xs = points.map((p) => p[0]), g = pen.createLinearGradient(x + Math.min(...xs) * s, 0, x + Math.max(...xs) * s, 0);
    g.addColorStop(0, lit);
    g.addColorStop(0.55, lit);
    g.addColorStop(1, dark);
    pen.fillStyle = g;
    pen.beginPath();
    points.forEach(([u, v], k) => { const [a, b] = points[(k + 1) % points.length], [mx, my] = [x + ((u + a) / 2) * s + lean * (v < 0 ? 1 : 0), y + ((v + b) / 2) * s]; if (!k) pen.moveTo(mx, my); else pen.quadraticCurveTo(x + u * s + lean * (v < 0 ? 1 : 0), y + v * s, mx, my); });
    const [u, v] = points[0], [a, b] = points[1];
    pen.quadraticCurveTo(x + u * s + lean * (v < 0 ? 1 : 0), y + v * s, x + ((u + a) / 2) * s + lean * (v < 0 ? 1 : 0), y + ((v + b) / 2) * s);
    pen.fill();
  };
  pen.fillStyle = rgb(40, 24, 10, 0.4);
  pen.beginPath();
  pen.ellipse(x + 8 * s, y + 47 * s, 24 * s, 4 * s, 0, 0, TAU);
  pen.fill();
  const coat = ['#4A3420', '#6A4E30', tone, '#3A2A1C'][Math.floor(r(2) * 4)], skin = '#C8A878', far = r(3) * 5;
  for (const [a, b] of [[-13, -1 - far * 0.2], [1, 13 + far * 0.5]]) form([[a, -4], [b, -4], [b, 22], [b - 1.5, 44], [b + 3, 48], [a + 2, 48], [a + 2.5, 22]], tone, '#8E7650');
  form([[-14, -41], [-4, -46], [5, -46], [14, -41], [15, -22], [12.5, 2], [-12.5, 2], [-15, -22]], coat, '#1E140C');
  if (coat !== tone) { pen.fillStyle = tone; pen.beginPath(); pen.moveTo(x + lean - 5 * s, y - 45 * s); pen.lineTo(x + lean + 5 * s, y - 45 * s); pen.lineTo(x + lean, y - 22 * s); pen.fill(); }
  const bend = 6 + 8 * r(4);
  form([[-13, -40], [-18, -38], [-20 - bend * 0.3, -20], [-15 + bend * 0.5, -3], [-10 + bend * 0.5, -5], [-14, -19]], coat, '#2A1C10');
  form([[13, -40], [18, -37], [19 + bend * 0.2, -18], [17, 2], [12.5, 2], [13.5, -18]], coat, '#1A120A');
  for (const [u, v] of [[-12.5 + bend * 0.5, -3], [15, 4]]) { pen.fillStyle = skin; pen.beginPath(); pen.ellipse(x + u * s + lean * 0.5, y + v * s, 3 * s, 3.6 * s, 0, 0, TAU); pen.fill(); }
  form([[-3.5, -52], [3.5, -52], [4, -43], [-4, -43]], skin, '#7A5C38');
  form([[-7, -64], [0, -70.5], [7, -64], [6.4, -55], [2.5, -49.5], [-2.5, -49.5], [-6.4, -55]], '#DCC094', '#8A6A42');
  pen.fillStyle = rgb(36, 22, 12, 0.85);
  pen.beginPath();
  pen.ellipse(x + lean, y - 65.5 * s, 7.8 * s, 5.6 * s, 0, Math.PI, TAU);
  pen.fill();
  for (const u of [-2.6, 2.6]) pen.fillRect(x + lean + (u - 1.1) * s, y - 60.6 * s, 2.2 * s, 1 * s);
  pen.fillRect(x + lean - 1.6 * s, y - 54.4 * s, 3.4 * s, 0.7 * s);
  if (r(5) > 0.6) pen.fillRect(x + lean - 3 * s, y - 56.6 * s, 6 * s, 1.5 * s);
  if (hat) { pen.fillStyle = r(6) > 0.5 ? '#2E2014' : tone; pen.beginPath(); pen.ellipse(x + lean, y - 66 * s, 8.6 * s, 6 * s, 0, Math.PI, TAU); pen.fill(); pen.beginPath(); pen.ellipse(x + lean - 3 * s, y - 65.8 * s, 9.5 * s, 1.8 * s, 0, 0, TAU); pen.fill(); }
};

// Painted on plaster by a signwriter, in teal shaded with gold, and played against ever since.
export const mottoPicture = () => canvasTex(2048, 164, (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  pen.textAlign = 'center';
  pen.font = '700 98px Georgia, serif';
  const words = 'THE BALL IS NEVER OUT, ONLY ELSEWHERE';
  for (const [dx, ink] of [[4, '#B8862E'], [0, '#17504C']]) { pen.fillStyle = ink; pen.fillText(words, w / 2 + dx, 112 + dx, w - 60); }
  pen.fillStyle = '#17504C';
  for (const y of [8, h - 14]) pen.fillRect(20, y, w - 40, 5);
  // Brushed thin in places, knocked off in others.
  pen.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 900; k += 1) {
    const x = scatter(k * 1.7) * w, y = scatter(k * 2.9) * h, s = 1.5 + 13 * scatter(k * 4.3) ** 4;
    pen.fillStyle = rgb(0, 0, 0, 0.4 + 0.6 * scatter(k * 5.7));
    pen.beginPath();
    for (let j = 0; j < 9; j += 1) { const a = (j / 9) * TAU, d = s * (0.55 + 0.8 * scatter(k * 11 + j)); pen.lineTo(x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d); }
    pen.fill();
  }
  for (let k = 0; k < 260; k += 1) { pen.fillStyle = rgb(0, 0, 0, 0.1 + 0.16 * scatter(k)); pen.fillRect(scatter(k * 3.3) * w, scatter(k * 7.1) * h, 60 + 200 * scatter(k * 2), 1 + 3 * scatter(k * 5)); }
  for (let k = 0; k < 14; k += 1) soft(pen, scatter(k * 9.1) * w, scatter(k * 3.7) * h, 60 + 90 * scatter(k), [[0, rgb(0, 0, 0, 0.42)], [1, rgb(0, 0, 0, 0)]]);
  pen.globalCompositeOperation = 'source-over';
});

// Three plates out of some learned book: the ball as it was, as it is, and as it will be.
export const ballsPicture = () => scaled(1152, 496, 0.75, (pen, w, h) => {
  const W = w / 3;
  [['Fig. 1', 'THE BALL', 'as Mr. Newton had it'], ['Fig. 2', 'THE SAME', 'struck, and thinking'], ['Fig. 3', 'THE SAME', 'after the end of the world']].forEach(([fig, name, note], k) => {
    const x0 = k * W, cx = x0 + W / 2, cy = 196, R = 108;
    pen.fillStyle = ['#E6D9B8', '#E2D2AC', '#E8DCBE'][k];
    pen.fillRect(x0, 0, W, h);
    for (let j = 0; j < 20; j += 1) soft(pen, x0 + 30 + scatter(j * 3 + k) * (W - 60), 30 + scatter(j * 5 + k) * (h - 60), 18 + 12 * scatter(j), [[0, rgb(150, 104, 48, 0.12)], [1, rgb(150, 104, 48, 0)]]);
    pen.strokeStyle = rgb(58, 40, 24, 0.8);
    pen.lineWidth = 2;
    pen.strokeRect(x0 + 18, 18, W - 36, h - 36);
    pen.save();
    pen.beginPath();
    pen.ellipse(cx, cy, R * (k === 1 ? 1.16 : 1), R * (k === 1 ? 0.8 : 1), 0, 0, TAU);
    pen.save();
    pen.clip();
    // Hatched as a graver does it, line over line toward the shade.
    for (let pass = 0; pass < 3; pass += 1) for (let j = -40; j < 40; j += 1) {
      pen.strokeStyle = rgb(40, 28, 18, 0.5);
      pen.lineWidth = 1.1;
      pen.beginPath();
      for (let i = 0; i <= 24; i += 1) { const t = i / 24, a = [0.6, -0.5, 1.4][pass], u = (t - 0.5) * 2.6 * R, v = j * 5.4 + 22 * (1 - (2 * t - 1) ** 2), px = cx + Math.cos(a) * u - Math.sin(a) * v, py = cy + Math.sin(a) * u + Math.cos(a) * v, lit = Math.hypot(px - cx + R * 0.42, py - cy + R * 0.45) / R; if (lit > 0.45 + pass * 0.42) pen.lineTo(px, py); else { pen.stroke(); pen.beginPath(); } }
      pen.stroke();
    }
    pen.restore();
    pen.lineWidth = 2.6;
    pen.stroke();
    pen.restore();
    if (k === 0) { pen.fillStyle = '#B4902C'; pen.beginPath(); pen.arc(cx - 34, cy - 30, 8, 0, TAU); pen.arc(cx - 8, cy - 40, 8, 0, TAU); pen.fill(); }
    if (k === 1) for (let j = 0; j < 9; j += 1) { const a = -0.5 + j * 0.13; pen.strokeStyle = rgb(58, 40, 24, 0.6); pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(cx + Math.cos(a) * R * 1.24, cy + Math.sin(a) * R); pen.lineTo(cx + Math.cos(a) * R * (1.36 + 0.1 * (j % 2)), cy + Math.sin(a) * R * 1.1); pen.stroke(); }
    if (k === 2) { gallifreyan(pen, cx, cy, R * 0.66, '#7A2C1C', 6); for (let j = 0; j < 26; j += 1) { const a = scatter(j * 3) * TAU, d = R * (1.12 + 0.34 * scatter(j * 5)); pen.fillStyle = rgb(58, 40, 24, 0.75); pen.beginPath(); pen.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1 + 2 * scatter(j), 0, TAU); pen.fill(); } }
    pen.fillStyle = '#2E1E12';
    pen.textAlign = 'left';
    pen.font = 'italic 24px Georgia, serif';
    pen.fillText(fig, x0 + 34, 54);
    pen.textAlign = 'center';
    pen.font = '600 36px Georgia, serif';
    pen.fillText(name, cx, 384);
    pen.font = 'italic 27px Georgia, serif';
    pen.fillText(note, cx, 424, W - 60);
  });
});

// White enamel, blue letters, a chip at one corner: what the cupboard is said to hold.
export const labelsPicture = () => canvasTex(680, 340, (pen, w, h) => {
  pen.fillStyle = '#F0EAD8';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = pen.fillStyle = '#17325C';
  pen.lineWidth = 12;
  pen.strokeRect(20, 20, w - 40, h - 40);
  pen.textAlign = 'center';
  pen.font = '700 74px "Gill Sans", "Trebuchet MS", Arial, sans-serif';
  pen.fillText('LOST BALLS', w / 2, 130, w - 90);
  pen.font = '600 40px "Gill Sans", "Trebuchet MS", Arial, sans-serif';
  pen.fillText('sorted by century', w / 2, 194);
  pen.fillStyle = '#8A2018';
  pen.fillText('OPEN SLOWLY', w / 2, 268);
  for (const [x, y, s] of [[34, 36, 30], [w - 30, h - 60, 22], [w - 150, 24, 14], [120, h - 26, 16]]) for (const [grow, ink] of [[1.25, '#7A5230'], [1, '#2A2420']]) { pen.fillStyle = ink; pen.beginPath(); for (let j = 0; j < 12; j += 1) { const a = (j / 12) * TAU, d = s * grow * (0.6 + 0.6 * scatter(x + j)); pen.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } pen.fill(); }
});

// Everyone who was ever a member, in one long row: some of them more than once.
export const longPicture = () => scaled(1624, 420, 0.8, (pen, w, h) => {
  pen.fillStyle = '#E8DCC0';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.beginPath();
  pen.rect(34, 30, w - 68, h - 92);
  pen.clip();
  const g = pen.createLinearGradient(0, 30, 0, h - 62);
  for (const [at, ink] of [[0, '#CDB88C'], [0.55, '#A98A5A'], [0.56, '#7E6038'], [1, '#54391F']]) g.addColorStop(at, ink);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  // The pavilion behind, its verandah and its clock with too many hands; trees at either end.
  pen.fillStyle = '#7A5C36';
  pen.fillRect(420, 74, 780, 130);
  pen.fillStyle = '#50381E';
  pen.beginPath();
  pen.moveTo(390, 78);
  pen.lineTo(520, 40);
  pen.lineTo(1100, 40);
  pen.lineTo(1230, 78);
  pen.fill();
  for (let k = 0; k <= 13; k += 1) { pen.fillStyle = '#D8C49A'; pen.fillRect(424 + k * 59, 78, 7, 126); }
  for (const [x, r] of [[120, 90], [250, 70], [1400, 96], [1530, 80]]) for (let k = 0; k < 90; k += 1) { pen.fillStyle = k % 2 ? rgb(60, 44, 22, 0.4) : rgb(150, 124, 74, 0.3); pen.beginPath(); pen.arc(x + (scatter(k * 3 + x) - 0.5) * r * 1.9, 110 + (scatter(k * 5 + x) - 0.5) * r * 1.3, 5 + 11 * scatter(k), 0, TAU); pen.fill(); }
  pen.fillStyle = '#33302E';                             // it was there that day too
  pen.fillRect(1262, 92, 60, 122);
  pen.fillStyle = '#C8B48A';
  for (const x of [1268, 1295]) pen.fillRect(x, 112, 21, 20);
  const person = personIn(pen), tones = ['#E6D6B0', '#D8C49A', '#EADCBA', '#CDB890'];
  for (let k = 0; k < 24; k += 1) person(92 + k * 63 + 8 * (scatter(k) - 0.5), 234 + 5 * scatter(k * 3), 1.12 + 0.12 * scatter(k * 5), tones[k % 4], scatter(k * 7) > 0.6, k * 5.3 + 1);
  for (let k = 0; k < 22; k += 1) person(126 + k * 65 + 8 * (scatter(k * 2) - 0.5), 296 + 5 * scatter(k * 4), 1.28 + 0.1 * scatter(k * 6), tones[(k + 1) % 4], scatter(k * 8) > 0.7, k * 3.1 + 40);
  soft(pen, w / 2, h / 2, w * 0.6, [[0, rgb(60, 34, 12, 0)], [0.7, rgb(60, 34, 12, 0.08)], [1, rgb(40, 20, 6, 0.75)]]);
  for (let k = 0; k < 3000; k += 1) { pen.fillStyle = k % 2 ? rgb(255, 240, 210, 0.1) : rgb(40, 20, 6, 0.1); pen.fillRect(scatter(k * 3) * w, scatter(k * 5) * h, 2, 2); }
  pen.restore();
  pen.fillStyle = '#3A2414';
  pen.textAlign = 'center';
  pen.font = 'italic 30px Georgia, serif';
  pen.fillText('The Tardis Squash Rackets Club.  All members, all years.', w / 2, h - 24);
});

// Four old photographs on one sheet: an eleven before their pavilion, a tall blue box behind them;
// two players at a net; a man in cricket whites with a stick of celery; a dog that is not a dog, with a ball.
export const photoPicture = () => scaled(1024, 768, 1, (pen, w, h) => {
  const W = w / 2, H = h / 2;
  const person = personIn(pen);
  const scene = (i, draw) => {
    pen.save();
    pen.translate((i % 2) * W, Math.floor(i / 2) * H);
    pen.beginPath();
    pen.rect(0, 0, W, H);
    pen.clip();
    pen.fillStyle = '#E8DCC0';                         // its mount
    pen.fillRect(0, 0, W, H);
    pen.translate(34, 30);
    pen.beginPath();
    pen.rect(0, 0, W - 68, H - 82);
    pen.clip();
    const g = pen.createLinearGradient(0, 0, 0, H - 82);
    g.addColorStop(0, '#D8C49A');
    g.addColorStop(0.62, '#B89A68');
    g.addColorStop(0.63, '#8A6A40');
    g.addColorStop(1, '#5E4426');
    pen.fillStyle = g;
    pen.fillRect(0, 0, W, H);
    draw(W - 68, H - 82);
    soft(pen, (W - 68) / 2, (H - 82) / 2, W * 0.62, [[0, rgb(60, 34, 12, 0)], [0.6, rgb(60, 34, 12, 0.05)], [1, rgb(40, 20, 6, 0.75)]]);
    for (let k = 0; k < 500; k += 1) { pen.fillStyle = k % 2 ? rgb(255, 240, 210, 0.1) : rgb(40, 20, 6, 0.1); pen.fillRect(scatter(k * 3 + i) * W, scatter(k * 5 + i) * H, 2, 2); }
    pen.restore();
  };
  scene(0, (a, b) => {
    pen.fillStyle = '#7A5C36';
    pen.fillRect(40, 50, a - 80, 120);
    pen.fillStyle = '#4E361E';
    pen.beginPath();
    pen.moveTo(24, 54);
    pen.lineTo(a / 2, 8);
    pen.lineTo(a - 24, 54);
    pen.fill();
    pen.fillStyle = '#33302E';                         // it was there that day
    pen.fillRect(a - 104, 74, 52, 112);
    pen.fillStyle = '#C8B48A';
    for (const x of [a - 98, a - 75]) pen.fillRect(x, 92, 17, 17);
    for (let k = 0; k < 6; k += 1) person(46 + k * 52, 190, 1, ['#E6D6B0', '#D8C49A', '#EADCBA'][k % 3], k % 3 === 1);
    for (let k = 0; k < 5; k += 1) person(74 + k * 52, 236, 1.05, ['#F0E4C6', '#DCC8A0'][k % 2], k === 2);
  });
  scene(1, (a, b) => {
    pen.strokeStyle = rgb(240, 230, 200, 0.6);
    pen.lineWidth = 1;
    for (let k = 0; k < 40; k += 1) { pen.beginPath(); pen.moveTo(k * 12, 170); pen.lineTo(k * 12, 222); pen.stroke(); }
    pen.fillStyle = '#F2E8CC';
    pen.fillRect(0, 164, a, 7);
    person(120, 206, 1.7, '#EADCBA', false);
    person(300, 206, 1.55, '#D8C49A', true);
    pen.strokeStyle = '#3E2814';
    pen.lineWidth = 4;
    for (const [x, y] of [[166, 126], [256, 120]]) { pen.beginPath(); pen.ellipse(x, y, 15, 21, 0.3, 0, TAU); pen.stroke(); pen.beginPath(); pen.moveTo(x - 5, y + 20); pen.lineTo(x - 12, y + 52); pen.stroke(); }
  });
  scene(2, (a, b) => {
    person(a / 2, 246, 2.9, '#EDE2C4', true);
    pen.strokeStyle = '#8A9A50';                       // on his lapel
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(a / 2 + 26, 152);
    pen.lineTo(a / 2 + 32, 124);
    pen.stroke();
    pen.lineWidth = 3;
    for (const s of [-8, 0, 8]) { pen.beginPath(); pen.moveTo(a / 2 + 32, 126); pen.lineTo(a / 2 + 34 + s, 110); pen.stroke(); }
  });
  scene(3, () => {
    const plate = (points, top, foot, edge = '#4E4630') => {
      const ys = points.map((p) => p[1]), g = pen.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
      g.addColorStop(0, top);
      g.addColorStop(1, foot);
      pen.fillStyle = g;
      pen.strokeStyle = edge;
      pen.lineWidth = 1.6;
      pen.beginPath();
      points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
      pen.closePath();
      pen.fill();
      pen.stroke();
    };
    soft(pen, 200, 246, 170, [[0, rgb(30, 18, 8, 0.55)], [1, rgb(30, 18, 8, 0)]]);
    // Its body: a box leaning in to its top, a skirt, a panel in its side with its name.
    plate([[122, 226], [140, 138], [286, 138], [312, 226]], '#C2B490', '#7E7254');
    plate([[140, 138], [150, 126], [276, 126], [286, 138]], '#DCCEA8', '#B8AA84');
    plate([[116, 240], [120, 224], [314, 224], [320, 240]], '#6A5E44', '#3E3626');
    plate([[166, 210], [172, 156], [262, 156], [272, 210]], '#A89A76', '#8A7C5C');
    pen.fillStyle = '#2A2016';
    pen.font = '700 40px "Gill Sans", "Trebuchet MS", Arial, sans-serif';
    pen.fillText('K9', 192, 197);
    for (let k = 0; k < 6; k += 1) { pen.fillStyle = k % 2 ? '#8A3A22' : '#D8C48C'; pen.fillRect(180 + k * 13, 130, 8, 5); }
    // Neck, head with its one long eye, nose, ears that turn, and a collar.
    plate([[130, 142], [122, 116], [150, 112], [160, 134]], '#6E6248', '#4A4230');
    pen.strokeStyle = '#7A2C1C';
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(126, 130);
    pen.lineTo(158, 124);
    pen.stroke();
    plate([[72, 112], [92, 78], [166, 74], [176, 90], [168, 118], [84, 124]], '#CDBF9A', '#8E8060');
    plate([[62, 116], [72, 104], [84, 106], [88, 124], [70, 126]], '#9A8C6A', '#5E5440');
    plate([[90, 92], [97, 82], [160, 79], [165, 90]], '#4A1810', '#1E0C08');
    pen.fillStyle = rgb(236, 150, 110, 0.8);
    pen.fillRect(100, 84, 46, 2.4);
    for (const x of [116, 146]) { pen.strokeStyle = '#4E4634'; pen.lineWidth = 3.4; pen.beginPath(); pen.moveTo(x, 77); pen.lineTo(x + 5, 58); pen.stroke(); pen.beginPath(); pen.ellipse(x + 7, 50, 5, 11, 0.4, 0, TAU); pen.fillStyle = '#8E8060'; pen.fill(); pen.lineWidth = 1.4; pen.stroke(); }
    pen.strokeStyle = '#3E3626';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(284, 134);
    pen.quadraticCurveTo(306, 116, 322, 88);
    pen.stroke();
    // The ball, which it kept.
    pen.fillStyle = '#1E1812';
    pen.beginPath();
    pen.arc(66, 236, 11, 0, TAU);
    pen.fill();
    soft(pen, 62, 232, 5, [[0, rgb(240, 220, 180, 0.7)], [1, rgb(240, 220, 180, 0)]]);
  });
});

// The club's rules, framed by the glass door.
export const rulesPicture = () => canvasTex(384, 512, (pen, w, h) => {
  pen.fillStyle = '#EADFC2';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 30; k += 1) soft(pen, scatter(k * 3) * w, scatter(k * 5) * h, 30 + 60 * scatter(k), [[0, rgb(150, 110, 60, 0.16)], [1, rgb(150, 110, 60, 0)]]);
  pen.strokeStyle = pen.fillStyle = '#2A1A10';
  pen.lineWidth = 3;
  pen.strokeRect(16, 16, w - 32, h - 32);
  gallifreyan(pen, w / 2, 82, 40, '#7A2018', 5);
  pen.textAlign = 'center';
  pen.font = '600 27px Georgia, serif';
  pen.fillText('RULES OF THE COURT', w / 2, 164);
  pen.font = '18px Georgia, serif';
  ['1. White soles only.', '2. Best of nine hundred.', '3. A ball in the coral is dead.', '4. The dog shall not be asked', 'to keep the score.', '5. No playing against oneself,', 'whichever one it is.', '6. If the floor hums, let it.'].forEach((line, k) => pen.fillText(line, w / 2, 208 + k * 34));
});

// Two old notices side by side on one sheet: a match to be played, and something lost.
export const noticePicture = () => canvasTex(480, 336, (pen, w, h) => {
  const half = w / 2;
  for (const x of [0, half]) {
    pen.fillStyle = x ? '#E9DDBB' : '#E2CF9E';
    pen.fillRect(x, 0, half, h);
    for (let k = 0; k < 26; k += 1) soft(pen, x + 20 + scatter(k * 3 + x) * (half - 40), 20 + scatter(k * 7 + x) * (h - 40), 8 + 12 * scatter(k), [[0, rgb(140, 96, 40, 0.13)], [1, rgb(140, 96, 40, 0)]]);
    pen.strokeStyle = x ? rgb(40, 30, 24, 0.7) : '#7E1C12';
    pen.lineWidth = 2.5;
    pen.strokeRect(x + 11, 11, half - 22, h - 22);
  }
  pen.textAlign = 'center';
  const lines = (x, rows) => rows.forEach(([text, y, size, ink = '#2A1A10', style = 'bold']) => { pen.fillStyle = ink; pen.font = style + ' ' + size + 'px Georgia, serif'; pen.fillText(text, x + half / 2, y, half - 34); });
  lines(0, [['GRAND', 52, 24], ['CHALLENGE', 80, 26, '#7E1C12'], ['MATCH', 106, 24], ['THE DOCTOR', 156, 27], ['versus', 181, 17, '#2A1A10', 'italic'], ['THE BALL', 211, 27], ['the best of five centuries', 250, 15, '#2A1A10', 'italic'], ['ADMIT ALL', 284, 18, '#7E1C12'], ['tea at four, whenever that is', 307, 13, '#2A1A10', 'italic']]);
  lines(half, [['LOST', 72, 46, '#7E1C12'], ['one swimming pool', 112, 20], ['last seen in the library', 138, 16, '#2A1A10', 'italic'], ['ALSO FOUND', 188, 23], ['one scarf, very long', 216, 17], ['one cricket ball', 240, 17], ['one stick of celery', 264, 17], ['ask at the console', 304, 15, '#2A1A10', 'italic']]);
});

// A passage of the ship's, seen in where a locker's back should be.
export const deepPicture = () => scaled(512, 720, 0.75, (pen, w, h) => {
  const cx = w / 2, cy = h * 0.47, far = 0.07;
  const corner = (sx, sy, s) => [cx + (sx * w * s) / 2, cy + (sy > 0 ? h - cy : cy) * sy * s];
  const face = (a, b, near, deep) => {
    const [mx, my] = [(corner(...a, 1)[0] + corner(...b, 1)[0]) / 2, (corner(...a, 1)[1] + corner(...b, 1)[1]) / 2];
    const fade = pen.createLinearGradient(mx, my, cx, cy);
    [[0, near], [0.6, deep], [1, '#F2C27C']].forEach(([at, tint]) => fade.addColorStop(at, tint));
    pen.fillStyle = fade;
    pen.beginPath();
    [corner(...a, 1), corner(...b, 1), corner(...b, far), corner(...a, far)].forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.fill();
  };
  face([-1, -1], [1, -1], '#160B05', '#5A3114');
  face([-1, 1], [1, 1], '#24160C', '#8A5A2C');
  face([-1, -1], [-1, 1], '#2A170B', '#8C5222');
  face([1, -1], [1, 1], '#221208', '#7E481C');
  // The grating down its middle, lit from under.
  for (const u of [-0.42, -0.21, 0, 0.21, 0.42]) {
    pen.strokeStyle = rgb(255, 190, 110, 0.28);
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(cx + (u * w) / 2, h);
    pen.lineTo(cx + (u * w * far) / 2, cy + (h - cy) * far);
    pen.stroke();
  }
  const near = pen.createLinearGradient(0, h * 0.8, 0, h);     // its near end in the dark, for a look down past the picture's edge
  near.addColorStop(0, rgb(36, 22, 12, 0));
  near.addColorStop(0.9, rgb(36, 22, 12, 1));
  pen.fillStyle = near;
  pen.fillRect(0, h * 0.8, w, h * 0.2);
  // From the far end to the near: a rib, and between ribs roundels in either wall.
  for (let k = 8; k >= 0; k -= 1) {
    const s = 0.97 * 0.73 ** k, mid = s * 0.85;
    for (const sx of [-1, 1]) for (let j = 0; j < 4; j += 1) {
      const x = cx + (sx * w * mid) / 2, y = cy + h * mid * (-0.36 + j * 0.24), r = h * mid * 0.062;
      soft(pen, x, y, r * 1.9, [[0, rgb(255, 180, 90, 0.45)], [1, rgb(255, 150, 60, 0)]]);
      pen.save();
      pen.translate(x, y);
      pen.scale(0.42, 1);
      soft(pen, 0, 0, r, [[0, '#FFF6DC'], [0.55, '#FFC870'], [0.86, '#8A4A18'], [1, rgb(60, 26, 8, 0)]]);
      pen.restore();
    }
    const [x0, y0] = corner(-1, -1, s), [x1, y1] = corner(1, 1, s);
    pen.strokeStyle = 'hsl(27,58%,' + (9 + k * 4.5) + '%)';
    pen.lineWidth = Math.max(1.5, w * s * 0.05);
    pen.beginPath();
    pen.moveTo(x0, y1);
    pen.lineTo(x0, y0 + h * s * 0.16);
    pen.quadraticCurveTo(x0, y0, cx, y0);
    pen.quadraticCurveTo(x1, y0, x1, y0 + h * s * 0.16);
    pen.lineTo(x1, y1);
    pen.stroke();
  }
  soft(pen, cx, cy, 64, [[0, '#E8FFF6'], [0.3, rgb(120, 240, 200, 0.75)], [1, rgb(60, 200, 160, 0)]]);
});

// The rug before the cabinet: knotted wool, madder and indigo, a border of the ship's own circles, worn along its middle.
export const rugPicture = () => canvasTex(710, 322, (out, W, H) => {
  const small = document.createElement('canvas');
  [small.width, small.height] = [W / 2, H / 2];           // a knot to every 6 mm
  const pen = small.getContext('2d', { willReadFrequently: true });
  drawRug(pen, small.width, small.height);
  const image = small.width && pen.getImageData?.(0, 0, small.width, small.height);
  if (image?.data) {
    for (let k = 0; k < image.data.length / 4; k += 1) { const s = 0.78 + 0.4 * scatter(k * 1.7); for (let c = 0; c < 3; c += 1) image.data[k * 4 + c] *= s; }
    pen.putImageData(image, 0, 0);
  }
  out.imageSmoothingEnabled = false;
  out.drawImage(small, 0, 0, W, H);
});
const drawRug = (pen, W, H) => {
  const w = 1024, h = 468;
  pen.scale(W / w, H / h);

  const frame = (at, ink) => { pen.fillStyle = ink; pen.fillRect(at, at, w - 2 * at, h - 2 * at); };
  frame(0, '#24120C');
  frame(12, '#8A2A1C');
  frame(22, '#D8B77A');
  frame(28, '#1D2B3E');
  frame(86, '#D8B77A');
  frame(92, '#24120C');
  frame(97, '#7A2118');
  const ring = (x, y, r, ink, t) => { pen.strokeStyle = ink; pen.lineWidth = t; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); };
  const round = (x, y, k) => { ring(x, y, 17, '#D8B77A', 3); ring(x, y, 10, '#B4452C', 3); pen.fillStyle = '#E8CE96'; pen.beginPath(); pen.arc(x + 17 * Math.cos(k * 1.9), y + 17 * Math.sin(k * 1.9), 4.5, 0, TAU); pen.arc(x, y, 3.5, 0, TAU); pen.fill(); };
  for (let k = 0; k <= 20; k += 1) for (const y of [57, h - 57]) round(57 + (k * (w - 114)) / 20, y, k + y);
  for (let k = 1; k < 8; k += 1) for (const x of [57, w - 57]) round(x, 57 + (k * (h - 114)) / 8, k + x);
  // Its field: three great circles, and small flowers in rows round them.
  for (let k = 0; k < 150; k += 1) {
    const x = 122 + (k % 25) * 32.5, y = 124 + Math.floor(k / 25) * 44;
    pen.fillStyle = ['#D8B77A', '#24405A', '#C46A3A'][(k + Math.floor(k / 25)) % 3];
    for (let i = 0; i < 4; i += 1) { pen.beginPath(); pen.ellipse(x + 5 * Math.cos(i * 1.571), y + 5 * Math.sin(i * 1.571), 4.2, 2.2, i * 1.571, 0, TAU); pen.fill(); }
  }
  for (const [x, r] of [[w / 2, 112], [w / 2 - 246, 78], [w / 2 + 246, 78]]) {
    pen.fillStyle = '#1D2B3E';
    pen.beginPath();
    pen.arc(x, h / 2, r, 0, TAU);
    pen.fill();
    ring(x, h / 2, r, '#D8B77A', 5);
    ring(x, h / 2, r * 0.86, '#B4452C', 4);
    gallifreyan(pen, x, h / 2, r * 0.68, '#D8B77A', Math.round(r));
  }
  // The weave, row on row, and where feet have gone.
  for (let y = 0; y < h; y += 3) { pen.fillStyle = rgb(0, 0, 0, 0.1 + 0.1 * scatter(y)); pen.fillRect(0, y, w, 1); }
  for (let k = 0; k < 2600; k += 1) { pen.fillStyle = k % 2 ? rgb(255, 220, 160, 0.07) : rgb(10, 0, 0, 0.12); pen.fillRect(scatter(k * 1.3) * w, scatter(k * 2.7) * h, 3 + 5 * scatter(k), 2); }
  for (let k = 0; k < 9; k += 1) soft(pen, w * (0.12 + 0.1 * k), h * (0.42 + 0.2 * scatter(k)), 90, [[0, rgb(196, 160, 112, 0.13)], [1, rgb(196, 160, 112, 0)]]);
};

// The court's plan, inked by whoever laid it out: its lines and measures, and one rally as it was, is and will be.
export const planPicture = () => canvasTex(792, 480, (pen, w, h) => {
  pen.fillStyle = '#E6D9B8';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 46; k += 1) soft(pen, scatter(k * 3.3) * w, scatter(k * 5.7) * h, 26 + 70 * scatter(k), [[0, rgb(150, 104, 48, 0.13)], [1, rgb(150, 104, 48, 0)]]);
  pen.strokeStyle = pen.fillStyle = '#2A2A3A';
  pen.lineWidth = 2;
  pen.strokeRect(20, 20, w - 40, h - 40);
  const [x0, y0, x1, y1] = [70, 104, 560, 392], line = (points, ink, t, dash = []) => { pen.strokeStyle = ink; pen.lineWidth = t; pen.setLineDash(dash); pen.beginPath(); points.forEach(([x, y], k) => (k ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); pen.setLineDash([]); };
  line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], '#2A2A3A', 6);
  const short = x0 + (x1 - x0) * 0.44, mid = (y0 + y1) / 2;
  line([[short, y0], [short, y1]], '#A03020', 4);
  line([[x0, mid], [short, mid]], '#A03020', 4);
  for (const s of [-1, 1]) line([[short, mid + s * 82], [short - 82, mid + s * 82], [short - 82, mid + s * 144]], '#A03020', 4);
  for (const [ink, dash, shift] of [['#3A5A8A', [9, 7], -16], ['#2A2A3A', [], 0], ['#7A4A8A', [2, 7], 18]]) line([[150, 330], [x1 - 4, 214 + shift], [330, y0 + 4], [214 + shift, 170], [x1 - 4, 300 + shift], [300, y1 - 4], [180 + shift, 250]], ink, 2.2, dash);
  gallifreyan(pen, x1 - 96, y1 - 78, 48, rgb(42, 42, 58, 0.75), 11);
  // The coral's corner, drawn in later by another hand.
  for (let k = 0; k < 7; k += 1) { const a = 1.7 + k * 0.24, r = 20 + 26 * scatter(k); line([[x1, y0], [x1 + Math.cos(a) * r * 1.2, y0 + Math.sin(a) * r]], '#A8743A', 5 - k * 0.4); }
  pen.fillStyle = '#2A2A3A';
  pen.textAlign = 'center';
  pen.font = '600 27px Georgia, serif';
  pen.fillText('A PLAN OF THE COURT', (x0 + x1) / 2, 72);
  pen.font = 'italic 16px Georgia, serif';
  pen.fillText('six and a half paces, on most days', (x0 + x1) / 2, 424);
  pen.textAlign = 'left';
  [['#3A5A8A', [9, 7], 'as played'], ['#2A2A3A', [], 'as playing'], ['#7A4A8A', [2, 7], 'as will be']].forEach(([ink, dash, text], k) => { line([[592, 150 + k * 40], [636, 150 + k * 40]], ink, 3, dash); pen.fillStyle = '#2A2A3A'; pen.fillText(text, 646, 155 + k * 40); });
  gallifreyan(pen, 672, 330, 46, '#7A2018', 3);
});

// A scarf of a great many wools, knitted by somebody who was never told when to stop.
export const scarfPicture = () => canvasTex(96, 1024, (pen, w, h) => {
  const WOOLS = ['#6E3A22', '#B8862E', '#7A2A24', '#5E6A3C', '#C8A878', '#7C6A7A', '#A8502A', '#8A8068'];
  let y = 0, k = 0, last = -1;
  while (y < h) {
    const tall = 12 + 46 * scatter(k * 2.3);
    let ink = Math.floor(scatter(k * 5.1 + 2) * WOOLS.length);
    if (ink === last) ink = (ink + 1) % WOOLS.length;
    pen.fillStyle = WOOLS[ink];
    pen.fillRect(0, y, w, tall + 1);
    [y, k, last] = [y + tall, k + 1, ink];
  }
  // Garter stitch: a ridge and a furrow, row on row.
  for (let row = 0; row < h; row += 6) {
    pen.fillStyle = rgb(0, 0, 0, 0.3);
    pen.fillRect(0, row, w, 2);
    for (let x = (row % 12) / 2; x < w; x += 6) { pen.fillStyle = rgb(255, 240, 210, 0.13); pen.fillRect(x, row + 3, 3, 2); }
  }
});
