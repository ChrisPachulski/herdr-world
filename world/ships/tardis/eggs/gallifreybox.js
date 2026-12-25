// A musical box from home, silver and red enamel, engraved with circles. The first click opens the lid:
// red grass, two suns and silver trees rise under a dome, and the comb plays a slow air off its pins.
// The second sets the suns and raises them, the leaves burn, and the air comes back higher with a
// second voice. The third runs down and stops one note short. A finger's push gives the last note,
// and the lid shuts.
import { THREE, mat, metals, glass, lathe, put, group, shade, halo, clockwork, spring, sounds, canvasTex, hash, mix, ease, bump, clamp, crew, block, gear, TAU, lit } from './craft.js';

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
    const [silver, brass, steel] = [metals.silver(), metals.brass(), metals.steel()];
    const enamel = mat('#8E1420', { rough: 0.16, metal: 0.25, shine: 1.4 });
    shade(g, 0.056, 0.056, 0.75);
    const body = group(g);
    const still = crew(body);
    // The case: a silver foot and rim, and red enamel between.
    still.put(silver, lathe([[0, 0.002], [0.044, 0.002, 1], [0.047, 0.0005], [0.0495, 0.003], [0.048, 0.006, 1], [0.0465, 0.007]], 56), [0, 0, 0]);
    still.put(enamel, lathe([[0.0465, 0.0065], [0.049, 0.012], [0.0495, 0.019], [0.0475, 0.028]], 56), [0, 0, 0]);
    still.put(silver, lathe([[0.047, 0.027], [0.0495, 0.0285], [0.0495, 0.031], [0.048, 0.032, 1], [0.0455, 0.032, 1], [0.045, 0.029], [0.045, 0.006]], 56), [0, 0, 0]);
    still.put(brass, new THREE.CylinderGeometry(0.045, 0.045, 0.002, 56), [0, 0.009, 0]);
    for (let k = 0; k < 24; k += 1) still.put(silver, new THREE.SphereGeometry(0.0013, 10, 8), [Math.sin(k / 24 * TAU) * 0.0494, 0.0085, Math.cos(k / 24 * TAU) * 0.0494]);
    // The comb: steel teeth, each shorter than the last, under two screws.
    still.put(steel, block(0.05, 0.003, 0.007, 0.0005), [0, 0.0185, 0.0355]);
    for (let k = 0; k < 18; k += 1) { const long = 0.0095 - k * 0.00022; still.put(steel, block(0.0014, 0.0007, long, 0.0001), [-0.017 + k * 0.002, 0.0197, 0.0245 + long / 2]); }
    for (const x of [-0.019, 0.019]) still.put(brass, lathe([[0, 0.0014], [0.0016, 0.0012], [0.0021, 0]], 20), [x, 0.02, 0.0355]);
    for (const x of [-0.0215, 0.0215]) still.put(brass, block(0.002, 0.014, 0.009, 0.0004), [x, 0.016, 0.0165]);
    // The hinge at the back.
    still.put(silver, new THREE.CylinderGeometry(0.0018, 0.0018, 0.018, 16).rotateZ(Math.PI / 2), [0, 0.0325, -0.049]);
    still.done();
    // The barrel, a pin for every note, and the wheel on its end.
    const barrel = group(body, [0, 0.0197, 0.0165]);
    const drum = crew(barrel);
    drum.put(brass, new THREE.CylinderGeometry(0.0068, 0.0068, 0.038, 40).rotateZ(Math.PI / 2), [0, 0, 0]);
    AIR.forEach(([n, b], k) => { for (const e of [0, 7]) { const a = Math.PI / 2 - b / BEATS * TAU; drum.put(steel, new THREE.SphereGeometry(0.0006, 8, 6), [-0.013 + (n + 2 + e) * 0.0015, Math.cos(a) * 0.0071, Math.sin(a) * 0.0071]); } });
    drum.put(brass, gear(0.0078, 26, 0.0012, { spokes: 5 }).rotateY(Math.PI / 2), [0.0192, 0, 0]);
    drum.done();
    // The governor: two vanes on a worm, which hold the time.
    const fan = group(body, [0.032, 0.019, 0.006]);
    put(fan, new THREE.CylinderGeometry(0.0005, 0.0005, 0.013, 10), steel);
    put(fan, block(0.01, 0.005, 0.0004, 0.0001), brass, [0, 0.003, 0]);
    // The key in its side.
    const key = group(body, [0.0485, 0.018, 0]);
    put(key, new THREE.CylinderGeometry(0.0012, 0.0012, 0.01, 14).rotateZ(Math.PI / 2), silver, [0.005, 0, 0]);
    for (const k of [-1, 1]) put(key, new THREE.TorusGeometry(0.0032, 0.001, 10, 24).rotateY(Math.PI / 2), silver, [0.0105, 0, k * 0.0036]);
    // The country under the dome, which rises when the lid is up.
    const stage = group(body, [0, 0.011, -0.0165]);
    put(stage, lathe([[0, 0.003], [0.0215, 0.003, 1], [0.0225, 0.002], [0.0225, 0]], 48), brass);
    const land = group(stage, [0, 0.003, 0]);
    const grass = mat('#A8261C', { rough: 0.9 });
    const field = crew(land);
    field.put(grass, new THREE.SphereGeometry(0.02, 40, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.15, 1), [0, 0, 0]);
    for (let k = 0; k < 130; k += 1) { const [a, r] = [hash(k) * TAU, Math.sqrt(hash(k * 3 + 1)) * 0.0185]; field.put(grass, new THREE.ConeGeometry(0.0003, 0.0018 + 0.001 * hash(k * 5), 4), [Math.sin(a) * r, 0.15 * Math.sqrt(0.0004 - r * r) + 0.0007, Math.cos(a) * r], [hash(k * 7) * 0.5 - 0.25, 0, hash(k * 9) * 0.5 - 0.25]); }
    const leaf = mat('#DCE4E8', { rough: 0.2, metal: 0.8, glow: '#FF7A1E', power: 0 });
    for (let k = 0; k < 7; k += 1) {
      const [a, r, h] = [k / 7 * TAU + hash(k) * 0.5, 0.008 + 0.007 * hash(k + 4), 0.006 + 0.003 * hash(k * 3)];
      const [x, z, y] = [Math.sin(a) * r, Math.cos(a) * r, 0.15 * Math.sqrt(0.0004 - r * r)];
      field.put(silver, new THREE.CylinderGeometry(0.0002, 0.0005, h, 8), [x, y + h / 2, z]);
      for (let j = 0; j < 9; j += 1) { const b = j * 2.4; const w = 0.0022 * Math.sin((j + 1) / 10 * Math.PI); field.put(leaf, new THREE.SphereGeometry(0.0009, 8, 6).scale(1, 0.55, 1), [x + Math.sin(b) * w, y + h * (0.55 + j * 0.06), z + Math.cos(b) * w]); }
    }
    field.done();
    const fire = halo(stage, '#FF7A24', 0.05, [0, 0.01, 0], 0);
    const suns = [['#FFD08A', 0.0024, -0.006], ['#FF8A4A', 0.0015, 0.0055]].map(([c, r, x]) => { const s = group(stage, [x, 0.013, -0.012]); put(s, new THREE.SphereGeometry(r, 24, 16), lit(c, 1.2)); return { s, x, glow: halo(s, c, r * 8, [0, 0, 0], 0.5) }; });
    const dome = put(stage, new THREE.SphereGeometry(0.0212, 48, 24, 0, TAU, 0, Math.PI / 2), glass('#F2F6FA', { body: 0.03, edge: 0.55 }), [0, 0.003, 0]);
    dome.renderOrder = 3;
    // The lid: enamel in a silver rim, circles within circles cut in its silver.
    const lid = group(body, [0, 0.0325, -0.049]);
    put(lid, lathe([[0.0455, 0], [0.0495, 0, 1], [0.0498, 0.0022], [0.0475, 0.0045, 1]], 56), silver, [0, 0, 0.049]);
    put(lid, lathe([[0.0478, 0.004], [0.042, 0.0098], [0.034, 0.0128]], 56), enamel, [0, 0, 0.049]);
    put(lid, lathe([[0.0455, 0.0002], [0.04, 0.0085], [0.032, 0.0115], [0, 0.012]], 48), mat('#C9CCD0', { rough: 0.25, metal: 0.9, side: THREE.DoubleSide }), [0, 0, 0.049]);
    const cutIn = canvasTex(512, 512, (pen, w) => {
      pen.fillStyle = '#D8DADA'; pen.fillRect(0, 0, w, w); pen.strokeStyle = '#4C4850';
      const o = (x, y, r, l) => { pen.lineWidth = l; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); };
      o(256, 256, 238, 7); o(256, 256, 222, 2); o(256, 256, 118, 5);
      for (let k = 0; k < 7; k += 1) { const a = k / 7 * TAU; const [x, y, r] = [256 + Math.cos(a) * 168, 256 + Math.sin(a) * 168, 26 + 24 * hash(k * 5)]; o(x, y, r, 5); o(x, y, r * 0.55, 2.5); pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(256 + Math.cos(a + 2.2) * 118, 256 + Math.sin(a + 2.2) * 118); pen.stroke(); }
      o(230, 270, 52, 4); o(292, 236, 30, 4);
    });
    put(lid, lathe([[0.0345, 0.012], [0.0345, 0.0135], [0.033, 0.0142], [0.0325, 0.0136]], 56), silver, [0, 0, 0.049]);
    put(lid, new THREE.CircleGeometry(0.033, 56).rotateX(-Math.PI / 2), mat('#FFFFFF', { map: cutIn, rough: 0.26, metal: 0.8 }), [0, 0.0137, 0.049]);
    const swing = spring(0, 9, 0.45);
    const state = { step: 0, turn: 0, fire: 0, wantFire: 0, night: 0, up: 0, speed: 0 };
    const note = (n, key, two) => { sounds.struck(key * 2 ** (n / 12), { len: 1.6, level: 0.05, of: 'comb' }); if (two) sounds.struck(key * 2 ** ((n - 5) / 12), { at: 0.09, len: 1.8, level: 0.026, of: 'comb' }); };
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
        if (state.step === 0) { swing.to = 1; sounds.click(0, 0.05, 2600); sounds.ratchet(5, 0.07, { at: 0.12, level: 0.015 }); round(1.1, BEATS, even, KEY, false); }
        if (state.step === 1) { state.wantFire = 1; play.go(5, (p) => { state.night = bump(p); }, 0.2); round(0.5, BEATS, even, KEY * 2 ** (3 / 12), true); }
        if (state.step === 2) { state.wantFire = 0.25; round(0.2, 13.6, slow, KEY, false, AIR.length - 1); }
        if (state.step === 3) {
          const from = state.turn;
          play.go(0.5, (p) => { state.turn = from + 2.4 * ease(p); key.rotation.x = -ease(p) * Math.PI; });
          sounds.click(0, 0.03); play.at(0.2, () => note(0, KEY, true));
          play.at(1.9, () => { swing.to = 0; state.wantFire = 0; });
          play.go(1.2, () => {}, 1.9);
          play.at(2.5, () => { sounds.click(0, 0.06, 2200); sounds.thud(0, 0.04, 180); });
        }
        state.step = (state.step + 1) % 4;
      },
      frame(t, dt) {
        const d = Math.min(dt, 0.05);
        play.tick(t);
        const open = Math.max(0, swing.tick(d));
        lid.rotation.x = -open * 1.85;
        state.up += (swing.to - state.up) * (1 - Math.exp(-d * (swing.to ? 3 : 9)));
        stage.position.y = 0.011 + 0.0125 * ease(clamp(state.up));
        const a = state.turn / BEATS * TAU;
        barrel.rotation.x = a;
        land.rotation.y = a;
        fan.rotation.y += d * 26 * state.speed;
        state.fire += (state.wantFire - state.fire) * (1 - Math.exp(-d * 1.5));
        const flick = 0.85 + 0.15 * Math.sin(t * 9) * Math.sin(t * 5.7);
        leaf.emissiveIntensity = state.fire * flick * 1.6;
        fire.material.opacity = state.fire * flick * 0.4 * state.up;
        suns.forEach(({ s, x, glow }, k) => { s.position.set(x + state.night * 0.004, mix(0.0135 - k * 0.002, -0.004, clamp(state.night * 1.3 - k * 0.2)), -0.0115); glow.material.opacity = 0.5 * state.up * (1 - state.night); });
      },
    };
  },
};
