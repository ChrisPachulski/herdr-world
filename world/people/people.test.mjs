// The pilots' figures and their ways: the generated pilot and the stand-in each read as any figure
// is, their walks measured, and where a pilot may stand and walk before its ship.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { boneName, readFigure, readCast, copyOf, CLIPS, FILL, MORE, kindOf, clipsOfKind, workOnFigure, envelopeOf, figurePoses } from './figure.js';
import { WORK_TURN, CALL_CLEAR, PLACES, moodOf, wanted, spotsOf, standable, clearWay, wayOf, onBerth, stridesOf, createPilots, aimAt, pilotOpens, takesAim, crewOf, ORIGINALS, SCALE, LINE, hullClear, clearanceOf, easeOf, HEAVY, PEOPLE, streamOf, natureOf, pickClip, greetStart, RATE, SALUTE_GAP, GREET_DELAY, GREET_APART } from './pilots.js';
import { solidOf, poseOf, refreshSolid, anyNear } from './solid.js';
import { planBowl, walkPlan, rectOf, paintedOf, paintedBy, PAINTED } from '../bowl.js';
import { SHIPS, buildShip } from '../ships/index.js';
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
// Each figure's rooms worked out to the end, as the page does a few poses a tick, so a pilot is out
// on the first tick that its ship's solid is made.
const ready = (...figures) => { for (const f of figures) while (workOnFigure(f, SCALE, 1000, ['ease', 'walk', 'idle'])); };
ready(figure, standin);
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
const inside = (b, x, z) => within(rectOf(b, paintedBy(b) - LINE + 1e-6), x, z);
// The same hull standing half a metre in from its footprint all round: a pilot standing easy on
// the ring half a metre out from the footprint reaches past a hull on the footprint's line itself.
const hullIn = (b) => {
  const r = rectOf(b, -0.5);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.half[0] * 2, 3, r.half[1] * 2), new THREE.MeshBasicMaterial());
  mesh.position.set(r.at[0], b.y + 1.5, r.at[1]);
  mesh.rotation.y = r.turn;
  return mesh;
};
const shipHull = hullIn(berth);
// Ticks the pilots, a sixtieth of a second each from s, until every one of them is out (a pilot with
// only strolling to do waits for the ways from its first spot to be worked out); gives the time.
const untilOut = (pilots, s = 0, most = 600) => {
  for (let i = 0; i < most && !(pilots.where().length && pilots.where().every((p) => p.copy.root.visible)); i += 1) pilots.tick(1 / 60, (s += 1 / 60));
  assert.ok(pilots.where().every((p) => p.copy.root.visible), 'out within ' + most + ' ticks');
  return s;
};                     // the test ship's hull, which the pilots' tests share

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

// 2026-12-31: the ring's places were chosen for standing alone. The Doctor stands easy on the ring half a
// metre from the TARDIS, whose walls fill its footprint, and his walk fits no nearer than 0.54 m: he had no
// way between two of his places and never strolled, while the astronaut, who does not fit standing there,
// was moved out to the line less LINE and did.
test('a place of the ring where the pilot can stand and its walk does not fit along the ring is moved out to the line less LINE, and stays where there is no place further out', () => {
  const f = berth.foot;
  const c = Math.cos(berth.yaw);
  const s = Math.sin(berth.yaw);
  const local = (x, z) => [(x - berth.x) * c - (z - berth.z) * s, (x - berth.x) * s + (z - berth.z) * c];
  // How far out from the footprint a place is, in its berth's own frame.
  const outBy = (x, z) => { const [lx, lz] = local(x, z); return Math.max(lx - f.maxX, f.minX - lx, lz - f.maxZ, f.minZ - lz); };
  const ring = PAINTED - LINE - 0.1;
  const out = PAINTED - LINE - 0.01;
  const at = (spot, far) => Math.abs(outBy(spot.x, spot.z) - far) < 1e-6;
  const round = (spots) => spots.filter((spot) => outBy(spot.x, spot.z) > 0);
  const under = (spots) => spots.filter((spot) => outBy(spot.x, spot.z) <= 0).map((spot) => [spot.x, spot.z]);
  const anywhere = () => true;
  const plain = spotsOf(walk, plan, berth, anywhere);
  assert.ok(round(plain).length >= 6 && round(plain).every((spot) => at(spot, ring)), 'with no walk asked about, every place round the footprint is on the ring');
  assert.deepEqual(spotsOf(walk, plan, berth, anywhere, () => true), plain, 'a walk that fits along the ring everywhere leaves every place where it was');
  // A walk that needs 5 cm more than the ring gives it.
  const asked = [];
  const wide = spotsOf(walk, plan, berth, anywhere, (x, z, heading) => { asked.push([x, z, heading]); return outBy(x, z) > ring + 0.05; });
  assert.equal(wide.length, plain.length, 'no place is lost');
  assert.deepEqual(under(wide), under(plain), 'the places under the footprint are as they were');
  const moved = round(wide).filter((spot) => at(spot, out));
  assert.ok(moved.length >= round(plain).length * 0.75, moved.length + ' of ' + round(plain).length + ' places moved out');
  for (const spot of round(wide)) {
    assert.ok(inside(berth, spot.x, spot.z), 'inside the box less LINE');
    if (at(spot, out)) continue;
    // One still on the ring: the place 9 cm further out is none (the fixtures before the nose).
    assert.ok(at(spot, ring), 'on the ring or moved out: ' + outBy(spot.x, spot.z));
    const [lx, lz] = local(spot.x, spot.z);
    const [ux, uz] = Math.abs(lz - (f.maxZ + ring)) < 1e-6 ? [0, 1] : Math.abs(lz - (f.minZ - ring)) < 1e-6 ? [0, -1] : lx < f.minX ? [-1, 0] : [1, 0];
    const further = onBerth(berth, lx + ux * (out - ring), lz + uz * (out - ring));
    assert.equal(standable(walk, plan, berth, further.x, further.z), false, 'no place further out');
  }
  // Its walk is asked about along the ring, both ways.
  const first = asked.slice(0, 2);
  assert.ok(Math.abs(Math.abs(Math.atan2(Math.sin(first[0][2] - first[1][2]), Math.cos(first[0][2] - first[1][2]))) - Math.PI) < 1e-9, 'asked both ways');
  // Nowhere to stand further out: every place stays on the ring.
  const near = (x, z) => outBy(x, z) < ring + 0.05;
  assert.deepEqual(spotsOf(walk, plan, berth, near, () => false), spotsOf(walk, plan, berth, near));
});

// The Doctor's case with the committed figures: the stand-in stands easy on the TARDIS's ring, and the
// generated pilot's walk fits nowhere along it, so a figure standing as the one and walking as the other has
// its places where the Doctor's were.
test('by the TARDIS, a pilot that stands easy on the ring and cannot walk along it has ways between its places once they are made for its walk', () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const solid = solidOf(hull, b.y);
  const pose = poseOf(hull);
  const clear = { place: clearanceOf(solid, pose, standin).place, stride: clearanceOf(solid, pose, figure).stride, walks: true };
  // The ways of each place to its nearest places past 1.2 m, as a pilot asks them, and the places a stroll can start from.
  const ways = (spots) => {
    const onward = (a) => spots.filter((o) => Math.hypot(o.x - a.x, o.z - a.z) > 1.2).sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z)).slice(0, 12);
    const open = new Map(spots.map((a) => [a, onward(a).filter((o) => wayOf(floor, bowl, b, a, o, clear))]));
    return { places: spots.length, ways: [...open.values()].reduce((n, list) => n + list.length, 0), starts: spots.filter((a) => open.get(a).some((o) => open.get(o).length)).length };
  };
  const standing = ways(spotsOf(floor, bowl, b, clear.place));
  const walking = ways(spotsOf(floor, bowl, b, clear.place, stridesOf(clear)));
  assert.equal(walking.places, standing.places);
  assert.ok(walking.starts >= 6 && walking.starts > standing.starts, 'places a stroll can start from: ' + walking.starts + ' made for its walk, ' + standing.starts + ' for standing alone');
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
  const ships = [{ key: 'm:kestrel', hull: shipHull }];
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(statuses)], berths: docked, flight: () => flight, walk, plan, droids: [], ships }), camera);
  const hull = rectOf(berth, 0.29);
  let fastest = 0;
  let walked = 0;
  const first = Math.round(untilOut(pilots) * 60);
  for (let i = first; i < 60 * 40; i += 1) {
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
  const pilots = createPilots(scene, cast, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
  let nearest = Infinity;
  let walked = 0;
  const first = Math.round(untilOut(pilots) * 60);
  for (let i = first; i < 60 * 60; i += 1) {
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
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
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
  const pilots = createPilots(scene, cast, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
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
  const pilots = createPilots(scene, cast, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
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
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['blocked'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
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
  const pilots = createPilots(scene, more, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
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
  const pilots = createPilots(scene, f, () => ({ spaces: [space(statuses)], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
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
  const pilots = createPilots(scene, f, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull: shipHull }] }), camera);
  const first = Math.round(untilOut(pilots) * 60);
  const [p] = pilots.where();
  p.spots = p.spots.filter((spot) => Math.hypot(spot.x - p.x, spot.z - p.z) < 0.01);   // only where it stands: no room
  assert.equal(p.spots.length, 1);
  const runs = [];
  for (let i = first + 1; i < first + 120 * 60; i += 1) {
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


// Every ship of the stable as the page stands it on a berth (fleet.js footOf and stand): built for
// real, its footprint measured from it at rest, the craft on an anchor at the berth.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };
const stable = (() => {
  let made = null;
  return () => {
    if (made) return made;
    const crafts = new Map();
    const footOf = (id) => {
      if (!crafts.has(id)) {
        const craft = buildShip(id);
        craft.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(craft);
        crafts.set(id, { craft, foot: { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, top: b.max.y, below: Math.max(0, -b.min.y), tail: -b.min.z } });
      }
      return crafts.get(id).foot;
    };
    const ids = SHIPS.map((ship) => ship.id);
    const bowl = planBowl([{ id: 'a', slot: 'near-left', ships: ids.slice(0, 8) }, { id: 'b', slot: 'near-right', ships: ids.slice(8, 16) }, { id: 'c', slot: 'far-left', ships: ids.slice(16, 24) }, { id: 'd', slot: 'far-right', ships: ids.slice(24) }], footOf);
    const ships = bowl.berths.map((b) => {
      const anchor = new THREE.Group();
      anchor.position.set(b.x, b.y, b.z);
      anchor.rotation.set(0, b.yaw, 0);
      const { craft } = crafts.get(b.id);
      anchor.add(craft);
      return { berth: b, hull: craft.userData.hull };
    });
    made = { bowl, floor: walkPlan(bowl), ships };
    return made;
  };
})();

// The figures that stand by each ship here: the astronaut by every one, and, where this checkout
// has the cast (it is kept out of git), each ship's own as well.
const CAST_FILE = new URL('./cast/cast.json', import.meta.url);
const castOf = await (async () => {
  if (!existsSync(CAST_FILE)) return new Map();
  const manifest = JSON.parse(readFileSync(CAST_FILE, 'utf8'));
  const files = new Map();
  const out = new Map();
  for (const [ship, names] of Object.entries(manifest)) {
    const figures = [];
    for (const name of [names].flat().slice(0, 2)) {
      if (!files.has(name)) files.set(name, await read(new URL(name, CAST_FILE)));
      figures.push(files.get(name));
    }
    out.set(ship, figures);
  }
  return out;
})();
const figuresBy = (id) => [figure, ...(castOf.get(id) ?? [])];

// The independent measure, as the page's rig takes it (w-clip.mjs): the hull's own triangles in
// the world, both faces, every part drawn below the hull; from the figure's upright axis a level
// line out to each of its posed vertices (a sample of them, not those the figure's room is read
// from); a line that strikes a triangle puts that much skin inside the hull. A strike lower than
// GROUND over the floor is the plate a hull stands on, which is no obstacle (solid.js).
const GROUND = 0.03;
const hullTriangles = (hull) => {
  hull.updateWorldMatrix(true, true);
  const tris = [];
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const visit = (object, shown) => {
    if (!shown) return;
    if (object.isMesh && !object.isSkinnedMesh && ![object.material].flat().every((mat) => mat.blending === THREE.AdditiveBlending)) {
      const g = object.geometry;
      const pos = g.attributes.position;
      const n = g.index ? g.index.count : pos.count;
      const copies = object.isInstancedMesh ? object.count : 1;
      for (let c = 0; c < copies; c += 1) {
        if (object.isInstancedMesh) object.getMatrixAt(c, m).premultiply(object.matrixWorld);
        else m.copy(object.matrixWorld);
        for (let i = 0; i < n - (n % 3); i += 1) {
          p.fromBufferAttribute(pos, g.index ? g.index.getX(i) : i).applyMatrix4(m);
          tris.push(p.x, p.y, p.z);
        }
      }
    }
    for (const child of object.children) visit(child, child.visible);
  };
  visit(hull, true);
  const T = Float64Array.from(tris);
  const count = T.length / 9;
  const box = new Float64Array(count * 6);           // each triangle's least and most x, y and z
  const cells = new Map();                           // the triangles by the quarter-metre boxes of the world they reach into
  for (let t = 0; t < count; t += 1) {
    for (let a = 0; a < 3; a += 1) {
      const v = [T[t * 9 + a], T[t * 9 + 3 + a], T[t * 9 + 6 + a]];
      box[t * 6 + a] = Math.min(...v);
      box[t * 6 + 3 + a] = Math.max(...v);
    }
    const [i0, j0, k0] = [0, 1, 2].map((a) => Math.floor(box[t * 6 + a] / SIDE));
    const [i1, j1, k1] = [0, 1, 2].map((a) => Math.floor(box[t * 6 + 3 + a] / SIDE));
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) for (let k = k0; k <= k1; k += 1) {
      const key = i + ',' + j + ',' + k;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(t);
    }
  }
  return { T, box, count, cells, stamp: new Uint32Array(count), mark: 0 };
};
const SIDE = 0.25;
// How deep the level line from (ax, ay, az) to (bx, ay, bz) goes past the first triangle it
// strikes, or 0.
const strikeDepth = (grid, ax, ay, az, bx, bz, floorY) => {
  if (ay - floorY < GROUND) return 0;
  const dx = bx - ax;
  const dz = bz - az;
  const far = Math.hypot(dx, dz);
  if (far < 1e-4) return 0;
  const [x0, x1, z0, z1] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(az, bz), Math.max(az, bz)];
  let best = Infinity;
  const { T, box, stamp } = grid;
  grid.mark += 1;
  const j = Math.floor(ay / SIDE);
  const near = [];
  for (let i = Math.floor(x0 / SIDE); i <= Math.floor(x1 / SIDE); i += 1) for (let k = Math.floor(z0 / SIDE); k <= Math.floor(z1 / SIDE); k += 1) {
    for (const t of grid.cells.get(i + ',' + j + ',' + k) ?? []) {
      if (stamp[t] === grid.mark) continue;
      stamp[t] = grid.mark;
      near.push(t);
    }
  }
  for (const t of near) {
    const b = t * 6;
    if (box[b + 1] > ay || box[b + 4] < ay || box[b] > x1 || box[b + 3] < x0 || box[b + 2] > z1 || box[b + 5] < z0) continue;
    const o = t * 9;
    const e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2];
    const e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
    const px = -dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det;
    const tx = ax - T[o], ty = ay - T[o + 1], tz = az - T[o + 2];
    const u = (tx * px + ty * py + tz * pz) * inv;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dz * qz) * inv;
    if (v < 0 || u + v > 1) continue;
    const s = (e2x * qx + e2y * qy + e2z * qz) * inv;
    if (s >= 0 && s <= 1) best = Math.min(best, s);
  }
  return best === Infinity ? 0 : far * (1 - best);
};
// A figure's clip posed at up to 16 times spread over it, a sample of its vertices in its own frame
// at the hall's scale, kept: [[x, y, z, ...] per pose].
const posedCache = new WeakMap();
const posed = (f, name) => {
  if (!posedCache.has(f.root)) posedCache.set(f.root, new Map());
  const kept = posedCache.get(f.root);
  const clip = f.clips.get(name);
  if (!kept.has(clip)) {
    const copy = copyOf(f);
    const mixer = new THREE.AnimationMixer(copy.root);
    mixer.clipAction(clip).play();
    const parts = [];
    copy.root.traverse((child) => child.isSkinnedMesh && parts.push(child));
    const total = parts.reduce((sum, mesh) => sum + mesh.geometry.attributes.position.count, 0);
    const step = Math.max(1, Math.round(total / 240));
    const v = new THREE.Vector3();
    const poses = [];
    const times = Math.min(16, Math.ceil(clip.duration / 0.1) + 1);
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
    kept.set(clip, poses);
  }
  return kept.get(clip);
};
// The deepest any pose of a clip puts skin inside the hull with the figure's axis at (x, z) on a
// floor floorY high, turned to heading.
const deepest = (grid, f, name, x, z, floorY, heading) => {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  let deep = 0;
  for (const pose of posed(f, name)) {
    for (let i = 0; i < pose.length; i += 3) {
      const [vx, vy, vz] = [pose[i], pose[i + 1], pose[i + 2]];
      deep = Math.max(deep, strikeDepth(grid, x, floorY + vy, z, x + vx * c + vz * s, z - vx * s + vz * c, floorY));
    }
  }
  return deep;
};

const ONCE = (name) => ['salute', 'greet', 'habit'].includes(kindOf(name));
const TURNS = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);

test('by every ship of the stable built for real, a pilot has three spots or more, and no clip the code lets it play at a spot or along a clear way puts skin inside its ship', { timeout: 600000 }, () => {
  const { bowl, floor, ships } = stable();
  const kept = {};
  const inside = [];
  const newly = { headed: 0, tight: 0 };             // how many clips fitted at a heading alone, and tight ways, it measured
  for (const { berth: b, hull } of ships) {
    const solid = solidOf(hull, b.y);
    const pose = poseOf(hull);
    const grid = hullTriangles(hull);
    for (const f of figuresBy(b.id)) {
      ready(f);
      const clear = clearanceOf(solid, pose, f);
      const spots = spotsOf(floor, bowl, b, clear.place);
      kept[b.id + (f === figure ? '' : ':own')] = spots.length;
      // The spots nearest the hull first (by the solid's own squares), and one more from the rest.
      const near = (spot) => {
        let best = Infinity;
        const at = new THREE.Vector3(spot.x, b.y, spot.z).applyMatrix4(pose.inverse);
        anyNear(solid, at.x, at.z, 3, (bits, far) => void (best = Math.min(best, far)));
        return best;
      };
      const ranked = spots.map((spot) => ({ spot, far: near(spot) })).sort((p, q) => p.far - q.far).map((item) => item.spot);
      const sample = [...ranked.slice(0, 3), ...(ranked.length > 3 ? [ranked[3 + (Math.floor(ranked.length / 2) % (ranked.length - 3))]] : [])];
      const say = (what, at, heading, deep) => inside.push(b.id + ' ' + (f === figure ? 'astronaut' : 'own') + ' ' + what + ' at ' + at.x.toFixed(2) + ',' + at.z.toFixed(2) + ' heading ' + heading.toFixed(2) + ' ' + deep.toFixed(3) + ' m');
      for (const spot of sample) {
        for (const name of f.clips.keys()) {
          if (name === 'walk') continue;
          if (ONCE(name)) {
            for (const heading of TURNS) {
              if (!clear.once(name, spot.x, spot.z, heading)) continue;
              for (const turn of [heading - 0.15, heading, heading + 0.15]) {
                const deep = deepest(grid, f, name, spot.x, spot.z, b.y, turn);
                if (deep > 0) say(name, spot, turn, deep);
              }
            }
          } else if (name === easeOf(f) || clear.loops(name, spot.x, spot.z)) {
            for (const heading of TURNS.filter((_, i) => i % 2 === 0)) {
              const deep = deepest(grid, f, name, spot.x, spot.z, b.y, heading);
              if (deep > 0) say(name, spot, heading, deep);
            }
          } else {
            // A looping clip that fits only at the heading the pilot is settled to, SETTLE either side.
            const settles = [Math.atan2(spot.look.x - spot.x, spot.look.z - spot.z), ...TURNS];
            for (const heading of settles) {
              if (!clear.loopsAt(name, spot.x, spot.z, heading)) continue;
              newly.headed += 1;
              for (const turn of [heading - 0.15, heading, heading + 0.15]) {
                const deep = deepest(grid, f, name, spot.x, spot.z, b.y, turn);
                if (deep > 0) say(name + ' (by heading)', spot, turn, deep);
              }
            }
          }
        }
        // Its ways from there to its two nearest spots, when clear: walked every 10 cm, turned along
        // the way and a quarter radian either side, or, on a tight way, a tenth of a radian.
        const nearest = [...spots].filter((s) => s !== spot).sort((p, q) => Math.hypot(p.x - spot.x, p.z - spot.z) - Math.hypot(q.x - spot.x, q.z - spot.z)).slice(0, 2);
        for (const to of nearest) {
          const kind = to === spot ? false : wayOf(floor, bowl, b, spot, to, clear);
          if (!kind) continue;
          const sway = kind === 'tight' ? 0.1 : 0.25;
          if (kind === 'tight') newly.tight += 1;
          const far = Math.hypot(to.x - spot.x, to.z - spot.z);
          const way = Math.atan2(to.x - spot.x, to.z - spot.z);
          const steps = Math.ceil(far / 0.1);
          for (let k = 0; k <= steps; k += 1) {
            const at = { x: spot.x + ((to.x - spot.x) * k) / steps, z: spot.z + ((to.z - spot.z) * k) / steps };
            for (const heading of [way - sway, way, way + sway]) {
              const deep = deepest(grid, f, 'walk', at.x, at.z, b.y, heading);
              if (deep > 0) say(kind === 'tight' ? 'walk (tight)' : 'walk', at, heading, deep);
            }
          }
        }
      }
    }
  }
  assert.deepEqual(inside.slice(0, 12), [], inside.length + ' clips put skin inside a ship');
  assert.ok(newly.headed > 0 && newly.tight > 0, 'it measured clips fitted at a heading alone and tight ways: ' + JSON.stringify(newly));
  const few = Object.entries(kept).filter(([, n]) => n < 3);
  assert.deepEqual(few, [], 'ships with fewer than three spots: ' + JSON.stringify(kept));
});

test("a ship's solid marks every square of the floor its hull touches, with the slabs it rises through, and no other", () => {
  const hull = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.5), new THREE.MeshBasicMaterial());
  box.position.set(2.05, 1.1, -0.5);                 // x 1.55 to 2.55, y 0.6 to 1.6, z -0.75 to -0.25
  hull.add(box);
  const plate = new THREE.Mesh(new THREE.BoxGeometry(4, 0.02, 4), new THREE.MeshBasicMaterial());
  plate.position.y = 0.01;                          // the plate a hull stands on, under GROUND
  hull.add(plate);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ blending: THREE.AdditiveBlending }));
  glow.position.set(-3, 1, 0);
  hull.add(glow);
  const solid = solidOf(hull, 0);
  const marked = [];
  for (let i = 0; i < solid.nx; i += 1) for (let k = 0; k < solid.nz; k += 1) if (solid.mask[i * solid.nz + k]) marked.push([i + solid.ox, k + solid.oz, solid.mask[i * solid.nz + k]]);
  const xs = new Set(marked.map(([i]) => i));
  const zs = new Set(marked.map(([, k]) => k));
  assert.deepEqual([Math.min(...xs), Math.max(...xs)], [15, 25], 'x from 1.5 to 2.6: the squares the faces at 1.55 and 2.55 stand in');
  assert.deepEqual([Math.min(...zs), Math.max(...zs)], [-8, -3], 'z from -0.8 to -0.2');
  assert.equal(marked.length, 11 * 6, 'every square under the box, and no other: not the plate, not the glow');
  // Its sides stand from 0.6 to 1.6 m, slabs 2 (0.5 to 0.75) to 6 (1.5 to 1.75); within them the
  // squares hold its bottom and top alone: a solid is the hull's skin.
  for (const [i, k, bits] of marked) {
    const side = i === 15 || i === 25 || k === -8 || k === -3;
    assert.equal(bits, side ? 0b1111100 : 0b1000100, i + ',' + k + ' ' + bits.toString(2));
  }
});

test("a pilot made before its ship is listed has no spots and is not shown, and has spots, none where the hull is, once it is", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const hull = hullIn(berth);
  let ships = [];
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships }), camera);
  for (let i = 0; i < 60; i += 1) pilots.tick(1 / 60, i / 60);
  let [p] = pilots.report().pilots;
  assert.equal(p.spots, 0, 'no spots with no hull to keep off');
  assert.equal(p.shown, false);
  assert.equal(pilots.bodies().length, 0, 'and it takes no floor');
  ships = [{ key: 'm:kestrel', hull }];
  for (let i = 60; i < 60 * 6; i += 1) pilots.tick(1 / 60, i / 60);
  [p] = pilots.report().pilots;
  assert.ok(p.shown && p.spots >= 6, JSON.stringify(p));
  const fresh = hullClear(hull, berth.y, figure);
  for (const spot of pilots.where()[0].spots) assert.ok(fresh(spot.x, spot.z), 'a spot where the hull is: ' + spot.x + ',' + spot.z);
  assert.ok(fresh(p.x, p.z), 'it stands clear of the hull');
});

test("a hull hidden (as while the owner sits inside it) gives its pilot the same spots as shown, a bare mesh or a ship's own group", () => {
  const { bowl, floor, ships } = stable();
  const spotsWith = (b, hull) => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 2.3, 400);
    const key = 'a:' + b.id;
    const pilots = createPilots(scene, figure, () => ({ spaces: [{ berth: key, workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: b.id, berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key, hull }] }), camera);
    for (let i = 0; i < 600 && !pilots.where()[0]?.spots.length; i += 1) pilots.tick(1 / 60, i / 60);
    return pilots.where()[0].spots.map((spot) => [spot.x, spot.z]);
  };
  const mule = ships.find((ship) => ship.berth.id === 'mule');
  const shown = spotsWith(mule.berth, mule.hull);
  mule.hull.visible = false;
  const hidden = spotsWith(mule.berth, mule.hull);
  mule.hull.visible = true;
  assert.ok(shown.length >= 3);
  assert.deepEqual(hidden, shown);
  const box = hullIn(berth);
  const a = spotsWith({ ...berth, id: 'kestrel' }, box);
  box.visible = false;
  assert.deepEqual(spotsWith({ ...berth, id: 'kestrel' }, box), a);
});

test('every ship of the stable has its places made a share a tick, never more than PLACES candidates a tick over all pilots, and they are what spotsOf gives', { timeout: 600000 }, () => {
  const { bowl, floor, ships } = stable();
  const astronaut = { ...figure, cast: new Map(ships.map(({ berth: b }) => [b.id, [figure]])) };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(new THREE.Scene(), astronaut, () => ({ spaces: ships.map(({ berth: b }) => ({ berth: 'a:' + b.id, workspaces: [{ agents: [{ status: 'idle' }] }] })), berths: ships.map(({ berth: b }) => ({ machine: 'a', id: b.id, berth: b, still: true })), flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: ships.map(({ berth: b, hull }) => ({ key: 'a:' + b.id, hull })) }), camera);
  const made = () => pilots.where().length === ships.length && pilots.where().every((p) => p.spots.length && !p.making);
  let ticks = 0;
  for (; ticks < 20000 && !made(); ticks += 1) pilots.tick(1 / 60, ticks / 60);
  assert.ok(made(), 'every pilot has its places after ' + ticks + ' ticks');
  const { spotsAsked, spotsMade } = pilots.report().costs;
  assert.equal(spotsAsked, PLACES, 'the most candidates one tick asked');
  assert.equal(spotsMade, ships.length);
  for (const { berth: b, hull } of ships) {
    const p = pilots.where().find((q) => q.ship === 'a:' + b.id);
    const clear = clearanceOf(solidOf(hull, b.y), poseOf(hull), figure);
    const want = spotsOf(floor, bowl, b, clear.place, stridesOf(clear));
    assert.deepEqual(p.spots.map((spot) => [spot.x, spot.z, spot.rank]), want.map((spot) => [spot.x, spot.z, spot.rank]), b.id);
  }
});

test('a hull that moves after its pilot\'s spots are worked out has them worked out again, and the pilot moved off it', () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const hull = hullIn(berth);
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull }] }), camera);
  for (let i = 0; i < 60; i += 1) pilots.tick(1 / 60, i / 60);
  const before = pilots.where()[0].spots.map((spot) => spot.x + ',' + spot.z);
  // The ship settled 2 m to its pilot's side, the berth where it was.
  const p0 = pilots.where()[0];
  const side = Math.sign(p0.x - hull.position.x) || 1;
  hull.position.x += 2 * side;
  for (let i = 60; i < 60 * 4; i += 1) pilots.tick(1 / 60, i / 60);
  const [p] = pilots.where();
  const after = p.spots.map((spot) => spot.x + ',' + spot.z);
  assert.notDeepEqual(after, before, 'worked out again');
  const fresh = hullClear(hull, berth.y, figure);
  for (const spot of p.spots) assert.ok(fresh(spot.x, spot.z), 'a spot where the moved hull is');
  assert.ok(before.some((at) => !after.includes(at)), 'spots the moved hull covers are gone');
  assert.ok(fresh(p.x, p.z), 'the pilot stands clear of where the hull is now: ' + p.x + ',' + p.z);
});

// A hull with a part that comes after its solid is made: the test ship's hull and a slab of a ramp,
// over a spot.
const withPart = (at, shown) => {
  const hull = new THREE.Group();
  hull.add(hullIn(berth));
  const part = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 1.2), new THREE.MeshBasicMaterial());
  part.position.set(at.x, berth.y + 0.6, at.z);
  part.visible = shown;
  hull.add(part);
  return { hull, part };
};
const pilotBy = (hull) => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  return createPilots(scene, figure, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull }] }), camera);
};
// Whether a spot stands under the part over at, or within 0.3 m of it (nothing of a hull may stand over a place that near).
const near = (spots, at) => spots.some((spot) => Math.max(Math.abs(spot.x - at.x), Math.abs(spot.z - at.z)) < 0.6 + 0.3);

test("a part of the ship shown after its solid is made blocks the spots it covers, and they stay blocked when it is hidden again", () => {
  const first = pilotBy(hullIn(berth));
  for (let i = 0; i < 600 && !first.where()[0]?.spots.length; i += 1) first.tick(1 / 60, i / 60);
  const spot = first.where()[0].spots[3];
  const { hull, part } = withPart(spot, false);
  const pilots = pilotBy(hull);
  for (let i = 0; i < 30; i += 1) pilots.tick(1 / 60, i / 60);
  assert.ok(near(pilots.where()[0].spots, spot), 'the place is a spot while the part is hidden');
  part.visible = true;
  for (let i = 30; i < 90; i += 1) pilots.tick(1 / 60, i / 60);
  const [p] = pilots.where();
  assert.ok(!near(p.spots, spot), 'no spot within reach of the part once it is shown');
  const fresh = hullClear(hull, berth.y, figure);
  for (const s of p.spots) assert.ok(fresh(s.x, s.z));
  assert.ok(fresh(p.x, p.z), 'the pilot does not stand under it');
  part.visible = false;
  for (let i = 90; i < 150; i += 1) pilots.tick(1 / 60, i / 60);
  assert.ok(!near(pilots.where()[0].spots, spot), 'the solid only ever grows: hidden again, the part still blocks');
});

test("a part of the ship moved onto a spot after its solid is made blocks it", () => {
  const first = pilotBy(hullIn(berth));
  for (let i = 0; i < 600 && !first.where()[0]?.spots.length; i += 1) first.tick(1 / 60, i / 60);
  const spots = first.where()[0].spots;
  const spot = spots[spots.length - 1];
  const { hull, part } = withPart({ x: spot.x, z: spot.z + 40 }, true);
  const pilots = pilotBy(hull);
  for (let i = 0; i < 30; i += 1) pilots.tick(1 / 60, i / 60);
  assert.ok(near(pilots.where()[0].spots, spot));
  part.position.z -= 40;
  for (let i = 30; i < 90; i += 1) pilots.tick(1 / 60, i / 60);
  assert.ok(!near(pilots.where()[0].spots, spot), 'the part moved onto the spot blocks it');
});

// A pilot out by the test ship, standing for good at where it stands, and the part, hidden: shown at
// the place given (where), so its ship's solid changes under the pilot.
const outBy = () => {
  const { hull, part } = withPart({ x: 0, z: 0 }, false);
  const pilots = pilotBy(hull);
  let s = untilOut(pilots);
  for (let i = 0; i < 600 && pilots.where()[0].state === 'walk'; i += 1) pilots.tick(1 / 60, (s += 1 / 60));
  const [p] = pilots.where();
  Object.assign(p, { state: 'idle', until: s + 1000 });
  return { hull, part, pilots, p, s };
};
// Ticks until the pilot's places are made again after its ship's part is shown at where, and on
// till they are made; gives what it was on each tick meanwhile, and the time.
const remade = ({ part, pilots, p, s }, where) => {
  part.position.set(where.x, berth.y + 0.6, where.z);
  part.visible = true;
  const seen = [];
  for (let i = 0; i < 600 && !(seen.length && !p.making); i += 1) {
    pilots.tick(1 / 60, (s += 1 / 60));
    if (p.making || seen.length) seen.push({ making: !!p.making, spots: p.spots.length, shown: p.copy.root.visible, x: p.x, z: p.z, state: p.state });
  }
  assert.ok(seen.length && !p.making, 'its places were made again');
  return { seen, s };
};

test("a pilot already out whose ship's solid changes stands on, shown, while its place still fits, and has fresh places once they are made", () => {
  const out = outBy();
  const { hull, pilots, p } = out;
  const at = { x: p.x, z: p.z };
  const far = [...p.spots].sort((u, w) => Math.hypot(w.x - at.x, w.z - at.z) - Math.hypot(u.x - at.x, u.z - at.z))[0];
  const { seen, s } = remade(out, far);
  const during = seen.filter((tick) => tick.making);
  assert.ok(during.length >= 2, 'made a share a tick, over ' + during.length + ' ticks');
  for (const tick of during) {
    assert.equal(tick.spots, 0, 'no old spot is used once its key has changed');
    assert.ok(tick.shown, 'shown while its place fits');
    assert.ok(tick.x === at.x && tick.z === at.z && tick.state !== 'walk', 'standing on where it stood: ' + JSON.stringify(tick));
  }
  const last = seen[seen.length - 1];
  assert.ok(last.shown && last.spots > 0);
  const fresh = hullClear(hull, berth.y, figure);
  for (const spot of p.spots) assert.ok(fresh(spot.x, spot.z), 'a spot where the part is: ' + spot.x + ',' + spot.z);
  assert.ok(!near(p.spots, far), 'no spot within reach of the part');
  assert.ok(fresh(p.x, p.z));
  pilots.tick(1 / 60, s + 1 / 60);
  assert.ok(p.copy.root.visible && Math.hypot(p.x - at.x, p.z - at.z) < 1e-9, 'and it stays where it stood');
});

test("a pilot already out whose place no longer fits its ship's changed solid is not shown till its places are made, then put at the nearest", () => {
  const out = outBy();
  const { hull, p } = out;
  const at = { x: p.x, z: p.z };
  const { seen, s } = remade(out, at);
  const during = seen.filter((tick) => tick.making);
  assert.ok(during.length >= 2, 'made a share a tick, over ' + during.length + ' ticks');
  for (const tick of during) assert.ok(!tick.shown && tick.spots === 0, 'not shown where it no longer fits: ' + JSON.stringify(tick));
  // Shown again the tick after its places are made, at the nearest of them.
  out.pilots.tick(1 / 60, s + 1 / 60);
  const nearest = [...p.spots].sort((u, w) => Math.hypot(u.x - at.x, u.z - at.z) - Math.hypot(w.x - at.x, w.z - at.z))[0];
  assert.ok(p.copy.root.visible, 'shown again');
  assert.ok(Math.hypot(p.x - nearest.x, p.z - nearest.z) < 1e-9, 'at the nearest spot: ' + p.x + ',' + p.z);
  const fresh = hullClear(hull, berth.y, figure);
  assert.ok(!fresh(at.x, at.z), 'where it stood is no place now');
  assert.ok(fresh(p.x, p.z));
});

test("a figure's room is worked out for standing easy, walking and idling alone when asked for only those, and its other clips after", () => {
  const f = { ...figure, clips: new Map([...figure.clips].map(([name, clip]) => { const again = clip.clone(); again.name = name; return [name, again]; })) };
  while (workOnFigure(f, SCALE, 50, ['ease', 'walk', 'idle'], { only: true }));
  for (const name of ['ease', 'walk', 'idle']) assert.ok(envelopeOf(f, name, SCALE), name);
  for (const name of f.clips.keys()) if (!['ease', 'walk', 'idle'].includes(name)) assert.equal(envelopeOf(f, name, SCALE), null, name);
  while (workOnFigure(f, SCALE, 50, ['ease', 'walk', 'idle']));
  for (const name of f.clips.keys()) assert.ok(envelopeOf(f, name, SCALE), name);
});

// The test ship's hull with a post standing d metres from the first of its pilot's spots, at a
// bearing turned from where the pilot looks there; and that spot.
const withPost = (turn, d) => {
  const plain = new THREE.Group();
  plain.add(hullIn(berth));
  const spot = spotsOf(walk, plan, berth, clearanceOf(solidOf(plain, berth.y), poseOf(plain), figure).place)[0];
  const look = Math.atan2(spot.look.x - spot.x, spot.look.z - spot.z);
  const hull = new THREE.Group();
  hull.add(hullIn(berth));
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3, 0.1), new THREE.MeshBasicMaterial());
  post.position.set(spot.x + Math.sin(look + turn) * d, berth.y + 1.5, spot.z + Math.cos(look + turn) * d);
  hull.add(post);
  return { hull, spot, look };
};
const LOOPING = ['idle', 'idle-2', 'idle-3', 'look'];

test('a way clear only for a walk fitted a tenth of a radian either side is walked squared up to it, by the TARDIS too', () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const clear = clearanceOf(solidOf(hull, b.y), poseOf(hull), figure);
  const spots = spotsOf(floor, bowl, b, clear.place, stridesOf(clear));
  const kinds = spots.flatMap((a) => spots.filter((s) => s !== a).map((s) => wayOf(floor, bowl, b, a, s, clear)));
  assert.ok(kinds.filter((k) => k === 'tight').length >= 20, 'tight ways at the TARDIS: ' + kinds.filter((k) => k === 'tight').length + ', clear ' + kinds.filter((k) => k === true).length + ' of ' + kinds.length);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const astronaut = { ...figure, cast: new Map([['tardis', [figure]]]) };   // the TARDIS is a guest ship: the astronaut by it as its cast
  const pilots = createPilots(scene, astronaut, () => ({ spaces: [{ berth: 'a:tardis', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:tardis', hull }] }), camera);
  // Two spots a tight way apart, both ways, and the pilot left only those: it strolls between them.
  const [a, to] = spots.flatMap((p) => spots.filter((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) > 1.3 && wayOf(floor, bowl, b, p, q, clear) === 'tight' && wayOf(floor, bowl, b, q, p, clear) === 'tight').map((q) => [p, q]))[0];
  let start = 0;
  for (; start < 600 && !pilots.where()[0]?.spots.length; start += 1) pilots.tick(1 / 60, start / 60);
  const p0 = pilots.where()[0];
  assert.equal(p0.spots.length, spots.length);
  p0.spots = p0.spots.filter((s) => [a, to].some((t) => Math.hypot(s.x - t.x, s.z - t.z) < 1e-6));
  Object.assign(p0, { x: a.x, z: a.z, state: 'idle', until: 0 });
  let tight = 0;
  let worst = 0;
  let was = null;
  for (let i = start; i < start + 60 * 120; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const p = pilots.where()[0];
    assert.ok(p, 'the TARDIS has its pilot');
    if (!p.copy.root.visible) continue;
    const moved = was && Math.hypot(p.x - was.x, p.z - was.z) > 1e-6;
    if (moved && p.tight) {
      const way = Math.atan2(p.goal.x - was.x, p.goal.z - was.z);
      const off = Math.abs(Math.atan2(Math.sin(way - p.heading), Math.cos(way - p.heading)));
      if (!was.moving) {
        tight += 1;
        assert.ok(off <= 0.08 + 1e-6, 'its first step on a tight way ' + off.toFixed(3) + ' rad off it');
      }
      worst = Math.max(worst, off);
    }
    was = { x: p.x, z: p.z, moving: moved };
  }
  const p = pilots.where()[0];
  assert.ok(tight >= 1, 'it walked no tight way in two minutes: ' + JSON.stringify({ shown: p.copy.root.visible, spots: p.spots.length, state: p.state, x: p.x, z: p.z, ways: [...(p.clear?.ways ?? [])].map(([, v]) => v) }));
  assert.ok(worst <= 0.1 + 1e-6, 'it kept to the way: ' + worst.toFixed(3) + ' rad off');
});

test('a looping clip that fits only at the heading the pilot is settled to is let go to standing easy, with no turn till it has faded, the moment the pilot turns away', () => {
  const { hull, spot } = withPost(Math.PI / 6, 0.75);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull }] }), camera);
  let s = untilOut(pilots, 0);
  const [p] = pilots.where();
  assert.ok(p.placed);
  // Put at the spot by the post, the only one it has: where a pilot is first put is chosen by its
  // ways, so the test puts it there itself.
  const here = p.spots.find((s) => Math.hypot(s.x - spot.x, s.z - spot.z) < 1e-6);
  assert.ok(here, 'the spot by the post is a spot');
  p.spots = [here];                                 // no room to stroll
  Object.assign(p, { x: here.x, z: here.z, heading: Math.atan2(here.look.x - here.x, here.look.z - here.z), state: 'idle', until: 0 });
  assert.deepEqual(LOOPING.filter((name) => p.clear.loops(name, p.x, p.z)), [], 'nothing loops there at every heading');
  let headed = null;
  for (let i = 0; i < 60 * 60 && !headed; i += 1) {
    pilots.tick(1 / 60, (s += 1 / 60));
    if (LOOPING.includes(p.copy.playing())) headed = p.copy.playing();
  }
  assert.ok(headed, 'it plays a loop that fits at its heading');
  const h0 = p.heading;
  camera.position.set(p.x - Math.sin(h0) * 6, 2.3 + p.y, p.z - Math.cos(h0) * 6);   // the owner behind it
  pilots.tick(1 / 60, (s += 1 / 60));
  assert.equal(p.copy.playing(), 'ease', 'let go at once');
  let faded = false;
  for (let i = 0; i < 120; i += 1) {
    const weight = p.copy.actions.get(headed).getEffectiveWeight();
    if (p.copy.actions.get(headed).enabled && p.copy.actions.get(headed).isRunning() && weight > 1e-3) assert.ok(Math.abs(p.heading - h0) < 1e-9, 'it turned while ' + headed + ' still showed, weight ' + weight);
    else faded = true;
    pilots.tick(1 / 60, (s += 1 / 60));
  }
  assert.ok(faded && Math.abs(Math.atan2(Math.sin(p.heading - h0), Math.cos(p.heading - h0))) > 1, 'then it turned to the owner');
});

test('a pilot works at the first spot, in their order, where one of its idles or looks fits, not where it could only stand easy', () => {
  const { hull, spot, look } = withPost((10 * Math.PI) / 6, 0.75);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(['working'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull }] }), camera);
  const out = Math.round(untilOut(pilots) * 60);
  const [p] = pilots.where();
  const first = p.spots[0];
  assert.ok(Math.hypot(first.x - spot.x, first.z - spot.z) < 1e-6, 'the nose spot is still a spot');
  assert.deepEqual(LOOPING.filter((name) => p.clear.loops(name, first.x, first.z) || p.clear.loopsAt(name, first.x, first.z, look)), [], 'where nothing but standing easy fits');
  const work = p.spots.find((s) => s.work);
  assert.notEqual(work, first);
  assert.ok(LOOPING.some((name) => p.clear.loops(name, work.x, work.z) || p.clear.loopsAt(name, work.x, work.z, Math.atan2(work.look.x - work.x, work.look.z - work.z))), 'a loop fits where it works');
  assert.ok(Math.hypot(p.x - work.x, p.z - work.z) < 1e-6, 'and it starts there');
  const played = new Set();
  for (let i = out + 1; i < 60 * 30; i += 1) {
    pilots.tick(1 / 60, i / 60);
    played.add(p.copy.playing());
  }
  assert.ok([...played].some((name) => LOOPING.includes(name)), 'it works in more than ease: ' + [...played].join());
});

test('a pilot with only strolling to do is put out where it has a way to another spot, so the TARDIS\'s pilot walks, and its posed skin never enters the hull', () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const grid = hullTriangles(hull);
  const astronaut = { ...figure, cast: new Map([['tardis', [figure]]]) };   // the TARDIS is a guest ship: the astronaut by it as its cast
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(scene, astronaut, () => ({ spaces: [{ berth: 'a:tardis', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:tardis', hull }] }), camera);
  const v = new THREE.Vector3();
  let walked = 0;
  let deep = 0;
  let worst = null;
  let was = null;
  let shown = 0;
  for (let i = 0; i < 60 * 120; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const p = pilots.where()[0];
    if (!p?.copy.root.visible) continue;
    shown += 1;
    if (was && p.state === 'walk' && Math.hypot(p.x - was.x, p.z - was.z) > 1e-6 && !was.walking) walked += 1;
    was = { x: p.x, z: p.z, walking: p.state === 'walk' && was && Math.hypot(p.x - was.x, p.z - was.z) > 1e-6 };
    if (i % 6) continue;
    p.copy.root.updateMatrixWorld(true);
    p.copy.root.traverse((mesh) => {
      if (!mesh.isSkinnedMesh) return;
      const count = mesh.geometry.attributes.position.count;
      for (let k = 0; k < count; k += Math.max(1, Math.round(count / 240))) {
        mesh.getVertexPosition(k, v).applyMatrix4(mesh.matrixWorld);
        const d = strikeDepth(grid, p.x, v.y, p.z, v.x, v.z, b.y);
        if (d > deep) {
          deep = d;
          worst = { t: i / 60, clip: p.copy.playing(), state: p.state, x: p.x, z: p.z, heading: p.heading };
        }
      }
    });
  }
  assert.ok(shown > 0, 'the TARDIS has its pilot out');
  assert.ok(walked >= 1, 'it walked ' + walked + ' times in two minutes');
  assert.equal(deep, 0, 'skin ' + deep.toFixed(3) + ' m inside the TARDIS: ' + JSON.stringify(worst));
});

test('a strolling pilot whose tries anywhere find no way tries its nearest spots before it idles on, so it walks where the only way open is a short one', () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'falcon');
  const cast = { ...figure, cast: new Map([['falcon', [figure]]]) };   // the Falcon is a guest ship: the astronaut by it as its cast
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(scene, cast, () => ({ spaces: [{ berth: 'a:falcon', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'falcon', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:falcon', hull }] }), camera);
  let s = 0;
  for (; s < 20 && !pilots.where()[0]?.copy.root.visible; s += 1 / 60) pilots.tick(1 / 60, s);
  const [p] = pilots.where();
  const here = p.spots.find((spot) => Math.hypot(spot.x - p.x, spot.z - p.z) < 1e-6);
  // Left only its own spot, the nearest it has a way to, and two hundred it has none to, as the
  // Falcon's second pilot was: its twelve tries among them find none.
  const by = (spot) => Math.hypot(spot.x - here.x, spot.z - here.z);
  const open = p.spots.filter((spot) => by(spot) > 1.2).sort((u, w) => by(u) - by(w)).find((spot) => wayOf(floor, bowl, b, here, spot, p.clear));
  const shut = p.spots.filter((spot) => spot !== here && spot !== open && by(spot) > 1.2 && !wayOf(floor, bowl, b, here, spot, p.clear)).slice(0, 200);
  assert.ok(open && shut.length >= 150, 'a short way open and many shut: ' + shut.length);
  p.spots = [here, ...shut.slice(0, 100), open, ...shut.slice(100)];
  // Its first look for a spot two seconds on: the ways are worked out a share a tick meanwhile.
  Object.assign(p, { state: 'idle', until: s + 2 });
  for (let i = 0; i < 60 * 2 + 30; i += 1) pilots.tick(1 / 60, (s += 1 / 60));
  assert.equal(p.state, 'walk', 'it walks at its first look for a spot');
  assert.equal(p.goal, open);
});

test('a strolling pilot never walks to a spot it could not walk on from, so it is not left standing there for good', () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const clear = clearanceOf(solidOf(hull, b.y), poseOf(hull), figure);
  const spots = spotsOf(floor, bowl, b, clear.place);
  // A way that is clear one way only: the walk reaches further ahead than behind.
  const pair = spots.flatMap((a) => spots.filter((d) => d !== a && Math.hypot(d.x - a.x, d.z - a.z) > 1.2 && wayOf(floor, bowl, b, a, d, clear) && !wayOf(floor, bowl, b, d, a, clear)).map((d) => [a, d]))[0];
  assert.ok(pair, 'the TARDIS has a way clear one way only');
  const [a, d] = pair;
  const astronaut = { ...figure, cast: new Map([['tardis', [figure]]]) };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(scene, astronaut, () => ({ spaces: [{ berth: 'a:tardis', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:tardis', hull }] }), camera);
  let s = 0;
  for (; s < 20 && !pilots.where()[0]?.copy.root.visible; s += 1 / 60) pilots.tick(1 / 60, s);
  const [p] = pilots.where();
  const same = (u, w) => Math.hypot(u.x - w.x, u.z - w.z) < 1e-6;
  p.spots = p.spots.filter((spot) => same(spot, a) || same(spot, d));
  for (const spot of p.spots) delete spot.onward;       // which were near it before the others went
  Object.assign(p, { x: a.x, z: a.z, state: 'idle', until: s + 0.05 });
  for (let i = 0; i < 60 * 60; i += 1) {
    pilots.tick(1 / 60, (s += 1 / 60));
    assert.notEqual(p.state, 'walk', 'it set off for a spot with no way on at ' + s.toFixed(1) + ' s');
  }
});

test("what a pilot knows after so many ticks, and where it is first put, does not hang on how fast the machine is", () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const astronaut = { ...figure, cast: new Map([['tardis', [figure]]]) };
  const out = (jump) => {
    const real = performance.now;
    let t = 0;
    if (jump) performance.now = () => (t += jump);   // a loaded machine: every read of the clock much later than the last
    try {
      const camera = new THREE.PerspectiveCamera();
      camera.position.set(0, 2.3, 400);
      const pilots = createPilots(new THREE.Scene(), astronaut, () => ({ spaces: [{ berth: 'a:tardis', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:tardis', hull }] }), camera);
      const seen = [];
      for (let i = 0; i < 60 * 10; i += 1) {
        pilots.tick(1 / 60, i / 60);
        const p = pilots.where()[0];
        seen.push(p.copy.root.visible ? [p.x.toFixed(4), p.z.toFixed(4), p.state, p.copy.playing()].join() : 'hidden');
      }
      return seen;
    } finally {
      performance.now = real;
    }
  };
  const quick = out(0);
  assert.ok(quick.some((row) => row !== 'hidden'), 'it comes out');
  assert.deepEqual(out(50), quick);
});

test("the TARDIS's own pilot (the astronaut in a checkout without the cast), free, walks again and again by its ship, and its posed skin never enters the hull", () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const grid = hullTriangles(hull);
  const own = castOf.get('tardis')?.[0] ?? figure;
  ready(own);
  const cast = { ...figure, cast: new Map([['tardis', [own]]]) };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(new THREE.Scene(), cast, () => ({ spaces: [{ berth: 'a:tardis', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:tardis', hull }] }), camera);
  const v = new THREE.Vector3();
  let walks = 0;
  let deep = 0;
  let worst = null;
  let was = null;
  for (let i = 0; i < 60 * 300; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const p = pilots.where()[0];
    if (!p.copy.root.visible) continue;
    const moving = !!was && Math.hypot(p.x - was.x, p.z - was.z) > 1e-6;
    if (moving && !was.moving) walks += 1;
    was = { x: p.x, z: p.z, moving };
    if (i % 12) continue;
    p.copy.root.updateMatrixWorld(true);
    p.copy.root.traverse((mesh) => {
      if (!mesh.isSkinnedMesh) return;
      const count = mesh.geometry.attributes.position.count;
      for (let k = 0; k < count; k += Math.max(1, Math.round(count / 200))) {
        mesh.getVertexPosition(k, v).applyMatrix4(mesh.matrixWorld);
        const d = strikeDepth(grid, p.x, v.y, p.z, v.x, v.z, b.y);
        if (d > deep) [deep, worst] = [d, { t: i / 60, clip: p.copy.playing(), state: p.state, x: p.x, z: p.z }];
      }
    });
  }
  assert.ok(walks >= 2, 'it walked ' + walks + ' times in five minutes');
  assert.equal(deep, 0, 'skin ' + deep.toFixed(3) + ' m inside the TARDIS: ' + JSON.stringify(worst));
});

// 2026-12-31: the TARDIS's box left 5 cm too little beside its walls for a walk, and the ring had a place at
// two of its corners only, so its pilot kept to one side of it.
test("the TARDIS's own pilot gets round its corners: in five minutes it has stood on three sides of it", () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const own = castOf.get('tardis')?.[0] ?? figure;
  ready(own);
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(new THREE.Scene(), { ...figure, cast: new Map([['tardis', [own]]]) }, () => ({ spaces: [{ berth: 'a:tardis', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:tardis', hull }] }), camera);
  const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
  const sides = new Set();
  for (let i = 0; i < 60 * 300; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const p = pilots.where()[0];
    if (!p.copy.root.visible) continue;
    const [lx, lz] = [(p.x - b.x) * c - (p.z - b.z) * s, (p.x - b.x) * s + (p.z - b.z) * c];
    sides.add(Math.abs(lx) > Math.abs(lz) ? (lx > 0 ? 'right' : 'left') : lz > 0 ? 'front' : 'back');
  }
  assert.ok(sides.size >= 3, 'the sides it stood on: ' + [...sides].join(', '));
});

test("a pilot whose figure has every room finished before it is first put out still strolls: the stand-in by the TARDIS, put out where a stroll can start", () => {
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  for (const name of standin.clips.keys()) assert.ok(envelopeOf(standin, name, SCALE), 'every room finished before the first tick: ' + name);
  const cast = { ...figure, cast: new Map([['tardis', [standin]]]) };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(new THREE.Scene(), cast, () => ({ spaces: [{ berth: 'a:tardis', workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine: 'a', id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key: 'a:tardis', hull }] }), camera);
  let walks = 0;
  let was = null;
  let start = null;
  for (let i = 0; i < 60 * 120; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const p = pilots.where()[0];
    if (!p.copy.root.visible) continue;
    start ??= { x: p.x, z: p.z };
    const moving = !!was && Math.hypot(p.x - was.x, p.z - was.z) > 1e-6;
    if (moving && !was.moving) walks += 1;
    was = { x: p.x, z: p.z, moving };
  }
  assert.ok(start, 'it comes out');
  assert.ok(walks >= 2, 'it walked ' + walks + ' times in two minutes from ' + JSON.stringify(start));
});

test("a pilot crosses from one clip to another with a fade only where the fade's mixed poses fit: by the TARDIS the astronaut, stopping where its walk and its idle each fit, puts no skin inside the hull, and still fades elsewhere", () => {
  // Without it, half its walk and half its idle, as it stopped at a spot by the TARDIS, put a foot
  // 3 cm into the hull 8.4 s and 38.5 s in for these two pilots (the Doctor 6.9 cm, 2026-12-12).
  const { bowl, floor, ships } = stable();
  const { berth: b, hull } = ships.find((ship) => ship.berth.id === 'tardis');
  const grid = hullTriangles(hull);
  const v = new THREE.Vector3();
  for (const machine of ['m3', 'm7']) {
    const astronaut = { ...figure, cast: new Map([['tardis', [figure]]]) };
    const camera = new THREE.PerspectiveCamera();
    camera.position.set(0, 2.3, 400);
    const key = machine + ':tardis';
    const pilots = createPilots(new THREE.Scene(), astronaut, () => ({ spaces: [{ berth: key, workspaces: [{ agents: [{ status: 'idle' }] }] }], berths: [{ machine, id: 'tardis', berth: b, still: true }], flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: [{ key, hull }] }), camera);
    let deep = 0;
    let worst = null;
    let mixed = 0;
    for (let i = 0; i < 30 * 60; i += 1) {
      pilots.tick(1 / 30, i / 30);
      const p = pilots.where()[0];
      if (!p.copy.root.visible) continue;
      const playing = [...p.copy.actions].filter(([, a]) => a.enabled && a.isRunning() && a.getEffectiveWeight() > 1e-3);
      if (playing.length > 1) mixed += 1;
      p.copy.root.updateMatrixWorld(true);
      p.copy.root.traverse((mesh) => {
        if (!mesh.isSkinnedMesh) return;
        for (let k = i % 4; k < mesh.geometry.attributes.position.count; k += 4) {
          mesh.getVertexPosition(k, v).applyMatrix4(mesh.matrixWorld);
          const d = strikeDepth(grid, p.x, v.y, p.z, v.x, v.z, b.y);
          if (d > deep) [deep, worst] = [d, { t: +(i / 30).toFixed(3), state: p.state, clips: playing.map(([name, a]) => name + '@' + a.getEffectiveWeight().toFixed(2)).join(' ') }];
        }
      });
    }
    assert.equal(deep, 0, key + ': skin ' + deep.toFixed(3) + ' m inside the TARDIS: ' + JSON.stringify(worst));
    assert.ok(mixed > 30, key + ': it still crosses with a fade where the fade fits (' + mixed + ' ticks mixed)');
  }
});

// The pilots' background work keeps its pace when ticks come slower: each budget is set per tick at
// 60 ticks a second (pilots.js PACE) and a tick of dt does dt * 60 ticks' worth, up to four times
// (CATCH_UP). WAY_WORK is 12 units a tick at that pace, and a quarter metre of a way stood on costs 4
// units at once, so a tick may run up to 3 units past its budget.
const SLOWER = [[1 / 30, 2], [1 / 15, 4], [0.1, 4]];   // a tick's length and how many ticks' work it does
const WAY_WORK = 12;
const STAND_COST = 4;
const kestrelPilots = (f, hull = shipHull) => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  return createPilots(new THREE.Scene(), f, () => ({ spaces: [space(['idle'])], berths: docked, flight: () => ({ state: 'docked' }), walk, plan, droids: [], ships: [{ key: 'm:kestrel', hull }] }), camera);
};
// Ticks of dt until every pilot is out (most at the outside), counting, over a tick in which no
// pilot's spots are made again (none, or the same before and after), the most clip fits (a spot's
// tried) one tick worked out over all of them.
const tickOut = (pilots, dt, count = 1, most = 5000) => {
  const tried = () => pilots.where().reduce((n, p) => n + p.spots.reduce((m, spot) => m + (spot.tried ?? 0), 0), 0);
  let s = 0;
  let ticks = 0;
  let fits = 0;
  for (; ticks < most && !(pilots.where().length === count && pilots.where().every((p) => p.copy.root.visible)); ticks += 1) {
    const before = tried();
    const spots = pilots.where().map((p) => p.spots);
    pilots.tick(dt, (s += dt));
    if (pilots.where().every((p, i) => p.spots === spots[i] || !spots[i]?.length)) fits = Math.max(fits, tried() - before);
  }
  return { ticks, fits };
};
// The first eight ships of the stable, the astronaut by each, as the page has eight pilots out.
const eightOut = (dt) => {
  const { bowl, floor, ships: all } = stable();
  const ships = all.slice(0, 8);
  const astronaut = { ...figure, cast: new Map(ships.map(({ berth: b }) => [b.id, [figure]])) };
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 400);
  const pilots = createPilots(new THREE.Scene(), astronaut, () => ({ spaces: ships.map(({ berth: b }) => ({ berth: 'a:' + b.id, workspaces: [{ agents: [{ status: 'idle' }] }] })), berths: ships.map(({ berth: b }) => ({ machine: 'a', id: b.id, berth: b, still: true })), flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: ships.map(({ berth: b, hull }) => ({ key: 'a:' + b.id, hull })) }), camera);
  return tickOut(pilots, dt, ships.length).ticks;
};

test('a tick of 1/30 s works out twice the poses of a tick of 1/60 s, and one of 1/15 s or 0.1 s four times, never more', async () => {
  const posesIn = async (dt) => {
    const fresh = await read(FILE);                 // its rooms not yet worked out
    kestrelPilots(fresh).tick(dt, dt);
    return figurePoses(fresh).poses;
  };
  const one = await posesIn(1 / 60);
  assert.ok(one > 0, 'a tick at 1/60 s works out poses');
  for (const [dt, times] of SLOWER) assert.equal(await posesIn(dt), one * times, 'poses in a tick of ' + dt + ' s');
});

test("a tick of 1/30 s draws twice the triangles of a ship's solid that a tick of 1/60 s does, and one of 1/15 s or 0.1 s four times, never more", () => {
  // A hull of 36,000 triangles, twelve ticks' share at 1/60 s, so each slower tick's share divides it.
  const ticksToMap = (dt) => {
    const hull = new THREE.Mesh(new THREE.PlaneGeometry(4, 4, 120, 150), new THREE.MeshBasicMaterial());
    hull.rotation.x = -Math.PI / 2;
    hull.position.set(berth.x, berth.y + 1, berth.z);
    hull.updateMatrixWorld(true);
    const pilots = kestrelPilots(figure, hull);
    for (let i = 1; i <= 100 && !pilots.report().costs.maps.length; i += 1) pilots.tick(dt, i * dt);
    return pilots.report().costs.maps[0].ticks;
  };
  const one = ticksToMap(1 / 60);
  assert.equal(one, 12, 'ticks to draw it at 1/60 s');
  for (const [dt, times] of SLOWER) assert.equal(ticksToMap(dt), one / times, 'ticks to draw it at ' + dt + ' s');
});

test('a tick of 1/30 s asks twice the candidates for places of a tick of 1/60 s, and one of 1/15 s or 0.1 s four times, never more', () => {
  const asked = (dt) => {
    const pilots = kestrelPilots(figure);
    tickOut(pilots, dt);
    return pilots.report().costs.spotsAsked;
  };
  assert.equal(asked(1 / 60), PLACES);
  for (const [dt, times] of SLOWER) assert.equal(asked(dt), PLACES * times, 'candidates a tick at ' + dt + ' s');
});

test('a tick of 1/30 s works out twice the units of ways of a tick of 1/60 s, and one of 1/15 s or 0.1 s four times, never more', () => {
  const units = (dt) => {
    const pilots = kestrelPilots(figure);
    tickOut(pilots, dt);
    return pilots.report().costs.wayUnits;
  };
  for (const [dt, times] of [[1 / 60, 1], ...SLOWER]) {
    const most = units(dt);
    assert.ok(most >= WAY_WORK * times && most < WAY_WORK * times + STAND_COST, 'the most units a tick at ' + dt + ' s: ' + most);
  }
});

test('a tick of 1/30 s fits twice the clips at spots of a tick of 1/60 s, and one of 1/15 s or 0.1 s four times, never more', () => {
  // A post where only standing easy fits at the first spot, so a pilot has more clips to fit than a slow tick's budget.
  const { hull } = withPost((10 * Math.PI) / 6, 0.75);
  const fits = (dt) => tickOut(kestrelPilots(figure, hull), dt).fits;
  const one = fits(1 / 60);
  assert.equal(one, 3, 'clip fits a tick at 1/60 s');
  for (const [dt, times] of SLOWER) assert.equal(fits(dt), one * times, 'clip fits a tick at ' + dt + ' s');
});

test('eight pilots are all out in at most 60% of the ticks at 1/30 s that they need at 1/60 s', { timeout: 600000 }, () => {
  const fast = eightOut(1 / 60);
  const slow = eightOut(1 / 30);
  assert.ok(slow <= 0.6 * fast, 'out in ' + slow + ' ticks at 1/30 s against ' + fast + ' at 1/60 s');
});

// The count follows the eight hulls' triangles: 117 until their shared parts got rounded edges (10,642 more),
// then 120 until the owner's nearest pilot not yet out had ways' work of its own (pilots.js LEAD, 2026-12-31).
test('at 1/60 s the eight pilots are all out in 118 ticks, as before the budgets kept their pace', { timeout: 600000 }, () => {
  assert.equal(eightOut(1 / 60), 118);
});

// 2026-12-31: what the pilots not yet out need was worked out for one of them at a time, in the order their
// ships were listed. With the whole stable docked the last listed was out 12 seconds after the first, wherever
// the owner stood, and every pilot waited on whoever before it had most to ask (the TARDIS's, four seconds).
test('the pilots of the ship the owner stands by are out first, however many ships are docked and wherever it is listed', { timeout: 600000 }, () => {
  const { bowl, floor, ships } = stable();
  for (const list of castOf.values()) ready(...list);
  const cast = { ...figure, cast: castOf };
  const crewed = ships.filter((ship) => crewOf(ship.berth.id, cast).length);
  assert.ok(crewed.length >= 12, 'the twelve original ships at the least: ' + crewed.length);
  const camera = new THREE.PerspectiveCamera();
  const keyOf = (ship) => 'a:' + ship.berth.id;
  // The tick by which a ship's pilots are all shown, of those listed, the owner standing by it; and by which all are.
  const out = (list, ship) => {
    camera.position.set(ship.berth.x + 6, 2.3, ship.berth.z + 6);
    const pilots = createPilots(new THREE.Scene(), cast, () => ({ spaces: list.map((s) => ({ berth: keyOf(s), workspaces: [{ agents: [{ status: 'idle' }] }] })), berths: list.map((s) => ({ machine: 'a', id: s.berth.id, berth: s.berth, still: true })), flight: () => ({ state: 'docked' }), walk: floor, plan: bowl, droids: [], ships: list.map((s) => ({ key: keyOf(s), hull: s.hull })) }), camera);
    let own = Infinity;
    for (let i = 0; i < 900; i += 1) {
      pilots.tick(1 / 60, i / 60);
      const all = pilots.where();
      const mine = all.filter((pilot) => pilot.ship === keyOf(ship));
      if (own === Infinity && mine.length && mine.every((pilot) => pilot.copy.root.visible)) own = i;
      if (own < Infinity && all.every((pilot) => pilot.copy.root.visible)) return { own, all: i };
    }
    return { own, all: Infinity };
  };
  for (const ship of [crewed[0], crewed[Math.floor(crewed.length / 2)], crewed.at(-1)]) {
    const alone = out([ship], ship);
    const crowded = out(crewed, ship);
    assert.ok(alone.own < 300, ship.berth.id + ' alone is out: ' + alone.own);
    assert.ok(crowded.own <= alone.own + 15, `${ship.berth.id}, the owner by it: out at tick ${crowded.own} among ${crewed.length} ships, ${alone.own} alone`);
    assert.ok(crowded.all < 900, 'and everybody is out in the end: ' + crowded.all);
  }
});
