// The carpets of the library's further aisle and the round room at its end, as they were tied: faded
// madder and indigo with old gold. Down the aisle ten medallions, no two alike, every other one turned
// for whoever is walking back, and along both its edges the same few words in all the tongues they have
// been said in. In the round room a ring of open books with candles between them, and round that, for
// whoever kneels to it, what the last shelf has to say.
import { THREE } from '../../../../storyboard/rig.js';
import { TAU, hash, gallifreyan } from '../kit.js';

const WOOL = { madder: '#601814', deep: '#45100F', night: '#141C38', blue: '#2B4468', ivory: '#C4AE82', gold: '#A87A34', green: '#3E4E30', rose: '#98482E', dark: '#1A0C0A', pale: '#B9A277' };
const SERIF = '"Hoefler Text", "Baskerville", "Palatino", Georgia, serif';

const disc = (p, x, y, r, tone) => { p.fillStyle = tone; p.beginPath(); p.arc(x, y, r, 0, TAU); p.fill(); };
const loop = (p, x, y, r, wide, tone) => { p.strokeStyle = tone; p.lineWidth = wide; p.beginPath(); p.arc(x, y, r, 0, TAU); p.stroke(); };
const leaf = (p, x, y, long, wide, a, tone) => { p.fillStyle = tone; p.beginPath(); p.ellipse(x, y, long, wide, a, 0, TAU); p.fill(); };
const flower = (p, x, y, r, n, deep, tone, a = 0) => { p.fillStyle = tone; p.beginPath(); for (let k = 0; k <= n * 6; k += 1) { const t = (k / (n * 6)) * TAU, d = r * (1 - deep + deep * Math.abs(Math.cos((t * n) / 2))); p.lineTo(x + Math.cos(t + a) * d, y + Math.sin(t + a) * d); } p.fill(); };
// A flower face on, ring within ring, a dark line between each.
function bloom(p, x, y, r, kind = 0, a = 0) {
  const [out, mid, heart] = [[WOOL.ivory, WOOL.rose, WOOL.night], [WOOL.gold, WOOL.blue, WOOL.ivory], [WOOL.rose, WOOL.ivory, WOOL.deep], [WOOL.blue, WOOL.ivory, WOOL.rose]][kind % 4];
  for (const [k, n, tone, turn] of [[1.14, 8, WOOL.dark, 0], [1, 8, out, 0], [0.7, 8, WOOL.dark, 0.39], [0.6, 8, mid, 0.39], [0.34, 6, WOOL.dark, 0], [0.27, 6, heart, 0]]) flower(p, x, y, r * k, n, 0.22, tone, a + turn);
}
// A vine coiled in on itself, leaves off both sides of it.
function vine(p, x, y, r, from, turns, tone = WOOL.gold, wide = 2) {
  p.strokeStyle = tone; p.lineWidth = wide; p.lineCap = 'round'; p.beginPath();
  const on = (s) => { const a = from + turns * TAU * s, d = r * (1 - s * 0.8); return [x + Math.cos(a) * d, y + Math.sin(a) * d, a]; };
  for (let k = 0; k <= 40; k += 1) { const [a, b] = on(k / 40); p.lineTo(a, b); }
  p.stroke();
  for (let k = 1; k < 12; k += 1) { const [a, b, t] = on(k / 12), e = k % 2 ? 1 : -1; leaf(p, a + Math.cos(t) * e * r * 0.15, b + Math.sin(t) * e * r * 0.15, r * 0.16, r * 0.065, t + e * 0.8, k % 3 ? WOOL.green : WOOL.gold); }
}
// The ground: madder, its dye lots a few hands each, never quite the one before.
function ground(p, w, h, tone, lots) {
  p.fillStyle = tone; p.fillRect(0, 0, w, h);
  for (let y = 0, k = 0; y < h; k += 1) {
    const high = (0.4 + hash(k * 3.1) * 1.8) * lots, tone = k % 2 ? 'rgba(20,6,4,' + 0.15 * hash(k * 7) : 'rgba(230,150,100,' + 0.06 * hash(k * 5), g = p.createLinearGradient(0, y, 0, y + high * 1.6);
    g.addColorStop(0, tone.replace(/[\d.]+$/, '0') + ')'); g.addColorStop(0.35, tone + ')'); g.addColorStop(0.65, tone + ')'); g.addColorStop(1, tone.replace(/[\d.]+$/, '0') + ')');
    p.fillStyle = g; p.fillRect(0, y, w, high * 1.6); y += high;
  }
}

///////////////
// The aisle
///////////////

// What each medallion holds, drawn r about its middle, its head up.
const HELD = [
  (p, r) => { for (const s of [-1, 1]) { p.beginPath(); p.moveTo(0, -r * 0.3); p.quadraticCurveTo(s * r * 0.4, -r * 0.62, s * r * 0.86, -r * 0.36); p.lineTo(s * r * 0.86, r * 0.42); p.quadraticCurveTo(s * r * 0.4, r * 0.16, 0, r * 0.5); p.fill(); } p.fillStyle = WOOL.night; for (const s of [-1, 1]) for (let k = 0; k < 4; k += 1) p.fillRect(s * r * 0.46 - r * 0.25, r * (-0.28 + k * 0.15), r * (k === 3 ? 0.3 : 0.5), r * 0.05); },   // a book, open
  (p, r) => { p.fillRect(-r * 0.16, -r * 0.08, r * 0.32, r * 0.72); p.fillRect(-r * 0.46, r * 0.6, r * 0.92, r * 0.16); p.fillStyle = '#E2A040'; p.beginPath(); p.moveTo(0, -r * 0.86); p.quadraticCurveTo(r * 0.34, -r * 0.34, 0, -r * 0.14); p.quadraticCurveTo(-r * 0.34, -r * 0.34, 0, -r * 0.86); p.fill(); for (let k = 0; k < 7; k += 1) { const a = -Math.PI / 2 + (k - 3) * 0.42; disc(p, Math.cos(a) * r * 0.84, -r * 0.34 + Math.sin(a) * r * 0.6, r * 0.045, WOOL.gold); } },   // a candle
  (p, r) => { p.beginPath(); p.ellipse(0, r * 0.14, r * 0.5, r * 0.68, 0, 0, TAU); p.fill(); for (const s of [-1, 1]) { p.beginPath(); p.moveTo(s * r * 0.5, -r * 0.8); p.lineTo(s * r * 0.08, -r * 0.42); p.lineTo(s * r * 0.5, -r * 0.2); p.fill(); disc(p, s * r * 0.2, -r * 0.22, r * 0.17, WOOL.gold); disc(p, s * r * 0.2, -r * 0.22, r * 0.09, WOOL.dark); p.fillStyle = WOOL.ivory; } p.fillStyle = WOOL.rose; p.fillRect(-r * 0.05, -r * 0.1, r * 0.1, r * 0.15); for (let j = 0; j < 3; j += 1) for (let k = -1; k <= 1; k += 1) leaf(p, k * r * 0.2, r * (0.2 + j * 0.17), r * 0.05, r * 0.085, 0, WOOL.blue); },   // an owl
  (p, r) => { p.lineWidth = r * 0.12; p.beginPath(); p.arc(0, -r * 0.42, r * 0.3, 0, TAU); p.stroke(); p.fillRect(-r * 0.07, -r * 0.14, r * 0.14, r * 1.0); p.fillRect(0, r * 0.42, r * 0.32, r * 0.13); p.fillRect(0, r * 0.7, r * 0.42, r * 0.13); },   // a key
  (p, r) => { p.lineWidth = r * 0.09; for (const s of [-1, 1]) { p.beginPath(); p.moveTo(s * r * 0.26, -r * 0.86); p.lineTo(s * r * 0.32, r * 0.86); p.stroke(); } for (let k = 0; k < 6; k += 1) p.fillRect(-r * 0.3, r * (-0.66 + k * 0.27), r * 0.6, r * 0.08); },   // a ladder
  (p, r) => { p.beginPath(); p.ellipse(r * 0.08, r * 0.26, r * 0.66, r * 0.36, 0, 0, TAU); p.fill(); disc(p, -r * 0.46, 0, r * 0.29, WOOL.ivory); p.fillStyle = WOOL.ivory; for (const s of [-1, 1]) { p.beginPath(); p.moveTo(-r * 0.46 + s * r * 0.28, -r * 0.42); p.lineTo(-r * 0.46 + s * r * 0.02, -r * 0.2); p.lineTo(-r * 0.46 + s * r * 0.28, -r * 0.02); p.fill(); } p.strokeStyle = WOOL.ivory; p.lineWidth = r * 0.13; p.beginPath(); p.arc(r * 0.3, r * 0.3, r * 0.54, -0.6, 2.1); p.stroke(); p.strokeStyle = WOOL.night; p.lineWidth = r * 0.05; for (const s of [-1, 1]) { p.beginPath(); p.arc(-r * 0.46 + s * r * 0.11, -r * 0.03, r * 0.06, 0.2, Math.PI - 0.2); p.stroke(); } },   // somebody asleep
  (p, r) => { p.fillRect(-r * 0.08, r * 0.0, r * 0.16, r * 0.84); for (const [x, y, s] of [[0, -0.5, 0.34], [-0.4, -0.22, 0.3], [0.4, -0.22, 0.3], [-0.2, 0.06, 0.24], [0.22, 0.06, 0.24]]) disc(p, x * r, y * r, s * r, WOOL.green); for (const [x, y] of [[0, -0.6], [-0.44, -0.3], [0.42, -0.16], [-0.12, -0.12], [0.2, -0.4], [-0.24, 0.1]]) { p.fillStyle = WOOL.pale; p.fillRect(x * r - r * 0.08, y * r - r * 0.055, r * 0.16, r * 0.11); } },   // the tree the pages grow on
  (p, r) => { p.lineWidth = r * 0.1; for (const s of [-1, 1]) { p.beginPath(); p.arc(s * r * 0.42, r * 0.06, r * 0.31, 0, TAU); p.stroke(); p.beginPath(); p.moveTo(s * r * 0.72, 0); p.quadraticCurveTo(s * r * 0.98, -r * 0.24, s * r * 0.86, -r * 0.46); p.stroke(); } p.beginPath(); p.arc(0, r * 0.06, r * 0.12, Math.PI, 0); p.stroke(); },   // spectacles, for a second opinion
  (p, r) => { p.save(); p.rotate(0.6); p.beginPath(); p.moveTo(0, r * 0.94); p.lineTo(-r * 0.05, r * 0.2); p.quadraticCurveTo(-r * 0.42, -r * 0.3, 0, -r * 0.94); p.quadraticCurveTo(r * 0.36, -r * 0.24, r * 0.05, r * 0.2); p.fill(); p.strokeStyle = WOOL.night; p.lineWidth = r * 0.04; for (let k = 0; k < 5; k += 1) for (const s of [-1, 1]) { p.beginPath(); p.moveTo(0, r * (0.1 - k * 0.19)); p.lineTo(s * r * 0.24, -r * (0.1 + k * 0.19)); p.stroke(); } p.restore(); },   // a pen
  (p, r) => { p.fillStyle = '#5478B0'; p.fillRect(-r * 0.42, -r * 0.5, r * 0.84, r * 1.3); p.fillRect(-r * 0.34, -r * 0.66, r * 0.68, r * 0.18); p.fillRect(-r * 0.08, -r * 0.88, r * 0.16, r * 0.24); p.fillStyle = WOOL.pale; for (const s of [-1, 1]) p.fillRect(s * r * 0.2 - r * 0.14, -r * 0.36, r * 0.28, r * 0.3); p.fillStyle = WOOL.night; for (const s of [-1, 1]) for (const y of [0.04, 0.42]) p.fillRect(s * r * 0.2 - r * 0.14, r * y, r * 0.28, r * 0.28); },   // how one got here
];
const SAID = ['ONE MORE CHAPTER', 'UN CHAPITRE DE PLUS', 'NUR NOCH EIN KAPITEL', 'UN CAPÍTULO MÁS', 'ANCORA UNA PAGINA', 'VNVM ADHVC CAPVT', 'ΑΚΟΜΑ ΕΝΑ ΚΕΦΑΛΑΙΟ', 'ЕЩЁ ОДНА ГЛАВА', 'BARA ETT KAPITEL TILL', 'UN BENNOD ARALL', 'JESZCZE JEDEN ROZDZIAŁ', 'NOG ÉÉN HOOFDSTUK'];

// `wide` metres by `long` on a canvas w by h, the way in at its top.
export const drawAisle = (wide, long) => (p, w, h) => {
  const m = w / wide, c = w / 2, n = HELD.length, step = h / n;
  ground(p, w, h, WOOL.madder, 0.14 * m);
  // The field: vines either side of the medallions, blossom where they meet, small leaves blown over it.
  for (let k = 0; k < 520; k += 1) leaf(p, c + (hash(k * 1.7) - 0.5) * 0.74 * m, hash(k * 2.9) * h, 0.015 * m, 0.0065 * m, hash(k) * TAU, [WOOL.deep, '#7A3222', '#4A3A24', WOOL.deep, '#7C4A24'][k % 5]);
  for (let k = 0; k < n; k += 1) {
    const y = (k + 1) * step;
    for (const at of k === n - 1 ? [y, 0] : [y]) {
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { p.save(); p.translate(c, at); p.scale(sx, sy); vine(p, 0.2 * m, 0.13 * m, 0.105 * m, 2.6, 1.05, WOOL.gold, 0.007 * m); bloom(p, 0.2 * m, 0.13 * m, 0.036 * m, k); p.restore(); }
      leaf(p, c, at, 0.055 * m, 0.13 * m, 0, WOOL.gold); leaf(p, c, at, 0.046 * m, 0.118 * m, 0, WOOL.night); bloom(p, c, at, 0.046 * m, k + 1, 0.3);
      for (const s of [-1, 1]) bloom(p, c + s * 0.33 * m, at, 0.03 * m, k + 2);
    }
  }
  HELD.forEach((draw, k) => {
    const y = (k + 0.5) * step, r = 0.265 * m;
    flower(p, c, y, r * 1.1, 16, 0.07, WOOL.dark); flower(p, c, y, r * 1.06, 16, 0.07, k % 2 ? WOOL.rose : WOOL.gold); disc(p, c, y, r * 0.95, WOOL.dark);
    disc(p, c, y, r * 0.92, WOOL.night);
    gallifreyan(p, c, y, r * 0.84, '#5C6C8E', k * 3 + 2);
    disc(p, c, y, r * 0.58, k % 2 ? '#3A1214' : '#0E1530'); loop(p, c, y, r * 0.58, 0.007 * m, WOOL.gold);
    p.save(); p.translate(c, y); if (k % 2 === 0) p.rotate(Math.PI);
    p.fillStyle = p.strokeStyle = WOOL.ivory; p.lineCap = 'round'; draw(p, r * 0.46); p.restore();
  });
  // The borders: indigo with a running vine, and inside it the words on ivory.
  for (const s of [0, 1]) {
    const x = (v) => (s ? w - v * m : v * m), fill = (a, b, tone) => { p.fillStyle = tone; p.fillRect(Math.min(x(a), x(b)), 0, Math.abs(x(b) - x(a)), h); };
    fill(0, 0.012, WOOL.dark); fill(0.012, 0.124, WOOL.night); fill(0.012, 0.02, WOOL.gold); fill(0.118, 0.124, WOOL.gold); fill(0.124, 0.13, WOOL.dark); fill(0.13, 0.19, '#A8925E'); fill(0.19, 0.196, WOOL.dark); fill(0.2, 0.205, WOOL.gold);
    const bends = Math.round(long / 0.16);
    p.strokeStyle = WOOL.gold; p.lineWidth = 0.007 * m; p.beginPath();
    for (let k = 0; k <= bends * 8; k += 1) p.lineTo(x(0.069 + 0.026 * Math.sin((k / 8) * Math.PI)), (k / (bends * 8)) * h);
    p.stroke();
    for (let k = 0; k < bends; k += 1) { const y = ((k + 0.5) / bends) * h, e = k % 2 ? -1 : 1; bloom(p, x(0.069 - e * 0.008), y, 0.021 * m, (k * 3 + s) % 4); leaf(p, x(0.069 + e * 0.032), y + 0.04 * m, 0.016 * m, 0.007 * m, 0.7 * e, WOOL.green); }
    p.save(); p.translate(x(0.16), 0); p.rotate(s ? Math.PI / 2 : -Math.PI / 2);
    p.font = '700 ' + 0.052 * m + 'px ' + SERIF; p.textAlign = 'center'; p.textBaseline = 'middle';
    SAID.forEach((words, k) => { const at = ((k + 0.5) / SAID.length) * h * (s ? 1 : -1); p.fillStyle = '#2A0E0C'; p.fillText(SAID[(k + s * 5) % 12], at, 0.003 * m); for (const e of [0]) { disc(p, at + (0.5 / SAID.length) * h, 0, 0.012 * m, WOOL.madder); } });
    p.restore();
  }
  faded(p, w, h, m);
};
// Old: bleached a little all over, specks, and here and there a moth's work.
function faded(p, w, h, m) {
  const count = Math.round((w * h) / 90);
  for (let k = 0; k < count; k += 1) { p.fillStyle = k % 3 ? 'rgba(20,8,6,0.16)' : 'rgba(226,186,150,0.12)'; p.fillRect(hash(k * 1.31) * w, hash(k * 2.17) * h, (0.004 + hash(k) * 0.006) * m, 0.004 * m); }
}

///////////////
// The straight stair
///////////////

// One line of it to a riser, for whoever is going up.
const TOLD = ['ONCE UPON A TIME', 'THERE WAS A BOX', 'BIGGER ON THE INSIDE', 'AND IN THE BOX', 'A LIBRARY', 'AND IN THE LIBRARY', 'A STAIR', 'AND ON THE STAIR', 'A CARPET', 'THAT TOLD A STORY', 'TO ANYONE WHO CLIMBED', 'NOBODY HEARD THE END', 'FOR HALFWAY UP', 'THEY FOUND A BOOK', 'AND SAT DOWN', 'MIND THE TOP STEP'];
// `wide` metres by `long`, its foot at the picture's foot. `steps` are where each riser and each tread
// come, { up: [from, to], on: [from, to] } in metres from the foot.
export const drawStair = (wide, long, steps) => (p, w, h) => {
  const m = w / wide, c = w / 2, at = (run) => h - run * m;
  ground(p, w, h, WOOL.madder, 0.14 * m);
  for (let k = 0; k < 420; k += 1) leaf(p, c + (hash(k * 1.3) - 0.5) * 0.76 * m, hash(k * 2.3) * h, 0.014 * m, 0.006 * m, hash(k) * TAU, [WOOL.deep, '#7A3222', '#4A3A24', '#7C4A24'][k % 4]);
  // One vine from the foot to the head of it, crossing from side to side as it climbs.
  const sway = (run) => c + Math.sin(run * 4.1) * 0.2 * m;
  for (const [tone, thick] of [[WOOL.dark, 0.03], [WOOL.green, 0.02], [WOOL.gold, 0.006]]) { p.strokeStyle = tone; p.lineWidth = thick * m; p.lineCap = 'round'; p.beginPath(); for (let q = 0; q <= long; q += 0.03) p.lineTo(sway(q), at(q)); p.stroke(); }
  steps.forEach(({ up, on }, k) => {
    // On the tread, what grows there: a thing out of the library in a round, or a great flower.
    const y = at((on[0] + on[1]) / 2), side = k % 2 ? 1 : -1, x = c + side * 0.13 * m;
    vine(p, c - side * 0.22 * m, y, 0.082 * m, side > 0 ? 0 : Math.PI, side * 1.1, WOOL.gold, 0.006 * m); bloom(p, c - side * 0.22 * m, y, 0.03 * m, k + 1);
    if (k % 3 === 2) { flower(p, x, y, 0.108 * m, 10, 0.2, WOOL.dark); bloom(p, x, y, 0.096 * m, k, k); } else {
      flower(p, x, y, 0.112 * m, 14, 0.08, WOOL.dark); flower(p, x, y, 0.107 * m, 14, 0.08, k % 2 ? WOOL.rose : WOOL.gold); disc(p, x, y, 0.094 * m, WOOL.night);
      p.save(); p.translate(x, y); p.fillStyle = p.strokeStyle = WOOL.ivory; p.lineCap = 'round'; HELD[(k * 7 + 3) % HELD.length](p, 0.075 * m); p.restore();
    }
    // On the riser, its line, on a ribbon of ivory between two of indigo.
    const [foot, head] = [at(up[0]), at(up[1])], mid = (foot + head) / 2, tall = 0.094 * m;
    p.fillStyle = WOOL.night; p.fillRect(0, head, w, foot - head);
    p.fillStyle = '#A8925E'; p.fillRect(0.12 * m, mid - tall / 2, w - 0.24 * m, tall);
    for (const e of [-1, 1]) { p.fillStyle = WOOL.gold; p.fillRect(0, mid + e * (tall / 2 + 0.008 * m) - 0.003 * m, w, 0.006 * m); }
    const words = TOLD[k % TOLD.length];
    let size = 0.078 * m;
    p.font = '700 ' + size + 'px ' + SERIF;
    const run = p.measureText(words).width, room = 0.7 * m;
    if (run > room) { size *= room / run; p.font = '700 ' + size + 'px ' + SERIF; }
    p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = '#2A0E0C'; p.fillText(words, c, mid + 0.004 * m);
  });
  // The aisle's border: indigo, a vine along it with flowers in its bends.
  for (const s of [0, 1]) {
    const x = (v) => (s ? w - v * m : v * m), fill = (a, b, tone) => { p.fillStyle = tone; p.fillRect(Math.min(x(a), x(b)), 0, Math.abs(x(b) - x(a)), h); };
    fill(0, 0.01, WOOL.dark); fill(0.01, 0.112, WOOL.night); fill(0.01, 0.017, WOOL.gold); fill(0.106, 0.112, WOOL.gold); fill(0.112, 0.118, WOOL.dark);
    const bends = Math.round(long / 0.15);
    p.strokeStyle = WOOL.gold; p.lineWidth = 0.006 * m; p.beginPath();
    for (let k = 0; k <= bends * 8; k += 1) p.lineTo(x(0.061 + 0.023 * Math.sin((k / 8) * Math.PI)), (k / (bends * 8)) * h);
    p.stroke();
    for (let k = 0; k < bends; k += 1) { const y = ((k + 0.5) / bends) * h, e = k % 2 ? -1 : 1; bloom(p, x(0.061 - e * 0.007), y, 0.019 * m, (k * 3 + s) % 4); leaf(p, x(0.061 + e * 0.029), y + 0.037 * m, 0.015 * m, 0.006 * m, 0.7 * e, WOOL.green); }
  }
  faded(p, w, h, m);
};

///////////////
// The round room
///////////////

const LAST = 'HERE THE SHELVES STOP AND THE STORIES DO NOT  *  PLEASE PUT EVERY BOOK BACK IN ITS OWN CENTURY  *  SOMEBODY IS STILL READING THIS ONE  *  ';
const PAGES = ['Α', 'ש', 'あ', 'Ω', 'Ж', '&', 'ع', '本', 'ß', 'ᚠ', 'अ', '?'];
// `across` metres to the picture's width.
export const drawRound = (across) => (p, w) => {
  const m = w / across, c = w / 2;
  const at = (a, r) => [c + Math.sin(a) * c * r, c - Math.cos(a) * c * r];
  const band = (r0, r1, tone) => { p.fillStyle = tone; p.beginPath(); p.arc(c, c, c * r1, 0, TAU); p.arc(c, c, c * r0, 0, TAU, true); p.fill(); };
  const line = (r, wide, tone) => loop(p, c, c, c * r, wide * m, tone);
  ground(p, w, w, WOOL.madder, 0.16 * m);
  // The books' field: vines coiled between them, leaves all over.
  for (let k = 0; k < 1100; k += 1) { const [x, y] = at(hash(k * 1.9) * TAU, 0.4 + 0.36 * hash(k * 3.1)); leaf(p, x, y, 0.016 * m, 0.007 * m, hash(k) * TAU, [WOOL.deep, '#7A3222', '#4A3A24', '#7C4A24', WOOL.deep][k % 5]); }
  for (let k = 0; k < 12; k += 1) {
    const a = ((k + 0.5) / 12) * TAU;
    // Two vines sprung from one root behind each candle, and two smaller let down inward from them.
    for (const s of [-1, 1]) {
      p.save(); p.translate(...at(a, 0.52)); p.rotate(a); p.scale(s, 1);
      vine(p, 0.105 * m, -0.3 * m, 0.1 * m, 2.9, 1.1, WOOL.gold, 0.0075 * m); bloom(p, 0.105 * m, -0.3 * m, 0.036 * m, k + 1);
      vine(p, 0.085 * m, 0.14 * m, 0.062 * m, 3.6, -1.0, WOOL.gold, 0.0065 * m); bloom(p, 0.085 * m, 0.14 * m, 0.022 * m, k + 2);
      p.restore();
    }
    { const [x, y] = at(a, 0.715); for (let q = -2; q <= 2; q += 1) leaf(p, x + Math.sin(a + q * 0.5) * 0.03 * m, y - Math.cos(a + q * 0.5) * 0.03 * m, 0.03 * m, 0.01 * m, a + q * 0.5 - Math.PI / 2, q % 2 ? WOOL.green : WOOL.gold); bloom(p, x, y, 0.024 * m, k); }
    // A candle between each two, its light on the wool about it.
    p.save(); p.translate(...at(a, 0.505)); p.rotate(a + Math.PI);
    { const y = -0.045 * m, r = 0.15 * m, g = p.createRadialGradient(0, y, 0, 0, y, r); g.addColorStop(0, 'rgba(226,140,52,0.5)'); g.addColorStop(0.45, 'rgba(200,110,40,0.2)'); g.addColorStop(1, 'rgba(180,90,30,0)'); p.fillStyle = g; p.fillRect(-r, y - r, r * 2, r * 2); }
    p.fillStyle = p.strokeStyle = WOOL.ivory; HELD[1](p, 0.088 * m);
    p.restore();
  }
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU;
    p.save(); p.translate(...at(a, 0.58)); p.rotate(a + Math.PI);
    const r = 0.185 * m, cover = [WOOL.blue, WOOL.green, WOOL.night, '#5A2A48', WOOL.rose, '#4A3A22'][k % 6];
    // Its boards, the edges of its leaves, two pages and the ribbon out of the bottom of it.
    const open = (grow, dy, tone) => { p.fillStyle = tone; for (const s of [-1, 1]) { p.beginPath(); p.moveTo(0, -r * 0.5 + dy); p.quadraticCurveTo(s * r * 0.5, -r * (0.78 * grow) + dy, s * r * grow, -r * 0.52 * grow + dy); p.lineTo(s * r * grow, r * 0.5 * grow + dy); p.quadraticCurveTo(s * r * 0.5, r * 0.24 * grow + dy, 0, r * 0.56 + dy); p.fill(); } };
    open(1.16, r * 0.05, WOOL.dark); open(1.1, r * 0.05, cover); open(1.0, r * 0.03, '#8E7A50'); open(0.95, 0, WOOL.pale);
    p.strokeStyle = '#6E5A38'; p.lineWidth = r * 0.05; p.beginPath(); p.moveTo(0, -r * 0.5); p.lineTo(0, r * 0.56); p.stroke();
    p.fillStyle = '#A02A20'; p.fillRect(r * 0.08, r * 0.5, r * 0.09, r * 0.36);
    const left = k % 2 ? 1 : -1;
    p.fillStyle = '#2E1A12';
    for (let q = 0; q < 6; q += 1) p.fillRect(left * r * 0.48 - r * 0.32, r * (-0.42 + q * 0.13), r * (q === 5 ? 0.36 : 0.62), r * 0.05);
    p.font = '700 ' + r * 0.8 + 'px ' + SERIF; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = [WOOL.madder, '#1E3C64'][k % 2];
    p.fillText(PAGES[k], -left * r * 0.48, -r * 0.08);
    p.restore();
  }
  // The middle, in indigo: seven words round one, each ringed and joined to it.
  band(0, 0.385, WOOL.dark); band(0, 0.378, WOOL.gold); band(0, 0.366, WOOL.night);
  for (let k = 0; k < 28; k += 1) { const [x, y] = at((k / 28) * TAU, 0.345); disc(p, x, y, 0.011 * m, k % 4 ? WOOL.gold : WOOL.ivory); }
  for (const [r, wide] of [[0.322, 0.008], [0.12, 0.008]]) line(r, wide, WOOL.gold);
  for (let k = 0; k < 7; k += 1) { const a = (k / 7) * TAU + 0.2, [x, y] = at(a, 0.222); p.strokeStyle = WOOL.gold; p.lineWidth = 0.008 * m; p.beginPath(); p.moveTo(...at(a, 0.12)); p.lineTo(...at(a, 0.322)); p.stroke(); disc(p, x, y, 0.15 * m, WOOL.night); gallifreyan(p, x, y, (0.125 + 0.016 * (k % 3)) * m, '#C09A58', k * 5 + 1); const [q, s] = at(a + 0.449, 0.28); bloom(p, q, s, 0.026 * m, k); }
  // What the last shelf says, on ivory.
  band(0.768, 0.836, '#A8925E');
  for (const [r, wide, tone] of [[0.768, 0.012, WOOL.dark], [0.775, 0.006, WOOL.madder], [0.836, 0.012, WOOL.dark], [0.829, 0.006, WOOL.madder], [0.758, 0.008, WOOL.gold]]) line(r, wide, tone);
  p.font = '700 ' + 0.076 * m + 'px ' + SERIF; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillStyle = '#2A0E0C';
  const wide = [...LAST].map((ch) => (ch === '*' ? 0.05 * m : p.measureText(ch).width + 0.006 * m)), all = wide.reduce((a, b) => a + b, 0);
  let on = 0;
  [...LAST].forEach((ch, k) => { const a = -((on + wide[k] / 2) / all) * TAU + 0.5; on += wide[k]; p.save(); p.translate(...at(a, 0.802)); p.rotate(a + Math.PI); if (ch === '*') { p.beginPath(); for (let q = 0; q < 16; q += 1) { const t = (q / 16) * TAU, d = (q % 2 ? 0.014 : 0.036) * m; p.lineTo(Math.sin(t) * d, Math.cos(t) * d); } p.fill(); } else p.fillText(ch, 0, 0); p.restore(); });
  // The great border, indigo, flowers and palmettes turn about on a vine, and its guards.
  band(0.842, 0.968, WOOL.night);
  p.strokeStyle = WOOL.gold; p.lineWidth = 0.008 * m; p.beginPath(); for (let k = 0; k <= 480; k += 1) { const a = (k / 480) * TAU; p.lineTo(...at(a, 0.905 + 0.026 * Math.sin(a * 24))); } p.stroke();
  for (let k = 0; k < 48; k += 1) {
    const a = ((k + 0.5) / 48) * TAU, [x, y] = at(a, 0.905 - (k % 2 ? -1 : 1) * 0.006);
    if (k % 2) bloom(p, x, y, 0.068 * m, k >> 1, a);
    else { for (const [grow, tone] of [[1.16, WOOL.dark], [1, [WOOL.ivory, WOOL.gold, WOOL.rose][(k >> 1) % 3]]]) for (let q = -3; q <= 3; q += 1) leaf(p, x + Math.sin(a + q * 0.36) * 0.034 * m, y - Math.cos(a + q * 0.36) * 0.034 * m, 0.036 * m * grow, 0.012 * m * grow, a + q * 0.42 - Math.PI / 2, tone); disc(p, x, y, 0.016 * m, WOOL.green); }
    for (const s of [-1, 1]) { const [q, r] = at(a + s * 0.036, 0.905 + s * 0.034); leaf(p, q, r, 0.022 * m, 0.008 * m, a + s * 0.6, k % 3 ? WOOL.green : WOOL.rose); }
  }
  for (const [r, wide2, tone] of [[0.848, 0.008, WOOL.gold], [0.964, 0.008, WOOL.gold]]) line(r, wide2, tone);
  band(0.968, 1.02, WOOL.deep);
  for (let k = 0; k < 220; k += 1) { const a = (k / 220) * TAU; p.save(); p.translate(...at(a, 0.982)); p.rotate(a); p.fillStyle = k % 2 ? WOOL.gold : WOOL.night; p.fillRect(-0.02 * m, -0.016 * m, 0.04 * m, 0.032 * m); p.restore(); }
  faded(p, w, w, m);
};
