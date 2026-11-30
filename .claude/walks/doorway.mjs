// Shared by the doorway probes: what each doorway box (world/portal.js) is doing in the frame on
// screen, putting one out of sight, and what lies behind a box's face along the eye's own lines.
import { key, until, closePanel } from './common.mjs';

// Every doorway box in the hangar and in the room: where it is, whether it is on show, and where
// the eye is against the doorway's face (ahead: metres in front of the face; negative is behind it).
export const boxes = (page) => page.evaluate(() => {
  const { voyage, scene, camera } = window.herdrWorld;
  const eye = camera.matrixWorld.elements.slice(12, 15);
  const found = [];
  const seen = new Set();
  for (const [tag, root] of [['hangar', scene], ['room', voyage.scene()]]) {
    if (!root || seen.has(root)) continue;
    seen.add(root);
    root.traverse((o) => {
      if (!o.isMesh || o.material?.uniforms?.map?.value?.name !== 'outside-portal') return;
      o.updateWorldMatrix(true, false);
      let shown = o.material.visible;
      for (let at = o; at; at = at.parent) if (!at.visible) shown = false;
      const m = o.matrixWorld.elements;
      const face = [m[12], m[13], m[14]];
      const n = [m[8], m[9], m[10]];
      const len = Math.hypot(...n) || 1;
      const ahead = ((eye[0] - face[0]) * n[0] + (eye[1] - face[1]) * n[1] + (eye[2] - face[2]) * n[2]) / len;
      o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      const map = o.material.uniforms.map.value;
      found.push({ scene: tag, uuid: o.uuid, shown, open: !!o.material.defines?.OPEN_PORTAL, face: face.map((v) => +v.toFixed(2)), normal: n.map((v) => +(v / len).toFixed(2)), size: [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v) => +v.toFixed(2)), ahead: +ahead.toFixed(3), picture: [map.image?.width ?? null, map.image?.height ?? null] });
    });
  }
  return { eye: eye.map((v) => +v.toFixed(2)), found };
});

export const hide = (page, uuid, off) => page.evaluate(([id, hidden]) => {
  const { voyage, scene } = window.herdrWorld;
  for (const root of [scene, voyage.scene()]) root?.traverse((o) => { if (o.uuid === id) o.material.visible = !hidden; });
}, [uuid, off]);

// Along the eye's lines through a grid on a box's front face: how many are clear up to the face
// (total), and how many of those then meet something the scene draws behind the face (behind),
// within 0.3 m of it (close), how far behind in the middle case (median), and what it is.
export const behind = (page, uuid) => page.evaluate(async (id) => {
  const { THREE } = await import('/storyboard/rig.js');
  const { voyage, scene, camera } = window.herdrWorld;
  let box = null;
  let root = null;
  for (const r of [scene, voyage.scene()]) r?.traverse((o) => { if (o.uuid === id) { box = o; root = r; } });
  if (!box) return null;
  const within = root === scene ? box.parent.parent : root;   // in the hangar, the ship's own craft only
  const meshes = [];
  within.traverse((o) => {
    if (!o.isMesh || !o.geometry || o === box || o.material?.uniforms?.map?.value?.name === 'outside-portal') return;
    for (let p = o; p; p = p.parent) if (p.visible === false) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (!mats.some((m) => m && m.visible !== false && !(m.transparent && m.opacity < 0.6))) return;
    meshes.push(o);
  });
  within.updateMatrixWorld(true);
  box.geometry.computeBoundingBox();
  const b = box.geometry.boundingBox;
  const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const caster = new THREE.Raycaster();
  const names = new Map();
  const gaps = [];
  let total = 0;
  let hit = 0;
  let close = 0;
  const COLS = 7;
  const ROWS = 9;
  for (let i = 0; i < COLS; i += 1) for (let j = 0; j < ROWS; j += 1) {
    const p = new THREE.Vector3(b.min.x + (b.max.x - b.min.x) * (i + 0.5) / COLS, b.min.y + (b.max.y - b.min.y) * (j + 0.5) / ROWS, b.max.z).applyMatrix4(box.matrixWorld);
    const way = p.clone().sub(eye);
    const reach = way.length();
    way.normalize();
    caster.set(eye, way);
    caster.near = 0.05;
    caster.far = reach - 0.02;
    if (caster.intersectObjects(meshes, false).length) continue;
    total += 1;
    caster.near = reach + 0.02;
    caster.far = reach + 25;
    const first = caster.intersectObjects(meshes, false)[0];
    if (!first) continue;
    hit += 1;
    const gap = first.distance - reach;
    gaps.push(gap);
    if (gap < 0.3) close += 1;
    let name = '';
    for (let o = first.object; o && !name; o = o.parent) name = o.name;
    names.set(name || '(unnamed)', (names.get(name || '(unnamed)') ?? 0) + 1);
  }
  gaps.sort((x, y) => x - y);
  return { total, behind: hit, close, median: gaps.length ? +gaps[gaps.length >> 1].toFixed(2) : null, what: [...names].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([n, c]) => n + ' x' + c) };
}, uuid);

// A ship boarded straight into its seat: put the session window away, then stand up.
export async function standUp(page, where) {
  await closePanel(page);
  for (let k = 0; k < 3 && (await where()).sitting; k += 1) {
    await key(page, 'Escape');
    await until(page, (r) => !r.sitting, 15000);
  }
}

// Open or shut the doors with F, as the owner does.
export async function doors(page, where, open) {
  for (let k = 0; k < 3; k += 1) {
    const a = (await where()).ajar;
    if (open ? a >= 1 : a <= 0) return true;
    await key(page, 'KeyF');
    const r = await until(page, (c) => (open ? c.ajar >= 1 : c.ajar <= 0), 40000);
    if (!r.timedOut) return true;
  }
  return false;
}
