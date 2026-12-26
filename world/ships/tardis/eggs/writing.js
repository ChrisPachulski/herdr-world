// Old High Gallifreyan on the blind wall at the head of the stair: a sentence cast in brass, in three rings that
// turn one within another. Someone has left them out of true. Turned until the amber stones stand in
// a line, it burns and is read, in whatever words the ship finds for it; then it shuffles itself.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { AREAS } from '../plan.js';
import { FACE } from '../kit.js';
import { TAU, burn, clamp, hash, heightTex, script, smooth, turned } from './kit.js';

const hall = AREAS.find((area) => area.id === 'loopWest');
const { at, facing } = hall.anchors.stairTop;
const STEPS = 6;                                    // places a ring can stand at
const SAYS = [
  'No parking. Yes, this means you',
  'Mind the step. There has always been a step',
  'If you can read this, you were born today',
  'Lost property: one planet, much missed',
  'The answer was behind you. It is not now',
];
const RINGS = [
  { id: 'outer', r: [0.292, 0.402], y: 0.026, seed: 5 },
  { id: 'words', r: [0.162, 0.284], y: 0.036, seed: 11 },
  { id: 'heart', r: [0.0, 0.154], y: 0.046, seed: 17 },
];

const inscribe = (pen, w, ring, ink) => {
  const c = w / 2, k = (w / 2) / ring.r[1];
  pen.strokeStyle = pen.fillStyle = ink;
  if (ring.id === 'heart') return script(pen, c, c, w * 0.42, ring.seed, { ink, weight: 1.7, words: 5 });
  const mid = ((ring.r[0] + ring.r[1]) / 2) * k, wide = (ring.r[1] - ring.r[0]) * k;
  const count = ring.id === 'outer' ? 15 : 9;
  for (let i = 0; i < count; i += 1) {
    const a = ((i + 0.5) / count) * TAU - Math.PI / 2;
    script(pen, c + Math.cos(a) * mid, c + Math.sin(a) * mid, wide * (0.27 + 0.08 * hash(i * 3 + ring.seed)), i * 3 + ring.seed, { ink, weight: 2.4, words: 3 + (i % 3) });
  }
  pen.lineWidth = w * 0.004;
  for (const r of [ring.r[0] * k + wide * 0.09, ring.r[1] * k - wide * 0.09]) { pen.beginPath(); pen.arc(c, c, r, 0.2, TAU - 0.12); pen.stroke(); }
  return undefined;
};

const lined = (o) => o.stand.every((n) => ((n % STEPS) + STEPS) % STEPS === 0);
function stir(f) {
  // Out of true again, never more than three turns to any ring.
  const o = f.own;
  o.read += 1;
  const to = [2, 1, 3].map((n, i) => STEPS - 1 - ((n + o.read + i * o.read) % 3));
  f.say('grind', 1.6);
  RINGS.forEach((ring, i) => {
    const from = o.angle[i];
    const goal = Math.ceil(from / STEPS) * STEPS + to[i] + (i % 2 ? 0 : STEPS);
    o.stand[i] = goal;
    f.run('stir' + i, 1.7, (p) => { o.angle[i] = from + (goal - from) * p; });
  });
}

export default {
  id: 'writing',
  name: 'Old High Gallifreyan',
  room: 'loopWest',
  place: { at: [at[0], at[1] + 1.75 - hall.origin[1], at[2]], toward: [-Math.sin(facing), 0, -Math.cos(facing)], foot: 0.32, lift: 0.105, far: 3 },
  line: (f) => (f.own.lit ? SAYS[f.own.read % SAYS.length] : 'Old High Gallifreyan. Nobody reads it now'),
  reach: [0.9, 0.9, 0.1],
  hold: false,
  shadow: false,
  far: 18,
  light: { level: 0.95 },
  parts: Object.fromEntries(RINGS.map(({ id }) => [id, (f) => (f.own.lit ? SAYS[f.own.read % SAYS.length] : 'It turns. Someone left it out of true')])),
  make(f) {
    const o = f.own;
    const brass = f.finish({ ink: '#C89A4C', rough: 0.3, metal: 1, worn: 0.85, dirt: '#241608' });
    const dark = f.finish({ ink: '#3A2A1A', rough: 0.6, metal: 0.6, worn: 0.8, dirt: '#140C06' });
    const upright = (g) => g.rotateX(Math.PI / 2);
    f.put(upright(turned([[0, 0.012], [0.41, 0.012, 1], [0.412, 0.03], [0.422, 0.044], [0.44, 0.048], [0.456, 0.04], [0.462, 0.022], [0.462, 0.0, 1]].reverse().map(([r, y, h]) => [r, y, h]), { sides: 96 })), dark);
    // It is bolted to the post between the wall's two panels, on a drum of its own.
    f.put(upright(turned([[0.3, 0.02], [0.3, -0.105, 1]], { sides: 48 })), dark);
    f.put(upright(new THREE.TorusGeometry(0.434, 0.013, 14, 110).rotateX(Math.PI / 2)), brass, [0, 0, 0.046]);
    // Studs round its rim, and the stone at the top the others should stand under.
    const amber = () => f.finish({ ink: '#FF9A2A', rough: 0.08, coat: 1, worn: 0, glow: '#FF8A1E', bright: 0.35 });
    o.gems = [amber()];
    const stud = upright(turned([[0, 0.012], [0.007, 0.011], [0.0115, 0.006], [0.013, 0]].reverse(), { sides: 18 }));
    const studs = new THREE.InstancedMesh(stud, brass, 23);
    const m = new THREE.Matrix4();
    for (let k = 0; k < 23; k += 1) { const a = ((k + 1) / 24) * TAU; studs.setMatrixAt(k, m.makeTranslation(Math.sin(a) * 0.434, Math.cos(a) * 0.434, 0.054)); }
    studs.frustumCulled = false;
    f.body.add(studs);
    f.put(upright(turned([[0, 0.02], [0.012, 0.017], [0.019, 0.007], [0.02, 0]].reverse(), { sides: 24 })), o.gems[0], [0, 0.434, 0.05]);

    o.rings = RINGS.map((ring) => {
      const group = new THREE.Group();
      f.body.add(group);
      const [r0, r1] = ring.r;
      const lines = canvasTex(1024, 1024, (pen, w) => { pen.fillStyle = '#000000'; pen.fillRect(0, 0, w, w); inscribe(pen, w, ring, '#FFFFFF'); });
      const cut = heightTex(1024, 1024, (pen, w) => {
        for (let k = 0; k < 700; k += 1) { pen.fillStyle = hash(k * 1.9) > 0.5 ? 'rgba(160,160,160,0.12)' : 'rgba(110,110,110,0.12)'; pen.beginPath(); pen.arc(hash(k * 3.7) * w, hash(k * 7.9) * w, 4 + 9 * hash(k), 0, TAU); pen.fill(); }
        inscribe(pen, w, ring, '#1C1C1C');
      }, '#9A9A9A');
      const face = f.finish({ ink: '#D0A050', rough: 0.3, metal: 1, worn: 0.9, dirt: '#1E1206', height: cut, deep: 0.0045, glowMap: lines, glow: '#000000' });
      const y = ring.y;
      const rows = r0 > 0
        ? [[r0, 0.012, 1], [r0, y - 0.004, 1], [r0 + 0.004, y, 1], [r1 - 0.005, y, 1], [r1, y - 0.005, 1], [r1, 0.012, 1]].reverse()
        : [[r1, 0.012, 1], [r1, y - 0.005, 1], [r1 - 0.005, y, 1], [r1 * 0.6, y + 0.003], [0, y + 0.004]];
      f.put(upright(turned(rows, { sides: 96 })), face, [0, 0, 0], [0, 0, 0], group);
      const gem = amber();
      o.gems.push(gem);
      f.put(upright(turned([[0, 0.013], [0.007, 0.011], [0.0115, 0.004], [0.012, 0]].reverse(), { sides: 20 })), gem, [0, r1 - 0.018, y - 0.002], [0, 0, 0], group);
      f.part(ring.id, group);
      return { group, face };
    });
    o.halo = f.halo('#FFA030', 1.2);
    o.halo.position.z = 0.06;
    f.body.add(o.halo);
    o.motes = f.motes({ count: 110, color: '#FFC860', size: 0.006, spread: 0.22 });
    o.motes.position.set(0, -0.3, 0.07);
    f.body.add(o.motes);
    // What it says, in light, under it.
    o.words = canvasTex(1024, 128, (pen, w, h) => pen.clearRect(0, 0, w, h));
    o.plate = f.finish({ map: o.words, clear: true, ink: '#000000', rough: 1, worn: 0, glowMap: o.words, glow: '#FFC458', bright: 0 });
    o.said = f.put(new THREE.PlaneGeometry(1.3, 0.1625), o.plate, [0, -0.58, 0.03]);
    o.said.userData.unpointed = true;
    Object.assign(o, { stand: [4, 5, 3], angle: [4, 5, 3], read: 0, lit: false, fire: 0 });
  },
  work(f, part) {
    const o = f.own;
    if (o.lit) return;
    const i = Math.max(0, RINGS.findIndex(({ id }) => id === (part ?? 'words')));
    if (f.tracks.has('stir' + i)) return;
    o.stand[i] += 1;
    f.say('turn', i);
    f.spring('ring' + i, o.stand[i], (v) => { o.angle[i] = v; }, { stiff: 120, damp: 13, from: o.angle[i] });
    if (!lined(o)) return;
    o.lit = true;
    f.after(0.55, () => {
      f.say('reads');
      const pen = o.words.image?.getContext?.('2d');
      if (pen) {
        pen.clearRect(0, 0, 1024, 128);
        pen.fillStyle = '#FFFFFF';
        pen.textAlign = 'center';
        pen.font = 'italic 600 46px ' + FACE;
        pen.fillText(SAYS[o.read % SAYS.length], 512, 78, 980);
        o.words.needsUpdate = true;
      }
      f.run('fire', 7, (p) => { o.fire = smooth(clamp(p * 6)) * (1 - smooth(clamp((p - 0.82) / 0.18))); }, { ease: (p) => p, then: () => { o.lit = false; stir(f); } });
    });
  },
  every(f) {
    const o = f.own;
    const { t } = f;
    // It glows more the nearer it is to being right.
    const near = o.stand.filter((n) => ((n % STEPS) + STEPS) % STEPS === 0).length / 3;
    o.rings.forEach(({ group, face }, i) => {
      group.rotation.z = -(o.angle[i] / STEPS) * TAU;
      const right = Math.abs(((o.angle[i] / STEPS + 0.5) % 1) - 0.5) < 0.01;
      burn(face, '#FF9A30', 0.32 + 0.08 * Math.sin(t * 0.9 + i) + 0.3 * near + 2.1 * o.fire * (0.85 + 0.15 * Math.sin(t * 6 + i * 2)));
      burn(o.gems[i + 1], '#FF9A2A', (right ? 1.3 : 0.12) + 1.2 * o.fire);
    });
    burn(o.gems[0], '#FF9A2A', 0.5 + 0.5 * near + 1.2 * o.fire);
    o.halo.set(0.035 + 0.03 * near + 0.16 * o.fire, 1.3);
    o.motes.set({ bright: 0.9 * o.fire, rise: 0.7 });
    o.plate.uniforms.uGlow.value.set('#FFC458').multiplyScalar(1.2 * o.fire);
    o.plate.uniforms.uAlpha.value = o.fire;
    o.said.visible = o.fire > 0.01;
  },
  settles: 14,
  sound: {
    turn: (s, i = 0) => s.noise({ band: 320 + 90 * i, to: 260, q: 2, for: 0.34, loud: 0.45, rise: 0.05 }).thud({ at: 0.3, loud: 0.5, pitch: 120 + 40 * i }).ring(440 + 110 * i, { at: 0.31, for: 0.9, loud: 0.1 }),
    grind: (s, long = 1.6) => s.noise({ band: 260, q: 1.6, for: long, loud: 0.45, rise: 0.2, fall: 'held' }).thud({ at: long, loud: 0.5, pitch: 100 }),
    reads: (s) => { for (const [k, p] of [174.6, 261.6, 349.2, 440, 523.3].entries()) s.tone({ wave: 'triangle', pitch: p, at: k * 0.16, for: 5 - k * 0.4, rise: 1.1, loud: 0.17, warble: [4.6, 2.4], pan: (k - 2) * 0.35 }); s.murmur({ at: 0.6, for: 3, loud: 0.28, pitch: 150 }); },
  },
  sketch(pen, x, y, s) {
    script(pen, x, y, s * 0.36, 6, { ink: 'rgba(48,40,34,0.82)', weight: 1.3, words: 6 });
  },
};
