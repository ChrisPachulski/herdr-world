// Brass dividers asleep on a scrap of sea chart, on the big chart table. Touched, they get up on their points and walk the course to where
// the cross is, leg over leg, leaving ink. Asked again they come back a shorter way, which is longer. The third time
// they go round the cross on one toe and draw a ring about everything they know. A sonic makes them waltz.
import { THREE, TAU, hash, clamp, lerp, smooth, brass, steel, group, words, rope, turned, slab, join, canvasTex, SERIF } from './bits.js';
import { sheet } from '../kit.js';

const LONG = 0.074;
const W = 0.158, D = 0.112;
const OUT = [[-0.062, 0.03], [-0.037, 0.014], [-0.01, 0.024], [0.015, 0.006], [0.02, -0.022], [0.048, -0.031]];
const BACK = [[0.048, -0.031], [0.03, -0.006], [0.052, 0.014], [0.024, 0.03], [-0.004, 0.012], [-0.024, 0.035], [-0.046, 0.012], [-0.07, 0.0]];
const X = OUT.at(-1);
const REST = { top: [0.055, 0.005, 0.043], a: [-0.0186, 0.0032, 0.0405], b: [-0.0176, 0.0032, 0.0475] };

export default {
  id: 'chart-dividers',
  name: 'Dividers that know the way',
  room: 'starcharts',
  place: { at: [4.19, 1.2, 4.49], turn: 0.5 },
  line: (f) => f.state.says ?? 'A pair of dividers, having a lie down',
  hold: { face: [0.72, 0, 0], size: 0.2, at: [0, 0.022, 0] },
  parts: { dividers: (f) => ['Wake them', 'Ask them the way back', 'Ask them what they know', 'Let them lie down'][f.state.n % 4], chart: 'The edge says: here be exactly what you would expect' },
  sound: {
    up: (s) => { s.tick({ loud: 0.35, pitch: 1500 }); s.tone({ wave: 'sawtooth', pitch: 420, to: 640, band: 1500, q: 9, for: 0.35, loud: 0.1, rise: 0.1 }); s.tick({ at: 0.55, loud: 0.4, pitch: 2300 }); },
    step: (s, k) => { s.tick({ loud: 0.38, pitch: k % 2 ? 2500 : 2050 }); s.noise({ band: 4200, q: 2, for: 0.18, loud: 0.07, rise: 0.05 }); },
    cross: (s) => { s.ring(1319, { for: 1.3, loud: 0.22 }); s.ring(1976, { at: 0.12, for: 1.2, loud: 0.15 }); },
    round: (s) => { s.noise({ band: 3600, to: 5200, q: 3, for: 1.9, loud: 0.15, rise: 0.3 }); [523, 587, 659, 784, 880, 1047].forEach((p, k) => s.ring(p, { at: 0.1 + k * 0.3, for: 1, loud: 0.13 })); },
    waltz: (s) => { for (let b = 0; b < 6; b += 1) { s.tone({ wave: 'triangle', pitch: [196, 147, 196, 220, 147, 196][b], at: b * 0.72, for: 0.3, loud: 0.26 }); for (const q of [1, 2]) for (const p of [392, 494, 587]) s.tone({ wave: 'triangle', pitch: p, at: b * 0.72 + q * 0.24, for: 0.14, loud: 0.07 }); s.ring([784, 988, 1175, 1047, 880, 784][b], { at: b * 0.72, for: 0.9, loud: 0.15 }); } },
    down: (s) => { s.tone({ wave: 'sawtooth', pitch: 600, to: 380, band: 1400, q: 9, for: 0.35, loud: 0.1 }); s.thud({ at: 0.45, loud: 0.3, pitch: 320 }); s.ring(1175, { at: 0.46, for: 0.4, loud: 0.1 }); },
    paper: (s) => s.noise({ band: 2600, q: 0.8, for: 0.3, loud: 0.2, rise: 0.05 }),
  },
  make(f) {
    // The chart: a torn-off corner of a big one, waters nobody has the rest of.
    const drawn = canvasTex(1264, 896, (pen, w, h) => {
      pen.translate(0, h);                            // its top edge is the far one
      pen.scale(1, -1);
      const g = pen.createRadialGradient(w * 0.5, h * 0.5, h * 0.2, w * 0.5, h * 0.5, w * 0.7);
      g.addColorStop(0, '#EEDDB2');
      g.addColorStop(1, '#C9A468');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 240; k += 1) { pen.fillStyle = k % 3 ? 'rgba(120,78,30,0.06)' : 'rgba(255,246,216,0.16)'; pen.beginPath(); pen.ellipse(hash(k * 3) * w, hash(k * 5) * h, 5 + 46 * hash(k * 7), 4 + 24 * hash(k * 9), hash(k) * 3, 0, TAU); pen.fill(); }
      const ink = '#4A2C12';
      pen.strokeStyle = 'rgba(110,60,24,0.35)';
      pen.lineWidth = 1.6;
      for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; pen.beginPath(); pen.moveTo(w * 0.17, h * 0.24); pen.lineTo(w * 0.17 + Math.cos(a) * 1500, h * 0.24 + Math.sin(a) * 1500); pen.stroke(); }
      const land = (points, tint) => { pen.beginPath(); points.forEach(([x, y], k) => { const [nx, ny] = points[(k + 1) % points.length]; const m = [(x + nx) / 2 * w, (y + ny) / 2 * h]; if (!k) pen.moveTo(...m); else pen.quadraticCurveTo(x * w, y * h, ...m); }); pen.closePath(); pen.fillStyle = tint; pen.fill(); pen.lineWidth = 4; pen.strokeStyle = ink; pen.stroke(); for (let q = 1; q < 4; q += 1) { pen.save(); pen.lineWidth = 1.4; pen.globalAlpha = 0.5 - q * 0.11; pen.translate(q * 4, q * 5); pen.stroke(); pen.restore(); } };
      land([[-0.05, 0.5], [0.05, 0.56], [0.12, 0.7], [0.09, 0.82], [0.17, 0.94], [0.16, 1.1], [-0.1, 1.1]], '#D8C084');
      land([[0.66, -0.1], [0.68, 0.05], [0.75, 0.09], [0.76, 0.2], [0.86, 0.3], [0.93, 0.25], [1.1, 0.34], [1.1, -0.1]], '#CDBE86');
      land([[0.44, 0.52], [0.5, 0.46], [0.56, 0.52], [0.53, 0.6], [0.46, 0.6]], '#D8C084');
      land([[0.74, 0.7], [0.82, 0.66], [0.9, 0.72], [0.88, 0.8], [0.78, 0.8]], '#D0BC80');
      // Mountains, a serpent with its hat on, a ship going the wrong way.
      pen.strokeStyle = ink;
      pen.lineWidth = 3;
      for (const [x, y] of [[0.86, 0.1], [0.9, 0.13], [0.82, 0.15], [0.05, 0.86], [0.09, 0.9]]) { pen.beginPath(); pen.moveTo(x * w - 20, y * h + 17); pen.lineTo(x * w, y * h - 17); pen.lineTo(x * w + 20, y * h + 17); pen.moveTo(x * w, y * h - 17); pen.lineTo(x * w + 5, y * h + 9); pen.stroke(); }
      pen.lineWidth = 6;
      pen.strokeStyle = '#2E5A5A';
      for (let k = 0; k < 3; k += 1) { pen.beginPath(); pen.arc(w * (0.36 + k * 0.05), h * 0.84, 27, Math.PI, 0); pen.stroke(); }
      pen.beginPath(); pen.moveTo(w * 0.333, h * 0.84); pen.quadraticCurveTo(w * 0.32, h * 0.74, w * 0.3, h * 0.76); pen.stroke();
      pen.fillStyle = '#2E5A5A'; pen.beginPath(); pen.ellipse(w * 0.296, h * 0.765, 17, 10, 0.3, 0, TAU); pen.fill(); pen.fillStyle = '#7A1E14'; pen.fillRect(w * 0.289, h * 0.725, 18, 20); pen.fillRect(w * 0.282, h * 0.745, 34, 4);
      for (let k = 0; k < 40; k += 1) words(pen, String(3 + Math.floor(hash(k * 7) * 60)), w * (0.22 + 0.7 * hash(k * 3)), h * (0.1 + 0.85 * hash(k * 5)), 19, { color: 'rgba(74,44,18,0.6)' });
      words(pen, 'The Shallows of Tuesday', w * 0.4, h * 0.33, 52, { style: 'italic 600', color: ink });
      words(pen, 'here be exactly what you would expect', w * 0.6, h * 0.95, 30, { style: 'italic 500', color: ink });
      words(pen, 'Little Hope', w * 0.51, h * 0.655, 25, { style: 'italic 500', color: ink });
      words(pen, 'Greater Hope', w * 0.82, h * 0.85, 25, { style: 'italic 500', color: ink });
      // A rose, and the cross.
      for (let k = 0; k < 8; k += 1) { const a = (k / 8) * TAU, r = k % 2 ? 40 : 74; for (const s of [-1, 1]) { pen.fillStyle = s > 0 ? '#7A1E14' : '#EEDDB2'; pen.strokeStyle = ink; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(w * 0.17, h * 0.24); pen.lineTo(w * 0.17 + Math.sin(a) * r, h * 0.24 - Math.cos(a) * r); pen.lineTo(w * 0.17 + Math.sin(a + s * 0.4) * 17, h * 0.24 - Math.cos(a + s * 0.4) * 17); pen.closePath(); pen.fill(); pen.stroke(); } }
      const [cx, cy] = [(X[0] / W + 0.5) * w, (X[1] / D + 0.5) * h];
      pen.strokeStyle = '#B01E12'; pen.lineWidth = 11; pen.lineCap = 'round'; for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(cx - 19, cy - s * 19); pen.lineTo(cx + 19, cy + s * 19); pen.stroke(); }
    });
    const edge = (t) => 0.0022 * Math.sin(t * 41) * Math.sin(t * 17 + 1) + 0.0011 * Math.sin(t * 97);
    const page = f.put(sheet((u, v) => { const x = (u - 0.5) * W, z = (v - 0.5) * D; const nx = u === 0 ? edge(v) : u === 1 ? edge(v + 2) : 0, nz = v === 0 ? edge(u + 4) : v === 1 ? edge(u + 6) : 0; const curl = 0.006 * smooth(clamp((u + v - 1.72) / 0.28)) + 0.0032 * smooth(clamp((0.24 - u - v) / 0.24)); return [x + nx, 0.0007 + curl + 0.0002 * Math.sin(u * 9) * Math.sin(v * 7), z + nz]; }, 40, 28), f.finish({ map: drawn, rough: 0.9, worn: 0.2, side: THREE.DoubleSide }));
    f.part('chart', page);
    // The dividers: two legs of brass with steel points, shaped and chamfered, a round joint with a milled screw.
    const metal = brass(f, { worn: 0.5 }), steely = steel(f, { rough: 0.2, ink: '#B8BEC6' });
    const pair = group(f);
    const legs = [0, 1].map((k) => { const g = group(f, [0, 0, 0], [0, 0, 0], pair); const s = k ? 1 : -1; f.put(join([[rope([[s * 0.0008, 0, 0], [s * 0.0024, -0.008, 0], [s * 0.0022, -0.022, 0], [s * 0.0012, -0.036, 0], [0, -0.049, 0]], (q) => 0.0027 - 0.0011 * q + 0.0005 * Math.exp(-(((q - 0.32) / 0.06) ** 2)), { segs: 34, sides: 14, flat: 1.25 })], [turned([[0.0019, -0.0014], [0.0025, -0.0006], [0.0025, 0.0006], [0.0019, 0.0014]], { sides: 24 }), [0, -0.0482, 0]]]), metal, [0, 0, 0], [0, 0, 0], g); f.put(turned([[0.0016, -0.048], [0.0013, -0.058], [0.0004, -0.072], [0, -LONG]].reverse(), { sides: 18 }), steely, [0, 0, 0], [0, 0, 0], g); return g; });
    const head = group(f, [0, 0, 0], [0, 0, 0], pair);
    f.put(join([[turned([[0, -0.0034], [0.0052, -0.0034], [0.0058, -0.0026], [0.0058, -0.0006], [0.0048, 0], [0.0058, 0.0006], [0.0058, 0.0026], [0.0052, 0.0034], [0, 0.0034]], { sides: 40 }).rotateX(Math.PI / 2)], [turned([[0.0011, 0.0045], [0.0016, 0.0058], [0.0011, 0.0068], [0.0021, 0.0092], [0.0028, 0.0122], [0.0016, 0.0146], [0, 0.015]], { sides: 26 })]]), metal, [0, 0, 0], [0, 0, 0], head);
    f.put(turned([[0.0028, 0.0034], [0.0032, 0.0038], [0.0032, 0.0052], [0.0026, 0.0057], [0, 0.0058]], { sides: 60, wave: (a, i) => (i === 1 || i === 2 ? 1 + 0.04 * Math.sign(Math.sin(a * 15)) : 1) }).rotateX(Math.PI / 2), steely, [0, 0, 0], [0, 0, 0], head);
    f.part('dividers', pair, 0.004);
    // The ink they leave: three bottles of it.
    const dot = new THREE.CircleGeometry(0.00072, 7).rotateX(-Math.PI / 2);
    const inks = ['#17306E', '#A01E14', '#1A120A'].map((c) => { const m = new THREE.InstancedMesh(dot, f.finish({ ink: c, rough: 0.4, coat: 0.4, worn: 0 }), 110); m.count = 0; m.frustumCulled = false; m.userData.unpointed = true; f.body.add(m); return m; });
    const o = f.own = { pair, legs, head, inks, A: new THREE.Vector3(), B: new THREE.Vector3(), T: new THREE.Vector3(), z: new THREE.Vector3(0, 0, 1), m: new THREE.Matrix4(), x: new THREE.Vector3(), y: new THREE.Vector3() };
    // Set by where the two points are, and where the joint is: each leg goes from the one to the other.
    const [n1, n2] = [new THREE.Vector3(), new THREE.Vector3()];
    o.set = (a, b, top) => {
      o.A.set(...a);
      o.B.set(...b);
      if (top) o.T.set(...top);
      else { const s = o.A.distanceTo(o.B) / 2; o.T.addVectors(o.A, o.B).multiplyScalar(0.5); o.T.y += Math.sqrt(Math.max(1e-6, LONG * LONG - s * s)); }
      n1.subVectors(o.T, o.A).normalize();
      n2.subVectors(o.T, o.B).normalize();
      o.z.crossVectors(n2, n1);
      if (o.z.lengthSq() < 1e-9) o.z.set(0, 1, 0).cross(n1);
      o.z.normalize();
      legs.forEach((g, k) => { o.y.copy(k ? n2 : n1); o.x.crossVectors(o.y, o.z); g.quaternion.setFromRotationMatrix(o.m.makeBasis(o.x, o.y, o.z)); g.position.copy(o.T); });
      o.y.addVectors(n1, n2).normalize();
      o.x.crossVectors(o.y, o.z);
      head.quaternion.setFromRotationMatrix(o.m.makeBasis(o.x, o.y, o.z));
      head.position.copy(o.T);
    };
    o.drop = (k, x, z) => { const m = inks[k]; if (m.count >= 110) return; o.m.makeTranslation(x, 0.00125, z); m.setMatrixAt(m.count, o.m); m.count += 1; m.instanceMatrix.needsUpdate = true; };
    // Along a course: one foot stays, the other swings round it to the place after next.
    o.walk = (path, ink) => (p) => {
      const steps = path.length - 2, s = Math.min(steps - 1e-4, p * steps), k = Math.floor(s), q = smooth(s - k);
      const [from, stay, to] = [path[k], path[k + 1], path[k + 2]];
      const a0 = Math.atan2(from[1] - stay[1], from[0] - stay[0]);
      let a1 = Math.atan2(to[1] - stay[1], to[0] - stay[0]);
      if (k % 2) while (a1 > a0) a1 -= TAU; else while (a1 < a0) a1 += TAU;
      const [r0, r1] = [Math.hypot(from[0] - stay[0], from[1] - stay[1]), Math.hypot(to[0] - stay[0], to[1] - stay[1])];
      const a = lerp(a0, a1, q), r = lerp(r0, r1, q);
      const free = [stay[0] + Math.cos(a) * r, 0.0012 + 0.0045 * Math.sin(q * Math.PI), stay[1] + Math.sin(a) * r], held = [stay[0], 0.0012, stay[1]];
      if (k % 2) o.set(held, free); else o.set(free, held);
      if (k !== o.last) { o.last = k; f.say('step', k); }
      const long = path.length - 1, upto = p * long;
      while (o.inked < upto * 9) { const i = Math.min(long - 1, Math.floor(o.inked / 9)), u = o.inked / 9 - i; if (o.inked % 3 !== 2) o.drop(ink, lerp(path[i][0], path[i + 1][0], u), lerp(path[i][1], path[i + 1][1], u)); o.inked += 1; }
    };
    o.now = () => ({ a: o.A.toArray(), b: o.B.toArray(), t: o.T.toArray() });
    o.go = (name, secs, a, b, then) => { const w = o.now(); const s = Math.hypot(a[0] - b[0], a[2] - b[2]) / 2; const t = [(a[0] + b[0]) / 2, 0.0012 + Math.sqrt(LONG * LONG - s * s), (a[2] + b[2]) / 2]; const mix = (u, v, p) => u.map((q, i) => lerp(q, v[i], p)); f.run(name, secs, (p) => o.set(mix(w.a, a, p), mix(w.b, b, p), mix(w.t, t, p)), { then }); };
    o.set(REST.a, REST.b, REST.top);
    Object.assign(f.state, { n: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (part === 'chart') { f.say('paper'); state.says = 'The Shallows of Tuesday. The rest of it was sold separately'; return; }
    state.busy = true;
    const n = state.n % 4;
    state.n += 1;
    const foot = ([x, z]) => [x, 0.0012, z];
    const walk = (path, ink, secs, then) => { o.last = -1; o.inked = 0; f.run('walk', secs, o.walk(path, ink), { ease: (p) => p, then }); };
    if (n === 0) {
      f.say('up');
      state.says = 'Up they get';
      o.go('up', 0.9, foot(OUT[0]), foot(OUT[1]), () => { state.says = 'That way. Mind Little Hope'; walk(OUT, 0, 3.4, () => { f.say('cross'); state.busy = false; state.says = 'There. Sixty leagues, or a fortnight, or both'; }); });
    } else if (n === 1) {
      const at = o.now();
      const near = Math.hypot(at.a[0] - X[0], at.a[2] - X[1]) < Math.hypot(at.b[0] - X[0], at.b[2] - X[1]);
      state.says = 'They know a shorter way back. It is longer';
      o.go('up', 0.5, near ? foot(BACK[0]) : foot(BACK[1]), near ? foot(BACK[1]) : foot(BACK[0]), () => walk(BACK, 1, 4.6, () => { state.busy = false; state.says = 'Much shorter, they say'; }));
    } else if (n === 2) {
      const turn = (p) => [X[0] + Math.cos(p * TAU) * 0.0245, 0.0012, X[1] + Math.sin(p * TAU) * 0.0245];
      state.says = 'They are going to draw you something';
      o.go('up', 0.8, foot(X), turn(0.5), () => { f.say('round'); o.inked = 0; f.run('walk', 2.1, (p) => { o.set(foot(X), turn(0.5 + p)); while (o.inked < p * 84) { const [x, , z] = turn(0.5 + o.inked / 84); o.drop(2, x, z); o.inked += 1; } }, { then: () => { state.busy = false; state.says = 'Everything they know is inside that. It is quite a small ring'; f.say('cross'); } }); });
    } else { f.say('down'); state.says = 'Good night'; o.lie(0.8, () => { state.busy = false; }); }
  },
  sonic(f, part) {
    const { own: o, state } = f;
    if (part === 'chart') { f.spec.work(f, part); return; }
    if (state.busy) return;
    state.busy = true;
    f.say('waltz');
    state.says = 'One, two, three. They have not danced since the war';
    const at = (p) => { const a = p * TAU * 3, b = p * TAU; const m = [Math.cos(b) * 0.034 - 0.002, Math.sin(b) * 0.022 + 0.002]; const s = 0.0125 + 0.004 * Math.sin(p * TAU * 9); return [[m[0] + Math.cos(a) * s, 0.0012 + 0.003 * Math.max(0, Math.sin(p * TAU * 9)), m[1] + Math.sin(a) * s], [m[0] - Math.cos(a) * s, 0.0012 + 0.003 * Math.max(0, -Math.sin(p * TAU * 9)), m[1] - Math.sin(a) * s]]; };
    o.go('up', 0.6, ...at(0), () => { o.inked = 0; f.run('walk', 4.2, (p) => { const [a, b] = at(p); o.set(a, b); while (o.inked < p * 100) { const [q] = at(o.inked / 100); o.drop(2, q[0], q[2]); o.inked += 1; } }, { ease: (p) => p, then: () => { state.busy = false; state.says = 'They would like to sit the next one out'; if (state.n % 4 === 0) state.n = 3; } }); });
  },
  every(f) {
    const { own: o, state } = f;
    o.lie ??= (secs, then) => { const w = o.now(); const mix = (u, v, p) => u.map((q, i) => lerp(q, v[i], p)); const counts = o.inks.map((m) => m.count); f.run('lie', secs, (p) => { o.set(mix(w.a, REST.a, p), mix(w.b, REST.b, p), mix(w.t, REST.top, p)); o.inks.forEach((m, k) => { m.count = Math.floor(counts[k] * (1 - p)); }); }, { then }); };
    if (state.tired) { state.tired = false; o.lie(0.5); }
  },
  left(f) { const { state } = f; for (const n of ['up', 'walk']) f.forget(n); f.stop('lie'); Object.assign(state, { n: 0, busy: false, says: undefined, tired: true }); },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.36, y + s * 0.12], [x - s * 0.1, y + s * 0.08], [x + s * 0.36, y + s * 0.13], [x + s * 0.4, y + s * 0.34], [x, y + s * 0.37], [x - s * 0.4, y + s * 0.34], [x - s * 0.36, y + s * 0.12]]);
    h.loop(x, y - s * 0.3, s * 0.045);
    h.line([x, y - s * 0.345], [x, y - s * 0.42], 2);
    for (const k of [-1, 1]) { h.curve([[x + k * s * 0.02, y - s * 0.27], [x + k * s * 0.08, y - s * 0.1], [x + k * s * 0.13, y + s * 0.22]], 2); }
    h.line([x + s * 0.24, y + s * 0.16], [x + s * 0.3, y + s * 0.22], 2);
    h.line([x + s * 0.3, y + s * 0.16], [x + s * 0.24, y + s * 0.22], 2);
    for (let k = 0; k < 8; k += 1) h.dot(x - s * 0.13 + k * s * 0.045, y + s * (0.22 + 0.03 * Math.sin(k)), s * 0.007);
  },
};
