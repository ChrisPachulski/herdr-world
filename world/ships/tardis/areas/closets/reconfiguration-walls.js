// The reconfiguration room's walls, cast in the round: bronze plates standing off a dark frame, each with its own
// edge, rivets and wear, and let in among them grilles with slats one can see between, hatches on their hinges, bays
// of pipes, rings of writing in raised brass; the roundels of five kinds that light them; and the board where the
// keys of rooms that are not there any more still hang. Shade is laid into every joint as the shapes are made.
import { THREE, scatter } from './kit.js';
import { TAU, gallifreyan } from '../../kit.js';
import { showcase, block, moulded, turned, ball, swept, hoop as ringOf, plateOn, ticketOn, chance } from './showcase.js';

const X = 0, Y = 1, Z = 2;
const lathe = (points, round) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), round);
const hoop = (r, thick, sides, round) => new THREE.TorusGeometry(r, thick, sides, round);
const out = (points, round) => lathe(points, round).rotateX(Math.PI / 2);        // turned, its axis out of the wall

// A shape from corners [x, y, z, nx, ny, nz, shade] and faces, its uv its own metres moved by "off".
function made(corners, faces, off = [0, 0]) {
  const g = new THREE.BufferGeometry();
  const lay = (name, size, of) => g.setAttribute(name, new THREE.Float32BufferAttribute(corners.flatMap(of), size));
  lay('position', 3, (c) => c.slice(0, 3));
  lay('normal', 3, (c) => { const l = Math.hypot(c[3], c[4], c[5]) || 1; return [c[3] / l, c[4] / l, c[5] / l]; });
  lay('uv', 2, (c) => [c[0] + off[0] + c[2] * Math.sign(c[3]), c[1] + off[1] + c[2] * Math.sign(c[4])]);
  lay('dim', 1, (c) => [c[6]]);
  g.setIndex(faces);
  g.userData.metres = true;
  return g;
}
// A plate w by h standing d off the wall about its middle, its edge eased by b, dark at its foot where the joint is.
// "sunk" lets its face in again within a rim that wide. "few" is for seen from afar: its sides one slope each.
export function plate(w, h, d, b, off, step = 0.5, sunk = 0, few = false) {
  const [corners, faces] = [[], []];
  const quad = (a, c, e, f) => { const k = corners.length; corners.push(a, c, e, f); faces.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const [p, q] = [w / 2, h / 2];
  // Round the four sides: out of the wall, then over the eased edge.
  for (const [ax, ay, bx, by, nx, ny] of [[-p, -q, p, -q, 0, -1], [p, -q, p, q, 1, 0], [p, q, -p, q, 0, 1], [-p, q, -p, -q, -1, 0]]) {
    const inX = (v) => v - Math.sign(v) * b, inY = inX;
    if (few) quad([ax, ay, 0, nx, ny, 0.2, 0.12], [bx, by, 0, nx, ny, 0.2, 0.12], [inX(bx), inY(by), d, nx * 0.5, ny * 0.5, 1, 1.25], [inX(ax), inY(ay), d, nx * 0.5, ny * 0.5, 1, 1.25]);
    else quad([ax, ay, 0, nx, ny, 0.1, 0.12], [bx, by, 0, nx, ny, 0.1, 0.12], [bx, by, d - b, nx, ny, 0.35, 0.8], [ax, ay, d - b, nx, ny, 0.35, 0.8]);
    if (!few) quad([ax, ay, d - b, nx, ny, 0.5, 1], [bx, by, d - b, nx, ny, 0.5, 1], [inX(bx), inY(by), d, nx * 0.4, ny * 0.4, 1, 1.25], [inX(ax), inY(ay), d, nx * 0.4, ny * 0.4, 1, 1.25]);
    if (sunk) {
      const s = sunk, deep = d - 0.016;
      const at = (v, i) => v - Math.sign(v) * i;
      quad([inX(ax), inY(ay), d, 0, 0, 1, 1.05], [inX(bx), inY(by), d, 0, 0, 1, 1.05], [at(bx, s), at(by, s), d, 0, 0, 1, 1], [at(ax, s), at(ay, s), d, 0, 0, 1, 1]);
      quad([at(ax, s), at(ay, s), d, -nx, -ny, 0.6, 0.9], [at(bx, s), at(by, s), d, -nx, -ny, 0.6, 0.9], [at(bx, s + 0.012), at(by, s + 0.012), deep, -nx, -ny, 0.5, 0.3], [at(ax, s + 0.012), at(ay, s + 0.012), deep, -nx, -ny, 0.5, 0.3]);
    }
  }
  const [e, f, z] = sunk ? [p - sunk - 0.012, q - sunk - 0.012, d - 0.016] : [p - b, q - b, d];
  const [nx, ny] = [Math.max(2, Math.round(w / step)), Math.max(2, Math.round(h / step))];
  const base = corners.length;
  for (let j = 0; j <= ny; j += 1) for (let i = 0; i <= nx; i += 1) {
    const edge = i === 0 || i === nx || j === 0 || j === ny;
    corners.push([-e + (2 * e * i) / nx, -f + (2 * f * j) / ny, z, 0, 0, 1, sunk && edge ? 0.45 : 1]);
    if (i < nx && j < ny) { const k = base + j * (nx + 1) + i; faces.push(k, k + 1, k + nx + 2, k, k + nx + 2, k + nx + 1); }
  }
  return made(corners, faces, off);
}
// A rivet's head: five faces that shade as a round one.
const rivetOf = (r) => { const c = [[0, 0, r * 0.62, 0, 0, 1, 1.25]]; const f = []; for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU; c.push([Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a), Math.sin(a), 0.35, 0.6]); f.push(0, k + 1, ((k + 1) % 5) + 1); } return made(c, f); };
// From afar a flat lozenge that catches the light as the round one does.
const dotOf = (r) => made([[-r, 0, r * 0.4, -0.5, 0, 1, 0.8], [0, -r, r * 0.4, 0, -0.5, 1, 0.75], [r, 0, r * 0.4, 0.5, 0, 1, 1.1], [0, r, r * 0.4, 0, 0.5, 1, 1.25]], [0, 1, 2, 0, 2, 3]);
// A slat w long, "deep" down its slope, leaning out at its foot.
const slatOf = (w, deep, lean, few) => { const [p, y, z] = [w / 2, deep * 0.5, lean]; return made([[-p, -y, z, 0, 0.5, 1, 1.1], [p, -y, z, 0, 0.5, 1, 1.1], [p, y, 0, 0, 0.5, 1, 0.25], [-p, y, 0, 0, 0.5, 1, 0.25], [-p, -y, z, 0, -1, 0.2, 0.6], [p, -y, z, 0, -1, 0.2, 0.6], [p, -y - 0.004, z - 0.008, 0, -1, 0, 0.3], [-p, -y - 0.004, z - 0.008, 0, -1, 0, 0.3]], few ? [0, 1, 2, 0, 2, 3] : [0, 1, 2, 0, 2, 3, 5, 4, 7, 5, 7, 6]); };
// A raised ring as it is seen from afar: its crown alone, bright within and dark at its foot.
const ringFrom = (r, thick, n) => { const c = [], f = []; for (let k = 0; k <= n; k += 1) { const a = (k / n) * TAU, [x, y] = [Math.cos(a), Math.sin(a)]; c.push([x * (r - thick), y * (r - thick), thick * 0.7, -x * 0.6, -y * 0.6, 1, 0.9], [x * (r + thick), y * (r + thick), thick * 0.7, x * 0.6, y * 0.6, 1, 0.9]); if (k < n) f.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2); } return made(c, f); };
// A bar of a frame, w long, t across and d out, without the face against the wall.
const barOf = (w, t, d, few) => { const b = Math.min(t, d) * 0.3; const [p, q] = [w / 2, t / 2]; if (few) return made([[-p, -q, 0, 0, -1, 0.4, 0.45], [p, -q, 0, 0, -1, 0.4, 0.45], [p, -q + b, d, 0, -0.5, 1, 1.1], [-p, -q + b, d, 0, -0.5, 1, 1.1], [p, q - b, d, 0, 0.5, 1, 1.1], [-p, q - b, d, 0, 0.5, 1, 1.1], [p, q, 0, 0, 1, 0.4, 0.45], [-p, q, 0, 0, 1, 0.4, 0.45]], [0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5, 5, 4, 6, 5, 6, 7]); return made([[-p, -q, 0, 0, -1, 0, 0.4], [p, -q, 0, 0, -1, 0, 0.4], [p, -q, d - b, 0, -1, 0.6, 1], [-p, -q, d - b, 0, -1, 0.6, 1], [-p, -q + b, d, 0, -0.4, 1, 1.15], [p, -q + b, d, 0, -0.4, 1, 1.15], [p, q - b, d, 0, 0.4, 1, 1.15], [-p, q - b, d, 0, 0.4, 1, 1.15], [-p, q, d - b, 0, 1, 0.6, 1], [p, q, d - b, 0, 1, 0.6, 1], [p, q, 0, 0, 1, 0, 0.4], [-p, q, 0, 0, 1, 0, 0.4]], [0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4, 4, 5, 6, 4, 6, 7, 7, 6, 9, 7, 9, 8, 8, 9, 10, 8, 10, 11]); };

// Puts things on a wall: "from" its lower left corner as it is faced, "turn" how it is turned. at(u, v, w) is a
// place on it, u along it, v up it, w out of it; put() lays a shape there, spun in its own face.
export function onWall(pile, from, turn) {
  const [tx, ty] = turn;
  const base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tx, ty, 0));
  const p = new THREE.Vector3();
  const at = (u, v, w = 0) => { p.set(u, v, w).applyMatrix4(base); return [from[X] + p.x, from[Y] + p.y, from[Z] + p.z]; };
  return { at, put: (style, geometry, u, v, w = 0, spin = 0, size = 1) => pile.put(style, geometry, at(u, v, w), [tx, ty, spin], size) };
}

///////////////
// The plates
///////////////

export function panelling({ S, F, casts, plain }, walls) {
  const tones = ['#8A623C', '#75512F', '#946C44', '#6A4C34', '#7E6248', '#875A34'].map((color, k) => ({ in: F.plate, color, rough: [0.42, 0.5, 0.38, 0.55, 0.46, 0.4][k], metal: 0.55, fine: true }));
  const coarse = tones.map((tone) => ({ ...tone, fine: false }));
  const black = { in: F.plate, color: '#120B07', rough: 0.8, metal: 0.1 };
  const round = [rivetOf(0.0105), rivetOf(0.0145)], flat = [dotOf(0.0105), dotOf(0.0145)];
  for (const { from, turn, wide, high, clear = [], near = [0, 99], shallow = false, seed } of walls) {
    const place = onWall(null, from, turn).at;
    const rnd = (k) => scatter(seed * 17.3 + k * 3.71);
    const shut = (u, v, w, h) => clear.some((c) => (c.r ? Math.hypot(Math.max(0, Math.abs(u - c.at[0]) - w / 2), Math.max(0, Math.abs(v - c.at[1]) - h / 2)) < c.r : u + w / 2 > c.u0 && u - w / 2 < c.u1 && v + h / 2 > c.v0 && v - h / 2 < c.v1));
    // Columns of plates, their joints never level with the next column's.
    let u = 0, col = 0;
    while (u < wide - 0.05) {
      let w = 0.78 + 0.5 * rnd(col);
      if (wide - u - w < 0.6) w = wide - u > 1.35 ? (wide - u) / 2 : wide - u;
      let v = 0, row = 0;
      while (v < high - 0.05) {
        let h = [0.42, 1.12, 0.66, 0.9, 1.24][Math.floor(5 * rnd(col * 7 + row * 1.9 + 3))];
        if (high - v - h < 0.4) h = high - v;
        const [cu, cv] = [u + w / 2, v + h / 2];
        const k = col * 31 + row;
        if (!shut(cu, cv, w - 0.04, h - 0.04)) for (const [cast, pile] of Object.entries(casts.of(place(cu, cv)))) piece(onWall(pile, from, turn), cu, cv, w - 0.022, h - 0.022, k, rnd, cv >= near[0] && cv <= near[1], shallow, cast === 'spare');
        v += h;
        row += 1;
      }
      u += w;
      col += 1;
    }
  }
  // Whether anybody can come close to it, whether what stands on it must lie low, and whether this is its spare cast.
  function piece(wall, u, v, w, h, k, rnd, close, shallow, few) {
    const rivet = few ? flat : round;
    const strip = (long, t, d) => barOf(long, t, d, few);
    const pick = rnd(k * 1.37 + 5);
    const tone = Math.floor(rnd(k * 2.11) * tones.length);
    const off = [rnd(k + 0.3) * 7, rnd(k + 0.7) * 7];
    const deep = 0.014 + 0.016 * rnd(k * 1.9 + 2);
    const rivets = (a, b, z, size = 0) => {
      if (!close && !size) return;
      const [m, l] = [Math.max(2, Math.round(a / (plain ? 0.4 : 0.24))), Math.max(2, Math.round(b / (plain ? 0.4 : 0.24)))];
      for (let i = 0; i <= m; i += 1) for (const s of [-1, 1]) wall.put(S.bronze, rivet[size], u - a / 2 + (a * i) / m, v + (s * b) / 2, z);
      for (let i = 1; i < l; i += 1) for (const s of [-1, 1]) wall.put(S.bronze, rivet[size], u + (s * a) / 2, v - b / 2 + (b * i) / l, z);
    };
    const frame = (a, b, t, z, d, style) => { for (const s of [-1, 1]) { wall.put(style, strip(a + t, t, d), u, v + (s * b) / 2, z); wall.put(style, strip(b - t, t, d), u + (s * a) / 2, v, z, Math.PI / 2); } };
    if (pick < 0.2 && w > 0.6 && h > 0.6) {                                    // a grille: a dark box and leaning slats
      wall.put(black, plate(w - 0.02, h - 0.02, 0.004, 0.001, off, 9, 0, true), u, v);
      frame(w - 0.09, h - 0.09, 0.09, 0, 0.03, coarse[tone]);
      if (close) { const m = 4; for (let i = 0; i < m; i += 1) for (const s of [-1, 1]) wall.put(S.brass, rivet[1], u + (s * (w - 0.09)) / 2, v + ((i + 0.5) / m - 0.5) * (h - 0.09), 0.03); }
      const count = Math.round((h - 0.18) / (plain ? 0.09 : 0.058));
      const two = w > 0.95;
      for (let i = 0; i < count; i += 1) for (const s of two ? [-1, 1] : [0]) wall.put(coarse[(tone + 1) % 6], slatOf(two ? (w - 0.21) / 2 : w - 0.17, 0.05, 0.026, few), u + (s * (w - 0.15)) / 4, v - (h - 0.2) / 2 + ((i + 0.5) / count) * (h - 0.2), 0.002);
      if (two) wall.put(coarse[tone], strip(h - 0.15, 0.035, 0.032), u, v, 0, Math.PI / 2);
    } else if (pick < 0.3 && w > 0.6 && h > 0.6 && close && !shallow) {                    // a hatch on its hinges, a wheel to undo it
      wall.put(tones[tone], plate(w, h, deep, 0.007, off, 0.5, 0, few), u, v);
      const [a, b] = [w * 0.68, h * 0.7];
      frame(a, b, 0.05, deep, 0.022, S.bronze);
      wall.put(tones[(tone + 2) % 6], plate(a - 0.07, b - 0.07, 0.026, 0.009, [off[1], off[0]], 0.5, 0, few), u, v, deep);
      for (const s of [-1, 1]) { wall.put(S.brass, lathe([[0, -0.055], [0.014, -0.055], [0.014, 0.055], [0, 0.055]], few ? 5 : 8), u - a / 2, v + s * b * 0.3, deep + 0.03); wall.put(S.brass, strip(0.16, 0.036, 0.01), u - a / 2 + 0.09, v + s * b * 0.3, deep + 0.026); }
      const [x, y] = [u + a * 0.2, v];
      wall.put(S.brass, out([[0.05, 0], [0.05, 0.012], [0.02, 0.02], [0.016, 0.05], [0.026, 0.056], [0, 0.062]], few ? 8 : 14), x, y, deep + 0.026);
      wall.put(S.brass, hoop(0.088, 0.009, few ? 3 : 5, few ? 14 : 24), x, y, deep + 0.07);
      for (let i = 0; i < 3; i += 1) wall.put(S.brass, strip(0.17, 0.012, 0.008), x, y, deep + 0.066, (i * Math.PI) / 3 + rnd(k));
      rivets(w - 0.07, h - 0.07, deep);
    } else if (pick < 0.4 && h > 0.6 && w > 0.6) {                              // a bay of pipes, clipped to a sunk back
      wall.put(black, plate(w - 0.02, h - 0.02, 0.004, 0.001, off, 9, 0, true), u, v);
      frame(w - 0.06, h - 0.06, 0.06, 0, 0.034, coarse[tone]);
      const m = 4 + Math.floor(rnd(k) * 3);
      for (let i = 0; i < m; i += 1) {
        const r = shallow ? 0.013 : 0.014 + 0.017 * rnd(k * 5 + i), x = u + ((i + 0.5) / m - 0.5) * (w - 0.16);
        const style = [S.copper, S.iron, S.brass, S.bronze][Math.floor(rnd(k * 9 + i) * 4)];
        wall.put(style, new THREE.CylinderGeometry(r, r, h - 0.1, few ? 5 : 8, 1, true), x, v, 0.012 + r);
        const y = v + (rnd(k * 3 + i) - 0.5) * (h - 0.35);
        wall.put(S.brass, lathe([[r, -0.022], [r + 0.008, -0.018], [r + 0.008, 0.018], [r, 0.022]], few ? 5 : 9), x, y, 0.012 + r);
      }
      for (const s of [-0.32, 0.32]) wall.put(S.bronze, strip(w - 0.1, 0.022, shallow ? 0.036 : 0.056), u, v + s * h, 0.006);
    } else if (pick < 0.52 && w > 0.7 && h > 0.8) {                             // a ring of writing, raised
      wall.put(tones[tone], plate(w, h, deep, 0.007, off, 0.4, 0, few), u, v);
      writing(wall, u, v, Math.min(w, h) * 0.37, deep, k, plain || !close ? 0 : 1, few);
      rivets(w - 0.07, h - 0.07, deep);
    } else if (pick < 0.74) {                                                  // let in within a rim
      wall.put(tones[tone], plate(w, h, deep + 0.012, 0.008, off, 0.45, Math.min(w, h) * 0.13, few), u, v);
      if (close) for (const s of [-1, 1]) for (const q of [-1, 1]) wall.put(S.brass, rivet[1], u + s * (w / 2 - Math.min(w, h) * 0.065), v + q * (h / 2 - Math.min(w, h) * 0.065), deep + 0.012);
      if (close && !shallow && w > 0.8 && h > 0.6 && rnd(k * 4.4) > 0.55) box(wall, u, v, deep, k, rnd, few);
    } else {                                                                  // plain, riveted, now and then a strap across it
      wall.put(tones[tone], plate(w, h, deep, 0.008, off, 0.4, 0, few), u, v);
      if (h > 0.85) wall.put(coarse[(tone + 3) % 6], strip(w - 0.012, 0.075, 0.012), u, v + (rnd(k * 8) - 0.5) * h * 0.4, deep);
      rivets(w - 0.065, h - 0.065, deep);
    }
  }
  // A small box of switches and lamps, wired in.
  function box(wall, u, v, deep, k, rnd, few) {
    wall.put(S.iron, plate(0.27, 0.2, 0.05, 0.01, [0, 0], 1, 0, few), u, v, deep - 0.01);
    for (let i = 0; i < 3; i += 1) {
      wall.put(S.brass, out([[0.02, 0], [0.02, 0.006], [0.009, 0.009]], few ? 6 : 10), u - 0.075 + i * 0.075, v - 0.035, deep + 0.04);
      wall.put(S.steel, lathe([[0.0045, 0], [0.007, 0.03], [0, 0.036]], few ? 3 : 6).rotateX(rnd(k + i) > 0.5 ? 0.9 : 2.1), u - 0.075 + i * 0.075, v - 0.035, deep + 0.046);
      wall.put({ ...S.lit, color: ['#FFB25C', '#5CF0B0', '#FF5C34'][(i + k) % 3], glow: rnd(k * 6 + i) > 0.35 ? 1.5 : 0.12 }, new THREE.SphereGeometry(0.011, few ? 5 : 8, few ? 3 : 5), u - 0.075 + i * 0.075, v + 0.045, deep + 0.044);
    }
    wall.put(S.iron, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.1, 0.1, 0.02], [0.12, 0.17, 0.03], [0.06, 0.24, 0.016], [0.08, 0.36, 0.006]].map((q) => new THREE.Vector3(...q))), few ? 5 : 9, 0.0075, few ? 3 : 5), u, v, deep);
  }
  function writing(wall, u, v, r, deep, k, fine, few) {
    const many = (q) => Math.max(9, Math.round((few ? 20 : fine ? 34 : 18) * Math.sqrt(q / r)));
    const ringed = (q, thick) => (few ? ringFrom(q, thick, many(q)) : hoop(q, thick, 3, many(q)));
    const strip = (long, t, d) => barOf(long, t, d, few), rivet = few ? flat : round;
    wall.put(S.brass, ringed(r, 0.011), u, v, deep);
    wall.put(S.bronze, ringed(r * 0.9, 0.006), u, v, deep);
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * TAU + scatter(k + i) * 0.9, q = r * (0.13 + 0.15 * scatter(k * 3 + i)), o = r * 0.87 - q * (0.75 + 0.35 * scatter(k * 7 + i));
      const [x, y] = [u + Math.cos(a) * o, v + Math.sin(a) * o];
      wall.put(S.brass, ringed(q, 0.007), x, y, deep);
      if (fine) { wall.put(S.bronze, few ? ringFrom(q * 0.45, 0.005, 9) : hoop(q * 0.45, 0.005, 3, 9), x + q * 0.2, y, deep); wall.put(S.brass, rivet[1], x - q * 0.5, y + q * 0.45, deep); }
      const long = r * (0.3 + 0.3 * scatter(k * 5 + i));
      wall.put(S.brass, strip(long, 0.007, 0.007), u + Math.cos(a + 0.5) * r * 0.32, v + Math.sin(a + 0.5) * r * 0.32, deep, a + 0.5 + scatter(i + k) * 0.7);
    }
  }
}

///////////////
// The roundels
///////////////

// Five kinds: a hexagon with a rolled rim and a stepped glass; a round one with vanes about it; a barred one; a
// small one in a deep cup; and one that has gone, its glass out and its coil hanging. "lens" lays the picture of a
// lit glass on a shape.
export function roundelsOf(studs, { S, F, casts }, lens) {
  const six = (a) => 1 / Math.cos((((a % (TAU / 6)) + TAU / 6) % (TAU / 6)) - TAU / 12);
  const kit = (sides) => {
  const cast = (rows, hex) => {
    const [corners, faces] = [[], []];
    rows.forEach(([r, z, h = 0, shade = 1], i) => { for (let j = 0; j <= sides; j += 1) { const a = (j / sides) * TAU; const k = r * (1 + (six(a) - 1) * h * hex); const [pr, pz] = i ? [rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1]] : [rows[1][0] - rows[0][0], rows[1][1] - rows[0][1]]; const [qr, qz] = i < rows.length - 1 ? [rows[i + 1][0] - r, rows[i + 1][1] - z] : [pr, pz]; const [lr, lz] = [pr / (Math.hypot(pr, pz) || 1) + qr / (Math.hypot(qr, qz) || 1), pz / (Math.hypot(pr, pz) || 1) + qz / (Math.hypot(qr, qz) || 1)]; corners.push([Math.cos(a) * k, Math.sin(a) * k, z, -Math.cos(a) * lz, -Math.sin(a) * lz, lr, shade]); } });
    for (let i = 0; i < rows.length - 1; i += 1) for (let j = 0; j < sides; j += 1) { const a = i * (sides + 1) + j, b = a + sides + 1; faces.push(a, a + 1, b + 1, a, b + 1, b); }
    return made(corners, faces);
  };
  // From the glass outward, so each face looks out of the wall.
  const cup = [[0.51, 0.02, 0, 0.3], [0.56, 0.16, 0, 0.9], [0.6, 0.2, 0, 1.3], [0.64, 0.19, 0, 1.2]];
  const shells = {
    hex: cast([...cup, [0.7, 0.15, 0.6, 0.8], [0.84, 0.13, 1, 0.9], [0.9, 0.175, 1, 1.25], [0.96, 0.13, 1, 1], [0.98, 0, 1, 0.2]], 1),
    round: cast([...cup, [0.68, 0.14, 0, 0.6], [0.93, 0.08, 0, 0.7], [0.95, 0.13, 0, 1.2], [1.02, 0.13, 0, 1.2], [1.04, 0, 0, 0.2]], 0),
    deep: cast([[0.5, -0.02, 0, 0.2], [0.58, 0.22, 0, 0.7], [0.64, 0.3, 0, 1.3], [0.72, 0.28, 0, 1.2], [0.8, 0.1, 0, 0.8], [0.9, 0.06, 0, 0.9], [0.92, 0, 0, 0.2]], 0),
  };
  const glass = (rows) => { const g = out(rows.slice().reverse(), sides); const [uv, at] = [g.attributes.uv, g.attributes.position]; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5 + at.getX(i) / 1.14, 0.5 + at.getY(i) / 1.14); return lens(g); };
  const stepped = glass([[0, 0.2], [0.13, 0.18], [0.27, 0.139], [0.41, 0.095], [0.54, 0.05]]);
  const domed = glass([[0, 0.24], [0.17, 0.225], [0.36, 0.17], [0.54, 0.03]]);
  return { sides, shells, stepped, domed };
  };
  const kits = { full: [kit(30), kit(18)], spare: [kit(18), kit(12)] };
  studs.forEach(({ p, n, r, on, face }, k) => {
    const turn = face ?? [0, Math.atan2(n[0], n[2]), 0];
    const kind = !on ? 'gone' : ['hex', 'round', 'hex', 'deep', 'barred'][Math.floor(scatter(k * 4.7 + 1.3) * 5)];
    for (const [cast, pile] of Object.entries(casts.of(p))) {
    const plain = cast === 'spare', wall = onWall(pile, p, turn);
    const { sides, shells, stepped, domed } = kits[cast][r > 0.22 ? 0 : 1];
    const strip = (long, t, d) => barOf(long, t, d, plain);
    const lift = 0.026;                                                       // it is bolted on over the plates
    const metal = [S.bronze, { ...S.brass, color: '#A87C42' }, S.iron][k % 3];
    wall.put(metal, shells[kind === 'round' ? 'round' : kind === 'deep' ? 'deep' : 'hex'], 0, 0, lift, 0, r);
    wall.put({ ...S.iron, color: '#1A100A' }, out([[1.07 * r, 0], [1.05 * r, lift], [0.9 * r, lift]], kind === 'round' || kind === 'deep' ? sides : 6), 0, 0, 0, 0, 1);
    if (kind === 'round') for (let i = 0; i < (plain || r < 0.22 ? 12 : 22); i += 1) { const a = (i / (plain || r < 0.22 ? 12 : 22)) * TAU; wall.put(S.brass, strip(0.2 * r, 0.035 * r, 0.075 * r), Math.cos(a) * 0.8 * r, Math.sin(a) * 0.8 * r, lift + 0.085 * r, a); }
    else if (kind !== 'deep') for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU + TAU / 12; wall.put(S.brass, rivetOf(0.05 * r), Math.cos(a) * 0.93 * r, Math.sin(a) * 0.93 * r, lift + 0.12 * r); }
    if (on) wall.put({ in: F.print, glow: 0.34 + 0.2 * scatter(k * 2.3), rough: 0.1, color: ['#FFC888', '#FFB870', '#FFD49C'][k % 3] }, kind === 'barred' || kind === 'deep' ? domed : stepped, 0, 0, lift, 0, r);
    if (on && r > 0.22 && (kind === 'hex' || kind === 'round')) for (const [q, w] of [[0.13, 0.18], [0.27, 0.139], [0.41, 0.095]]) wall.put({ ...S.iron, color: '#7A4A1E', glow: 0.12 }, hoop(q * r, 0.009 * r, 3, plain ? 10 : 16), 0, 0, lift + w * r);
    if (kind === 'barred') { for (const s of [-0.28, 0, 0.28]) wall.put(S.bronze, strip(1.1 * r * Math.sqrt(1 - (s / 0.6) ** 2), 0.05 * r, 0.05 * r), 0, s * r, lift + 0.23 * r); wall.put(S.bronze, hoop(0.57 * r, 0.025 * r, 5, sides), 0, 0, lift + 0.21 * r); }
    if (kind === 'gone') {
      wall.put({ ...S.iron, color: '#0E0806' }, out([[0.54 * r, 0.05 * r], [0, 0.05 * r]].reverse(), 14), 0, 0, lift - 0.04 * r);
      const coil = Array.from({ length: 34 }, (_, i) => new THREE.Vector3(Math.sin(i * 0.9) * 0.07 * r + 0.1 * r * Math.sin(i * 0.1 + k), (0.24 - i * 0.021) * r, (0.16 + 0.07 * Math.cos(i * 0.9)) * r));
      wall.put(S.copper, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), plain ? 26 : 52, 0.011 * r, plain ? 3 : 4), 0, 0, lift);
      wall.put(S.brass, lathe([[0, -0.05], [0.08, -0.05], [0.08, 0.03], [0.03, 0.06]].map(([a, b]) => [a * r, b * r]), 10), 0, 0.3 * r, lift + 0.12 * r);
      for (let i = 0; i < 3; i += 1) { const a = 2.6 + i * 1.7 + k, q = r * 0.52; wall.put({ in: F.print, color: '#6A5038', rough: 0.1, glow: 0.05 }, made([[0, 0, 0, 0, 0, 1, 1], [Math.cos(a) * q * 0.34, Math.sin(a) * q * 0.34, 0.006, 0, 0.2, 1, 1], [Math.cos(a + 0.5) * q * 0.5, Math.sin(a + 0.5) * q * 0.5, 0, 0.2, 0, 1, 1]], [0, 1, 2]), Math.cos(a) * q * 0.7, Math.sin(a) * q * 0.7, lift + 0.05 * r); }
    }
    }
  });
}

///////////////
// Written things
///////////////

// The ship's own drawing, pinned on a board in a deep moulded frame under a brass lamp, and the rolled sheets that go with it.
export function drawings(parent, at, turn, time) {
  const [w, h] = [1.34, 1.06];
  const s = showcase(parent, { name: 'reconfiguration-drawings', at, turn, power: 0.75, fill: 0.7, key: [0.1, 1.5, 0.9], low: [-0.9, -0.95, 0], high: [0.9, -0.62, 0.02], time });
  s.sheet(1536, 1400, (pen) => { blueprint(pen, 0, 0, 1536, 1216); plateOn(pen, 0, 1222, 900, 90, 'TYPE 40. AS FIRST GROWN', 'DO NOT SCALE FROM THIS DRAWING'); for (let k = 0; k < 5; k += 1) ticketOn(pen, 910 + (k % 3) * 205, 1222 + Math.floor(k / 3) * 88, 200, 84, k, ['Sheet 2|of rather a lot', 'Pool,|moved again', 'Stairs. Which?', 'Kitchen,|lost', 'Not to be|unrolled'][k]); });
  s.put('walnut', block(w + 0.02, h + 0.02, 0.012, 0.003), [0, 0, 0.006]);
  const paper = new THREE.PlaneGeometry(w - 0.13, h - 0.12, 20, 16);          // a sheet that has been rolled and will not lie flat
  const p = paper.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const [x, y] = [p.getX(i) / (w / 2), p.getY(i) / (h / 2)]; p.setZ(i, 0.004 + 0.016 * Math.max(0, -x * 0.7 - y * 0.8 - 0.75) ** 1.4 * 2 + 0.0035 * Math.sin(x * 5 + y * 2) ** 2); }
  paper.computeVertexNormals();
  s.print([0, 0, 1, 1216 / 1400], paper, [0, 0, 0.014], [0, 0, 0], 1, { rough: 0.8, glow: 0.16 });
  const profile = [[0, -0.075], [0.026, -0.072], [0.034, -0.05], [0.02, -0.036], [0.024, -0.012], [0.012, 0], [0, 0.004]];
  for (const [long, x, y, a] of [[w + 0.15, 0, -h / 2, 0], [h + 0.15, w / 2, 0, Math.PI / 2], [w + 0.15, 0, h / 2, Math.PI], [h + 0.15, -w / 2, 0, -Math.PI / 2]]) { s.put('walnut', moulded(profile, long), [x, y, 0], [0, 0, a]); s.put('brass', moulded([[0, -0.004], [0.016, -0.002], [0.016, 0.004], [0, 0.008]], long - 0.14), [x, y, 0], [0, 0, a]); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) { s.put('brass', block(0.1, 0.1, 0.012, 0.004), [x * (w / 2 + 0.036), y * (h / 2 + 0.036), 0.032]); s.put('gold', ball(0.013, 10), [x * (w / 2 + 0.036), y * (h / 2 + 0.036), 0.04]); s.put('brass', turned([[0.012, 0], [0.011, 0.004], [0.003, 0.008], [0, 0.009]], 12), [x * (w / 2 - 0.085), y * (h / 2 - 0.08), 0.019], [Math.PI / 2, 0, 0]); }
  s.put('brass', block(0.66, 0.066, 0.006, 0.002), [0, -h / 2 - 0.036, 0.038]);
  s.print([0, 1222 / 1400, 900 / 1536, 1312 / 1400], new THREE.PlaneGeometry(0.64, 0.055), [0, -h / 2 - 0.036, 0.0415], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  // Under it a trough of rolled sheets, each tied, some with their tickets out.
  const y = -h / 2 - 0.34;
  s.put('walnut', block(w + 0.1, 0.022, 0.075, 0.006), [0, y, 0.038]);
  s.put('walnut', block(w + 0.1, 0.08, 0.012, 0.004), [0, y + 0.03, 0.072]);
  s.put('brass', block(w + 0.1, 0.006, 0.016, 0.002), [0, y + 0.072, 0.072]);
  for (let k = 0; k < 15; k += 1) {
    const [x, r, tall, lean] = [-w / 2 + 0.02 + k * 0.093, 0.016 + 0.012 * chance(k * 3), 0.16 + 0.09 * chance(k * 5 + 2), (chance(k * 7) - 0.5) * 0.3];
    s.in([x, y + 0.012, 0.036], [0, 0, lean], () => {
      s.put({ color: ['#CDB98C', '#2A4E78', '#D8C8A2', '#B9A070', '#244468'][k % 5], rough: 0.85 }, turned([[r * 0.25, 0], [r, 0], [r, tall], [r * 0.8, tall], [r * 0.75, tall - 0.012], [r * 0.5, tall - 0.012], [r * 0.45, tall - 0.002], [r * 0.2, tall - 0.002]], 14));
      s.put({ color: ['#8E1420', '#D8A44C', '#2A5A44'][k % 3], rough: 0.7 }, ringOf(r + 0.0015, 0.0025, 14, 4), [0, tall * 0.62, 0], [Math.PI / 2, 0, 0]);
      if (k % 3 === 1) { const c = (k - 1) / 3; s.print([(910 + (c % 3) * 205) / 1536, (1222 + Math.floor(c / 3) * 88) / 1400, (1110 + (c % 3) * 205) / 1536, (1306 + Math.floor(c / 3) * 88) / 1400], new THREE.PlaneGeometry(0.075, 0.034), [0.01, tall * 0.62 - 0.03, r + 0.006], [0, 0, 0.1 - lean]); }
    });
  }
  // The lamp that reads it.
  s.put('brass', turned([[0.034, 0], [0.034, 0.006], [0.012, 0.014], [0.009, 0.03]], 20), [0, h / 2 + 0.12, 0], [Math.PI / 2, 0, 0]);
  s.put('brass', swept([[0, h / 2 + 0.12, 0.02], [0, h / 2 + 0.2, 0.05], [0, h / 2 + 0.2, 0.09]], 0.007, 12, 8));
  s.put('brass', new THREE.CylinderGeometry(0.026, 0.026, 0.44, 18, 1, true, -Math.PI * 0.5, Math.PI), [0, h / 2 + 0.185, 0.09], [0, 0.4, Math.PI / 2]);
  s.put({ color: '#FFC884', glow: 1.7 }, new THREE.CylinderGeometry(0.01, 0.01, 0.4, 10), [0, h / 2 + 0.18, 0.09], [0, 0, Math.PI / 2]);
  for (const x of [-0.28, 0, 0.28]) s.lamp([x, h / 2 + 0.13, 0.16], '#FFBE78', 1.5, 1.1);
  s.done();
}
function blueprint(pen, x0, y0, w, h) {
  pen.save();
  pen.translate(x0, y0);
  pen.fillStyle = '#1C4676';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) { const [x, y, r] = [chance(k) * w, chance(k * 3 + 1) * h, 40 + 190 * chance(k * 7)]; const g = pen.createRadialGradient(x, y, 0, x, y, r); const ink = k % 2 ? '10,30,62' : '74,124,170'; g.addColorStop(0, 'rgba(' + ink + ',0.2)'); g.addColorStop(1, 'rgba(' + ink + ',0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const line = (points, wide = 3, a = 0.92) => { pen.strokeStyle = 'rgba(226,240,250,' + a + ')'; pen.lineWidth = wide; pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); };
  const rect = (x, y, a, b, wide, al) => line([[x, y], [x + a, y], [x + a, y + b], [x, y + b], [x, y - (wide ?? 3) / 2]], wide, al);
  const text = (t, x, y, size, italic = '') => { pen.fillStyle = 'rgba(232,244,252,0.95)'; pen.font = italic + ' 600 ' + size + 'px Georgia, serif'; pen.textAlign = 'left'; pen.fillText(t, x, y); };
  for (let x = 40; x < w; x += 32) line([[x, 34], [x, h - 34]], 1, x % 160 === 40 ? 0.2 : 0.08);
  for (let y = 40; y < h; y += 32) line([[34, y], [w - 34, y]], 1, y % 160 === 40 ? 0.2 : 0.08);
  rect(26, 26, w - 52, h - 52, 5);
  rect(38, 38, w - 76, h - 76, 2);
  // The front of the box, every panel and pane of it.
  const [bx, by, bw, bh] = [120, 250, 400, 780];
  rect(bx - 26, by + bh, bw + 52, 44, 4); rect(bx, by, bw, bh, 5); rect(bx - 14, by - 62, bw + 28, 62, 4); rect(bx + 18, by - 100, bw - 36, 38, 3); rect(bx + 70, by - 124, bw - 140, 24, 3); rect(bx + bw / 2 - 18, by - 176, 36, 52, 3);
  rect(bx + 34, by - 52, bw - 68, 40, 2);
  pen.fillStyle = 'rgba(232,244,252,0.95)'; pen.font = '700 27px Georgia, serif'; pen.textAlign = 'center'; pen.fillText('POLICE  PUBLIC CALL  BOX', bx + bw / 2, by - 23, bw - 80);
  for (const s of [0, 1]) for (let k = 0; k < 4; k += 1) {
    const [x, y, a, b] = [bx + 30 + s * (bw / 2 - 12), by + 26 + k * 188, bw / 2 - 48, 164];
    rect(x, y, a, b, 3); rect(x + 9, y + 9, a - 18, b - 18, 1.5, 0.6);
    if (!k) { for (const q of [1, 2]) line([[x + (a * q) / 3, y], [x + (a * q) / 3, y + b]], 2); line([[x, y + b / 2], [x + a, y + b / 2]], 2); }
  }
  line([[bx + bw / 2, by], [bx + bw / 2, by + bh]], 4);
  // What it measures, outside.
  const arrows = (a, b, words, up) => { line([a, b], 2); for (const [p, q] of [[a, b], [b, a]]) { const t = Math.atan2(q[1] - p[1], q[0] - p[0]); for (const e of [-0.35, 0.35]) line([p, [p[0] + Math.cos(t + e) * 18, p[1] + Math.sin(t + e) * 18]], 2); } pen.save(); pen.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (up) pen.rotate(-Math.PI / 2); pen.textAlign = 'center'; pen.fillStyle = 'rgba(232,244,252,0.95)'; pen.font = 'italic 600 24px Georgia, serif'; pen.fillText(words, 0, -10); pen.restore(); };
  arrows([bx, by + bh + 84], [bx + bw, by + bh + 84], 'four feet, about', false);
  arrows([bx - 60, by + bh], [bx - 60, by - 100], 'nine feet, on a good day', true);
  // What it measures, inside: rooms off rooms, in rounds, and no edge to them.
  const [cx, cy] = [1010, 560];
  const round = (x, y, r, wide = 3, a = 0.92) => { pen.strokeStyle = 'rgba(226,240,250,' + a + ')'; pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); };
  for (const [r, l] of [[78, 5], [92, 2], [214, 3], [226, 1.5], [342, 3], [430, 1.5]]) round(cx, cy, r, l, r > 400 ? 0.5 : 0.9);
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + 0.3; line([[cx + Math.cos(a) * 92, cy + Math.sin(a) * 92], [cx + Math.cos(a) * 214, cy + Math.sin(a) * 214]], 3); }
  const names = ['Console', 'Library', 'Pool', 'Wardrobe', 'Cloisters', 'Squash', 'Zero', 'Art', 'Boots', 'Laundry', 'Stairs', 'Eye'];
  names.forEach((name, k) => { if (!k) return; const a = (k / 11) * TAU, r = k % 2 ? 284 : 392, q = 34 + 20 * chance(k * 3); const [x, y] = [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; round(x, y, q, 3); round(x, y, q - 8, 1.5, 0.6); line([[cx + Math.cos(a) * 226, cy + Math.sin(a) * 226], [x - Math.cos(a) * q, y - Math.sin(a) * q]], 2, 0.7); pen.fillStyle = '#1C4676'; pen.fillRect(x - 52, y - 15, 104, 28); pen.textAlign = 'center'; pen.fillStyle = 'rgba(232,244,252,0.96)'; pen.font = '600 24px Georgia, serif'; pen.fillText(name, x, y + 8); });
  gallifreyan(pen, cx, cy, 62, 'rgba(232,244,252,0.95)', 7);
  text('Fig. 1.  From without', 120, 1158, 27, 'italic');
  text('Fig. 2.  From within (part)', 830, 1090, 27, 'italic');
  text('Walls may be moved. Ask first.', 830, 1128, 22, 'italic');
  text('The rest will not fit on the paper.', 830, 1160, 22, 'italic');
  pen.strokeStyle = 'rgba(244,190,150,0.9)'; pen.lineWidth = 4; pen.beginPath(); pen.arc(cx + Math.cos((2 / 11) * TAU) * 392, cy + Math.sin((2 / 11) * TAU) * 392, 72, 0.4, 6.4); pen.stroke();
  pen.restore();
}

// The keys of rooms that are not there any more, each on its hook over its ticket.
const GONE = ['Pool,|the first', 'The cloister|with bells', 'Third|kitchen', 'Zero room|(burnt)', 'A lighthouse', 'Room 12', 'Guest,|she left', 'The good|cellar', 'Orchard', 'Chapel of|the kettle', 'Aviary.|Flown', 'Room with|the sea in', 'Attic,|lower', 'Fernery', 'Nursery', 'Billiards', 'Second|library', 'The loud|corridor', 'Bay window|(only)', 'Cinema', 'Spare door', 'Tea room', 'Stable', 'Room he|never showed', 'Jam', 'Map room', 'Ballroom', 'Do not|look for it'];
export function keyBoard(parent, at, turn, time) {
  const [cols, rows, dx, dy] = [7, 4, 0.2, 0.3];
  const [w, h] = [cols * dx + 0.12, rows * dy + 0.2];
  const s = showcase(parent, { name: 'reconfiguration-keys', at, turn, low: [-w / 2, 0, 0.012], high: [w / 2, h, 0.07], sky: '#5A5040', power: 0.8, fill: 0.8, key: [-0.9, 2.2, 0.8], time });
  s.sheet(1448, 720, (pen) => { plateOn(pen, 0, 0, 1448, 150, 'KEYS TO ROOMS THAT ARE NOT THERE', 'PLEASE RETURN THEM ANYWAY'); GONE.forEach((words, k) => ticketOn(pen, (k % 7) * 206, 156 + Math.floor(k / 7) * 140, 202, 134, k, words)); });
  s.put({ color: '#0F2E26', rough: 0.95, kind: 3 }, block(w, h, 0.012, 0.002), [0, h / 2, 0.006]);
  for (const [long, x, y, a] of [[w + 0.13, 0, 0, 0], [h + 0.13, w / 2, h / 2, Math.PI / 2], [w + 0.13, 0, h, Math.PI], [h + 0.13, -w / 2, h / 2, -Math.PI / 2]]) { s.put('mahogany', moulded([[0, -0.066], [0.05, -0.062], [0.066, -0.04], [0.05, -0.024], [0.054, -0.008], [0.02, 0.004], [0, 0.006]], long), [x, y, 0], [0, 0, a]); s.put('brass', moulded([[0.018, -0.002], [0.026, 0.003], [0.012, 0.01]], long - 0.13), [x, y, 0], [0, 0, a]); }
  s.put('mahogany', block(w + 0.2, 0.05, 0.12, 0.012), [0, h + 0.085, 0.055]);
  s.put('mahogany', moulded([[0, 0], [0.09, 0.004], [0.11, 0.03], [0.09, 0.05], [0.04, 0.07], [0, 0.074]], w + 0.12), [0, h + 0.11, 0]);
  s.put('brass', block(0.92, 0.1, 0.008, 0.003), [0, h - 0.07, 0.022]);
  s.print([0, 0, 1, 150 / 720], new THREE.PlaneGeometry(0.89, 0.085), [0, h - 0.07, 0.0265], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  const shade = { color: '#030806', rough: 1 };
  for (let k = 0; k < cols * rows; k += 1) {
    const x = ((k % cols) - (cols - 1) / 2) * dx, y = h - 0.17 - Math.floor(k / cols) * dy;
    s.put('brass', turned([[0.013, 0], [0.012, 0.004], [0.005, 0.006], [0.0045, 0.03]], 14), [x, y, 0.012], [Math.PI / 2, 0, 0]);
    s.put('brass', swept([[x, y, 0.04], [x, y - 0.004, 0.05], [x, y + 0.008, 0.054]], 0.0045, 6, 6));
    s.print([((k % 7) * 206) / 1448, (156 + Math.floor(k / 7) * 140) / 720, ((k % 7) * 206 + 202) / 1448, (290 + Math.floor(k / 7) * 140) / 720], new THREE.PlaneGeometry(0.13, 0.062), [x, y - 0.212, 0.0135], [0, 0, (chance(k * 3) - 0.5) * 0.07]);
    if (k === 23) continue;                                                   // he has that one with him
    // No two alike: the bow's shape, the shank's beads, the bit's cuts, its metal.
    const of = ['brass', 'iron', 'silver', 'copper', 'gold', 'steel'][Math.floor(chance(k * 5.3) * 6)], long = 0.075 + 0.045 * chance(k * 2.7), bow = 0.017 + 0.009 * chance(k * 1.9), kind = Math.floor(chance(k * 7.7) * 4);
    s.in([x, y - bow * 0.75, 0.043], [0.04, (chance(k * 11) - 0.5) * 0.7, (chance(k * 13) - 0.5) * 0.16], () => {
      if (kind === 0) s.put(of, ringOf(bow, 0.0042, 16, 5), [0, -bow * 0.2, 0]);
      else if (kind === 1) for (const a of [0, 1, 2]) s.put(of, ringOf(bow * 0.52, 0.0035, 11, 4), [Math.sin((a * TAU) / 3) * bow * 0.6, -bow * 0.35 + Math.cos((a * TAU) / 3) * bow * 0.6, 0]);
      else if (kind === 2) { s.put(of, ringOf(bow, 0.0038, 16, 5), [0, -bow * 0.2, 0], [0, 0, 0], [0.75, 1.15, 1]); s.put(of, ringOf(bow * 0.4, 0.003, 10, 4), [0, -bow * 0.55, 0]); }
      else { s.put(of, ringOf(bow, 0.004, 6, 7), [0, -bow * 0.2, 0], [0, 0, TAU / 12]); s.put(of, block(0.005, bow * 1.7, 0.005, 0.0015), [0, -bow * 0.2, 0]); }
      const top = -bow * 1.2;
      s.put(of, turned([[0.0035, -long], [0.0045, -long + 0.002], [0.0042, -0.02], [0.0075, -0.015], [0.0042, -0.01], [0.0085, -0.004], [0.004, 0.002]], 7), [0, top, 0]);
      s.put(shade, new THREE.PlaneGeometry(0.006, long + bow * 1.6), [0.011, top - long * 0.5 + bow * 0.6, -0.0285]);          // its shadow on the baize
      s.put(shade, new THREE.PlaneGeometry(0.022, 0.02), [0.026, top - long + 0.012, -0.0285]);
      s.put(shade, new THREE.RingGeometry(bow * 0.82, bow * 1.2, 14, 1), [0.012, -bow * 0.35, -0.0275]);
      const teeth = 2 + Math.floor(chance(k * 17) * 3);
      s.put(of, block(0.018, 0.021, 0.0035, 0.001), [0.0115, top - long + 0.016, 0]);
      for (let i = 0; i < teeth; i += 1) s.put(of, new THREE.BoxGeometry(0.006 + 0.007 * chance(k * 19 + i), 0.0045, 0.0035), [0.024, top - long + 0.008 + (i * 0.017) / (teeth - 1 || 1), 0]);
    });
  }
  for (const x of [-0.45, 0.45]) { s.put({ color: '#FFC27A', glow: 1.5 }, new THREE.CylinderGeometry(0.008, 0.008, 0.5, 8), [x, h + 0.052, 0.085], [0, 0, Math.PI / 2]); s.lamp([x, h + 0.02, 0.16], '#FFB66C', 2.3, 2.1); }
  s.done();
}

// What is on the bench: a glass on a jointed arm over a tray of seeds, a book of how they are to be sown, an oil can,
// callipers, a rack of small screwdrivers. "at" is the bench's top at its middle, x along it, z toward whoever works there.
export function benchThings(parent, at, turn, time) {
  const s = showcase(parent, { name: 'reconfiguration-seeds', at, turn, low: [-9, 0, -9], high: [-9, 0, -9], power: 0.8, fill: 0.5, sky: '#544636', key: [-0.5, 0.9, 0.3], time });
  s.sheet(900, 460, (pen) => {
    for (const p of [0, 1]) { const x0 = p * 380; pen.fillStyle = '#E2D2A8'; pen.fillRect(x0, 0, 380, 460); const g = pen.createLinearGradient(x0 + (p ? 0 : 380), 0, x0 + (p ? 60 : 320), 0); g.addColorStop(0, 'rgba(70,40,14,0.5)'); g.addColorStop(1, 'rgba(70,40,14,0)'); pen.fillStyle = g; pen.fillRect(x0, 0, 380, 460); }
    const ink = '#3A2210', line = (points, w = 3) => { pen.strokeStyle = ink; pen.lineWidth = w; pen.beginPath(); points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y))); pen.stroke(); };
    pen.fillStyle = ink; pen.textAlign = 'center'; pen.font = 'italic 700 31px Georgia, serif'; pen.fillText('To grow a door', 190, 50); pen.fillText('Not like this', 570, 50);
    line([[130, 330], [130, 130], [250, 130], [250, 330]], 5); line([[190, 330], [190, 130]], 2); pen.beginPath(); pen.arc(235, 235, 6, 0, TAU); pen.fill(); line([[60, 332], [320, 332]], 4); for (let k = 0; k < 7; k += 1) line([[150 + k * 14, 334], [130 + k * 20, 372 + 14 * chance(k)]], 2.5);
    pen.save(); pen.translate(570, 240); pen.rotate(2.4); line([[-60, 90], [-60, -90], [60, -90], [60, 90], [-60, 90]], 5); pen.restore(); line([[450, 332], [700, 332]], 4); line([[480, 120], [670, 350]], 7); line([[670, 120], [480, 350]], 7);
    pen.font = 'italic 600 20px Georgia, serif'; ['Sow handle up.', 'Water. Knock.', 'Wait for an answer.'].forEach((words, k) => pen.fillText(words, 190, 398 + k * 23)); pen.fillText('(see: kitchen, the third)', 570, 420);
    plateOn(pen, 770, 0, 130, 56, 'DOORS'); plateOn(pen, 770, 60, 130, 56, 'STAIRS'); plateOn(pen, 770, 120, 130, 56, 'WINDOWS'); plateOn(pen, 770, 180, 130, 56, 'ASK');
  });
  // The tray, four rows of seeds, each in its own hollow with a little light in it.
  s.put('walnut', block(0.36, 0.022, 0.2, 0.005), [0, 0.011, 0]);
  for (const [w, d, x, z] of [[0.36, 0.01, 0, -0.095], [0.36, 0.01, 0, 0.095], [0.01, 0.2, -0.175, 0], [0.01, 0.2, 0.175, 0]]) s.put('walnut', block(w, 0.022, d, 0.003), [x, 0.03, z]);
  for (let k = 0; k < 24; k += 1) {
    const [r, c] = [Math.floor(k / 6), k % 6], x = -0.105 + c * 0.05, z = -0.066 + r * 0.044, ink = ['#FFB45C', '#5CF0B4', '#8CC8FF', '#E08CFF'][r];
    s.put('ebony', turned([[0.016, 0], [0.018, 0.002], [0.013, 0.0025], [0, 0.0008]], 14), [x, 0.0222, z]);
    if (chance(k * 5) > 0.14) s.put({ color: ink, glow: 0.35 + 0.8 * chance(k * 3), rough: 0.1 }, turned([[0, 0], [0.006, 0.003], [0.0085, 0.009], [0.0055, 0.017], [0, 0.022]], 10), [x, 0.023, z], [0.3 * (chance(k) - 0.5), 0, 0.3 * (chance(k * 7) - 0.5)]);
    if (c === 0) s.print([770 / 900, (r * 60) / 460, 1, (r * 60 + 56) / 460], new THREE.PlaneGeometry(0.03, 0.013).rotateX(-Math.PI / 2), [-0.152, 0.0226, z], [0, 0, 0], 1, { rough: 0.35, metal: 0.3 });
  }
  for (let r = 0; r < 4; r += 1) s.lamp([0.02, 0.06, -0.066 + r * 0.044], ['#FFB45C', '#5CF0B4', '#8CC8FF', '#E08CFF'][r], 0.35, 0.22);
  // The glass on its arm.
  s.put('brass', turned([[0.05, 0], [0.052, 0.008], [0.02, 0.018], [0.009, 0.03], [0.009, 0.16], [0.014, 0.168], [0.014, 0.184], [0, 0.19]], 24), [0.27, 0, -0.03]);
  s.put('brass', swept([[0.27, 0.176, -0.03], [0.19, 0.236, -0.04]], 0.0055, 2, 8)); s.put('brass', ball(0.012, 12), [0.19, 0.236, -0.04]); s.put('brass', swept([[0.19, 0.236, -0.04], [0.11, 0.186, -0.01]], 0.0055, 2, 8));
  s.in([0.055, 0.166, 0.005], [Math.PI / 2 - 0.35, 0, 0.2], () => { s.put('brass', ringOf(0.056, 0.006, 40, 8)); s.glass(new THREE.SphereGeometry(0.055, 28, 10, 0, TAU, 0, 0.7).scale(0.98 / Math.sin(0.7), 0.6, 0.98 / Math.sin(0.7)).translate(0, -0.026, 0).rotateX(Math.PI / 2), [0, 0, 0], [0, 0, 0], 1, '#D8ECF4', 0.3); });
  // The book, open, a brass weight on it.
  s.in([-0.4, 0.004, 0.0], [0, 0.22, 0], () => { s.put({ color: '#5A1E14', rough: 0.6 }, block(0.33, 0.006, 0.205, 0.002), [0, 0.0, 0]); for (const e of [0, 1]) { const page = new THREE.PlaneGeometry(0.155, 0.19, 10, 1).rotateX(-Math.PI / 2), p = page.attributes.position; for (let i = 0; i < p.count; i += 1) { const v = (e ? p.getX(i) + 0.0775 : 0.0775 - p.getX(i)) / 0.155; p.setY(i, 0.006 + 0.016 * Math.sin(Math.min(1, v * 2.2) * Math.PI * 0.5) * (1 - v * 0.6)); } page.computeVertexNormals(); s.print([(e * 380) / 900, 0, (e * 380 + 380) / 900, 1], page, [(e - 0.5) * 0.157, 0, 0], [0, 0, 0], 1, { rough: 0.9 }); s.put({ color: '#D8C69A', rough: 0.95 }, block(0.153, 0.009, 0.186, 0.002), [(e - 0.5) * 0.157, 0.0065, 0]); } s.put('brass', turned([[0.015, 0], [0.017, 0.004], [0.017, 0.012], [0.006, 0.018], [0.009, 0.028], [0, 0.034]], 20), [0.12, 0.018, -0.07]); });
  // Oil can, callipers, and five drivers in a rack from large to very small.
  s.put('copper', turned([[0.042, 0], [0.044, 0.004], [0.04, 0.03], [0.012, 0.06], [0.009, 0.075]], 28), [0.42, 0, 0.04]); s.put('copper', swept([[0.42, 0.07, 0.04], [0.43, 0.12, 0.045], [0.47, 0.17, 0.055], [0.49, 0.18, 0.058]], 0.004, 14, 7)); s.put('copper', swept([[0.385, 0.035, 0.04], [0.36, 0.06, 0.04], [0.375, 0.085, 0.04], [0.411, 0.072, 0.04]], 0.0035, 14, 6));
  for (const e of [-1, 1]) s.put('steel', swept([[0.24, 0.006, 0.08], [0.24 + e * 0.034, 0.006, 0.105], [0.24 + e * 0.026, 0.006, 0.145], [0.24 + e * 0.006, 0.006, 0.165]], 0.003, 16, 6)); s.put('brass', turned([[0.008, 0], [0.008, 0.008], [0, 0.011]], 14), [0.24, 0.001, 0.08]);
  s.put('walnut', block(0.2, 0.05, 0.03, 0.006), [-0.13, 0.025, -0.15]);
  for (let k = 0; k < 5; k += 1) { const x = -0.21 + k * 0.04, q = 1 - k * 0.13; s.put(['mahogany', 'ebony', 'mahogany', 'brass', 'ebony'][k], turned([[0.004 * q, 0.05], [0.0085 * q, 0.056], [0.011 * q, 0.09 * q + 0.03], [0.008 * q, 0.125 * q + 0.02], [0, 0.13 * q + 0.02]], 16), [x, 0, -0.15]); }
  s.done();
}
