// A silver flip phone of about 2005 on the jump seat, tinkered with so that it rings through to any year
// at all. Worked, it buzzes along, its aerial runs out, it flips open and the bars go up and up while the
// year runs away; again and Mum is on, seventeen missed calls and a good deal to say, which sets the
// telephone in the corridor ringing; a third time, or in the middle of Mum, it snaps shut on her. A session that waits is who is calling.
import { THREE, mat, carry, metals, glass, lit, put, group, shade, halo, clockwork, spring, sounds, canvasTex, sheet, bar, lathe, block, crew, join, circle, cut, roundRect, hash, mix, ease, bump, clamp, out, disc, TAU, FACE, LOW } from './craft.js';

const [WIDE, LONG] = [0.047, 0.09];
const BASE = 0.0112;                                // how thick the half with the keys is
const LID = 0.0088;
const HINGE = [BASE + 0.0004, -0.0415];             // its height and how far back
const OPEN = 2.2;
const MAST = 0.0278;                                // how far to the side the aerial stands

// A case moulded round: w by l with corners of r, its section [[how far in, how high], ...] from the
// foot up. Lies in the xz plane.
function shell(w, l, r, section, n = 5) {
  const cols = 4 * (n + 1);
  const ring = (inset) => {
    const [a, b] = [Math.max(0, w / 2 - Math.max(r, inset)), Math.max(0, l / 2 - Math.max(r, inset))];
    const round = Math.max(0, r - inset);
    const all = [];
    for (let q = 0; q < 4; q += 1) for (let k = 0; k <= n; k += 1) {
      const t = ((q + k / n) * Math.PI) / 2;
      all.push([(q === 0 || q === 1 ? a : -a) + Math.sin(t) * round, (q === 0 || q === 3 ? b : -b) + Math.cos(t) * round]);
    }
    all.push(all[0]);
    return all;
  };
  const rings = section.map(([inset, y]) => ring(inset).map(([x, z]) => [x, y, z]));
  return sheet(cols, section.length - 1, (u, v) => rings[Math.round(v * (section.length - 1))][Math.round(u * cols)], (u, v) => { const [x, y, z] = rings[Math.round(v * (section.length - 1))][Math.round(u * cols)]; return [x * 6 + y * 5, z * 6 + y * 3]; }, true);
}
// A section with its edges rolled: thick, the radius at the foot and at the top, how far to the middle.
const rolled = (thick, foot, top, mid) => [[mid, 0], [foot * 1.15, 0], [foot, 0], ...[1, 2, 3].map((k) => [foot * (1 - Math.sin((k * Math.PI) / 6)), foot * (1 - Math.cos((k * Math.PI) / 6))]), [0, foot * 1.2], [0, thick - top * 1.2], ...[2, 1, 0].map((k) => [top * (1 - Math.sin((k * Math.PI) / 6)), thick - top * (1 - Math.cos((k * Math.PI) / 6))]), [top * 1.15, thick], [mid, thick]];
// Paint gone at the corners, where it has been in and out of pockets.
function rubbed(geometry, under = 0.42, much = 1) {
  const [n, p] = [geometry.attributes.normal, geometry.attributes.position];
  const color = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    const edge = 1 - Math.max(Math.abs(n.getY(i)), Math.hypot(n.getX(i), n.getZ(i)));
    const corner = Math.abs(n.getX(i) * n.getZ(i)) * 2;
    const k = clamp((edge * 3.6 * corner - 0.25 + 0.5 * (hash(i * 1.7) - 0.4)) * 2) * much * (edge > 0.05 ? 1 : 0);
    color.set([mix(1, under, k), mix(1, under * 0.96, k), mix(1, under * 0.9, k)], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geometry;
}

///////////////
// What its two screens show
///////////////

const DIGITS = '600 {}px "Courier New", monospace';
function sky(pen, w, h, a, b) { const g = pen.createLinearGradient(0, 0, 0, h); g.addColorStop(0, a); g.addColorStop(1, b); pen.fillStyle = g; pen.fillRect(0, 0, w, h); }
function words(pen, text, x, y, size, ink = '#FFFFFF', wide = 220, weight = 700) { pen.font = weight + ' ' + size + 'px ' + FACE; pen.textAlign = 'center'; pen.fillStyle = ink; pen.fillText(text, x, y, wide); }
function status(pen, w, bars) {
  pen.fillStyle = 'rgba(4,12,34,0.55)';
  pen.fillRect(0, 0, w, 24);
  for (let k = 0; k < 5; k += 1) { pen.fillStyle = k < bars ? '#FFFFFF' : 'rgba(255,255,255,0.25)'; pen.fillRect(8 + k * 7, 18 - k * 3, 5, 2 + k * 3); }
  pen.strokeStyle = '#FFFFFF';
  pen.lineWidth = 1.5;
  pen.strokeRect(w - 34, 7, 22, 11);
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(w - 12, 10, 3, 5);
  pen.fillRect(w - 32, 9, 14, 7);
}
const YEARS = ['2005', '1987', '1869', '1941', '3907', '79', '200 000', '5 000 000 000', '100 000 000 000 000'];
const inside = {
  idle(pen, w, h) { sky(pen, w, h, '#123A7C', '#04102C'); for (let k = 0; k < 60; k += 1) { pen.fillStyle = 'rgba(210,230,255,' + hash(k) + ')'; disc(pen, hash(k * 3) * w, 24 + hash(k * 7) * h, 0.6 + 1.2 * hash(k * 5)); } status(pen, w, 5); words(pen, 'anywhen', w / 2, h * 0.5, 34); words(pen, 'no network that you would know', w / 2, h * 0.6, 15, '#A8C8F0'); },
  // The bars go off the end of the meter, and then off the top of the screen.
  signal(pen, w, h, p, t) {
    sky(pen, w, h, '#0E3A8C', '#030A20');
    for (let k = 0; k < 40; k += 1) { const z = (hash(k) + t * 0.5) % 1; const a = hash(k * 3) * TAU; pen.fillStyle = 'rgba(200,225,255,' + z * 0.8 + ')'; disc(pen, w / 2 + Math.cos(a) * z * 190, h * 0.4 + Math.sin(a) * z * 190, 0.5 + 1.8 * z); }
    const n = 13;
    for (let k = 0; k < n; k += 1) {
      const up = ease(clamp((p * 1.35 - (k / n) * 0.9) * 5));
      if (up <= 0) continue;
      const tall = (10 + ((k + 1) / n) ** 1.55 * (h + 60)) * up;
      const g = pen.createLinearGradient(0, h, 0, h - tall);
      g.addColorStop(0, k < 5 ? '#2FB45A' : '#E89A20');
      g.addColorStop(1, k < 5 ? '#B8FFC8' : '#FFF4C0');
      pen.fillStyle = g;
      pen.fillRect(6 + k * ((w - 10) / n), h - 62 - tall, (w - 10) / n - 4, tall);
    }
    pen.fillStyle = 'rgba(2,8,26,0.86)';
    pen.fillRect(0, h - 62, w, 62);
    const landed = p >= 1;
    const year = landed ? '5.5/apple/26' : p < 0.16 ? '2005' : YEARS[Math.floor(t * 11) % YEARS.length];
    pen.font = DIGITS.replace('{}', '36');
    pen.textAlign = 'center';
    pen.fillStyle = landed ? '#FFE08A' : '#FFFFFF';
    pen.fillText(year, w / 2, h - 33, w - 16);
    words(pen, landed ? 'roaming. rather a lot' : 'finding a year', w / 2, h - 9, 21, '#A8C8F0');
  },
  // Mum, and she has not drawn breath.
  mum(pen, w, h, p, t) {
    sky(pen, w, h, '#F6A8C4', '#8A3A78');
    const y = 172 + 3 * Math.sin(t * 7);
    const nod = 5 * Math.sin(t * 5.3);
    // Her tracksuit, and the free hand going.
    pen.fillStyle = '#E44A86';
    pen.beginPath(); pen.moveTo(40, h); pen.quadraticCurveTo(48, 226, 96, 218); pen.lineTo(144, 218); pen.quadraticCurveTo(192, 226, 200, h); pen.fill();
    pen.strokeStyle = '#FFFFFF'; pen.lineWidth = 4; pen.beginPath(); pen.moveTo(120, 220); pen.lineTo(120, h); pen.stroke();
    const wave = Math.sin(t * 8) * 18;
    pen.strokeStyle = '#E44A86'; pen.lineWidth = 26; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(58, 268); pen.lineTo(30 + wave * 0.4, 222 + wave); pen.stroke();
    pen.fillStyle = '#F4C6A4'; disc(pen, 26 + wave * 0.5, 206 + wave, 13);
    // Hair, face, earrings.
    const x = 120 + nod;
    pen.fillStyle = '#F2D06A'; pen.beginPath(); pen.ellipse(x, y - 10, 54, 58, 0, 0, TAU); pen.fill(); pen.beginPath(); pen.ellipse(x - 38, y + 26, 17, 32, 0.2, 0, TAU); pen.ellipse(x + 38, y + 26, 17, 32, -0.2, 0, TAU); pen.fill();
    pen.fillStyle = '#F6CDAE'; pen.fillRect(x - 12, y + 26, 24, 26); pen.beginPath(); pen.ellipse(x, y + 2, 36, 43, 0, 0, TAU); pen.fill();
    pen.fillStyle = '#E0B84C'; pen.beginPath(); pen.ellipse(x - 4, y - 36, 42, 20, -0.15, 0, TAU); pen.fill();
    pen.strokeStyle = '#E8A818'; pen.lineWidth = 4; for (const s of [-1, 1]) { pen.beginPath(); pen.arc(x + s * 39, y + 28 + 2 * Math.sin(t * 9), 10, 0, TAU); pen.stroke(); }
    const blink = Math.sin(t * 2.1) > 0.96;
    for (const s of [-1, 1]) { pen.fillStyle = '#3A6AA8'; pen.beginPath(); pen.ellipse(x + s * 14, y - 4, 5, blink ? 1 : 6.5, 0, 0, TAU); pen.fill(); pen.strokeStyle = '#7A4A20'; pen.lineWidth = 3; pen.beginPath(); pen.arc(x + s * 14, y - 8 - 3 * Math.abs(Math.sin(t * 4)), 9, Math.PI * 1.15, Math.PI * 1.85); pen.stroke(); }
    const jaw = 2 + 11 * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.1));
    pen.fillStyle = '#B8203C'; pen.beginPath(); pen.ellipse(x, y + 23, 12 - jaw * 0.3, jaw, 0, 0, TAU); pen.fill();
    pen.fillStyle = 'rgba(255,255,255,0.9)'; if (jaw > 5) pen.fillRect(x - 6, y + 23 - jaw + 1, 12, 3);
    pen.fillStyle = 'rgba(232,90,110,0.35)'; for (const s of [-1, 1]) disc(pen, x + s * 23, y + 14, 8);
    // All of it, line upon line.
    pen.fillStyle = 'rgba(255,255,255,0.94)';
    pen.beginPath(); pen.moveTo(16, 30); pen.lineTo(w - 16, 30); pen.lineTo(w - 16, 104); pen.lineTo(176, 104); pen.lineTo(156, 126); pen.lineTo(152, 104); pen.lineTo(16, 104); pen.fill();
    pen.save(); pen.beginPath(); pen.rect(16, 33, w - 32, 68); pen.clip();
    pen.strokeStyle = '#4A2A50'; pen.lineWidth = 3;
    const run = t * 34;
    for (let k = 0; k < 7; k += 1) { const row = Math.floor(run / 16) + k; const ly = 44 + k * 16 - (run % 16); let lx = 26; let q = 0; while (lx < w - 34) { const long = 12 + 30 * hash(row * 7 + q); pen.beginPath(); for (let s = 0; s <= long; s += 3) pen.lineTo(Math.min(lx + s, w - 28), ly + 3.2 * Math.sin(s * 0.9 + row + q)); pen.stroke(); lx += long + 9; q += 1; } }
    pen.restore();
    pen.fillStyle = 'rgba(70,16,60,0.82)'; pen.fillRect(0, h - 40, w, 40);
    const s = Math.floor(p * 2832);
    words(pen, 'Mum', 46, h - 13, 24); words(pen, String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'), w - 56, h - 13, 24, '#FFD0E4');
    status(pen, w, 5);
  },
  ended(pen, w, h) { sky(pen, w, h, '#5A2A6A', '#0A0820'); status(pen, w, 5); words(pen, 'Mum', w / 2, 96, 46, '#FFD0E4'); words(pen, 'call ended', w / 2, 148, 34); words(pen, '47 min 12', w / 2, 186, 28, '#C8B0E8'); pen.fillStyle = 'rgba(255,208,228,0.16)'; pen.fillRect(0, h - 66, w, 44); words(pen, 'she will ring back', w / 2, h - 36, 25, '#FFD0E4'); },
  calling(pen, w, h, name, t, under = 'is calling') {
    sky(pen, w, h, '#1C7A5A', '#04201C');
    for (let k = 0; k < 4; k += 1) { const r = ((t * 0.7 + k / 4) % 1) * 150; pen.strokeStyle = 'rgba(170,255,210,' + (1 - r / 150) * 0.7 + ')'; pen.lineWidth = 5; pen.beginPath(); pen.arc(w / 2, 112, r, 0, TAU); pen.stroke(); }
    pen.save(); pen.translate(w / 2, 112); pen.rotate(-0.6 + 0.16 * Math.sin(t * 34) * (Math.sin(t * 3.2) > 0 ? 1 : 0)); pen.strokeStyle = '#FFFFFF'; pen.lineCap = 'round'; pen.lineWidth = 13; pen.beginPath(); pen.arc(0, 26, 42, Math.PI * 1.18, Math.PI * 1.82); pen.stroke(); pen.lineWidth = 24; for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(s * 35, 8); pen.lineTo(s * 38, 16); pen.stroke(); } pen.restore();
    status(pen, w, 5);
    words(pen, name, w / 2, 220, 38, '#FFFFFF', w - 20);
    words(pen, under, w / 2, 254, 28, '#B8F0D0');
  },
};
function outside(pen, w, h, mode, t, name, missed) {
  pen.setTransform?.(w / 160, 0, 0, h / 96, 0, 0);
  [w, h] = [160, 96];
  pen.fillStyle = '#04080E';
  pen.fillRect(0, 0, w, h);
  if (mode === 'off') return;
  sky(pen, w, h, mode === 'calling' ? '#8CF0B8' : '#9CD4FF', mode === 'calling' ? '#2C9A68' : '#3C7CC8');
  const ink = '#06182C';
  if (mode === 'clock') { words(pen, '2005', w / 2, 52, 44, ink, w - 12); words(pen, 'give or take', w / 2, 78, 18, ink, w - 12); }
  if (mode === 'missed') { words(pen, missed + ' missed', w / 2, 48, 32, ink, w - 12); words(pen, 'Mum', w / 2, 78, 24, ink, w - 12); }
  if (mode === 'calling') { words(pen, name, w / 2, 48, 34, ink, w - 14); words(pen, 'is calling' + '...'.slice(0, 1 + (Math.floor(t * 3) % 3)), w / 2, 78, 20, ink, w - 12); }
}

export default {
  id: 'superphone',
  area: 'console',
  place: 'on the jump seat, left behind',
  line: 'Somebody left their phone. In 2005',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const under = shade(g, 0.027, 0.047, 0.75);
    const body = group(g, [0, 0, 0], [0, 0.22, 0]);
    const brushed = canvasTex(256, 256, (pen, w, h) => { pen.fillStyle = '#F2F2F2'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 900; k += 1) { pen.fillStyle = hash(k) > 0.5 ? 'rgba(255,255,255,0.13)' : 'rgba(60,70,84,0.1)'; pen.fillRect(hash(k * 3) * w, hash(k * 7) * h, 1, 20 + 90 * hash(k * 5)); } for (let k = 0; k < 26; k += 1) { pen.strokeStyle = 'rgba(40,46,56,' + 0.7 * hash(k * 9) + ')'; pen.lineWidth = 0.8; pen.beginPath(); const [x, y] = [hash(k * 2.1) * w, hash(k * 4.7) * h]; pen.moveTo(x, y); pen.lineTo(x + 50 * (hash(k * 6) - 0.5), y + 40 * (hash(k * 8) - 0.5)); pen.stroke(); } });
    brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping;
    brushed.repeat.set(1.6, 1.6);
    const paint = mat('#8E969E', { rough: 0.36, metal: 0.86, tinted: true, shine: 0.62, map: brushed });
    if (LOW) { paint.map = paint.emissiveMap = null; paint.color.set('#A2A8AE'); paint.emissive.set('#A2A8AE').multiplyScalar(0.14); }
    const dark = mat('#1B1E24', { rough: 0.5, metal: 0.1, shine: 0.4 });
    const chrome = metals.silver();
    const black = mat('#07080B', { rough: 0.2, metal: 0, shine: 0.6 });

    // The half with the keys: silver below, a dark deck let into it, a groove round where they meet.
    put(body, rubbed(shell(WIDE, LONG, 0.0125, rolled(BASE, 0.0034, 0.0011, WIDE / 2), 6)), paint);
    const still = crew(body);
    still.put(dark, shell(WIDE - 0.0042, LONG - 0.015, 0.0085, [[0.0004, 0], [0, 0.0002], [0.0002, 0.0005], [0.0214, 0.0005]], 5), [0, BASE - 0.0002, 0.0052]);
    // Rubber feet for the lid to land on, the socket for the charger, the volume rocker.
    for (const x of [-0.0168, 0.0168]) still.put(black, new THREE.SphereGeometry(0.0012, 16, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.4, 1), [x, BASE + 0.0002, 0.0388]);
    still.put(dark, new THREE.CylinderGeometry(0.0013, 0.0013, 0.0012, 20).rotateX(Math.PI / 2), [0, BASE * 0.5, LONG / 2 - 0.0002]);
    still.put(chrome, new THREE.TorusGeometry(0.0014, 0.0003, 8, 24), [0, BASE * 0.5, LONG / 2 + 0.0002]);
    still.put(dark, shell(0.0026, 0.015, 0.0012, [[0.0012, 0], [0.0002, 0], [0, 0.0004], [0.0004, 0.0009], [0.0012, 0.0011]], 4).rotateZ(Math.PI / 2), [-WIDE / 2 + 0.0004, BASE * 0.56, -0.01]);

    // The keys, their figures lit from beneath, all from one drawing laid over the whole deck.
    const keys = [];
    const [kw, kd] = [0.0122, 0.0062];
    const at = [];
    ['1|', '2|abc', '3|def', '4|ghi', '5|jkl', '6|mno', '7|pqrs', '8|tuv', '9|wxyz', '*|', '0|+', '#|'].forEach((k, i) => at.push([k, ((i % 3) - 1) * 0.0134, 0.0102 + Math.floor(i / 3) * 0.0079, kw, kd]));
    at.push(['call|', -0.0134, -0.0005, kw, 0.0058], ['end|', 0.0134, -0.0005, kw, 0.0058], ['soft|', -0.0142, -0.0118, 0.0102, 0.0042], ['soft|', 0.0142, -0.0118, 0.0102, 0.0042]);
    for (const [, x, z, w, d] of at) keys.push(shell(w, d, 0.0021, [[0.0002, 0], [0, 0.0006], [0.0004, 0.0012], [0.0011, 0.00145], [d / 2, 0.00155]], 2).translate(x, BASE + 0.0002, z));
    const padWide = 0.0428;
    const padLong = 0.062;
    const padMid = 0.0095;
    const legend = (ground, ink) => (pen, w, h) => {
      pen.fillStyle = ground;
      pen.fillRect(0, 0, w, h);
      for (const [k, x, z] of at) {
        const [big, small] = k.split('|');
        const [px, pz] = [(x / padWide + 0.5) * w, ((z - padMid) / padLong + 0.5) * h];
        pen.fillStyle = pen.strokeStyle = big === 'call' ? '#5CFF8C' : big === 'end' ? '#FF5A50' : ink;
        pen.textAlign = 'center';
        if (big === 'soft') { pen.fillRect(px - 9, pz - 2, 18, 4); continue; }
        if (big === 'call' || big === 'end') { pen.lineWidth = 6; pen.beginPath(); if (big === 'call') pen.arc(px, pz + 12, 17, Math.PI * 1.2, Math.PI * 1.8); else pen.arc(px, pz + 8, 17, Math.PI * 1.15, Math.PI * 1.85); pen.stroke(); continue; }
        pen.font = '700 25px ' + FACE;
        pen.fillText(big, px - (small ? 13 : 0), pz + 9);
        pen.font = '600 12px ' + FACE;
        if (small) pen.fillText(small, px + 14, pz + 7);
      }
    };
    const cap = mat('#FFFFFF', { map: canvasTex(256, 370, legend('#5C646E', '#E8F0F8')), rough: 0.4, metal: 0.2, shine: 0.45, glow: '#6AB4FF', power: 0 });
    cap.emissiveMap = canvasTex(256, 370, legend('#000000', '#FFFFFF'));
    const pads = join(keys);
    const pv = pads.attributes.position;
    for (let i = 0; i < pv.count; i += 1) pads.attributes.uv.setXY(i, pv.getX(i) / padWide + 0.5, 0.5 - (pv.getZ(i) - padMid) / padLong);
    put(body, pads, cap);
    // The round key that goes four ways, a chrome ring with a jewel in it.
    still.put(chrome, lathe([[0.0036, 0], [0.0064, 0, 1], [0.0066, 0.0006], [0.0062, 0.0014], [0.005, 0.0017], [0.0038, 0.0013], [0.0034, 0.0006]], 40, 2), [0, BASE + 0.0002, -0.0062]);
    still.put(dark, lathe([[0.0032, 0], [0.003, 0.0011], [0, 0.0015]], 32, 3), [0, BASE + 0.0002, -0.0062]);

    // The hinge: two knuckles on this half, one on the other, chrome between.
    const knuckle = (from, to, r) => lathe([[0, from], [r * 0.8, from, 1], [r, from + 0.0006, 1], [r, to - 0.0006, 1], [r * 0.8, to, 1], [0, to]], 28, 1).rotateZ(-Math.PI / 2);
    still.put(paint, knuckle(-0.0225, -0.0125, 0.0049), [0, HINGE[0], HINGE[1]]);
    still.put(paint, knuckle(0.0125, 0.0225, 0.0049), [0, HINGE[0], HINGE[1]]);
    still.put(chrome, knuckle(-0.023, 0.023, 0.0034), [0, HINGE[0], HINGE[1]]);
    // The washer the aerial turns against, and the lug the cord goes through.
    still.put(chrome, knuckle(0.0228, 0.0244, 0.0036), [0, HINGE[0], HINGE[1]]);
    still.put(chrome, new THREE.TorusGeometry(0.0018, 0.0005, 8, 24).rotateY(Math.PI / 2), [-WIDE / 2 - 0.0008, BASE * 0.55, 0.03]);
    still.done();
    // The aerial turns on the end of the hinge, clear of the lid: three draws of it under a round black cap.
    const pole = group(body, [MAST, HINGE[0], HINGE[1]]);
    put(pole, knuckle(-0.0033, 0.0033, 0.0043), dark);
    put(pole, lathe([[0, 0], [0.0021, 0, 1], [0.0023, 0.0004], [0.0023, 0.0014], [0.0014, 0.002], [0, 0.0021]], 28, 2).rotateX(-Math.PI / 2), chrome, [0, 0, -0.0036]);
    const mast = [0.00125, 0.0009, 0.0006].map((r) => put(pole, new THREE.CylinderGeometry(r, r, 0.024, 16).rotateX(Math.PI / 2).translate(0, 0, -0.012), chrome));
    const stub = put(pole, lathe([[0, 0], [0.0025, 0, 1], [0.0028, 0.0006], [0.0028, 0.0022, 1], [0.0025, 0.0026, 1], [0.0025, 0.0034, 1], [0.0028, 0.0038, 1], [0.0029, 0.0112], [0.0024, 0.0142], [0.0014, 0.015], [0, 0.0152]], 32, 1).rotateX(-Math.PI / 2), dark);

    // The lid, on its hinge: silver over, dark within, two screens.
    const lid = group(body, [0, HINGE[0], HINGE[1]]);
    const mid = LONG / 2 + 0.0006;
    put(lid, rubbed(shell(WIDE, LONG - 0.0035, 0.0125, rolled(LID, 0.0009, 0.0036, WIDE / 2), 6).translate(0, 0.0003, mid - 0.0022)), paint);
    const top = crew(lid);
    top.put(paint, knuckle(-0.0119, 0.0119, 0.0049));
    top.put(chrome, shell(0.0352, 0.0262, 0.0072, [[0, 0], [0.0001, 0.0006], [0.0006, 0.0009], [0.0014, 0.0008], [0.0017, 0.0004]], 7), [0, LID, 0.0335]);
    top.put(black, shell(0.032, 0.023, 0.0057, [[0, 0], [0.0115, 0]], 7), [0, LID + 0.00062, 0.0335]);
    // Its eye, and the small light that winks.
    top.put(chrome, new THREE.TorusGeometry(0.0033, 0.0007, 8, 32).rotateX(Math.PI / 2), [0, LID + 0.0005, 0.0585]);
    top.put(black, new THREE.SphereGeometry(0.003, 24, 8, 0, TAU, 0, Math.PI / 2).scale(1, 0.35, 1), [0, LID + 0.0003, 0.0585]);
    // Within: the frame of the screen, the slots she is heard through, two screws.
    top.put(dark, shell(WIDE - 0.0042, LONG - 0.0165, 0.0085, [[0.0214, 0], [0.0004, 0], [0, 0.0004]], 5), [0, 0.0001, mid + 0.0008]);
    for (let k = -2; k <= 2; k += 1) top.put(black, new THREE.CapsuleGeometry(0.0005, 0.0036, 2, 8).rotateX(Math.PI / 2), [k * 0.0022, 0, 0.0795]);
    for (const x of [-0.0168, 0.0168]) top.put(chrome, new THREE.CylinderGeometry(0.0011, 0.0011, 0.0005, 20), [x, 0, 0.0795]);
    top.put(chrome, cut(Object.assign(roundRect(0.0388, 0.048, 0.003), { holes: [new THREE.Path(roundRect(0.0366, 0.0458, 0.0022).getPoints(6))] }), 0.0006, 0.0002, 5).rotateX(Math.PI / 2), [0, 0.0002, 0.0502]);
    // What was done to it by somebody clever: a gold wafer let in under the screen, and one red wire.
    const gilt = mat('#D9A63C', { rough: 0.3, metal: 0.85, shine: 0.9 });
    top.put(black, block(0.0142, 0.0008, 0.0096, 0.0002), [0, 0, 0.0163]);
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) top.put(gilt, block(0.0036, 0.0006, 0.0036, 0.00015), [x * 0.0042, -0.0005, 0.0163 + z * 0.0021]);
    top.put(mat('#C0242C', { rough: 0.6, shine: 0.6 }), bar([[0.0066, -0.0005, 0.0185], [0.0105, -0.0012, 0.0192], [0.0132, -0.0011, 0.0165], [0.0128, -0.0008, 0.0115], [0.0138, 0.0004, 0.0075]], 0.0004, 20, 6), [0, 0, 0]);
    top.done();
    const spark = lit('#6CC8FF', 0.001);
    put(lid, new THREE.SphereGeometry(0.0009, 14, 8), spark, [-0.0112, -0.0002, 0.0163]);
    const wide = canvasTex(240, 300, (pen, w, h) => inside.idle(pen, w, h));
    const small = canvasTex(320, 192, (pen, w, h) => outside(pen, w, h, 'off'));
    const screen = lit('#FFFFFF', 0.001, { map: wide });
    const window2 = lit('#FFFFFF', 1, { map: small });
    put(lid, new THREE.PlaneGeometry(0.0366, 0.0458).rotateX(Math.PI / 2), screen, [0, -0.0003, 0.0502]);
    put(lid, new THREE.PlaneGeometry(0.0272, 0.0166).rotateX(-Math.PI / 2), window2, [0, LID + 0.0008, 0.0335]);
    const pane = put(lid, shell(0.0318, 0.0228, 0.0056, [[0, 0], [0.0008, 0.0004], [0.0114, 0.0005]], 7), glass('#DCEBFF', { body: 0.02, edge: 0.4, shine: 0.45 }), [0, LID + 0.0009, 0.0335]);
    pane.renderOrder = 2;
    const wink = halo(lid, '#58B4FF', 0.008, [0.0125, LID + 0.0024, 0.0585], 0);
    const bead = lit('#6CC8FF', 0.1);
    put(lid, new THREE.SphereGeometry(0.0011, 20, 6, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1), bead, [0.0125, LID + 0.0002, 0.0585]);
    const shine = halo(body, '#7AB8FF', 0.1, [0, 0.03, -0.02], 0);
    const flood = halo(body, '#8CC4FF', 0.075, [0, LID + BASE + 0.004, -0.008], 0);

    // The cord, plaited, and on it a small blue box.
    const cord = mat('#8E1824', { rough: 0.9, shine: 0.4 });
    const loop = [[-WIDE / 2 - 0.0008, BASE * 0.55, 0.03], [-0.0285, 0.0035, 0.0345], [-0.0345, 0.0012, 0.0415], [-0.0365, 0.0012, 0.0495], [-0.0325, 0.0012, 0.0555]];
    put(body, bar(loop, 0.001, 44, 9, { strands: 3, twist: 180 }), cord);
    const charm = group(body, [-0.0325, 0, 0.0555], [0, 0.55, 0]);
    shade(charm, 0.006, 0.009, 0.7, [0, 0.0085]);
    const lie = group(charm, [0, 0.0043, 0.003], [Math.PI / 2, 0, 0]);
    const trinket = crew(lie);
    const blue = mat('#0F3F8E', { rough: 0.3, metal: 0.35, shine: 1.3 });
    trinket.put(blue, block(0.0076, 0.0008, 0.0076, 0.0002), [0, 0.0004, 0]);
    trinket.put(blue, block(0.0064, 0.0104, 0.0064, 0.0003), [0, 0.006, 0]);
    for (let q = 0; q < 4; q += 1) {
      const a = (q * Math.PI) / 2;
      const put2 = (m, geo, x, y, z) => trinket.put(m, geo, [Math.cos(a) * x + Math.sin(a) * z, y, -Math.sin(a) * x + Math.cos(a) * z], [0, a, 0]);
      put2(blue, block(0.0009, 0.011, 0.0009, 0.0002), 0.0033, 0.0062, 0.0033);
      for (const s of [-1, 1]) { put2(chrome, block(0.0022, 0.0015, 0.0002, 0.00006), s * 0.0014, 0.0096, 0.0033); for (const y of [0.0026, 0.005, 0.0074]) put2(blue, block(0.0021, 0.0018, 0.0003, 0.00012), s * 0.0014, y, 0.0033); }
      put2(chrome, block(0.0058, 0.0008, 0.0004, 0.0001), 0, 0.0114, 0.0035);
    }
    trinket.put(blue, block(0.0074, 0.0011, 0.0074, 0.0002), [0, 0.0116, 0]);
    trinket.put(blue, new THREE.ConeGeometry(0.0046, 0.0011, 4).rotateY(Math.PI / 4), [0, 0.0127, 0]);
    trinket.put(chrome, new THREE.SphereGeometry(0.0007, 14, 10), [0, 0.0137, 0]);
    trinket.done();
    lie.scale.setScalar(1.12);
    // It lies with its foot away from the ring in its roof.
    lie.rotation.set(-Math.PI / 2, Math.PI, 0);
    lie.position.set(0, 0.0043, 0.0148 * 1.12);

    const flip = spring(0, 15, 0.52);
    const mastUp = spring(0, 11, 0.6);
    const jig = spring(0, 21, 0.14);
    const state = { count: 0, now: 0, from: null, mode: 'idle', open: 0, shake: 0, step: 0, slide: 0, turn: 0, light: 0, call: 0, sig: 0, missed: 17, outer: 0, outMode: 'off', drawn: '', answered: 0, tick: 0, began: null };
    const redraw = (texture, draw) => { const c = texture.image; const pen = c?.getContext?.('2d'); if (!pen) return; draw(pen, c.width, c.height); texture.needsUpdate = true; };
    // Buzzing on a seat: a low motor, and the case rattling on what it lies on.
    const buzz = (at, len) => { sounds.tone(148, { at, len, level: 0.06, wave: 'sawtooth', band: 520, attack: 0.02 }); sounds.tone(74, { at, len, level: 0.06, wave: 'square', band: 240, attack: 0.02 }); for (let k = 0; k < len * 24; k += 1) sounds.air(1900, { at: at + k / 24, len: 0.02, level: 0.012 }); play.go(len, (p) => { state.shake = p < 1 ? Math.min(1, p * 8, (1 - p) * 8) : 0; }, at); };
    const unfold = (at) => { play.at(at, () => { flip.to = OPEN; state.open = 1; jig.push(2); }); sounds.click(at, 0.06, 2600); sounds.air(700, { at, to: 1800, len: 0.12, level: 0.03 }); sounds.click(at + 0.17, 0.07, 1700); [0, 4, 7].forEach((n, k) => sounds.tone(1319 * 2 ** (n / 12), { at: at + 0.24 + k * 0.05, len: 0.09, level: 0.022, wave: 'triangle' })); };
    const snap = (at) => { play.at(at, () => { flip.to = -0.02; state.open = 0; mastUp.to = 0; }); play.at(at + 0.19, () => { jig.push(4); state.step = 1; }); sounds.air(1500, { at, to: 500, len: 0.16, level: 0.03 }); sounds.click(at + 0.17, 0.13, 1500); sounds.thud(at + 0.17, 0.07, 170); };
    const chatter = (at, len) => {
      const from = state.now;
      // A voice with no words in it: up at the ends, hardly a breath between.
      let w = at;
      for (let k = 0; w < at + len; k += 1) {
        const f = 430 + 210 * hash(k * 2.3) + 120 * Math.sin(k * 0.8);
        const long = 0.055 + 0.1 * hash(k * 4.1);
        const due = w;
        // Said as its moment comes, so that hanging up stops her.
        play.at(due, () => { if (state.now - from - due < 0.25) sounds.tone(f, { to: f * (0.78 + 0.6 * hash(k * 6.7)), len: long, level: 0.032, wave: 'sawtooth', band: 1500, q: 3, attack: 0.012 }); });
        w += long * 0.92 + (hash(k * 9.3) > 0.88 ? 0.16 : 0.01);
      }
    };

    return {
      group: g,
      line: (ctx) => (ctx.waiting ? ctx.waiting + ' is calling' : ['Somebody left their phone. In 2005', 'Five bars. And the rest', 'You could always hang up'][state.count % 3]),
      click(part, ctx) {
        // In the middle of Mum it hangs up on her. Any other move is let finish.
        const cut = state.mode === 'mum' && state.call > 0.03 && state.call < 1 && state.open;
        if (play.busy && !cut) return;
        if (cut) { play.clear(); state.shake = 0; state.from = null; ctx.say?.('She is going to mention this'); }
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) {
          state.mode = ctx.waiting ? 'calling' : 'signal';
          state.sig = 0;
          state.outMode = ctx.waiting ? 'calling' : 'clock';
          play.go(0.25, (p) => { state.outer = p; });
          buzz(0.05, 0.42);
          buzz(0.62, 0.42);
          play.go(1.05, (p) => { state.slide = 0.0065 * p; state.turn = -0.09 * p; }, 0.05);
          unfold(1.25);
          play.at(1.7, () => { mastUp.to = 1; });
          sounds.ratchet(9, 0.03, { at: 1.72, level: 0.02, f: 3600 });
          play.go(3.4, (p) => { state.sig = p; }, 1.9);
          if (!ctx.waiting) for (let k = 0; k < 13; k += 1) sounds.tone(440 * 2 ** ((k * 2) / 12), { at: 1.95 + k * 0.185, len: 0.13, level: 0.02 + 0.0008 * k, wave: 'triangle' });
          sounds.tune([24, 28, 31, 36], 0.07, 440, { at: 5.0, level: 0.03, of: 'glass' });
        } else if (n === 1) {
          // She rings; it puts up with it as long as it can.
          sounds.tune([12, 7, 12, 16, 14, 12, 7, 9], 0.13, 660, { at: 0, level: 0.035, len: 0.3 });
          buzz(0.1, 0.5);
          state.mode = 'calling';
          state.from = 'Mum';
          play.at(1.3, () => { state.mode = 'mum'; state.from = null; state.call = 0; });
          play.go(6.85, (p) => { state.call = p; }, 1.3);
          chatter(1.4, 6.5);
          play.at(2.4, () => ctx.tell('ring', ctx.t));
          play.go(2.4, (p) => { flip.to = OPEN - 0.62 * ease(p); }, 3.2);
          play.at(5.7, () => { flip.to = OPEN + 0.12; jig.push(2); });
          play.go(1.5, (p) => { flip.to = OPEN - 0.5 * ease(p); }, 6.5);
          play.at(8.15, () => { flip.to = OPEN; });
        } else {
          state.missed += 1;
          snap(0.1);
          play.at(0.16, () => { state.outMode = 'missed'; state.outer = 1; });
          buzz(1.5, 0.2);
          play.go(0.9, (p) => { state.slide = 0.0065 * (1 - ease(p)); state.turn = -0.09 * (1 - ease(p)); }, 1.5);
          play.go(0.5, (p) => { state.outer = 1 - p; }, 5.2);
        }
      },
      frame(t, dt, ctx) {
        state.now = t;
        play.tick(t);
        // Rung back from the corridor, it answers by itself, listens, and thinks better of it.
        const back = ctx.heard('ring2');
        if (back !== undefined && back !== state.answered && !play.busy) {
          state.answered = back;
          if (ctx.t - back < 20 && !state.open) {
            state.mode = 'calling';
            state.from = 'the corridor';
            state.outMode = 'calling';
            play.go(0.2, (p) => { state.outer = p; });
            buzz(0.1, 0.5);
            buzz(0.9, 0.5);
            unfold(1.7);
            chatter(2.6, 1.2);
            snap(5);
            play.go(0.5, (p) => { state.outer = 1 - p; if (p === 1) state.from = null; }, 6);
          } else if (ctx.t - back < 20) {
            // Already open: the corridor cuts in, has its say, and rings off.
            const was = state.mode;
            state.mode = 'calling';
            state.from = 'the corridor';
            buzz(0.1, 0.5);
            play.at(0.9, () => { flip.to = OPEN - 0.3; });
            chatter(1, 1.6);
            play.at(2.9, () => { flip.to = OPEN; state.mode = was; state.from = null; });
          }
        }
        // A session waits: it lights up, and shifts about every few seconds.
        if (ctx.waiting && !play.busy && !state.open) {
          state.outMode = 'calling';
          state.outer = Math.min(1, state.outer + dt * 4);
          state.began ??= t;
          if (t - state.began > 7) { state.began = t; buzz(0, 0.35); buzz(0.5, 0.35); }
        } else if (!ctx.waiting && !play.busy && state.outMode === 'calling' && !state.open) state.outer = Math.max(0, state.outer - dt * 3);
        // Open already when a session begins to wait: its name comes up, and goes when it is answered.
        if (state.open && !play.busy) { if (ctx.waiting) state.mode = 'calling'; else if (state.mode === 'calling') { state.mode = 'signal'; state.sig = 1; } }
        const a = clamp(flip.tick(dt), -0.004, 2.7);
        if (a <= -0.003 && flip.to < 0) flip.value = Math.max(flip.value, -0.004);
        lid.rotation.x = -Math.max(0, a);
        const m = clamp(mastUp.tick(dt), 0, 1.15);
        mast.forEach((r, k) => { r.position.z = -0.004 - 0.021 * k * m; r.scale.z = 0.05 + 0.95 * m; });
        stub.position.z = -0.0056 - 0.0625 * m;
        pole.rotation.x = 0.8 * m;
        const s = state.shake;
        body.position.set(state.slide + s * 0.00035 * Math.sin(t * 173), 0.0003 * s * Math.abs(Math.sin(t * 151)), 0);
        body.rotation.y = 0.22 + state.turn + s * 0.006 * Math.sin(t * 139);
        under.position.x = body.position.x;
        if (s > 0.2 && Math.sin(t * 40) > 0.9) jig.push(0.9);
        const j = jig.tick(dt);
        charm.rotation.y = 0.55 + j * 0.1;
        // Screens and keys: on with the lid, drawn a dozen times a second while anything moves in them.
        state.light += ((state.open ? 1 : 0) - state.light) * (1 - Math.exp(-dt * 9));
        screen.color.setScalar(0.001 + 1.02 * state.light);
        cap.emissiveIntensity = 1.5 * state.light;
        spark.color.set('#6CC8FF').multiplyScalar(0.12 + state.light * (0.7 + 0.5 * Math.sin(t * 5)));
        shine.material.opacity = 0.2 * state.light;
        shine.position.set(0, 0.034, -0.032);
        window2.color.setScalar((LOW ? 0.02 : 0.12) + 0.95 * state.outer);
        flood.material.opacity = 0.22 * state.outer * (1 - state.light);
        wink.material.opacity = Math.max(state.outer * 0.6, bump(clamp(((t * 0.3) % 1) * 6)) * 0.9);
        bead.color.set('#6CC8FF').multiplyScalar(0.12 + wink.material.opacity);
        state.tick += dt;
        if (state.tick > 1 / 14) {
          state.tick = 0;
          const name = state.from ?? ctx.waiting ?? 'nobody';
          if (state.light > 0.02) {
            const key = state.mode === 'signal' && state.sig >= 1 ? 'landed' : state.mode === 'mum' && state.call >= 1 ? 'ended' : null;
            if (key === null || state.drawn !== key) redraw(wide, (pen, w, h) => { if (state.mode === 'mum' && state.call < 1) inside.mum(pen, w, h, state.call, t); else if (state.mode === 'mum') { inside.ended(pen, w, h); } else if (state.mode === 'calling') inside.calling(pen, w, h, name, t, state.from === 'Mum' ? state.missed + ' missed' : undefined); else inside.signal(pen, w, h, state.sig, t); });
            state.drawn = key ?? '';
          }
          const says = state.outer > 0.01 ? state.outMode + name + state.missed + (state.outMode === 'calling' ? Math.floor(t * 3) % 3 : '') : 'off';
          if (says !== state.says) { state.says = says; redraw(small, (pen, w, h) => outside(pen, w, h, state.outer > 0.01 ? state.outMode : 'off', t, name, state.missed)); }
        }
      },
    };
  },
};
