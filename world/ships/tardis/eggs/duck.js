// A rubber duck, moulded in one piece of yellow vinyl, afloat on the pool since 1963. It drifts, and comes in
// to the side now and then. Picked up it squeaks; it is also the best listener on the ship, as anyone who
// has explained what is broken to a duck will know. Let go, it drops back with a splash and bobs. The
// pool's own waves carry it and tip it (drive.water.afloat, areas/pool.js), and push it off before a swimmer.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { AREAS } from '../plan.js';
import { FACE } from '../kit.js';
import { MM, TAU, ball, blend, clamp, moulded, turned } from './kit.js';

const pool = AREAS.find((area) => area.id === 'pool');
const DUCK = pool.anchors.duck.at;
const LAP = 48;                                     // seconds it takes to drift once round

// Its body, in millimetres: breast and back, a tail turned up, a head on a short neck, wings laid along
// its sides and a flat foot to stand on.
const inside = (x, y, z) => {
  let d = ball(x, y, z, [0, 27, -4], [35, 27, 47]);
  d = blend(d, ball(x, y - (z + 40) * -0.45, z, [0, 42, -47], [15, 9, 18]), 13);
  d = blend(d, ball(x, y, z, [0, 52, 15], [19, 20, 19]), 12);
  d = blend(d, ball(x, y, z, [0, 77, 19], [26, 25.5, 27]), 8);
  d = blend(d, ball(x, y, z + Math.abs(x) * 0.04, [0, 101, 10], [3, 7, 9]), 6);
  const w = Math.abs(x);
  d = blend(d, ball(w, y - (z + 10) * -0.2, z, [30.5, 33, -6], [6.5, 13, 24]), 4);
  d = blend(d, ball(w, y - (z + 10) * -0.2, z, [30, 38, -25], [5, 6, 13]), 6);
  return Math.max(d, 1.2 - y);
};
const beak = (x, y, z) => {
  const upper = ball(x, y, z + Math.abs(x) * 0.12, [0, 74, 47], [15, 5.4, 15]);
  const lower = ball(x, y, z, [0, 67.5, 43], [11, 3.6, 12]);
  return Math.min(upper, lower);
};

const LINES = [
  'Squeak',
  (f) => (f.waiting ? 'Tell it about ' + f.waiting + '. It listens' : 'Tell it what is broken. It listens'),
  'It says nothing. It is thinking',
  'Go on. From the beginning, slowly',
  'There. You worked it out yourself',
];

export default {
  id: 'duck',
  name: 'Rubber duck',
  room: 'pool',
  place: { at: [DUCK[0], DUCK[1] - pool.origin[1], DUCK[2]], free: true, lies: false },
  line: (f) => (!f.held ? 'Rubber duck. Afloat since 1963' : f.own.squeezes ? ((words) => (typeof words === 'function' ? words(f) : words))(LINES[(f.own.squeezes - 1) % LINES.length]) : 'Squeeze it. Go on'),
  reach: [0.13, 0.13, 0.14],
  far: 16,
  shadow: false,
  hold: { at: [0, 0.05, 0], size: 0.14, face: [0.18, -0.55, 0] },
  parts: { whistle: 'Its whistle, and where it was made' },
  make(f) {
    const o = f.own;
    const vinyl = f.finish({ ink: '#EFB008', rough: 0.34, coat: 0.3, worn: 0.28, dirt: '#B8860E', soft: 0.45 });
    const orange = f.finish({ ink: '#F2700E', rough: 0.36, coat: 0.35, worn: 0.25, dirt: '#8A3A08', soft: 0.35 });
    const black = f.finish({ ink: '#0A0A0C', rough: 0.12, coat: 1, worn: 0 });
    const white = f.finish({ ink: '#FFFFFF', rough: 0.3, worn: 0, glow: '#FFFFFF', bright: 0.25 });
    o.soft = new THREE.Group();
    f.body.add(o.soft);
    const small = (g) => g.scale(MM, MM, MM);
    f.put(small(moulded(inside, [-44, -3, -70], [44, 112, 50], 42)), vinyl, [0, 0, 0], [0, 0, 0], o.soft);
    f.put(small(moulded(beak, [-18, 62, 28], [18, 82, 64], 24)), orange, [0, 0, 0], [0, 0, 0], o.soft);
    for (const side of [-1, 1]) {
      f.put(new THREE.SphereGeometry(4.6 * MM, 18, 12).scale(0.72, 1.15, 0.42), black, [side * 13.0 * MM, 83 * MM, 40.3 * MM], [0, side * 0.42, 0], o.soft);
      f.put(new THREE.SphereGeometry(0.95 * MM, 10, 8), white, [side * 12.2 * MM, 85.2 * MM, 41.9 * MM], [0, 0, 0], o.soft);
    }
    // Under it: the whistle in its hole, and what the maker pressed round it.
    const foot = canvasTex(512, 512, (pen, w) => {
      pen.clearRect(0, 0, w, w);
      pen.fillStyle = '#7A4E06';
      pen.textAlign = 'center';
      pen.font = '700 40px ' + FACE;
      const round = (words, r, a0, way) => [...words].forEach((letter, k) => { const a = a0 + way * (k - words.length / 2 + 0.5) * (27 / r); pen.save(); pen.translate(w / 2 + Math.sin(a) * r, w / 2 - Math.cos(a) * r); pen.rotate(way > 0 ? a : a + Math.PI); pen.fillText(letter, 0, way > 0 ? 0 : 28); pen.restore(); });
      round('LONDON  1963', 176, 0, 1);
      round('KEEP AFLOAT', 176, Math.PI, -1);
    });
    f.put(new THREE.PlaneGeometry(50 * MM, 50 * MM).rotateX(Math.PI / 2), f.finish({ map: foot, clear: true, rough: 0.6, worn: 0 }), [0, 0.9 * MM, -4 * MM], [0, 0, 0], o.soft);
    f.part('whistle', f.put(turned([[0, -0.6], [2.2, -0.6, 1], [2.2, 0.2, 1], [4.6, 0.2], [5.4, 0.9], [5.4, 1.6]].map(([r, y, h]) => [r * MM, y * MM, h]), { sides: 28 }), f.finish({ ink: '#C8CCD0', rough: 0.25, metal: 1, worn: 0.5 }), [0, 0.2 * MM, -4 * MM], [0, 0, 0], o.soft), 0.006);
    // Rings on the water where it drops.
    const ring = canvasTex(256, 256, (pen, w) => {
      pen.clearRect(0, 0, w, w);
      const g = pen.createRadialGradient(w / 2, w / 2, w * 0.36, w / 2, w / 2, w * 0.5);
      for (const [at, ink] of [[0, 'rgba(255,255,255,0)'], [0.45, 'rgba(255,255,255,0.75)'], [0.6, 'rgba(20,60,70,0.45)'], [1, 'rgba(255,255,255,0)']]) g.addColorStop(at, ink);
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, w);
    });
    o.rings = [0, 1, 2].map(() => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ring, transparent: true, opacity: 0, depthWrite: false, fog: false }));
      mesh.visible = false;
      mesh.userData.unpointed = true;
      mesh.raycast = () => {};
      f.root.add(mesh);
      return mesh;
    });
    Object.assign(o, { squeezes: 0, lap: 9, bob: 0, tip: 0 });
    f.root.position.set(DUCK[0], DUCK[1], DUCK[2] + 2);
  },
  work(f, part) {
    const o = f.own;
    if (part === 'whistle') {
      f.say('hiss');
      f.run('squash', 0.9, (p) => press(f, 0.28 * Math.sin(p * Math.PI)));
      return;
    }
    o.squeezes += 1;
    const last = (o.squeezes - 1) % LINES.length;
    f.say(last === 4 ? 'quack' : 'squeak', o.squeezes);
    f.spring('squash', 0, (v) => press(f, v), { stiff: 260, damp: 9, from: 0.34 });
    if (last === 2 || last === 4) f.turnTo([0, last === 2 ? 0.45 : 0, last === 2 ? 0.22 : 0], 0.6);   // its head on one side
  },
  left(f) { f.own.squeezes = 0; },
  lain(f) {
    const o = f.own;
    f.stop('squash');
    f.say('splash');
    f.spring('bob', 0, (v) => { o.bob = v; }, { stiff: 55, damp: 3.2, from: 0, push: -0.42 });
    // The water rings itself where there is any; these are for a pool that does not.
    const { x, z } = f.root.position;
    if (f.drive.water?.dropped) f.drive.water.dropped(x, z);
    else o.rings.forEach((ring, k) => f.after(0.02 + k * 0.28, () => f.run('ring' + k, 1.9, (p) => {
      ring.visible = p < 1;
      ring.scale.setScalar(0.12 + 0.95 * p);
      ring.material.opacity = 0.6 * (1 - p) ** 1.5;
      ring.position.y = 0.006 - f.own.high;
    }, { ease: (p) => 1 - (1 - p) ** 2 })));
  },
  every(f, dt) {
    const o = f.own;
    if (f.k > 0 || f.held) return;
    o.lap += dt;
    const lap = (o.lap * TAU) / LAP;
    const { t } = f;
    const way = [DUCK[0] + Math.sin(lap) * 0.9, DUCK[2] + Math.cos(lap) * 2.0];
    const wave = f.drive.water?.afloat?.(...way) ?? { x: way[0], y: DUCK[1] + Math.sin(t * 1.4) * 0.005, z: way[1], rx: 0, rz: 0 };
    o.high = wave.y - DUCK[1] + o.bob * 0.12 - 0.012;
    f.root.position.set(wave.x, DUCK[1] + o.high, wave.z);
    f.root.rotation.set(Math.sin(t * 1.1) * 0.05 + o.bob * 0.5 + wave.rx, Math.atan2(Math.cos(lap) * 0.9, -Math.sin(lap) * 2.0) + Math.sin(t * 0.6) * 0.25, Math.sin(t * 1.7) * 0.04 + o.bob * 0.3 + wave.rz);
    f.root.updateMatrixWorld(true);
  },
  sound: {
    squeak: (s, n = 1) => { const p = 1050 + 120 * (n % 3); s.tone({ wave: 'sawtooth', pitch: p, to: p * 1.5, band: 2300, q: 3, for: 0.12, loud: 0.5, warble: [60, 60] }).tone({ wave: 'sawtooth', pitch: p * 1.3, to: p * 0.75, band: 1900, q: 3, at: 0.2, for: 0.2, loud: 0.35, warble: [48, 70] }).noise({ band: 3400, q: 2, for: 0.3, loud: 0.1 }); },
    quack: (s) => { for (const at of [0, 0.24]) s.tone({ wave: 'sawtooth', pitch: 260, to: 170, band: 1150, q: 3.5, at, for: 0.19, loud: 0.8, warble: [30, 18] }).tone({ wave: 'square', pitch: 255, to: 168, band: 2200, q: 4, at, for: 0.17, loud: 0.3 }); for (const at of [1.3, 1.52, 1.7]) s.tone({ wave: 'sawtooth', pitch: 240, to: 165, band: 900, q: 4, at, for: 0.15, loud: 0.12, pan: 0.8 }); },
    hiss: (s) => s.noise({ band: 3800, to: 2200, q: 1.5, for: 0.5, loud: 0.3, rise: 0.05 }).tone({ wave: 'sawtooth', pitch: 700, to: 420, band: 1500, q: 3, at: 0.45, for: 0.45, loud: 0.25, warble: [40, 60] }),
    splash: (s) => { s.noise({ band: 900, to: 350, q: 0.7, for: 0.35, loud: 0.6, rise: 0.01 }); for (let k = 0; k < 6; k += 1) s.tone({ pitch: 500 + 260 * Math.abs(Math.sin(k * 2.7)), to: 1100 + 200 * k, at: 0.1 + k * 0.07, for: 0.07, loud: 0.16 }); },
  },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.36, y - s * 0.02], [x - s * 0.26, y + s * 0.18], [x + s * 0.04, y + s * 0.24], [x + s * 0.26, y + s * 0.14], [x + s * 0.27, y], [x + s * 0.16, y - s * 0.05]]);
    h.curve([[x - s * 0.36, y - s * 0.02], [x - s * 0.2, y + s * 0.04], [x, y - s * 0.02], [x + s * 0.03, y - s * 0.08]]);
    h.loop(x + s * 0.13, y - s * 0.17, s * 0.14);
    h.curve([[x + s * 0.25, y - s * 0.21], [x + s * 0.38, y - s * 0.17], [x + s * 0.26, y - s * 0.12]]);
    h.dot(x + s * 0.17, y - s * 0.2, s * 0.016);
    h.curve([[x - s * 0.18, y + s * 0.07], [x - s * 0.04, y + s * 0.15], [x + s * 0.1, y + s * 0.07]]);
    for (let k = 0; k < 3; k += 1) h.curve([[x - s * (0.42 - k * 0.03), y + s * (0.27 + k * 0.05)], [x - s * 0.1, y + s * (0.3 + k * 0.05)], [x + s * 0.2, y + s * (0.26 + k * 0.05)], [x + s * (0.42 - k * 0.05), y + s * (0.29 + k * 0.05)]], 0.9);
  },
};
// Squeezed by v: thinner, longer, and up at both ends.
function press(f, v) {
  f.own.soft.scale.set(1 - v * 0.62, 1 + v * 0.16, 1 + v * 0.24);
}
