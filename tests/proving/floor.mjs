// The floor probe, as the ship workflows' judges ran it: on a 10 cm grid over every floor of
// the plan the feet can reach, doorways and stair heads included, a ray straight down from
// 0.5 m over the plan's floor must meet a drawn floor within 5 cm of the plan's height. The
// grid is the chart the walk is routed over (survey.mjs), so what is probed is what is walked.
//
// A miss is named for what it is: nothing drawn under the feet, the drawn floor lower or higher
// than the plan says, or a floor that is there with something else drawn over it where the plan
// lets the feet go.
import { THREE } from '../../storyboard/rig.js';
import { roomProbe } from '../../world/ships/probe.mjs';

export const NEAR = 0.05;                           // metres the drawn floor may be off the plan's
const OVER = 0.5;                                   // metres over the plan's floor that the ray starts
const DOWN = new THREE.Vector3(0, -1, 0);
const cm = (metres) => `${Math.round(metres * 100)} cm`;

// What a ray can stand on: every mesh on show that writes depth and is not a haze or a glow.
export function solids(scene) {
  scene.updateMatrixWorld(true);
  const found = [];
  scene.traverse((child) => {
    if (!child.isMesh || !child.geometry?.attributes?.position) return;
    const materials = [].concat(child.material);
    if (materials.every((material) => !material || material.visible === false || material.depthWrite === false || (material.transparent && material.opacity < 0.5))) return;
    for (let at = child; at; at = at.parent) if (!at.visible && !at.userData.zone) return;
    if (!child.geometry.boundingSphere) child.geometry.computeBoundingSphere();
    found.push(child);
  });
  return found;
}

const named = (object) => {
  for (let at = object; at; at = at.parent) if (at.name) return at.name;
  return 'an unnamed part';
};

// `laid` is the ship as survey.mjs laid it out, before anyone was aboard.
export function probeFloor(laid) {
  const started = performance.now();
  if (!laid.plan) return { ok: false, probes: 0, gaps: 0, areas: [], findings: ['the ship has no floor plan to probe'], ms: 0 };
  const { scene, floors, interior, craft, built } = laid;
  // The doors open, as the plan is walked with them open: a ramp's floor is where it lies when down.
  try {
    interior.doors?.(1, craft.userData.parts, built);
  } catch {
    // a ship whose doors cannot be swung says so in check.mjs
  }
  const cast = roomProbe(solids(scene));
  // Past the doorway the floor underfoot is the hull's own, seen through the open doors (a ramp,
  // a canopy's sill, the giant's hand), or the hangar's deck at the foot of a lift: the hull is
  // set where the room has it, and asked only where the room itself draws no floor.
  let hull = null;
  if (laid.map) {
    const { map } = laid;
    const place = new THREE.Group();
    place.matrixAutoUpdate = false;
    place.matrix.makeTranslation(...map.room).multiply(new THREE.Matrix4().makeScale(map.scale, map.scale, map.scale)).multiply(new THREE.Matrix4().makeRotationY(map.turn)).multiply(new THREE.Matrix4().makeTranslation(-map.ship[0], -map.ship[1], -map.ship[2]));
    const parent = craft.parent;
    place.add(craft);
    place.updateMatrixWorld(true);
    const shell = solids(place);
    hull = { cast: shell.length ? roomProbe(shell) : null, deck: (node) => Math.abs(map.toShip([node.x, node.y, node.z])[1]) <= NEAR };
    // roomProbe keeps each mesh's place as it stood, so the craft can go back where it was.
    place.remove(craft);
    parent?.add(craft);
  }
  const from = new THREE.Vector3();
  const areas = new Map(laid.plan.areas.map((area) => [area.id, { id: area.id, probes: 0, gaps: 0, kinds: {}, worst: 0, first: [], firstOf: {} }]));
  const marks = [];
  let probes = 0;
  for (const node of floors.nodes) {
    if (node.post) continue;
    const tally = areas.get(node.area);
    if (!tally) continue;
    probes += 1;
    tally.probes += 1;
    const hit = cast(from.set(node.x, node.y + OVER, node.z), DOWN, 2);
    const off = hit ? hit.point.y - node.y : null;
    if (off !== null && Math.abs(off) <= NEAR) continue;
    if (hull && (off === null || off < 0)) {
      const outer = hull.cast?.(from.set(node.x, node.y + OVER, node.z), DOWN, OVER + NEAR);
      if ((outer && Math.abs(outer.point.y - node.y) <= NEAR) || hull.deck(node)) continue;
    }
    let kind = 'hole';
    let words = 'nothing is drawn under the feet';
    if (off !== null && off < 0) {
      kind = 'low';
      words = `the drawn floor (${named(hit.object)}) is ${cm(-off)} under the plan's`;
    } else if (off !== null) {
      const under = cast(from.set(node.x, node.y + NEAR, node.z), DOWN, 2 * NEAR);
      kind = under ? 'over' : 'high';
      words = under ? `the floor is drawn, with ${named(hit.object)} drawn ${cm(off)} over it where the plan lets the feet go` : `the drawn floor (${named(hit.object)}) is ${cm(off)} over the plan's`;
    }
    tally.gaps += 1;
    tally.kinds[kind] = (tally.kinds[kind] ?? 0) + 1;
    tally.worst = Math.max(tally.worst, Math.abs(off ?? 2));
    tally.firstOf[kind] ??= `(${node.x.toFixed(1)}, ${node.y.toFixed(2)}, ${node.z.toFixed(1)}): ${words}`;
    if (tally.first.length < 6) tally.first.push(`(${node.x.toFixed(1)}, ${node.y.toFixed(2)}, ${node.z.toFixed(1)}): ${words}`);
    marks.push([node.x, node.z, kind]);
  }
  const list = [...areas.values()];
  const gaps = list.reduce((sum, area) => sum + area.gaps, 0);
  const says = { hole: 'with nothing drawn under them', low: 'where the drawn floor is lower than the plan says', high: 'where the drawn floor is higher than the plan says', over: 'with something drawn over the floor' };
  const findings = list.filter((area) => area.gaps).map((area) => `FLOOR OFF THE PLAN in ${area.id}: ${area.gaps} of ${area.probes} probes miss, ${Object.entries(area.kinds).map(([kind, count]) => `${count} ${says[kind]}`).join(', ')}; first at ${area.first[0]}`);
  return { ok: gaps === 0, probes, gaps, areas: list, marks, findings, ms: Math.round(performance.now() - started) };
}
