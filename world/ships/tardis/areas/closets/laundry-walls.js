// What is on the laundry's walls and hangs in its hall, made in the round: a case of cotton reels and buttons, the
// board that works the great drum, the row of tools over the coppers, the socks that are looking for their other one,
// irons on their shelf, the drying weather by the stair, enamel notices, an airer let down on its ropes.
import { THREE, scatter } from './kit.js';
import { TAU, V, surface, sweep, lathe, facing, cut, block, outline, soften, standing } from './laundry-shapes.js';
import { sock, thrown, cloth } from './laundry-cloth.js';
import { showcase, block as eased, moulded, turned, ball, hoop, rod, swept, plateOn, ticketOn, chance, gallifreyan } from './showcase.js';

const SERIF = 'Georgia, serif';
const write = (pen, words, x, y, size, ink, how = '600') => { pen.fillStyle = ink; pen.font = how + ' ' + size + 'px ' + SERIF; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(words, x, y); };
// A case's moulded frame, w by h about its middle, "deep" out from the wall.
function framed(s, of, w, h, y, deep, wide = 0.06) {
  const line = [[deep * 0.5, -wide], [deep, -wide * 0.9], [deep + 0.012, -wide * 0.6], [deep, -wide * 0.4], [deep + 0.006, -wide * 0.12], [deep - 0.014, 0.004], [0, 0.005]];
  for (const [long, x, up, a] of [[w + 2 * wide, 0, y, 0], [h + 2 * wide, w / 2, y + h / 2, Math.PI / 2], [w + 2 * wide, 0, y + h, Math.PI], [h + 2 * wide, -w / 2, y + h / 2, -Math.PI / 2]]) s.put(of, moulded(line, long), [x, up, 0], [0, 0, a]);
}

///////////////
// The haberdashery
///////////////

const THREADS = ['#A8241A', '#D8862A', '#E8C24A', '#6E8A34', '#1E6A4C', '#2A8A8E', '#24509E', '#3A2E7A', '#7A2A6A', '#C8527A', '#E8D8B8', '#8A5A34', '#2A2624', '#B8B4AC', '#D86A4A', '#5AA8C8'];
const BUTTONED = ['Coat,|brown', 'Coat,|long', 'Shirt', 'Not|ours', 'Brass,|navy', 'Pearl', 'Toggles', 'Hooks', 'Eyes', 'Odd'];
export function haberdashery(parent, at, turn) {
  const [w, h, d] = [1.46, 1.2, 0.17];
  const s = showcase(parent, { name: 'laundry-threads', at, turn, low: [-w / 2, 0, 0.012], high: [w / 2, h, d], boards: [0.26, 0.5, 0.72, 0.94, h], sky: '#4E463C', power: 1.0, fill: 0.55, key: [0.3, 1.9, 1.9] });
  s.sheet(1024, 640, (pen) => {
    plateOn(pen, 0, 0, 1024, 116, 'THREAD, AND WHAT IT HELD ON', 'TAKE ONE. SEW IT BACK.');
    BUTTONED.forEach((words, k) => ticketOn(pen, k * 102, 122, 98, 58, k, words));
    THREADS.forEach((ink, k) => {                                             // each reel's winding, turn on turn
      const x = k * 64;
      pen.fillStyle = ink; pen.fillRect(x, 190, 64, 200);
      for (let i = 0; i < 100; i += 1) { pen.fillStyle = i % 2 ? 'rgba(0,0,0,' + (0.16 + 0.2 * chance(i + k)).toFixed(2) + ')' : 'rgba(255,255,255,' + (0.05 + 0.16 * chance(i * 3 + k)).toFixed(2) + ')'; pen.fillRect(x, 190 + i * 2, 64, 1.3); }
    });
    for (let k = 0; k < 4; k += 1) { const [x, y, r] = [70 + k * 140, 470, 60]; pen.fillStyle = '#E4D8B8'; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); pen.strokeStyle = '#5A2A14'; pen.lineWidth = 4; pen.beginPath(); pen.arc(x, y, r * 0.86, 0, TAU); pen.stroke(); write(pen, ['Best', 'Sylko', 'No. 40', 'Star'][k], x, y + 24, 22, '#5A2A14', 'italic 600'); }
  });
  s.put({ color: '#2A1A10', rough: 0.7, kind: 1 }, new THREE.PlaneGeometry(w, h), [0, h / 2, 0.012]);
  for (const x of [-1, 1]) s.put('mahogany', eased(0.03, h, d, 0.005), [x * (w / 2 + 0.015), h / 2, d / 2]);
  framed(s, 'mahogany', w, h, 0, d, 0.055);
  s.put('mahogany', eased(w + 0.2, 0.05, d + 0.07, 0.012), [0, h + 0.08, d / 2 + 0.01]);
  s.put('mahogany', moulded([[d, 0], [d + 0.05, 0.004], [d + 0.06, 0.03], [d + 0.02, 0.05], [0.02, 0.06]], w + 0.14), [0, h + 0.105, 0]);
  s.put('brass', eased(0.84, 0.09, 0.008, 0.003), [0, h + 0.168, 0.14], [-0.12, 0, 0]);
  s.print([0, 0, 1, 116 / 640], new THREE.PlaneGeometry(0.81, 0.078), [0, h + 0.168, 0.1445], [-0.12, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  // Two rows of small drawers at its foot, one not quite shut.
  for (let r = 0; r < 2; r += 1) for (let k = 0; k < 5; k += 1) {
    const [x, y, n] = [(k - 2) * 0.288, 0.066 + r * 0.124, r * 5 + k], open = n === 6 ? 0.05 : 0.003 * chance(n);
    s.in([x, y, d - 0.012 + open], [0, 0, 0], () => {
      s.put('walnut', eased(0.276, 0.113, 0.024, 0.006), [0, 0, 0]);
      s.put('mahogany', eased(0.25, 0.088, 0.008, 0.003), [0, 0, 0.013]);
      s.put('brass', new THREE.SphereGeometry(0.02, 14, 6, 0, TAU, 0, Math.PI / 2).scale(1.35, 0.8, 0.9), [0, -0.03, 0.017]);
      s.put('brass', eased(0.09, 0.05, 0.003, 0.001), [0, 0.012, 0.0175]);
      s.print([(n * 102) / 1024, 122 / 640, (n * 102 + 98) / 1024, 180 / 640], new THREE.PlaneGeometry(0.078, 0.038), [0, 0.012, 0.0195]);
    });
  }
  // The reels, on pegs, three rows of them, some run low, some with their ends trailing.
  const reel = (x, y, z, ink, full, tall, k, lie = false) => s.in([x, y, z], lie ? [Math.PI / 2, 0, k] : [0, k, 0], () => {
    const r = 0.012 + 0.018 * full, rim = 0.0325;
    for (const e of [0, 1]) s.put({ color: ['#C89A5C', '#B8834A', '#D8B078'][k % 3 | 0], rough: 0.5, kind: 1 }, turned(e ? [[0.012, tall - 0.012], [rim, tall - 0.004], [rim, tall], [0.006, tall + 0.001]] : [[0.006, 0], [rim, 0], [rim, 0.004], [0.012, 0.012]], 16));
    const body = turned([[r * 0.93, 0.01], [r, 0.018], [r * 1.02, tall / 2], [r, tall - 0.018], [r * 0.93, tall - 0.01]], 16);
    s.print([(ink * 64 + 2) / 1024, 192 / 640, (ink * 64 + 62) / 1024, 388 / 640], body, [0, 0, 0], [0, 0, 0], 1, { rough: 0.55 });
    s.print([(10 + (ink % 4) * 140) / 1024, 410 / 640, (130 + (ink % 4) * 140) / 1024, 530 / 640], new THREE.CircleGeometry(rim * 0.8, 14).rotateX(-Math.PI / 2), [0, tall + 0.0016, 0]);
  });
  for (const [r, y] of [0.27, 0.51, 0.73].entries()) {
    s.put('walnut', eased(w, 0.018, d - 0.02, 0.004), [0, y - 0.009, d / 2 - 0.004]);
    s.put('brass', eased(w, 0.005, 0.006, 0.002), [0, y - 0.008, d - 0.012]);
    s.foot(0, y, 0.09, 0.0);
    for (let k = 0; k < 15; k += 1) {
      const n = r * 15 + k, x = (k - 7) * 0.094 + 0.012 * (chance(n * 3) - 0.5);
      if (chance(n * 5.7) < 0.1) continue;                                    // gone, to be put back
      const ink = Math.floor((k + r * 5 + 2 * chance(n)) % 16), tall = 0.078 + 0.03 * chance(n * 2.1);
      reel(x, y, 0.105 + 0.012 * chance(n * 9), ink, 0.25 + 0.75 * chance(n * 7.3), tall, chance(n) * 6);
      if (n % 3 === 0) reel(x, y, 0.045, (ink + 5) % 16, 1, 0.088, chance(n * 4) * 6);
      s.foot(x, y, 0.105, 0.045);
      if (n % 4 === 1) s.put({ color: THREADS[ink], rough: 0.8 }, swept([[x + 0.02, y + 0.05, 0.13], [x + 0.03, y + 0.02, d - 0.012], [x + 0.022, y - 0.03, d - 0.003], [x + 0.04, y - 0.1 - 0.05 * chance(n), d]], 0.0011, 9, 4));
    }
    s.put('brass', turned([[0.006, 0], [0.006, w - 0.02]], 8), [-w / 2 + 0.01, y + 0.205, 0.05], [0, 0, -Math.PI / 2]);
  }
  // Over them jars of what came off: buttons by the handful.
  s.put('walnut', eased(w, 0.018, d - 0.02, 0.004), [0, 0.941, d / 2 - 0.004]);
  [-0.58, -0.35, -0.1, 0.13, 0.4, 0.62].forEach((x, k) => {
    const [r, tall, y] = [0.055 + 0.014 * chance(k * 3), 0.13 + 0.05 * chance(k * 5), 0.95], ink = ['#E8E0CC', '#C8923A', '#3A5A9A', '#A8322A', '#2E6A4E', '#6A4028'][k];
    s.glass(turned([[r * 0.9, 0], [r, 0.006], [r, tall * 0.8], [r * 0.82, tall * 0.92], [r * 0.82, tall]], 24), [x, y, 0.085], [0, 0, 0], 1, '#D8E8E8', 0.4);
    s.put(k % 2 ? 'cork' : 'brass', turned([[r * 0.8, tall - 0.008], [r * 0.88, tall], [r * 0.88, tall + 0.018], [r * 0.5, tall + 0.026], [0, tall + 0.026]], 20), [x, y, 0.085]);
    s.put({ color: ink, rough: 0.6 }, turned([[0, 0.004], [r * 0.86, 0.006], [r * 0.86, tall * 0.42], [0, tall * 0.5]], 14), [x, y, 0.085]);
    for (let i = 0; i < 32; i += 1) {                                         // most against the glass, the last few lying on top
      const top = i > 24, a = top ? chance(i * 3 + k) * TAU : 0.1 + 2.94 * chance(i * 3.7 + k), up = top ? tall * 0.46 + 0.012 * chance(i) : 0.012 + tall * 0.42 * chance(i * 5.3 + k), q = r * (top ? 0.7 * Math.sqrt(chance(i * 7)) : 0.87), wide = 0.8 + 0.6 * chance(i * 9);
      s.put({ color: ['#EFE8D4', ink, '#26201C', ink, '#C08A48', '#D8C8A0'][i % 6], rough: 0.22 }, turned([[0, 0.0008], [0.005, 0.001], [0.0072, 0.003], [0.0108, 0.0004]], 9), [x + Math.cos(a) * q, y + up, 0.085 + Math.sin(a) * q], top ? [0.5 * chance(i), a, 0.4 * chance(i * 2)] : [Math.PI / 2 + 0.5 * (chance(i * 11) - 0.5), Math.PI / 2 - a, 0, 'YXZ'], [wide, 1, wide]);
    }
    s.foot(x, 0.95, 0.085, 0.07);
    if (k === 2 || k === 4) s.lamp([x, 1.06, 0.12], ink, 0.3, 0.2);
  });
  for (const y of [0.488, 0.708, 0.928, 1.19]) for (const x of [-0.36, 0.36]) { s.put({ color: '#FFC884', glow: 1.7 }, rod(0.0045, 0.5, 8), [x, y - 0.004, 0.026], [0, 0, Math.PI / 2]); s.lamp([x, y - 0.03, 0.07], '#FFC082', 1.7, 0.62); }
  // Shears on a hook at its side, a tape round their neck.
  s.in([w / 2 + 0.03, 0.62, 0.09], [0, Math.PI / 2, 0], () => {
    for (const e of [-1, 1]) { s.put('steel', new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [e * 0.016, -0.02], [e * 0.006, -0.15], [0, -0.155]].map(([a, b]) => new THREE.Vector2(a, b))), { depth: 0.003, bevelEnabled: false }), [0, 0, e * 0.002], [0, 0, e * 0.06]); s.put('iron', hoop(0.021, 0.005, 20, 6), [e * 0.02, 0.05, 0.003], [0, 0, 0], [0.8, 1.35, 1]); }
    s.put('brass', ball(0.006, 8), [0, -0.012, 0.007]);
  });
  s.done();
}

///////////////
// The great drum's board
///////////////

export function drumBoard(parent, at, turn, time) {
  const [w, h] = [1.32, 1.5];
  const s = showcase(parent, { name: 'laundry-board', at, turn, low: [-w / 2, 0, 0], high: [w / 2, h, 0.012], sky: '#564C40', power: 1.05, fill: 0.7, key: [0.3, 2.2, 1.8], time });
  const FACES = [['WATER', 'cold', 'boiling'], ['SPIN', 'slow', 'cyclotron'], ['SUDS', 'none', 'some rooms']];
  const WASH = ['Silks', 'Wool', 'Whites', 'Capes', 'Curtains', 'Space suits', 'Unknown', 'Other'];
  s.sheet(1024, 900, (pen) => {
    plateOn(pen, 0, 0, 1024, 116, 'GREAT DRUM', 'IF IT KNOCKS, LET IT OUT');
    FACES.forEach(([name, a, b], k) => {
      const [x, y, r] = [170 + k * 340, 300, 160];
      const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, '#F2E8CC'); g.addColorStop(0.8, '#DCCBA0'); g.addColorStop(1, '#9A8258'); pen.fillStyle = g; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
      for (let i = 0; i <= 40; i += 1) { const q = Math.PI * (0.8 + (i / 40) * 1.4), l = i % 5 ? 0.86 : 0.78; pen.strokeStyle = i > 33 ? '#A8241A' : '#2A1A10'; pen.lineWidth = i % 5 ? 2.5 : 6; pen.beginPath(); pen.moveTo(x + Math.cos(q) * r * l, y + Math.sin(q) * r * l); pen.lineTo(x + Math.cos(q) * r * 0.93, y + Math.sin(q) * r * 0.93); pen.stroke(); }
      write(pen, name, x, y + r * 0.38, 34, '#2A1A10', '700'); write(pen, a, x - r * 0.46, y + r * 0.66, 21, '#2A1A10', 'italic 600'); write(pen, b, x + r * 0.42, y + r * 0.66, 21, '#A8241A', 'italic 600');
    });
    const [x, y, r] = [200, 690, 196];                                        // what it can be asked for
    pen.fillStyle = '#E8DCBC'; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
    WASH.forEach((name, k) => { const q = (k / 8) * TAU; pen.save(); pen.translate(x, y); pen.rotate(q); pen.strokeStyle = '#8A6A3A'; pen.lineWidth = 3; pen.beginPath(); pen.moveTo(0, -r * 0.42); pen.rotate(TAU / 16); pen.moveTo(0, -r * 0.42); pen.lineTo(0, -r * 0.97); pen.stroke(); pen.rotate(-TAU / 16); write(pen, name, 0, -r * 0.8, name.length > 8 ? 23 : 28, k > 5 ? '#A8241A' : '#2A1A10', '600'); pen.restore(); });
    ['Fill', 'Turn', 'Rinse', 'Rinse|again', 'Do not'].forEach((words, k) => ticketOn(pen, 420 + k * 120, 480, 114, 62, k, words));
    ticketOn(pen, 420, 550, 300, 150, 3, 'Scarf goes in|over three washes');
  });
  s.put('green', eased(w, h, 0.03, 0.008), [0, h / 2, 0.015]);
  framed(s, { color: '#24483A', rough: 0.3, metal: 0.3, kind: 2 }, w, h, 0, 0.036, 0.05);
  for (const x of [-1, 1]) for (const y of [0, 1]) s.put('brass', turned([[0.03, 0], [0.03, 0.007], [0.017, 0.013], [0.017, 0.022], [0, 0.024]], 6), [x * (w / 2 + 0.022), y * h + (y ? 0.022 : -0.022), 0.038], [Math.PI / 2, 0, 0]);
  s.put('brass', eased(0.62, 0.074, 0.008, 0.003), [0, h - 0.075, 0.034]);
  s.print([0, 0, 1, 116 / 900], new THREE.PlaneGeometry(0.6, 0.064), [0, h - 0.075, 0.0385], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  const needles = [];
  FACES.forEach((_, k) => {
    const [x, y, r] = [(k - 1) * 0.41, h - 0.33, 0.15];
    s.put('brass', turned([[r + 0.028, 0], [r + 0.03, 0.03], [r + 0.02, 0.045], [r + 0.004, 0.05], [r - 0.004, 0.036]], 44), [x, y, 0.03], [Math.PI / 2, 0, 0]);
    s.print([(10 + k * 340) / 1024, 140 / 900, (330 + k * 340) / 1024, 460 / 900], new THREE.CircleGeometry(r, 40), [x, y, 0.052], [0, 0, 0], 1, { rough: 0.4, glow: 0.12 });
    const a = [0.5, -0.8, 1.35][k];
    s.put('iron', eased(0.008, r * 0.95, 0.004, 0.001), [x + Math.sin(a) * r * 0.3, y + Math.cos(a) * r * 0.3, 0.062], [0, 0, -a]);
    s.put('brass', turned([[0.014, 0], [0.012, 0.01], [0, 0.014]], 14), [x, y, 0.058], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 6; i += 1) { const q = (i / 6) * TAU + 0.5; s.put('steel', ball(0.006, 6), [x + Math.cos(q) * (r + 0.02), y + Math.sin(q) * (r + 0.02), 0.077]); }
  });
  // The wheel it is asked with, a pointer and a grip.
  const [wx, wy] = [-0.4, 0.62];
  s.put('brass', turned([[0.2, 0], [0.205, 0.016], [0.19, 0.022]], 48), [wx, wy, 0.03], [Math.PI / 2, 0, 0]);
  s.print([4 / 1024, 494 / 900, 396 / 1024, 886 / 900], new THREE.CircleGeometry(0.19, 44), [wx, wy, 0.045]);
  s.put('ebony', turned([[0.078, 0], [0.082, 0.02], [0.07, 0.045], [0.04, 0.055], [0, 0.056]], 32), [wx, wy, 0.046], [Math.PI / 2, 0, 0]);
  s.put('brass', eased(0.022, 0.13, 0.024, 0.005), [wx + 0.018, wy + 0.018, 0.112], [0, 0, -0.78]);
  // Tubes of what is in it, lit from behind, the suds rising in each.
  [['#6FD8F0', 0.62], ['#F0A8C8', 0.36], ['#B8F0A0', 0.8]].forEach(([ink, full], k) => {
    const [x, y, tall] = [0.02 + k * 0.115, 0.4, 0.5];
    s.put('brass', turned([[0.034, -0.03], [0.036, -0.005], [0.028, 0.012]], 18), [x, y, 0.075]); s.put('brass', turned([[0.028, -0.012], [0.036, 0.005], [0.034, 0.03], [0.012, 0.045]], 18), [x, y + tall, 0.075]);
    for (const e of [0, tall]) s.put('brass', swept([[x, y + e, 0.03], [x, y + e, 0.075]], 0.011, 2, 8));
    s.glass(turned([[0.026, 0], [0.026, tall]], 22), [x, y, 0.075], [0, 0, 0], 1, ink, 1);
    s.put({ color: ink, glow: 0.5, rough: 0.1 }, turned([[0, 0], [0.0215, 0], [0.0215, tall * full], [0, tall * full]], 16), [x, y, 0.075]);
    for (let i = 0; i < 22; i += 1) s.put({ color: '#F4FAF8', glow: 0.25, rough: 0.1 }, ball(0.0045 + 0.006 * chance(i * 3 + k), 7), [x + (chance(i * 5 + k) - 0.5) * 0.036, y + tall * full + 0.004 + 0.075 * chance(i * 7 + k) ** 2, 0.075 + (chance(i * 9) - 0.5) * 0.034]);
    s.lamp([x, y + tall * full * 0.5, 0.11], ink, 0.8, 0.4);
  });
  // Levers in a brass quadrant, their knobs worn, each with its ticket.
  s.put('brass', eased(0.68, 0.13, 0.012, 0.004), [0.18, 0.2, 0.036]);
  for (let k = 0; k < 5; k += 1) {
    const x = -0.1 + k * 0.14, a = [0.5, 0.1, 0.62, 0.3, 0.02][k];
    s.put('iron', eased(0.02, 0.1, 0.008, 0.002), [x, 0.2, 0.041]);
    s.put('steel', swept([[x, 0.2, 0.035], [x, 0.2 + Math.sin(a) * 0.07, 0.1], [x, 0.2 + Math.sin(a) * 0.13, 0.15]], 0.007, 6, 8));
    s.put({ color: ['#1C1410', '#1C1410', '#C8B890', '#1C1410', '#A8201A'][k], rough: 0.18 }, turned([[0, -0.022], [0.014, -0.02], [0.021, 0], [0.016, 0.016], [0, 0.022]], 18), [x, 0.2 + Math.sin(a) * 0.15, 0.163], [Math.PI / 2 - a * 0.7, 0, 0]);
    s.print([(420 + k * 120) / 1024, 480 / 900, (534 + k * 120) / 1024, 542 / 900], new THREE.PlaneGeometry(0.105, 0.052), [x, 0.09, 0.0325]);
  }
  s.print([420 / 1024, 550 / 900, 720 / 1024, 700 / 900], new THREE.PlaneGeometry(0.22, 0.11), [-0.42, 0.28, 0.034], [0, 0, 0.06]);
  s.put('brass', turned([[0.009, 0], [0.007, 0.006], [0, 0.008]], 10), [-0.42, 0.322, 0.035], [Math.PI / 2, 0, 0]);
  for (const [k, ink] of ['#58F0A0', '#FFB040', '#FF4C2C'].entries()) { s.put('brass', turned([[0.022, 0], [0.022, 0.012], [0.015, 0.016]], 18), [0.5, 0.46 + k * 0.1, 0.03], [Math.PI / 2, 0, 0]); s.put({ color: ink, glow: k === 1 ? 1.7 : 0.18, rough: 0.1 }, ball(0.015, 14), [0.5, 0.46 + k * 0.1, 0.045]); }
  s.lamp([0.5, 0.56, 0.1], '#FFB040', 0.7, 0.3);
  s.done();
}

///////////////
// Drying weather
///////////////

export function weather(parent, at, turn) {
  const [w, h] = [1.56, 0.98];
  const s = showcase(parent, { name: 'laundry-weather', at, turn, low: [-w / 2, 0, 0], high: [w / 2, h, 0.01], power: 1.0, fill: 0.5, key: [0.7, 1.9, 1.5] });
  const DIALS = [['WIND', ['none', 'light', 'brisk', 'hold on', 'gone']], ['SUNS', ['0', '1', '2', '3', 'too many']], ['RAIN', ['dry', 'damp', 'wet', 'acid', 'frogs']]];
  s.sheet(1280, 800, (pen) => {
    plateOn(pen, 0, 0, 1280, 124, 'DRYING WEATHER, OUT THERE');
    DIALS.forEach(([name, marks], k) => {
      const [x, y, r] = [210 + k * 430, 345, 205];
      const g = pen.createRadialGradient(x, y - 40, 10, x, y, r); const [a, b] = [['#EAF2F2', '#8AB8C0'], ['#FFF0C0', '#E8A040'], ['#E4E8F0', '#6A7CA8']][k]; g.addColorStop(0, a); g.addColorStop(1, b); pen.fillStyle = g; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
      if (k === 1) for (let i = 0; i < 24; i += 1) { const q = (i / 24) * TAU; pen.fillStyle = 'rgba(200,90,20,0.25)'; pen.beginPath(); pen.moveTo(x, y); pen.arc(x, y, r * 0.55, q, q + TAU / 48); pen.fill(); }
      if (k !== 1) for (let i = 0; i < 7; i += 1) { pen.strokeStyle = 'rgba(40,70,100,0.3)'; pen.lineWidth = 5; pen.beginPath(); if (k) { pen.moveTo(x - 80 + i * 26, y + 30); pen.lineTo(x - 92 + i * 26, y + 90); } else { pen.moveTo(x - 90, y + 20 + i * 12); pen.bezierCurveTo(x - 30, y + i * 12, x + 20, y + 44 + i * 12, x + 90, y + 16 + i * 12); } pen.stroke(); }
      for (let i = 0; i <= 20; i += 1) { const q = Math.PI * (1 + i / 20); pen.strokeStyle = '#2A1A10'; pen.lineWidth = i % 5 ? 3 : 7; pen.beginPath(); pen.moveTo(x + Math.cos(q) * r * (i % 5 ? 0.88 : 0.82), y + Math.sin(q) * r * (i % 5 ? 0.88 : 0.82)); pen.lineTo(x + Math.cos(q) * r * 0.95, y + Math.sin(q) * r * 0.95); pen.stroke(); }
      marks.forEach((m, i) => { const q = Math.PI * (1 + i / 4); write(pen, m, x + Math.cos(q) * r * 0.66, y + Math.sin(q) * r * 0.66 + (i === 0 || i === 4 ? 6 : 0), 26, i === 4 ? '#A8241A' : '#2A1A10', 'italic 600'); });
      write(pen, name, x, y + r * 0.62, 44, '#2A1A10', '700');
    });
    ['Peg out', 'Bring it in', 'Bring it in|NOW'].forEach((words, k) => ticketOn(pen, k * 300, 580, 290, 110, k, words));
  });
  s.put('mahogany', eased(w, h, 0.028, 0.006), [0, h / 2, 0.014]);
  framed(s, 'mahogany', w, h, 0, 0.05, 0.065);
  s.put('mahogany', moulded([[0.05, 0], [0.09, 0.006], [0.1, 0.03], [0.06, 0.05], [0.02, 0.06]], w + 0.18), [0, h + 0.06, 0]);
  s.put('brass', eased(0.78, 0.082, 0.008, 0.003), [0, h - 0.08, 0.034]);
  s.print([0, 0, 1, 124 / 800], new THREE.PlaneGeometry(0.75, 0.072), [0, h - 0.08, 0.0385], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  DIALS.forEach((_, k) => {
    const [x, y, r] = [(k - 1) * 0.49, 0.54, 0.2];
    s.put('brass', turned([[r + 0.034, 0], [r + 0.036, 0.018], [r + 0.024, 0.036], [r + 0.008, 0.042], [r, 0.03]], 52), [x, y, 0.027], [Math.PI / 2, 0, 0]);
    s.put('gold', hoop(r + 0.018, 0.005, 52, 6), [x, y, 0.065]);
    s.print([(5 + k * 430) / 1280, 140 / 800, (415 + k * 430) / 1280, 550 / 800], new THREE.CircleGeometry(r, 48), [x, y, 0.05], [0, 0, 0], 1, { rough: 0.35, glow: 0.12 });
    const a = [-0.55, 0.02, -1.25][k];
    s.put('iron', eased(0.01, r * 0.92, 0.004, 0.001), [x + Math.sin(a) * r * 0.32, y + Math.cos(a) * r * 0.32, 0.064], [0, 0, -a]);
    s.put('iron', hoop(0.018, 0.004, 16, 5), [x - Math.sin(a) * r * 0.2, y - Math.cos(a) * r * 0.2, 0.064]);
    s.put('brass', turned([[0.02, 0], [0.016, 0.012], [0, 0.017]], 18), [x, y, 0.058], [Math.PI / 2, 0, 0]);
  });
  // A flag for each kind of day on its own hook, and the one for today let down.
  for (let k = 0; k < 3; k += 1) {
    const x = (k - 1) * 0.49, down = k === 0;
    s.put('brass', turned([[0.016, 0], [0.012, 0.006], [0.005, 0.008], [0.005, 0.03]], 12), [x, 0.215, 0.028], [Math.PI / 2, 0, 0]);
    s.print([(k * 300) / 1280, 580 / 800, (k * 300 + 290) / 1280, 690 / 800], eased(0.3, 0.114, 0.012, 0.003), [x, down ? 0.13 : 0.12, 0.052], [down ? -0.05 : 0.0, 0, down ? 0.03 : -0.02]);
    s.put('brass', eased(0.31, 0.01, 0.016, 0.003), [x, (down ? 0.13 : 0.12) + 0.058, 0.052], [0, 0, down ? 0.03 : -0.02]);
  }
  // Cups of brass over it that the wind would turn, and a small sun.
  s.put('brass', turned([[0.03, 0], [0.012, 0.02], [0.008, 0.2]], 14), [-0.49, h + 0.11, 0.05]);
  for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU + 0.5, [cx, cz] = [Math.cos(a) * 0.1, Math.sin(a) * 0.1]; s.put('brass', swept([[-0.49, h + 0.31, 0.05], [-0.49 + cx, h + 0.31, 0.05 + cz * 0.4]], 0.004, 2, 6)); s.put('copper', new THREE.SphereGeometry(0.026, 14, 7, 0, Math.PI), [-0.49 + cx, h + 0.31, 0.05 + cz * 0.4], [0, a, 0]); }
  s.put('gold', turned([[0.06, 0], [0.055, 0.014], [0.02, 0.026], [0, 0.028]], 28), [0.0, h + 0.2, 0.04], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU, r = k % 2 ? 0.1 : 0.12; s.put('gold', new THREE.ConeGeometry(0.009, r - 0.055, 4), [Math.cos(a) * (0.055 + r) / 2, h + 0.2 + Math.sin(a) * (0.055 + r) / 2, 0.045], [0, 0, a - Math.PI / 2]); }
  s.put('silver', new THREE.SphereGeometry(0.05, 18, 10), [0.46, h + 0.13, 0.06], [0, 0, 0], [1.5, 0.75, 0.6]); s.put('silver', ball(0.045, 18), [0.52, h + 0.165, 0.05], [0, 0, 0], [1, 1, 0.6]);
  for (let k = 0; k < 4; k += 1) s.put({ color: '#7CC8F0', rough: 0.1 }, turned([[0, 0], [0.007, 0.006], [0.004, 0.016], [0, 0.026]], 10), [0.4 + k * 0.045, h + 0.066 + 0.012 * (k % 2), 0.065]);
  s.group.scale.setScalar(0.88);                                              // it stands between two of the coral's ribs
  s.done();
}

///////////////
// Notices, and what was lost
///////////////

// Enamel on iron, pressed with a raised edge, chipped where it was screwed up.
export function notices(parent, list) {
  list.forEach(({ at, turn, words, ink, ground, w, h }, k) => {
    const s = showcase(parent, { name: 'laundry-notice', at, turn, power: 1.0, key: [0.4, 1.4, 1.4], lamps: 1 });
    s.sheet(640, Math.round((640 * h) / w), (pen, a, b) => {
      pen.fillStyle = ground; pen.fillRect(0, 0, a, b);
      for (let i = 0; i < 40; i += 1) { const [x, y, r] = [chance(i + k * 9) * a, chance(i * 3 + k) * b, 20 + 110 * chance(i * 7)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(110,60,20,0.1)'); g.addColorStop(1, 'rgba(110,60,20,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
      pen.strokeStyle = ink; pen.lineWidth = 9; pen.strokeRect(24, 24, a - 48, b - 48);
      const lines = words.split('|');
      lines.forEach((line, i) => { let size = (b - 90) / lines.length * (i ? 0.62 : 0.78); do { pen.font = (i ? 'italic 600 ' : '700 ') + size + 'px ' + (i ? SERIF : '"Gill Sans", "Trebuchet MS", sans-serif'); size *= 0.95; } while ((pen.measureText(line)?.width ?? 0) > a - 100 && size > 8); pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(line, a / 2, 45 + ((i + 0.5) * (b - 90)) / lines.length); });
      for (const [x, y] of [[40, 40], [a - 40, 40], [40, b - 40], [a - 40, b - 40]]) for (let i = 0; i < 12; i += 1) { const q = chance(i + x + y + k) * TAU, r = 18 * chance(i * 5 + x); pen.fillStyle = i % 3 ? '#1E1410' : '#7A3A18'; pen.beginPath(); pen.arc(x + Math.cos(q) * r, y + Math.sin(q) * r, 3 + 8 * chance(i * 3 + y), 0, TAU); pen.fill(); }
      for (let i = 0; i < 9; i += 1) { const [x, y] = [chance(i * 11 + k) * a, i % 2 ? 6 : b - 6]; pen.fillStyle = '#2A1810'; pen.beginPath(); pen.ellipse(x, y, 8 + 22 * chance(i), 8, 0, 0, TAU); pen.fill(); }
    });
    const face = new THREE.PlaneGeometry(w, h, 12, 6), p = face.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const e = Math.min(w / 2 - Math.abs(p.getX(i)), h / 2 - Math.abs(p.getY(i))); p.setZ(i, 0.012 + (e < 0.001 ? -0.008 : 0) + 0.006 * Math.cos((p.getX(i) / w) * 3)); }
    face.computeVertexNormals();
    s.print([0, 0, 1, 1], face, [0, 0, 0.004], [0, 0, (chance(k * 3) - 0.5) * 0.02], 1, { rough: 0.16 });
    for (const x of [-1, 1]) for (const y of [-1, 1]) s.put('brass', turned([[0.011, 0], [0.009, 0.005], [0, 0.007]], 12), [x * (w / 2 - 0.036), y * (h / 2 - 0.036), 0.016], [Math.PI / 2, 0, 0]);
    s.done();
  });
}

const PAIRLESS = ['Left', 'Left', 'Also left', 'Found in|the pool', 'His. Or his', 'Not wool', 'Tuesday’s', 'Has been|to Paris', 'Bites', 'Smells of|tin dogs', 'Right!', 'Too small', 'Seven toes', 'Left'];
export function sockBoard(parent, at, turn, hangs) {
  const [w, h] = [1.98, 0.86];
  const s = showcase(parent, { name: 'laundry-socks', at, turn, low: [-w / 2, 0, 0], high: [w / 2, h, 0.01], power: 0.95, key: [0.3, 1.8, 1.6] });
  s.sheet(1024, 380, (pen) => { plateOn(pen, 0, 0, 1024, 130, 'HAVE YOU SEEN ITS OTHER ONE?'); PAIRLESS.forEach((words, k) => ticketOn(pen, (k % 7) * 146, 136 + Math.floor(k / 7) * 86, 142, 82, k, words)); });
  s.put({ color: '#6E4E30', rough: 0.95 }, eased(w, h, 0.016, 0.003), [0, h / 2, 0.008]);
  for (let k = 0; k < 5; k += 1) s.put('walnut', eased(w - 0.01, 0.15, 0.006, 0.004), [0, 0.09 + k * 0.172, 0.018]);
  framed(s, 'walnut', w, h, 0, 0.04, 0.05);
  s.put('brass', eased(0.8, 0.09, 0.007, 0.002), [0, h - 0.07, 0.03]);
  s.print([0, 0, 1, 130 / 380], new THREE.PlaneGeometry(0.77, 0.079), [0, h - 0.07, 0.0341], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  s.put('brass', rod(0.008, w - 0.1, 10), [0, 0.665, 0.05], [0, 0, Math.PI / 2]);
  for (const x of [-1, 0, 1]) s.put('brass', turned([[0.02, 0], [0.018, 0.006], [0.007, 0.01], [0.007, 0.04]], 14), [x * (w / 2 - 0.08), 0.665, 0.02], [Math.PI / 2, 0, 0]);
  const names = ['tartan', 'indigo', 'red', 'fairisle', 'moss', 'butter', 'paisley', 'white', 'wine', 'ticking', 'camel', 'gingham', 'damask', 'rose'];
  const place = new THREE.Matrix4().makeRotationY(turn).setPosition(...at);
  names.forEach((name, k) => {
    const x = (k - 6.5) * 0.138;
    s.put({ color: '#C8A468', rough: 0.7, kind: 1 }, eased(0.013, 0.07, 0.022, 0.003), [x, 0.655, 0.056], [0, 0, (chance(k) - 0.5) * 0.2]);
    s.print([((k % 7) * 146) / 1024, (136 + Math.floor(k / 7) * 86) / 380, ((k % 7) * 146 + 142) / 1024, (218 + Math.floor(k / 7) * 86) / 380], new THREE.PlaneGeometry(0.115, 0.066), [x + 0.004, 0.13 + 0.03 * (k % 2), 0.0225], [0, 0, (chance(k * 3) - 0.5) * 0.12]);
    const p = V(x, 0.65, 0.062).applyMatrix4(place);
    hangs(sock(name, { side: k % 3 ? 1 : -1, seed: k * 2.3 + 1, long: 0.27 + 0.13 * chance(k * 7), wide: 0.078 + 0.02 * chance(k * 5) }), [p.x, p.y, p.z], turn, k * 0.37);
  });
  s.done();
}

///////////////
// In the room's own stuffs
///////////////

// The row of tools on the wall over the coppers, between one flue and the next: no two alike.
export function tools(pile, m, x, y, z) {
  const s = standing(pile, [x, y, z], Math.PI / 2);
  const hook = (u) => { s(m.brass, sweep([[u, 0.02, 0.0], [u, 0.0, 0.05], [u, 0.03, 0.065]], 0.0075, { bend: 0.02, sides: 5 })); };
  const eye = (u, at) => s(m.steel, new THREE.TorusGeometry(0.018, 0.005, 5, 12), [u, at, 0.055]);
  const long = (u, tall, metal, r = 0.0095) => s(metal, sweep([[u, -0.03, 0.055], [u, -tall * 0.5, 0.045], [u, -tall, 0.052]], (v) => r * (1 + 0.5 * Math.sin(v * Math.PI)), { sides: 7 }));
  const kinds = {
    ladle(u, k) { const r = 0.062 + 0.03 * scatter(k), tall = 0.5 + 0.12 * scatter(k * 3); long(u, tall, k % 2 ? m.wood : m.steel); s(k % 2 ? m.steel : m.brass, lathe([[0.001, -r * 0.8], [r * 0.6, -r * 0.68], [r * 0.93, -r * 0.25], [r, 0], [r * 0.94, 0.002], [r * 0.85, -r * 0.25], [0.001, -r * 0.7]], 22), [u, -tall, 0.055 + r * 0.8], [0.5, 0, 0]); },
    skimmer(u, k) { const r = 0.085, tall = 0.55; long(u, tall, m.wood); s(m.steel, facing([[0.001, 0.0], [r, 0.01], [r * 1.03, 0.018], [r * 0.97, 0.016], [0.001, 0.006]], 26), [u, -tall - r, 0.05]); for (let i = 0; i < 19; i += 1) { const a = i * 2.4, q = r * 0.86 * Math.sqrt(i / 19); s(m.iron, new THREE.CircleGeometry(0.0058, 6), [u + Math.cos(a) * q, -tall - r + Math.sin(a) * q, 0.0605]); } },
    posser(u) { const tall = 0.62; s(m.wood, sweep([[u, 0.0, 0.07], [u, -tall, 0.07]], 0.0155, { sides: 9 })); s(m.wood, sweep([[u - 0.075, -0.05, 0.07], [u + 0.075, -0.05, 0.07]], 0.013, { sides: 7 })); s(m.pipe, lathe([[0.02, 0.09], [0.028, 0.07], [0.07, 0.035], [0.098, -0.03], [0.104, -0.075], [0.096, -0.075], [0.088, -0.03], [0.001, 0.03]], 26), [u, -tall, 0.112]); for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU; s(m.iron, new THREE.CircleGeometry(0.009, 8), [u + Math.sin(a) * 0.094, -tall - 0.02, 0.112 + Math.cos(a) * 0.094], [-0.4 * Math.cos(a), a, 0]); } },
    tongs(u) { for (const e of [-1, 1]) s(m.wood, sweep([[u, -0.02, 0.055], [u + e * 0.026, -0.2, 0.055], [u + e * 0.018, -0.56, 0.055]], (v) => 0.013 - 0.004 * v, { sides: 6 })); s(m.brass, sweep([[u - 0.012, -0.015, 0.055], [u, 0.02, 0.055], [u + 0.012, -0.015, 0.055]], 0.008, { bend: 0.02 })); },
    jug(u, k) { const r = 0.082; s(m.pipe, lathe([[0.001, -0.3], [r * 0.95, -0.3], [r * 1.05, -0.25], [r, -0.14], [r * 0.72, -0.08], [r * 0.7, -0.05], [r * 0.82, -0.02], [r * 0.76, -0.022], [r * 0.64, -0.06], [r * 0.9, -0.15], [0.001, -0.28]], 24), [u, -0.03, 0.095]); s(m.brass, sweep([[u, -0.06, 0.095 + r * 0.76], [u, -0.08, 0.2], [u, -0.21, 0.205], [u, -0.27, 0.095 + r]], 0.01, { bend: 0.04, steps: 3, sides: 6 })); for (const y0 of [-0.3, -0.115]) s(m.brass, lathe([[r * (y0 < -0.2 ? 1.0 : 0.79), y0 - 0.012], [r * (y0 < -0.2 ? 1.07 : 0.85), y0], [r * (y0 < -0.2 ? 1.04 : 0.79), y0 + 0.012]], 24), [u, 0, 0.095]); },
    funnel(u) { s(m.pipe, lathe([[0.012, -0.34], [0.015, -0.23], [0.09, -0.1], [0.094, -0.07], [0.088, -0.07], [0.012, -0.22]], 24), [u, -0.02, 0.105]); s(m.brass, new THREE.TorusGeometry(0.022, 0.006, 5, 14), [u, -0.07, 0.02]); },
    brush(u, k) { s(m.wood, soften(cut(outline([[-0.02, 0.0], [0.02, 0.0], [0.024, -0.2], [0.05, -0.24], [0.05, -0.43], [0.03, -0.46], [-0.03, -0.46], [-0.05, -0.43], [-0.05, -0.24], [-0.024, -0.2]]), 0.03, 0.007)), [u, -0.02, 0.05]); for (let i = 0; i < 40; i += 1) s(m.rope, new THREE.ConeGeometry(0.0085, 0.045, 4, 1, true).rotateX(Math.PI / 2), [u - 0.036 + (i % 5) * 0.018, -0.272 - Math.floor(i / 5) * 0.024, 0.086]); },
    measure(u, k) { [0.062, 0.05, 0.039].forEach((r, i) => { s(i % 2 ? m.brass : m.pipe, lathe([[0.001, -r * 1.7], [r * 0.92, -r * 1.7], [r, -r * 1.6], [r, 0], [r * 1.06, 0.006], [r * 0.92, 0], [r * 0.92, -r * 1.5], [0.001, -r * 1.55]], 20), [u + (i - 1) * 0.008, -0.1 - i * 0.165, 0.09]); s(m.steel, sweep([[u, -0.09 - i * 0.165, 0.09 - r], [u, -0.03 - i * 0.165, 0.045], [u, 0.0 - i * 0.165, 0.055]], 0.006, { bend: 0.02 })); }); },
  };
  const row = ['ladle', 'skimmer', 'jug', 'tongs', 'posser', 'measure', 'brush', 'ladle', 'funnel', 'ladle', 'jug', 'posser', 'skimmer', 'brush', 'ladle', 'tongs', 'measure', 'funnel', 'ladle'];
  return { rail(u0, u1, from) {                                              // a length of rail, and what hangs on it from the row
    s(m.brass, sweep([[u0, 0, 0.05], [u1, 0, 0.05]], 0.013, { sides: 9 }));
    for (const u of [u0 + 0.06, u1 - 0.06]) { s(m.brass, facing([[0.036, 0], [0.034, 0.008], [0.013, 0.016], [0.012, 0.05]], 14), [u, 0, 0]); }
    for (const u of [u0, u1]) s(m.brass, new THREE.SphereGeometry(0.021, 10, 7), [u, 0, 0.05]);
    const n = Math.round((u1 - u0 - 0.2) / 0.235);
    for (let k = 0; k <= n; k += 1) { const u = u0 + 0.13 + ((u1 - u0 - 0.26) * k) / n, name = row[(from + k) % row.length]; hook(u); if (name !== 'funnel' && name !== 'measure') eye(u, -0.012); kinds[name](u, from + k); }
  } };
}

// A shelf of irons on brackets, each on its trivet: for sleeves, for collars, for sails, one with its own chimney.
export function ironShelf(pile, m, at, turn, irons) {
  const s = standing(pile, at, turn);
  s.base.scale(V(1.18, 1.25, 1.12));
  s(m.dark, block(1.3, 0.036, 0.26, 0.0101), [0, 0, 0.135]);
  s(m.brass, sweep([[-0.65, 0.05, 0.255], [0.65, 0.05, 0.255]], 0.006, { sides: 6 }));
  for (let k = 0; k < 6; k += 1) s(m.brass, lathe([[0.008, 0.016], [0.005, 0.03], [0.008, 0.05]], 7), [-0.64 + k * 0.256, 0, 0.255]);
  for (const x of [-0.52, 0.52]) { s(m.cast, sweep([[x, -0.3, 0.012], [x, -0.12, 0.06], [x, -0.03, 0.22]], 0.013, { sides: 7 })); s(m.cast, sweep([[x, -0.02, 0.014], [x, -0.32, 0.014]], 0.013)); s(m.cast, new THREE.TorusGeometry(0.042, 0.008, 5, 18), [x, -0.09, 0.055], [0, Math.PI / 2, 0]); }
  for (let k = 0; k < 8; k += 1) s(m.green, block(0.148, 0.148, 0.02, 0.0101), [-0.525 + k * 0.15, 0.095, 0.006]);
  s(m.brass, sweep([[-0.62, 0.18, 0.012], [0.62, 0.18, 0.012]], 0.009, { sides: 6 }));
  // Over it a rod of holders, quilted, and a gas ring's worth of brass to warm the soles.
  s(m.brass, sweep([[-0.58, 0.52, 0.045], [0.58, 0.52, 0.045]], 0.008, { sides: 7 }));
  for (const x of [-0.58, 0, 0.58]) s(m.brass, facing([[0.024, 0], [0.022, 0.006], [0.009, 0.012], [0.009, 0.045]], 12), [x, 0.52, 0]);
  ['paisley', 'tartan', 'wine', 'moss', 'gingham'].forEach((name, k) => { s(m.linen, surface(8, 8, (a, b) => { const [p, q] = [a * 2 - 1, b * 2 - 1]; return [p * 0.082, q * 0.082, 0.02 * Math.sqrt(Math.max(0, 1 - Math.max(Math.abs(p), Math.abs(q)) ** 3)) * (0.75 + 0.25 * Math.abs(Math.sin(p * 6) * Math.sin(q * 6)))]; }, { uv: (a, b) => cloth(name)(0.1 + a * 0.5, 0.1 + b * 0.35) }), [-0.44 + k * 0.22, 0.4, 0.036], [0, 0, Math.PI / 4 + (scatter(k) - 0.5) * 0.2]); s(m.brass, new THREE.TorusGeometry(0.016, 0.003, 4, 12), [-0.44 + k * 0.22, 0.512, 0.045]); });
  [-0.5, -0.26, 0.0, 0.22, 0.47].forEach((x, k) => {
    s(m.iron, new THREE.TorusGeometry(0.066, 0.006, 5, 18), [x, 0.03, 0.12], [Math.PI / 2, 0, 0], [1, 1.35, 1]);
    for (const a of [0, 1, 2]) s(m.iron, sweep([[-0.06, 0, 0], [0.06, 0, 0]], 0.004), [x, 0.03, 0.12], [0, (a / 3) * Math.PI, 0]);
    const size = [1, 0.78, 1.28, 0.62, 1.1][k];
    irons(s, x, 0.038, 0.12, 0.35 * (k - 2) + 1.2, size, k % 2 ? m.steel : m.pipe);
    if (k === 2) { s(m.iron, lathe([[0.024, 0.09], [0.022, 0.2], [0.032, 0.21], [0.03, 0.225], [0.001, 0.23]], 12), [x, 0.03, 0.17]); s(m.brass, lathe([[0.03, 0.1], [0.032, 0.11], [0.025, 0.12]], 12), [x, 0.03, 0.17]); }
  });
  s(m.milk, block(0.055, 0.028, 0.04, 0.0101), [0.34, 0.034, 0.2], [0, 0.4, 0]);
}

// A drain let into the flags: an iron grid in a brass ring, wet.
export function drain(pile, m, x, y, z, r = 0.24) {
  const s = standing(pile, [x, y, z], x);
  s(m.iron, lathe([[0.001, 0.002], [r, 0.002]], 28).rotateY(0.1));
  s(m.brass, lathe([[r * 0.93, 0.003], [r * 0.95, 0.011], [r * 1.05, 0.011], [r * 1.09, 0.002]], 40));
  for (let k = 1; k < 10; k += 1) { const u = (k / 5 - 1) * r * 0.94, half = Math.sqrt(Math.max(0, (r * 0.94) ** 2 - u * u)); s(m.steel, block(half * 2, 0.008, 0.012, 0.002), [0, 0.006, u]); }
  for (const u of [-0.5, 0, 0.5]) { const half = Math.sqrt((r * 0.94) ** 2 - (u * r) ** 2); s(m.steel, block(0.012, 0.009, half * 2, 0.002), [u * r, 0.0065, 0]); }
}

// An airer of six laths in iron ends, let down from the vault on four ropes, linen over it.
export function airer(pile, m, hangs, at, up, turn) {
  const s = standing(pile, at, turn);
  const long = 2.05;
  const lath = [[-0.3, 0], [-0.18, 0.05], [-0.06, 0.07], [0.06, 0.07], [0.18, 0.05], [0.3, 0]];
  for (const [z, y] of lath) s(m.wood, block(long, 0.032, 0.02, 0.005), [0, y, z]);
  for (const e of [-1, 1]) {
    const x = e * (long / 2 - 0.16);
    s(m.cast, sweep([[x, -0.02, -0.33], [x, 0.03, -0.2], [x, 0.05, 0], [x, 0.03, 0.2], [x, -0.02, 0.33]], 0.013, { sides: 7 }));
    s(m.cast, new THREE.TorusGeometry(0.075, 0.009, 5, 22), [x, 0.17, 0], [0, Math.PI / 2, 0]);
    s(m.cast, new THREE.TorusGeometry(0.036, 0.007, 5, 14), [x, 0.29, 0], [0, Math.PI / 2, 0]);
    s(m.rope, sweep([[x, 0.31, 0], [x, up - 0.1, 0]], 0.0085, { sides: 5 }));
    s(m.brass, facing([[0.05, -0.014], [0.038, 0], [0.05, 0.014]], 14), [x, up - 0.09, 0]);
    s(m.iron, block(0.03, 0.12, 0.05, 0.006), [x, up - 0.03, 0]);
  }
  const place = new THREE.Matrix4().makeRotationY(turn).setPosition(...at);
  [['white', -0.55, -0.18, 0.62], ['gingham', 0.05, 0.18, 0.5], ['ticking', 0.18, -0.3, 0.6], ['rose', 0.6, 0.06, 0.52]].forEach(([name, x, z, wide], k) => {
    const p = V(x, 0.105, z).applyMatrix4(place);
    hangs(thrown(wide, 0.9, { front: 0.42 + 0.06 * k, seed: 7 + k * 3, nu: 14, nv: 14, gather: 0.78 }).geometry(name), [p.x, p.y, p.z], turn, k * 0.4);
  });
}

///////////////
// Round the rose, and along the landing
///////////////

// Glazed blocks set round the rose window, a horseshoe of them that ends on two scrolls over the pipes: each a wedge
// of its own with something of the wash on it in relief. "c" the window's middle on the wall, "r" where they begin.
export function roseBlocks(pile, m, c, r) {
  const s = standing(pile, c, 0);
  const [n, a0, a1, tall] = [34, -0.94, Math.PI + 0.94, 0.33];
  const step = (a1 - a0) / n, half = step / 2 - 0.004;
  const wedge = new THREE.Shape();
  for (let i = 0; i <= 4; i += 1) { const a = -half + (2 * half * i) / 4; wedge[i ? 'lineTo' : 'moveTo']((r + tall) * Math.sin(a), (r + tall) * Math.cos(a) - r - tall / 2); }
  for (let i = 4; i >= 0; i -= 1) { const a = -half + (2 * half * i) / 4; wedge.lineTo(r * Math.sin(a), r * Math.cos(a) - r - tall / 2); }
  const tile = new THREE.ExtrudeGeometry(wedge, { depth: 0.045, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.014, bevelOffset: -0.012, bevelSegments: 1, curveSegments: 1 });
  const flat = (points, deep = 0.018) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.008, bevelOffset: -0.004, bevelSegments: 1 });
  const star = flat(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU + Math.PI / 2, q = i % 2 ? 0.036 : 0.092; return [Math.cos(a) * q, Math.sin(a) * q]; }));
  const boot = flat([[-0.045, 0.1], [0.03, 0.1], [0.028, -0.005], [0.09, -0.05], [0.094, -0.082], [0.07, -0.1], [-0.03, -0.092], [-0.052, -0.05]]);
  const shirt = flat([[-0.045, 0.085], [-0.02, 0.066], [0.02, 0.066], [0.045, 0.085], [0.115, 0.04], [0.088, -0.006], [0.058, 0.012], [0.058, -0.09], [-0.058, -0.09], [-0.058, 0.012], [-0.088, -0.006], [-0.115, 0.04]]);
  const drop = lathe([[0.001, -0.075], [0.042, -0.058], [0.056, -0.02], [0.04, 0.03], [0.012, 0.078], [0.001, 0.098]], 14);
  const peg = flat([[-0.02, 0.1], [0.02, 0.1], [0.026, 0.05], [0.018, 0.03], [0.026, -0.1], [0.009, -0.1], [0.004, -0.02], [-0.004, -0.02], [-0.009, -0.1], [-0.026, -0.1], [-0.018, 0.03], [-0.026, 0.05]]);
  for (let k = 0; k < n; k += 1) {
    const a = a0 + (k + 0.5) * step, spin = a - Math.PI / 2, mid = r + tall / 2;
    const at = (x, y, z) => [Math.cos(a) * (mid + y) + Math.sin(a) * x, Math.sin(a) * (mid + y) - Math.cos(a) * x, z];
    const [ground, ink] = [[m.sea, m.milk], [m.milk, m.sea], [m.ochre, m.milk]][k % 3];
    s(ground, tile, at(0, 0, 0), [0, 0, spin]);
    const what = (k * 5) % 6, z = 0.056;
    if (what === 0) for (const [x, y, q] of [[-0.045, -0.03, 0.058], [0.05, 0.012, 0.042], [-0.01, 0.075, 0.03], [0.055, -0.07, 0.022]]) s(ink, new THREE.SphereGeometry(q, 14, 5, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6), at(x, y, z), [0, 0, 0]);
    else if (what === 4) s(ink, drop, at(0, 0, z), [0, 0, 0], [1, 1, 0.55]);
    else s(what === 1 ? m.brass : ink, [null, star, boot, shirt, null, peg][what], at(0, 0, z), [0, 0, what === 1 ? spin : 0], [1.12, 1.12, 1]);
  }
  // A bead of brass along each edge, and the scrolls it comes down on.
  for (const [q, t] of [[r - 0.02, 0.013], [r + tall + 0.02, 0.017]]) s(m.brass, sweep(Array.from({ length: 65 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 64; return [Math.cos(a) * q, Math.sin(a) * q, 0.035]; }), t, { sides: 5 }));
  for (const e of [-1, 1]) {
    const a = e < 0 ? a1 + 0.035 : a0 - 0.035, [x, y] = [Math.cos(a) * (r + tall / 2), Math.sin(a) * (r + tall / 2)];
    s(m.stone, facing([[0.2, 0], [0.2, 0.05], [0.17, 0.075], [0.001, 0.08]], 26), [x, y - 0.03, 0]);
    s(m.stone, sweep(Array.from({ length: 30 }, (_, i) => { const q = i * 0.42, w = 0.155 * (1 - i / 32); return [x + e * Math.cos(q) * w, y - 0.03 + Math.sin(q) * w, 0.085]; }), 0.02, { sides: 6 }));
    s(m.brass, facing([[0.034, 0], [0.03, 0.02], [0.001, 0.034]], 14), [x, y - 0.03, 0.085]);
  }
}

// A brass dial as wide as a cartwheel that says what is washed when, its hand on a day there is no work for.
export function washDays(parent, at, turn) {
  const r = 0.5;
  const s = showcase(parent, { name: 'laundry-days', at, turn, low: [-r, -r, 0], high: [r, r, 0.02], power: 1.1, fill: 0.6, key: [0.8, 1.2, 1.6], lamps: 2 });
  const DAYS = [['MON', 'shirts'], ['TUE', 'scarves'], ['WED', 'wool, cold'], ['THU', 'nothing'], ['FRI', 'sheets'], ['SAT', 'capes'], ['SUN', 'which one?']];
  s.sheet(1024, 1024, (pen) => {
    pen.fillStyle = '#1C4A42'; pen.fillRect(0, 0, 1024, 1024);
    DAYS.forEach(([day, what], k) => {
      const a = (k / 7) * TAU - Math.PI / 2, h = Math.PI / 7;
      pen.fillStyle = k % 2 ? '#EADFC2' : k === 6 ? '#D8A44A' : '#C9D8CC'; pen.beginPath(); pen.moveTo(512, 512); pen.arc(512, 512, 500, a - h, a + h); pen.fill();
      pen.strokeStyle = '#3A2414'; pen.lineWidth = 6; pen.beginPath(); pen.moveTo(512, 512); pen.lineTo(512 + Math.cos(a + h) * 500, 512 + Math.sin(a + h) * 500); pen.stroke();
      pen.save(); pen.translate(512, 512); pen.rotate(a + Math.PI / 2); write(pen, day, 0, -412, 92, '#2A1810', '700'); write(pen, what, 0, -330, 44, '#8E2418', 'italic 600'); pen.restore();
    });
    for (let i = 0; i < 40; i += 1) { const [x, y, q] = [chance(i) * 1024, chance(i * 3) * 1024, 30 + 100 * chance(i * 7)]; const g = pen.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(100,60,20,0.14)'); g.addColorStop(1, 'rgba(100,60,20,0)'); pen.fillStyle = g; pen.fillRect(x - q, y - q, 2 * q, 2 * q); }
    pen.strokeStyle = '#3A2414'; pen.lineWidth = 5; pen.beginPath(); pen.arc(512, 512, 270, 0, TAU); pen.stroke(); pen.fillStyle = '#1C4A42'; pen.beginPath(); pen.arc(512, 512, 266, 0, TAU); pen.fill(); gallifreyan(pen, 512, 512, 235, '#D8A44A', 6);
  });
  s.print([0, 0, 1, 1], new THREE.CircleGeometry(r, 56), [0, 0, 0.02], [0, 0, 0], 1, { rough: 0.2 });
  s.put('brass', turned([[r + 0.07, 0], [r + 0.075, 0.03], [r + 0.05, 0.055], [r + 0.03, 0.045], [r + 0.012, 0.06], [r - 0.012, 0.045], [r - 0.012, 0.018]], 64), [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 14; k += 1) { const a = (k / 14) * TAU; s.put('gold', ball(0.013, 10), [Math.cos(a) * (r + 0.05), Math.sin(a) * (r + 0.05), 0.055]); }
  s.in([0, 0, 0.05], [0, 0, -(3 / 7) * TAU], () => {
    s.put('ebony', moulded([[0, -0.012], [0.008, -0.01], [0.01, 0], [0.008, 0.01], [0, 0.012]], 0.42), [0, 0.11, 0], [0, 0, Math.PI / 2]);
    s.put('ebony', new THREE.ConeGeometry(0.036, 0.1, 4), [0, 0.35, 0.004], [0, 0, 0], [1, 1, 0.3]); s.put('ebony', hoop(0.036, 0.009, 22, 6), [0, -0.13, 0.003]);
  });
  s.put('gold', turned([[0.05, 0], [0.05, 0.03], [0.03, 0.045], [0.026, 0.06], [0, 0.066]], 26), [0, 0, 0.03], [Math.PI / 2, 0, 0]);
  s.done();
}

// A station's sign: this is where the clothes change.
export function changeHere(parent, at, turn) {
  const s = showcase(parent, { name: 'laundry-change', at, turn, low: [-0.6, -0.42, 0], high: [0.6, 0.42, 0.02], power: 1.1, fill: 0.6, key: [-0.8, 1.2, 1.6], lamps: 2 });
  s.sheet(1200, 330, (pen) => { pen.fillStyle = '#1E3A78'; pen.fillRect(0, 0, 1200, 330); pen.strokeStyle = '#F0E8D2'; pen.lineWidth = 9; pen.strokeRect(20, 20, 1160, 290); write(pen, 'CHANGE HERE', 600, 128, 142, '#F4ECD8', '700'); write(pen, 'for cotton, wool and everywhere', 600, 246, 62, '#F0C868', 'italic 600'); for (const [x, y] of [[34, 34], [1166, 34], [34, 296], [1166, 296]]) for (let i = 0; i < 8; i += 1) { pen.fillStyle = i % 2 ? '#1A100C' : '#7A3A18'; pen.beginPath(); pen.arc(x + 26 * (chance(i + x) - 0.5), y + 26 * (chance(i * 3 + y) - 0.5), 4 + 8 * chance(i), 0, TAU); pen.fill(); } });
  s.put({ color: '#B02A1C', rough: 0.14 }, turned([[0.24, 0.004], [0.245, 0.02], [0.27, 0.034], [0.37, 0.034], [0.395, 0.02], [0.4, 0]], 60), [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU + 0.39; s.put('brass', turned([[0.012, 0], [0.01, 0.006], [0, 0.009]], 10), [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.034], [Math.PI / 2, 0, 0]); }
  s.put({ color: '#F0E8D2', rough: 0.2 }, eased(1.1, 0.31, 0.03, 0.01), [0, 0, 0.045]);
  s.print([0, 0, 1, 1], new THREE.PlaneGeometry(1.075, 0.29), [0, 0, 0.0605], [0, 0, 0], 1, { rough: 0.16 });
  s.done();
}

// What hangs on the landing's rail toward whoever comes in: a plate to mind the drop by, odd socks pegged to its
// upper bar to dry, and the pegs in their basket. "at" is a place on the rail's foot, x along it, z toward the door.
export function railThings(room, pile, m, hangs, at) {
  const s = standing(pile, at, 0);
  const sign = showcase(room, { name: 'laundry-drop', at: [at[0], at[1] + 0.56, at[2] + 0.024], turn: 0, power: 1.0, fill: 0.6, key: [0.2, 0.9, 1.2], lamps: 1 });
  sign.sheet(720, 300, (pen) => { pen.fillStyle = '#EDE3C8'; pen.fillRect(0, 0, 720, 300); pen.strokeStyle = '#8E2018'; pen.lineWidth = 12; pen.beginPath(); pen.ellipse(360, 150, 325, 122, 0, 0, TAU); pen.stroke(); write(pen, 'MIND THE DROP', 360, 122, 66, '#8E2018', '700'); write(pen, 'socks have not', 360, 192, 46, '#2A1810', 'italic 600'); });
  const oval = new THREE.CircleGeometry(1, 40).scale(0.3, 0.115, 1);
  sign.put({ color: '#5A1610', rough: 0.2 }, turned([[1.0, 0], [1.03, 0.004], [1.03, 0.012], [0.97, 0.016], [0, 0.016]], 40).rotateX(Math.PI / 2).scale(0.3, 0.115, 1), [0, 0, 0]);
  sign.print([0, 0, 1, 1], oval, [0, 0, 0.0168], [0, 0, 0], 1, { rough: 0.15 });
  for (const x of [-0.25, 0.25]) sign.put('brass', ball(0.009, 10), [x, 0, 0.017]);
  sign.done();
  ['tartan', 'butter', 'wine', 'fairisle', 'indigo'].forEach((name, k) => {
    const x = 0.98 + k * 0.125;
    s(m.wood, new THREE.BoxGeometry(0.012, 0.075, 0.024), [x, 0.79, 0.006], [0, 0, 0.2 * (chance(k) - 0.5)]);
    hangs(sock(name, { side: k % 2 ? 1 : -1, seed: k * 3.1 + 2, long: 0.25 + 0.11 * chance(k * 5), wide: 0.075 }), [at[0] + x, at[1] + 0.778, at[2] + 0.014], 0, k * 0.5);
  });
  // The basket, woven, on a hook over the handrail, pegs standing in it.
  const [bx, by, bz] = [0.62, 0.66, -0.085];
  for (let i = 0; i < 9; i += 1) s(i % 2 ? m.rope : m.wood, new THREE.TorusGeometry(0.056 + i * 0.0026, 0.0088, 4, 22).rotateX(Math.PI / 2).scale(1, 1, 0.8), [bx, by + i * 0.0155, bz]);
  for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; s(m.wood, sweep([[bx + Math.cos(a) * 0.054, by - 0.004, bz + Math.sin(a) * 0.043], [bx + Math.cos(a) * 0.08, by + 0.132, bz + Math.sin(a) * 0.064]], 0.0042, { sides: 3 })); }
  s(m.rope, facing([[0.054, 0], [0.001, 0.002]], 16), [bx, by - 0.002, bz], [-Math.PI / 2, 0, 0], [1, 0.8, 1]);
  for (let i = 0; i < 9; i += 1) { const a = i * 2.4, q = 0.05 * Math.sqrt((i + 0.4) / 9); s(m.wood, new THREE.BoxGeometry(0.012, 0.09, 0.02), [bx + Math.cos(a) * q, by + 0.115 + 0.02 * chance(i), bz + Math.sin(a) * q * 0.8], [0.35 * (chance(i * 3) - 0.5), a, 0.5 * (chance(i * 5) - 0.5)]); }
  s(m.brass, sweep([[bx, by + 0.13, bz - 0.05], [bx, by + 0.25, bz - 0.03], [bx, by + 0.345, bz + 0.04], [bx, by + 0.36, bz + 0.09], [bx, by + 0.31, bz + 0.122]], 0.0045, { bend: 0.03, sides: 5 }));
}
