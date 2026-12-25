// A snow globe on the little glass shelf toward the glass way's end: a street in London on Christmas Eve, two houses, a
// lamp, a tree in a tub. Shaken it snows. Shaken again it snows upwards. The third time the snow stops where it
// is and the street lamp comes on. There are bells in it, some streets off. A sonic lights every window at once, and
// somebody in there draws a curtain.
import { THREE, TAU, hash, clamp, lerp, brass, wood, glass, own, group, words, rope, turned, weld, screw, canvasTex, SERIF, enamel } from './bits.js';
import { tint } from '../kit.js';

const R = 0.0415, Y = 0.0655;                         // the ball, and its middle's height
const FLAKES = 260;

export default {
  id: 'glass-globe',
  name: 'A snow globe where it has not been decided',
  room: 'glass',
  place: { at: [-2.425, 1.0, 14.13], turn: 0.9, free: true, lies: true },
  line: (f) => f.state.says ?? 'A snow globe. London, on the twenty-fourth',
  hold: { face: [0.14, 0, 0], size: 0.128 },
  parts: { ball: (f) => ['Shake it', 'And again', 'Once more', 'Shake it'][f.state.n % 4], base: 'Made in London. Twice' },
  sound: {
    shake: (s) => { for (let k = 0; k < 5; k += 1) s.noise({ band: 700 + 300 * (k % 2), q: 1.2, at: k * 0.11, for: 0.13, loud: 0.26, rise: 0.05 }); s.ring(1760, { at: 0.1, for: 1, loud: 0.05 }); },
    snow: (s) => { s.noise({ band: 520, to: 380, q: 0.8, for: 3.6, loud: 0.14, rise: 1 }); },
    // Bells some streets off, changes rung on five.
    bells: (s) => { const p = [784, 698, 659, 587, 523]; for (const [r, row] of [[0, [0, 1, 2, 3, 4]], [1, [1, 0, 3, 2, 4]], [2, [1, 3, 0, 4, 2]]]) row.forEach((k, i) => s.ring(p[k], { at: 0.5 + r * 1.35 + i * 0.25, for: 1.7, loud: 0.13, parts: [[0.5, 0.5], [1, 1], [1.2, 0.45], [1.5, 0.3], [2, 0.5], [2.7, 0.15]] })); },
    stop: (s) => { s.tone({ pitch: 440, to: 110, for: 0.7, loud: 0.26, rise: 0.05 }); s.tick({ at: 0.75, loud: 0.4, pitch: 1900 }); s.tone({ wave: 'square', pitch: 100, band: 300, for: 1.4, at: 0.8, loud: 0.05 }); },
    lights: (s) => { s.tone({ wave: 'sawtooth', pitch: 1500, to: 1900, band: 2300, warble: [30, 130], for: 0.6, loud: 0.12 }); for (let k = 0; k < 8; k += 1) s.tick({ at: 0.5 + k * 0.09, loud: 0.2, pitch: 1700 + 130 * k }); },
    knock: (s) => { s.tick({ loud: 0.3, pitch: 1900 }); s.ring(2349, { for: 0.8, loud: 0.12 }); },
  },
  make(f) {
    // The foot: walnut, turned, a brass band with where it is from.
    const base = group(f);
    f.put(turned([[0, 0], [0.036, 0], [0.0385, 0.0012], [0.0392, 0.0042], [0.0372, 0.0066], [0.0355, 0.0088], [0.0355, 0.0186], [0.0368, 0.0204], [0.0352, 0.0232], [0.0318, 0.0258], [0.0295, 0.0292], [0.0262, 0.031]], { sides: 96, flat: false }), wood(f, 'walnut', { coat: 0.8 }), [0, 0, 0], [0, 0, 0], base);
    f.put(turned([[0.0357, 0.0098], [0.0364, 0.0102], [0.0364, 0.0174], [0.0357, 0.0178]], { sides: 96, flat: false }), brass(f, { map: canvasTex(1400, 64, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); for (const x of [0, 0.5, 1]) words(pen, 'LONDON, 24 DECEMBER, NEARLY EVERY YEAR', w * x, h * 0.52, 27, { spread: 0.1, width: w * 0.42 }); }) }), [0, 0, 0], [0, 0, 0], base);
    f.part('base', base);
    // The street: cobbles under snow, two tall houses and a shop between, a lamp, a tree.
    const town = group(f, [0, 0.0405, 0]);
    const lit = { value: 0 }, lamp = { value: 0 };
    f.put(turned([[0, 0.0022], [0.014, 0.0016], [0.0305, -0.0002], [0.0322, -0.003], [0, -0.003]].reverse(), { sides: 48 }), f.finish({ ink: '#E4ECF6', rough: 0.85, soft: 0.8, worn: 0 }), [0, 0, 0], [0, 0, 0], town);
    const solid = [], glow = [];
    const block = (w, h, d, c, at, turn = [0, 0, 0]) => solid.push([tint(new THREE.BoxGeometry(w, h, d), c), at, turn]);
    const house = (x, z, turn, w, high, d, wall, floors, across) => {
      const c = Math.cos(turn), s = Math.sin(turn);
      const to = (a, b, q) => [x + a * c + q * s, b, z - a * s + q * c];
      block(w, high, d, wall, to(0, high / 2, 0), [0, turn, 0]);
      const roof = new THREE.CylinderGeometry(0.0006, (w / 2) * 1.5, w * 0.62, 4, 1).rotateY(Math.PI / 4).scale(1, 1, (d / w) * 1.06);
      solid.push([tint(roof, '#4A4E5A'), to(0, high + w * 0.31, 0), [0, turn, 0]]);
      solid.push([tint(new THREE.CylinderGeometry(0.0004, (w / 2) * 1.52, w * 0.6, 4, 1).rotateY(Math.PI / 4).scale(1.02, 1, (d / w) * 1.08), '#F2F6FC'), to(0, high + w * 0.345, -0.0002), [0, turn, 0]]);
      block(0.0024, 0.0072, 0.0024, '#7A4030', to(w * 0.28, high + w * 0.42, 0), [0, turn, 0]);
      block(0.003, 0.0009, 0.003, '#F4F8FE', to(w * 0.28, high + w * 0.42 + 0.0038, 0), [0, turn, 0]);
      block(w * 1.05, 0.0008, 0.0012, '#F0EADC', to(0, high - 0.001, d / 2), [0, turn, 0]);
      for (let q = 0; q < floors; q += 1) for (let i = 0; i < across; i += 1) {
        const [a, b] = [(i - (across - 1) / 2) * (w / across) * 0.92, (q + 0.62) * (high / floors)];
        const door = !q && i === 0;
        const ww = door ? 0.0028 : 0.0027, hh = door ? 0.0056 : 0.0038, yb = door ? 0.003 : b;
        block(ww + 0.0008, hh + 0.0009, 0.0005, '#F0EADC', to(a, yb, d / 2 + 0.0001), [0, turn, 0]);
        if (door) block(ww, hh, 0.0006, ['#8A1E1E', '#1E4A3A', '#1E3A6A'][Math.floor(hash(x * 900) * 3)], to(a, yb, d / 2 + 0.0002), [0, turn, 0]);
        else { glow.push([new THREE.BoxGeometry(ww, hh, 0.0006), to(a, yb, d / 2 + 0.0002), [0, turn, 0]]); block(0.0003, hh, 0.0008, '#F0EADC', to(a, yb, d / 2 + 0.0002), [0, turn, 0]); block(ww, 0.0003, 0.0008, '#F0EADC', to(a, yb + 0.0003, d / 2 + 0.0002), [0, turn, 0]); block(ww + 0.0009, 0.0005, 0.0009, '#F4F8FE', to(a, yb - hh / 2 - 0.0004, d / 2 + 0.0003), [0, turn, 0]); }
      }
    };
    house(-0.0142, -0.0082, 0.42, 0.0135, 0.0235, 0.0105, '#A85A40', 3, 3);
    house(0.0008, -0.0128, 0, 0.0128, 0.0282, 0.0105, '#C8A878', 4, 3);
    house(0.0152, -0.0072, -0.46, 0.0132, 0.0205, 0.0105, '#8A9A8E', 3, 3);
    f.put(weld(solid), f.finish({ tinted: true, rough: 0.8, worn: 0.2, soft: 0.2 }), [0, 0, 0], [0, 0, 0], town);
    // Windows: dim, lit when they are told, one with somebody in it.
    const panes = f.put(weld(glow), f.finish({ ink: '#2A3040', rough: 0.15, coat: 1, worn: 0, glow: '#FFB84A', bright: 0.12 }), [0, 0, 0], [0, 0, 0], town);
    const someone = f.put(new THREE.PlaneGeometry(0.0015, 0.0026), f.finish({ ink: '#140A06', rough: 1, worn: 0 }), [0.0008, 0.0177, -0.0068], [0, 0, 0], town);
    someone.visible = false;
    f.put(weld([[turned([[0.0014, 0], [0.0009, 0.0012], [0.0005, 0.002], [0.0004, 0.0142], [0.0007, 0.0146], [0.0004, 0.015]], { sides: 14 }), [0.0072, 0.001, 0.0092]], [turned([[0.0008, 0.0015], [0.0014, 0.0042], [0.0016, 0.0044], [0.0004, 0.0056], [0, 0.0062]], { sides: 6 }), [0.0072, 0.0148, 0.0092]], [rope([[0.0056, 0.0145, 0.0092], [0.0072, 0.0146, 0.0092], [0.0088, 0.0145, 0.0092]], 0.0002, { segs: 6, sides: 5 })]]), f.finish({ ink: '#1E2A26', rough: 0.4, coat: 0.5, worn: 0.1 }), [0, 0, 0], [0, 0, 0], town);
    const flame = f.finish({ ink: '#FFE6B0', rough: 0.3, worn: 0, glow: '#FFC46A', bright: 0.1 });
    f.put(new THREE.CylinderGeometry(0.0012, 0.0007, 0.0026, 6), flame, [0.0072, 0.0176, 0.0092], [0, 0, 0], town);
    const pool = f.halo('#FFC878', 0.03);
    pool.position.set(0.0072, 0.0178, 0.0092);
    town.add(pool);
    const tree = [];
    for (let k = 0; k < 5; k += 1) tree.push([tint(turned([[0, 0.0052 - k * 0.0004], [0.0012, 0.0036], [0.0056 - k * 0.0009, 0], [0.0036 - k * 0.0006, 0.0005], [0, 0.0006]].reverse(), { sides: 22, wave: (a, i) => (i === 2 ? 1 + 0.12 * Math.sin(a * 8 + k) : 1) }), k % 2 ? '#1E5A34' : '#246A3C'), [-0.0062, 0.0034 + k * 0.0026, 0.0088]]);
    tree.push([tint(new THREE.CylinderGeometry(0.0018, 0.0014, 0.0026, 16), '#8A3A24'), [-0.0062, 0.0024, 0.0088]]);
    f.put(weld(tree), f.finish({ tinted: true, rough: 0.7, soft: 0.4, worn: 0.1 }), [0, 0, 0], [0, 0, 0], town);
    const baubles = f.finish({ tinted: true, rough: 0.1, coat: 1, worn: 0, glow: '#000000' });
    f.put(weld(Array.from({ length: 16 }, (_, k) => { const u = k / 16, a = u * 21; return [tint(new THREE.SphereGeometry(0.00042, 8, 6), ['#F2C83A', '#D8341E', '#4A8AE8'][k % 3]), [-0.0062 + Math.cos(a) * 0.0052 * (1 - u * 0.86), 0.0044 + u * 0.0118, 0.0088 + Math.sin(a) * 0.0052 * (1 - u * 0.86)]]; }).concat([[tint(new THREE.OctahedronGeometry(0.0012), '#FFE27A'), [-0.0062, 0.0192, 0.0088]]])), baubles, [0, 0, 0], [0, 0, 0], town);
    const star = f.halo('#FFE08A', 0.008);
    star.position.set(-0.0062, 0.0192, 0.0092);
    town.add(star);
    // The snow, in the ball's own water: each flake carried by the swirl, or falling, up or down.
    const flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), f.finish({ ink: '#FFFFFF', rough: 0.5, soft: 0.9, worn: 0, glow: '#8AA0C0', bright: 0.35 }), FLAKES);
    flakes.frustumCulled = false;
    flakes.userData.unpointed = true;
    f.body.add(flakes);
    const at = new Float32Array(FLAKES * 3), size = new Float32Array(FLAKES);
    for (let k = 0; k < FLAKES; k += 1) { const a = hash(k * 3.3) * TAU, r = 0.031 * Math.sqrt(hash(k * 5.7)); at.set([Math.cos(a) * r, -0.0245, Math.sin(a) * r], k * 3); size[k] = 0.00028 + 0.0004 * hash(k * 7.1); }
    // The ball: a heavy glass, thick at its limb, a collar of brass where it sits.
    f.put(turned([[0.0268, 0.0302], [0.0286, 0.0312], [0.0286, 0.0342], [0.0272, 0.0356]], { sides: 72 }), brass(f));
    const ball = group(f, [0, Y, 0]);
    const cap = Math.acos(-0.0312 / R);
    f.put(new THREE.SphereGeometry(R, 72, 44, 0, TAU, 0, cap), own(f, `
      vec3 v = normalize(eyeOwn - vOwn), n = normalize(nOwn);
      float nv = clamp(dot(n, v), 0.0, 1.0), rim = pow(1.0 - nv, 3.2);
      vec3 q = reflect(-v, n);
      vec2 p = vec2(q.x + 0.52, q.y - 0.5);
      float window = smoothstep(0.2, 0.16, abs(p.x)) * smoothstep(0.24, 0.19, abs(p.y)) * smoothstep(0.012, 0.024, abs(p.x)) * smoothstep(0.012, 0.024, abs(p.y));
      vec3 c = vec3(0.8, 0.9, 1.0) * (rim * 0.75 + 0.02) + vec3(1.0, 0.93, 0.8) * (window * 0.5 + 0.35 * smoothstep(0.1, 0.0, length(q.xy - vec2(0.72, -0.3))));
      c += vec3(1.0, 0.75, 0.4) * uLamp * 0.1 * (1.0 - nv);
      out_ = vec4(c, 1.0);`, { uniforms: { uLamp: lamp }, add: true }), [0, 0, 0], [0, 0, 0], ball).renderOrder = 6;
    f.part('ball', ball);
    f.own = { flakes, at, size, panes, someone, flame, pool, lit, lamp, star, baubles, swirl: 0, spin: 0, m: new THREE.Matrix4(), last: new THREE.Quaternion(), now: new THREE.Quaternion(), way: 1, still: 0, want: 0 };
    f.state.n = 0;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'base') { f.say('knock'); state.says = 'It says London, twice, in case'; return; }
    if (state.busy) return;
    state.busy = true;
    f.say('shake');
    f.run('shake', 0.62, (p) => { const k = Math.sin(p * Math.PI); f.body.children.forEach(() => {}); f.spin.setFromAxisAngle(o.axis ??= new THREE.Vector3(0, 0, 1), Math.sin(p * TAU * 2.5) * 0.3 * k); o.swirl = Math.max(o.swirl, k * 1.2); }, { then: () => { state.busy = false; } });
    const n = state.n % 3;
    state.n += 1;
    state.windows = 0;
    if (n === 0) { o.way = 1; o.still = 0; o.want = 0; state.says = 'Snow. It would be, by now'; f.after(0.5, () => { f.say('snow'); f.say('bells'); }); }
    if (n === 1) { o.way = -1; o.still = 0; state.says = 'It is snowing up. Nobody in there has noticed'; f.after(0.5, () => f.say('snow')); }
    if (n === 2) { o.way = 1; state.says = 'It has stopped. All of it. Somebody has lit the lamp'; f.after(1.5, () => { f.say('stop'); f.run('still', 0.5, (p) => { o.still = p; }); f.after(0.8, () => { o.want = 1; }); f.after(7, () => { f.run('still', 1.2, (p) => { o.still = 1 - p; }); if (f.held) state.says = 'And on it goes'; }); }); }
  },
  sonic(f, part) {
    if (part === 'base') return f.spec.work(f, part);
    const { own: o, state } = f;
    f.say('lights');
    state.windows = 1;
    o.want = 1;
    state.says = 'Every window at once. Somebody is looking out';
    f.after(1.3, () => { o.someone.visible = true; o.someone.scale.x = 1; });
    f.after(4, () => f.run('curtain', 0.8, (p) => { o.someone.scale.x = Math.max(0.01, 1 - p); }, { then: () => { o.someone.visible = false; } }));
    return null;
  },
  every(f, dt) {
    const { own: o, state } = f;
    // Turned about in the hand, it stirs of itself.
    f.body.getWorldQuaternion(o.now);
    const turned_ = f.k > 0.99 ? o.now.angleTo(o.last) : 0;
    o.last.copy(o.now);
    o.swirl = Math.min(1.4, Math.max(0, o.swirl - dt * (0.34 + 0.1 * o.swirl)) + (turned_ > 0.02 ? turned_ * 0.9 : 0));
    const go = 1 - o.still;
    const { at, m, size } = o;
    for (let k = 0; k < FLAKES; k += 1) {
      let [x, y, z] = [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]];
      const s = o.swirl * (0.6 + 0.8 * hash(k));
      const h = hash(k * 11.3);
      // Round, and up the middle, and slowly down again, or up.
      const [vx, vz] = [-z * 5.2 * s + Math.sin(f.t * 1.3 + k) * 0.0022, x * 5.2 * s + Math.cos(f.t * 1.1 + k * 1.7) * 0.0022];
      const vy = s * 0.055 * Math.sin(f.t * 2 + k * 2.1) + s * 0.02 - o.way * (0.0052 + 0.0052 * h) * (1 - Math.min(1, s));
      const lies = y <= -0.0244 + 0.001 * h && o.way > 0 && s < 0.12;
      if (!lies) { x += vx * dt * go; y += vy * dt * go; z += vz * dt * go; }
      const r = Math.hypot(x, y, z), most = R * 0.94;
      if (r > most) { const q = most / r; x *= q; y *= q; z *= q; }
      const floor = -0.0246;
      if (y < floor) y = floor;
      at[k * 3] = x;
      at[k * 3 + 1] = y;
      at[k * 3 + 2] = z;
      m.makeScale(size[k], size[k], size[k]).setPosition(x, Y + y, z);
      o.flakes.setMatrixAt(k, m);
    }
    o.flakes.instanceMatrix.needsUpdate = true;
    o.lamp.value += (o.want - o.lamp.value) * Math.min(1, dt * 3);
    const flick = 1 + 0.06 * Math.sin(f.t * 17) * Math.sin(f.t * 5.3);
    o.pool.set(0.1 + 0.3 * o.lamp.value * flick, 0.01 + 0.02 * o.lamp.value);
    o.flame.uniforms.uGlow.value.set('#FFC46A').multiplyScalar(0.2 + 1.1 * o.lamp.value * flick);
    o.lit.value += ((state.windows ? 1 : 0.16 + 0.2 * o.lamp.value) - o.lit.value) * Math.min(1, dt * 2.5);
    o.panes.material.uniforms.uGlow.value.set('#FFB84A').multiplyScalar(o.lit.value * 0.62);
    o.star.set(0.45 + 0.3 * Math.sin(f.t * 2.2), 0.009);
  },
  left(f) { const { state } = f; state.busy = false; state.says = undefined; f.own.want = 0; state.windows = 0; f.own.someone.visible = false; },
  sketch(pen, x, y, s, h) {
    h.loop(x, y - s * 0.07, s * 0.27);
    h.curve([[x - s * 0.2, y + s * 0.12], [x - s * 0.27, y + s * 0.32], [x + s * 0.27, y + s * 0.32], [x + s * 0.2, y + s * 0.12]]);
    h.box(x - s * 0.13, y - s * 0.12, s * 0.11, s * 0.2);
    h.curve([[x - s * 0.15, y - s * 0.12], [x - s * 0.075, y - s * 0.21], [x, y - s * 0.12]]);
    h.box(x + s * 0.01, y - s * 0.06, s * 0.12, s * 0.14);
    h.curve([[x - s * 0.01, y - s * 0.06], [x + s * 0.07, y - s * 0.14], [x + s * 0.15, y - s * 0.06]]);
    for (let k = 0; k < 16; k += 1) h.dot(x + (hash(k * 3) - 0.5) * s * 0.4, y - s * 0.1 + (hash(k * 5) - 0.5) * s * 0.32, s * 0.007);
  },
};
