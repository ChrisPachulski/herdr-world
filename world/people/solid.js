// A ship's solid as a map of its own, for its pilots (pilots.js): where on the floor round it, and
// how high over that floor, any part of its hull is. It is worked out from the hull's own triangles
// in the hull's own frame, each mesh's matrix composed up to the hull from the parts' own local
// matrices, so it never leans on a world matrix three last worked out for a frame, nor on the hull
// being shown: cabin.js hides the whole hull while the owner sits inside it, and rays through
// what is drawn (facing.js hullStruck) then struck nothing, so a pilot made meanwhile took the
// whole footprint for clear floor. Below the hull a part that is hidden is not drawn, and is left
// out until it is shown; light (a glow, a flame, a plume drawn added onto what is behind it) and
// skinned figures are never solid.
//
// The floor round the hull is cut into CELL-metre squares, and each square holds a 16-bit mask
// of the SLAB-metre slabs over it that some part of the hull reaches into, from the floor up; the
// last bit is anything over 3.75 m. Every triangle is cut exactly into the strips of squares it
// crosses and each strip into its squares (draw), and each square it touches is marked with every
// slab from the lowest to the highest of the triangle over that square; a square it only meets
// at its edge is left to the square beside it, which holds that edge too. So a square the hull
// touches anywhere is marked: the map can only say too much, never too little.
// Hull within GROUND of the floor (a plate it stands on) is no obstacle.
//
// A part that moves, appears or is shown after the map was made (a ramp let down, a door) is
// found by the map's signature, the pose of every mesh under the hull relative to it, its being
// shown below the hull and the floor's height in the hull's frame, which the pilots look at twice
// a second (refreshSolid): the part is drawn into the map where it is now, and nothing is ever
// rubbed out of it, so a ramp that came down and went up again stays blocked. Each change puts
// the map's version up, and the pilots of its ship work out their places again.
import { THREE } from '../../storyboard/rig.js';

export const CELL = 0.1;                            // metres: the side of a square of the floor
export const SLAB = 0.25;                           // metres: the height of a slab
export const SLABS = 16;                            // slabs a square holds; the last is everything over (SLABS - 1) * SLAB
export const GROUND = 0.03;                         // metres: hull this near the floor is not in the way
const PAD = 2;                                      // metres of map kept round what is marked, so a part that moves a little fits

// Light, not matter, as facing.js reads it: every material drawn added onto what is behind it.
const isLight = (material) => [material].flat().every((m) => m.blending === THREE.AdditiveBlending);

// Where the hull is in the world now: its matrix worked out afresh from its own and its parents'
// (never the one last drawn), the inverse, its turn about the upright and a key that changes when
// it moves.
export function poseOf(hull) {
  hull.updateWorldMatrix(true, false);
  const matrix = hull.matrixWorld.clone();
  const inverse = matrix.clone().invert();
  const e = matrix.elements;
  const yaw = Math.atan2(e[8], e[0]);               // the hull's +z (its nose) turned from the world's
  const key = [e[0], e[2], e[8], e[10], e[12], e[13], e[14]].map((v) => v.toFixed(3)).join();
  return { matrix, inverse, yaw, key };
}

// A point of the world in the hull's own frame: [x, y, z].
const at = new THREE.Vector3();
export function localOf(pose, x, y, z) {
  at.set(x, y, z).applyMatrix4(pose.inverse);
  return [at.x, at.y, at.z];
}

// The floor's height in the hull's frame, from its height in the world, under the hull's middle.
function floorIn(pose, y) {
  const e = pose.matrix.elements;
  return localOf(pose, e[12], y, e[14])[1];
}

// Every mesh under the hull, with its matrix relative to the hull (composed from the local
// matrices, made afresh as it goes) and whether it is drawn: shown itself and every part between
// it and the hull. The hull's own visible flag, and its parents', are not looked at. counted(object),
// when given, says of a hidden part that it counts as shown all the same (a room's zone groups, which
// the cabin hides and shows frame by frame as the owner's eye sees into them: aboard.js).
function partsOf(hull, counted = null) {
  const out = [];
  const visit = (object, matrix, shown) => {
    if (object.isMesh && !object.isSkinnedMesh && !isLight(object.material)) out.push({ mesh: object, matrix, shown });
    for (const child of object.children) {
      if (child.matrixAutoUpdate) child.updateMatrix();
      visit(child, matrix.clone().multiply(child.matrix), shown && (child.visible || !!counted?.(child)));
    }
  };
  visit(hull, new THREE.Matrix4(), true);
  return out;
}

// What a mesh's signature is made of: its matrix to the hull, whether it is drawn, its geometry and
// its copies' matrices (an instanced mesh).
function signOf(part) {
  const { mesh } = part;
  return { e: Float64Array.from(part.matrix.elements), shown: part.shown, geometry: mesh.geometry.id, copies: mesh.isInstancedMesh ? mesh.count + ':' + mesh.instanceMatrix.version : '' };
}
function sameSign(a, b) {
  if (a.shown !== b.shown || a.geometry !== b.geometry || a.copies !== b.copies) return false;
  for (let i = 0; i < 16; i += 1) if (Math.abs(a.e[i] - b.e[i]) > 1e-5) return false;
  return true;
}

// The box of a part's triangles in the hull's frame, [minX, minZ, maxX, maxZ].
function boxOf(part) {
  const geometry = part.mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = new THREE.Box3();
  const copy = new THREE.Matrix4();
  const one = new THREE.Box3();
  const copies = part.mesh.isInstancedMesh ? part.mesh.count : 1;
  for (let c = 0; c < copies; c += 1) {
    if (part.mesh.isInstancedMesh) part.mesh.getMatrixAt(c, copy);
    else copy.identity();
    one.copy(geometry.boundingBox).applyMatrix4(copy.premultiply(part.matrix));
    box.union(one);
  }
  return box.isEmpty() ? null : [box.min.x, box.min.z, box.max.x, box.max.z];
}

// The map grown, if it must be, to hold [minX, minZ, maxX, maxZ] with PAD to spare.
function room(solid, [x0, z0, x1, z1]) {
  const lo = [Math.floor(x0 / CELL), Math.floor(z0 / CELL)];
  const hi = [Math.floor(x1 / CELL), Math.floor(z1 / CELL)];
  if (solid.mask && lo[0] >= solid.ox && lo[1] >= solid.oz && hi[0] < solid.ox + solid.nx && hi[1] < solid.oz + solid.nz) return;
  const pad = Math.ceil(PAD / CELL);
  const ox = Math.min(lo[0], solid.mask ? solid.ox : Infinity) - pad;
  const oz = Math.min(lo[1], solid.mask ? solid.oz : Infinity) - pad;
  const nx = Math.max(hi[0], solid.mask ? solid.ox + solid.nx - 1 : -Infinity) + pad - ox + 1;
  const nz = Math.max(hi[1], solid.mask ? solid.oz + solid.nz - 1 : -Infinity) + pad - oz + 1;
  const mask = new Uint16Array(nx * nz);
  if (solid.mask) for (let i = 0; i < solid.nx; i += 1) mask.set(solid.mask.subarray(i * solid.nz, (i + 1) * solid.nz), (i + solid.ox - ox) * nz + (solid.oz - oz));
  Object.assign(solid, { ox, oz, nx, nz, mask });
}

// The polygon in src (n points, x y z each) less what lies past value along axis (0 for x, 2 for
// z), keeping the side below it (above when up), into dst; gives how many points it keeps.
function cut(src, n, axis, value, up, dst) {
  let m = 0;
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    const a = src[i * 3 + axis];
    const b = src[j * 3 + axis];
    const inA = up ? a >= value : a <= value;
    const inB = up ? b >= value : b <= value;
    if (inA) {
      dst[m * 3] = src[i * 3];
      dst[m * 3 + 1] = src[i * 3 + 1];
      dst[m * 3 + 2] = src[i * 3 + 2];
      m += 1;
    }
    if (inA !== inB) {
      const t = (value - a) / (b - a);
      for (let c = 0; c < 3; c += 1) dst[m * 3 + c] = src[i * 3 + c] + (src[j * 3 + c] - src[i * 3 + c]) * t;
      m += 1;
    }
  }
  return m;
}
// The squares from low to high along one way: a square the span only meets at its edge is left
// to the square beside it, which holds that edge too (a hundredth of a millimetre is let go, for
// the float32 of a model's points). A span that is no more than a point on an edge (a wall standing
// on the line between two squares) takes the square behind the face, the way facing (its normal's
// sign along this way) does not look.
function span(low, high, facing) {
  const from = Math.floor(low / CELL + 1e-4);
  const to = Math.ceil(high / CELL - 1e-4) - 1;
  if (to >= from) return [from, to];
  return facing > 0 ? [to, to] : [from, from];
}
const TRI = new Float64Array(3 * 3);
const STRIP = [new Float64Array(3 * 8), new Float64Array(3 * 8)];
const SQUARE = [new Float64Array(3 * 10), new Float64Array(3 * 10)];

// One part drawn into the map where it is now. Each triangle is cut into the strips of squares
// it crosses and each strip into its squares, so every square it touches is marked, with the slabs
// from the lowest to the highest of it over that square, and no square it misses. Gives whether
// it marked anything the map did not hold already. A part may be drawn a share at a time: from
// is the first of its triangles (counted over all its copies) to draw, and it stops after count;
// solid.next is where it stopped, or -1 once it has drawn the last.
function draw(solid, part, from = 0, count = Infinity) {
  solid.next = -1;
  const box = from ? true : boxOf(part);
  if (!box) return false;
  if (box !== true) room(solid, box);
  const { mask, ox, oz, nz, floor } = solid;
  let grew = false;
  const put = (at, bits) => {
    if ((mask[at] | bits) === mask[at]) return;
    mask[at] |= bits;
    grew = true;
  };
  const geometry = part.mesh.geometry;
  const position = geometry.attributes.position;
  const index = geometry.index;
  const total = index ? index.count : position.count;
  const copies = part.mesh.isInstancedMesh ? part.mesh.count : 1;
  const m = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const plain = !position.isInterleavedBufferAttribute && !position.normalized && position.itemSize === 3;
  const points = position.array;
  const order = index?.array;
  const bitsOf = (low, high) => {
    const top = high - floor;
    if (top < GROUND) return 0;
    const s0 = Math.min(SLABS - 1, Math.max(0, Math.floor((Math.max(low - floor, GROUND)) / SLAB)));
    const s1 = Math.min(SLABS - 1, Math.max(s0, Math.ceil(top / SLAB - 1e-9) - 1));
    return ((1 << (s1 + 1)) - 1) & ~((1 << s0) - 1);
  };
  const each = Math.floor(total / 3);
  const end = Math.min(each * copies, from + count);
  for (let copy = Math.floor(from / each); copy < copies && copy * each < end; copy += 1) {
    if (part.mesh.isInstancedMesh) part.mesh.getMatrixAt(copy, m);
    else m.identity();
    m.premultiply(part.matrix);
    for (let t = Math.max(0, from - copy * each) * 3; t + 2 < total && copy * each + t / 3 < end; t += 3) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const e = m.elements;
      for (let c = 0; c < 3; c += 1) {
        const at = order ? order[t + c] : t + c;
        let px, py, pz;
        if (plain) {
          px = points[at * 3];
          py = points[at * 3 + 1];
          pz = points[at * 3 + 2];
        } else {
          v.fromBufferAttribute(position, at);
          px = v.x;
          py = v.y;
          pz = v.z;
        }
        const w = 1 / (e[3] * px + e[7] * py + e[11] * pz + e[15]);
        const x = (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w;
        const y = (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w;
        const z = (e[2] * px + e[6] * py + e[10] * pz + e[14]) * w;
        TRI[c * 3] = x;
        TRI[c * 3 + 1] = y;
        TRI[c * 3 + 2] = z;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
      if (!(x1 - x0 < 1e6) || !(z1 - z0 < 1e6) || y1 - floor < GROUND) continue;
      const nx = (TRI[4] - TRI[1]) * (TRI[8] - TRI[2]) - (TRI[5] - TRI[2]) * (TRI[7] - TRI[1]);
      const nzz = (TRI[3] - TRI[0]) * (TRI[7] - TRI[1]) - (TRI[4] - TRI[1]) * (TRI[6] - TRI[0]);
      const [i0, i1] = span(x0, x1, nx);
      const [k0, k1] = span(z0, z1, nzz);
      // Within one square, or one row of them, the triangle's own heights do.
      if (i0 === i1 && k0 === k1) {
        put((i0 - ox) * nz + (k0 - oz), bitsOf(y0, y1));
        continue;
      }
      for (let i = i0; i <= i1; i += 1) {
        let n = cut(TRI, 3, 0, i * CELL, true, STRIP[0]);
        n = cut(STRIP[0], n, 0, (i + 1) * CELL, false, STRIP[1]);
        if (!n) continue;
        const strip = STRIP[1];
        let a = Infinity, b = -Infinity;
        for (let p = 0; p < n; p += 1) {
          a = Math.min(a, strip[p * 3 + 2]);
          b = Math.max(b, strip[p * 3 + 2]);
        }
        const [r0, r1] = span(a, b, nzz);
        for (let k = r0; k <= r1; k += 1) {
          let q = cut(strip, n, 2, k * CELL, true, SQUARE[0]);
          q = cut(SQUARE[0], q, 2, (k + 1) * CELL, false, SQUARE[1]);
          if (!q) continue;
          let low = Infinity, high = -Infinity;
          for (let p = 0; p < q; p += 1) {
            low = Math.min(low, SQUARE[1][p * 3 + 1]);
            high = Math.max(high, SQUARE[1][p * 3 + 1]);
          }
          const bits = bitsOf(low, high);
          if (bits) put((i - ox) * nz + (k - oz), bits);
        }
      }
    }
  }
  if (end < each * copies) solid.next = end;
  return grew;
}

// How many triangles a part has over all its copies.
function trianglesOf(part) {
  const geometry = part.mesh.geometry;
  const each = Math.floor((geometry.index ? geometry.index.count : geometry.attributes.position.count) / 3);
  return each * (part.mesh.isInstancedMesh ? part.mesh.count : 1);
}

// The map of a hull standing on a floor floorY high in the world, made now from all of it that
// is drawn: { hull, floor, version, ox, oz, nx, nz, mask, signs, ms }. counted: as partsOf.
export function solidOf(hull, floorY, { counted = null } = {}) {
  const started = now();
  const solid = { hull, floor: floorIn(poseOf(hull), floorY), version: 1, ox: 0, oz: 0, nx: 0, nz: 0, mask: null, signs: new Map(), counted };
  room(solid, [0, 0, 0, 0]);
  for (const part of partsOf(hull, counted)) {
    solid.signs.set(part.mesh, signOf(part));
    if (part.shown) draw(solid, part);
  }
  solid.ms = now() - started;
  return solid;
}

// The map of a hull made a share at a time, so one big hull does not hold up a frame: build(count)
// draws up to count more of its triangles (counted over every copy of each part) and gives the
// solid once the last is drawn, else null. The share is counted in triangles, never in time, so
// how far a map has got after so many calls does not hang on how fast the machine is. Each part's signature is taken as it is drawn, so one that moves meanwhile is drawn again
// by the next refreshSolid.
export function solidBuilder(hull, floorY, { counted = null } = {}) {
  const started = now();
  let spent = 0;
  const solid = { hull, floor: floorIn(poseOf(hull), floorY), version: 1, ox: 0, oz: 0, nx: 0, nz: 0, mask: null, signs: new Map(), next: -1, counted };
  room(solid, [0, 0, 0, 0]);
  const parts = partsOf(hull, counted);
  let at = 0;
  let from = 0;
  return {
    build(count) {
      const begun = now();
      let left = count;
      while (at < parts.length && left > 0) {
        const part = parts[at];
        if (!from) solid.signs.set(part.mesh, signOf(part));
        const share = Math.min(1000, left);
        if (part.shown) draw(solid, part, from, share);
        if (part.shown && solid.next >= 0) {
          left -= solid.next - from;
          from = solid.next;
        } else {
          if (part.shown) left -= trianglesOf(part) - from;
          at += 1;
          from = 0;
        }
      }
      spent += now() - begun;
      if (at < parts.length) return null;
      solid.ms = spent;
      solid.took = now() - started;
      return solid;
    },
  };
}

// The map brought up to the hull as it is now: each part that has moved, appeared or been shown
// since the map last looked is drawn in where it is now, and the version goes up when that marks
// anything new (a part that turns round and round, a radar dish, stops changing the map once it
// has been all the way round); the floor gone up or down in the hull's frame (the hull settled
// otherwise on it) draws the whole map again. Gives whether the map changed.
export function refreshSolid(solid, floorY) {
  const floor = floorIn(poseOf(solid.hull), floorY);
  if (Math.abs(floor - solid.floor) > 0.01) {
    const again = solidOf(solid.hull, floorY, { counted: solid.counted });
    Object.assign(solid, { ...again, version: solid.version + 1 });
    return true;
  }
  let changed = false;
  const seen = new Set();
  for (const part of partsOf(solid.hull, solid.counted)) {
    seen.add(part.mesh);
    const sign = signOf(part);
    const was = solid.signs.get(part.mesh);
    if (was && sameSign(was, sign)) continue;
    solid.signs.set(part.mesh, sign);
    if (!part.shown) continue;
    if (draw(solid, part)) changed = true;
  }
  for (const mesh of [...solid.signs.keys()]) if (!seen.has(mesh)) solid.signs.delete(mesh);
  if (changed) solid.version += 1;
  return changed;
}

// The mask of the square at (x, z) in the hull's frame: 0 off the map.
export function maskAt(solid, x, z) {
  const i = Math.floor(x / CELL) - solid.ox;
  const k = Math.floor(z / CELL) - solid.oz;
  if (i < 0 || k < 0 || i >= solid.nx || k >= solid.nz) return 0;
  return solid.mask[i * solid.nz + k];
}

// Calls visit(mask, near, cx, cz) for each marked square some part of which is within most metres
// of (x, z) in the hull's frame, near the distance to its nearest point and (cx, cz) its middle;
// stops and gives true as soon as visit does.
export function anyNear(solid, x, z, most, visit) {
  const i0 = Math.max(0, Math.floor((x - most) / CELL) - solid.ox);
  const i1 = Math.min(solid.nx - 1, Math.floor((x + most) / CELL) - solid.ox);
  const k0 = Math.max(0, Math.floor((z - most) / CELL) - solid.oz);
  const k1 = Math.min(solid.nz - 1, Math.floor((z + most) / CELL) - solid.oz);
  const { mask, nz, ox, oz } = solid;
  for (let i = i0; i <= i1; i += 1) {
    const lo = (i + ox) * CELL;
    const dx = x < lo ? lo - x : x > lo + CELL ? x - lo - CELL : 0;
    if (dx > most) continue;
    for (let k = k0; k <= k1; k += 1) {
      const bits = mask[i * nz + k];
      if (!bits) continue;
      const lz = (k + oz) * CELL;
      const dz = z < lz ? lz - z : z > lz + CELL ? z - lz - CELL : 0;
      const near = Math.hypot(dx, dz);
      if (near > most) continue;
      if (visit(bits, near, lo + CELL / 2, lz + CELL / 2)) return true;
    }
  }
  return false;
}

const now = () => (globalThis.performance?.now() ?? Date.now());
