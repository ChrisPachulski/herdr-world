// The 2009 Enterprise in berth metres, with its bow toward +z, as Blender models it: the hull,
// its cradle, transporter pad and control stand are the nodes of hull.glb beside this file (the
// scripts in blender/ write it). What is drawn here is what a model does not carry: the glows of
// its lamps and engines, the canvases of the berth and the bay's deck, and the parts that move or
// light (the pad's lamps and halo, the desk's sliders, the arriving shuttle and its escort). The
// cradle, pad and stand stay on the berth when the ship departs.
import { THREE, basic, box, canvasTex, glow, sign, text } from '../../../storyboard/rig.js';
import { read, hull, grounded } from '../hullglb.js';
import { ground } from '../stock.js';
import { CORE, LEVEL, PAD, SHUTTLEBAY, STAND, toShip } from './plan.js';
import { FACE } from './kit.js';

export { SCALE, BOW, LEVEL, PAD, STAND, CORE } from './plan.js';
export const FLOOR = 8.4;
export const RISE = 2.45;
export const LETTER = FACE;
export const INK = '#24272C';
export const LIGHTS = ['#E2412F', '#F2A03A', '#F5D85A', '#57C46E', '#3F8FE0', '#EDEBE2'];

export const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const BYTES = await read(new URL('./hull.glb', import.meta.url));

const TAU = 2 * Math.PI;
const RIM = 5.85;                                   // the saucer's radius (blender/measures.py RIM)
const CYAN = '#83E6FF';
const WHITE = '#E5F9FF';
const FLANKS = [-1, 1];
const [, BAY_FLOOR, BAY_SILL] = toShip(SHUTTLEBAY.stern.at);
const DECK_LAMPS = [[-1.8, 0.365, 3.21], [0, 0.383, 3.46], [1.8, 0.365, 3.21]];  // above LEVEL and ahead of CORE, as measures.py
const BELLY_LAMPS = [[-0.99, -0.61, 0.66], [0.99, -0.61, 0.66]];                 // the same frame, under the saucer
const IMPULSE = [[-0.46, 7.795, 2.041], [0.46, 7.795, 2.041]];                   // the red ports' faces on the aft rim
const NECK_LAMPS = [[-0.34, 1.577], [0, 1.495], [0.34, 1.577]];                  // (x, z) at the neck's head
const DEFLECTOR = [0, 4.6, 1.27];                                                // the dish's rim plane
const DEFLECTOR_R = 0.95;                                                        // the lit dish (measures.py DEFLECTOR_R)
const LOWER_DOME = 0.45;                                                         // the lit sensor dome's radius under the saucer's axis, with its seat
const PYLON_LAMP = [3.05, 8.47, -5.05];                                          // the floodlamp at a pylon's head, +x (nacelles.py PYLON_LAMP)
const POD = [3, 9.2];                                                            // a nacelle's axis, x and y (measures.py POD_X, POD_Y)
const STRIP_U = 0.65;                                                            // the lit strip's angle off a nacelle's crown
const POD_TOP = [[-11.5, 0.53], [-7.24, 0.56], [-4.62, 0.63], [-2.02, 0.80], [-0.81, 0.91], [0.45, 0.95]];  // (z, radius at the strip) along a nacelle
const SAUCER_TOP = [[0, 0.60], [1.12, 0.59], [2.08, 0.51], [3.31, 0.397], [4.50, 0.30], [5.50, 0.224], [5.72, 0.202], [RIM, 0.14]];         // (radius, y above LEVEL)
const SAUCER_BOTTOM = [[0, -0.86], [0.61, -0.82], [1.05, -0.72], [1.44, -0.59], [2.00, -0.48], [3.07, -0.373], [4.60, -0.293], [5.55, -0.219], [RIM, -0.14]];
const AFT_CAP = [3, 9.125, -12.1];                                               // the nacelles' lit discs, +x; -x mirrors
const STAND_FACING = Math.atan2(PAD[0] - STAND[0], PAD[2] - STAND[2]);
const PARKED = [[0.43, BAY_FLOOR + 0.142, BAY_SILL + 0.66, 1], [-0.43, BAY_FLOOR + 0.142, BAY_SILL + 1.16, -1]];

function group(parent, name, x = 0, y = 0, z = 0) {
  const made = new THREE.Group();
  made.name = name;
  made.position.set(x, y, z);
  parent.add(made);
  return made;
}

// The collectors' lit pieces: one material whose emissiveIntensity the burn drives (flight.js).
// Lambert, so hullglb keeps it as it is instead of making a plain lit paint of it.
function collectorLamp() {
  return new THREE.MeshLambertMaterial({ color: '#5E8FB4', emissive: '#84C4F0', emissiveIntensity: 0.027 });
}

// The skin's sheets for hullglb.js's plating, seen from above: the saucer's in rings about its axis,
// each bay between the model's own seams under it (skin() in saucer.py) laid in smaller sheets,
// staggered from ring to ring; behind the saucer, rows along the nacelles and the lower hull. Both
// sides are laid alike.
const HULL_GREY = '#BCC4C8';
const BAYS = [                                      // [radius in, radius out, rings of sheets, the seams' bearings from the bow]
  [0, 1.6, 2, [0, 0.79, 1.57, 2.36, Math.PI]],
  [1.6, 2.93, 2, [0, 0.81, 1.51, 2.40, Math.PI]],
  [2.93, 4.12, 2, [0, 0.31, 0.82, 1.33, 1.81, 2.36, 2.87, Math.PI]],
  [4.12, 4.95, 1, [0, 0.39, 0.75, 1.11, 1.45, 1.83, 2.22, 2.54, 2.94, Math.PI]],
  [4.95, RIM, 1, [0, 0.39, 0.75, 1.11, 1.45, 1.83, 2.22, 2.54, 2.94, Math.PI]],
];
const COLUMNS = [0, 0.5, 1.6, 2.55, 3.45, 4.3];     // |x| of the rows behind the saucer: the lower hull, the pylons, the nacelles
const ROWS = [2.05, -12.3, 1.25];                   // from and to along z, and a sheet's length
function hullSheets() {
  const [sheets, joints] = [[], []];
  for (const side of FLANKS) {
    let k = 0;
    const polar = (r, a) => [side * r * Math.sin(a), CORE + r * Math.cos(a)];
    const arc = (r, a0, a1) => Array.from({ length: 7 }, (_, i) => polar(r, a0 + ((a1 - a0) * i) / 6));
    for (const [from, to, rings, seams] of BAYS) {
      for (let n = 0; n < rings; n += 1) {
        const [r0, r1] = [from + ((to - from) * n) / rings, from + ((to - from) * (n + 1)) / rings];
        for (let i = 1; i < seams.length; i += 1) {
          const split = seams[i - 1] + (seams[i] - seams[i - 1]) * (n % 2 ? 0.38 : 0.6);
          for (const [a0, a1] of [[seams[i - 1], split], [split, seams[i]]]) {
            sheets.push({ k: (k += 1), points: [...arc(r0, a0, a1), ...arc(r1, a0, a1).reverse()] });
            joints.push([polar(r0, a1), polar(r1, a1)]);
          }
        }
        if (n) joints.push(Array.from({ length: 49 }, (_, i) => polar(r0, (Math.PI * i) / 48)));
      }
    }
    const [fore, aft, long] = ROWS;
    COLUMNS.slice(1).forEach((x1, c) => {
      const x0 = COLUMNS[c];
      if (c) joints.push([[side * x0, fore], [side * x0, aft]]);
      for (let z = fore + (c % 2 ? 0 : long / 2); z > aft; z -= long) {
        const [z1, z0] = [Math.min(fore, z), Math.max(aft, z - long)];
        sheets.push({ k: (k += 1), points: [[side * x0, z1], [side * x1, z1], [side * x1, z0], [side * x0, z0]] });
        joints.push([[side * x0, z0], [side * x1, z0]]);
      }
    });
  }
  return { a: [-5.9, 5.9], b: [-12.3, 13.9], mirrored: true, sheets, joints };
}

// Each material name in hull.glb, painted in the ship's own colours (measures.py PAINTS). The skin is
// plated (hullglb.js, "Plating") in fine pale sheets, their joints faint: the film's hull is close
// panelling told apart by its sheen.
function paints(m, collector) {
  const lamp = (color) => ({ kind: 'lamp', color });
  const alloy = { finish: 'painted', rough: 0.46, metal: 0.42, mirror: 0.8 };
  return {
    hull: {
      plain: { color: HULL_GREY, rough: 0.44, metal: 0.38, glow: 0.025 },  // pale grey alloy; the sun grades across it and the shade stays shade
      plated: {
        ...alloy, tones: 0.34, lean: 3, shade: true, nodes: ['body', 'bay_closed'], ink: { rub: 0.12, core: 0.42 },
        layout: hullSheets(),
        picture: { size: [1024, 2274], draw(pen, w, h) { pen.fillStyle = HULL_GREY; pen.fillRect(0, 0, w, h); } },
      },
    },
    plate2: { plain: { color: '#A2AAAE', rough: 0.50, metal: 0.34, glow: 0.025 }, plated: { ...alloy, layout: false } },  // the plate pattern, a step darker than the hull
    seam: { color: '#717578', rough: 0.6, metal: 0.1 },
    band: { color: '#33404A', rough: 0.5, metal: 0.2 },
    trim: { color: '#54646D', rough: 0.42, metal: 0.21 },
    metal: { color: '#9AAAB0', rough: 0.35, kind: 'metal' },
    cowl: { color: '#303944', rough: 0.32, metal: 0.21 },
    ink: { color: INK, rough: 0.6, metal: 0 },
    glass: { kind: 'glass', clear: true, color: '#353C52', opacity: 0.3 },
    bay: { color: '#393B37', rough: 0.65 },
    bay_frame: { color: '#8E896C', rough: 0.46 },
    bay_pipe: { color: '#557180', rough: 0.35, metal: 0.4 },
    bay_deck: { color: '#343B37', rough: 0.63 },
    cradle: m.dark,
    cradle_plate: m.plate,
    guide: { color: '#DEB471', rough: 0.5 },
    accent: m.accent,
    lamp_window: lamp('#83E6FF'),
    lamp_white: lamp(WHITE),
    lamp_impulse: lamp('#F64735'),
    lamp_deflector: { kind: 'lamp', color: '#4FE6EE', bright: 1 },
    lamp_collector: collector,
    lamp_strip: lamp('#77CCE6'),
    lamp_aft: lamp('#B3EEFF'),
    lamp_port: lamp('#ED5D53'),
    lamp_starboard: lamp('#62B799'),
  };
}

// The glows of the lamps the model carries, and the flares the burn lights.
function glows(body, nodes, power) {
  const saucer = group(body, 'enterprise-saucer-lamps', 0, LEVEL, CORE);
  glow(saucer, '#ABF0FF', 0.46, 0, 0.983, 0.008, 0.42);                        // the bridge dome
  glow(saucer, CYAN, 0.67, 0, -0.951, 0, 0.26);                                // the lower sensor dome
  for (const side of FLANKS) {
    glow(saucer, CYAN, 0.34, side * 0.81, 0.692, -0.73, 0.50);
    const recess = group(saucer, 'enterprise-deck-recess', side * 2.34, 0.49, -0.42);
    recess.rotation.z = -side * 0.10;
    for (const x of [-0.21, 0.21]) glow(recess, CYAN, 0.30, x, 0.024, 0.016, 0.45);
    const color = side > 0 ? '#ED5D53' : '#62B799';
    glow(saucer, color, 0.29, side * (RIM - 0.012), 0.037, 0, 0.42);           // red to port (+x), green to starboard
  }
  for (const [x, y, z] of DECK_LAMPS) glow(saucer, WHITE, 0.24, x, y + 0.019, z + 0.057, 0.28);
  for (const [x, y, z] of BELLY_LAMPS) glow(saucer, WHITE, 0.22, x, y - 0.084, z + 0.023, 0.26);
  spill(saucer, SAUCER_TOP, 0.012, [[0, 4.25, 1.5, 'E0F4FF', 0.55], [-1.75, 4.0, 1.25, 'E0F4FF', 0.45], [1.75, 4.0, 1.25, 'E0F4FF', 0.45], [0, 3.55, 0.55, 'FFFFFF', 0.4]]);
  spill(saucer, SAUCER_BOTTOM, -0.012, [[0, 0, 1.55, '83E6FF', 0.42], [-0.99, 0.75, 1.35, 'E0F4FF', 0.40], [0.99, 0.75, 1.35, 'E0F4FF', 0.40], [0, 1.9, 2.6, 'C8E8F4', 0.16]]);
  for (const [x, y, z] of IMPULSE) {
    glow(body, '#F64735', 0.57, x, y, z - 0.005, 0.23);
    const flare = glow(body, '#FF5F48', 1.15, x, y, z - 0.01, 0);
    flare.visible = false;
    power.impulse.push(flare);
  }
  for (const [x, z] of NECK_LAMPS) glow(body, CYAN, 0.25, x, 7.389, z - 0.053, 0.46);
  glow(body, '#4FE6EE', 1.23, DEFLECTOR[0], DEFLECTOR[1], DEFLECTOR[2] + 0.098, 0.55);
  glow(body, '#4FE6EE', 2.6, DEFLECTOR[0], DEFLECTOR[1], DEFLECTOR[2] + 0.14, 0.22);
  dishLight(body);
  for (const side of FLANKS) {
    const [x, y, z] = PYLON_LAMP;
    glow(body, WHITE, 0.42, side * x, y, z + 0.02, 0.62);                     // the lens
    glow(body, '#D8F2FF', 1.5, side * (x - 0.06), y - 0.45, z + 0.05, 0.16);  // its spill down the pylon's face
    for (const f of FLANKS) {
      for (let k = 0; k < 8; k += 1) {
        const at = -11.55 + 0.65 + k * 1.7;
        if (at > 0.45) break;
        const r = along(POD_TOP, at) + 0.03;
        glow(body, '#77CCE6', 0.42, side * POD[0] + f * Math.sin(STRIP_U) * r, POD[1] + Math.cos(STRIP_U) * r, at, 0.30);
      }
    }
  }
  for (const side of FLANKS) {
    const [x, y, z] = AFT_CAP;
    glow(body, '#B3EEFF', 1.06, side * x, y, z - 0.11, 0.46);                     // just aft of the domed disc's crown (z - 0.072)
    const flare = glow(body, '#76DFFF', 1.65, side * x, y, z - 0.12, 0);         // the warp flare, the hull's aftmost point (sizes.json aft 12.22)
    flare.visible = false;
    power.nacelles.push(flare);
  }
  // The bay's lip lamps (on the open bay) and the shut shell's (on the clamshell), in their nodes' frames.
  const open = nodes.bay_open, shut = nodes.bay_closed;
  for (const x of [-0.82, -0.76, -0.12, 0, 0.12, 0.76, 0.82]) {
    glow(open, CYAN, 0.28, x, Math.abs(x) > 0.2 ? 0.45 : 1.33, -0.132, 0.52);
  }
  for (const x of [-0.59, -0.51, -0.11, 0, 0.11, 0.51, 0.59]) {
    const far = Math.abs(x) > 0.4;
    glow(shut, WHITE, 0.21, x, far ? 0.29 : 0.96, -(far ? 0.252 : 0.304) - 0.012, 0.36);
  }
  // Each shuttle's two tail lamps: the parked pair and the one that arrives.
  const tails = (parent) => {
    for (const fin of FLANKS) glow(parent, CYAN, 0.105, fin * 0.145, -0.012, -0.227, 0.48);
  };
  tails(nodes.shuttle);
  for (const [x, y, z, side] of PARKED) {
    const parked = group(open, 'enterprise-bay-shuttle-lamps', x, y - BAY_FLOOR, z - BAY_SILL);
    parked.rotation.y = Math.PI + side * 0.24;
    parked.scale.setScalar(1.35);
    tails(parked);
  }
}

// A value read off a list of (key, value) pairs, straight between neighbours.
function along(list, at) {
  if (at <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i += 1) {
    const [k0, v0] = list[i - 1], [k1, v1] = list[i];
    if (at <= k1) return v0 + (v1 - v0) * (at - k0) / (k1 - k0);
  }
  return list[list.length - 1][1];
}

// Light the saucer's lamps throw on its own skin: a sheet lying on the top or the bottom (profile
// as (radius, y above LEVEL), lift off it), added over the paint where the pools are, each pool
// [x, z ahead of CORE, radius, colour, strength] in the saucer's frame (centre at its axis).
function spill(saucer, profile, lift, pools) {
  const span = 2 * RIM;
  const map = canvasTex(512, 512, (pen) => {
    pen.fillStyle = '#000';
    pen.fillRect(0, 0, 512, 512);
    pen.globalCompositeOperation = 'lighter';
    for (const [x, z, r, color, strength] of pools) {
      const px = (x / span + 0.5) * 512, py = (z / span + 0.5) * 512, pr = r / span * 512;
      const pool = pen.createRadialGradient(px, py, 0, px, py, pr);
      const a = Math.round(strength * 255).toString(16).padStart(2, '0');
      pool.addColorStop(0, '#' + color + a);
      pool.addColorStop(0.45, '#' + color + Math.round(strength * 110).toString(16).padStart(2, '0'));
      pool.addColorStop(1, '#' + color + '00');
      pen.fillStyle = pool;
      pen.fillRect(0, 0, 512, 512);
    }
  });
  const sheet = new THREE.RingGeometry(0.02, RIM - 0.03, 64, 12);
  sheet.rotateX(-Math.PI / 2);                      // flat in x, z; its uv stays planar (u from x, v from -z)
  const at = sheet.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    at.setY(i, along(profile, Math.hypot(at.getX(i), at.getZ(i))) + lift);
  }
  sheet.computeVertexNormals();
  const material = new THREE.MeshBasicMaterial({
    map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(sheet, material);
  mesh.name = lift > 0 ? 'enterprise-saucer-top-spill' : 'enterprise-saucer-belly-spill';
  mesh.renderOrder = 2;
  saucer.add(mesh);
  return mesh;
}

// The deflector's teal light filling its dish, a disc over the rim plane bright at the ring.
function dishLight(body) {
  const map = canvasTex(256, 256, (pen) => {
    const fill = pen.createRadialGradient(128, 128, 0, 128, 128, 128);
    fill.addColorStop(0, 'rgba(79,230,238,0.55)');
    fill.addColorStop(0.3, 'rgba(79,230,238,0.18)');
    fill.addColorStop(0.62, 'rgba(79,230,238,0.42)');
    fill.addColorStop(0.9, 'rgba(79,230,238,0.62)');
    fill.addColorStop(1, 'rgba(79,230,238,0)');
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 256, 256);
  });
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(DEFLECTOR_R, 48), material);
  disc.name = 'enterprise-deflector-light';
  disc.position.set(DEFLECTOR[0], DEFLECTOR[1], DEFLECTOR[2] + 0.004);
  disc.renderOrder = 2;
  body.add(disc);
  return disc;
}

// The lower sensor dome is lit cyan, not white as the floodlamps that share its material in the
// model: its triangles are given a second material of their own.
function cyanDome(body) {
  const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(CYAN).multiplyScalar(0.85), fog: false });
  lit.name = 'lamp';
  lit.userData.kind = 'lamp';
  const local = new THREE.Vector3();
  body.updateWorldMatrix(true, true);
  const into = new THREE.Matrix4().copy(body.matrixWorld).invert();
  body.traverse((child) => {
    if (!child.isMesh || Array.isArray(child.material) || child.material.userData.kind !== 'lamp') return;
    if (!child.material.color.equals(new THREE.Color(WHITE).multiplyScalar(0.75))) return;
    const geometry = child.geometry;
    const at = geometry.attributes.position;
    const index = geometry.index;
    const count = index ? index.count : at.count;
    const toBody = new THREE.Matrix4().multiplyMatrices(into, child.matrixWorld);
    const dome = [];
    for (let t = 0; t < count; t += 3) {
      local.set(0, 0, 0);
      for (let k = 0; k < 3; k += 1) {
        const v = index ? index.getX(t + k) : t + k;
        local.x += at.getX(v) / 3;
        local.y += at.getY(v) / 3;
        local.z += at.getZ(v) / 3;
      }
      local.applyMatrix4(toBody);
      dome.push(Math.hypot(local.x, local.z - CORE) < LOWER_DOME && local.y < LEVEL - 0.78);
    }
    if (!dome.some(Boolean)) return;
    const split = geometry.clone();                 // the model's geometry is shared by every copy of it
    split.clearGroups();
    let start = 0;
    for (let t = 1; t <= dome.length; t += 1) {
      if (t === dome.length || dome[t] !== dome[start]) {
        split.addGroup(start * 3, (t - start) * 3, dome[start] ? 1 : 0);
        start = t;
      }
    }
    child.geometry = split;
    child.material = [child.material, lit];
  });
}

// The bay's deck markings and its back wall, drawn on the modelled deck and wall.
function bayCanvases(open) {
  sign(open, 1.65, 2.64, (pen, w, h) => {
    const lane = pen.createLinearGradient(0, 0, 0, h);
    lane.addColorStop(0, 'rgba(105,144,152,0.58)');
    lane.addColorStop(0.18, 'rgba(102,119,121,0.31)');
    lane.addColorStop(0.53, 'rgba(94,104,93,0.18)');
    lane.addColorStop(1, 'rgba(7,11,12,0.94)');
    pen.fillStyle = lane;
    pen.fillRect(w * 0.24, 0, w * 0.52, h);
    for (const [x, y, color] of [[0.21, 0.13, '99C4CF'], [0.81, 0.37, 'C7A56A'], [0.23, 0.60, 'B5A16C'], [0.72, 0.83, '77ADBA']]) {
      const pool = pen.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * 0.25);
      pool.addColorStop(0, `#${color}A0`);
      pool.addColorStop(1, `#${color}00`);
      pen.fillStyle = pool;
      pen.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 23; i += 1) {
      const x = w * (i + 0.2) / 23;
      pen.fillStyle = i % 2 ? '#283433' : '#79949B';
      pen.fillRect(x, h * 0.025, w * 0.025, h * 0.034);
    }
    for (const side of FLANKS) {
      const x = w * (0.5 + side * 0.235);
      for (let i = 0; i < 6; i += 1) {
        pen.fillStyle = '#B6A479';
        pen.fillRect(x, h * (0.05 + i * 0.142), w * 0.011, h * 0.092);
        pen.fillStyle = '#899795';
        pen.fillRect(x + side * w * 0.12, h * (0.06 + i * 0.15), w * 0.093, h * 0.004);
      }
    }
  }, { y: 0.028, z: 1.22, rx: Math.PI / 2, double: true, transparent: true, ppm: 225 });
  sign(open, 1.66, 0.97, (pen, w, h) => {
    const dark = pen.createLinearGradient(0, 0, 0, h);
    dark.addColorStop(0, '#080D10');
    dark.addColorStop(0.48, '#172324');
    dark.addColorStop(1, '#302C21');
    pen.fillStyle = dark;
    pen.fillRect(0, 0, w, h);
    for (const x of [0.10, 0.22, 0.35, 0.5, 0.65, 0.78, 0.9]) {
      pen.fillStyle = '#1C2728';
      pen.fillRect(w * (x - 0.049), h * 0.23, w * 0.098, h * 0.59);
      pen.fillStyle = '#695B40';
      pen.fillRect(w * (x - 0.048), h * 0.26, w * 0.008, h * 0.53);
      pen.fillStyle = '#B0A984';
      pen.fillRect(w * (x - 0.037), h * 0.32, w * 0.055, h * 0.025);
      pen.fillStyle = '#73A7AE';
      pen.fillRect(w * (x - 0.025), h * 0.64, w * 0.029, h * 0.035);
    }
  }, { y: 0.47, z: 2.57, ry: Math.PI, ppm: 230 });
}

// The berth's canvases and moving parts on the modelled pad and stand, and the shuttle's staging ring.
function berth(g, nodes) {
  const staging = ground(g);
  staging.name = 'enterprise-shuttle-staging';
  const [sx,, sz] = SHUTTLEBAY.berth.at;
  sign(staging, 2.5, 2.5, (pen, w, h) => {
    const c = w / 2;
    pen.strokeStyle = '#8498A3';
    pen.lineWidth = w * 0.028;
    pen.beginPath();
    pen.arc(c, c, w * 0.445, 0, TAU);
    pen.stroke();
    for (const side of FLANKS) {
      pen.fillStyle = '#7E9FAB';
      pen.fillRect(c + side * w * 0.29, h * 0.23, w * 0.018, h * 0.54);
    }
    text(pen, 'SHUTTLE', c, h * 0.83, { font: `600 ${Math.round(w * 0.073)}px ${LETTER}`, color: '#C6D7D8', align: 'center', base: 'middle' });
  }, { x: sx, y: 0.012, z: sz, rx: -Math.PI / 2, transparent: true, ppm: 130 });

  const pad = nodes.pad;                            // on its pivot at PAD; its top face is y 0.15
  sign(pad, 1.41, 1.41, (pen, w) => {
    const c = w / 2;
    pen.fillStyle = '#26323C';
    pen.beginPath();
    pen.arc(c, c, w * 0.49, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#C0D6D7';
    pen.lineWidth = w * 0.012;
    for (const r of [0.46, 0.40, 0.25, 0.11]) {
      pen.beginPath();
      pen.arc(c, c, w * r, 0, TAU);
      pen.stroke();
    }
    for (let i = 0; i < 6; i += 1) {
      const a = i * TAU / 6;
      pen.save();
      pen.translate(c, c);
      pen.rotate(a);
      pen.fillStyle = '#7F9DA9';
      pen.fillRect(-w * 0.005, w * 0.255, w * 0.01, w * 0.15);
      pen.fillStyle = '#9FB7BE';
      pen.fillRect(-w * 0.017, w * 0.422, w * 0.034, w * 0.011);
      pen.restore();
    }
  }, { y: 0.152, rx: -Math.PI / 2, transparent: true, ppm: 200 });
  const halo = glow(pad, CYAN, 2.4, 0, 0.45, 0, 0);
  const lamps = Array.from({ length: 6 }, (_, i) => {
    const a = (i + 0.5) * TAU / 6;
    const lamp = box(pad, 0.16, 0.012, 0.06, basic(CYAN), Math.sin(a) * 0.74, 0.157, Math.cos(a) * 0.74, false);
    lamp.rotation.y = a;
    lamp.visible = false;
    return lamp;
  });

  const stand = group(nodes.stand, 'enterprise-berth-controls');  // the node is on its pivot at STAND, unturned
  stand.rotation.y = STAND_FACING;
  const desk = group(stand, 'enterprise-berth-sliders', 0, 1, 0);
  desk.rotation.x = -0.35;
  sign(desk, 0.66, 0.36, (pen, w, h) => {
    pen.fillStyle = '#1B252E';
    pen.fillRect(0, 0, w, h);
    for (const ux of [0.315, 0.5, 0.685]) {
      pen.fillStyle = '#58707A';
      pen.fillRect(w * (ux - 0.021), h * 0.10, w * 0.042, h * 0.67);
      pen.fillStyle = '#101518';
      pen.fillRect(w * (ux - 0.010), h * 0.13, w * 0.021, h * 0.62);
      pen.fillStyle = '#88A7B5';
      for (let i = 0; i < 8; i += 1) pen.fillRect(w * (ux + 0.028), h * (0.13 + 0.088 * i), w * 0.029, h * 0.012);
    }
    for (let i = 0; i < 5; i += 1) {
      pen.fillStyle = LIGHTS[i];
      pen.fillRect(w * (0.065 + (i % 2) * 0.06), h * (0.16 + i * 0.15), w * 0.034, h * 0.041);
    }
    text(pen, 'TRANSPORTER', w * 0.50, h * 0.89, { font: `600 ${Math.round(h * 0.10)}px ${LETTER}`, color: '#D7E6E8', align: 'center', base: 'middle' });
  }, { y: 0.044, rx: -Math.PI / 2, ppm: 300 });
  const knob = new THREE.MeshStandardMaterial({ color: '#B5E3F2', roughness: 0.23, metalness: 0.25, emissive: '#70A9BD', emissiveIntensity: 0.51 });
  const sliders = [-0.122, 0, 0.122].map((x) => box(desk, 0.059, 0.043, 0.059, knob, x, 0.062, -0.12, false));
  return { pad, halo, lamps, sliders };
}

export function build(g, m) {
  const ship = group(g, 'enterprise-moving-hull');
  const collector = collectorLamp();
  const made = hull(ship, BYTES, paints(m, collector));
  const { nodes } = made;
  grounded(made, ['cradle', 'pad', 'stand']);
  const power = { impulse: [], nacelles: [], collector };
  glows(nodes.body, nodes, power);
  cyanDome(nodes.body);
  bayCanvases(nodes.bay_open);
  nodes.bay_closed.visible = false;                 // both sit in place in the model; the burn shows one
  const arrival = nodes.shuttle;
  arrival.name = 'enterprise-arriving-shuttle';
  arrival.visible = false;
  power.bay = { open: nodes.bay_open, closed: nodes.bay_closed, arrival };
  const escort = arrival.clone(true);
  escort.name = 'enterprise-departure-escort';
  escort.position.set(0, 0, 0);
  escort.visible = false;
  escort.userData.apart = true;                     // it flies its own way off the hull
  escort.scale.set(3.9, 3.4, 4.2);
  nodes.body.add(escort);
  power.escort = escort;
  return { ...berth(g, nodes), power };
}
