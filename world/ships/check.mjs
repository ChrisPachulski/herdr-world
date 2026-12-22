// Checks that a ship keeps the contract in contract.md. It builds the ship without a
// browser, runs its boarding scene from start to finish, and looks out from its seat.
//
//   node world/ships/check.mjs <id> [<id> ...]     one or more ships
//   node world/ships/check.mjs                     every ship
//
// Each line is PASS, WARNING or FAIL. The run ends with status 1 if any line is FAIL.
import path from 'node:path';
import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const here = path.dirname(fileURLToPath(import.meta.url));
const { THREE } = await import('../../storyboard/rig.js');
const { SHIPS, buildShip, stanceOf, setGear, takeGround } = await import('./index.js');
const { stockSeat } = await import('./stock.js');
const { lowPoints } = await import('./lowest.mjs');
const { standAt, reachable, seenFrom, zoneOf, doorwayOf, hullMap, within: inside, STROLL } = await import('../floorplan.js');
const { doorStrides, FRAMES } = await import('./doorways.mjs');

// glb is the hull's limit when it is read from <id>/hull.glb, hull when it is built in code.
const LIMIT = { half: 11, fore: 14, aft: -12.5, tall: 20, hull: 12000, glb: 45000, cockpit: 10000, room: 90000 };
const STEP = 1 / 30;
const FEEL = { pace: 3, surge: 4, swing: 70, dark: 1 };  // comfort limits for a boarding scene; see contract.md
const ACTS = ['depart', 'home', 'sessions', 'reply', 'scanner', 'doors', 'beam', 'sit', 'go'];  // what a control in a room may do; see contract.md
const POOL = 10;                                    // lamps that light a room at once (world/cabin.js)

// `seen` leaves out whatever is not on show. An instanced mesh draws its geometry once for each
// of the copies it draws (its count), so its triangles are counted that many times.
export function measure(root, seen = false) {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3();
  let triangles = 0;
  let meshes = 0;
  let broken = 0;
  const hidden = (object) => {
    for (let at = object; at && at !== root.parent; at = at.parent) if (!at.visible) return true;
    return false;
  };
  root.traverse((child) => {
    if (!child.isMesh || (seen && hidden(child))) return;
    meshes += 1;
    const points = child.geometry.attributes.position;
    const copies = child.isInstancedMesh ? child.count : 1;
    triangles += (copies * (child.geometry.index ? child.geometry.index.count : points.count)) / 3;
    for (let i = 0; i < points.count * 3; i += 1) if (!Number.isFinite(points.array[i])) broken += 1;
    bounds.expandByObject(child);
  });
  return { bounds, triangles: Math.round(triangles), meshes, broken };
}

// What a ship's files may import besides their own folder.
const SHARED = ['storyboard/rig.js', 'storyboard/shipkit.js', 'storyboard/looks/kit.js', 'world/ships/stock.js', 'world/floorplan.js', 'world/hyperdrive.js', 'world/ships/glb.js', 'world/ships/hullglb.js', 'world/ships/fixed.js'].map((file) => path.join(here, '..', '..', file));

// The ship's file and every script in its folder, if it has one.
async function sourcesOf(id) {
  const files = [path.join(here, `${id}.js`)];
  const walk = async (folder) => {
    let entries = [];
    try {
      entries = await readdir(folder, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const at = path.join(folder, entry.name);
      if (entry.isDirectory()) await walk(at);
      else if (entry.name.endsWith('.js')) files.push(at);
    }
  };
  await walk(path.join(here, id));
  return files;
}

const finite = (list) => Array.isArray(list) && list.length === 3 && list.every((value) => Number.isFinite(value));
const span = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// A room with a floor plan: the plan holds together, every area can be walked to from the
// doors, each part of the room keeps to its triangle budget, each zone to its area's and to
// its lights, and every control names a part that is there.
function planned(room, within, built, need, say) {
  const plan = room.plan;
  const ids = new Set(plan.areas.map((area) => area.id));
  need(plan.areas.length > 0 && ids.size === plan.areas.length, 'the plan has areas, each with its own id');
  need(plan.climb > 0 && plan.climb <= 0.6, `the plan's climb is a step, above 0 and at most 0.6 m (it is ${plan.climb})`);
  for (const area of plan.areas) {
    need(area.shapes?.length > 0, `area ${area.id} has a floor`);
    need(finite(area.spawn?.at) && Number.isFinite(area.spawn?.facing), `area ${area.id} gives spawn.at as [x, y, z] (y the floor) and spawn.facing`);
    need(area.budget > 0 && area.lights >= 0, `area ${area.id} gives its triangle budget and its lights`);
    for (const [name, anchor] of Object.entries(area.anchors ?? {})) need(finite(anchor.at), `anchor ${area.id}.${name} is a point [x, y, z]`);
  }
  for (const doorway of plan.doorways) need(doorway.between.every((id) => ids.has(id)) && finite(doorway.at) && doorway.span?.length === 2, `doorway ${doorway.id} joins two areas of the plan at a point, with a span`);
  // Where the owner comes into the room: just inside the doors, 0.6 m in from the doorway, or on
  // the transporter pad.
  const beamed = room.entry === 'beam';
  let start = null;
  if (beamed) {
    start = plan.pads?.room?.at ?? null;
  } else {
    const [dx, dy, dz] = plan.threshold.room;
    const bearing = (plan.threshold.out ?? 0) + (plan.threshold.turn ?? 0);
    start = [dx - 0.6 * Math.sin(bearing), dy, dz - 0.6 * Math.cos(bearing)];
    // A doorway whose frame is set down below the floor the feet cross it on (hidden in a stand,
    // say) is come through at the height of the porch's floor at its sill.
    const [sx, , sz] = plan.threshold.ship;
    const sill = plan.porch?.floor?.(sx, sz, 1);
    if (!standAt(plan, start[0], start[2], start[1], true) && Number.isFinite(sill)) start[1] = hullMap(plan).toRoom([sx, sill, sz])[1];
  }
  const where = beamed ? 'the pad' : 'the doors';
  // A lift or a ladder carries the owner from beside its control to where it goes; so does any
  // other way the plan names that is not a floor walked with the doors open (`plan.links`).
  const links = [...(plan.links ?? []), ...(room.controls ?? []).filter((control) => control.act === 'go' && finite(control.to?.at)).map((control) => {
    const part = within.getObjectByName(control.part);
    const at = part ? part.getWorldPosition(new THREE.Vector3()).toArray() : control.to.at;
    return { at, reach: 3.4, to: control.to.at };
  })];
  if (start && need(!!standAt(plan, start[0], start[2], start[1], true), beamed ? 'the floor is there on the pad in the room' : 'the floor runs right up to the doors inside')) {
    const walked = reachable(plan, start, 0.3, links);
    const missed = plan.areas.filter((area) => !walked.reached(...area.spawn.at)).map((area) => area.id);
    need(!missed.length, `every area can be walked to from ${where} (${missed.length ? `not ${missed.join(', ')}` : `all ${plan.areas.length}`})`);
    // And back: a stair walked down but never up again traps the owner.
    const trapped = plan.areas.filter((area) => !reachable(plan, area.spawn.at, 0.3, links).reached(...start)).map((area) => area.id);
    need(!trapped.length, `${where} can be walked back to from every area (${trapped.length ? `not from ${trapped.join(', ')}` : `all ${plan.areas.length}`})`);
  }
  // Each part's triangles, as the room's build counted them.
  const spent = within.userData.spent ?? {};
  for (const [name, used] of Object.entries(spent)) {
    const most = plan.budget?.[name];
    if (most === undefined) say('WARNING', `the room's part ${name} has no line in plan.budget`);
    else need(used <= most, `the room's part ${name} has at most ${most} triangles (it has ${used})`);
  }
  // Each zone, and each zone with those through its doorways.
  const zones = new Map();
  for (const child of within.children) if (child.userData.zone) zones.set(child.userData.zone, child);
  const tally = new Map();
  for (const [zone, group] of zones) {
    let lights = 0;
    group.traverse((child) => {
      if (child.isPointLight) lights += 1;
    });
    tally.set(zone, { triangles: measure(group).triangles, lights });
  }
  for (const zone of new Set(plan.areas.map((area) => zoneOf(plan, area.id)))) {
    need(zones.has(zone), `the room builds a group for zone ${zone}`);
    const areas = plan.areas.filter((area) => zoneOf(plan, area.id) === zone);
    const most = areas.reduce((sum, area) => sum + area.budget, 0);
    const lamps = areas.reduce((sum, area) => sum + area.lights, 0);
    const got = tally.get(zone) ?? { triangles: 0, lights: 0 };
    need(got.triangles <= most, `zone ${zone} has at most ${most} triangles (it has ${got.triangles})`);
    need(got.lights <= Math.min(lamps, POOL), `zone ${zone} has at most ${Math.min(lamps, POOL)} lamps (it has ${got.lights})`);
    const seen = [...seenFrom(plan, zone, () => true, 1)].reduce((sum, id) => sum + (tally.get(id)?.triangles ?? 0), 0);
    if (plan.budget?.seen) need(seen <= plan.budget.seen, `zone ${zone} with the zones through its doorways has at most ${plan.budget.seen} triangles (it has ${seen})`);
  }
  // The controls.
  const controls = room.controls ?? [];
  const named = new Set(controls.map((control) => control.id));
  need(named.size === controls.length, 'every control has its own id');
  for (const control of controls) {
    need(typeof control.id === 'string' && typeof control.label === 'string' && control.label, `control ${control.id} has an id and a label`);
    need(!!within.getObjectByName(control.part), `control ${control.id} names a part that is in the room (${control.part})`);
    need(control.act === undefined || control.act === null || ACTS.includes(control.act), `control ${control.id} does one of ${ACTS.join(', ')}, or nothing (${control.act})`);
    need(control.move === undefined || typeof control.move === 'function', `control ${control.id} gives move(p, parts, state) or nothing`);
    if (typeof control.move === 'function') {
      try {
        for (const p of [0, 0.5, 1]) control.move(p, built, { on: true, count: 1 });
      } catch (error) {
        say('FAIL', `control ${control.id}'s move() threw: ${error.message}`);
      }
    }
  }
  for (const act of ['depart', 'home']) need(controls.some((control) => control.act === act), `a control in the room does ${act}`);
  if (beamed) need(controls.some((control) => control.act === 'beam'), 'a control in the room does beam, to go back to the hangar');
  // Seats: sat in at their eye, over a floor of the room, at a sitting height.
  for (const control of controls.filter((entry) => entry.act === 'sit')) {
    const seat = control.seat;
    if (!need(finite(seat?.eye) && finite(seat?.look) && span(seat.eye, seat.look) > 1, `seat ${control.id} gives eye and look as [x, y, z], the look well in front`)) continue;
    const under = standAt(plan, seat.eye[0], seat.eye[2], seat.eye[1] - 1.2, true);
    const high = under ? seat.eye[1] - under.y : null;
    if (!under) say('WARNING', `seat ${control.id}'s eye is over no floor of the plan`);
    else need(high >= 0.8 && high <= 1.6, `seat ${control.id}'s eye is 0.8 to 1.6 m over the floor (${high.toFixed(2)})`);
    if (seat.stand) need(!!standAt(plan, seat.stand[0], seat.stand[2], seat.stand[1], true), `seat ${control.id} stands the owner up on a floor`);
  }
  for (const control of controls.filter((entry) => entry.act === 'go')) need(finite(control.to?.at) && !!standAt(plan, control.to.at[0], control.to.at[2], control.to.at[1], true), `control ${control.id} goes to a point on a floor of the plan`);
  // A ship flown through its windows: a helm to take off from, and something to see out of.
  const flight = room.flight;
  if (flight) {
    need(['outside', 'windows'].includes(flight.view) && typeof flight.create === 'function', "interior.flight gives view 'outside' or 'windows' and create()");
    if (flight.view === 'windows') {
      need(controls.some((control) => control.act === 'sit' && control.seat?.helm), 'a ship flown through its windows has a seat at the helm (act sit, seat.helm)');
      let panes = 0;
      let screens = 0;
      within.traverse((child) => {
        if (child.isMesh && child.userData.outside === 'window') panes += 1;
        if (child.isMesh && child.userData.outside === 'screen') screens += 1;
      });
      need(panes + screens > 0, `the room has a window or a screen to see out of (${panes} windows, ${screens} screens)`);
      if (screens) need(finite(flight.screen?.at) && finite(flight.screen?.look), 'a room with screens gives flight.screen { at, look } in the hull');
      try {
        const effect = flight.create({ credits: ['one'], title: 'Somewhere', outbound: true });
        need(effect?.scene?.isScene && effect.seconds > 0 && typeof effect.frame === 'function' && typeof effect.dispose === 'function', 'the flight effect gives scene, seconds, frame(p, camera, outbound) and dispose()');
        const eye = new THREE.PerspectiveCamera();
        for (const p of [0, 0.5, 1]) effect.frame(p, eye, true);
        effect.dispose();
      } catch (error) {
        say('FAIL', `the flight effect threw: ${error.message}`);
      }
    }
  }
}

// A ship walked or beamed into: the owner is brought to stand on the porch outside it, and
// either walks through a doorway that lines up with the one in the room, or is beamed from a
// pad beside the ship to a pad in the room.
function walkEntry(spec, outside, hull, parts, need, say) {
  const room = spec.interior;
  const plan = room.plan;
  const beamed = room.entry === 'beam';
  if (!need(!!plan?.porch && (beamed ? !!plan.pads : !!plan.threshold), beamed ? "a ship beamed into (interior.entry 'beam') gives a floor plan with pads and porch" : "a ship walked into (interior.entry 'walk') gives a floor plan with threshold and porch")) return;
  const { threshold, porch } = plan;
  const box = outside.bounds;
  if (!beamed) {
    need(finite(threshold.ship) && finite(threshold.room) && threshold.half > 0.4 && threshold.high > 1.9, 'the threshold gives the doorway outside and in as [x, y, z], half its width and its height');
    need(threshold.walk === undefined || (threshold.walk > 0.25 && threshold.walk <= threshold.half), 'the part of the doorway that is walked through (threshold.walk) is no wider than the doorway and wide enough to walk');
    need(typeof room.doors === 'function', 'interior gives doors(ajar, parts, room) to swing the doors');
    if (finite(threshold.ship)) need(box.clone().expandByScalar(0.6).containsPoint(new THREE.Vector3(...threshold.ship)), `the doorway outside is on or in the hull (it is at ${threshold.ship.map((v) => v.toFixed(2)).join(', ')})`);
  } else {
    need(typeof room.beam?.frame === 'function', 'interior gives beam { seconds, cut, frame(p, state) } for the look of the beam');
  }
  need(finite(porch.stand) && finite(porch.look) && typeof porch.floor === 'function' && porch.away > 3, 'the porch gives stand, look, floor(x, z, open) and away');
  if (finite(porch.stand)) {
    const [x, y, z] = porch.stand;
    const tall = y - (porch.floor(x, z, 0) ?? 0);
    need(!box.clone().expandByScalar(0.2).containsPoint(new THREE.Vector3(x, y, z)) || !!porch.blocks, 'the owner is brought to stand outside the hull');
    need(tall >= 1.2 && tall <= 3.6 && Math.hypot(x, z) <= 34, `the owner stands at eye height, 1.2 to 3.6 m, within 34 m (${tall.toFixed(1)} m up, ${Math.hypot(x, z).toFixed(1)} m out)`);
    need(Math.hypot(x, z) < porch.away - 2, `the owner is brought to stand well inside porch.away, or they are let out at once (${Math.hypot(x, z).toFixed(1)} m out, away ${porch.away})`);
    if (!beamed) {
      const before = doorwayOf(threshold.ship, threshold.out ?? 0, x, z).out;
      if (before < 2 || before > 5) say('WARNING', `the owner is brought to stand ${before.toFixed(1)} m before the doors; about 3 m reads best`);
    }
    if (porch.blocks) need(!porch.blocks.some((block) => inside(block, x, z)), 'the owner is brought to stand clear of every block round the hull');
  }
  if (typeof room.doors === 'function') {
    try {
      for (const p of [0, 0.5, 1]) room.doors(p, parts, {});
    } catch (error) {
      say('FAIL', `interior.doors() threw: ${error.message}`);
    }
  }
  // Under a hull with no box to walk round: the way from where the owner stands to the doorway
  // keeps the eye under the hull, with the doors open.
  if (!beamed && porch.blocks && finite(porch.stand) && finite(threshold.ship)) {
    room.doors?.(1, parts, {});
    hull.updateMatrixWorld(true);
    const solid = [];
    hull.traverse((child) => {
      if (child.isMesh && child.visible) solid.push(child);
    });
    const caster = new THREE.Raycaster();
    let low = 0;
    let lowest = Infinity;
    for (let k = 0; k <= 20; k += 1) {
      const x = porch.stand[0] + ((threshold.ship[0] - porch.stand[0]) * k) / 20;
      const z = porch.stand[2] + ((threshold.ship[2] - porch.stand[2]) * k) / 20;
      const y = porch.floor(x, z, 1);
      if (y === null || y === undefined) continue;
      caster.set(new THREE.Vector3(x, y + 0.05, z), new THREE.Vector3(0, 1, 0));
      caster.far = 4;
      const hit = caster.intersectObjects(solid, false)[0];
      if (hit && hit.distance < (plan.eye ?? 1.7) + 0.02) {
        low += 1;
        lowest = Math.min(lowest, hit.distance);
      }
    }
    need(!low, `the way up to the doorway keeps the eye under the hull (${low ? `${low} places have only ${lowest.toFixed(2)} m` : 'it does'})`);
    room.doors?.(0, parts, {});
  }
  // The pads: the one outside on the porch's floor and clear of its blocks, the one inside on a
  // floor of the plan.
  if (beamed && plan.pads) {
    const { hangar, room: inner } = plan.pads;
    if (need(finite(hangar?.at) && hangar.r > 0.3 && finite(inner?.at) && inner.r > 0.3, 'pads gives hangar and room, each { at, r, facing }')) {
      need(Math.abs((porch.floor(hangar.at[0], hangar.at[2], 0) ?? -9) - hangar.at[1]) < 0.05, 'the pad outside lies on the porch floor');
      need(!(porch.blocks ?? []).some((block) => inside(block, hangar.at[0], hangar.at[2])), 'the pad outside is clear of every block');
      const on = standAt(plan, inner.at[0], inner.at[2], inner.at[1], true);
      need(!!on && Math.abs(on.y - inner.at[1]) < 0.05, 'the pad in the room lies on a floor of the plan');
    }
  }
}

// The doors of a ship walked into, and its way in at the side: with them open the owner walks out
// and in through each, and a stride of any length a frame takes goes through wherever another does.
// A floor that runs on past a doorway for less than a stride once stopped the owner at an open
// door on a slow frame; see contract.md, "Through a doorway".
function strides(room, built, walked, need, say) {
  let rows = [];
  try {
    rows = doorStrides(room, built, false, walked);
  } catch (error) {
    say('FAIL', `walking the doorways threw: ${error.message}`);
    return;
  }
  const [short, long] = [Math.min(...FRAMES), Math.max(...FRAMES)].map((seconds) => (STROLL * seconds).toFixed(3));
  for (const row of rows) {
    const doors = row.way === 'side' ? 'the way in at the side' : 'the doors';
    if (!need(row.through > 0, `the owner can walk ${row.going} through ${doors} with them open`)) continue;
    const wrong = row.first ? `${row.refused} of ${row.walks} walks were refused where another from the same place went through and ${row.stranded} left the owner where no step can be taken, first a ${row.first.stride} m stride ${row.first.across} m off the doorway's middle` : `all ${row.through} walks did`;
    need(!row.refused && !row.stranded, `a stride of any length a frame takes, ${short} to ${long} m, goes ${row.going} through ${doors} wherever another does (${wrong})`);
  }
}

async function check(spec) {
  const lines = [];
  const say = (kind, words) => lines.push(`${kind}: ${words}`);
  const need = (ok, words) => {
    if (!ok) say('FAIL', words);
    return ok;
  };
  need(typeof spec.name === 'string' && spec.name && typeof spec.role === 'string' && spec.role, 'name and role are words');
  need(typeof spec.after === 'string', "after is a string: what the ship is modelled on, or '' for an original");
  need(/^#[0-9A-Fa-f]{6}$/.test(spec.accent ?? ''), 'accent is a colour such as #D5312B');
  // A ship is its file, and the folder of the same name beside it when it has one.
  for (const file of await sourcesOf(spec.id)) {
    const source = await readFile(file, 'utf8');
    const named = path.relative(here, file);
    need(!/Math\.random|Date\.now|new Date\(/.test(source), `${named} draws nothing by chance or by the clock, so it looks the same every time`);
    need(!/\p{Extended_Pictographic}/u.test(source), `${named} holds no emoji`);
    for (const hit of source.matchAll(/from '([^']+)'/g)) {
      const target = path.resolve(path.dirname(file), hit[1]);
      const own = target.startsWith(path.join(here, spec.id) + path.sep);
      // A second version of a ship (`version`) builds on the first one's file and folder.
      const kin = !!spec.version && (target === path.join(here, `${spec.version}.js`) || target.startsWith(path.join(here, spec.version) + path.sep));
      need(SHARED.includes(target) || own || kin, `${named} imports only the rig, the ship kit, the looks kit, stock.js, floorplan.js, the shared hyperdrive, the glb readers, the rooms joined ahead of time, the ship's own folder and, for a second version, the first's (found ${hit[1]})`);
    }
  }

  // ---- the hull ----
  let craft = null;
  try {
    craft = buildShip(spec.id);
  } catch (error) {
    say('FAIL', `build() threw: ${error.message}`);
    return lines;
  }
  const { hull, parts, paint } = craft.userData;
  const outside = measure(hull);
  const { min, max } = outside.bounds;
  need(outside.meshes > 0 && !outside.broken, 'the hull has meshes and every point of them is a number');
  need(min.y > -0.3 && min.y < 0.8, `the hull stands on the deck (its lowest point is at y = ${min.y.toFixed(2)})`);
  need(Math.max(-min.x, max.x) <= LIMIT.half, `the hull is no wider than ${LIMIT.half} m either side of its middle (it reaches ${Math.max(-min.x, max.x).toFixed(1)})`);
  need(max.z <= LIMIT.fore && min.z >= LIMIT.aft, `the hull lies between z = ${LIMIT.aft} and z = ${LIMIT.fore} (it runs ${min.z.toFixed(1)} to ${max.z.toFixed(1)})`);
  need(max.y <= LIMIT.tall, `the hull is no taller than ${LIMIT.tall} m (it is ${max.y.toFixed(1)})`);
  // A hull modelled in Blender (its folder holds hull.glb) is smooth and bevelled, and may spend more.
  const most = existsSync(path.join(here, spec.id, 'hull.glb')) ? LIMIT.glb : LIMIT.hull;
  need(outside.triangles <= most, `the hull has at most ${most} triangles (it has ${outside.triangles})`);
  if (spec.after && outside.triangles < 900) say('WARNING', `the hull has only ${outside.triangles} triangles: a faithful model usually needs more shape than that`);
  const size = { min: min.toArray(), max: max.toArray() };

  // ---- what it stands on ----
  const stance = stanceOf(craft);
  if (spec.gear === 'none') {
    need(stance.gear.length === 0, "gear: 'none' says nothing folds away, yet something is marked as landing gear");
  } else {
    need(stance.gear.length + stance.ground.length > 0, "something is marked as landing gear (leg) or as ground equipment (ground), or the file says gear: 'none'");
  }
  if (stance.gear.length + stance.ground.length > 0) {
    // In flight: the gear up, the ground equipment left behind. Nothing should still hang down to the
    // deck, but the hull itself where the file says the ship stands on it beside its gear (rests).
    const rests = spec.gear === 'none' ? [] : spec.rests ?? [];
    need(Array.isArray(rests) && rests.every((rest) => Array.isArray(rest?.at) && rest.at.length === 2 && rest.at.every((value) => Number.isFinite(value))), 'rests gives shapes with at as [x, z], in the hull');
    setGear(craft, 1);
    for (const item of stance.ground) item.object.visible = false;
    const flying = measure(hull, true);
    const low = rests.length ? lowPoints(THREE, hull, rests) : null;
    setGear(craft, 0);
    takeGround(craft);
    if (!low) {
      if (flying.bounds.min.y < 0.2 && spec.gear !== 'none') say('WARNING', `with the gear up and the ground equipment left behind, something still reaches down to y = ${flying.bounds.min.y.toFixed(2)}: is a leg, a pad or a stand unmarked?`);
    } else {
      // The hull is on the deck at every rest it names, and nowhere but at them.
      rests.forEach((rest, i) => need(low.rests[i] !== null && low.rests[i] < 0.05, `the hull stands on the deck at the rest at ${rest.at.map((value) => value.toFixed(2)).join(', ')} (${low.rests[i] === null ? 'nothing of it comes within 0.2 m of the deck there' : `its lowest point there is y = ${low.rests[i].toFixed(2)}`})`));
      if (low.stray) say('WARNING', `with the gear up and the ground equipment left behind, something off the hull's rests still reaches down to y = ${low.stray.y.toFixed(2)} at ${low.stray.at.map((value) => value.toFixed(2)).join(', ')}: is a leg, a pad or a stand unmarked?`);
    }
  }

  // ---- the seat ----
  const pocket = !!spec.interior;
  if (!need(spec.seat && finite(spec.seat.eye) && finite(spec.seat.look), 'seat gives eye and look as [x, y, z]')) return lines;
  const seat = spec.seat;
  need(span(seat.eye, seat.look) > 1, 'seat.look is a point well in front of the eye, not the eye itself');
  if (!pocket && !outside.bounds.clone().expandByScalar(1.5).containsPoint(new THREE.Vector3(...seat.eye))) say('WARNING', 'the seat is outside the hull: make sure that is meant');
  if (span(seat.eye, stockSeat(size).eye) < 0.01) say('WARNING', 'the seat is where the plain one would be: place it where this ship is really flown from');

  // ---- the boarding scene, or the walk in ----
  const walkIn = ['walk', 'beam'].includes(spec.interior?.entry);
  if (walkIn) {
    if (spec.boarding !== undefined) say('FAIL', `a ship ${spec.interior.entry === 'beam' ? 'beamed' : 'walked'} into has no boarding scene`);
    walkEntry(spec, outside, hull, parts, need, say);
  }
  const scene = walkIn ? { seconds: 0, frame: () => null } : spec.boarding;
  if (!walkIn && !need(scene && typeof scene.frame === 'function' && Number.isFinite(scene.seconds), 'boarding gives seconds and frame(t, parts)')) return lines;
  if (!walkIn) {
  need(scene.seconds >= 5 && scene.seconds <= 20, `the boarding scene runs 5 to 20 seconds (it runs ${scene.seconds})`);
  let before = null;
  let jumps = 0;
  let wild = 0;
  let wentIn = false;
  let cameOut = false;
  let moved = 0;
  let first = null;
  let last = null;
  // How it feels: the fastest the eye moves and speeds up, the fastest the view swings, and
  // how long and how often the screen goes dark, all while the screen can be seen.
  const feel = { pace: 0, surge: 0, swing: 0, dark: 0, dips: 0 };
  let pace = null;
  try {
    for (let t = 0; t <= scene.seconds + 1e-6; t += STEP) {
      const pose = scene.frame(Math.min(t, scene.seconds), parts);
      if (!pose || !finite(pose.at) || !finite(pose.look) || (pose.fov !== undefined && !(pose.fov >= 25 && pose.fov <= 95)) || (pose.fade !== undefined && !(pose.fade >= 0 && pose.fade <= 1))) {
        wild += 1;
        continue;
      }
      if (span(pose.at, pose.look) < 0.05) wild += 1;
      first ??= pose;
      if (before) {
        const dark = (pose.fade ?? 0) > 0.9 || (before.fade ?? 0) > 0.9;
        if (span(pose.at, before.at) > 0.9 && !dark) jumps += 1;
        moved += span(pose.at, before.at);
        if (before.inside && !pose.inside) cameOut = true;
        if (!dark && (pose.fade ?? 0) < 0.5) {
          const now = span(pose.at, before.at) / STEP;
          feel.pace = Math.max(feel.pace, now);
          if (pace !== null) feel.surge = Math.max(feel.surge, Math.abs(now - pace) / STEP);
          pace = now;
          const was = new THREE.Vector3(...before.look).sub(new THREE.Vector3(...before.at)).normalize();
          const is = new THREE.Vector3(...pose.look).sub(new THREE.Vector3(...pose.at)).normalize();
          feel.swing = Math.max(feel.swing, (was.angleTo(is) * 180) / Math.PI / STEP);
        } else pace = null;
        if ((pose.fade ?? 0) > 0.9 && (before.fade ?? 0) <= 0.9) feel.dips += 1;
      }
      if ((pose.fade ?? 0) > 0.5) feel.dark += STEP;
      if (pose.inside) wentIn = true;
      before = pose;
      last = pose;
    }
  } catch (error) {
    say('FAIL', `boarding.frame() threw: ${error.message}`);
    return lines;
  }
  need(!wild, `every frame gives at and look as numbers, a field of view from 25 to 95 and a fade from 0 to 1 (${wild} frames did not)`);
  need(!jumps, `the eye never jumps more than 0.9 m in one frame unless the screen is black (${jumps} jumps)`);
  need(moved > 6, `the scene really moves the owner: the eye travels more than 6 m (it travels ${moved.toFixed(1)})`);
  // Comfort: a person walking aboard, not a camera flying. See contract.md, "How it feels".
  if (feel.pace > FEEL.pace) say('WARNING', `the eye moves at up to ${feel.pace.toFixed(1)} m/s; keep it to ${FEEL.pace} (a brisk walk is 1.5)`);
  if (feel.surge > FEEL.surge) say('WARNING', `the eye speeds up or slows down at up to ${feel.surge.toFixed(1)} m/s each second; keep it to ${FEEL.surge}`);
  if (feel.swing > FEEL.swing) say('WARNING', `the view swings at up to ${Math.round(feel.swing)} degrees a second; keep it to ${FEEL.swing}`);
  if (feel.dips > 1 || feel.dark > FEEL.dark) say('WARNING', `the screen goes dark ${feel.dips} times for ${feel.dark.toFixed(1)} s in all; at most once, for ${FEEL.dark} s`);
  if (first && last) {
    const start = new THREE.Vector3(...first.at);
    need((first.fade ?? 0) === 0 && !first.inside, 'the scene opens outside the ship with the screen clear');
    need(!outside.bounds.clone().expandByScalar(0.2).containsPoint(start), 'the scene opens with the eye outside the hull');
    need(start.y >= 1.2 && start.y <= 3.6 && Math.hypot(start.x, start.z) <= 34, `the scene opens at standing height, 1.2 to 3.6 m, within 34 m of the ship (it opens at height ${start.y.toFixed(1)}, ${Math.hypot(start.x, start.z).toFixed(1)} m out)`);
    need(span(last.at, seat.eye) < 0.03, `the scene ends with the eye at the seat (it ends ${span(last.at, seat.eye).toFixed(2)} m away)`);
    const ends = new THREE.Vector3(...last.look).sub(new THREE.Vector3(...last.at)).normalize();
    const wants = new THREE.Vector3(...seat.look).sub(new THREE.Vector3(...seat.eye)).normalize();
    need(ends.angleTo(wants) < 0.04, 'the scene ends looking the way the seat looks');
    need((last.fade ?? 0) === 0 && last.inside === true, 'the scene ends inside with the screen clear');
    need(wentIn && !cameOut, 'once inside, the scene stays inside');
  }
  }

  // ---- the cockpit ----
  if (!need(typeof spec.cockpit === 'function', 'cockpit(g, m, parts) builds what is seen from the seat')) return lines;
  const cabin = new THREE.Group();
  try {
    spec.cockpit(cabin, paint, parts);
  } catch (error) {
    say('FAIL', `cockpit() threw: ${error.message}`);
    return lines;
  }
  const inside = measure(cabin);
  // A ship walked into has no cockpit to sit in: what it builds there is only what is seen
  // round the box from outside while the owner boards, such as light from the doors.
  if (walkIn) need(!inside.broken && inside.triangles <= (spec.interior.plan.budget?.entry ?? LIMIT.cockpit), `what cockpit() adds round the box has at most ${spec.interior.plan.budget?.entry ?? LIMIT.cockpit} triangles (it has ${inside.triangles})`);
  else need(inside.meshes >= 12 && !inside.broken, `the cockpit is more than a few boxes (it has ${inside.meshes} meshes)`);
  need(inside.triangles <= LIMIT.cockpit, `the cockpit has at most ${LIMIT.cockpit} triangles (it has ${inside.triangles})`);
  if (!pocket) {
    need(inside.bounds.clone().expandByScalar(0.6).containsPoint(new THREE.Vector3(...seat.eye)), 'the cockpit is built round the seat');
    // The view ahead has to be open: the hangar, and later space, are seen through it.
    const solid = [];
    cabin.traverse((child) => {
      if (child.isMesh && !(child.material.transparent && child.material.opacity < 0.6)) solid.push(child);
    });
    const eye = new THREE.Vector3(...seat.eye);
    const ahead = new THREE.Vector3(...seat.look).sub(eye).normalize();
    const right = new THREE.Vector3().crossVectors(ahead, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, ahead);
    const caster = new THREE.Raycaster();
    let open = 0;
    let rays = 0;
    for (const across of [-0.16, -0.08, 0, 0.08, 0.16]) {
      for (const rise of [-0.04, 0.02, 0.08]) {
        rays += 1;
        caster.set(eye, ahead.clone().addScaledVector(right, across).addScaledVector(up, rise).normalize());
        caster.far = 80;
        if (!caster.intersectObjects(solid, false).length) open += 1;
      }
    }
    need(open >= rays * 0.6, `the view ahead from the seat is open: at least ${Math.ceil(rays * 0.6)} of ${rays} lines of sight clear the cockpit (${open} do)`);
    const close = solid.filter((child) => new THREE.Box3().setFromObject(child).distanceToPoint(eye) < 0.18).length;
    need(!close, `nothing solid is within 18 cm of the eye (${close} meshes are)`);
  }

  // ---- what a ship may add ----
  if (spec.idle !== undefined) need(typeof spec.idle === 'function', 'idle(t, parts, cabin, room, drive) is a function');
  if (spec.depart !== undefined) need(spec.depart.style === 'vanish' && typeof spec.depart.frame === 'function' && spec.depart.seconds > 0, "depart gives style 'vanish', seconds and frame(p, parts)");
  if (spec.interior !== undefined) {
    const room = spec.interior;
    if (need(typeof room.build === 'function' && finite(room.helm?.at) && finite(room.door?.at) && (room.walk?.radius > 2 || !!room.plan), 'interior gives build(scene, m), helm, door, and walk.radius or a floor plan')) {
      const within = new THREE.Scene();
      try {
        const built = room.build(within, paint) ?? {};
        await within.userData.ready;                // what a room reads after it is built (its models) is in place before it is counted
        const made = measure(within);
        const limit = room.plan ? Object.entries(room.plan.budget ?? {}).filter(([name]) => !['seen', 'entry'].includes(name)).reduce((sum, [, most]) => sum + most, 0) || LIMIT.room : LIMIT.room;
        const rich = room.plan ? 8 * room.plan.areas.length : 40;
        need(made.meshes >= rich && made.triangles <= limit && !made.broken, `the room is built with at least ${rich} meshes and has at most ${limit} triangles (${made.meshes} meshes, ${made.triangles} triangles)`);
        need(span(seat.eye, room.helm.at) < 3, 'the seat is at the helm');
        if (room.plan) planned(room, within, built, need, say);
        if (room.entry === 'walk' && room.plan?.threshold && room.plan.porch) strides(room, built, within.userData.floorplan ?? room.plan, need, say);
      } catch (error) {
        say('FAIL', `interior.build() threw: ${error.message}`);
      }
    }
  }
  if (!lines.some((line) => line.startsWith('FAIL'))) say('PASS', `${spec.name}: hull ${outside.triangles} triangles, cockpit ${inside.triangles}, ${walkIn ? `${spec.interior.entry === 'beam' ? 'beamed' : 'walked'} in, ${spec.interior.controls?.length ?? 0} controls` : `boarding ${scene.seconds} s`}, gear ${spec.gear === 'none' ? 'none' : stance.gear.length}, ground ${stance.ground.length}`);
  return lines;
}

// Run from the command line it checks ships; imported (as its test does) it only lends measure().
const run = !!process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const asked = run ? process.argv.slice(2) : null;
let failed = false;
for (const id of !run ? [] : asked.length ? asked : SHIPS.map((ship) => ship.id)) {
  const spec = SHIPS.find((ship) => ship.id === id);
  if (!spec) {
    console.log(`${id}\n  FAIL: no such ship`);
    failed = true;
    continue;
  }
  const lines = await check(spec);
  failed ||= lines.some((line) => line.startsWith('FAIL'));
  console.log(`${id}\n${lines.map((line) => `  ${line}`).join('\n')}`);
}
if (run) process.exit(failed ? 1 : 0);
