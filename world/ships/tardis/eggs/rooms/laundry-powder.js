// A packet of washing powder on the board over the machines: VORTEX, washes bluer than blue. Tapped, a little comes out and
// hangs in the air going round. Poured, it goes round faster, and there is a hole in the middle of it with
// stars at the far end, and something comes through: a sock, a spoon, a very small and very clean whale. Turned
// to its back, the packet has a coupon.
import { THREE, TAU, hash, clamp, lerp, smooth, own, group, words, round, rope, turned, slab, weld, canvasTex, steel, enamel, cloth, FACE, SERIF } from './bits.js';
import { sheet, tint } from '../kit.js';

const GIFTS = ['A sock. It is not yours', 'A teaspoon. From the Festival of Britain', 'A whale. Very small, and very clean', 'Nothing. But it said thank you'];

export default {
  id: 'laundry-powder',
  name: 'Vortex, washes bluer than blue',
  room: 'laundry',
  place: { at: [5.56, -3.75, 7.95], turn: -1.75, upright: true },
  line: (f) => f.state.says ?? 'Washing powder. VORTEX, washes bluer than blue',
  hold: { face: [0.08, 0, 0], size: 0.225, at: [0.028, 0.082, 0] },
  parts: { packet: (f) => (f.state.pour ? 'Set it down' : 'Give it a tap'), vortex: 'Put your hand in, then' },
  sound: {
    tap: (s) => { s.thud({ loud: 0.4, pitch: 230 }); s.noise({ band: 4600, q: 1, for: 0.5, loud: 0.14, at: 0.05 }); },
    pour: (s) => { s.noise({ band: 5200, to: 3600, q: 0.8, for: 1.5, loud: 0.26, rise: 0.2 }); s.noise({ band: 260, to: 520, q: 2.4, for: 3.4, loud: 0.38, rise: 1.4 }); s.tone({ pitch: 87, to: 131, for: 3.4, loud: 0.34, rise: 1.4, warble: [2.2, 9] }); },
    gift: (s, n) => { s.tone({ pitch: 180, to: 1500, for: 0.32, loud: 0.28, rise: 0.26 }); s.tone({ pitch: 700, to: 1300, at: 0.34, for: 0.07, loud: 0.5 }); if (n === 1) s.ring(3136, { at: 0.4, for: 0.9, loud: 0.24 }); if (n === 2) { s.tone({ pitch: 196, to: 392, at: 0.5, for: 1, loud: 0.3, rise: 0.3, warble: [4, 12] }); s.tone({ pitch: 392, to: 262, at: 1.4, for: 0.9, loud: 0.26, rise: 0.2 }); } if (n === 3) { s.tone({ pitch: 523, at: 0.5, for: 0.2, loud: 0.18 }); s.tone({ pitch: 440, at: 0.72, for: 0.3, loud: 0.18 }); } },
    shut: (s) => { s.noise({ band: 900, to: 200, q: 1.6, for: 0.6, loud: 0.3, rise: 0.05 }); s.tone({ pitch: 262, to: 523, at: 0.55, for: 0.08, loud: 0.34 }); },
  },
  make(f) {
    const W = 0.092, H = 0.148, D = 0.041;
    const art = (back) => canvasTex(640, 1024, (pen, w, h) => {
      const c = [w / 2, h * 0.43];
      pen.fillStyle = '#1436A0';
      pen.fillRect(0, 0, w, h);
      if (!back) {
        // A whirl that goes in for ever, and the word flung round it.
        for (let k = 0; k < 40; k += 1) { const a0 = (k / 40) * TAU; pen.beginPath(); for (let i = 0; i <= 46; i += 1) { const u = i / 46, r = 24 + 700 * u ** 1.7, a = a0 + 2.9 * (1 - u) ** 1.5; pen.lineTo(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.94); } for (let i = 46; i >= 0; i -= 1) { const u = i / 46, r = 24 + 700 * u ** 1.7, a = a0 + TAU / 80 + 2.9 * (1 - u) ** 1.5; pen.lineTo(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.94); } pen.fillStyle = k % 4 === 0 ? '#F0502A' : k % 4 === 2 ? '#F6C22E' : k % 2 ? '#2E66D8' : '#1436A0'; pen.fill(); }
        const g = pen.createRadialGradient(c[0], c[1], 0, c[0], c[1], 130);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.5, 'rgba(230,244,255,0.85)');
        g.addColorStop(1, 'rgba(160,210,255,0)');
        pen.fillStyle = g;
        pen.fillRect(0, 0, w, h);
        pen.save();
        pen.translate(w / 2, h * 0.43);
        pen.rotate(-0.13);
        for (const [dx, dy, color, l] of [[7, 9, '#0A1A50', 26], [0, 0, '#0A1A50', 20], [0, 0, '#FFFFFF', 0]]) { pen.font = '900 150px ' + FACE; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'; if (l) { pen.strokeStyle = color; pen.lineWidth = l; pen.strokeText('VORTEX', dx, dy, w * 0.9); } else { pen.fillStyle = color; pen.fillText('VORTEX', dx, dy, w * 0.9); } }
        pen.restore();
        words(pen, 'WASHES BLUER THAN BLUE', w / 2, h * 0.115, 46, { font: FACE, style: '800', color: '#FFFFFF', width: w * 0.88 });
        pen.fillStyle = '#F6C22E';
        pen.beginPath();
        for (let k = 0; k < 28; k += 1) { const a = (k / 28) * TAU, r = k % 2 ? 78 : 98; pen.lineTo(w * 0.78 + Math.cos(a) * r, h * 0.71 + Math.sin(a) * r); }
        pen.fill();
        words(pen, 'NEW', w * 0.78, h * 0.685, 44, { font: FACE, style: '900', color: '#B8241C' });
        words(pen, 'AND OLD', w * 0.78, h * 0.727, 30, { font: FACE, style: '900', color: '#B8241C' });
        words(pen, 'with added', w * 0.3, h * 0.82, 38, { font: FACE, style: 'italic 700', color: '#FFFFFF' });
        words(pen, 'ARTRON', w * 0.32, h * 0.875, 72, { font: FACE, style: '900', color: '#F6C22E' });
        words(pen, 'gets out egg, ink and most paradoxes', w / 2, h * 0.95, 28, { font: FACE, style: '600', color: '#FFFFFF', width: w * 0.9 });
      } else {
        pen.fillStyle = '#F4F0E2';
        pen.fillRect(26, 26, w - 52, h - 52);
        words(pen, 'DIRECTIONS', w / 2, 92, 46, { font: FACE, style: '800', color: '#1436A0', spread: 0.1 });
        ['One scoop. Not two.', 'Stand well back.', 'Whites at 60, or 1560.', 'Rinse before you started.', 'If scarf is drawn in, let go of scarf.', 'Do not reverse the polarity.', 'Keep away from children,', 'and from who they will be.'].forEach((t, k) => words(pen, t, 66, 170 + k * 54, 32, { font: FACE, style: '500', color: '#24242E', align: 'left', width: w - 130 }));
        pen.setLineDash([16, 11]);
        pen.strokeStyle = '#B8241C';
        pen.lineWidth = 5;
        pen.strokeRect(60, h * 0.63, w - 120, h * 0.27);
        pen.setLineDash([]);
        words(pen, 'THIS COUPON', w / 2, h * 0.69, 40, { font: FACE, style: '800', color: '#B8241C' });
        words(pen, 'is worth 3d off your next packet', w / 2, h * 0.745, 28, { font: FACE, style: '600', color: '#24242E', width: w - 160 });
        words(pen, 'or 3d off your last one', w / 2, h * 0.785, 28, { font: FACE, style: 'italic 600', color: '#24242E' });
        words(pen, 'void where void', w / 2, h * 0.855, 26, { font: FACE, style: 'italic 500', color: '#6A6A74' });
      }
      pen.fillStyle = 'rgba(255,255,255,0.35)';
      for (let k = 0; k < 40; k += 1) pen.fillRect(hash(k * 3) > 0.5 ? hash(k) * w : (hash(k) > 0.5 ? 0 : w - 7), hash(k * 7) * h, 7, 3 + 9 * hash(k * 9));
    });
    const card = f.finish({ ink: '#1E46B8', rough: 0.55, coat: 0.35, worn: 0.35, dirt: '#8A8A90' });
    const packet = group(f);
    const turn = group(f, [0, H / 2, 0], [0, 0, 0], packet);
    f.put(slab(W, H, D, { round: 0.002, edge: 0.001 }), card, [0, 0, 0], [0, 0, 0], turn);
    f.put(new THREE.PlaneGeometry(W - 0.0016, H - 0.0016), f.finish({ map: art(false), rough: 0.5, coat: 0.45, worn: 0.25 }), [0, 0, D / 2 + 0.0001], [0, 0, 0], turn);
    f.put(new THREE.PlaneGeometry(W - 0.0016, H - 0.0016), f.finish({ map: art(true), rough: 0.6, coat: 0.2, worn: 0.25 }), [0, 0, -D / 2 - 0.0001], [0, Math.PI, 0], turn);
    f.put(weld([-1, 1].map((s) => [new THREE.PlaneGeometry(D - 0.002, H - 0.002), [s * (W / 2 + 0.0001), 0, 0], [0, s * Math.PI / 2, 0]])), f.finish({ rough: 0.55, coat: 0.35, worn: 0.3, map: canvasTex(256, 880, (pen, w, h) => { pen.fillStyle = '#F0502A'; pen.fillRect(0, 0, w, h); pen.save(); pen.translate(w / 2, h / 2); pen.rotate(-Math.PI / 2); words(pen, 'VORTEX', 0, 0, 170, { font: FACE, style: '900', color: '#FFFFFF' }); pen.restore(); }) }), [0, 0, 0], [0, 0, 0], turn);
    // Its spout: a corner pressed in and torn up, tin-lipped.
    f.put(weld([[slab(0.021, 0.0012, 0.019, { round: 0.0004 }), [W / 2 - 0.0118, H / 2 + 0.0068, 0.0], [0, 0, 0.62]], [new THREE.BoxGeometry(0.0195, 0.0022, 0.0165), [W / 2 - 0.0112, H / 2 - 0.0002, 0]]]), f.finish({ ink: '#D8D2C2', rough: 0.8, worn: 0.4 }), [0, 0, 0], [0, 0, 0], turn);
    f.part('packet', packet);
    // What it makes in the air: a dish of blue that winds down to a point, with somewhere at the bottom of it.
    const u = { uOpen: { value: 0 } };
    const vortex = group(f, [0.0945, 0.082, 0.012]);
    const swirl = f.put(new THREE.PlaneGeometry(0.118, 0.118), own(f, `
      vec2 p = (vUvs - 0.5) * 2.0;
      float r = length(p), a = atan(p.y, p.x);
      float open = clamp(uOpen, 0.0, 1.0);
      float arm = a * 3.0 + 6.5 * log(max(r, 0.02)) + uTime * 3.4;
      float g = fbm(vec2(arm * 0.55, r * 7.0 - uTime * 1.2)) * 0.75 + 0.35 * (0.5 + 0.5 * sin(arm));
      float body = smoothstep(open, open * 0.72, r + (g - 0.5) * 0.18);
      vec3 c = mix(vec3(0.05, 0.16, 0.72), vec3(0.35, 0.72, 1.0), smoothstep(0.35, 0.8, g));
      c = mix(c, vec3(0.96, 0.98, 1.0), smoothstep(0.68, 0.95, g));
      c += vec3(1.0, 0.42, 0.12) * smoothstep(0.8, 1.0, sin(arm * 1.0 + 2.2)) * 0.55 * smoothstep(0.2, 0.6, r);
      // The way through, once it is wide enough: dark, with a sky in it that is not this one.
      float hole = smoothstep(0.34, 0.24, r / max(open, 0.01)) * smoothstep(0.55, 0.95, open);
      vec3 way = normalize(vOwn - eyeOwn);
      vec2 s = (vOwn.xy + way.xy / max(0.2, -way.z) * 0.4) * 60.0;
      vec2 cell = floor(s), q = fract(s) - 0.5;
      vec3 deep = vec3(0.01, 0.015, 0.05) + vec3(0.3, 0.1, 0.4) * pow(fbm(s * 0.12), 3.0) * 2.0;
      deep += vec3(0.9, 0.95, 1.0) * step(0.72, h21(cell)) * smoothstep(0.2, 0.02, length(q));
      c = mix(c * (0.4 + 0.8 * r / max(open, 0.05)), deep, hole);
      out_ = vec4(c, body * smoothstep(0.02, 0.15, open));`, { uniforms: u, clear: true, side: THREE.DoubleSide }), [0, 0, 0], [0, 0, 0], vortex);
    f.part('vortex', vortex);
    vortex.visible = false;
    const grains = f.motes({ count: 220, color: '#9AC8FF', size: 0.0026, spread: 0.045 });
    grains.position.set(0.0945, 0.055, 0.016);
    f.body.add(grains);
    const falls = f.motes({ count: 90, color: '#DCEEFF', size: 0.0019, spread: 0.0045 });
    f.body.add(falls);
    // What comes through.
    const gifts = [0, 1, 2].map(() => { const g = group(f, [0, 0, 0], [0, 0, 0], vortex); g.visible = false; return g; });
    const foot_ = new THREE.CatmullRomCurve3([[0, 0.019], [0, 0.008], [-0.0004, -0.003], [0.0016, -0.0098], [0.0075, -0.0122], [0.0168, -0.0122]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    f.put(weld([1, -1].map((s) => [sheet((a, b) => { const p = foot_.getPointAt(b), t = foot_.getTangentAt(b), x = (s > 0 ? a : 1 - a) * 2 - 1; const wide = (0.0053 + 0.0014 * Math.exp(-(((b - 0.62) / 0.1) ** 2)) + (b < 0.09 ? 0.0006 : 0)) * (b > 0.88 ? Math.sqrt(Math.max(0, 1 - ((b - 0.88) / 0.121) ** 2)) : 1); return [p.x - t.y * x * wide, p.y + t.x * x * wide, s * 0.0024 * Math.sqrt(Math.max(0, 1 - x * x))]; }, 10, 34)])), cloth(f, '#FFFFFF', { soft: 0.8, map: canvasTex(64, 256, (pen, w, h) => { for (let k = 0; k < 16; k += 1) { pen.fillStyle = k % 2 ? '#F4EEDC' : '#C8322A'; pen.fillRect(0, (k * h) / 16, w, h / 16 + 1); } }) }), [0, 0, 0], [0, 0, 0], gifts[0]);
    f.put(weld([[new THREE.SphereGeometry(1, 28, 18), [0, 0.0145, 0], [0, 0, 0], [0.0052, 0.0082, 0.0016]], [rope([[0, 0.0075, 0], [0, -0.004, 0.0012], [0, -0.0165, 0]], (q) => 0.0011 + 0.0011 * q * q, { segs: 20, sides: 10, flat: 0.6 })]]), steel(f, { ink: '#D8D8DC', rough: 0.12, worn: 0.2 }), [0, 0, 0], [0, 0, 0], gifts[1]);
    const whale = enamel(f, '#FFFFFF', { tinted: true, rough: 0.12, coat: 1, worn: 0, soft: 0.4 });
    f.put(weld([[tint(rope([[0.0155, 0.0012, 0], [0.008, 0.0016, 0], [0, 0.0006, 0], [-0.008, -0.0002, 0], [-0.0145, 0.0026, 0], [-0.018, 0.0062, 0]], (q) => 0.0076 * Math.sin(Math.PI * clamp(q * 0.93 + 0.055)) ** 0.62 * (1 - 0.55 * q * q), { segs: 34, sides: 22 }), '#3A6AA8')], [tint(new THREE.SphereGeometry(1, 22, 14), '#EAF2F6'), [0.0048, -0.0022, 0], [0, 0, 0.05], [0.0102, 0.0049, 0.0062]], ...[-1, 1].flatMap((s) => [[tint(new THREE.SphereGeometry(1, 14, 10), '#3A6AA8'), [0.0032, -0.0042, s * 0.0072], [s * 0.7, 0, -0.5], [0.0021, 0.0006, 0.0048]], [tint(new THREE.SphereGeometry(1, 14, 10), '#3A6AA8'), [-0.0196, 0.0074, s * 0.0036], [0, -s * 0.5, 0.4], [0.0026, 0.0006, 0.0046]], [tint(new THREE.SphereGeometry(0.0007, 10, 8), '#0A0A10'), [0.0108, 0.0016, s * 0.0062]]])]), whale, [0, 0, 0], [0, 0, 0], gifts[2]);
    f.own = { packet, turn, vortex, swirl, u, grains, falls, gifts };
    Object.assign(f.state, { n: 0, open: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (part === 'vortex' && state.open > 1) {
      state.busy = true;
      const n = state.n % 4;
      state.n += 1;
      f.say('gift', n);
      o.gifts.forEach((g, k) => { g.visible = k === n; });
      const gift = o.gifts[n];
      f.run('gift', 1.5, (p) => { o.u.uOpen.value = 1 + 0.12 * Math.sin(p * Math.PI * 2) * (1 - p); if (!gift) return; const q = smooth(clamp(p * 1.5)); gift.scale.setScalar(0.05 + 1.35 * q); gift.position.set(0.012 * Math.sin(q * 5) * (1 - q), 0.004 * Math.sin(q * 7) * (1 - q), -0.02 + 0.055 * q); gift.rotation.set((1 - q) * 6, (1 - q) * 9, 0); }, { then: () => { state.busy = false; } });
      f.after(6, () => { if (!gift || state.busy) return; f.run('gone', 0.8, (p) => { gift.scale.setScalar(Math.max(0.001, 1.4 * (1 - p))); gift.position.z = 0.035 - 0.055 * p; }, { then: () => { gift.visible = false; } }); });
      state.says = GIFTS[n];
      return;
    }
    if (state.open > 1) {
      // Enough.
      state.busy = true;
      f.say('shut');
      o.gifts.forEach((g) => { g.visible = false; });
      f.run('shut', 0.65, (p) => { o.u.uOpen.value = 1 - p; }, { then: () => { o.vortex.visible = false; state.open = 0; state.busy = false; state.pour = false; } });
      f.run('stand', 0.6, (p) => { o.turn.rotation.z = -1.12 * (1 - p); o.turn.position.set(-0.014 * (1 - p), 0.074 + 0.032 * (1 - p), 0); });
      state.says = 'All gone. The table is cleaner than it has ever been';
      return;
    }
    if (!state.open) {
      state.open = 1;
      f.say('tap');
      f.run('tap', 0.35, (p) => { o.packet.rotation.z = -0.07 * Math.sin(p * Math.PI); });
      state.says = 'It does not settle. It goes round. Try a little more';
      return;
    }
    state.busy = true;
    state.pour = true;
    state.open = 2;
    f.say('pour');
    f.run('tip', 0.7, (p) => { o.turn.rotation.z = -1.12 * p; o.turn.position.set(-0.014 * p, 0.074 + 0.032 * p, 0); });
    o.vortex.visible = true;
    f.after(0.4, () => f.run('open', 2.4, (p) => { o.u.uOpen.value = p; }, { then: () => { state.busy = false; state.says = 'There is a way through. Put your hand in, then'; } }));
    state.says = 'Rather more than a scoop';
  },
  every(f, dt) {
    const { own: o, state } = f;
    const u = o.u.uOpen.value;
    const some = state.open ? 1 : 0;
    o.dust = (o.dust ?? 0) + (some * (state.open > 1 ? 1.2 : 0.8) - (o.dust ?? 0)) * Math.min(1, dt * 2);
    o.grains.set({ bright: o.dust, rise: 0.055, spread: 0.026 + 0.028 * u });
    o.grains.rotation.y += dt * (0.8 + 3 * u);
    const pouring = state.pour && f.tracks.has('open') ? 1 : 0;
    o.stream = (o.stream ?? 0) + (pouring - (o.stream ?? 0)) * Math.min(1, dt * 6);
    o.falls.position.set(0.078, 0.082, 0.012);
    o.falls.set({ bright: o.stream, rise: 0.03, spread: 0.006 });
    o.vortex.rotation.y = 0.12 * Math.sin(f.t * 0.7);
    o.swirl.rotation.z -= dt * 0.35;
    o.gifts.forEach((g) => { if (g.visible && !f.tracks.has('gift')) { g.rotation.y = 0.5 * Math.sin(f.t * 1.1); g.rotation.z = 0.12 * Math.sin(f.t * 1.7); g.position.y = 0.003 * Math.sin(f.t * 1.4); } });
  },
  left(f) { const { own: o, state } = f; for (const n of ['open', 'gift', 'tip', 'shut']) f.stop(n); o.gifts.forEach((g) => { g.visible = false; }); o.u.uOpen.value = 0; o.vortex.visible = false; const at = o.turn.rotation.z; if (at) f.run('stand', 0.4, (p) => { o.turn.rotation.z = at * (1 - p); o.turn.position.set(-0.014 * (1 - p), 0.074 + 0.032 * (1 - p) * Math.abs(at / 1.12), 0); }); Object.assign(state, { open: 0, pour: false, busy: false, says: undefined }); },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.3, y - s * 0.34, s * 0.36, s * 0.66);
    h.curve([[x + s * 0.06, y - s * 0.34], [x + s * 0.14, y - s * 0.38], [x + s * 0.14, y + s * 0.26], [x + s * 0.06, y + s * 0.32]]);
    for (const r of [0.04, 0.08, 0.12]) h.loop(x - s * 0.12, y - s * 0.05, s * r, s * r, 0, 1.4, r * 20, r * 20 + 5);
    h.line([x - s * 0.25, y + s * 0.2], [x + s * 0.01, y + s * 0.2]);
    for (let k = 0; k < 16; k += 1) { const a = k * 0.6; h.dot(x + s * 0.3 + Math.cos(a) * s * 0.008 * k, y + Math.sin(a) * s * 0.008 * k, s * 0.008); }
  },
};
