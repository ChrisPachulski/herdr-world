// A postcard from Barcelona: the planet, not the city. Two suns over a purple sea; touched, the
// picture goes on with its evening, and a dog with no nose crosses the beach. On the back, a few lines in a
// different hand each time it is picked up, and a stamp whose blue box does not always stay on it.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { ZERO } from '../plan.js';
import { FACE } from '../kit.js';
import { MM, TAU, clamp, hand, hash, join, lerp, paper, sheet, smooth } from './kit.js';

const W = 148, H = 105;
const PIC = [888, 630];
const mix = (a, b, k) => 'rgb(' + a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',') + ')';

// The beach, e of the way through its evening, with the dog at x across (or none).
function beach(pen, w, h, e, dog, t) {
  const sky = pen.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, mix([38, 104, 140], [16, 12, 44], e));
  sky.addColorStop(0.6, mix([236, 170, 120], [120, 48, 110], e));
  sky.addColorStop(1, mix([255, 214, 150], [240, 110, 70], e));
  pen.fillStyle = sky;
  pen.fillRect(0, 0, w, h * 0.6);
  for (let k = 0; k < 60; k += 1) {
    pen.fillStyle = 'rgba(255,246,220,' + (e * (0.3 + 0.7 * hash(k * 3.1)) * (0.7 + 0.3 * Math.sin(t * 3 + k))).toFixed(3) + ')';
    pen.fillRect(hash(k * 7.7) * w, hash(k * 5.3) * h * 0.4, 2.4, 2.4);
  }
  // The suns, the small one always a little behind.
  for (const [x, y, r, ink, late] of [[0.66, 0.34, 0.1, [255, 244, 206], 0], [0.83, 0.42, 0.05, [255, 196, 140], 0.12]]) {
    const cy = h * (y + (0.34 + late * 0.2) * e);
    const glow = pen.createRadialGradient(w * x, cy, 0, w * x, cy, h * r * 3.4);
    glow.addColorStop(0, 'rgba(255,236,190,0.75)');
    glow.addColorStop(1, 'rgba(255,190,120,0)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, h * 0.6);
    pen.save();
    pen.beginPath();
    pen.rect(0, 0, w, h * 0.6);
    pen.clip();
    pen.fillStyle = mix(ink, [255, 150, 90], e);
    pen.beginPath();
    pen.arc(w * x, cy, h * r, 0, TAU);
    pen.fill();
    pen.restore();
  }
  // Rocks on the skyline, like combs of glass.
  pen.fillStyle = mix([110, 70, 120], [34, 18, 54], e);
  pen.beginPath();
  pen.moveTo(0, h * 0.6);
  for (const [x, y] of [[0, 0.5], [0.05, 0.36], [0.075, 0.48], [0.11, 0.3], [0.15, 0.47], [0.19, 0.42], [0.24, 0.55], [0.34, 0.6]]) pen.lineTo(w * x, h * y);
  pen.fill();
  const sea = pen.createLinearGradient(0, h * 0.6, 0, h * 0.84);
  sea.addColorStop(0, mix([150, 84, 150], [70, 30, 90], e));
  sea.addColorStop(1, mix([74, 34, 104], [24, 12, 48], e));
  pen.fillStyle = sea;
  pen.fillRect(0, h * 0.6, w, h * 0.25);
  for (let k = 0; k < 130; k += 1) {
    const y = h * (0.605 + 0.22 * hash(k * 2.3) ** 1.4);
    const near = (y - h * 0.6) / (h * 0.24);
    const x = (hash(k * 5.9) + 0.012 * Math.sin(t * 1.4 + k)) * w;
    const lit = Math.exp(-(((x / w - 0.68) / (0.08 + near * 0.14)) ** 2));
    pen.fillStyle = 'rgba(255,' + Math.round(lerp(210, 150, e)) + ',' + Math.round(lerp(190, 120, e)) + ',' + (0.12 + 0.75 * lit * (0.6 + 0.4 * Math.sin(t * 4 + k * 2.1))).toFixed(3) + ')';
    pen.fillRect(x, y, 10 + 46 * near, 1.5 + 3 * near);
  }
  const sand = pen.createLinearGradient(0, h * 0.82, 0, h);
  sand.addColorStop(0, mix([150, 96, 104], [60, 30, 60], e));
  sand.addColorStop(0.16, mix([236, 200, 150], [120, 76, 92], e));
  sand.addColorStop(1, mix([214, 168, 112], [84, 48, 66], e));
  pen.fillStyle = sand;
  pen.beginPath();
  pen.moveTo(0, h);
  for (let x = 0; x <= w; x += 12) pen.lineTo(x, h * (0.835 + 0.008 * Math.sin(x * 0.012 + t * 0.8)));
  pen.lineTo(w, h);
  pen.fill();
  // Two deckchairs, a parasol.
  pen.strokeStyle = mix([80, 50, 40], [30, 16, 26], e);
  pen.lineWidth = 5;
  for (const x of [0.17, 0.27]) {
    pen.beginPath();
    pen.moveTo(w * x, h * 0.95); pen.lineTo(w * (x + 0.055), h * 0.83);
    pen.moveTo(w * (x + 0.06), h * 0.95); pen.lineTo(w * (x + 0.005), h * 0.86);
    pen.stroke();
    pen.fillStyle = mix(x > 0.2 ? [214, 60, 60] : [40, 90, 170], [50, 24, 40], e * 0.8);
    pen.beginPath();
    pen.moveTo(w * (x + 0.05), h * 0.835); pen.lineTo(w * (x + 0.066), h * 0.85); pen.quadraticCurveTo(w * (x + 0.045), h * 0.92, w * (x + 0.018), h * 0.915); pen.quadraticCurveTo(w * (x + 0.035), h * 0.89, w * (x + 0.05), h * 0.835);
    pen.fill();
  }
  if (dog !== null) {
    // The dog: legs going, tail up, a face that stops where a nose should start.
    const x = w * dog, y = h * 0.93 + Math.abs(Math.sin(t * 11)) * -4;
    pen.fillStyle = mix([92, 56, 34], [34, 18, 20], e);
    const blob = (dx, dy, rx, ry, turn = 0) => { pen.beginPath(); pen.ellipse(x + dx, y + dy, rx, ry, turn, 0, TAU); pen.fill(); };
    blob(0, -26, 30, 13);
    blob(30, -44, 14, 13);
    blob(24, -40, 5, 13, 0.5);
    blob(-32, -40, 4, 13, 0.5 + 0.35 * Math.sin(t * 16));
    for (const [dx, k] of [[-20, 0], [-14, 2.2], [16, 1.2], [22, 3.4]]) { pen.save(); pen.translate(x + dx, y - 18); pen.rotate(0.6 * Math.sin(t * 11 + k)); pen.fillRect(-3, 0, 6, 21); pen.restore(); }
    pen.fillStyle = '#FFFFFF';
    pen.beginPath();
    pen.arc(x + 35, y - 47, 2.6, 0, TAU);
    pen.fill();
  }
}
function front(pen, w, h, e = 0, dog = null, t = 0) {
  beach(pen, w, h, e, dog, t);
  // Printed: its white border, its name twice over, a little out of register, a fold at one corner.
  pen.strokeStyle = '#F6EFDC';
  pen.lineWidth = 34;
  pen.strokeRect(0, 0, w, h);
  pen.textAlign = 'left';
  pen.font = 'italic 800 104px ' + FACE;
  for (const [dx, ink] of [[5, 'rgba(60,20,60,0.55)'], [0, '#FFF6E2']]) { pen.fillStyle = ink; pen.fillText('Barcelona', 52 + dx, 140 + dx); }
  pen.font = 'italic 600 34px ' + FACE;
  pen.fillStyle = '#FFF0D0';
  pen.fillText('the planet, not the city', 60, 186);
  pen.fillStyle = 'rgba(120,86,40,0.10)';
  for (let k = 0; k < 240; k += 1) pen.fillRect(hash(k * 3.3) * w, hash(k * 1.7) * h, 2, 2);
}

// Who wrote it, and what: a different one each time.
const LETTERS = [
  { to: 'You', lines: ['The dogs here really', 'have no noses. Nobody', 'laughs twice. The chips', 'are blue. Come and see.'], by: 'R. x', ink: '#1E3A8C' },
  { to: 'Whoever finds this', lines: ['Wish you were here.', 'You were, actually. Next', 'Tuesday. Bring a towel', 'and do not trust the crab.'], by: 'D.', ink: '#2A2A2A' },
  { to: 'Mum', lines: ['Weather nice, both suns.', 'Not in any danger at all.', 'Back before I left. Please', 'record my programme.'], by: 'love, M.', ink: '#7A1E4C' },
  { to: 'The Bedside Table', lines: ['Posted 1912. Forwarded', 'twice, once by a whale.', 'If this is late, it is', 'still early somewhere.'], by: 'D.', ink: '#1E5A3C' },
  { to: 'Oi', lines: ['He said a beach. This is', 'a beach with TIDES THAT', 'TALK. I have told them', 'what I think of them.'], by: 'D.N.', ink: '#8C2A1E' },
];
function back(pen, w, h, n, night) {
  const letter = LETTERS[n % LETTERS.length];
  paper(pen, w, h, { ink: '#F2EAD6', age: 0.6, seed: 21 });
  const own = hand(pen, { ink: letter.ink, wide: 2.2, seed: n + 2 });
  const rule = hand(pen, { ink: 'rgba(70,58,46,0.6)', wide: 1.6, seed: 5, wobble: 0 });
  rule.line([w * 0.53, h * 0.1], [w * 0.53, h * 0.92]);
  pen.fillStyle = 'rgba(70,58,46,0.75)';
  pen.textAlign = 'center';
  pen.font = '600 17px ' + FACE;
  pen.fillText('PRINTED ON THE NIGHT SIDE  .  PLEASE DO NOT FEED THE TIDE', w * 0.5, h * 0.965);
  own.write('Dear ' + letter.to + ',', w * 0.05, h * 0.19, 50, { align: 'left', width: w * 0.44 });
  const lines = night ? [...letter.lines.slice(0, 3), 'PS. Go to sleep.'] : letter.lines;
  lines.forEach((words, k) => own.write(words, w * 0.055, h * (0.315 + k * 0.118), 44, { align: 'left', width: w * 0.45, turn: -0.012 }));
  own.write(letter.by, w * 0.46, h * 0.86, 56, { align: 'right' });
  for (const [k, words] of ['The TARDIS', 'By the bed', 'Same place,', 'some other time'].entries()) {
    rule.line([w * 0.57, h * (0.555 + k * 0.105)], [w * 0.95, h * (0.555 + k * 0.105)]);
    own.write(words, w * 0.585, h * (0.54 + k * 0.105), 42, { align: 'left', width: w * 0.36 });
  }
  // Its postmark, half over the stamp.
  pen.strokeStyle = 'rgba(40,36,60,0.6)';
  pen.lineWidth = 3;
  for (const r of [58, 42]) { pen.beginPath(); pen.arc(w * 0.72, h * 0.22, r, 0, TAU); pen.stroke(); }
  pen.fillStyle = 'rgba(40,36,60,0.7)';
  pen.font = '700 19px ' + FACE;
  pen.fillText('5 000 000', w * 0.72, h * 0.215);
  pen.fillText('AND 2', w * 0.72, h * 0.25);
  for (let k = 0; k < 4; k += 1) { pen.beginPath(); for (let x = 0; x < 150; x += 6) pen.lineTo(w * 0.79 + x, h * (0.16 + k * 0.036) + 5 * Math.sin(x * 0.09)); pen.stroke(); }
}
// The stamp: a blue box on a pale ground, there by b.
function stamp(pen, w, h, b) {
  pen.fillStyle = '#EFE6CE';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C8D6DE';
  pen.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.84);
  pen.globalAlpha = b;
  pen.fillStyle = '#1C3F7C';
  pen.fillRect(w * 0.28, h * 0.26, w * 0.44, h * 0.6);
  pen.fillRect(w * 0.25, h * 0.2, w * 0.5, h * 0.08);
  pen.fillRect(w * 0.32, h * 0.15, w * 0.36, h * 0.06);
  pen.fillStyle = '#FFF4C0';
  pen.fillRect(w * 0.47, h * 0.1, w * 0.06, h * 0.05);
  for (const x of [0.32, 0.53]) { pen.fillStyle = '#F2F6FA'; pen.fillRect(w * x, h * 0.32, w * 0.15, h * 0.1); pen.fillStyle = '#122C5C'; for (let k = 0; k < 3; k += 1) pen.fillRect(w * x, h * (0.45 + k * 0.135), w * 0.15, h * 0.11); }
  pen.globalAlpha = 1;
  pen.fillStyle = '#4A3A2A';
  pen.textAlign = 'center';
  pen.font = '700 ' + Math.round(h * 0.075) + 'px ' + FACE;
  pen.fillText('AIR, SEA & TIME', w / 2, h * 0.975, w * 0.9);
}

const redraw = (texture, act) => {
  const pen = texture.image?.getContext?.('2d');
  if (!pen) return;
  act(pen, texture.image.width, texture.image.height);
  texture.needsUpdate = true;
};

export default {
  id: 'postcard',
  name: 'Postcard from Barcelona',
  room: 'zero',
  light: { level: 0.72 },
  place: { at: [ZERO.at[0] - 1.6, 1.25, ZERO.at[1] - 2.43], turn: 0.5 },
  line: (f) => (!f.held ? 'Postcard from Barcelona. The planet' : f.own.turned ? 'Someone else wrote it, last time' : 'The suns are very nearly down'),
  reach: [0.15, 0.03, 0.11],
  hold: { at: [0, 0, 0], size: 0.142 },
  parts: {
    stamp: (f) => (f.own.gone ? 'It was there a moment ago' : 'The stamp. It hums'),
    picture: (f) => (f.own.evening ? 'No nose. See?' : 'Touch the sea'),
  },
  make(f) {
    const o = f.own;
    Object.assign(o, { turned: false, gone: false, box: 1, evening: false, e: 0 });
    // Bowed a little from its journey, one corner turned up.
    const at = (side) => (u, v) => {
      const [x, z] = [(u - 0.5) * W * MM * side, (0.5 - v) * H * MM];
      const far = side > 0 ? u : 1 - u;
      const k = clamp((far + (1 - v) - 1.72) / 0.28);
      const bow = 1.3 * MM * (1 - (2 * u - 1) ** 2);
      return [x, bow + (side > 0 ? 1.0 : 0.7) * MM + 5 * MM * k * k, z];
    };
    o.front = canvasTex(...PIC, (pen, w, h) => front(pen, w, h));
    o.back = canvasTex(...PIC, (pen, w, h) => back(pen, w, h, 0, false));
    const face = sheet(at(1), 20, 10);
    const pictured = f.put(face, f.finish({ map: o.front, ink: '#E8E2D8', rough: 0.35, coat: 0.55, worn: 0.2, dirt: '#8A6A40', soft: 0.4 }));
    f.part('picture', pictured);
    f.put(sheet(at(-1), 20, 10), f.finish({ map: o.back, ink: '#DDD6CA', rough: 0.85, worn: 0.2, dirt: '#8A6A40', soft: 0.5 }));
    o.stamped = canvasTex(256, 304, (pen, w, h) => stamp(pen, w, h, 1));
    // Its edge torn along the holes.
    const teeth = join([[new THREE.PlaneGeometry(21 * MM, 25 * MM)], ...Array.from({ length: 34 }, (_, k) => {
      const side = k % 4, n = side % 2 ? 8 : 9, i = Math.floor(k / 4);
      const u = (i + 0.5) / n - 0.5;
      const g = new THREE.CircleGeometry(0.85 * MM, 8);
      const [x, y] = side === 0 ? [u * 21, 12.5] : side === 1 ? [10.5, u * 25] : side === 2 ? [u * 21, -12.5] : [-10.5, u * 25];
      for (let q = 0; q < g.attributes.uv.count; q += 1) g.attributes.uv.setXY(q, 0.02, 0.5);
      return [g, [x * MM, y * MM, 0]];
    })]).rotateX(Math.PI / 2).rotateY(Math.PI);
    const s = f.put(teeth, f.finish({ map: o.stamped, rough: 0.6, worn: 0.1, soft: 0.4, side: THREE.DoubleSide }), [-61 * MM, 0.35 * MM, -37 * MM]);
    f.part('stamp', s, 0.004);
  },
  work(f, part) {
    const o = f.own;
    if (part === 'stamp' && o.turned) {
      // It goes as it always does: in and out, in and out, and is not there.
      f.say(o.gone ? 'lands' : 'leaves');
      const to = o.gone ? 1 : 0;
      const from = o.box;
      o.gone = !o.gone;
      f.run('stamp', 2.6, (p) => {
        o.box = clamp(lerp(from, to, p) + 0.42 * Math.sin(p * TAU * 3) * Math.sin(p * Math.PI));
        redraw(o.stamped, (pen, w, h) => stamp(pen, w, h, o.box));
      }, { ease: (p) => p });
      return;
    }
    if (part === 'picture' && !o.turned && !o.evening) {
      o.evening = true;
      f.say('sea');
      f.after(3.1, () => { if (o.evening) f.say('dog'); });
      f.run('evening', 9, (p) => {
        o.e = smooth(clamp(p * 2.2)) * (1 - smooth(clamp((p - 0.86) / 0.14)));
        const dog = p > 0.3 && p < 0.82 ? lerp(-0.08, 1.08, (p - 0.3) / 0.52) : null;
        redraw(o.front, (pen, w, h) => front(pen, w, h, o.e, dog, f.t));
      }, { ease: (p) => p, then: () => { o.evening = false; redraw(o.front, (pen, w, h) => front(pen, w, h)); } });
      return;
    }
    o.turned = !o.turned;
    f.say('card');
    f.turnTo([0, o.turned ? Math.PI : 0, 0], 0.6);
  },
  taken(f) {
    const n = f.state.read = (f.state.read ?? -1) + 1;
    redraw(f.own.back, (pen, w, h) => back(pen, w, h, n, f.hour < 6 || f.hour >= 22));
  },
  left(f) {
    const o = f.own;
    o.turned = false;
    if (f.tracks.has('evening')) f.stop('evening');
    if (o.gone || f.tracks.has('stamp')) { f.forget('stamp'); o.gone = false; o.box = 1; redraw(o.stamped, (pen, w, h) => stamp(pen, w, h, 1)); }
  },
  sound: {
    card: (s) => s.noise({ band: 2600, to: 1600, q: 1, for: 0.12, loud: 0.3, rise: 0.02 }),
    leaves: (s) => { for (let k = 0; k < 3; k += 1) s.noise({ band: 420, to: 1300, q: 5, at: k * 0.8, for: 0.42, loud: 0.5 - k * 0.12, rise: 0.2 }).noise({ band: 1200, to: 360, q: 5, at: k * 0.8 + 0.4, for: 0.38, loud: 0.42 - k * 0.12, rise: 0.12 }); },
    lands: (s) => { for (let k = 0; k < 3; k += 1) s.noise({ band: 420, to: 1300, q: 5, at: k * 0.8, for: 0.42, loud: 0.26 + k * 0.1, rise: 0.2 }).noise({ band: 1200, to: 360, q: 5, at: k * 0.8 + 0.4, for: 0.38, loud: 0.22 + k * 0.1, rise: 0.12 }); s.thud({ at: 2.45, loud: 0.5, pitch: 90 }); },
    sea: (s) => { for (let k = 0; k < 3; k += 1) s.noise({ band: 500, to: 1500, q: 0.5, at: k * 2.6, for: 2.5, loud: 0.3, rise: 1.1, pan: Math.sin(k * 2) * 0.5 }); },
    dog: (s) => { for (const at of [0, 0.28, 1.5]) s.tone({ wave: 'sawtooth', pitch: 420, to: 210, band: 900, q: 2, at, for: 0.13, loud: 0.5 }).noise({ band: 1100, q: 2, at, for: 0.09, loud: 0.3 }); },
  },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.4, y - s * 0.27, s * 0.8, s * 0.54);
    h.loop(x + s * 0.12, y - s * 0.06, s * 0.07);
    h.loop(x + s * 0.26, y + s * 0.0, s * 0.035);
    h.line([x - s * 0.4, y + s * 0.08], [x + s * 0.4, y + s * 0.08]);
    for (let k = 0; k < 5; k += 1) h.line([x + s * (0.02 + k * 0.04), y + s * (0.11 + k * 0.022)], [x + s * (0.2 + k * 0.02), y + s * (0.11 + k * 0.022)], 0.8);
    h.curve([[x - s * 0.38, y + s * 0.08], [x - s * 0.32, y - s * 0.1], [x - s * 0.27, y + s * 0.02], [x - s * 0.22, y - s * 0.14], [x - s * 0.14, y + s * 0.08]]);
  },
};
