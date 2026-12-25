// A stone angel no taller than a hand, stood at the foot of the great one. It weeps into its hands while
// it is watched. Left unwatched it moves; taken to the hand, each click is a blink, and it is nearer at
// the end of every one. The fifth blink it is gone, back at its place with its face covered, as if
// nothing had been said. Whoever has found the hand mirror in the bathroom has something to show it.
import { THREE, TAU, hash, clamp, lerp, stone, silver, group, rope, turned, folded, join, heightTex } from './bits.js';
import { sheet, moulded, ball, blend } from '../kit.js';

const SAYS = ['A little stone angel. Do keep looking at it', 'You blinked', 'It was not reaching a moment ago', 'It definitely had its mouth shut', 'Do not blink again'];

// A hand at a wrist, its fingers along a direction, curled so much.
function handOf(at, way, up, curl, spread = 0.5) {
  const z = new THREE.Vector3(...way).normalize();
  const x = new THREE.Vector3().crossVectors(new THREE.Vector3(...up), z).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  const to = (a, b, c) => [at[0] + x.x * a + y.x * b + z.x * c, at[1] + x.y * a + y.y * b + z.y * c, at[2] + x.z * a + y.z * b + z.z * c];
  const pieces = [[rope([to(0, 0, -0.001), to(0, 0, 0.0022), to(0, -0.0002, 0.0046)], (u) => 0.0014 + 0.0008 * Math.sin(u * Math.PI), { segs: 4, sides: 6, flat: 0.8 })]];
  for (let k = 0; k < 5; k += 1) {
    const thumb = k === 4;
    const a = thumb ? 0.0018 : (k - 1.5) * 0.00105, w = thumb ? 0.9 : (k - 1.5) * 0.22 * spread;
    const l = thumb ? 0.0032 : 0.0046 - Math.abs(k - 1.3) * 0.0005, from = thumb ? 0.0012 : 0.0042;
    pieces.push([rope([to(a, 0, from), to(a + Math.sin(w) * l * 0.5, -curl * l * 0.2, from + l * 0.5), to(a + Math.sin(w) * l, -curl * l * 0.75, from + l * (1 - curl * 0.35))], (u) => 0.00062 * (1 - 0.35 * u), { segs: 4, sides: 5 })]);
  }
  return pieces;
}
const armOf = (s, elbow, wrist, way, up, curl, spread) => [
  [rope([[s * 0.0088, 0.0775, 0], [s * 0.0122, 0.0755, 0.0008], elbow, [lerp(elbow[0], wrist[0], 0.55), lerp(elbow[1], wrist[1], 0.55), lerp(elbow[2], wrist[2], 0.55)], wrist], (u) => lerp(0.0036, 0.0016, u ** 0.8), { segs: 10, sides: 8 })],
  ...handOf(wrist, way, up, curl, spread),
];

export default {
  id: 'art-angel',
  name: 'A very small angel',
  room: 'art',
  place: { at: [1.18, 1.35, 9.98], turn: 0.3, upright: true },
  line: (f) => f.state.says ?? (f.held ? SAYS[f.state.pose] : SAYS[0]),
  hold: { face: [0.1, 0, 0], size: 0.13 },
  sound: {
    blink: (s, n) => { s.noise({ band: 420 - n * 40, q: 1.6, for: 0.24, loud: 0.5, rise: 0.01 }); s.noise({ band: 2600, to: 900, q: 4, for: 0.16, at: 0.05, loud: 0.3 }); s.thud({ at: 0.17, loud: 0.4, pitch: 180 }); if (n > 2) s.tone({ wave: 'sawtooth', pitch: 62, to: 58, band: 260, for: 1.6, loud: 0.5, rise: 0.4, warble: [5, 3] }); },
    gone: (s) => { s.noise({ band: 900, to: 90, q: 0.8, for: 1.1, loud: 0.6, rise: 0.02 }); s.tone({ pitch: 90, to: 32, for: 1.2, loud: 0.7 }); },
    still: (s) => { s.ring(1318, { for: 1.6, loud: 0.3 }); s.noise({ band: 520, to: 200, q: 2, for: 0.7, loud: 0.4, at: 0.12 }); s.thud({ at: 0.5, loud: 0.5, pitch: 150 }); },
    creep: (s) => s.noise({ band: 700, q: 3, for: 0.35, loud: 0.12, rise: 0.05 }),
  },
  make(f) {
    const pits = heightTex(512, 512, (pen, w, h) => {
      for (let k = 0; k < 2600; k += 1) { const v = hash(k * 9.1); pen.fillStyle = v > 0.7 ? 'rgba(190,190,190,0.25)' : 'rgba(50,50,50,0.3)'; pen.beginPath(); pen.arc(hash(k * 3.1) * w, hash(k * 5.7) * h, 0.5 + 1.5 * hash(k * 7.7) ** 4, 0, TAU); pen.fill(); }
      for (let k = 0; k < 14; k += 1) { pen.strokeStyle = 'rgba(20,20,20,0.5)'; pen.lineWidth = 0.9; pen.beginPath(); let [x, y] = [hash(k * 3) * w, hash(k * 5) * h]; pen.moveTo(x, y); for (let q = 0; q < 9; q += 1) { x += (hash(k * 7 + q) - 0.5) * 26; y += 12 * hash(k + q * 3); pen.lineTo(x, y); } pen.stroke(); }
    });
    const marble = stone(f, { ink: '#94978C', height: pits, deep: 0.00022, soft: 0.12, worn: 0.85, dirt: '#33382C', rough: 0.86 });
    const g = group(f);
    f.own = { g };
    // The robe: folds that hang from the girdle and deepen to the hem, and over them the shorter overfold.
    const crease = (a, n, at) => 1 - 2 * Math.abs(Math.sin((a * n) / 2 + at));
    const fold = (a, v) => { const deep = 0.17 * clamp(1.15 - v * 1.05) ** 0.8; return 1 + deep * (0.62 * crease(a, 11, v * 0.9) + 0.38 * Math.sin(a * 19 + 1.3 - v * 2)) * (0.72 + 0.28 * Math.sin(a * 3 + 1)); };
    const over = (a, v) => 1 + (0.03 + 0.1 * (1 - v)) * (0.7 * crease(a, 13, 0.6 + v * 0.4) + 0.3 * Math.sin(a * 23));
    // The bodice, moulded: a rib cage, shoulders, the neck, cloth drawn from the shoulders to the girdle.
    const torso = (x, y, z) => {
      let d = blend(ball(x, y, z, [0, 0.0705, -0.0004], [0.0092, 0.0098, 0.0062]), ball(x, y, z, [0, 0.0605, 0], [0.0079, 0.0066, 0.0058]), 0.004);
      const ax = Math.abs(x);
      d = blend(d, ball(ax, y, z, [0.0041, 0.0702, 0.0036], [0.0034, 0.0035, 0.0031]), 0.0022);
      d = blend(d, ball(ax, y, z, [0.0088, 0.0768, -0.0004], [0.0041, 0.0037, 0.0041]), 0.0042);
      d = blend(d, ball(x, y, z, [0, 0.0815, -0.0004], [0.0066, 0.0026, 0.0036]), 0.004);
      d = blend(d, ball(x, y, z, [0, 0.0862, 0.0002], [0.0028, 0.0058, 0.0029]), 0.0024);
      const cloth = clamp((0.0792 - y) / 0.004) * clamp((y - 0.057) / 0.003);
      return d - cloth * 0.00034 * Math.sin((ax * 0.72 - y * 0.62) * 1500 + 0.8 * Math.sin(ax * 500)) - 0.0005 * clamp((0.0006 - Math.abs(y - 0.0797 + ax * 0.32)) / 0.0006) * (z > -0.003 ? 1 : 0);
    };
    const pieces = [
      [folded([[0, 0], [0.0236, 0.0002], [0.0244, 0.0022], [0.0222, 0.0075], [0.0192, 0.0165], [0.0162, 0.03], [0.0134, 0.044], [0.0098, 0.0558], [0.0076, 0.0595]], fold, { sides: 77, n: 16 }), [0, 0, 0], [0, 0, 0], [1, 1, 0.8]],
      [folded([[0.0118, 0.0448], [0.0126, 0.0444], [0.0136, 0.0452], [0.0122, 0.051], [0.0098, 0.0572], [0.0082, 0.0592]], over, { sides: 65, n: 8 }), [0, 0, 0], [0, 0, 0], [1, 1, 0.8]],
      [moulded(torso, [-0.0145, 0.0568, -0.0078], [0.0145, 0.0905, 0.0084], 28)],
      [new THREE.TorusGeometry(0.0084, 0.0008, 6, 30).rotateX(Math.PI / 2), [0, 0.0585, 0], [0, 0, 0], [1.02, 1, 0.8]],
      [new THREE.TorusGeometry(0.0084, 0.0006, 6, 30).rotateX(Math.PI / 2), [0, 0.06, 0], [0, 0, 0], [1.02, 1, 0.8]],
      [rope([[0.0012, 0.0588, 0.0068], [0.0026, 0.052, 0.0092], [0.0018, 0.042, 0.0118], [0.003, 0.033, 0.0142]], (u) => 0.0006 + 0.0004 * u, { segs: 10, sides: 6 })],
      [rope([[0.0004, 0.0588, 0.0068], [-0.0012, 0.053, 0.0092], [-0.0004, 0.046, 0.011], [-0.0018, 0.039, 0.0128]], (u) => 0.0006 + 0.0004 * u, { segs: 10, sides: 6 })],
      [turned([[0.027, 0], [0.0272, 0.002], [0.0255, 0.0034], [0, 0.0034]], { sides: 36 }), [0, -0.0034, 0]],
    ];
    // Two wings: rows of long feathers, folded close behind, the leading edge thick.
    for (const s of [-1, 1]) {
      const feather = (l, w) => sheet((u, v) => { const x = (u - 0.5) * 2; return [x * w * Math.sin(Math.PI * clamp(v * 0.9 + 0.08)) ** 0.45, -v * l, 0.0009 * (1 - x * x) + 0.0014 * v * v]; }, 2, 5);
      for (const [row, count, long, wide, y, z] of [[0, 9, 0.052, 0.0031, 0.079, -0.0118], [1, 8, 0.032, 0.0029, 0.082, -0.0108], [2, 7, 0.017, 0.0026, 0.0845, -0.0098]]) for (let k = 0; k < count; k += 1) {
        const u = k / (count - 1);
        pieces.push([feather(long * (1 - 0.32 * u), wide), [s * (0.0035 + u * 0.0155), y + 0.011 * Math.sin(u * 2.3), z - 0.002 * u - 0.0003 * k], [0.05, Math.PI + s * 0.32 * u, s * (0.04 + 0.13 * u + 0.02 * row)]]);
      }
      pieces.push([rope([[s * 0.003, 0.075, -0.0085], [s * 0.0072, 0.0845, -0.0112], [s * 0.0135, 0.0935, -0.0118], [s * 0.0192, 0.0915, -0.0122], [s * 0.0208, 0.083, -0.0128], [s * 0.0196, 0.07, -0.0136]], (u) => 0.0028 * (1 - 0.72 * u) + 0.0004, { segs: 20, sides: 8 })]);
    }
    marble.side = THREE.DoubleSide;
    marble.defines.DOUBLE_SIDED = '';
    f.put(join(pieces), marble, [0, 0, 0], [0, 0, 0], g);
    // Its head, on its own neck, moulded: sockets under a brow, blank lidded eyes, cheeks, a straight nose, a mouth.
    const headOf = (fierce, fine = 40) => {
      const rule = (x, y, z) => {
        const ax = Math.abs(x), drop = fierce ? 0.0013 : 0;
        let d = blend(ball(x, y, z, [0, 0.0010, -0.0004], [0.0053, 0.0062, 0.0060]), ball(x, y, z, [0, -0.0036 - drop, 0.0016], [0.0035, 0.0036, 0.0036]), 0.0022);
        d = blend(d, ball(ax, y, z, [0.0026, -0.0013, 0.0034], [0.0015, 0.0013, 0.0014]), 0.0015);
        d = -blend(-d, ball(ax, y, z, [0.0021, 0.0007, 0.0062], [0.0016, 0.0010, 0.0013]), 0.0007);
        d = blend(d, ball(ax, y - (fierce ? 0.42 : -0.12) * (ax - 0.002), z, [0.0021, 0.0021, 0.0050], [0.0021, 0.0005, 0.0009]), 0.0008);
        d = Math.min(d, ball(ax, y, z, [0.0021, 0.0006, 0.0044], [0.0012, fierce ? 0.0010 : 0.0008, 0.0010]));
        d = blend(d, ball(x, y, z, [0, 0.0003, 0.0056], [0.0006, 0.0021, 0.0011]), 0.0007);
        d = blend(d, ball(x, y, z, [0, -0.0012, 0.0060], [0.0009, 0.0006, 0.0008]), 0.0004);
        if (fierce) return -blend(-d, ball(x, y, z, [0, -0.0043, 0.0058], [0.0019, 0.0024, 0.0024]), 0.0005);
        d = blend(d, ball(x, y, z, [0, -0.0027, 0.0050], [0.0014, 0.00045, 0.0008]), 0.0004);
        return blend(d, ball(x, y, z, [0, -0.0037, 0.0048], [0.0011, 0.0005, 0.0008]), 0.0004);
      };
      const face = [[moulded(rule, [-0.0066, -0.0098, -0.0012], [0.0066, 0.0082, 0.0082], fine)], [new THREE.SphereGeometry(1, 16, 10), [0, 0.0010, -0.0006], [0, 0, 0], [0.0052, 0.0061, 0.0060]]];
      if (fierce) for (const [x, y, l, d] of [[-0.0010, -0.0024, 0.0017, -1], [0.0010, -0.0024, 0.0017, -1], [-0.00035, -0.0022, 0.0010, -1], [0.00035, -0.0022, 0.0010, -1], [-0.0008, -0.0062, 0.0012, 1], [0.0008, -0.0062, 0.0012, 1]]) face.push([new THREE.ConeGeometry(0.00036, l, 6), [x, y + (d * l) / 2, 0.0050], [d < 0 ? Math.PI : 0, 0, 0]]);
      for (let k = 0; k < 15; k += 1) { const a = -1.75 + (k / 14) * 3.5; face.push([rope([[Math.sin(a) * 0.0015, 0.0066, 0.002], [Math.sin(a) * 0.0052, 0.0048, Math.cos(a) * 0.0046], [Math.sin(a) * 0.0062, 0.0012, Math.cos(a) * 0.0036 - 0.0012], [Math.sin(a) * 0.0044, -0.0014, -0.0054]], (u) => 0.0009 + 0.0004 * Math.sin(u * 9 + k), { segs: 7, sides: 5 })]); }
      face.push([new THREE.SphereGeometry(0.0034, 12, 10), [0, 0.0012, -0.0068], [0, 0, 0], [1, 0.95, 0.9]], [new THREE.TorusGeometry(0.0061, 0.0005, 5, 20), [0, 0.0032, -0.0002], [Math.PI / 2 - 0.35, 0, 0], [1, 1.04, 1]]);
      return join(face);
    };
    const roughHead = headOf(false, 20);                 // behind its hands, until it lowers them
    const dark = f.finish({ ink: '#0A0806', rough: 1, worn: 0 });
    // Five ways it stands, one seen at a time.
    const POSES = [
      { head: [0.42, 0, 0], turn: 0, arms: [[[0.0165, 0.066, 0.0062], [0.0042, 0.0836, 0.0112], [-0.35, 0.92, -0.12], [0, 0.1, 1], 0.12, 0.3], [[-0.0165, 0.066, 0.0062], [-0.0042, 0.0836, 0.0112], [0.35, 0.92, -0.12], [0, 0.1, 1], 0.12, 0.3]] },
      { head: [0.02, 0.18, 0], turn: 0, arms: [[[0.0175, 0.0655, 0.004], [0.0122, 0.0765, 0.0125], [-0.1, 0.95, 0.25], [0, 0.2, 1], 0.2, 0.7], [[-0.0175, 0.065, 0.004], [-0.0118, 0.071, 0.0135], [0.1, 0.9, 0.35], [0, 0.2, 1], 0.2, 0.7]] },
      { head: [-0.08, -0.05, 0.06], turn: 0.1, arms: [[[0.0182, 0.07, 0.0052], [0.0142, 0.079, 0.0205], [0, 0.35, 1], [0, 1, -0.3], 0.35, 1], [[-0.0172, 0.0655, 0.003], [-0.0132, 0.0662, 0.0165], [0, 0.3, 1], [0, 1, -0.3], 0.5, 1]] },
      { head: [-0.1, 0, 0], fierce: true, turn: 0, arms: [[[0.019, 0.078, 0.0068], [0.0118, 0.0892, 0.0225], [-0.1, 0.35, 1], [0, 1, -0.4], 0.75, 1.5], [[-0.019, 0.0765, 0.0068], [-0.0118, 0.0862, 0.0235], [0.1, 0.35, 1], [0, 1, -0.4], 0.75, 1.5]] },
      { head: [-0.16, 0, 0], fierce: true, turn: 0, arms: [[[0.0172, 0.0815, 0.0125], [0.0072, 0.0905, 0.0285], [-0.1, 0.1, 1], [0, 1, -0.2], 0.9, 1.8], [[-0.0172, 0.0815, 0.0125], [-0.0072, 0.0905, 0.0285], [0.1, 0.1, 1], [0, 1, -0.2], 0.9, 1.8]] },
    ];
    f.own.poses = POSES.map((pose, k) => {
      const at = group(f, [0, 0, 0], [0, 0, 0], g);
      f.put(join(pose.arms.flatMap(([elbow, wrist, ...more], i) => armOf(i ? -1 : 1, elbow, wrist, ...more))), marble, [0, 0, 0], [0, 0, 0], at);
      at.userData.head = [0.0928, 0.0006 + (k > 2 ? 0.0022 : 0), pose.head, !!pose.fierce];
      at.visible = !k;
      return at;
    });
    const carvings = [];
    const heads = [roughHead, roughHead].map((one, k) => { const head = group(f, [0, 0, 0], [0, 0, 0], g); carvings.push(f.put(one, marble, [0, 0, 0], [0, 0, 0], head)); if (k) f.put(new THREE.CircleGeometry(0.0019, 20), dark, [0, -0.0043, 0.0041], [0.1, 0, 0], head).scale.y = 1.25; return head; });
    // Its two faces are carved only when it first moves, with the eye shut or turned away.
    f.own.rouse = () => { if (carvings[0].geometry === roughHead) { carvings.forEach((carved, k) => { carved.geometry = headOf(!!k); }); roughHead.dispose(); } };
    f.own.look = () => { const at = f.own.poses.find((one) => one.visible); if (!at) return; const [y, z, turn, fierce] = at.userData.head; heads.forEach((head, k) => { head.visible = !!k === fierce; head.position.set(0, y, z); head.rotation.set(...turn); }); };
    f.own.look();
    // What it is shown: the tiniest hand mirror.
    const mirror = group(f, [0.0008, 0.0705, 0.0262], [-0.35, Math.PI, 0], g);
    f.put(join([[turned([[0, 0.0012], [0.0052, 0.0011], [0.0062, 0.0016], [0.0068, 0.0008], [0.0062, 0], [0, 0]], { sides: 28 }), [0, 0, 0], [Math.PI / 2, 0, 0]], [rope([[0, -0.0062, 0.0005], [0, -0.011, 0.0005], [0, -0.0165, 0.0005]], (u) => 0.0009 + 0.0006 * Math.sin(u * 7) ** 2, { segs: 10, sides: 8 })]]), silver(f, { rough: 0.12 }), [0, 0, 0], [0, 0, 0], mirror);
    mirror.visible = false;
    f.own.mirror = mirror;
    // A blink: the whole view shut for a moment.
    const lid = { value: 0 };
    const eyelid = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, -0.999, 1.0); }', fragmentShader: 'uniform float uShut; varying vec2 vAt; void main() { float edge = 1.0 - uShut * 1.08 + 0.1 * vAt.x * vAt.x * (1.0 - uShut); gl_FragColor = vec4(0.012, 0.006, 0.004, smoothstep(edge - 0.06, edge + 0.02, abs(vAt.y))); }', uniforms: { uShut: lid }, transparent: true, depthTest: false, depthWrite: false }));
    eyelid.frustumCulled = false;
    eyelid.renderOrder = 999;
    eyelid.visible = false;
    eyelid.userData.unpointed = true;
    f.body.add(eyelid);
    f.own.shut = (v) => { lid.value = v; eyelid.visible = v > 0.01; };
    f.state.pose = 0;
    f.state.away = 0;
  },
  // In the hand it faces whoever took it, however it had turned.
  taken(f) { f.own.g.rotation.y = 0; },
  // Shut the eye, change what is there, and open it again.
  work(f) {
    const { own: o, state } = f;
    if (state.busy) return;
    state.busy = true;
    const show = (k) => { state.pose = k; o.poses.forEach((at, i) => { at.visible = i === k; }); };
    const blink = (change) => {
      f.run('shut', 0.09, (p) => o.shut(p), { then: () => { change(); f.run('shut', 0.16, (p) => o.shut(1 - p), { then: () => { state.busy = false; } }); } });
    };
    if (f.has('bath-mirror') && state.pose >= 2 && !state.still) {
      // Shown its own face it has nothing to do but be stone.
      f.say('still');
      state.still = true;
      state.says = 'It has seen itself. That is that, then';
      blink(() => { show(1); o.mirror.visible = true; });
      return;
    }
    if (state.still) { state.says = 'Quite stone. It will be all right if nobody moves the mirror'; state.busy = false; f.say('creep'); return; }
    if (state.pose === 4) {
      f.say('gone');
      blink(() => {
        show(0);
        state.says = f.has('bath-mirror') ? undefined : 'Gone. If only one had a mirror to hold up to it';
        f.drop();
        f.after(5, () => { state.says = undefined; });
      });
      return;
    }
    const next = state.pose + 1;
    f.say('blink', next);
    blink(() => { o.rouse(); show(next); o.g.scale.setScalar(1 + 0.05 * next); f.run('near', 0.01, () => {}); });
  },
  left(f) {
    f.own.shut(0);
    f.state.busy = false;
    if (!f.state.still) f.after(0.45, () => { if (!f.held) { f.own.g.scale.setScalar(1); f.own.poses.forEach((at, i) => { at.visible = !i; }); f.state.pose = 0; } });
  },
  // Where it stands it moves only while nobody has it in view: its head up, its hands down, then round to face them.
  every(f) {
    f.own.look();
    if (f.held || f.k > 0 || f.state.still) return;
    const view = f.drive.view;
    if (!view) return;
    const at = f.own.at ??= new THREE.Vector3(), way = f.own.way ??= new THREE.Vector3();
    f.root.getWorldPosition(at);
    way.setFromMatrixPosition(view.matrixWorld).sub(at);
    const far = way.length();
    const e = view.matrixWorld.elements;
    const seen = (way.x * e[8] + way.y * e[9] + way.z * e[10]) / far > 0.62;
    if (seen) { f.state.away = 0; return; }
    f.state.away += f.dt;
    if (f.state.away > 0.7 && far < 9) {
      f.state.away = -1.6;
      const k = Math.min(3, f.state.pose + 1);
      f.state.pose = k;
      f.own.rouse();
      f.own.poses.forEach((pose, i) => { pose.visible = i === k; });
      f.own.g.rotation.y = Math.atan2(f.eye.x, f.eye.z);
      f.say('creep');
    }
  },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.07, y - s * 0.12], [x - s * 0.13, y + s * 0.36], [x + s * 0.13, y + s * 0.36], [x + s * 0.07, y - s * 0.12]]);
    h.loop(x, y - s * 0.23, s * 0.07, s * 0.09);
    for (const k of [-1, 1]) { h.curve([[x + k * s * 0.06, y - s * 0.12], [x + k * s * 0.18, y - s * 0.32], [x + k * s * 0.22, y - s * 0.06], [x + k * s * 0.17, y + s * 0.18]]); h.curve([[x + k * s * 0.07, y - s * 0.1], [x + k * s * 0.12, y - s * 0.02], [x + k * s * 0.03, y - s * 0.2]]); }
    for (let k = 0; k < 4; k += 1) h.line([x - s * 0.06 + k * s * 0.04, y], [x - s * 0.08 + k * s * 0.055, y + s * 0.34], 0.9);
  },
};
