// Hail Mary stands on her tail in the hangar, with +y forward and +z toward the lift.
// The hull is the model Blender builds (blender/ beside this file writes hull.glb): the thrust
// stack with its three elbow-fed tanks, two radiator strips and the drive cluster, the detachable
// crew spine with its four Beetles, and the cradle and gantry that stay at the berth. What is drawn
// on canvases (the white plating and its wear, the creased foil, the ribbed crew module with its
// agency mark and red triangles, the tank noses, the radiator cells, the belts, grilles and
// quilting) is painted here onto the model's own surfaces, wrapped round each barrel as today's
// drums were. The orbit, launch and Adrian fittings (the burn's bloom, the tethers, the Beetles'
// fins, the tank cut) stay code and move with the model's own nodes.
import { THREE, std, basic, place, box, cyl, canvasTex } from '../../../storyboard/rig.js';
import { read, hull, grounded } from '../hullglb.js';
import { hash } from './kit.js';
import { LOAD, AWAY, SPACING } from './beetle.js';
import {
  TANKS, ELBOW, DRIVE, MODULE, BEETLES, LOCK, RAILS, CAR, GATE, spineR, STACK, LAYOUT, GROW,
} from './plan.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));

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
  cellframe: '#77766D',
};

///////////////
// Tank measurements
///////////////

// The tanks' sections and radii as the model has them (blender/measures.py), and the elbow, a
// straight cone from its tip to the knee (measures.py ELBOW): y, the axis's distance off the
// ship's, the radius.
const SECTIONS = [TANKS.y0, 8.3, 10.6, 12.9, 15.26, 16.28];
const RADII = [0.809, 0.793, 0.818, 0.797, 0.809];
const ELBOW_PROFILE = [
  [ELBOW.y, ELBOW.at, 0.395],
  [2.1, 1.248, 0.507],
  [3.9, 1.660, 0.662],
  [5.15, 1.947, 0.770],
  [5.6, TANKS.at, 0.809],
  [TANKS.y0, TANKS.at, RADII[0]],
];
const TANK_END = SECTIONS.at(-1);
export const BAY = (TANK_END - TANKS.y0) / (SECTIONS.length - 1);
export const bayFoot = (i) => SECTIONS[clamp(i, 0, SECTIONS.length - 1)];

function tankAt(y) {
  if (y >= TANKS.y0) {
    const i = SECTIONS.slice(1).findIndex((joint) => y < joint);
    return { off: TANKS.at, r: RADII[i < 0 ? RADII.length - 1 : i] };
  }
  const end = clamp(ELBOW_PROFILE.findIndex(([at]) => at > y), 1, ELBOW_PROFILE.length - 1);
  const [y0, x0, r0] = ELBOW_PROFILE[end - 1];
  const [y1, x1, r1] = ELBOW_PROFILE[end];
  const k = clamp((y - y0) / (y1 - y0));
  return { off: x0 + (x1 - x0) * k, r: r0 + (r1 - r0) * k };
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

// A flat round face across y at [x, y, z], facing up (+y) or down; a ring when `inner` is given.
function disc(parent, r, material, x, y, z, up = true, { sides = 24, inner = 0 } = {}) {
  const geometry = inner ? new THREE.RingGeometry(inner, r, sides) : new THREE.CircleGeometry(r, sides);
  const mesh = place(parent, new THREE.Mesh(geometry, material), x, y, z, false);
  mesh.rotation.x = up ? -PI / 2 : PI / 2;
  return mesh;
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
    pen.fillStyle = i % 7 === 0 ? 'rgba(232,170,80,0.3)'
      : i % 3 ? 'rgba(101,54,21,0.24)' : 'rgba(214,146,60,0.3)';
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + dx, y + dy);
    pen.lineTo(x + dx * 0.45, y + bend);
    pen.fill();
    pen.strokeStyle = i % 7 === 0 ? 'rgba(240,196,120,0.42)'
      : i % 3 ? 'rgba(226,170,92,0.32)' : 'rgba(83,41,13,0.5)';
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


// A grain of grime and scuffs on dark metal, a metre to a tile: what the darks and the drive's
// lugs wear, so they are drawn as they are, their glow kept.
function grainFace(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) blotch(pen, hash(300 + i) * w, hash(340 + i) * h, 6 + 22 * hash(380 + i), '70,66,58', 0.18);
  for (let i = 0; i < 260; i += 1) {
    pen.fillStyle = i % 4 ? 'rgba(60,56,50,0.35)' : 'rgba(255,250,236,0.3)';
    pen.fillRect(hash(500 + i) * w, hash(800 + i) * h, 1 + 2 * hash(1100 + i), 1 + 7 * hash(1400 + i));
  }
}

// One radiator cell: dark, lit from its top edge, with its fine lines across, in a thin light
// frame; the model lays the cells 0.58 by 0.617 m.
function cellFace(pen, w, h) {
  lattice(1, 1)(pen, w, h);
}

// A lit material with its own picture, smooth or flat, tiled over the model's surface `tile`
// metres a picture ([across, along], from `from`): the model's uv is in metres. Every surface of
// the model takes the shade Blender baked onto it, but for the crew module (shade: false), whose
// bake comes out a dark grey all over.
function painted(color, draw, [w, h], { rough = 0.62, metal = 0.04, flat = false, side, tile = [1, 1], from = [0, 0], shade = true } = {}) {
  const material = std(color, { rough, metal, flat, side });
  material.map = canvasTex(w, h, draw);
  material.map.wrapS = THREE.RepeatWrapping;
  material.map.wrapT = THREE.RepeatWrapping;
  material.map.repeat.set(1 / tile[0], 1 / tile[1]);
  material.map.offset.set(-from[0] / tile[0], -from[1] / tile[1]);
  material.vertexColors = shade;
  return material;
}

// A tank barrel section's picture, wrapped once round a tank and as tall as a section, its seams
// on the sections' joints.
const BARREL_TILE = [TAU * 0.8, SECTIONS[1] - SECTIONS[0]];
const MODULE_WRAP = [TAU * MODULE.r, MODULE.y1 - MODULE.y0];

// The hull's materials, made once a build.
function materials() {
  const plated = { tile: BARREL_TILE, from: [0, SECTIONS[0]] };
  const dark = std(COLOURS.dark, { rough: 0.68, metal: 0.26, flat: false, emissive: '#25241F', ei: 0.24 });
  dark.map = canvasTex(256, 256, grainFace);
  dark.map.wrapS = THREE.RepeatWrapping;
  dark.map.wrapT = THREE.RepeatWrapping;
  dark.vertexColors = true;
  return {
    paint: painted('#FFFFFF', plating(false, 1), [1024, 512], plated),
    paintAlt: painted('#FAF6EC', plating(false, 5), [1024, 512], plated),
    grime: painted('#FFFFFF', plating(true, 2), [1024, 512], plated),
    plate: painted(COLOURS.plate, plating(false, 3), [1024, 512], plated),
    grille: painted('#FFFFFF', grilleFace, [128, 128], { rough: 0.84, tile: [0.24, 0.24] }),
    module: painted('#FFFFFF', moduleFace, [2048, Math.round((2048 * (MODULE.y1 - MODULE.y0)) / (TAU * MODULE.r))], { tile: MODULE_WRAP, from: [0, MODULE.y0], shade: false }),
    foil: painted('#FFFFFF', foilFace, [512, 256], { rough: 0.4, metal: 0.3, tile: [1.2, 0.6] }),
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
    }, [192, 64], { rough: 0.52, metal: 0.15, tile: [0.51, 0.17], from: [0, 8.42] }),
    quilt: painted('#FFFFFF', quiltFace, [256, 256], { rough: 0.8, tile: [1.6, 1.6] }),
    cell: painted('#FFFFFF', cellFace, [96, 102], { rough: 0.72, metal: 0.15, tile: [0.58, 0.617], from: [0.9, 0.9] }),
    joint: std(COLOURS.joint, { rough: 0.5, metal: 0.35, flat: false }),
    dark,
    machine: std('#3F4144', { rough: 0.55, metal: 0.38 }),
    teeth: std('#A39780', { rough: 0.58, metal: 0.29 }),
    gasket: std('#363533', { rough: 0.84, side: THREE.DoubleSide }),
    lens: std('#475960', { rough: 0.24, metal: 0.18, emissive: '#202822', ei: 0.26 }),
    hatch: std('#DCD7CB', { rough: 0.55, metal: 0.05, flat: false }),
    cover: std('#E6E2D8', { rough: 0.5, metal: 0.05, flat: false }),
    dish: std('#D2CFC6', { rough: 0.5, metal: 0.2, flat: false, side: THREE.DoubleSide }),
    frame: std('#888378', { rough: 0.69, metal: 0.32 }),
    steel: std(COLOURS.steel, { rough: 0.62, metal: 0.18, emissive: '#2E3640', ei: 0.35 }),
    yellow: std(COLOURS.yellow, { rough: 0.55, metal: 0.15 }),
    mouth: basic(COLOURS.cold, { fog: false, side: THREE.DoubleSide }),
  };
}

// The tanks' and the spine's skin in sheets of enamelled metal (hullglb.js, "Plating"), one wrap round
// and a section high as their pictures are, and cut where plating() draws its seams: ten sheets round,
// three up, riveted along both. rewrap() lays them round the barrels, which stand upright. At the
// lowest graphics level the pictures alone are drawn.
const COURSES = [0.015, 0.34, 0.65, 0.98].map((v) => (1 - v) * BARREL_TILE[1]);
const STAVE = BARREL_TILE[0] / 10;
const STAVES = {
  a: [0, BARREL_TILE[0]],
  b: [0, BARREL_TILE[1]],
  wraps: true,
  sheets: COURSES.slice(1).flatMap((low, j) => Array.from({ length: 10 }, (_, i) => ({
    points: [[i * STAVE, low], [(i + 1) * STAVE, low], [(i + 1) * STAVE, COURSES[j]], [i * STAVE, COURSES[j]]], k: j * 17 + i * 5 + 2,
  }))),
  lines: [...COURSES.map((y) => [[0, y], [BARREL_TILE[0], y]]), ...Array.from({ length: 10 }, (_, i) => [[i * STAVE, 0], [i * STAVE, BARREL_TILE[1]]])],
  rivets: [
    ...Array.from({ length: 10 }, (_, i) => Array.from({ length: 28 }, (_, j) => [i * STAVE + 0.04, (j + 0.5) * BARREL_TILE[1] / 28])).flat(),
    ...COURSES.flatMap((y) => Array.from({ length: 60 }, (_, i) => [(i + 0.5) * BARREL_TILE[0] / 60, y - 0.05])),
  ],
};
const staved = (plain) => ({ plain, plated: { finish: 'painted', layout: STAVES, dense: 170, map: false } });

// How each material name in hull.glb is painted: today's materials, by the names measures.py
// gives the model's pieces. The lugs are the glowing clone burn() raises.
function paints(M, lugs) {
  return {
    hull: staved(M.paint),
    hull2: staved(M.paintAlt),
    grime: staved(M.grime),
    module: M.module,
    plate: staved(M.plate),
    seam: { color: COLOURS.seam, rough: 0.66 },
    joint: M.joint,
    machine: M.machine,
    teeth: M.teeth,
    frame: M.frame,
    dark: M.dark,
    gasket: M.gasket,
    grille: M.grille,
    nose: M.nose,
    foil: M.foil,
    belt: M.belt,
    quilt: M.quilt,
    hatch: M.hatch,
    cover: M.cover,
    dish: M.dish,
    lens: M.lens,
    cell: M.cell,
    cellframe: { color: COLOURS.cellframe, rough: 0.72, metal: 0.15 },
    lug: lugs,
    mouth: M.mouth,
    steel: M.steel,
    yellow: M.yellow,
    red: { color: COLOURS.red, rough: 0.6 },
    lamp_amber: basic('#FFB627', { fog: false }),
  };
}

///////////////
// Wrapping the pictures round the model
///////////////

// The model's uv is laid flat face by face, so a picture drawn as one wrap round a barrel (the
// plating, the crew module with its marks, the foil, the belts, the grilles) is wrapped here
// instead, as today's drums wrapped it: round the tank's axis on a tank, round the ship's on the
// spine, in metres round and along y. A tank's nose takes its disc centred on the tank's axis.
// Faces lying across y keep the model's own uv. Done once for each piece of the model, which every
// hull read from it shares.
const WRAPPED = new WeakMap();
const AT = new THREE.Vector3();
const CENTRE = new THREE.Vector3();
const NORMAL = new THREE.Vector3();
const SIDE = new THREE.Vector3();
const turn = (a) => a - TAU * Math.floor((a + PI) / TAU);   // to -PI..PI

function axisOf(centre, normal) {
  if (centre.y < TANK_END + 0.12) {
    for (const [i, b] of TANKS.bearings.entries()) {
      const { off, r } = tankAt(centre.y);
      const [x, z] = [off * Math.sin(b), off * Math.cos(b)];
      const [dx, dz] = [centre.x - x, centre.z - z];
      const d = Math.hypot(dx, dz) || 1;
      if (d < r + 0.3 && (Math.abs(normal.y) > 0.75 || (dx * normal.x + dz * normal.z) / d > 0.5)) {
        return { x, z, bearing: b, zero: b + PI, round: 0.8, shift: hash(i * 17 + 53) * BARREL_TILE[0], tank: true };
      }
    }
  }
  return { x: 0, z: 0, zero: -PI, round: MODULE.r, shift: 0, tank: false };
}

function rewrap(source, spot, nose) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  if (!uv || !n) return source;
  const turnNormal = new THREE.Matrix3().getNormalMatrix(spot);
  const lip = 0.717;
  for (let t = 0; t + 2 < p.count; t += 3) {
    CENTRE.set(0, 0, 0);
    NORMAL.set(0, 0, 0);
    for (let k = 0; k < 3; k += 1) {
      CENTRE.add(AT.fromBufferAttribute(p, t + k).applyMatrix4(spot));
      NORMAL.add(SIDE.fromBufferAttribute(n, t + k));
    }
    CENTRE.divideScalar(3);
    NORMAL.applyMatrix3(turnNormal).normalize();
    const axis = axisOf(CENTRE, NORMAL);
    const across = Math.abs(NORMAL.y) > 0.75;
    if (nose) {
      if (!axis.tank || !across) continue;
      for (let k = 0; k < 3; k += 1) {
        AT.fromBufferAttribute(p, t + k).applyMatrix4(spot);
        uv.setXY(t + k, 0.5 + (AT.x - axis.x) / (2 * lip), 0.5 + (AT.z - axis.z) / (2 * lip));
      }
      continue;
    }
    if (across) continue;
    const middle = turn(Math.atan2(CENTRE.x - axis.x, CENTRE.z - axis.z) - axis.zero - PI) + PI;
    for (let k = 0; k < 3; k += 1) {
      AT.fromBufferAttribute(p, t + k).applyMatrix4(spot);
      let [x, z] = [axis.x, axis.z];
      if (axis.tank) {                                                    // the elbow's axis leans: take it at each vertex's own height
        const { off } = tankAt(AT.y);
        [x, z] = [off * Math.sin(axis.bearing), off * Math.cos(axis.bearing)];
      }
      const a = middle + turn(Math.atan2(AT.x - x, AT.z - z) - axis.zero - middle);
      uv.setXY(t + k, a * axis.round + axis.shift, AT.y);
    }
  }
  uv.needsUpdate = true;
  const sheets = geometry.attributes.uv1;                                 // plated: its sheets lie where its picture does
  if (sheets) for (let i = 0; i < uv.count; i += 1) sheets.setXY(i, uv.getX(i) / BARREL_TILE[0], (uv.getY(i) - SECTIONS[0]) / BARREL_TILE[1]);
  return geometry;
}

const WRAPS = new Set(['hull', 'hull2', 'grime', 'plate', 'module', 'foil', 'belt', 'grille', 'nose']);
function wrapped(made, skins) {
  const beetles = new Set(BEETLES.names.map((name) => made.nodes['beetle_' + name.toLowerCase()]));
  made.root.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(made.root.matrixWorld).invert();
  const visit = (node) => {
    if (beetles.has(node)) return;
    const paint = node.userData.surface?.paint;
    if (node.isMesh && WRAPS.has(paint)) {
      const source = node.geometry;
      if (!WRAPPED.has(source)) WRAPPED.set(source, rewrap(source, new THREE.Matrix4().multiplyMatrices(back, node.matrixWorld), paint === 'nose'));
      node.geometry = WRAPPED.get(source);
      const { material } = node;
      if (material.userData.plated) {
        material.map = skins[paint].plain.map;
        for (const map of [material.normalMap, material.roughnessMap]) map.wrapS = map.wrapT = THREE.RepeatWrapping;
      }
    }
    for (const child of node.children) visit(child);
  };
  visit(made.nodes.stack);
  visit(made.nodes.crew);
}

///////////////
// What the rooms see
///////////////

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
// The Beetles
///////////////

// The four Beetles lie on their cradles round the crew module, nose out. Each is the model's own
// node, carried in a craft group on its dock as poseBeetles() moves it; the four long antenna rods
// stay code, so they unfold one by one as a Beetle leaves.
function beetles(g, probes, M, nodes) {
  const gap = TANKS.bearings[0] + PI / 3;
  const mounts = [[gap - 0.08, 7.19], [gap + 0.16, 6.36], [gap + 0.21, 5.92], [-gap, 6.67]];
  const r = BEETLES.body[0] * 0.37;
  const long = BEETLES.body[1];
  for (const [i, [bearing, y]] of mounts.entries()) {
    const dock = turnTo(g, bearing);
    dock.position.y = y;
    const name = BEETLES.names[i].toLowerCase();
    const craft = part(dock, `beetle-${name}`);
    craft.position.set(0, 0, MODULE.r + long / 2 + 0.081);
    craft.rotation.x = PI / 2;
    craft.attach(nodes[`beetle_${name}`]);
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

// The tethers between the stack and the crew spine once they part: cables stretched each frame
// from the stack's lugs (on the model) to the spine, hidden at rest.
function tetherSet(root, M) {
  const cables = part(root, 'tethers');
  return [-1, 1].map((side) => {
    const driveAnchor = new THREE.Vector3(side * 0.82, 5.7, -0.05);
    const y = CREW_PIVOT + side * 1.16;
    const crewAnchor = new THREE.Vector3(0, y, spineR(y) + 0.15);
    const mesh = cyl(cables, 0.024, 0.024, 1, M.teeth, ...driveAnchor, 5, false);
    mesh.visible = false;
    mesh.scale.y = 0.001;
    return { mesh, driveAnchor, crewAnchor };
  });
}

export function build(g) {
  const M = materials();
  const lugs = M.machine.clone();
  lugs.color.set('#36373A');
  lugs.emissive.set('#BA581E');
  lugs.emissiveIntensity = 0;
  lugs.map = M.dark.map;
  lugs.vertexColors = true;
  const skins = paints(M, lugs);
  const made = hull(g, BYTES, skins);
  const { nodes } = made;
  wrapped(made, skins);
  grounded(made, ['cradle', 'gantry']);
  const body = part(g, 'thrust-stack');
  const crew = part(g, 'crew-spine');
  body.add(nodes.stack);
  crew.add(nodes.crew);
  const tankGroup = part(body, 'tanks');
  const driveGroup = part(body, 'drive');
  const module = part(crew, 'ribbed-module');
  const probes = [];
  const damage = adrianDamage(tankGroup, M);
  const light = bloom(driveGroup);
  beetles(module, probes, M, nodes);
  const tethers = tetherSet(g, M);
  const leaves = [[nodes.gate_left, 1], [nodes.gate_right, -1]].map(([leaf, side]) => {
    leaf.userData = { side, rest: leaf.position.x, travel: GATE.half };
    return leaf;
  });

  const view = { root: g, frame: -1, camera: -1, eye: [0, 0, 0] };
  watched(nodes.car, view, inShaft);
  watched(nodes.sleeve, view, inCrew);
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
