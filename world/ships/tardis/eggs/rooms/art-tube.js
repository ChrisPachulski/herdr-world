// A squashed lead tube of oil paint by the easel: Exploding Blue. Unscrewed and pressed it does not
// lie down on the palette; it paints by itself in the air, a whorl of night sky, then a sunflower, then a
// signature, and goes back in when the cap is shown to it.
import { THREE, TAU, hash, clamp, lerp, silver, group, words, rope, turned, weld, heightTex, canvasTex, wax, FACE, SERIF, unpointed } from './bits.js';
import { sheet, tint } from '../kit.js';

// What it paints: strokes, each a line of points [x, y] a few centimetres across, in its colour.
const PICTURES = [
  { says: 'It wanted to be a night sky', strokes: (() => {
    const all = [];
    for (let k = 0; k < 7; k += 1) all.push({ color: ['#2A5AC8', '#5E9AE8', '#1A3A9A', '#F2D060', '#3E7AD8', '#FFF0B0', '#16307E'][k], points: Array.from({ length: 20 }, (_, i) => { const a = k * 0.9 + i * 0.29, r = 0.006 + 0.0042 * k * 0.8 + 0.0002 * i; return [Math.cos(a) * r, Math.sin(a) * r * 0.86]; }), wide: 0.0021 });
    for (let k = 0; k < 4; k += 1) all.push({ color: '#F6DC78', points: Array.from({ length: 12 }, (_, i) => [0.031 * (k % 2 ? 1 : -1) + Math.cos(i * 0.55) * 0.0036, 0.022 * (k > 1 ? 1 : -1) + Math.sin(i * 0.55) * 0.0036]), wide: 0.0017 });
    return all;
  })() },
  { says: 'Now a sunflower. It never tires of those', strokes: [
    { color: '#4E7A2A', points: [[0.004, -0.036], [0.001, -0.024], [0, -0.01]], wide: 0.0024 },
    { color: '#5E8A30', points: [[0.002, -0.026], [0.012, -0.022], [0.019, -0.026], [0.01, -0.028], [0.002, -0.027]], wide: 0.0026 },
    ...Array.from({ length: 14 }, (_, k) => { const a = (k / 14) * TAU, w = 0.15; return { color: ['#F2B41E', '#E89A14', '#FFD23E'][k % 3], points: [[Math.cos(a) * 0.009, Math.sin(a) * 0.009 + 0.006], [Math.cos(a + w) * 0.016, Math.sin(a + w) * 0.016 + 0.006], [Math.cos(a) * 0.024, Math.sin(a) * 0.024 + 0.006], [Math.cos(a - w) * 0.016, Math.sin(a - w) * 0.016 + 0.006], [Math.cos(a) * 0.009, Math.sin(a) * 0.009 + 0.006]], wide: 0.0021 }; }),
    { color: '#5A2E12', points: Array.from({ length: 30 }, (_, i) => [Math.cos(i * 0.7) * 0.0075 * (1 - i / 32), Math.sin(i * 0.7) * 0.0075 * (1 - i / 32) + 0.006]), wide: 0.0024 },
  ] },
  { says: 'And it has signed it. For Amy', strokes: [
    { color: '#1E3EA8', points: [[-0.03, -0.012], [-0.022, 0.016], [-0.015, -0.012], [-0.019, 0], [-0.026, 0]], wide: 0.0019 },
    { color: '#1E3EA8', points: [[-0.01, -0.012], [-0.009, 0.001], [-0.004, 0.003], [-0.002, -0.011], [0.001, 0.002], [0.006, 0.002], [0.007, -0.012]], wide: 0.0017 },
    { color: '#1E3EA8', points: [[0.011, 0.002], [0.014, -0.01], [0.021, 0.003], [0.017, -0.017], [0.009, -0.025], [0.011, -0.018], [0.032, -0.008]], wide: 0.0017 },
    { color: '#F2B41E', points: [[-0.03, -0.028], [-0.01, -0.031], [0.012, -0.029], [0.03, -0.026]], wide: 0.0018 },
  ] },
];

export default {
  id: 'art-tube',
  name: 'A tube of Exploding Blue',
  room: 'art',
  place: { at: [-3.14, 0.85, 13.56], turn: 0.7 },
  line: (f) => f.state.says ?? 'Oil paint. Exploding Blue. Do not squeeze',
  hold: { face: [0.95, 0, 0], size: 0.19, at: [0, 0.03, -0.012] },
  parts: { cap: (f) => (f.state.open ? 'The cap. It behaves for the cap' : 'The cap. On for a reason'), tube: (f) => (f.state.open ? 'Press it, then' : 'Nearly empty, and has been for a century') },
  sound: {
    cap: (s, off) => { for (let k = 0; k < 5; k += 1) s.noise({ band: 2600 + k * (off ? 220 : -220), q: 5, for: 0.05, at: k * 0.11, loud: 0.2 }); s.tick({ at: 0.58, loud: 0.35, pitch: 1900 }); },
    paint: (s, long) => { s.noise({ band: 420, to: 950, q: 2.5, for: 0.4, loud: 0.45, rise: 0.05 }); for (let k = 0; k * 0.2 < long; k += 1) { s.noise({ band: 1500 + 900 * hash(k), q: 1.6, at: 0.3 + k * 0.2, for: 0.17, loud: 0.13, rise: 0.06 }); s.tone({ pitch: [392, 440, 523, 587, 659, 784][Math.floor(hash(k * 3 + long) * 6)], at: 0.3 + k * 0.2, for: 0.5, loud: 0.09, rise: 0.05 }); } },
    back: (s) => { s.noise({ band: 1800, to: 260, q: 2, for: 0.8, loud: 0.4, rise: 0.3 }); s.tone({ pitch: 220, to: 660, at: 0.75, for: 0.09, loud: 0.3 }); },
  },
  make(f) {
    // The tube: a cylinder at its shoulder, flat at its crimped tail, dented by thumbs.
    const L = 0.082, R = 0.0112;
    const label = canvasTex(512, 640, (pen, w, h) => {
      pen.fillStyle = '#C9CCCE';
      pen.fillRect(0, 0, w, h);
      const wear = (n, seed) => { pen.fillStyle = 'rgba(196,200,204,0.9)'; for (let k = 0; k < n; k += 1) { pen.beginPath(); pen.ellipse(hash(seed + k) * w, h * (0.16 + 0.68 * hash(seed + k * 3)), 3 + 12 * hash(k * 5), 1 + 4 * hash(k * 7), hash(k) * 3, 0, TAU); pen.fill(); } };
      pen.fillStyle = '#EFE4C8';
      pen.fillRect(0, h * 0.16, w, h * 0.62);
      pen.fillStyle = '#1C3EA0';
      pen.fillRect(0, h * 0.16, w, h * 0.17);
      pen.fillRect(0, h * 0.73, w, h * 0.05);
      for (const x of [0, 0.5, 1]) {
        words(pen, 'EXPLODING', w * x, h * 0.215, 40, { font: FACE, style: '700', color: '#F4EACF', width: w * 0.4, spread: 0.06 });
        words(pen, 'BLUE', w * x, h * 0.285, 46, { font: FACE, style: '700', color: '#F4EACF', spread: 0.2 });
        words(pen, 'V. van G. & Friends', w * x, h * 0.4, 30, { style: 'italic 600', width: w * 0.42 });
        words(pen, 'oil colour for artists', w * x, h * 0.455, 22, { width: w * 0.4 });
        words(pen, 'and for the brokenhearted', w * x, h * 0.495, 20, { style: 'italic 500', width: w * 0.42 });
        pen.fillStyle = '#1C3EA0';
        pen.beginPath();
        pen.arc(w * x, h * 0.61, 38, 0, TAU);
        pen.fill();
        pen.strokeStyle = '#F2C84A';
        pen.lineWidth = 5;
        pen.beginPath();
        for (let k = 0; k < 44; k += 1) pen.lineTo(w * x + Math.cos(k * 0.4) * (34 - k * 0.75), h * 0.61 + Math.sin(k * 0.4) * (34 - k * 0.75));
        pen.stroke();
        words(pen, 'ARLES', w * x, h * 0.755, 20, { font: FACE, color: '#F4EACF', spread: 0.3 });
      }
      wear(60, 3);
      pen.fillStyle = '#1E46B8';
      for (let k = 0; k < 16; k += 1) { pen.beginPath(); pen.ellipse(w * (0.1 + 0.8 * hash(k * 9)), h * (0.05 + 0.2 * hash(k * 4)), 4 + 14 * hash(k), 3 + 8 * hash(k * 2), 0, 0, TAU); pen.fill(); }
    });
    const dents = heightTex(256, 256, (pen, w, h) => {
      for (let k = 0; k < 26; k += 1) { const [x, y, r] = [hash(k * 3) * w, h * (0.1 + 0.8 * hash(k * 5)), 14 + 34 * hash(k * 7)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 3 ? 'rgba(40,40,40,0.5)' : 'rgba(220,220,220,0.4)'); g.addColorStop(1, 'rgba(128,128,128,0)'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); }
      pen.fillStyle = 'rgba(250,250,250,0.8)';
      for (let k = 0; k < 6; k += 1) pen.fillRect(0, h * 0.94 + k * 3, w, 1.4);
    });
    const press = { v: 0 };
    const skin = (u, v) => {
      const a = u * TAU, flat = clamp((v - 0.12) / 0.88) ** 0.8, squeeze = press.v * Math.exp(-(((v - 0.45) / 0.2) ** 2)) * 0.55;
      const wide = R * (1 + 0.5 * flat) * (1 + squeeze * 0.25), high = Math.max(0.0007, R * (1 - flat * 0.94) * (1 - squeeze));
      const bump = 0.0006 * Math.sin(v * 23 + a * 2) * flat * (1 - flat);
      return [Math.sin(a) * wide + Math.sin(v * 5) * 0.0016 * flat, high + Math.cos(a) * high + bump + 0.0004, -0.012 + v * L];
    };
    const skinned = sheet(skin, 40, 34);
    for (let i = 0, uv = skinned.attributes.uv; i < uv.count; i += 1) uv.setY(i, 1 - uv.getY(i));   // its label is read with the cap up
    const tube = f.put(skinned, silver(f, { ink: '#FFFFFF', map: label, metal: 0.55, rough: 0.38, worn: 0.5, height: dents, deep: 0.0022, side: THREE.DoubleSide }), [0, 0, 0]);
    f.part('tube', tube);
    const lead = silver(f, { ink: '#B8BCC0', rough: 0.34, worn: 0.7 });
    // Its folded tail, its shoulder and its threaded neck.
    f.put(weld([[new THREE.BoxGeometry(R * 3.06, 0.0016, 0.0058), [-0.0015, 0.0019, L - 0.0145], [0.1, 0, 0]], [new THREE.BoxGeometry(R * 3.02, 0.0012, 0.0052), [-0.0015, 0.0032, L - 0.0148], [0.16, 0, 0]],
      [turned([[R * 1.0, 0], [R * 0.99, 0.0012], [R * 0.6, 0.0042], [0.0046, 0.0052], ...Array.from({ length: 9 }, (_, k) => [k % 2 ? 0.0046 : 0.0039, 0.0058 + k * 0.0006]), [0.0036, 0.0114], [0.0026, 0.0115, true], [0.0024, 0.008]], { sides: 40 }), [0, R, -0.0115], [-Math.PI / 2, 0, 0]]]), lead);
    const wet = wax(f, '#1E4AC4', { coat: 1, rough: 0.2 });
    f.put(weld([[new THREE.SphereGeometry(0.0027, 18, 12), [0, R, -0.0222], [0, 0, 0], [1, 1, 0.7]], [new THREE.SphereGeometry(0.0022, 14, 10), [0.0034, R - 0.003, -0.0185], [0, 0, 0], [1, 1.5, 1.2]]]), wet);
    const cap = group(f, [0, R, -0.0168]);
    f.put(turned([[0, 0.0142], [0.0052, 0.0142], [0.0062, 0.0134, true], [0.0064, 0.0125], [0.0076, 0.0008, true], [0.0074, 0], [0.005, 0, true], [0.0048, 0.008], [0, 0.009]], { sides: 96, wave: (a, i) => (i > 1 && i < 5 ? 1 + 0.035 * Math.sin(a * 24) : 1) }), f.finish({ ink: '#14141A', rough: 0.3, coat: 0.6, worn: 0.5, dirt: '#1E46B8' }), [0, 0, 0], [-Math.PI / 2, 0, 0], cap);
    f.part('cap', cap);
    // The strokes in the air: every picture one mesh, drawn a stroke's length at a time.
    const air = group(f, [0, 0.052, -0.034], [-0.95, 0, 0]);
    const paints = PICTURES.map(({ strokes }) => {
      const pieces = strokes.map(({ points, wide, color }, k) => tint(rope(points.map(([x, y], i) => [x, y, 0.0004 * k + 0.0014 * Math.sin(i * 1.3 + k)]), (u) => wide * (0.35 + 0.65 * Math.sin(Math.PI * clamp(u * 0.94 + 0.05)) ** 0.5) * (1 + 0.14 * Math.sin(u * 40 + k)), { segs: Math.max(10, Math.round(points.length * 2)), sides: 7, flat: 0.62 }), color));
      const mesh = f.put(weld(pieces), wax(f, '#FFFFFF', { tinted: true, coat: 1, rough: 0.28 }), [0, 0, 0], [0, 0, 0], air);
      mesh.visible = false;
      return mesh;
    });
    // The worm of paint from the neck to where it begins.
    const worm = f.put(rope([[0, R, -0.022], [0, R + 0.004, -0.032], [0.001, 0.034, -0.036], [0, 0.05, -0.034]], 0.0021, { segs: 30, sides: 10 }), wet);
    worm.visible = false;
    const count = (mesh, p) => mesh.geometry.setDrawRange(0, Math.floor(((mesh.geometry.index ?? mesh.geometry.attributes.position).count * p) / 3) * 3);
    f.own = { cap, press, tube, skin, air, paints, worm, count };
    Object.assign(f.state, { open: false, n: 0 });
  },
  work(f, part) {
    const { state, own: o } = f;
    if (state.busy) return;
    if (part === 'cap' || !state.open) {
      state.busy = true;
      const open = !state.open;
      const on = o.paints.find((mesh) => mesh.visible);
      const wait = !open && on ? 0.95 : 0;
      if (wait) {
        f.say('back');
        f.run('back', 0.95, (p) => { on.scale.setScalar(1 - p); on.position.set(0, -0.045 * p, -0.004 * p); o.count(o.worm, 1); o.worm.visible = p < 0.9; });
      }
      f.after(wait, () => {
        if (on && !open) { on.visible = false; o.worm.visible = false; }
        f.say('cap', open);
        f.run('cap', 0.75, (q) => {
          const p = open ? q : 1 - q;
          o.cap.rotation.z = -p * TAU * 1.4;
          o.cap.position.set(lerp(0, 0.026, clamp(p * 1.8 - 0.8)), 0.0112 - 0.0112 * 0.3 * clamp(p * 1.8 - 0.8), -0.0168 - 0.014 * Math.min(1, p * 1.7) + 0.012 * clamp(p * 1.8 - 0.8));
        }, { then: () => { state.open = open; state.busy = false; state.says = open ? 'The cap is off. It is looking at you' : undefined; } });
      });
      return;
    }
    state.busy = true;
    const mesh = o.paints[state.n % o.paints.length];
    state.says = PICTURES[state.n % PICTURES.length].says;
    state.n += 1;
    const last = o.paints.find((other) => other.visible);
    if (last) f.run('melt', 0.5, (p) => { last.scale.set(1 - p, 1 - p, 1); }, { then: () => { last.visible = false; } });
    f.say('paint', 2.6);
    f.run('press', 0.9, (p) => { o.press.v = Math.sin(p * Math.PI); f.own.bend(); });
    o.worm.visible = true;
    f.run('worm', 0.55, (p) => o.count(o.worm, p), { then: () => {
      mesh.visible = true;
      mesh.scale.setScalar(1);
      mesh.position.set(0, 0, 0);
      f.run('draw', 2.6, (p) => { o.count(mesh, p); if (p > 0.6) o.worm.geometry.setDrawRange(Math.floor((p - 0.6) * 2.5 * 300) * 6, Infinity); }, { ease: (p) => p, then: () => { o.worm.visible = false; o.worm.geometry.setDrawRange(0, Infinity); state.busy = false; } });
    } });
  },
  every(f) {
    const { own: o } = f;
    o.bend ??= () => { const p = o.tube.geometry.attributes.position; for (let j = 0, k = 0; j <= 34; j += 1) for (let i = 0; i <= 40; i += 1, k += 1) p.setXYZ(k, ...o.skin(i / 40, j / 34)); p.needsUpdate = true; };
    o.air.rotation.z = Math.sin(f.t * 0.7) * 0.04;
    o.air.position.y = 0.052 + Math.sin(f.t * 1.1) * 0.0012;
  },
  left(f) {
    const { own: o, state } = f;
    f.tracks.clear();
    o.paints.forEach((mesh) => { mesh.visible = false; });
    o.worm.visible = false;
    o.press.v = 0;
    o.bend?.();
    o.cap.position.set(0, 0.0112, -0.0168);
    o.cap.rotation.z = 0;
    Object.assign(state, { open: false, busy: false, says: undefined });
  },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.1, y - s * 0.2], [x - s * 0.16, y + s * 0.3], [x + s * 0.18, y + s * 0.32], [x + s * 0.12, y - s * 0.18], [x - s * 0.1, y - s * 0.2]]);
    h.box(x - s * 0.05, y - s * 0.32, s * 0.12, s * 0.11);
    h.shade(x - s * 0.12, y - s * 0.04, s * 0.26, s * 0.16, 5);
    h.loop(x + s * 0.28, y - s * 0.26, s * 0.1);
    h.loop(x + s * 0.28, y - s * 0.26, s * 0.05);
  },
};
