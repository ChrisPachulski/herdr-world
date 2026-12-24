// The two doors at the corridors' ends, the wardrobe's pair and the zero room's, given real leaves in
// place of their first flat ones: the wardrobe's of dark planks with round brass bars and ringed
// lights, the zero room's of copper sheet pressed into rimmed dishes, faint lilac light between them.
// Each keeps its own groups, so the rooms move them as before. Their surfaces are baked in
// blender/hall/hall.py; at the lowest graphics level their surfaces and lights stay as they were.
import { THREE, std, canvasTex } from '../../../../../storyboard/rig.js';
import { merge } from '../../kit.js';
import { WARDROBE, HALLS } from '../../plan.js';
import { plain } from '../../worn.js';
import { skinned, bare } from '../hall/relief.js';
import { glowing, tintAt, lampLit, pressed, DOOR_TILE } from '../../areas/corridors.js';

const COPPER_TILE = [0.8, 0.8];                     // metres the copper's surface covers (hall.py PRESSED)

// The wardrobe's leaves: each hinge carries its slab, two brass bands and a light on either face. Its
// room is within a few triangles of its budget, so each bar is a bare half round and each ring is drawn.
function wardrobe(zone) {
  const hinges = new Set();
  zone?.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.color?.getHexString() === 'e8a858') hinges.add(o.parent); });
  const [x, z] = HALLS.west.at(-1);
  const planks = bare ? null : glowing(skinned(std('#6A6660', { rough: 0.5, metal: 0.05 }), 'door'));
  for (const hinge of hinges) {
    const of = (type) => hinge.children.filter((o) => o.geometry?.type === type);
    const [[slab], bands, eyes] = [of('ExtrudeGeometry'), of('BoxGeometry'), of('CircleGeometry')];
    if (!slab || !bands.length || !eyes.length) continue;
    if (planks) {
      lampLit(slab.geometry, tintAt(x, z), DOOR_TILE, new THREE.Color('#FFB870').multiplyScalar(0.55));
      slab.material = planks;
    }
    const bars = bands.flatMap((band) => [0, Math.PI].map((turn) => new THREE.CylinderGeometry(0.026, 0.026, WARDROBE.door * 0.39, 3, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).translate(0, 0, 0.024).rotateY(turn).translate(band.position.x, band.position.y, 0)));
    for (const band of bands) hinge.remove(band);
    merge(hinge, bars, bands[0].material);
    if (plain) continue;
    for (const eye of eyes) {
      eye.material = pressed('#F0A850', true);
      eye.scale.setScalar(1.45);
    }
  }
}

// The lilac lights between the zero room's dishes, soft, laid over its copper.
function lilacs() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'lighter';
    for (const [cx, cy] of [[0.5, 0], [0, 0.5], [1, 0.5], [0.5, 1]]) {
      const g = pen.createRadialGradient(cx * w, cy * h, 0, cx * w, cy * h, w * 0.24);
      g.addColorStop(0, 'rgba(84,92,196,0.55)');
      g.addColorStop(0.5, 'rgba(70,74,160,0.2)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

// The zero room's leaves: groups whose userData.k says which side they slide to.
function zero(zone) {
  const leaves = [];
  zone?.traverse((o) => { if (o.userData?.k && o.userData.base) leaves.push(o); });
  if (bare || leaves.length !== 2) return;
  const [x, z] = HALLS.south.at(-1);
  const tint = new THREE.Color('#FFEAD4').multiplyScalar(1.2);
  const copper = glowing(skinned(std('#8E8680', { rough: 0.45, metal: 0.2 }), 'copper'));
  const lilac = lilacs();
  const [low, high] = [[0, 1.12], [1.58, 2.5]].map(([a, b]) => new THREE.CylinderGeometry(0.034, 0.034, b - a, 10).translate(0, (a + b) / 2 - 1.25, 0).toNonIndexed());
  const bars = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) bars.setAttribute(name, new THREE.Float32BufferAttribute([...low.attributes[name].array, ...high.attributes[name].array], size));
  for (const leaf of leaves) {
    const slab = leaf.children.find((o) => o.geometry?.type === 'ExtrudeGeometry');
    if (!slab) continue;
    lampLit(slab.geometry, tint, COPPER_TILE);
    slab.material = copper;
    const lights = new THREE.Mesh(slab.geometry, lilac);
    lights.name = 'tardis-zero-door-lights';
    leaf.add(lights);
    // The bar where the leaves meet, round, and parted by the seal it runs into.
    for (const bar of leaf.children.filter((o) => o.geometry?.type === 'BoxGeometry')) {
      bar.geometry.dispose();
      bar.geometry = bars.clone();
    }
  }
}

export function doors(scene) {
  wardrobe(scene.getObjectByName('zone:wardrobe'));
  zero(scene.getObjectByName('zone:zero'));
}
