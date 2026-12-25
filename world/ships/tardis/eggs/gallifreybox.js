// A musical box from home, silver and red enamel over engine turning, its lid cut with circles. The
// first click opens it: red grass, silver trees and a city under glass rise through the inner pane,
// two suns stand over the hills, and the comb plays a slow air off its pins. The second sets the suns,
// the leaves burn in the dark till they rise again, and the air comes back higher with a second voice.
// The third runs down and stops one note short. A finger's push gives the last note, and the lid shuts.
import { THREE, mat, worn, glass, lathe, put, group, shade, halo, clockwork, spring, sounds, canvasTex, hash, mix, ease, clamp, cut, circle, crew, block, TAU, lit } from './craft.js';

// The air, in semitones over its keynote, and the beat each note falls on.
const AIR = [[0, 0], [3, 1], [7, 2], [10, 3.5], [9, 4], [7, 5], [5, 6.5], [3, 7], [5, 8], [7, 9], [2, 10.5], [3, 11], [-2, 12], [0, 14]];
const BEATS = 16;
const KEY = 659;

export default {
  id: 'gallifreybox',
  area: 'bedroom',
  place: 'on the bookcase, where the lamp finds its lid',
  line: 'A musical box. It plays home',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const silver = worn('#94979B', 0.24, 0.96, 1.1);
    const brass = worn('#A87A34', 0.28, 0.95, 1.2);
    const steel = mat('#5C6572', { rough: 0.3, metal: 0.95, shine: 0.8 });
    const blued = mat('#27407E', { rough: 0.2, metal: 0.9, shine: 1.5 });
    // Clear red enamel over waves turned in the silver, with a wire of rings laid in it.
    const waves = canvasTex(512, 128, (pen, w, h) => {
      pen.fillStyle = '#7C0E1A'; pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 32; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(255,96,72,0.5)' : 'rgba(40,0,8,0.55)'; pen.lineWidth = 5; pen.beginPath(); for (let y = 0; y <= h; y += 4) pen.lineTo((k + 0.5) * 16 + Math.sin(y / h * TAU * 1.5) * 7, y); pen.stroke(); }
      for (let k = 0; k < 4; k += 1) { const r = [30, 19, 36, 23][k]; for (const [c, l, q] of [['#3A060C', 7, 1], ['#E6DCCB', 3.5, 1], ['#E6DCCB', 2.5, 0.5]]) { pen.strokeStyle = c; pen.lineWidth = l; pen.beginPath(); pen.ellipse(64 + k * 128, 64, r * q * 0.8, r * q, 0, 0, TAU); pen.stroke(); } }
      pen.strokeStyle = '#E6DCCB'; pen.lineWidth = 3; for (const y of [8, h - 8]) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(w, y); pen.stroke(); }
    });
    waves.wrapS = THREE.RepeatWrapping; waves.repeat.set(4, 1);
    const enamel = mat('#FFFFFF', { map: waves, rough: 0.14, metal: 0.3, shine: 1.1 });
    shade(g, 0.056, 0.056, 0.75);
    const body = group(g);
    // A light wheel: a rim, its teeth, its spokes and a hub.
    const cog = (into, r, teeth, spokes) => {
      into.put(brass, lathe([[r * 0.76, 0], [r * 0.92, 0, 1], [r * 0.92, 0.0012, 1], [r * 0.76, 0.0012, 1], [r * 0.76, 0]], 36, 1), [0, 0, 0]);
      for (let k = 0; k < teeth; k += 1) { const a = k / teeth * TAU; into.put(brass, new THREE.CylinderGeometry(r * 0.045, r * 0.075, r * 0.12, 4, 1).rotateX(Math.PI / 2), [Math.sin(a) * r * 0.95, 0.0006, Math.cos(a) * r * 0.95], [0, a, 0]); }
      for (let k = 0; k < spokes; k += 1) { const a = k / spokes * TAU; into.put(brass, new THREE.BoxGeometry(r * 0.1, 0.0008, r * 0.7), [Math.sin(a) * r * 0.42, 0.0006, Math.cos(a) * r * 0.42], [0, a, 0]); }
      into.put(brass, new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.0014, 14), [0, 0.0006, 0]);
    };
    const still = crew(body);
    // The case: a silver foot and rim, and red enamel between.
    still.put(silver, lathe([[0.04, 0.001], [0.047, 0.0005], [0.0495, 0.003], [0.048, 0.006, 1], [0.0465, 0.007]], 56, 1), [0, 0, 0]);
    still.put(enamel, lathe([[0.0465, 0.0065], [0.049, 0.012], [0.0495, 0.019], [0.0475, 0.028]], 56, 2), [0, 0, 0]);
    still.put(silver, lathe([[0.047, 0.027], [0.0495, 0.0285], [0.0495, 0.031], [0.048, 0.032, 1], [0.0455, 0.032, 1], [0.045, 0.029], [0.045, 0.009]], 56, 1), [0, 0, 0]);
    for (let k = 0; k < 32; k += 1) still.put(silver, new THREE.SphereGeometry(0.0015, 7, 4), [Math.sin(k / 32 * TAU) * 0.0484, 0.0078, Math.cos(k / 32 * TAU) * 0.0484]);
    // The floor: brass, spotted all over with a turning stick.
    const spots = canvasTex(384, 384, (pen, w) => {
      pen.fillStyle = '#7A5522'; pen.fillRect(0, 0, w, w);
      for (let y = 0; y < 21; y += 1) for (let x = 0; x < 21; x += 1) { const [a, b] = [x * 19 + (y % 2) * 9, y * 19]; pen.fillStyle = (x + y) % 2 ? '#8E672C' : '#9A7132'; pen.beginPath(); pen.arc(a, b, 13, 0, TAU); pen.fill(); for (const r of [12, 8, 4]) { pen.strokeStyle = r === 8 ? 'rgba(255,222,150,0.4)' : 'rgba(50,28,6,0.5)'; pen.lineWidth = 1.4; pen.beginPath(); pen.arc(a, b, r, 0, TAU); pen.stroke(); } }
    });
    still.put(mat('#FFFFFF', { map: spots, rough: 0.34, metal: 0.8, shine: 0.8 }), new THREE.CircleGeometry(0.0452, 48).rotateX(-Math.PI / 2), [0, 0.01, 0]);
    // A blued screw with its slot.
    const dark = mat('#0A0E1C', { rough: 0.8 });
    const screw = (x, y, z, r = 0.0019) => { still.put(blued, lathe([[r, 0], [r, 0.0006], [r * 0.7, 0.0011], [0, 0.0012]], 16, 1), [x, y, z]); still.put(dark, new THREE.BoxGeometry(r * 1.5, 0.0002, r * 0.28), [x, y + 0.0012, z], [0, x * 90, 0]); };
    // The comb: one steel plate, its teeth cut shorter and shorter towards the high notes.
    const tooth = (k) => [-0.0145 + k * 0.0015, mix(0.0108, 0.005, k / 21)];
    still.put(steel, cut(new THREE.Shape([[-0.0165, 0.0346], [0.0185, 0.0284], [0.0205, 0.0296], [0.0205, 0.0372], [0.0185, 0.0386], [-0.0165, 0.0386], [-0.0185, 0.037], [-0.0185, 0.0355]].map(([x, z]) => new THREE.Vector2(x, z))), 0.0024, 0.0004).rotateX(Math.PI / 2), [0, 0.0208, 0]);
    for (let k = 0; k < 22; k += 1) { const [x, long] = tooth(k); still.put(steel, new THREE.BoxGeometry(0.0011, 0.0006, long + 0.001), [x, 0.0198, 0.0238 + long / 2]); }
    still.put(brass, block(0.034, 0.0085, 0.004, 0.0004), [0, 0.0142, 0.0358]);
    for (const x of [-0.013, 0.001, 0.015]) screw(x, 0.0208, 0.0362);
    // Two cocks hold the barrel, each by a screw.
    for (const x of [-0.0218, 0.0228]) { still.put(brass, block(0.002, 0.016, 0.008, 0.0004), [x, 0.018, 0.0165]); still.put(brass, block(0.006, 0.0018, 0.008, 0.0004), [x + Math.sign(x) * 0.002, 0.0111, 0.0165]); still.put(steel, new THREE.SphereGeometry(0.0013, 12, 8), [x + Math.sign(x) * 0.001, 0.0197, 0.0165]); }
    // The house of the mainspring, and a cock for the governor.
    still.put(brass, lathe([[0.0082, 0], [0.0082, 0.0085], [0.0074, 0.0095], [0.0068, 0.0092], [0, 0.0092]], 36, 1), [0.0335, 0.01, 0.006]);
    still.put(brass, block(0.009, 0.0016, 0.004, 0.0004), [-0.0345, 0.0232, 0.008]); still.put(brass, block(0.0022, 0.013, 0.004, 0.0004), [-0.0385, 0.0165, 0.008]); screw(-0.0385, 0.024, 0.008, 0.0013);
    // The hinge at the back.
    for (const x of [-0.008, 0, 0.008]) still.put(silver, new THREE.CylinderGeometry(0.0019, 0.0019, 0.0074, 14).rotateZ(Math.PI / 2), [x, 0.0325, -0.0495]);
    still.done();
    // The inner pane: glass over the works, with a round way through for the country.
    const pane = new THREE.Shape(); pane.absarc(0, 0, 0.0452, 0, TAU); pane.holes.push(circle(0.0254, 0, 0.018));
    const cover = put(body, new THREE.ShapeGeometry(pane, 24).rotateX(-Math.PI / 2), lit('#CFE0EA', 1, { transparent: true, opacity: 0.07, depthWrite: false }), [0, 0.0272, 0]);
    cover.renderOrder = 2;
    put(body, new THREE.TorusGeometry(0.0256, 0.0007, 5, 32).rotateX(Math.PI / 2), brass, [0, 0.0273, -0.018]);
    // The barrel, a pin for every note, and the wheel on its end.
    const barrel = group(body, [0, 0.0197, 0.0165]);
    const drum = crew(barrel);
    drum.put(brass, new THREE.CylinderGeometry(0.0068, 0.0068, 0.038, 36).rotateZ(Math.PI / 2), [0, 0, 0]);
    AIR.forEach(([n, b]) => { for (const e of [0, 7]) { const a = Math.PI / 2 - b / BEATS * TAU; drum.put(steel, new THREE.ConeGeometry(0.0005, 0.0018, 4, 1, true), [tooth(n + 2 + e)[0], Math.cos(a) * 0.0072, Math.sin(a) * 0.0072], [a, 0, 0]); } });
    for (const x of [-0.0175, 0.0178]) drum.put(blued, new THREE.CylinderGeometry(0.00695, 0.00695, 0.0008, 36, 1, true).rotateZ(Math.PI / 2), [x, 0, 0]);
    drum.done();
    const end = crew(group(barrel, [0.0192, 0, 0], [0, 0, -Math.PI / 2]));
    cog(end, 0.0082, 26, 5);
    end.done();
    // The great wheel on the spring's house, and the governor's two vanes, which hold the time.
    const wheel = group(body, [0.0335, 0.0197, 0.006]);
    const great = crew(wheel);
    cog(great, 0.0088, 30, 6);
    great.done();
    put(wheel, lathe([[0.0018, 0], [0.0018, 0.0022], [0, 0.0026]], 16, 1), blued);
    const fan = group(body, [-0.0335, 0.0165, 0.008]);
    put(fan, new THREE.CylinderGeometry(0.0005, 0.0005, 0.013, 8), steel);
    put(fan, block(0.0095, 0.006, 0.0004, 0.0001), steel, [0, 0.001, 0]);
    // The key in its side, two rings to a stem, turned a little to the front.
    const lug = group(body, [0, 0.0185, 0], [0, -0.55, 0]);
    put(lug, lathe([[0.0042, 0], [0.0042, 0.0008], [0.003, 0.0018], [0.0015, 0.002]], 24, 1).rotateZ(-Math.PI / 2), silver, [0.0488, 0, 0]);
    const key = group(lug, [0.05, 0, 0]);
    put(key, lathe([[0.0013, 0], [0.0013, 0.006], [0.0022, 0.0066], [0.0022, 0.0078], [0.0013, 0.0084], [0.0014, 0.013], [0, 0.0136]], 16, 1).rotateZ(-Math.PI / 2), silver);
    for (const k of [-1, 1]) put(key, new THREE.TorusGeometry(0.0042, 0.0012, 8, 18).rotateY(Math.PI / 2).scale(1.2, 1, 1), silver, [0.0108, 0, k * 0.0052]);
    // The country, which rises when the lid is up.
    const stage = group(body, [0, 0.011, -0.018]);
    put(stage, lathe([[0.0235, -0.0085], [0.0235, 0.001], [0.0248, 0.0018], [0.0248, 0.0028], [0.0238, 0.0034], [0, 0.0034]], 48, 1), brass);
    const land = group(stage, [0, 0.0032, 0]);
    const field = crew(land);
    const rise = (r) => 0.0032 * (1 - (r / 0.0232) ** 2);
    field.put(mat('#5A0B0E', { rough: 0.95, shine: 0.5 }), lathe([[0.0232, 0], [0.016, rise(0.016)], [0.008, rise(0.008)], [0, 0.0032]], 40, 2), [0, 0, 0]);
    const blades = [mat('#C22A18', { rough: 0.8, glow: '#7A1008', power: 0.7 }), mat('#8E1614', { rough: 0.8, glow: '#4A0608', power: 0.7 })];
    for (let k = 0; k < 300; k += 1) { const [a, r] = [hash(k) * TAU, Math.sqrt(hash(k * 3 + 1)) * 0.0222]; field.put(blades[k % 3 ? 0 : 1], new THREE.ConeGeometry(0.00042, 0.0016 + 0.0014 * hash(k * 5), 3, 1, true), [Math.sin(a) * r, rise(r) + 0.0008, Math.cos(a) * r], [hash(k * 7) * 0.7 - 0.35, a, hash(k * 9) * 0.7 - 0.35]); }
    const leaf = mat('#DCE4E8', { rough: 0.2, metal: 0.8, glow: '#FF6A14', power: 0, flat: true });
    const bark = mat('#A9B2BA', { rough: 0.35, metal: 0.8 });
    for (let k = 0; k < 8; k += 1) {
      const [a, r, h] = [k / 8 * TAU + hash(k) * 0.35, 0.0125 + 0.004 * hash(k + 4), 0.0075 + 0.003 * hash(k * 3)];
      const [x, z, y] = [Math.sin(a) * r, Math.cos(a) * r, rise(r)];
      field.put(bark, new THREE.CylinderGeometry(0.0002, 0.0006, h, 6, 1, true), [x, y + h / 2, z]);
      // A crown of small bright leaves, wide in the middle.
      for (let j = 0; j < 18; j += 1) { const [b, q] = [j * 2.4, (j + 0.5) / 18]; const w = 0.0031 * Math.sin(Math.PI * (0.12 + q * 0.86)); field.put(leaf, new THREE.OctahedronGeometry(0.00106).scale(1, 0.45, 0.7), [x + Math.sin(b) * w, y + h * (0.42 + q * 0.68), z + Math.cos(b) * w], [hash(j) * 1.2, b, hash(j + 9)]); }
    }
    // The city, no bigger than a pea, in a glass of its own.
    const gold = mat('#D9A24A', { rough: 0.25, metal: 0.9, glow: '#FFB454', power: 0.35 });
    for (let k = 0; k < 9; k += 1) { const [a, r] = [k * 2.4, 0.00115 * Math.sqrt(k)]; const h = 0.0085 - k * 0.00065; field.put(gold, new THREE.ConeGeometry(0.0008, h, 7), [Math.sin(a) * r, 0.0025 + h / 2, Math.cos(a) * r]); }
    field.done();
    put(land, new THREE.SphereGeometry(0.0052, 18, 10), glass('#FFE9C8', { body: 0.05, edge: 0.6 }), [0, 0.0062, 0]).renderOrder = 2;
    // The sky: a painted half shell behind, a second one of stars, and the hills the suns go down behind.
    const heaven = (w, draw) => canvasTex(w, w / 2, draw);
    const sky = lit('#FFFFFF', 1, { side: THREE.BackSide, map: heaven(256, (pen, w, h) => { const q = pen.createLinearGradient(0, 0, 0, h); for (const [t, c] of [[0, '#5A1420'], [0.4, '#A63418'], [0.75, '#E2752A'], [1, '#F6B45C']]) q.addColorStop(t, c); pen.fillStyle = q; pen.fillRect(0, 0, w, h); }) });
    const shell = (r) => new THREE.SphereGeometry(r, 22, 6, Math.PI * 1.04, Math.PI * 0.92, 0.35, Math.PI / 2 - 0.35);
    put(stage, shell(0.0231), sky, [0, 0.0032, 0]);
    const stars = lit('#FFFFFF', 1, { side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, map: heaven(512, (pen, w, h) => { pen.fillStyle = '#0C0A26'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 150; k += 1) { pen.fillStyle = k % 5 ? '#DCE6FF' : '#FFD9A0'; pen.beginPath(); pen.arc(hash(k * 3) * w, hash(k * 7 + 2) * h, 0.8 + 1.8 * hash(k * 11) ** 3, 0, TAU); pen.fill(); } }) });
    put(stage, shell(0.0229), stars, [0, 0.0032, 0]);
    const hills = crew(stage);
    const [rock, snow] = [mat('#4A1A26', { rough: 0.9, flat: true }), mat('#E8E4EA', { rough: 0.6, flat: true })];
    for (let k = 0; k < 11; k += 1) { const a = Math.PI + (k - 5) * 0.23; const h = 0.0045 + 0.004 * hash(k * 5 + 2); const at = [Math.sin(a) * 0.0205, 0.003 + h / 2, Math.cos(a) * 0.0205]; hills.put(rock, new THREE.ConeGeometry(0.0036, h, 6), at, [0, k, 0]); hills.put(snow, new THREE.ConeGeometry(0.0013, h * 0.34, 6), [at[0], 0.0031 + h * 0.835, at[2]], [0, k, 0]); }
    hills.done();
    const fire = halo(stage, '#FF6A1C', 0.06, [0, 0.01, 0], 0);
    const suns = [['#FFC24E', 0.0027, -0.0065], ['#C81A10', 0.0023, 0.0078]].map(([c, r, x]) => { const s = group(stage, [x, 0.013, -0.0165]); put(s, new THREE.SphereGeometry(r, 14, 8), lit(c, 1)); return { s, x, glow: halo(s, c, r * 7, [0, 0, 0], 0.5) }; });
    const dome = put(stage, new THREE.SphereGeometry(0.0238, 36, 9, 0, TAU, 0, Math.PI / 2), glass('#F2F6FA', { body: 0.02, edge: 0.5 }), [0, 0.0032, 0]);
    dome.renderOrder = 3;
    // The lid: enamel in a silver rim, circles within circles cut in its silver.
    const lid = group(body, [0, 0.0325, -0.049]);
    put(lid, lathe([[0.0455, 0], [0.0495, 0, 1], [0.0498, 0.0022], [0.0475, 0.0045, 1]], 56, 2), silver, [0, 0, 0.049]);
    put(lid, lathe([[0.0478, 0.004], [0.042, 0.0098], [0.034, 0.0128]], 56, 2), enamel, [0, 0, 0.049]);
    put(lid, lathe([[0.0455, 0.0002], [0.04, 0.0085], [0.032, 0.0112]], 56, 2), worn('#85888C', 0.3, 0.95, 1).clone(), [0, 0, 0.049]).material.side = THREE.DoubleSide;
    // Within it the home stars, gold on midnight, with the two suns at the middle.
    const chart = canvasTex(384, 384, (pen, w) => {
      const m = w / 2; pen.fillStyle = '#0B1030'; pen.fillRect(0, 0, w, w);
      const o = (x, y, r, l, c = '#D8A850') => { pen.strokeStyle = c; pen.lineWidth = l; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); };
      const dot = (x, y, r, c) => { pen.fillStyle = c; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill(); };
      for (let k = 0; k < 130; k += 1) dot(hash(k * 3) * w, hash(k * 5 + 1) * w, 0.6 + 1.3 * hash(k * 7) ** 2, '#B9C6F0');
      o(m, m, 182, 5); o(m, m, 172, 1.5);
      for (let k = 0; k < 72; k += 1) { const a = k / 72 * TAU; pen.lineWidth = k % 6 ? 1.2 : 3; pen.beginPath(); pen.moveTo(m + Math.cos(a) * 172, m + Math.sin(a) * 172); pen.lineTo(m + Math.cos(a) * (k % 6 ? 165 : 158), m + Math.sin(a) * (k % 6 ? 165 : 158)); pen.stroke(); }
      [48, 76, 104, 134].forEach((r, k) => { o(m, m, r, 1.8); const a = 0.9 + k * 1.9; dot(m + Math.cos(a) * r, m + Math.sin(a) * r, 6 + k * 1.6, ['#C98A5A', '#C2301E', '#8FA6C8', '#D8C49A'][k]); if (k === 1) o(m + Math.cos(a) * r, m + Math.sin(a) * r, 13, 1.8); });
      dot(m - 9, m + 3, 14, '#F6BE58'); dot(m + 14, m - 8, 8, '#E8622E');
    });
    put(lid, new THREE.CircleGeometry(0.0325, 48).rotateX(Math.PI / 2), mat('#FFFFFF', { map: chart, rough: 0.3, metal: 0.2, shine: 0.7 }), [0, 0.0108, 0.049]);
    const cutIn = canvasTex(512, 512, (pen, w) => {
      pen.fillStyle = '#8C8F93'; pen.fillRect(0, 0, w, w);
      for (let k = 0; k < 90; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(30,30,40,0.10)'; pen.lineWidth = 2.6; pen.beginPath(); pen.arc(256, 256, k * 2.8, 0, TAU); pen.stroke(); }
      // Each cut is a dark line with a bright lip under it.
      const both = (l, draw) => { for (const [c, d] of [['rgba(255,255,255,0.75)', 1.8], ['#17141C', 0]]) { pen.strokeStyle = c; pen.lineWidth = l; pen.beginPath(); draw(d); pen.stroke(); } };
      const o = (x, y, r, l) => both(l, (d) => pen.arc(x + d, y + d, r, 0, TAU));
      o(256, 256, 238, 9); o(256, 256, 222, 3); o(256, 256, 118, 7); o(256, 256, 106, 2.5);
      for (let k = 0; k < 7; k += 1) { const a = k / 7 * TAU; const [x, y, r] = [256 + Math.cos(a) * 168, 256 + Math.sin(a) * 168, 28 + 22 * hash(k * 5)]; o(x, y, r, 7); o(x, y, r * 0.55, 3.5); both(3.5, (d) => { pen.moveTo(x + Math.cos(a + 2.6) * r + d, y + Math.sin(a + 2.6) * r + d); pen.lineTo(256 + Math.cos(a + 0.9) * 118 + d, 256 + Math.sin(a + 0.9) * 118 + d); }); pen.fillStyle = '#17141C'; for (let j = 0; j < k % 4; j += 1) { pen.beginPath(); pen.arc(x + Math.cos(a + 1 + j * 0.5) * (r + 11), y + Math.sin(a + 1 + j * 0.5) * (r + 11), 4.5, 0, TAU); pen.fill(); } }
      o(226, 272, 56, 6); o(226, 272, 40, 2.5); o(296, 230, 33, 6); o(296, 230, 14, 3);
    });
    put(lid, lathe([[0.0345, 0.012], [0.0345, 0.0135], [0.033, 0.0142], [0.0325, 0.0136]], 56, 1), silver, [0, 0, 0.049]);
    put(lid, new THREE.CircleGeometry(0.033, 56).rotateX(-Math.PI / 2), mat('#FFFFFF', { map: cutIn, rough: 0.3, metal: 0.8, shine: 0.6 }), [0, 0.0137, 0.049]);
    // The tooth that sounds: it stands over its place in the comb, springs, and gives a glint.
    const pluck = group(body, [0, 0.0201, 0]);
    put(pluck, new THREE.BoxGeometry(0.0011, 0.0005, 1).translate(0, 0, -0.5), steel);
    pluck.position.set(tooth(0)[0], 0.0201, 0.0238 + tooth(0)[1]); pluck.scale.z = tooth(0)[1];
    const glint = halo(body, '#FFF2D0', 0.007, [0, 0.0208, 0.0238], 0);
    const swing = spring(0, 5.5, 0.6);
    const state = { step: 0, turn: 0, fire: 0, wantFire: 0, night: 0, up: 0, show: 0, speed: 0, wind: 0, rung: 9, shut: true };
    const [cold, hot] = [new THREE.Color('#DCE4E8'), new THREE.Color('#FF8A3A')];
    const note = (n, key, two) => {
      sounds.struck(key * 2 ** (n / 12), { len: 1.6, level: 0.05, of: 'comb' });
      if (two) sounds.struck(key * 2 ** ((n - 5) / 12), { at: 0.09, len: 1.8, level: 0.026, of: 'comb' });
      const [x, long] = tooth(n + 2);
      pluck.position.x = x; pluck.position.z = 0.0238 + long; pluck.scale.z = long; glint.position.x = x; state.rung = 0;
    };
    // Once round the barrel: time(b) is the second at which beat b falls.
    const round = (wait, end, time, key, two, last = AIR.length) => {
      const from = state.turn;
      play.go(time(end), (p) => { const s = p * time(end); let [a, b] = [0, end]; for (let k = 0; k < 14; k += 1) { const m = (a + b) / 2; if (time(m) < s) a = m; else b = m; } state.turn = p === 1 ? from + end : from + a; state.speed = p === 1 ? 0 : 1 - 0.8 * (time === slow ? p : 0); }, wait);
      AIR.slice(0, last).forEach(([n, b]) => play.at(wait + time(b), () => note(n, key, two)));
    };
    const even = (b) => b * 0.42;
    const slow = (b) => b * 0.4 + b * b * 0.035;
    return {
      group: g,
      line: () => ['A musical box. It plays home', 'Two suns. Ask for the evening', 'It is nearly run down', 'One note short. Give it a push'][state.step],
      click() {
        if (play.busy) return;
        if (state.step === 0) {
          // Two turns of the key, and the lid comes up with the country after it.
          const from = state.wind;
          play.go(0.9, (p) => { state.wind = from - TAU * (Math.floor(p * 4) + ease(clamp((p * 4 % 1) * 1.4))) / 4 * (p === 1 ? 0 : 1) - (p === 1 ? TAU : 0); });
          sounds.ratchet(8, 0.1, { at: 0.05, level: 0.015 });
          play.at(0.55, () => { swing.to = 1; state.shut = false; sounds.click(0, 0.05, 2600); });
          play.at(1, () => { state.show = 1; });
          round(1.9, BEATS, even, KEY, false);
        }
        if (state.step === 1) { play.go(7, (p) => { state.night = ease(clamp(p * 3.2)) * (1 - ease(clamp((p - 0.68) / 0.32))); state.wantFire = Math.max(state.night, p > 0.5 ? 0.35 : 0); }, 0.2); round(0.5, BEATS, even, KEY * 2 ** (3 / 12), true); }
        if (state.step === 2) { state.wantFire = 0.15; round(0.2, 13.6, slow, KEY, false, AIR.length - 1); }
        if (state.step === 3) {
          const from = state.turn;
          play.go(1.1, (p) => { state.turn = from + 2.4 * ease(p); state.speed = 0.4 * (1 - p); }, 0.2);
          sounds.click(0, 0.03); play.at(0.48, () => note(0, KEY, true));
          play.at(2, () => { state.show = 0; state.wantFire = 0; });
          play.at(2.4, () => { swing.to = 0; });
          play.go(1.4, () => {}, 2.2);
        }
        state.step = (state.step + 1) % 4;
      },
      frame(t, dt) {
        const d = Math.min(dt, 0.05);
        play.tick(t);
        const open = Math.max(0, swing.tick(d));
        lid.rotation.x = -open * 1.85;
        if (!state.shut && swing.to === 0 && open < 0.01) { state.shut = true; sounds.click(0, 0.06, 2200); sounds.thud(0, 0.04, 180); }
        state.up += (state.show - state.up) * (1 - Math.exp(-d * (state.show ? 2.6 : 7)));
        stage.position.y = 0.011 + 0.0148 * ease(clamp(state.up));
        const a = state.turn / BEATS * TAU;
        barrel.rotation.x = a;
        wheel.rotation.y = -a * 26 / 30;
        land.rotation.y = a;
        key.rotation.x = state.wind + a / 2;
        fan.rotation.y += d * 26 * state.speed;
        state.rung += d;
        pluck.rotation.x = 0.16 * Math.exp(-state.rung * 7) * Math.cos(state.rung * 70);
        glint.material.opacity = 0.85 * Math.exp(-state.rung * 6);
        state.fire += (state.wantFire - state.fire) * (1 - Math.exp(-d * 2.5));
        const flick = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.7);
        leaf.color.lerpColors(cold, hot, state.fire);
        leaf.emissiveIntensity = state.fire * flick * 1.5;
        fire.material.opacity = state.fire * flick * 0.42 * state.up;
        stars.opacity = state.night;
        suns.forEach(({ s, x, glow }, k) => { const low = clamp(state.night * 1.25 - k * 0.2); s.position.set(x + low * 0.004, mix(0.0168 - k * 0.0012, 0.002, low), -0.0125 - low * 0.005); glow.material.opacity = 0.55 * state.up * (1 - low); });
      },
    };
  },
};
