// A tin of boot polish on the settle, MIDNIGHT, with a butterfly key in its side. The key turned, the lid comes up on a black so
// deep and so well polished that there are stars in it. A finger drawn through it leaves a comet. Buffed with the rag the sky
// comes up brighter, and what is in it goes by: a whale, a box kite, a very old moon.
import { THREE, TAU, hash, clamp, lerp, smooth, steel, enamel, cloth, brass, own, group, words, round, turned, join, rope, canvasTex, FACE, SERIF } from './bits.js';
import { sheet, bend } from '../kit.js';

const R = 0.0365;
const GOES = ['A comet, where your finger was', 'A whale, a long way up. It has seen you', 'A kite. There is no wind there, so it is showing off', 'A very old moon. It used to be somebody’s'];

export default {
  id: 'boot-polish',
  name: 'Midnight, in a tin',
  room: 'kitchen',
  place: { at: [-5.06, 1.1, 9.42], turn: 1.9 },
  line: (f) => f.state.says ?? 'Boot polish. Shade: Midnight',
  hold: { face: [1.02, 0, 0], size: 0.115, at: [0.004, 0.012, -0.004] },
  parts: { key: (f) => (f.state.open ? 'The key' : 'Turn the key'), lid: (f) => (f.state.open ? 'The lid. Put the night away' : 'It wants its key turned'), polish: 'Just a fingertip', rag: 'Buff it' },
  sound: {
    key: (s) => { s.tick({ loud: 0.4, pitch: 1900 }); s.tone({ wave: 'sawtooth', pitch: 520, to: 700, band: 1500, q: 9, for: 0.16, loud: 0.12, at: 0.04 }); s.ring(1240, { at: 0.24, for: 0.4, loud: 0.26, parts: [[1, 1], [1.6, 0.6], [2.7, 0.4]] }); },
    night: (s) => { s.tone({ pitch: 65, for: 3, loud: 0.34, rise: 1 }); s.tone({ pitch: 98, for: 2.8, loud: 0.2, rise: 1.2 }); for (let k = 0; k < 9; k += 1) s.ring(1568 + 1500 * hash(k * 3), { at: 0.3 + k * 0.17, for: 1, loud: 0.05 }); },
    comet: (s) => { s.noise({ band: 3800, to: 700, q: 2, for: 1.3, loud: 0.2, rise: 0.04 }); s.tone({ pitch: 1760, to: 440, for: 1.3, loud: 0.14, rise: 0.02 }); for (let k = 0; k < 8; k += 1) s.ring(2600 - 200 * k, { at: k * 0.09, for: 0.4, loud: 0.06 }); },
    whale: (s) => { s.tone({ pitch: 98, to: 196, for: 1.3, loud: 0.34, rise: 0.4, warble: [3, 5] }); s.tone({ pitch: 196, to: 117, at: 1.2, for: 1.6, loud: 0.3, rise: 0.3, warble: [2.4, 4] }); },
    kite: (s) => { s.noise({ band: 900, to: 1500, q: 1, for: 1.6, loud: 0.2, rise: 0.5 }); for (let k = 0; k < 6; k += 1) s.noise({ band: 2200, q: 2, at: 0.3 + k * 0.17, for: 0.05, loud: 0.12 }); },
    moon: (s) => { [330, 392, 494, 587].forEach((p, k) => s.tone({ pitch: p, for: 2.4, at: k * 0.24, loud: 0.14, rise: 0.6 })); },
    buff: (s) => { for (let k = 0; k < 7; k += 1) s.noise({ band: 1100 + (k % 2) * 600, q: 1.5, at: k * 0.12, for: 0.12, loud: 0.26, rise: 0.04 }); s.ring(2093, { at: 0.86, for: 1.1, loud: 0.14 }); },
    shut: (s) => { s.ring(980, { for: 0.4, loud: 0.28, parts: [[1, 1], [1.7, 0.6], [2.9, 0.4]] }); s.thud({ loud: 0.3, pitch: 220 }); },
  },
  make(f) {
    const tinned = steel(f, { ink: '#C8CACC', rough: 0.24, worn: 0.4, side: THREE.DoubleSide });
    const face = canvasTex(1024, 1024, (pen, w) => {
      const c = w / 2;
      pen.fillStyle = '#12163A';
      pen.fillRect(0, 0, w, w);
      const g = pen.createRadialGradient(c, c * 0.9, 0, c, c, c);
      g.addColorStop(0, '#2A3A86');
      g.addColorStop(1, '#0E1230');
      pen.fillStyle = g;
      pen.beginPath(); pen.arc(c, c, c * 0.98, 0, TAU); pen.fill();
      pen.strokeStyle = '#E8C868';
      for (const [r, l] of [[0.955, 12], [0.9, 4], [0.655, 4], [0.63, 9]]) { pen.lineWidth = l; pen.beginPath(); pen.arc(c, c, c * r, 0, TAU); pen.stroke(); }
      round(pen, 'TIME & LEATHER', c, c, c * 0.775, 78, { font: FACE, style: '800', color: '#E8C868', spread: 1.12 });
      round(pen, 'feeds, preserves, forgives', c, c, c * 0.775, 50, { at: Math.PI, inward: true, style: 'italic 600', color: '#F4EAD0', spread: 1.1 });
      // A boot by moonlight, polished enough to have a star on its toe.
      pen.fillStyle = '#F4E6B8';
      pen.beginPath(); pen.arc(c + 118, c - 120, 62, 0, TAU); pen.fill();
      pen.fillStyle = '#1E2A66';
      pen.beginPath(); pen.arc(c + 92, c - 136, 54, 0, TAU); pen.fill();
      pen.fillStyle = '#04050E';
      pen.beginPath(); pen.moveTo(c - 118, c - 150); pen.lineTo(c + 6, c - 150); pen.quadraticCurveTo(c - 4, c - 40, c + 40, c + 6); pen.quadraticCurveTo(c + 176, c + 18, c + 178, c + 74); pen.lineTo(c + 178, c + 96); pen.lineTo(c - 26, c + 96); pen.lineTo(c - 30, c + 116); pen.lineTo(c - 122, c + 116); pen.quadraticCurveTo(c - 138, c + 10, c - 118, c - 150); pen.fill();
      pen.strokeStyle = '#E8C868'; pen.lineWidth = 5; pen.stroke();
      pen.fillStyle = '#FFFFFF';
      const star = (x, y, r) => { pen.beginPath(); for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU, q = k % 2 ? r * 0.2 : r; pen.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } pen.fill(); };
      star(c + 128, c + 38, 42);
      for (let k = 0; k < 26; k += 1) { const a = hash(k * 3) * TAU, r = c * 0.58 * Math.sqrt(hash(k * 5)); star(c + Math.cos(a) * r, c - 60 + Math.sin(a) * r * 0.7, 3 + 6 * hash(k)); }
      words(pen, 'MIDNIGHT', c, c + 188, 82, { font: FACE, style: '900', color: '#F4EAD0', spread: 0.1, width: c * 1.0 });
      pen.fillStyle = 'rgba(150,154,162,0.95)';
      for (let k = 0; k < 90; k += 1) { const a = hash(k * 7) * TAU, r = c * (0.7 + 0.29 * hash(k * 9) ** 0.6); pen.beginPath(); pen.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, 2 + 9 * hash(k) ** 2, 1 + 3 * hash(k * 3), a + 1.5, 0, TAU); pen.fill(); }
    });
    f.put(turned([[0, 0.0003], [R * 0.93, 0.0003], [R * 0.96, 0], [R * 0.98, 0.0012], [R * 0.98, 0.0102], [R * 0.965, 0.0108], [R * 0.945, 0.0102], [R * 0.945, 0.0012], [0, 0.0012]], { sides: 88, flat: false }), tinned);
    const lid = group(f, [0, 0.0074, 0]);
    f.put(turned([[R * 0.985, 0], [R, 0.0003], [R, 0.0062], [R * 0.985, 0.0078], [R * 0.93, 0.0084], [R * 0.9, 0.0078], [0, 0.0078]], { sides: 88 }), f.finish({ map: face, rough: 0.26, coat: 0.85, worn: 0.4, dirt: '#4A4A52' }), [0, 0, 0], [0, 0, 0], lid);
    f.put(turned([[0, 0.0072], [R * 0.985, 0.0072], [R * 0.985, 0]], { sides: 72, flat: false }), tinned, [0, 0, 0], [0, 0, 0], lid);
    f.part('lid', lid);
    const key = group(f, [R * 0.985, 0.0082, 0]);
    const wing = group(f, [0, 0, 0], [0, 0, 0], key);
    f.put(join([[rope([[0, 0, 0], [0.0034, 0, 0]], 0.0011, { segs: 6, sides: 12 })], ...[-1, 1].map((s) => [new THREE.TorusGeometry(0.0026, 0.0007, 8, 22), [0.0048, 0, s * 0.0026], [Math.PI / 2, 0, 0], [0.9, 1.1, 1]])]), tinned, [0, 0, 0], [0, 0, 0], wing);
    f.part('key', key, 0.005);
    // The polish. It is black, and it is not flat: one looks down into it for some way.
    const u = { uOpen: { value: 0 }, uBuff: { value: 0 }, uSwipe: { value: -1 }, uWay: { value: new THREE.Vector2(1, 0.2) }, uKind: { value: 0 }, uGo: { value: -1 } };
    const sky = f.put(new THREE.CircleGeometry(R * 0.944, 72).rotateX(-Math.PI / 2), own(f, `
      vec3 way = normalize(vOwn - eyeOwn);
      vec2 p = (vUvs - 0.5) * 2.0;
      float r = length(p);
      vec3 c = vec3(0.004, 0.005, 0.014);
      // Three depths of stars, each further down than the last.
      for (int i = 0; i < 3; i++) {
        float d = 0.03 + 0.06 * float(i);
        vec2 at = (vOwn.xz + way.xz / max(0.15, -way.y) * d) * (300.0 - 60.0 * float(i));
        at += vec2(uTime * 0.05, uTime * 0.02) * float(3 - i);
        vec2 cell = floor(at), q = fract(at) - 0.5 - (vec2(h21(cell), h21(cell + 7.0)) - 0.5) * 0.7;
        float h = h21(cell + 3.0);
        float tw = 0.7 + 0.3 * sin(uTime * (1.0 + 3.0 * h) + h * 40.0);
        c += mix(vec3(0.7, 0.82, 1.0), vec3(1.0, 0.86, 0.62), step(0.7, h21(cell + 5.0))) * step(0.7 - 0.12 * uBuff, h) * smoothstep(0.17 * h, 0.0, length(q)) * tw * (0.5 + 0.8 * uBuff);
      }
      vec2 n = (vOwn.xz + way.xz / max(0.15, -way.y) * 0.14) * 24.0;
      float cloud = fbm(n + uTime * 0.02);
      c += (vec3(0.16, 0.08, 0.34) * smoothstep(0.42, 0.8, cloud) + vec3(0.02, 0.16, 0.24) * smoothstep(0.5, 0.85, fbm(n * 1.6 + 9.0))) * (0.45 + 1.1 * uBuff);
      // What goes by.
      vec2 dir = normalize(uWay), side = vec2(-dir.y, dir.x);
      float go = uGo;
      vec2 o = vec2(dot(p, dir) - (go * 2.8 - 1.4), dot(p, side) - 0.16 * sin(go * 5.0));
      float here = step(0.0, go) * step(go, 1.0);
      if (uKind < 0.5) { float tail = exp(o.x * 2.6) * step(o.x, 0.0) * smoothstep(0.16 * (0.2 - o.x), 0.0, abs(o.y)); c += here * (vec3(0.55, 0.8, 1.0) * tail * (0.7 + 0.5 * n21(vec2(o.x * 30.0, o.y * 60.0))) + vec3(1.0, 0.97, 0.9) * exp(-dot(o, o) * 420.0) * 1.6); }
      else if (uKind < 1.5) {
        // A whale: a long drop, a tail that beats.
        vec2 w = o * 3.6; w.y += 0.12 * sin(w.x * 2.4 + uTime * 2.6) * smoothstep(0.4, -1.4, w.x);
        float thick = 0.36 * sqrt(max(0.0, 1.0 - pow((w.x - 0.05) / 1.0, 2.0))) * smoothstep(-1.15, 0.5, w.x);
        float fl = smoothstep(0.06, 0.0, abs(abs(w.y) - (-0.95 - w.x) * 0.9) - 0.05) * step(w.x, -0.86) * step(-1.3, w.x);
        float in_ = max(smoothstep(0.03, -0.03, abs(w.y) - thick), fl);
        c = mix(c, vec3(0.05, 0.12, 0.3) + vec3(0.25, 0.4, 0.65) * smoothstep(0.0, 0.34, w.y) + 0.35 * step(0.86, h21(floor(w * 22.0))), in_ * here);
        c += here * vec3(1.0) * smoothstep(0.05, 0.02, length(w - vec2(0.62, 0.06)));
      } else if (uKind < 2.5) {
        vec2 w = o * 4.0; float ca = cos(0.5 + 0.2 * sin(uTime * 2.0)), sa = sin(0.5 + 0.2 * sin(uTime * 2.0)); w = mat2(ca, sa, -sa, ca) * w;
        float in_ = smoothstep(0.02, -0.02, abs(w.x) * 0.9 + abs(w.y) * 0.62 - 0.6);
        c = mix(c, (w.x * w.y > 0.0 ? vec3(0.9, 0.22, 0.14) : vec3(0.98, 0.78, 0.2)) * (0.75 + 0.25 * smoothstep(0.0, 0.03, min(abs(w.x), abs(w.y)))), in_ * here);
        float t = o.x * 4.0; c += here * vec3(0.95, 0.7, 0.3) * smoothstep(0.05, 0.0, abs(o.y * 4.0 + 0.25 * sin(t * 4.0 + uTime * 4.0) + 0.2)) * step(t, -0.6) * step(-3.0, t);
      } else {
        vec2 w = o * 2.4; float q = length(w); float in_ = smoothstep(0.62, 0.6, q);
        vec3 m = vec3(0.78, 0.76, 0.68) * (0.55 + 0.6 * fbm(w * 5.0 + 3.0)) * smoothstep(-0.55, 0.35, w.x * 0.7 + w.y * 0.5 + 0.2);
        c = mix(c, m, in_ * here); c += here * vec3(0.7, 0.72, 0.8) * exp(-max(0.0, q - 0.6) * 7.0) * 0.16 * (1.0 - in_);
      }
      // The surface: a dip in its middle from other fingers, a swirl of the brush, the lamp's own light on it.
      float a = atan(p.y, p.x);
      float brush = 0.5 + 0.5 * sin(r * 70.0 + a * 2.0 + 2.0 * fbm(p * 5.0));
      vec3 back = reflect(way, normalize(vec3(p.x * 0.12 + 0.02 * brush, 1.0, p.y * -0.12)));
      c += vec3(1.0, 0.88, 0.7) * smoothstep(0.93, 0.99, dot(back, normalize(vec3(-0.35, 0.8, 0.45)))) * mix(0.32, 0.8, uBuff) * mix(0.4 + 0.6 * brush, 1.0, uBuff);
      c += vec3(0.1, 0.09, 0.08) * brush * (1.0 - uBuff) * 0.35 * uOpen;
      float edge = smoothstep(1.0, 0.94, r);
      c *= uOpen * edge * 1.15;
      out_.rgb = c;`, { uniforms: u }), [0, 0.0088, 0]);
    f.part('polish', sky);
    const above = f.motes({ count: 40, color: '#A8C0FF', size: 0.0016, spread: 0.03 });
    above.position.y = 0.009;
    f.body.add(above);
    // The rag: a yellow duster with a red hem, thrown down.
    const N = 26;
    const dust = cloth(f, '#FFFFFF', { soft: 0.9, worn: 0.45, dirt: '#1A1420', map: canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#E8B83A'; pen.fillRect(0, 0, w, w); pen.strokeStyle = '#B8301E'; pen.lineWidth = 5; pen.setLineDash([11, 7]); pen.strokeRect(9, 9, w - 18, w - 18); pen.setLineDash([]); pen.fillStyle = 'rgba(16,14,26,0.6)'; for (let k = 0; k < 7; k += 1) { pen.beginPath(); pen.ellipse(w * (0.3 + 0.4 * hash(k)), w * (0.3 + 0.4 * hash(k * 3)), 8 + 20 * hash(k * 5), 6 + 10 * hash(k * 7), k, 0, TAU); pen.fill(); } }) });
    const lies = (press) => (a, b) => { const x = (a - 0.5) * 2, z = (b - 0.5) * 2; const h = 0.0014 + 0.0068 * Math.abs(Math.sin(x * 2.6 + z * 1.3 + 0.6)) * (1 - 0.4 * z * z) + 0.0032 * Math.abs(Math.sin(z * 4.1 - x * 1.7)); return [x * 0.024 * (1 - 0.24 * Math.sin(z * 2 + 0.6)), lerp(h, 0.002 + 0.006 * (x * x + z * z), press), z * 0.022 * (1 - 0.18 * Math.cos(x * 2.4))]; };
    const rag = group(f, [0.056, 0, 0.018], [0, 0.4, 0]);
    const ragged = f.put(sheet(lies(0), N, N), dust, [0, 0, 0], [0, 0, 0], rag);
    f.part('rag', rag, 0.002);
    f.own = { lid, wing, key, u, sky, above, rag, press: (v) => bend(ragged.geometry, lies(v), N, N) };
    Object.assign(f.state, { open: false, n: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    const flip = (v) => { o.lid.position.set(-0.058 * v, 0.0074 + 0.05 * v * (1 - v) * 2.4 - 0.0054 * v, -0.026 * v); o.lid.rotation.set(0.0, 0, 0.0 + 0.16 * v * Math.PI * (1 - v) * 4); };
    if (!state.open) {
      state.open = true;
      state.busy = true;
      f.say('key');
      f.run('key', 0.45, (p) => { o.wing.rotation.x = p * Math.PI; o.lid.position.y = 0.0074 + 0.002 * p; });
      f.after(0.4, () => { f.say('night'); f.run('lid', 0.8, (p) => flip(p)); f.run('night', 1.6, (p) => { o.u.uOpen.value = p; }, { then: () => { state.busy = false; } }); });
      state.says = 'Black. No, not black. Look into it';
      return;
    }
    if (part === 'lid' || part === 'key') {
      state.open = false;
      f.run('lid', 0.6, (p) => flip(1 - p), { then: () => { f.say('shut'); o.u.uOpen.value = 0; } });
      state.says = undefined;
      return;
    }
    if (part === 'rag') {
      state.busy = true;
      f.say('buff');
      const from = o.u.uBuff.value;
      f.run('buff', 1.15, (p) => { const k = smooth(clamp(p * 5)) * smooth(clamp((1 - p) * 5)); const a = p * TAU * 3; o.rag.position.set(lerp(0.056, Math.cos(a) * 0.013, k), 0.0125 * k + 0.01 * Math.sin(k * Math.PI), lerp(0.018, Math.sin(a) * 0.013, k)); o.press(k); o.u.uBuff.value = lerp(from, Math.min(1, from + 0.5), p); }, { then: () => { state.busy = false; } });
      state.says = o.u.uBuff.value >= 0.9 ? 'One could navigate by that' : 'Deeper. There are more of them now';
      return;
    }
    const kind = state.n % 4;
    state.n += 1;
    state.busy = true;
    o.u.uKind.value = kind;
    o.u.uWay.value.set(Math.cos(state.n * 2.1), Math.sin(state.n * 2.1));
    f.say(['comet', 'whale', 'kite', 'moon'][kind]);
    f.run('go', [1.5, 5.5, 4.5, 6.5][kind], (p) => { o.u.uGo.value = p; }, { ease: (p) => p, then: () => { o.u.uGo.value = -1; } });
    f.after(1.4, () => { state.busy = false; });
    state.says = GOES[kind];
  },
  every(f, dt) { const { own: o } = f; o.above.set({ bright: o.u.uOpen.value * (0.25 + 0.35 * o.u.uBuff.value), rise: 0.03, spread: 0.034 }); if (!f.held) o.u.uBuff.value = Math.max(0, o.u.uBuff.value - dt * 0.02); },
  left(f) { const { own: o, state } = f; f.stop('go'); f.stop('buff'); f.stop('key'); state.busy = false; state.says = undefined; if (state.open) { state.open = false; const at = o.lid.position.clone(), r = o.lid.rotation.z; f.run('lid', 0.45, (p) => { o.lid.position.lerpVectors(at, o.rest ??= new THREE.Vector3(0, 0.0074, 0), p); o.lid.rotation.z = r * (1 - p); o.u.uOpen.value = Math.min(o.u.uOpen.value, 1 - p); }); } },
  sketch(pen, x, y, s, h) {
    h.loop(x - s * 0.04, y + s * 0.08, s * 0.28, s * 0.12);
    h.curve([[x - s * 0.32, y + s * 0.08], [x - s * 0.32, y + s * 0.18], [x - s * 0.04, y + s * 0.31], [x + s * 0.24, y + s * 0.18], [x + s * 0.24, y + s * 0.08]]);
    h.loop(x + s * 0.3, y + s * 0.14, s * 0.035);
    h.loop(x - s * 0.12, y - s * 0.2, s * 0.26, s * 0.11, -0.12);
    for (let k = 0; k < 14; k += 1) { const a = hash(k * 3) * TAU, r = Math.sqrt(hash(k * 5)); h.dot(x - s * 0.04 + Math.cos(a) * r * s * 0.24, y + s * 0.08 + Math.sin(a) * r * s * 0.1, s * (0.004 + 0.007 * hash(k))); }
  },
};
