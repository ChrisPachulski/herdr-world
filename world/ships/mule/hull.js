// The Mule's body outside (hull part): the cab and its glazing and frames, the neck, the lower bay
// under it, the spine with its ribs, tanks, walkway, radiators and aerial, the engines on their
// braced pylons, the lift thrusters in their fairings, the lights and floods, the band and the
// markings. Built at true size in the hull's coordinates (plan.js).
//
// The cab's shell is swept once from CAB_PROFILE and its glass and frames are placed by the same
// onFace()/onChin() the cab part places its windows with, so the window seen from the seat is the
// window seen from the deck. Draw calls are kept low three ways: every plain fixed piece goes into
// `body` and bake() joins it by finish; every lettering, seam and warning mark is drawn into one
// shared atlas and laid on the hull as quads of one mesh; the glass, the lit undersides, the
// nozzles' fixed parts and the lamps' halos are each fused into one mesh. Nothing here lights the
// scene: the floods are lenses with halos and pools of glow, and the undersides carry their own
// warm glow.
import { THREE, std, basic, box, cyl, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { CAB, CAB_PROFILE, CEILING, GLAZING, NECK, LOWER, SPINE, MAINS, LIFTS, LAMPS, HATCH, BEAMS, onFace, onChin } from './plan.js';
import { PAL, STENCIL, hash, nozzle, tube, run, bake } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CREW_DOOR_HOLE = { half: 0.5, top: CEILING.crew };            // the crew room's door through the neck's front face: its frame's width, up to the room's ceiling
const PORT = 1;                                     // +x is port
const RIBS = Array.from({ length: 11 }, (_, i) => SPINE.fore - 0.75 - i * 1.4);   // the spine's frames, z of each

///////////////
// Fused meshes
///////////////

// One geometry from many: each piece a geometry already placed in the hull's coordinates, with a
// colour when the fused mesh carries colour on its corners.
function fuse(pieces, material, colour = false) {
  const flat = pieces.map(({ geo }) => (geo.index ? geo.toNonIndexed() : geo));
  const count = flat.reduce((sum, geo) => sum + geo.attributes.position.count, 0);
  const uvs = flat.every((geo) => geo.attributes.uv);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  let at = 0;
  flat.forEach((geo, i) => {
    const n = geo.attributes.position.count;
    position.set(geo.attributes.position.array, at * 3);
    if (geo.attributes.normal) normal.set(geo.attributes.normal.array, at * 3);
    if (uvs) uv.set(geo.attributes.uv.array, at * 2);
    if (colour) for (let k = 0; k < n; k += 1) color.set([pieces[i].color.r, pieces[i].color.g, pieces[i].color.b], (at + k) * 3);
    at += n;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (uvs) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (colour) geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geometry.computeBoundingSphere();
  return new THREE.Mesh(geometry, material);
}

// A box as a placed geometry.
function slab(w, h, d, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(x, y, z);
  return { geo };
}

// A closed block like box(), its end faces cut for the rooms inside it: `fore` and `aft` give a
// hole [x0, x1, y0, y1] through that face, or 'open' for no face at all. Where a room's doorway or a
// passage runs through a block, the face across it is not drawn: the owner's eye would be on it.
function block(parent, material, [x0, x1, y0, y1, z0, z1], { fore, aft } = {}) {
  const pos = [];
  // A rectangle of corners a, b, c, d wound to look toward `out` (an axis vector).
  const rectOf = (a, b, c, d, out) => {
    const n = new THREE.Vector3().crossVectors(V(...b).sub(V(...a)), V(...c).sub(V(...a)));
    const [p, q] = n.dot(V(...out)) > 0 ? [[a, b, c], [a, c, d]] : [[a, c, b], [a, d, c]];
    pos.push(...p.flat(), ...q.flat());
  };
  const end = (z, out, hole) => {
    if (hole === 'open') return;
    const cuts = hole ? [[x0, hole[0], y0, y1], [hole[1], x1, y0, y1], [hole[0], hole[1], y0, hole[2]], [hole[0], hole[1], hole[3], y1]] : [[x0, x1, y0, y1]];
    for (const [a0, a1, b0, b1] of cuts) if (a1 > a0 && b1 > b0) rectOf([a0, b0, z], [a1, b0, z], [a1, b1, z], [a0, b1, z], out);
  };
  end(z1, [0, 0, 1], fore);
  end(z0, [0, 0, -1], aft);
  rectOf([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
  rectOf([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  rectOf([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]);
  rectOf([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// A flat quad as a placed geometry, its four corners in order, looking away from `inward`; with
// uvs when given as four [u, v].
function quad(corners, inward, uv = null) {
  const [a, b, c, d] = corners.map((p) => V(...p));
  const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
  const flip = n.dot(a.clone().sub(V(...inward))) < 0;
  const order = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
  const pts = [a, b, c, d];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(order.flatMap((i) => pts[i].toArray()), 3));
  if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(order.flatMap((i) => uv[i]), 2));
  geo.computeVertexNormals();
  return { geo };
}

// A thin bar from a to b, `w` wide and `d` deep, its depth along `normal`: window frames, ribs.
function bar(parent, a, b, w, d, material, normal) {
  const A = V(...a);
  const B = V(...b);
  const ex = B.clone().sub(A);
  const len = ex.length();
  ex.normalize();
  const ez = V(...normal).normalize();
  const ey = new THREE.Vector3().crossVectors(ez, ex).normalize();
  ez.crossVectors(ex, ey);
  const mesh = box(parent, len, w, d, material, 0, 0, 0, false);
  mesh.position.copy(A).add(B).multiplyScalar(0.5);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ex, ey, ez));
  return mesh;
}

// A frame round four corners (in order round the pane), pushed out along `normal`.
function frame(parent, corners, material, normal, w = 0.07, d = 0.05) {
  const n = V(...normal).normalize();
  const pts = corners.map((p) => V(...p).addScaledVector(n, d / 2 + 0.004).toArray());
  for (let i = 0; i < 4; i += 1) bar(parent, pts[i], pts[(i + 1) % 4], w, d, material, normal);
}

///////////////
// The atlas of marks
///////////////

// Every seam, rivet line, word and warning on the hull is drawn into one canvas, each at its own
// scale; `put` lays a rectangle of it on the hull as a quad (centre, the axis the picture's right
// runs along, the axis its up runs along, so the picture reads from outside), and `build` makes
// the one mesh that draws them all.
function atlas(width, height) {
  const items = new Map();
  const quads = [];
  return {
    item(key, w, h, draw, ppm = 56) {
      items.set(key, { w, h, draw, ppm });
    },
    put(key, centre, right, up) {
      quads.push({ key, centre, right, up });
    },
    build(parent) {
      const slots = new Map();
      let x = 2;
      let y = 2;
      let row = 0;
      for (const [key, item] of items) {
        const pw = Math.ceil(item.w * item.ppm);
        const ph = Math.ceil(item.h * item.ppm);
        if (x + pw + 2 > width) {
          x = 2;
          y += row + 2;
          row = 0;
        }
        slots.set(key, { x, y, pw, ph });
        x += pw + 2;
        row = Math.max(row, ph);
      }
      const texture = canvasTex(width, height, (pen) => {
        pen.clearRect(0, 0, width, height);
        for (const [key, item] of items) {
          const { x: sx, y: sy, pw, ph } = slots.get(key);
          pen.save();
          pen.translate(sx, sy);
          pen.beginPath();
          pen.rect(0, 0, pw, ph);
          pen.clip();
          item.draw(pen, pw, ph, item.ppm);
          pen.restore();
        }
      });
      const pieces = quads.map(({ key, centre, right, up }) => {
        const { w, h } = items.get(key);
        const s = slots.get(key);
        const c = V(...centre);
        const r = V(...right).multiplyScalar(w / 2);
        const u = V(...up).multiplyScalar(h / 2);
        const corner = (a, b) => c.clone().addScaledVector(r, a).addScaledVector(u, b).toArray();
        const u0 = s.x / width;
        const u1 = (s.x + s.pw) / width;
        const v0 = 1 - s.y / height;
        const v1 = 1 - (s.y + s.ph) / height;
        const outward = new THREE.Vector3().crossVectors(r, u).normalize();
        const inward = c.clone().addScaledVector(outward, -1).toArray();
        return quad([corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)], inward, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
      });
      const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const mesh = fuse(pieces, material);
      mesh.renderOrder = 2;
      parent.add(mesh);
      return mesh;
    },
  };
}

// Block capitals into a pen, kept inside `maxW` pixels.
function word(pen, words, x, y, px, maxW, color, o = {}) {
  const font = fitFont(pen, words, maxW, Math.round(px), STENCIL, 700, o.track ?? 1);
  text(pen, words, x, y, { font, color, align: o.align ?? 'center', base: 'middle', track: `${o.track ?? 1}px` });
}

// Dirty-water streaks running down from points.
function streak(pen, x, y, len, wide, a = 0.4) {
  const fall = pen.createLinearGradient(0, y, 0, y + len);
  fall.addColorStop(0, `rgba(70,66,56,${a})`);
  fall.addColorStop(1, 'rgba(70,66,56,0)');
  pen.fillStyle = fall;
  pen.fillRect(x, y, wide, len);
}

// Seams and the rivets along them on a flat face: vertical seams at the x's, horizontal at the
// y's (pixels), the rivets every tenth of a metre either side.
function seams(pen, xs, ys, pw, ph, ppm) {
  pen.strokeStyle = 'rgba(20,20,18,0.42)';
  pen.lineWidth = Math.max(1, ppm * 0.011);
  pen.fillStyle = 'rgba(34,34,30,0.55)';
  const r = Math.max(0.8, ppm * 0.009);
  const gap = ppm * 0.1;
  for (const x of xs) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, ph);
    pen.stroke();
    for (let y = gap / 2; y < ph; y += gap) {
      pen.fillRect(x - ppm * 0.035 - r, y, r * 2, r * 2);
      pen.fillRect(x + ppm * 0.035 - r, y, r * 2, r * 2);
    }
  }
  for (const y of ys) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(pw, y);
    pen.stroke();
    for (let x = gap / 2; x < pw; x += gap) {
      pen.fillRect(x, y - ppm * 0.035 - r, r * 2, r * 2);
      pen.fillRect(x, y + ppm * 0.035 - r, r * 2, r * 2);
    }
  }
}

// A red-outlined DANGER arrow, pointing 'left' or 'right'.
function arrow(pen, pw, ph, point) {
  const left = point === 'left';
  const tip = left ? 0.04 : 0.96;
  const back = left ? 0.22 : 0.78;
  const tail = left ? 0.96 : 0.04;
  pen.strokeStyle = PAL.danger;
  pen.lineWidth = ph * 0.07;
  pen.lineJoin = 'round';
  pen.beginPath();
  pen.moveTo(pw * tip, ph * 0.5);
  pen.lineTo(pw * back, ph * 0.1);
  pen.lineTo(pw * back, ph * 0.3);
  pen.lineTo(pw * tail, ph * 0.3);
  pen.lineTo(pw * tail, ph * 0.7);
  pen.lineTo(pw * back, ph * 0.7);
  pen.lineTo(pw * back, ph * 0.9);
  pen.closePath();
  pen.stroke();
  word(pen, 'DANGER', pw * (left ? 0.6 : 0.4), ph * 0.52, ph * 0.3, pw * 0.5, PAL.danger);
}

// The spine's flank as seen from outside: nose at the left on the port side, at the right on the
// starboard. z along, y down.
function spineFlank(side) {
  const L = SPINE.fore - SPINE.aft;
  return (pen, pw, ph, ppm) => {
    const ux = (z) => (side === PORT ? SPINE.fore - z : z - SPINE.aft) * ppm;
    const vy = (y) => (SPINE.top - y) * ppm;
    pen.clearRect(0, 0, pw, ph);
    seams(pen, RIBS.map(ux), [vy(7.0), vy(5.0)], pw, ph, ppm);
    // Repaint patches: panels a shade off the rest.
    for (const [z, y, w, h, a] of [[1.6, 6.9, 1.4, 0.5, 0.16], [-7.4, 5.4, 1.2, 0.8, 0.14], [-2.2, 4.9, 1.0, 0.3, 0.12], [3.7, 5.2, 0.9, 0.6, 0.12]]) {
      pen.fillStyle = `rgba(250,245,230,${a})`;
      pen.fillRect(ux(z) - (w * ppm) / 2, vy(y) - (h * ppm) / 2, w * ppm, h * ppm);
    }
    // Chipped paint along both edges of the ochre band.
    for (let i = 0; i < 90; i += 1) {
      const z = SPINE.aft + hash(i * 3 + 1) * L;
      const y = i % 2 ? 6.14 : 6.46;
      pen.fillStyle = i % 3 ? 'rgba(150,146,134,0.85)' : 'rgba(110,60,34,0.7)';
      pen.fillRect(ux(z), vy(y) - ppm * 0.02, ppm * (0.03 + 0.07 * hash(i)), ppm * (0.02 + 0.035 * hash(i + 9)));
    }
    // Streaks under the vents, the hatches and the portholes.
    for (const z of [-1.5, 1.9, 3.0, -7.0, -9.6, 0, -3, -6]) streak(pen, ux(z) - ppm * 0.1, vy(5.9), ppm * 0.7, ppm * 0.09, 0.32);
    // The name, in block capitals, below the band, and the load plate above it.
    word(pen, 'MULE  ML-12', ux(-0.4), vy(5.4), 0.42 * ppm, 3.3 * ppm, PAL.stencil);
    word(pen, 'MAX LOAD 40 T', ux(-5.7), vy(7.12), 0.16 * ppm, 1.7 * ppm, PAL.stencil);
  };
}

// The cab's flank: the nose-split line, panel seams, and on the port side the side door.
function cabFlank(side) {
  return (pen, pw, ph, ppm) => {
    const ux = (z) => (side === PORT ? 11.7 - z : z - CAB.aft) * ppm;
    const vy = (y) => (CAB.roof - y) * ppm;
    pen.clearRect(0, 0, pw, ph);
    seams(pen, [ux(9.9)], [vy(3.4), vy(5.7)], pw, ph, ppm);
    pen.strokeStyle = 'rgba(16,16,14,0.7)';
    pen.lineWidth = ppm * 0.02;
    pen.beginPath();
    pen.moveTo(0, vy(3.35));
    pen.lineTo(pw, vy(3.35));
    pen.stroke();
    if (side === PORT) {
      // The side door, its handle and the word on the step plate under it.
      pen.strokeStyle = 'rgba(16,16,14,0.8)';
      pen.lineWidth = ppm * 0.025;
      pen.strokeRect(ux(9.75), vy(5.3), 1.0 * ppm, 2.1 * ppm);
      pen.fillStyle = 'rgba(16,16,14,0.8)';
      pen.fillRect(ux(9.0) - ppm * 0.05, vy(4.3), ppm * 0.1, ppm * 0.22);
      word(pen, 'STEP', ux(9.25), vy(3.55), 0.12 * ppm, 0.6 * ppm, PAL.stencil);
    }
    streak(pen, ux(10.5), vy(5.7), ppm * 0.9, ppm * 0.08, 0.3);
    streak(pen, ux(9.4), vy(3.35), ppm * 0.5, ppm * 0.07, 0.3);
  };
}

// The cab's chin plate: the nose number under a cheat line.
function nosePlate(pen, pw, ph) {
  pen.clearRect(0, 0, pw, ph);
  pen.fillStyle = PAL.ochreWorn;
  pen.fillRect(0, ph * 0.04, pw, ph * 0.08);
  pen.fillStyle = 'rgba(16,16,14,0.7)';
  pen.fillRect(0, ph * 0.9, pw, 1.5);
  word(pen, 'ML-12', pw / 2, ph * 0.54, ph * 0.62, pw * 0.5, PAL.stencil, { track: 3 });
}

// The roof of the neck and spine, from above with the nose at the left: seams, the walkway's
// STEP marks, NO STEP beside it and the registration.
function roofMarks(pen, pw, ph, ppm) {
  const ux = (z) => (CAB.aft - z) * ppm;
  const vy = (x) => (x + 1.4) * ppm;
  pen.clearRect(0, 0, pw, ph);
  seams(pen, RIBS.map(ux), [vy(-0.7), vy(0.7)], pw, ph, ppm);
  for (let i = 0; i < 6; i += 1) {
    const z = 6.6 - i * 2.9;
    if (z > -1.4 && z < 0.5) continue;
    word(pen, 'STEP', ux(z), vy(0), 0.22 * ppm, 0.9 * ppm, PAL.white);
  }
  word(pen, 'ML-12', ux(-2.2), vy(0.98), 0.4 * ppm, 1.6 * ppm, PAL.stencil);
  word(pen, 'ML-12', ux(-2.2), vy(-0.98), 0.4 * ppm, 1.6 * ppm, PAL.stencil);
  word(pen, 'NO STEP', ux(2.6), vy(1.03), 0.2 * ppm, 1.2 * ppm, PAL.danger);
  word(pen, 'NO STEP', ux(2.6), vy(-1.03), 0.2 * ppm, 1.2 * ppm, PAL.danger);
  for (let i = 0; i < 8; i += 1) streak(pen, ux(7 - hash(i) * 17), vy(-1.3 + hash(i + 5) * 2.6), ppm * 0.6, ppm * 0.07, 0.25);
}

///////////////
// The cab
///////////////

// Half the cab's width at a point of its profile: full aft, narrowing into the face.
function halfAt([z]) {
  if (z <= CAB.brow[0]) return CAB.half;
  const face = [[CAB.brow[0], CAB.faceHalf.brow], [CAB.sill[0], CAB.faceHalf.sill], [CAB.chin[0], CAB.faceHalf.chin], [CAB.foot[0] - 0.001, CAB.faceHalf.foot]];
  for (let i = 0; i < face.length - 1; i += 1) {
    const [z0, h0] = face[i];
    const [z1, h1] = face[i + 1];
    if (z <= Math.max(z0, z1)) return h0 + (h1 - h0) * Math.min(1, Math.max(0, (z - z0) / (z1 - z0)));
  }
  return CAB.faceHalf.foot;
}

// The cab's shell: its profile swept across, each point at its own half width, closed at both
// flanks; the belly left open (built with its hatch below). Every face looks outward, so from
// inside the cab the shell is not drawn and the room's windows see past it.
function cabShell(material) {
  const ring = CAB_PROFILE.map(([z, y]) => ({ z, y, h: halfAt([z]) }));
  const positions = [];
  const centre = new THREE.Vector3(0, (CAB.roof + CAB.belly) / 2, (CAB.aft + CAB.chin[0]) / 2);
  const tri = (a, b, c) => {
    const [va, vb, vc] = [a, b, c].map((p) => new THREE.Vector3(...p));
    const n = new THREE.Vector3().crossVectors(vb.clone().sub(va), vc.clone().sub(va));
    const out = va.clone().add(vb).add(vc).multiplyScalar(1 / 3).sub(centre);
    positions.push(...(n.dot(out) >= 0 ? [...a, ...b, ...c] : [...a, ...c, ...b]));
  };
  // Round the profile, but not along the belly (the last edge).
  for (let i = 0; i < ring.length - 2; i += 1) {
    const p = ring[i];
    const q = ring[i + 1];
    tri([p.h, p.y, p.z], [-p.h, p.y, p.z], [q.h, q.y, q.z]);
    tri([-p.h, p.y, p.z], [-q.h, q.y, q.z], [q.h, q.y, q.z]);
  }
  // The flanks: the profile as a fan on each side.
  for (const s of [-1, 1]) {
    for (let i = 1; i < ring.length - 1; i += 1) tri([s * ring[0].h, ring[0].y, ring[0].z], [s * ring[i].h, ring[i].y, ring[i].z], [s * ring[i + 1].h, ring[i + 1].y, ring[i + 1].z]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, material);
}

// The glass, its frames, the wipers and the dark panel ahead of the brow. The panes are fused
// into one lit mesh (warm behind, so the cab reads lit from the porch); the posts and frames
// stand in `body`.
function glazing(g, body, hm) {
  const inside = [0, 4.4, 10.5];
  const proud = (p) => [p[0] * 1.004, p[1] + 0.004, p[2] + 0.006];
  const panes = [];
  const pane = (corners) => panes.push(quad(corners, inside));
  for (const [u0, u1, v0, v1] of GLAZING.windscreen) pane([onFace(u0, v0), onFace(u1, v0), onFace(u1, v1), onFace(u0, v1)].map(proud));
  for (const [u0, u1, v0, v1] of GLAZING.chin) pane([onChin(u0, v0), onChin(u1, v0), onChin(u1, v1), onChin(u0, v1)].map(proud));
  const { z0, z1, y0, y1 } = GLAZING.side;
  const brow = GLAZING.eyebrow;
  for (const s of [-1, 1]) {
    const x = s * (CAB.half + 0.005);
    const sideGlass = [[x, y0, z0], [x, y0, z1 - 0.3], [x, y1, z1], [x, y1, z0]];
    pane(sideGlass);
    frame(body, sideGlass, hm.dark, [s, 0, 0], 0.07, 0.05);
    const roof = [[s * brow.x0, CAB.roof + 0.005, brow.z0], [s * brow.x1, CAB.roof + 0.005, brow.z0], [s * brow.x1, CAB.roof + 0.005, brow.z1], [s * brow.x0, CAB.roof + 0.005, brow.z1]];
    pane(roof);
  }
  // The lower bay's aft window, in the same glass.
  const win = LOWER.window;
  const zw = LOWER.aft - 0.016;
  const aft = [[-win.half, win.y0, zw], [win.half, win.y0, zw], [win.half, win.y1, zw], [-win.half, win.y1, zw]];
  panes.push(quad(aft, [0, (win.y0 + win.y1) / 2, LOWER.aft + 1]));
  g.add(fuse(panes, hm.lit));
  // Frames round the windscreen as a whole, the chin panes, and the posts between the panes.
  const wn = [0, 1.2, 1.5];
  frame(body, [onFace(-0.95, 0.05), onFace(0.95, 0.05), onFace(0.95, 0.95), onFace(-0.95, 0.95)], hm.dark, wn, 0.1, 0.06);
  const cn = [0, 0.25, 0.75];
  for (const [u0, u1, v0, v1] of GLAZING.chin) frame(body, [onChin(u0, v0), onChin(u1, v0), onChin(u1, v1), onChin(u0, v1)], hm.dark, cn, 0.07, 0.05);
  for (const u of [-0.34, 0.34]) bar(body, onFace(u, 0.03), onFace(u, 0.97), 0.08, 0.07, hm.dark, wn);
  // Two wipers parked along the sill: pivot low, arm and blade lying up the glass.
  for (const [pu, tu] of [[-0.62, 0.0], [0.34, 0.92]]) {
    const pivot = onFace(pu, 0.97);
    const tip = onFace(tu, 0.82);
    bar(body, pivot, tip, 0.018, 0.02, hm.steel, wn);
    bar(body, onFace(pu + (tu - pu) * 0.35, 0.93), tip, 0.032, 0.02, hm.rubber, wn);
  }
  // The dark anti-glare panel ahead of the brow on the roof.
  box(body, CAB.half * 2 - 0.2, 0.02, 0.7, hm.glare, 0, CAB.roof + 0.011, CAB.brow[0] - 0.4, false);
}

// The belly round the hatch: four plates leaving the opening the stair folds into, as pieces to
// be fused with the other lit undersides.
function belly() {
  const y = CAB.belly;
  const plate = (x0, x1, za, zb) => slab(x1 - x0, 0.04, zb - za, (x0 + x1) / 2, y + 0.02, (za + zb) / 2);
  return [
    plate(-CAB.half, CAB.half, CAB.aft, HATCH.z0),
    plate(-CAB.half, CAB.half, HATCH.z1, CAB.foot[0]),
    plate(-CAB.half, -HATCH.half, HATCH.z0, HATCH.z1),
    plate(HATCH.half, CAB.half, HATCH.z0, HATCH.z1),
  ];
}

// The cab's outside fittings: the roof lamps, the mirror arms, the pitot, the landing-lamp
// housings and nose bumper, the side door's rail and steps.
function cabFittings(body, hm, halos) {
  const amber = new THREE.MeshBasicMaterial({ color: PAL.amber, toneMapped: false });
  for (const x of [-1.1, -0.55, 0, 0.55, 1.1]) {
    box(body, 0.14, 0.07, 0.1, hm.dark, x, CAB.roof + 0.035, 11.66, false);
    box(body, 0.1, 0.05, 0.07, amber, x, CAB.roof + 0.075, 11.66, false);
    halos.small.push([[x, CAB.roof + 0.1, 11.7], PAL.amber, 0.7]);
  }
  for (const s of [-1, 1]) {
    // A mirror on its arm at each brow corner.
    tube(body, [s * 1.55, 5.78, 11.3], [s * 2.02, 5.55, 11.62], 0.022, hm.steel, 3);
    box(body, 0.05, 0.36, 0.22, hm.dark, s * 2.06, 5.38, 11.68, false);
    box(body, 0.012, 0.3, 0.17, hm.chrome, s * 2.085, 5.38, 11.68, false);
  }
  // The pitot on the starboard flank, forward.
  tube(body, [-1.38, 4.5, 12.55], [-1.38, 4.5, 13.45], 0.018, hm.steel, 3);
  // The landing lamps: a housing each side in the chin, below the glass, looking forward.
  const white = new THREE.MeshBasicMaterial({ color: PAL.lamp, toneMapped: false });
  for (const s of [-1, 1]) {
    const at = [s * 0.78, 3.72, 13.24];
    cyl(body, 0.2, 0.22, 0.2, hm.dark, ...at, 8, false).rotation.x = Math.PI / 2;
    cyl(body, 0.15, 0.15, 0.03, white, at[0], at[1], at[2] + 0.11, 8, false).rotation.x = Math.PI / 2;
    box(body, 0.46, 0.04, 0.12, hm.dark, at[0], at[1] + 0.22, at[2] - 0.05, false);
    halos.big.push([[at[0], at[1], at[2] + 0.2], PAL.lamp, 0.9]);
  }
  // The nose foot: a bumper bar across the belly's forward edge with hazard stripes on its face.
  box(body, 2.3, 0.1, 0.16, hm.dark, 0, 3.02, 13.14, false);
  box(body, 2.0, 0.06, 0.02, hm.hazard, 0, 3.02, 13.225, false);
  for (const s of [-1, 1]) box(body, 0.1, 0.18, 0.16, hm.steel, s * 0.45, 3.04, 13.16, false);
  // The side door's grab rail and the steps down from its sill, on the port flank.
  const x = CAB.half + 0.1;
  tube(body, [x, 3.5, 9.88], [x, 5.2, 9.88], 0.022, hm.steel, 3);
  for (const y of [3.6, 5.1]) tube(body, [CAB.half, y, 9.88], [x, y, 9.88], 0.018, hm.steel, 3);
  box(body, 0.36, 0.05, 0.62, hm.dark, CAB.half + 0.08, 3.2, 9.2, false);
  for (const z of [8.92, 9.5]) tube(body, [CAB.half + 0.08, 3.18, z], [CAB.half + 0.08, 1.85, z], 0.025, hm.steel, 3);
  for (let i = 0; i < 3; i += 1) tube(body, [CAB.half + 0.08, 2.8 - i * 0.4, 8.92], [CAB.half + 0.08, 2.9 - i * 0.32, 9.5], 0.022, hm.steel, 3);
}

///////////////
// The spine
///////////////

// A work lamp: a short housing and a lit lens looking `face` ('down' or '-z'), cheap in triangles.
function floodLamp(body, hm, [x, y, z], face, size = 0.26) {
  const lens = new THREE.MeshBasicMaterial({ color: PAL.lamp, toneMapped: false });
  const down = face === 'down';
  box(body, size, down ? size * 0.5 : size, down ? size : size * 0.5, hm.dark, x, y, z, false);
  box(body, size * 0.78, down ? 0.012 : size * 0.78, down ? size * 0.78 : 0.012, lens, x, down ? y - size * 0.26 : y, down ? z : z - size * 0.26, false);
}

// Frames and longerons, the tanks, the portholes, the louvres and hatches on each flank.
function spineFlanks(body, hm, halos, litGlass) {
  for (const s of [-1, 1]) {
    const x = s * (SPINE.half + 0.02);
    // The frames showing as ribs, and the longerons along the top and bottom edges.
    for (const z of RIBS.filter((_, i) => i % 2 === 0)) box(body, 0.05, SPINE.top - SPINE.under - 0.1, 0.12, hm.dark, x, (SPINE.top + SPINE.under) / 2, z, false);
    for (const y of [SPINE.top - 0.1, SPINE.under + 0.1]) box(body, 0.06, 0.1, SPINE.fore - SPINE.aft, hm.dark, x, y, (SPINE.fore + SPINE.aft) / 2, false);
    // A tank along the flank on two saddles, with domed ends and a band at each saddle.
    const tx = s * (SPINE.half + 0.45);
    const tz = -4.0;
    cyl(body, 0.45, 0.45, 1.8, hm.panel, tx, 5.3, tz, 12, true).rotation.x = Math.PI / 2;
    for (const dz of [-0.9, 0.9]) cyl(body, 0.2, 0.45, 0.18, hm.panel, tx, 5.3, tz + dz + Math.sign(dz) * 0.09, 8, false).rotation.x = Math.sign(dz) * Math.PI / 2;
    for (const dz of [-0.55, 0.55]) box(body, 0.4, 0.5, 0.1, hm.dark, s * (SPINE.half + 0.18), 5.3, tz + dz, false);
    // The feed from the tank: a pipe up the flank to the conduit.
    run(body, [[tx, 5.3, tz + 0.95], [tx, 5.3, tz + 1.15], [s * (SPINE.half + 0.1), 5.9, tz + 1.5], [s * (SPINE.half + 0.1), 6.9, tz + 1.5]], 0.03, hm.steel, 4);
    // Conduit along the top of the flank, clipped to the frames.
    const cx = s * (SPINE.half + 0.1);
    run(body, [[cx, 7.05, 2.6], [cx, 7.05, -2.0], [cx, 6.86, -2.4], [cx, 6.86, -8.4]], 0.036, hm.steel, 4);
    // Access hatches: a raised plate, its dogs and handle.
    for (const [z, y, w, h] of [[3.0, 5.65, 0.5, 0.45], [-7.0, 5.7, 1.0, 0.6]]) {
      box(body, 0.03, h, w, hm.panel, x + s * 0.015, y, z, false);
      box(body, 0.045, 0.04, w * 0.3, hm.steel, x + s * 0.035, y, z, false);
    }
    // Louvres: slats in a frame, aft and forward.
    for (const lz of [1.9, -9.6]) {
      for (let i = 0; i < 3; i += 1) box(body, 0.05, 0.05, 0.5, hm.panel, x + s * 0.045, 5.55 + i * 0.15, lz, false).rotation.z = s * -0.5;
    }
    // The porthole row, matching the passage's: z 3, 0, -3, -6 at y 6.5.
    for (const z of [3, 0, -3, -6]) {
      box(body, 0.06, 0.34, 0.34, hm.dark, s * (SPINE.half + 0.035), 6.5, z, false);
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), litGlass);
      pane.position.set(s * (SPINE.half + 0.067), 6.5, z);
      pane.rotation.y = s * Math.PI / 2;
      body.add(pane);
      halos.small.push([[s * (SPINE.half + 0.1), 6.5, z], PAL.glow, 0.45]);
    }
  }
}

// The roof: the walkway on its grating with a rail, the radiators and the berthing ring aft, the
// aerial and the dish rooted in it.
function spineRoof(body, hm) {
  const y = SPINE.top;
  box(body, 0.9, 0.03, 16.3, hm.dark, 0, y + 0.015, -0.2, false);
  for (const s of [-1, 1]) {
    for (let z = 7.5; z > -8.3; z -= 4.0) tube(body, [s * 0.5, y, z], [s * 0.5, y + 0.85, z], 0.022, hm.steel, 3);
    tube(body, [s * 0.5, y + 0.85, 7.5], [s * 0.5, y + 0.85, -7.9], 0.02, hm.steel, 3);
    tube(body, [s * 0.5, y + 0.45, 7.5], [s * 0.5, y + 0.45, -7.9], 0.016, hm.steel, 3);
    // Radiators aft: a folded panel each side with its cooling slats and a header pipe.
    const rx = s * 1.0;
    box(body, 0.78, 0.04, 1.8, hm.panel, rx, y + 0.28, -9.7, false).rotation.z = s * 0.28;
    for (let i = 0; i < 2; i += 1) box(body, 0.74, 0.03, 0.05, hm.dark, rx, y + 0.31, -9.2 - i * 0.9, false).rotation.z = s * 0.28;
    box(body, 0.08, 0.2, 1.7, hm.steel, s * 0.62, y + 0.1, -9.7, false);
  }
  // The berthing ring on the roof aft: a collar, a ring and four latches.
  cyl(body, 0.44, 0.5, 0.1, hm.dark, 0, y + 0.05, -9.7, 12, false);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 4, 10), hm.steel);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, y + 0.13, -9.7);
  body.add(ring);
  // The aerial: a whip on a mast forward on the neck's starboard side, with a short blade beside it.
  cyl(body, 0.12, 0.16, 0.08, hm.dark, -1.1, y + 0.04, 6.6, 10, false);
  tube(body, [-1.1, y + 0.08, 6.6], [-1.1, y + 1.5, 6.6], 0.016, hm.steel, 3);
  tube(body, [-1.1, y + 1.1, 6.25], [-1.1, y + 1.1, 6.95], 0.012, hm.steel, 3);
  box(body, 0.04, 0.4, 0.22, hm.panel, -0.85, y + 0.22, 6.0, false);
  // The dish on a gimballed mount, on the port side: pedestal, yoke, the dish tipped skyward and
  // aft with its feed on three legs.
  cyl(body, 0.14, 0.2, 0.12, hm.dark, 1.05, y + 0.06, 5.8, 12, false);
  cyl(body, 0.06, 0.08, 0.5, hm.steel, 1.05, y + 0.37, 5.8, 8, false);
  box(body, 0.5, 0.05, 0.08, hm.dark, 1.05, y + 0.64, 5.8, false);
  for (const dx of [-0.25, 0.25]) box(body, 0.05, 0.26, 0.08, hm.dark, 1.05 + dx, y + 0.76, 5.8, false);
  const mount = new THREE.Group();
  mount.position.set(1.05, y + 0.85, 5.8);
  mount.rotation.set(-0.7, 0.4, 0);
  body.add(mount);
  const dish = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 3, 0, Math.PI * 2, 0, 0.75), new THREE.MeshStandardMaterial({ color: PAL.white, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }));
  dish.position.y = -0.45;
  mount.add(dish);
  for (const a of [0, 2.1, 4.2]) tube(mount, [Math.cos(a) * 0.36, 0.0, Math.sin(a) * 0.36], [0, 0.45, 0], 0.012, hm.steel, 3);
  cyl(mount, 0.03, 0.05, 0.12, hm.dark, 0, 0.45, 0, 8, false);
}

// The aft face of the spine: the access hatch, the work lights and the thruster blocks at its
// corners, the centre engine's cowl standing from it.
function spineAft(body, hm, halos) {
  const z = SPINE.aft;
  box(body, 0.5, 0.9, 0.03, hm.panel, -1.07, 5.95, z - 0.016, false);
  frame(body, [[-0.82, 5.5, z], [-1.32, 5.5, z], [-1.32, 6.4, z], [-0.82, 6.4, z]], hm.dark, [0, 0, -1], 0.05, 0.04);
  box(body, 0.05, 0.12, 0.04, hm.steel, -0.95, 5.95, z - 0.06, false);
  for (const s of [-1, 1]) {
    floodLamp(body, hm, [s * 1.15, 6.75, z - 0.08], '-z', 0.2);
    halos.small.push([[s * 1.15, 6.75, z - 0.2], PAL.lamp, 0.8]);
    // A thruster block of two small bells at each aft corner: one out, one up or down.
    for (const y of [4.85, 7.05]) {
      const dir = y > 6 ? 1 : -1;
      box(body, 0.3, 0.2, 0.22, hm.dark, s * 1.15, y, z - 0.11, false);
      cyl(body, 0.09, 0.04, 0.12, hm.steel, s * 1.15 + s * 0.2, y, z - 0.1, 4, false).rotation.z = -s * Math.PI / 2;
      cyl(body, 0.09, 0.04, 0.12, hm.steel, s * 1.15, y + dir * 0.13, z - 0.1, 4, false).rotation.z = dir > 0 ? 0 : Math.PI;
    }
  }
}

///////////////
// Engines and thrusters
///////////////

// The fixed parts of every nozzle fused into two meshes (the steel bells; the collars and soot
// rings) and the throats into one mesh for each set that lights together, so the seven nozzles
// are drawn in five calls instead of twenty-eight. Each nozzle keeps the fields flight.js drives.
function fuseNozzles(g, sets) {
  const bells = [];
  for (const list of sets) {
    const material = basic('#2A1C12', { fog: false });
    const throats = [];
    for (const n of list) {
      n.group.updateMatrix();
      const [bell, collar, ring, throat] = n.group.children.filter((c) => c.isMesh);
      for (const mesh of [collar, ring]) n.group.remove(mesh);      // the collar is inside the cowl, the lip's soot ring is the cowl's
      bell.updateMatrix();
      const { points, segments } = bell.geometry.parameters;
      const lathe = new THREE.LatheGeometry(points.filter((_, i) => i % 2 === 0), segments).toNonIndexed();   // half the profile steps: the same flare in half the triangles
      bells.push({ geo: lathe.applyMatrix4(n.group.matrix.clone().multiply(bell.matrix)), color: bell.material.color });
      n.group.remove(bell);
      // The throat as a flat disc facing aft, which is all the lit throat needs to be.
      const { radiusTop, radialSegments } = throat.geometry.parameters;
      const disc = new THREE.CircleGeometry(radiusTop, radialSegments);
      disc.rotateY(Math.PI);
      disc.translate(0, 0, throat.position.z);
      throats.push({ geo: disc.applyMatrix4(n.group.matrix) });
      n.group.remove(throat);
      n.throat = { material };
    }
    g.add(fuse(throats, material));
  }
  const bellMat = std(PAL.steel, { rough: 0.45, metal: 0.7, side: THREE.DoubleSide });
  bellMat.vertexColors = true;
  g.add(fuse(bells, bellMat, true));
}

// The engines: a braced pylon and a cowled nacelle for each big one, the bell standing out of its
// aft end on a gimbal ring and two actuators; the small one on the spine's aft face.
function engines(g, body, hm) {
  return MAINS.map(({ id, at: [x, y, z], r, len }) => {
    const s = Math.sign(x);
    const cr = r * 1.08;
    const lip = z - len / 2;
    if (id !== 'centre') {
      const mid = lip + 1.5 + 1.2;          // the cowl runs from 1.5 forward of the lip, 2.4 long
      cyl(body, cr, cr, 2.4, hm.panel, x, y, mid, 16, true).rotation.x = Math.PI / 2;
      cyl(body, cr * 0.5, cr, 0.7, hm.panel, x, y, mid + 1.55, 12, true).rotation.x = Math.PI / 2;
      // The pylon, with feed lines along its top at its edges.
      box(body, Math.abs(x) - SPINE.half, 0.5, 2.4, hm.dark, s * (SPINE.half + (Math.abs(x) - SPINE.half) / 2), y, mid, true);
      tube(body, [s * 1.4, 6.28, mid - 0.95], [s * (Math.abs(x) - 0.9), 6.28, mid - 0.95], 0.055, hm.steel, 4);
      tube(body, [s * 1.4, 6.28, mid + 0.95], [s * (Math.abs(x) - 0.9), 6.28, mid + 0.95], 0.04, hm.rubber, 3);
      // Braces: a strut fore and aft, upper and lower, rooted in the spine's frames.
      for (const [sz, spineY, tipY, tipZ] of [[-7.6, 7.0, 6.75, mid + 1.1], [-10.5, 4.85, 5.4, mid - 0.9]]) {
        tube(body, [s * (SPINE.half + 0.02), spineY, sz], [s * (Math.abs(x) - 1.0), tipY, tipZ], 0.075, hm.steel, 6);
        box(body, 0.14, 0.2, 0.2, hm.dark, s * (SPINE.half + 0.02), spineY, sz, false);
      }
      // The gimbal: a ring round the bell's neck and two actuators from the cowl's aft face.
      const gim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.66, 0.055, 4, 12), hm.steel);
      gim.position.set(x, y, lip + 1.5 - 0.3);
      body.add(gim);
    } else {
      cyl(body, r * 1.1, r * 1.1, 0.8, hm.panel, x, y, SPINE.aft - 0.4, 12, true).rotation.x = Math.PI / 2;
      const gim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, 0.04, 4, 12), hm.steel);
      gim.position.set(x, y, SPINE.aft - 0.88);
      body.add(gim);
      tube(body, [0, 6.7, SPINE.aft - 0.5], [0, 6.85, LAMPS.tail[2]], 0.03, hm.steel, 3);
    }
    const n = nozzle(g, hm, [x, y, lip], r * 0.95, len * 0.45, { sides: id === 'centre' ? 14 : 24, reach: 7 });
    n.centre = id === 'centre';
    return n;
  });
}

// The lift thrusters: each nozzle in a short faired housing hung from the neck or spine at the leg
// root, with a bracket and a DANGER plate on its fore facet.
function lifts(g, body, hm, deco) {
  return LIFTS.map(([x, y, z]) => {
    const s = Math.sign(x);
    cyl(body, 0.4, 0.4, 0.78, hm.panel, x, y + 0.39, z, 8, true).rotation.y = Math.PI / 8;
    cyl(body, 0.41, 0.41, 0.07, hm.soot, x, y + 0.07, z, 8, false).rotation.y = Math.PI / 8;
    const root = z > 0 ? NECK.half : SPINE.half;
    box(body, Math.abs(x) - root, 0.34, 0.4, hm.dark, s * (root + (Math.abs(x) - root) / 2), y + 0.55, z, false);
    deco.put('placard', [x, y + 0.5, z + 0.375], [1, 0, 0], [0, 1, 0]);
    return nozzle(g, hm, [x, y, z], 0.32, 0.4, { down: true, sides: 8, color: PAL.lift, reach: 5 });
  });
}

///////////////
// Lights
///////////////

// Lamp halos as a Points mesh, one draw call, each halo a vertex of the colour and strength given.
function halo(parent, list, size) {
  if (!list.length) return;
  const texture = canvasTex(64, 64, (pen) => {
    const r = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, 64, 64);
  });
  const position = new Float32Array(list.length * 3);
  const color = new Float32Array(list.length * 3);
  list.forEach(([at, tint, strength], i) => {
    position.set(at, i * 3);
    const c = new THREE.Color(tint).multiplyScalar(strength);
    color.set([c.r, c.g, c.b], i * 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: texture, size, sizeAttenuation: true, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  points.frustumCulled = false;
  parent.add(points);
}

// Pools of light: gradient quads lying on a surface, additive; one mesh for all. Each is
// [centre, normal, radius, strength].
function pools(parent, list, tint) {
  const texture = canvasTex(64, 64, (pen) => {
    const r = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.5, 'rgba(255,255,255,0.35)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, 64, 64);
  });
  const pieces = list.map(([c, n, rad, strength]) => {
    const normal = V(...n);
    const a = Math.abs(normal.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(normal, a).normalize().multiplyScalar(rad);
    const v = new THREE.Vector3().crossVectors(normal, u).normalize().multiplyScalar(rad);
    const centre = V(...c);
    const corner = (p, q) => centre.clone().addScaledVector(u, p).addScaledVector(v, q).toArray();
    const piece = quad([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], centre.clone().addScaledVector(normal, -1).toArray(), [[0, 0], [1, 0], [1, 1], [0, 1]]);
    piece.color = new THREE.Color(1, 1, 1).multiplyScalar(strength);
    return piece;
  });
  const material = new THREE.MeshBasicMaterial({ map: texture, color: tint, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, vertexColors: true, fog: false, side: THREE.DoubleSide });
  const mesh = fuse(pieces, material, true);
  mesh.renderOrder = 3;
  parent.add(mesh);
  return mesh;
}

///////////////
// The whole outside
///////////////

export function build(g, hm0) {
  const body = new THREE.Group();
  g.add(body);
  const halos = { small: [], big: [] };
  const deco = atlas(2048, 512);
  const hm = { ...hm0, lit: std(PAL.glass, { rough: 0.1, metal: 0.4, opacity: 0.84, emissive: '#6E5636', ei: 0.9 }) };

  // The cab, its glass and fittings.
  const cab = cabShell(hm.paint);
  cab.castShadow = true;
  body.add(cab);
  glazing(g, body, hm);
  cabFittings(body, hm, halos);
  // The ochre band along the cab's flanks and on along the spine.
  for (const s of [-1, 1]) {
    box(body, 0.02, 0.32, CAB.brow[0] - CAB.aft, hm.band, s * (CAB.half + 0.01), 4.05, (CAB.aft + CAB.brow[0]) / 2, false);
    box(body, 0.02, 0.32, SPINE.fore - SPINE.aft, hm.band, s * (SPINE.half + 0.01), 6.3, (SPINE.fore + SPINE.aft) / 2, false);
  }
  // The neck, the lower bay under it, the spine. The crew room's door and the spine passage run
  // through the neck's end faces and the spine's fore face, so those are cut where they run: the
  // neck's front face over the cab's roof and its back face outside the spine's section are what is
  // seen from outside, and stay.
  block(body, hm.paint, [-NECK.half, NECK.half, NECK.under, NECK.top, NECK.aft, NECK.fore], {
    fore: [-CREW_DOOR_HOLE.half, CREW_DOOR_HOLE.half, NECK.under, CREW_DOOR_HOLE.top],
    aft: [-SPINE.half, SPINE.half, SPINE.under, SPINE.top],
  });
  box(body, LOWER.half * 2, LOWER.top - LOWER.belly, LOWER.fore - LOWER.aft, hm.panel, 0, (LOWER.top + LOWER.belly) / 2, (LOWER.fore + LOWER.aft) / 2, true);
  block(body, hm.paint, [-SPINE.half, SPINE.half, SPINE.under, SPINE.top, SPINE.aft, SPINE.fore], { fore: 'open' });
  spineFlanks(body, hm, halos, new THREE.MeshBasicMaterial({ color: PAL.glow, toneMapped: false }));
  spineRoof(body, hm);
  spineAft(body, hm, halos);

  // The undersides, warm and lit from below by the floods: the belly plates, the neck's and the
  // lower bay's undersides and the spine's, fused into one mesh with its own glow.
  const under = std(PAL.panel, { rough: 0.7, metal: 0.05, emissive: '#3A3226', ei: 0.9 });
  g.add(fuse([
    ...belly(),
    slab(NECK.half * 2 - 0.1, 0.03, NECK.fore - NECK.aft, 0, NECK.under - 0.012, (NECK.aft + NECK.fore) / 2),
    slab(SPINE.half * 2 - 0.1, 0.03, SPINE.fore - SPINE.aft, 0, SPINE.under - 0.012, (SPINE.fore + SPINE.aft) / 2),
    slab(LOWER.half * 2 - 0.1, 0.03, LOWER.fore - LOWER.aft, 0, LOWER.belly - 0.012, (LOWER.fore + LOWER.aft) / 2),
  ], under));

  // The floods: four under the spine along the slot, two pairs under the cab's belly.
  // The pair by the hatch pool no wider than the belly beside it: the stair comes down through the
  // hatch between them, and a pool across it would hang over the treads.
  const floods = [];
  const reach = new Map();
  for (const z of [2.35, -1.65, -5.65, -9.5]) floods.push([0, SPINE.under - 0.04, z]);
  for (const [x, z, r] of [[1.15, 9.5, 0.55], [-1.15, 9.5, 0.55], [0.8, 12.1, 1.0], [-0.8, 12.1, 1.0]]) {
    floods.push([x, CAB.belly - 0.04, z]);
    reach.set(floods[floods.length - 1], r);
  }
  const spill = [];
  for (const at of floods) {
    floodLamp(body, hm, at, 'down');
    halos.small.push([[at[0], at[1] - 0.1, at[2]], PAL.lamp, 0.9]);
    spill.push([[at[0], at[1] - 0.075, at[2]], [0, -1, 0], reach.get(at) ?? 1.3, 0.55]);
  }
  pools(g, spill, '#FFE2B0');

  // The engines, the lift thrusters and the marks that belong to them.
  const mains = engines(g, body, hm);
  const lifters = lifts(g, body, hm, deco);
  fuseNozzles(g, [mains.filter((n) => !n.centre), mains.filter((n) => n.centre), lifters]);

  // The lights: red to port, green to starboard, white at the tail, the beacon on the spine top.
  for (const [at, color, s] of [[LAMPS.red, PAL.red, 1], [LAMPS.green, PAL.green, -1], [LAMPS.tail, PAL.lamp, 0]]) {
    box(body, 0.12, 0.12, 0.12, hm.lamp, ...at, false).material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    if (s) box(body, 0.14, 0.2, 0.3, hm.dark, at[0] - s * 0.08, at[1], at[2], false);
    halos.small.push([at, color, 1]);
  }
  cyl(body, 0.12, 0.14, 0.15, hm.dark, LAMPS.beacon[0], LAMPS.beacon[1] - 0.12, LAMPS.beacon[2], 10, false);
  const beacon = glow(g, PAL.red, 1.4, ...LAMPS.beacon, 0);
  // The cab's glow, thrown ahead of the glass.
  for (const x of [-0.65, 0.65]) halos.big.push([[x, 5.0, 12.7], PAL.glow, 0.5]);
  halo(g, halos.small, 0.7);
  halo(g, halos.big, 1.9);

  // The marks, from the atlas.
  const L = SPINE.fore - SPINE.aft;
  deco.item('spine-port', L, SPINE.top - SPINE.under, spineFlank(PORT));
  deco.item('spine-star', L, SPINE.top - SPINE.under, spineFlank(-PORT));
  deco.item('cab-port', 11.7 - CAB.aft, CAB.roof - CAB.belly, cabFlank(PORT));
  deco.item('cab-star', 11.7 - CAB.aft, CAB.roof - CAB.belly, cabFlank(-PORT));
  deco.item('nose', 2.1, 0.6, nosePlate, 80);
  deco.item('roof', CAB.aft - SPINE.aft, 2.8, roofMarks);
  deco.item('pylon', 1.4, 0.44, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    word(pen, 'ML-12', pw / 2, ph * 0.5, ph * 0.7, pw * 0.9, PAL.stencil, { track: 2 });
  }, 90);
  deco.item('danger-r', 0.9, 0.29, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    arrow(pen, pw, ph, 'right');
  }, 150);
  deco.item('danger-l', 0.9, 0.29, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    arrow(pen, pw, ph, 'left');
  }, 150);
  deco.item('nostep', 0.9, 0.2, (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    word(pen, 'NO STEP', pw / 2, ph * 0.5, ph * 0.8, pw * 0.92, PAL.stencil);
  }, 130);
  deco.item('hoist', 0.8, 0.14, (pen, pw, ph) => {
    pen.fillStyle = PAL.hazard;
    pen.fillRect(0, 0, pw, ph);
    word(pen, 'HOIST POINT', pw / 2, ph * 0.52, ph * 0.7, pw * 0.92, PAL.stencil);
  }, 160);
  deco.item('placard', 0.3, 0.12, (pen, pw, ph) => {
    pen.fillStyle = PAL.hazard;
    pen.fillRect(0, 0, pw, ph);
    pen.strokeStyle = PAL.danger;
    pen.lineWidth = ph * 0.1;
    pen.strokeRect(ph * 0.05, ph * 0.05, pw - ph * 0.1, ph * 0.9);
    word(pen, 'DANGER', pw / 2, ph * 0.52, ph * 0.5, pw * 0.86, PAL.danger);
  }, 200);
  const big = MAINS[0];
  const mid = big.at[2] - big.len / 2 + 1.5 + 1.2;
  for (const s of [-1, 1]) {
    const port = s === PORT;
    const right = port ? [0, 0, -1] : [0, 0, 1];
    const out = SPINE.half + 0.047;
    deco.put(port ? 'spine-port' : 'spine-star', [s * out, (SPINE.top + SPINE.under) / 2, (SPINE.fore + SPINE.aft) / 2], right, [0, 1, 0]);
    deco.put(port ? 'cab-port' : 'cab-star', [s * (CAB.half + 0.03), (CAB.roof + CAB.belly) / 2, (CAB.aft + 11.7) / 2], right, [0, 1, 0]);
    for (const z of BEAMS.z) deco.put('hoist', [s * (out + 0.005), 4.83, z], right, [0, 1, 0]);
    deco.put(port ? 'danger-r' : 'danger-l', [s * (big.at[0] + big.r * 1.08 + 0.012), 5.95, mid + 0.55], right, [0, 1, 0]);
    deco.put('nostep', [s * big.at[0], big.at[1] + big.r * 1.08 + 0.006, mid - 0.3], [0, 0, -1], [-1, 0, 0]);
    deco.put('pylon', [s * 2.2, 6.205, mid + 0.05], [0, 0, -1], [-1, 0, 0]);
  }
  deco.put('nose', [0, 3.34, CAB.chin[0] + 0.02], [1, 0, 0], [0, 1, 0]);
  deco.put('roof', [0, SPINE.top + 0.045, (CAB.aft + SPINE.aft) / 2], [0, 0, -1], [-1, 0, 0]);
  deco.build(g);

  // The wash the lift thrusters throw on the deck: a flat glow lying on it, left on the berth
  // with the ground kit, since it is the deck that is lit. The floods' pools lie beside it.
  const berth = ground(g);
  const wash = new THREE.Mesh(new THREE.CircleGeometry(4.5, 24), basic(PAL.lift, { additive: true, opacity: 0, fog: false }));
  wash.rotation.x = -Math.PI / 2;
  wash.position.set(0, 0.03, -0.8);
  berth.add(wash);
  pools(berth, [[[0, 0.035, 11.0], [0, 1, 0], 2.9, 0.5], [[0, 0.035, 2.35], [0, 1, 0], 2.6, 0.32], [[0, 0.035, -5.65], [0, 1, 0], 2.6, 0.32]], '#FFD9A0');
  bake(body);
  return { mains, lifts: lifters, beacon, wash };
}
