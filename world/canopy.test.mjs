// Checks on boarding a ship whose way in is a canopy (cabin.js enter(), stand() and stepAboard(),
// voyage.js board()): F, a click or B sets the owner down aboard with the doors shut, standing
// where boardingSpot puts them, at the spawn of the area the ship's interior.boardingArea names, or
// in the helm seat. A canopy ship is one whose way in, shut, closes over the helm seat: a ray
// straight up from the seat's eye meets a part that the doors move. For each, the ship is built as
// the page builds it, the hull in the room's coordinates, the doors put shut and the ship's idle
// run on for a few seconds with the owner where boarding puts them; then, wherever the canopy is
// down, the eye is under it, a ray straight up meeting it; nothing drawn is within a head over
// the eye; and the canopy as it stands comes nowhere within a head of the eye. The Wasp and the
// Halo, standing where boardingSpot puts them under the shut canopy, show what the check catches:
// it is why both are boarded into the seat.
//
//   node --test world/canopy.test.mjs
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

const { THREE } = await import('../storyboard/rig.js');
const { SHIPS, buildShip } = await import('./ships/index.js');
const { boardingSpot, grownAt, hullMap, placeAt } = await import('./floorplan.js');
const { workAt } = await import('./cabin.js');

const HEAD = 0.12;    // the top of the head over the eye, and its reach round it
const TALL = 1.7;     // the eye's height on foot (cabin.js)
const SETTLE = 3;     // seconds of the ship's idle run after boarding
const STEP = 1 / 30;  // one frame
const UP = new THREE.Vector3(0, 1, 0);

// Every way out from the eye: the faces, edges and corners of a cube round it.
const ROUND = [];
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) ROUND.push(new THREE.Vector3(x, y, z).normalize());

// The ships with a canopy, as the code says, and the same named here: a new canopy ship joins
// the first list and fails the check against the second until it is named.
const NAMED = ['arwing', 'halo', 'invisiblejet', 'kestrel', 'lancer', 'manta', 'tie', 'wasp'];

const helmOf = (interior) => workAt(interior).seat;
const drawn = (object) => {
  for (let at = object; at; at = at.parent) if (!at.visible) return false;
  return [].concat(object.material).some((material) => material.visible !== false);
};

// The ship as the page builds it: the hull, its cockpit fittings and the room, the hull put in
// the room's coordinates by the threshold. The parts the doors move are found by working them open
// and shut; the shut canopy is those. Faces are taken from both sides, as an eye inside a shell
// meets the backs of its faces.
function aboard(spec) {
  const { interior } = spec;
  const map = hullMap(interior.plan);
  const craft = buildShip(spec.id);
  const { parts, paint } = craft.userData;
  const room = new THREE.Scene();
  const roomParts = interior.build(room, paint) ?? {};
  const fittings = spec.cockpit?.(new THREE.Group(), paint, parts) ?? {};
  craft.matrixAutoUpdate = false;
  craft.matrix.makeTranslation(...map.room)
    .multiply(new THREE.Matrix4().makeScale(map.scale, map.scale, map.scale))
    .multiply(new THREE.Matrix4().makeRotationY(map.turn))
    .multiply(new THREE.Matrix4().makeTranslation(-map.ship[0], -map.ship[1], -map.ship[2]));
  const all = new THREE.Group();
  all.add(craft, room);
  const meshes = [];
  all.traverse((child) => {
    if (!child.isMesh) return;
    meshes.push(child);
    for (const material of [].concat(child.material)) material.side = THREE.DoubleSide;
  });
  const pose = () => {
    all.updateMatrixWorld(true);
    return meshes.map((mesh) => mesh.matrixWorld.clone());
  };
  interior.doors(1, parts, roomParts);
  const open = pose();
  interior.doors(0, parts, roomParts);
  const shut = pose();
  const canopy = meshes.filter((mesh, i) => !open[i].equals(shut[i]));
  const ray = new THREE.Raycaster();
  // The nearest drawn face of `among` along `way` from `eye`, in metres, or null.
  const along = (eye, way, among) => {
    ray.set(new THREE.Vector3(...eye), way);
    return ray.intersectObjects(among.filter(drawn), false)[0]?.distance ?? null;
  };
  return { map, parts, fittings, roomParts, meshes, canopy, along, shut, pose };
}

// Whether the ship's way in, shut, closes over the helm seat.
function closesOverHelm(spec) {
  const helm = spec.interior?.doors && spec.interior.entry === 'walk' ? helmOf(spec.interior) : null;
  if (!helm) return false;
  const { along, canopy } = aboard(spec);
  return along(helm.eye, UP, canopy) !== null;
}

// Where boarding puts the owner, as cabin.js does: the helm seat for 'helm', the spawn of another
// area the ship names, or else boardingSpot; standing, the eye at the owner's height over the
// floor there (grown in a room bigger than its hull). `standing` leaves the ship's own choice aside.
function landing(spec, map, standing = false) {
  const { interior } = spec;
  const { plan } = interior;
  const area = standing ? null : interior.boardingArea?.(plan.porch?.stand ?? [0, 0, 0]) ?? null;
  if (area === 'helm') {
    const { seat, at, facing } = workAt(interior);
    const feet = { x: at[0], y: placeAt(plan, at[0], at[2], at[1], true)?.y ?? at[1], z: at[2], yaw: facing, pitch: 0 };
    return { mode: 'seated in the helm', feet, eye: seat.eye, seated: true };
  }
  const spot = area ? (plan.areas.find((entry) => entry.id === area) ?? plan.areas[0]).spawn : boardingSpot(plan, map);
  const [x, y, z] = spot.at;
  const feet = { x, y: placeAt(plan, x, z, y, true)?.y ?? y, z, yaw: spot.facing ?? 0, pitch: 0 };
  const grown = map.scale === 1 ? 1 : grownAt(plan.threshold, map, (plan.threshold.out ?? 0) + map.turn, feet.x, feet.y, feet.z);
  const eye = [feet.x, feet.y + (plan.eyeAt?.(feet, TALL * grown) ?? TALL * grown), feet.z];
  return { mode: area ? `standing in ${area}` : 'standing just inside', feet, eye, seated: false };
}

// Board the ship and measure the canopy round the eye once it has settled: whether the canopy is
// still shut, how far up it is over the eye (null when a ray straight up misses it), how near
// anything drawn is over the eye, and how near the canopy comes to the eye any way round.
function board(spec, standing = false) {
  const ship = aboard(spec);
  const { interior } = spec;
  const where = landing(spec, ship.map, standing);
  const zone = placeAt(interior.plan, where.feet.x, where.feet.z, where.feet.y, true)?.zone ?? null;
  const drive = { t: 0, flight: 0, phase: 'docked', shake: 0, kick: Infinity, cloister: false, screen: 'idle', sessions: [], ajar: 0, zone, outside: 'hangar', sky: null, feet: where.feet, seated: where.seated, where: 'room' };
  for (let t = 0; t <= SETTLE + 1e-9; t += STEP) {
    drive.t = t;
    spec.idle?.(t, ship.parts, ship.fittings, ship.roomParts, drive);
  }
  const now = ship.pose();
  const shut = ship.canopy.every((mesh) => now[ship.meshes.indexOf(mesh)].equals(ship.shut[ship.meshes.indexOf(mesh)]));
  const near = ROUND.map((way) => ship.along(where.eye, way, ship.canopy)).filter((gap) => gap !== null);
  return {
    ...where,
    shut,
    over: ship.along(where.eye, UP, ship.canopy),
    above: ship.along(where.eye, UP, ship.meshes),
    nearest: near.length ? Math.min(...near) : null,
  };
}

// Inside the canopy and never through it: under it wherever it is down, with a head's room over
// the eye and round it.
function inside(seen) {
  if (seen.shut && seen.over === null) return false;
  if (seen.above !== null && seen.above < HEAD) return false;
  return seen.nearest === null || seen.nearest >= HEAD;
}
const told = (seen) => `${seen.mode} at ${seen.eye.map((v) => v.toFixed(2)).join(', ')}, the canopy ${seen.shut ? 'shut' : 'up'}: ${seen.over === null ? 'not over the eye' : `${seen.over.toFixed(3)} m over it`}, the nearest face over it ${seen.above?.toFixed(3) ?? 'none'} m, the canopy at its nearest ${seen.nearest?.toFixed(3) ?? 'nowhere near'} m`;

const CANOPIED = SHIPS.filter(closesOverHelm).map((spec) => spec.id);

test('the ships whose way in shuts over the helm seat are the canopy ships named here, and every seat under a canopy is one of them', () => {
  assert.deepEqual([...CANOPIED].sort(), NAMED);
  for (const spec of SHIPS) {
    const open = (spec.interior?.controls ?? []).some((control) => control.act === 'sit' && control.seat?.open);
    if (open) assert.ok(CANOPIED.includes(spec.id), `${spec.id} has a seat under a canopy (seat.open) but its way in does not shut over the helm`);
  }
});

for (const id of CANOPIED) {
  test(`boarding ${id} puts the eye inside its canopy, never through it`, () => {
    const seen = board(SHIPS.find((spec) => spec.id === id));
    assert.ok(inside(seen), told(seen));
  });
}

// What the check is for: standing where boardingSpot puts them, under the shut canopy, the Wasp's
// and the Halo's eye is above the canopy, which is why both are boarded into the seat.
for (const id of ['wasp', 'halo']) {
  test(`standing just inside ${id} with the canopy shut, the check finds the eye through it`, () => {
    const seen = board(SHIPS.find((spec) => spec.id === id), true);
    assert.equal(seen.shut, true, 'the canopy is shut over the owner on foot');
    assert.equal(seen.over, null, told(seen));
    assert.equal(inside(seen), false, told(seen));
  });
}
