// A portable wireless of 1960, cream and chrome, that picks up more than it was built for. Its dial goes
// round six stations, static between them: a waltz on a theremin, the shipping forecast of a red planet,
// six pips and the true hour struck on small bells, a numbers station that taps in Morse how many
// sessions are at work (or QUIET), a tango for two bassoons, and dead air in which something kind is
// breathing. A click on the dial goes on to the next; a thump on the case changes its mind: to another
// station, or down comes the aerial, or all six at once in a gasp. Segment 4 is behind its grille.
import { THREE, canvasTex, tiled, cloud, scratch, sheet, lathe, turned, bar, cut, shape, roundRect, crew, put, group, shade, halo, mat, metals, glass, lit, stuffs, clockwork, spring, sounds, clamp, mix, ease, out, bump, hash, disc, TAU } from './craft.js';
import { hide } from './segments.js';

const [W, H, R, DEEP, FOOT] = [0.21, 0.13, 0.02, 0.025, 0.004];
const MID = FOOT + H / 2;
const [DX, DY, DR] = [0.061, 0.083, 0.0335];                                    // the dial
const [GX, GY, GW, GH] = [-0.042, 0.0625, 0.108, 0.089];                        // the grille
const LAST = 12;                                                               // how long a station plays
const place = (k) => (0.75 - k * 0.3) * Math.PI;                                // where on the dial station k lies
const STATIONS = [
  { name: 'WALTZ', tint: '#FFB650', say: 'Theremin, played by nobody. Beautifully' },
  { name: 'MARS', tint: '#FF6A3C', say: 'Tharsis: dust, seven, rising. Good' },
  { name: 'HOURS', tint: '#BFE0FF', say: null },
  { name: 'CIPHER', tint: '#7CF0A0', say: null },
  { name: 'TANGO', tint: '#FF6E92', say: 'Two bassoons. Only one is sorry' },
  { name: '. . .', tint: '#A79CFF', say: 'Dead air. It is glad of the company' },
];

///////////////
// What is on the air
///////////////

// Each station is a list of { at, act(lead), hit }: when, what is heard, how hard it moves the cone.
const semis = (f, n) => f * 2 ** (n / 12);
const waltz = () => {
  const beat = 0.44;
  const list = [];
  let [at, from] = [0.1, 440];
  for (const [n, long] of [[0, 2], [3, 1], [7, 2], [8, 1], [7, 2], [3, 1], [2, 3], [-1, 2], [2, 1], [5, 2], [8, 1], [7, 2], [2, 1], [0, 3]]) {
    const [f, was, len] = [semis(440, n), from, long * beat];
    list.push({ at, hit: 0.5, act: (lead) => {
      sounds.tone(was, { at: lead, to: f, len: 0.16, level: 0.03, attack: 0.03 });
      sounds.tone(f, { at: lead + 0.08, len: len + 0.12, level: 0.05, attack: 0.1, vib: [5.6, f * 0.014] });
    } });
    at += len;
    from = f;
  }
  [0, 0, -4, -5, -5, -7, -5, 0].forEach((root, bar3) => [0, 1, 2].forEach((b) => list.push({ at: 0.1 + (bar3 * 3 + b) * beat, hit: b ? 0.25 : 1, act: (lead) => {
    if (!b) sounds.tone(semis(110, root), { at: lead, len: 0.4, level: 0.055, wave: 'triangle' });
    else for (const up of [3, 7]) sounds.tone(semis(220, root + up), { at: lead, len: 0.16, level: 0.014, wave: 'triangle' });
  } })));
  return list;
};
// A voice reading a list it has read every night for years: a fall at every stop.
const forecast = () => {
  const list = [0, 10.4].map((at) => ({ at: at + 0.1, hit: 1.2, act: (lead) => sounds.struck(98, { at: lead, len: 2.2, level: 0.08 }) }));
  let at = 1.5;
  ['1011 01', '110 1 10', '1 1 1010', '10 110 1', '101 1'].forEach((words, line) => {
    [...words].forEach((s, k) => {
      if (s === ' ') { at += 0.17; return; }
      const f = 148 - line * 4 - (k / words.length) * 34 + (s === '1' ? 14 : 0) + 6 * hash(line * 9 + k);
      const len = s === '1' ? 0.21 : 0.13;
      const vowel = 480 + 700 * hash(line * 5 + k * 3);
      list.push({ at, hit: s === '1' ? 0.7 : 0.4, act: (lead) => {
        sounds.tone(f, { at: lead, to: f * 0.93, len: len + 0.05, level: 0.07, wave: 'sawtooth', attack: 0.025, band: vowel, q: 5 });
        if (hash(k + line * 3) > 0.6) sounds.air(4200, { at: lead - 0 + len * 0.8, len: 0.05, level: 0.01 });
      } });
      at += len;
    });
    at += 0.55;
  });
  return list;
};
const pips = (hour) => {
  const list = Array.from({ length: 6 }, (_, k) => ({ at: 0.2 + k * 0.75, hit: 0.8, act: (lead) => sounds.tone(1000, { at: lead, len: k === 5 ? 0.5 : 0.12, level: 0.045, attack: 0.003 }) }));
  for (let k = 0; k < hour; k += 1) list.push({ at: 5.1 + k * 0.56, hit: 1.1, act: (lead) => { sounds.struck(k % 2 ? 1175 : 1319, { at: lead, len: 1.1, level: 0.045 }); sounds.click(lead, 0.015); } });
  return list;
};
const MORSE = { Q: '--.-', U: '..-', I: '..', E: '.', T: '-', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
const numbers = (word) => {
  const list = [0, 4, 9].map((n, k) => ({ at: 0.15 + k * 0.32, hit: 0.5, act: (lead) => sounds.struck(semis(660, n), { at: lead, len: 0.9, level: 0.03, of: 'comb' }) }));
  const dit = 0.105;
  let at = 1.5;
  const times = word.length > 2 ? 2 : 3;
  for (let again = 0; again < times; again += 1) {
    for (const letter of word) {
      for (const s of MORSE[letter]) {
        const len = s === '-' ? dit * 3 : dit;
        list.push({ at, hit: 0.7, lamp: len, act: (lead) => { sounds.tone(620, { at: lead, len, level: 0.05, attack: 0.006 }); sounds.click(lead, 0.012, 2400); } });
        at += len + dit;
      }
      at += dit * 2;
    }
    at += dit * 5;
  }
  return list;
};
const tango = () => {
  const step = 0.18;
  const reed = (f, len, level, lead) => { sounds.tone(f, { at: lead, len, level, wave: 'sawtooth', attack: 0.02, band: 640, q: 4, vib: [5, f * 0.008] }); sounds.tone(f * 2, { at: lead, len: len * 0.8, level: level * 0.25, wave: 'triangle', attack: 0.02 }); };
  const list = [];
  [0, 0, -5, -5, 0, 5, -5, 0].forEach((root, b) => [0, 3, 4, 6].forEach((s, k) => list.push({ at: 0.1 + (b * 8 + s) * step, hit: k ? 0.7 : 1.3, act: (lead) => reed(semis(73.4, root + (k === 2 ? 7 : 0)), k === 0 ? 0.4 : 0.2, 0.075, lead) })));
  for (const [s, n, long] of [[2, 7, 1], [3, 8, 1], [4, 7, 2], [6, 3, 2], [8, 2, 1], [9, 3, 1], [10, 0, 5], [18, -1, 1], [19, 2, 1], [20, 5, 3], [23, 4, 1], [24, 5, 2], [26, 2, 2], [28, -1, 4], [34, 7, 1], [35, 8, 1], [36, 12, 3], [39, 10, 1], [40, 8, 2], [42, 7, 2], [44, 5, 4], [48, 7, 1], [49, 5, 1], [50, 2, 2], [52, -1, 3], [56, 0, 3], [60, 7, 1], [62, 0, 2]]) list.push({ at: 0.1 + s * step, hit: 0.4, act: (lead) => reed(semis(146.8, n), long * step + 0.06, 0.06, lead) });
  return list;
};
const breath = () => {
  const list = [];
  for (let k = 0; k < 3; k += 1) {
    list.push({ at: 0.4 + k * 3.7, hit: 0, act: (lead) => { sounds.air(380, { at: lead, to: 820, len: 1.6, level: 0.035, q: 1.4, attack: 0.9 }); } });
    list.push({ at: 2.1 + k * 3.7, hit: 0, act: (lead) => { sounds.air(700, { at: lead, to: 230, len: 1.9, level: 0.045, q: 1.1, attack: 0.4 }); sounds.tone(70, { at: lead, to: 58, len: 1.7, level: 0.05, attack: 0.5 }); } });
  }
  // It has heard that somebody is there: a small glad hum.
  [[9.7, 131, 165], [10.35, 165, 147]].forEach(([at, f, to]) => list.push({ at, hit: 0.6, act: (lead) => sounds.tone(f, { at: lead, to, len: 0.6, level: 0.06, wave: 'triangle', attack: 0.15, vib: [5, 2] }) }));
  return list;
};

///////////////
// The case
///////////////

// A point of a rounded oblong's edge, u from 0 to 1 round it from the middle of its right side.
const SIDES = 9;
function rim(w, h, r) {
  const points = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([sx, sy], q) => { for (let k = 0; k <= SIDES; k += 1) { const a = (q + k / SIDES) * (Math.PI / 2); points.push([sx * (w / 2 - r) + Math.cos(a) * r, sy * (h / 2 - r) + Math.sin(a) * r]); } });
  points.push(points[0]);
  return points;
}
// The shell's side, from the back's edge to the front's: [how far in, z].
const EDGE = [[0.006, -DEEP], [0.0035, -DEEP + 0.0006], [0.0014, -DEEP + 0.0022], [0.0003, -DEEP + 0.0052], [0, -0.004], [0, 0.004], [0.0003, DEEP - 0.0052], [0.0014, DEEP - 0.0022], [0.0035, DEEP - 0.0006], [0.006, DEEP]];
function side(grow = 0, from = 0, to = 1, edge = EDGE) {
  const rims = edge.map(([i]) => rim(W - 2 * i + grow * 2, H - 2 * i + grow * 2, R - i + grow));
  const n = rims[0].length - 1;
  const [a, b] = [Math.round(from * n), Math.round(to * n)];
  return sheet(b - a, edge.length - 1, (u, v) => { const j = Math.round(v * (edge.length - 1)); const p = rims[j][a + Math.round(u * (b - a))]; return [p[0], p[1], edge[j][1] * (1 + (grow * 2) / DEEP)]; }, (u, v) => [u * 0.6 * (to - from), v * 0.06], from === 0 && to === 1);
}

// A round wire laid along such an edge.
const trim = (w, h, r, thick) => {
  const rims = Array.from({ length: 9 }, (_, j) => rim(w + 2 * thick * Math.cos((j / 8) * TAU), h + 2 * thick * Math.cos((j / 8) * TAU), r + thick * Math.cos((j / 8) * TAU)));
  return sheet(rims[0].length - 1, 8, (u, v) => { const j = Math.round(v * 8); const p = rims[j][Math.round(u * (rims[0].length - 1))]; return [p[0], p[1], -thick * Math.sin((j / 8) * TAU)]; }, (u, v) => [u * 3, v * 0.1], true);
};

function drawDial(pen, w, h) {
  const c = w / 2;
  const g = pen.createRadialGradient(c, c * 1.1, 0, c, c, c);
  for (const [t, ink] of [[0, '#6A5638'], [0.45, '#3A2C1C'], [0.8, '#1E150D'], [1, '#0C0805']]) g.addColorStop(t, ink);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  for (const [r, wide] of [[0.93, 3], [0.7, 2], [0.42, 1.5]]) { pen.strokeStyle = 'rgba(255,240,214,0.75)'; pen.lineWidth = wide; pen.beginPath(); pen.arc(c, c, c * r, Math.PI * 0.72, Math.PI * 2.28); pen.stroke(); }
  for (let k = 0; k <= 60; k += 1) {
    const a = place((k / 60) * 5);
    const long = k % 12 === 0 ? 0.13 : k % 6 === 0 ? 0.09 : 0.05;
    pen.strokeStyle = 'rgba(255,244,224,0.95)';
    pen.lineWidth = k % 12 === 0 ? 4 : 1.6;
    pen.beginPath();
    pen.moveTo(c - Math.sin(a) * c * 0.93, c - Math.cos(a) * c * 0.93);
    pen.lineTo(c - Math.sin(a) * c * (0.93 - long), c - Math.cos(a) * c * (0.93 - long));
    pen.stroke();
  }
  STATIONS.forEach(({ name }, k) => {
    const a = place(k);
    pen.save();
    pen.translate(c - Math.sin(a) * c * 0.53, c - Math.cos(a) * c * 0.53);
    pen.fillStyle = '#FFF6E2';
    pen.font = '700 ' + Math.round(w * 0.05) + 'px Futura, "Gill Sans", sans-serif';
    pen.fillText(name, 0, 0);
    pen.restore();
    pen.fillStyle = '#FFE9BE';
    disc(pen, c - Math.sin(a) * c * 0.755, c - Math.cos(a) * c * 0.755, w * 0.012);
  });
  pen.fillStyle = 'rgba(255,240,214,0.9)';
  pen.font = 'italic 600 ' + Math.round(w * 0.052) + 'px Georgia, serif';
  pen.fillText('all waves', c, h * 0.8);
  pen.font = '600 ' + Math.round(w * 0.034) + 'px Futura, sans-serif';
  pen.fillText('AND ONE OR TWO OTHERS', c, h * 0.87);
}

export default {
  id: 'poolradio', area: 'pool', place: 'on the bench by the water, or the tiles beside it', line: 'A wireless. Try the dial, or a good thump',
  build() {
    const g = new THREE.Group();
    shade(g, 0.118, 0.042, 0.72);
    const all = group(g);
    const body = group(all);
    const dial = group(all);
    const [chrome, steel] = [metals.silver(), metals.steel()];
    const cream = mat('#FFFFFF', { rough: 0.34, shine: 0.9, map: tiled(canvasTex(256, 256, (pen, w, h) => {
      pen.fillStyle = '#E9DCBC';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 34, 'rgba(150,104,52,', 0.13, 4);
      cloud(pen, w, h, 20, 'rgba(255,250,232,', 0.3, 9);
      for (let k = 0; k < 46; k += 1) scratch(pen, w * 0.5, h, k, k % 3 ? 'rgba(255,252,240,0.3)' : 'rgba(96,62,30,0.07)');
    })) });
    cream.map.repeat.set(1 / 0.13, 1 / 0.13);
    const dark = mat('#17110D', { rough: 0.9, shine: 0.4 });
    const hideOf = stuffs.tan();
    const thread = mat('#F1E2BE', { rough: 0.8 });
    const work = crew(body);
    // The shell, its front with a window for the loudspeaker, its back with a coin screw.
    const front = roundRect(W - 0.012, H - 0.012, R - 0.006);
    const hole = new THREE.Path(roundRect(GW, GH, 0.009).getPoints(8).map((p) => new THREE.Vector2(p.x + GX, p.y + GY - MID)).reverse());
    front.holes.push(hole);
    work.put(cream, side(), [0, MID, 0]);
    work.put(cream, new THREE.ShapeGeometry(front, 10), [0, MID, DEEP]);
    work.put(cream, new THREE.ShapeGeometry(roundRect(W - 0.012, H - 0.012, R - 0.006), 10), [0, MID, -DEEP], [0, Math.PI, 0]);
    work.put(dark, new THREE.PlaneGeometry(GW + 0.008, GH + 0.008), [GX, GY, -0.004]);
    // A chrome band round its waist, a trim round the grille, two slats across it, feet and screws.
    work.put(chrome, trim(W + 0.0006, H + 0.0006, R, 0.0015), [0, MID, 0]);
    work.put(chrome, trim(GW, GH, 0.009, 0.0021), [GX, GY, DEEP - 0.0003]);
    for (const y of [-0.0165, 0.0165]) work.put(chrome, bar([[-GW / 2, y, 0], [0, y, 0.0012], [GW / 2, y, 0]], 0.0013, 12, 8), [GX, GY, DEEP - 0.0004]);
    for (const [x, z] of [[-0.08, -0.014], [0.08, -0.014], [-0.08, 0.014], [0.08, 0.014]]) work.put(dark, lathe([[0, 0], [0.0052, 0, 1], [0.0062, 0.001], [0.0062, 0.0052]], 18, 1), [x, 0, z]);
    work.put(steel, lathe([[0.007, 0, 1], [0.007, 0.0008], [0.006, 0.0016], [0, 0.0018]], 28, 2), [-0.05, MID + 0.024, -DEEP], [-Math.PI / 2, 0, 0]);
    // Leather on the two corners it is set down on, sewn along its edge.
    const n = (SIDES + 1) * 4;
    for (const s of [-1, 1]) {
      const [from, to] = s < 0 ? [2 * (SIDES + 1), 3 * (SIDES + 1) - 1] : [3 * (SIDES + 1), n - 1];
      work.put(hideOf, side(0.0011, from / n, to / n), [0, MID, 0]);
      const edge = rim(W - 0.008, H - 0.008, R - 0.004).slice(from, to + 1);
      const [a, b] = [edge[0], edge[edge.length - 1]];
      const curve = Array.from({ length: 9 }, (_, k) => { const t = (k + 1) / 10; const p = [mix(b[0], a[0], t), mix(b[1], a[1], t)]; return [p[0] - s * 0.0022 * bump(t), p[1] + 0.0022 * bump(t)]; });
      for (const z of [DEEP + 0.0002, -DEEP - 0.0014]) work.put(hideOf, cut(shape([...edge, ...curve]), 0.0012, 0.0003, 4), [0, MID, z]);
      for (let k = 1; k < 8; k += 1) { const [p, q] = [curve[k - 1], curve[k]]; const c = [(p[0] + q[0]) / 2 + s * 0.0013, (p[1] + q[1]) / 2 - 0.0013]; work.put(thread, new THREE.CapsuleGeometry(0.00042, 0.0016, 1, 5), [c[0], c[1] + MID, DEEP + 0.0016], [0, 0, Math.atan2(q[1] - p[1], q[0] - p[0]) + Math.PI / 2]); }
    }
    // The handle: a strap of hide between two chrome lugs.
    work.put(hideOf, bar([[-0.071, 0.1395, 0], [-0.062, 0.151, 0], [-0.03, 0.1585, 0], [0, 0.16, 0], [0.03, 0.1585, 0], [0.062, 0.151, 0], [0.071, 0.1395, 0]], (v) => 0.0034 + 0.0012 * bump(v), 28, 12), [-0.008, 0, 0], [0, 0, 0], [1, 1, 1.9]);
    for (const x of [-0.079, 0.063]) { work.put(chrome, lathe([[0, -0.001], [0.0085, -0.001, 1], [0.0085, 0.0008], [0.006, 0.0026], [0.005, 0.006], [0.0062, 0.0085], [0.0045, 0.0105], [0, 0.011]], 20, 2), [x, FOOT + H, 0], [0, 0, 0], [1, 1, 1.35]); }
    for (let k = 0; k < 17; k += 1) { const t = (k - 8) / 8; work.put(thread, new THREE.CapsuleGeometry(0.0004, 0.0028, 1, 4), [t * 0.05 - 0.008, 0.1602 - 0.0068 * Math.abs(t) ** 2.6, 1.9 * (0.0034 + 0.0012 * bump(0.5 + t * 0.36)) + 0.0001], [0, 0, Math.PI / 2 - Math.sign(t) * 0.36 * Math.abs(t) ** 1.6]); }
    // Its back: slots to let the warmth out, and the battery's door with its thumb catch.
    for (let k = 0; k < 9; k += 1) work.put(dark, new THREE.CapsuleGeometry(0.0013, 0.024, 1, 7), [0.02 + k * 0.0075, MID + 0.024, -DEEP - 0.0001], [0, 0, 0], [1, 1, 0.35]);
    work.put(dark, new THREE.ShapeGeometry(roundRect(0.1196, 0.0436, 0.0068), 5), [0, MID - 0.032, -DEEP - 0.0002], [0, Math.PI, 0]);
    work.put(cream, cut(roundRect(0.118, 0.042, 0.006), 0.0014, 0.0005, 5), [0, MID - 0.032, -DEEP], [0, Math.PI, 0]);
    work.put(chrome, cut(roundRect(0.016, 0.005, 0.0024), 0.0016, 0.0005, 5), [0, MID - 0.014, -DEEP - 0.0012], [0, Math.PI, 0]);
    // Two knobs under the dial, ribbed at the edge.
    for (const [x, a] of [[DX - 0.0215, 0.5], [DX + 0.0215, -0.7]]) {
      work.put(chrome, turned([[0.0098, 0], [0.0098, 0.001], [0.0092, 0.0016], [0.0092, 0.0066], [0.0082, 0.0078], [0.0062, 0.0078], [0.005, 0.0071], [0, 0.0071]], 48, [0.0012, 0.007, 16, 0.09]), [x, 0.0295, DEEP], [Math.PI / 2, 0, 0]);
      work.put(dark, new THREE.CapsuleGeometry(0.0005, 0.003, 2, 6), [x - Math.sin(a) * 0.003, 0.0295 + Math.cos(a) * 0.003, DEEP + 0.0073], [0, 0, a]);
    }
    work.done();
    const badge = put(body, new THREE.PlaneGeometry(0.106, 0.0165), mat('#FFFFFF', { rough: 0.3, metal: 0.4, opacity: 1, map: canvasTex(512, 80, (pen, w, h) => {
      pen.textBaseline = 'middle';
      pen.fillStyle = '#7A3A20';
      pen.font = 'italic 700 50px "Snell Roundhand", "Brush Script MT", Georgia, serif';
      pen.fillText('Kasterborous', 8, h * 0.5);
      pen.font = '700 21px Futura, "Gill Sans", sans-serif';
      pen.fillText('SIX TRANSISTORS', 312, h * 0.42);
      pen.fillStyle = '#A8742E';
      pen.fillRect(312, h * 0.62, 184, 3);
    }) }), [GX, 0.1195, DEEP + 0.0003]);
    badge.renderOrder = 1;
    // The loudspeaker: a paper cone in the dark, and the cloth woven over it.
    const cone = put(body, lathe([[0.0405, 0.0135], [0.038, 0.0145], [0.0355, 0.012], [0.024, 0.006], [0.0125, 0.001, 1], [0.0115, 0.0042], [0.007, 0.0066], [0, 0.0074]], 32, 2), mat('#6E4E34', { rough: 0.8, side: THREE.DoubleSide, shine: 0.9, glow: '#000000' }), [GX, GY, 0.0015], [Math.PI / 2, 0, 0]);
    // Its light is strongest at the neck and dies toward the rim, over the pressed ribs of the paper.
    cone.material.emissiveMap = canvasTex(8, 128, (pen, w, h) => {
      for (let y = 0; y < h; y += 1) { const v = Math.round(255 * (1 - y / h) ** 1.3 * (0.72 + 0.28 * Math.sin((y / h) * TAU * 7))); pen.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; pen.fillRect(0, y, w, 1); }
    });
    const glow = halo(body, '#FFB650', 0.11, [GX, GY, 0.012], 0);
    const weave = tiled(canvasTex(128, 128, (pen, w) => {
      pen.clearRect(0, 0, w, w);
      const s = w / 8;
      for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) {
        const over = (i + j) % 2;
        for (const up of over ? [0, 1] : [1, 0]) {
          pen.fillStyle = up ? (i % 4 === 1 ? '#6E3418' : '#C09A58') : j % 4 === 2 ? '#E6CC90' : '#96702F';
          const o = s * 0.21;
          if (up) pen.fillRect(i * s + o, j * s, s - 2 * o, s); else pen.fillRect(i * s, j * s + o, s, s - 2 * o);
          pen.fillStyle = 'rgba(50,24,8,0.35)';
          if (up) pen.fillRect((i + 1) * s - o - 2, j * s, 2, s); else pen.fillRect(i * s, (j + 1) * s - o - 2, s, 2);
        }
      }
    }));
    weave.repeat.set(1 / 0.0125, 1 / 0.0125);
    const cloth = put(body, new THREE.ShapeGeometry(roundRect(GW, GH, 0.009), 8), mat('#FFFFFF', { rough: 0.7, map: weave, opacity: 1, shine: 1.2 }), [GX, GY, DEEP - 0.0022]);
    cloth.renderOrder = 1;

    // The dial: a milled ring, a lit face, the needle over it and a dome of glass.
    dial.position.set(DX, DY, DEEP);
    put(dial, turned([[DR + 0.0035, -0.0005], [DR + 0.0035, 0.0012], [DR + 0.0026, 0.002], [DR + 0.0026, 0.0064], [DR + 0.0014, 0.0078], [DR - 0.0006, 0.0078], [DR - 0.0018, 0.0064], [DR - 0.002, 0.001]], 96, [0.0022, 0.0062, 32, 0.05]), chrome, [0, 0, 0], [Math.PI / 2, 0, 0]);
    const face = lit('#FFFFFF', 1, { map: canvasTex(512, 512, drawDial) });
    put(dial, new THREE.CircleGeometry(DR - 0.0012, 56), face, [0, 0, 0.0012]);
    const needle = group(dial, [0, 0, 0.0028]);
    const hot = lit('#FF5A2A', 1.5);
    put(needle, cut(shape([[-0.0011, -0.0078], [0.0011, -0.0078], [0.0008, 0.0095], [0.0002, 0.0128], [0.0002, 0.0212], [0.0007, 0.0232], [0, 0.0305], [-0.0007, 0.0232], [-0.0002, 0.0212], [-0.0002, 0.0128], [-0.0008, 0.0095]]), 0.0008, 0.0002, 2), hot);
    put(needle, lathe([[0.0042, 0], [0.0042, 0.001], [0.003, 0.0022], [0, 0.0026]], 28, 2), metals.brass(), [0, 0, 0], [Math.PI / 2, 0, 0]);
    const spark = halo(needle, '#FF7A3A', 0.014, [0, 0.022, 0.001], 0.4);
    const dome = put(dial, lathe([[DR - 0.001, 0], [DR * 0.75, 0.0026], [DR * 0.4, 0.0042], [0, 0.0048]], 48, 2), glass('#F4F8FA', { body: 0.02, edge: 0.5, shine: 1.1 }), [0, 0, 0.0055], [Math.PI / 2, 0, 0]);
    dome.renderOrder = 3;
    const bloom = halo(dial, '#FFB650', 0.13, [0, 0, 0.009], 0.1);
    // The tuning lamp between the knobs.
    const bulb = lit('#FFFFFF', 1);
    put(body, new THREE.SphereGeometry(0.0024, 14, 8), bulb, [DX, 0.0295, DEEP + 0.0008]);
    put(body, new THREE.TorusGeometry(0.0029, 0.0007, 8, 22), chrome, [DX, 0.0295, DEEP + 0.0004]);
    const wink = halo(body, '#7CF0A0', 0.03, [DX, 0.0295, DEEP + 0.004], 0);

    // The aerial: four tubes, each out of the last, on a knuckle at the back.
    const mast = group(body, [0.0885, FOOT + H + 0.0015, -0.012]);
    put(mast, lathe([[0.0068, -0.0025], [0.0068, 0, 1], [0.0058, 0.0014], [0.0036, 0.0026], [0.0036, 0.0065], [0.0026, 0.0078], [0, 0.0078]], 26, 3), chrome);
    const tubes = [];
    let on = group(mast, [0, 0.006, 0]);
    [0.0027, 0.0021, 0.0015, 0.001].forEach((r, k) => {
      const tube = group(on);
      put(tube, lathe([[r * 0.7, 0], [r, 0.0004, 1], [r, 0.0425, 1], [r * 1.12, 0.0428], [r * 1.12, 0.0442], [r * 0.7, 0.0446]], 18, 1), chrome);
      if (k) tubes.push(tube);
      on = tube;
    });
    put(on, new THREE.SphereGeometry(0.0028, 14, 10), chrome, [0, 0.046, 0]);
    const tip = halo(on, '#FFB650', 0.03, [0, 0.046, 0], 0);
    // What it catches, seen for a moment: rings of light going out from the tip.
    const ringTex = canvasTex(256, 256, (pen, w) => { const q = pen.createRadialGradient(w / 2, w / 2, w * 0.36, w / 2, w / 2, w * 0.5); for (const [t, a] of [[0, 0], [0.6, 0.35], [0.8, 1], [0.88, 0.3], [1, 0]]) q.addColorStop(t, 'rgba(255,255,255,' + a + ')'); pen.fillStyle = q; pen.fillRect(0, 0, w, w); });
    const waves = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0 })); s.raycast = () => {}; s.position.set(0, 0.046, 0); s.scale.setScalar(0.012); on.add(s); return { s, age: 9 }; });

    const hidden = hide(4, g, [GX, GY, DEEP + 0.006]);
    const play = clockwork();
    const [turn, bend, nod, rock, tilt, long] = [spring(place(0) + 0.3, 15, 0.5), spring(0, 17, 0.09), spring(0, 14, 0.12), spring(0, 24, 0.2), spring(0, 26, 0.22), spring(0.3, 10, 0.55)];
    const state = { station: -1, thumps: 0, playing: false, began: 0, score: [], next: 0, life: 0, hit: 0, lamp: 0, wave: 0, beat: 0, now: 0, jitter: 0 };
    const tint = new THREE.Color(STATIONS[0].tint);
    const aim = new THREE.Color(STATIONS[0].tint);
    const hiss = (seconds) => {
      sounds.air(1300, { to: 3400, len: seconds, level: 0.045, q: 0.6, attack: 0.05 });
      sounds.tone(2600, { to: 380, len: seconds * 0.8, level: 0.016, attack: 0.05, vib: [9, 60] });
      sounds.tone(500, { at: seconds * 0.4, to: 1900, len: seconds * 0.5, level: 0.012, attack: 0.05 });
      for (let k = 0; k < 5; k += 1) sounds.click(hash(k * 3 + state.thumps) * seconds, 0.02, 1500 + 2400 * hash(k));
    };
    const hush = () => { state.playing = false; state.score = []; state.next = 0; };
    const start = (ctx) => {
      const k = state.station;
      const busy = (ctx.sessions ?? []).filter((s) => /work|busy/i.test(s.status ?? '')).length;
      const hour = Math.floor(ctx.hour ?? 12) % 12 || 12;
      state.score = [waltz, forecast, () => pips(hour), () => numbers(busy ? String(busy) : 'QUIET'), tango, breath][k]().sort((a, b) => a.at - b.at);
      state.next = 0;
      state.began = state.now;
      state.playing = true;
      state.beat = 0;
      const told = k === 2 ? (hour === 1 ? 'One o\'clock' : hour + ' o\'clock') + ', wherever that is' : k === 3 ? (busy ? 'Somebody is counting: ' + busy + ' at work' : 'Q, U, I, E, T. So it is') : STATIONS[k].say;
      ctx.say?.(told);
      ctx.tell?.('wireless', STATIONS[k].name);
    };
    const tune = (k, ctx, seconds = 0.95) => {
      hush();
      state.station = k;
      aim.set(STATIONS[k].tint);
      const from = turn.to;
      const to = place(k);
      hiss(seconds);
      long.to = 1;
      // It overshoots the station, comes back for it, and holds.
      play.go(seconds, (p) => { state.jitter = bump(p); turn.to = p < 0.75 ? mix(from, to - 0.22 * Math.sign(from - to || 1), ease(p / 0.75)) : mix(to - 0.22 * Math.sign(from - to || 1), to, out((p - 0.75) / 0.25)); if (p === 1) start(ctx); });
    };
    return {
      group: g,
      parts: { dial, body },
      line: () => (state.playing ? (state.station === 5 ? 'Something is in there, and it is kind' : 'Turn on. There are six') : state.station < 0 ? 'A wireless. Try the dial, or a good thump' : state.station === 4 ? 'One station left. It has no name' : 'Still warm. Try the dial, or a thump'),
      click(part, ctx) {
        if (hidden.click(ctx)) return;
        if (play.busy) return;
        if (part !== 'body') { sounds.ratchet(7, 0.07, { level: 0.018 }); tune((state.station + 1) % 6, ctx); return; }
        const way = state.thumps % 3;
        state.thumps += 1;
        hush();
        sounds.thud(0, 0.16, 120);
        sounds.struck(310, { of: 'tin', level: 0.05, len: 0.8 });
        sounds.ratchet(4, 0.045, { at: 0.05, level: 0.02, f: 1500, more: 1.4 });
        rock.push(2.6 * (state.thumps % 2 ? 1 : -1));
        tilt.push(-3);
        bend.push(9);
        nod.push(5);
        state.hit = 2.4;
        play.go(0.34, (p) => { all.position.y = 0.012 * bump(p); if (p === 1) sounds.thud(0, 0.07, 160); });
        if (way === 0) play.at(0.42, () => tune((Math.max(0, state.station) + 3) % 6, ctx, 0.6));
        if (way === 1) {
          // Down comes the aerial, tube by tube; it thinks about it; up it goes again.
          ctx.say?.('Now look what you have done');
          [0, 1, 2].forEach((k) => sounds.struck(900 + k * 260, { at: 0.14 + k * 0.1, of: 'tin', level: 0.035, len: 0.3 }));
          play.at(0.1, () => { long.to = 0; });
          sounds.tone(420, { at: 0.5, to: 150, len: 0.7, level: 0.03, wave: 'triangle', attack: 0.05 });
          play.at(1.7, () => { [0, 1, 2].forEach((k) => sounds.click(k * 0.09, 0.03, 2200 + k * 500)); tune((state.station + 5) % 6, ctx, 0.8); });
        }
        if (way === 2) {
          // All six at once, a gasp of each, and then the quiet one.
          STATIONS.forEach((s, k) => play.at(0.45 + k * 0.3, () => {
            state.station = k;
            aim.set(s.tint);
            tint.copy(aim);
            turn.to = place(k);
            state.hit = 1.5;
            state.lamp = 0.12;
            state.wave = 1;
            bend.push(k % 2 ? 3 : -3);
            sounds.air(2400, { len: 0.06, level: 0.04 });
            [() => sounds.tone(660, { len: 0.24, level: 0.045, attack: 0.04, vib: [6, 9] }), () => sounds.tone(140, { len: 0.22, level: 0.07, wave: 'sawtooth', band: 700, q: 5 }), () => sounds.struck(1319, { len: 0.6, level: 0.05 }), () => [0, 0.09, 0.18].forEach((at) => sounds.tone(620, { at, len: 0.05, level: 0.05 })), () => sounds.tone(73.4, { len: 0.24, level: 0.08, wave: 'sawtooth', band: 640, q: 4 }), () => sounds.air(700, { to: 250, len: 0.9, level: 0.05, attack: 0.2 })][k]();
          }));
          play.at(2.6, () => start(ctx));
        }
      },
      frame(t, dt, ctx) {
        state.now = t;
        play.tick(t);
        hidden.frame(t, dt, ctx);
        const step = Math.min(dt, 0.1);
        const since = t - state.began;
        if (state.playing) {
          if (dt > 1 || since > LAST + 0.3) { if (dt <= 1) sounds.air(2200, { to: 900, len: 0.5, level: 0.02, attack: 0.1 }); hush(); }
          while (state.playing && state.next < state.score.length && state.score[state.next].at <= since + 0.06) {
            const cue = state.score[state.next];
            state.next += 1;
            cue.act(Math.max(0, cue.at - since));
            state.hit = Math.max(state.hit, cue.hit);
            if (cue.lamp) state.lamp = cue.lamp;
            if (cue.hit >= 0.7) { state.beat += 1; state.wave = 1; bend.push((state.beat % 2 ? 1 : -1) * 2.1 * cue.hit); nod.push(0.8 * cue.hit); }
          }
        }
        const k = state.station;
        const live = state.playing ? clamp(since / 0.4) * (1 - ease(clamp((since - LAST + 1.6) / 1.6))) : 0;
        state.life += (live - state.life) * (1 - Math.exp(-step * 6));
        state.hit *= Math.exp(-step * 9);
        state.lamp = Math.max(0, state.lamp - step);
        // Dead air: in for a breath, out for a longer one, and the whole set with it.
        const q = ((since - 0.4) % 3.7) / 3.7;
        const lungs = state.playing && k === 5 && since > 0.4 ? (q < 0.45 ? ease(q / 0.45) : 1 - ease((q - 0.45) / 0.55)) * live : 0;
        body.scale.set(1 + 0.012 * lungs, 1 + 0.02 * lungs, 1 + 0.07 * lungs);
        dial.scale.setScalar(1 + 0.012 * lungs);
        dial.position.z = DEEP * (1 + 0.07 * lungs);
        dial.position.y = DY * (1 + 0.02 * lungs);
        cone.position.z = 0.0015 + Math.sin(t * 74) * 0.0016 * clamp(state.hit) + 0.0045 * lungs + 0.0016 * clamp(state.hit);
        all.rotation.z = rock.tick(dt) * 0.55;
        all.rotation.x = tilt.tick(dt) * 0.4;
        // The needle keeps time about its station; in the quiet it leans to whoever is there.
        const lean = k === 5 ? clamp(Math.atan2(ctx.eye?.x ?? 0, ctx.eye?.z ?? 1), -0.5, 0.5) * -0.35 * live + 0.12 * lungs : 0;
        const sway = bend.tick(dt);
        needle.rotation.z = turn.tick(dt) + sway * 0.3 * (0.25 + state.life) + lean + 0.03 * state.jitter * Math.sin(t * 61);
        const up = clamp(long.tick(dt), 0, 1.06);
        mast.rotation.set(-0.12 + nod.tick(dt) * 0.18 + 0.05 * lungs, 0, -0.3 + sway * 0.45 - 0.75 * ease(clamp(1 - up / 0.28)));
        tubes.forEach((tube, i) => { tube.position.y = 0.0035 + 0.0385 * clamp(up * 1.25 - (2 - i) * 0.12, 0, 1); });
        tint.lerp(aim, 1 - Math.exp(-step * 7));
        const breathe = 0.5 + 0.5 * Math.sin(t * 1.1);
        const power = 1.15 + 0.1 * breathe + state.life * (0.75 + 0.35 * clamp(state.hit)) + 0.6 * lungs - 0.45 * state.jitter * hash(Math.floor(t * 24));
        face.color.copy(tint).lerp(WHITE, 0.3).multiplyScalar(power);
        bloom.material.color.copy(tint);
        bloom.material.opacity = 0.07 + 0.02 * breathe + 0.2 * state.life + 0.12 * clamp(state.hit) * state.life + 0.2 * lungs;
        cone.material.emissive.copy(tint);
        cone.material.emissiveIntensity = (0.4 + 1.9 * clamp(state.hit)) * state.life + 1.9 * lungs;
        glow.material.color.copy(tint);
        glow.material.opacity = 0.3 * state.life + 0.4 * clamp(state.hit) * state.life + 0.35 * lungs;
        spark.material.opacity = 0.3 + 0.4 * state.life;
        const on1 = state.lamp > 0 ? 1 : 0;
        bulb.color.copy(k === 3 || on1 ? GREEN : tint).multiplyScalar(0.25 + 0.5 * state.life * (k === 3 ? 0 : 1) + 2 * on1);
        wink.material.opacity = 0.9 * on1;
        tip.material.color.copy(tint);
        tip.material.opacity = 0.75 * clamp(state.hit) * Math.max(state.life, state.jitter) + 0.25 * state.life;
        if (state.wave) { state.wave = 0; const w = waves.reduce((a, b) => (a.age > b.age ? a : b)); w.age = 0; w.s.material.color.copy(tint); }
        for (const w of waves) {
          w.age += step;
          const p = clamp(w.age / 0.85);
          w.s.scale.setScalar(0.012 + 0.15 * out(p));
          w.s.material.opacity = p < 1 ? 0.8 * (1 - p) ** 1.4 : 0;
        }
      },
    };
  },
};
const WHITE = new THREE.Color('#FFFFFF');
const GREEN = new THREE.Color('#7CF0A0');
