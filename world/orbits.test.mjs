// Everything in the sky goes round, at the speed its distance gives it, and by the clock alone.
//
//   node --test world/orbits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: (o, k) => o[k] ?? (k === 'createImageData' || k === 'getImageData' ? (w, h) => ({ data: new Uint8ClampedArray(4 * (w || 1) * (h || 1)) }) : () => ({ addColorStop() {}, width: 8 })) });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { THREE } = await import('../storyboard/rig.js');
const { buildSpace } = await import('./space.js');
const { helio, WORLDS, COMET, HOME } = await import('./sky.js');
const { systemOf, orrery, moonOf, YEAR } = await import('./systems.js');
const { createCosmos } = await import('./cosmos.js');
const rooms = await import('./ships/tardis/areas/closets/orbits.js');

const DEG = 180 / Math.PI;
const FROM = new THREE.Vector3(0, 0, -88);
const real = Date.now;
const START = 1798000000;
const at = (seconds, run) => {
  Date.now = () => (START + seconds) * 1000;
  try { return run(); } finally { Date.now = real; }
};
const MOONS = ['grey moon', 'tan moon', 'sulphur moon', 'ice moon', 'moon before', 'moon behind', 'rust moon'];
const FIXED = WORLDS.filter((world) => !world.home).map((world) => world.id);

function hangar() {
  const scene = new THREE.Scene();
  const space = at(0, () => buildSpace(scene, null, { sun: new THREE.Vector3(-0.86, 0.35, -0.2), planetAt: new THREE.Vector3(780, 520, -1608), from: FROM }));
  const place = (seconds) => at(seconds, () => { space.tick(0, 1); scene.updateMatrixWorld(true); });
  const see = (name) => scene.getObjectByName(name).getWorldPosition(new THREE.Vector3()).sub(FROM);
  return { scene, space, place, see };
}

test('from the hangar every world, moon and sun is seen to move in ten seconds of standing still, and none whirls', () => {
  const { place, see } = hangar();
  const names = ['giant', ...MOONS, 'sun', ...FIXED, 'verdance moon', 'companion', 'comet'];
  const most = Object.fromEntries(names.map((name) => [name, 0]));
  for (let from = 0; from < 3600; from += 240) {
    place(from);
    const was = names.map(see);
    place(from + 10);
    names.forEach((name, i) => {
      const rate = (was[i].angleTo(see(name)) * DEG) / 10;
      assert.ok(rate < 2.2, `${name} whirls: ${rate.toFixed(2)} degrees a second`);
      most[name] = Math.max(most[name], rate);
    });
  }
  for (const name of names) assert.ok(most[name] > 0.28, `${name} is never seen to move: ${most[name].toFixed(3)} degrees a second`);
});

test('the giant rises, crosses the glass and sets, and the glass is never empty for long', () => {
  const { scene, place, see } = hangar();
  let up = 0;
  let steps = 0;
  let empty = 0;
  let longest = 0;
  let bare = 0;                                      // and of the glass ahead alone, as one sees it on arriving
  let barest = 0;
  for (let t = 0; t < 4 * 3600; t += 10) {
    place(t);
    steps += 1;
    const shown = [['giant', 400], ['grey moon', 62], ['tan moon', 34], ['sulphur moon', 44], ['moon before', 78], ['moon behind', 56], ['rust moon', 150]].filter(([name, r]) => {
      const to = see(name);
      const wide = Math.asin(Math.min(1, (r * (scene.getObjectByName(name).scale.x || 1)) / to.length())) * DEG;
      return wide > 0.75 && Math.asin(to.y / to.length()) * DEG + wide > 7;
    }).map(([name]) => name);
    if (shown.includes('giant')) up += 1;
    empty = shown.length ? 0 : empty + 10;
    longest = Math.max(longest, empty);
    bare = shown.some((name) => { const to = see(name); return Math.abs(Math.atan2(to.x, -to.z)) * DEG < 50; }) ? 0 : bare + 10;
    barest = Math.max(barest, bare);
  }
  assert.ok(up / steps > 0.5 && up / steps < 0.75, `the giant is up ${((100 * up) / steps).toFixed(0)} percent of the time`);
  assert.ok(longest <= 60, `nothing is up for ${longest} s`);
  assert.ok(barest <= 20, `nothing is in the glass ahead for ${barest} s`);
});

test('the giant\'s moons come round when their distance says, one face to it, and the hangar with them', () => {
  const { scene, place } = hangar();
  const stars = scene.children.find((child) => child.isPoints);
  const about = (name) => {
    const moon = scene.getObjectByName(name);
    const giant = scene.getObjectByName('giant').getWorldPosition(new THREE.Vector3());
    const near = moon.scale.x;                       // one far off is drawn nearer by this much
    return moon.position.clone().sub(FROM).divideScalar(near).add(FROM).sub(giant).applyQuaternion(stars.quaternion.clone().invert());
  };
  place(0);
  const first = Object.fromEntries(MOONS.map((name) => [name, about(name)]));
  const far = Object.fromEntries(MOONS.map((name) => [name, first[name].length()]));
  const inner = 230 / far['grey moon'] ** 1.5;
  for (const name of MOONS) {
    const period = inner * far[name] ** 1.5;
    place(period);
    assert.ok(about(name).angleTo(first[name]) * DEG < 0.1, `${name} is not back after ${period.toFixed(0)} s`);
    place(period / 2);
    assert.ok(about(name).angleTo(first[name]) * DEG > 170, `${name} is not across after half of that`);
    const moon = scene.getObjectByName(name);
    const giant = scene.getObjectByName('giant').getWorldPosition(new THREE.Vector3()).sub(FROM).multiplyScalar(moon.scale.x).add(FROM);
    const face = new THREE.Vector3(0, 0, 1).applyQuaternion(moon.quaternion);
    assert.ok(face.angleTo(giant.sub(moon.position)) < 1e-3, `${name} turns its face away`);
  }
});

test('the worlds and the comet go round the sun as Kepler has it', () => {
  const YEARS = 10800;
  for (const body of [...WORLDS.filter((world) => !world.home), COMET]) {
    const period = YEARS * (body.a / HOME) ** 1.5;
    const [p, q, half] = [START, START + period, START + period / 2].map((t) => new THREE.Vector3(...helio(body, t, YEARS)));
    assert.ok(p.distanceTo(q) < 1e-3 * body.a);
    assert.ok(p.distanceTo(half) > body.a);
  }
  // The comet sweeps the same area in the same time, close in and far out.
  const period = YEARS * (COMET.a / HOME) ** 1.5;
  const areas = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 24) * period;
    return new THREE.Vector3(...helio(COMET, t, YEARS)).setY(0).cross(new THREE.Vector3(...helio(COMET, t + 1, YEARS)).setY(0)).length();
  });
  assert.ok(Math.max(...areas) / Math.min(...areas) < 1.02);
});

const seeds = Array.from({ length: 300 }, (_, i) => `studio/space ${i}`);
const apart = (a, b) => new THREE.Vector3(...a).angleTo(new THREE.Vector3(...b)) * DEG;

test("the comet's tail is one length of light that streams from the sun, longer close in than far out", () => {
  const { scene, place, see } = hangar();
  const period = 10800 * (COMET.a / HOME) ** 1.5;
  const long = [];
  for (let t = 0; t < period; t += period / 40) {
    place(t);
    const { position, uv } = scene.getObjectByName('comet tail').geometry.attributes;
    const middle = (i) => new THREE.Vector3().fromBufferAttribute(position, i).add(new THREE.Vector3().fromBufferAttribute(position, i + 1)).multiplyScalar(0.5).sub(FROM).normalize();
    const [sun, head, end] = [see('sun').normalize(), middle(0), middle(position.count - 2)];
    assert.equal(uv.getY(position.count - 1), 1);
    assert.ok(head.angleTo(see('comet')) * DEG < 0.2, 'the tail starts at the head');
    const out = head.clone().sub(sun).projectOnPlane(head), tail = end.clone().sub(head).projectOnPlane(head);
    if (head.angleTo(end) * DEG > 0.5 && head.angleTo(sun) * DEG > 3) assert.ok(out.angleTo(tail) * DEG < 25, `the tail leans ${(out.angleTo(tail) * DEG).toFixed(0)} degrees from the line away from the sun at ${t.toFixed(0)} s`);
    long.push([Math.hypot(...helio(COMET, START + t, 10800)), head.angleTo(end)]);
  }
  long.sort((a, b) => a[0] - b[0]);
  assert.ok(long[0][1] > 2.5 * long.at(-1)[1], 'the tail at its closest is longer than at its farthest');
});

test('in every system the suns, the far worlds and the comet go round, from where the system says they hang', () => {
  for (const seed of seeds) {
    const system = systemOf(seed);
    const sky = orrery(system);
    const [then, soon, later] = [0, 10, 60].map((t) => sky.at(t));
    system.suns.forEach((sun, i) => {
      assert.ok(apart(then.suns[i], sun.dir) < (i === 2 ? 1 : 4), `sun ${i} of ${seed} starts ${apart(then.suns[i], sun.dir)} degrees off`);
      assert.ok(apart(then.suns[i], soon.suns[i]) > 0.02 && apart(then.suns[i], soon.suns[i]) < 20);
    });
    system.features.filter(({ id }) => id === 'far world').forEach((feature, i) => {
      assert.ok(apart(then.far[i].dir, feature.dir) < 1e-3);
      assert.ok(apart(then.far[i].dir, later.far[i].dir) > 0.05);
      const back = sky.at(sky.years.far[i]).far[i];
      assert.ok(apart(back.sun, then.far[i].sun) < 1e-3, 'a far world is back after its year');
    });
    system.features.filter(({ id }) => id === 'comet').forEach((feature, i) => {
      assert.ok(apart(then.comet[i].dir, feature.dir) < 1e-3);
      assert.ok(apart(then.comet[i].dir, later.comet[i].dir) > 0.05);
    });
    if (system.suns.length > 1) assert.ok(sky.years.pair < YEAR / 2 && sky.years.pair > 60, `a pair in ${sky.years.pair} s`);
  }
});

test('in orbit the planet turns and every moon and sun moves, the same on two machines at one time', () => {
  const seed = seeds.find((name) => { const system = systemOf(name); return system.suns.length === 2 && ['far world', 'comet'].every((id) => system.features.some((feature) => feature.id === id)); });
  const camera = new THREE.PerspectiveCamera();
  const places = (cosmos, seconds) => at(seconds, () => {
    cosmos.tick(0.016, seconds * 7, camera);
    const out = {};
    cosmos.scene.traverse((object) => { if (object.name && object.name !== 'passing shuttle') (out[object.name] ??= []).push(...object.position.toArray()); });
    for (let i = 1; i < cosmos.count(); i += 1) out[`moon ${i}`] = cosmos.at(i).toArray();
    return out;
  });
  const make = (seconds) => at(seconds, () => { const cosmos = createCosmos(systemOf(seed)); cosmos.setMoons(4); return cosmos; });
  const [one, two] = [make(0), make(500)];
  const [a, b] = [places(one, 900), places(two, 900)];
  assert.deepEqual(a, b);
  const later = places(one, 910);
  for (const name of ['sun', 'far world', 'comet', 'moon 1', 'moon 2', 'moon 3', 'moon 4']) assert.ok(a[name] && later[name].some((v, i) => Math.abs(v - a[name][i]) > 1), `${name} hangs still`);
  const rates = [0, 1, 2, 3].map((n) => moonOf(systemOf(seed), n)).map((moon) => moon.rate * moon.far ** 1.5);
  assert.ok(Math.max(...rates) / Math.min(...rates) < 1.0001, 'a moon\'s time round follows its distance');
  one.dispose();
  two.dispose();
});

test("the greenhouse's world goes round over the great window, above the trees and clear of the sun", () => {
  const { BANDED, DAY, bandedAt } = rooms;
  const sun = new THREE.Vector3(0.40, 0.70, -0.59).normalize();
  assert.ok(DAY % BANDED.period === 0 && DAY % BANDED.spin === 0);
  for (let t = 0; t < BANDED.period; t += 5) {
    const [now, next] = [bandedAt(t, new THREE.Vector3()), bandedAt(t + 10, new THREE.Vector3())];
    const moved = now.angleTo(next) * DEG;
    assert.ok(moved > 3 && moved < 6, `it moves ${moved.toFixed(1)} degrees in ten seconds`);
    const up = Math.asin(now.y) * DEG;
    assert.ok(up > 22 && up < 56 && now.z < -0.35, 'it stands over the window');
    assert.ok(now.angleTo(sun) * DEG > 7 + 15 + 8, 'its ring keeps clear of the sun');
  }
});

test("the laundry's two suns go round the middle between them, never out of the window's picture", () => {
  const { DAWN, DAY, dawnAt } = rooms;
  const pair = () => [new THREE.Vector3(), new THREE.Vector3()];
  assert.equal(DAY % DAWN.period, 0);
  let [quick, before, behind] = [0, 0, 0];
  for (let t = 0; t < DAWN.period; t += 5) {
    const [now, next] = [dawnAt(t, pair()), dawnAt(t + 10, pair())];
    now.forEach((sun, k) => {
      assert.ok(sun.x > 0.2 && sun.x < 1.4 && sun.y > 0.3 && sun.y < 0.62, 'they stay low over the hills');
      if (k) quick = Math.max(quick, sun.distanceTo(next[k]));
    });
    // Three to one in weight, so one to three in distance, on opposite sides.
    assert.ok(Math.abs((now[0].x - DAWN.middle[0]) * 3 + now[1].x - DAWN.middle[0]) < 1e-9 && now[0].z * now[1].z <= 0);
    if (now[1].z > 0) before += 1; else behind += 1;
  }
  assert.ok(quick > 0.08, 'the small one is seen to move in ten seconds');
  assert.ok(before > 20 && behind > 20, 'now before the other, now behind it');
});

test('in the TARDIS the worlds beyond the observatory, the bedroom and the glass way go round, and faster nearer in', () => {
  const { PAIR, GREAT, DAY, worldsAt, greatAt, circling } = rooms;
  const eye = new THREE.Vector3(1, 1.6, -9);
  const least = { ringed: 0, blue: 0, moon: 0 };
  for (let t = 0; t < PAIR.period; t += 20) {
    const [a, b] = [worldsAt(t), worldsAt(t + 10)];
    for (const name of Object.keys(least)) least[name] = Math.max(least[name], a[name].clone().sub(eye).angleTo(b[name].clone().sub(eye)) * DEG);
    assert.ok(Math.abs(a.ringed.distanceTo(a.blue) - PAIR.apart) < 1e-3 && Math.abs(a.moon.distanceTo(a.blue) - PAIR.moon.far) < 1e-3);
    assert.ok(a.ringed.distanceTo(a.blue) > PAIR.ringed * 2.36 + PAIR.blue, 'the blue world keeps clear of the rings');
  }
  for (const [name, moved] of Object.entries(least)) assert.ok(moved > 3 && moved < 25, `${name} moves ${moved.toFixed(1)} degrees in ten seconds at its quickest`);
  // The moon goes round the blue world, which is half of what holds the pair.
  assert.ok(Math.abs(PAIR.period * Math.sqrt((PAIR.moon.far / PAIR.apart) ** 3 / 0.5) / PAIR.moon.period - 1) < 0.01);
  assert.ok(Math.abs(GREAT.orbit * (GREAT.moon.far / GREAT.far) ** 1.5 / GREAT.moon.period - 1) < 0.01);
  for (const period of [PAIR.period, PAIR.moon.period, PAIR.stars, GREAT.orbit, GREAT.stars, GREAT.moon.period]) assert.equal(DAY % period, 0, 'nothing jumps at midnight');
  const sky = () => Object.fromEntries(['world', 'moon', 'sun', 'axis', 'side'].map((name) => [name, new THREE.Vector3()]));
  const [one, two] = [sky(), sky()];
  const from = new THREE.Vector3(...GREAT.centre);
  const seen = { world: 0, moon: 0 };
  for (let t = 0; t < 1440; t += 90) {
    greatAt(t, one);
    greatAt(t + 10, two);
    for (const name of ['world', 'moon']) seen[name] = Math.max(seen[name], one[name].clone().sub(from).angleTo(two[name].clone().sub(from)) * DEG);
    assert.ok(one.sun.angleTo(two.sun) * DEG > 1);
    assert.ok(Math.abs(one.moon.distanceTo(one.world) / GREAT.moon.far - 1) < 1e-6);
    assert.ok(one.world.clone().sub(from).length() - GREAT.r > 25 && one.moon.distanceTo(from) > 15, 'and neither comes near the glass');
  }
  for (const [name, moved] of Object.entries(seen)) assert.ok(moved > 2 && moved < 25, `${name} of the glass way moves ${moved.toFixed(1)} degrees in ten seconds at its quickest`);
  const moon = circling([0, 1, -0.2], [0.17, 1, -0.6], 432);
  const [p, q] = [moon(0, new THREE.Vector3()), moon(10, new THREE.Vector3())];
  assert.ok(p.angleTo(q) * DEG > 2 && moon(432, new THREE.Vector3()).distanceTo(p) < 1e-6);
});
