// The Ranger's hull as Blender models it (blender/ beside this file writes hull.glb): the swept
// wedge with its weave band and dark edge, the cab, the stepped stern with its engine bays and
// door module, the gear and the docking port. The page lays today's worked skins on it, draws the
// livery on its surface, and moves its own nodes: the door, the pressure face, the steps, the
// legs, their doors, the dock's seal and petals. Flames, jets and lamp glows are drawn here.
import { THREE, std, basic, glow, sign, text, canvasTex } from '../../../storyboard/rig.js';
import { between, hinge } from '../stock.js';
import { read, hull, legs } from '../hullglb.js';
import { FACE } from './kit.js';
import { LAYOUT } from './plan.js';
import { wedgeMaterials } from './kit.js';
import { poseSternHatch } from './boarding.js';

const BYTES = await read(new URL('./hull.glb', import.meta.url));
const REST = 1e-4;
const TILE = 4.8;                                   // metres of skin to one tile of the drawn plating, as today

export function engines(parts, drive = {}) {
  const s = parts?.state;
  if (!s) return;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  let jets = 0;
  let mains = 0;
  const surface = drive.surface;
  if (phase === 'lift') {
    jets = 1 - 0.6 * between(flight, 0.7, 1);
    mains = parts.poseGear && surface !== 'water' ? between(flight, 0.53, 0.94) : between(flight, 0.45, 0.6);
  } else if (phase === 'land') {
    jets = 1;
    mains = between(flight, 0.6, 0.85);
  } else if (phase === 'jump' || phase === 'vortex' || phase === 'drop') {
    mains = 1;
  }
  if (Math.abs(jets - s.jets) > 1e-4 || surface !== s.surface) {
    s.jets = jets;
    for (const { fire, plume, halo, washed } of parts.jets) {
      plume.material.opacity = (washed ? 0.30 : 0.45) * jets;
      halo.material.opacity = (washed ? 0.40 : 0.80) * jets;
      if (washed) {
        plume.material.color.set(surface === 'ice' ? '#DDECF1' : '#DADDCB');
        halo.material.color.set(surface === 'ice' ? '#BBCDD7' : '#D8D8C8');
      }
      fire.visible = jets > 0.003;
      if (fire.visible) fire.scale.set(1, 0.5 + 0.5 * jets, 1);
      else fire.scale.setScalar(REST);
    }
  }
  if (Math.abs(mains - s.mains) > 1e-4 || surface !== s.surface) {
    s.mains = mains;
    for (const { fire, cone, halo, bloom } of parts.flames) {
      cone.material.opacity = (bloom ? 0.34 : 0.55) * mains;
      halo.material.opacity = (bloom ? 0.76 : 0.90) * mains;
      if (bloom) {
        bloom.material.opacity = (surface === 'water' ? 0.85 : 0.52) * mains;
        cone.material.color.set(surface === 'water' ? '#FFC88C' : '#FFE1B8');
      }
      fire.visible = mains > 0.003;
      if (fire.visible) fire.scale.set(1, 1, 0.4 + 0.6 * mains);
      else fire.scale.setScalar(REST);
    }
  }
  s.surface = surface;
}

const { stern } = LAYOUT;
const BOTH = [-1, 1];
const lerp = (a, b, t) => a + (b - a) * t;
const hashMark = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};


function tileMap(kind) {
  const map = canvasTex(512, 512, (pen, w, h) => {
    const woven = kind === 'weave';
    const tiled = kind === 'edge';
    const cols = woven ? 7 : tiled ? 12 : 4;
    const rows = woven ? 5 : tiled ? 12 : 5;
    const cw = w / cols;
    const rh = h / rows;
    pen.fillStyle = '#DBD8D1';
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < rows; row += 1) {
      for (let col = -1; col < cols; col += 1) {
        const seed = row * cols + (col + cols) % cols;
        const x = (col + (row % 2) * 0.5) * cw;
        const y = row * rh;
        const shade = Math.round(216 + 26 * hashMark(seed));
        const seam = tiled ? 1.5 : 1;
        pen.fillStyle = `rgb(${shade},${shade - 2},${shade - 6})`;
        pen.fillRect(x, y, cw, rh);
        pen.fillStyle = 'rgba(59,51,43,0.40)';
        pen.fillRect(x, y, cw, seam);
        pen.fillRect(x, y, seam, rh);
        pen.fillStyle = 'rgba(255,255,255,0.37)';
        pen.fillRect(x + seam, y + seam, cw - seam, 1);
        pen.fillRect(x + seam, y + seam, 1, rh - seam);
        for (const [px, py] of [[4, 4], [cw - 5, 4], [4, rh - 5], [cw - 5, rh - 5]]) {
          pen.fillStyle = 'rgba(55,51,47,0.58)';
          pen.fillRect(x + px, y + py, tiled ? 1 : 2, 2);
        }
      }
    }
    if (woven) {
      for (let y = 0; y < h; y += 2) {
        for (let x = y % 4; x < w; x += 4) {
          pen.fillStyle = (x + y) % 8 ? 'rgba(13,16,17,0.28)' : 'rgba(255,255,255,0.4)';
          pen.fillRect(x, y, 3, 1);
        }
      }
    }
    for (let i = 0; i < 1200; i += 1) {
      const x = hashMark(i * 4 + 3) * w;
      const y = hashMark(i * 4 + 4) * h;
      const alpha = hashMark(i * 4 + 5) * (tiled ? 0.16 : 0.10);
      pen.fillStyle = i % 4 ? `rgba(66,49,34,${alpha})` : `rgba(255,255,255,${alpha})`;
      pen.fillRect(x, y, 1 + hashMark(i * 4 + 6) * 2, 1 + hashMark(i) * 8);
    }
    for (let i = 0; i < 25; i += 1) {
      const x = hashMark(i * 8) * w;
      const y = hashMark(i * 8 + 1) * h;
      const r = (0.15 + hashMark(i * 8 + 2)) * 27;
      const wash = pen.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, 'rgba(87,63,39,0.14)');
      wash.addColorStop(1, 'rgba(87,63,39,0)');
      pen.fillStyle = wash;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}


function exteriorMaterials() {
  const m = wedgeMaterials();
  const plates = tileMap('ceramic');
  m.ceramic.map = m.belly.map = plates;
  m.belly.color.set('#C3CBD0');
  m.edge.map = tileMap('edge');
  m.edge.color.set('#383E41');
  m.edge.envMapIntensity = 0.88;
  m.edge.metalness = 0.54;
  m.edge.roughness = 0.36;
  m.weave.map = tileMap('weave');
  m.weave.color.set('#8C8F87');
  const skin = m.ceramic.clone();
  skin.flatShading = m.weave.flatShading = false;
  m.belly.emissive.set('#8296A1');
  m.belly.emissiveIntensity = 0.24;
  m.belly.emissiveMap = plates;
  const flank = m.edge.clone();
  flank.emissive.set('#50585A');
  flank.emissiveIntensity = 0.25;
  flank.emissiveMap = flank.map;
  return {
    ...m,
    skin,
    flank,
    frame: std('#565E60', { rough: 0.47, metal: 0.36 }),
    windowFrame: std('#1A1E20', { rough: 0.42, metal: 0.40 }),
    glass: Object.assign(new THREE.MeshPhysicalMaterial({
      color: '#172327', roughness: 0.23, metalness: 0.14, clearcoat: 0.62, clearcoatRoughness: 0.20,
    }), { envMap: m.edge.envMap, envMapIntensity: 1.06 }),
    fastener: std('#ACABA0', { rough: 0.55, metal: 0.32 }),
    throat: std('#181C1F', { rough: 0.84 }),
    wrap: std('#ABAFA9', { rough: 0.65, metal: 0.16 }),
    recess: std('#212729', { rough: 0.85, emissive: '#182023', ei: 0.10 }),
    ribs: std('#495055', { rough: 0.68, metal: 0.22 }),
    warm: basic('#FFF0C1', { fog: false }),
    amber: basic('#FFC156', { fog: false }),
  };
}


function decal(g, w, h, draw, options) {
  const plate = sign(g, w, h, draw, { ...options, transparent: true, ppm: 440 });
  const material = std('#FFFFFF', { rough: 0.86, metal: 0.02 });
  material.map = plate.material.map;
  material.alphaTest = 0.13;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -2;
  plate.material.dispose();
  plate.material = material;
  return plate;
}


function nasa(pen, w, h) {
  const r = Math.min(w, h) * 0.39;
  const x = w * 0.49;
  const y = h * 0.52;
  pen.fillStyle = '#18478C';
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#EEF1EB';
  for (let i = 0; i < 22; i += 1) {
    const a = hashMark(i * 2) * Math.PI * 2;
    const rr = Math.sqrt(hashMark(i * 2 + 1)) * r * 0.91;
    pen.fillRect(x + Math.cos(a) * rr, y + Math.sin(a) * rr, r * 0.032, r * 0.032);
  }
  pen.strokeStyle = '#E8E4D9';
  pen.lineWidth = r * 0.035;
  pen.beginPath();
  pen.ellipse(x, y, r * 0.31, r * 0.83, -0.74, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = '#C04634';
  pen.beginPath();
  pen.moveTo(x - r * 1.15, y + r * 0.84);
  pen.quadraticCurveTo(x - r * 0.12, y - r * 0.14, x + r * 1.23, y - r * 0.85);
  pen.quadraticCurveTo(x + r * 0.69, y - r * 0.14, x + r * 0.18, y + r * 0.12);
  pen.closePath();
  pen.fill();
  text(pen, 'NASA', x, y, { font: `bold ${Math.round(r * 0.59)}px Georgia`, color: '#FFFFFF', align: 'center', base: 'middle' });
}

function registry(pen, w, h) {
  text(pen, 'RF-31D', w / 2, h * 0.45, { font: `bold ${Math.round(h * 0.58)}px ${FACE}`, color: '#292D2C', align: 'center', base: 'middle' });
  text(pen, 'RANGER FLIGHT VEHICLE', w / 2, h * 0.79, { font: `600 ${Math.round(h * 0.13)}px ${FACE}`, color: '#323635', align: 'center', base: 'middle' });
}

function caution(words) {
  return (pen, w, h) => {
    pen.fillStyle = '#D8AD3D';
    pen.fillRect(1, 1, w - 2, h - 2);
    pen.strokeStyle = '#67521F';
    pen.lineWidth = 1;
    pen.strokeRect(3, 3, w - 6, h - 6);
    text(pen, words, w / 2, h * 0.39, { font: `bold ${Math.round(h * 0.28)}px ${FACE}`, color: '#252525', align: 'center', base: 'middle' });
    text(pen, 'KEEP CLEAR', w / 2, h * 0.72, { font: `600 ${Math.round(h * 0.19)}px ${FACE}`, color: '#252525', align: 'center', base: 'middle' });
  };
}


function exhaustGradient() {
  return canvasTex(32, 128, (pen, w, h) => {
    const opacity = pen.createLinearGradient(0, 0, 0, h);
    opacity.addColorStop(0, 'rgba(255,255,255,0)');
    opacity.addColorStop(0.26, 'rgba(255,239,215,0.05)');
    opacity.addColorStop(0.56, 'rgba(255,223,196,0.27)');
    opacity.addColorStop(0.82, 'rgba(255,237,209,0.59)');
    opacity.addColorStop(1, 'rgba(255,255,247,0.88)');
    pen.fillStyle = opacity;
    pen.fillRect(0, 0, w, h);
  });
}

function wedgeJet(g, x, y, z, size = 1) {
  const fire = hinge(g, x, y, z);
  const air = basic('#C9E1F4', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  air.map = exhaustGradient();
  const plume = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * size, 0.26 * size, 1.25 * size, 12, 1, true), air);
  plume.rotation.x = Math.PI;
  plume.position.y = -0.62 * size;
  fire.add(plume);
  const halo = glow(fire, '#CFDDEE', 0.62 * size, 0, -0.14 * size, 0, 0);
  fire.visible = false;
  fire.scale.setScalar(REST);
  return { fire, plume, halo, washed: true };
}

function mainFlame(g, { at: [x, y, z], width, height }) {
  const fire = hinge(g, x, y, z - 0.04);
  const a = basic('#FFD2A6', { additive: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  a.map = exhaustGradient();
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.61, 3.85, 14, 1, true), a);
  cone.position.z = -1.80;
  cone.rotation.x = -Math.PI / 2;
  cone.scale.x = width * 0.62;
  cone.scale.z = height * 0.58;
  fire.add(cone);
  const halo = glow(fire, '#FFF1CE', width * 1.36, 0, 0, -0.30, 0);
  const bloom = glow(fire, '#FFC486', width * 1.76, 0, 0, -1.12, 0);
  bloom.scale.y *= 0.75;
  fire.visible = false;
  fire.scale.setScalar(REST);
  return { fire, cone, halo, bloom };
}


// The skins in sheets (hullglb.js, "Plating"): the pale ones clean enamel over large sheets, the
// woven band, its weave kept, and the dark swept edges worn plate. At the lowest graphics level the plain paint is drawn.
const SHEET = 0.9;                                  // metres of a usual sheet
const sheets = (plain, finish, color, more) => ({ plain, plated: { finish, color, sheet: SHEET, ...more } });

// The paint of every material name in hull.glb: today's worked materials, laid on the model's uv
// in metres. The skins take the shade Blender baked onto their vertices.
function paintsOf(m) {
  const repeat = new Set([m.ceramic.map, m.edge.map, m.weave.map]);
  for (const map of repeat) map.repeat.set(1 / TILE, 1 / TILE);
  const hull2 = m.skin.clone();
  hull2.color.set('#CCC6B8');
  const seam = { color: '#827E75', kind: 'paint', rough: 0.8 };
  const seamDark = { color: '#222527', kind: 'paint', rough: 0.8 };
  for (const material of [m.skin, hull2, m.belly, m.weave, m.edge, m.flank]) material.vertexColors = true;
  return {
    hull: sheets(m.skin, 'painted', '#CDC3B1'), hull2: sheets(hull2, 'painted', '#C0B7A6'),
    belly: sheets(m.belly, 'painted', '#B4BBBF'), weave: sheets(m.weave, 'weathered', '#8C8F87', { map: false, tint: 1 }),
    edge: sheets(m.edge, 'weathered', '#383E41'), flank: sheets(m.flank, 'weathered', '#454B4E'),
    frame: m.frame, glass: { kind: 'glass', color: '#172327' }, fastener: m.fastener, rubber: m.rubber,
    throat: m.throat, recess: m.recess, ribs: m.ribs, wrap: m.wrap, trim: m.trim, steel: m.steel,
    handle: m.handle, lamp_warm: m.warm, lamp_amber: m.amber,
    lamp_port: basic('#D87D66', { fog: false }), lamp_stbd: basic('#8ECBB9', { fog: false }),
    seam, seam_dark: seamDark,
  };
}

// Where a ray from `from` along `dir` first meets `target` (a node of the model), in the
// ship's coordinates, with the surface's normal there; null if it misses.
function onModel(g, target, from, dir) {
  g.updateWorldMatrix(true, true);
  target.updateWorldMatrix(true, true);             // the model is g's sibling: its matrices too
  const toShip = g.matrixWorld.clone().invert();
  const origin = new THREE.Vector3(...from).applyMatrix4(g.matrixWorld);
  const way = new THREE.Vector3(...dir).transformDirection(g.matrixWorld);
  const [hit] = new THREE.Raycaster(origin, way).intersectObject(target, true);
  if (!hit) return null;
  const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).transformDirection(toShip);
  return { world: hit.point.clone(), point: hit.point.applyMatrix4(toShip), normal };
}

// A group on the model's skin at (x, z) seen from above (or from below with dir up), its +z
// along the surface's normal, lifted a few millimetres off it.
function onTop(g, target, x, z, lift = 0.006, from = 6, dir = [0, -1, 0]) {
  const hit = onModel(g, target, [x, from, z], dir);
  if (!hit) return null;
  const mark = hinge(g, ...hit.point.clone().addScaledVector(hit.normal, lift).toArray());
  mark.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hit.normal);
  return mark;
}

// The stern face's depth at (x, y) seen from behind, less a few millimetres.
function sternAt(g, target, x, y, lift = 0.006) {
  const hit = onModel(g, target, [x, y, stern - 3], [0, 0, 1]);
  return hit ? hit.point.z - lift : stern - 0.04;
}

function upperDecal(g, target, x, z, width, height, draw) {
  const part = onTop(g, target, x, z);
  if (!part) return null;
  part.rotateZ(-Math.PI / 2);
  return decal(part, width, height, draw);
}

// The service dial plate (fittings.py: 0.77 x 0.72, its top 4 cm over the deck, nine dial cups
// at u -0.22, 0, 0.22 and v -0.25, -0.06, 0.13): today's drawn face on its top, the words along
// its forward edge and a ringed, ticked dial face round every cup.
const DIAL_CUPS = [-0.25, -0.06, 0.13].flatMap((v, j) => [-0.22, 0, 0.22].map((u, i) => [u, v, i === 1 && j === 1 ? 0.085 : 0.065]));
function serviceDials(g, body, side) {
  const [x, z, W, H] = [side * 2.34, -5.95, 0.73, 0.68];
  const hit = onModel(g, body, [x, 6, z + 0.30], [0, -1, 0]);
  if (!hit) return;
  const forward = new THREE.Vector3(0, 0, 1).addScaledVector(hit.normal, -hit.normal.z).normalize();
  const middle = hit.point.clone().addScaledVector(forward, -0.30).addScaledVector(hit.normal, 0.004);
  const face = hinge(g, ...middle.toArray());
  face.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), hit.normal);
  face.rotateZ(Math.PI);                            // the picture's top toward the nose
  decal(face, W, H, (pen, w, h) => {
    const px = (u) => (0.5 - u / W) * w;
    const py = (v) => (0.5 - v / H) * h;
    pen.fillStyle = '#B8B5A7';
    pen.fillRect(2, 2, w - 4, h - 4);
    pen.strokeStyle = '#58594F';
    pen.lineWidth = 2;
    pen.strokeRect(5, 5, w - 10, h - 10);
    text(pen, 'PROPULSION SERVICE', w / 2, py(0.30), { font: `700 ${Math.round(h * 0.075)}px ${FACE}`, color: '#1F2828', align: 'center', base: 'middle' });
    for (const [u, v, r] of DIAL_CUPS) {
      const [cx, cy, rr] = [px(u), py(v), (r + 0.022) / W * w];
      pen.fillStyle = '#E1DCCD';
      pen.beginPath();
      pen.arc(cx, cy, rr, 0, 2 * Math.PI);
      pen.fill();
      pen.strokeStyle = '#2F3533';
      pen.lineWidth = 2.5;
      pen.stroke();
      pen.lineWidth = 1.5;
      for (let k = 0; k < 12; k += 1) {
        const a = k * Math.PI / 6;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        pen.beginPath();
        pen.moveTo(cx + c * rr * 0.80, cy + s * rr * 0.80);
        pen.lineTo(cx + c * rr * 0.96, cy + s * rr * 0.96);
        pen.stroke();
      }
    }
    pen.fillStyle = '#4A4B41';
    for (let i = 0; i < 3; i += 1) pen.fillRect(w * 0.12, py(-0.31) + i * h * 0.018, w * (0.74 - (i % 3) * 0.08), 1.5);
  });
}

// Everything drawn on the hull: names, numbers, stencils and the checkers on the bands.
function livery(g, made) {
  const { body, pressure, petal_1: petal } = made.nodes;
  for (const side of BOTH) {
    for (const [z, x, words] of [[6.24, 0.52, 'NO STEP'], [-3.52, 1.82, 'RESCUE'], [-7.04, 1.23, 'SERVICE']]) {
      upperDecal(g, body, side * x, z, 0.38, 0.12, caution(words));
    }
    const checker = onTop(g, body, side * 4.75, -8.97);
    if (checker) {
      decal(checker, 0.83, 0.81, (pen, w, h) => {
        for (let j = 0; j < 2; j += 1) {
          for (let i = 0; i < 2; i += 1) {
            pen.fillStyle = i === j ? '#D7D1BF' : '#343838';
            pen.fillRect(i * w / 2, j * h / 2, w / 2, h / 2);
          }
        }
      });
    }
    serviceDials(g, body, side);
    // The pale tiles over the bays.
    const [tx, ty] = [side * 2.32, 2.405];
    decal(g, 0.61, 0.13, registry, { x: tx + side * 0.04, y: ty, z: sternAt(g, body, tx + side * 0.04, ty), ry: Math.PI });
    decal(g, 0.16, 0.14, nasa, { x: tx - side * 0.40, y: ty, z: sternAt(g, body, tx - side * 0.40, ty), ry: Math.PI });
    decal(g, 0.26, 0.082, caution('EMERGENCY'), { x: side * 0.69, y: 0.42, z: sternAt(g, body, side * 0.69, 0.42), ry: Math.PI });
  }
  decal(g, 0.48, 0.12, registry, { x: 0.60, y: 2.61, z: sternAt(g, body, 0.60, 2.61), ry: Math.PI });
  decal(g, 0.19, 0.17, nasa, { x: -0.73, y: 2.60, z: sternAt(g, body, -0.73, 2.60), ry: Math.PI });
  const port = onModel(g, body, [-0.39, 6, -6.44], [0, -1, 0]);
  decal(g, 0.40, 0.091, caution('DOCKING PORT'), { x: -0.39, y: (port?.point.y ?? 3.06) + 0.005, z: -6.44, rx: -Math.PI / 2 });
  // The NASA roundel on the petal that has no ribs, in the petal's own turned frame.
  const turned = hinge(petal, 0, 0, 0);
  turned.rotation.y = Math.PI * 2 / 3;
  decal(turned, 0.30, 0.28, nasa, { x: -0.26, y: 0.016, rx: -Math.PI / 2 });
  // The flag on the pressure face's plate, left of the hub between the rings (stern.py).
  const spot = onModel(g, pressure, [-0.29, 1.32, stern - 3], [0, 0, 1]);
  const flagAt = spot ? pressure.worldToLocal(spot.world) : new THREE.Vector3(-0.29, 0, -0.06);
  sign(pressure, 0.133, 0.074, (pen, w, h) => {
    pen.fillStyle = '#EEE9E0';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#A8423D';
    for (let i = 0; i < 7; i += 1) pen.fillRect(0, 2 * i * h / 13, w, h / 13);
    pen.fillStyle = '#344968';
    pen.fillRect(0, 0, w * 0.42, h * 7 / 13);
  }, { x: flagAt.x, y: flagAt.y, z: flagAt.z - 0.003, ry: Math.PI, ppm: 600 });
}

// The jets under the belly and their flames, the main flames in the bays, and the lamps' glows.
function burners(g, made) {
  const { body } = made.nodes;
  const jets = [];
  const under = (x, z) => onModel(g, body, [x, -2, z], [0, 1, 0])?.point.y ?? 0.45;
  for (const side of BOTH) {
    const aft = wedgeJet(g, side * 3.25, under(side * 3.25, -9.51) - 0.01, -9.51);
    aft.fire.rotation.z = side * 0.09;
    const [tx, , tz] = LAYOUT.thrusters[side > 0 ? 1 : 0];
    jets.push(aft, wedgeJet(g, tx, under(tx, tz) - 0.01, tz, 0.72));
    glow(g, '#FFE4A7', 0.66, side * 2.83, under(side * 2.83, -9.93) - 0.004, -9.93, 0.22);
  }
  glow(g, '#FFD377', 0.33, 0.64, 3.195, -6.33, 0.80);  // over the lens (top 3.18), its halo's top the ship's 3.36
  const flames = LAYOUT.engines.map((engine) => mainFlame(g, engine));
  return { jets, flames };
}

// The legs fold as today's did: each strut turns from its down line to tucked under the tip,
// its pad kept level until late, then the slot's door swings shut under it.
function gear(made) {
  const folding = legs(made, Object.fromEntries(LAYOUT.gear.map(({ pivot }) => [pivot[0] > 0 ? 'gear_l' : 'gear_r', pivot])));
  const rest = new THREE.Quaternion();
  const moving = new THREE.Vector3();
  const poses = LAYOUT.gear.map(({ pivot, foot }) => {
    const side = Math.sign(pivot[0]);
    const name = side > 0 ? 'l' : 'r';
    const root = made.nodes['gear_' + name];
    const pad = made.nodes['pad_' + name];
    const slotDoor = made.nodes['geardoor_' + name];
    glow(pad, '#FFF0C3', 0.20, side * 0.04, -0.03, -0.293, 0.25);
    const down = new THREE.Vector3(...foot).sub(new THREE.Vector3(...pivot)).add(new THREE.Vector3(0, 0.012, 0)).normalize();
    const tucked = new THREE.Vector3(-side * 0.72, 0.31, 0.62).normalize();
    const direction = new THREE.Spherical().setFromVector3(down);
    const folded = new THREE.Spherical().setFromVector3(tucked);
    const turn = Math.atan2(Math.sin(folded.theta - direction.theta), Math.cos(folded.theta - direction.theta));
    return (p) => {
      folding['gear_' + name].visible = p < 0.997;
      const lift = between(p, 0, 0.91);
      const sweep = between(p, 0.10, 0.97);
      moving.setFromSphericalCoords(1, lerp(direction.phi, folded.phi, lift), direction.theta + turn * sweep);
      root.quaternion.setFromUnitVectors(down, moving);
      const keep = 1 - between(p, 0.30, 0.88);
      pad.quaternion.copy(root.quaternion).invert().slerp(rest, 1 - keep);
      // The model starts flat inboard of the slot. A quarter turn would
      // leave the door dangling vertically under the wing.
      slotDoor.rotation.z = side * Math.PI * between(p, 0.79, 1);
    };
  });
  return (p) => { for (const pose of poses) pose(p); };
}

// The docking port: the seal sinks 35 mm off its seat and turns until a station is near; the
// three petals slide out and tip up, each about its own hinge in its own turned frame.
function dockingPort(made) {
  const seal = made.nodes.dock_seal;
  const seated = seal.position.y;
  const petals = [0, 1, 2].map((i) => {
    const node = made.nodes['petal_' + i];
    const a = i * Math.PI * 2 / 3;
    return { node, at: node.position.clone(), out: new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a) };
  });
  const z = new THREE.Vector3(0, 0, 1);
  const tip = new THREE.Quaternion();
  return ({ state, iris = 0, gap = 0, spin = 0 } = {}) => {
    const near = state && state !== 'clear' ? 1 - between(gap, 0, 1.3) : 0;
    seal.position.y = seated - 0.035 * (1 - near);
    seal.rotation.y = spin * (1 - near) * 0.15;
    for (const { node, at, out, turn } of petals) {
      node.position.copy(at).addScaledVector(out, 0.13 * iris);
      tip.setFromAxisAngle(z, 1.46 * iris);
      node.quaternion.copy(turn).multiply(tip).multiply(turn.clone().invert());
    }
  };
}

// The window frames: hull.glb draws them in one 'frame' mesh with the gear castings and rims, so
// the triangles within REACH of a pane's glass are drawn again as their own near-black mesh and
// dropped from the frame's. Both share the model's attributes; each geometry is split once.
const REACH = 0.2;
const SPLIT = new WeakMap();
function splitFrames(frame, glass) {
  if (SPLIT.has(frame.geometry)) return SPLIT.get(frame.geometry);
  const gp = glass.geometry.attributes.position;
  const fp = frame.geometry.attributes.position;
  const cells = new Map();
  const cellOf = (x, y, z) => [Math.floor(x / REACH), Math.floor(y / REACH), Math.floor(z / REACH)];
  for (let i = 0; i < gp.count; i += 1) {
    const k = cellOf(gp.getX(i), gp.getY(i), gp.getZ(i)).join();
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(i);
  }
  const near = (x, y, z) => {
    const [a, b, c] = cellOf(x, y, z);
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (let k = -1; k <= 1; k += 1) {
      for (const v of cells.get([a + i, b + j, c + k].join()) ?? []) {
        if ((gp.getX(v) - x) ** 2 + (gp.getY(v) - y) ** 2 + (gp.getZ(v) - z) ** 2 < REACH * REACH) return true;
      }
    }
    return false;
  };
  const index = frame.geometry.index;
  const [kept, windows] = [[], []];
  for (let t = 0; t < index.count; t += 3) {
    const corners = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    const [x, y, z] = [0, 1, 2].map((axis) => corners.reduce((s, v) => s + fp.getComponent(v, axis), 0) / 3);
    (near(x, y, z) ? windows : kept).push(...corners);
  }
  const part = (list) => {
    const geometry = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(frame.geometry.attributes)) geometry.setAttribute(name, attribute);
    geometry.setIndex(list);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
  };
  const made = { kept: part(kept), windows: part(windows) };
  SPLIT.set(frame.geometry, made);
  return made;
}

function windowFrames(made, m) {
  const body = made.nodes.body;
  const hex = m.frame.color.getHexString();       // hull() draws m.frame in its own colour
  const frame = body.children.filter((c) => c.isMesh && c.material.color?.getHexString() === hex)
    .sort((a, b) => b.geometry.index.count - a.geometry.index.count)[0];
  const glass = body.children.find((c) => c.isMesh && c.material === m.glass);
  if (!frame || !glass || !frame.geometry.index) return;
  const { kept, windows } = splitFrames(frame, glass);
  frame.geometry = kept;
  const mesh = new THREE.Mesh(windows, m.windowFrame);
  mesh.name = 'window-frames';
  mesh.castShadow = mesh.receiveShadow = true;
  frame.parent.add(mesh);
  mesh.position.copy(frame.position);
  mesh.quaternion.copy(frame.quaternion);
  mesh.scale.copy(frame.scale);
}

export function build(g) {
  const m = exteriorMaterials();
  const made = hull(g, BYTES, paintsOf(m));
  made.root.traverse((child) => {
    if (!child.isMesh) return;
    if (child.material.userData.kind === 'glass') {
      child.material = m.glass;                     // today's mirrored dark glass, as it is
      child.castShadow = child.receiveShadow = false;
    }
    if (child.userData.surface?.paint === 'weave' && child.material.userData.plated) child.material.map = m.weave.map;
  });
  windowFrames(made, m);
  const exterior = new THREE.Group();
  exterior.name = 'ranger-livery';
  g.add(exterior);
  livery(exterior, made);
  const propulsion = new THREE.Group();
  propulsion.name = 'ranger-propulsion';
  g.add(propulsion);
  const { jets, flames } = burners(propulsion, made);
  const { door, pressure, steps } = made.nodes;
  const sternHatch = { door, steps, pressure };
  const poseGear = gear(made);
  const poseDock = dockingPort(made);
  const parts = { sternHatch, poseGear, poseDock, jets, flames, state: { jets: -1, mains: -1 }, made };
  poseSternHatch(0, sternHatch);
  poseGear(0);
  poseDock();
  engines(parts);
  return parts;
}
