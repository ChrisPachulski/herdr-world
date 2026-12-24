// The art gallery's frames and mouldings (art.js): sheets of small faces run along a profile, gilded
// or dyed corner by corner, and the leaves carved over a great frame's corners and middles.
import { THREE } from './kit.js';
import { TAU } from '../../kit.js';

// A sheet of small faces with a tint at every corner: what the gilding and the carving are made of.
export function sheet() {
  const [position, uv, color, index] = [[], [], [], []];
  return {
    // A grid of points, rows by columns; put(row, col) gives [x, y, z, u, v, shade].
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
    get empty() { return !index.length; },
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
export const strip = (row, f) => 1 - (row + 0.03 + 0.94 * f) / 4;      // the gilt's sheet, one of its four strips (art-surfaces.js gilding)
export const PER = 0.44;                              // metres of moulding to one length of the gilt's sheet

// A frame is a run of bands from its inner edge out: a strip, then points [out, proud] across it.
// tone is the band's colour on the gilt; grand and swept frames swell at their corners and middles
// and carry leaves there.
const bead = (o, p) => ({ row: 1, at: [[o, p], [o + 0.006, p + 0.009], [o + 0.017, p + 0.009], [o + 0.024, p]] });
export const FRAMES = {
  grand: { swell: 0.075, step: 0.30, grow: 2.1, bands: [bead(0, 0.022), { row: 3, at: [[0.024, 0.022], [0.034, 0.016], [0.056, 0.022], [0.072, 0.046]] }, { row: 0, at: [[0.072, 0.046], [0.10, 0.074], [0.145, 0.084], [0.185, 0.066]] }, { row: 2, at: [[0.185, 0.066], [0.198, 0.072], [0.220, 0.058], [0.228, 0.0]] }] },
  swept: { swell: 0.060, step: 0.22, grow: 1.5, bands: [{ row: 3, at: [[0, 0.018], [0.012, 0.026], [0.022, 0.018]] }, { row: 3, at: [[0.022, 0.018], [0.05, 0.026], [0.072, 0.052]] }, { row: 0, at: [[0.072, 0.052], [0.105, 0.080], [0.142, 0.064], [0.158, 0.0]] }], tone: '#FFF0D0' },
  leaf: { swell: 0, step: 9, grow: 1.5, bands: [bead(0, 0.02), { row: 0, at: [[0.024, 0.02], [0.05, 0.036], [0.09, 0.076], [0.115, 0.082]] }, { row: 3, at: [[0.115, 0.082], [0.128, 0.078], [0.136, 0.060]] }, { row: 1, at: [[0.136, 0.060], [0.155, 0.056], [0.165, 0.0]] }], tone: '#FFE0B0' },
  plain: { swell: 0, step: 9, grow: 1.35, bands: [{ row: 3, at: [[0, 0.016], [0.01, 0.024], [0.018, 0.018]] }, { row: 2, at: [[0.018, 0.018], [0.045, 0.036], [0.066, 0.058]] }, { row: 3, at: [[0.066, 0.058], [0.082, 0.064], [0.096, 0.050], [0.10, 0.0]] }] },
  dark: { swell: 0, step: 9, grow: 1.4, bands: [{ row: 1, at: [[0, 0.018], [0.012, 0.028], [0.026, 0.024]] }, { row: 3, tone: '#3A2016', at: [[0.026, 0.024], [0.05, 0.030], [0.075, 0.050], [0.095, 0.070]] }, { row: 3, tone: '#4A2A1A', at: [[0.095, 0.070], [0.115, 0.072], [0.130, 0.050]] }, { row: 3, at: [[0.130, 0.050], [0.140, 0.048], [0.146, 0.0]] }] },
  ebony: { swell: 0, step: 9, grow: 1.3, bands: [{ row: 3, at: [[0, 0.016], [0.008, 0.022], [0.016, 0.018]] }, ...[0, 1, 2].map((k) => ({ row: 3, tone: '#1C130E', at: [[0.016 + k * 0.034, 0.018 + k * 0.018], [0.022 + k * 0.034, 0.034 + k * 0.018], [0.042 + k * 0.034, 0.032 + k * 0.018], [0.050 + k * 0.034, 0.036 + k * 0.018]] })), { row: 3, tone: '#140E0A', at: [[0.118, 0.072], [0.130, 0.064], [0.134, 0.0]] }] },
  white: { swell: 0, step: 9, grow: 1.2, bands: [{ row: 3, tone: '#FFF4DC', at: [[0, 0.03], [0.05, 0.034], [0.06, 0.044]] }, { row: 3, at: [[0.06, 0.044], [0.07, 0.046], [0.076, 0.0]] }] },
  inlay: { swell: 0, step: 9, grow: 1.35, bands: [{ row: 3, tone: '#2A1A10', at: [[0, 0.03], [0.012, 0.034]] }, { row: 2, at: [[0.012, 0.034], [0.072, 0.038]] }, { row: 3, tone: '#2A1A10', at: [[0.072, 0.038], [0.09, 0.046], [0.104, 0.040], [0.108, 0.0]] }] },
  silver: { swell: 0, step: 9, grow: 1.35, bands: [{ row: 3, tone: '#C8DCF8', at: [[0, 0.016], [0.02, 0.030], [0.034, 0.024]] }, { row: 0, tone: '#C8DCF8', at: [[0.034, 0.024], [0.06, 0.042], [0.09, 0.066], [0.105, 0.06]] }, { row: 3, tone: '#A8BCD8', at: [[0.105, 0.06], [0.118, 0.052], [0.122, 0.0]] }] },
  round: { swell: 0, step: 9, grow: 1.35, bands: [bead(0, 0.018), { row: 0, at: [[0.024, 0.018], [0.05, 0.04], [0.08, 0.062]] }, { row: 3, at: [[0.08, 0.062], [0.094, 0.058], [0.10, 0.0]] }] },
};

export const wide = (kind) => FRAMES[kind].bands.at(-1).at.at(-1)[0] * (FRAMES[kind].grow ?? 1);

// Leaves carved over a corner: a fan off a boss, each cupped, ribbed and curling up at its tip.
// up is the way the fan points in the frame's own plane.
function spray(into, x, y, z, up, size, tint, fan = 1.25, many = 5) {
  for (let k = 0; k < many; k += 1) {
    const f = many > 1 ? k / (many - 1) - 0.5 : 0;
    const a = up + f * 2 * fan;
    const l = size * (1 - 0.42 * Math.abs(f) * 2 * (many > 3 ? 1 : 0.5));
    const [c, s] = [Math.cos(a), Math.sin(a)];
    into.grid(5, 3, (i, j) => {
      const t = i / 4;
      const e = j - 1;
      const w = size * 0.19 * Math.sin(Math.PI * (0.12 + 0.80 * t)) * e;
      const bend = f * size * 0.5 * t * t;
      const X = l * t;
      const Y = w + bend;
      const rise = z + size * (0.13 * Math.sin(t * Math.PI * 0.92) + (i === 4 ? 0.10 : 0)) + (j === 1 ? size * 0.055 : -size * 0.015) - Math.abs(f) * size * 0.05;
      return [x + X * c - Y * s, y + X * s + Y * c, rise, 0.02 + 0.13 * t, strip(3, 0.5 + e * 0.4), (j === 1 ? 1.05 : 0.72) * (0.62 + 0.45 * t)];
    }, tint, true);
  }
  into.grid(8, 3, (i, j) => { const a = (i / 7) * TAU; const b = (j / 2) * Math.PI * 0.5; const r = size * 0.15 * Math.cos(b); return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + size * (0.10 + 0.13 * Math.sin(b)), i / 9, strip(1, 0.5), 0.7 + 0.35 * (j / 2)]; }, tint, true);
}

// A frame round an opening w by h, flat on the plane z = 0 and proud along +z.
export function frame(w, h, kind, leafy = true) {
  const { bands, swell, step, tone = '#FFFFFF', grow = 1 } = FRAMES[kind];
  const out = sheet();
  const far = wide(kind);
  const plainTint = new THREE.Color(tone);
  for (const band of bands) {
    const tint = new THREE.Color(band.tone ?? tone);
    const last = band.at.length - 1;
    const shade = (j) => 0.72 + 0.34 * Math.sin(((j + 0.35) / (last + 0.7)) * Math.PI);      // dark where one band meets the next
    if (kind === 'round') {
      out.grid(33, last + 1, (i, j) => {
        const a = (i / 32) * TAU;
        const [o, p] = band.at[j].map((v) => v * grow);
        return [Math.cos(a) * (w / 2 + o), Math.sin(a) * (w / 2 + o), p, (a * (w / 2 + o)) / PER, strip(band.row, j / last), shade(j)];
      }, tint);
      continue;
    }
    for (let side = 0; side < 4; side += 1) {
      const long = (side % 2 ? h : w) / 2;
      const deep = (side % 2 ? w : h) / 2;
      const n = Math.max(1, 2 * Math.round(long / step));
      const turn = (side * Math.PI) / 2;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      out.grid(n + 1, last + 1, (i, j) => {
        const t = (i / n) * 2 - 1;
        const [o, p] = band.at[j].map((v) => v * grow);
        // Carved shells at the corners and the middles swell the outer mouldings, up and out.
        const e = 1 - Math.abs(t);
        const lift = swell * (o / far) ** 1.5 * (Math.exp(-(((e * long) / 0.16) ** 2)) + 0.9 * Math.exp(-(((t * long) / 0.20) ** 2)) - 0.22 * Math.sin(e * Math.PI) ** 2);
        const x = t * (long + o + (Math.abs(t) > 0.999 ? lift : 0));
        const y = deep + o + lift;
        const up = p === 0 ? 0 : p + lift * 0.35;
        return [x * c + y * s, y * c - x * s, up, (t * long) / PER, strip(band.row, j / last), shade(j)];
      }, tint, true);
    }
  }
  if (swell && leafy) {
    const size = 0.17 * grow * (kind === 'grand' ? 1.25 : 1);
    const mid = far * 0.60;
    const z = 0.050 * grow;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) spray(out, sx * (w / 2 + mid * 0.55), sy * (h / 2 + mid * 0.55), z, Math.atan2(sy, sx), size, plainTint, 1.45, 5);
    for (const sy of [-1, 1]) spray(out, 0, sy * (h / 2 + mid), z, (sy * Math.PI) / 2, size * 0.85, plainTint, 1.2, 3);
    for (const sx of [-1, 1]) spray(out, sx * (w / 2 + mid), 0, z, sx > 0 ? 0 : Math.PI, size * 0.85, plainTint, 1.2, 3);
  }
  return out.make();
}

// Pieces that carry a tint, joined into one mesh.
export function joined(parent, pieces, material) {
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
