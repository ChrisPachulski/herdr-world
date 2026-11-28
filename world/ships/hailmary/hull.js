// Hail Mary stands on its tail in the hangar, with +y forward and +z toward the lift.
// The thrust stack has three elbow-fed tanks, two radiator strips and a detachable crew spine.
// The cradle and lift sleeve stay at the berth. The orbit, launch and Adrian fittings share
// the same hull and move independently of the ground equipment.
import { THREE, std, basic, place, box, cyl, canvasTex } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { hash } from './kit.js';
import { LOAD, AWAY, SPACING } from './beetle.js';
import {
  GROW, TANKS, ELBOW, DRIVE, MODULE, SPINE, DOCK, RADIATOR, BEETLES, LOCK, RAILS, CAR, GATE, STEP, spineR,
  CRADLE, SIDECAM, AFTCAM, STACK, LAYOUT,
} from './plan.js';

const PI = Math.PI;
const TAU = PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));

export const PAINT = { hull: '#D9D4C7', plate: '#9A978D', dark: '#393834', rough: 0.62, metal: 0.04 };
export const ACCENT = '#C9962E';

const COLOURS = {
  white: '#DFDACF',
  seam: '#91897A',
  joint: '#929086',
  dark: '#3B3B38',
  foil: '#C27C2A',
  plate: '#B9B6AA',
  steel: '#474C52',
  yellow: '#D8A21C',
  red: '#A7352C',
  blue: '#274875',
  cold: '#482A18',
  hot: '#FF9A3A',
};

///////////////
// Tank measurements
///////////////

// The exposed spine is 3.47 m long ahead of the tank rims. The flat tank barrels
// retain the plan's centre lines with a 17% reduction in radius.
const TANK_END = TANKS.y1 - 0.62;
const SECTIONS = [TANKS.y0, ...TANKS.joints.slice(0, -1), TANKS.joints.at(-1) - 0.24, TANK_END];
const RADII = TANKS.girth.map((r) => r * 0.83);
const ELBOW_PROFILE = [
  [ELBOW.y, ELBOW.at, ELBOW.r * 0.79],
  [2.1, 1.14, 0.46],
  [3.9, 1.48, 0.59],
  [5.15, 1.90, 0.77],
  [TANKS.y0, TANKS.at, RADII[0]],
];
export const BAY = (TANK_END - TANKS.y0) / (SECTIONS.length - 1);
export const bayFoot = (i) => SECTIONS[clamp(i, 0, SECTIONS.length - 1)];

function tankAt(y) {
  if (y >= TANKS.y0) {
    const i = SECTIONS.slice(1).findIndex((joint) => y < joint);
    return { off: TANKS.at, r: RADII[i < 0 ? RADII.length - 1 : i] };
  }
  const end = Math.max(1, ELBOW_PROFILE.findIndex(([at]) => at > y));
  const [y0, x0, r0] = ELBOW_PROFILE[end - 1];
  const [y1, x1, r1] = ELBOW_PROFILE[end];
  const k = clamp((y - y0) / (y1 - y0));
  return { off: x0 + (x1 - x0) * k, r: r0 + (r1 - r0) * k };
}

function onTank(bearing, x, z, y) {
  const { off, r } = tankAt(y);
  const cx = off * Math.sin(bearing);
  const cz = off * Math.cos(bearing);
  const d = Math.hypot(x - cx, z - cz);
  return [cx + ((x - cx) / d) * (r + 0.02), cz + ((z - cz) / d) * (r + 0.02)];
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

// The axial wear is built up from scored lines, narrow runs and dark seam edges.
function wear(pen, w, h, seed, heavy = false) {
  for (let i = 0; i < (heavy ? 380 : 230); i += 1) {
    const k = seed + i * 7;
    const [x, y] = [hash(k) * w, hash(k + 1) * h];
    const long = h * (0.016 + 0.31 * hash(k + 2) ** 2);
    const tone = i % 5 ? '69,59,47' : '255,247,226';
    const fade = pen.createLinearGradient(x, y, x, y + long);
    fade.addColorStop(0, `rgba(${tone},0)`);
    fade.addColorStop(0.15, `rgba(${tone},${0.13 + hash(k + 3) * 0.28})`);
    fade.addColorStop(1, `rgba(${tone},0)`);
    pen.fillStyle = fade;
    pen.fillRect(x, y, 0.8 + hash(k + 4) * (heavy ? 6 : 3), long);
  }
  for (let i = 0; i < 115; i += 1) {
    const k = seed + 3400 + i * 5;
    const x = hash(k) * w;
    const y = hash(k + 1) * h;
    pen.fillStyle = 'rgba(80,66,52,0.48)';
    pen.fillRect(x, y, 0.8 + 2 * hash(k + 2), 1 + 6 * hash(k + 3));
    pen.fillStyle = 'rgba(247,239,220,0.6)';
    pen.fillRect(x + 2, y, 1, 2 + 4 * hash(k + 4));
  }
}

function seam(pen, x, y, width, height, axial) {
  const wash = axial ? pen.createLinearGradient(x - 5, y, x + width + 11, y)
    : pen.createLinearGradient(x, y - 5, x, y + height + 11);
  wash.addColorStop(0, 'rgba(65,56,46,0)');
  wash.addColorStop(0.31, 'rgba(65,56,46,0.5)');
  wash.addColorStop(0.58, 'rgba(65,56,46,0.26)');
  wash.addColorStop(1, 'rgba(65,56,46,0)');
  pen.fillStyle = wash;
  pen.fillRect(x - 5, y - 5, width + 16, height + 16);
  pen.fillStyle = COLOURS.seam;
  pen.fillRect(x, y, width, height);
  pen.fillStyle = 'rgba(250,243,224,0.72)';
  if (axial) pen.fillRect(x + width, y, 1, height);
  else pen.fillRect(x, y + height, width, 1);
}

function plating(heavy, seed) {
  return (pen, w, h) => {
    pen.fillStyle = COLOURS.white;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i += 1) {
      const x = (i * w) / 10;
      pen.fillStyle = `rgba(125,113,96,${0.04 + hash(seed + i) * 0.19})`;
      pen.fillRect(x, 0, w / 10, h);
      seam(pen, x, 0, 1.5, h, true);
      pen.fillStyle = '#81776A';
      for (let y = 8; y < h; y += 48) pen.fillRect(x + 6, y, 2.5, 2.5);
    }
    for (const v of [0.015, 0.34, 0.65, 0.98]) seam(pen, 0, v * h, w, 1.5, false);
    for (const [a, b] of [[0, h * 0.16], [h, h * 0.8]]) {
      const edge = pen.createLinearGradient(0, a, 0, b);
      edge.addColorStop(0, heavy ? 'rgba(49,40,33,0.72)' : 'rgba(65,54,43,0.35)');
      edge.addColorStop(1, 'rgba(65,54,43,0)');
      pen.fillStyle = edge;
      pen.fillRect(0, Math.min(a, b), w, Math.abs(a - b));
    }
    wear(pen, w, h, seed * 2731, heavy);
    for (let i = 0; i < 10; i += 1) {
      const k = i + seed * 49;
      const [x, y] = [hash(k) * (w - 15), hash(k + 23) * (h - 20)];
      blotch(pen, x + 2, y + 5, 8 + 17 * hash(k + 11), '84,60,40', 0.3);
      pen.fillStyle = '#777166';
      pen.fillRect(x, y, 5, 8);
      pen.fillStyle = '#D3CBBA';
      pen.fillRect(x + 1, y + 1, 3, 3);
    }
  };
}

// Facets and paired light/dark crease lines in the orange-gold blanket.
function foilFace(pen, w, h) {
  pen.fillStyle = COLOURS.foil;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 230; i += 1) {
    const k = i * 7;
    const [x, y] = [hash(k) * w, hash(k + 1) * h];
    const [dx, dy] = [8 + hash(k + 2) * 37, (hash(k + 3) - 0.5) * 51];
    const bend = 3 + hash(k + 4) * 21;
    pen.fillStyle = i % 7 === 0 ? 'rgba(255,221,119,0.82)'
      : i % 3 ? 'rgba(101,54,21,0.28)' : 'rgba(245,174,56,0.52)';
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + dx, y + dy);
    pen.lineTo(x + dx * 0.45, y + bend);
    pen.fill();
    pen.strokeStyle = i % 7 === 0 ? 'rgba(255,247,203,0.98)'
      : i % 3 ? 'rgba(255,207,100,0.63)' : 'rgba(83,41,13,0.69)';
    pen.lineWidth = 0.55 + hash(k + 6) * 1.8;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + dx * 0.45, y + bend);
    pen.lineTo(x + dx, y + dy);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(66,39,19,0.48)';
  for (let x = 0; x < w; x += w / 12) pen.fillRect(x, 0, 2.2, h);
}

// A tank's flat nose: a grey face with its radial ribs drawn in shadow, a ring round its hub.
function noseFace(pen, w, h) {
  const c = w / 2;
  pen.fillStyle = '#676358';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#928A79';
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

function lattice(cols, rows) {
  return (pen, w, h) => {
    pen.fillStyle = '#77766D';
    pen.fillRect(0, 0, w, h);
    const [cw, ch] = [w / cols, h / rows];
    const edge = Math.max(1.4, cw * 0.033);
    for (let i = 0; i < cols; i += 1) {
      for (let j = 0; j < rows; j += 1) {
        const x = i * cw + edge;
        const y = j * ch + edge;
        const fill = pen.createLinearGradient(0, y, 0, y + ch);
        fill.addColorStop(0, i % 3 === 0 ? '#434547' : '#34383C');
        fill.addColorStop(0.7, '#26282B');
        fill.addColorStop(1, '#353437');
        pen.fillStyle = fill;
        pen.fillRect(x, y, cw - 2 * edge, ch - 2 * edge);
        pen.fillStyle = 'rgba(153,154,141,0.27)';
        pen.fillRect(x + 1, y + 1, cw - 2 * edge - 2, 1.4);
        pen.fillStyle = 'rgba(112,117,123,0.27)';
        for (let k = 1; k <= 5; k += 1) pen.fillRect(x + 1, y + ch * k / 6, cw - 2 * edge - 2, 0.7);
      }
    }
  };
}

function logo(pen, ppm) {
  pen.save();
  pen.scale(ppm, ppm);
  pen.fillStyle = COLOURS.blue;
  pen.beginPath();
  pen.moveTo(-0.67, 0.17);
  pen.bezierCurveTo(-0.46, -0.25, -0.19, -0.37, 0.08, -0.25);
  pen.bezierCurveTo(-0.22, -0.30, -0.44, -0.11, -0.67, 0.17);
  pen.fill();
  pen.fillStyle = COLOURS.red;
  pen.beginPath();
  pen.moveTo(-0.7, 0.19);
  pen.lineTo(0.09, -0.26);
  pen.lineTo(-0.15, -0.055);
  pen.fill();
  pen.fillRect(-0.42, 0.08, 0.91, 0.15);
  pen.restore();
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = COLOURS.blue;
  pen.font = `bold ${Math.round(ppm * 0.16)}px ${FONT}`;
  pen.fillText('НЕСКИЕ', 0.11 * ppm, 0, 0.72 * ppm);
  pen.fillStyle = '#F2EDE1';
  pen.font = `bold ${Math.round(ppm * 0.106)}px ${FONT}`;
  pen.fillText('Р О С С И Я', 0.03 * ppm, 0.155 * ppm, 0.83 * ppm);
}

// The long ribs, paired ladder tracks, cover stencils and broad side mark of frames 10 and 12.
function moduleFace(pen, w, h) {
  const px = (b) => ((b + PI) / TAU) * w;
  const py = (y) => ((MODULE.y1 - y) / (MODULE.y1 - MODULE.y0)) * h;
  const ppm = w / (TAU * MODULE.r);
  pen.fillStyle = '#D0CABD';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 7) {
    pen.fillStyle = 'rgba(108,99,83,0.32)';
    pen.fillRect(x, 0, 1.5, h);
    pen.fillStyle = 'rgba(245,236,213,0.47)';
    pen.fillRect(x + 2.5, 0, 1, h);
  }
  for (const y of [4.2, 5.0, 5.25, 6.2, 7.38]) seam(pen, 0, py(y), w, 2, false);
  for (let i = 0; i < 12; i += 1) {
    const x = px(-PI + (i * TAU) / 12);
    seam(pen, x, 0, 2, h, true);
    pen.fillStyle = '#80776A';
    for (let y = 10; y < h; y += 51) pen.fillRect(x + 4, y, 3, 3);
  }
  wear(pen, w, h, 2061);
  for (const y of [5.02, 5.23]) {
    pen.fillStyle = '#6D695B';
    pen.fillRect(0, py(y) - 10, w, 20);
    for (let x = 0; x < w; x += 15) {
      pen.fillStyle = '#BDB4A1';
      pen.fillRect(x, py(y) - 8, 7, 15);
      pen.fillStyle = '#DBD6C8';
      pen.fillRect(x, py(y) - 9, 7, 2);
    }
  }
  pen.fillStyle = COLOURS.red;
  for (const [b, y, dir] of [[-0.95, 5.45, 1], [0.9, 4.25, -1], [2.04, 5.12, 1], [1.92, 5.22, -1], [2.46, 6.4, 1], [-2.2, 4.55, -1], [1.55, 7.3, 1]]) {
    const [x, v, s] = [px(b), py(y), 0.042 * ppm];
    pen.beginPath();
    pen.moveTo(x - s, v + dir * s);
    pen.lineTo(x + s, v + dir * s);
    pen.lineTo(x, v - dir * s);
    pen.fill();
  }
  pen.save();
  pen.translate(px(2.30), py(6.97));
  pen.rotate(PI * 0.97);
  logo(pen, ppm);
  pen.restore();
}

function grilleFace(pen, w, h) {
  pen.fillStyle = '#686359';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#262725';
  pen.fillRect(5, 5, w - 10, h - 10);
  for (let y = 8; y < h - 7; y += 4) {
    pen.fillStyle = '#817A6C';
    pen.fillRect(8, y, w - 16, 1.4);
  }
}

function bloomFace(pen, w, h) {
  const c = w / 2;
  const fill = pen.createRadialGradient(c, c, 0, c, c, c);
  fill.addColorStop(0, '#FFFFFF');
  fill.addColorStop(0.23, '#FFF8DC');
  fill.addColorStop(0.42, 'rgba(255,188,73,0.96)');
  fill.addColorStop(0.67, 'rgba(242,101,18,0.28)');
  fill.addColorStop(1, 'rgba(242,101,18,0)');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 15; i += 1) {
    const r = c * (0.55 + 0.43 * hash(i + 91));
    const a = TAU * (i + 0.78 * hash(i + 10)) / 15;
    pen.save();
    pen.translate(c, c);
    pen.rotate(a);
    const ray = pen.createLinearGradient(c * 0.08, 0, r, 0);
    ray.addColorStop(0, 'rgba(255,223,145,0.75)');
    ray.addColorStop(0.55, 'rgba(255,154,53,0.56)');
    ray.addColorStop(1, 'rgba(245,113,25,0)');
    pen.fillStyle = ray;
    pen.beginPath();
    pen.moveTo(c * 0.1, -c * 0.047);
    pen.quadraticCurveTo(r * 0.55, -c * 0.062, r, 0);
    pen.quadraticCurveTo(r * 0.65, c * 0.044, c * 0.1, c * 0.036);
    pen.fill();
    pen.restore();
  }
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
    paintAlt: painted('#FAF6EC', plating(false, 5), [1024, 512]),
    grime: painted('#FFFFFF', plating(true, 2), [1024, 512]),
    plate: painted(COLOURS.plate, plating(false, 3), [1024, 512]),
    grille: painted('#FFFFFF', grilleFace, [128, 128], { rough: 0.84 }),
    module: painted('#FFFFFF', moduleFace, [2048, Math.round((2048 * (MODULE.y1 - MODULE.y0)) / (TAU * MODULE.r))]),
    foil: painted('#FFFFFF', foilFace, [512, 256], { rough: 0.32, metal: 0.34 }),
    nose: painted('#FFFFFF', noseFace, [256, 256]),
    belt: painted('#DFDAD0', (pen, w, h) => {
      pen.fillStyle = '#F4EDDB';
      pen.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        pen.fillStyle = '#5C5750';
        pen.fillRect(x, 0, 3, h);
        pen.fillStyle = '#B7AC96';
        pen.fillRect(x + 3, 0, 1, h);
      }
      pen.fillStyle = '#9F998C';
      pen.fillRect(0, h * 0.47, w, h * 0.07);
    }, [192, 64], { rough: 0.52, metal: 0.15 }),
    quilt: painted('#FFFFFF', quiltFace, [256, 256], { rough: 0.8 }),
    joint: std(COLOURS.joint, { rough: 0.5, metal: 0.35, flat: false }),
    dark: std(COLOURS.dark, { rough: 0.68, metal: 0.26, flat: false, emissive: '#25241F', ei: 0.24 }),
    machine: std('#625E53', { rough: 0.63, metal: 0.28 }),
    teeth: std('#A39780', { rough: 0.58, metal: 0.29 }),
    gasket: std('#363533', { rough: 0.84, side: THREE.DoubleSide }),
    lens: std('#475960', { rough: 0.24, metal: 0.18, emissive: '#202822', ei: 0.26 }),
    hatch: std('#DCD7CB', { rough: 0.55, metal: 0.05, flat: false }),
    cover: std('#E6E2D8', { rough: 0.5, metal: 0.05, flat: false }),
    dish: std('#D2CFC6', { rough: 0.5, metal: 0.2, flat: false, side: THREE.DoubleSide }),
    frame: std('#888378', { rough: 0.69, metal: 0.32 }),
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

function turnTexture(mesh, fraction) {
  mesh.material.map.wrapS = THREE.RepeatWrapping;
  const uv = mesh.geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) + fraction);
}

function tanks(g, M) {
  for (const [i, bearing] of TANKS.bearings.entries()) {
    const tank = turnTo(g, bearing);
    const at = TANKS.at;
    const axis = { z: at, sides: 18, open: true };
    const shoulder = TANK_END - 0.37;
    const nose = RADII.at(-1);
    const lip = nose - 0.092;
    for (const [k, r] of RADII.entries()) {
      const y = SECTIONS[k];
      const step = [0, 0.39, 0.15, 0, 0][k];
      const plate = drum(tank, r, y + step, Math.min(SECTIONS[k + 1], shoulder), k % 2 ? M.paintAlt : M.paint, axis);
      turnTexture(plate, hash(i * 17 + k * 7 + 53));
      const collar = Math.max(r, RADII[k - 1] ?? 0);
      const width = [0.17, 0.087, 0.13, 0.21, 0.1][k];
      drum(tank, collar + 0.041, y - width * 0.26, y + width * 0.38, M.joint, axis);
      if (step) drum(tank, collar - 0.084, y + width * 0.38, y + step + 0.006, k === 1 ? M.grille : M.dark, axis);
      if (k === 0) {
        drum(tank, collar, y - width / 2, y - width * 0.26, M.dark, { ...axis, top: collar + 0.027 });
        drum(tank, collar + 0.041, y + width * 0.38, y + width * 0.6, M.joint, { ...axis, top: collar });
      }
      if (k === 1) {
        const collarBelt = drum(tank, collar + 0.002, y + 0.12, y + 0.29, M.belt, axis);
        turnTexture(collarBelt, i * 0.08);
      }
    }
    const [band0, band1] = TANKS.band.map((y) => y - 0.77);
    drum(tank, tankAt(band0).r + 0.017, band0, band1 + 0.10, M.foil, axis);
    const [patch0, patch1] = TANKS.patch.map((y) => y - 0.68);
    drum(tank, nose + 0.015, patch0, patch1, M.foil, { ...axis, sides: 8, start: -PI / 3, length: 2 * PI / 3 });

    // A rounded shoulder and recessed radial cap with a dark inner gasket.
    drum(tank, nose, shoulder, TANK_END - 0.11, M.paintAlt, { ...axis, top: lip + 0.028 });
    drum(tank, lip + 0.028, TANK_END - 0.11, TANK_END, M.joint, { ...axis, top: lip });
    drum(tank, lip - 0.036, TANK_END - 0.11, TANK_END, M.gasket, axis);
    disc(tank, lip - 0.029, M.nose, 0, TANK_END - 0.096, at, true, { sides: 20 });
    disc(tank, lip, M.machine, 0, TANK_END, at, true, { sides: 18, inner: lip - 0.037 });
    const face = onAxis(tank, TANK_END - 0.096);
    for (let j = 0; j < 6; j += 1) {
      const brace = turnTo(face, (j * TAU) / 6);
      box(brace, 0.043, 0.06, lip - 0.27, M.frame, 0, 0.029, (lip + 0.15) / 2, false);
    }
    cyl(face, 0.08, 0.14, 0.09, M.machine, 0, 0.038, 0, 8, false);

    // Scale changes along the elbow follow the same sections as the foil and ground braces.
    for (const [j, station] of ELBOW_PROFILE.slice(1).entries()) {
      skin(tank, ELBOW_PROFILE[j][0], station[0], 0, M.grime, { sides: 16 });
    }
    skin(tank, 4.57, 4.87, 0.017, M.foil, { sides: 8, start: -PI / 3, length: 2 * PI / 3 });
    const tip = ELBOW_PROFILE[0][2];
    disc(tank, tip, M.dark, 0, ELBOW.y, ELBOW.at, false, { sides: 16 });
    drum(tank, tip + 0.027, ELBOW.y - 0.05, ELBOW.y + 0.16, M.joint, { z: ELBOW.at, open: true, sides: 16 });
    for (const s of [-1, 1]) cyl(tank, 0.038, 0.049, 0.22, M.machine, s * 0.18, ELBOW.y - 0.08, ELBOW.at + 0.1, 6, false);

    const rail = onAxis(tank, 0, 0.3 + i * 0.11);
    const railRadius = RADII[0] + 0.024;
    tube(rail, [0, 6.46, railRadius], [0, 15.86, railRadius + 0.009], 0.022, M.machine, 5);
    for (const y of [6.7, 8.2, 10.9, 13.5, 15.6]) {
      box(rail, 0.079, 0.095, 0.052, M.joint, 0, y, railRadius, false);
    }
    const rimMount = onAxis(tank, shoulder - 0.13, -bearing);
    box(rimMount, 0.19, 0.145, 0.21, M.grille, 0, 0, nose + 0.047, false);
    for (const b of [-1.12, 1.37]) {
      const bracket = onAxis(tank, TANK_END - 0.084, b + i * 0.42);
      box(bracket, 0.102, 0.062, 0.135, M.teeth, 0, -0.016, lip + 0.068, false);
      box(bracket, 0.081, 0.075, 0.046, M.dark, 0, -0.016, lip + 0.134, false);
    }
    for (let j = 0; j < 2; j += 1) {
      const y = 6.6 + j * 2.67 + hash(i * 7 + j) * 0.55;
      const b = -0.7 + 1.4 * hash(i * 11 + j + 90);
      const r = tankAt(y).r;
      box(onAxis(tank, y, b), 0.16, 0.21, 0.09, j % 2 ? M.grille : M.cover, 0, 0, r + 0.032, false);
    }
  }
}

// The dark incision and orange spark stream travel with the lower tank, for frame 05.
function adrianDamage(g, M) {
  const mount = turnTo(g, TANKS.bearings[0]);
  const group = onAxis(mount, 8.7, -0.54);
  group.name = 'hm-adrian-tank-cut';
  const r = tankAt(8.7).r;
  box(group, 0.38, 0.22, 0.055, M.dark, 0, 0, r - 0.005, false).rotation.z = -0.14;
  box(group, 0.27, 0.064, 0.028, basic('#B64911'), 0.022, 0.009, r + 0.023, false).rotation.z = -0.14;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTex(128, 128, bloomFace), color: '#FF842B', blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
  }));
  glow.position.set(0.025, 0.015, r + 0.069);
  glow.scale.set(0.68, 0.42, 1);
  group.add(glow);
  const n = 74;
  const geometry = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(n * 6), 3);
  const colors = new THREE.BufferAttribute(new Float32Array(n * 6), 3);
  const hot = new THREE.Color('#FFBD65');
  const dim = new THREE.Color('#A2320B');
  for (let i = 0; i < n; i += 1) {
    colors.setXYZ(i * 2, hot.r, hot.g, hot.b);
    colors.setXYZ(i * 2 + 1, dim.r, dim.g, dim.b);
  }
  geometry.setAttribute('position', positions);
  geometry.setAttribute('color', colors);
  const sparks = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
    vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  }));
  sparks.frustumCulled = false;
  sparks.position.z = r + 0.045;
  group.add(sparks);
  group.visible = false;
  return { group, positions };
}

function poseDamage({ group, positions }, active, t) {
  group.visible = active;
  if (!active) return;
  for (let i = 0; i < positions.count / 2; i += 1) {
    const k = i * 7;
    const age = (hash(k) + Math.max(0, t) * (0.63 + hash(k + 1))) % 1;
    const x = (hash(k + 2) - 0.5) * 0.18 + age * (hash(k + 3) - 0.5) * 1.3;
    const y = -age * (0.6 + 2.2 * age);
    const z = age * (1.05 + hash(k + 4) * 1.5);
    positions.setXYZ(2 * i, x, y, z);
    positions.setXYZ(2 * i + 1, x + 0.012, y + Math.min(-y, 0.04 + 0.22 * age), z - 0.15 * age);
  }
  positions.needsUpdate = true;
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
  const lugs = M.machine.clone();
  lugs.emissive.set('#BA581E');
  lugs.emissiveIntensity = 0;
  const block = D.nozzles.at * Math.SQRT2 + 0.12;
  box(g, block, 0.4, block, lugs, 0, 0.8, 0, false);
  disc(g, 0.42, M.dark, 0, 0.599, 0, false, { sides: 16 });
  disc(g, 0.33, M.joint, 0, 0.59, 0, false, { sides: 16, inner: 0.27 });
  for (const b of D.nozzles.bearings) {
    const [x, z] = [D.nozzles.at * Math.sin(b), D.nozzles.at * Math.cos(b)];
    drum(g, D.nozzles.r, D.nozzles.y0, D.nozzles.y1, M.dark, { x, z, sides: 8, open: true, top: D.nozzles.r * 0.75 });
    drum(g, D.nozzles.r + 0.02, D.nozzles.y0, D.nozzles.y0 + 0.05, M.joint, { x, z, sides: 8, open: true });
    disc(g, D.nozzles.r * 0.85, M.mouth, x, D.nozzles.y0 + 0.04, z, false, { sides: 8 });
  }
  const drums = [[1, 1.5, 0.59, M.machine], [1.5, 1.69, 0.64, M.joint], [1.69, 2.65, 0.59, M.grille], [2.65, 2.82, 0.75, M.frame], [2.82, D.ring.y - 0.06, 0.68, M.dark], [D.ring.y + 0.06, D.foil[0], 0.74, M.dark]];
  for (const [y0, y1, r, metal] of drums) drum(g, r, y0, y1, metal, { sides: 12, open: true });
  disc(g, 0.72, M.dark, 0, 1.0, 0, false, { sides: 20 });
  for (let i = 0; i < 10; i += 1) {
    const arm = turnTo(g, (i * TAU) / 10 + 0.13);
    box(arm, 0.05, 0.57, 0.07, M.teeth, 0, 1.28, 0.73, false);
  }
  for (let i = 0; i < 4; i += 1) {
    const arm = turnTo(g, (i * TAU) / 4 + PI / 4);
    box(arm, 0.15, 0.55, 0.19, lugs, 0, 2.15, 0.66, false);
    tube(arm, [0.14, 0.99, 0.72], [0.14, 2.68, 0.84], 0.044, M.joint, 5);
    tube(arm, [-0.12, 1.2, 0.73], [-0.16, 2.81, 0.79], 0.025, M.teeth, 5);
    rod(arm, [-0.16, 2.81, 0.79], [-0.10, 3.23, 0.84], 0.046, M.machine);
  }
  // The toothed ring.
  const teeth = D.ring.teeth * 2;
  const ring = new THREE.CylinderGeometry(D.ring.r, D.ring.r, 0.13, teeth, 1, true);
  const p = ring.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [x, z] = [p.getX(i), p.getZ(i)];
    if (Math.hypot(x, z) < 1e-6) continue;
    const k = Math.round(Math.atan2(x, z) / (TAU / teeth));
    if (k % 2) p.setXYZ(i, x * 0.88, p.getY(i), z * 0.88);
  }
  ring.computeVertexNormals();
  place(g, new THREE.Mesh(ring, M.teeth), 0, D.ring.y, 0, false);
  for (const y of [D.ring.y - 0.08, D.ring.y + 0.08]) drum(g, D.ring.r - 0.027, y - 0.023, y + 0.023, M.joint, { open: true, sides: 20 });
  drum(g, D.r + 0.02, D.foil[0], D.foil[1], M.foil, { open: true, sides: 20 });
  for (let i = 0; i < 6; i += 1) {
    const rail = turnTo(g, i * TAU / 6);
    box(rail, 0.06, 0.39, 0.12, M.machine, 0, 3.65, D.r + 0.03, false);
  }
  return lugs;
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
  const face = place(group, new THREE.Mesh(new THREE.CircleGeometry(2.25, 32), disc), 0, 0, 0, false);
  face.rotation.x = PI / 2;
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: '#FFFFFF', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: 0 }));
  flare.scale.set(4.2, 4.2, 1);
  flare.position.y = -0.52;
  group.add(flare);
  group.visible = false;
  group.scale.setScalar(0.001);
  return { group, disc, flare: flare.material };
}

///////////////
///////////////
// The radiators
///////////////

// Dark cell faces sit between the outer rails, leaving the open truss visible edge-on.
function radiators(g, M) {
  const R = RADIATOR;
  const span = R.x1 - R.x0;
  const cols = Math.round(span / R.cell);
  const face = painted('#FFFFFF', lattice(cols, 3), [48 * cols, 144], { rough: 0.72, metal: 0.15 });
  const innerCols = cols - 6;
  const innerFace = painted('#FFFFFF', lattice(innerCols, 3), [48 * innerCols, 144], { rough: 0.72, metal: 0.15 });
  const web = [];
  const ribbon = (x0, y, z0, x1, z1, width) => {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const dx = (z0 - z1) * width / (2 * length);
    const dz = (x1 - x0) * width / (2 * length);
    const a = [x0 - dx, y, z0 - dz];
    const b = [x0 + dx, y, z0 + dz];
    const c = [x1 + dx, y, z1 + dz];
    const d = [x1 - dx, y, z1 - dz];
    web.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  for (const [strip, [y0, y1]] of R.strips.entries()) {
    // Frames 02 and 04 both show the aft strip's open ends extending past its dark cells.
    const filled = strip === 0 ? span * innerCols / cols : span;
    const ym = (y0 + y1) / 2;
    const depth = R.thick + 0.225;
    for (const s of [-1, 1]) {
      const xm = s * (R.x0 + R.x1) / 2;
      box(g, filled, y1 - y0 - 0.034, R.thick * 0.32, strip === 0 ? innerFace : face, s * (R.x0 + filled / 2), ym, R.z, false);
      if (strip === 0) {
        for (const fraction of [0.12, 0.6]) {
          const x = s * (R.x0 + filled + fraction * (span - filled));
          box(g, 0.035, y1 - y0, 0.039, M.frame, x, ym, R.z, false);
        }
      }
      for (const y of [y0 + 0.012, y1 - 0.012]) {
        const low = R.z - depth / 2;
        const high = R.z + depth / 2;
        for (const z of [low, high]) box(g, span, 0.041, 0.027, M.teeth, xm, y, z, false);
        const bays = 8;
        for (let i = 0; i < bays; i += 1) {
          const x = s * (R.x0 + span * i / bays);
          const next = s * (R.x0 + span * (i + 1) / bays);
          if (i > 0) ribbon(x, y, low, x, high, 0.028);
          ribbon(x, y, i % 2 ? high : low, next, i % 2 ? low : high, 0.023);
        }
      }
      box(g, 0.048, y1 - y0, depth, M.frame, s * (R.x1 - 0.026), ym, R.z, false);
      box(g, 0.07, y1 - y0, depth * 1.4, M.machine, s * R.x0, ym, R.z, false);
      for (const y of [y0 + 0.12, y1 - 0.12]) {
        rod(g, [s * 0.46, ym, R.z], [s * 1.77, y, R.z], 0.106, M.machine);
      }
      rod(g, [s * 0.48, ym, R.z + 0.34], [s * 1.77, y0 + 0.12, R.z], 0.079, M.joint);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(web, 3));
  geometry.computeVertexNormals();
  const webMetal = M.frame.clone();
  webMetal.side = THREE.DoubleSide;
  g.add(new THREE.Mesh(geometry, webMetal));
}

///////////////
// The crew module and spine
///////////////

function grip(g, M, b, y, r, w = 0.18) {
  const rail = turnTo(g, b);
  for (const x of [-w / 2, w / 2]) box(rail, 0.028, 0.038, 0.072, M.machine, x, y, r + 0.024, false);
  box(rail, w, 0.024, 0.028, M.teeth, 0, y, r + 0.062, false);
}

function crewModule(g, M) {
  const { y0, y1, r } = MODULE;
  drum(g, r, y0, y1, M.module, { sides: 32, open: true, start: -PI });
  disc(g, r, M.joint, 0, y0, 0, false, { sides: 24, inner: DRIVE.r - 0.02 });
  disc(g, r, M.dark, 0, y1, 0, true, { sides: 24, inner: SPINE[0].r - 0.02 });
  for (const [y, width] of [[y0 + 0.05, 0.1], [5.0, 0.07], [5.25, 0.06], [6.2, 0.033], [y1 - 0.065, 0.08]]) {
    drum(g, r + 0.022, y - width / 2, y + width / 2, M.joint, { sides: 16, open: true });
  }
  for (const [b, y] of [[1.96, 6.06], [2.15, 6.06], [1.87, 4.49], [-1.6, 6.6], [0.7, 6.4], [-2.6, 5.7]]) {
    const cap = turnTo(g, b);
    cyl(cap, 0.078, 0.087, 0.045, M.cover, 0, y, r + 0.019, 6, false).rotation.x = PI / 2;
    box(cap, 0.022, 0.042, 0.006, M.dark, 0.018, y - 0.014, r + 0.044, false);
  }
  const grille = turnTo(g, 1.98);
  box(grille, 0.17, 0.24, 0.034, M.machine, 0, 5.72, r + 0.006, false);
  box(grille, 0.144, 0.213, 0.015, M.grille, 0, 5.72, r + 0.028, false);
  const rail = turnTo(g, 2.57);
  box(rail, 0.035, 1.05, 0.043, M.dark, 0, 5.94, r + 0.055, false);
  for (const y of [5.43, 6.47]) box(rail, 0.10, 0.064, 0.085, M.joint, 0, y, r + 0.018, false);
  for (const [b, y] of [[1.82, 4.68], [2.54, 4.63], [1.9, 7.33], [-2.0, 4.9], [0.55, 7.0]]) grip(g, M, b, y, r, 0.13);
}

function strutFrame(g, M) {
  const [y0, y1] = MODULE.frame;
  const hub = SPINE[0].r;
  const reach = TANKS.at - RADII[0] + 0.035;
  for (const a of TANKS.bearings) {
    const arm = turnTo(g, a);
    box(arm, 0.12, 0.14, reach - hub + 0.06, M.machine, 0, (y0 + y1) / 2, (hub + reach) / 2, false);
    for (const s of [-1, 1]) {
      rod(arm, [s * 0.30, y0 - 0.13, hub], [s * 0.13, y1 + 0.34, reach], 0.057, M.machine);
      rod(arm, [s * 0.30, y0 - 0.13, hub], [-s * 0.13, y1 - 0.18, reach], 0.034, M.teeth);
    }
  }
}

// Slim, nose-out probes with pale ribbed bands and four long antenna rods apiece.
function beetles(g, probes, M) {
  const gap = TANKS.bearings[0] + PI / 3;
  const mounts = [[gap - 0.08, 7.19], [gap + 0.16, 6.36], [gap + 0.21, 5.92], [-gap, 6.67]];
  const r = BEETLES.body[0] * 0.37;
  const long = BEETLES.body[1];
  for (const [i, [bearing, y]] of mounts.entries()) {
    const dock = turnTo(g, bearing);
    dock.position.y = y;
    const wall = MODULE.r;
    box(dock, 0.30, 0.23, 0.081, M.joint, 0, 0, wall + 0.022, false);
    for (const x of [-0.10, 0.10]) box(dock, 0.045, 0.14, 0.09, M.cover, x, 0, wall + 0.073, false);
    const craft = part(dock, `beetle-${BEETLES.names[i].toLowerCase()}`);
    craft.position.set(0, 0, wall + long / 2 + 0.081);
    craft.rotation.x = PI / 2;
    const body = { sides: 14, open: true, shadow: false };
    drum(craft, r, -long / 2, long / 2 - 0.06, M.dark, body);
    drum(craft, r, long / 2 - 0.06, long / 2 + 0.023, M.dark, { ...body, top: r * 0.49 });
    drum(craft, r + 0.012, -0.069, 0.065, M.belt, body);
    disc(craft, r * 0.49, M.cover, 0, long / 2 + 0.024, 0, true, { sides: 14, inner: r * 0.32 });
    disc(craft, r * 0.33, M.lens, 0, long / 2 + 0.021, 0, true, { sides: 14 });
    disc(craft, r * 0.95, M.machine, 0, -long / 2, 0, false, { sides: 10 });
    const fins = [];
    for (let k = 0; k < 4; k += 1) {
      const axis = turnTo(craft, (k * TAU) / 4 + 0.35);
      const fin = new THREE.Group();
      fin.position.set(0, -0.06, r + 0.01);
      fin.rotation.x = -0.22;
      fin.scale.y = 0.42;
      axis.add(fin);
      box(fin, 0.009, BEETLES.fin, 0.008, M.cover, 0, -BEETLES.fin * 0.47, 0, false);
      fins.push(fin);
    }
    probes.push({ craft, fins, dock: craft.position.clone(), age: null });
  }
}

function spine(g, M) {
  const paint = { hull: M.paint, plate: M.plate, dark: M.dark, foil: M.foil };
  const at = Object.fromEntries(SPINE.map((mod) => [mod.name, mod]));
  for (const [i, mod] of SPINE.entries()) {
    const sides = mod.r > 0.5 ? 16 : 12;
    const aftRadius = SPINE[i - 1]?.r ?? MODULE.r;
    const shoulder = mod.y0 + 0.19;
    const end = mod.name === 'dock' ? DOCK.y - 0.22 : mod.y1;
    drum(g, aftRadius, mod.y0, shoulder, M.machine, { sides, open: true, top: mod.r });
    if (mod.name === 'rings') {
      drum(g, mod.r - 0.09, shoulder, end, M.dark, { sides, open: true });
    } else {
      drum(g, mod.r, shoulder, end, paint[mod.paint], { sides, open: true });
    }
    drum(g, mod.r + 0.053, end - 0.108, end - 0.014, M.joint, { sides, open: true });
  }
  const equipment = (b, w, h, d, y, r, material = M.machine) => {
    return box(turnTo(g, b), w, h, d, material, 0, y, r + d / 2 - 0.01, false);
  };
  for (const b of TANKS.bearings) equipment(b, 0.23, 0.5, 0.16, 8.88, at.node.r);
  for (const b of [0.25, 1.9, 3.5, 5.1]) {
    const y = 10.0 + 0.55 * hash(b * 97);
    equipment(b, 0.34, 0.43, 0.21, y, at.boxes.r);
    equipment(b, 0.25, 0.23, 0.021, y + 0.075, at.boxes.r + 0.196, M.grille);
    const rack = turnTo(g, b);
    cyl(rack, 0.092, 0.105, 0.65, M.joint, 0.21, y + 0.11, at.boxes.r + 0.12, 8, false);
    tube(rack, [-0.21, y - 0.5, at.boxes.r + 0.15], [-0.21, y + 0.71, at.boxes.r + 0.19], 0.028, M.teeth, 5);
  }
  drum(g, at.hab.r + 0.025, 12.35, 12.45, M.joint, { sides: 20, open: true });
  drum(g, at.hab.r + 0.025, 11.4, 12.2, M.foil, { sides: 8, open: true, start: PI - 0.2 * PI, length: 0.4 * PI });
  equipment(-2.4, 0.26, 0.42, 0.14, 12.78, at.hab.r, M.grille);
  for (const b of [0.8, 2.5, 4.0, 5.55]) equipment(b, 0.22, 0.32, 0.12, 13.98, at.neck.r);
  for (const b of [1.2, 3.25, 5.1]) grip(g, M, b, 14.85, at.lock.r);
  for (const [y, r, length, metal] of [[16.42, 0.63, 0.32, M.grime], [16.99, 0.54, 0.45, M.grille], [17.52, 0.67, 0.26, M.joint], [18.1, 0.57, 0.62, M.paintAlt]]) {
    drum(g, r, y - length / 2, y + length / 2, metal, { sides: 16, open: true });
    disc(g, r, M.machine, 0, y - length / 2, 0, false, { sides: 16, inner: 0.44 });
  }
  for (const [b, y] of [[0.95, 17.13], [-2.23, 16.87], [1.95, 18.15]]) {
    equipment(b, 0.21, 0.29, 0.10, y, at.rings.r, M.grille);
    const rail = turnTo(g, b);
    tube(rail, [0.17, y - 0.46, 0.53], [0.17, y + 0.48, 0.62], 0.018, M.teeth, 5);
  }
  dockingRing(g, M);

  const [sx, sy, sz] = SIDECAM;
  rod(g, [sx, sy - 0.22, sz - 0.29], [sx, sy - 0.16, sz - 0.02], 0.045, M.joint);
  box(g, 0.1, 0.14, 0.16, M.machine, sx, sy - 0.09, sz, false);
  const [ax, ay, az] = AFTCAM;
  const b = Math.atan2(ax, az);
  const [hx, hz] = [Math.sin(b) * (at.dock.r + 0.04), Math.cos(b) * (at.dock.r + 0.04)];
  box(g, 0.14, 0.16, 0.14, M.machine, hx, ay + 0.3, hz, false);
  cyl(g, 0.035, 0.035, 0.04, M.lens, hx, ay + 0.2, hz, 6, false);
}

// The broad ring is hollow ahead of the pressure plate. Diagonal bars give the socket depth.
function dockingRing(g, M) {
  const r = DOCK.r + 0.133;
  const top = DOCK.y + 0.06;
  const bottom = DOCK.y - 0.55;
  const inside = r - 0.105;
  drum(g, r - 0.055, bottom, bottom + 0.12, M.machine, { top: r, open: true });
  drum(g, r, bottom + 0.12, top, M.joint, { open: true });
  drum(g, inside, bottom, top, M.gasket, { open: true, top: inside + 0.026 });
  disc(g, r, M.teeth, 0, top, 0, true, { inner: inside + 0.026 });
  disc(g, inside + 0.08, M.dark, 0, bottom, 0);
  const brace = turnTo(g, PI / 4);
  brace.position.y = top - 0.24;
  const half = (inside - 0.014) * Math.SQRT1_2;
  for (const s of [-1, 1]) {
    box(brace, 2 * half, 0.042, 0.033, M.machine, 0, 0, s * half, false);
    box(brace, 0.033, 0.042, 2 * half, M.machine, s * half, 0, 0, false);
    rod(brace, [-half, -0.15, s * half], [half, -0.13, -s * half], 0.021, M.frame);
    rod(brace, [-half, -0.30, s * half], [0, 0, s * half], 0.028, M.machine);
    rod(brace, [half, -0.30, s * half], [0, 0, s * half], 0.028, M.machine);
  }
  for (let i = 0; i < 8; i += 1) {
    box(turnTo(g, i * TAU / 8), 0.17, 0.075, 0.075, M.machine, 0, top - 0.064, r, false);
  }
  for (const b of DOCK.dishes.bearings) {
    const arm = turnTo(g, b);
    const y = DOCK.y - 0.45;
    const reach = DOCK.dishes.at + 0.06;
    const dr = DOCK.dishes.r * 1.15;
    rod(arm, [0, y - 0.13, 0.60], [0, y + 0.12, reach], 0.053, M.joint);
    rod(arm, [0, y + 0.09, 0.60], [0, y + 0.12, reach], 0.041, M.machine);
    const dish = new THREE.Group();
    dish.position.set(0, y + 0.13, reach);
    dish.rotation.x = -PI + 0.28;
    arm.add(dish);
    const shell = new THREE.SphereGeometry(dr, 12, 3, 0, TAU, 0, PI * 0.48);
    shell.scale(1, 0.36, 1);
    place(dish, new THREE.Mesh(shell, M.dish), 0, 0, 0, false);
    disc(dish, dr, M.joint, 0, dr * 0.027, 0, false, { sides: 12, inner: dr - 0.018 });
    tube(dish, [0, 0.038, 0], [0, -0.091, 0], 0.013, M.teeth, 5);
  }
}

// The flight fitting is a shallow collar. The longer boarding sleeve is part of the gantry.
function lockRing(g, M, z, r) {
  const mouth = new THREE.Group();
  mouth.position.set(0, LOCK.y, z);
  g.add(mouth);
  place(mouth, new THREE.Mesh(new THREE.RingGeometry(r * 0.79, r, 24), M.quilt), 0, 0, 0, false);
  place(mouth, new THREE.Mesh(new THREE.RingGeometry(r * 0.66, r * 0.82, 24), M.joint), 0, 0, 0.026, false);
  place(mouth, new THREE.Mesh(new THREE.CircleGeometry(r * 0.69, 24), M.hatch), 0, 0, 0.01, false);
  box(mouth, r * 0.37, 0.031, 0.042, M.machine, 0, -r * 0.22, 0.039, false);
  cyl(mouth, r * 0.13, r * 0.15, 0.042, M.lens, -r * 0.30, r * 0.29, 0.037, 10, false).rotation.x = PI / 2;
  return mouth;
}

function airlock(g, M) {
  const z = SPINE.find((mod) => mod.name === 'lock').r;
  const lock = lockRing(g, M, z + 0.16, 0.53);
  const skirt = new THREE.CylinderGeometry(0.53, 0.60, 0.27, 24, 1, true);
  place(lock, new THREE.Mesh(skirt, M.quilt), 0, 0, -0.135, false).rotation.x = PI / 2;
}

function boardingSleeve(g, M) {
  const group = new THREE.Group();
  g.add(group);
  const z0 = 0.76;
  const barrel = new THREE.CylinderGeometry(LOCK.r + 0.025, 0.53, LOCK.z1 - z0, 24, 1, true);
  place(group, new THREE.Mesh(barrel, M.quilt), 0, LOCK.y, (z0 + LOCK.z1) / 2, false).rotation.x = PI / 2;
  lockRing(group, M, LOCK.z1, LOCK.r + 0.035);
  return group;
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

function part(g, name) {
  const group = new THREE.Group();
  group.name = `hm-${name}`;
  g.add(group);
  return group;
}

const CREW_PIVOT = 11.8;

function tetherSet(root, body, crew, M) {
  const cables = part(root, 'tethers');
  return [-1, 1].map((side) => {
    const driveAnchor = new THREE.Vector3(side * 0.82, 5.7, -0.05);
    const y = CREW_PIVOT + side * 1.16;
    const r = spineR(y);
    const crewAnchor = new THREE.Vector3(0, y, r + 0.15);
    rod(body, [side * 1.49, 5.6, 0.55], [driveAnchor.x, driveAnchor.y, driveAnchor.z], 0.14, M.machine);
    box(crew, 0.17, 0.17, 0.21, M.teeth, 0, y, r + 0.05, false);
    const mesh = cyl(cables, 0.024, 0.024, 1, M.teeth, ...driveAnchor, 5, false);
    mesh.visible = false;
    mesh.scale.y = 0.001;
    return { mesh, driveAnchor, crewAnchor };
  });
}

export function build(g) {
  const M = materials();
  const body = part(g, 'thrust-stack');
  const crew = part(g, 'crew-spine');
  const tankGroup = part(body, 'tanks');
  const radiatorGroup = part(body, 'radiators');
  const driveGroup = part(body, 'drive');
  const module = part(crew, 'ribbed-module');
  const spineGroup = part(crew, 'forward-modules');
  const probes = [];
  cradle(g, M);
  tanks(tankGroup, M);
  const damage = adrianDamage(tankGroup, M);
  radiators(radiatorGroup, M);
  const lugs = drive(driveGroup, M);
  const light = bloom(driveGroup);
  crewModule(module, M);
  strutFrame(tankGroup, M);
  beetles(module, probes, M);
  spine(spineGroup, M);
  airlock(spineGroup, M);
  const tethers = tetherSet(g, tankGroup, spineGroup, M);
  const { stand, cage, leaves } = gantry(g, M);
  const sleeve = boardingSleeve(stand, M);

  join(tankGroup, new Set([damage.group]));
  join(radiatorGroup);
  join(driveGroup, new Set([light.group]));
  join(module, new Set(probes.map(({ craft }) => craft)));
  for (const { craft, fins } of probes) join(craft, new Set(fins));
  join(spineGroup);
  join(cage, new Set(leaves));
  for (const leaf of leaves) join(leaf);
  join(sleeve);
  join(stand, new Set([cage, sleeve]));
  for (const child of g.children) if (child.userData.ground && child !== stand) join(child);

  const view = { root: g, frame: -1, camera: -1, eye: [0, 0, 0] };
  watched(cage, view, inShaft);
  watched(sleeve, view, inCrew);
  watched(crew, view, inCrew);
  return {
    leaves,
    drive: { ...light, lugs, mouth: M.mouth },
    exterior: { body, crew, tethers, probes, damage, separation: 0 },
    view,
  };
}

const TETHER_END = new THREE.Vector3();
const TETHER_DIR = new THREE.Vector3();

function poseSeparation(exterior, k) {
  if (k === exterior.separation) return;
  exterior.separation = k;
  const { crew, tethers } = exterior;
  const roll = smooth(clamp((k - 0.58) / 0.42));
  const turn = roll === 0 ? 0 : -PI / 2 * roll;
  const pull = 13 * smooth(clamp(k / 0.68));
  crew.rotation.z = turn;
  crew.position.set(CREW_PIVOT * Math.sin(turn), pull + CREW_PIVOT * (1 - Math.cos(turn)), 0);
  crew.updateMatrix();
  for (const { mesh, driveAnchor, crewAnchor } of tethers) {
    mesh.visible = k > 0;
    if (!mesh.visible) {
      mesh.position.copy(driveAnchor);
      mesh.quaternion.identity();
      mesh.scale.y = 0.001;
      continue;
    }
    const to = TETHER_END.copy(crewAnchor).applyMatrix4(crew.matrix);
    const way = TETHER_DIR.copy(to).sub(driveAnchor);
    mesh.position.copy(driveAnchor).lerp(to, 0.5);
    mesh.scale.y = way.length();
    mesh.quaternion.setFromUnitVectors(UP, way.normalize());
  }
}

function poseBeetles(exterior, ages) {
  for (const [i, probe] of exterior.probes.entries()) {
    const { craft, fins, dock } = probe;
    const age = ages?.[i] ?? null;
    if (probe.age === age) continue;
    probe.age = age;
    const travel = clamp(((age ?? 0) - LOAD) / (AWAY - LOAD));
    const clear = smooth(clamp(travel * 2.7));
    const out = (2.1 + (i % 3) * 0.3) * clear + 10.5 * travel * travel;
    craft.visible = age === null || age < AWAY;
    craft.position.set(
      dock.x + (i - 1) * out * 0.31,
      dock.y + [0.51, -0.12, -0.51, 0.11][i] * out,
      dock.z + out,
    );
    craft.rotation.set(PI / 2 + clear * (0.36 + (i - 1.5) * 0.24), travel * 0.94, clear * i * 0.2);
    for (const fin of fins) {
      fin.scale.y = 0.42 + clear * 0.58;
      fin.rotation.x = -0.22 - clear * 1.045;
    }
  }
}

// The entry supplies the centrifuge, Beetles and current planet from the flight state.
export function setExteriorState(parts, {
  phase = 'docked', separation = 0, beetleAges, beetleCount = 0, beetleElapsed = 0,
  adrian = false, tankCut = false, seconds = beetleElapsed,
} = {}) {
  const exterior = parts?.exterior;
  if (!exterior) return;
  const orbit = phase === 'orbit';
  poseSeparation(exterior, orbit ? clamp(separation) : 0);
  const count = Math.max(0, Math.trunc(beetleCount)) % (exterior.probes.length + 1);
  const ages = beetleAges ?? (count ? exterior.probes.map((_, i) => (i < count ? clamp(beetleElapsed + (count - i - 1) * SPACING, 0, AWAY) : null)) : null);
  poseBeetles(exterior, orbit ? ages : null);
  poseDamage(exterior.damage, adrian && tankCut && orbit, seconds);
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
  drive.lugs.emissiveIntensity = 0.22 * k * k;
  drive.group.visible = on;
  drive.group.scale.setScalar(on ? 0.55 + 0.45 * k : 0.001);
  drive.disc.opacity = 0.95 * k;
  drive.flare.opacity = 0.9 * k;
}
