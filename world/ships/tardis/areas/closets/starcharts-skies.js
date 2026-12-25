// The star chart room's open charts, all on one picture and no two alike: six that hang half unrolled from the
// wall, and the sheets that lie in its open drawers. Each is a ground, an ink, a plan of the sky, a name.
import { TAU, SERIF, hash, engrave, star } from './starry.js';
import { gallifreyan } from '../../kit.js';

const WIDE = 320, HANG = 512, LIE = 180, ROW = 6, ROWS = 5;
export const SKIES = [WIDE * ROW, HANG + LIE * ROWS];
// The name, the ground from top to foot, the ink, the second colour, the wash, the plan, its figures.
const HUNG = [
  ['NOX PROFVNDA', ['#102A5C', '#1A3E80', '#0C2048'], '#F0C468', '#FFF0C0', '240,196,104', 'wheel', ['lion', 'swan', 'scorpion']],
  ['MARE STELLARVM', ['#EAD6A4', '#E2C88C', '#D2B070'], '#3A2210', '#8A1E10', '40,90,150', 'wheel', ['ship', 'whale', 'serpent']],
  ['ORBES ERRANTES', ['#6A1A18', '#7E2620', '#48100F'], '#F2DCB0', '#FFC860', '255,220,150', 'orbits', ['bear']],
  ['TABVLA LVNÆ', ['#C4CCC0', '#B4BEB2', '#98A498'], '#22303A', '#7A2A1C', '40,70,90', 'moon', ['hare']],
  ['VIA LACTEA', ['#24143C', '#38205A', '#180C2A'], '#E4D8F4', '#FFD8A0', '200,170,255', 'spiral', ['eagle']],
  ['COMETA REDVX', ['#0A3634', '#104A45', '#072725'], '#D8F0D8', '#FFE08A', '190,240,210', 'comet', ['serpent', 'crown']],
];
const LAID = [
  ['PORTVS LONGINQVI', ['#E8D4A0', '#DCC084', '#CCA868'], '#3A2210', '#1E5A8A', '50,100,150', 'isles', ['ship']],
  ['DVO CÆLI', ['#E4DCC4', '#D8CCA8', '#C8B88C'], '#2A2A3A', '#8A1E10', '160,60,40', 'pair', []],
  ['ORBITÆ', ['#16305E', '#1E427C', '#10264C'], '#CFE4FF', '#FFD070', '150,200,255', 'orbits', []],
  ['NEBVLA RVBRA', ['#E6C8A8', '#DCB08C', '#C89470'], '#4A1410', '#B0341C', '190,60,30', 'isles', ['crab']],
  ['LEONIS CASTRA', ['#EADCB4', '#E0CC98', '#CCB478'], '#33240E', '#8A1E10', '190,120,40', 'net', ['lion', 'hare']],
  ['TVRBO', ['#101820', '#1C2C38', '#0A1016'], '#C8E0E8', '#FF9A5A', '150,210,230', 'spiral', []],
  ['VIA BALÆNÆ', ['#B8CCD0', '#A4BCC2', '#8CA6AE'], '#14303C', '#8A2A14', '30,90,120', 'wheel', ['whale', 'fish']],
  ['MENSES', ['#3A1830', '#562444', '#2A1022'], '#F0DCE4', '#FFD890', '240,200,220', 'phases', []],
  ['TAVRVS ET HOSTES', ['#DCCCA0', '#D0B884', '#BC9C64'], '#2E1C0C', '#2A5A3A', '60,120,70', 'net', ['bull', 'scorpion']],
  ['CAVDA', ['#EEE4C8', '#E2D4AC', '#D0BC88'], '#22283A', '#B04A18', '200,110,40', 'comet', []],
  ['FRETVM AQVILÆ', ['#1C3A30', '#2A5244', '#142A22'], '#E8DCA8', '#FFC060', '230,210,140', 'wheel', ['eagle', 'serpent']],
  ['SOLES GEMINI', ['#EAD0A0', '#E0BC80', '#D0A25E'], '#4A200E', '#1E4A7A', '200,120,30', 'orbits', []],
  ['ARCHIPELAGVS', ['#1A2A50', '#263C6C', '#121E3C'], '#F0D890', '#8AE0FF', '120,180,230', 'isles', ['fish']],
  ['VRSA MAIOR', ['#D8D4C4', '#CCC4AC', '#B8AC8C'], '#26262E', '#8A1E10', '90,110,150', 'net', ['bear']],
  ['HEMISPHÆRIA', ['#5A3418', '#74461F', '#40240F'], '#F6E2B4', '#FFC468', '250,220,160', 'pair', []],
  ['FACIES LVNÆ', ['#E8E0CC', '#DCD0B0', '#CABB92'], '#30281C', '#3A5A8A', '80,110,150', 'phases', []],
  ['CYGNI ALA', ['#0E2C3C', '#164258', '#0A1E2A'], '#D4ECF0', '#FFDC90', '170,220,235', 'net', ['swan', 'lyre']],
  ['GYRVS MAGNVS', ['#E6D2AC', '#DABE8C', '#C6A46C'], '#3C1E12', '#5A2A7A', '110,60,140', 'spiral', ['goblet']],
  ['CORVVS', ['#CFC6B0', '#C2B698', '#A89A78'], '#1E2430', '#96301A', '70,90,130', 'wheel', ['eagle', 'hare']],
  ['INSVLÆ LVCIS', ['#22183C', '#332452', '#170F2A'], '#E6DCF6', '#FFCF80', '190,170,250', 'isles', ['swan']],
  ['STELLA CRINITA', ['#1A2230', '#28344A', '#101722'], '#F0E4C4', '#FF9A58', '255,190,120', 'comet', []],
  ['REGNVM PISCIVM', ['#A8C0B4', '#98B2A4', '#7E9A8C'], '#142A26', '#8A3A14', '30,100,90', 'net', ['fish', 'crab']],
  ['ORBES MINORES', ['#EFE2C2', '#E4D2A4', '#D0B880'], '#2C2418', '#A0341C', '150,100,40', 'orbits', []],
  ['VTRAQVE LVNA', ['#122E4A', '#1A4064', '#0C2036'], '#DCE8F0', '#FFD88A', '170,210,240', 'phases', []],
  ['VERTEX', ['#E2C8A0', '#D6B684', '#BE9A62'], '#40200E', '#1C5A6A', '60,110,130', 'spiral', ['serpent']],
  ['AVSTER ET BOREAS', ['#D0D8D0', '#C0CABF', '#A6B2A4'], '#20302C', '#8A2418', '50,110,90', 'pair', []],
  ['LYRA', ['#4A1A26', '#642634', '#35111A'], '#F4DCC4', '#FFC878', '250,200,170', 'net', ['lyre', 'crown']],
  ['SCYLLA', ['#E6DAB8', '#DACA9A', '#C4AE76'], '#24303C', '#9A2E16', '50,90,140', 'isles', ['serpent']],
  ['CORONA', ['#163A34', '#205048', '#0E2824'], '#E4F0D4', '#FFD070', '190,235,190', 'wheel', ['crown', 'goblet']],
  ['ITER VRSÆ', ['#DCC49C', '#CEB280', '#B4945E'], '#2E1A12', '#2A4A80', '70,100,160', 'orbits', ['bear']],
];
const ring = (pen, x, y, r, wide) => { pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); };
const PLANS = {
  // A wheel of the year: rings, its spokes run out over the sheet.
  wheel(pen, x, y, r) {
    for (const [q, wide] of [[1, 2.2], [0.94, 0.9], [0.68, 1.1], [0.38, 1.1]]) ring(pen, x, y, r * q, wide);
    pen.globalAlpha = 0.55; pen.lineWidth = 0.8;
    for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU, q = r * (k % 2 ? 0.94 : 2.3); pen.beginPath(); pen.moveTo(x + Math.sin(a) * r * 0.38, y + Math.cos(a) * r * 0.38); pen.lineTo(x + Math.sin(a) * q, y + Math.cos(a) * q); pen.stroke(); }
    pen.globalAlpha = 1;
  },
  // Worlds on their paths about a sun, or two.
  orbits(pen, x, y, r, n, { gold, k }) {
    for (let q = 1; q < 8; q += 1) {
      const p = r * (0.12 + 0.135 * q), a = hash(k * 7 + q) * TAU, s = r * (0.022 + 0.05 * hash(k * 3 + q * 5));
      pen.save(); pen.translate(x, y); pen.rotate(0.16 * (hash(k + q) - 0.5)); pen.lineWidth = q % 3 ? 0.9 : 1.8; pen.setLineDash(q === 5 ? [5, 4] : []);
      pen.beginPath(); pen.ellipse(0, 0, p * 1.12, p, 0, 0, TAU); pen.stroke(); pen.setLineDash([]);
      pen.fillStyle = ['#E08A3A', '#7AB0C8', '#C85A3A', '#E8D8A0', '#8A9A5A', '#B890C0', '#D8B878'][q - 1]; pen.beginPath(); pen.arc(Math.sin(a) * p * 1.12, Math.cos(a) * p, s, 0, TAU); pen.fill(); pen.lineWidth = 0.8; pen.stroke();
      if (q === 4) { pen.beginPath(); pen.ellipse(Math.sin(a) * p * 1.12, Math.cos(a) * p, s * 2, s * 0.6, 0.4, 0, TAU); pen.stroke(); }
      pen.restore();
    }
    pen.fillStyle = gold; for (const e of k % 2 ? [-1, 1] : [0]) star(pen, x + e * r * 0.07, y, r * 0.12, 16);
  },
  // The moon's own face, its seas and its craters.
  moon(pen, x, y, r, n, { wash, k }) {
    ring(pen, x, y, r, 2.2); ring(pen, x, y, r * 0.96, 0.8);
    pen.save(); pen.beginPath(); pen.arc(x, y, r * 0.96, 0, TAU); pen.clip();
    for (let q = 0; q < 9; q += 1) { pen.fillStyle = 'rgba(' + wash + ',0.2)'; pen.beginPath(); pen.ellipse(x + (hash(k + q * 3) - 0.5) * r * 1.5, y + (hash(k + q * 7) - 0.5) * r * 1.5, r * (0.14 + 0.26 * hash(q)), r * (0.1 + 0.18 * hash(q * 5)), hash(q * 9) * 3, 0, TAU); pen.fill(); }
    for (let q = 0; q < 70; q += 1) { const a = hash(q * 3.1 + k) * TAU, d = Math.sqrt(hash(q * 5.3)) * r * 0.92, s = r * (0.012 + 0.07 * hash(q * 7.7) ** 3); ring(pen, x + Math.sin(a) * d, y + Math.cos(a) * d, s, 0.8); pen.beginPath(); pen.arc(x + Math.sin(a) * d, y + Math.cos(a) * d, s * 0.75, 0.6, 2.8); pen.stroke(); }
    pen.globalAlpha = 0.4; for (const q of [-0.6, -0.3, 0, 0.3, 0.6]) { pen.lineWidth = 0.7; pen.beginPath(); pen.ellipse(x, y, Math.abs(q) * r, r, 0, 0, TAU); pen.moveTo(x - r, y + q * r); pen.lineTo(x + r, y + q * r); pen.stroke(); }
    pen.restore();
  },
  // The arms of a wheel of suns, seen from above it.
  spiral(pen, x, y, r, n, { ink, gold, k }) {
    for (const q of [0.35, 0.7, 1.05]) { pen.globalAlpha = 0.5; pen.setLineDash([4, 5]); ring(pen, x, y, r * q, 0.8); } pen.setLineDash([]);
    for (let q = 0; q < 900; q += 1) { const t = hash(q * 1.7 + k), a = (q % 4) * (TAU / 4) + t * 5.2 + (hash(q * 3.9) - 0.5) * (0.9 - 0.5 * t), d = r * (0.08 + 1.02 * t); pen.globalAlpha = 0.35 + 0.65 * hash(q); pen.fillStyle = q % 5 ? ink : gold; const s = 0.6 + 1.5 * hash(q * 7) ** 3; pen.fillRect(x + Math.sin(a) * d * 1.1, y + Math.cos(a) * d * 0.82, s, s); }
    pen.globalAlpha = 1; const g = pen.createRadialGradient(x, y, 0, x, y, r * 0.3); g.addColorStop(0, gold); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - r * 0.3, y - r * 0.3, r * 0.6, r * 0.6);
    pen.strokeStyle = gold; pen.lineWidth = 1.4; pen.beginPath(); pen.moveTo(x + r * 0.5, y + r * 0.3); pen.lineTo(x + r * 0.85, y + r * 0.62); pen.stroke(); ring(pen, x + r * 0.46, y + r * 0.26, r * 0.055, 1.4); pen.strokeStyle = ink;
  },
  // A comet's way round, its tail turned from the sun at each reckoning.
  comet(pen, x, y, r, n, { gold, wash }) {
    pen.fillStyle = gold; star(pen, x - r * 0.35, y + r * 0.3, r * 0.13, 12);
    for (const q of [0.3, 0.55, 0.85]) ring(pen, x - r * 0.35, y + r * 0.3, r * q, 0.8);
    pen.setLineDash([6, 4]); pen.lineWidth = 1.5; pen.beginPath(); pen.ellipse(x + r * 0.16, y - r * 0.1, r * 1.05, r * 0.5, -0.66, 0, TAU); pen.stroke(); pen.setLineDash([]);
    for (let q = 0; q < 7; q += 1) {
      const a = -2.6 + q * 0.72, c = Math.cos(-0.66), s = Math.sin(-0.66), ex = Math.cos(a) * r * 1.05, ey = Math.sin(a) * r * 0.5, px = x + r * 0.16 + ex * c - ey * s, py = y - r * 0.1 + ex * s + ey * c, dx = px - x + r * 0.35, dy = py - y - r * 0.3, d = Math.hypot(dx, dy), l = r * r * 0.32 / Math.max(d, r * 0.4);
      const g = pen.createLinearGradient(px, py, px + (dx / d) * l, py + (dy / d) * l); g.addColorStop(0, 'rgba(' + wash + ',0.85)'); g.addColorStop(1, 'rgba(' + wash + ',0)'); pen.fillStyle = g;
      pen.beginPath(); pen.moveTo(px - (dy / d) * 3, py + (dx / d) * 3); pen.lineTo(px + (dx / d) * l - (dy / d) * l * 0.2, py + (dy / d) * l + (dx / d) * l * 0.2); pen.lineTo(px + (dx / d) * l + (dy / d) * l * 0.2, py + (dy / d) * l - (dx / d) * l * 0.2); pen.lineTo(px + (dy / d) * 3, py - (dx / d) * 3); pen.fill();
      pen.fillStyle = gold; pen.beginPath(); pen.arc(px, py, 3.4, 0, TAU); pen.fill();
    }
  },
  // Clouds drawn like islands, height within height, soundings about them.
  isles(pen, x, y, r, n, { ink, wash, k }, w, h) {
    pen.globalAlpha = 0.4; pen.lineWidth = 0.7;
    for (let q = 0; q < 16; q += 1) { const a = (q / 16) * TAU; pen.beginPath(); pen.moveTo(w * 0.22, h * 0.72); pen.lineTo(w * 0.22 + Math.sin(a) * w * 1.2, h * 0.72 + Math.cos(a) * w * 1.2); pen.stroke(); }
    pen.globalAlpha = 1;
    for (let j = 0; j < 7; j += 1) {
      const cx = w * (0.12 + 0.78 * hash(k * 3 + j * 1.9)), cy = h * (0.16 + 0.62 * hash(k * 5 + j * 2.7)), s = r * (0.16 + 0.42 * hash(k + j * 3.3));
      for (let e = 0; e < 4; e += 1) { pen.beginPath(); for (let q = 0; q <= 40; q += 1) { const a = (q / 40) * TAU, d = s * (1 - e * 0.24) * (1 + 0.24 * Math.sin(a * 3 + j) + 0.13 * Math.sin(a * 7 + k + j * 2) + 0.07 * Math.sin(a * 13 + j)); pen.lineTo(cx + Math.sin(a) * d * 1.3, cy + Math.cos(a) * d); } pen.fillStyle = 'rgba(' + wash + ',0.17)'; pen.fill(); pen.lineWidth = e ? 0.7 : 1.5; pen.stroke(); }
    }
    pen.fillStyle = ink; pen.font = '9px ' + SERIF; for (let q = 0; q < 40; q += 1) pen.fillText(String(Math.floor(hash(q * 3 + k) * 90) + 7), w * hash(q * 7 + k), h * (0.1 + 0.72 * hash(q * 11 + k)));
  },
  // Two halves of one heaven.
  pair(pen, x, y, r, n, { gold, wash, k }, w) {
    for (const e of [-1, 1]) {
      const cx = w / 2 + e * r * 1.04; pen.fillStyle = 'rgba(' + wash + ',0.16)'; pen.beginPath(); pen.arc(cx, y, r, 0, TAU); pen.fill(); ring(pen, cx, y, r, 2); ring(pen, cx, y, r * 0.95, 0.7);
      for (const q of [0.25, 0.55, 0.8]) { pen.lineWidth = 0.7; pen.beginPath(); pen.ellipse(cx, y, q * r * 0.95, r * 0.95, 0, 0, TAU); pen.stroke(); for (const s of [-1, 1]) { const u = Math.sqrt(1 - q * q) * r * 0.95; pen.beginPath(); pen.moveTo(cx - u, y + s * q * r * 0.95); pen.quadraticCurveTo(cx, y + s * q * r * 0.75, cx + u, y + s * q * r * 0.95); pen.stroke(); } }
      pen.fillStyle = gold; for (let q = 0; q < 40; q += 1) { const a = hash(q * 3 + k + e) * TAU, d = Math.sqrt(hash(q * 7 + e)) * r * 0.88; star(pen, cx + Math.sin(a) * d, y + Math.cos(a) * d, 1.4 + 3 * hash(q) ** 3, 5); }
    }
  },
  // A moon's faces, month under month.
  phases(pen, x, y, r, n, { ink, k }, w, h) {
    for (let j = 0; j < 3; j += 1) for (let q = 0; q < 8; q += 1) {
      const s = h * 0.095, cx = w * (0.12 + 0.76 * (q / 7)), cy = h * (0.2 + 0.25 * j), a = ((q + j * 0.7) / 8) * TAU, turn = Math.cos(a), late = Math.sin(a) < 0;
      pen.fillStyle = '#F4E8CC'; pen.beginPath(); pen.arc(cx, cy, s, 0, TAU); pen.fill();
      pen.fillStyle = 'rgba(16,12,24,0.88)'; pen.beginPath(); pen.arc(cx, cy, s, -Math.PI / 2, Math.PI / 2, late); pen.ellipse(cx, cy, Math.abs(turn) * s, s, 0, Math.PI / 2, -Math.PI / 2, (turn > 0) === late); pen.fill();
      ring(pen, cx, cy, s + 1, 1); pen.fillStyle = ink; pen.font = '8px ' + SERIF; pen.textAlign = 'center'; pen.fillText(String(q * 4 + j + 1 + k % 3), cx, cy + s + 9);
    }
  },
  // The sky ruled in hours and degrees.
  net(pen, x, y, r, n, o, w, h) {
    pen.globalAlpha = 0.5; pen.lineWidth = 0.7;
    for (let q = 1; q < 14; q += 1) { pen.beginPath(); pen.moveTo((q / 14) * w, 0); pen.quadraticCurveTo((q / 14) * w + (q - 7) * 3, h / 2, (q / 14) * w, h); pen.stroke(); }
    for (let q = 1; q < 8; q += 1) { pen.beginPath(); pen.moveTo(0, (q / 8) * h); pen.quadraticCurveTo(w / 2, (q / 8) * h - 12, w, (q / 8) * h); pen.stroke(); }
    pen.globalAlpha = 1; pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(0, h * 0.7); pen.bezierCurveTo(w * 0.3, h * 0.1, w * 0.6, h * 0.95, w, h * 0.3); pen.stroke();
  },
};
function sheet(pen, w, h, [name, ground, ink, gold, wash, plan, figures], k) {
  const g = pen.createLinearGradient(0, 0, w * 0.6, h), tall = h > w, foot = tall ? 46 : 24;
  ground.forEach((tone, q) => g.addColorStop(q / 2, tone)); pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  for (let q = 0; q < 34; q += 1) { const x = hash(q * 3 + k) * w, y = hash(q * 7 + k) * h, r = 14 + hash(q + k) * 50, s = pen.createRadialGradient(x, y, 0, x, y, r), c = q % 3 ? '70,40,16' : wash; s.addColorStop(0, 'rgba(' + c + ',0.15)'); s.addColorStop(1, 'rgba(' + c + ',0)'); pen.fillStyle = s; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  pen.save(); pen.beginPath(); pen.rect(14, 14, w - 28, h - 28 - foot * 0.7); pen.clip();
  pen.strokeStyle = pen.fillStyle = ink;
  const r = tall ? w * 0.39 : h * 0.37, x = w * (tall ? 0.42 + 0.16 * hash(k * 5) : 0.36 + 0.28 * hash(k * 5)), y = tall ? h * 0.37 : h * 0.45;
  PLANS[plan](pen, x, y, r, k, { ink, gold, wash, k }, w, h);
  pen.strokeStyle = pen.fillStyle = ink;
  const seats = plan === 'wheel' ? [[x / w, y / h, 0.6], [0.24, 0.77, 0.4], [0.75, 0.76, 0.38]] : tall ? [[0.72, 0.78, 0.44], [0.24, 0.8, 0.34]] : plan === 'net' ? [[0.3, 0.42, 0.72], [0.74, 0.5, 0.66]] : [[x > w / 2 ? 0.16 : 0.84, 0.36, 0.5]];
  figures.slice(0, tall ? 3 : 2).forEach((each, q) => { const [a, b, s] = !tall && plan === 'wheel' && q ? [x > w / 2 ? 0.16 : 0.84, 0.5, 0.5] : seats[q]; engrave(pen, each, a * w, b * h, r * s, { ink, gold, wash: 'rgba(' + wash + ',0.3)', hatch: 0.4, join: true, fine: 1.3 }); });
  pen.fillStyle = gold;
  for (let q = 0; q < (tall ? 110 : 60); q += 1) star(pen, 20 + hash(q * 3 + k * 9) * (w - 40), 20 + hash(q * 7 + k * 5) * (h - 40), 1.3 + 4 * hash(q * 5 + k) ** 4, 5);
  if (tall && plan !== 'comet') { pen.strokeStyle = gold; pen.lineWidth = 1.9; pen.setLineDash([8, 5]); pen.beginPath(); pen.moveTo(30, h * (0.58 + 0.06 * hash(k))); pen.bezierCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 0.74, w - 34, h * (0.52 + 0.1 * hash(k * 3))); pen.stroke(); pen.setLineDash([]); }
  pen.restore();
  gallifreyan(pen, w * (k % 2 ? 0.84 : 0.15), tall ? h * 0.1 : h * 0.2, tall ? 22 : 15, ink, 4 + k);
  pen.strokeStyle = pen.fillStyle = ink; pen.lineWidth = tall ? 3.4 : 2.4; pen.strokeRect(8, 8, w - 16, h - 16); pen.lineWidth = 1; pen.strokeRect(14, 14, w - 28, h - 28);
  for (let q = 0; q < 44; q += 1) if (q % 2) { pen.fillRect(8, 14 + (q / 44) * (h - 28), 6, (h - 28) / 44); pen.fillRect(w - 14, 14 + (q / 44) * (h - 28), 6, (h - 28) / 44); }
  pen.textAlign = 'center'; pen.font = '700 ' + (tall ? 23 : 15) + 'px ' + SERIF; pen.fillText(name, w / 2, h - (tall ? 30 : 20));
}
// The whole picture, every sheet in its place on it.
export function skies(pen) {
  const put = (each, x, y, h, k) => { pen.save(); pen.beginPath(); pen.rect(x, y, WIDE, h); pen.clip(); pen.translate(x, y); sheet(pen, WIDE, h, each, k); pen.restore(); };
  HUNG.forEach((each, k) => put(each, k * WIDE, 0, HANG, k));
  LAID.forEach((each, k) => put(each, (k % ROW) * WIDE, HANG + Math.floor(k / ROW) * LIE, LIE, k + 11));
}
// Where on it the kth that hangs is, [u0, v0, u1, v1], and whether it is dark; and the kth that lies, its foot as
// deep as `part` of its width.
export const hung = (k) => [k / ROW, 1 - HANG / SKIES[1], (k + 1) / ROW, 1];
export const isDark = (k) => k !== 1 && k !== 3;
export const laid = (k, part = 1) => { const n = k % LAID.length, v = 1 - (HANG + (Math.floor(n / ROW) + 1) * LIE) / SKIES[1]; return [(n % ROW) / ROW, v, (n % ROW + 1) / ROW, v + Math.min(LIE, part * WIDE) / SKIES[1]]; };
