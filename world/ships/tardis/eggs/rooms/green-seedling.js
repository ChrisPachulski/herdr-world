// A seedling in a pot on the potting bench, with a label nobody has filled in, and a copper can beside it no bigger
// than an egg. Watered it grows a leaf. Watered again it grows two more and a bud, and leans toward whoever is looking. The third
// watering it opens, clears its throat, and sings. Then it goes to seed, and the seeds go looking for somewhere;
// one of them always comes back to the pot.
import { THREE, TAU, hash, clamp, lerp, smooth, copper, brass, wood, group, words, rope, turned, folded, weld, heightTex, canvasTex, SERIF, unpointed } from './bits.js';
import { sheet, tint, burn } from '../kit.js';

const SAYS = ['A seedling. Nobody has written what it is', 'It would like some water', 'It has seen you', 'It is thinking about flowering', 'It is an alto', 'It has gone to seed. They grow up so fast', 'And again'];
const TUNE = [[392, 0, 0.42], [494, 0.44, 0.42], [587, 0.88, 0.62], [523, 1.54, 0.3], [494, 1.86, 0.3], [440, 2.18, 0.56], [494, 2.78, 0.3], [587, 3.1, 0.3], [784, 3.44, 1.3]];

export default {
  id: 'green-seedling',
  name: 'A seedling that sings when it is ready',
  room: 'greenhouse',
  place: { at: [4.41, -3.6, 11.51], turn: -1.35 },
  light: { level: 1.35 },
  line: (f) => f.state.says ?? SAYS[0],
  hold: { face: [0.2, 0, 0], size: 0.205, at: [0.012, 0.085, 0] },
  parts: { can: 'The watering can', plant: (f) => (f.state.age >= 3 ? 'Take a bow' : 'Tickle it') },
  sound: {
    pour: (s) => { s.noise({ band: 2600, to: 1800, q: 1.4, for: 1.1, loud: 0.2, rise: 0.12 }); for (let k = 0; k < 16; k += 1) s.tone({ pitch: 700 + 900 * hash(k), to: 1200 + 900 * hash(k * 3), at: 0.08 + k * 0.065, for: 0.05, loud: 0.09 }); },
    grow: (s) => { s.tone({ wave: 'triangle', pitch: 196, to: 392, for: 1.3, loud: 0.2, rise: 0.4 }); for (let k = 0; k < 12; k += 1) s.noise({ band: 900 + 90 * k, q: 6, at: k * 0.1, for: 0.06, loud: 0.12 }); s.ring(1175, { at: 1.3, for: 0.8, loud: 0.1 }); },
    // A small voice, open-mouthed, with a wobble to it.
    sing: (s) => { s.tone({ pitch: 700, to: 500, band: 900, wave: 'sawtooth', q: 4, for: 0.12, loud: 0.12 }); s.tone({ pitch: 600, to: 480, band: 900, wave: 'sawtooth', q: 4, at: 0.2, for: 0.12, loud: 0.12 }); for (const [p, at, long] of TUNE) { s.tone({ wave: 'sawtooth', pitch: p, band: 880, q: 4.5, at: at + 0.6, for: long, rise: 0.05, loud: 0.42, warble: [5.6, p * 0.012] }); s.tone({ wave: 'sawtooth', pitch: p, band: 1350, q: 7, at: at + 0.6, for: long, rise: 0.05, loud: 0.2, warble: [5.6, p * 0.012] }); s.tone({ pitch: p / 2, at: at + 0.6, for: long, rise: 0.05, loud: 0.1 }); } },
    giggle: (s) => { for (let k = 0; k < 4; k += 1) s.tone({ wave: 'triangle', pitch: 880 + 90 * (k % 2), to: 1100, at: k * 0.1, for: 0.07, loud: 0.2 }); },
    seed: (s) => { s.noise({ band: 1500, to: 3800, q: 1, for: 1.4, loud: 0.22, rise: 0.5 }); for (let k = 0; k < 8; k += 1) s.ring(1568 + 200 * k, { at: 0.2 + k * 0.12, for: 0.7, loud: 0.06 }); },
  },
  make(f) {
    // The pot, thrown, thick at its rim, limed and mossed; its saucer; the earth.
    const clay = f.finish({ ink: '#B8623A', rough: 0.9, worn: 0.95, dirt: '#C8BCA0', height: heightTex(128, 256, (pen, w, h) => { for (let k = 0; k < 60; k += 1) { pen.fillStyle = k % 2 ? 'rgba(170,170,170,0.35)' : 'rgba(80,80,80,0.35)'; pen.fillRect(0, hash(k * 3) * h, w, 1 + 3 * hash(k)); } }), deep: 0.0006 });
    f.put(weld([[turned([[0, 0.0032], [0.0155, 0.0032], [0.016, 0.004], [0.0212, 0.0325], [0.0212, 0.0335], [0.0242, 0.0342], [0.0252, 0.0365], [0.0254, 0.0435], [0.0246, 0.0452], [0.0228, 0.0452], [0.0222, 0.042], [0, 0.0415]], { sides: 72, flat: false })], [turned([[0, 0], [0.0205, 0], [0.0232, 0.0012], [0.0268, 0.0062], [0.0262, 0.0072], [0.0248, 0.0068], [0.0218, 0.0032], [0, 0.0028]], { sides: 64, flat: false })]]), clay);
    const crumbs = [[turned([[0, 0.0412], [0.012, 0.0408], [0.0226, 0.0392]].reverse(), { sides: 40 })]];
    for (let k = 0; k < 70; k += 1) { const a = hash(k * 3) * TAU, r = 0.0212 * Math.sqrt(hash(k * 5)); crumbs.push([new THREE.IcosahedronGeometry(0.0007 + 0.0016 * hash(k * 7) ** 2, 0), [Math.cos(a) * r, 0.0405, Math.sin(a) * r], [k, k * 2, 0]]); }
    const earth = f.finish({ ink: '#3A2618', rough: 0.95, worn: 0.4 });
    f.put(weld(crumbs), earth);
    // The label: a lolly stick, blank but for a question.
    const label = group(f, [-0.0135, 0.0405, 0.0095], [-0.12, 0.35, 0.12]);
    f.put(slab2(0.0085, 0.046, 0.0011), f.finish({ rough: 0.8, worn: 0.35, map: canvasTex(128, 640, (pen, w, h) => { pen.fillStyle = '#E2C898'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 40; k += 1) { pen.fillStyle = 'rgba(150,104,50,0.2)'; pen.fillRect(hash(k) * w, 0, 1.5, h); } pen.save(); pen.translate(w / 2, h * 0.3); pen.rotate(Math.PI / 2); words(pen, 'ask it?', 0, 4, 62, { style: 'italic 600', color: '#24305A' }); pen.restore(); }) }), [0, 0.0135, 0], [0, 0, 0], label);

    // The plant: one stem that is bent again as it grows; leaves on it, a bud, a flower with a face, and its clock.
    const green = f.finish({ ink: '#6E9A3A', rough: 0.45, coat: 0.35, soft: 0.6, worn: 0.1 });
    const plant = group(f, [0, 0.0405, 0]);
    const S = 36, K = 12;
    const stem = f.put(sheet(() => [0, 0, 0], K, S), green, [0, 0, 0], [0, 0, 0], plant);
    const veined = canvasTex(256, 512, (pen, w, h) => { const g = pen.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#5E8A2E'); g.addColorStop(0.5, '#8AB84A'); g.addColorStop(1, '#5E8A2E'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); pen.strokeStyle = 'rgba(214,236,150,0.75)'; pen.lineWidth = 5; pen.beginPath(); pen.moveTo(w / 2, 0); pen.lineTo(w / 2, h); pen.stroke(); pen.lineWidth = 2; for (let k = 0; k < 12; k += 1) for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(w / 2, k * 44 + 20); pen.quadraticCurveTo(w / 2 + s * 60, k * 44 - 4, w / 2 + s * 128, k * 44 - 50); pen.stroke(); } });
    const leafM = f.finish({ map: veined, rough: 0.4, coat: 0.4, soft: 0.8, worn: 0.1, side: THREE.DoubleSide });
    const leaf = (l, w) => sheet((u, v) => { const x = (u - 0.5) * 2, wide = w * Math.sin(Math.PI * clamp(v * 0.94 + 0.03)) ** 0.8 * (1 + 0.05 * Math.sin(v * 40)); return [x * wide, v * l * 0.55 - v * v * l * 0.42 + Math.abs(x) * wide * 0.4, v * l]; }, 8, 18);
    const leaves = [[0.16, 0.4, 0.024, 0.0066, 0], [0.18, 0.4 + Math.PI, 0.022, 0.0062, 0], [0.42, 1.9, 0.032, 0.0092, 1], [0.55, 4.9, 0.03, 0.0086, 1], [0.7, 3.3, 0.024, 0.0068, 2]].map(([at, turn, l, w, age]) => { const g = group(f, [0, 0, 0], [0, turn, 0], plant); f.put(leaf(l, w), leafM, [0, 0, 0.0008], [0, 0, 0], g); g.scale.setScalar(0.001); return { g, at, age }; });
    const head = group(f, [0, 0, 0], [0, 0, 0], plant);
    // Petals in two rows round a disc with a face on it.
    const petalM = f.finish({ rough: 0.4, soft: 0.8, coat: 0.3, worn: 0.05, side: THREE.DoubleSide, map: canvasTex(128, 256, (pen, w, h) => { const g = pen.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#F6E27A'); g.addColorStop(0.35, '#F07A5A'); g.addColorStop(1, '#D8386A'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); pen.strokeStyle = 'rgba(255,220,190,0.4)'; for (let k = 0; k < 9; k += 1) { pen.beginPath(); pen.moveTo(w / 2, h); pen.lineTo((k + 0.5) * (w / 9), 0); pen.stroke(); } }) });
    const petals = [0, 1].flatMap((row) => Array.from({ length: 9 }, (_, k) => { const g = group(f, [0, 0, 0], [0, 0, ((k + row * 0.5) / 9) * TAU], head); const hinge = group(f, [0, 0.0052, row * -0.0008], [0, 0, 0], g); f.put(sheet((u, v) => { const x = (u - 0.5) * 2, w = (row ? 0.0052 : 0.0046) * Math.sin(Math.PI * clamp(v * 0.86 + 0.12)) ** 0.7; return [x * w, v * (row ? 0.0195 : 0.0165), 0.0016 * x * x + 0.003 * v * v]; }, 5, 10), petalM, [0, 0, 0], [0, 0, 0], hinge); return { hinge, row }; }));
    const disc = group(f, [0, 0, 0], [0, 0, 0], head);
    const florets = [[new THREE.SphereGeometry(1, 34, 22), [0, 0, 0.0006], [0, 0, 0], [0.0078, 0.0078, 0.0042]]];
    f.put(weld(florets), f.finish({ ink: '#F2C84A', rough: 0.8, soft: 0.6, worn: 0.3, dirt: '#A85A1A', height: heightTex(256, 256, (pen, w) => { for (let k = 0; k < 420; k += 1) { const a = k * 2.39996, r = Math.sqrt(k / 420) * w * 0.5; pen.fillStyle = '#F4F4F4'; pen.beginPath(); pen.arc(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 3.4, 0, TAU); pen.fill(); } }), deep: 0.0004 }), [0, 0, 0], [0, 0, 0], disc);
    const dark = f.finish({ ink: '#2A140A', rough: 0.2, coat: 1, worn: 0 }), pink = f.finish({ ink: '#8A1E2A', rough: 0.3, coat: 0.8, worn: 0 });
    const eyes = [-1, 1].map((s) => f.put(new THREE.SphereGeometry(0.0011, 16, 12), dark, [s * 0.0027, 0.0018, 0.0043], [0, 0, 0], disc));
    const mouth = f.put(new THREE.SphereGeometry(1, 20, 14), pink, [0, -0.0021, 0.0043], [0, 0, 0], disc);
    mouth.scale.set(0.0016, 0.0004, 0.0006);
    const sepals = f.put(weld(Array.from({ length: 6 }, (_, k) => { const m = new THREE.Object3D(); m.rotation.z = (k / 6) * TAU; m.updateMatrix(); return [sheet((u, v) => { const x = (u - 0.5) * 2; return [x * 0.0036 * Math.sin(Math.PI * clamp(v * 0.9 + 0.1)) ** 0.7, v * 0.0098, -0.0022 + v * v * 0.0008]; }, 4, 7).applyMatrix4(m.matrix)]; })), Object.assign(f.finish({ ink: '#5E8A2E', rough: 0.5, soft: 0.5, worn: 0.1, side: THREE.DoubleSide })), [0, 0, 0], [0, 0, 0], head);
    // The clock of seeds, and the seeds as they go.
    const clock = group(f, [0, 0, 0.001], [0, 0, 0], head);
    const down = f.finish({ ink: '#F4F2EA', rough: 0.7, soft: 0.9, worn: 0, side: THREE.DoubleSide, glow: '#FFF0C8', bright: 0.12 });
    const seedOf = () => weld([[new THREE.CylinderGeometry(0.00009, 0.00009, 0.0085, 4), [0, 0.0055, 0]], [new THREE.SphereGeometry(1, 7, 6), [0, 0.0009, 0], [0, 0, 0], [0.0003, 0.0011, 0.0003]], ...Array.from({ length: 9 }, (_, k) => { const a = (k / 9) * TAU; return [new THREE.CylinderGeometry(0.00005, 0.00005, 0.0044, 3), [Math.cos(a) * 0.0016, 0.0107, Math.sin(a) * 0.0016], [Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85]]; })]);
    const SEEDS = 54;
    const seeds = new THREE.InstancedMesh(seedOf(), down, SEEDS);
    seeds.frustumCulled = false;
    seeds.userData.unpointed = true;
    seeds.visible = false;
    f.body.add(seeds);
    f.part('plant', plant, 0.004);

    // The can: copper, a brass rose, its handle bent from one strip.
    const can = group(f, [0.0505, 0, 0.0135], [0, 2.3, 0]);
    const red = copper(f, { worn: 0.5 });
    f.put(weld([[turned([[0, 0.0006], [0.0142, 0.0006], [0.0152, 0], [0.0156, 0.0012], [0.0148, 0.0198], [0.0142, 0.0206], [0.0132, 0.0206], [0.0132, 0.017], [0, 0.0165]], { sides: 56 })], [rope([[0.0138, 0.0045, 0], [0.0205, 0.0095, 0], [0.0268, 0.0188, 0], [0.0302, 0.0265, 0]], (u) => 0.0032 - 0.0013 * u, { segs: 22, sides: 14 })], [rope([[-0.0138, 0.0052, 0], [-0.0232, 0.0068, 0], [-0.0252, 0.0182, 0], [-0.0152, 0.0282, 0], [0.0012, 0.0302, 0], [0.0122, 0.0202, 0]], 0.0011, { segs: 40, sides: 10, flat: 2.1 })]]), red, [0, 0, 0], [0, 0, 0], can);
    f.put(turned([[0.0018, 0], [0.0022, 0.0022], [0.0052, 0.0052], [0.0056, 0.0062], [0, 0.0068]], { sides: 32 }), brass(f, { map: canvasTex(128, 128, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); pen.fillStyle = '#1A0E06'; for (let k = 0; k < 38; k += 1) { const a = k * 2.4, r = Math.sqrt(k / 38) * w * 0.44; pen.beginPath(); pen.arc(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 3, 0, TAU); pen.fill(); } }) }), [0.0298, 0.0258, 0], [0, 0, -0.62], can);
    f.part('can', can, 0.003);
    const drops = f.motes({ count: 80, color: '#CFEAFF', size: 0.0021, spread: 0.006 });
    drops.rotation.x = Math.PI;
    f.body.add(drops);
    const joy = f.motes({ count: 60, color: '#FFD8A0', size: 0.0026, spread: 0.02 });
    f.body.add(joy);
    // Left to itself the sprout has a light of its own, very small.
    const alive = f.halo('#8CE050', 0.065);
    alive.position.set(0, 0.05, 0);
    f.body.add(alive);
    f.own = { alive, green, leafM, plant, stem, leaves, head, petals, disc, eyes, mouth, sepals, clock, seeds, SEEDS, can, drops, joy, earth, age: 0, open: 0, puff: 0, lean: 0, S, K, seed: Array.from({ length: SEEDS }, (_, k) => { const y = 1 - ((k + 0.5) / SEEDS) * 1.75, a = k * 2.39996, r = Math.sqrt(Math.max(0, 1 - y * y)); return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, y); }) };
    f.own.bend = () => {
      const { age, lean } = f.own;
      const long = 0.012 + 0.03 * Math.min(1, age) + 0.026 * clamp(age - 1) + 0.022 * clamp(age - 2);
      const sway = 0.05 * Math.sin(f.t * 1.1) + (f.own.dance ?? 0) * 0.32 * Math.sin(f.t * 4.7);
      const at = (v) => { const y = v * long; const c = v * v; return [(Math.sin(v * 3.1) * 0.0022 + c * (sway * 0.022 + lean * 0.012)) * Math.min(1, long / 0.05), y * (1 - 0.04 * c), c * 0.008 + 0.0016 * Math.sin(v * 5) * Math.min(1, long / 0.05)]; };
      const r = (v) => (0.0011 + 0.0007 * Math.min(1, age * 0.5)) * (1.25 - 0.5 * v);
      bendTube(stem.geometry, at, r);
      f.own.at = at;
      leaves.forEach(({ g, at: v, age: from }) => { g.position.set(...at(v)); g.scale.setScalar(Math.max(0.001, smooth(clamp((age - from) * 1.25 + (from ? 0 : 0.42))))); g.rotation.x = 0.1 * Math.sin(f.t * 1.4 + v * 9) + (f.own.dance ?? 0) * 0.35 * Math.sin(f.t * 9.4 + v * 9); });
      head.position.set(...at(1));
    };
    const bendTube = (g, at, r) => { const p = g.attributes.position; for (let j = 0, k = 0; j <= S; j += 1) { const v = j / S; const [x, y, z] = at(v); const q = j === S ? 0.0001 : r(v); for (let i = 0; i <= K; i += 1, k += 1) { const a = -(i / K) * TAU; p.setXYZ(k, x + Math.cos(a) * q, y, z + Math.sin(a) * q); } } p.needsUpdate = true; g.computeVertexNormals(); };
    f.own.bend();
    Object.assign(f.state, { age: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.busy) return;
    if (part === 'plant' && state.age) {
      if (state.age >= 3 && state.age < 4) { f.own.sing(); return; }
      f.say('giggle');
      f.run('tickle', 0.7, (p) => { o.dance = Math.sin(p * Math.PI) * 0.8; });
      return;
    }
    if (part === 'plant') { state.says = SAYS[1]; return; }
    state.busy = true;
    // Up with the can, over, and a drink.
    const rest = { x: 0.0505, y: 0, z: 0.0135 };
    f.run('can', 1.9, (p) => {
      const up = smooth(clamp(p / 0.24)) * smooth(clamp((1 - p) / 0.24)), tip = smooth(clamp((p - 0.2) / 0.12)) * smooth(clamp((0.74 - p) / 0.12));
      o.can.position.set(lerp(rest.x, 0.0405, up), 0.052 * up, lerp(rest.z, 0.0055, up));
      o.can.rotation.set(0, lerp(2.3, Math.PI - 0.12, up), -0.75 * tip);
      o.drops.position.set(0.0105, 0.062, 0.002);
      o.drops.set({ bright: tip * 0.9, rise: 0.022, spread: 0.007 });
      o.earth.uniforms.uInk.value.set('#3A2618').lerp(o.wet ??= new THREE.Color('#1E120A'), tip);
    }, { ease: (p) => p });
    f.after(0.45, () => f.say('pour'));
    const next = state.age + 1;
    f.after(1.5, () => {
      if (next > 4) {
        // Round again: what came back to the pot is up already.
        f.run('grow', 0.7, (p) => { o.age = 4 - 4 * p; o.puff = 0; o.open = 0; }, { then: () => { state.age = 0; state.busy = false; state.says = SAYS[6]; } });
        o.clock.visible = false;
        return;
      }
      f.say(next === 4 ? 'seed' : 'grow');
      const from = o.age;
      f.run('grow', next === 3 ? 1.9 : 1.5, (p) => { o.age = lerp(from, next, p); if (next === 3) o.open = smooth(clamp(p * 1.4 - 0.4)); if (next === 4) { o.open = 1 - clamp(p * 2.4); o.puff = smooth(clamp(p * 1.6 - 0.6)); } }, { then: () => {
        state.age = next;
        state.says = SAYS[Math.min(5, next + 1)];
        if (next === 3) { f.after(0.3, () => f.own.sing()); return; }
        if (next === 4) { f.after(1.4, () => { f.say('seed'); state.fly = f.t; state.says = SAYS[5]; f.after(6.5, () => { state.busy = false; state.fly = 0; o.puff = 0; }); }); return; }
        state.busy = false;
      } });
    });
  },
  every(f, dt) {
    const { own: o, state } = f;
    o.sing ??= () => { state.busy = true; state.says = SAYS[4]; f.say('sing'); state.song = f.t + 0.6; f.after(5.6, () => { state.busy = false; state.song = 0; f.say('giggle'); state.says = 'It would like to be watered for that'; }); };
    const singing = state.song ? f.t - state.song : -1;
    const note = singing >= 0 ? TUNE.find(([, at, long]) => singing >= at && singing < at + long) : null;
    o.voice = (o.voice ?? 0) + ((note ? 1 : 0) - (o.voice ?? 0)) * Math.min(1, dt * 16);
    if (!f.tracks.has('tickle')) o.dance = (o.dance ?? 0) + ((state.song ? 0.45 : 0) - (o.dance ?? 0)) * Math.min(1, dt * 3);
    // It leans, a little, to whoever looks at it.
    o.lean += (clamp(f.eye.x * 1.6, -1, 1) * clamp(o.age - 1) - o.lean) * Math.min(1, dt * 1.2);
    o.bend();
    const bud = clamp(o.age - 1.4);
    o.head.scale.setScalar(Math.max(0.001, 0.42 * bud + 0.68 * o.open + 0.5 * o.puff));
    o.head.rotation.set(-0.55 + 0.42 * o.open - (note ? 0.12 : 0) + 0.05 * Math.sin(f.t * 1.3), 0.12 * o.lean + (o.dance ?? 0) * 0.3 * Math.sin(f.t * 4.7), (o.dance ?? 0) * 0.22 * Math.sin(f.t * 4.7 + 1));
    const shut = 1 - o.open;
    o.petals.forEach(({ hinge, row }, k) => { hinge.rotation.x = lerp(0.18 + 0.1 * row, 1.42 - 0.1 * row, shut) * -1 * -1 + 0.05 * Math.sin(f.t * 2 + k) * o.open; hinge.scale.setScalar(lerp(0.55, 1, o.open) * Math.max(0.001, 1 - o.puff)); });
    o.disc.scale.setScalar(Math.max(0.001, lerp(0.35, 1, o.open) * (1 - 0.6 * o.puff)));
    o.sepals.scale.setScalar(1);
    const blink = f.t % 4.1 < 0.14 ? 0.12 : 1;
    o.eyes.forEach((e) => { e.scale.y = note && note[0] > 700 ? 0.25 : blink; });
    o.mouth.scale.set(0.0016 + 0.0004 * o.voice, 0.0004 + 0.0017 * o.voice, 0.0006 + 0.0004 * o.voice);
    o.joy.position.copy(o.head.position).add(o.up ??= new THREE.Vector3(0, 0.0405, 0.004));
    o.joy.set({ bright: o.voice * 0.9, rise: 0.05, spread: 0.03 });
    // The seeds, on their clock and then on the air.
    o.seeds.visible = o.puff > 0.01 || !!state.fly;
    if (o.seeds.visible) {
      const m = o.m ??= new THREE.Object3D(), up = o.y ??= new THREE.Vector3(0, 1, 0), at = o.c ??= new THREE.Vector3(), way = o.w ??= new THREE.Vector3();
      at.copy(o.head.position).add(o.base ??= new THREE.Vector3(0, 0.0405, 0));
      const gone = state.fly ? f.t - state.fly : -1;
      o.seed.forEach((d, k) => {
        way.copy(d).applyEuler(o.head.rotation);
        m.quaternion.setFromUnitVectors(up, way);
        m.position.copy(at).addScaledVector(way, 0.0022);
        const t = Math.max(0, gone - hash(k * 3.3) * 1.6);
        const home = k === 7;
        if (t > 0) { const s = home ? Math.min(1, t / 4) : 0; m.position.x += (0.03 * t + 0.012 * Math.sin(t * 2 + k)) * (0.6 + 0.8 * hash(k)) * (1 - s) + (home ? s * (0.006 - at.x) : 0); m.position.y += home ? 0.012 * Math.sin(t * 1.6) * (1 - s) - s * (at.y - 0.042) : (0.012 + 0.016 * hash(k * 5)) * t + 0.004 * Math.sin(t * 3 + k); m.position.z += 0.014 * Math.sin(t * 1.3 + k * 2) * (1 - s); m.quaternion.slerp(o.still ??= new THREE.Quaternion(), Math.min(1, t)); }
        const s = o.puff > 0.01 || gone >= 0 ? Math.max(0.0001, (gone >= 0 ? (home ? 1 : clamp((5.4 - gone) / 1.2)) : o.puff)) : 0.0001;
        m.scale.setScalar(s);
        m.updateMatrix();
        o.seeds.setMatrixAt(k, m.matrix);
      });
      o.seeds.instanceMatrix.needsUpdate = true;
    }
    if (!state.busy) o.drops.set({ bright: 0 });
    const lying = (1 - f.k) * (0.85 + 0.15 * Math.sin(f.t * 1.1));
    for (const m of [o.green, o.leafM]) burn(m, '#7ACC3A', 0.4 * lying);
    o.alive.set(0.15 * lying);
  },
  left(f) { const { state, own: o } = f; for (const name of [...f.tracks.keys()]) if (name.startsWith('after-')) f.forget(name); f.stop('can'); f.stop('grow'); if (state.fly || state.age >= 4) { state.age = 0; o.age = 0; o.open = o.puff = 0; } else { state.age = Math.round(o.age); } state.song = state.fly = 0; state.busy = false; state.says = state.age ? SAYS[Math.min(4, state.age + 1)] : undefined; o.can.position.set(0.0505, 0, 0.0135); o.can.rotation.set(0, 2.3, 0); },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.15, y + s * 0.14], [x - s * 0.11, y + s * 0.38], [x + s * 0.11, y + s * 0.38], [x + s * 0.15, y + s * 0.14]]);
    h.box(x - s * 0.17, y + s * 0.07, s * 0.34, s * 0.07);
    h.curve([[x, y + s * 0.07], [x + s * 0.03, y - s * 0.08], [x - s * 0.01, y - s * 0.22]]);
    h.loop(x - s * 0.01, y - s * 0.28, s * 0.055);
    for (let k = 0; k < 9; k += 1) { const a = (k / 9) * TAU; h.loop(x - s * 0.01 + Math.cos(a) * s * 0.095, y - s * 0.28 + Math.sin(a) * s * 0.095, s * 0.038, s * 0.02, a, 1.1); }
    h.dot(x - s * 0.03, y - s * 0.29, s * 0.008);
    h.dot(x + s * 0.01, y - s * 0.29, s * 0.008);
    h.loop(x - s * 0.01, y - s * 0.26, s * 0.012, s * 0.016, 0, 1);
    h.curve([[x + s * 0.02, y - s * 0.02], [x + s * 0.13, y - s * 0.1], [x + s * 0.17, y - s * 0.03], [x + s * 0.02, y]], 1.2);
  },
};
function slab2(w, h, d) { const s = new THREE.Shape(); s.moveTo(-w / 2, -h / 2 + w / 2); s.absarc(0, -h / 2 + w / 2, w / 2, Math.PI, TAU); s.lineTo(w / 2, h / 2 - w / 2); s.absarc(0, h / 2 - w / 2, w / 2, 0, Math.PI); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d * 0.5, bevelEnabled: true, bevelSize: 0.0002, bevelThickness: d * 0.25, bevelSegments: 2 }); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; }
