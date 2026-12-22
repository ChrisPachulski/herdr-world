// One ship laid out for the proving ground, before anyone is aboard: its hull built as the
// stable builds it, its rooms built as the cabin builds them, the plan the feet walk, the
// controls, and a chart of every floor (routes.mjs) with the lifts and ladders between them.
//
// It is taken first, in a process where no frame has yet run. A plan is written with its inner
// doors open, and the file that builds a door shuts it on its first frame aboard and opens it as
// the feet come up (planetexpress/plan.js, DOOR_BLOCKS): charted afterwards, every room behind a
// sliding door would look cut off.
import '../../world/cabinkit.mjs';                 // the page that does nothing, which the ships' canvases need
import { THREE } from '../../storyboard/rig.js';
import { SHIPS, buildShip } from '../../world/ships/index.js';
import { standAt, walkStep, porchAt, hullMap, doorwayOf, onStorey, walkedHalf, boardingSpot } from '../../world/floorplan.js';
import { chart } from './routes.mjs';

export const REACH = 3.4;                           // metres a control is worked from (HAND in world/cabin.js; the reach world/ships/check.mjs gives a lift)
export const RUNUP = [1.2, 0.8, 0.5, 0.3];          // hull metres before the doors that a walk through them starts from: the first with a floor that runs straight on to them

// The middle of what a named part draws, in the room's coordinates.
export function middleOf(scene, part) {
  const object = scene.getObjectByName(part);
  if (!object) return null;
  scene.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
  return Number.isFinite(sphere.center.x) && sphere.radius >= 0 ? sphere.center : object.getWorldPosition(new THREE.Vector3());
}

export async function survey(id) {
  const spec = SHIPS.find((ship) => ship.id === id);
  if (!spec) throw new Error(`no such ship: ${id}`);
  const craft = buildShip(id);
  const interior = spec.interior ?? null;
  if (!interior?.plan || typeof interior.build !== 'function') return { spec, craft, interior, plan: null };
  const scene = new THREE.Scene();
  const built = interior.build(scene, craft.userData.paint) ?? {};
  await scene.userData.ready;
  const plan = scene.userData.floorplan ?? interior.plan;
  const controls = scene.userData.controls ?? interior.controls ?? [];
  const walked = interior.entry === 'walk';
  const map = plan.threshold || plan.hull ? hullMap(plan) : null;
  const threshold = walked ? plan.threshold ?? null : null;
  const outRoom = threshold ? (threshold.out ?? 0) + map.turn : 0;

  // The doorway's own opening, seen from the room: a walk about the rooms keeps out of it, since
  // feet set down past its plane are on the porch.
  const mouth = (x, z, y) => {
    if (!threshold) return false;
    const d = doorwayOf(threshold.room, outRoom, x, z);
    return d.out > -0.03 && Math.abs(d.across) < walkedHalf(threshold) * map.scale + 0.03 && onStorey(threshold, y, map.scale);
  };
  const stand = (x, z, y) => standAt(plan, x, z, y, true);
  // Whether the page's own step (walkStep) takes feet straight from a grid point to (x, z).
  const stride = (from, x, z) => {
    const step = walkStep({ x: from.x, y: from.y, z: from.z }, x - from.x, z - from.z, (px, pz) => standAt(plan, px, pz, from.y, true), plan);
    return step && Math.hypot(step.x - x, step.z - z) < 1e-9 ? stand(x, z, from.y) : null;
  };
  const carries = controls.filter((control) => control.act === 'go' && Array.isArray(control.to?.at) && (!control.phase || control.phase === 'docked')).map((control) => {
    const at = middleOf(scene, control.part);
    return { at: at ? at.toArray() : control.to.at, reach: REACH, to: control.to.at, control };
  });
  const links = [...(plan.links ?? []).map((link) => ({ ...link, control: null })), ...carries];
  const seeds = plan.areas.map((area) => ({ at: area.spawn.at, name: area.id }));
  const floors = chart(stand, seeds, { links, shun: mouth, stride });
  // Where the walk goes to stand in each area: its spawn, or for a spawn in the doorway's own
  // opening (the Wasp's cockpit is entered at its sill) the charted floor of the area nearest it.
  const spawnOf = new Map(plan.areas.map((area, i) => {
    const post = floors.posts[i];
    if (!post?.shun) return [area.id, post];
    const [x, , z] = area.spawn.at;
    const near = floors.nodes.filter((node) => !node.post && !node.shun && node.area === area.id).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
    if (near) near.name = area.id;
    return [area.id, near ?? post];
  }));

  // The way out through the doors: the charted floor just inside the doorway's plane, as near
  // its middle as any, from which a step across lands on the porch's floor (the Kestrel's doorway
  // is crossed from its sill, over a metre above its cockpit's floor); and a place further in
  // to walk up to the doors from, where the floor runs straight on to it.
  let exit = null;
  let before = null;
  if (threshold && plan.porch) {
    const side = plan.sideEntry;
    const lands = (node) => {
      const d = doorwayOf(threshold.room, outRoom, node.x, node.z);
      const past = 0.02 - d.out;
      const [x, y, z] = map.toShip([node.x + past * Math.sin(outRoom), node.y, node.z + past * Math.cos(outRoom)]);
      return !!porchAt(plan, x, z, y, true, 1, plan.porch.body ? undefined : side?.floor(x, z, 1));
    };
    const inside = floors.nodes.filter((node) => {
      if (node.post || node.shun) return false;
      const d = doorwayOf(threshold.room, outRoom, node.x, node.z);
      return d.out <= -0.03 && d.out > -0.3 && Math.abs(d.across) < walkedHalf(threshold) * map.scale - 0.05 && onStorey(threshold, node.y, map.scale) && lands(node);
    });
    // Of those, the middle of the widest run across the doorway: the floor inside is often
    // narrower than the opening (the Manta's is half of it), and feet at the run's end slide off it.
    const across = (node) => doorwayOf(threshold.room, outRoom, node.x, node.z).across;
    const nearest = Math.max(...inside.map((node) => doorwayOf(threshold.room, outRoom, node.x, node.z).out));
    const row = inside.filter((node) => doorwayOf(threshold.room, outRoom, node.x, node.z).out > nearest - 0.06).sort((p, q) => across(p) - across(q));
    let run = [];
    let best = [];
    for (const node of row) {
      if (run.length && (across(node) - across(run[run.length - 1]) > 0.15 || Math.abs(node.y - run[run.length - 1].y) > 0.02)) run = [];
      run.push(node);
      if (run.length > best.length) best = run;
    }
    exit = best[Math.floor((best.length - 1) / 2)] ?? null;
    if (exit) {
      for (const far of RUNUP) {
        const d = far * map.scale;
        const post = floors.post([exit.x - d * Math.sin(outRoom), exit.y, exit.z - d * Math.cos(outRoom)]);
        if (post && !post.shun && Math.abs(post.y - exit.y) < 0.02 && floors.line(post, exit)) {
          before = post;
          break;
        }
      }
    }
    before ??= exit ?? floors.post(boardingSpot(plan, map).at);
  }
  const pad = interior.entry === 'beam' && plan.pads ? floors.post(plan.pads.room.at) : null;
  return { spec, craft, interior, scene, built, plan, controls, walked, map, threshold, outRoom, floors, spawnOf, exit, before, pad, stand };
}
