// The Heron's own tests: its floor plan joins up from the cage's gate to every deck, its gangway and
// hatches are shut to the feet in flight, its controls are whole, its rooms fit inside its hull, its
// porch has the cage's floor only once the lift is down and its gate open, and its flight is the
// same every time, cold on the berth and settled on its legs after landing.
//
//   node --test world/ships/heron/heron.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull's lettering and the screens are drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { standAt, walkStep } = await import('../../floorplan.js');
const { missedJoins } = await import('../testkit.mjs');
const { default: heron } = await import('../heron.js');
const plan = await import('./plan.js');
const { create } = await import('./burn.js');

const { DECKS, LAYOUT, STATE, PORCH, CAGE, GROW, THRESHOLD, OVERRUN, HALF, CORNER, GLASS, toRoom, toShip, halfAt, reachAt, course, flightState } = plan;
const rooms = heron.interior.plan;
const controls = heron.interior.controls;
const C = LAYOUT.cage;
const L = LAYOUT.ladder;

test("Heron's cage, gangway, hatch, airlock and mid deck join, and every deck's spawn joins its ladder", () => {
  const joins = [
    ['the cage from inside its gate to its middle', rooms, DECKS.cage, [C.gate + 0.3, 0], [C.mid, 0]],
    ['the cage at the top to the gangway', rooms, DECKS.mid, [C.mid, 0], [-4.0, 0]],
    ['the gangway through the crew hatch to the airlock', rooms, DECKS.mid, [-2.6, 0], [-1.7, 0]],
    ['the airlock through the inner hatch to the mid deck', rooms, DECKS.mid, [-1.2, 0], [-0.4, 0]],
    ['the mid deck to its ladder', rooms, DECKS.mid, [0.2, 0.35], [L.x, L.head]],
    ['the bay to its ladder', rooms, DECKS.bay, [0.25, -0.1], [L.x, L.head]],
    ['the flight deck from its spawn to the front of the seat', rooms, DECKS.flight, [-0.75, -0.75], [-0.75, 0.6]],
    ['the flight deck across the front of the seat', rooms, DECKS.flight, [-0.75, 0.6], [0.75, 0.6]],
    ['the flight deck beside the seat to the ladder', rooms, DECKS.flight, [0.75, 0.6], [L.x, L.head]],
  ];
  assert.deepEqual(missedJoins(joins), []);
});

test("Heron's plan has the lift, the airlock, the flight deck, the mid deck and the bay, one to a zone", () => {
  assert.deepEqual(rooms.areas.map((area) => area.id), ['lift', 'airlock', 'flight', 'mid', 'bay']);
  assert.deepEqual(rooms.areas.map((area) => area.zone), ['lift', 'airlock', 'flight', 'mid', 'bay']);
});

test("Heron's gangway, crew hatch and inner hatch have no floor in reach while the ship is off its berth", () => {
  const strips = [[-3.4, 0], [-2.2, 0], [-0.8, 0]];
  for (const [x, z] of strips) assert.ok(standAt(rooms, x, z, DECKS.mid), `floor at ${x} on the berth`);
  STATE.afloat = true;
  try {
    for (const [x, z] of strips) assert.equal(standAt(rooms, x, z, DECKS.mid), null, `no floor at ${x} in flight`);
  } finally {
    STATE.afloat = false;
  }
});

test("Heron's cage gate can be walked out through only while it is open, and not from the top of the ride", () => {
  const x = C.gate + 0.002;
  assert.equal(standAt(rooms, x, 0, DECKS.cage, false), null);
  assert.equal(standAt(rooms, x, 0, DECKS.cage, true)?.area, 'lift');
  assert.equal(standAt(rooms, x, 0, DECKS.mid, true), null, 'no way out of the cage at the hatch');
});

// The walk stuck here: the strip ran 5 mm past the gate, and a stride with no floor under it is not
// taken, so a stride out crossed only when it happened to land in those 5 mm, and the feet stood at
// the open gate (w-heron, 2026-11-29). Every stride out, of any length up to the longest a frame
// takes (4.2 m/s over a frame held to 0.05 s), from anywhere on the strip, must land past the gate,
// on the porch's floor, and none past the shut gate.
test("Heron's cage gate is crossed by every stride out, from anywhere on its strip, at any frame rate", () => {
  assert.ok(OVERRUN > 4.2 * 0.05, 'the overrun is longer than the longest stride');
  const standing = (x, z) => standAt(rooms, x, z, DECKS.cage, true);
  const onPorch = (x, y, z) => {
    const [hx, hy, hz] = toShip([x, y, z]);
    const at = PORCH.floor(hx, hz, 1);
    return at !== null && at !== undefined && Math.abs(at - hy) <= rooms.climb + 1e-6;
  };
  const stuck = [];
  for (const z of [-0.3, 0, 0.3]) {
    for (const turn of [-0.35, 0, 0.35]) {
      for (let x = C.gate + 0.2; x >= C.gate - 1e-9; x -= 0.0025) {
        for (let stride = 0.01; stride <= 0.21 + 1e-9; stride += 0.01) {
          const [dx, dz] = [-stride * Math.cos(turn), stride * Math.sin(turn)];
          const out = walkStep({ x, y: DECKS.cage, z }, dx, dz, standing, rooms);
          // A stride that ends short of the gate is still under way; one refused past it is stuck.
          if (x + dx < C.gate && !(out && out.x < C.gate)) stuck.push(`z ${z} x ${x.toFixed(4)} stride ${stride.toFixed(2)} turn ${turn}`);
          else if (out && out.x < C.gate && !onPorch(out.x, out.y, out.z)) stuck.push(`z ${z} x ${x.toFixed(4)} stride ${stride.toFixed(2)} turn ${turn}: off the porch`);
        }
      }
    }
  }
  assert.deepEqual(stuck.slice(0, 10), [], `${stuck.length} strides refused at the gate`);
  assert.equal(standAt(rooms, C.gate - 0.1, 0, DECKS.cage, false), null, 'no floor past the shut gate');
});

test('Heron has one helm seat, a depart and a home control, and no two controls share an id', () => {
  assert.equal(controls.filter((control) => control.act === 'sit' && control.seat?.helm).length, 1);
  assert.equal(controls.filter((control) => control.act === 'depart').length, 1);
  assert.equal(controls.filter((control) => control.act === 'home').length, 1);
  assert.equal(new Set(controls.map((control) => control.id)).size, controls.length);
});

test("Every one of Heron's lifts and ladders sets the owner down on a floor of the deck it goes to", () => {
  const go = controls.filter((control) => control.act === 'go');
  assert.ok(go.length >= 6, `${go.length} lifts and ladders`);
  for (const control of go) {
    const [x, y, z] = control.to.at;
    const at = standAt(rooms, x, z, y, true);
    assert.ok(at && Math.abs(at.y - y) < 1e-6, `${control.id} lands on a floor at ${y}`);
  }
});

test("Heron's rooms are its hull grown by GROW about the axis, and the cage's gate is the doorway", () => {
  const round = (v) => Math.round(v * 1000) / 1000;
  assert.deepEqual(toRoom([1, 2, 3]).map(round), [GROW, 2 * GROW, 3 * GROW].map(round));
  assert.deepEqual(THRESHOLD.ship, [CAGE.x0, CAGE.floor, 0]);
  assert.ok(Math.abs(THRESHOLD.room[1] - DECKS.cage) < 1e-9);
});

test("Every one of Heron's decks fits inside its hull, walls, chamfers and glazing, with a wall's thickness to spare", () => {
  const spare = 0.08;
  for (const deck of ['bay', 'mid', 'flight']) {
    for (const y of [DECKS[deck], plan.CEILING[deck]]) {
      const hull = y / GROW;
      const outer = halfAt(hull) * GROW;
      assert.ok(HALF[deck] + spare <= outer, `${deck} at ${y}: wall ${HALF[deck]} inside ${outer.toFixed(3)}`);
      // Across a corner: the deck's chamfer against the hull's.
      const a = Math.PI / 4;
      const corner = ((2 * HALF[deck] - CORNER) / Math.SQRT2) + spare;
      assert.ok(corner <= reachAt(hull, a) * GROW, `${deck} at ${y}: chamfer inside the hull's`);
    }
  }
  assert.ok(GLASS.canopy.x <= HALF.flight - CORNER, 'the canopy lies on the +z wall');
  assert.ok(GLASS.chin.x[1] <= HALF.flight - CORNER, 'the chin windows lie on the +z wall');
});

test("Heron's porch has the cage's floor only once the lift is down and its gate well open", () => {
  const x = CAGE.x0 + 0.2;
  assert.equal(PORCH.floor(x, 0, 0), null);
  assert.equal(PORCH.floor(x, 0, 1), CAGE.floor);
  const kept = STATE.deployed;
  STATE.deployed = 0.5;
  try {
    assert.equal(PORCH.floor(x, 0, 1), null);
  } finally {
    STATE.deployed = kept;
  }
  assert.equal(PORCH.floor(-8, 0, 0), 0);
});

test("Heron's course climbs, pitches over, flips to tail first and brakes, the same every time", () => {
  assert.deepEqual(course(0.37), course(0.37));
  assert.equal(course(0).pitch, 0);
  assert.ok(Math.abs(course(0.4).pitch - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(course(1).pitch - (3 * Math.PI) / 2) < 1e-9);
  assert.equal(course(0).main, 1);
  assert.ok(course(0.8).main > 0.9, 'the braking burn');
  assert.ok(course(1).main < 0.01, 'coasting at the end');
  assert.deepEqual(['climb', 'pitch', 'cruise', 'flip', 'brake', 'coast'].map((leg) => [0.05, 0.2, 0.4, 0.6, 0.8, 0.97].some((p) => course(p).leg === leg)), [true, true, true, true, true, true]);
});

test('The Heron is cold and on its legs on the berth, lit as it lifts, and settled with its engine cut after landing', () => {
  const docked = flightState({ phase: 'docked' }, 3);
  assert.equal(docked.main, 0);
  assert.equal(docked.stroke, 1);
  const lifting = flightState({ phase: 'lift', flight: 0.5 }, 3);
  assert.ok(lifting.main > 0.8 && lifting.stroke < 0.5, JSON.stringify(lifting));
  const landed = flightState({ phase: 'land', flight: 0 }, 3);
  assert.ok(landed.main < 0.01 && landed.stroke === 1, JSON.stringify(landed));
});

test("Heron's flight effect builds, draws at every point of its course, and lets go of what it made", () => {
  const effect = create({ outbound: true });
  assert.equal(effect.seconds, plan.FLIGHT.seconds);
  for (const p of [0, 0.2, 0.4, 0.6, 0.8, 1]) effect.frame(p, null, true);
  effect.dispose();
  const home = create({ outbound: false });
  home.frame(0.5, null, false);
  home.dispose();
});

// The engine end on a hull group of its own, as body.js builds it.
async function engineEnd() {
  const { THREE } = await import('../../../storyboard/rig.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const { PAINT, ACCENT } = await import('./kit.js');
  const engine = await import('./engine.js');
  const g = new THREE.Group();
  const own = engine.build(g, kit(ACCENT, PAINT));
  return { THREE, engine, g, own };
}

test("Heron's engine end and ground equipment keep within their triangles, and what stays on the berth is ground equipment", async () => {
  const { g, own } = await engineEnd();
  let triangles = 0;
  g.traverse((made) => {
    if (made.isMesh) triangles += (made.geometry.index ? made.geometry.index.count : made.geometry.attributes.position.count) / 3;
  });
  assert.ok(triangles <= plan.HULL.engine, `${triangles} triangles`);
  assert.ok(own.ground.userData.ground && own.deck.userData.ground, 'the equipment and the deck effects are ground groups');
  for (const name of ['blast', 'hazard', 'steel', 'cart', 'ring']) assert.ok(own.ground.getObjectByName(`hn-engine-${name}`), `${name} is on the berth`);
  for (const made of [own.ground, own.deck]) assert.equal(made.parent, g, 'a ground group hangs straight off the hull group, as body.flying() looks for it');
});

test("Heron's engine is dark and its burn shrunk to nothing on the berth, and lights with the take-off", async () => {
  const { THREE, engine, g, own } = await engineEnd();
  engine.burn(own, flightState({ phase: 'docked' }, 3), 3);
  assert.deepEqual(engine.shown(own).map((made) => made.name), []);
  g.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(g);
  assert.ok(bounds.min.y > -0.01, `nothing under the deck (${bounds.min.y})`);
  engine.burn(own, flightState({ phase: 'lift', flight: 0.1 }, 3), 3);
  assert.ok(own.billows[0].visible && !own.shells[0].visible, 'vapour before ignition');
  engine.burn(own, flightState({ phase: 'lift', flight: 0.5 }, 3), 3);
  assert.ok(own.shells.every((shell) => shell.visible) && own.light.intensity > 0, 'the plume and the light while it burns');
  engine.burn(own, flightState({ phase: 'land', flight: 0 }, 3), 3);
  assert.deepEqual(engine.shown(own).map((made) => made.name), [], 'cut after landing');
});

test("Heron's burn lights the deck and the fins' undersides, and the deck pool and fan of fire show under it", async () => {
  const { engine, own } = await engineEnd();
  engine.burn(own, { phase: 'lift', main: 0.8, wash: 1 }, 4);
  const names = engine.shown(own).map((made) => made.name);
  for (const name of ['fin-glow', 'pool', 'splash', 'skirl']) assert.ok(names.includes(`hn-engine-${name}`), `${name} shows in the burn`);
  assert.ok(own.fins.material.opacity > 0.3, `the fins lit from under (${own.fins.material.opacity})`);
  assert.ok(own.base.material.emissiveIntensity > 0.2, 'the base plate lit from under');
});

test("Heron's plume in vacuum is fainter, and its light weaker, than the same burn in air", async () => {
  const { engine, own } = await engineEnd();
  engine.burn(own, { phase: 'lift', main: 1 }, 4);
  const air = { core: own.shells[0].material.opacity, light: own.light.intensity, fins: own.fins.material.opacity };
  engine.burn(own, { phase: 'orbit', main: 1 }, 4);
  assert.ok(own.shells[0].material.opacity < air.core / 2, 'the core fainter');
  assert.ok(own.light.intensity < air.light / 2, 'the light weaker');
  assert.ok(own.fins.material.opacity < air.fins, 'the fins barely lit');
  assert.ok(!own.diamonds.visible, 'no shock diamonds in vacuum');
});

test("Heron's bell stays dull red after the cut on landing while nothing else of the burn shows", async () => {
  const { engine, own } = await engineEnd();
  engine.burn(own, { phase: 'land', main: 0, stroke: 1 }, 4);
  assert.ok(own.inside.material.emissiveIntensity > 0.3, 'the bell still hot');
  assert.equal(own.light.intensity, 0, 'the light out');
  assert.deepEqual(engine.shown(own).map((made) => made.name), [], 'nothing of the burn');
});

test("Heron's umbilical arm swings clear as the engine lights and back home on the berth", async () => {
  const { engine, own } = await engineEnd();
  engine.burn(own, { phase: 'docked' }, 1);
  engine.burn(own, { phase: 'docked' }, 9);
  assert.ok(Math.abs(own.arm.rotation.y) < 1e-6, 'home on the berth');
  engine.burn(own, { phase: 'lift', main: 0.6 }, 10);
  assert.ok(own.arm.rotation.y > 1, `swung clear in the lift (${own.arm.rotation.y})`);
  engine.burn(own, { phase: 'docked' }, 20);
  assert.ok(own.arm.rotation.y > 1, 'still clear the moment it is back');
  engine.burn(own, { phase: 'docked' }, 25);
  assert.ok(Math.abs(own.arm.rotation.y) < 1e-6, 'home again');
});

test("Heron's engine is cold on the berth at main 0, whatever ran before", async () => {
  const { engine, own } = await engineEnd();
  engine.burn(own, { phase: 'lift', main: 1, wash: 1 }, 4);
  for (const t of [5, 30, 400]) {
    engine.burn(own, { phase: 'docked', main: 0 }, t);
    assert.deepEqual(engine.shown(own).map((made) => made.name), [], `nothing shows at ${t}`);
    assert.equal(own.light.intensity, 0, 'the light out');
    assert.equal(own.inside.material.emissiveIntensity, 0, 'the bell cold');
    assert.equal(own.base.material.emissiveIntensity, 0, 'the base unlit');
  }
});

// The hull's three parts, each built alone into a group of its own, and the triangles each holds.
async function hullParts() {
  const { THREE } = await import('../../../storyboard/rig.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const { viewOf } = await import('./kit.js');
  const m = kit(heron.accent, heron.paint);
  const parts = { hull: await import('./hull.js'), engine: await import('./engine.js'), lift: await import('./lift.js') };
  const made = {};
  for (const [name, part] of Object.entries(parts)) {
    const g = new THREE.Group();
    const own = (name === 'lift' ? part.outside : part.build)(g, m, viewOf(g));
    let triangles = 0;
    g.traverse((child) => {
      if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
    });
    made[name] = { g, own, triangles: Math.round(triangles) };
  }
  return made;
}

// The hull's skin is the model Blender wrote (hull.glb), held to the budget its measures declare;
// what each part still builds in code beside it keeps to its share of plan.js HULL.
test("Heron's hull parts each keep to their share of the hull's triangles (plan.js HULL)", async () => {
  const { readFileSync } = await import('node:fs');
  const made = await hullParts();
  const count = (object) => {
    let triangles = 0;
    object?.traverse((child) => {
      if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
    });
    return Math.round(triangles);
  };
  const measures = readFileSync(new URL('./blender/measures.py', import.meta.url), 'utf8');
  const budget = Number(/^BUDGET = (\d+)/m.exec(measures)?.[1]);
  const model = count(made.hull.g.getObjectByName('hull.glb'));
  assert.ok(model > 0 && budget > 0, 'the hull drawn from its model, which declares a budget');
  assert.ok(model <= budget, `the model has ${model} of its ${budget}`);
  const coded = { ...Object.fromEntries(Object.entries(made).map(([name, part]) => [name, part.triangles])), hull: made.hull.triangles - model };
  for (const [name, most] of Object.entries(plan.HULL)) assert.ok(coded[name] <= most, `${name} has ${coded[name]} of its ${most}`);
  assert.ok(Object.values(coded).reduce((sum, triangles) => sum + triangles, 0) <= 12000, 'what is built in code within its 12,000');
});

// The way aboard outside (lift.js): the lift built into a hull group that, as the world's has, holds
// ground equipment (stock.js ground) built before it; its own parts; and where a piece of it lies in
// the hull's coordinates.
async function liftHull() {
  const { THREE } = await import('../../../storyboard/rig.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const { ground } = await import('../stock.js');
  const { viewOf } = await import('./kit.js');
  const lift = await import('./lift.js');
  const g = new THREE.Group();
  ground(g).add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
  const own = lift.outside(g, kit(heron.accent, heron.paint), viewOf(g));
  const rails = own.lift.getObjectByName('hn-recess-rails');
  const boxOf = (object) => {
    g.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(object);
  };
  return { THREE, g, own, rails, boxOf, lift };
}

// Whether the hull's lift lies stowed: the cage folded inside the recess's cut and no further out than
// the face, the booms flat against the face, the falls gone and the hatch shut.
function assertStowed({ own, boxOf }, where) {
  const { RECESS, BOOM, SILL } = plan;
  const cage = boxOf(own.cage.carrier);
  assert.ok(cage.min.x > -halfAt(RECESS.y[0]) - 0.02, `${where}: the cage's outer face is flush with the face (${cage.min.x.toFixed(3)})`);
  assert.ok(cage.max.x < -halfAt(RECESS.y[1]) + RECESS.deep, `${where}: the cage is inside the recess's back (${cage.max.x.toFixed(3)})`);
  assert.ok(cage.min.y > RECESS.y[0] && cage.max.y < RECESS.y[1], `${where}: the cage is within the recess's height (${cage.min.y.toFixed(2)} to ${cage.max.y.toFixed(2)})`);
  assert.ok(Math.abs(cage.min.z) <= RECESS.z && Math.abs(cage.max.z) <= RECESS.z, `${where}: the cage is within the recess's width`);
  for (const boom of own.booms) {
    const box = boxOf(boom);
    assert.ok(box.min.x > -halfAt(box.min.y) - 0.25 && box.max.y <= BOOM.y + 0.1, `${where}: a boom lies flat against the face (${box.min.x.toFixed(2)} at y ${box.min.y.toFixed(2)})`);
  }
  assert.ok(own.falls.every((fall) => !fall.made.visible), `${where}: no falls hang`);
  const door = boxOf(own.door.hinge);
  assert.ok(door.min.x > -halfAt(SILL) - 0.06, `${where}: the hatch is shut flush (${door.min.x.toFixed(3)})`);
}

test("Heron's berthed lift stows flush into its recess in every phase but docked, and lets itself down again docked", async () => {
  const built = await liftHull();
  const { own, lift } = built;
  const kept = STATE.deployed;
  try {
    for (const phase of ['lift', 'jump', 'drop', 'land', 'orbit']) {
      lift.stow(0, own, {}, true, 1);
      for (let t = 0; t < 10; t += 0.05) lift.stow(t, own, { phase });
      assert.equal(own.k, 0, `stowed in ${phase}`);
      assert.equal(STATE.deployed, 0, `the porch has no cage in ${phase}`);
      assertStowed(built, phase);
    }
    for (let t = 10; t < 20; t += 0.05) lift.stow(t, own, { phase: 'docked' });
    assert.equal(own.k, 1, 'let down on the berth');
    const cage = built.boxOf(own.cage.carrier);
    assert.ok(cage.min.y < CAGE.floor + 0.01 && cage.min.x < CAGE.x0 + 0.05, 'the cage down on the deck at its place');
  } finally {
    STATE.deployed = kept;
  }
});

test("A Heron hull shown with no berth under it (built afresh for orbit) stows its lift by itself, and one on its berth keeps it down", async () => {
  const built = await liftHull();
  const { own, rails, g } = built;
  assert.ok(rails && rails.frustumCulled === false, 'the recess rails watch every picture');
  assert.ok(own.ground.length > 0, "the lift knows the hull's ground equipment");
  rails.onBeforeRender();
  assert.equal(own.k, 1, 'on its berth, its ground equipment in view: still down');
  const kept = STATE.deployed;
  for (const child of g.children) if (child.userData.ground) child.visible = false;   // as index.js hideGround does
  rails.onBeforeRender();
  assert.equal(own.k, 0, 'no berth under it: stowed');
  assert.equal(STATE.deployed, kept, "and STATE.deployed, the berthed hull's, left alone");
  assertStowed(built, 'off its berth');
});

test("The flying Heron's lift is stowed flush and never writes STATE.deployed", async () => {
  const { THREE } = await import('../../../storyboard/rig.js');
  const { flying } = await import('./body.js');
  const { kit } = await import('../../../storyboard/shipkit.js');
  const kept = STATE.deployed;
  const { group, parts } = flying(kit(heron.accent, heron.paint));
  assert.equal(parts.lift.k, 0, 'stowed');
  assert.equal(STATE.deployed, kept, 'STATE.deployed untouched');
  const boxOf = (object) => {
    group.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
    return new THREE.Box3().setFromObject(object).applyMatrix4(inverse);
  };
  assertStowed({ own: parts.lift, boxOf }, 'flying');
});

test("Heron's cage has a grooved sheave at each end of its overhead beam, and each fall runs from a boom's sheave down to a sheave's rim", async () => {
  const { THREE, own, boxOf } = await liftHull();
  const sheaves = [];
  own.cage.carrier.traverse((child) => {
    if (child.name === 'hn-cage-sheave') sheaves.push(child);
  });
  assert.equal(sheaves.length, 2, 'two sheaves, one at each end');
  for (const sheave of sheaves) {
    assert.equal(sheave.geometry.type, 'LatheGeometry', 'turned, not a prism');
    const radii = sheave.geometry.parameters.points.map((p) => p.x);
    const rim = Math.max(...radii);
    assert.ok(radii.filter((r) => r < rim * 0.8 && r > rim * 0.5).length >= 2, 'with two grooves cut into its rim');
  }
  const ends = sheaves.map((sheave) => boxOf(sheave).getCenter(new THREE.Vector3()));
  const tip = (fall, s) => fall.made.position.clone().addScaledVector(new THREE.Vector3(0, s, 0).applyQuaternion(fall.made.quaternion), fall.made.scale.y / 2);
  for (const fall of own.falls) {
    const [top, bottom] = [tip(fall, 1), tip(fall, -1)].sort((a, b) => b.y - a.y);
    assert.ok(fall.made.visible, 'the falls hang while the lift is down');
    assert.ok(Math.abs(top.y - plan.SHEAVE) < 0.01, `a fall leaves a boom's sheave (${top.y.toFixed(3)})`);
    assert.ok(ends.some((end) => Math.abs(end.x - bottom.x) < 0.01 && Math.abs(end.y - bottom.y) < 0.01), "and comes to a cage sheave's rim");
    assert.ok(Math.abs(top.x - bottom.x) < 0.01, 'hanging plumb along the cage');
  }
});

test("Heron's airlock suits hang empty from their racks, boots clear of the deck, each helmet on a shelf of its own", async () => {
  const { THREE } = await import('../../../storyboard/rig.js');
  const lift = await import('./lift.js');
  const zones = { lift: new THREE.Group(), airlock: new THREE.Group() };
  lift.build({ zones });
  zones.airlock.updateMatrixWorld(true);
  const lowest = new THREE.Box3();
  zones.airlock.traverse((child) => {
    if (child.isMesh && child.name.startsWith('hn-suit-')) lowest.union(new THREE.Box3().setFromObject(child));
  });
  assert.ok(lowest.min.y > DECKS.mid + 0.12, `nothing of a suit or its rack stands on the deck (lowest ${(lowest.min.y - DECKS.mid).toFixed(2)} over it)`);
  const helmets = zones.airlock.children.filter((child) => child.isMesh && child.geometry.type === 'SphereGeometry' && child.geometry.parameters.phiLength === 2 * Math.PI);
  assert.equal(helmets.length, 2, 'two helmets');
  for (const helmet of helmets) {
    const near = LAYOUT.suits.find(([, z]) => Math.sign(z) === Math.sign(helmet.position.z));
    assert.ok(Math.hypot(helmet.position.x - near[0], helmet.position.z - near[1]) > 0.4, 'the helmet is off the suit, on its shelf');
    assert.ok(helmet.position.y > DECKS.mid + 1.9, 'up on its shelf over head height');
  }
  const z = (part) => new THREE.Box3().setFromObject(zones.airlock.getObjectByName(part)).getCenter(new THREE.Vector3()).z;
  assert.ok(Math.abs(z('hn-suit-dark')) < Math.abs(z('hn-suit-suit')), 'each backpack frame faces into the room');
});

test("Heron's lift keeps to its budgets: the lift and airlock zones, their lights, and the part", async () => {
  const { THREE } = await import('../../../storyboard/rig.js');
  const lift = await import('./lift.js');
  const zones = { lift: new THREE.Group(), airlock: new THREE.Group() };
  lift.build({ zones });
  const count = (root) => {
    let triangles = 0;
    let lights = 0;
    root.traverse((child) => {
      if (child.isMesh) triangles += (child.geometry.index ? child.geometry.index.count : child.geometry.attributes.position.count) / 3;
      if (child.isPointLight) lights += 1;
    });
    return { triangles, lights };
  };
  const [up, lock] = [count(zones.lift), count(zones.airlock)];
  const area = (id) => rooms.areas.find((entry) => entry.id === id);
  assert.ok(up.triangles <= area('lift').budget && up.lights <= area('lift').lights, `the lift zone: ${up.triangles} triangles, ${up.lights} lights`);
  assert.ok(lock.triangles <= area('airlock').budget && lock.lights <= area('airlock').lights, `the airlock: ${lock.triangles} triangles, ${lock.lights} lights`);
  assert.ok(up.triangles + lock.triangles <= plan.BUDGET.lift, 'the lift part within its budget');
});

test("Heron's legs settle as its weight comes on, it holds still on the berth, and its radiators open only in orbit", async () => {
  const { hull: { own } } = await hullParts();
  const hull = await import('./hull.js');
  hull.idle(0, own, flightState({ phase: 'lift', flight: 0.9 }, 0));
  assert.ok(Math.abs(own.legs.position.y + plan.FINS.stroke) < 1e-9, 'the struts out, off the deck');
  hull.idle(1, own, flightState({ phase: 'docked' }, 1));
  assert.equal(own.legs.position.y, 0, 'the struts pressed in on the berth');
  assert.ok([own.root.rotation.x, own.root.rotation.z, ...own.root.position.toArray()].every((v) => Math.abs(v) < 1e-9), 'no sway on the berth');
  const angle = (r) => 2 * Math.acos(Math.min(1, Math.abs(r.pivot.quaternion.w)));
  for (let t = 2; t < 9; t += 0.1) hull.idle(t, own, flightState({ phase: 'orbit' }, t));
  assert.ok(own.radiators.every((r) => Math.abs(angle(r) - plan.RADIATORS.open) < 1e-6), 'open in orbit');
  for (let t = 9; t < 16; t += 0.1) hull.idle(t, own, flightState({ phase: 'docked' }, t));
  assert.ok(own.radiators.every((r) => angle(r) < 1e-6), 'folded flat on the berth');
});

// The mid deck, the equipment bay and the ladder's head, built alone into a zone each.
async function deckRooms() {
  const { THREE } = await import('../../../storyboard/rig.js');
  const deck = await import('./deck.js');
  const zones = Object.fromEntries(['mid', 'bay', 'flight'].map((name) => [name, new THREE.Group()]));
  const own = deck.build({ zones });
  for (const zone of Object.values(zones)) zone.updateMatrixWorld(true);
  return { THREE, deck, zones, own };
}

test("Heron's ladder, bunk, cover, galley, docking hatch and finds controls each name a part built in its own deck", async () => {
  const { deck, zones } = await deckRooms();
  const where = {
    'ladder-bay-up': 'bay', 'ladder-mid-down': 'mid', 'ladder-mid-up': 'mid', 'ladder-flight-down': 'flight', bunk: 'bay', 'engine-cover': 'bay', galley: 'mid',
    'docking-hatch': 'mid', 'flight-log': 'mid', thermos: 'mid', 'stowage-net': 'mid',
  };
  assert.deepEqual(deck.controls.map((c) => c.id), Object.keys(where));
  for (const c of deck.controls) assert.ok(zones[where[c.id]].getObjectByName(c.part), `${c.id} has ${c.part} in the ${where[c.id]}`);
});

// The triangles of every mesh under `root` whose name passes `keep`, as lists of three points.
function trianglesOf(THREE, root, keep = () => true) {
  const out = [];
  root.updateMatrixWorld(true);
  root.traverse((made) => {
    if (!made.isMesh || !made.material.visible || !keep(made.name)) return;
    const p = made.geometry.attributes.position;
    for (let i = 0; i + 2 < p.count; i += 3) out.push([0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k).applyMatrix4(made.matrixWorld)));
  });
  return out;
}

test("Heron's docking hatch turns its wheel and lifts its dogs, then dogs home again and never opens", async () => {
  const { THREE, deck, own } = await deckRooms();
  const hatch = deck.controls.find((c) => c.id === 'docking-hatch');
  assert.ok(!hatch.act, 'it does nothing but move: nothing is docked');
  assert.match(hatch.tip(own), /nothing docked/);
  const nose = (dog) => new THREE.Box3().setFromObject(dog).min.x;
  const shut = own.dogs.map(nose);
  hatch.move(0.45, own);
  assert.ok(Math.abs(own.wheel.rotation.x) > Math.PI, `the wheel turned ${own.wheel.rotation.x}`);
  own.dogs.forEach((dog, k) => assert.ok(nose(dog) < shut[k] - 0.03, `dog ${k + 1} lifted off the rim into the room`));
  hatch.move(1, own);
  assert.ok(Math.abs(own.wheel.rotation.x) < 1e-9, 'the wheel back');
  own.dogs.forEach((dog, k) => assert.ok(Math.abs(nose(dog) - shut[k]) < 1e-6, `dog ${k + 1} home`));
});

test("Heron's flight log opens to its page and shuts, the thermos lifts and stands back, the net's load settles", async () => {
  const { deck, own } = await deckRooms();
  const control = (id) => deck.controls.find((c) => c.id === id);
  control('flight-log').move(0.5, own);
  assert.ok(own.logCover.rotation.z < -3, 'the cover lies open past its spine');
  control('flight-log').move(1, own);
  assert.ok(Math.abs(own.logCover.rotation.z) < 1e-9, 'shut');
  const rest = own.thermos.position.y;
  control('thermos').move(0.5, own);
  assert.ok(own.thermos.position.y > rest + 0.05 && own.thermos.rotation.x > 0.2, 'picked up and tipped');
  control('thermos').move(1, own);
  assert.ok(Math.abs(own.thermos.position.y - rest) < 1e-9 && Math.abs(own.thermos.rotation.x) < 1e-9, 'stood back');
  control('stowage-net').move(0.15, own);
  assert.ok(Math.abs(own.load.position.y) > 0.01, 'the load shifts');
  control('stowage-net').move(1, own);
  assert.ok(Math.abs(own.load.position.y) < 1e-9, 'settled');
});

test("Heron's mid deck has its light strip round the walls under the portholes, broken only at the docking hatch and the galley", async () => {
  const { THREE, zones } = await deckRooms();
  const lit = trianglesOf(THREE, zones.mid, (name) => name === 'hn-deck-mid-strip').flat().filter((p) => p.y < plan.CEILING.mid - 0.5);
  const port = GLASS.ports.y - GLASS.ports.r - 0.09;
  assert.ok(lit.length > 0 && lit.every((p) => p.y < port && p.y > DECKS.mid + 1.0), 'the strip runs under the ports\' bezels');
  const on = (test) => lit.some(test);
  assert.ok(on((p) => p.z > HALF.mid - 0.05), 'on the +z wall under the ports');
  assert.ok(on((p) => p.x < LAYOUT.airlock.wall[1] + 0.05), 'across the airlock wall');
  assert.ok(on((p) => p.x > HALF.mid - 0.05 && Math.abs(p.z) > 0.95), 'on the +x wall either side of the docking hatch');
  assert.ok(!on((p) => p.x > HALF.mid - 0.05 && Math.abs(p.z) < 0.9), 'not across the docking hatch');
});

test("Heron's mid deck bench is topped in wood slats and its ladder well has grab poles to the ceiling", async () => {
  const { THREE, zones } = await deckRooms();
  const tops = trianglesOf(THREE, zones.mid, (name) => name === 'hn-deck-mid-wood').filter((t) => t.every((p) => Math.abs(p.y - LAYOUT.bench.top) < 1e-4));
  assert.equal(tops.length, 10, 'five slat tops');
  const W = LAYOUT.well;
  for (const x of [W.x[0] - 0.06, W.x[1] + 0.06]) {
    const pole = trianglesOf(THREE, zones.mid, (name) => name === 'hn-deck-mid-rail').flat().filter((p) => Math.hypot(p.x - x, p.z - (W.z[1] + 0.04)) < 0.03);
    assert.ok(Math.max(...pole.map((p) => p.y)) > plan.CEILING.mid - 0.01, `a pole at x ${x} reaches the ceiling`);
  }
});

test("Heron's equipment bay ceiling carries ribs, cable trays and a duct, not one plain surface", async () => {
  const { THREE, zones } = await deckRooms();
  const top = plan.CEILING.bay;
  const hung = trianglesOf(THREE, zones.bay, (name) => name.startsWith('hn-deck-bay-')).filter((t) => t.every((p) => p.y < top - 0.005 && p.y > top - 0.42 && Math.abs(p.x) < HALF.bay - 0.35 && Math.abs(p.z) < HALF.bay - 0.35));
  const across = new Set(hung.map((t) => Math.round(t[0].z * 4)));
  assert.ok(hung.length > 800, `${hung.length} triangles hang under the ceiling`);
  assert.ok(across.size > 10, 'spread fore and aft over the ceiling');
});

test("Heron's mid deck and bay keep within their triangles and lights, and the deck part within its budget", async () => {
  const { THREE, zones } = await deckRooms();
  const counts = Object.fromEntries(Object.entries(zones).map(([name, zone]) => [name, trianglesOf(THREE, zone).length]));
  const lights = (zone) => {
    let n = 0;
    zone.traverse((made) => (n += made.isLight ? 1 : 0));
    return n;
  };
  for (const area of plan.AREAS.deck) {
    assert.ok(counts[area.zone] <= area.budget, `${area.zone}: ${counts[area.zone]} of ${area.budget}`);
    assert.equal(lights(zones[area.zone]), area.lights);
  }
  assert.ok(counts.mid + counts.bay + counts.flight <= plan.BUDGET.deck, `${counts.mid + counts.bay + counts.flight} of ${plan.BUDGET.deck}`);
});

test("Heron's two portholes are windows over the bench at GLASS.ports, facing into the mid deck", async () => {
  const { THREE, zones } = await deckRooms();
  const ports = [];
  zones.mid.traverse((made) => {
    if (made.userData.outside === 'window') ports.push(made);
  });
  assert.equal(ports.length, GLASS.ports.x.length);
  const at = ports.map((port) => new THREE.Box3().setFromObject(port).getCenter(new THREE.Vector3()));
  for (const [k, x] of GLASS.ports.x.entries()) {
    const near = at.find((p) => Math.abs(p.x - x) < 0.02);
    assert.ok(near, `a port at x ${x}`);
    assert.ok(Math.abs(near.y - GLASS.ports.y) < 0.02, `port ${k} at its height`);
    assert.ok(near.x > LAYOUT.bench.x[0] && near.x < LAYOUT.bench.x[1], `port ${k} over the bench`);
  }
});

test("Heron's strip lights go red in a burn and come back when the engine is cut, and the racks' lamps blink", async () => {
  const { deck, own } = await deckRooms();
  const { lamps, LAMPS } = await import('./kit.js');
  const strip = lamps().strip.color;
  const kept = STATE.now;
  try {
    STATE.now = { main: 0 };
    deck.idle(1, own);
    assert.equal(strip.getHexString(), LAMPS.strip.slice(1).toLowerCase());
    STATE.now = { main: 1 };
    deck.idle(1, own);
    assert.equal(strip.getHexString(), LAMPS.night.slice(1).toLowerCase());
    assert.ok(own.lights.length === 4 && own.lights.every(({ light }) => light.color.r > light.color.b), 'the lamps take the red');
    STATE.now = { main: 0 };
    const seen = new Set();
    for (let t = 0; t < 4; t += 0.05) {
      deck.idle(t, own);
      seen.add(own.blink.map(({ material }) => material.color.getHexString()).join());
    }
    assert.equal(strip.getHexString(), LAMPS.strip.slice(1).toLowerCase());
    assert.ok(seen.size > 2, `${seen.size} patterns of the status lamps`);
  } finally {
    STATE.now = kept;
    deck.idle(0, own);
  }
});

test("Heron's engine cover lifts on its handle on the berth and stays locked in flight", async () => {
  const { deck, own } = await deckRooms();
  const cover = deck.controls.find((c) => c.id === 'engine-cover');
  cover.move(0.5, own);
  assert.ok(own.cover.position.y > DECKS.bay + 0.02, 'lifted on the berth');
  STATE.afloat = true;
  try {
    cover.move(0.5, own);
    assert.equal(own.cover.position.y, DECKS.bay);
    assert.match(cover.tip(own), /locked/);
  } finally {
    STATE.afloat = false;
    cover.move(1, own);
  }
});

// The flight deck built on its own, in a zone of its own, and a frame of it run at a moment of
// flight (plan.js STATE.now, as the voyage sets it).
async function flightDeck() {
  const { THREE } = await import('../../../storyboard/rig.js');
  const cockpit = await import('./cockpit.js');
  const zone = new THREE.Group();
  const own = cockpit.build({ zones: { flight: zone } });
  zone.updateMatrixWorld(true);
  const at = (state, t) => {
    STATE.now = state;
    cockpit.idle(t, own, {});
    STATE.now = null;
  };
  return { THREE, cockpit, zone, own, at };
}

test("The Heron's flight deck instruments follow the flight: ball, tapes, fuel, gear lamps and program", async () => {
  const { own, at } = await flightDeck();
  at(flightState({ phase: 'docked' }, 1), 1);
  const docked = { ball: own.ball.rotation.x, alt: own.alt.offset.y, rate: own.rate.offset.y, fuel: own.fuel.scale.y, gear: own.gearLamp.color.getHexString(), shown: own.display.shown };
  at(flightState({ phase: 'jump' }, 2, 0.4), 2);
  const cruise = { ball: own.ball.rotation.x, alt: own.alt.offset.y, rate: own.rate.offset.y, fuel: own.fuel.scale.y, gear: own.gearLamp.color.getHexString(), shown: own.display.shown };
  assert.ok(Math.abs(docked.ball) < 0.05, `the ball level on the berth: ${docked.ball}`);
  assert.ok(Math.abs(cruise.ball + Math.PI / 2) < 0.1, `the ball pitched over in the cruise: ${cruise.ball}`);
  assert.ok(cruise.alt > docked.alt + 0.3, 'the altitude tape runs up');
  assert.notEqual(cruise.rate, docked.rate, 'the rate tape moves');
  assert.ok(cruise.fuel < docked.fuel, 'fuel falls');
  assert.notEqual(cruise.gear, docked.gear, 'the gear lamps go out with the legs up');
  assert.match(docked.shown, /"prog":"00"/);
  assert.match(cruise.shown, /"prog":"30"/);
});

test("The Heron's flight deck has five canopy panes and the overhead window onto outside, and one panel screen", async () => {
  const { zone } = await flightDeck();
  const outside = [];
  zone.traverse((o) => o.userData.outside && outside.push([o.name, o.userData.outside]));
  assert.equal(outside.filter(([, kind]) => kind === 'window').length, 6, JSON.stringify(outside));
  assert.deepEqual(outside.filter(([, kind]) => kind === 'screen').map(([name]) => name), ['hn-monitor']);
});

test("Nothing solid on the Heron's flight deck comes within a quarter metre of the seated pilot's eye", async () => {
  const { THREE, zone } = await flightDeck();
  const eye = new THREE.Vector3(...plan.HELM.eye);
  const v = new THREE.Vector3();
  let near = Infinity;
  zone.traverse((o) => {
    if (!o.isMesh || o.material.visible === false || o.userData.outside) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 1) near = Math.min(near, v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).distanceTo(eye));
  });
  assert.ok(near > 0.25, `nearest ${near.toFixed(3)} m`);
});

test("The Heron's helm seat swings far enough to be seen in its yoke as the ship pitches over, and comes back level", async () => {
  const { own, at } = await flightDeck();
  let most = 0;
  for (let t = 0; t <= 20; t += 0.05) {
    at(flightState({ phase: 'jump' }, t, t / 20), t);
    most = Math.max(most, Math.abs(own.seat.rotation.x));
  }
  assert.ok(most > 0.2 && most <= 0.3, `swing ${most.toFixed(3)} rad`);
  for (let t = 20; t <= 30; t += 0.05) at(flightState({ phase: 'docked' }, t), t);
  assert.ok(Math.abs(own.seat.rotation.x) < 0.005, 'level again on the berth');
});

test("The Heron's flight deck overhead lamps go red and dim in a burn and white again after it", async () => {
  const { own, at } = await flightDeck();
  const [lamp] = own.lamps;
  at(flightState({ phase: 'jump' }, 1, 0.05), 1);
  assert.ok(lamp.color.r > lamp.color.g * 1.3 && lamp.intensity < 4, `red in the burn: ${lamp.color.getHexString()} at ${lamp.intensity}`);
  at(flightState({ phase: 'docked' }, 2), 2);
  assert.ok(Math.abs(lamp.color.r - lamp.color.g) < 0.05 && lamp.intensity === 5, `white on the berth: ${lamp.color.getHexString()}`);
});

test("From the helm seat nothing on the shelf hides the Heron's readouts: the guidance computer's registers, the clock, the tapes, fuel and the screen", async () => {
  const { THREE, zone } = await flightDeck();
  const eye = new THREE.Vector3(...plan.HELM.eye);
  const solid = [];
  zone.traverse((o) => o.isMesh && o.material.visible !== false && o.userData.outside !== 'window' && solid.push(o));
  const ray = new THREE.Raycaster();
  const hidden = [];
  // Each readout's corners, a little in from its edges, and its middle.
  for (const name of ['hn-flight-dsky', 'hn-flight-clock', 'hn-flight-alt', 'hn-flight-rate', 'hn-monitor']) {
    const face = zone.getObjectByName(name);
    const { width, height } = face.geometry.parameters;
    for (const [a, b] of [[0, 0], [-0.4, -0.42], [0.4, -0.42], [-0.4, 0.42], [0.4, 0.42]]) {
      const to = new THREE.Vector3(a * width, b * height, 0).applyMatrix4(face.matrixWorld);
      ray.set(eye, to.clone().sub(eye).normalize());
      ray.far = to.distanceTo(eye) + 0.01;
      const [first] = ray.intersectObjects(solid, false);
      if (first?.object !== face) hidden.push(`${name} [${a}, ${b}] behind ${first?.object.name}`);
    }
  }
  assert.deepEqual(hidden, []);
});

test("Every control of the Heron's flight deck has its part on the deck", async () => {
  const { cockpit, zone } = await flightDeck();
  const missing = cockpit.controls.filter((c) => !zone.getObjectByName(c.part)).map((c) => `${c.id}: ${c.part}`);
  assert.deepEqual(missing, []);
  for (const id of ['helm', 'takeoff', 'home', 'sessions', 'reply', 'scanner', 'landing-lights', 'abort', 'cabin-air', 'jump-seat']) assert.ok(cockpit.controls.some((c) => c.id === id), id);
});

test("The Heron's braking burn brings the planet up into its chin windows, lit, and its cruise shows the station whole in the centre pane", async () => {
  const { sky } = await import('./burn.js');
  const { HELM } = plan;
  // A room direction from the seated eye, in the effect's coordinates: the canopy (+z) is the effect's -z.
  const from = (to) => {
    const d = [to[0] - HELM.eye[0], to[1] - HELM.eye[1], -(to[2] - HELM.eye[2])];
    const n = Math.hypot(...d);
    return d.map((v) => v / n);
  };
  const angle = (a, b) => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const chin = from([(GLASS.chin.x[0] + GLASS.chin.x[1]) / 2, (GLASS.chin.y[0] + GLASS.chin.y[1]) / 2, HALF.flight]);
  const brake = sky(0.9);
  const to = brake.to.toArray();
  assert.ok(angle(to, chin) < Math.asin(1 / brake.ahead), 'the planet covers the chin windows late in the braking burn');
  assert.ok(brake.sun.dot(brake.to) < 0, 'the planet is lit on the side the canopy sees');
  const cruise = sky(0.4);
  const pane = Math.atan2(GLASS.canopy.x, HALF.flight - HELM.eye[2]);
  assert.ok(angle(cruise.from.toArray(), [0, 0, -1]) + Math.asin(1 / cruise.left) < pane, 'the station sits whole in the centre pane in the cruise');
  assert.ok(cruise.sun.dot(cruise.from) < 0, 'the station is lit on the side the canopy sees');
});

test("The Heron's helm seat has bevelled cushions, a harness run over the shoulders and the lap from its anchors, trunnion bosses and two hand controllers", async () => {
  const { THREE, zone, own } = await flightDeck();
  const bounds = (name) => {
    const made = own.seat.getObjectByName(name);
    made.geometry.computeBoundingBox();
    return made.geometry.boundingBox;
  };
  // Bevelled: the cushions' faces turn every which way, not only the six ways of a box.
  const normals = own.seat.getObjectByName('hn-helm-cushion').geometry.attributes.normal;
  const ways = new Set();
  for (let i = 0; i < normals.count; i += 1) ways.add([normals.getX(i), normals.getY(i), normals.getZ(i)].map((v) => v.toFixed(1)).join());
  assert.ok(ways.size > 20, `${ways.size} ways`);
  // The harness, about the pivot: out of the reel behind the back, over its top, down to the pan,
  // and the lap belts from anchors at the pan's sides.
  const harness = bounds('hn-helm-harness');
  assert.ok(harness.min.z < -0.42, `behind the back: ${harness.min.z.toFixed(3)}`);
  assert.ok(harness.max.y > -0.12, `over the back's top: ${harness.max.y.toFixed(3)}`);
  assert.ok(harness.min.y < -0.74 && harness.max.x > 0.25 && harness.min.x < -0.25, 'down to the pan and out to its sides');
  // The trunnion bosses on the yoke, on the pivot's axis beyond the seat's pins.
  const [px, py, pz] = plan.LAYOUT.seat.pivot;
  const steel = zone.getObjectByName('hn-flight-steel').geometry.attributes.position;
  const v = new THREE.Vector3();
  const sides = new Set();
  for (let i = 0; i < steel.count; i += 1) {
    v.fromBufferAttribute(steel, i);
    if (Math.abs(Math.abs(v.x - px) - 0.475) < 0.05 && Math.hypot(v.y - py, v.z - pz) > 0.06 && Math.hypot(v.y - py, v.z - pz) < 0.075) sides.add(Math.sign(v.x - px));
  }
  assert.deepEqual([...sides].sort(), [-1, 1], 'a boss each side');
  // A hand controller standing up off each armrest's front, ahead of the hips.
  const hard = own.seat.getObjectByName('hn-helm-frame').geometry.attributes.position;
  const grips = new Set();
  for (let i = 0; i < hard.count; i += 1) {
    v.fromBufferAttribute(hard, i);
    if (Math.abs(Math.abs(v.x) - 0.33) < 0.08 && v.y > -0.36 && v.y < -0.25 && v.z > 0.05) grips.add(Math.sign(v.x));
  }
  assert.deepEqual([...grips].sort(), [-1, 1], 'a grip each side');
});

test("The suit on the Heron's flight deck hangs empty from its hook, clear of the floor, with nothing over its neck ring", async () => {
  const { zone } = await flightDeck();
  const suit = zone.getObjectByName('hn-flight-suit');
  suit.geometry.computeBoundingBox();
  const { min, max } = suit.geometry.boundingBox;
  const [, hy] = plan.LAYOUT.hook;
  assert.ok(min.y > DECKS.flight + 0.5, `its lowest point ${(min.y - DECKS.flight).toFixed(2)} m over the floor`);
  assert.ok(max.y < hy - 0.05, 'nothing of it stands over the hanger: no head');
});

test("In the Heron's burn the flight deck's overhead lamps go a dim red, the low lamp stays warm, and the panel's backlight comes up", async () => {
  const { own, at } = await flightDeck();
  at(flightState({ phase: 'docked' }, 1), 1);
  const rest = own.backlit.map(([material]) => material.emissiveIntensity);
  const warm = own.lamps[2].color.getHexString();
  at(flightState({ phase: 'jump' }, 2, 0.05), 2);
  const [over] = own.lamps;
  assert.ok(over.color.g < 0.2 * over.color.r && over.intensity < 2, `dim red: ${over.color.getHexString()} at ${over.intensity}`);
  assert.equal(own.lamps[2].color.getHexString(), warm, 'the low lamp keeps its warm white');
  assert.ok(own.lamps[2].intensity > 1.6, 'and most of its light');
  assert.ok(own.glow.color.g < 0.5 * own.glow.color.r, 'the lenses and the well strips glow red');
  assert.ok(own.backlit.length > 10 && own.backlit.every(([material], i) => material.emissiveIntensity > rest[i]), 'every drawn face is backlit brighter');
  at(flightState({ phase: 'docked' }, 3), 3);
  assert.ok(own.backlit.every(([material], i) => Math.abs(material.emissiveIntensity - rest[i]) < 1e-9), 'and back as it was after');
});

test("The chin windows' sills on the Heron's flight deck are dressed: drawn lids facing up and drawn fronts facing the seat", async () => {
  const { zone } = await flightDeck();
  const sills = zone.getObjectByName('hn-flight-sills');
  assert.ok(sills?.material.map, 'the lids and fronts are drawn');
  const n = sills.geometry.attributes.normal;
  const faces = { up: 0, seat: 0 };
  for (let i = 0; i < n.count; i += 6) {
    if (n.getY(i) > 0.99) faces.up += 1;
    if (n.getZ(i) < -0.99) faces.seat += 1;
  }
  assert.deepEqual(faces, { up: 2, seat: 2 });
});

// Whether the hull's mesh `made` is put out of a picture taken by a camera at the hull's point `eye`
// (kit.js watched), each call a picture of its own.
let picture = 0;
function unseenFrom(THREE, made, eye) {
  picture += 1;
  const camera = { id: 9000 + picture, matrixWorld: new THREE.Matrix4().makeTranslation(...eye) };
  made.updateMatrixWorld(true);
  made.onBeforeRender({ info: { render: { frame: picture } } }, null, camera);
  const gone = made.matrixWorld.elements[0] === 0 && made.matrixWorld.elements[5] === 0;
  made.onAfterRender();
  return gone;
}

// Every corner of a mesh, [x, y, z].
const cornersOf = (made) => {
  const p = made.geometry.attributes.position;
  return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
};

test("From outside, the Heron's windows show its rooms modelled behind the glass, inside its hull, and never from inside them", async () => {
  const { THREE } = await import('../../../storyboard/rig.js');
  const { hull: { g } } = await hullParts();
  assert.equal(g.getObjectByName('hn-hull-crew-cabin'), undefined, 'no painted card behind the glass');
  const inside = g.getObjectByName('hn-hull-crew-inside');
  const triangles = inside.geometry.attributes.position.count / 3;
  assert.ok(triangles >= 200 && triangles <= 900, `a few hundred triangles (${triangles})`);
  const hull = await import('./hull.js');
  const well = hull.openings().glass.find((w) => w.well);
  const [low, high] = [plan.DECKS.mid / GROW, Math.max(...well.outline.map(([, y]) => y))];
  for (const [x, y, z] of cornersOf(inside)) {
    assert.ok(y >= low - 1e-3 && y <= high + 1e-3, `${y} within the mid deck's floor and the top of the overhead pane's light well`);
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) <= halfAt(y), `[${x}, ${y}, ${z}] inside the skin`);
  }
  assert.ok(unseenFrom(THREE, inside, plan.toShip(plan.HELM.eye)), 'left out from the helm seat');
  assert.ok(unseenFrom(THREE, inside, plan.toShip([0.5, DECKS.mid + 1.7, 0.5])), 'left out from the mid deck');
  assert.ok(!unseenFrom(THREE, inside, [1.2, 14.9, 5.5]), 'shown to the canopy from outside');
});

test("The Heron's open crew hatch shows a lit airlock modelled behind it, and only to the outside", async () => {
  const { THREE } = await import('../../../storyboard/rig.js');
  const { hull: { g } } = await hullParts();
  const lock = g.getObjectByName('hn-hull-airlock-inside');
  const triangles = lock.geometry.attributes.position.count / 3;
  assert.ok(triangles >= 100 && triangles <= 600, `${triangles} triangles`);
  const far = plan.toShip([plan.LAYOUT.airlock.wall[0], DECKS.mid, 0])[0];
  for (const [x, y] of cornersOf(lock)) {
    assert.ok(x >= -plan.FACE && x <= far + 1e-3, `${x} between the skin and the inner wall`);
    assert.ok(y >= plan.SILL - 1e-3 && y <= plan.CEILING.mid / GROW + 1e-3, `${y} between the sill and the ceiling`);
  }
  assert.ok(!unseenFrom(THREE, lock, [-6.5, 12.0, 2.0]), 'shown to the deck outside the hatch');
  assert.ok(unseenFrom(THREE, lock, [-4.1, 6.0, 0]), "left out from the cage's column");
  assert.ok(unseenFrom(THREE, lock, [-2.5, plan.SILL + 1.2, 0]), 'left out from the gangway');
  assert.ok(unseenFrom(THREE, lock, plan.toShip([-1.45, DECKS.mid + 1.7, 0])), 'left out from the airlock itself');
});

test("The Heron's thruster quads are compact housings, and no gold foil hangs on its crew section", async () => {
  const hull = await import('./hull.js');
  const { hull: { g } } = await hullParts();
  const [wide, tall, deep] = hull.QUAD.half.map((v) => v * 2);
  assert.ok(Math.max(wide, tall, deep) <= 0.3, `the housing ${wide} by ${tall} by ${deep}`);
  assert.ok(hull.QUAD.out - hull.QUAD.half[2] > 0.1, 'the housing stands off its chamfer on its boom');
  // The foil is the model's 'foil' material: each name drawn in a colour of its own to find it.
  const { THREE } = await import('../../../storyboard/rig.js');
  const glb = await import('../hullglb.js');
  const names = [];
  const paints = new Proxy({}, {
    get: (kept, name) => {
      if (typeof name !== 'string') return undefined;
      if (!kept[name]) kept[name] = { kind: 'lamp', bright: 1, color: '#' + names.push(name).toString(16).padStart(6, '0') };
      return kept[name];
    },
  });
  const model = new THREE.Group();
  glb.hull(model, await glb.read(new URL('./hull.glb', import.meta.url)), paints, { wear: 'none' });
  model.updateMatrixWorld(true);
  const foil = [];
  model.traverse((child) => {
    if (child.isMesh && names[parseInt(child.material.color.getHexString(), 16) - 1] === 'foil') foil.push(new THREE.Box3().setFromObject(child));
  });
  assert.ok(foil.length > 0, 'the model has its foil');
  assert.ok(g.getObjectByName('hull.glb'), 'and the hull is drawn from that model');
  assert.ok(foil.every((box) => box.max.y < plan.SECTIONS.crew[0]), 'foil only on the engine end, the fin roots and the legs');
});

test("The Heron's beacon halo is a small one, and flashes only in flight", async () => {
  const hull = await import('./hull.js');
  const { hull: { own } } = await hullParts();
  const beacon = own.halos.find((h) => h.kind === 'beacon').sprite;
  assert.ok(beacon.scale.x <= 0.4 && beacon.scale.x === hull.BEACON, `${beacon.scale.x} m across`);
  hull.idle(1, own, flightState({ phase: 'docked' }, 1));
  assert.equal(beacon.visible, false, 'dark on the berth');
  hull.idle(1.3 * 4 + 0.01, own, flightState({ phase: 'orbit' }, 5.21));
  assert.equal(beacon.visible, true, 'flashing in flight');
});

test("Every window of the Heron's hull runs its reveal through to the wall of the deck behind it", async () => {
  const hull = await import('./hull.js');
  for (const w of hull.openings().glass.filter((it) => !it.well)) {
    const inner = (w.side % 2 === 0 ? HALF[w.deck] : (2 * HALF[w.deck] - CORNER) / Math.SQRT2) / GROW;
    const outer = Math.max(...w.outline.map(([, y]) => halfAt(y) * (w.side % 2 === 0 ? 1 : (2 - plan.CHAMFER) / Math.SQRT2)));
    assert.ok(outer - w.deep < inner, `${w.deck} window on side ${w.side}: its reveal ends ${(outer - w.deep).toFixed(3)} out, the wall at ${inner.toFixed(3)}`);
    assert.ok(w.deep < 0.3, 'and no deeper than the wall');
  }
});

// The built rooms probed as a judge probes them: on a 10 cm grid over every floor the feet reach (the
// cage down and the cage at the top, the doors open), a ray straight down from half a metre up lands
// on a drawn floor within 5 cm of the plan's height; the eye is never nearer a drawn face than the
// camera's near plane (0.1) and 5 cm more, at any walkable point nor where a walk toward a wall, a
// block or a jamb stops; and no edge of the floor lets the eye look out into nothing. The cage's gate
// end is left out of the last two: there the feet step out through the shaft's window to the porch.
test("Heron's floors are drawn under the feet, the eye keeps clear of every drawn face, and no wall lets the feet through", async () => {
  const { THREE } = await import('../../../storyboard/rig.js');
  const lift = await import('./lift.js');
  const scene = new THREE.Scene();
  const parts = heron.interior.build(scene, {});
  heron.interior.doors(1, parts, {});
  const STEP = 0.1;
  const NEAR = 0.1 + 0.05;
  const key = (x, z, y) => `${Math.round(x / STEP)},${Math.round(z / STEP)},${Math.round(y * 20)}`;
  // Every point the feet reach on the grid, from each area's spawn and from the top of the ride. The
  // strip's overrun past the gate is the porch's to stand on: a stride onto it crosses the sill, so
  // it is left out.
  const pastGate = (x, y) => Math.abs(y - DECKS.cage) < 1e-6 && x < C.gate;
  const seen = new Map();
  const queue = [];
  const starts = [...rooms.areas.map((area) => area.spawn.at), rooms.areas.find((area) => area.id === 'lift').anchors.top.at];
  for (const [x, y, z] of starts) {
    const here = standAt(rooms, x, z, y, true);
    assert.ok(here, `a floor under the start [${x}, ${y}, ${z}]`);
    const at = { x: Math.round(x / STEP) * STEP, z: Math.round(z / STEP) * STEP, y: here.y, area: here.area };
    if (!seen.has(key(at.x, at.z, at.y))) {
      seen.set(key(at.x, at.z, at.y), at);
      queue.push(at);
    }
  }
  while (queue.length) {
    const p = queue.pop();
    for (let di = -1; di <= 1; di += 1) {
      for (let dj = -1; dj <= 1; dj += 1) {
        if (!di && !dj) continue;
        const [x, z] = [p.x + di * STEP, p.z + dj * STEP];
        const at = standAt(rooms, x, z, p.y, true);
        if (!at || pastGate(x, at.y) || seen.has(key(x, z, at.y))) continue;
        const next = { x, z, y: at.y, area: at.area };
        seen.set(key(x, z, at.y), next);
        queue.push(next);
      }
    }
  }
  const points = [...seen.values()];
  assert.ok(points.length > 2000, `${points.length} floor points on the grid`);
  const open = (p) => p.area === 'lift' && p.y < 5 && p.x < C.gate + 0.15;                // the strip out through the gate
  const raised = (p) => (p.area === 'lift' && p.y > 5 ? DECKS.mid : 0);                    // where the cage is for this point
  // Every drawn triangle, in a grid of cells half a metre across, each held by every cell within the near distance of it.
  const CELL = 0.5;
  let grid = new Map();
  let meshes = [];
  const settle = (up) => {
    for (let i = 0; i < 120; i += 1) lift.idle(i * 0.1, parts.lift, { feet: { y: up }, phase: 'docked', ajar: 1 });
    scene.updateMatrixWorld(true);
    meshes = [];
    scene.traverse((o) => {
      if (o.isMesh && o.visible && o.material.visible !== false) meshes.push(o);
    });
    grid = new Map();
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const o of meshes) {
      const pos = o.geometry.attributes.position;
      const idx = o.geometry.index;
      for (let i = 0; i < (idx ? idx.count : pos.count) / 3; i += 1) {
        const at = (k) => (idx ? idx.getX(i * 3 + k) : i * 3 + k);
        a.fromBufferAttribute(pos, at(0)).applyMatrix4(o.matrixWorld);
        b.fromBufferAttribute(pos, at(1)).applyMatrix4(o.matrixWorld);
        c.fromBufferAttribute(pos, at(2)).applyMatrix4(o.matrixWorld);
        const tri = { face: new THREE.Triangle(a.clone(), b.clone(), c.clone()), name: o.name };
        const [lo, hi] = ['x', 'y', 'z'].map((axis, n) => [Math.min(a[axis], b[axis], c[axis]) - NEAR, Math.max(a[axis], b[axis], c[axis]) + NEAR]).reduce((box, [l, h]) => [[...box[0], l], [...box[1], h]], [[], []]);
        for (let x = Math.floor(lo[0] / CELL); x <= Math.floor(hi[0] / CELL); x += 1) {
          for (let y = Math.floor(lo[1] / CELL); y <= Math.floor(hi[1] / CELL); y += 1) {
            for (let z = Math.floor(lo[2] / CELL); z <= Math.floor(hi[2] / CELL); z += 1) {
              const cell = `${x},${y},${z}`;
              if (!grid.has(cell)) grid.set(cell, []);
              grid.get(cell).push(tri);
            }
          }
        }
      }
    }
  };
  const gap = (eye) => {
    let best = { d: Infinity, name: '' };
    const q = new THREE.Vector3();
    for (const tri of grid.get(`${Math.floor(eye.x / CELL)},${Math.floor(eye.y / CELL)},${Math.floor(eye.z / CELL)}`) ?? []) {
      const d = tri.face.closestPointToPoint(eye, q).distanceTo(eye);
      if (d < best.d) best = { d, name: tri.name };
    }
    return best;
  };
  const caster = new THREE.Raycaster();
  const problems = { floor: [], eye: [], march: [], leak: [] };
  const say = (list, p, words) => list.length < 8 && list.push(`${p.area} [${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}] ${words}`);
  for (const up of [0, DECKS.mid]) {
    settle(up);
    const here = points.filter((p) => raised(p) === up);
    for (const p of here) {
      caster.far = 2;
      caster.set(new THREE.Vector3(p.x, p.y + 0.5, p.z), new THREE.Vector3(0, -1, 0));
      const hit = caster.intersectObjects(meshes, false)[0];
      if (!hit || Math.abs(hit.point.y - p.y) > 0.05) say(problems.floor, p, hit ? `floor drawn at ${hit.point.y.toFixed(3)} (${hit.object.name})` : 'no floor drawn');
      if (open(p)) continue;
      const near = gap(new THREE.Vector3(p.x, p.y + 1.7, p.z));
      if (near.d < NEAR) say(problems.eye, p, `eye ${near.d.toFixed(3)} m from ${near.name}`);
      const out = [];
      for (let di = -1; di <= 1; di += 1) {
        for (let dj = -1; dj <= 1; dj += 1) if ((di || dj) && !seen.has(key(p.x + di * STEP, p.z + dj * STEP, p.y))) out.push([di, dj]);
      }
      if (!out.length) continue;
      caster.far = 12;
      for (const [di, dj] of out) {
        caster.set(new THREE.Vector3(p.x, p.y + 1.7, p.z), new THREE.Vector3(di, 0, dj).normalize());
        if (!caster.intersectObjects(meshes, false)[0]) {
          say(problems.leak, p, `the eye looks out into nothing toward [${di}, ${dj}]`);
          break;
        }
      }
      // Walking from the edge point toward eight headings, in strides, to where the feet stop.
      for (let a = 0; a < 8; a += 1) {
        const [dx, dz] = [Math.sin((a * Math.PI) / 4) * 0.03, Math.cos((a * Math.PI) / 4) * 0.03];
        let feet = { x: p.x, y: p.y, z: p.z };
        for (let s = 0; s < 14; s += 1) {
          const next = walkStep(feet, dx, dz, (x, z) => standAt(rooms, x, z, feet.y, true), rooms);
          if (!next || (Math.abs(next.x - feet.x) < 1e-6 && Math.abs(next.z - feet.z) < 1e-6)) break;
          feet = { x: next.x, y: next.y, z: next.z };
        }
        if (open({ ...feet, area: p.area })) continue;
        const stop = gap(new THREE.Vector3(feet.x, feet.y + 1.7, feet.z));
        if (stop.d < NEAR) say(problems.march, { ...feet, area: p.area }, `a walk stops with the eye ${stop.d.toFixed(3)} m from ${stop.name}`);
      }
    }
  }
  assert.deepEqual(problems, { floor: [], eye: [], march: [], leak: [] });
});
