// Stern hangar and arrival hall, with a service transfer to the engineering deck.
import { THREE, basic, box, glow, sign, std } from '../../../storyboard/rig.js';
import { SHUTTLEBAY, toRoom } from './plan.js';
import { hash, pile, placard, quad, tiled } from './engineering.js';
import { arrivalPose } from './flight.js';

export const ready = true;

const { deck, hall, stern, transfer, engineering } = SHUTTLEBAY;
const y = deck.at[1];
const bulkhead = SHUTTLEBAY.DOORWAYS[0];
const [doorW, doorH] = bulkhead.span;
const bayEnd = bulkhead.at[2];
const hallEnd = hall.at[2] + hall.half[1];
const aft = stern.at[2];
const warm = basic('#EED2A0');
const cold = basic('#B3E2ED');
const amber = basic('#E8B365');
const dim = std('#242F32', { rough: 0.5, metal: 0.18, emissive: '#28393A', ei: 0.26 });
const charcoal = std('#39464A', { rough: 0.41, metal: 0.23, emissive: '#293B3C', ei: 0.26 });
const alloy = std('#657D80', { rough: 0.38, metal: 0.35, emissive: '#34454B', ei: 0.28, flat: false });
const truss = std('#727B6C', { rough: 0.42, metal: 0.30, emissive: '#5C593C', ei: 0.18, flat: false });
const edge = std('#A8AD91', { rough: 0.36, metal: 0.32, emissive: '#55563D', ei: 0.23, flat: false });
const marks = std('#A69459', { rough: 0.74, emissive: '#534827', ei: 0.32 });
const SIGNALS = [basic('#EA6D4D'), basic('#76D4B1')];

function plateSkin(pen, w, h) {
  pen.fillStyle = '#777D75';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    const x = (i % 2) * w / 2;
    const z = Math.floor(i / 2) * h / 2;
    const light = 108 + Math.floor(hash(i + 19) * 18);
    pen.fillStyle = `rgb(${light},${light + 5},${light + 3})`;
    pen.fillRect(x + 1, z + 1, w / 2 - 2, h / 2 - 2);
    pen.strokeStyle = '#525954';
    pen.strokeRect(x + 1, z + 1, w / 2 - 2, h / 2 - 2);
    pen.fillStyle = '#92988B';
    for (const u of [5, w / 2 - 7]) for (const v of [5, h / 2 - 7]) pen.fillRect(x + u, z + v, 2, 2);
  }
  for (let i = 0; i < 720; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(151,156,139,0.35)' : 'rgba(51,57,52,0.18)';
    pen.fillRect(w * hash(i * 4.1), h * hash(i * 5.3), 1 + hash(i * 1.4) * 7, 1);
  }
}

function skin(color, across, along, metal = 0.15) {
  const mat = std(color, { rough: 0.56, metal, emissive: '#34413C', ei: 0.24, side: THREE.DoubleSide });
  mat.map = tiled(256, plateSkin, across, along);
  return mat;
}

function light(zone, color, intensity, distance, at) {
  const point = new THREE.PointLight(color, intensity, distance, 1.45);
  point.position.set(...at);
  zone.add(point);
}

function strut(heap, mat, top, foot, width, depth) {
  const a = new THREE.Vector3(...top);
  const b = new THREE.Vector3(...foot);
  const run = a.clone().sub(b);
  const geometry = new THREE.BoxGeometry(width, run.length(), depth);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), run.normalize()));
  heap.put(mat, geometry, a.lerp(b, 0.5).toArray());
}

function fixture(heap, x, height, z, length, color = cold) {
  heap.box(dim, 0.19, 0.12, length + 0.18, [x, height, z]);
  heap.box(alloy, 0.15, 0.044, length + 0.055, [x, height - 0.065, z]);
  heap.box(color, 0.09, 0.025, length, [x, height - 0.09, z]);
}

function parameters(z) {
  const flare = Math.max(0, Math.min(1, (z - aft) / 6));
  return { half: stern.span[0] / 2 + (deck.half[0] - stern.span[0] / 2) * flare, crown: stern.span[1] + flare };
}

function archAt(i, z) {
  const a = i * Math.PI / 12;
  const { half, crown } = parameters(z);
  return [half * Math.cos(a), y + Math.pow(Math.sin(a), 0.72) * crown, z];
}

function portal(zone, heap, z, half, high) {
  const jamb = doorW / 2 + 0.14;
  const sideWidth = half - doorW / 2;
  for (const s of [-1, 1]) {
    heap.box(charcoal, sideWidth, high, 0.33, [s * (half - sideWidth / 2), y + high / 2, z]);
    heap.box(alloy, 0.26, doorH + 0.27, 0.58, [s * jamb, y + doorH / 2, z]);
    heap.box(dim, 0.18, doorH * 0.83, 0.05, [s * jamb, y + doorH / 2, z - 0.304]);
    heap.box(cold, 0.055, doorH * 0.71, 0.028, [s * jamb, y + doorH / 2, z - 0.338]);
  }
  heap.box(charcoal, doorW, high - doorH, 0.34, [0, y + (doorH + high) / 2, z]);
  heap.box(alloy, doorW + 0.54, 0.23, 0.58, [0, y + doorH + 0.11, z]);
  sign(zone, 1.39, 0.21, placard('ARRIVALS / 07', '#DCE7D3', '#222E2D'),
    { y: y + doorH + 0.37, z: z - 0.184, ry: Math.PI, ppm: 240 });
}

// The shuttle's taper stays inside its parked footprint and keeps the aisle open.
function shuttle(zone, x, z, number, turn) {
  const ship = new THREE.Group();
  ship.position.set(x, y, z);
  ship.rotation.y = turn;
  zone.add(ship);
  const heap = pile(ship);
  const shell = skin('#BBC2B0', 1, 1, 0.24);
  const smoke = std('#1F414D', { rough: 0.26, metal: 0.32, emissive: '#24363F', ei: 0.4 });
  const runners = [[-2.77, 1.19, 0.34, 1.32], [1.38, 1.34, 0.36, 1.31], [2.65, 0.94, 0.46, 1.16]];
  const ring = ([cz, h, lo, hi]) => [
    [-h * 0.73, lo, cz], [h * 0.73, lo, cz], [h, lo + 0.22, cz],
    [h * 0.79, hi, cz], [-h * 0.79, hi, cz], [-h, lo + 0.22, cz],
  ];
  const stations = runners.map(ring);
  for (let i = 0; i < stations.length - 1; i += 1) {
    const [a, b] = stations.slice(i, i + 2);
    for (let k = 0; k < a.length; k += 1) {
      const next = (k + 1) % a.length;
      heap.put(i === 1 && (k === 2 || k === 4) ? smoke : shell, quad(a[next], a[k], b[k], b[next]));
    }
  }
  const [a, , b] = stations;
  heap.put(smoke, () => quad(b[5], b[2], b[3], b[4]));
  heap.put(shell, () => quad(b[0], b[1], b[2], b[5]));
  heap.put(charcoal, () => quad(a[2], a[5], a[4], a[3]));
  heap.put(charcoal, () => quad(a[1], a[0], a[5], a[2]));
  for (const s of [-1, 1]) {
    heap.box(charcoal, 0.35, 0.39, 3.9, [s * 1.34, 0.62, -0.42]);
    heap.box(alloy, 0.2, 0.079, 3.66, [s * 1.43, 0.83, -0.43]);
    heap.box(dim, 0.2, 0.14, 4.1, [s * 1.07, 0.12, -0.2]);
    heap.box(alloy, 0.09, 0.34, 0.09, [s * 1.07, 0.29, -1.75]);
    heap.box(alloy, 0.09, 0.34, 0.09, [s * 1.07, 0.29, 1.29]);
    heap.box(SIGNALS[(s + 1) / 2], 0.14, 0.08, 0.11, [s * 1.35, 0.79, 1.55]);
    heap.box(cold, 0.16, 0.12, 0.03, [s * 1.35, 0.67, -2.381]);
    heap.box(dim, 0.023, 0.39, 1.72, [s * 1.187, 0.77, -0.44]);
    for (let n = 0; n < 3; n += 1) {
      heap.box(smoke, 0.025, 0.13, 0.21, [s * 1.13, 1.15, -1.4 + n * 0.41]);
    }
    sign(ship, 1.23, 0.135, placard(`NCC-1701 / ${number}`, '#273236', '#AEB7A9'),
      { x: s * 1.203, y: 0.78, z: -0.43, ry: s * Math.PI / 2, ppm: 210 });
  }
  heap.box(alloy, 0.055, 0.64, 0.04, [0, 0.888, 2.657]);
  heap.box(alloy, 0.055, 0.64, 0.04, [0, 0.888, -2.8]);
  heap.done();
  return ship;
}

function buildDeck(zone) {
  const heap = pile(zone);
  const floor = skin('#9BADA7', 8, 7, 0.21);
  const hullLiner = skin('#8F9891', 3, 2);
  const shield = new THREE.Shape();
  const ribs = [aft, -218.8, -215.6, -212.4, -209.2, -206, -202.8, bayEnd];
  for (let r = 0; r < ribs.length - 1; r += 1) {
    const [z0, z1] = ribs.slice(r, r + 2);
    const a = parameters(z0).half;
    const b = parameters(z1).half;
    heap.put(floor, () => quad([-a, y, z0], [-b, y, z1], [b, y, z1], [a, y, z0]));
    for (let j = 0; j < 12; j += 1) {
      const p = archAt(j, z0);
      const q = archAt(j + 1, z0);
      const t = archAt(j + 1, z1);
      const u = archAt(j, z1);
      heap.put(hullLiner, () => quad(q, p, u, t));
    }
  }
  for (const z of ribs) {
    for (let j = 0; j < 12; j += 1) {
      const a = archAt(j, z);
      const b = archAt(j + 1, z);
      strut(heap, charcoal, a, b, z === aft ? 0.42 : 0.26, z === aft ? 0.54 : 0.28);
      const inside = ([x, yy, zz]) => [x * 0.975, y + (yy - y) * 0.979, zz];
      strut(heap, alloy, inside(a), inside(b), 0.088, 0.22);
    }
    for (const s of [-1, 1]) {
      const { half } = parameters(z);
      const base = s * (half - 0.31);
      const branch = [s * (half - 2.18), y + 5.3, z];
      strut(heap, charcoal, branch, [base, y + 0.11, z], 0.42, 0.43);
      strut(heap, alloy, [s * (half - 4.98), y + 7.65, z], branch, 0.25, 0.31);
      strut(heap, charcoal, [s * (half - 0.6), y + 6.88, z], branch, 0.31, 0.36);
      const hx = s * (half - 4.8);
      fixture(heap, hx, y + 7.68, z + 0.15, 0.58);
      heap.box(amber, 0.088, 0.1, 0.19, [s * (half - 0.78), y + 1.35, z + 0.23]);
    }
  }
  shield.moveTo(stern.span[0] / 2, 0);
  for (let i = 1; i <= 12; i += 1) {
    const [x, yy] = archAt(i, aft);
    shield.lineTo(x, yy - y);
  }
  shield.closePath();
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(shield), basic('#223B45', { side: THREE.DoubleSide }));
  pane.scale.set(2.0, 1.7, 1);
  pane.position.set(0, y - 2, aft - 5.65);
  pane.userData.outside = 'window';
  zone.add(pane);
  // The docked shuttle's boarding deck runs up to the open sill.
  heap.box(charcoal, 2.8, 0.15, 5.55, [0, y - 0.075, aft - 2.59]);
  for (const s of [-1, 1]) {
    heap.box(alloy, 0.09, 0.18, 5.4, [s * 1.38, y + 0.02, aft - 2.59]);
    for (let i = 0; i < 8; i += 1) {
      heap.box(i % 3 === 0 ? warm : cold, 0.045, 0.008, 0.18, [s * 1.27, y + 0.004, aft - 0.38 - i * 0.66]);
    }
  }
  heap.box(dim, stern.span[0] - 0.35, 0.19, 0.68, [0, y - 0.064, aft + 0.25]);
  heap.box(alloy, stern.span[0] - 0.58, 0.042, 0.14, [0, y + 0.015, aft + 0.15]);
  for (let i = -11; i <= 11; i += 1) {
    heap.box(i % 3 === 0 ? cold : charcoal, 0.16, 0.018, 0.22, [i * 0.75, y + 0.015, aft + 0.51]);
  }
  portal(zone, heap, bayEnd, deck.half[0], deck.height);
  for (const s of [-1, 1]) {
    heap.box(marks, 0.048, 0.009, bayEnd - aft - 1, [s * 2.67, y + 0.004, (bayEnd + aft) / 2]);
    heap.box(charcoal, 0.28, 0.07, bayEnd - aft - 1, [s * 2.93, y - 0.022, (bayEnd + aft) / 2]);
    for (const z of [-220.3, -218, -215.7, -213.4, -211.1, -208.8, -206.5, -204.2, -201.9]) {
      heap.box(cold, 0.076, 0.012, 0.2, [s * 2.93, y + 0.02, z]);
      heap.box(marks, 0.065, 0.012, 0.6, [s * 3.22, y + 0.006, z]);
    }
    for (const z of [-216.5, -213.3, -210.1, -206.9, -203.7, -200.5]) {
      const x = s * 11.85;
      heap.box(charcoal, 0.48, 0.92, 2.68, [x, y + 0.46, z]);
      heap.box(truss, 0.55, 0.075, 2.7, [x, y + 0.94, z]);
      heap.box(warm, 0.035, 0.085, 0.55, [x - s * 0.25, y + 0.71, z]);
    }
    for (const z of [-214, -207.6, -201.2]) {
      const x = s * 10.86;
      heap.box(dim, 0.85, 0.12, 2.35, [x, y + 2.89, z]);
      heap.box(truss, 0.15, 0.16, 2.37, [x - s * 0.37, y + 2.89, z]);
      strut(heap, truss, [x - s * 0.39, y + 2.83, z + 0.9], [x + s * 0.76, y + 0.2, z - 0.9], 0.13, 0.15);
      strut(heap, charcoal, [x - s * 0.39, y + 2.83, z - 0.9], [x + s * 0.76, y + 0.2, z + 0.9], 0.11, 0.14);
      fixture(heap, x - s * 0.3, y + 2.74, z, 0.7, warm);
    }
  }
  for (const z of [-219.6, -206.2, -200.2]) {
    for (const s of [-1, 1]) heap.box(marks, 0.93, 0.008, 0.115, [s * 0.43, y + 0.006, z - s * 0.21], [0, s * 0.51, 0]);
  }
  for (const [x, z, n] of [[-7.6, -212, '01'], [7.6, -209, '02']]) {
    for (const s of [-1, 1]) {
      heap.box(marks, 0.047, 0.009, 6.18, [x + s * 1.98, y + 0.004, z]);
      heap.box(marks, 3.91, 0.009, 0.048, [x, y + 0.004, z + s * 3.09]);
    }
    sign(zone, 1.4, 0.56, placard(`PAD ${n}`, '#BCCAAD', '#485550'), { x, y: y + 0.006, z: z + 3.02, rx: -Math.PI / 2, ppm: 145 });
    shuttle(zone, x, z, n, x < 0 ? 0.04 : -0.06);
  }
  heap.done();
  light(zone, '#A0D6E3', 45, 17, [-2.5, y + 6.4, -217.8]);
  light(zone, '#C0DAD1', 50, 17, [4.3, y + 6.7, -210.3]);
  light(zone, '#E7C994', 38, 14, [-4, y + 5.3, -203.4]);
  zone.add(new THREE.HemisphereLight('#BBCCC8', '#4B5149', 1.18));
}

function overheadPipe(heap, material, x, height, start, end, radius) {
  const points = [[x, y + 0.29, start + 0.28], [x, height - 0.45, start + 0.28], [x, height, start + 0.75],
    [x, height, end - 1.4], [x * 0.78, height + 0.32, end - 0.78], [x * 0.66, height + 0.32, end - 0.17]];
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  heap.put(material, () => new THREE.TubeGeometry(curve, 19, radius, 8, false));
  for (let z = start + 2.85; z < end - 2; z += 3) {
    heap.cyl(edge, radius + 0.036, radius + 0.036, 0.09, [x, height, z], [Math.PI / 2, 0, 0], 12);
    heap.box(charcoal, 0.06, hall.height - (height - y), 0.1, [x, (y + hall.height + height) / 2, z]);
  }
}

function hallKiosk(zone) {
  const [x, yy, z] = transfer.at;
  const kiosk = new THREE.Group();
  kiosk.position.set(x + 1.12, yy, z + 0.52);
  zone.add(kiosk);
  box(kiosk, 0.48, 0.1, 0.43, dim, 0, 0.05, 0, false);
  box(kiosk, 0.22, 1.15, 0.22, truss, 0, 0.63, 0, false);
  box(kiosk, 0.46, 0.45, 0.22, charcoal, 0, 1.34, 0, false).name = 'shuttle-engineering-transfer';
  sign(kiosk, 0.4, 0.19, placard('ENGINEERING', '#C8E7DA', '#203232'),
    { y: 1.39, z: -0.115, ry: Math.PI, ppm: 340 });
  box(kiosk, 0.18, 0.03, 0.018, amber, 0, 1.24, -0.12, false);
}

function buildHall(zone) {
  const heap = pile(zone);
  const { height, half: [w] } = hall;
  const floor = skin('#8F9282', 3, 7);
  const walls = skin('#607371', 3, 6);
  const roof = skin('#4D5C59', 3, 6);
  const back = (hallEnd + bayEnd) / 2;
  const length = hallEnd - bayEnd;
  heap.box(floor, w * 2, 0.15, length, [0, y - 0.075, back]);
  heap.box(roof, w * 2, 0.14, length, [0, y + height + 0.04, back]);
  for (const s of [-1, 1]) {
    heap.box(walls, 0.15, height, length, [s * w, y + height / 2, back]);
    heap.box(dim, 0.18, 0.31, length, [s * (w - 0.13), y + 0.155, back]);
    heap.box(marks, 0.053, 0.007, length - 0.4, [s * 2.64, y + 0.006, back]);
    heap.box(warm, 0.05, 0.016, length - 0.4, [s * 2.8, y + 0.008, back]);
    overheadPipe(heap, alloy, s * 2.75, y + 3.83, bayEnd, hallEnd, 0.125);
    overheadPipe(heap, charcoal, s * 3.54, y + 4.77, bayEnd, hallEnd, 0.099);
    overheadPipe(heap, dim, s * 3.88, y + 4.95, bayEnd + 0.13, hallEnd, 0.064);
    heap.rod(truss, [s * 4.13, y + 0.73, bayEnd + 0.23], [s * 4.13, y + 0.73, hallEnd - 0.24], 0.083, 8);
  }
  const spacing = 3;
  for (let i = 0; i < 6; i += 1) {
    const z = bayEnd + 1.48 + i * spacing;
    heap.box(dim, w * 2, 0.23, 0.24, [0, y + height - 0.11, z]);
    heap.box(alloy, w * 2, 0.04, 0.31, [0, y + height - 0.25, z]);
    for (const s of [-1, 1]) {
      const x = s * 4.04;
      heap.cyl(truss, 0.37, 0.43, height - 0.11, [x, y + height / 2, z], [0, 0, 0], 12);
      heap.cyl(dim, 0.46, 0.48, 0.14, [x, y + 0.07, z], [0, 0, 0], 12);
      heap.cyl(edge, 0.39, 0.4, 0.085, [x, y + 3.7, z], [0, 0, 0], 10);
      heap.box(dim, 0.45, 0.15, 0.63, [x - s * 0.05, y + 4.88, z]);
      const bracketX = s * 3.55;
      heap.box(charcoal, 0.11, 0.44, 0.23, [bracketX, y + 1.32, z]);
      heap.box(warm, 0.045, 0.29, 0.088, [bracketX - s * 0.07, y + 1.34, z]);
      if ((i + (s > 0 ? 1 : 0)) % 2 === 0) glow(zone, '#FFC88B', 0.48, bracketX - s * 0.13, y + 1.35, z, 0.34);
      fixture(heap, s * 2.35, y + height - 0.32, z + 0.17, 0.64, i % 3 === 1 ? cold : warm);
      if (i === 5) continue;
      const z0 = z + 0.24;
      const z1 = z + spacing - 0.24;
      const a = [s * 3.92, y + 0.92, z0];
      const b = [s * 3.92, y + height - 0.36, z1];
      const c = [s * 3.82, y + 0.92, z1];
      const d = [s * 3.82, y + height - 0.36, z0];
      heap.rod(i % 2 ? truss : alloy, a, b, 0.235, 10);
      heap.rod(i % 2 ? edge : charcoal, c, d, 0.2, 10);
      const joint = z + spacing / 2;
      heap.box(dim, 0.11, 0.74, 0.62, [s * 3.68, y + 3.12, joint], [0.3, 0, 0]);
      for (const k of [-1, 1]) {
        heap.box(alloy, 0.038, 0.069, 0.069, [s * 3.6, y + 3.13 + k * 0.22, joint], [0.3, 0, 0]);
      }
      heap.box(amber, 0.02, 0.073, 0.205, [s * 3.615, y + 2.89, joint]);
      if ((i + (s > 0 ? 1 : 0)) % 2 === 0) {
        const pool = glow(zone, '#FFC581', 0.58, s * 3.53, y + 2.90, joint, 0.44);
        pool.scale.set(0.73, 0.34, 1);
      }
    }
  }
  // Skinned rear face of the shared portal. The bay owns the wall and its clear opening.
  for (const s of [-1, 1]) {
    heap.box(alloy, 0.045, doorH * 0.75, 0.04, [s * (doorW / 2 + 0.14), y + doorH / 2, bayEnd + 0.31]);
    heap.box(cold, 0.042, doorH * 0.7, 0.024, [s * (doorW / 2 + 0.14), y + doorH / 2, bayEnd + 0.343]);
  }
  sign(zone, 1.4, 0.22, placard('AFT SHUTTLEBAY'), { y: y + doorH + 0.4, z: bayEnd + 0.18, ppm: 240 });
  heap.box(walls, w * 2, height, 0.21, [0, y + height / 2, hallEnd]);
  heap.box(dim, 3.15, 3.18, 0.16, [0, y + 1.59, hallEnd - 0.16]);
  for (const s of [-1, 1]) {
    heap.box(truss, 1.38, 2.82, 0.11, [s * 0.71, y + 1.53, hallEnd - 0.27]);
    heap.box(charcoal, 1.07, 0.22, 0.06, [s * 0.71, y + 2.36, hallEnd - 0.34]);
    heap.box(amber, 0.66, 0.03, 0.025, [s * 0.71, y + 2.38, hallEnd - 0.376]);
    heap.box(alloy, 0.087, 2.84, 0.063, [s * 1.46, y + 1.53, hallEnd - 0.33]);
  }
  sign(zone, 2.23, 0.29, placard('SERVICE TRANSFER', '#D8E2C5', '#30392F'),
    { y: y + 3.42, z: hallEnd - 0.125, ry: Math.PI, ppm: 220 });
  heap.box(truss, 0.042, 0.169, 0.38, [-2.638, y + 3.82, -194.45]);
  sign(zone, 0.35, 0.14, placard('VF 36', '#CCDEBB', '#486053'),
    { x: -2.614, y: y + 3.82, z: -194.45, ry: Math.PI / 2, ppm: 280 });
  hallKiosk(zone);
  heap.done();
  light(zone, '#FFC782', 26, 6.6, [-3.06, y + 2.92, -194.0]);
  light(zone, '#ADDFE0', 24, 9.4, [1.9, y + 4.09, -186.3]);
  zone.add(new THREE.HemisphereLight('#B9C3AF', '#5F5544', 0.76));
}

export function build({ zones }) {
  buildDeck(zones.shuttlebay);
  buildHall(zones['shuttle-hall']);
  const { at, turn } = arrivalPose(0);
  const approach = toRoom(at);
  const arrival = shuttle(zones.shuttlebay, approach[0], approach[2], '03', turn);
  arrival.position.y = approach[1];
  arrival.visible = false;
  return { arrival };
}

export function idle(t, own, drive) {
  if (!own?.arrival) return;
  const pose = drive?.phase === 'docked' ? arrivalPose(t) : null;
  const at = pose && toRoom(pose.at);
  own.arrival.visible = !!at && at[2] > aft - 4;
  if (!own.arrival.visible) return;
  own.arrival.position.set(...at);
  own.arrival.rotation.y = pose.turn;
}

export const controls = [{
  id: 'shuttle-to-engineering',
  part: 'shuttle-engineering-transfer',
  kind: 'panel',
  act: 'go',
  label: 'Service transfer to engineering',
  to: { ...engineering, seconds: 1.25 },
}];
