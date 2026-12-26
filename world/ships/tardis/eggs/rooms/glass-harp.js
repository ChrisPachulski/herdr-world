// Seven tuned glasses in a velvet tray, on the glass bench in the glass way, each with its own measure of coloured water. A wet
// finger round a rim makes it sing. It listens: when five or more have been played and one stops, the glasses
// play it back by themselves, a little better, and then add something of their own. A sonic finds the note that
// cracks one, and the crack thinks again.
import { THREE, TAU, hash, clamp, lerp, brass, silver, wood, cloth, glass, own, group, words, rope, turned, slab, weld, screw, canvasTex, SERIF } from './bits.js';

// A scale with no wrong neighbours in it.
const NOTES = [392, 440, 494, 587, 659, 784, 880];
const TINTS = ['#E8462E', '#F08A24', '#F2C83A', '#4EB860', '#2EA8C0', '#3A66D8', '#8A4AC8'];
const X = (k) => (k - 3) * 0.0415;
const NAMES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven'];
// What it adds, when it has finished being polite: seven notes that go up as if they had seen something.
const OWN = [[2, 0], [3, 0.34], [4, 0.68], [2, 1.02], [5, 1.5], [4, 1.84], [6, 2.3]];

export default {
  id: 'glass-harp',
  name: 'Seven glasses that listen',
  room: 'glass',
  place: { at: [-1.86, 0.466, 9.98], turn: Math.PI / 2, free: true, lies: true },
  line: (f) => f.state.says ?? 'Musical glasses. Wet your finger',
  hold: { face: [0.42, 0, 0], size: 0.215, at: [0, 0.045, 0] },
  parts: Object.fromEntries(NAMES.map((name, k) => [name, ['The low one', 'The second', 'The third', 'The middle one', 'The fifth', 'The sixth', 'The high one'][k]])),
  sound: {
    sing: (s, k, loud = 1, at = 0) => { const p = NOTES[k]; s.tone({ pitch: p, for: 2.3, rise: 0.24, loud: 0.42 * loud, at, warble: [5.2, p * 0.004] }); s.tone({ pitch: p * 2.003, for: 1.8, rise: 0.3, loud: 0.12 * loud, at }); s.tone({ pitch: p * 3.01, for: 1.2, rise: 0.3, loud: 0.05 * loud, at }); s.noise({ band: p * 5, q: 6, for: 0.9, rise: 0.25, loud: 0.04 * loud, at }); },
    crack: (s) => { s.tone({ wave: 'sawtooth', pitch: 1500, to: 2700, band: 2500, warble: [34, 110], for: 1.1, loud: 0.13 }); s.ring(3136, { at: 1.08, for: 0.5, loud: 0.4 }); s.noise({ band: 6400, q: 0.8, at: 1.08, for: 0.1, loud: 0.5 }); },
    mend: (s) => { s.noise({ band: 6400, q: 0.8, for: 0.3, rise: 0.27, loud: 0.3 }); s.ring(1568, { at: 0.3, for: 1.6, loud: 0.26 }); s.ring(2349, { at: 0.36, for: 1.4, loud: 0.16 }); },
  },
  make(f) {
    // The tray: rosewood, lined, a brass handle at each end.
    f.put(weld([[slab(0.316, 0.062, 0.006, { round: 0.006, edge: 0.0022 }), [0, 0.005, 0], [-Math.PI / 2, 0, 0]], ...[-1, 1].map((s) => [slab(0.316, 0.0125, 0.0045, { round: 0.002, edge: 0.0012 }), [0, 0.0125, s * 0.029]]), ...[-1, 1].map((s) => [slab(0.0535, 0.0125, 0.0045, { round: 0.002, edge: 0.0012 }), [s * 0.1557, 0.0125, 0], [0, Math.PI / 2, 0]])]), wood(f, 'rosewood', { coat: 0.8 }));
    f.put(slab(0.306, 0.0525, 0.0018, { round: 0.001 }), cloth(f, '#1E2A6A', { soft: 0.9, worn: 0.35 }), [0, 0.0088, 0], [-Math.PI / 2, 0, 0]);
    const metal = brass(f);
    f.put(weld([...[-1, 1].flatMap((s) => [[rope([[s * 0.158, 0.012, -0.013], [s * 0.1655, 0.013, -0.011], [s * 0.1675, 0.0135, 0], [s * 0.1655, 0.013, 0.011], [s * 0.158, 0.012, 0.013]], 0.0017, { segs: 24, sides: 10 })], [screw(0.0015, 1), [s * 0.1584, 0.0165, 0.0195], [0, 0, -s * Math.PI / 2]], [screw(0.0015, 2), [s * 0.1584, 0.0165, -0.0195], [0, 0, -s * Math.PI / 2]]]), [slab(0.052, 0.0068, 0.0007, { round: 0.0008 }), [0, 0.0128, 0.0315]]]), metal);
    f.put(new THREE.PlaneGeometry(0.05, 0.0058), brass(f, { map: canvasTex(500, 58, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'PLEASE DO NOT TEACH IT ANYTHING RUDE', w / 2, h / 2, 26, { width: w * 0.95 }); }) }), [0, 0.0128, 0.03195]);
    // Each goblet: foot, knopped stem, a bowl cut with a band of stars, its water higher for the lower notes.
    const clear = glass(f, '#B8CCC8', { alpha: 0.03, rough: 0.09 });
    const glasses = NAMES.map((name, k) => {
      const g = group(f, [X(k), 0.0098, 0]);
      const big = 1.08 - k * 0.028;
      const R = 0.0172 * big, y1 = 0.058, foot = [[0, 0.0014], [0.006, 0.0016], [0.0132, 0.0006], [0.0142, 0], [0.0142, 0.0008], [0.0112, 0.002], [0.0048, 0.0038], [0.0026, 0.0072], [0.0022, 0.0125], [0.0042, 0.0152], [0.0046, 0.0168], [0.003, 0.019], [0.0024, 0.0218], [0.0052, 0.0242]];
      f.put(weld([[turned([...foot, [R * 0.62, 0.0282], [R * 0.93, 0.0368], [R, 0.0445], [R * 0.97, y1 - 0.003], [R * 0.945, y1]], { sides: 36 })], [turned([[R * 0.945, y1], [R * 0.9, y1 - 0.0004], [R * 0.93, y1 - 0.004], [R * 0.955, 0.0445], [R * 0.88, 0.0372], [R * 0.56, 0.0292], [0, 0.0262]], { sides: 36 })]]), clear, [0, 0, 0], [0, 0, 0], g).renderOrder = 4;
      f.put(new THREE.TorusGeometry(R * 0.925, 0.00042, 6, 40).rotateX(Math.PI / 2), f.finish({ ink: '#F2D28A', metal: 1, rough: 0.2, worn: 0.4 }), [0, y1 + 0.0001, 0], [0, 0, 0], g);
      const level = lerp(0.0535, 0.0335, k / 6);
      const at = (y) => (y < 0.0372 ? lerp(R * 0.55, R * 0.875, (y - 0.0292) / 0.008) : y < 0.0445 ? lerp(R * 0.875, R * 0.95, (y - 0.0372) / 0.0073) : R * 0.945);
      const rows = [[0, 0.0268], [R * 0.52, 0.0293]];
      for (let q = 0; q <= 5; q += 1) { const y = lerp(0.0305, level, q / 5); rows.push([at(y), y]); }
      const lit = { value: 0 }, hit = { value: -9 };
      // The water: its colour deepest where it is thickest, lit from within when it sings, its face ringed.
      const water = own(f, `
        vec3 v = normalize(eyeOwn - vOwn), n = normalize(nOwn);
        float nv = abs(dot(n, v)), top = step(0.7, n.y);
        float r = length(vOwn.xz) / ${R.toFixed(5)};
        float ring = sin(r * 34.0 - uTime * 26.0) * uLit * top;
        vec3 c = uTint * (0.26 + 0.42 * pow(nv, 1.4) + 0.3 * (vOwn.y - 0.027) * 32.0);
        c += uTint * uLit * (0.9 + 0.4 * ring) + vec3(1.0) * uLit * 0.16 * (1.0 - r);
        c += vec3(1.0, 0.95, 0.85) * (pow(1.0 - nv, 3.0) * 0.35 + top * (0.16 + 0.5 * max(0.0, ring)) * smoothstep(0.25, 0.0, abs(r - 0.6 + 0.3 * vOwn.x / ${R.toFixed(5)})));
        out_.rgb = c;`, { uniforms: { uTint: { value: new THREE.Color(TINTS[k]) }, uLit: lit } });
      f.put(turned([...rows], { sides: 30 }), water, [0, 0, 0], [0, 0, 0], g);
      f.put(turned([[at(level), level], [at(level) * 0.96, level - 0.0002], [0, level - 0.0002]], { sides: 30 }), water, [0, 0, 0], [0, 0, 0], g);
      // A crack, for the one that finds out about sonics.
      const crack = f.put(weld([rope([[R * 0.98, y1, 0], [R * 0.99, 0.05, 0.0022], [R * 0.99, 0.045, -0.0012], [R * 0.93, 0.037, 0.0018]], 0.00022, { segs: 20, sides: 5 }), rope([[R * 0.99, 0.0475, 0.0008], [R * 0.95, 0.044, 0.0052], [R * 0.9, 0.041, 0.0072]], 0.00018, { segs: 14, sides: 5 }), rope([[R * 0.99, 0.0445, 0], [R * 0.95, 0.04, -0.0048]], 0.00016, { segs: 8, sides: 5 })].map((one) => [one])), f.finish({ ink: '#FFFFFF', glow: '#FFFFFF', bright: 0.7, worn: 0 }), [0, 0, 0], [0, -Math.PI / 2, 0], g);
      crack.visible = false;
      f.part(name, g, 0.002);
      const halo = f.halo(TINTS[k], 0.05);
      halo.position.set(0, 0.046, 0);
      g.add(halo);
      // The finger's shine, going round the rim.
      const bead = f.halo('#FFF6E0', 0.012);
      g.add(bead);
      return { g, lit, halo, bead, R, y1, crack, since: -99 };
    });
    f.own = { glasses };
    Object.assign(f.state, { heard: [], last: -99, playing: false });
    f.own.sing = (k, loud = 1) => { glasses[k].since = f.t; glasses[k].loud = loud; f.say('sing', k, loud); };
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.playing) { state.says = 'Ssh. It is their turn'; return; }
    const k = part ? NAMES.indexOf(part) : Math.floor(hash(f.count * 5.3) * 7);
    if (o.glasses[k].crack.visible) { state.says = 'That one is having a moment'; return; }
    o.sing(k);
    if (f.t - state.last > 6) state.heard = [];
    state.heard.push([k, state.heard.length ? f.t - state.last : 0]);
    if (state.heard.length > 12) state.heard.shift();
    state.last = f.t;
    state.says = state.heard.length < 3 ? 'It sings. Another' : state.heard.length < 5 ? 'They are listening' : 'Now stop, and listen';
  },
  sonic(f) {
    const { own: o, state } = f;
    if (state.playing) return;
    state.playing = true;
    f.say('crack');
    f.run('shiver', 1.1, (p) => { o.glasses.forEach((one, q) => { one.g.rotation.z = Math.sin(f.t * 90 + q) * 0.02 * p; one.lit.value = p * 0.7; }); }, { then: () => {
      o.glasses.forEach((one) => { one.g.rotation.z = 0; });
      o.glasses[6].crack.visible = true;
      state.says = 'Oh. That was the high one';
      f.after(2.2, () => { f.say('mend'); f.run('mend', 0.3, (p) => { o.glasses[6].crack.scale.setScalar(1 - 0.02 * p); }, { then: () => { o.glasses[6].crack.visible = false; o.glasses[6].crack.scale.setScalar(1); state.playing = false; state.says = 'It has thought better of it. Glass does, in here'; } }); });
    } });
  },
  every(f, dt) {
    const { own: o, state } = f;
    // Their turn: what was played, evened out, and then their own.
    if (f.held && !state.playing && state.heard.length >= 5 && f.t - state.last > 2.2) {
      state.playing = true;
      state.says = 'They are playing it back';
      let at = 0;
      const tune = state.heard.map(([k, gap], i) => { at += i ? clamp(Math.round(gap / 0.17) * 0.17, 0.34, 1.02) : 0; return [k, at]; });
      state.heard = [];
      const end = at + 1.5;
      tune.forEach(([k, when]) => f.after(when + 0.01, () => o.sing(k, 0.8)));
      f.after(end - 0.2, () => { state.says = 'And something they thought of'; });
      OWN.forEach(([k, when]) => f.after(end + when, () => o.sing(k, 0.95)));
      f.after(end + 2.9, () => [0, 2, 4, 6].forEach((k) => o.sing(k, 0.5)));
      f.after(end + 5, () => { state.playing = false; state.last = f.t; state.says = 'They would like another'; });
    }
    for (const one of o.glasses) {
      const since = f.t - one.since;
      const level = since > 3 ? 0 : Math.min(1, since / 0.25) * Math.exp(-since * 1.1) * (one.loud ?? 1) * 1.15;
      if (!f.tracks.has('shiver')) one.lit.value += (level - one.lit.value) * Math.min(1, dt * 14);
      one.halo.set(one.lit.value * 0.5, 0.055);
      const a = since * 9;
      one.bead.position.set(Math.sin(a) * one.R * 0.93, one.y1 + 0.0004, Math.cos(a) * one.R * 0.93);
      one.bead.set(since < 0.75 ? Math.sin((since / 0.75) * Math.PI) * 0.9 : 0, 0.011);
    }
  },
  left(f) { const { state } = f; for (const name of [...f.tracks.keys()]) if (name.startsWith('after-')) f.forget(name); f.stop('shiver'); f.own.glasses[6].crack.visible = false; Object.assign(state, { heard: [], playing: false, says: undefined }); },
  sketch(pen, x, y, s, h) {
    for (let k = 0; k < 5; k += 1) { const cx = x + (k - 2) * s * 0.17; h.curve([[cx - s * 0.065, y - s * 0.2], [cx - s * 0.05, y - s * 0.02], [cx, y + s * 0.03], [cx + s * 0.05, y - s * 0.02], [cx + s * 0.065, y - s * 0.2]]); h.loop(cx, y - s * 0.2, s * 0.065, s * 0.016); h.line([cx, y + s * 0.03], [cx, y + s * 0.17]); h.line([cx - s * 0.05, y - s * (0.15 - k * 0.025)], [cx + s * 0.05, y - s * (0.15 - k * 0.025)], 1); }
    h.box(x - s * 0.43, y + s * 0.17, s * 0.86, s * 0.08);
  },
};
