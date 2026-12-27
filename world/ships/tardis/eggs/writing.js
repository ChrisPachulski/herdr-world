// Old High Gallifreyan burnt into a flight recorder. Three sets of signs turn independently.
// Line up the index stones to read the sentence before it shuffles itself again.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { AREAS } from '../plan.js';
import { FACE } from '../kit.js';
import { TAU, burn, clamp, hash, smooth, turned } from './kit.js';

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
// Pen strokes in a local square. Pairs are line ends, groups of four are
// quadratic curves. A break in a stroke is part of the letter.
const SIGNS = {
  fork: [[[-23, -15], [19, -15], [20, -9]], [[19, -3], [17, 15]]],
  step: [[[-18, 9], [-18, -5], [-11, 3], [14, 3], [18, -8]]],
  thorn: [[[-6, 22], [-6, -19], [5, -16]], [[-2, 1], [0, 1]]],
  arch: [[[-12, 3], [1, -15, 9, 4]]],
  split: [[[-3, -21], [-29, -7, -15, 10], [-7, 16, -3, 11]], [[6, -21], [16, -11], [9, 0], [5, 13]]],
  delta: [[[-3, 11], [-20, 10], [0, -15], [21, 10], [7, 9]]],
  wedge: [[[-6, -10], [-19, -10], [0, 12], [18, -10], [5, -10]]],
  crook: [[[-17, 18], [-11, 1, -2, 3], [13, 6, 13, -10]], [[2, -13], [20, -8]]],
  knot: [[[4, -21], [13, -21], [3, -17], [12, -9]], [[-2, -11], [-16, 2], [0, 8], [16, -4]],
    [[0, -3], [0, 16]], [[-7, 15], [6, 15]]],
  spiral: [[[-5, -13], [-23, -12, -20, 6], [-18, 12, -12, 8]],
    [[-5, -2], [13, -22, 20, -1], [24, 19, 0, 13], [-11, 7, 4, 0], [12, -4, 9, 5], [7, 8, 2, 6]]],
  run: [[[-23, 10], [-17, 3, -4, 7]], [[2, -4], [22, -6], [16, -2]]],
  slash: [[[-24, 5], [6, -19], [5, 9], [14, -9]], [[-6, -8], [0, 0]], [[9, 3], [26, 17]], [[23, -4], [23, -10]]],
  ember: [[[-21, -16], [-6, -16]], [[1, -16], [18, -15]], [[7, -13], [3, -4], [12, 0], [14, -7], [8, -11]],
    [[-9, -5], [-27, -7, -19, 6], [-13, 10, -7, 3]], [[12, 15], [-1, 23, -2, 11], [0, 3, 14, 10]]],
  point: [[[0, -5], [0, 4]]],
};
function sign(pen, name) {
  pen.beginPath();
  for (const [[x, y], ...strokes] of SIGNS[name]) {
    pen.moveTo(x, y);
    for (const to of strokes) {
      if (to.length === 2) pen.lineTo(...to);
      else pen.quadraticCurveTo(...to);
    }
  }
  pen.stroke();
}

// Coordinates in millimetres on the dial, before stretching it to the recorder's width.
const RINGS = [
  { id: 'outer', r: [282, 414], start: 4, marks: [
    [-241, -249, 'split'], [-87, -332, 'knot'], [61, -339, 'arch'], [250, -243, 'fork'],
    [-306, -132, 'fork'], [309, -134, 'delta', 0.27], [-335, 7, 'point'], [348, -13, 'run', 0.6],
    [-316, 142, 'step'], [331, 97, 'ember', 1], [-229, 260, 'spiral'], [273, 220, 'fork', 0.55],
    [-85, 331, 'thorn'], [98, 338, 'wedge'],
  ] },
  { id: 'words', r: [146, 282], start: 5, marks: [
    [-101, -186, 'crook'], [69, -196, 'wedge'], [-211, -24, 'point'],
    [-106, 177, 'arch'], [100, 165, 'slash'], [214, 8, 'point'],
  ] },
  { id: 'heart', r: [0, 146], start: 3, marks: [[-77, -11, 'spiral'], [71, -22, 'wedge']] },
];

function inscribe(pen, w, ring, heat) {
  const scale = w / (2 * ring.r[1]);
  pen.fillStyle = heat ? '#000000' : '#FFFFFF';
  pen.fillRect(0, 0, w, w);
  pen.translate(w / 2, w / 2);
  pen.scale(scale, scale);
  pen.rotate(-ring.start * TAU / STEPS);
  pen.lineCap = pen.lineJoin = 'round';
  ring.marks.forEach(([x, y, name, hot = 0], i) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(name === 'spiral' && y > 0 ? -1.18 : 0.13 * (hash(i + 8) - 0.5));
    pen.scale(1.77, 1.95);
    // Heat spreads through the plate, leaving the bottom of the incision black.
    if (hot && !heat) {
      const scar = pen.createRadialGradient(0, 0, 1, 0, 0, 47);
      scar.addColorStop(0, 'rgba(255,90,24,' + (hot * 0.48) + ')');
      scar.addColorStop(1, 'rgba(255,145,90,0)');
      pen.fillStyle = scar;
      pen.fillRect(-47, -47, 94, 94);
    }
    pen.lineWidth = 5.4;
    pen.strokeStyle = heat ? '#FFFFFF' : '#451611';
    pen.shadowColor = heat ? 'rgba(255,255,255,' + hot + ')' : hot ? '#FF270A' : '#5E241C';
    pen.shadowBlur = (hot ? 13 : 3) * scale;
    if (hot) sign(pen, name);
    sign(pen, name);
    pen.lineWidth = 4.4;
    pen.shadowBlur = 0;
    pen.strokeStyle = heat ? '#000000' : '#090406';
    sign(pen, name);
    pen.restore();
  });
}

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
  reach: [1.25, 1.02, 0.56],
  hold: false,
  shadow: false,
  far: 18,
  light: { level: 0.95 },
  parts: Object.fromEntries(RINGS.map(({ id }) => [id, (f) => (f.own.lit ? SAYS[f.own.read % SAYS.length] : 'It turns. Someone left it out of true')])),
  make(f) {
    const o = f.own;
    // The recorder sits on a pivot at the end of the landing, canted toward the stair.
    const steel = f.finish({ ink: '#C0C4C8', metal: 0.84, rough: 0.29, worn: 0.48 });
    const dark = f.finish({ ink: '#222531', metal: 0.69, rough: 0.46 });
    const frame = new THREE.Group();
    frame.position.set(0.411, 0.016, 0.361);
    frame.rotation.set(-0.185, -0.53, -0.061, 'YXZ');
    f.body.add(frame);
    // End the bracket inside the back plate, even at the shallow end of the bevel.
    f.put(new THREE.BoxGeometry(0.18, 0.17, 0.45), dark, [-0.2, 0, -0.273], [0, 0, 0], frame);
    const slab = (x, y, notch, depth, bevel, z, material) => {
      const outline = new THREE.Shape();
      outline.moveTo(-x, y);
      for (const point of [[x, y], [x, -y], [-x, -y], [-x, -0.19], [-x + notch, -0.11],
        [-x + notch, 0.105], [-x, 0.19]]) outline.lineTo(...point);
      outline.closePath();
      const g = new THREE.ExtrudeGeometry(outline, { depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 });
      f.put(g, material, [0, 0, z], [0, 0, 0], frame);
    };
    slab(0.595, 0.456, 0.046, 0.046, 0.009, -0.055, dark);
    slab(0.59, 0.451, 0.042, 0.011, 0.007, -0.004, steel);
    slab(0.571, 0.432, 0.051, 0.008, 0.004, 0.008, dark);
    const alloy = { ink: '#FFCFAA', rough: 0.43, metal: 0.16, worn: 0.34, soft: 0.69 };
    // Keep the passing glint on the frame. Each turning surface has a different
    // local axis, so independent sweeps across the script would break at the joins.
    const brushed = (maps = {}) => {
      const face = f.finish({ ...alloy, ...maps });
      face.uniforms.uSweep = { value: -9 };
      return face;
    };
    slab(0.562, 0.423, 0.052, 0.006, 0.002, 0.014, brushed());

    // Flush dials: only their moving letters and three red index stones give them away.
    const dial = new THREE.Group();
    dial.scale.x = 1.21;
    frame.add(dial);
    const ruby = () => f.finish({ ink: '#802418', rough: 0.18, coat: 1, worn: 0 });
    const dot = turned([[0.008, 0], [0.007, 0.003], [0, 0.005]], { sides: 16 }).rotateX(Math.PI / 2);
    o.gems = [ruby()];
    f.put(dot, o.gems[0], [0, 0.44, 0.015], [0, 0, 0], frame);
    o.rings = RINGS.map((ring) => {
      const group = new THREE.Group();
      dial.add(group);
      const [r0, r1] = ring.r.map((r) => r / 1000);
      // Keep the six maps and the translation together under one texture upload slice.
      const size = r1 > 0.3 ? 512 : r1 > 0.2 ? 384 : 256;
      const map = (heat) => canvasTex(size, size, (pen, w) => inscribe(pen, w, ring, heat));
      const face = brushed({ map: map(false), glowMap: map(true) });
      f.put(new THREE.RingGeometry(r0, r1, 96), face, [0, 0, 0.0222], [0, 0, 0], group);
      const gem = ruby();
      o.gems.push(gem);
      f.put(dot, gem, [0, r1 - 0.012, 0.0224], [0, 0, 0], group);
      f.part(ring.id, group);
      return { group, face };
    });
    o.halo = f.halo('#FF5026', 1.2);
    o.halo.position.z = 0.06;
    frame.add(o.halo);
    o.motes = f.motes({ count: 110, color: '#FF7946', size: 0.006, spread: 0.22 });
    o.motes.position.set(0, -0.3, 0.07);
    frame.add(o.motes);
    // What it says, in light, under it.
    o.words = canvasTex(1024, 128, (pen, w, h) => pen.clearRect(0, 0, w, h));
    o.plate = f.finish({ map: o.words, clear: true, ink: '#000000', rough: 1, worn: 0, glowMap: o.words, glow: '#FFC458', bright: 0 });
    o.said = f.put(new THREE.PlaneGeometry(1.3, 0.1625), o.plate, [0, -0.58, 0.03], [0, 0, 0], frame);
    o.said.userData.unpointed = true;
    Object.assign(o, { stand: RINGS.map((r) => r.start), angle: RINGS.map((r) => r.start), read: 0, lit: false, fire: 0 });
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
      burn(face, '#FF300C', 0.17 + 0.05 * Math.sin(t * 0.9 + i) + 0.18 * near + 2.1 * o.fire * (0.85 + 0.15 * Math.sin(t * 6 + i * 2)));
      burn(o.gems[i + 1], '#FF3517', (right ? 1.3 : 0.12) + 1.2 * o.fire);
    });
    burn(o.gems[0], '#FF3517', 0.5 + 0.5 * near + 1.2 * o.fire);
    o.halo.set(0.003 + 0.01 * near + 0.16 * o.fire, 1.3);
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
    pen.save();
    pen.translate(x, y);
    pen.scale(s / 1240, s / 1240);
    pen.strokeStyle = 'rgba(48,40,34,0.82)';
    pen.lineWidth = 12;
    pen.strokeRect(-570, -450, 1140, 900);
    for (const ring of RINGS) for (const [a, b, name] of ring.marks) {
      pen.save();
      pen.translate(a * 1.25, b);
      pen.scale(2, 2);
      sign(pen, name);
      pen.restore();
    }
    pen.restore();
  },
};
