// What the Mule carries and what carries it (cargo part): the six pods on their latches under
// the strongbacks, the keel hoist that lowers P2, the four landing legs (each in a leg() group,
// folding into its socket at the leg root), and the ground kit left on the berth (a ground()
// group): the spare pod on its dolly, the power cart and its cable, chocks, cones.
//
// Every pod is a corrugated container: ribbed flanks, castings at the corners, lugs where the
// hangers take it, end doors with locking bars, and its number, placard and wear painted on. Each
// pod's fixed metal is joined into one mesh (bake), its paint into a few picture planes, so a pod is
// a handful of draw calls. P1's forward end is open on P1_DOOR with its two leaves folded back along
// the flanks, a lit hold behind; the trunk collar stands on its top. The hoisted pod (P2) hangs on
// four cables over sheaves and a spreader frame; the latches that hold it open as it goes down.
//
// Keeps what the core and the tests lean on: pod() sets userData.mulePod and hands back
// {group, y0, drop, hoist, hang}; hoist(parts, p) lowers P2 and calls hang().
import { THREE, std, box, cyl, sign, glow, text, fitFont } from '../../../storyboard/rig.js';
import { leg, ground } from '../stock.js';
import { POD, PODS, PALLET, PALLETS, BEAMS, LEGS, GROUND, SPINE, HOIST, TRUNK, P1_DOOR } from './plan.js';
import { PAL, POD_PAINT, STENCIL, tube, bake, lit, hash } from './kit.js';

const HANG = { x: 1.0, z: POD.l / 2 + 0.08 };                       // where a pod's hangers take it: in from the flank, just past each end, under the strongback
const SKIN = { rough: 0.8, metal: 0.1 };                            // one finish for all the fixed metal and paint, so a pod bakes to one mesh

// A finish by colour, one set per build: every one has the same roughness, so bake() joins them.
function paints() {
  const cache = new Map();
  return (hex) => {
    if (!cache.has(hex)) cache.set(hex, std(hex, SKIN));
    return cache.get(hex);
  };
}

const shade = (hex, by) => `#${new THREE.Color(hex).offsetHSL(0, 0, by).getHexString()}`;

///////////////
// Corrugation
///////////////

// A corrugated sheet w by h in the XY plane, its ribs running along y, facing +z and standing `depth`
// off it: n periods across, four triangles each.
function corrugated(w, h, n, depth) {
  const positions = [];
  const step = w / (n * 2);
  const at = (i) => [-w / 2 + i * step, i % 2 ? depth : 0];
  for (let i = 0; i < n * 2; i += 1) {
    const [x0, z0] = at(i);
    const [x1, z1] = at(i + 1);
    positions.push(x0, -h / 2, z0, x1, -h / 2, z1, x1, h / 2, z1, x0, -h / 2, z0, x1, h / 2, z1, x0, h / 2, z0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

// Lay a corrugated sheet on a face: its middle at [x, y, z], facing `yaw` about y.
function sheet(parent, material, w, h, n, depth, [x, y, z], yaw) {
  const mesh = new THREE.Mesh(corrugated(w, h, n, depth), material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = yaw;
  parent.add(mesh);
  return mesh;
}

///////////////
// Paint
///////////////

// Wear, drawn on a flat panel pw by ph pixels: rust bloom, sun-faded patches, streaks, scuffs.
function wear(pen, pw, ph, kind, seed) {
  for (let i = 0; i < 6; i += 1) {
    const x = (0.05 + 0.9 * hash(seed * 31 + i)) * pw;
    const top = hash(seed * 17 + i) * ph * 0.3;
    const long = (0.3 + 0.5 * hash(seed * 7 + i)) * ph;
    const fall = pen.createLinearGradient(0, top, 0, top + long);
    fall.addColorStop(0, 'rgba(60,56,48,0.4)');
    fall.addColorStop(1, 'rgba(60,56,48,0)');
    pen.fillStyle = fall;
    pen.fillRect(x, top, pw * (0.012 + 0.02 * hash(seed + i)), long);
  }
  const dirt = pen.createLinearGradient(0, ph, 0, ph * 0.68);
  dirt.addColorStop(0, 'rgba(50,46,38,0.55)');
  dirt.addColorStop(1, 'rgba(50,46,38,0)');
  pen.fillStyle = dirt;
  pen.fillRect(0, ph * 0.68, pw, ph * 0.32);
  const blooms = kind === 'rust' ? 9 : kind === 'faded' ? 5 : 0;
  for (let i = 0; i < blooms; i += 1) {
    const x = hash(seed * 5 + i) * pw;
    const y = (kind === 'rust' ? 0.55 + 0.45 * hash(seed * 3 + i) : hash(seed * 3 + i)) * ph;
    const r = (kind === 'rust' ? 0.07 : 0.16) * pw * (0.6 + hash(seed + i * 7));
    const bloom = pen.createRadialGradient(x, y, 0, x, y, r);
    bloom.addColorStop(0, kind === 'rust' ? 'rgba(120,54,24,0.6)' : 'rgba(226,222,200,0.3)');
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = bloom;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// Panel seams with their rivet rows, across and along.
function seams(pen, pw, ph, across, along) {
  pen.strokeStyle = 'rgba(14,14,12,0.4)';
  pen.lineWidth = Math.max(1, pw * 0.004);
  pen.fillStyle = 'rgba(24,24,22,0.55)';
  const r = Math.max(1, pw * 0.0035);
  for (let i = 1; i < across; i += 1) {
    const x = (pw * i) / across;
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, ph);
    pen.stroke();
    for (let y = ph * 0.05; y < ph; y += ph * 0.07) pen.fillRect(x + pw * 0.008, y, r * 2, r * 2);
  }
  for (let i = 1; i < along; i += 1) {
    const y = (ph * i) / along;
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(pw, y);
    pen.stroke();
    for (let x = pw * 0.03; x < pw; x += pw * 0.05) pen.fillRect(x, y + ph * 0.012, r * 2, r * 2);
  }
}

// The number, big, in white over a dark edge so it reads on any pod.
function number(pen, id, cx, cy, maxW, maxH) {
  const font = fitFont(pen, id, maxW, Math.round(maxH), STENCIL, 800, 3);
  text(pen, id, cx + 2, cy + 3, { font, color: 'rgba(8,10,12,0.55)', align: 'center', base: 'middle', track: '3px' });
  text(pen, id, cx, cy, { font, color: PAL.white, align: 'center', base: 'middle', track: '3px' });
}

// A small plate with its words on it, each line fitted inside.
function plate(pen, x, y, w, h, lines, ink = PAL.white, ground = '#16181B') {
  pen.fillStyle = ground;
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = ink;
  pen.lineWidth = Math.max(1, h * 0.04);
  pen.strokeRect(x + h * 0.06, y + h * 0.06, w - h * 0.12, h - h * 0.12);
  lines.forEach((line, i) => {
    const font = fitFont(pen, line, w * 0.8, Math.round((h * 0.8) / lines.length), STENCIL, 700, 1);
    text(pen, line, x + w / 2, y + h * ((i + 0.5) / lines.length), { font, color: ink, align: 'center', base: 'middle' });
  });
}

// The outboard flank: seams, wear, the number, the load placard, the hoist points, the owner's mark.
function flankPaint(id, kind, seed) {
  return (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    wear(pen, pw, ph, kind, seed);
    seams(pen, pw, ph, 3, 2);
    number(pen, id, pw * 0.5, ph * 0.44, pw * 0.34, ph * 0.5);
    plate(pen, pw * 0.68, ph * 0.74, pw * 0.27, ph * 0.18, ['MAX LOAD', '6.0 T'], PAL.white);
    for (const x of [0.1, 0.9]) {
      const font = fitFont(pen, 'HOIST POINT', pw * 0.15, Math.round(ph * 0.055), STENCIL, 700, 1);
      text(pen, 'HOIST POINT', pw * x, ph * 0.07, { font, color: PAL.hazard, align: 'center', base: 'middle' });
    }
    const mark = fitFont(pen, 'ML-12  CARGO POD', pw * 0.3, Math.round(ph * 0.06), STENCIL, 700, 2);
    text(pen, 'ML-12  CARGO POD', pw * 0.07, ph * 0.9, { font: mark, color: PAL.white, align: 'left', base: 'middle', track: '2px' });
  };
}

// The pod's top: the number again, NO STEP, the walk edges.
function topPaint(id, kind, seed) {
  return (pen, pw, ph) => {
    pen.clearRect(0, 0, pw, ph);
    wear(pen, pw, ph, kind, seed + 40);
    seams(pen, pw, ph, 2, 3);
    number(pen, id, pw * 0.5, ph * 0.5, pw * 0.7, ph * 0.3);
    for (const y of [0.1, 0.9]) {
      const font = fitFont(pen, 'NO STEP', pw * 0.5, Math.round(ph * 0.05), STENCIL, 700, 2);
      text(pen, 'NO STEP', pw * 0.5, ph * y, { font, color: PAL.stencil, align: 'center', base: 'middle', track: '2px' });
    }
  };
}

// An end with its doors shut: two leaves in their frames, a centre seal, rivets, the number up top, a
// hazard sill. Opaque and unlit, so it reads from across the slot at night.
function endPaint(id, skin, seed) {
  return (pen, pw, ph) => {
    const top = pen.createLinearGradient(0, 0, 0, ph);
    top.addColorStop(0, shade(skin, 0.04));
    top.addColorStop(1, shade(skin, -0.1));
    pen.fillStyle = top;
    pen.fillRect(0, 0, pw, ph);
    const frame = shade(skin, -0.2);
    pen.fillStyle = frame;
    pen.fillRect(0, 0, pw, ph * 0.035);
    pen.fillRect(0, ph * 0.965, pw, ph * 0.035);
    pen.fillRect(0, 0, pw * 0.04, ph);
    pen.fillRect(pw * 0.96, 0, pw * 0.04, ph);
    for (const x0 of [0.07, 0.515]) {
      pen.fillStyle = shade(skin, -0.05);
      pen.fillRect(pw * x0, ph * 0.2, pw * 0.415, ph * 0.69);
      pen.strokeStyle = shade(skin, -0.24);
      pen.lineWidth = Math.max(2, pw * 0.012);
      pen.strokeRect(pw * x0, ph * 0.2, pw * 0.415, ph * 0.69);
      pen.fillStyle = shade(skin, 0.07);
      for (let k = 0; k < 6; k += 1) pen.fillRect(pw * (x0 + 0.04 + k * 0.066), ph * 0.22, pw * 0.014, ph * 0.65);
    }
    pen.fillStyle = shade(skin, -0.3);
    pen.fillRect(pw * 0.488, ph * 0.2, pw * 0.024, ph * 0.69);
    pen.fillStyle = 'rgba(24,24,22,0.6)';
    for (let y = ph * 0.22; y < ph * 0.88; y += ph * 0.07) {
      pen.fillRect(pw * 0.075, y, 3, 3);
      pen.fillRect(pw * 0.905, y, 3, 3);
    }
    number(pen, id, pw * 0.5, ph * 0.105, pw * 0.3, ph * 0.13);
    const sill = ph * 0.9;
    pen.fillStyle = PAL.hazard;
    pen.fillRect(pw * 0.07, sill, pw * 0.86, ph * 0.045);
    pen.fillStyle = PAL.hazardInk;
    for (let x = pw * 0.07; x < pw * 0.93; x += pw * 0.06) {
      pen.beginPath();
      pen.moveTo(x, sill + ph * 0.045);
      pen.lineTo(x + pw * 0.03, sill + ph * 0.045);
      pen.lineTo(x + pw * 0.06, sill);
      pen.lineTo(x + pw * 0.03, sill);
      pen.closePath();
      pen.fill();
    }
    const font = fitFont(pen, 'KEEP CLEAR  DOOR SWINGS', pw * 0.5, Math.round(ph * 0.03), STENCIL, 700, 1);
    text(pen, 'KEEP CLEAR  DOOR SWINGS', pw * 0.5, ph * 0.945, { font, color: PAL.white, align: 'center', base: 'middle' });
    wear(pen, pw, ph, 'none', seed + 80);
  };
}

///////////////
// The pods
///////////////

// P1's open forward end: the hold behind the door, lit, its liner and floor, two netted loads, a
// strip lamp down the roof, a warm glow so it reads from across the berth. Built in the pod's frame.
function holdInside(group, paint, lamps) {
  const wall = PAL.wall;
  const cx = (P1_DOOR.x0 + P1_DOOR.x1) / 2 - PODS[0].x;
  const back = -POD.l / 2 + 0.15;
  const front = POD.l / 2 - 0.2;
  const length = front - back;
  box(group, POD.w - 0.34, 0.02, length, paint(PAL.floor), 0, 0.16, (front + back) / 2, false);
  for (const sx of [-1, 1]) box(group, 0.02, POD.h - 0.3, length, paint(wall), sx * (POD.w / 2 - 0.13), POD.h / 2, (front + back) / 2, false);
  box(group, POD.w - 0.3, POD.h - 0.3, 0.02, paint(shade(wall, -0.12)), 0, POD.h / 2, back, false);
  box(group, POD.w - 0.3, 0.02, length, paint(shade(wall, 0.04)), 0, POD.h - 0.14, (front + back) / 2, false);
  for (const { x, z } of PALLETS) {                                  // the two loads stand where hold.js stands its pallets, so the hold looks the same from either side
    const [lx, lz] = [x - PODS[0].x, z - PODS[0].z];
    box(group, PALLET.w, 0.7, PALLET.l, paint(PAL.wrap), lx, 0.52, lz, false);
    for (const s of [-1, 1]) box(group, 0.04, 0.72, PALLET.l - 0.02, paint(PAL.net), lx + s * (PALLET.w / 4), 0.52, lz, false);
  }
  box(group, 0.14, 0.04, length, lamps, cx, POD.h - 0.18, (front + back) / 2, false);
  const door = glow(group, PAL.glow, 2.6, cx, POD.h * 0.5, POD.l / 2 + 0.25, 0.5);
  door.userData.keep = true;
}

// One pod, hung at its place. Its fixed metal and paint go in one baked mesh; the hoisted pod
// hangs on four cables that stretch as it goes down (`hang`), the others on rods into the latches.
function pod(parent, hm, paint, lamps, { id, x, z, side, colour, walked, hoist: hoisted }, index) {
  const group = new THREE.Group();
  group.position.set(x, POD.belly, z);
  group.userData.mulePod = id;
  parent.add(group);
  const skin = POD_PAINT[colour];
  const body = paint(skin);
  const dark = paint(shade(skin, -0.22));
  const steel = paint(PAL.steel);
  const half = [POD.w / 2, POD.h / 2, POD.l / 2];
  const rib = 0.04;
  if (walked) {
    // The shell, open at the front on P1_DOOR: flanks, roof, floor, back, and the front wall in four
    // pieces round the opening.
    for (const sx of [-1, 1]) box(group, 0.1, POD.h, POD.l, body, sx * (half[0] - 0.05), half[1], 0, true);
    box(group, POD.w - 0.2, 0.1, POD.l, body, 0, POD.h - 0.05, 0, true);
    box(group, POD.w - 0.2, 0.14, POD.l, body, 0, 0.07, 0, true);
    box(group, POD.w - 0.2, POD.h - 0.2, 0.1, body, 0, half[1], -half[2] + 0.05, true);
    const [dx0, dx1] = [P1_DOOR.x0 - x, P1_DOOR.x1 - x];
    const [dy0, dy1] = [P1_DOOR.y0 - POD.belly, P1_DOOR.y1 - POD.belly];
    box(group, dx0 + half[0] - 0.1, POD.h, 0.1, body, (dx0 - half[0] + 0.1) / 2, half[1], half[2] - 0.05, true);
    box(group, half[0] - dx1 - 0.1, POD.h, 0.1, body, (dx1 + half[0] - 0.1) / 2, half[1], half[2] - 0.05, true);
    box(group, dx1 - dx0, POD.h - dy1, 0.1, body, (dx0 + dx1) / 2, (dy1 + POD.h) / 2, half[2] - 0.05, true);
    box(group, dx1 - dx0, dy0, 0.1, body, (dx0 + dx1) / 2, dy0 / 2, half[2] - 0.05, true);
    holdInside(group, paint, lamps);
  } else {
    box(group, POD.w, POD.h, POD.l, body, 0, half[1], 0, true);
  }
  // Ribs on the flanks, and on the ends that have no painted doors.
  const outboard = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  const hasFore = !walked;
  const hasAft = false;
  sheet(group, dark, POD.l - 0.3, POD.h - 0.3, 10, rib, [side * half[0], half[1], 0], outboard);
  sheet(group, dark, POD.l - 0.3, POD.h - 0.3, 5, rib, [-side * half[0], half[1], 0], outboard + Math.PI);
  // Corner castings, and the lugs on the top corners where the hangers take the load.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (const y of [0.08, POD.h - 0.08]) if (y > 1 || sx === side) box(group, 0.18, 0.16, 0.18, steel, sx * (half[0] - 0.02), y, sz * (half[2] - 0.02), false);
    }
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) box(group, 0.14, 0.08, 0.3, steel, sx * HANG.x, POD.h + 0.02, sz * (half[2] + 0.02), false);
  }
  // Tie-down rings along the bottom rail of the outboard flank.
  for (const dz of [-1.2, 1.2]) box(group, 0.06, 0.14, 0.14, steel, side * (half[0] + 0.05), 0.3, dz, false);
  // The hangers: rods up into the latches (the hoisted pod's cables are drawn below).
  const cables = [];
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const [cx, cz] = [sx * HANG.x, sz * HANG.z];
      if (!hoisted) {
        tube(group, [cx, POD.h + 0.04, cz], [cx, BEAMS.y0 - POD.belly + 0.1, cz], 0.04, steel, 4);
        continue;
      }
      const cable = cyl(parent, 0.03, 0.03, 1, hm.steel, x + cx, 0, z + cz, 6, false);
      cable.userData.keep = true;
      cables.push(cable);
    }
  }
  if (hoisted) {
    // The spreader frame on P2's top: two bars along it and two across, the cables' eyes at the corners.
    for (const sx of [-1, 1]) box(group, 0.1, 0.08, POD.l + 0.2, steel, sx * HANG.x, POD.h + 0.1, 0, false);
    for (const sz of [-1, 1]) box(group, HANG.x * 2, 0.08, 0.1, steel, 0, POD.h + 0.1, sz * HANG.z, false);
  }
  // Walk-in pods: the end door of P1 stands open, its two leaves folded back along the flanks.
  if (walked) {
    for (const sx of [-1, 1]) {
      const lx = sx * (half[0] + 0.08);
      box(group, 0.05, POD.h - 0.2, 1.3, body, lx, half[1], half[2] - 0.65, true);
      box(group, 0.07, 0.06, 1.3, dark, lx, 0.2, half[2] - 0.65, false);
      box(group, 0.07, 0.06, 1.3, dark, lx, POD.h - 0.2, half[2] - 0.65, false);
      tube(group, [lx + sx * 0.03, 0.4, half[2] - 0.7], [lx + sx * 0.03, POD.h - 0.4, half[2] - 0.7], 0.025, steel, 4);
    }
  } else {
    // Locking bars on the forward doors, one a leaf, with their cams.
    for (const bx of [-0.52, 0.52]) {
      tube(group, [bx, 0.34, half[2] + 0.04], [bx, POD.h - 0.3, half[2] + 0.04], 0.022, steel, 4);
    }
  }
  // Lit latch lamps on the pod ends, at the hangers' side.
  const own = [];
  for (const sz of hoisted ? [-1, 1] : [1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.03), hoisted ? lit(PAL.green) : lamps);
    lens.position.set(0, POD.h - 0.04, sz * (half[2] + 0.04));
    lens.userData.keep = !!hoisted;
    group.add(lens);
    if (hoisted) own.push(lens);
  }
  // Paint: the number and placard on the outboard flank, the top, and the ends.
  const wearKind = colour === 'rust' ? 'rust' : colour === 'faded' ? 'faded' : 'none';
  const seed = index + 3;
  sign(group, POD.l, POD.h, flankPaint(id, wearKind, seed), { x: side * (half[0] + rib + 0.01), y: half[1], z: 0, ry: outboard, ppm: 100, transparent: true });
  sign(group, POD.w, POD.l, topPaint(id, wearKind, seed), { x: 0, y: POD.h + 0.012, z: 0, rx: -Math.PI / 2, rz: Math.PI, ppm: 70, transparent: true });
  if (hasFore) sign(group, POD.w, POD.h, endPaint(id, shade(skin, 0), seed), { x: 0, y: half[1], z: half[2] + 0.014, ppm: 90 });
  if (!hasAft) sign(group, POD.w, POD.h, endPaint(id, shade(skin, 0), seed + 9), { x: 0, y: half[1], z: -half[2] - 0.014, ry: Math.PI, ppm: 90 });
  bake(group);
  // Stretch the cables from the strongbacks down to where the pod's top is now.
  const hang = () => {
    const top = group.position.y + POD.h;
    for (const cable of cables) {
      cable.scale.y = Math.max(0.01, BEAMS.y0 - top);
      cable.position.y = (BEAMS.y0 + top) / 2;
    }
  };
  hang();
  return { group, y0: POD.belly, drop: 0, hoist: !!hoisted, hang, lamps: own };
}

// Lower the hoisted pod (P2) toward the deck: p 0 hanging to 1 standing on the deck. Its cables
// follow, its latches open as it leaves and its lamps go amber. Only what has changed is set;
// flight.js keeps `drop` when it sags the pods.
export function hoist(parts, p = 0) {
  const s = parts?.state;
  const one = parts?.pods?.find((pod) => pod.hoist);
  if (!s || !one || Math.abs(p - s.hoist) < 1e-4) return;
  s.hoist = p;
  one.drop = HOIST.drop * p;
  one.group.position.y = one.y0 - one.drop;
  one.hang();
  const open = p > 0.02;
  for (const bar of parts.carry?.latches ?? []) bar.rotation.x = open ? bar.userData.open : 0;
  for (const lens of one.lamps ?? []) lens.material.color.set(open ? PAL.amber : PAL.green);
}

///////////////
// The carry gear
///////////////

// The strongbacks with their latch rails, the keel and its trays, lamps and hoist rail, the trunk
// collar, the hoist's sheaves and its two latch bars, umbilicals and the red frames.
function carry(g, hm, paint, lamps) {
  const frame = new THREE.Group();
  g.add(frame);
  const steel = paint(PAL.steel);
  const dark = paint(PAL.dark);
  const rail = paint(shade(PAL.dark, 0.06));
  const red = paint(PAL.danger);
  const yellow = paint(PAL.hazard);
  const rubber = paint(PAL.rubber);
  const mid = (BEAMS.y0 + BEAMS.y1) / 2;
  const latches = [];
  for (const z of BEAMS.z) {
    box(frame, BEAMS.half * 2, BEAMS.y1 - BEAMS.y0, 0.3, dark, 0, mid, z, true);
    for (const row of [-1, 1]) box(frame, 2.4, 0.08, 0.34, rail, row * POD.x, BEAMS.y0 - 0.04, z, false);
  }
  // The keel: a beam down the middle, trays either side, lit strips, a hoist rail with its trolley and hook.
  const run = SPINE.fore - SPINE.aft - 1.6;
  const midZ = (SPINE.fore + SPINE.aft) / 2 - 0.4;
  box(frame, 0.4, 0.3, run, steel, 0, BEAMS.y0 - 0.15, midZ, false);
  for (const sx of [-1, 1]) {
    for (const zc of [2.35, -4.65]) box(frame, 0.03, 0.03, 3.6, lamps, sx * 0.21, BEAMS.y0 - 0.2, zc, false);
  }
  box(frame, 0.1, 0.08, run - 1, rail, 0, BEAMS.y0 - 0.34, midZ, false);
  box(frame, 0.26, 0.2, 0.42, steel, 0, BEAMS.y0 - 0.46, PODS[1].z, false);
  tube(frame, [0, BEAMS.y0 - 0.56, PODS[1].z], [0, 3.35, PODS[1].z], 0.015, rubber, 3);
  box(frame, 0.18, 0.28, 0.18, red, 0, 3.2, PODS[1].z, false);
  // The drop trunk's collar on P1's top: a yellow square tube up to the spine's underside.
  const [tx, tz] = TRUNK.at;
  const [hx, hz] = TRUNK.half;
  const th = TRUNK.y1 - TRUNK.y0;
  for (const s of [-1, 1]) {
    box(frame, 0.05, th, hz * 2 + 0.05, yellow, tx + s * hx, TRUNK.y0 + th / 2, tz, false);
    box(frame, hx * 2 + 0.05, th, 0.05, yellow, tx, TRUNK.y0 + th / 2, tz + s * hz, false);
  }
  // Red frames on the spine's underside by the hoist point and the trunk.
  for (const [fx, fz] of [[-POD.x, PODS[1].z]]) {
    for (const s of [-1, 1]) {
      box(frame, 1.2, 0.03, 0.06, red, fx, BEAMS.y1 - 0.01, fz + s * 0.55, false);
      box(frame, 0.06, 0.03, 1.1, red, fx + s * 0.6, BEAMS.y1 - 0.01, fz, false);
    }
  }
  // Umbilicals: hoses from the front and rear strongbacks to the pods' ends.
  for (const [z, sz] of [[BEAMS.z[0], 1], [BEAMS.z[3], -1]]) {
    for (const row of [-1, 1]) tube(frame, [row * 0.6, BEAMS.y0 - 0.1, z], [row * 0.75, 3.55, z - sz * 0.1], 0.025, rubber, 4);
  }
  // The hoist's sheaves where the four cables leave the strongbacks over P2, and its two latch bars.
  const p2 = PODS[1];
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const sheave = cyl(frame, 0.11, 0.11, 0.08, steel, p2.x + sx * HANG.x, BEAMS.y0 - 0.13, p2.z + sz * HANG.z, 6, false);
      sheave.rotation.z = Math.PI / 2;
    }
    const pivot = new THREE.Group();
    pivot.position.set(p2.x, BEAMS.y0 - 0.2, p2.z + sz * HANG.z);
    pivot.userData.open = -sz * 1.1;
    box(pivot, HANG.x * 2 + 0.3, 0.05, 0.05, yellow, 0, 0, sz * 0.05, false);
    g.add(pivot);
    latches.push(pivot);
  }
  // Floods on the front strongback, lighting the pods' forward ends and the slot.
  for (const x of [-0.9, 0.9]) {
    const flood = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), lamps);
    flood.position.set(x, BEAMS.y0 - 0.1, BEAMS.z[0] - 0.02);
    frame.add(flood);
    const spill = glow(frame, PAL.lamp, 1.4, x, BEAMS.y0 - 0.2, BEAMS.z[0] - 0.02, 0.45);
    spill.userData.keep = true;
  }
  bake(frame);
  return latches;
}

///////////////
// The legs
///////////////

// A landing leg: a lattice truss from its root out to a knee, an oleo strut below it on a twin-wheel
// bogie, a drag brace up into the hull, a lamp, and the hinge boss at its root.
function landingLeg(parent, hm, paint, { root, foot }) {
  const g = leg(parent, root);
  const [rx, ry, rz] = root;
  const [fx, , fz] = foot;
  const steel = paint(PAL.dark);
  const bright = paint(PAL.steel);
  const chrome = paint(PAL.chrome);
  const tyre = paint(PAL.rubber);
  const knee = [rx + (fx - rx) * 0.55, ry - 0.4 - (ry - 1.9) * 0.45, rz + (fz - rz) * 0.55];
  const top = [fx, 1.6, fz];
  // The upper truss: two chords, zig-zag diagonals between them.
  const pts = (t) => [0, 1].map((k) => {
    const w = (0.3 - 0.12 * t) * (k ? 1 : -1);
    return [rx + (knee[0] - rx) * t, ry + (knee[1] - ry) * t, rz + (knee[2] - rz) * t + w];
  });
  tube(g, pts(0)[0], pts(1)[0], 0.07, steel, 4);
  tube(g, pts(0)[1], pts(1)[1], 0.07, steel, 4);
  [[0, 0, 1 / 3, 1], [1 / 3, 1, 2 / 3, 0], [2 / 3, 0, 1, 1]].forEach(([t0, k0, t1, k1]) => tube(g, pts(t0)[k0], pts(t1)[k1], 0.035, bright, 3));
  // The lower strut down to the oleo, and the oleo's piston, axle and twin wheels.
  tube(g, knee, top, 0.12, steel, 6);
  tube(g, top, [fx, 1.0, fz], 0.12, steel, 6);
  tube(g, [fx, 1.05, fz], [fx, 0.5, fz], 0.075, chrome, 6);
  box(g, 0.34, 0.14, 1.0, steel, fx, 0.5, fz, true);
  for (const dz of [-0.35, 0.35]) {
    const wheel = cyl(g, 0.3, 0.3, 0.26, tyre, fx, 0.3, fz + dz, 10, true);
    wheel.rotation.z = Math.PI / 2;
  }
  // The drag brace, back into the neck or the spine's end where it is out of sight.
  const aft = rz > 0 ? -1.4 : -1.3;
  tube(g, [fx, 1.5, fz], [rx * 0.8, 4.8, rz + aft], 0.05, bright, 4);
  // The hinge boss at the root, a lamp on the leg's outer face, lit.
  const lens = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.1), lit(PAL.lamp));
  lens.position.set(fx - Math.sign(fx) * 0.2 + Math.sign(fx) * 0.1, 1.9, fz);
  g.add(lens);
  bake(g);
  return g;
}

///////////////
// The ground kit
///////////////

function groundKit(g, hm, paint) {
  const kit = ground(g);
  const { dolly, cart, cones } = GROUND;
  const hazard = paint(PAL.hazard);
  const dark = paint(PAL.dark);
  const rubber = paint(PAL.rubber);
  const steel = paint(PAL.steel);
  const skin = paint(POD_PAINT.fleet);
  const rib = paint(shade(POD_PAINT.fleet, -0.2));
  const [dx, dz] = dolly.at;
  // The spare pod on its dolly: a corrugated pod four fifths high, lashed down, with a tow bar.
  box(kit, dolly.half[0] * 2, 0.3, dolly.half[1] * 2, hazard, dx, 0.35, dz, true);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const wheel = cyl(kit, 0.22, 0.22, 0.16, rubber, dx + sx * (dolly.half[0] + 0.02), 0.22, dz + sz * 1.3, 8, true);
      wheel.rotation.z = Math.PI / 2;
    }
  }
  const ph = POD.h * 0.8;
  box(kit, POD.w, ph, POD.l, skin, dx, 0.5 + ph / 2, dz, true);
  for (const sx of [-1, 1]) sheet(kit, rib, POD.l - 0.3, ph - 0.3, 6, 0.035, [dx + sx * POD.w / 2, 0.5 + ph / 2, dz], sx * Math.PI / 2);
  sheet(kit, rib, POD.w - 0.3, ph - 0.3, 6, 0.035, [dx, 0.5 + ph / 2, dz + POD.l / 2], 0);
  for (const s of [-0.9, 0.9]) box(kit, POD.w + 0.1, 0.06, 0.1, dark, dx, 0.5 + ph + 0.02, dz + s, false);
  tube(kit, [dx, 0.4, dz + dolly.half[1]], [dx, 0.5, dz + dolly.half[1] + 1.1], 0.05, steel, 5);
  tube(kit, [dx - 0.2, 0.5, dz + dolly.half[1] + 1.1], [dx + 0.2, 0.5, dz + dolly.half[1] + 1.1], 0.04, steel, 5);
  sign(kit, 1.6, 0.4, (pen, pw, ph2) => {
    pen.clearRect(0, 0, pw, ph2);
    const font = fitFont(pen, 'P7  SPARE', pw * 0.9, Math.round(ph2 * 0.8), STENCIL, 800, 2);
    text(pen, 'P7  SPARE', pw / 2, ph2 / 2, { font, color: PAL.white, align: 'center', base: 'middle', track: '2px' });
  }, { x: dx + POD.w / 2 + 0.05, y: 0.5 + ph * 0.5, z: dz, ry: Math.PI / 2, ppm: 100, transparent: true });
  // The power cart, its cable to the plug.
  box(kit, cart.half[0] * 2, 0.8, cart.half[1] * 2, hazard, cart.at[0], 0.55, cart.at[1], true);
  box(kit, cart.half[0] * 2 - 0.1, 0.35, cart.half[1] * 1.2, dark, cart.at[0], 1.12, cart.at[1] - 0.2, true);
  for (const sz of [-1, 1]) {
    const wheel = cyl(kit, 0.2, 0.2, 0.14, rubber, cart.at[0] + cart.half[0] + 0.02, 0.2, cart.at[1] + sz * 0.6, 8, true);
    wheel.rotation.z = Math.PI / 2;
  }
  tube(kit, [cart.at[0] - 0.4, 1.0, cart.at[1] + cart.half[1]], [cart.at[0] - 0.4, 0.9, cart.at[1] + cart.half[1] + 0.6], 0.03, steel, 4);
  tube(kit, [cart.at[0] + 0.5, 0.9, cart.at[1]], [cart.plug[0], 0.04, cart.at[1] - 1.2], 0.04, rubber, 6);
  tube(kit, [cart.plug[0], 0.04, cart.at[1] - 1.2], cart.plug, 0.04, rubber, 6);
  // Cones at the corners, chocks at every bogie.
  for (const [x, z] of cones) cyl(kit, 0.04, 0.2, 0.6, hazard, x, 0.3, z, 6, true);
  for (const { foot } of LEGS) {
    box(kit, 0.3, 0.16, 0.32, hazard, foot[0], 0.08, foot[2] + Math.sign(foot[2]) * 0.95, false);
  }
  bake(kit);
}

export function build(g, hm) {
  const paint = paints();
  const lamps = lit(PAL.green);
  const latches = carry(g, hm, paint, lit(PAL.lamp));
  const pods = PODS.map((one, i) => pod(g, hm, paint, lamps, one, i));
  for (const one of LEGS) landingLeg(g, hm, paint, one);
  groundKit(g, hm, paint);
  return { pods, carry: { latches } };
}
