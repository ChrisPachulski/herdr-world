// A button tin on the wash-house table, with a picture of a seaside on its lid. Every button that ever came off a coat in
// here. The lid lifts and they climb out and stand in the air as things they remember being: a question mark, a
// scarf, two hearts, the stars of a sky that somebody has a chart of. Then they go back, all but one, which is late.
import { THREE, TAU, hash, clamp, lerp, smooth, brass, steel, enamel, wood, group, words, turned, weld, canvasTex, SERIF, FACE } from './bits.js';

const COUNT = 96;
// Things to be, each a list of points in a square a few centimetres across, in the order they are filled.
const line = (points, n) => { const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0))); return Array.from({ length: n }, (_, k) => { const p = c.getPointAt(k / (n - 1)); return [p.x, p.y, 0]; }); };
const straight = (points, n) => { const long = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1])), all = long.reduce((a, b) => a + b, 0); return Array.from({ length: n }, (_, k) => { let s = (k / (n - 1)) * all, i = 0; while (i < long.length - 1 && s > long[i]) { s -= long[i]; i += 1; } const p = Math.min(1, s / long[i]); return [lerp(points[i][0], points[i + 1][0], p), lerp(points[i][1], points[i + 1][1], p), 0]; }); };
const SHAPES = [
  { says: 'A question mark. They remember a pullover', at: [...line([[-0.022, 0.03], [-0.016, 0.044], [0, 0.05], [0.017, 0.043], [0.021, 0.028], [0.012, 0.014], [0.002, 0.006], [0, -0.008], [0, -0.014]], 78), ...Array.from({ length: 18 }, (_, k) => [Math.cos(k * 2.4) * 0.0014 * Math.sqrt(k), -0.031 + Math.sin(k * 2.4) * 0.0014 * Math.sqrt(k), 0])], tint: ['#C8241C', '#E8342A'] },
  { says: 'Two hearts. They remember a waistcoat', at: [-1, 1].flatMap((s) => Array.from({ length: 48 }, (_, k) => { const a = (k / 48) * TAU, r = 0.00115; return [s * 0.0215 + 16 * Math.sin(a) ** 3 * r, 0.012 + (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * r, 0]; })), beat: true },
  { says: 'A coat, and nobody in it', at: [...[-1, 1].flatMap((s) => straight([[s * 0.005, 0.05], [s * 0.019, 0.045], [s * 0.038, 0.004], [s * 0.029, -0.001], [s * 0.0165, 0.024], [s * 0.0245, -0.036], [s * 0.003, -0.036]], 39)), ...straight([[0, 0.036], [0, -0.034]], 12), [0.0055, 0.022, 0.002], [0.0055, 0.008, 0.002], [0.0055, -0.006, 0.002], [0.0055, -0.02, 0.002], [-0.003, 0.043, 0.001], [0.003, 0.043, 0.001]], sway: true },
  { says: 'The seven stars of Kasterborous. There is a chart of that, a long way south of here', stars: true, at: [[-0.034, 0.03], [-0.017, 0.018], [-0.004, 0.024], [0.006, 0.002], [0.024, 0.01], [0.03, -0.014], [0.012, -0.026]].flatMap(([x, y], i, all) => { const own = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * TAU; return k === 8 ? [x, y, 0] : [x + Math.cos(a) * 0.0042, y + Math.sin(a) * 0.0042, 0]; }); const next = all[i + 1]; return next ? [...own, ...Array.from({ length: 5 }, (_, k) => [lerp(x, next[0], (k + 1.4) / 6.8), lerp(y, next[1], (k + 1.4) / 6.8), 0])] : own; }).slice(0, COUNT), glow: true },
];

export default {
  id: 'laundry-buttons',
  name: 'A tin of buttons with long memories',
  room: 'laundry',
  place: { at: [2.36, -3.7, 9.9], turn: -1.0 },
  line: (f) => f.state.says ?? 'The button tin. It is humming to itself',
  hold: { face: [0.42, 0, 0], size: 0.165, at: [0, 0.052, 0] },
  parts: { lid: (f) => (f.state.open ? 'Lid on, and that is bedtime' : 'The lid'), tin: 'Give it a rattle' },
  sound: {
    lid: (s, open) => { s.ring(open ? 1450 : 980, { for: 0.5, loud: 0.26, parts: [[1, 1], [1.7, 0.6], [2.9, 0.4]] }); s.noise({ band: 1900, q: 1.5, for: 0.09, loud: 0.3 }); },
    fly: (s) => { for (let k = 0; k < 34; k += 1) s.tick({ at: 0.03 * k + 0.03 * hash(k), loud: 0.07 + 0.08 * hash(k * 3), pitch: 2100 + 2300 * hash(k * 7) }); s.tone({ pitch: 262, to: 523, for: 1.3, loud: 0.12, rise: 0.7 }); s.ring(1047, { at: 1.3, for: 1.4, loud: 0.13 }); },
    rattle: (s) => { for (let k = 0; k < 26; k += 1) s.tick({ at: 0.55 * hash(k * 3), loud: 0.14 + 0.1 * hash(k), pitch: 1500 + 2100 * hash(k * 5) }); },
    beat: (s) => { s.thud({ loud: 0.4, pitch: 90 }); s.thud({ at: 0.16, loud: 0.28, pitch: 78 }); },
    late: (s) => { s.tick({ loud: 0.3, pitch: 3400 }); s.ring(2637, { at: 0.02, for: 0.4, loud: 0.14 }); },
  },
  make(f) {
    const W = 0.043, H = 0.034;
    const seaside = canvasTex(768, 768, (pen, w) => {
      const c = w / 2;
      const sky = pen.createLinearGradient(0, 0, 0, w);
      sky.addColorStop(0, '#E8A05A');
      sky.addColorStop(0.42, '#F8E0A8');
      sky.addColorStop(0.5, '#E8D0A0');
      pen.fillStyle = sky;
      pen.fillRect(0, 0, w, w);
      pen.fillStyle = '#2A7A8A';
      pen.fillRect(0, w * 0.5, w, w * 0.22);
      pen.strokeStyle = 'rgba(240,250,250,0.7)';
      pen.lineWidth = 3;
      for (let k = 0; k < 26; k += 1) { const y = w * (0.52 + 0.19 * hash(k)); const x = hash(k * 3) * w; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 18, y - 6, x + 40, y); pen.stroke(); }
      pen.fillStyle = '#E8C88A';
      pen.fillRect(0, w * 0.71, w, w * 0.3);
      // A striped booth, a deck chair, an elephant on roller skates at the edge of the sea; do not ask.
      for (let k = 0; k < 6; k += 1) { pen.fillStyle = k % 2 ? '#F4EEDC' : '#B8342A'; pen.fillRect(w * 0.2 + k * 17, w * 0.5, 17, w * 0.26); }
      pen.fillStyle = '#B8342A';
      pen.beginPath(); pen.moveTo(w * 0.18, w * 0.5); pen.lineTo(w * 0.267, w * 0.41); pen.lineTo(w * 0.355, w * 0.5); pen.fill();
      pen.fillStyle = '#4A5A8A';
      pen.beginPath(); pen.ellipse(w * 0.63, w * 0.63, 62, 44, 0, 0, TAU); pen.fill();
      pen.beginPath(); pen.arc(w * 0.72, w * 0.585, 32, 0, TAU); pen.fill();
      pen.strokeStyle = '#4A5A8A'; pen.lineWidth = 13; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(w * 0.755, w * 0.6); pen.quadraticCurveTo(w * 0.8, w * 0.66, w * 0.785, w * 0.55); pen.stroke();
      for (const x of [0.585, 0.615, 0.66, 0.69]) { pen.fillStyle = '#4A5A8A'; pen.fillRect(w * x - 9, w * 0.65, 18, 40); pen.fillStyle = '#B8342A'; pen.beginPath(); pen.arc(w * x - 6, w * 0.713, 5, 0, TAU); pen.arc(w * x + 7, w * 0.713, 5, 0, TAU); pen.fill(); }
      pen.fillStyle = '#FFF6D8'; pen.beginPath(); pen.arc(w * 0.72, w * 0.27, 40, 0, TAU); pen.arc(w * 0.61, w * 0.31, 22, 0, TAU); pen.fill();
      pen.strokeStyle = '#8A2418'; pen.lineWidth = 16; pen.beginPath(); pen.arc(c, c, w * 0.455, 0, TAU); pen.stroke();
      pen.lineWidth = 4; pen.beginPath(); pen.arc(c, c, w * 0.43, 0, TAU); pen.stroke();
      words(pen, 'GREETINGS FROM', c, w * 0.8, 34, { font: FACE, style: '700', color: '#8A2418', spread: 0.1 });
      words(pen, 'Florana', c, w * 0.865, 58, { style: 'italic 700', color: '#8A2418' });
      pen.fillStyle = 'rgba(120,124,130,0.9)';
      for (let k = 0; k < 50; k += 1) { const a = hash(k * 3) * TAU, r = c * (0.55 + 0.43 * hash(k * 5)); pen.beginPath(); pen.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, 2 + 7 * hash(k) ** 2, 1 + 3 * hash(k * 9), a, 0, TAU); pen.fill(); }
    });
    const red = enamel(f, '#A82E22', { rough: 0.32, coat: 0.8, worn: 0.6, metal: 0.2, dirt: '#4A4A4C', side: THREE.DoubleSide });
    const tin = group(f);
    f.put(turned([[0, 0.0004], [W * 0.95, 0.0004], [W * 0.985, 0], [W, 0.0014], [W, H * 0.62], [W * 0.985, H * 0.64], [W * 0.985, H], [W * 0.965, H], [W * 0.965, 0.002], [0, 0.002]], { sides: 88, flat: false }), red, [0, 0, 0], [0, 0, 0], tin);
    f.part('tin', tin);
    const lid = group(f, [0, H * 0.63, 0]);
    f.put(turned([[W * 0.99, 0], [W * 1.005, 0], [W * 1.008, 0.0118], [W * 0.992, 0.0136]], { sides: 88, flat: false }), red, [0, 0, 0], [0, 0, 0], lid);
    f.put(turned([[W * 0.992, 0.0136], [W * 0.95, 0.0142], [W * 0.93, 0.0136], [W * 0.5, 0.0148], [0, 0.0152]], { sides: 88 }), f.finish({ map: seaside, rough: 0.28, coat: 0.8, worn: 0.35, dirt: '#5A4A3A' }), [0, 0, 0], [0, 0, 0], lid);
    f.part('lid', lid);
    // The buttons: five sorts, instanced, each with its holes; bone, horn, brass, glass and mother of pearl.
    const button = (r, h) => { const g = turned([[0, -h * 0.4], [r * 0.7, -h * 0.4], [r, -h * 0.05], [r * 0.98, h * 0.25], [r * 0.78, h * 0.42], [r * 0.62, h * 0.12], [0, h * 0.16]], { sides: 18 }).rotateX(Math.PI / 2); const { position: p, uv } = g.attributes; for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) / (2 * r) + 0.5, p.getY(i) / (2 * r) + 0.5); return g; };
    const holed = (n, thread) => canvasTex(128, 128, (pen, w) => { const c = w / 2; pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); pen.strokeStyle = 'rgba(0,0,0,0.35)'; pen.lineWidth = 3; pen.beginPath(); pen.arc(c, c, c * 0.63, 0, TAU); pen.stroke(); const at = Array.from({ length: n }, (_, k) => { const a = ((k + 0.5) / n) * TAU; return [c + Math.cos(a) * c * 0.27, c + Math.sin(a) * c * 0.27]; }); if (thread) { pen.strokeStyle = thread; pen.lineWidth = 6; pen.beginPath(); pen.moveTo(...at[0]); pen.lineTo(...at[n / 2]); pen.stroke(); } pen.fillStyle = '#0A0806'; for (const [x, y] of at) { pen.beginPath(); pen.arc(x, y, c * 0.105, 0, TAU); pen.fill(); } });
    const [two, four, sewn] = [holed(2), holed(4), holed(4, '#E8DCC0')];
    const sorts = [
      [button(0.0031, 0.0016), enamel(f, '#B8241C', { rough: 0.15, coat: 1, map: sewn })], [button(0.0028, 0.0014), enamel(f, '#EFE4CC', { rough: 0.3, soft: 0.4, map: two })],
      [button(0.0033, 0.0017), brass(f, { rough: 0.2, worn: 0.4, map: four })], [button(0.0026, 0.0014), enamel(f, '#24407E', { rough: 0.12, coat: 1, map: four })], [button(0.003, 0.0016), enamel(f, '#4A2E1C', { rough: 0.3, coat: 0.6, map: sewn })], [button(0.0029, 0.0014), enamel(f, '#2E7A5A', { rough: 0.12, coat: 1, map: two })],
    ].map(([g, m], k) => { const mesh = new THREE.InstancedMesh(g, m, COUNT / 6); mesh.frustumCulled = false; mesh.userData.unpointed = true; f.body.add(mesh); mesh.userData.sort = k; return mesh; });
    // Where each lies in the tin.
    const lie = Array.from({ length: COUNT }, (_, k) => { const a = hash(k * 3.1) * TAU, r = (W * 0.86) * Math.sqrt(hash(k * 5.3)); return { at: new THREE.Vector3(Math.cos(a) * r, 0.0055 + 0.0135 * hash(k * 7.7), Math.sin(a) * r), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + (hash(k) - 0.5) * 1.1, (hash(k * 2) - 0.5) * 1.1, hash(k * 9) * 6)) }; });
    const stars = f.motes({ count: 80, color: '#BFD8FF', size: 0.0022, spread: 0.04 });
    stars.position.y = 0.03;
    f.body.add(stars);
    f.own = { lid, sorts, lie, stars, from: lie.map((l) => ({ at: l.at.clone(), q: l.q.clone() })), now: lie.map((l) => ({ at: l.at.clone(), q: l.q.clone() })), to: null, p: 1, m: new THREE.Matrix4(), one: new THREE.Vector3(1, 1, 1), tin };
    Object.assign(f.state, { open: false, n: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'tin' && !state.up) { f.say('rattle'); f.run('rattle', 0.6, (p) => { o.tin.position.x = Math.sin(p * 50) * 0.0025 * Math.sin(p * Math.PI); o.jolt = Math.sin(p * Math.PI); }); return; }
    if (state.busy) return;
    const go = (to, then) => { o.from.forEach((was, k) => { was.at.copy(o.now[k].at); was.q.copy(o.now[k].q); }); o.to = to; f.run('go', to ? 1.55 : 1.1, (p) => { o.p = p; }, { ease: (p) => p, then }); };
    if (part === 'lid' && state.open) {
      state.busy = true;
      state.up = null;
      f.say('fly');
      go(null, () => { state.busy = false; });
      // All but one.
      f.after(1.2, () => { f.say('lid', false); f.spring('lid', 0, (v) => o.tip(v), { stiff: 80, damp: 16 }); });
      f.after(2.1, () => { f.say('late'); state.says = undefined; });
      state.open = false;
      state.says = 'One is late. It always is';
      return;
    }
    state.busy = true;
    const wait = state.open ? 0 : 0.45;
    if (!state.open) { state.open = true; f.say('lid', true); f.spring('lid', 1, (v) => o.tip(v), { from: 0, stiff: 60, damp: 12 }); }
    const shape = SHAPES[state.n % SHAPES.length];
    state.n += 1;
    f.after(wait, () => { f.say('fly'); state.up = shape; go(shape, () => { state.busy = false; if (shape.beat && f.held) f.say('beat'); }); state.says = shape.says; });
  },
  every(f) {
    const { own: o, state } = f;
    o.tip ??= (v) => { o.lid.position.set(-0.052 * v, 0.0214 + 0.03 * v * (1.3 - v) , -0.03 * v); o.lid.rotation.set(-0.5 * v, 0, 1.12 * v); };
    const { m, one } = o;
    const q = o.q ??= new THREE.Quaternion(), at = o.at ??= new THREE.Vector3(), spin = o.spin ??= new THREE.Euler();
    const shape = o.to;
    const beat = shape?.beat ? 1 + 0.1 * Math.max(0, Math.sin(f.t * 6.6)) ** 6 + 0.06 * Math.max(0, Math.sin(f.t * 6.6 - 1.1)) ** 6 : 1;
    for (let k = 0; k < COUNT; k += 1) {
      // Each in its turn; the last one goes home well after the rest.
      const late = shape ? hash(k * 13.7) * 0.42 : k === 17 ? 0.42 : hash(k * 13.7) * 0.25;
      const p = smooth(clamp((o.p - late) / 0.58));
      if (shape) {
        const s = shape.at[(k * 37) % shape.at.length];
        at.set(s[0] * beat, 0.092 + (s[1] - 0.008) * beat + 0.0007 * Math.sin(f.t * 1.7 + k), (s[2] ?? 0) + (shape.sway ? 0.004 * Math.sin(f.t * 1.3 + s[1] * 50) : 0.0008 * Math.sin(f.t * 1.2 + k * 2)));
        spin.set(0.12 * Math.sin(f.t + k), 0.16 * Math.sin(f.t * 0.8 + k * 1.3), k);
        q.setFromEuler(spin);
      } else { at.copy(o.lie[k].at); q.copy(o.lie[k].q); if (o.jolt) at.y += 0.007 * o.jolt * Math.abs(Math.sin(f.t * 21 + k)); }
      const now = o.now[k];
      now.at.lerpVectors(o.from[k].at, at, p);
      if (p > 0 && p < 1) { const up = Math.sin(p * Math.PI); now.at.y += 0.022 * up; const a = k * 1.9 + p * 7; now.at.x += Math.cos(a) * 0.013 * up; now.at.z += Math.sin(a) * 0.013 * up; }
      now.q.slerpQuaternions(o.from[k].q, q, p);
      if (p > 0 && p < 1) now.q.multiply(o.tumble ??= new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 0.3, 0)));
      m.compose(now.at, now.q, one);
      o.sorts[k % 6].setMatrixAt(Math.floor(k / 6), m);
    }
    o.sorts.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
    if (!f.tracks.has('rattle')) o.jolt = 0;
    o.shine = (o.shine ?? 0) + ((shape?.glow && !state.busy ? 1 : 0) - (o.shine ?? 0)) * Math.min(1, f.dt * 2);
    o.stars.set({ bright: o.shine * 0.9, rise: 0.1, spread: 0.05 });
    o.sorts.forEach((mesh, k) => mesh.material.uniforms.uGlow.value.set(['#FFB0A0', '#FFF6D8', '#FFD880', '#A0C0FF', '#FFD0A0', '#A0FFD0'][k]).multiplyScalar(0.2 * o.shine * (0.8 + 0.2 * Math.sin(f.t * 3 + k))));
  },
  left(f) { const { own: o, state } = f; f.stop('go'); if (state.open || o.to) { state.open = false; state.up = null; o.from.forEach((was, k) => { was.at.copy(o.now[k].at); was.q.copy(o.now[k].q); }); o.to = null; f.run('go', 0.6, (p) => { o.p = p; }); f.spring('lid', 0, (v) => o.tip(v), { stiff: 90, damp: 18 }); } state.busy = false; state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x, y + s * 0.16, s * 0.24, s * 0.07);
    h.curve([[x - s * 0.24, y + s * 0.16], [x - s * 0.24, y + s * 0.32], [x, y + s * 0.38], [x + s * 0.24, y + s * 0.32], [x + s * 0.24, y + s * 0.16]]);
    for (let k = 0; k < 11; k += 1) { const a = 2.7 - k * 0.42; const [bx, by] = k < 8 ? [x + Math.cos(a) * s * 0.11, y - s * 0.18 - Math.sin(a) * s * 0.11] : [x, y - s * 0.06 + (k - 8) * s * 0.055]; h.loop(bx, by, s * 0.026); h.dot(bx, by, s * 0.007); }
    h.loop(x - s * 0.33, y + s * 0.02, s * 0.12, s * 0.15, 0.5);
  },
};
