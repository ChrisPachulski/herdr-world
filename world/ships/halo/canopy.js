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
// section a list of [across, out] corners: flat sides with sharp edges, smooth along the path,
// capped at both ends. uv runs along the bar in metres over `tile`, and across each side.
function sweep(path, ups, section, material, tile = 1) {
  const points = path.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const last = points.length - 1;
  const frames = points.map((p, i) => {
    const t = points[Math.min(last, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    const up = ups[i].isVector3 ? ups[i].clone() : new THREE.Vector3(...ups[i]);
    const n = up.addScaledVector(t, -up.dot(t)).normalize();
    const b = new THREE.Vector3().crossVectors(t, n).normalize();
    return { t, n, b };
  });
  const length = [0];
  for (let i = 1; i <= last; i += 1) length.push(length[i - 1] + points[i].distanceTo(points[i - 1]));
  const centre = section.reduce((c, [a, o]) => [c[0] + a / section.length, c[1] + o / section.length], [0, 0]);
  const at = (i, [a, o]) => points[i].clone().addScaledVector(frames[i].b, a).addScaledVector(frames[i].n, o);
  const facing = (i, side) => frames[i].b.clone().multiplyScalar(side[0]).addScaledVector(frames[i].n, side[1]).normalize();
  const position = [];
  const normals = [];
  const uv = [];
  const index = [];
  const vertex = (p, nn, u, v) => {
    position.push(p.x, p.y, p.z);
    normals.push(nn.x, nn.y, nn.z);
    uv.push(u, v);
    return position.length / 3 - 1;
  };
  section.forEach((c0, k) => {
    const c1 = section[(k + 1) % section.length];
    let side = [c1[1] - c0[1], -(c1[0] - c0[0])];    // the edge's perpendicular, turned away from the centre
    const mid = [(c0[0] + c1[0]) / 2 - centre[0], (c0[1] + c1[1]) / 2 - centre[1]];
    if (side[0] * mid[0] + side[1] * mid[1] < 0) side = side.map((v) => -v);
    const base = position.length / 3;
    points.forEach((p, i) => {
      vertex(at(i, c0), facing(i, side), length[i] / tile, 0);
      vertex(at(i, c1), facing(i, side), length[i] / tile, 1);
    });
    for (let i = 0; i < last; i += 1) {
      const [a, b, c, d] = [base + 2 * i, base + 2 * i + 1, base + 2 * i + 2, base + 2 * i + 3];
      const pa = at(i, c0);
      const face = new THREE.Vector3().crossVectors(at(i, c1).sub(pa), at(i + 1, c0).sub(pa));
      if (face.dot(facing(i, side)) >= 0) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  });
  for (const [i, sign] of [[0, -1], [last, 1]]) {
    const nn = frames[i].t.clone().multiplyScalar(sign);
    const ids = section.map((c) => vertex(at(i, c), nn, 0, 0));
    for (let k = 1; k < ids.length - 1; k += 1) {
      const p0 = at(i, section[0]);
      const face = new THREE.Vector3().crossVectors(at(i, section[k]).sub(p0), at(i, section[k + 1]).sub(p0));
      if (face.dot(nn) >= 0) index.push(ids[0], ids[k], ids[k + 1]);
      else index.push(ids[0], ids[k + 1], ids[k]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  return mesh;
}

// A bar's section: `w` across, from `out0` to `out1` along the surface's normal.
const block = (w, out0, out1) => [[-w / 2, out0], [w / 2, out0], [w / 2, out1], [-w / 2, out1]];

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
// inside it (dir -1), `steps` along each; the windscreen's foot only when steps.foot is given; the
// bow in its own material when given.
function frame(parent, material, dir, steps, bow, deep = 1) {
  const member = ([path, ups], w, d, mat = material) => {
    const lip = dir > 0 ? block(w, -0.008, d * deep) : block(w, 0.004, -d);
    const mesh = sweep(path, ups, lip, mat, 0.07);
    parent.add(mesh);
    return mesh;
  };
  for (const side of [-1, 1]) member(rail(side, steps.rail), 0.05, 0.03);
  if (steps.foot) member(arch(0, steps.foot), 0.05, 0.03);
  member(arch(BOW, steps.arch), 0.085, 0.045, bow ?? material);
  member(arch(AFT, steps.arch), 0.06, 0.035);
  for (const side of [-1, 1]) member(post(side, steps.post), 0.04, 0.03);
}

// The shell's metal: its back from the aft arch to the hinge, and the sill band under the glass
// along each side, `across` faces round the back and `along` faces along each pair of rings (the
// band `band` times as many), in `paint` outside and the quilted lining inside.
function metal(parent, paint, across, along, band) {
  const { lining, liner } = drawings();
  parent.add(skin(AFT, LAST, across, along, paint));
  parent.add(skin(AFT, LAST, across, along, lining, { out: -0.015, inward: true }));
  for (const [t0, t1] of [[-DOWN, -SIDE], [SIDE, DOWN]]) {
    parent.add(skin(0, AFT, 1, along * band, paint, { t0, t1 }));
    parent.add(skin(0, AFT, 1, along * band, liner, { t0, t1, out: -0.012, inward: true }));
  }
}

///////////////
// Drawings
///////////////

let drawn = null;
// The drawn surfaces this part adds: the quilted insulation lining the metal back and the sill
// band (frame 28), the bolt heads along the bow (frame 33), and the mirrors' glass with a soft reflection of the canopy
// over the head in it. Made once, on first use.
function drawings() {
  if (drawn) return drawn;
  const quilt = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#E9E6DC';
    pen.fillRect(0, 0, w, h);
    // Each quilted pad shaded from a lit middle to a darker seam, then the diamond stitching.
    for (let y = 0; y < h; y += 64) {
      for (let x = 0; x < w; x += 64) {
        const shade = pen.createRadialGradient(x + 28, y + 24, 4, x + 32, y + 32, 46);
        shade.addColorStop(0, 'rgba(255, 255, 250, 0.9)');
        shade.addColorStop(1, 'rgba(150, 146, 134, 0.55)');
        pen.fillStyle = shade;
        pen.fillRect(x, y, 64, 64);
      }
    }
    pen.strokeStyle = 'rgba(110, 106, 96, 0.8)';
    pen.lineWidth = 2;
    pen.setLineDash([5, 4]);
    for (let k = -h; k < w + h; k += 64) {
      pen.beginPath();
      pen.moveTo(k, 0);
      pen.lineTo(k + h, h);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(k + h, 0);
      pen.lineTo(k, h);
      pen.stroke();
    }
  });
  quilt.wrapS = THREE.RepeatWrapping;
  quilt.wrapT = THREE.RepeatWrapping;
  quilt.repeat.set(5, 2);
  const bolts = canvasTex(64, 64, (pen, w, h) => {
    pen.fillStyle = PAL.dark;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.08)';
    pen.fillRect(0, 0, w, h * 0.18);
    pen.fillStyle = 'rgba(0, 0, 0, 0.25)';
    pen.fillRect(0, h * 0.82, w, h * 0.18);
    const head = pen.createRadialGradient(w * 0.45, h * 0.45, 1, w * 0.5, h * 0.5, 9);
    head.addColorStop(0, '#9AA3AC');
    head.addColorStop(1, '#3A4048');
    pen.fillStyle = head;
    pen.beginPath();
    pen.arc(w * 0.5, h * 0.5, 8, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = '#1A1D21';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(w * 0.5 - 5, h * 0.5);
    pen.lineTo(w * 0.5 + 5, h * 0.5);
    pen.stroke();
  });
  bolts.wrapS = THREE.RepeatWrapping;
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
  const strip = quilt.clone();
  strip.repeat.set(1, 14);
  drawn = {
    lining: new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: quilt, roughness: 0.92, metalness: 0 }),
    liner: new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: strip, roughness: 0.92, metalness: 0 }),
    bow: new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: bolts, roughness: 0.55, metalness: 0.25 }),
    mirror: new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: glass, roughness: 0.15, metalness: 0.1, emissive: '#2A3038', emissiveIntensity: 0.6 }),
  };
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
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.09), mats.dark);
      body.position.set(p.x - side * (0.045 + inset), p.y + 0.035, p.z);
      parent.add(body);
      if (!hooks) continue;
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.05), mats.chrome);
      hook.position.set(p.x - side * (0.035 + inset), p.y, p.z);
      parent.add(hook);
    }
  }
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
  const housing = new THREE.Mesh(new THREE.BoxGeometry(size[0] + 0.02, size[1] + 0.02, 0.03), mats.dark);
  housing.position.z = -0.012;
  holder.add(housing);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), drawings().mirror);
  glass.position.z = 0.0045;
  holder.add(glass);
  rod(parent, from, at, 0.009, mats.steel, 4);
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
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 5, 1), material);
    mesh.castShadow = false;
    g.add(mesh);
    return mesh;
  };
  const tube = unit(0.018, mats.red);
  const shaft = unit(0.01, mats.chrome);
  const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.06), mats.steel);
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

export function outside(g, m, parts) {
  const mats = surfaces();
  const shell = parts.canopy;
  // ---- the glazing: tinted, seen from outside, and from inside too once the shell is up ----
  const glazing = mats.glazing.clone();
  glazing.depthWrite = false;
  const glass = skin(0, AFT, 10, 1, glazing, { t0: -SIDE, t1: SIDE });
  glass.renderOrder = 1;
  shell.add(glass);
  // ---- the metal: the back and the sill band under the glass, the hull's paint outside and the
  // quilted lining inside ----
  metal(shell, m.hull, 10, 1, 1);
  // ---- the frame: rails, the windscreen's posts, the bow and the aft arch, a little proud ----
  frame(shell, m.dark, 1, { rail: 6, arch: 12, post: 2 }, null, 0.5);
  // ---- inside the shell: the latches, the bow's grab handle and mirrors ----
  latches(shell, [1.2, 2.5], 0, false);
  handle(shell, mats.gear, 4, 5, 0.04);
  bowMirrors(shell, 0.04, [0.13, 0.075]);
  // ---- the hinge: a knuckle across it on the hull, a bracket each side, an arm up into the back ----
  for (const side of [-1, 1]) {
    const x = side * 0.46;
    rod(shell, [x, 0.015, 0], [x, 0.09, 0.42], 0.016, mats.steel, 4);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), mats.steel);
    bracket.position.set(x, SILL + 0.02, CANOPY.hinge[2] - 0.03);
    g.add(bracket);
  }
  rod(g, [-0.5, SILL + 0.015, CANOPY.hinge[2]], [0.5, SILL + 0.015, CANOPY.hinge[2]], 0.018, mats.steel, 5);
  turtledeck(g, m);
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
  frame(own, mats.dark, -1, { rail: 16, foot: 12, arch: 24, post: 6 }, drawings().bow);
  latches(own, [1.2, 2.5], 0.004);
  handle(own, mats.gear, 8, 20, 0.045).name = 'halo-canopy-grab';
  bowMirrors(own, 0.045, [0.15, 0.085]);
  return { hinge: own, windows };
}
