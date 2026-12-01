// The Mule's body outside (hull part), as the page draws it over the Blender hull (hull.glb,
// read by body.js): the lamps' halos and pools, the beacon's glow, the engines' and lift
// thrusters' fires at their bells' lips, the lift wash on the deck, and every marking. The shapes
// themselves (cab, glazing, neck, spine, engines, lamps' housings and lenses) are the model's.
//
// Every lettering, seam and warning mark is drawn into one shared atlas and laid on the model's
// skin as quads of one mesh; the halos are one Points mesh for each size. Nothing here lights the
// scene: the floods are the model's lenses with halos and pools of glow.
import { THREE, basic, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { CAB, SPINE, MAINS, LIFTS, LAMPS, BEAMS } from './plan.js';
import { PAL, STENCIL, hash, nozzle } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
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






///////////////
// The spine
///////////////





///////////////
// Engines and thrusters
///////////////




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

// A nozzle's fire at its lip, as kit.js nozzle() lights it: the bell, collar, soot ring and throat
// are the model's (paints bell, soot and throat_*), so only the fire is kept, and the throat is the
// set's one material, which flight.js colours as the set lights.
function fire(g, hm, at, r, len, o, material) {
  const n = nozzle(g, hm, at, r, len, o);
  for (const mesh of n.group.children.filter((c) => c.isMesh)) {
    n.group.remove(mesh);
    mesh.geometry.dispose();
  }
  n.throat = { material };
  return n;
}

export function build(g, hm, throats = {}) {
  const halos = { small: [], big: [] };
  const deco = atlas(2048, 512);

  // The amber markers on the cab roof, the landing lamps in the chin, the cab's glow ahead of the glass.
  for (const x of [-1.1, -0.55, 0, 0.55, 1.1]) halos.small.push([[x, CAB.roof + 0.1, 11.7], PAL.amber, 0.7]);
  for (const s of [-1, 1]) halos.big.push([[s * 0.78, 3.72, 13.44], PAL.lamp, 0.9]);
  for (const x of [-0.65, 0.65]) halos.big.push([[x, 5.0, 12.7], PAL.glow, 0.5]);
  // The portholes along the band and the work lamps on the spine's aft face.
  for (const s of [-1, 1]) {
    for (const z of [3, 0, -3, -6]) halos.small.push([[s * (SPINE.half + 0.1), 6.5, z], PAL.glow, 0.45]);
    halos.small.push([[s * 1.15, 6.75, SPINE.aft - 0.2], PAL.lamp, 0.8]);
  }

  // The floods: four under the spine along the slot, two pairs under the cab's belly, each with
  // its halo and its pool. The pair by the hatch pool no wider than the belly beside it: the
  // stair comes down through the hatch between them.
  const floods = [];
  const reach = new Map();
  for (const z of [2.35, -1.65, -5.65, -9.5]) floods.push([0, SPINE.under - 0.04, z]);
  for (const [x, z, r] of [[1.15, 9.5, 0.55], [-1.15, 9.5, 0.55], [0.8, 12.1, 1.0], [-0.8, 12.1, 1.0]]) {
    floods.push([x, CAB.belly - 0.04, z]);
    reach.set(floods[floods.length - 1], r);
  }
  const spill = [];
  for (const at of floods) {
    halos.small.push([[at[0], at[1] - 0.1, at[2]], PAL.lamp, 0.9]);
    spill.push([[at[0], at[1] - 0.075, at[2]], [0, -1, 0], reach.get(at) ?? 1.3, 0.55]);
  }
  pools(g, spill, '#FFE2B0');

  // The fires of the engines and the lift thrusters at their bells' lips.
  const mains = MAINS.map(({ id, at: [x, y, z], r, len }) => {
    const centre = id === 'centre';
    const n = fire(g, hm, [x, y, z - len / 2], r * 0.95, len * 0.45, { sides: centre ? 14 : 24, reach: 7 }, centre ? throats.centre : throats.mains);
    n.centre = centre;
    return n;
  });
  const lifters = LIFTS.map(([x, y, z]) => {
    deco.put('placard', [x, y + 0.5, z + 0.375], [1, 0, 0], [0, 1, 0]);
    return fire(g, hm, [x, y, z], 0.32, 0.4, { down: true, sides: 8, color: PAL.lift, reach: 5 }, throats.lifts);
  });

  // Red to port, green to starboard, white at the tail; the beacon's turning glow on the spine top.
  for (const [at, color] of [[LAMPS.red, PAL.red], [LAMPS.green, PAL.green], [LAMPS.tail, PAL.lamp]]) halos.small.push([at, color, 1]);
  const beacon = glow(g, PAL.red, 1.4, ...LAMPS.beacon, 0);
  halo(g, halos.small, 0.7);
  halo(g, halos.big, 1.9);

  // The marks, from the atlas, laid on the model's skin: the spine's and the cab's flanks only
  // where they are flat (the top edges are rolled), the roof inside its rolled edges.
  const L = SPINE.fore - SPINE.aft;
  const FLAT = { spine: [SPINE.under, SPINE.top - 0.12], cab: [CAB.belly + 0.1, CAB.roof - 0.18] };
  deco.item('spine-port', L, FLAT.spine[1] - FLAT.spine[0], spineFlank(PORT));
  deco.item('spine-star', L, FLAT.spine[1] - FLAT.spine[0], spineFlank(-PORT));
  deco.item('cab-port', 11.7 - CAB.aft, FLAT.cab[1] - FLAT.cab[0], cabFlank(PORT));
  deco.item('cab-star', 11.7 - CAB.aft, FLAT.cab[1] - FLAT.cab[0], cabFlank(-PORT));
  deco.item('nose', 2.1, 0.6, nosePlate, 80);
  deco.item('roof', CAB.aft - SPINE.aft, SPINE.half * 2 - 0.24, roofMarks);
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
    deco.put(port ? 'spine-port' : 'spine-star', [s * out, (FLAT.spine[0] + FLAT.spine[1]) / 2, (SPINE.fore + SPINE.aft) / 2], right, [0, 1, 0]);
    deco.put(port ? 'cab-port' : 'cab-star', [s * (CAB.half + 0.03), (FLAT.cab[0] + FLAT.cab[1]) / 2, (CAB.aft + 11.7) / 2], right, [0, 1, 0]);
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
  return { mains, lifts: lifters, beacon, wash };
}
