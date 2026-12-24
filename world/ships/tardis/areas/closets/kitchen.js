// The boot cupboard, behind its sonic door (kit.js has the room's coordinates): a deep, snug boot
// room at the back of a house that is not there. Rain runs down its window onto a blue dusk, a stove
// and a storm lantern keep it warm, and nine hundred years of footwear stand in pairs round it.
import { THREE, std, basic, canvasTex, lighting, panel, tiling, shadows, heap, scatter, FRONT, FLOOR_UP } from './kit.js';
import { metal, bone } from '../../worn.js';
import { TAU, disc, ring } from '../../kit.js';

const RAIL = 2.28;                                    // where the boarding stops and the plaster starts
const WINDOW = { x: -0.12, w: 1.24, y0: 1.06, y1: 2.3 };
const LANTERN = [0.12, 2.36, -2.25];
const STOVE = [-1.42, -3.56];
const rgb = (r, g, b, a = 1) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';

///////////////
// Pictures
///////////////

// Tongued and beaded boards in old green, eight to the picture: rubbed at the beads, kicked at the foot.
const BOARD = 0.092;
const boardsPicture = () => canvasTex(512, 1024, (pen, w, h) => {
  const s = w / 8;
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = 'hsl(' + (134 + scatter(i * 3) * 14) + ',' + (13 + scatter(i * 5) * 6) + '%,' + (45 + scatter(i * 7) * 7) + '%)';
    pen.fillRect(i * s, 0, s, h);
    for (let k = 0; k < 26; k += 1) {
      pen.fillStyle = k % 2 ? rgb(214, 222, 184, 0.07) : rgb(24, 40, 24, 0.09);
      pen.fillRect(i * s + scatter(i * 9 + k) * s, scatter(k * 3 + i) * h, 1 + scatter(k) * 2, 60 + 300 * scatter(k * 7 + i));
    }
    // The bead: a dark quirk either side of a lit round.
    for (const [x, wide, ink] of [[0, 2.5, rgb(14, 20, 12, 0.85)], [2.5, 3, rgb(206, 218, 180, 0.4)], [5.5, 3.5, rgb(96, 118, 86, 0.6)], [9, 2.5, rgb(14, 20, 12, 0.7)], [11.5, 3, rgb(190, 204, 166, 0.16)]]) {
      pen.fillStyle = ink;
      pen.fillRect(i * s + x, 0, wide, h);
    }
  }
  // Paint gone through to the wood, most along the beads.
  for (let k = 0; k < 190; k += 1) {
    const edge = k % 3, i = Math.floor(scatter(k * 2.3) * 8);
    const x = edge ? i * s + 3 + scatter(k) * 4 : scatter(k * 3.7) * w, y = h * (1 - scatter(k * 5.1) ** 1.8);
    pen.fillStyle = k % 4 ? rgb(148, 116, 72, 0.75) : rgb(222, 214, 180, 0.5);
    pen.beginPath();
    pen.ellipse(x, y, 1 + 2.4 * scatter(k * 7), 2 + 12 * scatter(k * 9) ** 2, 0, 0, TAU);
    pen.fill();
  }
  const foot = pen.createLinearGradient(0, h * 0.8, 0, h);
  foot.addColorStop(0, rgb(40, 26, 12, 0));
  foot.addColorStop(1, rgb(34, 22, 10, 0.62));
  pen.fillStyle = foot;
  pen.fillRect(0, h * 0.8, w, h * 0.2);
});

// Stone flags, worn hollow, no two of a size, laid in courses that wrap round the picture's edges.
const flagsPicture = () => canvasTex(1024, 1024, (pen, w, h) => {
  pen.fillStyle = '#2A2622';
  pen.fillRect(0, 0, w, h);
  const rows = [0, 0.2, 0.37, 0.61, 0.79, 1];
  rows.slice(0, -1).forEach((y0, r) => {
    const y1 = rows[r + 1];
    let x = -scatter(r * 5 + 2) * 0.3;
    const first = x;
    let k = 0;
    while (x < first + 1 - 0.02) {
      let wide = 0.19 + 0.2 * scatter(r * 13 + k * 3);
      if (first + 1 - (x + wide) < 0.17) wide = first + 1 - x;
      const seed = r * 31 + k * 7;
      const stone = [30 + scatter(seed) * 14, 7 + scatter(seed + 1) * 9, 41 + scatter(seed + 2) * 13];
      for (const dx of [0, 1]) {
        const a = [(x + dx) * w + 4, y0 * h + 4, wide * w - 8, (y1 - y0) * h - 8];
        pen.save();
        pen.beginPath();
        const j = (n) => (scatter(seed + n) - 0.5) * 7;
        pen.moveTo(a[0] + 9, a[1] + j(1));
        pen.quadraticCurveTo(a[0] + a[2] / 2, a[1] + j(2), a[0] + a[2] - 9, a[1] + j(3));
        pen.quadraticCurveTo(a[0] + a[2], a[1], a[0] + a[2] + j(4), a[1] + 9);
        pen.lineTo(a[0] + a[2] + j(5), a[1] + a[3] - 9);
        pen.quadraticCurveTo(a[0] + a[2], a[1] + a[3], a[0] + a[2] - 9, a[1] + a[3] + j(6));
        pen.lineTo(a[0] + 9, a[1] + a[3] + j(7));
        pen.quadraticCurveTo(a[0], a[1] + a[3], a[0] + j(8), a[1] + a[3] - 9);
        pen.lineTo(a[0] + j(9), a[1] + 9);
        pen.closePath();
        pen.fillStyle = 'hsl(' + stone[0] + ',' + stone[1] + '%,' + stone[2] + '%)';
        pen.fill();
        pen.clip();
        const worn = pen.createRadialGradient(a[0] + a[2] * 0.5, a[1] + a[3] * 0.5, 0, a[0] + a[2] * 0.5, a[1] + a[3] * 0.5, a[2] * 0.62);
        worn.addColorStop(0, rgb(226, 214, 190, 0.2));
        worn.addColorStop(0.7, rgb(160, 146, 124, 0.05));
        worn.addColorStop(1, rgb(20, 16, 12, 0.42));
        pen.fillStyle = worn;
        pen.fillRect(a[0] - 10, a[1] - 10, a[2] + 20, a[3] + 20);
        for (let n = 0; n < 60; n += 1) {
          const px = a[0] + scatter(seed + n * 3) * a[2], py = a[1] + scatter(seed + n * 5 + 1) * a[3];
          pen.fillStyle = n % 3 ? rgb(30, 25, 20, 0.2) : rgb(232, 222, 200, 0.16);
          pen.beginPath();
          pen.ellipse(px, py, 1 + 9 * scatter(seed + n * 7) ** 3, 1 + 4 * scatter(seed + n * 9) ** 2, scatter(n) * 3, 0, TAU);
          pen.fill();
        }
        pen.restore();
      }
      x += wide;
      k += 1;
    }
  });
});

// Plain old wood, its grain up the picture.
const woodPicture = () => canvasTex(512, 512, (pen, w, h) => {
  pen.fillStyle = '#D9BC94';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 330; k += 1) {
    const x = scatter(k * 2.7) * w, y = scatter(k * 4.3 + 2) * h, l = 90 + scatter(k * 6.1) * 320;
    pen.strokeStyle = k % 3 === 0 ? rgb(250, 218, 166, 0.2) : rgb(84, 44, 16, 0.06 + 0.2 * scatter(k * 9.7));
    pen.lineWidth = 0.7 + scatter(k * 3.1) * 2.6;
    for (const dy of [0, -h]) {
      pen.beginPath();
      pen.moveTo(x, y + dy);
      pen.bezierCurveTo(x + 7 * Math.sin(k), y + dy + l * 0.3, x - 7 * Math.sin(k * 1.7), y + dy + l * 0.7, x + 3 * Math.sin(k * 2.3), y + dy + l);
      pen.stroke();
    }
  }
});

// What the window looks out on: hills going away in the rain, a wall, a lane, one lit cottage, and
// something small and blue a long way up the lane.
const duskPicture = () => canvasTex(1024, 640, (pen, w, h) => {
  const air = pen.createLinearGradient(0, 0, 0, h * 0.62);
  for (const [at, ink] of [[0, '#16233E'], [0.45, '#34507A'], [0.8, '#7D94AE'], [1, '#B9B9AE']]) air.addColorStop(at, ink);
  pen.fillStyle = air;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k += 1) {
    const x = scatter(k * 3.1) * w, y = scatter(k * 5.7) ** 1.3 * h * 0.42, r = 50 + 130 * scatter(k * 7.9);
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, k % 3 ? rgb(18, 28, 50, 0.34) : rgb(150, 172, 196, 0.2));
    g.addColorStop(1, rgb(40, 60, 90, 0));
    pen.save();
    pen.translate(x, y);
    pen.scale(2, 0.55);
    pen.translate(-x, -y);
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
    pen.restore();
  }
  const hill = (y, rise, freq, seed, ink) => {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) pen.lineTo(x, h * (y - rise * (0.55 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 2) + 0.05 * Math.sin(x * freq * 11))));
    pen.lineTo(w, h);
    pen.fill();
  };
  hill(0.52, 0.12, 0.006, 1, '#6E839A');
  hill(0.58, 0.09, 0.008, 3.2, '#4C6276');
  hill(0.65, 0.07, 0.0065, 5.1, '#33475A');
  hill(0.74, 0.05, 0.005, 0.4, '#22332F');
  // The lane, wet and pale, up to the hill's shoulder.
  pen.fillStyle = '#7F8E98';
  pen.beginPath();
  pen.moveTo(360, h);
  pen.bezierCurveTo(470, 560, 640, 520, 560, 478);
  pen.bezierCurveTo(520, 452, 600, 432, 640, 424);
  pen.lineTo(648, 425);
  pen.bezierCurveTo(618, 440, 560, 454, 592, 474);
  pen.bezierCurveTo(720, 520, 640, 570, 600, h);
  pen.fill();
  // The cottage: its window and door lit, smoke lying over.
  pen.fillStyle = '#18222A';
  pen.fillRect(236, 408, 84, 40);
  pen.beginPath();
  pen.moveTo(226, 410);
  pen.lineTo(250, 380);
  pen.lineTo(308, 380);
  pen.lineTo(330, 410);
  pen.fill();
  pen.fillRect(292, 364, 12, 24);
  for (const [x, y, a, b] of [[248, 420, 12, 12], [292, 420, 12, 12], [270, 420, 11, 27]]) {
    const g = pen.createRadialGradient(x + a / 2, y + b / 2, 0, x + a / 2, y + b / 2, 46);
    g.addColorStop(0, rgb(255, 176, 72, 0.55));
    g.addColorStop(1, rgb(255, 150, 50, 0));
    pen.fillStyle = g;
    pen.fillRect(x - 46, y - 46, 104, 104);
    pen.fillStyle = '#FFD27A';
    pen.fillRect(x, y, a, b);
  }
  for (let k = 0; k < 16; k += 1) {
    pen.fillStyle = rgb(190, 204, 216, 0.09);
    disc(pen, 300 + k * 13, 356 - k * 4 + 5 * Math.sin(k), 7 + k * 1.8);
  }
  // Up the lane.
  const g = pen.createRadialGradient(645, 402, 0, 645, 402, 34);
  g.addColorStop(0, rgb(210, 230, 255, 0.75));
  g.addColorStop(1, rgb(150, 190, 255, 0));
  pen.fillStyle = g;
  pen.fillRect(611, 368, 68, 68);
  pen.fillStyle = '#123A8A';
  pen.fillRect(639, 405, 12, 21);
  pen.fillStyle = '#E8F2FF';
  pen.fillRect(641, 408, 3.4, 4);
  pen.fillRect(646, 408, 3.4, 4);
  disc(pen, 645, 403, 1.6);
  // A bare thorn, and the dry stone wall in front.
  pen.strokeStyle = '#121C1E';
  const twig = (x, y, a, l, t) => {
    if (t < 0.6) return;
    const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
    pen.lineWidth = t;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(nx, ny);
    pen.stroke();
    twig(nx, ny, a - 0.35 - 0.3 * scatter(nx), l * 0.78, t * 0.66);
    twig(nx, ny, a + 0.3 + 0.35 * scatter(ny), l * 0.74, t * 0.62);
  };
  twig(842, 560, -1.75, 62, 13);
  for (let row = 0; row < 5; row += 1) {
    let x = -scatter(row) * 40;
    while (x < w) {
      const s = 26 + scatter(x + row * 7) * 44;
      const y = 534 + row * 22 + 6 * Math.sin(x * 0.008);
      pen.fillStyle = 'hsl(208,' + (10 + 10 * scatter(x * 3)) + '%,' + (15 + 12 * scatter(x * 5 + row) + (row ? 0 : 9)) + '%)';
      pen.beginPath();
      pen.ellipse(x + s / 2, y + 11, s / 2 - 1.5, 10.5, 0, 0, TAU);
      pen.fill();
      x += s;
    }
  }
});

// The uppers, sixteen to one picture. Across a cell is round the foot, the toe at its middle and the
// heel at its edges; up it is along the front from the sole to the top.
const STYLES = ['riding', 'welly', 'red welly', 'cream', 'maroon', 'spat', 'space', 'brogue', 'cowboy', 'fur', 'button', 'army', 'poulaine', 'clog', 'velvet', 'moulded'];
const uppersPicture = () => canvasTex(1024, 1024, (pen, W, H) => {
  const N = 256;
  const base = ['#241A16', '#3E5A34', '#C02A1C', '#E8DCC0', '#7E2030', '#EFE8DA', '#C8CCD0', '#A4642E', '#8A3A1C', '#C4A884', '#5C1A2A', '#26221E', '#3E6A3C', '#E0B43C', '#4A2A6A', '#1C2024'];
  STYLES.forEach((style, k) => {
    pen.save();
    pen.beginPath();
    pen.rect((k % 4) * N, Math.floor(k / 4) * N, N, N);
    pen.clip();
    pen.translate((k % 4) * N, Math.floor(k / 4) * N);
    const Y = (v) => N * (1 - v);
    pen.fillStyle = base[k];
    pen.fillRect(0, 0, N, N);
    // Creases where the foot bends, and years of handling.
    for (let n = 0; n < 34; n += 1) {
      const x = scatter(n * 3 + k) * N, y = scatter(n * 5 + k * 2) * N, r = 12 + 34 * scatter(n * 7);
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, n % 2 ? rgb(255, 236, 200, 0.12) : rgb(20, 10, 4, 0.2));
      g.addColorStop(1, rgb(60, 40, 20, 0));
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const line = (points, ink, wide, dash) => {
      pen.strokeStyle = ink;
      pen.lineWidth = wide;
      pen.setLineDash(dash ?? []);
      pen.beginPath();
      points.forEach(([u, v], i) => (i ? pen.lineTo(u * N, Y(v)) : pen.moveTo(u * N, Y(v))));
      pen.stroke();
      pen.setLineDash([]);
    };
    const patch = (points, ink) => {
      pen.fillStyle = ink;
      pen.beginPath();
      points.forEach(([u, v], i) => (i ? pen.lineTo(u * N, Y(v)) : pen.moveTo(u * N, Y(v))));
      pen.fill();
    };
    for (let n = 0; n < 5; n += 1) line([[0.36, 0.25 + n * 0.025], [0.5, 0.235 + n * 0.026], [0.64, 0.25 + n * 0.025]], rgb(10, 5, 2, 0.25), 1.5);
    const toe = (ink, v = 0.2, wide = 0.17) => {
      pen.fillStyle = ink;
      pen.beginPath();
      pen.ellipse(0.5 * N, Y(0), wide * N, v * N, 0, 0, TAU);
      pen.fill();
      pen.strokeStyle = rgb(20, 10, 4, 0.55);
      pen.lineWidth = 2;
      pen.stroke();
    };
    const laces = (v0, v1, count, ink, eye) => {
      patch([[0.455, v0], [0.545, v0], [0.56, v1], [0.44, v1]], rgb(20, 12, 8, 0.45));
      for (let n = 0; n < count; n += 1) {
        const a = v0 + ((v1 - v0) * (n + 0.4)) / count, b = a + (v1 - v0) / count * 0.8;
        line([[0.435, a], [0.565, b]], rgb(16, 8, 4, 0.5), 7);
        line([[0.565, a], [0.435, b]], ink, 5);
        line([[0.435, a], [0.565, b]], ink, 5);
        pen.fillStyle = eye;
        for (const u of [0.42, 0.58]) disc(pen, u * N, Y(a), 3.2);
      }
    };
    if (style === 'riding') {
      patch([[0, 0.85], [1, 0.85], [1, 1], [0, 1]], '#9A5E30');
      line([[0, 0.85], [1, 0.85]], '#120A06', 4);
      line([[0, 0.965], [1, 0.965]], rgb(240, 200, 140, 0.6), 2, [5, 4]);
    } else if (style.includes('welly')) {
      line([[0, 0.955], [1, 0.955]], rgb(10, 14, 6, 0.6), 9);
      line([[0, 0.12], [1, 0.12]], rgb(10, 14, 6, 0.45), 3);
      line([[0.25, 0.9], [0.25, 0.55]], rgb(12, 16, 8, 0.5), 3);
      patch([[0.2, 0.82], [0.3, 0.82], [0.3, 0.87], [0.2, 0.87]], style === 'welly' ? '#B8B4A4' : '#F2D8B0');
      for (let n = 0; n < 60; n += 1) { pen.fillStyle = rgb(96, 70, 44, 0.75); disc(pen, scatter(n * 3) * N, Y(0.3 * scatter(n * 5) ** 2), 1 + 6 * scatter(n) ** 2); }
    } else if (style === 'cream' || style === 'maroon') {
      for (let n = 0; n < N; n += 3) { pen.fillStyle = rgb(60, 30, 20, 0.07); pen.fillRect(0, n, N, 1); pen.fillRect(n, 0, 1, N); }
      line([[0.33, 0.95], [0.36, 0.4], [0.42, 0.24]], rgb(255, 250, 236, 0.65), 1.6, [4, 3]);
      line([[0.67, 0.95], [0.64, 0.4], [0.58, 0.24]], rgb(255, 250, 236, 0.65), 1.6, [4, 3]);
      line([[0, 0.98], [0, 0]], '#F6F0E0', 14);
      line([[1, 0.98], [1, 0]], '#F6F0E0', 14);
      laces(0.3, 0.94, 7, '#FFFAEC', '#C8C4B8');
      toe('#F6F0E0', 0.23, 0.16);
      line([[0.4, 0.035], [0.6, 0.035]], '#A02A24', 3);
    } else if (style === 'spat') {
      toe('#100C0C', 0.42, 0.34);
      patch([[0, 0], [0.18, 0], [0.12, 0.14], [0, 0.14]], '#100C0C');
      patch([[1, 0], [0.82, 0], [0.88, 0.14], [1, 0.14]], '#100C0C');
      for (let n = 0; n < 6; n += 1) { pen.fillStyle = '#181414'; disc(pen, 0.74 * N, Y(0.42 + n * 0.095), 5); pen.fillStyle = '#FFFFFF'; disc(pen, 0.735 * N, Y(0.43 + n * 0.095), 1.5); }
      line([[0.7, 0.36], [0.7, 1]], rgb(60, 50, 40, 0.5), 2);
    } else if (style === 'space') {
      for (let n = 0; n < 9; n += 1) {
        const g = pen.createLinearGradient(0, Y(n / 9), 0, Y((n + 1) / 9));
        g.addColorStop(0, rgb(40, 46, 56, 0.6));
        g.addColorStop(0.5, rgb(255, 255, 255, 0.35));
        g.addColorStop(1, rgb(40, 46, 56, 0.6));
        pen.fillStyle = g;
        pen.fillRect(0, Y((n + 1) / 9), N, N / 9);
      }
      patch([[0, 0.56], [1, 0.56], [1, 0.66], [0, 0.66]], '#D8602A');
      patch([[0.46, 0.53], [0.54, 0.53], [0.54, 0.69], [0.46, 0.69]], '#E8E8E4');
    } else if (style === 'brogue') {
      laces(0.46, 0.95, 4, '#5A3012', '#4A2810');
      toe(rgb(120, 66, 26, 0.5), 0.3, 0.2);
      for (let n = 0; n < 40; n += 1) { const a = Math.PI * (n / 39); pen.fillStyle = rgb(48, 20, 6, 0.85); disc(pen, (0.5 + 0.2 * Math.cos(a)) * N, Y(0.3 * Math.sin(a) + 0.015), n % 2 ? 2.6 : 1.5); }
      for (let n = 0; n < 7; n += 1) { pen.fillStyle = rgb(48, 20, 6, 0.8); disc(pen, 0.5 * N + 11 * Math.cos(n * 0.9), Y(0.13) + 11 * Math.sin(n * 0.9), 2); }
    } else if (style === 'cowboy') {
      for (const u of [0.25, 0.5, 0.75]) for (let n = 0; n < 4; n += 1) line([[u, 0.95 - n * 0.05], [u - 0.09 + n * 0.012, 0.74 - n * 0.03], [u, 0.52 + n * 0.03], [u + 0.09 - n * 0.012, 0.74 - n * 0.03], [u, 0.95 - n * 0.05]], n % 2 ? '#F0D8A0' : '#2E7A72', 2);
      toe(rgb(70, 24, 8, 0.6), 0.15, 0.12);
    } else if (style === 'fur') {
      for (let n = 0; n < 900; n += 1) { const x = scatter(n * 3) * N, y = scatter(n * 5) * N; line([[x / N, 1 - y / N], [(x + 5 * scatter(n) - 2) / N, 1 - (y + 13) / N]], n % 2 ? rgb(250, 236, 206, 0.4) : rgb(90, 62, 36, 0.35), 1.4); }
      patch([[0, 0.7], [1, 0.7], [1, 0.8], [0, 0.8]], '#8E2A20');
      for (let n = 0; n < 16; n += 1) patch([[n / 16, 0.71], [(n + 0.5) / 16, 0.79], [(n + 1) / 16, 0.71]], n % 2 ? '#F0E0B8' : '#2A5A6A');
    } else if (style === 'button') {
      line([[0.64, 0.24], [0.66, 0.5], [0.63, 0.75], [0.66, 1]], rgb(20, 4, 8, 0.8), 3);
      for (let n = 0; n < 9; n += 1) { pen.fillStyle = '#120608'; disc(pen, 0.69 * N, Y(0.28 + n * 0.08), 5); pen.fillStyle = rgb(255, 230, 220, 0.8); disc(pen, 0.683 * N, Y(0.288 + n * 0.08), 1.4); }
      toe('#1C0A10', 0.24, 0.2);
    } else if (style === 'army') {
      laces(0.28, 0.98, 10, '#4A4238', '#A8A08C');
      toe(rgb(60, 54, 48, 0.55), 0.21, 0.17);
      for (let n = 0; n < 90; n += 1) { pen.fillStyle = rgb(122, 94, 62, 0.7); disc(pen, scatter(n * 3) * N, Y(0.36 * scatter(n * 5) ** 2), 1 + 6 * scatter(n) ** 2); }
    } else if (style === 'poulaine') {
      for (let n = 0; n < 9; n += 1) line([[0.5, 0.1 + n * 0.08], [0.5 - 0.1, 0.16 + n * 0.08], [0.5, 0.2 + n * 0.08], [0.6, 0.16 + n * 0.08], [0.5, 0.1 + n * 0.08]], '#D8B04A', 2);
      line([[0, 0.94], [1, 0.94]], '#D8B04A', 6);
    } else if (style === 'clog') {
      for (const u of [0.36, 0.64, 0.5]) for (let n = 0; n < 6; n += 1) { pen.fillStyle = n % 2 ? '#C02A1C' : '#E8482C'; disc(pen, u * N + 9 * Math.cos(n), Y(u === 0.5 ? 0.36 : 0.6) + 9 * Math.sin(n), 6); }
      line([[0.2, 0.5], [0.36, 0.42], [0.5, 0.2], [0.64, 0.42], [0.8, 0.5]], '#2A6A34', 4);
      line([[0, 0.9], [1, 0.9]], '#A02A1C', 6);
    } else if (style === 'velvet') {
      patch([[0.43, 0.42], [0.57, 0.42], [0.57, 0.6], [0.43, 0.6]], '#E0C060');
      patch([[0.455, 0.45], [0.545, 0.45], [0.545, 0.57], [0.455, 0.57]], '#4A2A6A');
    } else {
      for (let n = 0; n < 6; n += 1) line([[0, 0.2 + n * 0.13], [0.35, 0.16 + n * 0.13], [0.5, 0.22 + n * 0.13], [0.65, 0.16 + n * 0.13], [1, 0.2 + n * 0.13]], n % 2 ? '#38D8E8' : '#4A525C', n % 2 ? 3 : 5);
    }
    pen.restore();
  });
});

// The coats, four to a picture, their folds shaded by the same wave that shapes them (FOLD).
const FOLD = [{ n: 7, by: 0.4, deep: 0.1 }, { n: 5, by: 1.7, deep: 0.075 }, { n: 8, by: 2.6, deep: 0.12 }, { n: 6, by: 0.9, deep: 0.1 }];
const wave = (k, a, t) => FOLD[k].deep * Math.min(1, t * 1.5) ** 1.3 * Math.cos(FOLD[k].n * a + FOLD[k].by + t * 1.6 + 0.5 * Math.sin(a * 2 + k));
const coatsPicture = () => canvasTex(1024, 1024, (pen, W, H) => {
  const N = 512;
  ['#B98A4E', '#E0AC1E', '#8A5C34', '#EADFC4'].forEach((ink, k) => {
    pen.save();
    pen.beginPath();
    pen.rect((k % 2) * N, Math.floor(k / 2) * N, N, N);
    pen.clip();
    pen.translate((k % 2) * N, Math.floor(k / 2) * N);
    pen.fillStyle = ink;
    pen.fillRect(0, 0, N, N);
    for (let x = 0; x < N; x += 6) for (let y = 0; y < N; y += 32) {
      const f = wave(k, Math.PI + (x / N) * TAU, y / N) / 0.12;
      pen.fillStyle = f > 0 ? rgb(255, 240, 210, 0.2 * f) : rgb(24, 10, 2, -0.5 * f);
      pen.fillRect(x, y, 6, 32);
    }
    if (k !== 1) for (let n = 0; n < N; n += 4) { pen.fillStyle = rgb(30, 16, 6, 0.05); pen.fillRect(0, n, N, 1.4); pen.fillRect(n, 0, 1.4, N); }
    const seam = (points, wide = 2, color = rgb(24, 12, 4, 0.7)) => {
      pen.strokeStyle = color;
      pen.lineWidth = wide;
      pen.beginPath();
      points.forEach(([x, y], i) => (i ? pen.lineTo(x * N, y * N) : pen.moveTo(x * N, y * N)));
      pen.stroke();
    };
    const pocket = (x, y, w, h) => {
      pen.fillStyle = rgb(20, 10, 2, 0.28);
      pen.fillRect(x * N - 3, y * N + 4, w * N + 8, h * N + 3);
      pen.fillStyle = ink;
      pen.fillRect(x * N, y * N, w * N, h * N);
      seam([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], 2);
      seam([[x, y + 0.04], [x + w, y + 0.04]], 2);
    };
    if (k === 0) {                                     // a duffel: toggles, patch pockets
      seam([[0.52, 0.05], [0.53, 1]], 5);
      seam([[0.545, 0.05], [0.555, 1]], 1.5, rgb(255, 230, 180, 0.4));
      pocket(0.36, 0.6, 0.11, 0.16);
      pocket(0.6, 0.6, 0.11, 0.16);
      for (const y of [0.18, 0.32, 0.46]) {
        seam([[0.46, y], [0.6, y]], 6, '#4A2A14');
        seam([[0.455, y - 0.012], [0.455, y + 0.012]], 9, '#4A2A14');
        seam([[0.51, y], [0.55, y]], 13, '#E8CC98');
      }
    } else if (k === 1) {                              // an oilskin: storm flap, clips, corduroy collar
      pen.fillStyle = '#5A3818';
      pen.fillRect(0, 0, N, 0.07 * N);
      seam([[0.47, 0.07], [0.47, 1]], 4, rgb(110, 70, 0, 0.8));
      seam([[0.56, 0.07], [0.56, 1]], 3, rgb(110, 70, 0, 0.6));
      for (const y of [0.16, 0.31, 0.46, 0.61]) { pen.fillStyle = '#E8E4D8'; pen.fillRect(0.485 * N, y * N, 26, 13); pen.fillStyle = '#5A5A58'; pen.fillRect(0.5 * N, y * N + 4, 11, 5); }
      pocket(0.33, 0.58, 0.11, 0.05);
      pocket(0.61, 0.58, 0.11, 0.05);
      for (let n = 0; n < 60; n += 1) { const x = scatter(n * 3) * N, y = scatter(n * 7) * N; pen.fillStyle = rgb(255, 246, 196, 0.6); pen.fillRect(x, y, 1.6, 5 + 12 * scatter(n)); }
    } else {                                           // a long brown coat; a cream one piped in red
      const edge = k === 2 ? rgb(30, 14, 4, 0.8) : '#A82A20';
      pen.fillStyle = k === 2 ? '#5E3A1E' : '#F2EAD4';
      pen.beginPath();
      pen.moveTo(0.42 * N, 0);
      pen.lineTo(0.37 * N, 0.13 * N);
      pen.lineTo(0.41 * N, 0.15 * N);
      pen.lineTo(0.505 * N, 0.4 * N);
      pen.lineTo(0.6 * N, 0.15 * N);
      pen.lineTo(0.64 * N, 0.13 * N);
      pen.lineTo(0.58 * N, 0);
      pen.fill();
      seam([[0.42, 0], [0.37, 0.13], [0.41, 0.15], [0.505, 0.4], [0.52, 1]], 4, edge);
      seam([[0.58, 0], [0.64, 0.13], [0.6, 0.15], [0.505, 0.4]], 4, edge);
      pen.fillStyle = k === 2 ? '#3A5A80' : '#F8F4E8';
      pen.beginPath();
      pen.moveTo(0.45 * N, 0);
      pen.lineTo(0.505 * N, 0.33 * N);
      pen.lineTo(0.56 * N, 0);
      pen.fill();
      for (const y of [0.44, 0.52, 0.6]) { pen.fillStyle = rgb(20, 8, 2, 0.5); disc(pen, 0.545 * N + 2, y * N + 2, 7); pen.fillStyle = k === 2 ? '#2A1608' : '#C8A050'; disc(pen, 0.545 * N, y * N, 6.5); }
      seam([[0.33, 0.56], [0.43, 0.54]], 4, edge);
      seam([[0.61, 0.54], [0.71, 0.56]], 4, edge);
    }
    pen.restore();
  });
});

const SCARF = ['#6E2A4A', '#C8A05A', '#8E4A20', '#6A6A66', '#A82E1E', '#5E5A2E', '#D8B878', '#4A2432', '#B0682A'];
const scarfPicture = () => canvasTex(128, 1024, (pen, w, h) => {
  let y = 0, k = 0;
  while (y < h) {
    const wide = 14 + 58 * scatter(k * 3.7);
    pen.fillStyle = SCARF[(k * 4 + Math.floor(scatter(k) * 2)) % SCARF.length];
    pen.fillRect(0, y, w, wide + 1);
    y += wide;
    k += 1;
  }
  for (let r = 0; r < h; r += 4) for (let x = 0; x < w; x += 4) {
    pen.fillStyle = (r / 4 + x / 4) % 2 < 1 ? rgb(20, 8, 4, 0.13) : rgb(255, 240, 210, 0.06);
    pen.fillRect(x, r, 2.5, 2.5);
  }
});

// Tin-glazed tiles, five each way: flowers, birds and ships, and a few that no potter saw at home.
const delftPicture = () => canvasTex(640, 640, (pen, w) => {
  const s = w / 5;
  for (let k = 0; k < 25; k += 1) {
    const x = (k % 5) * s, y = Math.floor(k / 5) * s, cx = x + s / 2, cy = y + s / 2;
    pen.fillStyle = 'hsl(' + (42 + 12 * scatter(k)) + ',' + (18 + 10 * scatter(k * 3)) + '%,' + (80 + 7 * scatter(k * 5)) + '%)';
    pen.fillRect(x, y, s, s);
    pen.strokeStyle = pen.fillStyle = 'hsl(' + (216 + 10 * scatter(k * 7)) + ',62%,' + (30 + 12 * scatter(k * 9)) + '%)';
    pen.lineWidth = 3;
    for (const [dx, dy] of [[0, 0], [s, 0], [0, s], [s, s]]) { ring(pen, x + dx, y + dy, 17); ring(pen, x + dx, y + dy, 9); }
    const go = (points, shut) => { pen.beginPath(); points.forEach(([a, b], i) => (i ? pen.lineTo(cx + a, cy + b) : pen.moveTo(cx + a, cy + b))); if (shut) pen.fill(); pen.stroke(); };
    const kind = [0, 1, 2, 0, 3, 1, 4, 0, 2, 1, 2, 0, 5, 1, 0, 3, 1, 0, 2, 4, 0, 2, 1, 3, 0][k];
    if (kind === 0) {
      go([[0, 34], [2, 6]]);
      for (let n = 0; n < 6; n += 1) disc(pen, cx + 13 * Math.cos(n * 1.047 + k), cy - 12 + 13 * Math.sin(n * 1.047 + k), 6.5);
      go([[1, 24], [18, 12], [14, 22]], true);
      go([[1, 28], [-18, 18], [-13, 27]], true);
    } else if (kind === 1) {
      go([[-26, 4], [-8, -8], [14, -6], [30, -18], [18, 8], [-6, 14]], true);
      go([[0, 14], [-2, 30]]);
      go([[-20, 32], [22, 32]]);
    } else if (kind === 2) {
      go([[-28, 12], [28, 12], [18, 26], [-18, 26]], true);
      go([[0, 12], [0, -32]]);
      go([[4, -28], [22, 4], [4, 6]], true);
      go([[-4, -22], [-18, 4], [-4, 6]], true);
      go([[-36, 32], [-18, 29], [0, 32], [18, 29], [36, 32]]);
    } else if (kind === 3) {
      ring(pen, cx, cy, 28);
      for (let n = 0; n < 5; n += 1) ring(pen, cx + 15 * Math.cos(n * 1.257), cy + 15 * Math.sin(n * 1.257), 5 + n);
    } else if (kind === 4) {
      pen.fillRect(cx - 14, cy - 22, 28, 50);
      pen.fillRect(cx - 3, cy - 30, 6, 7);
      pen.fillStyle = '#E8E4D0';
      for (const a of [-10, 2]) for (const b of [-15, -1, 12]) pen.fillRect(cx + a, cy + b, 8, 10);
    } else {
      go([[-22, 30], [-12, -8], [12, -8], [22, 30]], true);
      pen.beginPath();
      pen.arc(cx, cy - 10, 12, Math.PI, 0);
      pen.fill();
      go([[8, -14], [30, -20]]);
      pen.fillStyle = '#E8E4D0';
      for (let r = 0; r < 3; r += 1) for (let n = -1; n < 2; n += 1) disc(pen, cx + n * (9 + r * 2), cy + 3 + r * 10, 2.8);
    }
    pen.strokeStyle = rgb(60, 48, 36, 0.8);
    pen.lineWidth = 3;
    pen.strokeRect(x, y, s, s);
  }
});

// Knitted stripes for the socks.
const sockPicture = () => canvasTex(256, 256, (pen, w, h) => {
  const kinds = [['#C8BCA0', '#8E2A20'], ['#2A3E5E', '#C8A05A'], ['#7A2A3A', '#E0D4B8'], ['#4A5A34', '#D87A2A']];
  kinds.forEach(([a, b], k) => {
    pen.fillStyle = a;
    pen.fillRect(k * 64, 0, 64, h);
    pen.fillStyle = b;
    for (let y = k * 5; y < h; y += 26 + k * 9) pen.fillRect(k * 64, y, 64, 9 + k * 2);
    pen.fillStyle = rgb(20, 10, 4, 0.16);
    for (let x = 0; x < 64; x += 5) pen.fillRect(k * 64 + x, 0, 2, h);
  });
});

///////////////
// Shapes
///////////////

// A foot's first few rings up from the sole, then a shaft: [height, front, back, half width, middle].
const foot = (long = 1, wide = 1, toe = 1) => [
  [0, 0.205 * long, -0.075, 0.046 * wide, 0.085], [0.03, 0.211 * long, -0.079, 0.05 * wide, 0.085], [0.055 * toe, 0.183 * long, -0.076, 0.047 * wide, 0.065],
  [0.08 * toe, 0.13, -0.071, 0.043 * wide, 0.035], [0.108, 0.086, -0.066, 0.041 * wide, 0.01],
];
const low = (long, wide, toe = 1) => [...foot(long, wide, toe).slice(0, 4), [0.094, 0.075, -0.074, 0.04 * wide, 0]];
const SHOES = {
  riding: { rows: [...foot(), [0.16, 0.058, -0.06, 0.042, 0], [0.29, 0.062, -0.07, 0.056, 0], [0.43, 0.058, -0.066, 0.057, 0]], heel: 0.024 },
  welly: { rows: [...foot(1.02, 1.12), [0.16, 0.07, -0.068, 0.053, 0], [0.35, 0.072, -0.074, 0.063, 0]], heel: 0.016 },
  'red welly': { rows: [...foot(1.02, 1.2, 1.15), [0.16, 0.074, -0.07, 0.056, 0], [0.32, 0.075, -0.077, 0.066, 0]], heel: 0.014, size: 0.62 },
  cream: { rows: [...foot(1, 0.96), [0.168, 0.06, -0.062, 0.042, 0]], heel: 0, rubber: true },
  maroon: { rows: [...foot(1, 0.96), [0.168, 0.06, -0.062, 0.042, 0]], heel: 0, rubber: true },
  spat: { rows: [...foot(1.04, 0.92), [0.19, 0.055, -0.06, 0.043, 0]], heel: 0.02 },
  space: { rows: [...foot(1.05, 1.42, 1.3), [0.17, 0.088, -0.086, 0.068, 0], [0.33, 0.086, -0.086, 0.075, 0]], heel: 0, thick: 0.045 },
  brogue: { rows: low(1.03, 1), heel: 0.02 },
  cowboy: { rows: [...foot(1.08, 0.94), [0.16, 0.06, -0.062, 0.045, 0], [0.33, 0.066, -0.072, 0.063, 0]], heel: 0.042, point: 0.4 },
  fur: { rows: [...foot(0.98, 1.35, 1.25), [0.16, 0.08, -0.078, 0.066, 0], [0.27, 0.084, -0.082, 0.073, 0]], heel: 0 },
  button: { rows: [...foot(0.96, 0.84), [0.15, 0.052, -0.055, 0.034, 0], [0.23, 0.054, -0.06, 0.043, 0]], heel: 0.05, point: 0.3 },
  army: { rows: [...foot(1.03, 1.08, 1.1), [0.16, 0.063, -0.062, 0.046, 0], [0.235, 0.061, -0.063, 0.049, 0]], heel: 0.022 },
  poulaine: { rows: [...foot(1.62, 0.92, 0.9).slice(0, 4), [0.13, 0.056, -0.066, 0.043, 0]], heel: 0, point: 0.75, curl: 0.05 },
  clog: { rows: low(1.12, 1.18, 1.2), heel: 0.016, point: 0.45, curl: 0.03, wood: true },
  velvet: { rows: low(0.98, 0.98, 0.9), heel: 0.006 },
  moulded: { rows: [...foot(1.02, 1.08, 1.15), [0.15, 0.067, -0.068, 0.05, 0], [0.22, 0.066, -0.066, 0.055, 0]], heel: 0, thick: 0.028 },
};
// One shoe, heel toward -z: its upper (uv in its own cell of the picture), its dark inside, its sole.
function shoe(style, sag = 0) {
  const { rows, heel, point = 0, curl = 0, thick = 0.01, size = 1 } = SHOES[style];
  const cell = STYLES.indexOf(style);
  const n = 10;
  const top = rows[rows.length - 1];
  const spot = ([y, front, back, w, mid], j, k = 1) => {
    const a = Math.PI + (j / n) * TAU;
    const s = Math.sin(a), c = Math.cos(a);
    const sx = Math.sign(s) * Math.abs(s) ** 0.82, cz = Math.sign(c) * Math.abs(c) ** 0.82;
    const z = mid + (c > 0 ? (front - mid) * cz : (mid - back) * cz) * k;
    const x = w * sx * k * (c > 0 ? 1 - point * c * c * Math.max(0, 1 - y / 0.12) : 1);
    const lift = Math.min(1, Math.max(0, (0.1 - z) / 0.12));
    const tip = Math.max(0, (z - 0.13) / 0.16);
    return [(x + sag * (y / top[0]) ** 2) * size, (y + thick + heel * lift * lift * (3 - 2 * lift) + curl * tip * tip) * size, z * size];
  };
  const loft = (rings, uvs) => {
    const position = [], uv = [], index = [];
    rings.forEach((ringAt, i) => {
      for (let j = 0; j <= n; j += 1) {
        position.push(...ringAt(j));
        uv.push(...uvs(j / n, i));
      }
    });
    for (let i = 0; i < rings.length - 1; i += 1) for (let j = 0; j < n; j += 1) {
      const a = i * (n + 1) + j, c = a + n + 1;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const along = [0];
  for (let i = 1; i < rows.length; i += 1) along.push(along[i - 1] + Math.hypot(rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1]));
  const whole = along[along.length - 1];
  const upper = loft(rows.map((r) => (j) => spot(r, j)), (u, i) => [((cell % 4) + 0.015 + 0.97 * u) / 4, 1 - (Math.floor(cell / 4) + 1 - 0.01 - (0.98 * along[i]) / whole) / 4]);
  const down = [top[0] - Math.min(0.09, top[0] * 0.5), top[1], top[2], top[3], top[4]];
  const inside = loft([(j) => spot([top[0] + 0.001, ...top.slice(1)], j, 0.97), (j) => spot(down, j, 0.12)], (u, i) => [u, i]);
  const welt = rows[1];
  const under = (y, k) => (j) => { const p = spot([0, welt[1], welt[2], welt[3], welt[4]], j, k); return [p[0], y === 0 ? Math.max(0, p[1] - (thick + (heel && p[2] < 0.045 * size ? heel : 0.003)) * size) : p[1] + 0.004, p[2]]; };
  const sole = loft([under(0, 0.98), under(1, 1.025)], (u, i) => [u * 0.6, i * 0.05]);
  return { upper, inside, sole };
}

// A coat hung by its neck against a wall that faces +z, its hook at the origin.
function coat(k, { long, shoulder, hem, deep }) {
  const n = 20, rows = [0, 0.05, 0.11, 0.3, 0.55, 0.8, 1];
  const wide = (t) => (t < 0.11 ? 0.055 + (shoulder - 0.055) * Math.sin((t / 0.11) * Math.PI * 0.5) : shoulder * 0.93 + (hem - shoulder * 0.93) * ((t - 0.11) / 0.89) ** 1.4);
  const thick = (t) => (t < 0.11 ? 0.035 + 0.05 * (t / 0.11) : 0.085 + (deep - 0.085) * ((t - 0.11) / 0.89));
  const cell = (u, v) => [((k % 2) + 0.01 + 0.98 * u) / 2, 1 - (Math.floor(k / 2) + 0.01 + 0.98 * v) / 2];
  const build = (count, sides, at, uvAt) => {
    const position = [], uv = [], index = [];
    for (let i = 0; i < count; i += 1) for (let j = 0; j <= sides; j += 1) {
      position.push(...at(i, j / sides));
      uv.push(...uvAt(i, j / sides));
    }
    for (let i = 0; i < count - 1; i += 1) for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j, c = a + sides + 1;
      index.push(a, c, a + 1, a + 1, c, c + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const body = build(rows.length, n, (i, u) => {
    const t = rows[i], a = Math.PI + u * TAU, f = 1 + 1.6 * wave(k, a, t);
    const c = Math.cos(a);
    return [wide(t) * Math.sin(a) * f, -t * long + 0.012 * Math.cos(a * 3 + k) * t, 0.02 + thick(t) * (c < 0 ? 0.35 * c + 0.35 : 0.35 + c * f)];
  }, (i, u) => cell(u, rows[i]));
  const sleeves = [-1, 1].map((s) => build(5, 7, (i, u) => {
    const t = i / 4, a = Math.PI + u * TAU;
    const r = (0.066 - 0.012 * t) * (1 + 0.13 * Math.cos(a * 2 + t * 9 + s + k));
    return [s * (shoulder * 0.9 + 0.05 * Math.sin(t * 2.2)) + r * Math.sin(a), -0.075 * long - 0.02 - t * 0.6, 0.085 + 0.045 * t + 0.03 * Math.sin(t * 3 + s) + r * Math.cos(a)];
  }, (i, u) => cell(0.02 + 0.2 * u, 0.12 + 0.75 * (i / 4))));
  return [body, ...sleeves];
}

///////////////
// The window and the wet floor
///////////////

const f = (n) => Number(n).toFixed(4);
const NOISE = `
float grain(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(grain(i), grain(i + vec2(1, 0)), u.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), u.x), u.y);
}
`;
// Rain on old glass: beads that hold a small upside-down view, some that gather and run, and mist
// low in the panes that somebody has drawn in with a finger.
const rainy = (map, own) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(WINDOW.w, WINDOW.y1 - WINDOW.y0), new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, ...own },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float time; uniform float flash; varying vec3 vAt; varying vec3 vEye;
${NOISE}
// A bead at p's cell of a grid: which way its face leans, and how much of it is there.
vec3 bead(vec2 p, float size, float seed) {
  vec2 cell = floor(p / size), at = fract(p / size) - 0.5;
  float r = 0.1 + 0.3 * grain(cell + seed) * step(0.45, grain(cell + seed + 9.0));
  at -= (vec2(grain(cell + seed + 2.0), grain(cell + seed + 5.0)) - 0.5) * 0.45;
  at.x *= 1.15;
  float d = length(at) / r;
  return vec3(at / r, 1.0 - smoothstep(0.82, 1.0, d));
}
void main() {
  vec2 p = vAt.xy;
  vec3 drop = bead(p, 0.017, 1.0);
  vec3 big = bead(p + 3.0, 0.043, 4.0);
  if (big.z > 0.0) drop = big;
  // Drops that run: down a crooked line each, a clear track behind them.
  float lane = floor(p.x / 0.05), pace = 0.05 + 0.13 * grain(vec2(lane, 2.0));
  float fall = fract(grain(vec2(lane, 7.0)) + time * pace * 0.45);
  float y = 0.72 - fall * 1.45;
  float x = (lane + 0.5) * 0.05 + 0.011 * sin(p.y * 31.0 + lane * 3.0) + 0.006 * sin(p.y * 77.0);
  float on = step(0.52, grain(vec2(lane, 11.0)));
  vec2 to = vec2((p.x - x) / 0.0072, (p.y - y) / 0.012);
  float head = on * (1.0 - smoothstep(0.8, 1.0, length(to)));
  float track = on * step(y, p.y) * (1.0 - smoothstep(0.55, 1.0, abs(p.x - x) / 0.005)) * exp(-(p.y - y) * 2.2);
  if (head > 0.0) drop = vec3(to, head);
  drop.z *= 1.0 - 0.9 * track * (1.0 - head);
  vec3 way = normalize(vAt - vEye);
  vec2 bend = way.xy / max(-way.z, 0.2) - drop.xy * drop.z * 1.15 + track * vec2((p.x - x) * 60.0, 0.0);
  vec2 hit = p + bend * 9.0;
  vec2 uv = clamp(vec2(hit.x / 26.0 + 0.5, (hit.y + 1.2) / 16.25 + 0.5), 0.004, 0.996);
  vec3 seen = texture2D(map, uv).rgb * (0.85 + flash * vec3(1.7, 2.0, 2.6));
  // The rain itself, falling aslant.
  for (float k = 1.0; k < 3.0; k++) {
    vec2 r = vec2((hit.x + hit.y * 0.12) * 5.0 * k, hit.y * 0.55 * k + time * (9.0 - k));
    float s = grain(vec2(floor(r.x), k)); 
    float streak = step(0.72, grain(vec2(floor(r.x), floor(r.y + s * 7.0)))) * smoothstep(0.5, 0.0, abs(fract(r.x) - 0.5)) * fract(r.y + s * 7.0);
    seen += vec3(0.05, 0.065, 0.085) * streak * (1.0 + 5.0 * flash);
  }
  float rim = drop.z * smoothstep(0.45, 1.0, length(drop.xy));
  seen = mix(seen, seen * (1.35 - 0.85 * rim) + drop.z * vec3(0.5, 0.42, 0.3) * smoothstep(0.3, 0.0, length(drop.xy - vec2(-0.32, 0.38))), drop.z);
  // Mist from the warm room, and what is drawn in it.
  float mist = smoothstep(0.12, -0.55, p.y + 0.16 * noise(p * 5.0) - 0.5 * abs(p.x) * abs(p.x)) * 0.72;
  vec2 m = p - vec2(0.335, -0.27);
  float drawn = min(abs(length(m) - 0.115), min(abs(length(m - vec2(0.035, 0.03)) - 0.045), abs(length(m + vec2(0.05, 0.03)) - 0.03)));
  drawn = min(drawn, abs(length(m - vec2(-0.03, 0.058)) - 0.02));
  mist *= smoothstep(0.004, 0.0085, drawn) * (1.0 - 0.85 * track);
  seen = mix(seen, vec3(0.15, 0.19, 0.235) + 0.1 * seen, mist);
  gl_FragColor = vec4(seen, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  mesh.name = 'window';
  return mesh;
};

export function build(ctx) {
  const { room, c, half, deep, tall, plain } = ctx;
  const long = deep - FRONT;
  const B = -deep + 0.1;                              // the back wall's boards, proud of the window by the depth of its sill
  const light = lighting(ctx, {
    lamps: [
      { at: LANTERN, color: '#FFC480', power: 2.6, reach: 1.45 },
      { at: [WINDOW.x, 1.7, B + 0.16], color: '#5E86C8', power: 1.1, reach: 0.95 },
      { at: [STOVE[0] + 0.12, 0.55, STOVE[1] + 0.42], color: '#FF6A1E', power: 2.4, reach: 0.6 },
      { at: [0.75, 2.5, -0.95], color: '#FFB868', power: 0.75, reach: 1.2 },
    ],
    sky: '#2A2622', bounce: '#24170E',
  });
  const own = { time: { value: 0 }, flash: { value: 0 } };
  const paint = (color, how = {}) => std(color, { flat: false, rough: 0.6, ...how });
  const woodMap = tiling(woodPicture(), 0.8);
  const wood = (color, rough = 0.5) => {
    const m = paint(color, { rough });
    m.map = woodMap;
    m.bumpMap = woodMap;
    m.bumpScale = 0.6;
    return light(m);
  };
  const boardMap = tiling(boardsPicture(), BOARD * 8, RAIL);
  const boardsOn = paint('#FFFFFF', { rough: 0.5 });
  boardsOn.map = boardMap;
  boardsOn.bumpMap = boardMap;
  boardsOn.bumpScale = 1.6;
  const green = light(boardsOn);
  const trim = wood('#728C74', 0.45);                 // the same green on plain wood
  const pine = wood('#A89670', 0.5);
  const dark = wood('#745A3C', 0.45);
  const shade = wood('#4A3624', 0.8);
  const brass = light(metal(paint('#E8BC5C', { rough: 0.27, metal: 0.55, emissive: '#2E1C06' }), { bare: '#FFE8A8', grime: 0.3 }));
  const iron = light(metal(paint('#4A4644', { rough: 0.4, metal: 0.35, emissive: '#100C0A' }), { bare: '#8A8680', grime: 0.5 }));
  const tin = light(paint('#A8A8A0', { rough: 0.3, metal: 0.7 }));
  const red = light(paint('#A02418', { rough: 0.35 }));
  const black = light(paint('#262222', { rough: 0.5, emissive: '#0A0808' }));
  const cream = light(paint('#EADFC4', { rough: 0.7 }));
  const hide = light(paint('#7A4424', { rough: 0.45 }));
  const plasterMap = canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = '#E2D6B8';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 160; k += 1) {
      const x = scatter(k * 3) * w, y = scatter(k * 5) * h, r = 14 + 60 * scatter(k * 7);
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, k % 2 ? rgb(255, 244, 214, 0.16) : rgb(130, 100, 60, 0.08));
      g.addColorStop(1, rgb(170, 140, 90, 0));
      pen.fillStyle = g;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
        pen.setTransform(1, 0, 0, 1, dx, dy);
        pen.fillRect(x - r, y - r, r * 2, r * 2);
      }
      pen.setTransform(1, 0, 0, 1, 0, 0);
    }
  });
  const rough = paint('#FFFFFF', { rough: 0.85 });
  rough.map = tiling(plasterMap, 2.2, 1.1);
  rough.bumpMap = plasterMap;
  rough.bumpScale = 0.5;
  const plaster = light(rough);

  // The floor: flags, wet from the door to the bench, the window and the stove's mouth lying in the wet.
  const flags = paint('#FFFFFF', { rough: 0.62 });
  const flagMap = tiling(flagsPicture(), 2.5);
  flags.map = flagMap;
  flags.bumpMap = flagMap;
  flags.bumpScale = 2.2;
  flags.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float flash;\n' + NOISE).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec2 at = vInRoom.xz;
  float n = 0.6 * noise(at * 2.1 + 4.0) + 0.28 * noise(at * 5.3) + 0.12 * noise(at * 17.0);
  float wet = smoothstep(0.5, 0.62, n + 0.2 * exp(-at.x * at.x * 2.2) - 0.03);
  vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  normal = normalize(mix(normal, up, wet * 0.86));
  roughnessFactor = mix(roughnessFactor, 0.16, wet);
  diffuseColor.rgb *= mix(vec3(0.95, 0.9, 0.82), vec3(0.5, 0.46, 0.42), wet);
  vec3 cam = (toRoom * vec4(cameraPosition, 1.0)).xyz;
  vec3 lie = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 way = reflect(normalize(vInRoom - cam), lie);
  float graze = pow(1.0 - max(dot(-normalize(vInRoom - cam), lie), 0.0), 3.0);
  float shine = (0.1 + 0.75 * graze) * mix(0.14, 1.0, wet);
  if (way.z < -0.01) {
    vec3 q = vInRoom + way * ((${f(-deep + 0.1)} - at.y) / way.z);
    vec2 pane = vec2(q.x - ${f(WINDOW.x)}, q.y - ${f((WINDOW.y0 + WINDOW.y1) / 2)});
    float e = 0.02 + 0.03 * (at.y + ${f(deep)});
    float inside = smoothstep(${f(WINDOW.w / 2)} + e, ${f(WINDOW.w / 2)} - e, abs(pane.x)) * smoothstep(${f((WINDOW.y1 - WINDOW.y0) / 2)} + e, ${f((WINDOW.y1 - WINDOW.y0) / 2)} - e, abs(pane.y));
    float bars = smoothstep(0.0, 0.02 + e, abs(abs(pane.x) - ${f(WINDOW.w / 6)})) * smoothstep(0.0, 0.02 + e, abs(pane.y));
    totalEmissiveRadiance += shine * inside * (0.35 + 0.65 * bars) * mix(vec3(0.42, 0.5, 0.56), vec3(0.08, 0.15, 0.3), smoothstep(-0.5, 0.6, pane.y)) * (1.0 + 4.0 * flash);
  }
  for (int k = 0; k < 3; k += 2) {
    vec3 to = lampAt[k] - vInRoom;
    float s = dot(to, way);
    float off = length(to - way * s);
    if (s > 0.0) totalEmissiveRadiance += shine * lampTint[k] * (0.75 * exp(-off * off / 0.012) + 0.12 * exp(-off * off / 0.12));
  }
}`);
  };
  flags.customProgramCacheKey = () => 'wet flags';
  const floor = light(flags);

  const pile = heap(room);
  const box = (m, w, h, d, at, turn) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const s = scatter(at[0] * 7 + at[1] * 13 + at[2] * 3) * 3;
    for (let i = 0; i < uv.count; i += 1) {
      const across = Math.abs(n.getX(i)) > 0.5 ? [p.getZ(i), p.getY(i)] : Math.abs(n.getY(i)) > 0.5 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
      const lies = Math.abs(n.getX(i)) > 0.5 ? d > h : Math.abs(n.getY(i)) > 0.5 ? w > d : w > h;
      uv.setXY(i, (lies ? across[1] : across[0]) + s, (lies ? across[0] : across[1]) + s * 1.7);
    }
    pile.put(m, g, at, turn);
  };
  // A turned part, its profile from either end; `inside` for a face that looks in.
  const turned = (m, profile, at, turn, sides = 10, inside = false) => {
    const up = profile[0][1] <= profile[profile.length - 1][1];
    pile.put(m, new THREE.LatheGeometry((up === inside ? [...profile].reverse() : profile).map(([r, y]) => new THREE.Vector2(r, y)), sides), at, turn);
  };
  const bar = (m, a, b, r, sides = 6) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const way = to.clone().sub(from);
    pile.put(m, new THREE.CylinderGeometry(r, r, way.length(), sides, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())), from.add(to).multiplyScalar(0.5).toArray());
  };
  const bent = (m, points, r, segs = 12, sides = 5, closed = false) => pile.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), segs, r, sides, closed), [0, 0, 0]);
  const blot = shadows(room);
  // The soft dark behind and under things that stand on shelves or against a wall.
  const soft = basic('#FFFFFF', { opacity: 0.75, depthWrite: false });
  soft.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [at, a] of [[0, 0.9], [0.5, 0.55], [1, 0]]) g.addColorStop(at, rgb(10, 5, 2, a));
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const smudges = heap(room);
  const under = (x, y, z, w, d) => smudges.put(soft, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), [x, y + 0.002, z]);
  const behind = (x, y, z, w, h, turn = 0) => smudges.put(soft, new THREE.PlaneGeometry(w, h), [x, y, z], [0, turn, 0]);

  ///////////////
  // The shell
  ///////////////
  const flat = (m, w, h, at, turn = 0, u = 0, v = 0) => {
    const g = panel(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) + u, uv.getY(i) + v);
    pile.put(m, g, at, [0, turn, 0]);
  };
  pile.put(floor, panel(c.w, FRONT).rotateX(-Math.PI / 2), [0, FLOOR_UP, -FRONT / 2]);
  pile.put(floor, panel(half * 2, long).rotateX(-Math.PI / 2), [0, FLOOR_UP, -(FRONT + deep) / 2]);
  const mid = -(FRONT + deep) / 2;
  for (const s of [-1, 1]) {
    const turn = (-s * Math.PI) / 2;
    flat(green, long, RAIL, [s * half, RAIL / 2, mid], turn);
    flat(plaster, long, tall - RAIL, [s * half, (tall + RAIL) / 2, mid], turn, s);
    flat(green, FRONT, c.t, [(s * c.w) / 2, c.t / 2, -FRONT / 2], turn);
    // The door's wall, either side of it.
    const side = half - c.w / 2;
    flat(green, side, RAIL, [(s * (half + c.w / 2)) / 2, RAIL / 2, -FRONT], Math.PI);
    box(trim, 0.09, c.t + 0.09, 0.035, [s * (c.w / 2 + 0.045), (c.t + 0.09) / 2, -FRONT - 0.0175]);
    // The back wall, either side of the window.
    const x0 = s > 0 ? WINDOW.x + WINDOW.w / 2 : -half, x1 = s > 0 ? half : WINDOW.x - WINDOW.w / 2;
    flat(green, x1 - x0, RAIL, [(x0 + x1) / 2, RAIL / 2, B], 0, x0 + 4);
    pile.put(trim, panel(0.1, WINDOW.y1 - WINDOW.y0).rotateY((-s * Math.PI) / 2), [WINDOW.x + (s * WINDOW.w) / 2, (WINDOW.y0 + WINDOW.y1) / 2, B - 0.05]);
    // Skirting, and the rail the boards stop at.
    box(trim, 0.024, 0.15, long, [s * (half - 0.012), 0.075, mid]);
    box(trim, 0.05, 0.035, long, [s * (half - 0.025), RAIL, mid]);
    box(trim, 0.03, 0.06, long, [s * (half - 0.015), RAIL - 0.045, mid]);
  }
  pile.put(green, panel(c.w, FRONT).rotateX(Math.PI / 2), [0, c.t, -FRONT / 2]);
  flat(green, c.w, RAIL - c.t, [0, (RAIL + c.t) / 2, -FRONT], Math.PI, 0, c.t);
  flat(plaster, half * 2, tall - RAIL, [0, (tall + RAIL) / 2, -FRONT], Math.PI, 0.7);
  flat(plaster, half * 2, tall - RAIL, [0, (tall + RAIL) / 2, B], 0, 1.3);
  flat(green, WINDOW.w, WINDOW.y0, [WINDOW.x, WINDOW.y0 / 2, B], 0, WINDOW.x - WINDOW.w / 2 + 4);
  for (const z of [B, -FRONT]) {
    const s = z === B ? 1 : -1;
    box(trim, half * 2, 0.035, 0.05, [0, RAIL, z + s * 0.025]);
  }
  box(trim, c.w + 0.18, 0.09, 0.035, [0, c.t + 0.045, -FRONT - 0.0175]);
  // The ceiling: boards over beams.
  const over = paint('#8A6A48', { rough: 0.6 });
  over.map = boardMap;
  over.bumpMap = boardMap;
  over.bumpScale = 1.6;
  pile.put(light(over), panel(half * 2, long).rotateX(Math.PI / 2), [0, tall, mid]);
  const BEAMS = [-0.85, -1.75, -2.65, -3.55];
  for (const [k, z] of BEAMS.entries()) {
    box(dark, half * 2, 0.15, 0.13, [0, tall - 0.075, z], [0, (scatter(k * 3) - 0.5) * 0.02, 0]);
    for (const s of [-1, 1]) box(dark, 0.16, 0.05, 0.13, [s * (half - 0.08), tall - 0.17, z]);
  }

  ///////////////
  // The window
  ///////////////
  const sash = light(paint('#EFE6CE', { rough: 0.4 }));  // cream paint, gone yellow
  const pane = rainy(duskPicture(), own);
  pane.position.set(WINDOW.x, (WINDOW.y0 + WINDOW.y1) / 2, -deep + 0.012);
  room.add(pane);
  const wy = (WINDOW.y0 + WINDOW.y1) / 2, wh = WINDOW.y1 - WINDOW.y0;
  for (const s of [-1, 1]) {
    box(sash, 0.05, wh, 0.045, [WINDOW.x + s * (WINDOW.w / 2 - 0.025), wy, -deep + 0.04]);
    box(sash, 0.018, wh, 0.026, [WINDOW.x + (s * WINDOW.w) / 6, wy, -deep + 0.03]);
    box(sash, 0.1, wh + 0.1, 0.03, [WINDOW.x + s * (WINDOW.w / 2 + 0.05), wy + 0.02, B + 0.015]);
    box(sash, WINDOW.w, 0.05, 0.045, [WINDOW.x, wy + s * (wh / 2 - 0.025), -deep + 0.04]);
    box(sash, WINDOW.w, 0.016, 0.024, [WINDOW.x, wy + s * wh * 0.25, -deep + 0.03]);
  }
  box(sash, WINDOW.w, 0.044, 0.05, [WINDOW.x, wy, -deep + 0.04]);
  box(sash, WINDOW.w + 0.26, 0.032, 0.2, [WINDOW.x, WINDOW.y0 - 0.016, B + 0.03]);
  box(trim, WINDOW.w + 0.28, 0.12, 0.06, [WINDOW.x, WINDOW.y1 + 0.04, B + 0.03]);
  turned(brass, [[0.012, 0], [0.012, 0.012], [0.005, 0.02], [0.008, 0.034], [0, 0.04]], [WINDOW.x, wy + 0.022, -deep + 0.062], undefined, 8);
  // On the sill: a jar of teasels, and a small yellow duck from another room.
  turned(light(paint('#4A6A5A', { rough: 0.1, emissive: '#0A1410' })), [[0, 0], [0.036, 0.002], [0.04, 0.03], [0.036, 0.085], [0.02, 0.1], [0.024, 0.115]], [WINDOW.x - 0.45, WINDOW.y0, B + 0.03], undefined, 12);
  for (let k = 0; k < 4; k += 1) {
    const a = k * 1.7, x = WINDOW.x - 0.45, tip = [x + 0.075 * Math.cos(a), WINDOW.y0 + 0.27 + 0.05 * scatter(k), B + 0.03 + 0.04 * Math.sin(a)];
    bar(pine, [x, WINDOW.y0 + 0.05, B + 0.03], tip, 0.0025, 3);
    pile.put(pine, new THREE.SphereGeometry(0.014, 6, 5), tip, [0, 0, 0], [1, 1.9, 1]);
  }
  const yellow = light(paint('#F2BE1E', { rough: 0.3, emissive: '#2A1C00' }));
  pile.put(yellow, new THREE.SphereGeometry(0.03, 8, 5), [WINDOW.x + 0.5, WINDOW.y0 + 0.022, B + 0.05], [0, 0.5, 0], [1.25, 0.8, 0.95]);
  pile.put(yellow, new THREE.SphereGeometry(0.018, 6, 5), [WINDOW.x + 0.48, WINDOW.y0 + 0.054, B + 0.058]);
  pile.put(red, new THREE.ConeGeometry(0.008, 0.018, 5).rotateZ(Math.PI / 2), [WINDOW.x + 0.459, WINDOW.y0 + 0.053, B + 0.067], [0, 0.5, 0]);

  ///////////////
  // Boots and shoes
  ///////////////
  const upperMap = uppersPicture();
  const upperOf = (gloss) => {
    const m = paint('#FFFFFF', { rough: gloss ? 0.24 : 0.78, emissive: '#FFFFFF', ei: 0.035 });
    m.map = upperMap;
    m.emissiveMap = upperMap;
    m.bumpMap = upperMap;
    m.bumpScale = 0.7;
    return light(m);
  };
  const glossy = upperOf(true), matt = upperOf(false);
  const inside = light(paint('#2A1C12', { rough: 0.95, side: THREE.DoubleSide }));
  const rubber = light(paint('#F2EAD8', { rough: 0.6 }));
  const leatherSole = light(paint('#4A2C18', { rough: 0.6 }));
  const MATT = new Set(['cream', 'maroon', 'fur', 'velvet', 'poulaine', 'army', 'space']);
  const made = {};
  const set = (style, [x, y, z], turn, { gap = 0.115, sag = 0, toe = 0.1, fallen = false } = {}) => {
    const key = style + sag;
    const parts = (made[key] ??= shoe(style, sag));
    const size = SHOES[style].size ?? 1;
    for (const s of [-1, 1]) {
      const wide = (s * gap * size) / 2;
      const at = [x + Math.cos(turn) * wide, y, z - Math.sin(turn) * wide];
      const seed = scatter(x * 9 + z * 5 + y * 3 + s);
      const way = [0, turn + s * toe * (0.4 + seed), 0];
      if (fallen && s > 0) { way[2] = -Math.PI / 2 + 0.06; at[1] += 0.052 * size; at[0] -= Math.cos(turn) * 0.03; }
      if (s > 0) { at[0] += Math.sin(turn) * 0.018 * seed; at[2] += Math.cos(turn) * 0.018 * seed; }
      pile.put(MATT.has(style) ? matt : glossy, parts.upper, at, way);
      pile.put(inside, parts.inside, at, way);
      pile.put(SHOES[style].wood ? glossy : SHOES[style].rubber || style === 'space' ? rubber : style === 'moulded' || style.includes('welly') || style === 'army' ? black : leatherSole, parts.sole, at, way);
    }
    if (y > 0.02) under(x + Math.sin(turn) * 0.05, y, z + Math.cos(turn) * 0.05, 0.36, 0.4);
    else blot.put(x + Math.sin(turn) * 0.05, z + Math.cos(turn) * 0.05, 0.42 * size, 0.46 * size, turn);
  };
  // Sandals of a legionary: a hobnailed sole and straps.
  const sandals = ([x, y, z], turn) => {
    const parts = shoe('velvet');
    for (const s of [-1, 1]) {
      const at = (dx, dy, dz) => [x + Math.cos(turn) * (dx + s * 0.055) + Math.sin(turn) * dz, y + dy, z - Math.sin(turn) * (dx + s * 0.055) + Math.cos(turn) * dz];
      pile.put(hide, parts.sole, at(0, 0, 0), [0, turn, 0]);
      box(pine, 0.074, 0.006, 0.23, at(0, 0.012, 0.055), [0, turn, 0]);
      for (const [dz, r, h] of [[0.15, 0.038, 0.032], [0.105, 0.043, 0.046], [0.06, 0.041, 0.062], [0.0, 0.04, 0.085], [-0.035, 0.036, 0.075]]) pile.put(hide, new THREE.TorusGeometry(r, 0.0042, 3, 5, Math.PI).scale(1, h / r, 1), at(0, 0.012, dz), [0, turn, 0]);
      bent(hide, [at(0, 0.048, 0.16), at(0, 0.066, 0.1), at(0, 0.1, 0.02)], 0.0045, 4, 3);
      pile.put(hide, new THREE.TorusGeometry(0.037, 0.0045, 3, 10).rotateX(Math.PI / 2), at(0, 0.115, -0.018), [0.12, turn, 0]);
    }
    under(x, y, z + 0.05, 0.36, 0.4);
  };
  // Geta: two boards on teeth, thonged in red.
  const geta = ([x, y, z], turn) => {
    for (const s of [-1, 1]) {
      const at = (dx, dy, dz) => [x + Math.cos(turn) * (dx + s * 0.06) + Math.sin(turn) * dz, y + dy, z - Math.sin(turn) * (dx + s * 0.06) + Math.cos(turn) * dz];
      box(pine, 0.095, 0.018, 0.24, at(0, 0.062, 0.05), [0, turn, 0]);
      for (const dz of [0.0, 0.11]) box(pine, 0.09, 0.055, 0.018, at(0, 0.027, dz), [0, turn, 0]);
      for (const t of [-1, 1]) bent(red, [at(0, 0.072, 0.12), at(t * 0.022, 0.1, 0.07), at(t * 0.042, 0.072, 0.0)], 0.0055, 5, 4);
    }
    under(x, y, z + 0.05, 0.34, 0.36);
  };

  // Down the left wall: a rack of pigeonholes, tall ones at the foot.
  const rack = { x: -half, d: 0.35, z0: -1.12, z1: -2.92, tops: [0.06, 0.6, 0.95, 1.3] };
  {
    const span = rack.z0 - rack.z1, zm = (rack.z0 + rack.z1) / 2, x = rack.x + rack.d / 2;
    for (const y of rack.tops) box(pine, rack.d, 0.024, span + 0.05, [x, y - 0.012, zm]);
    for (let k = 0; k <= 4; k += 1) box(k % 4 ? pine : dark, rack.d - (k % 4 ? 0.012 : -0.01), 1.28, 0.024, [x, 0.65, rack.z0 - (k * span) / 4]);
    box(dark, 0.02, 0.06, span + 0.07, [rack.x + rack.d - 0.004, 0.03, zm]);
    box(dark, rack.d + 0.03, 0.03, span + 0.09, [x + 0.012, 1.312, zm]);
    for (const y of [0.33, 0.77, 1.12]) for (let k = 0; k < 4; k += 1) behind(rack.x + 0.012, y, rack.z0 - ((k + 0.5) * span) / 4, 0.62, 0.7, Math.PI / 2);
    blot.put(rack.x + rack.d + 0.02, zm, 0.4, span + 0.3);
    const cell = (row, col, dx = 0.1) => [rack.x + dx, rack.tops[row], rack.z0 - ((col + 0.5) * span) / 4];
    const outward = Math.PI / 2;
    set('riding', cell(0, 0), outward, { sag: 0.018 });
    set('welly', cell(0, 1), outward + 0.08);
    set('space', cell(0, 2, 0.11), outward, { gap: 0.165 });
    set('cowboy', cell(0, 3), outward - 0.1, { sag: -0.014 });
    set('cream', cell(1, 0), outward);
    set('maroon', cell(1, 1), outward - 0.07);
    sandals(cell(1, 2), outward + 0.05);
    set('army', cell(1, 3), outward, { toe: 0.2 });
    set('velvet', cell(2, 0), outward + 0.1);
    set('button', cell(2, 1), outward);
    set('fur', cell(2, 2), outward, { gap: 0.15 });
    geta(cell(2, 3), outward - 0.05);
    // On its top: a hat box, two books, hats that came with the boots.
    const y = 1.327;
    const pink = light(paint('#B8848A', { rough: 0.6 }));
    turned(pink, [[0.13, 0], [0.13, 0.13]], [x, y, -1.36], undefined, 20);
    turned(cream, [[0.135, 0.12], [0.137, 0.165], [0.13, 0.17], [0, 0.171]], [x, y, -1.36], undefined, 20);
    under(x, y, -1.36, 0.42, 0.42);
    const felt = light(paint('#8E1C1C', { rough: 0.8, emissive: '#1A0404' }));
    turned(felt, [[0.087, 0], [0.084, 0.012], [0.066, 0.105], [0.06, 0.11], [0, 0.111]], [x, y + 0.171, -1.36], undefined, 16);
    bent(black, [[x, y + 0.283, -1.36], [x + 0.04, y + 0.287, -1.35], [x + 0.074, y + 0.25, -1.345], [x + 0.084, y + 0.19, -1.34]], 0.0035, 8, 4);
    turned(black, [[0.003, 0.05], [0.009, 0.035], [0.011, 0]], [x + 0.084, y + 0.15, -1.34], undefined, 6);
    const straw = light(paint('#D8B878', { rough: 0.7 }));
    const hat = (m, band, at, tilt, r, crown, high) => {
      turned(m, [[r, 0.012], [r * 0.985, 0.002], [r * 0.7, 0], [crown * 1.04, 0.006], [crown, high * 0.8], [crown * 0.86, high], [0, high * 0.94]], at, tilt, 14);
      turned(band, [[crown * 1.05, 0.008], [crown * 1.035, 0.036]], at, tilt, 14);
    };
    hat(straw, red, [x + 0.01, y, -1.86], [0, 0, 0], 0.165, 0.088, 0.09);
    hat(light(paint('#4A3A2C', { rough: 0.85, emissive: '#0C0806' })), black, [x, y, -2.68], [0, 0.4, 0], 0.17, 0.085, 0.13);
    under(x, y, -1.86, 0.46, 0.46);
    under(x, y, -2.68, 0.46, 0.46);
    box(cream, 0.2, 0.05, 0.27, [x, y + 0.025, -2.27], [0, 0.2, 0]);
    box(red, 0.17, 0.04, 0.24, [x + 0.01, y + 0.07, -2.26], [0, -0.1, 0]);
    under(x, y, -2.27, 0.36, 0.4);
  }

  // Right of the window: a taller rack that faces the door.
  {
    const x0 = 0.86, x1 = half - 0.03, d = 0.36, z = B + d / 2, tops = [0.06, 0.62, 1.0, 1.38, 1.76];
    const xm = (x0 + x1) / 2, w = x1 - x0;
    for (const y of tops) box(pine, w, 0.024, d, [xm, y - 0.012, z]);
    for (let k = 0; k <= 2; k += 1) box(k === 1 ? pine : dark, 0.024, 2.1, d - (k === 1 ? 0.012 : -0.01), [x0 + (k * w) / 2, 1.05, z]);
    box(dark, w + 0.08, 0.035, d + 0.05, [xm, 2.115, z + 0.012]);
    box(dark, w, 0.06, 0.02, [xm, 0.03, B + d - 0.006]);
    // A scalloped board across its head.
    const arch = new THREE.Shape();
    arch.moveTo(-w / 2, 0.1);
    arch.lineTo(-w / 2, 0);
    for (let k = 0; k < 8; k += 1) arch.absarc(-w / 2 + ((k + 0.5) * w) / 8, 0, w / 16, Math.PI, Math.PI * 2, false);
    arch.lineTo(w / 2, 0.1);
    pile.put(sash, new THREE.ExtrudeGeometry(arch, { depth: 0.016, bevelEnabled: false, curveSegments: 3 }), [xm, 2.0, B + d - 0.004]);
    for (const y of [0.34, 0.8, 1.18, 1.56, 1.9]) for (let k = 0; k < 2; k += 1) behind(x0 + ((k + 0.5) * w) / 2, y, B + 0.012, 0.72, 0.6);
    blot.put(xm, B + d + 0.02, w + 0.3, 0.4);
    const cell = (row, col) => [x0 + ((col + 0.5) * w) / 2, tops[row], B + 0.1];
    set('welly', cell(0, 0), 0.06, { sag: 0.02 });
    turned(hide, [[0.1, 0], [0.125, 0.02], [0.142, 0.16], [0.15, 0.24], [0.138, 0.25], [0.12, 0.2], [0, 0.19]], [cell(0, 1)[0], tops[0], B + 0.18], undefined, 12);
    for (let n = 0; n < 5; n += 1) bar([pine, dark, brass][n % 3], [cell(0, 1)[0] - 0.05 + n * 0.025, 0.24, B + 0.16 + 0.03 * (n % 2)], [cell(0, 1)[0] - 0.1 + n * 0.05, 0.42 + 0.05 * scatter(n), B + 0.13 + 0.06 * (n % 2)], 0.009, 5);
    under(...cell(0, 1), 0.44, 0.5);
    set('brogue', cell(1, 0), 0.05);
    set('moulded', cell(1, 1), 0);
    set('spat', cell(2, 0), 0.04);
    for (const [dy, w2, turn, m] of [[0.055, 0.24, 0.06, cream], [0.155, 0.22, -0.12, red]]) {
      const [bx, by, bz] = cell(2, 1);
      box(m, w2, 0.09, 0.27, [bx, by + dy - 0.008, bz + 0.05], [0, turn, 0]);
      box(m, w2 + 0.01, 0.022, 0.28, [bx, by + dy + 0.034, bz + 0.05], [0, turn, 0]);
    }
    under(...cell(2, 1), 0.4, 0.5);
    set('clog', cell(3, 0), 0.05, { gap: 0.13 });
    set('poulaine', cell(3, 1), 0.12, { gap: 0.12 });
    for (const [dx, dy, m] of [[-0.09, 0.062, pine], [0.055, 0.06, cream]]) turned(m, [[0, -0.15], [0.058, -0.149], [0.062, -0.14], [0.06, 0], [0.062, 0.14], [0.058, 0.149], [0, 0.15]], [cell(4, 0)[0] + dx, tops[4] + dy, B + 0.18], [Math.PI / 2 - 0.02, 0, 0.05 * dx], 11);
    for (const [dx, dy] of [[-0.07, 0.03], [0.05, 0.03], [-0.01, 0.075]]) turned(brass, [[0, -0.02], [0.05, -0.02], [0.05, 0.02], [0, 0.021]], [cell(4, 1)[0] + dx, tops[4] + dy - 0.008, B + 0.2], undefined, 12);
  }

  ///////////////
  // The bench under the window
  ///////////////
  const seat = 0.47;
  {
    const x0 = -0.9, x1 = 0.54, xm = (x0 + x1) / 2, w = x1 - x0;
    box(pine, w, 0.036, 0.4, [xm, seat - 0.018, B + 0.2]);
    box(pine, w - 0.1, 0.07, 0.022, [xm, seat - 0.07, B + 0.35]);
    for (const x of [x0 + 0.07, x1 - 0.07]) {
      const end = new THREE.Shape();
      end.moveTo(-0.17, 0);
      end.lineTo(-0.06, 0);
      end.absarc(0, 0, 0.06, Math.PI, 0, true);
      end.lineTo(0.17, 0);
      end.lineTo(0.15, seat - 0.036);
      end.lineTo(-0.15, seat - 0.036);
      pile.put(pine, new THREE.ExtrudeGeometry(end, { depth: 0.03, bevelEnabled: false, curveSegments: 5 }), [x - 0.015, 0, B + 0.2], [0, Math.PI / 2, 0]);
    }
    blot.put(xm, B + 0.2, w + 0.3, 0.66);
    set('welly', [-0.52, 0, B + 0.24], 0.3, { fallen: true });
    set('red welly', [-0.06, 0, B + 0.3], -0.1);
    set('velvet', [0.28, 0, B + 0.24], -0.2);
    // One boot being blacked, its polish open, brushes, a rag.
    const parts = shoe('riding', 0.0);
    pile.put(glossy, parts.upper, [0.02, seat, B + 0.17], [0, 0.9, 0]);
    pile.put(inside, parts.inside, [0.02, seat, B + 0.17], [0, 0.9, 0]);
    pile.put(leatherSole, parts.sole, [0.02, seat, B + 0.17], [0, 0.9, 0]);
    under(0.05, seat, B + 0.2, 0.36, 0.34);
    const can = (m, x, z, y = seat) => { turned(m, [[0.036, 0], [0.038, 0.004], [0.038, 0.019], [0.035, 0.022], [0, 0.022]], [x, y, z], undefined, 11); };
    can(red, 0.27, B + 0.32);
    turned(black, [[0, 0.0235], [0.031, 0.0232]], [0.27, seat, B + 0.32], undefined, 11);
    turned(brass, [[0.038, 0], [0.038, 0.008], [0, 0.009]], [0.36, seat + 0.026, B + 0.345], [1.15, 0.3, 0], 14);
    can(brass, 0.43, B + 0.16);
    can(black, 0.43, B + 0.16, seat + 0.022);
    under(0.36, seat, B + 0.25, 0.32, 0.32);
    const brush = (x, z, turn, m) => {
      box(m, 0.18, 0.02, 0.05, [x, seat + 0.036, z], [0, turn, 0]);
      box(black, 0.165, 0.026, 0.042, [x, seat + 0.013, z], [0, turn, 0]);
      under(x, seat, z, 0.26, 0.13);
    };
    brush(-0.28, B + 0.28, 0.3, dark);
    brush(-0.48, B + 0.13, -0.15, pine);
    // The boot jack on the flags, forked for a heel.
    const jack = new THREE.Shape();
    jack.moveTo(-0.05, -0.2);
    jack.lineTo(0.05, -0.2);
    jack.lineTo(0.062, 0.16);
    jack.lineTo(0.036, 0.16);
    jack.quadraticCurveTo(0.03, 0.06, 0, 0.06);
    jack.quadraticCurveTo(-0.03, 0.06, -0.036, 0.16);
    jack.lineTo(-0.062, 0.16);
    pile.put(dark, new THREE.ExtrudeGeometry(jack, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 5 }), [0.05, 0.035, B + 0.55], [-Math.PI / 2 + 0.13, 0, 0.5]);
    box(dark, 0.1, 0.05, 0.03, [0.09, 0.025, B + 0.5], [0, 0.5, 0]);
    blot.put(0.05, B + 0.55, 0.3, 0.5, 0.5);
  }

  ///////////////
  // The stove
  ///////////////
  const ember = basic('#FF8A2C');
  {
    const [x, z] = STOVE;
    box(light(paint('#4A4844', { rough: 0.35, emissive: '#0A0908' })), 0.9, 0.04, 0.84, [x - 0.07, 0.02, z + 0.02]);
    // Old blue and white tiles behind it, a small picture on each.
    const glaze = paint('#FFFFFF', { rough: 0.14 });
    glaze.map = delftPicture();
    glaze.bumpMap = glaze.map;
    glaze.bumpScale = 0.4;
    box(sash, 0.9, 0.94, 0.02, [-half + 0.45, 0.47, B + 0.01]);
    const tiles = light(glaze);
    pile.put(tiles, new THREE.PlaneGeometry(0.86, 0.86), [-half + 0.44, 0.48, B + 0.0215]);
    pile.put(tiles, new THREE.PlaneGeometry(0.86, 0.86).rotateY(Math.PI / 2), [-half + 0.026, 0.48, B + 0.45]);
    turned(iron, [[0.17, 0.12], [0.2, 0.13], [0.2, 0.16], [0.185, 0.18], [0.217, 0.3], [0.222, 0.42], [0.205, 0.56], [0.175, 0.66], [0.215, 0.695], [0.215, 0.725], [0, 0.736]], [x, 0, z], undefined, 16);
    for (let k = 0; k < 4; k += 1) { const a = k * (TAU / 4) + 0.78; bent(iron, [[x + 0.15 * Math.cos(a), 0.15, z + 0.15 * Math.sin(a)], [x + 0.21 * Math.cos(a), 0.12, z + 0.21 * Math.sin(a)], [x + 0.2 * Math.cos(a), 0.045, z + 0.2 * Math.sin(a)]], 0.016, 3, 4); }
    // Its door, ajar with light: a brass-knobbed frame over mica.
    const turn = 0.55, face = (dx, dy, dz) => [x + Math.cos(turn) * dx + Math.sin(turn) * (0.212 + dz), 0.4 + dy, z - Math.sin(turn) * dx + Math.cos(turn) * (0.212 + dz)];
    box(iron, 0.21, 0.2, 0.026, face(0, 0, 0), [0, turn, 0]);
    for (let k = -1; k <= 1; k += 1) pile.put(ember, new THREE.PlaneGeometry(0.042, 0.125), face(k * 0.054, 0.005, 0.015), [0, turn, 0]);
    turned(brass, [[0.008, 0], [0.008, 0.02], [0.016, 0.028], [0.014, 0.042], [0, 0.046]], face(0.09, 0, 0.012), [Math.PI / 2, 0, -turn], 8);
    for (const s of [-1, 1]) turned(iron, [[0.01, -0.03], [0.01, 0.03]], face(-0.108, s * 0.06, 0.005), undefined, 6);
    box(iron, 0.17, 0.016, 0.07, face(0, -0.13, 0.035), [0, turn, 0]);
    // The pipe, jointed, away through the ceiling.
    turned(iron, [[0.062, 0.73], [0.062, 1.38], [0.07, 1.385], [0.07, 1.43], [0.062, 1.435], [0.062, 2.2], [0.07, 2.205], [0.07, 2.25], [0.062, 2.255], [0.062, tall]], [x, 0, z - 0.06], undefined, 9);
    turned(iron, [[0.13, tall - 0.03], [0.12, tall]], [x, 0, z - 0.06], undefined, 14);
    blot.put(x, z, 0.8, 0.8);
    behind(x, 0.55, B + 0.024, 0.9, 1.2);
    // A blue enamel kettle keeping warm.
    const enamel = light(paint('#2A4E8A', { rough: 0.16, emissive: '#060C18' }));
    turned(enamel, [[0.07, 0], [0.084, 0.01], [0.088, 0.04], [0.074, 0.085], [0.04, 0.105], [0.038, 0.11], [0.006, 0.124]], [x + 0.06, 0.736, z + 0.09], undefined, 13);
    pile.put(black, new THREE.SphereGeometry(0.011, 6, 5), [x + 0.06, 0.87, z + 0.09]);
    bent(enamel, [[x + 0.13, 0.765, z + 0.13], [x + 0.17, 0.79, z + 0.155], [x + 0.185, 0.835, z + 0.165]], 0.013, 6, 6);
    bent(black, [[x - 0.01, 0.82, z + 0.05], [x + 0.0, 0.91, z + 0.055], [x + 0.06, 0.935, z + 0.09], [x + 0.12, 0.91, z + 0.125], [x + 0.13, 0.82, z + 0.13]], 0.006, 10, 5);
    // Socks along a line from the wall to the pipe; one of them is odd.
    const line = (t) => [-half + 0.02 + t * 0.62, 1.86 - 0.05 * Math.sin(t * Math.PI), -2.98 - t * 0.58];
    bent(cream, [line(0), line(0.25), line(0.5), line(0.75), line(1)], 0.0032, 8, 3);
    const knit = paint('#FFFFFF', { rough: 0.95, emissive: '#0E0A06' });
    knit.map = sockPicture();
    const wool = light(knit);
    for (let k = 0; k < 4; k += 1) {
      const sock = new THREE.Shape();
      sock.moveTo(-0.034, 0);
      sock.lineTo(0.034, 0);
      sock.lineTo(0.032, -0.15);
      sock.quadraticCurveTo(0.038, -0.19, 0.082, -0.215);
      sock.quadraticCurveTo(0.12, -0.24, 0.098, -0.27);
      sock.quadraticCurveTo(0.07, -0.285, 0.0, -0.255);
      sock.quadraticCurveTo(-0.044, -0.225, -0.034, -0.15);
      const g = new THREE.ExtrudeGeometry(sock, { depth: 0.008, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 2 });
      const uv = g.attributes.uv, p = g.attributes.position, kind = [0, 0, 1, 3][k];
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (kind + 0.1 + 0.8 * Math.min(1, Math.max(0, (p.getX(i) + 0.05) / 0.17))) / 4, 1 + p.getY(i) / 0.3);
      const at = line(0.15 + k * 0.22);
      pile.put(wool, g, [at[0], at[1] + 0.012, at[2]], [0.05 * Math.sin(k * 3), 0.75 + 0.3 * Math.sin(k * 2.4), 0.06 * Math.sin(k * 5)]);
      box(pine, 0.012, 0.045, 0.02, [at[0], at[1] + 0.008, at[2]], [0, 0.75, 0]);
    }
  }

  ///////////////
  // The right wall: coats, a scarf, umbrellas
  ///////////////
  const peg = 1.86;
  const wall = -Math.PI / 2;
  box(dark, 0.028, 0.12, 2.16, [half - 0.014, peg, -2.02]);
  box(pine, 0.24, 0.026, 2.2, [half - 0.12, peg + 0.17, -2.02]);
  for (const z of [-1.0, -2.02, -3.04]) bent(iron, [[half - 0.02, peg + 0.02, z], [half - 0.05, peg + 0.09, z], [half - 0.12, peg + 0.13, z], [half - 0.21, peg + 0.155, z]], 0.008, 5, 4);
  const HANG = [-1.12, -1.55, -1.99, -2.4, -2.88];
  for (const z of HANG) {
    bent(brass, [[half - 0.026, peg - 0.02, z], [half - 0.06, peg - 0.045, z], [half - 0.09, peg - 0.02, z], [half - 0.09, peg + 0.015, z]], 0.006, 5, 4);
    turned(brass, [[0.024, 0], [0.022, 0.006], [0.008, 0.009]], [half - 0.026, peg, z], [0, 0, Math.PI / 2], 8);
  }
  const coatMap = coatsPicture();
  const clothOf = (how) => {
    const m = paint('#FFFFFF', { side: THREE.DoubleSide, emissive: '#FFFFFF', ei: 0.03, ...how });
    m.map = coatMap;
    m.emissiveMap = coatMap;
    m.bumpMap = coatMap;
    m.bumpScale = 0.8;
    return light(m);
  };
  const cloth = clothOf({ rough: 0.92 }), oiled = clothOf({ rough: 0.2 });
  const COATS = [
    { k: 0, z: HANG[4], long: 1.05, shoulder: 0.2, hem: 0.215, deep: 0.13 },
    { k: 1, z: HANG[3], long: 1.14, shoulder: 0.2, hem: 0.235, deep: 0.14 },
    { k: 2, z: HANG[1], long: 1.42, shoulder: 0.19, hem: 0.24, deep: 0.13 },
    { k: 3, z: HANG[0], long: 1.02, shoulder: 0.19, hem: 0.205, deep: 0.12 },
  ];
  for (const { k, z, ...size } of COATS) {
    for (const g of coat(k, size)) pile.put(k === 1 ? oiled : cloth, g, [half - 0.045, peg + 0.02, z], [0, wall, (scatter(k * 5) - 0.5) * 0.05]);
    behind(half - 0.012, peg - size.long * 0.5, z, size.hem * 3.1, size.long * 1.25, wall);
  }
  // The duffel's hood, fallen in a roll about its neck.
  pile.put(light(paint('#A87A42', { rough: 0.92 })), new THREE.TorusGeometry(0.075, 0.034, 5, 12), [half - 0.1, peg - 0.045, HANG[4]], [Math.PI / 2, -0.55, 0], [1, 1.35, 1]);
  // A stick of celery in the cream coat's lapel.
  {
    const leaf = light(paint('#9CBE5A', { rough: 0.5, emissive: '#101804' }));
    const at = [half - 0.2, peg - 0.2, HANG[0] - 0.075];
    bar(leaf, [at[0], at[1] - 0.05, at[2]], [at[0] - 0.006, at[1] + 0.05, at[2] - 0.005], 0.0075, 6);
    for (let k = 0; k < 4; k += 1) pile.put(leaf, new THREE.SphereGeometry(0.013, 5, 4), [at[0] - 0.008, at[1] + 0.058 + 0.012 * scatter(k), at[2] - 0.022 + k * 0.009], [k, 0, 0.4 * (k - 2)], [0.5, 1.2, 1]);
  }
  // The scarf: far too long, looped twice over its hook, one end away across the floor.
  {
    const wool = paint('#FFFFFF', { rough: 0.95, side: THREE.DoubleSide, emissive: '#FFFFFF', ei: 0.04 });
    wool.map = scarfPicture();
    wool.map.wrapT = THREE.RepeatWrapping;
    wool.emissiveMap = wool.map;
    wool.bumpMap = wool.map;
    const knitted = light(wool);
    const z0 = HANG[2];
    let run = 0;
    const strip = (points, wide, seed) => {
      const line = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      const n = 16, position = [], uv = [], index = [], length = line.getLength();
      const p = new THREE.Vector3(), d = new THREE.Vector3(), out = new THREE.Vector3(), across = new THREE.Vector3(0, 0, 1);
      for (let i = 0; i <= n; i += 1) {
        const t = i / n;
        line.getPointAt(t, p);
        line.getTangentAt(t, d);
        out.crossVectors(d, across).normalize();
        const w = wide * (0.62 + 0.38 * Math.min(1, t * 3));
        for (let j = 0; j <= 4; j += 1) {
          const s = j / 4 - 0.5, curl = 0.02 * Math.cos(s * 7 + seed + t * 3);
          position.push(p.x + out.x * curl, p.y + out.y * curl, p.z + s * w + 0.012 * Math.sin(t * 7 + seed));
          uv.push(j / 4, run + (t * length) / 2.3);
        }
      }
      for (let i = 0; i < n; i += 1) for (let j = 0; j < 4; j += 1) { const a = i * 5 + j; index.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
      run += length / 2.3;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      pile.put(knitted, g, [0, 0, 0]);
      return p;
    };
    const fringe = (p, wide, way) => { for (let k = 0; k < 7; k += 1) bar([cream, red, pine][k % 3], [p.x, p.y, p.z + (k / 6 - 0.5) * wide * 0.92], [p.x + way[0], p.y + way[1], p.z + (k / 6 - 0.5) * wide + 0.01 * Math.sin(k * 3)], 0.004, 3); };
    const h = half;
    strip([[h - 0.07, peg + 0.03, z0 - 0.03], [h - 0.06, peg - 0.3, z0 - 0.06], [h - 0.05, 0.98, z0 - 0.08], [h - 0.08, 0.86, z0 - 0.06], [h - 0.1, 0.98, z0 - 0.03], [h - 0.1, peg - 0.3, z0 - 0.01], [h - 0.1, peg + 0.03, z0]], 0.2, 1);
    fringe(strip([[h - 0.09, peg + 0.03, z0 + 0.01], [h - 0.13, peg - 0.05, z0 + 0.03], [h - 0.14, 1.3, z0 + 0.06], [h - 0.13, 0.72, z0 + 0.07]], 0.21, 2.2).clone(), 0.21, [0.005, -0.09]);
    fringe(strip([[h - 0.09, peg + 0.035, z0 - 0.01], [h - 0.15, peg - 0.06, z0 - 0.02], [h - 0.17, 1.2, z0 - 0.03], [h - 0.16, 0.3, z0 - 0.02], [h - 0.19, 0.06, z0], [h - 0.27, 0.03, z0 + 0.04], [h - 0.33, 0.05, z0 + 0.09], [h - 0.4, 0.024, z0 + 0.12]], 0.21, 3.6).clone(), 0.21, [-0.08, -0.01]);
    behind(h - 0.012, 1.2, z0, 0.5, 1.6, wall);
    blot.put(h - 0.25, z0 + 0.05, 0.5, 0.42);
  }
  // Hats along the shelf over them.
  {
    const y = peg + 0.183, x = half - 0.13;
    const silk = light(paint('#1C1A20', { rough: 0.22, emissive: '#08080A' }));
    turned(silk, [[0.135, 0.02], [0.13, 0.006], [0.085, 0], [0.079, 0.01], [0.076, 0.07], [0.083, 0.145], [0.08, 0.15], [0, 0.151]], [x, y, -1.3], [0, 0, 0.05], 13);
    turned(hide, [[0.125, 0.03], [0.12, 0.01], [0.085, 0], [0.078, 0.012], [0.072, 0.09], [0.05, 0.115], [0, 0.095]], [x, y, -2.75], [0, 0, -0.04], 14);
    turned(cream, [[0.12, 0.006], [0.086, 0], [0.08, 0.01], [0.076, 0.07], [0.055, 0.086], [0, 0.08]], [x, y, -2.05], undefined, 14);
    turned(black, [[0.082, 0.009], [0.0795, 0.034]], [x, y, -2.05], undefined, 14);
    for (const z of [-1.3, -2.05, -2.75]) under(x, y - 0.002, z, 0.34, 0.34);
  }
  // Umbrellas, furled, in a pierced brass stand.
  {
    const x = 1.68, z = -3.36;
    turned(brass, [[0.125, 0], [0.13, 0.012], [0.118, 0.03], [0.122, 0.2], [0.12, 0.4], [0.13, 0.5], [0.142, 0.515], [0.137, 0.528]], [x, 0, z], undefined, 14);
    turned(black, [[0.128, 0.515], [0.112, 0.4], [0.112, 0.06], [0, 0.05]], [x, 0, z], undefined, 14, true);
    for (const y of [0.1, 0.42]) pile.put(brass, new THREE.TorusGeometry(0.125, 0.007, 3, 12).rotateX(Math.PI / 2), [x, y, z]);
    blot.put(x, z, 0.5, 0.5);
    const STICKS = [['#1C1C22', dark, 0.05, 0.03, 0.02, 0], ['#6A1A20', red, -0.05, 0.05, -0.05, 1], ['#2A4A3A', pine, 0.0, -0.06, 0.07, 0], ['#C8A878', brass, -0.06, -0.03, -0.11, 2]];
    STICKS.forEach(([ink, grip, dx, dz, lean, kind], k) => {
      const skin = light(paint(ink, { rough: 0.55 }));
      const furled = new THREE.LatheGeometry([[0.008, 0.06], [0.03, 0.4], [0.036, 0.56], [0.026, 0.7], [0.011, 0.76]].map(([r, y]) => new THREE.Vector2(r, y)), 16);
      const p = furled.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const a = Math.atan2(p.getX(i), p.getZ(i)), r = 1 + 0.2 * Math.cos(a * 8 + p.getY(i) * 5);
        p.setX(i, p.getX(i) * r);
        p.setZ(i, p.getZ(i) * r);
      }
      furled.computeVertexNormals();
      const turn = [lean * 0.7, k, lean];
      pile.put(skin, furled, [x + dx, 0.02, z + dz], turn);
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x + dx, 0.02, z + dz);
      const at = (px, py, pz = 0) => new THREE.Vector3(px, py, pz).applyMatrix4(m).toArray();
      bar(dark, at(0, 0.74), at(0, 0.88), 0.007, 6);
      if (kind === 1) {                                // a red one, asking
        bent(grip, [at(0, 0.85), at(0, 0.885), at(0.03, 0.925), at(0.05, 0.965), at(0.032, 1.01), at(-0.012, 1.018), at(-0.045, 0.985)], 0.0115, 12, 6);
        pile.put(grip, new THREE.SphereGeometry(0.016, 8, 6), at(0, 0.835));
      } else if (kind === 2) turned(grip, [[0, 0.93], [0.022, 0.915], [0.024, 0.895], [0.01, 0.875], [0.01, 0.85]], [x + dx, 0.02, z + dz], turn, 10);
      else bent(grip, [at(0, 0.86), at(0, 0.93), at(0.025, 0.975), at(0.06, 0.97), at(0.075, 0.925)], 0.0105, 12, 6);
    });
  }

  ///////////////
  // Either side of the door
  ///////////////
  {
    // Right: an old sea chest, and over it snowshoes crossed on their nails.
    const z = -FRONT - 0.25, x = 1.24;
    box(dark, 0.9, 0.3, 0.42, [x, 0.17, z]);
    const lid = new THREE.CylinderGeometry(0.21, 0.21, 0.9, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
    pile.put(dark, lid, [x, 0.325, z], [-Math.PI / 2, 0, 0], [1, 1, 0.62]);
    for (const dx of [-0.36, 0, 0.36]) {
      box(brass, 0.045, 0.3, 0.43, [x + dx, 0.17, z]);
      pile.put(brass, new THREE.CylinderGeometry(0.215, 0.215, 0.045, 10, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), [x + dx, 0.325, z], [-Math.PI / 2, 0, 0], [1, 1, 0.63]);
    }
    box(brass, 0.92, 0.02, 0.44, [x, 0.322, z]);
    turned(brass, [[0.05, 0], [0.048, 0.01], [0.03, 0.013], [0.028, 0.006], [0, 0.008]], [x, 0.27, z - 0.215], [-Math.PI / 2, 0, 0], 14);
    blot.put(x, z, 1.15, 0.7);
    const web = std('#C8A468', { flat: false, rough: 0.8, opacity: 1, side: THREE.DoubleSide, emissive: '#4A3618' });
    web.depthWrite = false;
    web.map = canvasTex(256, 256, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      pen.strokeStyle = '#FFF0D0';
      pen.lineWidth = 3;
      for (let k = -14; k < 28; k += 1) for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(k * 18, 0); pen.lineTo(k * 18 + s * h * 0.6, h); pen.stroke(); }
      for (let k = 0; k < 15; k += 1) { pen.beginPath(); pen.moveTo(0, k * 18 + 4); pen.lineTo(w, k * 18 + 4); pen.stroke(); }
    });
    const gut = light(web);
    for (const s of [-1, 1]) {
      const turn = s * 0.42, cx = x + s * 0.02, cy = 1.36, zz = -FRONT - 0.03 - (s > 0 ? 0.035 : 0);
      const at = (a, b) => [cx + a * Math.cos(turn) - b * Math.sin(turn), cy + a * Math.sin(turn) + b * Math.cos(turn), zz];
      bent(pine, [at(0, -0.52), at(0.04, -0.36), at(0.105, -0.1), at(0.12, 0.12), at(0.085, 0.3), at(0, 0.38), at(-0.085, 0.3), at(-0.12, 0.12), at(-0.105, -0.1), at(-0.04, -0.36)], 0.0095, 20, 4, true);
      const inner = new THREE.CircleGeometry(1, 18);
      pile.put(gut, inner, at(0, 0.06), [0, Math.PI, -turn], [0.112, 0.31, 1]);
      for (const b of [0.17, -0.05]) bar(pine, at(-0.112, b), at(0.112, b), 0.0085, 5);
      if (s > 0) behind(x + 0.03, cy - 0.04, -FRONT - 0.008, 0.62, 1.2, Math.PI);
    }
  }
  {
    // Left, behind the leaf: keys on hooks, a good many, for nobody knows what.
    const z = -FRONT - 0.02;
    box(dark, 0.72, 0.42, 0.03, [-1.35, 1.6, z - 0.0]);
    behind(-1.33, 1.56, -FRONT - 0.006, 1.0, 0.74, Math.PI);
    for (let r = 0; r < 2; r += 1) for (let k = 0; k < 5; k += 1) {
      const x = -1.63 + k * 0.14 + (r ? 0.02 : 0), y = 1.74 - r * 0.19, m = [brass, iron, tin][(k * 2 + r) % 3], l = 0.06 + 0.04 * scatter(k * 3 + r);
      if (scatter(k * 7 + r * 3) < 0.12) continue;
      bar(brass, [x, y, z - 0.014], [x, y + 0.004, z - 0.04], 0.003, 4);
      pile.put(m, new THREE.TorusGeometry(0.014, 0.0034, 3, 7), [x, y - 0.014, z - 0.032]);
      bar(m, [x, y - 0.028, z - 0.032], [x + 0.006 * Math.sin(k), y - 0.028 - l, z - 0.03], 0.0033, 5);
      box(m, 0.017, 0.016, 0.004, [x + 0.01, y - 0.022 - l, z - 0.03]);
    }
  }
  {
    // Logs for the stove, in a crate under the keys.
    const x = -1.3, z = -FRONT - 0.2, bark = wood('#8A8070', 0.9);
    for (const s of [-1, 1]) { box(pine, 0.62, 0.22, 0.02, [x, 0.13, z + s * 0.17]); box(pine, 0.02, 0.24, 0.34, [x + s * 0.31, 0.13, z]); }
    for (let k = 0; k < 7; k += 1) pile.put(k % 3 ? bark : dark, new THREE.CylinderGeometry(0.05 + 0.015 * scatter(k), 0.055, 0.52, 7), [x + 0.03 * Math.sin(k * 5), 0.2 + 0.085 * (k > 3 ? 1 : 0), z - 0.12 + 0.08 * (k > 3 ? k - 3.6 : k)], [0, 0.06 * Math.sin(k * 7), Math.PI / 2]);
    blot.put(x, z, 0.85, 0.6);
  }
  // Coral has grown up through both corners by the door, as it does in the rest of the ship.
  const coralSkin = paint('#F0D8B0', { rough: 0.9, emissive: '#22150A' });
  coralSkin.map = ctx.mats.coral.map;
  coralSkin.bumpMap = ctx.mats.coral.map;
  coralSkin.bumpScale = 1.4;
  const coral = light(bone(coralSkin));
  for (const s of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3([[half - 0.08, 0, -0.6], [half - 0.12, 0.8, -0.62], [half - 0.09, 1.6, -0.6], [half - 0.16, 2.3, -0.62], [half - 0.38, 2.75, -0.62], [half - 0.9, 3.02, -0.58]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    const segs = 14, sides = 7;
    const g = new THREE.TubeGeometry(line, segs, 1, sides);
    const p = g.attributes.position, uv = g.attributes.uv, at = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= segs; i += 1) for (let j = 0; j <= sides; j += 1) {
      const n = i * (sides + 1) + j, u = i / segs, a = (j / sides) * TAU;
      line.getPointAt(u, at);
      const r = (0.115 - 0.06 * u) * (1 + 0.5 * (1 - u) ** 9) * (1 + 0.12 * Math.sin(a * 3 + u * 9 + s) + 0.08 * Math.sin(u * 41 + s));
      v.fromBufferAttribute(p, n).sub(at).multiplyScalar(r).add(at);
      p.setXYZ(n, v.x, v.y, v.z);
      uv.setXY(n, (j / sides) * 3, u * 12);
    }
    g.computeVertexNormals();
    pile.put(coral, g, [0, 0, 0]);
  }
  // Roundels let into the plaster over the rail, lit.
  // A roundel's rim, its face the same black fins as the ship's other roundels.
  const fins = paint('#FFFFFF', { rough: 0.36, metal: 0.35, emissive: '#6A4A24' });
  fins.map = fins.bumpMap = fins.emissiveMap = ctx.mats.fins.map;
  fins.bumpScale = 2;
  const finned = light(fins);
  const rim = (r, at, s) => {                         // r is the lens's own radius
    const g = new THREE.LatheGeometry([[r * 1.62, 0], [r * 1.56, 0.03], [r * 1.02, 0.034], [r * 0.99, 0.004]].map(([a, y]) => new THREE.Vector2(a, y)), 16);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + (0.29 * p.getX(i)) / r, 0.5 + (0.29 * p.getZ(i)) / r);
    pile.put(finned, g, at, [0, 0, (s * Math.PI) / 2]);
  };
  const lens = basic('#FFFFFF');
  lens.map = ctx.mats.lens.map;
  lens.alphaTest = 0.5;
  for (const s of [-1, 1]) for (const z of [-1.3, -2.2, -3.1]) {
    rim(0.112, [s * half, 2.63, z], s);
    pile.put(lens, new THREE.PlaneGeometry(0.248, 0.248).rotateY((-s * Math.PI) / 2), [s * (half - 0.008), 2.63, z]);
  }

  ///////////////
  // The lantern
  ///////////////
  const flame = basic('#FFD890');
  flame.color.multiplyScalar(1.7);
  const lamp = new THREE.Group();
  {
    const hang = heap(lamp);
    const [, y] = LANTERN;
    const drop = tall - 0.02;                           // it swings from the ceiling
    const turn = (m, profile, at = [0, 0, 0], sides = 14, inner = false) => {
      const up = profile[0][1] <= profile[profile.length - 1][1];
      hang.put(m, new THREE.LatheGeometry((up === inner ? [...profile].reverse() : profile).map(([r, q]) => new THREE.Vector2(r, q)), sides), at);
    };
    const o = y - drop;
    turn(brass, [[0.05, -0.135], [0.082, -0.13], [0.086, -0.115], [0.078, -0.085], [0.045, -0.072], [0.034, -0.07]], [0, o, 0]);
    turn(brass, [[0.05, 0.085], [0.056, 0.1], [0.036, 0.125], [0.04, 0.15], [0.026, 0.175], [0, 0.18]], [0, o, 0]);
    const glass = light(std('#FFE8C0', { flat: false, rough: 0.06, opacity: 0.34, side: THREE.DoubleSide, emissive: '#FF9A38', ei: 0.7 }));
    glass.depthWrite = false;
    turn(glass, [[0.036, -0.068], [0.06, -0.02], [0.062, 0.02], [0.044, 0.085]], [0, o, 0]);
    hang.put(flame, new THREE.SphereGeometry(0.016, 8, 7), [0, o - 0.012, 0], [0, 0, 0], [1.25, 2.6, 0.9]);
    for (const s of [-1, 1]) hang.put(brass, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[s * 0.07, -0.12, 0], [s * 0.088, -0.04, 0], [s * 0.086, 0.06, 0], [s * 0.045, 0.13, 0]].map((p) => new THREE.Vector3(...p))), 6, 0.0055, 4), [0, o, 0]);
    hang.put(iron, new THREE.TorusGeometry(0.075, 0.004, 4, 12, Math.PI), [0, o + 0.12, 0]);
    for (let q = o + 0.2, k = 0; q < -0.01; q += 0.066, k += 1) hang.put(iron, new THREE.TorusGeometry(0.015, 0.0042, 3, 6), [0, q + 0.012, 0], [0, k % 2 ? Math.PI / 2 : 0, 0], [0.75, 2.6, 1]);
    hang.done();
    lamp.position.set(LANTERN[0], drop, LANTERN[2]);
    room.add(lamp);
  }

  pile.done();
  blot.done();
  smudges.done();

  // Steam off the kettle, a little, coming and going.
  let steam = null;
  if (!plain) {
    const count = 9;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3).fill(0), 3));
    geometry.setAttribute('born', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, (_, k) => k / count)), 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.6);
    steam = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: own,
      vertexShader: 'attribute float born; uniform float time; varying float vAge; void main() { vAge = fract(time * 0.22 + born); vec3 p = vec3(0.03 * vAge + 0.03 * sin(vAge * 7.0 + born * 20.0) * vAge, 0.4 * vAge, 0.03 * vAge * cos(born * 30.0 + vAge * 4.0)); vec4 seen = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * seen; gl_PointSize = (0.03 + 0.1 * vAge) * 800.0 / max(-seen.z, 0.4); }',
      fragmentShader: 'varying float vAge; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(0.62, 0.6, 0.58, 0.13 * smoothstep(1.0, 0.0, d) * smoothstep(0.0, 0.15, vAge) * (1.0 - vAge)); }',
      transparent: true, depthWrite: false,
    }));
    steam.raycast = () => {};                           // nothing to point at
    steam.position.set(STOVE[0] + 0.245, 0.85, STOVE[1] + 0.255);
    room.add(steam);
  }

  // The lantern swings a hair and its flame gutters; the stove breathes; now and then the sky over
  // the hills lights up.
  const base = light.lamps.map((tint) => tint.clone());
  const still = flame.color.clone(), hot = ember.color.clone();
  return {
    idle(t) {
      own.time.value = t;
      const gutter = 0.94 + 0.045 * Math.sin(t * 11.3) * Math.sin(t * 3.1) + 0.03 * Math.sin(t * 23.7 + 1);
      const breath = 0.8 + 0.16 * Math.sin(t * 1.3) + 0.09 * Math.sin(t * 5.7 + 2) * Math.sin(t * 2.3);
      const near = t % 23;
      const bolt = Math.exp(-near * 7) * (0.55 + 0.45 * Math.sin(near * 60)) + 0.75 * Math.exp(-Math.abs(near - 0.42) * 14) * (near > 0.3 ? 1 : 0);
      own.flash.value = t < 1 ? 0 : Math.max(0, bolt);
      light.lamps[0].copy(base[0]).multiplyScalar(gutter);
      light.lamps[1].copy(base[1]).multiplyScalar(1 + own.flash.value * 3.5);
      light.lamps[2].copy(base[2]).multiplyScalar(breath);
      flame.color.copy(still).multiplyScalar(gutter);
      ember.color.copy(hot).multiplyScalar(0.55 + 0.7 * breath);
      lamp.rotation.set(0.018 * Math.sin(t * 1.45), 0, 0.025 * Math.sin(t * 1.2 + 0.6));
    },
  };
}
