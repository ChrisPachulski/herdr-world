// The owner's rule since 2026-12-09: no pilot may intersect its own ship. These tests hold every
// pilot of the stable to it by an independent measure (tests/clearance.mjs: the posed skin against
// the ship's real triangles, not the solid the pilots decide by), as the page rig's w-verify.mjs
// and w-stale.mjs do in a browser, and keep each clearance fault already fixed from coming back.
// They run with the astronaut by every ship, and with the ship's own figures where the cast is in
// the checkout (world/people/cast, kept out of git; HERDR_WORLD_CAST may name another's).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THREE } from '../storyboard/rig.js';
import { copyOf } from '../world/people/figure.js';
import { hullClear, SCALE } from '../world/people/pilots.js';
import { IDS, FOUR, cast, crewFor, astronaut, ready, fullHall, hallOf, pilotsOf, trianglesOf, strike, skinOf, showing, GROUND } from './clearance.mjs';

const DT = 1 / 30;                                  // the tick these runs take: a page at 30 frames a second
const SAMPLE = 300;                                 // vertices of a figure's skin measured a look, a different share each look

// Each ship's triangles, worked out when first asked for and kept for the hall as laid out.
const gridsOf = (hall) => {
  const kept = new Map();
  return (key) => {
    if (!kept.has(key)) kept.set(key, trianglesOf(hall.ships.find((s) => s.key === key).hull));
    return kept.get(key);
  };
};
const stepOf = (() => {
  const kept = new WeakMap();
  return (figure) => {
    if (!kept.has(figure)) {
      let total = 0;
      figure.root.traverse((mesh) => mesh.isSkinnedMesh && (total += mesh.geometry.attributes.position.count));
      kept.set(figure, Math.max(1, Math.round(total / SAMPLE)));
    }
    return kept.get(figure);
  };
})();

// Looks at the pilots shown (only those of only, when given) and keeps what it saw: how many looks
// each had, the clips it was seen in, and every look that put skin inside its ship, a hull surface
// on its axis, or hull over its feet. Each look measures about SAMPLE * fine of the skin's vertices.
const watcher = (fine = 1) => {
  const seen = new Map();
  const bad = [];
  const look = (pilots, gridOf, t, only = null) => {
    for (const p of pilots.where()) {
      if ((only && !only.includes(p.key)) || !p.copy.root.visible) continue;
      const n = seen.get(p.key) ?? { looks: 0, clips: new Set() };
      const r = skinOf(p, gridOf(p.ship), { step: Math.max(1, Math.round(stepOf(p.figure) / fine)), offset: n.looks });
      n.looks += 1;
      n.clips.add(p.copy.playing());
      seen.set(p.key, n);
      if (r.deep > 0 || r.through || r.over) bad.push(p.key + ' at ' + t.toFixed(2) + ' s: ' + (r.deep * 100).toFixed(1) + ' cm in' + (r.through ? ', hull on its axis' : '') + (r.over ? ', hull over its feet' : '') + ', ' + p.state + ' ' + showing(p) + ' at ' + p.x.toFixed(2) + ',' + p.z.toFixed(2) + ' heading ' + p.heading.toFixed(2));
    }
  };
  const clips = () => new Set([...seen.values()].flatMap((n) => [...n.clips]));
  return { look, seen, bad, clips };
};
const looked = (w) => w.seen.size + ' pilots looked at ' + [...w.seen.values()].reduce((n, x) => n + x.looks, 0) + ' times, in ' + [...w.clips()].sort().join(', ');
const noneInside = (w, what) => assert.deepEqual(w.bad.slice(0, 8), [], w.bad.length + ' looks put skin inside a ship ' + what);

// Ticks of DT until every pilot of the hall is out, looking at them every third tick meanwhile;
// gives the time.
const outAll = (pilots, w, gridOf, s = 0, most = 4000) => {
  for (let i = 0; i < most && !(pilots.where().length && pilots.where().every((p) => p.copy.root.visible)); i += 1) {
    pilots.tick(DT, (s += DT));
    if (i % 3 === 0) w.look(pilots, gridOf, s);
  }
  assert.ok(pilots.where().length && pilots.where().every((p) => p.copy.root.visible), 'every pilot out: ' + pilots.where().filter((p) => !p.copy.root.visible).map((p) => p.key).join());
  return s;
};
const run = (pilots, w, gridOf, s, seconds, every = 3) => {
  for (let i = 0; i < Math.round(seconds / DT); i += 1) {
    pilots.tick(DT, (s += DT));
    if (i % every === 0) w.look(pilots, gridOf, s);
  }
  return s;
};
const pilotCount = () => IDS.reduce((n, id) => n + crewFor(id).length, 0);

// Every spot of every pilot and where it stands asked afresh of its hull as it stands now: nothing
// of the hull over it (hullClear, and a line straight up through the real triangles), and its
// figure standing easy fitting there (hullClear with its figure). Gives what is stale.
const stale = (pilots, hall) => {
  const out = [];
  for (const p of pilots.where()) {
    const ship = hall.ships.find((s) => s.key === p.ship);
    const grid = trianglesOf(ship.hull);
    const over = hullClear(ship.hull, ship.berth.y);
    const fits = hullClear(ship.hull, ship.berth.y, p.figure);
    const up = (x, z) => strike(grid, x, ship.berth.y + GROUND, z, x, ship.berth.y + 60, z) !== null;
    const bad = p.spots.filter((spot) => !over(spot.x, spot.z) || !fits(spot.x, spot.z) || up(spot.x, spot.z));
    if (bad.length) out.push(p.key + ': ' + bad.length + ' of ' + p.spots.length + ' spots stale');
    if (p.copy.root.visible && (!over(p.x, p.z) || !fits(p.x, p.z) || up(p.x, p.z))) out.push(p.key + ' stands where its hull is, at ' + p.x.toFixed(2) + ',' + p.z.toFixed(2));
  }
  return out;
};

test('every pilot of the stable, free, working and called by turns for two minutes, puts no skin inside its own ship and has nothing of its hull over its feet', { timeout: 900000 }, (t) => {
  const hall = fullHall();
  const gridOf = gridsOf(hall);
  const moods = ['idle', 'working', 'blocked'];
  let s = 0;
  const { pilots } = pilotsOf(() => hall, { statusOf: (ship, i) => moods[(i + Math.floor(s / 40)) % 3] });
  const w = watcher();
  s = outAll(pilots, w, gridOf, s);
  assert.equal(pilots.where().length, pilotCount(), 'a pilot for every figure by every ship');
  s = run(pilots, w, gridOf, s, 120);
  noneInside(w, 'over two minutes');
  const few = [...pilots.where()].filter((p) => (w.seen.get(p.key)?.looks ?? 0) < 1000).map((p) => p.key);
  assert.deepEqual(few, [], 'pilots looked at fewer than 1000 times');
  const clips = w.clips();
  for (const name of ['ease', 'walk', 'idle', 'salute']) assert.ok(clips.has(name), 'it saw a pilot ' + name + ': ' + [...clips].join());
  t.diagnostic(looked(w));
});

test('a pilot the owner walks up to from each side turns to them and greets, and puts no skin inside its own ship', { timeout: 900000 }, (t) => {
  const hall = fullHall();
  const gridOf = gridsOf(hall);
  const { pilots, camera } = pilotsOf(() => hall);
  const w = watcher();
  let s = outAll(pilots, w, gridOf);
  s = run(pilots, w, gridOf, s, 5);
  let greeted = 0;
  for (const p of [...pilots.where()]) {
    for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6]]) {
      camera.position.set(400, 2.3, 400);
      s = run(pilots, w, gridOf, s, 0.5, Infinity);
      camera.position.set(p.x + dx, p.y + 2.3, p.z + dz);
      let saluted = false;
      for (let i = 0; i < 90; i += 1) {
        pilots.tick(DT, (s += DT));
        if (i % 2 === 0) w.look(pilots, gridOf, s, [p.key]);
        saluted ||= ['salute', 'greet'].includes(p.copy.playing());
      }
      if (saluted) greeted += 1;
    }
  }
  camera.position.set(400, 2.3, 400);
  noneInside(w, 'as the owner came up');
  assert.ok(greeted >= pilots.where().length, 'pilots greeted the owner ' + greeted + ' times in ' + pilots.where().length * 4 + ' approaches');
  t.diagnostic(looked(w) + '; greeted in ' + greeted + ' of ' + pilots.where().length * 4 + ' approaches');
});

test('a pilot whose ship is berthed after the page loaded is not shown till its hull is known, and then has no stale spot and stands clear of it', { timeout: 900000 }, (t) => {
  const hall = fullHall();
  const gridOf = gridsOf(hall);
  const LATE = ['tardis', 'kestrel', 'tug', 'falcon'];
  let late = true;
  const { pilots } = pilotsOf(() => hall, { hullsOf: () => hall.ships.filter((ship) => !late || !LATE.includes(ship.berth.id)) });
  const w = watcher();
  let s = 0;
  const isLate = (p) => LATE.includes(p.ship.split(':')[1]);
  for (let i = 0; i < 600; i += 1) {
    pilots.tick(DT, (s += DT));
    for (const p of pilots.where().filter(isLate)) assert.ok(!p.copy.root.visible && p.spots.length === 0, p.key + ' shown or with spots before its hull is known');
  }
  assert.ok(pilots.where().filter(isLate).length >= LATE.length, 'the late ships have their pilots made');
  late = false;
  s = outAll(pilots, w, gridOf, s);
  s = run(pilots, w, gridOf, s, 30);
  assert.deepEqual(stale(pilots, hall), []);
  noneInside(w, 'after the late berths');
  t.diagnostic(looked(w));
});

test("a pilot whose ship's hull is hidden (the owner seated inside it) has only spots its hull leaves clear: made while it is hidden, once it is shown, and hidden again", { timeout: 900000 }, (t) => {
  // Rays through what is drawn struck nothing of a hidden hull, so a pilot made while the owner sat
  // inside its ship took the whole footprint for clear floor.
  const hall = fullHall();
  const gridOf = gridsOf(hall);
  const mule = hall.ships.find((ship) => ship.berth.id === 'mule');
  const { pilots } = pilotsOf(() => hall);
  const w = watcher();
  mule.hull.visible = false;
  try {
    let s = outAll(pilots, w, gridOf);
    s = run(pilots, w, gridOf, s, 20);
    assert.deepEqual(stale(pilots, hall), [], 'made while the Mule is hidden');
    mule.hull.visible = true;
    s = run(pilots, w, gridOf, s, 10);
    assert.deepEqual(stale(pilots, hall), [], 'the Mule shown');
    mule.hull.visible = false;
    s = run(pilots, w, gridOf, s, 40);
    assert.deepEqual(stale(pilots, hall), [], 'hidden again for 40 s');
  } finally {
    mule.hull.visible = true;
  }
  assert.ok(w.seen.get(mule.key)?.looks > 100, 'the Mule\'s pilot was looked at');
  noneInside(w, 'with a hull hidden');
  t.diagnostic(looked(w));
});

test('when the hall is laid out again, three spaces closing and opening again, every pilot keeps no stale spot and puts no skin inside its ship', { timeout: 900000 }, (t) => {
  const GONE = ['lancer', 'halo', 'anvil'];
  const layout = (gone) => FOUR.map((slot, i) => ({ id: 'm' + i, slot, ships: IDS.slice(i * 8, i * 8 + 8).filter((id) => !gone.includes(id)) }));
  let hall = fullHall();
  let grids = gridsOf(hall);
  const gridOf = (key) => grids(key);
  const again = (gone) => {
    hall = hallOf(layout(gone));
    grids = gridsOf(hall);
  };
  const { pilots } = pilotsOf(() => hall);
  const w = watcher();
  let s = outAll(pilots, w, gridOf);
  again(GONE);
  s = run(pilots, w, gridOf, s, 20);
  assert.equal(pilots.where().length, pilotCount() - GONE.length, 'the closed spaces\' pilots are gone');
  assert.deepEqual(stale(pilots, hall), [], 'after the hall is laid out again');
  again([]);
  s = run(pilots, w, gridOf, s, 25);
  assert.equal(pilots.where().length, pilotCount(), 'and back');
  assert.deepEqual(stale(pilots, hall), [], 'after they come back');
  noneInside(w, 'while the hall is laid out again');
  t.diagnostic(looked(w));
});

// The faults already fixed, each held to its own case.

// One ship's pilots alone in the whole hall: the figures crewFor gives by the ships named, nobody by
// the others; each ship's key on the machine given (a pilot's key seeds what it does).
const only = (hall, ids, machine = null) => {
  const ships = hall.ships.filter((ship) => ids.includes(ship.berth.id)).map((ship) => (machine ? { ...ship, machine, key: machine + ':' + ship.berth.id } : ship));
  return { ...hall, ships };
};
const crewOnly = (ids) => (id) => (ids.includes(id) ? crewFor(id) : []);

test('a pilot made before its ship\'s hull is known (the Kestrel berthed after the page loaded) takes no place under the hull once it is, as when "no hull" was read as clear and kept', { timeout: 600000 }, (t) => {
  // Before the fix a Kestrel berthed after load had 76 of its 486 spots under its own hull: its
  // pilot was made the tick its space was listed, before the hangar listed the hull, and the
  // places asked of no hull were all clear and kept for good.
  const hall = only(fullHall(), ['kestrel']);
  const [kestrel] = hall.ships;
  const grid = trianglesOf(kestrel.hull);
  let known = false;
  const { pilots } = pilotsOf(() => hall, { crew: crewOnly(['kestrel']), hullsOf: () => (known ? hall.ships : []) });
  let s = 0;
  for (let i = 0; i < 3; i += 1) pilots.tick(DT, (s += DT));
  known = true;
  for (let i = 0; i < 20 / DT; i += 1) pilots.tick(DT, (s += DT));
  const [p] = pilots.where();
  assert.ok(p?.spots.length >= 3, 'the Kestrel\'s pilot has its spots: ' + p?.spots.length);
  const up = (x, z) => strike(grid, x, kestrel.berth.y + GROUND, z, x, kestrel.berth.y + 60, z) !== null;
  const under = p.spots.filter((spot) => up(spot.x, spot.z));
  assert.equal(under.length, 0, under.length + ' of ' + p.spots.length + ' spots under the Kestrel\'s hull');
  assert.ok(p.copy.root.visible && !up(p.x, p.z), 'it stands clear of the hull');
  t.diagnostic(p.spots.length + ' spots asked of the Kestrel\'s triangles');
});

// A figure's clip posed at up to eight times spread over it, a sample of SAMPLE of its vertices in
// its own frame at the hall's scale: [[x, y, z, ...] per pose].
const posed = (figure, name) => {
  const copy = copyOf(figure);
  const mixer = new THREE.AnimationMixer(copy.root);
  const clip = figure.clips.get(name);
  mixer.clipAction(clip).play();
  const parts = [];
  copy.root.traverse((child) => child.isSkinnedMesh && parts.push(child));
  const step = stepOf(figure);
  const v = new THREE.Vector3();
  const poses = [];
  const times = Math.min(8, Math.ceil(clip.duration / 0.1) + 1);
  for (let k = 0; k < times; k += 1) {
    mixer.setTime((clip.duration * 0.99999 * k) / Math.max(1, times - 1));
    copy.root.updateMatrixWorld(true);
    const out = [];
    for (const mesh of parts) {
      for (let i = Math.floor(step / 2); i < mesh.geometry.attributes.position.count; i += step) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        out.push(v.x * SCALE, v.y * SCALE, v.z * SCALE);
      }
    }
    poses.push(out);
  }
  return poses;
};
// The deepest a pose of poses puts skin inside the hull with the figure's axis at (x, z) on a floor
// floorY high, turned to heading (the level line from the axis out to each vertex, as skinOf).
const deepest = (grid, poses, x, z, floorY, heading) => {
  const c = Math.cos(heading);
  const sn = Math.sin(heading);
  let deep = 0;
  for (const pose of poses) {
    for (let i = 0; i < pose.length; i += 3) {
      const [vx, vy, vz] = [pose[i], pose[i + 1], pose[i + 2]];
      if (vy < GROUND) continue;
      const bx = x + vx * c + vz * sn;
      const bz = z - vx * sn + vz * c;
      const far = Math.hypot(bx - x, bz - z);
      if (far < 1e-4) continue;
      const hit = strike(grid, x, floorY + vy, z, bx, floorY + vy, bz);
      if (hit !== null) deep = Math.max(deep, far * (1 - hit));
    }
  }
  return deep;
};

test('every spot of the five ships a probe too small let skin into (the Tug, the TARDIS, the Falcon, Slave I, the Milano) fits each of their pilots standing easy at every heading', { timeout: 600000 }, (t) => {
  // Before the fix a place was asked with five rays down within 0.3 m of it, smaller than any
  // figure standing easy (0.4 to 0.7 m from its axis at the hall's scale): with every ship out for
  // 90 s, the Tug's pilot was 0.17 m into its stair foot, the TARDIS's 0.14 m, the Falcon's second
  // pilot 0.08 m, Slave I's 0.075 m and the Milano's 0.024 m into its gear.
  const SHIPS5 = ['tug', 'tardis', 'falcon', 'slave1', 'milano'];
  const hall = only(fullHall(), SHIPS5);
  const { pilots } = pilotsOf(() => hall, { crew: crewOnly(SHIPS5) });
  let s = 0;
  for (let i = 0; i < 4000 && !(pilots.where().length && pilots.where().every((p) => p.spots.length && p.copy.root.visible)); i += 1) pilots.tick(DT, (s += DT));
  const headings = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
  const inside = [];
  let asked = 0;
  for (const p of pilots.where()) {
    const ship = hall.ships.find((x) => x.key === p.ship);
    const grid = trianglesOf(ship.hull);
    const ease = p.figure.clips.has('ease') ? 'ease' : 'idle';
    const poses = posed(p.figure, ease);
    assert.ok(p.spots.length >= 3, p.key + ' has ' + p.spots.length + ' spots');
    for (const spot of p.spots) {
      for (const heading of headings) {
        asked += 1;
        const deep = deepest(grid, poses, spot.x, spot.z, ship.berth.y, heading);
        if (deep > 0) inside.push(p.key + ' ' + ease + ' at ' + spot.x.toFixed(2) + ',' + spot.z.toFixed(2) + ' heading ' + heading.toFixed(2) + ': ' + (deep * 100).toFixed(1) + ' cm');
      }
    }
  }
  assert.ok(pilots.where().length >= SHIPS5.length, 'a pilot by each of the five');
  assert.ok(asked > 0);
  assert.deepEqual(inside.slice(0, 8), [], inside.length + ' of ' + asked + ' spots and headings put skin inside the hull');
  t.diagnostic(pilots.where().length + ' pilots, ' + asked + ' spots and headings');
});

test("the TARDIS's own pilot, the Doctor, crossing from its walk to its idle on a tight way puts no foot inside the TARDIS while the fade plays", { timeout: 600000, skip: !cast.get('tardis')?.length && 'the cast is not in this checkout (world/people/cast, or HERDR_WORLD_CAST)' }, (t) => {
  // Before the fix a mix of two clips that each fitted on their own put the Doctor's foot up to
  // 6.9 cm into the TARDIS as its walk faded out into its idle (here, on the code before the fix,
  // 6.8 cm 75.8 s in on m5). A pilot's key seeds what it does, so the TARDIS is berthed on each of
  // eight machines in turn, two minutes each.
  const full = fullHall();
  const doctor = cast.get('tardis')[0];
  ready(doctor);
  const found = [];
  let mixed = 0;
  let looks = 0;
  for (const machine of ['m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7']) {
    const hall = only(full, ['tardis'], machine);
    const grid = trianglesOf(hall.ships[0].hull);
    const { pilots } = pilotsOf(() => hall, { crew: (id) => (id === 'tardis' ? [doctor] : []) });
    const w = watcher(4);
    let s = 0;
    for (let i = 0; i < 120 / DT; i += 1) {
      pilots.tick(DT, (s += DT));
      const p = pilots.where()[0];
      if (p?.copy.root.visible && showing(p).includes(' ')) mixed += 1;
      w.look(pilots, () => grid, s);
    }
    found.push(...w.bad);
    looks += w.seen.get(machine + ':tardis')?.looks ?? 0;
  }
  assert.deepEqual(found.slice(0, 8), [], found.length + ' looks put skin inside the TARDIS');
  assert.ok(mixed > 30, 'it still crosses with a fade where the fade fits (' + mixed + ' ticks mixed)');
  t.diagnostic(looks + ' looks at the Doctor, ' + mixed + ' of them in a fade');
});
