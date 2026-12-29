// The Journal of Impossible Things: a battered brown book of dreams, on the library's reading table. It keeps
// every find of the whole ship, room by room: a pencil draws each one in when it has been found, and
// what is still to find is an empty outline. When a room's page is full, wax seals it, and the seal
// knows the way there. When the whole book is full, the lamp on the blue box is lit, and the last page is
// no longer paper.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { AREAS, CLOSETS } from '../plan.js';
import { FRONT, MM, TAU, burn, clamp, hand, hash, heightTex, weld, lerp, paper, rope, script, slab, smooth, turned } from './kit.js';
import { book } from './book.js';

const table = AREAS.find((area) => area.id === 'library').anchors.journal.at;
const W = 164 * MM, H = 222 * MM, THICK = 31 * MM;
const SIZE = [768, 1056];
const LEAD = 'rgba(15,21,25,0.96)';
const EACH = 6;                                     // finds to a page: a room with more runs on over the leaf

const HALLS = ['hall', 'west', 'east', 'loopWest', 'loopEast', 'south'];
const NAMES = {
  console: 'The console room', halls: 'The corridors', library: 'The library', pool: 'The swimming pool', wardrobe: 'The wardrobe', zero: 'The bedroom', under: 'Under the grating',
  art: 'The art gallery', sickbay: 'The sick bay', observatory: 'The observatory', bathroom: 'The bathroom', reconfiguration: 'Reconfiguration', glass: 'The glass way', squash: 'The squash court', laundry: 'The laundry', greenhouse: 'The greenhouse', kitchen: 'The boot cupboard', starcharts: 'The star charts',
};
const ORDER = Object.keys(NAMES);
const pageOf = (room) => (HALLS.includes(room) ? 'halls' : room);

// Every find there is, by the room its page is for: [[room, [find ...]] ...].
function rooms(f) {
  const all = [...f.all.extra, ...[...f.all.by.values()].map(({ spec }) => spec)];
  return ORDER.map((id) => [id, all.filter((find) => pageOf(find.room) === id)]).filter(([, finds]) => finds.length);
}
// The same laid out on pages: [room, the finds on this page, all the room's, whether it is the room's last page].
const leaves = (f) => rooms(f).flatMap(([id, finds]) => Array.from({ length: Math.ceil(finds.length / EACH) }, (_, k) => [id, finds.slice(k * EACH, (k + 1) * EACH), finds, (k + 1) * EACH >= finds.length]));
// Its first two pages, those, and the last two on an opening of their own.
const pagesOf = (f) => 2 + Math.ceil(leaves(f).length / 2) * 2 + 2;
const full = (f, finds) => finds.every((find) => f.has(find.id));
const tally = (f, list = rooms(f)) => list.flatMap(([, finds]) => finds).filter((find) => f.has(find.id)).length;
const total = (f, list = rooms(f)) => list.reduce((sum, [, finds]) => sum + finds.length, 0);
const done = (f) => tally(f) === total(f);

///////////////
// Its pages
///////////////

const bases = [null, null];
function ground(pen, i, w, h) {
  const side = i % 2;
  if (!bases[side]) {
    bases[side] = canvasTex(w, h, (own) => {
      paper(own, w, h, { ink: '#F1F7FF', age: 0.19, seed: 50 + side });
      // The other side's writing, just showing through.
      const ghost = hand(own, { ink: 'rgba(33,59,68,0.12)', wide: 3, seed: 4 + side });
      for (let k = 0; k < 13; k += 1) ghost.scrawl(w * 0.1, h * (0.1 + k * 0.066), w * 0.8, 26);
    }).image;
  }
  if (bases[side]?.width && pen.drawImage) pen.drawImage(bases[side], 0, 0, w, h);
  else paper(pen, w, h, { ink: '#F1F7FF', age: 0.19, seed: 50 + side });
}

// A wet brush dragged beyond the pen line: broad pale passes that pool darker at their edges, and
// a few dry bristles running out of ink.
function wash(pen, points, width, seed) {
  pen.save();
  pen.lineCap = pen.lineJoin = 'round';
  for (let k = 0; k < 22; k += 1) {
    const offset = (hash(seed + k) - 0.5) * width * (k < 8 ? 0.7 : 1.5);
    pen.lineWidth = width * (k < 8 ? 0.8 + 0.4 * hash(k * 5) : 0.05 + 0.2 * hash(k * 3));
    pen.strokeStyle = k < 8 ? 'rgba(62,88,86,0.13)' : 'rgba(24,42,42,0.15)';
    pen.beginPath();
    points.forEach(([x, y], j) => {
      const slip = (hash(seed + k * 11 + j) - 0.5) * width * 0.45;
      pen.lineTo(x + offset + slip, y + slip);
    });
    pen.stroke();
  }
  pen.restore();
}
// One flat brush drawn straight down the page, streaked along its way; the writing goes on over it.
function band(pen, x, top, foot, width, seed) {
  for (let k = 0; k < 30; k += 1) {
    const at = hash(seed + k * 3.7);
    const rim = Math.abs(at * 2 - 1) ** 5;
    pen.fillStyle = 'rgba(58,86,84,' + (0.05 + 0.07 * hash(seed + k) + 0.1 * rim).toFixed(3) + ')';
    const from = top + 40 * hash(seed + k * 5);
    pen.fillRect(x + at * width, from, width * (0.1 + 0.42 * hash(seed + k * 7)) * (1 - 0.6 * at), foot - 60 * hash(seed + k * 9) - from);
  }
}

// The dreamer's coat, drawn from the high collar down. Leave the paper
// bare for the shirt and the turn of each lapel.
function coat(pen) {
  const h = hand(pen, { ink: LEAD, wide: 5, wobble: 2.1, seed: 33 });
  wash(pen, [[87, 948], [105, 662], [160, 441], [217, 393]], 110, 7);
  wash(pen, [[104, 940], [326, 700], [410, 561], [365, 470]], 96, 46);
  wash(pen, [[121, 786], [196, 549], [255, 508]], 52, 93);
  wash(pen, [[97, 876], [196, 661], [300, 567]], 67, 9);
  h.curve([[41, 1012], [58, 775], [75, 599], [110, 450], [164, 385], [296, 345], [410, 411], [453, 499], [474, 628]], 8);
  h.curve([[58, 939], [164, 812], [361, 691], [440, 596], [404, 481]]);
  h.curve([[107, 840], [157, 460], [271, 377], [224, 514], [108, 831]], 9);
  h.curve([[144, 808], [344, 563], [321, 502], [377, 511], [322, 404], [419, 469]]);
  h.curve([[275, 376], [332, 403], [279, 519], [243, 483], [226, 557], [201, 510]]);
  h.curve([[105, 806], [197, 643], [253, 582], [283, 520], [251, 485]]);
  for (let k = 0; k < 11; k += 1) {
    const d = k * 5;
    h.curve([[155 + d, 628 - d], [210 + d, 526], [230, 494], [261 - d, 522]], 4);
    h.curve([[62, 869 + d], [183 + d, 706], [348 + d, 572 - d]], 2);
    h.curve([[58, 506 + d], [142, 469 + d], [202, 433 + d]], 3);
  }
  // The knot and the diagonal pinstripes, some little more than scratches.
  h.curve([[206, 515], [235, 476], [277, 523], [236, 551], [217, 538], [206, 515]], 7);
  h.curve([[226, 542], [211, 581], [187, 646], [243, 597], [250, 539]], 4);
  for (let k = 0; k < 13; k += 1) {
    const d = 9 * k;
    h.curve([[120 + d, 788 - d], [160 + d, 707 - d], [207 + d, 640 - d]], 1.6 + hash(k));
    h.curve([[65 + d, 834 - d], [103 + d, 620 - d], [145 + d, 424 - d * 0.5]], 1.4);
  }
  h.loop(312, 679, 12, 15);
  h.loop(319, 678, 9, 12, 0, 2);
}

// A watch, its bow, and the loose end of the chain.
function watch(pen, x, y) {
  const h = hand(pen, { ink: LEAD, wide: 4.2, seed: 53, wobble: 2 });
  wash(pen, [[x - 103, y - 80], [x - 133, y + 23], [x - 80, y + 118], [x + 27, y + 141], [x + 126, y + 83]], 68, 19);
  for (const r of [109, 117, 131, 143]) h.loop(x, y, r, r * 1.04, 0.3);
  h.loop(x + 44, y - 165, 25, 31, 0.2);
  for (let k = 0; k < 12; k += 1) {
    const a = k * TAU / 12;
    const p = (r) => [x + r * Math.cos(a), y + r * Math.sin(a)];
    h.line(p(90), p(106), 6);
    h.loop(x + 58 + k * 18, y - 191 + k * 6 + 16 * Math.sin(k * 0.6), 14, 7, 0.3);
  }
  h.curve([[x - 54, y - 39], [x, y], [x + 81, y - 37]], 7);
  h.dot(x, y, 8);
  h.loop(x, y + 57, 22);
  for (let k = 0; k < 60; k += 1) {
    const a = k * TAU / 60;
    const tick = (r) => [x + r * Math.cos(a), y + r * Math.sin(a)];
    h.line(tick(100), tick(106), 1.4);
  }
  h.line([x, y + 57], [x + 9, y + 41], 2);
}

// Written fast and half asleep: every letter leans over by itself, no two of a size, the lines wander uphill
// and the pen presses and lifts from word to word. A row is stretched only a little toward its place.
function notes(pen, x, y, width, rows, seed, step = 44) {
  rows.forEach((line, i) => {
    const n = seed + i * 13;
    pen.save();
    pen.translate(x + 18 * hash(n), y + i * step + 9 * hash(n + 3));
    pen.rotate(-0.01 - Math.min(0.045, 16 / width) * hash(n + 2));
    pen.font = 'italic ' + step * 0.86 + 'px "Bradley Hand", "Segoe Script", "Comic Sans MS", cursive';
    const span = (width - 20) * (0.88 + 0.12 * hash(n + 4));
    // The words stand well apart: a gap is half as wide again as the type's own.
    const long = pen.measureText(line).width + 0.55 * (line.split(' ').length - 1) * pen.measureText(' ').width;
    pen.scale(clamp(span / (long || 1), 0.62, 1.4), 1);
    pen.transform(1, 0, -0.34 - 0.22 * hash(n + 7), 1, 0, 0);
    pen.fillStyle = pen.strokeStyle = LEAD;
    pen.lineJoin = pen.lineCap = 'round';
    let [advance, word, drift] = [0, 0, 0];
    [...line].forEach((letter, k) => {
      const r = (m) => hash(n * 3 + k * 7.3 + m);
      if (letter === ' ') { word += 1; drift = 9 * hash(n + word * 5) - 4.5; }
      pen.globalAlpha = 0.66 + 0.32 * hash(n + word * 3);
      pen.lineWidth = 0.4 + 1.5 * hash(n + word * 11);
      pen.save();
      pen.translate(advance, drift + 5 * r(1) - 2.5);
      pen.rotate(0.24 * (r(2) - 0.5));
      pen.scale(0.88 + 0.34 * r(3), 0.66 + 0.46 * r(4));
      pen.fillText(letter, 0, 0);
      pen.strokeText(letter, 0, 0);
      pen.restore();
      advance += pen.measureText(letter).width * (letter === ' ' ? 1.5 : 0.88 + 0.2 * r(5));
    });
    pen.restore();
  });
}

// The blue box in pencil, blue chalk rubbed over it, its lamp lit once every page is full.
function box(pen, x, y, s, lit) {
  if (lit) {
    const g = pen.createRadialGradient(x, y - s * 1.27, 0, x, y - s * 1.27, s * 0.6);
    g.addColorStop(0, 'rgba(255,226,120,0.95)');
    g.addColorStop(0.3, 'rgba(255,206,90,0.4)');
    g.addColorStop(1, 'rgba(255,200,80,0)');
    pen.fillStyle = g;
    pen.fillRect(x - s, y - s * 2, s * 2, s * 2.2);
  }
  pen.save();
  pen.beginPath();
  pen.rect(x - s * 0.32, y - s * 1.12, s * 0.64, s * 1.12);
  pen.clip();
  for (let k = 0; k < 260; k += 1) { pen.strokeStyle = 'rgba(38,72,140,' + (0.16 + 0.2 * hash(k)).toFixed(2) + ')'; pen.lineWidth = 3 + 4 * hash(k * 3); const yy = y - s * 1.15 + hash(k * 7) * s * 1.3; pen.beginPath(); pen.moveTo(x - s * 0.36, yy + 26); pen.lineTo(x + s * 0.36, yy - 26 + 14 * hash(k * 5)); pen.stroke(); }
  pen.restore();
  const h = hand(pen, { ink: LEAD, wide: 4.4, seed: 2 });
  h.box(x - s * 0.32, y - s, s * 0.64, s);
  h.box(x - s * 0.36, y - s * 1.07, s * 0.72, s * 0.08);
  h.box(x - s * 0.28, y - s * 1.14, s * 0.56, s * 0.07);
  h.box(x - s * 0.035, y - s * 1.24, s * 0.07, s * 0.1);
  h.line([x, y - s * 0.96], [x, y]);
  h.box(x - s * 0.27, y - s * 0.985, s * 0.54, s * 0.06, 2);
  for (const side of [-1, 1]) for (let row = 0; row < 4; row += 1) {
    const [bx, by] = [x + side * s * 0.155 - s * 0.115, y - s * 0.89 + row * s * 0.22];
    h.box(bx, by, s * 0.23, s * 0.18, 2);
    if (row) h.shade(bx, by, s * 0.23, s * 0.18, 9);
    else for (let c = 1; c < 3; c += 1) h.line([bx + (c * s * 0.23) / 3, by], [bx + (c * s * 0.23) / 3, by + s * 0.18], 1.6);
  }
  h.shade(x + s * 0.33, y - s * 0.96, s * 0.12, s * 0.98, 7);
  h.curve([[x - s * 0.6, y + 4], [x, y + 9], [x + s * 0.7, y]]);
}

// Where the k-th of n finds is drawn on its page, and how large.
function slot(k, n, w, h) {
  const across = n > 4 ? 2 : n > 1 ? 2 : 1;
  const down = Math.max(2, Math.ceil(n / across));
  const [cw, ch] = [(w * 0.84) / across, (h * 0.69) / down];
  return { x: w * 0.08 + cw * ((k % across) + 0.5), y: h * 0.165 + ch * (Math.floor(k / across) + 0.45), s: Math.min(cw * 1.04, ch * 0.88), cw, ch };
}

function draw(f, i, pen, w, h) {
  const o = f.own;
  const list = rooms(f);
  ground(pen, i, w, h);
  const own = hand(pen, { ink: LEAD, wide: 3.8, seed: i + 9 });
  const all = done(f);
  const last = o.pages - 1;
  if (i === 0) {
    notes(pen, 27, 67, 421, [
      'I saw him again last night.', 'The same man, standing', 'beside a box of a quite', 'extraordinary blue.', 'I knew the sound before', 'I saw the lamp. Why?', 'I must write it all down.',
    ], 5);
    coat(pen);
    box(pen, w * 0.74, h * 0.29, h * 0.19, all);
    own.write('the blue box', w * 0.74, h * 0.34, 39, { turn: -0.05 });
    notes(pen, 492, 423, 249, [
      'His collar', 'turned up', 'against the rain.', 'A thin suit', 'of brown cloth', 'with a line of', 'blue drawn', 'through it.', 'I could draw', 'every stitch.', 'But his face?',
    ], 19);
    notes(pen, 244, 927, 493, ['The doors opened inwards.', 'It is bigger inside.', 'It always was.'], 65);
    return;
  }
  if (i === 1) {
    // Written from edge to edge, its name and its count among the rest.
    band(pen, 148, 0, h, 168, 21);
    notes(pen, 34, 62, 716, [
      'The dreams return as soon as I wake.', 'I must keep them somewhere. I call this', 'A Journal of Impossible Things.',
      ...(all ? ['There were ' + total(f, list) + ', and I have seen them all.', 'Every one is here. Look at the last', 'page, if it is still a page.']
        : ['I have seen ' + tally(f, list) + ' of ' + total(f, list) + ' so far, awake or', 'dreaming, and cannot say which. A box,', 'a girl, a man all made of straw.']),
      'I draw them before they go, and still', 'the faces run like ink in the rain.',
    ], 51, 54);
    own.curve([[70, 186], [330, 174], [690, 166]], 3);
    notes(pen, 30, 500, 330, [
      'The watch', 'is quite silent.', 'And yet when', 'I put it to', 'my ear I hear', 'a voice. It is', 'my own, I am', 'almost certain.', 'I dare not',
    ], 98, 53);
    watch(pen, 540, 740);
    notes(pen, 30, 984, 716, ['wind it. What would happen if I', 'opened it? Who would be looking out?'], 3, 50);
    return;
  }
  if (i === last) {
    if (!all) {
      own.write('This page is not for paper.', w * 0.52, h * 0.3, 46, { width: w * 0.8 });
      own.box(w * 0.16, h * 0.37, w * 0.7, h * 0.42, 1.6);
      own.write('Find everything, then look again.', w * 0.52, h * 0.86, 36, { width: w * 0.8 });
    }
    return;
  }
  const page = leaves(f)[i - 2];
  if (!page) {
    if (i === last - 1) {
      own.write(all ? 'Nothing is missing' : 'What has been found', w * 0.48, h * 0.12, 56);
      list.forEach(([id, finds], k) => {
        const y = h * (0.19 + k * Math.min(0.045, 0.72 / list.length));
        const have = finds.filter((find) => f.has(find.id)).length;
        own.write(NAMES[id], w * 0.1, y, 36, { align: 'left', width: w * 0.55 });
        own.write(have === finds.length ? 'all of it' : have + ' of ' + finds.length, w * 0.86, y, 36, { align: 'right', ink: have === finds.length ? 'rgba(150,30,30,0.85)' : LEAD });
      });
    } else for (let k = 0; k < 12; k += 1) own.scrawl(w * 0.1, h * (0.12 + k * 0.068), w * 0.8, 24);
    return;
  }
  const [id, finds, whole, closing] = page;
  const have = whole.filter((find) => f.has(find.id));
  own.write(NAMES[id] + (whole.indexOf(finds[0]) > 0 ? ', still' : ''), w * 0.5, h * 0.095, 62, { turn: -0.012, width: w * 0.84 });
  own.curve([[w * 0.12, h * 0.118], [w * 0.5, h * 0.11], [w * 0.88, h * 0.117]]);
  finds.forEach((find, k) => {
    const { x, y, s, cw } = slot(k, finds.length, w, h);
    const p = f.has(find.id) ? o.drawing === find.id ? o.drawn : o.waiting.has(find.id) ? 0 : 1 : 0;
    if (p < 1) {
      // Still to find: an outline rubbed out, a different blob for each.
      pen.save();
      pen.globalAlpha = 1 - p;
      pen.setLineDash([9, 9]);
      pen.strokeStyle = 'rgba(80,64,48,0.5)';
      pen.lineWidth = 2;
      pen.beginPath();
      for (let q = 0; q <= 24; q += 1) { const a = (q / 24) * TAU; const r = s * (0.33 + 0.06 * Math.sin(a * 2 + k) + 0.04 * Math.sin(a * 3 + k * 2.4)); pen[q ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r * 1.15, y + Math.sin(a) * r); }
      pen.stroke();
      pen.setLineDash([]);
      pen.restore();
    }
    if (p <= 0) return;
    pen.save();
    if (p < 1) { pen.beginPath(); pen.moveTo(x - s, y - s); pen.lineTo(lerp(x - s * 0.75, x + s * 1.1, p), y - s); pen.lineTo(lerp(x - s * 1.1, x + s * 0.75, p), y + s); pen.lineTo(x - s, y + s); pen.closePath(); pen.clip(); }
    pen.fillStyle = pen.strokeStyle = LEAD;
    pen.lineWidth = 4;
    wash(pen, [[x - s * 0.22, y - s * 0.29], [x - s * 0.31, y + s * 0.22], [x + s * 0.18, y + s * 0.31]], s * 0.22, i * 13 + k);
    find.sketch(pen, x, y, s, hand(pen, { ink: LEAD, wide: 4.4, wobble: 1.5, seed: k * 5 + 1 }));
    pen.restore();
    own.write(find.name, x, y + s * 0.5 + 34, 37, { width: cw * 0.94, ink: 'rgba(30,28,56,0.96)' });
  });
  if (closing) own.write(have.length === whole.length ? 'that is all of it' : have.length + ' of ' + whole.length, w * (i % 2 ? 0.84 : 0.16), h * 0.968, 36, { align: i % 2 ? 'right' : 'left' });
}

///////////////
// Wax, a pencil and the last page
///////////////

function wax(f) {
  const cut = heightTex(256, 256, (pen, w) => {
    pen.fillStyle = '#5A5A5A';
    pen.beginPath(); pen.arc(w / 2, w / 2, w * 0.33, 0, TAU); pen.fill();
    script(pen, w / 2, w / 2, w * 0.29, 6, { ink: '#D8D8D8', weight: 2.4, words: 5 });
  });
  const red = f.finish({ ink: '#9C1418', rough: 0.3, coat: 0.8, worn: 0.25, dirt: '#3A0406', soft: 0.4, height: cut, deep: 0.0009 });
  // Poured, not cast: its edge has run.
  const g = turned([[10.5, 0], [11, 0.7], [10, 1.6], [8.2, 1.7], [7.6, 1.2], [0, 1.2]].map(([r, y]) => [r * MM, y * MM]), { sides: 48, wave: (a, i) => (i < 4 ? 1 + 0.09 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7) : 1) });
  return new THREE.Mesh(g, red);
}
function pencil(f) {
  const group = new THREE.Group();
  const mm = (rows) => rows.map(([r, y, h]) => [r * MM, y * MM, h]);
  const wood = f.finish({ ink: '#D8A868', rough: 0.7, worn: 0.3 });
  f.put(turned(mm([[0.4, 4], [3.6, 19, 1]]), { sides: 18 }), wood, [0, 0, 0], [0, 0, 0], group);
  f.put(turned(mm([[0, 0], [0.45, 4.2]]), { sides: 10 }), f.finish({ ink: '#2A2A2E', rough: 0.35, metal: 0.4 }), [0, 0, 0], [0, 0, 0], group);
  f.put(turned(mm([[3.6, 19, 1], [3.7, 118, 1], [0, 118]]), { sides: 6 }), f.finish({ ink: '#1F4590', rough: 0.35, coat: 0.6, worn: 0.6, dirt: '#C89858' }), [0, 0, 0], [0, 0, 0], group);
  f.put(turned(mm([[3.9, 112, 1], [3.9, 122, 1], [3.4, 122, 1], [3.4, 127], [2.2, 129.5], [0, 130]]), { sides: 20 }), f.finish({ ink: '#C8A050', rough: 0.3, metal: 0.9, worn: 0.5 }), [0, 0, 0], [0, 0, 0], group);
  group.rotation.set(0.5, 0, -0.62);
  group.visible = false;
  f.body.add(group);
  return group;
}
// What the last page turns into: the way between places, going by.
function tunnel(f) {
  const material = new THREE.ShaderMaterial({
    name: 'tardis-find-tunnel',
    vertexShader: `uniform float uFront; varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); ${FRONT} }`,
    fragmentShader: `uniform float uTime, uOn; varying vec2 vAt;
float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float w = 9.0; return mix(mix(h(vec2(mod(i.x, w), i.y)), h(vec2(mod(i.x + 1.0, w), i.y)), f.x), mix(h(vec2(mod(i.x, w), i.y + 1.0)), h(vec2(mod(i.x + 1.0, w), i.y + 1.0)), f.x), f.y); }
void main() {
  vec2 p = vAt * vec2(0.76, 1.0) + 0.22 * vec2(sin(uTime * 0.31), cos(uTime * 0.23));
  float r = length(p) + 1e-3;
  float a = atan(p.y, p.x) / 6.2832 * 9.0 + 9.0;
  float z = 0.5 / r + uTime * 0.9;
  float c = n(vec2(a + z * 0.55, z * 1.4)) * 0.6 + n(vec2(a * 2.0 - z * 0.3, z * 3.1)) * 0.4;
  float streak = pow(n(vec2(a * 4.0 + z * 0.55, z * 0.35)), 4.0);
  vec3 deep = mix(vec3(0.02, 0.05, 0.22), vec3(0.45, 0.06, 0.05), smoothstep(-0.5, 0.5, sin(uTime * 0.17 + r * 2.0)));
  vec3 col = deep * (0.35 + 1.6 * c) + vec3(1.0, 0.62, 0.22) * streak * 1.6 + vec3(0.5, 0.75, 1.0) * pow(c, 5.0) * 1.5;
  col += vec3(1.0, 0.92, 0.75) * exp(-r * 7.0) * 1.6;
  vec2 e = smoothstep(vec2(1.0), vec2(0.86, 0.9), abs(vAt) + 0.05 * (n(vAt * 6.0 + 20.0) - 0.5));
  float edge = e.x * e.y;
  gl_FragColor = vec4(mix(vec3(0.24, 0.12, 0.05), col, smoothstep(0.2, 0.7, edge)), edge * uOn);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    uniforms: { uFront: f.look.uFront, uTime: f.look.uTime, uOn: { value: 0 } },
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.86, H * 0.84).rotateX(-Math.PI / 2), material);
  mesh.visible = false;
  return mesh;
}

///////////////
// Working it
///////////////

// A room's own way in: where a visit starts, or before its door.
function wayTo(f, id) {
  const c = CLOSETS[id];
  if (c) return { at: [c.at[0] - c.in[0] * 1.15, AREAS.find((area) => area.id === c.hall).origin[1], c.at[1] - c.in[1] * 1.15], facing: Math.atan2(-c.in[0], -c.in[1]) };
  const area = AREAS.find((one) => one.id === (id === 'halls' ? 'hall' : id));
  return { at: area.spawn.at, facing: area.spawn.facing };
}
function goes(f, id) {
  f.say('goes');
  const to = wayTo(f, id);
  f.drop();
  f.go({ ...to, seconds: 1.4 });
}
const pageHere = (f, side) => leaves(f)[f.own.b.at * 2 + (side === 'right' ? 1 : 0) - 2] ?? null;

// What stands on the opening now: a seal on each page that is full, the last page alive.
function lay(f, stamped = null) {
  const o = f.own;
  for (const side of ['left', 'right']) {
    const page = pageHere(f, side);
    o.seals[side].visible = !!page && page[3] && full(f, page[2]) && !page[2].some((find) => o.waiting.has(find.id)) && stamped !== side;
  }
  const last = o.b.at === o.b.spreads - 1 && done(f);
  o.last.visible = last;
  if (last) f.run('last', 1.4, (p) => { o.last.material.uniforms.uOn.value = p; });
}
// The next find on this opening that the pencil has yet to draw.
function pencils(f) {
  const o = f.own;
  if (!o.wide || !f.held) return;
  for (const side of ['left', 'right']) {
    const page = pageHere(f, side);
    const k = page ? page[1].findIndex((find) => o.waiting.has(find.id)) : -1;
    if (k < 0) continue;
    const find = page[1][k];
    const { x, y, s } = slot(k, page[1].length, ...SIZE);
    o.drawing = find.id;
    f.say('draws');
    f.run('draws', 2.3, (p) => {
      o.drawn = p;
      o.b.drawSide(side);
      // Its point goes where the line is being drawn.
      const u = lerp(x - s * 0.55, x + s * 0.55, p) / SIZE[0], v = (y + s * 0.42 * Math.sin(p * 46)) / SIZE[1];
      const wide = W - 3 * MM;
      o.pencil.visible = p < 1;
      o.pencil.position.set(-W / 2 + (side === 'right' ? u * wide : -(1 - u) * wide), 0.019 + 0.02 * smooth(clamp(p * 8 - 7)) + 0.02 * (1 - smooth(clamp(p * 8))), (v - 0.5) * (H - 6 * MM));
    }, { ease: (p) => p, then: () => {
      o.waiting.delete(find.id);
      o.drawing = null;
      o.pencil.visible = false;
      if (page[3] && full(f, page[2]) && !page[2].some((one) => o.waiting.has(one.id))) stamps(f, side);
      else lay(f);
      f.after(0.35, () => pencils(f));
    } });
    return;
  }
}
function stamps(f, side) {
  const o = f.own;
  const seal = o.seals[side];
  lay(f);
  f.say('stamps');
  f.run('stamp', 0.4, (p) => { seal.scale.setScalar(1 + 0.5 * (1 - p)); seal.position.y = o.sealed[side] + (side === 'right' ? 1 : -1) * 0.03 * (1 - p) ** 2; }, { ease: (p) => p * p });
}

export default {
  id: 'journal',
  name: 'This journal',
  book: 'journal',
  room: 'library',
  light: { tint: '#C5E1F4', level: 1.18 },
  place: { at: [table[0], 1.25, table[2]], turn: 1.49 },
  line: (f) => {
    const o = f.own;
    if (!f.held) return done(f) ? 'Journal of Impossible Things. Its last page is humming' : 'Journal of Impossible Things. ' + tally(f) + ' of ' + total(f);
    if (!o.wide) return 'It has been carried about a good deal';
    const pages = [pageHere(f, 'left'), pageHere(f, 'right')].filter(Boolean);
    return o.b.at === 0 ? tally(f) + ' of ' + total(f) + ' impossible things' : pages.length ? [...new Set(pages.map(([id]) => NAMES[id]))].join('. ') : 'What has been found, and what has not';
  },
  reach: [2 * W, 0.06, 0.24],
  hold: { at: [0, 0.018, 0], size: 0.25, face: [Math.PI / 2 - 0.16, 0, 0] },
  parts: {
    cover: (f) => (f.own.wide ? 'Shut it' : 'Open it'),
    right: 'Turn the page',
    left: (f) => (f.own.b.at === 0 ? 'The blue box' : 'Back a page'),
    sealLeft: (f) => 'Press the seal. It knows the way to ' + (pageHere(f, 'left') ? NAMES[pageHere(f, 'left')[0]].replace('The', 'the') : 'nowhere'),
    sealRight: (f) => 'Press the seal. It knows the way to ' + (pageHere(f, 'right') ? NAMES[pageHere(f, 'right')[0]].replace('The', 'the') : 'nowhere'),
    last: 'It goes somewhere. It does not say where',
  },
  make(f) {
    const o = f.own;
    const cut = heightTex(768, 1040, (pen, w, h) => {
      for (let k = 0; k < 6200; k += 1) { pen.strokeStyle = hash(k * 6.1) > 0.5 ? 'rgba(78,78,78,0.42)' : 'rgba(170,170,170,0.32)'; pen.lineWidth = 1.4; pen.beginPath(); pen.arc(hash(k * 1.3) * w, hash(k * 2.9) * h, 2 + 7 * hash(k * 4.7), hash(k) * TAU, hash(k) * TAU + 2.2); pen.stroke(); }
      pen.strokeStyle = '#3A3A3A';
      for (const [inset, wide] of [[34, 8], [50, 3]]) { pen.lineWidth = wide; pen.strokeRect(inset, inset, w - inset * 2, h - inset * 2); }
      for (const [x, y] of [[92, 92], [w - 92, 92], [92, h - 92], [w - 92, h - 92]]) script(pen, x, y, 36, x + y, { ink: '#323232', weight: 2.2, words: 4 });
      pen.fillStyle = '#383838';
      pen.textAlign = 'center';
      pen.font = 'italic 600 58px Georgia, "Times New Roman", serif';
      pen.fillText('A Journal of', w / 2, h * 0.38);
      pen.font = 'italic 700 92px Georgia, "Times New Roman", serif';
      pen.fillText('Impossible', w / 2, h * 0.47);
      pen.fillText('Things', w / 2, h * 0.56);
      pen.strokeStyle = 'rgba(92,92,92,0.7)';
      pen.lineWidth = 5;
      for (let k = 0; k < 5; k += 1) { const [x, y] = [hash(k * 3.3) * w, hash(k * 8.1) * h]; pen.beginPath(); pen.moveTo(x, y); pen.quadraticCurveTo(x + 90 * (hash(k) - 0.5), y + 60 * hash(k * 2), x + 190 * (hash(k * 5) - 0.5), y + 130 * (hash(k * 7) - 0.5)); pen.stroke(); }
    }, '#949494');
    const print = canvasTex(768, 1040, (pen, w, h) => {
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(0, 0, w, h);
      // What gold is left in the lettering, scuffs, a burn, the damp at its foot.
      pen.fillStyle = '#FFE08A';
      pen.textAlign = 'center';
      pen.font = 'italic 600 58px Georgia, "Times New Roman", serif';
      pen.fillText('A Journal of', w / 2, h * 0.38);
      pen.font = 'italic 700 92px Georgia, "Times New Roman", serif';
      pen.fillText('Impossible', w / 2, h * 0.47);
      pen.fillText('Things', w / 2, h * 0.56);
      const stain = (x, y, r, ink) => { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, ink); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, w, h); };
      for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) stain(x, y, 190, 'rgba(255,214,160,0.95)');
      stain(w * 0.8, h * 0.82, 170, 'rgba(60,34,20,0.7)');
      stain(w * 0.2, h * 0.95, 260, 'rgba(90,60,40,0.5)');
    });
    const leather = f.finish({ ink: '#7A4A28', map: print, rough: 0.44, coat: 0.3, worn: 0.8, dirt: '#2A1408', height: cut, deep: 0.0014, side: THREE.DoubleSide });
    Object.assign(o, { waiting: new Set(), drawing: null, drawn: 1, wide: false, was: 0, pages: pagesOf(f) });
    o.b = book(f, { w: W, h: H, thick: THICK, face: leather, pages: o.pages, size: SIZE, ink: '#DCDFE1', page: (i, pen, w, h) => draw(f, i, pen, w, h) });
    f.part('cover', o.b.board);
    f.part('right', o.b.right);
    f.part('left', o.b.left);
    // Loose leaves sticking out of it, and the cord it is tied with, undone.
    const loose = f.finish({ ink: '#D5D7D5', rough: 0.9, worn: 0.7, dirt: '#8A6434', soft: 0.5 });
    o.loose = f.put(weld([[slab(70 * MM, 46 * MM, 0.4 * MM, { round: 1 * MM, edge: 0 }).rotateX(-Math.PI / 2), [W / 2 - 0.028, -0.002, 0.05], [0, 0.12, 0]], [slab(54 * MM, 80 * MM, 0.4 * MM, { round: 1 * MM, edge: 0 }).rotateX(-Math.PI / 2), [0.02, 0.002, -H / 2 + 0.032], [0, -0.09, 0]]]), loose);
    f.put(rope([[-W / 2 + 0.004, 0.0004, 0.03], [-W / 2 - 0.014, 0.0016, 0.055], [-W / 2 - 0.012, 0.0016, 0.1], [-W / 2 + 0.02, 0.0016, 0.135], [-W / 2 + 0.06, 0.0016, 0.128], [-W / 2 + 0.085, 0.0016, 0.14]], 1.4 * MM, { segs: 44, sides: 8 }), f.finish({ ink: '#4A2C18', rough: 0.7, worn: 0.6 }));
    o.pencil = pencil(f);
    const [right, left] = [wax(f), wax(f)];
    o.sealed = { right: 0.012, left: 0 };
    right.position.set(W * 0.5, THICK, H * 0.33);
    o.b.rightPages.add(right);
    left.rotation.x = Math.PI;
    left.position.set(W * 0.5, 0, H * 0.33);
    o.b.cover.add(left);
    o.seals = { left, right };
    f.part('sealLeft', left, 0.004);
    f.part('sealRight', right, 0.004);
    o.last = tunnel(f);
    o.last.position.set((W - 3 * MM) / 2, THICK * 0.06 + 0.003, 0);
    o.b.rightPages.add(o.last);
    f.part('last', o.last);
    o.shine = f.halo('#FFD060', 0.09);
    f.body.add(o.shine);
    // The first reader finds the book spread on the table, centred on its spine.
    o.display = new THREE.Group();
    o.display.add(...f.body.children);
    f.body.add(o.display);
    o.display.position.x = W / 2;
    o.b.draw();
    o.b.swing(1);
    o.seen = new Set(f.all.known);
    lay(f);
  },
  taken(f) {
    if (f.count !== 1) return;
    const o = f.own;
    f.run('lift', 0.5, (p) => { o.display.position.x = (1 - p) * W / 2; });
    f.spring('swing', 0, (v) => o.b.swing(clamp(v)), { stiff: 110, damp: 21, from: o.b.open });
    // Once returned it rests shut. Keep its shadow and clickable width on the boards.
    if (f.dark) f.dark.scale.x = 0.5;
    f.proxy.scale.x *= 0.18 / (2 * W);
  },
  work(f, part) {
    const o = f.own;
    if (o.b.turning) return;
    if (!o.wide) {
      opens(f);
      return;
    }
    if (part === 'cover') { shuts(f); return; }
    if (part === 'last' && o.last.visible) { goes(f, f.waiting ? 'console' : ORDER[Math.floor(hash(f.count + f.t) * ORDER.length)]); return; }
    if (part === 'sealLeft' || part === 'sealRight') {
      const page = pageHere(f, part === 'sealLeft' ? 'left' : 'right');
      if (page) { goes(f, page[0]); return; }
    }
    f.stop('draws');
    o.seals.left.visible = o.seals.right.visible = o.last.visible = false;
    const way = part === 'left' ? -1 : 1;
    // Past the last room's page, straight on to what is missing.
    if (!o.b.turn(way, () => { lay(f); pencils(f); })) { lay(f); if (way > 0) { f.say('page'); o.b.jump(0); lay(f); } return; }
    f.say('page');
  },
  every(f) {
    const o = f.own;
    const seen = o.seen.size;
    for (const id of f.all.known) if (!o.seen.has(id)) { o.seen.add(id); o.waiting.add(id); }
    if (!f.count && o.seen.size !== seen) o.b.draw();
    const k = clamp(o.b.open);
    // What lies loose in it, and the seals, are where the pages now are.
    o.loose.position.y = 0.0024 + o.b.high * 0.5;
    o.loose.scale.y = clamp((o.b.high - 0.0015) / 0.008, 0.001, 1);
    o.loose.visible = o.b.high > 0.002;             // on the last page nothing is left for it to lie in
    if (!f.tracks.has('stamp')) { o.seals.right.position.y = o.sealed.right = o.b.high + 0.0004; o.seals.left.position.y = o.sealed.left = o.b.T / 2 - 0.0024 - (THICK - o.b.high) - 0.0004; }
    o.last.position.y = o.b.high + 0.0009;
    f.hold.at = [-(W / 2) * k, 0.016, 0];
    f.hold.size = 0.25 + 0.035 * k;
    // Every thing found: the lamp on the blue box is lit, and lying shut there is a light in its pages.
    const all = done(f);
    if (all && k > 0.9 && o.b.at === 0) o.shine.position.set(-W / 2 - (W - 3 * MM) * 0.26, 0.012, (0.29 - 0.19 * 1.27 - 0.5) * H * 0.98);
    else o.shine.position.set(W / 2, 0.016, 0);
    o.shine.set(all ? (k > 0.9 ? (o.b.at === 0 ? 0.4 : 0) : 0.12 * (1 - k)) * (0.75 + 0.25 * Math.sin(f.t * 2.2)) : 0, 0.09);
  },
  left(f) {
    f.stop('draws');
    if (f.own.wide) shuts(f);
  },
  settles: 16,
  sound: {
    opens: (s) => s.noise({ band: 380, to: 800, q: 1, for: 0.4, loud: 0.35, rise: 0.14 }).tone({ wave: 'sawtooth', pitch: 95, to: 130, band: 600, q: 4, for: 0.3, loud: 0.15, rise: 0.1 }).page({ at: 0.3, loud: 0.25 }),
    page: (s) => s.page({ loud: 0.42 }),
    shuts: (s) => s.noise({ band: 1300, to: 420, q: 0.8, for: 0.22, loud: 0.3, rise: 0.1 }).thud({ at: 0.26, loud: 0.6, pitch: 105 }),
    draws: (s) => { for (let k = 0; k < 15; k += 1) s.noise({ band: 3600 + 900 * Math.sin(k * 2.7), to: 4400, q: 1.6, at: k * 0.145 + 0.02 * Math.sin(k * 5), for: 0.11, loud: 0.16 + 0.05 * Math.sin(k * 1.7), rise: 0.03 }); },
    stamps: (s) => s.thud({ at: 0.36, loud: 0.8, pitch: 95 }).noise({ band: 800, q: 0.8, at: 0.37, for: 0.16, loud: 0.25 }).ring(523, { at: 0.45, for: 1.8, loud: 0.2 }).ring(784, { at: 0.6, for: 1.8, loud: 0.16 }),
    goes: (s) => { for (let k = 0; k < 2; k += 1) s.noise({ band: 320, to: 1100, q: 4, at: k * 0.6, for: 0.4, loud: 0.5, rise: 0.2 }).noise({ band: 1000, to: 300, q: 4, at: k * 0.6 + 0.3, for: 0.35, loud: 0.4, rise: 0.1 }); },
  },
  sketch(pen, x, y, s, h) {
    h.box(x - s * 0.27, y - s * 0.35, s * 0.54, s * 0.7);
    h.box(x - s * 0.22, y - s * 0.3, s * 0.44, s * 0.6, 1.2);
    h.write('Impossible', x, y - s * 0.05, s * 0.11);
    h.write('Things', x, y + s * 0.06, s * 0.11);
    h.curve([[x + s * 0.27, y - s * 0.33], [x + s * 0.31, y - s * 0.3], [x + s * 0.31, y + s * 0.38], [x - s * 0.22, y + s * 0.38], [x - s * 0.27, y + s * 0.35]]);
  },
};

function opens(f) {
  const o = f.own;
  o.wide = true;
  // At the page of whatever was found last, if the pencil has not drawn it yet.
  const list = leaves(f);
  const k = list.findIndex(([, finds]) => finds.some((find) => o.waiting.has(find.id)));
  o.b.jump(k < 0 ? o.was : Math.floor((k + 2) / 2));
  lay(f);
  f.say('opens');
  f.spring('swing', 1, (v) => o.b.swing(clamp(v, 0, 1.004)), { stiff: 55, damp: 12, from: o.b.open });
  f.after(1.1, () => pencils(f));
}
function shuts(f) {
  const o = f.own;
  o.wide = false;
  o.was = o.b.at;
  f.stop('leaf');
  f.stop('draws');
  o.pencil.visible = false;
  f.say('shuts');
  f.spring('swing', 0, (v) => o.b.swing(clamp(v, 0, 1.004)), { stiff: 110, damp: 21, from: o.b.open });
}
