// The squash court, behind its sonic door (kit.js has the room's coordinates): a little court of the
// 1930s under a glazed roof. Late sun comes through the leaves over the glass and falls in panes on
// the plaster, the floor mirrors all of it, and the ball plays on by itself. The door is in the
// court's back wall, under the gallery; the wall it plays to is the far one.
import { THREE, std, basic, canvasTex, lighting, panel, tiling, shadows, vista, heap, scatter, FRONT, FLOOR_UP } from './kit.js';
import { metal, leather, bone } from '../../worn.js';
import { TAU, FACE, drawRoundel } from '../../kit.js';

const EAVE = 3.1;                                     // where the side walls stop and the roof starts
const TRUSS = [-1.35, -2.8, -4.25];                   // the roof's three trusses
const GLASS = { z0: -0.95, z1: -5.15, v0: 0.07, v1: 0.72, bar: 0.42 }; // the panes: along the roof, and down each slope from the ridge (0) to the eaves (1)
const SUNS = [new THREE.Vector3(-0.72, 0.47, 0.5).normalize(), new THREE.Vector3(-0.62, 0.5, 0.62).normalize()];
const BALL = 0.026;
const TIN = 0.42;
const serve = 1.5;                                    // the service line
const out = 2.82;                                     // the out line on the far wall, and where the side lines start down
const outBy = 2.12;                                   // and where they end, over the door's wall

const rgb = (r, g, b, a = 1) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';

///////////////
// Pictures
///////////////

// Lime plaster rolled white over and over: trowel sweeps, stains, hair cracks, and the marks the ball leaves.
function plaster(pen, w, h, seed, { px, marks }) {
  const r = (k) => scatter(seed * 31.7 + k);
  pen.fillStyle = '#E6DECC';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 46; k += 1) {
    const x = r(k * 3.1) * w, y = r(k * 5.3 + 1) * h, s = 50 + r(k * 7.7 + 2) * 190;
    const g = pen.createRadialGradient(x, y, 0, x, y, s);
    g.addColorStop(0, [rgb(255, 250, 236, 0.3), rgb(172, 150, 112, 0.16), rgb(150, 146, 140, 0.14)][k % 3]);
    g.addColorStop(1, rgb(190, 170, 140, 0));
    pen.fillStyle = g;
    pen.fillRect(x - s, y - s, s * 2, s * 2);
  }
  for (let k = 0; k < 210; k += 1) {
    const x = r(k * 1.7 + 9) * w, y = r(k * 2.9 + 4) * h, s = 30 + r(k * 4.1) * 90, a = r(k * 6.1) * TAU;
    pen.lineCap = 'round';
    pen.strokeStyle = k % 2 ? rgb(255, 252, 240, 0.06) : rgb(140, 120, 90, 0.035);
    pen.lineWidth = 2 + r(k * 8.3) * 9;
    pen.beginPath();
    pen.arc(x, y, s, a, a + 0.6 + r(k) * 0.9);
    pen.stroke();
  }
  pen.lineCap = 'round';
  for (let k = 0; k < 5; k += 1) {
    let x = r(k * 11.3 + 5) * w, y = k % 2 ? 0 : h * (0.3 + 0.3 * r(k)), a = Math.PI * (0.3 + 0.4 * r(k * 3.7));
    for (let j = 0; j < 26; j += 1) {
      const nx = x + Math.cos(a) * 11, ny = y + Math.sin(a) * 11;
      pen.lineCap = 'butt';
      pen.strokeStyle = rgb(86, 66, 44, 0.42 * (1 - j / 27));
      pen.lineWidth = 1.3 * (1 - j / 30);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(nx, ny);
      pen.stroke();
      [x, y] = [nx, ny];
      a += (r(k * 50 + j) - 0.5) * 0.9;
    }
  }
  // The ball's marks: small smudges, thickest where a drive lands, some dragged by a glancing one.
  for (let k = 0; k < marks.count; k += 1) {
    const x = marks.x(r(k * 2.3 + 0.7), r(k * 3.9 + 0.2)) * w;
    const y = h - marks.y(r(k * 4.7 + 0.4), r(k * 6.7 + 0.9)) * px;
    const s = px * (0.008 + 0.009 * r(k * 9.1) ** 2);
    const drag = r(k * 7.9) > 0.8 ? 3.5 : 1.25;
    pen.save();
    pen.translate(x, y);
    pen.rotate((r(k * 5.9) - 0.5) * (drag > 2 ? 0.8 : 6));
    pen.scale(drag, 1);
    const g = pen.createRadialGradient(0, 0, 0, 0, 0, s);
    const dark = 0.12 + 0.5 * r(k * 8.9) ** 2;
    g.addColorStop(0, rgb(44, 40, 40, dark * 0.75));
    g.addColorStop(0.6, rgb(44, 40, 40, dark));
    g.addColorStop(1, rgb(60, 54, 50, 0));
    pen.fillStyle = g;
    pen.fillRect(-s, -s, s * 2, s * 2);
    pen.restore();
  }
  // Grime along the floor, where shoes and mops have been.
  const foot = pen.createLinearGradient(0, h - 0.5 * px, 0, h);
  foot.addColorStop(0, rgb(120, 92, 58, 0));
  foot.addColorStop(1, rgb(96, 66, 36, 0.42));
  pen.fillStyle = foot;
  pen.fillRect(0, h - 0.5 * px, w, 0.5 * px);
}

// A red court line, brushed on by hand and chipped by years of balls. Heights in metres.
function redLine(pen, w, h, px, y0, y1, seed) {
  pen.save();
  pen.beginPath();
  for (let k = 0; k <= 60; k += 1) pen.lineTo((k / 60) * w, h - (y0 + ((y1 - y0) * k) / 60 + 0.021) * px + Math.sin(k * 2.1 + seed) * 0.6);
  for (let k = 60; k >= 0; k -= 1) pen.lineTo((k / 60) * w, h - (y0 + ((y1 - y0) * k) / 60 - 0.021) * px + Math.sin(k * 1.7 + seed) * 0.6);
  pen.closePath();
  pen.fillStyle = '#A81C14';
  pen.fill();
  pen.clip();
  for (let k = 0; k < 220; k += 1) {
    const u = scatter(seed + k * 1.9), y = h - (y0 + (y1 - y0) * u) * px + (scatter(seed + k * 3.3) - 0.5) * 0.05 * px;
    pen.fillStyle = k % 5 === 0 ? rgb(226, 214, 192, 0.75) : k % 2 ? rgb(206, 52, 34, 0.35) : rgb(92, 10, 8, 0.3);
    pen.fillRect(u * w, y, 2 + scatter(k * 2.2) * 14, 0.8 + scatter(k * 5.2) * 2);
  }
  pen.restore();
}

const farPicture = (half, tall) => canvasTex(1024, Math.round((1024 * tall) / (2 * half)), (pen, w, h) => {
  const px = w / (2 * half);
  plaster(pen, w, h, 1, { px, marks: { count: 620, x: (a, b) => 0.5 + (a + b - 1) * 0.48, y: (a, b) => 0.42 + 1.9 * ((a + b) / 2) ** 1.4 } });
  redLine(pen, w, h, px, serve, serve, 2);
  redLine(pen, w, h, px, out, out, 7);
  pen.fillStyle = '#6E1410';                          // the tin, for the floor to mirror
  pen.fillRect(0, h - TIN * px, w, TIN * px);
});

// A side wall, its far end at the picture's left, or at its right where flipped.
const sidePicture = (long, flip, seed) => canvasTex(1024, Math.round((1024 * EAVE) / long), (pen, w, h) => {
  const px = w / long;
  const far = (u) => (flip ? 1 - u : u);
  plaster(pen, w, h, seed, { px, marks: { count: 300, x: (a, b) => far((a * b) ** 0.8 * 0.95), y: (a, b) => 0.15 + 1.9 * a * (0.5 + 0.5 * b) } });
  redLine(pen, w, h, px, flip ? outBy : out, flip ? out : outBy, seed);
  // Somebody's reckoning in pencil, near the door.
  if (!flip) return;
  pen.strokeStyle = rgb(50, 46, 52, 0.62);
  pen.fillStyle = rgb(50, 46, 52, 0.66);
  pen.lineWidth = 1.6;
  const x0 = 0.115 * w, y0 = h - 1.62 * px;
  pen.font = 'italic 17px Georgia, serif';
  pen.fillText('me', x0 - 6, y0 + 10);
  pen.fillText('K9', x0 - 6, y0 + 42);
  const tally = (x, y, count) => {
    for (let k = 0; k < count; k += 1) {
      const g = Math.floor(k / 5), i = k % 5;
      pen.beginPath();
      if (i === 4) { pen.moveTo(x + g * 30 - 4, y + 13); pen.lineTo(x + g * 30 + 19, y - 1); } else { pen.moveTo(x + g * 30 + i * 5, y + scatter(k) * 2); pen.lineTo(x + g * 30 + i * 5 + 1.5, y + 14); }
      pen.stroke();
    }
  };
  tally(x0 + 32, y0 - 3, 3);
  tally(x0 + 32, y0 + 29, 23);
});

// Strip maple, a strip every 57 mm, end joints broken, worn pale down the middle of the court.
const mapleStrips = 40;
const maplePicture = () => canvasTex(1024, 1024, (pen, w, h) => {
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
const oakPicture = () => canvasTex(512, 1024, (pen, w, h) => {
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
const leafPicture = (plain) => canvasTex(plain ? 512 : 768, plain ? 512 : 768, (pen, w, h) => {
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

// The gallery over the door, as it goes back: a wall of roundels, two rows of benches, a lamp.
const galleryPicture = () => canvasTex(1024, 512, (pen, w, h) => {
  const wall = pen.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#2A1608');
  wall.addColorStop(0.5, '#8A5424');
  wall.addColorStop(1, '#4A2A10');
  pen.fillStyle = wall;
  pen.fillRect(0, 0, w, h);
  for (let row = 0; row < 4; row += 1) for (let col = -1; col < 9; col += 1) {
    const x = col * 132 + (row % 2) * 66 + 26, y = 30 + row * 82;
    const halo = pen.createRadialGradient(x, y, 10, x, y, 86);
    halo.addColorStop(0, rgb(255, 180, 90, 0.5));
    halo.addColorStop(1, rgb(255, 160, 70, 0));
    pen.fillStyle = halo;
    pen.fillRect(x - 90, y - 90, 180, 180);
    drawRoundel(pen, x, y, 34, (row * 5 + col) % 7 === 3);
  }
  const bench = (y, tone) => {
    const g = pen.createLinearGradient(0, y, 0, y + 74);
    g.addColorStop(0, 'hsl(24,55%,' + tone * 1.9 + '%)');
    g.addColorStop(0.12, 'hsl(22,55%,' + tone + '%)');
    g.addColorStop(1, 'hsl(18,55%,' + tone * 0.35 + '%)');
    pen.fillStyle = g;
    pen.fillRect(0, y, w, h - y);
    for (let x = 14; x < w; x += 92) {
      pen.fillStyle = rgb(20, 8, 2, 0.4);
      pen.fillRect(x, y + 12, 74, 40);
      pen.fillStyle = 'hsl(6,62%,' + tone * 1.05 + '%)';
      pen.fillRect(x + 4, y + 15, 66, 34);
    }
  };
  bench(286, 26);
  bench(362, 21);
  bench(440, 15);
  // A straw hat left on the back row, its ribbon red.
  pen.fillStyle = '#D8B470';
  pen.beginPath();
  pen.ellipse(690, 284, 52, 9, 0, 0, TAU);
  pen.fill();
  pen.fillRect(662, 256, 56, 26);
  pen.fillStyle = '#A02018';
  pen.fillRect(662, 272, 56, 9);
});

// Past winners in gold leaf.
const HONOURS = [['1599', 'W. Shakespeare', 'on appeal'], ['1666', 'not played', 'fire'], ['1889', 'V. van Gogh', ''], ['1926', 'Mrs. A. Christie', ''], ['1936', 'walk over', ''], ['1969', 'walk over', ''], ['2005', 'R. Tyler', ''], ['2007', 'Dr. M. Jones', ''], ['2008', 'D. Noble', 'and how'], ['5000', 'K9', 'kept the ball'], ['51st C.', 'Capt. Harkness', 'struck off']];
const honoursPicture = () => canvasTex(512, 768, (pen, w, h) => {
  pen.fillStyle = '#2A1409';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 160; k += 1) {
    pen.fillStyle = rgb(k % 2 ? 110 : 12, k % 2 ? 56 : 5, 20, 0.16);
    pen.fillRect(scatter(k * 3) * w, 0, 1 + scatter(k) * 4, h);
  }
  const gold = pen.createLinearGradient(0, 0, w, h);
  for (const [at, ink] of [[0, '#F2CE78'], [0.3, '#C08A34'], [0.55, '#FFE6A0'], [0.8, '#B88030'], [1, '#EFC870']]) gold.addColorStop(at, ink);
  pen.strokeStyle = gold;
  pen.fillStyle = gold;
  pen.lineWidth = 3;
  pen.strokeRect(20, 20, w - 40, h - 40);
  pen.lineWidth = 1;
  pen.strokeRect(28, 28, w - 56, h - 56);
  pen.textAlign = 'center';
  pen.font = '600 50px Georgia, serif';
  pen.fillText('HONOURS', w / 2, 92);
  pen.fillRect(w / 2 - 90, 112, 180, 2);
  pen.textAlign = 'left';
  HONOURS.forEach(([year, name, note], k) => {
    const y = 166 + k * 50;
    pen.font = '27px Georgia, serif';
    pen.fillText(year, 48, y);
    pen.fillText(name, 158, y);
    pen.textAlign = 'right';
    pen.font = 'italic 19px Georgia, serif';
    pen.fillText(note, w - 44, y);
    pen.textAlign = 'left';
  });
});

// The marker's board: two names in chalk over their numbers, and its ten brass numerals in a strip under them.
const boardPicture = () => canvasTex(512, 512, (pen, w, h) => {
  pen.fillStyle = '#16241C';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 40; k += 1) {
    pen.strokeStyle = rgb(220, 230, 220, 0.035);
    pen.lineWidth = 12;
    pen.beginPath();
    pen.arc(scatter(k) * w, scatter(k * 3) * 380, 40 + 50 * scatter(k * 5), k, k + 1.4);
    pen.stroke();
  }
  pen.fillStyle = rgb(240, 238, 226, 0.88);
  pen.textAlign = 'center';
  pen.font = 'italic 40px "Bradley Hand", "Chalkduster", Georgia, serif';
  pen.fillText('the Doctor', 132, 74);
  pen.fillText('the ball', 384, 74);
  pen.fillRect(255, 30, 2, 320);
  pen.fillStyle = '#0E0B08';
  pen.fillRect(0, 384, w, 128);
  for (let k = 0; k < 10; k += 1) {
    const x = (k + 0.5) * (w / 10);
    const brass = pen.createLinearGradient(0, 400, 0, 496);
    for (const [at, ink] of [[0, '#FFF0B8'], [0.35, '#D8A84C'], [0.55, '#8A5C1C'], [0.7, '#E8BE64'], [1, '#7A4E18']]) brass.addColorStop(at, ink);
    pen.font = '700 92px Georgia, serif';
    pen.fillStyle = '#000000';
    pen.fillText(String(k), x + 2.5, 482);
    pen.fillStyle = brass;
    pen.fillText(String(k), x, 479);
  }
});

const stringsPicture = () => canvasTex(256, 256, (pen, w, h) => {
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
const towelPicture = () => canvasTex(256, 256, (pen, w, h) => {
  pen.fillStyle = '#E4DACA';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#8E2A20';
  for (const [y, t] of [[24, 9], [38, 4], [214, 9], [206, 4]]) pen.fillRect(0, y, w, t);
  for (let k = 0; k < 4200; k += 1) {
    pen.fillStyle = k % 2 ? rgb(255, 255, 250, 0.3) : rgb(80, 60, 40, 0.16);
    pen.fillRect(scatter(k * 1.7) * w, scatter(k * 2.9) * h, 2, 3);
  }
});

const bumpPicture = () => {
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

///////////////
// Light through the roof
///////////////

const f = (n) => Number(n).toFixed(4);
const v3 = (v) => 'vec3(' + f(v.x) + ',' + f(v.y) + ',' + f(v.z) + ')';

// The roof and the sky over it, as the shaders know them: where a line leaves through the roof, how
// much of either sun comes down it, and what is seen up it.
const roofShader = (half, tall, plain) => `
uniform sampler2D leaves;
uniform float sway;
const float HALF = ${f(half)};
const float RIDGE = ${f(tall)};
const float PITCH = ${f((tall - EAVE) / half)};
float grain(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), u = fract(p);
  u = u * u * (3.0 - 2.0 * u);
  return mix(mix(grain(i), grain(i + vec2(1, 0)), u.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), u.x), u.y);
}
float cloud(vec2 p) {
  float n = 0.5 * noise(p) + 0.25 * noise(p * 2.1 + 3.0);
  ${plain ? 'n *= 1.25;' : 'n += 0.13 * noise(p * 4.3 + 7.0) + 0.07 * noise(p * 8.9 + 1.0);'}
  return n;
}
// How far along d from p the roof is.
float toRoof(vec3 p, vec3 d) {
  float a = d.y + PITCH * d.x, b = d.y - PITCH * d.x;
  float ta = a > 1e-4 ? (RIDGE - p.y - PITCH * p.x) / a : 1e4;
  float tb = b > 1e-4 ? (RIDGE - p.y + PITCH * p.x) / b : 1e4;
  return min(ta, tb);
}
// Whether a point of the roof is glass: 1 in a pane, 0 on a bar or the boards, soft by e.
float pane(vec3 q, float e) {
  float v = abs(q.x) / HALF;
  float along = smoothstep(-e, e, ${f(GLASS.z0)} - q.z) * smoothstep(-e, e, q.z - ${f(GLASS.z1)});
  float down = smoothstep(-e, e, (v - ${f(GLASS.v0)}) * HALF) * smoothstep(-e, e, (${f(GLASS.v1)} - v) * HALF);
  float bar = abs(fract((${f(GLASS.z0)} - q.z) / ${f(GLASS.bar)} + 0.5) - 0.5) * ${f(GLASS.bar)};
  float cross = abs(v - ${f((GLASS.v0 + GLASS.v1) / 2)}) * HALF;
  return along * down * smoothstep(0.014 - e, 0.018 + e, bar) * smoothstep(0.012 - e, 0.016 + e, cross);
}
vec4 bough(vec3 q, vec3 d, float blur) {
  vec2 at = q.xz + d.xz / max(d.y, 0.12) * 1.2;
  vec2 uv = vec2(at.x / 7.0 + 0.62, (at.y + 2.4) / 7.0 + 0.5);
  uv += 0.0035 * vec2(sin(sway * 1.1 + uv.y * 17.0), cos(sway * 0.8 + uv.x * 21.0)) + 0.004 * sin(sway * 0.37);
  return texture2D(leaves, uv, blur);
}
float sunAt(vec3 p, vec3 s) {
  float t = toRoof(p, s);
  vec3 q = p + s * t;
  float on = pane(q, 0.004 + 0.0046 * t);
  if (on < 0.001) return 0.0;
  float tie = p.y < ${f(EAVE)} ? p.z + s.z * (${f(EAVE)} - p.y) / s.y : 9.0;
  for (int k = 0; k < 3; k++) on *= smoothstep(0.004, 0.034, abs(tie - (${f(TRUSS[0])} - 1.45 * float(k))));
  return on * (1.0 - 0.94 * smoothstep(0.5, 1.7, t) * bough(q, s, 1.4).a);
}
vec3 skyTo(vec3 d) {
  vec2 q = d.xz / (max(d.y, 0.0) + 0.16);
  vec3 air = mix(vec3(0.62, 0.135, 0.02), vec3(0.17, 0.028, 0.01), smoothstep(0.2, 0.9, d.y));
  float n = cloud(q * 1.15 + sway * 0.006);
  float lit = cloud(q * 1.15 + sway * 0.006 + vec2(-0.32, 0.26));
  vec3 puff = mix(vec3(0.24, 0.05, 0.035), vec3(0.95, 0.36, 0.1), clamp(0.5 + 2.6 * (n - lit), 0.0, 1.0));
  air = mix(air, puff, smoothstep(0.38, 0.62, n) * 0.92);
  float a = max(dot(d, ${v3(SUNS[0])}), 0.0), b = max(dot(d, ${v3(SUNS[1])}), 0.0);
  air += vec3(1.3, 0.5, 0.11) * pow(a, 60.0) + vec3(30.0, 22.0, 12.0) * smoothstep(0.9986, 0.9991, a);
  return air + vec3(12.0, 5.0, 2.0) * smoothstep(0.9994, 0.9997, b);
}
// Up through the glass at q: the sky, and the boughs before it.
vec3 through(vec3 q, vec3 d, float blur) {
  vec4 leaf = bough(q, d, blur);
  vec3 lit = leaf.rgb;
  return mix(skyTo(d), lit * lit * vec3(0.5, 0.3, 0.2), min(1.0, leaf.a * 1.1));
}
`;

const SUN = '#FF8A2E';

export function build(ctx) {
  const { room, c, half, deep, tall, plain } = ctx;
  const long = deep - FRONT;
  const lamps = [[-1.05, 2.5, TRUSS[1]], [1.05, 2.5, TRUSS[1]], [-1.05, 2.5, TRUSS[2]], [1.05, 2.5, TRUSS[2]]];
  const light = lighting(ctx, {
    lamps: lamps.map((at, k) => ({ at, color: '#FFE0B4', power: k < 2 ? 0.95 : 1.05, reach: 1.15 })),
    sky: '#34303C', bounce: '#38261A',
  });
  const ballAt = new THREE.Vector3(half - 0.2, BALL, -deep + 0.16);
  const leaves = leafPicture(plain);
  leaves.wrapS = leaves.wrapT = THREE.MirroredRepeatWrapping;
  const own = { leaves: { value: leaves }, sway: { value: 0 }, ballAt: { value: ballAt }, sunTint: { value: new THREE.Color(SUN) } };
  const ROOF = roofShader(half, tall, plain);
  // The suns on a material, and the ball's shade, before the lamps are laid on it.
  const lit = (material, more = '', funcs = '', uniforms = {}, name = more ? 'floor ' : '') => {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, own, uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + ROOF + 'uniform vec3 ballAt;\nuniform vec3 sunTint;\n' + funcs)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 nRoom = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 toBall = ballAt - vInRoom;
  float near2 = max(dot(toBall, toBall), 6e-4);
  float hid = 5.0 * ${f(BALL * BALL)} / near2 * max(dot(nRoom, toBall / sqrt(near2)), 0.0);
  if (nRoom.y > 0.8 && toBall.y > 0.0) hid += 0.62 / (1.0 + 2.2 * toBall.y) * exp(-dot(toBall.xz, toBall.xz) / (0.0011 + 0.004 * toBall.y));
  diffuseColor.rgb *= 1.0 - min(hid, 0.8);
  ${more}
  vec3 S1 = ${v3(SUNS[0])}, S2 = ${v3(SUNS[1])};
  float d1 = dot(nRoom, S1), d2 = dot(nRoom, S2);
  vec3 sun = vec3(0.0);
  if (d1 > 0.0) sun += sunTint * 2.7 * d1 * sunAt(vInRoom + nRoom * 0.004, S1);
  if (d2 > 0.0) sun += sunTint * vec3(0.8, 0.42, 0.3) * 1.1 * d2 * sunAt(vInRoom + nRoom * 0.004, S2);
  totalEmissiveRadiance += diffuseColor.rgb * (1.0 - 0.6 * metalnessFactor) * sun;
}`);
    };
    material.customProgramCacheKey = () => 'court ' + name + key;
    return light(material);
  };
  const paint = (color, how = {}) => std(color, { flat: false, rough: 0.6, ...how });

  // What it is made of.
  const bump = bumpPicture();
  const wallOf = (map) => {
    const m = paint('#FFFFFF', { rough: 0.72 });
    m.map = map;
    m.bumpMap = bump;
    m.bumpScale = 1.2;
    return m;
  };
  const farMap = farPicture(half, tall);
  const leftMap = sidePicture(long, true, 3);
  const rightMap = sidePicture(long, false, 5);
  // The red lines again as the walls are drawn, so they stay sharp close to, and the plaster's grain.
  const lined = (height, along) => `
  float px = fwidth(vInRoom.y) + fwidth(${along});
  float edge = 0.003 * (noise(vec2(${along} * 38.0, 1.0)) - 0.5) + 0.0016 * (noise(vec2(${along} * 190.0, 4.0)) - 0.5);
  float chip = smoothstep(0.76, 0.8, noise(vec2(${along} * 26.0, vInRoom.y * 95.0)));
  float brushed = 0.82 + 0.3 * noise(vec2(${along} * 7.0, vInRoom.y * 420.0));
  float off = ${height};
  diffuseColor.rgb *= 0.93 + 0.1 * noise(vec2(${along}, vInRoom.y) * 150.0) + 0.05 * noise(vec2(${along}, vInRoom.y) * 31.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.02, 0.012) * brushed, (1.0 - smoothstep(0.0255 - px, 0.0255 + px, off + edge)) * (1.0 - chip));
`;
  const sloped = lined(`abs(vInRoom.y - mix(${f(out)}, ${f(outBy)}, (vInRoom.z + ${f(deep)}) / ${f(long)}))`, 'vInRoom.z');
  const farWall = lit(wallOf(farMap), lined(`min(abs(vInRoom.y - ${f(serve)}), abs(vInRoom.y - ${f(out)}))`, 'vInRoom.x'), '', {}, 'far ');
  const leftWall = lit(wallOf(leftMap), sloped, '', {}, 'side ');
  const rightWall = lit(wallOf(rightMap), sloped, '', {}, 'side ');
  const oakMap = tiling(oakPicture(), 0.8, 1.6);
  const wood = (color, rough = 0.42) => {
    const m = paint(color, { rough });
    m.map = oakMap;
    m.bumpMap = oakMap;
    m.bumpScale = 0.5;
    return lit(m);
  };
  const oak = wood('#A28452');
  const oakDark = wood('#725838', 0.36);
  const boards = wood('#AE9464', 0.6);
  const brass = lit(metal(paint('#E8BC5C', { rough: 0.27, metal: 0.55, emissive: '#2E1C06' }), { bare: '#FFE8A8', grime: 0.3 }));
  const iron = lit(paint('#24382E', { rough: 0.4, metal: 0.25, emissive: '#0A1410' }));
  const steel = lit(paint('#B8BCB8', { rough: 0.25, metal: 0.8 }));
  const red = lit(paint('#B02418', { rough: 0.38 }));
  const enamel = lit(paint('#1E4A38', { rough: 0.2, emissive: '#04100A' }));
  const white = lit(paint('#F2EADA', { rough: 0.35, emissive: '#6A5030' }));
  const hide = lit(leather(paint('#6A3A20', { rough: 0.55 })));
  const black = lit(paint('#1C1A1C', { rough: 0.5, emissive: '#080706' }));
  const ash = wood('#E8C48C', 0.3);
  const coralSkin = paint('#F0D8B0', { rough: 0.9, emissive: '#2A1A0E' });
  coralSkin.map = ctx.mats.coral.map;
  coralSkin.bumpMap = ctx.mats.coral.map;
  coralSkin.bumpScale = 1.4;
  const coral = lit(bone(coralSkin));

  // The floor, which mirrors the room: what a look off it meets is worked out from the room's own
  // shape and pictures, so the mirror needs no second drawing of the room.
  const mapleMap = tiling(maplePicture(), half);
  const floorOf = () => {
    const m = paint('#FFFFFF', { rough: 0.8 });       // its gloss is worked out below, not by the lamps
    m.map = mapleMap;
    const short = -deep + 0.56 * long;
    return lit(m, `
  // Its red lines, worn thinnest where feet turn.
  float worn = 0.72 + 0.28 * noise(vInRoom.xz * 23.0) - 0.4 * smoothstep(0.62, 0.8, noise(vInRoom.xz * 5.0));
  vec2 at = vInRoom.xz;
  float px = fwidth(at.x) + fwidth(at.y);
  float mark = 1.0 - smoothstep(0.025 - px, 0.025 + px, abs(at.y - (${f(short)})));
  if (at.y > ${f(short)}) mark = max(mark, 1.0 - smoothstep(0.025 - px, 0.025 + px, abs(at.x)));
  vec2 boxed = vec2(abs(abs(at.x) - ${f(half - 1.15)}), at.y - ${f(short)});
  if (boxed.y > 0.0 && boxed.y < 1.15) mark = max(mark, 1.0 - smoothstep(0.025 - px, 0.025 + px, boxed.x));
  if (abs(at.x) > ${f(half - 1.175)}) mark = max(mark, 1.0 - smoothstep(0.025 - px, 0.025 + px, abs(boxed.y - 1.15)));
  diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.78, 0.7, 0.56), vec3(0.36, 0.02, 0.012), mark * worn);
  // The mirror: each strip lies a hair off level, so it breaks what it shows.
  float strip = floor((at.x + ${f(half)}) / ${f(half / mapleStrips)});
  vec3 up = normalize(vec3((grain(vec2(strip, 3.0)) - 0.5) * 0.007 + (noise(at * vec2(60.0, 4.0)) - 0.5) * 0.004, 1.0, (noise(at * vec2(9.0, 2.0) + strip) - 0.5) * 0.006));
  vec3 cam = (toRoom * vec4(cameraPosition, 1.0)).xyz;
  vec3 look = normalize(vInRoom - cam);
  vec3 way = reflect(look, up);
  way.y = max(way.y, 0.01);
  float tx = way.x > 0.0 ? (HALF - at.x) / max(way.x, 1e-4) : (-HALF - at.x) / min(way.x, -1e-4);
  float tz = way.z > 0.0 ? (-0.5 - at.y) / max(way.z, 1e-4) : (${f(-deep)} - at.y) / min(way.z, -1e-4);
  float tr = toRoof(vInRoom, way);
  float t = min(tr, min(tx, tz));
  vec3 q = vInRoom + way * t;
  float soft = 1.0 + t * 0.9;
  vec3 seen;
  if (tr <= min(tx, tz)) {
    float open = pane(q, 0.01 + 0.012 * t);
    seen = mix(vec3(0.09, 0.05, 0.026), min(through(q, way, soft), vec3(5.0)), open);
  } else if (tx < tz) {
    float u = way.x > 0.0 ? (q.z + ${f(deep)}) / ${f(long)} : (-0.5 - q.z) / ${f(long)};
    seen = (way.x > 0.0 ? texture2D(rightMap, vec2(u, q.y / ${f(EAVE)}), soft).rgb : texture2D(leftMap, vec2(u, q.y / ${f(EAVE)}), soft).rgb) * onWall(q, vec3(-sign(way.x), 0.0, 0.0));
  } else if (way.z < 0.0) {
    seen = texture2D(farMap, vec2(q.x / (2.0 * HALF) + 0.5, q.y / RIDGE), soft).rgb * onWall(q, vec3(0.0, 0.0, 1.0));
  } else {
    float doorway = step(abs(q.x), 0.55) * step(q.y, 2.2);
    float over = smoothstep(2.35, 2.45, q.y);
    seen = mix(mix(vec3(0.2, 0.085, 0.035) * onWall(q, vec3(0.0, 0.0, -1.0)), vec3(0.11, 0.045, 0.02), doorway), vec3(0.2, 0.09, 0.03), over);
  }
  for (int k = 0; k < 4; k++) {
    vec3 to = lampAt[k] - vInRoom;
    float s = dot(to, way);
    float off = length(to - way * s);
    if (s > 0.0 && s < t + 0.4) seen += vec3(3.2, 2.1, 1.05) * exp(-off * off / 0.007) + vec3(0.4, 0.22, 0.08) * exp(-off * off / 0.06);
  }
  vec3 ballWay = ballAt - vInRoom;
  float bs = dot(ballWay, way);
  if (bs > 0.0) seen *= smoothstep(0.7, 1.15, length(ballWay - way * bs) / ${f(BALL)});
  float graze = 1.0 - max(dot(-look, up), 0.0);
  float shine = (0.42 + 0.5 * pow(graze, 2.2)) * (0.86 + 0.14 * noise(at * 2.3)) * (1.0 - 0.3 * mark);
  diffuseColor.rgb *= 1.0 - 0.8 * shine;
  totalEmissiveRadiance += seen * shine;
`, `
uniform sampler2D farMap;
uniform sampler2D leftMap;
uniform sampler2D rightMap;
// The light on a wall at q, roughly as the wall itself has it.
vec3 onWall(vec3 q, vec3 n) {
  vec3 got = mix(bounce, sky, 0.5);
  for (int k = 0; k < 4; k++) {
    vec3 to = lampAt[k] - q;
    float d = length(to);
    got += lampTint[k] * max(dot(n, to / d) * 0.8 + 0.2, 0.0) / (1.0 + d * d / (lampReach[k] * lampReach[k]) * 3.0);
  }
  float s = dot(n, ${v3(SUNS[0])});
  if (s > 0.0) got += sunTint * 2.7 * s * sunAt(q, ${v3(SUNS[0])});
  return got;
}
`, { farMap: { value: farMap }, leftMap: { value: leftMap }, rightMap: { value: rightMap } });
  };
  const floor = floorOf();

  const pile = heap(room);
  const box = (m, w, h, d, at, turn) => {
    const g = new THREE.BoxGeometry(w, h, d);
    // uv in metres, the grain along the longest side.
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    const s = scatter(at[0] * 7 + at[1] * 13 + at[2] * 3) * 3;
    for (let i = 0; i < uv.count; i += 1) {
      const across = Math.abs(n.getX(i)) > 0.5 ? [p.getZ(i), p.getY(i)] : Math.abs(n.getY(i)) > 0.5 ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
      const turned = Math.abs(n.getX(i)) > 0.5 ? d > h : Math.abs(n.getY(i)) > 0.5 ? w > d : w > h;
      uv.setXY(i, (turned ? across[1] : across[0]) + s, (turned ? across[0] : across[1]) + s * 1.7);
    }
    pile.put(m, g, at, turn);
  };
  // A turned part, its profile from either end; `inside` for a face that looks in, as a shade's lining.
  const turned = (m, profile, at, turn, sides = 10, inside = false) => {
    const up = profile[0][1] <= profile[profile.length - 1][1];
    pile.put(m, new THREE.LatheGeometry((up === inside ? [...profile].reverse() : profile).map(([r, y]) => new THREE.Vector2(r, y)), sides), at, turn);
  };
  const bar = (m, a, b, r, sides = 6) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
    const way = to.clone().sub(from);
    const g = new THREE.CylinderGeometry(r, r, way.length(), sides, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
    pile.put(m, g, from.add(to).multiplyScalar(0.5).toArray());
  };
  const bent = (m, points, r, segs = 12, sides = 5, closed = false) => pile.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), segs, r, sides, closed), [0, 0, 0]);
  // A fielded panel, bevelled up from its frame, facing +z.
  const fielded = (m, w, h, at, turn) => {
    const e = 0.045, z = 0.016;
    const P = [[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], [-w / 2 + e, -h / 2 + e, z], [w / 2 - e, -h / 2 + e, z], [w / 2 - e, h / 2 - e, z], [-w / 2 + e, h / 2 - e, z]];
    const position = [], uv = [];
    const s = scatter(at[0] * 9 + at[1] * 5 + w) * 4;
    for (const [a, b, d, g] of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]) for (const i of [a, b, d, a, d, g]) {
      position.push(...P[i]);
      uv.push(P[i][0] + s, P[i][1] + s);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    pile.put(m, geo, at, turn);
  };

  // Floor, walls, the far gable.
  pile.put(floor, panel(c.w, FRONT).rotateX(-Math.PI / 2), [0, FLOOR_UP, -FRONT / 2]);
  pile.put(floor, panel(half * 2, long).rotateX(-Math.PI / 2), [0, FLOOR_UP, -(FRONT + deep) / 2]);
  const side = (m, s) => pile.put(m, new THREE.PlaneGeometry(long, EAVE).rotateY((-s * Math.PI) / 2), [s * half, EAVE / 2, -(FRONT + deep) / 2]);
  side(leftWall, -1);
  side(rightWall, 1);
  const gable = new THREE.BufferGeometry();
  const five = [[-half, 0], [half, 0], [half, EAVE], [0, tall], [-half, EAVE]];
  const corners = [0, 1, 2, 0, 2, 3, 0, 3, 4].map((k) => five[k]);
  gable.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [x, y, 0]), 3));
  gable.setAttribute('normal', new THREE.Float32BufferAttribute(corners.flatMap(() => [0, 0, 1]), 3));
  gable.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [x / (2 * half) + 0.5, y / tall]), 2));
  pile.put(farWall, gable, [0, 0, -deep]);
  // The tin: a sheet of dented metal, a red batten along its top.
  const dented = canvasTex(1024, 96, (pen, w, h) => {
    const g = pen.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#8C2A1C');
    g.addColorStop(1, '#5E1C14');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 260; k += 1) {
      const x = scatter(k * 3.1) * w, y = scatter(k * 5.3) * h, s = 1 + scatter(k * 7) ** 2 * 5;
      pen.fillStyle = [rgb(30, 14, 10, 0.5), rgb(212, 120, 84, 0.28), rgb(196, 176, 150, 0.5)][k % 3];
      pen.beginPath();
      pen.ellipse(x, y, s * (1 + scatter(k) * 2), s * 0.6, scatter(k * 2) - 0.5, 0, TAU);
      pen.fill();
    }
    for (let k = 0; k <= 8; k += 1) {                 // the seams between its sheets
      pen.fillStyle = rgb(24, 8, 6, 0.8);
      pen.fillRect((k / 8) * w - 1.5, 0, 3, h);
      pen.fillStyle = rgb(230, 130, 90, 0.4);
      pen.fillRect((k / 8) * w + 2, 0, 1.5, h);
    }
  });
  const sheet = paint('#FFFFFF', { rough: 0.34, metal: 0.1 });
  sheet.map = dented;
  sheet.bumpMap = dented;
  sheet.bumpScale = 1;
  pile.put(lit(sheet), new THREE.PlaneGeometry(half * 2, TIN - 0.05), [0, (TIN - 0.05) / 2, -deep + 0.03]);
  pile.put(red, new THREE.CylinderGeometry(0.034, 0.034, half * 2, 10, 1).rotateZ(Math.PI / 2), [0, TIN - 0.028, -deep + 0.026]);
  for (let k = 0; k <= 12; k += 1) turned(brass, [[0, 0.008], [0.009, 0.005], [0.012, 0]], [-half + 0.12 + (k * (2 * half - 0.24)) / 12, 0.06, -deep + 0.032], [Math.PI / 2, 0, 0], 6);

  // The roof: boards at the eaves and along the ridge, panes between, iron bars, three trusses.
  const pitch = Math.atan2(tall - EAVE, half);
  const slope = Math.hypot(half, tall - EAVE);
  const under = (s, v, z, off = 0) => [s * v * half - s * Math.sin(pitch) * off, tall - v * (tall - EAVE) - Math.cos(pitch) * off, z];
  const glass = new THREE.ShaderMaterial({
    uniforms: { ...own, toRoom: { value: ctx.toRoom } },
    vertexShader: 'uniform mat4 toRoom; varying vec3 vAt; varying vec3 vCam; void main() { vAt = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; vCam = (toRoom * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vAt; varying vec3 vCam;\n' + ROOF + `void main() {
      vec3 d = normalize(vAt - vCam);
      d.y = max(d.y, 0.02);
      vec3 seen = through(vAt, d, -0.5);
      // Old glass: soot in the corners of the panes, a ripple of rain.
      float u = abs(fract((${f(GLASS.z0)} - vAt.z) / ${f(GLASS.bar)} + 0.5) - 0.5) * 2.0;
      float soot = (1.0 - smoothstep(0.05, 0.5, u)) * (0.35 + 0.5 * noise(vAt.xz * 14.0)) + 0.16 * noise(vAt.xz * vec2(5.0, 40.0));
      gl_FragColor = vec4(mix(seen, vec3(0.12, 0.05, 0.02), clamp(soot, 0.0, 0.7)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const sheetOn = (m, s, v0, v1, z0, z1, off = 0) => {
    const a = under(s, v0, z0, off), b = under(s, v1, z0, off), d = under(s, v1, z1, off), e = under(s, v0, z1, off);
    const order = s > 0 ? [a, d, b, a, e, d] : [a, b, d, a, d, e];
    const across = (p) => [Math.abs(p[0]) / Math.cos(pitch), -p[2]];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(order.flat(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap(across), 2));
    g.computeVertexNormals();
    pile.put(m, g, [0, 0, 0]);
  };
  for (const s of [-1, 1]) {
    sheetOn(glass, s, GLASS.v0, GLASS.v1, GLASS.z0, GLASS.z1);
    sheetOn(boards, s, GLASS.v1, 1, -FRONT, -deep, 0.02);
    sheetOn(boards, s, 0, GLASS.v0, -FRONT, -deep, 0.02);
    sheetOn(boards, s, GLASS.v0, GLASS.v1, -FRONT, GLASS.z0, 0.02);
    sheetOn(boards, s, GLASS.v0, GLASS.v1, GLASS.z1, -deep, 0.02);
    const lean = [0, 0, -s * pitch];
    for (const v of [GLASS.v0, (GLASS.v0 + GLASS.v1) / 2, GLASS.v1]) box(iron, 0.034, v === GLASS.v1 ? 0.09 : 0.045, long, under(s, v, -(FRONT + deep) / 2, 0.02), lean);
    for (let z = GLASS.z0; z > GLASS.z1 - 0.01; z -= GLASS.bar) box(iron, (GLASS.v1 - GLASS.v0) * slope, 0.04, 0.024, under(s, (GLASS.v0 + GLASS.v1) / 2, z, 0.014), lean);
    for (let k = 1; k < 5; k += 1) box(oakDark, 0.004, 0.012, long, under(s, GLASS.v1 + (k * (1 - GLASS.v1)) / 5, -(FRONT + deep) / 2, 0.022), lean);
    // The eaves: a deep oak cornice with a lip.
    box(oak, 0.07, 0.13, long, [s * (half - 0.035), EAVE - 0.02, -(FRONT + deep) / 2]);
    box(oak, 0.1, 0.03, long, [s * (half - 0.05), EAVE + 0.055, -(FRONT + deep) / 2]);
    box(oakDark, 0.022, 0.11, long, [s * (half - 0.011), 0.055, -(FRONT + deep) / 2]);
    // Along the far gable.
    box(oak, slope, 0.09, 0.05, under(s, 0.5, -deep + 0.025, 0.06), lean);
  }
  for (const z of TRUSS) {
    for (const s of [-1, 1]) {
      const lean = [0, 0, -s * pitch];
      box(iron, slope, 0.018, 0.075, under(s, 0.5, z, 0.075), lean);
      box(iron, slope, 0.07, 0.014, under(s, 0.5, z, 0.05), lean);
      // A pierced bracket where it stands on the wall, and the rivets that hold it.
      bent(iron, [[s * (half - 0.05), EAVE - 0.55, z], [s * (half - 0.09), EAVE - 0.28, z], [s * (half - 0.26), EAVE - 0.08, z], [s * (half - 0.56), EAVE + 0.1, z]], 0.017, 10, 5);
      pile.put(iron, new THREE.TorusGeometry(0.066, 0.011, 5, 12), [s * (half - 0.135), EAVE - 0.115, z]);
      box(iron, 0.024, 0.66, 0.07, [s * (half - 0.03), EAVE - 0.32, z]);
      for (const y of [-0.5]) turned(brass, [[0, 0.01], [0.011, 0.006], [0.014, 0]], [s * (half - 0.042), EAVE + y, z], [0, 0, (s * Math.PI) / 2], 6);
    }
    bar(iron, [-half + 0.04, EAVE, z], [half - 0.04, EAVE, z], 0.013);
    bar(iron, [0, EAVE, z], [0, tall - 0.05, z], 0.011);
    turned(brass, [[0.013, -0.1], [0.026, -0.085], [0.026, -0.05], [0.018, -0.03], [0.018, 0.03], [0.026, 0.05], [0.026, 0.085], [0.013, 0.1]], [0, EAVE, z], [0, 0, Math.PI / 2], 8);
  }

  // Four lamps in cages, green enamel over white, hung from the trusses' ties.
  const bulb = basic('#FFE9B8');
  bulb.color.multiplyScalar(1.6);
  for (const [k, [x, y, z]] of lamps.entries()) {
    const top = y + 0.2;
    bar(iron, [x, top, z], [x, EAVE, z], 0.009);
    turned(brass, [[0.02, 0.11], [0.034, 0.09], [0.036, 0.02], [0.028, 0]], [x, top - 0.05, z], undefined, 10);
    turned(enamel, [[0.03, 0.075], [0.06, 0.07], [0.15, 0.03], [0.2, -0.02], [0.206, -0.03]], [x, top - 0.05, z], undefined, 18);
    turned(white, [[0.204, -0.03], [0.198, -0.022], [0.148, 0.024], [0.06, 0.06], [0, 0.066]], [x, top - 0.05, z], undefined, 18, true);
    pile.put(bulb, new THREE.SphereGeometry(0.048, 10, 8), [x, top - 0.1, z], [0, 0, 0], [1, 1.25, 1]);
    for (let j = 0; j < 6; j += 1) {
      const a = (j / 6) * Math.PI * 2 + k;
      const at = (r, dy) => [x + Math.cos(a) * r, top + dy, z + Math.sin(a) * r];
      bent(iron, [at(0.12, -0.03), at(0.125, -0.1), at(0.1, -0.17), at(0.012, -0.21)], 0.0035, 6, 3);
    }
    for (const [r, dy] of [[0.126, -0.09], [0.098, -0.17]]) pile.put(iron, new THREE.TorusGeometry(r, 0.0035, 3, 16).rotateX(Math.PI / 2), [x, top + dy, z]);
  }

  // Roundels let into the wedge between each side wall's line and the eaves, smaller the further off.
  const lensMap = canvasTex(256, 256, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [at, ink] of [[0, '#FFF4D0'], [0.3, '#FFD890'], [0.7, '#E89A44'], [1, '#8E4C18']]) g.addColorStop(at, ink);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (const r of [0.14, 0.24, 0.34, 0.43]) {
      pen.strokeStyle = rgb(120, 60, 16, 0.5);
      pen.lineWidth = 4;
      pen.beginPath();
      pen.arc(w / 2, h / 2, w * r, 0, TAU);
      pen.stroke();
      pen.strokeStyle = rgb(255, 246, 214, 0.5);
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(w / 2, h / 2, w * r + 4, 0, TAU);
      pen.stroke();
    }
  });
  const lens = basic('#FFFFFF');
  lens.map = lensMap;
  // A roundel's rim, its face the same black fins as the ship's other roundels.
  const fins = paint('#FFFFFF', { rough: 0.36, metal: 0.35, emissive: '#6A4A24' });
  fins.map = fins.bumpMap = fins.emissiveMap = ctx.mats.fins.map;
  fins.bumpScale = 2;
  const finned = lit(fins);
  const rim = (r, at, s) => {                         // r is the lens's own radius
    const g = new THREE.LatheGeometry([[r * 1.62, 0], [r * 1.56, 0.03], [r * 1.02, 0.034], [r * 0.99, 0.004]].map(([a, y]) => new THREE.Vector2(a, y)), 16);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + (0.29 * p.getX(i)) / r, 0.5 + (0.29 * p.getZ(i)) / r);
    pile.put(finned, g, at, [0, 0, (s * Math.PI) / 2]);
  };
  for (const s of [-1, 1]) {
    let z = -0.98;
    while (z > -deep + 0.2) {
      const line = outBy + ((out - outBy) * (-FRONT - z)) / long + 0.05;
      const r = ((EAVE - 0.09 - line) / 2) * 0.8;
      if (r < 0.055) break;
      const at = [s * half, (EAVE - 0.09 + line) / 2, z];
      rim(r * 0.66, at, s);
      pile.put(lens, new THREE.CircleGeometry(r * 0.67, 18).rotateY((-s * Math.PI) / 2), [s * (half - 0.006), at[1], z]);
      z -= r * 2.02 + 0.05;
    }
  }

  // The door's wall: oak to over the door's head, panelled; the gallery over it behind its rail.
  const face = -FRONT;
  const back = [0, Math.PI, 0];
  const high = 2.36;
  const flat = (m, x0, x1, y0, y1, z = face) => pile.put(m, panel(x1 - x0, y1 - y0).rotateY(Math.PI), [(x0 + x1) / 2, (y0 + y1) / 2, z]);
  for (const s of [-1, 1]) {
    const x0 = c.w / 2, x1 = half;
    flat(oakDark, s > 0 ? x0 : -x1, s > 0 ? x1 : -x0, 0, high);
    pile.put(oakDark, panel(FRONT, c.t).rotateY((-s * Math.PI) / 2), [(s * c.w) / 2, c.t / 2, -FRONT / 2]);
    // The doorway's architrave.
    box(oak, 0.1, c.t + 0.1, 0.045, [s * (c.w / 2 + 0.05), (c.t + 0.1) / 2, face - 0.0225]);
    // Stiles, rails and panels.
    const wide = (x1 - x0 - 0.1) / 3;
    for (let k = 0; k < 3; k += 1) {
      const x = s * (x0 + 0.1 + (k + 0.5) * wide);
      for (const [y0, y1] of [[0.2, 0.88], [0.98, 2.18]]) fielded(oak, wide - 0.09, y1 - y0, [x, (y0 + y1) / 2, face - 0.006], back);
      box(oak, 0.09, high, 0.022, [s * (x0 + 0.1 + (k + 1) * wide), high / 2, face - 0.011]);
    }
    for (const [y, t] of [[0.1, 0.2], [0.93, 0.1], [2.27, 0.18]]) box(oak, x1 - x0 - 0.1, t, 0.024, [(s * (x0 + 0.1 + x1)) / 2, y, face - 0.012]);
    box(oakDark, x1 - x0, 0.15, 0.04, [(s * (x0 + x1)) / 2, 0.075, face - 0.02]);
  }
  pile.put(oakDark, panel(c.w, FRONT).rotateX(Math.PI / 2), [0, c.t, -FRONT / 2]);
  flat(oak, -c.w / 2, c.w / 2, c.t, high);
  box(oak, c.w + 0.2, 0.1, 0.045, [0, c.t + 0.05, face - 0.0225]);
  // The gallery's floor edge, moulded, its balusters and its brass-capped rail.
  box(oak, half * 2, 0.11, 0.1, [0, high + 0.02, face - 0.05]);
  box(oakDark, half * 2, 0.03, 0.13, [0, high + 0.085, face - 0.065]);
  const rail = high + 0.52;
  for (let k = 0; k < 17; k += 1) turned(oak, [[0.018, 0], [0.018, 0.05], [0.011, 0.07], [0.021, 0.16], [0.016, 0.24], [0.009, 0.31], [0.018, 0.34], [0.018, 0.4]], [-half + 0.27 + (k * (2 * half - 0.54)) / 16, high + 0.1, face - 0.06], undefined, 7);
  box(oak, half * 2, 0.045, 0.075, [0, rail, face - 0.06]);
  bar(brass, [-half, rail + 0.04, face - 0.06], [half, rail + 0.04, face - 0.06], 0.018, 8);
  const gallery = vista(half * 2, tall - high, galleryPicture(), { beyond: 2.2, size: [7, 2.9], at: [0, 0.55], tint: '#C89468' });
  const span = new THREE.Shape([[-half, 0], [half, 0], [half, EAVE - high], [0, tall - high], [-half, EAVE - high]].map(([x, y]) => new THREE.Vector2(x, y - (tall - high) / 2)));
  gallery.geometry = new THREE.ShapeGeometry(span);
  gallery.position.set(0, (tall + high) / 2, face - 0.004);
  gallery.rotation.y = Math.PI;
  room.add(gallery);
  // Coral has grown up through both corners by the door, as it does in the rest of the ship.
  for (const s of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3([[2.2, 0, -0.6], [2.17, 0.8, -0.63], [2.19, 1.7, -0.6], [2.14, 2.5, -0.62], [1.98, 3.1, -0.62], [1.55, 3.42, -0.6], [0.9, 3.66, -0.57]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    const segs = 26, sides = 9;
    const tubeGeo = new THREE.TubeGeometry(line, segs, 1, sides);
    const p = tubeGeo.attributes.position, uv = tubeGeo.attributes.uv;
    const mid = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= segs; i += 1) for (let j = 0; j <= sides; j += 1) {
      const n = i * (sides + 1) + j, u = i / segs, a = (j / sides) * TAU;
      line.getPointAt(u, mid);
      const r = (0.125 - 0.075 * u) * (1 + 0.5 * (1 - u) ** 9) * (1 + 0.13 * Math.sin(a * 3 + u * 9 + s) + 0.08 * Math.sin(u * 47 + s) + 0.07 * Math.sin(a * 5 - u * 21));
      v.fromBufferAttribute(p, n).sub(mid).multiplyScalar(r).add(mid);
      p.setXYZ(n, v.x, v.y, v.z);
      uv.setXY(n, (j / sides) * 3, u * 14);
    }
    tubeGeo.computeVertexNormals();
    pile.put(coral, tubeGeo, [0, 0, 0]);
  }

  // Right of the door: pegs, and rackets of five ages.
  const pegs = { y: 1.78, z: face - 0.03 };
  box(oak, 1.5, 0.09, 0.03, [1.42, pegs.y + 0.02, face - 0.036]);
  const strings = basic('#FFFFFF', { opacity: 1, depthWrite: false, side: THREE.DoubleSide });
  strings.map = stringsPicture();
  const cords = (color) => {
    const m = lit(std(color, { flat: false, rough: 0.5, opacity: 1, side: THREE.DoubleSide }));
    m.map = strings.map;
    m.depthWrite = false;
    return m;
  };
  const gut = cords('#E8D4A0');
  const nylon = cords('#F4F4F0');
  const hard = cords('#8AE8FF');
  hard.emissive.set('#2AA8E8');
  hard.emissiveMap = strings.map;
  const RACKETS = [
    { x: 0.82, a: 0.105, b: 0.13, shaft: 0.36, skew: 0.02, frame: ash, r: 0.0105, grip: hide, gut, tilt: 0.05 },
    { x: 1.12, a: 0.095, b: 0.105, shaft: 0.42, skew: 0, frame: oakDark, r: 0.009, grip: hide, gut, tilt: -0.03 },
    { x: 1.4, a: 0.1, b: 0.12, shaft: 0.34, skew: 0, frame: steel, r: 0.006, grip: black, gut: nylon, fork: 0.12, tilt: 0.03 },
    { x: 1.7, a: 0.09, b: 0.17, shaft: 0.3, skew: 0, frame: red, r: 0.0075, grip: black, gut: nylon, fork: 0.1, tilt: -0.06 },
    { x: 2.0, a: 0.092, b: 0.12, shaft: 0.36, skew: 0, frame: brass, r: 0.007, grip: black, gut: hard, fork: 0.09, tilt: 0.02 },
  ];
  const blot = shadows(room);
  const smudges = heap(room);
  const dark = basic('#FFFFFF', { opacity: 0.62, depthWrite: false });
  dark.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [at, a] of [[0, 0.9], [0.5, 0.55], [1, 0]]) g.addColorStop(at, rgb(14, 6, 2, a));
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  // The soft dark behind a thing on the door's wall.
  const behind = (x, y, w, h, z = face - 0.026) => smudges.put(dark, new THREE.PlaneGeometry(w, h), [x, y, z], back);
  for (const k of RACKETS) {
    // Hung head up by the throat, its grip down.
    const z = face - 0.075;
    const cos = Math.cos(k.tilt), sin = Math.sin(k.tilt);
    const top = pegs.y - 0.02;
    const at = (x, y, dz = 0) => [k.x + x * cos - y * sin, top + x * sin + y * cos, z + dz];
    const ringed = Array.from({ length: 14 }, (_, j) => {
      const a = (j / 14) * TAU;
      return at(Math.cos(a) * k.a * (1 + k.skew * Math.sin(a)), 0.035 + k.b + Math.sin(a) * k.b);
    });
    bent(k.frame, ringed, k.r, 28, 5, true);
    pile.put(k.gut, new THREE.CircleGeometry(1, 18), at(0, 0.035 + k.b), [0, 0, k.tilt], [k.a * 0.98, k.b * 0.98, 1]);
    if (k.fork) for (const s of [-1, 1]) bent(k.frame, [at(s * k.a * 0.62, 0.06), at(s * 0.02, -0.03), at(s * 0.008, -k.fork)], k.r, 6, 5);
    bar(k.frame, at(0, k.fork ? -0.03 : 0.035), at(0, -k.shaft), k.fork ? 0.0085 : 0.0095, 7);
    const grip = [];
    for (let j = 0; j <= 9; j += 1) grip.push([0.0145 + (j % 2 ? 0.0016 : 0), -0.2 + j * 0.0215]);
    turned(k.grip, [[0, -0.212], [0.019, -0.21], [0.019, -0.2], ...grip, [0.0095, 0.0]], at(0, -k.shaft + 0.02), [0, 0, k.tilt], 8);
    turned(brass, [[0.011, 0], [0.007, 0.012], [0.007, 0.075], [0.014, 0.08], [0.014, 0.09], [0, 0.094]], [k.x + (k.fork ? 0 : 0.026), pegs.y, face - 0.05], [-Math.PI / 2, 0, 0], 8);
    behind(k.x + 0.03, top + k.b - 0.02, k.a * 2.9, k.b * 2.8);
    behind(k.x + 0.03, top - k.shaft * 0.75, 0.1, k.shaft * 1.5);
  }

  // The bench under them: slats on turned legs, and what players leave on it.
  const seat = 0.46;
  for (const z of [-0.6, -0.69, -0.78, -0.87]) box(oak, 1.42, 0.026, 0.078, [1.42, seat, z]);
  box(oakDark, 1.34, 0.06, 0.02, [1.42, seat - 0.042, -0.88]);
  for (const x of [0.8, 1.42, 2.04]) {
    for (const z of [-0.6, -0.86]) turned(oakDark, [[0.02, 0], [0.026, 0.02], [0.018, 0.06], [0.028, 0.16], [0.03, 0.24], [0.018, 0.31], [0.027, 0.35], [0.027, 0.44]], [x, 0, z], undefined, 8);
    box(oakDark, 0.03, 0.045, 0.32, [x, seat - 0.035, -0.735]);
  }
  blot.put(1.42, -0.74, 1.75, 0.6);
  // A folded towel, a jug of barley water and its glass, a red ball that is not for this game.
  const cloth = paint('#FFFFFF', { rough: 0.95, side: THREE.DoubleSide, emissive: '#1A140C' });
  cloth.map = towelPicture();
  cloth.bumpMap = cloth.map;
  cloth.bumpScale = 1.5;
  const towel = lit(cloth);
  const fold = new THREE.PlaneGeometry(0.62, 0.3, 24, 3).rotateX(-Math.PI / 2);
  {
    // Folded over on itself twice, thick at the bends.
    const p = fold.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const s = (p.getX(i) + 0.31) / 0.62 * 3, leg = Math.min(2, Math.floor(s)), q = s - leg;
      const x = leg % 2 ? 0.1 - 0.2 * q : -0.1 + 0.2 * q;
      const end = Math.max(0, Math.sin(q * Math.PI)) ** 0.4;
      p.setXYZ(i, x + (leg % 2 ? -0.01 : 0.01), 0.012 + leg * 0.022 + 0.006 * end + 0.004 * Math.sin(p.getZ(i) * 30 + leg), p.getZ(i) * (1 - 0.03 * leg));
    }
    fold.computeVertexNormals();
  }
  pile.put(towel, fold, [1.86, seat + 0.012, -0.73], [0, 0.18, 0]);
  const water = lit(paint('#F0DC8C', { rough: 0.08, opacity: 0.62, emissive: '#5A3E10' }));
  const clear = lit(paint('#E8F4F0', { rough: 0.04, opacity: 0.28, side: THREE.DoubleSide }));
  clear.depthWrite = false;
  turned(water, [[0, 0.004], [0.05, 0.006], [0.056, 0.05], [0.05, 0.11], [0, 0.112]], [1.08, seat + 0.013, -0.72], undefined, 14);
  turned(clear, [[0, 0], [0.054, 0.002], [0.06, 0.05], [0.052, 0.12], [0.044, 0.17], [0.055, 0.2]], [1.08, seat + 0.013, -0.72], undefined, 14);
  bent(clear, [[1.13, seat + 0.17, -0.72], [1.185, seat + 0.165, -0.72], [1.19, seat + 0.09, -0.72], [1.138, seat + 0.06, -0.72]], 0.006, 8, 5);
  turned(clear, [[0, 0], [0.026, 0.002], [0.032, 0.1]], [1.27, seat + 0.013, -0.67], undefined, 12);
  turned(water, [[0, 0.004], [0.025, 0.005], [0.028, 0.045], [0, 0.046]], [1.27, seat + 0.013, -0.67], undefined, 10);
  pile.put(red, new THREE.SphereGeometry(0.036, 12, 9), [1.55, seat + 0.049, -0.8]);
  pile.put(white, new THREE.TorusGeometry(0.0362, 0.0016, 3, 18), [1.55, seat + 0.049, -0.8], [0.6, 0.5, 0]);

  // A bat stands in the corner by the bench's end; it goes with that ball.
  {
    const blade = new THREE.Shape();
    blade.moveTo(-0.054, 0.02);
    blade.quadraticCurveTo(0, -0.012, 0.054, 0.02);
    blade.lineTo(0.054, 0.5);
    blade.quadraticCurveTo(0.05, 0.56, 0.016, 0.575);
    blade.lineTo(-0.016, 0.575);
    blade.quadraticCurveTo(-0.05, 0.56, -0.054, 0.5);
    const g = new THREE.ExtrudeGeometry(blade, { depth: 0.024, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 4 });
    pile.put(ash, g, [-0.79, 0.02, face - 0.2], [0.17, 0, -0.05]);
    const grip = [];
    for (let j = 0; j <= 12; j += 1) grip.push([0.0165 + (j % 2 ? 0.002 : 0), j * 0.024]);
    turned(red, [...grip, [0, 0.29]], [-0.763, 0.575, face - 0.094], [0.17, 0, -0.05], 8);
    blot.put(-0.79, -0.66, 0.24, 0.2);
  }

  // Left of the door: the honours board, and the marker's slate with its brass numbers.
  const gold = paint('#FFFFFF', { rough: 0.35, metal: 0.15 });
  gold.map = honoursPicture();
  gold.emissiveMap = gold.map;
  gold.emissive.set('#3A2A18');
  pile.put(lit(gold), new THREE.PlaneGeometry(0.62, 0.93), [-1.08, 1.6, face - 0.045], back);
  const frame = (x, y, w, h) => {
    behind(x + 0.02, y - 0.04, w * 1.35, h * 1.3);
    for (const s of [-1, 1]) {
      box(oak, 0.05, h + 0.1, 0.05, [x + s * (w / 2 + 0.022), y, face - 0.045]);
      box(oak, w + 0.14, 0.055, 0.055, [x, y + s * (h / 2 + 0.024), face - 0.048]);
      box(brass, 0.007, h, 0.01, [x + s * (w / 2 - 0.004), y, face - 0.052]);
    }
  };
  frame(-1.08, 1.6, 0.62, 0.93);
  const slateMap = boardPicture();
  const slatePaint = paint('#FFFFFF', { rough: 0.5 });
  slatePaint.map = slateMap;
  const slate = lit(slatePaint);
  const score = { x: -1.75, y: 1.66, w: 0.44, h: 0.33 };
  const slab = new THREE.PlaneGeometry(score.w, score.h);
  for (let i = 0; i < 4; i += 1) slab.attributes.uv.setY(i, 0.25 + 0.75 * slab.attributes.uv.getY(i));
  pile.put(slate, slab, [score.x, score.y, face - 0.045], back);
  frame(score.x, score.y, score.w, score.h);
  const numerals = lit(Object.assign(paint('#FFFFFF', { rough: 0.25, metal: 0.4, emissive: '#5A4020' }), { map: slateMap, emissiveMap: slateMap }));
  const cards = [];
  const show = (card, digit) => {
    const uv = card.geometry.attributes.uv;
    [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], i) => uv.setXY(i, (digit + 0.06 + 0.88 * u) / 10, 0.01 + 0.235 * v));
    uv.needsUpdate = true;
  };
  // The board is seen from inside the court, so its left is toward +x.
  for (const dx of [0.158, 0.068, -0.068, -0.158]) {
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.15), numerals);
    card.position.set(score.x + dx, score.y - 0.045, face - 0.056);
    card.rotation.y = Math.PI;
    room.add(card);
    cards.push(card);
    show(card, 0);
  }
  // A brass clock over it, stopped, and the towel on its rail under it.
  const dial = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#F0E6CC';
    pen.fillRect(0, 0, w, h);
    pen.translate(w / 2, h / 2);
    pen.fillStyle = '#241A12';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = '600 27px ' + FACE;
    for (let k = 1; k <= 12; k += 1) pen.fillText(String(k), Math.sin((k / 12) * TAU) * 88, -Math.cos((k / 12) * TAU) * 88);
    pen.lineCap = 'round';
    pen.strokeStyle = '#241A12';
    for (const [a, l, t] of [[TAU * (10 / 12 + 10 / 720), 54, 9], [TAU / 6, 78, 5]]) {
      pen.lineWidth = t;
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(Math.sin(a) * l, -Math.cos(a) * l);
      pen.stroke();
    }
  });
  const facing = paint('#FFFFFF', { rough: 0.3, emissive: '#2A2010' });
  facing.map = dial;
  pile.put(lit(facing), new THREE.CircleGeometry(0.1, 24), [score.x, 2.06, face - 0.05], back);
  turned(brass, [[0.098, 0.02], [0.1, 0.034], [0.112, 0.036], [0.122, 0.022], [0.126, 0]], [score.x, 2.06, face - 0.026], [-Math.PI / 2, 0, 0], 24);
  bar(brass, [score.x - 0.3, 1.16, face - 0.1], [score.x + 0.3, 1.16, face - 0.1], 0.011, 8);
  for (const s of [-1, 1]) turned(brass, [[0.03, 0], [0.03, 0.008], [0.011, 0.014], [0.011, 0.075], [0.017, 0.08], [0, 0.09]], [score.x + s * 0.28, 1.16, face - 0.024], [-Math.PI / 2, 0, 0], 10);
  {
    // Thrown over the rail, longer in front, falling in soft folds.
    const hang = new THREE.PlaneGeometry(0.38, 0.95, 12, 18);
    const p = hang.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const u = p.getX(i), s = 0.475 - p.getY(i);
      const front = s - 0.36;
      const pinch = 1 - 0.14 * Math.min(1, Math.abs(front) * 3);
      const waves = Math.min(1, Math.abs(front) * 4) * 0.014 * Math.sin(u * 34 + 0.6 + s);
      const y = front > 0 ? 1.174 - front : 1.174 + front;
      p.setXYZ(i, score.x + u * pinch + 0.05, y - 0.012 * Math.cos(u * 9) * Math.max(0, front), face - 0.1 + (front > 0 ? -1 : 1) * Math.min(0.017, Math.abs(front) * 0.5) - Math.abs(waves) * (front > 0 ? 1 : -0.6));
    }
    hang.computeVertexNormals();
    pile.put(towel, hang, [0, 0, 0]);
    behind(score.x + 0.05, 0.86, 0.6, 0.75);
  }

  pile.done();
  blot.done();
  smudges.done();

  // The ball, and dust that shows only where the sun comes down.
  const rubber = lit(paint('#26262A', { rough: 0.55, emissive: '#0A0A0C' }));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL, 14, 10), rubber);
  ball.position.copy(ballAt);
  room.add(ball);
  if (!plain) {
    const count = 420;
    const at = new Float32Array(count * 3);
    for (let k = 0; k < count; k += 1) at.set([(scatter(k * 1.7) - 0.5) * 2 * half, 0.2 + scatter(k * 2.9) * 3, -FRONT - 0.4 - scatter(k * 4.1) * (long - 0.5)], k * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    const dust = new THREE.Points(geometry, new THREE.ShaderMaterial({
      uniforms: { ...own, tall: { value: 800 } },
      vertexShader: ROOF.replace('texture2D(leaves, uv, blur)', 'texture2D(leaves, uv)') + `varying float vOn; uniform float tall;
      void main() {
        vec3 p = position + 0.12 * vec3(sin(sway * 0.21 + position.z * 9.0), sin(sway * 0.17 + position.x * 7.0), cos(sway * 0.19 + position.y * 8.0));
        vOn = sunAt(p, ${v3(SUNS[0])}) * (0.4 + 0.6 * sin(sway * 0.9 + position.x * 40.0) * sin(sway * 0.7 + position.y * 40.0));
        vec4 seen = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * seen;
        gl_PointSize = clamp(0.0042 * tall / -seen.z, 1.0, 5.0);
      }`,
      fragmentShader: 'varying float vOn; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.66, 0.32), max(vOn, 0.0) * 0.7 * smoothstep(1.0, 0.2, d)); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    dust.name = 'dust';
    dust.raycast = () => {};                            // nothing to point at or stand on
    room.add(dust);
  }

  return { idle: rally({ ball, ballAt, own, cards, show, half, deep, toRoom: ctx.toRoom }) };
}

///////////////
// The rally
///////////////

// The ball's round: where it touches, and how long it takes to get there from the place before. It
// falls as a ball does between them. It ends in the tin, lies a moment, and starts again of itself.
function rally({ ball, ballAt, own, cards, show, half, deep, toRoom }) {
  const wall = -deep + BALL, floor = BALL + FLOOR_UP, side = half - BALL;
  const TOUCH = [
    [1.6, floor, -5.2, 0], [1.6, floor, -5.2, 1.6], [0.7, 1.1, -3.6, 0.62],
    [0.2, 1.9, wall, 0.34], [-0.7, floor, -4.1, 0.62], [-1.15, 0.8, -3.2, 0.42],
    [-0.5, 1.7, wall, 0.36], [0.9, floor, -4.3, 0.6], [1.5, 0.75, -3.5, 0.4],
    [side, 1.3, -4.5, 0.2], [0.4, 1.0, wall, 0.3], [-0.9, floor, -4.6, 0.44], [-1.3, 0.62, -4.0, 0.36],
    [-0.9, 2.4, wall, 0.42], [0.2, floor, -3.5, 0.78], [0.5, 1.0, -2.7, 0.46],
    [1.1, 1.65, wall, 0.4], [side, 1.1, -4.9, 0.26], [0.6, floor, -4.2, 0.4], [-0.2, 0.7, -3.4, 0.38],
    [-0.9, 0.34, wall + 0.05, 0.38], [-0.7, floor, -5.1, 0.24], [-0.4, floor, -4.8, 0.3], [0.2, floor, -4.85, 0.5], [1.6, floor, -5.2, 1.5],
  ];
  const ends = [];
  let whole = 0;
  for (const [, , , long] of TOUCH) ends.push((whole += long));
  const at = new THREE.Vector3(), feet = new THREE.Vector3(), roll = new THREE.Vector3();
  let round = -1;
  return (t, drive = {}) => {
    own.sway.value = t;
    const now = t % whole;
    let k = 1;
    while (k < TOUCH.length - 1 && ends[k] < now) k += 1;
    const a = TOUCH[k - 1], b = TOUCH[k], long = b[3];
    const s = Math.min(1, Math.max(0, (now - ends[k - 1]) / long));
    const flies = a[1] !== floor || b[1] !== floor || k >= TOUCH.length - 4 && k < TOUCH.length - 1;
    at.set(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s + (flies ? 4.9 * long * long * s * (1 - s) : 0), a[2] + (b[2] - a[2]) * s);
    if (k === TOUCH.length - 1) { const ease = 1 - (1 - s) ** 2; at.x = a[0] + (b[0] - a[0]) * ease; at.z = a[2] + (b[2] - a[2]) * ease; }
    // It keeps out of the way of whoever has walked on to the court.
    if (drive.feet) {
      feet.set(drive.feet.x, drive.feet.y, drive.feet.z).applyMatrix4(toRoom);
      const dx = at.x - feet.x, dz = at.z - feet.z, d = Math.hypot(dx, dz);
      if (d < 0.6) {
        const push = (0.6 - d) / Math.max(d, 0.01);
        at.x = Math.max(-side, Math.min(side, at.x + dx * push));
        at.z = Math.max(wall, at.z + dz * push);
      }
    }
    roll.copy(at).sub(ballAt);
    ballAt.copy(at);
    ball.position.copy(at);
    ball.rotation.x += roll.z / BALL * 0.4;
    ball.rotation.z -= roll.x / BALL * 0.4;
    // Each rally is a point to the ball.
    const turn = Math.floor(t / whole);
    if (turn !== round) {
      round = turn;
      const points = 7 + (turn % 90);
      [0, 2, Math.floor(points / 10), points % 10].forEach((digit, i) => show(cards[i], digit));
    }
  };
}
