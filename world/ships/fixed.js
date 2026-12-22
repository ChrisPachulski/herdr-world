// A room's fixed parts, joined ahead of time. A ship's room code gathers the pieces that never move
// and share a finish and joins each lot into one mesh (a pile's done(), the bridge's bake()): most
// of the work of building a room, done in one go as the owner boards. Here every join asks join()
// for its geometry, and a ship that keeps its rooms (keptRooms) hands back what
// world/ships/rooms.mjs stored for it in rooms.glb, so its pieces are never made. The room code
// still runs, and everything that moves, lights up or is written on is still made by it.
//
// A join is stored with how many finishes and pieces went into it and where they stood. One that
// is not the same any more, or is not stored, or whose file is not read yet, is made in code.
import { THREE } from '../../storyboard/rig.js';
import { bytesOf } from '../blender/materials.js';
import { parse } from './glb.js';

let now = null;                                     // the room being built: { joins, at, missed, kept }

// The geometry of each finish of a join, in order: the stored ones, or make()'s. like is
// { finishes, pieces, mark }, mark a number worked out from where the pieces stand (markOf). One
// that is joined again into a bigger mesh is not stored: it comes as a function that makes it.
export function join(like, make) {
  if (!now) return make();
  const stored = now.joins?.[now.at];
  now.at += 1;
  if (stored && alike(stored.like, like)) {
    let all = null;
    return stored.geometries.map((geometry, i) => (geometry ? shared(geometry) : () => (all ??= make())[i]));
  }
  if (now.joins) now.missed += 1;
  const geometries = make();
  now.kept?.push({ like, geometries });
  return geometries;
}
const alike = (a, b) => a.finishes === b.finishes && a.pieces === b.pieces && Math.abs(a.mark - b.mark) <= 1e-3 + Math.abs(a.mark) * 1e-6;

// Its own geometry over the same numbers, so that one room let go does not empty the next.
function shared(geometry) {
  const own = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
  return own.setIndex(geometry.index);
}

// One number for a list of numbers, in order.
export function markOf(numbers, from = 0) {
  let mark = from;
  for (let i = 0; i < numbers.length; i += 1) mark += (1 + (i % 7)) * numbers[i];
  return mark;
}

// A piece may be given as a function that makes its geometry, called only if it is needed.
export const made = (geometry) => (typeof geometry === 'function' ? geometry() : geometry);

// A mesh whose geometry is made the first time anything asks for it: one that is joined into a
// stored mesh never is.
const NONE = new THREE.BufferGeometry();
export function pending(make, material) {
  const mesh = new THREE.Mesh(NONE, material);
  const own = (value) => Object.defineProperty(mesh, 'geometry', { value, writable: true, enumerable: true, configurable: true });
  Object.defineProperty(mesh, 'geometry', {
    enumerable: true,
    configurable: true,
    get() {
      own(make());
      return mesh.geometry;
    },
    set: own,
  });
  return mesh;
}

// The rooms a ship keeps at url. read() fetches them, once, and never fails: without them the
// rooms are made in code. build(make) runs a room's build with what has been read by then.
export function keptRooms(url) {
  let joins = null;
  let reading = null;
  const last = { stored: 0, missed: 0 };            // of the last build, for checks: joins read, and joins made in code all the same
  return {
    last,
    read() {
      reading ??= bytesOf(url).then((bytes) => { joins = joinsOf(bytes); }).catch((error) => console.warn('WARNING: rooms are built in code:', error));
      return reading;
    },
    build(make) {
      if (now) return make();                       // recorded from outside (record)
      now = { joins, at: 0, missed: 0, kept: null };
      try {
        return make();
      } finally {
        last.stored = joins?.length ?? 0;
        last.missed = now.missed;
        now = null;
      }
    },
  };
}

// Every join a build makes in code, in order: what rooms.mjs stores.
export function record(make) {
  now = { joins: null, at: 0, missed: 0, kept: [] };
  try {
    make();
    return now.kept;
  } finally {
    now = null;
  }
}

// A stored file's joins: a node each, named 'finishes pieces mark', with a node for each finish
// that is still in the room once it is built (named by its number).
function joinsOf(bytes) {
  return parse(bytes, () => null).map((node) => {
    const [finishes, pieces, mark] = node.name.split(' ').map(Number);
    const geometries = Array.from({ length: finishes }, () => null);
    for (const child of node.children) geometries[Number(child.name)] = child.geometry;
    return { like: { finishes, pieces, mark }, geometries };
  });
}
