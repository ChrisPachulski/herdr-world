// The pilots' figures and their ways: the generated pilot and the stand-in each read as any figure
// is, their walks measured, and where a pilot may stand and walk before its ship.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { boneName, readFigure, readCast, copyOf, CLIPS, FILL, MORE, kindOf, clipsOfKind } from './figure.js';
import { WORK_TURN, CALL_CLEAR, moodOf, wanted, spotsOf, standable, clearWay, onBerth, createPilots, aimAt, pilotOpens, takesAim, crewOf, ORIGINALS, SCALE, LINE, hullClear, HEAVY, PEOPLE, streamOf, natureOf, pickClip, greetStart, RATE, SALUTE_GAP, GREET_DELAY, GREET_APART } from './pilots.js';
import { planBowl, walkPlan, rectOf, paintedOf, PAINTED } from '../bowl.js';
import { SHIPS } from '../ships/index.js';
import { within } from '../floorplan.js';

// Node decodes no images: a map inside a figure is read for its size alone, from its PNG or JPEG
// header, which is all the contract asks of it.
globalThis.self ??= globalThis;
globalThis.createImageBitmap ??= async (blob) => {
  const b = new Uint8Array(await blob.arrayBuffer());
  const word = (i) => (b[i] << 8) | b[i + 1];
  if (b[0] === 0x89) return { width: (word(16) << 16) | word(18), height: (word(20) << 16) | word(22), close() {} };
  for (let i = 2; i + 9 < b.length; i += 2 + word(i + 2)) if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return { width: word(i + 7), height: word(i + 5), close() {} };
  throw new Error('a map that is neither PNG nor JPEG');
};

const FILE = new URL('./pilot.glb', import.meta.url);
const STANDIN = new URL('./standin.glb', import.meta.url);
const read = async (url) => {
  const bytes = readFileSync(url);
  return readFigure(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};
const figure = await read(FILE);                    // the one the page reads: the generated pilot
const standin = await read(STANDIN);
const FIGURES = [['the generated pilot', figure, FILE], ['the stand-in', standin, STANDIN]];
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];

test('a Mixamo prefix is taken off a bone name, as three reads it or as written', () => {
  assert.equal(boneName('mixamorigHips'), 'Hips');
  assert.equal(boneName('mixamorig:LeftArm'), 'LeftArm');
  assert.equal(boneName('mixamorig1_Spine'), 'Spine');
  assert.equal(boneName('Head'), 'Head');
});

const meshes = (root) => { const out = []; root.traverse((child) => child.isSkinnedMesh && out.push(child)); return out; };

test('each figure meets the contract: skeleton, idle and walk, triangles, height, bytes, materials and maps', () => {
  for (const [who, f, url] of FIGURES) {
    for (const name of BONES) assert.ok(f.root.getObjectByName(name)?.isBone, who + ' ' + name);
    for (const name of ['idle', 'walk']) assert.ok(f.clips.has(name), who + ' ' + name);
    assert.ok(f.triangles >= 7000 && f.triangles <= 20000, who + ' ' + f.triangles);
    assert.ok(f.height > 1.6 && f.height < 2.0, who + ' ' + f.height);
    assert.ok(statSync(url).size <= 3 * 1024 * 1024, who);
    const skinned = meshes(f.root);                 // one mesh in the file; three makes a skinned mesh of each of its materials
    assert.ok(skinned.length >= 1 && skinned.every((m) => m.skeleton.bones[0] === skinned[0].skeleton.bones[0]), who);
    const materials = skinned.flatMap((m) => [m.material].flat());
    assert.ok(materials.length <= 2, who);
    for (const m of materials) for (const map of [m.map, m.normalMap].filter(Boolean)) assert.ok(map.image.width <= 1024 && map.image.height <= 1024, who + ' ' + map.image.width);
  }
});

test("the generated pilot's spine and neck carry the Mixamo names, not the auto-rigger's", () => {
  for (const name of ['Spine02', 'Spine01', 'neck']) assert.equal(figure.root.getObjectByName(name), undefined, name);
  const tracked = new Set(figure.clips.get('walk').tracks.map((track) => track.name.split('.')[0]));
  for (const name of ['Spine', 'Spine1', 'Spine2', 'Neck']) assert.ok(tracked.has(name), name);
});

test('the stand-in has its idle, walk, look and work; the generated pilot has only clips by the page\'s names and a salute, and a copy plays idle for one it lacks', () => {
  for (const name of ['idle', 'walk', 'look', 'work', 'salute', 'ease']) assert.ok(standin.clips.has(name), name);
  assert.ok(figure.clips.has('salute') && figure.clips.has('ease'));
  assert.equal(figure.clips.has('beckon'), false, 'the wave is not in the built file');
  for (const name of figure.clips.keys()) assert.ok(CLIPS.includes(name) || MORE.test(name), name);
  const copy = copyOf(figure);
  copy.play('nonsense', 0);
  assert.equal(copy.playing(), 'idle');
  for (const name of CLIPS) {
    copy.play(name, 0);
    assert.equal(copy.playing(), figure.clips.has(name) ? name : 'idle', name);
  }
});

test('every clip of each figure starts at nought and ends on the pose it starts from, so it loops', () => {
  // A salute is played once, from standing and back: its last pose comes back near its first (the
  // generator's ends with the right forearm 12 degrees off, which the fade to idle covers).
  for (const [who, f] of FIGURES) for (const clip of f.clips.values()) for (const track of clip.tracks) {
    const most = clip.name === 'salute' ? 15 : 0.5;
    const at = who + ' ' + clip.name + ' ' + track.name;
    assert.equal(track.times[0], 0, at);
    const n = track.getValueSize();
    const first = track.values.slice(0, n);
    const last = track.values.slice(-n);
    const turn = n === 4 ? 2 * Math.acos(Math.min(1, Math.abs(first.reduce((s, v, i) => s + v * last[i], 0)))) : 0;
    const gap = n === 4 ? 0 : Math.hypot(...first.map((v, i) => v - last[i]));
    assert.ok(turn < (most * Math.PI) / 180, at + ' turns ' + turn);
    assert.ok(gap < (clip.name === 'salute' ? 0.01 : 0.002), at + ' moves ' + gap);
  }
});

// Any figure from the generator: its walk in place at a walking pace (this one 1.45 m a second),
// so a new figure swapped in is checked by the same test.
test('the generated pilot walks in place at a walking pace with its planted feet still to within a centimetre', () => {
  assert.ok(figure.gait.speed > 0.6 && figure.gait.speed < 2, String(figure.gait.speed));
  assert.ok(figure.gait.slide < 0.01, String(figure.gait.slide));
  const hips = figure.clips.get('walk').tracks.find((track) => track.name === 'Hips.position');
  const zs = Array.from(hips.values).filter((_, i) => i % 3 === 2);
  assert.ok(Math.abs(zs[zs.length - 1] - zs[0]) < 0.002, 'the hips end where they start');
  assert.ok(Math.max(...zs) - Math.min(...zs) < 0.08, 'the hips sway with the steps and no more');
});

test('every figure in this folder has a line in PROVENANCE saying where it came from', () => {
  const lines = readFileSync(new URL('./PROVENANCE', import.meta.url), 'utf8').split('\n');
  const files = readdirSync(new URL('.', import.meta.url)).filter((name) => name.endsWith('.glb'));
  assert.ok(files.length >= 2);
  for (const name of files) assert.ok(lines.some((line) => line.startsWith(name + ':')), name);
  assert.match(lines.find((line) => line.startsWith('pilot.glb:')), /licence/);
});

test('the stand-in walks in place at 0.92 m a second with its planted feet still to within a centimetre', () => {
  assert.ok(Math.abs(standin.gait.speed - 0.92) < 0.01, String(standin.gait.speed));
  assert.ok(standin.gait.slide < 0.01, String(standin.gait.slide));
  const hips = standin.clips.get('walk').tracks.find((track) => track.name === 'Hips.position');
  const zs = Array.from(hips.values).filter((_, i) => i % 3 === 2);
  assert.ok(Math.max(...zs) - Math.min(...zs) < 0.02, 'the hips do not go forward');
});

test('a copy has its own bones and shares the geometry and materials', () => {
  const copy = copyOf(figure);
  const [a, b] = [meshes(figure.root)[0], meshes(copy.root)[0]];
  assert.equal(a.geometry, b.geometry);
  assert.equal(a.material, b.material);
  assert.notEqual(a.skeleton.bones[0], b.skeleton.bones[0]);
  copy.play('walk', 0);
  assert.equal(copy.playing(), 'walk');
  copy.play('nonsense', 0);
  assert.equal(copy.playing(), 'idle');
});

test("a ship's mood is its most urgent session: needing the owner, then working, else free", () => {
  assert.equal(moodOf(['idle', 'working', 'blocked']), 'ask');
  assert.equal(moodOf(['idle', 'working', 'done']), 'work');
  assert.equal(moodOf(['idle', 'done', 'mystery']), 'free');
});

// One machine at the hub with one ship, as fleet.js lays it out.
const FOOT = { minX: -4, maxX: 4, minZ: -5, maxZ: 5, top: 3, below: 0 };
const plan = planBowl([{ id: 'm', slot: 'near-left', ships: ['kestrel'] }], () => FOOT);
const walk = walkPlan(plan);
const berth = plan.berths[0];
const space = (statuses) => ({ berth: 'm:kestrel', workspaces: [{ agents: statuses.map((status) => ({ status })) }] });
const docked = [{ machine: 'm', id: 'kestrel', berth, still: true }];

test('a ship has a pilot only with a session, on its berth and not flying', () => {
  assert.equal(wanted([space(['idle'])], docked, () => ({ state: 'docked' })).length, 1);
  assert.equal(wanted([space([])], docked, () => ({ state: 'docked' })).length, 0);
  assert.equal(wanted([space(['idle'])], docked, () => ({ state: 'lifting' })).length, 0);
  assert.equal(wanted([space(['idle'])], [{ ...docked[0], still: false }], () => null).length, 0);
  assert.equal(wanted([space(['blocked'])], docked, () => null)[0].mood, 'ask');
});

// A hull standing on the whole of its footprint, 3 m tall, as the page's hull meshes are struck.
const hullOn = (b) => {
  const r = rectOf(b);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.half[0] * 2, 3, r.half[1] * 2), new THREE.MeshBasicMaterial());
  mesh.position.set(r.at[0], b.y + 1.5, r.at[1]);
  mesh.rotation.y = r.turn;
  mesh.updateMatrixWorld(true);
  return mesh;
};
const inside = (b, x, z) => within(rectOf(b, PAINTED - LINE + 1e-6), x, z);

test("a pilot's spots are inside its ship's painted box, LINE in from the line, off the hull, and one is where it works", () => {
  assert.equal(PAINTED, 1.2, 'the box deck.js paints');
  const spots = spotsOf(walk, plan, berth, hullClear(hullOn(berth), berth.y));
  assert.ok(spots.length >= 6, String(spots.length));
  assert.equal(spots.filter((spot) => spot.work).length, 1);
  for (const spot of spots) {
    assert.ok(inside(berth, spot.x, spot.z), 'inside the box ' + JSON.stringify(spot));
    assert.ok(!within(rectOf(berth, 0.29), spot.x, spot.z), 'off the hull ' + JSON.stringify(spot));
  }
});

test('for every ship of the stable, every spot and every clear way between two spots lies inside its painted box less LINE', () => {
  const ids = SHIPS.map((ship) => ship.id);
  const bowl = planBowl([{ id: 'a', slot: 'near-left', ships: ids.slice(0, 8) }, { id: 'b', slot: 'near-right', ships: ids.slice(8, 16) }, { id: 'c', slot: 'far-left', ships: ids.slice(16, 24) }, { id: 'd', slot: 'far-right', ships: ids.slice(24) }], () => FOOT);
  const floor = walkPlan(bowl);
  const kept = {};
  for (const b of bowl.berths) {
    const clear = hullClear(hullOn(b), b.y);
    const spots = spotsOf(floor, bowl, b, clear);
    kept[b.id] = spots.length;
    for (const s of spots) assert.ok(inside(b, s.x, s.z), b.id + ' spot outside');
    // Each spot's ways to its two nearest and to the work spot: the ways a pilot takes most.
    const near = (a) => [...spots].filter((s) => s !== a).sort((u, v) => Math.hypot(u.x - a.x, u.z - a.z) - Math.hypot(v.x - a.x, v.z - a.z)).slice(0, 2);
    for (const a of spots.slice(0, 12)) for (const s of [...near(a), spots[0]]) {
      if (a === s || !clearWay(floor, bowl, b, a, s, undefined, clear)) continue;
      for (let k = 0; k <= 8; k += 1) assert.ok(inside(b, a.x + ((s.x - a.x) * k) / 8, a.z + ((s.z - a.z) * k) / 8), b.id + ' way outside');
    }
  }
  const few = Object.entries(kept).filter(([, n]) => n < 3);
  assert.deepEqual(few, [], 'ships with fewer than three spots: ' + JSON.stringify(kept));
});

test('the way through the ship is never clear, and the hull is not standable', () => {
  const f = berth.foot;
  const front = onBerth(berth, (f.minX + f.maxX) / 2, f.maxZ + 3);
  const back = onBerth(berth, (f.minX + f.maxX) / 2, f.minZ - 3);
  const middle = onBerth(berth, 0, 0);
  const clear = hullClear(hullOn(berth), berth.y);
  assert.equal(standable(walk, plan, berth, middle.x, middle.z, undefined, clear), false);
  assert.equal(clearWay(walk, plan, berth, front, back, undefined, clear), false);
});

test("pilots on the deck keep off the hull, walk at the walk clip's pace and leave with the ship", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  let flight = { state: 'docked' };
  let statuses = ['idle'];
  const ships = [{ key: 'm:kestrel', hull: hullOn(berth) }];
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(statuses)], berths: docked, flight: () => flight, walk, plan, droids: [], ships }), camera);
  const hull = rectOf(berth, 0.29);
  let fastest = 0;
  let walked = 0;
  for (let i = 0; i < 60 * 40; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const [p] = pilots.report().pilots;
    assert.ok(!within(hull, p.x, p.z), 'inside the hull at ' + i);
    assert.ok(inside(berth, p.x, p.z), 'outside its painted box at ' + i);
    fastest = Math.max(fastest, p.speed);
    if (p.clip === 'walk') walked += 1;
  }
  assert.ok(walked > 60, 'it walked ' + walked + ' frames');
  assert.ok(Math.abs(pilots.report().pace - figure.gait.speed * SCALE) < 1e-3);
  assert.ok(fastest <= pilots.report().pace + 1e-6);
  statuses = ['blocked'];
  const seen = [];
  for (let i = 0; i < 60 * 30; i += 1) {
    pilots.tick(1 / 60, 40 + i / 60);
    const p = pilots.report().pilots[0];
    if (p.state === 'ask') seen.push(p.clip);
  }
  const starts = seen.filter((clip, i) => clip === 'salute' && seen[i - 1] !== 'salute').length;
  assert.ok(starts >= 2 && starts <= 3, 'a pilot whose ship needs the owner salutes every so often, not on a loop: ' + starts);
  assert.ok(seen.filter((clip) => clip === 'ease').length > seen.length / 2, 'and stands easy between');
  flight = { state: 'lifting' };
  pilots.tick(1 / 60, 50);
  assert.equal(pilots.report().pilots.length, 0);
  flight = { state: 'docked' };
  pilots.tick(1 / 60, 51);
  assert.equal(pilots.report().pilots.length, 1);
});

test("a cast is read from its manifest: at most two figures a ship, a file that does not load left out", async () => {
  const load = async (url) => {
    if (String(url).endsWith('gone.glb')) throw new Error('404');
    return { url: String(url) };
  };
  const warn = console.warn;
  console.warn = () => {};
  const cast = await readCast({ falcon: ['a.glb', 'b.glb', 'c.glb'], kestrel: 'a.glb', mule: ['gone.glb'] }, load, new URL('https://h/world/people/cast/cast.json'));
  console.warn = warn;
  assert.deepEqual(cast.get('falcon').map((f) => f.url), ['https://h/world/people/cast/a.glb', 'https://h/world/people/cast/b.glb']);
  assert.equal(cast.get('kestrel').length, 1);
  assert.deepEqual(cast.get('mule'), [], 'named, none loaded: kept, with nobody');
});

test("a ship with two of its own figures has both out, each its own height and pace, never on each other", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const cast = { ...figure, cast: new Map([['kestrel', [standin, figure]]]) };
  let statuses = ['idle'];
  const pilots = createPilots(scene, cast, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [] }), camera);
  let nearest = Infinity;
  let walked = 0;
  for (let i = 0; i < 60 * 60; i += 1) {
    if (i === 60 * 40) statuses = ['working'];
    pilots.tick(1 / 60, i / 60);
    const out = pilots.report().pilots;
    assert.equal(out.length, 2);
    nearest = Math.min(nearest, Math.hypot(out[0].x - out[1].x, out[0].z - out[1].z));
    walked += out.filter((p) => p.clip === 'walk').length;
    for (const p of out) assert.ok(p.speed <= p.pace + 1e-6, p.key);
  }
  const [a, b] = pilots.report().pilots;
  assert.deepEqual([a.key, b.key], ['m:kestrel', 'm:kestrel#2']);
  assert.ok(Math.abs(a.pace - standin.gait.speed * SCALE) < 1e-3 && Math.abs(b.pace - figure.gait.speed * SCALE) < 1e-3);
  assert.ok(Math.abs(a.height - standin.height * SCALE) < 0.01 && Math.abs(b.height - figure.height * SCALE) < 0.01);
  assert.ok(walked > 60, 'they walked ' + walked + ' frames');
  assert.ok(nearest > 0.9, 'they came within ' + nearest.toFixed(2) + ' m');
  const roots = pilots.where().map((p) => { let mesh = null; p.copy.root.traverse((c) => c.isSkinnedMesh && !mesh && (mesh = c)); return mesh.geometry; });
  assert.notEqual(roots[0], roots[1], 'each pilot is a copy of its own figure');
});

test('a pilot is faced when the line of sight strikes its upright body, the nearest first, and not past reach', () => {
  const eye = { x: 0, y: 2.3, z: 0 };
  const ahead = (x, y, z) => { const l = Math.hypot(x, y, z); return { x: x / l, y: y / l, z: z / l }; };
  const near = { x: 0, z: 5, y: 0, h: 2.5 };
  const far = { x: 0, z: 9, y: 0, h: 2.5 };
  assert.equal(aimAt(eye, ahead(0, -0.2, 1), [far, near]).body, near);
  assert.ok(Math.abs(aimAt(eye, ahead(0, -0.2, 1), [near]).reach - 4.6) < 0.1);
  assert.equal(aimAt(eye, ahead(0, -0.2, 1), [near]).exact, true);
  assert.equal(aimAt(eye, ahead(1, 0, 1), [near]), null, 'a line well beside it');
  assert.equal(aimAt(eye, ahead(0, 1, 2), [near]), null, 'a line well over its head');
  assert.equal(aimAt(eye, ahead(0, 0, -1), [near]), null, 'a pilot behind');
  assert.equal(aimAt(eye, ahead(0, -0.02, 1), [{ ...near, z: 120 }]), null, 'past a ship\'s reach, 110 m');
  // From range the dot near the figure takes it: 60 m off, the line 1.5 m to its side.
  const far60 = { x: 0, z: 60, y: 0, h: 2.5 };
  const beside = aimAt(eye, ahead(1.5, -1, 60), [far60]);
  assert.equal(beside?.body, far60);
  assert.equal(beside.exact, false);
  assert.equal(aimAt(eye, ahead(4, -1, 60), [far60]), null, '4 m beside at 60 m is not near');
  assert.equal(aimAt(eye, ahead(0.8, -1, 60), [far60, { ...far60, x: 2 }]).body, far60, 'the nearest by angle');
});

test("a ship's first pilot opens its lead session and its second the one after, else the same", () => {
  const [a, b, c] = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
  assert.equal(pilotOpens(0, [a, b, c], b), b);
  assert.equal(pilotOpens(1, [a, b, c], b), c);
  assert.equal(pilotOpens(1, [a, b, c], { key: 'c' }), a, 'after the last comes the first');
  assert.equal(pilotOpens(1, [a], a), a, 'one session: both open it');
});

test('a pilot notices the owner within 12 m: stops, turns to them, salutes once, and carries on when they go or close its window', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [] }), camera);
  let s = 0;
  const run = (seconds) => { for (let i = 0; i < seconds * 60; i += 1) pilots.tick(1 / 60, (s += 1 / 60)); return pilots.report().pilots[0]; };
  run(20);
  const at = run(0.1);
  camera.position.set(at.x + 13, 2.3 + at.y, at.z);
  assert.equal(run(0.2).engaged, null, 'not at 13 m');
  camera.position.set(at.x + 11, 2.3 + at.y, at.z);
  let p = run(0.2);
  assert.equal(p.engaged, 'greet');
  assert.equal(p.speed, 0);
  p = run(1.3);
  assert.equal(p.clip, 'salute', 'it salutes, after its own delay');
  p = run(3);
  const facing = (q) => Math.abs(Math.atan2(Math.sin(Math.atan2(camera.position.x - q.x, camera.position.z - q.z) - q.heading), Math.cos(Math.atan2(camera.position.x - q.x, camera.position.z - q.z) - q.heading)));
  assert.ok(facing(p) < 0.05, 'turned to the owner: ' + facing(p));
  p = run(figure.clips.get('salute').duration + 1);
  assert.equal(p.clip, 'ease', 'the salute is once, then it stands easy');
  p = run(8);
  assert.equal(p.engaged, 'greet');
  assert.ok(facing(p) < 0.05 && p.clip === 'ease' && p.speed === 0, 'still standing easy, facing the owner, 8 s on');
  camera.position.set(at.x + 8, 2.3 + at.y, at.z + 6);
  p = run(2);
  assert.ok(facing(p) < 0.05 && p.engaged === 'greet', 'it keeps turned to the owner who moves');
  pilots.attend(p.key);
  camera.position.set(at.x + 40, 2.3, at.z);
  p = run(2);
  assert.equal(p.engaged, 'attend');
  assert.equal(p.clip, 'ease');
  assert.ok(facing(p) < 0.05, 'attending, it faces the owner however far');
  pilots.attend(null);
  p = run(30);
  assert.equal(p.engaged, null);
  assert.ok(pilots.report().pilots[0].state !== 'greet');
});

test('a pilot takes the aim before what stands behind it, not from a hull or a projection struck nearer, and not from a box the owner stands in', () => {
  const struck = { reach: 20, exact: true };
  const near = { reach: 20, exact: false };
  assert.equal(takesAim(struck, 35), true, 'its ship behind it');
  assert.equal(takesAim(near, 35), true, 'the dot near it, its ship behind it');
  assert.equal(takesAim(struck, 12), false, 'a hull struck nearer');
  assert.equal(takesAim(struck, 35, 25), true, 'struck before a projection behind it');
  assert.equal(takesAim(struck, 35, 15), false, 'a projection nearer');
  assert.equal(takesAim(near, 35, 25), false, 'only near it, with a projection struck');
  assert.equal(takesAim(null, 35), false);
  // hud.js leaves out of solid a name's box or the podium's that the owner stands inside, whose
  // reach is nought: with it the floor's pilots were never faced from before their ships (2026-12-07).
  assert.equal(takesAim(struck, 0), false);
});

test('the astronaut stands by the twelve original-design ships only; a guest ship has its own cast or nobody', () => {
  assert.deepEqual([...ORIGINALS].sort(), ['anvil', 'halo', 'heron', 'kestrel', 'lancer', 'manta', 'mule', 'spindle', 'tug', 'trident', 'twinhull', 'wasp'].sort());
  const own = { name: 'own' };
  const withCast = { ...figure, cast: new Map([['falcon', [own]], ['tardis', []], ['mule', []]]) };
  assert.deepEqual(crewOf('kestrel', figure), [figure], 'an original ship: the astronaut');
  assert.deepEqual(crewOf('enterprise', figure), [], 'a guest ship with no cast entry: nobody');
  assert.deepEqual(crewOf('falcon', withCast), [own], 'a guest ship with a cast entry: its own');
  assert.deepEqual(crewOf('tardis', withCast), [], 'a guest ship whose cast file failed: nobody, not the astronaut');
  assert.deepEqual(crewOf('mule', withCast), [], 'an original ship whose cast file failed: nobody either');
});

test('in the hall a guest ship with no cast has no pilot out', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const plan2 = planBowl([{ id: 'm', slot: 'near-left', ships: ['enterprise'] }], () => FOOT);
  const guest = [{ machine: 'm', id: 'enterprise', berth: plan2.berths[0], still: true }];
  const pilots = createPilots(scene, figure, () => ({ spaces: [{ berth: 'm:enterprise', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: guest, flight: () => ({ state: 'docked' }), walk: walkPlan(plan2), plan: plan2, droids: [] }), camera);
  for (let i = 0; i < 60; i += 1) pilots.tick(1 / 60, i / 60);
  assert.equal(pilots.report().pilots.length, 0);
});

test("the salute is made for each figure: at the held frame the fingertips are at that figure's own temple, the feet still", () => {
  for (const [who, f] of FIGURES) {
    const clip = f.clips.get('salute');
    assert.ok(Math.abs(clip.duration - 2.1) < 0.05, who + ' up 0.4 s, held 1.2 s, down 0.5 s');
    const root = copyOf(f).root;
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(clip).play();
    const at = (name) => root.getObjectByName(name).getWorldPosition(new THREE.Vector3());
    mixer.setTime(0);
    root.updateMatrixWorld(true);
    const feet = [at('LeftFoot'), at('RightFoot')];
    for (const time of [0.5, 1.0, 1.5]) {
      mixer.setTime(time);
      root.updateMatrixWorld(true);
      const gap = at('RightFingertip').distanceTo(at('RightTemple'));
      assert.ok(gap < 0.03, who + ' at ' + time + ' s the fingertips are ' + gap.toFixed(3) + ' m from the temple');
      assert.ok(at('LeftFoot').distanceTo(feet[0]) < 0.001 && at('RightFoot').distanceTo(feet[1]) < 0.001, who + ' feet planted');
    }
  }
});

test('standing easy is square to where the figure faces, the feet side by side', () => {
  for (const [who, f] of FIGURES) {
    const root = copyOf(f).root;
    const mixer = new THREE.AnimationMixer(root);
    mixer.clipAction(f.clips.get('ease')).play();
    const at = (name) => root.getObjectByName(name).getWorldPosition(new THREE.Vector3());
    for (const time of [0, 1, 2, 3]) {
      mixer.setTime(time);
      root.updateMatrixWorld(true);
      const shoulders = at('LeftArm').sub(at('RightArm'));
      assert.ok(Math.abs(Math.atan2(shoulders.z, shoulders.x)) < 0.05, who + ' shoulders square at ' + time);
      assert.ok(Math.abs(at('LeftFoot').z - at('RightFoot').z) < 0.03, who + ' feet side by side');
    }
  }
});

test("every map of a pilot's materials is laid on again as its own light, FILL of it, on every copy", () => {
  assert.ok(FILL > 0.2 && FILL < 0.45, String(FILL));
  let maps = 0;
  for (const root of [figure.root, copyOf(figure).root]) root.traverse((child) => {
    if (!child.isMesh) return;
    for (const m of [child.material].flat()) {
      if (!m.map) continue;
      maps += 1;
      assert.equal(m.emissiveMap, m.map);
      assert.equal(m.emissiveIntensity, FILL);
      assert.deepEqual(m.emissive.toArray(), [1, 1, 1]);
    }
  });
  assert.ok(maps >= 2, 'the astronaut and its copy each have their map');
});

test("a heavy figure is drawn in the owner's view only: its own layer, which the camera sees and the glass's probes do not, and marked for the transmission pass to leave out", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const heavy = { ...figure, triangles: HEAVY + 1 };
  const cast = { ...figure, cast: new Map([['kestrel', [heavy, figure]]]) };
  const pilots = createPilots(scene, cast, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: hullOn(berth) }] }), camera);
  pilots.tick(1 / 60, 0);
  assert.ok(camera.layers.isEnabled(PEOPLE) && camera.layers.isEnabled(0));
  const [a, b] = pilots.where();
  const parts = (q) => { const out = []; q.copy.root.traverse((m) => m.isSkinnedMesh && out.push(m)); return out; };
  for (const m of parts(a)) assert.ok(m.layers.mask === 1 << PEOPLE && m.userData.viewOnly === true, 'heavy');
  for (const m of parts(b)) assert.ok(m.layers.mask === 1 && !m.userData.viewOnly, 'the astronaut is drawn everywhere');
  assert.equal((1 | (1 << 2)) & (1 << PEOPLE), 0, "the glass's probes draw layers 0 and 2 only (mirror.js)");
});


// No two pilots move as one (the owner, 2026-12-08: "All the pilots do the same action").
test("each pilot's stream is its own and steady: the same key gives the same numbers, two keys different ones", () => {
  const draw = (key) => { const next = streamOf(key); return Array.from({ length: 50 }, () => next()); };
  assert.deepEqual(draw('m:kestrel'), draw('m:kestrel'), 'the same pilot on every load');
  assert.notDeepEqual(draw('m:kestrel'), draw('m:kestrel#2'));
  assert.notDeepEqual(draw('m:kestrel'), draw('n:kestrel'));
  for (const x of draw('m:kestrel')) assert.ok(x >= 0 && x < 1, String(x));
  const keys = Array.from({ length: 200 }, (_, i) => 'm' + (i % 4) + ':ship' + i + (i % 3 ? '' : '#2'));
  const natures = keys.map(natureOf);
  for (const { rate, gap } of natures) {
    assert.ok(rate >= RATE[0] && rate <= RATE[1], 'rate ' + rate);
    assert.ok(gap >= SALUTE_GAP[0] && gap <= SALUTE_GAP[1], 'gap between salutes ' + gap);
  }
  assert.ok(new Set(natures.map((n) => n.rate.toFixed(4))).size > 190, 'the rates spread');
  assert.ok(Math.max(...natures.map((n) => n.gap)) - Math.min(...natures.map((n) => n.gap)) > 5, 'the gaps spread over 8 to 14 s');
});

test('a clip is picked at random among those of its kind, never the last when there are two or more', () => {
  const chance = streamOf('pick');
  let last = null;
  const seen = new Set();
  for (let i = 0; i < 500; i += 1) {
    const next = pickClip(['idle', 'idle-2', 'idle-3'], last, chance);
    assert.notEqual(next, last, 'repeated at ' + i);
    seen.add(next);
    last = next;
  }
  assert.equal(seen.size, 3);
  for (let i = 0; i < 20; i += 1) assert.equal(pickClip(['idle'], 'idle', chance), 'idle', 'one clip: that one');
  assert.equal(pickClip([], null, chance), null);
  assert.equal(kindOf('idle-2'), 'idle');
  assert.equal(kindOf('habit-1'), 'habit');
  assert.equal(kindOf('greet'), 'greet');
  assert.equal(kindOf('salute'), 'salute');
  assert.deepEqual(clipsOfKind(new Map([['look-10', 0], ['look-2', 0], ['look', 0], ['idle', 0]]), 'look'), ['look', 'look-2', 'look-10']);
});

test('a greeting starts 0.2 to 1.4 s after it is asked for, and at least 0.5 s from another of its ship', () => {
  const chance = streamOf('greet');
  const starts = Array.from({ length: 1000 }, () => greetStart(10, chance) - 10);
  assert.ok(Math.min(...starts) >= GREET_DELAY[0] && Math.max(...starts) <= GREET_DELAY[1], Math.min(...starts) + ' ' + Math.max(...starts));
  assert.ok(Math.max(...starts) - Math.min(...starts) > 1, 'they spread over the second');
  for (let i = 0; i < 500; i += 1) {
    const others = [10 + chance() * 1.5, 10 + chance() * 1.5];
    const at = greetStart(10, chance, others);
    assert.ok(at >= 10 + GREET_DELAY[0], String(at));
    for (const other of others) assert.ok(Math.abs(at - other) >= GREET_APART - 1e-9, at + ' beside ' + other);
  }
});

// A figure with only some of its clips, by name (today's: CLIPS), so a test holds whatever the files carry.
const only = (f, names = CLIPS) => ({ ...f, clips: new Map([...f.clips].filter(([name]) => names.includes(name))) });

// A ship with two copies of one figure, a pilot each.
const pair = (f, sources = {}) => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const cast = { ...f, cast: new Map([['kestrel', [f, f]]]) };
  const statuses = sources.statuses ?? ['idle'];
  const pilots = createPilots(scene, cast, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: hullOn(berth) }] }), camera);
  return { pilots, camera };
};
const actionOf = (pilot) => pilot.copy.actions.get(pilot.copy.playing());

test("two pilots of one figure start their idle at points of their own and play it at rates of their own, the same on every load", () => {
  const plain = only(figure);
  const first = pair(plain).pilots;
  first.tick(1 / 60, 0);
  const [a, b] = first.where();
  assert.equal(a.copy.playing(), 'idle');
  assert.equal(b.copy.playing(), 'idle');
  assert.ok(Math.abs(actionOf(a).time - actionOf(b).time) > 0.05, actionOf(a).time + ' and ' + actionOf(b).time);
  assert.notEqual(actionOf(a).timeScale, actionOf(b).timeScale);
  for (const p of [a, b]) {
    assert.ok(p.rate >= RATE[0] && p.rate <= RATE[1]);
    assert.equal(p.copy.actions.get('idle').timeScale, p.rate);
    assert.equal(p.copy.actions.get('ease').timeScale, p.rate, 'standing easy at its own rate too');
    assert.equal(p.copy.actions.get('salute').timeScale, 1, 'a salute at its own length');
  }
  const again = pair(plain).pilots;
  again.tick(1 / 60, 0);
  const [a2, b2] = again.where();
  assert.equal(actionOf(a2).time, actionOf(a).time, 'the same pilot starts at the same point on a reload');
  assert.equal(a2.rate, a.rate);
  assert.equal(b2.rate, b.rate);
});

test('two pilots of one ship that notice the owner together turn at once and greet apart, each after its own delay', () => {
  const { pilots, camera } = pair(figure);
  let s = 0;
  for (let i = 0; i < 20 * 60; i += 1) pilots.tick(1 / 60, (s += 1 / 60));
  const [a, b] = pilots.report().pilots;
  camera.position.set((a.x + b.x) / 2 + 3, 2.3 + a.y, (a.z + b.z) / 2);
  const noticed = {};
  const saluted = {};
  for (let i = 0; i < 4 * 60; i += 1) {
    pilots.tick(1 / 60, (s += 1 / 60));
    for (const p of pilots.report().pilots) {
      if (p.engaged === 'greet' && noticed[p.key] === undefined) noticed[p.key] = s;
      if (p.clip === 'salute' && saluted[p.key] === undefined) saluted[p.key] = s;
    }
  }
  const keys = Object.keys(saluted);
  assert.equal(keys.length, 2, 'both greeted: ' + JSON.stringify(saluted));
  const [early, late] = keys.sort((x, y) => saluted[x] - saluted[y]);
  const delay = saluted[early] - noticed[early];
  assert.ok(delay >= GREET_DELAY[0] - 1e-6 && delay <= GREET_DELAY[1] + 1 / 60, 'the first greets after ' + delay);
  assert.ok(saluted[late] - noticed[late] >= GREET_DELAY[0] - 1e-6, 'the second waits its own delay');
  assert.ok(saluted[late] - saluted[early] >= GREET_APART - 1 / 60, 'and greets ' + (saluted[late] - saluted[early]) + ' s after the first');
});

test("a pilot whose ship needs the owner salutes with a gap of its own, 8 to 14 s, between salutes", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['blocked'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [] }), camera);
  const starts = [];
  const ends = [];
  let was = null;
  for (let i = 0; i < 60 * 60; i += 1) {
    const s = i / 60;
    pilots.tick(1 / 60, s);
    const clip = pilots.report().pilots[0].clip;
    if (clip === 'salute' && was !== 'salute') starts.push(s);
    if (clip !== 'salute' && was === 'salute') ends.push(s);
    was = clip;
  }
  const gap = pilots.where()[0].gap;
  assert.ok(gap >= SALUTE_GAP[0] && gap <= SALUTE_GAP[1]);
  assert.ok(starts.length >= 3, 'salutes ' + starts.length);
  for (let i = 1; i < starts.length; i += 1) {
    const between = starts[i] - ends[i - 1];
    assert.ok(Math.abs(between - gap) < 0.05, 'gap ' + between + ', its own ' + gap);
  }
});

test("a figure with only today's clips plays only those: no habit, the salute to greet", () => {
  for (const f of [only(figure), only(standin)]) {
    const { pilots, camera } = pair(f);
    const played = new Set();
    let s = 0;
    for (let i = 0; i < 60 * 60; i += 1) {
      pilots.tick(1 / 60, (s += 1 / 60));
      for (const p of pilots.report().pilots) played.add(p.clip);
    }
    const at = pilots.report().pilots[0];
    camera.position.set(at.x + 5, 2.3 + at.y, at.z);
    for (let i = 0; i < 60 * 4; i += 1) {
      pilots.tick(1 / 60, (s += 1 / 60));
      for (const p of pilots.report().pilots) played.add(p.clip);
    }
    for (const name of played) assert.ok(CLIPS.includes(name), name);
    assert.ok(played.has('salute') && played.has('ease') && played.has('idle') && played.has('walk'), [...played].join());
  }
});

test('a figure with more clips picks among its idles and looks, plays a habit now and then while idling, and greets with its own greeting', () => {
  const as = (name, from) => { const clip = figure.clips.get(from).clone(); clip.name = name; return clip; };
  const more = { ...figure, clips: new Map([...only(figure).clips, ['idle-2', as('idle-2', 'look')], ['look-2', as('look-2', 'idle')], ['habit-1', as('habit-1', 'look')], ['habit-2', as('habit-2', 'salute')], ['greet', as('greet', 'salute')]]) };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  let statuses = ['idle'];
  const pilots = createPilots(scene, more, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: hullOn(berth) }] }), camera);
  const runs = [];
  let s = 0;
  for (let i = 0; i < 60 * 180; i += 1) {
    pilots.tick(1 / 60, (s += 1 / 60));
    const p = pilots.report().pilots[0];
    if (p.clip !== runs[runs.length - 1]?.clip) runs.push({ clip: p.clip, state: p.state, at: s });
  }
  const played = new Set(runs.map((r) => r.clip));
  for (const name of ['idle', 'idle-2', 'look', 'look-2']) assert.ok(played.has(name), name + ' in ' + [...played].join());
  const habits = runs.filter((r) => kindOf(r.clip) === 'habit');
  assert.ok(habits.length >= 2, 'habits ' + habits.length);
  for (const h of habits) assert.equal(h.state, 'idle', 'a habit only while idling');
  const firstIdle = runs.find((r) => kindOf(r.clip) === 'idle').at;
  assert.ok(habits[0].at - firstIdle >= 6 - 1e-6, 'the first habit after 6 s of idling at least');
  // Back from a habit, the same idle it left.
  runs.forEach((r, i) => {
    if (kindOf(r.clip) !== 'habit' || !runs[i + 1] || kindOf(runs[i + 1].clip) !== 'idle') return;
    const before = runs.slice(0, i).reverse().find((q) => kindOf(q.clip) === 'idle' || q.clip === 'walk' || kindOf(q.clip) === 'look');
    if (before && kindOf(before.clip) === 'idle' && before.state === 'idle') assert.equal(runs[i + 1].clip, before.clip, 'back to its idle at ' + runs[i + 1].at);
  });
  // Greeted: its own greeting, not the salute.
  const at = pilots.report().pilots[0];
  camera.position.set(at.x + 5, 2.3 + at.y, at.z);
  const greeting = new Set();
  for (let i = 0; i < 60 * 5; i += 1) {
    pilots.tick(1 / 60, (s += 1 / 60));
    greeting.add(pilots.report().pilots[0].clip);
  }
  assert.ok(greeting.has('greet') && greeting.has('ease') && !greeting.has('salute'), [...greeting].join());
  assert.ok(![...greeting].some((c) => kindOf(c) === 'habit'), 'no habit while the owner is greeted');
  // Its ship needs the owner: still the salute.
  statuses = ['blocked'];
  camera.position.set(at.x + 40, 2.3 + at.y, at.z);
  const asked = new Set();
  for (let i = 0; i < 60 * 30; i += 1) {
    pilots.tick(1 / 60, (s += 1 / 60));
    const p = pilots.report().pilots[0];
    if (p.state === 'ask') asked.add(p.clip);
  }
  assert.ok(asked.has('salute') || asked.has('greet'), [...asked].join());
});


// One pilot by the test ship, with what its ship's sessions say; gives the runs of clips it plays
// while in a state: [{ clip, at, until }].
const watch = (f, statuses, seconds, state) => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const pilots = createPilots(scene, f, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: hullOn(berth) }] }), camera);
  const runs = [];
  for (let i = 0; i < seconds * 60; i += 1) {
    const s = i / 60;
    pilots.tick(1 / 60, s);
    const p = pilots.report().pilots[0];
    const last = runs[runs.length - 1];
    if (p.state !== state) { if (last && last.until === undefined) last.until = s; continue; }
    if (last && last.until === undefined && last.clip === p.clip) continue;
    if (last && last.until === undefined) last.until = s;
    runs.push({ clip: p.clip, at: s });
  }
  return runs;
};
const as = (f, name, from) => { const clip = f.clips.get(from).clone(); clip.name = name; return clip; };

test('a working pilot goes from one of its looks and idles to another in turns of its own length, never the same twice running', () => {
  const plain = only(figure);
  const runs = watch(plain, ['working'], 60, 'work');
  const clips = runs.map((r) => r.clip);
  assert.ok(new Set(clips).size >= 2, 'it played ' + clips.join());
  for (const clip of clips) assert.ok(['look', 'idle'].includes(clip), clip);
  for (let i = 1; i < runs.length; i += 1) assert.notEqual(runs[i].clip, runs[i - 1].clip, 'twice running at ' + runs[i].at);
  for (const r of runs.slice(1, -1)) {
    const long = r.until - r.at;
    assert.ok(long >= WORK_TURN[0] - 0.05 && long <= WORK_TURN[1] + 0.05, r.clip + ' for ' + long);
  }
  // With habits, it plays one now and then at work as it does idling.
  const habitual = { ...plain, clips: new Map([...plain.clips, ['habit-1', as(plain, 'habit-1', 'look')]]) };
  const busy = watch(habitual, ['working'], 60, 'work').map((r) => r.clip);
  assert.ok(busy.includes('habit-1'), busy.join());
  // A figure with one idle and nothing else works in it.
  const bare = only(figure, ['idle', 'walk']);
  assert.deepEqual([...new Set(watch(bare, ['working'], 30, 'work').map((r) => r.clip))], ['idle']);
});

test('a pilot whose ship needs the owner salutes and greets by turns when its figure has a greet, and only salutes without one', () => {
  const plain = only(figure);
  const greeter = { ...plain, clips: new Map([...plain.clips, ['greet', as(plain, 'greet', 'salute')]]) };
  const calls = watch(greeter, ['blocked'], 60, 'ask').map((r) => r.clip).filter((clip) => clip !== 'ease');
  assert.ok(calls.length >= 3, 'calls ' + calls.join());
  for (let i = 1; i < calls.length; i += 1) assert.notEqual(calls[i], calls[i - 1], 'the same call twice: ' + calls.join());
  assert.ok(calls.includes('salute') && calls.includes('greet'));
  const salutes = watch(plain, ['blocked'], 60, 'ask').map((r) => r.clip).filter((clip) => clip !== 'ease');
  assert.ok(salutes.length >= 3 && salutes.every((clip) => clip === 'salute'), salutes.join());
});


test('a pilot with no spot to stroll to picks its idle again each time it idles on, and one time in three looks instead', () => {
  const plain = only(figure);
  const f = { ...plain, clips: new Map([...plain.clips, ['idle-2', as(plain, 'idle-2', 'look')], ['look-2', as(plain, 'look-2', 'idle')]]) };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const pilots = createPilots(scene, f, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: hullOn(berth) }] }), camera);
  pilots.tick(1 / 60, 0);
  const [p] = pilots.where();
  p.spots = p.spots.filter((spot) => Math.hypot(spot.x - p.x, spot.z - p.z) < 0.01);   // only where it stands: no room
  assert.equal(p.spots.length, 1);
  const runs = [];
  for (let i = 1; i < 120 * 60; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const q = pilots.report().pilots[0];
    assert.notEqual(q.state, 'walk', 'it has nowhere to go');
    if (q.clip !== runs[runs.length - 1]?.clip) runs.push({ clip: q.clip, at: i / 60 });
  }
  const clips = new Set(runs.map((r) => r.clip));
  for (const name of ['idle', 'idle-2']) assert.ok(clips.has(name), name + ' in ' + [...clips].join());
  assert.ok(clips.has('look') || clips.has('look-2'), 'it looks now and then: ' + [...clips].join());
  // A renewed idle is picked again, never the last: no idle run outlasts one spell (STAY.idle, 8 s).
  runs.forEach((r, i) => { if (kindOf(r.clip) === 'idle' && runs[i + 1]) assert.ok(runs[i + 1].at - r.at <= 8.05, r.clip + ' for ' + (runs[i + 1].at - r.at)); });
});

test('a calling pilot plays a habit now and then between calls, never in a call nor in the second before one', () => {
  const plain = only(figure);
  const f = { ...plain, clips: new Map([...plain.clips, ['habit-1', as(plain, 'habit-1', 'salute')], ['habit-2', as(plain, 'habit-2', 'look')]]) };
  const runs = watch(f, ['blocked'], 120, 'ask');
  const clips = runs.map((r) => r.clip);
  assert.ok(clips.some((c) => kindOf(c) === 'habit'), 'no habit between calls: ' + clips.join());
  assert.ok(clips.every((c) => c === 'ease' || c === 'salute' || kindOf(c) === 'habit'), clips.join());
  runs.forEach((r, i) => {
    if (kindOf(r.clip) === 'habit' && runs[i + 1]) assert.equal(runs[i + 1].clip, 'ease', 'back to ease after a habit');
    if (r.clip === 'salute' && i > 1) {
      assert.equal(runs[i - 1].clip, 'ease', 'a call comes from ease');
      assert.ok(runs[i - 1].until - runs[i - 1].at >= CALL_CLEAR - 1 / 30, 'ease for ' + (runs[i - 1].until - runs[i - 1].at) + ' s before a call');
    }
  });
  // Without habits it is ease and the salute alone, as before.
  assert.deepEqual([...new Set(watch(plain, ['blocked'], 40, 'ask').map((r) => r.clip))].sort(), ['ease', 'salute']);
});
