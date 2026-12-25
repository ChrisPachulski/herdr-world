// A silver hand mirror face down on the washstand, its back chased with swans. Turned over it shows a face,
// though not the one that is looking: it has not kept up. Breathe on it and it tries again. It has
// known thirteen of them, and there is always one it is saving.
import { THREE, TAU, hash, clamp, lerp, silver, own, group, words, rope, turned, folded, join, heightTex, canvasTex, SERIF } from './bits.js';

// Thirteen faces by what one remembers of each: skin, hair and how it falls, brows, and what is worn at the neck.
const FACES = [
  { says: 'An old man with long white hair, who does not think much of you', skin: '#E2BE9E', hair: '#E8E4DA', style: 'long', brow: 1.4, neck: 'cravat', coat: '#241E1C', shirt: '#E8E0CC', mouth: -0.4 },
  { says: 'A dark mop and a small sad smile. He has a recorder somewhere', skin: '#E6BC98', hair: '#241A14', style: 'mop', brow: 1.6, neck: 'bow', coat: '#2A2622', shirt: '#D8DCE4', tie: '#2A4A8A', mouth: 0.3 },
  { says: 'Silver curls and a great deal of frill', skin: '#E8C0A0', hair: '#DCD8CE', style: 'bouffant', brow: 1.1, neck: 'frill', coat: '#5A1424', shirt: '#F4F0E6', mouth: 0.2 },
  { says: 'All teeth, all curls, and rather a lot of scarf', skin: '#E8BE9C', hair: '#4A2E1C', style: 'curls', brow: 1, neck: 'scarf', coat: '#5A3A28', shirt: '#E2D6C0', mouth: 1.2, hat: '#4A3020' },
  { says: 'Fair, and kind, with something green on his lapel', skin: '#F0CCAC', hair: '#D8B070', style: 'parting', brow: 0.7, neck: 'cricket', coat: '#E8D8B4', shirt: '#F4EEDC', mouth: 0.3, sprig: true },
  { says: 'The coat arrived first', skin: '#EEC4A2', hair: '#D09A48', style: 'curls', brow: 1.2, neck: 'patches', coat: '#D8462A', shirt: '#F0E6D0', tie: '#2AA0A0', mouth: 0.4 },
  { says: 'A straw hat, and a question he has not asked yet', skin: '#E8BE9C', hair: '#3A2A20', style: 'short', brow: 1.4, neck: 'tie', coat: '#D8CCB0', shirt: '#EEE6D4', tie: '#8A2A2A', mouth: 0.2, hat: '#E6D6AC' },
  { says: 'Long hair and velvet. He looks as if he had just been kissed', skin: '#EEC6A6', hair: '#6A4428', style: 'waves', brow: 0.9, neck: 'cravat', coat: '#24402E', shirt: '#C8CCD2', mouth: 0.5 },
  { says: 'Leather, and ears. Fantastic ears', skin: '#E6BA98', hair: '#241C18', style: 'crop', brow: 1.3, neck: 'jumper', coat: '#2A2420', shirt: '#4A1E24', mouth: 0.8, ears: 1.5 },
  { says: 'Very good hair. He knows', skin: '#EEC6A6', hair: '#4A3020', style: 'spikes', brow: 1.2, neck: 'tie', coat: '#4A3426', shirt: '#A8BCD0', tie: '#6A2430', mouth: 0.6 },
  { says: 'All chin, and a bow tie. Bow ties are what they are', skin: '#F0CAAA', hair: '#3E2A1C', style: 'flop', brow: 0.5, neck: 'bow', coat: '#6E5438', shirt: '#E0CCC0', tie: '#8E1E2A', mouth: 0.5, chin: 1.25 },
  { says: 'Attack eyebrows', skin: '#E6BE9E', hair: '#B8B2A6', style: 'rock', brow: 2.2, neck: 'button', coat: '#1E1E26', shirt: '#F0ECE4', lining: '#A81E24', mouth: -0.3 },
  { says: 'Fair hair, one ear-ring, and she is delighted to see you', skin: '#F2CCAC', hair: '#E2BE7A', style: 'bob', brow: 1, neck: 'rainbow', coat: '#A8B0BC', shirt: '#2A3448', mouth: 1.1, ring: true },
];
const CW = 256, CH = 320;
function portrait(pen, who, n) {
  const x = CW / 2, y = CH * 0.47;
  const stroke = (points, color, wide) => { pen.strokeStyle = color; pen.lineWidth = wide; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); points.forEach(([a, b], i) => (i ? pen.lineTo(a, b) : pen.moveTo(a, b))); pen.stroke(); };
  const blob = (cx, cy, rx, ry, color, turn = 0) => { pen.fillStyle = color; pen.beginPath(); pen.ellipse(cx, cy, rx, ry, turn, 0, TAU); pen.fill(); };
  const soft = (cx, cy, r, color, squash = 1) => { pen.save(); pen.translate(cx, cy); pen.scale(1, squash); const g = pen.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, color); g.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); pen.fillStyle = g; pen.fillRect(-r, -r, 2 * r, 2 * r); pen.restore(); };
  const shade = (hex, k) => { const c = new THREE.Color(hex); return '#' + (k < 0 ? c.multiplyScalar(1 + k) : c.lerp(new THREE.Color('#FFFFFF'), k)).getHexString(); };
  const bg = pen.createRadialGradient(x, y - 20, 20, x, y, CH * 0.7);
  bg.addColorStop(0, '#6A5A4A');
  bg.addColorStop(1, '#1C1612');
  pen.fillStyle = bg;
  pen.fillRect(0, 0, CW, CH);
  const chin = who.chin ?? 1;
  // Behind the head.
  if (who.style === 'long' || who.style === 'waves') { blob(x - 40, y + 14, 22, 62, shade(who.hair, -0.35), 0.1); blob(x + 40, y + 14, 22, 62, shade(who.hair, -0.35), -0.1); }
  if (who.style === 'bob') { blob(x - 38, y + 6, 22, 50, shade(who.hair, -0.25), 0.06); blob(x + 38, y + 6, 22, 50, shade(who.hair, -0.25), -0.06); }
  if (who.style === 'curls' || who.style === 'bouffant') for (let k = 0; k < 40; k += 1) { const a = -Math.PI * 1.08 + (k / 39) * Math.PI * 1.16, r = 1 + 0.14 * hash(k + n); blob(x + Math.cos(a) * 56 * r, y - 18 + Math.sin(a) * 58 * r, 15, 14, shade(who.hair, -0.3 + 0.3 * hash(k * 3))); }
  // Shoulders and what is at the neck.
  pen.fillStyle = who.coat;
  pen.beginPath();
  pen.moveTo(0, CH);
  pen.quadraticCurveTo(8, CH - 58, x - 44, CH - 84);
  pen.lineTo(x + 44, CH - 84);
  pen.quadraticCurveTo(CW - 8, CH - 58, CW, CH);
  pen.fill();
  if (who.neck === 'patches') ['#E8C02A', '#2A8A9A', '#E87AA0', '#4A9A3A', '#D8462A', '#7A3A8A'].forEach((c, k) => { pen.fillStyle = c; pen.beginPath(); pen.moveTo(k * 44 - 6, CH); pen.lineTo(k * 44 + 34, CH); pen.lineTo(x - 50 + k * 20, CH - 78); pen.lineTo(x - 62 + k * 22, CH - 70); pen.fill(); });
  blob(x, y + 66, 24, 40, shade(who.skin, -0.28));
  pen.fillStyle = who.shirt;
  pen.beginPath();
  pen.moveTo(x - 30, CH - 86);
  pen.lineTo(x, CH - 40);
  pen.lineTo(x + 30, CH - 86);
  pen.lineTo(x + 40, CH);
  pen.lineTo(x - 40, CH);
  pen.fill();
  if (who.lining) { pen.fillStyle = who.lining; pen.beginPath(); pen.moveTo(x - 30, CH - 84); pen.lineTo(x - 44, CH); pen.lineTo(x - 52, CH); pen.lineTo(x - 42, CH - 84); pen.fill(); }
  const at = CH - 64;
  if (who.neck === 'bow') { pen.fillStyle = who.tie; for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(x, at); pen.lineTo(x + s * 24, at - 12); pen.lineTo(x + s * 24, at + 12); pen.fill(); } blob(x, at, 5, 6, shade(who.tie, -0.3)); }
  if (who.neck === 'tie') { pen.fillStyle = who.tie; pen.beginPath(); pen.moveTo(x - 7, at - 10); pen.lineTo(x + 7, at - 10); pen.lineTo(x + 4, at + 2); pen.lineTo(x + 11, CH); pen.lineTo(x - 11, CH); pen.lineTo(x - 4, at + 2); pen.fill(); }
  if (who.neck === 'cravat' || who.neck === 'frill') for (let k = 0; k < (who.neck === 'frill' ? 9 : 4); k += 1) blob(x + (hash(k + n) - 0.5) * 20, at - 12 + k * 8, 16 - k * 0.6, 8, k % 2 ? shade(who.shirt, -0.12) : who.shirt);
  if (who.neck === 'scarf') for (const [s, turn] of [[-1, 0.25], [1, -0.2]]) for (let k = 0; k < 11; k += 1) { pen.save(); pen.translate(x + s * 30, CH - 94); pen.rotate(turn); pen.fillStyle = ['#8A3A24', '#C89A40', '#6A7034', '#7A4A5A', '#B8A070'][k % 5]; pen.fillRect(-16, k * 10, 32, 10); pen.restore(); }
  if (who.neck === 'cricket') { stroke([[x - 30, CH - 86], [x, CH - 38], [x + 30, CH - 86]], '#C8322A', 5); if (who.sprig) { stroke([[x - 62, CH - 24], [x - 58, CH - 56]], '#A8C860', 8); for (const s of [-8, 0, 8]) stroke([[x - 58, CH - 56], [x - 58 + s, CH - 72]], '#6E9A30', 5); } }
  if (who.neck === 'jumper') stroke([[x - 30, CH - 82], [x, CH - 62], [x + 30, CH - 82]], shade(who.shirt, 0.18), 6);
  if (who.neck === 'button') { stroke([[x - 20, CH - 82], [x, CH - 74], [x + 20, CH - 82]], shade(who.shirt, -0.2), 3); blob(x, CH - 60, 2.6, 2.6, '#8A8478'); }
  if (who.neck === 'rainbow') ['#D8342A', '#E88A2A', '#E8CC3A', '#4A9A4A', '#2A6AB8', '#6A3A9A'].forEach((c, k) => stroke([[x - 42, CH - 38 + k * 6], [x + 42, CH - 38 + k * 6]], c, 5.5));
  // The head: a jaw, light from one side, ears.
  const e = who.ears ?? 1;
  for (const s of [-1, 1]) blob(x + s * 45, y + 4, 8 * e, 14 * e, shade(who.skin, s > 0 ? -0.2 : -0.08));
  if (who.ring) blob(x - 47, y + 22, 3, 5, '#F2E6B0');
  pen.fillStyle = who.skin;
  pen.beginPath();
  pen.moveTo(x - 45, y - 26);
  pen.bezierCurveTo(x - 48, y + 28, x - 32, y + 52 * chin, x, y + 62 * chin);
  pen.bezierCurveTo(x + 32, y + 52 * chin, x + 48, y + 28, x + 45, y - 26);
  pen.bezierCurveTo(x + 42, y - 74, x - 42, y - 74, x - 45, y - 26);
  pen.fill();
  pen.save();
  pen.clip();
  soft(x + 48, y + 14, 62, 'rgba(70,30,14,0.5)', 1.6);
  soft(x - 20, y - 22, 54, 'rgba(255,240,214,0.42)');
  soft(x - 22, y + 20, 22, 'rgba(210,90,60,0.22)');
  soft(x + 22, y + 20, 22, 'rgba(210,90,60,0.22)');
  for (const s of [-1, 1]) soft(x + s * 19, y - 4, 21, 'rgba(80,40,24,0.42)', 0.75);
  soft(x, y + 58 * chin, 30, 'rgba(90,40,20,0.35)', 0.5);
  pen.restore();
  // Eyes that look back, brows, nose, mouth.
  for (const s of [-1, 1]) {
    const ex = x + s * 19, ey = y - 3;
    blob(ex, ey, 9.4, 5.6, '#F0E8DE');
    blob(ex, ey, 4.8, 5, ['#4A6A8A', '#4A3420', '#5A7A6A'][n % 3]);
    blob(ex, ey, 2.4, 2.6, '#120C0A');
    blob(ex - 1.6, ey - 1.8, 1.3, 1.3, '#FFFFFF');
    stroke([[ex - 10, ey - 1], [ex - 4, ey - 6], [ex + 4, ey - 6], [ex + 10, ey - 1]], '#3A2016', 2.2);
    stroke([[ex - 8, ey + 6], [ex, ey + 8.4], [ex + 8, ey + 6]], 'rgba(120,60,40,0.5)', 1.6);
    const b = who.brow;
    if (b > 0) stroke([[ex - s * 11, ey - 13 + (b > 2 ? 5 : 1)], [ex + s * 2, ey - 17 - b], [ex + s * 13, ey - 11]], shade(who.hair, -0.35), 2.2 + b * 1.6);
  }
  stroke([[x + 2, y - 2], [x + 6, y + 16], [x + 7, y + 21], [x - 1, y + 23], [x - 7, y + 20]], 'rgba(120,62,40,0.6)', 2.4);
  soft(x - 1, y + 14, 8, 'rgba(255,244,226,0.6)', 1.6);
  const m = who.mouth;
  if (m > 0.9) { pen.fillStyle = '#5A1C18'; pen.beginPath(); pen.moveTo(x - 19, y + 33); pen.quadraticCurveTo(x, y + 35, x + 19, y + 33); pen.quadraticCurveTo(x, y + 53, x - 19, y + 33); pen.fill(); pen.fillStyle = '#F6F0E4'; pen.beginPath(); pen.moveTo(x - 16, y + 34); pen.quadraticCurveTo(x, y + 36, x + 16, y + 34); pen.quadraticCurveTo(x, y + 44, x - 16, y + 34); pen.fill(); }
  else { stroke([[x - 16, y + 36 - m * 4], [x - 6, y + 37 + m * 2], [x + 6, y + 37 + m * 2], [x + 16, y + 36 - m * 5]], '#8A3E32', 3); stroke([[x - 8, y + 43], [x + 8, y + 43]], 'rgba(200,110,90,0.6)', 3); }
  // Hair over it all, strand by strand.
  const lock = (points, w = 5) => { stroke(points, shade(who.hair, -0.28 + 0.4 * hash(points[0][0] * 3 + points[1][1])), w); };
  const top = y - 58;
  if (who.style === 'long') { for (let k = 0; k < 26; k += 1) { const s = k % 2 ? 1 : -1, q = k / 26; lock([[x + s * 4, top - 6 + 6 * q], [x + s * (28 + 14 * q), top + 8 + 12 * q], [x + s * (44 + 8 * q), y - 10 + 14 * q], [x + s * (46 + 10 * q), y + 52 - 10 * q]], 5); } }
  if (who.style === 'mop') for (let k = 0; k < 40; k += 1) { const q = k / 39 - 0.5; lock([[x + q * 26, top - 14], [x + q * 74, top - 2], [x + q * 100, y - 26 + 10 * hash(k)]], 6); }
  if (who.style === 'bouffant' || who.style === 'curls') { for (let k = 0; k < 46; k += 1) { const a = -Math.PI * 1.04 + (k / 45) * Math.PI * 1.08; const [cx, cy, r] = [x + Math.cos(a) * (43 + 10 * hash(k * 3)), y - 24 + Math.sin(a) * (42 + 12 * hash(k * 5)), 6 + 6 * hash(k)]; pen.strokeStyle = shade(who.hair, -0.2 + 0.42 * hash(k * 9)); pen.lineWidth = 3.4; pen.beginPath(); pen.arc(cx, cy, r, hash(k) * 6, hash(k) * 6 + 4.4); pen.stroke(); } }
  if (who.style === 'parting') for (let k = 0; k < 34; k += 1) { const q = k / 33; lock([[x - 12, top - 6], [x - 12 + (q < 0.35 ? -1 : 1) * 40 * (q + 0.3), top + 2 + 8 * q], [x + (q < 0.35 ? -46 : 46), y - 34 + 24 * q]], 5); }
  if (who.style === 'short' || who.style === 'crop') for (let k = 0; k < 34; k += 1) { const q = k / 33 - 0.5; lock([[x + q * 60, top - 2 + 30 * q * q], [x + q * 90, y - 42 + 36 * q * q]], who.style === 'crop' ? 5 : 6); }
  if (who.style === 'waves') for (let k = 0; k < 34; k += 1) { const s = k % 2 ? 1 : -1, q = k / 34; lock([[x + s * 6, top - 10], [x + s * (30 + 14 * q), top + 4], [x + s * (47 + 6 * q), y - 12], [x + s * (42 + 14 * q), y + 14], [x + s * (52 + 4 * q), y + 40]], 5); }
  if (who.style === 'spikes') for (let k = 0; k < 40; k += 1) { const q = k / 39 - 0.5; lock([[x + q * 84, y - 44 + 34 * q * q], [x + q * 74 + 5, top - 6], [x + q * 86 + 13 * (hash(k) - 0.2), top - 30 - 12 * hash(k * 3) + 40 * q * q]], 4.6); }
  if (who.style === 'flop') for (let k = 0; k < 36; k += 1) { const q = k / 35; lock([[x + 26, top - 8], [x + 4 - 30 * q, top - 10 + 10 * q], [x - 32 - 10 * q, y - 46 + 26 * q], [x - 14 - 30 * q, y - 34 + 26 * q]], 5.4); if (k % 2) lock([[x + 22, top - 6], [x + 40, top + 8], [x + 46, y - 30 + 20 * q]], 5); }
  if (who.style === 'rock') for (let k = 0; k < 44; k += 1) { const q = k / 43 - 0.5; lock([[x + q * 82, y - 42 + 30 * q * q], [x + q * 92, top - 4 + 14 * hash(k)], [x + q * 112, top - 16 + 46 * q * q + 10 * hash(k * 3)]], 4.6); }
  if (who.style === 'bob') for (let k = 0; k < 40; k += 1) { const s = k % 2 ? 1 : -1, q = k / 40; lock([[x + 12, top - 6], [x + 12 + s * (22 + 12 * q), top + 4 * q], [x + s * (44 + 6 * q), y - 14], [x + s * (44 + 6 * q), y + 40 + 6 * hash(k)]], 5); }
  if (who.hat) {
    const straw = n === 6;
    pen.fillStyle = shade(who.hat, -0.12);
    blob(x, top + 10, 86, 13, shade(who.hat, -0.12));
    pen.fillStyle = who.hat;
    pen.beginPath();
    pen.moveTo(x - 46, top + 8);
    pen.quadraticCurveTo(x - 46, top - 40, x - 14, top - 34);
    pen.quadraticCurveTo(x, top - 26, x + 14, top - 36);
    pen.quadraticCurveTo(x + 46, top - 40, x + 46, top + 8);
    pen.fill();
    pen.fillStyle = straw ? '#6A2A34' : '#2A1A12';
    pen.fillRect(x - 46, top - 4, 92, 12);
  }
}

export default {
  id: 'bath-mirror',
  name: 'A mirror that has not kept up',
  room: 'bathroom',
  place: { at: [7.12, 1.1, 6.62], turn: 2.4 },
  line: (f) => f.state.says ?? 'A hand mirror, face down. It would rather you asked',
  hold: { face: [Math.PI / 2 - 0.12, 0, 0], size: 0.2 },
  parts: { glass: (f) => (f.state.over ? 'Breathe on it' : 'Turn it over'), handle: 'A swan’s neck, worn by a hand' },
  sound: {
    turn: (s) => { s.noise({ band: 1400, to: 700, q: 1.4, for: 0.35, loud: 0.22, rise: 0.1 }); s.ring(1568, { at: 0.22, for: 1.4, loud: 0.12 }); },
    breath: (s) => { s.noise({ band: 700, to: 460, q: 0.9, for: 0.8, loud: 0.42, rise: 0.25 }); s.noise({ band: 2600, to: 5200, q: 6, at: 0.95, for: 0.5, loud: 0.12, rise: 0.1 }); },
    face: (s, n) => { const scale = [262, 294, 330, 349, 392, 440, 466, 523, 587, 659, 698, 784, 880]; s.ring(scale[n], { for: 2.2, loud: 0.26 }); s.ring(scale[n] * 1.5, { at: 0.16, for: 1.8, loud: 0.14 }); },
    tut: (s) => { s.tick({ loud: 0.3, pitch: 1100 }); s.tick({ at: 0.16, loud: 0.3, pitch: 1050 }); },
  },
  make(f) {
    // One canvas for the thirteen, four across, and one place left over, which is empty.
    const all = canvasTex(CW * 4, CH * 4, (pen) => { pen.fillStyle = '#1C1612'; pen.fillRect(0, 0, CW * 4, CH * 4); FACES.forEach((who, n) => { pen.save(); pen.translate((n % 4) * CW, Math.floor(n / 4) * CH); pen.beginPath(); pen.rect(0, 0, CW, CH); pen.clip(); portrait(pen, who, n); pen.restore(); }); });
    const flip = group(f, [0, 0.0075, 0]);
    const chased = heightTex(768, 768, (pen, w) => {
      const c = w / 2;
      pen.lineCap = 'round';
      const raised = (points, wide) => { for (const [k, ink] of [[1.5, 'rgba(60,60,60,0.9)'], [1, '#B0B0B0'], [0.5, '#FFFFFF']]) { pen.strokeStyle = ink; pen.lineWidth = wide * k; pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); } };
      const curve = (fn, n = 40) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
      // Two swans, breast to breast, reeds, and a rope round the rim.
      for (const s of [-1, 1]) {
        raised(curve((u) => { const a = 2.6 - u * 3.9; return [c + s * (70 + Math.cos(a) * 46 + 40 * u), c - 60 + u * 128 - Math.sin(a) * 26]; }), 20);
        raised(curve((u) => [c + s * (34 + 180 * u), c + 88 + 34 * Math.sin(u * Math.PI)]), 34);
        for (let k = 0; k < 8; k += 1) raised(curve((u) => [c + s * (110 + k * 9 + 66 * u), c + 84 - 84 * u - k * 6 + 60 * u * u], 14), 10);
        raised([[c + s * 38, c - 72], [c + s * 20, c - 62]], 10);
        for (let k = 0; k < 6; k += 1) raised(curve((u) => [c + s * (236 - k * 12 + 24 * u * u * (k - 2)), c + 110 - 230 * u + 10 * k], 14), 5);
      }
      for (let k = 0; k < 8; k += 1) raised(curve((u) => [c - 210 + 420 * u, c + 150 + k * 13 + 5 * Math.sin(u * 28 + k)], 60), 4);
      for (let k = 0; k < 84; k += 1) { const a = (k / 84) * TAU; raised([[c + Math.cos(a) * w * 0.455, c + Math.sin(a) * w * 0.455], [c + Math.cos(a + 0.07) * w * 0.488, c + Math.sin(a + 0.07) * w * 0.488]], 11); }
      pen.strokeStyle = '#F0F0F0';
      pen.lineWidth = 7;
      pen.beginPath();
      pen.arc(c, c, w * 0.442, 0, TAU);
      pen.stroke();
    });
    const plate = silver(f, { height: chased, deep: 0.0032, worn: 0.6 });
    const plain = silver(f, { worn: 0.55 });
    const oval = [1, 1, 1.16];
    const RIM = 0.0505;
    f.put(turned([[0, 0.0062], [RIM * 0.6, 0.0056], [RIM * 0.9, 0.0036], [RIM * 0.985, 0.0014], [RIM, -0.0008], [RIM * 0.985, -0.003], [RIM * 0.93, -0.0044], [RIM * 0.885, -0.0036]].reverse(), { sides: 88 }), plate, [0, 0, 0], [0, 0, 0], flip).scale.set(...oval);
    const handle = group(f, [0, 0, RIM * 1.16 - 0.001], [0, 0, 0], flip);
    f.put(join([
      [rope([[0, 0, 0], [0, 0.0006, 0.012], [0, 0.0012, 0.03], [0, 0.001, 0.055], [0, 0, 0.082], [0, 0, 0.0955]], (u) => 0.0052 + 0.0026 * Math.sin(u * 9.5) ** 2 * (1 - 0.35 * u) + (u > 0.93 ? 0.0012 : 0), { segs: 60, sides: 22 }), [0, 0, 0], [0, 0, 0], [1.32, 0.86, 1]],
      ...[-1, 1].flatMap((s) => [[rope([[s * 0.003, 0, 0.012], [s * 0.013, 0.0008, 0.005], [s * 0.0195, 0.0012, -0.004], [s * 0.0245, 0.001, -0.0025], [s * 0.0225, 0.0008, 0.003]], (u) => 0.0023 * (1 - 0.6 * u), { segs: 22, sides: 10 })]]),
      [new THREE.TorusGeometry(0.0046, 0.0013, 10, 26), [0, 0, 0.1005], [Math.PI / 2, 0, 0]],
    ]), plain, [0, 0, 0], [0, 0, 0], handle);
    f.part('handle', handle);
    const u = { uFaces: { value: all }, uWas: { value: 9 }, uIs: { value: 9 }, uMix: { value: 1 }, uMist: { value: 1 }, uWipe: { value: 0 }, uWink: { value: 0 } };
    const glassy = f.put(new THREE.CircleGeometry(RIM * 0.895, 72).scale(1, 1.16, 1), own(f, `
      vec3 way = normalize(vOwn - eyeOwn);
      // The one in it stands a little way behind the glass.
      vec2 hit = vOwn.xy + way.xy / max(0.2, abs(way.z)) * 0.055;
      vec2 at = hit / vec2(0.108, -0.135) + vec2(0.5, 0.5);
      at.x += 0.006 * sin(uTime * 0.7); at.y += 0.004 * sin(uTime * 1.1);
      vec2 c1 = vec2(mod(uIs, 4.0), 3.0 - floor(uIs / 4.0)), c0 = vec2(mod(uWas, 4.0), 3.0 - floor(uWas / 4.0));
      vec2 q = clamp(at, 0.01, 0.99);
      // A wink: the picture closes over one eye.
      vec2 e = (q - vec2(0.574, 0.54)) / vec2(0.05, 0.028);
      vec2 blinked = q + vec2(0.0, step(length(e), 1.0) * uWink * 0.055);
      vec3 a = texture2D(uFaces, (c0 + q) / 4.0).rgb, b = texture2D(uFaces, (c1 + blinked) / 4.0).rgb;
      vec3 c = mix(a, b, uMix);
      // Breath: thickest in the middle, beaded at its edge, gone from where it is wiped.
      float r = length(vUvs - 0.5) * 2.0;
      float fog = uMist * smoothstep(1.25, 0.2, r + (fbm(vUvs * 7.0) - 0.5) * 0.7 + (1.0 - uMist) * 0.9);
      float beads = smoothstep(0.62, 0.8, n21(vUvs * 90.0)) * fog;
      c = mix(c, vec3(0.62, 0.66, 0.68) + 0.1 * beads, fog * 0.9);
      float dist = 1.0 - smoothstep(0.88, 1.0, r);
      c *= mix(0.4, 1.0, dist);
      // Old silvering: freckles and a dark bloom at the rim, and the room's window across it.
      c *= 1.0 - 0.75 * smoothstep(0.7, 0.86, fbm(vUvs * 12.0 + 3.0)) * smoothstep(0.55, 1.0, r);
      vec3 back = reflect(way, vec3(0.0, 0.0, 1.0));
      c += vec3(1.0, 0.95, 0.86) * 0.16 * smoothstep(0.1, 0.0, abs(back.x + 0.42 + back.y * 0.3)) * dist;
      c += vec3(0.8, 0.95, 1.0) * 0.5 * smoothstep(0.035, 0.0, abs(r - 0.93)) * (0.3 + 0.7 * vUvs.y);
      out_.rgb = c * 1.1;`, { uniforms: u }), [0, -0.0035, 0], [Math.PI / 2, 0, 0], flip);
    f.part('glass', flip);
    handle.userData.part = 'handle';
    f.own = { flip, u };
    f.state.seen = [];
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (!state.over) {
      state.over = true;
      f.say('turn');
      f.spring('flip', Math.PI, (v) => { o.flip.rotation.z = v; o.flip.position.y = 0.0075 + Math.sin(v) * 0.05; }, { from: 0, stiff: 60, damp: 12 });
      state.says = 'Misted over. Breathe on it';
      o.u.uMist.value = 1;
      return;
    }
    if (part === 'handle') { state.over = false; f.say('turn'); f.spring('flip', 0, (v) => { o.flip.rotation.z = v; o.flip.position.y = 0.0075 + Math.sin(Math.max(0, v)) * 0.05; }, { stiff: 60, damp: 14 }); state.says = undefined; return; }
    state.busy = true;
    if (state.seen.length === FACES.length) state.seen = [];
    const left = FACES.map((_, n) => n).filter((n) => !state.seen.includes(n));
    const n = state.seen.length ? left[Math.floor(hash(f.count * 7.7 + f.t) * left.length)] : 9;
    state.seen.push(n);
    const from = o.u.uMist.value;
    f.say('breath');
    f.run('mist', 0.7, (p) => { o.u.uMist.value = lerp(from, 1, p); }, { then: () => {
      o.u.uWas.value = o.u.uIs.value;
      o.u.uIs.value = n;
      f.say('face', n);
      f.run('mist', 1.5, (p) => { o.u.uMist.value = 1 - p; }, { then: () => { state.busy = false; state.says = FACES[n].says; f.after(0.8, () => f.run('wink', 0.34, (p) => { o.u.uWink.value = Math.sin(p * Math.PI) > 0.45 ? 1 : 0; })); } });
    } });
    state.says = 'It is trying to remember';
  },
  left(f) { const { own: o, state } = f; f.stop('mist'); state.busy = false; if (state.over) f.after(0.55, () => { if (!f.held) { state.over = false; f.spring('flip', 0, (v) => { o.flip.rotation.z = v; o.flip.position.y = 0.0075 + Math.sin(Math.max(0, v)) * 0.05; }, { stiff: 90, damp: 18 }); } }); state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x, y - s * 0.12, s * 0.19, s * 0.23);
    h.loop(x, y - s * 0.12, s * 0.16, s * 0.2);
    h.curve([[x - s * 0.03, y + s * 0.12], [x - s * 0.025, y + s * 0.38], [x + s * 0.025, y + s * 0.38], [x + s * 0.03, y + s * 0.12]]);
    h.loop(x, y - s * 0.12, s * 0.07, s * 0.09, 0, 1);
    h.dot(x - s * 0.025, y - s * 0.13, s * 0.008);
    h.line([x + s * 0.015, y - s * 0.13], [x + s * 0.035, y - s * 0.13]);
    h.line([x - s * 0.1, y - s * 0.2], [x - s * 0.04, y - s * 0.28], 1);
  },
};
