// A clay bubble pipe across a scallop dish of suds, on the bench in the bathroom's left aisle. Blown, it makes
// one bubble at a time, and there is always something in it: a goldfish that does not mind, a very small storm, a
// tea party, another bubble with somebody blowing bubbles. They pop if they are touched, each with its own note.
import { THREE, TAU, hash, clamp, lerp, smooth, silver, enamel, wax, own, group, words, rope, turned, join, heightTex, canvasTex, unpointed } from './bits.js';
import { sheet, tint } from '../kit.js';

const SAYS = ['A goldfish. It says it was like that when it got here', 'A very small storm. Mind the lightning', 'A tea party, and they have not saved you a chair', 'A bubble, with a bubble in it, with a bubble in it'];
const BOWL = [0.0405, 0.0315, -0.004];                // the pipe's mouth, where they grow

export default {
  id: 'bath-bubbles',
  name: 'A pipe that blows small worlds',
  room: 'bathroom',
  place: { at: [-2.37, 0.8, 9.0], turn: 1.35 },
  line: (f) => f.state.says ?? 'A clay pipe and a dish of suds. Go on',
  hold: { face: [0.55, 0, 0], size: 0.17, at: [0.004, 0.048, 0] },
  parts: { pipe: (f) => (f.state.n ? 'Blow another' : 'The pipe. Blow, do not suck'), bubble: 'Do not touch it. Oh, go on then', dish: 'Suds. Lavender, and something from the year nine thousand' },
  sound: {
    blow: (s) => { s.noise({ band: 500, to: 900, q: 1, for: 1.5, loud: 0.22, rise: 0.4 }); for (let k = 0; k < 9; k += 1) s.tone({ pitch: 300 + 60 * k + 120 * hash(k), to: 520 + 70 * k, at: 0.1 + k * 0.15, for: 0.09, loud: 0.12 }); s.tone({ pitch: 523, to: 880, for: 1.5, loud: 0.09, rise: 0.8 }); },
    away: (s) => s.ring(1760, { for: 1, loud: 0.09 }),
    pop: (s, n) => { s.noise({ band: 3200, q: 0.7, for: 0.045, loud: 0.5 }); s.tone({ pitch: [784, 880, 988, 1175][n], to: [1568, 1760, 1976, 2350][n], for: 0.09, loud: 0.5 }); s.ring([1568, 1760, 1976, 2349][n], { at: 0.03, for: 0.9, loud: 0.12 }); },
    fish: (s) => { for (let k = 0; k < 3; k += 1) s.tone({ pitch: 620, to: 1150, at: k * 0.16, for: 0.08, loud: 0.28 }); },
    storm: (s) => { s.noise({ band: 240, to: 90, q: 0.7, for: 1.7, loud: 0.5, rise: 0.02 }); s.noise({ band: 2800, q: 0.5, for: 0.06, loud: 0.3 }); },
    party: (s) => { s.ring(2093, { for: 0.5, loud: 0.16 }); s.ring(2349, { at: 0.2, for: 0.5, loud: 0.14 }); s.murmur({ at: 0.3, for: 1.3, loud: 0.12, pitch: 340, count: 3 }); },
    deep: (s) => { [523, 784, 1047, 1568, 2093].forEach((p, k) => s.ring(p, { at: k * 0.14, for: 1.2, loud: 0.13 / (1 + k * 0.2) })); },
    suds: (s) => { for (let k = 0; k < 12; k += 1) s.noise({ band: 4200 + 1600 * hash(k), q: 3, at: k * 0.05, for: 0.03, loud: 0.14 }); },
  },
  make(f) {
    // The dish: a silver scallop, ribbed, its lip waved.
    const dish = group(f);
    const rib = (u, v) => { const a = (u - 0.5) * 2.5, r = 0.004 + 0.052 * v, wave = Math.abs(Math.sin((u * 13 * Math.PI))); return [Math.sin(a) * r * 1.06, 0.0025 + 0.0155 * v * v + 0.0022 * wave * v, -Math.cos(a) * r + 0.022 - 0.0015 * wave * v]; };
    const shell = sheet(rib, 78, 10);
    f.put(shell, silver(f, { side: THREE.DoubleSide, worn: 0.5 }), [0, 0, 0], [0, 0, 0], dish);
    f.put(join([[turned([[0, 0], [0.0095, 0], [0.0102, 0.0012], [0.0074, 0.0026], [0.0068, 0.0048], [0, 0.005]], { sides: 28 }), [0, 0, -0.004]], [rope([[-0.0065, 0.004, 0.0215], [-0.009, 0.0062, 0.028], [0, 0.0072, 0.0315], [0.009, 0.0062, 0.028], [0.0065, 0.004, 0.0215]], 0.0015, { segs: 18, sides: 8 })]]), silver(f), [0, 0, 0], [0, 0, 0], dish);
    // The suds in it: many small bubbles, each a cap of light.
    const foam = [];
    for (let k = 0; k < 66; k += 1) { const a = (hash(k * 3.1) - 0.5) * 2.1, r = 0.004 + 0.04 * Math.sqrt(hash(k * 5.7)), s = 0.0014 + 0.0036 * hash(k * 7.9) ** 2; foam.push([new THREE.SphereGeometry(s * 1.12, 8, 6), [Math.sin(a) * r, 0.0085 + 0.0065 * (r / 0.045) + 0.004 * hash(k * 11) * (1 - r / 0.05), -Math.cos(a) * r + 0.022]]); }
    const suds = f.put(join(foam), f.finish({ ink: '#DCE8EE', rough: 0.05, coat: 1, soft: 0.6, worn: 0, alpha: 0.42 }), [0, 0, 0], [0, 0, 0], dish);
    f.part('dish', dish);
    // The pipe: white clay, its bowl turned, a long bent stem, a ring of red wax at the lip.
    const pipe = group(f);
    const clay = f.finish({ ink: '#F0E8DA', rough: 0.72, worn: 0.55, dirt: '#9A7A54', soft: 0.3 });
    f.put(join([[turned([[0, -0.0235], [0.0042, -0.0225], [0.0072, -0.0185], [0.0094, -0.0115], [0.0098, -0.005], [0.0092, -0.0006], [0.0084, 0], [0.0076, -0.0008], [0.0078, -0.006], [0.0058, -0.0155], [0, -0.018]], { sides: 34 }), BOWL], [rope([[BOWL[0] - 0.002, BOWL[1] - 0.019, BOWL[2]], [BOWL[0] - 0.02, BOWL[1] - 0.0225, BOWL[2] + 0.002], [-0.02, 0.0198, 0.004], [-0.058, 0.0205, 0.0085], [-0.0835, 0.0235, 0.012]], (u) => 0.0034 - 0.0014 * u, { segs: 32, sides: 10 })], [turned([[0.0026, 0], [0.0052, 0.0008], [0.0026, 0.0016]], { sides: 14 }), [BOWL[0] - 0.001, BOWL[1] - 0.0275, BOWL[2]]]]), clay, [0, 0, 0], [0, 0, 0], pipe);
    f.put(rope([[-0.07, 0.022, 0.01], [-0.0772, 0.0228, 0.011], [-0.0838, 0.0236, 0.0121]], 0.0025, { segs: 8, sides: 10 }), wax(f, '#A8241C', { coat: 0.8 }), [0, 0, 0], [0, 0, 0], pipe);
    f.part('pipe', pipe, 0.002);
    // The bubble: a film whose colours run down it, thin at the top; bright where it bends away.
    const u = { uThick: { value: 0.5 }, uGone: { value: 0 }, uIn: { value: 0 } };
    const film = (side, dim = 1) => own(f, `
      vec3 v = normalize(eyeOwn - vOwn), n = normalize(nOwn) * ${side === THREE.BackSide ? '-1.0' : '1.0'};
      float nv = clamp(dot(n, v), 0.0, 1.0);
      float flow = fbm(vec2(atan(n.x, n.z) * 1.3 + uTime * 0.07, n.y * 2.2 - uTime * 0.11) + fbm(n.xy * 2.0 + uTime * 0.05) * 1.6);
      float path = (uThick + 0.5 * flow + 0.35 * (1.0 - n.y)) * mix(0.55, 1.0, nv) * 9.0;
      vec3 hue = mix(vec3(0.62, 0.72, 0.78), 0.5 + 0.5 * cos(path + vec3(0.0, 2.1, 4.2)), 0.55);
      float rim = pow(1.0 - nv, 2.6);
      float shine = smoothstep(0.05, 0.0, abs(n.x + 0.42)) * smoothstep(0.24, 0.0, abs(n.y - 0.5)) + 0.6 * smoothstep(0.16, 0.0, length(n.xy - vec2(0.5, -0.52)));
      float hole = smoothstep(uGone - 0.02, uGone + 0.05, 1.0 - n.y * 0.5 - 0.5 + fbm(n.xz * 6.0) * 0.1);
      out_ = vec4((hue * (0.07 + 0.72 * rim) + vec3(1.0, 0.98, 0.92) * shine * ${side === THREE.BackSide ? '0.3' : '0.95'}) * ${dim.toFixed(2)}, hole);`, { uniforms: u, add: true, side, raw: true });
    suds.material = film(THREE.FrontSide, 0.85);
    const bubble = group(f, BOWL);
    bubble.scale.setScalar(0.001);
    const ball = new THREE.SphereGeometry(1, 24, 16);
    const back = f.put(ball, film(THREE.BackSide), [0, 0, 0], [0, 0, 0], bubble), front = f.put(ball, film(THREE.FrontSide), [0, 0, 0], [0, 0, 0], bubble);
    back.renderOrder = 1;
    front.renderOrder = 5;
    f.part('bubble', bubble, 0.004);
    bubble.visible = false;
    // What is in them, each made to live in a ball one across.
    const inside = [0, 1, 2, 3].map(() => { const g = group(f, [0, 0, 0], [0, 0, 0], bubble); g.visible = false; return g; });
    {
      const fish = group(f, [0, 0, 0], [0, 0, 0], inside[0]);
      const scale = wax(f, '#FFFFFF', { tinted: true, coat: 1, rough: 0.25 });
      f.put(join([[tint(new THREE.SphereGeometry(1, 18, 12), '#F0701A'), [0, 0, 0], [0, 0, 0], [0.32, 0.21, 0.15]], ...[-1, 1].flatMap((s) => [[tint(new THREE.SphereGeometry(0.036, 10, 8), '#FFF8E8'), [0.2, 0.06, s * 0.118]], [tint(new THREE.SphereGeometry(0.02, 8, 6), '#140C08'), [0.212, 0.064, s * 0.142]]]), [tint(new THREE.SphereGeometry(1, 10, 8), '#FFC46A'), [0.02, -0.12, 0], [0, 0, 0], [0.2, 0.09, 0.1]]]), scale, [0, 0, 0], [0, 0, 0], fish);
      const veil = f.finish({ ink: '#FF9A3A', rough: 0.3, coat: 0.5, soft: 0.9, worn: 0, side: THREE.DoubleSide });
      const tail = group(f, [-0.27, 0, 0], [0, 0, 0], fish);
      f.put(join([1, -1].map((s) => [sheet((a, b) => [-0.33 * b * (1 - 0.18 * a), s * (0.03 + 0.26 * a * b), 0.03 * Math.sin(a * 7 + b * 4) * b], 8, 8)])), veil, [0, 0, 0], [0, 0, 0], tail);
      f.put(join([[sheet((a, b) => [0.12 - 0.34 * a, 0.17 + 0.15 * b * Math.sin(a * Math.PI) ** 0.6, 0.02 * Math.sin(a * 9) * b], 10, 4)], ...[-1, 1].map((s) => [sheet((a, b) => [0.08 - 0.16 * b, -0.06 - 0.08 * a * b, s * (0.13 + 0.12 * b)], 5, 5)])]), veil, [0, 0, 0], [0, 0, 0], fish);
      inside[0].userData.stir = (t) => { fish.position.set(Math.sin(t * 0.9) * 0.18, Math.sin(t * 1.3) * 0.1, Math.cos(t * 0.9) * 0.2); fish.rotation.set(0, Math.atan2(Math.sin(t * 0.9) * 0.2, Math.cos(t * 0.9) * 0.18) , Math.sin(t * 1.3 + 1) * 0.12); tail.rotation.y = Math.sin(t * 7) * 0.5; };
    }
    {
      const cloud = [];
      for (let k = 0; k < 20; k += 1) cloud.push([new THREE.SphereGeometry(0.13 + 0.12 * hash(k), 10, 8), [(hash(k * 3) - 0.5) * 0.95, 0.28 + 0.16 * hash(k * 5), (hash(k * 7) - 0.5) * 0.6]]);
      const puff = f.finish({ ink: '#5A6478', rough: 0.95, soft: 0.8, worn: 0, glow: '#A8C8FF', bright: 0 });
      f.put(join(cloud), puff, [0, 0, 0], [0, 0, 0], inside[1]);
      const bolts = [0, 1, 2].map((q) => { const pts = Array.from({ length: 7 }, (_, i) => [(q - 1) * 0.24 + (i ? 0.16 * (hash(q * 9 + i) - 0.5) : 0), 0.24 - i * 0.115, 0.1 * (hash(q * 5 + i) - 0.5)]); const g = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0); return f.put(new THREE.TubeGeometry(g, 24, 0.012, 6), f.finish({ ink: '#FFFFFF', glow: '#CFE4FF', bright: 2.4, worn: 0 }), [0, 0, 0], [0, 0, 0], inside[1]); });
      f.put(join([[turned([[0, 0.05], [0.4, 0.035], [0.62, 0], [0.5, -0.02], [0, -0.06]], { sides: 28 }), [0, -0.52, 0]]]), f.finish({ ink: '#1E4A5A', rough: 0.08, coat: 1, worn: 0 }), [0, 0, 0], [0, 0, 0], inside[1]);
      const rain = f.put(join(Array.from({ length: 60 }, (_, k) => [new THREE.CylinderGeometry(0.0045, 0.0045, 0.09, 4), [(hash(k * 3) - 0.5) * 0.9, hash(k * 5) * 0.7 - 0.46, (hash(k * 9) - 0.5) * 0.5]])), f.finish({ ink: '#BFD8EE', rough: 0.2, coat: 1, worn: 0, glow: '#6A90B0', bright: 0.2 }), [0, 0, 0], [0, 0, 0], inside[1]);
      inside[1].userData.stir = (t) => { const beat = t % 2.6; bolts.forEach((b, q) => { b.visible = beat < 0.16 && Math.floor(t / 2.6) % 3 === q && Math.sin(t * 90) > -0.4; }); puff.uniforms.uGlow.value.set('#A8C8FF').multiplyScalar(beat < 0.35 ? (1 - beat / 0.35) * 0.9 : 0); rain.position.y = -((t * 1.5) % 0.18); };
    }
    {
      const wood = f.finish({ ink: '#7A4A28', rough: 0.5, coat: 0.4, worn: 0.2 }), white = enamel(f, '#F6F0E2', { worn: 0.05 });
      f.put(join([[turned([[0, 0], [0.42, 0], [0.44, -0.02], [0.4, -0.04], [0.06, -0.05], [0.05, -0.28], [0.16, -0.32], [0, -0.32]].reverse(), { sides: 32 }), [0, -0.12, 0]]]), wood, [0, 0, 0], [0, 0, 0], inside[2]);
      f.put(turned([[0, 0.006], [0.45, 0.004], [0.47, -0.03], [0.46, -0.11], [0.455, -0.11]].reverse(), { sides: 52, wave: (a, i) => (i < 2 ? 1 + 0.03 * Math.sin(a * 14) : 1) }), f.finish({ ink: '#E8E4F2', rough: 0.9, soft: 0.6, worn: 0.1, side: THREE.DoubleSide }), [0, -0.11, 0], [0, 0, 0], inside[2]);
      const cup = () => turned([[0, 0], [0.03, 0.002], [0.05, 0.03], [0.062, 0.07], [0.056, 0.07], [0.044, 0.03], [0, 0.014]], { sides: 16 });
      const set = [[turned([[0, 0], [0.07, 0], [0.105, 0.03], [0.11, 0.08], [0.075, 0.125], [0.03, 0.14], [0.018, 0.165], [0, 0.168]], { sides: 24 }), [0, -0.1, 0]], [rope([[0.09, -0.05, 0], [0.15, -0.03, 0], [0.18, 0.04, 0]], (u) => 0.02 - 0.01 * u, { segs: 8, sides: 6 })], [rope([[-0.09, 0.005, 0], [-0.17, 0.01, 0], [-0.17, -0.06, 0], [-0.1, -0.07, 0]], 0.01, { segs: 12, sides: 7 })]];
      for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU + 0.3; set.push([cup(), [Math.cos(a) * 0.3, -0.1, Math.sin(a) * 0.3]], [turned([[0, 0], [0.07, 0.004], [0.08, 0.012], [0, 0.005]], { sides: 18 }), [Math.cos(a) * 0.3, -0.104, Math.sin(a) * 0.3]]); }
      f.put(join(set), white, [0, 0, 0], [0, 0, 0], inside[2]);
      const chair = () => join([[new THREE.BoxGeometry(0.17, 0.02, 0.16), [0, 0, 0]], [new THREE.BoxGeometry(0.17, 0.2, 0.018), [0, 0.13, 0.08]], ...[-1, 1].flatMap((x) => [-1, 1].map((z) => [new THREE.CylinderGeometry(0.01, 0.008, 0.18, 8), [x * 0.07, -0.09, z * 0.065]]))]);
      f.put(join(Array.from({ length: 5 }, (_, k) => { const a = (k / 5) * TAU + 0.3; return [chair(), [Math.cos(a) * 0.62, -0.26, Math.sin(a) * 0.62], [0, Math.PI / 2 - a, 0]]; })), wood, [0, 0, 0], [0, 0, 0], inside[2]);
      const guests = f.put(join(Array.from({ length: 5 }, (_, k) => { const a = (k / 5) * TAU + 0.3; const c = ['#C8462A', '#2A6A9A', '#D8A83A', '#5A8A4A', '#8A4A8A'][k]; return [[tint(turned([[0, 0], [0.075, 0], [0.07, 0.12], [0.04, 0.2], [0, 0.21]], { sides: 12 }), c), [Math.cos(a) * 0.6, -0.25, Math.sin(a) * 0.6]], [tint(new THREE.SphereGeometry(0.055, 12, 8), '#EEC8A6'), [Math.cos(a) * 0.59, 0.0, Math.sin(a) * 0.59]], [tint(turned([[0.075, 0], [0.04, 0.006], [0.036, 0.05], [0, 0.056]], { sides: 12 }), k % 2 ? '#2A2220' : c), [Math.cos(a) * 0.59, 0.034, Math.sin(a) * 0.59]]]; }).flat()), f.finish({ tinted: true, rough: 0.7, worn: 0.05, soft: 0.4 }), [0, 0, 0], [0, 0, 0], inside[2]);
      inside[2].userData.stir = (t) => { inside[2].rotation.y = t * 0.35; guests.position.y = Math.abs(Math.sin(t * 3.4)) * 0.012; };
    }
    {
      // A bubble in a bubble in a bubble: the same film, smaller and smaller, the last with a spark in it.
      let at = inside[3];
      const [far, near] = [film(THREE.BackSide, 0.12), film(THREE.FrontSide, 0.22)];
      const nest = [];
      for (let k = 0; k < 4; k += 1) { const g = group(f, [0, 0, 0], [0, 0, 0], at); g.scale.setScalar(0.58); f.put(ball, far, [0, 0, 0], [0, 0, 0], g).renderOrder = 2; f.put(ball, near, [0, 0, 0], [0, 0, 0], g).renderOrder = 4; nest.push(g); at = g; }
      const spark = f.halo('#FFE6B0', 0.012);
      at.add(spark);
      inside[3].userData.stir = (t) => { nest.forEach((g, k) => g.position.set(Math.sin(t * (0.9 + k * 0.3) + k) * 0.32, Math.cos(t * (0.7 + k * 0.25) + k * 2) * 0.26, Math.sin(t * 0.8 + k * 3) * 0.2)); spark.set(0.8 + 0.2 * Math.sin(t * 6)); };
    }
    // Drops, when one goes.
    const drops = f.put(join(Array.from({ length: 26 }, (_, k) => { const a = hash(k * 3) * TAU, b = hash(k * 5) * 2 - 1, r = Math.sqrt(1 - b * b); return [new THREE.SphereGeometry(0.02 + 0.03 * hash(k * 7), 8, 6), [Math.cos(a) * r, b, Math.sin(a) * r]]; })), f.finish({ ink: '#E8F6FF', rough: 0.05, coat: 1, worn: 0, glow: '#8AB0C8', bright: 0.2 }), [0, 0, 0], [0, 0, 0], f.body);
    drops.visible = false;
    drops.scale.setScalar(0.01);
    drops.userData.unpointed = true;
    f.own = { bubble, inside, u, suds, drops, size: 0, at: new THREE.Vector3(...BOWL) };
    f.state.n = 0;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (part === 'dish') { f.say('suds'); f.run('suds', 0.6, (p) => { o.suds.scale.set(1, 1 + 0.35 * Math.sin(p * Math.PI), 1); }); return; }
    if (state.busy) return;
    if (state.full && (part === 'bubble' || !part)) return f.own.pop();
    if (state.full) f.own.pop();
    state.busy = true;
    const kind = state.n % 4;
    state.n += 1;
    f.say('blow');
    f.forget('pop');
    o.inside.forEach((g, k) => { g.visible = k === kind; });
    o.bubble.visible = true;
    o.u.uGone.value = 0;
    o.drops.visible = false;
    o.at.set(...BOWL);
    f.run('blow', 1.7, (p) => { o.size = 0.004 + 0.027 * p; o.at.set(BOWL[0], BOWL[1] + o.size * 0.93, BOWL[2]); o.wobble = 0.09 * p; o.inside[kind].scale.setScalar(0.74 * smooth(clamp(p * 1.4 - 0.4)) + 0.001); }, { then: () => {
      state.full = true;
      state.kind = kind;
      state.born = f.t;
      state.busy = false;
      state.says = SAYS[kind];
      f.say('away');
      f.after(0.4, () => f.say(['fish', 'storm', 'party', 'deep'][kind]));
      f.run('rise', 5, (p) => { o.at.set(lerp(BOWL[0], 0.002, p), BOWL[1] + 0.029 + 0.031 * p, lerp(BOWL[2], 0.006, p)); });
    } });
    return null;
  },
  every(f) {
    const { own: o, state } = f;
    o.pop ??= () => {
      f.say('pop', state.kind);
      f.forget('rise');
      state.full = false;
      state.says = 'Pop. There are plenty more in the dish';
      o.inside.forEach((g) => { g.visible = false; });
      o.drops.position.copy(o.at);
      o.drops.visible = true;
      f.run('pop', 0.5, (p) => { o.u.uGone.value = p * 3.2; if (p > 0.35) o.bubble.visible = false; o.drops.scale.setScalar(o.size * (1 + 0.55 * p)); o.drops.position.y = o.at.y - 0.05 * p * p; }, { then: () => { o.drops.visible = false; o.bubble.visible = false; } });
    };
    if (!o.bubble.visible) return;
    const w = (o.wobble ?? 0.05) * (state.full ? 0.45 : 1);
    o.bubble.position.copy(o.at).add(o.sway ??= new THREE.Vector3());
    o.sway.set(Math.sin(f.t * 0.8) * 0.004, Math.sin(f.t * 1.15) * 0.0035, Math.cos(f.t * 0.7) * 0.003).multiplyScalar(state.full ? 1 : 0);
    o.bubble.scale.set(o.size * (1 + w * Math.sin(f.t * 5.1)), o.size * (1 + w * Math.sin(f.t * 5.1 + 2.1)), o.size * (1 + w * Math.sin(f.t * 5.1 + 4.2)));
    o.inside.forEach((g) => { if (g.visible) g.userData.stir(f.t); });
    // Nothing lasts for ever.
    if (state.full && f.t - state.born > 26) o.pop();
  },
  left(f) { const { own: o, state } = f; if (state.busy) f.stop('blow'); if (state.full) o.pop(); state.n = state.n || 0; state.says = undefined; },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.38, y + s * 0.2], [x - s * 0.1, y + s * 0.22], [x + s * 0.1, y + s * 0.22], [x + s * 0.12, y + s * 0.02]]);
    h.curve([[x + s * 0.12, y + s * 0.02], [x + s * 0.13, y + s * 0.2], [x + s * 0.26, y + s * 0.2], [x + s * 0.27, y + s * 0.02], [x + s * 0.12, y + s * 0.02]]);
    h.loop(x + s * 0.17, y - s * 0.18, s * 0.17);
    h.loop(x + s * 0.17, y - s * 0.17, s * 0.07, s * 0.04);
    h.loop(x - s * 0.2, y - s * 0.12, s * 0.07);
    h.loop(x - s * 0.06, y - s * 0.28, s * 0.045);
    h.curve([[x + s * 0.07, y - s * 0.24], [x + s * 0.09, y - s * 0.29], [x + s * 0.14, y - s * 0.32]], 1);
  },
};
