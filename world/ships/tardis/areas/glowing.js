// Light painted where the rooms' lamps would throw it. Each room has only two or three real lamps,
// so the pools a lamp would cast on the shelves, the floor and the ceilings round it are laid on as
// faint additive glows, warm at their middle and gone at their rims, all of one room's drawn as one
// mesh. None at the lowest graphics level, where the rooms are their plain surfaces.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';

// The page's graphics level, as wear.js reads it: only 'low' matters here.
export const LOW = (() => {
  const asked = new URLSearchParams(globalThis.location?.search ?? '').get('graphics');
  return (asked ?? globalThis.document?.querySelector?.('meta[name="herdr-world-graphics"]')?.content) === 'low';
})();

// A pool's shape on its canvas: 'round' brightest at its middle; 'fall' brightest at its top edge,
// as a lamp over a face lights it, spreading as it falls.
function drawPool(shape) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    // An ellipse fading to nothing at every edge: round about the middle, or for a fall centred
    // three tenths down with its upper part squeezed into that, so the light spreads as it falls.
    const middle = shape === 'fall' ? h * 0.3 : h / 2;
    for (const [from, to, ry] of [[0, middle, middle], [middle, h, h - middle]]) {
      pen.save();
      pen.beginPath();
      pen.rect(0, from, w, to - from);
      pen.clip();
      pen.translate(w / 2, middle);
      pen.scale(w / 2, ry);
      const light = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      light.addColorStop(0, 'rgba(255,255,255,1)');
      light.addColorStop(0.3, 'rgba(255,255,255,0.5)');
      light.addColorStop(0.65, 'rgba(255,255,255,0.14)');
      light.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = light;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    }
  };
}

// The pools of one room in one colour: put(at, normal, w, h, shape, strength) lays one, a w by h
// face at `at` facing along `normal`, its picture's top toward +y (or toward -z on a floor or a
// ceiling); done(parent) draws them all.
export function pools(color = '#FFC070') {
  const pieces = { round: [], fall: [] };
  const turn = new THREE.Quaternion();
  const matrix = new THREE.Matrix4();
  return {
    put(at, normal, w, h, shape = 'round', strength = 1) {
      if (LOW) return;
      const n = new THREE.Vector3(...normal).normalize();
      turn.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      const face = new THREE.PlaneGeometry(w, h);
      const tint = new Float32Array(face.attributes.position.count * 3).fill(strength);
      face.setAttribute('color', new THREE.BufferAttribute(tint, 3));
      matrix.compose(new THREE.Vector3(...at), turn, new THREE.Vector3(1, 1, 1));
      pieces[shape].push(face.applyMatrix4(matrix));
    },
    done(parent) {
      if (LOW) return [];
      return Object.entries(pieces).filter(([, list]) => list.length).map(([shape, list]) => {
        const geometry = list.length === 1 ? list[0] : mergeAll(list);
        const material = new THREE.MeshBasicMaterial({ color, map: canvasTex(64, shape === 'fall' ? 128 : 64, drawPool(shape)), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'pools-' + shape;
        mesh.userData.pools = true;
        mesh.renderOrder = 2;
        parent.add(mesh);
        return mesh;
      });
    },
  };
}

function mergeAll(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const count = flat.reduce((sum, g) => sum + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
    const array = new Float32Array(count * size);
    let at = 0;
    for (const g of flat) {
      array.set(g.attributes[name].array, at);
      at += g.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(array, size));
  }
  return out;
}
