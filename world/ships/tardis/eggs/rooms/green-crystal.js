// A blue crystal on the lily pool's coping, wrapped in a gentleman's handkerchief by somebody who had to leave quickly.
// Unwrapped it lights. Touched, it lights the inside of one's head: rings go out from it and the thought it
// is having is told. A small blue spider comes round from behind to see who has it, and would like it back. Asked by a sonic it
// sings, and the spider dances, since nobody is looking.
import { THREE, TAU, hash, clamp, lerp, smooth, cloth, own, group, rope, weld, canvasTex, turned, words, SERIF } from './bits.js';
import { sheet, bend } from '../kit.js';

const THOUGHTS = ['It thinks you are holding it upside down', 'It is thinking of a mountain, and home', 'It thinks you ought to telephone your mother', 'It is thinking of a number. It is always eleven', 'It thinks you have a kind face. The spider is less sure'];
const N = 30;

export default {
  id: 'green-crystal',
  name: 'A blue crystal, on loan',
  room: 'greenhouse',
  place: { at: [2.18, -4.0, 9.9], turn: -0.9 },
  line: (f) => f.state.says ?? 'Somebody’s handkerchief, tied round something blue',
  hold: { face: [0.5, 0, 0], size: 0.125, at: [0, 0.022, 0] },
  parts: { cloth: (f) => (f.state.open ? 'Wrap it up again' : 'Undo it'), crystal: 'Touch it, and think of nothing', spider: 'She would like it back. She has filled in a form' },
  sound: {
    cloth: (s) => s.noise({ band: 1300, to: 500, q: 0.8, for: 0.6, loud: 0.26, rise: 0.12 }),
    wake: (s) => { [523, 784, 1175, 1760].forEach((p, k) => { s.tone({ pitch: p, for: 2.6 - k * 0.3, at: k * 0.12, rise: 0.4, loud: 0.17, warble: [3 + k, p * 0.004] }); }); },
    think: (s, n) => { const p = [440, 494, 587, 659, 740][n % 5]; for (let k = 0; k < 4; k += 1) s.tone({ pitch: p * (1 + k * 0.5), to: p * (1.02 + k * 0.5), at: k * 0.16, for: 1.8, rise: 0.5, loud: 0.15 / (1 + k * 0.4), warble: [6, 5] }); s.murmur({ at: 0.4, for: 1.6, loud: 0.12, pitch: 210, count: 2 }); },
    feet: (s) => { for (let k = 0; k < 22; k += 1) s.tick({ at: k * 0.045 + 0.015 * hash(k), loud: 0.07, pitch: 3600 + 700 * hash(k * 3) }); },
    dance: (s) => { const tune = [587, 659, 740, 880, 740, 659, 587, 494]; tune.forEach((p, k) => { s.ring(p, { at: k * 0.26, for: 0.8, loud: 0.17 }); s.ring(p * 1.5, { at: k * 0.26 + 0.13, for: 0.5, loud: 0.09 }); for (let q = 0; q < 4; q += 1) s.tick({ at: k * 0.26 + q * 0.06, loud: 0.07, pitch: 3500 }); }); s.tone({ pitch: 147, for: 2.2, loud: 0.2, rise: 0.2 }); },
  },
  make(f) {
    // The crystal: a cluster, one tall six-sided point and four lesser, each cut to its own chisel.
    const point = (r, h, tip, seed) => {
      const ring = (k, y, s) => { const a = (k / 6) * TAU + seed; const q = r * s * (0.86 + 0.28 * hash(seed * 7 + (k % 6))); return new THREE.Vector3(Math.cos(a) * q, y + (y > 0 ? 0.0022 * (hash(seed + (k % 6) * 3) - 0.5) : 0), Math.sin(a) * q); };
      const position = [], uv = [], index = [];
      const top = new THREE.Vector3(r * 0.22 * (hash(seed) - 0.5), h + tip, r * 0.22 * (hash(seed * 2) - 0.5));
      const tri = (a, b, c) => { [a, b, c].forEach((v) => position.push(v.x, v.y, v.z)); uv.push(0, 0, 1, 0, 0.5, 1); index.push(index.length, index.length + 1, index.length + 2); };
      for (let k = 0; k < 6; k += 1) { const [a, b, c, d] = [ring(k, 0, 0.82), ring((k + 1) % 6, 0, 0.82), ring(k, h, 1), ring((k + 1) % 6, h, 1)]; tri(a, c, b); tri(b, c, d); tri(c, top, d); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    };
    const u = { uLit: { value: 0.12 }, uPulse: { value: -9 } };
    const crystal = group(f, [0, 0.0035, 0]);
    const cut = own(f, `
      vec3 v = normalize(eyeOwn - vOwn), n = normalize(nOwn);
      if (!gl_FrontFacing) n = -n;
      float nv = clamp(dot(n, v), 0.0, 1.0);
      // Looked into: the far faces seen broken through the near ones, veils and motes hung inside.
      vec3 into = refract(-v, n, 0.64);
      vec3 p = vOwn * 90.0 + into * 1.1;
      float veil = fbm(p.xy + p.z * 0.7) * 0.7 + fbm(p.yz * 2.1 - uTime * 0.05) * 0.5;
      float facet = 0.5 + 0.5 * sin(dot(into, vec3(23.0, 31.0, 17.0)));
      float spark = smoothstep(0.86, 0.97, n21(p.xy * 9.0 + p.z * 5.0));
      float height = clamp(vOwn.y * 24.0, 0.0, 1.0);
      float pulse = exp(-pow((length(vOwn - vec3(0.0, 0.012, 0.0)) * 40.0 - uPulse * 4.0), 2.0) * 2.0);
      vec3 blue = mix(vec3(0.02, 0.05, 0.34), vec3(0.1, 0.42, 1.0), clamp(veil * 0.8 + 0.35 * facet, 0.0, 1.0));
      vec3 c = blue * (0.32 + 0.95 * uLit) * (0.55 + 0.6 * height);
      c += vec3(0.4, 0.8, 1.0) * (spark * 0.45 + veil * veil * 0.34 * uLit + pulse * 0.6);
      c += vec3(0.75, 0.9, 1.0) * (pow(1.0 - nv, 3.0) * 0.55 + 0.75 * smoothstep(0.93, 0.985, dot(reflect(-v, n), normalize(vec3(-0.4, 0.7, 0.55)))));
      out_.rgb = c;`, { uniforms: u, side: THREE.DoubleSide });
    f.put(weld([[point(0.0088, 0.0245, 0.0118, 1), [0, 0, 0], [0.06, 0, -0.08]], [point(0.0056, 0.0135, 0.0075, 2), [0.0098, -0.001, 0.0034], [0.2, 0, -0.56]], [point(0.005, 0.0115, 0.0068, 3), [-0.0092, -0.001, 0.0042], [0.3, 0, 0.62]], [point(0.0044, 0.0088, 0.0056, 4), [0.0022, -0.001, 0.0094], [0.74, 0, -0.12]], [point(0.0048, 0.0152, 0.0066, 5), [-0.0042, -0.001, -0.0082], [-0.42, 0, 0.26]], [point(0.0032, 0.0058, 0.0042, 6), [0.0082, -0.001, -0.0076], [-0.6, 0, -0.66]]]), cut, [0, 0, 0], [0, 0, 0], crystal);
    f.part('crystal', crystal, 0.002);
    const shine = f.halo('#3E8CFF', 0.12);
    shine.position.set(0, 0.022, 0);
    f.body.add(shine);
    // The rings it sends out, over the stone.
    const ringed = { uAt: { value: 9 } };
    const rings = f.put(new THREE.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2), own(f, 'float r = length(vUvs - 0.5) * 2.0; float k = 0.0; for (int i = 0; i < 3; i++) { float at = uAt - float(i) * 0.22; k += smoothstep(0.05, 0.0, abs(r - at)) * step(0.0, at) * (1.0 - clamp(at, 0.0, 1.0)); } out_ = vec4(vec3(0.3, 0.65, 1.0), k * 0.2);', { uniforms: ringed, add: true }), [0, 0.0085, 0]);
    rings.userData.unpointed = true;
    // The handkerchief: linen, a blue border, an initial; folded up round it, or let fall open.
    const linen = cloth(f, '#FFFFFF', { soft: 0.8, worn: 0.2, map: canvasTex(512, 512, (pen, w) => { pen.fillStyle = '#F2EEE2'; pen.fillRect(0, 0, w, w); pen.strokeStyle = '#2A4A9A'; pen.lineWidth = 9; pen.strokeRect(26, 26, w - 52, w - 52); pen.lineWidth = 3; pen.strokeRect(42, 42, w - 84, w - 84); pen.strokeStyle = 'rgba(120,120,130,0.12)'; pen.lineWidth = 1; for (let k = 0; k < 128; k += 1) { pen.strokeRect(k * 4, 0, 0.1, w); pen.strokeRect(0, k * 4, w, 0.1); } words(pen, 'D', w * 0.86, w * 0.86, 70, { style: 'italic 600', color: '#2A4A9A' }); }) });
    const S = 0.118;
    const shape = (open) => (a, b) => {
      const x = (a - 0.5) * 2, z = (b - 0.5) * 2;
      const r = Math.hypot(x, z), t = Math.atan2(z, x);
      // Open: laid flat with its creases and a little rumple. Shut: drawn up, gathered to a neck, its corners out.
      const flat = [x * S * 0.5, 0.0008 + 0.0022 * Math.abs(Math.sin(x * 3.1 + 0.4) * Math.sin(z * 2.7)) + 0.0026 * smooth(clamp(r - 0.75)) * (0.5 + 0.5 * Math.sin(t * 4 + 1)), z * S * 0.5];
      const s = r * S * 0.5;
      const belly = 0.0195, neck = 0.0046, folds = 1 + 0.17 * Math.sin(t * 9) * clamp(r * 1.4 - 0.2);
      let q, y;
      if (s < 0.017) { q = s; y = 0.0008; } else if (s < 0.05) { const k = (s - 0.017) / 0.033; q = lerp(belly, neck, smooth(clamp(k * 1.25 - 0.25))) - (1 - clamp(k * 5)) * 0.0025; y = 0.0008 + k * 0.0415; } else { const k = (s - 0.05) / 0.034; q = neck + 0.0165 * k ** 0.8 * (1 + 0.3 * Math.sin(t * 4)); y = 0.0423 + 0.016 * Math.sin(Math.min(1, k) * 1.7) - 0.006 * k * k; }
      q *= folds;
      const shut = [Math.cos(t) * q, y, Math.sin(t) * q];
      return [0, 1, 2].map((i) => lerp(shut[i], flat[i], open));
    };
    const cloth_ = f.put(sheet(shape(0), N, N), linen);
    f.part('cloth', cloth_);
    const knot = f.put(rope([[0.0062, 0.0425, 0], [0, 0.0425, 0.0062], [-0.0062, 0.0425, 0], [0, 0.0425, -0.0062], [0.0062, 0.0425, 0]], 0.0009, { segs: 30, sides: 8, closed: true }), cloth(f, '#7A4A2A'));
    // The spider: blue, furred, the size of a thumbnail, eight legs that all know their part.
    const fur = f.finish({ ink: '#2A5AD8', rough: 0.55, soft: 0.7, coat: 0.2, worn: 0.2, dirt: '#101A40' });
    const spider = group(f, [0, 0.004, -0.04]);
    const body = group(f, [0, 0.0042, 0], [0, 0, 0], spider);
    f.put(weld([[new THREE.SphereGeometry(1, 26, 18), [0, 0.0009, -0.0044], [0.2, 0, 0], [0.0038, 0.0034, 0.0048]], [new THREE.SphereGeometry(1, 20, 14), [0, 0, 0.0012], [0, 0, 0], [0.0025, 0.002, 0.0028]], ...Array.from({ length: 60 }, (_, k) => { const y = 1 - (k / 30), a = k * 2.4, r = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(y)) ** 2)); const m = new THREE.Object3D(); const d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.position.set(d.x * 0.0038, 0.0009 + d.y * 0.0034, -0.0044 + d.z * 0.0048); m.updateMatrix(); return [new THREE.ConeGeometry(0.00014, 0.0017, 4).applyMatrix4(m.matrix)]; }), ...[-1, 1].map((s) => [rope([[s * 0.0009, -0.0004, 0.0036], [s * 0.0013, -0.0012, 0.0049], [s * 0.0006, -0.0024, 0.0054]], (q) => 0.0006 * (1 - 0.7 * q), { segs: 8, sides: 6 })])]), fur, [0, 0, 0], [0, 0, 0], body);
    const eyes = f.finish({ ink: '#0A0A14', rough: 0.04, coat: 1, worn: 0, glow: '#6AD0FF', bright: 0.25 });
    f.put(weld([[-0.0008, 0.001, 0.0036, 0.0007], [0.0008, 0.001, 0.0036, 0.0007], [-0.0018, 0.0012, 0.0029, 0.00045], [0.0018, 0.0012, 0.0029, 0.00045], [-0.0005, 0.0019, 0.0027, 0.0004], [0.0005, 0.0019, 0.0027, 0.0004]].map(([x, y, z, r]) => [new THREE.SphereGeometry(r, 12, 9), [x, y, z]])), eyes, [0, 0, 0], [0, 0, 0], body);
    const legs = Array.from({ length: 8 }, (_, k) => { const s = k % 2 ? 1 : -1, row = Math.floor(k / 2); const hip = group(f, [s * 0.0018, 0.0002, 0.0024 - row * 0.0014], [0, -s * (0.75 - row * 0.52), 0], body); const thigh = group(f, [0, 0, 0], [0, 0, 0], hip); f.put(rope([[0, 0, 0], [s * 0.0028, 0.0026, 0], [s * 0.0058, 0.0034, 0]], (q) => 0.00062 - 0.00018 * q, { segs: 8, sides: 6 }), fur, [0, 0, 0], [0, 0, 0], thigh); const shin = group(f, [s * 0.0058, 0.0034, 0], [0, 0, 0], thigh); f.put(rope([[0, 0, 0], [s * 0.0026, -0.0028, 0], [s * 0.0042, -0.0076, 0]], (q) => 0.00046 - 0.00026 * q, { segs: 8, sides: 6 }), fur, [0, 0, 0], [0, 0, 0], shin); return { hip, thigh, shin, s, row, turn: hip.rotation.y }; });
    f.part('spider', spider, 0.005);
    spider.visible = false;
    f.own = { crystal, u, shine, ringed, cloth: cloth_, shape, knot, spider, body, legs, open: 0, walk: 0, at: 0 };
    f.own.fold = (v) => { f.own.open = v; bend(cloth_.geometry, shape(v), N, N); knot.visible = v < 0.12; crystal.visible = v > 0.04; };
    f.own.fold(0);
    crystal.visible = false;
    Object.assign(f.state, { open: false, n: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'cloth' || !state.open) {
      if (state.busy) return;
      state.open = !state.open;
      f.say('cloth');
      const from = o.open;
      f.run('fold', 0.95, (p) => o.fold(lerp(from, state.open ? 1 : 0, p)));
      if (state.open) { f.after(0.6, () => { f.say('wake'); f.run('wake', 1.6, (p) => { o.glow = p; }); }); state.says = 'Blue. Bluer than it has any right to be'; }
      else { f.run('wake', 0.5, (p) => { o.glow = 1 - p; }); state.near = false; state.says = undefined; }
      return;
    }
    if (part === 'spider') { state.says = state.asked ? 'She has asked twice now, quite politely' : 'She would like it back. She has filled in a form'; state.asked = true; f.say('feet'); state.hop = f.t; return; }
    const n = state.n;
    state.n += 1;
    f.say('think', n);
    f.run('ring', 2.2, (p) => { o.ringed.uAt.value = p * 1.5; o.u.uPulse.value = p * 2.4; }, { ease: (p) => p, then: () => { o.ringed.uAt.value = 9; } });
    state.says = THOUGHTS[n % THOUGHTS.length];
    if (!state.near) f.after(1.2, () => { if (!f.held) return; state.near = true; o.spider.visible = true; f.say('feet'); f.run('walk', 2.2, (p) => { o.at = p; }, { ease: (p) => p }); });
  },
  sonic(f, part) {
    const { own: o, state } = f;
    if (!state.open) { f.spec.work(f, part); return; }
    if (state.busy) return;
    state.busy = true;
    f.say('dance');
    if (!state.near) { state.near = true; o.spider.visible = true; f.run('walk', 1, (p) => { o.at = p; }); }
    state.dance = f.t;
    state.says = 'It is singing, and she is dancing. You did not see this';
    f.after(2.6, () => { state.dance = 0; state.busy = false; });
  },
  every(f, dt) {
    const { own: o, state } = f;
    const lit = (o.glow ?? 0) * (0.62 + 0.12 * Math.sin(f.t * 1.9)) + (state.dance ? 0.4 * Math.abs(Math.sin(f.t * 6)) : 0);
    o.u.uLit.value = 0.1 + lit;
    o.shine.set(lit * 0.15, 0.1);
    f.look.uAir.value.lerp(o.tone ??= new THREE.Color('#1E3E9A'), 0.45 * lit);
    if (!o.spider.visible) return;
    // Round from behind, by the left, to stand at the corner and look up.
    if (!state.near && o.at > 0) { o.at = Math.max(0, o.at - dt * 0.8); if (!o.at) o.spider.visible = false; }
    const a = lerp(Math.PI * 0.86, Math.PI * 0.08, smooth(o.at)) + Math.PI;
    const r = lerp(0.052, 0.04, o.at);
    const before = o.where ??= new THREE.Vector3();
    const x = Math.sin(a) * r * 1.05 * 1, z = Math.cos(a) * r * -1 * -1;
    const px = -Math.sin(lerp(Math.PI, 0.72, smooth(o.at))) * r, pz = Math.cos(lerp(Math.PI, 0.72, smooth(o.at))) * r;
    const jig = state.dance ? Math.sin(f.t * 12) : 0;
    const moved = Math.hypot(px - before.x, pz - before.z);
    before.set(px, 0, pz);
    o.walk += moved * 900 + (state.dance ? dt * 13 : 0);
    const hop = state.hop && f.t - state.hop < 0.5 ? Math.sin(((f.t - state.hop) / 0.5) * Math.PI) : 0;
    o.spider.position.set(px + jig * 0.003, 0.0034 + 0.006 * hop, pz);
    const face = moved > 1e-5 ? Math.atan2(px * 0 + (pz > 0 ? 0.6 : -1) * (px < 0 ? 1 : 1), 1) : Math.atan2(f.eye.x - px, f.eye.z - pz);
    const goal = state.dance ? f.t * 5 : face;
    o.turn = (o.turn ?? 0) + Math.atan2(Math.sin(goal - (o.turn ?? 0)), Math.cos(goal - (o.turn ?? 0))) * Math.min(1, dt * 7);
    o.spider.rotation.y = o.turn;
    o.body.position.y = 0.0042 + 0.0004 * Math.sin(f.t * 2.4) + 0.0012 * Math.abs(jig);
    o.body.rotation.x = -0.22 * (moved < 1e-5 ? 1 : 0.2);
    o.legs.forEach((l, k) => { const phase = o.walk * 0.9 + (k % 2 ? 0 : Math.PI) + l.row * 1.6; const step = Math.min(1, moved * 3000 + (state.dance ? 1 : 0)); const wave = !step && k === 0 && (f.t % 5) < 1.2 ? Math.sin(f.t * 13) * 0.4 + 0.7 : 0; l.hip.rotation.y = l.turn + Math.sin(phase) * 0.3 * step; l.thigh.rotation.z = l.s * (Math.max(0, Math.cos(phase)) * 0.35 * step + wave); l.shin.rotation.z = l.s * wave * 0.5; });
  },
  left(f) { const { own: o, state } = f; f.stop('fold'); f.stop('ring'); if (state.open) { state.open = false; const from = o.open; f.run('fold', 0.5, (p) => o.fold(from * (1 - p))); f.run('wake', 0.3, (p) => { o.glow = 1 - p; }); } state.near = false; state.busy = false; state.dance = 0; state.says = undefined; o.at = 0; o.spider.visible = false; },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.06, y + s * 0.18], [x - s * 0.09, y - s * 0.14], [x, y - s * 0.32], [x + s * 0.08, y - s * 0.15], [x + s * 0.07, y + s * 0.18]]);
    h.line([x - s * 0.09, y - s * 0.14], [x + s * 0.01, y - s * 0.1]);
    h.line([x + s * 0.01, y - s * 0.1], [x + s * 0.08, y - s * 0.15]);
    h.line([x + s * 0.01, y - s * 0.1], [x + s * 0.01, y + s * 0.18]);
    h.line([x + s * 0.01, y - s * 0.1], [x, y - s * 0.32], 1);
    h.curve([[x - s * 0.36, y + s * 0.2], [x - s * 0.14, y + s * 0.16], [x + s * 0.06, y + s * 0.24], [x + s * 0.36, y + s * 0.16], [x + s * 0.2, y + s * 0.36], [x - s * 0.2, y + s * 0.38], [x - s * 0.36, y + s * 0.2]]);
    h.loop(x + s * 0.27, y + s * 0.02, s * 0.045);
    for (let k = 0; k < 8; k += 1) { const q = k < 4 ? -1 : 1, r = (k % 4) - 1.5; h.curve([[x + s * 0.27 + q * s * 0.04, y + s * 0.02 + r * s * 0.012], [x + s * 0.27 + q * s * 0.09, y - s * 0.02 + r * s * 0.03], [x + s * 0.27 + q * s * 0.12, y + s * 0.06 + r * s * 0.025]], 1); }
  },
};
