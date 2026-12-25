// A heavy envelope of dark blue paper folded from one sheet, its loose edges deckled, sealed in red wax
// with a circle of script. First click: the wax strains and cracks, the flap falls open on its gilded
// lining, a cream card slides out over it, and the flap props it up like an easel: it says where
// something still unfound is. Second: the card turns over to a map, and a trail walks across it to a
// small cross. Third: the card goes home, the flap comes down, the crumbs hop back and the wax melts
// whole. The number on the paper is another each time.
import { THREE, mat, cut, roundRect, put, group, shade, halo, clockwork, sounds, canvasTex, cloud, gallifreyan, hash, mix, ease, out, bump, back, clamp, TAU } from './craft.js';

const [X, Y] = [0.075, 0.052];                      // half the envelope
const [CW, CH] = [0.13, 0.084];                     // the card
const [FLAP, TAIL] = [0.064, 0.053];                // how far the top and bottom flaps reach
const SEAL = 0.062;                                 // the seal's middle, down from the fold
const [LEAN, OPEN] = [0.98, Math.PI - 0.02];        // the card on its easel, the flap thrown back
const HAND = '"Snell Roundhand", "Apple Chancery", cursive';

// How high the paper stands with the card in it: full in the middle, round at its folds.
const full = (x, y) => 0.0003 + 0.003 * Math.sqrt(Math.max(0, (1 - Math.abs(x / X) ** 6) * (1 - Math.abs(y / Y) ** 6)));
// Half the width of a pointed flap with a round tip, d down from its fold.
function pointed(long, r) {
  const c = long - r;
  const a = Math.acos(r / Math.hypot(X, c)) - Math.atan2(c, X);
  return (d) => (d < c + r * Math.sin(a) ? X - d * Math.tan(a) : Math.sqrt(Math.max(0, r * r - (d - c) ** 2)));
}
// A leaf of paper: rows of [y, left, right] going up, its height from tall(x, y). A side that is torn
// and not folded is feathered, pale and has the paper's thickness.
function leafOf(rows, tall, torn, across = 18) {
  const [at, uv, tint, faces] = [[], [], [], []];
  const n = across + 5;
  rows.forEach(([y, l, r], j) => {
    for (let i = 0; i < n; i += 1) {
      const side = i < n / 2 ? 0 : 1;
      const near = side ? n - 1 - i : i;            // 0 the foot of the edge, 1 the edge, 2 just inside
      const k = near < 2 ? side : (i - 2) / (n - 5);
      let x = mix(l, r, near < 2 ? k : 0.5 - 0.5 * Math.cos(Math.PI * k));
      const wide = r - l;
      if (near === 2) x += (side ? -1 : 1) * Math.min(0.0007, wide * 0.05);
      if (torn[side] && near < 2) x += (hash(j * 7.3 + side * 31) - 0.5) * Math.min(0.0007, wide * 0.1);
      at.push(x, y, tall(x, y) - (near ? 0 : 0.0004));
      uv.push(x / X / 2 + 0.5, y / Y / 2 + 0.5);
      const pale = torn[side] && near < 2 ? 7 : 1;
      tint.push(pale, pale, pale);
      if (j && i) { const c = j * n + i; faces.push(c - n - 1, c - n, c, c - n - 1, c, c - 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}
const steps = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n));

// The wax: a poured puddle, no two sides of it alike, with a stamp pressed into its middle.
const DIE = 0.0091;
const RINGS = [[0, 0, 0.0083], [-0.0015, 0.001, 0.0036], [0.0032, -0.0022, 0.0025], [0.0024, 0.0036, 0.0016], [-0.0032, -0.0046, 0.0013], [-0.0015, 0.001, 0.0014]];
const spill = (a) => 0.0122 * (1 + 0.05 * Math.sin(3 * a + 1) + 0.035 * Math.sin(5 * a + 0.4) + 0.045 * Math.sin(2 * a + 2));
function waxTall(x, y) {
  const [r, edge] = [Math.hypot(x, y), spill(Math.atan2(y, x))];
  if (r < DIE) return 0.0014 + RINGS.reduce((h, [cx, cy, cr]) => Math.max(h, 0.0005 * Math.exp(-(((Math.hypot(x - cx, y - cy) - cr) / 0.0004) ** 2))), 0);
  const s = (r - DIE) / (edge - DIE);
  return s < 0.35 ? 0.0014 + 0.0014 * ease(s / 0.35) : -0.0007 + 0.0035 * Math.sqrt(Math.max(0, 1 - ((s - 0.35) / 0.65) ** 2));
}
const crack = (x) => 0.0011 * Math.sin(x * 900) + 0.0008 * Math.sin(x * 2100 + 1);
// One half of it, above the crack (side 1) or below (-1), with the broken face down its middle.
function waxHalf(side) {
  const [at, normal, uv, faces] = [[], [], [], []];
  const [round, deep] = [36, 26];
  const point = (i, j) => {
    const a = side * Math.PI * (i / round);
    const r = spill(a) * (j / deep) ** 0.85;
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    return [x, y + crack(x) * Math.max(0, 1 - Math.abs(y) / 0.006) * clamp((0.0122 - Math.abs(x)) / 0.003)];
  };
  const add = (x, y, z, n) => { at.push(x, y, z); normal.push(...n); uv.push(x / DIE / 2 + 0.5, y / DIE / 2 + 0.5); return at.length / 3 - 1; };
  for (let j = 0; j <= deep; j += 1) for (let i = 0; i <= round; i += 1) {
    const [x, y] = point(i, j);
    const e = 0.00012;
    const n = new THREE.Vector3(waxTall(x - e, y) - waxTall(x + e, y), waxTall(x, y - e) - waxTall(x, y + e), 2 * e).normalize();
    const c = add(x, y, waxTall(x, y), [n.x, n.y, n.z]);
    if (i && j) { const [p, q] = [c - round - 2, c - round - 1]; faces.push(...(side > 0 ? [p, c - 1, c, p, c, q] : [p, c, c - 1, p, q, c])); }
  }
  for (const i of [0, round]) for (let j = 0; j <= deep; j += 1) {
    const [x, y] = point(i, j);
    const c = add(x, y, waxTall(x, y), [0, -side, 0]);
    add(x, y, -0.0007, [0, -side, 0]);
    if (j) faces.push(c - 2, c - 1, c, c, c - 1, c + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(faces);
  return g;
}

export default {
  id: 'blueletter',
  area: 'bedroom',
  place: 'half under the pillow end of the coverlet',
  line: 'Dark blue, sealed, and addressed to you',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    let [step, glow] = [0, 0];
    shade(g, X * 1.02, Y * 1.06, 0.8);
    const flat = group(g, [0, 0.0014, 0], [-Math.PI / 2, 0, 0]);   // x along it, y up it, z off the table

    // The paper: laid lines and a few short fibres in the blue, a number on it in silver ink.
    const [pw, ph] = [512, 354];
    const [topAt, tailAt] = [pointed(FLAP, 0.01), pointed(TAIL, 0.012)];
    const weave = (p, w, h) => {
      p.fillStyle = '#0A1C4A'; p.fillRect(0, 0, w, h);
      cloud(p, w, h, 26, 'rgba(50,90,180,', 0.16, 3);
      cloud(p, w, h, 20, 'rgba(2,6,24,', 0.22, 9);
      p.lineWidth = 1;
      for (let k = 0; k < h; k += 3) { p.strokeStyle = 'rgba(120,160,240,' + (0.035 + 0.05 * hash(k)) + ')'; p.beginPath(); p.moveTo(0, k); p.lineTo(w, k); p.stroke(); }
      for (let k = 0; k < 240; k += 1) {
        const [x, y, a] = [hash(k * 1.7) * w, hash(k * 3.3) * h, hash(k * 5.9) * TAU];
        p.lineWidth = 0.6; p.strokeStyle = 'rgba(150,185,250,' + 0.3 * hash(k * 2.3) + ')';
        p.beginPath(); p.moveTo(x, y); p.quadraticCurveTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(a + 0.7) * 7, y + Math.sin(a + 0.7) * 7); p.stroke();
      }
    };
    let pen = null;
    const number = () => {
      const [px, py] = [(x) => (x / X / 2 + 0.5) * pw, (y) => (0.5 - y / Y / 2) * ph];
      weave(pen, pw, ph);
      // The shade the bottom flap throws on the two at its sides.
      pen.save();
      pen.beginPath(); pen.rect(0, 0, pw, ph);
      const edge = steps(24, (k) => [tailAt(k * TAIL), -Y + k * TAIL]);
      pen.moveTo(0, ph); edge.forEach(([x, y]) => pen.lineTo(px(-x), py(y))); [...edge].reverse().forEach(([x, y]) => pen.lineTo(px(x), py(y))); pen.closePath();
      pen.clip('evenodd');
      for (const wide of [16, 10, 5]) { pen.strokeStyle = 'rgba(0,2,14,0.3)'; pen.lineWidth = wide; pen.beginPath(); edge.forEach(([x, y]) => pen.lineTo(px(-x), py(y))); pen.stroke(); pen.beginPath(); edge.forEach(([x, y]) => pen.lineTo(px(x), py(y))); pen.stroke(); }
      pen.restore();
      pen.fillStyle = '#DCE4F4'; pen.strokeStyle = '#DCE4F4'; pen.font = 'italic 44px ' + HAND; pen.textAlign = 'center';
      pen.fillText('No. ' + (1 + Math.floor(Math.random() * 12)), 392, 314);
      pen.lineWidth = 1.6; pen.beginPath(); pen.moveTo(336, 328); pen.bezierCurveTo(370, 320, 410, 336, 450, 324); pen.stroke();
      blue.needsUpdate = true;
    };
    const blue = canvasTex(pw, ph, (p, w, h) => { pen = p; weave(p, w, h); });
    number();
    // Its lining: midnight, with the ship's own roundels in gold.
    const gilt = canvasTex(384, 266, (p, w, h) => {
      p.fillStyle = '#060E2A'; p.fillRect(0, 0, w, h);
      const s = 24;
      for (let j = 0; j * s * 0.866 < h + s; j += 1) for (let i = 0; i * s < w + s; i += 1) {
        const [x, y] = [i * s + (j % 2) * s / 2, j * s * 0.866];
        p.strokeStyle = '#B08A3C'; p.lineWidth = 1.5; p.beginPath(); p.arc(x, y, 9, 0, TAU); p.stroke();
        p.fillStyle = '#D9B45C'; p.beginPath(); p.arc(x, y, 2.6, 0, TAU); p.fill();
      }
    });
    const cover = { rough: 0.72, shine: 0.75, tinted: true };
    const paper = mat('#FFFFFF', { ...cover, map: blue, side: THREE.DoubleSide });
    const top = mat('#FFFFFF', { ...cover, map: canvasTex(256, 177, weave) });
    const lining = mat('#FFFFFF', { rough: 0.5, shine: 0.9, map: gilt, side: THREE.BackSide });
    const inside = mat('#FFFFFF', { rough: 0.5, shine: 0.9, map: gilt });
    put(flat, cut(roundRect(X * 2, Y * 2, 0.0012), 0.0005, 0.0002), mat('#0A1C4A', { rough: 0.75, shine: 0.8 }), [0, 0, -0.0002]);
    put(flat, leafOf(steps(2, (k) => [mix(-Y, Y, k) * 0.985, -X * 0.985, X * 0.985]), () => 0.0004, [0, 0], 4), inside);
    // Two sides folded in, then the bottom folded up over them.
    const wing = (y) => mix(-X, -0.003, y < -0.004 ? (y + Y) / (Y - 0.004) : (Y - y) / (Y + 0.004));
    const tall = (lift) => (x, y) => full(x, y) + lift * clamp((Y - Math.abs(y)) / 0.006) * clamp((X - Math.abs(x)) / 0.006);
    put(flat, leafOf(steps(32, (k) => { const y = mix(-Y, Y, k); return [y, -X, wing(y)]; }), tall(0), [0, 1], 14), paper);
    put(flat, leafOf(steps(32, (k) => { const y = mix(-Y, Y, k); return [y, -wing(y), X]; }), tall(0), [1, 0], 14), paper);
    put(flat, leafOf(steps(34, (k) => { const d = TAIL * (1 - (1 - k) ** 1.5); return [-Y + d, -tailAt(d), tailAt(d)]; }), tall(0.0004), [1, 1]), paper);
    // The flap: it bends as it goes, full over the card when shut and flat when open.
    const flap = group(flat, [0, Y, 0]);
    const rows = steps(36, (k) => { const d = FLAP * (1 - k ** 1.5); return [Y - d, -topAt(d), topAt(d)]; });
    const cloth = leafOf(rows, tall(0.0009), [1, 1]).translate(0, -Y, 0);
    const shut = Float32Array.from(cloth.attributes.position.array);
    put(flap, cloth, top);
    put(flap, cloth, lining, [0, 0, -0.0002]);

    // The wax, its script pressed into it, and the crumbs that fly when it breaks.
    const stamp = canvasTex(256, 256, (p, w) => {
      p.fillStyle = '#6E080C'; p.fillRect(0, 0, w, w);
      for (const [wide, ink] of [[11, '#430307'], [4, '#B02A26']]) for (const [cx, cy, r] of RINGS) { p.strokeStyle = ink; p.lineWidth = wide; p.beginPath(); p.arc(w / 2 + (cx / DIE) * w / 2, w / 2 - (cy / DIE) * w / 2, (r / DIE) * w / 2, 0, TAU); p.stroke(); }
    });
    const wax = mat('#FFFFFF', { rough: 0.3, map: stamp, shine: 0.8, side: THREE.DoubleSide, glow: '#FF4A14', power: 0 });
    const high = full(0, Y - SEAL) + 0.0011;
    const upper = group(flap);
    const lower = group(flat, [0, Y - SEAL, high]);
    put(upper, waxHalf(1), wax);
    put(lower, waxHalf(-1), wax);
    const warm = halo(flat, '#FF7A38', 0.07, [0, Y - SEAL, 0.012], 0);
    const crumbs = [0, 1, 2, 3, 4, 5].map((k) => {
      const m = put(flat, new THREE.IcosahedronGeometry(0.0006 + 0.0006 * hash(k * 3.1), 0), wax, [0, 0, 0], [k, k * 2, 0]);
      const a = -Math.PI * (0.08 + 0.17 * k);
      const [x, y] = [Math.cos(a) * (0.017 + 0.012 * hash(k * 5)), Y - SEAL + Math.sin(a) * (0.015 + 0.012 * hash(k * 7))];
      m.userData.lands = [x, y, full(x, y) + 0.0008];
      m.visible = false;
      return m;
    });
    const scatter = (p) => crumbs.forEach((m, k) => {
      const [x, y, z] = m.userData.lands;
      const q = out(clamp(p * 1.3 - k * 0.05));
      m.visible = p > 0;
      m.position.set(x * q, mix(Y - SEAL, y, q), mix(high, z, q) + 0.014 * bump(q) * (0.6 + 0.4 * hash(k)));
      m.rotation.x = k + q * 5;
    });

    // The flap thrown back by a, its tip bent by curl.
    const swing = (a, curl) => {
      const [p, belly] = [cloth.attributes.position, clamp(1 - a / 1.2)];
      for (let i = 0; i < p.count; i += 1) { const y = shut[i * 3 + 1]; p.setZ(i, mix(0.0003, shut[i * 3 + 2], belly) + curl * y * y); }
      p.needsUpdate = true;
      cloth.computeVertexNormals();
      flap.rotation.x = -a;
      upper.position.set(0, -SEAL, mix(0.0009, high, belly) + curl * SEAL * SEAL);
      upper.rotation.x = -Math.atan(2 * curl * SEAL);
    };
    swing(0, 0);

    // The card, gilt edged: a line in a fine hand on one side, a map on the other.
    const cream = (p, w, h) => {
      p.fillStyle = '#E6D6B0'; p.fillRect(0, 0, w, h);
      cloud(p, w, h, 24, 'rgba(140,96,36,', 0.1, 6);
      p.strokeStyle = '#17306E'; p.lineWidth = 3; p.strokeRect(17, 17, w - 34, h - 34);
      p.lineWidth = 1.2; p.strokeRect(24, 24, w - 48, h - 48);
    };
    let ink = null;
    const words = canvasTex(640, 414, (p, w, h) => { ink = p; cream(p, w, h); });
    const write = (said) => {
      cream(ink, 640, 414);
      gallifreyan(ink, 320, 74, 32, '#17306E', 4);
      let lines = String(said).split(/(?<=\.)\s+/);
      if (lines.length > 3 || lines.some((l) => l.length > 24)) {
        lines = [''];
        for (const word of String(said).split(' ')) { const last = lines.at(-1); if (last && (last + ' ' + word).length > 23) lines.push(word); else lines[lines.length - 1] = (last + ' ' + word).trim(); }
      }
      const size = Math.min(64, 250 / lines.length, 1240 / Math.max(...lines.map((l) => l.length)));
      ink.fillStyle = ink.strokeStyle = '#060D2C'; ink.lineWidth = 1.3; ink.textAlign = 'center'; ink.font = 'italic ' + size + 'px ' + HAND;
      lines.forEach((l, k) => { const y = 262 + (k - (lines.length - 1) / 2) * size * 1.3; ink.fillText(l, 320, y); ink.strokeText(l, 320, y); });
      words.needsUpdate = true;
    };
    // A corner of a room in ink; the trail across it is walked n steps, then the cross in two strokes.
    let plan = null;
    const TRAIL = [[414, 96], [410, 128], [396, 158], [376, 186], [366, 220], [376, 254], [402, 278], [436, 290], [470, 296]];
    const draw = (n) => {
      const p = plan;
      const line = (...points) => { p.beginPath(); points.forEach(([x, y], k) => (k ? p.lineTo(x, y) : p.moveTo(x, y))); p.stroke(); };
      cream(p, 640, 414);
      p.strokeStyle = p.fillStyle = '#0A1640';
      p.lineWidth = 6; line([64, 338], [64, 72], [374, 72]); line([452, 72], [578, 72], [578, 236]);
      p.lineWidth = 1.4;
      for (let k = 0; k < 24; k += 1) { if (k < 20 || k > 25) line([64 + k * 15.5, 72], [56 + k * 15.5, 60]); if (k < 17) line([64, 78 + k * 15.5], [52, 86 + k * 15.5]); }
      p.lineWidth = 2.5; line([452, 72], [452, 146]); p.beginPath(); p.arc(452, 72, 76, Math.PI / 2, Math.PI); p.stroke();
      // Shelves of books down one wall, a round table with its chairs, a rug, a clock.
      p.strokeRect(76, 90, 42, 232);
      for (let k = 0; k < 30; k += 1) { const y = 94 + k * 7.6; p.lineWidth = 1 + 2 * hash(k); line([80, y], [100 + 14 * hash(k * 3), y]); }
      p.lineWidth = 3; for (const r of [54, 46]) { p.beginPath(); p.arc(250, 206, r, 0, TAU); p.stroke(); }
      gallifreyan(p, 250, 206, 30, '#0A1640', 2);
      for (let k = 0; k < 5; k += 1) { const a = k * TAU / 5 + 0.3; p.beginPath(); p.arc(250 + Math.cos(a) * 74, 206 + Math.sin(a) * 74, 12, a - 1.9, a + 1.9); p.stroke(); }
      p.lineWidth = 2; p.beginPath(); p.arc(530, 120, 22, 0, TAU); p.stroke(); line([530, 146], [530, 88], [524, 100]); line([530, 88], [536, 100]);
      p.font = 'italic 24px ' + HAND; p.textAlign = 'center'; p.fillText('N, usually', 516, 172);
      p.font = 'italic 30px ' + HAND; p.fillText('Not to scale. Nothing here is.', 320, 374);
      p.fillStyle = p.strokeStyle = '#A3141A';
      TRAIL.slice(0, n).forEach(([x, y], k) => { p.beginPath(); p.ellipse(x + (k % 2 ? 5 : -5), y, 4, 6.5, 0.3, 0, TAU); p.fill(); });
      p.lineWidth = 8; p.lineCap = 'round';
      if (n > TRAIL.length) line([494, 280], [526, 314]);
      if (n > TRAIL.length + 1) line([526, 280], [494, 314]);
      p.lineCap = 'butt';
      chart.needsUpdate = true;
    };
    const chart = canvasTex(640, 414, (p) => { plan = p; });
    draw(0);
    const card = group(flat);
    const leaf = group(card, [0, CH / 2, 0]);
    put(leaf, cut(roundRect(CW, CH, 0.0025), 0.0008, 0.0002), mat('#C89A44', { rough: 0.28, metal: 0.85 }), [0, 0, -0.0004]);
    const face = new THREE.PlaneGeometry(CW - 0.0022, CH - 0.0022);
    const board = { rough: 0.85, shine: 0.55 };
    put(leaf, face, mat('#FFFFFF', { ...board, map: words }), [0, 0, 0.00046]);
    put(leaf, face, mat('#FFFFFF', { ...board, map: chart }), [0, 0, -0.00046], [0, Math.PI, 0]);
    // Its place: s how far out of the pocket, a how far up on its easel.
    const lay = (s, a) => {
      card.position.set(0, mix(-CH / 2, Y + 0.002, s) - Math.sin(a) * 0.0012, 0.0012 + Math.cos(a) * 0.0004);
      card.rotation.x = a;
    };
    lay(0, 0);
    const prop = (p) => { swing(Math.PI - mix(0.02, LEAN, p), 0.8 * p); lay(1, mix(0.022, LEAN, p)); };
    // Drawn out, it climbs a little to clear the flap lying behind it.
    const draws = (s) => lay(s, 0.022 * s * s);

    return {
      group: g,
      line: () => ['Dark blue, sealed, and addressed to you', 'There is something on the other side', 'Read it, then put it back as it was'][step],
      click(part, ctx) {
        if (play.busy) return;
        if (step === 0) {
          write(ctx?.hint?.() ?? 'The library. The round room. Bring a light');
          // It strains, it gives, it falls open; the card comes out and is stood up to be read.
          sounds.air(700, { to: 1500, len: 0.3, level: 0.02, attack: 0.2 });
          sounds.click(0.32, 0.12, 1700); sounds.click(0.36, 0.06, 2900); sounds.ratchet(4, 0.06, { at: 0.46, level: 0.012, f: 4200 });
          sounds.air(900, { at: 0.42, to: 2200, len: 0.5, level: 0.035 }); sounds.thud(0.98, 0.04, 170);
          sounds.air(1500, { at: 1.1, to: 3400, len: 0.7, level: 0.03, attack: 0.2 });
          sounds.air(800, { at: 1.85, to: 1500, len: 0.4, level: 0.025, attack: 0.1 }); sounds.click(2.3, 0.03, 1300);
          play.go(0.32, (p) => { swing(0, 0.35 * p * p); upper.position.x = 0.0003 * Math.sin(p * 40) * p; });
          play.go(0.7, scatter, 0.32);
          play.go(0.7, (p) => { upper.position.x = 0; swing(OPEN * ease(p), 0.35 * (1 - clamp(p * 5)) - 3.2 * bump(p) * (1 - p)); }, 0.32);
          play.go(0.8, (p) => draws(ease(p)), 1.05);
          play.go(0.65, (p) => prop(back(p)), 1.85);
        } else if (step === 1) {
          sounds.air(1200, { to: 3000, len: 0.35, level: 0.04, attack: 0.1 }); sounds.click(0.85, 0.03, 1500);
          const from = card.position.clone();
          play.go(0.95, (p) => {
            leaf.rotation.y = Math.PI * ease(p);
            const k = 0.07 * bump(p);
            card.position.set(from.x, from.y - Math.sin(LEAN) * k, from.z + Math.cos(LEAN) * k);
          });
          TRAIL.forEach((_, k) => { play.at(1.1 + k * 0.13, () => draw(k + 1)); sounds.click(1.1 + k * 0.13, 0.014, k % 2 ? 900 : 1100); });
          for (const k of [0, 1]) { play.at(2.42 + k * 0.2, () => draw(TRAIL.length + 1 + k)); sounds.air(2600, { at: 2.4 + k * 0.2, to: 1500, len: 0.12, level: 0.05 }); }
        } else {
          sounds.air(1500, { to: 800, len: 0.4, level: 0.025, attack: 0.1 });
          sounds.air(3200, { at: 0.45, to: 1100, len: 0.7, level: 0.03, attack: 0.2 }); sounds.click(1.15, 0.03, 1200);
          sounds.air(1800, { at: 1.2, to: 800, len: 0.5, level: 0.03, attack: 0.2 }); sounds.thud(1.78, 0.05, 160);
          sounds.ratchet(5, 0.05, { at: 1.9, level: 0.014, f: 3600 });
          sounds.air(500, { at: 2.2, to: 240, len: 1, level: 0.04, attack: 0.3 }); sounds.thud(2.95, 0.04, 220);
          play.go(0.45, (p) => prop(1 - ease(p)));
          play.go(0.75, (p) => draws(1 - ease(p)), 0.45);
          play.go(0.62, (p) => swing(OPEN * (1 - ease(p)), 2.6 * bump(p) * (1 - p)), 1.2);
          play.go(0.5, (p) => scatter(1 - p), 1.85);
          play.go(1.3, (p) => {
            glow = bump(p);
            const [wide, tall] = [1 + 0.07 * glow, 1 - 0.45 * glow];
            upper.scale.set(wide, wide, tall); lower.scale.set(wide, wide, tall);
          }, 2.15);
          play.at(3.5, () => { leaf.rotation.y = 0; draw(0); number(); });
        }
        step = (step + 1) % 3;
      },
      frame(t) {
        play.tick(t);
        // At rest a breath of warmth goes through the wax now and then: it was sealed not long ago.
        const ember = step === 0 ? 0.1 * Math.max(0, Math.sin(t * 0.9)) ** 6 : 0;
        wax.emissiveIntensity = Math.max(glow * 0.5, ember);
        warm.material.opacity = Math.max(glow * 0.5, ember);
      },
    };
  },
};
