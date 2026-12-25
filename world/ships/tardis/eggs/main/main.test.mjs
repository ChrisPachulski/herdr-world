// Checks on the finds of the main rooms: each has a place, a name, words for where it lies and a drawing; each
// can be built on its own, worked a hundred times at any moment and through any state of the ship, and comes
// to rest with nothing of it lost or broken; its sounds are all real sounds that end.
//
//   node --test world/ships/tardis/eggs/main/main.test.mjs          FINDS=yoyo,chess only those
import test from 'node:test';
import assert from 'node:assert/strict';

const pen = new Proxy({}, { get: (target, key) => (key === 'getImageData' ? undefined : () => ({ addColorStop() {}, width: 10 })) });
globalThis.document = { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => pen }) };
// A stand-in for the page's sound that hears every number given to it.
const heard = { nodes: 0, longest: 0 };
const number = (v, what) => assert.ok(Number.isFinite(v), what + ' is ' + v);
const param = () => ({ value: 0, setValueAtTime(v, t) { number(v, 'a value'); number(t, 'a time'); }, linearRampToValueAtTime(v, t) { number(v, 'a value'); number(t, 'a time'); }, exponentialRampToValueAtTime(v, t) { assert.ok(v > 0, 'a ramp to ' + v); number(t, 'a time'); } });
const node = () => {
  heard.nodes += 1;
  return { frequency: param(), gain: param(), Q: param(), pan: param(), playbackRate: param(), detune: param(), delayTime: param(), connect: (to) => to, disconnect() {}, start: (t = 0) => number(t, 'a start'), stop(t) { number(t, 'an end'); heard.longest = Math.max(heard.longest, t); }, getChannelData: () => new Float32Array(16) };
};
const context = { state: 'running', currentTime: 0, sampleRate: 8, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node, createBuffer: node, createStereoPanner: node };
globalThis.window = { herdrWorld: { sound: { level: () => 'on', tap: () => ({ context, master: node() }) } } };

const { THREE } = await import('../../../../../storyboard/rig.js');
const { PLACES } = await import('./places.js');
const { MAIN } = await import('./index.js');
const only = process.env.FINDS?.split(',');

test('every find has a place in words, and every place a find', () => {
  assert.deepEqual(MAIN.map((find) => find.id).sort(), Object.keys(PLACES).sort());
  for (const find of MAIN) {
    assert.ok(find.name && find.name.length <= 28, find.id + ': a name that fits under its drawing');
    for (const { words, room, place } of PLACES[find.id].stations ?? [PLACES[find.id]]) assert.ok(words && room && place.at.every(Number.isFinite), find.id + ': where it lies');
    assert.equal(typeof find.sketch, 'function', find.id + ': a drawing');
  }
});

for (const { id } of MAIN) if (!only || only.includes(id)) test(id + ' can be worked at any moment and comes to rest', async () => {
  const spec = (await import('../' + id + '.js')).default;
  const made = spec.build();
  const words = new Map();
  const ctx = { t: 5, dt: 1 / 30, eye: new THREE.Vector3(0.3, 0.6, 0.7), facing: new THREE.Vector3(-0.3, -0.6, -0.7).normalize(), near: true, phase: 'docked', orbit: false, sessions: [], waiting: null, cloister: false, sonic: null, buzz: 0, hour: 15, found: new Set(), others: {}, say() {}, tell: (name, value) => words.set(name, value), heard: (name) => words.get(name), hint: () => 'The library. On the reading table', nearest: () => ({ dir: new THREE.Vector3(0.6, 0, -0.8), far: 3, room: 'the library', words: 'on the table' }) };
  const parts = Object.keys(made.parts ?? { it: 1 });
  let seed = 7;
  const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const whole = () => made.group.traverse((child) => {
    for (const v of [...child.position.toArray(), ...child.quaternion.toArray(), ...child.scale.toArray()]) assert.ok(Number.isFinite(v), id + ': ' + (child.name || child.type) + ' is nowhere');
  });
  const lines = new Set();
  const pass = (seconds, step = 1 / 30) => { for (let left = seconds; left > 0; left -= step) { ctx.t += step; ctx.dt = step; made.frame?.(ctx.t, step, ctx); } };
  pass(1);
  for (let k = 0; k < 100; k += 1) {
    if (k % 9 === 4) Object.assign(ctx, { phase: ['docked', 'launch', 'flight', 'orbit'][Math.floor(chance() * 4)], cloister: chance() > 0.8, hour: chance() * 24, sonic: chance() > 0.8 ? 'burnt' : null, sessions: chance() > 0.5 ? [{ name: 'one', status: 'blocked' }, { name: 'two', status: 'working' }] : [] });
    ctx.waiting = ctx.sessions.find((entry) => entry.status === 'blocked')?.name ?? null;
    ctx.eye.set(chance() * 3 - 1.5, 0.3 + chance() * 1.4, chance() * 3 - 1.5);
    ctx.facing.copy(ctx.eye).negate().normalize();
    made.click(parts[Math.floor(chance() * parts.length)], ctx);
    const line = typeof made.line === 'function' ? made.line(ctx) : made.line ?? spec.line;
    assert.ok(typeof line === 'string' && line.length > 3 && line.length <= 90, id + ': its line: ' + line);
    lines.add(line);
    pass(chance() * (k % 5 ? 1.5 : 9));
    if (k % 20 === 13) { ctx.t += 500; made.frame?.(ctx.t, 0.1, ctx); }   // the owner has been away
    whole();
  }
  assert.ok(lines.size > 1 || id === 'keytotime', id + ': more than one thing to say');   // the key counts what has been brought to it
  const box = new THREE.Box3().setFromObject(made.group);
  assert.ok(box.getSize(new THREE.Vector3()).length() < 4.5, id + ' has not gone off');
  assert.ok(heard.nodes > 0 && heard.longest < 40, id + ': sounds that end');
});

///////////////
// What leads from one to another, in the ship itself
///////////////

const ship = (await import('../../../tardis.js')).default;
const { run, click, putBack } = await import('../finds.js');
const { SEGMENTS, freedNow, unfree } = await import('../segments.js');
const scene = new THREE.Scene();
const inner = ship.interior.build(scene);
scene.updateMatrixWorld(true);
const { all } = inner.eggs;
const view = new THREE.PerspectiveCamera(62, 1.6, 0.1, 100);
const drive = { flight: 0, phase: 'docked', sessions: [], hour: 15, view, hand: null };
let now = 1;
// Stand by a find, looking at it, or with one's back to it.
const by = (f, away = false) => {
  const at = f.root.getWorldPosition(new THREE.Vector3());
  view.position.set(at.x + 0.7, at.y + 1, at.z + 0.7);
  view.lookAt(away ? new THREE.Vector3(at.x + 9, at.y + 1, at.z + 9) : at);
  view.updateMatrixWorld(true);
  drive.feet = { x: at.x + 0.7, y: at.y - 0.7, z: at.z + 0.7, yaw: 0, pitch: 0 };
};
const on = (seconds, sonic = null) => { for (const end = now + seconds; now < end; now += 1 / 30) run(all, now, drive, sonic); };
const at = (id, sonic = null) => { const f = all.by.get(id); by(f); for (let n = 0; n < 400 && !f.made && !f.broken; n += 1) on(1 / 20, sonic); on(0.2, sonic); assert.ok(f.made && !f.broken, id + ': ' + f.broken?.stack); return f; };

test('six things give up their crystals to a sonic, and to nothing else, and the key is whole', () => {
  unfree();
  const sonic = { id: 'burnt' };
  const hosts = ['jellybabies', 'cybermat', 'yoyo', 'boots', 'poolradio', 'tinpot'];
  hosts.forEach((id, k) => {
    let f = at(id);
    if (f.spec.hold) { click(f); on(1); }
    click(f);
    on(12);
    assert.ok(!freedNow().has(k), id + ' keeps its secret from a bare hand');
    f = at(id, sonic);
    if (f.spec.hold && !f.held) { click(f); on(1, sonic); }
    click(f);
    on(4, sonic);
    assert.ok(freedNow().has(k), id + ' gives up segment ' + k);
    putBack(f);
    on(1);
  });
  assert.equal(freedNow().size, SEGMENTS);
  const key = at('keytotime');
  on(9);
  assert.match(key.line(), /All six/);
  click(key);
  on(1);
  click(key);
  on(3.4);
  // Everything else stands still a while, and goes on after.
  const globe = all.by.get('moment');
  by(key);
  const spin = () => { const v = []; globe.body.traverse((child) => v.push(...child.quaternion.toArray())); return v.join(); };
  const before = spin();
  on(1);
  if (globe.made) assert.equal(spin(), before, 'time stands still');
  on(20);
  if (globe.made) assert.notEqual(spin(), before, 'and goes on');
  click(key);
  on(14);
  click(key);
  on(20);
  assert.equal(freedNow().size, 0, 'and it is given to nobody');
  putBack(key);
  on(2);
});

test('the letters go through seven rooms and come round', () => {
  const rooms = [];
  let f = at('blocks');
  for (let k = 0; k < 7; k += 1) {
    rooms.push(f.spec.room);
    if (!f.held) { click(f); on(1); }
    for (let n = 0; n < 5 && all.by.get('blocks').spec.room === rooms[k]; n += 1) { if (!f.held) { click(f); on(1); } click(f); on(16); }
    by(f);
    on(3);
  }
  assert.equal(new Set(rooms).size, 7, rooms.join(' '));
  assert.equal(f.spec.room, rooms[0], 'and back to the first');
  assert.ok(!f.lost, 'lying on something');
});

test('the angel moves only while no one looks, and goes on to another room', () => {
  const f = at('angel');
  const pose = () => { const v = []; f.body.traverse((child) => v.push(...child.matrix.elements.map((n) => n.toFixed(4)))); return v.join(); };
  on(0.5);
  const was = pose();
  on(6);
  assert.equal(pose(), was, 'looked at, it is stone');
  const first = f.spec.room;
  for (let n = 0; n < 12 && f.spec.room === first; n += 1) { by(f); on(1.2); by(f, true); on(1.1); }
  by(f, true);
  on(4);
  assert.notEqual(f.spec.room, first, 'it has gone on');
  by(f);
  on(1);
  assert.ok(!f.lost, 'and stands on something');
});
