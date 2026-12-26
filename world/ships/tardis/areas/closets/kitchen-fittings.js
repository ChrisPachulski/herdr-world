// The boot cupboard's joinery and small things: the great boot's own creases, stays and stitching; what
// holds its posts together; the runner up its stair on brass rods; a braided rug before the stove and a mat
// that asks; what hangs from the balcony's beam; the cobbler's tools; a label on the shelf for whoever looks.
import { THREE, std, canvasTex } from './kit.js';
import { FLOOR_UP, scatter } from './kit.js';
import { bent, sheet, turned } from './kitchen-things.js';
import { along, skin, lifted, MAKES } from './kitchen-boots.js';
import { woolly, bentPile, flatPile, cord as bound, cordWool, squarePath } from '../carpets.js';

const TAU = Math.PI * 2, { sin, cos, PI, abs, max, min, hypot, floor } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const FACE = '"Gill Sans", "Gill Sans MT", "Trebuchet MS", sans-serif', HAND = '"Bradley Hand", "Segoe Script", "Marker Felt", cursive';

///////////////
// The great boot
///////////////

// Where its leather has given: [round it, up it, half its length, how deep, its tilt], in the boot's own
// measure; deep rolls round the ankle, finer ones where the toes bend.
const FOLDS = [
  ...Array.from({ length: 15 }, (_, n) => [scatter(n * 11 + 2), 0.53 + 0.2 * scatter(n * 7 + 1), 0.1 + 0.13 * scatter(n * 3 + 1), 0.0026 + 0.0022 * scatter(n * 5), 0.05 * (scatter(n * 13) - 0.5)]),
  ...Array.from({ length: 9 }, (_, n) => [0.5 + 0.05 * (scatter(n * 5) - 0.5), 0.29 + n * 0.017, 0.12 + 0.05 * scatter(n * 3), 0.0012 + 0.001 * scatter(n * 9), 0]),
];
export function creased(u, v) {
  let out = 0;
  for (const [fu, fv, half, deep, tilt] of FOLDS) {
    let du = u - fu; du -= Math.round(du);
    if (abs(du) > half) continue;
    const t = du / half, on = (v - fv - tilt * t - 0.012 * sin(t * 2.4 + fu * 20) - 0.004 * sin(t * 9 + fv * 40)) / 0.0095, die = (1 - t * t) ** 1.2;
    if (abs(on) < 4) out += deep * die * (-1.25 * Math.exp(-on * on * 1.6) + 0.75 * Math.exp(-((abs(on) - 1.7) ** 2) * 1.1));
  }
  return out;
}

// What is sewn to it: a stay down its back, a counter round the heel, a padded roll at its top with a loop to
// pull it on by, the cap over its toe, a patch where something once bit it; all with thread as thick as string.
export function sewn({ pile, lit, size, brass }) {
  // Over the folds as over the rest, and down into them.
  const on = (s, u, grow = 0) => skin('army', s, u, grow / size + creased(((u % 1) + 1) % 1, along('army', s))).map((v) => v * size);
  // Cut from the same sort of hide as the rest: pored, scratched, darker where hands have been.
  const calf = canvasTex(256, 256, (pen, w, h) => { pen.fillStyle = '#C8BEB2'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 60; k += 1) { const x = scatter(k * 3) * w, y = scatter(k * 5) * h, r = 16 + 50 * scatter(k * 7), g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 2 ? 'rgba(40,20,8,0.34)' : 'rgba(255,240,216,0.22)'); g.addColorStop(1, 'rgba(120,90,60,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, 2 * r, 2 * r); } for (let k = 0; k < 5200; k += 1) { pen.fillStyle = k % 3 ? 'rgba(30,14,6,0.3)' : 'rgba(255,240,220,0.2)'; pen.fillRect(scatter(k * 1.3) * w, scatter(k * 2.9) * h, 1.6, 1.6); } for (let k = 0; k < 26; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(236,206,164,0.4)' : 'rgba(26,12,6,0.4)'; pen.beginPath(); const x = scatter(k * 11) * w, y = scatter(k * 13) * h; pen.moveTo(x, y); pen.lineTo(x + 40 * (scatter(k) - 0.5), y + 30 * (scatter(k * 2) - 0.5)); pen.stroke(); } });
  calf.wrapS = calf.wrapT = THREE.RepeatWrapping; calf.repeat.set(2, 2);
  const cut = (color, rough) => { const m = std(color, { flat: false, rough }); m.map = m.bumpMap = calf; m.bumpScale = 3; return lit(m); };
  const dark = cut('#4A2A16', 0.5), hide = cut('#5E3A20', 0.55), thread = lit(std('#D6BC86', { flat: false, rough: 0.85, emissive: '#1A1208' })), web = lit(std('#8E3A28', { flat: false, rough: 0.9, side: THREE.DoubleSide }));
  const bead = new THREE.CylinderGeometry(0.75, 0.75, 1.7, 5, 1, true), up = new THREE.Vector3(0, 1, 0);
  // A row of stitches through points [s, u], each lying along the row, a long one and a gap.
  const stitches = (points, { every = 0.042, long = 0.026, thick = 0.0052, grow = 0.012 } = {}) => {
    const path = new THREE.CatmullRomCurve3(points.map(([s, u]) => new THREE.Vector3(...on(s, u, grow)))), n = floor(path.getLength() / every);
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.5) / n, p = path.getPointAt(t), d = path.getTangentAt(t), q = new THREE.Quaternion().setFromUnitVectors(up, d), e = new THREE.Euler().setFromQuaternion(q);
      pile.put(thread, bead, p.toArray(), [e.x, e.y, e.z], [thick, long / 2, thick]);
    }
  };
  // A piece of leather laid on: its outline given by where each side of it runs, thick at its edge.
  const laid = (material, rows, cols, at, thick = 0.016) => pile.put(material, sheet(rows, cols, (t, u) => { const edge = min(t, 1 - t, u, 1 - u), [s, r] = at(t, u); return on(s, r, -0.004 + (thick + 0.004) * min(1, edge * 14)); }), [0, 0, 0]);
  laid(dark, 24, 6, (t, u) => [mix(1.6, 7.85, t), mix(0.042, -0.042, u) * (1 + 0.5 * (1 - t) ** 3)], 0.022);
  for (const g of [-1, 1]) stitches(Array.from({ length: 12 }, (_, k) => [mix(1.8, 7.7, k / 11), g * 0.032 * (1 + 0.5 * (1 - k / 11) ** 3)]), { grow: 0.027 });
  const brow = (u) => 3.4 - 2.4 * abs(u / 0.235) ** 2.6;
  laid(hide, 10, 26, (t, u) => { const r = mix(0.235, -0.235, u); return [mix(0.5, brow(r), t), r]; }, 0.014);
  for (const back of [0.16, 0.36]) stitches(Array.from({ length: 17 }, (_, k) => { const r = mix(-0.215, 0.215, k / 16); return [max(0.6, brow(r * 1.05) - back), r]; }), { grow: 0.017 });
  const cap = (r) => 2.62 - 2.1 * abs(r / 0.17) ** 2.4;
  laid(hide, 10, 20, (t, u) => { const r = mix(0.17, -0.17, u); return [mix(0.5, cap(r), t), 0.5 + r]; }, 0.012);
  for (const back of [0.13, 0.27]) stitches(Array.from({ length: 13 }, (_, k) => { const r = mix(-0.155, 0.155, k / 12); return [max(0.6, cap(r * 1.05) - back), 0.5 + r]; }), { grow: 0.015 });
  // The roll at its top, gathered, and the loop.
  const ring = Array.from({ length: 28 }, (_, k) => new THREE.Vector3(...on(7.96, k / 28, 0.004)));
  const roll = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 84, 0.036, 9, true), { position, normal } = roll.attributes;
  for (let i = 0; i < position.count; i += 1) { const a = (floor(i / 10) / 84) * TAU, k = 0.0035 * sin(a * 31) + 0.002 * sin(a * 13 + 1); position.setXYZ(i, position.getX(i) + normal.getX(i) * k, position.getY(i) + normal.getY(i) * k, position.getZ(i) + normal.getZ(i) * k); }
  roll.computeVertexNormals();
  pile.put(dark, roll, [0, 0, 0]);
  stitches(Array.from({ length: 33 }, (_, k) => [7.62, k / 32]), { grow: 0.008, every: 0.05 });
  { const a = on(7.3, 0, 0.03), b = on(8, 0, 0.05); const line = [[a[1], a[2]], [mix(a[1], b[1], 0.6), b[2] - 0.05], [b[1] + 0.12, b[2] - 0.035], [b[1] + 0.13, b[2] + 0.03], [b[1] - 0.02, b[2] + 0.1]].map(([y, z]) => new THREE.Vector3(0, y, z)), path = new THREE.CatmullRomCurve3(line); pile.put(web, sheet(16, 1, (t, u) => { const p = path.getPoint(t); return [(u - 0.5) * 0.085, p.y, p.z]; }), [0, 0, 0]); for (const x of [-0.024, 0.024]) pile.put(brass, new THREE.SphereGeometry(0.012, 10, 6), [x, a[1] + 0.03, a[2] - 0.012]); }
  // Its patch, and the thread round the welt.
  laid(dark, 14, 14, (t, u) => [mix(5.5, 6.75, t) + 0.12 * sin(u * 5), mix(0.79, 0.69, u) + 0.006 * sin(t * 6)], 0.015);
  for (const [from, to] of [[[5.6, 0.782], [6.68, 0.782]], [[6.72, 0.777], [6.64, 0.702]], [[6.64, 0.698], [5.5, 0.698]], [[5.52, 0.702], [5.6, 0.777]]]) stitches([0, 0.33, 0.66, 1].map((t) => [mix(from[0], to[0], t), mix(from[1], to[1], t)]), { grow: 0.017, every: 0.055, long: 0.034, thick: 0.007 });
  const make = MAKES.army;
  for (let k = 0; k < 92; k += 1) { const u = (k + 0.5) / 92, p = skin('army', 0.75, u, 0.0034), q = skin('army', 0.75, u + 0.004, 0.0034), turn = Math.atan2(q[0] - p[0], q[2] - p[2]); pile.put(thread, bead.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(PI / 2, 0, -turn, 'YXZ'))), [p[0] * size, (lifted(make, p[2]) + 0.0006) * size, p[2] * size], [0, 0, 0], [0.006, 0.019, 0.005]); }
}

///////////////
// The hall
///////////////

// Turkey red with indigo stars, for the runner, two pixels to a knot, a turn of it every 1.44 m; and what the
// mat says; and the rug's braids, a strip of each colour.
const runnerPicture = () => canvasTex(288, 576, (pen) => {
  const [w, h] = [256, 512];
  pen.scale(288 / w, 576 / h);
  pen.fillStyle = '#7E1F1C'; pen.fillRect(0, 0, w, h);
  for (const [x, wide, ink] of [[0, 16, '#241A2A'], [16, 6, '#C89A48'], [22, 18, '#1E3A4A'], [40, 5, '#C89A48']]) { pen.fillStyle = ink; pen.fillRect(x, 0, wide, h); pen.fillRect(w - x - wide, 0, wide, h); }
  for (let y = 0; y < h; y += 32) { pen.fillStyle = '#D8B068'; for (const x of [31, w - 31]) { pen.beginPath(); pen.moveTo(x, y + 6); pen.lineTo(x + 6, y + 16); pen.lineTo(x, y + 26); pen.lineTo(x - 6, y + 16); pen.fill(); } }
  for (let k = 0; k < 2; k += 1) { const y = k * 256 + 128;
    for (const [r, ink] of [[66, '#C89A48'], [60, '#1E3A4A'], [44, '#C89A48'], [39, '#7E1F1C'], [22, '#D8B068'], [15, '#241A2A']]) { pen.fillStyle = ink; pen.beginPath(); for (let q = 0; q < 16; q += 1) { const a = (q / 16) * TAU, d = r * (q % 2 ? 0.82 : 1); pen.lineTo(w / 2 + cos(a) * d, y + sin(a) * d * 1.25); } pen.fill(); }
    pen.fillStyle = '#C89A48'; for (const [dx, dy] of [[-48, -104], [48, -104], [-48, 104], [48, 104], [0, 128]]) { pen.beginPath(); pen.ellipse(w / 2 + dx, y + dy, 9, 15, dx * 0.01, 0, TAU); pen.fill(); } }
  // Dye lots, and here and there a knot of whatever wool was nearest.
  for (let y = 0; y < h; y += 32) { pen.fillStyle = scatter(y + 3) > 0.5 ? 'rgba(20,6,6,0.12)' : 'rgba(255,190,140,0.05)'; pen.fillRect(0, y, w, 32); }
  for (let q = 0; q < 420; q += 1) { pen.fillStyle = q % 2 ? 'rgba(20,8,8,0.3)' : 'rgba(255,214,160,0.2)'; pen.fillRect(floor(scatter(q * 1.7) * 128) * 2, floor(scatter(q * 3.1) * 256) * 2, 2, 2); }
});
const matPicture = () => canvasTex(560, 344, (pen) => {
  const [w, h] = [512, 314];
  pen.scale(560 / w, 344 / h);
  pen.fillStyle = '#A8804A'; pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#33200F'; pen.lineWidth = 14; pen.strokeRect(26, 26, w - 52, h - 52);
  pen.fillStyle = '#33200F'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
  pen.font = '700 62px ' + FACE; pen.fillText('WIPE YOUR FEET', w / 2, h * 0.42, w - 100);
  pen.font = '700 38px ' + FACE; pen.fillText('ALL OF THEM', w / 2, h * 0.68, w - 160);
  // No two bristles of it one colour.
  for (let q = 0; q < 5200; q += 1) { pen.fillStyle = ['rgba(40,24,10,0.3)', 'rgba(232,196,132,0.28)', 'rgba(110,70,34,0.3)'][q % 3]; pen.fillRect(scatter(q * 1.7) * w, scatter(q * 3.1) * h, 3.6, 3.6); }
});
const RAGS = ['#6E2A28', '#3A4A66', '#B8A070', '#4A5A3C', '#8A5A34', '#34303A', '#A84A34', '#6A7A84'];
const braidPicture = () => canvasTex(128, 512, (pen, w, h) => {
  RAGS.forEach((ink, k) => {
    const y0 = k * 64;
    pen.fillStyle = '#1A120C'; pen.fillRect(0, y0, w, 64);
    for (let q = -1; q < 5; q += 1) for (const s of [-1, 1]) { pen.fillStyle = q % 3 === 1 && s > 0 ? RAGS[(k + 3) % 8] : ink; pen.save(); pen.translate(q * 32 + (s > 0 ? 16 : 0), y0 + 32 + s * 13); pen.rotate(s * 0.62); pen.beginPath(); pen.ellipse(0, 0, 23, 11, 0, 0, TAU); pen.fill(); pen.fillStyle = 'rgba(255,240,214,0.2)'; pen.beginPath(); pen.ellipse(-2, -4, 17, 3, 0, 0, TAU); pen.fill(); pen.restore(); }
  });
});

// Every card on the racks, in one hand and another.
const CARDS = ['ARMY, MISC.', 'BROWN, WET', 'BROWN, DRY', 'SKARO (BOILED)', 'ONE LEFT', 'ONE RIGHT', 'HOPPING', 'BROGUES', 'TOO LOUD', 'TIBET 1935', 'TOO SMALL NOW', 'TOO BIG YET', 'LENT TO JAMIE', 'NOT SHOES', 'SQUEAK', 'DANCING', 'RUNNING AWAY', 'RUNNING TO', 'VORTIS, 6 FEET', 'GALOSHES', 'WEDDINGS', 'FUNERALS', 'BITES', 'GOBI', 'WELLINGTON’S', 'WELLINGTONS', 'MARS (RINSE)', 'ORDINARY', 'MONDAYS', 'SPATS', 'CHEESE?', 'VENICE, DAMP', 'HERS', 'HIS', 'THEIRS', 'IBSEN’S', 'ROMANA, NO', 'NO HEELS', 'ALL HEEL', 'CRICKET', 'MUD: EARTH', 'MUD: OTHER', 'LEFT ON BUS', 'FOUND ON MOON', 'THURSDAY', 'POINTY', 'VERY POINTY', 'TO MEND', 'MENDED', 'BEYOND HELP', 'SNOW', 'LAVA', 'STILTS (SHORT)', 'ACE. HANDS OFF', 'BORROWED', 'RETURN BY 1812', 'CLOGS, SINGING', 'CLOGS, QUIET', 'ASK FIRST', 'DO NOT ASK', 'SPARE', 'SPARE SPARES', 'SUEDE. KEEP DRY', 'SUEDE. TOO LATE'];
export function cards({ lit, brass, pile }) {
  const face = lit(Object.assign(std('#FFFFFF', { flat: false, rough: 0.8, emissive: '#FFFFFF', ei: 0.05 }), { map: canvasTex(1024, 1024, (pen) => {
    CARDS.forEach((words, k) => { const [x, y] = [(k % 4) * 256, floor(k / 4) * 64]; pen.fillStyle = ['#E8DCBC', '#DCCCA4', '#EEE6D0', '#D8C49A'][(k * 7) % 4]; pen.fillRect(x, y, 256, 64); pen.strokeStyle = 'rgba(120,70,30,0.35)'; pen.lineWidth = 2; pen.strokeRect(x + 5, y + 5, 246, 54); pen.fillStyle = k % 5 === 2 ? '#7A1E1A' : '#221A2A'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.font = k % 3 ? '700 36px ' + HAND : '700 32px ' + FACE; pen.fillText(words, x + 128, y + 34, 226); });
  }) }), 'racks');
  face.emissiveMap = face.map;
  let next = 0;
  // In its brass holder on a shelf's edge: `at` its middle, `turn` the way it faces.
  return (at, turn) => {
    const k = (next += 1) * 19 % 64, g = new THREE.PlaneGeometry(0.096, 0.024), uv = g.attributes.uv, out = [sin(turn), cos(turn)];
    for (let i = 0; i < 4; i += 1) uv.setXY(i, ((k % 4) + uv.getX(i)) / 4, 1 - (floor(k / 4) + 1 - uv.getY(i)) / 16);
    pile.put(brass, new THREE.PlaneGeometry(0.108, 0.034), [at[0] + out[0] * 0.003, at[1], at[2] + out[1] * 0.003], [0, turn, 0]);
    pile.put(face, g, [at[0] + out[0] * 0.0036, at[1], at[2] + out[1] * 0.0036], [0, turn, 0]);
  };
}

// The posts' own work: a stepped cap and foot, pegs through each joint, a strap of iron, a wheel cut in the oak.
export function posted({ pile, oak, iron, pale }, x, d, k) {
  const box = (m, y, h, w) => pile.put(m, new THREE.CylinderGeometry(w * 0.7071, w * 0.7071 + 0.008, h, 4, 1).rotateY(PI / 4), [x, y, -d]);
  box(oak, 2.6, 0.05, 0.215); box(oak, 2.555, 0.03, 0.195); box(oak, 0.175, 0.05, 0.215); box(oak, 0.21, 0.025, 0.195);
  for (const y of k % 2 ? [0.5, 1.66] : [1.7]) { for (let q = 0; q < 4; q += 1) { const a = (q * PI) / 2; pile.put(iron, new THREE.BoxGeometry(0.096, 0.038, 0.006), [x + sin(a) * 0.0832, y, -d + cos(a) * 0.0832], [0, a, 0]); for (const s of [-0.036, 0.036]) pile.put(iron, new THREE.OctahedronGeometry(0.0045, 0), [x + sin(a) * 0.085 + cos(a) * s, y, -d + cos(a) * 0.085 - sin(a) * s]); } }
  for (let q = 0; q < 4; q += 1) {
    const a = (q * PI) / 2, face = (u, y, out = 0.086) => [x + sin(a) * out + cos(a) * u, y, -d + cos(a) * out - sin(a) * u];
    for (const [u, y] of [[-0.035, 1.98], [0.03, 2.05], [0.0, 2.47]]) pile.put(oak, new THREE.CylinderGeometry(0.0125, 0.0135, 0.014, 7).rotateX(PI / 2), face(u, y, 0.089), [0, a, 0.3 * k]);
    // A wheel of leaves, each post its own number of them.
    const n = 5 + (k % 4), y = 1.38;
    pile.put(oak, new THREE.TorusGeometry(0.044, 0.0055, 4, 18), face(0, y, 0.083), [0, a, 0]);
    pile.put(oak, new THREE.TorusGeometry(0.014, 0.005, 3, 9), face(0, y, 0.083), [0, a, 0]);
    for (let i = 0; i < n; i += 1) { const b = (i / n) * TAU + k; pile.put(oak, new THREE.OctahedronGeometry(1.1, 0), face(sin(b) * 0.029, y + cos(b) * 0.029, 0.083), [0, a, -b], [0.007, 0.013, 0.005]); }
  }
}

export function fittings({ room, lit, pile, blot, boots, iron, brass, oak, pale, plain, STAIR, DECK, EDGE }) {
  // The runner, over every nosing and into every corner, a brass rod across each.
  {
    const go = (STAIR.to - STAIR.from) / STAIR.steps, up = DECK / STAIR.steps, x = 0.98, wide = 0.72, turn = 1.44, line = [[STAIR.from - 0.004, 0.006]];
    for (let k = 0; k < STAIR.steps; k += 1) { const y = (k + 0.5) * up, d = STAIR.from + k * go; line.push([d - 0.002, y - 0.071], [d - 0.024, y - 0.036], [d - 0.029, y - 0.012], [d - 0.022, y + 0.004], [d + 0.03, y + 0.006], [d + go * 0.6, y + 0.006], [d + go - 0.014, y + 0.008]); }
    const wool = std('#FFFFFF', { flat: false, rough: 0.96 });
    wool.map = runnerPicture(); wool.map.wrapT = THREE.RepeatWrapping;
    lit(woolly(wool, { size: [wide, turn], tall: 0.011, cell: wide / 144, bald: 0.5, by: 'boot cupboard', wear: 'thin += 0.6 * exp(-pow(rug.x * 7.5, 2.0)) * smoothstep(0.3, 0.75, woolNoise(vWool * vec2(3.0, 1.7) + 11.0));' }));
    // One length of it from the flags to the balcony, climbing away from the door.
    const { pile: face, edge } = bentPile(line, 0, wide, 0.009, [wide, turn]);
    pile.put(wool, face, [x, 0, 0], [0, PI / 2, 0]);
    pile.put(lit(cordWool(['#241A2A', '#241A2A', '#8A6428'])), edge, [x, 0, 0], [0, PI / 2, 0]);
    for (let k = 1; k < STAIR.steps; k += 1) { const y = (k + 0.5) * up - up + 0.022, d = STAIR.from + k * go - 0.022; pile.put(brass, new THREE.CylinderGeometry(0.0075, 0.0075, wide + 0.09, 8).rotateZ(PI / 2), [x, y, -d]); for (const s of [-1, 1]) { pile.put(brass, new THREE.SphereGeometry(0.013, 8, 6), [x + s * (wide / 2 + 0.05), y, -d], [0, 0, 0], [1.5, 1, 1]); pile.put(brass, new THREE.TorusGeometry(0.012, 0.004, 5, 10).rotateY(PI / 2), [x + s * (wide / 2 + 0.018), y, -d]); } }
  }
  // Brackets cut along the stair's outer string, one to a step.
  for (let k = 1; k < STAIR.steps - 1; k += 1) {
    const go = (STAIR.to - STAIR.from) / STAIR.steps, up = DECK / STAIR.steps, d = STAIR.from + (k + 0.45) * go, y = (k + 0.5) * up - 0.12;
    pile.put(pale, new THREE.TorusGeometry(0.036, 0.0085, 5, 16, 4.6), [STAIR.x - 0.034, y, -d], [0, -PI / 2, 0.6]);
    pile.put(pale, new THREE.TorusGeometry(0.017, 0.007, 5, 12, 4.6), [STAIR.x - 0.034, y + 0.02, -d - 0.05], [0, -PI / 2, 2.8]);
    pile.put(brass, new THREE.SphereGeometry(0.0085, 7, 5), [STAIR.x - 0.036, y, -d]);
  }
  // A rug of everybody's old clothes, plaited and sewn round and round, where one stands to get warm.
  {
    const rag = lit(std('#FFFFFF', { flat: false, rough: 0.96 })); rag.map = rag.bumpMap = braidPicture(); rag.map.wrapS = THREE.RepeatWrapping; rag.bumpScale = 3;
    const [cx, cd, turn] = [-1.55, 6.92, 0.37], rings = 10, wide = 0.062, half = 0.42;
    for (let r = 0; r < rings; r += 1) {
      const R = (r + 0.5) * wide + 0.012, whole = 4 * half + TAU * R, n = max(16, floor(whole / 0.085)), row = (r * 3 + floor(r / 3)) % 8;
      const at = (s, out) => { let q = ((s % whole) + whole) % whole; const o = R + out; if (q < 2 * half) return [q - half, o]; q -= 2 * half; if (q < PI * R) { const a = q / R; return [half + sin(a) * o, cos(a) * o]; } q -= PI * R; if (q < 2 * half) return [half - q, -o]; q -= 2 * half; const a = q / R; return [-half - sin(a) * o, -cos(a) * o]; };
      pile.put(rag, sheet(n, 4, (t, u) => { const wave = 0.0035 * sin(t * whole * 41), [a, b] = at(t * whole, (0.5 - u) * wide * 1.04 + 0.004 * sin(t * whole * 7 + r * 2)); return [a, 0.003 + (0.014 + wave) * max(0, 1 - (2 * u - 1) ** 4) + 0.002 * sin(a * 5 + b * 3), b]; }, (i, j) => [((i / n) * whole) / 0.17, 1 - (row + 0.06 + (j / 4) * 0.88) / 8]), [cx, FLOOR_UP, -cd], [0, turn, 0]);
    }
    blot.put(cx, -cd, 2.5, 1.9, turn);
  }
  // The mat.
  {
    // Coconut fibre, as coarse as a brush, its words tufted right through it.
    const coir = std('#FFFFFF', { flat: false, rough: 1 }), size = [0.98, 0.602], at = [0.02, FLOOR_UP, -3.72], turn = [0, 0.05, 0];
    coir.map = matPicture();
    lit(woolly(coir, { size, tall: 0.02, cell: 0.007, bald: 0, plush: 0.55, nap: 0.1, by: 'coir', wear: 'thin += 0.75 * max(smoothstep(0.1, 0.05, length((rug - vec2(-0.15, -0.1)) * vec2(1.0, 0.45))), smoothstep(0.1, 0.05, length((rug - vec2(0.13, -0.07)) * vec2(1.0, 0.45))));' }));
    pile.put(coir, flatPile(...size, 0.019), at, turn);
    pile.put(lit(cordWool(['#5A3E20'])), bound(squarePath(size[0] / 2, size[1] / 2, 0.012), 0.017, 0.02), at, turn);
    blot.put(0.02, -3.72, 1.3, 0.9);
  }
  // On hooks along the balcony's beam, over everybody's head: pairs tied by their laces, skates, a coil, two snowshoes.
  const beam = EDGE + 0.12, cord = lit(std('#A8906A', { flat: false, rough: 0.95 })), steel = lit(std('#A8ACB2', { flat: false, rough: 0.24, metal: 0.85, emissive: '#0A0A0C' })), gut = lit(std('#C8A468', { flat: false, rough: 0.8 }));
  const hook = (d) => { pile.put(iron, bent([[beam - 0.02, 2.72, -d], [beam + 0.03, 2.71, -d], [beam + 0.045, 2.67, -d], [beam + 0.03, 2.645, -d], [beam + 0.012, 2.66, -d]], 0.0055, 9, 6), [0, 0, 0]); return [beam + 0.032, 2.645, -d]; };
  for (const [d, make, dye, size] of [[4.25, 'canvas', '#2B446E', 0.86], [5.85, 'suede', '#5E4A38', 0.9], [8.7, 'button', '#601D2D', 0.9], [9.85, 'clog', '#E4B83F', 0.8], [11.5, 'canvas', '#801F32', 0.62]]) {
    const [hx, hy, hz] = hook(d);
    for (const s of [-1, 1]) { const drop = 0.2 + 0.06 * scatter(d + s), at = [hx + 0.015, hy - drop - 0.08, hz + s * 0.065]; boots.put({ make, right: s < 0, at, yaw: 0.35 * s + 0.5, pitch: 0.55, dye, size, dust: 0.2 }); pile.put(cord, bent([[hx, hy, hz], [hx + 0.006, hy - drop * 0.4, hz + s * 0.03], [at[0], at[1] + 0.1, at[2]]], 0.0035, 6, 5), [0, 0, 0]); }
  }
  for (const [d, lean] of [[7.05, 0.05], [7.22, -0.06]]) {
    const [hx, hy, hz] = hook(d), at = (a, b) => [hx + 0.006 * a, hy - 0.27 - b * 0.25, hz + a * 0.105 + lean * b];
    pile.put(pale, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, k) => { const a = (k / 14) * TAU; return new THREE.Vector3(...at(sin(a) * (1 - 0.25 * max(0, -cos(a))), -cos(a))); }), true), 34, 0.008, 6, true), [0, 0, 0]);
    for (let k = 0; k < 6; k += 1) { const b = -0.75 + k * 0.3, w = 0.94 * Math.sqrt(max(0, 1 - b * b)); pile.put(gut, bent([at(-w, b), at(0, b + 0.03), at(w, b)], 0.0028, 3, 4), [0, 0, 0]); if (k < 5) for (const s of [-1, 1]) pile.put(gut, bent([at(s * w, b), at(0, b + 0.17), at(-s * w * 0.7, b + 0.3)], 0.0024, 3, 4), [0, 0, 0]); }
  }
  { const [hx, hy, hz] = hook(10.35); for (let k = 0; k < 6; k += 1) pile.put(cord, new THREE.TorusGeometry(0.13 - 0.007 * (k % 3), 0.011, 6, 26).scale(0.8, 1.25, 1).rotateY(PI / 2), [hx + 0.02 * (k % 2) + 0.006 * k, hy - 0.165, hz + 0.008 * sin(k * 3)], [0.05 * sin(k * 2), 0.12 * cos(k), 0]); pile.put(cord, bent([[hx - 0.03, hy - 0.2, hz], [hx + 0.02, hy - 0.215, hz + 0.1], [hx + 0.06, hy - 0.2, hz], [hx + 0.02, hy - 0.19, hz - 0.1]], 0.01, 16, 6, true), [0, 0, 0]); }
  { // Skates, blades out.
    const [hx, hy, hz] = hook(6.45);
    for (const s of [-1, 1]) { const y = hy - 0.24 - 0.03 * s, z = hz + s * 0.06; pile.put(cord, bent([[hx, hy, hz], [hx + 0.01, y + 0.13, z], [hx + 0.01, y + 0.04, z]], 0.0035, 6, 5), [0, 0, 0]); pile.put(oak, new THREE.BoxGeometry(0.06, 0.02, 0.22), [hx + 0.012, y, z], [1.25, 0, 0]); pile.put(steel, bent([[hx + 0.035, y + 0.13, z - 0.02], [hx + 0.045, y + 0.02, z - 0.045], [hx + 0.045, y - 0.09, z - 0.03], [hx + 0.045, y - 0.15, z + 0.01], [hx + 0.045, y - 0.145, z + 0.05]], 0.005, 14, 5), [0, 0, 0], [1, 1, 1]); }
  }
}

///////////////
// The cobbler's tools
///////////////

// Each hung by its head from a nail on the board, whose face is at x = `face`: along, up and out from there.
export function tools({ pile, steel, pale, oak, brass, dark }, face, hung) {
  const cutOut = (points, thick) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b))), { depth: thick, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 8 });
  hung.forEach(({ d, y }, k) => {
    const put = (m, g, [u, v, w] = [0, 0, 0], roll = 0) => pile.put(m, g.rotateZ(roll).translate(u, v, w).rotateY(PI / 2), [face + 0.012, y, -d]);
    const haft = (m, long, thick, from = 0) => put(m, turned([[thick * 0.5, 0], [thick * 0.95, long * 0.08], [thick, long * 0.4], [thick * 0.62, long * 0.8], [thick * 0.7, long]], 12), [0, from, 0.014]);
    put(steel, new THREE.CylinderGeometry(0.0035, 0.0035, 0.04, 6).rotateX(PI / 2), [0, 0.02, 0.01]);
    if (k === 0) { haft(pale, 0.11, 0.019, -0.13); put(brass, new THREE.CylinderGeometry(0.009, 0.011, 0.018, 10), [0, -0.138, 0.014]); put(steel, new THREE.ConeGeometry(0.0055, 0.14, 8).rotateX(PI), [0, -0.216, 0.014]); }
    if (k === 1) { haft(oak, 0.12, 0.018, -0.12); put(steel, cutOut([...Array.from({ length: 13 }, (_, i) => { const a = PI + (i / 12) * PI; return [cos(a) * 0.066, sin(a) * 0.062]; }), [0.03, -0.012], [0.01, 0.0], [0.008, 0.03], [-0.008, 0.03], [-0.01, 0.0], [-0.03, -0.012]], 0.003), [0, -0.15, 0.012]); }
    if (k === 2 || k === 7) { // the hammers: a broad round face one side, a thin long peen the other; and the other a mallet of rawhide
      put(pale, turned([[0.016, -0.34], [0.018, -0.32], [0.013, -0.2], [0.0105, -0.05], [0.0125, 0.02]], 12), [0, 0, 0.018]);
      if (k === 2) { put(steel, turned([[0, 0], [0.026, 0.001], [0.027, 0.008], [0.014, 0.022], [0.013, 0.05]], 18), [0.055, -0.004, 0.018], PI / 2); put(steel, new THREE.CylinderGeometry(0.014, 0.014, 0.04, 12).rotateZ(PI / 2), [0, -0.004, 0.018]); put(steel, cutOut([[0, 0.012], [-0.06, 0.004], [-0.085, -0.014], [-0.088, -0.018], [-0.055, -0.012], [0, -0.012]], 0.018), [-0.012, -0.004, 0.009]); }
      else { put(oak, new THREE.CylinderGeometry(0.032, 0.032, 0.12, 18).rotateZ(PI / 2), [0, 0, 0.034]); for (const s of [-1, 1]) put(brass, new THREE.CylinderGeometry(0.0335, 0.0335, 0.008, 18).rotateZ(PI / 2), [s * 0.045, 0, 0.034]); }
    }
    if (k === 3) { // lasting pincers
      for (const s of [-1, 1]) { put(steel, bent([[s * 0.006, -0.02, 0], [s * 0.034, -0.08, 0], [s * 0.026, -0.17, 0], [s * 0.034, -0.235, 0]], 0.0062, 14, 7), [0, 0, 0.012]); put(steel, cutOut([[0, 0], [s * 0.024, 0.012], [s * 0.028, 0.034], [s * 0.012, 0.055], [s * 0.001, 0.052], [s * 0.001, 0.04], [s * 0.012, 0.03], [s * 0.008, 0.016]].slice(0, s > 0 ? 8 : 8), 0.009), [0, -0.03, 0.008]); }
      put(brass, new THREE.CylinderGeometry(0.009, 0.009, 0.02, 10).rotateX(PI / 2), [0, -0.024, 0.014]);
    }
    if (k === 4) { haft(pale, 0.1, 0.017, -0.11); put(steel, new THREE.CylinderGeometry(0.0055, 0.0045, 0.1, 8), [0, -0.16, 0.014]); put(steel, turned([[0.004, 0], [0.018, 0.012], [0.02, 0.024], [0.006, 0.034]], 14), [0, -0.238, 0.014]); }
    if (k === 5) { haft(oak, 0.1, 0.018, -0.11); put(steel, cutOut([[-0.014, 0], [0.014, 0], [0.012, -0.2], [0, -0.212], [-0.012, -0.2]], 0.005), [0, -0.11, 0.011]); for (let q = 0; q < 14; q += 1) put(dark, new THREE.BoxGeometry(0.022, 0.0016, 0.001), [0, -0.125 - q * 0.0135, 0.0195], q % 2 ? 0.35 : -0.35); }
    if (k === 6) { haft(pale, 0.11, 0.016, -0.12); for (const s of [-1, 1]) put(steel, new THREE.BoxGeometry(0.002, 0.05, 0.007), [s * 0.005, -0.142, 0.014]); put(brass, new THREE.CylinderGeometry(0.022, 0.022, 0.003, 22).rotateZ(PI / 2), [0, -0.172, 0.014]); for (let q = 0; q < 14; q += 1) { const a = (q / 14) * TAU; put(brass, new THREE.ConeGeometry(0.0022, 0.007, 4).rotateX(a), [0, -0.172 + cos(a) * 0.0245, 0.014 + sin(a) * 0.0245]); } }
    if (k === 8) { // shears
      for (const s of [-1, 1]) { put(dark, new THREE.TorusGeometry(0.022, 0.0055, 7, 18).scale(0.8, 1.2, 1), [s * 0.022, -0.03, 0.012], s * 0.2); put(steel, cutOut([[-0.009, 0], [0.007, 0], [0.004, -0.17], [0, -0.182], [-0.003, -0.17]], 0.003), [s * 0.004, -0.085, s > 0 ? 0.01 : 0.0145], s * 0.07); put(dark, new THREE.CylinderGeometry(0.0055, 0.006, 0.05, 8), [s * 0.01, -0.07, 0.012], -s * 0.32); }
      put(brass, new THREE.CylinderGeometry(0.007, 0.007, 0.014, 10).rotateX(PI / 2), [0, -0.1, 0.014]);
    }
  });
}

// What else is out on the bench: a glue pot with its brush stood in it, a horsehair brush, tins of polish with
// one lid off, tacks spilt from their box, and the tickets on their spike.
export function benchTop({ pile, lit, pale, oak, iron, brass, steel }, X, D, top) {
  const put = (m, g, [x, y, d], turn) => pile.put(m, g, [X + x, top + y, -D - d], turn), tone = (c, rough, o = {}) => lit(std(c, { flat: false, rough, ...o }));
  put(iron, turned([[0, 0.002], [0.05, 0], [0.058, 0.02], [0.056, 0.07], [0.06, 0.076], [0.053, 0.074], [0.05, 0.03]], 22), [-0.12, 0, 0.18]);
  put(tone('#7A4A1C', 0.12), new THREE.CircleGeometry(0.051, 20).rotateX(-PI / 2), [-0.12, 0.062, 0.18]);
  put(iron, bent([[0.058, 0.055, 0], [0.12, 0.07, 0.01], [0.19, 0.075, 0.012]], 0.007, 8, 7), [-0.12, 0, 0.18], [0, 0.9, 0]);
  put(pale, new THREE.CylinderGeometry(0.0075, 0.01, 0.2, 9), [-0.095, 0.13, 0.17], [0.25, 0, -0.35]);
  put(oak, new THREE.CylinderGeometry(0.03, 0.03, 0.19, 18).rotateX(PI / 2).scale(1, 0.62, 1), [0.1, 0.052, -0.28], [0, 0.5, 0]);
  const hair = tone('#1E1610', 0.9); for (let k = 0; k < 24; k += 1) put(hair, new THREE.CylinderGeometry(0.0055, 0.0085, 0.034, 5, 1, true), [0.1 + 0.017 * ((k % 3) - 1) * cos(0.5) + sin(0.5) * -0.007 * (floor(k / 3) - 3.5) * 3.2, 0.018, -0.28 + 0.017 * ((k % 3) - 1) * sin(0.5) + cos(0.5) * 0.007 * (floor(k / 3) - 3.5) * 3.2], [0.08 * sin(k * 5), 0, 0.08 * cos(k * 3)]);
  [['#8E2A1E', 0.02, 0.36], ['#1E3A2A', -0.02, 0.44], ['#B08A34', 0.05, 0.47]].forEach(([c, x, d], k) => {
    put(tone(c, 0.3, { metal: 0.35 }), turned([[0, 0], [0.036, 0], [0.038, 0.004], [0.038, 0.02], [0.034, 0.022], [0.033, 0.014], [0, 0.013]], 24), [x - 0.1, 0, d - 0.1]);
    if (k) { put(tone(c, 0.3, { metal: 0.35 }), turned([[0, 0.026], [0.0385, 0.026], [0.0395, 0.012]].reverse(), 24), [x - 0.1, 0, d - 0.1]); put(brass, new THREE.TorusGeometry(0.024, 0.002, 5, 22).rotateX(PI / 2), [x - 0.1, 0.027, d - 0.1]); }
    else { put(tone('#24100A', 0.35), new THREE.CircleGeometry(0.033, 20).rotateX(-PI / 2), [x - 0.1, 0.016, d - 0.1]); put(tone(c, 0.3, { metal: 0.35 }), turned([[0, 0.012], [0.0385, 0.012], [0.0395, 0]].reverse(), 24), [x + 0.0, 0.03, d - 0.12], [0.2, 0, -1.1]); }
  });
  for (let k = 0; k < 26; k += 1) { const a = scatter(k * 3) * TAU, r = 0.09 * Math.sqrt(scatter(k * 7)); put(brass, new THREE.ConeGeometry(0.0035, 0.011, 5), [0.18 + r * cos(a), 0.004, -0.55 + r * sin(a)], [1.5, 0, a * 3]); }
  put(steel, new THREE.CylinderGeometry(0.0018, 0.0018, 0.13, 6), [-0.2, 0.07, 0.62]); put(oak, turned([[0, 0.02], [0.036, 0.018], [0.04, 0]].reverse(), 20), [-0.2, 0, 0.62]);
  const slip = canvasTex(256, 128, (pen, w, h) => { pen.fillStyle = '#E8DCBC'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#2A2238'; pen.textAlign = 'center'; pen.font = '700 34px ' + HAND; pen.fillText('left heel, again', w / 2, 52, w - 24); pen.font = '700 26px ' + HAND; pen.fillText('will call: 1746', w / 2, 94, w - 24); });
  const paper = tone('#FFFFFF', 0.85, { side: THREE.DoubleSide }); paper.map = slip;
  for (let k = 0; k < 7; k += 1) put(paper, new THREE.PlaneGeometry(0.1, 0.05, 4, 1).rotateX(-PI / 2), [-0.2 + 0.004 * sin(k * 3), 0.028 + k * 0.006, 0.62 + 0.004 * cos(k * 5)], [0.05 * sin(k), PI / 2 + 0.7 * sin(k * 2.3), 0.04 * cos(k)]);
}
