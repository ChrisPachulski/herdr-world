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
export function plaster(pen, w, h, seed, { px, ball, marks = 0, cracks = [], foot = true }) {
  const r = (k) => scatter(seed * 31.7 + k);
  pen.fillStyle = '#E4DBC6';
  pen.fillRect(0, 0, w, h);
  const area = (w * h) / (px * px);
  for (let k = 0; k < area * 1.6; k += 1) soft(pen, r(k * 3.1) * w, r(k * 5.3 + 1) * h, (0.25 + r(k * 7.7 + 2) * 0.9) * px, [[0, [rgb(255, 250, 236, 0.3), rgb(168, 142, 100, 0.17), rgb(150, 146, 140, 0.15)][k % 3]], [1, rgb(190, 170, 140, 0)]]);
  // Patches made good at one time and another, each its own white, its edge just showing.
  for (let k = 0; k < area * 0.16; k += 1) {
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
  for (let k = 0; k < area * 6; k += 1) {
    const a = r(k * 6.1) * TAU;
    pen.strokeStyle = k % 2 ? rgb(255, 252, 240, 0.07) : rgb(140, 120, 90, 0.04);
    pen.lineWidth = 2 + r(k * 8.3) * 8;
    pen.beginPath();
    pen.arc(r(k * 1.7 + 9) * w, r(k * 2.9 + 4) * h, (0.15 + r(k * 4.1) * 0.5) * px, a, a + 0.6 + r(k) * 0.9);
    pen.stroke();
  }
  // Runs of damp from high up.
  for (let k = 0; k < area * 0.3; k += 1) {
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
    soft(pen, mx * px, h - my * px, (0.22 + 0.3 * r(k * 6.3)) * px, [[0, rgb(84, 78, 74, 0.085)], [1, rgb(96, 88, 80, 0)]]);
  }
  for (let k = 0; k < marks; k += 1) {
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
  for (let k = 0; k < marks * 0.08; k += 1) {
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
export const frontPicture = (wide, high, cracks) => canvasTex(1040, Math.round((1040 * high) / wide), (pen, w, h) => {
  const px = w / wide;
  plaster(pen, w, h, 1, {
    px, cracks, marks: 2100,
    ball: (a, b, c, d) => [1.35 + 6 * (0.5 + (a + b - 1) * 0.49), 0.46 + (d > 0.93 ? 3.6 * c : 2.3 * ((c + d) / 2) ** 1.5)],
  });
});
// A side wall, its far end (the wall it plays to) at the picture's left, or at its right where flipped.
export const sidePicture = (wide, high, flip, seed, { cracks = [], tally = false } = {}) => canvasTex(1000, Math.round((1000 * high) / wide), (pen, w, h) => {
  const px = w / wide;
  plaster(pen, w, h, seed, { px, cracks, marks: 1200, ball: (a, b, c, d) => { const u = (a * b) ** 0.8 * 0.97; return [(flip ? 1 - u : u) * wide, 0.15 + 2.1 * c * (0.5 + 0.5 * d)]; } });
  if (!tally) return;
  // Somebody's reckoning in pencil, by the door.
  pen.strokeStyle = rgb(50, 46, 52, 0.7);
  pen.fillStyle = rgb(50, 46, 52, 0.75);
  pen.lineWidth = 1.7;
  const x0 = tally * px, y0 = h - 1.55 * px;
  pen.font = 'italic 19px Georgia, serif';
  pen.fillText('me', x0, y0 + 10);
  pen.fillText('K9', x0, y0 + 42);
  const strokes = (x, y, count) => {
    for (let k = 0; k < count; k += 1) {
      const g = Math.floor(k / 5), i = k % 5;
      pen.beginPath();
      if (i === 4) { pen.moveTo(x + g * 30 - 4, y + 13); pen.lineTo(x + g * 30 + 19, y - 1); } else { pen.moveTo(x + g * 30 + i * 5, y + scatter(k) * 2); pen.lineTo(x + g * 30 + i * 5 + 1.5, y + 14); }
      pen.stroke();
    }
  };
  strokes(x0 + 40, y0 - 3, 3);
  strokes(x0 + 40, y0 + 29, 23);
});
// Plain old plaster to tile, for the walls no ball reaches.
export const plainPicture = () => canvasTex(768, 768, (pen, w, h) => plaster(pen, w, h, 9, { px: w / 3, foot: false, marks: 0 }));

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

// Strip maple, a strip every 57 mm, end joints broken, worn pale down the middle of the court.
export const mapleStrips = 40;
export const maplePicture = () => canvasTex(1024, 1024, (pen, w, h) => {
  const s = w / mapleStrips;
  for (let i = 0; i < mapleStrips; i += 1) {
    let y = -scatter(i * 3.3) * 300;
    while (y < h) {
      const long = 130 + scatter(i * 7.1 + y) * 260;
      const t = scatter(i * 11.3 + y * 0.7);
      pen.fillStyle = 'hsl(' + (33 + t * 7) + ',' + (34 + scatter(i + y) * 12) + '%,' + (52 + scatter(i * 5.1 + y) * 15) + '%)';
      pen.fillRect(i * s, y, s, long);
      for (let k = 0; k < 9; k += 1) {
        const gx = i * s + scatter(i * 17 + k * 3 + y) * s;
        pen.strokeStyle = k % 3 ? rgb(92, 50, 20, 0.17) : rgb(255, 224, 170, 0.16);
        pen.lineWidth = 0.6 + scatter(k + i) * 1.4;
        pen.beginPath();
        pen.moveTo(gx, y);
        pen.bezierCurveTo(gx + (scatter(k * 9 + i) - 0.5) * 9, y + long * 0.3, gx + (scatter(k * 5 + i) - 0.5) * 9, y + long * 0.7, gx, y + long);
        pen.stroke();
      }
      pen.fillStyle = rgb(38, 18, 6, 0.8);
      pen.fillRect(i * s, y + long - 1.5, s, 1.6);
      y += long;
    }
    pen.fillStyle = rgb(38, 18, 6, 0.62);
    pen.fillRect(i * s - 0.8, 0, 1.5, h);
    pen.fillStyle = rgb(255, 224, 170, 0.14);
    pen.fillRect(i * s + 1, 0, 1, h);
  }
  // Black dashes off the soles of shoes.
  for (let k = 0; k < 70; k += 1) {
    const x = scatter(k * 3.7 + 5) * w, y = scatter(k * 5.9 + 6) * h;
    pen.strokeStyle = rgb(28, 18, 12, 0.1 + 0.2 * scatter(k * 2.1));
    pen.lineWidth = 1.5 + scatter(k) * 3.5;
    pen.beginPath();
    pen.arc(x, y, 20 + scatter(k * 8) * 70, k, k + 0.25 + 0.4 * scatter(k * 4));
    pen.stroke();
  }
});

// Quartered oak, its grain along the picture's height.
export const oakPicture = () => canvasTex(512, 1024, (pen, w, h) => {
  pen.fillStyle = '#D9BC94';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 520; k += 1) {
    const x = scatter(k * 2.7) * w, y = scatter(k * 4.3 + 2) * h, l = 90 + scatter(k * 6.1) * 420;
    pen.strokeStyle = k % 3 === 0 ? rgb(236, 190, 130, 0.17) : rgb(84, 44, 16, 0.05 + 0.17 * scatter(k * 9.7));
    pen.lineWidth = 0.7 + scatter(k * 3.1) * 2.6;
    for (const dy of [0, -h]) {
      pen.beginPath();
      pen.moveTo(x, y + dy);
      pen.bezierCurveTo(x + 6 * Math.sin(k), y + dy + l * 0.3, x - 6 * Math.sin(k * 1.7), y + dy + l * 0.7, x + 3 * Math.sin(k * 2.3), y + dy + l);
      pen.stroke();
    }
  }
  for (let k = 0; k < 90; k += 1) {                   // the flecks quartering shows
    pen.fillStyle = rgb(238, 198, 142, 0.15);
    pen.save();
    pen.translate(scatter(k * 5.3 + 9) * w, scatter(k * 7.9 + 3) * h);
    pen.rotate(0.35 * (scatter(k * 3) - 0.5));
    pen.fillRect(-14 * scatter(k), 0, 12 + 26 * scatter(k * 2), 2.2);
    pen.restore();
  }
});

// Boughs of long silver leaves, seen from under: their colour, and how much light they stop.
export const leafPicture = (plain) => canvasTex(plain ? 512 : 640, plain ? 512 : 640, (pen, w, h) => {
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

export const stringsPicture = () => canvasTex(256, 256, (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  for (let k = 0; k <= 16; k += 1) {
    const at = (k / 16) * (w - 6) + 3;
    pen.strokeStyle = 'rgba(255,255,255,0.95)';
    pen.lineWidth = 2.6;
    pen.beginPath();
    pen.moveTo(at, 0);
    pen.lineTo(at, h);
    pen.moveTo(0, at);
    pen.lineTo(w, at);
    pen.stroke();
  }
});

// Towelling, with its three stripes.
export const towelPicture = () => canvasTex(256, 256, (pen, w, h) => {
  pen.fillStyle = '#E4DACA';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8E2A20';
  for (const [y, t] of [[24, 9], [38, 4], [214, 9], [206, 4]]) pen.fillRect(0, y, w, t);
  for (let k = 0; k < 4200; k += 1) {
    pen.fillStyle = k % 2 ? rgb(255, 255, 250, 0.3) : rgb(80, 60, 40, 0.16);
    pen.fillRect(scatter(k * 1.7) * w, scatter(k * 2.9) * h, 2, 3);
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


// Past winners in gold leaf.
const HONOURS = [['1599', 'W. Shakespeare', 'on appeal'], ['1666', 'not played', 'fire'], ['1889', 'V. van Gogh', ''], ['1926', 'Mrs. A. Christie', ''], ['1936', 'walk over', ''], ['1969', 'walk over', ''], ['2005', 'R. Tyler', ''], ['2007', 'Dr. M. Jones', ''], ['2008', 'D. Noble', 'and how'], ['5000', 'K9', 'kept the ball'], ['51st C.', 'Capt. Harkness', 'struck off']];
export const honoursPicture = () => scaled(1024, 768, 0.875, (pen, w, h) => {
  pen.fillStyle = '#2A1409';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 260; k += 1) {
    pen.fillStyle = rgb(k % 2 ? 110 : 12, k % 2 ? 56 : 5, 20, 0.16);
    pen.fillRect(0, scatter(k * 3) * h, w, 1 + scatter(k) * 4);
  }
  const gold = pen.createLinearGradient(0, 0, w, h);
  for (const [at, ink] of [[0, '#F2CE78'], [0.3, '#C08A34'], [0.55, '#FFE6A0'], [0.8, '#B88030'], [1, '#EFC870']]) gold.addColorStop(at, ink);
  pen.strokeStyle = pen.fillStyle = gold;
  pen.lineWidth = 4;
  pen.strokeRect(22, 22, w - 44, h - 44);
  pen.lineWidth = 1.4;
  pen.strokeRect(33, 33, w - 66, h - 66);
  pen.textAlign = 'center';
  pen.font = '600 74px Georgia, serif';
  pen.fillText('HONOURS', w / 2, 122);
  pen.fillRect(w / 2 - 170, 146, 340, 2.5);
  HONOURS.forEach(([year, name, note], k) => {
    const x = k < 6 ? 62 : 548, y = 222 + (k % 6) * 84;
    pen.textAlign = 'left';
    pen.font = '34px Georgia, serif';
    pen.fillText(year, x, y);
    pen.fillText(name, x + 122, y);
    pen.font = 'italic 23px Georgia, serif';
    pen.fillText(note, x + 122, y + 29);
  });
});

// The marker's board, seen from the court: two names over their numbers; and its brass numerals in a strip.
export const boardPicture = () => canvasTex(1024, 384, (pen, w, h) => {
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

// Glazed brick, bottle green, no two fired alike, in a pale old joint; the same as heights where `tall`.
export const brickPicture = (tall = false) => {
  const texture = canvasTex(512, 512, (pen, w, h) => {
    pen.fillStyle = tall ? '#383838' : '#4A4A3A';
    pen.fillRect(0, 0, w, h);
    const bw = w / 4, bh = h / 12;
    for (let row = 0; row < 12; row += 1) for (let col = -1; col < 5; col += 1) {
      const n = ((col + 4) % 4) + row * 4 + (row % 2) * 60, x = col * bw + (row % 2 ? bw / 2 : 0) + 1.3, y = row * bh + 1.3, a = bw - 2.6, b = bh - 2.6;
      const g = pen.createLinearGradient(0, y, 0, y + b);
      const light = 13 + 8 * scatter(n * 3.3), hue = 152 + 22 * scatter(n * 5.1), rich = 30 + 14 * scatter(n);
      if (tall) for (const [at, ink] of [[0, '#8C8C8C'], [0.16, '#E0E0E0'], [0.84, '#DADADA'], [1, '#848484']]) g.addColorStop(at, ink);
      else for (const [at, d] of [[0, 9], [0.12, 2], [0.75, 0], [1, -4]]) g.addColorStop(at, 'hsl(' + hue + ',' + rich + '%,' + (light + d) + '%)');
      pen.fillStyle = g;
      pen.beginPath();
      if (pen.roundRect) pen.roundRect(x, y, a, b, 4); else pen.rect(x, y, a, b);
      pen.fill();
      if (tall) continue;
      // The glaze pools darker and paler, and is crazed; a corner here and there is gone.
      for (let j = 0; j < 6; j += 1) soft(pen, x + scatter(n * 7 + j) * a, y + scatter(n * 11 + j) * b, 8 + 18 * scatter(j + n), [[0, j % 2 ? rgb(6, 16, 12, 0.26) : rgb(120, 170, 130, 0.1)], [1, rgb(10, 24, 16, 0)]]);
      if (scatter(n * 13.7) > 0.95) { pen.fillStyle = rgb(150, 132, 96, 0.85); pen.beginPath(); pen.ellipse(x + a * 0.97, y + b * 0.9, 7, 4, 0.5, 0, TAU); pen.fill(); }
    }
  });
  if (tall) texture.colorSpace = THREE.NoColorSpace;
  return tiling(texture, 0.92);
};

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
export const farPicture = () => scaled(2048, 1024, 0.875, (pen, w, h) => {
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

// Four old photographs on one sheet: an eleven before their pavilion, a tall blue box behind them;
// two players at a net; a man in cricket whites with a stick of celery; a dog that is not a dog, with a ball.
export const photoPicture = () => scaled(1024, 768, 0.75, (pen, w, h) => {
  const W = w / 2, H = h / 2;
  const person = (x, y, s, tone, hat) => {
    pen.fillStyle = tone;
    pen.beginPath();
    pen.ellipse(x, y - 58 * s, 9 * s, 11.5 * s, 0, 0, TAU);
    pen.fill();
    pen.beginPath();
    pen.moveTo(x - 17 * s, y - 42 * s);
    pen.quadraticCurveTo(x, y - 50 * s, x + 17 * s, y - 42 * s);
    pen.lineTo(x + 14 * s, y);
    pen.lineTo(x + 12 * s, y + 46 * s);
    pen.lineTo(x + 2 * s, y + 46 * s);
    pen.lineTo(x, y + 8 * s);
    pen.lineTo(x - 2 * s, y + 46 * s);
    pen.lineTo(x - 12 * s, y + 46 * s);
    pen.lineTo(x - 14 * s, y);
    pen.fill();
    pen.fillStyle = rgb(30, 18, 10, 0.75);
    pen.beginPath();
    pen.ellipse(x, y - 65 * s, 9.5 * s, 6 * s, 0, Math.PI, TAU);
    pen.fill();
    if (hat) pen.fillRect(x - 13 * s, y - 67 * s, 26 * s, 3 * s);
    pen.fillStyle = rgb(40, 26, 16, 0.4);
    pen.fillRect(x + 4 * s, y - 40 * s, 11 * s, 40 * s);
  };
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
  scene(3, (a, b) => {
    pen.fillStyle = '#8E8268';
    pen.beginPath();
    pen.moveTo(100, 236);
    pen.lineTo(126, 142);
    pen.lineTo(278, 142);
    pen.lineTo(302, 236);
    pen.fill();
    pen.fillStyle = '#A89C80';
    pen.beginPath();
    pen.moveTo(66, 118);
    pen.lineTo(104, 84);
    pen.lineTo(166, 84);
    pen.lineTo(160, 138);
    pen.lineTo(76, 138);
    pen.fill();
    pen.fillStyle = '#3A1E14';
    pen.fillRect(78, 100, 62, 13);
    pen.strokeStyle = '#4E4634';
    pen.lineWidth = 4;
    for (const x of [122, 146]) { pen.beginPath(); pen.moveTo(x, 84); pen.lineTo(x + 5, 58); pen.stroke(); }
    pen.beginPath();
    pen.moveTo(280, 146);
    pen.lineTo(318, 104);
    pen.stroke();
    pen.fillStyle = '#26201A';
    pen.beginPath();
    pen.arc(48, 228, 10, 0, TAU);
    pen.fill();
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
export const deepPicture = () => canvasTex(512, 720, (pen, w, h) => {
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
export const rugPicture = () => canvasTex(1024, 468, (pen, w, h) => {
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
});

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
