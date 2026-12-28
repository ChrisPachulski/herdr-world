// The Halo's canopy, outside on the hull and inside in the room: the shell hinged on its back lower
// edge, its glazing, its frame and arched bow, the turtledeck it fairs into, the lining, latches
// and mirror inside the shell, the stay strut and the hinge arms; from the seat, the bow with its
// grab handle and mirrors, and the glazing the owner looks out through (the room's windows).
// boarding.js makes the hinges (parts.canopy on the hull, own.hinge in the room) and turns them.
//
// The shell is low, as the X-15's and the SR-71's are (frames 02, 29): from the windscreen's foot
// on the anti-glare panel it rises over a sloped windscreen split by two posts into a V (frame 33)
// to the arched bow, runs on at its crown over the eye, and falls away behind the head in a
// sloped metal back into a turtledeck that fairs down into the spine; no vertical back face. All
// of it ahead of the head is glass, tinted, in a dark frame of rails, posts and arches, so the
// seat's headbox shows through; the back is skinned in the hull's paint outside and lined inside
// with pale quilted insulation (frame 28). Open, it stands up and back on two hinge arms, held on
// a telescoping stay from the starboard sill (frames 21, 22, 28, 35), the lining, the latches
// along its rails, a mirror on its back and the bow's grab handle and mirrors on show to the owner
// on the ladder. From the seat, the bow arches overhead with its grab handle at the top and a
// mirror on each side (frames 33, 34).
//
// What this file gives:
//   outside(g, m, parts)            the shell on the hull, built into parts.canopy (coordinates from the hinge)
//   swing(ajar, parts, room)        the stay strut following the shell, and the glass seen from inside once open
//   stayEnds(parts)                 where the stay's ends are, for the tests
//   AREAS, DOORWAYS                 none: the cockpit's one area is cockpit.js's
//   build({ zones })                the canopy in the room, on its own hinge; returns { hinge, windows }
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { relief, roundedBox, wear } from '../../../storyboard/shipkit.js';
import { hinge, between } from '../stock.js';
import { PAL, surfaces, loft, rod, superellipse, smooth } from './kit.js';
import { CANOPY, SILL, HELM, TIMING } from './plan.js';

export const AREAS = [];
export const DOORWAYS = [];

const LONG = CANOPY.front - CANOPY.hinge[2];        // 3.45: the shell's length from the hinge
const HIGH = CANOPY.crown - SILL;                   // 0.70: its crown over the sill
const R = CANOPY.rail;                              // 0.62: the rails either side

///////////////
// The shell
///////////////

// The shell's sections, in coordinates from the hinge: [z, half-width, height, squareness], from
// the windscreen's foot aft to the hinge. The windscreen rises from the foot to the bow, the crown
// runs over the eye (z 1.05 here), the glass ends at the aft arch, and the metal back falls away
// to the hinge, where the turtledeck takes it on.
const SHELL = [
  [LONG, 0.42, 0.05, 2.4],                          // 0 the windscreen's foot, on the anti-glare panel
  [LONG - 0.40, 0.53, 0.29, 2.6],
  [LONG - 0.90, 0.60, 0.52, 2.8],
  [2.00, R, 0.655, 3.0],                            // 3 the bow
  [1.40, R, HIGH, 3.0],                             // 4 the crown
  [0.95, R, HIGH - 0.02, 3.0],
  [0.55, R, 0.56, 3.0],                             // 6 the aft arch: the glass ends, the metal back begins
  [0.25, 0.60, 0.32, 2.8],
  [0.00, 0.56, 0.12, 2.6],                          // 8 the hinge line
];
const BOW = 3;
const AFT = 6;
const LAST = SHELL.length - 1;
const SIDE = 1.38;                                  // how far round the glass runs each way from the top; below it, the metal sill band
const DOWN = Math.PI / 2;                           // the rail on the sill

// The section at s, a ring index that may fall between two rings: [z, half-width, height, n].
function ring(s) {
  const i = Math.min(LAST - 1, Math.max(0, Math.floor(s)));
  const k = Math.min(1, Math.max(0, s - i));
  return SHELL[i].map((v, c) => v + (SHELL[i + 1][c] - v) * k);
}

// A point of the shell at ring index s and angle t round its section (0 the top, PI / 2 the port
// rail), pushed `out` along the surface's normal (negative is inward).
function surface(s, t, out = 0) {
  const [z, w, h, n] = ring(s);
  const [x, y] = superellipse(w, h, h, n, t);
  const p = new THREE.Vector3(x, Math.max(0, y), z);
  return out ? p.addScaledVector(normal(s, t), out) : p;
}

// The shell's outward normal at s, t, from its slope both ways.
function normal(s, t) {
  const e = 1e-3;
  const along = surface(Math.min(LAST, s + e), t).sub(surface(Math.max(0, s - e), t));
  const round = surface(s, t + e).sub(surface(s, t - e));
  const n = new THREE.Vector3().crossVectors(round, along).normalize();
  const p = surface(s, t);
  if (n.dot(new THREE.Vector3(p.x, p.y + 0.3, 0)) < 0) n.negate();
  return n;
}

// A piece of the shell's skin between rings s0 and s1 and from angle t0 to t1 round it (the
// whole section by default), `across` faces round and `steps` faces along each pair of rings,
// pushed `out`; `inward` turns its faces in.
function skin(s0, s1, across, steps, material, { out = 0, inward = false, t0 = -DOWN, t1 = DOWN } = {}) {
  const count = Math.max(1, Math.round((s1 - s0) * steps));
  const rings = Array.from({ length: count + 1 }, (_, i) => {
    const s = s0 + ((s1 - s0) * i) / count;
    return Array.from({ length: across + 1 }, (__, j) => surface(s, t0 + ((t1 - t0) * j) / across, out).toArray());
  });
  if (inward) for (const r of rings) r.reverse();
  const mesh = loft(rings, material, { closed: false });
  mesh.castShadow = false;
  return mesh;
}

// A bar swept along a path of points, each with the direction its outer face looks (`ups`), its
// section a loop of [across, out, and the normal there as the same two]: smooth along the path and
// round the section wherever two corners share a normal, capped at both ends.
function sweep(path, ups, section, material) {
  const points = path.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const last = points.length - 1;
  const frames = points.map((p, i) => {
    const t = points[Math.min(last, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    const up = ups[i].isVector3 ? ups[i].clone() : new THREE.Vector3(...ups[i]);
    const n = up.addScaledVector(t, -up.dot(t)).normalize();
    const b = new THREE.Vector3().crossVectors(t, n).normalize();
    return { t, n, b };
  });
  const at = (i, [a, o]) => points[i].clone().addScaledVector(frames[i].b, a).addScaledVector(frames[i].n, o);
  const facing = (i, [, , a, o]) => frames[i].b.clone().multiplyScalar(a).addScaledVector(frames[i].n, o).normalize();
  const position = [];
  const normals = [];
  const index = [];
  const vertex = (p, nn) => {
    position.push(p.x, p.y, p.z);
    normals.push(nn.x, nn.y, nn.z);
    return position.length / 3 - 1;
  };
  // A triangle turned to face the way `nn` looks.
  const spot = (i) => new THREE.Vector3().fromArray(position, i * 3);
  const face = (a, b, c, nn) => {
    const p = spot(a);
    const out = new THREE.Vector3().crossVectors(spot(b).sub(p), spot(c).sub(p)).dot(nn) >= 0;
    index.push(a, ...(out ? [b, c] : [c, b]));
  };
  section.forEach((c0, k) => {
    const c1 = section[(k + 1) % section.length];
    if (Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) < 1e-6) return;   // a sharp corner: one place, two normals
    const base = position.length / 3;
    points.forEach((p, i) => {
      vertex(at(i, c0), facing(i, c0));
      vertex(at(i, c1), facing(i, c1));
    });
    for (let i = 0; i < last; i += 1) {
      const [a, b, c, d] = [base + 2 * i, base + 2 * i + 1, base + 2 * i + 2, base + 2 * i + 3];
      const nn = facing(i, c0).add(facing(i, c1));
      face(a, b, c, nn);
      face(b, d, c, nn);
    }
  });
  for (const [i, sign] of [[0, -1], [last, 1]]) {
    const nn = frames[i].t.clone().multiplyScalar(sign);
    const ids = section.map((c) => vertex(at(i, c), nn));
    for (let k = 1; k < ids.length - 1; k += 1) face(ids[0], ids[k], ids[k + 1], nn);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  return mesh;
}

// A bar's section: `w` across, from `out0` against the glass to `out1` along the surface's normal,
// its two edges away from the glass rounded to `r`.
function block(w, out0, out1, r) {
  const up = Math.sign(out1 - out0);
  const h = w / 2;
  const turn = (side, k) => {
    const [c, s] = [Math.cos((Math.PI / 4) * k), Math.sin((Math.PI / 4) * k)];
    return [side * (h - r + r * c), out1 - up * r * (1 - s), side * c, up * s];
  };
  return [
    [-h, out0, 0, -up], [h, out0, 0, -up],
    [h, out0, 1, 0], ...[0, 1, 2].map((k) => turn(1, k)),
    ...[2, 1, 0].map((k) => turn(-1, k)), [-h, out0, -1, 0],
  ];
}

// The frame's members as paths over the shell, each point with its normal: an arch round ring s
// in n steps; a rail along the glass's lower edge on the port (side 1) or starboard (-1) side,
// over the sill band; a windscreen post from the foot to the bow, the two leaning out into a V as
// they rise (frame 33).
function arch(s, n) {
  const path = [];
  const ups = [];
  for (let j = 0; j <= n; j += 1) {
    const t = -Math.PI / 2 + (Math.PI * j) / n;
    path.push(surface(s, t));
    ups.push(normal(s, t));
  }
  return [path, ups];
}
function rail(side, n) {
  const path = [];
  const ups = [];
  for (let i = 0; i <= n; i += 1) {
    const s = (AFT * i) / n;
    path.push(surface(s, side * SIDE));
    ups.push(normal(s, side * SIDE));
  }
  return [path, ups];
}
function post(side, n) {
  const path = [];
  const ups = [];
  for (let i = 0; i <= n; i += 1) {
    const s = (BOW * i) / n;
    const t = side * (0.2 + 0.3 * (i / n));
    path.push(surface(s, t));
    ups.push(normal(s, t));
  }
  return [path, ups];
}

// Every member of the frame, standing proud outside the glass (dir 1, `deep` of each depth) or
// inside it (dir -1), `steps` along each; the windscreen's foot only when steps.foot is given.
function frame(parent, material, dir, steps, deep = 1) {
  const member = ([path, ups], w, d) => {
    const r = d * 0.36;
    const lip = dir > 0 ? block(w, -0.008, d * deep, r * deep) : block(w, 0.004, -d, r);
    const mesh = sweep(path, ups, lip, material);
    parent.add(mesh);
    return mesh;
  };
  for (const side of [-1, 1]) member(rail(side, steps.rail), 0.05, 0.03);
  if (steps.foot) member(arch(0, steps.foot), 0.05, 0.03);
  member(arch(BOW, steps.arch), 0.085, 0.045);
  member(arch(AFT, steps.arch), 0.06, 0.035);
  for (const side of [-1, 1]) member(post(side, steps.post), 0.04, 0.03);
}

// The shell's metal: its back from the aft arch to the hinge, and the sill band under the glass
// along each side, `across` faces round the back and `along` faces along each pair of rings (the
// band `band` times as many), in `paint` outside and the quilted lining, twice as fine, inside.
function metal(parent, paint, across, along, band) {
  const { lining } = drawings();
  parent.add(skin(AFT, LAST, across, along, paint));
  parent.add(quilted(skin(AFT, LAST, across * 2, along * 2, lining, { out: -0.015, inward: true }), across * 2, 0.5));
  for (const [t0, t1] of [[-DOWN, -SIDE], [SIDE, DOWN]]) {
    parent.add(skin(0, AFT, 1, along * band, paint, { t0, t1 }));
    parent.add(quilted(skin(0, AFT, 4, along * band, lining, { t0, t1, out: -0.012, inward: true }), 4, t0 < 0 ? 1 : 0));
  }
}

///////////////
// Drawings
///////////////

// One quilted pad's height at x, y in pads (0 to 1): 0 along the diamond seams, puffed between them,
// with the cloth puckered where the stitching draws it in.
function pad(x, y) {
  const [a, b] = [x + y, x - y];
  const off = Math.abs(Math.sin(Math.PI * a)) * Math.abs(Math.sin(Math.PI * b));
  const pucker = 0.045 * (Math.sin(Math.PI * 14 * a) * Math.exp(-9 * Math.abs(Math.sin(Math.PI * b))) + Math.sin(Math.PI * 14 * b) * Math.exp(-9 * Math.abs(Math.sin(Math.PI * a))));
  return Math.min(1, Math.max(0, 0.06 + 0.92 * (1 - (1 - off) ** 2) + pucker));
}
const PADS = 2;                                     // pads each way in one tile of the drawing
const QUILT = 0.21;                                 // the metres one tile covers
// A tile of the quilt, each pixel's colour from its height.
const quilting = (colour) => canvasTex(256, 256, (pen, w, h) => {
  const tile = pen.createImageData(w, h);
  if (!tile?.data) return;                          // under Node the canvas draws nothing
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) tile.data.set([...colour(pad((x / w) * PADS, (y / h) * PADS)), 255], (y * w + x) * 4);
  }
  pen.putImageData(tile, 0, 0);
});
// A lining laid with the quilt at its true size: u and v in tiles, measured along the cloth's own
// width and length from the line `from` of the way across each row (the rail, or the crown).
function quilted(mesh, across, from) {
  const { position, uv } = mesh.geometry.attributes;
  const row = across + 1;
  const point = (i) => new THREE.Vector3().fromBufferAttribute(position, i);
  const line = Math.round(across * from);
  let long = 0;
  for (let i = 0; i < position.count; i += row) {
    if (i) long += point(i + line).distanceTo(point(i + line - row));
    const wide = [0];
    for (let j = 1; j < row; j += 1) wide.push(wide[j - 1] + point(i + j).distanceTo(point(i + j - 1)));
    for (let j = 0; j < row; j += 1) uv.setXY(i + j, (wide[j] - wide[line]) / QUILT, long / QUILT);
  }
  return mesh;
}

// How this part's own surfaces wear, as the kit's do: kept in good order, no chips and no rust.
const KEPT = { ship: 'halo', room: 'room', ahead: 0, scale: 1.2, grime: 0.12, chips: 0, relief: 0.1, spread: 0.12, dirt: '#1B1F26' };

let drawn = null;
// The surfaces this part adds: the quilted insulation lining the metal back and the sill band
// (frame 28), woven cloth puffed between its seams; the frame's dark enamel, which takes more of the
// light between the lamps than the kit's, for it stands against the sky; its steel bolt heads; and the mirrors' glass
// with a soft reflection of the canopy over the head in it. Made once, on first use.
function drawings() {
  if (drawn) return drawn;
  const cloth = quilting((k) => ['E9', 'E6', 'DC'].map((c) => parseInt(c, 16) * (0.74 + 0.26 * Math.min(1, k * 1.7))));
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  const puff = relief(quilting((k) => [k * 255, k * 255, k * 255]).image, { strength: 6, wrap: true });
  if (puff) puff.wrapS = puff.wrapT = THREE.RepeatWrapping;
  const glass = canvasTex(128, 64, (pen, w, h) => {
    const sky = pen.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#C9D6E2');
    sky.addColorStop(0.55, '#7D8B99');
    sky.addColorStop(1, '#3B434C');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(46, 51, 57, 0.85)';      // the bow behind the head, seen in it
    pen.fillRect(0, h * 0.12, w, h * 0.1);
    pen.fillStyle = 'rgba(255, 255, 255, 0.35)';   // a streak of light across the glass
    pen.beginPath();
    pen.moveTo(w * 0.15, h);
    pen.lineTo(w * 0.32, h);
    pen.lineTo(w * 0.62, 0);
    pen.lineTo(w * 0.45, 0);
    pen.closePath();
    pen.fill();
  });
  const lining = new THREE.MeshStandardMaterial({ color: '#DAD9D6', map: cloth, normalMap: puff, roughness: 0.92, metalness: 0 });
  const enamel = new THREE.MeshStandardMaterial({ color: PAL.dark, roughness: 0.5, metalness: 0.2 });
  const mirror = new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: glass, roughness: 0.12, metalness: 0.35 });
  wear(lining, { ...KEPT, set: 'canvas', setScale: 0.22, setStrength: [0.7, 2, 1], fill: 1.5 });
  const bolt = new THREE.MeshStandardMaterial({ color: '#9AA3AC', roughness: 0.4, metalness: 0.45 });
  wear(bolt, { ...KEPT, set: 'metal', setScale: 0.1, setStrength: [1, 1, 1], mirror: 0.6, fill: 2 });
  wear(enamel, { ...KEPT, set: 'plastic', setScale: 0.45, setStrength: [1.4, 4, 1.8], mirror: 0.5, fill: 6 });
  wear(mirror, { ...KEPT, relief: 0, grime: 0.06, mirror: 1, fill: 1.6 });
  drawn = { lining, frame: enamel, bolt, mirror };
  return drawn;
}

///////////////
// Fittings
///////////////

// A latch on the inside of each rail at each ring index in `at`: a dark block on the rail with a
// bright hook under it (`hooks`), standing `inset` further in.
function latches(parent, at, inset = 0, hooks = true) {
  const mats = surfaces();
  for (const side of [-1, 1]) {
    for (const s of at) {
      const p = surface(s, side * Math.PI / 2);
      const body = new THREE.Mesh(roundedBox(0.035, 0.05, 0.09, 0.009, 2), drawings().frame);
      body.position.set(p.x - side * (0.045 + inset), p.y + 0.035, p.z);
      parent.add(body);
      if (!hooks) continue;
      const hook = new THREE.Mesh(roundedBox(0.02, 0.03, 0.05, 0.006), mats.chrome);
      hook.position.set(p.x - side * (0.035 + inset), p.y, p.z);
      parent.add(hook);
    }
  }
}

// A flat plate w by h facing +z, its corners rounded to r, its drawing laid over the whole of it.
function rounded(w, h, r) {
  const shape = new THREE.Shape();
  [[1, -1, -1], [1, 1, 0], [-1, 1, 1], [-1, -1, 2]].forEach(([x, y, k]) => shape.absarc(x * (w / 2 - r), y * (h / 2 - r), r, (k * Math.PI) / 2, ((k + 1) * Math.PI) / 2));
  const geometry = new THREE.ShapeGeometry(shape, 4);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  return geometry;
}

// The bolt heads along the bow's inner face (frame 33), `out` in from the shell: low steel domes a
// hand's width apart, none under the grab handle's feet, all one mesh.
function bolts(parent, material, out) {
  const head = new THREE.LatheGeometry([[0.0085, 0], [0.0078, 0.0022], [0.005, 0.0042], [0, 0.005]].map((p) => new THREE.Vector2(...p)), 8).toNonIndexed();
  const heads = [];
  let gone = 0.05;
  const fine = 400;
  for (let j = 1; j < fine; j += 1) {
    const t = -DOWN + (Math.PI * j) / fine;
    const p = surface(BOW, t, -out);
    gone += p.distanceTo(surface(BOW, t - Math.PI / fine, -out));
    if (gone < 0.085 || Math.abs(Math.abs(p.x) - 0.13) < 0.024) continue;
    gone = 0;
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal(BOW, t).negate());
    heads.push(head.clone().applyMatrix4(new THREE.Matrix4().compose(p, turn, new THREE.Vector3(1, 1, 1))));
  }
  const geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) geometry.setAttribute(name, new THREE.Float32BufferAttribute(heads.flatMap((g) => [...g.attributes[name].array]), 3));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  parent.add(mesh);
}

// A mirror on a short stalk off the frame at `from`, its glass turned to face `toward`: a dark
// housing with the drawn glass set in it.
function mirror(parent, from, toward, size, stalk) {
  const mats = surfaces();
  const holder = new THREE.Group();
  const at = from.clone().add(stalk);
  holder.position.copy(at);
  holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), toward.clone().sub(at).normalize());
  parent.add(holder);
  const housing = new THREE.Mesh(roundedBox(size[0] + 0.02, size[1] + 0.02, 0.03, 0.011, 2), drawings().frame);
  housing.position.z = -0.012;
  holder.add(housing);
  const glass = new THREE.Mesh(rounded(size[0], size[1], 0.014), drawings().mirror);
  glass.position.z = 0.0045;
  holder.add(glass);
  // The stalk ends inside the housing, short of its glass.
  rod(parent, from, at.clone().addScaledVector(toward.clone().sub(at).normalize(), -0.016), 0.009, mats.steel);
  return holder;
}

// The grab handle under the bow's top: a loop on two feet, hanging down and back toward the
// pilot (frame 33).
function handle(parent, material, radial, tubular, out) {
  const top = surface(BOW, 0, -out);
  const curve = new THREE.CatmullRomCurve3([
    [-0.13, 0, 0.01],
    [-0.12, -0.065, -0.02],
    [-0.05, -0.085, -0.035],
    [0.05, -0.085, -0.035],
    [0.12, -0.065, -0.02],
    [0.13, 0, 0.01],
  ].map((p) => new THREE.Vector3(...p).add(top)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubular, 0.014, radial, false), material);
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

// The two mirrors on the bow's sides, each turned toward the seated eye and a little past it, to
// look back down the flank.
function bowMirrors(parent, out, size) {
  const eye = new THREE.Vector3(HELM.eye[0], HELM.eye[1] - SILL, HELM.eye[2] - CANOPY.hinge[2]);
  for (const side of [-1, 1]) {
    const t = side * 1.0;
    const foot = surface(BOW, t, -out);
    const stalk = normal(BOW, t).multiplyScalar(-0.07).add(new THREE.Vector3(0, -0.02, -0.03));
    const toward = eye.clone().add(new THREE.Vector3(side * 0.25, 0.05, -0.6));
    mirror(parent, foot, toward, size, stalk);
  }
}


///////////////
// Outside, on the hull
///////////////

// The turtledeck behind the shell, on the hull: it carries the shell's back on aft from the hinge
// and fairs down into the spine's top by CANOPY.deck, with a dark seal across its front where the
// shell's back closes on it.
function turtledeck(g, m) {
  const mats = surfaces();
  const z0 = CANOPY.hinge[2] - 0.01;
  const steps = 5;
  const across = 8;
  const [, w0, h0] = SHELL[LAST];
  const rings = [];
  for (let i = 0; i <= steps; i += 1) {
    const k = i / steps;
    const z = z0 + (CANOPY.deck - z0) * k;
    const h = 0.03 + (h0 - 0.045) * (1 - smooth(k * 1.15));
    const w = w0 - 0.02 - (w0 - 0.22) * k;
    rings.push(Array.from({ length: across + 1 }, (_, j) => {
      const [x, y] = superellipse(w, h, h, 2.6, -Math.PI / 2 + (Math.PI * j) / across);
      return [x, SILL + Math.max(0, y), z];
    }));
  }
  g.add(loft(rings, m.hull, { closed: false }));
  // The seal: the front ring closed down to the sill, facing forward.
  const points = [];
  for (let j = 0; j < across; j += 1) points.push(...rings[0][j], 0, SILL, z0, ...rings[0][j + 1]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  g.add(new THREE.Mesh(geometry, mats.graphite));
}

// The stay strut, on the hull: a red outer tube from its foot on the starboard sill and a bright
// rod from its head on the shell, telescoping as the shell lifts (frames 28, 35). Its ends are in
// coordinates from the hinge; the tube and the rod are unit-long meshes laid between the ends
// every time the doors move.
const STAY = { foot: [-0.54, 0.03, 0.50], head: [-0.54, 0.05, 1.50], tube: 0.70, rod: 0.82 };
function stay(g) {
  const mats = surfaces();
  const unit = (r, material) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 16, 1), material);
    mesh.castShadow = false;
    g.add(mesh);
    return mesh;
  };
  const tube = unit(0.018, mats.red);
  const shaft = unit(0.01, mats.chrome);
  const knuckle = new THREE.Mesh(roundedBox(0.05, 0.03, 0.06, 0.008, 2), mats.steel);
  knuckle.position.set(STAY.foot[0], SILL + 0.012, STAY.foot[2] + CANOPY.hinge[2]);
  g.add(knuckle);
  return { tube, shaft };
}
// A unit mesh laid from a toward b, `long` of the way.
function lay(mesh, a, b, long) {
  const dir = b.clone().sub(a).normalize();
  mesh.scale.set(1, long, 1);
  mesh.position.copy(a).addScaledVector(dir, long / 2);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
}

// The shell, its frame, hinge and turtledeck are the model's (model.js), its glass the model's
// 'glass' paint; kept here is the code-built stay, laid as the shell swings.
export function outside(g, m, parts) {
  const glazing = parts.glazing;
  const own = { glazing, ...stay(g), open: false };
  swing(0, { canopyShell: own });
  return { canopyShell: own };
}

// The stay strut follows the shell, and the glazing is seen from inside only while it is up.
export function swing(ajar, parts) {
  const own = parts?.canopyShell;
  if (!own) return;
  const lift = CANOPY.open * between(ajar, ...TIMING.canopy);
  const pivot = new THREE.Vector3(...CANOPY.hinge);
  const foot = new THREE.Vector3(...STAY.foot).add(pivot);
  const head = new THREE.Vector3(...STAY.head).applyAxisAngle(new THREE.Vector3(1, 0, 0), -lift).add(pivot);
  lay(own.tube, foot, head, STAY.tube);
  lay(own.shaft, head, foot, STAY.rod);
  const open = lift > 0.02;
  if (open !== own.open) {
    own.open = open;
    own.glazing.side = open ? THREE.DoubleSide : THREE.FrontSide;
    own.glazing.needsUpdate = true;
  }
}

// The stay's two ends as laid now, in the hull's coordinates, the hinge's point the head should be
// on, and how far the tube and rod reach together: for the tests.
export function stayEnds(parts) {
  const own = parts.canopyShell;
  const end = (mesh) => mesh.position.clone().addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(mesh.quaternion), -mesh.scale.y / 2);
  const head = new THREE.Vector3(...STAY.head).applyEuler(parts.canopy.rotation).add(parts.canopy.position);
  return { foot: end(own.tube), head: end(own.shaft), shell: head, reach: STAY.tube + STAY.rod };
}

///////////////
// Inside, in the room
///////////////

// The canopy in the room, on its own hinge (boarding.js turns it with the hull's): the glass the
// owner looks out through, tagged as the room's windows; the frame from inside with the bow's
// bolt heads, its grab handle and its two mirrors; the metal back's lining, and its skin for what
// the doorway shows from outside; the latches along the rails.
export function build({ zones }) {
  const mats = surfaces();
  const own = hinge(zones.cockpit, ...CANOPY.hinge);
  own.name = 'halo-canopy-room';
  const pane = new THREE.MeshBasicMaterial({ color: PAL.glass, transparent: true, opacity: 0.1, side: THREE.DoubleSide });
  // The windscreen and the canopy over the head, as two windows meeting at the bow.
  const windows = [[0, BOW, 3], [BOW, AFT, 3]].map(([s0, s1, steps]) => {
    const glass = skin(s0, s1, 24, steps, pane, { t0: -SIDE, t1: SIDE });
    glass.userData.outside = 'window';
    glass.name = 'halo-canopy-window';
    own.add(glass);
    return glass;
  });
  metal(own, mats.hull, 24, 2, 3);
  frame(own, drawings().frame, -1, { rail: 24, foot: 24, arch: 40, post: 12 });
  bolts(own, drawings().bolt, 0.045);
  latches(own, [1.2, 2.5], 0.004);
  handle(own, mats.gear, 12, 28, 0.045).name = 'halo-canopy-grab';
  bowMirrors(own, 0.045, [0.15, 0.085]);
  return { hinge: own, windows };
}
