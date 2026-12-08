// The pilots' figure and their ways: the stand-in read as any figure is, its walk measured, and
// where a pilot may stand and walk before its ship.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { THREE } from '../../storyboard/rig.js';
import { boneName, readFigure, copyOf, CLIPS } from './figure.js';
import { moodOf, wanted, spotsOf, standable, clearWay, onBerth, createPilots, SCALE } from './pilots.js';
import { planBowl, walkPlan, rectOf } from '../bowl.js';
import { within } from '../floorplan.js';

const FILE = new URL('./pilot.glb', import.meta.url);
const bytes = readFileSync(FILE);
const figure = await readFigure(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];

test('a Mixamo prefix is taken off a bone name, as three reads it or as written', () => {
  assert.equal(boneName('mixamorigHips'), 'Hips');
  assert.equal(boneName('mixamorig:LeftArm'), 'LeftArm');
  assert.equal(boneName('mixamorig1_Spine'), 'Spine');
  assert.equal(boneName('Head'), 'Head');
});

test('the stand-in meets the contract: skeleton, clips, triangles, height and bytes', () => {
  for (const name of BONES) assert.ok(figure.root.getObjectByName(name)?.isBone, name);
  for (const name of CLIPS) assert.ok(figure.clips.has(name), name);
  assert.ok(figure.triangles >= 7000 && figure.triangles <= 20000, String(figure.triangles));
  assert.ok(figure.height > 1.6 && figure.height < 2.0, String(figure.height));
  assert.ok(statSync(FILE).size <= 3 * 1024 * 1024);
});

test('every clip starts at nought, so it loops on its own length', () => {
  for (const clip of figure.clips.values()) for (const track of clip.tracks) assert.equal(track.times[0], 0, clip.name + ' ' + track.name);
});

test('the stand-in walks in place at 0.92 m a second with its planted feet still to within a centimetre', () => {
  assert.ok(Math.abs(figure.gait.speed - 0.92) < 0.01, String(figure.gait.speed));
  assert.ok(figure.gait.slide < 0.01, String(figure.gait.slide));
  const hips = figure.clips.get('walk').tracks.find((track) => track.name === 'Hips.position');
  const zs = Array.from(hips.values).filter((_, i) => i % 3 === 2);
  assert.ok(Math.max(...zs) - Math.min(...zs) < 0.02, 'the hips do not go forward');
});

test('a copy has its own bones and shares the geometry and materials', () => {
  const copy = copyOf(figure);
  const meshes = (root) => { const out = []; root.traverse((child) => child.isSkinnedMesh && out.push(child)); return out; };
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

test("a pilot's spots are before the nose, off the hull with room to spare, and one is where it works", () => {
  const spots = spotsOf(walk, plan, berth);
  assert.ok(spots.length >= 6, String(spots.length));
  assert.equal(spots.filter((spot) => spot.work).length, 1);
  const hull = rectOf(berth, 0.6 + 0.4);
  for (const spot of spots) assert.ok(!within(hull, spot.x, spot.z), JSON.stringify(spot));
});

test('the way through the ship is never clear, and the hull is not standable', () => {
  const f = berth.foot;
  const front = onBerth(berth, (f.minX + f.maxX) / 2, f.maxZ + 3);
  const back = onBerth(berth, (f.minX + f.maxX) / 2, f.minZ - 3);
  const middle = onBerth(berth, 0, 0);
  assert.equal(standable(walk, plan, berth, middle.x, middle.z), false);
  assert.equal(clearWay(walk, plan, berth, front, back), false);
});

test("pilots on the deck keep off the hull, walk at the walk clip's pace and leave with the ship", () => {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 2.3, 200);
  let flight = { state: 'docked' };
  let statuses = ['idle'];
  const pilots = createPilots(scene, figure, () => ({ spaces: [space(statuses)], berths: docked, flight: () => flight, walk, plan, droids: [] }), camera);
  const hull = rectOf(berth, 0.6);
  let fastest = 0;
  let walked = 0;
  for (let i = 0; i < 60 * 40; i += 1) {
    pilots.tick(1 / 60, i / 60);
    const [p] = pilots.report().pilots;
    assert.ok(!within(hull, p.x, p.z), 'inside the hull at ' + i);
    fastest = Math.max(fastest, p.speed);
    if (p.clip === 'walk') walked += 1;
  }
  assert.ok(walked > 60, 'it walked ' + walked + ' frames');
  assert.ok(Math.abs(pilots.report().pace - figure.gait.speed * SCALE) < 1e-3);
  assert.ok(fastest <= pilots.report().pace + 1e-6);
  statuses = ['blocked'];
  for (let i = 0; i < 60 * 8; i += 1) pilots.tick(1 / 60, 40 + i / 60);
  assert.equal(pilots.report().pilots[0].clip, 'beckon');
  flight = { state: 'lifting' };
  pilots.tick(1 / 60, 50);
  assert.equal(pilots.report().pilots.length, 0);
  flight = { state: 'docked' };
  pilots.tick(1 / 60, 51);
  assert.equal(pilots.report().pilots.length, 1);
});
