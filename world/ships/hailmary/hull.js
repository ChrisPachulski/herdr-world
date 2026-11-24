// The Hail Mary's hull, standing on its tail in its hangar cradle, nose toward +y. The berth faces
// the aisle at +z, so the way in is on that face: the lift gantry and the airlock.
//
// Built to plan.js's datum and nothing else (design.md, "The hull"), as frames 01 to 15 and 45 of
// the film show her, aft to forward:
// - the dark drive cluster under her: a square aft block with a small nozzle at each corner, dark
//   machinery drums, the toothed ring and the orange-gold foil wrap over it; no bell (01, 04);
// - the three long tanks round her thin spine, each a straight barrel of five sections, every one a
//   little different in girth, joined by raised grey rings, one wide dull orange-gold band near the
//   nose and a narrow patch at it, a flat nose with radial ribs (09, 13), and aft of the barrel a
//   long round tapered elbow bending in to the drive cluster (01, 04);
// - the two radiator lattice strips side by side across the aft end, out both sides, dark cells in a
//   light frame (02, 04, 14);
// - the large ribbed crew module over the drive: round port covers, a dark grille, rails and
//   handholds, red triangles, yellow labels and the logo, a blue-and-red swoosh with "НЕСКИЕ" over
//   a red band "РОССИЯ", running round the hull with its letters' tops aft as frame 10 has it; the
//   dark radial strut frame at its forward end with the four Beetles stowed on it (10, 11, 15);
// - the spine forward of it, modules of mixed widths all thinner than a tank, the airlock barrel out
//   of the lock module between the two forward tanks, its mouth a round ring in white quilted hull
//   (17), and at the nose the docking ring with its cross-braced hatch and two small dishes (13);
// - the side camera's and the aft camera's booms;
// - on the berth, ground equipment in yard steel, dark grey and safety yellow: the cradle under the
//   tanks' elbows and the gantry up the +z face with its lift car.
// The paint is a warm, grimy off-white with panel seams, its round surfaces smooth (no facets).
//
// From inside the rooms the hull is drawn in what the windows and camera screens show
// (interior.hullInView). The rooms are built GROW times the hull, so parts of it would stand in front
// of every window: the lift car, its gate and the gantry's head frame while the eye is in the lift
// shaft, and the crew section and the airlock while the eye is in the stack of rooms (plan.js STACK).
// Those are left out of any picture taken from there.
import { THREE, std, basic, place, box, cyl, canvasTex } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { hash } from './kit.js';
import {
  GROW, TANKS, ELBOW, DRIVE, MODULE, SPINE, DOCK, RADIATOR, BEETLES, LOCK, RAILS, CAR, GATE, STEP,
  CRADLE, SIDECAM, AFTCAM, STACK, LAYOUT,
} from './plan.js';

const PI = Math.PI;
const TAU = PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

export const PAINT = { hull: '#D9D4C7', plate: '#8E9196', dark: '#2B2E31', rough: 0.62, metal: 0.04 };
export const ACCENT = '#C9962E';

const COLOURS = {
  white: '#D9D4C7',                                  // the warm off-white paint
  scuff: '#BDB6A6',                                  // and where it is scuffed
  seam: '#A29B8B',                                   // the panel seams
  joint: '#8E9196',                                  // the grey ring joints
  dark: '#2B2E31',                                   // the drive's machinery, the strut frame
  foil: '#A85E2A',                                   // the darker orange-copper foil (09)
  plate: '#C3C0B8',                                  // the light grey modules of the spine
  steel: '#474C52',                                  // yard steel: the cradle, the gantry, the car
  yellow: '#D8A21C',                                 // and its safety yellow
  red: '#C3332B',                                    // the red triangles and the logo's band
  blue: '#2F4E8E',                                   // the logo's blue
  cold: '#3A1A0E',                                   // the nozzles' mouths at rest
  hot: '#FF9A3A',                                    // and burning
};

///////////////
// The tanks' shape
///////////////

// A tank at height y: how far its axis stands off the ship's and its radius. The straight barrel
// keeps each section's own girth; aft of it the elbow narrows and bends in to its tip.
function tankAt(y) {
  if (y >= TANKS.y0) {
    const i = TANKS.joints.findIndex((j) => y < j);
    return { off: TANKS.at, r: TANKS.girth[i < 0 ? TANKS.girth.length - 1 : i] };
  }
  const k = clamp((TANKS.y0 - y) / (TANKS.y0 - ELBOW.y));
  return { off: TANKS.at + (ELBOW.at - TANKS.at) * k, r: TANKS.girth[0] + (ELBOW.r - TANKS.girth[0]) * k };
}

// The point of tank `bearing`'s skin at height y nearest [x, z], `out` beyond it.
function onTank(bearing, x, z, y, out = 0.02) {
  const { off, r } = tankAt(y);
  const cx = off * Math.sin(bearing);
  const cz = off * Math.cos(bearing);
  const d = Math.hypot(x - cx, z - cz);
  return [cx + ((x - cx) / d) * (r + out), cz + ((z - cz) / d) * (r + out)];
}

// Where the Beetles are stowed: plan.js's bearings, but a bearing whose Beetle would sink into a
// tank (PI - 0.3 and PI + 0.3 lie against the tank at PI) moves to the middle of the nearest gap
// between the tanks, so all four stand clear on the strut frame between the tanks.
const GAPS = TANKS.bearings.map((a) => a + PI / 3);
function stowed(bearing) {
  const at = BEETLES.at;
  const clash = TANKS.bearings.some((a) => {
    const chord = Math.sqrt(at * at + TANKS.at * TANKS.at - 2 * at * TANKS.at * Math.cos(bearing - a));
    return chord - TANKS.r < BEETLES.body[0] + 0.05;
  });
  if (!clash) return bearing;
  const gap = (a) => Math.abs(Math.atan2(Math.sin(bearing - a), Math.cos(bearing - a)));
  return GAPS.reduce((best, a) => (gap(a) < gap(best) ? a : best));
}

///////////////
// Small makers
///////////////

// A group turned to a bearing round the ship's axis, measured from +z toward +x. Inside it, local z
// is the way out from the axis and local x runs along the hull's curve.
function turnTo(parent, bearing) {
  const group = new THREE.Group();
  group.rotation.y = bearing;
  parent.add(group);
  return group;
}

// A group on a tank's axis at height y, turned to `angle` round it: local z out from the axis.
function onAxis(tank, y, angle = 0) {
  const group = new THREE.Group();
  group.position.set(0, y, TANKS.at);
  group.rotation.y = angle;
  tank.add(group);
  return group;
}

// A rod of square section from a to b.
function rod(parent, a, b, t, material) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const mesh = box(parent, t, way.length(), t, material, 0, 0, 0, false);
  mesh.position.copy(from).addScaledVector(way, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, way.normalize());
  return mesh;
}

// A round tube from a to b.
function tube(parent, a, b, r, material, sides = 6) {
  const from = new THREE.Vector3(...a);
  const way = new THREE.Vector3(...b).sub(from);
  const mesh = cyl(parent, r, r, way.length(), material, 0, 0, 0, sides, false);
  mesh.position.copy(from).addScaledVector(way, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, way.normalize());
  return mesh;
}

// A drum standing along y from y0 to y1 round [x, z]: open (a band) or closed, all the way round or
// over `length` from `start` (a bearing, as turnTo's), its radius r at its foot and `top` at its head.
function drum(parent, r, y0, y1, material, { x = 0, z = 0, sides = 24, open = false, start = 0, length = TAU, top = r, shadow = true } = {}) {
  const geometry = new THREE.CylinderGeometry(top, r, y1 - y0, sides, 1, open, start, length);
  return place(parent, new THREE.Mesh(geometry, material), x, (y0 + y1) / 2, z, shadow);
}

// A flat round face across y at [x, y, z], facing up (+y) or down; a ring when `inner` is given.
function disc(parent, r, material, x, y, z, up = true, { sides = 24, inner = 0 } = {}) {
  const geometry = inner ? new THREE.RingGeometry(inner, r, sides) : new THREE.CircleGeometry(r, sides);
  const mesh = place(parent, new THREE.Mesh(geometry, material), x, y, z, false);
  mesh.rotation.x = up ? -PI / 2 : PI / 2;
  return mesh;
}

// A tank's elbow skin from y0 to y1, `grow` proud of it, all the way round or over an arc: each
// ring of it level, centred on the tank's axis at its height (tankAt), so it narrows and bends in as
// the elbow does and meets the barrel flush. Its normals are worked out from that shape, so it is
// shaded smooth with no seam.
function skin(parent, y0, y1, grow, material, { sides = 24, start = 0, length = TAU } = {}) {
  const geometry = new THREE.CylinderGeometry(1, 1, y1 - y0, sides, 1, true, start, length);
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const mid = (y0 + y1) / 2;
  const e = 0.01;
  for (let i = 0; i < p.count; i += 1) {
    const [s, c, y] = [p.getX(i), p.getZ(i), p.getY(i) + mid];
    const { off, r } = tankAt(y);
    const [a, b] = [tankAt(y - e), tankAt(y + e)];
    const [dr, doff] = [(b.r - a.r) / (2 * e), (b.off - a.off) / (2 * e)];
    p.setXYZ(i, s * (r + grow), y, c * (r + grow) + off);
    const v = new THREE.Vector3(s, -dr - c * doff, c).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeBoundingSphere();
  return place(parent, new THREE.Mesh(geometry, material), 0, 0, 0);
}

///////////////
// Pictures
///////////////

// A soft round blotch of colour.
function blotch(pen, x, y, r, rgb, alpha) {
  const fill = pen.createRadialGradient(x, y, 0, x, y, r);
  fill.addColorStop(0, `rgba(${rgb},${alpha})`);
  fill.addColorStop(1, `rgba(${rgb},0)`);
  pen.fillStyle = fill;
  pen.fillRect(x - r, y - r, 2 * r, 2 * r);
}

// The tanks' and modules' plating: warm off-white, grimed and streaked along the axis, scuffed
// lighter, panel seams down and round it with their rivets, boxed handholds, black square fittings
// and a yellow stencilled label (01, 12). `heavy` grimes it as the elbows are grimed (01).
function plating(heavy, seed) {
  return (pen, w, h) => {
    pen.fillStyle = COLOURS.white;
    pen.fillRect(0, 0, w, h);
    const k = (i) => hash(seed * 1000 + i);
    for (let i = 0; i < (heavy ? 70 : 34); i += 1) blotch(pen, k(i * 3) * w, k(i * 3 + 1) * h, (0.02 + 0.08 * k(i * 3 + 2)) * w * (heavy ? 1.3 : 1), '128,116,96', heavy ? 0.42 : 0.26);
    for (let i = 0; i < 18; i += 1) blotch(pen, k(300 + i * 2) * w, k(301 + i * 2) * h, 0.03 * w, '246,243,236', 0.5);
    for (let i = 0; i < (heavy ? 70 : 40); i += 1) {
      pen.fillStyle = `rgba(110,100,84,${0.08 + 0.14 * k(500 + i)})`;
      pen.fillRect(k(600 + i) * w, k(700 + i) * h, 1.5 + 3 * k(800 + i), h * (0.15 + 0.5 * k(900 + i)));
    }
    // The seams: eight panels round, three along; a dark line with a light edge, rivets along it.
    const seams = (x0, y0, x1, y1) => {
      pen.fillStyle = COLOURS.seam;
      pen.fillRect(x0, y0, Math.max(2, x1 - x0), Math.max(2, y1 - y0));
      pen.fillStyle = 'rgba(248,246,240,0.7)';
      pen.fillRect(x0 + (x1 > x0 ? 0 : 2), y0 + (y1 > y0 ? 0 : 2), Math.max(1, x1 - x0), Math.max(1, y1 - y0));
    };
    for (let i = 0; i < 8; i += 1) seams(((i + 0.5) * w) / 8, 0, ((i + 0.5) * w) / 8, h);
    for (const v of [0.02, 0.36, 0.7, 0.98]) seams(0, v * h, w, v * h);
    pen.fillStyle = 'rgba(70,66,60,0.55)';
    for (let i = 0; i < 8; i += 1) for (let y = 8; y < h; y += 22) pen.fillRect(((i + 0.5) * w) / 8 + 5, y, 2, 2);
    // Boxed handholds, black square fittings, a dark raceway line and the yellow label.
    pen.strokeStyle = '#6E6A62';
    pen.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) pen.strokeRect(k(40 + i) * w, k(50 + i) * h, 26, 9);
    pen.fillStyle = '#1D1F21';
    for (let i = 0; i < 4; i += 1) pen.fillRect(k(60 + i) * w, k(70 + i) * h, 10, 10);
    pen.fillStyle = 'rgba(60,62,66,0.7)';
    pen.fillRect(w * (0.08 + 0.1 * k(80)), 0, 3, h);
    pen.fillStyle = '#D9B43C';
    const [lx, ly] = [k(90) * w * 0.8, k(91) * h * 0.8];
    pen.fillRect(lx, ly, 40, 14);
    pen.fillStyle = '#3A3428';
    for (let i = 0; i < 5; i += 1) pen.fillRect(lx + 4 + i * 7, ly + 4, 4, 6);
  };
}

// The foil: dull orange-gold, crinkled, its creases dark and its folds catching the light.
function foilFace(pen, w, h) {
  pen.fillStyle = COLOURS.foil;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i += 1) {
    const [x, y] = [hash(i * 5) * w, hash(i * 5 + 1) * h];
    pen.strokeStyle = i % 2 ? 'rgba(70,34,12,0.6)' : 'rgba(236,158,96,0.6)';
    pen.lineWidth = 1 + 2 * hash(i * 5 + 2);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + (hash(i * 5 + 3) - 0.5) * 40, y + (hash(i * 5 + 4) - 0.5) * 30);
    pen.lineTo(x + (hash(i * 5 + 4) - 0.5) * 50, y + (hash(i * 5 + 2) - 0.2) * 30);
    pen.stroke();
  }
  for (let i = 0; i < 10; i += 1) blotch(pen, hash(400 + i) * w, hash(410 + i) * h, 0.15 * w, '90,56,16', 0.35);
}

// A tank's flat nose: a grey face with its radial ribs drawn in shadow, a ring round its hub.
function noseFace(pen, w, h) {
  const c = w / 2;
  pen.fillStyle = '#BDB9B0';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8B877E';
  pen.lineWidth = w * 0.012;
  for (const k of [0.3, 0.62, 0.95]) {
    pen.beginPath();
    pen.arc(c, c, c * k, 0, TAU);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(60,58,54,0.45)';
  for (let i = 0; i < 12; i += 1) {
    pen.save();
    pen.translate(c, c);
    pen.rotate((i * TAU) / 12 + 0.04);
    pen.fillRect(-c * 0.02, c * 0.3, c * 0.05, c * 0.65);
    pen.restore();
  }
  for (let i = 0; i < 14; i += 1) blotch(pen, hash(70 + i) * w, hash(90 + i) * h, 0.1 * w, '110,100,84', 0.3);
}

// The airlock barrel's skin and its mouth: white quilted panels, stitched in squares with a button
// at each corner (17).
function quiltFace(pen, w, h) {
  pen.fillStyle = '#E6E2D8';
  pen.fillRect(0, 0, w, h);
  const step = w / 8;
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 8; j += 1) {
      const fill = pen.createRadialGradient((i + 0.5) * step, (j + 0.5) * step, 0, (i + 0.5) * step, (j + 0.5) * step, step * 0.7);
      fill.addColorStop(0, 'rgba(255,255,255,0.6)');
      fill.addColorStop(1, 'rgba(160,152,138,0.5)');
      pen.fillStyle = fill;
      pen.fillRect(i * step, j * step, step, step);
    }
  }
  pen.strokeStyle = '#A9A396';
  pen.lineWidth = 2;
  for (let i = 0; i <= 8; i += 1) {
    pen.beginPath();
    pen.moveTo(i * step, 0);
    pen.lineTo(i * step, h);
    pen.moveTo(0, i * step);
    pen.lineTo(w, i * step);
    pen.stroke();
  }
  pen.fillStyle = '#8C8678';
  for (let i = 0; i <= 8; i += 1) for (let j = 0; j <= 8; j += 1) pen.fillRect(i * step - 2, j * step - 2, 4, 4);
}

// The radiators' lattice: square cells, dark, in a light frame (04, 06), `cols` by `rows` of them.
function lattice(cols, rows) {
  return (pen, w, h) => {
    pen.fillStyle = '#CDD0D2';
    pen.fillRect(0, 0, w, h);
    const [cw, ch] = [w / cols, h / rows];
    const edge = Math.max(3, cw * 0.09);
    for (let i = 0; i < cols; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        const fill = pen.createLinearGradient(0, j * ch, 0, (j + 1) * ch);
        fill.addColorStop(0, '#262C33');
        fill.addColorStop(1, '#171B20');
        pen.fillStyle = fill;
        pen.fillRect(i * cw + edge, j * ch + edge, cw - 2 * edge, ch - 2 * edge);
        pen.fillStyle = 'rgba(160,170,180,0.12)';
        pen.fillRect(i * cw + edge, j * ch + ch / 2 - 1, cw - 2 * edge, 2);
      }
    }
    pen.fillStyle = 'rgba(120,124,126,0.6)';
    for (let i = 0; i <= cols; i += 1) pen.fillRect(i * cw - 1, 0, 2, h);
  };
}

// The logo as frame 10 has it, drawn upright about [0, 0] at `ppm` pixels a metre: the round
// swoosh, blue and red, with its long red streak, the word "НЕСКИЕ" (the start of the word is hidden
// by the swoosh), and under it the red band "РОССИЯ".
function logo(pen, ppm) {
  const m = (v) => v * ppm;
  pen.strokeStyle = COLOURS.red;
  pen.lineWidth = m(0.012);
  pen.beginPath();
  pen.moveTo(m(-0.42), m(-0.02));
  pen.lineTo(m(-0.72), m(-0.3));
  pen.stroke();
  pen.lineWidth = m(0.05);
  pen.strokeStyle = COLOURS.blue;
  pen.beginPath();
  pen.arc(m(-0.42), m(0.02), m(0.13), PI * 0.55, PI * 1.75);
  pen.stroke();
  pen.strokeStyle = COLOURS.red;
  pen.beginPath();
  pen.arc(m(-0.42), m(0.02), m(0.13), PI * 1.85, PI * 2.45);
  pen.stroke();
  pen.fillStyle = COLOURS.blue;
  pen.font = `700 ${Math.round(m(0.15))}px ${FONT}`;
  pen.textAlign = 'left';
  pen.textBaseline = 'alphabetic';
  pen.fillText('НЕСКИЕ', m(-0.27), m(-0.01));
  pen.fillStyle = COLOURS.red;
  pen.fillRect(m(-0.27), m(0.03), m(0.74), m(0.15));
  pen.fillStyle = '#F2EEE6';
  pen.font = `600 ${Math.round(m(0.095))}px ${FONT}`;
  pen.textBaseline = 'middle';
  [...'РОССИЯ'].forEach((letter, i) => pen.fillText(letter, m(-0.2 + i * 0.105), m(0.105)));
}

// The crew module's skin, all the way round (u from the bearing -PI to PI, v from its foot to its
// head): fine axial ribs over light grey plating (10), grime, the seams between its rings, the band
// of rungs, panel seams with rivets, small red triangles, yellow labels, and the logo at the bearing
// facing the aisle, turned over as frame 10 shows it (the letters' tops aft, read toward -x).
function moduleFace(pen, w, h) {
  const px = (b) => ((b + PI) / TAU) * w;
  const py = (y) => ((MODULE.y1 - y) / (MODULE.y1 - MODULE.y0)) * h;
  const ppm = w / (TAU * MODULE.r);
  pen.fillStyle = '#D1CEC5';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 6) {
    pen.fillStyle = 'rgba(140,136,126,0.55)';
    pen.fillRect(x, 0, 1.5, h);
    pen.fillStyle = 'rgba(248,246,240,0.5)';
    pen.fillRect(x + 2.5, 0, 1, h);
  }
  for (let i = 0; i < 40; i += 1) blotch(pen, hash(i * 3 + 7) * w, hash(i * 3 + 8) * h, (0.02 + 0.05 * hash(i * 3 + 9)) * w, '120,110,92', 0.25);
  // The rings' seams, and the band of rungs between the first two rings.
  pen.fillStyle = '#8A877F';
  for (const y of [5.0, 5.25, 6.2]) pen.fillRect(0, py(y) - 3, w, 6);
  pen.fillStyle = '#5E605F';
  pen.fillRect(0, py(5.24), w, py(5.01) - py(5.24));
  pen.fillStyle = '#C9C6BE';
  for (let x = 0; x < w; x += 16) pen.fillRect(x, py(5.22), 5, py(5.03) - py(5.22));
  // Panel seams down each ring, clear of the logo, with their rivets.
  for (let i = 0; i < 6; i += 1) {
    const x = px(-PI + PI / 6 + (i * PI) / 3);
    pen.fillStyle = COLOURS.seam;
    pen.fillRect(x, 0, 3, h);
    pen.fillStyle = 'rgba(60,58,54,0.6)';
    for (let y = 10; y < h; y += 26) pen.fillRect(x + 6, y, 3, 3);
  }
  // Red triangles, pointing along the hull.
  pen.fillStyle = COLOURS.red;
  for (const [b, y, dir] of [[-0.95, 5.45, 1], [-0.62, 5.45, 1], [0.92, 4.25, -1], [2.0, 6.4, 1], [-2.2, 4.55, -1], [1.55, 7.3, 1], [2.75, 5.5, 1]]) {
    const [x, v, s] = [px(b), py(y), 0.035 * ppm];
    pen.beginPath();
    pen.moveTo(x - s, v + dir * s);
    pen.lineTo(x + s, v + dir * s);
    pen.lineTo(x, v - dir * s);
    pen.fill();
  }
  // Yellow stencilled labels.
  for (const [b, y] of [[1.25, 5.6], [-1.35, 7.0], [2.6, 4.25], [-2.7, 6.9]]) {
    pen.fillStyle = '#D9B43C';
    pen.fillRect(px(b), py(y), 0.16 * ppm, 0.05 * ppm);
    pen.fillStyle = '#3A3428';
    for (let i = 0; i < 6; i += 1) pen.fillRect(px(b) + (0.012 + i * 0.024) * ppm, py(y) + 0.014 * ppm, 0.014 * ppm, 0.022 * ppm);
  }
  // The logo, toward the aisle, turned over.
  pen.save();
  pen.translate(px(0) + 0.08 * ppm, py(6.86));
  pen.rotate(PI);
  logo(pen, ppm);
  pen.restore();
}

// The burn's bloom (45): a hot white-gold middle, an orange-gold disc round it and short rays out
// of its rim, fading to nothing.
function bloomFace(pen, w, h) {
  const c = w / 2;
  const fill = pen.createRadialGradient(c, c, 0, c, c, c);
  fill.addColorStop(0, 'rgba(255,248,224,1)');
  fill.addColorStop(0.18, 'rgba(255,214,130,0.95)');
  fill.addColorStop(0.42, 'rgba(255,160,60,0.55)');
  fill.addColorStop(0.62, 'rgba(240,110,30,0.12)');
  fill.addColorStop(1, 'rgba(240,100,20,0)');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    const a = (i * TAU) / 40 + 0.07 * hash(i);
    const [r0, r1] = [c * 0.3, c * (0.62 + 0.3 * hash(i + 50))];
    const ray = pen.createLinearGradient(c + Math.cos(a) * r0, c + Math.sin(a) * r0, c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ray.addColorStop(0, 'rgba(255,200,110,0.7)');
    ray.addColorStop(1, 'rgba(255,140,50,0)');
    pen.strokeStyle = ray;
    pen.lineWidth = c * (0.012 + 0.02 * hash(i + 90));
    pen.beginPath();
    pen.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    pen.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    pen.stroke();
  }
}

// A lit material with its own picture, smooth or flat.
function painted(color, draw, [w, h], { rough = 0.62, metal = 0.04, flat = false, side } = {}) {
  const material = std(color, { rough, metal, flat, side });
  material.map = canvasTex(w, h, draw);
  return material;
}

// The hull's materials, made once a build.
function materials() {
  return {
    paint: painted('#FFFFFF', plating(false, 1), [1024, 512]),
    grime: painted('#FFFFFF', plating(true, 2), [1024, 512]),
    plate: painted(COLOURS.plate, plating(false, 3), [1024, 512]),
    module: painted('#FFFFFF', moduleFace, [2048, Math.round((2048 * (MODULE.y1 - MODULE.y0)) / (TAU * MODULE.r))]),
    foil: painted('#FFFFFF', foilFace, [512, 256], { rough: 0.58, metal: 0.3 }),
    nose: painted('#FFFFFF', noseFace, [256, 256]),
    quilt: painted('#FFFFFF', quiltFace, [256, 256], { rough: 0.8 }),
    joint: std(COLOURS.joint, { rough: 0.5, metal: 0.35, flat: false }),
    dark: std(COLOURS.dark, { rough: 0.6, metal: 0.4, flat: false }),
    machine: std('#3C4044', { rough: 0.55, metal: 0.5 }),
    hatch: std('#DCD7CB', { rough: 0.55, metal: 0.05, flat: false }),
    cover: std('#E6E2D8', { rough: 0.5, metal: 0.05, flat: false }),
    window: std('#9CC3D6', { rough: 0.12, metal: 0.55 }),
    dish: std('#D2CFC6', { rough: 0.5, metal: 0.2, flat: false, side: THREE.DoubleSide }),
    frame: std('#CDD0D2', { rough: 0.5, metal: 0.3 }),
    steel: std(COLOURS.steel, { rough: 0.6, metal: 0.4 }),
    yellow: std(COLOURS.yellow, { rough: 0.55, metal: 0.15 }),
    mouth: basic(COLOURS.cold, { fog: false, side: THREE.DoubleSide }),
  };
}

///////////////
// Joining, and what the rooms see
///////////////

// The plain pieces under `group` joined into one mesh for each material, in the group's own frame,
// so the hull is drawn in a few dozen calls by every camera that sees it: the hangar's, the
// windows' and the aft camera's. What is see-through, is hidden, holds pieces of its own, or is in
// `apart` stays as it is.
function join(group, apart = new Set()) {
  group.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const heaps = new Map();
  const visit = (made) => {
    if (apart.has(made)) return;
    for (const child of [...made.children]) visit(child);
    if (made === group || !made.isMesh || made.children.length || !made.visible) return;
    const { material } = made;
    if (Array.isArray(material) || material.transparent) return;
    const spot = new THREE.Matrix4().multiplyMatrices(back, made.matrixWorld);
    if (spot.determinant() <= 0) return;
    const key = `${material.uuid}|${made.castShadow}|${made.receiveShadow}`;
    if (!heaps.has(key)) heaps.set(key, { material, cast: made.castShadow, receive: made.receiveShadow, list: [] });
    heaps.get(key).list.push({ made, spot });
  };
  visit(group);
  for (const { material, cast, receive, list } of heaps.values()) {
    if (list.length < 2) continue;
    const pieces = list.map(({ made, spot }) => {
      const piece = made.geometry.index ? made.geometry.toNonIndexed() : made.geometry.clone();
      piece.applyMatrix4(spot);
      made.removeFromParent();
      made.geometry.dispose();
      return piece;
    });
    const count = pieces.reduce((sum, piece) => sum + piece.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    let at = 0;
    for (const piece of pieces) {
      const n = piece.attributes.position.count;
      position.set(piece.attributes.position.array, at * 3);
      if (piece.attributes.normal) normal.set(piece.attributes.normal.array, at * 3);
      if (piece.attributes.uv) uv.set(piece.attributes.uv.array, at * 2);
      at += n;
      piece.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.computeBoundingSphere();
    const joined = new THREE.Mesh(geometry, material);
    joined.castShadow = cast;
    joined.receiveShadow = receive;
    group.add(joined);
  }
}

// Where the eye stands, in the hull's coordinates, when a picture is taken from inside the rooms.
// The lift shaft: in the car, from the deck to the top, short of the gate. The crew decks: inside
// the stack's box (plan.js STACK), which the rooms fill, or in the airlock barrel (LOCK) out to its
// mouth, as wide as the room's airlock tube is in the hull.
const BARREL = Math.max(LOCK.r, LAYOUT.barrel.r / GROW) + 0.05;
const within = (v, [low, high]) => v > low && v < high;
export const inShaft = ([x, y, z]) => Math.abs(x) < 1.1 && z > CAR.z0 - 0.05 && z < CAR.z1 - 0.02 && y > 0.2 && y < RAILS.top + 1.5;
export const inCrew = ([x, y, z]) => (within(x, STACK.x) && within(y, STACK.y) && within(z, STACK.z)) || (Math.hypot(x, y - LOCK.y) < BARREL && z > STACK.z[1] - 0.1 && z < LOCK.z1 + 0.05);

const EYE_AT = new THREE.Vector3();
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

// Where the camera of the picture being drawn stands in the hull: worked out once a picture and
// camera.
function eyeOf(view, renderer, camera) {
  const frame = renderer.info.render.frame;
  if (view.frame === frame && view.camera === camera.id) return view.eye;
  view.frame = frame;
  view.camera = camera.id;
  view.root.updateWorldMatrix(true, false);
  EYE_AT.setFromMatrixPosition(camera.matrixWorld);
  view.root.worldToLocal(EYE_AT);
  view.eye = EYE_AT.toArray();
  return view.eye;
}

// Everything under `group` is drawn as it is, except in a picture taken from where `unseen` says:
// there it is put nowhere for that picture.
function watched(group, view, unseen) {
  group.traverse((made) => {
    if (!made.isMesh && !made.isSprite) return;
    const kept = new THREE.Matrix4();
    let moved = false;
    made.onBeforeRender = (renderer, scene, camera) => {
      if (moved || !unseen(eyeOf(view, renderer, camera))) return;
      kept.copy(made.matrixWorld);
      made.matrixWorld.copy(NOWHERE);
      moved = true;
    };
    made.onAfterRender = () => {
      if (!moved) return;
      made.matrixWorld.copy(kept);
      moved = false;
    };
  });
}

///////////////
// The tanks
///////////////

// The barrel's sections, aft to forward, as plan.js gives them: BAY is a section's mean length and
// bayFoot(i) the foot of section i.
const SECTIONS = [TANKS.y0, ...TANKS.joints, TANKS.y1];
export const BAY = (TANKS.y1 - TANKS.y0) / (SECTIONS.length - 1);
export const bayFoot = (i) => SECTIONS[clamp(i, 0, SECTIONS.length - 1)];
const girthAt = (y) => tankAt(Math.min(TANKS.y1 - 1e-6, y)).r;

// The three tanks (01, 05, 06, 09, 13): five barrel sections each, each of its own girth and its own
// turn of the plating, raised grey rings at the joints and at the elbow's knee; the wide foil band
// and the narrow patch toward the nose, which faces out; the flat nose with its rim, radial ribs,
// hub and rim fittings; the long tapered elbow, grimed, with a foil patch over its knee, its tip
// ringed and capped with two small fittings; a dark raceway down the barrel and a few equipment
// boxes on it.
function tanks(g, M) {
  TANKS.bearings.forEach((a, t) => {
    const tank = turnTo(g, a);
    const at = TANKS.at;
    for (let i = 0; i < SECTIONS.length - 1; i += 1) drum(tank, TANKS.girth[i], SECTIONS[i], SECTIONS[i + 1], M.paint, { z: at, open: true, start: t * 1.9 + i * 2.3 });
    SECTIONS.slice(0, -1).forEach((y, i) => {
      const r = Math.max(TANKS.girth[i], TANKS.girth[i - 1] ?? 0) + 0.03;
      drum(tank, r, y - 0.07, y + 0.07, M.joint, { z: at, open: true });
    });
    const nose = TANKS.girth[TANKS.girth.length - 1];
    drum(tank, nose + 0.02, TANKS.y1 - 0.14, TANKS.y1 + 0.02, M.joint, { z: at, open: true });
    drum(tank, girthAt(TANKS.band[0]) + 0.015, TANKS.band[0], TANKS.band[1], M.foil, { z: at, open: true });
    drum(tank, girthAt(TANKS.patch[0]) + 0.015, TANKS.patch[0], TANKS.patch[1], M.foil, { z: at, open: true, sides: 12, start: -0.95, length: 1.9 });
    // The flat nose.
    disc(tank, nose + 0.015, M.nose, 0, TANKS.y1 + 0.015, at, true);
    const face = onAxis(tank, TANKS.y1 + 0.015);
    for (let i = 0; i < 12; i += 1) box(turnTo(face, (i * TAU) / 12 + 0.13), 0.05, 0.05, nose - 0.24, M.joint, 0, 0.025, (nose - 0.24) / 2 + 0.17, false);
    cyl(face, 0.17, 0.17, 0.08, M.dark, 0, 0.04, 0, 12, false);
    for (let i = 0; i < 4; i += 1) box(turnTo(face, (i * TAU) / 4 + 0.5 + t), 0.16, 0.1, 0.12, M.machine, 0, 0.05, nose - 0.12, false);
    // The elbow and its tip.
    skin(tank, ELBOW.y, TANKS.y0, 0, M.grime);
    skin(tank, 4.55, 4.95, 0.012, M.foil, { sides: 12, start: -1.0, length: 2.0 });
    disc(tank, ELBOW.r, M.dark, 0, ELBOW.y, ELBOW.at, false, { sides: 16 });
    drum(tank, ELBOW.r + 0.025, ELBOW.y, ELBOW.y + 0.14, M.joint, { z: ELBOW.at, open: true, sides: 16 });
    for (const s of [-1, 1]) cyl(tank, 0.045, 0.045, 0.34, M.machine, s * 0.2, ELBOW.y - 0.12, ELBOW.at + 0.1, 6, false);
    // The raceway and the equipment boxes.
    box(onAxis(tank, 0, 0.4), 0.08, TANKS.y1 - TANKS.y0 - 0.8, 0.05, M.dark, 0, (TANKS.y0 + TANKS.y1) / 2, 1.0, false);
    for (let i = 0; i < 4; i += 1) {
      const turn = -0.6 + 1.2 * hash(t * 10 + i) + (i % 2 ? PI * 0.35 : 0);
      box(onAxis(tank, 0, turn), 0.22, 0.16 + 0.2 * hash(t * 10 + i + 5), 0.1, i % 2 ? M.machine : M.cover, 0, 7.0 + i * 2.4 + hash(t * 7 + i), 1.0, false);
    }
  });
}

///////////////
// The drive cluster, and the burn
///////////////

// The drive cluster (01, 04): the square aft block with a small nozzle hanging under each corner,
// their mouths dark until the burn; dark machinery drums over it, ringed with bars and pipes; the
// toothed ring (DRIVE.ring: its teeth notched round its rim); and the foil wrap over it up to the
// crew module. No bell.
function drive(g, M) {
  const D = DRIVE;
  const block = D.nozzles.at * Math.SQRT2 + 0.12;
  box(g, block, 0.4, block, M.machine, 0, 0.8, 0, false);
  disc(g, 0.42, M.dark, 0, 0.6 - 0.001, 0, false, { sides: 16 });
  for (const b of D.nozzles.bearings) {
    const [x, z] = [D.nozzles.at * Math.sin(b), D.nozzles.at * Math.cos(b)];
    drum(g, D.nozzles.r, D.nozzles.y0, D.nozzles.y1, M.dark, { x, z, sides: 12, open: true, top: D.nozzles.r * 0.75 });
    drum(g, D.nozzles.r + 0.02, D.nozzles.y0, D.nozzles.y0 + 0.05, M.joint, { x, z, sides: 12, open: true });
    disc(g, D.nozzles.r * 0.85, M.mouth, x, D.nozzles.y0 + 0.04, z, false, { sides: 12 });
  }
  const drums = [[1.0, 1.5, 0.72], [1.5, 1.66, 0.6], [1.66, 2.72, D.r], [2.72, D.ring.y - 0.06, 0.7], [D.ring.y + 0.06, D.foil[0], 0.74]];
  for (const [y0, y1, r] of drums) drum(g, r, y0, y1, M.dark, { sides: 20 });
  disc(g, 0.72, M.dark, 0, 1.0, 0, false, { sides: 20 });
  for (let i = 0; i < 12; i += 1) {
    const arm = turnTo(g, (i * TAU) / 12 + 0.13);
    box(arm, 0.04, 0.55, 0.04, M.machine, 0, 1.28, 0.79, false);
  }
  for (let i = 0; i < 4; i += 1) {
    const arm = turnTo(g, (i * TAU) / 4 + PI / 4);
    box(arm, 0.2, 0.5, 0.16, M.machine, 0, 2.2, D.r + 0.06, false);
    tube(arm, [0.12, 1.1, 0.72], [0.12, 2.6, 0.82], 0.035, M.joint);
  }
  // The toothed ring.
  const teeth = D.ring.teeth * 2;
  const ring = new THREE.CylinderGeometry(D.ring.r, D.ring.r, 0.12, teeth, 1, false);
  const p = ring.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    if (Math.hypot(x, z) < 1e-6) continue;
    const k = Math.round(Math.atan2(x, z) / (TAU / teeth));
    if (k % 2) p.setXYZ(i, x * 0.88, p.getY(i), z * 0.88);
  }
  ring.computeVertexNormals();
  place(g, new THREE.Mesh(ring, M.machine), 0, D.ring.y, 0, false);
  drum(g, D.r + 0.02, D.foil[0], D.foil[1], M.foil, { open: true });
}

// The burn's light (45): a flat disc bloom with short rays lying across the drive's aft face, and a
// flare of the same picture that faces whoever looks, so it reads as a disc of light from aft and a
// bloom with rays from the side. No plume. Out of sight and folded to nothing at rest, so the berth
// measures the hull and not the burn.
function bloom(g) {
  const map = canvasTex(256, 256, bloomFace);
  const group = new THREE.Group();
  group.position.set(...DRIVE.face);
  g.add(group);
  const disc = basic('#FFFFFF', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  disc.map = map;
  const face = place(group, new THREE.Mesh(new THREE.CircleGeometry(1.35, 32), disc), 0, 0, 0, false);
  face.rotation.x = PI / 2;
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#FFD9A0', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }));
  flare.scale.set(4.4, 4.4, 1);
  flare.position.y = -0.25;
  group.add(flare);
  group.visible = false;
  group.scale.setScalar(0.001);
  return { group, disc, flare: flare.material };
}

///////////////
// The radiators
///////////////

// The two radiator strips side by side across the aft end (RADIATOR), straight and flat, out both
// sides along x: each a lattice of square dark cells in a light frame, edged with light rails, held
// off the drive cluster on two short spars.
function radiators(g, M) {
  const R = RADIATOR;
  const span = R.x1 - R.x0;
  const cols = Math.round(span / R.cell);
  for (const [y0, y1] of R.strips) {
    const rows = Math.max(1, Math.round((y1 - y0) / R.cell));
    const face = painted('#FFFFFF', lattice(cols, rows), [64 * cols, 64 * rows], { rough: 0.55, metal: 0.25, flat: true });
    const ym = (y0 + y1) / 2;
    for (const side of [-1, 1]) {
      const xm = side * (R.x0 + R.x1) / 2;
      box(g, span, y1 - y0, R.thick, face, xm, ym, R.z, false);
      for (const y of [y0 + 0.012, y1 - 0.012]) box(g, span, 0.024, R.thick + 0.02, M.joint, xm, y, R.z, false);
      for (const x of [R.x0, R.x1]) box(g, 0.03, y1 - y0, R.thick + 0.02, M.joint, side * x, ym, R.z, false);
      box(g, R.x0 - 0.4, 0.12, 0.1, M.machine, side * (R.x0 + 0.4) / 2, ym, R.z, false);
    }
  }
}

///////////////
// The crew module, the strut frame and the Beetles
///////////////

// The large crew module (10): its ribbed skin with the logo, the rings between its parts, its ends
// closed where the drive and the strut frame are narrower, round white port covers standing proud,
// the dark grille, a rail and boxed handholds.
function crewModule(g, M) {
  const { y0, y1, r } = MODULE;
  drum(g, r, y0, y1, M.module, { sides: 32, open: true, start: -PI });
  disc(g, r, M.joint, 0, y0, 0, false, { sides: 32, inner: DRIVE.r });
  disc(g, r, M.dark, 0, y1, 0, true, { sides: 32, inner: SPINE[0].r });
  for (const y of [y0 + 0.04, 5.0, 5.25, 6.2, y1 - 0.04]) drum(g, r + 0.02, y - 0.03, y + 0.03, M.joint, { sides: 32, open: true });
  for (const [b, y] of [[-0.75, 4.5], [0.55, 4.4], [1.9, 5.7], [-1.6, 6.6], [1.0, 7.15], [2.8, 4.6], [-2.6, 5.7]]) {
    cyl(turnTo(g, b), 0.1, 0.1, 0.05, M.cover, 0, y, r + 0.02, 10, false).rotation.x = PI / 2;
  }
  box(turnTo(g, -0.45), 0.17, 0.24, 0.05, M.dark, 0, 5.75, r + 0.02, false);
  const rail = turnTo(g, -1.05);
  box(rail, 0.03, 0.95, 0.03, M.joint, 0, 6.7, r + 0.07, false);
  for (const y of [6.3, 7.1]) box(rail, 0.03, 0.03, 0.08, M.joint, 0, y, r + 0.035, false);
  for (const [b, y] of [[0.7, 5.6], [-0.85, 7.3], [1.6, 4.3], [-2.0, 4.9], [2.4, 7.0]]) box(turnTo(g, b), 0.12, 0.05, 0.06, M.cover, 0, y, r + 0.03, false);
}

// The dark radial strut frame at the module's forward end (10): its hub, a strut out to each tank,
// and braces from the hub up to the tanks.
function strutFrame(g, M) {
  const [y0, y1] = MODULE.frame;
  const hub = SPINE[0].r;
  drum(g, hub, y0, y1, M.dark, { sides: 20 });
  const reach = TANKS.at - TANKS.r + 0.02;
  for (const a of TANKS.bearings) {
    const arm = turnTo(g, a);
    box(arm, 0.09, 0.12, reach - hub + 0.05, M.dark, 0, (y0 + y1) / 2, (hub + reach) / 2, false);
    for (const s of [-1, 1]) rod(arm, [s * 0.28, y1, hub - 0.02], [0, 8.75, reach], 0.05, M.dark);
  }
}

// The Beetles (11, 15), stowed upright on the strut frame between the tanks: a dark ribbed body, a
// clear faceted window at its aft end, and four long fins splayed forward from it. No name plates.
function beetles(g, M) {
  const [r, long] = BEETLES.body;
  BEETLES.bearings.map(stowed).forEach((b) => {
    const beetle = turnTo(g, b);
    const z = BEETLES.at;
    const y = BEETLES.y;
    cyl(beetle, r, r, long, M.machine, 0, y, z, 8, false);
    for (const k of [-0.12, 0, 0.12]) cyl(beetle, r + 0.015, r + 0.015, 0.03, M.dark, 0, y + k, z, 8, false);
    cyl(beetle, r * 0.55, r * 0.85, 0.16, M.window, 0, y - long / 2 - 0.08, z, 6, false);
    // Three thin legs splayed out round the window (15).
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * 2 * PI + 0.5;
      const leg = cyl(beetle, 0.009, 0.009, 0.34, M.joint, r * 0.95 * Math.cos(a), y - long / 2 - 0.12, z + r * 0.95 * Math.sin(a), 4, false);
      leg.rotation.set(-0.4 * Math.sin(a), 0, 0.4 * Math.cos(a));
    }
    for (let i = 0; i < 4; i += 1) {
      const fin = new THREE.Group();
      fin.position.set(0, y + 0.05, z);
      fin.rotation.y = PI / 4 + (i * PI) / 2;
      beetle.add(fin);
      const vane = new THREE.Group();
      vane.position.z = r;
      vane.rotation.x = -0.42;
      fin.add(vane);
      box(vane, 0.012, BEETLES.fin, 0.13, M.dark, 0, BEETLES.fin / 2, 0.05, false);
    }
  });
}

///////////////
// The spine, the airlock and the nose
///////////////

// The spine forward of the strut frame (01, 05, 13): each module of plan.js's SPINE at its own width
// and paint, ringed at its ends, with what each carries: the node's equipment boxes, the boxes
// module's boxes and bottles, the hab's rings and handholds, the dark neck's fittings, the lock
// module's rings, the ring-framed cylinders and the dock module; the docking ring at the nose with
// its cross-braced hatch, and the two dishes beside it; the two cameras on their booms.
function spine(g, M) {
  const paint = { hull: M.paint, plate: M.plate, dark: M.dark, foil: M.foil };
  const at = Object.fromEntries(SPINE.map((mod) => [mod.name, mod]));
  for (const mod of SPINE.slice(1)) {
    drum(g, mod.r, mod.y0, mod.y1, paint[mod.paint], { sides: mod.r > 0.5 ? 24 : 20, start: mod.y0 });
    if (mod.paint === 'dark') continue;
    for (const y of [mod.y0 + 0.05, mod.y1 - 0.05]) drum(g, mod.r + 0.025, y - 0.04, y + 0.04, M.joint, { sides: 24, open: true });
  }
  const box3 = (b, w, h, d, y, r, material = M.machine) => box(turnTo(g, b), w, h, d, material, 0, y, r + d / 2 - 0.01, false);
  // The node: equipment boxes toward the tanks, clear of the Beetles.
  for (const a of TANKS.bearings) box3(a, 0.3, 0.5, 0.22, 8.9, at.node.r);
  // The boxes module: boxes and two grey bottles.
  for (let i = 0; i < 5; i += 1) box3((i * TAU) / 5 + 0.3, 0.24 + 0.12 * hash(i + 20), 0.3 + 0.3 * hash(i + 30), 0.2 + 0.12 * hash(i + 40), 10.1 + 0.6 * hash(i + 50), at.boxes.r, i % 2 ? M.machine : M.cover);
  for (const b of [PI * 0.35, -PI * 0.65]) cyl(turnTo(g, b), 0.12, 0.12, 0.9, M.joint, 0, 10.4, at.boxes.r + 0.13, 10, false);
  // The hab: a ring round its middle, foil over its back, handholds.
  drum(g, at.hab.r + 0.025, 12.35, 12.45, M.joint, { sides: 24, open: true });
  drum(g, at.hab.r + 0.012, 11.4, 12.2, M.foil, { sides: 12, open: true, start: PI - 0.9, length: 1.8 });
  for (const [b, y] of [[1.6, 11.8], [-1.6, 12.9], [2.3, 13.2]]) box3(b, 0.14, 0.05, 0.06, y, at.hab.r, M.cover);
  box3(-2.4, 0.3, 0.4, 0.14, 12.8, at.hab.r);
  // The neck's fittings.
  for (let i = 0; i < 4; i += 1) box3((i * TAU) / 4 + PI / 4, 0.2, 0.3, 0.2, 13.97, at.neck.r);
  // The lock module's handholds, away from the barrel.
  for (const [b, y] of [[1.3, 14.7], [-1.3, 14.7], [2.4, 15.5], [-2.4, 15.5]]) box3(b, 0.14, 0.05, 0.06, y, at.lock.r, M.cover);
  // The ring-framed cylinders (13).
  for (let i = 0; i < 4; i += 1) drum(g, at.rings.r + 0.07, at.rings.y0 + 0.35 + i * 0.62, at.rings.y0 + 0.43 + i * 0.62, M.joint, { sides: 24, open: true });
  for (const b of [0.9, -2.2]) box3(b, 0.24, 0.5, 0.16, 17.3, at.rings.r);
  // The docking ring and its cross-braced hatch (13).
  const top = DOCK.y + 0.06;
  drum(g, DOCK.r, DOCK.y - 0.16, top, M.joint, { open: true });
  disc(g, DOCK.r, M.joint, 0, top, 0, true, { inner: at.dock.r - 0.06 });
  disc(g, at.dock.r - 0.06, M.hatch, 0, DOCK.y + 0.02, 0, true);
  const brace = new THREE.Group();
  brace.position.y = DOCK.y + 0.045;
  brace.rotation.y = PI / 4;
  g.add(brace);
  const half = (at.dock.r - 0.08) * Math.SQRT1_2;
  for (const s of [-1, 1]) {
    box(brace, 2 * half, 0.05, 0.05, M.dark, 0, 0, s * half, false);
    box(brace, 0.05, 0.05, 2 * half, M.dark, s * half, 0, 0, false);
  }
  for (const s of [-1, 1]) box(brace, 2 * half * Math.SQRT2, 0.04, 0.04, M.dark, 0, 0, 0, false).rotation.y = s * PI / 4;
  // The two dishes, each on its arm off the dock module.
  for (const b of DOCK.dishes.bearings) {
    const arm = turnTo(g, b);
    const y = DOCK.y - 0.35;
    box(arm, 0.06, 0.06, DOCK.dishes.at - at.dock.r + 0.05, M.dark, 0, y, (DOCK.dishes.at + at.dock.r) / 2, false);
    const dish = place(arm, new THREE.Mesh(new THREE.SphereGeometry(DOCK.dishes.r, 12, 3, 0, TAU, 0, 0.95), M.dish), 0, y + DOCK.dishes.r + 0.03, DOCK.dishes.at, false);
    dish.rotation.x = PI - 0.5;
    cyl(arm, 0.012, 0.012, 0.16, M.dark, 0, y + 0.1, DOCK.dishes.at + 0.04, 4, false).rotation.x = -0.5;
  }
  // The two hull cameras' housings, small boxes flat on the lock module and the dock module toward
  // where each looks (the film shows no booms, 01 and 13); the pictures are taken from SIDECAM and
  // AFTCAM as before, out where no part of the ship stands in them.
  const [, sy, sz] = SIDECAM;
  box(g, 0.1, 0.14, 0.16, M.machine, at.lock.r + 0.04, sy, sz, false);
  cyl(g, 0.035, 0.035, 0.04, M.window, at.lock.r + 0.04, sy, sz - 0.09, 8, false).rotation.x = PI / 2;
  const [ax, ay, az] = AFTCAM;
  const b = Math.atan2(ax, az);
  const [hx, hz] = [Math.sin(b) * (at.dock.r + 0.04), Math.cos(b) * (at.dock.r + 0.04)];
  box(g, 0.14, 0.16, 0.14, M.machine, hx, ay + 0.3, hz, false);
  cyl(g, 0.035, 0.035, 0.04, M.window, hx, ay + 0.2, hz, 8, false);
}

// The airlock barrel out of the lock module's +z face between the two forward tanks (17): white
// quilted hull round it, a grey ring frame near its mouth, and the mouth a round ring set in the
// quilted face with the outer hatch shut in it. It never opens on the hull: the room has its own.
function airlock(g, M) {
  const lock = new THREE.Group();
  g.add(lock);
  const z0 = 0.3;
  const barrel = place(lock, new THREE.Mesh(new THREE.CylinderGeometry(LOCK.r, LOCK.r, LOCK.z1 - z0, 24, 1, true), M.quilt), 0, LOCK.y, (z0 + LOCK.z1) / 2);
  barrel.rotation.x = PI / 2;
  for (const z of [1.95, LOCK.z1 - 0.07]) cyl(lock, LOCK.r + 0.035, LOCK.r + 0.035, 0.1, M.joint, 0, LOCK.y, z, 24, false).rotation.x = PI / 2;
  const mouth = new THREE.Group();
  mouth.position.set(0, LOCK.y, LOCK.z1);
  lock.add(mouth);
  place(mouth, new THREE.Mesh(new THREE.RingGeometry(0.53, LOCK.r + 0.035, 24), M.quilt), 0, 0, 0.002, false);
  place(mouth, new THREE.Mesh(new THREE.RingGeometry(0.43, 0.53, 24), M.joint), 0, 0, 0.04, false);
  cyl(mouth, 0.53, 0.53, 0.04, M.joint, 0, 0, 0.02, 24, false).rotation.x = PI / 2;
  place(mouth, new THREE.Mesh(new THREE.CircleGeometry(0.43, 24), M.hatch), 0, 0, 0.012, false);
  box(mouth, 0.22, 0.04, 0.04, M.dark, 0, -0.12, 0.03, false);
  cyl(mouth, 0.08, 0.08, 0.03, M.window, -0.2, 0.2, 0.025, 10, false).rotation.x = PI / 2;
  return lock;
}

///////////////
// Ground equipment
///////////////

// The hangar cradle (ground equipment, yard steel): under each tank's elbow tip a column on a pad,
// an arm in from its head to a saddle under the tip, and a ring of beams on the deck between the
// pads, so the aisle face is left to the gantry.
function cradle(g, M) {
  const stand = ground(g);
  const { foot, top, pad } = CRADLE;
  for (const a of CRADLE.bearings) {
    const arm = turnTo(stand, a);
    box(arm, pad, 0.12, pad, M.steel, 0, 0.06, foot, false);
    box(arm, pad + 0.02, 0.03, 0.1, M.yellow, 0, 0.13, foot + pad / 2 - 0.05, false);
    box(arm, 0.28, top - 0.12, 0.28, M.yellow, 0, (top + 0.12) / 2, foot, false);
    box(arm, 0.22, 0.12, foot - ELBOW.at + 0.1, M.steel, 0, top - 0.06, (foot + ELBOW.at + 0.15) / 2, false);
    box(arm, 0.36, 0.06, 0.32, M.steel, 0, ELBOW.y - 0.03, ELBOW.at + 0.2, false);
    rod(arm, [0, 0.12, foot - 0.25], [0, top - 0.1, ELBOW.at + 0.35], 0.07, M.steel);
  }
  const corners = CRADLE.bearings.map((a) => [foot * Math.sin(a), foot * Math.cos(a)]);
  corners.forEach(([x, z], i) => {
    const [x1, z1] = corners[(i + 1) % corners.length];
    rod(stand, [x, 0.07, z], [x1, 0.07, z1], 0.1, M.steel);
  });
  return stand;
}

// The hangar's gantry up the +z face (ground equipment, yard steel): two rails from the deck to the
// head frame, braced to the two forward tanks, the step plate before the car striped in safety
// yellow, and `cage`, the car with its gate and the head frame; the gate's two leaves slide apart
// along x.
function gantry(g, M) {
  const stand = ground(g);
  for (const s of [-1, 1]) {
    box(stand, 0.14, RAILS.top, 0.14, M.steel, s * RAILS.x, RAILS.top / 2, RAILS.z, false);
    const bearing = s > 0 ? TANKS.bearings[0] : TANKS.bearings[2];
    for (const y of [4.4, 7.4, 10.4, 13.2, 14.9]) {
      const [tx, tz] = onTank(bearing, s * RAILS.x, RAILS.z, y);
      rod(stand, [s * RAILS.x, y, RAILS.z], [tx, y, tz], 0.08, M.steel);
      rod(stand, [s * RAILS.x, y - 0.9, RAILS.z], [tx, y, tz + 0.05], 0.05, M.steel);
    }
    box(stand, 0.5, 0.06, 0.5, M.steel, s * RAILS.x, 0.03, RAILS.z, false);
  }
  box(stand, STEP.half * 2, STEP.y, STEP.z1 - CAR.z1, M.steel, 0, STEP.y / 2, (CAR.z1 + STEP.z1) / 2, false);
  for (let i = 0; i < 6; i += 1) box(stand, 0.14, 0.012, STEP.z1 - CAR.z1 - 0.04, M.yellow, -0.65 + i * 0.26, STEP.y + 0.006, (CAR.z1 + STEP.z1) / 2, false);

  // The cage: the car, its gate and the head frame at the top of the rails.
  const cage = new THREE.Group();
  cage.userData.ground = true;
  stand.add(cage);
  const { x, z0, z1, floor, high } = CAR;
  const zm = (z0 + z1) / 2;
  box(cage, x * 2, 0.2, z1 - z0, M.steel, 0, floor - 0.1, zm, false);
  box(cage, x * 2, 0.02, 0.06, M.yellow, 0, floor + 0.01, z1 - 0.04, false);
  for (const sx of [-1, 1]) {
    for (const z of [z0 + 0.04, z1 - 0.04]) box(cage, 0.07, high, 0.07, M.yellow, sx * (x - 0.03), floor + high / 2, z, false);
    box(cage, 0.07, 0.07, z1 - z0, M.yellow, sx * (x - 0.03), floor + high, zm, false);
    for (const y of [0.55, 1.1]) box(cage, 0.04, 0.04, z1 - z0 - 0.1, M.steel, sx * (x - 0.03), floor + y, zm, false);
    for (let i = 1; i < 8; i += 1) box(cage, 0.025, 1.1, 0.025, M.steel, sx * (x - 0.03), floor + 0.55, z0 + (i * (z1 - z0)) / 8, false);
    // The rollers that run the car up the rails.
    box(cage, 0.3, 0.3, 0.16, M.steel, sx * (RAILS.x - 0.18), floor + 0.3, RAILS.z, false);
    box(cage, 0.3, 0.3, 0.16, M.steel, sx * (RAILS.x - 0.18), floor + high - 0.2, RAILS.z, false);
  }
  for (const z of [z0 + 0.04, z1 - 0.04]) box(cage, x * 2, 0.07, 0.07, M.yellow, 0, floor + high, z, false);
  box(cage, x * 2, 0.05, z1 - z0, M.steel, 0, floor + high + 0.06, zm, false);
  // The call box on the right back post, as the room's car has it.
  box(cage, 0.1, 0.3, 0.12, M.steel, x - 0.13, floor + 0.9, z0 + 0.16, false);
  // The gate: two mesh leaves, shut across the opening, sliding apart along x.
  const leaves = [-1, 1].map((side) => {
    const leaf = new THREE.Group();
    leaf.position.set((side * GATE.half) / 2, floor, z1 - 0.02);
    leaf.userData = { side, rest: (side * GATE.half) / 2, travel: GATE.half };
    cage.add(leaf);
    const w = GATE.half;
    for (const dx of [-w / 2 + 0.02, w / 2 - 0.02]) box(leaf, 0.035, GATE.high, 0.035, M.yellow, dx, GATE.high / 2, 0, false);
    for (const y of [0.04, 1.0, GATE.high - 0.04]) box(leaf, w, 0.035, 0.035, M.yellow, 0, y, 0, false);
    for (let i = 1; i < 6; i += 1) box(leaf, 0.015, GATE.high - 0.08, 0.015, M.steel, -w / 2 + (i * w) / 6, GATE.high / 2, 0, false);
    return leaf;
  });
  // The head frame across the rails' tops, its sheaves and the amber lamp.
  box(cage, RAILS.x * 2 + 0.3, 0.22, 0.3, M.yellow, 0, RAILS.top + 0.11, RAILS.z, false);
  for (const s of [-1, 1]) cyl(cage, 0.16, 0.16, 0.08, M.steel, s * 0.6, RAILS.top + 0.32, RAILS.z, 12, false).rotation.x = PI / 2;
  box(cage, 0.1, 0.1, 0.1, basic('#FFB627', { fog: false }), 0, RAILS.top + 0.29, RAILS.z, false);
  return { stand, cage, leaves };
}

///////////////
// The hull
///////////////

export function build(g, m) {
  const M = materials();
  cradle(g, M);
  drive(g, M);
  const light = bloom(g);
  radiators(g, M);
  tanks(g, M);
  crewModule(g, M);
  const crew = new THREE.Group();
  g.add(crew);
  strutFrame(crew, M);
  beetles(crew, M);
  spine(crew, M);
  const lock = airlock(g, M);
  const { stand, cage, leaves } = gantry(g, M);
  // Each part drawn in a few calls; the gate's leaves and the burn's light stay apart.
  join(crew);
  join(lock);
  join(cage, new Set(leaves));
  for (const leaf of leaves) join(leaf);
  join(stand, new Set([cage]));
  for (const child of g.children) if (child.userData.ground && child !== stand) join(child);
  const kept = new Set([crew, lock, stand, light.group]);
  const rest = new THREE.Group();
  for (const child of [...g.children]) {
    if (kept.has(child) || child.userData.ground) continue;
    rest.add(child);
  }
  g.add(rest);
  join(rest);
  // From inside the rooms: the cage out of pictures taken from the lift shaft, the crew section and
  // the airlock out of those taken from inside them.
  const view = { root: g, frame: -1, camera: -1, eye: [0, 0, 0] };
  watched(cage, view, inShaft);
  watched(crew, view, inCrew);
  watched(lock, view, inCrew);
  return { leaves, drive: { ...light, mouth: M.mouth }, view };
}

///////////////
// What moves
///////////////

// The car's gate: `ajar` from 0, the leaves shut across the opening, to 1, slid apart along x.
export function doors(ajar, parts) {
  if (!parts?.leaves) return;
  const open = smooth(clamp(ajar));
  for (const leaf of parts.leaves) leaf.position.x = leaf.userData.rest + leaf.userData.side * leaf.userData.travel * open;
}

// The drive's look, 0 cold to 1 at full burn: the nozzles' mouths from dark to orange, and the disc
// bloom at the aft face from nothing to its full size and brightness.
const COLD = new THREE.Color(COLOURS.cold);
const HOT = new THREE.Color(COLOURS.hot);
export function burn(parts, level) {
  const drive = parts?.drive;
  if (!drive) return;
  const k = clamp(level);
  const on = k > 0.02;
  drive.mouth.color.copy(COLD).lerp(HOT, Math.min(1, k * 1.5));
  drive.group.visible = on;
  drive.group.scale.setScalar(on ? 0.55 + 0.45 * k : 0.001);
  drive.disc.opacity = 0.95 * k;
  drive.flare.opacity = 0.9 * k;
}
