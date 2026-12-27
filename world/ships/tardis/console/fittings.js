// What the console's controls are made of, and the salvage that has gathered between them. Each is drawn
// standing on y = 0 in its panel's own measure; 'f' takes the metal and the rest, 'g' the clear glass.
import { M, TAU, hash, look, lit, jewel, ribbed, solid, forge, rect, circle, rounded, inset } from './forge.js';
import { FIT } from './layout.js';
import * as faces from './faces.js';

// Clear glass: 'veil' how much of itself is seen face on, 'rim' how its edge burns.
export const clear = (color = '#D8F4EC', veil = 0.03, rim = 0.12) => ({ ...look(color, veil, 0.9, 0), own: rim });
const BULB = clear('#FFE6C0', 0.02, 0.05);

///////////////
// The small fittings
///////////////

const shape = (draw) => { const f = forge(); draw(f); return f.geometry(); };
// What moves of each, made once and set by the dozen; white parts take the colour each is given.
export const shapes = () => ({
  bat: shape((f) => { f.turned([[0.0042, -0.002, M.chrome], [0.0032, 0.012, M.chrome], [0.0046, 0.024, M.chrome], [0.0052, 0.0245, M.tint], [0.0068, 0.036, M.tint], [0.0064, 0.0415, M.tint], [0.004, 0.045, M.tint], [0, 0.046, M.tint]], M.chrome, 12); }),
  cap: shape((f) => { const j = jewel('#FFFFFF'); f.turned([[0.0118, 0, M.black], [0.0118, 0.004, j], [0.0114, 0.0088, j], [0.0098, 0.0115, j], [0.006, 0.0131, j], [0, 0.0136, j]], j, 22); }),
  knob: shape((f) => {
    const N = 48;
    const flute = (r, k) => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU; const w = r - k * (0.5 + 0.5 * Math.cos(a * 12)) ** 3; return [w * Math.sin(a), w * Math.cos(a)]; });
    f.plate(circle(0.0225, 32), 0.0005, 0.005, M.black, { bevel: 0.0015 });
    f.plate(flute(0.0182, 0.0016), 0.004, 0.026, M.black, { bevel: 0.002 });
    f.turned([[0.0118, 0.0258, M.brass], [0.0116, 0.0272, M.gilt], [0.0095, 0.0276, M.brass], [0.0088, 0.0268, M.dull], [0, 0.0272, M.brass]], M.brass, 24);
    f.at(0, 0.0262, -0.0148, null, 1, () => f.plate(rect(0.0022, 0.0062, 0.0008, 1), 0, 0.0008, M.ivory, { bevel: 0.0002 }));
    f.at(0, 0.0052, -0.0204, null, 1, () => f.plate(rounded([[0, -0.0052], [0.003, 0.0022], [-0.003, 0.0022]], 0.0004, 1), 0, 0.0008, M.ivory, { bevel: 0.0002 }));
  }),
  rocker: shape((f) => {
    const line = [[-0.0145, 0.002], [-0.0138, 0.0112], [-0.007, 0.0088], [0, 0.0078], [0.007, 0.0088], [0.0138, 0.0112], [0.0145, 0.002]];
    const w = 0.0082;
    for (let i = 0; i < line.length - 1; i += 1) { const [[a, y0], [b, y1]] = [line[i], line[i + 1]]; f.quad([-w, y1, b], [w, y1, b], [w, y0, a], [-w, y0, a], M.tint, i === 0 || i === 5 ? 0.7 : 1); }
    for (const s of [-1, 1]) for (let i = 0; i < line.length - 1; i += 1) { const [[a, y0], [b, y1]] = [line[i], line[i + 1]]; const q = [[s * w, 0, a], [s * w, 0, b], [s * w, y1, b], [s * w, y0, a]]; f.quad(...(s < 0 ? q : q.reverse()), M.tint, 0.6); }
    f.at(0, 0.0106, 0.0106, [-0.33, 0, 0], 1, () => f.ball(0.0021, M.ivory, 8, { low: 0, tall: 0.4 }));
    f.at(0, 0.0106, -0.0106, [0.33, 0, 0], 1, () => f.plate(rect(0.0062, 0.0012, 0.0004, 1), 0, 0.0006, M.ivory, { bevel: 0.0001 }));
  }),
  needle: shape((f) => {
    f.plate([[-0.0008, -0.034], [0.0008, -0.034], [0.0016, 0], [0.0024, 0.011], [-0.0024, 0.011], [-0.0016, 0]], 0, 0.0009, look('#17110D', 0.1, 0.6), { bevel: 0.0002 });
    f.plate([[-0.001, -0.0355], [0.001, -0.0355], [0.0012, -0.024], [-0.0012, -0.024]], 0.0002, 0.0012, M.red, { bevel: 0.0002 });
    f.turned([[0.0042, 0, M.brass], [0.0042, 0.0018, M.brass], [0.002, 0.0028, M.gilt], [0, 0.003, M.gilt]], M.brass, 14);
  }),
  grip: shape((f) => {
    f.plate(rounded([[-0.012, -0.017], [0.012, -0.017], [0.012, 0.017], [-0.012, 0.017]], 0.004), 0.004, 0.012, M.black, { bevel: 0.002 });
    for (let i = -2; i <= 2; i += 1) f.at(i * 0.0042, 0.0115, 0, null, 1, () => f.plate(rect(0.0024, 0.028, 0.0008, 1), 0, 0.0045 - 0.0011 * Math.abs(i), M.black, { bevel: 0.0006 }));
    f.at(0, 0.0162, 0, null, 1, () => f.plate(rect(0.0009, 0.029, 0.0002, 1), 0, 0.0006, M.ivory, { bevel: 0.0001 }));
  }),
  key: shape((f) => {
    // A round key on its stem, its rim of nickel, dished for a finger; the letter is laid in it apart.
    f.turned([[0.0098, 0.0072, M.dull, 0.5], [0.0106, 0.0082, M.chrome], [0.0106, 0.0102, M.chrome], [0.0098, 0.0112, M.chrome], [0.009, 0.0108, M.chrome]], M.chrome, 20);
    f.cyl(0.003, 0.003, -0.012, 0.0075, M.steel, 6);
  }),
  jewel: shape((f) => { const j = jewel('#FFFFFF'); f.ball(0.0072, j, 14, { low: 0, tall: 0.9 }); }),
});
// What each stands in, and never moves.
export const beds = {
  toggle(f) { f.turned([[0.0118, 0, M.dull, 0.5], [0.0118, 0.0014, M.edge], [0.0105, 0.002, M.brass]], M.brass, 18); f.nut(0, 0, 0.0018, 0.0095, M.chrome, false); f.turned([[0.0062, 0.009, M.chrome], [0.0062, 0.0118, M.chrome], [0.005, 0.0126, M.chrome], [0.0036, 0.011, M.deep, 0.3]], ribbed(M.chrome, 800), 14); },
  button(f) { f.turned([[0.0182, 0, M.dull, 0.5], [0.0182, 0.0016, M.edge], [0.0168, 0.0042, M.chrome], [0.0146, 0.0052, M.chrome], [0.0128, 0.0042, M.chrome], [0.0124, 0.0004, M.deep, 0.3]], M.chrome, 28); },
  rocker(f) { f.plate(rounded([[-0.0116, -0.0192], [0.0116, -0.0192], [0.0116, 0.0192], [-0.0116, 0.0192]], 0.0025), 0, 0.0034, M.black, { bevel: 0.001 }); f.sheet(rect(0.0182, 0.0312, 0.001, 1), 0.0036, M.deep, 0.2); },
  dial(f, g, shown, r = 0.038) {
    f.turned([[r + 0.0115, 0, M.dull, 0.45], [r + 0.0115, 0.0035, M.iron], [r + 0.0085, 0.0055, M.black], [r + 0.0072, 0.0068, M.steel], [r + 0.0072, 0.0168, M.black], [r + 0.0056, 0.0198, M.iron], [r + 0.0024, 0.0208, M.black], [r + 0.0004, 0.0192, M.steel], [r, 0.0115, M.black, 0.5]], M.black, 48);
    f.disc(r + 0.0006, 0.0105, shown, { glow: 0.18, gloss: 0.4, sides: 40 });
    for (let k = 0; k < 4; k += 1) { const a = 0.785 + (k * TAU) / 4; f.screw((r + 0.0097) * Math.sin(a), (r + 0.0097) * Math.cos(a), 0.0046, 0.0022); }
    g.at(0, 0.0186, 0, null, 1, () => g.ball(r, clear('#91D3CF', 0.26, 0.07), 32, { low: 0, tall: 0.44 }));
  },
  knob(f, shown) { f.disc(0.0335, 0.0011, shown, { gloss: 0.62, sides: 36 }); f.turned([[0.0352, 0, M.dull, 0.5], [0.0352, 0.0012, M.brass], [0.0342, 0.0019, M.gilt], [0.0333, 0.0012, M.brass]], M.brass, 36); },
};

// A lever: its quadrant fixed, 'arm' what is thrown. 'length' to its ball.
export function lever(f, arm, length, color, wide = 0.021) {
  const deep = 0.046;
  f.plate(rounded([[-wide, -deep], [wide, -deep], [wide, deep], [-wide, deep]], 0.006), 0, 0.006, M.bronze, { bevel: 0.0018, edge: M.edge });
  for (const s of [-1, 1]) for (const z of [-0.036, 0.036]) f.screw(s * (wide - 0.007), z, 0.006, 0.0038);
  // Two cheeks cut to an arc, notched along their brow, and the pin between.
  const arc = Array.from({ length: 15 }, (_, i) => { const a = -1.15 + (i / 14) * 2.3; return [Math.sin(a) * 0.034, Math.cos(a) * 0.034]; });
  for (const s of [-1, 1]) f.at(s * 0.0095, 0.006, 0, [0, 0, Math.PI / 2], 1, () => f.plate([[0, 0.034], [0, -0.034], ...arc.map(([z, y]) => [y + 0.004, z])], -0.0016, 0.0016, M.brass, { bevel: 0.0007, edge: M.gilt }));
  for (const s of [-1, 1]) f.at(s * 0.0095, 0.006, 0, [0, 0, Math.PI / 2], 1, () => f.at(0, -0.0017, 0, [Math.PI, 0, 0], 1, () => f.sheet([[0, 0.034], [0, -0.034], ...arc.map(([z, y]) => [y + 0.004, z])], 0, M.brass, 0.7)));
  for (let i = 0; i < 9; i += 1) { const a = -0.95 + (i / 8) * 1.9; f.at(0, 0.01 + Math.cos(a) * 0.0345, Math.sin(a) * 0.0345, [a, 0, 0], 1, () => { for (const s of [-1, 1]) f.at(s * 0.0095, 0, 0, null, 1, () => f.plate(rect(0.0036, 0.0022, 0.0004, 1), 0, 0.0016, M.gilt, { bevel: 0.0003 })); }); }
  f.at(0, 0.024, 0, [0, 0, Math.PI / 2], 1, () => { f.cyl(0.0042, 0.0042, -0.0155, 0.0155, M.steel, 12, 0.001); });
  arm.turned([[0.0058, 0.0, M.steel], [0.0052, 0.03, M.steel], [0.0062, 0.0325, M.brass], [0.0062, 0.037, M.brass], [0.0046, 0.04, M.steel], [0.0038, length * 0.62, M.steel], [0.0056, length - 0.034, M.steel], [0.0092, length - 0.031, M.brass], [0.0092, length - 0.026, M.brass], [0.007, length - 0.024, color]], M.steel, 14);
  arm.at(0, length, 0, null, 1, () => arm.turned([[0.0072, -0.0245, color], [0.0085, -0.019, color], [0.0175, -0.0125, color], [0.0218, -0.003, color], [0.0212, 0.006, color], [0.0162, 0.0145, color], [0.0085, 0.0192, color], [0.0045, 0.0196, M.brass], [0, 0.0202, M.brass]], color, 24, { soft: 1 }));
  arm.at(0, 0, 0, [0, 0, Math.PI / 2], 1, () => arm.cyl(0.0092, 0.0092, -0.0062, 0.0062, M.steel, 18, 0.001));
}

// The pointed brass clip or cup a loose thing is held by.
const cradle = (f, r) => { f.turned([[r + 0.0075, 0, M.dull, 0.45], [r + 0.0078, 0.0022, M.edge], [r + 0.0045, 0.0052, M.brass], [r + 0.0016, 0.0078, M.gilt], [r + 0.0002, 0.0072, M.brass], [r - 0.0004, 0.002, M.deep, 0.4]], M.brass, 36); for (let k = 0; k < 4; k += 1) { const a = k * (TAU / 4) + 0.4; f.at(Math.sin(a) * (r + 0.002), 0.0066, Math.cos(a) * (r + 0.002), [0, a, 0], 1, () => f.at(0, 0, 0, [-0.35, 0, 0], 1, () => f.plate(rect(0.006, 0.003, 0.001, 1), -0.002, 0.007, M.brass, { bevel: 0.001 }))); } };

///////////////
// The salvage
///////////////

// Paperweights: a dome of solid glass in a clawed brass cup.
const weight = (color, pattern) => ({ r: 0.036, draw(f, g, seed, book, r = 0.031) { cradle(f, r); f.at(0, 0.001, 0, null, 1, () => f.ball(r, solid(color, pattern, seed, r * FIT), 30, { low: 0, steps: 8 })); } });
const wires = [M.red, M.yellow, M.blue, M.green, M.cloth, M.thread];
// Blackened bell covers with a rolled lip and a single slotted stud.
const cover = (r) => ({ r, draw(f) {
  const cap = look('#505150', 0.32, 0.72);
  f.turned([[r, 0, M.black], [r, 0.005, M.black], [r - 0.002, 0.007, M.steel],
    [r - 0.003, 0.01, cap], [r - 0.005, 0.011, M.iron]], cap, 32);
  f.at(0, 0.011, 0, null, 1, () => f.ball(r - 0.005, cap, 32, { low: 0, tall: 0.82 }));
  const top = 0.011 + (r - 0.005) * 0.82;
  f.cyl(0.012, 0.01, top - 0.002, top + 0.003, M.black, 16, 0.001);
  f.screw(0, 0, top + 0.003, 0.007, M.steel);
} });

// Two sockets close together on the glass with the slack looping over the panel.
const flex = (side) => ({ r: 0.043, draw(f, g, seed) {
  const height = 0.109 + 0.046 * seed;
  for (const s of [-1, 1]) f.at(0, 0, s * 0.02, null, 1, () => {
    f.turned([[0.02, 0], [0.019, 0.007], [0.016, 0.01, M.steel], [0.016, 0.023],
      [0.014, 0.025, M.iron], [0.012, 0.032], [0.012, 0.044, ribbed(M.rubber, 300)]], M.black, 18);
  });
  // The right-hand run bows toward the rim clear of the globe. The other
  // doubles back toward the hub, leaving room to turn the knob below it.
  const reach = 0.081 + 0.021 * seed;
  const loop = side < 0 ? [
    [0, 0.034, -0.02], [0, 0.084, -0.024], [0.033, height, -0.072],
    [reach * 0.8, height - 0.014, -0.056], [reach, 0.113, 0.034], [reach, 0.066, 0.132],
    [0.076, 0.035, 0.149], [0.024, 0.044, 0.126], [0, 0.063, 0.065], [0, 0.034, 0.02],
  ] : [
    [0, 0.034, -0.02], [-0.023, height, -0.046], [0.044, height + 0.03, -0.155],
    [0.167, height, -0.132], [0.182, 0.078, -0.061], [0.124, 0.07, 0.012],
    [0.04, 0.068, 0.044], [0, 0.052, 0.032], [0, 0.034, 0.02],
  ];
  f.pipe(loop.map(([x, y, z]) => [side * x, y, z]), 0.011, look('#1B1E1F', 0.05, 0.53), { sides: 10, segs: 54 });
  // Thinner insulated leads sag beneath the heavy loop.
  for (const s of [-1, 1]) {
    const bow = 0.065 + hash(seed + s) * 0.061;
    f.pipe([[0, 0.029, -0.02], [-side * 0.026, 0.055, -0.056],
      [side * 0.016, 0.088, -bow], [side * reach * 0.74, 0.085, -bow * 0.9],
      [side * (reach + 0.009 * s), 0.095, -0.041], [side * reach * 0.59, 0.088, 0.024 + s * 0.03],
      [side * 0.036, 0.061, 0.02], [0, 0.02, 0.02]], 0.0034, M.rubber, { sides: 6, segs: 40 });
  }
} });

export const SALVAGE = {
  bell: cover(0.069), cap: cover(0.056),
  leftFlex: flex(-1), rightFlex: flex(1),
  globe: { r: 0.05, draw(f, g, seed) {
    f.turned([[0.038, 0], [0.039, 0.005], [0.036, 0.01, M.iron], [0.034, 0.013, M.steel],
      [0.032, 0.014], [0.029, 0.008]], M.black, 28);
    f.at(0, 0.048, 0, null, 1, () => f.ball(0.048, solid('#D6FF39', 6, seed, 0.048 * FIT), 32));
  } },
  cord: { r: 0.081, draw(f) {
    const wire = look('#FFF9DB', 0.04, 0.62);
    const half = 0.098;
    for (const s of [-1, 1]) f.at(s * half, 0, 0, null, 1, () => {
      f.turned([[0.023, 0], [0.024, 0.009, M.iron], [0.022, 0.012], [0.02, 0.025],
        [0.019, 0.028, M.steel], [0.009, 0.029], [0.007, 0.038, M.iron]], M.black, 18);
    });
    // The turns bunch up at the ends of the stretched lead.
    const turns = Array.from({ length: 145 }, (_, i) => {
      const u = i / 144, a = u * 9 * TAU, arch = Math.sin(u * Math.PI);
      const r = 0.031 * Math.min(1, arch * 5);
      return [-half * Math.cos(u * Math.PI), 0.036 + 0.039 * arch + r * Math.sin(a), r * Math.cos(a) + 0.009 * arch];
    });
    f.pipe(turns, 0.0039, wire, { sides: 7, segs: 160 });
  } },
  flowers: weight('#1E6A50', 1), bubbles: weight('#4FD890', 0), threads: weight('#274B9A', 2), stars: weight('#101830', 3), petal: weight('#1C5A44', 4), smoke: weight('#C87A2C', 5), sea: weight('#2C8FA8', 0),
  // A brass tap off some other plumbing, with its crossed handle.
  tap: { r: 0.034, draw(f) {
    f.turned([[0.02, 0, M.dull, 0.5], [0.02, 0.003, M.edge], [0.011, 0.006, M.brass], [0.0105, 0.03, M.brass], [0.0145, 0.034, M.gilt], [0.0145, 0.04, M.brass], [0.009, 0.044, M.brass], [0.0065, 0.052, M.steel], [0.0065, 0.056, M.brass]], M.brass, 22);
    f.pipe([[0, 0.026, 0.004], [0, 0.03, 0.02], [0, 0.028, 0.034], [0, 0.017, 0.038]], (u) => 0.0072 + 0.0016 * u ** 4, M.brass, { sides: 12, segs: 16 });
    for (let k = 0; k < 4; k += 1) { const a = 0.4 + k * (TAU / 4); f.pipe([[0, 0.057, 0], [Math.sin(a) * 0.018, 0.057, Math.cos(a) * 0.018]], (u) => 0.0032 + 0.0012 * u, M.brass, { sides: 8, segs: 3 }); f.at(Math.sin(a) * 0.0195, 0.057, Math.cos(a) * 0.0195, null, 1, () => f.ball(0.0052, M.gilt, 12)); }
    f.at(0, 0.0565, 0, null, 1, () => f.turned([[0.008, -0.003, M.brass], [0.008, 0.002, M.gilt], [0.0065, 0.0032, M.red], [0, 0.0036, M.red]], M.red, 18));
  } },
  compass: { r: 0.036, draw(f, g, seed, book) {
    f.turned([[0.031, 0, M.dull, 0.5], [0.0335, 0.004, M.brass], [0.0335, 0.012, ribbed(M.brass, 0)], [0.031, 0.0155, M.gilt], [0.0278, 0.0155, M.brass], [0.0274, 0.009, M.dull, 0.5]], M.brass, 40);
    f.disc(0.0276, 0.0085, faces.compass(book), { glow: 0.35, gloss: 0.4 });
    f.at(0, 0.011, 0, [0, seed * 6, 0], 1, () => { f.plate([[0, -0.022], [0.0028, 0], [0, 0.0008], [-0.0028, 0]], 0, 0.0006, M.red, { bevel: 0.0001 }); f.plate([[0, 0.022], [-0.0028, 0], [0, -0.0008], [0.0028, 0]], 0, 0.0006, M.steel, { bevel: 0.0001 }); f.ball(0.0022, M.gilt, 8); });
    g.turned([[0.028, 0.0145, clear()], [0.014, 0.0166, clear()], [0, 0.0172, clear()]], null, 28, { soft: 3 });
    f.at(0, 0.006, 0.0385, [Math.PI / 2, 0, 0], 1, () => f.ring(0.0055, 0.0012, M.brass, 16, 6));
  } },
  // A pocket watch lying open, its chain run off over the glass.
  watch: { r: 0.034, draw(f, g, seed, book) {
    f.at(0, 0.002, 0, [0.1, seed, 0], 1, () => {
      f.turned([[0.018, 0, M.gilt, 0.5], [0.026, 0.003, M.gilt], [0.0278, 0.007, M.gilt], [0.026, 0.0105, M.gilt], [0.0242, 0.0105, M.brass], [0.024, 0.008, M.dull, 0.6]], M.gilt, 36);
      f.disc(0.0242, 0.0078, faces.watch(book), { glow: 0.35, gloss: 0.5 });
      g.turned([[0.0245, 0.0102, clear()], [0.012, 0.0124, clear()], [0, 0.013, clear()]], null, 24, { soft: 3 });
      f.at(0, 0.0055, -0.03, [-Math.PI / 2, 0, 0], 1, () => f.turned([[0.004, 0, M.gilt], [0.004, 0.004, ribbed(M.gilt, 0)], [0.0056, 0.005, M.gilt], [0.0056, 0.009, M.gilt], [0, 0.0098, M.gilt]], M.gilt, 14));
      f.at(0, 0.0055, -0.038, null, 1, () => f.ring(0.0062, 0.0011, M.gilt, 16, 6));
      for (let k = 0; k < 11; k += 1) f.at(0.006 * Math.sin(k * 0.8) + 0.002 * k, 0.0028, -0.046 - 0.0052 * k * (k < 5 ? 1 : 0.55), [k % 2 ? Math.PI / 2 : 0, k * 0.7, 0], 1, () => f.ring(0.0032, 0.0009, M.gilt, 10, 5));
    });
  } },
  // A thermionic valve in its socket, its heater alight.
  valve: { r: 0.023, draw(f, g, seed) {
    f.turned([[0.0205, 0, M.black, 0.5], [0.0205, 0.004, M.black], [0.0158, 0.006, M.black], [0.0154, 0.017, M.black], [0.014, 0.0185, M.steel]], M.black, 24);
    const e = BULB;
    g.turned([[0.0135, 0.018, e], [0.0146, 0.03, e], [0.0146, 0.052, e], [0.012, 0.061, e], [0.0062, 0.067, e], [0.0026, 0.071, e], [0, 0.0735, e]], null, 20, { soft: 3 });
    f.at(0, 0.02, 0, [0, seed * 3, 0], 1, () => {
      f.turned([[0.0098, 0.004, M.steel, 0.5], [0.0098, 0.03, M.steel, 0.7], [0.0088, 0.0302, M.steel], [0.0088, 0.006, M.deep, 0.3]], M.steel, 12, { from: 0.4, to: 5.6 });
      f.pipe([[0, 0.002, 0], [0, 0.031, 0]], 0.002, lit('#FF8A30', 2.2), { sides: 8 });
      f.coil([0, 0.004, 0], [0, 0.03, 0], 7, 0.0058, 0.0005, M.steel, { sides: 4, per: 9 });
      f.cyl(0.0112, 0.0112, 0.0305, 0.0316, look('#CFC8B8', 0, 0.5), 16);
      f.cyl(0.0105, 0.009, 0.04, 0.0402, M.chrome, 14);
    });
  } },
  // A transformer: two bakelite cheeks and a bobbin of copper wire between.
  bobbin: { r: 0.036, draw(f, g, seed) {
    f.at(0, 0.017, 0, [0, seed * 3, Math.PI / 2], 1, () => {
      for (const s of [-1, 1]) f.at(0, s * 0.022, 0, null, 1, () => f.cyl(0.0172, 0.0172, -0.0018, 0.0018, M.black, 28, 0.0008));
      f.turned([[0.0145, -0.02], [0.0145, 0.02]], ribbed(seed > 0.5 ? M.copper : M.cloth, 640), 28);
      f.cyl(0.004, 0.004, -0.034, 0.034, M.steel, 10, 0.001);
      f.at(0, 0.028, 0, null, 1, () => f.nut(0, 0, -0.004, 0.0075, M.brass, false));
    });
    for (const s of [-1, 1]) f.pipe([[s * 0.01, 0.026, 0.01], [s * 0.016, 0.018, 0.024], [s * 0.012, 0.004, 0.034], [s * 0.02, 0.0024, 0.045]], 0.0014, M.copper, { sides: 6, segs: 14 });
  } },
  // A block of terminals, each with a lead of its own colour screwed down.
  terminals: { r: 0.042, draw(f, g, seed, book) {
    f.at(0, 0, 0, [0, (seed - 0.5) * 0.7, 0], 1, () => {
      f.plate(rect(0.07, 0.026, 0.003), 0, 0.012, M.black, { bevel: 0.0015 });
      for (let k = 0; k < 5; k += 1) {
        const x = (k - 2) * 0.0132;
        f.at(x, 0.012, 0, null, 1, () => { f.turned([[0.0052, 0, M.brass], [0.0052, 0.003, ribbed(M.brass, 0)], [0.0044, 0.0042, M.gilt], [0.0026, 0.0044, M.brass], [0.0026, 0.009, M.brass], [0.0046, 0.0098, M.gilt], [0.0046, 0.0142, M.brass], [0, 0.015, M.gilt]], M.brass, 14); });
        f.pipe([[x, 0.0168, 0.001], [x + 0.002, 0.017, 0.012], [x + (k - 2) * 0.002, 0.009, 0.026], [x + (k - 2) * 0.005, 0.0032, 0.042]], 0.0019, wires[(k + Math.floor(seed * 6)) % 6], { sides: 7, segs: 14 });
      }
    });
  } },
  // Glass fuses in their clips.
  fuses: { r: 0.038, draw(f, g, seed) {
    f.at(0, 0, 0, [0, seed * 2, 0], 1, () => {
      f.plate(rect(0.062, 0.05, 0.004), 0, 0.005, M.wood, { bevel: 0.002 });
      for (let k = 0; k < 4; k += 1) {
        const z = (k - 1.5) * 0.0112;
        for (const s of [-1, 1]) { f.at(s * 0.02, 0.005, z, null, 1, () => { f.plate(rect(0.007, 0.0085, 0.001, 1), 0, 0.0035, M.brass, { bevel: 0.0008 }); }); f.at(s * 0.019, 0.0115, z, [0, 0, Math.PI / 2], 1, () => f.cyl(0.0036, 0.0036, -0.0045, 0.0045, M.chrome, 12, 0.0006)); }
        g.at(0, 0.0115, z, [0, 0, Math.PI / 2], 1, () => g.turned([[0.0033, -0.0145], [0.0033, 0.0145]], clear('#E0F4FF', 0.05, 0.3), 12));
        f.pipe([[-0.0145, 0.0115, z], [0.0145, 0.0115, z]], k === 2 ? 0.0008 : 0.00045, k === 2 ? lit('#FFB050', 1.6) : M.steel, { sides: 4 });
      }
    });
  } },
  // A printed board with its chips, its cans and its resistors.
  board: { r: 0.046, draw(f, g, seed, book) {
    f.at(0, 0, 0, [0, (seed - 0.5) * 1.6, 0], 1, () => {
      const pic = faces.circuit(book, Math.floor(seed * 3));
      for (const x of [-0.035, 0.035]) for (const z of [-0.025, 0.025]) f.at(x, 0, z, null, 1, () => { f.cyl(0.0032, 0.0032, 0, 0.007, M.brass, 8); });
      f.plate(rect(0.08, 0.06, 0.002, 1), 0.006, 0.0078, M.board, { bevel: 0.0003 });
      f.picture(0.079, 0.059, 0.0079, pic, { gloss: 0.6, glow: 0.1 });
      for (const [x, z, w] of [[-0.012, -0.012, 0.024], [0.016, 0.012, 0.018]]) f.at(x, 0.008, z, null, 1, () => { f.plate(rect(w, 0.01, 0.001, 1), 0.001, 0.0052, M.black, { bevel: 0.0007 }); for (let k = 0; k < 6; k += 1) for (const s of [-1, 1]) f.at((k - 2.5) * (w / 6.4), 0, s * 0.0062, null, 1, () => f.block(0.0013, 0.0026, 0.0026, M.chrome, { r: 0.0002, bevel: 0.0003 })); });
      for (const [x, z, r, m] of [[0.026, -0.014, 0.0062, M.blue], [-0.029, 0.014, 0.0048, M.oxblood], [-0.017, 0.017, 0.0048, M.blue]]) f.at(x, 0.008, z, null, 1, () => f.turned([[r, 0, m], [r, 0.0125, m], [r * 0.94, 0.0138, M.chrome], [0, 0.0136, M.chrome]], m, 16));
      for (let k = 0; k < 4; k += 1) f.at(-0.03 + k * 0.0085, 0.0112, -0.022, [Math.PI / 2, 0, 0], 1, () => { f.turned([[0.0005, -0.0065, M.chrome], [0.0023, -0.004, M.pale], [0.0021, -0.0015, [M.red, M.yellow, M.blue, M.black][k]], [0.0021, 0, M.pale], [0.0021, 0.0014, [M.yellow, M.black, M.red, M.green][k]], [0.0023, 0.004, M.pale], [0.0005, 0.0065, M.chrome]], M.pale, 10); });
      f.at(0.006, 0.0085, -0.02, null, 1, () => f.ball(0.0034, jewel('#FF5A30'), 12, { low: 0 }));
    });
  } },
  // Two brass wheels in mesh, and the pinion that would drive them.
  gears: { r: 0.042, draw(f, g, seed) {
    const wheel = (n, r, y, m) => { const p = []; for (let k = 0; k < n; k += 1) for (const [u, d] of [[0.02, 0], [0.3, 0.0034], [0.52, 0.0034], [0.8, 0]]) { const a = ((k + u) / n) * TAU; p.push([(r + d) * Math.sin(a), (r + d) * Math.cos(a)]); } f.plate(p, y, y + 0.0045, m, { bevel: 0.0005, edge: M.gilt }); f.at(0, y + 0.0045, 0, null, 1, () => f.turned([[r * 0.82, 0.0001, M.dull, 0.6], [r * 0.8, 0.0009, M.gilt], [r * 0.72, 0.001, M.brass], [r * 0.7, 0.0002, M.deep, 0.5], [r * 0.34, 0.0002, M.deep, 0.5], [r * 0.32, 0.002, M.gilt], [r * 0.14, 0.0022, M.brass], [r * 0.14, 0.006, M.steel], [0, 0.0066, M.steel]], M.brass, 26)); for (let k = 0; k < 5; k += 1) f.at(0, y + 0.0045, 0, [0, (k / 5) * TAU, 0], 1, () => f.at(0, 0, r * 0.52, null, 1, () => f.block(r * 0.1, 0.0011, r * 0.42, M.brass, { r: 0.0004, bevel: 0.0003 }))); };
    f.at(-0.012, 0, 0.004, [0, seed * 3, 0], 1, () => wheel(26, 0.025, 0.002, M.brass));
    f.at(0.0235, 0, -0.008, [0, seed * 5, 0], 1, () => wheel(14, 0.0125, 0.002, M.copper));
  } },
  // A little brass bell for the counter, waiting to be struck.
  chime: { r: 0.034, draw(f) {
    f.turned([[0.0315, 0, M.dark, 0.5], [0.0315, 0.005, M.dark], [0.029, 0.0075, M.dark], [0.006, 0.0078, M.dark, 0.6]], M.dark, 36);
    f.turned([[0.0285, 0.0115, M.brass, 0.5], [0.0295, 0.013, M.gilt], [0.0285, 0.019, M.gilt], [0.0245, 0.0265, M.gilt], [0.0165, 0.032, M.gilt], [0.006, 0.0343, M.gilt], [0.005, 0.036, M.steel], [0.0042, 0.04, M.chrome], [0.0062, 0.0415, M.chrome], [0.0058, 0.0445, M.chrome], [0, 0.0455, M.chrome]], M.gilt, 40);
  } },
  // A spirit level's vial in a brass bar.
  level: { r: 0.04, draw(f, g, seed) {
    f.at(0, 0, 0, [0, seed * 3, 0], 1, () => {
      for (const s of [-1, 1]) f.at(0, 0, s * 0.0095, null, 1, () => f.plate(rect(0.072, 0.0048, 0.0015, 1), 0, 0.0135, M.brass, { bevel: 0.0012, edge: M.gilt }));
      for (const s of [-1, 1]) f.at(s * 0.031, 0, 0, null, 1, () => { f.plate(rect(0.01, 0.0142, 0.001, 1), 0, 0.0128, M.brass, { bevel: 0.0008 }); f.screw(0, 0, 0.0128, 0.0034); });
      f.at(0, 0.0072, 0, [0, 0, Math.PI / 2], 1, () => f.turned([[0.0058, -0.026], [0.0058, 0.026]], solid('#B8F03A', 5, 0.3, 0.0046), 16));
      f.at(0.004, 0.0118, 0, [0, 0, Math.PI / 2], 1, () => f.ball(0.0026, look('#F4FFD8', 0, 0.95), 12, { tall: 2.6 }));
      for (const x of [-0.008, 0.016]) f.at(x, 0.0072, 0, [0, 0, Math.PI / 2], 1, () => f.ring(0.0061, 0.0004, M.black, 16, 4));
    });
  } },
  // Rough quartz grown out of its own rock, lit from below.
  quartz: { r: 0.034, draw(f, g, seed) {
    for (let k = 0; k < 9; k += 1) {
      const a = k * 2.4 + seed * 6;
      const d = k ? 0.006 + 0.0145 * hash(k + seed) : 0;
      const [r, h] = [0.0046 + 0.0042 * hash(k * 3 + seed), (k ? 0.02 : 0.05) + 0.02 * hash(k * 7 + seed)];
      f.at(d * Math.sin(a), 0, d * Math.cos(a), [Math.cos(a) * d * 26, k, -Math.sin(a) * d * 26], 1, () => {
        const tone = solid(k % 3 ? '#BFF4E0' : '#F0D8FF', 5, hash(k * 9 + seed), 0.011);
        for (let q = 0; q < 6; q += 1) { const [u, v] = [q / 6, (q + 1) / 6].map((x) => x * TAU); const [p, w] = [[Math.sin(u) * r, Math.cos(u) * r], [Math.sin(v) * r, Math.cos(v) * r]]; f.quad([p[0], 0, p[1]], [w[0], 0, w[1]], [w[0], h * 0.74, w[1]], [p[0], h * 0.74, p[1]], tone); f.quad([p[0], h * 0.74, p[1]], [w[0], h * 0.74, w[1]], [0.0004, h, 0.0004], [0, h, 0], tone); }
      });
    }
    f.turned([[0.03, 0, M.deep, 0.4], [0.0265, 0.006, M.iron], [0.017, 0.0095, M.iron], [0, 0.011, M.iron]], M.iron, 13, { soft: 0.1 });
  } },
  // Marbles in a brass dish, with one steel bearing among them.
  marbles: { r: 0.036, draw(f, g, seed) {
    f.turned([[0.012, 0, M.dull, 0.5], [0.026, 0.002, M.brass], [0.0335, 0.0095, M.brass], [0.0345, 0.012, M.gilt], [0.033, 0.0122, M.gilt], [0.026, 0.0052, M.brass, 0.7], [0, 0.0036, M.brass, 0.5]], M.brass, 40);
    [[0, 0, 0.0075], [0.0165, 0.003, 0.0085], [-0.013, 0.0105, 0.008], [-0.011, -0.0125, 0.0082], [0.0065, -0.0165, 0.007], [0.0045, 0.0175, 0.0075]].forEach(([x, z, r], k) => f.at(x, 0.005 + r + (k ? 0.0015 : 0), z, [seed * 9 + k, k, 0], 1, () => f.ball(r, k === 4 ? M.chrome : solid(['#C8281E', '#2A6AD0', '#E8A020', '#38A860', '#FFFFFF', '#8A3AC0'][k], [2, 2, 4, 5, 0, 2][k], hash(k + seed), r * FIT), 18)));
  } },
  // An hourglass on its side would be no use: this one stands.
  hourglass: { r: 0.024, draw(f, g) {
    for (const y of [0, 0.058]) f.at(0, y, 0, null, 1, () => f.turned([[0.021, 0, M.dark, 0.6], [0.0225, 0.002, M.dark], [0.021, 0.0045, M.wood], [0.0165, 0.006, M.dark], [0, 0.006, M.dark]], M.dark, 26));
    for (let k = 0; k < 3; k += 1) { const a = 0.5 + (k * TAU) / 3; f.at(0.0175 * Math.sin(a), 0.005, 0.0175 * Math.cos(a), null, 1, () => f.turned([[0.0022, 0], [0.0014, 0.01], [0.0028, 0.018], [0.0014, 0.027], [0.0028, 0.036], [0.0014, 0.044], [0.0022, 0.054]], M.wood, 9, { soft: 2 })); }
    const e = clear('#E4F4F0', 0.03, 0.08);
    g.turned([[0.0118, 0.006, e], [0.0135, 0.013, e], [0.0115, 0.022, e], [0.0045, 0.0295, e], [0.0018, 0.032, e], [0.0045, 0.0345, e], [0.0115, 0.042, e], [0.0135, 0.051, e], [0.0118, 0.058, e]], e, 22, { soft: 3 });
    f.turned([[0.0108, 0.0066, look('#E8C070', 0, 0.12)], [0.0112, 0.011, look('#E8C070', 0, 0.12)], [0, 0.0205, look('#F0CC80', 0, 0.12)]], M.paper, 18);
    f.pipe([[0, 0.02, 0], [0, 0.036, 0]], 0.0005, look('#F0CC80', 0, 0.1), { sides: 4 });
    f.turned([[0.001, 0.0335, M.pale], [0.0062, 0.0375, look('#E8C070', 0, 0.12)], [0, 0.036, look('#E8C070', 0, 0.12)]], M.pale, 16);
  } },
  // A shell of stone from some shore, sawn and polished.
  ammonite: { r: 0.036, draw(f, g, seed) {
    const points = Array.from({ length: 46 }, (_, i) => { const u = i / 45; const a = u * TAU * 2.6 + seed * 6; const r = 0.0035 * Math.exp(u * 2.02); return [r * Math.sin(a), 0.004 + 0.007 * u, r * Math.cos(a)]; });
    f.pipe(points, (u) => 0.0018 + 0.0092 * u ** 1.6, ribbed(look('#B08A62', 0.05, 0.62), 150), { sides: 12, segs: 90, squash: 0.85 });
  } },
  // Two dice, and a pawn that has lost its board.
  games: { r: 0.032, draw(f, g, seed) {
    for (const [x, z, t] of [[-0.013, 0.012, 0.4], [0.009, 0.017, 1.3]]) f.at(x, 0, z, [0, t + seed, 0], 1, () => { f.block(0.0125, 0.0125, 0.0125, M.ivory, { r: 0.002, bevel: 0.0016 }); for (const [u, v] of t < 1 ? [[-1, -1], [1, 1], [0, 0], [-1, 1], [1, -1]] : [[-1, 1], [1, -1]]) f.at(u * 0.0032, 0.0125, v * 0.0032, null, 1, () => f.turned([[0.0013, 0.0001], [0, 0.0002]], M.black, 8)); for (const u of [-1, 1]) f.at(u * 0.002, 0.0063 + u * 0.002, 0.00632, [Math.PI / 2, 0, 0], 1, () => f.turned([[0.0013, 0.0001], [0, 0.0002]], M.black, 8)); });
    f.at(0.002, 0, -0.011, null, 1, () => f.turned([[0.0125, 0, M.dark, 0.6], [0.0125, 0.0032, M.dark], [0.0095, 0.006, M.dark], [0.0102, 0.0078, M.dark], [0.006, 0.0125, M.dark], [0.0042, 0.024, M.dark], [0.0078, 0.0272, M.dark], [0.0045, 0.0294, M.dark], [0.0068, 0.0335, M.dark], [0.0072, 0.0372, M.dark], [0.0052, 0.0415, M.dark], [0, 0.0433, M.dark]], M.dark, 22));
  } },
  // Coins from places that do not take them any more.
  coins: { r: 0.032, draw(f, g, seed) {
    [[0, 0, 0.0145, 5, M.gilt], [0.018, 0.012, 0.0125, 2, M.copper], [-0.015, 0.015, 0.0115, 1, M.chrome]].forEach(([x, z, r, n, m], q) => { for (let k = 0; k < n; k += 1) f.at(x + 0.0016 * (hash(k + seed + q) - 0.5), k * 0.0024, z + 0.0016 * (hash(k * 3 + seed) - 0.5), [0, k, 0], 1, () => { f.turned([[r, 0, m, 0.6], [r, 0.0021, ribbed(m, 0)], [r * 0.94, 0.0024, M.gilt], [r * 0.86, 0.002, m], [r * 0.5, 0.002, m], [r * 0.46, 0.0025, m], [q === 1 ? r * 0.2 : 0, 0.0025, m]], m, q === 2 ? 7 : 26); }); });
  } },
  // A reel of thread with its needle put through.
  reel: { r: 0.022, draw(f, g, seed) {
    f.turned([[0.0165, 0, M.pale, 0.6], [0.0165, 0.003, M.pale], [0.0125, 0.0055, M.pale], [0.0135, 0.007, look(['#8E1C14', '#1E4F8A', '#2F7A4A'][Math.floor(seed * 3)], 0, 0.3)], [0.0138, 0.026, ribbed(look(['#8E1C14', '#1E4F8A', '#2F7A4A'][Math.floor(seed * 3)], 0, 0.3), 1000)], [0.0125, 0.0275, M.pale], [0.0165, 0.03, M.pale], [0.0165, 0.033, M.pale], [0.0045, 0.0332, M.pale], [0.004, 0.028, M.deep, 0.3]], M.pale, 26);
    f.pipe([[0.0145, 0.01, 0.008], [0.004, 0.043, 0.0135]], 0.0005, M.chrome, { sides: 5 });
    f.pipe([[0.004, 0.0425, 0.0135], [0.012, 0.038, 0.019], [0.02, 0.012, 0.018], [0.03, 0.001, 0.012], [0.026, 0.0008, -0.004]], 0.0005, look(['#8E1C14', '#1E4F8A', '#2F7A4A'][Math.floor(seed * 3)], 0, 0.3), { sides: 4, segs: 20 });
  } },
  // A pressure cock with a glass sight on it.
  sight: { r: 0.03, draw(f, g, seed) {
    f.turned([[0.0235, 0, M.dull, 0.5], [0.0235, 0.003, M.edge], [0.0165, 0.006, M.brass], [0.0165, 0.012, M.brass], [0.0142, 0.014, M.gilt]], M.brass, 28);
    f.turned([[0.0098, 0.014], [0.0098, 0.018 + 0.026 * seed], [0, 0.018 + 0.026 * seed]], solid('#E0441E', 5, 0.4, 0.008), 20);
    const e = clear('#E8F4F0', 0.03, 0.08);
    g.turned([[0.0112, 0.013, e], [0.0112, 0.051, e]], e, 22);
    f.at(0, 0.05, 0, null, 1, () => f.turned([[0.0135, 0, M.brass, 0.6], [0.0145, 0.002, M.gilt], [0.0145, 0.007, ribbed(M.brass, 0)], [0.012, 0.01, M.gilt], [0.005, 0.0115, M.brass], [0.0042, 0.016, M.brass], [0.0058, 0.018, M.gilt], [0, 0.0205, M.gilt]], M.brass, 24));
    for (let k = 0; k < 3; k += 1) { const a = 0.3 + (k * TAU) / 3; f.pipe([[0.0142 * Math.sin(a), 0.012, 0.0142 * Math.cos(a)], [0.0142 * Math.sin(a), 0.052, 0.0142 * Math.cos(a)]], 0.0014, M.brass, { sides: 6 }); }
  } },
};
// Leave an open pool of light around each recessed socket.
export const SMALLS = [
  { r: 0.054, draw(f, g, seed) {
    f.turned([[0.021, 0], [0.021, 0.004], [0.019, 0.006, M.steel], [0.013, 0.007],
      [0.011, 0.006, M.iron], [0.01, 0.001, M.deep], [0, 0.001, M.deep]], M.black, 18);
    for (const s of [-1, 1]) f.screw(0.016 * s, 0, 0.006, 0.0028, M.steel);
    if (seed < 0.5) f.ball(0.01, solid('#7CF0C0', 0, seed, 0.01 * FIT), 14, { low: 0 });
  } },
];
export { inset };
