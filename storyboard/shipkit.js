// Shared pieces for every ship model: hull materials, tapered and outlined shapes,
// engines, landing gear, lights and hull lettering. Ships point their nose toward +z.
import { THREE, std, basic, box, cyl, ball, glow, sign, text, fitFont } from './rig.js';
import { glyphRow } from './looks/kit.js';

// Wear and shade for a ship's rooms (storyboard/wear): worn paint and a fill of light, and the shade
// baked from a room's own surfaces. A ship's files may import only this kit, so they come through it.
export { wear, relief, cheaperLamps, fill, palette, surroundings, FILL } from './wear/wear.js';
export { occlude, bake } from './wear/shade.js';
export { reflect } from './wear/probe.js';
export { smoothed, roundedBox } from './wear/round.js';

const HULL = '#B9C1CC';
const PLATE = '#8D96A3';
const DARK = '#3A4048';
const GLASS = '#101B24';
export const BURN = '#9FD8FF';
const INK = '#20252C';

// Materials for one ship. `paint` may override the hull, plate and dark colours and
// set a roughness and metalness for the hull and plate.
export function kit(accent, paint = {}) {
  const rough = paint.rough ?? 0.5;
  const metal = paint.metal ?? 0;
  return {
    hull: std(paint.hull ?? HULL, { rough, metal }),
    plate: std(paint.plate ?? PLATE, { rough: rough + 0.05, metal }),
    dark: std(paint.dark ?? DARK, { rough: 0.6 }),
    accent: std(accent, { rough: 0.45 }),
    glass: std(GLASS, { rough: 0.15, metal: 0.3 }),
  };
}

// A box whose +z face is scaled by kx and ky. align -1 keeps the belly flat, +1 the roof.
export function taper(parent, w, h, l, kx, ky, material, x, y, z, align = 0) {
  const geometry = new THREE.BoxGeometry(w, h, l);
  const p = geometry.attributes.position;
  const shift = align * (h / 2) * (1 - ky);
  for (let i = 0; i < p.count; i += 1) {
    if (p.getZ(i) > 0) {
      p.setX(i, p.getX(i) * kx);
      p.setY(i, p.getY(i) * ky + shift);
    }
  }
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// A flat slab cut to a top-view outline of [x, z] points; y is its upper face.
export function slab(parent, points, thickness, material, y, mirror = false) {
  const shape = new THREE.Shape();
  points.forEach(([x, z], i) => (i ? shape.lineTo(mirror ? -x : x, z) : shape.moveTo(mirror ? -x : x, z)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = y;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function wings(parent, points, thickness, material, y) {
  slab(parent, points, thickness, material, y, false);
  slab(parent, points, thickness, material, y, true);
}

// An upright fin cut to a side-view outline of [z, y] points, centred on x.
export function fin(parent, points, thickness, material, x) {
  const shape = new THREE.Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.rotateY(-Math.PI / 2);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.x = x + thickness / 2;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function strut(parent, a, b, t, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(t, t, from.distanceTo(to)), material);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.lookAt(parent.localToWorld(to.clone()));
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// A thruster pointing aft, with a lit nozzle.
export function engine(parent, m, r, l, x, y, z) {
  cyl(parent, r * 0.82, r, l, m.dark, x, y, z, 14).rotation.x = Math.PI / 2;
  cyl(parent, r * 1.06, r * 1.06, 0.3, m.plate, x, y, z - l / 2 + 0.2, 14).rotation.x = Math.PI / 2;
  cyl(parent, r * 0.74, r * 0.74, 0.08, basic(BURN, { fog: false }), x, y, z - l / 2 - 0.02, 14, false).rotation.x = Math.PI / 2;
  glow(parent, BURN, r * 4.2, x, y, z - l / 2 - 0.25, 0.75);
}

export function gear(parent, m, belly, spots) {
  for (const [x, z] of spots) {
    const leg = new THREE.Group();
    leg.userData.gear = true;                       // marked as landing gear: it folds away in flight
    parent.add(leg);
    cyl(leg, 0.13, 0.13, belly, m.dark, x, belly / 2, z, 6);
    box(leg, 0.9, 0.14, 1.1, m.dark, x, 0.07, z);
  }
}

export function nav(parent, x, y, z, color) {
  ball(parent, 0.09, basic(color, { fog: false }), x, y, z, 8, 6, false);
  glow(parent, color, 1.1, x, y, z, 0.9);
}

// Registration lettering laid flat on a hull face: 'port' (-x), 'starboard' (+x) or 'top'.
// On top it runs along the hull, reading toward the nose.
export function mark(parent, code, face, len, x, y, z, seed = 3) {
  const turn = face === 'top' ? { rx: -Math.PI / 2, rz: -Math.PI / 2 } : { ry: face === 'port' ? -Math.PI / 2 : Math.PI / 2 };
  return sign(parent, len, len * 0.3, (g, w, h) => {
    const font = fitFont(g, code, w * 0.56, Math.round(h * 0.8), '"Avenir Next Condensed", "Arial Narrow", sans-serif', 700, 2);
    text(g, code, 0, h * 0.52, { font, color: INK, base: 'middle', track: '2px' });
    glyphRow(g, w * 0.64, h * 0.2, 3, h * 0.3, INK, seed);
    g.fillStyle = INK;
    g.fillRect(w * 0.64, h * 0.68, w * 0.34, h * 0.1);
  }, { x, y, z, ...turn, transparent: true, opacity: 0.85, ppm: 110 });
}

// Raised slats on a flat upper surface at height y.
export function vent(parent, m, x, y, z, w, d, count = 4) {
  box(parent, w, 0.06, d, m.dark, x, y + 0.03, z, false);
  for (let i = 0; i < count; i += 1) box(parent, w * 0.86, 0.1, d / (count * 2), m.plate, x, y + 0.09, z - d / 2 + (i + 0.5) * (d / count), false);
}

// A small sensor dish on a flat upper surface at height y.
export function dish(parent, m, x, y, z, r = 0.5) {
  cyl(parent, 0.05, 0.05, 0.5, m.dark, x, y + 0.25, z, 5, false);
  cyl(parent, r, r * 0.3, r * 0.45, m.plate, x, y + 0.6, z, 12, false).rotation.x = 0.5;
}

// A round section along the hull: radius rFront at the +z end, rBack at the -z end.
export function barrel(parent, rFront, rBack, l, material, x, y, z, segments = 14, shadow) {
  const mesh = cyl(parent, rFront, rBack, l, material, x, y, z, segments, shadow);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

// Thin lines along a mesh's hard edges, for a hull that is otherwise see-through.
export function outline(mesh, color, opacity = 0.6) {
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity, fog: false, toneMapped: false });
  const lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), material);
  mesh.add(lines);
  return lines;
}
