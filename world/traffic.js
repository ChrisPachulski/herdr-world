// Other people's ships: what passes the owner's while it goes round a world, over the horizon and
// down again. The hulls are the fleet's own first designs in liveries of their own, each read from
// its far version (world/ships/far.js) when the ship first comes out here, stripped of its gear and
// ground kit and made one mesh, its engines burning; and the station's shuttle, which is always at
// hand. Each keeps to a lane beside the ship's path, two of them close enough to be looked at.
import { THREE, canvasTex } from '../storyboard/rig.js';
import { bytesOf, modelOf } from './blender/materials.js';
import { piece, paint, has } from './blender/models.js';
import { shuttlePaints, mergeByPaint } from './station.js';

const AMBER = '#FFB067';
const BLUE = '#8FD0FF';
// Each hull's livery (its skin, its trim, its panels), and its engines' mouths, [x, y, z, r].
export const HULLS = {
  mule: { skin: '#B8702C', trim: '#E9A23B', plate: '#4B4F55', burn: AMBER, engines: [[4.6, 5.95, -12.1, 1.05], [-4.6, 5.95, -12.1, 1.05], [0, 5.95, -12.4, 0.6]] },
  lancer: { skin: '#3D5F78', trim: '#D9562B', plate: '#8E9AA3', burn: BLUE, engines: [[0, 2.12, -9.4, 0.68]] },
  twinhull: { skin: '#A9AFB2', trim: '#2F7F8C', plate: '#5E676E', burn: BLUE, engines: [[3.6, 2.55, -10, 0.72], [-3.6, 2.55, -10, 0.72], [1.35, 6.45, -6.5, 0.42], [-1.35, 6.45, -6.5, 0.42]] },
  trident: { skin: '#6D6A5C', trim: '#C8A23C', plate: '#B9B4A2', burn: AMBER, engines: [[1.9, 2.95, -12.3, 0.75], [-1.9, 2.95, -12.3, 0.75]] },
  spindle: { skin: '#7C8792', trim: '#8C2F2A', plate: '#4A525B', burn: BLUE, engines: [[0.65, 5.05, -11.5, 0.6], [-0.65, 5.05, -11.5, 0.6]] },
};
// What a ship leaves behind on its berth: its gear, its stairs, and what stands on the deck round it.
const STOWED = /^(gear|leg|ladder|stair|ground|chock|cover|pad|skid|yard|porch|riser|kick|grip|ramp|shaft|platter)/;

// A lane each: how long one passing takes, where in it the ship is as the owner's arrives, which way it goes, how far
// to the side it keeps beyond the owner's own ship (`spans` of it and `aside` metres), how high it
// rides (1 the top of the owner's way, below 0 under them, a share of their height), and how big.
const LANES = [
  { hull: 'mule', period: 96, phase: 0.41, way: 1, spans: 0.4, aside: 16, lift: -0.8, size: 1 },
  { hull: 'lancer', period: 58, phase: 0.21, way: 1, spans: 0.7, aside: 14, lift: -0.62, size: 1 },
  { hull: 'lancer', period: 58, phase: 0.188, way: 1, spans: 0.7, aside: 32, lift: -0.58, size: 1 },
  { hull: 'twinhull', period: 84, phase: 0.35, way: -1, spans: 1.1, aside: 40, lift: -0.95, size: 1 },
  { hull: 'shuttle', period: 72, phase: 0.12, way: -1, spans: 0.8, aside: 24, lift: -0.7, size: 1 },
  { hull: 'spindle', period: 150, phase: 0.45, way: -1, spans: 3, aside: 170, lift: -0.1, size: 2.2 },
  { hull: 'trident', period: 118, phase: 0.65, way: 1, spans: 2.2, aside: 120, lift: 0.05, size: 1.4 },
];

const LIT = /^(lit|lamp|glare|lens|beacon|flood)/;
const GLASS = /glass|window|canopy|bezel/;
const TRIM = /accent|trim|stripe|red|yellow|orange|pod_|band|fin$|cap$|tail$/;
const DARK = /dark|black|rubber|soot|tyre|seam|seal|well|liner|inner|inside|throat|under|belly|steel|metal|heat|burnt|bell|strut|rib|collar|petal|shroud/;

// A hull as one mesh, its livery on its corners, read once and kept.
const read = new Map();
const hullOf = (id) => read.get(id) ?? read.set(id, join(id)).get(id);
async function join(id) {
  const { skin, trim, plate } = HULLS[id];
  const root = modelOf(await bytesOf(new URL('./ships/' + id + '/far.glb', import.meta.url)));
  for (const child of root.children.slice()) for (const node of child.children.length ? [child, ...child.children] : [child]) if (STOWED.test(node.name)) node.removeFromParent();
  root.updateMatrixWorld(true);
  const colours = { lit: new THREE.Color('#FFE3B0'), glass: new THREE.Color('#0B1118'), trim: new THREE.Color(trim), dark: new THREE.Color('#23272C'), skin: new THREE.Color(skin), plate: new THREE.Color(plate) };
  const parts = [];
  root.traverse((child) => child.isMesh && parts.push(child));
  const flat = parts.map((mesh) => (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(mesh.matrixWorld));
  const total = flat.reduce((sum, geometry) => sum + geometry.attributes.position.count, 0);
  const [position, normal, color, lamp] = [new Float32Array(total * 3), new Float32Array(total * 3), new Float32Array(total * 3), new Float32Array(total)];
  let at = 0;
  flat.forEach((geometry, i) => {
    const name = parts[i].material.name;
    const kind = LIT.test(name) ? 'lit' : GLASS.test(name) ? 'glass' : TRIM.test(name) ? 'trim' : name === 'plate' || name === 'frame' ? 'plate' : DARK.test(name) ? 'dark' : 'skin';
    const { position: p, normal: n, color: shade } = geometry.attributes;
    for (let k = 0; k < p.count; k += 1) {
      const to = (at + k) * 3;
      position.set([p.getX(k), p.getY(k), p.getZ(k)], to);
      normal.set([n.getX(k), n.getY(k), n.getZ(k)], to);
      const worn = kind === 'lit' ? 1 : shade.getX(k);
      color.set([colours[kind].r * worn, colours[kind].g * worn, colours[kind].b * worn], to);
      lamp[at + k] = kind === 'lit' ? 1 : 0;
    }
    at += p.count;
    geometry.dispose();
  });
  for (const mesh of parts) mesh.geometry.dispose();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('lamp', new THREE.BufferAttribute(lamp, 1));
  return geometry;
}

// One paint for them all: each corner's own colour, and its own light where it is a lamp.
function liveryPaint() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2, fog: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float lamp;\nvarying float vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = lamp;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vLamp * 1.6;');
  };
  material.customProgramCacheKey = () => 'livery';
  return material;
}

// An engine's light: white at the heart, its own colour round it, gone at the edge.
let flare = null;
function burnOf(engines, burn) {
  flare ??= canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.16, 'rgba(255,255,255,0.95)');
    r.addColorStop(0.3, 'rgba(255,255,255,0.34)');
    r.addColorStop(0.6, 'rgba(255,255,255,0.07)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const lights = new THREE.Group();
  const light = (color, opacity) => new THREE.SpriteMaterial({ map: flare, color, opacity, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const [halo, heart] = [light(burn, 0.9), light('#FFFFFF', 1)];
  for (const [x, y, z, r] of engines) for (const [material, wide, back] of [[halo, 7, 0.5], [heart, 2.6, 0.3]]) {
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, z - back);
    sprite.scale.set(r * wide, r * wide, 1);
    lights.add(sprite);
  }
  return lights;
}

// Read the hulls one after another ahead of a ship's arrival, so that it never waits for them.
let warm = null;
export function warmTraffic() {
  warm ??= (async () => {
    for (const id of Object.keys(HULLS)) {
      await hullOf(id);
      await new Promise((next) => setTimeout(next, 60));   // a hull at a time, frames drawn in between
    }
  })().catch(() => {});                              // createTraffic says what could not be read
  return warm;
}

export function createTraffic(scene) {
  const lanes = LANES.map((lane) => ({ ...lane, craft: new THREE.Group() }));
  for (const { craft, hull, size } of lanes) {
    craft.name = 'passing ' + hull;
    craft.visible = false;
    craft.scale.setScalar(size);
    scene.add(craft);
  }
  let gone = false;
  const livery = liveryPaint();
  (async () => {
    for (const id of new Set(lanes.map(({ hull }) => hull))) {
      const own = lanes.filter(({ hull }) => hull === id);
      if (id === 'shuttle') {
        if (!has('craft')) continue;
        const shuttle = paint(piece('craft', 'shuttle'), shuttlePaints());
        mergeByPaint(shuttle);
        for (const { craft } of own) craft.add(shuttle.clone(true), burnOf([[-1.5, 0.1, -6.6, 0.55], [1.5, 0.1, -6.6, 0.55]], BLUE));
        continue;
      }
      const geometry = await hullOf(id);
      if (gone) return;
      for (const { craft } of own) craft.add(new THREE.Mesh(geometry, livery), burnOf(HULLS[id].engines, HULLS[id].burn));
    }
  })().catch((error) => gone || console.warn('A passing ship could not be read.', error));

  const heading = new THREE.Vector3();
  let since = null;                                 // when the owner's ship arrived: the lanes run from then
  // Each keeps to a lane of its own beside the ship's path round the body, on the side the ship is
  // watched against and clear of it, held to the body's curve so it rises and sets.
  function fly(path, span, open, seconds) {
    if (open) since ??= seconds;
    for (const { craft, period, phase, way, spans, aside, lift } of lanes) {
      craft.visible = open;
      if (!open) continue;
      const s = ((((seconds - since) / period + phase) % 1) + 1) % 1;
      const along = (way * (s - 0.5) * 1300) / path.far;
      const over = (span * spans + aside) / path.far;
      const high = path.far + lift * Math.max(0, path.far - path.radius * 1.028);
      craft.position.copy(path.out).multiplyScalar(Math.cos(along)).addScaledVector(path.heading, Math.sin(along)).multiplyScalar(Math.cos(over)).addScaledVector(path.n, -Math.sin(over));
      craft.up.copy(craft.position);
      craft.position.multiplyScalar(high).add(path.centre);
      heading.copy(path.heading).multiplyScalar(Math.cos(along)).addScaledVector(path.out, -Math.sin(along)).multiplyScalar(way);
      craft.lookAt(heading.add(craft.position));
    }
  }
  return { fly, dispose() { gone = true; livery.dispose(); } };
}
