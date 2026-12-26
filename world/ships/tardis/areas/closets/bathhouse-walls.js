// What is on the bath house's walls, in the round: a library of soaps, a case of shaving things, three deep boxes of
// what the sea leaves, reliefs in glazed clay, a rail of brushes by the shower.
import { THREE, showcase, block, moulded, turned, ball, hoop, rod, swept, plateOn, ticketOn, chance, gallifreyan, TAU } from './showcase.js';
import { frameOf } from './ward-walls.js';

const outline = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const pressed = (shape, deep, b = 0.003) => new THREE.ExtrudeGeometry(shape, { depth: deep, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 10 });

///////////////
// Soaps
///////////////

const SOAPS = ['Violet', 'Pumice|(real moon)', 'Coal tar', 'Lemon', 'Rain', 'Lavender', 'Old books', 'Seaweed', 'Rose', 'Carbolic', 'Toast', 'Lime', 'Honey', 'Frost', 'Engine', 'Almond', 'Banana', 'Starlight', 'Peat', 'Nothing|at all'];
const INKS = ['#8A62C0', '#9A9488', '#3A2A22', '#F0D24A', '#8CC0DC', '#B09AD8', '#A8824A', '#2E7A62', '#E08CA0', '#B8301E', '#C88A4A', '#A8C840', '#E8A830', '#DCEFF4', '#3A4450', '#EADFC4', '#F4DC5A', '#C8D8FF', '#5A4228', '#E8F0EC'];
export function soaps(parent, at, turn, time) {
  const [w, h, d] = [1.36, 0.98, 0.16];
  const floors = [0.0, 0.245, 0.49, 0.735];
  const s = showcase(parent, { name: 'bathroom-soaps', at, turn, low: [-w / 2, 0, 0.012], high: [w / 2, h, d], boards: [0.23, 0.475, 0.72, h], sky: '#4C5048', power: 0.95, fill: 0.55, key: [-0.4, 1.9, 1.8], time });
  s.sheet(1024, 520, (pen) => { plateOn(pen, 0, 0, 1024, 120, 'THE SOAP LIBRARY', 'QUIET PLEASE. SOME ARE SETTING'); SOAPS.forEach((words, k) => ticketOn(pen, (k % 7) * 146, 126 + Math.floor(k / 7) * 84, 142, 80, k, words)); });
  s.put({ color: '#0C3A34', rough: 0.3, kind: 1 }, new THREE.PlaneGeometry(w, h), [0, h / 2, 0.012]);
  for (let k = 1; k < 9; k += 1) s.put('ebony', block(0.004, h, 0.004, 0.001), [-w / 2 + (k * w) / 9, h / 2, 0.014]);
  for (const x of [-1, 1]) s.put('walnut', block(0.028, h, d, 0.005), [x * (w / 2 + 0.014), h / 2, d / 2]);
  frameOf(s, 'walnut', w, h, 0, d, 0.052);
  // An arched head with a shell carved in it.
  const head = new THREE.Shape(); head.moveTo(-w / 2 - 0.05, 0); head.quadraticCurveTo(-0.25, 0.02, -0.2, 0.09); head.quadraticCurveTo(0, 0.24, 0.2, 0.09); head.quadraticCurveTo(0.25, 0.02, w / 2 + 0.05, 0); head.closePath();
  s.put('walnut', pressed(head, 0.05, 0.006), [0, h + 0.05, 0.06]);
  for (let k = 0; k < 9; k += 1) { const a = (k - 4) * 0.3; s.put('gold', turned([[0, 0], [0.007, 0.01], [0.012, 0.055], [0.0105, 0.07], [0, 0.078]], 10), [Math.sin(a) * 0.012, h + 0.075, 0.118], [0, 0, -a], [1, 1, 0.55]); }
  s.put('gold', ball(0.014, 14), [0, h + 0.074, 0.122]);
  s.put('brass', block(0.66, 0.082, 0.008, 0.003), [0, -0.1, 0.02]);
  s.print([0, 0, 1, 120 / 520], new THREE.PlaneGeometry(0.64, 0.072), [0, -0.1, 0.0245], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  for (const y of floors.slice(1)) { s.put('marble', block(w, 0.016, d - 0.016, 0.004), [0, y - 0.008, d / 2 - 0.004]); s.rail(-w / 2 + 0.01, w / 2 - 0.01, y, d - 0.014, 0.17, 0.022); }
  s.rail(-w / 2 + 0.01, w / 2 - 0.01, 0, d - 0.014, 0.17, 0.022);
  for (let k = 0; k < 20; k += 1) {
    const ink = INKS[k], wax = { color: ink, rough: 0.28, glow: 0.05 }, [px, py] = [((k % 5) - 2) * 0.262, floors[3 - Math.floor(k / 5)]];
    s.foot(px, py, 0.07, 0.1);
    s.in([px, py, 0.07], [0, 0, 0], () => {
    const [x, y, z] = [0, 0, 0];
    // Its dish: china, or a slab of slate, or a brass grid, or a shell.
    const dish = k % 4;
    if (dish === 0) s.put({ color: '#EFE8DA', rough: 0.08 }, turned([[0.05, 0], [0.056, 0.005], [0.07, 0.014], [0.074, 0.02], [0.066, 0.016], [0, 0.01]], 30), [x, y, z], [0, 0, 0], [1.15, 1, 0.8]);
    else if (dish === 1) s.put({ color: '#2A3034', rough: 0.5, kind: 4 }, block(0.15, 0.014, 0.1, 0.003), [x, y + 0.007, z]);
    else if (dish === 2) { for (let i = 0; i < 6; i += 1) s.put('brass', rod(0.0022, 0.085, 6), [x - 0.055 + i * 0.022, y + 0.013, z], [Math.PI / 2, 0, 0]); s.put('brass', swept([[x - 0.066, y + 0.013, z - 0.042], [x + 0.066, y + 0.013, z - 0.042], [x + 0.066, y + 0.013, z + 0.042], [x - 0.066, y + 0.013, z + 0.042], [x - 0.066, y + 0.013, z - 0.042]], 0.0025, 40, 6)); for (const a of [-1, 1]) for (const b of [-1, 1]) s.put('brass', ball(0.006, 8), [x + a * 0.055, y + 0.006, z + b * 0.035]); }
    else for (let i = 0; i < 11; i += 1) { const a = (i / 10) * Math.PI; s.put({ color: '#E8D8C4', rough: 0.15 }, turned([[0, 0], [0.006, 0.012], [0.0095, 0.062], [0, 0.07]], 8), [x, y + 0.008, z - 0.025], [Math.PI / 2 - 0.22, 0, 0, 'XYZ'], [1, 1, 0.5]); s.put({ color: '#E8D8C4', rough: 0.15 }, turned([[0, 0], [0.006, 0.012], [0.0095, 0.062], [0, 0.07]], 8), [x, y + 0.008, z - 0.03], [Math.PI / 2 - 0.2, 0, Math.PI / 2 - a, 'YXZ'], [1, 1, 0.5]); }
    const up = y + [0.013, 0.014, 0.016, 0.02][dish];
    // The soap: no two one shape. Worn ones have lost their name.
    const kind = k % 10;
    const stamp = (z1, r = 0.016) => { s.put({ color: ink, rough: 0.2, glow: 0.1 }, hoop(r, 0.0014, 22, 4), [x, up + z1, z], [Math.PI / 2, 0, 0]); s.put({ color: ink, rough: 0.2, glow: 0.1 }, hoop(r * 0.45, 0.0012, 14, 4), [x + r * 0.2, up + z1, z], [Math.PI / 2, 0, 0]); };
    if (kind === 0) { s.put(wax, turned([[0, 0], [0.034, 0.002], [0.043, 0.012], [0.043, 0.022], [0.034, 0.032], [0, 0.034]], 30), [x, up, z], [0, 0, 0], [1.25, 1, 0.85]); stamp(0.0345); }
    else if (kind === 1) { const g = new THREE.IcosahedronGeometry(0.036, 2), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const q = 1 + 0.16 * (chance(Math.round(p.getX(i) * 900) + Math.round(p.getY(i) * 700) * 3 + Math.round(p.getZ(i) * 500) * 7) - 0.5); p.setXYZ(i, p.getX(i) * q, p.getY(i) * q, p.getZ(i) * q); } g.computeVertexNormals(); s.put({ color: ink, rough: 0.9 }, g, [x, up + 0.028, z], [0, k, 0], [1.2, 0.85, 1]); }
    else if (kind === 2) { s.put(wax, block(0.092, 0.036, 0.058, 0.009), [x, up + 0.018, z], [0, 0.15, 0]); s.put({ color: ink, rough: 0.22, glow: 0.12 }, block(0.062, 0.003, 0.03, 0.001), [x, up + 0.037, z], [0, 0.15, 0]); }
    else if (kind === 3) { s.put(wax, turned([[0, 0], [0.012, 0.004], [0.027, 0.018], [0.031, 0.036], [0.024, 0.056], [0.01, 0.068], [0.004, 0.077], [0, 0.078]], 26), [x - 0.035, up + 0.028, z], [0, 0, -Math.PI / 2 + 0.1]); s.put({ color: '#4A7A2A', rough: 0.5 }, new THREE.SphereGeometry(0.012, 10, 5), [x - 0.028, up + 0.05, z + 0.012], [0.4, 0, 0.6], [1.6, 0.2, 0.7]); }
    else if (kind === 4) { s.put({ ...wax, glow: 0.22 }, turned([[0, 0], [0.014, 0.004], [0.026, 0.018], [0.028, 0.032], [0.018, 0.054], [0.006, 0.074], [0, 0.082]], 26), [x, up, z]); }
    else if (kind === 5) { for (let i = 0; i < 3; i += 1) s.put(wax, block(0.03, 0.03, 0.05, 0.007), [x - 0.036 + i * 0.034, up + 0.015, z + 0.004 * (i % 2)], [0, 0.12 * (i - 1), 0]); for (let i = 0; i < 9; i += 1) s.put({ color: '#5A3E8A', rough: 0.9 }, ball(0.0028, 6), [x - 0.04 + 0.08 * chance(i * 3), up + 0.031, z + 0.036 * (chance(i * 5) - 0.5)]); }
    else if (kind === 6) { s.put(wax, block(0.05, 0.068, 0.018, 0.004), [x + 0.012, up + 0.034, z - 0.008], [-0.12, 0.2, 0]); s.put({ color: '#E8DCC0', rough: 0.6 }, block(0.046, 0.064, 0.014, 0.001), [x + 0.0135, up + 0.034, z - 0.006], [-0.12, 0.2, 0]); s.put(wax, block(0.05, 0.016, 0.07, 0.003), [x - 0.034, up + 0.008, z + 0.01], [0, -0.3, 0]); }
    else if (kind === 7) { for (let i = 0; i < 13; i += 1) { const a = (i - 6) * 0.2; s.put(wax, turned([[0, 0], [0.005, 0.008], [0.0088, 0.05], [0.0065, 0.062], [0, 0.066]], 9), [x, up + 0.006, z + 0.028], [-0.55, 0, -a, 'YXZ'], [1, 1, 0.8]); } }
    else if (kind === 8) { for (const [r, n, tip] of [[0.012, 3, 1.25], [0.022, 5, 0.85], [0.034, 7, 0.45]]) for (let i = 0; i < n; i += 1) { const a = (i / n) * TAU + r * 60; s.put(wax, new THREE.SphereGeometry(0.02, 12, 7), [x + Math.cos(a) * r, up + 0.016 + 0.018 * tip, z + Math.sin(a) * r], [Math.sin(a) * (1.4 - tip), 0, -Math.cos(a) * (1.4 - tip)], [0.95, 0.26, 0.95]); } }
    else { s.put(wax, turned([[0, 0], [0.036, 0.002], [0.045, 0.01], [0.045, 0.019], [0.034, 0.022], [0.031, 0.017], [0, 0.016]], 8), [x, up, z], [0, 0.39, 0]); stamp(0.018, 0.019); }
    }, 1.4);
    s.print([((k % 7) * 146) / 1024, (126 + Math.floor(k / 7) * 84) / 520, ((k % 7) * 146 + 142) / 1024, (206 + Math.floor(k / 7) * 84) / 520], new THREE.PlaneGeometry(0.1, 0.05), [px, py - 0.024, d + 0.0125], [-0.08, 0, 0.05 * (chance(k * 5) - 0.5)]);
    if (k % 10 === 4 || k === 13 || k === 17) s.lamp([px, py + 0.09, 0.09], ink, 0.45, 0.28);
  }
  for (const y of [0.224, 0.469, 0.714, 0.966]) for (const x of [-0.34, 0.34]) { s.put({ color: '#FFD49A', glow: 1.6 }, rod(0.0042, 0.48, 8), [x, y - 0.002, 0.026], [0, 0, Math.PI / 2]); s.lamp([x, y - 0.028, 0.075], '#FFC890', 1.5, 0.55); }
  s.done();
}

///////////////
// Shaving
///////////////

export function shaving(parent, at, turn, time) {
  const [w, h, d] = [1.3, 0.66, 0.15];
  const s = showcase(parent, { name: 'bathroom-shaving', at, turn, low: [-w / 2, 0, 0.012], high: [w / 2, h, d], boards: [0.31, h], sky: '#4C5048', power: 0.95, fill: 0.5, key: [0.4, 1.5, 1.8], time });
  s.sheet(900, 240, (pen) => { plateOn(pen, 0, 0, 900, 116, 'RAZORS, MUGS AND BADGERS', 'THE BADGERS WERE ASKED'); ['Mondays', 'Occam’s', 'The|Barber’s', 'Never|again', 'Tash,|1903', 'Goatee,|alternate'].forEach((words, k) => ticketOn(pen, k * 150, 124, 146, 84, k, words)); });
  s.put({ color: '#3A1218', rough: 0.95, kind: 3 }, new THREE.PlaneGeometry(w, h), [0, h / 2, 0.012]);
  for (const x of [-1, 1]) s.put('mahogany', block(0.026, h, d, 0.005), [x * (w / 2 + 0.013), h / 2, d / 2]);
  frameOf(s, 'mahogany', w, h, 0, d, 0.05);
  s.put('mahogany', moulded([[d - 0.01, 0], [d + 0.03, 0.004], [d + 0.042, 0.028], [d, 0.046], [0.02, 0.054]], w + 0.16), [0, h + 0.046, 0]);
  s.put('brass', block(0.7, 0.084, 0.008, 0.003), [0, -0.098, 0.02]); s.print([0, 0, 1, 116 / 240], new THREE.PlaneGeometry(0.68, 0.074), [0, -0.098, 0.0245], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  s.put('marble', block(w, 0.016, d - 0.016, 0.004), [0, 0.312, d / 2 - 0.004]); s.rail(-w / 2 + 0.01, w / 2 - 0.01, 0.32, d - 0.014, 0.16, 0.024);
  // Six razors laid open on the wall over the mugs, each with its own scales.
  const blade = pressed(outline([[0, 0.002], [0.004, 0.02], [0.075, 0.02], [0.079, 0.012], [0.076, 0.0], [0.004, -0.001]]), 0.002, 0.0008);
  for (let k = 0; k < 6; k += 1) {
    const x = -0.53 + k * 0.212, y = 0.53 + 0.02 * (k % 2);
    s.in([x, y, 0.024], [0, 0, 0.12 * (chance(k * 3) - 0.5)], () => {
      s.put('silver', blade, [0.004, -0.002, 0], [0, 0, 0.5]);
      s.put('silver', swept([[0.004, 0, 0.001], [-0.012, -0.004, 0.001], [-0.024, 0.006, 0.001]], 0.0026, 8, 6));
      for (const z of [-0.0035, 0.0045]) s.put([{ color: '#F0E8D4', rough: 0.2 }, 'ebony', { color: '#7A2A12', rough: 0.12 }, { color: '#2E6A62', rough: 0.15 }, 'mahogany', 'gold'][k], pressed(outline([[0.006, 0.005], [0.01, -0.004], [0.004, -0.03], [-0.004, -0.085], [-0.014, -0.112], [-0.022, -0.108], [-0.018, -0.07], [-0.008, -0.02]]), 0.0022, 0.0009), [0, 0, z - 0.001], [0, 0, 0.35]);
      for (const [px, py] of [[0.001, -0.001], [0.018, -0.1]]) s.put('brass', ball(0.0032, 8), [px, py, 0.008]);
    });
    s.print([(k * 150) / 900, 124 / 240, (k * 150 + 146) / 900, 208 / 240], new THREE.PlaneGeometry(0.086, 0.05), [x + 0.05, 0.42, 0.0132], [0, 0, 0.06 * (chance(k) - 0.5)]);
  }
  // Mugs, and brushes hung in their stands to dry.
  for (let k = 0; k < 5; k += 1) {
    const x = -0.52 + k * 0.25, r = 0.042 + 0.008 * chance(k * 3), tall = 0.082 + 0.03 * chance(k * 5), glaze = [{ color: '#EFE8DA', rough: 0.06 }, { color: '#1E4A8A', rough: 0.08 }, { color: '#D8A048', rough: 0.1 }, { color: '#2A6A58', rough: 0.07 }, 'silver'][k];
    s.put(glaze, turned([[r * 0.8, 0], [r * 0.86, 0.004], [r * 0.82, 0.012], [r, tall * 0.35], [r * 0.96, tall * 0.8], [r * 1.05, tall], [r * 0.98, tall], [r * 0.88, tall * 0.8], [r * 0.9, tall * 0.4], [0, tall * 0.34]], 32), [x, 0, 0.07]);
    s.put(glaze, swept([[x + r * 0.93, tall * 0.82, 0.07], [x + r * 1.5, tall * 0.85, 0.075], [x + r * 1.62, tall * 0.5, 0.078], [x + r * 1.3, tall * 0.2, 0.075], [x + r * 0.93, tall * 0.25, 0.07]], 0.005, 18, 8));
    s.put('gold', hoop(r * 1.02, 0.0018, 34, 5), [x, tall * 0.985, 0.07], [Math.PI / 2, 0, 0]); if (k < 4) s.put({ color: ['#1E3A6A', '#F0E4C4', '#5A1E16', '#F0E4C4'][k], rough: 0.2 }, hoop(r * 0.99, 0.0022, 34, 5), [x, tall * 0.62, 0.07], [Math.PI / 2, 0, 0]);
    if (k !== 3) { s.put({ color: '#FBF8F0', rough: 0.9, glow: 0.1 }, turned([[0, 0.03], [r * 0.5, 0.024], [r * 0.9, 0]], 20), [x, tall * 0.8, 0.07]); for (let i = 0; i < 6; i += 1) s.put({ color: '#FFFFFF', rough: 0.4, glow: 0.12 }, ball(0.006 + 0.005 * chance(i + k), 9), [x + (chance(i * 3 + k) - 0.5) * r * 1.2, tall * 0.8 + 0.012, 0.07 + (chance(i * 5 + k) - 0.5) * r * 1.2]); }
    s.foot(x, 0, 0.07, 0.065);
    const bx = x + 0.125; if (k === 4) continue;
    s.put('brass', turned([[0.024, 0], [0.026, 0.004], [0.008, 0.01], [0.004, 0.02], [0.004, 0.17]], 18), [bx, 0, 0.05]); s.put('brass', swept([[bx, 0.165, 0.05], [bx, 0.18, 0.07], [bx - 0.018, 0.172, 0.09], [bx - 0.018, 0.17, 0.1]], 0.003, 12, 6)); s.put('brass', swept([[bx, 0.165, 0.05], [bx, 0.18, 0.07], [bx + 0.018, 0.172, 0.09], [bx + 0.018, 0.17, 0.1]], 0.003, 12, 6));
    s.put([{ color: '#F0E8D4', rough: 0.15 }, 'ebony', { color: '#8A2A1E', rough: 0.15 }, 'gold'][k], turned([[0.0, 0.055], [0.013, 0.052], [0.016, 0.04], [0.0105, 0.022], [0.017, 0.006], [0.0155, 0]], 20), [bx, 0.15, 0.094]);
    s.put({ color: ['#C8B48A', '#8A7A62', '#E0D4B8', '#B09A74'][k], rough: 1 }, turned([[0.014, 0], [0.02, -0.018], [0.0245, -0.042], [0.019, -0.056], [0, -0.062]], 20), [bx, 0.151, 0.094]); for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU; s.put({ color: '#4A3A2A', rough: 1 }, swept([[bx + Math.cos(a) * 0.0165, 0.142, 0.094 + Math.sin(a) * 0.0165], [bx + Math.cos(a) * 0.0235, 0.122, 0.094 + Math.sin(a) * 0.0235], [bx + Math.cos(a) * 0.0235, 0.104, 0.094 + Math.sin(a) * 0.0235]], 0.0008, 4, 3)); }
    s.foot(bx, 0, 0.05, 0.04);
  }
  for (const y of [0.3, 0.646]) for (const x of [-0.32, 0.32]) { s.put({ color: '#FFD49A', glow: 1.6 }, rod(0.0042, 0.46, 8), [x, y - 0.002, 0.03], [0, 0, Math.PI / 2]); s.lamp([x, y - 0.03, 0.08], '#FFC890', 1.7, 0.6); }
  s.pane(w, h, [0, h / 2, d - 0.004]);
  s.done();
}

// What there is to read in the corner: brass rods on the wall, and over them papers, folded and rolled.
export function papers(parent, at, turn) {
  const s = showcase(parent, { name: 'bathroom-papers', at, turn, power: 0.85, sky: '#565248', key: [0.5, 1.3, 1.2], lamps: 1 });
  const TITLES = [['WHICH SONIC?', '#C8D8E0', '#1E3A6A', 'Forty tested. One left'], ['The Gallifreyan', '#E4CFA0', '#8E2018', 'Sky still orange'], ['GOOD EGGS', '#D8E0C4', '#2A5A2A', 'and how to find them'], ['TIN DOG WEEKLY', '#E8DCC0', '#2A2018', 'Affirmative']];
  s.sheet(1024, 640, (pen) => TITLES.forEach(([title, ground, ink, line], k) => {
    const x0 = k * 256; pen.save(); pen.beginPath(); pen.rect(x0, 0, 256, 640); pen.clip(); pen.fillStyle = ground; pen.fillRect(x0, 0, 256, 640);
    let px = 44; do { pen.font = '700 ' + px + 'px Georgia, serif'; px *= 0.95; } while ((pen.measureText(title)?.width ?? 0) > 226); pen.fillStyle = ink; pen.textAlign = 'center'; pen.fillText(title, x0 + 128, 62); pen.fillRect(x0 + 16, 82, 224, 4);
    pen.fillStyle = ink; pen.globalAlpha = 0.85; pen.fillRect(x0 + 28, 104, 200, 200); pen.globalAlpha = 1; pen.fillStyle = ground;
    if (k === 0) { pen.save(); pen.translate(x0 + 128, 204); pen.rotate(0.6); pen.fillRect(-12, -78, 24, 130); pen.beginPath(); pen.arc(0, -84, 17, 0, TAU); pen.fill(); pen.fillStyle = ink; pen.fillRect(-12, -36, 24, 7); pen.fillRect(-12, 10, 24, 7); pen.restore(); }
    else if (k === 1) gallifreyan(pen, x0 + 128, 204, 78, ground, 6);
    else if (k === 2) { pen.beginPath(); pen.ellipse(x0 + 128, 210, 52, 70, 0, 0, TAU); pen.fill(); }
    else { pen.fillRect(x0 + 72, 178, 106, 66); pen.fillRect(x0 + 52, 142, 54, 46); for (let i = 0; i < 4; i += 1) { pen.beginPath(); pen.arc(x0 + 86 + i * 27, 252, 11, 0, TAU); pen.fill(); } }
    pen.fillStyle = ink; pen.font = 'italic 600 23px Georgia, serif'; pen.fillText(line, x0 + 128, 340); for (let i = 0; i < 17; i += 1) { pen.globalAlpha = 0.45; pen.fillRect(x0 + 20, 366 + i * 15, 100 - 24 * chance(i + k), 4); pen.fillRect(x0 + 136, 366 + i * 15, 100 - 24 * chance(i * 3 + k), 4); } pen.globalAlpha = 1; pen.restore();
  }));
  for (const x of [-0.2, 0.2]) s.put('walnut', block(0.034, 0.52, 0.022, 0.006), [x, 0.26, 0.011]);
  for (const [r, y] of [0.44, 0.24].entries()) {
    s.put('brass', swept([[-0.2, y, 0.02], [-0.2, y, 0.05 + r * 0.012], [0.2, y, 0.05 + r * 0.012], [0.2, y, 0.02]], 0.0055, 36, 8));
    for (const k of [0, 1]) { const n = r * 2 + k, x = (k - 0.5) * 0.17, page = new THREE.PlaneGeometry(0.155, 0.3, 3, 14), p = page.attributes.position; for (let i = 0; i < p.count; i += 1) { const v = p.getY(i) / 0.3 + 0.5; p.setXYZ(i, p.getX(i), Math.min(v * 0.3, 0.262) - 0.255, v > 0.873 ? 0.012 - (v - 0.873) * 0.16 : 0.012 + 0.006 * Math.sin(v * 5 + n) * (1 - v)); } page.computeVertexNormals(); s.print([n * 0.25, 0, n * 0.25 + 0.25, 1], page, [x, y, 0.05 + r * 0.012], [0, 0, 0.03 * (chance(n) - 0.5)], 1, { rough: 0.8 }); s.put({ color: '#CFC4A8', rough: 0.95 }, block(0.153, 0.235, 0.012, 0.002), [x, y - 0.125, 0.053 + r * 0.012], [0, 0, 0.03 * (chance(n) - 0.5)]); }
  }
  s.done();
}

///////////////
// From the sea
///////////////

// Three deep boxes: a nautilus sawn through, a fan of coral, a fish that was mostly eye.
export function seaBox(parent, at, turn, tilt, kind) {
  const [w, h, d] = [0.36, 0.46, 0.06];
  const s = showcase(parent, { name: 'bathroom-sea', at, turn, low: [-w / 2, -h / 2, 0.004], high: [w / 2, h / 2, d], power: 1.0, fill: 0.6, key: [0.3, 0.6, 1.4], lamps: 2 });
  s.group.rotation.set(0, turn, tilt, 'YXZ');
  s.sheet(300, 100, (pen) => ticketOn(pen, 0, 0, 300, 100, kind, ['Nautilus.|Sixty rooms', 'Fan,|still growing', 'Mostly eye'][kind]));
  s.put({ color: ['#1C3A44', '#E4DAC0', '#24303E'][kind], rough: 0.9 }, new THREE.PlaneGeometry(w, h), [0, 0, 0.004]);
  frameOf(s, ['walnut', 'gold', 'walnut'][kind], w, h, -h / 2, d, 0.045);
  s.put('gold', moulded([[0.012, 0], [0.02, 0.003], [0.008, 0.008]], w), [0, -h / 2, 0.004]);
  if (kind === 0) {
    const at0 = (a) => 0.0125 * Math.exp(a * 0.176), end = TAU * 2.55, shell = { color: '#E8C8A0', rough: 0.12 };
    const g = new THREE.BufferGeometry(), [pos, idx] = [[], []], [n, m] = [120, 9];
    for (let i = 0; i <= n; i += 1) { const a = (i / n) * end, r = at0(a), wide = r * 0.33; for (let j = 0; j <= m; j += 1) { const b = (j / m) * Math.PI, q = r - wide * (1 - Math.sin(b)) * 0.9 - wide * 0.1; pos.push(Math.cos(a) * q, Math.sin(a) * q, 0.006 + Math.cos(b) * wide * 0.0 + (j / m) * wide * 0.8); if (i < n && j < m) { const k = i * (m + 1) + j; idx.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1); } } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    s.put(shell, g, [0.012, 0.03, 0.006]);
    for (let i = 5; i < 33; i += 1) { const a = (i / 33) * end * 0.94, r = at0(a), inner = a > TAU ? at0(a - TAU) : 0; s.put({ color: i % 2 ? '#C87A4A' : '#F0DCC0', rough: 0.15 }, swept([[0.012 + Math.cos(a) * inner, 0.03 + Math.sin(a) * inner, 0.014], [0.012 + Math.cos(a - 0.12) * (r + inner) * 0.5, 0.03 + Math.sin(a - 0.12) * (r + inner) * 0.5, 0.012], [0.012 + Math.cos(a) * r * 0.97, 0.03 + Math.sin(a) * r * 0.97, 0.016]], 0.0015, 7, 5)); }
    s.put({ color: '#F0DCC0', rough: 0.1 }, swept(Array.from({ length: 60 }, (_, i) => { const a = (i / 59) * end; return [0.012 + Math.cos(a) * at0(a), 0.03 + Math.sin(a) * at0(a), 0.014 + at0(a) * 0.1]; }), 0.0034, 130, 7));
  } else if (kind === 1) {
    const grow = (x, y, a, l, r, n) => { const b = [x + Math.sin(a) * l, y + Math.cos(a) * l], z = 0.018 + 0.012 * chance(x * 97 + y * 31); s.put({ color: ['#A8321E', '#C04A2A', '#8E2418'][n % 3], rough: 0.6 }, swept([[x, y, 0.02], [(x + b[0]) / 2 + 0.004 * Math.sin(n * 5), (y + b[1]) / 2, z], [b[0], b[1], 0.02]], r, 4, 6)); if (n > 0 && Math.abs(b[0]) < 0.16 && b[1] < 0.19) for (const e of n > 3 ? [-0.42, 0.02, 0.44] : [-0.36, 0.34]) grow(b[0], b[1], a + e * (0.75 + 0.5 * chance(n * 3 + e * 7 + x * 50)), l * (0.76 + 0.14 * chance(e * 9 + y * 40)), r * 0.72, n - 1); else s.put({ color: '#E8A07A', rough: 0.5 }, ball(r * 1.3, 6), [b[0], b[1], 0.02]); };
    grow(0, -0.165, 0, 0.066, 0.0062, 4); s.put({ color: '#7A6A58', rough: 0.9 }, turned([[0, 0], [0.034, 0.002], [0.026, 0.016], [0.01, 0.022]], 12), [0, -0.18, 0.024]);
  } else {
    const bone = { color: '#E8E0C8', rough: 0.35 };
    s.put(bone, swept([[-0.03, 0.012, 0.022], [0.04, 0.018, 0.022], [0.115, 0.0, 0.022]], 0.0036, 18, 7)); for (let i = 0; i < 16; i += 1) { const x = -0.018 + i * 0.008, l = 0.062 * Math.sin(((i + 3) / 20) * Math.PI) + 0.008; s.put(bone, ball(0.0052, 7), [x, 0.015 - 0.00002 * i * i, 0.022]); for (const e of [-1, 1]) s.put(bone, swept([[x, 0.014, 0.022], [x + 0.012, 0.014 + e * l * 0.55, 0.027], [x + 0.022, 0.012 + e * l, 0.02]], 0.0013, 6, 4)); }
    for (let i = 0; i < 9; i += 1) s.put(bone, swept([[0.114, 0.0, 0.022], [0.138, (i - 4) * 0.009, 0.022], [0.152, (i - 4) * 0.016, 0.02]], 0.0011, 5, 4));
    s.put(bone, turned([[0.03, 0], [0.047, 0.006], [0.05, 0.014], [0.042, 0.017], [0.034, 0.012]], 30), [-0.068, 0.018, 0.012], [Math.PI / 2, 0, 0], [1.1, 1, 1]); s.put({ color: '#D8C878', rough: 0.05, glow: 0.12 }, ball(0.034, 24), [-0.068, 0.018, 0.018], [0, 0, 0], [1, 1, 0.6]); s.put({ color: '#080604', rough: 0.02 }, ball(0.0175, 18), [-0.071, 0.018, 0.0335], [0, 0, 0], [1, 1, 0.45]); s.put({ color: '#FFFFFF', glow: 0.8 }, ball(0.0034, 8), [-0.077, 0.026, 0.041]);
    for (const e of [-1, 1]) { s.put(bone, swept([[-0.09, 0.018 + e * 0.036, 0.018], [-0.13, 0.018 + e * 0.022, 0.022], [-0.148, 0.012 + e * 0.006, 0.02]], 0.0042, 9, 7)); for (let i = 0; i < 4; i += 1) s.put(bone, new THREE.ConeGeometry(0.0021, 0.009, 5), [-0.122 - i * 0.007, 0.014 + e * (0.018 - i * 0.004), 0.021], [0, 0, e > 0 ? Math.PI : 0]); }
  }
  s.print([0, 0, 1, 1], new THREE.PlaneGeometry(0.114, 0.038), [0.09, -h / 2 + 0.03, 0.0052], [0, 0, -0.02]);
  s.lamp([0, h * 0.4, 0.14], '#FFE0B8', 0.7, 0.6);
  s.pane(w, h, [0, 0, d - 0.004]);
  s.done();
}

///////////////
// In the room's own stuffs
///////////////

// A round of glazed clay in high relief: "kind" a wave, a scallop, a star, a moon with a face. put lays a shape, its z out from the wall.
export function relief(put, m, kind, r = 0.26) {
  const flat = [Math.PI / 2, 0, 0];
  const lathe = (rows, n = 40) => new THREE.LatheGeometry(rows.map(([a, b]) => new THREE.Vector2(a, b)), n);
  put(m.white, lathe([[r * 1.2, 0], [r * 1.22, 0.02], [r * 1.16, 0.045], [r * 1.06, 0.05], [r * 1.02, 0.03], [r, 0.02]]), [0, 0, 0], flat);
  put(m.glazed, lathe([[r, 0.018], [r * 0.6, 0.01], [0, 0.008]]), [0, 0, 0], flat);
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; put(k % 3 ? m.white : m.gilt, new THREE.SphereGeometry(0.016, 8, 5), [Math.cos(a) * r * 1.11, Math.sin(a) * r * 1.11, 0.05], [0, 0, 0], [1, 1, 0.7]); }
  const tube = (points, w, n = 20) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, w, 8);
  if (kind === 0) for (let k = 0; k < 4; k += 1) { const y = r * (0.36 - k * 0.32), x = r * (k % 2 ? 0.2 : -0.12); put(m.china, tube([[-r * 0.8 * Math.sqrt(Math.max(0.05, 1 - (y / r) ** 2)), y - 0.03, 0.014], [x - 0.09, y + 0.004, 0.03], [x, y + 0.055, 0.045], [x + 0.05, y + 0.03, 0.05], [x + 0.03, y - 0.002, 0.045], [x + 0.006, y + 0.016, 0.04]], 0.0145, 26)); put(m.white, tube([[x + 0.035, y - 0.03, 0.016], [x + 0.1, y - 0.036, 0.03], [r * 0.8 * Math.sqrt(Math.max(0.05, 1 - (y / r) ** 2)), y - 0.022, 0.014]], 0.012, 14)); }
  else if (kind === 1) { for (let k = 0; k < 13; k += 1) { const a = (k - 6) * 0.2; put(m.china, lathe([[0, 0], [0.012, 0.03], [0.026, r * 1.12], [0.018, r * 1.24], [0, r * 1.28]], 10), [0, -r * 0.56, 0.018], [0, 0, -a], [1, 1 - 0.1 * Math.abs(a), 0.95]); } put(m.gilt, new THREE.SphereGeometry(0.03, 14, 8), [0, -r * 0.56, 0.03], [0, 0, 0], [1.7, 0.8, 0.8]); }
  else if (kind === 2) { for (let k = 0; k < 5; k += 1) { const a = (k / 5) * TAU + Math.PI / 2; put(m.china, tube([[0, 0, 0.035], [Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4, 0.036], [Math.cos(a + 0.12) * r * 0.82, Math.sin(a + 0.12) * r * 0.82, 0.02]], 0.034, 12)); for (let i = 1; i < 7; i += 1) put(m.gilt, new THREE.SphereGeometry(0.0085 - i * 0.0006, 7, 5), [Math.cos(a + 0.018 * i) * r * 0.12 * i, Math.sin(a + 0.018 * i) * r * 0.12 * i, 0.07 - i * 0.002]); } put(m.gilt, new THREE.SphereGeometry(0.024, 14, 8), [0, 0, 0.066], [0, 0, 0], [1, 1, 0.6]); }
  else { put(m.china, new THREE.SphereGeometry(r * 0.62, 30, 18), [0, 0, 0.0], [0, 0, 0], [1, 1, 0.42]); for (const e of [-1, 1]) { put(m.white, tube([[e * 0.024, 0.05, 0.064], [e * 0.055, 0.062, 0.058], [e * 0.085, 0.048, 0.046]], 0.0075, 10)); put(m.gilt, new THREE.SphereGeometry(0.014, 12, 7), [e * 0.052, 0.034, 0.055], [0, 0, 0], [1.4, 0.7, 0.8]); } put(m.china, tube([[0, 0.045, 0.066], [0.002, 0.005, 0.084], [0, -0.012, 0.074]], 0.0135, 10)); put(m.white, tube([[-0.04, -0.05, 0.058], [0, -0.066, 0.064], [0.045, -0.044, 0.056]], 0.007, 12)); for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; put(m.gilt, new THREE.ConeGeometry(0.0125, r * (k % 2 ? 0.2 : 0.3), 5), [Math.cos(a) * r * 0.77, Math.sin(a) * r * 0.77, 0.02], [0, 0, a - Math.PI / 2], [1, 1, 0.7]); } }
}

// What one washes one's back with, along a rail with porcelain ends: a long brush, a loofah on its rope, a sponge in a
// net, a chain of small bottles, a mitt.
export function washRail(put, m, long) {
  const bar = (points, r, n = 12, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, r, k);
  const lathe = (rows, n = 18) => new THREE.LatheGeometry(rows.map(([a, b]) => new THREE.Vector2(a, b)), n);
  put(m.pipe, bar([[-long / 2, 0, 0.07], [long / 2, 0, 0.07]], 0.0115, 1, 12));
  for (const s of [-1, 1]) { put(m.brass, lathe([[0.034, 0], [0.034, 0.008], [0.015, 0.018], [0.012, 0.07]]), [s * (long / 2 - 0.05), 0, 0], [Math.PI / 2, 0, 0]); put(m.china, lathe([[0.0, -0.022], [0.016, -0.014], [0.02, 0], [0.016, 0.014], [0, 0.022]]), [s * (long / 2 + 0.012), 0, 0.07], [0, 0, Math.PI / 2]); }
  const hook = (x) => put(m.brass, bar([[x, -0.05, 0.07], [x, -0.02, 0.088], [x, 0.014, 0.07], [x, 0.002, 0.055]], 0.0042, 12, 6));
  let x = -long / 2 + 0.13; hook(x);
  put(m.walnut, bar([[x, -0.05, 0.07], [x + 0.006, -0.3, 0.066], [x - 0.004, -0.55, 0.075]], 0.011, 16, 9)); put(m.walnut, lathe([[0, 0], [0.034, 0.012], [0.042, 0.06], [0.034, 0.112], [0, 0.124]], 20), [x - 0.004, -0.67, 0.076], [0, 0, 0], [1, 1, 0.45]); for (let i = 0; i < 34; i += 1) { const a = i * 2.4, q = Math.sqrt(i / 34); put(m.linen, new THREE.ConeGeometry(0.0055, 0.032, 4, 1, true), [x - 0.004 + Math.cos(a) * q * 0.032, -0.608 + Math.sin(a) * q * 0.05, 0.106], [Math.PI / 2, 0, 0]); }
  x += 0.2; hook(x); put(m.linen, bar([[x, -0.05, 0.07], [x, -0.12, 0.07]], 0.003, 2, 5)); { const g = new THREE.CylinderGeometry(0.036, 0.033, 0.3, 18, 14), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const q = 1 + 0.09 * Math.sin(p.getY(i) * 90 + Math.atan2(p.getZ(i), p.getX(i)) * 4) + 0.06 * Math.sin(p.getY(i) * 41); p.setXYZ(i, p.getX(i) * q + 0.012 * Math.sin(p.getY(i) * 9), p.getY(i), p.getZ(i) * q); } g.computeVertexNormals(); put(m.sponge, g, [x, -0.27, 0.074]); }
  x += 0.2; hook(x); put(m.sponge, new THREE.IcosahedronGeometry(0.068, 3), [x, -0.2, 0.09], [0.4, 0.6, 0], [1.1, 0.95, 0.85]); for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; put(m.linen, bar([[x, -0.05, 0.075], [x + Math.cos(a) * 0.05, -0.13, 0.09 + Math.sin(a) * 0.046], [x + Math.cos(a) * 0.077, -0.2, 0.09 + Math.sin(a) * 0.06], [x + Math.cos(a) * 0.03, -0.265, 0.09 + Math.sin(a) * 0.026]], 0.0022, 14, 4)); }
  x += 0.19; hook(x); for (let i = 0; i < 3; i += 1) { const y = -0.1 - i * 0.135; put(m.brass, bar([[x, y + 0.05, 0.07], [x, y + 0.022, 0.07]], 0.0022, 1, 4)); put([m.glazed, m.china, m.glazed][i], lathe([[0, -0.07], [0.024, -0.068], [0.03, -0.05], [0.028, -0.018], [0.011, 0], [0.011, 0.012], [0.016, 0.016], [0.014, 0.022], [0, 0.023]], 22), [x, y, 0.07]); put(m.gilt, lathe([[0.0302, -0.05], [0.0312, -0.045], [0.0302, -0.04]], 22), [x, y, 0.07]); }
}

// What has been stood on the great window's sill, against the light: a ship in a bottle, a tin steamer, shells, coral,
// a glass on its stand, bottles of sand from beaches that are gone. put lays a shape, x along the sill, z into the room.
export function sillThings(put, m) {
  const lathe = (rows, n = 24) => new THREE.LatheGeometry(rows.map(([a, b]) => new THREE.Vector2(a, b)), n);
  const tube = (points, w, n = 20, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), n, w, k);
  // The bottle lies in a cradle, a brig under full sail in it.
  { const x = -0.98, y = 0.115, z = 0.1, lie = [0, 0, -Math.PI / 2];
    put(m.glass, lathe([[0, 0], [0.07, 0.004], [0.084, 0.02], [0.084, 0.25], [0.06, 0.3], [0.028, 0.325], [0.026, 0.39], [0.033, 0.394], [0.031, 0.408]], 30), [x - 0.2, y, z], lie);
    put(m.walnut, lathe([[0, 0], [0.025, 0.002], [0.027, 0.03], [0.02, 0.042], [0, 0.043]], 14), [x + 0.19, y, z], lie);
    for (const e of [-0.13, 0.05]) { put(m.walnut, block(0.022, 0.034, 0.17, 0.006), [x + e, 0.019, z]); for (const s of [-1, 1]) put(m.walnut, block(0.022, 0.05, 0.026, 0.006), [x + e, 0.05, z + s * 0.066]); }
    put(m.walnut, lathe([[0, 0], [0.012, 0.02], [0.021, 0.07], [0.021, 0.14], [0.013, 0.185], [0, 0.2]], 14), [x - 0.17, y - 0.045, z], lie, [1, 1, 0.8]);
    for (const [e, tall] of [[-0.12, 0.09], [-0.07, 0.112], [-0.025, 0.085]]) { put(m.walnut, new THREE.CylinderGeometry(0.0022, 0.0028, tall, 6), [x + e, y - 0.03 + tall / 2, z]); for (let i = 0; i < 3; i += 1) { const w = 0.046 - i * 0.01, sail = new THREE.PlaneGeometry(w, tall * 0.27, 6, 3), p = sail.attributes.position; for (let q = 0; q < p.count; q += 1) p.setZ(q, 0.012 * (1 - (p.getX(q) / (w / 2)) ** 2)); sail.computeVertexNormals(); put(m.linen, sail, [x + e + 0.004, y - 0.03 + tall * (0.25 + i * 0.29), z], [0, 0.7, 0]); } }
    put(m.glazed, new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(0.105, 1, 0.06), [x - 0.075, y - 0.05, z]);
  }
  // The steamer, wound by a key.
  { const x = 0.84, z = 0.13;
    put(m.copper, lathe([[0, -0.15], [0.02, -0.142], [0.046, -0.09], [0.052, 0.02], [0.042, 0.1], [0.018, 0.142], [0, 0.146]], 16), [x, 0.062, z], [0, 0, Math.PI / 2], [1, 1, 0.9]);
    put(m.white, block(0.2, 0.022, 0.062, 0.006), [x, 0.103, z]); put(m.white, block(0.11, 0.03, 0.046, 0.006), [x - 0.01, 0.128, z]);
    for (const e of [-0.045, 0.02]) { put(m.pipe, lathe([[0.012, 0], [0.013, 0.07], [0.016, 0.074], [0.015, 0.084]], 14), [x + e, 0.14, z], [0, 0, 0.1]); put(m.gilt, lathe([[0.0135, 0.045], [0.0145, 0.05], [0.0135, 0.056]], 14), [x + e, 0.14, z], [0, 0, 0.1]); }
    for (let i = 0; i < 6; i += 1) put(m.gilt, new THREE.TorusGeometry(0.006, 0.0018, 5, 12), [x - 0.075 + i * 0.03, 0.068, z + 0.047]);
    put(m.brass, new THREE.TorusGeometry(0.016, 0.004, 6, 16), [x + 0.05, 0.075, z + 0.075], [0, 0.4, 0]); put(m.brass, new THREE.CylinderGeometry(0.003, 0.003, 0.03, 6), [x + 0.05, 0.075, z + 0.055], [Math.PI / 2, 0, 0]);
    for (const e of [-0.09, 0.09]) put(m.walnut, block(0.02, 0.026, 0.09, 0.005), [x + e, 0.013, z]);
  }
  // A conch, a branch of coral on a foot, and an urchin's shell.
  put(m.china, tube(Array.from({ length: 46 }, (_, i) => { const a = i * 0.36, q = 0.085 * (1 - i / 48); return [-0.26 + Math.cos(a) * q * 0.75, 0.06 + i * 0.0016 + Math.sin(a) * q * 0.5, 0.1 + i * 0.0028]; }), 0.026, 66, 7), [0, 0, 0]);
  put(m.gilt, lathe([[0.05, 0], [0.052, 0.01], [0.02, 0.02], [0.014, 0.05]], 20), [0.04, 0, 0.08]);
  const grow = (x, y, a, l, r, n) => { const b = [x + Math.sin(a) * l, y + Math.cos(a) * l]; put(m.coral, tube([[x, y, 0.08], [(x + b[0]) / 2 + 0.006 * Math.sin(n * 5), (y + b[1]) / 2, 0.08 + 0.02 * (chance(x * 97 + y * 31) - 0.5)], [b[0], b[1], 0.08]], r, 4, 6)); if (n) for (const e of n > 2 ? [-0.5, 0.05, 0.5] : [-0.38, 0.36]) grow(b[0], b[1], a + e * (0.75 + 0.5 * chance(n * 3 + e * 7 + x * 50)), l * 0.76, r * 0.74, n - 1); };
  grow(0.04, 0.045, 0, 0.088, 0.0105, 3);
  { const urchin = new THREE.SphereGeometry(0.052, 30, 12), p = urchin.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)), q = 1 + 0.045 * Math.cos(a * 10); p.setXYZ(i, p.getX(i) * q, p.getY(i) * 0.7, p.getZ(i) * q); } urchin.computeVertexNormals(); put(m.china, urchin, [0.2, 0.035, 0.15]); }
  // Four bottles of sand, layer on layer, corked and waxed.
  [[1.52, 0.044, 0.26, 0], [1.64, 0.034, 0.34, 1], [1.76, 0.05, 0.19, 2], [-1.62, 0.04, 0.3, 3]].forEach(([x, r, tall, k]) => {
    const z = 0.1 + 0.04 * (k % 2);
    put(m.glass, lathe([[r * 0.9, 0], [r, 0.006], [r, tall * 0.6], [r * 0.8, tall * 0.7], [r * 0.36, tall * 0.8], [r * 0.34, tall], [r * 0.42, tall + 0.003]], 24), [x, 0.001, z]);
    let y = 0.004; [[m.gilt, 0.16], [m.white, 0.1], [m.glazed, 0.13], [m.sponge, 0.08], [m.china, 0.1]].forEach(([of, share], i) => { const h = tall * share * (0.7 + 0.6 * chance(k * 5 + i)); put(of, lathe([[0, y], [r * 0.95, y], [r * 0.95, y + h], [0, y + h + 0.004]], 20), [x, 0, z]); y += h; });
    put(m.walnut, lathe([[0, tall - 0.01], [r * 0.31, tall - 0.01], [r * 0.34, tall + 0.018], [0, tall + 0.02]], 14), [x, 0, z]);
  });
  // A brass spyglass on three legs, looking out.
  { const [cx, z, tip] = [-1.27, 0.02, 0.42];
    for (let k = 0; k < 3; k += 1) { const a = k * (TAU / 3) + 0.5; put(m.walnut, tube([[cx + Math.sin(a) * 0.1, 0.004, z + 0.13 + Math.cos(a) * 0.08], [cx, 0.25, z + 0.13]], 0.0065, 1, 7)); }
    put(m.brass, lathe([[0.012, 0], [0.018, 0.01], [0.012, 0.03], [0, 0.034]], 14), [cx, 0.245, z + 0.13]);
    put(m.brass, lathe([[0.0, -0.13], [0.018, -0.13], [0.018, -0.06], [0.022, -0.058], [0.022, 0.03], [0.027, 0.032], [0.027, 0.12], [0.032, 0.124], [0.032, 0.14], [0.02, 0.138], [0, 0.13]], 20), [cx, 0.295, z + 0.13], [-Math.PI / 2 + tip, 0, 0]);
  }
}
