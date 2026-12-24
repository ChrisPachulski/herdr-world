// The art gallery, behind its sonic door (kit.js has the room's coordinates): a small old gallery
// hung in green silk over walnut, coved in plaster round a glazed lantern, the ship's coral grown up
// its corners. The pictures are painted in art-paintings.js; each hangs in its own carved frame
// under its own light. The one across from the door is painted in depth, and looks different from
// every step.
import { THREE, std, basic, canvasTex, heap, lighting, panel, shadows, shell, tiling, vista, FRONT } from './kit.js';
import { TAU, coral, gallifreyan, disc, hash, tube } from '../../kit.js';
import { PICTURES, farSky, city, nearGrass, cover, cloud, bloom, dice, ramp, rgb, blend, lit as shade, ink, mix, smooth, clamp } from './art-paintings.js';

const RAIL = 0.94;                                    // the top of the panelling
const CORNICE = 3.16;                                 // where the silk stops
const COVE = 0.62;                                    // how far the ceiling curves in from each wall
const LANTERN = { x: 1.14, z0: 1.55, z1: 5.95, up: 0.30 };   // the glazed opening: half across, from and to going in, how high its kerb

// Where each picture hangs: its wall, how far along it (going in, or across from the middle), its
// height, its size, its frame, and the mean of its colours, which the floor gives back.
const HUNG = [
  { id: 'gallifrey', wall: 'back', s: 0, y: 1.98, w: 2.12, h: 1.26, frame: 'grand', mean: '#D8702A' },
  { id: 'portrait', wall: 'left', s: 1.52, y: 1.80, w: 0.76, h: 0.95, frame: 'dark', mean: '#3A2414' },
  { id: 'storm', wall: 'left', s: 3.52, y: 1.86, w: 1.72, h: 1.125, frame: 'swept', mean: '#3E5450' },
  { id: 'winter', wall: 'left', s: 5.48, y: 1.52, w: 0.90, h: 0.65, frame: 'plain', mean: '#9AA6A2' },
  { id: 'profile', wall: 'left', s: 5.48, y: 2.56, w: 0.44, h: 0.44, frame: 'round', mean: '#8A3A2A' },
  { id: 'dots', wall: 'right', s: 1.52, y: 2.46, w: 0.60, h: 0.45, frame: 'white', mean: '#C8A0A8' },
  { id: 'still', wall: 'right', s: 1.52, y: 1.55, w: 0.90, h: 0.675, frame: 'ebony', mean: '#4A2A14' },
  { id: 'burst', wall: 'right', s: 3.42, y: 1.95, w: 1.20, h: 1.39, frame: 'leaf', mean: '#C86A2A' },
  { id: 'stars', wall: 'right', s: 5.36, y: 1.88, w: 1.24, h: 0.986, frame: 'swept', mean: '#2E52A0' },
  { id: 'gold', wall: 'front', s: -1.52, y: 1.86, w: 0.82, h: 1.17, frame: 'inlay', mean: '#C88A2A' },
  { id: 'walker', wall: 'front', s: 1.52, y: 1.86, w: 0.84, h: 1.08, frame: 'silver', mean: '#8A98A8' },
  { id: 'canal', wall: 'front', s: 0, y: 2.74, w: 1.24, h: 0.465, frame: 'plain', mean: '#8AA0A0' },
];

///////////////
// Frames
///////////////

// The gilt's sheet has four strips, each a height and its gilding at once: 0 leaves, 1 eggs and
// darts, 2 linked rings, 3 plain leaf rubbed at its edges. A frame is a run of bands from its inner edge
// out: a strip, then points [out, proud] across it. tone is the band's colour on the gilt.
const bead = (o, p) => ({ row: 1, at: [[o, p], [o + 0.006, p + 0.009], [o + 0.017, p + 0.009], [o + 0.024, p]] });
const FRAMES = {
  grand: { swell: 0.034, step: 0.12, bands: [bead(0, 0.022), { row: 3, at: [[0.024, 0.022], [0.034, 0.016], [0.056, 0.022], [0.072, 0.046]] }, { row: 0, at: [[0.072, 0.046], [0.10, 0.074], [0.145, 0.084], [0.185, 0.066]] }, { row: 2, at: [[0.185, 0.066], [0.198, 0.072], [0.220, 0.058], [0.228, 0.0]] }] },
  swept: { swell: 0.040, step: 0.12, bands: [{ row: 3, at: [[0, 0.018], [0.012, 0.026], [0.022, 0.018]] }, { row: 3, at: [[0.022, 0.018], [0.05, 0.026], [0.072, 0.052]] }, { row: 0, at: [[0.072, 0.052], [0.105, 0.080], [0.142, 0.064], [0.158, 0.0]] }], tone: '#FFF0D0' },
  leaf: { swell: 0, step: 9, bands: [bead(0, 0.02), { row: 0, at: [[0.024, 0.02], [0.05, 0.036], [0.09, 0.076], [0.115, 0.082]] }, { row: 3, at: [[0.115, 0.082], [0.128, 0.078], [0.136, 0.060]] }, { row: 1, at: [[0.136, 0.060], [0.155, 0.056], [0.165, 0.0]] }], tone: '#FFE0B0' },
  plain: { swell: 0, step: 9, bands: [{ row: 3, at: [[0, 0.016], [0.01, 0.024], [0.018, 0.018]] }, { row: 2, at: [[0.018, 0.018], [0.045, 0.036], [0.066, 0.058]] }, { row: 3, at: [[0.066, 0.058], [0.082, 0.064], [0.096, 0.050], [0.10, 0.0]] }] },
  dark: { swell: 0, step: 9, bands: [{ row: 1, at: [[0, 0.018], [0.012, 0.028], [0.026, 0.024]] }, { row: 3, tone: '#3A2016', at: [[0.026, 0.024], [0.05, 0.030], [0.075, 0.050], [0.095, 0.070]] }, { row: 3, tone: '#4A2A1A', at: [[0.095, 0.070], [0.115, 0.072], [0.130, 0.050]] }, { row: 3, at: [[0.130, 0.050], [0.140, 0.048], [0.146, 0.0]] }] },
  ebony: { swell: 0, step: 9, bands: [{ row: 3, at: [[0, 0.016], [0.008, 0.022], [0.016, 0.018]] }, ...[0, 1, 2].map((k) => ({ row: 3, tone: '#1C130E', at: [[0.016 + k * 0.034, 0.018 + k * 0.018], [0.022 + k * 0.034, 0.034 + k * 0.018], [0.042 + k * 0.034, 0.032 + k * 0.018], [0.050 + k * 0.034, 0.036 + k * 0.018]] })), { row: 3, tone: '#140E0A', at: [[0.118, 0.072], [0.130, 0.064], [0.134, 0.0]] }] },
  white: { swell: 0, step: 9, bands: [{ row: 3, tone: '#FFF4DC', at: [[0, 0.03], [0.05, 0.034], [0.06, 0.044]] }, { row: 3, at: [[0.06, 0.044], [0.07, 0.046], [0.076, 0.0]] }] },
  inlay: { swell: 0, step: 9, bands: [{ row: 3, tone: '#2A1A10', at: [[0, 0.03], [0.012, 0.034]] }, { row: 2, at: [[0.012, 0.034], [0.072, 0.038]] }, { row: 3, tone: '#2A1A10', at: [[0.072, 0.038], [0.09, 0.046], [0.104, 0.040], [0.108, 0.0]] }] },
  silver: { swell: 0, step: 9, bands: [{ row: 3, tone: '#C8DCF8', at: [[0, 0.016], [0.02, 0.030], [0.034, 0.024]] }, { row: 0, tone: '#C8DCF8', at: [[0.034, 0.024], [0.06, 0.042], [0.09, 0.066], [0.105, 0.06]] }, { row: 3, tone: '#A8BCD8', at: [[0.105, 0.06], [0.118, 0.052], [0.122, 0.0]] }] },
  round: { swell: 0, step: 9, bands: [bead(0, 0.018), { row: 0, at: [[0.024, 0.018], [0.05, 0.04], [0.08, 0.062]] }, { row: 3, at: [[0.08, 0.062], [0.094, 0.058], [0.10, 0.0]] }] },
};
const wide = (kind) => FRAMES[kind].bands.at(-1).at.at(-1)[0];

// A sheet of small faces with a tint at every corner: what the gilding and the carving are made of.
function sheet() {
  const [position, uv, color, index] = [[], [], [], []];
  return {
    // A grid of points, rows by columns; put(row, col) gives [x, y, z, u, v].
    grid(rows, cols, put, tint, flip = false) {
      const base = position.length / 3;
      for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) {
        const [x, y, z, u, v, k = 1] = put(i, j);
        position.push(x, y, z);
        uv.push(u, v);
        color.push(tint.r * k, tint.g * k, tint.b * k);
      }
      for (let i = 0; i < rows - 1; i += 1) for (let j = 0; j < cols - 1; j += 1) {
        const [a, b, c, d] = [base + i * cols + j, base + i * cols + j + 1, base + (i + 1) * cols + j, base + (i + 1) * cols + j + 1];
        if (flip) index.push(a, c, b, b, c, d);
        else index.push(a, b, c, b, d, c);
      }
    },
    make() {
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      out.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
      out.setIndex(index);
      out.computeVertexNormals();
      return out;
    },
  };
}
const strip = (row, f) => 1 - (row + 0.03 + 0.94 * f) / 4;
const PER = 0.44;                                     // metres of moulding to one length of the gilt's sheet

// A frame round an opening w by h, flat on the plane z = 0 and proud along +z.
function frame(w, h, kind) {
  const { bands, swell, step, tone = '#FFFFFF' } = FRAMES[kind];
  const out = sheet();
  const far = wide(kind);
  for (const band of bands) {
    const tint = new THREE.Color(band.tone ?? tone);
    const last = band.at.length - 1;
    if (kind === 'round') {
      out.grid(49, last + 1, (i, j) => {
        const a = (i / 48) * TAU;
        const [o, p] = band.at[j];
        return [Math.cos(a) * (w / 2 + o), Math.sin(a) * (w / 2 + o), p, (a * (w / 2 + o)) / PER, strip(band.row, j / last)];
      }, tint);
      continue;
    }
    for (let side = 0; side < 4; side += 1) {
      const long = (side % 2 ? h : w) / 2;
      const deep = (side % 2 ? w : h) / 2;
      const n = Math.max(1, Math.round((long * 2) / step));
      const turn = (side * Math.PI) / 2;
      out.grid(n + 1, last + 1, (i, j) => {
        const t = (i / n) * 2 - 1;
        const [o, p] = band.at[j];
        // Carved shells at the corners and the middles swell the outer mouldings, up and out.
        const e = 1 - Math.abs(t);
        const lift = swell * (o / far) ** 1.5 * (Math.exp(-(((e * long) / 0.13) ** 2)) + 0.9 * Math.exp(-(((t * long) / 0.15) ** 2)) - 0.22 * Math.sin(e * Math.PI) ** 2);
        const x = t * (long + o + (Math.abs(t) > 0.999 ? lift : 0));
        const y = deep + o + lift;
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        const up = p === 0 ? 0 : Math.min(0.088, p + lift * 0.35);
        return [x * c - y * -s, x * s * -1 + y * c, up, (t * long) / PER, strip(band.row, j / last)];
      }, tint, true);
    }
  }
  return out.make();
}

///////////////
// Surfaces
///////////////

// Four strips of carving, gilded: dark red bole in the hollows, bright leaf on what stands up.
function gilding(pen, W, H) {
  const roll = dice(7);
  const gilt = ramp([[0, '#4A2210'], [0.25, '#8A5220'], [0.5, '#B8802C'], [0.75, '#DCA848'], [1, '#FFE092']]);
  const tone = (k, a = 1) => ink(gilt(k), a);
  const h = H / 4;
  pen.fillStyle = tone(0.55);
  pen.fillRect(0, 0, W, H);
  // Palmettes, each a fan of seven ribbed lobes on a scroll, a bud between.
  pen.fillStyle = tone(0.10);
  pen.fillRect(0, 0, W, h);
  const lobe = (x, y, a, l, w, k) => {
    pen.save();
    pen.translate(x, y);
    pen.rotate(a);
    for (let j = 5; j >= 0; j -= 1) {
      pen.fillStyle = tone(0.28 + k * (0.72 - j * 0.12));
      pen.beginPath();
      pen.ellipse(0, -l * 0.56, w * (0.35 + j * 0.13), l * (0.30 + j * 0.036), 0, 0, TAU);
      pen.fill();
    }
    pen.strokeStyle = tone(0.2, 0.7);
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(0, -l * 0.1);
    pen.lineTo(0, -l * 0.86);
    pen.stroke();
    pen.restore();
  };
  for (let k = 0; k < 6; k += 1) {
    const x = ((k + 0.5) * W) / 6;
    const y = h * 0.92;
    for (const o of [3, 2, 1]) for (const s of [-1, 1]) lobe(x, y - 4, s * o * 0.42, h * (0.98 - o * 0.09), W / 78, 1 - o * 0.08);
    lobe(x, y, 0, h * 0.90, W / 66, 1);
    for (const s of [-1, 1]) for (const [width, c] of [[11, 0.2], [8, 0.7], [3, 1]]) { pen.strokeStyle = tone(c); pen.lineWidth = width; pen.beginPath(); pen.arc(x + s * W / 21, y - 13, 12, 0, TAU); pen.stroke(); }
    lobe(((k + 1) * W) / 6 % W, y, 0, h * 0.62, W / 120, 0.9);
  }
  pen.fillStyle = tone(0.85);
  pen.fillRect(0, h * 0.93, W, h * 0.04);
  // Eggs and darts.
  pen.fillStyle = tone(0.10);
  pen.fillRect(0, h, W, h);
  for (let k = 0; k < 16; k += 1) {
    const x = ((k + 0.5) * W) / 16;
    for (let j = 6; j >= 0; j -= 1) { pen.fillStyle = tone(0.35 + 0.65 * (1 - j / 6)); pen.beginPath(); pen.ellipse(x - (6 - j) * 0.4, h * 1.48 - (6 - j) * 1.6, (W / 42) * (0.3 + 0.7 * (j / 6)), h * 0.36 * (0.3 + 0.7 * (j / 6)), 0, 0, TAU); pen.fill(); }
    pen.fillStyle = tone(0.8);
    pen.fillRect(x + W / 32 - 1.5, h * 1.12, 3, h * 0.74);
  }
  // Rings linked in a chain, a small one inside every other, as this ship's builders wrote.
  pen.fillStyle = tone(0.22);
  pen.fillRect(0, h * 2, W, h);
  for (let k = -1; k < 9; k += 1) {
    const x = (k * W) / 8 + W / 16;
    for (const [width, c, d] of [[13, 0.10, 2], [10, 0.62, 0], [4, 1, -1.5]]) {
      pen.strokeStyle = tone(c);
      pen.lineWidth = width;
      pen.beginPath();
      pen.arc(x + d, h * 2.5 + d, h * 0.32, 0, TAU);
      pen.stroke();
    }
    pen.fillStyle = tone(0.95);
    disc(pen, x + (k % 2 ? 8 : -6), h * 2.5 + (k % 3) * 4 - 4, k % 2 ? 8 : 5);
    pen.strokeStyle = tone(0.8);
    pen.lineWidth = 3;
    if (k % 2) { pen.beginPath(); pen.arc(x - 6, h * 2.5 + 4, 9, 0, TAU); pen.stroke(); }
  }
  // Plain leaf: squares laid and burnished, worn to the red along its edges.
  pen.fillStyle = tone(0.78);
  pen.fillRect(0, h * 3, W, h);
  for (let k = 0; k < 420; k += 1) {
    pen.strokeStyle = tone(0.5 + roll() * 0.5, 0.35);
    pen.lineWidth = 1 + roll() * 2;
    const [x, y] = [roll() * W, h * (3 + roll())];
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 20 + roll() * 50, y + (roll() - 0.5) * 3);
    pen.stroke();
  }
  // Knocks, rubbings and dust all over.
  for (let k = 0; k < 520; k += 1) {
    pen.fillStyle = tone(roll() * 0.5, 0.3);
    const r = roll() ** 5 * 4 + 0.5;
    pen.beginPath();
    pen.ellipse(roll() * W, roll() * H, r * 2.4, r, 0, 0, TAU);
    pen.fill();
  }
}

// Green silk damask: pomegranates in a net of leaves, the figure in satin on a twilled ground.
function damask(pen, W, H) {
  pen.fillStyle = '#1E5A48';
  pen.fillRect(0, 0, W, H);
  const sprig = (cx, cy) => {
    for (const s of [1, -1]) {
      const X = (x) => cx + s * x * W;
      const Y = (y) => cy + y * W;
      const shape = (fill, points, line) => {
        pen.beginPath();
        pen.moveTo(X(points[0][0]), Y(points[0][1]));
        for (let i = 1; i < points.length; i += 1) pen.bezierCurveTo(...points[i].map((v, k) => (k % 2 ? Y(v) : X(v))));
        if (fill) { pen.fillStyle = fill; pen.fill(); }
        if (line) { pen.strokeStyle = line; pen.lineWidth = 2.2; pen.stroke(); }
      };
      // The net: two broad ribbons that part and meet.
      for (const [width, c] of [[27, '#39866C'], [21, '#2A6E58'], [5, '#5CA98A']]) {
        pen.strokeStyle = c;
        pen.lineWidth = width;
        pen.beginPath();
        pen.moveTo(X(0.02), Y(-0.94));
        pen.bezierCurveTo(X(0.10), Y(-0.70), X(0.47), Y(-0.66), X(0.47), Y(-0.38));
        pen.bezierCurveTo(X(0.47), Y(-0.10), X(0.12), Y(-0.02), X(0.02), Y(0.06));
        pen.stroke();
      }
      // The great leaf round the fruit, lobed.
      shape('#3F9076', [[0, -0.80], [0.06, -0.74, 0.05, -0.68, 0.12, -0.67], [0.22, -0.66, 0.17, -0.58, 0.22, -0.55], [0.33, -0.52, 0.25, -0.43, 0.30, -0.38], [0.36, -0.30, 0.24, -0.27, 0.23, -0.20], [0.20, -0.12, 0.10, -0.16, 0, -0.08], [0, -0.3, 0, -0.5, 0, -0.80]], '#6ABB98');
      shape('#22624E', [[0, -0.66], [0.10, -0.60, 0.19, -0.50, 0.19, -0.40], [0.19, -0.28, 0.10, -0.22, 0, -0.18], [0, -0.3, 0, -0.5, 0, -0.66]], '#58A888');
      shape('#4FA486', [[0, -0.58], [0.08, -0.53, 0.13, -0.46, 0.13, -0.39], [0.13, -0.30, 0.07, -0.26, 0, -0.24], [0, -0.3, 0, -0.5, 0, -0.58]], '#7CCBA8');
      // Sprays between.
      for (const [x, y, a, l] of [[0.33, -0.76, -0.5, 0.17], [0.40, -0.74, 0.5, 0.15], [0.36, -0.03, 0.9, 0.17], [0.42, -0.08, 0.1, 0.14], [0.45, -0.82, 1.4, 0.12]]) {
        pen.save();
        pen.translate(X(x), Y(y));
        pen.scale(s, 1);
        pen.rotate(a);
        pen.fillStyle = '#3F9076';
        pen.strokeStyle = '#6ABB98';
        pen.lineWidth = 1.8;
        pen.beginPath();
        pen.ellipse(0, 0, l * W * 0.5, l * W * 0.17, 0, 0, TAU);
        pen.fill();
        pen.stroke();
        pen.beginPath();
        pen.moveTo(-l * W * 0.5, 0);
        pen.lineTo(l * W * 0.5, 0);
        pen.stroke();
        pen.restore();
      }
    }
    gallifreyan(pen, cx, cy - W * 0.40, W * 0.082, '#1A4E3E', 3);
  };
  for (const y of [-0.0, 1, 2, 3]) { sprig(W / 2, y * W * 0.9999); }
  for (const x of [0, W]) for (const y of [-0.5, 0.5, 1.5, 2.5]) sprig(x, y * W);
  // The weave: fine ribs across, and slubs where a thread ran thick.
  pen.lineWidth = 1;
  pen.strokeStyle = 'rgba(8,30,22,0.20)';
  pen.beginPath();
  for (let y = 0; y < H; y += 3) { pen.moveTo(0, y + 0.5); pen.lineTo(W, y + 0.5); }
  pen.stroke();
  pen.strokeStyle = 'rgba(190,240,214,0.07)';
  pen.beginPath();
  for (let x = 0; x < W; x += 4) { pen.moveTo(x + 0.5, 0); pen.lineTo(x + 0.5, H); }
  pen.stroke();
  const roll = dice(17);
  for (let k = 0; k < 240; k += 1) { pen.fillStyle = roll() > 0.5 ? 'rgba(170,230,200,0.12)' : 'rgba(4,24,18,0.16)'; pen.fillRect(roll() * W, roll() * H, 12 + roll() * 60, 1.4); }
}

// Walnut, quartered: long wavy grain with dark figure in it.
function walnut(pen, W, H) {
  const roll = dice(27);
  pen.fillStyle = '#7A4A2A';
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 260; k += 1) {
    const x = roll() * W;
    const c = blend(rgb('#3E2010'), rgb('#B47848'), roll());
    pen.strokeStyle = ink(c, 0.16 + roll() * 0.25);
    pen.lineWidth = 0.6 + roll() ** 2 * 7;
    for (const d of [0, W, -W]) {
      pen.beginPath();
      for (let y = 0; y <= H; y += H / 16) pen.lineTo(x + d + Math.sin((y / H) * TAU + x * 0.02) * 11 + Math.sin((y / H) * TAU * 2 + x * 0.05) * 5, y);
      pen.stroke();
    }
  }
  for (let k = 0; k < 900; k += 1) { pen.fillStyle = 'rgba(30,12,4,0.35)'; pen.fillRect(roll() * W, roll() * H, 1, 4 + roll() * 12); }
}

// Oak blocks laid herringbone, sixteen blocks' width to the sheet, waxed and walked on.
function blocks(pen, W, H) {
  const roll = dice(37);
  const u = W / 16;
  const cut = (x, y, w, h) => {
    const c = shade(blend(rgb('#8A5A30'), rgb('#C08A50'), roll()), 0.82 + roll() * 0.3);
    const grains = Array.from({ length: 11 }, () => [roll(), roll(), roll()]);
    for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
      const [px, py] = [x + dx, y + dy];
      if (px > W || py > H || px + w < 0 || py + h < 0) continue;
      pen.fillStyle = ink(c);
      pen.fillRect(px, py, w, h);
      for (const [a, b, k] of grains) {
        pen.fillStyle = k > 0.4 ? 'rgba(70,34,12,0.20)' : 'rgba(232,184,120,0.16)';
        if (w > h) pen.fillRect(px + a * w * 0.4, py + b * h, w * (0.3 + k * 0.6) * 0.6, 1 + k * 1.4);
        else pen.fillRect(px + b * w, py + a * h * 0.4, 1 + k * 1.4, h * (0.3 + k * 0.6) * 0.6);
      }
      pen.strokeStyle = 'rgba(26,10,2,0.8)';
      pen.lineWidth = 1.6;
      pen.strokeRect(px + 0.5, py + 0.5, w - 1, h - 1);
      pen.fillStyle = 'rgba(255,220,160,0.18)';
      pen.fillRect(px + 2, py + 2, w - 4, 1.2);
    }
  };
  for (let i = 0; i < 16; i += 1) for (let j = 0; j < 2; j += 1) {
    cut(((i + j * 8) % 16) * u, i * u, u * 4, u);
    cut(((i + j * 8 + 4) % 16) * u, (i - 3) * u, u, u * 4);
  }
}

// Oxblood velvet, drawn down to buttons in diamonds: dark in the folds, pale on the crowns where it is sat on.
function buttoned(pen, W, H) {
  const roll = dice(77);
  pen.fillStyle = '#7A1626';
  pen.fillRect(0, 0, W, H);
  const [dx, dy] = [W / 4, H / 12];
  const spots = [];
  for (let j = 0; j <= 12; j += 1) for (let i = 0; i <= 4; i += 1) if ((i + j) % 2) spots.push([i * dx, j * dy]);
  for (let j = 0; j <= 12; j += 1) for (let i = 0; i <= 4; i += 1) if (!((i + j) % 2)) {
    bloom(pen, i * dx, j * dy, dx * 0.92, [206, 74, 88], 0.75);
    bloom(pen, i * dx - 6, j * dy - 8, dx * 0.4, [240, 150, 150], 0.32);
  }
  for (const [x, y] of spots) for (const [sx, sy] of [[1, 1], [-1, 1]]) for (const [w, c] of [[13, 'rgba(50,4,12,0.35)'], [6, 'rgba(34,2,8,0.6)'], [2, 'rgba(14,0,4,0.9)']]) {
    pen.strokeStyle = c;
    pen.lineWidth = w;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + sx * dx * 0.5 + 3, y + sy * dy * 0.5 - 3, x + sx * dx, y + sy * dy);
    pen.stroke();
  }
  for (const [x, y] of spots) {
    bloom(pen, x, y, 20, [16, 0, 4], 0.95);
    pen.fillStyle = '#8A1E30';
    disc(pen, x, y, 6.5);
    pen.fillStyle = '#D86A78';
    disc(pen, x - 1.8, y - 2, 2.4);
  }
  for (let k = 0; k < 2600; k += 1) { pen.fillStyle = roll() > 0.5 ? 'rgba(255,170,170,0.07)' : 'rgba(30,0,8,0.10)'; pen.fillRect(roll() * W, roll() * H, 1.2, 3 + roll() * 6); }
}

// Green marble, pale veins wandering through cloud.
function veined(pen, W, H) {
  const roll = dice(87);
  pen.fillStyle = '#2E4A3E';
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 170; k += 1) bloom(pen, roll() * W, roll() * H, 10 + roll() * 38, roll() > 0.5 ? [22, 40, 34] : [92, 128, 108], 0.4);
  for (let k = 0; k < 34; k += 1) {
    let [x, y, b] = [roll() * W, roll() * H, 0.6 + roll() * 0.8];
    pen.strokeStyle = 'rgba(' + (k % 3 ? '206,222,204' : '14,26,20') + ',' + (0.2 + roll() * 0.5).toFixed(2) + ')';
    pen.lineWidth = 0.5 + roll() ** 3 * 3;
    pen.beginPath();
    pen.moveTo(x, y);
    for (let j = 0; j < 16; j += 1) { b += (roll() - 0.5) * 1.1; x += Math.cos(b) * 13; y += Math.sin(b) * 13; pen.lineTo(x, y); }
    pen.stroke();
  }
}

// The catalogue's open pages: a plate and its lines of print, in no language from here.
function leaves(pen, W, H) {
  const roll = dice(67);
  pen.fillStyle = '#E6DABC';
  pen.fillRect(0, 0, W, H);
  const g = pen.createLinearGradient(W * 0.38, 0, W * 0.62, 0);
  g.addColorStop(0, 'rgba(90,60,30,0)');
  g.addColorStop(0.5, 'rgba(60,36,16,0.6)');
  g.addColorStop(1, 'rgba(90,60,30,0)');
  pen.fillStyle = g;
  pen.fillRect(0, 0, W, H);
  cover(pen, W, H, (u, v) => blend(rgb('#C8602A'), rgb('#3A1A2A'), clamp(cloud(u * 9, v * 9, 3) * 0.7 + v * 0.5 - 0.1)), { n: 260, l: 9, w: 5, seed: 68, box: [0.07, 0.12, 0.42, 0.52] });
  gallifreyan(pen, W * 0.75, H * 0.36, 34, '#4A2A1A', 5);
  pen.fillStyle = 'rgba(50,34,22,0.7)';
  for (const x of [0.07, 0.58]) for (let k = 0; k < 7; k += 1) for (let u = 0; u < 0.33; u += 0.03 + roll() * 0.03) pen.fillRect((x + u) * W, H * (0.62 + k * 0.045), W * (0.012 + roll() * 0.02), 2);
}

// The cove's stucco: a rib, then a panel with a shell and long leaves scrolled either side of it, picked out in gold.
function stucco(pen, W, H) {
  const roll = dice(57);
  pen.fillStyle = '#C4BCAA';
  pen.fillRect(0, 0, W, H);
  for (let k = 0; k < 500; k += 1) bloom(pen, roll() * W, roll() * H, 6 + roll() * 22, roll() > 0.5 ? [214, 206, 190] : [168, 158, 142], 0.16);
  const relief = (width, draw, face = '#E4DCC8') => {
    for (const [w, c, d] of [[width + 5, 'rgba(84,72,58,0.75)', 2], [width, face, 0], [width * 0.35, '#FBF4E2', -1]]) {
      pen.strokeStyle = c;
      pen.lineWidth = w;
      pen.save();
      pen.translate(d, d);
      pen.beginPath();
      draw();
      pen.stroke();
      pen.restore();
    }
  };
  pen.lineCap = 'round';
  for (const x of [0, W]) { relief(22, () => { pen.moveTo(x, 0); pen.lineTo(x, H); }); relief(5, () => { pen.moveTo(x, 0); pen.lineTo(x, H); }, '#D8A848'); }
  relief(6, () => pen.rect(34, 22, W - 68, H - 44));
  relief(3, () => pen.rect(46, 34, W - 92, H - 68), '#D8A848');
  const m = W / 2;
  for (let k = -4; k <= 4; k += 1) relief(8, () => { pen.moveTo(m, H * 0.72); pen.quadraticCurveTo(m + k * 9, H * 0.52, m + k * 15, H * (0.30 + 0.012 * k * k)); });
  relief(7, () => pen.arc(m, H * 0.74, 9, 0, TAU), '#D8A848');
  for (const s of [-1, 1]) {
    relief(8, () => { pen.moveTo(m + s * 24, H * 0.76); pen.bezierCurveTo(m + s * 80, H * 0.88, m + s * 96, H * 0.40, m + s * 140, H * 0.46); pen.bezierCurveTo(m + s * 178, H * 0.52, m + s * 168, H * 0.76, m + s * 146, H * 0.70); pen.bezierCurveTo(m + s * 132, H * 0.64, m + s * 144, H * 0.58, m + s * 152, H * 0.62); });
    for (const [x, y, x1, y1] of [[62, 0.76, 74, 0.56], [84, 0.62, 66, 0.44], [104, 0.48, 98, 0.30], [128, 0.44, 146, 0.28], [92, 0.56, 120, 0.68], [70, 0.74, 98, 0.80]]) relief(6, () => { pen.moveTo(m + s * x, H * y); pen.quadraticCurveTo(m + s * (x + 4), H * (y + y1) * 0.5, m + s * x1, H * y1); });
  }
}

// The evening over the lantern: cloud lit rose from under by a sun just gone, the first stars and two moons.
function evening(pen, W, H) {
  const sky = ramp([[0, '#0E1A44'], [0.35, '#2A4684'], [0.62, '#6A78AC'], [0.82, '#A87890'], [1, '#D8906A']]);
  const roll = dice(47);
  const at = (u, v) => {
    const thick = cloud(u * 4 + 3, v * 5 + u, 5);
    const under = cloud(u * 4 + 3.05, v * 5 + u + 0.35, 5);
    const c = sky(1 - v);
    const body = blend(rgb('#38406E'), rgb('#F0A888'), clamp((thick - under) * 5 + 0.42 - v * 0.25));
    return blend(c, body, smooth(0.47, 0.64, thick) * 0.92);
  };
  pen.fillStyle = '#3A5288';
  pen.fillRect(0, 0, W, H);
  cover(pen, W, H, at, { n: 420, l: 60, w: 44, seed: 48, bristle: 0, tone: 0.03, alpha: 0.8 });
  cover(pen, W, H, at, { n: 3000, l: 18, w: 15, way: (u, v) => cloud(u * 5, v * 5, 2) * 6, seed: 49, bristle: 0, tone: 0.03, alpha: 0.42 });
  for (let k = 0; k < 190; k += 1) { const v = 1 - roll() ** 1.6 * 0.6; const u = roll(); if (cloud(u * 4 + 3, v * 5 + u, 5) < 0.5) { pen.fillStyle = 'rgba(255,250,236,' + (0.4 + roll() * 0.6).toFixed(2) + ')'; disc(pen, u * W, v * H, 0.5 + roll() ** 4 * 1.5); } }
  for (const [x, y, r, c] of [[0.545, 0.90, 0.040, '#F6EAD2'], [0.465, 0.835, 0.016, '#E8B8A0']]) {
    bloom(pen, x * W, y * H, r * H * 3.4, rgb(c), 0.42);
    pen.fillStyle = c;
    disc(pen, x * W, y * H, r * H);
    for (let k = 0; k < 16; k += 1) { const a = roll() * TAU; const d = roll() * 0.72 * r * H; bloom(pen, x * W + Math.cos(a) * d, y * H + Math.sin(a) * d, r * H * (0.12 + roll() * 0.24), [150, 130, 128], 0.38); }
    bloom(pen, (x + r * 0.45) * W, (y - r * 0.5) * H, r * H * 0.95, [40, 56, 104], 0.6);
  }
}

///////////////
// The lights
///////////////

const MANY = 15;
const POOLS = `
  for (int i = 0; i < ${MANY}; i++) {
    vec3 far = vInRoom - poolAt[i];
    vec3 on1 = poolAt[i] + poolLong[i] * clamp(dot(far, poolLong[i]) / max(dot(poolLong[i], poolLong[i]), 1e-4), -1.0, 1.0);
    vec3 way = on1 - vInRoom;
    float d = length(way);
    way /= max(d, 1e-3);
    float cone = smoothstep(0.14, 0.86, dot(-way, poolAim[i]));
    float fall = cone / (0.16 + d * d * 1.25);
    float on = max(dot(n, way), 0.0);
    vec3 mid = normalize(way + eye);
    float glint = pow(max(dot(n, mid), 0.0), power) * (0.05 + 1.1 * sharp * sharp) * step(0.001, on);
    got += poolTint * poolPower[i] * fall * (body * (0.22 + 0.78 * on) + gloss * glint);
  }`;
// What polished metal gives back: the floor under it, silk at eye height, the pale cove with the pictures' lights below it, the evening over.
const GLEAM = `
  {
    vec3 seen = mix(vec3(0.20, 0.085, 0.035), vec3(0.03, 0.09, 0.065), smoothstep(-0.30, -0.05, back.y));
    seen = mix(seen, vec3(0.62, 0.47, 0.30), smoothstep(0.42, 0.52, back.y) * (1.0 - smoothstep(0.60, 0.80, back.y)));
    seen = mix(seen, vec3(0.30, 0.36, 0.60), smoothstep(0.80, 0.92, back.y));
    seen += vec3(1.5, 1.05, 0.62) * pow(abs(sin(atan(back.x, back.z) * 2.0 + 0.6)), 10.0) * smoothstep(0.05, 0.18, back.y) * (1.0 - smoothstep(0.26, 0.42, back.y));
    got += seen * gloss * sharp * 1.5 * metalnessFactor;
  }`;
// What a waxed floor gives back: the walls over it, each picture where it hangs, and the evening in the lantern.
const MIRROR = `
  {
    vec3 ray = reflect(-eye, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.35)));
    vec3 reach = (mix(roomLow, roomHigh, step(0.0, ray)) - vInRoom) / (sign(ray) * max(abs(ray), 1e-4));
    float hit = min(reach.x, min(reach.y, reach.z));
    vec3 there = vInRoom + ray * hit;
    float soft = 0.03 + 0.055 * hit;
    vec3 seen = mix(vec3(0.10, 0.045, 0.02), vec3(0.03, 0.10, 0.075), smoothstep(0.9 - soft, 0.95 + soft, there.y));
    seen = mix(seen, vec3(0.42, 0.34, 0.24), smoothstep(3.15 - soft, 3.2 + soft, there.y));
    for (int i = 0; i < ${HUNG.length}; i++) {
      vec3 off = there - hungAt[i];
      float along = abs(dot(off, hungLong[i].xyz));
      float away = length(off - hungLong[i].xyz * dot(off, hungLong[i].xyz) - vec3(0.0, off.y, 0.0));
      float in1 = (1.0 - smoothstep(hungLong[i].w - soft, hungLong[i].w + soft, along)) * (1.0 - smoothstep(hungHigh[i] - soft, hungHigh[i] + soft, abs(off.y))) * (1.0 - smoothstep(0.1, 0.4, away));
      seen = mix(seen, hungMean[i], in1);
    }
    vec2 open = smoothstep(vec2(soft), vec2(-soft), abs(there.xz - skyAt.xy) - skyAt.zw) * step(3.6, there.y);
    seen = mix(seen, skyTint, open.x * open.y);
    float edge = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
    got += seen * (0.09 + 1.7 * edge) * sharp;
  }`;

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, half, deep, tall, plain, c } = ctx;
  const mid = -(LANTERN.z0 + LANTERN.z1) / 2;
  const base = lighting(ctx, {
    lamps: [
      { at: [0, tall + 0.25, mid], color: '#8FA8F0', power: 0.80, reach: 2.4 },
      { at: [0, 2.7, -deep + 1.5], color: '#FFC890', power: 0.26, reach: 1.6 },
      { at: [0, 2.7, -1.5], color: '#FFC890', power: 0.24, reach: 1.6 },
    ],
    sky: '#33323A',
    bounce: '#2A2018',
  });

  // Where a thing on a wall stands: its place, the way along the wall (deeper in, or to the right), and out of it.
  const wallAt = {
    left: (s, y) => ({ at: [-half, y, -s], turn: Math.PI / 2, along: [0, 0, 1], out: [1, 0, 0] }),
    right: (s, y) => ({ at: [half, y, -s], turn: -Math.PI / 2, along: [0, 0, 1], out: [-1, 0, 0] }),
    back: (s, y) => ({ at: [s, y, -deep], turn: 0, along: [1, 0, 0], out: [0, 0, 1] }),
    front: (s, y) => ({ at: [s, y, -FRONT], turn: Math.PI, along: [1, 0, 0], out: [0, 0, -1] }),
  };
  const hung = HUNG.map((p) => ({ ...p, ...wallAt[p.wall](p.s, p.y), edge: wide(p.frame) }));
  const V = (a) => new THREE.Vector3(...a);
  // A light over every picture, as long as its shade, thrown down across the paint; and three over what stands about.
  const pools = hung.map((p) => {
    const high = p.h / 2 + p.edge;
    const from = [p.at[0] + p.out[0] * 0.36, p.y + high + 0.10, p.at[2] + p.out[2] * 0.36];
    const aim = V([p.at[0], p.y - p.h * 0.24, p.at[2]]).sub(V(from)).normalize();
    return { from, aim, long: p.along.map((v) => v * p.w * 0.36), power: 0.44 + 0.34 * p.h };
  });
  const STAND = [-(deep - 0.44), half - 0.56];        // the plinths: how far in, and how far out from the middle
  for (const s of [-1, 1]) pools.push({ from: [s * (STAND[1] - 0.45), 2.95, STAND[0] + 0.85], aim: V([s * 0.40, -1.5, -0.8]).normalize(), long: [0, 0, 0], power: 1.5 });
  pools.push({ from: [0, 3.4, -3.75], aim: V([0, -1, 0]), long: [0, 0, 0.5], power: 0.3 });
  const uniforms = {
    poolAt: { value: pools.map((p) => V(p.from)) },
    poolAim: { value: pools.map((p) => p.aim) },
    poolLong: { value: pools.map((p) => V(p.long)) },
    poolPower: { value: pools.map((p) => p.power) },
    poolTint: { value: new THREE.Color('#FFDCB0') },
  };
  const mirror = {
    hungAt: { value: hung.map((p) => V(p.at)) },
    hungLong: { value: hung.map((p) => new THREE.Vector4(...p.along, p.w / 2 + p.edge * 0.5)) },
    hungHigh: { value: hung.map((p) => p.h / 2 + p.edge * 0.5) },
    hungMean: { value: hung.map((p) => new THREE.Color(p.mean).multiplyScalar(0.85)) },
    skyAt: { value: new THREE.Vector4(0, mid, LANTERN.x, (LANTERN.z1 - LANTERN.z0) / 2) },
    skyTint: { value: new THREE.Color('#8CA0D8') },
  };
  // The kit's light, with the pictures' lights over it; the bump read from the whole of a colour, not its red.
  const light = (material, waxed = false) => {
    base(material);
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      Object.assign(shader.uniforms, uniforms, waxed ? mirror : {});
      const own = `uniform vec3 poolAt[${MANY}];\nuniform vec3 poolAim[${MANY}];\nuniform vec3 poolLong[${MANY}];\nuniform float poolPower[${MANY}];\nuniform vec3 poolTint;\n`
        + (waxed ? `uniform vec3 hungAt[${HUNG.length}];\nuniform vec4 hungLong[${HUNG.length}];\nuniform float hungHigh[${HUNG.length}];\nuniform vec3 hungMean[${HUNG.length}];\nuniform vec4 skyAt;\nuniform vec3 skyTint;\n` : '');
      const bump = (THREE.ShaderChunk?.bumpmap_pars_fragment ?? '').replace(/texture2D\( bumpMap, ([^;]*?) \)\.x/g, 'dot( texture2D( bumpMap, $1 ).rgb, vec3( 0.34, 0.45, 0.21 ) )');
      shader.fragmentShader = own + shader.fragmentShader
        .replace('  outgoingLight += got;', () => POOLS + (waxed ? '' : GLEAM) + (waxed && !plain ? MIRROR : '') + '\n  outgoingLight += got;')
        .replace('#include <bumpmap_pars_fragment>', () => bump || '#include <bumpmap_pars_fragment>');
    };
    material.customProgramCacheKey = () => 'gallery ' + waxed + key;
    return material;
  };
  const surface = (texture, o, bump = 0, waxed = false) => {
    const material = std(o.color ?? '#FFFFFF', { flat: false, ...o });
    material.map = texture;
    if (bump) {
      material.bumpMap = texture;
      material.bumpScale = bump;
    }
    return light(material, waxed);
  };

  // The big surfaces. The pictures wait for a quiet moment (studio, below).
  const silk = surface(tiling(canvasTex(384, 768, damask), 0.72, 1.44), { rough: 0.60, color: '#A4A498' }, 1.1);
  const wood = surface(tiling(canvasTex(256, 512, walnut), 0.5, 1.0), { rough: 0.44, color: '#9C9484' }, 0.6);
  const oakSheet = tiling(canvasTex(768, 768, blocks), 1.2);
  oakSheet.rotation = Math.PI / 4;
  const oak = surface(oakSheet, { rough: 0.20, color: '#B4AC98' }, 0.7, true);
  const plaster = light(std('#8C90A0', { rough: 0.85, flat: false }));
  const giltSheet = canvasTex(1024, 512, gilding);
  giltSheet.wrapS = THREE.RepeatWrapping;
  const gilt = surface(giltSheet, { rough: 0.34, metal: 0.42 }, 2.0);
  gilt.vertexColors = true;
  gilt.emissive.set('#140C04');
  const brass = light(std('#B07E34', { rough: 0.24, metal: 0.6, flat: false, side: THREE.DoubleSide, emissive: '#0C0702' }));
  const dark = light(std('#241A14', { rough: 0.5, flat: false, emissive: '#060302' }));

  // Floor, silk and ceiling. The flat of the ceiling is a border round the lantern's opening.
  shell(ctx, { floor: oak, ceiling: null, sides: silk, throat: wood });
  const pile = heap(room);
  const long = deep - FRONT;
  const inner = { x: half - COVE, z0: FRONT + COVE, z1: deep - COVE };
  // A moulding run round the room, mitred at its corners: bands of points [out from the wall, height].
  // doorway: it stops at the door's frame. Each band is gilt from a strip, or plain where it has a colour.
  const run = (into, bands, doorway = false) => {
    const cz = -(FRONT + deep) / 2;
    const jamb = c.w / 2 + 0.13;
    for (const band of bands) {
      const tint = new THREE.Color(band.tone ?? '#FFFFFF');
      const last = band.at.length - 1;
      const side = (wide1, away, turn, from, to) => into.grid(2, last + 1, (i, j) => {
        const [o, y] = band.at[j];
        const t = i ? to : from;
        const x = Math.abs(t) >= wide1 - 1e-6 ? Math.sign(t) * (wide1 - o) : t;
        const z = away - o;
        // The wall the way turn faces: turn 0 is the back wall, seen from the room.
        const [px, pz] = [[x, -z], [z, x], [-x, z], [-z, -x]][turn];
        return [px, y, pz + cz, x / (band.per ?? PER), band.whole ? j / last : band.row === undefined ? y : strip(band.row, j / last)];
      }, tint, true);
      side(half, long / 2, 0, -half, half);
      side(long / 2, half, 1, -long / 2, long / 2);
      side(long / 2, half, 3, -long / 2, long / 2);
      if (doorway) for (const s of [-1, 1]) side(half, long / 2, 2, s < 0 ? -half : jamb, s < 0 ? -jamb : half);
      else side(half, long / 2, 2, -half, half);
    }
  };
  const curve = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * (Math.PI / 2); return [0.09 + (COVE - 0.09) * (1 - Math.cos(a)), CORNICE + 0.14 + (tall - CORNICE - 0.14) * Math.sin(a)]; });
  const stuccoSheet = canvasTex(512, 256, stucco);
  stuccoSheet.wrapS = THREE.RepeatWrapping;
  const relief = surface(stuccoSheet, { rough: 0.8, color: '#E4DCCA' }, 2.6);
  relief.emissive.set('#FFFFFF');
  relief.emissiveMap = stuccoSheet;
  relief.emissiveIntensity = 0.045;
  const vault = sheet();
  run(vault, [{ at: curve, whole: true, per: 1.18 }]);
  // The flat: four borders of the same stucco from the cove to the lantern, mitred.
  {
    const outer = [[-inner.x, -inner.z0], [inner.x, -inner.z0], [inner.x, -inner.z1], [-inner.x, -inner.z1]];
    const edge = [[-LANTERN.x, -LANTERN.z0], [LANTERN.x, -LANTERN.z0], [LANTERN.x, -LANTERN.z1], [-LANTERN.x, -LANTERN.z1]];
    for (let k = 0; k < 4; k += 1) {
      const [p, q, r, s] = [outer[k], outer[(k + 1) % 4], edge[k], edge[(k + 1) % 4]];
      const long1 = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = Math.max(1, Math.round(long1 / 1.18));
      const side = k % 2 ? 1 : 0;
      vault.grid(2, 2, (i, j) => { const at = [[p, r], [q, s]][i][j]; return [at[0], tall, at[1], ((at[side] - p[side]) / (q[side] - p[side])) * n, j]; }, new THREE.Color('#FFFFFF'));
    }
  }
  room.add(new THREE.Mesh(vault.make(), relief));
  const gold = sheet();
  run(gold, [
    { row: 3, at: [[0.0, CORNICE - 0.035], [0.022, CORNICE - 0.03], [0.026, CORNICE - 0.012], [0.012, CORNICE]] },   // the picture rail
    { row: 1, at: [[0.012, CORNICE], [0.03, CORNICE + 0.02], [0.05, CORNICE + 0.05]] },
    { row: 3, tone: '#E8DCC4', at: [[0.05, CORNICE + 0.05], [0.075, CORNICE + 0.055], [0.078, CORNICE + 0.075]] },
    { row: 0, at: [[0.078, CORNICE + 0.075], [0.105, CORNICE + 0.10], [0.115, CORNICE + 0.145], [0.09, CORNICE + 0.15]] },
  ]);
  run(gold, [{ row: 2, at: [[0.012, RAIL - 0.075], [0.022, RAIL - 0.055], [0.022, RAIL - 0.022], [0.012, RAIL - 0.012]] }], true);
  // The panelling: its rail and its foot, then its panels, raised and fielded, every third a roundel of the ship's.
  const joinery = sheet();
  const board = (at) => ({ at, tone: '#FFFFFF' });
  run(joinery, [board([[0.012, 0.0], [0.012, RAIL - 0.075]]), board([[0.012, RAIL - 0.012], [0.05, RAIL - 0.004], [0.066, RAIL + 0.012], [0.060, RAIL + 0.026], [0.0, RAIL + 0.032]]), board([[0.045, 0.0], [0.045, 0.125], [0.034, 0.14], [0.020, 0.165], [0.012, 0.17]])], true);
  const lens = ctx.mats.lens;
  const fielded = (w, h, eye) => {
    const out = sheet();
    const rings = [[0, 0.012], [0.010, 0.032], [0.026, 0.036], [0.036, 0.014], [0.048, 0.012], [0.095, 0.030], [Math.min(w, h) / 2 - 0.002, 0.030]];
    for (let side = 0; side < 4; side += 1) {
      const [a, b] = side % 2 ? [h / 2, w / 2] : [w / 2, h / 2];
      const [co, si] = [[1, 0], [0, -1], [-1, 0], [0, 1]][side];
      out.grid(2, rings.length, (i, j) => { const [o, p] = rings[j]; const x = (i * 2 - 1) * (a - o); const y = b - o; const X = x * co - y * si; const Y = x * si + y * co; return [X, Y, p, X, Y, 1 - 0.35 * (j === 3 || j === 4 ? 1 : 0)]; }, new THREE.Color('#FFFFFF'));
    }
    return out.make();
  };
  wood.vertexColors = true;
  const carved = [];
  const lay = (list, geometry, p, out = 0) => {
    const m = new THREE.Matrix4().makeRotationY(p.turn).setPosition(p.at[0] + p.out[0] * out, p.at[1], p.at[2] + p.out[2] * out);
    list.push(geometry.applyMatrix4(m));
  };
  // Each wall's panels, spread between its ends.
  const row = (wall, from, to, n, first) => {
    const w = (to - from) / n;
    for (let k = 0; k < n; k += 1) {
      const p = wallAt[wall](from + (k + 0.5) * w, (0.17 + RAIL - 0.075) / 2);
      lay(carved, fielded(w - 0.10, RAIL - 0.075 - 0.17 - 0.09), p);
      if ((k + first) % 3 === 0) {
        const at = (o, y = 0) => [p.at[0] + p.out[0] * o, p.at[1] + y, p.at[2] + p.out[2] * o];
        pile.put(brass, new THREE.TorusGeometry(0.142, 0.018, 4, 6).rotateZ(Math.PI / 6), at(0.032), [0, p.turn, 0]);
        pile.put(brass, new THREE.RingGeometry(0.106, 0.134, 24, 1).rotateZ(Math.PI / 6), at(0.036), [0, p.turn, 0]);
        pile.put(lens, new THREE.CircleGeometry(0.110, 24), at(0.033), [0, p.turn, 0]);
      }
    }
  };
  row('left', FRONT + 0.34, deep - 0.34, 9, 2);
  row('right', FRONT + 0.34, deep - 0.34, 9, 0);
  row('back', -half + 0.34, half - 0.34, 7, 0);
  row('front', -half + 0.32, -c.w / 2 - 0.16, 2, 1);
  row('front', c.w / 2 + 0.16, half - 0.32, 2, 1);
  joined(room, [joinery.make(), ...carved], wood);

  // The gilt: every frame, the door's and the lantern's surrounds, each with its shade on the silk behind it.
  const gilded = [gold.make()];
  const shade1 = soft();
  for (const p of hung) {
    lay(gilded, frame(p.w, p.h, p.frame), p, 0.004);
    const [w, h] = [p.w + p.edge * 2 + 0.22, p.h + p.edge * 2 + 0.24];
    pile.put(shade1, new THREE.PlaneGeometry(w, h), [p.at[0] + p.out[0] * 0.003, p.y - 0.055, p.at[2] + p.out[2] * 0.003], [0, p.turn, 0]);
  }
  lay(gilded, frame(c.w, c.t * 2, 'plain'), wallAt.front(0, 0), 0.0);
  gilded.push(frame(LANTERN.x * 2, LANTERN.z1 - LANTERN.z0, 'leaf').rotateX(Math.PI / 2).translate(0, tall, mid));
  // Over the great picture a crest: a seal in its shell of rays.
  const crest = sheet();
  for (const [r0, r1, p0, p1, r] of [[0.105, 0.150, 0.03, 0.055, 0], [0.080, 0.105, 0.062, 0.05, 1], [0.0, 0.080, 0.05, 0.062, 3]]) crest.grid(25, 2, (i, j) => { const a = (i / 24) * TAU; const q = j ? r1 * (r ? 1 : 1 + 0.10 * Math.cos(a * 8)) : r0; return [Math.cos(a) * q, Math.sin(a) * q, j ? p1 : p0, i / 3, strip(r, j)]; }, new THREE.Color('#FFF4DC'));
  const great = hung[0];
  lay(gilded, crest.make(), { ...great, at: [0, great.y + great.h / 2 + great.edge + 0.02, -deep] }, 0.03);
  joined(room, gilded, gilt);

  // The pictures, primed now and painted when there is time.
  const studio = [];
  const covered = [];                                 // shown two a frame as the door opens, so that no frame has them all to load
  const easel = (w, h, ground, paint) => {
    const texture = canvasTex(w, h, (pen) => {
      if (!ground) return;
      pen.fillStyle = ground;
      pen.fillRect(0, 0, w, h);
    });
    studio.push(() => {
      paint(texture.image.getContext('2d'), w, h);
      texture.needsUpdate = true;
    });
    return texture;
  };
  for (const p of hung) {
    const picture = PICTURES[p.id];
    let material;
    if (picture) {
      material = surface(easel(...picture.px, picture.ground, picture.paint), { rough: p.id === 'gold' ? 0.3 : p.id === 'winter' || p.id === 'dots' ? 0.6 : 0.4, metal: p.id === 'gold' ? 0.35 : 0 }, 1.3);
      material.emissive.set('#FFFFFF');
      material.emissiveMap = material.map;
      material.emissiveIntensity = 0.05;
    } else material = depths(light, easel, [p.w, p.h]);
    const canvas = new THREE.Mesh(p.frame === 'round' ? new THREE.CircleGeometry(p.w / 2 + 0.003, 40) : new THREE.PlaneGeometry(p.w + 0.006, p.h + 0.006), material);
    canvas.position.set(p.at[0] + p.out[0] * 0.018, p.y, p.at[2] + p.out[2] * 0.018);
    canvas.rotation.y = p.turn;
    canvas.name = 'picture-' + p.id;
    canvas.visible = false;
    covered.push(canvas);
    room.add(canvas);
  }

  // Each picture's light: two brass arms out over the frame, a trough across them, its lit slot; and a small plate under it.
  const glowing = basic('#FFE6B4');
  hung.forEach((p) => {
    const y = p.y + p.h / 2 + p.edge;
    const l = Math.min(1.1, p.w * 0.62);
    const to = (x, up, out) => [p.at[0] + p.along[0] * x + p.out[0] * out, up, p.at[2] + p.along[2] * x + p.out[2] * out];
    const flat = [0, p.turn, 0];
    pile.put(brass, new THREE.CylinderGeometry(0.036, 0.036, l, 8, 1, true, -Math.PI * 0.42, Math.PI * 1.32).rotateZ(Math.PI / 2), to(0, y + 0.085, 0.215), flat);
    pile.put(glowing, new THREE.CylinderGeometry(0.013, 0.013, l * 0.94, 5, 1, true).rotateZ(Math.PI / 2), to(0, y + 0.077, 0.208), flat);
    for (const s of l > 0.6 ? [-0.28, 0.28] : [0]) {
      const bent = new THREE.CatmullRomCurve3([[s * l, y - 0.02, 0.03], [s * l, y + 0.07, 0.06], [s * l, y + 0.135, 0.13], [s * l, y + 0.105, 0.212]].map((q) => V(to(...q))));
      pile.put(brass, new THREE.TubeGeometry(bent, 5, 0.0065, 4), [0, 0, 0]);
    }
    if (p.id !== 'dots' && p.id !== 'profile' && p.id !== 'canal') pile.put(brass, new THREE.CylinderGeometry(0.052, 0.058, 0.008, 4, 1).rotateY(Math.PI / 4).scale(1.5, 1, 0.5).rotateX(Math.PI / 2), to(0, p.y - p.h / 2 - p.edge - 0.06 - (FRAMES[p.frame].swell ? 0.04 : 0), 0.008), flat);
  });

  // The lantern: its kerb, brass bars bent over it, and the evening beyond.
  const kerb = LANTERN.z1 - LANTERN.z0;
  for (const s of [-1, 1]) {
    pile.put(plaster, panel(kerb, LANTERN.up).rotateY((-s * Math.PI) / 2), [s * LANTERN.x, tall + LANTERN.up / 2, mid]);
    pile.put(plaster, panel(LANTERN.x * 2, LANTERN.up).rotateY(s > 0 ? Math.PI : 0), [0, tall + LANTERN.up / 2, mid + (s * kerb) / 2]);
  }
  const arch = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return new THREE.Vector3(-Math.cos(a) * LANTERN.x, tall + LANTERN.up + Math.sin(a) * 0.32, 0); });
  const bar = light(std('#6E7A66', { rough: 0.5, metal: 0.4, flat: false }));
  for (let k = 0; k <= 7; k += 1) pile.put(bar, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch), 9, k % 7 ? 0.014 : 0.026, 4), [0, 0, mid - kerb / 2 + (k * kerb) / 7]);
  for (const i of [1, 2, 3, 4, 5, 6, 7]) pile.put(bar, new THREE.BoxGeometry(0.018, 0.018, kerb), [arch[i].x, arch[i].y, mid]);
  const heaven = easel(640, 448, '#3A5288', evening);
  const beyond = vista(LANTERN.x * 2 + 2.2, kerb + 2.4, heaven, { beyond: 2.2, size: [16.6, 16], tint: '#E8EAFF' });
  beyond.rotation.x = Math.PI / 2;
  beyond.position.set(0, tall + LANTERN.up + 0.36, mid);
  room.add(beyond);

  // The ship herself, grown up the four corners and along the cove to the lantern's.
  const bone = surface(ctx.mats.coral.map ?? null, { rough: 0.8, color: '#CFC6B0' }, ctx.mats.coral.map ? 1.6 : 0);
  for (const sx of [-1, 1]) for (const [z, to] of [[-FRONT, -LANTERN.z0], [-deep, -LANTERN.z1]]) {
    const w = z === -FRONT ? -1 : 1;
    const at = (o, y, wander = 0) => [sx * (half - o + wander), y, z + w * o];
    const end = [sx * (LANTERN.x + 0.10), tall - 0.02, to + w * -0.12];
    const last = at(COVE * 0.62, tall - 0.20);
    coral(room, [at(0.05, -0.1), at(0.09, 0.8, 0.02), at(0.07, 1.7, -0.02), at(0.08, 2.6, 0.02), at(0.18, 3.35), last, [mix(last[0], end[0], 0.55), tall - 0.05, mix(last[2], end[2], 0.5)], end], 0.12, 0.05, bone, 15, 7, sx * 3 + w);
    // Where the cove begins it forks, a thin limb along each wall under the cornice's shade.
    coral(room, [at(0.09, 2.25), [sx * (half - 0.07), 2.75, z + w * 0.30], [sx * (half - 0.09), 3.12, z + w * 0.62], [sx * (half - 0.26), 3.50, z + w * 0.98], [sx * (half - 0.55), 3.80, z + w * 1.22]], 0.040, 0.016, bone, 9, 5, sx + w * 5);
    coral(room, [at(0.09, 2.45), [sx * (half - 0.30), 2.88, z + w * 0.08], [sx * (half - 0.58), 3.20, z + w * 0.11], [sx * (half - 0.92), 3.56, z + w * 0.30], [sx * (half - 1.12), 3.82, z + w * 0.58]], 0.036, 0.014, bone, 9, 5, sx * 7 + w);
  }

  // On the floor: soft shade under everything.
  const under = shadows(room);
  const wood2 = light(std('#4A2614', { rough: 0.32, flat: false, emissive: '#0A0402' }));
  const lathe = (points, n = 16) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

  // The bench down the middle: buttoned velvet on turned legs, a rail of brass nails.
  const seat = { x: 0.24, z: 0.78, at: -3.86, y: 0.47 };
  const velvet = surface(canvasTex(256, 768, buttoned), { rough: 0.55, emissive: '#0E0204' }, 5);
  const pad = new THREE.PlaneGeometry(2, 2, 8, 14).rotateX(-Math.PI / 2);
  const pp = pad.attributes.position;
  for (let i = 0; i < pp.count; i += 1) {
    const [x, z] = [Math.sin((pp.getX(i) * Math.PI) / 2), Math.sin((pp.getZ(i) * Math.PI) / 2)];
    const y = 0.085 * (1 - Math.abs(x) ** 4) ** 0.5 * (1 - Math.abs(z) ** 12) ** 0.5;
    pp.setXYZ(i, x * seat.x, seat.y + y - 0.008, z * seat.z);
    pad.attributes.uv.setXY(i, 0.5 + x / 2, 0.5 - z / 2);
  }
  pad.computeVertexNormals();
  pile.put(velvet, pad, [0, 0, seat.at]);
  for (const s of [-1, 1]) {
    pile.put(wood2, new THREE.BoxGeometry(0.022, 0.075, seat.z * 2), [s * (seat.x - 0.004), seat.y - 0.045, seat.at]);
    pile.put(wood2, new THREE.BoxGeometry(seat.x * 2, 0.075, 0.022), [0, seat.y - 0.045, seat.at + s * (seat.z - 0.004)]);
    for (let k = 0; k < 13; k += 1) pile.put(brass, new THREE.OctahedronGeometry(0.009), [s * (seat.x + 0.007), seat.y - 0.012, seat.at - seat.z + 0.05 + k * ((seat.z * 2 - 0.1) / 12)]);
    for (const z of [-0.70, 0.70]) {
      pile.put(wood2, lathe([[0.0, 0], [0.013, 0], [0.018, 0.02], [0.012, 0.045], [0.017, 0.10], [0.026, 0.22], [0.030, 0.28], [0.017, 0.30], [0.032, 0.325], [0.017, 0.35], [0.030, 0.365], [0.030, 0.40]], 9), [s * (seat.x - 0.035), 0, seat.at + z]);
      under.put(s * (seat.x - 0.035), seat.at + z, 0.16, 0.16);
    }
  }
  under.put(0, seat.at, 0.95, 2.1);
  // Left on it: the catalogue, open, and somebody's spectacles, one eye red and one blue.
  const paper = surface(canvasTex(256, 176, leaves), { rough: 0.8 });
  for (const s of [-1, 1]) {
    const leafs = new THREE.PlaneGeometry(0.15, 0.21, 5, 1).rotateX(-Math.PI / 2);
    const lp = leafs.attributes.position;
    for (let i = 0; i < lp.count; i += 1) { const t = (lp.getX(i) * s) / 0.15 + 0.5; lp.setY(i, 0.018 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.8) + 0.004); leafs.attributes.uv.setX(i, 0.5 + s * t * 0.5); }
    leafs.computeVertexNormals();
    pile.put(paper, leafs, [s * 0.075 * Math.cos(0.4), seat.y + 0.084, seat.at + 0.42 - s * 0.075 * Math.sin(0.4)], [0, 0.4, 0]);
  }
  pile.put(wood2, new THREE.BoxGeometry(0.32, 0.006, 0.22), [0, seat.y + 0.080, seat.at + 0.42], [0, 0.4, 0]);
  const card = light(std('#E8E8E4', { rough: 0.7, flat: false }));
  const spec = [0.03, seat.y + 0.074, seat.at - 0.36];
  for (const [s, tint] of [[-1, '#D8202A'], [1, '#1E9AD8']]) {
    const [a, b] = [Math.cos(0.7), Math.sin(0.7)];
    pile.put(light(std(tint, { rough: 0.2, flat: false, emissive: tint, ei: 0.12 })), new THREE.PlaneGeometry(0.044, 0.030), [spec[0] + s * 0.032 * a, spec[1] + 0.022, spec[2] - s * 0.032 * b + 0.001], [0, 0.7, 0]);
    pile.put(light(std(tint, { rough: 0.2, flat: false, emissive: tint, ei: 0.12 })), new THREE.PlaneGeometry(0.044, 0.030), [spec[0] + s * 0.032 * a, spec[1] + 0.022, spec[2] - s * 0.032 * b - 0.001], [0, 0.7 + Math.PI, 0]);
    for (const [x, y, w, h] of [[0.032, 0.040, 0.064, 0.008], [0.032, 0.004, 0.064, 0.008], [0.058, 0.022, 0.010, 0.040], [0.006, 0.026, 0.010, 0.032]]) pile.put(card, new THREE.BoxGeometry(w, h, 0.0025), [spec[0] + s * x * a, spec[1] + y, spec[2] - s * x * b], [0, 0.7, 0]);
    pile.put(card, new THREE.BoxGeometry(0.0025, 0.012, 0.12), [spec[0] + s * 0.063 * a - 0.06 * b, spec[1] + 0.034, spec[2] - s * 0.063 * b - 0.06 * a], [0, 0.7, 0]);
  }

  // A rope across the end of the room, plum velvet on brass posts, no two swags alike.
  const ropeZ = -(deep - 0.98);
  const posts = [-1.32, -0.45, 0.43, 1.31];
  const cord = light(std('#5A1430', { rough: 0.6, flat: false, emissive: '#100208' }));
  for (const x of posts) {
    pile.put(brass, lathe([[0, 0], [0.135, 0], [0.138, 0.012], [0.12, 0.028], [0.06, 0.040], [0.026, 0.060], [0.020, 0.09], [0.019, 0.80], [0.030, 0.815], [0.030, 0.83], [0.020, 0.845], [0.020, 0.895], [0.034, 0.905], [0.040, 0.935], [0, 0.975]], 9), [x, 0, ropeZ]);
    under.put(x, ropeZ, 0.46, 0.46);
  }
  for (let k = 0; k < 3; k += 1) {
    const [a, b] = [posts[k] + 0.028, posts[k + 1] - 0.028];
    const sag = 0.17 + 0.05 * hash(k * 5 + 2);
    const line = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [mix(a, b, t), 0.872 - sag * (Math.cosh(1) - Math.cosh(t * 2 - 1)) / (Math.cosh(1) - 1), ropeZ + 0.012 * Math.sin(t * 5 + k)]; });
    tube(room, line, 0.018, cord, 14, 6);
    for (const i of [0, 8]) pile.put(brass, new THREE.CylinderGeometry(0.021, 0.021, 0.045, 8), line[i], [0, 0, i ? -1.0 : 1.0]);
  }

  // Two turned plinths, and what stands on them.
  const veins = canvasTex(256, 256, veined);
  veins.wrapS = THREE.MirroredRepeatWrapping;         // so its two edges meet round the shaft
  veins.repeat.set(2, 1);
  const marble = surface(veins, { rough: 0.16 });
  for (const s of [-1, 1]) {
    pile.put(marble, lathe([[0, 0], [0.20, 0], [0.20, 0.07], [0.185, 0.085], [0.19, 0.11], [0.165, 0.14], [0.135, 0.165], [0.130, 0.20], [0.118, 0.86], [0.122, 0.90], [0.145, 0.915], [0.145, 0.935], [0.165, 0.965], [0.18, 0.98], [0.18, 1.03], [0, 1.03]], 15), [s * STAND[1], 0, STAND[0]]);
    pile.put(brass, new THREE.TorusGeometry(0.126, 0.008, 4, 16).rotateX(Math.PI / 2), [s * STAND[1], 0.885, STAND[0]]);
    under.put(s * STAND[1], STAND[0], 0.75, 0.75);
  }
  helmet(pile, light, lathe, [STAND[1], 1.03, STAND[0]], -0.55);
  const angel = weeper(room, light, [-STAND[1], 1.03, STAND[0]], ctx.mats.coral.map);
  under.done();
  pile.done();

  // Dust in the light under the lantern.
  let motes = null;
  if (!plain) {
    const many = 90;
    const at = new Float32Array(many * 3);
    motes = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#FFE8C8', size: 0.011, map: canvasTex(16, 16, (pen) => bloom(pen, 8, 8, 8, [255, 255, 255], 1)), transparent: true, opacity: 0.45, depthWrite: false }));
    motes.geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    motes.userData.home = Array.from({ length: many }, (_, k) => [(hash(k * 3.1) - 0.5) * 2.4, 0.7 + hash(k * 5.3) * 3, -1.4 - hash(k * 7.7) * 4.6, hash(k * 2.3) * TAU]);
    motes.frustumCulled = false;
    room.add(motes);
  }

  // The painting is done a picture at a time while the browser has nothing else to do, and whatever
  // is left when the door opens is done then, one a frame.
  const paintOne = () => studio.shift()?.();
  if (typeof globalThis.requestIdleCallback === 'function') {
    const next = () => {
      paintOne();
      if (studio.length) globalThis.requestIdleCallback(next, { timeout: 500 });
    };
    globalThis.requestIdleCallback(next, { timeout: 500 });
  } else while (studio.length) paintOne();

  const spot = new THREE.Vector3();
  return {
    idle(t, drive = {}) {
      paintOne();
      for (const next of covered.splice(0, 2)) next.visible = true;
      beyond.material.uniforms.at.value.set(0.9 * Math.sin(t * 0.021), 0.5 * Math.sin(t * 0.027 + 1));   // the clouds go over
      if (motes) {
        const at = motes.geometry.attributes.position;
        motes.userData.home.forEach(([x, y, z, a], k) => at.setXYZ(k, x + 0.16 * Math.sin(t * 0.11 + a), 0.6 + ((y + t * 0.012 + 0.05 * Math.sin(t * 0.3 + a)) % 3), z + 0.16 * Math.cos(t * 0.09 + a * 2)));
        at.needsUpdate = true;
      }
      if (drive.feet) angel(t, spot.set(drive.feet.x, drive.feet.y ?? 0, drive.feet.z).applyMatrix4(ctx.toRoom));
    },
  };
}

// Pieces that carry a tint, joined into one mesh.
function joined(parent, pieces, material) {
  const flat = pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece));
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const all = new Float32Array(flat.reduce((n, piece) => n + piece.attributes.position.count * size, 0));
    let at = 0;
    for (const piece of flat) {
      all.set(piece.attributes[name].array, at);
      at += piece.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  const mesh = new THREE.Mesh(out, material);
  parent.add(mesh);
  return mesh;
}

// The soft shade a frame throws on the wall.
function soft() {
  const material = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  material.map = canvasTex(64, 64, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let k = 0; k < 14; k += 1) {
      pen.fillStyle = 'rgba(4,10,6,0.085)';
      const o = k * 0.75;
      pen.fillRect(o, o, w - o * 2, h - o * 2);
    }
  });
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -1;
  return material;
}

// The picture painted in depth: the sky far behind its frame, the city nearer, the grass at the
// sill, each sliding by its own distance as one walks.
function depths(light, easel, [w, h]) {
  const far = easel(1024, 608, '#8A2A14', farSky);
  const own = { farther: easel(896, 384, null, city), nearer: easel(896, 320, null, nearGrass) };
  for (const texture of Object.values(own)) texture.premultiplyAlpha = true;
  const material = std('#FFFFFF', { rough: 0.36, flat: false });
  material.map = far;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { cityMap: { value: own.farther }, grassMap: { value: own.nearer } });
    shader.fragmentShader = 'uniform sampler2D cityMap;\nuniform sampler2D grassMap;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 fromEye = vInRoom - (toRoom * vec4(cameraPosition, 1.0)).xyz;
        vec2 slope = fromEye.xy / max(-fromEye.z, 0.3);
        slope /= 1.0 + 0.4 * abs(slope);
        vec2 onIt = vMapUv - 0.5;
        vec2 size = vec2(${w.toFixed(3)}, ${h.toFixed(3)});
        vec2 a = 0.5 + (onIt * size + slope * 0.46) / (size * vec2(1.44, 1.30));
        vec2 b = 0.5 + ((onIt + vec2(0.0, 0.10)) * size + slope * 0.26) / vec2(2.72, 1.166);
        vec2 e = 0.5 + ((onIt + vec2(0.0, 0.215)) * size + slope * 0.07) / vec2(2.34, 0.836);
        vec3 seen = texture2D(map, clamp(a, 0.002, 0.998)).rgb;
        vec4 town = texture2D(cityMap, clamp(b, 0.002, 0.998)) * step(b.y, 0.998);
        seen = town.rgb + seen * (1.0 - town.a);
        vec4 grass = texture2D(grassMap, clamp(e, 0.002, 0.998)) * step(e.y, 0.998);
        seen = grass.rgb + seen * (1.0 - grass.a);
        diffuseColor.rgb *= seen;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float up1 = dot(seen, vec3(0.34, 0.45, 0.21));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 slant = sign(det) * (dFdx(up1) * r1 + dFdy(up1) * r2) * 0.0035;
          normal = normalize(abs(det) * normal - slant);
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += seen * (0.10 + 0.5 * smoothstep(0.80, 1.0, dot(seen, vec3(0.34, 0.45, 0.21))));');
  };
  material.customProgramCacheKey = () => 'gallery-depths';
  return light(material);
}

///////////////
// What stands on the plinths
///////////////

// An old bronze head, square-jawed, with handles at its ears and a slot for a mouth.
function helmet(pile, light, lathe, [x, y, z], turn) {
  const bronze = light(std('#8E6236', { rough: 0.2, metal: 0.72, flat: false, emissive: '#0A0502' }));
  const pit = light(std('#120C08', { rough: 0.5, flat: false }));
  const put = (material, geometry, at, spin = [0, 0, 0]) => {
    const g = geometry.rotateX(spin[0]).rotateY(spin[1]).rotateZ(spin[2]).translate(...at);
    pile.put(material, g, [x, y, z], [0, turn, 0]);
  };
  // The socle and the cut of the breast.
  put(bronze, lathe([[0, 0], [0.095, 0], [0.097, 0.014], [0.080, 0.022], [0.050, 0.040], [0.040, 0.062], [0.050, 0.085], [0.0, 0.09]], 13), [0, 0, 0]);
  const chest = new THREE.SphereGeometry(1, 14, 8);
  const q = chest.attributes.position;
  for (let i = 0; i < q.count; i += 1) {
    const [a, b, d] = [q.getX(i), q.getY(i), q.getZ(i)];
    const s = (v, p) => Math.sign(v) * Math.abs(v) ** p;
    q.setXYZ(i, s(a, 0.75) * 0.155 * (b < 0 ? 1 - 0.55 * b * b : 1), 0.165 + b * (b < 0 ? 0.09 : 0.075), s(d, 0.8) * 0.085);
  }
  chest.computeVertexNormals();
  put(bronze, chest, [0, 0, 0]);
  put(bronze, new THREE.TorusGeometry(0.032, 0.005, 4, 14), [0, 0.178, 0.084], [-0.12, 0, 0]);
  put(pit, new THREE.CircleGeometry(0.029, 16), [0, 0.178, 0.0855], [-0.12, 0, 0]);
  // The neck, ringed.
  put(bronze, lathe(Array.from({ length: 9 }, (_, i) => [0.046 + (i % 2 ? 0.005 : 0) - i * 0.0008, i * 0.0098]), 12), [0, 0.225, -0.004]);
  // The head: a round-cornered block, narrower at the jaw.
  const head = new THREE.SphereGeometry(1, 16, 12);
  const p = head.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [a, b, d] = [p.getX(i), p.getY(i), p.getZ(i)];
    const s = (v, e) => Math.sign(v) * Math.abs(v) ** e;
    const jaw = 1 - 0.22 * smooth(0.1, 1, -b);
    p.setXYZ(i, s(a, 0.68) * 0.073 * jaw, s(b, 0.72) * 0.100, s(d, 0.62) * 0.082 * (1 - 0.08 * smooth(0, 1, -b)));
  }
  head.computeVertexNormals();
  put(bronze, head, [0, 0.385, 0]);
  const face = 0.0835;
  for (const s of [-1, 1]) {
    put(bronze, new THREE.TorusGeometry(0.0175, 0.0042, 4, 12), [s * 0.030, 0.402, face], [0, s * 0.10, 0]);
    put(pit, new THREE.CircleGeometry(0.0165, 14), [s * 0.030, 0.402, face + 0.001], [0, s * 0.10, 0]);
    put(pit, new THREE.CircleGeometry(0.0052, 3).rotateZ(Math.PI / 6), [s * 0.045, 0.384, face - 0.0005], [0, s * 0.25, 0]);
    // The ear, and the handle from it up and over to the crown.
    put(bronze, new THREE.CylinderGeometry(0.026, 0.030, 0.022, 14).rotateZ(Math.PI / 2), [s * 0.080, 0.390, 0]);
    const path = [[0.088, 0.390], [0.118, 0.390], [0.128, 0.400], [0.129, 0.470], [0.120, 0.486], [0.060, 0.500], [0.030, 0.488]].map(([a, b]) => new THREE.Vector3(s * a, b, 0));
    put(bronze, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path, false, 'catmullrom', 0.2), 14, 0.0095, 6), [0, 0, 0]);
  }
  put(pit, new THREE.PlaneGeometry(0.052, 0.0075), [0, 0.336, face - 0.0005], [0.06, 0, 0]);
  put(bronze, new THREE.BoxGeometry(0.060, 0.004, 0.006), [0, 0.3425, face - 0.002]);
  put(bronze, new THREE.BoxGeometry(0.060, 0.004, 0.006), [0, 0.3295, face - 0.003]);
  put(light(std('#B8C4C0', { rough: 0.2, flat: false })), new THREE.CylinderGeometry(0.014, 0.017, 0.012, 12).rotateX(Math.PI / 2), [0, 0.446, face - 0.004]);
}

// A stone angel with its hands over its eyes. It is only ever found standing still.
function weeper(room, light, at, pitted) {
  const stone = std('#A6A8A2', { rough: 0.8, flat: false });
  if (pitted) {
    stone.bumpMap = pitted;
    stone.bumpScale = 0.9;
  }
  light(stone);
  const hewn = (g) => { const [q, uv] = [g.attributes.position, g.attributes.uv]; for (let i = 0; i < q.count; i += 1) uv.setXY(i, (q.getX(i) + q.getZ(i) * 0.7) * 11, q.getY(i) * 11); return g; };
  const group = new THREE.Group();
  group.position.set(...at);
  room.add(group);
  const fixed = heap(group);
  // The gown and the body in one turned skin, its folds deep at the hem and drawn in at the waist.
  const rings = [[0, 0.112, 0.105], [0.02, 0.108, 0.10], [0.08, 0.094, 0.088], [0.16, 0.080, 0.074], [0.24, 0.066, 0.058], [0.30, 0.054, 0.045], [0.335, 0.047, 0.037], [0.37, 0.052, 0.042], [0.41, 0.058, 0.046], [0.445, 0.064, 0.041], [0.47, 0.060, 0.034], [0.487, 0.034, 0.025], [0.50, 0.018, 0.018], [0.525, 0.015, 0.016]];
  const n = 28;
  const gown = sheet();
  gown.grid(rings.length, n + 1, (i, j) => {
    const [y, rx, rz] = rings[i];
    const a = (j / n) * TAU;
    const low = clamp(1 - y / 0.33);
    const k = 1 + (0.17 * low + 0.035) * Math.sin(a * 7 + 1.4 * Math.sin(y * 9 + a)) + 0.05 * low * Math.sin(a * 5 + y * 14);
    return [Math.sin(a) * rx * k, y, Math.cos(a) * rz * k + (y > 0.33 ? (y - 0.33) * 0.05 : 0), 0, 0];
  }, new THREE.Color('#FFFFFF'));
  fixed.put(stone, hewn(plainOf(gown)), [0, 0, 0]);
  fixed.put(stone, hewn(new THREE.CylinderGeometry(0.118, 0.128, 0.03, 16)), [0, 0, 0]);
  fixed.put(stone, new THREE.TorusGeometry(0.044, 0.006, 4, 14).rotateX(Math.PI / 2).scale(1.08, 1, 0.86), [0, 0.336, 0]);
  // The wings: three rows of feathers off a bent arm of bone, folded up high behind the shoulders.
  const feather = (l, w) => new THREE.SphereGeometry(1, 4, 3).scale(w, l / 2, 0.0045).translate(0, -l / 2, 0);
  for (const s of [-1, 1]) {
    const arm = new THREE.CatmullRomCurve3([[0.022, 0.42, -0.040], [0.075, 0.52, -0.075], [0.115, 0.60, -0.075], [0.150, 0.575, -0.060], [0.168, 0.50, -0.050]].map(([a, b, d]) => new THREE.Vector3(s * a, b, d)));
    fixed.put(stone, hewn(new THREE.TubeGeometry(arm, 8, 0.013, 5)), [0, 0, 0]);
    for (const [many, l, w, back, from] of [[9, 0.34, 0.019, -0.010, 0.10], [7, 0.22, 0.020, -0.001, 0.08], [6, 0.12, 0.020, 0.007, 0.06]]) for (let k = 0; k < many; k += 1) {
      const t = mix(from, 1, k / (many - 1));
      const p = arm.getPoint(t);
      fixed.put(stone, hewn(feather(l * (0.72 + 0.4 * Math.sin(t * 2.6)), w)), [p.x, p.y, p.z - 0.002 + back + 0.0015 * (k % 2)], [0.10, s * 0.25, s * mix(-0.10, 0.20, t)]);
    }
  }
  fixed.done();
  // The head, bowed, its hair waved back to a knot.
  const crown = (tilt) => {
    const bits = [];
    const skull = new THREE.SphereGeometry(0.037, 12, 9).scale(0.88, 1.16, 1.0);
    const hair = new THREE.SphereGeometry(0.0415, 16, 10);
    const h = hair.attributes.position;
    for (let i = 0; i < h.count; i += 1) {
      const [a, b, d] = [h.getX(i), h.getY(i), h.getZ(i)];
      const front = smooth(0.004, 0.030, d) * smooth(0.028, 0.008, b);
      const wave = 1 + 0.045 * Math.sin(b * 420 + Math.abs(a) * 260);
      h.setXYZ(i, a * 0.95 * wave * (1 - 0.35 * front), b * 1.12 * (1 - 0.1 * front) + 0.003, d * wave * (1 - 0.55 * front) - 0.002);
    }
    hair.computeVertexNormals();
    bits.push(skull, hair, new THREE.SphereGeometry(0.018, 7, 5).translate(0, 0.004, -0.050));
    bits.push(new THREE.ConeGeometry(0.0055, 0.018, 5).rotateX(-0.25).translate(0, -0.004, 0.038));
    return bits.map((g) => g.rotateX(tilt).translate(0, 0.556, 0.012 + tilt * 0.02));
  };
  const reach = (points, r0) => {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(path, 8, r0, 6);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i += 1) { const t = Math.floor(i / 7) / 8; const c = path.getPointAt(Math.min(1, t)); const k = 1 - 0.42 * t; q.setXYZ(i, c.x + (q.getX(i) - c.x) * k, c.y + (q.getY(i) - c.y) * k, c.z + (q.getZ(i) - c.z) * k); }
    g.computeVertexNormals();
    return g;
  };
  const pose = (tilt, arms, extra = []) => {
    const own = new THREE.Group();
    const parts = heap(own);
    for (const g of [...crown(tilt), ...arms]) parts.put(stone, hewn(g), [0, 0, 0]);
    for (const [material, g] of extra) parts.put(material, g, [0, 0, 0]);
    parts.done();
    group.add(own);
    return own;
  };
  const hand = (s, x, y, z, spin, fan) => [new THREE.SphereGeometry(1, 6, 4).scale(0.0115, 0.013, 0.0055), ...[-1.5, -0.5, 0.5, 1.5].map((k) => new THREE.CylinderGeometry(0.0022, 0.0030, 0.024, 4, 1, true).translate(0, 0.012, 0).rotateZ(-k * fan).translate(k * 0.0052, 0.009, 0))].map((g) => g.rotateX(spin[0]).rotateZ(s * spin[2]).rotateY(s * spin[1]).translate(s * x, y, z));
  const weeping = pose(0.38, [-1, 1].flatMap((s) => [
    reach([[s * 0.050, 0.462, 0.004], [s * 0.082, 0.430, 0.040], [s * 0.066, 0.452, 0.078], [s * 0.024, 0.524, 0.074]], 0.0165),
    ...hand(s, 0.0165, 0.540, 0.0665, [-0.25, -0.15, 0.22], 0.10),
  ]));
  const black = light(std('#1A1814', { rough: 0.9, flat: false }));
  const waking = pose(-0.05, [
    reach([[-0.050, 0.462, 0.004], [-0.086, 0.440, 0.050], [-0.070, 0.480, 0.105], [-0.050, 0.520, 0.150]], 0.0165),
    ...hand(-1, 0.048, 0.532, 0.156, [-0.5, 0.1, 0.1], 0.30),
    reach([[0.050, 0.462, 0.004], [0.088, 0.425, 0.040], [0.080, 0.440, 0.095], [0.060, 0.470, 0.140]], 0.0165),
    ...hand(1, 0.058, 0.482, 0.146, [-0.5, 0.1, 0.1], 0.30),
  ], [
    [black, new THREE.SphereGeometry(1, 8, 5).scale(0.0105, 0.0085, 0.004).translate(0, 0.533, 0.0435)],
    ...[-1, 1].map((s) => [black, new THREE.SphereGeometry(1, 7, 4).scale(0.0070, 0.0042, 0.003).rotateZ(s * 0.25).translate(s * 0.0135, 0.5655, 0.0445)]),
  ]);
  waking.visible = false;
  const home = 0.62;
  group.rotation.y = home;
  // It moves when no one is looking: turned to where one stood, and its hands are down if one was close.
  let gone = 0;
  let last = 0;
  return (t, feet) => {
    const step = clamp(t - last, 0, 0.2);
    last = t;
    const dx = feet.x - group.position.x;
    const dz = feet.z - group.position.z;
    const far = Math.hypot(dx, dz);
    const seen = gazed.seen(group, t);
    gone = seen ? 0 : gone + step;
    if (gone > 0.7) {
      group.rotation.y = Math.atan2(dx, dz);
      waking.visible = far < 3.1;
      weeping.visible = !waking.visible;
    }
  };
}
const plainOf = (made) => { const g = made.make(); g.deleteAttribute('color'); return g; };
// Whether a thing was drawn in the last few frames: three draws only what the camera takes in.
const gazed = {
  seen(group, t) {
    if (!group.userData.watched) {
      group.userData.watched = true;
      group.userData.drawn = t;
      const mark = () => { group.userData.fresh = true; };
      group.traverse((child) => { if (child.isMesh) child.onBeforeRender = mark; });
    }
    if (group.userData.fresh) group.userData.drawn = t;
    group.userData.fresh = false;
    return t - group.userData.drawn < 0.25;
  },
};
