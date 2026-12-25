// The eleventh Doctor's place in the wardrobe: the round stand his clothes hang over (areas/wardrobe.js showpiece
// calls it) and his fez, on the stand's hat block and on whoever is in the mirror (eggs.js finds it).
import { THREE, std, canvasTex, glow } from '../../../storyboard/rig.js';
import { TAU, FACE, gallifreyan, heap } from './kit.js';
import { PLAN, SHOWPIECE } from './plan.js';
import { LOW } from './areas/glowing.js';

const chance = (k) => { const x = Math.sin(k * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
const lathe = (rows, sides) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), sides);
function solid(parent, geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

///////////////
// The stand
///////////////

const BAYS = 12;                                    // panels round the step; the one at the front holds its plate
const LINE = 'BOW TIES ARE COOL';
const FEET = [[0.12, 0.335], [-0.215, 0.335]];      // the footlights, before the clothes and before the hat block

// Old figured wood, its grain along x.
function grained(pen, w, h, ground, seed) {
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < h * 1.6; k += 1) {
    const y = chance(k + seed) * h;
    pen.strokeStyle = k % 3 ? `rgba(18,6,2,${0.06 + 0.2 * chance(k * 1.3 + seed)})` : `rgba(226,140,78,${0.04 + 0.12 * chance(k * 2.1 + seed)})`;
    pen.lineWidth = 0.6 + 1.8 * chance(k * 3.7 + seed);
    pen.beginPath();
    pen.moveTo(0, y);
    for (let x = 0; x <= w; x += w / 12) pen.lineTo(x, y + Math.sin((x / w) * TAU + seed) * h * 0.03 + Math.sin((x / w) * TAU * 2 + k) * h * 0.008);
    pen.stroke();
  }
}
const lit = (pen, x, y, r, inks) => {
  const g = pen.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, ink] of inks) g.addColorStop(at, ink);
  pen.fillStyle = g;
  pen.fillRect(x - r, y - r, 2 * r, 2 * r);
};

// Three bays of the step's side: mahogany, a moulded panel in each between reeded gilt strips, the light of
// each panel's glass on the wood round it. `only` draws that light alone.
const panels = (only) => (pen, w, h) => {
  if (only) { pen.fillStyle = '#000000'; pen.fillRect(0, 0, w, h); } else grained(pen, w, h, '#8A3A20', 5);
  const bay = w / 3;
  for (let k = 0; k < 3; k += 1) {
    const x = k * bay;
    const mid = x + bay / 2;
    if (!only) {
      const [l, t, b] = [bay * 0.1, h * 0.13, h * 0.87];
      const edge = (inset, ink, width) => { pen.strokeStyle = ink; pen.lineWidth = width; pen.strokeRect(x + l + inset, t + inset, bay - 2 * (l + inset), b - t - 2 * inset); };
      edge(-3, 'rgba(8,2,1,0.75)', 6);
      edge(3, 'rgba(238,166,104,0.5)', 3);
      edge(9, 'rgba(20,6,2,0.6)', 5);
      edge(15, '#C08E42', 2.5);
      for (const side of [0, bay]) for (let r = -3; r <= 3; r += 1) {
        const at = x + side + r * bay * 0.0125;
        const reed = pen.createLinearGradient(at - bay * 0.006, 0, at + bay * 0.006, 0);
        reed.addColorStop(0, '#4A2E10');
        reed.addColorStop(0.45, '#E8BC68');
        reed.addColorStop(1, '#5E3C16');
        pen.fillStyle = reed;
        pen.fillRect(at - bay * 0.006, h * 0.04, bay * 0.012, h * 0.92);
      }
      // Rubbed pale at the foot, where shoes have caught it, and dark in the corners.
      for (let j = 0; j < 26; j += 1) { pen.fillStyle = `rgba(214,150,96,${0.05 + 0.12 * chance(j + k * 40)})`; pen.fillRect(x + chance(j * 1.9 + k) * bay, h * (0.9 + 0.09 * chance(j * 2.3)), 6 + 40 * chance(j * 3.1), 1.5); }
    }
    lit(pen, mid, h / 2, bay * 0.48, [[0, `rgba(255,186,96,${only ? 1 : 0.55})`], [0.35, `rgba(255,150,60,${only ? 0.5 : 0.26})`], [1, 'rgba(255,120,40,0)']]);
    if (only) { pen.fillStyle = 'rgba(150,62,34,0.2)'; pen.fillRect(x, 0, bay, h); }      // (and a little of the wood's own colour in the shade)
  }
};

// The top: midnight baize with a sentence of Gallifreyan worked on it in gold thread, the footlights' light lying
// across it and the shadows of what stands on it.
function drawBaize(pen, w) {
  const r = SHOWPIECE.size - 0.05;
  const on = ([x, z]) => [w / 2 + (x / r) * (w / 2), w / 2 + (z / r) * (w / 2)];
  pen.fillStyle = '#16305E';
  pen.fillRect(0, 0, w, w);
  for (let k = 0; k < w * 14; k += 1) {
    pen.fillStyle = k % 2 ? 'rgba(4,10,30,0.2)' : 'rgba(120,160,230,0.12)';
    pen.fillRect(chance(k) * w, chance(k + 0.37) * w, 1 + 3 * chance(k * 1.7), 1.4);
  }
  for (const [ink, shift] of [['rgba(2,6,20,0.7)', w * 0.003], ['#D9A94E', 0]]) {
    pen.save();
    pen.translate(shift, shift);
    pen.strokeStyle = ink;
    for (const [at, wide] of [[0.478, 0.007], [0.46, 0.002], [0.444, 0.004]]) { pen.lineWidth = w * wide; pen.beginPath(); pen.arc(w / 2, w / 2, w * at, 0, TAU); pen.stroke(); }
    gallifreyan(pen, w / 2, w / 2, w * 0.4, ink, 11);
    pen.restore();
  }
  // (The thread's own twist, across every gold line.)
  pen.save();
  pen.globalCompositeOperation = 'overlay';
  for (let k = 0; k < w; k += 5) { pen.fillStyle = 'rgba(0,0,0,0.16)'; pen.fillRect(k, 0, 1.6, w); }
  pen.restore();
  const { outfit, fez: block } = SHOWPIECE;
  pen.save();
  pen.globalCompositeOperation = 'lighter';
  for (const at of FEET) lit(pen, ...on(at), w * 0.4, [[0, 'rgba(255,206,128,0.85)'], [0.12, 'rgba(255,184,100,0.5)'], [0.45, 'rgba(210,130,70,0.17)'], [1, 'rgba(120,70,40,0)']]);
  pen.restore();
  const dark = ([x, z], across, along, turn, k) => {
    pen.save();
    pen.translate(...on([x, z]));
    pen.rotate(turn);
    pen.scale(across, along);
    lit(pen, 0, 0, w, [[0, `rgba(1,3,10,${k})`], [0.5, `rgba(1,3,10,${k * 0.6})`], [1, 'rgba(1,3,10,0)']]);
    pen.restore();
  };
  for (const s of [-1, 1]) { dark([outfit[0] + s * 0.135, outfit[1] + 0.02], 0.09, 0.19, 0, 0.95); dark([outfit[0] + s * 0.15, outfit[1] - 0.17], 0.09, 0.26, s * -0.12, 0.6); }
  dark(block, 0.155, 0.155, 0, 0.9);
  dark([block[0] - 0.02, block[1] - 0.17], 0.07, 0.24, 0.12, 0.55);
  dark([outfit[0], outfit[1] - 0.235], 0.06, 0.06, 0, 0.7);
}

// Its brass plate, engraved.
function drawPlate(pen, w, h) {
  const brass = pen.createLinearGradient(0, 0, w, h);
  for (const [at, ink] of [[0, '#8A6428'], [0.3, '#E4C074'], [0.5, '#B98C40'], [0.72, '#F0D28C'], [1, '#8A6428']]) brass.addColorStop(at, ink);
  pen.fillStyle = brass;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 500; k += 1) { pen.fillStyle = k % 2 ? 'rgba(60,34,8,0.1)' : 'rgba(255,244,200,0.1)'; pen.fillRect(chance(k) * w, chance(k * 1.9) * h, 20 + 80 * chance(k * 2.7), 1); }
  pen.strokeStyle = '#2C1808';
  pen.lineWidth = h * 0.028;
  pen.strokeRect(h * 0.1, h * 0.1, w - h * 0.2, h * 0.8);
  pen.lineWidth = h * 0.01;
  pen.strokeRect(h * 0.16, h * 0.16, w - h * 0.32, h * 0.68);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `700 ${Math.round(h * 0.4)}px ${FACE}`;
  pen.fillStyle = 'rgba(255,240,196,0.75)';
  pen.fillText(LINE, w / 2 + 1.5, h * 0.53 + 1.5, w - h * 0.6);
  pen.fillStyle = '#241204';
  pen.fillText(LINE, w / 2, h * 0.53, w - h * 0.6);
}

// All of it, in a group whose +z is its front. `brass` is the room's own.
export function stand({ brass }) {
  const { size, tall, outfit, fez: [fx, fz, fy] } = SHOWPIECE;
  const own = new THREE.Group();
  own.name = 'wardrobe-showpiece';
  const pile = heap(own);
  const sides = LOW ? 24 : 48;
  const drum = size - 0.03;
  const [foot, head] = [0.026, tall - 0.026];
  const picture = (w, h, draw, repeat) => {
    const map = canvasTex(LOW ? w / 4 : w, LOW ? h / 4 : h, draw);
    if (repeat) { map.wrapS = THREE.RepeatWrapping; map.repeat.set(BAYS / 3, 1); map.offset.x = 1 / 6; }
    map.anisotropy = 8;
    return map;
  };
  const side = std('#FFFFFF', { rough: 0.34, flat: false, emissive: '#FFFFFF', ei: 0.75 });
  side.map = picture(1536, 220, panels(false), true);
  side.emissiveMap = picture(768, 110, panels(true), true);
  solid(own, new THREE.CylinderGeometry(drum, drum, head - foot, sides, 1, true).translate(0, (foot + head) / 2, 0), side);
  // The mouldings over and under it, and the brass let into them.
  const wood = std('#FFFFFF', { rough: 0.3, flat: false, emissive: '#FFFFFF', ei: 0.1 });
  wood.map = wood.emissiveMap = picture(512, 128, (pen, w, h) => grained(pen, w, h, '#5A2412', 17));
  wood.map.wrapS = THREE.RepeatWrapping;
  pile.put(wood, lathe([[size - 0.004, 0], [size, 0.004], [size, 0.012], [size - 0.006, 0.017], [size - 0.02, 0.02], [drum, foot]], sides), [0, 0, 0]);
  pile.put(wood, lathe([[drum, head], [size - 0.016, head + 0.005], [size - 0.004, head + 0.01], [size, head + 0.016], [size - 0.003, tall - 0.002], [size - 0.012, tall], [size - 0.05, tall]], sides), [0, 0, 0]);
  for (const [r, y, thick] of [[drum + 0.002, foot + 0.002, 0.0035], [drum + 0.002, head - 0.001, 0.0035], [size - 0.049, tall, 0.004]]) pile.put(brass, new THREE.TorusGeometry(r, thick, 3, sides).rotateX(Math.PI / 2), [0, y, 0]);
  // A dome of lit amber glass in each panel, in a turned brass rim.
  const glass = std('#FFC070', { rough: 0.12, flat: false, emissive: '#FFA648', ei: 1.5 });
  const dome = new THREE.SphereGeometry(0.0205, LOW ? 8 : 12, 2, 0, TAU, 0, 1.15).rotateX(Math.PI / 2).translate(0, 0, -0.0085);
  const rim = lathe([[0.0265, 0], [0.0265, 0.004], [0.0225, 0.008], [0.0185, 0.004]], LOW ? 8 : 14).rotateX(Math.PI / 2);
  for (let k = 1; k < BAYS; k += 1) {
    const a = (k / BAYS) * TAU;
    const on = [Math.sin(a) * drum, (foot + head) / 2, Math.cos(a) * drum];
    pile.put(glass, dome, on, [0, a, 0]);
    pile.put(brass, rim, on, [0, a, 0]);
  }
  // The plate, bent to the drum's round, and its four screws.
  const plate = std('#FFFFFF', { rough: 0.36, metal: 0.35, flat: false, emissive: '#FFFFFF', ei: 0.22 });
  plate.map = plate.emissiveMap = picture(1024, 300, drawPlate);
  // (Leaning back on the lower moulding, so it reads from standing height.)
  const wide = 0.5;
  const [low, high] = [[drum + 0.027, foot - 0.002], [drum + 0.003, head - 0.006]];
  solid(own, new THREE.CylinderGeometry(high[0], low[0], high[1] - low[1], 10, 1, true, -wide / 2, wide).translate(0, (high[1] + low[1]) / 2, 0), plate);
  for (const s of [-1, 1]) for (const up of [0.08, 0.92]) {
    const r = low[0] + (high[0] - low[0]) * up;
    pile.put(brass, new THREE.SphereGeometry(0.0028, 6, 4), [Math.sin(s * (wide / 2 - 0.014)) * r, low[1] + (high[1] - low[1]) * up, Math.cos(s * (wide / 2 - 0.014)) * r]);
  }
  const baize = std('#FFFFFF', { rough: 0.98, flat: false, emissive: '#FFFFFF', ei: 0.3 });
  baize.map = baize.emissiveMap = picture(1024, 1024, drawBaize);
  solid(own, new THREE.CircleGeometry(size - 0.05, sides).rotateX(-Math.PI / 2).translate(0, tall + 0.0005, 0), baize);
  // The footlights: a brass shell behind each little lamp, turned to what it lights.
  for (const [x, z] of FEET) {
    pile.put(brass, lathe([[0.027, 0], [0.027, 0.005], [0.021, 0.009], [0.017, 0.009]], LOW ? 10 : 18), [x, tall, z]);
    pile.put(glass, new THREE.SphereGeometry(0.0165, LOW ? 8 : 12, 4, 0, TAU, 0, Math.PI / 2), [x, tall + 0.006, z]);
    pile.put(brass, new THREE.SphereGeometry(0.03, LOW ? 6 : 12, 5, 0, Math.PI, 0.35, 1.2).scale(1, 1.15, 0.8), [x, tall - 0.002, z + 0.004]);
    if (!LOW) glow(own, '#FFB864', 0.17, x, tall + 0.022, z - 0.012, 0.55);
  }
  // The crook, up behind the jacket and over its collar.
  const [x, z] = outfit;
  const top = tall + 1.78;
  const crook = new THREE.CatmullRomCurve3([[x, tall, z - 0.235], [x, tall + 0.8, z - 0.235], [x, top - 0.16, z - 0.235], [x, top + 0.09, z - 0.2], [x, top + 0.155, z - 0.1], [x, top + 0.085, z - 0.012], [x, top + 0.018, z], [x, top + 0.002, z + 0.018], [x, top + 0.012, z + 0.036]].map((p) => new THREE.Vector3(...p)));
  pile.put(brass, new THREE.TubeGeometry(crook, LOW ? 18 : 28, 0.0095, LOW ? 5 : 7), [0, 0, 0]);
  pile.put(brass, new THREE.SphereGeometry(0.0135, 10, 7), [x, top + 0.014, z + 0.038]);
  pile.put(brass, lathe([[0.05, 0], [0.05, 0.006], [0.03, 0.014], [0.016, 0.03], [0.011, 0.05]], 20), [x, tall, z - 0.235]);
  // The hat block: walnut turned in rings, vases and beads, bound in brass, with a head of pale lime wood.
  const walnut = std('#FFFFFF', { rough: 0.28, flat: false, emissive: '#FFFFFF', ei: 0.16 });
  walnut.map = walnut.emissiveMap = picture(256, 1024, (pen, w, h) => {
    pen.save();
    pen.translate(w, 0);
    pen.rotate(Math.PI / 2);
    grained(pen, h, w, '#8A5230', 41);
    pen.restore();
    // Lit from below by the footlight before it.
    const up = pen.createLinearGradient(0, h, 0, 0);
    up.addColorStop(0, 'rgba(255,190,110,0.4)');
    up.addColorStop(0.4, 'rgba(255,170,90,0.08)');
    up.addColorStop(1, 'rgba(20,8,2,0.25)');
    pen.fillStyle = up;
    pen.fillRect(0, 0, w, h);
  });
  const n = LOW ? 10 : 18;
  pile.put(walnut, lathe([[0.001, 0.012], [0.1, 0.012], [0.106, 0.018], [0.104, 0.026], [0.088, 0.032], [0.08, 0.042], [0.05, 0.052], [0.032, 0.07], [0.026, 0.092], [0.034, 0.104], [0.034, 0.112], [0.024, 0.122], [0.03, 0.15], [0.041, 0.2], [0.044, 0.235], [0.036, 0.29], [0.022, 0.34], [0.0165, 0.37]], n), [fx, tall, fz]);
  pile.put(walnut, lathe([[0.0165, 0.385], [0.0215, 0.41], [0.0225, 0.5], [0.0185, 0.72], [0.015, 0.89]], n), [fx, tall, fz]);
  pile.put(walnut, lathe([[0.015, 0.905], [0.026, 0.93], [0.038, 0.965], [0.041, 0.99], [0.033, 1.03], [0.02, 1.06], [0.017, 1.09], [0.025, 1.105], [0.025, 1.115], [0.017, 1.13], [0.018, 1.2], [0.022, fy - 0.035]], n), [fx, tall, fz]);
  for (const y of [0.377, 0.897]) pile.put(brass, lathe([[0.015, y - 0.01], [0.0215, y - 0.008], [0.025, y], [0.0215, y + 0.008], [0.015, y + 0.01]], n), [fx, tall, fz]);
  for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU + 0.5; pile.put(brass, new THREE.SphereGeometry(0.0125, 8, 6), [fx + Math.sin(a) * 0.088, tall + 0.009, fz + Math.cos(a) * 0.088]); }
  pile.put(std('#C79A68', { rough: 0.5, flat: false, emissive: '#4A3018', ei: 0.5 }), lathe([[0.02, fy - 0.04], [0.045, fy - 0.03], [0.068, fy - 0.016], [0.0765, fy - 0.004], [0.0785, fy + 0.01], [0.074, fy + 0.05], [0.058, fy + 0.082], [0.03, fy + 0.099], [0.001, fy + 0.103]], LOW ? 12 : 18), [fx, tall, fz]);
  pile.done();
  return own;
}

///////////////
// The fez
///////////////

// The fez: red felt, a blunt cone a little longer than it is wide, its top edge rubbed round and its foot turned in
// over a leather band; from the stalk in the middle of its top a black silk cord runs over the edge to a tassel,
// which hangs from there by itself. Gives back the tassel, to swing.
export function fez(group) {
  const felt = std('#FFFFFF', { rough: 0.97, flat: false });
  felt.map = canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = '#96101A';
    pen.fillRect(0, 0, w, h);
    // Its nap, brushed downward, and the pressing of the block in it.
    for (let k = 0; k < 9000; k += 1) {
      pen.fillStyle = k % 3 ? 'rgba(60,0,6,0.13)' : 'rgba(255,96,84,0.1)';
      pen.fillRect(chance(k) * w, chance(k + 0.5) * h, 1, 2 + (k % 5));
    }
    for (let k = 0; k < 26; k += 1) {
      const [x, y, r] = [(k * 197) % w, (k * 83) % h, 26 + ((k * 31) % 44)];
      const soft = pen.createRadialGradient(x, y, 0, x, y, r);
      soft.addColorStop(0, k % 2 ? 'rgba(70,0,8,0.16)' : 'rgba(255,90,80,0.09)');
      soft.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = soft;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // (v runs from its foot, at the picture's bottom, over the edge to the middle of its top.)
    const foot = pen.createLinearGradient(0, h, 0, h * 0.9);
    foot.addColorStop(0, 'rgba(40,0,4,0.6)');
    foot.addColorStop(1, 'rgba(40,0,4,0)');
    pen.fillStyle = foot;
    pen.fillRect(0, h * 0.9, w, h * 0.1);
  });
  felt.map.wrapS = THREE.RepeatWrapping;
  felt.bumpMap = felt.map;
  felt.bumpScale = 0.6;
  felt.emissive = new THREE.Color('#FFFFFF');
  felt.emissiveMap = felt.map;
  felt.emissiveIntensity = 0.1;
  const silk = std('#17131A', { rough: 0.36, flat: false, emissive: '#0A070B' });
  const body = new THREE.Group();
  body.scale.set(0.95, 1, 1.05);
  group.add(body);
  solid(body, lathe([[0.084, 0.003], [0.0868, 0], [0.0876, 0.0025], [0.087, 0.008], [0.0795, 0.05], [0.0715, 0.092], [0.069, 0.1065], [0.0672, 0.1115], [0.0635, 0.1142], [0.056, 0.115], [0.03, 0.1138], [0.0001, 0.1134]], 48), felt);
  solid(body, lathe([[0.066, 0.1], [0.0815, 0.03], [0.084, 0.003]], 32), std('#3A2014', { rough: 0.6, flat: false }));
  const pile = heap(group);
  const [way, edge] = [-0.42, 0.0695];
  const out = (r, y) => [Math.sin(way) * r * 0.95, y, Math.cos(way) * r * 1.05];
  const cord = (points, segs) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segs, 0.0017, 5);
  pile.put(silk, new THREE.CylinderGeometry(0.0022, 0.0034, 0.009, 8), [0, 0.1175, 0]);
  pile.put(silk, new THREE.SphereGeometry(0.0034, 8, 6), [0, 0.122, 0]);
  pile.put(silk, cord([[0, 0.119, 0], out(0.008, 0.1162), out(0.034, 0.1158), out(0.06, 0.1168), out(edge + 0.0005, 0.1125)], 16), [0, 0, 0]);
  pile.done();
  // The tassel, about the point on the edge it hangs from: cord, knot, a bound neck and its loose threads.
  const tassel = new THREE.Group();
  tassel.position.set(...out(edge + 0.0005, 0.1125));
  tassel.rotation.y = way;
  group.add(tassel);
  const threads = heap(tassel);
  // (Lying down the felt, which leans out from under it.)
  const down = (y, more = 0) => 0.0025 + -y * 0.176 + more;
  threads.put(silk, cord([[0, 0, 0], [0, -0.008, down(-0.008, 0.001)], [0.0008, -0.026, down(-0.026, 0.001)], [0, -0.044, down(-0.044, 0.002)]], 8), [0, 0, 0]);
  const hang = down(-0.05, 0.0045);
  threads.put(silk, new THREE.SphereGeometry(0.0052, 10, 8), [0, -0.047, hang]);
  threads.put(silk, lathe([[0.003, -0.05], [0.0062, -0.0535], [0.0066, -0.058], [0.0048, -0.0612], [0.0048, -0.0635], [0.0064, -0.068], [0.0076, -0.09], [0.0078, -0.103], [0.001, -0.106]].reverse(), 10), [0, 0, hang]);
  for (let k = 0; k < 26; k += 1) {
    const a = (k * TAU) / 26;
    const spread = 0.0088 + 0.0016 * Math.sin(k * 5.1);
    const long = 0.112 + 0.004 * Math.sin(k * 3.7);
    const at = (r, y) => new THREE.Vector3(Math.sin(a) * r, -y, hang + Math.max(Math.cos(a) * r, -0.0045) + (y - 0.06) * 0.1);
    threads.put(silk, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0.0052, 0.0625), at(0.0078, 0.074), at(spread, 0.092), at(spread * 1.04 + 0.0006 * Math.sin(k * 9), long)]), 3, 0.00115, 3), [0, 0, 0]);
  }
  threads.done();
  return { tassel };
}

const ease = (p) => p * p * (3 - 2 * p);
const bump = (p) => Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);

// Set in `group` (its find, on its block), and on the head of `figure`, whoever is in the wardrobe's mirror. Gives
// back what the rest here works on.
export function laidFez(group, figure) {
  const own = new THREE.Group();
  group.add(own);
  const f = { group, own, tassels: [fez(own).tassel], from: new THREE.Vector3(), on: 0 };
  if (figure) {
    const worn = own.clone();
    worn.position.set(0, PLAN.eye + 0.036, 0.012);
    worn.scale.setScalar(1.14);                      // over the figure's hair
    worn.rotation.set(0.1, Math.PI, 0.07);
    worn.visible = false;
    worn.traverse((each) => each.layers.set(1));     // the layer only that mirror draws (areas/wardrobe.js SEEN)
    figure.body.add(worn);
    figure.fez = f.worn = worn;
    f.tassels.push(worn.children.find((each) => each.isGroup && each.position.y > 0.1));
    f.figure = figure;
  }
  return f;
}
// Up off its block, over the owner's eyes and onto their head, where only the mirror shows it; or back.
export function moveFez(p, f, state, parts) {
  const k = f.on = state.on ? ease(p) : 1 - ease(p);
  const eye = parts.finds.tool.eye;
  const rest = f.group.position;
  if (eye.y > -50) f.from.set(eye.x - rest.x, eye.y + 0.34 - rest.y, eye.z - rest.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -f.group.rotation.y);
  f.own.position.copy(f.from).multiplyScalar(k);
  f.own.position.y += 0.12 * bump(k);
  f.own.rotation.y = k * Math.PI;
  f.own.visible = k < 0.97;
  if (f.worn) {
    f.worn.visible = k > 0.9;
    f.figure.hat.visible = !f.worn.visible && Boolean(f.figure.outfit?.hat);
  }
}
export const tipFez = (label) => (parts) => (parts?.finds?.fez?.on > 0.5 ? 'The fez: put it back' : label);
// Its tassel stirs, and swings as whoever wears it turns (`turn`, sonics.js).
export function stirFez(t, f, turn) {
  f.tassels.forEach((tassel, k) => { if (tassel) tassel.rotation.z = 0.03 * Math.sin(t * 1.3 + k) + (k || f.on > 0 ? 0.07 * Math.sin(t * 2.1) + turn * 0.5 : 0); });
}
// Its sketch in the journal, in a box `s` wide about (x, y).
export function sketchFez(pen, x, y, s) {
  pen.beginPath();
  pen.moveTo(x - s * 0.26, y + s * 0.2);
  pen.lineTo(x - s * 0.19, y - s * 0.2);
  pen.quadraticCurveTo(x, y - s * 0.26, x + s * 0.19, y - s * 0.2);
  pen.lineTo(x + s * 0.26, y + s * 0.2);
  pen.quadraticCurveTo(x, y + s * 0.28, x - s * 0.26, y + s * 0.2);
  pen.moveTo(x, y - s * 0.24);
  pen.quadraticCurveTo(x + s * 0.2, y - s * 0.3, x + s * 0.25, y - s * 0.12);
  pen.lineTo(x + s * 0.27, y + s * 0.02);
  for (const k of [-1, 0, 1]) { pen.moveTo(x + s * 0.27, y + s * 0.02); pen.lineTo(x + s * (0.28 + k * 0.03), y + s * 0.16); }
  pen.stroke();
}
