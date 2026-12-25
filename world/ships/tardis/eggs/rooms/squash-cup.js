// The club's cup, silver, two-handled, a hand high, on the corner of the stringer's desk. Rubbed with a sleeve it comes up bright and the
// winner's name with it. It is always the same winner; the runners-up are the interesting part. The lid lifts:
// somebody has been keeping tea in it, and it is still hot. A third rub and it remembers the applause.
import { THREE, TAU, hash, clamp, lerp, silver, wood, group, words, round, rope, turned, folded, slab, join, heightTex, canvasTex, own, SERIF } from './bits.js';

const LOSERS = ['the wall', 'the ball', 'gravity', 'a Draconian, on points', 'himself, by one', 'nobody would play him'];

export default {
  id: 'squash-cup',
  name: 'A cup with one name on it',
  room: 'squash',
  place: { at: [3.2, -3.85, 9.44], turn: -0.25, upright: true },
  line: (f) => f.state.says ?? 'The club cup. It wants a rub',
  hold: { face: [0.16, 0, 0], size: 0.165 },
  parts: { cup: (f) => (f.state.rub ? 'Rub it again' : 'Tarnished. Use your sleeve'), lid: (f) => (f.state.off ? 'The lid' : 'The lid. It is warm') },
  sound: {
    rub: (s) => { for (let k = 0; k < 6; k += 1) s.noise({ band: 1500 + (k % 2) * 700, q: 2, for: 0.13, at: k * 0.12, loud: 0.26, rise: 0.05 }); s.tone({ pitch: 1450, to: 1700, for: 0.14, at: 0.62, loud: 0.1 }); s.ring(1319, { at: 0.75, for: 1.8, loud: 0.17 }); },
    lid: (s, off) => { s.ring(off ? 1568 : 1175, { for: 1.5, loud: 0.26 }); s.tick({ loud: 0.3, pitch: 2400 }); if (off) s.noise({ band: 900, to: 1700, q: 1, for: 0.8, loud: 0.13, rise: 0.3, at: 0.1 }); },
    crowd: (s) => { for (let k = 0; k < 90; k += 1) s.noise({ band: 1500 + 1300 * hash(k), q: 1.2, at: 0.1 + 3 * hash(k * 3.1), for: 0.035, loud: 0.1 + 0.1 * hash(k * 5), pan: hash(k * 7) * 2 - 1 }); s.noise({ band: 620, q: 0.7, for: 3.2, loud: 0.16, rise: 0.7 }); s.tone({ pitch: 392, for: 0.24, at: 0.05, wave: 'sawtooth', band: 900, loud: 0.24, rise: 0.02 }); s.tone({ pitch: 523, for: 0.24, at: 0.3, wave: 'sawtooth', band: 1100, loud: 0.24, rise: 0.02 }); s.tone({ pitch: 659, for: 0.7, at: 0.55, wave: 'sawtooth', band: 1300, loud: 0.26, rise: 0.02 }); },
  },
  make(f) {
    f.put(join([[turned([[0, 0], [0.0365, 0], [0.0378, 0.0014], [0.0378, 0.0125], [0.0366, 0.0142], [0.0322, 0.0148], [0.0312, 0.0165], [0.0312, 0.0225], [0.0302, 0.024], [0, 0.024]], { sides: 72 })]]), wood(f, 'ebony', { coat: 0.9 }));
    // Its face: the engraving, redrawn at every rub, and the tarnish that lies over it, which the sleeve takes off.
    const card = document.createElement('canvas');
    card.width = 1536;
    card.height = 1120;
    const pen = card.getContext('2d');
    const relief = new THREE.CanvasTexture(card);
    relief.wrapS = THREE.RepeatWrapping;
    relief.anisotropy = 8;
    const engrave = (loser) => {
      pen.fillStyle = '#808080';
      pen.fillRect(0, 0, 1536, 1120);
      pen.save();
      pen.translate(0, 520);
      const c = '#0A0A0A';
      for (const x of [0, 768, 1536]) {
        if (x === 768) { pen.strokeStyle = c; pen.lineWidth = 7; for (const s of [-1, 1]) { pen.save(); pen.translate(x, 236); pen.rotate(s * 0.6); pen.beginPath(); pen.ellipse(0, -62, 34, 46, 0, 0, TAU); pen.moveTo(0, -16); pen.lineTo(0, 106); pen.stroke(); pen.lineWidth = 2; for (let k = -2; k <= 2; k += 1) { pen.beginPath(); pen.moveTo(k * 12, -100); pen.lineTo(k * 12, -24); pen.moveTo(-30, -62 + k * 15); pen.lineTo(30, -62 + k * 15); pen.stroke(); } pen.lineWidth = 7; pen.restore(); } continue; }
        words(pen, 'CLUB CHAMPION', x, 116, 40, { color: c, spread: 0.12, width: 480 });
        words(pen, 'The Doctor', x, 188, 76, { color: c, style: 'italic 600', width: 460 });
        words(pen, 'runner-up', x, 262, 34, { color: c, style: 'italic 500' });
        words(pen, loser, x, 316, 48, { color: c, style: 'italic 600', width: 450 });
        pen.strokeStyle = c;
        pen.lineWidth = 3;
        for (const s of [-1, 1]) { pen.beginPath(); for (let k = 0; k < 30; k += 1) { const a = k * 0.32, r = 26 * (1 - k / 32); pen.lineTo(x + s * (190 + Math.cos(a) * r), 366 + Math.sin(a) * r); } pen.stroke(); }
      }
      pen.fillStyle = '#EDEDED';
      for (let k = 0; k < 64; k += 1) { pen.beginPath(); pen.arc((k + 0.5) * 24, 62, 8, 0, TAU); pen.fill(); }
      pen.restore();
      relief.needsUpdate = true;
    };
    engrave(LOSERS[0]);
    const body = silver(f, { ink: '#8A7E70', map: relief, height: relief, deep: 0.0011, rough: 0.42, worn: 0.9, dirt: '#1E1812', side: THREE.DoubleSide });
    const bright = silver(f, { ink: '#A89C8C', rough: 0.36, worn: 0.85, dirt: '#1E1812' });
    const cup = group(f, [0, 0.024, 0]);
    f.put(turned([[0.0036, 0.0302], [0.0102, 0.0336], [0.0192, 0.0408], [0.0252, 0.052], [0.0272, 0.0655], [0.0278, 0.0815], [0.0296, 0.0852], [0.0288, 0.0862], [0.0266, 0.0815], [0.0258, 0.0655], [0.0236, 0.0525], [0.018, 0.0425], [0, 0.0365]], { sides: 88, flat: false }), body, [0, 0, 0], [0, 0, 0], cup);
    f.put(join([
      [turned([[0, 0], [0.0252, 0], [0.026, 0.0012], [0.0246, 0.0032], [0.0202, 0.0048], [0.0122, 0.0078], [0.0062, 0.0122], [0.0046, 0.0165], [0.0078, 0.0186], [0.0082, 0.0206], [0.0048, 0.0228], [0.0038, 0.0266], [0.0062, 0.0302], [0.0036, 0.0318]], { sides: 64 })],
      ...[-1, 1].flatMap((s) => [
        [rope([[s * 0.0262, 0.0552, 0], [s * 0.0372, 0.0512, 0], [s * 0.0436, 0.0602, 0], [s * 0.0432, 0.0752, 0], [s * 0.0372, 0.0848, 0], [s * 0.0298, 0.0838, 0]], (u) => 0.0022 + 0.0009 * Math.sin(u * Math.PI), { segs: 44, sides: 14, flat: 1.25 })],
        [rope([[s * 0.0372, 0.0848, 0], [s * 0.0398, 0.0902, 0], [s * 0.0442, 0.0888, 0], [s * 0.0432, 0.0852, 0]], (u) => 0.0018 * (1 - 0.6 * u), { segs: 18, sides: 10 })],
      ]),
      ...Array.from({ length: 24 }, (_, k) => { const a = (k / 24) * TAU; return [new THREE.SphereGeometry(1, 12, 8), [Math.sin(a) * 0.0146, 0.0378, Math.cos(a) * 0.0146], [0, a, 0], [0.0019, 0.0062, 0.0012]]; }),
    ]), bright, [0, 0, 0], [0, 0, 0], cup);
    f.part('cup', cup);
    const lid = group(f, [0, 0.0852, 0], [0, 0, 0], cup);
    f.put(join([[turned([[0.0252, -0.0014], [0.0296, 0], [0.0302, 0.0012], [0.0288, 0.0024], [0.0242, 0.0044], [0.0168, 0.0098], [0.0082, 0.0132], [0.0042, 0.0148], [0.0036, 0.0172], [0.0062, 0.0188], [0.0036, 0.0204], [0.0028, 0.0218]], { sides: 80 })],
      // The finial: a man in tin silver, mid-stroke.
      [new THREE.SphereGeometry(0.0022, 16, 12), [0, 0.0398, 0]], [new THREE.CapsuleGeometry(0.0026, 0.0058, 6, 14), [0, 0.0332, 0], [0, 0, 0.1]], [rope([[0.0008, 0.0302, 0], [0.0032, 0.0262, 0], [0.0036, 0.0216, 0]], 0.0013, { segs: 10, sides: 8 })], [rope([[-0.0008, 0.0302, 0], [-0.0036, 0.027, -0.0008], [-0.0032, 0.0216, -0.001]], 0.0013, { segs: 10, sides: 8 })], [rope([[0.002, 0.0358, 0], [0.0052, 0.0382, 0.0014], [0.0088, 0.0414, 0.001]], 0.001, { segs: 10, sides: 8 })], [rope([[0.0088, 0.0414, 0.001], [0.0128, 0.0456, 0.0006]], 0.0005, { segs: 6, sides: 7 })], [new THREE.TorusGeometry(0.0027, 0.00045, 7, 24), [0.0148, 0.0478, 0.0004], [0, 0, 0.8], [1.25, 1, 1]], [rope([[-0.002, 0.0358, 0], [-0.0056, 0.0344, 0.002], [-0.0076, 0.0372, 0.0034]], 0.0009, { segs: 10, sides: 8 })]]), bright, [0, 0, 0], [0, 0, 0], lid);
    f.part('lid', lid);
    // Tea.
    f.put(turned([[0, 0], [0.0262, 0], [0.0268, 0.0005]], { sides: 48 }), f.finish({ ink: '#8E4818', rough: 0.05, coat: 1, worn: 0, soft: 0.5 }), [0, 0.0742, 0], [0, 0, 0], cup);
    const steam = [0, 1, 2, 3].map(() => { const h = f.halo('#FFEBD2', 0.03); f.body.add(h); return h; });
    f.own = { body, bright, engrave, lid, steam, cup, clean: 0 };
    f.own.shine = (v) => { f.own.clean = v; for (const m of [body, bright]) { m.uniforms.uInk.value.set(m === body ? '#8A7E70' : '#A89C8C').lerp(f.own.pale ??= new THREE.Color('#ECEDF0'), v).multiplyScalar(m === body ? 2 : 1); m.uniforms.uRough.value = lerp(m === body ? 0.42 : 0.36, 0.13, v); m.uniforms.uWorn.value = lerp(0.9, 0.28, v); } };
    f.own.shine(0);
    Object.assign(f.state, { rub: 0, off: false });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'lid') {
      state.off = !state.off;
      f.say('lid', state.off);
      f.spring('lid', state.off ? 1 : 0, (v) => { o.lid.position.set(0.052 * v, 0.0852 + 0.03 * v - 0.118 * v * v * 0.62, 0.014 * v); o.lid.rotation.set(0, 0, -0.5 * v); }, { from: state.off ? 0 : 1, stiff: 70, damp: 14 });
      state.says = state.off ? 'Tea. Still hot, and nobody has been in since 1978' : 'Lid on. Keeps it warm';
      return;
    }
    if (state.busy) return;
    state.busy = true;
    const n = state.rub;
    state.rub += 1;
    f.say('rub');
    const from = o.clean;
    const loser = LOSERS[n % LOSERS.length];
    f.run('rub', 0.95, (p) => { const k = Math.sin(p * Math.PI); o.cup.rotation.y = Math.sin(p * TAU * 3) * 0.16 * k; o.shine(lerp(from, 1, p)); }, { then: () => { state.busy = false; } });
    if (n) f.after(0.45, () => o.engrave(loser));
    state.says = `Champion, the Doctor. Runner-up, ${loser}`;
    if (n % 3 === 2) f.after(1.1, () => { f.say('crowd'); state.says = 'You can still hear them'; });
  },
  every(f) {
    const { own: o, state } = f;
    o.steam.forEach((h, k) => { const u = (f.t * 0.22 + k / 4) % 1; h.position.set(Math.sin(f.t * 0.7 + k * 2 + u * 3) * 0.009, 0.106 + u * 0.055, Math.cos(f.t * 0.6 + k) * 0.006); h.set(state.off ? 0.11 * Math.sin(u * Math.PI) : 0, 0.018 + 0.04 * u); });
  },
  left(f) { const { own: o, state } = f; if (state.off) { state.off = false; f.spring('lid', 0, (v) => { o.lid.position.set(0.052 * v, 0.0852 + 0.03 * v - 0.118 * v * v * 0.62, 0.014 * v); o.lid.rotation.set(0, 0, -0.5 * v); }, { stiff: 90, damp: 18 }); } state.busy = false; state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.17, y - s * 0.14], [x - s * 0.15, y + s * 0.05], [x - s * 0.03, y + s * 0.13], [x - s * 0.03, y + s * 0.2], [x - s * 0.13, y + s * 0.24], [x + s * 0.13, y + s * 0.24], [x + s * 0.03, y + s * 0.2], [x + s * 0.03, y + s * 0.13], [x + s * 0.15, y + s * 0.05], [x + s * 0.17, y - s * 0.14]]);
    h.box(x - s * 0.18, y + s * 0.24, s * 0.36, s * 0.1);
    for (const k of [-1, 1]) h.curve([[x + k * s * 0.17, y - s * 0.12], [x + k * s * 0.28, y - s * 0.12], [x + k * s * 0.26, y + s * 0.03], [x + k * s * 0.14, y + s * 0.03]]);
    h.curve([[x - s * 0.19, y - s * 0.14], [x - s * 0.08, y - s * 0.23], [x, y - s * 0.25], [x + s * 0.08, y - s * 0.23], [x + s * 0.19, y - s * 0.14], [x - s * 0.19, y - s * 0.14]]);
    h.line([x, y - s * 0.25], [x + s * 0.01, y - s * 0.36]);
    h.loop(x + s * 0.06, y - s * 0.4, s * 0.025);
  },
};
