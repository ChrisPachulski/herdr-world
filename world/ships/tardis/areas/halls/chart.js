// The ship's chart on its stand in the hub: gold laid into dark enamel, drawn from the plan itself so it can never
// be wrong. Seen from the hub looking away from the console: +x to the right, -z up. The five great rooms are drawn
// to their size and named where they stand. What is behind the corridors' own doors is bigger than any map could
// show, so each of those is a numbered seal at its door, and a list at either side says which is which.
import { THREE, std, basic, canvasTex, text, fitFont, glow } from '../../../../../storyboard/rig.js';
import { TAU, FACE, heap, gallifreyan, ring, disc } from '../../kit.js';
import { LEVEL, CORRIDOR, WALL, WARDROBE, ZERO, LIBRARY, POOL, HALLS, LECTERN_AT, UPPER, CLOSETS } from '../../plan.js';

export const MAP = { x: [-52, 54], z: [-86, 11], px: 16 };
const SEAL = 2.35;                                    // a numbered seal's radius, in the ship's metres
const GOLD = '#EBCB82', PALE = '#FFF0CC', INK = '#0A1626';
const past = (id, far = 3.1) => [CLOSETS[id].at[0] + CLOSETS[id].in[0] * far, CLOSETS[id].at[1] + CLOSETS[id].in[1] * far];

// The seals, each beside its door: down the west side of the ship, then down the east.
const LISTED = {
  west: [
    ['Art gallery', past('art')], ['Sick bay', past('sickbay')], ['Observatory', past('observatory')], ['Squash court', past('squash')],
    ['Laundry', past('laundry', 2.2)], ['Secondary console room', null], ['Upper corridors', UPPER.end],
  ],
  east: [
    ['Bathroom', past('bathroom')], ['Reconfiguration', past('reconfiguration')], ['Glass way', past('glass')], ['Greenhouse', past('greenhouse', 2.9)],
    ['Boot cupboard', past('kitchen')], ['Star charts', past('starcharts')], ['Cloister room', [HALLS.southSpur.at(-1)[0] + 0.6, HALLS.southSpur.at(-1)[1] - 2]],
  ],
};
// `second` is where the secondary console room's door stands, and the way into it.
export function listed(second) {
  const all = [...LISTED.west, ...LISTED.east].map(([name, at], i) => ({ name, n: i + 1, at: at ?? [second.at[0] + second.in[0] * 3.1, second.at[1] + second.in[1] * 3.1] }));
  return { west: all.slice(0, LISTED.west.length), east: all.slice(LISTED.west.length), all };
}

function engraving(second) {
  const w = (MAP.x[1] - MAP.x[0]) * MAP.px, h = (MAP.z[1] - MAP.z[0]) * MAP.px, m = MAP.px;
  const X = (x) => (x - MAP.x[0]) * m, Y = (z) => (z - MAP.z[0]) * m;
  return canvasTex(w, h, (pen) => {
    // The enamel: deep blue, lighter under the lamp along the top, with a slight mottle in it.
    const ground = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [[0, '#1F4A66'], [0.35, '#163650'], [1, '#0D2034']]) ground.addColorStop(at, color);
    pen.fillStyle = ground;
    pen.fillRect(0, 0, w, h);
    const chance = (k) => { const v = Math.sin(k * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
    for (let k = 0; k < 90; k += 1) {
      const [x, y, r] = [chance(k) * w, chance(k + 0.31) * h, 60 + 150 * chance(k + 0.62)];
      const spot = pen.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, k % 2 ? 'rgba(80,150,180,0.07)' : 'rgba(3,8,18,0.12)');
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = spot;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let k = 0; k < 260; k += 1) {
      pen.fillStyle = `rgba(255,240,205,${(0.12 + 0.4 * chance(k + 0.17)).toFixed(2)})`;
      disc(pen, chance(k + 0.4) * w, chance(k + 0.83) * h, 0.8 + 1.5 * chance(k + 0.55) ** 4);
    }
    // Great faint circles of the ship's own writing behind everything.
    gallifreyan(pen, X(0), Y(-44.65), 33 * m, 'rgba(235,203,130,0.055)', 3);
    // The border: a broad gold line, a fine one, and a quarter ring let into each corner.
    pen.strokeStyle = GOLD;
    pen.lineWidth = 7;
    pen.strokeRect(26, 26, w - 52, h - 52);
    pen.lineWidth = 2.5;
    pen.strokeRect(42, 42, w - 84, h - 84);
    for (const [x, y] of [[26, 26], [w - 26, 26], [26, h - 26], [w - 26, h - 26]]) {
      pen.fillStyle = INK;
      disc(pen, x, y, 30);
      pen.lineWidth = 5;
      ring(pen, x, y, 30);
      pen.lineWidth = 2.5;
      ring(pen, x, y, 18);
      pen.fillStyle = GOLD;
      disc(pen, x, y, 7);
    }
    // The corridors: a dark channel cut in the enamel, the gold laid in it, and a bright line along its middle.
    const line = (points, width, color) => {
      pen.strokeStyle = color;
      pen.lineWidth = width;
      pen.beginPath();
      points.forEach(([x, z], i) => (i ? pen.lineTo(X(x), Y(z)) : pen.moveTo(X(x), Y(z))));
      pen.stroke();
    };
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    const loop = [HALLS.hall.at(-1), ...HALLS.west.slice(0, 4), ...HALLS.loopWest.slice(1), HALLS.south[0], ...[...HALLS.loopEast].reverse().slice(0, -1), ...HALLS.east.slice(0, 4).reverse(), HALLS.hall.at(-1)];
    const halls = [loop, HALLS.hall, HALLS.west.slice(3), HALLS.east.slice(3), HALLS.eastSpur, HALLS.south, HALLS.southSpur, [...HALLS.westSpur, ...[UPPER.turn, UPPER.end]]];
    const wide = CORRIDOR.half * 2 * m;
    for (const points of halls) line(points, wide + 12, INK);
    for (const points of halls) line(points, wide, '#A97F38');
    for (const points of halls) line(points, wide - 7, '#D9B263');
    for (const points of halls) line(points, 3, 'rgba(255,244,214,0.75)');
    // The upper corridors' stair: its treads across the gold.
    pen.strokeStyle = '#5A3E14';
    pen.lineWidth = 4;
    for (let k = 0; k <= 5; k += 1) {
      const [x, z] = [0, 1].map((i) => UPPER.foot[i] + ((UPPER.head[i] - UPPER.foot[i]) * k) / 5);
      pen.beginPath();
      pen.moveTo(X(x - UPPER.u[1] * 1.1), Y(z + UPPER.u[0] * 1.1));
      pen.lineTo(X(x + UPPER.u[1] * 1.1), Y(z - UPPER.u[0] * 1.1));
      pen.stroke();
    }
    // The great rooms: dark enamel in a double gold line, a little light within.
    const room = (path, x, z, r) => {
      const deep = pen.createRadialGradient(X(x), Y(z), 0, X(x), Y(z), r * m);
      deep.addColorStop(0, '#2F6A84');
      deep.addColorStop(1, '#173A55');
      path(0);
      pen.fillStyle = INK;
      pen.strokeStyle = INK;
      pen.lineWidth = 16;
      pen.stroke();
      pen.fillStyle = deep;
      pen.fill();
      pen.strokeStyle = GOLD;
      pen.lineWidth = 7;
      pen.stroke();
      path(0.62);
      pen.lineWidth = 2;
      pen.stroke();
    };
    const round = ([x, z], r) => room((less) => { pen.beginPath(); pen.arc(X(x), Y(z), (r - less) * m, 0, TAU); }, x, z, r);
    const box = ([x, z], [hx, hz]) => room((less) => { pen.beginPath(); pen.rect(X(x - hx + less), Y(z - hz + less), (hx - less) * 2 * m, (hz - less) * 2 * m); }, x, z, Math.hypot(hx, hz));
    round([0, 0], WALL);
    round(WARDROBE.at, WARDROBE.r);
    round(ZERO.at, ZERO.r);
    box(LIBRARY.at, LIBRARY.half);
    box(POOL.at, POOL.half);
    pen.strokeStyle = GOLD;
    pen.fillStyle = GOLD;
    // The console: six panels round the rotor. Round it the roundels of the wall.
    const six = (r) => { pen.beginPath(); for (let k = 0; k <= 6; k += 1) pen.lineTo(X(r * Math.sin((k * TAU) / 6)), Y(r * Math.cos((k * TAU) / 6))); };
    pen.lineWidth = 5;
    six(3.1);
    pen.stroke();
    pen.lineWidth = 3;
    for (let k = 0; k < 6; k += 1) { const a = (k * TAU) / 6; pen.beginPath(); pen.moveTo(X(1.1 * Math.sin(a)), Y(1.1 * Math.cos(a))); pen.lineTo(X(3.1 * Math.sin(a)), Y(3.1 * Math.cos(a))); pen.stroke(); }
    disc(pen, X(0), Y(0), 1.1 * m);
    for (let k = 0; k < 18; k += 1) { const a = ((k + 0.5) * TAU) / 18; ring(pen, X(5.5 * Math.sin(a)), Y(5.5 * Math.cos(a)), 0.55 * m); }
    // The wardrobe: a coat hanger, and the stair winding round it.
    const [cx, cz] = WARDROBE.at;
    pen.lineWidth = 3;
    for (let k = 0; k < 40; k += 1) { const a = (k * TAU) / 40; pen.beginPath(); pen.moveTo(X(cx + 5 * Math.sin(a)), Y(cz + 5 * Math.cos(a))); pen.lineTo(X(cx + 6.2 * Math.sin(a)), Y(cz + 6.2 * Math.cos(a))); pen.stroke(); }
    pen.lineWidth = 6;
    pen.beginPath();
    pen.arc(X(cx), Y(cz - 2.2), 0.75 * m, -Math.PI * 1.05, Math.PI * 0.45);
    pen.lineTo(X(cx), Y(cz - 0.6));
    pen.lineTo(X(cx + 3.2), Y(cz + 1.5));
    pen.lineTo(X(cx - 3.2), Y(cz + 1.5));
    pen.lineTo(X(cx), Y(cz - 0.6));
    pen.stroke();
    // The library: two shelves of books, no two alike.
    for (const [shelf, base] of [[0, LIBRARY.at[1] - 1.7], [1, LIBRARY.at[1] + 2.4]]) {
      for (let k = 0, x = -5.9; x < 5.5; k += 1) {
        const [thick, tall] = [0.42 + 0.5 * chance(k + shelf * 31.7), 1.9 + 1.0 * chance(k + shelf * 17.3 + 0.5)];
        pen.fillStyle = [GOLD, '#C98F4A', '#8FB8B4', '#D9B263', '#B4603C'][Math.floor(chance(k * 1.7 + shelf) * 5)];
        pen.fillRect(X(LIBRARY.at[0] + x), Y(base - tall), thick * m - 2, tall * m);
        x += thick;
      }
      pen.fillStyle = GOLD;
      pen.fillRect(X(LIBRARY.at[0] - 6.3), Y(base), 12.6 * m, 5);
    }
    // The pool: its water, with the light moving on it.
    const { at: [px, pz], half: [pw, pd] } = POOL.water;
    const water = pen.createLinearGradient(0, Y(pz - pd), 0, Y(pz + pd));
    water.addColorStop(0, '#6FD0D6');
    water.addColorStop(1, '#2A8FA6');
    pen.fillStyle = water;
    pen.fillRect(X(px - pw), Y(pz - pd), 2 * pw * m, 2 * pd * m);
    pen.strokeStyle = 'rgba(235,255,250,0.75)';
    pen.lineWidth = 3;
    for (let row = 0; row < 5; row += 1) {
      pen.beginPath();
      for (let k = 0; k <= 40; k += 1) pen.lineTo(X(px - pw + 0.5 + ((2 * pw - 1) * k) / 40), Y(pz - pd + 1.2 + row * 1.4 + 0.24 * Math.sin(k * 0.8 + row * 1.9)));
      pen.stroke();
    }
    pen.strokeStyle = GOLD;
    pen.lineWidth = 5;
    pen.strokeRect(X(px - pw), Y(pz - pd), 2 * pw * m, 2 * pd * m);
    // The bedroom: a moon among roundels.
    pen.fillStyle = PALE;
    pen.beginPath();
    pen.arc(X(ZERO.at[0]), Y(ZERO.at[1]), 2 * m, TAU * 0.12, TAU * 0.72);
    pen.arc(X(ZERO.at[0] + 1.05), Y(ZERO.at[1] - 0.75), 1.75 * m, TAU * 0.68, TAU * 0.16, true);
    pen.fill();
    pen.lineWidth = 3;
    for (let k = 0; k < 14; k += 1) ring(pen, X(ZERO.at[0] + 3.4 * Math.sin((k * TAU) / 14)), Y(ZERO.at[1] + 3.4 * Math.cos((k * TAU) / 14)), 0.42 * m);
    // The Eye in the middle of the loop, under everything.
    gallifreyan(pen, X(0.4), Y(-47.6), 4.4 * m, 'rgba(235,203,130,0.62)', 4);

    // The names of the great rooms, clear of every line.
    const name = (words, x, z, size, align = 'center', color = PALE) => text(pen, words, X(x), Y(z), { font: `700 ${size}px ${FACE}`, color, align, track: '2px' });
    name('CONSOLE', 9.2, -0.4, 42, 'left');
    name('ROOM', 9.2, 2.5, 42, 'left');
    name('WARDROBE', WARDROBE.at[0], WARDROBE.at[1] + 10.4, 44);
    name('LIBRARY', LIBRARY.at[0], LIBRARY.at[1] + 5.7, 42);
    name('SWIMMING', POOL.at[0], POOL.at[1] + 5.3, 42);
    name('POOL', POOL.at[0], POOL.at[1] + 8.1, 42);
    name('BEDROOM', -6.4, ZERO.at[1] - 0.4, 44, 'right');
    name('AND ZERO ROOM', -6.4, ZERO.at[1] + 1.8, 28, 'right', GOLD);

    // The seals: each on its door by a stalk, with its number.
    const seal = (x, y, n, r) => {
      pen.fillStyle = INK;
      disc(pen, x, y, r + 5);
      const wax = pen.createRadialGradient(x - r * 0.3, y - r * 0.4, 0, x, y, r);
      wax.addColorStop(0, '#FFE9B4');
      wax.addColorStop(1, '#D3A552');
      pen.fillStyle = wax;
      disc(pen, x, y, r);
      pen.strokeStyle = '#6A4A18';
      pen.lineWidth = 2.5;
      ring(pen, x, y, r - 5);
      text(pen, String(n), x, y + r * 0.03, { font: `700 ${Math.round(r * (n > 9 ? 1.12 : 1.25))}px ${FACE}`, color: '#1A1206', align: 'center', base: 'middle' });
    };
    const { west, east, all } = listed(second);
    const doors = { ...Object.fromEntries(Object.entries(CLOSETS).map(([id, c]) => [id, c.at])) };
    const from = [doors.art, doors.sickbay, doors.observatory, doors.squash, doors.laundry, second.at, null, doors.bathroom, doors.reconfiguration, doors.glass, doors.greenhouse, doors.kitchen, doors.starcharts, null];
    all.forEach(({ at }, i) => { if (from[i]) { line([from[i], at], 13, INK); line([from[i], at], 7, GOLD); } });
    for (const { at, n } of all) seal(X(at[0]), Y(at[1]), n, SEAL * m);

    // The two lists.
    const list = (rows, x, z, room_) => rows.forEach(({ name: words, n }, i) => {
      const y = Y(z + i * 3.6);
      seal(X(x), y, n, 25);
      const size = Number(/(\d+)px/.exec(fitFont(pen, words, room_ * m, 40, FACE, 600, 1))[1]);
      text(pen, words, X(x + 2.7), y + 2, { font: `600 ${size}px ${FACE}`, color: PALE, align: 'left', base: 'middle', track: '1px' });
    });
    list(west, -46, -16.5, 26);
    list(east, 28.5, -16.5, 19);

    // Its title, and what the light on it means.
    text(pen, 'TARDIS', X(-47.4), Y(-77.6), { font: `700 74px ${FACE}`, color: GOLD, align: 'left', track: '11px' });
    text(pen, 'Bigger on the inside than shown', X(-47.3), Y(-75.2), { font: `italic 600 26px ${FACE}`, color: PALE, align: 'left', track: '1px' });
    pen.fillStyle = '#FF7A34';
    disc(pen, X(27), Y(-77), 13);
    pen.strokeStyle = '#FF7A34';
    pen.lineWidth = 4;
    ring(pen, X(27), Y(-77), 23);
    text(pen, 'YOU ARE HERE', X(29.2), Y(-77) + 2, { font: `700 36px ${FACE}`, color: PALE, align: 'left', base: 'middle', track: '1px' });
  });
}

const CHART = { at: LECTERN_AT, wide: 0.88, slant: 0.62, high: 1.04 };
// The chart on its stand, slanted toward the owner, under a lamp of its own. Returns what showFeet moves.
export function chart(at, second) {
  const stand = new THREE.Group();
  stand.position.set(CHART.at[0], LEVEL, CHART.at[1]);
  stand.rotation.y = -0.25;
  at.group.add(stand);
  const brass = std('#CF9A48', { rough: 0.34, metal: 0.35, flat: false, emissive: '#8A5A1C', ei: 0.3 }), bronze = std('#6E4A2A', { rough: 0.5, metal: 0.25, flat: false, emissive: '#3A2410', ei: 0.35 });
  const turned = (profile) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 20);
  const foot = heap(stand);
  foot.put(bronze, turned([[0.25, 0], [0.25, 0.022], [0.225, 0.04], [0.15, 0.052], [0.085, 0.085], [0.05, 0.14], [0.034, 0.2], [0.03, 0.5], [0.034, 0.78], [0.05, 0.84], [0.05, 0.87], [0.03, 0.9], [0.03, CHART.high - 0.06]]), [0, 0, -0.05]);
  for (const [r, y, thick] of [[0.232, 0.04, 0.007], [0.054, 0.142, 0.008], [0.041, 0.5, 0.009], [0.055, 0.855, 0.009]]) foot.put(brass, new THREE.TorusGeometry(r, thick, 6, 24).rotateX(Math.PI / 2), [0, y, -0.05]);
  foot.done();
  const tall = CHART.wide * ((MAP.z[1] - MAP.z[0]) / (MAP.x[1] - MAP.x[0]));
  const board = new THREE.Group();
  board.position.set(0, CHART.high, 0);
  board.rotation.x = -CHART.slant;
  stand.add(board);
  const enamel = std('#FFFFFF', { rough: 0.32, metal: 0.1, emissive: '#FFFFFF', ei: 0.5 });
  enamel.map = engraving(second);
  enamel.emissiveMap = enamel.map;
  board.add(new THREE.Mesh(new THREE.PlaneGeometry(CHART.wide, tall), enamel));
  // Its tray, a rolled brass edge with a boss at each corner, two brackets under it, and the lamp along its head.
  const frame = heap(board);
  const [hx, hy] = [CHART.wide / 2 + 0.012, tall / 2 + 0.012];
  frame.put(bronze, new THREE.BoxGeometry(CHART.wide + 0.03, tall + 0.03, 0.026), [0, 0, -0.016]);
  for (const s of [-1, 1]) {
    frame.put(brass, new THREE.CylinderGeometry(0.014, 0.014, hx * 2, 10), [0, s * hy, 0], [0, 0, Math.PI / 2]);
    frame.put(brass, new THREE.CylinderGeometry(0.014, 0.014, hy * 2, 10), [s * hx, 0, 0]);
    for (const k of [-1, 1]) frame.put(brass, new THREE.SphereGeometry(0.023, 12, 8), [s * hx, k * hy, 0.002]);
    frame.put(bronze, new THREE.BoxGeometry(0.022, tall * 0.7, 0.03), [s * 0.17, 0, -0.04]);
    // The lamp's two arms, over the head of the board and forward.
    frame.put(brass, new THREE.TorusGeometry(0.045, 0.006, 6, 12, Math.PI).rotateY(Math.PI / 2), [s * 0.26, hy + 0.012, 0.045]);
  }
  frame.put(bronze, new THREE.BoxGeometry(0.4, 0.05, 0.034), [0, 0, -0.045]);
  frame.put(brass, new THREE.CylinderGeometry(0.024, 0.024, 0.62, 12, 1, true, -Math.PI / 2, Math.PI), [0, hy + 0.012, 0.092], [0, 0, Math.PI / 2]);
  frame.done();
  const strip = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.58, 8).rotateZ(Math.PI / 2), basic('#FFE2A8'));
  strip.position.set(0, hy + 0.008, 0.088);
  board.add(strip);
  // Whoever reads it: a light, a ring that opens round it, and a pointer the way they face.
  const here = glow(board, '#FF6A30', 0.085, 0, 0, 0.01, 1);
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.0085, 20), basic('#FF7A34'));
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.0125, 0.0155, 28), basic('#FFD9A8', { transparent: true }));
  const nose = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.007, 0.019, 0, 0.007, 0.019, 0, 0, 0.031, 0], 3)), basic('#FFD9A8'));
  board.add(dot, halo, nose);
  return { here, dot, halo, nose, wide: CHART.wide, tall };
}

// Put the chart's light where the feet are.
export function showFeet(c, feet, t) {
  if (!feet) return;
  const u = Math.min(1, Math.max(0, (feet.x - MAP.x[0]) / (MAP.x[1] - MAP.x[0])));
  const v = Math.min(1, Math.max(0, (feet.z - MAP.z[0]) / (MAP.z[1] - MAP.z[0])));
  const x = (u - 0.5) * c.wide, y = (0.5 - v) * c.tall;
  c.here.position.set(x, y, 0.012);
  c.dot.position.set(x, y, 0.004);
  c.halo.position.set(x, y, 0.004);
  c.nose.position.set(x, y, 0.004);
  c.nose.visible = Number.isFinite(feet.yaw);
  if (c.nose.visible) c.nose.rotation.z = feet.yaw;
  const beat = (t * 0.6) % 1;
  c.halo.scale.setScalar(0.9 + 0.9 * beat);
  c.halo.material.opacity = 1 - beat;
  c.here.material.opacity = 0.55 + 0.25 * Math.sin(t * 3);
}
