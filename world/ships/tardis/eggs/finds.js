// How the small finds of the whole ship are set down, picked up and worked. Each find is one file in this
// folder (or main/ or rooms/ in it) that says what it is; list.js gathers them, and eggs.js runs them.
// fobwatch.js is the example to read. A find's file gives, as its default export:
//
//   id      its own short name, never changed: what was found is remembered by it.
//   name    what the journal writes under its sketch.
//   room    where it lies: an area of plan.js (console, library, zero, west ...) or a room behind a sonic
//           door (art, sickbay, kitchen ...).
//   place   { at, toward, turn, tilt, lean }. at is a point somewhat over (or before) the place it
//           lies: from there it is let fall onto whatever is really drawn below, so no height is ever
//           given. In an area at is [x, height over the area's floor, z] in the ship's own
//           coordinates; behind a sonic door it is [x, height, d], x across to the right going in and
//           d in from the door, as in FURNISHED. toward is 'down' unless given: a direction
//           [x, y, z] (in the same axes as at) to look for a wall to hang it on, or 'up' for a beam. Set down, its own
//           +y stands off the surface; on a wall its +z comes out of the wall. turn is about that. tilt
//           [x, z] tips it. lean { toward, long, foot }: it stands on what is under it and leans in the
//           direction (radians) toward until its top, long metres up it, rests on what is there.
//           foot: how far to each side of its middle it feels for what it lies on, metres, for a wide thing on
//           a wall of panels with seams between them.
//           free: true leaves it hanging at at itself, for what floats: every(f) may then move f.root.
//   book    if it is one of the ship's great books, its name in LARGE (../books/titles.js). Optional.
//   line    what is shown when it is pointed at, one line: a string or (f) => string.
//   reach   [w, h, d] of the box round it that can be pointed at, metres (its own size unless given).
//   hold    how it is held up to the eye: { face: [x, y, z] the turn that brings its good side to the
//           eye (a thing that lies on its back is turned so already), size: metres across what should fill
//           the view, at: [x, y, z] the point of it to hold in the middle }. hold: false for what is worked
//           where it lies, by its parts or as a whole.
//   parts   { lid: 'Its lid' } or { lid: (f) => 'Its lid: shut' }: what can be pointed at on its own.
//           make() says which object each one is, with f.part('lid', object).
//   make(f) build it into f.body, its foot at the origin, once, when its room is first seen.
//   work(f, part)  a click on it, or on one of its parts. In the hand every click comes here; the one
//           that picks it up does not.
//   taken(f), left(f)  it has come to the hand; it is on its way back. left must put everything back.
//   sonic(f)  worked with a click while the owner carries a sonic, in place of work. Optional.
//   every(f, dt)  each frame while it is in sight. Optional.
//   sound   { name: (s, ...given) => ... } the sounds it makes (sound.js), played by f.say('name', ...).
//   sketch(pen, x, y, s, h)  its pencil drawing for the journal, in a box s wide about (x, y); h is
//           the pencil (kit.js hand).
//
// What f, the find while it runs, can do:
//   f.body, f.look       its group, and what kit.js's finish, halo and motes need. f.finish(o), f.halo(...)
//                        and f.motes(...) are those with the look given.
//   f.put(geometry, material, at, turn, parent)  a mesh, added to its body or to parent, and returned.
//   f.run(name, seconds, (p) => ..., { ease, then })   something with an end: p from 0 to 1.
//   f.after(seconds, act)                              something later.
//   f.spring(name, to, (v) => ..., { stiff, damp })    something on a spring, from where it now is.
//   f.stop(name)         end one at once, where it would have ended.
//   f.warm(object)       in make(): something drawn later and not in f.body, to be made ready with the rest. What is in
//                        f.body is, hidden or not; so make it all in make(), and show it when it is wanted.
//   f.say(sound, ...)    make a sound.   f.found()  it is found (done for you at the first click).
//   f.hold               its hold, which it may move as it opens (at, size).
//   f.turnTo([x, y, z])  turn it over in the hand to show another side; [0, 0, 0] is its face again.
//   f.held, f.k          whether it is in the hand, and how far on its way there, 0 to 1.
//   f.own                an empty place for the find's own things (its meshes, where its lid is), so that none takes a name of f's.
//   f.state              its own memory for as long as the owner is aboard.
//   f.t, f.drive         the clock, and the ship: phase ('docked', 'orbit', 'flight' ...), flight, sessions, cloister.
//   f.sonic              the sonic in the owner's hand ({ id, name ... }), or null.   f.hour  0 to 24, here.
//   f.waiting            the name of a session waiting on the owner, or null.
//   f.other(id)          another find, or null (its state, its held, its poke).   f.has(id)  whether that one is found.
//   f.poke(what)         tell a find something: calls its told(f, what).
//   f.drop()             put it back, from its own work().
//   f.release()          let go of it where it is (thrown, dropped): from then its body is moved by its own every(),
//                        until f.home() puts it back where it lay.
//   f.wear({ back })     put it on: the hands are free and one walks about, until Esc or a click on its
//                        place, which call back.   f.unwear()   take it off.   f.scene   where a worn
//                        thing may add what it shows, as its own room may be out of sight.
//   f.go({ at, facing }) be carried there, as by a lift; at in the ship's coordinates, y the floor.
//   f.solids()           what is drawn and solid in its room now, for strike(list, from, way, far).
//   f.eye                where the owner's eye is, in the find's own coordinates (on f.body).
import { THREE } from '../../../../storyboard/rig.js';
import { AREAS, CLOSETS, toll } from '../plan.js';
import { finish, halo, motes, lookOf, smooth, clamp, hash } from './kit.js';
import { voice } from './sound.js';
import { known } from '../books.js';

export const SEEN_FROM = 11;                        // metres: further off than this a find is not drawn, unless its file says (far)
const TAKE = 0.62;                                  // seconds from where it lies to the hand
const BACK = 0.5;                                   // and back
const STEP = 0.55;                                  // metres walked that put it back
const GLINT = 7.5;                                  // seconds between one glint and the next, more or less
const NEAREST = 0.26;                               // metres before the eye it is held at least
const FILLS = 0.8;                                  // how much of the view's height it fills, held

const quiet = () => {};
const ease = smooth;

///////////////
// Where
///////////////

export const areaOf = (id) => AREAS.find((area) => area.id === id) ?? null;
// The group a room's finds hang in, and the turn from its at to that group's coordinates.
function roomOf(id, zones, corridors) {
  const c = CLOSETS[id];
  if (c) {
    const holder = corridors?.rooms?.[`tardis-door-${id}`];
    if (!holder?.room) return null;
    return { group: holder.room.group, holding: () => !!holder.room.holding?.(false), point: ([x, y, d]) => new THREE.Vector3(x, y, -d), way: ([x, y, d]) => new THREE.Vector3(x, y, -d), closet: true };
  }
  const area = areaOf(id);
  if (!area) return null;
  return { group: zones[area.zone], holding: () => false, point: ([x, y, z]) => new THREE.Vector3(x, area.origin[1] + y, z), way: ([x, y, z]) => new THREE.Vector3(x, y, z), closet: false };
}

const shown = (object) => {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return true;
};
// What a thing can lie on: drawn, solid, and no find itself.
function solids(group) {
  const list = [];
  const walk = (at) => {
    if (!at.visible || at.name.startsWith('find:') || at.name.startsWith('sonic:')) return;
    const m = Array.isArray(at.material) ? at.material[0] : at.material;
    if (at.isMesh && m && m.visible !== false && m.depthWrite !== false && !(m.transparent && m.opacity < 0.6)) list.push(at);
    for (const child of at.children) walk(child);
  };
  walk(group);
  return list;
}
// Casting at what is drawn. The rays of one call go side by side, so each thing's triangles are gone through once
// for all of them, and only those by their way are tried in earnest. (three tries every ray on every triangle, and
// a room is a few meshes of a hundred thousand.)
const ray = new THREE.Raycaster();
const PAD = 0.001;                                  // metres round the rays' way, against rounding
const beside = new THREE.Box3();                    // the way of all of them, in the world
const inside = new THREE.Box3();                    // and in a thing's own measure
const round = new THREE.Sphere();
const inward = new THREE.Matrix4();
const placed = new THREE.Matrix4();
const end = new THREE.Vector3();
// A stand-in with only those triangles. A floor seen from above may be drawn facing down: hit it all the same.
const few = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
few.matrixAutoUpdate = false;
function sift(geometry, box) {
  const { index, drawRange } = geometry;
  const p = geometry.attributes.position;
  const plain = !p.isInterleavedBufferAttribute && !p.normalized && p.itemSize === 3 && p.array instanceof Float32Array;
  const v = plain ? p.array : null;
  const at = index?.array;
  const { min, max } = box;
  const last = Math.min((index ?? p).count, drawRange.start + drawRange.count) - 2;
  const out = [];
  for (let j = Math.max(0, drawRange.start); j < last; j += 3) {
    const a = at ? at[j] : j, b = at ? at[j + 1] : j + 1, c = at ? at[j + 2] : j + 2;
    const ax = v ? v[a * 3] : p.getX(a), bx = v ? v[b * 3] : p.getX(b), cx = v ? v[c * 3] : p.getX(c);
    if ((ax < min.x && bx < min.x && cx < min.x) || (ax > max.x && bx > max.x && cx > max.x)) continue;
    const az = v ? v[a * 3 + 2] : p.getZ(a), bz = v ? v[b * 3 + 2] : p.getZ(b), cz = v ? v[c * 3 + 2] : p.getZ(c);
    if ((az < min.z && bz < min.z && cz < min.z) || (az > max.z && bz > max.z && cz > max.z)) continue;
    const ay = v ? v[a * 3 + 1] : p.getY(a), by = v ? v[b * 3 + 1] : p.getY(b), cy = v ? v[c * 3 + 1] : p.getY(c);
    if ((ay < min.y && by < min.y && cy < min.y) || (ay > max.y && by > max.y && cy > max.y)) continue;
    out.push(a, b, c);
  }
  return out;
}
// Puts the stand-in where a thing is, with what of it is by the rays' way; false where nothing is.
function narrow(geometry, matrix) {
  if (matrix.determinant() === 0) return false;
  if (geometry.boundingSphere === null) geometry.computeBoundingSphere();
  if (!round.copy(geometry.boundingSphere).applyMatrix4(matrix).intersectsBox(beside)) return false;
  inside.copy(beside).applyMatrix4(inward.copy(matrix).invert());
  if (geometry.boundingBox !== null && !inside.intersectsBox(geometry.boundingBox)) return false;
  const near = sift(geometry, inside);
  if (!near.length) return false;
  const lite = few.geometry;
  lite.setAttribute('position', geometry.attributes.position);
  lite.setIndex(new THREE.BufferAttribute(new Uint32Array(near), 1));
  lite.boundingSphere = geometry.boundingSphere;
  lite.boundingBox = geometry.boundingBox;
  few.matrixWorld.copy(matrix);
  return true;
}
// The first thing drawn from each of several points in one direction, all in the world: { distance, point, normal }.
export function strikes(list, froms, way, far = 4) {
  const along = way.clone().normalize();
  ray.near = 0;
  ray.far = far;
  beside.makeEmpty();
  for (const from of froms) beside.expandByPoint(from).expandByPoint(end.copy(from).addScaledVector(along, far));
  beside.expandByScalar(PAD);
  const best = froms.map(() => null);
  const hits = [];
  // Asked of the thing itself, whatever layers it is on: a room may keep its furniture back while it warms up.
  const cast = (mesh, matrix) => froms.forEach((from, k) => {
    ray.set(from, along);
    hits.length = 0;
    mesh.raycast(ray, hits);
    let hit = null;
    for (const one of hits) if (!hit || one.distance < hit.distance) hit = one;
    if (!hit?.face || (best[k] && hit.distance >= best[k].distance)) return;
    const placing = hit.instanceId === undefined ? matrix : placed.multiplyMatrices(matrix, new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, hit.instanceId * 16));
    const normal = hit.face.normal.clone().transformDirection(placing);
    if (normal.dot(along) > 0) normal.negate();
    best[k] = { distance: hit.distance, point: hit.point.clone(), normal };
  });
  for (const mesh of list) {
    const { geometry, material, matrixWorld } = mesh;
    const own = mesh.raycast !== THREE.Mesh.prototype.raycast && mesh.raycast !== THREE.InstancedMesh.prototype.raycast;
    if (own || Array.isArray(material) || geometry.morphAttributes.position || !geometry.attributes.position) {
      // One that answers in its own way, or changes its shape as it is drawn, is asked as three has it.
      const m = Array.isArray(material) ? material[0] : material;
      const { side } = m;
      m.side = THREE.DoubleSide;
      cast(mesh, matrixWorld);
      m.side = side;
    } else if (mesh.isInstancedMesh) {
      if (mesh.boundingSphere === null) mesh.computeBoundingSphere();
      if (!round.copy(mesh.boundingSphere).applyMatrix4(matrixWorld).intersectsBox(beside)) continue;
      for (let k = 0; k < mesh.count; k += 1) {
        mesh.getMatrixAt(k, placed);
        if (narrow(geometry, placed.premultiply(matrixWorld))) cast(few, few.matrixWorld);
      }
    } else if (narrow(geometry, matrixWorld)) cast(few, matrixWorld);
  }
  return best;
}
export const strike = (list, from, way, far) => strikes(list, [from], way, far)[0];

const UP = new THREE.Vector3(0, 1, 0);
// Set a find down: its root's place and turn in its room's group.
function settle(f) {
  const { place } = f.spec;
  const { group } = f.room;
  if (place.free) {
    f.root.position.copy(f.room.point(place.at));
    f.root.rotation.y = place.turn ?? 0;
    f.root.updateMatrixWorld(true);
    f.flat = place.lies ?? false;
    f.lies = UP.clone();
    f.placed = true;
    lightOf(f);
    return;
  }
  group.updateWorldMatrix(true, true);
  const list = solids(group);
  f.among = list.length;
  const back = group.matrixWorld.clone().invert();
  const from = f.room.point(place.at);
  const start = from.clone().applyMatrix4(group.matrixWorld);
  const toward = place.toward ?? 'down';
  const way = (toward === 'down' ? new THREE.Vector3(0, -1, 0) : toward === 'up' ? new THREE.Vector3(0, 1, 0) : f.room.way(toward)).transformDirection(group.matrixWorld);
  // Tried at its middle and a little to every side, as a turned table may have a pinhole at its axis: it
  // comes to rest on whatever is nearest under its foot.
  const aside = new THREE.Vector3().crossVectors(way, Math.abs(way.y) > 0.5 ? new THREE.Vector3(1, 0, 0) : UP).normalize();
  const along = new THREE.Vector3().crossVectors(way, aside);
  const foot = place.lean?.foot ?? place.foot ?? Math.min(0.03, f.size * 0.25);
  const feet = [[0, 0], [1, 0.1], [-1, 0.1], [0.1, 1], [0.1, -1]].map(([u, v]) => start.clone().addScaledVector(aside, u * foot).addScaledVector(along, v * foot));
  let hit = null;
  for (const got of strikes(list, feet, way, place.far ?? 4)) if (got && (!hit || got.distance < hit.distance - 1e-5)) hit = got;
  if (hit) hit.point.copy(start).addScaledVector(way, hit.distance);
  f.lost = !hit;
  hit ??= { point: start, normal: way.clone().negate() };
  const at = hit.point.clone().applyMatrix4(back);
  const normal = hit.normal.clone().transformDirection(back);
  const turn = new THREE.Quaternion();
  if (toward === 'down') {
    // Flat things lie as the surface does; one that slopes much holds nothing, and it stands upright.
    if (normal.y < 0.8 || place.upright) normal.copy(UP);
    turn.setFromUnitVectors(UP, normal);
  } else if (toward === 'up') {
    // Hung from above: upright, its top at the origin.
  } else {
    normal.y = 0;
    normal.normalize();
    turn.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    if (normal.z < -0.999) turn.setFromAxisAngle(UP, Math.PI);
  }
  const own = new THREE.Quaternion();
  if (place.lean) {
    // Its foot where it stands, its top against what is there.
    const { toward: bearing, long } = place.lean;
    const flat = f.room.way([Math.sin(bearing), 0, Math.cos(bearing)]);
    const there = strike(list, hit.point.clone().add(new THREE.Vector3(0, long * 0.93, 0)), flat.clone().transformDirection(group.matrixWorld), long);
    const reach = there ? Math.min(long * 0.8, there.distance) : 0;
    f.lost ||= !there;
    const face = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(flat.x, flat.z) + (place.turn ?? 0));
    own.setFromAxisAngle(new THREE.Vector3(flat.z, 0, -flat.x), Math.asin(clamp(reach / long, -1, 1))).multiply(face);
  } else {
    own.setFromAxisAngle(toward === 'down' || toward === 'up' ? UP : new THREE.Vector3(0, 0, 1), place.turn ?? 0);
    if (place.tilt) own.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(place.tilt[0], 0, place.tilt[1])));
  }
  f.root.position.copy(at).addScaledVector(normal, place.lift ?? 0);
  f.root.quaternion.copy(turn).multiply(own);
  f.root.updateMatrixWorld(true);
  f.flat = toward === 'down' && !place.lean;
  f.lies = normal;
  f.placed = true;
  lightOf(f);
}

///////////////
// Its light and its shadow
///////////////

const TEAL = new THREE.Color('#5FE8CC');
const BELL = new THREE.Color('#FF3A20');
const white = new THREE.Color(1, 1, 1);
const HAND_KEY = new THREE.Color(1.0, 0.88, 0.72);
const HAND_AIR = new THREE.Color(0.5, 0.45, 0.41);
// The key light where it lies: the zone's lamps weighed by how near they are; behind a sonic door, or
// where there are none, warm and from above. A find's file may say otherwise (light: { from, tint, level }).
function lightOf(f) {
  const own = f.spec.light ?? {};
  const at = f.root.getWorldPosition(new THREE.Vector3());
  const from = new THREE.Vector3();
  const tint = new THREE.Color(0, 0, 0);
  let sum = 0;
  if (!f.room.closet) f.room.group.traverse((child) => {
    if (!child.isPointLight) return;
    const lamp = child.getWorldPosition(new THREE.Vector3()).sub(at);
    const far = Math.max(0.3, lamp.length());
    if (child.distance && far > child.distance) return;
    const w = (child.intensity || 0.01) / (far * far + 0.3);
    sum += w;
    from.addScaledVector(lamp.normalize(), w);
    tint.add(child.color.clone().multiplyScalar(w));
  });
  if (sum > 0) tint.multiplyScalar(1 / sum);
  else tint.set('#FFD9A8');
  if (from.lengthSq() < 1e-6) from.set(-0.4, 1, 0.5);
  from.normalize();
  if (from.y < 0.35) from.setY(0.35).normalize();
  if (own.from) from.set(...own.from).normalize();
  if (own.tint) tint.set(own.tint);
  const level = own.level ?? 1;
  // Never quite the lamp's own colour, or silver would be a brown thing.
  const top = Math.max(tint.r, tint.g, tint.b, 0.01);
  f.rest.key.copy(tint).multiplyScalar(1 / top).lerp(white, 0.3).multiplyScalar(0.85 * level);
  f.rest.air.copy(tint).multiplyScalar(1 / top).lerp(white, 0.25).multiplyScalar(0.36 * level);
  // The studio's lights stand still; the world is turned so that its key falls where this lamp is.
  const side = new THREE.Vector3().crossVectors(UP, from).normalize();
  const away = new THREE.Vector3().crossVectors(side, UP);
  const bearing = new THREE.Vector3(-0.42, 0, 0.7).normalize();
  const s2 = new THREE.Vector3().crossVectors(UP, bearing).normalize();
  const world = new THREE.Matrix4().makeBasis(side, UP, away.normalize());
  const studio = new THREE.Matrix4().makeBasis(s2, UP, bearing);
  f.rest.studio.setFromRotationMatrix(studio.multiply(world.transpose()));
}

let dark = null;
// The dark under a thing: its own outline seen from above, blurred, a little to the side away from
// the light. Where no outline can be drawn, a plain soft oval.
function shadowOf(f) {
  if (f.spec.shadow === false) return null;
  const box = f.box;
  const pad = 0.35 * Math.max(box.max.x - box.min.x, box.max.z - box.min.z) + 0.006;
  const [x0, x1, z0, z1] = [box.min.x - pad, box.max.x + pad, box.min.z - pad, box.max.z + pad];
  const N = 96;
  let map = null;
  if (globalThis.document?.createElement) {
    const own = document.createElement('canvas');
    own.width = own.height = N;
    const pen = own.getContext?.('2d');
    if (pen?.drawImage && pen.getImageData) {
      pen.fillStyle = '#000';
      const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      f.body.updateWorldMatrix(true, true);
      const back = f.root.matrixWorld.clone().invert();
      const low = f.flat ? Infinity : box.min.y + 0.05;
      f.body.traverse((child) => {
        if (!child.isMesh || child.isInstancedMesh || child.userData.unpointed || !child.visible) return;
        const at = child.geometry.attributes.position;
        const index = child.geometry.index;
        const n = index ? index.count : at.count;
        const matrix = new THREE.Matrix4().multiplyMatrices(back, child.matrixWorld);
        const skip = Math.max(3, 3 * Math.ceil(n / 9000));
        pen.beginPath();
        for (let i = 0; i + 2 < n; i += skip) {
          for (let k = 0; k < 3; k += 1) p[k].fromBufferAttribute(at, index ? index.getX(i + k) : i + k).applyMatrix4(matrix);
          if (Math.min(p[0].y, p[1].y, p[2].y) > low) continue;
          p.forEach((v, k) => pen[k ? 'lineTo' : 'moveTo'](((v.x - x0) / (x1 - x0)) * N, ((v.z - z0) / (z1 - z0)) * N));
          pen.closePath();
        }
        pen.fill();
      });
      const soft = document.createElement('canvas');
      soft.width = soft.height = N;
      const wet = soft.getContext('2d');
      for (let ring = 0; ring < 4; ring += 1) for (let k = 0; k < 10; k += 1) {
        const a = (k / 10) * Math.PI * 2 + ring;
        const r = 0.6 + ring * 2.2;
        wet.globalAlpha = [0.12, 0.07, 0.045, 0.03][ring];
        wet.drawImage(own, Math.cos(a) * r + ring * 0.8, Math.sin(a) * r + ring * 0.5);
      }
      map = new THREE.CanvasTexture(soft);
    }
  }
  if (!map) {
    dark ??= finish(lookOf());
    return null;
  }
  const material = new THREE.MeshBasicMaterial({ map, color: '#000000', transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), material);
  mesh.position.set((x0 + x1) / 2, 0.00015, (z0 + z1) / 2);   // under the thinnest card
  mesh.raycast = quiet;
  mesh.renderOrder = -1;
  f.root.add(mesh);
  return mesh;
}

///////////////
// A find while it runs
///////////////

const REACH = new THREE.BoxGeometry(1, 1, 1);
// What is pointed at: a box that is never drawn. It is no mesh, so nothing that goes through a room's meshes, to
// warm them, count them or walk round them, can show it or take it for a thing standing there.
class Reach extends THREE.Object3D {
  constructor() {
    super();
    this.geometry = REACH;                          // how large it is, for whoever measures it
  }

  raycast(caster, hits) {
    const back = this.matrixWorld.clone().invert();
    const own = caster.ray.clone().applyMatrix4(back);
    if (!REACH.boundingBox) REACH.computeBoundingBox();
    if (REACH.boundingBox.containsPoint(own.origin)) return;   // with the eye in it, everything would point at it
    const point = own.intersectBox(REACH.boundingBox, new THREE.Vector3());
    if (!point) return;
    point.applyMatrix4(this.matrixWorld);
    const distance = caster.ray.origin.distanceTo(point);
    if (distance >= caster.near && distance <= caster.far) hits.push({ distance, point, object: this });
  }
}

function begin(spec, all) {
  const root = new THREE.Group();
  root.name = `find:${spec.id}`;
  if (spec.book) known(root, spec.book);              // one of the ship's books: the list of them has it (../books.js)
  const proxy = new Reach();
  const reach = spec.reach ?? [0.12, 0.08, 0.12];
  proxy.scale.set(...reach);
  proxy.position.y = spec.place.toward && spec.place.toward !== 'down' ? (spec.place.toward === 'up' ? -reach[1] / 2 : 0) : reach[1] / 2;
  root.add(proxy);
  const body = new THREE.Group();
  root.add(body);
  const look = lookOf();
  const f = {
    spec, id: spec.id, root, body, look, proxy, all,
    parts: {}, own: {}, state: {}, tracks: new Map(), springs: new Map(), count: 0,
    held: false, k: 0, since: -10, from: 0, t: 0, dt: 0, drive: {}, sonic: null,
    rest: { key: new THREE.Color(1, 0.8, 0.6), air: new THREE.Color(0.4, 0.32, 0.24), studio: new THREE.Quaternion() },
    hold: { ...(spec.hold || {}) },                 // as its file gives it; a find may move it as it opens
    spin: new THREE.Quaternion(), eye: new THREE.Vector3(), made: false, placed: false, awake: false, lost: false,
    among: 0, looks: LOOKS, looked: 0,              // how many things there were to lie on, and how often it still looks again
    finish: (o) => finish(look, o),
    halo: (color, size) => halo(look, color, size),
    motes: (o) => motes(look, o),
    put(geometry, material, at = [0, 0, 0], turn = [0, 0, 0], parent = body) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...at);
      mesh.rotation.set(...turn);
      parent.add(mesh);
      return mesh;
    },
    part(name, object, pad = 0) {
      f.parts[name] = { name, object, pad };
      object.userData.part = name;
      return object;
    },
    run(name, seconds, move, { ease: how = ease, then = quiet } = {}) {
      f.tracks.set(name, { start: f.t, seconds: Math.max(1e-3, seconds), move, how, then });
      move(how(0));
    },
    after(seconds, act) {
      const name = 'after-' + (f.later = (f.later ?? 0) + 1);
      f.run(name, seconds, quiet, { then: act });
      return name;
    },
    spring(name, to, move, { stiff = 170, damp = 13, from = null, push = 0 } = {}) {
      const s = f.springs.get(name) ?? { v: from ?? 0, speed: 0 };
      if (from !== null) s.v = from;
      Object.assign(s, { to, move, stiff, damp, still: false });
      s.speed += push;
      f.springs.set(name, s);
      move(s.v);
    },
    stop(name) {
      const track = f.tracks.get(name);
      if (track) {
        f.tracks.delete(name);
        track.move(track.how(1));
        track.then();
      }
      const s = f.springs.get(name);
      if (s) rest(s);
    },
    turnTo(turn, seconds = 0.7) {
      const from = f.spin.clone();
      const to = new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn));
      f.run('turning', seconds, (p) => { f.spin.copy(from).slerp(to, p); });
    },
    kept: [],
    warm(object) {
      f.kept.push(object);
      return object;
    },
    forget: (name) => f.tracks.delete(name),
    busy: () => f.tracks.size > 0 || [...f.springs.values()].some((s) => !s.still),
    say(name, ...given) {
      const act = spec.sound?.[name];
      if (!act) return;
      all.said?.(f, name);
      const s = voice();
      if (s) act(s, ...given);
    },
    found: () => all.found(spec.id),
    other: (id) => all.by.get(id) ?? null,
    has: (id) => all.known.has(id),
    poke: (what) => spec.told?.(f, what),
    drop: () => all.put(f),
    solids: () => solids(f.room.group),
    release() {
      f.held = false;
      f.over = null;
      if (all.hand === f) all.hand = null;
      if (f.drive.hand?.find === f) f.drive.hand = null;
      f.k = f.from = 0;
      f.since = -10;
      f.lifted = false;
      f.loose = true;
    },
    home() {
      f.loose = false;
      f.body.position.set(0, 0, 0);
      f.body.quaternion.identity();
      f.body.scale.set(1, 1, 1);
    },
    wear({ back }) {
      f.release();
      f.home();
      f.worn = { back };
      f.drive.worn = f.worn;
    },
    unwear() {
      if (f.drive.worn === f.worn) f.drive.worn = null;
      f.worn = null;
    },
    go: (to) => f.drive.go?.(to) ?? false,
    line: () => (typeof spec.line === 'function' ? spec.line(f) : spec.line),
    lineOf(name) {
      const said = spec.parts?.[name];
      return (typeof said === 'function' ? said(f) : said) ?? f.line();
    },
    get hour() { return f.drive.hour ?? 12; },
    get waiting() { return (f.drive.sessions ?? []).find((entry) => entry.status === 'blocked')?.name ?? null; },
  };
  return f;
}

function rest(s) {
  s.v = s.to;
  s.speed = 0;
  s.still = true;
  s.move(s.v);
}
// Move what is on its way. A long frame is taken in short steps, so a spring never flies off.
function stir(f, dt) {
  for (const [name, track] of [...f.tracks]) {
    if (f.tracks.get(name) !== track) continue;
    const p = Math.min(1, (f.t - track.start) / track.seconds);
    if (p >= 1) f.tracks.delete(name);
    track.move(track.how(p));
    if (p >= 1) track.then();
  }
  for (const s of f.springs.values()) {
    if (s.still) continue;
    for (let left = Math.min(dt, 0.25); left > 1e-6; left -= 1 / 240) {
      const step = Math.min(left, 1 / 240);
      s.speed += ((s.to - s.v) * s.stiff - s.speed * s.damp) * step;
      s.v += s.speed * step;
    }
    if (Math.abs(s.to - s.v) < 1e-3 && Math.abs(s.speed) < 1e-2) rest(s);
    else s.move(s.v);
  }
}
// End all that is on its way, at once: its room has gone out of sight.
function calm(f) {
  for (let n = 0; n < 64 && f.tracks.size; n += 1) f.stop(f.tracks.keys().next().value);
  f.tracks.clear();
  for (const s of f.springs.values()) if (!s.still) rest(s);
}

const joined = new THREE.Box3();
const one = new THREE.Box3();
function measure(f) {
  f.body.updateWorldMatrix(true, true);
  const back = f.body.matrixWorld.clone().invert();
  joined.makeEmpty();
  f.body.traverse((child) => {
    if (!child.isMesh || child.userData.unpointed || !child.visible) return;
    // Many of one shape: where they all are, not the shape they share.
    if (child.isInstancedMesh) child.computeBoundingBox();
    else child.geometry.computeBoundingBox();
    const own = child.isInstancedMesh ? child.boundingBox : child.geometry.boundingBox;
    if (own.isEmpty()) return;
    joined.union(one.copy(own).applyMatrix4(new THREE.Matrix4().multiplyMatrices(back, child.matrixWorld)));
  });
  // With nothing of its own to see it is as large as it can be pointed at.
  const [w, h, d] = f.spec.reach ?? [0.06, 0.03, 0.06];
  if (joined.isEmpty()) joined.set(new THREE.Vector3(-w / 2, 0, -d / 2), new THREE.Vector3(w / 2, h, d / 2));
  f.box = joined.clone();
  f.middle = f.box.getCenter(new THREE.Vector3());
  f.size = Math.max(...f.box.getSize(new THREE.Vector3()).toArray());
  if (f.look) f.look.uWide.value = f.size / 2;
}

// One find that fails is left out, said once, and the rest of the ship goes on.
function guard(f, act) {
  try {
    act();
    return true;
  } catch (error) {
    f.broken = error;
    f.body.visible = false;
    if (f.held) putBack(f);
    console.error('find ' + f.id + ': ' + (error.stack ?? error));
    return false;
  }
}

function make(f) {
  f.spec.make(f);
  measure(f);
  // Only its box is pointed at from across the room: what it is made of is far too fine to try each frame.
  f.meshes = [];
  f.body.traverse((child) => {
    child.userData.point = child.raycast;
    child.raycast = quiet;
    if (child.isMesh && !child.userData.unpointed) f.meshes.push(child);
    if (child.isMesh || child.isPoints) child.renderOrder += 1000;   // after the veil, which comes after all the room's own clear things
    if (!child.isMesh) return;
    const own = child.onBeforeRender;
    child.onBeforeRender = function before(...given) {
      own?.apply(this, given);
      const u = child.material.uniforms?.uOver;
      if (!u) return;
      const over = (f.held || f.spec.hold === false) && f.over && f.over === partAt(child) ? 1 : 0;
      if (u.value !== over) {
        u.value = over;
        child.material.uniformsNeedUpdate = true;
      }
    };
  });
  f.box.getSize(f.proxy.scale);
  if (f.spec.reach) f.proxy.scale.set(...f.spec.reach);
  f.proxy.scale.set(...['x', 'y', 'z'].map((axis) => Math.max(0.035, f.proxy.scale[axis] * 1.12)));
  f.proxy.position.copy(f.middle);
  f.dark = shadowOf(f);
}

// What is drawn the first time holds the picture up while its shaders are compiled and its pictures go to the
// graphics card. So a find is made unseen, all of it, its hidden parts too, is made ready a little a frame,
// and only then shown: taking it up costs nothing. (world/hangar.js does the same for a whole room.)
const SLICE = 3;                                    // milliseconds a frame of it
const PIXELS = 1.2e6;                               // and of its pictures: one large one, or several small
const PATIENCE = 10000;                             // milliseconds after which it is shown all the same
function* warming(f, renderer, camera) {
  const { all } = f;
  const things = [];
  const gather = (at) => at.traverse((o) => { if (o.material) things.push(o); });
  gather(f.root);
  f.kept.forEach(gather);
  if (!all.veiled) gather(all.veil);
  all.veiled = true;
  const materials = new Set(things.flatMap((o) => o.material));
  const waits = [];
  for (let i = 0; i < things.length; yield) {
    const until = performance.now() + SLICE;
    do {
      const some = things.slice(i, i + 6);
      i += some.length;
      waits.push(renderer.compileAsync({ traverse: (act) => some.forEach(act), traverseVisible() {} }, camera, f.scene));
    } while (i < things.length && performance.now() < until);
  }
  let done = false;
  Promise.allSettled(waits).then(() => { done = true; });
  for (const end = performance.now() + PATIENCE; !done && performance.now() < end;) yield;
  for (const program of new Set([...materials].map((m) => renderer.properties.get(m).currentProgram))) {
    if (all.sent > SLICE) yield;
    const from = performance.now();
    program?.getUniforms();
    all.sent += performance.now() - from;
  }
  // Its pictures, so much a frame for all the finds together.
  const pictures = new Set();
  for (const m of materials) for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u?.value)]) if (v?.isTexture && !v.isRenderTargetTexture && v.image) pictures.add(v);
  for (const picture of pictures) {
    const large = (picture.image.width ?? 1024) * (picture.image.height ?? 1024);
    while (all.pixels > 0 && all.pixels + large > PIXELS) yield;
    all.pixels += large;
    renderer.initTexture(picture);
  }
}
// A room may show its furniture a piece at a time as it warms up. For a while after it is set down a find looks
// again, and where there is more or less to lie on than there was it is set down anew.
const LOOKS = 12;                                   // times, a second apart
function look(f, t) {
  f.looked = t;
  f.looks -= 1;
  if (f.spec.place.free || f.room.holding() || solids(f.room.group).length === f.among) return;
  settle(f);
}
// Those on their way, each a step further.
function warm(all) {
  all.sent = 0;
  all.pixels = 0;
  for (const [f, steps] of all.warming) {
    let more = false;
    if (!guard(f, () => { more = !steps.next().done; })) more = false;
    if (more) continue;
    all.warming.delete(f);
    f.root.visible = true;
    f.made = !f.broken;
  }
}
const partAt = (object) => {
  for (let at = object; at; at = at.parent) if (at.userData.part) return at.userData.part;
  return null;
};

///////////////
// All of them
///////////////

// Build every find of a list into the ship: nothing but a place to point at, until its room is seen.
export function gather(list, { zones, corridors, scene, found, known }) {
  const all = { by: new Map(), found, known, hand: null, said: null };
  for (const spec of list) {
    const room = roomOf(spec.room, zones, corridors);
    if (!room) throw new Error(`find ${spec.id}: no room ${spec.room}`);
    const f = begin(spec, all);
    f.room = room;
    f.root.position.copy(room.point(spec.place.at));
    room.group.add(f.root);
    all.by.set(spec.id, f);
  }
  all.warming = new Map();
  all.sent = 0;                                     // milliseconds, and pixels, given to it this frame
  all.pixels = 0;
  all.veil = veilOf();
  scene.add(all.veil);
  all.ready = false;
  Promise.resolve(scene.userData.ready).then(() => { all.ready = true; }, () => { all.ready = true; });
  all.put = (f) => putBack(f);
  for (const f of all.by.values()) f.scene = scene;
  return all;
}

// The room falls back into the dark behind what is held up.
function veilOf() {
  const material = new THREE.ShaderMaterial({
    name: 'tardis-find-veil',
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, -0.915, 1.0); }',
    fragmentShader: 'uniform float uDark; varying vec2 vAt; void main() { gl_FragColor = vec4(0.012, 0.008, 0.006, uDark * mix(0.55, 0.9, smoothstep(0.2, 1.35, length(vAt)))); }',
    uniforms: { uDark: { value: 0 } },
    transparent: true,
    depthWrite: false,
  });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  veil.frustumCulled = false;
  veil.visible = false;
  veil.raycast = quiet;
  veil.renderOrder = 900;
  veil.name = 'tardis-find-veil';
  return veil;
}

// Take one to the hand. What is worked where it lies stays there.
export function take(f) {
  const { all } = f;
  if (all.hand && all.hand !== f) putBack(all.hand);
  all.hand = f;
  f.held = true;
  f.since = f.t;
  f.from = f.k;
  f.over = null;
  f.spin.identity();
  f.took = f.drive.feet ? { x: f.drive.feet.x, z: f.drive.feet.z } : null;
  f.spec.taken?.(f);
  f.drive.hand = grasp(f);
}
export function putBack(f) {
  if (!f.held) return;
  f.held = false;
  f.over = null;
  f.since = f.t;
  f.from = f.k;
  if (f.all.hand === f) f.all.hand = null;
  if (f.drive.hand?.find === f) f.drive.hand = null;
  f.spec.left?.(f);
}

// A click on a find, from across the room or in the hand.
export function click(f, part = null) {
  if (!f.made || f.broken) return;
  if (!f.has(f.id)) f.after(1.4, () => {
    // Somewhere in the library a pencil draws it.
    const s = voice();
    if (s) for (let k = 0; k < 6; k += 1) s.noise({ band: 3500 + 800 * Math.sin(k * 2.7), to: 4300, q: 1.6, at: k * 0.13, for: 0.1, loud: 0.07, rise: 0.03, pan: 0.4 });
  });
  f.found();
  f.count += 1;
  if (f.worn) f.worn.back();
  else if (f.loose) f.spec.caught?.(f);
  else if (f.spec.hold !== false && !f.held) take(f);
  else if (f.sonic && f.spec.sonic) f.spec.sonic(f, part);
  else f.spec.work?.(f, part);
}

// What the cabin works while a thing is in the hand (cabin.js drive.hand): the cursor is a fingertip,
// a drag or the arrows turn the thing, a click works what is under the finger.
const point = new THREE.Vector3();
const bit = new THREE.Box3();
const ball = new THREE.Sphere();
const about = new THREE.Quaternion();
function feel(f, finger) {
  let best = null;
  for (const mesh of f.meshes) {
    if (!shown(mesh)) continue;
    const hits = [];
    mesh.userData.point.call(mesh, finger, hits);
    for (const hit of hits) if (!best || hit.distance < best.distance) best = { distance: hit.distance, part: partAt(mesh) };
  }
  f.on = !!best;
  f.over = best?.part ?? null;
  f.finger = finger.ray;
  if (!f.over) {
    // Small parts are hard to point at: the one the finger passes nearest, if it is near.
    let near = 1;
    for (const part of Object.values(f.parts)) {
      if (!shown(part.object)) continue;
      const sphere = bit.setFromObject(part.object).getBoundingSphere(ball);
      if (sphere.radius > 0.03 && best) continue;
      const miss = finger.ray.distanceToPoint(sphere.center) / (Math.min(sphere.radius, 0.012) + 0.003 + part.pad);
      if (miss < near) {
        near = miss;
        f.over = part.name;
      }
    }
  }
  f.on ||= !!f.over || finger.ray.distanceToPoint(f.body.localToWorld(point.copy(f.middle))) < f.size * 0.75;
}
function grasp(f) {
  return {
    find: f,
    get fov() { return f.fov ?? 62; },
    // What the finger is on, for a ray from the eye: the line to show.
    point(finger) {
      feel(f, finger);
      return f.over ? f.lineOf(f.over) : f.line();
    },
    click() {
      if (!f.on && !f.over) putBack(f);
      else click(f, f.over);
    },
    turn(dx, dy) {
      about.setFromEuler(new THREE.Euler(dy, dx, 0, 'XYZ'));
      f.spin.premultiply(about).normalize();
    },
    back: () => putBack(f),
  };
}

const eyeQ = new THREE.Quaternion();
const eyeP = new THREE.Vector3();
const eyeS = new THREE.Vector3();
const heldAt = new THREE.Matrix4();
const rootBack = new THREE.Matrix4();
const toP = new THREE.Vector3();
const toQ = new THREE.Quaternion();
const toS = new THREE.Vector3();
const facing = new THREE.Quaternion();
const middle = new THREE.Vector3();
const still = new THREE.Quaternion();
// Where a find is between its place and the hand.
function carry(f, view) {
  const p = clamp((f.t - f.since) / (f.held ? TAKE : BACK));
  if (f.loose) return;
  f.k = f.from + ((f.held ? 1 : 0) - f.from) * ease(p);
  if (f.k <= 0 || !view) {
    if (f.k <= 0 && f.lifted) {
      f.lifted = false;
      f.body.position.set(0, 0, 0);
      f.body.quaternion.identity();
      f.spec.lain?.(f);
    }
    return;
  }
  f.lifted = true;
  const { hold } = f;
  view.matrixWorld.decompose(eyeP, eyeQ, eyeS);
  const size = hold.size ?? f.size;
  const far = Math.max(NEAREST, size * 1.7);
  f.fov = 62 + (clamp((2 * Math.atan(size / FILLS / 2 / far) * 180) / Math.PI, 16, 62) - 62) * f.k;
  if (hold.face) facing.setFromEuler(new THREE.Euler(...hold.face));
  else facing.setFromEuler(f.flat ? new THREE.Euler(Math.PI / 2 - 0.22, 0, 0) : new THREE.Euler(0.16, 0, 0));
  // It is never quite still in the hand.
  about.setFromEuler(new THREE.Euler(Math.sin(f.t * 0.9) * 0.018, Math.sin(f.t * 0.63 + 1) * 0.024, Math.sin(f.t * 0.5) * 0.01));
  toQ.copy(about).multiply(f.spin).multiply(facing);
  middle.copy(hold.at ? point.set(...hold.at) : f.middle).applyQuaternion(toQ);
  toP.set((hold.off?.[0] ?? 0) * size - middle.x, (hold.off?.[1] ?? 0) * size - middle.y + Math.sin(f.t * 1.1) * size * 0.006, -far - middle.z);
  toP.applyQuaternion(eyeQ).add(eyeP);
  toQ.premultiply(eyeQ);
  heldAt.compose(toP, toQ, toS.set(1, 1, 1));
  rootBack.copy(f.root.matrixWorld).invert();
  heldAt.premultiply(rootBack).decompose(toP, toQ, toS);
  f.body.position.set(0, 0, 0).lerp(toP, f.k).addScaledVector(f.lies ?? UP, 0.05 * Math.sin(f.k * Math.PI));
  f.body.quaternion.copy(still).slerp(toQ, f.k);
}

const world = new THREE.Vector3();
const studioQ = new THREE.Quaternion();
const studioM = new THREE.Matrix4();
// Fill in the find's look: its light where it lies, the hand's own light as it comes near.
function shine(f, view) {
  const { look, rest: at } = f;
  const { drive } = f;
  look.uTime.value = f.t % 1000;
  look.uHand.value = f.k;
  look.uFront.value = f.k > 0.02 ? 1 : 0;
  look.uKey.value.copy(at.key);
  look.uAir.value.copy(at.air);
  if (!f.room.closet) {
    const flying = f.spec.room === 'console' ? (drive.flight ?? 0) : 0;
    if (flying) {
      look.uKey.value.lerp(TEAL, 0.5 * flying);
      look.uAir.value.lerp(point2.copy(TEAL).multiplyScalar(0.3), 0.5 * flying);
    }
    if (drive.cloister) look.uKey.value.lerp(BELL, 0.6 * toll(f.t));
  }
  if (f.k > 0) {
    look.uKey.value.lerp(HAND_KEY, f.k * 0.85);
    look.uAir.value.lerp(HAND_AIR, f.k * 0.85);
  }
  studioQ.copy(at.studio);
  if (f.k > 0 && view) studioQ.slerp(still2.setFromRotationMatrix(view.matrixWorld).invert(), f.k);
  look.uStudio.value.setFromMatrix4(studioM.makeRotationFromQuaternion(studioQ));
  // The glint: now and then, never two at once, not in the hand.
  const beat = GLINT * (0.8 + 0.5 * hash(f.id.length + f.id.charCodeAt(0)));
  const since = (f.t + beat * hash(f.id.charCodeAt(1) ?? 3)) % beat;
  look.uSweep.value = f.k > 0.02 || since > 0.9 ? -9 : -2.3 + (since / 0.9) * 4.6;
}
const point2 = new THREE.Color();
const still2 = new THREE.Quaternion();

// Every frame: only those whose room is in sight and that are near enough to be seen. A find is made
// the first time that is so, the nearest first and one to a frame, and set down on what is drawn there.
export function run(all, t, drive, sonic = null) {
  const view = drive.view ?? null;
  const feet = drive.feet;
  if (view) eyeP.setFromMatrixPosition(view.matrixWorld);
  else if (feet) eyeP.set(feet.x, feet.y + 1.7, feet.z);
  const eyeX = eyeP.x, eyeY = eyeP.y, eyeZ = eyeP.z;
  let next = null;
  let nearest = Infinity;
  for (const f of all.by.values()) {
    if (f.broken) continue;
    f.dt = Math.min(0.1, Math.max(0, t - f.t));
    f.t = t;
    f.drive = drive;
    f.sonic = sonic;
    const seen = f.room.group.visible && shown(f.room.group);
    f.root.getWorldPosition(world);
    const far = Math.hypot(world.x - eyeX, world.y - eyeY, world.z - eyeZ);
    if (!f.held && !f.worn && (!seen || far > (f.spec.far ?? SEEN_FROM) + (f.loose ? 20 : 0))) {
      if (f.awake) {
        calm(f);
        if (f.loose) f.home();
        f.k = 0;
        f.from = 0;
        carry(f, null);
        f.awake = false;
      }
      f.body.visible = false;
      if (f.dark) f.dark.visible = false;
      continue;
    }
    if (!f.made) {
      if (far < nearest && !all.warming.has(f) && !f.room.holding()) {
        nearest = far;
        next = f;
      }
      continue;
    }
    if (f.settledReady !== all.ready && !f.lifted && !f.room.holding()) {
      f.settledReady = all.ready;
      settle(f);                                    // again, on the models read after the ship was built
    }
    if (f.looks > 0 && !f.lifted && !f.held && !f.worn && !f.loose && f.k === 0 && t > f.looked + 1) look(f, t);
    f.awake = true;
    f.body.visible = true;
    // A step away puts it back.
    if (f.held && f.took && feet && Math.hypot(feet.x - f.took.x, feet.z - f.took.z) > STEP) putBack(f);
    if (f.held && !seen) putBack(f);
    carry(f, view);
    shine(f, view);
    if (!guard(f, () => stir(f, f.dt))) continue;
    f.body.worldToLocal(f.eye.set(eyeX, eyeY, eyeZ));
    if (f.spec.hold === false && f.spec.parts) {
      if (drive.finger && !all.hand && far < 4) feel(f, drive.finger);
      else f.over = null;
    }
    if (!guard(f, () => f.spec.every?.(f, f.dt))) continue;
    if (f.dark) {
      f.dark.visible = f.k < 0.98 && !f.loose && !f.worn;
      f.dark.material.opacity = 0.85 * (1 - f.k) ** 2;
    }
  }
  // The next one, once those before it are nearly done.
  if (next && all.warming.size < 3 && guard(next, () => make(next))) {
    next.settledReady = all.ready;
    settle(next);
    next.made = !drive.renderer;
    if (drive.renderer) {
      next.root.visible = false;
      all.warming.set(next, warming(next, drive.renderer, view));
    }
  }
  if (all.warming.size) warm(all);
  let k = 0;
  for (const f of all.by.values()) if (f.awake && f.k > k) k = f.k;
  all.veil.visible = k > 0.01;
  all.veil.material.uniforms.uDark.value = k * 0.82;
  if (drive.hand?.find && !drive.hand.find.held) drive.hand = null;
}

// The controls the cabin points at: each find, and for one worked where it lies, its parts, which
// come first, as the nearer thing wins.
export const controlsOf = (list) => list.map((spec) => ({
  id: `find-${spec.id}`,
  part: `find:${spec.id}`,
  kind: 'find',
  label: typeof spec.line === 'string' ? spec.line : spec.name,
  seconds: 0.05,
  tip(parts) {
    const f = parts?.all?.by.get(spec.id);
    if (!f?.made) return undefined;
    return spec.hold === false && f.over ? f.lineOf(f.over) : f.line();
  },
  move(p, parts, state) {
    const f = parts?.all?.by.get(spec.id);
    if (!f || f.worked === state.count) return;
    f.worked = state.count;
    click(f, spec.hold === false ? f.over ?? null : null);
  },
}));
