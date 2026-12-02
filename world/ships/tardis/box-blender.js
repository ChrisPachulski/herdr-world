// NOT LOADED. This is the police box as its Blender model draws it, kept beside the coded box
// (box.js) to work on later. It was the second TARDIS (ship id tardis2); the owner looked at both
// on 2026-12-01 and kept the coded box. blender/box/README.md says how to put it back on a berth.
//
// The police box as Blender models it: blender/box/hull.glb, written by build.py from the
// parts beside it in blender/box/ (measures.py holds every size), read here with hullglb.js and
// painted by name in the first box's worked paint: its weathered navy in three tones, the chalky
// roof, the brass and steel of the door furniture. What is drawn on canvases (the windows, the
// signs, the plate on the telephone hatch, the lamp's ribbed glass) and the lamp's halo are the
// first box's, as are how it fades from its berth and how its doors swing.
import { THREE, basic, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { read, hull } from '../hullglb.js';
import { paints, drawn, drawWindow, drawSign, drawPlate, drawRibs, shining, PANE, LENS, HALO, LAMP, HATCH } from './box.js';
import { SIZE } from './plan.js';

const BYTES = await read(new URL('./blender/box/hull.glb', import.meta.url));

// The wear pictures of paints() were each stretched over one piece of the first box; the model's
// UVs run in metres (u across a face, v up it). The boards' grain is mirrored at its edges, so no
// edge shows: across, it turns at a leaf's width, on the hinge lines and the centre post; up, its
// foot grime comes round only at the foot. One chalk picture lies over the whole roof, its edges
// outside the roof's 2.64 m, so nothing crosses the pyramid or the tiers.
const LEAF = 1.04;                                  // a leaf's width: the hinge line to the centre post
const GRAIN = [1 / LEAF, 1 / 4.5];                  // repeats a metre, across and up, for the boards' grain
const CHALK = [1 / 2.7, 1 / 2.7];                   // the roof's chalky wear: one picture over the roof
const RIM = 6;                                      // pixels cut from each edge of a wear picture: its drawn frame
const SEAM = 0.6;                                   // a joint's paint, as a share of the blue: darker, never black
const SHADE = 0.5;                                  // the floor of Blender's baked shade: mixed this far toward white
const PLINTH = 0.3;                                 // under this height a level member keeps its grain up, for its foot grime
const LEVEL = 1.5;                                  // a face this many times wider than high is a level member

const LAMP_R = 0.075 * SIZE;                        // the lamp's glass drum: radius and height, as the first box has it
const LAMP_H = 0.15 * SIZE;

// Lays UVs 0..1 across each flat face of a mesh (its triangles grouped by the vertices they share):
// u to the right as the face is seen from outside the box, v up. So no sign reads mirrored on any
// of the four sides. The geometry is copied first: the model's own stays as it was parsed.
function framed(mesh, root) {
  const geometry = mesh.geometry.clone();
  const position = geometry.attributes.position;
  const index = geometry.index ? geometry.index.array : [...Array(position.count).keys()];
  const at = new THREE.Matrix4().copy(root.matrixWorld).invert().multiply(mesh.matrixWorld);
  const point = (i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(at);
  const key = (i) => point(i).toArray().map((v) => v.toFixed(4)).join(',');
  const owner = new Map();                          // each vertex position's group
  const groups = [];
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t], index[t + 1], index[t + 2]];
    let group = corners.map((i) => owner.get(key(i))).find(Boolean);
    if (!group) groups.push((group = new Set()));
    for (const i of corners) {
      const other = owner.get(key(i));
      if (other && other !== group) for (const j of other) { group.add(j); owner.set(key(j), group); }
      group.add(i);
      owner.set(key(i), group);
    }
  }
  const uv = new Float32Array(position.count * 2);
  for (const group of new Set(owner.values())) {
    const points = [...group].map((i) => [i, point(i)]);
    const middle = points.reduce((sum, [, p]) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
    const out = new THREE.Vector3(middle.x, 0, middle.z).normalize();
    const facing = Math.abs(out.x) > Math.abs(out.z) ? new THREE.Vector3(Math.sign(out.x), 0, 0) : new THREE.Vector3(0, 0, Math.sign(out.z));
    const right = new THREE.Vector3(0, 1, 0).cross(facing);
    const us = points.map(([, p]) => p.dot(right));
    const ys = points.map(([, p]) => p.y);
    const [u0, u1, y0, y1] = [Math.min(...us), Math.max(...us), Math.min(...ys), Math.max(...ys)];
    points.forEach(([i], k) => {
      uv[i * 2] = (us[k] - u0) / (u1 - u0 || 1);
      uv[i * 2 + 1] = (ys[k] - y0) / (y1 - y0 || 1);
    });
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  mesh.geometry = geometry;
}

// UVs in metres laid again so the grain runs up every wall: u across a face, v up it, on all four
// sides alike (the model's own run sideways on two of them), and flat across the tops. On a level
// member (a triangle much wider than high: the sills, rails, sign boxes, cornice and the roof's
// tiers) the grain runs along the member instead, from the clean upper part of the picture. The
// triangles are taken apart first, so each is laid on its own.
function grained(mesh) {
  const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
  const { position, normal } = geometry.attributes;
  const uv = new Float32Array(position.count * 2);
  const along = (i, nx, nz) => (nx >= nz ? position.getZ(i) : position.getX(i));
  for (let t = 0; t < position.count; t += 3) {
    const corner = [t, t + 1, t + 2];
    const [nx, ny, nz] = [0, 1, 2].map((k) => Math.abs(corner.reduce((sum, i) => sum + normal.getComponent(i, k), 0)));
    const ys = corner.map((i) => position.getY(i));
    const runs = corner.map((i) => along(i, nx, nz));
    const high = Math.max(...ys) - Math.min(...ys);
    const wide = Math.max(...runs) - Math.min(...runs);
    const upright = !(ny >= nx && ny >= nz);
    const level = upright && Math.max(...ys) > PLINTH && wide > LEVEL * high;
    for (const i of corner) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      const [u, v] = !upright ? [x, z] : level ? [y, (0.72 + along(i, nx, nz) / 6) / GRAIN[1]] : [along(i, nx, nz), y];
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  lifted(geometry);
  mesh.geometry = geometry;
}

// Blender's baked shade mixed halfway toward white: the hall lights the paint darkly already, and
// the full shade on top of it took the cornice and the recesses to black.
function lifted(geometry) {
  const color = geometry.attributes.color;
  if (!color) return;
  for (let i = 0; i < color.count; i += 1) {
    for (let k = 0; k < Math.min(3, color.itemSize); k += 1) color.setComponent(i, k, SHADE + (1 - SHADE) * color.getComponent(i, k));
  }
  color.needsUpdate = true;
}

// A wear picture without the frame drawWear strokes round its edge: that frame, repeated, stood
// as pale stripes across every member.
function unframed(texture) {
  const source = texture.image;
  const [w, h] = [source.width - 2 * RIM, source.height - 2 * RIM];
  const cut = canvasTex(Math.max(1, w), Math.max(1, h), (pen) => pen.drawImage(source, RIM, RIM, w, h, 0, 0, w, h));
  cut.anisotropy = texture.anisotropy;
  return cut;
}

// The first box's worked paint, its wear repeating over the model's metre UVs, each surface under
// the shade Blender baked onto its vertices.
function painted() {
  const paint = paints();
  const cut = new Map();                            // each picture cut once: blue and edge share theirs
  for (const [name, [x, y]] of [['blue', GRAIN], ['panel', GRAIN], ['edge', GRAIN], ['roof', CHALK]]) {
    const old = paint[name].map;
    if (!cut.has(old)) cut.set(old, unframed(old));
    const map = name === 'roof' ? cut.get(old) : cut.get(old).clone();
    map.wrapS = THREE.MirroredRepeatWrapping;
    map.wrapT = THREE.MirroredRepeatWrapping;
    map.repeat.set(x, y);
    if (name === 'roof') map.offset.set(0.5, 0.5);  // the picture's middle on the lamp: its edges past the roof's
    map.needsUpdate = true;
    paint[name].map = map;
  }
  const seam = paint.blue.clone();
  seam.color.multiplyScalar(SEAM);
  seam.emissiveIntensity *= SEAM;
  for (const material of [...Object.values(paint), seam]) material.vertexColors = true;
  return { ...paint, seam };
}

export function build(g) {
  const paint = painted();
  const lit = { windows: [drawn(...PANE, drawWindow, 420)], signs: [drawn(0.96, 0.14, drawSign, 640)] };
  const glass = basic(LAMP.lit);
  glass.toneMapped = false;                         // the vortex's grade cannot dim it
  glass.map = canvasTex(96, 16, drawRibs);
  const made = hull(g, BYTES, { ...paint, lit_window: lit.windows[0], lit_sign: lit.signs[0], lamp: glass, other: paint.blue });
  const { root } = made;
  const body = made.nodes.body;
  const { left, right } = made.nodes;
  const WORN = new Set([paint.blue, paint.panel, paint.edge, paint.roof, paint.seam]);
  root.updateMatrixWorld(true);
  root.traverse((child) => {
    if (!child.isMesh) return;
    // The model's faces drawn on canvases come with UVs in metres: each is laid 0..1 again.
    if (child.material === lit.windows[0] || child.material === lit.signs[0]) framed(child, root);
    else if (WORN.has(child.material)) grained(child);
    else if (child.material.vertexColors) {
      child.geometry = child.geometry.clone();
      lifted(child.geometry);
    }
    if (child.material === glass) {
      // The glass drum the first box has, its ribs drawn round it, where the model has its glass.
      child.geometry = new THREE.CylinderGeometry(LAMP_R, LAMP_R, LAMP_H, 24).translate(0, LENS * SIZE, 0);
    }
  });
  // The plate on the telephone hatch, and the halo round the lamp, placed at the prop's size as
  // the first box places them, in groups standing the prop's measures at SIZE.
  const leaf = new THREE.Group();
  leaf.scale.setScalar(SIZE);
  left.add(leaf);
  sign(leaf, 0.335, 0.318, drawPlate, { x: 0.2675, y: HATCH, z: 0.0185, ppm: 900 });
  const lens = new THREE.Group();
  lens.position.y = LENS * SIZE;
  lens.scale.setScalar((HALO / 0.9) * SIZE);
  body.add(lens);
  const halo = glow(lens, '#E2F0FF', 0.9 * (0.9 / HALO), 0, 0, 0, 0.35);
  const star = glow(lens, '#F4F8FF', 0.62 * (0.9 / HALO), 0, 0, 0, 0);
  star.material.depthTest = false;
  star.renderOrder = 5;
  // Every surface, so that depart can fade the box away; the lamp, windows and signs stay brightest.
  const skin = [];
  const seen = new Set();
  const bright = new Set([glass, ...lit.windows, ...lit.signs]);
  g.traverse((child) => {
    if (!(child.isMesh || child.isSprite) || child === halo || child === star || seen.has(child.material)) return;
    seen.add(child.material);
    skin.push({ material: child.material, opacity: child.material.opacity, transparent: child.material.transparent, keep: bright.has(child.material) });
  });
  const shine = shining(lit, glass, halo, star);
  shine(0);
  return { left, right, lamp: glass, lit: new THREE.Color(LAMP.lit), halo, star, skin, body, shine };
}
