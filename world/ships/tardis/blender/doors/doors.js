// The two doors at the corridors' ends, the wardrobe's pair and the zero room's, given real leaves in
// place of their first flat ones: the wardrobe's of dark planks with round brass push bars and ringed
// lights, the zero room's of copper sheet pressed into rimmed dishes, faint lilac light between them.
// Each keeps its own groups, so the rooms move them as before. Their surfaces are baked in
// blender/hall/hall.py; at the lowest graphics level their surfaces and lights stay as they were.
import { THREE, std, canvasTex } from '../../../../../storyboard/rig.js';
import { merge } from '../../kit.js';
import { WARDROBE, HALLS } from '../../plan.js';
import { plain } from '../../worn.js';
import { skinned, bare } from '../hall/relief.js';
import { glowing, tintAt, lampLit, pushBar, pressed, DOOR_TILE } from '../../areas/corridors.js';

const COPPER_TILE = [0.8, 0.8];                     // metres the copper's surface covers (hall.py PRESSED)

// A lipped ring `r` round, standing `proud` off a face looking along +z.
function lip(r, proud) {
  const profile = [[r, 0], [r * 0.97, proud * 0.75], [r * 0.88, proud], [r * 0.78, proud * 0.85], [r * 0.72, proud * 0.2]];
  return new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), 18).rotateX(Math.PI / 2);
}

// The wardrobe's leaves: each hinge carries its slab, two brass bands and a light on either face.
function wardrobe(zone) {
  const hinges = new Set();
  zone?.traverse((o) => { if (o.isMesh && o.geometry.type === 'CircleGeometry' && o.material.color?.getHexString() === 'e8a858') hinges.add(o.parent); });
  const [x, z] = HALLS.west.at(-1);
  const planks = bare ? null : glowing(skinned(std('#8A8078', { rough: 0.5, metal: 0.05 }), 'door'));
  for (const hinge of hinges) {
    const of = (type) => hinge.children.filter((o) => o.geometry?.type === type);
    const [[slab], bands, eyes] = [of('ExtrudeGeometry'), of('BoxGeometry'), of('CircleGeometry')];
    if (!slab || !bands.length || !eyes.length) continue;
    if (planks) {
      lampLit(slab.geometry, tintAt(x, z), DOOR_TILE, new THREE.Color('#FFB870').multiplyScalar(0.55));
      slab.material = planks;
    }
    const at = eyes[0].position;
    const front = [...bands.flatMap((band) => pushBar(WARDROBE.door * 0.39, 0, band.position.y, 0.024)), lip(0.13, 0.03).translate(0, at.y, 0.024)];
    const both = [...front.map((g) => g.clone().rotateY(Math.PI)), ...front].map((g) => g.translate(at.x, 0, 0));
    for (const band of bands) hinge.remove(band);
    merge(hinge, both, bands[0].material);
    if (!plain) for (const eye of eyes) eye.material = pressed('#F0A850');
  }
}

// The lilac lights between the zero room's dishes, soft, laid over its copper.
function lilacs() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    pen.globalCompositeOperation = 'lighter';
    for (const [cx, cy] of [[0.5, 0], [0, 0.5], [1, 0.5], [0.5, 1]]) {
      const g = pen.createRadialGradient(cx * w, cy * h, 0, cx * w, cy * h, w * 0.2);
      g.addColorStop(0, 'rgba(150,104,190,0.55)');
      g.addColorStop(0.45, 'rgba(120,80,160,0.2)');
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
  const tint = tintAt(x, z).lerp(new THREE.Color('#FFD8B0'), 0.5);
  const copper = glowing(skinned(std('#B8B0A8', { rough: 0.36, metal: 0.25 }), 'copper'));
  const lilac = lilacs();
  for (const leaf of leaves) {
    const slab = leaf.children.find((o) => o.geometry?.type === 'ExtrudeGeometry');
    if (!slab) continue;
    lampLit(slab.geometry, tint, COPPER_TILE);
    slab.material = copper;
    const lights = new THREE.Mesh(slab.geometry, lilac);
    lights.name = 'tardis-zero-door-lights';
    leaf.add(lights);
    // The bar where the leaves meet, round.
    for (const bar of leaf.children.filter((o) => o.geometry?.type === 'BoxGeometry')) {
      bar.geometry.dispose();
      bar.geometry = new THREE.CylinderGeometry(0.034, 0.034, 2.5, 10);
    }
  }
}

export function doors(scene) {
  wardrobe(scene.getObjectByName('zone:wardrobe'));
  zero(scene.getObjectByName('zone:zero'));
}
