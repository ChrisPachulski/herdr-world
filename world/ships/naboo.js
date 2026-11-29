// Naboo Royal Starship: J-type 327 Nubian. Modelled on the Naboo royal starship (Star Wars).
// The contract every ship module keeps is written out in contract.md beside this file.
//
// It is walked into up its ventral ramp. This file puts together the hull and the inside from the
// files in naboo/ beside it, each of which builds one part; plan.js there is the floor plan every
// part is placed by and how the rooms, built at true human measure, line up with the hull, built
// to berth scale. The hold, cockpit, aft lobby and throne room share the main deck. The hold's
// curved corridor leads to storage and its cylindrical lift descends to the service landing.
// The hull, room and cockpit window views share the flight sequence. The jump to hyperspace is
// this ship's own film's, The Phantom Menace's, which every Star Wars ship makes (naboo/flight.js).
import { THREE } from '../../storyboard/rig.js';
import { build as hull, SEAT } from './naboo/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, TARGET_HELM as HELM, ROOM_PLAN, toShip } from './naboo/plan.js';
import * as ramp from './naboo/ramp.js';
import * as hold from './naboo/hold.js';
import * as corridor from './naboo/corridor.js';
import * as throne from './naboo/throne.js';
import * as cockpit from './naboo/cockpit.js';
import { create, engines, exteriorBurn, flare } from './naboo/flight.js';
import { surfaces, fabric, HULL_PAINT } from './naboo/kit.js';

// Every part of the inside, built in this order.
const inside = rooms([
  ['ramp', ramp],
  ['hold', hold],
  ['corridor', corridor],
  ['throne', throne],
  ['cockpit', cockpit],
], ROOM_PLAN);

// The hull, and the jump's flare on its two drives (flight.js).
function build(g, m) {
  const parts = hull(g, m);
  parts.jump = flare(g, parts);
  return parts;
}

// Every file builds its room in the shared materials of kit.js, each into heaps of plain triangles
// that sit straight in a zone. Those of the materials that never change are joined, zone by zone,
// into one mesh for each finish (the same roughness and metalness, so polished metal stays polished
// and cloth stays cloth), and for the lamps, the colour of each material carried on its triangles'
// corners, so each room is drawn in a few calls. A material with a picture on it, or the chrome
// that shows the hall in it, keeps its own mesh.
const KINDS = new Map();
function kindOf(material) {
  if (material.isMeshBasicMaterial) return { key: `lamp|${material.side}`, make: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: material.side }) };
  const [r, k] = [material.roughness, material.metalness].map((v) => Math.round(v * 20) / 20);
  const name = k >= 0.5 ? 'metal' : r >= 0.85 ? 'cloth' : 'paint';
  const key = `${name}|${r}|${k}|${material.flatShading}|${material.side}`;
  return { key, make: () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: k, flatShading: material.flatShading, side: material.side }) };
}
function merge(zone, statics) {
  const groups = new Map();
  for (const heap of [...zone.children]) {
    const g = heap.geometry;
    const m = heap.material;
    if (!heap.isMesh || !statics.has(m) || g.index || heap.position.lengthSq() !== 0 || heap.quaternion.w !== 1 || heap.scale.x !== 1 || heap.scale.y !== 1 || heap.scale.z !== 1) continue;
    if (Object.keys(g.attributes).sort().join() !== 'normal,position,uv') continue;
    if (m.map || m.envMap || m.transparent || m.alphaTest || (m.isMeshStandardMaterial && m.emissive.getHex() !== 0) || !(m.isMeshStandardMaterial || m.isMeshBasicMaterial)) continue;
    const { key, make } = kindOf(m);
    if (!groups.has(key)) groups.set(key, { make, heaps: [] });
    groups.get(key).heaps.push(heap);
  }
  for (const [key, { make, heaps }] of groups) {
    if (heaps.length < 2) continue;
    const count = heaps.reduce((sum, heap) => sum + heap.geometry.attributes.position.count, 0);
    const joined = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: new Float32Array(count * 3) };
    let at = 0;
    for (const heap of heaps) {
      const g = heap.geometry;
      const n = g.attributes.position.count;
      joined.position.set(g.attributes.position.array, at * 3);
      joined.normal.set(g.attributes.normal.array, at * 3);
      joined.uv.set(g.attributes.uv.array, at * 2);
      const { r, g: green, b } = heap.material.color;
      for (let i = 0; i < n; i += 1) joined.color.set([r, green, b], (at + i) * 3);
      at += n;
      g.dispose();
      zone.remove(heap);
    }
    const geometry = new THREE.BufferGeometry();
    for (const [name, array] of Object.entries(joined)) geometry.setAttribute(name, new THREE.BufferAttribute(array, name === 'uv' ? 2 : 3));
    geometry.computeBoundingSphere();
    if (!KINDS.has(key)) KINDS.set(key, make());
    const made = new THREE.Mesh(geometry, KINDS.get(key));
    made.name = `naboo-${zone.userData.zone}-${key.split('|').slice(0, 3).join('-')}`;
    zone.add(made);
  }
}

// The soft fill the rooms throw back on themselves, so no face of them, ceilings and coves least
// of all, falls black: one sky light over the whole inside, never added or taken away (a light
// coming or going would make the renderer build every room's shaders again, a stall of seconds),
// only brightened and tinted for the room the owner is in and dimmed to nothing elsewhere. Each is
// the light the film's frames show (design.md, "Lighting"): the hold, the passage, the corridor
// and the bay dim and cool, their grey-white bulkheads lit by their own lamps over a dark slate
// floor; the throne room warm cream, the brightest aboard; the cockpit low and red, so the white
// consoles take the red and the jump's wash through the panes still reads.
const FILL = {
  hold: { power: 0.6, sky: '#E6E8EC', ground: '#3A3D42' },
  passage: { power: 0.45, sky: '#DDE0E6', ground: '#34373C' },
  corridor: { power: 0.45, sky: '#DDE0E6', ground: '#34373C' },
  storage: { power: 0.55, sky: '#E2E4E8', ground: '#3A3D42' },
  throne: { power: 0.72, sky: '#FFF1DC', ground: '#9A958C' },
  cockpit: { power: 0.31, sky: '#E6DADF', ground: '#383039' },
};
const FILL_RATE = 2.5;                              // how fast it follows the owner from room to room, per second
const fill = { light: null, t: 0 };
function fillFor(t, zone) {
  const { light } = fill;
  if (!light) return;
  const step = Math.min(1, Math.max(0, t - fill.t) * FILL_RATE);
  fill.t = t;
  const want = FILL[zone];
  light.intensity += ((want?.power ?? 0) - light.intensity) * step;
  if (!want) return;
  light.color.lerp(want.colors[0], step);
  light.groundColor.lerp(want.colors[1], step);
}
for (const want of Object.values(FILL)) want.colors = [new THREE.Color(want.sky), new THREE.Color(want.ground)];

// Every room's shaders made, and its pictures sent to the graphics card, as the owner first steps
// inside, not each room's the first time it comes into view (the throne room through its doors,
// the cockpit at the top of the lift), which stopped the frame for a second or more each time. A
// speck that draws nothing hands over the renderer and the eye the first time the inside is drawn
// to the screen; the next frame has the renderer make the programs of everything inside, every
// zone, out of sight or not, with the inside's own lights, in the background where the browser
// can (compileAsync), and send up every picture painted on it, and the speck goes. A light coming
// or going would make them again, which is why the fill above never does. The hangar, as the
// windscreen shows it, is made then too: the windscreen draws it into a picture of its own
// (outside.js, createWindows), which has the renderer make it again without the screen's tone
// mapping; and every shape in it, the ones never yet in view among them, is sent up to the card a
// few dozen a frame once that is done, drawn by a stand-in into a picture of one pixel. The
// first time the cockpit came into view at the top of the lift, both stopped the frame for a
// second or more.
const warm = { speck: null, scene: null, eye: null, renderer: null, shapes: null, stand: null, target: null };
const SHAPES = 40;                                  // shapes sent up a frame
const PLAIN = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false });
function speck(scene) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
  const made = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  made.name = 'naboo-warm';
  made.frustumCulled = false;
  made.onAfterRender = (renderer, _, camera) => {
    if (warm.renderer || renderer.getRenderTarget()) return;
    Object.assign(warm, { renderer, eye: camera });
  };
  scene.add(made);
  Object.assign(warm, { speck: made, scene, eye: null, renderer: null, shapes: null });
}
// The scene the hull stands in: the hangar, or wherever the ship is.
function rootOf(parts) {
  for (const value of Object.values(parts ?? {})) {
    for (const item of [value].flat()) {
      let object = item?.isObject3D ? item : Object.values(item ?? {}).find((v) => v?.isObject3D);
      while (object?.parent) object = object.parent;
      if (object?.isScene) return object;
    }
  }
  return null;
}
// Draw the next few shapes of the hangar into the one-pixel picture, each on a stand-in sharing
// its shape, so the renderer sends the shape up and the hangar itself is left as it is. A shape
// whose owner has left the hangar since (a ship gone from its berth) is passed over, so nothing
// thrown away is sent up again.
function sendShapes() {
  const { shapes, stand, target, renderer, eye, hangar } = warm;
  if (!shapes) return;
  for (const [object, geometry] of shapes.splice(0, SHAPES)) {
    let root = object;
    while (root.parent) root = root.parent;
    if (root !== hangar || object.geometry !== geometry) continue;
    const proxy = new THREE.Mesh(geometry, PLAIN);
    proxy.frustumCulled = false;
    stand.add(proxy);
  }
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  renderer.render(stand, eye);
  renderer.setRenderTarget(was);
  stand.clear();
  if (shapes.length) return;
  warm.shapes = null;
  target.dispose();
}
function warmUp(parts) {
  sendShapes();
  const { speck: made, renderer, scene, eye } = warm;
  if (!made || !renderer) return;
  warm.speck = null;
  made.removeFromParent();
  made.geometry.dispose();
  made.material.dispose();
  renderer.compileAsync(scene, eye).catch(() => {});
  const hangar = rootOf(parts);
  const pictures = new Set();
  for (const root of [scene, hangar ?? scene]) {
    root.traverse((object) => {
      for (const material of [object.material ?? []].flat()) for (const value of Object.values(material)) if (value?.isTexture && !value.isRenderTargetTexture) pictures.add(value);
    });
  }
  for (const picture of pictures) renderer.initTexture?.(picture);
  // The windscreen's own picture, made at the size of the screen now rather than when the
  // windscreen first comes into view (outside.js sizes it on first use).
  let pane = null;
  scene.traverse((object) => {
    if (object.userData.outside === 'window') pane ??= object;
  });
  const live = pane?.material?.uniforms?.map?.value?.renderTarget;
  if (live) {
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const [w, h] = [Math.max(4, Math.round(size.x)), Math.max(4, Math.round(size.y))];
    if (live.width !== w || live.height !== h) live.setSize(w, h);
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(live);
    renderer.clear();
    renderer.setRenderTarget(was);
  }
  if (!hangar || hangar === scene) return;
  const shapes = new Map();
  hangar.traverseVisible((object) => {
    if ((object.isMesh || object.isLine || object.isPoints) && !object.isInstancedMesh && !object.geometry?.morphAttributes?.position && !shapes.has(object.geometry)) shapes.set(object.geometry, object);
  });
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target);
  const compiled = renderer.compileAsync(hangar, eye);
  renderer.setRenderTarget(was);
  compiled.catch(() => {}).finally(() => {
    if (warm.scene !== scene) {
      target.dispose();
      return;
    }
    Object.assign(warm, { shapes: [...shapes].map(([geometry, object]) => [object, geometry]), stand: new THREE.Scene(), target, hangar });
  });
}

export default {
  id: 'naboo',
  name: 'Naboo Royal Starship',
  role: 'J-type 327 Nubian',
  after: 'the Naboo royal starship (Star Wars)',
  accent: '#C9D6E6',
  paint: HULL_PAINT,
  build,
  // Where the pilot sits in the hull, for the view from the cockpit before anyone is inside.
  hullSeat: SEAT,
  seat: { eye: HELM.eye, look: HELM.look, light: SEAT.light },
  cockpit: ramp.cockpit,
  interior: {
    build(scene, m) {
      const parts = inside.inside(scene, m);
      const statics = new Set([...Object.values(surfaces()), ...Object.values(fabric())]);
      for (const zone of scene.children) if (zone.userData.zone) merge(zone, statics);
      fill.light = new THREE.HemisphereLight(FILL.hold.sky, FILL.hold.ground, 0);
      fill.light.name = 'naboo-fill';
      scene.add(fill.light);
      speck(scene);
      return parts;
    },
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    doors: (ajar, parts) => ramp.doors(ajar, parts),
    helm: { at: HELM.eye },
    door: { at: THRESHOLD.room },
    // The hull stays on show in what the doorway shows: the ramp's tread and its rams down to the
    // deck. The windscreen shows space alone, the cockpit's own frame and dash round it.
    keepHull: true,
    hullInView: false,
    reveal: false,
    monitor: { at: HELM.eye, reach: 6 },
    flight: { view: 'windows', create, burn: exteriorBurn, watchBurn: 'stern', stretch: false, burst: false },
  },
  // The inside's own motion, and the engines: at rest on the berth, idling lower with the ramp
  // down, burning full as the ship flies.
  idle(t, parts, fittings, inner, drive = {}) {
    inside.idle(t, inner, drive);
    const platform = inner?.corridor.movement.platform;
    if (parts?.serviceLift && platform) {
      parts.serviceLift.position.y = toShip(platform.position.toArray())[1];
    }
    fillFor(t, drive.zone);
    warmUp(parts);
    engines(parts, drive);
  },
};
