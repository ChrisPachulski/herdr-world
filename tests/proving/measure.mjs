// What can be measured of a ship with no page, as one line of JSON: its bounds against
// world/ships/sizes.json, its model's bytes and triangles, its floors (floor.mjs), its way in, and
// every room walked to over the plan (dry.mjs). still.mjs runs it, a process for each ship, so one
// that throws or hangs spoils no other's.
//
//   node tests/proving/measure.mjs <ship>
import { readFileSync, existsSync } from 'node:fs';

// The ships' lettering is drawn on a canvas. Here a canvas that draws nothing stands in, as in check.mjs.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { THREE } = await import('../../storyboard/rig.js');
const { SHIPS, buildShip } = await import('../../world/ships/index.js');
const { hullMap } = await import('../../world/floorplan.js');
const { shipFloor } = await import('./floor.mjs');
const { dryWalk } = await import('./dry.mjs');

const ships = new URL('../../world/ships/', import.meta.url);
const cm = (value) => Math.round(value * 100) / 100;

// As world/ships/sizes.mjs measures it.
function bounds(craft) {
  craft.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(craft);
  return { fore: cm(box.max.z), aft: cm(-box.min.z), half: cm(Math.max(-box.min.x, box.max.x)), tall: cm(box.max.y), below: cm(Math.max(0, -box.min.y)) };
}

// The model's size as it is sent, and its triangles as its own JSON counts them; null for a hull built in code.
export function model(bytes) {
  const { json } = { json: JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString('utf8')) };
  const drawn = new Map(json.meshes?.map((mesh, i) => [i, mesh.primitives.reduce((sum, part) => sum + json.accessors[part.indices ?? part.attributes.POSITION].count / 3, 0)]));
  return { bytes: bytes.length, triangles: Math.round((json.nodes ?? []).reduce((sum, node) => sum + (drawn.get(node.mesh) ?? 0), 0)) };
}

// Where everything of the hull and the room stands, to tell whether the doors move any of it.
function stance(roots) {
  const lines = [];
  for (const root of roots) {
    root.updateMatrixWorld(true);
    root.traverse((object) => lines.push(`${object.visible} ${object.matrixWorld.elements.map((v) => v.toFixed(3)).join()} ${object.morphTargetInfluences?.join() ?? ''} ${object.geometry?.attributes.position?.version ?? ''}`));
  }
  return lines;
}

// What of the hull still stands in the doorway with the doors wide: rays straight through it, at
// the shin, the chest and the eye, from half a metre outside to half a metre in.
function inTheWay(plan, hull) {
  const { threshold } = plan;
  const map = hullMap(plan);
  const out = threshold.out ?? 0;
  const caster = new THREE.Raycaster();
  const solid = [];
  hull.updateMatrixWorld(true);
  hull.traverse((object) => {
    let shown = true;
    for (let up = object; up; up = up.parent) shown &&= up.visible;
    if (object.isMesh && shown && ![object.material].flat().every((m) => m.transparent || m.blending === THREE.AdditiveBlending)) solid.push(object);
  });
  const hits = [];
  for (const high of [0.5, 1.15, 1.6]) {
    const [x, y, z] = [threshold.ship[0], threshold.ship[1] + high / map.scale, threshold.ship[2]];
    const from = new THREE.Vector3(x + 0.5 * Math.sin(out), y, z + 0.5 * Math.cos(out));
    caster.set(from, new THREE.Vector3(-Math.sin(out), 0, -Math.cos(out)));
    caster.far = 1;
    const hit = caster.intersectObjects(solid, false)[0];
    if (hit) hits.push({ high, name: hit.object.name || hit.object.parent?.name || 'unnamed', in: +(hit.distance - 0.5).toFixed(2) });
  }
  return hits;
}

export async function measure(id) {
  const spec = SHIPS.find((ship) => ship.id === id);
  if (!spec) throw new Error(`no ship ${id}`);
  const file = new URL(`${id}/hull.glb`, ships);
  const got = { id, name: spec.name, entry: spec.interior.entry, bounds: bounds(buildShip(id)), kept: JSON.parse(readFileSync(new URL('sizes.json', ships)))[id] ?? null, model: existsSync(file) ? model(readFileSync(file)) : null };
  const { hull, parts, paint } = buildShip(id).userData;
  const room = new THREE.Scene();
  const made = spec.interior.build(room, paint) ?? {};
  await room.userData.ready;
  const built = made.parts ?? made;
  const plan = room.userData.floorplan ?? spec.interior.plan;
  if (spec.interior.entry === 'walk') {
    spec.interior.doors(0, parts, built);
    const shut = stance([hull, room]);
    for (const p of [0.25, 0.5, 0.75, 1]) spec.interior.doors(p, parts, built);
    const wide = stance([hull, room]);
    got.doors = { moved: wide.filter((line, i) => line !== shut[i]).length, inTheWay: inTheWay(plan, hull) };
  }
  got.floor = shipFloor(THREE, spec, { hull, parts, room, built });
  got.dry = await dryWalk(THREE, spec, { room, built, parts });
  return got;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  console.log(JSON.stringify(await measure(process.argv[2])));
  process.exit(0);
}
