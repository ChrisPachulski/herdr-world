// The marker's stopwatch on the club room's little table by the armchair. One press starts it; another slows it, and with it
// everything near enough to hear it tick; a third runs it backwards to nought, taking the last half minute with it, which nobody
// minds. In flight it cannot say what second this is, and gives several.
import { THREE, TAU, hash, clamp, lerp, silver, steel, brass, group, words, rope, turned, join, screw, glass, heightTex, canvasTex, FACE, SERIF } from './bits.js';
import { script, burn } from '../kit.js';

const R = 0.0265;

export default {
  id: 'squash-watch',
  name: 'A stopwatch that means stop',
  room: 'squash',
  place: { at: [-1.96, -4.2, 8.48], turn: -0.9 },
  light: { level: 1.25 },
  line: (f) => f.state.says ?? 'A stopwatch. Press to start. Press to stop. Do be careful which',
  hold: { face: [Math.PI / 2 - 0.2, 0, 0], size: 0.078, at: [0, 0.005, -0.006] },
  parts: { crown: (f) => ['Start', 'Slow', 'Back', 'Start'][f.state.mode], face: (f) => (f.state.mode === 2 ? 'Listen to it' : 'Sixty seconds, more or less') },
  sound: {
    press: (s) => { s.tick({ loud: 0.6, pitch: 2100 }); s.tick({ at: 0.05, loud: 0.3, pitch: 1400 }); },
    tick: (s, k, slow) => { s.tick({ loud: slow ? 0.34 : 0.2, pitch: (k % 2 ? 3300 : 2900) * (slow ? 0.42 : 1) }); if (slow) s.tone({ pitch: 150, to: 96, for: 0.5, loud: 0.26 }); },
    slow: (s) => { s.tone({ pitch: 520, to: 65, for: 1.6, loud: 0.34, rise: 0.05 }); s.noise({ band: 1600, to: 140, q: 1.5, for: 1.7, loud: 0.3, rise: 0.1 }); },
    back: (s) => { for (let k = 0; k < 24; k += 1) s.tick({ at: 1.5 * (1 - (1 - k / 24) ** 1.7), loud: 0.2, pitch: 1900 + k * 70 }); s.noise({ band: 240, to: 2600, q: 1.6, for: 1.55, loud: 0.3, rise: 1.3 }); s.ring(2093, { at: 1.6, for: 1.5, loud: 0.28 }); },
  },
  make(f) {
    const cased = silver(f, { worn: 0.5 });
    const back = heightTex(512, 512, (pen, w) => { script(pen, w / 2, w / 2, w * 0.33, 19, { ink: '#0C0C0C', weight: 1.4 }); });
    f.put(turned([[0, -0.0002], [R * 0.6, 0], [R * 0.86, 0.0008], [R * 0.97, 0.0026], [R, 0.005], [R * 0.985, 0.0072], [R * 0.94, 0.0086], [R * 0.9, 0.0092], [R * 0.872, 0.0089], [R * 0.866, 0.0078]], { sides: 96 }), silver(f, { height: back, deep: 0.0006, worn: 0.6 }));
    f.put(join([[new THREE.TorusGeometry(R * 0.985, 0.0005, 8, 90).rotateX(Math.PI / 2), [0, 0.005, 0]], [turned([[0.0048, 0], [0.0042, 0.0014], [0.0034, 0.002], [0.0034, 0.0052], [0.0042, 0.0058], [0.0042, 0.0068]], { sides: 32 }), [0, 0.005, -R * 0.97], [-Math.PI / 2, 0, 0]], [rope([[-0.0052, 0.005, -R - 0.0036], [-0.0098, 0.005, -R - 0.0098], [-0.0072, 0.005, -R - 0.0178], [0, 0.005, -R - 0.0205], [0.0072, 0.005, -R - 0.0178], [0.0098, 0.005, -R - 0.0098], [0.0052, 0.005, -R - 0.0036]], 0.0012, { segs: 46, sides: 10 })]]), cased);
    const crown = group(f, [0, 0.005, -R - 0.0058]);
    f.put(turned([[0, 0.0062], [0.0036, 0.0061], [0.0046, 0.0054], [0.0049, 0.0044], [0.0049, 0.0012], [0.0044, 0.0002], [0.0022, 0], [0.0022, -0.003]].reverse(), { sides: 108, wave: (a, i) => (i > 2 && i < 6 ? 1 + 0.035 * Math.sign(Math.sin(a * 27)) : 1) }).rotateX(-Math.PI / 2), cased, [0, 0, 0], [0, 0, 0], crown);
    f.part('crown', crown, 0.005);
    // White enamel, black numbers, a small dial for the minutes; a red mark nobody put there.
    const dial = f.put(turned([[0, 0], [R * 0.875, 0]].reverse(), { sides: 72 }), f.finish({ rough: 0.22, coat: 1, worn: 0.18, side: THREE.DoubleSide, map: canvasTex(1024, 1024, (pen, w) => {
      const c = w / 2;
      pen.fillStyle = '#F4EFE2';
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = '#16140F';
      for (let k = 0; k < 300; k += 1) { const a = (k / 300) * TAU, big = k % 25 === 0, mid = k % 5 === 0; pen.lineWidth = big ? 6 : mid ? 3.4 : 1.4; pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * 0.965, c - Math.cos(a) * c * 0.965); pen.lineTo(c + Math.sin(a) * c * (big ? 0.88 : mid ? 0.915 : 0.94), c - Math.cos(a) * c * (big ? 0.88 : mid ? 0.915 : 0.94)); pen.stroke(); }
      for (let k = 1; k <= 12; k += 1) { const a = (k / 12) * TAU; words(pen, String(k * 5), c + Math.sin(a) * c * 0.77, c - Math.cos(a) * c * 0.77, 74, { font: FACE, style: '600', color: '#16140F' }); }
      pen.lineWidth = 3;
      pen.beginPath();
      pen.arc(c, c * 0.63, c * 0.2, 0, TAU);
      pen.stroke();
      for (let k = 0; k < 30; k += 1) { const a = (k / 30) * TAU; pen.lineWidth = k % 5 ? 1.6 : 4; pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * 0.2, c * 0.63 - Math.cos(a) * c * 0.2); pen.lineTo(c + Math.sin(a) * c * 0.165, c * 0.63 - Math.cos(a) * c * 0.165); pen.stroke(); }
      words(pen, 'CHRONOMETRIE', c, c * 1.3, 38, { font: FACE, spread: 0.16, color: '#16140F' });
      words(pen, 'Lord & Sons', c, c * 1.385, 36, { style: 'italic 500', color: '#16140F' });
      pen.fillStyle = '#B81E14';
      pen.beginPath();
      const a = (57.6 / 60) * TAU;
      pen.arc(c + Math.sin(a) * c * 0.9, c - Math.cos(a) * c * 0.9, 11, 0, TAU);
      pen.fill();
    }) }), [0, 0.0072, 0]);
    f.part('face', dial);
    const blue = steel(f, { ink: '#2E4E9A', rough: 0.16 });
    const hand = (long, tail, wide) => { const s = new THREE.Shape(); s.moveTo(-wide * 0.6, 0); s.lineTo(-wide * 0.2, long); s.lineTo(wide * 0.2, long); s.lineTo(wide * 0.6, 0); s.lineTo(wide * 0.9, -tail); s.quadraticCurveTo(0, -tail * 1.25, -wide * 0.9, -tail); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.00018, bevelEnabled: true, bevelSize: 0.00008, bevelThickness: 0.00008, bevelSegments: 1 }).rotateX(-Math.PI / 2); };
    const small = group(f, [0, 0.0075, -R * 0.875 * 0.37]);
    f.put(hand(R * 0.145, R * 0.04, 0.0006), blue, [0, 0, 0], [0, 0, 0], small);
    const sweeps = [0, 1, 2].map((k) => { const g = group(f, [0, 0.0079 + k * 0.0001, 0]); const m = k ? f.finish({ ink: '#7AB0FF', alpha: 0.45, rough: 0.3, worn: 0, glow: '#4A8AFF', bright: 0.4 }) : blue; f.put(hand(R * 0.83, R * 0.2, 0.0009), m, [0, 0, 0], [0, 0, 0], g); if (!k) f.put(turned([[0, 0.0007], [0.0009, 0.0006], [0.0013, 0]], { sides: 22 }), brass(f), [0, 0.0001, 0], [0, 0, 0], g); g.visible = !k; return g; });
    f.put(turned([[R * 0.875, 0.0086], [R * 0.6, 0.0102], [R * 0.3, 0.0108], [0, 0.011]], { sides: 64 }), glass(f, '#FFFFFF', { alpha: 0.03 }));
    // The air gone thick round it while it is slow: motes hung where they are.
    const hung = f.motes({ count: 110, color: '#A8C8FF', size: 0.0016, spread: 0.05 });
    f.body.add(hung);
    // Its dial is the kind that shines in the dark, seen until it is picked up.
    const night = f.halo('#9CF0C0', 0.085);
    night.position.set(0, 0.012, 0);
    f.body.add(night);
    f.own = { night, dial, crown, small, sweeps, hung, secs: 0, rate: 0, beat: 0 };
    f.state.mode = 0;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (part === 'face' && state.mode) { state.says = state.mode === 2 ? 'One. Every so often' : `${o.secs.toFixed(1)} seconds, by its own account`; return; }
    f.say('press');
    f.run('press', 0.22, (p) => { o.crown.position.z = -R - 0.0058 + 0.0014 * Math.sin(p * Math.PI); });
    if (state.mode === 0) { state.mode = 1; o.rate = 1; state.says = 'Off it goes'; return; }
    if (state.mode === 1) { state.mode = 2; f.say('slow'); f.run('slow', 1.5, (p) => { o.rate = lerp(1, 0.09, p); }); state.says = 'It has slowed. So has the dust. Look at it'; return; }
    state.busy = true;
    const from = o.secs;
    f.say('back');
    o.rate = 0;
    f.run('back', 1.6, (p) => { o.secs = from * (1 - p); }, { ease: (p) => 1 - (1 - p) ** 1.7, then: () => { state.mode = 0; state.busy = false; o.secs = 0; state.says = 'Nought. You have just arrived. Hello'; } });
    state.says = 'Back, and back';
  },
  every(f, dt) {
    const { own: o, state } = f;
    o.secs += dt * o.rate;
    // It goes in fifths of a second, as they do.
    const beat = Math.floor(o.secs * 5);
    if (beat !== o.beat && state.mode && !state.busy && f.held) { const slow = o.rate < 0.5; if (slow || beat % 5 === 0) f.say('tick', beat, slow); }
    o.beat = beat;
    burn(o.dial.material, '#8CE8B4', 0.3 * (1 - f.k));
    o.night.set(0.3 * (1 - f.k));
    const shown = state.busy ? o.secs : beat / 5;
    const fly = clamp((f.drive.flight ?? 0) * 1.5);
    o.sweeps.forEach((g, k) => { g.visible = !k || fly > 0.1; g.rotation.y = -(shown / 60) * TAU - fly * k * (1.7 + Math.sin(f.t * (1 + k) * 1.3) * 1.1); });
    if (fly > 0.4 && f.held && !state.busy) state.says = 'Several answers, all of them right';
    o.small.rotation.y = -(o.secs / 1800) * TAU;
    const thick = state.mode === 2 ? clamp(1 - o.rate) : 0;
    o.hung.set({ bright: thick * 0.8, rise: 0.07, spread: 0.055 });
    // Hung: their own clock hardly moves.
    if (thick) { o.pause ??= { value: 0 }; o.pause.value += dt * o.rate; o.hung.material.uniforms.uTime = o.pause; }
  },
  left(f) { const { state } = f; f.stop('back'); f.stop('slow'); if (state.mode) { state.mode = 0; f.own.rate = 0; f.own.secs = 0; } state.busy = false; state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.loop(x, y + s * 0.06, s * 0.26);
    h.loop(x, y + s * 0.06, s * 0.22);
    h.box(x - s * 0.03, y - s * 0.27, s * 0.06, s * 0.07);
    h.loop(x, y - s * 0.3, s * 0.07, s * 0.06);
    for (let k = 0; k < 12; k += 1) { const a = (k / 12) * TAU; h.line([x + Math.sin(a) * s * 0.18, y + s * 0.06 - Math.cos(a) * s * 0.18], [x + Math.sin(a) * s * 0.21, y + s * 0.06 - Math.cos(a) * s * 0.21], 1); }
    h.line([x, y + s * 0.06], [x + s * 0.1, y - s * 0.09]);
    h.loop(x, y - s * 0.03, s * 0.05, s * 0.05, 0, 1);
  },
};
