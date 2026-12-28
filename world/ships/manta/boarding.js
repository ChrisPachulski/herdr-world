// The Manta's way aboard, outside and in: the boarding ladder in the starboard leading edge, its
// slot door, the walkway painted up the wing root, the boarding step on the hump's shoulder, and
// the canopy that tips up on its back hinge, with its framed panes, hinge brackets, latches and the
// ram that lifts it. In the room, the canopy seen from the seat (its inner frame, painted green-
// grey as a fighter's is, and the handle that works it) and the glazing the hangar is seen
// through. doors(ajar) runs the whole way in, outside and in, as the doors open and shut.
//
// Frames: 09 and 12 (slots in the leading edge beside the nose), 17 (outlined walkway lanes along
// the root with WALKWAY stencils), 18, 20, 22, 23 and 25 (ladders: two rails, rungs, hooked tops,
// side rails, red tags), 22 to 24 (a canopy hinged at its back, tipped 30 to 60 degrees, its frame
// going up with it, a ram and hinge arms, a green inner frame, tinted glass), 16 (the B-2's four
// windscreen panes).
//
// Everything is in the hull's coordinates (plan.js), which are the room's.
import { THREE, sign } from '../../../storyboard/rig.js';
import { roundedBox, wear } from '../../../storyboard/shipkit.js';
import { hinge, between } from '../stock.js';
import { CANOPY, LADDER, SLOT, STEP, STEP_Y, DOOR, WALKWAY, TIMING, canopyHalf, glassAt, canopyTurn, skinTop } from './plan.js';
import { PAL, STENCIL, hullSurfaces, bin, block, cube, rod, bar, mesh, quad, tri, unit, hitBox } from './kit.js';

const [HX, HY, HZ] = CANOPY.hinge;
const SQUARE = Math.atan2(LADDER.dir[0], LADDER.dir[1]);  // turns +z of a group to point out along the ladder

///////////////
// Bent parts
///////////////

// A quarter turn of a section's outline about (x, y), from the angle `from`, in `steps` faces.
const arc = (x, y, r, from, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const a = from + (Math.PI / 2) * (i / steps);
  const n = [Math.cos(a), Math.sin(a)];
  return { p: [x + n[0] * r, y + n[1] * r], n };
});

// A section to draw along a path: a flat `w` wide and `d` deep with its corners rounded, by `under`
// on the side away from `up` and by `over` on the side toward it, as points and normals in turn.
function moulded(w, d, under, over) {
  return [
    ...arc(w / 2 - over, d / 2 - over, over, 0, 1),
    ...arc(-w / 2 + over, d / 2 - over, over, Math.PI / 2, 1),
    ...arc(-w / 2 + under, -d / 2 + under, under, Math.PI, 3),
    ...arc(w / 2 - under, -d / 2 + under, under, Math.PI * 1.5, 3),
  ];
}
// The same with a flange behind it, `wide` across and `thick` through, its corners rounded and the
// step down to the bar filleted.
function flanged(w, d, wide, thick) {
  const [a, b, top, step] = [wide / 2, w / 2, d / 2, d / 2 - thick];
  const half = [
    { p: [b + 0.005, step], n: [0, -1] },
    ...arc(a - 0.009, step + 0.009, 0.009, -Math.PI / 2, 2),
    ...arc(a - 0.004, top - 0.004, 0.004, 0, 1),
  ];
  const under = [...arc(b - 0.012, -top + 0.012, 0.012, -Math.PI / 2, 2), { p: [b, step - 0.005], n: [1, 0] }];
  const right = [...under, ...half];
  return [...right, ...right.map(({ p, n }) => ({ p: [-p[0], p[1]], n: [-n[0], n[1]] })).reverse()];
}
const tube = (r, sides) => Array.from({ length: sides }, (_, i) => {
  const n = [Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2)];
  return { p: [n[0] * r, n[1] * r], n };
});

// A path through `points` with each corner between them bent round over `r`.
function bent(points, r, steps = 5) {
  const at = points.map((p) => new THREE.Vector3(...p));
  const path = [at[0]];
  for (let i = 1; i < at.length - 1; i += 1) {
    const reach = (to) => at[i].clone().lerp(to, Math.min(0.5, r / at[i].distanceTo(to)));
    const curve = new THREE.QuadraticBezierCurve3(reach(at[i - 1]), at[i], reach(at[i + 1]));
    path.push(...curve.getPoints(steps));
  }
  path.push(at.at(-1));
  return path.map((p) => p.toArray());
}

// One unbroken piece of `section` drawn along `path`, its depth toward `up`, shaded as one curve and
// closed at its ends.
function drawn(into, path, section, up = [0, 1, 0]) {
  const points = path.map((p) => new THREE.Vector3(...p));
  const upward = new THREE.Vector3(...up);
  const rings = points.map((p, i) => {
    const along = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)]).normalize();
    const across = along.clone().cross(upward).normalize();
    const top = across.clone().cross(along);
    const out = ([a, b]) => across.clone().multiplyScalar(a).addScaledVector(top, b);
    return { along, at: section.map((s) => out(s.p).add(p).toArray()), n: section.map((s) => out(s.n).toArray()), mid: p.toArray() };
  });
  const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < rings.length - 1; i += 1) {
    const [a, b] = [rings[i], rings[i + 1]];
    for (let j = 0; j < section.length; j += 1) {
      const k = (j + 1) % section.length;
      const normals = [a.n[j], b.n[j], b.n[k], a.n[k]];
      quad(into, [a.at[j], b.at[j], b.at[k], a.at[k]], unit([0, 1, 2].map((d) => normals[0][d] + normals[2][d])), uvs, normals);
    }
  }
  for (const [ring, side] of [[rings[0], -1], [rings.at(-1), 1]]) {
    const facing = ring.along.clone().multiplyScalar(side).toArray();
    for (let j = 0; j < section.length; j += 1) tri(into, ring.mid, ring.at[j], ring.at[(j + 1) % section.length], facing);
  }
}

// One mesh of what drawn() put in `into`, with the normals it gave.
function piece(parent, into, material) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(into[name], size));
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

// Every material here is shaded smooth, so a rounded edge shows as one.
function smoothSurfaces() {
  const s = hullSurfaces();
  for (const material of Object.values(s)) if (material.flatShading) material.flatShading = false;
  return s;
}

///////////////
// The canopy's shape
///////////////

// A point on the canopy's glass, at u across (-1 starboard edge, 1 port edge) and z, lifted by
// `lift` off the glass, in coordinates measured from the hinge.
const onGlass = (u, z, lift = 0) => {
  const x = u * canopyHalf(z) * 0.995;
  return [x - HX, glassAt(x, z) + lift - HY, z - HZ];
};
const Z0 = HZ + 0.03;                               // the aft bow, just ahead of the hinge
const MID = 4.15;                                   // the arch over the middle of the bubble
// The frame's mouldings, each following the glass's curve in one piece, rounded on the side the
// pilot sees: its line over the glass as a list of [u, z], how far off the glass it lies, and its
// section. The arch and the windscreen's bow are flanged, as wide as the hull's own frame behind
// them, so its straight lengths do not show past the curve.
function frameLines() {
  const along = (u, z0, z1, n) => Array.from({ length: n + 1 }, (_, i) => [u, z0 + ((z1 - z0) * i) / n]);
  const across = (z, n = 26) => Array.from({ length: n + 1 }, (_, i) => [-1 + (2 * i) / n, z]);
  const rail = moulded(0.05, 0.04, 0.014, 0.005);
  const post = moulded(0.072, 0.04, 0.014, 0.005);
  const arch = flanged(0.052, 0.046, 0.094, 0.026);
  return [
    { line: along(-1, Z0, CANOPY.fore, 22), lift: -0.03, section: rail },
    { line: along(1, Z0, CANOPY.fore, 22), lift: -0.03, section: rail },
    { line: across(Z0), lift: -0.038, section: moulded(0.058, 0.056, 0.016, 0.005) },
    { line: across(MID), lift: -0.028, section: arch },
    { line: across(CANOPY.bow), lift: -0.028, section: arch },
    ...[-0.46, 0, 0.46].map((u) => ({ line: along(u, CANOPY.bow, CANOPY.fore, 8), lift: -0.028, section: post })),
    { line: along(0, Z0, CANOPY.bow, 12), lift: -0.028, section: moulded(0.058, 0.04, 0.014, 0.005) },
  ];
}
function frame(into) {
  for (const { line, lift, section } of frameLines()) drawn(into, line.map(([u, z]) => onGlass(u, z, lift)), section);
}

// The glass as one sheet over the canopy, `lift` off the skin, in coordinates from the hinge.
function glass(into, lift = 0, nu = 8, nz = 14) {
  for (let i = 0; i < nz; i += 1) {
    const z0 = Z0 + ((CANOPY.fore - Z0) * i) / nz;
    const z1 = Z0 + ((CANOPY.fore - Z0) * (i + 1)) / nz;
    for (let j = 0; j < nu; j += 1) {
      const u0 = -1 + (2 * j) / nu;
      const u1 = -1 + (2 * (j + 1)) / nu;
      const corners = [onGlass(u0, z0, lift), onGlass(u1, z0, lift), onGlass(u1, z1, lift), onGlass(u0, z1, lift)];
      const mid = [0, 1, 2].map((k) => corners.reduce((sum, c) => sum + c[k], 0) / 4);
      quad(into, corners, unit([mid[0] * 0.7, mid[1] + 0.6, 0.15 * Math.sign(mid[2] - 2.5)]));
    }
  }
}

// The ram that lifts the canopy, against the port wall of the well: its barrel fixed in the hull
// at ROOT, its rod pinned under the canopy's frame at PIN (from the hinge). Laid along the line
// between them for how far up the canopy is.
const ROOT = [0.7, CANOPY.sill - 0.25, 3.25];
const PIN = [0.7 - HX, glassAt(0.7, 3.85) - 0.06 - HY, 3.85 - HZ];
const RAM = 0.62;                                   // the barrel's and the rod's length
// Each is turned as one piece, `shape` a list of [radius, height, how far its corner is rounded].
function turned(shape, sides) {
  const points = [new THREE.Vector2(0, shape[0][1])];
  shape.forEach(([r, y, ease], i) => {
    const here = new THREE.Vector2(r, y);
    const near = (other) => here.clone().lerp(other, Math.min(0.5, ease / Math.max(1e-6, here.distanceTo(other))));
    const next = shape[i + 1] ? new THREE.Vector2(...shape[i + 1]) : new THREE.Vector2(0, y);
    const last = i ? new THREE.Vector2(...shape[i - 1]) : new THREE.Vector2(0, y);
    points.push(...new THREE.QuadraticBezierCurve(near(last), here, near(next)).getPoints(2));
  });
  points.push(new THREE.Vector2(0, shape.at(-1)[1]));
  return new THREE.LatheGeometry(points, sides);
}
function ramParts(parent, material, rodMaterial) {
  // The barrel, a foot at its root and a gland nut where the rod runs in.
  const barrel = new THREE.Mesh(turned([[0.035, 0, 0.006], [0.035, 0.05, 0.002], [0.031, 0.056, 0.002], [0.031, RAM - 0.06, 0.002], [0.035, RAM - 0.055, 0.002], [0.035, RAM, 0.006]], 20), material);
  const piston = new THREE.Mesh(turned([[0.018, 0, 0.005], [0.018, RAM, 0.003]], 18), rodMaterial);
  parent.add(barrel, piston);
  return { barrel, piston };
}
const UP = new THREE.Vector3(0, 1, 0);
function fitRam(ram, turn) {
  if (!ram) return;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const pin = new THREE.Vector3(HX + PIN[0], HY + PIN[1] * c - PIN[2] * s, HZ + PIN[1] * s + PIN[2] * c);
  const root = new THREE.Vector3(...ROOT);
  const way = pin.clone().sub(root).normalize();
  ram.barrel.position.copy(root);
  ram.barrel.quaternion.setFromUnitVectors(UP, way);
  ram.piston.position.copy(pin);
  ram.piston.quaternion.setFromUnitVectors(UP, way.clone().negate());
}

///////////////
// The walkway
///////////////

// The walkway up the root: two pale edge lines, WALKWAY stencilled along it and NO STEP outside
// each line, scuffed down the middle where the feet go; painted on a strip laid on the skin.
function walkwayPaint(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const scuff = pen.createLinearGradient(0, 0, w, 0);
  scuff.addColorStop(0, 'rgba(150, 165, 170, 0)');
  scuff.addColorStop(0.5, 'rgba(150, 165, 170, 0.28)');
  scuff.addColorStop(1, 'rgba(150, 165, 170, 0)');
  pen.fillStyle = scuff;
  pen.fillRect(w * 0.18, 0, w * 0.64, h);
  pen.fillStyle = 'rgba(217, 225, 220, 0.9)';
  for (const x of [0.15, 0.82]) for (let y = 0; y < h; y += h / 14) pen.fillRect(w * x, y, w * 0.03, h / 20);
  pen.save();
  pen.translate(w * 0.5, h * 0.5);
  pen.rotate(-Math.PI / 2);
  pen.font = `700 ${Math.round(w * 0.12)}px ${STENCIL}`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = 'rgba(217, 225, 220, 0.85)';
  pen.fillText('WALKWAY', -h * 0.22, 0);
  pen.fillText('WALKWAY', h * 0.28, 0);
  pen.font = `700 ${Math.round(w * 0.07)}px ${STENCIL}`;
  pen.fillStyle = 'rgba(214, 58, 42, 0.9)';
  pen.fillText('NO STEP', 0, -w * 0.43);
  pen.fillText('NO STEP', 0, w * 0.43);
  pen.restore();
}

// A strip `wide` across laid on the skin along the walkway, a little off it, with its own uvs.
function walkwayStrip(parent, material, wide, lift = 0.012, steps = 14) {
  const [ax, az] = WALKWAY.from;
  const [bx, bz] = [STEP.x[0] + 0.02, DOOR[2]];
  const len = Math.hypot(bx - ax, bz - az);
  const dir = [(bx - ax) / len, (bz - az) / len];
  const side = [dir[1], -dir[0]];
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= steps; i += 1) {
    for (const [k, u] of [[-1, 0], [1, 1]]) {
      const x = ax + dir[0] * (len * i) / steps + side[0] * k * wide / 2;
      const z = az + dir[1] * (len * i) / steps + side[1] * k * wide / 2;
      position.push(x, (skinTop(x, z) ?? skinTop(ax, az)) + lift, z);
      uv.push(u, 1 - i / steps);
    }
  }
  for (let i = 0; i < steps; i += 1) {
    const a = i * 2;
    index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const made = new THREE.Mesh(geometry, material);
  parent.add(made);
  return made;
}

///////////////
// The hull
///////////////

// The ladder, its slot and door, the walkway and the step, and the canopy, on the hull. Returns
// the parts doors() moves.
export function buildHull(g, made) {
  const s = smoothSurfaces();
  // The slot in the leading edge: a dark throat behind a door hinged along its top edge, which
  // swings up and in.
  const square = hinge(g, LADDER.head[0], LADDER.top, LADDER.head[1]);
  square.rotation.y = SQUARE;
  const throat = bin();
  cube(throat, SLOT.wide + 0.04, SLOT.tall, 0.34, 0, -SLOT.tall / 2 + 0.06, -0.12);
  mesh(square, throat, s.throat);
  const slotDoor = hinge(square, 0, 0.06, 0.03);
  const leaf = bin();
  cube(leaf, SLOT.wide, SLOT.tall, 0.02, 0, -SLOT.tall / 2, 0);
  mesh(slotDoor, leaf, s.faded);
  const lip = bin();
  for (const y of [0.075, -SLOT.tall + 0.045]) cube(lip, SLOT.wide + 0.1, 0.02, 0.03, 0, y, 0.025);
  mesh(square, lip, s.red);

  // The ladder: two pale rails, five rungs and a landing rung, J hooks over the lip, grab handles
  // standing on above the head, a folding joint halfway, rubber feet, a red tag. Built lying out
  // along +z from its head; slid back into the wing when stowed and swung down about its head
  // (rotation.x, the rake) to the deck.
  const ladder = hinge(square, 0, 0, 0);
  ladder.position.z = -SLOT.slide;
  const rails = bin();
  const rungs = bin();
  const dark = bin();
  const red = bin();
  for (const side of [-1, 1]) {
    const x = side * LADDER.half;
    bar(rails, [x, 0, -0.02], [x, 0, LADDER.long], 0.045, 0.03);
    // The grab handle: the rail run on 0.85 m past the head as a tube, bent in at its top.
    drawn(rails, bent([[x, 0, 0], [x, 0, -0.8], [x * 0.82, 0, -0.9]], 0.07), tube(0.0165, 12));
    // The J hook over the lip, under the head.
    drawn(dark, bent([[x * 0.92, 0.0, 0.02], [x * 0.92, 0.07, -0.06], [x * 0.92, 0.0, -0.14]], 0.04), moulded(0.03, 0.02, 0.006, 0.006), [1, 0, 0]);
    // The folding joint halfway down, and the foot.
    cube(dark, 0.07, 0.06, 0.1, x, 0, LADDER.long * 0.5);
    cube(dark, 0.08, 0.05, 0.12, x, -0.02, LADDER.long - 0.04);
  }
  // Each rung is level once the ladder is swung down: turned back by the rake about x.
  for (let k = 0; k < LADDER.risers; k += 1) {
    const along = LADDER.long * (k / LADDER.risers);
    const up = [0, Math.cos(LADDER.rake), -Math.sin(LADDER.rake)];   // the deck's up, in the ladder's own turn
    const fore = [0, Math.sin(LADDER.rake), Math.cos(LADDER.rake)];  // and level out along it
    // A folded tread, its top where the feet stand, and the bar it is fixed to.
    block(rungs, [0, 0.012 - up[1] * 0.012, along - up[2] * 0.012], [[1, 0, 0], up, fore], [LADDER.half, 0.012, 0.04]);
    rod(dark, [-LADDER.half, 0, along], [LADDER.half, 0, along], 0.012, 10);
  }
  cube(red, 0.05, 0.002, 0.16, LADDER.half + 0.03, -0.03, LADDER.long * 0.5 + 0.12);
  mesh(ladder, rails, s.gear);
  mesh(ladder, rungs, s.bay);
  mesh(ladder, dark, s.pipe);
  mesh(ladder, red, s.red);

  // The boarding step on the hump's shoulder, outside the doorway, is the model's; its plate is
  // drawn on it here, non-slip and edged in mint.
  const [x0, x1] = STEP.x;
  sign(g, x1 - x0 + 0.04, STEP.half * 2, (pen, w, h) => {
    pen.fillStyle = '#2A3036';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = PAL.accent;
    pen.lineWidth = w * 0.08;
    pen.strokeRect(0, 0, w, h);
    pen.save();
    pen.translate(w / 2, h / 2);
    pen.rotate(-Math.PI / 2);
    pen.font = `700 ${Math.round(w * 0.32)}px ${STENCIL}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = PAL.stencil;
    pen.fillText('STEP', 0, 0);
    pen.restore();
  }, { x: (x0 + x1) / 2 - 0.02, y: STEP_Y + 0.003, z: DOOR[2], rx: -Math.PI / 2, ppm: 220 });

  // The walkway up the root.
  const paint = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false });
  paint.map = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 512;
    walkwayPaint(canvas.getContext('2d'), 128, 512);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
  })();
  paint.polygonOffset = true;
  paint.polygonOffsetFactor = -2;
  walkwayStrip(g, paint, WALKWAY.half * 2 + 0.1);

  // The canopy is the model's, on its hinge (its glass, frame, hinge brackets and latches, and the
  // fixed sill seal round the cut in the hump); the ram that lifts it is drawn here.
  const canopy = made.nodes.canopy;
  const ram = ramParts(g, s.gear, s.chrome);
  fitRam(ram, 0);

  return { ladder, slotDoor, canopy, ram };
}

///////////////
// The room
///////////////

// The canopy seen from inside, a part of the room like any other (stock.js rooms). It has no area
// of its own: it is drawn in the cockpit's zone.
export const AREAS = [];
export const DOORWAYS = [];

// The glazing the outside is seen through: the canopy's opening in the hump, fixed, so the hangar
// and the raised canopy are seen through it whether the canopy is up or down; the canopy's frame
// on its hinge, inside, in green-grey, with the handle that works it on the port sill rail; and the
// ram.
export function build({ zones }) {
  const zone = zones.cockpit;
  const s = smoothSurfaces();
  // What the hand finds worn: the frame's green paint rubbed to metal here and there, the handle's red
  // enamel, the ram's grey barrel and its bright rod.
  const used = { ship: 'manta', room: 'room', ahead: 0, scale: 1.4, dirt: '#24201B', contrast: 1.2, spread: 0.2 };
  const enamel = { ...used, set: 'plastic', setScale: 0.35, setStrength: [1.4, 3, 1.8], relief: 0.25 };
  wear(s.frameIn, { ...enamel, grime: 0.4, chips: 0.012, fill: 1.3 });
  wear(s.red, { ...enamel, grime: 0.35, chips: 0.01, fill: 1.3 });
  wear(s.gear, { ...enamel, grime: 0.4, chips: 0.008, mirror: 0.3 });
  wear(s.chrome, { ...used, set: 'metal', setScale: 0.25, setStrength: [1, 1, 1], grime: 0.12, chips: 0, relief: 0.05, mirror: 0.9 });
  const windows = bin();
  glass(windows, -0.012, 8, 14);
  const seat = hinge(zone, HX, HY, HZ);             // the glass is laid out from the hinge; this one stays put
  const pane = mesh(seat, windows, s.glass, 'boarding-glass');
  pane.userData.outside = 'window';
  const canopy = hinge(zone, HX, HY, HZ);
  const bars = bin();
  frame(bars);
  piece(canopy, bars, s.frameIn);
  // The handle on the port sill rail, by the pilot's left hand: a red bar bent up at both ends to the
  // rail, with a thicker grip round its middle.
  const handle = bin();
  const [hx, hy, hz] = onGlass(1, 4.55, -0.09);
  const plane = [-0.05, 0.05, 0];                   // square to the plane the bar is bent in
  const out = (z) => [hx - 0.07, hy - 0.05, hz + z];
  const rail = (z) => [hx - 0.012, hy + 0.046, hz + z];
  drawn(handle, bent([rail(-0.09), out(-0.09), out(0.09), rail(0.09)], 0.035), tube(0.0105, 12), plane);
  piece(canopy, handle, s.red);
  const grip = new THREE.Mesh(roundedBox(0.031, 0.031, 0.115, 0.0145, 2), s.red);
  grip.position.set(...out(0));
  canopy.add(grip);
  hitBox(canopy, 'boarding-canopy', 0.22, 0.2, 0.36, hx - 0.06, hy - 0.04, hz);
  const ram = ramParts(zone, s.gear, s.chrome);
  fitRam(ram, 0);
  const round = roundWindow(zone, s.glass);
  return { canopy, ram, pane, round };
}

// The world round the open cockpit. Stood on the step, the foot step or the seat's cushion with the
// canopy up, the eye is above the canopy's glass, and the wing, the hump and the hangar round it
// lie past anything the room draws. A box of window stands round the well beyond everything in the
// room (the Arwing's sphere, as a box): its walls and roof, a floor at ROUND.y[0] outboard of the
// well and ahead of it, and an aft wall that leaves the hatch and the bay's bulkhead clear, so the
// companion below is still seen through the hatch. Shown in place of the glazing while the owner is
// in the cockpit with the canopy open (idle); shut, the glazing is all the window there is.
const ROUND = { x: 2.6, y: [2.0, 7.5], z: [2.92, 7.8], well: 0.7, fore: 6.05, band: 4.75 };
function roundWindow(zone, material) {
  const box = bin();
  const { x: X, y: [y0, y1], z: [z0, z1], well: W } = ROUND;
  quad(box, [[-X, y1, z0], [X, y1, z0], [X, y1, z1], [-X, y1, z1]], [0, -1, 0]);
  for (const side of [-1, 1]) {
    quad(box, [[side * X, y0, z0], [side * X, y0, z1], [side * X, y1, z1], [side * X, y1, z0]], [-side, 0, 0]);
    quad(box, [[side * W, y0, z0], [side * X, y0, z0], [side * X, y1, z0], [side * W, y1, z0]], [0, 0, 1]);
    quad(box, [[side * W, y0, z0], [side * X, y0, z0], [side * X, y0, z1], [side * W, y0, z1]], [0, 1, 0]);
  }
  quad(box, [[-X, y0, z1], [X, y0, z1], [X, y1, z1], [-X, y1, z1]], [0, 0, -1]);
  quad(box, [[-W, ROUND.band, z0], [W, ROUND.band, z0], [W, y1, z0], [-W, y1, z0]], [0, 0, 1]);
  quad(box, [[-W, y0, ROUND.fore], [W, y0, ROUND.fore], [W, y0, z1], [-W, y0, z1]], [0, 1, 0]);
  const made = mesh(zone, box, material, 'boarding-round');
  made.userData.outside = 'window';
  made.visible = false;
  return made;
}

// The handle on the canopy's rail: works the doors, as F does.
export const controls = [
  { id: 'canopy', part: 'boarding-canopy', act: 'doors', label: 'Canopy: open or close' },
];

///////////////
// The way in, moving
///////////////

// How far each part has got as the doors open: ajar 0 shut to 1 open.
export function poseAt(ajar) {
  return {
    slot: between(ajar, ...TIMING.slot),
    out: between(ajar, ...TIMING.slide),
    swing: between(ajar, ...TIMING.swing),
    canopy: between(ajar, ...TIMING.canopy),
  };
}

// Run the way in to `ajar`: the slot door, the ladder out and down, the canopy and its ram, on the
// hull (`parts`, what build returned) and in the room (`room`, what the room's build returned,
// when there is one).
export function doors(ajar, parts, room) {
  const k = poseAt(ajar);
  if (parts?.slotDoor) parts.slotDoor.rotation.x = 1.45 * k.slot;
  if (parts?.ladder) {
    parts.ladder.position.z = -SLOT.slide * (1 - k.out);
    parts.ladder.rotation.x = LADDER.rake * k.swing;
  }
  const turn = canopyTurn(k.canopy);
  if (parts?.canopy) parts.canopy.rotation.x = turn;
  fitRam(parts?.ram, turn);
  const inner = room?.boarding;
  if (inner?.canopy) inner.canopy.rotation.x = turn;
  fitRam(inner?.ram, turn);
}

// With the canopy open and the owner in the cockpit, the window round it stands in for the glazing:
// the glazing lies where the shut canopy's glass does, and an eye on the step or the cushion is
// above it, so it would hide the well under it (a window is drawn first and wins the depth). Shut,
// or seen from the quarters, the glazing is the window.
export function idle(t, own, drive = {}) {
  const open = drive.zone === 'cockpit' && (drive.ajar ?? 0) > 0.02;
  if (own?.round) own.round.visible = open;
  if (own?.pane) own.pane.visible = !open;
}

// Nothing is added round the hull outside while boarding: the way in is the hull's own.
export function cockpit() {
  return {};
}
