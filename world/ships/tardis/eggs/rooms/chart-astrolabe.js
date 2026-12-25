// An astrolabe on the map chests, brass, the size of a saucer. Its pierced star map turns under one's finger, and what it is turned to comes up
// off it and stands in the air: an umbrella, a scarf, an empty chair, a dog. The dog is a star short.
// A sonic is the right pitch to light one, and then it is a whole dog, and does what a dog does.
import { THREE, TAU, hash, clamp, lerp, smooth, brass, steel, group, words, round, rope, turned, slab, join, screw, heightTex, canvasTex, own, SERIF, FACE } from './bits.js';

const R = 0.05;
// Figures, their stars in a square from -1 to 1, y up, and the lines between them.
const SKY = [
  { name: 'The Umbrella', says: 'The Umbrella. It goes up when it looks like Daleks', at: [[0, 0.95], [-0.42, 0.78], [-0.78, 0.36], [-0.4, 0.44], [0, 0.4], [0.4, 0.44], [0.78, 0.36], [0.42, 0.78], [0, -0.1], [0, -0.62], [0.14, -0.84], [0.32, -0.72]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [0, 4], [4, 8], [8, 9], [9, 10], [10, 11]] },
  { name: 'The Scarf', says: 'The Scarf. Seventeen light years, and still growing', wave: true, at: [[-0.95, 0.42], [-0.72, 0.62], [-0.42, 0.5], [-0.2, 0.16], [0.02, -0.12], [0.3, -0.2], [0.52, 0.04], [0.62, 0.36], [0.86, 0.5], [0.98, 0.2], [0.94, -0.2], [0.86, -0.56]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11]] },
  { name: 'The Empty Chair', says: 'The Empty Chair. Nobody here will say whose', at: [[-0.5, 0.92], [0.02, 0.98], [-0.46, 0.06], [0.06, 0.02], [0.6, -0.06], [0.14, -0.2], [-0.42, -0.84], [0.08, -0.9], [0.62, -0.78], [-0.5, 0.5], [0.04, 0.5]], lines: [[0, 1], [0, 9], [9, 2], [1, 10], [10, 3], [9, 10], [2, 3], [3, 4], [4, 5], [5, 2], [2, 6], [5, 7], [4, 8]] },
  { name: 'The Good Dog', says: 'The Good Dog. It is a star short, just where its eye should be', dog: true, at: [[-0.86, 0.1], [-0.86, -0.62], [0.42, -0.62], [0.42, 0.1], [0.36, 0.34], [0.36, 0.78], [0.98, 0.7], [0.98, 0.38], [0.5, 1.0], [0.68, 0.98], [-0.98, 0.52], [0.7, 0.56]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6], [6, 7], [7, 4], [5, 8], [6, 9], [0, 10]] },
];
const MOST = 12, LINES = 13;

export default {
  id: 'chart-astrolabe',
  name: 'An astrolabe with opinions about the sky',
  room: 'starcharts',
  place: { at: [1.45, 1.4, 9.68], turn: 0.25 },
  line: (f) => f.state.says ?? 'An astrolabe. Turn the stars and see what comes up',
  hold: { face: [Math.PI / 2 - 0.36, 0, 0], size: 0.15, at: [0, 0.012, -0.012] },
  parts: {
    rete: 'Turn the stars',
    rule: 'The rule. It says it is later than you think',
    sky: (f) => { const s = SKY[f.state.at]; return s?.dog ? (f.state.eye ? 'Good dog' : 'One more star. Something that hums might do it') : s ? s.name : 'Nothing up yet'; },
  },
  sound: {
    turn: (s) => { for (let k = 0; k < 12; k += 1) s.tick({ at: 0.9 * (1 - (1 - k / 12) ** 1.6), loud: 0.26, pitch: 1700 + 60 * k }); s.noise({ band: 1300, q: 4, for: 0.95, loud: 0.09, rise: 0.2 }); },
    rise: (s, n) => { const base = [392, 440, 349, 523][n]; [1, 1.25, 1.5, 2, 2.5, 3].forEach((q, k) => s.ring(base * q, { at: k * 0.12, for: 2.4, loud: 0.13 })); s.tone({ pitch: base / 2, for: 2.4, loud: 0.14, rise: 0.7 }); },
    rule: (s) => { s.tick({ loud: 0.35, pitch: 2200 }); s.ring(1175, { for: 0.7, loud: 0.14 }); },
    eye: (s) => { s.tone({ wave: 'sawtooth', pitch: 1500, to: 2100, band: 2300, warble: [31, 130], for: 0.8, loud: 0.13 }); s.ring(2093, { at: 0.75, for: 1.8, loud: 0.3 }); },
    // Two barks, small, and made of metal.
    bark: (s, at = 0) => { for (const t of [0, 0.26]) { s.tone({ wave: 'square', pitch: 620, to: 330, band: 1100, q: 3, at: at + t, for: 0.11, loud: 0.3 }); s.noise({ band: 1500, q: 1.5, at: at + t, for: 0.07, loud: 0.22 }); } },
    not: (s) => { s.tone({ wave: 'sawtooth', pitch: 1500, to: 1400, band: 2300, warble: [31, 130], for: 0.5, loud: 0.1 }); s.tone({ pitch: 262, to: 247, at: 0.5, for: 0.3, loud: 0.16 }); },
  },
  make(f) {
    const metal = brass(f, { worn: 0.55 }), bright = brass(f, { rough: 0.17, worn: 0.3 }), blue = steel(f, { ink: '#34508C', rough: 0.2 });
    // The body: a dish with a raised limb divided in degrees and in hours, one more of them than there are.
    f.put(turned([[0, 0.0006], [R * 0.8, 0.0004], [R * 0.94, 0], [R, 0.0008], [R * 1.005, 0.0034], [R * 0.99, 0.0052], [R * 0.965, 0.0056]], { sides: 110 }), metal);
    const limb = canvasTex(1024, 1024, (pen, w) => {
      const c = w / 2;
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = '#1A0E04';
      for (let k = 0; k < 360; k += 1) { const a = (k / 360) * TAU, ten = k % 10 === 0, five = k % 5 === 0; pen.lineWidth = ten ? 3.4 : 1.7; pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * 0.955, c - Math.cos(a) * c * 0.955); pen.lineTo(c + Math.sin(a) * c * (ten ? 0.905 : five ? 0.92 : 0.935), c - Math.cos(a) * c * (ten ? 0.905 : five ? 0.92 : 0.935)); pen.stroke(); }
      for (const r of [0.96, 0.9, 0.805]) { pen.lineWidth = 3; pen.beginPath(); pen.arc(c, c, c * r, 0, TAU); pen.stroke(); }
      const hours = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII'];
      hours.forEach((t, k) => { const a = (k / 13) * TAU; pen.save(); pen.translate(c + Math.sin(a) * c * 0.852, c - Math.cos(a) * c * 0.852); pen.rotate(a); words(pen, t, 0, 0, 38, { color: '#1A0E04', style: '600' }); pen.restore(); });
      // The plate under the map: circles of height and of bearing, for a latitude that is nowhere on Earth.
      pen.save();
      pen.beginPath();
      pen.arc(c, c, c * 0.8, 0, TAU);
      pen.clip();
      pen.lineWidth = 2;
      for (let k = 0; k < 13; k += 1) { pen.beginPath(); pen.arc(c, c - c * 0.24 - k * 2, c * (0.05 + 0.072 * k), 0, TAU); pen.stroke(); }
      for (let k = 0; k < 18; k += 1) { const a = (k / 18) * TAU; pen.beginPath(); pen.moveTo(c, c - c * 0.26); pen.quadraticCurveTo(c + Math.cos(a) * c * 0.5, c - c * 0.26 + Math.sin(a) * c * 0.5, c + Math.cos(a + 0.22) * c * 1.15, c - c * 0.1 + Math.sin(a + 0.22) * c * 1.15); pen.stroke(); }
      pen.restore();
    });
    f.put(new THREE.CircleGeometry(R * 0.968, 90).rotateX(-Math.PI / 2), brass(f, { map: limb, worn: 0.3, rough: 0.3 }), [0, 0.0044, 0]);
    f.put(turned([[R * 0.968, 0.0044], [R * 0.985, 0.0056], [R * 0.95, 0.0056], [R * 0.945, 0.0044]].reverse(), { sides: 90 }), bright);
    // The throne and the ring it hangs by.
    f.put(join([[rope([[-0.017, 0.0028, -R * 0.94], [-0.0135, 0.0028, -R * 1.1], [-0.006, 0.0028, -R * 1.13], [0, 0.0028, -R * 1.24], [0.006, 0.0028, -R * 1.13], [0.0135, 0.0028, -R * 1.1], [0.017, 0.0028, -R * 0.94]], 0.0017, { segs: 44, sides: 10 })], ...[-1, 1].map((s) => [rope(Array.from({ length: 12 }, (_, k) => { const a = k * 0.55, r = 0.0052 * (1 - k / 13); return [s * (0.0068 + Math.cos(a) * r), 0.0028, -R * 1.05 + Math.sin(a) * r]; }), 0.0009, { segs: 26, sides: 7 })]), [new THREE.TorusGeometry(0.0072, 0.0013, 9, 36), [0, 0.0034, -R * 1.24 - 0.0072], [Math.PI / 2 - 0.12, 0, 0]], [new THREE.SphereGeometry(0.0026, 16, 12), [0, 0.0028, -R * 1.24]]]), bright);
    // The star map: a pierced plate of arcs and flames, each flame's point a star.
    const rete = group(f, [0, 0.0058, 0]);
    const ring = (r, wide, x = 0, z = 0) => [new THREE.TorusGeometry(r, wide, 6, 80).rotateX(Math.PI / 2).scale(1, 0.55, 1), [x, 0, z]];
    const flames = Array.from({ length: 17 }, (_, k) => { const a = k * 2.4 + 0.4, r = R * (0.24 + 0.46 * hash(k * 3.7)); return { at: [Math.sin(a) * r, Math.cos(a) * r], a }; });
    f.put(join([ring(R * 0.772, 0.0014), ring(R * 0.4, 0.001, 0, R * 0.33), ring(R * 0.19, 0.0009),
      ...[0, 1, 2, 3].map((k) => [new THREE.BoxGeometry(0.0019, 0.0009, R * 1.54), [0, 0, 0], [0, (k / 4) * Math.PI + 0.2, 0]]).slice(0, 2),
      ...flames.map(({ at: [x, z], a }) => { const turn = a + 1.1; return [rope([[-0.0068, 0, -0.0012], [-0.0038, 0, 0.0014], [-0.0014, 0.0002, -0.0004], [0.001, 0.0006, 0]], (q) => 0.0011 * (1 - q) + 0.00012, { segs: 12, sides: 6 }), [x, 0, z], [0, turn, 0]]; })]), bright, [0, 0, 0], [0, 0, 0], rete);
    f.part('rete', rete, 0.0006);
    // The rule over it, its pin, and the wedge like a horse's head that keeps the whole thing together.
    const rule = group(f, [0, 0.0074, 0], [0, 0.7, 0]);
    f.put(join([[slab(0.0052, R * 1.82, 0.0009, { round: 0.0022 }), [0, 0, 0], [-Math.PI / 2, 0, 0]], ...[-1, 1].map((s) => [slab(0.0052, 0.0052, 0.0009, { round: 0.0008 }), [0, 0.0026, s * R * 0.72]])]), blue, [0, 0, 0], [0, 0, 0], rule);
    f.part('rule', rule, 0.001);
    f.put(join([[turned([[0, 0.0032], [0.0022, 0.003], [0.0036, 0.0018], [0.0038, 0]], { sides: 30 }), [0, 0.0078, 0]], [rope([[-0.0034, 0.0096, 0], [0.001, 0.0098, 0], [0.0042, 0.0104, 0], [0.0056, 0.0122, 0], [0.0076, 0.0118, 0]], (q) => 0.0009 + 0.0005 * Math.sin(q * 3), { segs: 20, sides: 8 })]]), metal);

    // What comes up: stars, and the lines somebody drew between them.
    const sky = group(f, [0, 0.03, -0.004]);
    const star = f.finish({ ink: '#FFFFFF', rough: 0.4, worn: 0, glow: '#CFE2FF', bright: 1.1 });
    const stars = Array.from({ length: MOST }, () => { const g = group(f, [0, 0, 0], [0, 0, 0], sky); f.put(new THREE.OctahedronGeometry(0.0009, 1), star, [0, 0, 0], [0, 0, 0], g); const glow = f.halo('#9EC4FF', 0.01); g.add(glow); return { g, glow, was: new THREE.Vector3(), now: new THREE.Vector3() }; });
    const lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.00016, 0.00016, 1, 5), f.finish({ ink: '#8AB4F0', rough: 0.6, worn: 0, glow: '#5A8CE0', bright: 0.75 }), LINES);
    lines.frustumCulled = false;
    lines.userData.unpointed = true;
    sky.add(lines);
    f.part('sky', sky, 0.004);
    sky.visible = false;
    // A small night under them, so that they have something to shine in.
    const dark_ = { value: 0 };
    const night = f.put(new THREE.CircleGeometry(0.074, 64).rotateX(-Math.PI / 2), own(f, 'float r = length(vUvs - 0.5) * 2.0; vec2 p = (vUvs - 0.5) * 60.0; vec2 cell = floor(p), q = fract(p) - 0.5; float h = h21(cell); vec3 c = mix(vec3(0.012, 0.022, 0.075), vec3(0.05, 0.03, 0.11), fbm(vUvs * 5.0 + uTime * 0.02)); c += vec3(0.7, 0.8, 1.0) * step(0.86, h) * smoothstep(0.16, 0.0, length(q)) * (0.35 + 0.25 * sin(uTime * 2.0 + h * 50.0)); out_ = vec4(c, uDark * 0.93 * smoothstep(1.0, 0.62, r));', { uniforms: { uDark: dark_ }, clear: true }), [0, 0.0135, -0.004]);
    night.userData.unpointed = true;
    night.renderOrder = 2;
    const dust = f.motes({ count: 90, color: '#A8C6FF', size: 0.0016, spread: 0.045 });
    dust.position.y = 0.012;
    f.body.add(dust);
    f.own = { night, dark: dark_, rete, rule, sky, stars, lines, dust, flames, up: 0, drawn: 0, m: new THREE.Object3D(), y: new THREE.Vector3(0, 1, 0), d: new THREE.Vector3() };
    f.state.at = -1;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (part === 'rule') { f.say('rule'); const from = o.rule.rotation.y; f.run('rule', 0.8, (p) => { o.rule.rotation.y = from + p * 1.3; }); state.says = 'Later than you think. It has gone forward an hour that is not there'; return; }
    if (part === 'sky' && state.at >= 0) {
      const s = SKY[state.at];
      if (s.dog && state.eye) { f.say('bark'); state.wag = f.t; state.says = 'Good dog'; return; }
      f.run('ripple', 1.4, (p) => { o.ripple = Math.sin(p * Math.PI); });
      f.say('rise', state.at);
      state.says = s.dog ? 'It is a star short. Something that hums might light one' : s.says;
      return;
    }
    state.busy = true;
    const next = (state.at + 1) % SKY.length;
    const from = o.rete.rotation.y, was = o.up;
    f.say('turn');
    f.run('turn', 1, (p) => { o.rete.rotation.y = from - p * (TAU / 5 + 0.3); o.up = was * (1 - Math.min(1, p * 2.4)); o.drawn = Math.min(o.drawn, 1 - Math.min(1, p * 4)); }, { then: () => {
      state.at = next;
      state.eye = false;
      o.sky.visible = true;
      f.say('rise', next);
      state.says = SKY[next].says;
      f.run('up', 1.5, (p) => { o.up = p; }, { then: () => { state.busy = false; } });
      f.after(0.8, () => f.run('draw', 1.3, (p) => { o.drawn = p; }, { ease: (p) => p }));
    } });
  },
  sonic(f, part) {
    const { own: o, state } = f;
    const s = SKY[state.at];
    if (state.busy) return;
    if (!s?.dog || state.eye || part === 'rete') { if (s && part !== 'rete' && !s.dog) { f.say('not'); state.says = 'It hums back. Nothing missing from that one'; return; } f.spec.work(f, part); return; }
    state.busy = true;
    state.eye = true;
    f.say('eye');
    f.run('eye', 1.1, (p) => { o.eye = p; }, { then: () => { state.busy = false; f.say('bark'); state.wag = f.t; state.says = 'There. A whole dog. Affirmative'; } });
  },
  every(f, dt) {
    const { own: o, state } = f;
    const s = SKY[state.at];
    o.dark.value = smooth(o.up);
    o.night.visible = o.up > 0.01;
    o.dust.set({ bright: 0.5 * o.up, rise: 0.05, spread: 0.045 });
    o.sky.visible = !!s && o.up > 0.01;
    if (!s) return;
    if (!state.eye) o.eye = 0;
    const BIG = 0.046, wag = state.wag && f.t - state.wag < 3 ? 1 : state.eye ? 0.4 : 0;
    const tilt = s.dog && state.eye ? 0.13 * Math.sin(f.t * 1.4) + 0.14 * wag * Math.sin(f.t * 5) : 0;
    o.stars.forEach((one, k) => {
      const [x, y] = s.at[k] ?? [0, 0];
      const there = k < s.at.length;
      let [a, b] = [x, y];
      if (s.wave) b += 0.09 * Math.sin(f.t * 1.8 + x * 4.5);
      if (s.dog && k === 10) { const w = Math.sin(f.t * (wag > 0.5 ? 17 : 7)) * (state.eye ? 0.3 : 0) * (wag + 0.3); a = -0.86 + Math.sin(-0.28 + w) * 0.44; b = 0.1 + Math.cos(-0.28 + w) * 0.44; }
      if (s.dog && k >= 4 && k !== 10) { const [px, py] = [0.42, 0.2]; const [u, v] = [a - px, b - py]; a = px + u * Math.cos(tilt) - v * Math.sin(tilt); b = py + u * Math.sin(tilt) + v * Math.cos(tilt); }
      const late = clamp(o.up * 1.5 - (k / MOST) * 0.5), p = smooth(late);
      const from = o.flames[k].at, turn = o.rete.rotation.y;
      const [fx, fz] = [from[0] * Math.cos(turn) + from[1] * Math.sin(turn), from[1] * Math.cos(turn) - from[0] * Math.sin(turn)];
      const lift = 0.004 * Math.sin(f.t * 0.9 + k * 1.7) + 0.006 * (o.ripple ?? 0) * Math.sin(f.t * 7 + k);
      one.now.set(lerp(fx, a * BIG, p), lerp(-0.022, lift, p), lerp(fz + 0.004, -b * BIG, p));
      one.g.position.copy(one.now);
      const missing = s.dog && k === 11;
      const bright = there ? (missing ? (o.eye ?? 0) : 1) * late : 0;
      one.g.visible = bright > 0.01;
      const twinkle = 0.8 + 0.2 * Math.sin(f.t * 4 + k * 2.3);
      one.g.scale.setScalar(Math.max(0.01, bright * (0.8 + 0.5 * hash(k * 5 + state.at)) * (missing ? 1.5 : 1)));
      one.glow.set(bright * 0.8 * twinkle, 0.0105 * (missing ? 1.7 : 1), missing ? '#FF9A7A' : undefined);
    });
    for (let k = 0; k < LINES; k += 1) {
      const line = s.lines[k];
      const p = line ? clamp(o.drawn * s.lines.length - k) : 0;
      if (!line || p <= 0) { o.m.scale.setScalar(0); o.m.updateMatrix(); o.lines.setMatrixAt(k, o.m.matrix); continue; }
      const [a, b] = [o.stars[line[0]].now, o.stars[line[1]].now];
      o.d.subVectors(b, a);
      const long = o.d.length();
      const gap = Math.min(0.0022, long * 0.2), most = Math.max(1e-5, (long - 2 * gap) * p);
      o.d.divideScalar(long);
      o.m.position.copy(a).addScaledVector(o.d, gap + most / 2);
      o.m.quaternion.setFromUnitVectors(o.y, o.d);
      o.m.scale.set(1, most, 1);
      o.m.updateMatrix();
      o.lines.setMatrixAt(k, o.m.matrix);
    }
    o.lines.instanceMatrix.needsUpdate = true;
    void dt;
  },
  left(f) { const { own: o, state } = f; for (const n of ['turn', 'up', 'draw', 'eye', 'rule']) f.stop(n); for (const n of [...f.tracks.keys()]) if (n.startsWith('after-')) f.forget(n); const up = o.up; f.run('down', 0.5, (p) => { o.up = up * (1 - p); o.drawn = Math.min(o.drawn, 1 - p); }, { then: () => { state.at = -1; o.sky.visible = false; } }); Object.assign(state, { busy: false, eye: false, wag: 0, says: undefined }); },
  sketch(pen, x, y, s, h) {
    h.loop(x, y + s * 0.06, s * 0.29);
    h.loop(x, y + s * 0.06, s * 0.235);
    h.loop(x, y + s * 0.13, s * 0.11);
    h.loop(x, y - s * 0.33, s * 0.05);
    h.line([x - s * 0.2, y + s * 0.2], [x + s * 0.2, y - s * 0.08], 2);
    for (let k = 0; k < 26; k += 1) { const a = (k / 26) * TAU; h.line([x + Math.cos(a) * s * 0.245, y + s * 0.06 + Math.sin(a) * s * 0.245], [x + Math.cos(a) * s * 0.28, y + s * 0.06 + Math.sin(a) * s * 0.28], 0.9); }
    for (let k = 0; k < 6; k += 1) { const a = k * 1.1; h.curve([[x + Math.cos(a) * s * 0.16, y + s * 0.06 + Math.sin(a) * s * 0.16], [x + Math.cos(a + 0.2) * s * 0.19, y + s * 0.06 + Math.sin(a + 0.2) * s * 0.19], [x + Math.cos(a + 0.4) * s * 0.17, y + s * 0.06 + Math.sin(a + 0.4) * s * 0.17]], 1.2); }
  },
};
