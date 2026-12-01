// What the Mule carries (cargo part), on the Blender hull's nodes: the six pods (pod_p1 .. pod_p6)
// with their number, placard and wear painted on and moving with them, P1's lit hold glow, P2's
// four cables that stretch as the hoist lowers it, the hoist's two latch bars (latch_fore,
// latch_aft), the strongbacks' flood glows and the P7 SPARE sign on the spare pod. The shapes are
// the model's; the legs and the ground kit are handed to hullglb.js by body.js.
//
// Keeps what the core and the tests lean on: pod() sets userData.mulePod and hands back
// {group, y0, drop, hoist, hang, lamps}; hoist(parts, p) lowers P2 and calls hang().
import { THREE, std, cyl, sign, glow, text, fitFont } from '../../../storyboard/rig.js';
import { POD, PODS, BEAMS, GROUND, HOIST, P1_DOOR } from './plan.js';
import { PAL, POD_PAINT, STENCIL, hash } from './kit.js';

const HANG = { x: 1.0, z: POD.l / 2 + 0.08 };                       // where a pod's hangers take it: in from the flank, just past each end, under the strongback

const shade = (hex, by) => `#${new THREE.Color(hex).offsetHSL(0, 0, by).getHexString()}`;

///////////////
// Corrugation
///////////////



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
    pen.clearRect(0, 0, pw, ph);                    // see-through: the model's doors, bars and cams show between the marks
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


///////////////
// The legs
///////////////


///////////////
// The ground kit
///////////////

// One pod: the model's node, on its place under the strongbacks, with its paint laid on and moving
// with it. The hoisted pod hangs on four cables that stretch as it goes down (`hang`); its latch
// lamps are the model's paint lamp_p2, one material, which hoist() turns amber.
function pod(parent, node, p2lamp, { id, x, z, side, colour, walked, hoist: hoisted }, index) {
  const group = node;
  group.userData.mulePod = id;
  const skin = POD_PAINT[colour];
  const half = [POD.w / 2, POD.h / 2, POD.l / 2];
  const rib = 0.04;
  const outboard = side > 0 ? Math.PI / 2 : -Math.PI / 2;
  // P1's hold, lit, so it reads from across the berth.
  if (walked) {
    const cx = (P1_DOOR.x0 + P1_DOOR.x1) / 2 - PODS[0].x;
    const door = glow(group, PAL.glow, 2.6, cx, POD.h * 0.5, POD.l / 2 + 0.25, 0.5);
    door.userData.keep = true;
  }
  const cables = [];
  if (hoisted) {
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const cable = cyl(parent, 0.03, 0.03, 1, std(PAL.steel, { rough: 0.5, metal: 0.6 }), x + sx * HANG.x, 0, z + sz * HANG.z, 6, false);
        cable.userData.keep = true;
        cables.push(cable);
      }
    }
  }
  // Paint: the number and placard on the outboard flank, the top, and the ends.
  const wearKind = colour === 'rust' ? 'rust' : colour === 'faded' ? 'faded' : 'none';
  const seed = index + 3;
  sign(group, POD.l, POD.h, flankPaint(id, wearKind, seed), { x: side * (half[0] + rib + 0.01), y: half[1], z: 0, ry: outboard, ppm: 100, transparent: true });
  sign(group, POD.w, POD.l, topPaint(id, wearKind, seed), { x: 0, y: POD.h + 0.012, z: 0, rx: -Math.PI / 2, rz: Math.PI, ppm: 70, transparent: true });
  if (!walked) sign(group, POD.w, POD.h, endPaint(id, shade(skin, 0), seed), { x: 0, y: half[1], z: half[2] + 0.014, ppm: 90, transparent: true });
  sign(group, POD.w, POD.h, endPaint(id, shade(skin, 0), seed + 9), { x: 0, y: half[1], z: -half[2] - 0.014, ry: Math.PI, ppm: 90, transparent: true });
  // Stretch the cables from the strongbacks down to where the pod's top is now.
  const hang = () => {
    const top = group.position.y + POD.h;
    for (const cable of cables) {
      cable.scale.y = Math.max(0.01, BEAMS.y0 - top);
      cable.position.y = (BEAMS.y0 + top) / 2;
    }
  };
  hang();
  return { group, y0: POD.belly, drop: 0, hoist: !!hoisted, hang, lamps: hoisted ? [{ material: p2lamp }] : [] };
}

// The pods, the hoist's latch bars, the strongbacks' flood glows and the P7 SPARE sign on the
// spare pod, on the model's nodes (body.js reads hull.glb).
export function build(g, made, p2lamp) {
  if (!made?.nodes) return {};                      // no model, no pods to dress: the pods are hull.glb's
  const { nodes } = made;
  const latches = [nodes.latch_fore, nodes.latch_aft];
  latches[0].userData.open = -1.1;
  latches[1].userData.open = 1.1;
  for (const x of [-0.9, 0.9]) {
    const spill = glow(g, PAL.lamp, 1.4, x, BEAMS.y0 - 0.2, BEAMS.z[0] - 0.02, 0.45);
    spill.userData.keep = true;
  }
  const pods = PODS.map((one, i) => pod(g, nodes['pod_p' + (i + 1)], p2lamp, one, i));
  const dolly = nodes.ground_dolly;
  const [dx, dz] = GROUND.dolly.at;
  const ph = POD.h * 0.8;
  sign(dolly, 1.6, 0.4, (pen, pw, ph2) => {
    pen.clearRect(0, 0, pw, ph2);
    const font = fitFont(pen, 'P7  SPARE', pw * 0.9, Math.round(ph2 * 0.8), STENCIL, 800, 2);
    text(pen, 'P7  SPARE', pw / 2, ph2 / 2, { font, color: PAL.white, align: 'center', base: 'middle', track: '2px' });
  }, { x: dx + POD.w / 2 + 0.05 - dolly.position.x, y: 0.5 + ph * 0.5 - dolly.position.y, z: dz - dolly.position.z, ry: Math.PI / 2, ppm: 100, transparent: true });
  return { pods, carry: { latches } };
}
