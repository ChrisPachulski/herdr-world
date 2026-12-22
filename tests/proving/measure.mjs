// What of a ship is measured and held against a number written down somewhere else: its size
// against world/ships/sizes.json, which the bridge berths ships by, and its Blender hull against
// the budget its own model states and the weight the Blender build allows a .glb.
import path from 'node:path';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { THREE } from '../../storyboard/rig.js';

const ships = fileURLToPath(new URL('../../world/ships/', import.meta.url));
// The Blender build's own limits (world/ships/blender/build.py): GLB_LIMIT, and the budget a
// model has when its measures.py states none.
export const GLB_LIMIT = 2.5 * 1024 * 1024;
export const BUDGET = 40000;
const cm = (value) => Math.round(value * 100) / 100;

// The ship's size as the tow measures it and world/ships/sizes.mjs writes it, field by field
// against sizes.json. `craft` is the ship as the stable builds it, with nothing yet moved.
export function bounds(id, craft) {
  craft.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(craft);
  const now = { fore: cm(box.max.z), aft: cm(-box.min.z), half: cm(Math.max(-box.min.x, box.max.x)), tall: cm(box.max.y), below: cm(Math.max(0, -box.min.y)) };
  const kept = JSON.parse(readFileSync(path.join(ships, 'sizes.json'), 'utf8'))[id] ?? null;
  const rows = Object.keys(now).map((field) => ({ field, kept: kept?.[field] ?? null, now: now[field], ok: kept?.[field] === now[field] }));
  const wrong = rows.filter((row) => !row.ok);
  const findings = !kept
    ? [`sizes.json has no entry for ${id}`]
    : wrong.map((row) => `BOUND CHANGED: ${row.field} is ${row.kept} m in sizes.json and the hull measures ${row.now} m (${row.now > row.kept ? '+' : ''}${cm(row.now - row.kept)} m)`);
  return { ok: !findings.length, rows, findings };
}

// Every hull.glb under the ship's folder.
function hullFiles(id) {
  const found = [];
  const walk = (folder) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const at = path.join(folder, entry.name);
      if (entry.isDirectory()) walk(at);
      else if (entry.name === 'hull.glb') found.push(at);
    }
  };
  if (existsSync(path.join(ships, id))) walk(path.join(ships, id));
  return found;
}

// The triangles a .glb draws, read from its own table of contents: every mesh a node of the
// scene shows, each primitive's index count (or its vertex count, with no index) over three.
export function glbTriangles(file) {
  const data = readFileSync(file);
  if (data.readUInt32LE(0) !== 0x46546c67) throw new Error(`${file} is not a .glb`);
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'));
  const per = (json.meshes ?? []).map((mesh) => mesh.primitives.reduce((sum, primitive) => {
    if ((primitive.mode ?? 4) !== 4) return sum;
    const accessor = json.accessors[primitive.indices ?? primitive.attributes.POSITION];
    return sum + accessor.count / 3;
  }, 0));
  let triangles = 0;
  const visit = (index) => {
    const node = json.nodes[index];
    if (node.mesh !== undefined) triangles += per[node.mesh];
    for (const child of node.children ?? []) visit(child);
  };
  for (const index of json.scenes?.[json.scene ?? 0]?.nodes ?? []) visit(index);
  return Math.round(triangles);
}

// The budget a model states for itself: BUDGET in the measures.py beside its parts.
function statedBudget(glb) {
  for (const folder of [path.dirname(glb), path.join(path.dirname(glb), 'blender')]) {
    const file = path.join(folder, 'measures.py');
    if (!existsSync(file)) continue;
    const stated = /^BUDGET\s*=\s*(\d+)/m.exec(readFileSync(file, 'utf8'));
    if (stated) return Number(stated[1]);
  }
  return BUDGET;
}

export function budget(id) {
  const files = hullFiles(id).map((file) => {
    const bytes = statSync(file).size;
    const triangles = glbTriangles(file);
    const most = statedBudget(file);
    return { file: path.relative(path.join(ships, '..', '..'), file), bytes, triangles, most };
  });
  const findings = [];
  if (!files.length) findings.push(`no hull.glb under world/ships/${id}`);
  for (const hull of files) {
    if (hull.triangles > hull.most) findings.push(`HULL OVER BUDGET: ${hull.file} has ${hull.triangles} triangles against the ${hull.most} its model allows`);
    if (hull.bytes > GLB_LIMIT) findings.push(`HULL OVER BUDGET: ${hull.file} is ${hull.bytes} bytes against the ${GLB_LIMIT} the Blender build allows a .glb`);
  }
  return { ok: !findings.length, files, limit: GLB_LIMIT, findings };
}
