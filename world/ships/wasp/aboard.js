// The Wasp's way aboard, on the hull: the canopy on its back hinge, the tub seen through it and
// from the ladder, the coaming round the opening with its seal, latches, kick step and grab handle,
// the canopy release behind its little door on the port flank, the safety stencils under the
// canopy, and the ground kit left on the berth: the hook-on ladder on the port side, chocks at the
// three wheels, the intake plugs, the pitot cover and the gear pins, each with its red REMOVE
// BEFORE FLIGHT streamer (design.md, "The way aboard"; frames 15-24, 29, 31, 32, 41-43).
//
// The canopy is one piece of tinted glass lofted on plan.BUBBLE, framed round its foot, with one
// hoop across its middle, a rail of fittings along each sill edge, a grab handle inside its port
// frame, two hinge arms at its back edge and a gas strut either side of the headbox. Under it the
// tub as the deck sees it: walls, floor, seat with its headbox, the panel under the glare shield,
// the consoles; the room draws the inside at full detail, so this is only what is seen from
// outside, and nothing of it comes near the seated eye.
//
// What it returns is what boarding.js moves and burn.js hides (design.md lists the names):
//   canopy                          hinge(g, ...HINGE), turned about x
//   release { door, handle }        the door a group turned about y on its aft edge, the handle slid out along +x
//   latches                         groups turned about z, userData.side the sill they stand on (+1 port)
//   struts [{ rod, foot, head }]    a rod one metre long along +z, its foot in the hull, its head in the canopy
//   covers                          the intake plugs, the pitot cover, the gear pins and their streamers, in ground()
//
// Static parts are built into a scratch group and merged, one mesh for each material, so the way
// aboard costs a few draw calls and not one for every bracket.
import { THREE, std, box, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { smoothed, wear } from '../../../storyboard/shipkit.js';
import { hinge, ground } from '../stock.js';
import { BUBBLE, HINGE, HOOP, STRUT, RELEASE, LADDER, LANDING, SILL_PLATE, SILL, SEAT, TUB, CONSOLE, GEAR, POD, PITOT } from './plan.js';
import { PAL, FACE, extra, section, flank, bubbleAt, SQUARE, decal, lathe, dangerTriangle, smallPrint, RELEASE_TEXT, boxedWord, streamer } from './kit.js';

///////////////
// Measures
///////////////

const BACK = BUBBLE[0][0];                          // the canopy's back edge, on the hinge line
const FRONT = BUBBLE[BUBBLE.length - 1][0];         // its front edge, at the windscreen's foot
const ALONG = 13;                                   // stations along each sill
const ACROSS = 3;                                   // segments across each end of the opening
const AROUND = 24;                                  // segments of the glass from sill to sill
const RINGS = 12;                                   // sections of the glass from back to front
const EASE = 0.007;                                 // how far the edges of the coaming and the canopy's frame are rounded over
const LIP = 0.02;                                   // how far the coaming stands outboard of the canopy's foot
const CAP = 0.07;                                   // how far the coaming's cap reaches in from the canopy's foot
const SEAL = 0.012;                                 // half the width of the rubber seal on the cap
const RIM = 0.05;                                   // the height of the canopy's frame over the seal
const BAR = 0.018;                                  // half the canopy frame's thickness
const SHELF = 1.74;                                 // the deck behind the seat, under the canopy's back
const LATCHES = [0.05, 1.05];                       // the latch hooks along each sill, z
const FITTINGS = [-0.20, 0.05, 0.80, 1.05];         // the fittings along each rail of the canopy's frame, z
const FACE_H = 0.20;                                // the height of the coaming's face carrying the call sign and the danger triangle
const CALLSIGN = '"STINGER"';                       // a made-up call sign on the sill, not a person
// The strut's foot sits on the shelf behind the rear bulkhead, inside the opening: at plan.STRUT's
// foot it would stand 3.5 cm proud of the turtle deck with the canopy shut and pierce it open.
const FOOT = [STRUT.foot[0], SHELF, BACK + 0.05];
// The ladder's stringers run through the middle of its treads, from the deck to the head platform.
const RUN = (LADDER.foot - LADDER.head) / SILL;     // x the ladder gains toward the hull for each metre up
const stringerX = (y) => LADDER.foot - LADDER.tread / 2 - y * RUN;
const RAILS = [LADDER.z0 + LADDER.rail, LADDER.z1 - LADDER.rail];
// The stencilled sheets on each flank: where they lie (z and y) and how finely they are drawn. The
// flank's sheet keeps above the cheat line (markings.js: its top at y 1.164 under the cockpit) and
// clear of the name on the nose (z 1.70 to 2.17, y 1.24 to 1.33): the RESCUE arrow over the name's
// height, the release's instructions aft of it, between the cheat line and the arrow.
const SHEET = { z0: 0.20, z1: 2.00, y0: 1.08, y1: 1.50, ppm: 440, cols: 8, rows: 4, proud: 0.006 };
const STRIP = { z0: -0.32, z1: 1.32, ppm: 520 };
const ARROW = { z0: 1.31, z1: 1.89, y0: 1.35, y1: 1.47 };
const PRINT = { z0: 1.33, z1: 1.68, y0: 1.18, y1: 1.33 };
// The danger triangle on the coaming's face toward the canopy's back edge, in metres under the sill:
// the coaming stands outboard of the skin there, so on the skin it would hide behind it, and aft of
// z -0.22 the turtle deck's shoulder rises over the coaming's face.
const TRIANGLE = { z0: -0.22, z1: -0.02, top: 0.008, bottom: 0.19 };

///////////////
// Shapes
///////////////

// The pod's top skin at z, x out from the middle.
function skinTop(z, x) {
  const { cy, hw, up } = section(z);
  const k = Math.min(0.999, Math.abs(x) / hw);
  return cy + up * (1 - k ** SQUARE) ** (1 / SQUARE);
}

// The canopy's foot all the way round the opening: up the port sill from the back edge to the front,
// across the windscreen's foot, back down the starboard sill and across the hinge line. Each point
// is { p: [x, y, z], n: [x, z] }, n the level direction out of the opening.
function perimeter() {
  const sill = (s) => Array.from({ length: ALONG }, (_, k) => {
    const z = BACK + ((FRONT - BACK) * k) / (ALONG - 1);
    const { hw, sill: y } = bubbleAt(z);
    return [s * hw, y, z];
  });
  const port = sill(1);
  const starboard = sill(-1).reverse();
  const across = (a, b) => Array.from({ length: ACROSS - 1 }, (_, k) => a.map((v, i) => v + ((b[i] - v) * (k + 1)) / ACROSS));
  const loop = [...port, ...across(port[ALONG - 1], starboard[0]), ...starboard, ...across(starboard[ALONG - 1], port[0])];
  return loop.map((p, i) => {
    const a = loop[(i + loop.length - 1) % loop.length];
    const b = loop[(i + 1) % loop.length];
    const tx = b[0] - a[0];
    const tz = b[2] - a[2];
    const long = Math.hypot(tx, tz) || 1;
    return { p, n: [tz / long, -tx / long] };
  });
}
const out = ({ p, n }, d, y) => [p[0] + n[0] * d, y, p[2] + n[1] * d];

// A moulding: a skin over rows of points, each row running the length of it, closed round or open at
// its ends, its normals smooth across the rows so a narrow row between two wide ones rolls the light
// round the edge. `paints` gives the material of each strip between one row and the next.
function moulding(parent, rows, paints, closed = true) {
  const count = rows[0].length;
  const strips = rows.slice(1).map((_, r) => {
    const index = [];
    for (let i = 0; i < (closed ? count : count - 1); i += 1) {
      const [a, b] = [r * count + i, r * count + ((i + 1) % count)];
      index.push(a, b, b + count, a, b + count, a + count);
    }
    return index;
  });
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  whole.setIndex(strips.flat());
  whole.computeVertexNormals();
  for (const paint of new Set(paints)) {
    const part = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) part.setAttribute(name, whole.attributes[name]);
    part.setIndex(strips.filter((_, r) => paints[r] === paint).flat());
    parent.add(new THREE.Mesh(part, paint));
  }
}

// A box with its edges and corners eased over by `r`: one narrow face along each edge, the normals
// square to the six flats, so the light rolls round every edge for 44 triangles.
function eased(w, h, d, r) {
  const half = [w / 2, h / 2, d / 2];
  const positions = [];
  const normals = [];
  // The corner with the signs `s`, where it meets the flat across `axis`.
  const point = (axis, s) => ({ p: s.map((v, i) => v * (i === axis ? half[i] : half[i] - r)), n: s.map((v, i) => (i === axis ? v : 0)) });
  const face = (a, b, c) => {
    const [u, v] = [b, c].map((q) => q.p.map((x, i) => x - a.p[i]));
    const across = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const outward = across.reduce((sum, x, i) => sum + x * (a.n[i] + b.n[i] + c.n[i]), 0) > 0;
    for (const q of outward ? [a, b, c] : [a, c, b]) {
      positions.push(...q.p);
      normals.push(...q.n);
    }
  };
  const signs = [-1, 1];
  const put = (axis, s, u, su, v, sv) => {
    const at = [0, 0, 0];
    at[axis] = s;
    at[u] = su;
    at[v] = sv;
    return at;
  };
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const s of signs) {
      const [a, b, c, e] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => point(axis, put(axis, s, u, su, v, sv)));
      face(a, b, c);
      face(a, c, e);
      // The edges that run along this axis' neighbour v, between this flat and the ones across u.
      for (const su of signs) {
        const [from, to] = signs.map((sv) => put(axis, s, u, su, v, sv));
        face(point(axis, from), point(axis, to), point(u, to));
        face(point(axis, from), point(u, to), point(u, from));
      }
    }
  }
  for (const sx of signs) for (const sy of signs) for (const sz of signs) face(...[0, 1, 2].map((axis) => point(axis, [sx, sy, sz])));
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

// An eased box standing at [x, y, z], its edges rounded by a quarter of its thinnest side unless given.
function block(parent, w, h, d, material, x, y, z, r = Math.min(0.01, Math.min(w, h, d) * 0.25)) {
  const mesh = new THREE.Mesh(eased(w, h, d, r), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// An eased bar from a to b.
const FORE = new THREE.Vector3(0, 0, 1);
function bar(parent, a, b, thick, material, deep = thick) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = block(parent, thick, deep, from.distanceTo(to), material, 0, 0, 0, Math.min(thick, deep) * 0.28);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(FORE, to.clone().sub(from).normalize());
  return mesh;
}

// A grab handle: one round tube through the points, bent and not kinked where it turns.
function grab(parent, points, radius, material) {
  const at = points.map((p) => new THREE.Vector3(...p));
  const path = new THREE.CurvePath();
  let from = at[0];
  for (let i = 1; i < at.length - 1; i += 1) {
    const bend = Math.min(0.022, at[i].distanceTo(at[i - 1]) * 0.45, at[i].distanceTo(at[i + 1]) * 0.45);
    const [a, b] = [at[i - 1], at[i + 1]].map((end) => at[i].clone().add(end.clone().sub(at[i]).setLength(bend)));
    path.add(new THREE.LineCurve3(from, a));
    path.add(new THREE.QuadraticBezierCurve3(a, at[i], b));
    from = b;
  }
  path.add(new THREE.LineCurve3(from, at[at.length - 1]));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, 14, radius, 8), material);
  parent.add(mesh);
  return mesh;
}

// A round post standing on [x, y, z], turned from `profile` ([radius, height] from its foot up).
function post(parent, profile, material, x, y, z, around = 14) {
  const turned = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), around);
  const mesh = new THREE.Mesh(smoothed(turned, 0.9), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A flat four-cornered face [bl, br, tr, tl] with its picture's corner uv [u0, v0, u1, v1].
function quad(corners, uv = [0, 0, 1, 1]) {
  const [u0, v0, u1, v1] = uv;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flat(), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u1, v0, u1, v1, u0, v1], 2));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.computeVertexNormals();
  return geometry;
}

// A wedge or block from a side outline [[d, h], ...] (d fore and aft, h up), `wide` across x.
function prism(parent, outline, wide, material, x, z, flip = 1) {
  const shape = new THREE.Shape(outline.map(([d, h]) => new THREE.Vector2(d * flip, h)));
  const r = 0.008;
  const geometry = smoothed(new THREE.ExtrudeGeometry(shape, { depth: wide - 2 * r, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 1 }), 0.9);
  geometry.translate(0, 0, r - wide / 2);
  geometry.rotateY(-Math.PI / 2);                   // the outline's d along z, the extrusion across x
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, 0, z);
  parent.add(mesh);
  return mesh;
}

// Everything built by `fill` into a scratch group, baked and held for `parent`; `flush` joins what was
// held into one mesh for each material and adds them. A material marked userData.blend is drawn
// through one shared material for its kind, its own colour carried on the vertices, so all the paint
// of one kind is a single draw call.
const HELD = new Map();
function merged(parent, fill) {
  const scratch = new THREE.Group();
  fill(scratch);
  scratch.updateMatrixWorld(true);
  if (!HELD.has(parent)) HELD.set(parent, []);
  scratch.traverse((child) => {
    if (!child.isMesh) return;
    const geometry = (child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()).applyMatrix4(child.matrixWorld);
    HELD.get(parent).push({ geometry, material: child.material });
  });
}

function flush(blends) {
  const made = [];
  for (const [parent, items] of HELD) {
    const sets = new Map();
    for (const { geometry, material } of items) {
      const kind = material.userData.blend;
      const target = kind ? blends[kind] : material;
      if (kind) {
        const count = geometry.attributes.position.count;
        const colors = new Float32Array(count * 3);
        for (let i = 0; i < count; i += 1) colors.set([material.color.r, material.color.g, material.color.b], i * 3);
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
      if (!sets.has(target)) sets.set(target, []);
      sets.get(target).push(geometry);
    }
    for (const [material, list] of sets) {
      const geometry = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'uv', 'color']) {
        if (!list.every((one) => one.attributes[name])) continue;
        const size = list[0].attributes[name].itemSize;
        const joined = new Float32Array(list.reduce((n, one) => n + one.attributes[name].array.length, 0));
        let at = 0;
        for (const one of list) {
          joined.set(one.attributes[name].array, at);
          at += one.attributes[name].array.length;
        }
        geometry.setAttribute(name, new THREE.BufferAttribute(joined, size));
      }
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      made.push(mesh);
    }
  }
  HELD.clear();
  return made;
}

// A picture as ink or cloth in the hangar's light, in place of one that shines by itself.
function printed(from, o = {}) {
  const made = std('#FFFFFF', { rough: 0.7, flat: false, side: THREE.DoubleSide });
  from.dispose();
  return Object.assign(made, { map: from.map }, o);
}

// A decal bent to a surface: `at(u, v)` gives the point [x, y, z] of the picture at u across and v
// up (0 to 1), on a grid of cols by rows. The picture is w by h metres at ppm.
function sheet(parent, w, h, draw, at, cols, rows, ppm) {
  const mesh = decal(parent, w, h, draw, {}, ppm);
  const positions = [];
  const uvs = [];
  const index = [];
  for (let r = 0; r <= rows; r += 1) {
    for (let c = 0; c <= cols; c += 1) {
      positions.push(...at(c / cols, r / rows));
      uvs.push(c / cols, r / rows);
    }
  }
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const a = r * (cols + 1) + c;
      index.push(a, a + 1, a + cols + 2, a, a + cols + 2, a + cols + 1);
    }
  }
  mesh.geometry.dispose();
  mesh.geometry = new THREE.BufferGeometry();
  mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  mesh.geometry.setIndex(index);
  mesh.geometry.computeVertexNormals();
  mesh.material = printed(mesh.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return mesh;
}

///////////////
// Pictures
///////////////

// Paint `draw(pen, w, h)` into the rectangle { x, y, w, h } of a picture.
function paint(pen, rect, draw) {
  pen.save();
  pen.translate(rect.x, rect.y);
  draw(pen, rect.w, rect.h);
  pen.restore();
}

// The RESCUE arrow, outlined, pointing right or (flip) left, its word always reading forward.
function arrow(pen, w, h, flip) {
  const t = Math.max(1, h * 0.07);
  pen.save();
  if (flip) {
    pen.translate(w, 0);
    pen.scale(-1, 1);
  }
  pen.strokeStyle = PAL.ink;
  pen.lineWidth = t;
  pen.beginPath();
  pen.moveTo(t, h * 0.25);
  pen.lineTo(w * 0.76, h * 0.25);
  pen.lineTo(w * 0.76, t);
  pen.lineTo(w - t, h / 2);
  pen.lineTo(w * 0.76, h - t);
  pen.lineTo(w * 0.76, h * 0.75);
  pen.lineTo(t, h * 0.75);
  pen.closePath();
  pen.stroke();
  pen.restore();
  const font = fitFont(pen, 'RESCUE', w * 0.58, Math.round(h * 0.38), FACE, 700, 2);
  text(pen, 'RESCUE', flip ? w * 0.6 : w * 0.4, h * 0.52, { font, color: PAL.ink, align: 'center', base: 'middle', track: '2px' });
}

// A square access panel with a rivet at each corner and the word under it: its door a shade darker
// than the skin, the flush push-button forward and the latch slot (on the port flank the door
// itself stands over it).
function panelOutline(word) {
  return (pen, w, h) => {
    const t = Math.max(1, w * 0.025);
    pen.fillStyle = 'rgba(70, 68, 62, 0.10)';
    pen.fillRect(t, t, w - t * 2, w - t * 2);
    pen.fillStyle = '#4A4844';
    pen.beginPath();
    pen.arc(w * 0.22, w * 0.5, w * 0.07, 0, Math.PI * 2);
    pen.fill();
    pen.fillRect(w * 0.42, w * 0.46, w * 0.4, w * 0.08);
    pen.strokeStyle = '#5E5C56';
    pen.lineWidth = t;
    pen.strokeRect(t, t, w - t * 2, w - t * 2);
    pen.fillStyle = '#5E5C56';
    for (const [x, y] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) {
      pen.beginPath();
      pen.arc(x * w, y * w, t * 0.9, 0, Math.PI * 2);
      pen.fill();
    }
    if (!word) return;
    const font = fitFont(pen, word, w * 0.7, Math.round((h - w) * 0.8), FACE, 700, 1);
    text(pen, word, w / 2, w + (h - w) / 2, { font, color: PAL.ink, align: 'center', base: 'middle' });
  };
}

// The stencils on one flank under the canopy: the RESCUE arrow pointing aft at the release, the
// access panel round it with PUSH, the release instructions, and on the port side the scuffs where
// boots go up the ladder.
function flankArt(side) {
  return (pen, W, H) => {
    const px = (z) => ((side > 0 ? SHEET.z1 - z : z - SHEET.z0) / (SHEET.z1 - SHEET.z0)) * W;
    const py = (y) => ((SHEET.y1 - y) / (SHEET.y1 - SHEET.y0)) * H;
    const rect = (za, zb, ya, yb) => ({ x: Math.min(px(za), px(zb)), y: py(Math.max(ya, yb)), w: Math.abs(px(zb) - px(za)), h: Math.abs(py(yb) - py(ya)) });
    const door = RELEASE.at[2];
    const size = RELEASE.size;
    paint(pen, rect(ARROW.z1, ARROW.z0, ARROW.y0, ARROW.y1), (p, w, h) => arrow(p, w, h, side < 0));
    paint(pen, rect(door - size / 2 - 0.025, door + size / 2 + 0.025, RELEASE.at[1] - size / 2 - 0.06, RELEASE.at[1] + size / 2 + 0.025), panelOutline('PUSH'));
    paint(pen, rect(PRINT.z1, PRINT.z0, PRINT.y0, PRINT.y1), smallPrint(RELEASE_TEXT));
    if (side < 0) return;
    pen.fillStyle = 'rgba(60, 58, 52, 0.18)';
    for (let i = 0; i < 9; i += 1) {
      const z = LADDER.z0 + 0.06 + ((LADDER.z1 - LADDER.z0 - 0.12) * ((i * 37) % 9)) / 8;
      pen.beginPath();
      pen.ellipse(px(z), py(1.13 + ((i * 53) % 7) * 0.012), 7 + (i % 3) * 3, 3, 0.2 * (i % 2), 0, Math.PI * 2);
      pen.fill();
    }
  };
}

// The coaming's face along one sill: the danger triangle below the canopy's back edge, the call
// sign in black italic capitals just under the canopy's frame (to port forward of the ladder),
// WARNING boxed at both ends of the open cockpit, and on the port side the kick step's yellow
// outline and the grab handle's recess.
function stripArt(side) {
  return (pen, W, H) => {
    const px = (z) => ((side > 0 ? STRIP.z1 - z : z - STRIP.z0) / (STRIP.z1 - STRIP.z0)) * W;
    const py = (below) => (below / FACE_H) * H;    // metres under the sill
    const rect = (za, zb, top, bottom) => ({ x: Math.min(px(za), px(zb)), y: py(top), w: Math.abs(px(zb) - px(za)), h: py(bottom) - py(top) });
    paint(pen, rect(TRIANGLE.z0, TRIANGLE.z1, TRIANGLE.top, TRIANGLE.bottom), dangerTriangle);
    const name = side > 0 ? [0.99, 1.30] : [0.30, 0.98];
    paint(pen, rect(...name, 0.012, 0.062), (p, w, h) => {
      const font = `italic ${fitFont(p, CALLSIGN, w * 0.96, Math.round(h * 0.86), FACE, 700, 1)}`;
      text(p, CALLSIGN, w / 2, h * 0.55, { font, color: PAL.ink, align: 'center', base: 'middle' });
    });
    paint(pen, rect(0.01, 0.23, 0.015, 0.055), boxedWord('WARNING'));
    if (side < 0) {
      paint(pen, rect(1.05, 1.27, 0.015, 0.055), boxedWord('WARNING'));
      return;
    }
    paint(pen, rect(-0.03, 0.13, 0.065, 0.125), (p, w, h) => {
      p.strokeStyle = PAL.accent;
      p.lineWidth = Math.max(2, h * 0.08);
      p.strokeRect(p.lineWidth, p.lineWidth, w - p.lineWidth * 2, h - p.lineWidth * 2);
    });
    paint(pen, rect(0.15, 0.27, 0.085, 0.115), (p, w, h) => {
      const font = fitFont(p, 'STEP', w * 0.9, Math.round(h * 0.9), FACE, 700, 1);
      text(p, 'STEP', 0, h / 2, { font, color: PAL.ink, base: 'middle' });
    });
    paint(pen, rect(1.05, 1.27, 0.065, 0.105), (p, w, h) => {
      p.fillStyle = '#3A3D42';
      p.beginPath();
      p.ellipse(w / 2, h / 2, w * 0.47, h * 0.42, 0, 0, Math.PI * 2);
      p.fill();
    });
    pen.fillStyle = 'rgba(60, 58, 52, 0.22)';
    for (let i = 0; i < 12; i += 1) {
      const z = LADDER.z0 + 0.04 + ((LADDER.z1 - LADDER.z0 - 0.08) * ((i * 29) % 11)) / 10;
      pen.beginPath();
      pen.ellipse(px(z), py(0.07 + ((i * 41) % 5) * 0.012), 9 + (i % 4) * 3, 3, 0.15 * (i % 3), 0, Math.PI * 2);
      pen.fill();
    }
  };
}

// The tub as seen through the glass, on one picture: the instrument panel (the same plates, two
// displays, attitude ball and round gauges as cockpit.js lays out, local copies of its numbers since
// it exports none) on top, and the two console tops below it.
const ATLAS = { w: 1024, h: 768, panel: [0, 0, 1024, 502], left: [0, 512, 128, 768], right: [128, 512, 256, 768] };
// The panel's face: w across, h up its slope, leaning back by tilt, its top at TUB.top (cockpit.js PANEL).
const PANEL = { w: 0.96, h: 0.47, tilt: 0.40 };
// The glare shield's hood, from its back lip to the windscreen's foot (cockpit.js HOOD).
const HOOD = { back: 1.15, front: 1.44, lip: TUB.shield, low: 1.68, half: 0.49, deep: 0.035 };
const hoodAt = (z) => HOOD.lip + ((HOOD.low - HOOD.lip) * (z - HOOD.back)) / (HOOD.front - HOOD.back);
const PLATES = ['#5F656D', '#596068', '#656B73'];
const BLOCKS = [[0, 0, 0.96, 0.058, 1], [0, 0.058, 0.122, 0.358, 0], [0.122, 0.058, 0.358, 0.358, 1], [0.358, 0.058, 0.602, 0.358, 2], [0.602, 0.058, 0.838, 0.358, 1], [0.838, 0.058, 0.96, 0.358, 0], [0, 0.358, 0.96, 0.47, 2]];
// Each gauge as [X across from the pilot's left, Y down, radius] in metres on the face.
const DIALS = [[0.42, 0.225, 0.034], [0.54, 0.225, 0.034], [0.42, 0.315, 0.034], [0.54, 0.315, 0.034], [0.035, 0.13, 0.022], [0.09, 0.13, 0.022], [0.035, 0.215, 0.022], [0.09, 0.215, 0.022], [0.035, 0.3, 0.022], [0.09, 0.3, 0.022], [0.898, 0.152, 0.03], [0.898, 0.237, 0.03], [0.898, 0.322, 0.03]];
const SCREENS = [[0.236, 0.205, 0.19, 0.155], [0.724, 0.205, 0.19, 0.155]];

function gauge(pen, x, y, r, a) {
  for (const [rr, fill] of [[1.22, '#101113'], [1.08, '#2A2C30'], [1, '#0A0A0B']]) {
    pen.fillStyle = fill;
    pen.beginPath();
    pen.arc(x, y, r * rr, 0, Math.PI * 2);
    pen.fill();
  }
  pen.strokeStyle = '#E8E6DC';
  pen.lineWidth = Math.max(1, r * 0.06);
  for (let k = 0; k < 13; k += 1) {
    const t = -2.4 + (4.8 * k) / 12;
    const long = k % 2 ? 0.84 : 0.74;
    pen.beginPath();
    pen.moveTo(x + Math.sin(t) * r * long, y - Math.cos(t) * r * long);
    pen.lineTo(x + Math.sin(t) * r * 0.95, y - Math.cos(t) * r * 0.95);
    pen.stroke();
  }
  pen.lineWidth = Math.max(1.5, r * 0.07);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + Math.sin(a) * r * 0.8, y - Math.cos(a) * r * 0.8);
  pen.stroke();
}

// The row of warning lamps, at `k` pixels a metre.
function warnings(pen, k) {
  ['#FF5A36', '#FFB627', '#6DFFA8', '#7CCBFF', '#FFB627', '#FF5A36', '#6DFFA8', '#FFB627'].forEach((c, i) => {
    pen.fillStyle = c;
    pen.fillRect((0.20 + i * 0.062) * k, (0.028 - 0.011) * k, 0.04 * k, 0.022 * k);
  });
}
// What of the tub's picture shines by itself: the warning lamps and nothing else.
function lampArt(pen, W, H) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, W, H);
  warnings(pen, ((W / ATLAS.w) * (ATLAS.panel[2] - ATLAS.panel[0])) / PANEL.w);
}

function panelArt(pen, w, h) {
  const k = w / PANEL.w;
  const p = (m) => m * k;
  pen.fillStyle = '#4C5158';
  pen.fillRect(0, 0, w, h);
  for (const [x0, y0, x1, y1, n] of BLOCKS) {
    pen.fillStyle = PLATES[n];
    pen.fillRect(p(x0), p(y0), p(x1 - x0), p(y1 - y0));
    pen.fillStyle = 'rgba(255,255,255,0.08)';
    pen.fillRect(p(x0), p(y0), p(x1 - x0), 2);
    pen.strokeStyle = '#2F3439';
    pen.lineWidth = 2;
    pen.strokeRect(p(x0), p(y0), p(x1 - x0), p(y1 - y0));
  }
  // The warning lamps' frame, the home button's recess and the master switch's striped plate.
  pen.fillStyle = '#0D0E10';
  pen.fillRect(p(0.48 - 0.304), p(0.028 - 0.022), p(0.608), p(0.044));
  pen.fillRect(p(0.72 - 0.026), p(0.08 - 0.017), p(0.052), p(0.034));
  warnings(pen, k);
  pen.fillStyle = PAL.accent;
  pen.fillRect(p(0.9 - 0.032), p(0.066 - 0.031), p(0.064), p(0.06));
  pen.fillStyle = '#2D3136';
  pen.fillRect(p(0.9 - 0.026), p(0.066 - 0.025), p(0.052), p(0.048));
  // The two displays, dark, in black bezels.
  for (const [X, Y, sw, sh] of SCREENS) {
    pen.fillStyle = '#131416';
    pen.fillRect(p(X - 0.118), p(Y - 0.1025), p(0.236), p(0.205));
    pen.fillStyle = '#050607';
    pen.fillRect(p(X - sw / 2), p(Y - sh / 2), p(sw), p(sh));
    pen.fillStyle = '#16301F';
    for (let i = 0; i < 5; i += 1) pen.fillRect(p(X - sw / 2 + 0.012), p(Y - sh / 2 + 0.014 + i * 0.028), p(sw * (0.7 - 0.08 * (i % 3))), p(0.006));
  }
  // The attitude ball in its bezel: grey sky over a dark ground.
  const bx = p(0.48);
  const by = p(0.115);
  const br = p(0.05);
  pen.fillStyle = '#111214';
  pen.beginPath();
  pen.arc(bx, by, p(0.06), 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#8D969F';
  pen.beginPath();
  pen.arc(bx, by, br, Math.PI, 0);
  pen.fill();
  pen.fillStyle = '#2C2622';
  pen.beginPath();
  pen.arc(bx, by, br, 0, Math.PI);
  pen.fill();
  pen.fillStyle = '#F2F0E8';
  pen.fillRect(bx - br, by - 1.5, br * 2, 3);
  pen.fillStyle = '#E8892B';
  pen.fillRect(bx - p(0.025), by - 1.5, p(0.05), 3);
  DIALS.forEach(([X, Y, r], i) => gauge(pen, p(X), p(Y), p(r), -0.8 + (i % 5) * 0.4));
  for (const [word, X, Y, size] of [['RPM', 0.0625, 0.0995, 0.0075], ['EGT', 0.0625, 0.1845, 0.0075], ['FUEL', 0.0625, 0.2695, 0.0075], ['MASTER', 0.9, 0.022, 0.0085], ['EXT LIGHTS', 0.17, 0.452, 0.0075], ['ENGINES', 0.79, 0.452, 0.0075]]) {
    const font = `700 ${Math.round(p(size))}px ${FACE}`;
    text(pen, word, p(X), p(Y), { font, color: '#E8E6DC', align: 'center', base: 'middle' });
  }
  pen.fillStyle = '#E8E4D8';
  pen.fillRect(p(0.48 - 0.07), p(0.41 - 0.012), p(0.14), p(0.024));
  const font = fitFont(pen, 'WASP 01', p(0.12), Math.round(p(0.02)), FACE, 700, 1);
  text(pen, 'WASP 01', p(0.48), p(0.41), { font, color: PAL.ink, align: 'center', base: 'middle' });
}

function tubArt(pen, W, H) {
  pen.fillStyle = PAL.cockpit;
  pen.fillRect(0, 0, W, H);
  const [px, py, pw, ph] = ATLAS.panel;
  pen.save();
  pen.translate(px, py);
  panelArt(pen, pw, ph);
  pen.restore();
  // The console tops: rows of switches and knobs, the throttle slot on the left, breakers on the
  // right, the striped emergency handle.
  for (const [name, [x0, y0, x1, y1]] of [['left', ATLAS.left], ['right', ATLAS.right]]) {
    pen.fillStyle = '#4B525B';
    pen.fillRect(x0 + 4, y0 + 4, x1 - x0 - 8, y1 - y0 - 8);
    for (let row = 0; row < 7; row += 1) {
      for (let k = 0; k < 3; k += 1) {
        pen.fillStyle = name === 'right' && row < 3 ? '#16181B' : '#2A2E34';
        pen.beginPath();
        pen.arc(x0 + 26 + k * 38, y0 + 24 + row * 32, name === 'right' && row < 3 ? 7 : 9, 0, Math.PI * 2);
        pen.fill();
      }
      pen.fillStyle = '#E8E4D8';
      pen.fillRect(x0 + 14, y0 + 38 + row * 32, 92, 2);
    }
    if (name === 'left') {
      pen.fillStyle = '#0E1013';
      pen.fillRect(x0 + 50, y0 + 120, 24, 110);
    } else {
      for (let k = 0; k < 6; k += 1) {
        pen.fillStyle = k % 2 ? '#16181B' : PAL.accent;
        pen.fillRect(x0 + 20 + k * 14, y0 + 200, 14, 30);
      }
      pen.fillStyle = PAL.red;
      pen.fillRect(x0 + 78, y0 + 120, 26, 40);
    }
  }
}

///////////////
// The canopy
///////////////

function canopyGlass(canopy, glass) {
  const rings = Array.from({ length: RINGS }, (_, i) => {
    const z = BACK + ((FRONT - BACK) * i) / (RINGS - 1);
    const { hw, sill, crown } = bubbleAt(z);
    return Array.from({ length: AROUND + 1 }, (_, j) => {
      const a = (Math.PI * j) / AROUND;             // from the port sill over the crown to the starboard sill
      return [hw * Math.cos(a) - HINGE[0], sill + RIM * 0.6 + crown * Math.sin(a) - HINGE[1], z - HINGE[2]];
    });
  });
  const geometry = new THREE.BufferGeometry();
  const index = [];
  for (let i = 0; i < RINGS - 1; i += 1) {
    for (let j = 0; j < AROUND; j += 1) {
      const a = i * (AROUND + 1) + j;
      index.push(a, a + AROUND + 1, a + 1, a + 1, a + AROUND + 1, a + AROUND + 2);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat().flat(), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, glass);
  mesh.name = 'wasp-canopy-glass';
  mesh.renderOrder = 2;
  canopy.add(mesh);
  return mesh;
}

// The canopy's frame, hoop, rail fittings, grab handle and hinge arms, in the canopy's own
// coordinates (from the hinge), merged; and the struts' heads.
function canopyFrame(canopy, loop, k) {
  const local = (p) => [p[0] - HINGE[0], p[1] - HINGE[1], p[2] - HINGE[2]];
  const lift = (p, d, y) => local(out(p, d, p.p[1] + y));
  merged(canopy, (s) => {
    const high = 0.006 + RIM;
    const rail = [[BAR, 0.006], [BAR, high - EASE], [BAR - EASE, high], [EASE - BAR, high], [-BAR, high - EASE], [-BAR, 0.006]];
    moulding(s, rail.map(([d, y]) => loop.map((p) => lift(p, d, y))), [k.white, k.white, k.frame, k.frame, k.frame]);
    // The one hoop across the middle, just inside the glass.
    const { hw, sill, crown } = bubbleAt(HOOP);
    const arc = Array.from({ length: AROUND + 1 }, (_, i) => {
      const a = (Math.PI * i) / AROUND;
      const e = [hw * Math.cos(a), sill + RIM * 0.6 + crown * Math.sin(a)];
      const nx = Math.cos(a) / hw;
      const ny = Math.sin(a) / Math.max(0.05, crown);
      const nl = Math.hypot(nx, ny);
      return (d) => [e[0] - (nx / nl) * d, e[1] - (ny / nl) * d];
    });
    const edge = (d, dz) => arc.map((at) => local([...at(d), HOOP + dz]));
    const hoop = [[0.004, 0.018], [0.028 - EASE, 0.018], [0.028, 0.018 - EASE], [0.028, EASE - 0.018], [0.028 - EASE, -0.018], [0.004, -0.018]];
    moulding(s, hoop.map(([d, dz]) => edge(d, dz)), hoop.slice(1).map(() => k.frame), false);
    // A row of fittings along the inside of each sill rail.
    for (const side of [-1, 1]) {
      for (const z of FITTINGS) {
        const { hw: w, sill: y } = bubbleAt(z);
        block(s, 0.024, 0.03, 0.05, k.rail, ...local([side * (w - BAR - 0.012), y + 0.03, z]));
      }
    }
    // The grab handle inside the port frame.
    const { hw: gw, sill: gy } = bubbleAt(0.93);
    const grip = [[gw - 0.03, gy + 0.03, 0.82], [gw - 0.075, gy + 0.075, 0.85], [gw - 0.075, gy + 0.075, 1.01], [gw - 0.03, gy + 0.03, 1.04]].map(local);
    grab(s, grip, 0.009, k.black);
    // The two hinge arms from the hinge line up into the frame's back, and the struts' head brackets.
    for (const side of [-1, 1]) {
      bar(s, [side * 0.30, -0.015, 0.0], [side * 0.30, 0.09, 0.27], 0.03, k.rail, 0.045);
      block(s, 0.05, 0.04, 0.05, k.rail, side * STRUT.head[0], STRUT.head[1], STRUT.head[2]);
    }
  });
  return [-1, 1].map((side) => {
    const head = new THREE.Object3D();
    head.position.set(side * STRUT.head[0], STRUT.head[1], STRUT.head[2]);
    canopy.add(head);
    return head;
  });
}

// A gas strut's rod, one metre long along +z with its middle at the origin (boarding.js stretches
// it): the fat cylinder at its foot end, the thin piston toward the canopy. Set at rest here.
function strutRod(g, material, foot, head) {
  const profile = [[0.019, -0.5], [0.019, 0.08], [0.016, 0.09], [0.011, 0.092], [0.011, 0.5]];
  const geometry = smoothed(new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), 14), 0.9);
  geometry.rotateX(Math.PI / 2);                    // LatheGeometry turns about y; lay it along z
  const rod = new THREE.Mesh(geometry, material);
  const a = new THREE.Vector3(...foot);
  const b = new THREE.Vector3(...head);
  rod.position.copy(a).lerp(b, 0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), b.clone().sub(a).normalize());
  rod.scale.set(1, 1, a.distanceTo(b));
  g.add(rod);
  return rod;
}

///////////////
// The coaming, the tub and the flank
///////////////

// The coaming round the opening: its white outer face from the pod's skin up to the sill, the rail
// along its cap, the rubber seal the canopy's frame shuts onto, and its inner face, the tub's wall,
// down to the floor.
function coaming(g, loop, k) {
  merged(g, (s) => {
    const foot = (p) => Math.min(p.p[1] - 0.01, skinTop(p.p[2], Math.abs(out(p, LIP, 0)[0])) - 0.03);
    const row = (d, y) => loop.map((p) => out(p, d, y(p)));
    const cap = (drop) => (p) => p.p[1] - drop;
    moulding(s, [row(LIP, (p) => Math.min(foot(p), p.p[1] - EASE - 0.001)), row(LIP, cap(EASE)), row(LIP - EASE, cap(0)), row(EASE - CAP, cap(0)), row(-CAP, cap(EASE)), row(-CAP, () => TUB.floor)], [k.white, k.white, k.rail, k.rail, k.tub]);
    moulding(s, [row(SEAL, cap(0)), row(SEAL * 0.5, cap(-0.006)), row(-SEAL * 0.5, cap(-0.006)), row(-SEAL, cap(0))], [k.seal, k.seal, k.seal]);
  });
}

// The tub under the opening as the deck sees it: floor, bulkheads, the shelf behind the seat with
// the hinge gear, the seat with its headbox on its rails, the consoles, the panel under the glare
// shield and the HUD on it. Inside the plan's tub (TUB, SEAT, CONSOLE), so the room's own covers it
// from the seat.
function tub(g, k) {
  const wall = (z) => bubbleAt(z).hw - CAP;
  const span = PANEL.w / 2;
  const lowY = TUB.top - PANEL.h * Math.cos(PANEL.tilt);
  const lowZ = TUB.panel - (PANEL.h / 2) * Math.sin(PANEL.tilt);
  const topZ = TUB.panel + (PANEL.h / 2) * Math.sin(PANEL.tilt);
  merged(g, (s) => {
    const rear = TUB.rear;
    const half = wall(rear);
    const front = TUB.panel;
    s.add(new THREE.Mesh(quad([[half, TUB.floor, rear], [-half, TUB.floor, rear], [-half, TUB.floor, front], [half, TUB.floor, front]]), k.tub));
    s.add(new THREE.Mesh(quad([[half, TUB.floor, rear], [-half, TUB.floor, rear], [-half, SHELF, rear], [half, SHELF, rear]]), k.tub));
    const back = wall(BACK + 0.03);
    s.add(new THREE.Mesh(quad([[back, SHELF, BACK + 0.03], [-back, SHELF, BACK + 0.03], [-half, SHELF, rear], [half, SHELF, rear]]), k.frame));
    s.add(new THREE.Mesh(quad([[wall(front), TUB.floor, front], [-wall(front), TUB.floor, front], [-wall(front), 1.27, front - 0.09], [wall(front), 1.27, front - 0.09]]), k.frame));
    // The hinge gear behind the seat: the pin across and its two clevises, the struts' feet.
    const pin = post(s, [[0.014, -0.36], [0.014, 0.36]], k.rail, HINGE[0], HINGE[1] - 0.02, HINGE[2], 12);
    pin.rotation.z = Math.PI / 2;
    for (const side of [-1, 1]) {
      block(s, 0.05, 0.06, 0.08, k.rail, side * 0.30, HINGE[1] - 0.03, HINGE[2] - 0.01);
      box(s, 0.06, 0.03, 0.08, k.rail, side * FOOT[0], FOOT[1] + 0.015, FOOT[2], false);
    }
    // The seat: bucket and cushion, the back leaning aft, the headbox with its pad and striped
    // firing handle, the rails it rides on.
    const lean = SEAT.lean;
    const mid = (SEAT.back + SEAT.front) / 2;
    const deep = SEAT.front - SEAT.back;
    block(s, SEAT.half * 2, 0.12, deep + 0.02, k.shell, 0, SEAT.pan - 0.13, mid);
    block(s, SEAT.half * 2 - 0.04, 0.07, deep - 0.02, k.cushion, 0, SEAT.pan - 0.035, mid);
    for (const side of [-1, 1]) block(s, 0.03, 0.24, deep, k.shell, side * (SEAT.half - 0.005), SEAT.pan + 0.03, mid);
    const backAt = (y) => SEAT.back - (y - SEAT.pan) * Math.tan(lean);
    const tall = (SEAT.top - SEAT.pan) / Math.cos(lean);
    const shellY = (SEAT.pan + SEAT.top - 0.24) / 2;
    const shell = block(s, SEAT.half * 2 - 0.04, tall - 0.24, 0.10, k.shell, 0, shellY, backAt(shellY) - 0.06);
    shell.rotation.x = -lean;
    const pad = block(s, SEAT.half * 2 - 0.10, 0.56, 0.05, k.cushion, 0, SEAT.pan + 0.34, backAt(SEAT.pan + 0.34) - 0.01);
    pad.rotation.x = -lean;
    const headY = SEAT.top - 0.135;
    const headbox = block(s, 0.40, 0.27, 0.20, k.shell, 0, headY, backAt(headY) - 0.10);
    headbox.rotation.x = -lean;
    const pillow = block(s, 0.30, 0.17, 0.03, k.cushion, 0, headY - 0.01, backAt(headY));
    pillow.rotation.x = -lean;
    block(s, 0.022, 0.15, 0.05, k.yellow, 0.21, headY, backAt(headY) - 0.10);
    for (const dy of [-0.045, 0, 0.045]) box(s, 0.024, 0.018, 0.052, k.black, 0.21, headY + dy, backAt(headY) - 0.10, false);
    for (const side of [-1, 1]) bar(s, [side * 0.17, TUB.floor + 0.08, SEAT.back - 0.12], [side * 0.17, SEAT.top - 0.04, backAt(SEAT.top) - 0.20], 0.03, k.rail);
    // The consoles at hip height; their tops are drawn below.
    for (const side of [-1, 1]) {
      const outer = Math.min(CONSOLE.outer, wall(CONSOLE.z[1]) - 0.005);
      block(s, outer - CONSOLE.inner, CONSOLE.y - 1.02, CONSOLE.z[1] - CONSOLE.z[0], k.tub, side * (CONSOLE.inner + outer) / 2, (CONSOLE.y + 1.02) / 2 - 0.004, (CONSOLE.z[0] + CONSOLE.z[1]) / 2);
    }
    // The glare shield's hood sloping from its back lip down to the windscreen's foot, as the room has
    // it, with the HUD's housing and posts, the standby compass and the grab handle on it.
    const H = HOOD;
    const top = TUB.top - 0.004;
    const plane = (pts) => s.add(new THREE.Mesh(quad(pts), k.black));
    plane([[H.half, H.lip, H.back], [-H.half, H.lip, H.back], [-H.half, H.low, H.front], [H.half, H.low, H.front]]);
    plane([[H.half, H.lip, H.back], [-H.half, H.lip, H.back], [-H.half, H.lip - H.deep, H.back], [H.half, H.lip - H.deep, H.back]]);
    plane([[H.half, H.lip - H.deep, H.back], [-H.half, H.lip - H.deep, H.back], [-H.half, top, topZ + 0.01], [H.half, top, topZ + 0.01]]);
    for (const side of [-1, 1]) plane([[side * H.half, H.lip, H.back], [side * H.half, H.low, H.front], [side * H.half, top, topZ + 0.01], [side * H.half, H.lip - H.deep, H.back]]);
    block(s, 0.15, 0.03, 0.12, k.black, 0, hoodAt(1.25) + 0.012, 1.28);
    for (const side of [-1, 1]) box(s, 0.009, 0.135, 0.009, k.frame, side * 0.072, hoodAt(1.25) + 0.09, 1.25, false);
    box(s, 0.153, 0.009, 0.009, k.frame, 0, hoodAt(1.25) + 0.157, 1.242, false);
    box(s, 0.062, 0.045, 0.05, k.black, -0.34, hoodAt(1.3) + 0.024, 1.3, false);
    for (const z of [1.2, 1.36]) box(s, 0.012, 0.038, 0.012, k.frame, 0.36, hoodAt(z) + 0.018, z, false);
    bar(s, [0.36, hoodAt(1.2) + 0.036, 1.2], [0.36, hoodAt(1.36) + 0.036, 1.36], 0.014, k.frame);
  });
  // The panel's face and the console tops on one picture.
  const texture = canvasTex(ATLAS.w, ATLAS.h, tubArt);
  const lamps = canvasTex(ATLAS.w / 2, ATLAS.h / 2, lampArt);
  const faces = wear(new THREE.MeshStandardMaterial({ map: texture, emissive: '#FFFFFF', emissiveMap: lamps, emissiveIntensity: 0.3, roughness: 0.7, side: THREE.DoubleSide }), { ...GRAIN.enamel, fill: 1 });
  const uv = ([x0, y0, x1, y1]) => [x0 / ATLAS.w, 1 - y1 / ATLAS.h, x1 / ATLAS.w, 1 - y0 / ATLAS.h];
  merged(g, (s) => {
    s.add(new THREE.Mesh(quad([[span, lowY, lowZ], [-span, lowY, lowZ], [-span, TUB.top, topZ], [span, TUB.top, topZ]], uv(ATLAS.panel)), faces));
    for (const side of [-1, 1]) {
      const outer = Math.min(CONSOLE.outer, wall(CONSOLE.z[1]) - 0.005);
      const [a, b] = side > 0 ? [outer, CONSOLE.inner] : [-CONSOLE.inner, -outer];
      s.add(new THREE.Mesh(quad([[a, CONSOLE.y, CONSOLE.z[0]], [b, CONSOLE.y, CONSOLE.z[0]], [b, CONSOLE.y, CONSOLE.z[1]], [a, CONSOLE.y, CONSOLE.z[1]]], uv(side > 0 ? ATLAS.left : ATLAS.right)), faces));
    }
  });
  // The HUD's combiner glass, tipped back like the room's.
  g.add(new THREE.Mesh(quad([[0.067, hoodAt(1.25) + 0.04, 1.246], [-0.067, hoodAt(1.25) + 0.04, 1.246], [-0.067, hoodAt(1.25) + 0.152, 1.246], [0.067, hoodAt(1.25) + 0.152, 1.246]]), k.hud));
}

// The coaming's fittings: the latch hooks on both sills (moved by boarding.js), the kick step and
// the grab handle on the port side, and the receivers the ladder hooks into.
function sill(g, k) {
  const latches = [];
  for (const side of [1, -1]) {
    for (const z of LATCHES) {
      const { hw, sill: y } = bubbleAt(z);
      const latch = new THREE.Group();
      latch.position.set(side * (hw - 0.045), y + 0.004, z);
      latch.userData.side = side;
      g.add(latch);
      merged(latch, (s) => {
        box(s, 0.03, 0.02, 0.05, k.rail, 0, 0.01, 0, false);
        block(s, 0.012, 0.05, 0.026, k.rail, 0, 0.035, 0);
        box(s, 0.024, 0.012, 0.026, k.rail, side * 0.012, 0.056, 0, false);
      });
      latches.push(latch);
    }
  }
  merged(g, (s) => {
    const face = (z) => bubbleAt(z).hw + LIP;
    // The kick step: a recess in the coaming's face over the strake, a bar across it.
    box(s, 0.02, 0.05, 0.14, k.black, face(0.05) - 0.006, bubbleAt(0.05).sill - 0.095, 0.05, false);
    block(s, 0.018, 0.012, 0.13, k.rail, face(0.05) + 0.002, bubbleAt(0.05).sill - 0.115, 0.05);
    // The grab handle forward of the ladder.
    const y = bubbleAt(1.16).sill - 0.085;
    const grip = [[face(1.07), y, 1.07], [face(1.09) + 0.045, y, 1.09], [face(1.24) + 0.045, y, 1.24], [face(1.26), y, 1.26]];
    grab(s, grip, 0.008, k.rail);
    // The ladder's hook receivers on the port coaming.
    for (const z of RAILS) block(s, 0.02, 0.04, 0.05, k.rail, face(z) + 0.004, bubbleAt(z).sill - 0.06, z);
  });
  return latches;
}

// The canopy release on the port flank: the access door hinged on its aft edge, the black recess
// behind it with the T-handle, and the PUSH button forward of it.
function release(g, k) {
  const [, y, zc] = RELEASE.at;
  const size = RELEASE.size;
  const aft = zc - size / 2;
  const slope = (flank(aft + 0.05, y) - flank(aft - 0.05, y)) / 0.1;
  const mount = new THREE.Group();
  mount.position.set(flank(aft, y) + 0.002, y, aft);
  mount.rotation.y = -Math.atan(slope);
  g.add(mount);
  merged(g, (s) => {
    const fixed = new THREE.Group();
    fixed.position.copy(mount.position);
    fixed.rotation.copy(mount.rotation);
    s.add(fixed);
    box(fixed, 0.03, size - 0.012, size - 0.012, k.black, -0.016, 0, size / 2, false);
    box(fixed, 0.006, 0.018, 0.018, k.black, 0.002, -size * 0.25, size + 0.035, false);
  });
  const door = hinge(mount, 0, 0, 0);
  merged(door, (s) => {
    block(s, 0.005, size, size, k.white, 0.0035, 0, size / 2);
    block(s, 0.004, 0.012, size * 0.6, k.rail, 0.006, size * 0.36, size / 2);
  });
  const handle = new THREE.Group();
  handle.position.set(-0.002, 0, size / 2);
  mount.add(handle);
  merged(handle, (s) => {
    block(s, 0.012, 0.018, 0.08, k.yellow, -0.008, 0, 0);
    box(s, 0.013, 0.019, 0.018, k.black, -0.008, 0, 0, false);
    box(s, 0.03, 0.012, 0.012, k.black, -0.026, 0, 0, false);
  });
  return { door, handle };
}

// The stencils: one sheet bent to each flank under the canopy, and one along each coaming's face.
// The coaming's face as the model built it can stand up to 2 cm outboard of the plan's, so each of
// its points is pushed out to the model's skin where a ray in from outboard meets it first.
const FACE_REACH = 0.06;                            // how far outboard of the plan's face the rays start
function stencils(g) {
  const skin = [];
  g.getObjectByName('body')?.traverse((o) => o.isMesh && skin.push(o));
  const ray = new THREE.Raycaster();
  const onSkin = (x, y, z) => {
    const side = Math.sign(x);
    if (!skin.length) return x;
    const from = g.localToWorld(new THREE.Vector3(x + side * FACE_REACH, y, z));
    const to = g.localToWorld(new THREE.Vector3(x - side * 0.03, y, z));
    ray.set(from, to.clone().sub(from).normalize());
    ray.far = from.distanceTo(to);
    const hit = ray.intersectObjects(skin, false)[0];
    return hit ? side * Math.max(Math.abs(x), Math.abs(g.worldToLocal(hit.point).x) + 0.003) : x;
  };
  g.updateMatrixWorld(true);
  for (const side of [1, -1]) {
    const zs = (u) => (side > 0 ? SHEET.z1 - u * (SHEET.z1 - SHEET.z0) : SHEET.z0 + u * (SHEET.z1 - SHEET.z0));
    sheet(g, SHEET.z1 - SHEET.z0, SHEET.y1 - SHEET.y0, flankArt(side), (u, v) => {
      const z = zs(u);
      const y = SHEET.y0 + v * (SHEET.y1 - SHEET.y0);
      return [side * (flank(z, y) + SHEET.proud), y, z];
    }, SHEET.cols, SHEET.rows, SHEET.ppm);
    const zt = (u) => (side > 0 ? STRIP.z1 - u * (STRIP.z1 - STRIP.z0) : STRIP.z0 + u * (STRIP.z1 - STRIP.z0));
    sheet(g, STRIP.z1 - STRIP.z0, FACE_H, stripArt(side), (u, v) => {
      const z = zt(u);
      const { hw, sill: top } = bubbleAt(z);
      const y = top - 0.006 - (1 - v) * FACE_H;
      return [onSkin(side * (hw + LIP + 0.003), y, z), y, z];
    }, 32, 3, STRIP.ppm);
  }
}

///////////////
// The ground kit
///////////////

// The hook-on ladder on the port side: two stringers from the deck to the head platform through the
// middle of the treads, five risers (four treads and the platform), the platform hooked into the
// coaming's receivers, two stand-offs to the flank, rubber feet, and a hand-hold up from each
// corner of the platform's outer edge, rubber-gripped at its top, standing about waist high to
// someone on the platform. The treads' fronts are where plan.ladderY steps.
function ladder(stand, k) {
  merged(stand, (s) => {
    const span = RAILS[1] - RAILS[0] - 0.03;
    const mid = (LADDER.z0 + LADDER.z1) / 2;
    for (const z of RAILS) {
      const top = SILL + 0.02;
      const long = Math.hypot(stringerX(0) - stringerX(top), top);
      const rail = block(s, 0.06, long, 0.03, k.alloy, (stringerX(0) + stringerX(top)) / 2, top / 2, z);
      rail.rotation.z = Math.atan2(stringerX(0) - stringerX(top), top);
      block(s, 0.10, 0.03, 0.06, k.seal, stringerX(0), 0.015, z);
      post(s, [[0.026, 0], [0.026, 0.006], [0.016, 0.012], [0.016, GRIP.high - GRIP.long]], k.alloy, LANDING.x1 - 0.03, SILL, z);
      post(s, [[0.016, 0], [0.021, 0.004], [0.021, GRIP.long - 0.012], [0.016, GRIP.long - 0.003], [0.006, GRIP.long], [0.0005, GRIP.long]], k.seal, LANDING.x1 - 0.03, SILL + GRIP.high - GRIP.long, z);
      bar(s, [stringerX(1.20), 1.20, z], [flank(z, 1.20) + 0.03, 1.20, z], 0.025, k.alloy);
      block(s, 0.02, 0.06, 0.05, k.seal, flank(z, 1.20) + 0.012, 1.20, z);
      bar(s, [LANDING.x0 + 0.04, SILL - 0.01, z], [bubbleAt(z).hw + LIP + 0.012, SILL - 0.005, z], 0.02, k.alloy);
      bar(s, [bubbleAt(z).hw + LIP + 0.012, SILL - 0.005, z], [bubbleAt(z).hw + LIP + 0.012, SILL - 0.06, z], 0.02, k.alloy);
    }
    for (let i = 1; i < LADDER.risers; i += 1) {
      const front = LADDER.foot - i * LADDER.tread;
      const y = i * LADDER.rise;
      block(s, LADDER.tread, 0.025, span, k.alloy, front - LADDER.tread / 2, y - 0.0125, mid);
      box(s, LADDER.tread - 0.04, 0.004, span - 0.04, k.grip, front - LADDER.tread / 2, y + 0.002, mid, false);
      block(s, 0.02, 0.05, span, k.alloy, front - 0.01, y - 0.025, mid);
    }
    // The head platform: a plate over the sill as long as the cockpit's side, its grip face from
    // just inside the tub's wall to the outer edge, so every place the feet stand at the sill is on it.
    const wide = SILL_PLATE.x1 - SILL_PLATE.x0;
    const long = SILL_PLATE.z1 - SILL_PLATE.z0 + 0.03;          // 3 cm past the plan's fore end, so a foot at its edge stands on it
    const along = (SILL_PLATE.z0 + SILL_PLATE.z1 + 0.03) / 2;   // flush with its aft end, over the wing walk's front
    block(s, wide, 0.03, long, k.alloy, (SILL_PLATE.x0 + SILL_PLATE.x1) / 2, SILL - 0.015, along);
    box(s, wide - 0.04, 0.004, long - 0.04, k.grip, (SILL_PLATE.x0 + SILL_PLATE.x1) / 2, SILL + 0.002, along, false);
    block(s, 0.02, 0.05, long, k.alloy, SILL_PLATE.x1 - 0.01, SILL - 0.025, along);
  });
}

// An intake plug as [r, z] from the intake's lip (z 0) forward: a body pushed into the lip, a flange
// over its face, a padded dome, so it reads as a stuffed cover and not a flat disc (frames 18, 20).
const PLUG = [[POD.lip - 0.005, -0.02], [POD.lip + 0.03, 0.005], [POD.lip + 0.02, 0.035], [POD.lip - 0.07, 0.068], [0, 0.082]];
// The ladder's hand-holds over the platform: how high they stand and how long their rubber grips are.
const GRIP = { high: 0.62, long: 0.16 };

// A pair of chocks at a wheel, fore and aft of it, roped together beside it.
function chocks(s, k, x, z, r, w) {
  const outline = [[r * 0.45, 0], [r + 0.12, 0], [r + 0.12, r * 0.55], [r, r * 0.55]];
  for (const flip of [1, -1]) prism(s, outline, w + 0.12, k.yellow, x, z, flip);
  box(s, 0.012, 0.012, 2 * (r + 0.1), k.black, x + w / 2 + 0.08, 0.02, z, false);
}

// A red REMOVE BEFORE FLIGHT streamer's plane hanging from [x, y, z], turned `turn` about y.
function hang(x, y, z, turn) {
  const geometry = new THREE.PlaneGeometry(0.36, 0.05);
  geometry.rotateZ(Math.PI / 2);
  geometry.rotateY(turn);
  geometry.translate(x, y - 0.19, z);
  return geometry;
}

// The ground-safety kit: the chocks, and the covers burn.js puts away with the master on: the intake
// plugs, the pitot cover, the gear pins, and their streamers.
function safety(stand, k) {
  merged(stand, (s) => {
    chocks(s, k, 0, GEAR.nose.at[1], GEAR.nose.r, GEAR.nose.w);
    for (const side of [-1, 1]) chocks(s, k, side * GEAR.main.at[0], GEAR.main.at[1], GEAR.main.r, GEAR.main.w);
  });
  const flags = [];
  const covers = new THREE.Group();
  stand.add(covers);
  merged(covers, (s) => {
    for (const side of [-1, 1]) {
      lathe(s, PLUG.map(([r, dz]) => [r, POD.z1 + dz]), k.red, side * POD.x, POD.y, 12);
      block(s, 0.16, 0.03, 0.035, k.black, side * POD.x, POD.y, POD.z1 + 0.095);
      flags.push([side * POD.x + side * 0.06, POD.y, POD.z1 + 0.11, Math.PI / 2 + side * 0.25]);
    }
    const round = PITOT.r + 0.012;
    const sleeve = post(s, [[round, -0.13], [round, 0.118], [round * 0.7, 0.13], [0.0005, 0.13]], k.red, PITOT.tip[0], PITOT.tip[1], PITOT.tip[2] - 0.11);
    sleeve.rotation.x = Math.PI / 2;
    const legAt = (y) => GEAR.nose.at[1] - (y - GEAR.nose.r) * Math.tan(GEAR.nose.rake);
    const spots = [[0, 0.52, legAt(0.52), 1], [GEAR.main.at[0], 0.62, GEAR.main.at[1], 1], [-GEAR.main.at[0], 0.62, GEAR.main.at[1], -1]];
    for (const [x, y, z, side] of spots) {
      box(s, 0.13, 0.016, 0.016, k.red, x + side * 0.02, y, z, false);
      box(s, 0.006, 0.04, 0.04, k.rail, x + side * 0.085, y, z, false);
      flags.push([x + side * 0.09, y - 0.01, z, Math.PI / 2 + side * 0.3]);
    }
  });
  flags.push([PITOT.tip[0], PITOT.tip[1] - PITOT.r, PITOT.tip[2] - 0.16, Math.PI / 2 - 0.2]);
  // Every streamer on one picture: the first one's material, all their planes merged.
  const first = sign(new THREE.Group(), 0.36, 0.05, streamer, { ppm: 420, double: true });
  const cloth = wear(printed(first.material), GRAIN.cloth);
  merged(covers, (s) => {
    for (const [x, y, z, turn] of flags) s.add(new THREE.Mesh(hang(x, y, z, turn), cloth));
  });
  return [covers];
}

///////////////
// Build
///////////////

// The photographed grain each kind of part wears over its own colour: moulded enamel on the paint,
// brushed metal on the rails, the ladder and the hinge gear, woven cloth on the cushions, the covers
// and their streamers, moulded rubber on the seals and grips, non-slip coating on what is trodden on.
// Out on the hull the hangar's lamps are the only light, so none of it takes the rooms' fill.
const WORN = { ship: 'wasp', room: 'room', fill: 0, ahead: 0, chips: 0, relief: 0.12, spread: 0.1, grime: 0.2 };
const GRAIN = {
  enamel: { ...WORN, set: 'plastic', setScale: 0.4, setStrength: [1.5, 3, 2] },
  metal: { ...WORN, set: 'metal', setScale: 0.25, setStrength: [1.6, 2, 1.5], mirror: 0.35 },
  cloth: { ...WORN, set: 'canvas', setScale: 0.16, setStrength: [0.9, 2.4, 1] },
  rubber: { ...WORN, set: 'plastic', setScale: 0.2, setStrength: [1, 3.5, 1.5] },
  grit: { ...WORN, set: 'grit', setScale: 0.4, setStrength: [1, 2, 1], grime: 0.3 },
};
const FINISH = {
  enamel: { rough: 0.6 },
  metal: { rough: 0.4, metal: 0.3 },
  cloth: { rough: 0.85 },
  rubber: { rough: 0.8 },
  grit: { rough: 0.9 },
};
const surface = (kind, color) => std(color, { ...FINISH[kind], flat: false, side: THREE.DoubleSide });

function paints(m) {
  const x = extra(m);
  const of = (kind) => (color) => Object.assign(surface(kind, color), { userData: { blend: kind } });
  const [enamel, metal, cloth, rubber, grit] = ['enamel', 'metal', 'cloth', 'rubber', 'grit'].map(of);
  return {
    white: enamel(PAL.hull),
    frame: enamel(PAL.dark),
    tub: enamel(PAL.cockpit),
    rail: metal('#8E949A'),
    alloy: metal('#C4CAD0'),
    strut: wear(surface('metal', '#8E949A'), GRAIN.metal),
    grip: grit('#34373C'),
    shell: enamel('#363A40'),
    cushion: cloth('#4E5444'),
    yellow: enamel(PAL.accent),
    red: cloth(PAL.red),
    seal: rubber('#17181A'),
    black: enamel(PAL.black),
    glass: x.tint,
    hud: std('#7FE0B0', { rough: 0.1, metal: 0.2, opacity: 0.22, side: THREE.DoubleSide }),
  };
}

// The materials the parts are drawn through, one for each kind of surface.
const blends = () => Object.fromEntries(Object.entries(GRAIN).map(([kind, how]) => [kind, wear(Object.assign(surface(kind, '#FFFFFF'), { vertexColors: true }), how)]));

export function build(g, m) {
  const k = paints(m);
  const loop = perimeter();

  // ---- the canopy on its hinge ----
  const canopy = hinge(g, ...HINGE);
  canopyGlass(canopy, k.glass);
  const heads = canopyFrame(canopy, loop, k);
  const struts = heads.map((head, i) => {
    const side = i ? 1 : -1;
    const foot = [side * FOOT[0], FOOT[1], FOOT[2]];
    const top = [side * STRUT.head[0] + HINGE[0], STRUT.head[1] + HINGE[1], STRUT.head[2] + HINGE[2]];
    return { rod: strutRod(g, k.strut, foot, top), foot, head };
  });

  // ---- the coaming, the tub under the glass, the sill's fittings, the release, the stencils ----
  coaming(g, loop, k);
  tub(g, k);
  const latches = sill(g, k);
  const handles = release(g, k);
  stencils(g);

  // ---- the ground kit, left on the berth ----
  const stand = ground(g);
  ladder(stand, k);
  const covers = safety(stand, k);
  flush(blends());
  return { canopy, release: handles, latches, struts, covers };
}
