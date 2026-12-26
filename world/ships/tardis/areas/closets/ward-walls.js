// What hangs on the sick bay's walls, each made in the round: a lit glass with X-ray plates clipped to it, a case of
// what has been taken out of people, the ward's slate, a shelf to scrub from, sticks and crutches, boxes of
// specimens under glass, the charts at the feet of the beds, enamel notices.
import { THREE, showcase, block, moulded, turned, ball, hoop, rod, swept, plateOn, ticketOn, chance, gallifreyan, TAU } from './showcase.js';

const SERIF = 'Georgia, serif', HAND = '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
const text = (pen, words, x, y, size, ink, how = '600', face = SERIF, align = 'center') => { pen.fillStyle = ink; pen.font = how + ' ' + size + 'px ' + face; pen.textAlign = align; pen.textBaseline = 'middle'; pen.fillText(words, x, y); };
export function frameOf(s, of, w, h, y, deep, wide = 0.05, line = null) {
  const section = line ?? [[deep * 0.4, -wide], [deep, -wide * 0.9], [deep + 0.01, -wide * 0.62], [deep, -wide * 0.42], [deep + 0.005, -wide * 0.14], [deep - 0.012, 0.003], [0, 0.004]];
  for (const [long, x, up, a] of [[w + 2 * wide, 0, y, 0], [h + 2 * wide, w / 2, y + h / 2, Math.PI / 2], [w + 2 * wide, 0, y + h, Math.PI], [h + 2 * wide, -w / 2, y + h / 2, -Math.PI / 2]]) s.put(of, moulded(section, long), [x, up, 0], [0, 0, a]);
}
const screw = (s, x, y, z, r = 0.009) => s.put('brass', turned([[r, 0], [r * 0.85, r * 0.45], [0, r * 0.65]], 12), [x, y, z], [Math.PI / 2, 0, 0]);

///////////////
// The X-rays
///////////////

// Five plates: a chest with two hearts in it, a hand that will not take its ring off, a stomach with a key, a tin
// dog, and a watch where there ought to be somebody.
function drawPlates(pen, W, H) {
  const w = W / 5;
  const bone = (points, wide, a = 0.7) => { for (const [k, q] of [[1.5, 0.22], [1, 0.4], [0.45, 0.4]]) { pen.strokeStyle = 'rgba(214,236,250,' + a * q + ')'; pen.lineWidth = wide * k; pen.lineCap = 'round'; pen.lineJoin = 'round'; pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); } };
  const cloud = (x, y, r, a, ink = '190,220,240') => { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(' + ink + ',' + a + ')'); g.addColorStop(1, 'rgba(' + ink + ',0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); };
  for (let k = 0; k < 5; k += 1) {
    pen.save(); pen.beginPath(); pen.rect(k * w, 0, w, H); pen.clip(); pen.translate(k * w, 0);
    pen.fillStyle = '#0B1A2A'; pen.fillRect(0, 0, w, H);
    const c = w / 2;
    if (k === 0) {
      cloud(c, H * 0.5, w * 0.56, 0.34); for (const s of [-1, 1]) { pen.fillStyle = 'rgba(4,12,22,0.55)'; pen.beginPath(); pen.ellipse(c + s * w * 0.2, H * 0.47, w * 0.14, H * 0.27, s * 0.1, 0, TAU); pen.fill(); }
      for (let i = 0; i < 9; i += 1) for (const s of [-1, 1]) { const y = H * (0.2 + i * 0.066), r = w * (0.2 + 0.19 * Math.sin((i + 1.5) / 7)); bone(Array.from({ length: 12 }, (_, j) => { const a = (j / 11) * 2.7 - 0.25; return [c + s * (w * 0.03 + r * Math.sin(a)), y + H * 0.1 * (1 - Math.cos(a)) * 0.6]; }), w * 0.019, 0.6); }
      for (let i = 0; i < 15; i += 1) { pen.fillStyle = 'rgba(214,236,250,0.32)'; pen.fillRect(c - w * 0.032, H * (0.1 + i * 0.056), w * 0.064, H * 0.036); }
      for (const s of [-1, 1]) { bone([[c + s * w * 0.04, H * 0.17], [c + s * w * 0.2, H * 0.135], [c + s * w * 0.4, H * 0.165]], w * 0.034); cloud(c + s * w * 0.105, H * 0.5, w * 0.17, 0.72); cloud(c + s * w * 0.085, H * 0.53, w * 0.1, 0.5); }   // one each side
    } else if (k === 1) {
      cloud(c, H * 0.62, w * 0.4, 0.2);
      for (let f = 0; f < 5; f += 1) { const a = -1.05 + f * 0.36 + (f ? 0.12 : -0.35), long = [0.34, 0.5, 0.56, 0.52, 0.4][f] * H; let [x, y] = [c + (f - 2) * w * 0.07, H * 0.68]; bone([[x, y + H * 0.02], [x + Math.sin(a) * long * 0.4, y - Math.cos(a) * long * 0.4]], w * 0.036); let at = 0.44; for (const l of [0.26, 0.17, 0.12]) { bone([[x + Math.sin(a) * long * at, y - Math.cos(a) * long * at], [x + Math.sin(a) * long * (at + l - 0.03), y - Math.cos(a) * long * (at + l - 0.03)]], w * 0.03); if (f === 3 && at < 0.5) { pen.strokeStyle = '#FFFFFF'; pen.lineWidth = w * 0.02; pen.beginPath(); pen.moveTo(x + Math.sin(a) * long * 0.55 - w * 0.045, y - Math.cos(a) * long * 0.55); pen.lineTo(x + Math.sin(a) * long * 0.55 + w * 0.045, y - Math.cos(a) * long * 0.55 + w * 0.02); pen.stroke(); } at += l + 0.02; } }
      for (let i = 0; i < 8; i += 1) { pen.fillStyle = 'rgba(214,236,250,0.4)'; pen.beginPath(); pen.ellipse(c + (i % 4 - 1.5) * w * 0.07, H * (0.72 + Math.floor(i / 4) * 0.045), w * 0.034, H * 0.02, i, 0, TAU); pen.fill(); }
      bone([[c - w * 0.07, H * 0.82], [c - w * 0.08, H * 1.02]], w * 0.06); bone([[c + w * 0.08, H * 0.82], [c + w * 0.09, H * 1.02]], w * 0.05);
    } else if (k === 2) {
      cloud(c, H * 0.45, w * 0.55, 0.34); for (let i = 0; i < 12; i += 1) { pen.fillStyle = 'rgba(214,236,250,0.4)'; pen.fillRect(c - w * 0.05, H * (0.03 + i * 0.06), w * 0.1, H * 0.04); }
      for (const s of [-1, 1]) { bone(Array.from({ length: 10 }, (_, j) => { const a = (j / 9) * 2.8; return [c + s * (w * 0.08 + w * 0.32 * Math.sin(a)), H * (0.68 + 0.2 * (j / 9))]; }), w * 0.05, 0.6); }
      pen.save(); pen.translate(c + w * 0.17, H * 0.42); pen.rotate(0.6); pen.strokeStyle = '#FFFFFF'; pen.fillStyle = '#FFFFFF'; pen.lineWidth = w * 0.03; pen.beginPath(); pen.arc(0, 0, w * 0.06, 0, TAU); pen.stroke(); pen.fillRect(w * 0.055, -w * 0.014, w * 0.22, w * 0.028); pen.fillRect(w * 0.2, 0, w * 0.025, w * 0.065); pen.fillRect(w * 0.245, 0, w * 0.025, w * 0.05); pen.restore();
    } else if (k === 3) {
      cloud(c, H * 0.52, w * 0.5, 0.16);
      const line = (list, wide = 5, a = 0.85) => { pen.strokeStyle = 'rgba(226,242,252,' + a + ')'; pen.lineWidth = wide; pen.beginPath(); list.forEach(([x, y], i) => (i ? pen.lineTo(x * w, y * H) : pen.moveTo(x * w, y * H))); pen.stroke(); };
      line([[0.2, 0.74], [0.2, 0.46], [0.84, 0.46], [0.84, 0.74], [0.2, 0.74]], 7); line([[0.14, 0.45], [0.12, 0.3], [0.2, 0.24], [0.42, 0.24], [0.44, 0.45], [0.14, 0.45]], 7); line([[0.28, 0.23], [0.25, 0.14]], 5); line([[0.36, 0.23], [0.39, 0.14]], 5); line([[0.84, 0.48], [0.94, 0.36]], 6); line([[0.1, 0.4], [0.04, 0.42]], 6);
      for (let i = 0; i < 16; i += 1) { const [x, y] = [0.25 + (i % 6) * 0.1, 0.51 + Math.floor(i / 6) * 0.075]; line([[x, y], [x + 0.07, y], [x + 0.07, y + 0.045], [x, y + 0.045], [x, y]], 2, 0.6); }
      for (let i = 0; i < 4; i += 1) { pen.beginPath(); pen.arc((0.28 + i * 0.16) * w, 0.77 * H, w * 0.05, 0, TAU); pen.strokeStyle = 'rgba(226,242,252,0.85)'; pen.lineWidth = 6; pen.stroke(); }
      pen.fillStyle = '#FFFFFF'; pen.beginPath(); pen.arc(0.24 * w, 0.32 * H, 9, 0, TAU); pen.fill(); pen.beginPath(); pen.ellipse(0.52 * w, 0.61 * H, w * 0.05, H * 0.03, 0, 0, TAU); pen.fill();
    } else {
      cloud(c, H * 0.46, w * 0.5, 0.2); pen.strokeStyle = 'rgba(240,248,254,0.95)'; pen.lineWidth = 9; pen.beginPath(); pen.arc(c, H * 0.5, w * 0.31, 0, TAU); pen.stroke(); pen.lineWidth = 6; pen.beginPath(); pen.arc(c, H * 0.5 - w * 0.4, w * 0.075, 0, TAU); pen.stroke();
      [[0.1, 0.06, 0.13, 13], [-0.12, -0.05, 0.1, 11], [0.02, -0.16, 0.07, 9], [-0.05, 0.15, 0.08, 10]].forEach(([x, y, r, n]) => { pen.lineWidth = 3; pen.beginPath(); for (let i = 0; i <= n * 4; i += 1) { const a = (i / (n * 4)) * TAU, q = r * w * (i % 4 < 2 ? 1 : 0.86); pen.lineTo(c + x * w + Math.cos(a) * q, H * 0.5 + y * w + Math.sin(a) * q); } pen.stroke(); });
      gallifreyan(pen, c, H * 0.5, w * 0.25, 'rgba(226,242,252,0.5)', 6);
    }
    for (let i = 0; i < 26; i += 1) { pen.fillStyle = 'rgba(255,255,255,0.05)'; pen.fillRect(chance(i + k * 40) * w, chance(i * 3 + k) * H, 1, 30 + 80 * chance(i * 7)); }
    pen.fillStyle = 'rgba(3,8,14,0.75)'; pen.fillRect(w * 0.05, H * 0.925, w * 0.9, H * 0.055); text(pen, ['Both present', 'Ring: no', 'Key: ours', 'Good dog', 'Do NOT open'][k], c, H * 0.953, H * 0.04, '#E8F4FC', 'italic 600');
    pen.restore();
  }
}
export function lightbox(parent, at, turn) {
  const [w, h] = [1.72, 0.62];
  const s = showcase(parent, { name: 'sickbay-xrays', at, turn, low: [-w / 2, 0, 0], high: [w / 2, h, 0.02], sky: '#39404A', bounce: '#1E2026', power: 0.6, fill: 0.7, key: [0.3, 1.6, 1.8] });
  s.sheet(1600, 640, drawPlates);
  s.put({ color: '#BBD6E8', glow: 0.7, rough: 0.2 }, new THREE.PlaneGeometry(w, h), [0, h / 2, 0.03]);
  for (let k = 0; k < 6; k += 1) s.put({ color: '#E8F6FF', glow: 0.5 }, new THREE.PlaneGeometry(0.05, h), [-w / 2 + (k + 0.5) * (w / 6), h / 2, 0.0303]);   // the tubes behind the glass
  const enamel = { color: '#D8CFB8', rough: 0.2 };
  frameOf(s, enamel, w, h, 0, 0.075, 0.055);
  s.put(enamel, block(w + 0.11, 0.05, 0.09, 0.012), [0, h + 0.07, 0.045]);
  s.put('steel', block(w, 0.02, 0.016, 0.004), [0, h - 0.025, 0.072]);
  for (const x of [-1, 1]) for (const y of [-0.03, h + 0.03]) screw(s, x * (w / 2 + 0.03), y, 0.084);
  for (let k = 0; k < 5; k += 1) {
    const x = (k - 2) * 0.334 + 0.012 * (chance(k) - 0.5), lean = (chance(k * 5) - 0.5) * 0.07;
    const film = new THREE.PlaneGeometry(0.318, 0.555, 8, 8), p = film.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const v = 0.5 - p.getY(i) / 0.555; p.setZ(i, 0.03 * v * v * (0.5 + chance(k * 3)) + 0.004 * Math.sin(p.getX(i) * 14 + k)); }
    film.computeVertexNormals();
    s.print([k / 5 + 0.002, 0, (k + 1) / 5 - 0.002, 1], film, [x, h - 0.31, 0.05], [0, 0, lean], 1, { rough: 0.14, glow: 1.5 });
    for (const e of [-0.09, 0.09]) { s.put('silver', block(0.03, 0.036, 0.014, 0.004), [x + e, h - 0.033, 0.078]); s.put('silver', ball(0.007, 10), [x + e, h - 0.03, 0.087]); }
  }
  s.lamp([0, h * 0.5, 0.3], '#A8D4F0', 1.0, 1.2);
  // Its switch, and the flex that hangs from it.
  s.put('ebony', turned([[0.03, 0], [0.03, 0.012], [0.022, 0.022], [0, 0.023]], 22), [w / 2 + 0.13, 0.1, 0], [Math.PI / 2, 0, 0]);
  s.put('brass', turned([[0.006, 0], [0.008, 0.016], [0, 0.02]], 10), [w / 2 + 0.13, 0.1, 0.02], [1.1, 0, 0]);
  s.put({ color: '#2A2018', rough: 0.7 }, swept([[w / 2 + 0.05, 0.06, 0.03], [w / 2 + 0.08, 0.02, 0.012], [w / 2 + 0.12, 0.04, 0.008], [w / 2 + 0.13, 0.075, 0.006]], 0.006, 14, 6));
  s.done();
}

///////////////
// What was taken out
///////////////

const REMOVED = ['A marble.|Not his', 'Half a|crown', 'Bullet,|silver', 'Fuse,|13 amp', 'Small star', 'One of|the spiders', 'Tooth,|whose?', 'Jelly baby|(orange)', 'Splinter|of the True Oar', 'Cog', 'Nothing.|Still there', 'Spoon', 'A tune', 'Button', 'Map', 'Seed'];
export function removed(parent, at, turn, time) {
  const [w, h, d] = [1.34, 0.86, 0.13];
  const s = showcase(parent, { name: 'sickbay-removed', at, turn, low: [-w / 2, 0, 0.012], high: [w / 2, h, d], boards: [0.27, 0.55, h], power: 0.8, fill: 0.7, key: [-0.4, 1.7, 1.5], time });
  s.sheet(1024, 420, (pen) => { plateOn(pen, 0, 0, 1024, 118, 'TAKEN OUT OF PATIENTS', 'ASK BEFORE TAKING IT BACK'); REMOVED.forEach((words, k) => ticketOn(pen, (k % 6) * 170, 124 + Math.floor(k / 6) * 98, 165, 92, k, words)); });
  s.put({ color: '#16382E', rough: 0.95, kind: 3 }, new THREE.PlaneGeometry(w, h), [0, h / 2, 0.012]);
  for (const x of [-1, 1]) s.put('mahogany', block(0.024, h, d, 0.004), [x * (w / 2 + 0.012), h / 2, d / 2]);
  frameOf(s, 'mahogany', w, h, 0, d, 0.05);
  s.put('mahogany', moulded([[d - 0.01, 0], [d + 0.03, 0.004], [d + 0.04, 0.026], [d, 0.044], [0.02, 0.052]], w + 0.16), [0, h + 0.046, 0]);
  s.put('brass', block(0.74, 0.084, 0.008, 0.003), [0, -0.1, 0.02]);
  s.print([0, 0, 1, 118 / 420], new THREE.PlaneGeometry(0.72, 0.074), [0, -0.1, 0.0245], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  for (const y of [0.28, 0.56]) { s.put('mahogany', block(w, 0.016, d - 0.016, 0.004), [0, y - 0.008, d / 2 - 0.004]); s.put('brass', block(w, 0.005, 0.005, 0.0015), [0, y - 0.006, d - 0.008]); }
  const things = [
    (x, y, z) => { s.put({ color: '#2A8AC8', glow: 0.25, rough: 0.04 }, ball(0.024, 20), [x, y + 0.026, z]); s.put({ color: '#F4FAFF', glow: 0.4, rough: 0.04 }, hoop(0.013, 0.004, 18, 6), [x, y + 0.026, z], [0.6, 0.4, 0]); },
    (x, y, z) => { for (const e of [0, 1]) s.put('silver', turned([[0, -0.0018], [0.021, -0.0018], [0.0225, 0], [0.021, 0.0018], [0, 0.0018]], 26), [x - 0.014 + e * 0.03, y + 0.024 - e * 0.006, z + e * 0.014], [Math.PI / 2 - 0.25 - e * 0.3, 0, e * 0.4]); },
    (x, y, z) => { s.put('silver', turned([[0.009, 0], [0.0095, 0.018], [0.0075, 0.032], [0.003, 0.043], [0, 0.045]], 18), [x, y, z]); s.put('copper', turned([[0.0095, 0], [0.0102, 0.002], [0.0095, 0.004]], 18), [x, y + 0.006, z]); },
    (x, y, z) => { s.glass(turned([[0.0075, 0], [0.0075, 0.04]], 14), [x - 0.02, y + 0.01, z], [0, 0, Math.PI / 2 + 0.0], 1, '#D8E8F0', 1); for (const e of [-0.021, 0.021]) s.put('brass', turned([[0.0085, -0.006], [0.0085, 0.006]], 14), [x - 0.02 + e - 0.02, y + 0.01, z], [0, 0, Math.PI / 2]); },
    (x, y, z) => { s.put({ color: '#FFE8A8', glow: 2.6 }, ball(0.012, 14), [x, y + 0.05, z]); for (let i = 0; i < 9; i += 1) { const a = i * 2.4, b = Math.acos(1 - (2 * (i + 0.5)) / 9); s.put({ color: '#FFD070', glow: 1.7 }, new THREE.ConeGeometry(0.003, 0.03, 4), [x + Math.sin(b) * Math.cos(a) * 0.02, y + 0.05 + Math.cos(b) * 0.02, z + Math.sin(b) * Math.sin(a) * 0.02], [Math.sin(a) * b, 0, -Math.cos(a) * b]); } s.lamp([x, y + 0.05, z + 0.01], '#FFD890', 1.4, 0.34); },
    (x, y, z) => { s.put('steel', ball(0.013, 14), [x, y + 0.016, z], [0, 0, 0], [1, 0.7, 1.25]); s.put('brass', ball(0.007, 10), [x, y + 0.016, z + 0.018]); for (let i = 0; i < 8; i += 1) { const e = i % 2 ? 1 : -1, a = (Math.floor(i / 2) - 1.5) * 0.45; s.put('steel', swept([[x + e * 0.01, y + 0.017, z + a * 0.02], [x + e * 0.028, y + 0.031, z + a * 0.045], [x + e * 0.042, y, z + a * 0.07]], 0.0016, 7, 5)); } },
    (x, y, z) => { s.put({ color: '#EFE6D0', rough: 0.2 }, turned([[0, 0.0], [0.011, 0.004], [0.0125, 0.014], [0.0095, 0.024], [0.012, 0.03], [0.008, 0.034], [0, 0.031]], 16), [x, y + 0.014, z]); for (const e of [-1, 1]) s.put({ color: '#E0D2B0', rough: 0.35 }, swept([[x + e * 0.006, y + 0.018, z], [x + e * 0.009, y + 0.006, z], [x + e * 0.004, y - 0.0, z + 0.002]], 0.004, 6, 7)); },
    (x, y, z) => { const c = { color: '#F08A1E', rough: 0.55 }; s.put(c, turned([[0, 0], [0.012, 0.002], [0.0135, 0.014], [0.01, 0.026], [0.0115, 0.036], [0.007, 0.046], [0, 0.048]], 18), [x, y, z], [0, 0, 0], [1, 1, 0.7]); for (const e of [-1, 1]) { s.put(c, ball(0.005, 8), [x + e * 0.012, y + 0.023, z + 0.002]); s.put(c, ball(0.006, 8), [x + e * 0.006, y + 0.003, z + 0.006]); } },
    (x, y, z) => { s.put('walnut', new THREE.ConeGeometry(0.004, 0.11, 6), [x, y + 0.03, z], [0, 0, 1.15]); s.put('gold', hoop(0.0048, 0.0014, 12, 5), [x + 0.02, y + 0.021, z], [0, Math.PI / 2 - 0.4, 0]); },
    (x, y, z) => { const t = new THREE.Shape(); for (let i = 0; i < 48; i += 1) { const a = (i / 48) * TAU, r = i % 4 < 2 ? 0.03 : 0.024; t[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } t.holes.push(new THREE.Path().absarc(0, 0, 0.009, 0, TAU, true)); s.put('brass', new THREE.ExtrudeGeometry(t, { depth: 0.006, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 }), [x, y + 0.031, z - 0.012], [-0.2, 0, 0.1]); },
    () => {},
    (x, y, z) => { s.put('silver', swept([[x - 0.055, y + 0.012, z], [x, y + 0.02, z], [x + 0.03, y + 0.012, z]], 0.0028, 9, 7)); s.put('silver', new THREE.SphereGeometry(0.017, 16, 6, 0, TAU, 0, Math.PI / 2), [x + 0.045, y + 0.018, z], [Math.PI, 0, 0], [1.4, 0.45, 1]); },
    (x, y, z) => { for (const [e, up] of [[0, 0.02], [0.022, 0.028]]) { s.put({ color: '#8CF0C8', glow: 1.0 }, ball(0.007, 10), [x + e, y + up, z], [0, 0, 0.4], [1.3, 0.9, 0.9]); s.put({ color: '#8CF0C8', glow: 1.0 }, rod(0.0014, 0.036, 6), [x + e + 0.007, y + up + 0.02, z]); } s.put({ color: '#8CF0C8', glow: 1.0 }, block(0.025, 0.005, 0.0025, 0.0006), [x + 0.018, y + 0.062, z], [0, 0, 0.3]); s.lamp([x + 0.01, y + 0.04, z], '#8CF0C8', 0.6, 0.24); },
    (x, y, z) => { s.put({ color: '#F0E6D0', rough: 0.25 }, turned([[0.0, 0.001], [0.006, 0.001], [0.01, 0.004], [0.017, 0.0045], [0.0195, 0.002], [0.018, -0.001], [0, -0.001]], 26), [x, y + 0.02, z], [Math.PI / 2 - 0.35, 0, 0]); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.put('ebony', ball(0.0021, 7), [x + a * 0.0036, y + 0.02 + b * 0.0036, z + 0.0035]); },
  ];
  // Each stands on a small ebony foot under its own bell of glass, or in a jar, or on a card.
  things.forEach((draw, k) => {
    const row = Math.floor(k / 5), many = row === 2 ? 4 : 5, x = ((k % 5) - (many - 1) / 2) * (w / many) * 0.96, y = [0.56, 0.28, 0][row], z = 0.062;
    s.put('ebony', turned([[0.05, 0], [0.052, 0.006], [0.044, 0.014], [0.0465, 0.02], [0, 0.02]], 26), [x, y, z]);
    s.put('brass', hoop(0.0475, 0.002, 28, 5), [x, y + 0.017, z], [Math.PI / 2, 0, 0]);
    s.in([x, y + 0.021, z], [0, 0, 0], () => draw(0, 0, 0), 1.5);
    const tall = 0.148 + 0.03 * chance(k * 3);
    s.glass(turned([[0.0445, 0], [0.0445, tall * 0.62], [0.041, tall * 0.8], [0.029, tall * 0.94], [0.011, tall], [0, tall]], 28), [x, y + 0.02, z], [0, 0, 0], 1, '#D8E8EC', 0.35);
    s.glass(ball(0.0075, 12), [x, y + 0.026 + tall, z], [0, 0, 0], 1, '#D8E8EC', 1);
    s.print([((k % 6) * 170) / 1024, (124 + Math.floor(k / 6) * 98) / 420, ((k % 6) * 170 + 165) / 1024, (216 + Math.floor(k / 6) * 98) / 420], new THREE.PlaneGeometry(0.1, 0.055), [x, y + (row === 2 ? 0.012 : -0.022), 0.1235], [-0.12, 0, 0.04 * (chance(k * 7) - 0.5)]);
    s.foot(x, y, z, 0.07);
  });
  for (const y of [0.262, 0.542, 0.848]) for (const x of [-0.33, 0.33]) { s.put({ color: '#FFD49A', glow: 1.6 }, rod(0.004, 0.44, 8), [x, y - 0.003, 0.026], [0, 0, Math.PI / 2]); s.lamp([x, y - 0.03, 0.07], '#FFC98C', 1.3, 0.5); }
  s.pane(w, h, [0, h / 2, d - 0.004]);
  s.done();
}

///////////////
// Boards
///////////////

export function slate(parent, at, turn) {
  const [w, h] = [1.14, 0.8];
  const s = showcase(parent, { name: 'sickbay-slate', at, turn, power: 0.75, fill: 0.5, key: [-0.8, 0.6, 1.0], low: [-w / 2, 0, 0], high: [w / 2, h, 0.01] });
  s.sheet(1140, 800, (pen, W, H) => {
    pen.fillStyle = '#1C2422'; pen.fillRect(0, 0, W, H);
    for (let k = 0; k < 60; k += 1) { const [x, y, r] = [chance(k) * W, chance(k * 3) * H, 60 + 160 * chance(k * 7)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(190,200,196,0.07)'); g.addColorStop(1, 'rgba(190,200,196,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
    const chalk = (words, x, y, size, ink = 'rgba(236,240,232,0.92)') => text(pen, words, x, y, size, ink, '600', HAND, 'left');
    chalk('BED', 40, 56, 40, 'rgba(240,214,140,0.95)'); chalk('WHO', 170, 56, 40, 'rgba(240,214,140,0.95)'); chalk('WHAT', 560, 56, 40, 'rgba(240,214,140,0.95)');
    pen.strokeStyle = 'rgba(236,240,232,0.6)'; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(30, 90); pen.lineTo(W - 30, 96); pen.stroke();
    [['1', 'The Doctor', 'says he is fine'], ['1', 'The Doctor', 'is not fine'], ['2', 'guest', 'hiccups (tuesday)'], ['3', 'moved', 'the bed, not him'], ['tank', 'Twig', 'growing. sing to it']].forEach(([a, b, c], k) => { const y = 148 + k * 88; chalk(a, 46, y, 42); chalk(b, 170, y + 3, 42); chalk(c, 560, y, 40); if (k === 0) { pen.strokeStyle = 'rgba(236,240,232,0.85)'; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(552, y + 4); pen.lineTo(860, y - 6); pen.stroke(); } });
    chalk('Hearts: 2 in, 2 out', 60, 640, 46, 'rgba(240,170,150,0.95)'); chalk('NO MORE BANANAS', 560, 640, 46, 'rgba(240,214,140,0.95)');
    pen.strokeStyle = 'rgba(150,220,190,0.8)'; pen.lineWidth = 4; pen.beginPath(); for (let x = 60; x < W - 60; x += 4) { const q = ((x - 60) % 190) / 190; pen.lineTo(x, 730 - (Math.exp(-(((q - 0.3) / 0.03) ** 2)) + 0.8 * Math.exp(-(((q - 0.46) / 0.03) ** 2))) * 52 + 14 * Math.exp(-(((q - 0.36) / 0.02) ** 2))); } pen.stroke();
  });
  s.put({ color: '#101614', rough: 0.8 }, block(w, h, 0.016, 0.003), [0, h / 2, 0.008]);
  s.print([0, 0, 1, 1], new THREE.PlaneGeometry(w, h), [0, h / 2, 0.0165], [0, 0, 0], 1, { rough: 0.85, glow: 0.12 });
  frameOf(s, 'walnut', w, h, 0, 0.03, 0.055);
  for (const x of [-1, 1]) for (const y of [0, 1]) { s.put('brass', block(0.075, 0.075, 0.006, 0.002), [x * (w / 2 + 0.018), y * h + (y ? 0.018 : -0.018), 0.036]); screw(s, x * (w / 2 + 0.018), y * h + (y ? 0.018 : -0.018), 0.038); }
  // The ledge, chalks worn to different lengths, a duster.
  s.put('walnut', block(w + 0.06, 0.018, 0.08, 0.005), [0, -0.062, 0.045]); s.put('walnut', block(w + 0.06, 0.022, 0.01, 0.003), [0, -0.048, 0.082]);
  ['#F0EEE4', '#F0D88C', '#F0EEE4', '#E8A898', '#9CD8BC'].forEach((ink, k) => s.put({ color: ink, rough: 0.95 }, turned([[0.004, 0], [0.0055, 0.002], [0.0055, 0.03 + 0.04 * chance(k * 3)], [0.003, 0.034 + 0.04 * chance(k * 3)]], 10), [-0.42 + k * 0.09, -0.047, 0.05], [0, 0.4 * (chance(k) - 0.5), -Math.PI / 2]));
  s.put('walnut', block(0.13, 0.018, 0.045, 0.006), [0.36, -0.022, 0.048], [0, 0.15, 0]); s.put({ color: '#8A8478', rough: 1 }, block(0.128, 0.02, 0.043, 0.006), [0.36, -0.042, 0.048], [0, 0.15, 0]);
  s.done();
}

// Enamel, pressed out of iron, its corners chipped round the screws.
export function enamel(parent, name, at, turn, [w, h], [ground, ink], lines) {
  const s = showcase(parent, { name, at, turn, power: 0.75, key: [0.3, 0.9, 1.4], lamps: 1 });
  s.sheet(720, Math.round((720 * h) / w), (pen, a, b) => {
    pen.fillStyle = ground; pen.fillRect(0, 0, a, b);
    for (let i = 0; i < 30; i += 1) { const [x, y, r] = [chance(i) * a, chance(i * 3) * b, 30 + 120 * chance(i * 7)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(110,60,20,0.11)'); g.addColorStop(1, 'rgba(110,60,20,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
    pen.strokeStyle = ink; pen.lineWidth = 8; pen.strokeRect(22, 22, a - 44, b - 44);
    const total = lines.reduce((n, [, size]) => n + size, 0); let y = 36;
    for (const [words, size, slant] of lines) { const tall = ((b - 72) * size) / total; let px = tall * 0.74; do { pen.font = (slant ? 'italic 600 ' : '700 ') + px + 'px ' + (slant ? SERIF : '"Gill Sans", "Trebuchet MS", sans-serif'); px *= 0.95; } while ((pen.measureText(words)?.width ?? 0) > a - 90 && px > 8); pen.fillStyle = ink; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(words, a / 2, y + tall / 2); y += tall; }
    for (const [x, q] of [[36, 36], [a - 36, 36], [36, b - 36], [a - 36, b - 36]]) for (let i = 0; i < 10; i += 1) { const t = chance(i + x + q) * TAU, r = 16 * chance(i * 5 + x); pen.fillStyle = i % 3 ? '#1E1410' : '#7A3A18'; pen.beginPath(); pen.arc(x + Math.cos(t) * r, q + Math.sin(t) * r, 3 + 7 * chance(i * 3 + q), 0, TAU); pen.fill(); }
  });
  const face = new THREE.PlaneGeometry(w, h, 12, 8), p = face.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const e = Math.min(w / 2 - Math.abs(p.getX(i)), h / 2 - Math.abs(p.getY(i))); p.setZ(i, 0.012 + (e < 0.001 ? -0.009 : 0) + 0.006 * Math.cos((p.getX(i) / w) * 3)); }
  face.computeVertexNormals();
  s.print([0, 0, 1, 1], face, [0, 0, 0.002], [0, 0, 0.008], 1, { rough: 0.15 });
  for (const x of [-1, 1]) for (const y of [-1, 1]) screw(s, x * (w / 2 - 0.034), y * (h / 2 - 0.034), 0.014, 0.01);
  s.done();
}

///////////////
// Over the sink, and by the stair
///////////////

export function scrubShelf(parent, at, turn) {
  const w = 1.5;
  const s = showcase(parent, { name: 'sickbay-scrub', at, turn, power: 0.7, fill: 0.4, key: [0, -0.35, 0.5] });
  s.sheet(512, 128, (pen) => ['Soap, soft', 'Soap, hard', 'Iodine', 'Ouch', 'Not gin', 'Gin', 'Lint', 'Leeches|(resting)'].forEach((words, k) => ticketOn(pen, (k % 4) * 128, Math.floor(k / 4) * 64, 124, 60, k, words)));
  const card = (k) => [((k % 4) * 128) / 512, (Math.floor(k / 4) * 64) / 128, ((k % 4) * 128 + 124) / 512, (Math.floor(k / 4) * 64 + 60) / 128];
  s.put('marble', block(w, 0.026, 0.19, 0.008), [0, 0, 0.1]);
  for (const x of [-0.62, 0, 0.62]) { s.put('brass', swept([[x, -0.2, 0.004], [x, -0.1, 0.03], [x, -0.03, 0.12], [x, -0.015, 0.17]], 0.0085, 14, 8)); s.put('brass', block(0.03, 0.24, 0.01, 0.003), [x, -0.12, 0.006]); s.put('brass', hoop(0.032, 0.005, 20, 6), [x, -0.09, 0.03], [0, Math.PI / 2, 0]); }
  s.rail(-w / 2 + 0.02, w / 2 - 0.02, 0.013, 0.186, 0.15, 0.036);
  // Two winchesters, two poison bottles with ribs one can feel in the dark, a jar of lint, a jar of leeches.
  const bottle = (x, r, tall, ink, k, full = 0.7, ribs = 0) => {
    const line = [[r * 0.92, 0], [r, 0.005], [r, tall * 0.62], [r * 0.86, tall * 0.7], [r * 0.42, tall * 0.78], [r * 0.38, tall * 0.92], [r * 0.5, tall * 0.94], [r * 0.48, tall]];
    s.glass(turned(line, 26), [x, 0.013, 0.1], [0, 0, 0], 1, ink, 0.5);
    s.put({ color: ink, glow: 0.16, rough: 0.1 }, turned([[0, 0.004], [r * 0.93, 0.005], [r * 0.93, tall * 0.62 * full], [0, tall * 0.62 * full]], 22), [x, 0.013, 0.1]);
    if (ribs) for (let i = 0; i < ribs; i += 1) { const a = (i / ribs) * TAU; s.glass(new THREE.CylinderGeometry(0.0022, 0.0022, tall * 0.55, 6), [x + Math.cos(a) * r, 0.013 + tall * 0.33, 0.1 + Math.sin(a) * r], [0, 0, 0], 1, ink, 1); }
    s.glass(turned([[0, tall - 0.004], [r * 0.34, tall], [r * 0.6, tall + 0.012], [r * 0.6, tall + 0.022], [0, tall + 0.03]], 22), [x, 0.013, 0.1], [0, 0, 0], 1, '#E8F0F0', 1);
    s.print(card(k), new THREE.CylinderGeometry(r + 0.001, r + 0.001, tall * 0.26, 14, 1, true, -0.75, 1.5), [x, 0.013 + tall * 0.34, 0.1], [0, 0, 0], 1, { rough: 0.7 });
    s.foot(x, 0.013, 0.1, r * 1.4);
  };
  bottle(-0.66, 0.045, 0.24, '#8A5418', 2); bottle(-0.54, 0.036, 0.17, '#1E5AB0', 3, 0.8, 14); bottle(-0.44, 0.03, 0.14, '#1E7A4A', 4, 0.5, 12); bottle(-0.355, 0.034, 0.19, '#D8E8E0', 5, 0.3);
  const jar = (x, r, tall, k) => { s.glass(turned([[r, 0], [r, tall]], 28), [x, 0.013, 0.1], [0, 0, 0], 1, '#DCECEC', 0.4); s.put('silver', turned([[r * 1.03, tall], [r * 1.05, tall + 0.012], [r * 0.6, tall + 0.03], [0.012, tall + 0.036], [0.014, tall + 0.05], [0, tall + 0.056]], 28), [x, 0.013, 0.1]); s.print(card(k), new THREE.CylinderGeometry(r + 0.001, r + 0.001, 0.05, 14, 1, true, -0.6, 1.2), [x, 0.013 + tall * 0.4, 0.1]); s.foot(x, 0.013, 0.1, r * 1.4); };
  jar(-0.2, 0.052, 0.14, 6); for (let i = 0; i < 9; i += 1) s.put({ color: '#F0ECE0', rough: 1 }, ball(0.02 + 0.008 * chance(i), 9), [-0.2 + (chance(i * 3) - 0.5) * 0.05, 0.035 + i * 0.0115, 0.1 + (chance(i * 5) - 0.5) * 0.05]);
  jar(-0.05, 0.05, 0.13, 7); s.put({ color: '#A8C8B8', glow: 0.12, rough: 0.05 }, turned([[0, 0.003], [0.047, 0.004], [0.047, 0.085], [0, 0.085]], 24), [-0.05, 0.013, 0.1]); for (let i = 0; i < 3; i += 1) s.put({ color: '#1A0E0A', rough: 0.2 }, swept([[-0.075 + i * 0.02, 0.03 + i * 0.02, 0.148], [-0.05 + i * 0.012, 0.05 + i * 0.012, 0.15], [-0.03 + i * 0.01, 0.035 + i * 0.016, 0.146]], 0.0042, 9, 7));
  // Bandages rolled, a kidney dish, a pot of brushes, and a rubber duck in a mask.
  for (const [x, y, k] of [[0.08, 0, 0], [0.135, 0, 1], [0.107, 0.045, 2]]) { s.put({ color: '#E4DAC2', rough: 1 }, turned([[0.003, 0], [0.026, 0], [0.027, 0.004], [0.027, 0.056], [0.026, 0.06], [0.018, 0.057], [0.012, 0.06], [0.003, 0.056]], 20), [x, 0.041 + y, 0.13], [-Math.PI / 2, 0, 0]); s.put({ color: '#B8A888', rough: 1 }, hoop(0.018, 0.0008, 18, 4), [x, 0.041 + y, 0.1315]); s.put({ color: '#B8A888', rough: 1 }, hoop(0.011, 0.0008, 14, 4), [x, 0.041 + y, 0.1315]); }
  s.put('silver', new THREE.SphereGeometry(0.075, 22, 8, 0, TAU, Math.PI * 0.55, Math.PI * 0.45), [0.29, 0.06, 0.1], [0, 0, 0], [1.25, 0.6, 0.75]); s.put('silver', hoop(0.0745, 0.003, 30, 6), [0.29, 0.0535, 0.1], [Math.PI / 2, 0, 0], [1.25, 0.75, 1]);
  s.put({ color: '#E8E0CC', rough: 0.1 }, turned([[0.038, 0], [0.042, 0.006], [0.042, 0.1], [0.038, 0.1], [0.037, 0.01], [0, 0.008]], 26), [0.46, 0.013, 0.1]);
  for (let i = 0; i < 5; i += 1) { const a = i * 1.3, q = 0.022, t = [0.2 * Math.cos(a), 0.2 * Math.sin(a)]; s.put(['walnut', 'brass', 'walnut', 'silver', 'mahogany'][i], swept([[0.46 + Math.cos(a) * q * 0.4, 0.04, 0.1 + Math.sin(a) * q * 0.4], [0.46 + Math.cos(a) * q + t[0] * 0.1, 0.13, 0.1 + Math.sin(a) * q], [0.46 + Math.cos(a) * q * 2, 0.18 + 0.02 * chance(i), 0.1 + Math.sin(a) * q * 1.6]], 0.0042, 6, 7)); s.put({ color: '#D8C8A0', rough: 1 }, turned([[0.006, 0], [0.011, 0.012], [0.011, 0.032], [0, 0.034]], 12), [0.46 + Math.cos(a) * q * 2, 0.175 + 0.02 * chance(i), 0.1 + Math.sin(a) * q * 1.6]); }
  const y = { color: '#F0BE1E', rough: 0.2 }; s.put(y, ball(0.032, 20), [0.63, 0.04, 0.1], [0, 0, 0], [1.25, 0.8, 0.95]); s.put(y, ball(0.022, 18), [0.612, 0.078, 0.1]); s.put(y, new THREE.ConeGeometry(0.012, 0.03, 10), [0.668, 0.054, 0.1], [0, 0, -0.8]); s.put({ color: '#CFE4DC', rough: 1 }, new THREE.SphereGeometry(0.0195, 14, 8), [0.598, 0.074, 0.1], [0, 0, 0], [0.75, 0.62, 1]); for (const e of [-1, 1]) { s.put('ebony', ball(0.0032, 8), [0.597, 0.088, 0.1 + e * 0.012]); s.put({ color: '#CFE4DC', rough: 1 }, swept([[0.602, 0.08, 0.1 + e * 0.018], [0.62, 0.082, 0.1 + e * 0.023], [0.634, 0.082, 0.1 + e * 0.01]], 0.001, 6, 4)); }
  s.foot(0.62, 0.013, 0.1, 0.05);
  // Under it three basins on hooks.
  for (const [x, r, ink] of [[-0.31, 0.1, '#E4DCC6'], [0.31, 0.085, '#C8D4D0']]) { s.put({ color: ink, rough: 0.12 }, turned([[0, 0.0], [r * 0.6, 0.003], [r * 0.86, 0.03], [r, 0.052], [r * 1.05, 0.054], [r, 0.058], [r * 0.82, 0.035], [r * 0.56, 0.01], [0, 0.007]], 36), [x, -0.05 - r, 0.012], [Math.PI / 2, 0, 0]); s.put({ color: '#1E3E8A', rough: 0.15 }, hoop(r * 1.03, 0.0035, 36, 6), [x, -0.05 - r, 0.068]); }
  s.done();
}

// Sticks and crutches in a brass rack, nobody's own any more: ash, blackthorn, one with a duck's head, one a sword's.
export function sticks(parent, at, turn) {
  const s = showcase(parent, { name: 'sickbay-sticks', at, turn, power: 1.5, sky: '#5E5850', key: [0.5, 1.9, 1.2] });
  for (const y of [0.34, 1.0]) { s.put('brass', swept([[-0.48, y, 0.004], [-0.48, y, 0.11], [0.48, y, 0.11], [0.48, y, 0.004]], 0.008, 44, 8)); for (let k = 1; k < 8; k += 1) s.put('brass', hoop(0.03, 0.0035, 18, 5), [-0.48 + k * 0.12, y, 0.078], [Math.PI / 2, 0, 0]); }
  s.put('walnut', block(1.02, 0.035, 0.14, 0.01), [0, 0.018, 0.075]);
  s.put('walnut', block(1.02, 0.09, 0.02, 0.006), [0, 1.0, 0.01]);
  const shaft = (x, tall, of, r = 0.0105, knots = 0) => { s.put(of, turned([[r * 0.7, 0], ...Array.from({ length: 12 }, (_, i) => [r * (0.75 + 0.3 * (i / 11)) * (1 + knots * 0.25 * (i % 2)), 0.03 + ((tall - 0.03) * i) / 11])], 12), [x, 0.035, 0.078], [0, 0, 0.012 * (chance(x * 9) - 0.5)]); s.put('brass', turned([[r * 0.8, 0], [r * 0.95, 0.004], [r * 0.95, 0.035]], 14), [x, 0.035, 0.078]); };
  const top = 0.035;
  shaft(-0.36, 0.86, 'mahogany'); s.put('mahogany', swept([[-0.36, top + 0.85, 0.078], [-0.36, top + 0.91, 0.078], [-0.33, top + 0.95, 0.078], [-0.29, top + 0.93, 0.078], [-0.283, top + 0.87, 0.078]], 0.0105, 18, 10)); s.put('silver', turned([[0.0125, 0], [0.0125, 0.024]], 16), [-0.36, top + 0.8, 0.078]);
  shaft(-0.24, 0.9, 'ebony', 0.011, 1); s.put('ebony', ball(0.028, 14), [-0.24, top + 0.92, 0.078], [0.3, 0, 0], [1, 1.15, 0.9]);
  shaft(-0.12, 0.88, 'walnut'); s.put('gold', ball(0.02, 16), [-0.12, top + 0.905, 0.078], [0, 0, 0], [1, 0.95, 1]); s.put('gold', new THREE.ConeGeometry(0.011, 0.045, 10), [-0.12, top + 0.9, 0.11], [Math.PI / 2, 0, 0], [1, 1, 0.45]); for (const e of [-1, 1]) s.put('ebony', ball(0.003, 7), [-0.12 + e * 0.014, top + 0.913, 0.09]);
  shaft(0, 0.87, { color: '#E8DCC0', rough: 0.35 }); s.put('silver', block(0.12, 0.022, 0.022, 0.008), [0, top + 0.885, 0.078]);
  shaft(0.12, 0.93, 'mahogany', 0.012); s.put({ color: '#D8E8F0', rough: 0.05, glow: 0.15 }, new THREE.IcosahedronGeometry(0.027, 0), [0.12, top + 0.955, 0.078]); s.put('gold', turned([[0.012, 0], [0.018, 0.012], [0.015, 0.02]], 14), [0.12, top + 0.918, 0.078]);
  // The crutches: a pair, their arms padded, one mended with string.
  for (const x of [0.27, 0.39]) { for (const e of [-1, 1]) s.put('walnut', swept([[x, 0.05, 0.078], [x + e * 0.016, 0.5, 0.078], [x + e * 0.036, 0.9, 0.078], [x + e * 0.042, 1.24, 0.078]], 0.008, 18, 8)); s.put('walnut', rod(0.0085, 0.066, 10), [x, 0.82, 0.078], [0, 0, Math.PI / 2]); s.put({ color: '#5A1E16', rough: 0.5 }, turned([[0, -0.066], [0.017, -0.06], [0.021, 0], [0.017, 0.06], [0, 0.066]], 16), [x, 1.262, 0.078], [0, 0, Math.PI / 2]); s.put({ color: '#141210', rough: 0.6 }, turned([[0.014, 0], [0.013, 0.03], [0.009, 0.036]], 14), [x, 0.035, 0.078]); }
  for (let i = 0; i < 7; i += 1) s.put({ color: '#C8A868', rough: 1 }, hoop(0.024, 0.0022, 16, 5), [0.39, 0.46 + i * 0.0045, 0.078], [Math.PI / 2, 0.06 * (i % 2), 0], [1, 0.45, 1]);
  s.done();
}

///////////////
// Specimens, and charts
///////////////

// A deep small box, glazed, with one thing in it: "kind" a moth, a row of glass eyes, a hand's bones, a fern that is mostly silver.
export function specimen(parent, at, turn, tilt, [w, h], kind) {
  const d = 0.034;
  const s = showcase(parent, { name: 'sickbay-specimen', at, turn, low: [-w / 2, 0, 0.004], high: [w / 2, h, d], power: 1.0, fill: 0.5, key: [0.4, -0.6, 1.3], lamps: 2 });
  s.group.rotation.set(0, turn, tilt, 'YXZ');
  s.sheet(256, 96, (pen) => ticketOn(pen, 0, 0, 256, 96, kind, ['Moth.|Ate the lamp', 'Eyes, glass.|One is not', 'Hand of a|good man', 'Fern,|out of season'][kind]));
  s.put({ color: ['#D8CBA8', '#3A1016', '#16202A', '#E0D6BA'][kind], rough: 0.95, kind: kind === 1 ? 3 : 0 }, new THREE.PlaneGeometry(w, h), [0, h / 2, 0.004]);
  frameOf(s, kind % 2 ? 'ebony' : 'walnut', w, h, 0, d, 0.036);
  s.put('gold', moulded([[0.008, 0], [0.014, 0.003], [0.006, 0.007]], w), [0, 0, 0.004]);
  const [cx, cy] = [0, h * 0.56];
  if (kind === 0) {
    const wing = (points, ink, e, z) => { const q = new THREE.Shape(); points.forEach(([x, y], i) => (i ? q.lineTo(e * x, y) : q.moveTo(e * x, y))); const g = new THREE.ShapeGeometry(q, 6), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, z + Math.abs(p.getX(i)) * 0.1); g.computeVertexNormals(); s.put({ color: ink, rough: 0.6 }, g, [cx, cy, 0.004]); };
    for (const e of [-1, 1]) { wing([[0, 0.01], [0.05, 0.075], [0.12, 0.1], [0.14, 0.085], [0.12, 0.03], [0.07, -0.005], [0, -0.01]], '#6A8A6A', e, 0.01); wing([[0.01, 0.005], [0.05, 0.06], [0.1, 0.08], [0.11, 0.07], [0.09, 0.03], [0.05, 0.005]], '#C8D8A0', e, 0.0115); wing([[0, 0], [0.07, -0.01], [0.1, -0.045], [0.07, -0.085], [0.045, -0.15], [0.034, -0.08], [0, -0.03]], '#8AA87A', e, 0.007); for (const [x, y, r] of [[0.086, 0.055, 0.0125], [0.066, -0.042, 0.011]]) { s.put({ color: '#E8C860', rough: 0.4 }, new THREE.CircleGeometry(r, 18), [e * x, cy + y, 0.0245]); s.put({ color: '#1A2A5A', rough: 0.3 }, new THREE.CircleGeometry(r * 0.6, 16), [e * x, cy + y, 0.0252]); } s.put('walnut', swept([[e * 0.004, cy + 0.035, 0.016], [e * 0.018, cy + 0.066, 0.02], [e * 0.04, cy + 0.078, 0.022]], 0.0014, 8, 4)); for (let i = 0; i < 7; i += 1) s.put('walnut', block(0.012, 0.0012, 0.001, 0.0003), [e * (0.012 + i * 0.0042), cy + 0.053 + i * 0.0036, 0.021], [0, 0, e * 1.2]); }
    s.put({ color: '#C8B48A', rough: 1 }, turned([[0, -0.05], [0.006, -0.042], [0.0095, -0.015], [0.011, 0.012], [0.007, 0.03], [0.005, 0.037], [0, 0.042]], 16), [cx, cy, 0.016]); s.put('silver', rod(0.0007, 0.03, 4), [cx, cy + 0.012, 0.03], [Math.PI / 2, 0, 0]); s.put('gold', ball(0.0022, 8), [cx, cy + 0.012, 0.045 - 0.012]);
  } else if (kind === 1) {
    const inks = ['#3A6AA8', '#5A3A1C', '#3E7A4A', '#8A8E90', '#1E1A18', '#C87A1C', '#6A3A8A', '#2A8A8A', '#A8321E', '#4A5A2A', '#7AA8D8', '#D8B040'];
    for (let k = 0; k < 12; k += 1) { const [x, y] = [((k % 3) - 1) * w * 0.28, h * (0.9 - Math.floor(k / 3) * 0.195)], g = k === 7 ? [0.5, -0.4] : [0.06 * (chance(k) - 0.5), 0.05 * (chance(k * 3) - 0.5)]; s.put('gold', hoop(0.0225, 0.002, 26, 6), [x, y, 0.006]); s.put({ color: '#F0EAE0', rough: 0.05 }, ball(0.021, 22), [x, y, 0.008], [0, 0, 0], [1, 1, 0.85]); s.in([x, y, 0.008], [g[1], g[0], 0], () => { s.put({ color: inks[k], rough: 0.05, glow: k === 7 ? 0.5 : 0.06 }, new THREE.CircleGeometry(0.0105, 22), [0, 0, 0.0178]); s.put({ color: '#050404', rough: 0.02 }, new THREE.CircleGeometry(0.0046, 16), [0, 0, 0.0184]); s.put({ color: '#FFFFFF', glow: 0.7 }, new THREE.CircleGeometry(0.0016, 8), [-0.004, 0.004, 0.0187]); }); }
  } else if (kind === 2) {
    const bone = { color: '#E8DEC4', rough: 0.4 }; const joint = (a, b, r) => { const [dx, dy] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(dx, dy); s.put(bone, turned([[0, 0], [r * 1.25, l * 0.04], [r * 1.15, l * 0.12], [r * 0.7, l * 0.35], [r * 0.65, l * 0.6], [r, l * 0.88], [r * 1.05, l * 0.95], [0, l]], 12), [a[0], a[1], 0.016], [0, 0, Math.atan2(-dx, dy)], [1, 1, 0.8]); };
    for (let f = 0; f < 5; f += 1) { const a = [-0.95, -0.24, -0.04, 0.15, 0.36][f], long = [0.62, 0.92, 1, 0.94, 0.76][f] * h * 0.56; let p = [(f - 2) * 0.02 * (w / 0.36) - (f ? 0 : 0.0), h * 0.3 + (f ? 0 : -0.01)]; for (const [q, r] of [[0.38, 0.0072], [0.27, 0.006], [0.17, 0.0052], [0.12, 0.0046]].slice(f ? 0 : 1)) { const b = [p[0] + Math.sin(a) * long * (q - 0.02), p[1] + Math.cos(a) * long * (q - 0.02)]; joint(p, b, r); p = [p[0] + Math.sin(a) * long * q, p[1] + Math.cos(a) * long * q]; } }
    for (let i = 0; i < 8; i += 1) s.put(bone, ball(0.0095, 9), [((i % 4) - 1.5) * 0.018, h * 0.28 - Math.floor(i / 4) * 0.017, 0.015], [i, i * 2, 0], [1.05, 0.85, 0.7]); joint([-0.014, h * 0.07], [-0.017, h * 0.235], 0.0105); joint([0.018, h * 0.07], [0.02, h * 0.235], 0.0085);
    s.put('gold', hoop(0.0068, 0.0018, 16, 6), [0.032, h * 0.56, 0.016], [Math.PI / 2, 0, 0]);
  } else {
    s.put({ color: '#8A9A9A', rough: 0.3, metal: 0.8 }, swept([[0, h * 0.14, 0.008], [0.012, h * 0.45, 0.012], [-0.01, h * 0.9, 0.012]], 0.0022, 14, 6));
    for (let i = 0; i < 22; i += 1) for (const e of [-1, 1]) { const v = i / 21, l = 0.105 * Math.sin(Math.min(1, v * 1.25 + 0.12) * Math.PI * 0.86) + 0.008, x = 0.012 * Math.sin(v * 3), q = new THREE.Shape(); q.moveTo(0, -0.004); q.quadraticCurveTo(l * 0.5, -0.012, l, 0.002); q.quadraticCurveTo(l * 0.5, 0.009, 0, 0.004); s.put({ color: ['#4E7A5A', '#A8C0B4', '#6A8E70', '#C8D8D4'][(i + (e > 0 ? 1 : 0)) % 4], rough: 0.4, metal: i % 2 ? 0.6 : 0 }, new THREE.ShapeGeometry(q, 5), [x, h * (0.2 + v * 0.7), 0.011 + 0.003 * chance(i)], [0.12 * (chance(i * 3) - 0.5), e > 0 ? -0.12 : Math.PI + 0.12, 0.5 - v * 0.2]); }
  }
  s.print([0, 0, 1, 1], new THREE.PlaneGeometry(0.1, 0.0375), [w * 0.18, 0.026, 0.0052], [0, 0, 0.02]);
  s.lamp([0, h * 0.9, 0.12], '#FFD8A8', 0.7, 0.6);
  s.pane(w, h, [0, h / 2, d - 0.003]);
  s.done();
}

// A chart on a board hooked over a bed's foot: "who" and how they have been.
export function chart(parent, at, turn, tilt, who, k) {
  const s = showcase(parent, { name: 'sickbay-chart', at, turn, power: 0.75, key: [0.2, 0.9, 1.2], lamps: 1 });
  s.group.rotation.set(tilt, turn, 0, 'YXZ');
  s.sheet(420, 560, (pen, W, H) => {
    pen.fillStyle = '#E9E0C6'; pen.fillRect(0, 0, W, H); text(pen, who, W / 2, 44, 36, '#2A2018', 'italic 600');
    for (let x = 30; x <= W - 30; x += 24) { pen.strokeStyle = 'rgba(70,120,110,0.35)'; pen.lineWidth = 1; pen.beginPath(); pen.moveTo(x, 80); pen.lineTo(x, 400); pen.stroke(); } for (let y = 80; y <= 400; y += 20) { pen.strokeStyle = y % 100 ? 'rgba(70,120,110,0.35)' : 'rgba(40,90,80,0.8)'; pen.beginPath(); pen.moveTo(30, y); pen.lineTo(W - 30, y); pen.stroke(); }
    for (const [ink, seed, mid] of [['#A8241A', 3, 190], ['#1E4A8A', 9, 290]]) { pen.strokeStyle = ink; pen.lineWidth = 4; pen.beginPath(); for (let i = 0; i <= 15; i += 1) pen.lineTo(30 + i * 24, mid + 70 * (chance(i * 3 + seed + k) - 0.5) - (i === 11 ? 90 : 0)); pen.stroke(); }
    text(pen, ['Hearts, left', 'Hearts, right'][0], 90, 426, 20, '#A8241A', 'italic 600'); text(pen, 'right', 180, 426, 20, '#1E4A8A', 'italic 600');
    (k ? ['Slept.', 'Snored in F sharp.', 'Keep.'] : ['Will not lie down.', 'Got up. Got up again.', 'Tie to bed?']).forEach((words, i) => text(pen, words, 40, 458 + i * 32, 25, '#2A2018', '600', HAND, 'left'));
  });
  s.put('walnut', block(0.2, 0.275, 0.006, 0.002), [0, -0.14, 0]);
  const page = new THREE.PlaneGeometry(0.185, 0.246, 4, 8), p = page.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, 0.0045 + 0.012 * Math.max(0, 0.5 - (p.getY(i) + 0.123) / 0.246 - 0.2) ** 2); page.computeVertexNormals();
  s.print([0, 0, 1, 1], page, [0, -0.147, 0], [0, 0, 0], 1, { rough: 0.9, glow: 0.08 });
  s.put('silver', block(0.08, 0.026, 0.012, 0.004), [0, -0.016, 0.008]); s.put('silver', swept([[-0.03, -0.004, 0.004], [-0.03, 0.03, 0.002], [0, 0.044, -0.012], [0.03, 0.03, 0.002], [0.03, -0.004, 0.004]], 0.0028, 18, 6));
  s.put({ color: '#1E3A6A', rough: 0.3 }, turned([[0.003, 0], [0.004, 0.004], [0.004, 0.1], [0.001, 0.115]], 10), [0.108, -0.2, 0.008], [0, 0, 0.05]); s.put({ color: '#C8B890', rough: 1 }, swept([[0.108, -0.085, 0.008], [0.09, -0.05, 0.02], [0.04, -0.02, 0.014]], 0.0009, 8, 4));
  s.done();
}
