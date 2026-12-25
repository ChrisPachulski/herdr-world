// Table squash: a cigar box on the stringer's desk that opens out into a tin court with two tin players in it. Wound and
// served, they play. The one in the long scarf always wins, the marker's drum turns over the score, and at nine
// they shake hands. A sonic on the ball gives them three of it, and they manage.
import { THREE, TAU, hash, clamp, lerp, smooth, brass, steel, wood, enamel, group, words, rope, turned, slab, weld, screw, windingKey, canvasTex, FACE, SERIF } from './bits.js';
import { tint } from '../kit.js';

const W = 0.128, D = 0.19, H = 0.062, T = 0.004;      // the court: across, front wall to back, the walls' height
const F = 0.0135;                                     // its floor over the table

// A rally worked out beforehand: where the ball is struck and what it bounces off, as points in time.
function rally(seed, shots) {
  const path = [];
  let t = 0;
  let from = [seed % 2 ? 0.03 : -0.03, 0.017, 0.05];
  const hits = [];
  for (let k = 0; k < shots; k += 1) {
    const who = k % 2;
    const quick = 0.94 - Math.min(0.34, k * 0.035);
    const wall = [lerp(-0.045, 0.045, hash(seed * 7 + k * 3.1)), lerp(0.022, 0.044, hash(seed * 5 + k * 2.3)), -D / 2 + 0.004];
    const to = [lerp(0.012, 0.046, hash(seed * 3 + k * 5.3)) * (who ? -1 : 1), 0.004, lerp(0.012, 0.05, hash(seed + k * 9.1))];
    const next = [to[0] * 1.12, 0.02 + 0.012 * hash(seed + k), Math.min(0.075, to[2] + 0.02)];
    hits.push({ t, who, at: from });
    path.push({ t, at: from, kind: 'hit' }, { t: t + quick * 0.36, at: wall, kind: 'wall' });
    // Every other one comes round by a side wall.
    if (hash(seed * 11 + k) > 0.45) { const s = Math.sign(to[0]); path.push({ t: t + quick * 0.56, at: [s * (W / 2 - 0.004), 0.034, lerp(wall[2], to[2], 0.5)], kind: 'wall' }); }
    path.push({ t: t + quick * 0.8, at: to, kind: 'floor' });
    t += quick;
    from = next;
  }
  path.push({ t, at: from, kind: 'miss' }, { t: t + 0.4, at: [from[0], 0.003, D / 2 - 0.006], kind: 'floor' }, { t: t + 0.9, at: [from[0] * 0.6, 0.003, 0.045], kind: 'rest' });
  return { path, hits, long: t + 0.9 };
}
function along(path, t) {
  let i = 0;
  while (i < path.length - 2 && path[i + 1].t < t) i += 1;
  const [a, b] = [path[i], path[i + 1]];
  const p = clamp((t - a.t) / Math.max(1e-4, b.t - a.t));
  const arc = b.kind === 'floor' || a.kind === 'floor' ? 0.012 : 0.004;
  return { at: [lerp(a.at[0], b.at[0], p), lerp(a.at[1], b.at[1], p) + arc * 4 * p * (1 - p), lerp(a.at[2], b.at[2], p)], i };
}

export default {
  id: 'squash-toy',
  name: 'Table squash, with players',
  room: 'squash',
  place: { at: [3.36, -3.95, 8.72], turn: 0.12 },
  line: (f) => f.state.says ?? 'A cigar box. Something in it rattles, and complains',
  hold: { face: [0.78, 0, 0], size: 0.225, at: [0, 0.028, -0.004] },
  parts: {
    lid: (f) => (f.state.open ? 'The back of the court. Shut it, and they go to bed' : 'The clasp'),
    key: (f) => (f.state.wound ? 'Wound' : 'Wind them up'),
    ball: (f) => (f.state.on ? 'In play' : 'Serve it'),
    score: 'The marker. He has never once been wrong, he says',
  },
  sound: {
    open: (s, open) => { s.tick({ loud: 0.4, pitch: 1700 }); for (let k = 0; k < 4; k += 1) s.thud({ at: 0.15 + k * 0.13, loud: 0.26, pitch: (open ? 190 : 260) + k * 24 }); s.ring(open ? 1047 : 784, { at: 0.7, for: 0.8, loud: 0.1 }); },
    wind: (s) => { for (let k = 0; k < 10; k += 1) s.tick({ at: k * 0.08, loud: 0.3, pitch: 1600 + (k % 2) * 220 }); },
    hit: (s) => { s.tone({ pitch: 640, to: 380, for: 0.05, loud: 0.5 }); s.noise({ band: 1900, q: 1.4, for: 0.03, loud: 0.4 }); },
    wall: (s) => { s.tone({ pitch: 230, to: 150, for: 0.06, loud: 0.5 }); s.ring(1900, { for: 0.12, loud: 0.05 }); },
    floor: (s) => s.tone({ pitch: 170, to: 110, for: 0.05, loud: 0.34 }),
    squeak: (s) => s.tone({ pitch: 1900, to: 2500, for: 0.05, loud: 0.07 }),
    point: (s) => { s.ring(1568, { for: 0.8, loud: 0.26 }); s.tick({ at: 0.25, loud: 0.4, pitch: 1300 }); s.tick({ at: 0.36, loud: 0.3, pitch: 1500 }); },
    game: (s) => { for (let k = 0; k < 20; k += 1) s.noise({ band: 1800 + 900 * hash(k), q: 1.4, at: 0.05 + k * 0.07 + 0.05 * hash(k * 3), for: 0.035, loud: 0.16 }); s.ring(1047, { for: 1.2, loud: 0.2 }); s.ring(1319, { at: 0.18, for: 1.2, loud: 0.2 }); s.ring(1568, { at: 0.36, for: 1.5, loud: 0.22 }); },
    three: (s) => { s.tone({ wave: 'sawtooth', pitch: 1600, to: 2200, band: 2300, warble: [30, 140], for: 0.6, loud: 0.12 }); [659, 784, 988].forEach((p, k) => s.ring(p, { at: 0.5 + k * 0.1, for: 0.7, loud: 0.16 })); },
  },
  make(f) {
    const metal = brass(f), tin = steel(f, { ink: '#8E949A' });
    const cigar = wood(f, 'mahogany', { coat: 0.7 });
    // The tray: a floor of boards with its red lines, over the clockwork.
    f.put(slab(W + 0.012, D + 0.012, 0.0125, { round: 0.003, edge: 0.001 }), cigar, [0, 0.00625, 0], [-Math.PI / 2, 0, 0]);
    f.put(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), f.finish({ rough: 0.35, coat: 0.6, worn: 0.3, map: canvasTex(640, 950, (pen, w, h) => {
      for (let k = 0; k < 20; k += 1) { pen.fillStyle = `hsl(${30 + 5 * hash(k)}, 52%, ${56 + 9 * hash(k * 3)}%)`; pen.fillRect((k * w) / 20, 0, w / 20 - 1, h); for (let q = 0; q < 6; q += 1) { pen.fillStyle = 'rgba(90,50,20,0.13)'; pen.fillRect((k * w) / 20 + hash(k * 5 + q) * 28, hash(k * 7 + q) * h, 1.5, 90); } pen.fillStyle = 'rgba(60,30,10,0.5)'; pen.fillRect((k * w) / 20, hash(k * 9) * h, w / 20 - 1, 1.5); }
      pen.strokeStyle = '#B8241C';
      pen.lineWidth = 9;
      pen.beginPath();
      pen.moveTo(0, h * 0.56); pen.lineTo(w, h * 0.56);
      pen.moveTo(w / 2, h * 0.56); pen.lineTo(w / 2, h);
      pen.moveTo(w * 0.25, h * 0.56); pen.lineTo(w * 0.25, h * 0.72); pen.lineTo(0, h * 0.72);
      pen.moveTo(w * 0.75, h * 0.56); pen.lineTo(w * 0.75, h * 0.72); pen.lineTo(w, h * 0.72);
      pen.stroke();
    }) }), [0, F, 0]);
    // Its walls fold: front and sides stand up on their hinges; the lid is the back, of glass in a frame.
    const plaster = (w, h, lines) => f.finish({ rough: 0.7, worn: 0.3, dirt: '#8A7A5A', side: THREE.DoubleSide, map: canvasTex(512, Math.round((512 * h) / w), (pen, pw, ph) => { pen.fillStyle = '#F0E8D2'; pen.fillRect(0, 0, pw, ph); for (let k = 0; k < 70; k += 1) { pen.fillStyle = 'rgba(50,40,30,0.2)'; pen.beginPath(); pen.arc(hash(k * 3) * pw, hash(k * 5) * ph, 2 + 3 * hash(k), 0, TAU); pen.fill(); } pen.fillStyle = '#B8241C'; for (const y of lines) pen.fillRect(0, ph * (1 - y) - 3, pw, 6); if (lines.length > 1) pen.fillRect(0, ph * 0.9, pw, ph * 0.1); }) });
    const wall = (w, h, at, turn, map) => { const hinge = group(f, at, [0, turn, 0]); const leaf = group(f, [0, 0, 0], [0, 0, 0], hinge); f.put(slab(w, h, T, { round: 0.0012, edge: 0.0008 }), cigar, [0, h / 2, -T / 2 - 0.0002], [0, 0, 0], leaf); f.put(new THREE.PlaneGeometry(w - 0.003, h - 0.003), map, [0, h / 2, 0.0002], [0, 0, 0], leaf); f.put(weld([-1, 1].map((s) => [new THREE.CylinderGeometry(0.0014, 0.0014, 0.012, 12), [s * w * 0.3, 0, -0.001], [0, 0, Math.PI / 2]])), metal, [0, 0, 0], [0, 0, 0], leaf); return leaf; };
    const front = wall(W + 0.008, H, [0, F, -D / 2], 0, plaster(W, H, [0.1, 0.42, 0.88]));
    const left = wall(D, H, [-W / 2, F, 0], Math.PI / 2, plaster(D, H, [0.86])), right = wall(D, H, [W / 2, F, 0], -Math.PI / 2, plaster(D, H, [0.86]));
    const backHinge = group(f, [0, F, D / 2]);
    const back = group(f, [0, 0, 0], [0, 0, 0], backHinge);
    f.put(weld([[slab(W + 0.012, 0.006, T, { round: 0.001 }), [0, 0.003, 0.001]], [slab(W + 0.012, 0.006, T, { round: 0.001 }), [0, D - 0.003, 0.001]], ...[-1, 1].map((s) => [slab(0.006, D, T, { round: 0.001 }), [s * (W / 2 + 0.003), D / 2, 0.001]]), [slab(W + 0.01, D - 0.004, 0.002, { round: 0.001 }), [0, D / 2, 0.0028]]]), cigar, [0, 0, 0], [0, 0, 0], back);
    f.put(new THREE.PlaneGeometry(W * 0.94, D * 0.94), f.finish({ rough: 0.55, coat: 0.3, worn: 0.4, map: canvasTex(520, 760, (pen, w, h) => { pen.fillStyle = '#EADBB4'; pen.fillRect(0, 0, w, h); pen.strokeStyle = '#7A2A1C'; pen.lineWidth = 10; pen.strokeRect(20, 20, w - 40, h - 40); pen.lineWidth = 3; pen.strokeRect(36, 36, w - 72, h - 72); words(pen, 'PRYDON', w / 2, h * 0.15, 78, { color: '#7A2A1C', spread: 0.12 }); words(pen, 'finest panatellas', w / 2, h * 0.235, 38, { style: 'italic 500', color: '#7A2A1C' }); pen.fillStyle = '#2A5A4A'; pen.beginPath(); pen.arc(w / 2, h * 0.5, 126, 0, TAU); pen.fill(); pen.strokeStyle = '#D8A840'; pen.lineWidth = 8; pen.stroke(); pen.lineWidth = 6; for (const s of [-1, 1]) { pen.save(); pen.translate(w / 2, h * 0.5); pen.rotate(s * 0.65); pen.beginPath(); pen.ellipse(0, -52, 30, 40, 0, 0, TAU); pen.moveTo(0, -12); pen.lineTo(0, 88); for (let k = -2; k <= 2; k += 1) { pen.moveTo(k * 11, -86); pen.lineTo(k * 11, -18); pen.moveTo(-27, -52 + k * 13); pen.lineTo(27, -52 + k * 13); } pen.lineWidth = 2.5; pen.stroke(); pen.restore(); } words(pen, 'CONTENTS: TWO, AND A GRUDGE', w / 2, h * 0.79, 24, { color: '#7A2A1C', spread: 0.05, width: w * 0.78 }); words(pen, 'do not smoke', w / 2, h * 0.87, 34, { style: 'italic 500', color: '#7A2A1C' }); }) }), [0, D / 2, 0.0044], [0, 0, 0], back);
    f.put(turned([[0, 0.0032], [0.0034, 0.003], [0.0044, 0.0012], [0.0044, 0]], { sides: 28 }), metal, [0, D - 0.002, 0.0008], [-Math.PI / 2, 0, 0], back);
    f.part('lid', back, 0.002);
    // The key in the side of the tray; the marker's drums over the front wall.
    const key = group(f, [W / 2 + 0.0062, 0.0066, 0.045], [0, Math.PI / 2, 0]);
    const keyTurn = group(f, [0, 0, 0.0018], [0, 0, 0], key);
    f.put(windingKey(0.0112), tin, [0, 0, 0], [0, 0, 0], keyTurn);
    f.part('key', key, 0.004);
    const board = group(f, [0, H + 0.0075, -T / 2], [0, 0, 0], front);
    f.put(weld([[slab(0.05, 0.0165, 0.0095, { round: 0.002 }), [0, 0, 0]]]), enamel(f, '#1E4A38', { map: canvasTex(500, 165, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); words(pen, 'THEM', w * 0.17, h * 0.24, 24, { font: FACE, style: '700', color: '#E8C860' }); words(pen, 'HIM', w * 0.83, h * 0.24, 24, { font: FACE, style: '700', color: '#E8C860' }); }) }), [0, 0, 0], [0, 0, 0], board);
    const digits = f.finish({ rough: 0.4, coat: 0.4, worn: 0.15, map: canvasTex(640, 64, (pen, w, h) => { pen.fillStyle = '#F2EAD4'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 10; k += 1) { pen.save(); pen.translate((k + 0.5) * 64, h / 2); words(pen, String(k), 0, 2, 46, { font: FACE, style: '700', color: '#1A1A1A' }); pen.restore(); } }) });
    const drums = [-0.0085, 0.0085].map((x) => { const g = new THREE.CylinderGeometry(0.0062, 0.0062, 0.0085, 60, 1, true); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i += 1) { const [a, b] = [uv.getX(i), uv.getY(i)]; uv.setXY(i, a, b); } const d = group(f, [x, -0.0012, 0.0006], [0, 0, 0], board); const spin = group(f, [0, 0, 0], [0, 0, 0], d); f.put(g, digits, [0, 0, 0], [0, 0, 0], spin); f.put(weld([-1, 1].map((s) => [new THREE.CylinderGeometry(0.0064, 0.0064, 0.0007, 40), [0, s * 0.0046, 0]])), metal, [0, 0, 0], [0, 0, 0], spin); return spin; });
    f.part('score', board, 0.002);
    // Two players in lithographed tin: him in his scarf, and the other fellow; each turns at the waist to strike.
    const suit = f.finish({ tinted: true, rough: 0.32, coat: 0.7, metal: 0.15, worn: 0.35, dirt: '#5A5A60' });
    const player = (his) => {
      const g = group(f, [0, F, 0]);
      const legs = group(f, [0, 0, 0], [0, 0, 0], g);
      const [shirt, hair, skin] = his ? ['#F2EAD2', '#5A3018', '#EEC4A0'] : ['#C8D8E8', '#1A1412', '#E2B48E'];
      f.put(weld([[tint(turned([[0, 0], [0.0072, 0], [0.0078, 0.0006], [0.0072, 0.0012], [0, 0.0014]], { sides: 28 }), '#4A5058')], ...[-1, 1].flatMap((s) => [[tint(new THREE.CapsuleGeometry(0.0016, 0.0078, 5, 12), skin), [s * 0.0026, 0.0066, 0]], [tint(slab(0.0042, 0.0026, 0.0068, { round: 0.0011 }), '#F6F6F2'), [s * 0.0028, 0.0024, 0.001]], [tint(new THREE.CylinderGeometry(0.0019, 0.0018, 0.0016, 14), his ? '#C83A2A' : '#2A5AA0'), [s * 0.0026, 0.0056, 0]]]), [tint(turned([[0.0052, 0], [0.0054, 0.001], [0.0046, 0.0052], [0, 0.0054]], { sides: 26 }), '#F4F2EA'), [0, 0.0108, 0], [0, 0, 0], [1, 1, 0.72]]]), suit, [0, 0, 0], [0, 0, 0], legs);
      const top = group(f, [0, 0.0155, 0], [0, 0, 0], g);
      const parts = [
        [tint(turned([[0.0044, 0], [0.0049, 0.003], [0.0054, 0.0068], [0.0038, 0.0098], [0.0016, 0.0108], [0.0014, 0.0122]], { sides: 28 }), shirt), [0, 0, 0], [0, 0, 0], [1, 1, 0.68]],
        [tint(new THREE.SphereGeometry(0.0041, 24, 18), skin), [0, 0.0158, 0.0003], [0, 0, 0], [0.92, 1.08, 0.96]],
        ...[-1, 1].map((s) => [tint(new THREE.SphereGeometry(0.00052, 8, 6), '#140C0A'), [s * 0.0014, 0.0163, 0.0041]]),
        [tint(new THREE.SphereGeometry(0.0008, 10, 8), skin), [0, 0.0153, 0.0044]],
        [tint(new THREE.CapsuleGeometry(0.0013, 0.0062, 5, 10), shirt), [-0.0066, 0.0058, 0.0006], [0.2, 0, -0.32]],
      ];
      if (his) { for (let k = 0; k < 26; k += 1) { const a = hash(k * 3) * TAU, b = hash(k * 5) * 1.5 - 0.15; parts.push([tint(new THREE.SphereGeometry(0.0013 + 0.0007 * hash(k), 8, 6), k % 3 ? hair : '#6E4022'), [Math.cos(a) * Math.cos(b) * 0.0042, 0.0168 + Math.sin(b) * 0.0036, Math.sin(a) * Math.cos(b) * 0.0038 - 0.0012]]); }
        ['#8A3A24', '#C89A40', '#6A7034', '#7A4A5A', '#B8A070', '#8A3A24', '#C89A40', '#6A7034', '#7A4A5A'].forEach((c, k) => parts.push([tint(new THREE.TorusGeometry(0.0026, 0.00115, 8, 9, TAU / 9), c), [0, 0.0116, 0.0002], [Math.PI / 2, 0, (k / 9) * TAU]], [tint(new THREE.BoxGeometry(0.0026, 0.0016, 0.0007), c), [0.0016, 0.0105 - k * 0.00155, 0.0042 + 0.0002 * Math.sin(k)]])); }
      else parts.push([tint(new THREE.SphereGeometry(0.0044, 20, 12, 0, TAU, 0, 1.45), hair), [0, 0.0164, -0.0004], [-0.2, 0, 0]], [tint(new THREE.BoxGeometry(0.0034, 0.0006, 0.0008), hair), [0, 0.0142, 0.0044]]);
      f.put(weld(parts), suit, [0, 0, 0], [0, 0, 0], top);
      const arm = group(f, [0.0054, 0.0082, 0.0004], [0, 0, 0], top);
      f.put(weld([[tint(new THREE.CapsuleGeometry(0.0013, 0.0066, 5, 10), shirt), [0.0038, -0.0004, 0], [0, 0, Math.PI / 2]], [tint(new THREE.SphereGeometry(0.0014, 10, 8), skin), [0.0085, -0.0004, 0]], [tint(new THREE.CylinderGeometry(0.0005, 0.0007, 0.0094, 10), '#7A2A1C'), [0.0132, 0.0014, 0], [0, 0, -Math.PI / 2 + 0.36]], [tint(new THREE.TorusGeometry(0.0036, 0.00042, 7, 26), '#C89A54'), [0.0208, 0.0044, 0], [0, 0, 0.36], [1.2, 1, 1]], ...[-1, 0, 1].flatMap((q) => [[tint(new THREE.CylinderGeometry(0.00012, 0.00012, 0.0066, 4), '#FFFFFF'), [0.0208 + q * 0.0019, 0.0044, 0]], [tint(new THREE.CylinderGeometry(0.00012, 0.00012, 0.0078, 4), '#FFFFFF'), [0.0208, 0.0044 + q * 0.0018, 0], [0, 0, Math.PI / 2]]])]), suit, [0, 0, 0], [0, 0, 0], arm);
      return { g, legs, top, arm, at: [his ? 0.032 : -0.016, 0.042], swing: -9 };
    };
    const men = [player(false), player(true)];
    // The balls: one, and two more that are only there when they are.
    const rubber = f.finish({ ink: '#1A1A1E', rough: 0.55, worn: 0.3 });
    const balls = [0, 1, 2].map((k) => { const b = group(f, [0, F + 0.003, 0]); f.put(weld([[new THREE.SphereGeometry(0.0026, 20, 14)]]), rubber, [0, 0, 0], [0, 0, 0], b); f.put(new THREE.SphereGeometry(0.0007, 10, 8), enamel(f, k ? '#6AD0F0' : '#F2D030'), [0.0012, 0.0021, 0.0008], [0, 0, 0], b); b.visible = !k; return b; });
    f.part('ball', balls[0], 0.005);
    const ghost = [1, 2].map(() => { const g = f.halo('#7AD8FF', 0.016); f.body.add(g); return g; });
    // Shut or open: the back lies over everything as a lid, the walls lie under it.
    const set = (v) => { const a = smooth(clamp(v * 1.7)), b = smooth(clamp(v * 1.9 - 0.75)); back.rotation.x = lerp(-Math.PI / 2, 1.42, a); back.position.y = lerp(0.0155, 0, a); front.rotation.x = lerp(Math.PI / 2 - 0.03, 0, b); left.rotation.x = right.rotation.x = lerp(Math.PI / 2 - 0.01, 0, b); left.position.y = lerp(0.004, 0, b); right.position.y = lerp(0.0085, 0, b); men.forEach(({ g }) => { const k = Math.max(0.001, smooth(clamp(v * 2.4 - 1.4))); g.scale.setScalar(k * 1.32); g.visible = v > 0.55; }); balls[0].visible = v > 0.55; board.scale.setScalar(Math.max(0.001, smooth(clamp(v * 3 - 1.8)))); };
    set(0);
    f.own = { set, keyTurn, drums, men, balls, ghost, v: 0 };
    Object.assign(f.state, { open: false, wound: false, on: false, score: [0, 0], n: 0 });
  },
  work(f, part) {
    const { own: o, state } = f;
    if (!state.open || part === 'lid') {
      if (state.on) return;
      state.open = !state.open;
      const from = o.v;
      f.say('open', state.open);
      f.run('open', 1.3, (p) => { o.v = lerp(from, state.open ? 1 : 0, p); o.set(o.v); });
      state.says = state.open ? 'A court, and two of them warming up. They want winding' : undefined;
      return;
    }
    if (part === 'score') { state.says = `${state.score[1]}, ${state.score[0]}. He says that is right`; f.say('point'); return; }
    if (part === 'key' || !state.wound) {
      if (state.wound) return;
      f.say('wind');
      const at = o.keyTurn.rotation.z;
      f.run('wind', 0.9, (p) => { o.keyTurn.rotation.z = at + p * TAU * 1.5; });
      state.wound = true;
      state.says = 'Wound. Touch the ball to serve';
      return;
    }
    if (state.on) return;
    if (state.score[1] >= 9) { state.score = [0, 0]; }
    state.n += 1;
    state.on = f.t;
    o.rally = rally(state.n * 3 + (state.three ? 1 : 0), 5 + Math.floor(hash(state.n * 7.7) * 5));
    o.last = -1;
    state.says = state.three ? 'Three balls. They are managing' : 'In play';
  },
  sonic(f, part) {
    const { state } = f;
    if (!state.open || part === 'lid' || part === 'key' || !state.wound) { f.spec.work(f, part); return; }
    f.say('three');
    state.three = !state.three;
    state.says = state.three ? 'There are three of it now' : 'And one again';
    if (!state.on) f.after(0.5, () => f.spec.work(f, 'ball'));
  },
  every(f, dt) {
    const { own: o, state } = f;
    if (!state.open || o.v < 0.6) return;
    const time = state.on ? f.t - state.on : 0;
    const { men, balls } = o;
    if (state.on && o.rally) {
      const { path, hits, long } = o.rally;
      const now = along(path, time);
      balls[0].position.set(now.at[0], F + now.at[1], now.at[2]);
      balls.forEach((b, k) => { b.rotation.x += dt * 9; if (!k) return; b.visible = !!state.three; const late = along(path, Math.max(0, time - k * 0.17)); b.position.set(late.at[0] * (k === 1 ? 1 : -1), F + late.at[1], late.at[2]); o.ghost[k - 1].position.copy(b.position); o.ghost[k - 1].set(state.three ? 0.35 : 0, 0.018); });
      if (now.i !== o.last) { const kind = path[now.i].kind; if (o.last >= 0 || kind === 'hit') f.say(kind === 'miss' ? 'squeak' : kind === 'rest' ? 'floor' : kind); if (kind === 'floor' && hash(now.i + state.n) > 0.5) f.say('squeak'); o.last = now.i; }
      // Each runs to where it will come to him, and swings as it does.
      men.forEach((man, who) => { const next = hits.find((h) => h.who === (who ? 1 : 0) && h.t > time - 0.12); const goal = next ? [clamp(next.at[0] + 0.026, -0.019, 0.052), next.at[2] + 0.004] : [who ? 0.032 : -0.016, 0.03]; const k = Math.min(1, dt * 7); const [dx, dz] = [goal[0] - man.at[0], goal[1] - man.at[1]]; man.at[0] += dx * k; man.at[1] += dz * k; man.pace = Math.hypot(dx, dz); if (next && time > next.t - 0.13 && man.swing < state.on + next.t - 0.2) man.swing = f.t; });
      if (time > long) {
        // The one with an even number of strokes missed it. It is generally not him.
        const his = state.n % 4 !== 3;
        state.score[his ? 1 : 0] += 1;
        state.on = false;
        state.says = his ? `${state.score[1]}, ${state.score[0]}. He makes it look easy` : `${state.score[1]}, ${state.score[0]}. He says he let that one go`;
        f.say('point');
        if (state.score[1] >= 9) { f.after(0.7, () => { f.say('game'); state.says = 'Game. They shake hands, and nobody means it'; state.wound = false; state.bow = f.t; }); }
        else if (state.n % 5 === 4) { state.wound = false; f.after(1.2, () => { if (!state.on) state.says = 'They have run down. Wind them'; }); }
      }
    }
    if (!state.three || !state.on) o.ghost.forEach((g) => g.set(0)), balls.forEach((b, k) => { if (k) b.visible = false; });
    const bow = state.bow && f.t - state.bow < 4 ? Math.sin(clamp((f.t - state.bow) / 4) * Math.PI) : 0;
    men.forEach((man, who) => {
      if (bow) { man.at[0] += ((who ? 0.012 : -0.012) - man.at[0]) * Math.min(1, dt * 4); man.at[1] += (0.02 - man.at[1]) * Math.min(1, dt * 4); }
      const sway = state.wound || state.on ? 1 : 0.15;
      man.g.position.set(man.at[0], F + Math.abs(Math.sin(f.t * 15 + who)) * 0.0016 * clamp((man.pace ?? 0) * 60) * (state.on ? 1 : 0), man.at[1]);
      const s = clamp((f.t - man.swing) / 0.3), swing = s < 1 ? Math.sin(s * Math.PI) : 0;
      man.g.rotation.y = bow ? (who ? -1 : 1) * 1.5 * bow + Math.PI * (1 - bow) : Math.PI;
      man.top.rotation.set(bow * 0.5 * Math.abs(Math.sin(f.t * 4)), swing * 1.5 - 0.5 * sway * (1 - swing) + Math.sin(f.t * 2.4 + who * 2) * 0.08 * sway, 0);
      man.arm.rotation.set(0, 0.3 - swing * 0.6, 0.55 - swing * 0.9 + Math.sin(f.t * 3 + who) * 0.06 * sway);
    });
    o.drums.forEach((d, k) => { const to = ((state.score[k] + 0.5) / 10) * TAU; const off = Math.atan2(Math.sin(-to - d.rotation.y), Math.cos(-to - d.rotation.y)); d.rotation.y += off * Math.min(1, dt * 8); });
    if (state.on) o.keyTurn.rotation.z -= dt * 1.5;
  },
  left(f) { const { state, own: o } = f; f.stop('open'); if (state.open) { state.open = false; const from = o.v; f.run('open', 0.45, (p) => { o.v = from * (1 - p); o.set(o.v); }); f.say('open', false); } Object.assign(state, { on: false, says: undefined, bow: 0 }); o.balls.forEach((b, k) => { if (k) b.visible = false; }); o.ghost.forEach((g) => g.set(0)); },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.36, y + s * 0.3], [x - s * 0.24, y - s * 0.04], [x + s * 0.24, y - s * 0.04], [x + s * 0.36, y + s * 0.3], [x - s * 0.36, y + s * 0.3]]);
    h.box(x - s * 0.24, y - s * 0.26, s * 0.48, s * 0.22);
    h.line([x - s * 0.24, y - s * 0.13], [x + s * 0.24, y - s * 0.13], 1);
    h.line([x - s * 0.3, y + s * 0.13], [x + s * 0.3, y + s * 0.13], 1);
    for (const k of [-1, 1]) { h.loop(x + k * s * 0.12, y + s * 0.04, s * 0.03); h.line([x + k * s * 0.12, y + s * 0.07], [x + k * s * 0.12, y + s * 0.18]); h.line([x + k * s * 0.12, y + s * 0.1], [x + k * s * 0.2, y + s * 0.06]); h.loop(x + k * s * 0.22, y + s * 0.045, s * 0.025); }
    h.dot(x + s * 0.02, y - s * 0.1, s * 0.014);
  },
};
