// A pocket phone on the jump seat, its battery cover missing. When it rings it turns itself
// over. The bars go up as the year runs away. Mum can get through to any of them.
import { THREE, mat, metals, lit, put, group, shade, halo, clockwork, spring, sounds, canvasTex, sheet, lathe, block, crew, weld, cut, roundRect, hash, mix, ease, clamp, disc, TAU, FACE } from './craft.js';

const [WIDE, LONG] = [0.048, 0.122];
const BASE = 0.014;
const OPEN = Math.PI;
const REST = -2.47;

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
// The LCD and the label under the missing cover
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
// The ink has rubbed away where the spring presses against the cell.
function label(pen, w, h) {
  sky(pen, w, h, '#E0DCD4', '#FFFCF5');
  pen.fillStyle = '#514A48';
  pen.font = 'bold 19px Arial, sans-serif';
  pen.fillText('Li-ion    3.7 V     900 mAh', 63, 100);
  pen.font = '16px monospace';
  pen.fillText('TYPE  BL-5C              0670401', 63, 123);
  for (let x = 64, i = 0; x < w - 49; i += 1) {
    const width = 2 + 2 * Math.floor(4 * hash(i + 5));
    pen.fillRect(x, 134, width, 34);
    x += width + 2 + 2 * Math.floor(3 * hash(i * 1.7));
  }
  pen.font = '16px monospace';
  pen.fillText('6 405 111 298 026    5.5 / APPLE / 26', 64, 187);
  pen.fillText('RECHARGEABLE BATTERY', 64, 210);
  pen.fillText('Do not short circuit.', 64, 231);
  pen.fillText('Do not dispose of in fire.', 64, 251);
  pen.textAlign = 'right';
  pen.font = 'bold 28px Arial, sans-serif';
  pen.fillText('NOKIA', w - 42, 249);
  pen.font = 'bold 20px Arial, sans-serif';
  pen.fillText('CE  0434', w - 47, 222);
  for (let k = 0; k < 150; k += 1) {
    pen.fillStyle = 'rgba(255,250,240,0.26)';
    pen.fillRect(w * hash(k), h * hash(k * 2.7), 4 + 39 * hash(k * 7), 1.5);
  }
}

export default {
  id: 'superphone',
  line: 'Somebody left their phone. In 2005',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const under = shade(g, 0.026, 0.064, 0.76);
    const pivot = group(g, [0, 0.009, 0], [0, REST, Math.PI]);
    const body = group(pivot, [0, -BASE / 2, 0]);
    const paint = mat('#696974', { rough: 0.8, tinted: true, shine: 0.25 });
    const rim = mat('#41414B', { rough: 0.72, tinted: true, shine: 0.29 });
    const grey = mat('#545562', { rough: 0.71, shine: 0.35 });
    const dark = mat('#303239', { rough: 0.62, shine: 0.38 });
    const chrome = metals.silver();
    const black = mat('#05060A', { rough: 0.52, metal: 0.9, shine: 0.12 });

    put(body, rubbed(shell(WIDE, LONG, 0.011, rolled(BASE, 0.0035, 0.0028, WIDE / 2), 7)), rim);
    const still = crew(body);
    still.put(dark, shell(WIDE + 0.0002, LONG + 0.0002, 0.011, [[0.0005, 0], [0, 0.0003], [0, 0.001], [0.0005, 0.0013]]), [0, 0.005, 0]);
    still.put(dark, new THREE.CylinderGeometry(0.0017, 0.0017, 0.001, 16).rotateX(Math.PI / 2), [0, 0.007, LONG / 2]);
    still.put(grey, block(0.0016, 0.004, 0.018, 0.0009), [-WIDE / 2, 0.008, -0.022]);

    // On the back the camera housing stops abruptly at the open battery well.
    const capShape = shell(0.046, 0.041, 0.009, rolled(0.0032, 0.00045, 0.0011, 0.023));
    // Straight edge across the cell, rounded corners only at the end of the phone.
    const pos = capShape.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      if (pos.getZ(i) < -0.011) pos.setZ(i, -0.0205 + (pos.getZ(i) + 0.0205) * 0.08);
    }
    capShape.computeVertexNormals();
    put(body, rubbed(capShape).rotateX(Math.PI), paint, [0, 0.0004, -0.0395]);
    const eye = [0.009, -0.00284, -0.029];
    still.put(dark, lathe([[0.0065, 0], [0.0061, 0.00055], [0.0054, 0.00068], [0.0049, 0.0002]], 36, 2), eye, [Math.PI, 0, 0]);
    still.put(black, lathe([[0.0053, 0], [0.005, 0.00034], [0.0034, 0.00056], [0, 0.00067]], 36, 2), eye, [Math.PI, 0, 0]);
    still.put(black, new THREE.CylinderGeometry(0.0032, 0.0032, 0.0002, 28), [eye[0], -0.00349, eye[2]]);
    still.put(dark, block(0.043, 0.0013, 0.067, 0.0006), [0, -0.0005, 0.0145]);
    for (const side of [-1, 1]) {
      still.put(grey, block(0.0022, 0.0028, 0.069, 0.0005), [side * 0.0211, -0.0009, 0.015]);
      for (const z of [-0.009, 0.031]) still.put(dark, block(0.0023, 0.00045, 0.008, 0.0001), [side * 0.0211, -0.0022, z]);
    }
    still.put(grey, block(0.039, 0.0016, 0.064, 0.00065), [0, -0.0016, 0.0145]);
    const sticker = mat('#F4E6E4', { rough: 0.91, shine: 0.4, map: canvasTex(576, 342, label) });
    put(body, new THREE.PlaneGeometry(0.062, 0.037).rotateX(Math.PI / 2).rotateY(Math.PI / 2), sticker, [0, -0.00248, 0.0145]);
    // Spring catch at the foot, and the two slots the cover used to clip into.
    still.put(grey, block(0.03, 0.0016, 0.008, 0.0007), [0, -0.0007, 0.052]);
    still.put(dark, block(0.018, 0.0007, 0.0045, 0.0003), [0, -0.0017, 0.052]);
    still.put(grey, block(0.016, 0.0012, 0.0034, 0.0004), [0, -0.0021, 0.052]);
    for (const x of [-0.016, 0.016]) {
      still.put(black, block(0.002, 0.001, 0.003, 0.0003), [x, -0.00045, 0.051]);
      still.put(dark, new THREE.CylinderGeometry(0.00165, 0.00165, 0.0006, 14), [x, 0, 0.055]);
      still.put(grey, new THREE.CylinderGeometry(0.0012, 0.0012, 0.0007, 12), [x, 0, 0.055]);
    }
    for (let i = -1; i <= 1; i += 1) still.put(dark, block(0.009, 0.0003, 0.00042, 0.00008), [0, -0.0027, 0.052 + i * 0.00087]);

    const deck = group(body, [0, 0, 0.017]);
    still.put(dark, block(0.041, 0.0006, 0.052, 0.00025), [0, BASE - 0.00005, 0.029]);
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
    const pads = weld(keys);
    const pv = pads.attributes.position;
    for (let i = 0; i < pv.count; i += 1) pads.attributes.uv.setXY(i, pv.getX(i) / padWide + 0.5, 0.5 - (pv.getZ(i) - padMid) / padLong);
    put(deck, pads, cap);
    // The round key that goes four ways, a chrome ring with a jewel in it.
    still.put(chrome, lathe([[0.0036, 0], [0.0064, 0, 1], [0.0066, 0.0006], [0.0062, 0.0014], [0.005, 0.0017], [0.0038, 0.0013], [0.0034, 0.0006]], 40, 2), [0, BASE + 0.0002, 0.0108]);
    still.put(dark, lathe([[0.0032, 0], [0.003, 0.0011], [0, 0.0015]], 32, 3), [0, BASE + 0.0002, 0.0108]);

    // The one display and the speaker grille above it.
    still.put(dark, cut(roundRect(0.041, 0.052, 0.004), 0.001, 0.0004, 5).rotateX(-Math.PI / 2), [0, BASE, -0.024]);
    for (let i = -2; i <= 2; i += 1) still.put(black, block(0.0012, 0.0005, 0.003, 0.0002), [i * 0.0022, BASE, -0.054]);
    still.done();
    const wide = canvasTex(240, 300, inside.idle);
    const screen = lit('#FFFFFF', 0.001, { map: wide });
    put(body, new THREE.PlaneGeometry(0.0366, 0.0458).rotateX(-Math.PI / 2), screen, [0, BASE + 0.0011, -0.024]);
    const shine = halo(body, '#7AB8FF', 0.092, [0, BASE + 0.009, -0.024], 0);

    const flip = spring(0, 13, 0.74);
    const jig = spring(0, 21, 0.14);
    const state = { count: 0, now: 0, from: null, mode: 'idle', open: 0, shake: 0, slide: 0, turn: 0, light: 0, call: 0, sig: 0, missed: 17, notice: 0, noticeMode: 'off', drawn: '', answered: 0, tick: 0, began: null };
    const redraw = (texture, draw) => { const c = texture.image; const pen = c?.getContext?.('2d'); if (!pen) return; draw(pen, c.width, c.height); texture.needsUpdate = true; };
    // Buzzing on a seat: a low motor, and the case rattling on what it lies on.
    const buzz = (at, len) => { sounds.tone(148, { at, len, level: 0.06, wave: 'sawtooth', band: 520, attack: 0.02 }); sounds.tone(74, { at, len, level: 0.06, wave: 'square', band: 240, attack: 0.02 }); for (let k = 0; k < len * 24; k += 1) sounds.air(1900, { at: at + k / 24, len: 0.02, level: 0.012 }); play.go(len, (p) => { state.shake = p < 1 ? Math.min(1, p * 8, (1 - p) * 8) : 0; }, at); };
    const answer = (at) => { play.at(at, () => { flip.to = OPEN; state.open = 1; jig.push(2); }); sounds.click(at, 0.06, 2600); sounds.air(700, { at, to: 1800, len: 0.12, level: 0.03 }); sounds.click(at + 0.17, 0.07, 1700); [0, 4, 7].forEach((n, k) => sounds.tone(1319 * 2 ** (n / 12), { at: at + 0.24 + k * 0.05, len: 0.09, level: 0.022, wave: 'triangle' })); };
    const snap = (at) => { play.at(at, () => { state.open = 0; }); play.at(at + 0.19, () => { jig.push(4); }); sounds.air(1500, { at, to: 500, len: 0.16, level: 0.03 }); sounds.click(at + 0.17, 0.13, 1500); sounds.thud(at + 0.17, 0.07, 170); };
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
        const hangUp = state.mode === 'mum' && state.call > 0.03 && state.call < 1 && state.open;
        if (play.busy && !hangUp) return;
        if (hangUp) { play.clear(); state.shake = 0; state.from = null; ctx.say?.('She is going to mention this'); }
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) {
          state.mode = ctx.waiting ? 'calling' : 'signal';
          state.sig = 0;
          state.noticeMode = ctx.waiting ? 'calling' : 'clock';
          play.go(0.25, (p) => { state.notice = Math.max(state.notice, p); });
          buzz(0.05, 0.42);
          buzz(0.62, 0.42);
          play.go(1.05, (p) => { state.slide = 0.0065 * p; state.turn = -0.09 * p; }, 0.05);
          answer(1.25);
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
          play.at(0.16, () => { state.noticeMode = 'missed'; state.notice = 1; });
          buzz(1.5, 0.2);
          play.go(0.9, (p) => { state.slide = 0.0065 * (1 - ease(p)); state.turn = -0.09 * (1 - ease(p)); }, 1.5);
          play.go(0.5, (p) => { state.notice = 1 - p; }, 5.2);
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
            state.noticeMode = 'calling';
            play.go(0.2, (p) => { state.notice = Math.max(state.notice, p); });
            buzz(0.1, 0.5);
            buzz(0.9, 0.5);
            answer(1.7);
            chatter(2.6, 1.2);
            snap(5);
            play.go(0.5, (p) => { state.notice = 1 - p; if (p === 1) state.from = null; }, 6);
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
          state.noticeMode = 'calling';
          state.notice = Math.min(1, state.notice + dt * 4);
          state.began ??= t;
          if (t - state.began > 7) { state.began = t; buzz(0, 0.35); buzz(0.5, 0.35); }
        } else if (!ctx.waiting && !play.busy && state.noticeMode === 'calling' && !state.open) state.notice = Math.max(0, state.notice - dt * 3);
        // Open already when a session begins to wait: its name comes up, and goes when it is answered.
        if (state.open && !play.busy) { if (ctx.waiting) state.mode = 'calling'; else if (state.mode === 'calling') { state.mode = 'signal'; state.sig = 1; } }
        // Roll the entire handset. A waiting caller turns it over too, just long enough
        // to show the name. Lift the low edge clear of the seat throughout the roll.
        const s = state.shake;
        if (s > 0.2 && Math.sin(t * 40) > 0.9) jig.push(0.9);
        if (!state.open) {
          // The clock, the caller and missed calls all use the front display. Tip the
          // handset part way over for a notification and finish the roll to answer.
          const preview = state.noticeMode === 'clock' ? 0.74 : state.noticeMode === 'missed' ? 0.8 : 0.92;
          flip.to = OPEN * preview * ease(state.notice);
        }
        const a = Math.max(0, flip.tick(dt));
        const up = clamp(a / OPEN);
        const tilt = 0.48 * up;
        const yaw = mix(REST, 0, Math.max(ctx.k ?? 0, up));
        pivot.rotation.set(tilt, yaw + state.turn + s * 0.006 * Math.sin(t * 139), OPEN - a + jig.tick(dt) * 0.08, 'YXZ');
        const lift = 0.009 + 0.024 * Math.abs(Math.sin(a)) + 0.002 * up + 0.062 * Math.sin(tilt);
        pivot.position.set(state.slide + s * 0.00035 * Math.sin(t * 173), lift + 0.0003 * s * Math.abs(Math.sin(t * 151)), 0);
        under.position.x = pivot.position.x;
        under.rotation.y = yaw + state.turn;
        state.light += ((state.open ? 1 : state.notice) - state.light) * (1 - Math.exp(-dt * 9));
        screen.color.setScalar(0.001 + 1.02 * state.light);
        cap.emissiveIntensity = 1.5 * state.light;
        shine.material.opacity = 0.2 * state.light;
        state.tick += dt;
        if (state.tick > 1 / 14) {
          state.tick = 0;
          const name = state.from ?? ctx.waiting ?? 'nobody';
          if (state.light <= 0.02) return;
          const mode = state.open ? state.mode : state.noticeMode;
          const key = mode === 'signal' && state.sig >= 1 ? 'landed' : mode === 'mum' && state.call >= 1 ? 'ended' : null;
          if (key === null || state.drawn !== key) redraw(wide, (pen, w, h) => {
            if (mode === 'mum' && state.call < 1) inside.mum(pen, w, h, state.call, t);
            else if (mode === 'mum') inside.ended(pen, w, h);
            else if (mode === 'calling') inside.calling(pen, w, h, name, t, state.from === 'Mum' ? state.missed + ' missed' : undefined);
            else if (mode === 'missed' || mode === 'clock') {
              sky(pen, w, h, '#123A7C', '#04102C');
              status(pen, w, 5);
              words(pen, mode === 'clock' ? '2005' : state.missed + ' missed', w / 2, 140, 40);
              words(pen, mode === 'clock' ? 'give or take' : 'Mum', w / 2, 188, 27);
            } else inside.signal(pen, w, h, state.sig, t);
          });
          state.drawn = key ?? '';
        }
      },
    };
  },
};
