// The gallery's audio guide: a black bakelite handset with a brass horn at one end and three keys down
// its back, left on the round settee by the last visitor. Each key has something to say about the pictures, and
// something else the next time. Its opinions get worse. The needle in its little window swings with its voice.
import { THREE, TAU, hash, brass, silver, own, group, words, rope, slab, turned, weld, heightTex, canvasTex, knob, screw, glass, folded, FACE } from './bits.js';

const TALKS = {
  one: ['Room one. The frames are original', 'Room one. The pictures are not', 'Room one. The guide is also a forgery', 'Room one. You are my favourite visitor. I say that to everyone'],
  two: ['Room two. The statue is stone. Do keep looking at it', 'Room two. It has moved, has it not', 'Room two. I should not turn round', 'Room two. That noise was the lift. There is no lift'],
  three: ['Room three. The painter was paid in sunflowers', 'Room three. He asked if anyone would remember him. Somebody cried', 'Room three. Every brush stroke is a date. This one is a Tuesday', 'Room three. Exit through the gift shop. The gift shop is in 1890'],
};
const KEYS = ['one', 'two', 'three'];

export default {
  id: 'art-guide',
  name: 'An audio guide with opinions',
  room: 'art',
  place: { at: [1.35, 0.95, 2.72], turn: 0.5 },
  line: (f) => f.state.says ?? 'Audio guide. It has been here too long',
  hold: { face: [Math.PI / 2 - 0.35, 0, 0], size: 0.225 },
  parts: { one: 'Key one', two: 'Key two', three: 'Key three', horn: 'The horn. Hold it to your ear' },
  sound: {
    key: (s) => { s.tick({ loud: 0.5, pitch: 1500 }); s.noise({ band: 3000, q: 0.6, for: 0.35, loud: 0.1, at: 0.05 }); },
    // One voice down a long wire, never a word of it plain.
    talk: (s, n, key) => {
      const pitch = [118, 132, 104][key];
      let at = 0.35;
      for (let k = 0; k < 9 + (n % 3) * 2; k += 1) {
        const long = 0.09 + 0.14 * hash(k * 3.1 + n + key * 7);
        const vowel = [480, 700, 940, 1250, 1600, 620][Math.floor(hash(k * 5.3 + n * 2 + key) * 6)];
        s.tone({ wave: 'sawtooth', pitch: pitch * (1.12 - 0.02 * k + 0.12 * hash(k + n)), band: vowel, q: 5, at, for: long + 0.05, rise: 0.02, loud: 0.5 });
        s.tone({ wave: 'sawtooth', pitch: pitch * (1.12 - 0.02 * k + 0.12 * hash(k + n)), band: vowel * 1.9, q: 7, at, for: long, rise: 0.02, loud: 0.26 });
        if (hash(k * 7 + n) > 0.55) s.noise({ band: 4200, q: 1.5, at: at + long, for: 0.06, loud: 0.12 });
        at += long + (hash(k * 9 + n) > 0.7 ? 0.17 : 0.03);
      }
      s.tick({ at: at + 0.15, loud: 0.3, pitch: 1300 });
    },
    lift: (s) => { s.ring(880, { at: 0, for: 1.6, loud: 0.3 }); s.ring(698, { at: 0.42, for: 1.8, loud: 0.3 }); },
  },
  make(f) {
    const black = f.finish({ ink: '#1C1412', rough: 0.22, coat: 0.9, worn: 0.5, dirt: '#4A3A2A' });
    const metal = brass(f);
    // Its body: a flat oval bar, waisted for the hand, a cup at the ear end and the horn at the other.
    const L = 0.088;
    const body = [];
    const bar = rope([[0, 0.013, -L * 0.78], [0, 0.0155, -L * 0.3], [0, 0.0155, L * 0.3], [0, 0.013, L * 0.8]], (u) => 0.0132 - 0.0028 * Math.sin(u * Math.PI) ** 2, { segs: 40, sides: 28 });
    body.push([bar, [0, 0, 0], [0, 0, 0], [1.42, 1, 1]]);
    body.push([turned([[0, -0.012], [0.02, -0.012], [0.0245, -0.0095], [0.0252, -0.004], [0.0236, 0.002], [0.0165, 0.008], [0.009, 0.0125], [0, 0.0135]], { sides: 48 }), [0, 0.0142, -L * 0.8]]);
    f.put(weld(body), black);
    // The ear cap's ring of holes, seen from above as a brass grille.
    f.put(turned([[0, 0.0009], [0.012, 0.0008], [0.0136, 0.0003], [0.0138, -0.001]], { sides: 40 }), brass(f, { map: canvasTex(256, 256, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); pen.fillStyle = '#120A06'; for (const [n, r] of [[1, 0], [6, 0.13], [12, 0.25], [18, 0.37]]) for (let k = 0; k < n; k += 1) { pen.beginPath(); pen.arc(w / 2 + Math.sin((k * TAU) / n) * r * w, w / 2 + Math.cos((k * TAU) / n) * r * w, w * 0.032, 0, TAU); pen.fill(); } }) }), [0, 0.0284, -L * 0.8]);
    // The horn: a small lily of brass, lapped at its rim.
    const horn = f.put(folded([[0.0062, -0.004], [0.0068, 0.001], [0.0062, 0.004], [0.0066, 0.012], [0.0092, 0.021], [0.0152, 0.0285], [0.0216, 0.0322], [0.0226, 0.0332], [0.0212, 0.0338], [0.0148, 0.0302], [0.0084, 0.0226], [0.0054, 0.0125], [0, 0.0105]], (a, v) => 1 + 0.05 * Math.sin(Math.min(1, Math.max(0, (v - 0.3) / 0.55)) * Math.PI) * Math.cos(a * 8), { sides: 80, n: 40 }), Object.assign(brass(f, { rough: 0.2 }), { side: THREE.DoubleSide }), [0, 0.0185, L * 0.72], [0.72, 0, 0]);
    f.part('horn', horn);
    // Three ivory keys in a brass plate, each numbered; the needle's window above them.
    f.put(slab(0.0175, 0.064, 0.0022, { round: 0.004 }), metal, [0, 0.0286, -0.003], [-Math.PI / 2, 0, 0]);
    f.put(weld([-1, 1].map((s) => [screw(0.0015, s), [0, 0.0297, -0.003 + s * 0.0288]])), silver(f));
    const keys = {};
    KEYS.forEach((name, k) => {
      const key = group(f, [0, 0.0297, 0.0205 - k * 0.0135]);
      f.put(turned([[0, 0.0036], [0.0038, 0.0035], [0.0049, 0.0028], [0.0052, 0.0012], [0.0052, 0]], { sides: 32 }), f.finish({ ink: '#F2E6C8', rough: 0.35, coat: 0.6, soft: 0.4, worn: 0.35, dirt: '#6A4A20', map: canvasTex(128, 128, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); words(pen, String(k + 1), w / 2, w / 2 + 3, 70, { font: FACE, style: '700', color: '#2A1A10' }); }) }), [0, 0, 0], [0, 0, 0], key);
      f.put(new THREE.TorusGeometry(0.0056, 0.0007, 8, 32).rotateX(Math.PI / 2), metal, [0, 0.0003, 0], [0, 0, 0], key);
      f.part(name, key, 0.002);
      keys[name] = key;
    });
    const dial = canvasTex(192, 128, (pen, w, h) => {
      pen.fillStyle = '#F6E8C0';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#2A1A10';
      pen.lineWidth = 3;
      pen.beginPath();
      pen.arc(w / 2, h * 1.05, h * 0.78, Math.PI * 1.2, Math.PI * 1.8);
      pen.stroke();
      for (let k = 0; k <= 8; k += 1) { const a = Math.PI * (1.2 + k * 0.075); pen.beginPath(); pen.moveTo(w / 2 + Math.cos(a) * h * 0.78, h * 1.05 + Math.sin(a) * h * 0.78); pen.lineTo(w / 2 + Math.cos(a) * h * (k % 4 ? 0.86 : 0.93), h * 1.05 + Math.sin(a) * h * (k % 4 ? 0.86 : 0.93)); pen.stroke(); }
      pen.strokeStyle = '#B02010';
      pen.lineWidth = 6;
      pen.beginPath();
      pen.arc(w / 2, h * 1.05, h * 0.72, Math.PI * 1.65, Math.PI * 1.8);
      pen.stroke();
      words(pen, 'TRUTH', w * 0.24, h * 0.9, 15, { font: FACE });
      words(pen, 'ART', w * 0.8, h * 0.9, 15, { font: FACE });
    });
    f.put(slab(0.0135, 0.009, 0.0012, { round: 0.0012 }), f.finish({ map: dial, rough: 0.5, worn: 0.3, glow: '#FFC870', glowMap: dial, bright: 0.18 }), [0, 0.0302, -0.0245], [-Math.PI / 2, 0, 0]);
    const needle = group(f, [0, 0.0312, -0.0205]);
    f.put(new THREE.BoxGeometry(0.0003, 0.0002, 0.0062), f.finish({ ink: '#1A0A06', rough: 0.4 }), [0, 0, -0.0031], [0, 0, 0], needle);
    f.put(new THREE.PlaneGeometry(0.0132, 0.0086), glass(f), [0, 0.0316, -0.0245], [-Math.PI / 2, 0, 0]);
    // The loop it hung by.
    f.put(new THREE.TorusGeometry(0.006, 0.0011, 10, 30), metal, [0, 0.014, -L * 0.8 - 0.0295], [Math.PI / 2, 0, 0]);
    f.own = { keys, needle, talk: 0 };
    f.state.count = { one: 0, two: 0, three: 0 };
    needle.rotation.y = 0.62;
  },
  work(f, part) {
    const name = KEYS.includes(part) ? part : KEYS[f.state.next ?? 0];
    const n = f.state.count[name];
    f.state.count[name] += 1;
    f.state.next = (KEYS.indexOf(name) + 1) % 3;
    f.state.says = TALKS[name][n % TALKS[name].length];
    f.run('key', 0.32, (p) => { f.own.keys[name].position.y = 0.0297 - 0.0022 * Math.sin(p * Math.PI); });
    f.say('key');
    if (name === 'two' && n % 4 === 3) f.say('lift');
    f.say('talk', n, KEYS.indexOf(name));
    f.own.talk = f.t + 2.6;
  },
  left(f) { f.state.says = undefined; f.own.talk = 0; },
  every(f) {
    const loud = f.own.talk > f.t ? 0.35 + 0.65 * Math.abs(Math.sin(f.t * 17) * Math.sin(f.t * 6.1)) : 0;
    f.own.at = (f.own.at ?? 0) + (loud - (f.own.at ?? 0)) * Math.min(1, f.dt * 14);
    f.own.needle.rotation.y = 0.62 - 1.24 * f.own.at;
  },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.3, y - s * 0.1], [x - s * 0.1, y - s * 0.04], [x + s * 0.12, y - s * 0.02], [x + s * 0.24, y - s * 0.12]]);
    h.curve([[x - s * 0.3, y + s * 0.06], [x - s * 0.1, y + s * 0.08], [x + s * 0.12, y + s * 0.1], [x + s * 0.26, y + s * 0.2]]);
    h.loop(x - s * 0.33, y - s * 0.02, s * 0.1, s * 0.14);
    h.loop(x + s * 0.3, y + s * 0.03, s * 0.06, s * 0.17, -0.3);
    for (let k = 0; k < 3; k += 1) h.loop(x - s * 0.12 + k * s * 0.1, y + s * 0.03, s * 0.03);
  },
};
