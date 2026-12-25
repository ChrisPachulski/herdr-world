// A counting frame for block transfer sums: ebony, brass and five rods of beads. Move the beads and what they add
// up to comes into being over the frame, out of light and then in solid stone: a four-sided thing, a cube, eight
// sides, twelve, twenty. Five sums right and it does the one everybody asks for, which is a teapot. A sonic adds
// it up wrong on purpose.
import { THREE, TAU, hash, clamp, lerp, brass, wood, group, words, rope, turned, slab, weld, screw, enamel, canvasTex, unpointed, own, SERIF } from './bits.js';

const SUMS = [
  { says: 'Four sides. It exists now', beads: '#C8462A' }, { says: 'Six. A plain cube, and it is heavier than it looks', beads: '#D8A83A' },
  { says: 'Eight sides, and not one of them there a minute ago', beads: '#3A8A5A' }, { says: 'Twelve. Plato would be sick', beads: '#2A6AB0' }, { says: 'Twenty. Do check your working', beads: '#7A3E9A' },
];
const teapot = () => weld([
  [turned([[0, -0.0135], [0.0092, -0.0135], [0.0098, -0.0122], [0.0162, -0.0058], [0.0178, 0.0015], [0.0148, 0.0088], [0.0092, 0.0116], [0.009, 0.0128], [0.0066, 0.0148], [0.0022, 0.0162], [0.0018, 0.0176], [0.0032, 0.0192], [0.0018, 0.0208], [0, 0.0211]], { sides: 42 })],
  [rope([[0.0148, -0.0052, 0], [0.0205, -0.0036, 0], [0.0232, 0.0035, 0], [0.0268, 0.0092, 0], [0.0292, 0.0106, 0]], (u) => 0.0042 - 0.0021 * u, { segs: 20, sides: 12 })],
  [rope([[-0.0152, 0.0072, 0], [-0.0232, 0.0098, 0], [-0.0272, 0.0042, 0], [-0.0242, -0.0028, 0], [-0.0168, -0.0056, 0]], 0.0018, { segs: 24, sides: 10 })],
]);

export default {
  id: 'arch-abacus',
  name: 'A counting frame that means it',
  room: 'reconfiguration',
  place: { at: [-3.57, -3.7, 4.42], turn: 1.75 },
  line: (f) => f.state.says ?? 'A counting frame. Be careful what you add up',
  hold: { face: [0.46, 0, 0], size: 0.19, at: [0, 0.068, 0] },
  parts: { ...Object.fromEntries(['first', 'second', 'third', 'fourth', 'fifth'].map((name, k) => [name, `The ${name} rod: ${[4, 6, 8, 12, 20][k]}`])), solid: 'It is quite real. It will not last' },
  sound: {
    beads: (s, k) => { for (let q = 0; q < 5; q += 1) { s.tick({ at: q * 0.05, loud: 0.34, pitch: 1250 + k * 170 + q * 60 }); } },
    chant: (s, k) => { const base = [98, 110, 131, 147, 165][k]; for (let q = 0; q < 5; q += 1) s.tone({ wave: 'sawtooth', pitch: base * (q % 2 ? 1.125 : 1), band: 520 + 160 * (q % 3), q: 5, at: 0.1 + q * 0.24, for: 0.24, rise: 0.04, loud: 0.34 }); s.tone({ pitch: base * 4, to: base * 6, for: 1.3, loud: 0.12, rise: 0.8 }); },
    solid: (s, k) => { s.thud({ loud: 0.6, pitch: 150 - k * 10 }); s.ring([659, 784, 880, 988, 1175, 1319][k], { for: 1.6, loud: 0.26 }); },
    wrong: (s) => { s.tone({ wave: 'sawtooth', pitch: 1700, to: 420, band: 1900, warble: [33, 200], for: 0.9, loud: 0.16 }); s.tone({ wave: 'square', pitch: 130, to: 92, band: 500, for: 0.5, at: 0.8, loud: 0.3 }); },
    dust: (s) => s.noise({ band: 2600, to: 500, q: 0.8, for: 0.7, loud: 0.22, rise: 0.05 }),
  },
  make(f) {
    const W = 0.15, H = 0.088;
    const frame = group(f, [0, 0.0, 0]);
    const ebony = wood(f, 'ebony', { coat: 0.9 }), metal = brass(f);
    const y0 = 0.018;
    f.put(weld([
      [slab(W + 0.012, 0.011, 0.013, { round: 0.003, edge: 0.0016 }), [0, y0, 0]], [slab(W + 0.012, 0.011, 0.013, { round: 0.003, edge: 0.0016 }), [0, y0 + H, 0]],
      ...[-1, 1].map((s) => [slab(0.011, H, 0.013, { round: 0.002, edge: 0.0016 }), [s * (W / 2), y0 + H / 2, 0]]),
      ...[-1, 1].map((s) => [slab(0.012, 0.012, 0.062, { round: 0.004, edge: 0.0018 }), [s * (W / 2), 0.0062, 0]]),
    ]), ebony, [0, 0, 0], [0, 0, 0], frame);
    const corners = [];
    for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) { corners.push([slab(0.0165, 0.0165, 0.0009, { round: 0.003 }), [x * (W / 2 - 0.0005), y0 + y * H, z * 0.0069]], [screw(0.0014, x + y * 2), [x * (W / 2 + 0.003), y0 + y * H + (y ? 0.003 : -0.003), z * 0.0074], [z > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 0]]); }
    f.put(weld([...corners, ...Array.from({ length: 5 }, (_, k) => [new THREE.CylinderGeometry(0.0011, 0.0011, W - 0.008, 14), [0, y0 + H - 0.0135 - k * 0.0152, 0], [0, 0, Math.PI / 2]])]), metal, [0, 0, 0], [0, 0, 0], frame);
    f.put(slab(0.062, 0.0062, 0.0008, { round: 0.0008 }), brass(f, { map: canvasTex(620, 62, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'SAY IT ALOUD AND IT IS SO', w / 2, h / 2, 32, { width: w * 0.92, spread: 0.08 }); }) }), [0, y0, 0.0069], [0, 0, 0], frame);
    const names = ['first', 'second', 'third', 'fourth', 'fifth'];
    const rods = names.map((name, k) => {
      const rod = group(f, [0, y0 + H - 0.0135 - k * 0.0152, 0], [0, 0, 0], frame);
      const beads = Array.from({ length: 7 }, (_, q) => {
        const pale = q === 3;
        const bead = f.put(turned([[0.0012, -0.0044], [0.0034, -0.0041], [0.0059, -0.0021], [0.0064, 0], [0.0059, 0.0021], [0.0034, 0.0041], [0.0012, 0.0044]], { sides: 28 }).rotateZ(Math.PI / 2), pale ? enamel(f, '#EFE2C4', { rough: 0.3 }) : enamel(f, SUMS[k].beads, { rough: 0.2, coat: 1, soft: 0.2 }), [0, 0, 0], [q * 0.9, 0, 0], rod);
        return bead;
      });
      const set = (v) => beads.forEach((b, q) => { const l = -W / 2 + 0.0112 + q * 0.0091, r = W / 2 - 0.0112 - (6 - q) * 0.0091; const u = clamp(v * 1.9 - (6 - q) * 0.15); const e = u * u * (3 - 2 * u); b.position.x = lerp(l, r, e); b.rotation.x = q * 0.9 + e * 9; });
      set(k % 2 ? 0.0 : 0);
      f.part(name, rod, 0.001);
      return { set, at: 0 };
    });
    // The solids: each its faces, its edges as bars of light, and the dust it goes to.
    const cut = f.finish({ ink: '#D8CFBC', rough: 0.55, coat: 0.25, worn: 0.6, dirt: '#5A5648', glow: '#000000' });
    const shapes = [new THREE.TetrahedronGeometry(0.0235), new THREE.BoxGeometry(0.0285, 0.0285, 0.0285), new THREE.OctahedronGeometry(0.0235), new THREE.DodecahedronGeometry(0.0215), new THREE.IcosahedronGeometry(0.0215), teapot()];
    const at = group(f, [0, 0.146, 0]);
    const solids = shapes.map((g, k) => {
      const one = group(f, [0, 0, 0], [0, 0, 0], at);
      const flat = g.index ? g.toNonIndexed() : g;
      if (k < 5) flat.computeVertexNormals();
      const uv = flat.attributes.uv ?? new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count * 2), 2);
      flat.setAttribute('uv', uv);
      const face = f.put(flat, k === 5 ? enamel(f, '#2E5AA8', { rough: 0.15, coat: 1, map: canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#EEF0F4'; pen.fillRect(0, 0, w, w); pen.fillStyle = '#2E5AA8'; for (let q = 0; q < 40; q += 1) { const a = q * 2.4, r = 9 * Math.sqrt(q) * 2; pen.beginPath(); pen.arc(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 7, 0, TAU); pen.fill(); } }), ink: '#FFFFFF' }) : cut, [0, 0, 0], [0, 0, 0], one);
      const edges = new THREE.EdgesGeometry(g, k === 5 ? 50 : 12).attributes.position;
      const bars = [];
      if (k < 5) for (let i = 0; i < edges.count; i += 2) { const a = new THREE.Vector3().fromBufferAttribute(edges, i), b = new THREE.Vector3().fromBufferAttribute(edges, i + 1); const m = new THREE.Object3D(); m.position.copy(a).lerp(b, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); m.updateMatrix(); bars.push([new THREE.CylinderGeometry(0.00042, 0.00042, a.distanceTo(b), 6).applyMatrix4(m.matrix)]); }
      const wire = bars.length ? f.put(weld(bars), f.finish({ ink: '#FFFFFF', glow: SUMS[k].beads, bright: 2, worn: 0 }), [0, 0, 0], [0, 0, 0], one) : null;
      one.visible = false;
      one.scale.setScalar(0.001);
      return { one, face, wire };
    });
    f.part('solid', at, 0.002);
    const shine = f.halo('#FFE0B0', 0.1);
    at.add(shine);
    const dust = f.motes({ count: 150, color: '#FFD9A0', size: 0.0032, spread: 0.02 });
    dust.position.y = 0.115;
    f.body.add(dust);
    f.own = { rods, solids, at, shine, dust, cut };
    Object.assign(f.state, { now: -1, done: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (part === 'solid') { f.own.crumble(); state.says = 'Undone. Dust, and then not even dust'; return; }
    const names = ['first', 'second', 'third', 'fourth', 'fifth'];
    const k = names.includes(part) ? names.indexOf(part) : (state.now + 1) % 5;
    state.busy = true;
    f.say('beads', k);
    const rod = o.rods[k], from = rod.at, to = from ? 0 : 1;
    rod.at = to;
    f.run('rod', 0.6, (p) => rod.set(lerp(from, to, p)));
    const last = state.now >= 0 || state.pot;
    if (last) o.crumble();
    state.done |= 1 << k;
    const all = state.done === 31;
    f.after(0.55, () => { f.say('chant', k); o.make(all ? 5 : k, all ? 'Teapot. It was always going to be a teapot' : SUMS[k].says); if (all) state.done = 0; });
  },
  sonic(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    state.busy = true;
    f.say('wrong');
    o.rods.forEach((rod, k) => { const from = rod.at, to = hash(f.count * 3 + k) > 0.5 ? 1 : 0; rod.at = to; f.run('rod' + k, 0.5 + 0.1 * k, (p) => rod.set(lerp(from, to, p))); });
    if (state.now >= 0) o.crumble();
    f.after(0.9, () => { o.make(5, 'Wrong on purpose. Still a teapot'); });
  },
  every(f, dt) {
    const { own: o, state } = f;
    o.make ??= (k, says) => {
      const { one, face, wire } = o.solids[k];
      one.visible = true;
      state.now = k;
      state.stay = false;
      f.run('grow', 1.35, (p) => {
        one.scale.setScalar(lerp(0.3, 1, Math.min(1, p * 1.5)));
        if (wire) { wire.visible = p < 0.98; face.visible = p > 0.62; } else { face.visible = true; one.scale.setScalar(Math.max(0.001, p)); }
        o.cut.uniforms.uGlow.value.set('#FFE8C0').multiplyScalar(1.4 * (1 - clamp((p - 0.62) / 0.38)));
        o.shine.set(Math.sin(p * Math.PI) * 0.9, 0.12, SUMS[Math.min(4, k)].beads);
      }, { then: () => { f.say('solid', k); o.cut.uniforms.uGlow.value.set('#000000'); f.run('drop', 0.4, (p) => { o.at.position.y = 0.146 - 0.012 * Math.sin(p * Math.PI) - 0.004 * p; }); state.busy = false; state.says = says; } });
      state.says = 'It is thinking about it';
    };
    o.crumble ??= () => {
      const { one } = o.solids[Math.max(0, state.now)];
      f.say('dust');
      state.now = -1;
      o.dust.position.y = 0.128;
      f.run('dust', 0.75, (p) => { one.scale.setScalar(Math.max(0.001, 1 - p * 1.6)); one.visible = p < 0.6; o.dust.set({ bright: 1.2 * Math.sin(p * Math.PI), rise: 0.035, spread: 0.03 }); });
    };
    o.at.rotation.y += dt * (state.busy ? 2.2 : 0.5);
    o.at.rotation.x = state.now === 5 ? 0 : 0.3;
  },
  left(f) { const { own: o, state } = f; for (const n of ['grow', 'dust', 'rod']) f.stop(n); if (state.now >= 0) o.crumble(); state.busy = false; state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.32, y - s * 0.06, s * 0.64, s * 0.38);
    for (let k = 0; k < 4; k += 1) { h.line([x - s * 0.32, y + s * (0.01 + k * 0.08)], [x + s * 0.32, y + s * (0.01 + k * 0.08)], 0.9); for (let q = 0; q < 4; q += 1) h.loop(x + s * ((k % 2 ? 0.04 : -0.27) + q * 0.065), y + s * (0.01 + k * 0.08), s * 0.026); }
    h.curve([[x, y - s * 0.38], [x - s * 0.11, y - s * 0.17], [x + s * 0.11, y - s * 0.17], [x, y - s * 0.38]]);
    h.line([x, y - s * 0.38], [x + s * 0.02, y - s * 0.13], 1);
    h.line([x - s * 0.11, y - s * 0.17], [x + s * 0.02, y - s * 0.13], 1);
    h.line([x + s * 0.11, y - s * 0.17], [x + s * 0.02, y - s * 0.13], 1);
  },
};
