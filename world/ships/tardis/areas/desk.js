// What lies on the library's reading table: its tooled hide and polished edge, a great folio open
// at the turning of the worlds, a star chart held flat by whatever was to hand, pen and ink, letters,
// books no two the same, a glass and dividers, tea gone cold, and the orrery, which runs. Drawn in the
// table's own frame: x along it, z across, its middle at 0 and its top at BOARD.
import { THREE, std, canvasTex, glow } from '../../../../storyboard/rig.js';
import { TAU, heap, gallifreyan } from '../kit.js';
import { LEVEL, TABLE } from '../plan.js';
import { LOW } from './glowing.js';
import { turned, plank, dice, STOCK, ATLAS } from './library.js';
import { moulding, limb, shapeOf, smoothTop, worn, drawBoards2, bound } from './fireside.js';

const BOARD = LEVEL + 0.85;                         // the table's top
const px = (n) => (LOW ? Math.round(n / 2) : n);
const [HX, HZ] = TABLE.half;
const BAND = 0.15;                                  // the wood left round the hide

///////////////
// Drawing
///////////////

// The hide: bottle green gone brown where arms have lain, creased and scratched, ringed by cups and
// spotted with ink, tooled round its edge with a fine run of circles between gold lines.
function drawHide(pen, w, h) {
  const rand = dice(41);
  pen.fillStyle = '#23402C';
  pen.fillRect(0, 0, w, h);
  const spot = (x, y, r, color, a) => { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + color + ',' + a + ')'); g.addColorStop(1, 'rgba(' + color + ',0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); };
  for (let k = 0; k < 190; k += 1) spot(rand() * w, rand() * h, 30 + rand() * 150, ['74,104,66', '10,24,16', '84,74,40', '36,66,46'][Math.floor(rand() * 4)], 0.24);
  for (const x of [0.3, 0.67, 0.36, 0.72]) for (const y of [0.1, 0.9]) spot(w * x, h * y, h * 0.2, '104,84,48', 0.42);   // where forearms rest
  pen.lineWidth = 1;
  for (let k = 0; k < 5200; k += 1) {
    const [x, y, a, long] = [rand() * w, rand() * h, rand() * TAU, 3 + rand() * 9];
    pen.strokeStyle = rand() < 0.55 ? 'rgba(4,14,8,0.32)' : 'rgba(134,150,104,0.13)';
    pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + Math.cos(a) * long, y + Math.sin(a) * long, x + Math.cos(a + 0.6) * long * 1.7, y + Math.sin(a + 0.6) * long * 1.7); pen.stroke();
  }
  for (let k = 0; k < 30; k += 1) { const [x, y, a] = [rand() * w, rand() * h, rand() * TAU]; pen.strokeStyle = 'rgba(166,170,120,' + (0.12 + rand() * 0.2) + ')'; pen.lineWidth = 0.7 + rand(); pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * 80 * rand(), y + Math.sin(a) * 80 * rand()); pen.stroke(); }
  for (const [x, y] of [[0.235, 0.7], [0.61, 0.24], [0.8, 0.82]]) { pen.strokeStyle = 'rgba(16,10,4,0.34)'; pen.lineWidth = 3; pen.beginPath(); pen.arc(w * x, h * y, w * 0.0095, 0.4, 5.9); pen.stroke(); }
  for (let k = 0; k < 26; k += 1) { pen.fillStyle = 'rgba(8,10,30,0.75)'; pen.beginPath(); pen.arc(w * (0.7 + rand() ** 2 * 0.1), h * (0.6 + rand() * 0.2), 0.8 + rand() ** 4 * 8, 0, TAU); pen.fill(); }
  // The tooling, rubbed away here and there.
  const gild = () => 'rgba(' + Math.round(176 + rand() * 40) + ',' + Math.round(132 + rand() * 30) + ',62,' + (0.42 + rand() * 0.5) + ')';
  const edge = (inset, wide) => { for (let x = inset; x < w - inset; x += 12) for (const y of [inset, h - inset]) { pen.fillStyle = gild(); pen.fillRect(x, y - wide / 2, 12, wide); } for (let y = inset; y < h - inset; y += 12) for (const x of [inset, w - inset]) { pen.fillStyle = gild(); pen.fillRect(x - wide / 2, y, wide, 12); } };
  edge(9, 2.4); edge(14, 1.1); edge(37, 1.1); edge(41, 2.2);
  const ring = (x, y, k) => { pen.strokeStyle = pen.fillStyle = gild(); pen.lineWidth = 1.3; pen.beginPath(); pen.arc(x, y, 7, 0, TAU); pen.stroke(); pen.beginPath(); pen.arc(x + (k % 2 ? 2 : -2), y, 2.8, 0, TAU); pen.stroke(); for (const e of [-1, 1]) { pen.beginPath(); pen.arc(x + e * 11, y, 1.4, 0, TAU); pen.fill(); } };
  const [m, n] = [Math.round((w - 52) / 22), Math.round((h - 52) / 22)];
  for (let k = 0; k <= m; k += 1) for (const y of [25.5, h - 25.5]) ring(26 + ((w - 52) * k) / m, y, k);
  for (let k = 1; k < n; k += 1) for (const x of [25.5, w - 25.5]) ring(x, 26 + ((h - 52) * k) / n, k);
  for (const [x, y, sx, sy] of [[52, 52, 1, 1], [w - 52, 52, -1, 1], [w - 52, h - 52, -1, -1], [52, h - 52, 1, -1]]) {
    pen.save(); pen.translate(x, y); pen.scale(sx, sy); pen.strokeStyle = gild(); pen.lineWidth = 1.4;
    for (let k = 0; k < 5; k += 1) { const a = 0.785 + (k - 2) * 0.3; pen.beginPath(); pen.moveTo(0, 0); pen.quadraticCurveTo(Math.cos(a - 0.2) * 24, Math.sin(a - 0.2) * 24, Math.cos(a) * (46 - Math.abs(k - 2) * 6), Math.sin(a) * (46 - Math.abs(k - 2) * 6)); pen.stroke(); pen.beginPath(); pen.arc(Math.cos(a) * (50 - Math.abs(k - 2) * 6), Math.sin(a) * (50 - Math.abs(k - 2) * 6), 3, 0, TAU); pen.stroke(); }
    pen.restore();
  }
}

// Old paper: foxed, browner to the edge.
function paper(pen, x, y, w, h, rand, color = '#D8C49A') {
  pen.fillStyle = color;
  pen.fillRect(x, y, w, h);
  for (let k = 0; k < 60; k += 1) { const [a, b, r] = [x + rand() * w, y + rand() * h, 4 + rand() * w * 0.12]; const g = pen.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, 'rgba(142,96,46,' + rand() * 0.16 + ')'); g.addColorStop(1, 'rgba(142,96,46,0)'); pen.fillStyle = g; pen.fillRect(Math.max(x, a - r), Math.max(y, b - r), Math.min(r * 2, x + w - Math.max(x, a - r)), Math.min(r * 2, y + h - Math.max(y, b - r))); }
  const rim = pen.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.4, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.56);
  rim.addColorStop(0, 'rgba(110,66,26,0)'); rim.addColorStop(1, 'rgba(96,56,20,0.5)');
  pen.fillStyle = rim;
  pen.fillRect(x, y, w, h);
}
const OPENING = 'It is held by those who have looked into the Untempered Schism that time is no river but a great sea, having weather, and that whoever would cross it must learn first to wait. Of the wheels by which a sun is carried round its fellow the ancients reckoned nine, and drew them here as they had them from their mothers. The least of these goes once about in a day; the greatest has not yet come round again, nor is there any living who saw it set out. Let the reader take care to wind it always from the left hand.';
function lines(pen, words, x, y, wide, size, count, from = 0) {
  pen.font = size + 'px Georgia, serif';
  pen.textAlign = 'left';
  const list = words.split(' ');
  let at = from;
  for (let k = 0; k < count; k += 1) {
    let line = list[at % list.length];
    at += 1;
    while ((line + ' ' + list[at % list.length]).length * size * 0.47 < wide) { line += ' ' + list[at % list.length]; at += 1; }
    pen.fillText(line, x, y + k * size * 1.42, wide);
  }
  return at;
}
// The folio's two pages: a plate of the wheels of heaven, and the text with its great initial.
function drawFolio(pen, w, h) {
  const rand = dice(77);
  const c = w / 2;
  paper(pen, 0, 0, c, h, rand);
  paper(pen, c, 0, c, h, rand, '#D6C298');
  pen.fillStyle = pen.strokeStyle = '#3A2110';
  // The plate.
  const [x, y, r] = [c * 0.49, h * 0.45, c * 0.36];
  pen.lineWidth = 2;
  pen.strokeRect(c * 0.07, h * 0.06, c * 0.84, h * 0.84);
  pen.lineWidth = 0.8;
  pen.strokeRect(c * 0.085, h * 0.07, c * 0.81, h * 0.82);
  gallifreyan(pen, x, y, r, 'rgba(120,66,24,0.55)', 2);
  for (let k = 1; k < 8; k += 1) { pen.lineWidth = k % 2 ? 0.8 : 1.5; pen.beginPath(); pen.arc(x, y, (r * k) / 7.4, 0, TAU); pen.stroke(); const a = k * 2.2; pen.fillStyle = ['#8A2E18', '#24485A', '#3A2110'][k % 3]; pen.beginPath(); pen.arc(x + Math.cos(a) * (r * k) / 7.4, y + Math.sin(a) * (r * k) / 7.4, 3 + (k % 3) * 2, 0, TAU); pen.fill(); }
  for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; pen.lineWidth = k % 6 ? 0.7 : 1.6; pen.beginPath(); pen.moveTo(x + Math.cos(a) * r * 1.01, y + Math.sin(a) * r * 1.01); pen.lineTo(x + Math.cos(a) * r * (k % 6 ? 1.05 : 1.09), y + Math.sin(a) * r * (k % 6 ? 1.05 : 1.09)); pen.stroke(); }
  pen.fillStyle = '#B8842E'; pen.beginPath(); pen.arc(x, y, r * 0.075, 0, TAU); pen.fill();
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; pen.strokeStyle = '#B8842E'; pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(x + Math.cos(a) * r * 0.085, y + Math.sin(a) * r * 0.085); pen.lineTo(x + Math.cos(a) * r * 0.125, y + Math.sin(a) * r * 0.125); pen.stroke(); }
  pen.fillStyle = '#3A2110';
  pen.textAlign = 'center';
  pen.font = 'italic ' + Math.round(h * 0.028) + 'px Georgia, serif';
  pen.fillText('Fig. IX. The Greater Wheels, with their Stations', c * 0.49, h * 0.855);
  // The text.
  const left = c * 1.1;
  const wide = c * 0.8;
  pen.font = '600 ' + Math.round(h * 0.044) + 'px Georgia, serif';
  pen.fillText('OF THE TURNING OF THE WORLDS', left + wide / 2, h * 0.1, wide);
  pen.fillRect(left, h * 0.12, wide, 1.4);
  pen.fillStyle = '#8A2A18';
  pen.fillRect(left, h * 0.15, c * 0.17, c * 0.17);
  gallifreyan(pen, left + c * 0.085, h * 0.15 + c * 0.085, c * 0.074, 'rgba(226,190,120,0.7)', 5);
  pen.fillStyle = '#EAD29A';
  pen.font = '600 ' + Math.round(c * 0.15) + 'px Georgia, serif';
  pen.fillText('I', left + c * 0.085, h * 0.15 + c * 0.138);
  pen.fillStyle = 'rgba(44,24,10,0.88)';
  const size = h * 0.0265;
  let at = lines(pen, OPENING, left + c * 0.19, h * 0.17, wide - c * 0.19, size, 6, 0);
  at = lines(pen, OPENING, left, h * 0.17 + size * 1.42 * 6, wide, size, 14, at);
  pen.fillStyle = '#6A2A1A';
  pen.font = 'italic ' + Math.round(h * 0.03) + 'px "Bradley Hand", "Segoe Print", cursive';
  pen.save(); pen.translate(left + wide * 0.98, h * 0.6); pen.rotate(-0.06); pen.textAlign = 'right'; pen.fillText('no it isn’t — D.', 0, 0); pen.restore();
  pen.fillStyle = 'rgba(44,24,10,0.88)';
  pen.textAlign = 'center';
  pen.font = Math.round(h * 0.024) + 'px Georgia, serif';
  pen.fillText('cxlvii', left + wide / 2, h * 0.93);
  const gutter = pen.createLinearGradient(c * 0.86, 0, c * 1.14, 0);
  gutter.addColorStop(0, 'rgba(50,24,8,0)'); gutter.addColorStop(0.5, 'rgba(40,18,6,0.72)'); gutter.addColorStop(1, 'rgba(50,24,8,0)');
  pen.fillStyle = gutter;
  pen.fillRect(c * 0.86, 0, c * 0.28, h);
}

// The chart: the sky about Kasterborous, in ink and washes, a course pricked across it.
function drawChart(pen, w, h) {
  const rand = dice(1024);
  paper(pen, 0, 0, w, h, rand, '#CDB688');
  const ink = 'rgba(40,30,28,0.85)';
  const [x, y, r] = [w * 0.42, h * 0.5, h * 0.4];
  const wash = pen.createRadialGradient(x, y, r * 0.2, x, y, r);
  wash.addColorStop(0, 'rgba(34,58,92,0.42)'); wash.addColorStop(1, 'rgba(24,40,72,0.72)');
  pen.fillStyle = wash; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
  pen.strokeStyle = 'rgba(226,200,140,0.6)'; pen.lineWidth = 1;
  for (let k = 1; k <= 5; k += 1) { pen.beginPath(); pen.arc(x, y, (r * k) / 5, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.beginPath(); pen.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2); pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); pen.stroke(); }
  const star = (a, b, s, color = '#F2E2B4') => { pen.fillStyle = color; pen.beginPath(); for (let k = 0; k < 16; k += 1) { const t = (k / 16) * TAU; const d = k % 2 ? s * 0.32 : s; pen.lineTo(a + Math.cos(t) * d, b + Math.sin(t) * d); } pen.fill(); };
  for (let k = 0; k < 230; k += 1) { const [a, d] = [rand() * TAU, Math.sqrt(rand()) * r * 0.98]; star(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.8 + rand() ** 4 * 4.5); }
  pen.strokeStyle = 'rgba(242,226,180,0.85)'; pen.lineWidth = 1.5;
  for (const shape of [[[-0.5, -0.3], [-0.28, -0.42], [-0.1, -0.24], [0.1, -0.36], [0.06, -0.08], [-0.16, -0.02], [-0.1, -0.24]], [[0.3, 0.1], [0.46, 0.28], [0.36, 0.5], [0.16, 0.44], [0.3, 0.1]], [[-0.56, 0.2], [-0.36, 0.34], [-0.4, 0.58], [-0.14, 0.62]]]) { pen.beginPath(); shape.forEach(([a, b]) => pen.lineTo(x + a * r, y + b * r)); pen.stroke(); for (const [a, b] of shape) star(x + a * r, y + b * r, 6); }
  pen.fillStyle = 'rgba(244,228,186,0.95)'; pen.font = 'italic ' + Math.round(h * 0.034) + 'px Georgia, serif'; pen.textAlign = 'center';
  pen.fillText('Kasterborous', x - r * 0.16, y - r * 0.5);
  pen.fillText('the Medusa Cascade', x + r * 0.3, y + r * 0.64);
  // The degrees round it, and the course.
  pen.strokeStyle = pen.fillStyle = ink;
  pen.lineWidth = 2; for (const d of [1.02, 1.09]) { pen.beginPath(); pen.arc(x, y, r * d, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 120; k += 1) { const a = (k / 120) * TAU; if (k % 2) continue; pen.lineWidth = r * 0.05; pen.beginPath(); pen.arc(x, y, r * 1.055, a, a + TAU / 120); pen.stroke(); }
  pen.strokeStyle = '#9A2414'; pen.lineWidth = 2.2; pen.setLineDash?.([10, 7]); pen.beginPath(); pen.moveTo(w * 0.95, h * 0.86); pen.bezierCurveTo(w * 0.72, h * 0.5, w * 0.6, h * 0.8, x - r * 0.16, y - r * 0.02); pen.stroke(); pen.setLineDash?.([]);
  star(x - r * 0.16, y - r * 0.02, 13, '#C8341C');
  // A column of figures, and a rose.
  pen.fillStyle = ink; pen.textAlign = 'left'; pen.font = Math.round(h * 0.03) + 'px Georgia, serif';
  ['10 - 0 - 11 - 00 : 02', 'from galactic zero centre', '', 'Karn', 'Polarfrey', 'Gallifrey', '(do not go back)'].forEach((s, k) => pen.fillText(s, w * 0.73, h * (0.14 + k * 0.052)));
  pen.fillRect(w * 0.73, h * 0.415, w * 0.13, 1.6);
  const [rx, ry] = [w * 0.86, h * 0.64];
  for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU; const d = k % 2 ? h * 0.05 : h * 0.085; for (const [e, color] of [[-1, ink], [1, '#A8742C']]) { pen.fillStyle = color; pen.beginPath(); pen.moveTo(rx, ry); pen.lineTo(rx + Math.cos(a + e * 0.3) * d * 0.3, ry + Math.sin(a + e * 0.3) * d * 0.3); pen.lineTo(rx + Math.cos(a) * d, ry + Math.sin(a) * d); pen.fill(); } }
  pen.strokeStyle = 'rgba(80,50,24,0.4)'; pen.lineWidth = 1.4;
  for (const k of [1 / 3, 2 / 3]) { pen.beginPath(); pen.moveTo(w * k, 0); pen.lineTo(w * k, h); pen.stroke(); }
}

// Loose sheets on one drawing: a letter, a page of sums, a sketch of a machine, a torn note.
function drawSheets(pen, w, h) {
  const rand = dice(606);
  const c = w / 4;
  for (let k = 0; k < 4; k += 1) paper(pen, k * c, 0, c, h, rand, ['#DCCCA4', '#D2C6A8', '#D8C090', '#DED0AC'][k]);
  pen.fillStyle = pen.strokeStyle = 'rgba(28,30,66,0.85)';
  const hand = (x, y, wide, count, gap) => { for (let q = 0; q < count; q += 1) { pen.lineWidth = 1.3; pen.beginPath(); let at = x; pen.moveTo(at, y + q * gap); while (at < x + wide * (q === count - 1 ? 0.5 : 0.9 + rand() * 0.1)) { const word = 10 + rand() * 24; for (let s = 0; s < word; s += 3) { pen.lineTo(at + s, y + q * gap + Math.sin(s * 1.9 + q) * 2.4 - (rand() < 0.16 ? 5 : 0)); } at += word + 6; pen.moveTo(at, y + q * gap); } pen.stroke(); } };
  hand(c * 0.12, h * 0.2, c * 0.76, 13, h * 0.05);
  pen.font = 'italic ' + Math.round(h * 0.05) + 'px "Bradley Hand", "Segoe Print", cursive'; pen.fillText('Dear Doctor,', c * 0.12, h * 0.12);
  pen.font = Math.round(h * 0.045) + 'px "Bradley Hand", "Segoe Print", cursive';
  ['E = mc²', 'x − 7 (t + v)', 'Δt → −Δt', '= 12.04 ?', '= 12.04 !!', 'mind the gap'].forEach((s, k) => pen.fillText(s, c * 1.14, h * (0.16 + k * 0.12)));
  pen.save(); pen.translate(c * 2.5, h * 0.42); pen.lineWidth = 1.6; pen.strokeRect(-c * 0.2, -h * 0.24, c * 0.4, h * 0.5); for (const [a, b] of [[-0.17, -0.18], [0.02, -0.18], [-0.17, 0.0], [0.02, 0.0]]) pen.strokeRect(c * a, h * b, c * 0.15, h * 0.15); pen.beginPath(); pen.arc(0, -h * 0.28, h * 0.02, 0, TAU); pen.stroke(); pen.restore();
  hand(c * 2.16, h * 0.78, c * 0.7, 3, h * 0.05);
  gallifreyan(pen, c * 3.5, h * 0.4, c * 0.34, 'rgba(28,30,66,0.8)', 3);
  hand(c * 3.14, h * 0.74, c * 0.7, 4, h * 0.05);
}

// Sun fire, for the orrery's middle.
function drawSun(pen, w, h) {
  const rand = dice(4);
  pen.fillStyle = '#F08A22';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 160; k += 1) { const [x, y, r] = [rand() * w, rand() * h, 3 + rand() * 18]; for (const dx of [0, w, -w]) { const g = pen.createRadialGradient(x + dx, y, 0, x + dx, y, r); g.addColorStop(0, rand() < 0.6 ? 'rgba(255,214,110,0.75)' : 'rgba(178,60,8,0.6)'); g.addColorStop(1, 'rgba(255,150,40,0)'); pen.fillStyle = g; pen.fillRect(x + dx - r, y - r, r * 2, r * 2); } }
}
// Eight worlds in bands across one picture.
function drawWorlds(pen, w, h) {
  const rand = dice(15);
  const colors = [['#8A6A54', '#5A4234'], ['#D8A860', '#A8703A'], ['#2E5E8A', '#D8D8C8'], ['#A8442A', '#5E2014'], ['#C89A6A', '#8A5A3A'], ['#C8B078', '#8A744A'], ['#6AA0A0', '#3E6A74'], ['#34508A', '#1C2C5A']];
  const c = h / 8;
  colors.forEach(([a, b], k) => { pen.fillStyle = a; pen.fillRect(0, k * c, w, c); for (let q = 0; q < 34; q += 1) { pen.fillStyle = b; pen.globalAlpha = 0.2 + rand() * 0.5; if (k === 4 || k === 5) pen.fillRect(0, k * c + rand() * c, w, c * 0.06); else { pen.beginPath(); pen.ellipse(rand() * w, k * c + (0.1 + rand() * 0.8) * c, 4 + rand() * w * 0.08, 1 + rand() * c * 0.14, 0, 0, TAU); pen.fill(); } } pen.globalAlpha = 1; });
}

///////////////
// Laying it out
///////////////

// The table's top and all that lies on it. 'desk' is the table's group; what is drawn goes on it.
export function deskTop(desk, m) {
  const pile = heap(desk);
  topping(desk, pile, m);
  folio(desk, pile, m, [0.4, 0.3], 0.06);
  chart(desk, pile, m, [-0.62, 0.4], -0.1);
  standish(pile, m, [0.98, 0.2]);
  loose(desk, pile, m);
  volumes(desk, m);
  const spheres = orrery(desk, pile, m, [1.46, -0.12]);
  pile.done();
  return { spheres };
}

// The hide, let into a band of figured mahogany mitred at its corners, with a thumb-moulded edge.
function topping(desk, pile, m) {
  const [ix, iz] = [HX - BAND, HZ - BAND];
  const y = BOARD + 0.004;
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  corners.forEach(([a, b], k) => {
    const [c, d] = corners[(k + 1) % 4];
    const out = [[a * HX, b * HZ], [c * HX, d * HZ]];
    const inner = [[a * ix, b * iz], [c * ix, d * iz]];
    const along = k % 2 ? 1 : 0;
    const uvOf = ([x, z]) => (along ? [z * 0.8 + k * 0.37, x * 1.1] : [x * 0.8 + k * 0.37, z * 1.1]);
    const quad = [out[0], out[1], inner[1], inner[0]];
    pile.put(m.band, shapeOf([0, 1, 2, 0, 2, 3].flatMap((i) => [quad[i][0], y, quad[i][1]]), new Array(6).fill([0, 1, 0]).flat(), [0, 1, 2, 0, 2, 3].flatMap((i) => uvOf(quad[i]))), [0, 0, 0]);
  });
  const round = [[-HX, HZ], [HX, HZ], [HX, -HZ], [-HX, -HZ]];
  pile.put(m.band, moulding([[-0.03, -0.072], [0.004, -0.07], [0.006, -0.058], [0.014, -0.052], [0.02, -0.04], [0.02, -0.03], [0.026, -0.024], [0.028, -0.012], [0.022, -0.001], [0.012, 0.0035], [0, 0.004]].map(([o, up]) => [o, BOARD + up]), round, true), [0, 0, 0]);
  // A line of brass let in between the wood and the hide.
  pile.put(m.polish, moulding([[0.004, 0.0042], [0.003, 0.0056], [-0.003, 0.0056], [-0.004, 0.0042]].map(([o, up]) => [o, BOARD + up]), [[-ix, iz], [ix, iz], [ix, -iz], [-ix, -iz]], true), [0, 0, 0]);
  const size = [px(2048), Math.round((px(2048) * iz) / ix)];
  const hide = canvasTex(...size, drawHide);
  hide.anisotropy = 8;
  const skin = new THREE.MeshStandardMaterial({ map: hide, emissiveMap: hide, emissive: '#FFE8C8', emissiveIntensity: 0.1, roughness: 0.52 });
  worn(skin, { grime: 0.25, relief: 0.16, mirror: 0.16 });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(ix * 2, iz * 2).rotateX(-Math.PI / 2), skin);
  top.position.set(0, BOARD + 0.0045, 0);
  top.name = 'tardis-library-hide';
  desk.add(top);
}

// A book lying open: two blocks of leaves that swell from the gutter and fall to their edges, each
// drawn over with half of 'map', between boards.
export function opened(pile, { at, turn, w, h, thick }, pages, cover, edge) {
  const nx = 10;
  const put = (material, shape) => pile.put(material, shape, at, [0, turn, 0]);
  const rise = (t) => thick * (0.32 + 0.68 * Math.sin(Math.PI * (0.08 + 0.72 * t ** 0.62)) ** 1.0) * (1 - 0.18 * t);
  for (const side of [-1, 1]) {
    const tall = side < 0 ? 1 : 0.8;
    const [position, normal, uv] = [[], [], []];
    const [ePos, eNor, eUv] = [[], [], []];
    const lift = (t) => 0.006 + rise(t) * tall;
    for (let i = 0; i < nx; i += 1) {
      const [t0, t1] = [i / nx, (i + 1) / nx];
      const p = (t, k) => [side * t * w, lift(t), (k - 0.5) * h];
      const slope = (t) => { const e = 0.01; const d = (lift(Math.min(1, t + e)) - lift(Math.max(0, t - e))) / ((Math.min(1, t + e) - Math.max(0, t - e)) * w); const l = Math.hypot(d, 1); return [(-side * d) / l, 1 / l, 0]; };
      const corners = side > 0 ? [[t0, 1], [t1, 1], [t1, 0], [t0, 0]] : [[t1, 1], [t0, 1], [t0, 0], [t1, 0]];
      for (const q of [0, 1, 2, 0, 2, 3]) { const [t, k] = corners[q]; position.push(...p(t, k)); normal.push(...slope(t)); uv.push(0.5 + side * t * 0.5, 1 - k); }
      // The leaves' edges at head and tail.
      for (const e of [-1, 1]) { const z = (e * h) / 2; const row = [[side * t0 * w, 0.006, z], [side * t1 * w, 0.006, z], [side * t1 * w, lift(t1), z], [side * t0 * w, lift(t0), z]]; const order = side * e > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; for (const q of order) { ePos.push(...row[q]); eNor.push(0, 0, e); eUv.push(row[q][0] * 3, row[q][1] * 60); } }
    }
    const x = side * w;
    const row = [[x, 0.006, h / 2], [x, 0.006, -h / 2], [x, lift(1), -h / 2], [x, lift(1), h / 2]];
    for (const q of side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { ePos.push(...row[q]); eNor.push(side, 0, 0); eUv.push(row[q][2] * 3, row[q][1] * 60); }
    put(pages, shapeOf(position, normal, uv));
    put(edge, shapeOf(ePos, eNor, eUv));
    put(cover, bound(new THREE.BoxGeometry(w + 0.012, 0.005, h + 0.022), 0, true).translate(side * (w + 0.012) / 2, 0.0035, 0));
  }
}

// Leaves seen edge on.
const edges = () => {
  const map = canvasTex(64, 128, (pen, w, h) => { const rand = dice(2); pen.fillStyle = '#C8B488'; pen.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { pen.fillStyle = 'rgba(' + (rand() < 0.6 ? '84,56,28' : '240,224,184') + ',' + rand() * 0.55 + ')'; pen.fillRect(0, y, w, 1.2); } });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
};
const lit = (map, how = {}, wearing = {}) => {
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#FFE4C0', emissiveIntensity: 0.14, roughness: 0.85, ...how });
  map.anisotropy = 8;
  return worn(material, { grime: 0.12, relief: 0, mirror: 0, ...wearing });
};

// A smaller book, open and laid down on the stool by the telescope: 'at' in the room's own metres.
export function leftOpen(room, m, at, turn) {
  const pile = heap(room);
  opened(pile, { at, turn, w: 0.125, h: 0.18, thick: 0.02 }, m.folio, m.boards, m.leafEdge);
  pile.done();
}

function folio(desk, pile, m, [x, z], turn) {
  const pages = m.folio = lit(canvasTex(px(1536), px(1080), drawFolio), { emissiveIntensity: 0.14, color: '#D8CCB0' });
  m.leafEdge = lit(edges(), { emissiveIntensity: 0.1 });
  opened(pile, { at: [x, BOARD + 0.0045, z], turn, w: 0.25, h: 0.35, thick: 0.03 }, pages, m.redBook, m.leafEdge);
  // Its ribbon, down the gutter and off over the hide.
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const on = (u, y, v) => [x + u * c + v * s, BOARD + y, z - u * s + v * c];
  pile.put(m.redBook, limb([on(0.004, 0.03, -0.16), on(0.006, 0.022, 0.05), on(0.004, 0.02, 0.176), on(0.02, 0.007, 0.2), on(0.05, 0.007, 0.25)], 0.0042, 14, 5, { flat: 0.24 }), [0, 0, 0]);
  // A magnifying glass laid on the plate.
  const glass = on(-0.13, 0.046, 0.0);
  pile.put(m.polish, new THREE.TorusGeometry(0.041, 0.0045, 4, 17).rotateX(Math.PI / 2), glass, [0, 0, 0.03]);
  const lens = new THREE.MeshStandardMaterial({ color: '#E8F0EC', roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false, envMap: m.polish.envMap ?? null, envMapIntensity: 2.2 });
  pile.put(lens, new THREE.CircleGeometry(0.039, 22).rotateX(-Math.PI / 2), glass);
  pile.put(m.leg, limb([[glass[0] - 0.032, glass[1] - 0.001, glass[2] + 0.032], [glass[0] - 0.075, glass[1] - 0.003, glass[2] + 0.075], [glass[0] - 0.115, glass[1] - 0.006, glass[2] + 0.115]], (t) => 0.0055 + 0.004 * Math.sin(Math.PI * Math.min(1, t * 1.1)), 6, 7), [0, 0, 0]);
}

// The chart, curling where nothing holds it: a stone, a brass weight and the dividers do.
function chart(desk, pile, m, [x, z], turn) {
  const map = canvasTex(px(1400), px(850), drawChart);
  const vellum = lit(map, { side: THREE.DoubleSide, emissiveIntensity: 0.15 });
  const [w, h, ny] = [0.84, 0.51, 4];
  const across = [0, 0.012, 0.024, 0.036, 0.048, 0.06, 0.072, 0.084, 0.096, 0.2, 0.32, 0.44, 0.56, 0.68, 0.78, 0.855, 0.872, 0.889, 0.906, 0.923, 0.94, 0.955, 0.97, 0.985, 1];   // closest set where it curls
  const nx = across.length - 1;
  const bend = (s, t) => {
    // Flat over most of its length, rolled up at both ends, the right more than the left.
    const u = (s - 0.5) * w;
    const curl = (d, r) => { const a = d / r; return [r * Math.sin(a), r * (1 - Math.cos(a))]; };
    const [left, right] = [-w * 0.41, w * 0.36];
    const wave = 0.0016 * (1 + Math.sin(s * 17 + t * 6)) + 0.004 * Math.max(0, Math.abs(t - 0.5) * 2 - 0.82) * 5 * Math.abs(Math.sin(s * 5));
    if (u < left) { const [d, up] = curl(left - u, 0.036); return [left - d, up + wave]; }
    if (u > right) { const [d, up] = curl(u - right, 0.03 + 0.008 * t); return [right + d, up + wave]; }
    return [u, wave];
  };
  const [position, uv] = [[], []];
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) { const [s, t] = [across[i + a], (j + b) / ny]; const [u, up] = bend(s, t); position.push(u, up, (t - 0.5) * h); uv.push(s, 1 - t); }
  const shape = shapeOf(position, new Array(position.length).fill(0), uv);
  shape.computeVertexNormals();
  const y = BOARD + 0.006;
  pile.put(vellum, shape, [x, y, z], [0, turn, 0]);
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const on = (u, up, v) => [x + u * c + v * s, y + up, z - u * s + v * c];
  // A sea-worn stone with a hole in it, and a bell weight.
  const stone = new THREE.SphereGeometry(1, 11, 7);
  for (let i = 0, p = stone.attributes.position; i < p.count; i += 1) { const k = 1 + 0.08 * Math.sin(p.getX(i) * 5 + p.getZ(i) * 3) + 0.05 * Math.sin(p.getZ(i) * 9); p.setXYZ(i, p.getX(i) * 0.038 * k, p.getY(i) * 0.017, p.getZ(i) * 0.027 * k); }
  stone.computeVertexNormals();
  pile.put(m.pebble, stone, on(-0.31, 0.019, -0.19), [0, 0.7, 0]);
  pile.put(m.polish, turned([[0.024, 0], [0.026, 0.004], [0.022, 0.012], [0.015, 0.026], [0.012, 0.034], [0.005, 0.038], [0.0085, 0.046], [0, 0.056]], 14), on(0.27, 0.004, -0.2));
  // Dividers, stepped along the course.
  const joint = on(0.1, 0.03, 0.12);
  for (const [u, v] of [[0.03, -0.0], [0.13, -0.01]]) { const foot = on(u, 0.004, v); const mid = joint.map((q, i) => q * 0.52 + foot[i] * 0.48); pile.put(m.polish, limb([joint, mid], 0.0045, 1, 7), [0, 0, 0]); pile.put(m.iron, limb([mid, foot], (t) => 0.0034 - 0.0026 * t, 1, 6), [0, 0, 0]); }
  pile.put(m.polish, turned([[0.0105, -0.005], [0.012, -0.002], [0.012, 0.002], [0.0105, 0.005], [0, 0.006]], 14), joint);
}

// Pen and ink: a tray of dark wood with two square wells of cut glass and a trough, a quill in one
// well and a steel pen laid down wet.
function standish(pile, m, [x, z]) {
  const y = BOARD + 0.0045;
  const tray = [[-0.115, 0.052], [0.115, 0.052], [0.115, -0.052], [-0.115, -0.052]];
  pile.put(m.leg, moulding([[0, 0], [0.006, 0.003], [0.006, 0.01], [0.001, 0.014], [0.003, 0.019], [-0.003, 0.024], [-0.008, 0.02], [-0.01, 0.014]].map(([o, up]) => [o, up]), tray, true), [x, y, z]);
  pile.put(m.leg, plank(0.216, 0.006, 0.09, false), [x, y + 0.012, z]);
  for (const e of [-1, 1]) {
    const at = [x + e * 0.066, y + 0.014, z - 0.012];
    pile.put(m.ink, turned([[0, 0.003], [0.018, 0.003], [0.018, 0.024], [0, 0.024]], 12), at);
    pile.put(m.crystal, turned([[0.026, 0], [0.028, 0.004], [0.028, 0.032], [0.017, 0.042], [0.0145, 0.045]], 8), at, [0, TAU / 16, 0]);
    pile.put(m.polish, turned([[0.0165, 0.043], [0.0175, 0.046], [0.0165, 0.05], [0.013, 0.051]], 14), at);
    if (e < 0) pile.put(m.polish, turned([[0.0165, 0.052], [0.0165, 0.056], [0.011, 0.066], [0.004, 0.069], [0.0055, 0.074], [0, 0.078]], 14), at);
  }
  // The quill: a curved vane each side of its shaft, thinner to the tip.
  const well = [x + 0.066, y + 0.03, z - 0.012];
  const shaft = (t) => [well[0] + 0.07 * t + 0.05 * t * t, well[1] + 0.29 * t - 0.05 * t * t, well[2] - 0.05 * t];
  pile.put(m.quill, limb([shaft(0), shaft(0.35), shaft(0.7), shaft(1)], (t) => 0.0024 * (1 - 0.8 * t), 6, 5), [0, 0, 0]);
  for (const side of [-1, 1]) {
    const position = [];
    const wide = (t) => (t < 0.3 ? 0 : (side < 0 ? 0.013 : 0.024) * Math.sin(Math.PI * Math.min(1, ((t - 0.3) / 0.72) ** 0.6)) + (Math.sin(t * 70) > 0.85 ? -0.006 : 0));
    const p = (t, k) => { const q = shaft(t); return [q[0] + side * 0.72 * wide(t) * k, q[1] + side * -0.2 * wide(t) * k + 0.01 * k * k * t, q[2] + side * 0.6 * wide(t) * k]; };
    for (let i = 0; i < 16; i += 1) { const [a, b] = [0.3 + (i / 16) * 0.7, 0.3 + ((i + 1) / 16) * 0.7]; position.push(...p(a, 0), ...p(a, 1), ...p(b, 1), ...p(a, 0), ...p(b, 1), ...p(b, 0)); }
    const vane = shapeOf(position, new Array(position.length).fill(0), new Array((position.length / 3) * 2).fill(0));
    vane.computeVertexNormals();
    pile.put(m.quill, vane, [0, 0, 0]);
  }
  pile.put(m.leg, limb([[x - 0.08, y + 0.019, z + 0.034], [x, y + 0.02, z + 0.033], [x + 0.05, y + 0.019, z + 0.034]], (t) => 0.0026 + 0.0018 * t, 4, 7), [0, 0, 0]);
  pile.put(m.polish, limb([[x + 0.05, y + 0.019, z + 0.034], [x + 0.078, y + 0.018, z + 0.034]], (t) => 0.004 - 0.0034 * t, 2, 7), [0, 0, 0]);
}

// Letters and notes as they fell, a recorder, and a cup gone cold.
function loose(desk, pile, m) {
  const sheets = lit(canvasTex(px(1600), px(560), drawSheets), { side: THREE.DoubleSide, color: '#C4B898' });
  const rand = dice(98);
  [[1.02, 0.5, 0.35, 0], [1.16, 0.43, -0.2, 1], [-0.42, -0.42, 0.24, 2], [-0.28, -0.52, -0.3, 3], [-1.42, 0.02, 0.7, 0], [-0.52, -0.55, 2.9, 1]].forEach(([x, z, turn, which], k) => {
    const [w, h] = [0.2, 0.28];
    const [a, b] = [(rand() - 0.5) * 0.016, 0.006 + rand() * 0.018];
    const sheet = smoothTop(w, h, 4, 4, (s, t) => 0.0012 * (k % 3) + 0.0008 + b * (Math.max(0, s - 0.72) * 3.4) ** 2 * t + Math.abs(a) * (Math.max(0, 0.3 - t) * 3) ** 2 * (1 - s));
    for (let i = 0, uv = sheet.attributes.uv; i < uv.count; i += 1) uv.setXY(i, (which + uv.getX(i)) / 4, 1 - uv.getY(i));
    pile.put(sheets, sheet, [x, BOARD + 0.0055, z], [0, turn, 0]);
  });
  // The recorder, blue and cream, left across a letter.
  const pipe = turned([[0.008, 0], [0.0125, 0.004], [0.0125, 0.02], [0.0092, 0.03], [0.0092, 0.075], [0.013, 0.084], [0.0098, 0.095], [0.0108, 0.23], [0.0145, 0.243], [0.0115, 0.256], [0.0085, 0.325], [0, 0.326]], 9).rotateZ(Math.PI / 2).rotateY(0.5);
  const near = [-0.1, BOARD + 0.021, -0.56];
  pile.put(m.pipe, pipe, near);
  for (let k = 0; k < 6; k += 1) { const d = 0.11 + k * 0.021; pile.put(m.soot, new THREE.CircleGeometry(0.0028, 6).rotateX(-Math.PI / 2), [near[0] - Math.cos(0.5) * d, near[1] + 0.0106, near[2] + Math.sin(0.5) * d]); }
  // The mug.
  const mug = [-0.98, BOARD + 0.005, -0.12];
  pile.put(m.mug, turned([[0.034, 0], [0.038, 0.004], [0.0395, 0.05], [0.041, 0.092], [0.0395, 0.0945], [0.0365, 0.09], [0.0355, 0.02], [0, 0.016]], 16), mug);
  pile.put(m.mug, limb([[0.038, 0.076, 0], [0.066, 0.074, 0], [0.07, 0.048, 0], [0.058, 0.026, 0], [0.037, 0.022, 0]], 0.0052, 7, 6), mug, [0, 0.8, 0]);
  pile.put(m.tea, new THREE.CircleGeometry(0.0365, 20).rotateX(-Math.PI / 2), [mug[0], mug[1] + 0.066, mug[2]]);
}

// Books by hand, each with its boards, its rounded and banded back out of the shelves' own picture,
// and its leaves set in: [x, z, turn, how it is piled], the pile's books from the bottom.
function volumes(desk, m) {
  const spine = new THREE.MeshStandardMaterial({ map: m.books.map, emissiveMap: m.books.map, emissive: '#FFC890', emissiveIntensity: 0.2, roughness: 0.55 });
  worn(spine, { grime: 0.2, relief: 0.1, mirror: 0.14 });
  const pile = heap(desk);
  const rand = dice(313);
  const row = (k) => STOCK[k % STOCK.length].filter((b) => b.kind === 'stand' && b.tall > 0.2 && b.wide > 0.03);
  const near = (color) => { const c = new THREE.Color(color); return c.b > c.r && c.b >= c.g ? 2 : c.g > c.r ? 1 : c.r > 0.2 && c.g > 0.08 ? 3 : 0; };
  const tome = ([x, y, z], turn, book, r, lie = 0) => {
    const [t, tall, wide] = [book.wide, book.tall, book.tall * 0.72];
    const place = (shape) => (lie ? shape.rotateX(lie) : shape).rotateY(turn);
    const put = (material, shape) => pile.put(material, place(shape), [x, y, z]);
    const cover = near(book.color);
    // Lying flat: its back along x at +z, its boards above and below its leaves.
    for (const e of [0, 1]) put(m.boards, bound(turnedBoard(tall, wide), cover).translate(0, e ? t - 0.00175 : 0.00175, -wide / 2 + 0.004));
    put(m.leafEdge, new THREE.BoxGeometry(tall - 0.009, t - 0.007, wide - 0.01).translate(0, t / 2, -wide / 2 + 0.001));
    const back = new THREE.CylinderGeometry(t / 2, t / 2, tall, 8, 1, true, -Math.PI / 2, Math.PI).scale(1, 1, 0.55);
    const uv = back.attributes.uv;
    const [u0, u1] = [book.from / ATLAS.across, (book.from + book.wide) / ATLAS.across];
    const v0 = 1 - (r + 1) / ATLAS.rows;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (uv.getY(i) * book.tall) / ATLAS.high / ATLAS.rows);
    put(spine, back.rotateZ(Math.PI / 2).translate(0, t / 2, 0.003));
  };
  const heaped = (x, z, turn, r, count, from) => {
    const books = row(r).sort((a, b) => b.tall - a.tall).slice(from, from + count);
    let y = BOARD + 0.0045;
    for (const book of books) { tome([x + (rand() - 0.5) * 0.03, y, z + (rand() - 0.5) * 0.03], turn + (rand() - 0.5) * 0.55, book, r); y += book.wide; }
    return y;
  };
  heaped(0.86, -0.5, Math.PI + 0.3, 3, 3, 0);
  heaped(-1.12, -0.52, Math.PI - 0.5, 6, 4, 1);
  heaped(1.88, 0.36, 0.7, 8, 2, 2);
  const [one] = row(1);
  tome([0.02, BOARD + 0.0045, 0.58], 0.35, one, 1);
  pile.done();
}

// A board tall by wide, its head to the left, so its picture stands up it: seen from over and under.
function turnedBoard(tall, wide) {
  const shape = new THREE.BoxGeometry(tall, 0.0035, wide);
  const uv = shape.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 1 - uv.getY(i), 1 - uv.getX(i));
  return shape;
}

// The orrery: a mahogany drum with its winding key, a wheel train on the pillar, six worlds on
// cranked arms that go round each at its own rate, moons on two, and the great circle over all.
function orrery(desk, pile, m, [x, z]) {
  const y = BOARD + 0.0045;
  const hub = y + 0.36;
  pile.put(m.joinery, drummed([[0.17, 0], [0.18, 0.006], [0.182, 0.016], [0.17, 0.024], [0.165, 0.05], [0.172, 0.058], [0.172, 0.066], [0.16, 0.072], [0, 0.073]], 24), [x, y, z]);
  pile.put(m.polish, turned([[0.12, 0.073], [0.12, 0.077], [0.112, 0.079], [0.05, 0.079], [0.014, 0.115], [0.014, 0.2], [0.021, 0.217], [0.011, 0.236], [0.011, 0.3]], 16), [x, y, z]);
  // Three pillars to the great circle, which is flat and graduated.
  for (let k = 0; k < 3; k += 1) { const a = 0.6 + (k / 3) * TAU; pile.put(m.polish, limb([[Math.sin(a) * 0.15, 0.07, Math.cos(a) * 0.15], [Math.sin(a) * 0.2, 0.13, Math.cos(a) * 0.2], [Math.sin(a) * 0.3, 0.2, Math.cos(a) * 0.3], [Math.sin(a) * 0.352, 0.345, Math.cos(a) * 0.352]], (t) => 0.0062 - 0.002 * Math.sin(Math.PI * t), 6, 5), [x, y, z]); }
  pile.put(m.polish, turned([[0.34, 0.342], [0.372, 0.343], [0.372, 0.351], [0.34, 0.352], [0.34, 0.342]], 40), [x, y, z]);
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pile.put(m.soot, new THREE.PlaneGeometry(0.0016, k % 6 ? 0.01 : 0.022).rotateX(-Math.PI / 2).rotateY(a), [x + Math.sin(a) * 0.355, y + 0.3524, z + Math.cos(a) * 0.355]); }
  // The wheels under the arms.
  const wheel = (r, teeth) => { const shape = new THREE.Shape(); for (let k = 0; k < teeth * 2; k += 1) { const a = (k / (teeth * 2)) * TAU; const d = k % 2 ? r : r - 0.005; shape.lineTo(Math.cos(a) * d, Math.sin(a) * d); } return new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false }).rotateX(-Math.PI / 2); };
  pile.put(m.polish, wheel(0.052, 22), [x, y + 0.246, z]);
  pile.put(m.polish, wheel(0.034, 14), [x + 0.08, y + 0.246, z + 0.02]);
  pile.put(m.polish, turned([[0.004, 0.08], [0.004, 0.262]], 6), [x + 0.08, y, z + 0.02]);
  // The key.
  pile.put(m.polish, new THREE.TorusGeometry(0.013, 0.0036, 4, 12), [x - 0.13, y + 0.038, z + 0.135], [0, -0.77, 0]);
  // The sun, and its light on the hide.
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 9), new THREE.MeshBasicMaterial({ map: canvasTex(px(256), px(128), drawSun), toneMapped: false }));
  sun.position.set(x, hub, z);
  desk.add(sun);
  const corona = glow(desk, '#FFA03A', 0.42, x, hub, z, LOW ? 0.4 : 0.6);
  // The worlds.
  const worlds = new THREE.MeshStandardMaterial({ map: canvasTex(px(256), px(512), drawWorlds), roughness: 0.4, emissive: '#FFB060', emissiveIntensity: 0.1 });
  worlds.emissiveMap = worlds.map;
  worn(worlds, { grime: 0.1, relief: 0, mirror: 0.35 });
  const arms = [[0.112, 0.0125, 1, 2.4], [0.15, 0.0135, 2, 4.1], [0.188, 0.0105, 3, 5.3], [0.236, 0.0265, 4, 1.4], [0.284, 0.022, 5, 3.3], [0.318, 0.0165, 6, 0.1]].map(([r, size, which, from], k) => {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    group.rotation.y = from;
    desk.add(group);
    const own = heap(group);
    const low = y + 0.262 + k * 0.0065;
    own.put(m.polish, turned([[0.0145, 0], [0.0145, 0.005], [0.011, 0.0055]], 10), [0, low, 0]);
    own.put(m.polish, limb([[0.006, low + 0.0025, 0], [r * 0.6, low + 0.0025, 0], [r - 0.012, low + 0.003, 0], [r, low + 0.018, 0], [r, hub, 0]], 0.0023, 7, 4), [0, 0, 0]);
    const ball = new THREE.SphereGeometry(size, size > 0.02 ? 14 : 9, size > 0.02 ? 9 : 6);
    for (let i = 0, uv = ball.attributes.uv; i < uv.count; i += 1) uv.setY(i, 1 - (which + 1 - uv.getY(i)) / 8);
    own.put(worlds, ball, [r, hub, 0], [0.3, 0, 0.2]);
    if (which === 5) own.put(m.polish, new THREE.RingGeometry(size * 1.35, size * 2, 22).rotateX(-Math.PI / 2), [r, hub, 0], [0.3, 0, 0.25]);
    if (which === 2 || which === 4) { own.put(m.polish, limb([[r, hub - size - 0.006, 0], [r + size + 0.012, hub - size - 0.006, 0], [r + size + 0.012, hub, 0]], 0.0013, 4, 3), [0, 0, 0]); own.put(worlds, new THREE.SphereGeometry(0.0045, 6, 4), [r + size + 0.012, hub, 0]); }
    own.done();
    return { group, from, rate: 0.16 / (1 + k * 0.85) };
  });
  return { arms, sun, corona };
}
// A drum turned on the lathe, its grain at the wood's own size round it.
function drummed(profile, sides) {
  const shape = turned(profile, sides);
  const r = Math.max(...profile.map((p) => p[0]));
  for (let i = 0, uv = shape.attributes.uv; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * TAU * r * 0.8, uv.getY(i) * 1.1 + 0.3);
  return shape;
}

// The orrery runs, slowly.
export function turnOrrery(t, { arms, sun }) {
  for (const { group, from, rate } of arms) group.rotation.y = from + t * rate;
  sun.rotation.y = t * 0.1;
}

// The materials only the table's things are made of.
export function deskStuff(m) {
  m.boards = lit(canvasTex(px(1024), px(384), drawBoards2), { emissiveIntensity: 0.12, roughness: 0.55 }, { relief: 0.12, mirror: 0.12 });
  // The table's edge, the same mahogany gone dull under hands, so the lamps lie on it softly.
  m.band = worn(new THREE.MeshStandardMaterial({ map: m.joinery.map, emissiveMap: m.joinery.map, emissive: '#FFC08A', emissiveIntensity: 0.1, color: '#9A6A54', roughness: 0.58 }), { grime: 0.35, relief: 0.1, mirror: 0.16 });
  m.ink = std('#0A0E22', { rough: 0.1, flat: false });
  m.crystal = new THREE.MeshStandardMaterial({ color: '#D8E8E4', roughness: 0.04, transparent: true, opacity: 0.28, depthWrite: false, envMap: m.polish.envMap ?? null, envMapIntensity: 2.6, flatShading: true });
  m.quill = std('#D8D0BC', { rough: 0.8, flat: false, side: THREE.DoubleSide, emissive: '#6A5A40', ei: 0.35 });
  m.pebble = worn(std('#6A6A66', { rough: 0.7, flat: false }), { grime: 0.4, relief: 0.3 });
  m.pipe = worn(std('#B8B49C', { rough: 0.3, flat: false, emissive: '#4A4436', ei: 0.3 }), { grime: 0.15, relief: 0, mirror: 0.4 });
  m.mug = worn(std('#2A4A6A', { rough: 0.22, flat: false, emissive: '#14243A', ei: 0.4 }), { grime: 0.12, relief: 0.03, mirror: 0.5 });
  return m;
}
