// The crew cabin between the aft docking trunk and the forward cockpit.
import { THREE, box, cyl, std, canvasTex, sign } from '../../../storyboard/rig.js';
import { LAYOUT, TILE } from './plan.js';
import { lockerDoor, stencil, plateOn, compact, gather, wedgeMaterials, studio, padding, roundedJamb, lit } from './kit.js';

const ease = (p) => p * p * (3 - 2 * p);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// The inner shell's section at z, as kit.shell has it: top, shoulder and chine on the +x side.
function poly(pile, corners, facing) {
  const p = corners.map((c) => new THREE.Vector3(...c));
  const n = new THREE.Vector3().subVectors(p[1], p[0]).cross(new THREE.Vector3().subVectors(p[2], p[0])).normalize();
  const flip = n.dot(new THREE.Vector3(...facing)) < 0;
  if (flip) n.negate();
  const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
  const uv = (v) => (ax >= ay && ax >= az ? [v.z / TILE, v.y / TILE] : ay >= az ? [v.x / TILE, v.z / TILE] : [v.x / TILE, v.y / TILE]);
  const position = [];
  const normal = [];
  const uvs = [];
  for (let i = 1; i < p.length - 1; i += 1) {
    for (const v of flip ? [p[0], p[i + 1], p[i]] : [p[0], p[i], p[i + 1]]) {
      position.push(v.x, v.y, v.z);
      normal.push(n.x, n.y, n.z);
      uvs.push(...uv(v));
    }
  }
  const piece = new THREE.BufferGeometry();
  piece.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  piece.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  piece.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  pile.push(piece);
  return piece;
}

function printed(parent, w, h, draw, { ppm = 200, cut = false, rough = 0.8, x = 0, y = 0, z = 0, ry = 0, rx = 0 } = {}) {
  const material = std('#FFFFFF', { rough });
  material.map = canvasTex(Math.max(2, Math.round(w * ppm)), Math.max(2, Math.round(h * ppm)), draw);
  if (cut) material.alphaTest = 0.5;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, 0);
  parent.add(mesh);
  return mesh;
}

// A point lamp.
function lamp(parent, color, power, reach, decay, at) {
  const light = new THREE.PointLight(color, power, reach, decay);
  light.position.set(...at);
  parent.add(light);
  return light;
}

const setting = (count) => (count > 0 ? ((count - 1) % 3) + 1 : 0);

const passengerControl = (name, label, { eye, look, stand }) => ({
  id: `ranger-seat-${name}`,
  part: `ranger-seat-${name}`,
  kind: 'seat',
  act: 'sit',
  label,
  seat: { eye, look, stand },
  move: (p, own) => {
    if (own?.seats) own.sitting = name;
  },
});

const tarsControl = {
  id: 'ranger-tars',
  part: 'ranger-tars',
  kind: 'robot',
  label: 'TARS: humor and honesty settings',
  seconds: 1.2,
  move: (p, own, state) => {
    const robot = own?.tars;
    if (!robot) return;
    const now = setting(state?.count ?? 0);
    robot.screens.forEach((screen, i) => {
      screen.visible = i === now;
    });
    robot.cue.material = now === 2 ? robot.cueOn : robot.cueOff;
    const lift = Math.sin(Math.PI * clamp01(p));
    robot.group.position.y = robot.homeY + 0.02 * lift;
    for (const slab of robot.slabs) {
      const home = slab.userData.home;
      slab.position.x = home + Math.sign(home) * (Math.abs(home) > 0.1 ? 0.012 : 0.004) * lift;
    }
  },
};

function idleHarness(t, own, drive) {
  if (!drive.seated) own.sitting = null;
  const dt = Math.min(0.1, Math.max(0, t - (own.t ?? t)));
  own.t = t;
  for (const [name, seat] of Object.entries(own.seats)) {
    const want = drive.seated && own.sitting === name ? 1 : 0;
    seat.k += Math.sign(want - seat.k) * Math.min(Math.abs(want - seat.k), dt / 0.6);
    const k = ease(seat.k);
    seat.straps.position.set(0, 0.24 * k, 0.07 * k);
    seat.straps.scale.x = 1 - 0.5 * k;
  }
}

const CREW = LAYOUT.areas.cabin;
const DECK = LAYOUT.deck;
const REAR = LAYOUT.joins.cabin;
const FRONT = LAYOUT.joins.cockpit;
const ROOF = DECK + CREW.headroom;
const HALF = CREW.shapes[0].half[0];
const RAIL = CREW.anchors.rail.at[2];
const SIDES = [-1, 1];
const CLEAR = 0.16;                                // standing eye clearance at a wall or upright
const railPost = (side) => side * (side > 0 ? 1.19 : 1.27);

function cabinMaterials() {
  const m = wedgeMaterials();
  const tile = canvasTex(192, 144, (pen, w, h) => {
    pen.fillStyle = '#242729';
    pen.fillRect(0, 0, w, h);
    plateOn(pen, 2, 2, w - 2, h - 2, '#616363', 2);
    pen.strokeStyle = '#777978';
    pen.lineWidth = 1;
    for (let i = 0; i < 19; i += 1) {
      const x = 9 + (47 * i) % (w - 18);
      const y = 9 + (31 * i) % (h - 18);
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + 2 + i % 5, y - 1);
      pen.stroke();
    }
  });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  const padded = std('#D1C9B9', { rough: 0.92, flat: false });
  padded.map = padding();
  const robot = std('#393C3D', { rough: 0.53, metal: 0.41, flat: false });
  robot.map = tile;
  robot.envMap = studio();
  robot.envMapIntensity = 0.29;
  const canvas = std('#B9B1A4', { rough: 1, flat: false });
  canvas.map = canvasTex(128, 128, (pen, w, h) => {
    pen.fillStyle = '#E5E1D9';
    pen.fillRect(0, 0, w, h);
    for (let i = 1; i < w; i += 3) {
      pen.fillStyle = '#D6D3CC';
      pen.fillRect(i, 0, 1, h);
      pen.fillStyle = '#EBE6DF';
      pen.fillRect(0, i, w, 1);
    }
  });
  return {
    ...m,
    tile: Object.assign(std('#A4A5A5', { rough: 0.7, metal: 0.22 }), { map: tile }),
    padded,
    robot,
    channel: std('#272B2E', { rough: 0.9 }),
    channelTread: std('#454746', { rough: 0.83 }),
    tread: std('#717473', { rough: 0.7, metal: 0.22 }),
    trim: std('#9C9C93', { rough: 0.55, metal: 0.22 }),
    webbing: std('#303439', { rough: 1 }),
    leather: m.upholstery,
    welt: std('#68434A', { rough: 0.8, flat: false }),
    canvas,
    seam: std('#777572', { rough: 0.9, flat: false }),
    red: std('#854B42', { rough: 0.84 }),
    white: lit('#F5E9D5'),
    amber: lit('#D2A16A'),
  };
}

// A rounded fitting with the same outer dimensions as its mounting footprint.
function softBlock(parent, w, h, d, r, material, x, y, z) {
  const W = w / 2 - r;
  const H = h / 2 - r;
  const outline = new THREE.Shape([
    new THREE.Vector2(-W, -H), new THREE.Vector2(W, -H),
    new THREE.Vector2(W, H), new THREE.Vector2(-W, H),
  ]);
  const geometry = new THREE.ExtrudeGeometry(outline, {
    depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 2, steps: 1,
  });
  geometry.translate(0, 0, -d / 2 + r);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    const side = Math.abs(normal.getX(i)) > Math.abs(normal.getZ(i));
    const top = Math.abs(normal.getY(i)) > Math.abs(normal.getZ(i));
    const u = side ? position.getZ(i) / d : position.getX(i) / w;
    const v = top && !side ? position.getZ(i) / d : position.getY(i) / h;
    uv.setXY(i, 0.5 + u, 0.5 + v);
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function tube(parent, a, b, r, material) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const run = end.clone().sub(start);
  const mesh = cyl(parent, r, r, run.length(), material, 0, 0, 0, 10, false);
  mesh.position.copy(start).lerp(end, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), run.normalize());
  return mesh;
}

// The recessed deck has an actual backing below its alpha-cut grating. The
// thin raised edges catch light even when the small open cells are far away.
function grating() {
  const map = canvasTex(192, 192, (pen, w, h) => {
    const dx = w / 8;
    const dy = h / 6;
    pen.fillStyle = '#515653';
    pen.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += dy) {
      for (let x = 0; x < w; x += dx) {
        pen.fillStyle = '#252B2C';
        pen.fillRect(x + 2, y + 2, dx - 4, dy - 4);
        pen.clearRect(x + 4, y + 5, dx - 7, dy - 9);
        pen.fillStyle = '#777B77';
        pen.fillRect(x + 3, y + dy - 4, dx - 6, 1);
        pen.fillRect(x + dx - 3, y + 4, 1, dy - 8);
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return Object.assign(std('#AEB1AB', { rough: 0.8, metal: 0.25 }), { map, alphaTest: 0.48 });
}

const LID = { wide: 0.48, long: 0.60, side: 0.69, rows: [-1.68, -1, -0.32] };

function deckLid(number) {
  return (pen, w, h) => {
    plateOn(pen, 3, 3, w - 3, h - 3, number % 2 ? '#A4A59D' : '#AFB0A7', 3);
    pen.strokeStyle = '#6C706B';
    pen.lineWidth = 2;
    pen.strokeRect(w * 0.09, h * 0.08, w * 0.82, h * 0.84);
    pen.fillStyle = '#646A68';
    pen.fillRect(w * 0.3, h * 0.17, w * 0.4, h * 0.15);
    pen.fillStyle = '#252A2C';
    pen.fillRect(w * 0.34, h * 0.21, w * 0.32, h * 0.07);
    pen.fillStyle = '#D7D7CB';
    pen.fillRect(w * 0.28, h * 0.48, w * 0.44, h * 0.1);
    stencil(pen, `STOWAGE ${'ABCDEF'[number - 1]}`, w / 2, h * 0.532, h * 0.049, '#333838', 'center', w * 0.37);
    for (const x of [0.12, 0.78]) {
      pen.fillStyle = '#555A57';
      pen.fillRect(w * x, h * 0.84, w * 0.1, h * 0.05);
      pen.fillStyle = '#B7B9B2';
      pen.fillRect(w * x, h * 0.84, w * 0.1, h * 0.014);
    }
  };
}

function crewDeck(group, m) {
  const grate = grating();
  const channel = 0.43;
  const mid = (REAR + FRONT) / 2;
  box(group, 2 * HALF, 0.05, FRONT - REAR, m.rubber, 0, DECK - 0.064, mid, false);
  box(group, 2 * channel, 0.022, FRONT - REAR, m.channel, 0, DECK - 0.049, mid, false);
  for (let z = REAR + 0.18; z < FRONT - 0.10; z += 0.28) {
    box(group, 0.72, 0.024, 0.14, m.channelTread, 0, DECK - 0.029, z, false);
    box(group, 0.69, 0.008, 0.018, m.channelTread, 0, DECK - 0.014, z - 0.07, false);
  }
  for (const s of SIDES) {
    box(group, 0.036, 0.038, FRONT - REAR, m.tread, s * channel, DECK - 0.018, mid, false);
    box(group, 0.027, 0.032, FRONT - REAR - 0.08, m.edge, s * HALF, DECK - 0.014, mid, false);
    const panel = (x0, x1, z0, z1) => {
      const w = x1 - x0;
      const d = z1 - z0;
      const geometry = new THREE.PlaneGeometry(w, d);
      geometry.rotateX(-Math.PI / 2);
      const uv = geometry.getAttribute('uv');
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w / 0.19, uv.getY(i) * d / 0.20);
      const mesh = new THREE.Mesh(geometry, grate);
      mesh.position.set(s * (x0 + x1) / 2, DECK, (z0 + z1) / 2);
      group.add(mesh);
    };
    let edge = REAR;
    for (const [row, z] of LID.rows.entries()) {
      const [inboard, outboard] = [LID.side - LID.wide / 2, LID.side + LID.wide / 2];
      const [aft, fore] = [z - LID.long / 2, z + LID.long / 2];
      panel(channel, HALF, edge, aft);
      panel(channel, inboard, aft, fore);
      panel(outboard, HALF, aft, fore);
      edge = fore;
      const x = s * LID.side;
      box(group, LID.wide, 0.035, LID.long, m.edge, x, DECK - 0.019, z, false);
      box(group, LID.wide - 0.02, 0.025, LID.long - 0.02, m.trim, x, DECK - 0.012, z, false);
      printed(group, LID.wide - 0.027, LID.long - 0.024, deckLid(2 * row + (s > 0 ? 2 : 1)), {
        x, y: DECK + 0.001, z, rx: -Math.PI / 2, ppm: 420,
      });
    }
    panel(channel, HALF, edge, FRONT);
    for (const z of [REAR + 0.065, -3.58, -2.67, -1.996, -1.34, -0.66, FRONT - 0.022]) {
      box(group, HALF - channel, 0.018, 0.026, m.tread, s * (HALF + channel) / 2, DECK - 0.007, z, false);
      for (const x of [0.47, 1.12, 1.89]) {
        cyl(group, 0.013, 0.013, 0.004, m.trim, s * x, DECK + 0.004, z, 8, false);
      }
    }
  }
  for (const z of [REAR + 0.025, FRONT - 0.022]) {
    box(group, 0.86, 0.034, 0.047, m.tread, 0, DECK - 0.015, z, false);
  }
}

function cabinLiner(group, m) {
  const [, height] = LAYOUT.doorways.dockCabin.span;
  const [width] = LAYOUT.doorways.dockCabin.span;
  const paddedDoor = roundedJamb(group, width, height, 0.094, 0.037, m.padded);
  paddedDoor.position.set(0, DECK, REAR + 0.096);
  const side = [[HALF, DECK], [HALF, DECK + 0.62], [HALF, DECK + 1.77], [1.52, ROOF]];
  for (const s of SIDES) {
    const section = side.map(([x, y]) => [s * x, y]);
    for (let i = 1; i < section.length; i += 1) {
      const [[ax, ay], [bx, by]] = section.slice(i - 1, i + 1);
      const geometry = poly([], [[ax, ay, REAR], [ax, ay, FRONT], [bx, by, FRONT], [bx, by, REAR]], [-s, -0.3, 0]);
      const uv = geometry.getAttribute('uv');
      const pos = geometry.getAttribute('position');
      for (let j = 0; j < uv.count; j += 1) {
        uv.setXY(j, (pos.getZ(j) - REAR) / 0.4, (pos.getY(j) - ay) / 0.32);
      }
      group.add(new THREE.Mesh(geometry, i === 3 ? m.padded : m.tile));
    }
    // Pale return panels flank the docking part's rounded padded jamb.
    box(group, HALF - 1.10, CREW.headroom, 0.10, m.padded, s * (HALF + 1.10) / 2, DECK + CREW.headroom / 2, REAR + 0.05, false);
    box(group, 0.69, CREW.headroom, 0.073, m.edge, s * 1.58, DECK + CREW.headroom / 2, FRONT - 0.045, false);
    box(group, 0.08, 2.05, 0.09, m.trim, s * 1.22, DECK + 1.025, FRONT - 0.075, false);
    for (const dy of [0.26, 0.32, 1.39, 1.48]) {
      box(group, 0.039, 0.023, FRONT - REAR - 0.16, m.tread, s * (HALF - 0.019), DECK + dy, (REAR + FRONT) / 2, false);
    }
  }
  box(group, 2.24, 0.13, 0.10, m.padded, 0, ROOF - 0.065, REAR + 0.05, false);
  box(group, 3.08, 0.046, FRONT - REAR, m.cabin, 0, ROOF + 0.023, (REAR + FRONT) / 2, false);
  for (const z of [REAR + 0.16, -3.32, -2.10, -0.94, FRONT - 0.05]) {
    box(group, 3.03, 0.078, 0.12, m.tread, 0, ROOF - 0.04, z, false);
    box(group, 2.96, 0.018, 0.11, m.trim, 0, ROOF - 0.082, z, false);
  }
  for (const z of [-3.50, -1.76, -0.26]) {
    box(group, 1.28, 0.044, 0.14, m.edge, 0.04, ROOF - 0.075, z, false);
    box(group, 1.17, 0.026, 0.055, m.white, 0.04, ROOF - 0.098, z, false);
    for (const x of [-0.61, 0.69]) box(group, 0.061, 0.051, 0.15, m.trim, x, ROOF - 0.076, z, false);
  }
}

function crewFurnishings(group, m) {
  for (const s of SIDES) {
    // These banks face forward beside the white jamb. The fall-front panels
    // and framed equipment bays remain outside the aft walking clearance.
    const x = s * 1.45;
    box(group, 0.67, 1.63, 0.14, m.edge, x, DECK + 0.86, REAR + 0.105, false);
    const panel = new THREE.Group();
    panel.position.set(x, DECK + 1.22, REAR + 0.187);
    group.add(panel);
    box(panel, 0.63, 0.77, 0.037, m.trim, 0, 0, 0, false);
    printed(panel, 0.595, 0.735, equipmentFace, { z: 0.02, ppm: 560 });
    for (const dy of [-0.16, -0.035, 0.09]) {
      for (const dx of [-0.211, -0.147, -0.084]) {
        box(panel, 0.026, 0.029, 0.024, m.tread, dx, dy, 0.028, false);
      }
      box(panel, 0.019, 0.011, 0.007, m.amber, -0.025, dy + 0.013, 0.028, false);
    }
    const drop = new THREE.Group();
    drop.position.set(x, DECK + 0.53, REAR + 0.185);
    drop.rotation.x = -0.32;
    group.add(drop);
    softBlock(drop, 0.60, 0.45, 0.061, 0.012, m.tread, 0, 0, 0);
    printed(drop, 0.544, 0.343, (pen, w, h) => lockerDoor(pen, 3, 3, w - 3, h - 3, s > 0 ? 'MED' : 'EVA STORES'), {
      z: 0.032, y: -0.015, ppm: 380,
    });
    tube(drop, [-0.22, 0.18, 0.045], [0.22, 0.18, 0.045], 0.013, m.steel);

    // A wall-mounted shelf with an equipment case and tie-down loops.
    const caseZ = -2.96;
    box(group, 0.19, 0.034, 0.78, m.trim, s * 1.85, DECK + 0.97, caseZ, false);
    box(group, 0.024, 0.075, 0.78, m.tread, s * 1.754, DECK + 0.99, caseZ, false);
    softBlock(group, 0.16, 0.28, 0.57, 0.026, m.canvas, s * 1.86, DECK + 1.13, caseZ);
    for (const z of [caseZ - 0.18, caseZ + 0.18]) {
      box(group, 0.162, 0.018, 0.038, m.webbing, s * 1.86, DECK + 1.276, z, false);
      box(group, 0.017, 0.274, 0.038, m.webbing, s * 1.772, DECK + 1.135, z, false);
    }

    // Racked soft packs beside the cockpit. Straps cross the faces and return
    // over the edges to the rack fasteners.
    const rackX = s * 1.61;
    box(group, 0.63, 1.96, 0.09, m.edge, rackX, DECK + 0.99, FRONT - 0.115, false);
    for (const dy of [0.18, 0.73, 1.27, 1.82]) {
      box(group, 0.61, 0.035, 0.56, m.tread, rackX, DECK + dy, -0.105, false);
    }
    for (const dy of [0.45, 0.99, 1.53]) {
      const material = s < 0 && dy === 0.99 ? m.red : m.canvas;
      softBlock(group, 0.53, 0.46, 0.43, 0.05, material, rackX, DECK + dy, -0.04);
      for (const dx of [-0.164, 0.164]) {
        const bx = rackX + dx;
        box(group, 0.04, 0.43, 0.012, m.webbing, bx, DECK + dy, -0.260, false);
        box(group, 0.04, 0.013, 0.38, m.webbing, bx, DECK + dy + 0.233, -0.04, false);
        box(group, 0.053, 0.047, 0.022, m.trim, bx, DECK + dy + 0.055, -0.269, false);
        box(group, 0.031, 0.018, 0.024, m.rubber, bx, DECK + dy + 0.055, -0.276, false);
      }
      box(group, 0.48, 0.027, 0.011, m.seam, rackX, DECK + dy - 0.10, -0.26, false);
    }

    // The transverse bar is split outboard of the walking lane. The vertical
    // legs and the longitudinal returns carry its load to the rack uprights.
    const post = railPost(s);
    const end = s * 1.86;
    const railEnd = s * 0.80;
    const height = DECK + 0.99;
    tube(group, [post, DECK + 0.015, RAIL], [post, ROOF - 0.053, RAIL], 0.022, m.trim);
    tube(group, [railEnd, height, RAIL], [end, height, RAIL], 0.024, m.trim);
    tube(group, [end, height, RAIL], [end, height, FRONT - 0.07], 0.022, m.trim);
    for (const y of [DECK + 0.01, height, ROOF - 0.055]) {
      cyl(group, 0.046, 0.046, 0.022, m.tread, post, y, RAIL, 10, false);
    }
  }
  tube(group, [railPost(-1), ROOF - 0.18, RAIL], [railPost(1), ROOF - 0.18, RAIL], 0.023, m.trim);

  // Canvas duffel slung under the overhead net, up against the port shoulder.
  const bagX = 1.32;
  const bagZ = -1.02;
  softBlock(group, 0.57, 0.25, 0.68, 0.075, m.canvas, bagX, ROOF - 0.198, bagZ);
  for (const x of [bagX - 0.18, bagX + 0.18]) {
    box(group, 0.05, 0.025, 0.59, m.webbing, x, ROOF - 0.319, bagZ, false);
    for (const s of SIDES) {
      tube(group, [x, ROOF - 0.316, bagZ + s * 0.28], [x, ROOF - 0.045, bagZ + s * 0.35], 0.013, m.webbing);
    }
    box(group, 0.064, 0.026, 0.05, m.trim, x, ROOF - 0.327, bagZ + 0.14, false);
  }
  for (const x of [1.02, 1.62]) {
    tube(group, [x, ROOF - 0.321, -1.45], [x, ROOF - 0.321, -0.61], 0.015, m.steel);
  }
  for (let i = 0; i < 7; i += 1) {
    const z = -1.43 + i * 0.13;
    tube(group, [1.02, ROOF - 0.319, z], [1.62, ROOF - 0.319, z], 0.008, m.webbing);
  }
}

function equipmentFace(pen, w, h) {
  plateOn(pen, 3, 3, w - 3, h - 3, '#535756', 4);
  stencil(pen, 'CABIN SYSTEMS', w * 0.44, h * 0.09, h * 0.047, '#C8C9BF', 'center', w * 0.65);
  pen.fillStyle = '#242C2A';
  pen.fillRect(w * 0.12, h * 0.19, w * 0.76, h * 0.145);
  pen.fillStyle = '#C5AA74';
  for (let row = 0; row < 3; row += 1) {
    pen.fillRect(w * 0.17, h * (0.216 + row * 0.031), w * (0.48 - row * 0.11), h * 0.009);
  }
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 4; col += 1) {
      pen.fillStyle = '#282C2D';
      pen.fillRect(w * (0.12 + col * 0.107), h * (0.35 + row * 0.169), w * 0.072, h * 0.101);
    }
  }
  plateOn(pen, w * 0.57, h * 0.4, w * 0.93, h * 0.83, '#77796F', 2);
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = i % 3 === 0 ? '#272F2C' : '#4A514A';
    pen.fillRect(w * 0.63, h * (0.46 + i * 0.038), w * 0.24, h * 0.009);
  }
}

function sternCrewSeat(zone, name, m) {
  const { at, facing } = LAYOUT.seats[name];
  const group = new THREE.Group();
  group.name = `ranger-seat-${name}`;
  group.position.set(...at);
  group.rotation.y = -facing;
  zone.add(group);
  const seat = new THREE.Group();
  group.add(seat);

  for (const s of SIDES) {
    const x = s * 0.255;
    const outrigger = box(seat, 0.068, 0.16, 0.74, m.edge, x, 0.267, -0.51, false);
    outrigger.rotation.x = -0.29;
    box(seat, 0.052, 0.049, 0.58, m.tread, x, 0.022, -0.12, false);
    tube(seat, [x, 0.04, 0.21], [x, 0.45, 0.105], 0.023, m.steel);
    tube(seat, [x, 0.04, -0.29], [x, 0.48, -0.24], 0.025, m.steel);
    tube(seat, [x, 0.12, -0.27], [x, 0.36, 0.15], 0.014, m.tread);
    tube(seat, [x * 1.17, 0.45, 0.1], [x * 1.17, 0.75, 0.1], 0.022, m.steel);
    softBlock(seat, 0.063, 0.054, 0.33, 0.016, m.edge, x * 1.17, 0.765, -0.023);
  }
  box(seat, 0.52, 0.054, 0.034, m.tread, 0, 0.15, 0.13, false);
  softBlock(seat, 0.58, 0.11, 0.57, 0.022, m.edge, 0, 0.471, -0.015);
  softBlock(seat, 0.56, 0.128, 0.53, 0.041, m.leather, 0, 0.553, 0.01);
  for (let i = 0; i < 11; i += 1) {
    const z = -0.197 + i * 0.041;
    tube(seat, [-0.233, 0.610, z], [0.233, 0.610, z], 0.016, m.leather);
  }

  const back = new THREE.Group();
  back.position.set(0, 0.56, -0.24);
  back.rotation.x = -0.11;
  seat.add(back);
  softBlock(back, 0.625, 1.14, 0.104, 0.032, m.edge, 0, 0.57, -0.028);
  softBlock(back, 0.592, 1.077, 0.113, 0.037, m.leather, 0, 0.57, 0.031);
  for (const s of SIDES) {
    softBlock(back, 0.064, 1.035, 0.067, 0.022, m.welt, s * 0.268, 0.572, 0.077);
    box(back, 0.024, 0.88, 0.055, m.steel, s * 0.319, 0.55, -0.023, false);
  }
  for (let i = 0; i < 28; i += 1) {
    const y = 0.094 + i * 0.035;
    tube(back, [-0.246, y, 0.083], [0.246, y, 0.083], 0.015, m.leather);
  }
  softBlock(back, 0.33, 0.13, 0.08, 0.024, m.leather, 0, 1.11, 0.070);
  for (const s of SIDES) {
    const belt = box(seat, 0.044, 0.012, 0.253, m.webbing, s * 0.14, 0.629, 0.02, false);
    belt.rotation.y = s * -0.84;
    box(seat, 0.049, 0.016, 0.042, m.trim, s * 0.057, 0.637, 0.10, false);
  }
  cyl(seat, 0.038, 0.04, 0.022, m.edge, 0, 0.64, 0.117, 10, false);
  gather(seat, group);

  const straps = new THREE.Group();
  group.add(straps);
  const web = new THREE.Group();
  web.position.copy(back.position);
  web.rotation.copy(back.rotation);
  straps.add(web);
  for (const s of SIDES) {
    const x = s * 0.135;
    const end = s > 0 ? 0.38 : 0.51;
    box(web, 0.053, 1.085 - end, 0.014, m.webbing, x, (1.085 + end) / 2, 0.11, false);
    box(web, 0.06, 0.062, 0.017, m.edge, x, end + 0.045, 0.123, false);
    box(web, 0.035, 0.039, 0.014, s > 0 ? m.red : m.tread, x, end - 0.013, 0.12, false);
    cyl(web, 0.015, 0.015, 0.012, m.trim, x, end - 0.037, 0.122, 8, false).rotation.x = Math.PI / 2;
    cyl(web, 0.0065, 0.0065, 0.013, m.rubber, x, end - 0.037, 0.125, 8, false).rotation.x = Math.PI / 2;
  }
  compact(straps);
  return { straps, k: 0 };
}

function tarsReadout(page, rows) {
  return (pen, w, h) => {
    pen.fillStyle = '#222B30';
    pen.fillRect(0, 0, w, h);
    const glare = pen.createLinearGradient(0, 0, w, h);
    glare.addColorStop(0, '#3B484C');
    glare.addColorStop(0.58, '#283238');
    glare.addColorStop(1, '#20262B');
    pen.fillStyle = glare;
    pen.fillRect(2, 2, w - 4, h - 4);
    for (let i = 0; i < 95; i += 1) {
      pen.fillStyle = i % 2 ? '#344147' : '#272F34';
      pen.fillRect((i * 151) % w, (i * 71) % h, 1, 2);
    }
    stencil(pen, page, w * 0.1, h * 0.22, h * 0.046, '#A4D9E6', 'left', w * 0.81);
    rows.forEach((line, row) => {
      stencil(pen, line, w * 0.1, h * (0.31 + row * 0.075), h * 0.032, '#80B8CB', 'left', w * 0.81);
    });
    pen.fillStyle = '#648C9D';
    for (let row = 0; row < 4; row += 1) {
      for (let col = 0; col < 13; col += 1) {
        if ((row + 3 * col) % 7 > 1) pen.fillRect(w * (0.1 + col * 0.059), h * (0.65 + row * 0.034), w * 0.026, h * 0.007);
      }
    }
  };
}

function sternTars(zone, fixed, m) {
  const [x, y, z] = CREW.anchors.tars.at;
  const track = new THREE.Group();
  track.position.set(x, y, z);
  track.rotation.y = 0.21;
  fixed.add(track);
  const group = new THREE.Group();
  group.name = 'ranger-tars';
  group.position.copy(track.position);
  group.rotation.copy(track.rotation);
  zone.add(group);

  const pitch = 0.156;
  const depth = 0.26;
  const tall = 1.72;
  const base = 0.07;
  const face = depth / 2;
  const readoutY = 1.023;
  const slabs = [-1.5, -0.5, 0.5, 1.5].map((k) => {
    const piece = new THREE.Group();
    piece.userData.home = k * pitch;
    piece.position.set(piece.userData.home, base, 0);
    group.add(piece);
    box(piece, pitch - 0.01, tall - 0.039, depth * 0.82, m.rubber, 0, tall / 2, 0, false);
    const panels = [[0.018, 0.445], [0.449, 0.719], [0.723, 1.183], [1.187, 1.455], [1.459, tall]];
    for (const [lo, hi] of panels) {
      softBlock(piece, pitch - 0.009, hi - lo, depth, 0.0025, m.robot, 0, (lo + hi) / 2, 0);
    }
    for (const edge of [-1, 1]) {
      box(piece, 0.0025, tall - 0.10, 0.004, m.steel, edge * 0.057, tall / 2, face, false);
    }
    if (Math.abs(k) > 1) {
      for (let i = 0; i < 6; i += 1) {
        const vx = (i - 2.5) * 0.013;
        box(piece, 0.005, 0.161, 0.004, m.edge, vx, 0.176, face + 0.001, false);
        box(piece, 0.003, 0.161, 0.003, m.steel, vx + 0.004, 0.176, face + 0.003, false);
      }
    }
    if (k === 1.5) {
      const ringY = 1.239;
      cyl(piece, 0.037, 0.037, 0.008, m.trim, -0.003, ringY, face + 0.004, 16, false).rotation.x = Math.PI / 2;
      cyl(piece, 0.0265, 0.0265, 0.01, m.edge, -0.003, ringY, face + 0.006, 16, false).rotation.x = Math.PI / 2;
      cyl(piece, 0.012, 0.012, 0.008, m.robot, -0.003, ringY, face + 0.01, 12, false).rotation.x = Math.PI / 2;
    }
    compact(piece);
    return piece;
  });
  box(track, 0.62, 0.057, 0.36, m.edge, 0, 0.028, 0, false);
  for (const s of SIDES) {
    box(track, 0.64, 0.018, 0.027, m.tread, 0, 0.059, s * 0.141, false);
    for (const slab of slabs) {
      box(track, 0.072, 0.047, 0.032, m.steel, slab.userData.home, 0.07, s * 0.152, false);
    }
    box(group, 0.119, 0.435, 0.01, m.edge, s * pitch / 2, readoutY, face + 0.005, false);
  }

  const settings = [['TARS READY', 'MODE    NOMINAL'], ['HUMOR 100%', 'VALUE   1.00'], ['HUMOR 75%', 'VALUE   0.75'], ['HONESTY 90%', 'VALUE   0.90']];
  const screens = settings.map(([title, value], i) => {
    const pair = new THREE.Group();
    group.add(pair);
    pair.visible = i === 0;
    sign(pair, 0.111, 0.417, tarsReadout(title, ['CUE     LOCAL', value, 'AUX     LINK', 'SYS     ONLINE']), {
      x: -pitch / 2, y: readoutY, z: face + 0.011, ppm: 1350,
    });
    sign(pair, 0.111, 0.417, tarsReadout('SUPPORT', ['BUS     A+B', 'ATT     HOLD', 'LINK    CREW', 'LOOP    READY']), {
      x: pitch / 2, y: readoutY, z: face + 0.011, ppm: 1350,
    });
    return pair;
  });
  const cursor = box(group, 0.014, 0.005, 0.002, lit('#86BCCE'), -pitch / 2 + 0.017, readoutY - 0.146, face + 0.013, false);
  const cue = cyl(group, 0.008, 0.008, 0.005, m.rubber, -0.016, readoutY - 0.26, face + 0.004, 10, false);
  cue.rotation.x = Math.PI / 2;
  return { group, slabs, screens, cue, cueOn: lit('#F4FAFF'), cueOff: cue.material, cursor, homeY: DECK };
}

export function build({ zones }) {
  const zone = zones.cabin;
  const m = cabinMaterials();
  const fixed = new THREE.Group();
  zone.add(fixed);
  crewDeck(fixed, m);
  cabinLiner(fixed, m);
  crewFurnishings(fixed, m);
  const robot = sternTars(zone, fixed, m);
  gather(fixed, zone);
  lamp(zone, '#F7E9D5', 3.15, 4.5, 1.2, [0.05, ROOF - 0.15, -3.33]);
  lamp(zone, '#F2E4E2', 3.1, 4.1, 1.25, [0.03, ROOF - 0.18, -1.52]);
  lamp(zone, '#D9E7EF', 2.65, 4.25, 1.2, [-0.31, ROOF - 0.19, -0.18]);

  const seats = {
    doyle: sternCrewSeat(zone, 'doyle', m),
    romilly: sternCrewSeat(zone, 'romilly', m),
  };
  return { seats, tars: robot };
}

function cabinBlock(x0, x1, z0, z1) {
  return { kind: 'rect', at: [(x0 + x1) / 2, (z0 + z1) / 2], half: [Math.abs(x1 - x0) / 2, (z1 - z0) / 2] };
}

// Keep the standing camera clear of the liner and the tall hardware. The gap
// in each seat's floor blocks is still available to its seated eye.
const tarsFoot = CREW.anchors.tars.at;
const jamb = LAYOUT.doorways.dockCabin.span[0] / 2 - CLEAR;
const cabinBlocks = [
  cabinBlock(tarsFoot[0] - 0.43, tarsFoot[0] + 0.43, tarsFoot[2] - 0.36, tarsFoot[2] + 0.36),
  ...SIDES.flatMap((s) => [
    cabinBlock(s * (HALF - CLEAR - 0.01), s * HALF, REAR, FRONT),
    cabinBlock(s * jamb, s * HALF, REAR, REAR + 0.31),
    cabinBlock(s * 0.94, s * HALF, REAR + 0.31, REAR + 0.40),
    cabinBlock(s * 1.00, s * HALF, FRONT - 0.28, FRONT),
    cabinBlock(s * 1.11, s * HALF, -0.55, FRONT - 0.28),
    cabinBlock(s * 0.79, s * 1.86, RAIL - 0.045, RAIL + 0.045),
    cabinBlock(railPost(s) - 0.181, railPost(s) + 0.181, RAIL - 0.181, RAIL + 0.181),
    cabinBlock(s * 1.40, s * HALF, -2.12, -1.18),
    cabinBlock(s * 1.74, s * HALF, -3.36, -2.56),
  ]),
];

export const AREAS = [{ ...CREW, blocks: [...CREW.blocks, ...cabinBlocks] }];
export const DOORWAYS = [LAYOUT.doorways.cabinCockpit];
export const controls = [
  passengerControl('doyle', "Doyle's seat: sit", LAYOUT.seats.doyle),
  passengerControl('romilly', "Romilly's seat: sit", LAYOUT.seats.romilly),
  tarsControl,
];

export function idle(t, own, drive = {}) {
  if (!own?.tars) return;
  own.tars.cursor.visible = Math.floor(t * 1.6) % 2 === 0;
  idleHarness(t, own, drive);
}
