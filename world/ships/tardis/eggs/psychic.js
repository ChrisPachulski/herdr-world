// Psychic paper: a leather wallet gone soft at the corners, and in it a card that is blank until it is
// looked at. Then it says what the reader needs it to: who waits on them, what they are, what they
// were told at bedtime. Asked too often it says something no one would believe, and shorts out.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { FACE } from '../kit.js';
import { MM, TAU, bend, clamp, hash, heightTex, weld, paper, script, sheet, slab } from './kit.js';

const W = 98, H = 70;                               // the wallet shut, in millimetres
const N = 24;                                       // quads across a cover, enough to bend
const PAGE = [768, 540];
const OFFSET = 19 * MM;

// What it says, asked again and again: [big words, small words, what the owner is told]. The first
// is always who needs them.
function says(f, n) {
  const { drive } = f;
  const working = (drive.sessions ?? []).filter((entry) => entry.status === 'working').length;
  const night = f.hour < 6 || f.hour >= 22;
  const first = f.waiting ? [f.waiting, 'is waiting for you', 'It knows who is asking for you']
    : working ? [working === 1 ? 'One at work' : working + ' at work', 'nobody needs you yet', 'All quiet, it says']
      : ['All access', 'the bearer owns the place', 'It says what you need'];
  const where = drive.phase === 'docked' ? ['Parking permit', 'one police box, any century', 'Good for any street, any century']
    : drive.phase === 'orbit' ? ['Visitor: ground floor', 'please wipe both feet', 'A visitor\'s pass, for down there']
      : ['One single, no return', 'mind the turbulence', 'A ticket. Hold on to the rail'];
  const list = [
    first,
    ['Inspector of Inspectors', 'please don\'t get up', 'Everyone stands up for this one'],
    where,
    null,                                           // nothing at all
    night ? ['Go to bed', 'it will all be there tomorrow', 'It has a point'] : ['Do have lunch', 'nobody saves a world hungry', 'It has a point'],
    f.sonic ? ['Licensed: one screwdriver', 'not a weapon, never a toy', 'It covers the thing in your other hand'] : ['Guest of honour', 'table four, by the window', 'You are expected somewhere'],
    ['Universally admired, a', 'steady and mature adult', 'A lie too big. Even the paper won\'t'],
  ];
  return list[n % list.length];
}
const LAST = 6;                                     // the lie that shorts it

// A last instruction left in the wallet. Broad felt tip, the downstrokes
// meeting at different heights and the bowl of the D left just open.
function ward(pen) {
  pen.save();
  pen.translate(0, -48);
  pen.scale(1, 1.2);
  pen.lineCap = pen.lineJoin = 'round';
  pen.strokeStyle = '#222634';
  pen.lineWidth = 10;
  pen.beginPath();
  pen.moveTo(178, 153); pen.lineTo(189, 227); pen.lineTo(219, 176);
  pen.lineTo(245, 224); pen.lineTo(279, 157);
  pen.moveTo(290, 234); pen.lineTo(351, 134); pen.lineTo(357, 235);
  pen.moveTo(315, 193); pen.lineTo(363, 196);
  pen.moveTo(391, 227); pen.lineTo(402, 171);
  pen.bezierCurveTo(468, 162, 490, 185, 403, 192); pen.lineTo(469, 228);
  pen.moveTo(500, 231); pen.lineTo(513, 178);
  pen.moveTo(503, 177); pen.bezierCurveTo(591, 174, 598, 198, 494, 226);
  pen.stroke();
  pen.beginPath();
  pen.moveTo(300, 299); pen.bezierCurveTo(379, 280, 352, 316, 291, 356);
  pen.quadraticCurveTo(325, 350, 363, 355);
  pen.moveTo(446, 296); pen.bezierCurveTo(384, 291, 366, 380, 436, 353);
  pen.bezierCurveTo(480, 330, 438, 306, 412, 350);
  pen.stroke();
  pen.restore();
}

// Draw p of the way through the words coming up, like ink through blotting paper.
function draw(f, p) {
  const pen = f.own.words.image?.getContext?.('2d');
  if (!pen) return;
  const [w, h] = PAGE;
  pen.clearRect(0, 0, w, h);
  const now = f.own.now;
  if (now) {
    const wavy = f.own.shorts ? 1 : 0;
    pen.save();
    pen.fillStyle = pen.strokeStyle = '#161823';
    pen.textAlign = 'center';
    for (const [words, y, size, from] of [[now[0].toUpperCase(), 0.45, 98, 0], [now[1], 0.64, 44, 0.35]]) {
      const q = clamp((p - from) / 0.65);
      let px = size;
      const face = (own) => '600 ' + own + 'px "Chalkboard SE", "Comic Sans MS", sans-serif';
      pen.font = face(px);
      while (px > 18 && pen.measureText(words).width > w * 0.86) { px -= 3; pen.font = face(px); }
      const wide = pen.measureText(words).width || 1;
      let x = w / 2 - wide / 2;
      pen.textAlign = 'left';
      for (let i = 0; i < words.length; i += 1) {
        const letter = words[i];
        const k = clamp(q * (words.length + 5) - i, 0, 5) / 5;
        pen.globalAlpha = k * (wavy ? 0.9 : 1);
        pen.save();
        pen.translate(x, h * y + (1 - k) * 7 + wavy * Math.sin(i * 1.3 + f.t * 9) * 16 + px * 0.06 * (hash(i) - 0.5));
        pen.rotate(0.11 * (hash(7 * i) - 0.5));
        pen.transform(1, 0, -0.12, 0.9 + 0.16 * hash(i + 2), 0, 0);
        pen.fillText(letter, 0, 0);
        pen.restore();
        x += pen.measureText(letter).width;
      }
    }
    pen.globalAlpha = 0.55 * clamp(p * 2 - 1);
    if (!wavy) {
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(w * 0.2, h * 0.74);
      pen.lineTo(w * 0.8, h * 0.74);
      pen.stroke();
      script(pen, w * 0.86, h * 0.84, h * 0.09, f.own.asked + 2, { ink: '#7A2A3A', weight: 2, words: 4 });
    } else {
      // The lie shorts it: crackling lines all over.
      pen.lineWidth = 3;
      for (let k = 0; k < 7; k += 1) {
        pen.beginPath();
        for (let x = 0; x <= w; x += 24) pen.lineTo(x, h * (0.12 + k * 0.125) + (hash(x + k * 91 + Math.floor(f.t * 14)) - 0.5) * 46);
        pen.stroke();
      }
    }
    pen.restore();
  }
  f.own.words.needsUpdate = true;
}

// The upper cover, bent round the fold: u along it from the fold, its free corners rounded; lift is how
// far under the leather the lining lies, the two meeting at the edge.
const cover = (open, lift) => (u, v) => {
  u = 1 - (1 - u) ** 2;                             // closer together toward the free edge, for its corners
  const s = u * W * MM;
  const past = Math.max(0, u * W - (W - 5)) / 5;
  const half = (H / 2 - 5 + 5 * Math.sqrt(Math.max(0, 1 - past * past))) * MM;
  const depth = lift * Math.min(1, 6 * Math.min(v, 1 - v), 9 * (1 - u) + 0.02);
  const a = open * Math.PI;
  const r = 3.2 * MM;                               // the fold is round, never a crease
  const bow = Math.sin(u * Math.PI) * (1 - open) * 1.4 * MM + Math.sin(open * Math.PI) * Math.sin(u * Math.PI) * 5 * MM;
  return [-W / 2 * MM + Math.cos(a) * s + Math.sin(a) * r * 0.4, r + Math.sin(a) * s + Math.cos(a) * (r + depth) + bow, (v - 0.5) * 2 * half];
};

function make(f) {
  const grain = heightTex(512, 384, (pen, w, h) => {
    for (let k = 0; k < 2600; k += 1) {
      const [x, y, r] = [hash(k * 1.3) * w, hash(k * 2.9) * h, 2 + 5 * hash(k * 4.7)];
      pen.strokeStyle = hash(k * 6.1) > 0.5 ? 'rgba(70,70,70,0.5)' : 'rgba(170,170,170,0.35)';
      pen.lineWidth = 1.1;
      pen.beginPath();
      pen.arc(x, y, r, hash(k) * TAU, hash(k) * TAU + 2.4);
      pen.stroke();
    }
    // The stitching round its edge, each stitch sunk at its ends, and a crease from being sat on.
    for (const [x0, y0, x1, y1] of [[18, 18, w - 18, 18], [18, h - 18, w - 18, h - 18], [w - 18, 18, w - 18, h - 18]]) {
      const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 13);
      for (let k = 0; k < n; k += 1) {
        const [x, y] = [x0 + ((x1 - x0) * (k + 0.5)) / n, y0 + ((y1 - y0) * (k + 0.5)) / n];
        const along = Math.abs(x1 - x0) > Math.abs(y1 - y0);
        pen.fillStyle = '#383838';
        pen.fillRect(x - (along ? 6 : 3), y - (along ? 3 : 6), along ? 12 : 6, along ? 6 : 12);
        pen.fillStyle = '#E0E0E0';
        pen.fillRect(x - (along ? 4 : 1.5), y - (along ? 1.5 : 4), along ? 8 : 3, along ? 3 : 8);
      }
    }
    // Pressed into one corner, almost worn away, a seal.
    script(pen, w * 0.8, h * 0.7, h * 0.13, 14, { ink: 'rgba(52,52,52,0.85)', weight: 1.6, words: 5 });
    pen.strokeStyle = 'rgba(50,50,50,0.8)';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(w * 0.2, h);
    pen.quadraticCurveTo(w * 0.42, h * 0.5, w * 0.3, 0);
    pen.stroke();
  });
  // Faded blue thread, with a little exposed hide along the binding.
  const seams = canvasTex(512, 384, (pen, w, h) => {
    pen.fillStyle = '#1B2C3D';
    pen.fillRect(0, 0, w, h);
    pen.lineWidth = 7;
    pen.strokeStyle = '#425461';
    pen.strokeRect(5, 5, w - 10, h - 10);
    pen.strokeStyle = '#080E18';
    pen.strokeRect(14, 14, w - 28, h - 28);
    pen.setLineDash([9, 5]);
    pen.lineWidth = 2.5;
    pen.strokeStyle = '#677782';
    pen.strokeRect(14, 14, w - 28, h - 28);
  });
  const leather = f.finish({ map: seams, rough: 0.83, worn: 0.54, dirt: '#080F1A', height: grain, deep: 0.00024, side: THREE.DoubleSide });
  const lining = f.finish({ ink: '#142030', rough: 0.88, worn: 0.44, dirt: '#08131E', height: grain, deep: 0.00015 });
  const o = f.own;
  Object.assign(o, { open: 0.99, now: null, asked: 0, at: 0, shorts: false });

  o.lower = f.put(weld([slab(W * MM, H * MM, 1.7 * MM, { round: 5 * MM, edge: 0.7 * MM })]).rotateX(-Math.PI / 2), leather, [0, 0.85 * MM, 0]);
  o.upper = f.put(sheet(cover(o.open, 0), N, 8), leather);
  o.within = f.put(sheet(cover(o.open, -1.1 * MM), N, 8), lining);
  // Its grain lies as evenly as the leather does, however the points of the sheet are spaced.
  for (const { uv } of [o.upper.geometry.attributes, o.within.geometry.attributes]) for (let i = 0; i < uv.count; i += 1) uv.setX(i, 1 - (1 - uv.getX(i)) ** 2);
  // The pocket on the inner side of the lid, with the corners of a ticket and a library card in it; they go with the lid.
  const pocket = (u0, u1, v0, v1, up) => (open) => {
    const surface = cover(open, up * MM);
    return (u, v) => surface(1 - Math.sqrt(1 - (u1 - (u1 - u0) * u)), v1 - (v1 - v0) * v);
  };
  const stub = canvasTex(256, 128, (pen, w, h) => { paper(pen, w, h, { ink: '#E8C98A', age: 0.8, seed: 3 }); pen.fillStyle = '#7A2A1E'; pen.font = '700 34px ' + FACE; pen.textAlign = 'center'; pen.fillText('ADMIT  ALL', w / 2, 52); pen.font = '600 20px ' + FACE; pen.fillText('ROW 0  SEAT 0', w / 2, 86); });
  const card = canvasTex(256, 128, (pen, w, h) => { paper(pen, w, h, { ink: '#D8E0DC', age: 0.6, seed: 8 }); pen.fillStyle = '#24405C'; pen.font = '700 26px ' + FACE; pen.textAlign = 'center'; pen.fillText('THE LIBRARY', w / 2, 46); pen.font = '600 18px ' + FACE; pen.fillText('4 022 overdue', w / 2, 80); });
  o.kept = [[pocket(0.12, 0.62, 0.13, 0.62, -1.5), f.finish({ map: stub, ink: '#D8D0C0', rough: 0.8, soft: 0.4, side: THREE.DoubleSide })], [pocket(0.38, 0.86, 0.2, 0.7, -1.9), f.finish({ map: card, ink: '#D8D0C0', rough: 0.6, soft: 0.4, side: THREE.DoubleSide })], [pocket(0.05, 0.94, 0.42, 0.95, -2.4), leather]].map(([at, m]) => ({ at, mesh: f.put(sheet(at(o.open), 6, 10), m) }));

  // The card, a hair thicker than it should be, in its frame.
  f.put(slab((W - 7) * MM, (H - 7) * MM, 1.1 * MM, { round: 3.5 * MM, edge: 0.4 * MM }).rotateX(-Math.PI / 2), lining, [1 * MM, 2.1 * MM, 0]);
  const blank = canvasTex(...PAGE, (pen, w, h) => {
    paper(pen, w, h, { ink: '#CCCBD9', age: 0.65, seed: 4 });
    for (let k = 0; k < 55; k += 1) {
      const x = hash(k + 1) * w, y = hash(k + 19) * h;
      const smudge = pen.createRadialGradient(x, y, 0, x, y, 24 + 107 * hash(k + 42));
      smudge.addColorStop(0, k % 3 ? 'rgba(255,251,242,0.24)' : 'rgba(83,68,68,0.13)');
      smudge.addColorStop(1, 'rgba(114,103,104,0)');
      pen.fillStyle = smudge;
      pen.fillRect(x - 132, y - 132, 264, 264);
    }
    // Ridges catch light on one side, soot from the frame settles in the other.
    for (const [x, y, a, length] of [[0, 402, -0.54, 470], [515, 0, 1.72, 550], [615, 540, -0.91, 292], [80, 0, 1.15, 225]]) {
      pen.save();
      pen.translate(x, y);
      pen.rotate(a);
      const g = pen.createLinearGradient(0, -21, 0, 21);
      g.addColorStop(0, 'rgba(87,79,76,0)');
      g.addColorStop(0.47, 'rgba(87,79,76,0.11)');
      g.addColorStop(0.52, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = g;
      pen.fillRect(0, -21, length, 42);
      pen.restore();
    }
  });
  f.put(slab(80 * MM, 56 * MM, 0.6 * MM, { round: 2 * MM, edge: 0.2 * MM }).rotateX(-Math.PI / 2), f.finish({ map: blank, rough: 0.91, worn: 0.21, soft: 0.5 }), [2 * MM, 2.8 * MM, 0]);
  o.words = canvasTex(...PAGE, ward);
  f.put(new THREE.PlaneGeometry(79 * MM, 55 * MM).rotateX(-Math.PI / 2), f.finish({ map: o.words, clear: true, rough: 0.8, worn: 0 }), [2 * MM, 3.2 * MM, 0]);
  // The frame's lip over the card's edge.
  const lip = (w, d, x, z) => [slab(w * MM, d * MM, 0.9 * MM, { round: 1.2 * MM, edge: 0.35 * MM }).rotateX(-Math.PI / 2), [x * MM, 3.3 * MM, z * MM]];
  const rim = weld([lip(W - 7, 5, 1, -29), lip(W - 7, 5, 1, 29), lip(5, H - 7, 44.5, 0), lip(5, H - 7, -42.5, 0)]);
  // Project one continuous seam around the four strips.
  const { position, uv } = rim.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, (position.getX(i) - MM) / (91 * MM) + 0.5, 0.5 - position.getZ(i) / (63 * MM));
  f.put(rim, leather);
  o.spark = f.halo('#9AC8FF', 0.05);
  o.spark.position.set(0.01, 0.006, 0);
  f.body.add(o.spark);
  // Balance both halves on the tray until the first reader takes it.
  o.display = new THREE.Group();
  o.display.add(...f.body.children);
  f.body.add(o.display);
  o.display.position.x = OFFSET;
}
function fold(f, open) {
  const o = f.own;
  o.open = open;
  bend(o.upper.geometry, cover(open, 0), N, 8);
  bend(o.within.geometry, cover(open, -1.1 * MM), N, 8);
  for (const { at, mesh } of o.kept) bend(mesh.geometry, at(open), 6, 10);
}

function asks(f) {
  const o = f.own;
  o.now = says(f, o.asked);
  o.shorts = o.asked % (LAST + 1) === LAST;
  o.asked += 1;
  f.say(o.shorts ? 'shorts' : o.now ? 'ink' : 'blank');
  f.run('ink', o.shorts ? 2.2 : 1.1, (p) => {
    draw(f, o.shorts ? Math.min(1, p * 2.4) : p);
    o.spark.set(o.shorts ? 0.5 * hash(Math.floor(f.t * 20)) * (1 - p) : 0, 0.05 + 0.03 * hash(Math.floor(f.t * 17)));
  }, { ease: (p) => p, then: () => { if (o.shorts) { o.shorts = false; o.now = null; f.run('fades', 0.5, () => draw(f, 0)); } } });
}

export default {
  id: 'psychic',
  name: 'Psychic paper',
  room: 'console',
  place: { at: [-0.661, 1.3, 0.661], turn: 0.12 },
  line: (f) => {
    const o = f.own;
    if (!f.held) return 'Psychic paper. It says what you need';
    if (!o.wide) return 'A wallet, soft with use. Open it';
    if (o.shorts) return 'A lie too big. Even the paper won\'t';
    return o.now ? o.now[2] : o.asked ? 'Blank. Only a genius ever sees that' : 'Blank, until you look';
  },
  reach: [2 * W * MM, 0.03, 0.09],
  hold: { at: [0, 0.006, 0], size: 0.105, face: [Math.PI / 2 - 0.1, 0, 0] },
  make,
  taken(f) {
    if (f.count !== 1) return;
    const o = f.own;
    f.run('lift', 0.4, (p) => { o.display.position.x = (1 - p) * OFFSET; });
    f.spring('open', 0.05, (v) => fold(f, clamp(v)), { stiff: 140, damp: 22, from: o.open });
    draw(f, 0);
    if (f.dark) {
      f.dark.scale.x = 0.5;
      f.dark.position.x = 0;
    }
    f.proxy.position.x = 0;
    f.proxy.scale.x *= 0.12 / (2 * W * MM);
  },
  work(f) {
    const o = f.own;
    if (!o.wide) {
      o.wide = true;
      f.say('leather');
      f.spring('open', 0.97, (v) => { fold(f, clamp(v, 0, 1)); }, { stiff: 90, damp: 13, from: o.open });
      f.after(0.5, () => { if (o.wide) asks(f); });
      return;
    }
    asks(f);
  },
  left(f) {
    const o = f.own;
    if (!o.wide) return;
    o.wide = false;
    f.say('leather');
    f.forget('ink');
    o.spark.set(0);
    o.shorts = false;
    f.spring('open', 0.05, (v) => { fold(f, clamp(v, 0, 1)); }, { stiff: 120, damp: 22, from: o.open });
    f.after(0.45, () => { o.now = null; draw(f, 0); });
  },
  every(f) {
    // Open, it takes the middle of the view between its two halves; and if someone starts waiting while it is
    // being read, it says so of itself.
    const o = f.own;
    f.hold.size = 0.105 + 0.075 * o.open;
    f.hold.at = [-0.036 * o.open, 0.006, 0];
    if (o.wide && f.waiting && f.waiting !== o.told && !f.busy()) {
      o.told = f.waiting;
      if (o.now?.[0] !== f.waiting) { o.asked = 0; asks(f); }
    }
    if (!f.waiting) o.told = null;
  },
  sound: {
    leather: (s) => s.noise({ band: 700, to: 1500, q: 0.8, for: 0.2, loud: 0.35, rise: 0.06 }).thud({ at: 0.16, loud: 0.18, pitch: 170 }),
    ink: (s) => { s.noise({ band: 5200, q: 2, for: 0.8, loud: 0.1, rise: 0.3 }); for (let k = 0; k < 5; k += 1) s.tone({ pitch: 990 + 180 * k + 40 * Math.sin(k * 3), at: 0.1 + k * 0.12, for: 0.6, loud: 0.07, warble: [6, 8] }); },
    blank: (s) => s.tone({ pitch: 660, to: 620, for: 0.9, loud: 0.12, rise: 0.2 }),
    shorts: (s) => { for (let k = 0; k < 12; k += 1) s.noise({ band: 1800 + 1700 * Math.abs(Math.sin(k * 2.1)), q: 5, at: k * 0.13 + 0.05 * Math.sin(k), for: 0.06, loud: 0.45 }); s.tone({ wave: 'square', pitch: 100, band: 900, for: 1.6, loud: 0.2, warble: [23, 30] }); },
  },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.4, y - s * 0.17, s * 0.38, s * 0.32);
    h.box(x + s * 0.02, y - s * 0.17, s * 0.38, s * 0.32);
    h.box(x + s * 0.06, y - s * 0.13, s * 0.3, s * 0.24);
    h.shade(x - s * 0.4, y - s * 0.17, s * 0.38, s * 0.32, 6);
    h.scrawl(x + s * 0.09, y - s * 0.01, s * 0.24, s * 0.07);
  },
};
