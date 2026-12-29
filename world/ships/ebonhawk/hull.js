// Ebon Hawk exterior. The hull is modelled in Blender (blender/ beside this file writes hull.glb)
// and read here through hullglb.js; every one of its materials is painted by name with today's
// worked skins: the planform painting on top and under the belly, the plated panels with their
// joints, fasteners and weathering, the machinery in the trenches, the ribbed tubes and the
// glazing with its reflections. The station coordinates and the movable parts are shared with
// plan.js, ramp.js and flight.js: the ramp is the model's own node on its hinge, the landing legs
// fold, and the engine fire, landing lamps and landing jets are made here round the model's bores.
import { THREE, std, basic, glow, canvasTex } from '../../../storyboard/rig.js';
import { read, hull as model, legs as fold, copied } from '../hullglb.js';
import { FORM, SEAT } from './plan.js';
import { HULL, PLATE_METRES, hash } from './kit.js';
import { ramp } from './ramp.js';
import { fires, jets } from './flight.js';

export { SEAT };
export { doors } from './ramp.js';
export { burn } from './flight.js';

const P = Math.PI;
const D = P / 180;
const { disc, block: cab, engines } = FORM;
const PALE = '#B3AEA2';
const RUST = '#82513E';
const BROWN = '#654439';
const STEEL = '#707677';
const BELLY = '#777D80';
const SIDES = [-1, 1];

// The model's bytes, read once as the module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

///////////////
// Paint
///////////////

const PLAN_X = [-10.4, 10.4];
const PLAN_Z = [-12, 3];
const planU = (x) => (x - PLAN_X[0]) / (PLAN_X[1] - PLAN_X[0]);
const planV = (z) => (z - PLAN_Z[0]) / (PLAN_Z[1] - PLAN_Z[0]);

// Broad patches of panel tone, recessed hatches, and directional chips and runoff.
function weather(pen, w, h, count, stretch, seed) {
  for (let i = 0; i < count; i += 1) {
    const n = seed + i * 13;
    const x = hash(n) * w;
    const y = hash(n + 1) * h;
    const wide = 0.6 + hash(n + 2) * 1.8;
    const long = wide * (0.6 + stretch * hash(n + 3));
    pen.fillStyle = hash(n + 4) > 0.43 ? 'rgba(37,33,28,0.22)' : 'rgba(214,211,198,0.30)';
    pen.fillRect(x, y, wide, long);
    if (i % 23 !== 0) continue;
    const run = pen.createLinearGradient(x, y, x + 2, y + long * 8);
    run.addColorStop(0, 'rgba(38,32,28,0.36)');
    run.addColorStop(1, 'rgba(38,32,28,0)');
    pen.fillStyle = run;
    pen.fillRect(x - 1, y, wide * 2.4, long * 8);
  }
}

function plate(pen, x, y, w, h, seed) {
  pen.fillStyle = hash(seed) < 0.56 ? `rgba(47,44,37,${0.05 + 0.15 * hash(seed + 1)})` : 'rgba(237,234,214,0.07)';
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(40,39,35,0.48)';
  pen.strokeRect(x, y, w, h);
  pen.fillStyle = 'rgba(222,217,201,0.32)';
  pen.fillRect(x + 2, y + 2, w - 4, 1);
  if (w < 22 || h < 15) return;
  pen.fillStyle = 'rgba(31,32,31,0.48)';
  for (const dx of [4, w - 6]) for (const dy of [4, h - 6]) pen.fillRect(x + dx, y + dy, 2, 2);
}

function plating(base, seed, service = false) {
  return (pen, w, h) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    for (let row = 0; row < 5; row += 1) {
      let x = -45 * (row % 2);
      const y = (h * row) / 5;
      for (let col = 0; x < w; col += 1) {
        const n = seed + row * 39 + col * 7;
        const wide = 110 + 150 * hash(n);
        plate(pen, x, y, wide, h / 5, n);
        if (hash(n + 3) > 0.63) plate(pen, x + wide * 0.17, y + h * 0.06, wide * 0.47, h * 0.08, n + 3);
        x += wide;
      }
    }
    weather(pen, w, h, service ? 700 : 330, 3.6, seed);
    if (service) {
      for (let i = 0; i < 24; i += 1) {
        const x = hash(seed + i * 7) * w;
        const y = hash(seed + i * 7 + 2) * h;
        const depth = 14 + 65 * hash(seed + i * 7 + 3);
        const runoff = pen.createLinearGradient(x, y, x, y + depth);
        runoff.addColorStop(0, 'rgba(28,35,33,0.35)');
        runoff.addColorStop(1, 'rgba(28,35,33,0)');
        pen.fillStyle = runoff;
        pen.fillRect(x, y, 1.5 + 4 * hash(i + 78), depth);
      }
    }
  };
}

const RINGS = [0, 1.6, 3.0, 4.55, 5.7, 6.65, 8.17, 9.17, 10.25];  // the half-disc's ring seams, metres from its middle

// The stern arc is painted under the seams so its plates retain their joints.
function topside(pen, w, h) {
  const at = (x, z) => [planU(x) * w, (1 - planV(z)) * h];
  const [cx, cz] = disc.at;
  const polar = (r, b) => at(cx + r * Math.sin(b), cz + r * Math.cos(b));
  const sector = (r0, r1, a, b, steps = 6) => {
    pen.beginPath();
    pen.moveTo(...polar(r1, a));
    for (let k = 1; k <= steps; k += 1) pen.lineTo(...polar(r1, a + (b - a) * k / steps));
    for (let k = steps; k >= 0; k -= 1) pen.lineTo(...polar(r0, a + (b - a) * k / steps));
    pen.closePath();
  };
  pen.fillStyle = PALE;
  pen.fillRect(0, 0, w, h);
  for (const side of SIDES) {
    for (const angle of [38, 64, 85]) {
      const a = P + side * angle * D;
      pen.beginPath();
      pen.moveTo(...polar(1.9, a - 0.074));
      pen.lineTo(...polar(10.4, a - 0.038));
      pen.lineTo(...polar(10.4, a + 0.038));
      pen.lineTo(...polar(1.9, a + 0.074));
      pen.closePath();
      pen.fillStyle = '#9B7866';
      pen.fill();
    }
  }
  sector(6.65, 8.17, P / 2, 1.5 * P, 80);
  pen.fillStyle = RUST;
  pen.fill();

  pen.lineWidth = 1.6;
  pen.strokeStyle = 'rgba(34,33,31,0.52)';
  for (let row = 0; row < RINGS.length - 1; row += 1) {
    const n = 7 + row * 3;
    for (let col = 0; col < n; col += 1) {
      const a = P / 2 + P * col / n;
      const b = a + P / n;
      sector(RINGS[row], RINGS[row + 1], a, b);
      const k = hash(row * 67 + col * 13);
      pen.fillStyle = k < 0.55 ? `rgba(40,36,31,${0.03 + 0.18 * k})` : 'rgba(234,226,208,0.08)';
      pen.fill();
      pen.stroke();
      if ((row + col * 7) % 6 !== 0) continue;
      const [x, y] = polar((RINGS[row] + RINGS[row + 1]) / 2, (a + b) / 2);
      plate(pen, x - 16, y - 9, 27 + 18 * k, 19, row + col);
    }
  }
  for (let row = 0; row < 4; row += 1) {
    const z = disc.at[1] + (row + 1) * 1.2;
    for (let col = 0; col < 9; col += 1) {
      const [x, y] = at(-6.7 + 1.48 * col - 0.45 * (row % 2), z);
      plate(pen, x, y, w * 1.48 / 20.8, h * 1.2 / 15, row * 37 + col);
    }
  }
  weather(pen, w, h, 3400, 4, 683);
}

// The same plates as sheets of metal for hullglb.js's plating, from above in [x, z]: the rings of
// the stern half-disc cut into their sectors, and the rows ahead of it.
function topSheets() {
  const [cx, cz] = disc.at;
  const [sheets, lines] = [[], []];
  const polar = (r, b) => [cx + r * Math.sin(b), cz + r * Math.cos(b)];
  const arc = (r, a, b, steps) => Array.from({ length: steps + 1 }, (_, k) => polar(r, a + (b - a) * k / steps));
  RINGS.slice(0, -1).forEach((r0, row) => {
    const [r1, n] = [RINGS[row + 1], 7 + row * 3];
    for (let col = 0; col < n; col += 1) {
      const [a, b] = [P / 2 + P * col / n, P / 2 + P * (col + 1) / n];
      sheets.push({ k: row * 31 + col * 3 + 1, points: [...arc(r1, a, b, 6), ...arc(r0, b, a, 6)] });
      lines.push([polar(r0, a), polar(r1, a)]);
    }
    lines.push(arc(r1, P / 2, 1.5 * P, 80));
  });
  for (let row = 0; row < 4; row += 1) {
    const z = cz + (row + 1) * 1.2;
    for (let col = 0; col < 9; col += 1) {
      const x = -6.7 + 1.48 * col - 0.45 * (row % 2);
      const points = [[x, z], [x + 1.48, z], [x + 1.48, z - 1.2], [x, z - 1.2]];
      sheets.push({ k: 400 + row * 37 + col * 3, points });
      lines.push([...points, points[0]]);
    }
  }
  return { a: PLAN_X, b: PLAN_Z, sheets, lines };
}

function underside(pen, w, h) {
  pen.fillStyle = BELLY;
  pen.fillRect(0, 0, w, h);
  const rowHeight = h / 12;
  for (let row = 0; row < 12; row += 1) {
    let x = -w * 0.07 * (row % 2);
    for (let col = 0; x < w; col += 1) {
      const n = row * 53 + col * 19;
      const wide = w * (0.07 + 0.085 * hash(n));
      plate(pen, x, row * rowHeight, wide, rowHeight, n);
      x += wide;
    }
  }
  weather(pen, w, h, 1320, 2.2, 489);
}

// Machinery within the trench, with bolt heads, grill slots and offset service covers.
function machinery(pen, w, h) {
  pen.fillStyle = '#303638';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5C6260';
  pen.fillRect(2, 6, w - 4, 6);
  pen.fillRect(2, h - 14, w - 4, 6);
  plate(pen, w * 0.06, h * 0.17, w * 0.64, h * 0.64, 30);
  plate(pen, w * 0.76, h * 0.24, w * 0.17, h * 0.52, 44);
  for (let k = 0; k < 6; k += 1) {
    const y = h * (0.27 + 0.078 * k);
    pen.fillStyle = '#202627';
    pen.fillRect(w * 0.11, y, w * 0.54, h * 0.036);
    pen.fillStyle = '#596060';
    pen.fillRect(w * 0.11, y + h * 0.036, w * 0.54, h * 0.016);
  }
  weather(pen, w, h, 160, 2, 239);
}

function ribbing(pen, w, h) {
  for (let i = 0; i < w; i += 1) {
    const wave = 0.5 + 0.5 * Math.cos(2 * P * i / w);
    const grey = 54 + Math.round(64 * wave ** 1.6);
    pen.fillStyle = `rgb(${grey},${grey + 5},${grey + 3})`;
    pen.fillRect(i, 0, 1, h);
  }
}

// Faint blue reflections toward the foot of the inset panes.
function glazing(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, '#172023');
  light.addColorStop(0.48, '#303E43');
  light.addColorStop(0.72, '#20303A');
  light.addColorStop(1, '#141C22');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  for (const [x, y, wide] of [[0.18, 0.8, 0.16], [0.48, 0.76, 0.13], [0.69, 0.8, 0.09]]) {
    pen.fillStyle = '#345261';
    pen.fillRect(w * x, h * y, w * wide, h * 0.035);
    pen.fillStyle = '#557384';
    pen.fillRect(w * (x + 0.016), h * y, w * (wide - 0.025), h * 0.014);
  }
}

let paint;
function paints() {
  if (paint) return paint;
  const mapped = (w, h, draw, { repeat, rough = 0.73, metal = 0.08, lift = 0.13, bump = 0.016 } = {}) => {
    const map = canvasTex(w, h, draw);
    if (repeat) {
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(...repeat);
    }
    const mat = std('#FFFFFF', { rough, metal });
    mat.map = mat.emissiveMap = map;
    mat.emissive.set('#FFFFFF');
    mat.emissiveIntensity = lift;
    if (bump) {
      mat.bumpMap = map;
      mat.bumpScale = bump;
    }
    return mat;
  };
  const coated = (base, seed, service = false) => mapped(512, 512, plating(base, seed, service), { repeat: [1 / PLATE_METRES, 1 / PLATE_METRES], rough: service ? 0.66 : 0.78 });
  paint = {
    pale: coated(PALE, 79),
    rust: coated(RUST, 67),
    brown: coated(BROWN, 83),
    collar: coated('#626C65', 91, true),
    seam: coated('#707874', 111, true),
    belly: mapped(1024, 768, underside),
    top: mapped(1536, 1152, topside),
    vent: mapped(128, 128, machinery, { repeat: [1 / VENT[0], 1 / VENT[1]], lift: 0.2 }),
    ribbed: mapped(32, 8, ribbing, { repeat: [RIBS, 1], rough: 0.56, bump: 0.042 }),
    dark: std('#343B3E', { rough: 0.82, metal: 0.1 }),
    steel: std(STEEL, { rough: 0.63, metal: 0.24 }),
    frame: std('#565453', { rough: 0.56, metal: 0.24 }),
    bare: std('#9D9B91', { rough: 0.6, metal: 0.22 }),
    brass: std('#837257', { rough: 0.64, metal: 0.31 }),
    glass: mapped(128, 64, glazing, { lift: 0.36, rough: 0.34, metal: 0.18, bump: 0 }),
    tone_pale: coated('#8A8882', 101),
    tone_rust: coated('#9B7866', 107),
    tone_brown: coated('#71503F', 109),
    tone_service: coated('#7B827D', 113, true),
    ramp: std(HULL.dark, { rough: 0.69, metal: 0.38 }),
  };
  paint.service = paint.seam;
  // The hairline seams, a flat paint 0.6 as bright as the paint they part.
  for (const [name, under] of [['line_pale', PALE], ['line_rust', RUST], ['line_grey', '#707874']]) {
    paint[name] = std('#' + new THREE.Color(under).multiplyScalar(LINE).getHexString(), { rough: 0.8, metal: 0.1 });
  }
  // The shade Blender baked onto the model's corners darkens every paint.
  for (const material of Object.values(paint)) material.vertexColors = true;
  return paint;
}

///////////////
// The model
///////////////

const VENT = [0.95, 0.6];                           // metres of trench wall to one machinery picture
const RIBS = 11.5;                                  // ribs to a metre along each tube
const LINE = 0.6;                                   // a hairline seam's brightness against its paint
const NOZZLE_FACE = engines.z + 0.015;
const NOZZLE_FIRE = NOZZLE_FACE + 0.49;
const NOZZLE_SPLAY = 0.105;

// Where each landing leg folds into, in the ship's coordinates: its top at the belly.
const FOLDS = {
  gear_port: [8.15, 1.07, 5.2],
  gear_starboard: [-8.15, 1.07, 5.2],
  gear_nose: [0, 0.92, 9.4],
  gear_aft_port: [5.0, 1.73, -7.5],
  gear_aft_starboard: [-5.0, 1.73, -7.5],
};

// Each glazed pane mapped once over the glazing picture: faces grouped by the way they face, each
// group spread 0..1 across and 0..1 from sill to lintel, so the reflections lie along each foot.
function panes(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  const { position } = flat.attributes;
  const uv = new Float32Array(position.count * 2);
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const facing = new Map();
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    n.subVectors(c, b).cross(a.clone().sub(b)).normalize();
    const key = n.toArray().map((k) => Math.round(k * 8)).join();
    if (!facing.has(key)) facing.set(key, { normal: n.clone(), corners: [] });
    facing.get(key).corners.push(i, i + 1, i + 2);
  }
  const up = new THREE.Vector3(0, 1, 0);
  for (const { normal, corners } of facing.values()) {
    const across = Math.abs(normal.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : up.clone().cross(normal).normalize();
    const rise = normal.clone().cross(across).normalize();
    const at = corners.map((i) => {
      a.fromBufferAttribute(position, i);
      return [a.dot(across), a.dot(rise)];
    });
    const [u0, u1] = [Math.min(...at.map((p) => p[0])), Math.max(...at.map((p) => p[0]))];
    const [v0, v1] = [Math.min(...at.map((p) => p[1])), Math.max(...at.map((p) => p[1]))];
    corners.forEach((i, k) => {
      uv[i * 2] = (at[k][0] - u0) / Math.max(1e-6, u1 - u0);
      uv[i * 2 + 1] = (at[k][1] - v0) / Math.max(1e-6, v1 - v0);
    });
  }
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return flat;
}

// The model's UVs are in metres; the planform paintings, the ribs and the panes want their own.
// 'top' and 'belly' are laid by planform, as the code-built hull laid them; the ribs run along each
// tube; each pane takes the glazing picture once. Each geometry is mapped once, shared by copies.
const MAPPED = new WeakMap();
function remap(made, paint) {
  made.root.updateMatrixWorld(true);
  const into = made.nodes.body.matrixWorld.clone().invert();
  const at = new THREE.Vector3();
  made.root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const { material } = mesh;
    if (MAPPED.has(mesh.geometry)) {
      mesh.geometry = MAPPED.get(mesh.geometry);
      return;
    }
    let geometry = mesh.geometry;
    if (material === paint.glass) geometry = panes(geometry);
    else if (material === paint.top || material === paint.belly || material === paint.ribbed) {
      const frame = into.clone().multiply(mesh.matrixWorld);
      const { position, uv } = geometry.attributes;
      for (let i = 0; i < position.count; i += 1) {
        at.fromBufferAttribute(position, i).applyMatrix4(frame);
        if (material === paint.ribbed) uv.setXY(i, at.z, 0.5);
        else uv.setXY(i, planU(at.x), planV(at.z));
      }
      uv.needsUpdate = true;
    }
    MAPPED.set(mesh.geometry, geometry);
    MAPPED.set(geometry, geometry);
    mesh.geometry = geometry;
  });
}

// seamed()'s odd-tone panels come in two paints, but they lie on four skins: the pods' grey flank
// and brown chamfer as well as the pale and rust plating. Each panel takes the tone of the skin
// right under it, so no pale panel crosses the brown and no faded rust one the grey.
const TONE_OF = [['pale', 'tone_pale'], ['top', 'tone_pale'], ['rust', 'tone_rust'], ['brown', 'tone_brown'], ['service', 'tone_service'], ['collar', 'tone_service']];
const NEAR = 0.3;                                   // metres a panel may lie from the skin it tones
function retone(made, paint) {
  made.root.updateMatrixWorld(true);
  const skins = [];
  const tones = [];
  made.root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    if (mesh.material === paint.tone_pale || mesh.material === paint.tone_rust) tones.push(mesh);
    const hit = TONE_OF.find(([skin]) => mesh.material === paint[skin]);
    if (hit) skins.push([mesh, paint[hit[1]]]);
  });
  const corner = (mesh, i) => new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.position, mesh.geometry.index ? mesh.geometry.index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
  const faces = (mesh) => (mesh.geometry.index ? mesh.geometry.index.count : mesh.geometry.attributes.position.count) / 3;
  const under = [];
  for (const [mesh, tone] of skins) {
    for (let f = 0; f < faces(mesh); f += 1) {
      const tri = new THREE.Triangle(corner(mesh, f * 3), corner(mesh, f * 3 + 1), corner(mesh, f * 3 + 2));
      const box = new THREE.Box3().setFromPoints([tri.a, tri.b, tri.c]).expandByScalar(NEAR);
      under.push({ tri, box, tone });
    }
  }
  const [mid, near] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const mesh of tones) {
    const picked = new Map();
    for (let f = 0; f < faces(mesh); f += 1) {
      mid.copy(corner(mesh, f * 3)).add(corner(mesh, f * 3 + 1)).add(corner(mesh, f * 3 + 2)).divideScalar(3);
      let best = { tone: mesh.material, gap: NEAR };
      for (const { tri, box, tone } of under) {
        if (!box.containsPoint(mid)) continue;
        const gap = tri.closestPointToPoint(mid, near).distanceTo(mid);
        if (gap < best.gap) best = { tone, gap };
      }
      if (!picked.has(best.tone)) picked.set(best.tone, []);
      picked.get(best.tone).push(f);
    }
    if (picked.size === 1 && picked.has(mesh.material)) continue;
    // One mesh a tone, standing where the panel sheet stood, with the sheet's own attributes.
    const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    for (const [tone, list] of picked) {
      const geometry = new THREE.BufferGeometry();
      for (const [name, from] of Object.entries(source.attributes)) {
        const size = from.itemSize;
        const into = new Float32Array(list.length * 3 * size);
        list.forEach((f, k) => {
          for (let c = 0; c < 3 * size; c += 1) into[k * 3 * size + c] = from.getComponent(f * 3 + Math.floor(c / size), c % size);
        });
        geometry.setAttribute(name, new THREE.BufferAttribute(into, size, from.normalized));
      }
      const part = new THREE.Mesh(geometry, tone);
      part.name = mesh.name;
      part.position.copy(mesh.position);
      part.quaternion.copy(mesh.quaternion);
      part.scale.copy(mesh.scale);
      part.castShadow = mesh.castShadow;
      part.receiveShadow = mesh.receiveShadow;
      mesh.parent.add(part);
    }
    mesh.removeFromParent();
  }
}

function landingLamps(g) {
  const lamps = [];
  const emitters = [];
  const lens = basic('#F3E8D3', { opacity: 0.99, fog: false });
  const housing = std('#414747', { rough: 0.62, metal: 0.3 });
  const cover = new THREE.CircleGeometry(0.16, 12);
  cover.rotateX(P / 2);
  for (const [x, y, z] of [[7.95, 1.06, 6.78], [-7.95, 1.06, 6.78], [0, cab.y[0], 11]]) {
    const lamp = glow(g, '#F3E8D3', 1.1, x, y - 0.08, z, 0.46);
    lamp.userData.rest = 0.46;
    lamps.push(lamp);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), lens);
    disk.rotation.x = P / 2;
    disk.position.set(x, y - 0.012, z);
    g.add(disk);
    emitters.push(disk);
    const plate = new THREE.Mesh(cover, housing);
    plate.position.set(x, y - 0.008, z);
    g.add(plate);
  }
  return { lamps, emitters };
}

// Her skin as worn plate (hullglb.js, "Plating"): each paint's metal, a shade up from the plain one.
// The top keeps its drawn stripes and arc, laid in the sheets they are painted on; the belly its picture.
const METAL = { pale: '#C8C3B6', rust: '#975A3F', brown: '#754A3A', collar: '#6E7971', service: '#7D8681', tone_pale: '#9A9790', tone_rust: '#A98370' };
const TONES = { tone_brown: '#7F5A47', tone_service: '#89918C' };  // tones only retone() gives out
function plated(paint) {
  const worn = (plain, more) => ({ plain, plated: { finish: 'weathered', sheet: 1.1, ...more } });
  const made = { ...paint };
  for (const [name, color] of Object.entries(METAL)) made[name] = worn(paint[name], { color });
  made.top = worn(paint.top, { layout: topSheets(), picture: { size: [1536, 1152], draw: topside } });
  made.belly = worn(paint.belly, { map: paint.belly.map });
  return made;
}

export function build(g, m) {
  const paint = { ...paints() };
  const made = model(g, BYTES, plated(paint));
  // From here on a paint is what it is drawn as.
  made.root.traverse(({ isMesh, material, userData }) => {
    if (isMesh && material.userData.plated) paint[userData.surface.paint] = material;
  });
  if (paint.tone_pale.userData.plated) {
    for (const [name, color] of Object.entries(TONES)) {
      paint[name] = copied(paint.tone_pale);
      paint[name].color.set(color).multiplyScalar(paint.tone_pale.userData.plated.look.tint);
    }
  }
  remap(made, paint);
  retone(made, paint);
  // The landing legs fold into the belly as the ship lifts; each one's group hangs straight in g,
  // where the hull's frame is the ship's.
  for (const group of Object.values(fold(made, FOLDS))) g.add(group);

  // The halo blooms beyond the lip, with the annulus and core inside the throat.
  const fire = fires(g, SIDES.map((side) => {
    const yaw = -side * NOZZLE_SPLAY;
    const deep = NOZZLE_FIRE - NOZZLE_FACE;
    return [side * engines.x + Math.sin(yaw) * deep, engines.y, NOZZLE_FACE + Math.cos(yaw) * deep, yaw];
  }), engines.r * 0.94);
  for (const halo of fire.glows) halo.position.z = engines.z - 0.26;
  const lights = landingLamps(g);
  const { ramp: swing, spill, strips } = ramp(g, made.nodes.ramp);
  const row = jets(g);

  // Outside the cabin the ship's height also triggers the landing plumes: watched from a mesh of
  // the model, which is drawn whenever the ship is.
  const berth = { y: null, x: 0, z: 0 };
  let watch = null;
  made.root.traverse((child) => { if (!watch && child.isMesh) watch = child; });
  if (watch) {
    watch.onBeforeRender = () => {
      const e = g.matrixWorld.elements;
      if (berth.y === null) [berth.x, berth.y, berth.z] = [e[12], e[13], e[14]];
      const rise = e[13] - berth.y;
      row.userData.lift = rise > 0.04 && rise < 7 && Math.hypot(e[12] - berth.x, e[14] - berth.z) < 1.5;
      row.visible = row.userData.lift || !!row.userData.aboard;
    };
  }
  return { ramp: swing, spill, strips, glows: fire.glows, ring: fire.ring, core: fire.core, jump: fire.jump, jets: row, ...lights };
}
