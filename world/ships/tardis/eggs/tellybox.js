// A portable television of 1953 in walnut and cream bakelite, left among the spares with its flex coiled
// beside it and its plug in nothing. Click it: a dot, a line, a picture that rolls, and the test card,
// with a mark for everyone at work (after six it is the night programme). Click again: the announcer,
// very prim, leans in, and static feels its way out of the glass towards you. Click again: she objects,
// and goes to a line, a dot and a tut. The lower knob changes the channel: fog, a rocket, a weather
// map with two suns. Once she is on, she is on all of them.
import { THREE, canvasTex, clamp, mix, ease, bump, out, clockwork, spring, sounds, mat, metals, stuffs, glass, lathe, cut, shape, roundRect, put, group, shade, halo, crew, join, bar, sheet, block, tiled, cloud, hash, gallifreyan, ring, disc, FACE, TAU } from './craft.js';

const [W, H, D] = [0.22, 0.185, 0.15];
const FOOT = 0.009;
const [SX, SY, SW, SH] = [-0.026, 0.014, 0.142, 0.112];      // the screen: its middle on the face, its size
const [PW, PH] = [128, 102];                                  // the picture

///////////////
// The picture
///////////////

const grey = (v, a = 1) => 'rgba(' + Math.round(v * 0.93) + ',' + Math.round(v) + ',' + Math.round(Math.min(255, v * 1.06)) + ',' + a + ')';
function blank(pen, v) { pen.fillStyle = grey(v); pen.fillRect(0, 0, PW, PH); }

function card(pen, t, working, night) {
  blank(pen, night ? 26 : 128);
  pen.strokeStyle = grey(night ? 70 : 205);
  pen.lineWidth = 1;
  for (let x = 4; x < PW; x += 12) { pen.beginPath(); pen.moveTo(x + 0.5, 0); pen.lineTo(x + 0.5, PH); pen.stroke(); }
  for (let y = 3; y < PH; y += 12) { pen.beginPath(); pen.moveTo(0, y + 0.5); pen.lineTo(PW, y + 0.5); pen.stroke(); }
  const [x, y] = [64, 47];
  pen.fillStyle = grey(night ? 12 : 236);
  disc(pen, x, y, 41);
  pen.lineWidth = 2;
  pen.strokeStyle = grey(night ? 210 : 20);
  ring(pen, x, y, 41);
  if (night) {
    for (let k = 0; k < 22; k += 1) { pen.fillStyle = grey(255, 0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + k * 2))); disc(pen, x + (hash(k) - 0.5) * 66, y + (hash(k * 3) - 0.6) * 46, 0.6 + hash(k * 5)); }
    pen.fillStyle = grey(245);
    disc(pen, 77, 30, 10);
    pen.fillStyle = grey(12);
    disc(pen, 72, 27, 9);
    // The roofs, and a police box asleep on one of them.
    pen.fillStyle = grey(84);
    pen.beginPath();
    pen.moveTo(27, 64); pen.lineTo(38, 54); pen.lineTo(49, 63); pen.lineTo(62, 63); pen.lineTo(75, 52); pen.lineTo(88, 63); pen.lineTo(101, 63); pen.lineTo(93, 76); pen.lineTo(35, 76);
    pen.fill();
    pen.fillStyle = grey(150);
    pen.fillRect(51, 46, 10, 18);
    pen.fillStyle = grey(250, 0.55 + 0.45 * Math.sin(t * 2));
    pen.fillRect(55, 43, 2, 3);
    pen.fillRect(52.5, 49, 3, 3); pen.fillRect(56.5, 49, 3, 3);
  } else {
    gallifreyan(pen, x, y - 5, 25, grey(24), 3);
    for (let k = 0; k < 7; k += 1) { pen.fillStyle = grey(10 + k * 38); pen.fillRect(x - 28 + k * 8, 70, 8, 6); }
  }
  pen.fillStyle = grey(night ? 225 : 14);
  pen.fillRect(20, 77, 88, 16);
  pen.fillStyle = grey(night ? 14 : 245);
  pen.textAlign = 'center';
  pen.font = 'bold 10px ' + FACE;
  pen.fillText(night ? 'NIGHT PROGRAMME' : working === null ? 'PLEASE STAND BY' : working ? working + ' AT WORK' : 'ALL AT TEA', 64, 88.6, 82);
  for (const [a, b] of [[0, 0], [PW - 11, 0], [0, PH - 11], [PW - 11, PH - 11]]) { pen.fillStyle = grey(10); pen.fillRect(a, b, 11, 11); pen.fillStyle = grey(245); pen.fillRect(a + 3, b + 3, 5, 5); }
}
function fog(pen, t) {
  blank(pen, 70);
  pen.fillStyle = grey(38);
  pen.fillRect(80, 22, 5, 80);
  pen.fillRect(74, 18, 17, 5);
  const g = pen.createRadialGradient(82, 26, 1, 82, 26, 40);
  g.addColorStop(0, grey(255)); g.addColorStop(0.2, grey(230, 0.6)); g.addColorStop(1, grey(200, 0));
  pen.fillStyle = g;
  pen.fillRect(30, 0, 98, 80);
  // Someone in a hat goes by, and has always just gone.
  const x = ((t * 9) % 190) - 30;
  pen.fillStyle = grey(30);
  disc(pen, x, 52, 5); pen.fillRect(x - 9, 46, 18, 2.5); pen.fillRect(x - 5, 40, 10, 7);
  pen.beginPath(); pen.moveTo(x - 5, 56); pen.lineTo(x + 5, 56); pen.lineTo(x + 11, 102); pen.lineTo(x - 11, 102); pen.fill();
  for (let k = 0; k < 9; k += 1) {
    const [a, b, r] = [((hash(k) * 200 + t * (4 + 7 * hash(k * 3))) % 200) - 36, 40 + hash(k * 7) * 62, 22 + 22 * hash(k * 5)];
    const f = pen.createRadialGradient(a, b, 0, a, b, r);
    f.addColorStop(0, grey(205, 0.5)); f.addColorStop(1, grey(205, 0));
    pen.fillStyle = f;
    pen.fillRect(a - r, b - r, r * 2, r * 2);
  }
}
function rocket(pen, t) {
  blank(pen, 16);
  for (let k = 0; k < 40; k += 1) { pen.fillStyle = grey(140 + 110 * hash(k * 9)); pen.fillRect(hash(k) * PW, (hash(k * 3) * PH + t * (10 + 24 * hash(k * 5))) % PH, 1.3, 1.3 + 2 * hash(k * 5)); }
  pen.save();
  pen.translate(64 + Math.sin(t * 1.3) * 5, 47 + Math.sin(t * 2.1) * 2);
  pen.rotate(0.16 + Math.sin(t * 1.1) * 0.05);
  // The string it hangs on.
  pen.strokeStyle = grey(120); pen.lineWidth = 0.8;
  pen.beginPath(); pen.moveTo(0, -34); pen.lineTo(0, -120); pen.stroke();
  pen.fillStyle = grey(255);
  pen.beginPath(); pen.moveTo(-6, 24); pen.lineTo(6, 24); pen.lineTo(0, 38 + 9 * Math.abs(Math.sin(t * 23))); pen.fill();
  pen.fillStyle = grey(120);
  pen.beginPath(); pen.moveTo(-8, 6); pen.lineTo(-20, 30); pen.lineTo(-6, 23); pen.lineTo(6, 23); pen.lineTo(20, 30); pen.lineTo(8, 6); pen.fill();
  pen.fillStyle = grey(222);
  pen.beginPath(); pen.moveTo(0, -36); pen.quadraticCurveTo(15, -8, 7, 24); pen.lineTo(-7, 24); pen.quadraticCurveTo(-15, -8, 0, -36); pen.fill();
  pen.fillStyle = grey(40); disc(pen, 0, -8, 5);
  pen.fillStyle = grey(170); disc(pen, -1, -9, 3);
  pen.restore();
}
function weather(pen, t) {
  blank(pen, 92);
  pen.fillStyle = grey(182);
  pen.beginPath();
  pen.moveTo(40, 12); pen.quadraticCurveTo(66, 4, 62, 26); pen.quadraticCurveTo(80, 34, 76, 54); pen.quadraticCurveTo(96, 62, 84, 82); pen.quadraticCurveTo(62, 100, 34, 90); pen.quadraticCurveTo(50, 72, 40, 58); pen.quadraticCurveTo(22, 40, 40, 12);
  pen.fill();
  pen.strokeStyle = grey(225, 0.8); pen.lineWidth = 1;
  for (let k = 0; k < 4; k += 1) { pen.beginPath(); pen.ellipse(20, 100, 34 + k * 20 + Math.sin(t + k), 24 + k * 17, -0.5, 0, TAU); pen.stroke(); }
  for (const [x, y, r, s] of [[96, 26, 9, 1], [112, 44, 5, -1.6]]) {
    pen.strokeStyle = grey(255); pen.lineWidth = 1.6;
    for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU + t * 0.4 * s; pen.beginPath(); pen.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2)); pen.lineTo(x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5)); pen.stroke(); }
    pen.fillStyle = grey(255); disc(pen, x, y, r);
  }
  pen.fillStyle = grey(20); pen.font = 'bold 9px ' + FACE; pen.textAlign = 'center';
  pen.fillText('41', 60, 50); pen.fillText('-6', 62, 78);
}

// The announcer, in a few strokes. near 0..1 how far she has leaned in; mouth 0..1 open; cross 0..1.
function announcer(pen, t, near, mouth, cross, look) {
  const k = mix(0.86, 1.62, near);
  pen.save();
  pen.translate(64 + Math.sin(t * 0.9) * 1.5, mix(50, 53, near));
  pen.rotate(Math.sin(t * 0.7) * 0.05 * (1 - cross));
  pen.scale(k, k);
  const fillOf = (v, path) => { pen.fillStyle = grey(v); pen.beginPath(); path(); pen.fill(); };
  // Frock, neck and pearls.
  fillOf(48, () => { pen.moveTo(-46, 66); pen.quadraticCurveTo(-42, 38, -13, 33); pen.lineTo(0, 46); pen.lineTo(13, 33); pen.quadraticCurveTo(42, 38, 46, 66); });
  fillOf(196, () => { pen.moveTo(-8, 16); pen.lineTo(8, 16); pen.lineTo(14, 34); pen.lineTo(0, 47); pen.lineTo(-14, 34); });
  pen.fillStyle = grey(255);
  for (let i = -5; i <= 5; i += 1) disc(pen, i * 2.4, 35.5 - i * i * 0.24, 1.35);
  // Hair, set that morning and not to be touched.
  pen.fillStyle = grey(58);
  for (const [x, y, r] of [[0, -20, 15], [-13, -14, 10], [13, -14, 10], [-18, -2, 8], [18, -2, 8], [-17, 10, 7.5], [17, 10, 7.5]]) disc(pen, x, y, r);
  pen.strokeStyle = grey(136); pen.lineWidth = 1.3;
  for (const s of [-1, 1]) for (const [x, y, r] of [[8, -22, 9], [18, -3, 5], [17, 10, 4.5]]) { pen.beginPath(); pen.arc(x * s, y, r, Math.PI * 1.1, Math.PI * 1.8); pen.stroke(); }
  fillOf(226, () => pen.ellipse(0, 0, 14, 18.5, 0, 0, TAU));
  // The wave over her brow.
  fillOf(58, () => { pen.moveTo(-15, -4); pen.quadraticCurveTo(-13, -20, 4, -20); pen.quadraticCurveTo(15, -18, 15, -4); pen.quadraticCurveTo(10, -14, 1, -13); pen.quadraticCurveTo(-10, -12, -15, -4); });
  const blink = Math.sin(t * 1.9) > 0.985 ? 0.15 : 1;
  for (const s of [-1, 1]) {
    fillOf(255, () => pen.ellipse(s * 6, -2, 3.7, 2.5 * blink + near * 0.6, 0, 0, TAU));
    pen.fillStyle = grey(14); disc(pen, s * 6 + look * 1.5, -1.9, 1.75 * blink);
    pen.strokeStyle = grey(24); pen.lineWidth = 1.2;
    pen.beginPath(); pen.moveTo(s * 2.4, -2.8); pen.quadraticCurveTo(s * 6, -6.2, s * 10.4, -4); pen.stroke();
    pen.lineWidth = 1.1;
    pen.beginPath(); pen.moveTo(s * 2.6, mix(-7.6, -5.4, cross)); pen.quadraticCurveTo(s * 6.6, mix(-11.4, -8.6, cross), s * 10.8, mix(-7.6, -9.6, cross)); pen.stroke();
  }
  pen.strokeStyle = grey(150); pen.lineWidth = 0.9;
  pen.beginPath(); pen.moveTo(0.8, -1); pen.lineTo(1.6, 4.6); pen.lineTo(-1.2, 5); pen.stroke();
  // The smile, which does not reach.
  const wide = mix(6, 7.6, near) * (1 - 0.5 * cross);
  fillOf(26, () => { pen.moveTo(-wide, 9 + cross); pen.quadraticCurveTo(-2, 7.6, 0, 8.8); pen.quadraticCurveTo(2, 7.6, wide, 9 + cross); pen.quadraticCurveTo(0, 13.5 + mouth * 6, -wide, 9 + cross); });
  if (cross < 0.5) fillOf(250, () => { pen.moveTo(-wide * 0.74, 9.4); pen.lineTo(wide * 0.74, 9.4); pen.quadraticCurveTo(0, 11.4 + mouth, -wide * 0.74, 9.4); });
  pen.restore();
}

///////////////
// The set
///////////////

const creamMap = () => { const m = tiled(canvasTex(256, 256, (pen, w, h) => {
  pen.fillStyle = '#F0E4C6'; pen.fillRect(0, 0, w, h);
  cloud(pen, w, h, 46, 'rgba(150,104,48,', 0.13, 4); cloud(pen, w, h, 30, 'rgba(255,250,232,', 0.25, 9);
  for (let k = 0; k < 60; k += 1) { pen.fillStyle = 'rgba(110,72,34,' + 0.22 * hash(k) + ')'; disc(pen, hash(k * 3) * w, hash(k * 7) * h, 0.5 + hash(k * 5)); }
})); m.repeat.set(5, 5); return m; };

export default {
  id: 'tellybox', area: 'console', place: 'under the console, among the spares', line: 'Not plugged in. It has never minded',
  build() {
    const g = new THREE.Group();
    shade(g, W * 0.56, D * 0.62, 0.7);
    const play = clockwork();
    const set = group(g, [0, 0, 0]);
    const body = group(set);
    const still = crew(body);
    const mid = FOOT + H / 2;
    const face = D / 2;
    const brass = metals.brass();
    // Its own walnut and hide, darker than the ship's: it has stood in a shop window.
    const [walnut, hide] = [stuffs.walnut().clone(), stuffs.hide().clone()];
    walnut.color.set('#A06A40'); walnut.envMapIntensity = 0.4;
    hide.color.set('#8A5636'); hide.envMapIntensity = 0.8;
    const cream = mat('#FFFFFF', { rough: 0.3, map: creamMap() });
    const brown = mat('#4A2A1A', { rough: 0.24, shine: 1.3 });
    const dark = mat('#14100D', { rough: 0.7 });
    still.put(walnut, cut(roundRect(W - 0.01, H - 0.01, 0.026), D, 0.005, 7), [0, mid, -D / 2]);
    // The front, cut for the tube and the speaker.
    const slits = [];
    for (let k = 0; k < 6; k += 1) { const s = new THREE.Path(); const y = 0.065 - k * 0.0092; s.moveTo(0.06, y - 0.0031); s.lineTo(0.09, y - 0.0031); s.absarc(0.09, y, 0.0031, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0.06, y + 0.0031); s.absarc(0.06, y, 0.0031, Math.PI / 2, Math.PI * 1.5, false); slits.push(s); }
    const hole = new THREE.Path(roundRect(SW, SH, 0.026).getPoints(7).map((p) => new THREE.Vector2(p.x + SX, p.y + SY)));
    still.put(cream, cut(shape(roundRect(W - 0.018, H - 0.018, 0.021), [hole, ...slits]), 0.011, 0.0014, 5), [0, mid, face - 0.001]);
    still.put(dark, new THREE.PlaneGeometry(0.044, 0.06), [0.075, mid + 0.042, face + 0.0072]);
    // Brass round the tube and round the front.
    const trim = (w, h, r, x, y, z, thick) => {
      const line = [];
      for (let q = 0; q < 4; q += 1) for (let k = 0; k <= 12; k += 1) { const a = (q + k / 12) * Math.PI / 2; line.push([(q === 0 || q === 3 ? 1 : -1) * (w / 2 - r), (q < 2 ? 1 : -1) * (h / 2 - r), Math.cos(a), Math.sin(a)]); }
      line.push(line[0]);
      still.put(brass, sheet(7, line.length - 1, (u, v) => { const [cx, cy, nx, ny] = line[Math.round(v * (line.length - 1))]; const o = r + Math.cos(u * TAU) * thick; return [x + cx + nx * o, y + mid + cy + ny * o, z - Math.sin(u * TAU) * thick]; }, (u, v) => [u * 0.05, v * 2], true));
    };
    trim(SW - 0.001, SH - 0.001, 0.026, SX, SY, face + 0.0098, 0.0017);
    trim(W - 0.013, H - 0.013, 0.024, 0, 0, face + 0.0012, 0.0014);
    // Feet, the pressed back with its vents, and four screws.
    for (const x of [-1, 1]) for (const z of [-1, 1]) still.put(dark, lathe([[0, 0], [0.007, 0, 1], [0.0085, 0.002], [0.0075, FOOT + 0.002]], 18, 1), [x * 0.08, 0, z * 0.052]);
    const board = mat('#5E3E2A', { rough: 0.85, shine: 0.6 });
    still.put(board, cut(roundRect(W - 0.03, H - 0.03, 0.018), 0.006, 0.0015, 5), [0, mid, -D / 2 - 0.005]);
    for (let k = 0; k < 6; k += 1) still.put(dark, block(0.1, 0.0032, 0.001, 0.0004), [0, mid + 0.045 - k * 0.009, -D / 2 - 0.0053]);
    for (const x of [-1, 1]) for (const y of [-1, 1]) still.put(brass, new THREE.SphereGeometry(0.0034, 12, 6), [x * 0.082, mid + y * 0.064, -D / 2 - 0.004], [0, 0, 0], [1, 1, 0.5]);
    still.put(brown, lathe([[0.028, 0], [0.026, 0.02], [0.022, 0.025], [0, 0.026]], 32, 2), [0.045, mid - 0.03, -D / 2 - 0.003], [-Math.PI / 2, 0, 0]);
    // A strap to carry it by, on two brass lugs.
    const top = FOOT + H;
    still.put(hide, sheet(20, 12, (u, v) => { const a = v * TAU; return [(u - 0.5) * 0.112, top + 0.004 + 0.017 * Math.sin(u * Math.PI) ** 0.6 + Math.sin(a) * 0.0024, 0.03 + Math.cos(a) * 0.009]; }, (u, v) => [u * 0.11, v * 0.03], false));
    for (const x of [-1, 1]) still.put(brass, block(0.013, 0.008, 0.021, 0.0016), [x * 0.057, top + 0.0025, 0.03]);
    // The flex, coiled beside it, and its plug in nothing at all.
    const flex = [[0.058, mid - 0.048, -D / 2 - 0.012], [0.072, 0.03, -D / 2 - 0.02], [0.09, 0.0035, -0.078]];
    for (let k = 0; k <= 22; k += 1) { const a = -1.2 - (k / 22) * TAU * 1.9; flex.push([0.143 + Math.cos(a) * (0.024 + 0.003 * Math.sin(k)), 0.003 + k * 0.0002, 0.0 - Math.sin(a) * -0.03 - 0.005]); }
    flex.push([0.137, 0.0035, 0.045], [0.127, 0.006, 0.066], [0.118, 0.0095, 0.082]);
    still.put(mat('#5A3A24', { rough: 0.8 }), bar(flex, 0.0024, 88, 5));
    const plug = group(body, [0.106, 0.0125, 0.103], [0, -0.52, 0]);
    const pins = crew(plug);
    pins.put(brown, lathe([[0, -0.018], [0.0045, -0.018], [0.006, -0.012], [0.0125, -0.002], [0.0135, 0.004], [0.013, 0.007, 1], [0, 0.0072]], 32, 2), [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (const [x, y, r] of [[0, 0.0062, 0.0022], [-0.0062, -0.004, 0.0017], [0.0062, -0.004, 0.0017]]) pins.put(brass, lathe([[r, 0], [r, 0.014], [r * 0.6, 0.0155], [0, 0.0158]], 12, 1), [x, y, 0.006], [Math.PI / 2, 0, 0]);
    pins.done();
    // The maker's plate.
    const plate = mat('#FFFFFF', { rough: 0.3, metal: 0.55, map: canvasTex(384, 96, (pen, w, h) => {
      pen.fillStyle = '#C9A052'; pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#3A2410'; pen.lineWidth = 4; pen.strokeRect(9, 9, w - 18, h - 18);
      pen.fillStyle = '#2A180A'; pen.textAlign = 'center'; pen.font = 'bold 48px ' + FACE;
      [...'MAGPIE'].forEach((c, k) => pen.fillText(c, 132 + k * 41, 57));
      pen.font = '16px ' + FACE; pen.fillText('ELECTRICALS  .  405 LINES', 234, 78);
      // The bird, with something shiny.
      pen.beginPath(); pen.ellipse(56, 50, 20, 11, -0.35, 0, TAU); pen.fill();
      disc(pen, 74, 36, 8);
      pen.beginPath(); pen.moveTo(80, 32); pen.lineTo(92, 37); pen.lineTo(80, 40); pen.fill();
      pen.beginPath(); pen.moveTo(42, 50); pen.lineTo(18, 76); pen.lineTo(28, 78); pen.lineTo(52, 60); pen.fill();
      pen.fillStyle = '#F4E2B0'; pen.beginPath(); pen.ellipse(58, 53, 10, 5, -0.35, 0, TAU); pen.fill();
      disc(pen, 95, 38, 4);
    }) });
    still.put(brass, cut(roundRect(0.066, 0.0185, 0.003), 0.0022, 0.0006, 5), [SX, mid - 0.0645, face + 0.0095]);
    const name = put(body, new THREE.PlaneGeometry(0.0625, 0.0156), plate, [SX, mid - 0.0645, face + 0.01185]);
    still.done();
    // The notice on its back.
    put(body, new THREE.PlaneGeometry(0.066, 0.0248), mat('#FFFFFF', { rough: 0.9, map: canvasTex(320, 120, (pen, w, h) => {
      pen.fillStyle = '#E2CFA0'; pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 14, 'rgba(120,76,30,', 0.25, 6);
      pen.strokeStyle = '#7A2418'; pen.lineWidth = 3; pen.strokeRect(8, 8, w - 16, h - 16);
      pen.fillStyle = '#7A2418'; pen.textAlign = 'center';
      pen.font = 'bold 30px ' + FACE; pen.fillText('DO NOT OPEN', w / 2, 45);
      pen.font = '19px ' + FACE; pen.fillText('No parts to mend inside.', w / 2, 73); pen.fillText('One occupant.', w / 2, 97);
    }) }), [-0.034, mid - 0.036, -D / 2 - 0.0053], [0, Math.PI, 0.03]);

    // The loop aerial on its swivel.
    const aerial = group(body, [0.0, top - 0.001, -0.04]);
    const wire = crew(aerial);
    wire.put(brown, lathe([[0.017, 0, 1], [0.0165, 0.005], [0.009, 0.009], [0.006, 0.016], [0, 0.0165]], 32, 2));
    const loop = (r, thick) => bar(Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * TAU; return [Math.sin(a) * r * 1.12, 0.014 + r - Math.cos(a) * r, 0]; }), thick, 48, 6, { closed: true });
    wire.put(brass, loop(0.05, 0.0017));
    wire.put(brass, loop(0.043, 0.0011));
    wire.put(brass, new THREE.SphereGeometry(0.0042, 18, 12), [0, 0.115, 0]);
    wire.done();

    // Two knobs: the upper is its switch, the lower the channel.
    const knob = (parent, y) => {
      const k = group(parent, [0.075, mid + y, face + 0.0095]);
      const c = crew(k);
      const flutes = lathe([[0.0165, 0, 1], [0.0165, 0.002], [0.0142, 0.004], [0.0136, 0.0125], [0.0118, 0.0148], [0, 0.0142]], 48, 2);
      const at = flutes.attributes.position;
      for (let i = 0; i < at.count; i += 1) { const [x, h, z] = [at.getX(i), at.getY(i), at.getZ(i)]; if (h > 0.0038 && h < 0.0135) { const s = 1 - 0.045 * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * 16)); at.setX(i, x * s); at.setZ(i, z * s); } }
      flutes.computeVertexNormals();
      c.put(brown, flutes, [0, 0, 0], [Math.PI / 2, 0, 0]);
      c.put(brass, lathe([[0.0082, 0, 1], [0.008, 0.0012], [0.006, 0.0018], [0, 0.0014]], 32, 1), [0, 0, 0.0141], [Math.PI / 2, 0, 0]);
      c.put(mat('#F6ECD2', { rough: 0.4 }), block(0.0016, 0.005, 0.0012, 0.0004), [0, 0.0112, 0.0142]);
      c.done();
      return k;
    };
    const power = knob(body, -0.013);
    const channel = knob(set, -0.055);

    // The tube: the picture on a bulging face, and thick glass over it.
    const bulge = (lift, uv) => sheet(18, 14, (u, v) => {
      const [x, y] = [u * 2 - 1, v * 2 - 1];
      const [a, b] = [x * Math.sqrt(1 - 0.17 * y * y), y * Math.sqrt(1 - 0.17 * x * x)];
      return [a * (SW / 2) * 1.045, b * (SH / 2) * 1.045, lift + 0.0125 * (1 - (a * a + b * b) / 1.7)];
    }, uv);
    const picture = canvasTex(PW, PH, (pen) => blank(pen, 40));
    const pen = picture.image.getContext('2d');
    const tube = put(body, bulge(0, (u, v) => [u, v]), new THREE.MeshBasicMaterial({ map: picture, toneMapped: false, fog: false }), [SX, mid + SY, face + 0.0045]);
    const pane = put(body, bulge(0.0012, (u, v) => [u, v]), glass('#DCE8E4', { body: 0.03, edge: 0.45, rough: 0.05, shine: 1 }), [SX, mid + SY, face + 0.0045]);
    pane.renderOrder = 2;
    const shine = halo(body, '#A8C8E8', 0.23, [SX, mid + SY, face + 0.03], 0);

    // The static that feels its way out: five fingers, each a ribbon turned to the eye.
    const [FINGERS, STEPS] = [5, 14];
    const spot = new Float32Array(FINGERS * (STEPS + 1) * 2 * 3);
    const across = new Float32Array(FINGERS * (STEPS + 1) * 2 * 2);
    const index = [];
    for (let f = 0; f < FINGERS; f += 1) for (let s = 0; s <= STEPS; s += 1) {
      const n = (f * (STEPS + 1) + s) * 2;
      across.set([0, s / STEPS, 1, s / STEPS], n * 2);
      if (s < STEPS) index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2);
    }
    const ribbon = new THREE.BufferGeometry();
    ribbon.setAttribute('position', new THREE.BufferAttribute(spot, 3).setUsage(THREE.DynamicDrawUsage));
    ribbon.setAttribute('uv', new THREE.BufferAttribute(across, 2));
    ribbon.setIndex(index);
    const spark = new THREE.MeshBasicMaterial({ color: '#FFB8E4', map: canvasTex(32, 32, (p, w, h) => { const l = p.createLinearGradient(0, 0, w, 0); for (const [s, a] of [[0, 0], [0.3, 0.16], [0.45, 1], [0.55, 1], [0.7, 0.16], [1, 0]]) l.addColorStop(s, 'rgba(255,255,255,' + a + ')'); p.fillStyle = l; p.fillRect(0, 0, w, h); }), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
    const bolts = put(body, ribbon, spark);
    bolts.frustumCulled = false; bolts.visible = false; bolts.renderOrder = 4; bolts.raycast = () => {};
    const tips = Array.from({ length: FINGERS }, () => halo(body, '#FF9AD8', 0.022, [0, 0, 0], 0));

    // mode: off, warm, card, she, going. since: when it began.
    const state = { mode: 'off', since: 0, count: 0, chan: 0, turn: 0, flip: -9, drawn: -1, near: 0, reach: 0, cross: 0, now: 0 };
    const jolt = spring(0, 17, 0.16);
    const wag = spring(0, 9, 0.1);
    const nob = spring(0, 24, 0.5);
    const twist = spring(0, 24, 0.45);
    const enter = (mode) => { state.mode = mode; state.since = state.now; state.drawn = -1; };
    const v = new THREE.Vector3();
    const [aim, side, from, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

    const draw = (t, ctx) => {
      const age = t - state.since;
      const { mode } = state;
      pen.globalAlpha = 1;
      if (mode === 'off') { blank(pen, 40); const s = pen.createRadialGradient(52, 38, 4, 64, 50, 76); s.addColorStop(0, 'rgba(122,134,124,0.85)'); s.addColorStop(1, 'rgba(24,30,27,0.95)'); pen.fillStyle = s; pen.fillRect(0, 0, PW, PH); return; }
      const scene = () => {
        const list = ctx.sessions ?? null;
        const working = list ? list.filter((s) => /work|busy|run/i.test(s.status ?? '')).length : null;
        [() => card(pen, t, working, ctx.hour >= 18 || ctx.hour < 5), () => fog(pen, t), () => rocket(pen, t), () => weather(pen, t)][state.chan]();
        // Every other time she cannot wait, and looks in while it rolls.
        if (mode === 'warm' && state.count % 2 === 0 && age > 2 && age < 2.8) announcer(pen, t, 1, 0.1, 0, 0);
        if (mode === 'she' || mode === 'going') {
          if (state.chan === 0) for (let k = 0; k < 16; k += 1) { const s = pen.createLinearGradient(k * 8, 0, k * 8 + 8, 0); s.addColorStop(0, grey(74)); s.addColorStop(0.55, grey(142)); s.addColorStop(1, grey(74)); pen.fillStyle = s; pen.fillRect(k * 8, 0, 8.5, PH); }
          else { pen.fillStyle = grey(110, 0.3); pen.fillRect(0, 0, PW, PH); }
          const talk = mode === 'going' ? 1 : clamp(age / 0.5) * (0.3 + 0.7 * Math.abs(Math.sin(t * 8.5) * Math.sin(t * 3.1))) * (age < 5.6 ? 1 : 0.12);
          announcer(pen, t, state.near, talk, state.cross, clamp((ctx.eye?.x ?? 0) * 3, -1, 1));
          if (state.reach > 0.02) { pen.fillStyle = 'rgba(255,60,170,' + 0.2 * state.reach + ')'; pen.fillRect(0, 0, PW, PH); }
        }
      };
      const squeeze = (w, h) => { const c = picture.image; pen.save(); pen.globalCompositeOperation = 'copy'; pen.drawImage(c, 0, 0, PW, PH, (PW - w) / 2, (PH - h) / 2, w, h); pen.restore(); };
      const beam = (w, h, a) => { const s = pen.createRadialGradient(64, 51, 0, 64, 51, 1); s.addColorStop(0, grey(255, a)); s.addColorStop(0.35, grey(245, a * 0.8)); s.addColorStop(1, grey(200, 0)); pen.save(); pen.translate(64, 51); pen.scale(w, h); pen.translate(-64, -51); pen.fillStyle = s; pen.fillRect(63, 50, 2, 2); pen.restore(); };
      // Reception is poor in flight, and worse near a sonic.
      const poor = (ctx.phase && ctx.phase !== 'docked' ? 0.2 : 0.06) + 0.5 * (ctx.buzz ?? 0);
      let snow = poor;
      if (mode === 'warm' && age < 1.5) {
        blank(pen, 14);
        if (age < 0.7) beam(3 + 8 * age, 3 + 7 * age, 1); else beam(mix(8, 74, ease(clamp((age - 0.7) / 0.35))), mix(7, 3, clamp((age - 0.7) / 0.3)) + 12 * clamp((age - 1.2) / 0.3), 1);
        return;
      }
      if (mode === 'going' && age > 0.85) {
        const p = age - 0.85;
        if (p < 0.22) { scene(); squeeze(PW, Math.max(3, PH * (1 - p / 0.22))); beam(66, 4, p / 0.22); } else { blank(pen, 16); beam(mix(66, 6, ease(clamp((p - 0.22) / 0.3))), 5, 1 - ease(clamp((p - 1.1) / 0.8))); }
        return;
      }
      scene();
      if (mode === 'warm') {
        // The picture rolls, slower and slower, until it holds.
        const p = clamp((age - 1.5) / 2);
        const roll = Math.round((((1 - out(p)) * 3.0) % 1) * PH);
        if (roll > 0) { const c = picture.image; pen.save(); pen.globalCompositeOperation = 'copy'; pen.drawImage(c, 0, roll); pen.restore(); pen.fillStyle = grey(8); pen.fillRect(0, roll - 7, PW, 7); pen.globalCompositeOperation = 'destination-over'; blank(pen, 118); pen.globalCompositeOperation = 'source-over'; }
        snow = 0.5 * (1 - p) + poor;
      }
      snow = Math.max(snow, 0.95 * (1 - clamp((t - state.flip) / 0.55)), mode === 'she' ? 0.6 * (1 - clamp(age / 0.5)) : 0);
      for (let k = 0; k < 60 + 420 * snow; k += 1) { const n = k + (t % 97) * 31; pen.fillStyle = grey(hash(n) > 0.5 ? 250 : 10, 0.2 + 0.7 * snow); pen.fillRect(hash(n * 1.7) * PW, hash(n * 2.3) * PH, 1 + 4 * snow * hash(n * 3.1), 1); }
      pen.fillStyle = 'rgba(0,0,0,0.13)';
      for (let y = 0; y < PH; y += 2) pen.fillRect(0, y, PW, 1);
      const bandY = ((t * 26) % (PH + 40)) - 20;
      pen.fillStyle = grey(255, 0.06); pen.fillRect(0, bandY, PW, 14);
      const edge = pen.createRadialGradient(64, 51, 38, 64, 51, 82);
      edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.75)');
      pen.fillStyle = edge; pen.fillRect(0, 0, PW, PH);
    };

    return {
      group: g,
      parts: { set: body, channel },
      line: () => ({ off: 'Not plugged in. It has never minded', warm: 'Give it a moment. It is 1953', card: 'Normal service. Tap it, she comes on', she: 'She would like you to lean in', going: 'Well! Really' })[state.mode],
      click(part, ctx) {
        if (part === 'channel') {
          state.turn += 1;
          twist.to = -state.turn * (TAU / 8);
          sounds.click(0, 0.06, 1500); sounds.thud(0.03, 0.05, 170);
          if (state.mode === 'card' || state.mode === 'she') {
            state.chan = (state.chan + 1) % 4;
            state.flip = state.now; state.drawn = -1;
            sounds.air(3200, { len: 0.45, to: 1800, level: 0.045, q: 0.5 });
            if (state.mode === 'she') { [660, 560].forEach((f, k) => sounds.tone(f, { at: 0.4 + k * 0.17, to: f * 1.08, len: 0.15, level: 0.035, wave: 'triangle' })); ctx.say?.('She is on the other side as well'); }
            else ctx.say?.(['Normal service', 'Fog. An improving serial', 'You can see the string', 'Bright spells, both of them'][state.chan]);
          }
          return;
        }
        if (play.busy) return;
        jolt.push(0.7); wag.push(1.6);
        sounds.click(0, 0.08, 1300); sounds.struck(170, { of: 'wood', level: 0.09, len: 1 });
        if (state.mode === 'off') {
          state.count += 1; nob.to = -1.9; state.chan = 0;
          enter('warm');
          sounds.tone(50, { at: 0.1, len: 3.4, level: 0.05, wave: 'triangle', attack: 1 });
          sounds.tone(300, { at: 0.2, to: 2600, len: 1.3, level: 0.012, attack: 0.5 });
          sounds.air(4200, { at: 0.75, to: 2400, len: 2.6, level: 0.03, q: 0.5, attack: 0.3 });
          for (let k = 0; k < 3; k += 1) sounds.thud(1.6 + k * (0.36 + k * 0.1), 0.05, 120);
          sounds.tune([0, 4, 7, 12], 0.16, 523, { at: 3.5, level: 0.045, of: 'bell', len: 0.9 });
          play.go(3.6, (p) => { if (p === 1) enter('card'); });
        } else if (state.mode === 'card') {
          enter('she');
          if (ctx.waiting) ctx.say?.(String(ctx.waiting).slice(0, 18) + ' is waiting for you, dear');
          sounds.air(3000, { len: 0.4, level: 0.04, q: 0.5 });
          // She speaks: vowels only, beautifully pronounced, and lower as she comes.
          [0, 4, 3, 7, 5, 2, 4, 0].forEach((n, k) => sounds.tone(430 * 2 ** (n / 12), { at: 0.45 + k * 0.17, to: 430 * 2 ** ((n - 1) / 12), len: 0.17, level: 0.035, wave: 'sawtooth', band: 1500, q: 3, attack: 0.03 }));
          [0, 1, 2].forEach((k) => sounds.tone(300 - k * 46, { at: 2.5 + k * 0.62, to: 236 - k * 40, len: 0.56, level: 0.045, wave: 'sawtooth', band: 850, q: 5, attack: 0.1, vib: [7, 9] }));
          for (let k = 0; k < 26; k += 1) sounds.air(5200 + 2500 * hash(k), { at: 2.2 + 3.4 * hash(k * 3), len: 0.03, level: 0.03, q: 2 });
          play.go(1.9, (p) => { state.near = ease(p); }, 0.9);
          play.go(4.2, (p) => { state.reach = ease(clamp(p / 0.3)) * (1 - ease(clamp((p - 0.8) / 0.2))); }, 2.1);
        } else if (state.mode === 'she') {
          enter('going'); nob.to = 0;
          [[520, 700], [620, 420]].forEach(([a, b], k) => sounds.tone(a, { at: 0.05 + k * 0.3, to: b, len: 0.28, level: 0.045, wave: 'sawtooth', band: 1700, q: 3, attack: 0.02 }));
          sounds.tone(2400, { at: 0.85, to: 70, len: 0.55, level: 0.05 });
          sounds.air(2600, { at: 2.35, len: 0.035, level: 0.09, q: 5 }); sounds.air(2300, { at: 2.6, len: 0.035, level: 0.07, q: 5 });
          play.go(0.3, (p) => { state.cross = p; state.near = mix(1, 0.55, ease(p)); });
          play.at(2.35, () => { wag.push(1.2); jolt.push(-0.4); });
          play.go(3, (p) => { if (p === 1) { state.near = 0; state.cross = 0; enter('off'); } });
        }
      },
      frame(t, dt, ctx) {
        if (state.mode !== 'off' && dt > 2) state.since += dt - 0.05;
        state.now = t;
        play.tick(t);
        body.rotation.z = channel.parent.rotation.z = 0;
        const j = jolt.tick(dt);
        set.rotation.z = clamp(j, -0.2, 0.2) * 0.12;
        set.position.y = Math.abs(set.rotation.z) * W * 0.42;
        aerial.rotation.z = wag.tick(dt) * 0.35;
        aerial.rotation.y = 0.42 + wag.value * 0.5;
        power.rotation.z = 0.6 + nob.tick(dt);
        channel.rotation.z = twist.tick(dt);
        // Twelve pictures a second, and none once it is off.
        if (state.mode === 'off' ? state.drawn < 0 : Math.abs(t - state.drawn) >= 1 / 12) { draw(t, ctx); picture.needsUpdate = true; state.drawn = Math.max(0, t); }
        const on = { off: 0, warm: clamp((t - state.since - 0.6) / 2.4), card: 1, she: 1, going: 1 - clamp((t - state.since - 0.8) / 0.4) }[state.mode];
        shine.material.opacity = 0.13 * on * (0.95 + 0.05 * Math.sin(t * 21) * Math.sin(t * 13));
        // The fingers grope towards the eye, bending, never quite there.
        const r = state.reach;
        bolts.visible = r > 0.01;
        spark.opacity = r * (0.8 + 0.2 * Math.sin(t * 47));
        for (const tip of tips) tip.material.opacity = r * 0.75;
        if (!bolts.visible) return;
        if (ctx.eye) v.copy(ctx.eye); else v.set(0, 0.2, 0.4);
        const jag = Math.floor(t * 18);
        for (let f = 0; f < FINGERS; f += 1) {
          const q = f - 2;
          from.set(SX + q * 0.021, mid + SY - 0.012 + 0.012 * Math.cos(q), face + 0.015);
          aim.copy(v).sub(from).normalize().multiplyScalar(0.6).add(side.set(q * 0.27, 0.2, 0.5)).normalize();
          const long = r * (0.09 + 0.024 * Math.cos(q * 0.9) + 0.012 * Math.sin(t * 2.6 + f * 1.7));
          const curl = Math.sin(t * 3.1 + f * 0.8) * 0.5 + 0.5;
          let [px, py, pz] = [0, 0, 0];
          for (let s = 0; s <= STEPS; s += 1) {
            const [ox, oy, oz] = [px, py, pz];
            const p = s / STEPS;
            const rough = 0.0024 * bump(p) * (s % 2 ? 1 : 0.5);
            px = from.x + aim.x * long * p + (hash(jag + f * 7 + s * 3) - 0.5) * rough * 2;
            py = from.y + aim.y * long * p + 0.02 * r * Math.sin(p * Math.PI) - 0.03 * r * curl * p ** 3 + (hash(jag * 3 + f * 5 + s) - 0.5) * rough * 2;
            pz = from.z + aim.z * long * p;
            way.copy(aim);
            if (s) way.set(px - ox, py - oy, pz - oz).normalize().addScaledVector(aim, 0.9);
            side.set(px - v.x, py - v.y, pz - v.z).cross(way).normalize().multiplyScalar(mix(0.0056, 0.0026, p));
            spot.set([px - side.x, py - side.y, pz - side.z, px + side.x, py + side.y, pz + side.z], (f * (STEPS + 1) + s) * 6);
          }
          tips[f].position.set(px, py, pz);
        }
        ribbon.attributes.position.needsUpdate = true;
      },
    };
  },
};
