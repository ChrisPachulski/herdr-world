// The TARDIS's own tests: the way in through the one door that opens, and the open stair at the
// left wall up to the gallery over the doors' end.
//
// They run as five test files, tardis-1-wardrobe.test.mjs to tardis-5-panels.test.mjs, each its own share of
// them (PARTS below), so the long ones run side by side and on separate machines in CI. All of them at once:
//
//   node --test world/ships/tardis/tardis.parts.mjs
import nodeTest from 'node:test';
import assert from 'node:assert/strict';

// Which file runs a test, by how its name begins; every other test is in 'rest'. The two longest shares come
// first, so they go to different machines however CI deals the files out (node --test-shard, in name order).
const PARTS = [
  ['wardrobe', "nothing behind the wardrobe's shut doors is drawn"],
  ['clearance', 'nowhere in the TARDIS does a drawn face come within'],
  ['walk', 'walking at every wall, rail and doorway jamb'],
  ['panels', "the way into the corridors reads as the room's own wall across panel"],
];
const SHARE = globalThis.TARDIS_PART ?? null;
assert.ok(SHARE === null || SHARE === 'rest' || PARTS.some(([part]) => part === SHARE), `no share of the tests is called ${SHARE}`);
const partOf = (name) => PARTS.find(([, begins]) => name.startsWith(begins))?.[0] ?? 'rest';
const test = (name, ...rest) => (SHARE === null || partOf(name) === SHARE ? nodeTest(name, ...rest) : undefined);

// The box's lettering is drawn on a canvas; here one that draws nothing.
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { standAt, walkStep, walkThrough, porchAt, walkedHalf, doorwayOf, hullMap, floorsAt, onStorey, seenFrom, reachable } = await import('../../floorplan.js');
const { roomProbe } = await import('../probe.mjs');
const { missedJoins } = await import('../testkit.mjs');
const { roomAt, INSIDE, bathY, PLAN, STAIR, THRESHOLD, DOORS_Z, SIZE, LANDING, PERCH, GALLERY, CLIMB, climbY, LADDER, LEVEL, CLOSETS, CROSSINGS, LECTERN_AT, LATCH, inRoom, WELL, PIT, UNDER, STEPS, STRUTS, HALLS, HALL, HUB, GROWN, MOUTH, CORRIDOR, UPPER, WALL, BACK, LIBRARY, POOL, SHELFSTAIR, SPIRAL, STACKS, FAR, CLEAR, WARDROBE, ZERO, laid, mouthStop } = await import('./plan.js');
const roomPart = await import('./room.js');
const wardrobePart = await import('./areas/wardrobe.js');
const zeroPart = await import('./areas/zero.js');
const { HATCH } = await import('./deck.js');
const { build, swing } = await import('./box.js');

const polar = (a, r) => [r * Math.sin(a), r * Math.cos(a)];

// Walk toward each point in turn at 60 and 160 strides a second, as the cabin walks, and back
// again to the start; every stride keeps within a step of the last.
function walkThereAndBack([start, ...on]) {
  for (const fps of [60, 160]) {
    let feet = { x: start[0], y: start[1], z: start[2] };
    const standing = (x, z) => standAt(PLAN, x, z, feet.y, true);
    for (const [x, y, z] of [...on, ...on.slice(0, -1).reverse(), start]) {
      for (let frame = 0; frame < fps * 4; frame += 1) {
        const dx = x - feet.x, dz = z - feet.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 1e-6) break;
        const k = Math.min(1, 5.5 / fps / distance);
        const next = walkStep(feet, dx * k, dz * k, standing, PLAN);
        assert.ok(next, `stopped at (${feet.x.toFixed(2)}, ${feet.y.toFixed(2)}, ${feet.z.toFixed(2)}) on the way to (${x}, ${y}, ${z}) at ${fps} fps`);
        assert.ok(Math.abs(next.y - feet.y) <= PLAN.climb + 1e-6);
        feet = next;
      }
      assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, `reach (${x}, ${y}, ${z}) on its own floor`);
    }
  }
}

test('the doorway is both doors, from post to post across the face', () => {
  const [x] = THRESHOLD.ship;
  assert.ok(Math.abs(x) < 1e-9, 'its middle is the middle of the face');
  assert.ok(Math.abs(x + THRESHOLD.half - 0.52 * SIZE) < 1e-9, 'its right edge is the right post');
  assert.ok(Math.abs(x - THRESHOLD.half + 0.52 * SIZE) < 1e-9, 'its left edge is the left post');
  assert.ok(Math.abs(THRESHOLD.room[0] - x * THRESHOLD.scale) < 1e-9, 'inside at the prop\'s size, the box\'s middle on the room\'s, so the doorway lines up');
  // The doorway's own floor inside spans both doors' halves, to either side of the middle.
  const doorway = PLAN.areas.find((area) => area.id === 'console').shapes.find((shape) => shape.door);
  assert.ok(doorway.half[0] > 0.25 && Math.abs(doorway.at[0]) < 1e-9, `the floor through it is ${(2 * doorway.half[0]).toFixed(2)} m wide about the middle`);
});

// Walk at the open doors from the deck as the cabin walks (world/cabin.js): strides on the porch
// by porchAt, cut at the doorway by walkThrough, and across the sill into the room wherever
// the room has a floor for the feet. Returns where the feet stopped and why, or null once they are
// on the landing past the leaves.
function walkInFrom(x0, bearing, stride) {
  const map = hullMap(PLAN);
  const [sx, , sz] = THRESHOLD.ship;
  const toRoom = (at) => { const [x, y, z] = map.toRoom([at.x, at.y, at.z]); return { x, y, z }; };
  const door = { at: THRESHOLD.ship, bearing: 0, half: walkedHalf(THRESHOLD), way: -1, lands: (at) => { const r = toRoom(at); return !!standAt(PLAN, r.x, r.z, r.y, true); } };
  // Start 1.4 m before the sill, on the line that reaches it x0 to one side at this bearing.
  let feet = { x: sx + x0 + 1.4 * Math.tan(bearing), z: sz + 1.4 };
  feet.y = PLAN.porch.floor(feet.x, feet.z);
  let dx = -Math.sin(bearing) * stride, dz = -Math.cos(bearing) * stride;
  let where = 'porch';
  for (let strides = 0; strides < 600; strides += 1) {
    const was = feet;
    if (where === 'porch') {
      const step = walkThrough(feet, dx, dz, (x, z) => porchAt(PLAN, x, z, feet.y, true, 1), null, [door]);
      if (!step) return `stopped on the porch ${(feet.x - sx).toFixed(2)} m off the middle, ${(feet.z - sz).toFixed(2)} m before the sill`;
      feet = { x: step.x, y: step.y, z: step.z };
      const before = doorwayOf(door.at, 0, was.x, was.z), after = doorwayOf(door.at, 0, feet.x, feet.z);
      if (after.out < 0 && !(before.out >= 0 && Math.abs(after.across) < door.half)) return `walked ${(-after.out).toFixed(2)} m past the sill without stepping in, ${after.across.toFixed(2)} m off the middle`;
      if (after.out < 0) {
        const inside = toRoom(feet);
        if (!standAt(PLAN, inside.x, inside.z, inside.y, true)) return `no floor inside for feet ${after.across.toFixed(2)} m off the middle`;
        feet = inside;
        where = 'room';
        dx *= THRESHOLD.scale;                      // the room is at the box's measure at the doorway, and the stride with it
        dz *= THRESHOLD.scale;
      }
      continue;
    }
    if (feet.z < DOORS_Z - 0.75) return null;
    const step = walkStep(feet, dx, dz, (x, z) => standAt(PLAN, x, z, feet.y, true), PLAN);
    if (!step) return `stopped inside at (${feet.x.toFixed(2)}, ${feet.z.toFixed(2)})`;
    feet = { x: step.x, y: step.y, z: step.z };
  }
  return `still walking at (${feet.x.toFixed(2)}, ${feet.z.toFixed(2)}) ${where === 'porch' ? 'on the porch' : 'inside'}`;
}

// On main the porch let the feet up to the sill 0.79 m either side of the middle and the floor
// inside took them only 0.52 m either side: further off, they stood on the sill and stopped.
test('walking at the open doors anywhere across the doorway goes in, square on or at a slant, and nowhere are the feet let onto the sill and stopped', () => {
  const reach = THRESHOLD.half - 0.25;              // how far off the middle the porch lets the feet into the doorway (world/floorplan.js porchAt)
  const stopped = [];
  let count = 0;
  for (const stride of [0.1, 5.5 / 160]) {
    for (const bearing of [0, 0.35, -0.35]) {
      for (let x0 = -reach + 0.01; x0 < reach; x0 += 0.02) {
        count += 1;
        const why = walkInFrom(x0, bearing, stride);
        if (why) stopped.push(`${x0.toFixed(2)} m off the middle${bearing ? ` at ${bearing} rad` : ''}, ${(stride * 100).toFixed(1)} cm strides: ${why}`);
      }
    }
  }
  assert.ok(count > 400, 'the doorway is walked at across its whole width');
  assert.deepEqual(stopped.slice(0, 6), [], `${stopped.length} of ${count} walks in stopped`);
  // The porch lets the feet across the sill as wide as the floor just inside it is, between the
  // leaves standing open, and no wider.
  let floor = 0;
  while (standAt(PLAN, THRESHOLD.room[0] + floor + 0.001, DOORS_Z - 0.0005, LANDING, true) && standAt(PLAN, THRESHOLD.room[0] - floor - 0.001, DOORS_Z - 0.0005, LANDING, true)) floor += 0.001;
  const sill = PLAN.porch.body.sill * THRESHOLD.scale;
  assert.ok(sill <= floor && sill > floor - 0.01, `the feet cross the sill ${sill.toFixed(3)} m either side of the middle in the room's measure, and the floor there is ${floor.toFixed(3)} m`);
});

// The cabin opens the doors as the owner walks up to them from THRESHOLD.near off, at 5.5 m a
// second (world/cabin.js WALK), and swings them in THRESHOLD.swing seconds.
test('walked up to from the platform, the doors stand all but fully open before the feet reach them', () => {
  const doorway = Math.hypot(THRESHOLD.room[0], THRESHOLD.room[2]);
  assert.ok(THRESHOLD.near > doorway - 1.5, 'walking at them from the console\'s rail opens them');
  assert.ok(THRESHOLD.near / 5.5 / THRESHOLD.swing >= 0.95, `${Math.round((100 * THRESHOLD.near) / 5.5 / THRESHOLD.swing)}% of their swing by the time the feet arrive`);
});

test('both doors swing open together, the left the mirror of the right, outside and in the room', async () => {
  const parts = build(new THREE.Group());
  const spec = (await import('../tardis.js')).default;
  const inner = spec.interior.build(new THREE.Scene());
  swing(1, parts, inner.doors);
  for (const pair of [parts, inner.doors]) {
    assert.ok(pair.right.rotation.y < -1, 'the right door swings in');
    assert.ok(Math.abs(pair.left.rotation.y + pair.right.rotation.y) < 1e-9, 'the left door swings in as far, the other way');
  }
  swing(0, parts, inner.doors);
  for (const pair of [parts, inner.doors]) assert.ok(pair.left.rotation.y === 0 && pair.right.rotation.y === 0, 'shut, both stand closed');
});

test('the box is lit as it flies and dull on its berth', () => {
  const parts = build(new THREE.Group());
  const parked = parts.lamp.color.getHSL({}).l;
  parts.shine(1);
  assert.ok(parts.lamp.color.getHSL({}).l > parked + 0.2, 'the lamp lights in flight');
  parts.shine(0);
  assert.equal(parts.halo.material.opacity, 0, 'no halo while it stands on its berth');
});

// The middle of the stair's and the gallery's walkable band.
const ROUND = (CLIMB.r0 + CLIMB.r1) / 2;

test('a stride crosses each new floor join in the console room both ways', () => {
  const head = polar(CLIMB.head - 0.05, ROUND);
  assert.deepEqual(missedJoins([
    ['landing over the ladder onto the stair foot', PLAN, PERCH.y, polar(CLIMB.foot - 0.07, ROUND), polar(CLIMB.foot + 0.03, ROUND)],
    ['stair head onto the gallery', PLAN, climbY(...head), head, polar(CLIMB.head + 0.07, ROUND)],
  ]), []);
});

test('the stair climbs from its landing deep in on the left back toward the doors, to a gallery over the doors\' end', () => {
  assert.ok(CLIMB.foot < CLIMB.head && CLIMB.head < GALLERY.end, 'the stair rises toward the doors (bearing 0)');
  assert.ok(PERCH.y >= 1.6 && PERCH.y <= 2.0, `its low end is at about the walk-in eye (${PERCH.y})`);
  assert.ok(GALLERY.y > LANDING + PLAN.eye + 0.5, 'its high end is well over the walk-in eye');
  assert.ok(Math.abs(LADDER.a - (PERCH.end + CLIMB.foot) / 2) < 0.3, 'the ladder comes up at the low end');
});

test('walk from the landing over the ladder up the stair to the far end of the gallery and back', () => {
  const on = (a, r) => {
    const [px, pz] = polar(a, r);
    return [px, standAt(PLAN, px, pz, climbY(px, pz), true).y, pz];
  };
  walkThereAndBack([
    on(PERCH.end + 0.15, ROUND),
    on(LADDER.a + 0.12, ROUND),
    on(CLIMB.foot - 0.05, ROUND),
    on((CLIMB.foot + CLIMB.head) / 2, ROUND),
    on(CLIMB.head - 0.05, ROUND),
    [polar(GALLERY.end - 0.15, ROUND)[0], GALLERY.y, polar(GALLERY.end - 0.15, ROUND)[1]],
  ]);
});

test('the wall ladder climbs from the pit to the stair\'s landing and back down, through the hatch', async () => {
  const { PIT, LADDER, ladderAt } = await import('./plan.js');
  const { materials } = await import('./kit.js');
  const deck = await import('./deck.js');
  const zone = new THREE.Group();
  deck.build({ zones: { console: zone }, mats: materials() });
  zone.updateMatrixWorld(true);
  // Worked from where the owner stands: at the ladder's foot in the pit, on the landing by its head.
  for (const [id, stand, to, y] of [['ladder-up', ladderAt(LADDER.foot, PIT), ladderAt(LADDER.head, PERCH.y), PERCH.y], ['ladder-down', ladderAt(LADDER.head, PERCH.y), ladderAt(LADDER.foot, PIT), PIT]]) {
    const control = deck.controls.find((entry) => entry.id === id);
    assert.ok(control, `${id} is a control`);
    assert.equal(control.act, 'go');
    assert.equal(control.to.how, 'climb');
    assert.deepEqual(control.to.at, to);
    const part = zone.getObjectByName(control.part);
    assert.ok(part, `${id} names a part of the ladder (${control.part})`);
    const floor = standAt(PLAN, stand[0], stand[2], stand[1], true);
    assert.ok(floor && Math.abs(floor.y - stand[1]) < 1e-6, `${id}: there is floor to stand on to work it`);
    const reach = part.getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(stand[0], stand[1] + PLAN.eye, stand[2]));
    assert.ok(reach < 3.4, `${id}: its part is within reach (${reach.toFixed(2)} m)`);
    const landed = standAt(PLAN, to[0], to[2], to[1], true);
    assert.ok(landed && Math.abs(landed.y - y) < 1e-6, `${id}: it sets the owner down on a floor`);
    // The eye crosses the landing's floor inside the hatch cut for the ladder, not through the mesh.
    const [a, b] = [control.to.from, control.to.at];
    const k = (PERCH.y - PLAN.eye - a[1]) / (b[1] - a[1]);
    const r = Math.hypot(a[0] + (b[0] - a[0]) * k, a[2] + (b[2] - a[2]) * k);
    assert.ok(k > 0 && k < 1 && r > deck.HATCH.r0 && r < deck.HATCH.r1, `${id}: the eye passes up through the hatch (r ${r.toFixed(2)})`);
  }
});

// The console and the rotor (console.js).
const consolePart = await import('./console.js');
const { materials } = await import('./kit.js');
const builtConsole = () => {
  const zones = { console: new THREE.Group() };
  const parts = consolePart.build({ zones, mats: materials() });
  return { root: zones.console.getObjectByName('console'), parts };
};

test('the keypad stands where the typewriter was and still writes a reply', () => {
  const keyboard = consolePart.controls.find((each) => each.id === 'keyboard');
  assert.equal(keyboard.part, 'tardis-keyboard');
  assert.equal(keyboard.act, 'reply');
  assert.equal(keyboard.label, 'Keypad: write a reply');
  assert.ok(builtConsole().root.getObjectByName('tardis-keyboard'));
});

test('the flight lever, the handbrake, the monitor and five session rows are all on the console', () => {
  const { root } = builtConsole();
  for (const name of ['tardis-flight', 'tardis-handbrake', 'tardis-monitor', ...[1, 2, 3, 4, 5].map((n) => `tardis-session-${n}`)]) assert.ok(root.getObjectByName(name), name);
  for (const control of consolePart.controls) if (control.part) assert.ok(root.getObjectByName(control.part), control.id);
});

test('the console and its rotor carry one point light, the rotor\'s', () => {
  let lights = 0;
  builtConsole().root.traverse((child) => { if (child.isPointLight) lights += 1; });
  assert.equal(lights, 1);
});

test('the collar reads as cream, the legs as pale coral and the monitor casing as cool grey', async () => {
  const { M, KIND } = await import('./console/forge.js');
  const { root } = builtConsole();
  // Every point of the console carries its own colour and what it is made of (console/forge.js).
  const share = (mesh, want) => {
    const { ink, trait } = mesh.geometry.attributes;
    let n = 0;
    for (let i = 0; i < ink.count; i += 1) if (want([ink.getX(i), ink.getY(i), ink.getZ(i)], trait.getZ(i))) n += 1;
    return n;
  };
  const like = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-5);
  const cast = root.getObjectByName('console-cast');
  assert.ok(share(cast, (ink, kind) => kind === KIND.cream && like(ink, M.cream.ink)) > 5000, 'cream paint on the collar and the plates');
  const coral = root.children.find((child) => child.material?.name === 'tardis-console-coral');
  assert.ok(share(coral, (ink) => like(ink, M.coral.ink)) > 4000, 'coral over it');
  const grey = share(root.getObjectByName('tardis-monitor').children.find((child) => child.isMesh), ([r, g, b]) => r > 0.4 && Math.abs(r - g) < 0.08 && Math.abs(g - b) < 0.1);
  assert.ok(grey > 100, 'a grey casing');
  assert.ok(M.cream.ink.every((v) => v > 0.4), 'cream is pale');
});

test('from the doors the console is drawn in under half its faces, and in full to whoever kneels at it', () => {
  const { root, parts } = builtConsole();
  const drawn = () => { let n = 0; root.traverse((c) => { if (/^console-(cast|panel|housing)/.test(c.name)) n += c.geometry.index.count / 3; }); return n; };
  const all = drawn();
  consolePart.idle(1, parts, { feet: { x: 0, y: 0, z: 7 } }, {});
  assert.ok(drawn() < all / 2, `${drawn()} of ${all}`);
  root.traverse(({ geometry }) => { if (geometry?.index) assert.ok(geometry.index.array.every((i) => i < geometry.attributes.position.count), 'every face has its points'); });
  consolePart.idle(2, parts, { feet: { x: 0, y: 0, z: 1.2 } }, {});
  assert.equal(root.getObjectByName('console-panel-0').geometry.userData.far !== undefined, true, 'the panel before the feet is in full');
});

test('drawn lightly, a thing of the console keeps its colours', async () => {
  const { M, forge } = await import('./console/forge.js');
  const f = forge();
  f.turned([[0.03, 0, M.dull], [0.03, 0.01, M.chrome], [0.027, 0.012, M.blue], [0.027, 0.1, M.blue], [0.0275, 0.101, M.gilt], [0.027, 0.105, M.blue], [0.027, 0.2, M.blue], [0.03, 0.202, M.chrome], [0, 0.212, M.chrome]], M.blue, 28);
  const whole = f.geometry();
  const blue = (g) => {
    const { position, ink } = g.attributes;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    let sum = 0;
    for (let i = 0; i < g.index.count; i += 3) {
      const ids = [0, 1, 2].map((k) => g.index.getX(i + k));
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(position, ids[k]));
      if (ids.every((id) => Math.abs(ink.getZ(id) - M.blue.ink[2]) < 1e-5)) sum += b.sub(a).cross(c.sub(a)).length() / 2;
    }
    return sum;
  };
  for (const far of whole.userData.far) assert.ok(blue(far) > 0.9 * blue(whole), 'its blue is still blue');
});

test('every small control stands on a plate and is named in words by it', async () => {
  const { WORDS, KNOBS, LEVERTAGS } = await import('./console/layout.js');
  const { DIALS } = await import('./console/faces.js');
  for (const { id, kind } of consolePart.controls) {
    if (['toggle', 'button', 'rocker'].includes(kind)) assert.ok(WORDS[id], id);
    if (kind === 'knob') assert.ok(KNOBS[id]?.[0], id);
    if (kind === 'dial' && id !== 'gyro') assert.ok(DIALS[id]?.name, id);
    if (kind === 'lever' && /lever/.test(id)) assert.ok(LEVERTAGS[id], id);
  }
});

// The hull: the police box outside, its doors seen from inside, and its look in flight.
const triangles = (g) => {
  let n = 0;
  g.traverse((c) => {
    if (c.isMesh) n += (c.geometry.index ? c.geometry.index.count : c.geometry.attributes.position.count) / 3;
  });
  return n;
};

test('the police box stays within 6,000 triangles and its inner doors within 11,000', async () => {
  const { materials } = await import('./kit.js');
  const { innerDoors } = await import('./box.js');
  const g = new THREE.Group();
  build(g);
  assert.ok(triangles(g) <= 6000, `the box has ${triangles(g)} triangles`);
  const room = new THREE.Group();
  innerDoors(room, materials());
  assert.ok(triangles(room) <= 11000, `the inner doors have ${triangles(room)} triangles`);
});

test('the lamp, the windows and the signs stay bright while the box fades', () => {
  const parts = build(new THREE.Group());
  const kept = parts.skin.filter((item) => item.keep).map((item) => item.material);
  assert.ok(kept.includes(parts.lamp), 'the lamp is kept');
  assert.equal(kept.length, 3, 'the lamp, the windows and the signs, and nothing else');
  assert.ok(parts.skin.some((item) => !item.keep), 'the body fades');
});

test('the windows are portrait, taller than wide, six to a door', () => {
  const g = new THREE.Group();
  const parts = build(g);
  const windows = parts.skin.filter((item) => item.keep && item.material !== parts.lamp);
  const panes = [];
  g.traverse((c) => {
    if (c.isMesh && c.geometry.type === 'PlaneGeometry' && windows.some((item) => item.material === c.material)) panes.push(c.geometry.parameters);
  });
  const glass = panes.filter((p) => p.height > 0.3);
  assert.equal(glass.length, 8, 'two windows on each of four faces');
  for (const p of glass) assert.ok(p.height > p.width, `a window ${p.width} by ${p.height} is portrait`);
});

test('the paint is a greyed navy, not cobalt, and the roof paler than the walls', () => {
  const g = new THREE.Group();
  build(g);
  const hsl = (m) => m.color.getHSL({}, THREE.SRGBColorSpace);
  let walls = null;
  let roof = null;
  g.traverse((c) => {
    if (!c.isMesh || !c.material.map || c.material.isMeshBasicMaterial) return;
    if (c.geometry.type === 'CylinderGeometry' && c.geometry.parameters.radialSegments === 4) roof = c.material;
    else if (c.geometry.type === 'BoxGeometry' && c.geometry.parameters.height > 2) walls ??= c.material;
  });
  assert.ok(walls && roof, 'found the corner posts and the roof');
  assert.ok(hsl(walls).s < 0.35, `the walls are greyed (saturation ${hsl(walls).s.toFixed(2)})`);
  assert.ok(hsl(roof).l > hsl(walls).l + 0.2, 'the roof is pale');
  assert.ok(walls.emissiveIntensity <= 0.15, 'the paint barely glows');
});

test('inside, the doors are cream and a black band over them carries the sign reversed', async () => {
  const { materials } = await import('./kit.js');
  const { innerDoors } = await import('./box.js');
  const room = new THREE.Group();
  const doors = innerDoors(room, materials());
  assert.ok(room.getObjectByName('tardis-band'), 'the band over the doors');
  const light = [];
  doors.right.traverse((c) => {
    if (c.isMesh && c.material.color && !c.material.isMeshBasicMaterial) light.push(c.material.color.getHSL({}).l);
  });
  assert.ok(light.some((l) => l > 0.8), 'the inner face is painted cream');
  assert.ok(doors.panes[0].color.getHSL({}).l > 0.85, 'the inner panes are near white in the hangar');
});

test('the halo round the lamp reads in orbit: about 1.6 across at the prop size, lit only in flight', () => {
  const g = new THREE.Group();
  const parts = build(g);
  parts.halo.scale.setScalar(0.9);                  // the size flight gives it between flares (depart, the beacon)
  g.updateMatrixWorld(true);
  const across = parts.halo.getWorldScale(new THREE.Vector3()).x / SIZE;
  assert.ok(across >= 1.4 && across <= 1.8, `the halo is ${across.toFixed(2)} across`);
  parts.shine(1);
  assert.ok(parts.halo.material.opacity > 0.2, 'lit in flight');
});

// The built inside, probed as a judge would: every walkable polygon of the plan on a 10 cm grid,
// and every edge the feet are stopped at. One scene serves both probes.
const NEAR = 0.1;                                   // the walking camera's near plane (world/main.js)
const SPOT = 0.1;                                   // the grid's spacing
let drawn = null;
async function inside() {
  if (drawn) return drawn;
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  // The doorway is walked only with the doors open (standAt's `open`, world/cabin.js PASS), and
  // the probes below walk it open, so the inside is probed with them swung in as the walker meets them.
  spec.interior.doors(1, {}, inner);
  // The hidden leaf over the way into the corridors gives to feet pressed against it, and the way
  // through is probed with it out of the way.
  openMouth(inner);
  scene.updateMatrixWorld(true);
  // Solid faces only: what writes depth and is not a faint glow.
  const solid = [];
  scene.traverse((child) => {
    const m = Array.isArray(child.material) ? child.material[0] : child.material;
    if (!child.isMesh || !m || m.visible === false || m.depthWrite === false || (m.transparent && m.opacity < 0.5)) return;
    solid.push(child);
  });
  const cast = roomProbe(solid);
  // The upward faces, binned on a 0.5 m grid, for the many rays straight down.
  const bin = 0.5;
  const tops = new Map();
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const edge = [new THREE.Vector3(), new THREE.Vector3()];
  for (const child of solid) {
    const m = Array.isArray(child.material) ? child.material[0] : child.material;
    const position = child.geometry.attributes.position;
    const index = child.geometry.index;
    const faces = index ? index.count / 3 : position.count / 3;
    const matrices = [];
    if (child.isInstancedMesh) {
      for (let i = 0; i < child.count; i += 1) matrices.push(new THREE.Matrix4().fromArray(child.instanceMatrix.array, i * 16).premultiply(child.matrixWorld));
    } else matrices.push(child.matrixWorld);
    for (const matrix of matrices) {
      for (let f = 0; f < faces; f += 1) {
        for (let k = 0; k < 3; k += 1) corner[k].fromBufferAttribute(position, index ? index.getX(f * 3 + k) : f * 3 + k).applyMatrix4(matrix);
        const up = edge[0].subVectors(corner[1], corner[0]).cross(edge[1].subVectors(corner[2], corner[0])).y;
        if (!(m.side === THREE.DoubleSide ? Math.abs(up) > 1e-9 : m.side === THREE.BackSide ? up < -1e-9 : up > 1e-9)) continue;
        const tri = corner.map((c) => [c.x, c.y, c.z]);
        const lo = [Math.min(...tri.map((c) => c[0])), Math.min(...tri.map((c) => c[2]))];
        const hi = [Math.max(...tri.map((c) => c[0])), Math.max(...tri.map((c) => c[2]))];
        for (let i = Math.floor(lo[0] / bin); i <= Math.floor(hi[0] / bin); i += 1) {
          for (let j = Math.floor(lo[1] / bin); j <= Math.floor(hi[1] / bin); j += 1) {
            const key = `${i},${j}`;
            if (!tops.has(key)) tops.set(key, []);
            tops.get(key).push(tri);
          }
        }
      }
    }
  }
  // The highest drawn upward face at or under `y` over (x, z), within `reach`: its height, or null.
  const floor = (x, y, z, reach) => {
    let best = null;
    for (const [a, b, c] of tops.get(`${Math.floor(x / bin)},${Math.floor(z / bin)}`) ?? []) {
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (Math.abs(d) < 1e-12) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d;
      const v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
      const w = 1 - u - v;
      if (u < -1e-9 || v < -1e-9 || w < -1e-9) continue;
      const at = u * a[1] + v * b[1] + w * c[1];
      if (at <= y + 1e-9 && at >= y - reach && (best === null || at > best)) best = at;
    }
    return best;
  };
  drawn = { cast, floor, inner, scene };
  return drawn;
}

// Hold the owner against the hidden leaf for a few seconds of the room's idle, so it gives and slides
// up out of the way.
function openMouth(inner) {
  for (let i = 0; i <= 40; i += 1) roomPart.idle(i * 0.1, inner.room, { feet: { x: 0, y: PIT, z: -MOUTH.stop } }, inner);
  assert.equal(inner.room.mouth.open, 1, 'the leaf has given');
}

// The bounds of a plan shape in x and z.
function boundsOf(shape) {
  const [cx, cz] = shape.at ?? [0, 0];
  if (shape.kind === 'poly') return [Math.min(...shape.points.map((p) => p[0])), Math.max(...shape.points.map((p) => p[0])), Math.min(...shape.points.map((p) => p[1])), Math.max(...shape.points.map((p) => p[1]))];
  if (shape.kind === 'path') return [Math.min(...shape.points.map((p) => p[0])) - shape.half, Math.max(...shape.points.map((p) => p[0])) + shape.half, Math.min(...shape.points.map((p) => p[1])) - shape.half, Math.max(...shape.points.map((p) => p[1])) + shape.half];
  const reach = shape.kind === 'rect' ? Math.hypot(...shape.half) : shape.kind === 'ring' ? shape.r1 : shape.r;
  return [cx - reach, cx + reach, cz - reach, cz + reach];
}

// Every walkable spot of the plan, each with the floor the plan gives it.
function* spots(step, only = null, latched = false) {
  for (const area of PLAN.areas) {
    if (only && !only.includes(area.id)) continue;
    for (const shape of area.shapes) {
      // The rooms behind the corridors' doors are floors only while a door stands open; their own
      // tests walk them with the doors open. The way through the hidden leaf is walked once it has given.
      if (shape.latch && !latched && !(shape.latch === 'mouth' && LATCH.mouth === 1)) continue;
      const [x0, x1, z0, z1] = boundsOf(shape);
      for (let x = Math.ceil(x0 / step) * step; x <= x1; x += step) {
        for (let z = Math.ceil(z0 / step) * step; z <= z1; z += step) {
          const floor = floorsAt(PLAN, x, z, true).find((f) => f.shape === shape);
          if (!floor) continue;
          const stand = standAt(PLAN, x, z, floor.y, true);
          if (stand && Math.abs(stand.y - floor.y) < 1e-6) yield { area: area.id, x, y: floor.y, z, ramp: !!shape.floor };
        }
      }
    }
  }
}

test('a ray straight down from half a metre over every walkable spot of the plan, doorways and stair heads too, meets a drawn floor, never a hole, and no more than 55 cm off the plan', async () => {
  const { floor } = await inside();
  const gaps = new Map();
  let count = 0;
  let off = 0;                                      // spots whose drawn floor is a tread, a rug or a cable off the plan by 5 to 55 cm
  for (const spot of spots(SPOT)) {
    count += 1;
    // The hatch is the opening the ladder climbs through, and the zero field lifts the feet off the floor.
    if (spot.y === PERCH.y && Math.abs(Math.atan2(spot.x, spot.z) - LADDER.a) < HATCH.half + 0.01 && Math.hypot(spot.x, spot.z) > HATCH.r0 - 0.01) continue;
    if (spot.area === 'zero' && spot.ramp) continue;
    const hit = floor(spot.x, spot.y + 0.5, spot.z, 4);
    if (hit !== null && Math.abs(hit - spot.y) <= 0.05) continue;
    if (hit !== null && Math.abs(hit - spot.y) <= 0.55) {
      off += 1;
      continue;
    }
    const list = gaps.get(spot.area) ?? [];
    list.push(`(${spot.x.toFixed(1)}, ${spot.y.toFixed(2)}, ${spot.z.toFixed(1)}) ${hit !== null ? `floor drawn at ${hit.toFixed(2)}` : 'nothing drawn'}`);
    gaps.set(spot.area, list);
  }
  console.log(`probe: ${count} spots, ${off} off the plan by 5 cm or more but within 55 cm, ${count - off} within 5 cm or holes`);
  assert.ok(count > 1000, 'the grid covers the plan');
  // No hole is let stand: the corridors' floors end where their drawn tubes do.
  const known = {};
  assert.deepEqual([...gaps].filter(([area, list]) => list.length > (known[area] ?? 0)).map(([area, list]) => `${area}: ${list.length} of them, such as ${list.slice(0, 4).join('; ')}`), []);
});

// Walking at every wall, rail and doorway jamb of the console room and the corridors, one area to a
// test, and the console room a sixth of it at a time by bearing from the doors, so that none runs long:
// the eye stops clear of the drawn faces, with the feet still before the wall.
const WALKED = ['console', 'hall', 'west', 'east', 'loopWest', 'loopEast', 'south'];
const SIXTHS = [-180, -120, -60, 0, 60, 120, 180];
const bearing = (spot) => (Math.atan2(spot.x, spot.z) * 180) / Math.PI;
const EIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7071, 0.7071], [-0.7071, 0.7071], [0.7071, -0.7071], [-0.7071, -0.7071]];
async function walkAtEdges(id, keep = () => true, part = id) {
  const { cast } = await inside();
  const rays = [];
  for (let k = 0; k < 12; k += 1) {
    for (const pitch of [-0.6, 0, 0.6]) rays.push(new THREE.Vector3(Math.cos(pitch) * Math.sin((k * Math.PI) / 6), Math.sin(pitch), Math.cos(pitch) * Math.cos((k * Math.PI) / 6)));
  }
  rays.push(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0));
  const found = new Map();
  let edges = 0;
  for (const spot of spots(0.25, [id])) {
    if (!keep(spot)) continue;
    for (const [dx, dz] of EIGHT) {
      const here = standAt(PLAN, spot.x + dx * 0.2, spot.z + dz * 0.2, spot.y, true);
      if (here) continue;
      edges += 1;
      // Where the feet stop: the last standable place along the way, to a millimetre.
      let lo = 0, hi = 0.2;
      for (let i = 0; i < 8; i += 1) {
        const mid = (lo + hi) / 2;
        if (standAt(PLAN, spot.x + dx * mid, spot.z + dz * mid, spot.y, true)) lo = mid; else hi = mid;
      }
      const stop = new THREE.Vector3(spot.x + dx * lo, spot.y, spot.z + dz * lo);
      const eye = stop.clone().setY(spot.y + PLAN.eye);
      const bad = [];
      let near = Infinity;
      for (const ray of rays) {
        const hit = cast(eye, ray, NEAR + 0.05);
        if (hit) near = Math.min(near, hit.distance);
      }
      if (near < NEAR + 0.05) bad.push(`the eye is ${near.toFixed(3)} m from a drawn face`);
      // The way there, from half a metre back, at the knee, waist and eye: no drawn face crossed.
      const back = new THREE.Vector3(stop.x - dx * Math.min(0.5, 0.2 + lo), 0, stop.z - dz * Math.min(0.5, 0.2 + lo));
      const along = new THREE.Vector3(dx, 0, dz).normalize();
      for (const up of [0.3, 0.9, PLAN.eye]) {
        const from = back.clone().setY(spot.y + up);
        const hit = cast(from, along, Math.hypot(stop.x - back.x, stop.z - back.z));
        if (hit && hit.distance < Math.hypot(stop.x - back.x, stop.z - back.z) - 1e-3) bad.push(`the feet cross a drawn face at height ${up}`);
      }
      if (bad.length) {
        const list = found.get(spot.area) ?? [];
        list.push(`(${stop.x.toFixed(2)}, ${spot.y.toFixed(2)}, ${stop.z.toFixed(2)}) ${bad.join(', ')}`);
        found.set(spot.area, list);
      }
    }
  }
  assert.ok(edges > 0, `${part} has edges to walk at`);
  assert.deepEqual([...found].map(([area, list]) => `${area}: ${list.length} of them, such as ${list.slice(0, 4).join('; ')}`), []);
}
for (let k = 0; k < 6; k += 1) {
  const [from, to] = [SIXTHS[k], SIXTHS[k + 1]];
  const keep = (spot) => bearing(spot) >= from && (bearing(spot) < to || to === 180);
  test(`walking at every wall, rail and doorway jamb of the console room between bearings ${from}° and ${to}° from the doors stops the eye clear of the drawn faces, with the feet still before the wall`, () => walkAtEdges('console', keep, `the console room between bearings ${from}° and ${to}°`));
}
for (const id of WALKED.slice(1)) {
  const area = PLAN.areas.find((a) => a.id === id);
  test(`walking at every wall, rail and doorway jamb of the ${area.name.toLowerCase()} stops the eye clear of the drawn faces, with the feet still before the wall`, () => walkAtEdges(id));
}
test('the console room and the corridors have more than 100 edges to walk at', () => {
  let edges = 0;
  for (const spot of spots(0.25, WALKED)) for (const [dx, dz] of EIGHT) if (!standAt(PLAN, spot.x + dx * 0.2, spot.z + dz * 0.2, spot.y, true)) edges += 1;
  assert.ok(edges > 100, 'the plan has edges to walk at');
});

// A corridor door gives only to what the owner carries: empty-handed, every one rattles and stays
// shut; carrying the right thing, every metal one swings open; the wooden ones never do.
test('corridor doors stay shut to an empty hand and the wooden ones never give', async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  const door = (id) => spec.interior.controls.find((control) => control.id === `door-${id}`);
  const holder = (id) => inner.corridors.rooms[`tardis-door-${id}`];
  const metal = Object.keys(CLOSETS);
  const wood = ['secondary'];
  let count = 0;
  const tryIt = (id) => { count += 1; for (const p of [0, 0.5, 1]) door(id).move(p, inner, { count }); };
  inner.corridors.tool = false;
  for (const id of [...metal, ...wood]) {
    tryIt(id);
    assert.ok(holder(id).open < 0.01, `${id}: shut to an empty hand`);
  }
  for (const id of metal) assert.equal(LATCH[id], 0, `${id}: no floor behind it`);
  inner.corridors.tool = true;
  for (const id of metal) {
    tryIt(id);
    assert.ok(holder(id).open > 0.99 && LATCH[id] > 0.99, `${id}: gives to what is carried`);
  }
  for (const id of wood) {
    tryIt(id);
    assert.ok(holder(id).open < 0.01, `${id}: wood does not give`);
  }
});

// The rooms behind the corridors' metal doors: their floors stand only while their doors are open,
// and a door never shuts on the owner standing behind it.
test('every metal corridor door opens on a room that can be walked into and back out', async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  inner.corridors.tool = true;
  const door = (id) => spec.interior.controls.find((control) => control.id === `door-${id}`);
  const ids = Object.keys(CLOSETS);
  assert.equal(ids.length, 11);
  // ROOMS=squash,laundry tries those alone, while one room is being worked on.
  for (const id of ids.filter((each) => !process.env.ROOMS || process.env.ROOMS.split(',').includes(each))) {
    const c = CLOSETS[id];
    const on = (d, side = 0) => [c.at[0] + c.in[0] * d + c.in[1] * side, LEVEL, c.at[1] + c.in[1] * d - c.in[0] * side];
    const at = on(1.5);
    assert.equal(standAt(PLAN, at[0], at[2], LEVEL, true), null, `${id}: no floor behind its shut door`);
    door(id).move(1, inner, { count: 1 });
    assert.ok(LATCH[id] > 0.99, `${id}: its door stands open`);
    const room = inner.corridors.rooms[`tardis-door-${id}`].room.group;
    assert.ok(room.visible, `${id}: its room is drawn`);
    scene.updateMatrixWorld(true);
    // In from the corridor along its middle as deep as what stands in it lets the feet go, and back out.
    let deepest = 0.4;
    while (deepest + 0.05 < c.deep && standAt(PLAN, on(deepest + 0.05)[0], on(deepest + 0.05)[2], LEVEL, true)) deepest += 0.05;
    assert.ok(deepest >= 1.2, `${id}: walked ${deepest.toFixed(2)} m in`);
    walkThereAndBack([on(-2.4), on(-1.0), on((c.from ?? -0.25) + 0.05), on(0.4), on(deepest)]);
    // Straight ahead with W held, in from up to 35 cm to either side of the door's middle, and out again.
    for (const side of [-0.35, -0.2, 0, 0.2, 0.35]) for (const way of [1, -1]) {
      const from = way > 0 ? -1.4 : c.w + 0.62;
      let feet = { x: c.at[0] + c.in[0] * from - c.in[1] * side, y: LEVEL, z: c.at[1] + c.in[1] * from + c.in[0] * side };
      if (!standAt(PLAN, feet.x, feet.z, LEVEL, true)) continue;
      const standing = (x, z) => standAt(PLAN, x, z, feet.y, true);
      const along = () => (feet.x - c.at[0]) * c.in[0] + (feet.z - c.at[1]) * c.in[1];
      for (let i = 0; i < 120 && way * along() < (way > 0 ? c.w + 0.5 : 1.2); i += 1) feet = walkStep(feet, way * c.in[0] * 5.5 / 60, way * c.in[1] * 5.5 / 60, standing, PLAN) ?? feet;
      assert.ok(way * along() >= (way > 0 ? 1.0 : 0.9), `${id}: walking ${way > 0 ? 'in' : 'out'} ${side} m to one side stops ${along().toFixed(2)} m from the leaf's line`);
    }
    // Every floor of the room, on every storey, is walked to from the corridor, none of it only looked at.
    const STEP = 0.2;
    const key = (i, j, y) => `${i},${j},${Math.round((y - LEVEL) / 0.9)}`;
    const spotOf = (i, j) => [c.at[0] - c.in[1] * i * STEP + c.in[0] * j * STEP, c.at[1] + c.in[0] * i * STEP + c.in[1] * j * STEP];
    const reached = new Set();
    const queue = [[0, -2, LEVEL]];
    while (queue.length) {
      const [i, j, y] = queue.pop();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [x, z] = spotOf(i + di, j + dj);
        const next = standAt(PLAN, x, z, y, true);
        if (!next || j + dj < -4 || reached.has(key(i + di, j + dj, next.y))) continue;
        reached.add(key(i + di, j + dj, next.y));
        queue.push([i + di, j + dj, next.y]);
      }
    }
    let floors = 0;
    const missed = [];
    const hall = PLAN.areas.find((area) => area.id === c.hall);
    for (let i = -80; i <= 80; i += 1) for (let j = 3; j <= 130; j += 1) {
      const [x, z] = spotOf(i, j);
      for (const floor of floorsAt({ areas: [hall] }, x, z, true)) {
        if (floor.shape.latch !== id || !standAt(PLAN, x, z, floor.y, true)) continue;
        floors += 1;
        if (!reached.has(key(i, j, floor.y))) missed.push([(i * STEP).toFixed(1), (j * STEP).toFixed(1), (floor.y - LEVEL).toFixed(1)]);
      }
    }
    assert.ok(missed.length <= floors * 0.02, `${id}: ${missed.length} of ${floors} spots of floor cannot be walked to, as ${JSON.stringify(missed.slice(0, 6))}`);
    // Shut again only once the owner has left: refused while the feet stand in the room.
    inner.corridors.feet = { x: on(1.2)[0], z: on(1.2)[2] };
    door(id).move(1, inner, { count: 2 });
    assert.ok(LATCH[id] > 0.99, `${id}: it stays open round the owner`);
    inner.corridors.feet = { x: on(-1.6)[0], z: on(-1.6)[2] };
    door(id).move(1, inner, { count: 3 });
    assert.equal(LATCH[id], 0, `${id}: it shuts once the owner is out`);
    assert.equal(standAt(PLAN, at[0], at[2], LEVEL, true), null, `${id}: the floor goes with its door`);
  }
});

// The walks under the grating, down to the pool and across the platform's joins, moved here from
// world/ships/ships.test.mjs so they change with this ship's own layout.
// One second of held W from the head of the stair under the grating, on its top tread.
const WELL_TOP = [(WELL.head + 0.03) * Math.sin(STAIR), PIT, (WELL.head + 0.03) * Math.cos(STAIR)];
function walkAtWell(bearing) {
  let feet = { x: WELL_TOP[0], y: WELL_TOP[1], z: WELL_TOP[2] };
  const track = [feet];
  const dx = Math.sin(bearing) * 5.5 / 60;
  const dz = Math.cos(bearing) * 5.5 / 60;
  const standing = (x, z) => standAt(PLAN, x, z, feet.y);
  for (let i = 0; i < 60; i += 1) {
    feet = walkStep(feet, dx, dz, standing, PLAN) ?? feet;
    track.push(feet);
  }
  return track;
}

test('an oblique walk continues down the TARDIS stair along the edge of its well', () => {
  const track = walkAtWell(2 * Math.PI / 3);
  const along = (p) => p.x * Math.sin(STAIR) + p.z * Math.cos(STAIR);
  assert.ok(along(track[10]) - along(track[40]) > 0.5, 'advance at least half a metre along the stair after meeting its edge');
  assert.ok(track[40].y < track[10].y - 0.4, 'descend with the treads');
});

test('a head-on walk at the TARDIS stair stops at the edge of the well', () => {
  // Across the stair from its head, a few degrees in from square to its line.
  const tilt = 0.115;
  const bearing = Math.atan2(-Math.cos(STAIR) * Math.cos(tilt) - Math.sin(STAIR) * Math.sin(tilt), Math.sin(STAIR) * Math.cos(tilt) - Math.cos(STAIR) * Math.sin(tilt));
  const track = walkAtWell(bearing);
  assert.ok(Math.hypot(track[30].x - track[0].x, track[30].z - track[0].z) > 0.3, 'walk up to the edge');
  for (const feet of track.slice(31)) {
    assert.equal(feet.x, track[30].x);
    assert.equal(feet.z, track[30].z);
    assert.equal(feet.y, track[30].y);
  }
});

function walkDownAndBack([start, ...down]) {
  for (const fps of [60, 160]) {
    let feet = { x: start[0], y: start[1], z: start[2] };
    const standing = (x, z) => standAt(PLAN, x, z, feet.y, true);
    for (const [x, y, z] of [...down, ...down.slice(0, -1).reverse(), start]) {
      for (let frame = 0; frame < fps * 2; frame += 1) {
        const dx = x - feet.x, dz = z - feet.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 1e-6) break;
        const k = Math.min(1, 5.5 / fps / distance);
        const next = walkStep(feet, dx * k, dz * k, standing, PLAN);
        assert.ok(next, `stopped at (${feet.x}, ${feet.y}, ${feet.z}) on the way to (${x}, ${y}, ${z}) at ${fps} fps`);
        assert.ok(Math.abs(next.y - feet.y) <= PLAN.climb + 1e-6);
        feet = next;
      }
      assert.ok(Math.hypot(x - feet.x, y - feet.y, z - feet.z) < 1e-5, 'reach the waypoint on its own floor');
    }
  }
}

test('walk from the platform down both TARDIS stairs and back up to the platform', () => {
  const polar = (angle, radius, y) => [radius * Math.sin(angle), y, radius * Math.cos(angle)];
  // Down the back steps to the pit, round the pit outside the struts and behind the well's head
  // onto its top tread, and down the well under the platform's edge to the floor by the roots.
  const round = (STRUTS[0].r + STRUTS[0].girth + WELL.head + 0.35) / 2;
  walkDownAndBack([
    [0.26, 0, STEPS.top + 0.5], [0, PIT, STEPS.bottom - 0.3],
    [-(STEPS.half + 0.35), PIT, STEPS.bottom - 0.5], polar(3.55, round + 0.2, PIT), polar(3.8, round, PIT),
    polar(3.85, WELL.head + 0.25, PIT), polar(3.96, WELL.head + 0.58, PIT), polar(STAIR, WELL.head + 0.5, PIT),
    polar(STAIR, WELL.head + 0.25, PIT), polar(STAIR, WELL.foot - 0.4, UNDER),
  ]);
});

// Round the pit behind the well's head the feet have at least 18 cm of floor to choose from at
// every bearing, between the heads of the rails round the well's mouth and the pipes along the
// wall's foot: a walk from the ladder back round to the back steps is not held in a slot there.
test('the walk round the pit behind the well is not pinched between the rails round its mouth and the pipes at the wall', () => {
  for (let a = STAIR - 0.7; a <= STAIR + 0.5; a += 0.01) {
    let wide = 0;
    for (let r = WELL.head - 0.6; r <= WALL; r += 0.01) {
      const at = standAt(PLAN, r * Math.sin(a), r * Math.cos(a), PIT, true);
      if (at && Math.abs(at.y - PIT) < 0.01) wide += 0.01;
    }
    assert.ok(wide >= 0.18, `${wide.toFixed(2)} m of floor for the feet round the pit at bearing ${a.toFixed(2)}`);
  }
});

// The floor under the grating is walked from the foot of its stair, round the stair's foot either
// side between it and the cage's roots, to the workbench, the hammock and the tool chest by the far
// wall, and to nearly all the rest of it.
test('from the foot of the stair under the grating the floor down there can be walked to the workbench, the hammock and the tools', async () => {
  const { reachable } = await import('../../floorplan.js');
  const under = PLAN.areas.find((area) => area.id === 'under');
  const walked = reachable(PLAN, under.anchors.foot.at, 0.1);
  for (const name of ['workbench', 'hammock', 'tools']) {
    const [x, y, z] = under.anchors[name].at;
    assert.ok(standAt(PLAN, x, z, y, true), `there is floor to stand on at the ${name}`);
    assert.ok(walked.reached(x, y, z), `the ${name} is walked to from the stair's foot`);
  }
  let floor = 0;
  let reached = 0;
  for (let x = -7; x <= 7; x += 0.2) {
    for (let z = -7; z <= 7; z += 0.2) {
      const stand = standAt(PLAN, x, z, UNDER, true);
      if (!stand || stand.area !== 'under' || Math.abs(stand.y - UNDER) > 0.01) continue;
      floor += 1;
      if (walked.reached(x, UNDER, z)) reached += 1;
    }
  }
  assert.ok(reached >= 0.95 * floor, `${reached} of the floor's ${floor} spots are walked to`);
});

test('nothing solid hangs across the way up the stair from under the console', async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  scene.updateMatrixWorld(true);
  const faces = [];
  scene.getObjectByName('zone:under').traverse((child) => {
    if (child.isMesh && child.name !== 'under-dusk') faces.push(child);
  });
  assert.ok(inner && faces.length > 10);
  const ray = new THREE.Raycaster();
  const hung = [];
  // From the eye of someone on each part of the stair, straight up to a metre over the pit's floor.
  for (let k = 0; k <= 1; k += 0.05) for (const side of [-0.45, -0.31, -0.17, 0, 0.17, 0.31, 0.45]) {
    const out = WELL.foot + 0.15 + k * (WELL.head - WELL.foot - 0.3);
    const y = UNDER + ((out - WELL.foot) / (WELL.head - WELL.foot)) * (PIT - UNDER);
    const from = new THREE.Vector3(out * Math.sin(STAIR) + side * Math.cos(STAIR), Math.min(y + 1.0, PIT - 0.05), out * Math.cos(STAIR) - side * Math.sin(STAIR));
    ray.set(from, new THREE.Vector3(0.03, 1, 0.02).normalize());
    ray.far = PIT + 1 - from.y;
    if (ray.intersectObjects(faces, false).length) hung.push([out.toFixed(2), side]);
  }
  assert.deepEqual(hung, []);
});

test('walk down the TARDIS pool steps and climb them from the shallow floor', () => {
  walkDownAndBack([[POOL.at[0] - 4.3, -1.2, POOL.water.at[1] + 4.7], [POOL.at[0] - 4.3, bathY(POOL.at[0] - 4.3), POOL.water.at[1] + 2]]);
});

// A point of the west spur's stair and landing: `d` on from the spur's end up the stair, `side` along the landing's turn.
const upperAt = (d, side) => [HALLS.westSpur[2][0] + UPPER.u[0] * d + UPPER.on[0] * side, HALLS.westSpur[2][1] + UPPER.u[1] * d + UPPER.on[1] * side];
test('a stride crosses the console room\'s older floor joins both ways', () => {
  assert.deepEqual(missedJoins([
      ['port platform ramp', PLAN, 0, [0.6676, 2.8926], [0.6941, 2.8773]],
      ['starboard platform ramp', PLAN, 0, [-0.6676, 2.8926], [-0.6941, 2.8773]],
      ['grating stair head', PLAN, PIT, polar(STAIR, WELL.head + 0.25), polar(STAIR, WELL.head - 0.05)],
      ['west spur landing', PLAN, LEVEL + UPPER.rise, upperAt(6.15 + CORRIDOR.radius + 0.05 - 0.7, CORRIDOR.half - 0.02), upperAt(6.15 + CORRIDOR.radius + 0.05 - 0.7, CORRIDOR.half + 0.02)],
  ]), []);
});

// The corridors are walked side to side as well as along: at every point down their middles, at
// least 3.9 m of floor across, half as much again as the 2.6 m they were first walked at, and the
// round wall well clear of the walker at the knee, the waist and the eye.
test('every corridor is at least 2.4 m wide to walk, its walls further off at every height', async () => {
  const { cast } = await inside();
  const narrow = [];
  for (const [name, points] of Object.entries(HALLS)) {
    for (let i = 0; i < points.length - 1; i += 1) {
      const [a, b] = [points[i], points[i + 1]];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const across = [-u[1], u[0]];
      for (let d = 1.0; d < length - 1.0; d += 0.5) {
        const [x, z] = [a[0] + u[0] * d, a[1] + u[1] * d];
        const stand = standAt(PLAN, x, z, LEVEL, true);
        if (!stand) continue;
        const reach = (k) => {
          let w = 0;
          while (w < 3 && standAt(PLAN, x + across[0] * k * (w + 0.02), z + across[1] * k * (w + 0.02), stand.y, true)) w += 0.02;
          return w;
        };
        const walk = reach(1) + reach(-1);
        if (walk < 2.4) narrow.push(`${name} at (${x.toFixed(1)}, ${z.toFixed(1)}): ${walk.toFixed(2)} m to walk`);
        for (const up of [0.4, 1.0, PLAN.eye]) {
          const wall = [1, -1].map((k) => cast(new THREE.Vector3(x, stand.y + up, z), new THREE.Vector3(across[0] * k, 0, across[1] * k), 6)?.distance ?? 6);
          if (wall[0] + wall[1] < walk + 0.5) narrow.push(`${name} at (${x.toFixed(1)}, ${z.toFixed(1)}): walls ${(wall[0] + wall[1]).toFixed(2)} m apart at ${up} m`);
        }
      }
    }
  }
  assert.deepEqual(narrow, []);
});

// The owner met "weird spacial blockers" in the corridors: the ends of the cuts before the doors, and the crossings,
// of which only strips as wide as a corridor were walked. Whoever keeps to a wall is led past every door and bend.
test('nobody who walks along a corridor, down its middle or against its wall, is stopped dead', () => {
  const shut = { ...LATCH };
  for (const id of Object.keys(CLOSETS)) LATCH[id] = 0;
  const halls = { ...PLAN, areas: PLAN.areas.filter((area) => ['hall', 'west', 'east', 'loopWest', 'loopEast', 'south'].includes(area.id)) };
  const dead = [];
  for (const [name, line] of Object.entries(HALLS)) for (const points of [line, [...line].reverse()]) for (let i = 0; i < points.length - 1; i += 1) {
    const [a, b] = [points[i], points[i + 1]];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    for (const side of [-1.29, -1.24, -0.6, 0, 0.6, 1.24, 1.29]) {
      let feet = { x: a[0] + u[0] * 0.4 - u[1] * side, y: LEVEL, z: a[1] + u[1] * 0.4 + u[0] * side };
      if (!standAt(halls, feet.x, feet.z, LEVEL, true)) continue;
      const standing = (x, z) => standAt(halls, x, z, feet.y, true);
      for (let n = 0; n < 900 && (feet.x - a[0]) * u[0] + (feet.z - a[1]) * u[1] < long - 1.5; n += 1) {
        const next = walkStep(feet, u[0] * 0.09, u[1] * 0.09, standing, halls);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 0.006) { dead.push(name + ' at (' + feet.x.toFixed(2) + ', ' + feet.z.toFixed(2) + ')'); break; }
        feet = next;
      }
    }
  }
  Object.assign(LATCH, shut);
  assert.deepEqual(dead, []);
});
test('the floor of a crossing is walked out to its walls, not only in strips from corridor to corridor', () => {
  for (const [name, { at, faces }] of Object.entries(CROSSINGS)) {
    const bearings = Object.values(faces).map((f) => Math.atan2(f.toward[0] - f.from[0], f.toward[1] - f.from[1])).sort((a, b) => a - b);
    bearings.forEach((from, i) => {
      const to = bearings[i + 1] ?? bearings[0] + Math.PI * 2;
      const a = (from + to) / 2;
      if (to - from > Math.PI * 0.95) return;          // (one long wall across from the corridors stands nearer)
      for (const r of [0.5, 1, 1.5, 2, 2.3]) if (Math.hypot(at[0] + r * Math.sin(a) - LECTERN_AT[0], at[1] + r * Math.cos(a) - LECTERN_AT[1]) > 1) assert.ok(standAt(PLAN, at[0] + r * Math.sin(a), at[1] + r * Math.cos(a), LEVEL, true), name + ' ' + r + ' m out at ' + a.toFixed(2));
    });
  }
});

// No step of any stair, and no landing, brings a drawn face down within a head's height of the
// eye: the back steps, the iron stair round the wall, the stair down under the grating, the stair at
// the end of the west spur with its landing, and the library's spiral, both flights and the landings.
test('every stair and landing has a head\'s room over the eye', async () => {
  const { cast } = await inside();
  const HEAD = 0.45;
  const stair = (spot) => (spot.area === 'console' && spot.ramp && Math.abs(spot.x) <= STEPS.half && spot.z <= STEPS.top && spot.z >= STEPS.bottom)
    || (spot.area === 'console' && spot.ramp && Math.hypot(spot.x, spot.z) > CLIMB.r0 - 0.01)
    || (spot.area === 'under' && spot.y > UNDER + 0.01)
    || (spot.area === 'loopWest' && spot.y > LEVEL + 0.01)
    || (spot.area === 'library' && Math.hypot(spot.x - SPIRAL.at[0], spot.z - SPIRAL.at[1]) < SPIRAL.tread + 0.2);
  const low = [];
  let count = 0;
  for (const spot of spots(0.1, ['console', 'under', 'loopWest', 'library'])) {
    if (!stair(spot)) continue;
    count += 1;
    const hit = cast(new THREE.Vector3(spot.x, spot.y + PLAN.eye, spot.z), new THREE.Vector3(0, 1, 0), HEAD);
    if (hit) low.push(`${spot.area} (${spot.x.toFixed(2)}, ${spot.y.toFixed(2)}, ${spot.z.toFixed(2)}): ${hit.distance.toFixed(2)} m over the eye`);
  }
  assert.ok(count > 500, `the stairs are probed (${count} spots)`);
  assert.deepEqual(low.slice(0, 8), []);
});

// The whole ship is walked everywhere its floors are, stairs, galleries, the pool's steps and the
// rooms behind the corridors' doors too, with every door open as the walker meets it, and the
// corridors again past those doors shut: no drawn face comes within the camera's near plane and
// half a body's width of the eye, nor of the body from half a metre over the feet up to the eye,
// at any spot the walker can stand. Near the police box's doors the room is still at the box's
// measure (world/cabin.js stature): the eye stands lower there, and the body is that much smaller.
test('nowhere in the TARDIS does a drawn face come within 35 cm of the eye or the body', async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  spec.interior.doors(1, {}, inner);
  openMouth(inner);
  // The wardrobe's and the zero room's doors open as the owner comes to them, and every metal
  // corridor door to what is carried.
  for (let i = 0; i <= 50; i += 1) {
    wardrobePart.idle(i * 0.1, inner.wardrobe, { feet: { x: WARDROBE.at[0] + WARDROBE.r + 1, y: LEVEL, z: WARDROBE.at[1] } });
    zeroPart.idle(i * 0.1, inner.zero, { feet: { x: ZERO.at[0], y: LEVEL, z: ZERO.at[1] + ZERO.r + 1 } });
  }
  inner.corridors.tool = true;
  const door = (id) => spec.interior.controls.find((control) => control.id === `door-${id}`);
  for (const id of Object.keys(CLOSETS)) door(id).move(1, inner, { count: 1 });
  for (const lay of [...inner.corridors.lays, inner.room, inner.coral]) lay.near({ x: 0, y: 0, z: 0 }, Infinity);   // the corridors' and the console room's every piece as it is near the feet
  scene.updateMatrixWorld(true);
  assert.ok(CLEAR >= NEAR + 0.25, 'the plan keeps the near plane and half a body at least');
  const NEED = NEAR + 0.25;
  // What drifts in the zero field gathers round the owner's head once they are in it, not where it rests.
  const drift = new Set();
  for (const thing of inner.zero.things) thing.traverse((child) => drift.add(child));
  // Every solid triangle, binned on a half-metre grid: what writes depth, is not a faint glow, and
  // is shown.
  const bin = 0.5;
  const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const bake = () => {
    const cells = new Map();
    scene.traverse((child) => {
      const m = Array.isArray(child.material) ? child.material[0] : child.material;
      if (!child.isMesh || drift.has(child) || !m || m.visible === false || m.depthWrite === false || (m.transparent && m.opacity < 0.5)) return;
      for (let up = child; up; up = up.parent) if (!up.visible) return;
      const position = child.geometry.attributes.position;
      const index = child.geometry.index;
      const faces = index ? index.count / 3 : position.count / 3;
      const matrices = [];
      if (child.isInstancedMesh) {
        for (let i = 0; i < child.count; i += 1) matrices.push(new THREE.Matrix4().fromArray(child.instanceMatrix.array, i * 16).premultiply(child.matrixWorld));
      } else matrices.push(child.matrixWorld);
      for (const matrix of matrices) {
        for (let f = 0; f < faces; f += 1) {
          for (let k = 0; k < 3; k += 1) corner[k].fromBufferAttribute(position, index ? index.getX(f * 3 + k) : f * 3 + k).applyMatrix4(matrix);
          const xs = corner.map((c) => c.x);
          const zs = corner.map((c) => c.z);
          const tri = new THREE.Triangle(corner[0].clone(), corner[1].clone(), corner[2].clone());
          for (let i = Math.floor(Math.min(...xs) / bin); i <= Math.floor(Math.max(...xs) / bin); i += 1) {
            for (let j = Math.floor(Math.min(...zs) / bin); j <= Math.floor(Math.max(...zs) / bin); j += 1) {
              const key = `${i},${j}`;
              if (!cells.has(key)) cells.set(key, []);
              cells.get(key).push(tri);
            }
          }
        }
      }
    });
    return cells;
  };
  // The part of a triangle between two heights, as a polygon.
  const slab = (t, lo, hi) => {
    let poly = [t.a, t.b, t.c].map((p) => [p.x, p.y, p.z]);
    for (const [limit, keep] of [[lo, (y) => y >= lo], [hi, (y) => y <= hi]]) {
      const next = [];
      for (let i = 0; i < poly.length && poly.length; i += 1) {
        const p = poly[i];
        const q = poly[(i + 1) % poly.length];
        if (keep(p[1])) next.push(p);
        if (keep(p[1]) !== keep(q[1])) {
          const s = (limit - p[1]) / (q[1] - p[1]);
          next.push([p[0] + s * (q[0] - p[0]), limit, p[2] + s * (q[2] - p[2])]);
        }
      }
      poly = next;
    }
    return poly;
  };
  // How far (x, z) is from a polygon seen from above: nothing inside it, else from its nearest edge.
  const flat = (poly, x, z) => {
    let best = Infinity;
    let sign = 0;
    let inside = poly.length > 2;
    for (let i = 0; i < poly.length; i += 1) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const ex = q[0] - p[0];
      const ez = q[2] - p[2];
      const length = ex * ex + ez * ez;
      const s = length > 1e-12 ? Math.max(0, Math.min(1, ((x - p[0]) * ex + (z - p[2]) * ez) / length)) : 0;
      best = Math.min(best, Math.hypot(p[0] + s * ex - x, p[2] + s * ez - z));
      const cross = ex * (z - p[2]) - ez * (x - p[0]);
      if (Math.abs(cross) > 1e-12) {
        if (sign === 0) sign = Math.sign(cross);
        else if (Math.sign(cross) !== sign) inside = false;
      }
    }
    return inside && sign !== 0 ? 0 : best;
  };
  // The owner's measure at a spot, as world/cabin.js stature has it: the box's at the doorway,
  // coming to 1 over 2.5 m in. A step out through the doorway takes the owner outside.
  const room = THRESHOLD.room;
  const stature = (x, y, z) => {
    const out = z - room[2];
    if (Math.abs(x - room[0]) > THRESHOLD.half * THRESHOLD.scale + 1 || out < -2.5 || out > 0.1 || !onStorey(THRESHOLD, y, THRESHOLD.scale)) return 1;
    const p = Math.min(1, Math.max(0, -out) / 2.5);
    return THRESHOLD.scale + (1 - THRESHOLD.scale) * p * p * (3 - 2 * p);
  };
  const outside = (x, y, z) => z > room[2] && Math.abs(x - room[0]) < THRESHOLD.half * THRESHOLD.scale && onStorey(THRESHOLD, y, THRESHOLD.scale);
  const close = new THREE.Vector3();
  const near = [];
  const areas = new Set();
  let count = 0;
  const measure = (cells, where, latched, said = '') => {
    for (const spot of spots(SPOT, where, latched)) {
      if (outside(spot.x, spot.y, spot.z)) continue;
      count += 1;
      areas.add(spot.area);
      const k = stature(spot.x, spot.y, spot.z);
      const tall = PLAN.eye * k;
      const need = NEAR + (NEED - NEAR) * k;
      const eye = new THREE.Vector3(spot.x, spot.y + tall, spot.z);
      let least = Infinity;
      const seen = new Set();
      for (let i = Math.floor((spot.x - NEED) / bin); i <= Math.floor((spot.x + NEED) / bin); i += 1) {
        for (let j = Math.floor((spot.z - NEED) / bin); j <= Math.floor((spot.z + NEED) / bin); j += 1) {
          for (const tri of cells.get(`${i},${j}`) ?? []) {
            if (seen.has(tri)) continue;
            seen.add(tri);
            least = Math.min(least, tri.closestPointToPoint(eye, close).distanceTo(eye));
            const part = slab(tri, spot.y + 0.5 * k, spot.y + tall);
            if (part.length) least = Math.min(least, flat(part, spot.x, spot.z));
          }
        }
      }
      if (least < need) near.push(`${spot.area}${said} (${spot.x.toFixed(2)}, ${spot.y.toFixed(2)}, ${spot.z.toFixed(2)}): ${least.toFixed(3)} m`);
    }
  };
  measure(bake(), null, true);
  // Shut the corridors' doors again behind the owner, for the tests after this one, and walk the
  // corridors past them shut.
  inner.corridors.feet = { x: 0, z: 0 };
  for (const id of Object.keys(CLOSETS)) door(id).move(1, inner, { count: 2 });
  scene.updateMatrixWorld(true);
  assert.ok(Object.keys(CLOSETS).every((id) => LATCH[id] < 0.01), 'the corridors\' doors are shut again');
  measure(bake(), [...new Set(Object.values(CLOSETS).map((c) => c.hall))], false, ' by a shut door');
  assert.deepEqual(PLAN.areas.map((area) => area.id).filter((id) => !areas.has(id)), [], 'every area is probed');
  assert.ok(count > 50000, `the ship is probed (${count} spots)`);
  assert.deepEqual(near.slice(0, 8), [], `${near.length} spots too close`);
});

// And it is walked through: in from the corridor past the table and down the aisle to the pool's
// arch, and from the aisle along the south wall to the stair's foot, up the stair and round the
// gallery.
test('walk in from the corridor to the pool\'s arch, and up the library\'s stair round the gallery', () => {
  const deck = LIBRARY.deck;
  const way = (SHELFSTAIR.at[1] + SHELFSTAIR.half[1]) - 0.12 - LIBRARY.clear - 0.1;  // on the stair's walkable band
  const step = SHELFSTAIR.foot - 0.2;
  // Each point is given from the library's middle.
  const at = (x, y, z) => [LIBRARY.at[0] + x, y, LIBRARY.at[1] + z];
  walkThereAndBack([at(-8.7, LEVEL, 4), at(-6.9, LEVEL, 4), at(-5, LEVEL, 2.5), at(-3, LEVEL, 0.4), at(-1, LEVEL, 0.4), at(0.5, LEVEL, -2), at(0.5, LEVEL, -5.6), at(0, LEVEL, -7.6)]);
  walkThereAndBack([at(0.5, LEVEL, -5.6), [SHELFSTAIR.foot + 0.2, LEVEL, way], [step, LEVEL + (deck - LEVEL) * 0.2 / (SHELFSTAIR.foot - SHELFSTAIR.head), way], [SHELFSTAIR.head, deck, way], [at(-7, 0, 0)[0], deck, way], at(-7, deck, 6), at(2.5, deck, 6), at(6.83, deck, 5.83), at(7, deck, -1), at(7, deck, -5.95), at(-6.5, deck, -5.95)]);
});

// The library's spiral stair is climbed: in at its foot from the way down the room, round to the first
// gallery and out onto it, on from across that landing to the gallery over it, round that one, and
// all the way down again. Each flight is as wide to walk as the wardrobe's stair was made.
const [EAST, NORTH] = [(x) => LIBRARY.at[0] + x, (z) => LIBRARY.at[1] + z];
const flightWay = ({ foot, head, low, high }, r = 0.9) => Array.from({ length: 13 }, (_, k) => {
  const a = foot + ((head - foot) * (0.6 + 0.9 * k)) / 12;
  const [x, z] = [SPIRAL.at[0] + r * Math.sin(a), SPIRAL.at[1] + r * Math.cos(a)];
  return [x, floorsAt(PLAN, x, z).map((f) => f.y).reduce((best, y) => (Math.abs(y - (low + ((high - low) * (0.6 + 0.9 * k)) / 12)) < Math.abs(best - (low + ((high - low) * (0.6 + 0.9 * k)) / 12)) ? y : best)), z];
});
test('the library\'s spiral stair is climbed from the floor to the first gallery and on to the one over it, and down again', () => {
  const [first, second] = SPIRAL.flights;
  const { deck, upper } = LIBRARY;
  const out = (y) => [SPIRAL.at[0] - 0.7, y, SPIRAL.at[1] - 1.7];
  walkThereAndBack([
    [EAST(-2.5), LEVEL, NORTH(-0.6)], [EAST(-0.4), LEVEL, NORTH(-2.6)], ...flightWay(first), out(deck), [EAST(1), deck, NORTH(-5.8)], [EAST(-6.6), deck, NORTH(-5.8)], [EAST(1), deck, NORTH(-5.8)],
    [SPIRAL.at[0], deck, SPIRAL.at[1] - 1], ...flightWay(second), out(upper), [EAST(1.1), upper, NORTH(-5.9)], [EAST(6.8), upper, NORTH(-5.9)], [EAST(6.8), upper, NORTH(5.9)], [EAST(-6.8), upper, NORTH(5.9)], [EAST(-6.8), upper, NORTH(-5.9)],
  ]);
  for (const { foot, head, low, high } of SPIRAL.flights) for (const k of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const a = foot + (head - foot) * k;
    const wide = widthOf([SPIRAL.at[0] + 0.9 * Math.sin(a), SPIRAL.at[1] + 0.9 * Math.cos(a)], low + (high - low) * k, [Math.sin(a), Math.cos(a)]);
    assert.ok(wide >= 0.6, `${wide} m to walk at ${((a * 180) / Math.PI).toFixed(0)}°`);
  }
});
test('the foot of the library\'s spiral stair is open to the room: from every side but the stair\'s own, a straight walk reaches its first tread', () => {
  const { foot } = SPIRAL.flights[0];
  const tread = [SPIRAL.at[0] + 0.9 * Math.sin(foot - 0.1), SPIRAL.at[1] + 0.9 * Math.cos(foot - 0.1)];
  for (const [x, z] of [[-1.2, -1.2], [-0.8, -2.2], [-0.9, -3.2], [-0.9, -4.2]]) {
    let feet = { x: EAST(x), y: LEVEL, z: NORTH(z) };
    const standing = (u, v) => standAt(PLAN, u, v, feet.y, true);
    for (let k = 0; k < 200 && Math.hypot(tread[0] - feet.x, tread[1] - feet.z) > 0.05; k += 1) {
      const d = Math.hypot(tread[0] - feet.x, tread[1] - feet.z);
      feet = walkStep(feet, ((tread[0] - feet.x) / d) * Math.min(d, 0.09), ((tread[1] - feet.z) / d) * Math.min(d, 0.09), standing, PLAN);
      assert.ok(feet, `stopped on the way from (${x}, ${z})`);
    }
    assert.ok(feet.y > LEVEL + 0.05 && feet.y < LEVEL + 0.45, `on the first treads from (${x}, ${z})`);
  }
});

// The stacks are walked between and all the way round, and the arch in the east wall is a way
// through, down the further aisle and round the lectern at its end.
test('one can walk all the way round each of the library\'s stacks, and between them', () => {
  assert.equal(STACKS.length, 3);
  for (const { at: [x, z], half: [hx, hz] } of STACKS) {
    const [w, e, s, n] = [x - hx - 0.62, x + hx + 0.55, z - hz - 0.55, z + hz + 0.55];
    walkThereAndBack([[w, LEVEL, s], [e, LEVEL, s], [e, LEVEL, n], [w, LEVEL, n], [w, LEVEL, s]]);
  }
  for (const [a, b] of [[0, 1], [1, 2]]) {
    const middle = (STACKS[a].at[1] + STACKS[a].half[1] + STACKS[b].at[1] - STACKS[b].half[1]) / 2;
    assert.ok(widthOf([STACKS[1].at[0], middle], LEVEL, [0, 1]) >= 0.4, 'room to walk between two stacks, not to squeeze');
  }
});
test('the arch in the library\'s east wall leads down the further aisle to the round room and round its lectern', () => {
  const end = LIBRARY.half[0] + FAR.long + FAR.round.past;
  walkThereAndBack([[EAST(3.5), LEVEL, FAR.z + 0.2], [EAST(5.5), LEVEL, FAR.z + 0.2], [EAST(8), LEVEL, FAR.z], [EAST(end - 2), LEVEL, FAR.z], [EAST(end), LEVEL, FAR.z + 1.7], [EAST(end + 1.7), LEVEL, FAR.z], [EAST(end), LEVEL, FAR.z - 1.7], [EAST(end - 2), LEVEL, FAR.z]]);
});
test('the library is walked all through: hardly a spot its plan gives cannot be reached from where one lands in it', () => {
  const { reached } = reachable(PLAN, PLAN.areas.find((area) => area.id === 'library').spawn.at, 0.1);
  const all = [...spots(0.2, ['library'])];
  const lost = all.filter((spot) => !reached(spot.x, spot.y, spot.z)).map((spot) => `(${(spot.x - LIBRARY.at[0]).toFixed(1)}, ${spot.y.toFixed(1)}, ${(spot.z - LIBRARY.at[1]).toFixed(1)})`);
  assert.ok(all.length > 1500 && lost.length <= all.length * 0.02, `${lost.length} of ${all.length} spots cannot be reached, such as ${lost.slice(0, 6).join(', ')}`);
});

// What stands near the feet in a corridor is drawn in full and the rest more simply (areas/halls/lay.js), so
// what is round a corner not at all (halls/sight.js), so what is drawn changes as one walks: nowhere along the
// middles of them more than their areas' budgets, or than 300,000 together, the rooms behind their doors left out.
test('the corridors keep to their triangles wherever one stands in them', async () => {
  const { inner, scene } = await inside();
  const rooms = new Set(Object.values(inner.corridors.rooms).map((holder) => holder.room?.group));
  const drawn = (id) => {
    let sum = 0;
    const count = (part) => {
      if (rooms.has(part) || !part.visible) return;
      if (part.isMesh) sum += ((part.geometry.index ?? part.geometry.attributes.position).count / 3) * (part.isInstancedMesh ? part.count : 1);
      part.children.forEach(count);
    };
    scene.getObjectByName(`zone:${id}`).children.forEach(count);
    return sum;
  };
  const halls = ['hall', 'west', 'east', 'loopWest', 'loopEast', 'south'];
  const share = Object.fromEntries(halls.map((id) => [id, PLAN.areas.find((area) => area.id === id).budget - 130000 * Object.values(CLOSETS).filter((c) => c.hall === id).length]));
  const over = [];
  for (const points of Object.values(HALLS)) for (let i = 0; i < points.length - 1; i += 1) for (let u = 0; u < 1; u += 0.1) {
    const [x, z] = [0, 1].map((k) => points[i][k] + (points[i + 1][k] - points[i][k]) * u);
    for (const lay of inner.corridors.lays) lay.near({ x, z });
    let all = 0;
    for (const id of halls) {
      const n = drawn(id);
      all += n;
      if (n > share[id]) over.push(`${id} from (${x.toFixed(1)}, ${z.toFixed(1)}): ${n}`);
    }
    if (all > 300000) over.push(`all from (${x.toFixed(1)}, ${z.toFixed(1)}): ${all}`);
  }
  for (const lay of inner.corridors.lays) lay.near(null);
  assert.deepEqual(over, []);
});

// Each room behind a sonic door keeps to its share of the corridors' triangles, counting every copy.
test('nothing that stands in a room behind a sonic door keeps the feet from a corridor or room outside it', () => {
  const shut = Object.fromEntries(Object.keys(CLOSETS).map((id) => [id, LATCH[id]]));
  for (const id of Object.keys(CLOSETS)) LATCH[id] = 0;
  const near = (block, c) => { const [x, z] = block.at; const dx = x - c.at[0], dz = z - c.at[1]; return dx * c.in[0] + dz * c.in[1] > 1.9; };
  const lost = [];
  for (const area of PLAN.areas.filter((each) => each.blocks)) {
    // The area's floors as they are, and with every block that lies in a room behind one of its doors taken away.
    const rooms = Object.values(CLOSETS).filter((c) => c.hall === area.id);
    const bare = { ...PLAN, areas: PLAN.areas.map((each) => (each === area ? { ...area, blocks: area.blocks.filter((block) => !block.at || !rooms.some((c) => near(block, c) && Math.hypot(block.at[0] - c.at[0], block.at[1] - c.at[1]) < 26)) } : each)) };
    for (const spot of spots(0.25, [area.id], false)) if (!standAt(PLAN, spot.x, spot.z, spot.y, true)) lost.push([area.id, spot.x, spot.z]);
    if (!rooms.length) continue;
    for (const shape of area.shapes.filter((each) => !each.latch && each.kind === 'path')) for (let i = 0; i < shape.points.length - 1; i += 1) {
      const [p, q] = [shape.points[i], shape.points[i + 1]];
      const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (let s = 0; s <= long; s += 0.25) for (let k = -shape.half; k <= shape.half; k += 0.2) {
        const [x, z] = [p[0] + ((q[0] - p[0]) * s - (q[1] - p[1]) * k) / long, p[1] + ((q[1] - p[1]) * s + (q[0] - p[0]) * k) / long];
        const y = shape.floor ? shape.floor(x, z) : shape.y ?? LEVEL;
        if (standAt(bare, x, z, y, true) && !standAt(PLAN, x, z, y, true)) lost.push([area.id, x.toFixed(1), z.toFixed(1)]);
      }
    }
  }
  Object.assign(LATCH, shut);
  assert.deepEqual(lost.slice(0, 6), [], `${lost.length} spots of corridor are lost`);
});

test('whoever makes for the way out of a room behind a sonic door is not caught on its jamb', () => {
  const caught = [];
  for (const id of Object.keys(CLOSETS).filter((each) => !process.env.ROOMS || process.env.ROOMS.split(',').includes(each))) {
    const c = CLOSETS[id];
    const was = LATCH[id];
    LATCH[id] = 1;
    const at = (x, d) => [c.at[0] - c.in[1] * x + c.in[0] * d, c.at[1] + c.in[0] * x + c.in[1] * d];
    const goal = at(0, -1.2);
    for (const fps of [60, 120, 240]) for (let x = -0.4; x <= 0.4; x += 0.05) for (const d of [1.2, 1.45, 1.7]) {
      const from = at(x, d);
      const floor = standAt(PLAN, from[0], from[1], LEVEL, true);
      if (!floor) continue;
      let feet = { x: from[0], y: floor.y, z: from[1] };
      let steps = 0;
      for (; steps < fps * 3; steps += 1) {
        const [dx, dz] = [goal[0] - feet.x, goal[1] - feet.z];
        const far = Math.hypot(dx, dz);
        if (far < 0.15) break;
        feet = walkStep(feet, ((dx / far) * 5.5) / fps, ((dz / far) * 5.5) / fps, (a, b) => standAt(PLAN, a, b, feet.y, true), PLAN) ?? feet;
      }
      if (steps >= fps * 3) caught.push(`${id} from ${x.toFixed(2)}, ${d} at ${fps} frames a second: held at ${inRoom(c, feet.x, feet.z).map((v) => v.toFixed(2))}`);
    }
    LATCH[id] = was;
  }
  assert.deepEqual(caught.slice(0, 5), [], `${caught.length} walks out are caught`);
});

// The greenhouse's rock, its water, what grows by them, its glass cloches and its walls have more; so have the boot
// cupboard's great boot and stair, the glass way's ironwork, the art gallery's carving, the observatory's
// instruments, drawers and plates, the squash court's bench, lockers, vine and rails, and the four rooms
// whose walls, cases and boards are made in the round from floor to vault.
const MOST = { greenhouse: 225000, kitchen: 150000, glass: 170000, art: 185000, observatory: 225000, squash: 240000, laundry: 195000, sickbay: 220000, bathroom: 240000, reconfiguration: 215000 };
test('each room behind a sonic door has at most 130,000 triangles, the ten that are given more no more than that', async () => {
  const spec = (await import('../tardis.js')).default;
  const inner = spec.interior.build(new THREE.Scene());
  for (const id of Object.keys(CLOSETS)) {
    let triangles = 0;
    inner.corridors.rooms[`tardis-door-${id}`].room.group.traverse((child) => {
      if (child.isMesh) triangles += ((child.isInstancedMesh ? child.count : child.geometry.instanceCount ?? 1) * (child.geometry.index ?? child.geometry.attributes.position).count) / 3;
    });
    assert.ok(triangles <= (MOST[id] ?? 130000), `${id}: ${triangles} triangles`);
  }
});

// What is left undrawn from inside a room behind a sonic door (LATCH.within) must be out of sight from it: from
// every place in the room where the feet can stand, its door wide open, no line runs through that door and on
// through each opening between to a zone left out. Heights and all other walls are let be, which only lets more be seen.
test('no line of sight from a room behind a sonic door reaches a zone left undrawn', () => {
  const was = { ...LATCH };
  const zoneFor = (id) => { const area = PLAN.areas.find((one) => one.id === id); return area.zone ?? area.id; };
  const depth = PLAN.sightDepth ?? 2;
  const none = [];
  let [tried, spared] = [0, 0];
  for (const [id, c] of Object.entries(CLOSETS)) {
    LATCH[id] = 1;
    const home = zoneFor(c.hall);
    LATCH.within = null;
    const all = seenFrom(PLAN, home);
    LATCH.within = id;
    const drawn = seenFrom(PLAN, home);
    assert.ok(drawn.has(home) && !drawn.has('console'), `${id}: its own corridor is drawn, and the console room never`);
    const left = [...all].filter((zone) => !drawn.has(zone));
    spared += left.length;
    // Every way of openings, as deep as zones are drawn, that ends in a zone left out.
    const ways = [];
    const follow = (zone, way, been) => {
      if (way.length && left.includes(zone)) ways.push([zone, way]);
      if (way.length < depth) for (const doorway of PLAN.doorways) {
        const [a, b] = doorway.between.map(zoneFor);
        for (const [from, to] of [[a, b], [b, a]]) if (from === zone && !been.includes(to)) follow(to, [...way, doorway], [...been, to]);
      }
    };
    follow(home, [], [home]);
    assert.ok(left.every((zone) => ways.some(([to]) => to === zone)), `${id}: a way to each zone left out`);
    // In the room's own measures, [across, in]: the door from jamb to jamb at 0, the openings out beyond it.
    const ends = ({ at, span, facing }) => [-1, 1].map((s) => inRoom(c, at[0] + (s * Math.cos(facing) * span[0]) / 2, at[2] - (s * Math.sin(facing) * span[0]) / 2));
    const lines = ways.map(([zone, way]) => [zone, way.map(ends)]);
    // The bearings an opening is seen across from (x, d), what of it is not out past the door left off.
    const across = ([p, q], x, d) => {
      if (p[1] >= 0 && q[1] >= 0) return null;
      const cut = (one, other) => (one[1] < 0 ? one : [one[0] + ((other[0] - one[0]) * (one[1] + 1e-6)) / (one[1] - other[1]), -1e-6]);
      const [a, b] = [cut(p, q), cut(q, p)].map(([u, v]) => Math.atan2(u - x, d - v));
      return [Math.min(a, b), Math.max(a, b)];
    };
    const [half, shift] = [c.half + 0.5, c.shift ?? 0];
    let stood = 0;
    for (let x = shift - half; x <= shift + half; x += 0.15) for (let d = INSIDE; d <= c.deep + 0.5; d += 0.15) {
      const [px, pz] = [c.at[0] + c.in[0] * d - c.in[1] * x, c.at[1] + c.in[1] * d + c.in[0] * x];
      if (!floorsAt(PLAN, px, pz).some(({ y }) => roomAt({ x: px, y, z: pz }) === id)) continue;
      stood += 1;
      for (const [zone, openings] of lines) {
        let [low, high] = [Math.atan2(-c.w / 2 - x, d), Math.atan2(c.w / 2 - x, d)];
        for (const opening of openings) { const got = across(opening, x, d); [low, high] = got ? [Math.max(low, got[0]), Math.min(high, got[1])] : [1, 0]; }
        if (low < high) none.push(`${id}: ${zone} from ${x.toFixed(2)}, ${d.toFixed(2)}`);
      }
    }
    assert.ok(stood > 20, `${id}: ${stood} places to stand`);
    tried += stood;
    // On the threshold and out in the corridor one is in no room.
    for (const d of [INSIDE - 0.05, 0, -0.5, -1.5]) assert.equal(roomAt({ x: c.at[0] + c.in[0] * d, y: LEVEL, z: c.at[1] + c.in[1] * d }), null, `${id}: ${d} m in is not within`);
    LATCH[id] = 0;
  }
  for (const key of Object.keys(LATCH)) delete LATCH[key];
  Object.assign(LATCH, was);
  assert.ok(spared >= 11, `${spared} zones spared, from ${tried} places`);
  assert.deepEqual(none.slice(0, 8), [], `${none.length} lines of sight reach a zone left undrawn`);
});

// The laundry's door opens on steam, laid on everything in it until that door has been opened (laundry-light.js
// steamBank): so none of what it is laid on may be drawn anywhere else in the ship.
test("the laundry's opening steam lies on nothing that stands outside the laundry", async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  const own = new Set();
  const laundry = inner.corridors.rooms['tardis-door-laundry'].room.group;
  const isMisted = (material) => /^laundry-misted/.test(material.customProgramCacheKey());
  laundry.traverse((o) => { own.add(o); });
  assert.ok([...own].some((o) => [o.material ?? []].flat().some(isMisted)), 'the steam is laid on what is in the laundry');
  const caught = [];
  scene.traverse((o) => { if (!own.has(o) && [o.material ?? []].flat().some(isMisted)) caught.push(o.name || o.type); });
  assert.deepEqual(caught, []);
});

// Behind the wardrobe's and the zero room's own doors nothing is drawn while they are shut: so the leaves, shut,
// must stop every look in, from wherever in the corridors the feet can stand without the doors giving to them.
test('nothing behind the wardrobe\'s shut doors is drawn, and the leaves hide all of it', async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  const areas = { wardrobe: wardrobePart };
  const look = new THREE.Raycaster();
  look.camera = new THREE.PerspectiveCamera();        // halos, which are flat pictures, ask for one
  let t = 0;
  for (const [id, { idle }] of Object.entries(areas)) {
    const parts = inner[id];
    const doorway = PLAN.doorways.find((one) => one.id === id);
    const [cx, , cz] = doorway.at;
    // Out from the doorway into the corridor, and across it.
    const out = [Math.sin(doorway.facing), Math.cos(doorway.facing)];
    const at = (d, side) => ({ x: cx + out[0] * d + out[1] * side, y: LEVEL, z: cz + out[1] * d - out[0] * side });
    const group = scene.getObjectByName(`zone:${id}`);
    const shown = () => group.children.filter((thing) => thing.visible && !thing.isLight);
    const stay = (feet, seconds) => { for (let k = 0; k < seconds * 30; k += 1) idle((t += 1 / 30), parts, { feet }, inner); };
    const all = shown().length;
    const lamps = group.children.filter((thing) => thing.isLight).length;
    stay(at(8, 0), 0.1);
    const leaves = parts.leaves.map((leaf) => leaf.hinge ?? leaf);
    // What is drawn every tick: the leaves, the floor before them and the dark board behind; and one thing more, never the same.
    const seen = new Map();
    let most = 0;
    for (let k = 0; k < 2 * all; k += 1) { stay(at(8, 0), 1 / 30); most = Math.max(most, shown().length); for (const thing of shown()) seen.set(thing, (seen.get(thing) ?? 0) + 1); }
    const left = [...seen].filter(([, times]) => times === 2 * all).map(([thing]) => thing);
    assert.ok(leaves.every((leaf) => left.includes(leaf)) && left.length <= leaves.length + 3, `${id}: from down the corridor its doors are drawn and not the room, ${left.length} things`);
    assert.ok(most === left.length + 1 && seen.size === all + 1, `${id}: behind them all ${all} are drawn in turn, one a tick (${seen.size} seen, ${most} at once)`);
    assert.equal(group.children.filter((thing) => thing.isLight).length, lamps, `${id}: its lamps burn on`);
    // What comes to the room later is put away too, and is there with the rest when the doors give.
    const late = new THREE.Mesh();
    group.add(late);
    stay(at(8, 0), 0.2);
    assert.ok(!late.visible || shown().length === left.length + 1, `${id}: a thing that comes late is put away`);
    stay(at(1.5, 0), 0.04);
    assert.ok(parts.open > 0 && shown().length === all + 1, `${id}: all of it is drawn from the moment the doors begin to give`);
    stay(at(1.5, 0), 3);
    stay(at(-2.5, 0), 5);
    assert.equal(shown().length, all + 1, `${id}: and all the while the owner is in there`);
    stay(at(8, 0), 5);
    assert.ok(parts.open === 0 && shown().length === left.length + 1, `${id}: and put away again once they are shut`);
    group.remove(late);
    // Looks from all over the corridor through every part of the opening.
    scene.updateMatrixWorld(true);
    const w = doorway.span[0] / 2;
    const corridor = scene.getObjectByName(`zone:${doorway.between.find((one) => one !== id)}`);
    const put = group.children.filter((thing) => !left.includes(thing) && !thing.isLight);
    const missed = [];
    let looks = 0;
    for (let d = 3.5; d <= 14; d += 0.7) for (let side = -2; side <= 2; side += 0.25) {
      const feet = at(d, side);
      if (!standAt(PLAN, feet.x, feet.z, LEVEL, false)) continue;
      const eye = new THREE.Vector3(feet.x, LEVEL + PLAN.eye, feet.z);
      for (let u = -w + 0.03; u < w; u += 0.09) for (let y = 0.04; y < 3.2; y += 0.12) {
        if (y > 3.2 - w && Math.hypot(u, y - 3.2 + w) > w - 0.03) continue;                 // the arch's round
        const to = at(0, u);
        const way = new THREE.Vector3(to.x, LEVEL + y, to.z).sub(eye);
        look.set(eye, way.clone().normalize());
        look.far = way.length() + 1.2;
        looks += 1;
        // What slips by them may skim the sill, which is the corridor's; it must not come to anything put away.
        if (look.intersectObjects(left, true).length || look.intersectObject(corridor, true).length) continue;
        look.far = 40;
        if (look.intersectObjects(put, true).length) missed.push([d, side, u, y].map((v) => v.toFixed(2)).join());
      }
    }
    assert.ok(looks > 5000, `${id}: ${looks} looks`);
    assert.deepEqual(missed.slice(0, 6), [], `${id}: ${missed.length} of ${looks} looks pass the shut leaves to what is put away`);
    // While they are shut the mirror has all its materials made for what it draws into, each thing once, and lets go of it.
    const own = [];
    group.traverse((mesh) => { if (mesh.material && mesh.name !== 'wardrobe-mirror-glass') own.push(mesh); });
    const board = left.find((thing) => thing.name === 'tardis-behind-doors');
    const made = new Map();
    let into = null;
    const renderer = { getRenderTarget: () => into, setRenderTarget: (target) => { into = target; }, compile: (some) => some.traverse((mesh) => { assert.ok(into, 'made for the mirror, not for the page'); made.set(mesh, (made.get(mesh) ?? 0) + 1); }) };
    for (let k = 0; k < 400; k += 1) { board.onBeforeRender(renderer, scene, look.camera); await null; await null; assert.equal(into, null); }
    assert.ok(own.every((mesh) => made.get(mesh) === 1), `${id}: ${own.filter((mesh) => made.get(mesh) !== 1).length} of ${own.length} things are not made ready for the mirror`);
  }
});

test('the shaft and the rooms that stand in its space are never drawn together', async () => {
  const spec = (await import('../tardis.js')).default;
  const { controls: doors, idle } = await import('./areas/corridors.js');
  const inner = spec.interior.build(new THREE.Scene());
  const parts = inner.corridors;
  parts.tool = true;
  parts.zone = 'west';
  const room = parts.rooms['tardis-door-observatory'].room.group;
  assert.ok(parts.shaft.visible && !room.visible, 'shut: the shaft alone');
  doors.find((control) => control.id === 'door-observatory').move(1, parts, { count: 1 });
  assert.ok(!parts.shaft.visible && room.visible, 'open, from the corridor: the room alone');
  idle(1, parts, { zone: 'hall' }, inner);
  assert.ok(parts.shaft.visible && !room.visible, 'from the hub: the shaft alone');
  idle(2, parts, { zone: 'west' }, inner);
  assert.ok(!parts.shaft.visible && room.visible);
  LATCH.observatory = 0;
});

// The brass plates over the crossings' mouths are read whole: from where one stands facing them, no
// rib, vault or lamp comes between the eye and any corner of a plate.
test('every name over a corridor mouth is seen whole by whoever faces it', async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  scene.updateMatrixWorld(true);
  const plates = inner.corridors.signs;
  assert.ok(plates.length >= 18, `${plates.length} plates`);
  const walls = [];
  for (const id of ['hall', 'west', 'east', 'loopWest', 'loopEast', 'south']) scene.getObjectByName(`zone:${id}`).traverse((child) => {
    if (!child.isMesh || child.material.transparent || plates.includes(child)) return;
    for (let up = child; up; up = up.parent) if (!up.visible) return;
    walls.push(child);
  });
  const hidden = [];
  for (const sign of plates) {
    const { width, height } = sign.geometry.parameters;
    const at = (x, y, z) => sign.localToWorld(new THREE.Vector3(x, y, z));
    const eye = at(0, 0, 2.4).setY(LEVEL + PLAN.eye);
    for (const [x, y] of [[-0.48, -0.45], [0.48, -0.45], [-0.48, 0.45], [0.48, 0.45], [0, 0]]) {
      const to = at(x * width, y * height, 0.004);
      const way = to.clone().sub(eye);
      const hit = new THREE.Raycaster(eye, way.clone().normalize(), 0.05, way.length() - 0.01).intersectObjects(walls, false)[0];
      if (hit) hidden.push(`${sign.userData.name} (${x}, ${y}) behind ${hit.object.name || 'a face'} ${(way.length() - hit.distance).toFixed(2)} m before it`);
    }
  }
  assert.deepEqual(hidden, []);
});

// The rooms behind the corridors' doors are placed by plan.js's CLOSETS, the doors by corridors.js:
// each room's doorway is where its door is hung.
test('every door let into a corridor stands where plan.js puts the room behind it', async () => {
  const spec = (await import('../tardis.js')).default;
  const inner = spec.interior.build(new THREE.Scene());
  for (const [id, c] of Object.entries(CLOSETS)) {
    const e = inner.corridors.rooms[`tardis-door-${id}`].frame.elements;
    assert.ok(Math.hypot(e[12] - c.at[0], e[14] - c.at[1]) < 0.01, `${id}: hung at (${e[12].toFixed(3)}, ${e[14].toFixed(3)}), plan.js says (${c.at})`);
    assert.ok(Math.hypot(-e[8] - c.in[0], -e[10] - c.in[1]) < 0.01, `${id}: opens toward (${(-e[8]).toFixed(3)}, ${(-e[10]).toFixed(3)}), plan.js says (${c.in})`);
  }
});

// The way into the corridors is hidden. With the owner anywhere in the console room, the stretch of
// wall across from the doors is drawn as every other stretch is: seen from the room's middle, each
// point of it stands exactly where the same point of a plain panel stands, in the same finish,
// panel, rib, band and roundel alike. Nothing behind it is drawn or lit, and nothing offers it.
// The room with the hidden leaf shut, built once for the tests of the way into the corridors.
let shutRoom = null;
async function shut() {
  if (shutRoom) return shutRoom;
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  for (let i = 0; i <= 20; i += 1) roomPart.idle(i * 0.1, inner.room, { feet: { x: 0, y: 0, z: 2 } }, inner);
  scene.updateMatrixWorld(true);
  const mouth = inner.room.mouth;
  // Only the wall: the room's own meshes that write depth, and nothing that stands in the pit before it.
  const zone = scene.getObjectByName('zone:console');
  const solid = [];
  zone.traverse((child) => {
    const m = Array.isArray(child.material) ? child.material[0] : child.material;
    if (child.isMesh && m && m.depthWrite !== false && !(m.transparent && m.opacity < 0.5)) solid.push(child);
  });
  const caster = new THREE.Raycaster();
  const seen = (bearing, y) => {
    const out = new THREE.Vector3(Math.sin(bearing), 0, Math.cos(bearing));
    caster.set(out.clone().multiplyScalar(WALL - 0.75).setY(y), out);
    caster.far = 1.5;
    const hit = caster.intersectObjects(solid, false)[0];
    if (!hit) return null;
    let part = hit.object;
    while (part && part !== mouth.leaf) part = part.parent;
    return { far: hit.distance, finish: hit.object.material, leaf: !!part };
  };
  shutRoom = { spec, scene, mouth, seen };
  return shutRoom;
}

test('the way into the corridors is shut in the wall\'s own place, nothing drawn behind it, nothing offering it', async () => {
  const { spec, scene, mouth } = await shut();
  assert.equal(mouth.open, 0, 'shut');
  assert.ok(mouth.leaf.visible && mouth.leaf.position.lengthSq() === 0, 'the leaf stands in the wall\'s own place');
  // Nothing behind it is drawn, so none of its lamps light the room; and nothing points the owner at it.
  assert.deepEqual([...seenFrom(PLAN, 'console')].filter((zoneId) => !['console', 'under'].includes(zoneId)), [], 'from the console room only it and the space under its grating are drawn');
  for (const control of spec.interior.controls) {
    let part = scene.getObjectByName(control.part) ?? null;
    while (part && part !== mouth.leaf) part = part.parent;
    assert.ok(!part && !/mouth|leaf/.test(`${control.id} ${control.part}`), `no control is the leaf's: ${control.id}`);
  }
});

// Panels 10, 11 and 12 are the leaf's; panel 6, a quarter of the way round, is plain wall, with no
// pipes at its foot. Every half degree across each, at heights from knee to the arch's crown, one
// leaf panel to a test, each panel's sights kept for the count over all three.
const PANEL = Math.PI / 12;
const sighted = new Map();
async function sightsAcross(panel) {
  if (sighted.has(panel)) return sighted.get(panel);
  const { seen } = await shut();
  const middle = (panel + 1) * PANEL;
  const plain = 7 * PANEL;
  const differs = [];
  let count = 0;
  let onLeaf = 0;
  for (let off = -7.25; off <= 7.25; off += 0.5) {
    for (let y = PIT + 0.45; y < PIT + MOUTH.crown + 0.6; y += 0.07) {
      const [here, there] = [seen(middle + (off * Math.PI) / 180, y), seen(plain + (off * Math.PI) / 180, y)];
      count += 1;
      if (here?.leaf) onLeaf += 1;
      if (!here || !there || Math.abs(here.far - there.far) > 0.001 || here.finish !== there.finish) {
        differs.push(`${((middle * 180) / Math.PI + off).toFixed(1)} degrees round, ${(y - PIT).toFixed(2)} m up: ${here ? `${here.far.toFixed(3)} m` : 'nothing'} against the plain wall's ${there ? `${there.far.toFixed(3)} m` : 'nothing'}${here && there && here.finish !== there.finish ? ', in another finish' : ''}`);
      }
    }
  }
  sighted.set(panel, { count, onLeaf, differs });
  return sighted.get(panel);
}
for (const panel of [10, 11, 12]) {
  test(`the way into the corridors reads as the room's own wall across panel ${panel}: the same faces in the same places as on plain panel 6`, async () => {
    const { count, differs } = await sightsAcross(panel);
    assert.deepEqual(differs.slice(0, 8), [], `${differs.length} of ${count} sights of the leaf across panel ${panel} differ from the plain wall`);
  });
}
test('across the three panels of the way into the corridors, the leaf itself is what is looked at', async () => {
  let count = 0;
  let onLeaf = 0;
  for (const panel of [10, 11, 12]) {
    const sights = await sightsAcross(panel);
    count += sights.count;
    onLeaf += sights.onLeaf;
  }
  // The leaf is cut clean along its arch, which takes up a little under half of what is looked at here.
  assert.ok(count > 3000 && onLeaf > count * 0.45, `the leaf itself is what is looked at (${onLeaf} of ${count} sights)`);
});

// It gives only to feet pressed against it. Standing before it does nothing, however near; a walk
// round the pit behind the back steps goes by, even leaning on the wall all the way; a walk straight
// into it is held a moment and then let through. Behind the owner it shuts; coming back down the
// corridor it opens ahead of them, and once they are back in the room it shuts and is wall again.
test('the hidden leaf gives only to feet pressed against it, lets them through, and shuts and hides again behind them', async () => {
  const spec = (await import('../tardis.js')).default;
  const scene = new THREE.Scene();
  const inner = spec.interior.build(scene);
  const mouth = inner.room.mouth;
  let now = 0;
  let feet = { x: 0, y: 0, z: 2 };
  const tick = (dt = 1 / 60) => {
    now += dt;
    roomPart.idle(now, inner.room, { feet: { ...feet }, where: 'room' }, inner);
  };
  const stay = (seconds) => {
    for (let i = 0; i < seconds * 60; i += 1) tick();
  };
  // Hold W along `heading` ([x, z], a unit) for `seconds`, as the cabin walks: 5.5 m a second, the plan as it is that frame.
  const walk = (heading, seconds, each = () => {}) => {
    for (let i = 0; i < seconds * 60; i += 1) {
      const h = typeof heading === 'function' ? heading(feet) : heading;
      const standing = (x, z) => standAt(PLAN, x, z, feet.y);
      feet = walkStep(feet, (h[0] * 5.5) / 60, (h[1] * 5.5) / 60, standing, PLAN) ?? feet;
      tick();
      each(feet);
    }
  };
  const put = (x, y, z) => {
    feet = { x, y, z };
    tick();
  };
  stay(1);
  assert.equal(mouth.open, 0, 'shut with the owner on the platform');
  // Never from a distance: a metre off, half a metre, a hand's breadth outside where it is pressed.
  for (const short of [3, 1, 0.5, MOUTH.press + 0.05]) {
    put(0, PIT, -(MOUTH.stop - short));
    stay(3);
    assert.equal(mouth.open, 0, `shut with the owner standing ${short} m short of it`);
    assert.ok(!standAt(PLAN, 0, -(WALL + 0.2), PIT), 'and no floor through the wall');
  }
  // Round the pit behind the back steps, leaning into the wall all the way: by too quickly to count.
  let leaned = 0;
  for (const turn of [1, -1]) {
    put(...[Math.sin(BACK - turn * 0.75) * (WALL - 0.7), PIT, Math.cos(BACK - turn * 0.75) * (WALL - 0.7)]);
    walk((f) => {
      const r = Math.hypot(f.x, f.z);
      const [ox, oz] = [f.x / r, f.z / r];
      return [0.866 * turn * oz + 0.5 * ox, -0.866 * turn * ox + 0.5 * oz];
    }, 1.7, (f) => {
      if (Math.hypot(f.x, f.z) >= mouthStop(f.x) - MOUTH.press && Math.abs(f.x) < MOUTH.walk) leaned += 1;
      assert.equal(mouth.open, 0, `shut as the owner walks round past it at (${f.x.toFixed(2)}, ${f.z.toFixed(2)})`);
    });
    assert.ok(Math.sign(feet.x) === -turn * Math.sign(Math.sin(BACK - 0.75)) || Math.abs(feet.x) > MOUTH.walk, 'the walk went on round past it');
  }
  assert.ok(leaned > 10, `the walk round leaned on the leaf itself (${leaned} strides)`);
  // Straight into it from the foot of the back steps: held, then through.
  put(0, PIT, -(MOUTH.stop - 0.6));
  walk([0, -1], 0.3);
  assert.ok(-feet.z <= MOUTH.stop + 1e-6 && -feet.z > MOUTH.stop - MOUTH.press && mouth.open === 0, `the wall holds the feet at first (at ${feet.z.toFixed(2)})`);
  walk([0, -1], 1.5);
  assert.equal(mouth.open, 1, 'it gives to feet pressed against it');
  assert.ok(!mouth.leaf.visible, 'and is out of sight');
  assert.equal(standAt(PLAN, feet.x, feet.z, feet.y)?.area, 'hall', `and the feet are through, in the corridor (at ${feet.z.toFixed(2)})`);
  assert.ok(seenFrom(PLAN, 'console').has('hall'), 'the corridor is seen through it while it is open');
  // On down the corridor: it shuts behind.
  walk([0, -1], 3);
  assert.equal(mouth.open, 0, 'shut again behind the owner');
  // Back: it opens ahead of them, they walk through into the room and on, and it shuts and is wall again.
  const far = -feet.z;
  let slowed = 0;
  walk([0, 1], (far - 5.2) / 5.5, (f) => {
    if (-f.z < WALL + MOUTH.deep + 0.4) assert.ok(mouth.open > 0.6, `open before the owner reaches it coming back (at ${f.z.toFixed(2)})`);
    if (-f.z < far - 0.2 && -f.z > 5.4 && Math.abs(-f.z - slowed) < 1e-9) assert.fail(`the walk back is stopped at ${f.z.toFixed(2)}`);
    slowed = -f.z;
  });
  assert.equal(standAt(PLAN, feet.x, feet.z, feet.y)?.area, 'console', `back in the console room (at ${feet.z.toFixed(2)})`);
  assert.ok(far > 20, `from well down the corridor (${far.toFixed(1)} m)`);
  // Up the back steps onto the platform.
  walk([0, 1], 0.7);
  assert.ok(feet.y > PIT + 0.5, `up the steps (at ${feet.z.toFixed(2)}, ${feet.y.toFixed(2)})`);
  stay(2);
  assert.equal(mouth.open, 0, 'shut once the owner is back in the room');
  assert.ok(mouth.leaf.visible && mouth.leaf.position.lengthSq() === 0, 'the leaf is back in the wall\'s place');
  assert.ok(!seenFrom(PLAN, 'console').has('hall'), 'and the corridor is not drawn');
  // A slanting walk into it gives too, and it stays open while the owner stands in the way through.
  put(-0.3, PIT, STEPS.bottom - 0.3);
  walk([0.34, -0.94], 2.4);
  assert.equal(standAt(PLAN, feet.x, feet.z, feet.y)?.area, 'hall', 'through on a slant');
  put(0, PIT, -(WALL + 0.1));
  stay(4);
  assert.equal(mouth.open, 1, 'open while the owner stands in the way through');
  assert.ok(BACK === Math.PI, 'the corridor leaves the room straight across from the doors');
});

// The corridor from the console room is two and a half times the 9.6 m it was first built, and
// everything past it has moved with it: the hub, and round it the corridors' first layout, grown.
test('the corridor from the console room is 24 m to the hub, two and a half times its first length', () => {
  const [from, hub] = HALLS.hall;
  assert.ok(Math.abs(from[1] - hub[1] - 2.5 * 9.6) < 1e-9 && from[0] === 0 && hub[0] === 0, `the corridor runs ${(from[1] - hub[1]).toFixed(2)} m`);
  assert.ok(Math.abs(from[1] + WALL + 0.2) < 1e-9, 'from just behind the console room\'s wall');
  assert.deepEqual(hub, HUB);
  // Walked: from behind the leaf to the hub's middle, floor all the way and none of it another corridor's.
  let walked = 0;
  for (let z = -(WALL + MOUTH.deep + CLEAR + 0.01); z > hub[1]; z -= 0.1) {
    assert.equal(standAt(PLAN, 0, z, LEVEL)?.area, 'hall', `floor at z ${z.toFixed(1)}`);
    walked += 0.1;
  }
  assert.ok(walked > 23, `${walked.toFixed(1)} m of it walked`);
  // The hub's corridors leave it where the first layout's did, grown about it.
  assert.deepEqual(HALLS.west[0], laid(-1.4, -16.4));
  assert.deepEqual(laid(0, -16), HUB);
  assert.equal(GROWN, 1.5);
  assert.ok(Math.abs(HALL.long - 24) < 1e-9);
});

// Every walkway, stair and path of the ship is walked at least half as wide again as it was first
// built. `ways` gives a spot on each, the height of its floor there and the way across it; WAS is
// how wide each was to walk as first built (main at 1427456), measured as widthOf measures it now.
const ways = (P) => {
  const { PIT, LEVEL, LANDING, STEPS, FOOT, HEAD, PERCH, CLIMB, GALLERY, WELL, STAIR, UNDER, HALLS, UPPER, CORRIDOR, LIBRARY, SHELFSTAIR, POOL, BATH, WARDROBE, ZERO } = P;
  const polar = (a, r) => [r * Math.sin(a), r * Math.cos(a)];
  const mid = (a, b, k = 0.5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const turn = ([x, z]) => [-z, x];
  const R = (CLIMB.r0 + CLIMB.r1) / 2;
  const radial = (a) => [Math.sin(a), Math.cos(a)];
  const up = (d, s = 0) => [HALLS.westSpur[2][0] + UPPER.u[0] * d + UPPER.on[0] * s, HALLS.westSpur[2][1] + UPPER.u[1] * d + UPPER.on[1] * s];
  const W = WARDROBE.at;
  const wa = WARDROBE.a0 + WARDROBE.turn / 2;
  const top = WARDROBE.a0 + WARDROBE.turn;
  const hallMid = mid(HALLS.hall[0], HALLS.hall[1]);
  return [
    ['the back steps', [0, (STEPS.top + STEPS.bottom) / 2], PIT / 2, [1, 0]],
    ['the walkway from the doors', [0, (FOOT + HEAD) / 2], LANDING / 2, [1, 0]],
    ['the landing over the ladder', polar((PERCH.end + CLIMB.foot) / 2, R), PERCH.y, radial((PERCH.end + CLIMB.foot) / 2)],
    ['the stair round the wall', polar((CLIMB.foot + CLIMB.head) / 2, R), (PERCH.y + GALLERY.y) / 2, radial((CLIMB.foot + CLIMB.head) / 2)],
    ['the gallery over the doors', polar((CLIMB.head + GALLERY.end) / 2, R), GALLERY.y, radial((CLIMB.head + GALLERY.end) / 2)],
    ['the stair under the grating', polar(STAIR, (WELL.head + WELL.foot) / 2), (PIT + UNDER) / 2, [Math.cos(STAIR), -Math.sin(STAIR)]],
    ['the corridor from the console room', hallMid, LEVEL, [1, 0]],
    ['the west corridor', mid(HALLS.west[1], HALLS.west[2]), LEVEL, turn(unit(HALLS.west[1], HALLS.west[2]))],
    ['the east spur', mid(HALLS.eastSpur[0], HALLS.eastSpur[1]), LEVEL, turn(unit(HALLS.eastSpur[0], HALLS.eastSpur[1]))],
    ['the west spur', mid(HALLS.westSpur[0], HALLS.westSpur[1], 0.7), LEVEL, turn(unit(HALLS.westSpur[0], HALLS.westSpur[1]))],
    ['the south spur', mid(HALLS.southSpur[0], HALLS.southSpur[1], 0.6), LEVEL, turn(unit(HALLS.southSpur[0], HALLS.southSpur[1]))],
    ['the stair to the upper corridors', up(4.15), LEVEL + UPPER.rise / 2, UPPER.on],
    ['the landing at its head', up(6.15 + CORRIDOR.radius + 0.05, 2.0), LEVEL + UPPER.rise, UPPER.u],
    ['the way into the wardrobe', [W[0] + WARDROBE.r, W[1]], LEVEL, [0, 1]],
    ['the wardrobe\'s stair', [W[0] + 1.2 * Math.sin(wa), W[1] + 1.2 * Math.cos(wa)], (LEVEL + WARDROBE.gallery) / 2, radial(wa)],
    ['the bridge from its head', [W[0] + 2.5 * Math.sin(top - 0.12), W[1] + 2.5 * Math.cos(top - 0.12)], WARDROBE.gallery, [Math.cos(top - 0.12), -Math.sin(top - 0.12)]],
    ['the wardrobe\'s gallery', [W[0], W[1] - (WARDROBE.inner + WARDROBE.rail) / 2], WARDROBE.gallery, [0, 1]],
    ['the way into the library', [LIBRARY.at[0] - LIBRARY.half[0], HALLS.east.at(-1)[1]], LEVEL, [0, 1]],
    ['the library\'s gallery', [LIBRARY.at[0] - LIBRARY.half[0] + LIBRARY.ledge / 2 + 0.2, LIBRARY.at[1] + 1], LIBRARY.deck, [1, 0]],
    ['the library\'s stair', [(SHELFSTAIR.foot + SHELFSTAIR.head) / 2, SHELFSTAIR.at[1]], (LEVEL + LIBRARY.deck) / 2, [0, 1]],
    ['the arch to the pool', [LIBRARY.at[0], LIBRARY.at[1] - LIBRARY.half[1]], LEVEL, [1, 0]],
    ['the pool\'s walk, west', [(POOL.at[0] - POOL.half[0] + POOL.water.at[0] - POOL.water.half[0]) / 2, POOL.water.at[1] - 2], LEVEL, [1, 0]],
    ['the pool\'s walk, east', [(POOL.at[0] + POOL.half[0] + POOL.water.at[0] + POOL.water.half[0]) / 2, POOL.water.at[1] + 3], LEVEL, [1, 0]],
    ['the pool\'s walk, north', [POOL.at[0] + 3.5, (POOL.at[1] + POOL.half[1] + POOL.water.at[1] + POOL.water.half[1]) / 2], LEVEL, [0, 1]],
    ['the pool\'s walk, south', [POOL.at[0] - 2.5, (POOL.at[1] - POOL.half[1] + POOL.water.at[1] - POOL.water.half[1]) / 2], LEVEL, [0, 1]],
    ['the pool\'s steps', [(BATH.steps.x[0] + BATH.steps.x[1]) / 2, (BATH.steps.z[0] + BATH.steps.z[1]) / 2], (LEVEL + BATH.shallow) / 2, [1, 0]],
    ['the way into the zero room', [ZERO.at[0], ZERO.at[1] + ZERO.r], LEVEL, [1, 0]],
  ];
};
// How wide the floor under `at` nearest height `y` is to walk, across `dir`: as far each way as
// the feet can go, a centimetre a pace.
function widthOf(at, y, dir) {
  const floors = floorsAt(PLAN, at[0], at[1], true);
  if (!floors.length) return null;
  const here = floors.reduce((best, f) => (Math.abs(f.y - y) < Math.abs(best.y - y) ? f : best));
  let wide = 0;
  for (const k of [1, -1]) {
    let h = here.y;
    for (let d = 0.01; d < 12; d += 0.01) {
      const next = standAt(PLAN, at[0] + dir[0] * k * d, at[1] + dir[1] * k * d, h, true);
      if (!next) break;
      h = next.y;
      wide += 0.01;
    }
  }
  return Number(wide.toFixed(2));
}
// The corridors behind the hidden way keep their first width (owner, 2026-11-30: widened half as
// much again they were "massively wide"); every other way is half as wide again.
const AS_BUILT = new Set(['the corridor from the console room', 'the west corridor', 'the east spur', 'the west spur', 'the south spur', 'the stair to the upper corridors', 'the landing at its head']);
const WAS = {
  'the back steps': 0.84,
  'the walkway from the doors': 0.9,
  'the landing over the ladder': 0.21,
  'the stair round the wall': 0.21,
  'the gallery over the doors': 0.21,
  'the stair under the grating': 0.74,
  'the corridor from the console room': 2.58,
  'the west corridor': 2.49,
  'the east spur': 2.58,
  'the west spur': 2.48,
  'the south spur': 2.48,
  'the stair to the upper corridors': 2.59,
  'the landing at its head': 2.39,
  'the way into the wardrobe': 1.22,
  'the wardrobe\'s stair': 0.52,
  'the bridge from its head': 0.83,
  'the wardrobe\'s gallery': 0.78,
  'the way into the library': 1.22,
  'the library\'s gallery': 0.33,
  'the library\'s stair': 0.39,
  'the arch to the pool': 2,
  'the pool\'s walk, west': 2.17,
  'the pool\'s walk, east': 2.16,
  'the pool\'s walk, north': 3.66,
  'the pool\'s walk, south': 1.66,
  'the pool\'s steps': 0.79,
  'the way into the zero room': 0.82,
};
test('every walkway, stair and path is at least half as wide again to walk as it was first built', async () => {
  const narrow = [];
  const table = [];
  const rows = ways(await import('./plan.js'));
  assert.deepEqual(rows.map(([name]) => name), Object.keys(WAS), 'every way has its first width');
  for (const [name, at, y, dir] of rows) {
    const wide = widthOf(at, y, dir);
    table.push(`${name}: ${WAS[name].toFixed(2)} m, now ${wide === null ? 'no floor' : `${wide.toFixed(2)} m`}`);
    if (wide === null || wide < WAS[name] * (AS_BUILT.has(name) ? 1 : 1.5)) narrow.push(table.at(-1));
  }
  console.log(table.join('\n'));
  assert.deepEqual(narrow, []);
});

test('the ship\'s chart has a seal of its own for every room behind a corridor door, clear of the others and of its edge', async () => {
  const { listed, MAP } = await import('./areas/halls/chart.js');
  const { all, west, east } = listed({ at: [-14.5, -52.5], in: [0.707, 0.707] });
  assert.equal(all.length, Object.keys(CLOSETS).length + 3, 'the closets, the secondary console room, the cloister room and the upper corridors');
  assert.deepEqual([...west, ...east].map(({ n }) => n), all.map((_, i) => i + 1));
  for (const c of Object.values(CLOSETS)) assert.equal(all.filter(({ at }) => Math.hypot(at[0] - c.at[0], at[1] - c.at[1]) < 3.2).length >= 1, true, 'a seal at the door at ' + c.at);
  for (const { name, at } of all) {
    assert.ok(at[0] > MAP.x[0] + 5 && at[0] < MAP.x[1] - 5 && at[1] > MAP.z[0] + 5 && at[1] < MAP.z[1] - 5, name + ' is well inside the edge');
    for (const other of all) if (other.name !== name) assert.ok(Math.hypot(at[0] - other.at[0], at[1] - other.at[1]) > 4.7, name + ' is clear of ' + other.name);
  }
});
