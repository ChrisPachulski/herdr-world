// The proving ground's walk: one ship walked through every room with no browser and no picture
// drawn. The real cabin (world/cabin.js, through world/cabinkit.mjs) boards the ship as F does
// and moves the feet a frame at a time with W held, so the floors, the doors, the airlocks, the
// lifts and the pads are the page's own; this file only decides where to aim (routes.mjs, over
// the chart survey.mjs took) and writes down what happened.
//
// What a walk is comes from the scripts kept in .claude/walks: legs, each a short piece of the
// way with a plain name that passed or did not, and the areas of the plan the feet stood in. A
// walk passes when every leg did and no area was missed:
//   - aboard, where F sets the owner down, and up out of the seat if that is where;
//   - to every area's spawn on foot, a lift or a ladder worked by pointing at its control and
//     clicking, as the owner works it;
//   - a ship walked into: up to its doors from inside, which open, out onto the porch, to where
//     getting out sets the owner down, and back in; a ship beamed into: down from its pad and
//     up again;
//   - to the helm as N or H goes, and up again onto a floor; and out, as Esc gets out.
// Taking off, the flight and orbit are voyage.js's and are not walked here.
import { THREE } from '../../storyboard/rig.js';
import { boardShip } from '../../world/cabinkit.mjs';
import { standAt, placeAt, floorsAt, porchAt, walkStep, doorwayOf } from '../../world/floorplan.js';
import { chart } from './routes.mjs';
import { RUNUP, REACH, middleOf } from './survey.mjs';

const STUCK = 2.5;                                  // seconds with W held and the feet still before a walk is given up: doors take 1.6 s to swing
const PITCH = 0.95;                                 // radians the head tilts (REACH.pitch in world/cabin.js)
const PACE = 5.5;                                   // metres a second on foot (WALK in world/floorplan.js)
const fixed = (v) => (Array.isArray(v) ? v : [v.x, v.y, v.z]).map((n) => Number(n.toFixed(2))).join(', ');

// `laid` is the ship as survey.mjs laid it out; `dt` the length of a frame, in seconds.
export async function walkShip(laid, { dt = 1 / 60 } = {}) {
  const id = laid.spec.id;
  const legs = [];
  const notes = [];
  const leg = (name, ok, detail = '', area = null) => {
    legs.push({ name, ok: !!ok, detail: ok ? '' : detail, area });
    return !!ok;
  };
  const started = performance.now();
  const done = (extra = {}) => {
    const areas = laid.plan ? laid.plan.areas.map((area) => area.id) : [];
    const missed = areas.filter((area) => !stood.has(area));
    return { id, ok: legs.every((entry) => entry.ok) && !missed.length, legs, areas, missed, notes, metres: Number(metres.toFixed(1)), seconds: Number(seconds.toFixed(1)), ms: Math.round(performance.now() - started), frame: dt, track, ...extra };
  };
  const stood = new Set();
  const track = [];                                 // where the feet went in the rooms, a point every 25 cm, for the scoreboard's map
  let metres = 0;
  let seconds = 0;
  if (!laid.plan) {
    leg('the ship has rooms with a floor plan', false, 'interior.plan or interior.build is missing');
    return done();
  }
  const { interior, floors, spawnOf, walked, map, threshold, outRoom } = laid;
  const kit = boardShip(id);
  const { cabin } = kit;
  const scene = cabin.roomScene();
  await scene?.userData.ready;
  // The plan and the controls the cabin itself walks and works: its own room's, built for this visit.
  const plan = scene?.userData.floorplan ?? interior.plan;
  const controls = scene?.userData.controls ?? interior.controls ?? [];
  const feet = cabin.drive.feet;
  const tol = Math.max(0.12, 0.6 * PACE * dt);      // how near a place counts as there: more than half the longest stride a frame takes

  // One frame, and how far the feet went in it.
  function frame() {
    const was = [feet.x, feet.z, cabin.where()];
    kit.run(dt, dt);
    seconds += dt;
    const where = cabin.where();
    const moved = where === was[2] ? Math.hypot(feet.x - was[0], feet.z - was[1]) : 0;
    if (where === 'room' && !cabin.carried() && !cabin.beaming() && !cabin.sitting()) {
      metres += moved;
      const last = track[track.length - 1];
      if (!last || Math.hypot(feet.x - last[0], feet.z - last[1]) > 0.25) track.push([Number(feet.x.toFixed(2)), Number(feet.z.toFixed(2))]);
      for (const floor of floorsAt(plan, feet.x, feet.z, true)) if (Math.abs(floor.y - feet.y) < 0.051) stood.add(floor.area.id);
    } else if (where === 'porch') {
      metres += moved;
    }
    return moved;
  }
  const until = (test, most) => {
    for (let left = most; left > 0 && !test(); left -= dt) frame();
    return !!test();
  };
  const settle = () => until(() => !cabin.carried() && !cabin.beaming(), 30);
  const ajar = () => cabin.report().ajar;
  const press = (type) => kit.send(type, 'KeyW', { key: 'w' });
  const here = () => floors.nodeAt(feet.x, feet.z, feet.y, 3);
  const where = () => `(${fixed([feet.x, feet.y, feet.z])})${cabin.where() === 'room' ? ` in ${standAt(plan, feet.x, feet.z, feet.y, true)?.area ?? 'no area'}` : cabin.where() === 'porch' ? ' on the porch' : ' off the ship'}, doors ${ajar()}`;

  // F opens the doors when a walk has stopped where the floor ahead is there only while they
  // stand open (a ramp, a stair that folds): the owner would press it too. True when it opened them.
  let opened = 0;
  function openDoors() {
    if (!walked || cabin.where() == null || ajar() >= 0.99) return false;
    const was = ajar();
    for (let i = 0; i < 12; i += 1) frame();
    if (ajar() <= was) kit.key('KeyF');             // not on their way open: F asks
    if (!until(() => ajar() >= 0.99, 30)) return false;
    opened += 1;
    return true;
  }

  // A door inside the ship that is worked by hand (the Planet Express ship's supply closet): when
  // a walk has stopped in the room within reach of a control that stands at a doorway of the plan
  // and does nothing else, the owner would work it. True when one was worked.
  const tried = new Set();
  function openWay() {
    if (cabin.where() !== 'room') return false;
    const gates = controls.filter((control) => !control.act && !tried.has(control.id)).map((control) => ({ control, at: middleOf(scene, control.part) }))
      .filter(({ at }) => at && Math.hypot(at.x - feet.x, at.z - feet.z) < REACH - 0.4 && Math.abs(at.y - feet.y - 1) < 2.5 && (plan.doorways ?? []).some((doorway) => Math.hypot(doorway.at[0] - at.x, doorway.at[2] - at.z) < 1.2 && Math.abs(doorway.at[1] - feet.y) < 2.5))
      .sort((a, b) => Math.hypot(a.at.x - feet.x, a.at.z - feet.z) - Math.hypot(b.at.x - feet.x, b.at.z - feet.z));
    for (const { control } of gates) {
      tried.add(control.id);
      if (!work(control).ok) continue;
      until(() => false, (control.seconds ?? 0.9) + 1);
      notes.push(`worked control ${control.id} (${control.label}) where the walk had stopped at a doorway: (${fixed([feet.x, feet.y, feet.z])})`);
      return true;
    }
    return false;
  }

  // W held and the body turned to (x, z) each frame, until the feet are there, stop, or go
  // through a doorway to the other side, where the coordinates are another's.
  function walkTo(x, z, { near = tol, most = 40, y = null } = {}) {
    const side = cabin.where();
    const at = () => Math.hypot(x - feet.x, z - feet.z) < near && (y === null || Math.abs(feet.y - y) < 0.3);
    let still = 0;
    let asked = 0;
    let reached = at();
    press('keydown');
    for (let left = most; left > 0 && !reached && cabin.where() === side; left -= dt) {
      feet.yaw = Math.atan2(-(x - feet.x), -(z - feet.z));
      feet.pitch = 0;
      still = frame() < 1e-4 ? still + dt : 0;
      reached = cabin.where() === side && at();
      if (still >= STUCK) {
        // Stopped: the owner would try the doors, or the door in front of them.
        if (asked > 1 || !(asked === 0 && openDoors()) && !openWay()) break;
        asked += 1;
        still = 0;
        press('keydown');
      }
    }
    press('keyup');
    return reached;
  }
  // W held toward a place past a doorway until `test`, for walking through it or at a wall that
  // gives; never more than a few metres, so a walk that slides along a hull does not walk away.
  function walkOn([x, z], test, most = 14) {
    const from = [feet.x, feet.z, cabin.where()];
    let still = 0;
    press('keydown');
    for (let left = most; left > 0 && !test() && still < 2 * STUCK; left -= dt) {
      if (cabin.where() === from[2] && Math.hypot(feet.x - from[0], feet.z - from[1]) > 4) break;
      if (cabin.where() === from[2]) feet.yaw = Math.atan2(-(x - feet.x), -(z - feet.z));
      feet.pitch = 0;
      still = frame() < 1e-4 ? still + dt : 0;
    }
    press('keyup');
    return !!test();
  }
  // A place `far` metres on from the feet along a bearing (0 is toward +z, as a doorway's `out`).
  const ahead = (bearing, far) => [feet.x + far * Math.sin(bearing), feet.z + far * Math.cos(bearing)];

  // Point at a control from where the owner stands and click, as they would: the mouse held by
  // the view, the head turned to the control's part, its middle first and then each piece of it.
  function work(control) {
    const object = scene.getObjectByName(control.part);
    if (!object) return { ok: false, why: `its part ${control.part} is not in the room` };
    scene.updateMatrixWorld(true);
    const marks = [new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3())];
    object.traverse((child) => {
      if (child.isMesh && marks.length < 9) marks.push(new THREE.Box3().setFromObject(child).getCenter(new THREE.Vector3()));
    });
    let why = '';
    for (const at of marks) {
      if (!Number.isFinite(at.x)) continue;
      kit.camera.updateMatrixWorld(true);
      const eye = kit.camera.position;
      feet.yaw = Math.atan2(-(at.x - eye.x), -(at.z - eye.z));
      feet.pitch = Math.max(-PITCH, Math.min(PITCH, Math.atan2(at.y - eye.y, Math.hypot(at.x - eye.x, at.z - eye.z))));
      globalThis.document.pointerLockElement = kit.canvas;
      frame();
      const pointing = cabin.report().pointing;
      const worked = pointing === control.id && cabin.click();
      globalThis.document.pointerLockElement = null;
      feet.pitch = 0;
      if (worked) return { ok: true };
      why ||= pointing === control.id ? 'the click did nothing' : `the middle of the view is on ${pointing ?? 'nothing'}, ${eye.distanceTo(at).toFixed(2)} m from it`;
    }
    return { ok: false, why };
  }
  // A lift or a ladder taken: its control pointed at from where the route says, or from other
  // floors within its reach; with the doors opened first where it asks for that. A way the plan
  // links with no control is walked at, as one walks at a door that gives.
  function carry(link) {
    const from = [feet.x, feet.y, feet.z];
    const control = link.control;
    if (!control) {
      const through = walkOn([link.to[0], link.to[2]], () => Math.hypot(feet.x - link.to[0], feet.z - link.to[2]) < Math.max(tol, 0.3), 12);
      return through ? { ok: true } : { ok: false, why: `the plan links (${fixed(link.at)}) to (${fixed(link.to)}) with no control: walked at with W held, the feet stopped at ${where()}` };
    }
    const taken = () => cabin.carried() || !!cabin.sitting();
    const now = here();
    const way = laid.floors.ways.find((entry) => entry.link === link);
    const spots = !now ? [] : floors.nodes.filter((node) => !node.post && node.part === now.part && way?.from.has(node.id) && node.clear >= 1)
      .sort((a, b) => Math.abs(Math.hypot(a.x - link.at[0], a.z - link.at[2]) - 1.4) - Math.abs(Math.hypot(b.x - link.at[0], b.z - link.at[2]) - 1.4));
    const tried = [];
    let last = null;
    for (let turn = 0; turn < 5 && !taken(); turn += 1) {
      last = work(control);
      if (last.ok && !taken() && control.to.openDoors && walked) {
        // A ladder out through the canopy goes only once everything is fully open.
        cabin.doors(true);
        until(() => ajar() >= 1, 30);
        last = work(control);
      }
      if (taken()) break;
      // From somewhere else within reach: a spot well apart from those tried.
      const spot = spots.find((node) => tried.every((other) => Math.hypot(node.x - other.x, node.z - other.z) > 0.7) && Math.hypot(node.x - feet.x, node.z - feet.z) > 0.5);
      if (!spot) break;
      tried.push(spot);
      const at = here();
      const steps = at && floors.route(at, [spot.id], { carried: false });
      if (!steps || (steps.length && !walkRun(at, steps))) break;
    }
    if (!taken()) {
      // Not pointed at: the carry itself is still tried, so one fault is not reported as every room beyond it.
      if (!(cabin.press(control.id) && taken())) return { ok: false, why: `control ${control.id} (${control.label}) did not carry the owner from ${where()}: ${last?.why ?? 'it was never reached'}` };
      notes.push(`control ${control.id} (${control.label}) was worked by its id: pointed at from ${tried.length + 1} places on the floor within its reach, ${last?.why ?? 'it was not found'}`);
    }
    settle();
    if (cabin.sitting()) return { ok: true, seated: true };
    if (Math.hypot(feet.x - link.to[0], feet.z - link.to[2]) > 0.5) return { ok: false, why: `control ${control.id} carried the owner from (${fixed(from)}) to (${fixed([feet.x, feet.y, feet.z])}), not to (${fixed(link.to)})` };
    return { ok: true };
  }

  // Walk a run of steps: the places to aim at, one after another. On a stop, or where the feet
  // came to the place on another floor (two floors a step apart, one over the other's edge), again
  // from where they are, aiming a short way at a time and at each place's own height.
  function walkRun(from, steps) {
    const end = steps[steps.length - 1].node;
    const there = () => Math.hypot(feet.x - end.x, feet.z - end.z) < tol + 0.02 && Math.abs(feet.y - end.y) < 0.3;
    const go = (points, loose, level) => points.every((point, i) => walkTo(point.ax ?? point.x, point.az ?? point.z, { near: i === points.length - 1 ? tol : Math.max(tol, loose), y: level ? point.y : null }));
    if (go(floors.aims(from, steps), 0.15, false) && there()) return true;
    const every = Math.ceil((2 * tol) / 0.1) + 1;
    for (let turn = 0; turn < 2 && cabin.where() === 'room'; turn += 1) {
      if (there()) return true;
      const now = here();
      const again = now && floors.route(now, [end.id], { carried: false });
      if (!again) return false;
      const points = again.map((entry) => entry.node).filter((node, i, all) => i === all.length - 1 || i % every === every - 1);
      if (go(points.length ? points : [end], tol, true) && there()) return true;
    }
    return false;
  }
  // From where the feet are to a place of the chart, by foot and by carry. { ok, why }. A way
  // that stops while the doors are shut or still swinging is tried once more with them open: a
  // floor that folds with them (a stair, a ramp, a canopy's sill) is not there until they are.
  function travel(goal) {
    const went = journey(goal);
    if (went.ok || went.cut || cabin.where() !== 'room' || !openDoors()) return went;
    return journey(goal);
  }
  function journey(goal) {
    if (cabin.sitting()) {
      cabin.rise();
      settle();
    }
    if (cabin.where() !== 'room') return { ok: false, why: `the owner is at ${where()}, not in the rooms` };
    const from = here();
    if (!from) return { ok: false, why: `the feet at ${where()} are on no charted floor of the plan` };
    if (Math.hypot(feet.x - goal.x, feet.z - goal.z) < tol && Math.abs(feet.y - goal.y) < 0.3) return { ok: true };
    const steps = floors.route(from, [goal.id]);
    if (!steps) return { ok: false, cut: true, why: `no floor and no lift or ladder joins it to ${where()}` };
    let at = from;
    let run = [];
    for (const step of steps) {
      if (!step.by) {
        run.push(step);
        continue;
      }
      if (run.length && !walkRun(at, run)) return { ok: false, why: `the feet stopped at ${where()} on the way to ${step.by.control ? `control ${step.by.control.id}` : 'a way the plan links'}` };
      run = [];
      const carried = carry(step.by);
      if (!carried.ok) return carried;
      if (carried.seated) {
        if (Math.hypot(step.node.x - goal.x, step.node.z - goal.z) < 0.5 && Math.abs(step.node.y - goal.y) < 0.3) return { ok: true, seated: true };
        cabin.rise();
        settle();
      }
      at = here() ?? step.node;
    }
    if (run.length && !walkRun(at, run)) return { ok: false, why: `the feet stopped at ${where()}, ${Math.hypot(feet.x - goal.x, feet.z - goal.z).toFixed(2)} m short` };
    return { ok: true };
  }

  // ---- aboard ----
  until(() => !cabin.beaming() && !cabin.carried(), 12);
  const first = cabin.report();
  leg(`aboard as F boards it (${first.sitting ? `sitting in ${first.sitting}` : `on foot in ${first.zone}`})`, first.mode === 'seated' && first.where === 'room', `the cabin reports ${JSON.stringify(first)}`);
  if (cabin.sitting()) {
    const seat = cabin.sitting();
    const under = placeAt(plan, seat.eye[0], seat.eye[2], seat.eye[1] - 1.2, true);
    if (under) stood.add(under.area);
    const rose = cabin.rise();
    settle();
    if (walked) until(() => ajar() === 0 || ajar() === 1, 30);
    leg('up out of the seat onto a floor', rose && !cabin.sitting() && cabin.where() === 'room' && !!standAt(plan, feet.x, feet.z, feet.y, true), `standing at ${where()}`);
  }
  for (let i = 0; i < 3; i += 1) frame();

  // ---- every area ----
  const left = new Set(plan.areas.map((area) => area.id));
  for (const area of plan.areas) {
    if (spawnOf.get(area.id)) continue;
    left.delete(area.id);
    leg(`to ${area.id}`, false, `its spawn (${fixed(area.spawn.at)}) is over no floor of the plan`, area.id);
  }
  while (left.size && cabin.where() === 'room') {
    if (cabin.sitting()) {
      cabin.rise();
      settle();
    }
    const from = here();
    const goals = [...left].map((area) => spawnOf.get(area));
    const steps = from && floors.route(from, goals.map((node) => node.id));
    // The nearest area still to see; with none in reach, each one left is named as cut off.
    const goal = steps?.length ? steps[steps.length - 1].node : goals[0];
    const area = goal.name;
    left.delete(area);
    const went = travel(goal);
    if (went.seated) stood.add(area);
    // A floor no deeper than a door's recess (the Anvil's jump door) is not yet underfoot a
    // stride short of its spawn: a little further, until it is.
    if (went.ok && !stood.has(area)) walkTo(goal.x, goal.z, { near: 0.03, most: 1 });
    const off = Math.hypot(feet.x - goal.x, feet.z - goal.z);
    const there = went.ok && stood.has(area) && (went.seated || (off < tol + 0.02 && Math.abs(feet.y - goal.y) < 0.3));
    leg(`to ${area}${went.seated ? ', carried into its seat' : ''}`, there, went.ok ? `${stood.has(area) ? '' : 'never on a floor of the area: '}stopped ${off.toFixed(2)} m from (${fixed([goal.x, goal.y, goal.z])}) at ${where()}` : `${went.cut ? 'CUT OFF: ' : ''}${went.why}`, area);
  }
  for (const area of left) leg(`to ${area}`, false, `not tried: the owner was no longer in the rooms (${where()})`, area);

  // ---- the way in and out ----
  if (walked && threshold && plan.porch && cabin.where() === 'room') {
    const { porch } = plan;
    const outShip = threshold.out ?? 0;
    const up = laid.before ? travel(laid.before) : { ok: false, why: 'no floor inside the doors' };
    // A long stride of a slow frame may already have carried the feet out through them.
    if (leg('up to the doors from inside', up.ok || cabin.where() === 'porch', up.why ?? '')) {
      const out = cabin.where() === 'porch' || walkOn(ahead(outRoom, 3 * map.scale), () => cabin.where() === 'porch');
      leg('the doors open as the owner walks up to them, and they walk out onto the porch', out, ajar() < 0.6 ? `THE DOORS DID NOT OPEN: ajar ${ajar()} after walking at them from inside; the feet are at ${where()}` : `the doors stand ${ajar()} open but the feet stopped at ${where()}`);
      if (out) {
        // The porch's floor as the feet find it with the doors open, about the doorway and
        // where the owner is set down, short of where walking on would be walking away.
        const side = plan.sideEntry;
        const onPorch = (x, z, y) => {
          const at = porchAt(plan, x, z, y, true, 1, porch.body ? undefined : side?.floor(x, z, 1));
          return at ? { y: at.y, area: 'porch' } : null;
        };
        const yOf = (x, z) => porch.floor(x, z, 1) ?? 0;
        const stand = [porch.stand[0], yOf(porch.stand[0], porch.stand[2]), porch.stand[2]];
        const came = [feet.x, feet.y, feet.z];
        const box = [stand, threshold.ship, came];
        const lo = [Math.min(...box.map((p) => p[0])) - 8, Math.min(...box.map((p) => p[2])) - 8];
        const hi = [Math.max(...box.map((p) => p[0])) + 8, Math.max(...box.map((p) => p[2])) + 8];
        const keep = (x, z) => x >= lo[0] && x <= hi[0] && z >= lo[1] && z <= hi[1] && Math.hypot(x, z) < porch.away - 0.5;
        const yard = chart(onPorch, [{ at: stand }, { at: came }], { keep, stride: (from, x, z) => {
          const step = walkStep({ x: from.x, y: from.y, z: from.z }, x - from.x, z - from.z, (px, pz) => onPorch(px, pz, from.y), null);
          return step && Math.hypot(step.x - x, step.z - z) < 1e-9 ? onPorch(x, z, from.y) : null;
        } });
        // Back in: from just outside the doorway opposite the charted floor the walk went out
        // by (a doorway's floor inside may be narrower than its opening: the Manta's is half of
        // it), or from a run-up straight before that where the porch has one.
        const gate = laid.exit ? map.toShip([laid.exit.x, laid.exit.y, laid.exit.z]) : came;
        const past = 0.1 - doorwayOf(threshold.ship, outShip, gate[0], gate[2]).out;
        const outside = [gate[0] + past * Math.sin(outShip), 0, gate[2] + past * Math.cos(outShip)];
        outside[1] = yOf(outside[0], outside[2]);
        let sill = yard.post(outside) ?? yard.posts[1];
        for (const far of RUNUP) {
          const post = sill && yard.post([sill.x + far * Math.sin(outShip), sill.y, sill.z + far * Math.cos(outShip)]);
          if (post && Math.abs(post.y - sill.y) < 0.02 && yard.line(post, sill)) {
            sill = post;
            break;
          }
        }
        const cross = (goal, name) => {
          const from = yard.post([feet.x, feet.y, feet.z]);
          const steps = goal && from && yard.route(from, [goal.id]);
          if (!steps) return { ok: false, why: `${name} is joined by no floor of the porch to ${where()}` };
          const points = yard.aims(from, steps);
          const ok = points.every((p, i) => walkTo(p.ax ?? p.x, p.az ?? p.z, { near: i === points.length - 1 ? tol : 0.15 })) && cabin.where() === 'porch';
          return { ok, why: ok ? '' : `the feet stopped at ${where()}, ${Math.hypot(feet.x - goal.x, feet.z - goal.z).toFixed(2)} m short of ${name}` };
        };
        const down = cross(yard.posts[0], `where getting out sets the owner down (${fixed(stand)})`);
        leg('across the porch to where getting out sets the owner down', down.ok, down.why);
        const back = cabin.where() === 'porch' ? cross(sill, 'the doors') : { ok: cabin.where() === 'room', why: `the owner is at ${where()}` };
        const into = cabin.where() === 'room' || (back.ok && walkOn([gate[0] - 2 * Math.sin(outShip), gate[2] - 2 * Math.cos(outShip)], () => cabin.where() === 'room'));
        leg('back up to the doors and in through them', into, back.ok ? `the doors stand ${ajar()} open but the feet stopped at ${where()}` : back.why);
      }
    }
  } else if (interior.entry === 'beam' && plan.pads && cabin.where() === 'room') {
    const { hangar } = plan.pads;
    // Off the pad first, wherever the tour ended: arriving on it by the beam does not arm it.
    const up = laid.pad ? travel(laid.pad) : { ok: false, why: 'the pad in the room is over no floor of the plan' };
    if (leg('to the pad in the room', up.ok, up.why ?? '')) {
      const out = until(() => cabin.where() === 'porch' && !cabin.beaming(), 20);
      leg('standing still on the pad beams the owner down beside the ship', out, `still at ${where()} after 20 s`);
      if (out) {
        const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => [hangar.at[0] + (hangar.r + 0.8) * x, hangar.at[2] + (hangar.r + 0.8) * z]);
        const off = steps.some(([x, z]) => walkTo(x, z, { near: 0.3, most: 6 }) || Math.hypot(feet.x - hangar.at[0], feet.z - hangar.at[2]) > hangar.r + 0.1);
        const on = off && walkTo(hangar.at[0], hangar.at[2], { near: Math.min(0.3, hangar.r / 2), most: 8 });
        const back = on && until(() => cabin.where() === 'room' && !cabin.beaming(), 20);
        leg('off the pad, back onto it, and beamed up again', back, !off ? `could not step off the pad: ${where()}` : !on ? `could not walk back onto the pad: ${where()}` : `still at ${where()} after 20 s`);
      }
    }
  }

  // ---- the helm, and out ----
  if (cabin.where() === 'room') {
    until(() => !cabin.beaming() && !cabin.carried(), 12);
    const helm = controls.find((control) => control.act === 'sit' && control.seat?.helm) ?? null;
    const going = cabin.toHelm();
    settle();
    for (let i = 0; i < 3; i += 1) frame();
    if (helm) {
      const sat = cabin.report().sitting;
      leg('to the helm as N goes, into its seat', going && sat === helm.id, `sitting in ${sat}`);
      const rose = cabin.rise();
      settle();
      leg('up from the helm onto a floor', rose && !!standAt(plan, feet.x, feet.z, feet.y, true), `standing at ${where()}`);
    } else {
      leg('to where the ship is flown from, as N goes', going && !!standAt(plan, feet.x, feet.z, feet.y, true), `standing at ${where()}`);
    }
  }
  if (cabin.active()) {
    cabin.leave();
    until(() => !cabin.active(), 3);
  }
  leg('out, as Esc gets out', kit.told.left.length === 1, `the cabin told voyage.js of ${JSON.stringify(kit.told.left.map((entry) => entry.how))}`);
  if (opened) notes.push(`F opened the doors ${opened} time${opened > 1 ? 's' : ''} where a floor on the way is there only while they stand open`);
  return done();
}
