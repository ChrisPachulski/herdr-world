// A star kept in a lantern, on the floor of the ring gallery where someone reads. Turn the collar and it is a
// little older: a cloud, a young sun, a red giant that leans on the glass, a flash that lights the whole
// book, and then a thing the size of a pea that ticks. One more turn and it is a cloud again. It hums a
// different note at each age, and warms the hand.
import { THREE, TAU, hash, clamp, lerp, brass, copper, glass, own, group, words, round, rope, turned, weld, knob, screw, heightTex, canvasTex, FACE, unpointed } from './bits.js';

// How it is at each age: its size, its heart's colour and its rim's, how it boils, how bright its light is about it.
const AGES = [
  { says: 'A star, not yet made up its mind', r: 0.003, core: '#FF8A5A', rim: '#8A2AA8', boil: 1, halo: 0.35, tint: '#C060D0', wide: 0.075, motes: 1.4, note: 131 },
  { says: 'A young sun. They are all the same at that age', r: 0.0125, core: '#FFF6C8', rim: '#FFAA2A', boil: 0.55, halo: 0.85, tint: '#FFB648', wide: 0.1, motes: 0, note: 262 },
  { says: 'Middle age. It has let itself go a little', r: 0.0228, core: '#FFB07A', rim: '#D02A10', boil: 1, halo: 0.7, tint: '#FF5A2A', wide: 0.12, motes: 0, note: 196 },
  { says: 'Tick, tick, tick. A spoonful of it would go through the floor', r: 0.0024, core: '#F2FBFF', rim: '#8AC8FF', boil: 0.1, halo: 0.75, tint: '#8AC8FF', wide: 0.06, motes: 0.35, note: 523 },
];

export default {
  id: 'obs-star',
  name: 'A star in a lantern',
  room: 'observatory',
  place: { at: [1.46, 1.6, 10.76], turn: 0.4, upright: true },
  line: (f) => f.state.says ?? 'A lantern with a star in it. Turn the collar and it ages',
  hold: { face: [0.2, 0.3, 0], size: 0.165 },
  parts: { collar: 'The collar: YOUNGER, OLDER', ring: 'Its ring. It has come a long way on that' },
  sound: {
    turn: (s) => { for (let k = 0; k < 6; k += 1) s.tick({ at: k * 0.055, loud: 0.26, pitch: 1900 + (k % 2) * 260 }); },
    age: (s, note, wide) => { s.tone({ pitch: note, for: 2.6, loud: 0.4, rise: 0.7, warble: [0.8, note * 0.006] }); s.tone({ pitch: note * 1.5, for: 2.4, loud: 0.2, rise: 0.9 }); s.tone({ pitch: note * 2.01, for: 2.1, loud: 0.12, rise: 1 }); s.noise({ band: 260 + 300 * wide, q: 0.8, for: 2.4, loud: 0.2, rise: 0.8 }); },
    nova: (s) => { s.noise({ band: 1500, to: 110, q: 0.6, for: 2.4, loud: 0.95, rise: 0.015 }); s.tone({ pitch: 110, to: 28, for: 1.9, loud: 0.95, rise: 0.01 }); s.ring(2637, { at: 0.5, for: 2.6, loud: 0.14 }); s.ring(3520, { at: 0.8, for: 2.2, loud: 0.1 }); },
    tick: (s) => s.tone({ wave: 'square', pitch: 1180, to: 640, band: 1500, for: 0.035, loud: 0.22, rise: 0.002 }),
    ring: (s) => s.ring(1175, { for: 1.2, loud: 0.2 }),
  },
  make(f) {
    const metal = brass(f), red = copper(f);
    // Foot, six bars, crown and chimney, all turned.
    f.put(turned([[0, 0.002], [0.027, 0.002], [0.0285, 0], [0.0335, 0], [0.0345, 0.0018], [0.0345, 0.0048], [0.0318, 0.0062], [0.0312, 0.0135], [0.0328, 0.0148], [0.0328, 0.0178], [0.0298, 0.0192], [0.0288, 0.0225], [0.024, 0.0232], [0, 0.0228]], { sides: 84 }), metal);
    f.put(turned([[0.0295, 0], [0.0325, 0.0012], [0.0325, 0.0038], [0.0288, 0.0056], [0.0252, 0.0118], [0.0158, 0.0162], [0.0148, 0.0186], [0.0148, 0.0252], [0.0172, 0.0262], [0.0172, 0.0284], [0.0108, 0.0328], [0.0052, 0.0342], [0.0046, 0.037], [0.0062, 0.0388], [0.0046, 0.0408], [0, 0.0412]], { sides: 84 }), Object.assign(metal), [0, 0.0838, 0]);
    f.put(weld(Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * TAU; return [rope([[Math.sin(a) * 0.0296, 0.0195, Math.cos(a) * 0.0296], [Math.sin(a) * 0.0326, 0.032, Math.cos(a) * 0.0326], [Math.sin(a) * 0.0332, 0.052, Math.cos(a) * 0.0332], [Math.sin(a) * 0.0326, 0.074, Math.cos(a) * 0.0326], [Math.sin(a) * 0.0302, 0.087, Math.cos(a) * 0.0302]], 0.00125, { segs: 18, sides: 9 })]; })), red);
    f.put(weld(Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * TAU; return [new THREE.CylinderGeometry(0.0017, 0.0017, 0.002, 14), [Math.sin(a) * 0.0151, 0.106, Math.cos(a) * 0.0151], [Math.PI / 2, 0, -a]]; }).map(([g, at], k) => { const m = new THREE.Object3D(); m.rotation.order = 'YXZ'; m.rotation.set(Math.PI / 2, (k / 12) * TAU, 0); m.position.set(...at); m.updateMatrix(); return [g.applyMatrix4(m.matrix)]; })), f.finish({ ink: '#140A06', rough: 0.9, worn: 0, glow: '#FF9A3A', bright: 0.25 }));
    const vents = f.body.children.at(-1).material;
    // The collar one turns: knurled, with its two words and an arrow.
    const collar = group(f, [0, 0.0066, 0]);
    f.put(turned([[0.0312, 0], [0.0338, 0.0004], [0.0338, 0.0062], [0.0312, 0.0066]], { sides: 168, wave: (a, i) => (i === 1 || i === 2 ? 1 + 0.012 * Math.sign(Math.sin(a * 42)) : 1) }), metal, [0, 0, 0], [0, 0, 0], collar);
    f.part('collar', collar, 0.004);
    f.put(turned([[0.0286, 0.0002], [0.0312, 0]].reverse(), { sides: 72 }), brass(f, { side: THREE.DoubleSide, map: canvasTex(640, 640, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); round(pen, 'OLDER', w / 2, w / 2, w * 0.478, 21, { at: Math.PI - 0.6, inward: true, font: FACE }); round(pen, 'YOUNGER', w / 2, w / 2, w * 0.478, 21, { at: Math.PI + 0.6, inward: true, font: FACE }); }) }), [0, 0.0194, 0]);
    const ring = group(f, [0, 0.1235, 0]);
    f.put(new THREE.TorusGeometry(0.0128, 0.0015, 12, 48), metal, [0, 0.0125, 0], [0, 0, 0], ring);
    f.part('ring', ring, 0.002);
    ring.rotation.set(0, 0, 1.25);
    // The glass, a little seeded and thicker at its foot.
    f.put(turned([[0.0268, 0.0225], [0.0276, 0.026], [0.0278, 0.05], [0.0276, 0.082], [0.0262, 0.0848]], { sides: 72 }), glass(f, '#FFE9CC', { alpha: 0.05 }));
    // The star: a ball that boils, drawn on a sphere, its limb and its flares on a card that faces the eye.
    const u = { uCore: { value: new THREE.Color('#FFF6C8') }, uRim: { value: new THREE.Color('#FFAA2A') }, uBoil: { value: 0.5 }, uBright: { value: 1 } };
    const star = f.put(new THREE.SphereGeometry(1, 44, 30), own(f, `
      vec3 v = normalize(eyeOwn - vOwn), n = normalize(nOwn);
      float nv = max(0.0, dot(n, v));
      vec2 p = vec2(atan(n.x, n.z) * 2.2, n.y * 3.0);
      float cell = fbm(n.xy * 5.0 + fbm(n.yz * 4.0 + uTime * 0.13) * 2.6 + uTime * 0.05);
      float fine = fbm(n.zx * 13.0 - uTime * 0.11 + cell * 2.0);
      float k = clamp(pow(nv, 0.8) * (0.62 + 0.75 * cell) + (fine - 0.5) * uBoil * 0.7, 0.0, 1.0);
      vec3 c = mix(uRim * 0.75, uCore, smoothstep(0.12, 0.78, k));
      c *= 1.0 - uBoil * 0.55 * smoothstep(0.56, 0.72, fbm(n.yx * 3.4 + 7.0 + uTime * 0.03));
      out_.rgb = c * uBright * (0.65 + 0.9 * k);`, { uniforms: u }), [0, 0.052, 0]);
    star.userData.unpointed = true;
    const shine = f.halo('#FFB648', 0.1);
    shine.position.y = 0.052;
    f.body.add(shine);
    const heart = f.halo('#FFFFFF', 0.03);
    heart.position.y = 0.052;
    f.body.add(heart);
    const dust = f.motes({ count: 170, color: '#D070E0', size: 0.0042, spread: 0.02 });
    dust.position.y = 0.034;
    f.body.add(dust);
    // Two beams, for when it is a lighthouse.
    const beams = group(f, [0, 0.052, 0]);
    const beamM = own(f, 'float u = abs(vUvs.x - 0.5) * 2.0; out_ = vec4(uBeam * (1.0 - vUvs.y), smoothstep(1.0, 0.1, u) * uOn);', { uniforms: { uBeam: { value: new THREE.Color('#A8DAFF') }, uOn: { value: 0 } }, add: true, side: THREE.DoubleSide });
    for (const s of [0, Math.PI]) for (const q of [0, Math.PI / 2]) { const card = f.put(new THREE.PlaneGeometry(0.011, 0.026).translate(0, 0.0135, 0), beamM, [0, 0, 0], [0, q, 0], beams); card.rotation.set(0, q, 0); const tilt = group(f, [0, 0, 0], [s + 0.55, 0, 0], beams); tilt.add(card); }
    unpointed(beams);
    f.own = { collar, ring, star, u, shine, heart, dust, beams, beamM, vents, now: { ...AGES[1], core: new THREE.Color(AGES[1].core), rim: new THREE.Color(AGES[1].rim), tint: new THREE.Color(AGES[1].tint) }, flash: 0, beat: 0 };
    f.state.age = 1;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'ring') { f.say('ring'); f.spring('ring', 1.25, (v) => { o.ring.rotation.z = v; }, { from: 0.1, stiff: 90, damp: 5 }); return; }
    if (state.busy) return;
    state.busy = true;
    f.say('turn');
    const at = o.collar.rotation.y;
    f.run('turn', 0.42, (p) => { o.collar.rotation.y = at + p * 1.05; });
    const next = (state.age + 1) % AGES.length;
    const was = { ...o.now, core: o.now.core.clone(), rim: o.now.rim.clone(), tint: o.now.tint.clone() }, to = AGES[next];
    const go = (seconds) => f.run('age', seconds, (p) => {
      for (const k of ['r', 'boil', 'halo', 'wide', 'motes']) o.now[k] = lerp(was[k], to[k], p);
      for (const k of ['core', 'rim', 'tint']) o.now[k].copy(was[k]).lerp(o.mix ??= new THREE.Color(), 0).lerp(new THREE.Color(to[k]), p);
    }, { then: () => { state.busy = false; } });
    f.after(0.35, () => {
      state.age = next;
      if (next === 3) {
        // It draws in, and goes.
        f.say('nova');
        state.says = 'Mind your eyes';
        f.run('flash', 1.7, (p) => { o.flash = p < 0.06 ? p / 0.06 : (1 - (p - 0.06) / 0.94) ** 2.2; }, { ease: (p) => p, then: () => { state.says = to.says; } });
        go(0.35);
      } else { state.says = to.says; f.say('age', to.note, to.wide * 8); go(1.6); }
    });
  },
  every(f, dt) {
    const { own: o, state } = f;
    const { now } = o;
    const breathe = 1 + 0.018 * Math.sin(f.t * 1.7) + 0.03 * now.boil * Math.sin(f.t * 0.9);
    o.star.scale.setScalar(Math.max(0.0005, now.r * breathe));
    o.star.rotation.y = f.t * 0.12;
    o.u.uCore.value.copy(now.core);
    o.u.uRim.value.copy(now.rim);
    o.u.uBoil.value = now.boil;
    o.u.uBright.value = 1.25 + 3 * o.flash;
    // The last of it turns, and flicks its light past, twice a second.
    const spin = f.t * 1.9 * TAU * 0.5;
    const pulsar = state.age === 3 && !f.tracks.has('flash') ? 1 : 0;
    o.beams.rotation.y = spin;
    o.beamM.uniforms.uOn.value += (pulsar * 0.75 - o.beamM.uniforms.uOn.value) * Math.min(1, dt * 3);
    const beat = Math.floor(f.t * 1.9);
    if (pulsar && f.held && beat !== o.beat) f.say('tick');
    o.beat = beat;
    const flick = pulsar ? 0.55 + 0.75 * Math.exp(-((f.t * 1.9) % 1) * 7) : 1;
    o.shine.set(now.halo * flick + 1.1 * o.flash, now.wide + 0.24 * o.flash, now.tint);
    o.heart.set(0.7 * flick + 1.5 * o.flash, Math.max(0.012, now.r * 2.6) + 0.09 * o.flash, '#FFF2DC');
    o.dust.set({ bright: now.motes * 0.8 + 0.8 * o.flash, rise: 0.036, tint: '#D070E0', spread: 0.021 });
    o.vents.uniforms.uGlow.value.copy(now.tint).multiplyScalar(0.7 * now.halo * flick + 2 * o.flash);
    // Its own light on its own bars.
    f.look.uAir.value.lerp(now.tint, 0.2 * now.halo * flick + 0.3 * o.flash);
  },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.18, y + s * 0.26, s * 0.36, s * 0.08);
    h.curve([[x - s * 0.17, y - s * 0.14], [x - s * 0.1, y - s * 0.26], [x + s * 0.1, y - s * 0.26], [x + s * 0.17, y - s * 0.14], [x - s * 0.17, y - s * 0.14]]);
    for (const k of [-1, -0.4, 0.4, 1]) h.line([x + k * s * 0.15, y - s * 0.13], [x + k * s * 0.15, y + s * 0.26], 1);
    h.loop(x, y - s * 0.35, s * 0.07);
    h.loop(x, y + s * 0.06, s * 0.05);
    for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU; h.line([x + Math.cos(a) * s * 0.07, y + s * 0.06 + Math.sin(a) * s * 0.07], [x + Math.cos(a) * s * 0.11, y + s * 0.06 + Math.sin(a) * s * 0.11], 1); }
  },
};
