// Walking in. The owner is brought to stand a few metres before the doors, facing them, and
// walks in on their own feet: the doors swing in when they walk up or press F or click, the
// console room is seen through them, live, and stepping across the sill is stepping into it.
// The engine does the walking and draws the room through the doorway (world/cabin.js and
// world/portal.js); this file is what the doorway throws round itself in the hangar while it
// is open: the room's warm light, across the deck and on the box.
import { THREE, glow, canvasTex } from '../../../storyboard/rig.js';
import { THRESHOLD } from './plan.js';
import { idle as doorsIdle } from './box.js';

const SOURCE = [0, 2.9, -2.0];                      // where the room's light seems to come from, behind the doorway's middle, in the box's coordinates
const REACH = 10;                                   // how far out from the box the light on the deck is drawn
const WARM = '#FFB36A';

///////////////
// Drawing
///////////////

// The light on the deck: brightest at the sill and dying away outward, softer at its sides.
// Across is u, outward is v (0 at the sill).
function drawPool(pen, w, h) {
  const out = pen.createLinearGradient(0, h, 0, 0);
  out.addColorStop(0, 'rgba(255,205,140,0.95)');
  out.addColorStop(0.12, 'rgba(255,184,110,0.7)');
  out.addColorStop(0.45, 'rgba(255,160,84,0.28)');
  out.addColorStop(1, 'rgba(255,140,70,0)');
  pen.fillStyle = out;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'destination-in';
  const side = pen.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.12, 'rgba(0,0,0,1)');
  side.addColorStop(0.88, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = side;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

// Light caught on a surface beside the opening: strongest at the edge of the doorway.
function drawCatch(pen, w, h) {
  const fall = pen.createLinearGradient(0, 0, w, 0);
  fall.addColorStop(0, 'rgba(255,190,120,0.75)');
  fall.addColorStop(1, 'rgba(255,170,100,0)');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
}

///////////////
// Shapes
///////////////

// A flat four-sided patch through the corners a, b, c, d (each [x, y, z]), its texture laid
// with u from a to b and v from a to d.
function patch(a, b, c, d) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], 2));
  return geometry;
}

const additive = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });

///////////////
// The light from the doorway
///////////////

// Warm light from the open doors, built round the box in the ship's own coordinates when the
// owner boards. On the deck it is the doorway's shape thrown from a lamp deep inside: a wedge
// from the sill that widens outward, and itself opens wider as the doors part. It also falls on
// the plinth's step, on the inner sides of the posts, and hangs as a glow in the opening.
// Returns what idle brightens as the doors open.
export function cockpit(g) {
  const [mid, sill, plane] = THRESHOLD.ship;
  const { half, high } = THRESHOLD;
  const [, ly, lz] = SOURCE;
  const lx = mid + SOURCE[0];
  // Where the foot of the doorway throws its light on the deck, and how wide it is at any distance out.
  const t0 = ly / (ly - sill);
  const near = lz + (plane - lz) * t0;
  const width = (z) => half * ((z - lz) / (plane - lz));
  const pool = new THREE.Group();
  pool.position.set(lx, 0.012, 0);
  g.add(pool);
  const deck = additive(canvasTex(64, 256, drawPool));
  pool.add(new THREE.Mesh(patch([-width(near), 0, near], [width(near), 0, near], [width(REACH), 0, REACH], [-width(REACH), 0, REACH]), deck));
  // The plinth's top step, between the sill and its edge.
  const step = additive(canvasTex(16, 16, (pen, w, h) => {
    pen.fillStyle = 'rgba(255,196,130,0.7)';
    pen.fillRect(0, 0, w, h);
  }));
  pool.add(new THREE.Mesh(patch([-half, sill + 0.005, plane + 0.02], [half, sill + 0.005, plane + 0.02], [half * 1.1, sill + 0.005, 1.44], [-half * 1.1, sill + 0.005, 1.44]), step));
  // The inner sides of the posts, out from the door plane.
  const caught = additive(canvasTex(64, 8, drawCatch));
  for (const sx of [-1, 1]) {
    const x = mid + sx * (half + 0.004);
    g.add(new THREE.Mesh(patch([x, sill, plane], [x, sill, plane + 0.32], [x, sill + high, plane + 0.32], [x, sill + high, plane]), caught));
  }
  const haze = glow(g, WARM, 3.4, mid, sill + high * 0.42, plane + 0.35, 0);
  const spill = [
    { material: deck, opacity: 1, part: pool },
    { material: step, opacity: 1 },
    { material: caught, opacity: 1 },
    { material: haze.material, opacity: 0.16 },
  ];
  return { spill, pool };
}

// The light grows as the doors open: brighter, and the wedge on the deck wider. The doors in
// the room are lit by what is outside them here too, as this is called every frame aboard.
export function idle(t, fittings, drive, doors) {
  doorsIdle(t, doors, drive);
  if (!fittings?.spill) return;
  const open = drive.ajar ?? 0;
  const lit = open * open * (3 - 2 * open);
  for (const item of fittings.spill) item.material.opacity = item.opacity * lit;
  fittings.pool.scale.x = 0.08 + 0.92 * lit;
  fittings.pool.visible = lit > 0;
}
