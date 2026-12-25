// A blue diary, its cover panelled like the doors of the box, worn white at the corners. It does not want to
// be read by the wrong person at the wrong time: it opens where it likes, the ink goes as one reads it,
// and read too long it shuts on one's fingers.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { AREAS } from '../plan.js';
import { MM, TAU, clamp, hand, hash, heightTex, join, paper, sheet } from './kit.js';
import { book } from './book.js';

const stand = AREAS.find((area) => area.id === 'library');
const at = stand.anchors.diary.at;
const W = 118 * MM, H = 168 * MM, THICK = 19 * MM;
const INK = 'rgba(18,28,92,0.98)';

// Its openings: [heading, lines, what is drawn beside them].
const ENTRIES = [
  { day: 'Not yet', lines: [], draws: 'spoilers' },
  { day: 'A Tuesday. Possibly', lines: ['He was so young.', 'He did not know me.', 'I straightened his tie', 'and said nothing at all.'], draws: 'tie' },
  { day: 'The picnic', lines: ['Four of us by the lake.', 'I have been asked not to', 'write down the rest,', 'and by whom.'], draws: 'lake' },
  { day: 'Towers', lines: ['They sang all night.', 'He would not tell me', 'why he was crying.', 'I let him not.'], draws: 'towers' },
  { day: 'To whoever is reading', lines: ['Yes, you. By the lamp.', 'Put me back.', 'Clean hands next time.'], draws: 'lips' },
];

function drawing(pen, kind, x, y, s) {
  const h = hand(pen, { ink: INK, wide: 4.6, seed: 7 });
  if (kind === 'tie') {
    h.curve([[x - s * 0.42, y - s * 0.12], [x - s * 0.05, y], [x - s * 0.42, y + s * 0.14], [x - s * 0.42, y - s * 0.12]]);
    h.curve([[x + s * 0.42, y - s * 0.12], [x + s * 0.05, y], [x + s * 0.42, y + s * 0.14], [x + s * 0.42, y - s * 0.12]]);
    h.box(x - s * 0.05, y - s * 0.06, s * 0.1, s * 0.12);
    h.shade(x - s * 0.4, y - s * 0.05, s * 0.3, s * 0.1, 9);
  } else if (kind === 'lake') {
    for (let k = 0; k < 6; k += 1) h.curve([[x - s * 0.44 + k * 8, y + k * s * 0.05], [x - s * 0.1, y + k * s * 0.05 - 5], [x + s * 0.2, y + k * s * 0.05 + 4], [x + s * 0.44 - k * 8, y + k * s * 0.05]], 2);
    h.curve([[x - s * 0.46, y - s * 0.05], [x - s * 0.2, y - s * 0.3], [x, y - s * 0.12], [x + s * 0.2, y - s * 0.36], [x + s * 0.46, y - s * 0.05]]);
    for (const k of [0, 1, 2, 3]) { h.loop(x - s * 0.18 + k * s * 0.12, y + s * 0.36, s * 0.022); h.line([x - s * 0.18 + k * s * 0.12, y + s * 0.385], [x - s * 0.18 + k * s * 0.12, y + s * 0.47]); }
  } else if (kind === 'towers') {
    for (const [k, tall] of [0.3, 0.55, 0.8, 0.62, 0.42].entries()) { const tx = x - s * 0.32 + k * s * 0.16; h.curve([[tx - s * 0.05, y + s * 0.4], [tx - s * 0.03, y + s * 0.4 - tall * s * 0.6], [tx, y + s * 0.4 - tall * s], [tx + s * 0.03, y + s * 0.4 - tall * s * 0.6], [tx + s * 0.05, y + s * 0.4]]); h.shade(tx, y + s * 0.4 - tall * s * 0.55, s * 0.035, tall * s * 0.55, 8); }
    for (let k = 0; k < 12; k += 1) h.dot(x + (hash(k * 3) - 0.5) * s, y - s * 0.4 * hash(k * 5) - s * 0.1, 2.4);
  } else if (kind === 'lips') {
    // Someone has signed it in lipstick.
    pen.fillStyle = 'rgba(176,24,52,0.78)';
    for (const [dy, bow] of [[-1, 0.16], [1, 0.2]]) { pen.beginPath(); pen.moveTo(x - s * 0.24, y); pen.quadraticCurveTo(x - s * 0.1, y + dy * s * bow, x, y + dy * s * bow * (dy < 0 ? 0.62 : 0.95)); pen.quadraticCurveTo(x + s * 0.1, y + dy * s * bow, x + s * 0.24, y); pen.quadraticCurveTo(x, y + dy * s * 0.02, x - s * 0.24, y); pen.fill(); }
    pen.strokeStyle = 'rgba(242,232,212,0.8)';
    pen.lineWidth = 2;
    for (let k = -6; k <= 6; k += 1) { pen.beginPath(); pen.moveTo(x + k * s * 0.034, y - s * 0.12); pen.lineTo(x + k * s * 0.031, y + s * 0.15); pen.stroke(); }
  }
}

export default {
  id: 'diary',
  name: 'A blue diary',
  book: 'diary',
  room: 'library',
  place: { at: [at[0], at[1] + 0.35 - stand.origin[1], at[2]], turn: stand.anchors.diary.facing + Math.PI },
  line: (f) => {
    const o = f.own;
    if (!f.held) return f.state.bitten ? 'A blue diary. It knows about your fingers' : 'A blue diary. Not yours to read';
    if (!o.wide) return o.shut ? 'It would rather you did not' : 'The corners have been to a great many places';
    return o.b.at === 0 ? 'Spoilers' : f.has('fobwatch') && o.b.at === 4 ? 'It knows you opened the watch' : 'The ink is going as you read it';
  },
  reach: [0.13, 0.05, 0.18],
  hold: { at: [0, 0.01, 0], size: 0.19, face: [Math.PI / 2 - 0.2, 0, 0] },
  parts: { cover: (f) => (f.own.wide ? 'Shut it, before it does' : 'Try it'), right: 'Turn the page', left: 'Back a page' },
  make(f) {
    const o = f.own;
    const cut = heightTex(768, 1092, (pen, w, h) => {
      for (let k = 0; k < 5200; k += 1) { pen.strokeStyle = hash(k * 6.1) > 0.5 ? 'rgba(84,84,84,0.4)' : 'rgba(166,166,166,0.32)'; pen.lineWidth = 1.2; pen.beginPath(); pen.arc(hash(k * 1.3) * w, hash(k * 2.9) * h, 2 + 5 * hash(k * 4.7), hash(k) * TAU, hash(k) * TAU + 2.2); pen.stroke(); }
      // Two leaves of four panels, the top pair glazed, as on the box, framed and sunk.
      const panel = (x, y, pw, ph) => { pen.fillStyle = '#C8C8C8'; pen.fillRect(x - 9, y - 9, pw + 18, ph + 18); pen.fillStyle = '#3A3A3A'; pen.fillRect(x, y, pw, ph); pen.fillStyle = '#6E6E6E'; pen.fillRect(x + 8, y + 8, pw - 16, ph - 16); };
      for (const c of [0, 1]) for (let r = 0; r < 4; r += 1) panel(w * (0.13 + c * 0.41), h * (0.09 + r * 0.213), w * 0.33, h * 0.175);
      pen.strokeStyle = '#D0D0D0';
      pen.lineWidth = 6;
      for (const c of [0, 1]) for (let k = 1; k < 3; k += 1) { pen.beginPath(); pen.moveTo(w * (0.13 + c * 0.41) + (w * 0.33 * k) / 3, h * 0.095); pen.lineTo(w * (0.13 + c * 0.41) + (w * 0.33 * k) / 3, h * 0.26); pen.stroke(); }
      for (const c of [0, 1]) { pen.beginPath(); pen.moveTo(w * (0.13 + c * 0.41), h * 0.178); pen.lineTo(w * (0.46 + c * 0.41), h * 0.178); pen.stroke(); }
      pen.strokeStyle = 'rgba(60,60,60,0.9)';
      pen.lineWidth = 3;
      for (let k = 0; k < 5; k += 1) { const [x, y] = [hash(k * 3.3) * w, hash(k * 8.1) * h]; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 40 * (hash(k) - 0.5), y + 60 * hash(k * 2), x + 120 * (hash(k * 5) - 0.5), y + 90 * (hash(k * 7) - 0.5)); pen.stroke(); }
    }, '#949494');
    const blue = canvasTex(768, 1092, (pen, w, h) => {
      pen.fillStyle = '#1C4290';
      pen.fillRect(0, 0, w, h);
      for (const c of [0, 1]) { pen.fillStyle = '#B9C9D8'; pen.fillRect(w * (0.13 + c * 0.41) + 8, h * 0.09 + 8, w * 0.33 - 16, h * 0.175 - 16); }
      // Rubbed pale at edges and corners, and a ring from a cup.
      for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { const g = pen.createRadialGradient(x, y, 0, x, y, 150); g.addColorStop(0, 'rgba(196,186,170,0.95)'); g.addColorStop(0.4, 'rgba(120,130,160,0.4)'); g.addColorStop(1, 'rgba(60,90,150,0)'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); }
      pen.strokeStyle = 'rgba(40,30,30,0.28)';
      pen.lineWidth = 9;
      pen.beginPath();
      pen.arc(w * 0.62, h * 0.7, 120, 0.4, 5.6);
      pen.stroke();
    });
    const leather = f.finish({ map: blue, rough: 0.42, coat: 0.4, worn: 0.7, dirt: '#0A1630', height: cut, deep: 0.0019, side: THREE.DoubleSide });
    o.fade = 1;
    o.b = book(f, { w: W, h: H, thick: THICK, face: leather, pages: ENTRIES.length * 2, size: [560, 800], ink: '#EFE6D0', page: (i, pen, w, h) => {
      const entry = ENTRIES[Math.floor(i / 2)];
      paper(pen, w, h, { ink: '#EFE6D0', age: 0.7, seed: i + 30 });
      pen.globalAlpha = o.fade;
      const own = hand(pen, { ink: INK, wide: 3.6, seed: i + 3 });
      if (entry.draws === 'spoilers') { if (i % 2) { own.write('Spoilers.', w * 0.52, h * 0.46, 104, { turn: -0.05 }); own.curve([[w * 0.22, h * 0.51], [w * 0.5, h * 0.495], [w * 0.8, h * 0.505]], 3); } } else if (i % 2) drawing(pen, entry.draws, w * 0.52, h * 0.42, w * 0.7);
      else {
        own.write(entry.day, w * 0.47, h * 0.17, 54);
        own.curve([[w * 0.14, h * 0.2], [w * 0.5, h * 0.192], [w * 0.8, h * 0.2]], 2);
        entry.lines.forEach((words, k) => own.write(words, w * 0.1, h * (0.31 + k * 0.085), 46, { align: 'left', width: w * 0.78, turn: -0.01 }));
        for (let k = 0; k < 4; k += 1) own.scrawl(w * 0.1, h * (0.7 + k * 0.065), w * 0.72, 21);
      }
      pen.globalAlpha = 1;
    } });
    f.part('cover', o.b.board);
    f.part('right', o.b.right);
    f.part('left', o.b.left);
    // Brass at its corners, and a ribbon that has marked the same page for years.
    const brass = f.finish({ ink: '#E2BC6A', rough: 0.2, metal: 1, worn: 0.4, dirt: '#4A2E10' });
    const corner = (x, z, turn) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0).lineTo(16, 0).quadraticCurveTo(7, 7, 0, 16).closePath();
      return [new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 1.3, bevelOffset: -1.3, bevelThickness: 0.9, bevelSegments: 5 }).scale(MM, MM, MM).rotateX(-Math.PI / 2), [x, 0, z], [0, turn, 0]];
    };
    f.put(join([corner(W - 0.4 * MM, H / 2 - 0.4 * MM, Math.PI / 2), corner(W - 0.4 * MM, -H / 2 + 0.4 * MM, Math.PI)]), brass, [0, o.b.T / 2 - 0.2 * MM, 0], [0, 0, 0], o.b.cover);
    const path = new THREE.CatmullRomCurve3([[-W / 2 + 0.02, 0.006, H / 2 - 0.02], [-W / 2 + 0.023, 0.006, H / 2 + 0.002], [-W / 2 + 0.028, 0.0026, H / 2 + 0.012], [-W / 2 + 0.036, 0.0016, H / 2 + 0.034]].map((p) => new THREE.Vector3(...p)));
    f.put(sheet((u, v) => { const p = path.getPointAt(v); return [p.x + (u - 0.5) * 0.0055, p.y + 0.0004 * Math.sin(v * 9 + u * 2), p.z]; }, 4, 24), f.finish({ ink: '#9C1C2E', rough: 0.45, worn: 0.3, soft: 0.4, side: THREE.DoubleSide }));
  },
  work(f, part) {
    const o = f.own;
    if (o.b.turning) return;
    if (!o.wide) {
      // It opens where it likes, and the first time only to one word.
      o.wide = true;
      const n = f.state.reads = (f.state.reads ?? -1) + 1;
      o.b.jump(n % ENTRIES.length);
      o.fade = 1;
      o.turns = 0;
      f.say('opens');
      f.spring('swing', 1, (v) => o.b.swing(clamp(v, 0, 1.004)), { stiff: 60, damp: 12, from: o.b.open });
      f.after(5.5, () => goes(f));
      return;
    }
    if (part === 'cover') { shuts(f); return; }
    o.turns += 1;
    if (o.turns > 3) { snaps(f); return; }
    o.fade = 1;
    f.forget('fade');
    if (o.b.turn(part === 'left' ? -1 : 1)) f.say('page');
    else snaps(f);
    f.after(5, () => goes(f));
  },
  every(f) {
    const o = f.own;
    const k = clamp(o.b.open);
    f.hold.at = [-(W / 2) * k, 0.01, 0];
    f.hold.size = 0.19 + 0.045 * k;
  },
  left(f) {
    if (f.own.wide) shuts(f);
    f.own.shut = false;
  },
  sound: {
    opens: (s) => s.noise({ band: 420, to: 900, q: 1, for: 0.35, loud: 0.3, rise: 0.12 }).page({ at: 0.18, loud: 0.25 }),
    page: (s) => s.page(),
    shuts: (s) => s.noise({ band: 1500, to: 500, q: 0.8, for: 0.2, loud: 0.3, rise: 0.1 }).thud({ at: 0.24, loud: 0.45, pitch: 130 }),
    snaps: (s) => s.thud({ loud: 0.9, pitch: 170 }).noise({ band: 1300, q: 0.7, for: 0.07, loud: 0.7 }).ring(2100, { at: 0.02, for: 0.3, loud: 0.08 }),
    fades: (s) => s.noise({ band: 5200, to: 7400, q: 2, for: 1.4, loud: 0.09, rise: 0.6 }),
  },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.24, y - s * 0.34, s * 0.48, s * 0.68);
    h.line([x - s * 0.2, y - s * 0.34], [x - s * 0.2, y + s * 0.34]);
    for (const c of [0, 1]) for (let r = 0; r < 4; r += 1) h.box(x - s * 0.155 + c * s * 0.19, y - s * 0.29 + r * s * 0.15, s * 0.15, s * 0.115, 1.1);
    h.shade(x + s * 0.24, y - s * 0.3, s * 0.05, s * 0.64, 4);
  },
};

// Read long enough, the ink goes back where it came from.
function goes(f) {
  const o = f.own;
  if (!o.wide || o.b.turning || !f.held) return;
  f.say('fades');
  let last = -1;
  f.run('fade', 2.2, (p) => {
    const n = Math.floor(p * 14);
    if (n === last) return;
    last = n;
    o.fade = 1 - p;
    o.b.draw();
  }, { then: () => { o.fade = 0; } });
}
function shuts(f) {
  const o = f.own;
  o.wide = false;
  f.stop('leaf');
  f.forget('fade');
  f.say('shuts');
  f.spring('swing', 0, (v) => o.b.swing(clamp(v, 0, 1.004)), { stiff: 120, damp: 22, from: o.b.open });
}
function snaps(f) {
  const o = f.own;
  o.wide = false;
  o.shut = true;
  f.state.bitten = true;
  f.stop('leaf');
  f.forget('fade');
  f.spring('swing', 0, (v) => o.b.swing(clamp(Math.abs(v), 0, 1.004)), { stiff: 700, damp: 34, from: o.b.open });
  f.after(0.1, () => f.say('snaps'));
}
